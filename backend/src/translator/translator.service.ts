import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';
import { createHash } from 'crypto';
import { RedisStateService } from '../common/services/redis-state.service';

export const languageNames: Record<string, string> = {
  en: 'English', es: 'Spanish (Español)', ko: 'Korean (한국어)', id: 'Indonesian (Bahasa Indonesia)',
  vi: 'Vietnamese (Tiếng Việt)', fr: 'French (Français)', hi: 'Hindi (हिन्दी)',
  ar: 'Arabic (العربية)', de: 'German (Deutsch)',
  ja: 'Japanese (日本語)', zh: 'Chinese (中文)', th: 'Thai (ไทย)',
  fil: 'Filipino', tl: 'Tagalog (Filipino)',
  pt: 'Portuguese (Português)', 'pt-br': 'Brazilian Portuguese (Português do Brasil)',
  it: 'Italian (Italiano)', ru: 'Russian (Русский)', tr: 'Turkish (Türkçe)',
  nl: 'Dutch (Nederlands)', pl: 'Polish (Polski)', uk: 'Ukrainian (Українська)',
  ms: 'Malay (Bahasa Melayu)', sv: 'Swedish (Svenska)', da: 'Danish (Dansk)',
  no: 'Norwegian (Norsk)', fi: 'Finnish (Suomi)', cs: 'Czech (Čeština)',
  ro: 'Romanian (Română)', hu: 'Hungarian (Magyar)', el: 'Greek (Ελληνικά)',
  he: 'Hebrew (עברית)', fa: 'Persian (فارسی)', ur: 'Urdu (اردو)',
  bn: 'Bengali (বাংলা)', ta: 'Tamil (தமிழ்)', hr: 'Croatian (Hrvatski)',
  sk: 'Slovak (Slovenčina)',
};

const targetScriptPatterns: Record<string, RegExp> = {
  ko: /[가-힣]/u,
  ja: /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u,
  zh: /\p{Script=Han}/u,
  th: /\p{Script=Thai}/u,
  ar: /\p{Script=Arabic}/u,
  fa: /\p{Script=Arabic}/u,
  ur: /\p{Script=Arabic}/u,
  ru: /\p{Script=Cyrillic}/u,
  uk: /\p{Script=Cyrillic}/u,
  el: /\p{Script=Greek}/u,
  he: /\p{Script=Hebrew}/u,
  hi: /\p{Script=Devanagari}/u,
  bn: /\p{Script=Bengali}/u,
  ta: /\p{Script=Tamil}/u,
};

