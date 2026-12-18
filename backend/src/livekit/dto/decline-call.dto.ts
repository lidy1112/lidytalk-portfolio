import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class DeclineCallDto {
    @ApiProperty({ description: 'The UUID of the calling user to notify of the decline' })
    @IsNotEmpty()
    @IsUUID()
    callerId: string;

    @ApiProperty({ description: 'The name of the room' })
    @IsNotEmpty()
    @IsString()
    roomName: string;
}
