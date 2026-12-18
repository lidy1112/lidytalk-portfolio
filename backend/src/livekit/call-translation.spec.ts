import { ForbiddenException } from '@nestjs/common';
import { CallVadChunker, encodePcm16ToWav } from './call-vad-chunker';
import {
  CallTranslationService,
  isLikelyWhisperHallucination,
} from './call-translation.service';

function makeToneFrame(samples: number, amplitude = 2000): Int16Array {
  const out = new Int16Array(samples);
  for (let i = 0; i < samples; i++) {
    out[i] = Math.round(amplitude * Math.sin((2 * Math.PI * 440 * i) / 16000));
  }
  return out;
}

function makeSilenceFrame(samples: number, amplitude = 40): Int16Array {
  const out = new Int16Array(samples);
  for (let i = 0; i < samples; i++) {
    out[i] = i % 2 === 0 ? amplitude : -amplitude;
  }
  return out;
}

describe('CallVadChunker & CallTranslationService', () => {
  it('prepends 400ms pre-roll, preserves short pauses, and emits valid WAV after 800ms silence', () => {
    const emitted: Array<{ wav: Buffer; durationMs: number; voicedMs: number; split: boolean }> = [];
    const chunker = new CallVadChunker({
      sampleRate: 16000,
      frameDurationMs: 20,
      preRollMs: 400,
      hangoverMs: 800,
      minSpeechMs: 320,
      onUtterance: (wav, meta) => emitted.push({ wav, ...meta }),
    });

    // 500ms ambient silence before speech (populates pre-roll ring buffer)
    for (let i = 0; i < 25; i++) chunker.pushPcm(makeSilenceFrame(320));
    // 400ms speech -> 300ms pause (should NOT split) -> 400ms speech
    for (let i = 0; i < 20; i++) chunker.pushPcm(makeToneFrame(320, 2200));
    for (let i = 0; i < 15; i++) chunker.pushPcm(makeSilenceFrame(320));
    for (let i = 0; i < 20; i++) chunker.pushPcm(makeToneFrame(320, 2200));
    expect(emitted).toHaveLength(0);

    // 800ms silence completes the utterance
    for (let i = 0; i < 40; i++) chunker.pushPcm(makeSilenceFrame(320));
    expect(emitted).toHaveLength(1);
    expect(emitted[0].split).toBe(false);
    // 400ms pre-roll + 400ms + 300ms + 400ms + ~360ms post-roll => ~1860ms (> 1400ms)
    expect(emitted[0].durationMs).toBeGreaterThanOrEqual(1400);
    expect(emitted[0].wav.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(emitted[0].wav.subarray(8, 12).toString('ascii')).toBe('WAVE');
  });

  it('splits continuous long speech with overlap and ignores tiny transient noise', () => {
    const emitted: Array<{ wav: Buffer; durationMs: number; voicedMs: number; split: boolean }> = [];
    const chunker = new CallVadChunker({
      sampleRate: 16000,
      frameDurationMs: 20,
      softSplitMs: 8000,
      maxSpeechMs: 10000,
      overlapMs: 300,
      onUtterance: (wav, meta) => emitted.push({ wav, ...meta }),
    });

    // Tiny 100ms click followed by silence should be ignored
    for (let i = 0; i < 5; i++) chunker.pushPcm(makeToneFrame(320, 2500));
    for (let i = 0; i < 45; i++) chunker.pushPcm(makeSilenceFrame(320));
    expect(emitted).toHaveLength(0);

    // 10.2s continuous speech triggers soft/max split
    for (let i = 0; i < 510; i++) chunker.pushPcm(makeToneFrame(320, 2000));
    expect(emitted.length).toBeGreaterThanOrEqual(1);
    expect(emitted[0].split).toBe(true);
    expect(emitted[0].durationMs).toBeLessThanOrEqual(10100);
  });

  it('rejects non-Pro users with PRO_REQUIRED and delivers translated DataChannel captions only to Pro subscribers', async () => {
    const callerId = '00000000-0000-4000-8000-000000000001';
    const peerId = '00000000-0000-4000-8000-000000000002';
    const roomName = `call_${callerId}_${peerId}`;

    const users = new Map<string, any>([
      [
        callerId,
        {
          id: callerId,
          nickname: 'Minho',
          locale: 'ko',
          proExpiresAt: new Date(Date.now() - 10_000), // expired Pro
        },
      ],
      [
        peerId,
        {
          id: peerId,
          nickname: 'Alice',
          locale: 'en',
          proExpiresAt: null,
        },
      ],
    ]);

    const translatorService = {
      translate: jest.fn().mockResolvedValue({
        translatedText: '지금 출발할게요',
        model: 'gemma3-translator:4b',
        sourceLang: 'en',
        targetLang: 'ko',
        latencyMs: 120,
      }),
    };

    const livekitService = {
      verifyCallRoomMember: jest.fn(async (uid: string) => (uid === callerId ? peerId : callerId)),
    };

    const service = new CallTranslationService(
      { get: jest.fn((_k: string, d?: string) => d ?? '') } as any,
      { info: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
      { findUserById: jest.fn(async (id: string) => users.get(id) ?? null) } as any,
      translatorService as any,
      livekitService as any,
    );

    // 1. Free/expired user is blocked
    await expect(
      service.startForUser(users.get(callerId), { roomName, targetLang: 'ko' }),
    ).rejects.toThrow(ForbiddenException);

    // 2. Pro user processes peer utterance and sends caption exclusively to Pro subscriber
    const publishData = jest.fn().mockResolvedValue(undefined);
    const wav = encodePcm16ToWav(makeToneFrame(8000), 16000);
    await service.processUtterance(
      {
        roomName,
        closed: false,
        room: { localParticipant: { publishData } },
        speakerProfiles: new Map(),
        subscribers: new Map([
          [
            callerId,
            {
              userId: callerId,
              targetLang: 'ko',
              peerUserId: peerId,
              includeSelf: true,
              updatedAt: Date.now(),
            },
          ],
        ]),
      },
      peerId,
      wav,
      { durationMs: 1200, voicedMs: 900, split: false },
      {
        transcribeFn: async () => ({ text: 'I am leaving now.', language: 'en' }),
      },
    );

    expect(translatorService.translate).toHaveBeenCalledWith('I am leaving now.', 'ko', 'en');
    expect(publishData).toHaveBeenCalledTimes(1);
    const [rawBytes, opts] = publishData.mock.calls[0];
    const packet = JSON.parse(Buffer.from(rawBytes).toString('utf8'));
    expect(opts.topic).toBe('call_caption');
    expect(opts.destination_identities).toEqual([callerId]);
    expect(packet.translatedText).toBe('지금 출발할게요');
    expect(packet.originalText).toBe('I am leaving now.');
    expect(packet.speakerName).toBe('Alice');

    expect(isLikelyWhisperHallucination('Thank you.', 400)).toBe(true);
    expect(isLikelyWhisperHallucination('Hello there', 800)).toBe(false);
  });
});
