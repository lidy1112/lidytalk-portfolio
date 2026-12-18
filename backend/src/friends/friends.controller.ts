import {
  Controller,
  Post,
  Body,
  UseGuards,
  Req,
  Get,
  Delete,
  Patch,
  Param,
  Query, 
  HttpCode,
  HttpStatus,
  UseInterceptors,
  ClassSerializerInterceptor,
  SerializeOptions,
  ValidationPipe, // Import ValidationPipe
  UsePipes, // Import UsePipes
} from '@nestjs/common'; // Import Patch
import {
  ApiBearerAuth,
  ApiTags,
  ApiResponse,
  ApiParam,
  ApiBody,
  ApiCreatedResponse, // Import ApiCreatedResponse
  ApiOkResponse, // Import ApiOkResponse
  ApiNotFoundResponse, // Import ApiNotFoundResponse
  ApiConflictResponse, // Import ApiConflictResponse
  ApiBadRequestResponse, // Import ApiBadRequestResponse
  ApiOperation, // Import ApiOperation
} from '@nestjs/swagger'; // Import ApiBody
import { FriendsService } from './friends.service';
import { AddFriendsDto } from './dto/add-friends.dto';
import { AddFriendByIdDto } from './dto/add-friend-by-id.dto'; // Import the new DTO
import { AuthGuard } from '@nestjs/passport';
import { User } from '../users/entities/user.entity';
import { Friend } from './entities/friend.entity';
import { Request } from 'express';
import { FriendResponseDto, LinkedUserProfileDto } from './dto/friend-response.dto'; // Import FriendResponseDto and LinkedUserProfileDto
import { UpdateBlockStatusDto } from './dto/update-block-status.dto';
import { SyncResponseDto } from '../common/dto/sync-response.dto';
import { UpdateFavoriteStatusDto } from './dto/update-favorite-status.dto'; // Import the new DTO
import { SearchUserIdDto } from './dto/search-userid.dto';
import { AddFriendByUserIdDto } from './dto/add-friend-by-userid.dto';
import { RateLimit, RateLimitGuard } from '../common/guards/rate-limit.guard';

// Define an interface for the request object that includes the user property
interface RequestWithUser extends Request {
  user: User;
}

@ApiTags('friends')
@ApiBearerAuth()
@Controller('friends')
@UseGuards(AuthGuard('jwt'))
@UseInterceptors(ClassSerializerInterceptor) // Apply interceptor for serialization DTOs
export class FriendsController {
  constructor(private readonly friendsService: FriendsService) {}

  private mapLinkedUser(linkedUser: Friend['linkedUser']): LinkedUserProfileDto | undefined {
    if (!linkedUser) return undefined;
    const dto = new LinkedUserProfileDto();
    dto.id = linkedUser.id;
    dto.userId = linkedUser.userId ?? undefined;
    dto.nickname = linkedUser.nickname;
    dto.profileImageUrl = linkedUser.profileImageUrl;
    dto.statusMessage = linkedUser.statusMessage;
    return dto;
  }

  private mapFriend(friend: Friend): FriendResponseDto {
    const dto = new FriendResponseDto();
    dto.id = friend.id;
    dto.userId = friend.userId;
    dto.name = friend.name;
    dto.phones = friend.phones;
    dto.linkedUserId = friend.linkedUserId;
    dto.createdAt = friend.createdAt;
    dto.updatedAt = friend.updatedAt;
    dto.isBlocked = friend.isBlocked;
    dto.isFavorite = friend.isFavorite;
    dto.linkedUser = this.mapLinkedUser(friend.linkedUser);
    return dto;
  }

  @Post()
  // Optional: Add Swagger response documentation if needed
  // @ApiResponse({ status: 201, description: 'Friends added successfully.', type: [FriendResponseDto] })
  async addFriends(
    @Body() bodyDto: AddFriendsDto,
    @Req() req: RequestWithUser,
  ): Promise<Friend[]> { // Service still returns Friend[], transformation happens via interceptor
    const user = req.user;
    // Note: addFriends might need modification to return Friend[] with linkedUser populated
    // if you want the response of POST to also be FriendResponseDto.
    // Currently, only GET /friends will return the detailed FriendResponseDto.
    return this.friendsService.addFriends(bodyDto.friends, user);
  }

