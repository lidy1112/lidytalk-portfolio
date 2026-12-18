import {
  Controller,
  Post,
  Body,
  Get,
  Query,
  HttpCode,
  HttpStatus,
  UsePipes,
  ValidationPipe,
  Res,
  HttpException,
  UseGuards,
  Req,
  UnauthorizedException, // Import UnauthorizedException
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBody,
  ApiQuery,
  ApiResponse,
  ApiOkResponse,
  ApiNoContentResponse,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiUnauthorizedResponse,
  ApiNotFoundResponse,
  ApiInternalServerErrorResponse,
  ApiProperty,
  ApiBearerAuth,
  ApiForbiddenResponse, // Import ApiForbiddenResponse here
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { RequestVerificationDto } from './dto/request-verification.dto';
import { RequestPasswordResetDto } from './dto/request-password-reset.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { DeleteAccountDto } from './dto/delete-account.dto'; // Import DeleteAccountDto
import { RegisterDto } from './dto/register.dto';
import { SocialLoginDto, SocialTokenDto } from './dto/social.dto';
import { LoginDto } from './dto/login.dto';
import { Response, Request } from 'express';
import { User } from '../users/entities/user.entity';
import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator'; // Add IsNotEmpty, IsString here
import { DEVICE_TYPES } from './device-type';
import { I18nService } from '../common/services/i18n.service';
import { I18nContext } from 'nestjs-i18n';
import { CheckUserIdDto } from './dto/check-userid.dto';
import { RateLimit, RateLimitGuard } from '../common/guards/rate-limit.guard';

// Define interface for Request with user property
interface RequestWithUser extends Request {
  user: Omit<User, 'password' | 'hashedRefreshToken'> & {
    currentDeviceType?: string;
    currentSessionId?: string;
  };
}

// Define a type for the login response payload
class LoginResponse {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken: string; // Changed from access_token

  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  refreshToken: string;
}

// Define a type for the refresh token response payload
class RefreshResponse {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken: string;
}

// Define a type for the register response payload (excluding sensitive fields)
class RegisterResponse implements Omit<User, 'password' | 'hashedRefreshToken'> {
  @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef' })
  id: string;
  @ApiProperty({ example: 'user@example.com' })
  email: string;
  @ApiProperty({ example: '8201012345678', required: false }) // Use normalized format
  phone?: string;
  @ApiProperty({ example: 'Hong Gildong', required: false })
  name?: string;
  @ApiProperty({ example: 'gildong_hong', required: false })
  nickname?: string;
  @ApiProperty({ example: true })
  isEmailVerified: boolean;
  @ApiProperty({ example: null, required: false })
  emailVerificationToken?: string;
  @ApiProperty({ example: null, required: false })
  emailVerificationExpires?: Date;
  @ApiProperty({ example: '/uploads/profile-images/default.png', required: false }) // Add profile image URL
  profileImageUrl?: string;
  @ApiProperty({ example: 'Hello!', required: false }) // Add status message
  statusMessage?: string;
  @ApiProperty()
  createdAt: Date;
  @ApiProperty()
  updatedAt: Date;
}

// Define a type for the verification status response payload
class VerificationStatusResponse {
  @ApiProperty({ example: true })
  isVerified: boolean;
}

// Define a DTO for the query parameter to enable validation
class EmailQueryDto {
  @IsEmail()
  @ApiProperty({
    description: 'The email address to check verification status for.',
    example: 'user@example.com',
  })
  email: string;
}

// Define a DTO for the refresh token request body
class RefreshTokenDto {
    @ApiProperty({ description: 'The refresh token.'})
    @IsNotEmpty()
    @IsString()
    refreshToken: string;

    @ApiProperty({ required: false, enum: DEVICE_TYPES })
    @IsOptional()
    @IsIn(DEVICE_TYPES)
    deviceType?: string;
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly i18nService: I18nService
  ) {}

  @Get('check-userid')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 30, windowMs: 60_000, keyBy: 'ip' })
  @ApiOperation({ summary: 'Check if a userId is available' })
  @ApiQuery({ name: 'userId', required: true, type: String, description: 'User-chosen ID to check (3–30 chars, letters/numbers/._-).' })
  @ApiOkResponse({ description: 'Returns whether the userId is available.' })
  @ApiBadRequestResponse({ description: 'Invalid userId format or missing userId.' })
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async checkUserId(@Query() query: CheckUserIdDto): Promise<{ available: boolean }> {
    return this.authService.checkUserIdAvailability(query.userId);
  }

  @Post('request-verification')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 5, windowMs: 60_000, keyBy: 'ip' })
  @ApiOperation({ summary: 'Request email verification' })
  @ApiBody({ type: RequestVerificationDto })
  @ApiNoContentResponse({ description: 'Verification email sent successfully.' })
  @ApiConflictResponse({ description: 'Email already verified.' })
  @ApiInternalServerErrorResponse({ description: 'Failed to send verification email.' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async requestEmailVerification(@Body() requestVerificationDto: RequestVerificationDto): Promise<void> {
    await this.authService.requestEmailVerification(requestVerificationDto);
  }

  @Get('verify-email')
  @ApiOperation({ summary: 'Verify email address' })
  @ApiQuery({ name: 'token', required: true, type: String })
  @ApiQuery({ name: 'lang', required: false, type: String, description: 'Language code (en or ko)' })
  @ApiResponse({ status: 302, description: 'Redirects to frontend verification status page.' })
  @ApiBadRequestResponse({ description: 'Invalid or expired verification token or missing token.' })
  @ApiConflictResponse({ description: 'Email is already verified.' })
  @ApiInternalServerErrorResponse({ description: 'Failed to verify email.' })
  async verifyEmail(
    @Query('token') token: string, 
    @Query('lang') lang: string,
    @Res() res: Response
  ): Promise<void> {
    // Get the current language from the query parameter or the I18nContext
    const currentLang = lang || I18nContext.current()?.lang || 'en';

    if (!token) {
      return res.redirect(`/verification-failed.html?error=missing_token&lang=${currentLang}`);
    }
    try {
      await this.authService.verifyEmail(token);
      res.redirect(`/verification-success.html?lang=${currentLang}`);
    } catch (error) {
      let errorQuery = 'unknown_error';
      if (error instanceof HttpException) {
        const status = error.getStatus();
        if (status === Number(HttpStatus.BAD_REQUEST)) {
          errorQuery = 'invalid_or_expired_token';
        } else if (status === Number(HttpStatus.CONFLICT)) {
          errorQuery = 'email_already_verified';
        }
      }
      res.redirect(`/verification-failed.html?error=${errorQuery}&lang=${currentLang}`);
    }
  }

  @Post('register')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 10, windowMs: 60_000, keyBy: 'ip' })
  @ApiOperation({ summary: 'Register a new user' })
  @ApiBody({ type: RegisterDto })
  @ApiOkResponse({ description: 'User registered successfully.', type: RegisterResponse })
  @ApiNotFoundResponse({ description: 'User not found (email not pre-verified).' })
  @ApiUnauthorizedResponse({ description: 'Email not verified.' })
  @ApiConflictResponse({ description: 'User already registered or nickname/email is taken.' })
  @ApiInternalServerErrorResponse({ description: 'Failed to register user.' })
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async register(@Body() registerDto: RegisterDto): Promise<Omit<User, 'password' | 'hashedRefreshToken'>> {
    return this.authService.register(registerDto);
  }

  @Post('login')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 15, windowMs: 60_000, keyBy: 'ip' })
  @ApiOperation({ summary: 'User login' })
  @ApiBody({ type: LoginDto })
  @ApiOkResponse({ description: 'Login successful, tokens returned.', type: LoginResponse }) // Updated response type
  @ApiUnauthorizedResponse({ description: 'Invalid credentials.' })
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async login(@Body() loginDto: LoginDto): Promise<{ accessToken: string; refreshToken: string }> { // Updated return type
    return this.authService.login(loginDto);
  }

  @Post('refresh')
  @ApiOperation({ summary: 'Refresh access token' })
  @ApiBody({ type: RefreshTokenDto }) // Use the new DTO
  @ApiOkResponse({ description: 'Access token refreshed successfully.', type: RefreshResponse })
  @ApiUnauthorizedResponse({ description: 'Invalid or expired refresh token.' })
  @ApiForbiddenResponse({ description: 'Access Denied (e.g., token mismatch or revoked).' }) // Add Forbidden response
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async refresh(@Body() refreshTokenDto: RefreshTokenDto, @Req() req: Request): Promise<{ accessToken: string }> {
      // Note: We might need a separate RefreshTokenGuard later if we want to validate the refresh token structure/payload before hitting the service
      // For now, the service handles validation. We extract userId from the *access* token if available,
      // but the primary validation relies on the refresh token itself in the service.
      // A more robust approach might involve a dedicated RefreshTokenStrategy.

      // Attempt to get userId from access token if present (e.g., for logging), but don't require it for refresh
      const authHeader = req.headers.authorization;
      let userIdFromAccessToken: string | undefined;
      if (authHeader && authHeader.startsWith('Bearer ')) {
          try {
              // Use a temporary service instance or inject JwtService directly if needed
              // This is just for potential logging, not strict validation here
              // const payload = this.jwtService.decode(authHeader.substring(7));
              // userIdFromAccessToken = payload?.sub;
          } catch (e) { /* Ignore errors decoding potentially expired access token */ }
      }

      // Pass the refresh token from the body to the service
      // The service will validate the refresh token against the stored hash and user ID
      // We need the user ID associated with the refresh token. How do we get it?
      // Option 1: Include userId in refresh token payload (less common, couples tokens)
      // Option 2: Require userId in the request body (less secure, client could send wrong ID)
      // The service now handles token verification and user lookup internally
      return this.authService.refreshToken(refreshTokenDto.refreshToken, refreshTokenDto.deviceType);
  }

  @Get('verification-status')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 30, windowMs: 60_000, keyBy: 'ip' })
  @ApiOperation({ summary: 'Check email verification status' })
  @ApiQuery({ name: 'email', required: true, type: String, example: 'user@example.com' })
  @ApiOkResponse({ description: 'Returns the verification status of the email.', type: VerificationStatusResponse })
  @ApiBadRequestResponse({ description: 'Invalid email format provided.' })
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }))
  async getEmailVerificationStatus(
    @Query() query: EmailQueryDto,
  ): Promise<{ isVerified: boolean; bounced?: boolean; bounceCode?: string }> {
    return this.authService.checkEmailVerificationStatus(query.email);
  }

  @Post('ses-events')
  @ApiOperation({ summary: 'Receive Amazon SES bounce notifications via AWS SNS' })
  @HttpCode(HttpStatus.OK)
  async handleSesEvents(@Body() body: unknown): Promise<{ handled: boolean }> {
    return this.authService.handleSesEventNotification(body);
  }

  @Post('social')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 15, windowMs: 60_000, keyBy: 'ip' })
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  socialLogin(@Body() dto: SocialLoginDto) {
    return this.authService.socialLogin(dto);
  }

  @Post('social/link')
  @UseGuards(AuthGuard('jwt'))
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  linkSocial(@Req() req: RequestWithUser, @Body() dto: SocialTokenDto) {
    return this.authService.linkSocial(req.user.id, dto.idToken);
  }

  @Post('logout')
  @ApiOperation({ summary: 'User logout' })
  @ApiBearerAuth()
  @ApiNoContentResponse({ description: 'Logout successful (refresh token revoked).' }) // Updated description
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @UseGuards(AuthGuard('jwt'))
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Req() req: RequestWithUser): Promise<void> { // Use RequestWithUser
    // Call the service to clear only this device's session if present
    await this.authService.logout(
      req.user.id,
      (req.user as any).currentDeviceType,
      (req.user as any).currentSessionId,
    );
  }

  // --- Password Reset Endpoints ---

  @Post('request-password-reset')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 5, windowMs: 60_000, keyBy: 'ip' })
  @ApiOperation({ summary: 'Request password reset email' })
  @ApiBody({ type: RequestPasswordResetDto })
  @ApiNoContentResponse({ description: 'Password reset email sent successfully (or email not found, for security).' })
  @ApiResponse({ status: 422, description: 'Recipient mailbox full or address rejected (bounce).' })
  @ApiInternalServerErrorResponse({ description: 'Failed to process password reset request.' }) // Avoid revealing too much
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async requestPasswordReset(@Body() requestPasswordResetDto: RequestPasswordResetDto): Promise<void> {
    // Service handles not revealing email existence
    await this.authService.requestPasswordReset(requestPasswordResetDto);
  }

  @Post('reset-password')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 10, windowMs: 60_000, keyBy: 'ip' })
  @ApiOperation({ summary: 'Reset password using token' })
  @ApiBody({ type: ResetPasswordDto })
  @ApiNoContentResponse({ description: 'Password reset successfully.' })
  @ApiBadRequestResponse({ description: 'Invalid or expired password reset token, or invalid new password.' })
  @ApiInternalServerErrorResponse({ description: 'Failed to reset password.' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async resetPassword(@Body() resetPasswordDto: ResetPasswordDto): Promise<void> {
    await this.authService.resetPassword(resetPasswordDto);
  }

  @Post('change-password')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Change password for signed-in user' })
  @ApiBody({ type: ChangePasswordDto })
  @ApiNoContentResponse({ description: 'Password changed successfully.' })
  @ApiUnauthorizedResponse({ description: 'Current password is incorrect.' })
  @ApiBadRequestResponse({ description: 'Invalid new password.' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async changePassword(
    @Req() req: RequestWithUser,
    @Body() changePasswordDto: ChangePasswordDto,
  ): Promise<void> {
    await this.authService.changePassword(
      req.user.id,
      changePasswordDto,
      req.user.currentSessionId,
    );
  }

  // --- Account Deletion Endpoint ---

  @Post('delete-account')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 5, windowMs: 60_000, keyBy: 'ip' })
  @ApiOperation({ summary: 'Delete user account' })
  @ApiBody({ type: DeleteAccountDto })
  @ApiNoContentResponse({ description: 'Account deleted successfully.' })
  @ApiUnauthorizedResponse({ description: 'Invalid email or password.' })
  @ApiInternalServerErrorResponse({ description: 'Failed to delete account due to a server error.' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async deleteAccount(@Body() deleteAccountDto: DeleteAccountDto): Promise<void> {
    // This endpoint is public but requires correct credentials for the specific account
    await this.authService.deleteAccount(deleteAccountDto);
  }
}

// Import missing decorators used in the code
// import { IsNotEmpty, IsString } from 'class-validator';
// import { ApiForbiddenResponse } from '@nestjs/swagger'; // Remove from here
