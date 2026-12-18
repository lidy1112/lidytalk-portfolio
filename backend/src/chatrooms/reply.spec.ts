import { ChatRoomsService } from './chatrooms.service';

describe('message replies', () => {
  const id = 'de71edfe-aaad-4996-9c1f-48f693fb7048';
  const sender = { id: 'sender', nickname: 'Sender' } as any;
  function setup(original: object | null) {
    const messages = {
      findOne: jest.fn().mockResolvedValue(original),
      create: jest.fn(value => value),
      save: jest.fn(async value => ({ ...value, id: 'reply' })),
    };
    const service = new ChatRoomsService(
      { update: jest.fn().mockResolvedValue({}) } as any,
      { findOne: async () => ({}), find: async () => [] } as any,
      messages as any, { transaction: cb => cb({findOneOrFail: async () => ({}), getRepository: () => messages}) } as any, {} as any, undefined as any,
      undefined as any, undefined as any, undefined as any, undefined as any,
    );
    return { service, messages };
  }

  it('returns the original sender and voice transcript in the delivery payload', async () => {
    const { service } = setup({ id, senderId: 'friend', sender: { nickname: 'Alex' }, content: 'Selamat pagi' });
    const result = await service.sendTextMessage('room', sender, 'Halo', id);
    expect(result.reply).toEqual({ id, senderName: 'Alex', text: 'Selamat pagi' });
  });

  it('requires a live original in the same room before saving', async () => {
    const { service, messages } = setup(null);
    await expect(service.sendTextMessage('room', sender, 'Halo', id)).rejects.toThrow('Reply target unavailable');
    expect(messages.findOne).toHaveBeenCalledWith(expect.objectContaining({ where: { id, roomId: 'room' } }));
    expect(messages.save).not.toHaveBeenCalled();
  });
});
