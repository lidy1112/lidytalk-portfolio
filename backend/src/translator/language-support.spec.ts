import axios from 'axios';
import { TranslatorService } from './translator.service';
import { ChatRoomsController } from '../chatrooms/chatrooms.controller';
import { of } from 'rxjs';
import * as FormData from 'form-data';
import { Readable } from 'stream';
jest.mock('fs', () => ({
  ...jest.requireActual('fs'),
  createReadStream: jest.fn(() => Readable.from(['mock audio'])),
}));
const languages = [
  ['es', 'Spanish (Español)'],
  ['vi', 'Vietnamese (Tiếng Việt)'],
  ['fr', 'French (Français)'],
  ['hi', 'Hindi (हिन्दी)'],
  ['ar', 'Arabic (العربية)'],
  ['de', 'German (Deutsch)'],
  ['it', 'Italian (Italiano)'],
  ['ru', 'Russian (Русский)'],
  ['tr', 'Turkish (Türkçe)'],
  ['nl', 'Dutch (Nederlands)'],
  ['pl', 'Polish (Polski)'],
  ['uk', 'Ukrainian (Українська)'],
  ['ms', 'Malay (Bahasa Melayu)'],
  ['sv', 'Swedish (Svenska)'],
  ['da', 'Danish (Dansk)'],
  ['no', 'Norwegian (Norsk)'],
  ['fi', 'Finnish (Suomi)'],
  ['cs', 'Czech (Čeština)'],
  ['ro', 'Romanian (Română)'],
  ['hu', 'Hungarian (Magyar)'],
  ['el', 'Greek (Ελληνικά)'],
  ['he', 'Hebrew (עברית)'],
  ['fa', 'Persian (فارسی)'],
  ['ur', 'Urdu (اردو)'],
  ['bn', 'Bengali (বাংলা)'],
  ['ta', 'Tamil (தமிழ்)'],
  ['hr', 'Croatian (Hrvatski)'],
  ['sk', 'Slovak (Slovenčina)'],
];
describe.each(languages)('%s language support', (code, languageName) => {
  afterEach(() => jest.restoreAllMocks());
  it('names the requested language explicitly when requesting translation', async () => {
    const post = jest.fn().mockResolvedValue({ data: { response: 'Hola' } });
    jest.spyOn(axios, 'create').mockReturnValue({ post } as any);
    const result = await new TranslatorService().translate('Hello', code, 'en');
    expect(result.translatedText).toBe('Hola');
    expect(result.targetLang).toBe(code);
    expect(post.mock.calls[0][1].system).toContain(languageName);
  });
  it('forwards the selected speech hint and saves the transcription', async () => {
    const append = jest.spyOn(FormData.prototype, 'append');
    const createAudioMessage = jest
      .fn()
      .mockResolvedValue({ id: 'audio-message' });
    const post = jest
      .fn()
      .mockReturnValue(of({ data: { text: 'Hola, ¿cómo estás?' } }));
    const c = new ChatRoomsController(
      { createAudioMessage } as any,
      { post } as any,
      {} as any,
    );
    const file = {
      path: '/mock/voice.m4a',
      originalname: 'voice.m4a',
      mimetype: 'audio/mp4',
    } as any;
    const sender = { id: 'sender' };
    const result = await c.uploadFile(
      'room',
      file,
      { user: sender } as any,
      code,
    );
    expect(append).toHaveBeenCalledWith('language', code);
    expect(createAudioMessage).toHaveBeenCalledWith(
      'room',
      sender,
      file,
      'Hola, ¿cómo estás?',
      undefined,
    );
    expect(result.id).toBe('audio-message');
  });
});

describe('speech language normalization and validation', () => {
  afterEach(() => jest.restoreAllMocks());

  it('normalizes fil to tl and rejects unsupported speech hints', async () => {
    const append = jest.spyOn(FormData.prototype, 'append');
    const post = jest.fn().mockReturnValue(of({ data: { text: 'Kamusta' } }));
    const controller = new ChatRoomsController(
      { requireMember: jest.fn() } as any,
      { post } as any,
      {} as any,
    );
    const file = {
      buffer: Buffer.from('mock audio'),
      originalname: 'voice.m4a',
      mimetype: 'audio/mp4',
      size: 10,
    } as any;

    const ok = await controller.previewVoice('room', { user: { id: 'sender' } } as any, file, 'fil');
    expect(append).toHaveBeenCalledWith('language', 'tl');
    expect(ok).toEqual({ text: 'Kamusta', language: 'tl' });

    await expect(
      controller.previewVoice('room', { user: { id: 'sender' } } as any, file, 'unsupported'),
    ).rejects.toThrow('Unsupported speech language.');
  });

  it('falls back via English pivot when direct translation returns source script', async () => {
    const post = jest
      .fn()
      .mockResolvedValueOnce({ data: { response: 'Ahoj, jak se máš? Toto je zkouška.' } })
      .mockResolvedValueOnce({ data: { response: 'Ahoj, jak se máš? Toto je zkouška.' } })
      .mockResolvedValueOnce({ data: { response: 'Hello, how are you? This is a test.' } })
      .mockResolvedValueOnce({ data: { response: '안녕하세요, 어떻게 지내세요? 테스트입니다.' } });
    jest.spyOn(axios, 'create').mockReturnValue({ post } as any);

    const result = await new TranslatorService().translate('Ahoj, jak se máš? Toto je zkouška.', 'ko');
    expect(result.translatedText).toBe('안녕하세요, 어떻게 지내세요? 테스트입니다.');
    expect(post).toHaveBeenCalledTimes(4);
    expect(post.mock.calls[2][1].system).toContain('into English');
    expect(post.mock.calls[3][1].prompt).toBe('Hello, how are you? This is a test.');
  });
});
