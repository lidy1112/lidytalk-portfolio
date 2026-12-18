import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { ChatRoomsService } from './chatrooms.service';
import { ChatRoomsController } from './chatrooms.controller';
import { of } from 'rxjs';

describe('message reactions', () => {
  function setup(member = true) {
    const message = { id: 'm', senderId: 'sender', reactions: { bob: '😂', alice: '👍' } };
    const manager = {
      existsBy: async () => member, findOne: async () => message,
      update: jest.fn(async (_entity, _id, patch) => Object.assign(message, patch)),
    };
    const emit = jest.fn();
    const service: ChatRoomsService = Object.assign(Object.create(ChatRoomsService.prototype), {
      dataSource: { transaction: callback => callback(manager) },
      chatGateway: { server: { to: () => ({ emit }) } },
    });
    return { service, message, emit, manager };
  }

  it('replaces and clears just the requesting member’s reaction', async () => {
    const { service, message, emit } = setup();
    await service.setReaction('room', 'm', 'alice', '❤️');
    expect(message.reactions).toEqual({ bob: '😂', alice: '❤️' });
    await service.setReaction('room', 'm', 'alice', null);
    expect(message.reactions).toEqual({ bob: '😂' });
    expect(emit).toHaveBeenCalledWith('reactionsChanged', { roomId: 'room' });
  });

  it('rejects outsiders and unsupported emoji before writing', async () => {
    const { service, manager } = setup(false);
    await expect(service.setReaction('r', 'm', 'a', '👍')).rejects.toThrow(ForbiddenException);
    await expect(service.setReaction('r', 'm', 'a', 'other')).rejects.toThrow(BadRequestException);
    expect(manager.update).not.toHaveBeenCalled();
  });
});

it('transcribes a voice draft without creating a chat message', async () => {
  const room = { requireMember: jest.fn(), createAudioMessage: jest.fn() };
  const controller = new ChatRoomsController(room as any,
    { post: () => of({data: { text: 'Selamat pagi', language: 'id' }}) } as any, {} as any);
  const result = await controller.previewVoice('room', { user: { id: 'a' } } as any,
    {size: 4, originalname: 'preview.m4a', buffer: Buffer.alloc(4), mimetype: 'audio/mp4'} as any);
  expect(result).toEqual({text: 'Selamat pagi', language: 'id'});
  expect(room.requireMember).toHaveBeenCalledWith('room', 'a');
  expect(room.createAudioMessage).not.toHaveBeenCalled();
});
