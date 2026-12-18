import { MigrationInterface, QueryRunner } from "typeorm";

export class AddUserIdToUsers1752057240000 implements MigrationInterface {
    name = 'AddUserIdToUsers1752057240000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add nullable unique userId column (public identifier) to users
        await queryRunner.query(`ALTER TABLE \`users\` ADD \`userId\` varchar(30) NULL`);
        // Add unique index on userId
        await queryRunner.query(`CREATE UNIQUE INDEX \`IDX_users_userId_unique\` ON \`users\` (\`userId\`)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX \`IDX_users_userId_unique\` ON \`users\``);
        await queryRunner.query(`ALTER TABLE \`users\` DROP COLUMN \`userId\``);
    }
}
