import { ConflictException, ForbiddenException } from '@nestjs/common';
import { ChatRoomsService } from './chatrooms.service';

describe('deleteLastMessage', () => {
  function setup(member = true, latest = { id: 'last', senderId: 'me' }) {
    const manager = {
      findOneOrFail: jest.fn(), existsBy: jest.fn().mockResolvedValue(member),
      findOne: jest.fn().mockResolvedValue(latest), softDelete: jest.fn(), query: jest.fn(),
    };
    const emit = jest.fn();
    const service = Object.assign(Object.create(ChatRoomsService.prototype), {
      dataSource: { transaction: callback => callback(manager) },
      chatGateway: { server: { to: () => ({ emit }) } },
    });
    return { service, manager, emit };
  }

  it('removes the sender’s latest message and informs the room', async () => {
    const { service, manager, emit } = setup();
    await service.deleteLastMessage('room', 'last', 'me');
    expect(manager.softDelete).toHaveBeenCalledWith(expect.anything(), { roomId: 'room', id: 'last' });
    expect(emit).toHaveBeenCalledWith('messageDeleted', { roomId: 'room', messageId: 'last' });
  });

  it.each([
    [true, 'older', 'me', ConflictException],
    [true, 'last', 'friend', ForbiddenException],
    [false, 'last', 'me', ForbiddenException],
  ] as const)('rejects an unauthorized or stale deletion', async (member, id, senderId, error) => {
    const { service, manager, emit } = setup(member, { id: 'last', senderId });
    await expect(service.deleteLastMessage('room', id, 'me')).rejects.toThrow(error);
    expect(manager.softDelete).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
  });

  it('clears room pin and emits roomPinChanged when deleting a pinned last message', async () => {
    const manager = {
      findOneOrFail: jest.fn().mockResolvedValue({ id: 'room', pinnedMessageId: 'last' }),
      existsBy: jest.fn().mockResolvedValue(true),
      findOne: jest.fn().mockResolvedValue({ id: 'last', senderId: 'me' }),
      softDelete: jest.fn(),
      update: jest.fn(),
      query: jest.fn(),
    };
    const emit = jest.fn();
    const service = Object.assign(Object.create(ChatRoomsService.prototype), {
      dataSource: { transaction: (callback: any) => callback(manager) },
      chatGateway: { server: { to: () => ({ emit }) } },
    });

    await service.deleteLastMessage('room', 'last', 'me');

    expect(manager.update).toHaveBeenCalledWith(
      expect.anything(),
      { id: 'room' },
      { pinnedMessageId: null, pinnedBy: null, pinnedAt: null },
    );
    expect(emit).toHaveBeenCalledWith('roomPinChanged', {
      roomId: 'room',
      pinnedMessage: null,
    });
  });
});
