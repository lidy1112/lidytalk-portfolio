import { ChatSettingsService } from './chat-settings.module';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
const user = '00000000-0000-4000-8000-000000000001',
  room = '00000000-0000-4000-8000-000000000002';
describe('Conversation preferences and export', () => {
  let db: any, s: ChatSettingsService;
  beforeEach(() => {
    db = { query: jest.fn() };
    s = new ChatSettingsService(db);
  });
  it('does not expose settings or exports to non-members', async () => {
    db.query.mockResolvedValue([]);
    await expect(s.get(user, room)).rejects.toBeInstanceOf(ForbiddenException);
    const res = { setHeader: jest.fn() };
    await expect(s.export(user, room, res as any)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(res.setHeader).not.toHaveBeenCalled();
  });
  it('checks current membership and a live message before serving an attachment', async () => {
    const res = { set: jest.fn(), sendFile: jest.fn() };
    db.query.mockResolvedValueOnce([]);
    await expect(s.attachment(user, room, 'photo.jpg', res as any)).rejects.toThrow(ForbiddenException);
    db.query.mockResolvedValueOnce([{ id: 'member' }]).mockResolvedValueOnce([]);
    await expect(s.attachment(user, room, 'photo.jpg', res as any)).rejects.toThrow('Not Found');
    expect(res.sendFile).not.toHaveBeenCalled();
    db.query.mockResolvedValueOnce([{ id: 'member' }]).mockResolvedValueOnce([{ id: 'message' }]);
    const service = new ChatSettingsService(db, {getOrThrow: () => '/storage/uploads'} as any);
    await service.attachment(user, room, 'photo.jpg', res as any);
    expect(res.sendFile).toHaveBeenCalledWith('photo.jpg', expect.objectContaining({
      root: `/storage/private-chat-files/${room}`,
    }));
    expect(db.query.mock.calls[db.query.mock.calls.length - 1][1]).toEqual([room, `/uploads/chat-files/${room}/photo.jpg`]);
  });
  it('rejects unknown keys and non-boolean values without querying', async () => {
    for (const body of [{ isMuted: 'false' }, { userId: user }, {}, null])
      await expect(s.update(user, room, body)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    expect(db.query).not.toHaveBeenCalled();
  });
  it('only updates supplied settings, scoped to the caller and room', async () => {
    db.query
      .mockResolvedValueOnce([{ id: 'member' }])
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce([{ id: 'member' }])
      .mockResolvedValueOnce([
        { isMuted: 1, isPinned: 1, pinnedAt: new Date(), botLanguage: null },
      ]);
    const result = await s.update(user, room, { isMuted: true });
    const [sql, args] = db.query.mock.calls[1];
    expect(sql).not.toContain('isPinned');
    expect(sql).toContain('ON DUPLICATE KEY UPDATE isMuted=VALUES(isMuted)');
    expect(args).toEqual([user, room, true]);
    expect(result.isMuted).toBe(true);
    expect(result.isPinned).toBe(true);
    expect(result.botLanguage).toBeNull();
  });
  it('validates, persists, and resets botLanguage preference per user and room', async () => {
    await expect(s.update(user, room, { botLanguage: 'xx-invalid' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    db.query
      .mockResolvedValueOnce([{ id: 'member' }])
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce([{ id: 'member' }])
      .mockResolvedValueOnce([{ isMuted: 0, isPinned: 0, pinnedAt: null, botLanguage: 'ja' }]);
    const saved = await s.update(user, room, { botLanguage: 'ja_JP' });
    expect(db.query.mock.calls[1][1]).toEqual([user, room, 'ja']);
    expect(saved.botLanguage).toBe('ja');

    db.query
      .mockResolvedValueOnce([{ id: 'member' }])
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce([{ id: 'member' }])
      .mockResolvedValueOnce([{ isMuted: 0, isPinned: 0, pinnedAt: null, botLanguage: null }]);
    const cleared = await s.update(user, room, { botLanguage: 'auto' });
    expect(db.query.mock.calls[5][1]).toEqual([user, room, null]);
    expect(cleared.botLanguage).toBeNull();
  });
  it('streams original text and attachment metadata using a fixed cutoff and exact cursor', async () => {
    const first = Array.from({ length: 500 }, (_, i) => ({
      id: String(i),
      createdAt: new Date('2026-11-25T00:00:00Z'),
      cursorAt: '2026-11-25 00:00:00.123456',
      sender: 'Friend',
      content: 'Halo',
      messageType: 'text',
    }));
    db.query
      .mockResolvedValueOnce([{ id: 'member' }])
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce([
        {
          id: 'last',
          createdAt: new Date(),
          cursorAt: 'later',
          sender: 'Friend',
          content: '',
          messageType: 'file',
          fileName: 'photo.jpg',
          filePath: '/uploads/photo.jpg',
        },
      ]);
    const res = {
      setHeader: jest.fn(),
      write: jest.fn((text: string) => true),
      end: jest.fn(),
      destroy: jest.fn(),
      destroyed: false,
    };
    await s.export(user, room, res as any);
    expect(res.write.mock.calls.map((c) => c[0]).join('')).toContain(
      'Attachment: photo.jpg',
    );
    expect(db.query.mock.calls[2][1].slice(2)).toEqual([
      '2026-11-25 00:00:00.123456',
      '2026-11-25 00:00:00.123456',
      '499',
    ]);
    expect(db.query.mock.calls[1][1][1]).toBe(db.query.mock.calls[2][1][1]);
    expect(res.write.mock.calls.map(c => c[0]).join('')).not.toContain('/uploads/');
    expect(res.end).toHaveBeenCalled();
    expect(res.destroy).not.toHaveBeenCalled();
  });
});
