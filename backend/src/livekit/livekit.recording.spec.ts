import { ForbiddenException } from '@nestjs/common';
import { EgressStatus } from 'livekit-server-sdk';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LivekitService } from './livekit.service';

describe('LivekitService call recording', () => {
  const userA = '00000000-0000-4000-8000-000000000001';
  const userB = '00000000-0000-4000-8000-000000000002';
  const roomId = '00000000-0000-4000-8000-000000000099';
  const callRoom = `call_${userA}_${userB}`;

  let tempDir: string;
  let uploadsDir: string;
  let service: LivekitService;
  let listParticipants: jest.Mock;
  let listEgress: jest.Mock;
  let startRoomCompositeEgress: jest.Mock;
  let stopEgress: jest.Mock;
  let createChatRoom: jest.Mock;
  let createCallRecordingMessage: jest.Mock;
  let query: jest.Mock;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'lidytalk-livekit-rec-'));
    uploadsDir = join(tempDir, 'uploads');
    mkdirSync(uploadsDir, { recursive: true });

    listParticipants = jest.fn();
    listEgress = jest.fn().mockResolvedValue([]);
    startRoomCompositeEgress = jest.fn().mockResolvedValue({ egressId: 'EG_test123456' });
    stopEgress = jest.fn().mockResolvedValue({ egressId: 'EG_test123456', status: EgressStatus.EGRESS_ENDING });
    createChatRoom = jest.fn().mockResolvedValue({ id: roomId });
    createCallRecordingMessage = jest.fn().mockResolvedValue({ id: 'msg-1' });
    query = jest.fn().mockResolvedValue([]);

    service = new LivekitService(
      {
        get: (key: string) => {
          if (key === 'LIVEKIT_API_KEY') return 'test-key';
          if (key === 'LIVEKIT_API_SECRET') return 'test-secret';
          if (key === 'app.paths.uploads') return uploadsDir;
          if (key === 'NODE_ENV') return 'test';
          return undefined;
        },
      } as any,
      { info: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
      { sendPushNotification: jest.fn().mockResolvedValue(true) } as any,
      { createNotification: jest.fn() } as any,
      {
        findUserById: async (id: string) => ({
          id,
          nickname: id === userA ? 'Alice' : 'Bob',
          name: id === userA ? 'Alice' : 'Bob',
        }),
      } as any,
      {
        createChatRoom,
        createCallRecordingMessage,
      } as any,
      { query } as any,
    );

    (service as any).roomServiceClient = { listParticipants };
    (service as any).egressClient = {
      listEgress,
      startRoomCompositeEgress,
      stopEgress,
    };
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('waits until 2 human participants join (ignoring egress participants)', async () => {
    listParticipants.mockResolvedValue([
      { identity: userA, kind: 0 },
      { identity: 'EG_bot', kind: 2, permission: { hidden: true } },
    ]);

    const res = await service.startRecordingIfReady({ id: userA } as any, callRoom, 'audio');
    expect(res).toEqual({ recording: false, status: 'waiting_for_peer' });
    expect(startRoomCompositeEgress).not.toHaveBeenCalled();
  });

  it('starts MP3 audio-only egress once both participants connect and avoids duplicate starts', async () => {
    await service.inviteToCall({ id: userA, nickname: 'Alice' } as any, userB, callRoom, 'audio');
    listParticipants.mockResolvedValue([
      { identity: userA, kind: 0 },
      { identity: userB, kind: 0 },
    ]);

    const [first, second] = await Promise.all([
      service.startRecordingIfReady({ id: userA } as any, callRoom, 'audio'),
      service.startRecordingIfReady({ id: userB } as any, callRoom, 'audio'),
    ]);

    expect(first.recording).toBe(true);
    expect(first.egressId).toBe('EG_test123456');
    expect(first.callType).toBe('audio');
    expect(second.egressId).toBe('EG_test123456');
    expect(startRoomCompositeEgress).toHaveBeenCalledTimes(1);
    const [, output, opts] = startRoomCompositeEgress.mock.calls[0];
    expect(opts.audioOnly).toBe(true);
    expect(output.file.filepath).toContain(`/out/private-chat-files/_recordings/call__${roomId}__${userA}__audio__`);
    expect(output.file.filepath.endsWith('.mp3')).toBe(true);
  });

  it('moves completed recording file to private-chat-files and broadcasts chat message once', async () => {
    const tempFile = `call__${roomId}__${userA}__video__2026-12-09T08-00-00-000Z__deadbeef.mp4`;
    const recDir = join(tempDir, 'private-chat-files', '_recordings');
    mkdirSync(recDir, { recursive: true });
    writeFileSync(join(recDir, tempFile), Buffer.from('fake-mp4-data'));

    const info: any = {
      egressId: 'EG_video999',
      roomName: callRoom,
      status: EgressStatus.EGRESS_COMPLETE,
      fileResults: [
        {
          filename: `/out/private-chat-files/_recordings/${tempFile}`,
          duration: BigInt(65_000_000_000),
          size: BigInt(13),
        },
      ],
    };

    await service.finalizeEgressInfo(info);
    // Calling finalize again should be a no-op
    await service.finalizeEgressInfo(info);

    expect(createCallRecordingMessage).toHaveBeenCalledTimes(1);
    const [targetRoom, sender, params] = createCallRecordingMessage.mock.calls[0];
    expect(targetRoom).toBe(roomId);
    expect(sender.id).toBe(userA);
    expect(params.callType).toBe('video');
    expect(params.mimeType).toBe('video/mp4');
    expect(params.content).toBe('영상통화 녹화 (01:05)');
    expect(params.filePath).toMatch(new RegExp(`^/uploads/chat-files/${roomId}/video-call-.*\\.mp4$`));

    const savedDest = join(tempDir, 'private-chat-files', roomId, params.fileName);
    expect(existsSync(savedDest)).toBe(true);
    expect(readFileSync(savedDest, 'utf8')).toBe('fake-mp4-data');
    expect(existsSync(join(recDir, tempFile))).toBe(false);
  });

  it('pre-warms recording on acceptCall once caller is in the room', async () => {
    await service.inviteToCall({ id: userA, nickname: 'Alice' } as any, userB, callRoom, 'video');
    listParticipants.mockResolvedValue([{ identity: userA, kind: 0 }]);

    await service.acceptCall({ id: userB, nickname: 'Bob' } as any, userA, callRoom, 'video');
    await new Promise((r) => setTimeout(r, 20));

    expect(startRoomCompositeEgress).toHaveBeenCalledTimes(1);
    const [, output, opts] = startRoomCompositeEgress.mock.calls[0];
    expect(opts.audioOnly).toBe(false);
    expect(output.file.filepath.endsWith('.mp4')).toBe(true);
  });

  it('pre-warms recording while ringing and discards file cleanly on declineCall', async () => {
    await service.inviteToCall({ id: userA, nickname: 'Alice' } as any, userB, callRoom, 'audio');
    listParticipants.mockResolvedValue([{ identity: userA, kind: 0 }]);

    const startRes = await service.startRecordingIfReady({ id: userA } as any, callRoom, 'audio');
    expect(startRes.recording).toBe(true);
    expect(startRes.status).toBe('starting');

    const tempFile = (service as any).activeRecordingsByRoom.get(callRoom).tempFileName as string;
    const recDir = join(tempDir, 'private-chat-files', '_recordings');
    mkdirSync(recDir, { recursive: true });
    writeFileSync(join(recDir, tempFile), Buffer.from('temp-ringing-audio'));

    await service.declineCall({ id: userB, nickname: 'Bob' } as any, userA, callRoom);
    expect(stopEgress).toHaveBeenCalledWith('EG_test123456');

    await service.finalizeEgressInfo({
      egressId: 'EG_test123456',
      roomName: callRoom,
      status: EgressStatus.EGRESS_COMPLETE,
      fileResults: [{ filename: `/out/private-chat-files/_recordings/${tempFile}`, size: BigInt(18) }],
    } as any);

    expect(createCallRecordingMessage).not.toHaveBeenCalled();
    expect(existsSync(join(recDir, tempFile))).toBe(false);
  });

  it('rejects invalid webhook signatures', async () => {
    await expect(service.handleWebhook('{}', 'Bearer invalid-jwt')).rejects.toThrow(ForbiddenException);
  });
});
