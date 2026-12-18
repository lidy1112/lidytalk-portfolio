import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddNotificationReadState1794798000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasColumn('notification_logs', 'isRead')) return;
    await queryRunner.addColumn(
      'notification_logs',
      new TableColumn({ name: 'isRead', type: 'boolean', default: false }),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('notification_logs', 'isRead');
  }
}
