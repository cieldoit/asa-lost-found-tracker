// One-time, explicit bootstrap for an empty ASA database only.
// Usage: node scripts/bootstrap-fresh-database.cjs --apply --confirm-empty-database=defaultdb
const db = require('../db');

const expectedDatabase = process.env.DB_NAME;
const apply = process.argv.includes('--apply');
const confirmation = process.argv.find(value => value.startsWith('--confirm-empty-database='))?.split('=')[1];

const ddl = [
  `CREATE TABLE USERS (
    userID INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    userName VARCHAR(50) NOT NULL,
    email VARCHAR(160) NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(30) NOT NULL,
    userStatus VARCHAR(20) NOT NULL DEFAULT 'pending',
    profilePhotoData LONGTEXT NULL,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    authVersion INT NOT NULL DEFAULT 0,
    responsibilityAgreedAt TIMESTAMP NULL DEFAULT NULL,
    UNIQUE KEY uq_users_username (userName),
    UNIQUE KEY uq_users_email (email),
    KEY idx_users_status_role (userStatus, role)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE CATEGORIES (
    categoryID INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    categoryName VARCHAR(100) NOT NULL UNIQUE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE STORAGE_LOCATIONS (
    locationID INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    storageName VARCHAR(200) NOT NULL,
    building VARCHAR(255) NOT NULL,
    photoData LONGTEXT NULL,
    isActive TINYINT(1) NOT NULL DEFAULT 1,
    isPickupLocation TINYINT(1) NOT NULL DEFAULT 0,
    KEY idx_storage_active_type (isActive, isPickupLocation),
    KEY idx_storage_name (storageName)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE ITEMS (
    itemID INT NOT NULL PRIMARY KEY,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    userID INT NOT NULL,
    title VARCHAR(120) NOT NULL,
    description TEXT NOT NULL,
    dateOccured DATE NOT NULL,
    itemType VARCHAR(10) NOT NULL,
    categoryID INT NOT NULL,
    locationID INT NULL,
    locationDetail VARCHAR(255) NOT NULL,
    itemPhotoData LONGTEXT NULL,
    editedAt TIMESTAMP NULL DEFAULT NULL,
    itemStatus VARCHAR(20) NOT NULL DEFAULT 'approved',
    resolvedAt TIMESTAMP NULL DEFAULT NULL,
    finderName VARCHAR(100) NULL,
    finderContact VARCHAR(160) NULL,
    donationNoticeSentAt TIMESTAMP NULL DEFAULT NULL,
    foundTurnedOverAt TIMESTAMP NULL DEFAULT NULL,
    foundTurnoverNoticeAt TIMESTAMP NULL DEFAULT NULL,
    foundTurnoverAdminID INT NULL,
    KEY idx_items_user_created (userID, createdAt),
    KEY idx_items_type_status (itemType, itemStatus, resolvedAt, createdAt),
    CONSTRAINT fk_items_user FOREIGN KEY (userID) REFERENCES USERS(userID),
    CONSTRAINT fk_items_category FOREIGN KEY (categoryID) REFERENCES CATEGORIES(categoryID),
    CONSTRAINT fk_items_location FOREIGN KEY (locationID) REFERENCES STORAGE_LOCATIONS(locationID),
    CONSTRAINT fk_items_turnover_admin FOREIGN KEY (foundTurnoverAdminID) REFERENCES USERS(userID)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE CLAIMS (
    claimID INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    userID INT NOT NULL,
    itemID INT NOT NULL,
    proof VARCHAR(300) NOT NULL,
    claimStatus VARCHAR(20) NOT NULL DEFAULT 'pending',
    attachment LONGTEXT NULL,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    pickupLocation VARCHAR(255) NULL,
    pickupSchedule VARCHAR(255) NULL,
    adminNote TEXT NULL,
    retrievedAt TIMESTAMP NULL DEFAULT NULL,
    approvedByUserID INT NULL,
    UNIQUE KEY uq_claim_user_item (userID, itemID),
    KEY idx_claim_item_status (itemID, claimStatus),
    CONSTRAINT fk_claim_user FOREIGN KEY (userID) REFERENCES USERS(userID),
    CONSTRAINT fk_claim_item FOREIGN KEY (itemID) REFERENCES ITEMS(itemID),
    CONSTRAINT fk_claim_approver FOREIGN KEY (approvedByUserID) REFERENCES USERS(userID)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE NOTIFICATIONS (
    notifID INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    userID INT NOT NULL,
    itemID INT NULL,
    message TEXT NOT NULL,
    isRead TINYINT(1) NOT NULL DEFAULT 0,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_notifications_user_date (userID, createdAt, notifID),
    CONSTRAINT fk_notifications_user FOREIGN KEY (userID) REFERENCES USERS(userID)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE ITEM_APPEALS (
    reportID INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    reportedBy INT NULL,
    itemID INT NOT NULL,
    reason VARCHAR(40) NOT NULL DEFAULT 'other',
    details TEXT NOT NULL,
    reportStatus VARCHAR(20) NOT NULL DEFAULT 'new',
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_item_appeals_item (itemID, createdAt),
    KEY idx_item_appeals_status (reportStatus, createdAt),
    CONSTRAINT fk_item_appeals_user FOREIGN KEY (reportedBy) REFERENCES USERS(userID),
    CONSTRAINT fk_item_appeals_item FOREIGN KEY (itemID) REFERENCES ITEMS(itemID)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IMAGES (
    imageID INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    itemID INT NOT NULL,
    imageData LONGTEXT NULL,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_images_item (itemID),
    CONSTRAINT fk_images_item FOREIGN KEY (itemID) REFERENCES ITEMS(itemID)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
];

async function main() {
  if (!apply || !expectedDatabase || confirmation !== expectedDatabase) {
    console.error('Refusing to bootstrap. Specify --apply and confirm the exact DB_NAME with --confirm-empty-database=<DB_NAME>.');
    process.exitCode = 2;
    return;
  }

  const [existing] = await db.execute(
    "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'"
  );
  if (existing.length) {
    console.error('Refusing to bootstrap: the selected database already contains tables. Nothing was changed.');
    process.exitCode = 2;
    return;
  }

  for (const statement of ddl) await db.execute(statement);
  for (const name of ['Accessories', 'Books / Stationery', 'Clothing', 'Documents', 'Electronics', 'Keys', 'Others']) {
    await db.execute('INSERT INTO CATEGORIES (categoryName) VALUES (?)', [name]);
  }

  // Reuse the application's existing location, verification, retention,
  // claim and support-table initialization, then enforce its schema checks.
  const app = require('../server');
  await app.initializeDatabaseForOperator();
  console.log('Fresh ASA schema created and verified. No user accounts or item records were created.');
}

main().catch(() => {
  console.error('Fresh-database bootstrap failed. Check the target and review its schema before retrying.');
  process.exitCode = 1;
}).finally(() => db.end());
