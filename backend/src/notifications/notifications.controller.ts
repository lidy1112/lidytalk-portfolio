import { Controller, Get, Delete, Put, Param, ParseUUIDPipe, UnauthorizedException, UseGuards, Req, Logger, HttpCode, HttpStatus } from '@nestjs/common'; // Import Delete, HttpCode, HttpStatus
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'; // Import your JWT Guard
import { Request } from 'express'; // Import Request type
import { NotificationLog } from './entities/notification.entity'; // Import entity for return type hint

// Remove unused DTO imports if CRUD methods are removed
// import { CreateNotificationDto } from './dto/create-notification.dto';
// import { UpdateNotificationDto } from './dto/update-notification.dto';

@Controller('notifications')
export class NotificationsController {
  private readonly logger = new Logger(NotificationsController.name);

  constructor(private readonly notificationsService: NotificationsService) {}

  // GET /notifications - Retrieve logs for the authenticated user
  @Get()
  @UseGuards(JwtAuthGuard) // Protect the endpoint
  async findAllForUser(@Req() req: Request): Promise<NotificationLog[]> {
    // The JwtAuthGuard should attach the user object to the request
    const userId = (req.user as any)?.id; // Adjust based on how your guard attaches the user

    if (!userId) {
      // This shouldn't happen if the guard is working correctly
      this.logger.error('User ID not found on request after JwtAuthGuard.');
      // Consider throwing an UnauthorizedException, but guard should handle this
      return [];
    }

    this.logger.log(`Fetching notification logs for user: ${userId}`);
    return this.notificationsService.findAllForUser(userId);
  }

  // GET /notifications/count - Get the count of logs for the authenticated user
  @Get('count')
  @UseGuards(JwtAuthGuard) // Protect the endpoint
  async countForUser(@Req() req: Request): Promise<{ count: number }> {
    const userId = (req.user as any)?.id;

    if (!userId) {
      this.logger.error('User ID not found on request after JwtAuthGuard for counting notifications.');
      // Guard should prevent this
      return { count: 0 }; // Or throw an exception
    }

    this.logger.log(`Counting notification logs for user: ${userId}`);
    const result = await this.notificationsService.countNotificationsForUser(userId);
    this.logger.log(`User ${userId} has ${result.count} notification logs.`);
    return result;
  }

  @Put('read-all')
  @UseGuards(JwtAuthGuard)
  async markAllRead(@Req() req: Request): Promise<void> {
    await this.notificationsService.markAsRead(this.recipientId(req));
  }

  @Put('messages/:messageId/read')
  @UseGuards(JwtAuthGuard)
  async markMessageRead(
    @Req() req: Request,
    @Param('messageId', ParseUUIDPipe) messageId: string,
  ): Promise<void> {
    await this.notificationsService.markMessageAsRead(this.recipientId(req), messageId);
  }

  @Put(':id/read')
  @UseGuards(JwtAuthGuard)
  async markRead(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.notificationsService.markAsRead(this.recipientId(req), id);
  }

  private recipientId(req: Request): string {
    const user = req.user as { id?: string } | undefined;
    if (!user?.id) throw new UnauthorizedException();
    return user.id;
  }

  // DELETE /notifications/clear - Clear all logs for the authenticated user
  @Delete('clear')
  @UseGuards(JwtAuthGuard) // Protect the endpoint
  @HttpCode(HttpStatus.OK) // Return 200 OK on success
  async clearAllForUser(@Req() req: Request): Promise<{ message: string; deletedCount: number }> {
    const userId = (req.user as any)?.id;

    if (!userId) {
      this.logger.error('User ID not found on request after JwtAuthGuard for clearing notifications.');
      // Guard should prevent this, but good to have a check
      // Consider throwing UnauthorizedException if needed
      return { message: 'User not authenticated.', deletedCount: 0 };
    }

    this.logger.log(`Clearing notification logs for user: ${userId}`);
    const result = await this.notificationsService.clearNotificationsForUser(userId);
    this.logger.log(`Cleared ${result.deleted} notification logs for user: ${userId}`);

    return {
      message: 'All notifications cleared successfully.',
      deletedCount: result.deleted,
    };
  }


  // Remove or comment out unused generated CRUD endpoints
  // @Post()
  // create(@Body() createNotificationDto: CreateNotificationDto) {
  //   return this.notificationsService.create(createNotificationDto);
  // }

  // @Get(':id') // ID is likely UUID (string)
  // findOne(@Param('id') id: string) {
  //   // return this.notificationsService.findOne(id); // Adjust service method if kept
  //   return `findOne not implemented for user logs via ID: ${id}`;
  // }

  // @Patch(':id') // ID is likely UUID (string)
  // update(@Param('id') id: string, @Body() updateNotificationDto: UpdateNotificationDto) {
  //   // return this.notificationsService.update(id, updateNotificationDto); // Adjust service method if kept
  //    return `update not implemented for user logs via ID: ${id}`;
  // }

  // @Delete(':id') // ID is likely UUID (string)
  // remove(@Param('id') id: string) {
  //   // return this.notificationsService.remove(id); // Adjust service method if kept
  //    return `remove not implemented for user logs via ID: ${id}`;
  // }
}
