import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose, Type } from 'class-transformer';

// Define only the information to expose from the linked user profile
export class LinkedUserProfileDto { // Add export keyword
    @Expose() id: string;
    @Expose() phone?: string; // Add phone number
    @Expose() name?: string;
    @Expose() nickname?: string;
    @Expose() statusMessage?: string;
    @Expose() profileImageUrl?: string;
    @Expose() userId?: string; // Add userId (the user-chosen ID like 'gildong')
}

export class FriendResponseDto {
    @Expose() id: string;
    @Expose() userId: string; // ID of the user who added the friend
    @Expose() name: string; // Friend's name (contact name)
    @Expose() phones: string[]; // List of friend's phone numbers
    @Expose() linkedUserId?: string; // ID of the linked user (if exists)
    @Expose() createdAt: Date;
    @Expose() updatedAt: Date;
    @Expose() isBlocked: boolean; // Add isBlocked field
    @Expose()
    @ApiProperty({ description: 'Favorite status', example: false })
    isFavorite: boolean;

    @ApiProperty({ description: 'Linked user profile information (if available)', type: () => LinkedUserProfileDto, required: false })

    // Expose only when the linkedUser object is loaded (linked user's profile info)
    @Expose()
    @Type(() => LinkedUserProfileDto) // Convert User object to LinkedUserProfileDto when loading TypeORM relation
    linkedUser?: LinkedUserProfileDto;

    // Do not expose the entire user object from the Friend entity
    @Exclude() user: any;
}
