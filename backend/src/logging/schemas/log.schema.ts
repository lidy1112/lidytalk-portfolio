import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type LogDocument = Log & Document;

export enum LogLevel {
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
  DEBUG = 'debug',
}

@Schema({ timestamps: true, collection: 'logs' }) // Explicitly set collection name
export class Log {
  @Prop({ required: true, enum: LogLevel, default: LogLevel.INFO })
  level: LogLevel;

  @Prop({ required: true })
  message: string;

  @Prop({ type: Object, required: false }) // Store additional context data
  context?: Record<string, any>;

  @Prop({ required: false }) // e.g., 'AuthService', 'UserController'
  source?: string;

  @Prop({ required: false }) // User associated with the log
  userId?: string;

  @Prop({ required: false }) // Chat room associated with the log
  roomId?: string;

  @Prop({ required: false }) // WebSocket client ID
  clientId?: string;

  @Prop({ required: false }) // Specific operation being logged (e.g., 'login', 'sendMessage')
  operation?: string;

  @Prop({ type: [String], required: false }) // Tags for categorization (e.g., ['http', 'auth'])
  tags?: string[];

  @Prop({ required: false }) // Stack trace for errors
  errorStack?: string;

  // Timestamps (createdAt, updatedAt) are enabled by default via @Schema options
}

export const LogSchema = SchemaFactory.createForClass(Log);

// Add indexes for frequently queried fields
LogSchema.index({ level: 1 });
LogSchema.index({ source: 1 });
LogSchema.index({ userId: 1 });
LogSchema.index({ roomId: 1 });
LogSchema.index({ operation: 1 });
LogSchema.index({ tags: 1 });
LogSchema.index({ createdAt: -1 }); // Index for sorting by time
