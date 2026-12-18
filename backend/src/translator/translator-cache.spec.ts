import axios from 'axios';
import { TranslatorService } from './translator.service';
import { RedisStateService } from '../common/services/redis-state.service';

describe('TranslatorService caching and single-flight deduplication', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('serves repeated identical translations from L1 cache without calling Ollama again', async () => {
    const post = jest.fn().mockResolvedValue({ data: { response: '안녕하세요' } });
    jest.spyOn(axios, 'create').mockReturnValue({ post, get: jest.fn() } as any);

    const service = new TranslatorService();
    const first = await service.translate('Hello there', 'ko', 'en');
    const second = await service.translate('Hello there', 'ko', 'en');

    expect(first.translatedText).toBe('안녕하세요');
    expect(second.translatedText).toBe('안녕하세요');
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('serves cached translations from L2 Redis when L1 is cold', async () => {
    const post = jest.fn();
    jest.spyOn(axios, 'create').mockReturnValue({ post, get: jest.fn() } as any);

    const redisState = {
      getString: jest.fn().mockResolvedValue('반갑습니다'),
      setString: jest.fn().mockResolvedValue(undefined),
    } as unknown as RedisStateService;

    const service = new TranslatorService(redisState);
    const first = await service.translate('Nice to meet you', 'ko', 'en');
    const second = await service.translate('Nice to meet you', 'ko', 'en');

    expect(first.translatedText).toBe('반갑습니다');
    expect(second.translatedText).toBe('반갑습니다');
    expect(post).not.toHaveBeenCalled();
    expect(redisState.getString).toHaveBeenCalledTimes(1);
  });

  it('deduplicates concurrent identical requests into one Ollama call', async () => {
    let resolvePost!: (val: any) => void;
    const post = jest.fn().mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePost = resolve;
        }),
    );
    jest.spyOn(axios, 'create').mockReturnValue({ post, get: jest.fn() } as any);

    const redisState = {
      getString: jest.fn().mockResolvedValue(null),
      setString: jest.fn().mockResolvedValue(undefined),
    } as unknown as RedisStateService;

    const service = new TranslatorService(redisState);
    const p1 = service.translate('Good morning everyone', 'ko', 'en');
    const p2 = service.translate('Good morning everyone', 'ko', 'en');
    const p3 = service.translate('Good morning everyone', 'ko', 'en');

    await new Promise((r) => setTimeout(r, 20));
    expect(post).toHaveBeenCalledTimes(1);

    resolvePost({ data: { response: '좋은 아침입니다 여러분' } });
    const [r1, r2, r3] = await Promise.all([p1, p2, p3]);

    expect(r1.translatedText).toBe('좋은 아침입니다 여러분');
    expect(r2.translatedText).toBe('좋은 아침입니다 여러분');
    expect(r3.translatedText).toBe('좋은 아침입니다 여러분');
    expect(redisState.setString).toHaveBeenCalledTimes(1);
  });

  it('sends lightweight 1-token warmup ping when idle and skips when recently active or lease held', async () => {
    const post = jest.fn().mockResolvedValue({ data: { response: '알' } });
    jest.spyOn(axios, 'create').mockReturnValue({ post, get: jest.fn() } as any);

    const setIfAbsent = jest
      .fn()
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    const redisState = {
      getString: jest.fn().mockResolvedValue(null),
      setString: jest.fn().mockResolvedValue(undefined),
      setIfAbsent,
    } as unknown as RedisStateService;

    const service = new TranslatorService(redisState);

    const warmed = await service.warmupIfIdle(false);
    expect(warmed).toBe(true);
    expect(post).toHaveBeenCalledWith(
      '/api/generate',
      expect.objectContaining({
        stream: false,
        keep_alive: -1,
        options: { num_predict: 1, temperature: 0 },
      }),
    );

    // Skips immediately because lastInferenceAt was just updated.
    expect(await service.warmupIfIdle(false)).toBe(false);
    expect(post).toHaveBeenCalledTimes(1);

    // Forced call still respects cluster-wide Redis lease when held by another worker.
    expect(await service.warmupIfIdle(true)).toBe(false);
    expect(setIfAbsent).toHaveBeenCalledTimes(2);
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('handles warmup errors gracefully without throwing', async () => {
    const post = jest.fn().mockRejectedValue(new Error('connect ETIMEDOUT'));
    jest.spyOn(axios, 'create').mockReturnValue({ post, get: jest.fn() } as any);

    const service = new TranslatorService();
    await expect(service.warmupIfIdle(true)).resolves.toBe(false);
    service.onModuleDestroy();
  });
});
