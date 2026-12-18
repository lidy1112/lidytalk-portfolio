import {
  Entity,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  OneToMany,
  Column,
} from 'typeorm';
import { ChatParticipant } from './chat-participant.entity';
import { ChatMessage } from './chat-message.entity'; // Import ChatMessage

@Entity('chat_rooms')
export class ChatRoom {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Optional: Add a name for group chats
  @Column({ length: 100, nullable: true })
  name?: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn()
  deletedAt: Date;

  @Column({ type: 'varchar', length: 36, nullable: true })
  pinnedMessageId?: string | null;

  @Column({ type: 'varchar', length: 36, nullable: true })
  pinnedBy?: string | null;

  @Column({ type: 'datetime', precision: 6, nullable: true })
  pinnedAt?: Date | null;

  // Relation to participants
  @OneToMany(() => ChatParticipant, (participant) => participant.room)
  participants: ChatParticipant[];

  // Relation to messages
  @OneToMany(() => ChatMessage, (message) => message.room)
  messages?: ChatMessage[]; // Mark as optional to allow deletion

  // Virtual property to hold the latest message (not a DB column)
  latestMessage?: ChatMessage;
}
