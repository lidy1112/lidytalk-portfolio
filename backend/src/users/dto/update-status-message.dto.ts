import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateStatusMessageDto {
  @ApiProperty({
    description: "The user's new status message (optional, max 100 characters).",
    example: 'Working on something cool!',
    maxLength: 100,
    required: false, // Indicate it's optional in Swagger
  })
  @IsOptional() // Allow the field to be omitted
  @IsString()
  @MaxLength(100) // Match the entity constraint
  statusMessage?: string; // Make it optional in the DTO as well
}
