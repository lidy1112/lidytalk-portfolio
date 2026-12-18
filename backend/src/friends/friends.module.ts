import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FriendsController } from './friends.controller';
import { FriendsService } from './friends.service';
import { Friend } from './entities/friend.entity';
import { AuthModule } from '../auth/auth.module'; // Import AuthModule if needed for guards
import { UsersModule } from '../users/users.module'; // Import UsersModule
import { LoggingModule } from '../logging/logging.module'; // Import LoggingModule
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Friend]), // Make Friend repository available
    AuthModule, // Import AuthModule to ensure AuthGuard works
    forwardRef(() => UsersModule), // Use forwardRef to handle circular dependency
    LoggingModule, // Import LoggingModule to use LoggingService
    SubscriptionsModule,
  ],
  controllers: [FriendsController],
  providers: [FriendsService],
  exports: [FriendsService], // Export FriendsService if needed by other modules (e.g., UsersModule)
})
export class FriendsModule {}
