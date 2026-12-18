import { Module, forwardRef } from '@nestjs/common';
import { LivekitService } from './livekit.service';
import { LivekitController } from './livekit.controller';
import { CallTranslationService } from './call-translation.service';
import { LoggingModule } from '../logging/logging.module';
import { FcmModule } from '../fcm/fcm.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { UsersModule } from '../users/users.module';
import { ChatRoomsModule } from '../chatrooms/chatrooms.module';
import { FriendsModule } from '../friends/friends.module';
import { TranslatorModule } from '../translator/translator.module';

@Module({
  imports: [
    LoggingModule,
    FcmModule,
    NotificationsModule,
    TranslatorModule,
    forwardRef(() => UsersModule),
    forwardRef(() => ChatRoomsModule),
    forwardRef(() => FriendsModule),
  ],
  providers: [LivekitService, CallTranslationService],
  controllers: [LivekitController],
  exports: [LivekitService, CallTranslationService],
})
export class LivekitModule {}
