import {
  WebSocketGateway,
  SubscribeMessage,
  MessageBody,
  WebSocketServer,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
  WsException,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ChatRoomsService } from './chatrooms.service';
import { CreateChatMessageDto } from './dto/create-chat-message.dto'; // Add .ts extension explicitly
import { ChatMessage } from './entities/chat-message.entity';
import { UseGuards, Logger, Inject, Optional, OnModuleInit, OnModuleDestroy, forwardRef, ValidationPipe } from '@nestjs/common';
import { WsJwtAuthGuard } from '../auth/guards/ws-jwt-auth.guard'; // WebSocket JWT Guard
import { User } from '../users/entities/user.entity';
import { UserSession } from '../auth/entities/user-session.entity';
import { normalizeDeviceType } from '../auth/device-type';
import { SessionEventsService } from '../common/services/session-events.service';
import { Subscription } from 'rxjs';
import { ChatParticipant } from './entities/chat-participant.entity';
import { ChatRoom } from './entities/chatroom.entity'; // Import ChatRoom entity
import { JwtService } from '@nestjs/jwt'; // Import JwtService
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LoggingService } from '../logging/logging.service'; // Import LoggingService
import { UsersService } from '../users/users.service'; // Import UsersService
import { buildSocketCorsOptions } from '../common/security/cors-options';

// Define interface for Socket with user property
interface AuthenticatedSocket extends Socket {
  user: User;
}

