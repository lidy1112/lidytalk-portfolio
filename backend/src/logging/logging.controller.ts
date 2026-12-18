import { Controller, Get, Headers, HttpException, HttpStatus, Query, Req } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { LoggingService } from './logging.service';
import { QueryLogsDto } from './dto/query-logs.dto';
import { isLoopbackOrPrivateRequest } from '../common/guards/rate-limit.guard';

@Controller('admin/logs')
export class LoggingController {
  constructor(
    private readonly loggingService: LoggingService,
    private readonly configService: ConfigService,
  ) {}

  @Get()
  async getLogs(
    @Req() req: Request,
    @Query() query: QueryLogsDto,
    @Headers('x-api-key') apiKey?: string,
  ) {
    const requiredKey = this.configService.get<string>('LOGS_API_KEY')?.trim();
    if (requiredKey) {
      if (apiKey !== requiredKey) {
        throw new HttpException('Unauthorized', HttpStatus.UNAUTHORIZED);
      }
    } else if (!isLoopbackOrPrivateRequest(req)) {
      throw new HttpException('Unauthorized', HttpStatus.UNAUTHORIZED);
    }

    const result = await this.loggingService.findLogs(query);
    // Return plain array for Grafana Infinity (JSON/URL mode)
    return result;
  }
}
