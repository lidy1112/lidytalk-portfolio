import {
  Entity,
  PrimaryColumn, // Use PrimaryColumn since ID comes from original user
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

@Entity('deleted_users') // Explicitly set table name
export class DeletedUser {
  @PrimaryColumn('uuid') // Use the original user's ID
  id: string;

  @Index('deleted_users_email_idx')
  @Column({ length: 255 })
  email: string;

  @Column({ length: 20, nullable: true })
  phone?: string;

  @Column({ length: 50, nullable: true })
  name?: string;

  @Index('deleted_users_nickname_idx')
  @Column({ length: 30, nullable: true })
  nickname?: string;

  // Password is generally not backed up for security reasons

  @Column({ default: false })
  isEmailVerified: boolean;

  // Verification tokens are irrelevant after deletion

  @Column({ type: 'varchar', length: 255, nullable: true })
  profileImageUrl?: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  statusMessage?: string;

  @Column({ type: 'timestamp' }) // Original creation date
  originalCreatedAt: Date;

  @Column({ type: 'timestamp' }) // Original update date
  originalUpdatedAt: Date;

  // Refresh token hash is irrelevant after deletion

  @CreateDateColumn() // When the backup record was created
  backupCreatedAt: Date;
}
