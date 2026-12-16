// Read-only by default. Run --apply only after an authorized backup and review.
const db = require('../db');
const apply = process.argv.includes('--apply');
async function main() {
  const [duplicates] = await db.execute('SELECT userID, itemID, COUNT(*) AS n FROM CLAIMS GROUP BY userID, itemID HAVING COUNT(*) > 1');
  const [conflicts] = await db.execute("SELECT itemID, COUNT(*) AS n FROM CLAIMS WHERE claimStatus = 'approved' GROUP BY itemID HAVING COUNT(*) > 1");
  const [columns] = await db.execute('SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()');
  const has = (table, column) => columns.some(c => c.TABLE_NAME.toUpperCase() === table && c.COLUMN_NAME.toLowerCase() === column.toLowerCase());
  const [indexes] = await db.execute("SELECT INDEX_NAME, NON_UNIQUE, GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) AS cols FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'CLAIMS' GROUP BY INDEX_NAME, NON_UNIQUE");
  const unique = indexes.some(i => !Number(i.NON_UNIQUE) && ['userID,itemID','itemID,userID'].includes(i.cols));
  console.log(JSON.stringify({ mode: apply ? 'apply' : 'preflight', duplicateGroups: duplicates.length, conflictingApprovals: conflicts.length, claimUniqueIndex: unique,
    otpDigestPresent: has('OTP_VERIFICATIONS','codeDigest'), resetTablePresent: has('PASSWORD_RESETS','resetID') }));
  if (!apply) return;
  if (duplicates.length || conflicts.length) throw Error('Resolve conflicting records manually before applying constraints.');
  const add = async (table, column, definition) => { if (!has(table, column)) await db.execute('ALTER TABLE ' + table + ' ADD COLUMN ' + column + ' ' + definition); };
  await add('USERS','profilePhotoData','LONGTEXT NULL');
  await add('ITEMS','itemPhotoData','LONGTEXT NULL');
  await add('ITEMS','editedAt','TIMESTAMP NULL DEFAULT NULL');
  await add('USERS','createdAt','TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
  await add('ITEMS','donationNoticeSentAt','TIMESTAMP NULL DEFAULT NULL');
  await add('ITEMS','foundTurnedOverAt','TIMESTAMP NULL DEFAULT NULL');
  await add('ITEMS','foundTurnoverNoticeAt','TIMESTAMP NULL DEFAULT NULL');
  await add('ITEMS','foundTurnoverAdminID','INT NULL');
  await add('USERS','authVersion','INT NOT NULL DEFAULT 0');
  await add('USERS','responsibilityAgreedAt','TIMESTAMP NULL DEFAULT NULL');
  await add('ITEMS','resolvedAt','TIMESTAMP NULL DEFAULT NULL');
  await add('ITEMS','finderName','VARCHAR(100) NULL');
  await add('ITEMS','finderContact','VARCHAR(160) NULL');
  for (const [column, definition] of Object.entries({ pickupLocation:'VARCHAR(255) NULL', pickupSchedule:'VARCHAR(255) NULL', adminNote:'TEXT NULL', attachment:'TEXT NULL', retrievedAt:'TIMESTAMP NULL DEFAULT NULL', approvedByUserID:'INT NULL' })) await add('CLAIMS',column,definition);
  await db.execute('CREATE TABLE IF NOT EXISTS OTP_VERIFICATIONS (otpID INT NOT NULL AUTO_INCREMENT PRIMARY KEY, email VARCHAR(160) NOT NULL, otpCode VARCHAR(64) NOT NULL, codeDigest CHAR(64) NULL, expiresAt DATETIME NOT NULL, attempts INT NOT NULL DEFAULT 0, createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, KEY idx_otp_email (email))');
  await add('OTP_VERIFICATIONS','codeDigest','CHAR(64) NULL');
  await add('OTP_VERIFICATIONS','attempts','INT NOT NULL DEFAULT 0');
  await db.execute('CREATE TABLE IF NOT EXISTS PASSWORD_RESETS (resetID INT NOT NULL AUTO_INCREMENT PRIMARY KEY, email VARCHAR(160) NOT NULL UNIQUE, token CHAR(64) NOT NULL UNIQUE, expiresAt DATETIME NOT NULL, createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)');
  await db.execute('CREATE TABLE IF NOT EXISTS REPORT_RESERVATIONS (id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, userID INT NOT NULL, itemType VARCHAR(5) NOT NULL, used BOOLEAN NOT NULL DEFAULT 0, requestKey VARCHAR(80) NULL, createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE KEY uq_report_reservation_request (userID,requestKey))');
  await add('REPORT_RESERVATIONS','requestKey','VARCHAR(80) NULL');
  const [reservationIndexes] = await db.execute("SELECT INDEX_NAME, NON_UNIQUE, GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) AS cols FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'REPORT_RESERVATIONS' GROUP BY INDEX_NAME, NON_UNIQUE");
  if (!reservationIndexes.some(i => !Number(i.NON_UNIQUE) && i.cols === 'userID,requestKey')) await db.execute('ALTER TABLE REPORT_RESERVATIONS ADD UNIQUE KEY uq_report_reservation_request (userID,requestKey)');
  const [reservationConflicts] = await db.execute('SELECT r.id FROM REPORT_RESERVATIONS r JOIN ITEMS i ON i.itemID=r.id WHERE r.userID<>i.userID OR BINARY LOWER(r.itemType)<>BINARY LOWER(i.itemType)');
  if (reservationConflicts.length) throw Error('Review conflicting report reservations manually.');
  await db.execute('INSERT IGNORE INTO REPORT_RESERVATIONS(id,userID,itemType,createdAt,used) SELECT itemID,userID,itemType,createdAt,1 FROM ITEMS');
  await db.execute('UPDATE REPORT_RESERVATIONS r JOIN ITEMS i ON i.itemID=r.id SET r.used=1');
  for (const [column, definition] of Object.entries({ isActive:'TINYINT(1) NOT NULL DEFAULT 1', isPickupLocation:'TINYINT(1) NOT NULL DEFAULT 0', photoData:'LONGTEXT NULL' })) await add('STORAGE_LOCATIONS',column,definition);
  if (!unique) await db.execute('ALTER TABLE CLAIMS ADD UNIQUE KEY uq_claim_user_item (userID,itemID)');
  console.log('Additive migration completed. Review the application schema before starting.');
}
main().catch(() => { console.error('Migration stopped. Review schema and permissions securely.'); process.exitCode = 1; }).finally(() => db.end());
