import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddLocaleToUsersAndSessions1797300000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasColumn('users', 'locale'))) {
      await queryRunner.addColumn(
        'users',
        new TableColumn({ name: 'locale', type: 'varchar', length: '16', isNullable: true }),
      );
    }
    if (!(await queryRunner.hasColumn('user_sessions', 'locale'))) {
      await queryRunner.addColumn(
        'user_sessions',
        new TableColumn({ name: 'locale', type: 'varchar', length: '16', isNullable: true }),
      );
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasColumn('user_sessions', 'locale')) {
      await queryRunner.dropColumn('user_sessions', 'locale');
    }
    if (await queryRunner.hasColumn('users', 'locale')) {
      await queryRunner.dropColumn('users', 'locale');
    }
  }
}
