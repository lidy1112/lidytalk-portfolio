import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  OnModuleDestroy,
  Optional,
  forwardRef,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AccessToken,
  EgressClient,
  EgressInfo,
  EgressStatus,
  EncodedFileOutput,
  EncodedFileType,
  EncodingOptionsPreset,
  RoomServiceClient,
  WebhookConfig,
  WebhookReceiver,
} from 'livekit-server-sdk';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { chmodSync, copyFileSync, existsSync, mkdirSync, statSync, unlinkSync } from 'node:fs';
import { basename, join } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
import { DataSource } from 'typeorm';
import { LoggingService } from '../logging/logging.service';
import { FcmService } from '../fcm/fcm.service';
import { NotificationsService } from '../notifications/notifications.service';
import { UsersService } from '../users/users.service';
import { User } from '../users/entities/user.entity';
import { ChatRoomsService } from '../chatrooms/chatrooms.service';
import { ChatGateway } from '../chatrooms/chat.gateway';
import { FriendsService } from '../friends/friends.service';
import { attachmentRoot, recordingsRoot } from '../chat-settings/attachment-storage';
import { RedisStateService } from '../common/services/redis-state.service';
import { formatCallSignalPushNotification } from '../common/i18n/push-notification-labels';

interface PendingCallMeta {
  roomName: string;
  callerId: string;
  calleeId: string;
  callType: 'video' | 'audio';
  accepted?: boolean;
  updatedAt: number;
}

interface RecordingSession {
  egressId: string;
  roomName: string;
  chatRoomId: string;
  callerId: string;
  calleeId: string;
  callType: 'video' | 'audio';
  tempFileName: string;
  startedAt: number;
  egressActiveAt?: number;
  peerConnectedAt?: number;
  wasAccepted?: boolean;
  egressActive?: boolean;
}

const CALL_ROOM_UUID_RE =
  /^call_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const RECORDING_FILE_RE =
  /^call__([0-9a-f-]{36})__([0-9a-f-]{36})__(audio|video)__([^_]+)__([0-9a-f]+)\.(mp3|mp4)$/i;

@Injectable()
export class LivekitService implements OnModuleDestroy {
  private readonly apiKey: string;
  private readonly apiSecret: string;
  private readonly livekitHttpUrl: string;
  private readonly webhookUrl: string;
  private readonly logSource = 'LivekitService';

  private egressClient?: EgressClient;
  private roomServiceClient?: RoomServiceClient;
  private webhookReceiver?: WebhookReceiver;

  private static readonly CALL_STATE_TTL_SECONDS = 4 * 60 * 60;
  private static readonly RING_TIMEOUT_MS = 45_000;

  private readonly pendingCalls = new Map<string, PendingCallMeta>();
  private readonly missedCallTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly activeRecordingsByRoom = new Map<string, RecordingSession>();
  private readonly sessionsByEgressId = new Map<string, RecordingSession>();
  private readonly startingLocks = new Map<string, Promise<{ recording: boolean; egressId?: string; callType?: 'video' | 'audio'; status?: string }>>();
  private readonly finalizingLocks = new Map<string, Promise<void>>();
  private readonly finalizedEgressIds = new Set<string>();
  private readonly discardedEgressIds = new Set<string>();

  constructor(
    private configService: ConfigService,
    private loggingService: LoggingService,
    private fcmService: FcmService,
    private notificationsService: NotificationsService,
    @Inject(forwardRef(() => UsersService))
    private usersService: UsersService,
    @Optional()
    @Inject(forwardRef(() => ChatRoomsService))
    private chatRoomsService?: ChatRoomsService,
    @Optional()
    private dataSource?: DataSource,
    @Optional()
    private readonly redisState?: RedisStateService,
    @Optional()
    @Inject(forwardRef(() => ChatGateway))
    private readonly chatGateway?: ChatGateway,
    @Optional()
    @Inject(forwardRef(() => FriendsService))
    private readonly friendsService?: FriendsService,
    @Optional()
    @Inject(forwardRef(() => require('./call-translation.service').CallTranslationService))
    private readonly callTranslationService?: { stopRoom: (roomName: string) => Promise<void> },
  ) {
    this.apiKey = this.configService.get<string>('LIVEKIT_API_KEY')!;
    this.apiSecret = this.configService.get<string>('LIVEKIT_API_SECRET')!;
    this.livekitHttpUrl = this.resolveLivekitHttpUrl();
    this.webhookUrl = this.resolveWebhookUrl();

    if (!this.apiKey || !this.apiSecret) {
      this.loggingService.warn(
        'LiveKit API Key or Secret is missing from environment variables.',
        {},
        this.logSource,
      );
    }
  }

