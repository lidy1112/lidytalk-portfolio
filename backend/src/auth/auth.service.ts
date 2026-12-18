import {
  Injectable,
  Optional,
  ConflictException,
  NotFoundException,
  BadRequestException,
  HttpException,
  InternalServerErrorException,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThan, Not, DataSource, FindOptionsWhere, IsNull } from 'typeorm'; // Import DataSource and IsNull
import { User } from '../users/entities/user.entity';
import { DeletedUser } from '../users/entities/deleted-user.entity'; // Import DeletedUser
import { UserSession } from './entities/user-session.entity';
import { DeviceType, normalizeDeviceType } from './device-type';
import { SessionEventsService } from '../common/services/session-events.service';
import { NotificationLog } from '../notifications/entities/notification.entity'; // Import NotificationLog
import { MailerService } from '@nestjs-modules/mailer';
import { ConfigService } from '@nestjs/config';
import { v4 as uuidv4 } from 'uuid';
import { getAuth, DecodedIdToken } from 'firebase-admin/auth';
import { SocialLoginDto } from './dto/social.dto';
import { randomBytes } from 'node:crypto';
import { rm } from 'node:fs/promises';
import * as https from 'node:https';
import { join } from 'node:path';
import * as bcrypt from 'bcrypt';
import { Friend } from '../friends/entities/friend.entity';
import { RequestVerificationDto } from './dto/request-verification.dto';
import { RequestPasswordResetDto } from './dto/request-password-reset.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { DeleteAccountDto } from './dto/delete-account.dto'; // Import DeleteAccountDto
import { RegisterDto } from './dto/register.dto';
import { LoggingService } from '../logging/logging.service';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { LoginDto } from './dto/login.dto';
import { getPhoneLookupCandidates, normalizePhoneNumber } from '../common/utils/phone-number.util';
import { JwtPayload } from './strategies/jwt.strategy'; // Import JwtPayload
import { ModuleRef } from '@nestjs/core';
import { I18nService } from '../common/services/i18n.service';
import { I18nContext } from 'nestjs-i18n';
import { PracticeBotService } from '../chatrooms/practice-bot.service';
import type { FriendsService } from '../friends/friends.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { getLocalizedEmailCopy } from '../common/i18n/email-labels';
import { normalizeNotificationLocale } from '../common/i18n/push-notification-labels';
import { RedisStateService } from '../common/services/redis-state.service';
import {
  assertDeliverableEmailDomain,
  assertSendMailAccepted,
  classifyMailDeliveryError,
  classifySesBounceSubType,
  MailDeliveryErrorCode,
  toMailHttpException,
} from './mail-error.util';
import { SnsCertFetcher, verifySnsMessageSignature } from './sns-signature.verifier';

interface MailBounceRecord {
  code: MailDeliveryErrorCode;
  message: string;
  at: string;
}

