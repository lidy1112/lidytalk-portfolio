import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  Unique,
} from 'typeorm';

@Entity('referral_rewards')
@Unique('idx_referral_invitee', ['inviteeUserId'])
export class ReferralReward {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('idx_referral_inviter')
  @Column({ type: 'varchar', length: 36 })
  inviterUserId: string;

  @Column({ type: 'varchar', length: 36 })
  inviteeUserId: string;

  @Column({ type: 'varchar', length: 32 })
  source: string;

  @Column({ type: 'varchar', length: 64, nullable: true })
  inviterCode?: string | null;

  @Column({ type: 'int', default: 30 })
  grantedDays: number;

  @Column({ type: 'datetime', precision: 6 })
  inviterGrantedAt: Date;

  @Column({ type: 'datetime', precision: 6 })
  inviteeGrantedAt: Date;

  @CreateDateColumn()
  createdAt: Date;
}
