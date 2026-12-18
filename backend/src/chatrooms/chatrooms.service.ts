import { Injectable, ConflictException, BadRequestException, Inject, forwardRef, ForbiddenException, NotFoundException, InternalServerErrorException, Optional } from '@nestjs/common'; // Import exceptions
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, Brackets, MoreThanOrEqual } from 'typeorm';
import { ChatRoom } from './entities/chatroom.entity';
import { ChatParticipant } from './entities/chat-participant.entity';
import { ChatMessage } from './entities/chat-message.entity';
import { CreateChatRoomDto } from './dto/create-chatroom.dto';
import { User } from '../users/entities/user.entity';
import { SimplifiedUserDto } from '../users/dto/simplified-user.dto'; // Import simplified DTO
import { MessagePayloadDto } from './dto/message-payload.dto'; // Import message payload DTO
import { UsersService } from '../users/users.service';
import { LoggingService } from '../logging/logging.service'; // Import LoggingService
import { ChatGateway } from './chat.gateway'; // Import ChatGateway
import { FcmService } from '../fcm/fcm.service';
import { NotificationsService } from '../notifications/notifications.service'; // Import NotificationsService
import { FriendsService } from '../friends/friends.service'; // Import FriendsService
import { InviteUsersDto } from './dto/invite-users.dto';
import { basename, extname, join } from 'path';
import { copyFile, mkdir, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { attachmentRoot } from '../chat-settings/attachment-storage';
import { PracticeBotService } from './practice-bot.service';
import {
  formatChatInvitePushNotification,
  formatChatMessagePushNotification,
} from '../common/i18n/push-notification-labels';

@Injectable()
export class ChatRoomsService {
  constructor(
    @InjectRepository(ChatRoom)
    private chatRoomRepository: Repository<ChatRoom>,
    @InjectRepository(ChatParticipant)
    private chatParticipantRepository: Repository<ChatParticipant>,
    @InjectRepository(ChatMessage) // Inject ChatMessageRepository
    private chatMessageRepository: Repository<ChatMessage>,
    private dataSource: DataSource,
    @Inject(forwardRef(() => UsersService))
    private usersService: UsersService,
    private readonly loggingService: LoggingService,
    // Inject ChatGateway using forwardRef to handle circular dependency
    @Inject(forwardRef(() => ChatGateway))
    private chatGateway: ChatGateway,
    private readonly fcmService: FcmService,
    private readonly notificationsService: NotificationsService, // Inject NotificationsService
    private readonly friendsService: FriendsService, // Inject FriendsService
    @Optional()
    @Inject(forwardRef(() => PracticeBotService))
    private readonly practiceBotService?: PracticeBotService,
  ) {}

  private readonly logSource = 'ChatRoomsService';

  // --- Private Helper for Core Message Creation & Broadcast ---
  private async _createAndBroadcastMessage(
    roomId: string,
    sender: User | null, // Allow null sender for system messages
    messageData: Partial<ChatMessage>,
    replyToId?: string,
  ): Promise<MessagePayloadDto> { // Return the simplified payload DTO
    const senderId = sender?.id;
    const logContext = { roomId, senderId: senderId ?? 'system', messageType: messageData.messageType };

    this.loggingService?.info('Entering _createAndBroadcastMessage', logContext, this.logSource);

    // Prepare simplified sender info (or null for system)
    const simplifiedSender: SimplifiedUserDto | null = sender
      ? {
          id: sender.id,
          userId: sender.userId ?? null,
          nickname: sender.nickname ?? null, // Convert undefined to null
          profileImageUrl: sender.profileImageUrl ?? null, // Convert undefined to null
          name: sender.name ?? null,
        }
      : null;

    // Skip participant check for system messages
    if (senderId) {
        const participant = await this.chatParticipantRepository.findOne({
          where: { userId: senderId, roomId },
        });
        if (!participant) {
          this.loggingService?.warn(`User ${senderId} is not a participant of room ${roomId}. Aborting message creation.`, logContext, this.logSource);
          throw new ForbiddenException(`You are not a member of room ${roomId}.`);
        }
        const members = await this.chatParticipantRepository.find({where:{roomId}});
        if (members.length === 2) {
          const other = members.find(p => p.userId !== senderId);
          if (other && (await this.friendsService.isUserBlocked(other.userId,senderId) || await this.friendsService.isUserBlocked(senderId,other.userId))) throw new ForbiddenException('This conversation is blocked');
        }
        this.loggingService?.debug('Participant verified', logContext, this.logSource);
    }

    let savedMessage: ChatMessage;
    try {
      savedMessage = await this.dataSource.transaction(async manager => {
        await manager.findOneOrFail(ChatRoom, {where: {id: roomId}, lock: {mode: 'pessimistic_write'}});
        const repo = manager.getRepository(ChatMessage);
        if (replyToId !== undefined) {
          if (typeof replyToId !== 'string' || !/^[0-9a-f-]{36}$/i.test(replyToId)) {
            throw new BadRequestException('Invalid reply target.');
          }
          const original = await repo.findOne({
            where: { roomId, id: replyToId }, relations: ['sender'],
          });
          if (!original || !original.senderId) throw new NotFoundException('Reply target unavailable.');
          messageData.reply = {
            id: original.id,
            senderName: original.sender?.nickname || original.sender?.name || '',
            text: Array.from(original.content || original.fileName || '').slice(0, 180).join(''),
          };
        }

        // 2. Create and Save the message
        const messageEntity = repo.create({
          ...messageData, // Spread the provided data (content, file info, etc.)
          roomId,
          senderId: senderId, // Assign senderId (will be null/undefined for system)
        });
        return repo.save(messageEntity);
      });
      this.loggingService?.info('Message saved to DB', { ...logContext, messageId: savedMessage.id }, this.logSource);
    } catch (dbError) {
      if (dbError instanceof BadRequestException || dbError instanceof NotFoundException) throw dbError;
      this.loggingService?.error('DB Error saving message', { ...logContext, error: dbError.message }, this.logSource);
      // Consider deleting uploaded file here too if applicable
      throw new InternalServerErrorException('Failed to save message.');
    }

    // 3. Prepare broadcast payload using DTO
    const messageToSend: MessagePayloadDto = {
      id: savedMessage.id,
      roomId: savedMessage.roomId,
      sender: simplifiedSender, // Use the simplified sender object (or null)
      messageType: savedMessage.messageType,
      content: savedMessage.content,
      reply: savedMessage.reply,
      filePath: savedMessage.filePath,
      fileName: savedMessage.fileName,
      fileSize: savedMessage.fileSize,
      mimeType: savedMessage.mimeType,
      metadata: savedMessage.metadata ?? null,
      createdAt: savedMessage.createdAt,
    };
    if (senderId && typeof this.dataSource?.query === 'function') {
      this.dataSource.query(
        "UPDATE chat_participants SET lastReadAt=GREATEST(COALESCE(lastReadAt,'1970-01-01'),?) WHERE roomId=? AND userId=?",
        [savedMessage.createdAt, roomId, senderId],
      ).catch(() => undefined);
    }
    this.loggingService?.debug('Broadcast payload prepared', { ...logContext, messageId: savedMessage.id, payload: messageToSend }, this.logSource);

    // --- Start: Send FCM Push Notifications to Offline Users ---
    // Check if FcmService is available, not system message, and sender exists
    if (savedMessage.messageType !== 'system' && simplifiedSender) {
      try {
        // Fetch all participants with user details (including fcmToken)
        const participants = await this.chatParticipantRepository.find({
          where: { roomId },
          relations: ['user'], // Ensure user relation is loaded
        });

        // Fetch connected sockets in the room (tracked per-session so other background devices still get FCM)
        this.loggingService?.debug(`[FCM Check] Fetching sockets for room ${roomId}...`, logContext, this.logSource);
        const socketsInRoom = await this.chatGateway.server.in(roomId).fetchSockets();
        const connectedUserIds = new Set<string>();
        const connectedSessionsByUser = new Map<string, Set<string>>();
        socketsInRoom.forEach(socket => {
          const userId = socket.data.userId;
          if (userId) {
            connectedUserIds.add(userId);
            const sessionKey = socket.data.sessionId
              ? String(socket.data.sessionId)
              : socket.data.deviceType
                ? `dev:${socket.data.deviceType}`
                : 'legacy';
            let set = connectedSessionsByUser.get(userId);
            if (!set) {
              set = new Set<string>();
              connectedSessionsByUser.set(userId, set);
            }
            set.add(sessionKey);
          } else {
            this.loggingService?.warn(`[FCM Check] Socket ${socket.id} in room ${roomId} has no userId in socket.data?`, { ...logContext, messageId: savedMessage.id }, this.logSource);
          }
        });
        this.loggingService?.info(`[FCM Check] Users connected to room ${roomId} via WebSocket (socket.data): [${Array.from(connectedUserIds).join(', ')}]`, { ...logContext, messageId: savedMessage.id }, this.logSource);

        const mutedRows = await this.dataSource.query('SELECT userId FROM chat_room_preferences WHERE roomId=? AND isMuted=1', [roomId]);
        const mutedUsers = new Set(mutedRows.map((p: {userId:string}) => p.userId));
        // Iterate through participants and send notifications to offline users or disconnected devices
        for (const participant of participants) {
          const user = participant.user;
          const recipientUserId = user?.id;

          if (!user || !recipientUserId || recipientUserId === senderId || user.userId === 'lidybot') {
            continue;
          }

          if (senderId && savedMessage.messageType !== 'system') {
            const isBlocked = await this.friendsService.isUserBlocked(recipientUserId, senderId);
            if (isBlocked) {
              this.loggingService?.info(`User ${recipientUserId} has blocked sender ${senderId}, skipping FCM notification`,
                { ...logContext, messageId: savedMessage.id, recipientUserId }, this.logSource);
              continue;
            }
          }

          const senderLabel = simplifiedSender.nickname || null;
          const mentionedIds = Array.isArray(savedMessage.metadata?.mentions)
            ? (savedMessage.metadata.mentions as string[])
            : [];
          const isMentioned = mentionedIds.includes(recipientUserId);
          const hidePreview = !!user.hideNotificationPreview;
          const formatForLocale = (targetLocale?: string | null) => {
            const formatted = formatChatMessagePushNotification(targetLocale ?? user.locale, {
              senderName: senderLabel,
              messageType: savedMessage.messageType,
              content: savedMessage.content,
              isMentioned,
              hidePreview,
            });
            return {
              title: formatted.title,
              body: formatted.body.substring(0, 150),
            };
          };

          const data: Record<string, string> = {
            roomId,
            messageId: savedMessage.id,
            messageType: savedMessage.messageType,
            senderId: simplifiedSender.id,
            ...(isMentioned ? { mentioned: 'true' } : {}),
            ...(hidePreview ? { previewHidden: 'true' } : {}),
          };

          const isMuted = mutedUsers.has(recipientUserId);
          const pushTargets = isMuted ? [] : await this.resolveRecipientPushTargets(user);
          const connectedSessions = connectedSessionsByUser.get(recipientUserId);
          const offlineTargets = pushTargets.filter((target) => {
            if (!connectedSessions || connectedSessions.size === 0) return true;
            if (target.sessionTokenId && connectedSessions.has(target.sessionTokenId)) {
              return false;
            }
            if (!target.sessionTokenId && connectedSessions.size > 0) {
              return false;
            }
            return true;
          });

          if (!isMuted && offlineTargets.length === 0 && pushTargets.length > 0) {
            this.loggingService?.debug(`[FCM Check] All devices of ${recipientUserId} are connected to room ${roomId}, skipping FCM.`, { ...logContext, messageId: savedMessage.id }, this.logSource);
            continue;
          }

          if (isMuted || offlineTargets.length === 0 || !this.fcmService) {
            if (!connectedSessions || connectedSessions.size === 0 || isMuted) {
              const fallbackLocalized = formatForLocale(user.locale);
              await this.notificationsService.createNotification(
                user.id,
                fallbackLocalized.title,
                fallbackLocalized.body,
                data,
              );
            }
            continue;
          }

          const badgeCount =
            (await this.notificationsService.countNotificationsForUser(user.id)).count + 1;
          for (const target of offlineTargets) {
            const localized = formatForLocale(target.locale ?? user.locale);
            this.fcmService.sendPushNotification(
              user.id,
              target.token,
              localized.title,
              localized.body,
              data,
              badgeCount,
            ).catch(fcmError => {
              this.loggingService?.error(`Failed to send FCM (with badge) to user ${recipientUserId} (token: ${target.token?.substring(0, 10)}...)`, { ...logContext, messageId: savedMessage.id, recipientUserId: recipientUserId, error: fcmError.message }, this.logSource);
            });
          }
        }
      } catch (error) {
        this.loggingService?.error('Error during FCM notification logic', { ...logContext, messageId: savedMessage.id, error: error.message, stack: error.stack }, this.logSource);
        // Continue with WebSocket broadcast even if FCM logic fails
      }
    } else if (savedMessage.messageType === 'system') {
        this.loggingService?.info('Skipping FCM push for system message.', { ...logContext, messageId: savedMessage.id }, this.logSource);
    } else {
        this.loggingService?.warn('FcmService not available, skipping push notifications.', { ...logContext, messageId: savedMessage.id }, this.logSource);
    }
    // --- End: Send FCM Push Notifications ---


    // 4. Broadcast via WebSocket Gateway
    this.loggingService?.debug('Checking ChatGateway instance before broadcast...', { ...logContext, messageId: savedMessage.id, isGatewayDefined: !!this.chatGateway, isServerDefined: !!this.chatGateway?.server }, this.logSource);

    if (!this.chatGateway || !this.chatGateway.server) {
      this.loggingService?.error('ChatGateway or its server instance is NOT available! Broadcast skipped.', logContext, this.logSource);
    } else {
      try {
        // Log all sockets known to this instance before fetching
        const allSocketsMap = this.chatGateway.server.sockets.sockets;
        const allSocketIds = Array.from(allSocketsMap.keys());
        this.loggingService?.info(`[DEBUG] All sockets known to this instance: ${allSocketIds.join(', ') || 'None'}`, { ...logContext, messageId: savedMessage.id }, this.logSource);
        allSocketsMap.forEach((socket, id) => {
          this.loggingService?.info(`[DEBUG] Socket ${id} rooms: ${Array.from(socket.rooms).join(', ')}`, { ...logContext, messageId: savedMessage.id }, this.logSource);
        });

        // Fetch sockets in the room across all instances using the adapter's API
        const socketsInRoom = await this.chatGateway.server.in(roomId).fetchSockets();
        const clientIdsInRoom = socketsInRoom.map(socket => socket.id);

        this.loggingService?.info(`Attempting broadcast via fetchSockets. Gateway/Server OK. Sockets found in room ${roomId}: ${clientIdsInRoom.join(', ') || 'None'}`, { ...logContext, messageId: savedMessage.id }, this.logSource);

        if (clientIdsInRoom.length > 0) {
          const blockedRecipients = new Set<string>();
          if (senderId && savedMessage.messageType !== 'system') {
            const uniqueRecipients = Array.from(
              new Set(
                socketsInRoom
                  .map(s => s.data.userId as string | undefined)
                  .filter((uid): uid is string => Boolean(uid && uid !== senderId)),
              ),
            );
            await Promise.all(
              uniqueRecipients.map(async recipientUserId => {
                if (await this.friendsService.isUserBlocked(recipientUserId, senderId)) {
                  blockedRecipients.add(recipientUserId);
                }
              }),
            );
          }

          if (blockedRecipients.size === 0) {
            this.loggingService?.info(`Attempting emit to room ${roomId} for event 'receiveMessage'`, { ...logContext, messageId: savedMessage.id }, this.logSource);
            this.chatGateway.server.to(roomId).emit('receiveMessage', messageToSend);
            this.loggingService?.info(`Successfully emitted to room ${roomId} for event 'receiveMessage'`, { ...logContext, messageId: savedMessage.id }, this.logSource);
          } else {
            const allowedSocketIds = socketsInRoom
              .filter(s => !s.data.userId || !blockedRecipients.has(s.data.userId))
              .map(s => s.id);
            if (allowedSocketIds.length > 0) {
              this.chatGateway.server.to(allowedSocketIds).emit('receiveMessage', messageToSend);
            }
            this.loggingService?.info(
              `Targeted emit skipped ${blockedRecipients.size} blocked recipient(s) in room ${roomId}`,
              { ...logContext, messageId: savedMessage.id },
              this.logSource,
            );
          }
        } else {
          this.loggingService?.debug(`No clients found in room ${roomId} via fetchSockets. Broadcast skipped.`, { ...logContext, messageId: savedMessage.id }, this.logSource);
        }

      } catch (fetchOrEmitError) {
         // Log the error *before* re-throwing or handling
         this.loggingService?.error('Error during fetchSockets or broadcast emit call', { ...logContext, messageId: savedMessage.id, error: fetchOrEmitError.message, stack: fetchOrEmitError.stack }, this.logSource);
      }
    }

    // 5. Update room's updatedAt timestamp (Run concurrently, don't wait unless critical)
    this.chatRoomRepository.update(roomId, { updatedAt: new Date() }).catch(updateError => {
        this.loggingService?.error('Error updating room timestamp', { roomId, error: updateError.message }, this.logSource);
    });

    this.loggingService?.info('Exiting _createAndBroadcastMessage successfully', { ...logContext, messageId: savedMessage.id }, this.logSource);
    const isPracticeBotEligible =
      savedMessage.messageType === 'text' ||
      (savedMessage.messageType === 'audio' && !savedMessage.metadata?.callRecording);
    if (sender && isPracticeBotEligible && this.practiceBotService) {
      void this.practiceBotService
        .handleIncomingMessage(
          roomId,
          sender,
          savedMessage.messageType,
          savedMessage.content,
          savedMessage.metadata,
        )
        .catch((botError: any) => {
          this.loggingService?.warn('PracticeBot reply skipped', { roomId, error: botError?.message }, this.logSource);
        });
    }
    return messageToSend; // Return the simplified payload DTO
  }

  emitTypingStatus(roomId: string, sender: User, isTyping: boolean): void {
    this.chatGateway?.server?.to(roomId).emit('userTyping', {
      roomId,
      userId: sender.id,
      nickname: sender.nickname || sender.name || '',
      isTyping,
    });
  }

  // --- Wrapper for System Messages ---
  // Note: This now returns the payload DTO, not the ChatMessage entity
  private async _createSystemMessage(
    roomId: string,
    content: string,
    metadata?: Record<string, any>,
  ): Promise<MessagePayloadDto> {
    const messageData: Partial<ChatMessage> = {
      content,
      messageType: 'system',
      ...(metadata ? { metadata } : {}),
    };
    return this._createAndBroadcastMessage(roomId, null, messageData);
  }


  async createChatRoom(createChatRoomDto: CreateChatRoomDto, creator: User): Promise<ChatRoom> {
    let { participantUserIds, name } = createChatRoomDto;
    this.loggingService?.info('[createChatRoom] Start', { creatorId: creator.id, receivedParticipantIds: participantUserIds, name }, this.logSource);

    // Ensure creator ID is included and list is unique
    const allParticipantIds = Array.from(new Set([creator.id, ...participantUserIds]));
    this.loggingService?.info('[createChatRoom] Calculated allParticipantIds (including creator)', { allParticipantIds }, this.logSource);

    if (!name) {
      const now = new Date();
      const year = now.getUTCFullYear();
      const month = String(now.getUTCMonth() + 1).padStart(2, '0');
      const day = String(now.getUTCDate()).padStart(2, '0');
      const hours = String(now.getUTCHours()).padStart(2, '0');
      const minutes = String(now.getUTCMinutes()).padStart(2, '0');
      name = `${year}${month}${day} ${hours}${minutes}`;
    }


    // Check for existing 1:1 chat room regardless of name
    if (allParticipantIds.length === 2) {
      const [user1Id, user2Id] = allParticipantIds;
      this.loggingService?.info('Checking for existing 1:1 chat room', { user1Id, user2Id }, this.logSource);
      const existingRoom = await this.chatRoomRepository.createQueryBuilder('room')
        .innerJoin('room.participants', 'p1', 'p1.userId = :user1Id', { user1Id })
        .innerJoin('room.participants', 'p2', 'p2.userId = :user2Id', { user2Id })
        .leftJoin('room.participants', 'p_count')
        .groupBy('room.id')
        .having('COUNT(p_count.id) = 2')
        // Removed .andWhere('room.name IS NULL') to find the room regardless of its name
        .getOne();
      if (existingRoom) {
        this.loggingService?.info('Found existing 1:1 chat room', { roomId: existingRoom.id, user1Id, user2Id }, this.logSource);
         const roomWithRelations = await this.chatRoomRepository.findOne({
             where: { id: existingRoom.id },
             relations: ['participants', 'participants.user']
         });
         if (!roomWithRelations) {
             throw new InternalServerErrorException('Failed to reload existing chat room.');
         }
         return roomWithRelations;
      } else {
         this.loggingService?.info('No existing 1:1 chat room found, proceeding to create.', { user1Id, user2Id }, this.logSource);
      }
    }

    // Validate participant IDs
    this.loggingService?.info('[createChatRoom] Validating participant IDs...', { allParticipantIds }, this.logSource);
    for (const userId of allParticipantIds) {
      try {
        await this.usersService.findUserById(userId);
        this.loggingService?.debug(`[createChatRoom] User ID ${userId} validated successfully.`, {}, this.logSource);
      } catch (error) {
        this.loggingService?.error('[createChatRoom] Validation failed for user ID', { creatorId: creator.id, invalidUserId: userId, error: error.message }, this.logSource);
        throw new BadRequestException(`User validation failed: User with ID ${userId} not found or error occurred.`);
      }
    }

    // Create room and participants in a transaction
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
      await queryRunner.startTransaction();
      this.loggingService?.info('[createChatRoom] Transaction started.', {}, this.logSource);
      let savedChatRoomId: string | null = null; // Store only the ID initially
      try {
        const newChatRoom = this.chatRoomRepository.create({ name });
        this.loggingService?.debug('[createChatRoom] Attempting to save ChatRoom entity...', { name }, this.logSource);
        const savedResult = await queryRunner.manager.save(ChatRoom, newChatRoom);
      // Check if save result has an ID
      if (!savedResult || !savedResult.id) {
          throw new InternalServerErrorException('Failed to save chat room entity or retrieve its ID.');
      }
      savedChatRoomId = savedResult.id; // Store the ID
      this.loggingService?.info('Chat room created', { roomId: savedChatRoomId, creatorId: creator.id }, this.logSource);

       this.loggingService?.debug('[createChatRoom] Preparing participant entities...', { roomId: savedChatRoomId, userIds: allParticipantIds }, this.logSource);
       const participantEntities = allParticipantIds.map(userId =>
         this.chatParticipantRepository.create({ userId, roomId: savedChatRoomId! }), // Use non-null assertion (!)
       );
       this.loggingService?.debug('[createChatRoom] Attempting to save ChatParticipant entities...', { count: participantEntities.length }, this.logSource);
       await queryRunner.manager.save(ChatParticipant, participantEntities);
      this.loggingService?.info('[createChatRoom] Chat participants saved successfully', { roomId: savedChatRoomId, userIds: allParticipantIds }, this.logSource);

      await queryRunner.commitTransaction();
      this.loggingService?.info('[createChatRoom] Transaction committed.', { roomId: savedChatRoomId }, this.logSource);

      // Re-fetch the created room with relations AFTER commit
      const roomWithRelations = await this.chatRoomRepository.findOne({
          where: { id: savedChatRoomId }, // Use savedChatRoomId safely here too
          relations: ['participants', 'participants.user']
      });
      if (!roomWithRelations) {
          this.loggingService?.error('Failed to fetch newly created chat room with relations', { roomId: savedChatRoomId }, this.logSource);
          throw new InternalServerErrorException('Failed to fetch newly created chat room.');
      }
      this.loggingService?.info('[createChatRoom] Successfully created room and participants.', { roomId: savedChatRoomId }, this.logSource);
      return roomWithRelations;

    } catch (error) {
      this.loggingService?.error('[createChatRoom] Error during transaction', { creatorId: creator.id, error: error.message, stack: error.stack }, this.logSource);
      await queryRunner.rollbackTransaction();
      this.loggingService?.warn('[createChatRoom] Transaction rolled back.', { creatorId: creator.id }, this.logSource);
      // Check if it's the specific error we added or another one
      if (error instanceof InternalServerErrorException && error.message.includes('Failed to save chat room entity')) {
          throw error;
      }
      throw new InternalServerErrorException('Failed to create chat room.');
    } finally {
      await queryRunner.release();
    }
  }

  // --- Invite Users to Chat Room ---
  async inviteUsersToRoom(roomId: string, inviteUsersDto: InviteUsersDto, inviter: User): Promise<void> {
    const { userIds: userIdsToInvite } = inviteUsersDto;
    const inviterId = inviter.id;
    const inviterName = inviter.nickname || inviter.name || 'Someone'; // Use inviter's name for system message
    this.loggingService?.info('User attempting to invite others to chat room', { inviterId, roomId, userIdsToInvite }, this.logSource);

    // 1. Verify the inviter is a participant
    const inviterParticipant = await this.chatParticipantRepository.findOne({
      where: { userId: inviterId, roomId },
    });
    if (!inviterParticipant) {
      this.loggingService?.warn('Non-participant attempted to invite users', { inviterId, roomId }, this.logSource);
      throw new ForbiddenException(`You are not a member of room ${roomId}.`);
    }

    // 2. Get current participants to check for duplicates
    const currentParticipants = await this.chatParticipantRepository.find({
      where: { roomId },
      select: ['userId'],
    });
    const currentParticipantIds = new Set(currentParticipants.map(p => p.userId));

    // 3. Validate and filter the list of users to invite
    const validUsersToInvite: User[] = [];
    const invitedUserNames: string[] = []; // For the system message
    const errors: string[] = [];

    for (const userId of userIdsToInvite) {
      if (currentParticipantIds.has(userId)) {
        this.loggingService?.info(`User ${userId} is already a participant in room ${roomId}. Skipping invitation.`, { inviterId, roomId, userId }, this.logSource);
        continue; // Skip if already a participant
      }
      try {
        const user = await this.usersService.findUserById(userId); // Fetch user details
        if (user) {
          validUsersToInvite.push(user);
          invitedUserNames.push(user.nickname || user.name || `User ${user.id.substring(0, 4)}`); // Add name/nickname for message
        } else {
           // Should not happen if findUserById throws NotFoundException
           errors.push(`User with ID ${userId} not found.`);
        }
      } catch (error) {
        if (error instanceof NotFoundException) {
          this.loggingService?.warn('Attempted to invite non-existent user', { inviterId, roomId, invalidUserId: userId }, this.logSource);
          errors.push(`User with ID ${userId} not found.`);
        } else {
          this.loggingService?.error('Unexpected error fetching user during invite', { inviterId, roomId, userId, error: error.message }, this.logSource);
          errors.push(`Error processing user ID ${userId}.`);
        }
      }
    }

    // If there are errors finding users, throw a BadRequestException
    if (errors.length > 0) {
      throw new BadRequestException(`Could not process invitations: ${errors.join(', ')}`);
    }

    // If no valid new users to invite after filtering, return early
    if (validUsersToInvite.length === 0) {
      this.loggingService?.info('No valid new users to invite after filtering.', { inviterId, roomId }, this.logSource);
      // Consider returning a specific message or status? For now, just return void.
      return;
    }

    // 4. Add new participants in a transaction
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const newParticipantEntities = validUsersToInvite.map(user =>
        this.chatParticipantRepository.create({ userId: user.id, roomId }),
      );
      await queryRunner.manager.save(ChatParticipant, newParticipantEntities);
      this.loggingService?.info('New participants added to chat room', { inviterId, roomId, addedUserIds: validUsersToInvite.map(u => u.id) }, this.logSource);

      await queryRunner.commitTransaction();

      // 5. Send system message (outside transaction)
      const invitedNamesString = invitedUserNames.join(', ');
      const inviteMessage = `${inviterName} invited ${invitedNamesString} to the chat.`;
      try {
        this._createSystemMessage(roomId, inviteMessage, {
          systemEvent: 'invite',
          actorName: inviterName,
          targets: invitedUserNames,
        });
      } catch (systemMessageError) {
        this.loggingService?.error('Failed to initiate system message sending after invite', { inviterId, roomId, error: systemMessageError.message }, this.logSource);
      }

      // --- Start: Send FCM Push Notifications to Invited Users ---
      let roomName: string | null = null;
      try {
          const room = await this.chatRoomRepository.findOne({ where: { id: roomId } });
          if (room && room.name) {
              roomName = room.name;
          } else if (room) {
              this.loggingService?.debug(`Room ${roomId} has no name, using default for FCM.`, { inviterId, roomId }, this.logSource);
          } else {
              this.loggingService?.warn(`Could not find room ${roomId} to get name for FCM notification.`, { inviterId, roomId }, this.logSource);
          }
      } catch (roomFetchError) {
          this.loggingService?.error(`Error fetching room name for FCM notification`, { inviterId, roomId, error: roomFetchError.message }, this.logSource);
      }

      this.loggingService?.info(`Attempting to send FCM notifications to ${validUsersToInvite.length} newly invited users.`, { inviterId, roomId }, this.logSource);
      for (const invitedUser of validUsersToInvite) {
          const inviteTargets = await this.resolveRecipientPushTargets(invitedUser);
          if (inviteTargets.length > 0) {
               const data = { // Data payload for client app handling (badge removed)
                   roomId: roomId,
                   type: 'chat_invite',
               };
               // Calculate badge count before sending
               let badgeCount = 1; // Default to 1 if count fails
               try {
                   const countResult = await this.notificationsService.countNotificationsForUser(invitedUser.id);
                   badgeCount = countResult.count + 1; // Increment current count
                   this.loggingService?.debug(`Calculated badge count ${badgeCount} for user ${invitedUser.id}`, { inviterId, roomId, recipientId: invitedUser.id }, this.logSource);
               } catch (countError) {
                   this.loggingService?.error(`Failed to count notifications for user ${invitedUser.id} before sending invite FCM. Defaulting badge to 1.`, { inviterId, roomId, recipientId: invitedUser.id, error: countError.message }, this.logSource);
               }

               this.loggingService?.info(`Sending FCM invite notification to user ${invitedUser.id} with badge count ${badgeCount}`, { inviterId, roomId, recipientId: invitedUser.id, data }, this.logSource);
               // Send asynchronously to all active device tokens, passing the calculated badge count
               for (const target of inviteTargets) {
                 const { title, body } = formatChatInvitePushNotification(
                   target.locale ?? invitedUser.locale,
                   { inviterName, roomName },
                 );
                 this.fcmService.sendPushNotification(
                     invitedUser.id,
                     target.token,
                     title,
                     body,
                     data,
                     badgeCount,
                 )
                     .then(() => {
                         this.loggingService?.info(`Successfully initiated FCM invite notification to user ${invitedUser.id}`, { inviterId, roomId, recipientId: invitedUser.id }, this.logSource);
                    })
                    .catch(fcmError => {
                        this.loggingService?.error(`Failed to send FCM invite notification to user ${invitedUser.id}`, { inviterId, roomId, recipientId: invitedUser.id, error: fcmError.message }, this.logSource);
                    });
               }
          } else {
              this.loggingService?.warn(`User ${invitedUser.id} has no FCM token. Skipping invite notification.`, { inviterId, roomId, recipientId: invitedUser.id }, this.logSource);
          }
      }
      // --- End: Send FCM Push Notifications to Invited Users ---


      // 6. Optionally, notify invited users via WebSocket (if they are connected)
      // This requires mapping user IDs to socket IDs if available
      // Example:
      // validUsersToInvite.forEach(user => {
      //   const socketId = this.chatGateway.findSocketIdByUserId(user.id);
      //   if (socketId) {
      //     this.chatGateway.server.to(socketId).emit('invitedToRoom', { roomId, roomName: 'Room Name', inviterName });
      //   }
      // });
      this.loggingService?.info('Successfully invited users and initiated notifications', { inviterId, roomId, invitedCount: validUsersToInvite.length }, this.logSource); // Updated log message

    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.loggingService?.error('Error during inviteUsersToRoom transaction', { inviterId, roomId, error: error.message }, this.logSource);
      throw new InternalServerErrorException('Failed to invite users to chat room.');
    } finally {
      await queryRunner.release();
    }
  }

  private async resolveRecipientPushTargets(
    user: User,
  ): Promise<Array<{ token: string; locale: string | null; sessionTokenId: string | null }>> {
    if (this.usersService?.getActivePushTargetsWithSessions) {
      const { fcmTargets } = await this.usersService.getActivePushTargetsWithSessions(
        user.id,
        user.fcmToken,
        user.locale,
      );
      return fcmTargets.map((t) => ({
        token: t.token,
        locale: t.locale ?? user.locale ?? null,
        sessionTokenId: t.sessionTokenId ?? null,
      }));
    }
    if (this.usersService?.getActivePushTargets) {
      const { fcmTargets } = await this.usersService.getActivePushTargets(
        user.id,
        user.fcmToken,
        user.locale,
      );
      return fcmTargets.map((t) => ({
        token: t.token,
        locale: t.locale ?? user.locale ?? null,
        sessionTokenId: null,
      }));
    }
    if (this.usersService?.getActiveFcmTokens) {
      const tokens = await this.usersService.getActiveFcmTokens(user.id, user.fcmToken);
      return tokens.map((token) => ({ token, locale: user.locale ?? null, sessionTokenId: null }));
    }
    return user.fcmToken ? [{ token: user.fcmToken, locale: user.locale ?? null, sessionTokenId: null }] : [];
  }

  async getChatRoomsForUser(userId: string, updatedSince?: string): Promise<ChatRoom[]> {
    this.loggingService?.info('Fetching chat rooms for user', { userId, updatedSince }, this.logSource);
    const participantEntries = await this.chatParticipantRepository.find({
      where: { userId: userId },
      select: ['roomId'],
    });

    if (participantEntries.length === 0) {
        this.loggingService?.info('User is not participating in any rooms', { userId }, this.logSource);
        return [];
    }
    const roomIds = participantEntries.map(p => p.roomId);

    // 1. Get rooms with participants
    const query = this.chatRoomRepository.createQueryBuilder('room')
      .withDeleted() // Move withDeleted here for consistency
      .leftJoinAndSelect('room.participants', 'participant')
      .leftJoinAndSelect('participant.user', 'user') // Select user data for participants
      .where('room.id IN (:...roomIds)', { roomIds });

    if (updatedSince) {
      // Use the string directly for comparison to avoid Date object precision issues in MySQL
      this.loggingService?.debug(`[getChatRoomsForUser] Filtering with updatedSince: ${updatedSince}`, {}, this.logSource);
      query.andWhere(new Brackets(qb => {
        qb.where('room.updatedAt > :updatedSince', { updatedSince })
          .orWhere('room.deletedAt > :updatedSince', { updatedSince });
      }));
    } else {
        // If no updatedSince, we only want non-deleted rooms (default behavior without withDeleted)
        // Since we added withDeleted() at the top, we must filter manually here if not requested
        query.andWhere('room.deletedAt IS NULL');
    }

    // Capture the generated SQL and parameters for debugging
    const [sql, parameters] = query.getQueryAndParameters();
    this.loggingService?.debug(`[getChatRoomsForUser] Executing SQL: ${sql}`, { parameters }, this.logSource);

    const chatRooms = await query.orderBy('room.updatedAt', 'DESC').getMany();

    if (updatedSince) {
      this.loggingService?.debug(`[getChatRoomsForUser] Found ${chatRooms.length} rooms updated since ${updatedSince}`, {
        roomIds: chatRooms.map(r => r.id),
        updateAts: chatRooms.map(r => r.updatedAt),
      }, this.logSource);
    }

    if (chatRooms.length === 0) {
      this.loggingService?.info('No chat rooms found for user after filtering', { userId, updatedSince }, this.logSource);
      return [];
    }

    const filteredRoomIds = chatRooms.map(r => r.id);

    // 2. Get the latest message for each of these rooms efficiently
    // Define the expected structure of raw message data from the query
    type RawMessageData = ChatMessage & { senderId: string; roomId: string };
    let latestMessagesRaw: RawMessageData[] = [];
    if (filteredRoomIds.length > 0) {
        try {
            latestMessagesRaw = await this.chatMessageRepository.query(`
                SELECT * FROM (
                  SELECT
                    msg.*,
                    ROW_NUMBER() OVER(PARTITION BY msg.roomId ORDER BY msg.createdAt DESC) as rn
                  FROM chat_messages msg
                  WHERE msg.roomId IN (?) AND msg.deletedAt IS NULL
                ) ranked_messages
                WHERE rn = 1
            `, [filteredRoomIds]); // Use filteredRoomIds instead of all roomIds
        } catch (error) {
             this.loggingService?.error('Error fetching latest messages with raw query', { userId, error: error.message }, this.logSource);
             // Proceed without latest messages if query fails
        }
    }


    // 3. Create a map of roomId -> latestMessage
    const latestMessagesMap = new Map<string, ChatMessage>();
    const senderIds = new Set<string>(latestMessagesRaw.map(msg => msg.senderId).filter(id => !!id)); // Get unique sender IDs
    let sendersMap = new Map<string, Partial<User>>();

    // Fetch sender details in bulk if needed
    if (senderIds.size > 0) {
        try {
            const senders = await this.usersService.findUsersByIds(Array.from(senderIds));
            sendersMap = new Map(senders.map(s => [s.id, { id: s.id, nickname: s.nickname, name: s.name, profileImageUrl: s.profileImageUrl }]));
        } catch (error) {
            this.loggingService?.warn('Could not fetch sender details for latest messages', { error: error.message }, this.logSource);
        }
    }

    for (const msgData of latestMessagesRaw) {
        const senderInfo = sendersMap.get(msgData.senderId) || null; // Get sender info from map
        // Create a ChatMessage entity instance from the raw data
        const message = this.chatMessageRepository.create({
            ...msgData, // Spread raw data
            // Assign senderInfo if it's not null, otherwise assign undefined
            sender: senderInfo !== null ? senderInfo : undefined
        });

        // Ensure roomId exists before setting it in the map
        if (msgData.roomId) {
             latestMessagesMap.set(msgData.roomId, message);
        } else {
             this.loggingService?.warn('Message data missing roomId, cannot map latest message', { messageId: msgData.id }, this.logSource);
        }
    }

    const preferences = await this.dataSource.query('SELECT roomId,isMuted,isPinned,pinnedAt FROM chat_room_preferences WHERE userId=?', [userId]);
    const preferencesByRoom = new Map(preferences.map(p => [p.roomId,p]));
    // 4. Map latest messages back to the chatRooms array
    chatRooms.forEach(room => {
      const pref = preferencesByRoom.get(room.id) as any;
      Object.assign(room,{isMuted:!!pref?.isMuted,isPinned:!!pref?.isPinned,pinnedAt:pref?.pinnedAt??null});
      room.latestMessage = latestMessagesMap.get(room.id); // Assign from map, will be undefined if no message
      // Clean up sensitive participant user data and ensure only needed fields are returned
      room.participants.forEach(p => {
        if (p.user) {
          // Create a new plain object with only the necessary safe fields
          const safeUser = {
              id: p.user.id,
              userId: p.user.userId,
              nickname: p.user.nickname,
              name: p.user.name,
              profileImageUrl: p.user.profileImageUrl,
              statusMessage: p.user.statusMessage
              // Add other safe fields here if needed by the client
          };
          // Replace the original user object with the safe one
          // Cast 'p' to 'any' to allow modification of the potentially readonly 'user' property
          (p as any).user = safeUser;
        }
      });
      // Remove the full messages array if it was unintentionally loaded
      if (room.messages) {
           delete room.messages;
      }
    });

    this.loggingService?.info('Successfully fetched chat rooms with latest message for user', { userId, count: chatRooms.length }, this.logSource);
    return chatRooms;
  }

  // --- Send Text Message (Called by HTTP Controller or Gateway) ---
  async sendTextMessage(roomId: string, sender: User, content: string, replyToId?: string, mentions?: string[]): Promise<MessagePayloadDto> { // Return Payload DTO
    this.loggingService?.info('Attempting to send text message', { roomId, senderId: sender.id }, this.logSource);
    let validMentions: string[] | undefined;
    if (Array.isArray(mentions) && mentions.length > 0) {
      const unique = Array.from(new Set(mentions.filter(id => typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id))));
      if (unique.length > 0) {
        const members = await this.chatParticipantRepository.find({ where: { roomId }, select: ['userId'] });
        const memberSet = new Set(members.map(m => m.userId));
        const filtered = unique.filter(id => memberSet.has(id));
        if (filtered.length > 0) validMentions = filtered;
      }
    }
    const messageData: Partial<ChatMessage> = {
      content: content,
      messageType: 'text',
      ...(validMentions ? { metadata: { mentions: validMentions } } : {}),
    };
    // Delegate to the core private method
    return this._createAndBroadcastMessage(roomId, sender, messageData, replyToId);
  }

  async requireMember(roomId: string, userId: string) {
    if (!await this.chatParticipantRepository.existsBy({ roomId, userId })) throw new ForbiddenException();
  }

  async roomReactions(roomId: string, userId: string) {
    await this.requireMember(roomId, userId);
    const messages = await this.chatMessageRepository.createQueryBuilder('m')
      .select(['m.id', 'm.reactions']).where('m.roomId = :roomId', { roomId })
      .andWhere('m.reactions IS NOT NULL').getMany();
    return Object.fromEntries(messages.map(message => {
      const counts: Record<string, number> = {};
      for (const emoji of Object.values(message.reactions ?? {})) counts[emoji] = (counts[emoji] ?? 0) + 1;
      return [message.id, { counts, mine: message.reactions?.[userId] }];
    }));
  }

  async setReaction(roomId: string, id: string, userId: string, emoji: string | null) {
    if (emoji !== null && !['👍', '❤️', '😂'].includes(emoji)) throw new BadRequestException();
    await this.dataSource.transaction(async manager => {
      if (!await manager.existsBy(ChatParticipant, { roomId, userId })) throw new ForbiddenException();
      const message = await manager.findOne(ChatMessage, {
        where: { id, roomId }, select: { id: true, senderId: true, reactions: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (!message?.senderId) throw new NotFoundException();
      const reactions = { ...message.reactions };
      if (emoji === null) delete reactions[userId];
      else reactions[userId] = emoji;
      await manager.update(ChatMessage, id, { reactions: Object.keys(reactions).length ? reactions : null });
    });
    this.chatGateway.server.to(roomId).emit('reactionsChanged', { roomId });
  }

  async deletedMessagesSince(roomId: string, since: Date) {
    const rows = await this.chatMessageRepository.find({
      where: { roomId, deletedAt: MoreThanOrEqual(since) }, withDeleted: true, select: {id: true},
    });
    return rows.map(row => row.id);
  }

  async deleteLastMessage(roomId: string, messageId: string, userId: string) {
    let clearedPin = false;
    await this.dataSource.transaction(async manager => {
      const room = await manager.findOneOrFail(ChatRoom, {where: {id: roomId}, lock: {mode: 'pessimistic_write'}});
      if (!await manager.existsBy(ChatParticipant, {roomId, userId})) throw new ForbiddenException();
      const latest = await manager.findOne(ChatMessage, {where: {roomId}, order: {createdAt: 'DESC', id: 'DESC'}});
      if (!latest || latest.id !== messageId) throw new ConflictException('Message is no longer the latest.');
      if (latest.senderId !== userId) throw new ForbiddenException();
      await manager.softDelete(ChatMessage, {roomId, id: messageId});
      if (room?.pinnedMessageId === messageId) {
        clearedPin = true;
        await manager.update(ChatRoom, {id: roomId}, {pinnedMessageId: null, pinnedBy: null, pinnedAt: null});
      }
      await manager.query("DELETE FROM notification_logs WHERE JSON_UNQUOTE(JSON_EXTRACT(data,'$.messageId'))=?", [messageId]);
    });
    this.chatGateway.server.to(roomId).emit('messageDeleted', {roomId, messageId});
    if (clearedPin) {
      this.chatGateway.server.to(roomId).emit('roomPinChanged', {roomId, pinnedMessage: null});
    }
  }

  // --- Get Messages for a Room ---
  // Updated signature to accept 'since' (Date) instead of 'before' (string)
  async getMessagesForRoom(roomId: string, userId: string, limit: number = 50, since?: Date): Promise<ChatMessage[]> {
    this.loggingService?.info('Fetching messages for room', { roomId, userId, limit, since: since?.toISOString() }, this.logSource); // Log since as ISO string

    // 1. Verify user is a participant
    const participant = await this.chatParticipantRepository.findOne({
      where: { userId, roomId },
    });
    if (!participant) {
      this.loggingService?.warn(`User ${userId} tried to fetch messages from room ${roomId} but is not a participant.`, { roomId, userId }, this.logSource);
      throw new ForbiddenException(`You are not a member of room ${roomId}.`);
    }

    // 2. Build query to fetch messages
    const queryBuilder = this.chatMessageRepository.createQueryBuilder('message')
      .leftJoinAndSelect('message.sender', 'sender') // Load sender information
      .where('message.roomId = :roomId', { roomId });

    // Apply 'since' filter if provided
    if (since) {
      const now = new Date();
      this.loggingService?.debug(`[getMessagesForRoom] Filtering with since: ${since.toISOString()}`, { 
        serverNow: now.toISOString(),
        isSinceInFuture: since > now
      }, this.logSource);
      
      // Fetch messages created or updated or deleted *after* the 'since' date
      queryBuilder.andWhere('(message.createdAt > :sinceDate OR message.updatedAt > :sinceDate OR message.deletedAt > :sinceDate)', { sinceDate: since })
                  .withDeleted();
    }

    // Initial sync (!since) returns the newest `limit` messages in ascending chronological order.
    if (since) {
      queryBuilder.orderBy('message.createdAt', 'ASC').take(limit);
    } else {
      queryBuilder.orderBy('message.createdAt', 'DESC').take(limit);
    }

    const messages = await queryBuilder.getMany();
    if (!since) {
      messages.reverse();
    }

    if (since) {
      this.loggingService?.debug(`[getMessagesForRoom] Found ${messages.length} messages updated since ${since.toISOString()}`, {
        firstMessageUpdateAt: messages[0]?.updatedAt,
        firstMessageDeletedAt: messages[0]?.deletedAt
      }, this.logSource);
    }

    // No need to reverse anymore as we ordered by ASC
    // messages.reverse();

    this.loggingService?.info('Successfully fetched messages for room', { roomId, userId, count: messages.length, since: since?.toISOString() }, this.logSource);
    return messages;
  }

  // --- Get Specific Message by ID ---
  async getMessageById(roomId: string, messageId: string, userId: string): Promise<ChatMessage> {
    this.loggingService?.info('Fetching specific message by ID', { roomId, messageId, userId }, this.logSource);

    // 1. Verify user is a participant
    const participant = await this.chatParticipantRepository.findOne({
      where: { userId, roomId },
    });
    if (!participant) {
      this.loggingService?.warn(`User ${userId} tried to fetch message ${messageId} from room ${roomId} but is not a participant.`, { roomId, messageId, userId }, this.logSource);
      throw new ForbiddenException(`You are not a member of room ${roomId}.`);
    }

    // 2. Fetch the message with sender relation
    const message = await this.chatMessageRepository.findOne({
      where: { id: messageId, roomId: roomId }, // Ensure message belongs to the room
      relations: ['sender'], // Load sender information
    });

    // 3. Check if message exists
    if (!message) {
      this.loggingService?.warn(`Message not found`, { roomId, messageId, userId }, this.logSource);
      throw new NotFoundException(`Message with ID ${messageId} not found in room ${roomId}.`);
    }

    // Optionally clean up sender data if needed, similar to getChatRoomsForUser
    if (message.sender) {
        const safeSender = {
            id: message.sender.id,
            nickname: message.sender.nickname,
            name: message.sender.name,
            profileImageUrl: message.sender.profileImageUrl,
            statusMessage: message.sender.statusMessage
        };
        (message as any).sender = safeSender;
    }


    this.loggingService?.info('Successfully fetched specific message', { roomId, messageId, userId }, this.logSource);
    return message;
  }

  // --- Leave Chat Room ---
  async leaveChatRoom(roomId: string, user: User): Promise<void> {
    const userId = user.id;
    const userName = user.nickname || user.name || 'Unknown User';
    this.loggingService?.info('User attempting to leave chat room', { userId, roomId }, this.logSource);

    // Find the participant record
    const participant = await this.chatParticipantRepository.findOne({
      where: { userId, roomId },
    });

    if (!participant) {
      this.loggingService?.warn('Attempt to leave room user is not part of', { userId, roomId }, this.logSource);
      throw new NotFoundException(`You are not a participant in room ${roomId}.`);
    }

    // Use a transaction to ensure atomicity
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // Delete the participant record using the query runner's manager
      await queryRunner.manager.delete(ChatParticipant, participant.id);
      await queryRunner.manager.query('DELETE FROM chat_room_preferences WHERE userId=? AND roomId=?', [userId,roomId]);
      this.loggingService?.info('User successfully left chat room', { userId, roomId, participantId: participant.id }, this.logSource);

      // Check remaining participants and update room name if necessary
      const remainingParticipantsCount = await queryRunner.manager.count(ChatParticipant, { where: { roomId } });
      if (remainingParticipantsCount === 1) {
        this.loggingService?.info('Only one participant remaining, checking room name', { roomId }, this.logSource);
        const room = await queryRunner.manager.findOne(ChatRoom, { where: { id: roomId } });
        if (room && room.name === null) {
          const remainingParticipant = await queryRunner.manager.findOne(ChatParticipant, {
            where: { roomId },
            relations: ['user'], // Load the user relation
          });
          if (remainingParticipant && remainingParticipant.user) {
            const newName = remainingParticipant.user.nickname || remainingParticipant.user.name;
            if (newName) {
              await queryRunner.manager.update(ChatRoom, roomId, { name: newName });
              this.loggingService?.info('Updated room name to remaining participant\'s name', { roomId, newName }, this.logSource);
            } else {
              this.loggingService?.warn('Remaining participant has no nickname or name, room name not updated', { roomId, remainingUserId: remainingParticipant.userId }, this.logSource);
            }
          } else {
             this.loggingService?.warn('Could not find remaining participant or user data to update room name', { roomId }, this.logSource);
          }
        } else if (room && room.name !== null) {
            this.loggingService?.info('Room already has a name, skipping update.', { roomId, currentName: room.name }, this.logSource);
        } else if (!room) {
            this.loggingService?.warn('Room not found after participant left, cannot update name.', { roomId }, this.logSource);
        }
      }

      // Commit transaction before sending messages/events
      await queryRunner.commitTransaction();

      // Send system message to notify others (outside transaction)
      const leaveMessage = `${userName} has left the chat.`;
      try {
        this._createSystemMessage(roomId, leaveMessage, {
          systemEvent: 'leave',
          actorName: userName,
        });
      } catch (systemMessageError) {
        this.loggingService?.error('Failed to initiate system message sending after user left', { userId, roomId, error: systemMessageError.message }, this.logSource);
      }

      // Notify other participants via WebSocket (outside transaction)
      this.chatGateway.server.to(roomId).emit('userLeft', { userId, userName, roomId });
      this.loggingService?.info('Notified room about user leaving via userLeft event', { userId, userName, roomId }, this.logSource);

    } catch (error) {
      // Rollback transaction on error
      await queryRunner.rollbackTransaction();
      this.loggingService?.error('Error during leaveChatRoom transaction', { userId, roomId, error: error.message }, this.logSource);
      throw new InternalServerErrorException('Failed to leave chat room.');
    } finally {
      // Always release query runner
      await queryRunner.release();
    }
  }


  // --- Send File Message (Called by HTTP Controller) ---
  async sendFileMessage(roomId: string, sender: User, file: Express.Multer.File, replyToId?: string, albumId?: string): Promise<MessagePayloadDto> { // Return Payload DTO
    const fileInfo = { name: file.originalname, size: file.size, type: file.mimetype };
    this.loggingService?.info('Attempting to send file message', { roomId, userId: sender.id, source: this.logSource, operation: 'sendFileMessage', tags: ['chat', 'message', 'file'], context: { fileInfo } });

    // Determine messageType based on MIME type
    let messageType = 'file';
    const extension = extname(file.originalname).toLowerCase();
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg'];
    const videoExtensions = ['.mp4', '.avi', '.mov', '.wmv', '.flv', '.mkv', '.webm'];

    if (imageExtensions.includes(extension)) {
      messageType = 'image';
    } else if (videoExtensions.includes(extension)) {
      messageType = 'video';
    }

    const validAlbumId = typeof albumId === 'string' && /^[0-9a-f-]{36}$/i.test(albumId) ? albumId : undefined;
    const messageData: Partial<ChatMessage> = {
      messageType: messageType, // Use determined type
      // Include roomId in the file path
      filePath: `/uploads/chat-files/${roomId}/${file.filename}`,
      fileName: file.originalname,
      fileSize: file.size,
      mimeType: file.mimetype,
      content: undefined, // Files typically don't have text content
      ...(validAlbumId ? { metadata: { albumId: validAlbumId } } : {}),
    };

    // Delegate to the core private method
    // Note: Error handling for file deletion on participant check failure needs consideration within _createAndBroadcastMessage or before calling it.
    return this._createAndBroadcastMessage(roomId, sender, messageData, replyToId);
  } // <-- Added missing closing brace

  async markRoomRead(roomId: string, userId: string, upTo?: string) {
    await this.requireMember(roomId, userId);
    let readAt = new Date();
    if (upTo) {
      const parsed = new Date(upTo);
      if (!Number.isNaN(parsed.getTime()) && parsed.getTime() <= Date.now() + 5000) {
        readAt = parsed;
      }
    }
    await this.dataSource.query(
      "UPDATE chat_participants SET lastReadAt=GREATEST(COALESCE(lastReadAt,'1970-01-01'),?) WHERE roomId=? AND userId=?",
      [readAt, roomId, userId],
    );
    const [row] = await this.dataSource.query(
      'SELECT lastReadAt FROM chat_participants WHERE roomId=? AND userId=? LIMIT 1',
      [roomId, userId],
    );
    const effective = row?.lastReadAt ? new Date(row.lastReadAt) : readAt;
    await this.notificationsService?.markRoomAsRead?.(userId, roomId)?.catch?.(() => undefined);
    this.chatGateway?.server?.to(roomId).emit('readReceipt', {
      roomId,
      userId,
      lastReadAt: effective.toISOString(),
    });
    return { roomId, userId, lastReadAt: effective };
  }

  async getReadStates(roomId: string, userId: string) {
    await this.requireMember(roomId, userId);
    const rows = await this.dataSource.query(
      'SELECT userId, lastReadAt FROM chat_participants WHERE roomId=?',
      [roomId],
    );
    return rows.map((r: { userId: string; lastReadAt: Date | null }) => ({
      userId: r.userId,
      lastReadAt: r.lastReadAt ?? null,
    }));
  }

  async forwardMessage(targetRoomId: string, user: User, sourceRoomId: string, messageId: string): Promise<MessagePayloadDto> {
    if (!/^[0-9a-f-]{36}$/i.test(sourceRoomId) || !/^[0-9a-f-]{36}$/i.test(messageId)) {
      throw new BadRequestException('Invalid source message reference.');
    }
    await this.requireMember(sourceRoomId, user.id);
    await this.requireMember(targetRoomId, user.id);
    const source = await this.chatMessageRepository.findOne({
      where: { id: messageId, roomId: sourceRoomId },
      relations: ['sender'],
    });
    if (!source || source.messageType === 'system') {
      throw new NotFoundException('Message not found.');
    }
    let copiedFilePath: string | undefined;
    let copiedAbsPath: string | undefined;
    if (source.filePath) {
      const uploads = process.env.PATH_UPLOADS || join(process.cwd(), 'public', 'uploads');
      const root = attachmentRoot(uploads);
      const sourceName = basename(source.filePath);
      const ext = extname(sourceName);
      const targetName = `${randomUUID()}${ext}`;
      const srcAbs = join(root, sourceRoomId, sourceName);
      const dstDir = join(root, targetRoomId);
      const dstAbs = join(dstDir, targetName);
      try {
        await mkdir(dstDir, { recursive: true });
        await copyFile(srcAbs, dstAbs);
        copiedAbsPath = dstAbs;
        copiedFilePath = `/uploads/chat-files/${targetRoomId}/${targetName}`;
      } catch (err) {
        this.loggingService?.error('Failed to copy forwarded attachment', { sourceRoomId, targetRoomId, messageId, error: (err as Error).message }, this.logSource);
        throw new InternalServerErrorException('Failed to forward attachment.');
      }
    }
    const senderName = source.sender?.nickname || source.sender?.name || '';
    const messageData: Partial<ChatMessage> = {
      messageType: source.messageType,
      content: source.content,
      filePath: copiedFilePath,
      fileName: source.fileName,
      fileSize: source.fileSize,
      mimeType: source.mimeType,
      metadata: {
        forwardedFrom: {
          messageId: source.id,
          senderName,
        },
      },
    };
    try {
      return await this._createAndBroadcastMessage(targetRoomId, user, messageData);
    } catch (error) {
      if (copiedAbsPath) {
        await unlink(copiedAbsPath).catch(() => undefined);
      }
      throw error;
    }
  }

  async renameRoom(roomId: string, user: User, name: string) {
    await this.requireMember(roomId, user.id);
    const trimmed = typeof name === 'string' ? name.trim() : '';
    if (!trimmed || trimmed.length > 100) {
      throw new BadRequestException('Room name must be between 1 and 100 characters.');
    }
    await this.chatRoomRepository.update(roomId, { name: trimmed });
    this.chatGateway?.server?.to(roomId).emit('roomRenamed', { roomId, name: trimmed });
    const actor = user.nickname || user.name || 'Someone';
    this._createSystemMessage(roomId, `${actor} renamed the chat to "${trimmed}".`, {
      systemEvent: 'room_renamed',
      actorName: actor,
      roomName: trimmed,
    }).catch(() => undefined);
    return { roomId, name: trimmed };
  }

  async getPinnedMessage(roomId: string, userId: string) {
    await this.requireMember(roomId, userId);
    const [room] = await this.dataSource.query(
      'SELECT pinnedMessageId, pinnedBy, pinnedAt FROM chat_rooms WHERE id=? AND deletedAt IS NULL LIMIT 1',
      [roomId],
    );
    if (!room?.pinnedMessageId) return { pinnedMessage: null, pinnedBy: null, pinnedAt: null };
    const message = await this.chatMessageRepository.findOne({
      where: { id: room.pinnedMessageId, roomId },
      relations: ['sender'],
    });
    if (!message) return { pinnedMessage: null, pinnedBy: null, pinnedAt: null };
    return {
      pinnedMessage: this._serializePinnedMessage(message),
      pinnedBy: room.pinnedBy ?? null,
      pinnedAt: room.pinnedAt ?? null,
    };
  }

  async pinMessage(roomId: string, user: User, messageId: string) {
    await this.requireMember(roomId, user.id);
    if (!/^[0-9a-f-]{36}$/i.test(messageId)) throw new BadRequestException('Invalid message ID.');
    const message = await this.chatMessageRepository.findOne({
      where: { id: messageId, roomId },
      relations: ['sender'],
    });
    if (!message || message.messageType === 'system') throw new NotFoundException('Message not found.');
    const now = new Date();
    await this.dataSource.query(
      'UPDATE chat_rooms SET pinnedMessageId=?, pinnedBy=?, pinnedAt=?, updatedAt=NOW() WHERE id=?',
      [message.id, user.id, now, roomId],
    );
    const pinnedMessage = this._serializePinnedMessage(message);
    this.chatGateway?.server?.to(roomId).emit('roomPinChanged', {
      roomId,
      pinnedMessage,
      pinnedBy: user.id,
      pinnedAt: now.toISOString(),
    });
    const actor = user.nickname || user.name || 'Someone';
    this._createSystemMessage(roomId, `${actor} pinned a message.`, {
      systemEvent: 'pin',
      actorName: actor,
    }).catch(() => undefined);
    return { pinnedMessage, pinnedBy: user.id, pinnedAt: now };
  }

  async unpinMessage(roomId: string, user: User) {
    await this.requireMember(roomId, user.id);
    await this.dataSource.query(
      'UPDATE chat_rooms SET pinnedMessageId=NULL, pinnedBy=NULL, pinnedAt=NULL, updatedAt=NOW() WHERE id=?',
      [roomId],
    );
    this.chatGateway?.server?.to(roomId).emit('roomPinChanged', {
      roomId,
      pinnedMessage: null,
      pinnedBy: null,
      pinnedAt: null,
    });
    return { pinnedMessage: null, pinnedBy: null, pinnedAt: null };
  }

  private _serializePinnedMessage(message: ChatMessage) {
    return {
      id: message.id,
      roomId: message.roomId,
      messageType: message.messageType,
      content: message.content ?? '',
      fileName: message.fileName ?? null,
      createdAt: message.createdAt,
      sender: message.sender
        ? {
            id: message.sender.id,
            userId: message.sender.userId ?? null,
            nickname: message.sender.nickname ?? null,
            name: message.sender.name ?? null,
            profileImageUrl: message.sender.profileImageUrl ?? null,
          }
        : null,
    };
  }

  // --- Send Audio Message (Called by HTTP Controller) ---
  async createAudioMessage(
    roomId: string,
    sender: User,
    file: Express.Multer.File,
    transcriptionText: string,
    replyToId?: string,
  ): Promise<MessagePayloadDto> { // Return Payload DTO
    const fileInfo = { name: file.originalname, size: file.size, type: file.mimetype };
    this.loggingService?.info('Attempting to send audio message', {
      roomId,
      userId: sender.id,
      source: this.logSource,
      operation: 'createAudioMessage',
      tags: ['chat', 'message', 'audio', 'transcription'],
      context: { fileInfo, transcriptionLength: transcriptionText.length },
    });

    const messageData: Partial<ChatMessage> = {
      messageType: 'audio',
      content: transcriptionText, // Set content to the transcription
      // Include roomId in the file path
      filePath: `/uploads/chat-files/${roomId}/${file.filename}`,
      fileName: file.originalname,
      fileSize: file.size,
      mimeType: file.mimetype,
    };

    // Delegate to the core private method
    return this._createAndBroadcastMessage(roomId, sender, messageData, replyToId);
  } // <-- This closes createAudioMessage method

  async createCallRecordingMessage(
    roomId: string,
    sender: User,
    params: {
      callType: 'audio' | 'video';
      filePath: string;
      fileName: string;
      fileSize: number;
      mimeType: string;
      content?: string;
      egressId: string;
      durationSeconds?: number;
    },
  ): Promise<MessagePayloadDto> {
    const messageType = params.callType === 'audio' ? 'audio' : 'video';
    const messageData: Partial<ChatMessage> = {
      messageType,
      content: params.content,
      filePath: params.filePath,
      fileName: params.fileName,
      fileSize: params.fileSize,
      mimeType: params.mimeType,
      metadata: {
        callRecording: true,
        egressId: params.egressId,
        callType: params.callType,
        ...(params.durationSeconds !== undefined ? { durationSeconds: params.durationSeconds } : {}),
      },
    };
    return this._createAndBroadcastMessage(roomId, sender, messageData);
  }
} // <-- This closes the class
