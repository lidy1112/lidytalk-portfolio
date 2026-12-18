import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsOptional, IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class CreateChatMessageDto {
  @ApiProperty({
    description: 'The ID of the chat room to send the message to.',
    example: 'uuid-of-chat-room',
  })
  @IsUUID('4')
  @IsNotEmpty()
  roomId: string;

  @ApiProperty({
    description: 'The content of the chat message.',
    example: 'Hello everyone!',
  })
  @IsString()
  @IsNotEmpty()
  content: string;

  @IsOptional()
  @IsUUID()
  replyToId?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  mentions?: string[];
}
