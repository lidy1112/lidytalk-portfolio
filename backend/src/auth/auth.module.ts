import { Module, forwardRef } from '@nestjs/common'; // Import forwardRef
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { UsersModule } from '../users/users.module'; // Keep UsersModule import
import { LoggingModule } from '../logging/logging.module';
import { PassportModule } from '@nestjs/passport';
import { JwtModule, JwtSignOptions } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/entities/user.entity';
import { DeletedUser } from '../users/entities/deleted-user.entity'; // Import DeletedUser
import { UserSession } from './entities/user-session.entity';
import { JwtStrategy } from './strategies/jwt.strategy';
import { WsJwtAuthGuard } from './guards/ws-jwt-auth.guard'; // Import the WebSocket guard

import { CommonModule } from '../common/common.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, DeletedUser, UserSession]), // Add DeletedUser and UserSession here
    forwardRef(() => UsersModule), // Use forwardRef to handle circular dependency with UsersService in WsJwtAuthGuard
    LoggingModule,
    CommonModule, // Import CommonModule to use I18nService
    SubscriptionsModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: configService.get<JwtSignOptions['expiresIn']>('JWT_EXPIRATION_TIME', '3600s'),
        },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    WsJwtAuthGuard, // Add WsJwtAuthGuard to providers
  ],
  exports: [
    PassportModule,
    JwtModule,
    WsJwtAuthGuard, // Export WsJwtAuthGuard so it can be used in ChatGateway
  ],
})
export class AuthModule {}