const L1_MAX_ENTRIES = 2000;
export function normalizeTranslationLangCode(raw?: string): string {
  const cleaned = (raw ?? '').trim().toLowerCase().replace(/_/g, '-');
  if (!cleaned || cleaned === 'auto') return 'auto';
  if (languageNames[cleaned]) return cleaned;
  const legacyAliases: Record<string, string> = {
    iw: 'he',
    in: 'id',
    nb: 'no',
    nn: 'no',
  };
  if (legacyAliases[cleaned]) return legacyAliases[cleaned];
  const base = cleaned.split('-')[0];
  if (languageNames[base]) return base;
  if (legacyAliases[base]) return legacyAliases[base];
  return cleaned;
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_TTL_SECONDS = 24 * 60 * 60;
const MAX_CACHEABLE_TEXT_LENGTH = 2000;
const DEFAULT_WARMUP_INTERVAL_MS = 10 * 60 * 1000;
const MIN_WARMUP_INTERVAL_MS = 60 * 1000;
const BOOT_WARMUP_DELAY_MS = 3_000;
const WARMUP_LEASE_KEY = 'translator:warmup:lease';

@Injectable()
export class TranslatorService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TranslatorService.name);
  private readonly http: AxiosInstance;
  private readonly model: string;
  private readonly warmupIntervalMs: number;
  private readonly l1Cache = new Map<string, { value: string; expiresAt: number }>();
  private readonly inFlight = new Map<string, Promise<string>>();
  private lastInferenceAt = 0;
  private warmupInFlight?: Promise<boolean>;
  private initialWarmupTimer?: ReturnType<typeof setTimeout>;
  private warmupTimer?: ReturnType<typeof setInterval>;

  constructor(@Optional() private readonly redisState?: RedisStateService) {
    const baseURL = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
    this.model = process.env.OLLAMA_MODEL || 'gemma3-translator:4b';
    const configuredWarmupMs = Number(process.env.TRANSLATOR_WARMUP_INTERVAL_MS);
    this.warmupIntervalMs =
      Number.isFinite(configuredWarmupMs) && configuredWarmupMs >= MIN_WARMUP_INTERVAL_MS
        ? configuredWarmupMs
        : DEFAULT_WARMUP_INTERVAL_MS;

    this.http = axios.create({
      baseURL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  onModuleInit(): void {
    if (
      process.env.JEST_WORKER_ID ||
      process.env.NODE_ENV === 'test' ||
      process.env.TRANSLATOR_WARMUP_ENABLED === 'false'
    ) {
      return;
    }
    this.initialWarmupTimer = setTimeout(() => {
      void this.warmupIfIdle(true);
    }, BOOT_WARMUP_DELAY_MS);
    this.initialWarmupTimer.unref?.();

    this.warmupTimer = setInterval(() => {
      void this.warmupIfIdle(false);
    }, this.warmupIntervalMs);
    this.warmupTimer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.initialWarmupTimer) {
      clearTimeout(this.initialWarmupTimer);
      this.initialWarmupTimer = undefined;
    }
    if (this.warmupTimer) {
      clearInterval(this.warmupTimer);
      this.warmupTimer = undefined;
    }
  }

  /**
   * Executes a minimal 1-token inference when Ollama has been idle so model
   * weight and Metal memory pages stay resident instead of being swapped out.
   */
  async warmupIfIdle(force = false): Promise<boolean> {
    if (this.warmupInFlight) {
      return this.warmupInFlight;
    }
    const idleThresholdMs = Math.max(30_000, this.warmupIntervalMs - 60_000);
    if (!force && this.lastInferenceAt > 0 && Date.now() - this.lastInferenceAt < idleThresholdMs) {
      return false;
    }

    const leaseTtlSeconds = Math.max(30, Math.floor(idleThresholdMs / 1000));
    const run = (async () => {
      try {
        const acquired = await this.redisState?.setIfAbsent?.(
          WARMUP_LEASE_KEY,
          `${process.pid}`,
          leaseTtlSeconds,
        );
        if (acquired === false) {
          return false;
        }
        await this.http.post('/api/generate', {
          model: this.model,
          system: 'Translate the entire user message into Korean (한국어).',
          prompt: 'ok',
          stream: false,
          keep_alive: -1,
          options: { num_predict: 1, temperature: 0 },
        });
        this.lastInferenceAt = Date.now();
        return true;
      } catch (error: any) {
        this.logger.warn(`Translator warm-up ping failed: ${error?.message || error}`);
        return false;
      } finally {
        this.warmupInFlight = undefined;
      }
    })();

    this.warmupInFlight = run;
    return run;
  }

  private buildCacheKey(sourceCode: string, targetCode: string, text: string): string {
    return createHash('sha256')
      .update(`${this.model}\0${sourceCode}\0${targetCode}\0${text}`)
      .digest('hex');
  }

  private getFromL1(cacheKey: string): string | null {
    const entry = this.l1Cache.get(cacheKey);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.l1Cache.delete(cacheKey);
      return null;
    }
    this.l1Cache.delete(cacheKey);
    this.l1Cache.set(cacheKey, entry);
    return entry.value;
  }

  private setInL1(cacheKey: string, value: string): void {
    if (this.l1Cache.has(cacheKey)) {
      this.l1Cache.delete(cacheKey);
    }
    while (this.l1Cache.size >= L1_MAX_ENTRIES) {
      const oldestKey = this.l1Cache.keys().next().value;
      if (oldestKey === undefined) break;
      this.l1Cache.delete(oldestKey);
    }
    this.l1Cache.set(cacheKey, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  }

  async translate(text: string, targetLang: string, sourceLang?: string): Promise<{ translatedText: string; model: string; latencyMs: number; sourceLang?: string; targetLang: string }> {
    const started = Date.now();
    try {
      const targetCode = normalizeTranslationLangCode(targetLang);
      const target = languageNames[targetCode];
      if (!target) {
        throw new BadRequestException(`Unsupported target language: ${targetLang}`);
      }
      const sourceCode = normalizeTranslationLangCode(sourceLang);
      const source = sourceCode === 'auto' ? 'auto' : (languageNames[sourceCode] ?? 'auto');
      const trimmedText = text.trim();
      const cacheable = trimmedText.length > 0 && trimmedText.length <= MAX_CACHEABLE_TEXT_LENGTH;
      const cacheKey = cacheable ? this.buildCacheKey(sourceCode, targetCode, trimmedText) : '';
      const redisKey = cacheable ? `translator:v1:${cacheKey}` : '';

      if (cacheable) {
        const l1Hit = this.getFromL1(cacheKey);
        if (l1Hit !== null) {
          return { translatedText: l1Hit, model: this.model, latencyMs: Date.now() - started, sourceLang, targetLang };
        }
        const l2Hit = await this.redisState?.getString(redisKey);
        if (l2Hit) {
          this.setInL1(cacheKey, l2Hit);
          return { translatedText: l2Hit, model: this.model, latencyMs: Date.now() - started, sourceLang, targetLang };
        }
        const pending = this.inFlight.get(cacheKey);
        if (pending) {
          const deduped = await pending;
          return { translatedText: deduped, model: this.model, latencyMs: Date.now() - started, sourceLang, targetLang };
        }
      }

      const executeTranslation = async (): Promise<string> => {
        const buildInstruction = (toLanguage: string, fromLanguage: string, extra?: string) => [
          `Translate the entire user message into ${toLanguage}.`,
          fromLanguage === 'auto' ? 'Detect the source language silently.' : `The source language is ${fromLanguage}.`,
          `Return only the translation in ${toLanguage}. Translate every sentence and preserve names and numbers.`,
          ...(extra ? [extra] : []),
        ].join(' ');
        const system = buildInstruction(target, source);

        const generate = async (instruction: string, input = text): Promise<string> => {
          const { data } = await this.http.post('/api/generate', {
            model: this.model,
            system: instruction,
            prompt: input,
            stream: false,
            keep_alive: -1,
            options: { temperature: 0 },
          });
          this.lastInferenceAt = Date.now();
          return typeof data?.response === 'string' ? data.response.trim() : '';
        };

        const hasMultiWordInput = (text.match(/\p{L}+/gu)?.length ?? 0) >= 3;
        const targetScript = targetScriptPatterns[targetCode];
        const needsTargetScript = Boolean(targetScript && !targetScript.test(text) && hasMultiWordInput);
        const isUsable = (result: string) => {
          if (result.length === 0) return false;
          if (needsTargetScript && targetScript && !targetScript.test(result)) return false;
          if (
            hasMultiWordInput &&
            sourceCode !== targetCode &&
            result.toLowerCase() === trimmedText.toLowerCase() &&
            (!targetScript || !targetScript.test(result))
          ) {
            return false;
          }
          return true;
        };

        let translatedText = await generate(system);
        if (!isUsable(translatedText)) {
          translatedText = await generate(
            buildInstruction(target, source, 'Do not repeat the source text as your answer.'),
          );
        }
        if (!isUsable(translatedText) && targetCode !== 'en') {
          const englishPivot = await generate(buildInstruction('English', source));
          if (englishPivot.length > 0 && englishPivot.toLowerCase() !== trimmedText.toLowerCase()) {
            translatedText = await generate(buildInstruction(target, 'English'), englishPivot);
          }
        }
        if (!isUsable(translatedText)) {
          throw new Error('Translator did not return text in the requested language');
        }
        return translatedText.trim();
      };

      let finalTranslation: string;
      if (cacheable) {
        const promise = executeTranslation();
        this.inFlight.set(cacheKey, promise);
        try {
          finalTranslation = await promise;
        } finally {
          this.inFlight.delete(cacheKey);
        }
        this.setInL1(cacheKey, finalTranslation);
        await this.redisState?.setString(redisKey, finalTranslation, CACHE_TTL_SECONDS);
      } else {
        finalTranslation = await executeTranslation();
      }

      const latencyMs = Date.now() - started;
      return { translatedText: finalTranslation, model: this.model, latencyMs, sourceLang, targetLang };
    } catch (error: any) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      this.logger.error(`Translation failed: ${error?.message || error}`);
      throw new InternalServerErrorException('Translation failed');
    }
  }

  async health(): Promise<{ ok: boolean; model: string; ollama: any }> {
    try {
      const { data } = await this.http.get('/api/tags');
      return { ok: true, model: this.model, ollama: data };
    } catch (e) {
      return { ok: false, model: this.model, ollama: null };
    }
  }
}