  private resolveLivekitHttpUrl(): string {
    const internal =
      this.configService.get<string>('LIVEKIT_INTERNAL_URL') ||
      this.configService.get<string>('LIVEKIT_API_HOST');
    if (internal && /^(https?|wss?):\/\//i.test(internal)) {
      return internal
        .replace(/^wss:\/\//i, 'https://')
        .replace(/^ws:\/\//i, 'http://')
        .replace(/\/$/, '');
    }
    const configured = this.configService.get<string>('LIVEKIT_URL');
    if (
      configured &&
      /^(https?|wss?):\/\//i.test(configured) &&
      !configured.includes('live.lidytalk.com')
    ) {
      return configured
        .replace(/^wss:\/\//i, 'https://')
        .replace(/^ws:\/\//i, 'http://')
        .replace(/\/$/, '');
    }
    return this.configService.get<string>('NODE_ENV') === 'production'
      ? 'http://127.0.0.1:7880'
      : 'https://api.example.com';
  }

  private resolveWebhookUrl(): string {
    const configured = this.configService.get<string>('LIVEKIT_WEBHOOK_URL');
    if (configured && /^https?:\/\//i.test(configured)) {
      return configured;
    }
    const rawPort = this.configService.get<string>('PORT') || process.env.PORT;
    const port = rawPort && /^\d+$/.test(String(rawPort)) ? rawPort : '3002';
    return `http://127.0.0.1:${port}/livekit/webhook`;
  }

  private resolveUploadsPath(): string {
    const configured = this.configService.get<string>('app.paths.uploads');
    if (configured && configured.length > 0 && configured !== 'key') {
      return configured;
    }
    return process.env.PATH_UPLOADS || join(process.cwd(), 'public', 'uploads');
  }

  private getEgressClient(): EgressClient {
    if (!this.apiKey || !this.apiSecret) {
      throw new InternalServerErrorException('LiveKit configuration is missing.');
    }
    return (this.egressClient ??= new EgressClient(this.livekitHttpUrl, this.apiKey, this.apiSecret));
  }

  private getRoomServiceClient(): RoomServiceClient {
    if (!this.apiKey || !this.apiSecret) {
      throw new InternalServerErrorException('LiveKit configuration is missing.');
    }
    return (this.roomServiceClient ??= new RoomServiceClient(this.livekitHttpUrl, this.apiKey, this.apiSecret));
  }

  private getWebhookReceiver(): WebhookReceiver {
    if (!this.apiKey || !this.apiSecret) {
      throw new InternalServerErrorException('LiveKit configuration is missing.');
    }
    return (this.webhookReceiver ??= new WebhookReceiver(this.apiKey, this.apiSecret));
  }

  private parseCallRoomParticipants(roomName: string): [string, string] | null {
    const match = CALL_ROOM_UUID_RE.exec(roomName);
    if (!match) return null;
    return [match[1], match[2]];
  }

  private async getPendingCall(roomName: string): Promise<PendingCallMeta | undefined> {
    if (this.redisState?.isReady()) {
      const remote = await this.redisState.getJson<PendingCallMeta>(`livekit:pending:${roomName}`);
      if (remote) {
        this.pendingCalls.set(roomName, remote);
        return remote;
      }
      this.pendingCalls.delete(roomName);
      return undefined;
    }
    return this.pendingCalls.get(roomName);
  }

  private async setPendingCall(roomName: string, meta: PendingCallMeta): Promise<void> {
    this.pendingCalls.set(roomName, meta);
    await this.redisState?.setJson(
      `livekit:pending:${roomName}`,
      meta,
      LivekitService.CALL_STATE_TTL_SECONDS,
    );
  }

  private async deletePendingCall(roomName: string): Promise<void> {
    this.pendingCalls.delete(roomName);
    await this.redisState?.del(`livekit:pending:${roomName}`);
  }

  private async getRecordingSessionByRoom(roomName: string): Promise<RecordingSession | undefined> {
    if (this.redisState?.isReady()) {
      const remote = await this.redisState.getJson<RecordingSession>(`livekit:rec:${roomName}`);
      if (remote) {
        this.activeRecordingsByRoom.set(roomName, remote);
        return remote;
      }
      this.activeRecordingsByRoom.delete(roomName);
      return undefined;
    }
    return this.activeRecordingsByRoom.get(roomName);
  }

  private async getRecordingSessionByEgressId(egressId: string): Promise<RecordingSession | undefined> {
    if (this.redisState?.isReady()) {
      const remote = await this.redisState.getJson<RecordingSession>(`livekit:egress:${egressId}`);
      if (remote) {
        this.sessionsByEgressId.set(egressId, remote);
        return remote;
      }
      this.sessionsByEgressId.delete(egressId);
      return undefined;
    }
    return this.sessionsByEgressId.get(egressId);
  }

  private async saveRecordingSession(session: RecordingSession): Promise<void> {
    this.activeRecordingsByRoom.set(session.roomName, session);
    this.sessionsByEgressId.set(session.egressId, session);
    await Promise.all([
      this.redisState?.setJson(
        `livekit:rec:${session.roomName}`,
        session,
        LivekitService.CALL_STATE_TTL_SECONDS,
      ),
      this.redisState?.setJson(
        `livekit:egress:${session.egressId}`,
        session,
        LivekitService.CALL_STATE_TTL_SECONDS,
      ),
    ]);
  }

  private async syncSessionUpdate(session: RecordingSession): Promise<void> {
    this.sessionsByEgressId.set(session.egressId, session);
    const currentRoomSession = await this.getRecordingSessionByRoom(session.roomName);
    const tasks: Array<Promise<void> | undefined> = [
      this.redisState?.setJson(
        `livekit:egress:${session.egressId}`,
        session,
        LivekitService.CALL_STATE_TTL_SECONDS,
      ),
    ];
    if (currentRoomSession?.egressId === session.egressId) {
      this.activeRecordingsByRoom.set(session.roomName, session);
      tasks.push(
        this.redisState?.setJson(
          `livekit:rec:${session.roomName}`,
          session,
          LivekitService.CALL_STATE_TTL_SECONDS,
        ),
      );
    }
    await Promise.all(tasks);
  }

  private async clearRoomRecording(roomName: string, expectedEgressId?: string): Promise<void> {
    if (expectedEgressId) {
      const current = await this.getRecordingSessionByRoom(roomName);
      if (current?.egressId !== expectedEgressId) return;
    }
    this.activeRecordingsByRoom.delete(roomName);
    await this.redisState?.del(`livekit:rec:${roomName}`);
  }

  private async clearEgressSession(egressId: string): Promise<void> {
    this.sessionsByEgressId.delete(egressId);
    await this.redisState?.del(`livekit:egress:${egressId}`);
  }

  private async markEgressDiscarded(egressId: string): Promise<void> {
    this.discardedEgressIds.add(egressId);
    await this.redisState?.setString(
      `livekit:discarded:${egressId}`,
      '1',
      LivekitService.CALL_STATE_TTL_SECONDS,
    );
  }

  private async isEgressDiscarded(egressId: string): Promise<boolean> {
    if (this.discardedEgressIds.has(egressId)) return true;
    if (this.redisState?.isReady()) {
      return (await this.redisState.getString(`livekit:discarded:${egressId}`)) === '1';
    }
    return false;
  }

  private async clearEgressDiscarded(egressId: string): Promise<void> {
    this.discardedEgressIds.delete(egressId);
    await this.redisState?.del(`livekit:discarded:${egressId}`);
  }

  private async markEgressFinalized(egressId: string): Promise<void> {
    this.finalizedEgressIds.add(egressId);
    await this.redisState?.setString(
      `livekit:finalized:${egressId}`,
      '1',
      LivekitService.CALL_STATE_TTL_SECONDS,
    );
  }

  private async isEgressFinalized(egressId: string): Promise<boolean> {
    if (this.finalizedEgressIds.has(egressId)) return true;
    if (this.redisState?.isReady()) {
      return (await this.redisState.getString(`livekit:finalized:${egressId}`)) === '1';
    }
    return false;
  }

  onModuleDestroy(): void {
    for (const timer of this.missedCallTimers.values()) {
      clearTimeout(timer);
    }
    this.missedCallTimers.clear();
  }

  private clearMissedCallTimer(roomName: string): void {
    const existing = this.missedCallTimers.get(roomName);
    if (existing) {
      clearTimeout(existing);
      this.missedCallTimers.delete(roomName);
    }
  }

  private scheduleMissedCallTimer(meta: PendingCallMeta): void {
    if (process.env.JEST_WORKER_ID !== undefined) return;
    this.clearMissedCallTimer(meta.roomName);
    const timer = setTimeout(() => {
      this.missedCallTimers.delete(meta.roomName);
      void this.handleUnansweredCallTimeout(meta.roomName, meta.updatedAt);
    }, LivekitService.RING_TIMEOUT_MS);
    if (typeof (timer as any).unref === 'function') {
      (timer as any).unref();
    }
    this.missedCallTimers.set(meta.roomName, timer);
  }

  private async handleUnansweredCallTimeout(roomName: string, expectedUpdatedAt: number): Promise<void> {
    const pending = await this.getPendingCall(roomName);
    if (!pending || pending.accepted || pending.updatedAt !== expectedUpdatedAt) {
      return;
    }
    await this.deletePendingCall(roomName);
    await this.stopRoomEgress(roomName, true);

    const [callerUser, calleeUser] = await Promise.all([
      this.usersService.findUserById(pending.callerId).catch(() => null),
      this.usersService.findUserById(pending.calleeId).catch(() => null),
    ]);

    if (callerUser) {
      const ended = formatCallSignalPushNotification(callerUser.locale, 'ended');
      await this.dispatchCallSignal(
        callerUser,
        { type: 'video_call_end', roomName, callerId: pending.callerId, reason: 'missed' },
        ended.title,
        ended.body,
        { isInvite: false, logContext: { roomName, reason: 'missed_timeout', target: callerUser.id } },
      ).catch(() => undefined);
    }

    if (calleeUser) {
      const localizeEnded = (locale?: string | null) =>
        formatCallSignalPushNotification(locale ?? calleeUser.locale, 'ended');
      const ended = localizeEnded(calleeUser.locale);
      await this.notificationsService.createNotification(
        calleeUser.id,
        ended.title,
        ended.body,
        {
          type: 'video_call_end',
          callType: pending.callType,
          roomName,
          callerId: pending.callerId,
          callerName: callerUser?.nickname || callerUser?.name || '',
          reason: 'missed',
        },
      ).catch(() => undefined);
      await this.dispatchCallSignal(
        calleeUser,
        {
          type: 'video_call_end',
          callType: pending.callType,
          roomName,
          callerId: pending.callerId,
          reason: 'missed',
        },
        ended.title,
        ended.body,
        { isInvite: false, logContext: { roomName, reason: 'missed_timeout', target: calleeUser.id } },
      ).catch(() => undefined);
    }
  }

  private async isDirectRoomMutedByRecipient(
    recipientId: string,
    callerId: string,
  ): Promise<boolean> {
    if (!this.dataSource?.isInitialized) return false;
    try {
      const rows = await this.dataSource.query(
        `SELECT crp.isMuted FROM chat_room_preferences crp
         JOIN chat_participants cp1
           ON cp1.roomId COLLATE utf8mb4_unicode_ci = crp.roomId COLLATE utf8mb4_unicode_ci
          AND cp1.userId = ?
         JOIN chat_participants cp2
           ON cp2.roomId COLLATE utf8mb4_unicode_ci = crp.roomId COLLATE utf8mb4_unicode_ci
          AND cp2.userId = ?
         WHERE crp.userId = ? AND crp.isMuted = 1
           AND (SELECT COUNT(*) FROM chat_participants cp3
                WHERE cp3.roomId COLLATE utf8mb4_unicode_ci = crp.roomId COLLATE utf8mb4_unicode_ci) = 2
         LIMIT 1`,
        [recipientId, callerId, recipientId],
      );
      return Array.isArray(rows) && rows.length > 0;
    } catch {
      return false;
    }
  }

  async verifyCallRoomMember(userId: string, roomName: string, peerUserId?: string): Promise<string> {
    return this.assertRoomMember(userId, roomName, peerUserId);
  }

  private async assertRoomMember(userId: string, roomName: string, peerUserId?: string): Promise<string> {
    const parsed = this.parseCallRoomParticipants(roomName);
    if (parsed) {
      const [a, b] = parsed;
      if (userId === a) return b;
      if (userId === b) return a;
      throw new ForbiddenException('You are not a participant of this call.');
    }
    const pending = await this.getPendingCall(roomName);
    if (pending && (pending.callerId === userId || pending.calleeId === userId)) {
      return pending.callerId === userId ? pending.calleeId : pending.callerId;
    }
    if (peerUserId) return peerUserId;
    throw new BadRequestException('Invalid call room identifier.');
  }

  async createToken(
    roomName: string,
    participantName: string,
    requesterUserId?: string,
  ): Promise<string> {
    if (!this.apiKey || !this.apiSecret) {
      throw new InternalServerErrorException('LiveKit configuration is missing.');
    }

    if (requesterUserId) {
      if (participantName !== requesterUserId) {
        throw new ForbiddenException('participantName must match authenticated user.');
      }
      const parsed = this.parseCallRoomParticipants(roomName);
      if (parsed) {
        const [a, b] = parsed;
        if (requesterUserId !== a && requesterUserId !== b) {
          throw new ForbiddenException('You are not authorized for this call room.');
        }
      } else {
        const pending = await this.getPendingCall(roomName);
        const inPending = Boolean(
          pending && (pending.callerId === requesterUserId || pending.calleeId === requesterUserId),
        );
        if (!inPending) {
          if (this.chatRoomsService?.requireMember) {
            await this.chatRoomsService.requireMember(roomName, requesterUserId);
          } else {
            throw new ForbiddenException('You are not authorized for this call room.');
          }
        }
      }
    }

    try {
      const at = new AccessToken(this.apiKey, this.apiSecret, {
        identity: participantName,
      });

      at.addGrant({
        roomJoin: true,
        room: roomName,
        canPublish: true,
        canSubscribe: true,
      });

      const token = await at.toJwt();

      this.loggingService.info(
        'LiveKit token generated successfully',
        { roomName, participantName },
        this.logSource,
      );

      return token;
    } catch (error) {
      this.loggingService.error(
        'Error generating LiveKit token',
        { roomName, participantName, error: error.message },
        this.logSource,
      );
      throw new InternalServerErrorException('Failed to generate video call token.');
    }
  }

  async inviteToCall(caller: User, targetUserId: string, roomName: string, callType: 'video' | 'audio' = 'video'): Promise<void> {
    if (targetUserId === caller.id) {
      throw new BadRequestException('Cannot call yourself.');
    }
    const targetUser = await this.usersService.findUserById(targetUserId);
    if (!targetUser) {
      throw new NotFoundException('Target user not found.');
    }

    if (this.friendsService) {
      const [calleeBlockedCaller, callerBlockedCallee] = await Promise.all([
        this.friendsService.isUserBlocked(targetUserId, caller.id),
        this.friendsService.isUserBlocked(caller.id, targetUserId),
      ]);
      if (calleeBlockedCaller || callerBlockedCallee) {
        throw new ForbiddenException('Call cannot be completed due to block status.');
      }
    }

    const isAudio = callType === 'audio';
    const normalizedCallType: 'video' | 'audio' = isAudio ? 'audio' : 'video';
    const pendingMeta: PendingCallMeta = {
      roomName,
      callerId: caller.id,
      calleeId: targetUserId,
      callType: normalizedCallType,
      updatedAt: Date.now(),
    };
    await this.setPendingCall(roomName, pendingMeta);

    const isMuted = await this.isDirectRoomMutedByRecipient(targetUserId, caller.id);
    if (isMuted) {
      this.loggingService.info('Skipping call push for muted 1:1 conversation', { callerId: caller.id, targetUserId, roomName }, this.logSource);
      return;
    }
    this.scheduleMissedCallTimer(pendingMeta);

    const logContext = { callerId: caller.id, targetUserId, roomName, callType };
    this.loggingService.info('Sending call invitation', logContext, this.logSource);

    const localizeInvite = (locale?: string | null) =>
      formatCallSignalPushNotification(locale ?? targetUser.locale, 'invite', {
        actorName: caller.nickname || caller.name,
        callType: normalizedCallType,
      });
    const { title: notificationTitle, body: notificationBody } = localizeInvite(targetUser.locale);
    const notificationData = {
      type: 'video_call_invite',
      callType: normalizedCallType,
      roomName,
      callerId: caller.id,
      callerName: caller.nickname || caller.name || '',
      callerProfileImageUrl: caller.profileImageUrl || '',
      click_action: 'FLUTTER_NOTIFICATION_CLICK',
    };

    const deliveredAny = await this.dispatchCallSignal(
      targetUser,
      notificationData,
      notificationTitle,
      notificationBody,
      { isInvite: true, logContext, localizeFallback: localizeInvite },
    );
    if (!deliveredAny) {
      await this.notificationsService.createNotification(
        targetUser.id,
        notificationTitle,
        notificationBody,
        notificationData,
      );
      this.loggingService.info('Manual notification log created (no push target)', logContext, this.logSource);
    }
  }

  async acceptCall(accepter: User, callerId: string, roomName: string, callType: 'video' | 'audio' = 'video'): Promise<void> {
    this.clearMissedCallTimer(roomName);
    const caller = await this.usersService.findUserById(callerId);
    if (!caller) throw new NotFoundException('Caller user not found.');

    const existing = await this.getPendingCall(roomName);
    const effectiveCallType: 'video' | 'audio' =
      callType === 'audio' ? 'audio' : existing?.callType ?? 'video';
    await this.setPendingCall(roomName, {
      roomName,
      callerId,
      calleeId: accepter.id,
      callType: effectiveCallType,
      accepted: true,
      updatedAt: Date.now(),
    });

    // Mark any pre-warmed egress session for this room as accepted so it saves on hang-up.
    const existingSession = await this.getRecordingSessionByRoom(roomName);
    if (existingSession) {
      existingSession.wasAccepted = true;
      existingSession.peerConnectedAt ??= Date.now();
      await this.syncSessionUpdate(existingSession);
    }

    // Start LiveKit egress immediately when callee accepts before awaiting FCM delivery
    // so container warm-up runs in parallel with signaling and WebRTC setup.
    void this.startRecordingIfReady(accepter, roomName, effectiveCallType, callerId).catch((err) => {
      this.loggingService.warn(
        'Pre-warm call recording on accept failed',
        { roomName, error: err?.message ?? String(err) },
        this.logSource,
      );
    });

    const data = {
      type: 'video_call_accept',
      callType: callType === 'audio' ? 'audio' : 'video',
      roomName,
      accepterId: accepter.id,
      click_action: 'FLUTTER_NOTIFICATION_CLICK',
    };
    const localizeAccepted = (locale?: string | null) =>
      formatCallSignalPushNotification(locale ?? caller.locale, 'accepted', {
        actorName: accepter.nickname || accepter.name,
      });
    const acceptedText = localizeAccepted(caller.locale);
    await this.dispatchCallSignal(
      caller,
      data,
      acceptedText.title,
      acceptedText.body,
      { isInvite: false, logContext: { roomName, accepterId: accepter.id, callerId }, localizeFallback: localizeAccepted },
    );
  }

  async declineCall(decliner: User, callerId: string, roomName: string): Promise<void> {
    this.clearMissedCallTimer(roomName);
    await this.deletePendingCall(roomName);
    // Stop and discard any pre-warmed egress so unanswered/declined calls never post a recording.
    await this.stopRoomEgress(roomName, true);
    const callerUser = await this.usersService.findUserById(callerId);
    if (!callerUser) {
      throw new NotFoundException('Caller user not found.');
    }

    const logContext = { declinerId: decliner.id, callerId, roomName };
    this.loggingService.info('Sending video call decline notification', logContext, this.logSource);

    const localizeDeclined = (locale?: string | null) =>
      formatCallSignalPushNotification(locale ?? callerUser.locale, 'declined', {
        actorName: decliner.nickname || decliner.name,
      });
    const { title: notificationTitle, body: notificationBody } = localizeDeclined(callerUser.locale);
    const notificationData = {
      type: 'video_call_declined',
      roomName,
      declinerId: decliner.id,
      declinerName: decliner.nickname || decliner.name || '',
      click_action: 'FLUTTER_NOTIFICATION_CLICK',
    };

    await this.dispatchCallSignal(
      callerUser,
      notificationData,
      notificationTitle,
      notificationBody,
      { isInvite: false, logContext, localizeFallback: localizeDeclined },
    );
  }

  async startRecordingIfReady(
    user: User,
    roomName: string,
    callType?: 'video' | 'audio',
    peerUserId?: string,
  ): Promise<{ recording: boolean; egressId?: string; callType?: 'video' | 'audio'; status?: string }> {
    const inferredPeerId = await this.assertRoomMember(user.id, roomName, peerUserId);
    const inFlight = this.startingLocks.get(roomName);
    if (inFlight) return inFlight;

    const task = this._startRecordingInternal(user, roomName, inferredPeerId, callType);
    this.startingLocks.set(roomName, task);
    try {
      return await task;
    } finally {
      this.startingLocks.delete(roomName);
    }
  }

  private async _startRecordingInternal(
    user: User,
    roomName: string,
    inferredPeerId: string,
    requestedCallType?: 'video' | 'audio',
  ): Promise<{ recording: boolean; egressId?: string; callType?: 'video' | 'audio'; status?: string }> {
    const active = await this.getRecordingSessionByRoom(roomName);
    const pendingForRoom = await this.getPendingCall(roomName);
    if (active) {
      let dirty = false;
      if ((pendingForRoom?.accepted || active.callerId !== user.id) && !active.wasAccepted) {
        active.wasAccepted = true;
        active.peerConnectedAt ??= Date.now();
        dirty = true;
      }
      if (!active.egressActive) {
        const list = await this.getEgressClient().listEgress({ egressId: active.egressId }).catch(() => [] as EgressInfo[]);
        if (list[0]?.status === EgressStatus.EGRESS_ACTIVE) {
          active.egressActive = true;
          active.egressActiveAt ??= Date.now();
          dirty = true;
        }
      }
      if (dirty) {
        await this.syncSessionUpdate(active);
      }
      return {
        recording: true,
        egressId: active.egressId,
        callType: active.callType,
        status: active.egressActive ? 'active' : 'starting',
      };
    }

    try {
      const egress = this.getEgressClient();
      const existingEgresses = await egress.listEgress({ roomName, active: true });
      const activeServerEgress = existingEgresses.find(
        (info) =>
          info.status === EgressStatus.EGRESS_STARTING ||
          info.status === EgressStatus.EGRESS_ACTIVE,
      );
      if (activeServerEgress) {
        return {
          recording: true,
          egressId: activeServerEgress.egressId,
          callType: requestedCallType ?? pendingForRoom?.callType ?? 'video',
          status:
            activeServerEgress.status === EgressStatus.EGRESS_ACTIVE ? 'active' : 'starting',
        };
      }

      const participants = await this.getRoomServiceClient().listParticipants(roomName);
      const humanParticipants = participants.filter(
        (p) =>
          !p.identity?.startsWith('EG_') &&
          !p.identity?.startsWith('TR_') &&
          !p.permission?.hidden &&
          Number((p as any).kind ?? 0) !== 2 &&
          Number((p as any).kind ?? 0) !== 4,
      );
      const pending = pendingForRoom ?? (await this.getPendingCall(roomName));
      // Pre-warm immediately once an invite exists and caller is in the room so Egress container boot
      // overlaps with ringing; direct calls without pending metadata still wait for 2 peers.
      const requiredParticipants = pending ? 1 : 2;
      if (humanParticipants.length < requiredParticipants) {
        return { recording: false, status: 'waiting_for_peer' };
      }

      const callerId = pending?.callerId ?? user.id;
      const calleeId = pending
        ? pending.callerId === callerId
          ? pending.calleeId
          : pending.callerId
        : inferredPeerId;
      const effectiveCallType: 'video' | 'audio' =
        pending?.callType ?? requestedCallType ?? 'video';

      if (!this.chatRoomsService) {
        this.loggingService.warn('ChatRoomsService unavailable for call recording', { roomName }, this.logSource);
        return { recording: false, status: 'unavailable' };
      }

      const callerUser =
        callerId === user.id ? user : await this.usersService.findUserById(callerId);
      if (!callerUser) {
        return { recording: false, status: 'caller_not_found' };
      }

      const chatRoom = await this.chatRoomsService.createChatRoom(
        { participantUserIds: [calleeId] },
        callerUser,
      );

      const uploadsPath = this.resolveUploadsPath();
      const recDir = recordingsRoot(uploadsPath);
      mkdirSync(recDir, { recursive: true });
      try {
        chmodSync(recDir, 0o777);
      } catch {
        // Ignore if chmod is restricted on host filesystem.
      }

      const ext = effectiveCallType === 'audio' ? 'mp3' : 'mp4';
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const shortTag = randomUUID().replace(/-/g, '').slice(0, 8);
      const tempFileName = `call__${chatRoom.id}__${callerUser.id}__${effectiveCallType}__${stamp}__${shortTag}.${ext}`;
      const containerFilePath = `/out/private-chat-files/_recordings/${tempFileName}`;

      const output = {
        file: new EncodedFileOutput({
          fileType: effectiveCallType === 'audio' ? EncodedFileType.MP3 : EncodedFileType.MP4,
          filepath: containerFilePath,
        }),
      };

      const info = await egress.startRoomCompositeEgress(roomName, output, {
        audioOnly: effectiveCallType === 'audio',
        layout: 'grid',
        encodingOptions:
          effectiveCallType === 'audio' ? undefined : EncodingOptionsPreset.H264_720P_30,
        webhooks: [
          new WebhookConfig({
            url: this.webhookUrl,
            signingKey: this.apiKey,
          }),
        ],
      });

      const session: RecordingSession = {
        egressId: info.egressId,
        roomName,
        chatRoomId: chatRoom.id,
        callerId: callerUser.id,
        calleeId,
        callType: effectiveCallType,
        tempFileName,
        startedAt: Date.now(),
        egressActiveAt: info.status === EgressStatus.EGRESS_ACTIVE ? Date.now() : undefined,
        peerConnectedAt:
          Boolean(pending?.accepted) || humanParticipants.length >= 2 ? Date.now() : undefined,
        wasAccepted: Boolean(pending?.accepted) || humanParticipants.length >= 2,
        egressActive: info.status === EgressStatus.EGRESS_ACTIVE,
      };
      await this.saveRecordingSession(session);

      this.loggingService.info(
        'Started LiveKit call recording egress',
        { roomName, egressId: info.egressId, chatRoomId: chatRoom.id, callType: effectiveCallType, tempFileName },
        this.logSource,
      );

      return {
        recording: true,
        egressId: info.egressId,
        callType: effectiveCallType,
        status: session.egressActive ? 'active' : 'starting',
      };
    } catch (error: any) {
      this.loggingService.error(
        'Failed to start LiveKit call recording egress',
        { roomName, error: error?.message ?? String(error) },
        this.logSource,
      );
      return { recording: false, status: 'error' };
    }
  }

  async endCall(user: User, roomName: string, peerUserId?: string): Promise<{ ok: boolean; stoppedEgressIds: string[] }> {
    this.clearMissedCallTimer(roomName);
    const inferredPeerId = await this.assertRoomMember(user.id, roomName, peerUserId);
    const pending = await this.getPendingCall(roomName);
    const activeSession = await this.getRecordingSessionByRoom(roomName);
    const shouldDiscard = Boolean(
      activeSession && !activeSession.wasAccepted && !pending?.accepted,
    );
    const peerId = pending
      ? pending.callerId === user.id
        ? pending.calleeId
        : pending.callerId
      : inferredPeerId;
    await this.deletePendingCall(roomName);
    await this.callTranslationService?.stopRoom(roomName).catch(() => undefined);
    const stoppedEgressIds = await this.stopRoomEgress(roomName, shouldDiscard);

    if (peerId && !pending?.accepted && !activeSession?.wasAccepted) {
      const peerUser = await this.usersService.findUserById(peerId).catch(() => null);
      if (peerUser) {
        const localizeEnded = (locale?: string | null) =>
          formatCallSignalPushNotification(locale ?? peerUser.locale, 'ended');
        const endedText = localizeEnded(peerUser.locale);
        await this.dispatchCallSignal(
          peerUser,
          { type: 'video_call_end', roomName, callerId: user.id },
          endedText.title,
          endedText.body,
          { isInvite: false, logContext: { roomName, endedBy: user.id, peerId }, localizeFallback: localizeEnded },
        ).catch(() => undefined);
      }
    }

    return { ok: true, stoppedEgressIds };
  }

  private async stopRoomEgress(roomName: string, discard: boolean): Promise<string[]> {
    const activeSession = await this.getRecordingSessionByRoom(roomName);
    const stoppedEgressIds: string[] = [];

    try {
      const egress = this.getEgressClient();
      const targetIds = new Set<string>();
      if (activeSession?.egressId) {
        targetIds.add(activeSession.egressId);
      }
      const list = await egress.listEgress({ roomName, active: true }).catch(() => [] as EgressInfo[]);
      for (const item of list) {
        if (item.egressId) targetIds.add(item.egressId);
      }

      for (const egressId of targetIds) {
        if (discard) {
          await this.markEgressDiscarded(egressId);
        }
        try {
          const stopped = await egress.stopEgress(egressId);
          stoppedEgressIds.push(egressId);
          if (stopped.status === EgressStatus.EGRESS_COMPLETE) {
            await this.finalizeEgressInfo(stopped);
          } else {
            this.scheduleEgressFinalizeFallback(egressId, 3000);
          }
        } catch (err: any) {
          this.loggingService.warn(
            'Error stopping LiveKit egress on call end',
            { roomName, egressId, error: err?.message ?? String(err) },
            this.logSource,
          );
          this.scheduleEgressFinalizeFallback(egressId, 2000);
        }
      }
    } catch (error: any) {
      this.loggingService.warn(
        'Failed querying LiveKit egress on call end',
        { roomName, error: error?.message ?? String(error) },
        this.logSource,
      );
    }

    return stoppedEgressIds;
  }

  private scheduleEgressFinalizeFallback(egressId: string, delayMs: number, attempt = 0): void {
    const timer = setTimeout(async () => {
      if (await this.isEgressFinalized(egressId)) return;
      try {
        const infos = await this.getEgressClient().listEgress({ egressId });
        const info = infos[0];
        if (!info) return;
        if (info.status === EgressStatus.EGRESS_COMPLETE) {
          await this.finalizeEgressInfo(info);
        } else if (
          (info.status === EgressStatus.EGRESS_STARTING ||
            info.status === EgressStatus.EGRESS_ACTIVE ||
            info.status === EgressStatus.EGRESS_ENDING) &&
          attempt < 5
        ) {
          this.scheduleEgressFinalizeFallback(egressId, 3000, attempt + 1);
        } else if (info.status === EgressStatus.EGRESS_FAILED || info.status === EgressStatus.EGRESS_ABORTED) {
          await this.finalizeEgressInfo(info);
        }
      } catch (err: any) {
        this.loggingService.warn(
          'Fallback egress poll failed',
          { egressId, attempt, error: err?.message ?? String(err) },
          this.logSource,
        );
      }
    }, delayMs);
    timer.unref?.();
  }

  async handleWebhook(rawBody: string, authHeader?: string): Promise<void> {
    let event: Awaited<ReturnType<WebhookReceiver['receive']>>;
    try {
      event = await this.getWebhookReceiver().receive(rawBody, authHeader);
    } catch (error: any) {
      this.loggingService.warn(
        'Rejected invalid LiveKit webhook signature',
        { error: error?.message ?? String(error) },
        this.logSource,
      );
      throw new ForbiddenException('Invalid webhook signature');
    }

    this.loggingService.info(
      'Received LiveKit webhook event',
      { event: event.event, roomName: event.room?.name ?? event.egressInfo?.roomName, egressId: event.egressInfo?.egressId },
      this.logSource,
    );

    if (
      (event.event === 'egress_started' || event.event === 'egress_updated') &&
      event.egressInfo?.egressId &&
      event.egressInfo.status === EgressStatus.EGRESS_ACTIVE
    ) {
      const session = await this.getRecordingSessionByEgressId(event.egressInfo.egressId);
      if (session) {
        session.egressActive = true;
        session.egressActiveAt ??= Date.now();
        await this.syncSessionUpdate(session);
      }
    } else if (
      event.event === 'participant_joined' &&
      event.room?.name &&
      event.participant &&
      !event.participant.identity?.startsWith('EG_') &&
      !event.participant.permission?.hidden
    ) {
      const session = await this.getRecordingSessionByRoom(event.room.name);
      if (session && event.participant.identity && event.participant.identity !== session.callerId) {
        session.wasAccepted = true;
        session.peerConnectedAt ??= Date.now();
        await this.syncSessionUpdate(session);
      }
    } else if (event.event === 'egress_ended' && event.egressInfo) {
      await this.finalizeEgressInfo(event.egressInfo);
    } else if (event.event === 'room_finished' && event.room?.name) {
      this.clearMissedCallTimer(event.room.name);
      await this.deletePendingCall(event.room.name);
      await this.clearRoomRecording(event.room.name);
    }
  }

  async finalizeEgressInfo(info: EgressInfo): Promise<void> {
    if (!info.egressId || (await this.isEgressFinalized(info.egressId))) return;
    const activeFinalize = this.finalizingLocks.get(info.egressId);
    if (activeFinalize) return activeFinalize;

    const work = this._finalizeEgressInternal(info);
    this.finalizingLocks.set(info.egressId, work);
    try {
      await work;
    } finally {
      this.finalizingLocks.delete(info.egressId);
    }
  }

  private async _finalizeEgressInternal(info: EgressInfo): Promise<void> {
    const egressId = info.egressId;
    const session = await this.getRecordingSessionByEgressId(egressId);
    if (session) {
      await this.clearRoomRecording(session.roomName, egressId);
    } else if (info.roomName) {
      await this.clearRoomRecording(info.roomName, egressId);
    }

    const fileResult = info.fileResults?.[0] ?? (info as any).file;
    const rawFilePath: string | undefined = fileResult?.filename;
    const tempBaseName = rawFilePath ? basename(rawFilePath) : session?.tempFileName;
    const uploadsPath = this.resolveUploadsPath();
    const sourcePath = tempBaseName ? join(recordingsRoot(uploadsPath), tempBaseName) : undefined;

    if (await this.isEgressDiscarded(egressId)) {
      await this.markEgressFinalized(egressId);
      await this.clearEgressDiscarded(egressId);
      await this.clearEgressSession(egressId);
      if (sourcePath && existsSync(sourcePath)) {
        try { unlinkSync(sourcePath); } catch {}
      }
      this.loggingService.info(
        'Discarded pre-warmed recording for declined or unanswered call',
        { egressId, tempBaseName },
        this.logSource,
      );
      return;
    }

    if (info.status !== EgressStatus.EGRESS_COMPLETE) {
      await this.markEgressFinalized(egressId);
      await this.clearEgressSession(egressId);
      this.loggingService.warn(
        'LiveKit egress did not complete cleanly',
        { egressId, status: info.status, error: info.error },
        this.logSource,
      );
      if (sourcePath && existsSync(sourcePath)) {
        try { unlinkSync(sourcePath); } catch {}
      }
      return;
    }

    if (!sourcePath || !tempBaseName) {
      this.loggingService.error('Completed egress missing output filename', { egressId }, this.logSource);
      return;
    }

    if (!existsSync(sourcePath)) {
      await new Promise((r) => setTimeout(r, 300));
    }
    if (!existsSync(sourcePath)) {
      this.loggingService.error(
        'Completed egress file not found on NAS storage',
        { egressId, sourcePath, rawFilePath },
        this.logSource,
      );
      return;
    }

    const parsedMeta = RECORDING_FILE_RE.exec(tempBaseName);
    const chatRoomId = session?.chatRoomId ?? parsedMeta?.[1];
    const callerId = session?.callerId ?? parsedMeta?.[2];
    const callType: 'audio' | 'video' =
      session?.callType ?? (parsedMeta?.[3] === 'audio' ? 'audio' : 'video');
    const ext = callType === 'audio' ? 'mp3' : 'mp4';

    if (!chatRoomId || !callerId || !this.chatRoomsService) {
      this.loggingService.error(
        'Unable to resolve chatRoom or caller for call recording',
        { egressId, tempBaseName, chatRoomId, callerId },
        this.logSource,
      );
      return;
    }

    const dateStamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const shortEgress = egressId.replace(/[^a-zA-Z0-9]/g, '').slice(-8) || 'rec';
    const finalFileName =
      callType === 'audio'
        ? `voice-call-${dateStamp}-${shortEgress}.${ext}`
        : `video-call-${dateStamp}-${shortEgress}.${ext}`;
    const publicFilePath = `/uploads/chat-files/${chatRoomId}/${finalFileName}`;

    // DB idempotency check in case webhook + fallback race across restarts
    if (this.dataSource) {
      const existing = await this.dataSource
        .query(
          `SELECT id FROM chat_messages WHERE roomId=? AND (filePath=? OR JSON_UNQUOTE(JSON_EXTRACT(metadata,'$.egressId'))=?) LIMIT 1`,
          [chatRoomId, publicFilePath, egressId],
        )
        .catch(() => []);
      if (existing.length > 0) {
        await this.markEgressFinalized(egressId);
        await this.clearEgressSession(egressId);
        try { unlinkSync(sourcePath); } catch {}
        return;
      }
    }

    const destDir = join(attachmentRoot(uploadsPath), chatRoomId);
    mkdirSync(destDir, { recursive: true });
    const destPath = join(destDir, finalFileName);
    const rawLeadInSec =
      session?.peerConnectedAt &&
      session?.egressActiveAt &&
      session.peerConnectedAt > session.egressActiveAt
        ? (session.peerConnectedAt - session.egressActiveAt) / 1000
        : 0;
    const trimTargetSec = rawLeadInSec > 0.8 ? Number((rawLeadInSec - 0.3).toFixed(2)) : 0;
    const trimmedSec =
      trimTargetSec > 0 ? await this.tryTrimLeadingPrewarm(sourcePath, destPath, trimTargetSec) : 0;
    if (trimmedSec <= 0) {
      copyFileSync(sourcePath, destPath);
    }
    const fileSize = statSync(destPath).size;
    if (fileSize <= 0) {
      this.loggingService.warn('Ignoring empty call recording file', { egressId, destPath }, this.logSource);
      try { unlinkSync(destPath); } catch {}
      try { unlinkSync(sourcePath); } catch {}
      await this.markEgressFinalized(egressId);
      return;
    }
    try { unlinkSync(sourcePath); } catch {}

    const callerUser = await this.usersService.findUserById(callerId);
    if (!callerUser) {
      this.loggingService.error('Caller user not found when saving call recording', { egressId, callerId }, this.logSource);
      return;
    }

    const durationNs = fileResult?.duration ? Number(fileResult.duration) : 0;
    const rawDurationSeconds =
      durationNs > 0
        ? Math.max(1, Math.round(durationNs / 1_000_000_000))
        : session
          ? Math.max(1, Math.round((Date.now() - session.startedAt) / 1000))
          : undefined;
    const durationSeconds =
      rawDurationSeconds !== undefined
        ? Math.max(1, rawDurationSeconds - Math.round(trimmedSec))
        : undefined;
    const durationLabel = durationSeconds !== undefined
      ? `${String(Math.floor(durationSeconds / 60)).padStart(2, '0')}:${String(durationSeconds % 60).padStart(2, '0')}`
      : '';
    const isCallerKorean = !callerUser.locale || callerUser.locale.toLowerCase().startsWith('ko');
    const content = isCallerKorean
      ? callType === 'audio'
        ? (durationLabel ? `음성통화 녹음 (${durationLabel})` : '음성통화 녹음')
        : (durationLabel ? `영상통화 녹화 (${durationLabel})` : '영상통화 녹화')
      : callType === 'audio'
        ? (durationLabel ? `Voice call recording (${durationLabel})` : 'Voice call recording')
        : (durationLabel ? `Video call recording (${durationLabel})` : 'Video call recording');

    await this.chatRoomsService.createCallRecordingMessage(chatRoomId, callerUser, {
      callType,
      filePath: publicFilePath,
      fileName: finalFileName,
      fileSize,
      mimeType: callType === 'audio' ? 'audio/mpeg' : 'video/mp4',
      content,
      egressId,
      durationSeconds,
    });

    await this.markEgressFinalized(egressId);
    await this.clearEgressSession(egressId);
    this.loggingService.info(
      'Saved call recording to chatroom',
      { egressId, chatRoomId, filePath: publicFilePath, fileSize, durationSeconds, trimmedSec },
      this.logSource,
    );
  }

  private async tryTrimLeadingPrewarm(
    sourcePath: string,
    destPath: string,
    trimSec: number,
  ): Promise<number> {
    if (trimSec <= 0) return 0;
    const candidates = ['ffmpeg', '/usr/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/volume1/@appstore/ffmpeg/bin/ffmpeg'];
    for (const bin of candidates) {
      try {
        await execFileAsync(
          bin,
          ['-y', '-ss', trimSec.toFixed(2), '-i', sourcePath, '-c', 'copy', destPath],
          { timeout: 15000 },
        );
        if (existsSync(destPath) && statSync(destPath).size > 0) {
          return trimSec;
        }
      } catch {
        // Try next candidate or fall back cleanly to untrimmed copy.
      }
    }
    return 0;
  }

  private async dispatchCallSignal(
    targetUser: User,
    data: { [key: string]: string },
    fallbackTitle: string,
    fallbackBody: string,
    options: {
      isInvite: boolean;
      logContext: Record<string, any>;
      localizeFallback?: (locale?: string | null) => { title: string; body: string };
    },
  ): Promise<boolean> {
    this.chatGateway?.emitToUser(targetUser.id, data.type, data);

    const { fcmTargets, voipTokens } = await this.resolveUserPushTargets(targetUser);
    let voipDelivered = 0;

    if (options.isInvite && voipTokens.length > 0 && this.fcmService.isVoipConfigured?.()) {
      const results = await Promise.all(
        voipTokens.map((vt) =>
          this.fcmService
            .sendVoipPushNotification?.(targetUser.id, vt, {
              ...data,
              uuid: randomUUID(),
            })
            .catch(() => false),
        ),
      );
      voipDelivered = results.filter(Boolean).length;
    }

    let fcmDelivered = 0;
    for (const target of fcmTargets) {
      const localized = options.localizeFallback
        ? options.localizeFallback(target.locale ?? targetUser.locale)
        : { title: fallbackTitle, body: fallbackBody };
      try {
        if (options.isInvite) {
          if (target.platform === 'android') {
            const ok = this.fcmService.sendDataPushNotification
              ? await this.fcmService.sendDataPushNotification(targetUser.id, target.token, data, {
                  ttlMs: 35_000,
                })
              : await this.fcmService.sendPushNotification(
                  targetUser.id,
                  target.token,
                  localized.title,
                  localized.body,
                  data,
                );
            if (ok) fcmDelivered++;
          } else {
            if (target.platform === 'ios' && voipDelivered > 0) {
              continue;
            }
            const ok = await this.fcmService.sendPushNotification(
              targetUser.id,
              target.token,
              localized.title,
              localized.body,
              data,
            );
            if (ok) fcmDelivered++;
          }
        } else {
          const ok = this.fcmService.sendDataPushNotification
            ? await this.fcmService.sendDataPushNotification(targetUser.id, target.token, data, {
                ttlMs: 15_000,
              })
            : await this.fcmService.sendPushNotification(
                targetUser.id,
                target.token,
                localized.title,
                localized.body,
                data,
              );
          if (ok) fcmDelivered++;
        }
      } catch (error: any) {
        this.loggingService.error(
          `Failed sending call signal (${data.type})`,
          { ...options.logContext, error: error?.message ?? String(error) },
          this.logSource,
        );
      }
    }

    return voipDelivered > 0 || fcmDelivered > 0;
  }

  private async resolveUserPushTargets(user: User): Promise<{
    fcmTargets: Array<{ token: string; platform: string | null; locale?: string | null }>;
    voipTokens: string[];
  }> {
    if (this.usersService?.getActivePushTargets) {
      return this.usersService.getActivePushTargets(user.id, user.fcmToken, user.locale);
    }
    const tokens = await this.resolveUserFcmTokens(user);
    return {
      fcmTargets: tokens.map((token) => ({ token, platform: null, locale: user.locale ?? null })),
      voipTokens: [],
    };
  }

  private async resolveUserFcmTokens(user: User): Promise<string[]> {
    if (this.usersService?.getActiveFcmTokens) {
      return this.usersService.getActiveFcmTokens(user.id, user.fcmToken);
    }
    return user.fcmToken ? [user.fcmToken] : [];
  }
}
