import { Injectable, OnModuleInit, Optional, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { cert, initializeApp } from 'firebase-admin/app';
import { getMessaging, Message } from 'firebase-admin/messaging';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotificationLog } from '../notifications/entities/notification.entity'; // Import the log entity
import { User } from '../users/entities/user.entity'; // Import User to get recipientId type hint
import { UserSession } from '../auth/entities/user-session.entity';
import { ApnsVoipService } from './apns-voip.service';

@Injectable()
export class FcmService implements OnModuleInit {
  private readonly logger = new Logger(FcmService.name);
  private isFirebaseInitialized = false;
  private readonly recentMessageLogKeys = new Map<string, number>();

  private shouldInsertNotificationLog(
    recipientId: string,
    data: { [key: string]: string } | undefined,
    forceSkip?: boolean,
  ): boolean {
    if (forceSkip) return false;
    const msgType = data?.type;
    if (
      msgType === 'video_call_accept' ||
      msgType === 'video_call_declined' ||
      msgType === 'video_call_end'
    ) {
      return false;
    }
    const now = Date.now();
    for (const [k, exp] of this.recentMessageLogKeys.entries()) {
      if (exp <= now) this.recentMessageLogKeys.delete(k);
    }
    const dedupId = data?.messageId
      ? `msg:${recipientId}:${data.messageId}`
      : msgType === 'chat_invite' && data?.roomId
        ? `inv:${recipientId}:${data.roomId}`
        : msgType === 'video_call_invite' && data?.roomName
          ? `call:${recipientId}:${data.roomName}`
          : null;
    if (!dedupId) return true;
    const prevExp = this.recentMessageLogKeys.get(dedupId);
    if (prevExp && prevExp > now) {
      return false;
    }
    this.recentMessageLogKeys.set(dedupId, now + 30_000);
    if (this.recentMessageLogKeys.size > 5000) {
      const oldest = this.recentMessageLogKeys.keys().next().value;
      if (oldest !== undefined) this.recentMessageLogKeys.delete(oldest);
    }
    return true;
  }

  constructor(
    private configService: ConfigService,
    @InjectRepository(NotificationLog)
    private notificationLogRepository: Repository<NotificationLog>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @Optional()
    @InjectRepository(UserSession)
    private userSessionRepository?: Repository<UserSession>,
    @Optional()
    private readonly apnsVoipService?: ApnsVoipService,
  ) {}

  onModuleInit() {
    const serviceAccountPath = this.configService.get<string>('FIREBASE_SERVICE_ACCOUNT_PATH');
    // Alternative: Load credentials directly from env vars if preferred
    // const serviceAccount = {
    //   type: this.configService.get<string>('FIREBASE_TYPE'),
    //   project_id: this.configService.get<string>('FIREBASE_PROJECT_ID'),
    //   private_key_id: this.configService.get<string>('FIREBASE_PRIVATE_KEY_ID'),
    //   private_key: this.configService.get<string>('FIREBASE_PRIVATE_KEY')?.replace(/\\n/g, '\n'), // Handle escaped newlines
    //   client_email: this.configService.get<string>('FIREBASE_CLIENT_EMAIL'),
    //   client_id: this.configService.get<string>('FIREBASE_CLIENT_ID'),
    //   auth_uri: this.configService.get<string>('FIREBASE_AUTH_URI'),
    //   token_uri: this.configService.get<string>('FIREBASE_TOKEN_URI'),
    //   auth_provider_x509_cert_url: this.configService.get<string>('FIREBASE_AUTH_PROVIDER_X509_CERT_URL'),
    //   client_x509_cert_url: this.configService.get<string>('FIREBASE_CLIENT_X509_CERT_URL'),
    // };

    if (!serviceAccountPath) { // Or check for required env vars if using direct credentials
      this.logger.warn('Firebase service account path not found in config. FCM disabled.');
      return;
    }

    try {
      initializeApp({
        credential: cert(serviceAccountPath), // Or admin.credential.cert(serviceAccount)
      });
      this.isFirebaseInitialized = true;
      this.logger.log('Firebase Admin SDK initialized successfully.');
    } catch (error) {
      this.logger.error('Failed to initialize Firebase Admin SDK:', error);
    }
  }

  isVoipConfigured(): boolean {
    return Boolean(this.apnsVoipService?.isConfigured());
  }

  async sendVoipPushNotification(
    recipientId: string,
    voipToken: string,
    payload: Record<string, any>,
  ): Promise<boolean> {
    if (!this.apnsVoipService?.isConfigured() || !voipToken) {
      return false;
    }
    const res = await this.apnsVoipService.sendVoipPush(voipToken, payload);
    if (!res.ok) {
      this.logger.warn(
        `APNs VoIP push failed for ${recipientId}: status=${res.status ?? 0}, reason=${res.reason ?? 'unknown'}`,
      );
      if (res.invalidToken && this.userSessionRepository) {
        await this.userSessionRepository
          .update({ userId: recipientId, voipToken }, { voipToken: null })
          .catch(() => undefined);
      }
      return false;
    }
    return true;
  }

  async sendDataPushNotification(
    recipientId: string,
    token: string,
    data: { [key: string]: string },
    options?: { ttlMs?: number; createLog?: boolean },
  ): Promise<boolean> {
    const message: Message = {
      token,
      data,
      android: {
        priority: 'high',
        ...(options?.ttlMs !== undefined ? { ttl: options.ttlMs } : {}),
      },
      apns: {
        headers: {
          'apns-push-type': 'background',
          'apns-priority': '5',
        },
        payload: {
          aps: {
            contentAvailable: true,
          },
        },
      },
    };
    return this.dispatchMessage(
      recipientId,
      token,
      data.type || 'data_push',
      '',
      data,
      message,
      { skipLog: options?.createLog !== true },
    );
  }

