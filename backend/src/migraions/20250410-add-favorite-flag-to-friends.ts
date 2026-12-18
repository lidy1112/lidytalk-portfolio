// src/migrations/[timestamp]-add-favorite-flag-to-friends.ts

import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFavoriteFlagToFriends1744000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "friends" ADD COLUMN "isFavorite" boolean NOT NULL DEFAULT false`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "friends" DROP COLUMN "isFavorite"`);
  }
}
