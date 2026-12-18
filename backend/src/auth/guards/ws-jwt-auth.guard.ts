import { CanActivate, ExecutionContext, Injectable, Logger, Optional } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { WsException } from '@nestjs/websockets';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Socket } from 'socket.io';
import { UsersService } from '../../users/users.service'; // Adjust path as needed
import { normalizeDeviceType } from '../device-type';
import { UserSession } from '../entities/user-session.entity';

@Injectable()
export class WsJwtAuthGuard implements CanActivate {
  private logger: Logger = new Logger(WsJwtAuthGuard.name);

  constructor(
    private jwtService: JwtService,
    private usersService: UsersService, // Inject UsersService to fetch user details
    @Optional()
    @InjectRepository(UserSession)
    private readonly userSessionRepository?: Repository<UserSession>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const client: Socket = context.switchToWs().getClient<Socket>();
    this.logger.log(`[WsJwtAuthGuard] Activating for client: ${client.id}`); // Log activation start
    const token = this.extractTokenFromHandshake(client);
    this.logger.log(`[WsJwtAuthGuard] Extracted token: ${token ? 'Token found' : 'No token found'}`); // Log token presence

    if (!token) {
      this.logger.warn(`[WsJwtAuthGuard] No token found in WebSocket handshake for client: ${client.id}`);
      throw new WsException('Unauthorized: No token provided.');
    }

    try {
      this.logger.log(`[WsJwtAuthGuard] Attempting to verify token for client: ${client.id}`); // Log verification attempt
      const payload = await this.jwtService.verifyAsync(token, {
        // Use the same secret as your HTTP JWT strategy
        secret: process.env.JWT_SECRET, // Make sure JWT_SECRET is in your .env
      });
      this.logger.log(`[WsJwtAuthGuard] Token verified successfully for client: ${client.id}. Payload sub: ${payload.sub}`); // Log successful verification

      // Fetch the user from the database based on the token payload (e.g., userId)
      this.logger.log(`[WsJwtAuthGuard] Attempting to find user with ID: ${payload.sub}`); // Log user lookup attempt
      const user = await this.usersService.findUserById(payload.sub); // Assuming 'sub' contains the user ID
      if (!user) {
         this.logger.warn(`[WsJwtAuthGuard] User not found for ID: ${payload.sub}. Client: ${client.id}`);
         throw new WsException('Unauthorized: User not found.');
      }
      if (payload.sid && payload.deviceType && this.userSessionRepository) {
        const deviceType = normalizeDeviceType(payload.deviceType);
        const session = await this.userSessionRepository.findOne({
          where: { userId: payload.sub, deviceType },
        });
        if (!session || session.sessionTokenId !== payload.sid) {
          client.emit('sessionRevoked', {
            reason: 'DUPLICATE_DEVICE_LOGIN',
            deviceType,
          });
          throw new WsException('SESSION_REPLACED');
        }
        client.data.deviceType = deviceType;
        client.data.sessionId = payload.sid;
      }
      this.logger.log(`[WsJwtAuthGuard] User found for ID: ${payload.sub}. User: ${user.name}. Client: ${client.id}`); // Log user found

      // Attach the user object to the socket for later use in handlers
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (client as any).user = user; // Assign user to the socket instance
      this.logger.log(`[WsJwtAuthGuard] User attached to socket for client: ${client.id}`); // Log user attachment

      this.logger.log(`[WsJwtAuthGuard] Guard returning true for client: ${client.id}`); // Log guard success
      return true; // Allow connection/message if token is valid and user exists
    } catch (err) {
      this.logger.error(`[WsJwtAuthGuard] WebSocket Authentication Error for client ${client.id}:`, err.message);
      this.logger.log(`[WsJwtAuthGuard] Guard returning false due to error for client: ${client.id}`); // Log guard failure
      // Re-throw the specific error type for better client feedback

      // Handle specific token expiration error
      if (err.message === 'jwt expired') {
        // Notify the client about token expiration
        client.emit('auth_error', {
          code: 'TOKEN_EXPIRED',
          message: 'token expired. need refrsh token.'
        });
        throw new WsException('TOKEN_EXPIRED');
      }

      if (err instanceof WsException) {
        throw err; // Re-throw if it's already a WsException (e.g., user not found)
      }
      // Throw a generic WsException for other errors (like JWT verification failure)
      throw new WsException('Unauthorized: Invalid token or authentication error.');
    }
    // This part is unreachable due to return/throw inside try/catch, but added for completeness in case of refactoring
    // this.logger.log(`[WsJwtAuthGuard] Guard finished processing (should not be reached normally) for client: ${client.id}`);
    // return false;
  }

  private extractTokenFromHandshake(client: Socket): string | undefined {
    const authHeader = client.handshake.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.substring(7); // Remove 'Bearer ' prefix
    }
    const authToken = client.handshake.auth?.token;
    if (typeof authToken === 'string' && authToken.trim().length > 0) {
      return authToken.startsWith('Bearer ') ? authToken.substring(7) : authToken;
    }
    return undefined;
  }
}
