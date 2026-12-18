import { HttpModule } from '@nestjs/axios';
import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChatRoom } from './entities/chatroom.entity';
import { ChatParticipant } from './entities/chat-participant.entity';
import { ChatMessage } from './entities/chat-message.entity';
import { ChatRoomsService } from './chatrooms.service';
import { ChatRoomsController } from './chatrooms.controller';
import { PracticeBotService } from './practice-bot.service';
import { UsersModule } from '../users/users.module';
import { LoggingModule } from '../logging/logging.module';
import { ChatGateway } from './chat.gateway'; // Import ChatGateway
import { AuthModule } from '../auth/auth.module'; // Import AuthModule
import { NotificationsModule } from '../notifications/notifications.module'; // <-- Import NotificationsModule
import { FriendsModule } from '../friends/friends.module'; // Import FriendsModule
import { UserSession } from '../auth/entities/user-session.entity';


@Module({
  imports: [
    TypeOrmModule.forFeature([ChatRoom, ChatParticipant, ChatMessage, UserSession]),
    forwardRef(() => UsersModule),
    LoggingModule,
    AuthModule, // Import AuthModule to use WsJwtAuthGuard provided by it
    HttpModule, // Add HttpModule here
    NotificationsModule,
    FriendsModule, // Import FriendsModule to use FriendsService
  ],
  controllers: [ChatRoomsController],
  providers: [ChatRoomsService, ChatGateway, PracticeBotService],
  exports: [ChatRoomsService, ChatGateway, PracticeBotService], // Export ChatGateway for real-time call signaling
})
export class ChatRoomsModule {}
