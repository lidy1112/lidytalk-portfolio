import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class CreateTokenDto {
  @ApiProperty({ description: 'The name of the room to join' })
  @IsNotEmpty()
  @IsString()
  roomName: string;

  @ApiProperty({ description: 'The identity of the participant (e.g., userId or nickname)' })
  @IsNotEmpty()
  @IsString()
  participantName: string;
}
