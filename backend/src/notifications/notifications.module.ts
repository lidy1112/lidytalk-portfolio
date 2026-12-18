import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm'; // Import TypeOrmModule
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';
import { NotificationLog } from './entities/notification.entity'; // Import the entity

@Module({
  imports: [TypeOrmModule.forFeature([NotificationLog])], // Import the entity repository
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService], // <-- Add this line
})
export class NotificationsModule {}
