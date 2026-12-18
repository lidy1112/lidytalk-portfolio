import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoggingModule } from '../logging/logging.module';
import { User } from '../users/entities/user.entity';
import { DeletedUser } from '../users/entities/deleted-user.entity';
import { SubscriptionTransaction } from './entities/subscription-transaction.entity';
import { ReferralReward } from './entities/referral-reward.entity';
import { SubscriptionsController } from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, SubscriptionTransaction, ReferralReward, DeletedUser]),
    LoggingModule,
  ],
  controllers: [SubscriptionsController],
  providers: [SubscriptionsService],
  exports: [SubscriptionsService],
})
export class SubscriptionsModule {}
