import { DataSource, DataSourceOptions } from 'typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import configuration from '../config/configuration'; // Adjust path if needed
import { User } from '../users/entities/user.entity';
import { DeletedUser } from '../users/entities/deleted-user.entity';
import { Friend } from '../friends/entities/friend.entity';
import { ChatRoom } from '../chatrooms/entities/chatroom.entity';
import { ChatParticipant } from '../chatrooms/entities/chat-participant.entity';
import { ChatMessage } from '../chatrooms/entities/chat-message.entity';
import { NotificationLog } from '../notifications/entities/notification.entity'; // Import the new entity
import { SubscriptionTransaction } from '../subscriptions/entities/subscription-transaction.entity';

// Load environment variables using ConfigModule logic (simplified for CLI)
// This assumes .env files are loaded correctly based on NODE_ENV when CLI runs
// You might need to explicitly load .env files here if NODE_ENV isn't set for CLI
ConfigModule.forRoot({
  isGlobal: true,
  envFilePath: [`.env.${process.env.NODE_ENV}`, '.env'],
  load: [configuration],
});

const configService = new ConfigService();

export const dataSourceOptions: DataSourceOptions = {
    type: configService.get('DATABASE_TYPE', 'mysql') as any,
    host: configService.get<string>('DATABASE_HOST', 'localhost'),
    port: parseInt(configService.get<string>('DATABASE_PORT', '3306'), 10),
    username: configService.get<string>('DATABASE_USERNAME'),
    password: configService.get<string>('DATABASE_PASSWORD'),
    database: configService.get<string>('DATABASE_NAME'),
    charset: 'utf8mb4',
    entities: [
        User,
        DeletedUser,
        Friend,
        ChatRoom,
        ChatParticipant,
        ChatMessage,
        NotificationLog, // Add the new entity here
        SubscriptionTransaction,
    ],
    migrations: [__dirname + '/migrations/*{.ts,.js}'], // Point to migrations directory
    synchronize: false, // Disable synchronize again
    logging: ['error', 'migration'], // Revert logging
    logger: 'advanced-console',
};

// Export a DataSource instance
const dataSource = new DataSource(dataSourceOptions);
export default dataSource;
