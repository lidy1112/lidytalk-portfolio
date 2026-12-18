import {
  IsString,
  IsNotEmpty,
  IsArray,
  ArrayMinSize,
  // IsPhoneNumber, // Removed unused import
} from 'class-validator';

export class AddFriendDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsArray() // Ensure it's an array
  @ArrayMinSize(1) // Ensure it's not empty
  // Restore basic string validation for each element
  @IsString({ each: true })
  phones: string[]; // Rename property to match incoming JSON
}
