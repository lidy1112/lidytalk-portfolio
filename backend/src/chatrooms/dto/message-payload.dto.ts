import { SimplifiedUserDto } from '../../users/dto/simplified-user.dto';

// Defines the structure of the message payload sent to clients via WebSocket.
export class MessagePayloadDto {
  reply?: import('../entities/chat-message.entity').ReplyPreview;
  id: string;
  roomId: string;
  sender: SimplifiedUserDto | null; // Use the simplified DTO, null for system messages
  messageType: string; // 'text', 'image', 'video', 'audio', 'file', 'system'
  content?: string | null; // Text content or transcription
  filePath?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  mimeType?: string | null;
  metadata?: Record<string, any> | null;
  createdAt: Date;
}
