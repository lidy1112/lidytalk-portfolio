import {
  Controller,
  Post, Put, Patch,
  Get,
  Body,
  UseGuards,
  Req,
  UseInterceptors,
  ClassSerializerInterceptor,
  Param,
  ValidationPipe,
  HttpCode,
  HttpStatus,
  ForbiddenException,
  UsePipes,
  BadRequestException,
  Query as QueryDecorator,
  Delete, // Import Delete
  NotFoundException, // Import NotFoundException
  UploadedFile, // Import UploadedFile
  InternalServerErrorException, // Import InternalServerErrorException
  Optional,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { HttpService } from '@nestjs/axios'; // Import HttpService
// Remove FileInterceptor and diskStorage imports
import { ConfigService } from '@nestjs/config'; // Import ConfigService
import { extname } from 'path'; // Import extname
import * as FormData from 'form-data'; // Import FormData
import * as fs from 'fs'; // Import fs for reading file buffer
import { firstValueFrom } from 'rxjs'; // Import firstValueFrom for handling Observable
import {
  ApiBearerAuth,
  ApiTags,
  ApiResponse,
  ApiBody,
  ApiParam,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiQuery as ApiQueryDecorator,
  ApiOkResponse,
  ApiNoContentResponse, // Import ApiNoContentResponse
  ApiNotFoundResponse, // Import ApiNotFoundResponse
  ApiBadRequestResponse, // Import ApiBadRequestResponse
  ApiConsumes, // Import ApiConsumes for file upload
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { ChatRoomsService } from './chatrooms.service';
import { PracticeBotService } from './practice-bot.service';
import { CreateChatRoomDto } from './dto/create-chatroom.dto';
import { User } from '../users/entities/user.entity';
import { ChatRoom } from './entities/chatroom.entity';
import { Request } from 'express';
import { CreateChatMessageDto } from './dto/create-chat-message.dto';
import { ChatMessage } from './entities/chat-message.entity';
import { MessagePayloadDto } from './dto/message-payload.dto'; // Import the payload DTO
import { GetMessagesDto } from './dto/get-messages.dto'; // Import pagination DTO
import { InviteUsersDto } from './dto/invite-users.dto'; // Import the new DTO
import { DynamicFileInterceptor } from '../common/interceptors/dynamic-file.interceptor'; // Import the new interceptor
import { SyncResponseDto } from '../common/dto/sync-response.dto';
import { RateLimit, RateLimitGuard } from '../common/guards/rate-limit.guard';

// Define an interface for the request object that includes the user property
interface RequestWithUser extends Request {
  user: User;
}

const SUPPORTED_SPEECH_LANGUAGES = new Set([
  'en', 'es', 'vi', 'fr', 'hi', 'ar', 'de', 'ko', 'ja', 'zh', 'th', 'pt', 'tl', 'id',
  'it', 'ru', 'tr', 'nl', 'pl', 'uk', 'ms', 'sv', 'da', 'no', 'fi', 'cs', 'ro', 'hu',
  'el', 'he', 'fa', 'ur', 'bn', 'ta', 'hr', 'sk',
]);

const SPEECH_LANGUAGE_ALIASES: Record<string, string> = {
  fil: 'tl',
  iw: 'he',
  in: 'id',
  nb: 'no',
  nn: 'no',
  'pt-br': 'pt',
  'zh-cn': 'zh',
  'zh-tw': 'zh',
  'zh-hk': 'zh',
};

function normalizeSpeechLanguage(language?: string): string | undefined {
  if (language === undefined) return undefined;
  const trimmed = language.trim().toLowerCase().replace(/_/g, '-');
  if (!trimmed) return undefined;
  const candidate = SPEECH_LANGUAGE_ALIASES[trimmed] ?? trimmed.split('-')[0];
  const normalized = SPEECH_LANGUAGE_ALIASES[candidate] ?? candidate;
  if (!SUPPORTED_SPEECH_LANGUAGES.has(normalized)) {
    throw new BadRequestException('Unsupported speech language.');
  }
  return normalized;
}

@ApiTags('chatrooms')
@ApiBearerAuth()
@Controller('chatrooms')
@UseGuards(AuthGuard('jwt'))
// Apply ClassSerializerInterceptor if using DTOs for response transformation later
// @UseInterceptors(ClassSerializerInterceptor)
export class ChatRoomsController {
  constructor(
    private readonly chatRoomsService: ChatRoomsService,
    private readonly httpService: HttpService, // Inject HttpService
    private readonly configService: ConfigService, // Inject ConfigService
    @Optional()
    private readonly practiceBotService?: PracticeBotService,
  ) {}

  @Post('practice-bot')
  @ApiOperation({ summary: 'Open or create a 1:1 practice chat room with LidyBot AI partner' })
  @ApiResponse({ status: 201, description: 'Practice chat room returned.', type: ChatRoom })
  async openPracticeBotRoom(@Req() req: RequestWithUser): Promise<ChatRoom> {
    if (!this.practiceBotService) {
      throw new InternalServerErrorException('PracticeBot service unavailable.');
    }
    return this.practiceBotService.openPracticeRoom(req.user);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new chat room or get existing 1:1 room' })
  @ApiBody({ type: CreateChatRoomDto })
  @ApiResponse({ status: 201, description: 'Chat room created or existing room returned.', type: ChatRoom })
  @ApiResponse({ status: 400, description: 'Bad Request (e.g., invalid user ID).' })
  async createChatRoom(
    @Body() createChatRoomDto: CreateChatRoomDto,
    @Req() req: RequestWithUser,
  ): Promise<ChatRoom> {
    const creator = req.user;
    return this.chatRoomsService.createChatRoom(createChatRoomDto, creator);
  }

  @Get()
  @ApiOperation({ summary: 'Get list of chat rooms for the current user' })
  @ApiResponse({ status: 200, description: 'List of chat rooms for the user.', type: SyncResponseDto })
  async getChatRooms(
    @Req() req: RequestWithUser,
    @QueryDecorator('updatedSince') updatedSince?: string,
  ): Promise<SyncResponseDto<ChatRoom>> {
    const user = req.user;
    const rooms = await this.chatRoomsService.getChatRoomsForUser(user.id, updatedSince);

    const updated: ChatRoom[] = [];
    const deletedIds: string[] = [];

    rooms.forEach(room => {
      if (room.deletedAt) {
        deletedIds.push(room.id);
      } else {
        updated.push(room);
      }
    });

    return new SyncResponseDto(updated, deletedIds);
  }

  // --- Send Message via HTTP ---
  @Post(':roomId/messages')
  @ApiOperation({ summary: 'Send a message to a chat room via HTTP' })
  @ApiParam({ name: 'roomId', description: 'The ID of the chat room', type: 'string' })
  @ApiBody({ schema: { type: 'object', properties: { content: { type: 'string' } } }, description: 'Message content' })
  // TODO: Update ApiCreatedResponse type to reflect MessagePayloadDto if needed for Swagger docs
  @ApiCreatedResponse({ description: 'Message sent successfully.', type: MessagePayloadDto })
  @ApiForbiddenResponse({ description: 'User is not a member of this room.' })
  @HttpCode(HttpStatus.CREATED)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async sendMessage(
    @Param('roomId') roomId: string,
    @Body() messageDto: { content: string; replyToId?: string; mentions?: string[] },
    @Req() req: RequestWithUser,
  ): Promise<MessagePayloadDto> { // Update return type
    // --- Start Controller Logging ---
    console.log(`[ChatRoomsController] sendMessage called for roomId: ${roomId} by user: ${req.user.id}`);
    // --- End Controller Logging ---
    const sender = req.user;
    if (!messageDto.content || typeof messageDto.content !== 'string' || messageDto.content.trim() === '') {
        throw new BadRequestException('Message content cannot be empty.');
    }
    // Use the refactored service method
    return this.chatRoomsService.sendTextMessage(roomId, sender, messageDto.content, messageDto.replyToId, messageDto.mentions);
  }

  // --- Upload File Message ---
  @Post(':roomId/files')
  @ApiOperation({ summary: 'Upload a file to a chat room' })
  @ApiParam({ name: 'roomId', description: 'The ID of the chat room', type: 'string' })
  @ApiConsumes('multipart/form-data') // Indicate that this endpoint consumes multipart/form-data
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { // The name of the field in the form-data
          type: 'string',
          format: 'binary',
        },
        language: { type: 'string', description: 'Optional speech language. Omit to auto-detect.' },
      },
    },
  })
  // TODO: Update ApiCreatedResponse type to reflect MessagePayloadDto if needed for Swagger docs
  @ApiCreatedResponse({ description: 'File uploaded and message sent successfully.', type: MessagePayloadDto })
  @ApiForbiddenResponse({ description: 'User is not a member of this room.' })
  // Use the updated DynamicFileInterceptor with fileType 'chat'
  @UseInterceptors(DynamicFileInterceptor('file', 'chat', {
    limits: { fileSize: 100 * 1024 * 1024 },
  }))
  async uploadFile(
    @Param('roomId') roomId: string,
    @UploadedFile() file: Express.Multer.File, // Inject the uploaded file object
    @Req() req: RequestWithUser,
    @Body('language') language?: string,
    @Body('replyToId') replyToId?: string,
    @Body('albumId') albumId?: string,
  ): Promise<MessagePayloadDto> { // Update return type
    if (!file) {
      throw new BadRequestException('File is required.');
    }
    const sender = req.user;
    const cleanupUploadedFile = async () => {
      if (file.path) {
        await fs.promises.unlink(file.path).catch(() => undefined);
      }
    };
    try {
      await this.chatRoomsService.requireMember?.(roomId, sender.id);
    } catch (error) {
      await cleanupUploadedFile();
      throw error;
    }

    const fileExt = extname(file.originalname).toLowerCase(); // Get lowercase extension
    const isAudioFile = (file.mimetype && file.mimetype.startsWith('audio/')) ||
                        ['.m4a', '.aac'].includes(fileExt);

    // Check if the file is an audio file by MIME type or extension
    if (isAudioFile) {
      let normalizedLanguage: string | undefined;
      try {
        normalizedLanguage = normalizeSpeechLanguage(language);
      } catch (error) {
        await cleanupUploadedFile();
        throw error;
      }
      let transcriptionText: string;
      try {
        ({ text: transcriptionText } = await this.transcribe(file, normalizedLanguage));
      } catch (error) {
        await cleanupUploadedFile();
        console.error('[ChatRoomsController] Error during audio transcription:', error.response?.data || error.message);
        throw new InternalServerErrorException(
          `Failed to transcribe audio: ${error.response?.data?.detail || error.message || 'Unknown error'}`,
        );
      }

      try {
        // Call service method to create an audio message with transcription
        return await this.chatRoomsService.createAudioMessage(
          roomId,
          sender,
          file,
          transcriptionText,
          replyToId,
        );
      } catch (error) {
        await cleanupUploadedFile();
        throw error;
      }
    } else {
      try {
        return await this.chatRoomsService.sendFileMessage(roomId, sender, file, replyToId, albumId);
      } catch (error) {
        await cleanupUploadedFile();
        throw error;
      }
    }
  }

  // --- Get Messages for a Room ---
  @Get(':roomId/messages')
  @ApiOperation({ summary: 'Get messages for a specific chat room' })
  @ApiParam({ name: 'roomId', description: 'The ID of the chat room', type: 'string' })
  @ApiQueryDecorator({ name: 'limit', required: false, type: Number, description: 'Max number of messages (default 50, max 100)' })
  @ApiQueryDecorator({ name: 'since', required: false, type: String, format: 'date-time', description: 'Fetch messages created after this timestamp (ISO 8601 format)' }) // Updated for 'since'
  @ApiOkResponse({ description: 'List of messages for the room.', type: SyncResponseDto }) // Use SyncResponseDto
  @ApiForbiddenResponse({ description: 'User is not a member of this room.' })
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true })) // Validate query params using DTO
  async getMessages(
    @Param('roomId') roomId: string,
    @QueryDecorator(new ValidationPipe({ transform: true })) query: GetMessagesDto, // Use DTO for query params
    @Req() req: RequestWithUser,
  ): Promise<SyncResponseDto<ChatMessage>> {
    const userId = req.user.id;
    // Pass validated query params (limit, since) to the service
    const messages = await this.chatRoomsService.getMessagesForRoom(roomId, userId, query.limit, query.since); // Pass query.since instead of query.before

    const updated: ChatMessage[] = [];
    const deletedIds: string[] = [];

    messages.forEach(message => {
      if (message.deletedAt) {
        deletedIds.push(message.id);
      } else {
        updated.push(message);
      }
    });

    if (query.deletedSince) {
      const removed = await this.chatRoomsService.deletedMessagesSince(roomId, query.deletedSince);
      return new SyncResponseDto(updated, [...new Set([...deletedIds, ...removed])]);
    }
    return new SyncResponseDto(updated, deletedIds);
  }

  private async transcribe(file: Express.Multer.File, language?: string) {
    const normalizedLanguage = normalizeSpeechLanguage(language);
    const data = new FormData();
    if (normalizedLanguage) data.append('language', normalizedLanguage);
    data.append('file', file.buffer ?? fs.createReadStream(file.path), {
      filename: file.originalname, contentType: file.mimetype,
    });
    const response = await firstValueFrom(this.httpService.post<{text: string; language?: string}>(
      'http://127.0.0.1:8000/transcribe', data, { headers: data.getHeaders(), timeout: 60000 },
    ));
    if (typeof response.data?.text !== 'string') throw new InternalServerErrorException();
    return { text: response.data.text, language: response.data.language ?? normalizedLanguage };
  }

  @Post(':roomId/voice-preview')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 30, windowMs: 60_000, keyBy: 'userOrIp' })
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1 } }))
  async previewVoice(@Param('roomId') roomId: string, @Req() req: RequestWithUser,
    @UploadedFile() file: Express.Multer.File, @Body('language') language?: string) {
    await this.chatRoomsService.requireMember(roomId, req.user.id);
    if (!file?.size || !file.originalname.toLowerCase().endsWith('.m4a')) throw new BadRequestException();
    return this.transcribe(file, language);
  }

  @Get(':roomId/reactions')
  getReactions(@Param('roomId') roomId: string, @Req() req: RequestWithUser) {
    return this.chatRoomsService.roomReactions(roomId, req.user.id);
  }

  @Put(':roomId/messages/:messageId/reaction')
  @HttpCode(204)
  async react(@Param('roomId') roomId: string, @Param('messageId') id: string,
    @Req() req: RequestWithUser, @Body('emoji') emoji: string | null) {
    await this.chatRoomsService.setReaction(roomId, id, req.user.id, emoji);
  }

  @Delete(':roomId/messages/:messageId')
  @HttpCode(204)
  async deleteMessage(@Param('roomId') roomId: string, @Param('messageId') messageId: string, @Req() req: RequestWithUser) {
    await this.chatRoomsService.deleteLastMessage(roomId, messageId, req.user.id);
  }

  @Post(':roomId/read')
  @HttpCode(200)
  markRead(@Param('roomId') roomId: string, @Req() req: RequestWithUser, @Body('upTo') upTo?: string) {
    return this.chatRoomsService.markRoomRead(roomId, req.user.id, upTo);
  }

  @Get(':roomId/read-states')
  getReadStates(@Param('roomId') roomId: string, @Req() req: RequestWithUser) {
    return this.chatRoomsService.getReadStates(roomId, req.user.id);
  }

  @Post(':roomId/forward')
  @HttpCode(201)
  forwardMessage(
    @Param('roomId') roomId: string,
    @Req() req: RequestWithUser,
    @Body() body: { sourceRoomId: string; messageId: string },
  ) {
    return this.chatRoomsService.forwardMessage(roomId, req.user, body?.sourceRoomId, body?.messageId);
  }

  @Patch(':roomId/name')
  renameRoom(
    @Param('roomId') roomId: string,
    @Req() req: RequestWithUser,
    @Body('name') name: string,
  ) {
    return this.chatRoomsService.renameRoom(roomId, req.user, name);
  }

  @Get(':roomId/pin')
  getPinnedMessage(@Param('roomId') roomId: string, @Req() req: RequestWithUser) {
    return this.chatRoomsService.getPinnedMessage(roomId, req.user.id);
  }

  @Put(':roomId/pin')
  pinMessage(
    @Param('roomId') roomId: string,
    @Req() req: RequestWithUser,
    @Body('messageId') messageId: string,
  ) {
    return this.chatRoomsService.pinMessage(roomId, req.user, messageId);
  }

  @Delete(':roomId/pin')
  @HttpCode(200)
  unpinMessage(@Param('roomId') roomId: string, @Req() req: RequestWithUser) {
    return this.chatRoomsService.unpinMessage(roomId, req.user);
  }

  // --- Get Specific Message by ID ---
  @Get(':roomId/messages/:messageId')
  @ApiOperation({ summary: 'Get a specific message by its ID' })
  @ApiParam({ name: 'roomId', description: 'The ID of the chat room', type: 'string' })
  @ApiParam({ name: 'messageId', description: 'The ID of the message', type: 'string' })
  @ApiOkResponse({ description: 'The requested message.', type: ChatMessage })
  @ApiForbiddenResponse({ description: 'User is not a member of this room.' })
  @ApiNotFoundResponse({ description: 'Message not found in this room.' })
  async getMessageById(
    @Param('roomId') roomId: string,
    @Param('messageId') messageId: string,
    @Req() req: RequestWithUser,
  ): Promise<ChatMessage> {
    const userId = req.user.id;
    // Delegate to the service method (to be created)
    return this.chatRoomsService.getMessageById(roomId, messageId, userId);
  }

  // --- Invite Users to Chat Room ---
  @Post(':roomId/invite')
  @ApiOperation({ summary: 'Invite users to a chat room' })
  @ApiParam({ name: 'roomId', description: 'The ID of the chat room to invite users to', type: 'string' })
  @ApiBody({ type: InviteUsersDto, description: 'Array of user IDs to invite' })
  @ApiNoContentResponse({ description: 'Users invited successfully.' }) // 204 No Content on success
  @ApiForbiddenResponse({ description: 'Inviter is not a member of this room.' })
  @ApiBadRequestResponse({ description: 'Invalid input (e.g., non-existent user ID, user already in room).' })
  @ApiNotFoundResponse({ description: 'Chat room not found.' }) // Added for completeness
  @HttpCode(HttpStatus.NO_CONTENT) // Use 204 No Content for successful invitations
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async inviteUsers(
    @Param('roomId') roomId: string,
    @Body() inviteUsersDto: InviteUsersDto,
    @Req() req: RequestWithUser,
  ): Promise<void> {
    const inviter = req.user;
    // Delegate to the service method
    await this.chatRoomsService.inviteUsersToRoom(roomId, inviteUsersDto, inviter);
    // No content is returned on success (204)
  }

  // --- Leave Chat Room ---
  @Delete(':roomId/participants/me') // Use '/me' to indicate leaving self
  @ApiOperation({ summary: 'Leave a chat room' })
  @ApiParam({ name: 'roomId', description: 'The ID of the chat room to leave', type: 'string' })
  @ApiNoContentResponse({ description: 'Successfully left the chat room.' })
  @ApiForbiddenResponse({ description: 'User is not a member of this room (should be NotFound).' }) // Correcting potential misuse
  @ApiNotFoundResponse({ description: 'You are not a participant in this room.' }) // More accurate
  @HttpCode(HttpStatus.NO_CONTENT)
  async leaveChatRoom(
    @Param('roomId') roomId: string,
    @Req() req: RequestWithUser,
  ): Promise<void> {
    const user = req.user; // Get the full user object
    await this.chatRoomsService.leaveChatRoom(roomId, user); // Pass the user object
    // No content is returned on success (204)
  }
}
