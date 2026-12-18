import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class InviteToCallDto {
  @ApiProperty({ description: 'The UUID of the user to invite' })
  @IsNotEmpty()
  @IsUUID()
  targetUserId: string;

  @ApiProperty({ description: 'The name of the room to join' })
  @IsNotEmpty()
  @IsString()
  roomName: string;

  @ApiProperty({ description: 'Call type (video or audio)', required: false, enum: ['video', 'audio'] })
  @IsOptional()
  @IsIn(['video', 'audio'])
  callType?: 'video' | 'audio';
}
