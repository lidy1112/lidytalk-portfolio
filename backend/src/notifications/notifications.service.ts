import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotificationLog } from './entities/notification.entity';
// We don't need the DTOs for now as we are only implementing retrieval
// import { CreateNotificationDto } from './dto/create-notification.dto';
// import { UpdateNotificationDto } from './dto/update-notification.dto';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(NotificationLog)
    private notificationLogRepository: Repository<NotificationLog>,
  ) {}

  // Method to find all delivered notification logs for a specific recipient
  async findAllForUser(userId: string): Promise<NotificationLog[]> {
    return this.notificationLogRepository.find({
      where: { recipientId: userId, sentSuccessfully: true },
      order: { createdAt: 'DESC' }, // Show newest first
      // Add pagination options here if needed later (e.g., take, skip)
      // take: 20, // Example: limit to 20 results
    });
  }

  // Method to delete all notification logs for a specific recipient
  async clearNotificationsForUser(userId: string): Promise<{ deleted: number }> {
    const result = await this.notificationLogRepository.delete({ recipientId: userId });
    return { deleted: result.affected || 0 }; // Return the number of deleted rows
  }

  // Method to count notification logs for a specific recipient
  async countNotificationsForUser(userId: string): Promise<{ count: number }> {
    const count = await this.notificationLogRepository.count({
      where: { recipientId: userId, isRead: false, sentSuccessfully: true },
    });
    return { count };
  }

  async markAsRead(userId: string, id?: string): Promise<void> {
    await this.notificationLogRepository.update(
      { recipientId: userId, isRead: false, ...(id === undefined ? {} : { id }) },
      { isRead: true },
    );
  }

  async markMessageAsRead(userId: string, messageId: string): Promise<void> {
    await this.notificationLogRepository.createQueryBuilder()
      .update()
      .set({ isRead: true })
      .where('recipientId = :userId AND isRead = false', { userId })
      .andWhere("JSON_UNQUOTE(JSON_EXTRACT(data, '$.messageId')) = :messageId", { messageId })
      .execute();
  }

  async markRoomAsRead(userId: string, roomId: string): Promise<void> {
    await this.notificationLogRepository.createQueryBuilder()
      .update()
      .set({ isRead: true })
      .where('recipientId = :userId AND isRead = false', { userId })
      .andWhere("JSON_UNQUOTE(JSON_EXTRACT(data, '$.roomId')) = :roomId", { roomId })
      .execute();
  }

  // Method to create a manual notification log (e.g., for in-app display)
  async createNotification(
    recipientId: string,
    title: string,
    body: string,
    data?: Record<string, any>,
  ): Promise<NotificationLog> {
    const notification = this.notificationLogRepository.create({
      recipientId,
      title,
      body,
      data,
      sentSuccessfully: true, // Manual notifications are considered "sent" to the DB
    });
    return await this.notificationLogRepository.save(notification);
  }

  // The CRUD methods below were generated but are not needed for this specific task.
  // They can be removed or kept for future expansion.

  // create(createNotificationDto: CreateNotificationDto) {
  //   return 'This action adds a new notification log';
  // }

  // findAll() {
  //   // This might be useful for an admin view, but not for a specific user
  //   return `This action returns all notification logs`;
  // }

  // findOne(id: string) { // ID is likely UUID, so string
  //   return `This action returns a #${id} notification log`;
  // }

  // update(id: string, updateNotificationDto: UpdateNotificationDto) {
  //   return `This action updates a #${id} notification log`;
  // }

  // remove(id: string) {
  //   return `This action removes a #${id} notification log`;
  // }
}
