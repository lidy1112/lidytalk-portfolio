import { SafetyService } from './safety.module';
import {
  ForbiddenException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
const user = '00000000-0000-4000-8000-000000000001',
  target = '00000000-0000-4000-8000-000000000002',
  room = '00000000-0000-4000-8000-000000000003';
describe('Safety authorization and search', () => {
  let db: any, s: SafetyService;
  beforeEach(() => {
    db = { query: jest.fn() };
    s = new SafetyService(db);
  });
  it('does not search rooms the caller has not joined', async () => {
    db.query.mockResolvedValue([]);
    await expect(s.browse(user, room, {})).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(db.query).toHaveBeenCalledTimes(1);
  });
  it('rejects self reports before any query', async () => {
    await expect(
      s.report(user, { targetUserId: user, reason: 'spam' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(db.query).not.toHaveBeenCalled();
  });
  it('rejects fabricated message reports', async () => {
    db.query
      .mockResolvedValueOnce([{ id: target }])
      .mockResolvedValueOnce([{ id: 'participant' }])
      .mockResolvedValueOnce([]);
    await expect(
      s.report(user, {
        targetUserId: target,
        reason: 'fraud',
        roomId: room,
        messageId: target,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.query).toHaveBeenCalledTimes(3);
  });
  it('parameterizes search and paginates with a bounded limit', async () => {
    db.query
      .mockResolvedValueOnce([{ id: 'member' }])
      .mockResolvedValueOnce([]);
    const q = "%' OR 1=1 --";
    await s.browse(user, room, { q, offset: '50' });
    const [sql, args] = db.query.mock.calls[1];
    expect(sql).not.toContain(q);
    expect(sql).toContain('LIMIT 51');
    expect(args).toEqual([room, q, q, 50]);
  });
  it('scopes translation hits to live audio in the selected room', async () => {
    db.query.mockResolvedValueOnce([{ id: 'member' }]).mockResolvedValueOnce([]);
    await s.browse(user, room, { q: '내일', kind: 'audio' }, [target]);
    const [sql, args] = db.query.mock.calls[1];
    expect(sql).toContain('m.roomId=? AND m.deletedAt IS NULL AND (');
    expect(sql).toContain('OR m.id IN (?)');
    expect(sql).toContain("m.messageType='audio'");
    expect(args).toEqual([room, '내일', '내일', [target], 0]);
  });
  it('rejects invalid filter and offset', async () => {
    db.query.mockResolvedValue([{ id: 'member' }]);
    await expect(
      s.browse(user, room, { kind: 'secret' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(s.browse(user, room, { offset: '-1' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
