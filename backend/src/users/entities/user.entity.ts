import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Unique,
  Index,
} from 'typeorm';

@Entity('users') // Explicitly set table name to 'users'
@Unique(['email']) // Ensure email is unique
@Unique(['nickname']) // Ensure nickname is unique
@Unique(['userId']) // Ensure user-chosen ID is unique
export class User {
  @PrimaryGeneratedColumn('uuid') // Use UUID for primary key
  id: string;

  @Index('users_email_idx') // Explicitly name the index
  @Column({ length: 255 })
  email: string;

  // User-chosen identifier (optional, unique)
  @Index('users_userId_idx')
  @Column({ length: 30, nullable: true })
  userId?: string;

  @Column({ length: 20, nullable: true }) // Allow null initially
  phone?: string;

  @Column({ length: 50, nullable: true }) // Allow null initially
  name?: string;

  @Index('users_nickname_idx') // Explicitly name the index
  @Column({ length: 30, nullable: true }) // Allow null initially
  nickname?: string;

  @Column({ type: 'varchar', length: 255, nullable: true }) // Store hashed password
  password?: string;

  @Column({ type: 'varchar', length: 255, nullable: true, unique: true, select: false, collation: 'utf8mb4_bin' })
  googleSubject?: string;

  @Column({ type: 'varchar', length: 255, nullable: true, unique: true, select: false, collation: 'utf8mb4_bin' })
  appleSubject?: string;

  @Column({ default: false })
  isEmailVerified: boolean;

  @Column({ type: 'varchar', length: 36, nullable: true }) // Store UUID token
  emailVerificationToken?: string;

  @Column({ type: 'timestamp', nullable: true }) // Store token expiration time
  emailVerificationExpires?: Date;

  @Column({ type: 'varchar', length: 36, nullable: true }) // Store UUID token for password reset
  passwordResetToken?: string | null;

  @Column({ type: 'timestamp', nullable: true }) // Store password reset token expiration time
  passwordResetTokenExpires?: Date | null;

  @Column({ type: 'varchar', length: 255, nullable: true }) // URL to the profile image
  profileImageUrl?: string;

  @Column({ type: 'varchar', length: 100, nullable: true }) // User's status message
  statusMessage?: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({ type: 'varchar', length: 255, nullable: true }) // Store hashed refresh token
  hashedRefreshToken?: string | null;

  @Column({ type: 'text', nullable: true }) // Store the FCM registration token
  fcmToken?: string | null;

  @Column({ default: false })
  hideNotificationPreview?: boolean;

  @Column({ type: 'varchar', length: 16, nullable: true })
  locale?: string | null;

  @Column({ type: 'datetime', precision: 6, nullable: true })
  proExpiresAt?: Date | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  proPlan?: string | null;

  @Column({ type: 'varchar', length: 16, nullable: true })
  proPlatform?: string | null;

  @Column({ default: false })
  proAutoRenew?: boolean;

  @Column({ type: 'varchar', length: 255, nullable: true })
  proOriginalTransactionId?: string | null;

  @Column({ type: 'varchar', length: 512, nullable: true })
  proPurchaseToken?: string | null;

  @Column({ default: false })
  autoTranslateEnabled?: boolean;
}
