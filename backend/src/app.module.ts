import { ChatSettingsModule } from './chat-settings/chat-settings.module';
import { SafetyModule } from './safety/safety.module';
import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common'; // Import NestModule, MiddlewareConsumer
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { MongooseModule } from '@nestjs/mongoose';
import { MailerModule } from '@nestjs-modules/mailer';
import { HandlebarsAdapter } from '@nestjs-modules/mailer/dist/adapters/handlebars.adapter';
import { MulterModule } from '@nestjs/platform-express';
import { existsSync } from 'node:fs';
import { join } from 'path';
import { AppController } from './app.controller';
// Removed AppService import
import { AuthModule } from './auth/auth.module';
import { LoggingModule } from './logging/logging.module';
import { User } from './users/entities/user.entity';
import { DeletedUser } from './users/entities/deleted-user.entity'; // Import DeletedUser
import { Friend } from './friends/entities/friend.entity';
import { UsersModule } from './users/users.module';
import { FriendsModule } from './friends/friends.module';
import { ChatRoomsModule } from './chatrooms/chatrooms.module';
import { ChatRoom } from './chatrooms/entities/chatroom.entity';
import { ChatParticipant } from './chatrooms/entities/chat-participant.entity';
import { ChatMessage } from './chatrooms/entities/chat-message.entity'; // Import ChatMessage entity
import { NotificationLog } from './notifications/entities/notification.entity'; // Import NotificationLog entity
import { UserSession } from './auth/entities/user-session.entity';
import { SubscriptionTransaction } from './subscriptions/entities/subscription-transaction.entity';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { RequestLoggerMiddleware } from './common/middleware/request-logger.middleware';
import { IpBlockMiddleware } from './common/middleware/ip-block.middleware';
import configuration from './config/configuration'; // Import the configuration factory
import { FcmModule } from './fcm/fcm.module'; // Import FcmModule
import { NotificationsModule } from './notifications/notifications.module';
import { I18nModule, AcceptLanguageResolver, QueryResolver, HeaderResolver } from 'nestjs-i18n';
import { CommonModule } from './common/common.module';
import { TranslatorModule } from './translator/translator.module';
import { LivekitModule } from './livekit/livekit.module';


@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Load environment-specific .env file first, then default .env
      envFilePath: [`.env.${process.env.NODE_ENV}`, '.env'],
      load: [configuration], // Load the custom configuration
    }),
    I18nModule.forRootAsync({
      useFactory: (configService: ConfigService) => {
        const distI18nPath = join(process.cwd(), 'dist', 'i18n');
        const srcI18nPath = join(process.cwd(), 'src', 'i18n');
        const i18nPath = existsSync(distI18nPath) ? distI18nPath : srcI18nPath;
        const isDev = configService.get<string>('NODE_ENV') === 'development';
        return {
          fallbackLanguage: 'en',
          loaderOptions: {
            path: i18nPath,
            watch: isDev,
          },
        };
      },
      resolvers: [
        { use: HeaderResolver, options: ['x-custom-lang'] },
        AcceptLanguageResolver,
        { use: QueryResolver, options: ['lang'] },
      ],
      inject: [ConfigService],
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService): TypeOrmModuleOptions => ({
        type: configService.get('DATABASE_TYPE', 'mysql') as any,
        host: configService.get<string>('DATABASE_HOST', 'localhost'),
        port: parseInt(configService.get<string>('DATABASE_PORT', '3306'), 10),
        username: configService.get<string>('DATABASE_USERNAME'),
        password: configService.get<string>('DATABASE_PASSWORD'),
        database: configService.get<string>('DATABASE_NAME'),
        charset: 'utf8mb4',
        entities: [User, DeletedUser, Friend, ChatRoom, ChatParticipant, ChatMessage, NotificationLog, UserSession, SubscriptionTransaction], // Add NotificationLog, UserSession, and SubscriptionTransaction entities
        synchronize: false, // Disable synchronize, manage schema with migrations
        logging: ['error'], // Log only errors, disable query logging
        logger: 'advanced-console', // Use advanced console logger for better formatting
        timezone: 'Z', // Force UTC timezone for database connection
        extra: {
          connectionLimit: parseInt(configService.get<string>('DATABASE_CONNECTION_LIMIT', '30'), 10),
          enableKeepAlive: true,
          keepAliveInitialDelay: 10000,
        },
      }),
      inject: [ConfigService],
    }),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        uri:
          configService.get<string>('MONGODB_URL', '') +
          configService.get<string>('MONGODB_NAME', ''),
      }),
      inject: [ConfigService],
    }),
    MailerModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        transport: {
          host: configService.get<string>('MAIL_SERVER', 'smtp.example.com'),
          port: parseInt(configService.get<string>('MAIL_PORT', '587'), 10),
          secure: configService.get<string>('MAIL_PORT') === '465',
          auth: {
            user: configService.get<string>('MAIL_USERNAME'),
            pass: configService.get<string>('MAIL_PASSWORD'),
          },
          tls: {
            rejectUnauthorized: false,
            checkServerIdentity: () => undefined,
          },
        } as any,
        defaults: {
          from: `"${configService.get<string>('MAIL_FROM_NAME', 'LidyTalk')}" <${configService.get<string>('MAIL_FROM', 'lidytalk@gmail.com')}>`,
        },
        template: {
          dir: join(process.cwd(), 'src', 'templates', 'email'), // Use process.cwd() for reliable path
          adapter: new HandlebarsAdapter(),
          options: {
            strict: true,
          },
        },
      }),
      inject: [ConfigService],
    }),
    MulterModule.register({
      fileFilter: (req, file, cb) => {
        if (!file.originalname.match(/\.(jpg|jpeg|png|gif)$/)) {
          return cb(new Error('Only image files are allowed!'), false);
        }
        cb(null, true);
      },
    }),
    AuthModule,
    SafetyModule,
    ChatSettingsModule,
    LoggingModule,
    UsersModule,
    FriendsModule,
    ChatRoomsModule,
    NotificationsModule, // Import NotificationsModule before FcmModule
    FcmModule,
    CommonModule,
    TranslatorModule,
    LivekitModule,
    SubscriptionsModule,
  ],
  controllers: [AppController],
  providers: [], // Removed AppService
})
// Implement NestModule to configure middleware
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Block malicious IPs at entry before logging and route handling
    consumer.apply(IpBlockMiddleware, RequestLoggerMiddleware).forRoutes('*');
  }
}
