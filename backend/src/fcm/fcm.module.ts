import { Module, Global } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm'; // Import TypeOrmModule
import { FcmService } from './fcm.service';
import { ApnsVoipService } from './apns-voip.service';
import { NotificationLog } from '../notifications/entities/notification.entity'; // Import NotificationLog entity
import { User } from '../users/entities/user.entity';
import { UserSession } from '../auth/entities/user-session.entity';

@Global() // Make FcmService available globally without importing FcmModule everywhere
@Module({
  imports: [
    ConfigModule, // Ensure ConfigService is available
    TypeOrmModule.forFeature([NotificationLog, User, UserSession]), // Import repositories used by FcmService
  ],
  providers: [FcmService, ApnsVoipService],
  exports: [FcmService, ApnsVoipService],
})
export class FcmModule {}
