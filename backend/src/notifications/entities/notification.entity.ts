import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';

@Entity('notification_logs')
export class NotificationLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  recipientId: string; // Store the recipient's user ID

  @ManyToOne(() => User) // Optional: Define relation if you want to easily join User data
  @JoinColumn({ name: 'recipientId' })
  recipient: User;

  @Column()
  title: string;

  @Column('text')
  body: string;

  @Column('simple-json', { nullable: true }) // Store the data payload sent with the notification
  data?: Record<string, any>;

  @Column({ nullable: true }) // Store the message ID from FCM if available
  messageId?: string;

  @Column({ default: false }) // Track if sending was successful (based on FCM response)
  sentSuccessfully: boolean;

  @Column('text', { nullable: true }) // Store error message if sending failed
  errorMessage?: string;

  @Column({ default: false })
  isRead: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
