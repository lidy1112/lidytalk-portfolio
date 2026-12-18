import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer'; // Import Transform
import { IsInt, IsOptional, IsString, IsUUID, Max, Min, IsDate } from 'class-validator'; // Import IsDate

export class GetMessagesDto {
  @ApiPropertyOptional({
    description: 'Maximum number of messages to return.',
    default: 50,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number) // Transform query param string to number
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 50; // Default limit

  @ApiPropertyOptional({
    // description: 'Fetch messages created before the message with this ID (for pagination).', // Removed duplicate
    description: 'Fetch messages created after this timestamp (ISO 8601 format).',
    example: '2025-04-11T00:05:47.946Z',
  })
  @IsOptional()
  @IsDate() // Validate if it's a valid date object after transformation
  @Transform(({ value }) => value ? new Date(value) : undefined) // Transform string to Date object
  since?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  deletedSince?: Date; // Cursor for pagination (timestamp)
}
