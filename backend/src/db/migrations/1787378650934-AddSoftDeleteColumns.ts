import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSoftDeleteColumns1787378650934 implements MigrationInterface {
  name = 'AddSoftDeleteColumns1787378650934';

  public async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasColumn('friends', 'deletedAt'))) {
      await queryRunner.query('ALTER TABLE `friends` ADD `deletedAt` datetime(6) NULL');
    }

    if (!(await queryRunner.hasColumn('chat_messages', 'updatedAt'))) {
      await queryRunner.query(
        'ALTER TABLE `chat_messages` ADD `updatedAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)',
      );
    }

    if (!(await queryRunner.hasColumn('chat_messages', 'deletedAt'))) {
      await queryRunner.query('ALTER TABLE `chat_messages` ADD `deletedAt` datetime(6) NULL');
    }

    if (!(await queryRunner.hasColumn('chat_rooms', 'deletedAt'))) {
      await queryRunner.query('ALTER TABLE `chat_rooms` ADD `deletedAt` datetime(6) NULL');
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasColumn('chat_rooms', 'deletedAt')) {
      await queryRunner.query('ALTER TABLE `chat_rooms` DROP COLUMN `deletedAt`');
    }

    if (await queryRunner.hasColumn('chat_messages', 'deletedAt')) {
      await queryRunner.query('ALTER TABLE `chat_messages` DROP COLUMN `deletedAt`');
    }

    if (await queryRunner.hasColumn('chat_messages', 'updatedAt')) {
      await queryRunner.query('ALTER TABLE `chat_messages` DROP COLUMN `updatedAt`');
    }

    if (await queryRunner.hasColumn('friends', 'deletedAt')) {
      await queryRunner.query('ALTER TABLE `friends` DROP COLUMN `deletedAt`');
    }
  }
}
