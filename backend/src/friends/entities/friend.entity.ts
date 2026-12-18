import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

@Entity('friends')
// Removed class-level index decorator
export class Friend {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Foreign key to the User entity
  @Index('friends_user_id_idx') // Apply index directly to the userId column
  @Column({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' }) // If user is deleted, their friends are also deleted
  @JoinColumn({ name: 'userId' }) // Specifies the join column name
  user: User;

  @Column({ length: 50 }) // Friend's name
  name: string;

  @Column('json') // Store phone numbers as a JSON array
  phones: string[]; // Rename property to match DTO and incoming JSON

  // Link to the registered User entity if a phone number matches
  @Column({ type: 'uuid', nullable: true }) // Allow null if no matching user
  linkedUserId?: string;

  // Add relation to load the linked User object easily
  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL', eager: false }) // Set eager: false initially
  @JoinColumn({ name: 'linkedUserId' }) // Join using the linkedUserId column
  linkedUser?: User; // This property will hold the User object when loaded

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn()
  deletedAt: Date;

  @Column({ default: false }) // Add isBlocked field
  isBlocked: boolean;

  @Column({ default: false })
  isFavorite: boolean;
}
