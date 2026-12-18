import { Global, Module } from '@nestjs/common';
import { I18nService } from './services/i18n.service';
import { SessionEventsService } from './services/session-events.service';
import { RedisStateService } from './services/redis-state.service';
import { RateLimitGuard } from './guards/rate-limit.guard';

@Global()
@Module({
  providers: [I18nService, SessionEventsService, RedisStateService, RateLimitGuard],
  exports: [I18nService, SessionEventsService, RedisStateService, RateLimitGuard],
})
export class CommonModule {}
