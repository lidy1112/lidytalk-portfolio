import {
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  OnModuleDestroy,
  Optional,
  forwardRef,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import FormData = require('form-data');
import { AccessToken } from 'livekit-server-sdk';
import { randomUUID } from 'node:crypto';
import { RedisStateService } from '../common/services/redis-state.service';
import { LoggingService } from '../logging/logging.service';
import { normalizeTranslationLangCode, TranslatorService } from '../translator/translator.service';
import { User } from '../users/entities/user.entity';
import { buildSubscriptionSnapshot, UsersService } from '../users/users.service';
import { CallVadChunker } from './call-vad-chunker';
import type { LivekitService } from './livekit.service';

export interface CallTranslationSubscriber {
  userId: string;
  targetLang: string;
  sourceLang?: string;
  peerUserId?: string;
  includeSelf: boolean;
  updatedAt: number;
}

export interface CallCaptionPayload {
  id: string;
  roomName: string;
  speakerId: string;
  speakerName: string;
  originalText: string;
  translatedText: string;
  sourceLang: string;
  targetLang: string;
  ts: number;
}

interface RoomTranslationSession {
  roomName: string;
  room: any;
  subscribers: Map<string, CallTranslationSubscriber>;
  speakerProfiles: Map<string, { name: string; locale: string }>;
  speakerQueues: Map<string, { chain: Promise<void>; pending: number }>;
  trackAbortControllers: Map<string, AbortController>;
  syncTimer?: ReturnType<typeof setInterval>;
  idleTimer?: ReturnType<typeof setTimeout>;
  closed: boolean;
}

const TRANSLATOR_BOT_IDENTITY = 'TR_CALL_BOT';
const CAPTION_TOPIC = 'call_caption';
const SUBS_TTL_SEC = 3 * 60 * 60;
const OWNER_LEASE_TTL_SEC = 90;
const MAX_QUEUED_CHUNKS_PER_SPEAKER = 2;

const WHISPER_SILENCE_HALLUCINATIONS = new Set([
  'thank you',
  'thank you.',
  'thanks for watching',
  'thanks for watching!',
  'you',
  'bye',
  '시청해 주셔서 감사합니다',
  '시청해 주셔서 감사합니다.',
  '고맙습니다',
  '감사합니다',
  'ご視聴ありがとうございました',
  'ありがとうございました',
]);

export function isLikelyWhisperHallucination(text: string, voicedMs: number): boolean {
  const cleaned = text.trim();
  if (!cleaned) return true;
  const withoutPunct = cleaned.replace(/[\p{P}\p{S}\s]+/gu, '');
  if (withoutPunct.length < 2) return true;
  if (voicedMs < 750 && WHISPER_SILENCE_HALLUCINATIONS.has(cleaned.toLowerCase())) {
    return true;
  }
  return false;
}

@Injectable()
export class CallTranslationService implements OnModuleDestroy {
  private readonly logSource = 'CallTranslationService';
  private readonly instanceId = randomUUID();
  private readonly sessions = new Map<string, RoomTranslationSession>();
  private readonly localSubscribers = new Map<string, Record<string, CallTranslationSubscriber>>();

  constructor(
    private readonly configService: ConfigService,
    private readonly loggingService: LoggingService,
    @Inject(forwardRef(() => UsersService))
    private readonly usersService: UsersService,
    private readonly translatorService: TranslatorService,
    @Inject(forwardRef(() => require('./livekit.service').LivekitService))
    private readonly livekitService: LivekitService,
    @Optional()
    private readonly redisState?: RedisStateService,
  ) {}

  async onModuleDestroy(): Promise<void> {
    const rooms = Array.from(this.sessions.keys());
    await Promise.allSettled(rooms.map((roomName) => this.closeLocalSession(roomName)));
  }

  private resolveLivekitWsUrl(): string {
    const internal =
      this.configService.get<string>('LIVEKIT_INTERNAL_URL') ||
      this.configService.get<string>('LIVEKIT_API_HOST');
    if (internal && /^(https?|wss?):\/\//i.test(internal)) {
      return internal
        .replace(/^https:\/\//i, 'wss://')
        .replace(/^http:\/\//i, 'ws://')
        .replace(/\/$/, '');
    }
    const configured = this.configService.get<string>('LIVEKIT_URL');
    if (configured && /^(https?|wss?):\/\//i.test(configured) && !configured.includes('live.lidytalk.com')) {
      return configured
        .replace(/^https:\/\//i, 'wss://')
        .replace(/^http:\/\//i, 'ws://')
        .replace(/\/$/, '');
    }
    return this.configService.get<string>('NODE_ENV') === 'production'
      ? 'ws://127.0.0.1:7880'
      : 'wss://live.lidytalk.com';
  }

  private resolveWhisperUrl(): string {
    const base =
      this.configService.get<string>('WHISPER_BASE_URL') ||
      process.env.WHISPER_BASE_URL ||
      'http://127.0.0.1:8000';
    return `${base.replace(/\/$/, '')}/transcribe`;
  }

  private subsRedisKey(roomName: string): string {
    return `livekit:call_tr:subs:${roomName}`;
  }

  private ownerRedisKey(roomName: string): string {
    return `livekit:call_tr:owner:${roomName}`;
  }

  private async getRoomSubscribers(roomName: string): Promise<Record<string, CallTranslationSubscriber>> {
    if (this.redisState?.isReady()) {
      const remote = await this.redisState.getJson<Record<string, CallTranslationSubscriber>>(
        this.subsRedisKey(roomName),
      );
      if (remote) {
        this.localSubscribers.set(roomName, remote);
        return remote;
      }
      this.localSubscribers.delete(roomName);
      return {};
    }
    return this.localSubscribers.get(roomName) ?? {};
  }

  private async saveRoomSubscribers(
    roomName: string,
    subs: Record<string, CallTranslationSubscriber>,
  ): Promise<void> {
    if (Object.keys(subs).length === 0) {
      this.localSubscribers.delete(roomName);
      await this.redisState?.del(this.subsRedisKey(roomName));
      return;
    }
    this.localSubscribers.set(roomName, subs);
    await this.redisState?.setJson(this.subsRedisKey(roomName), subs, SUBS_TTL_SEC);
  }

  /**
   * Assert active LidyTalk Pro entitlement and attach the server-side VAD/Whisper/Ollama
   * translation bot to the LiveKit call room.
   */
  async startForUser(
    requestUser: User,
    params: {
      roomName: string;
      targetLang?: string;
      sourceLang?: string;
      peerUserId?: string;
      includeSelf?: boolean;
    },
  ): Promise<{ active: boolean; roomName: string; targetLang: string }> {
    const freshUser = (await this.usersService.findUserById(requestUser.id).catch(() => null)) ?? requestUser;
    const subscription = buildSubscriptionSnapshot(freshUser);
    if (!subscription.isPro) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'PRO_REQUIRED',
        message: 'Live voice and video call translation requires an active LidyTalk Pro subscription.',
      });
    }

    const inferredPeerId = await this.livekitService.verifyCallRoomMember(
      freshUser.id,
      params.roomName,
      params.peerUserId,
    );

    const normalizedTarget = normalizeTranslationLangCode(
      params.targetLang || freshUser.locale || 'en',
    );
    const targetLang = normalizedTarget === 'auto' ? 'en' : normalizedTarget;
    const sourceLang = params.sourceLang
      ? normalizeTranslationLangCode(params.sourceLang)
      : undefined;

    const subs = { ...(await this.getRoomSubscribers(params.roomName)) };
    subs[freshUser.id] = {
      userId: freshUser.id,
      targetLang,
      sourceLang: sourceLang && sourceLang !== 'auto' ? sourceLang : undefined,
      peerUserId: inferredPeerId || params.peerUserId,
      includeSelf: params.includeSelf !== false,
      updatedAt: Date.now(),
    };
    await this.saveRoomSubscribers(params.roomName, subs);

    await this.ensureAgentSession(params.roomName, subs);

    this.loggingService.info(
      'Enabled Pro live call translation',
      { roomName: params.roomName, userId: freshUser.id, targetLang },
      this.logSource,
    );

    return {
      active: true,
      roomName: params.roomName,
      targetLang,
    };
  }

  async stopForUser(user: User, roomName: string): Promise<{ active: boolean; roomName: string }> {
    const subs = { ...(await this.getRoomSubscribers(roomName)) };
    delete subs[user.id];
    await this.saveRoomSubscribers(roomName, subs);

    const session = this.sessions.get(roomName);
    if (session) {
      session.subscribers.delete(user.id);
      if (session.subscribers.size === 0) {
        await this.closeLocalSession(roomName);
      }
    }

    return { active: false, roomName };
  }

  async stopRoom(roomName: string): Promise<void> {
    this.localSubscribers.delete(roomName);
    await this.redisState?.del(this.subsRedisKey(roomName));
    await this.closeLocalSession(roomName);
  }

  private async ensureAgentSession(
    roomName: string,
    subs: Record<string, CallTranslationSubscriber>,
  ): Promise<void> {
    const existing = this.sessions.get(roomName);
    if (existing && !existing.closed) {
      existing.subscribers = new Map(Object.entries(subs));
      return;
    }

    if (this.redisState?.isReady()) {
      const acquired = await this.redisState.setIfAbsent(
        this.ownerRedisKey(roomName),
        this.instanceId,
        OWNER_LEASE_TTL_SEC,
      );
      if (!acquired) {
        // Another PM2 cluster worker owns this room's translator bot and will pick up subs via Redis sync.
        return;
      }
    }

    const rtc = this.loadRtcNode();
    const apiKey = this.configService.get<string>('LIVEKIT_API_KEY');
    const apiSecret = this.configService.get<string>('LIVEKIT_API_SECRET');
    if (!apiKey || !apiSecret) {
      throw new InternalServerErrorException('LiveKit credentials not configured.');
    }

    const token = new AccessToken(apiKey, apiSecret, {
      identity: TRANSLATOR_BOT_IDENTITY,
      name: 'LidyTalk Call Translator',
      ttl: '3h',
    });
    token.kind = 'agent';
    token.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: false,
      canSubscribe: true,
      canPublishData: true,
      hidden: true,
      agent: true,
    });

    const room = new rtc.Room();
    const session: RoomTranslationSession = {
      roomName,
      room,
      subscribers: new Map(Object.entries(subs)),
      speakerProfiles: new Map(),
      speakerQueues: new Map(),
      trackAbortControllers: new Map(),
      closed: false,
    };
    this.sessions.set(roomName, session);

    const isHuman = (p: any): boolean => {
      const id = String(p?.identity || '');
      if (!id || id.startsWith('EG_') || id.startsWith('TR_')) return false;
      const kind = Number(p?.kind ?? 0);
      return kind !== 2 && kind !== 4;
    };

    const countHumans = (): number => {
      let count = 0;
      for (const p of room.remoteParticipants.values()) {
        if (isHuman(p)) count += 1;
      }
      return count;
    };

    room.on(rtc.RoomEvent.TrackSubscribed, (track: any, _pub: any, participant: any) => {
      if (session.closed || !isHuman(participant)) return;
      if (track?.kind !== rtc.TrackKind.KIND_AUDIO) return;
      this.attachAudioTrackPipeline(rtc, session, participant.identity, track);
    });

    room.on(rtc.RoomEvent.TrackUnsubscribed, (track: any) => {
      const sid = String(track?.sid || '');
      const ctrl = session.trackAbortControllers.get(sid);
      if (ctrl) {
        ctrl.abort();
        session.trackAbortControllers.delete(sid);
      }
    });

    room.on(rtc.RoomEvent.ParticipantDisconnected, (participant: any) => {
      if (!isHuman(participant)) return;
      if (countHumans() === 0) {
        void this.closeLocalSession(roomName);
      }
    });

    room.on(rtc.RoomEvent.Disconnected, () => {
      void this.closeLocalSession(roomName);
    });

    const wsUrl = this.resolveLivekitWsUrl();
    try {
      await room.connect(wsUrl, await token.toJwt(), { autoSubscribe: true, dynacast: false });
    } catch (error: any) {
      await this.closeLocalSession(roomName);
      this.loggingService.error(
        'Failed connecting LiveKit translator bot to room',
        { roomName, wsUrl, error: error?.message ?? String(error) },
        this.logSource,
      );
      throw new InternalServerErrorException('Unable to connect call translation service.');
    }

    // Subscribe to already-published human audio tracks present when bot joined
    for (const participant of room.remoteParticipants.values()) {
      if (!isHuman(participant)) continue;
      for (const pub of participant.trackPublications.values()) {
        if (pub.track && pub.track.kind === rtc.TrackKind.KIND_AUDIO) {
          this.attachAudioTrackPipeline(rtc, session, participant.identity, pub.track);
        }
      }
    }

    // Periodic sync with Redis (handles cross-worker stop/end + lease renewal)
    session.syncTimer = setInterval(() => {
      void this.syncSessionState(session, countHumans());
    }, 2500);
    session.syncTimer.unref?.();

    // Auto-cleanup if room never gets human participants within 30s
    session.idleTimer = setTimeout(() => {
      if (!session.closed && countHumans() === 0) {
        void this.closeLocalSession(roomName);
      }
    }, 30_000);
    session.idleTimer.unref?.();
  }

  private async syncSessionState(session: RoomTranslationSession, humanCount: number): Promise<void> {
    if (session.closed) return;
    const latestSubs = await this.getRoomSubscribers(session.roomName);
    const entries = Object.entries(latestSubs);
    if (entries.length === 0) {
      await this.closeLocalSession(session.roomName);
      return;
    }
    session.subscribers = new Map(entries);
    if (this.redisState?.isReady()) {
      await this.redisState.setString(
        this.ownerRedisKey(session.roomName),
        this.instanceId,
        OWNER_LEASE_TTL_SEC,
      );
    }
    if (humanCount > 0 && session.idleTimer) {
      clearTimeout(session.idleTimer);
      session.idleTimer = undefined;
    }
  }

  private attachAudioTrackPipeline(
    rtc: any,
    session: RoomTranslationSession,
    speakerId: string,
    track: any,
  ): void {
    const trackKey = String(track?.sid || `${speakerId}_${Date.now()}`);
    if (session.trackAbortControllers.has(trackKey)) return;

    const ac = new AbortController();
    session.trackAbortControllers.set(trackKey, ac);

    const chunker = new CallVadChunker({
      sampleRate: 16000,
      frameDurationMs: 20,
      preRollMs: 400,
      hangoverMs: 800,
      minSpeechMs: 320,
      softSplitMs: 8000,
      maxSpeechMs: 10000,
      overlapMs: 300,
      onUtterance: (wav, meta) => {
        this.enqueueUtterance(session, speakerId, wav, meta);
      },
    });

    const stream = new rtc.AudioStream(track, { sampleRate: 16000, numChannels: 1 });
    const reader = stream.getReader();

    void (async () => {
      try {
        while (!ac.signal.aborted && !session.closed) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value?.data) {
            chunker.pushPcm(value.data, value.channels || 1);
          }
        }
      } catch {
        // Track ended or unsubscribed cleanly.
      } finally {
        chunker.flush();
        try {
          await reader.cancel();
        } catch {}
        session.trackAbortControllers.delete(trackKey);
      }
    })();
  }

  private enqueueUtterance(
    session: RoomTranslationSession,
    speakerId: string,
    wav: Buffer,
    meta: { durationMs: number; voicedMs: number; split: boolean },
  ): void {
    if (session.closed || session.subscribers.size === 0) return;

    let queue = session.speakerQueues.get(speakerId);
    if (!queue) {
      queue = { chain: Promise.resolve(), pending: 0 };
      session.speakerQueues.set(speakerId, queue);
    }
    if (queue.pending >= MAX_QUEUED_CHUNKS_PER_SPEAKER) {
      // Drop oldest overflow backlog instead of building multi-second lag.
      return;
    }

    queue.pending += 1;
    queue.chain = queue.chain
      .then(() => this.processUtterance(session, speakerId, wav, meta))
      .catch((err: any) => {
        this.loggingService.warn(
          'Call utterance translation error',
          { roomName: session.roomName, speakerId, error: err?.message ?? String(err) },
          this.logSource,
        );
      })
      .finally(() => {
        if (queue) queue.pending = Math.max(0, queue.pending - 1);
      });
  }

  async processUtterance(
    session: Pick<RoomTranslationSession, 'roomName' | 'room' | 'subscribers' | 'speakerProfiles' | 'closed'>,
    speakerId: string,
    wav: Buffer,
    meta: { durationMs: number; voicedMs: number; split: boolean },
    deps?: {
      transcribeFn?: (wavBuf: Buffer, language?: string) => Promise<{ text: string; language?: string }>;
    },
  ): Promise<void> {
    if (session.closed || session.subscribers.size === 0) return;

    const speakerProfile = await this.resolveSpeakerProfile(session, speakerId);
    const speakerSubscriber = session.subscribers.get(speakerId);
    const languageHint =
      speakerSubscriber?.sourceLang ||
      (speakerProfile.locale ? normalizeTranslationLangCode(speakerProfile.locale) : undefined);

    const { text, language: detectedRaw } = deps?.transcribeFn
      ? await deps.transcribeFn(wav, languageHint)
      : await this.transcribeWav(wav, languageHint);

    if (isLikelyWhisperHallucination(text, meta.voicedMs)) {
      return;
    }

    const originalText = text.trim();
    const detectedLang = normalizeTranslationLangCode(detectedRaw || languageHint || 'auto');

    for (const sub of session.subscribers.values()) {
      if (session.closed) break;
      if (speakerId === sub.userId && !sub.includeSelf) {
        continue;
      }

      // If speaker is the subscriber themselves, translate into peer's language when known; otherwise translate peer speech into subscriber's targetLang.
      let targetLang = sub.targetLang;
      if (speakerId === sub.userId) {
        if (sub.peerUserId) {
          const peerProfile = await this.resolveSpeakerProfile(session, sub.peerUserId);
          const peerLang = normalizeTranslationLangCode(peerProfile.locale || '');
          if (peerLang && peerLang !== 'auto') {
            targetLang = peerLang;
          }
        }
      }

      let translatedText = originalText;
      if (targetLang && targetLang !== 'auto' && detectedLang !== targetLang) {
        try {
          const res = await this.translatorService.translate(
            originalText,
            targetLang,
            detectedLang || 'auto',
          );
          if (res?.translatedText?.trim()) {
            translatedText = res.translatedText.trim();
          }
        } catch {
          translatedText = originalText;
        }
      }

      const payload: CallCaptionPayload = {
        id: randomUUID(),
        roomName: session.roomName,
        speakerId,
        speakerName: speakerProfile.name,
        originalText,
        translatedText,
        sourceLang: detectedLang,
        targetLang,
        ts: Date.now(),
      };

      const encoded = Buffer.from(JSON.stringify(payload), 'utf8');
      await session.room?.localParticipant?.publishData(encoded, {
        reliable: true,
        topic: CAPTION_TOPIC,
        destination_identities: [sub.userId],
      });
    }
  }

  private async resolveSpeakerProfile(
    session: Pick<RoomTranslationSession, 'speakerProfiles'>,
    userId: string,
  ): Promise<{ name: string; locale: string }> {
    const cached = session.speakerProfiles.get(userId);
    if (cached) return cached;
    const user = await this.usersService.findUserById(userId).catch(() => null);
    const resolved = {
      name: user?.nickname || user?.name || user?.userId || 'Participant',
      locale: user?.locale || '',
    };
    session.speakerProfiles.set(userId, resolved);
    return resolved;
  }

  private async transcribeWav(
    wav: Buffer,
    languageHint?: string,
  ): Promise<{ text: string; language?: string }> {
    const form = new FormData();
    const cleanedLang =
      languageHint && languageHint !== 'auto' ? normalizeTranslationLangCode(languageHint) : undefined;
    if (cleanedLang && cleanedLang !== 'auto') {
      form.append('language', cleanedLang);
    }
    form.append('file', wav, {
      filename: 'utterance.wav',
      contentType: 'audio/wav',
    });
    const res = await axios.post<{ text?: string; language?: string }>(this.resolveWhisperUrl(), form, {
      headers: form.getHeaders(),
      timeout: 20_000,
    });
    return {
      text: typeof res.data?.text === 'string' ? res.data.text : '',
      language: res.data?.language,
    };
  }

  private async closeLocalSession(roomName: string): Promise<void> {
    const session = this.sessions.get(roomName);
    if (!session) return;
    session.closed = true;
    this.sessions.delete(roomName);

    if (session.syncTimer) clearInterval(session.syncTimer);
    if (session.idleTimer) clearTimeout(session.idleTimer);
    for (const ctrl of session.trackAbortControllers.values()) {
      ctrl.abort();
    }
    session.trackAbortControllers.clear();

    try {
      await session.room?.disconnect();
    } catch {}

    if (this.redisState?.isReady()) {
      const owner = await this.redisState.getString(this.ownerRedisKey(roomName)).catch(() => null);
      if (owner === this.instanceId) {
        await this.redisState.del(this.ownerRedisKey(roomName));
      }
    }
  }

  private loadRtcNode(): any {
    try {
      // Lazy-load native LiveKit RTC bindings so startup never fails on unsupported hosts.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      return require('@livekit/rtc-node');
    } catch (error: any) {
      this.loggingService.error(
        'Failed to load @livekit/rtc-node runtime',
        { error: error?.message ?? String(error) },
        this.logSource,
      );
      throw new InternalServerErrorException('Live call translation runtime is unavailable.');
    }
  }
}
