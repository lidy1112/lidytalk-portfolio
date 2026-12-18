import { Injectable, Optional, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { UsersService } from '../../users/users.service'; // Import UsersService
import { DeviceType, normalizeDeviceType } from '../device-type';
import { UserSession } from '../entities/user-session.entity';

// Define the shape of the JWT payload after validation
export interface JwtPayload {
  sub: string; // User ID (subject)
  email: string;
  sid?: string;
  deviceType?: DeviceType;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly configService: ConfigService,
    private readonly usersService: UsersService, // Inject UsersService
    @Optional()
    @InjectRepository(UserSession)
    private readonly userSessionRepository?: Repository<UserSession>,
  ) {
    const secret = configService.get<string>('JWT_SECRET');
    if (!secret) {
      // Throw an error during startup if the secret is missing
      throw new Error('JWT_SECRET environment variable is not set.');
    }
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret, // Use the validated secret
    });
  }

  // This method is called after the token is successfully verified (signature and expiration)
  // It receives the decoded payload as an argument
  async validate(payload: JwtPayload): Promise<Omit<User, 'password'>> { // Make async and return Promise
    // Fetch the full user object from DB based on payload.sub (user ID)
    const user = await this.usersService.findUserById(payload.sub);
    if (!user) {
      // If user associated with token doesn't exist (e.g., deleted account)
      throw new UnauthorizedException('User not found');
    }
    const deviceType = payload.deviceType ? normalizeDeviceType(payload.deviceType) : undefined;
    if (payload.sid && deviceType && this.userSessionRepository) {
      const session = await this.userSessionRepository.findOne({
        where: { userId: payload.sub, deviceType },
      });
      if (!session || session.sessionTokenId !== payload.sid) {
        throw new UnauthorizedException('SESSION_REPLACED');
      }
    }
    // Exclude password before returning
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password, ...result } = user; // Destructure to remove password
    return Object.assign(result, {
      currentDeviceType: deviceType,
      currentSessionId: payload.sid,
    });
  }
}
