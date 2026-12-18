import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class StartCallRecordingDto {
  @ApiProperty({ description: 'The LiveKit call room name' })
  @IsNotEmpty()
  @IsString()
  roomName: string;

  @ApiProperty({ description: 'Call type (video or audio)', required: false, enum: ['video', 'audio'] })
  @IsOptional()
  @IsIn(['video', 'audio'])
  callType?: 'video' | 'audio';

  @ApiProperty({ description: 'The peer user UUID in this call', required: false })
  @IsOptional()
  @IsUUID()
  peerUserId?: string;
}

export class EndCallDto {
  @ApiProperty({ description: 'The LiveKit call room name' })
  @IsNotEmpty()
  @IsString()
  roomName: string;

  @ApiProperty({ description: 'The peer user UUID in this call', required: false })
  @IsOptional()
  @IsUUID()
  peerUserId?: string;
}
