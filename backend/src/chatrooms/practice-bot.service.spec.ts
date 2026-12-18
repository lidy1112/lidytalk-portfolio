import axios from 'axios';
import { PracticeBotService } from './practice-bot.service';
import { User } from '../users/entities/user.entity';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('PracticeBotService', () => {
  const botUser = { id: 'bot-uuid', userId: 'lidybot', nickname: 'LidyBot (AI)' } as User;
  const realUser = { id: 'user-uuid', userId: 'tester1', nickname: 'Tester' } as User;

  let chatRoomsService: any;
  let usersService: any;
  let chatParticipantRepo: any;
  let chatMessageRepo: any;
  let service: PracticeBotService;

  beforeEach(() => {
    jest.clearAllMocks();
    chatRoomsService = {
      createChatRoom: jest.fn().mockResolvedValue({ id: 'room-1' }),
      sendTextMessage: jest.fn().mockResolvedValue({ id: 'msg-bot' }),
      emitTypingStatus: jest.fn(),
    };
    usersService = {
      ensurePracticeBotUser: jest.fn().mockResolvedValue(botUser),
    };
    chatParticipantRepo = {
      find: jest.fn().mockResolvedValue([{ userId: realUser.id }, { userId: botUser.id }]),
    };
    chatMessageRepo = {
      count: jest.fn().mockResolvedValue(0),
      find: jest.fn().mockResolvedValue([]),
    };
    service = new PracticeBotService(
      chatRoomsService,
      usersService,
      chatParticipantRepo,
      chatMessageRepo,
    );
  });

  it('creates 1:1 practice room and posts welcome message once when empty', async () => {
    const room = await service.openPracticeRoom(realUser);
    expect(room.id).toBe('room-1');
    expect(chatRoomsService.createChatRoom).toHaveBeenCalledWith(
      { participantUserIds: [botUser.id], name: 'LidyBot AI Practice' },
      realUser,
    );
    expect(chatRoomsService.sendTextMessage).toHaveBeenCalledTimes(1);

    chatMessageRepo.count.mockResolvedValue(2);
    await service.openPracticeRoom(realUser);
    expect(chatRoomsService.sendTextMessage).toHaveBeenCalledTimes(1);
  });

  it('ignores messages from lidybot itself to avoid reply loops', async () => {
    await service.handleIncomingMessage('room-1', botUser, 'text', 'Hello');
    expect(chatRoomsService.sendTextMessage).not.toHaveBeenCalled();
  });

  it('replies in English to Korean input via Ollama /api/chat and falls back on error', async () => {
    mockedAxios.post.mockResolvedValueOnce({
      data: { message: { content: 'Hi there! How is your day going?' } },
    } as any);

    await service.handleIncomingMessage('room-1', realUser, 'text', '안녕하세요 오늘 날씨 좋네요');
    expect(mockedAxios.post).toHaveBeenCalledWith(
      expect.stringContaining('/api/chat'),
      expect.objectContaining({
        model: 'gemma3:1b',
        keep_alive: '30m',
        messages: expect.arrayContaining([
          expect.objectContaining({
            role: 'system',
            content: expect.stringContaining('conversational English'),
          }),
          expect.objectContaining({
            role: 'user',
            content: '안녕하세요 오늘 날씨 좋네요',
          }),
        ]),
        options: expect.objectContaining({ top_p: 0.92, repeat_penalty: 1.15 }),
      }),
      expect.any(Object),
    );
    expect(chatRoomsService.sendTextMessage).toHaveBeenCalledWith(
      'room-1',
      botUser,
      'Hi there! How is your day going?',
    );

    mockedAxios.post.mockRejectedValue(new Error('timeout'));
    await service.handleIncomingMessage('room-1', realUser, 'text', 'Apa kabar?');
    expect(chatRoomsService.sendTextMessage).toHaveBeenLastCalledWith(
      'room-1',
      botUser,
      expect.stringMatching(/[가-힣]/),
    );
    expect(chatRoomsService.emitTypingStatus).toHaveBeenCalledWith('room-1', botUser, true);
    expect(chatRoomsService.emitTypingStatus).toHaveBeenCalledWith('room-1', botUser, false);
  });

  it('keeps sticky explicit language and multi-turn history across back-and-forth turns', async () => {
    chatMessageRepo.find.mockResolvedValueOnce([
      { senderId: realUser.id, content: '그럼 오늘 저녁 뭐 먹을까?', messageType: 'text' },
      { senderId: botUser.id, content: '응! 오늘 기분 최고야 😊 뭐 하고 있어?', messageType: 'text' },
      { senderId: realUser.id, content: '한국어로 편하게 대화하자', messageType: 'text' },
    ]);
    mockedAxios.post.mockResolvedValueOnce({
      data: { message: { content: '오늘 매콤한 떡볶이 어때? 치즈 추가하면 진짜 맛있잖아!' } },
    } as any);

    await service.handleIncomingMessage('room-1', realUser, 'text', '그럼 오늘 저녁 뭐 먹을까?');
    const payload = mockedAxios.post.mock.calls[0][1] as any;
    expect(payload.messages[0].content).toContain('conversational Korean');
    expect(payload.messages.slice(1)).toEqual([
      { role: 'user', content: '한국어로 편하게 대화하자' },
      { role: 'assistant', content: '응! 오늘 기분 최고야 😊 뭐 하고 있어?' },
      { role: 'user', content: '그럼 오늘 저녁 뭐 먹을까?' },
    ]);
  });

  it('continues in English when user replies in English to LidyBot English turn and strips prefix', async () => {
    chatMessageRepo.find.mockResolvedValueOnce([
      { senderId: realUser.id, content: 'I love spicy chicken!', messageType: 'text' },
      { senderId: botUser.id, content: 'Crispy fried or spicy chicken tonight?', messageType: 'text' },
    ]);
    mockedAxios.post.mockResolvedValueOnce({
      data: { message: { content: 'LidyBot: Spicy wins every time! Are we adding pickled radish?' } },
    } as any);

    await service.handleIncomingMessage(
      'room-1',
      { ...realUser, locale: 'ko' } as User,
      'text',
      'I love spicy chicken!',
    );
    const payload = mockedAxios.post.mock.calls[0][1] as any;
    expect(payload.messages[0].content).toContain('conversational English');
    expect(chatRoomsService.sendTextMessage).toHaveBeenLastCalledWith(
      'room-1',
      botUser,
      'Spicy wins every time! Are we adding pickled radish?',
    );
  });

  it('adds roleplay/quiz cues and falls back instead of echoing', async () => {
    mockedAxios.post.mockResolvedValueOnce({
      data: { message: { content: 'Okay! Would you rather travel by train or teleport?' } },
    } as any);

    await service.handleIncomingMessage('room-1', realUser, 'text', '심심해 밸런스 게임하자');
    expect(mockedAxios.post).toHaveBeenCalledWith(
      expect.stringContaining('/api/chat'),
      expect.objectContaining({
        messages: expect.arrayContaining([
          expect.objectContaining({
            role: 'system',
            content: expect.stringContaining('Would-You-Rather / balance game'),
          }),
        ]),
      }),
      expect.any(Object),
    );

    mockedAxios.post.mockResolvedValue({
      data: { message: { content: '오늘 저녁 뭐 먹지?' } },
    } as any);
    await service.handleIncomingMessage('room-1', realUser, 'text', '오늘 저녁 뭐 먹지?');
    expect(chatRoomsService.sendTextMessage).toHaveBeenLastCalledWith(
      'room-1',
      botUser,
      expect.not.stringMatching(/^오늘 저녁 뭐 먹지\?$/),
    );
  });

  it('replies to transcribed voice messages but ignores call recordings', async () => {
    mockedAxios.post.mockResolvedValueOnce({
      data: { response: 'Your pronunciation sounds great!' },
    } as any);

    await service.handleIncomingMessage('room-1', realUser, 'audio', '안녕하세요 만나서 반가워요');
    expect(chatRoomsService.sendTextMessage).toHaveBeenCalledWith(
      'room-1',
      botUser,
      'Your pronunciation sounds great!',
    );

    await service.handleIncomingMessage('room-1', realUser, 'audio', 'Call recording', {
      callRecording: true,
    });
    expect(chatRoomsService.sendTextMessage).toHaveBeenCalledTimes(1);
  });

  it('processes follow-up messages sent while a reply is already in flight', async () => {
    let releaseFirst!: (val: any) => void;
    const firstPending = new Promise((resolve) => {
      releaseFirst = resolve;
    });
    mockedAxios.post
      .mockReturnValueOnce(firstPending as any)
      .mockResolvedValueOnce({ data: { response: 'Second reply!' } } as any);

    const firstCall = service.handleIncomingMessage('room-1', realUser, 'text', 'Hello');
    await new Promise((r) => setTimeout(r, 10));
    await service.handleIncomingMessage('room-1', realUser, 'text', 'Are you there?');

    releaseFirst({ data: { response: 'First reply!' } });
    await firstCall;

    expect(chatRoomsService.sendTextMessage).toHaveBeenNthCalledWith(1, 'room-1', botUser, 'First reply!');
    expect(chatRoomsService.sendTextMessage).toHaveBeenNthCalledWith(2, 'room-1', botUser, 'Second reply!');
  });

  it('honors persisted botLanguage preference and updates it on explicit language commands', async () => {
    const dataSourceMock = {
      query: jest.fn().mockImplementation(async (sql: string) => {
        if (sql.startsWith('SELECT botLanguage')) {
          return [{ botLanguage: 'ja' }];
        }
        return {};
      }),
    };
    const svcWithDb = new PracticeBotService(
      chatRoomsService,
      usersService,
      chatParticipantRepo,
      chatMessageRepo,
      undefined,
      dataSourceMock as any,
    );

    mockedAxios.post.mockResolvedValueOnce({
      data: { message: { content: 'もちろんです！東京のカフェについて話しましょうか？' } },
    } as any);
    await svcWithDb.handleIncomingMessage('room-1', realUser, 'text', '오늘 점심 뭐 먹을까?');
    const firstPayload = mockedAxios.post.mock.calls[0][1] as any;
    expect(firstPayload.messages[0].content).toContain('Japanese');

    mockedAxios.post.mockResolvedValueOnce({
      data: { message: { content: '¡Claro! Hablemos en español a partir de ahora.' } },
    } as any);
    await svcWithDb.handleIncomingMessage('room-1', realUser, 'text', '스페인어로 설정해줘');
    expect(dataSourceMock.query).toHaveBeenCalledWith(
      expect.stringContaining('ON DUPLICATE KEY UPDATE botLanguage'),
      [realUser.id, 'room-1', 'es'],
    );
    const secondPayload = mockedAxios.post.mock.calls[1][1] as any;
    expect(secondPayload.messages[0].content).toContain('Spanish');
  });

  it('uses grounded conversational prompt defaults and strips theatrical stage directions', async () => {
    mockedAxios.post.mockResolvedValueOnce({
      data: {
        message: {
          content: '(Gasps dramatically) *chuckles* LidyBot: Yes, I know Tom Cruise! Which of his movies is your favorite?',
        },
      },
    } as any);

    await service.handleIncomingMessage('room-1', realUser, 'text', 'Do you know Tom Cruise?');

    const payload = mockedAxios.post.mock.calls[0][1] as any;
    expect(payload.options.temperature).toBeLessThanOrEqual(0.7);
    expect(payload.messages[0].content).toContain('answer directly, coherently, and honestly');
    expect(payload.messages[0].content).toContain('Never write stage directions');
    expect(chatRoomsService.sendTextMessage).toHaveBeenCalledWith(
      'room-1',
      botUser,
      'Yes, I know Tom Cruise! Which of his movies is your favorite?',
    );
  });
});
