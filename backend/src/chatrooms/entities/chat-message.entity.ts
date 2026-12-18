import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { ChatRoom } from './chatroom.entity';

export interface ReplyPreview {
  id: string;
  senderName: string;
  text: string;
}

@Entity('chat_messages')
export class ChatMessage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('chat_messages_room_id_idx')
  @Column({ type: 'uuid' })
  roomId: string;
 
   @Index('chat_messages_sender_id_idx')
   @Column({ type: 'uuid', nullable: true }) // Allow null for system messages
   senderId?: string; // Mark as optional
 
   @Column({ type: 'text', nullable: true }) // Text content, nullable for file messages
  content?: string;

  @Column({ type: 'varchar', length: 20, default: 'text' }) // Message type: 'text', 'file', 'image', etc.
  messageType: string;

  @Column({ type: 'varchar', length: 255, nullable: true }) // Path to the stored file
  filePath?: string;

  @Column({ type: 'varchar', length: 255, nullable: true }) // Original file name
  fileName?: string;

  @Column({ type: 'int', nullable: true }) // File size in bytes
  fileSize?: number;

  @Column({ type: 'varchar', length: 100, nullable: true }) // MIME type of the file
  mimeType?: string;

  @ManyToOne(() => ChatRoom, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'roomId' })
   room: ChatRoom;
 
   @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true }) // Allow null sender, set null if user deleted
   @JoinColumn({ name: 'senderId' })
   sender?: User; // Mark as optional

  @Column({ type: 'json', nullable: true })
  reply?: ReplyPreview;

  @Column({ type: 'json', nullable: true, select: false })
  reactions?: Record<string, string> | null;

  @Column({ type: 'json', nullable: true })
  metadata?: Record<string, any> | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn()
  deletedAt: Date;
}
