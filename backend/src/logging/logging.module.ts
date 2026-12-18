import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose'; // Import MongooseModule
import { ConfigModule } from '@nestjs/config';
import { LoggingService } from './logging.service';
import { Log, LogSchema } from './schemas/log.schema'; // Import Log schema
import { LoggingController } from './logging.controller';

@Module({
  imports: [
    ConfigModule,
    MongooseModule.forFeature([{ name: Log.name, schema: LogSchema }]), // Register Log schema
  ],
  controllers: [LoggingController],
  providers: [LoggingService],
  exports: [LoggingService], // Export service for injection
})
export class LoggingModule {}
