import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity'; // Import TypeORM entity
import { DeletedUser } from './entities/deleted-user.entity'; // Import DeletedUser entity
import { UserSession } from '../auth/entities/user-session.entity';
import { UsersService } from './users.service'; // Import Service
import { UsersController } from './users.controller'; // Import Controller
import { LoggingModule } from '../logging/logging.module'; // Import LoggingModule

@Module({
  imports: [
    TypeOrmModule.forFeature([User, DeletedUser, UserSession]), // Register TypeORM entities (User, DeletedUser, UserSession)
    LoggingModule, // Import LoggingModule to provide LoggingService
  ],
  controllers: [UsersController], // Add Controller
  providers: [UsersService], // Add Service
  // Remove exports: [TypeOrmModule] - export UsersService instead if needed elsewhere
  exports: [UsersService], // Export UsersService for other modules to use
})
export class UsersModule {}