  async sendPushNotification(
    recipientId: string, // Added recipientId
    token: string,
    title: string,
    body: string,
    data?: { [key: string]: string }, // Optional data payload
    badgeCount?: number, // Optional badge count for APNs
    options?: { timeSensitive?: boolean; skipLog?: boolean },
  ): Promise<boolean> { // Return value indicates attempt status, logging handles DB record
    // Construct the message object correctly
    const message: Message = {
      notification: { title, body },
      token: token,
      data: data,
      android: { // Platform-specific config belongs at the top level of Message
        priority: 'high',
        notification: {
          channelId: 'high_importance_channel',
        },
      },
      apns: { // Platform-specific config belongs at the top level of Message
        headers:
          options?.timeSensitive || data?.type === 'video_call_invite'
            ? { 'apns-push-type': 'alert', 'apns-priority': '10' }
            : undefined,
        payload: {
          aps: {
            // Conditionally add badge if provided and valid
            ...(badgeCount !== undefined && badgeCount > 0 && { badge: badgeCount }),
            ...((options?.timeSensitive || data?.type === 'video_call_invite') && {
              interruptionLevel: 'time-sensitive',
            }),
            contentAvailable: true, // Keep contentAvailable if needed for background updates
            sound: 'default' // Standard sound
          }
        }
      }
    };

    return this.dispatchMessage(recipientId, token, title, body, data, message, {
      skipLog: options?.skipLog,
    });
  }

  private async dispatchMessage(
    recipientId: string,
    token: string,
    title: string,
    body: string,
    data: { [key: string]: string } | undefined,
    message: Message,
    dispatchOptions?: { skipLog?: boolean },
  ): Promise<boolean> {
    const shouldLog = this.shouldInsertNotificationLog(
      recipientId,
      data,
      dispatchOptions?.skipLog,
    );
    const logEntry = this.notificationLogRepository.create({
      recipientId,
      title,
      body,
      data,
      sentSuccessfully: false,
    });

    if (!this.isFirebaseInitialized) {
      this.logger.warn('Firebase not initialized. Cannot send push notification.');
      logEntry.errorMessage = 'Firebase not initialized';
      if (shouldLog) await this.saveLogEntry(logEntry);
      return false;
    }
    if (!token) {
      this.logger.warn('Attempted to send push notification with no token.');
      logEntry.errorMessage = 'No token provided';
      if (shouldLog) await this.saveLogEntry(logEntry);
      return false;
    }

    const tokenPreview = `${token.substring(0, 10)}...${token.substring(token.length - 5)}`;
    this.logger.log(`Attempting to send FCM message to recipient ${recipientId} (token: ${tokenPreview})`, {
      notification: message.notification,
      data: message.data,
      apns: message.apns,
    });

    let success = false;
    try {
      const response = await getMessaging().send(message);
      this.logger.log(`Successfully sent FCM message to recipient ${recipientId} (token ${tokenPreview}). Response ID: ${response}`);
      logEntry.sentSuccessfully = true;
      logEntry.messageId = response;
      success = true;
    } catch (error) {
      const errorCode = error.code || 'UNKNOWN_CODE';
      const errorMessage = error.message || 'Unknown error';
      this.logger.error(`Failed to send FCM message to recipient ${recipientId} (token ${tokenPreview}). Code: ${errorCode}, Message: ${errorMessage}`, {
        recipientId: recipientId,
        token: tokenPreview,
        errorCode: errorCode,
        errorMessage: errorMessage,
      });
      logEntry.sentSuccessfully = false;
      logEntry.errorMessage = `Code: ${errorCode}, Message: ${errorMessage}`;

      if (this.isInvalidRegistrationTokenError(errorCode)) {
        await this.clearInvalidToken(recipientId, token, errorCode);
      }
      success = false;
    } finally {
      if (shouldLog) await this.saveLogEntry(logEntry);
    }
    return success;
  }

  // Helper to save log entry with error handling
  private async saveLogEntry(logEntry: NotificationLog): Promise<void> {
    try {
      await this.notificationLogRepository.save(logEntry);
      this.logger.debug(`Notification log entry saved for recipient ${logEntry.recipientId}`);
    } catch (dbError) {
      this.logger.error(`Failed to save notification log entry for recipient ${logEntry.recipientId}: ${dbError.message}`, dbError.stack);
      // Decide if this failure should be propagated or just logged
    }
  }

  private isInvalidRegistrationTokenError(errorCode: string): boolean {
    return [
      'messaging/registration-token-not-registered',
      'messaging/invalid-registration-token',
      'messaging/invalid-argument',
    ].includes(errorCode);
  }

  private async clearInvalidToken(
    recipientId: string,
    token: string,
    errorCode: string,
  ): Promise<void> {
    try {
      if (this.userSessionRepository) {
        await this.userSessionRepository.update(
          { userId: recipientId, fcmToken: token },
          { fcmToken: null },
        );
      }
      const result = await this.userRepository.update(
        { id: recipientId, fcmToken: token },
        { fcmToken: () => 'NULL' },
      );

      if (result.affected && result.affected > 0) {
        this.logger.warn(
          `Cleared invalid FCM token for recipient ${recipientId}. Code: ${errorCode}`,
        );
      } else {
        this.logger.warn(
          `Invalid FCM token for recipient ${recipientId} was already changed or cleared. Code: ${errorCode}`,
        );
      }
    } catch (dbError) {
      this.logger.error(
        `Failed to clear invalid FCM token for recipient ${recipientId}: ${dbError.message}`,
        dbError.stack,
      );
    }
  }
}