  // Search users by userId (case-insensitive), minimal public profile
  @Get('search-by-userid')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 30, windowMs: 60_000, keyBy: 'userOrIp' })
  @ApiOperation({ summary: 'Search users by userId (case-insensitive)' })
  @ApiOkResponse({ description: 'Minimal public profiles returned.' })
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }))
  async searchByUserId(
    @Query() queryDto: SearchUserIdDto,
    @Req() req: RequestWithUser,
  ): Promise<Array<{ id: string; userId: string; nickname?: string; profileImageUrl?: string; statusMessage?: string }>> {
    const limit = queryDto.limit ?? 10;
    return this.friendsService.searchUsersByUserId(queryDto.query, limit, req.user.id);
  }

  // Endpoint to add a friend by their User ID
  @Post('add-by-id')
  @ApiOperation({ summary: 'Add a friend by their user UUID' })
  @ApiBody({ type: AddFriendByIdDto })
  @ApiOkResponse({ description: 'Friend added successfully (idempotent).', type: FriendResponseDto })
  @ApiNotFoundResponse({ description: 'User to add not found.' })
  @ApiBadRequestResponse({ description: 'Cannot add yourself as a friend.' })
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  @HttpCode(HttpStatus.OK)
  async addFriendById(
    @Body() addFriendByIdDto: AddFriendByIdDto,
    @Req() req: RequestWithUser,
  ): Promise<FriendResponseDto> { // Return FriendResponseDto
    const userId = req.user.id;
    const addedFriend = await this.friendsService.addFriendById(userId, addFriendByIdDto.friendUserId);
    return this.mapFriend(addedFriend);
  }

  // Endpoint to add a friend by target user's userId (case-insensitive)
  @Post('add-by-userid')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 20, windowMs: 60_000, keyBy: 'userOrIp' })
  @ApiOperation({ summary: 'Add a friend by their userId (case-insensitive)' })
  @ApiBody({ type: AddFriendByUserIdDto })
  @ApiOkResponse({ description: 'Friend added successfully (idempotent).', type: FriendResponseDto })
  @ApiNotFoundResponse({ description: 'Target userId not found.' })
  @ApiBadRequestResponse({ description: 'Cannot add yourself as a friend or invalid userId.' })
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  @HttpCode(HttpStatus.OK)
  async addFriendByUserId(
    @Body() addFriendByUserIdDto: AddFriendByUserIdDto,
    @Req() req: RequestWithUser,
  ): Promise<FriendResponseDto> {
    const requesterId = req.user.id;
    const addedFriend = await this.friendsService.addFriendByUserId(requesterId, addFriendByUserIdDto.userId);
    return this.mapFriend(addedFriend);
  }


  @Get()
  @SerializeOptions({
    // Ensure transformation applies correctly to nested objects if needed
    // strategy: 'exposeAll', // Or configure groups if using @Expose({ groups: [...] })
  })
  @ApiResponse({ status: 200, description: 'List of friends.', type: SyncResponseDto }) // Document response type
  async getFriends(
    @Req() req: RequestWithUser,
    @Query('updatedSince') updatedSince?: string,
  ): Promise<SyncResponseDto<FriendResponseDto>> {
    const user = req.user;
    const friends = await this.friendsService.getFriends(user, updatedSince); // Returns Friend[] with linkedUser populated
    
    const updated: FriendResponseDto[] = [];
    const deletedIds: string[] = [];

    friends.forEach(friend => {
      if (friend.deletedAt) {
        deletedIds.push(friend.id);
      } else {
        updated.push(this.mapFriend(friend));
      }
    });

    return new SyncResponseDto(updated, deletedIds);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT) // Return 204 on successful deletion
  @ApiParam({ name: 'id', description: 'The ID of the friend to delete', type: 'string' }) // Document the path parameter
  @ApiResponse({ status: 204, description: 'Friend deleted successfully.' })
  @ApiResponse({ status: 404, description: 'Friend not found or does not belong to the user.' })
  async deleteFriend(
    @Param('id') friendId: string,
    @Req() req: RequestWithUser,
  ): Promise<void> {
    const userId = req.user.id;
    await this.friendsService.deleteFriend(friendId, userId);
    // No content is returned on success (204)
  }

  @Patch(':id/block')
  @ApiParam({ name: 'id', description: 'The ID of the friend to update block status for', type: 'string' })
  @ApiBody({ type: UpdateBlockStatusDto })
  @ApiResponse({ status: 200, description: 'Friend block status updated successfully.', type: FriendResponseDto })
  @ApiResponse({ status: 404, description: 'Friend not found or does not belong to the user.' })
  async updateBlockStatus(
    @Param('id') friendId: string,
    @Body() updateBlockStatusDto: UpdateBlockStatusDto,
    @Req() req: RequestWithUser,
  ): Promise<FriendResponseDto> {
    const userId = req.user.id;
    const updatedFriend = await this.friendsService.updateBlockStatus(
      friendId,
      updateBlockStatusDto.isBlocked,
      userId,
    );

    // Manually map the updated Friend entity to FriendResponseDto
    return this.mapFriend(updatedFriend);
  }

  // Endpoint to update favorite status
  @Patch(':friendId/favorite')
  @ApiOperation({ summary: 'Update friend favorite status' })
  @ApiParam({ name: 'friendId', description: 'ID of the friend to update' })
  @ApiBody({ type: UpdateFavoriteStatusDto })
  @ApiOkResponse({ description: 'Favorite status updated successfully.', type: FriendResponseDto })
  @ApiNotFoundResponse({ description: 'Friend not found.' })
  @HttpCode(HttpStatus.OK)
  async updateFavoriteStatus(
    @Param('friendId') friendId: string,
    @Body() updateFavoriteStatusDto: UpdateFavoriteStatusDto,
    @Req() req: RequestWithUser,
  ): Promise<FriendResponseDto> {
    const userId = req.user.id;
    const updatedFriend = await this.friendsService.updateFavoriteStatus(
      userId,
      friendId,
      updateFavoriteStatusDto.isFavorite,
    );
    return this.mapFriend(updatedFriend);
  }

// Endpoint to get the list of favorite friends
  @Get('favorites')
  @ApiOperation({ summary: 'Get list of favorite friends' })
  @ApiOkResponse({ description: 'List of favorite friends', type: [FriendResponseDto] })
  @SerializeOptions({ strategy: 'excludeAll' })
  async getFavoriteFriends(@Req() req: RequestWithUser): Promise<FriendResponseDto[]> {
    const userId = req.user.id;
    const friends = await this.friendsService.getFavoriteFriends(userId);
    return friends.map((friend) => this.mapFriend(friend));
  }

}
