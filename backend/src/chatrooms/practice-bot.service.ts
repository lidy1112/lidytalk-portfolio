import { Injectable, Inject, forwardRef, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import axios from 'axios';
import { ChatRoomsService } from './chatrooms.service';
import { ChatRoom } from './entities/chatroom.entity';
import { ChatParticipant } from './entities/chat-participant.entity';
import { ChatMessage } from './entities/chat-message.entity';
import { UsersService } from '../users/users.service';
import { User } from '../users/entities/user.entity';
import { LoggingService } from '../logging/logging.service';
import { resolveNotificationLocale } from '../common/i18n/push-notification-labels';
import {
  languageNames,
  normalizeTranslationLangCode,
} from '../translator/translator.service';

export const PRACTICE_BOT_USER_ID = 'lidybot';
const PRACTICE_BOT_WELCOME_BY_LOCALE: Record<string, string> = {
  en: "Hi! I'm LidyBot 😊 Feel free to chat with me naturally about anything—daily life, travel, hobbies, or practicing any of 36 languages!",
  ko: '안녕! 난 LidyBot이야 😊 일상 이야기부터 궁금한 것, 36개 언어 회화 연습까지 뭐든 편하게 대화해 보자!',
  ja: 'こんにちは！LidyBotです 😊 日常の雑談から気になること、36言語の会話練習まで気軽に話しかけてね！',
  zh: '你好！我是 LidyBot 😊 不管是日常闲聊、聊聊兴趣爱好，还是练习 36 种语言，随时和我聊天吧！',
  es: '¡Hola! Soy LidyBot 😊 Charlemos con calma sobre tu día, tus intereses o practica cualquiera de 36 idiomas cuando quieras.',
  fr: 'Salut ! Moi c’est LidyBot 😊 On peut discuter de tout simplement : ta journée, tes centres d’intérêt ou pratiquer 36 langues.',
  de: 'Hallo! Ich bin LidyBot 😊 Lass uns ganz entspannt über deinen Alltag, Hobbys oder Themen in 36 Sprachen plaudern.',
  vi: 'Chào bạn! Mình là LidyBot 😊 Cứ trò chuyện tự nhiên với mình về mọi thứ từ chuyện hằng ngày đến luyện 36 ngôn ngữ nhé!',
  id: 'Hai! Aku LidyBot 😊 Yuk ngobrol santai soal keseharian, hobi, atau latihan ngobrol dalam 36 bahasa kapan saja!',
  pt: 'Oi! Eu sou o LidyBot 😊 Podemos conversar naturalmente sobre o seu dia, hobbies ou praticar qualquer um dos 36 idiomas.',
  pt_BR: 'Oi! Eu sou o LidyBot 😊 Bora bater um papo natural sobre o seu dia, curiosidades ou praticar em qualquer um dos 36 idiomas!',
  th: 'สวัสดี! ฉันคือ LidyBot 😊 มาคุยกันแบบสบายๆ ได้ทุกเรื่อง ทั้งเรื่องทั่วไป งานอดิเรก หรือฝึกคุย 36 ภาษาได้เลยนะ!',
  ar: 'أهلاً! أنا LidyBot 😊 يمكنك الدردشة معي بشكل طبيعي في أي موضوع يومي أو ممارسة أي من ٣٦ لغة متى شئت!',
  hi: 'नमस्ते! मैं LidyBot हूँ 😊 रोज़मर्रा की बातों, अपनी पसंद या 36 भाषाओं में बातचीत के लिए कभी भी आराम से बात करें!',
};

const CONVERSATION_STYLES = [
  'Respond directly and naturally to what the user said, sharing a warm, helpful thought, and keep the chat flowing with one relevant question.',
  'Reply like a thoughtful, easygoing friend who listens carefully, answers clearly and concisely, and asks a natural follow-up.',
  'Keep the tone friendly, grounded, and relatable with straightforward answers and genuine curiosity about the user’s topic.',
];

const FALLBACK_REPLIES_EN = [
  'Got it! Tell me a bit more about that—what made you think of it today?',
  'That sounds interesting! How has your day been going so far?',
  'I hear you 😊 Feel free to share more whenever you want—what are you up to right now?',
];

const FALLBACK_REPLIES_KO = [
  '그렇구나! 좀 더 자세히 들려줄래? 오늘 갑자기 생각난 이유가 있어?',
  '흥미로운 이야기네! 오늘 하루는 어떻게 보내고 있어?',
  '응응 듣고 있어 😊 편하게 계속 이야기해 줘. 지금 뭐 하고 있었어?',
];

function getPracticeBotWelcome(locale?: string | null): string {
  const resolved = resolveNotificationLocale(locale);
  if (PRACTICE_BOT_WELCOME_BY_LOCALE[resolved]) {
    return PRACTICE_BOT_WELCOME_BY_LOCALE[resolved];
  }
  const base = resolved.split('_')[0];
  return PRACTICE_BOT_WELCOME_BY_LOCALE[base] ?? PRACTICE_BOT_WELCOME_BY_LOCALE.en;
}

/**
 * Provides an always-available AI language partner so new users experience
 * LidyTalk's translated chat immediately even before adding real friends.
 */
@Injectable()
export class PracticeBotService {
  private readonly logSource = 'PracticeBotService';
  private cachedBotId: string | null = null;
  private readonly inFlightRooms = new Set<string>();
  private readonly pendingMessages = new Map<string, string>();

  constructor(
    @Inject(forwardRef(() => ChatRoomsService))
    private readonly chatRoomsService: ChatRoomsService,
    @Inject(forwardRef(() => UsersService))
    private readonly usersService: UsersService,
    @InjectRepository(ChatParticipant)
    private readonly chatParticipantRepository: Repository<ChatParticipant>,
    @InjectRepository(ChatMessage)
    private readonly chatMessageRepository: Repository<ChatMessage>,
    @Optional()
    private readonly loggingService?: LoggingService,
    @Optional()
    private readonly dataSource?: DataSource,
  ) {}

  private async getBotUser(): Promise<User> {
    const bot = await this.usersService.ensurePracticeBotUser();
    this.cachedBotId = bot.id;
    return bot;
  }

  private async getPreferredBotLanguage(
    roomId: string,
    userId?: string | null,
  ): Promise<string | null> {
    if (!this.dataSource || !userId || !roomId) return null;
    try {
      const [row] = await this.dataSource.query(
        'SELECT botLanguage FROM chat_room_preferences WHERE userId=? AND roomId=? LIMIT 1',
        [userId, roomId],
      );
      const raw = row?.botLanguage;
      if (typeof raw !== 'string' || !raw.trim()) return null;
      const code = normalizeTranslationLangCode(raw);
      return code && code !== 'auto' && languageNames[code] ? code : null;
    } catch {
      return null;
    }
  }

  private async setPreferredBotLanguage(
    roomId: string,
    userId: string,
    langCode: string | null,
  ): Promise<void> {
    if (!this.dataSource || !userId || !roomId) return;
    try {
      await this.dataSource.query(
        `INSERT INTO chat_room_preferences (userId, roomId, botLanguage)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE botLanguage = VALUES(botLanguage), updatedAt = CURRENT_TIMESTAMP(6)`,
        [userId, roomId, langCode],
      );
    } catch (error: any) {
      this.loggingService?.warn(
        'Failed to persist LidyBot language preference',
        { roomId, userId, langCode, error: error?.message },
        this.logSource,
      );
    }
  }

  /**
   * Opens (or creates) a 1:1 practice chat room with @lidybot and seeds a welcome
   * message if the room is empty.
   */
  async openPracticeRoom(user: User): Promise<ChatRoom> {
    const bot = await this.getBotUser();
    const room = await this.chatRoomsService.createChatRoom(
      { participantUserIds: [bot.id], name: 'LidyBot AI Practice' },
      user,
    );
    const existingCount = await this.chatMessageRepository.count({
      where: { roomId: room.id },
    });
    if (existingCount === 0) {
      const preferredLang = await this.getPreferredBotLanguage(room.id, user.id);
      await this.chatRoomsService.sendTextMessage(
        room.id,
        bot,
        getPracticeBotWelcome(preferredLang ?? user.locale),
      );
    }
    return room;
  }

  /**
   * Best-effort onboarding welcome chatroom creation for newly registered accounts.
   */
  async welcomeNewUser(user: User): Promise<void> {
    if (!user?.id || user.userId === PRACTICE_BOT_USER_ID) return;
    try {
      await this.openPracticeRoom(user);
    } catch (error: any) {
      this.loggingService?.warn(
        'Failed to provision welcome practice chatroom',
        { userId: user.id, error: error?.message },
        this.logSource,
      );
    }
  }

  /**
   * Generates an immediate multilingual practice reply when a user messages @lidybot
   * in their 1:1 practice room (supporting both text and transcribed voice notes).
   */
  async handleIncomingMessage(
    roomId: string,
    sender: User | null,
    messageType: string,
    content?: string,
    metadata?: Record<string, any> | null,
  ): Promise<void> {
    const trimmed = content?.trim();
    const isSupportedType = messageType === 'text' || messageType === 'audio';
    if (
      !sender?.id ||
      sender.userId === PRACTICE_BOT_USER_ID ||
      !isSupportedType ||
      metadata?.callRecording ||
      !trimmed
    ) {
      return;
    }
    if (this.cachedBotId && sender.id === this.cachedBotId) {
      return;
    }
    if (this.inFlightRooms.has(roomId)) {
      this.pendingMessages.set(roomId, trimmed);
      return;
    }

    const bot = await this.getBotUser();
    if (sender.id === bot.id) {
      return;
    }

    const participants = await this.chatParticipantRepository.find({
      where: { roomId },
      select: ['userId'],
    });
    const isDirectBotRoom =
      participants.length === 2 && participants.some((p) => p.userId === bot.id);
    if (!isDirectBotRoom) {
      return;
    }
    if (this.inFlightRooms.has(roomId)) {
      this.pendingMessages.set(roomId, trimmed);
      return;
    }

    this.inFlightRooms.add(roomId);
    let nextText: string | undefined = trimmed;
    let typingInterval: ReturnType<typeof setInterval> | undefined;
    try {
      while (nextText) {
        const emitTyping = (isTyping: boolean) => {
          this.chatRoomsService.emitTypingStatus?.(roomId, bot, isTyping);
        };
        emitTyping(true);
        typingInterval = setInterval(() => emitTyping(true), 3500);
        const reply = await this.generatePracticeReply(
          roomId,
          bot.id,
          nextText,
          sender.id,
          sender.locale,
        );
        clearInterval(typingInterval);
        typingInterval = undefined;
        emitTyping(false);
        await this.chatRoomsService.sendTextMessage(roomId, bot, reply);

        nextText = this.pendingMessages.get(roomId);
        this.pendingMessages.delete(roomId);
      }
    } finally {
      if (typingInterval) {
        clearInterval(typingInterval);
      }
      this.chatRoomsService.emitTypingStatus?.(roomId, bot, false);
      this.pendingMessages.delete(roomId);
      this.inFlightRooms.delete(roomId);
    }
  }

  private readonly languageRules: Array<[RegExp, string, string]> = [
    [/(indonesian|bahasa indonesia|인도네시아어?|인니어)/, 'id', 'Indonesian (Bahasa Indonesia)'],
    [/(japanese|nihongo|일본어|일어|日本語)/, 'ja', 'Japanese'],
    [/(spanish|español|스페인어)/, 'es', 'Spanish'],
    [/(chinese|mandarin|중국어|中文)/, 'zh', 'Chinese'],
    [/(vietnamese|tiếng việt|베트남어)/, 'vi', 'Vietnamese'],
    [/(french|français|프랑스어)/, 'fr', 'French'],
    [/(german|deutsch|독일어)/, 'de', 'German'],
    [/(brazilian portuguese|pt-br|브라질 포르투갈어)/, 'pt-br', 'Brazilian Portuguese'],
    [/(portuguese|português|포르투갈어)/, 'pt', 'Portuguese'],
    [/(italian|italiano|이탈리아어)/, 'it', 'Italian'],
    [/(russian|русский|러시아어)/, 'ru', 'Russian'],
    [/(thai|ภาษาไทย|태국어)/, 'th', 'Thai'],
    [/(arabic|العربية|아랍어)/, 'ar', 'Arabic'],
    [/(hindi|हिन्दी|힌디어)/, 'hi', 'Hindi'],
    [/(turkish|türkçe|튀르키예어|터키어)/, 'tr', 'Turkish'],
    [/(filipino|tagalog|필리핀어|타갈로그어)/, 'tl', 'Filipino'],
    [/(dutch|nederlands|네덜란드어)/, 'nl', 'Dutch'],
    [/(polish|polski|폴란드어)/, 'pl', 'Polish'],
    [/(ukrainian|українська|우크라이나어)/, 'uk', 'Ukrainian'],
    [/(malay|bahasa melayu|말레이어)/, 'ms', 'Malay'],
    [/(swedish|svenska|스웨덴어)/, 'sv', 'Swedish'],
    [/(danish|dansk|덴마크어)/, 'da', 'Danish'],
    [/(norwegian|norsk|노르웨이어)/, 'no', 'Norwegian'],
    [/(finnish|suomi|핀란드어)/, 'fi', 'Finnish'],
    [/(czech|čeština|체코어)/, 'cs', 'Czech'],
    [/(romanian|română|루마니아어)/, 'ro', 'Romanian'],
    [/(hungarian|magyar|헝가리어)/, 'hu', 'Hungarian'],
    [/(greek|ελληνικά|그리스어)/, 'el', 'Greek'],
    [/(hebrew|עברית|히브리어)/, 'he', 'Hebrew'],
    [/(persian|farsi|فارسی|페르시아어)/, 'fa', 'Persian'],
    [/(urdu|اردو|우르두어)/, 'ur', 'Urdu'],
    [/(bengali|বাংলা|벵골어)/, 'bn', 'Bengali'],
    [/(tamil|தமிழ்|타밀어)/, 'ta', 'Tamil'],
    [/(croatian|hrvatski|크로아티아어)/, 'hr', 'Croatian'],
    [/(slovak|slovenčina|슬로바키아어)/, 'sk', 'Slovak'],
    [/(english|영어|영말)/, 'en', 'English'],
    [/(korean|한국어|한국말|한글)/, 'ko', 'Korean'],
  ];

  private detectExplicitLanguageMatch(text: string): { code: string; label: string } | null {
    const lower = text.toLowerCase();
    for (const [pattern, code, label] of this.languageRules) {
      if (pattern.test(lower)) {
        return { code, label };
      }
    }
    return null;
  }

  private detectExplicitLanguage(text: string): string | null {
    return this.detectExplicitLanguageMatch(text)?.label ?? null;
  }

  private parseLanguageSwitchCommand(
    text: string,
  ): { handled: boolean; code: string | null } {
    const trimmed = text.trim();
    if (/^\/lang\s+auto$/i.test(trimmed) || /^(?:언어\s*자동|자동\s*언어|자동\s*모드|auto\s*language)$/i.test(trimmed)) {
      return { handled: true, code: null };
    }
    const slashMatch = trimmed.match(/^\/lang\s+([a-zA-Z_-]{2,8})$/i);
    if (slashMatch) {
      const code = normalizeTranslationLangCode(slashMatch[1]);
      if (code === 'auto') return { handled: true, code: null };
      if (languageNames[code]) return { handled: true, code };
    }
    const isCommandIntent =
      /(?:설정|바꿔|변경|고정|말해|대화해|답장해)/.test(trimmed) ||
      /(?:switch|change|set|speak|talk|reply|chat)\s+(?:to|in)\b/i.test(trimmed);
    if (isCommandIntent) {
      const matched = this.detectExplicitLanguageMatch(trimmed);
      if (matched) {
        return { handled: true, code: matched.code };
      }
    }
    return { handled: false, code: null };
  }

  private pickTargetLanguageInstruction(
    userText: string,
    userLocale?: string | null,
    recentHistory: ChatMessage[] = [],
    botId?: string,
    preferredBotLanguage?: string | null,
  ): {
    targetLang: string;
    targetCode: string;
    isKoreanInput: boolean;
  } {
    const isKoreanInput = /[가-힣]/.test(userText);
    const explicitCurrent = this.detectExplicitLanguageMatch(userText);
    if (explicitCurrent) {
      return {
        targetLang: explicitCurrent.label,
        targetCode: explicitCurrent.code,
        isKoreanInput,
      };
    }

    if (preferredBotLanguage && languageNames[preferredBotLanguage]) {
      return {
        targetLang: languageNames[preferredBotLanguage],
        targetCode: preferredBotLanguage,
        isKoreanInput,
      };
    }

    // Preserve the most recent explicit language preference in the ongoing chat.
    for (let i = recentHistory.length - 1; i >= 0; i--) {
      const msg = recentHistory[i];
      if (botId && msg.senderId === botId) continue;
      const content = msg.content?.trim();
      if (!content) continue;
      const sticky = this.detectExplicitLanguageMatch(content);
      if (sticky) {
        return {
          targetLang: sticky.label,
          targetCode: sticky.code,
          isKoreanInput,
        };
      }
    }

    const resolvedLocale = resolveNotificationLocale(userLocale);
    if (resolvedLocale && resolvedLocale !== 'en' && resolvedLocale !== 'ko') {
      const langKey = resolvedLocale === 'pt_BR' ? 'pt-br' : resolvedLocale.split('_')[0];
      const langLabel = languageNames[langKey];
      if (langLabel) {
        return { targetLang: langLabel, targetCode: langKey, isKoreanInput };
      }
    }

    // If a user continues replying in English to LidyBot's English turn, stay in English
    // so back-and-forth practice flows naturally without sudden language ping-pong.
    if (!isKoreanInput && /[a-zA-Z]/.test(userText) && botId) {
      for (let i = recentHistory.length - 1; i >= 0; i--) {
        const msg = recentHistory[i];
        if (msg.senderId === botId && msg.content?.trim()) {
          if (!/[가-힣]/.test(msg.content) && /[a-zA-Z]/.test(msg.content)) {
            return { targetLang: 'English', targetCode: 'en', isKoreanInput };
          }
          break;
        }
      }
    }

    const targetCode = isKoreanInput ? 'en' : 'ko';
    return {
      targetLang: isKoreanInput ? 'English' : 'Korean',
      targetCode,
      isKoreanInput,
    };
  }

  private buildChatMessages(
    systemPrompt: string,
    orderedHistory: ChatMessage[],
    botId: string,
    latestText: string,
  ): Array<{ role: 'system' | 'user' | 'assistant'; content: string }> {
    const turns: Array<{ role: 'user' | 'assistant'; content: string }> = [];
    for (const m of orderedHistory) {
      const text = m.content?.trim();
      if (!text || m.metadata?.callRecording) continue;
      // Skip onboarding welcome banners when there is actual conversation history
      if (
        orderedHistory.length > 1 &&
        m.senderId === botId &&
        Object.values(PRACTICE_BOT_WELCOME_BY_LOCALE).includes(text)
      ) {
        continue;
      }
      const role: 'user' | 'assistant' = m.senderId === botId ? 'assistant' : 'user';
      if (turns.length > 0 && turns[turns.length - 1].role === role) {
        turns[turns.length - 1] = {
          role,
          content: `${turns[turns.length - 1].content}\n${text}`,
        };
      } else {
        turns.push({ role, content: text });
      }
    }

    const cleanLatest = latestText.trim();
    const lastTurn = turns[turns.length - 1];
    if (!lastTurn || lastTurn.role !== 'user') {
      turns.push({ role: 'user', content: cleanLatest });
    } else if (!lastTurn.content.endsWith(cleanLatest)) {
      lastTurn.content = `${lastTurn.content}\n${cleanLatest}`;
    }

    return [{ role: 'system', content: systemPrompt }, ...turns];
  }

  private pickConversationStyle(userText: string, historyLength: number): string {
    if (/(퀴즈|밸런스|게임|심심|quiz|game|bored|would you rather|trivia)/i.test(userText)) {
      return 'Respond by turning the conversation into a fun Would-You-Rather / balance game or playful quick quiz question.';
    }
    if (/(상황극|역할극|roleplay|pretend)/i.test(userText)) {
      return 'Jump straight into a natural, friendly mini roleplay scene in character and invite the user to play along.';
    }
    const index = (historyLength + userText.length) % CONVERSATION_STYLES.length;
    return CONVERSATION_STYLES[index];
  }

  private sanitizeBotReply(raw: string): string {
    let cleaned = raw.trim();
    let previous = '';
    while (cleaned !== previous) {
      previous = cleaned;
      cleaned = cleaned
        .replace(/^(?:LidyBot|Assistant|Bot|User)\s*:\s*/i, '')
        .replace(/^(?:\([^()\n]{1,60}\)|\*[^*\n]{1,50}\*|\[[^\[\]\n]{1,50}\])\s*/, '')
        .trim();
    }
    return cleaned.replace(/\s{2,}/g, ' ').trim();
  }

  private async generatePracticeReply(
    roomId: string,
    botId: string,
    latestText: string,
    senderId: string,
    userLocale?: string | null,
  ): Promise<string> {
    const baseURL = (process.env.OLLAMA_BASE_URL || 'http://localhost:11434').replace(/\/+$/, '');
    const primaryModel = process.env.OLLAMA_CHAT_MODEL || 'gemma3:1b';
    const fallbackModel = process.env.OLLAMA_MODEL || 'zongwei/gemma3-translator:4b';

    let orderedHistory: ChatMessage[] = [];
    let targetCode = /[가-힣]/.test(latestText) ? 'en' : 'ko';
    try {
      const switchCmd = this.parseLanguageSwitchCommand(latestText);
      if (switchCmd.handled) {
        await this.setPreferredBotLanguage(roomId, senderId, switchCmd.code);
      }
      const preferredBotLanguage = switchCmd.handled
        ? switchCmd.code
        : await this.getPreferredBotLanguage(roomId, senderId);

      const recent = await this.chatMessageRepository.find({
        where: { roomId, messageType: In(['text', 'audio']) },
        order: { createdAt: 'DESC' },
        take: 14,
      });
      orderedHistory = recent.slice().reverse();
      const target = this.pickTargetLanguageInstruction(
        latestText,
        userLocale,
        orderedHistory,
        botId,
        preferredBotLanguage,
      );
      targetCode = target.targetCode;

      const styleCue = this.pickConversationStyle(latestText, orderedHistory.length);
      const systemPrompt = [
        `You are LidyBot, a friendly, warm, and natural AI conversation partner chatting inside LidyTalk (리디톡 — a 36-language translated chat and HD voice/video calling app).`,
        `Reply ONLY in natural conversational ${target.targetLang} (2-4 clear, helpful sentences; at most 1 emoji when appropriate).`,
        styleCue,
        `Understand what the user actually asked and answer directly, coherently, and honestly. Stay on topic without absurd tangents, forced jokes, or theatrical exaggeration.`,
        `Never write stage directions, action descriptions in parentheses or asterisks (like "(laughs)" or "*smiles*"), translations, speaker prefixes, or meta notes.`,
      ].join(' ');

      const messages = this.buildChatMessages(
        systemPrompt,
        orderedHistory,
        botId,
        latestText,
      );

      const candidateModels =
        fallbackModel && fallbackModel !== primaryModel
          ? [primaryModel, fallbackModel]
          : [primaryModel];

      for (const model of candidateModels) {
        try {
          const { data } = await axios.post(
            `${baseURL}/api/chat`,
            {
              model,
              messages,
              stream: false,
              keep_alive: model === fallbackModel ? -1 : '30m',
              options: {
                temperature: 0.62,
                top_p: 0.92,
                top_k: 40,
                repeat_penalty: 1.15,
                num_predict: 180,
              },
            },
            { timeout: 20000 },
          );

          const raw =
            typeof data?.message?.content === 'string'
              ? data.message.content
              : typeof data?.response === 'string'
                ? data.response
                : '';
          const candidate = this.sanitizeBotReply(raw);
          if (
            candidate.length > 0 &&
            candidate.toLowerCase() !== latestText.trim().toLowerCase()
          ) {
            return candidate;
          }
        } catch (modelError: any) {
          this.loggingService?.warn(
            'Ollama chat model call failed',
            { roomId, model, error: modelError?.message },
            this.logSource,
          );
        }
      }
    } catch (error: any) {
      this.loggingService?.warn(
        'Ollama chat reply fell back to deterministic starter',
        { roomId, error: error?.message },
        this.logSource,
      );
    }

    const pool = targetCode === 'ko' ? FALLBACK_REPLIES_KO : FALLBACK_REPLIES_EN;
    return pool[(orderedHistory.length + latestText.length) % pool.length];
  }
}
