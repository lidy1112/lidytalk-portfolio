const mysql = require('mysql2/promise');
const { parse } = require('dotenv');
const { readFileSync } = require('node:fs');
async function main() {
  const c = parse(readFileSync('.env.production'));
  const db = await mysql.createConnection({
    host: c.DATABASE_HOST,
    port: Number(c.DATABASE_PORT || 3306),
    user: c.DATABASE_USERNAME,
    password: c.DATABASE_PASSWORD,
    database: c.DATABASE_NAME,
  });
  try {
    await db.query(`CREATE TABLE IF NOT EXISTS safety_reports (
 id varchar(36) PRIMARY KEY, reporterId varchar(36) NOT NULL,targetUserId varchar(36) NOT NULL,
 roomId varchar(36) NULL,messageId varchar(36) NULL,reason varchar(20) NOT NULL,
 details text NOT NULL,snapshot longtext NULL,status varchar(20) NOT NULL DEFAULT 'open',adminNote text NULL,
 createdAt datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),updatedAt datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
 INDEX safety_status_created(status,createdAt),INDEX safety_reporter(reporterId)) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    const [[table]] = await db.query("SELECT TABLE_COLLATION FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='safety_reports'");
    if(table.TABLE_COLLATION !== 'utf8mb4_unicode_ci') {
      await db.query('ALTER TABLE safety_reports CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
    }
    await db.query(`CREATE TABLE IF NOT EXISTS chat_room_preferences (
      userId varchar(36) NOT NULL,roomId varchar(36) NOT NULL,
      isMuted tinyint(1) NOT NULL DEFAULT 0,isPinned tinyint(1) NOT NULL DEFAULT 0,
      pinnedAt datetime(6) NULL,botLanguage varchar(16) NULL,
      updatedAt datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
      PRIMARY KEY(userId,roomId),INDEX chat_room_preferences_room(roomId)
    ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    const [botLanguageCol] = await db.query("SHOW COLUMNS FROM chat_room_preferences LIKE 'botLanguage'");
    if (!botLanguageCol.length) {
      await db.query('ALTER TABLE chat_room_preferences ADD COLUMN botLanguage varchar(16) NULL AFTER pinnedAt');
    }
    const [reactionColumn] = await db.query("SHOW COLUMNS FROM chat_messages LIKE 'reactions'");
    if (!reactionColumn.length) await db.query('ALTER TABLE chat_messages ADD COLUMN reactions JSON NULL');
    const [replyColumn] = await db.query("SHOW COLUMNS FROM chat_messages LIKE 'reply'");
    if (!replyColumn.length) await db.query('ALTER TABLE chat_messages ADD COLUMN reply JSON NULL');
    const [metadataColumn] = await db.query("SHOW COLUMNS FROM chat_messages LIKE 'metadata'");
    if (!metadataColumn.length) await db.query('ALTER TABLE chat_messages ADD COLUMN metadata JSON NULL');
    const [lastReadColumn] = await db.query("SHOW COLUMNS FROM chat_participants LIKE 'lastReadAt'");
    if (!lastReadColumn.length) await db.query('ALTER TABLE chat_participants ADD COLUMN lastReadAt datetime(6) NULL');
    for (const [col, def] of [
      ['pinnedMessageId', 'varchar(36) NULL'],
      ['pinnedBy', 'varchar(36) NULL'],
      ['pinnedAt', 'datetime(6) NULL'],
    ]) {
      const [existing] = await db.query(`SHOW COLUMNS FROM chat_rooms LIKE '${col}'`);
      if (!existing.length) await db.query(`ALTER TABLE chat_rooms ADD COLUMN ${col} ${def}`);
    }
    const [hidePreviewCol] = await db.query("SHOW COLUMNS FROM users LIKE 'hideNotificationPreview'");
    if (!hidePreviewCol.length) {
      await db.query('ALTER TABLE users ADD COLUMN hideNotificationPreview tinyint(1) NOT NULL DEFAULT 0');
    }
    for (const column of ['googleSubject', 'appleSubject']) {
      const [existing] = await db.execute("SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='users' AND COLUMN_NAME=?", [column]);
      if (!existing.length) {
        await db.query(`ALTER TABLE users ADD COLUMN ${column} varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL UNIQUE`);
      }
    }
    await db.query(`CREATE TABLE IF NOT EXISTS user_sessions (
      id varchar(36) PRIMARY KEY,
      userId varchar(36) NOT NULL,
      deviceType varchar(20) NOT NULL,
      sessionTokenId varchar(36) NOT NULL,
      hashedRefreshToken varchar(255) NULL,
      fcmToken text NULL,
      platform varchar(16) NULL,
      voipToken text NULL,
      locale varchar(16) NULL,
      createdAt datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
      updatedAt datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
      UNIQUE KEY uq_user_sessions_user_device (userId, deviceType),
      INDEX idx_user_sessions_user (userId)
    ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    for (const [col, def] of [
      ['platform', 'varchar(16) NULL'],
      ['voipToken', 'text NULL'],
      ['locale', 'varchar(16) NULL'],
    ]) {
      const [existing] = await db.query(`SHOW COLUMNS FROM user_sessions LIKE '${col}'`);
      if (!existing.length) {
        await db.query(`ALTER TABLE user_sessions ADD COLUMN ${col} ${def}`);
      }
    }
    for (const [col, def] of [
      ['proExpiresAt', 'datetime(6) NULL'],
      ['proPlan', 'varchar(64) NULL'],
      ['proPlatform', 'varchar(16) NULL'],
      ['proAutoRenew', 'tinyint(1) NOT NULL DEFAULT 0'],
      ['proOriginalTransactionId', 'varchar(255) NULL'],
      ['proPurchaseToken', 'varchar(512) NULL'],
      ['autoTranslateEnabled', 'tinyint(1) NOT NULL DEFAULT 0'],
    ]) {
      const [existing] = await db.query(`SHOW COLUMNS FROM users LIKE '${col}'`);
      if (!existing.length) {
        await db.query(`ALTER TABLE users ADD COLUMN ${col} ${def}`);
      }
    }
    await db.query(`CREATE TABLE IF NOT EXISTS subscription_transactions (
      id varchar(36) PRIMARY KEY,
      userId varchar(36) NOT NULL,
      store varchar(16) NOT NULL,
      productId varchar(64) NOT NULL,
      transactionId varchar(255) NOT NULL,
      originalTransactionId varchar(255) NULL,
      purchaseToken varchar(512) NULL,
      environment varchar(32) NOT NULL DEFAULT 'production',
      expiresAt datetime(6) NOT NULL,
      autoRenewing tinyint(1) NOT NULL DEFAULT 1,
      rawPayloadSummary text NULL,
      createdAt datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
      updatedAt datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
      UNIQUE KEY idx_sub_tx_store_tx (store, transactionId),
      INDEX idx_sub_tx_user (userId),
      INDEX idx_sub_tx_original_tx (store, originalTransactionId)
    ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    console.log('Safety and conversation settings schema ready');
  } finally {
    await db.end();
  }
}
main().catch((e) => {
  console.error('Safety schema failed:', e.code || e.name);
  process.exitCode = 1;
});
