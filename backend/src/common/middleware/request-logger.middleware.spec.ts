import { EventEmitter } from 'node:events';
import { RequestLoggerMiddleware } from './request-logger.middleware';

describe('RequestLoggerMiddleware', () => {
  const runRequest = (statusCode: number, url = '/test', method = 'GET') => {
    const loggingService = {
      error: jest.fn(),
      warn: jest.fn(),
      info: jest.fn(),
    };
    const middleware = new RequestLoggerMiddleware(loggingService as any);
    const req: any = {
      method,
      originalUrl: url,
      ip: '127.0.0.1',
      header: () => '',
      get: () => 'jest',
    };
    const res: any = new EventEmitter();
    res.statusCode = statusCode;

    middleware.use(req, res, () => {
      res.emit('finish');
    });
    return loggingService;
  };

  it('skips fast 2xx and scanner 404 responses', () => {
    const okLogger = runRequest(200, '/');
    expect(okLogger.info).not.toHaveBeenCalled();
    expect(okLogger.warn).not.toHaveBeenCalled();
    expect(okLogger.error).not.toHaveBeenCalled();

    const notFoundLogger = runRequest(404, '/wp-login.php');
    expect(notFoundLogger.info).not.toHaveBeenCalled();
    expect(notFoundLogger.warn).not.toHaveBeenCalled();
    expect(notFoundLogger.error).not.toHaveBeenCalled();
  });

  it('logs 4xx (except 404) as warn and 5xx as error', () => {
    const unauthLogger = runRequest(401, '/auth/login', 'POST');
    expect(unauthLogger.warn).toHaveBeenCalledTimes(1);
    expect(unauthLogger.error).not.toHaveBeenCalled();

    const errLogger = runRequest(500, '/translator/translate', 'POST');
    expect(errLogger.error).toHaveBeenCalledTimes(1);
    expect(errLogger.warn).not.toHaveBeenCalled();
  });
});
