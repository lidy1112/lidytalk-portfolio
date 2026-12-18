import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

@Entity('subscription_transactions')
@Index('idx_sub_tx_user', ['userId'])
@Index('idx_sub_tx_store_tx', ['store', 'transactionId'], { unique: true })
@Index('idx_sub_tx_original_tx', ['store', 'originalTransactionId'])
export class SubscriptionTransaction {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 36 })
  userId: string;

  @Column({ type: 'varchar', length: 16 })
  store: string; // 'apple' | 'google'

  @Column({ type: 'varchar', length: 64 })
  productId: string;

  @Column({ type: 'varchar', length: 255 })
  transactionId: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  originalTransactionId?: string | null;

  @Column({ type: 'varchar', length: 512, nullable: true })
  purchaseToken?: string | null;

  @Column({ type: 'varchar', length: 32, default: 'production' })
  environment: string;

  @Column({ type: 'datetime', precision: 6 })
  expiresAt: Date;

  @Column({ default: true })
  autoRenewing: boolean;

  @Column({ type: 'text', nullable: true })
  rawPayloadSummary?: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
