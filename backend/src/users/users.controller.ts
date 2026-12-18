import {
  Controller,
  Patch,
  Body,
  UseGuards,
  Req, // To access the request object
  ValidationPipe,
  UsePipes,
  HttpCode,
  HttpStatus,
  Post, // Import Post decorator
  Get, // Import Get decorator
  Query, // Import Query decorator
  Delete, // Import Delete decorator
  UseInterceptors, // Import UseInterceptors
  UploadedFile, // Import UploadedFile decorator
  BadRequestException, // Import specific exceptions
  InternalServerErrorException, // Import specific exceptions
  NotFoundException, // Import NotFoundException for search
} from '@nestjs/common';
// Remove FileInterceptor and diskStorage imports
import { extname } from 'path'; // Import extname
import { ConfigService } from '@nestjs/config'; // Import ConfigService
import { AuthGuard } from '@nestjs/passport'; // Import AuthGuard
import { UsersService } from './users.service';
import { LoggingService } from '../logging/logging.service'; // Import LoggingService
import { UpdateNicknameDto } from './dto/update-nickname.dto';
import { UpdateStatusMessageDto } from './dto/update-status-message.dto';
import { UpdateFcmTokenDto } from './dto/update-fcm-token.dto'; // Import the new DTO
import { UpdateLocaleDto } from './dto/update-locale.dto';
import { UpdatePhoneDto } from './dto/update-phone.dto';
import { UserProfileResponseDto } from './dto/user-profile-response.dto'; // Import the DTO
import { SetUserIdDto } from './dto/set-userid.dto';
import { DynamicFileInterceptor } from '../common/interceptors/dynamic-file.interceptor'; // Import the new interceptor
import { RateLimit, RateLimitGuard } from '../common/guards/rate-limit.guard';
import {
  ApiTags,
  ApiOperation,
  ApiProperty, // Import ApiProperty (Keep for potential inline examples if needed)
  ApiBody,
  ApiOkResponse,
  ApiBadRequestResponse,
  ApiUnauthorizedResponse,
  ApiNotFoundResponse,
  ApiConflictResponse,
  ApiBearerAuth, // To indicate JWT protection in Swagger
  ApiConsumes, // Import ApiConsumes for multipart/form-data
  ApiQuery, // Import ApiQuery for query parameters
  ApiNoContentResponse, // Import ApiNoContentResponse for DELETE
} from '@nestjs/swagger';
import { User } from './entities/user.entity'; // Import User entity for type hint

// Remove the inline class definition for UserProfileResponseDto
// class UserProfileResponseDto { ... }

@ApiTags('Users')
@ApiBearerAuth() // Indicate that endpoints in this controller require Bearer token
@UseGuards(AuthGuard('jwt')) // Use the built-in AuthGuard with the 'jwt' strategy
@Controller('users')
export class UsersController {
  // Remove the interceptor options property

  constructor(
    private readonly usersService: UsersService,
    private readonly loggingService: LoggingService, // Inject LoggingService
    private readonly configService: ConfigService, // Inject ConfigService
  ) {} // Constructor remains, but interceptor options removed

  private readonly logSource = 'UsersController'; // Define log source

