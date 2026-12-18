import { MigrationInterface, QueryRunner } from "typeorm";

export class AddPasswordResetToUser1744418379478 implements MigrationInterface {
    name = 'AddPasswordResetToUser1744418379478'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`users\` ADD \`passwordResetToken\` varchar(36) NULL`);
        await queryRunner.query(`ALTER TABLE \`users\` ADD \`passwordResetTokenExpires\` timestamp NULL`);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`phone\` \`phone\` varchar(20) NULL`);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`name\` \`name\` varchar(50) NULL`);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`nickname\` \`nickname\` varchar(30) NULL`);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`password\` \`password\` varchar(255) NULL`);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`emailVerificationToken\` \`emailVerificationToken\` varchar(36) NULL`);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`emailVerificationExpires\` \`emailVerificationExpires\` timestamp NULL`);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`profileImageUrl\` \`profileImageUrl\` varchar(255) NULL`);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`statusMessage\` \`statusMessage\` varchar(100) NULL`);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`hashedRefreshToken\` \`hashedRefreshToken\` varchar(255) NULL`);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`fcmToken\` \`fcmToken\` text NULL`);
        await queryRunner.query(`ALTER TABLE \`deleted_users\` CHANGE \`phone\` \`phone\` varchar(20) NULL`);
        await queryRunner.query(`ALTER TABLE \`deleted_users\` CHANGE \`name\` \`name\` varchar(50) NULL`);
        await queryRunner.query(`ALTER TABLE \`deleted_users\` CHANGE \`nickname\` \`nickname\` varchar(30) NULL`);
        await queryRunner.query(`ALTER TABLE \`deleted_users\` CHANGE \`profileImageUrl\` \`profileImageUrl\` varchar(255) NULL`);
        await queryRunner.query(`ALTER TABLE \`deleted_users\` CHANGE \`statusMessage\` \`statusMessage\` varchar(100) NULL`);
        await queryRunner.query(`ALTER TABLE \`friends\` DROP FOREIGN KEY \`FK_8324d0e3338383d3ff1da5404b5\``);
        await queryRunner.query(`ALTER TABLE \`friends\` CHANGE \`linkedUserId\` \`linkedUserId\` varchar(255) NULL`);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` DROP FOREIGN KEY \`FK_fc6b58e41e9a871dacbe9077def\``);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` CHANGE \`senderId\` \`senderId\` varchar(255) NULL`);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` CHANGE \`content\` \`content\` text NULL`);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` CHANGE \`filePath\` \`filePath\` varchar(255) NULL`);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` CHANGE \`fileName\` \`fileName\` varchar(255) NULL`);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` CHANGE \`fileSize\` \`fileSize\` int NULL`);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` CHANGE \`mimeType\` \`mimeType\` varchar(100) NULL`);
        await queryRunner.query(`ALTER TABLE \`chat_rooms\` CHANGE \`name\` \`name\` varchar(100) NULL`);
        await queryRunner.query(`ALTER TABLE \`notification_logs\` CHANGE \`data\` \`data\` text NULL`);
        await queryRunner.query(`ALTER TABLE \`notification_logs\` CHANGE \`messageId\` \`messageId\` varchar(255) NULL`);
        await queryRunner.query(`ALTER TABLE \`notification_logs\` CHANGE \`errorMessage\` \`errorMessage\` text NULL`);
        await queryRunner.query(`ALTER TABLE \`friends\` ADD CONSTRAINT \`FK_8324d0e3338383d3ff1da5404b5\` FOREIGN KEY (\`linkedUserId\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` ADD CONSTRAINT \`FK_fc6b58e41e9a871dacbe9077def\` FOREIGN KEY (\`senderId\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`chat_messages\` DROP FOREIGN KEY \`FK_fc6b58e41e9a871dacbe9077def\``);
        await queryRunner.query(`ALTER TABLE \`friends\` DROP FOREIGN KEY \`FK_8324d0e3338383d3ff1da5404b5\``);
        await queryRunner.query(`ALTER TABLE \`notification_logs\` CHANGE \`errorMessage\` \`errorMessage\` text NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`notification_logs\` CHANGE \`messageId\` \`messageId\` varchar(255) NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`notification_logs\` CHANGE \`data\` \`data\` text NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`chat_rooms\` CHANGE \`name\` \`name\` varchar(100) NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` CHANGE \`mimeType\` \`mimeType\` varchar(100) NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` CHANGE \`fileSize\` \`fileSize\` int NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` CHANGE \`fileName\` \`fileName\` varchar(255) NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` CHANGE \`filePath\` \`filePath\` varchar(255) NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` CHANGE \`content\` \`content\` text NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` CHANGE \`senderId\` \`senderId\` varchar(255) NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` ADD CONSTRAINT \`FK_fc6b58e41e9a871dacbe9077def\` FOREIGN KEY (\`senderId\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`friends\` CHANGE \`linkedUserId\` \`linkedUserId\` varchar(255) NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`friends\` ADD CONSTRAINT \`FK_8324d0e3338383d3ff1da5404b5\` FOREIGN KEY (\`linkedUserId\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`deleted_users\` CHANGE \`statusMessage\` \`statusMessage\` varchar(100) NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`deleted_users\` CHANGE \`profileImageUrl\` \`profileImageUrl\` varchar(255) NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`deleted_users\` CHANGE \`nickname\` \`nickname\` varchar(30) NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`deleted_users\` CHANGE \`name\` \`name\` varchar(50) NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`deleted_users\` CHANGE \`phone\` \`phone\` varchar(20) NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`fcmToken\` \`fcmToken\` text NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`hashedRefreshToken\` \`hashedRefreshToken\` varchar(255) NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`statusMessage\` \`statusMessage\` varchar(100) NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`profileImageUrl\` \`profileImageUrl\` varchar(255) NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`emailVerificationExpires\` \`emailVerificationExpires\` timestamp NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`emailVerificationToken\` \`emailVerificationToken\` varchar(36) NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`password\` \`password\` varchar(255) NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`nickname\` \`nickname\` varchar(30) NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`name\` \`name\` varchar(50) NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`users\` CHANGE \`phone\` \`phone\` varchar(20) NULL DEFAULT 'NULL'`);
        await queryRunner.query(`ALTER TABLE \`users\` DROP COLUMN \`passwordResetTokenExpires\``);
        await queryRunner.query(`ALTER TABLE \`users\` DROP COLUMN \`passwordResetToken\``);
    }

}
