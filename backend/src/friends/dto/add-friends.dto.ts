import { Type } from 'class-transformer';
import { ValidateNested, IsArray, ArrayMinSize } from 'class-validator';
import { AddFriendDto } from './add-friend.dto'; // Import existing friend DTO

export class AddFriendsDto {
  // DTO for the entire request body
  @IsArray()
  @ValidateNested({ each: true }) // Perform validation for each object in the array
  @ArrayMinSize(1) // Ensure the array is not empty
  @Type(() => AddFriendDto) // Needed for nested object transformation and validation
  friends: AddFriendDto[]; // Matches the 'friends' key sent from the frontend
}