  // Endpoint to update nickname
  @Patch('me/nickname')
  @ApiOperation({ summary: "Update the current user's nickname" })
  @ApiBody({ type: UpdateNicknameDto })
  @ApiOkResponse({
    description: 'Nickname updated successfully.',
    type: UserProfileResponseDto, // Use imported DTO
  })
  @ApiBadRequestResponse({ description: 'Invalid input data.' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @ApiNotFoundResponse({ description: 'User not found.' })
  @ApiConflictResponse({ description: 'Nickname is already taken.' })
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async updateNickname(
    @Req() req: any, // Use 'any' for now, ideally use a typed request with user property
    @Body() updateNicknameDto: UpdateNicknameDto,
  ): Promise<UserProfileResponseDto> { // Use imported DTO
    const userId = req.user.id; // Correctly extract user ID from req.user.id
    this.loggingService.info(
      'Updating nickname for userId:',
      { userId },
      this.logSource,
    ); // Log extracted userId
    return await this.usersService.updateNickname(
      userId,
      updateNicknameDto.nickname,
    );
  }

  // One-time set of userId if currently empty
  @Patch('me/userid')
  @ApiOperation({ summary: "Set your userId once (only if currently empty)" })
  @ApiBody({ type: SetUserIdDto })
  @ApiOkResponse({ description: 'userId set successfully.', type: UserProfileResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid input data.' })
  @ApiConflictResponse({ description: 'userId already set or desired userId is taken.' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async setUserId(
    @Req() req: any,
    @Body() dto: SetUserIdDto,
  ): Promise<UserProfileResponseDto> {
    const userId = req.user.id;
    this.loggingService.info('Attempting to set userId for current user', { userId }, this.logSource);
    return await this.usersService.setUserIdIfEmpty(userId, dto.userId);
  }

  // Endpoint to update status message
  @Patch('me/status-message')
  @ApiOperation({ summary: "Update the current user's status message" })
  @ApiBody({ type: UpdateStatusMessageDto })
  @ApiOkResponse({
    description: 'Status message updated successfully.',
    type: UserProfileResponseDto, // Use imported DTO
  })
  @ApiBadRequestResponse({ description: 'Invalid input data.' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @ApiNotFoundResponse({ description: 'User not found.' })
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async updateStatusMessage(
    @Req() req: any, // Use 'any' for now, ideally use a typed request with user property
    @Body() updateStatusMessageDto: UpdateStatusMessageDto,
  ): Promise<UserProfileResponseDto> { // Use imported DTO
    const userId = req.user.id; // Correctly extract user ID from req.user.id
    // Handle potential undefined statusMessage if allowed to clear it
    const statusMessage = updateStatusMessageDto.statusMessage ?? ''; // Default to empty string if undefined
    this.loggingService.info(
      'Updating status message for userId:',
      { userId },
      this.logSource,
    ); // Log extracted userId
    return await this.usersService.updateStatusMessage(userId, statusMessage);
  }

  // Endpoint to update FCM token
  @Patch('me/fcm-token')
  @ApiOperation({ summary: "Update the current user's FCM registration token" })
  @ApiBody({ type: UpdateFcmTokenDto })
  @ApiOkResponse({ description: 'FCM token updated successfully.' })
  @ApiBadRequestResponse({ description: 'Invalid input data.' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @ApiNotFoundResponse({ description: 'User not found.' })
  @HttpCode(HttpStatus.OK) // Or HttpStatus.NO_CONTENT if nothing is returned
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async updateFcmToken(
    @Req() req: any,
    @Body() updateFcmTokenDto: UpdateFcmTokenDto,
  ): Promise<void> { // Typically returns void or 204 No Content
    const userId = req.user.id;
    this.loggingService.info(
      'Updating FCM token for userId:',
      { userId },
      this.logSource,
    );
    await this.usersService.updateFcmToken(
      userId,
      updateFcmTokenDto.fcmToken ?? null,
      updateFcmTokenDto.deviceType ?? req.user.currentDeviceType,
      updateFcmTokenDto.platform,
      updateFcmTokenDto.voipToken,
      updateFcmTokenDto.locale,
    );
  }

  @Patch('me/locale')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  @ApiOperation({ summary: 'Update preferred UI and push notification locale' })
  @ApiOkResponse({ description: 'Locale updated.', type: UserProfileResponseDto })
  async updateLocale(
    @Req() req: any,
    @Body() updateLocaleDto: UpdateLocaleDto,
  ): Promise<UserProfileResponseDto> {
    return this.usersService.updateLocale(
      req.user.id,
      updateLocaleDto.locale,
      updateLocaleDto.deviceType ?? req.user.currentDeviceType,
    );
  }

  @Patch('me/notification-privacy')
  @HttpCode(HttpStatus.OK)
  async updateNotificationPrivacy(
    @Req() req: any,
    @Body('hideNotificationPreview') hideNotificationPreview: unknown,
  ): Promise<UserProfileResponseDto> {
    if (typeof hideNotificationPreview !== 'boolean') {
      throw new BadRequestException('hideNotificationPreview must be a boolean.');
    }
    return this.usersService.updateNotificationPrivacy(req.user.id, hideNotificationPreview);
  }

  @Patch('me/auto-translate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Toggle automatic chat message translation preference' })
  @ApiOkResponse({ description: 'Auto-translate preference updated.', type: UserProfileResponseDto })
  async updateAutoTranslate(
    @Req() req: any,
    @Body('enabled') enabled: unknown,
  ): Promise<UserProfileResponseDto> {
    if (typeof enabled !== 'boolean') {
      throw new BadRequestException('enabled must be a boolean.');
    }
    return this.usersService.updateAutoTranslate(req.user.id, enabled);
  }

  @Patch('me/phone')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  @ApiOperation({ summary: 'Register and verify phone number using Firebase Phone Auth ID token' })
  @ApiOkResponse({ description: 'Verified phone number saved.', type: UserProfileResponseDto })
  @ApiConflictResponse({ description: 'Phone number already registered by another user.' })
  async registerVerifiedPhone(
    @Req() req: any,
    @Body() updatePhoneDto: UpdatePhoneDto,
  ): Promise<UserProfileResponseDto> {
    return this.usersService.registerVerifiedPhone(req.user.id, updatePhoneDto.idToken);
  }

  // Endpoint for profile image upload
  @Post('me/profile-image')
  @ApiOperation({
    summary: "Upload or update the current user's profile image",
  })
  @ApiConsumes('multipart/form-data') // Indicate form data consumption
  @ApiBody({
    description: 'Profile image file (jpg, jpeg, png, gif)',
    schema: {
      type: 'object',
      properties: {
        image: { // Must match the field name in DynamicFileInterceptor
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiOkResponse({
    description: 'Profile image uploaded successfully.',
    type: UserProfileResponseDto, // Use imported DTO
  })
  @ApiBadRequestResponse({
    description: 'Invalid file type or other upload error.',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @ApiNotFoundResponse({ description: 'User not found.' })
  @HttpCode(HttpStatus.OK)
  // Use the updated DynamicFileInterceptor with fileType 'profile'
  @UseInterceptors(DynamicFileInterceptor('image', 'profile', {
    // Define the file filter inline here
    fileFilter: (req, file, cb) => {
      console.log('[FileFilter] Received file:', file); // Log the file object in filter
      if (
        !file.originalname ||
        !file.originalname.match(/\.(jpg|jpeg|png|gif|webp)$/i)
      ) {
        console.error('[FileFilter] File rejected:', file.originalname);
        return cb(new BadRequestException('Only image files are allowed!'), false); // Use BadRequestException
      }
      console.log('[FileFilter] File accepted:', file.originalname);
      cb(null, true);
    },
    limits: { fileSize: 10 * 1024 * 1024 },
  }))
  async uploadProfileImage(
    @Req() req: any,
    @UploadedFile() file: Express.Multer.File, // Inject the uploaded file
  ): Promise<UserProfileResponseDto> { // Use imported DTO
    // Enhanced logging
    this.loggingService.info(
      '--- Upload Profile Image Start ---',
      {},
      this.logSource,
    );
    // Use JSON.stringify for potentially complex objects in logs
    this.loggingService.info(
      'UploadedFile object:',
      { file: JSON.stringify(file) },
      this.logSource,
    );

    if (!file) {
      this.loggingService.error(
        'File object was NULL or UNDEFINED in uploadProfileImage',
        {},
        this.logSource,
      );
      // Use specific NestJS exceptions
      throw new BadRequestException('File upload failed or no file provided.');
    }

    // Add a specific check for the filename property
    if (!file.filename) {
      this.loggingService.error(
        'File object received, but file.filename is missing!',
        { file: JSON.stringify(file) },
        this.logSource,
      );
      throw new InternalServerErrorException(
        'File processing error: filename missing.',
      );
    }

    const userId = req.user.id; // Correctly extract user ID from req.user.id
    this.loggingService.info(
      'Uploading profile image for userId:',
      { userId },
      this.logSource,
    );
    // Construct the URL including the userId subfolder
    const imageUrl = `/uploads/profile-images/${userId}/${file.filename}`;
    this.loggingService.info(
      'Constructed image URL with userId subfolder',
      { imageUrl },
      this.logSource,
    );
    return await this.usersService.updateProfileImage(userId, imageUrl);
  }

  // Endpoint to get the current user's profile image URL
  @Get('me/profile')
  @ApiOperation({
    summary: "Get the current user's profile information", // Update summary
  })
  @ApiOkResponse({
    description: "Returns the user's profile information.", // Update description
    type: UserProfileResponseDto, // Use imported DTO
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @ApiNotFoundResponse({ description: 'User not found.' })
  @HttpCode(HttpStatus.OK)
  async getProfile(
    @Req() req: any, // Use 'any' for now
  ): Promise<UserProfileResponseDto> { // Use imported DTO
    const userId = req.user.id; // Correctly extract user ID from req.user.id
    this.loggingService.info(
      'Getting profile for userId:',
      { userId },
      this.logSource,
    ); // Log extracted userId
    return await this.usersService.getProfile(userId); // Call renamed service method
  }

  // Endpoint to search user by phone number
  @Get('search/phone')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 20, windowMs: 60_000, keyBy: 'userOrIp' })
  @ApiOperation({ summary: 'Search for a user by phone number' })
  @ApiQuery({ name: 'phone', description: 'Phone number to search for', type: String, required: true })
  @ApiOkResponse({ description: 'User found.', type: UserProfileResponseDto }) // Use imported DTO
  @ApiNotFoundResponse({ description: 'User not found with the provided phone number.' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @HttpCode(HttpStatus.OK)
  async searchUserByPhone(
    @Query('phone') phone: string,
    @Req() req: any,
  ): Promise<UserProfileResponseDto> {
    this.loggingService.info('Searching user by phone', { phone }, this.logSource);
    if (!phone) {
      throw new BadRequestException('Phone number query parameter is required.');
    }
    const user = await this.usersService.findUserByPhoneNumber(phone);
    if (!user) {
      throw new NotFoundException('User not found with this phone number.');
    }
    if (req?.user?.id && user.id !== req.user.id) {
      const blocked = await this.usersService.isAnyBlockBetween(req.user.id, user.id);
      if (blocked) {
        throw new NotFoundException('User not found with this phone number.');
      }
    }
    // Return minimal profile only (do not expose private email or legal name in phone search)
    return {
      id: user.id,
      email: '',
      userId: user.userId ?? null,
      nickname: user.nickname,
      statusMessage: user.statusMessage,
      profileImageUrl: user.profileImageUrl,
    };
  }

  // Endpoint to delete the current user's account
  @Delete('me')
  @ApiOperation({ summary: "Delete the current user's account" })
  @ApiNoContentResponse({ description: 'Account deleted successfully.' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @ApiNotFoundResponse({ description: 'User not found.' })
  @HttpCode(HttpStatus.NO_CONTENT) // Use 204 No Content for successful deletion
  async deleteAccount(@Req() req: any): Promise<void> {
    const userId = req.user.id;
    this.loggingService.info('Attempting to delete account for userId:', { userId }, this.logSource);
    await this.usersService.deleteAccount(userId);
    // No content is returned on success
  }
}