@Injectable()
export class AuthService {
  private readonly recentMailBounces = new Map<string, MailBounceRecord>();

  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(DeletedUser) // Inject DeletedUserRepository
    private deletedUserRepository: Repository<DeletedUser>,
    private readonly mailerService: MailerService,
    private readonly configService: ConfigService,
    private readonly dataSource: DataSource, // Inject DataSource
    private readonly loggingService: LoggingService,
    private readonly jwtService: JwtService,
    private readonly i18nService: I18nService,
    @Optional()
    @InjectRepository(UserSession)
    private readonly userSessionRepository?: Repository<UserSession>,
    @Optional()
    private readonly sessionEventsService?: SessionEventsService,
    @Optional()
    private readonly moduleRef?: ModuleRef,
    @Optional()
    private readonly redisStateService?: RedisStateService,
    @Optional()
    private readonly subscriptionsService?: SubscriptionsService,
  ) {}

  private mailBounceKey(email: string): string {
    return `mail:bounce:${email.trim().toLowerCase()}`;
  }

  private async recordMailBounce(
    email: string,
    code: MailDeliveryErrorCode,
    message: string,
  ): Promise<void> {
    const key = this.mailBounceKey(email);
    const record: MailBounceRecord = {
      code,
      message,
      at: new Date().toISOString(),
    };
    this.recentMailBounces.set(key, record);
    await this.redisStateService?.setJson(key, record, 900);
  }

  private async clearMailBounce(email: string): Promise<void> {
    const key = this.mailBounceKey(email);
    this.recentMailBounces.delete(key);
    if (this.redisStateService?.isReady()) {
      await this.redisStateService.setString(key, '', 1);
    }
  }

  private async getRecentMailBounce(email: string): Promise<MailBounceRecord | null> {
    const key = this.mailBounceKey(email);
    const cached = await this.redisStateService?.getJson<MailBounceRecord>(key);
    if (cached && cached.code) return cached;
    return this.recentMailBounces.get(key) ?? null;
  }

  private welcomePracticeUser(user: User): void {
    try {
      const botService = this.moduleRef?.get(PracticeBotService, { strict: false });
      void botService?.welcomeNewUser(user);
    } catch {
      /* PracticeBotService is optional in isolated auth tests. */
    }
  }

  private notifyRegisteredFriendOwners(user: User): void {
    if (!user.phone) {
      return;
    }
    try {
      // Lazy-load FriendsService constructor to keep AuthModule -> UsersModule CJS graph acyclic.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { FriendsService: FriendsServiceClass } = require('../friends/friends.service') as {
        FriendsService: typeof FriendsService;
      };
      const friendsService = this.moduleRef?.get(FriendsServiceClass, { strict: false });
      void friendsService?.reconcileAndNotifyRegisteredUser(user).catch((err: unknown) => {
        this.loggingService.warn(
          'Failed to reconcile friends for registered user',
          { userId: user.id, error: err instanceof Error ? err.message : String(err) },
          this.logSource,
        );
      });
    } catch {
      /* FriendsService is optional in isolated auth tests. */
    }
  }

  private async grantInviteLinkReferral(user: User, invitedBy?: string): Promise<void> {
    const cleaned = invitedBy?.trim().replace(/^@+/, '');
    if (!cleaned || !this.subscriptionsService) {
      return;
    }
    try {
      await this.subscriptionsService.grantReferralReward({
        inviterHandle: cleaned,
        inviteeUser: user,
        source: 'invite_link',
      });
    } catch (err: unknown) {
      this.loggingService.warn(
        'Failed to grant invite-link referral reward',
        { userId: user.id, error: err instanceof Error ? err.message : String(err) },
        this.logSource,
      );
    }
  }

  private readonly logSource = 'AuthService';

  // --- Helper method to generate tokens ---
  private async generateTokens(
    user: Omit<User, 'password'>,
    session?: { sid: string; deviceType: DeviceType },
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const accessTokenPayload: JwtPayload = {
      sub: user.id,
      email: user.email,
      ...(session ? { sid: session.sid, deviceType: session.deviceType } : {}),
    };
    const refreshTokenPayload: JwtPayload = {
      sub: user.id,
      email: user.email,
      ...(session ? { sid: session.sid, deviceType: session.deviceType } : {}),
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(accessTokenPayload, {
        secret: this.configService.get<string>('JWT_SECRET'),
        expiresIn: this.configService.get<JwtSignOptions['expiresIn']>('JWT_EXPIRATION_TIME', '3600s'),
      }),
      this.jwtService.signAsync(refreshTokenPayload, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'), // Use separate secret
        expiresIn: this.configService.get<JwtSignOptions['expiresIn']>('JWT_REFRESH_EXPIRATION_TIME', '7d'), // Use separate expiration
      }),
    ]);

    return { accessToken, refreshToken };
  }

  // --- Helper method to issue per-device session tokens (1 active session per deviceType) ---
  private async issueSessionTokens(
    user: Omit<User, 'password'>,
    rawDeviceType?: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const deviceType = normalizeDeviceType(rawDeviceType);
    const sid = uuidv4();
    const tokens = await this.generateTokens(user, { sid, deviceType });
    const hashedRefreshToken = await bcrypt.hash(tokens.refreshToken, 10);

    if (this.userSessionRepository) {
      const existing = await this.userSessionRepository.findOne({
        where: { userId: user.id, deviceType },
      });
      if (existing) {
        existing.sessionTokenId = sid;
        existing.hashedRefreshToken = hashedRefreshToken;
        existing.fcmToken = null;
        existing.voipToken = null;
        await this.userSessionRepository.save(existing);
        if (deviceType === 'phone') {
          await this.userRepository.update(user.id, { fcmToken: null as any });
        }
      } else {
        await this.userSessionRepository.save(
          this.userSessionRepository.create({
            userId: user.id,
            deviceType,
            sessionTokenId: sid,
            hashedRefreshToken,
          }),
        );
      }
      this.sessionEventsService?.notifySessionReplaced({
        userId: user.id,
        deviceType,
        activeSessionId: sid,
      });
    } else {
      await this.userRepository.update(user.id, { hashedRefreshToken });
    }

    this.loggingService.info(
      'Issued device session tokens',
      { userId: user.id, deviceType, sid },
      this.logSource,
    );
    return tokens;
  }

  // --- Email Verification ---
  async requestEmailVerification(requestVerificationDto: RequestVerificationDto): Promise<void> {
    const { email, locale } = requestVerificationDto;
    this.loggingService.info('Email verification requested', { email, locale }, this.logSource);
    await assertDeliverableEmailDomain(email);
    const verificationToken = await this.dataSource.transaction(async manager => {
      const users = manager.getRepository(User);
      await users.createQueryBuilder().insert().values({ email }).orIgnore().execute();
      const user = await users.findOneOrFail({
        where: { email },
        lock: { mode: 'pessimistic_write' },
      });
      if (user.password) {
        throw new ConflictException(this.i18nService.translate('auth.registration.emailTaken'));
      }
      // A resend within the same verification window must not invalidate the link
      // or undo a successful click, even if the two requests overlap.
      if (user.emailVerificationToken && user.emailVerificationExpires &&
          user.emailVerificationExpires.getTime() > Date.now()) {
        return user.emailVerificationToken;
      }
      const token = uuidv4();
      await users.update(user.id, {
        emailVerificationToken: token,
        emailVerificationExpires: new Date(Date.now() + 60 * 60 * 1000),
        isEmailVerified: false,
      });
      return token;
    });

    try {
      const baseUrl = this.configService.get<string>('app.appUrl'); // Use namespaced config
      const { locale: resolvedLocale, webLang, dir, copy } = getLocalizedEmailCopy(locale);
      const verificationUrl = `${baseUrl}/auth/verify-email?token=${verificationToken}&lang=${encodeURIComponent(webLang)}`;

      const mailResult = await this.mailerService.sendMail({
        to: email,
        subject: copy.verifySubject,
        template: './verification-localized',
        context: {
          lang: webLang,
          dir,
          subject: copy.verifySubject,
          heading: copy.verifyHeading,
          greeting: copy.verifyGreeting,
          bodyText: copy.verifyBody,
          ctaText: copy.verifyCta,
          expiryText: copy.verifyExpiry,
          ignoreText: copy.verifyIgnore,
          teamSignoff: copy.teamSignoff,
          verificationUrl,
          locale: resolvedLocale,
        },
      });
      assertSendMailAccepted(mailResult);
      await this.clearMailBounce(email);
    } catch (error: unknown) {
      console.error('Error during email verification request:', error);
      const classified = classifyMailDeliveryError(error);
      await this.recordMailBounce(email, classified.code, classified.message);
      this.loggingService.error(
        'Failed to send verification email',
        {
          email,
          locale,
          code: classified.code,
          smtpCode: classified.smtpCode,
          command: classified.command,
          rejectedRecipients: classified.rejectedRecipients,
          error: classified.rawMessage,
        },
        this.logSource,
      );
      if (error instanceof HttpException) {
        throw error;
      }
      throw toMailHttpException(classified);
    }
    this.loggingService.info('Verification email sent successfully', { email, locale }, this.logSource);
  }

  async verifyEmail(token: string): Promise<User> {
    return this.dataSource.transaction(async manager => {
      const users = manager.getRepository(User);
      const user = await users.findOne({
        where: { emailVerificationToken: token, emailVerificationExpires: MoreThan(new Date()) },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) throw new BadRequestException('Invalid or expired verification token.');
      if (!user.isEmailVerified) {
        await users.update(user.id, { isEmailVerified: true });
        user.isEmailVerified = true;
      }
      return user;
    });
  }

  // --- Registration ---
  async register(registerDto: RegisterDto): Promise<Omit<User, 'password' | 'hashedRefreshToken'>> {
    const { email, phone, name, nickname, password, userId } = registerDto;
    this.loggingService.info('Registration attempt', { email, nickname, userId }, this.logSource);

    // --- Pre-checks for existing email and phone ---
    const normalizedPhone = normalizePhoneNumber(phone);
    const phoneCandidates = normalizedPhone ? getPhoneLookupCandidates(normalizedPhone) : [];

    // Check if email OR phone already exists for a *registered* user (has password)
    const existingUserConditions: FindOptionsWhere<User>[] = [];
    // Check for registered user (password IS NOT NULL)
    existingUserConditions.push({ email, password: Not(IsNull()) });
    for (const candidate of phoneCandidates) {
      existingUserConditions.push({ phone: candidate, password: Not(IsNull()) });
    }

    const existingRegisteredUser = await this.userRepository.findOne({ where: existingUserConditions });

    if (existingRegisteredUser) {
      if (existingRegisteredUser.email === email) {
        this.loggingService.warn('Registration attempt for already registered email', { email }, this.logSource);
        const errorMessage = this.i18nService.translate('auth.registration.emailTaken');
        throw new ConflictException(errorMessage);
      } else if (existingRegisteredUser.phone && phoneCandidates.includes(existingRegisteredUser.phone)) {
        this.loggingService.warn('Registration attempt with already registered phone number', { phone }, this.logSource);
        const errorMessage = this.i18nService.translate('auth.registration.phoneTaken');
        throw new ConflictException(errorMessage);
      }
    }
    // --- End Pre-checks ---

    // Find the user record created during email verification
    const user = await this.userRepository.findOneBy({ email });

    if (!user) {
      this.loggingService.error('Registration attempt for non-existent user', { email }, this.logSource);
      const errorMessage = this.i18nService.translate('auth.registration.userNotFound');
      throw new NotFoundException(errorMessage);
    }
    if (!user.isEmailVerified || (user.emailVerificationExpires && user.emailVerificationExpires.getTime() <= Date.now())) {
      this.loggingService.warn('Registration attempt with unverified email', { email }, this.logSource);
      const errorMessage = this.i18nService.translate('auth.registration.emailNotVerified');
      throw new UnauthorizedException(errorMessage);
    }
    if (user.password) {
      this.loggingService.warn('Registration attempt for already registered user', { email }, this.logSource);
      const errorMessage = this.i18nService.translate('auth.registration.alreadyRegistered');
      throw new ConflictException(errorMessage);
    }

    const existingNickname = await this.userRepository.findOne({ where: { nickname, id: Not(user.id) } });
    if (existingNickname) {
      this.loggingService.warn('Registration attempt with taken nickname', { email, nickname }, this.logSource);
      const errorMessage = this.i18nService.translate('auth.registration.nicknameTaken');
      throw new ConflictException(errorMessage);
    }

    // Check userId uniqueness if provided
    const trimmedUserId = userId?.trim();
    if (trimmedUserId) {
      const existingUserId = await this.userRepository.findOne({ where: { userId: trimmedUserId, id: Not(user.id) } });
      if (existingUserId) {
        this.loggingService.warn('Registration attempt with taken userId', { email, userId: trimmedUserId }, this.logSource);
        const errorMessage = this.i18nService.translate('auth.registration.userIdTaken');
        throw new ConflictException(errorMessage);
      }
    }

    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    user.phone = normalizedPhone ?? undefined;
    user.name = name;
    user.nickname = nickname;
    user.userId = trimmedUserId ?? undefined;
    user.password = hashedPassword;

    try {
      await this.userRepository.save(user);
      await this.grantInviteLinkReferral(user, registerDto.invitedBy);
      this.welcomePracticeUser(user);
      this.notifyRegisteredFriendOwners(user);
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password: _, hashedRefreshToken: __, ...result } = user; // Exclude sensitive fields
      this.loggingService.info('User registered successfully', { email, userId: user.id }, this.logSource);
      return result;
    } catch (error: unknown) {
       // ... (existing error handling) ...
       if (error && typeof error === 'object' && 'code' in error && (error as any).code === 'ER_DUP_ENTRY' && 'message' in error && typeof (error as any).message === 'string') {
         const message = (error as any).message as string;
         if (message.includes('users_nickname_key')) {
           this.loggingService.error('Nickname conflict during registration save', { email, nickname, error: message }, this.logSource);
           const errorMessage = this.i18nService.translate('auth.registration.nicknameTaken');
           throw new ConflictException(errorMessage);
         } else if (message.includes('users_email_key')) {
           this.loggingService.error('Email conflict during registration save (unexpected)', { email, error: message }, this.logSource);
           const errorMessage = this.i18nService.translate('auth.registration.emailTaken');
           throw new ConflictException(errorMessage);
         } else if (message.includes('IDX_users_userId_unique')) {
           this.loggingService.error('UserId conflict during registration save', { email, userId: trimmedUserId, error: message }, this.logSource);
           const errorMessage = this.i18nService.translate('auth.registration.userIdTaken');
           throw new ConflictException(errorMessage);
         }
       }
       const registerErrorMessage = error instanceof Error ? error.message : String(error);
       this.loggingService.error('Generic error during user registration save', { email, error: registerErrorMessage }, this.logSource);
       const errorMessage = this.i18nService.translate('auth.registration.genericError');
       throw new InternalServerErrorException(errorMessage);
    }
  }

  // --- Login ---
  async validateUser(email: string, pass: string): Promise<Omit<User, 'password' | 'hashedRefreshToken'> | null> {
    // ... (existing code remains the same, just return type adjusted) ...
    const user = await this.userRepository.findOneBy({ email });
    if (user && user.password) {
      const isMatch = await bcrypt.compare(pass, user.password);
      if (isMatch) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { password, hashedRefreshToken, ...result } = user; // Exclude sensitive fields
        return result;
      }
    }
    return null;
  }

  async login(loginDto: LoginDto): Promise<{ accessToken: string; refreshToken: string }> {
    const { email, password } = loginDto;
    this.loggingService.info('Login attempt', { email }, this.logSource);

    const user = await this.validateUser(email, password);
    if (!user) {
      this.loggingService.warn('Login failed: Invalid credentials', { email }, this.logSource);
      throw new UnauthorizedException('Invalid credentials');
    }

    // Issue per-device session tokens (keeps other device types active, replaces same device type)
    const tokens = await this.issueSessionTokens(user, loginDto.deviceType);

    this.loggingService.info('Login successful, tokens generated', { email, userId: user.id, deviceType: normalizeDeviceType(loginDto.deviceType) }, this.logSource);

    return tokens; // Return both tokens
  }

  private async socialIdentity(idToken: string) {
    let claims: DecodedIdToken;
    try {
      claims = await getAuth().verifyIdToken(idToken, true);
    } catch {
      throw new UnauthorizedException('INVALID_SOCIAL_TOKEN');
    }
    const provider = claims.firebase.sign_in_provider;
    if (provider !== 'apple.com' && provider !== 'google.com') {
      throw new UnauthorizedException('UNSUPPORTED_PROVIDER');
    }
    const ids = claims.firebase.identities[provider];
    if (!Array.isArray(ids) || ids.length !== 1 || typeof ids[0] !== 'string' || !ids[0]) {
      throw new UnauthorizedException('INVALID_SOCIAL_IDENTITY');
    }
    const column = provider === 'apple.com' ? 'appleSubject' as const : 'googleSubject' as const;
    return { column, subject: ids[0] as string, claims };
  }

  async socialLogin(dto: SocialLoginDto) {
    const { column, subject, claims } = await this.socialIdentity(dto.idToken);
    let user = await this.userRepository.findOneBy({ [column]: subject });
    if (!user) {
      if (!claims.email_verified || !claims.email) throw new UnauthorizedException('VERIFIED_EMAIL_REQUIRED');
      if (await this.userRepository.existsBy({ email: claims.email, password: Not(IsNull()) })) throw new ConflictException('LINK_EXISTING_ACCOUNT');
      if (!dto.nickname || !dto.userId) return { profileRequired: true };
      if (dto.nickname.trim().length < 2) throw new BadRequestException('INVALID_NICKNAME');
      // Clear any abandoned unverified signup placeholder with the same email before creating social account.
      await this.userRepository.delete({ email: claims.email, password: IsNull() });
      // Existing account queries use a non-null password hash to distinguish
      // registered users from unfinished email registrations.
      const password = await bcrypt.hash(randomBytes(32).toString('hex'), 10);
      try {
        user = await this.userRepository.save(this.userRepository.create({
          email: claims.email, nickname: dto.nickname.trim(), name: dto.nickname.trim(),
          userId: dto.userId, password, isEmailVerified: true, [column]: subject,
        }));
        await this.grantInviteLinkReferral(user, dto.invitedBy);
        this.welcomePracticeUser(user);
      } catch (e) {
        if (e?.code !== 'ER_DUP_ENTRY') throw e;
        user = await this.userRepository.findOneBy({ [column]: subject });
        if (!user) {
          if (await this.userRepository.existsBy({ email: claims.email, password: Not(IsNull()) })) throw new ConflictException('LINK_EXISTING_ACCOUNT');
          throw new ConflictException('PROFILE_TAKEN');
        }
      }
    }
    return this.issueSessionTokens(user, dto.deviceType);
  }

  async linkSocial(userId: string, idToken: string) {
    const { column, subject, claims } = await this.socialIdentity(idToken);
    if (Date.now() / 1000 - claims.auth_time > 300) throw new UnauthorizedException('RECENT_SIGN_IN_REQUIRED');
    try {
      const result = await this.userRepository.update(
        { id: userId, [column]: IsNull() }, { [column]: subject },
      );
      if (!result.affected && !await this.userRepository.existsBy({ id: userId, [column]: subject })) {
        throw new ConflictException('IDENTITY_ALREADY_LINKED');
      }
      return { provider: column === 'appleSubject' ? 'apple' : 'google' };
    } catch (e) {
      if (e?.code === 'ER_DUP_ENTRY') throw new ConflictException('IDENTITY_ALREADY_LINKED');
      throw e;
    }
  }

  // --- Refresh Token ---
  async refreshToken(refreshToken: string, rawDeviceType?: string): Promise<{ accessToken: string }> {
    this.loggingService.info('Refresh token attempt received', {}, this.logSource);

    // 1. Verify the refresh token using the refresh secret
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      });
    } catch (error) {
      this.loggingService.warn('Invalid or expired refresh token provided', { error: error.message }, this.logSource);
      throw new UnauthorizedException('Invalid or expired refresh token.');
    }

    const userId = payload.sub; // Extract userId from the validated payload
    this.loggingService.info('Refresh token validated for user', { userId }, this.logSource);

    const user = await this.userRepository.findOneBy({ id: userId });
    if (!user) {
      throw new ForbiddenException('Access Denied: User not found.');
    }

    if (payload.sid && this.userSessionRepository) {
      const deviceType = payload.deviceType
        ? normalizeDeviceType(payload.deviceType)
        : normalizeDeviceType(rawDeviceType);
      const session = await this.userSessionRepository.findOne({
        where: { userId, deviceType },
      });
      if (!session || session.sessionTokenId !== payload.sid || !session.hashedRefreshToken) {
        this.loggingService.warn('Refresh token session replaced or missing', { userId, deviceType }, this.logSource);
        throw new UnauthorizedException('SESSION_REPLACED');
      }
      const matches = await bcrypt.compare(refreshToken, session.hashedRefreshToken);
      if (!matches) {
        this.loggingService.warn('Refresh token mismatch for session', { userId, deviceType }, this.logSource);
        throw new ForbiddenException('Access Denied: Refresh token mismatch.');
      }
      const accessTokenPayload: JwtPayload = {
        sub: user.id,
        email: user.email,
        sid: session.sessionTokenId,
        deviceType: normalizeDeviceType(session.deviceType),
      };
      const newAccessToken = await this.jwtService.signAsync(accessTokenPayload, {
        secret: this.configService.get<string>('JWT_SECRET'),
        expiresIn: this.configService.get<JwtSignOptions['expiresIn']>('JWT_EXPIRATION_TIME', '3600s'),
      });
      return { accessToken: newAccessToken };
    }

    // Legacy fallback for tokens issued before per-device sessions
    if (!user.hashedRefreshToken) {
      this.loggingService.warn('Refresh token attempt for user without stored hash', { userId }, this.logSource);
      throw new ForbiddenException('Access Denied: No refresh token stored.');
    }

    // Compare the provided refresh token with the stored hash
    const isRefreshTokenMatching = await bcrypt.compare(refreshToken, user.hashedRefreshToken);
    if (!isRefreshTokenMatching) {
      this.loggingService.warn('Refresh token mismatch', { userId }, this.logSource);
      throw new ForbiddenException('Access Denied: Refresh token mismatch.');
    }

    // Generate a new access token (refresh token remains the same for now)
    const accessTokenPayload: JwtPayload = { sub: user.id, email: user.email };
    const newAccessToken = await this.jwtService.signAsync(accessTokenPayload, {
      secret: this.configService.get<string>('JWT_SECRET'),
      expiresIn: this.configService.get<JwtSignOptions['expiresIn']>('JWT_EXPIRATION_TIME', '3600s'),
    });

    this.loggingService.info('Access token refreshed successfully', { userId }, this.logSource);
    return { accessToken: newAccessToken };
  }

  // --- Logout ---
  async logout(userId: string, deviceType?: string, sessionId?: string): Promise<void> {
    this.loggingService.info('Logout attempt', { userId, deviceType }, this.logSource);
    if (this.userSessionRepository && deviceType && sessionId) {
      const normalizedDeviceType = normalizeDeviceType(deviceType);
      await this.userSessionRepository.delete({
        userId,
        deviceType: normalizedDeviceType,
        sessionTokenId: sessionId,
      });
      if (normalizedDeviceType === 'phone') {
        await this.userRepository.update(userId, { fcmToken: null as any });
      }
    } else {
      await this.userRepository.update(userId, {
        hashedRefreshToken: null,
        fcmToken: null,
      });
      if (this.userSessionRepository) {
        await this.userSessionRepository.delete({ userId });
      }
    }
    this.loggingService.info('User logged out successfully', { userId, deviceType }, this.logSource);
  }

  // --- Verification Status Check ---
  async checkEmailVerificationStatus(
    email: string,
  ): Promise<{ isVerified: boolean; bounced?: boolean; bounceCode?: MailDeliveryErrorCode }> {
    this.loggingService.info('Checking email verification status', { email }, this.logSource);
    const user = await this.userRepository.findOneBy({ email });
    if (!user) {
      this.loggingService.warn('Verification status check for non-existent user', { email }, this.logSource);
      const bounce = await this.getRecentMailBounce(email);
      return bounce
        ? { isVerified: false, bounced: true, bounceCode: bounce.code }
        : { isVerified: false };
    }
    const isVerified =
      user.isEmailVerified &&
      (Boolean(user.password) ||
        !user.emailVerificationExpires ||
        user.emailVerificationExpires.getTime() > Date.now());
    this.loggingService.info(
      'Email verification status check result',
      { email, isVerified },
      this.logSource,
    );
    if (isVerified) {
      await this.clearMailBounce(email);
      return { isVerified: true };
    }
    const bounce = await this.getRecentMailBounce(email);
    return bounce
      ? { isVerified: false, bounced: true, bounceCode: bounce.code }
      : { isVerified: false };
  }

  // --- UserId availability check ---
  async checkUserIdAvailability(userId: string): Promise<{ available: boolean }> {
    const trimmed = userId?.trim();
    if (!trimmed) {
      // Defensive: if empty after trim, treat as not available (validation should catch earlier)
      return { available: false };
    }
    this.loggingService.info('Checking userId availability', { userId: trimmed }, this.logSource);
    const existing = await this.userRepository.findOne({ where: { userId: trimmed } });
    const available = !existing;
    this.loggingService.info('UserId availability result', { userId: trimmed, available }, this.logSource);
    return { available };
  }

  // --- Password Reset ---
  async requestPasswordReset(requestPasswordResetDto: RequestPasswordResetDto): Promise<void> {
    const { email, locale: requestedLocale } = requestPasswordResetDto;
    this.loggingService.info('Password reset requested', { email }, this.logSource);
    await assertDeliverableEmailDomain(email);

    const user = await this.userRepository.findOneBy({ email });

    // Important: Don't reveal if the email exists or not to prevent email enumeration attacks.
    // Send a success response regardless, but only proceed if the user exists.
    if (user) {
      const resetToken = uuidv4();
      const resetExpires = new Date();
      resetExpires.setHours(resetExpires.getHours() + 1); // Token valid for 1 hour

      user.passwordResetToken = resetToken;
      user.passwordResetTokenExpires = resetExpires;
      const effectiveLocale = normalizeNotificationLocale(requestedLocale) ?? user.locale ?? 'en';

      try {
        await this.userRepository.save(user);

        const resetPageUrl = this.configService.get<string>('app.appUrl');
        const { webLang, dir, copy } = getLocalizedEmailCopy(effectiveLocale);
        const resetUrl = `${resetPageUrl}/reset-password.html?token=${resetToken}&lang=${encodeURIComponent(webLang)}`;
        const displayName = user.name || user.nickname || 'User';

        const mailResult = await this.mailerService.sendMail({
          to: email,
          subject: copy.resetSubject,
          template: './password-reset-localized',
          context: {
            lang: webLang,
            dir,
            subject: copy.resetSubject,
            heading: copy.resetHeading,
            greeting: copy.resetGreeting.replace('{name}', displayName),
            bodyText: copy.resetBody,
            instructionText: copy.resetInstruction,
            ctaText: copy.resetCta,
            directLinkText: copy.resetDirectLink,
            ignoreText: copy.resetIgnore,
            teamSignoff: copy.teamSignoff,
            name: displayName,
            resetUrl,
          },
        });
        assertSendMailAccepted(mailResult);
        await this.clearMailBounce(email);
        this.loggingService.info('Password reset email sent successfully', { email, lang: webLang }, this.logSource);
      } catch (error: unknown) {
        console.error('Error during password reset request:', error);
        const classified = classifyMailDeliveryError(error);
        await this.recordMailBounce(email, classified.code, classified.message);
        this.loggingService.error(
          'Failed to send password reset email',
          {
            email,
            code: classified.code,
            smtpCode: classified.smtpCode,
            command: classified.command,
            rejectedRecipients: classified.rejectedRecipients,
            error: classified.rawMessage,
          },
          this.logSource,
        );
        if (error instanceof HttpException) {
          throw error;
        }
        throw toMailHttpException(classified);
      }
    } else {
      this.loggingService.warn('Password reset requested for non-existent email', { email }, this.logSource);
      // Still act as if successful to the outside world
    }
    // No return value needed, or return void/true
  }

  /**
   * Processes AWS SNS webhooks for Amazon SES asynchronous bounce events
   * (e.g. 552 MailboxFull returned after initial 250 SMTP acceptance).
   */
  async handleSesEventNotification(
    rawBody: unknown,
    options?: { fetchCert?: SnsCertFetcher; now?: number },
  ): Promise<{ handled: boolean }> {
    let payload: Record<string, any> | null = null;
    if (typeof rawBody === 'string') {
      try {
        payload = JSON.parse(rawBody);
      } catch {
        return { handled: false };
      }
    } else if (rawBody && typeof rawBody === 'object') {
      payload = rawBody as Record<string, any>;
    }
    if (!payload) return { handled: false };

    const configuredTopics = (
      this.configService.get<string>('SES_SNS_TOPIC_ARN', '') ||
      this.configService.get<string>('AWS_SNS_TOPIC_ARN', '')
    )
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    await verifySnsMessageSignature(payload, {
      allowedTopicArns: configuredTopics.length > 0 ? configuredTopics : undefined,
      fetchCert: options?.fetchCert,
      now: options?.now,
    });

    if (payload.Type === 'SubscriptionConfirmation' && typeof payload.SubscribeURL === 'string') {
      try {
        const subscribeUrl = new URL(payload.SubscribeURL);
        if (
          subscribeUrl.protocol === 'https:' &&
          !subscribeUrl.port &&
          /^sns\.[a-z0-9-]+\.amazonaws\.com(\.cn)?$/i.test(subscribeUrl.hostname)
        ) {
          await new Promise<void>((resolve) => {
            https
              .get(subscribeUrl.toString(), (res) => {
                res.resume();
                resolve();
              })
              .on('error', () => resolve());
          });
          this.loggingService.info('Confirmed AWS SNS subscription for SES events', { topicArn: payload.TopicArn }, this.logSource);
        }
      } catch {
        // Ignore malformed SNS confirmation URLs.
      }
      return { handled: true };
    }

    if (payload.Type !== 'Notification' || !payload.Message) {
      return { handled: false };
    }

    let message: Record<string, any> | null = null;
    try {
      message = typeof payload.Message === 'string' ? JSON.parse(payload.Message) : payload.Message;
    } catch {
      return { handled: false };
    }
    if (!message) return { handled: false };

    const eventType = message.notificationType ?? message.eventType;
    if (eventType !== 'Bounce' || !message.bounce) {
      return { handled: false };
    }

    const bounceSubType: string | undefined = message.bounce.bounceSubType;
    const recipients = Array.isArray(message.bounce.bouncedRecipients)
      ? message.bounce.bouncedRecipients
      : [];

    for (const recipient of recipients) {
      const emailAddress = recipient?.emailAddress?.toString().trim();
      if (!emailAddress) continue;
      const diagnosticCode: string | undefined = recipient?.diagnosticCode?.toString();
      const bounceCode = classifySesBounceSubType(bounceSubType, diagnosticCode);
      await this.recordMailBounce(
        emailAddress,
        bounceCode,
        diagnosticCode || bounceSubType || 'SES asynchronous bounce',
      );
      this.loggingService.warn(
        'SES asynchronous bounce recorded',
        {
          email: emailAddress,
          bounceType: message.bounce.bounceType,
          bounceSubType,
          bounceCode,
          diagnosticCode,
        },
        this.logSource,
      );
    }

    return { handled: recipients.length > 0 };
  }

  async resetPassword(resetPasswordDto: ResetPasswordDto): Promise<void> {
    const { token, newPassword } = resetPasswordDto;
    this.loggingService.info('Attempting password reset', { token: token.substring(0, 8) + '...' }, this.logSource); // Log truncated token

    const user = await this.userRepository.findOne({
      where: {
        passwordResetToken: token,
        passwordResetTokenExpires: MoreThan(new Date()),
      },
    });

    if (!user) {
      this.loggingService.warn('Invalid or expired token used for password reset', { token: token.substring(0, 8) + '...' }, this.logSource);
      throw new BadRequestException('Invalid or expired password reset token.');
    }

    // Hash the new password
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

    // Update user's password and clear reset token fields
    user.password = hashedPassword;
    user.passwordResetToken = null;
    user.passwordResetTokenExpires = null;
    user.hashedRefreshToken = null; // Also clear refresh token upon password reset for security

    try {
      await this.userRepository.save(user);
      if (this.userSessionRepository && typeof (this.userSessionRepository as any).delete === 'function') {
        await this.userSessionRepository.delete({ userId: user.id });
      }
      this.sessionEventsService?.notifyUserSessionsRevoked(user.id, 'PASSWORD_RESET');
      this.loggingService.info('Password reset successfully', { userId: user.id }, this.logSource);
      // Optionally send a confirmation email
    } catch (error) {
      const resetErrorMessage = error instanceof Error ? error.message : String(error);
      this.loggingService.error('Error saving user after password reset', { userId: user.id, error: resetErrorMessage }, this.logSource);
      throw new InternalServerErrorException('Failed to reset password.');
    }
  }

  async changePassword(
    userId: string,
    changePasswordDto: ChangePasswordDto,
    currentSessionId?: string,
  ): Promise<void> {
    const { currentPassword, newPassword } = changePasswordDto;
    const user = await this.userRepository.findOneBy({ id: userId });
    if (!user) {
      throw new NotFoundException('User not found.');
    }
    if (!user.password) {
      throw new BadRequestException('Password login is not configured for this account.');
    }

    const matches = await bcrypt.compare(currentPassword, user.password);
    if (!matches) {
      throw new UnauthorizedException('Current password is incorrect.');
    }
    if (currentPassword === newPassword) {
      throw new BadRequestException('New password must be different from current password.');
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.passwordResetToken = null;
    user.passwordResetTokenExpires = null;
    user.hashedRefreshToken = null;
    await this.userRepository.save(user);
    if (this.userSessionRepository && typeof (this.userSessionRepository as any).delete === 'function') {
      await this.userSessionRepository.delete(
        currentSessionId
          ? { userId: user.id, sessionTokenId: Not(currentSessionId) }
          : { userId: user.id },
      );
    }
    this.sessionEventsService?.notifyUserSessionsRevoked(
      user.id,
      'PASSWORD_CHANGED',
      currentSessionId,
    );
    this.loggingService.info('Password changed successfully', { userId: user.id }, this.logSource);
  }

  // --- Account Deletion ---
  async deleteAccount(deleteAccountDto: DeleteAccountDto): Promise<void> {
    const { email, password } = deleteAccountDto;
    this.loggingService.info('Account deletion requested', { email }, this.logSource);

    // 1. Find the user by email
    const user = await this.userRepository.findOneBy({ email });
    if (!user) {
      this.loggingService.warn('Account deletion attempt for non-existent email', { email }, this.logSource);
      throw new UnauthorizedException('Invalid email or password.'); // Use generic message
    }

    // 2. Validate the password
    if (!user.password) {
        this.loggingService.warn('Account deletion attempt without password login configured', { email, userId: user.id }, this.logSource);
        throw new BadRequestException('Please sign in and delete your account from in-app Settings.');
    }
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      this.loggingService.warn('Account deletion attempt with invalid password', { email, userId: user.id }, this.logSource);
      throw new UnauthorizedException('Invalid email or password.'); // Use generic message
    }

    // 3. Perform account deletion within a transaction while retaining statutory backup record
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    this.loggingService.info('Starting transaction for account deletion', { userId: user.id }, this.logSource);

    try {
      const deletedUserRecord = this.deletedUserRepository.create({
        id: user.id,
        email: user.email,
        phone: user.phone,
        name: user.name,
        nickname: user.nickname,
        isEmailVerified: user.isEmailVerified,
        profileImageUrl: user.profileImageUrl,
        statusMessage: user.statusMessage,
        originalCreatedAt: user.createdAt,
        originalUpdatedAt: user.updatedAt,
      });
      await queryRunner.manager.save(DeletedUser, deletedUserRecord);
      this.loggingService.info('Created DeletedUser record', { userId: user.id }, this.logSource);

      await queryRunner.manager.delete(NotificationLog, { recipientId: user.id });
      await queryRunner.manager.softDelete(Friend, { linkedUserId: user.id });
      await queryRunner.manager.query('DELETE FROM chat_room_preferences WHERE userId=?', [user.id]);
      await queryRunner.manager.query('UPDATE chat_rooms SET pinnedBy=NULL WHERE pinnedBy=?', [user.id]).catch(() => undefined);
      await queryRunner.manager.query('DELETE FROM user_sessions WHERE userId=?', [user.id]).catch(() => undefined);

      await queryRunner.manager.remove(User, user);
      this.loggingService.info('Removed original User record', { userId: user.id }, this.logSource);

      await queryRunner.commitTransaction();
      this.loggingService.info('Account deletion transaction committed successfully', { userId: user.id }, this.logSource);

      const uploadsBase = process.env.PATH_UPLOADS || join(process.cwd(), 'public', 'uploads');
      await rm(join(uploadsBase, 'profile-images', user.id), { recursive: true, force: true }).catch(() => undefined);
      this.sessionEventsService?.notifyUserSessionsRevoked(user.id, 'ACCOUNT_DELETED');

    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.loggingService.error('Error during account deletion transaction', { userId: user.id, error: error.message, stack: error.stack }, this.logSource);
      throw new InternalServerErrorException('Failed to delete account due to a server error.');
    } finally {
      await queryRunner.release();
      this.loggingService.info('Released query runner for account deletion', { userId: user.id }, this.logSource);
    }
  }
}
