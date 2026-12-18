import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
  Unique,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { ChatRoom } from './chatroom.entity';

@Entity('chat_participants')
@Unique(['userId', 'roomId']) // Prevent duplicate entries for the same user in the same room
export class ChatParticipant {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('chat_participants_user_id_idx')
  @Column({ type: 'uuid' })
  userId: string;

  @Index('chat_participants_room_id_idx')
  @Column({ type: 'uuid' })
  roomId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @ManyToOne(() => ChatRoom, (room) => room.participants, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'roomId' })
  room: ChatRoom;

  @CreateDateColumn()
  joinedAt: Date; // Record when the user joined the room

  @Column({ type: 'datetime', precision: 6, nullable: true })
  lastReadAt?: Date | null;
}