@WebSocketGateway({
  cors: buildSocketCorsOptions(),
  // namespace: 'chat', // Optional: Define a namespace
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect, OnModuleInit, OnModuleDestroy {
  @WebSocketServer()
  server: Server;

  private logger: Logger = new Logger('ChatGateway');
  private connectedUsers = new Map<string, Set<string>>();
  private sessionSub?: Subscription;
  private userRevokedSub?: Subscription;

  constructor(
    @Inject(forwardRef(() => ChatRoomsService)) // Use forwardRef for ChatRoomsService
    private readonly chatRoomsService: ChatRoomsService,
    @InjectRepository(ChatParticipant)
    private chatParticipantRepository: Repository<ChatParticipant>,
    private readonly loggingService: LoggingService, // Inject LoggingService
    // Inject JwtService and UsersService for authentication in handleConnection
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService,
    @Optional()
    @InjectRepository(UserSession)
    private readonly userSessionRepository?: Repository<UserSession>,
    @Optional()
    private readonly sessionEventsService?: SessionEventsService,
  ) {}

  private readonly isVerboseWsLog =
    process.env.NODE_ENV !== 'production' || process.env.LOG_WS_VERBOSE === 'true';

  private logVerbose(message: string): void {
    if (this.isVerboseWsLog) {
      this.logger.log(message);
    }
  }

  onModuleInit() {
    this.sessionSub = this.sessionEventsService?.onSessionReplaced.subscribe(
      (event) => {
        void this.revokeDeviceSession(event.userId, event.deviceType, event.activeSessionId);
      },
    );
    this.userRevokedSub = this.sessionEventsService?.onUserSessionsRevoked.subscribe(
      (event) => {
        void this.revokeAllUserSessions(event.userId, event.reason, event.excludeSessionId);
      },
    );
  }

  onModuleDestroy() {
    this.sessionSub?.unsubscribe();
    this.userRevokedSub?.unsubscribe();
  }

  async revokeAllUserSessions(
    userId: string,
    reason = 'SESSION_REVOKED',
    excludeSessionId?: string,
  ): Promise<void> {
    if (!this.server?.in) return;
    try {
      const sockets = await this.server.in(userId).fetchSockets();
      for (const s of sockets) {
        if (excludeSessionId && s.data?.sessionId === excludeSessionId) {
          continue;
        }
        s.emit('sessionRevoked', { reason });
        s.disconnect(true);
      }
    } catch (error) {
      this.logger.warn(`Failed to revoke all sockets for ${userId}: ${error?.message}`);
    }
  }

  async revokeDeviceSession(
    userId: string,
    deviceType: string,
    activeSessionId: string,
  ): Promise<void> {
    if (!this.server?.in) return;
    try {
      const sockets = await this.server.in(userId).fetchSockets();
      for (const s of sockets) {
        if (s.data?.deviceType === deviceType && s.data?.sessionId !== activeSessionId) {
          s.emit('sessionRevoked', {
            reason: 'DUPLICATE_DEVICE_LOGIN',
            deviceType,
          });
          s.disconnect(true);
        }
      }
    } catch (error) {
      this.logger.warn(`Failed to revoke sockets for ${userId}/${deviceType}: ${error?.message}`);
    }
  }

  // Handle client connection
  async handleConnection(client: Socket, ...args: any[]) {
    this.logVerbose(`Client connected: ${client.id}`);
    if (this.isVerboseWsLog) {
      this.loggingService.info('Client connected', { clientId: client.id, transport: client.conn.transport.name }, 'ChatGateway');
    }
    // Authentication should happen before joining rooms, possibly via WsJwtAuthGuard or custom logic
    const userId = await this.authenticateSocket(client); // authenticateSocket now returns userId string or null

    if (userId) {
      this.logVerbose(`Client connected: ${client.id}, User ID: ${userId}`);
      let sockets = this.connectedUsers.get(userId);
      if (!sockets) {
        sockets = new Set<string>();
        this.connectedUsers.set(userId, sockets);
      }
      sockets.add(client.id);
      client.join(userId); // Join the user-specific room using userId
    } else {
      this.logger.warn(`Client connection rejected (unauthenticated): ${client.id}`);
      client.disconnect(true);
    }
  }

  // Handle client disconnection
  handleDisconnect(client: AuthenticatedSocket) { // Use AuthenticatedSocket if user info is needed
    const userId = client.user?.id || client.data?.userId; // Get user ID if available
    const clientId = client.id;
    if (this.isVerboseWsLog) {
      const roomsBeforeDisconnect = Array.from(client.rooms);
      this.logger.log(`[handleDisconnect] Client disconnecting: ${clientId}. User: ${userId || 'N/A'}. Rooms before disconnect: ${roomsBeforeDisconnect.join(', ')}`);
      this.loggingService.info('Client disconnecting', { clientId, userId: userId, roomsBeforeDisconnect }, 'ChatGateway');
    }

    let removedUserId: string | null = null;
    for (const [uid, sockets] of this.connectedUsers.entries()) {
      if (sockets.delete(client.id)) {
        if (sockets.size === 0) {
          this.connectedUsers.delete(uid);
        }
        removedUserId = uid;
        break;
      }
    }
    if (removedUserId) {
      this.logVerbose(`Client disconnected: ${client.id}, User ID: ${removedUserId}`);
    } else {
      this.logVerbose(`Client disconnected: ${client.id} (User ID not found in map)`);
    }

    // Socket.IO automatically removes the socket from all rooms upon disconnection.
    // We can log the state *after* the implicit leave for confirmation if needed,
    // but it requires accessing adapter state which might be complex or unnecessary.

    // Example of checking adapter state (might be useful for debugging complex adapter issues):
    // setTimeout(async () => {
    //   try {
    //     const adapterRooms = this.server.sockets.adapter.rooms;
    //     const stillInRooms = [];
    //     adapterRooms.forEach((sockets, room) => {
    //       if (sockets.has(clientId)) {
    //         stillInRooms.push(room);
    //       }
    //     });
    //     if (stillInRooms.length > 0) {
    //       this.logger.warn(`[handleDisconnect] Client ${clientId} still found in adapter rooms after disconnect: ${stillInRooms.join(', ')}`);
    //       this.loggingService.warn('Client found in adapter rooms post-disconnect', { clientId, userId, stillInRooms }, 'ChatGateway');
    //     } else {
    //       this.logger.log(`[handleDisconnect] Client ${clientId} successfully removed from all adapter rooms.`);
    //     }
    //   } catch (adapterError) {
    //     this.logger.error(`[handleDisconnect] Error checking adapter state for client ${clientId}: ${adapterError.message}`);
    //   }
    // }, 1000); // Check after a short delay
  }

  isUserConnected(userId: string): boolean {
    return (this.connectedUsers.get(userId)?.size ?? 0) > 0;
  }

  // Updated authenticateSocket to perform actual authentication and attach userId to socket.data
  private async authenticateSocket(client: Socket): Promise<string | null> { // Return userId string or null
    const token = client.handshake.auth?.token || client.handshake.headers?.authorization?.split(' ')[1];
    this.logVerbose(`[authenticateSocket] Attempting auth for client ${client.id}. Token found: ${!!token}`);

    if (!token) {
      this.logger.warn(`[authenticateSocket] No token found for client ${client.id}.`);
      return null;
    }

    try {
      const payload = await this.jwtService.verifyAsync(token, {
        secret: process.env.JWT_SECRET, // Ensure JWT_SECRET is accessible
      });
      this.logVerbose(`[authenticateSocket] Token verified for client ${client.id}. Payload sub: ${payload.sub}`);

      const user = await this.usersService.findUserById(payload.sub);
      if (!user) {
        this.logger.warn(`[authenticateSocket] User not found for ID: ${payload.sub}. Client: ${client.id}`);
        return null;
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
          return null;
        }
        client.data.deviceType = deviceType;
        client.data.sessionId = payload.sid;
      }
      this.logVerbose(`[authenticateSocket] User ${user.id} found for client ${client.id}. Attaching userId to socket.data.`);
      // Attach userId to the socket's data property
      client.data.userId = user.id;
      return user.id; // Return the userId string

    } catch (error) {
      this.logger.error(`[authenticateSocket] Authentication failed for client ${client.id}: ${error.message}`);
      // Handle specific errors like expired token if needed
      if (error.message === 'jwt expired') {
         client.emit('auth_error', { code: 'TOKEN_EXPIRED', message: 'token expired. need refrsh token.' });
      }
      return null;
    }
 }

  // Client joins a room
  @UseGuards(WsJwtAuthGuard) // Protect this event with JWT auth
  @SubscribeMessage('joinRoom')
  async handleJoinRoom(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { roomId: string } | string, // Expect an object with roomId property OR a string
  ): Promise<void> {
    let roomId: string; // Declare roomId variable
    if (typeof payload === 'string') {
      roomId = payload; // If payload is a string, assign it to roomId
    } else if (typeof payload === 'object' && payload !== null && typeof payload.roomId === 'string') {
      roomId = payload.roomId; // If payload is an object with roomId property, assign it to roomId
    } else {
      this.logger.error(`[handleJoinRoom] ERROR - Invalid roomId received in payload: ${JSON.stringify(payload)}. Client ID: ${client.id}`);
      client.emit('error', 'Invalid room ID format.');
      return;
    }
    this.logVerbose(`[handleJoinRoom] START - Received joinRoom event for room ${roomId} from client ${client.id}`);
    if (!client.user) {
      this.logger.error(`[handleJoinRoom] ERROR - client.user is undefined. AuthGuard might have failed or is misconfigured. Client ID: ${client.id}`);
      client.emit('error', 'Authentication failed.');
      return;
    }
    const userId = client.user.id;
    this.logVerbose(`[handleJoinRoom] User ID: ${userId} attempting to join room ${roomId}`);
    if (this.isVerboseWsLog) {
      this.loggingService.info('User attempting to join room', { userId, roomId, clientId: client.id }, 'ChatGateway');
    }

    // Verify if the user is actually a participant in the room
    let participant: ChatParticipant | null = null;
    try {
      participant = await this.chatParticipantRepository.findOne({
        where: { userId, roomId },
      });
      this.logVerbose(`[handleJoinRoom] Participant check result for user ${userId} in room ${roomId}: ${participant ? 'Found' : 'Not Found'}`);
    } catch (dbError) {
      this.logger.error(`[handleJoinRoom] DB Error checking participant for user ${userId} in room ${roomId}: ${dbError.message}`);
      client.emit('error', 'Database error checking room membership.');
      return;
    }
    if (!participant) {
      this.logger.warn(`[handleJoinRoom] User ${userId} is not a participant of room ${roomId}. Denying join.`);
      // Original logging call format
      this.loggingService.warn('User denied joining room (not participant)', { userId, roomId, clientId: client.id }, 'ChatGateway');
      // Optionally disconnect or send an error event
      client.emit('error', `You are not a member of room ${roomId}.`);
      // Or throw WsException: throw new WsException(`Not a member of room ${roomId}.`);
      return;
    }

    try {
      if (this.isVerboseWsLog) {
        const roomsBeforeJoin = Array.from(client.rooms);
        this.logger.log(`[handleJoinRoom] User ${userId} is a participant. Rooms before join attempt for ${roomId}: ${roomsBeforeJoin.join(', ')}. Attempting client.join(${roomId})...`);
      }
      client.join(roomId);
      if (this.isVerboseWsLog) {
        const currentRooms = Array.from(client.rooms);
        this.logger.log(`[handleJoinRoom] SUCCESS - User ${userId} successfully executed join for room ${roomId}. Socket rooms now: ${currentRooms.join(', ')}`);
        this.loggingService.info('User joined room', { userId, roomId, clientId: client.id, currentRooms }, 'ChatGateway');
      }
      // Optionally send a confirmation back to the client
      client.emit('joinedRoom', roomId);
      this.logVerbose(`[handleJoinRoom] Emitted joinedRoom confirmation to client ${client.id} for room ${roomId}`);
    } catch (error) {
      this.logger.error(`[handleJoinRoom] ERROR during client.join for room ${roomId}, user ${userId}: ${error.message}`);
      // Original logging call format
      this.loggingService.error('Error during client.join', { userId, roomId, clientId: client.id, error: error.message }, 'ChatGateway');
      client.emit('error', `Failed to join room ${roomId}.`);
    }
    this.logVerbose(`[handleJoinRoom] END - Finished processing joinRoom event for room ${roomId}, user ${userId}`);
    // --- End handleJoinRoom Logging ---
  }

  @UseGuards(WsJwtAuthGuard)
  @SubscribeMessage('leaveRoom')
  async handleLeaveRoom(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { roomId?: string } | string,
  ) {
    const roomId = typeof payload === 'string' ? payload : payload?.roomId;
    if (!roomId || typeof roomId !== 'string') {
      return;
    }
    try {
      await client.leave(roomId);
      this.logVerbose(`[handleLeaveRoom] Client ${client.id} (user ${client.user?.id}) left room ${roomId}`);
    } catch (error: any) {
      this.logger.error(`[handleLeaveRoom] ERROR leaving room ${roomId}: ${error?.message ?? error}`);
    }
  }

  emitToUser(userId: string, event: string, data: any) {
    this.server?.to(userId).emit(event, data);
    this.logVerbose(`Emitted event '${event}' to user '${userId}'`);
  }

  // Method to emit message to a specific room (used by ChatRoomsService)
  emitMessageToRoom(roomId: string, event: string, data: any) {
    this.server.to(roomId).emit(event, data);
    this.logVerbose(`Emitted event '${event}' to room '${roomId}'`);
  }

  // Method to join a socket to a specific chat room
  joinChatRoom(client: Socket, roomId: string) {
    client.join(roomId);
    this.logVerbose(`Socket ${client.id} joined room ${roomId}`);
  }

  // Client sends a message
  @UseGuards(WsJwtAuthGuard) // Protect this event
  @SubscribeMessage('sendMessage')
  // Apply ValidationPipe to validate incoming message payload against DTO
  async handleMessage( 
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody(new ValidationPipe()) payload: CreateChatMessageDto, // Use DTO and ValidationPipe
  ): Promise<void> { // Return type is void as we don't need to return the message from the gateway handler directly
    const { roomId, content } = payload;
    const sender = client.user;
    const messageLogContext = { senderId: sender.id, roomId, clientId: client.id, contentPreview: content.substring(0, 50) + (content.length > 50 ? '...' : '') };

    if (this.isVerboseWsLog) {
      this.logger.log(`[handleMessage] Received sendMessage event from ${sender.id} in room ${roomId}: ${content}`);
      this.loggingService.info('sendMessage event received via WebSocket', messageLogContext, 'ChatGateway');
    }

    try {
      // Delegate message creation, saving, and broadcasting to the service
      await this.chatRoomsService.sendTextMessage(roomId, sender, content, payload.replyToId, payload.mentions);

      if (this.isVerboseWsLog) {
        this.logger.log(`[handleMessage] Successfully delegated message sending to ChatRoomsService for room ${roomId}, sender ${sender.id}`);
        this.loggingService.info('Message processing delegated to service', messageLogContext, 'ChatGateway');
      }

      // Optionally, send an acknowledgement back to the sending client if needed
      // client.emit('messageSentAck', { roomId, content }); // Example acknowledgement

    } catch (error) {
      // Handle errors (e.g., ForbiddenException if not a participant, DB errors)
      this.logger.error(`[handleMessage] Error processing message from ${sender.id} in room ${roomId}: ${error.message}`);
      // Original logging call format
      this.loggingService.error('Error processing sendMessage event', { ...messageLogContext, error: error.message, stack: error.stack }, 'ChatGateway');

      // Send an error event back to the client
      client.emit('error', `Failed to send message: ${error.message}`);
      // Or throw a WsException if that's preferred for gateway errors
      // throw new WsException(`Failed to send message: ${error.message}`);
    }
  }

  @UseGuards(WsJwtAuthGuard)
  @SubscribeMessage('typing')
  async handleTyping(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { roomId?: string; isTyping?: boolean },
  ): Promise<void> {
    const roomId = payload?.roomId;
    if (typeof roomId !== 'string' || !/^[0-9a-f-]{36}$/i.test(roomId) || !client.user) return;
    const isMember = await this.chatParticipantRepository.existsBy({ userId: client.user.id, roomId });
    if (!isMember) return;
    client.to(roomId).emit('userTyping', {
      roomId,
      userId: client.user.id,
      nickname: client.user.nickname || client.user.name || '',
      isTyping: Boolean(payload?.isTyping),
    });
  }

  @UseGuards(WsJwtAuthGuard)
  @SubscribeMessage('markRead')
  async handleMarkRead(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { roomId?: string; upTo?: string },
  ): Promise<void> {
    const roomId = payload?.roomId;
    if (typeof roomId !== 'string' || !/^[0-9a-f-]{36}$/i.test(roomId) || !client.user) return;
    try {
      await this.chatRoomsService.markRoomRead(roomId, client.user.id, payload?.upTo);
    } catch (error) {
      this.logger.warn(`[handleMarkRead] Failed for room ${roomId}, user ${client.user.id}: ${error?.message}`);
    }
  }
}
