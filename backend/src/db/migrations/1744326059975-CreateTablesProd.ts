import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateTablesProd1744326059975 implements MigrationInterface {
    name = 'CreateTablesProd1744326059975'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`users\` (\`id\` varchar(36) NOT NULL, \`email\` varchar(255) NOT NULL, \`phone\` varchar(20) NULL, \`name\` varchar(50) NULL, \`nickname\` varchar(30) NULL, \`password\` varchar(255) NULL, \`isEmailVerified\` tinyint NOT NULL DEFAULT 0, \`emailVerificationToken\` varchar(36) NULL, \`emailVerificationExpires\` timestamp NULL, \`profileImageUrl\` varchar(255) NULL, \`statusMessage\` varchar(100) NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`hashedRefreshToken\` varchar(255) NULL, \`fcmToken\` text NULL, INDEX \`users_email_idx\` (\`email\`), INDEX \`users_nickname_idx\` (\`nickname\`), UNIQUE INDEX \`IDX_ad02a1be8707004cb805a4b502\` (\`nickname\`), UNIQUE INDEX \`IDX_97672ac88f789774dd47f7c8be\` (\`email\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`deleted_users\` (\`id\` varchar(255) NOT NULL, \`email\` varchar(255) NOT NULL, \`phone\` varchar(20) NULL, \`name\` varchar(50) NULL, \`nickname\` varchar(30) NULL, \`isEmailVerified\` tinyint NOT NULL DEFAULT 0, \`profileImageUrl\` varchar(255) NULL, \`statusMessage\` varchar(100) NULL, \`originalCreatedAt\` timestamp NOT NULL, \`originalUpdatedAt\` timestamp NOT NULL, \`backupCreatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`deleted_users_email_idx\` (\`email\`), INDEX \`deleted_users_nickname_idx\` (\`nickname\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`friends\` (\`id\` varchar(36) NOT NULL, \`userId\` varchar(255) NOT NULL, \`name\` varchar(50) NOT NULL, \`phones\` json NOT NULL, \`linkedUserId\` varchar(255) NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`isBlocked\` tinyint NOT NULL DEFAULT 0, \`isFavorite\` tinyint NOT NULL DEFAULT 0, INDEX \`friends_user_id_idx\` (\`userId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`chat_participants\` (\`id\` varchar(36) NOT NULL, \`userId\` varchar(255) NOT NULL, \`roomId\` varchar(255) NOT NULL, \`joinedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`chat_participants_user_id_idx\` (\`userId\`), INDEX \`chat_participants_room_id_idx\` (\`roomId\`), UNIQUE INDEX \`IDX_fc0fec641d5e9060a9b182f5c5\` (\`userId\`, \`roomId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`chat_messages\` (\`id\` varchar(36) NOT NULL, \`roomId\` varchar(255) NOT NULL, \`senderId\` varchar(255) NULL, \`content\` text NULL, \`messageType\` varchar(20) NOT NULL DEFAULT 'text', \`filePath\` varchar(255) NULL, \`fileName\` varchar(255) NULL, \`fileSize\` int NULL, \`mimeType\` varchar(100) NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`chat_messages_room_id_idx\` (\`roomId\`), INDEX \`chat_messages_sender_id_idx\` (\`senderId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`chat_rooms\` (\`id\` varchar(36) NOT NULL, \`name\` varchar(100) NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`notification_logs\` (\`id\` varchar(36) NOT NULL, \`recipientId\` varchar(255) NOT NULL, \`title\` varchar(255) NOT NULL, \`body\` text NOT NULL, \`data\` text NULL, \`messageId\` varchar(255) NULL, \`sentSuccessfully\` tinyint NOT NULL DEFAULT 0, \`errorMessage\` text NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`friends\` ADD CONSTRAINT \`FK_0c4c4b18d8a52c580213a40c084\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`friends\` ADD CONSTRAINT \`FK_8324d0e3338383d3ff1da5404b5\` FOREIGN KEY (\`linkedUserId\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`chat_participants\` ADD CONSTRAINT \`FK_fb6add83b1a7acc94433d385692\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`chat_participants\` ADD CONSTRAINT \`FK_6be6922a86211449f6f74f5078e\` FOREIGN KEY (\`roomId\`) REFERENCES \`chat_rooms\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` ADD CONSTRAINT \`FK_9fa0373c1451ad384fc6a74aa8c\` FOREIGN KEY (\`roomId\`) REFERENCES \`chat_rooms\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` ADD CONSTRAINT \`FK_fc6b58e41e9a871dacbe9077def\` FOREIGN KEY (\`senderId\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`notification_logs\` ADD CONSTRAINT \`FK_2ec693ac337fceedf38d223a759\` FOREIGN KEY (\`recipientId\`) REFERENCES \`users\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`notification_logs\` DROP FOREIGN KEY \`FK_2ec693ac337fceedf38d223a759\``);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` DROP FOREIGN KEY \`FK_fc6b58e41e9a871dacbe9077def\``);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` DROP FOREIGN KEY \`FK_9fa0373c1451ad384fc6a74aa8c\``);
        await queryRunner.query(`ALTER TABLE \`chat_participants\` DROP FOREIGN KEY \`FK_6be6922a86211449f6f74f5078e\``);
        await queryRunner.query(`ALTER TABLE \`chat_participants\` DROP FOREIGN KEY \`FK_fb6add83b1a7acc94433d385692\``);
        await queryRunner.query(`ALTER TABLE \`friends\` DROP FOREIGN KEY \`FK_8324d0e3338383d3ff1da5404b5\``);
        await queryRunner.query(`ALTER TABLE \`friends\` DROP FOREIGN KEY \`FK_0c4c4b18d8a52c580213a40c084\``);
        await queryRunner.query(`DROP TABLE \`notification_logs\``);
        await queryRunner.query(`DROP TABLE \`chat_rooms\``);
        await queryRunner.query(`DROP INDEX \`chat_messages_sender_id_idx\` ON \`chat_messages\``);
        await queryRunner.query(`DROP INDEX \`chat_messages_room_id_idx\` ON \`chat_messages\``);
        await queryRunner.query(`DROP TABLE \`chat_messages\``);
        await queryRunner.query(`DROP INDEX \`IDX_fc0fec641d5e9060a9b182f5c5\` ON \`chat_participants\``);
        await queryRunner.query(`DROP INDEX \`chat_participants_room_id_idx\` ON \`chat_participants\``);
        await queryRunner.query(`DROP INDEX \`chat_participants_user_id_idx\` ON \`chat_participants\``);
        await queryRunner.query(`DROP TABLE \`chat_participants\``);
        await queryRunner.query(`DROP INDEX \`friends_user_id_idx\` ON \`friends\``);
        await queryRunner.query(`DROP TABLE \`friends\``);
        await queryRunner.query(`DROP INDEX \`deleted_users_nickname_idx\` ON \`deleted_users\``);
        await queryRunner.query(`DROP INDEX \`deleted_users_email_idx\` ON \`deleted_users\``);
        await queryRunner.query(`DROP TABLE \`deleted_users\``);
        await queryRunner.query(`DROP INDEX \`IDX_97672ac88f789774dd47f7c8be\` ON \`users\``);
        await queryRunner.query(`DROP INDEX \`IDX_ad02a1be8707004cb805a4b502\` ON \`users\``);
        await queryRunner.query(`DROP INDEX \`users_nickname_idx\` ON \`users\``);
        await queryRunner.query(`DROP INDEX \`users_email_idx\` ON \`users\``);
        await queryRunner.query(`DROP TABLE \`users\``);
    }

}
