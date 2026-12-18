'use strict';
// One explicit, operator-reviewed repair. No matching by display name or phone.
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const mysql = require('mysql2/promise');
const { parse } = require('dotenv');
async function main() {
  const [ownerId, newUserId, expectedEmail, oldIdsCsv, backupPath, mode] = process.argv.slice(2);
  const oldIds = (oldIdsCsv || '').split(',').filter(Boolean);
  if (!ownerId || !newUserId || !expectedEmail || !oldIds.length || !backupPath) {
    throw new Error('Usage: node scripts/repair-rejoined-friend.cjs ownerId newUserId email obsoleteIdsCsv backupPath [--apply]');
  }
  const config = parse(fs.readFileSync('.env.production'));
  const db = await mysql.createConnection({ host: config.DATABASE_HOST, port: Number(config.DATABASE_PORT || 3306), user: config.DATABASE_USERNAME, password: config.DATABASE_PASSWORD, database: config.DATABASE_NAME });
  try {
    await db.beginTransaction();
    const [[account]] = await db.execute('SELECT id,email,nickname,isEmailVerified,password IS NOT NULL AS registered FROM users WHERE id=? FOR UPDATE', [newUserId]);
    if (!account || account.email !== expectedEmail || !account.isEmailVerified || !account.registered || ownerId === newUserId) throw new Error('Target identity validation failed');
    const [[{ history }]] = await db.execute('SELECT COUNT(*) AS history FROM deleted_users WHERE email=? AND id<>?', [expectedEmail, newUserId]);
    if (!history) throw new Error('No confirmed rejoin history');
    const [[{ sharedRooms }]] = await db.execute('SELECT COUNT(*) AS sharedRooms FROM chat_participants a JOIN chat_participants b ON a.roomId=b.roomId WHERE a.userId=? AND b.userId=?', [ownerId, newUserId]);
    if (!sharedRooms) throw new Error('No existing conversation between selected identities');
    const [rows] = await db.execute(`SELECT * FROM friends WHERE id IN (${oldIds.map(() => '?').join(',')}) FOR UPDATE`, oldIds);
    if (rows.length !== oldIds.length || rows.some(r => r.userId !== ownerId || r.linkedUserId !== null || r.deletedAt !== null || (typeof r.phones === 'string' ? JSON.parse(r.phones) : r.phones).length !== 0)) throw new Error('Obsolete records changed; inspect before retrying');
    const [active] = await db.execute('SELECT * FROM friends WHERE userId=? AND linkedUserId=? AND deletedAt IS NULL FOR UPDATE', [ownerId, newUserId]);
    if (active.length > 1) throw new Error('Duplicate active links require manual review');
    if (mode !== '--apply') {
      console.log(JSON.stringify({ dryRun: true, obsoleteRecords: rows.length, activeRecords: active.length, verifiedRejoinedAccount: true, sharedRooms }));
      await db.rollback();
      return;
    }
    // Durable recovery copy outside the source tree, before any mutation.
    fs.writeFileSync(backupPath, JSON.stringify({ capturedAt: new Date().toISOString(), ownerId, newUserId, oldRows: rows, previousActiveRows: active }, null, 2), { flag: 'wx', mode: 0o600 });
    const favorite = rows.some(r => r.isFavorite) || active.some(r => r.isFavorite);
    const blocked = rows.some(r => r.isBlocked) || active.some(r => r.isBlocked);
    const friendId = active[0]?.id || randomUUID();
    if (active.length) {
      await db.execute('UPDATE friends SET isFavorite=?,isBlocked=?,updatedAt=CURRENT_TIMESTAMP(6) WHERE id=?', [favorite, blocked, friendId]);
    } else {
      await db.execute('INSERT INTO friends (id,userId,name,phones,linkedUserId,isFavorite,isBlocked,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,CURRENT_TIMESTAMP(6),CURRENT_TIMESTAMP(6))', [friendId, ownerId, rows[0].name, JSON.stringify([]), newUserId, favorite, blocked]);
    }
    await db.execute(`UPDATE friends SET deletedAt=CURRENT_TIMESTAMP(6),updatedAt=CURRENT_TIMESTAMP(6) WHERE id IN (${oldIds.map(() => '?').join(',')})`, oldIds);
    await db.commit();
    console.log(JSON.stringify({ repaired: true, archivedRecords: rows.length, activeFriendId: friendId, recoveryFile: backupPath }));
  } catch (error) { await db.rollback(); throw error; }
  finally { await db.end(); }
}
main().catch(error => { console.error(error.code || error.message); process.exitCode = 1; });
