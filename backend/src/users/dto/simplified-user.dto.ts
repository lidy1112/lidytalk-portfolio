// Defines the minimal public information for a user, suitable for sending in payloads.
export class SimplifiedUserDto {
  id: string;
  userId: string | null;
  nickname: string | null;
  profileImageUrl: string | null;
  name: string | null;
}
