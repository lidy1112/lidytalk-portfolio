import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Unique,
  Index,
} from 'typeorm';

@Entity('user_sessions')
@Unique(['userId', 'deviceType'])
@Index(['userId'])
export class UserSession {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 36 })
  userId: string;

  @Column({ type: 'varchar', length: 20 })
  deviceType: string;

  @Column({ type: 'varchar', length: 36 })
  sessionTokenId: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  hashedRefreshToken?: string | null;

  @Column({ type: 'text', nullable: true })
  fcmToken?: string | null;

  @Column({ type: 'varchar', length: 16, nullable: true })
  platform?: string | null;

  @Column({ type: 'text', nullable: true })
  voipToken?: string | null;

  @Column({ type: 'varchar', length: 16, nullable: true })
  locale?: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
