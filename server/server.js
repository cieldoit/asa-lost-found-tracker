const reportCode = require('./report-code');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const path = require('path');
require('dotenv').config();

const db = require('./db');
const transporter = require('./mailer');
const realtime = require('./realtime');
const media = require('./media');
const deleteItem = require('./delete-item');
const sessionCurrent = require('./session-version');

const app = express();

const ASA_EMAIL_FROM = `"ASA" <${process.env.EMAIL_USER}>`;

const OTP_EXPIRY_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const EMAIL_VERIFICATION_LINK_EXPIRY_MS = 24 * 60 * 60 * 1000;
function escapeEmailHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  }[ch]));
}

function buildVerificationEmail({ code, verificationUrl, name = 'there', intro = 'Verify your email address to activate your ASA account.' }) {
  const safeCode = escapeEmailHtml(code);
  const safeUrl = escapeEmailHtml(verificationUrl);
  const safeName = escapeEmailHtml(name);
  const safeIntro = escapeEmailHtml(intro);

  return `
<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#f4f7f2;font-family:Arial,Helvetica,sans-serif;color:#172016;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7f2;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #dfe7dc;box-shadow:0 12px 32px rgba(26,92,42,0.12);">
            <tr>
              <td style="background:#1a5c2a;padding:24px 28px;color:#ffffff;">
                <div style="font-size:13px;letter-spacing:0.12em;text-transform:uppercase;font-weight:700;color:#f5c518;">ASA</div>
                <h1 style="margin:8px 0 0;font-size:24px;line-height:1.25;font-weight:800;">Verify your email address</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:30px 28px;">
                <p style="margin:0 0 12px;font-size:15px;line-height:1.7;color:#2f3b2d;">Hi ${safeName},</p>
                <p style="margin:0 0 24px;font-size:15px;line-height:1.7;color:#2f3b2d;">${safeIntro}</p>
                <p style="margin:0 0 18px;font-size:14px;line-height:1.7;color:#4b5b45;">Choose either verification method:</p>
                <div style="text-align:center;margin:0 0 24px;">
                  <a href="${safeUrl}" style="display:inline-block;background:#1a5c2a;color:#ffffff;text-decoration:none;font-weight:700;padding:14px 24px;border-radius:10px;">Verify my email</a>
                </div>
                <p style="margin:0 0 10px;font-size:14px;line-height:1.7;color:#4b5b45;">Or enter this code on the ASA verification page:</p>
                <div style="background:#f8faf5;border:1px solid #e1eadf;border-radius:16px;padding:22px;text-align:center;margin:0 0 20px;">
                  <div style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#66735f;font-weight:700;margin-bottom:10px;">6-digit verification code</div>
                  <div style="font-size:36px;line-height:1;letter-spacing:0.22em;font-weight:800;color:#1a5c2a;">${safeCode}</div>
                </div>
                <p style="margin:0 0 18px;font-size:14px;line-height:1.7;color:#4b5b45;">The link expires in <strong>24 hours</strong>; the code expires in <strong>10 minutes</strong>. For your security, do not share either one.</p>
                <p style="margin:0;font-size:13px;line-height:1.7;color:#6b7667;">If you did not create an ASA account, you can safely ignore this email.</p>
              </td>
            </tr>
            <tr>
              <td style="background:#fbfcf8;border-top:1px solid #e8efe5;padding:18px 28px;text-align:center;">
                <p style="margin:0;font-size:12px;line-height:1.6;color:#778274;">ASA Lost and Found Tracker</p>
                <p style="margin:3px 0 0;font-size:12px;line-height:1.6;color:#9aa495;">Helping the CSU community return lost items safely.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

async function sendVerificationEmail({ email, name = 'there', intro, enforceCooldown = true }) {
  const [existingLinks] = await db.execute(
    'SELECT createdAt FROM EMAIL_VERIFICATION_LINKS WHERE email = ? LIMIT 1',
    [email]
  );
  if (enforceCooldown && existingLinks.length && existingLinks[0].createdAt) {
    const elapsedMs = Date.now() - new Date(existingLinks[0].createdAt).getTime();
    if (elapsedMs < OTP_RESEND_COOLDOWN_MS) {
      const retryAfterSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsedMs) / 1000);
      return { sent: false, retryAfterSeconds };
    }
  }

  const token = jwt.sign(
    { purpose: 'asa-email-verification', email },
    process.env.JWT_SECRET,
    { expiresIn: '24h', issuer: 'asa-lost-and-found' }
  );
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const code = crypto.randomInt(100000, 1000000).toString();
  const linkExpiresAt = new Date(Date.now() + EMAIL_VERIFICATION_LINK_EXPIRY_MS);
  const codeExpiresAt = new Date(Date.now() + OTP_EXPIRY_MS);
  const verificationUrl = new URL('/login/verify-email.html', process.env.FRONTEND_URL || 'http://localhost:5000');
  verificationUrl.hash = `token=${encodeURIComponent(token)}`;

  try {
    await db.execute(`
      INSERT INTO EMAIL_VERIFICATION_LINKS (email, tokenHash, expiresAt, createdAt)
      VALUES (?, ?, ?, UTC_TIMESTAMP())
      ON DUPLICATE KEY UPDATE tokenHash = VALUES(tokenHash), expiresAt = VALUES(expiresAt), createdAt = UTC_TIMESTAMP()
    `, [email, tokenHash, linkExpiresAt]);
    await db.execute('DELETE FROM OTP_VERIFICATIONS WHERE email = ?', [email]);
    await db.execute(`
      INSERT INTO OTP_VERIFICATIONS (email, otpCode, expiresAt)
      VALUES (?, ?, ?)
    `, [email, code, codeExpiresAt]);

    await transporter.sendMail({
      from: ASA_EMAIL_FROM,
      to: email,
      subject: 'Verify your ASA account',
      text: `Hi ${name}, ${intro || 'Verify your ASA account.'}\n\nOpen this link to verify your email (expires in 24 hours): ${verificationUrl}\n\nOr enter this 6-digit code on the verification page (expires in 10 minutes): ${code}\n\nIf you did not create an ASA account, you can ignore this email.`,
      html: buildVerificationEmail({ code, verificationUrl: verificationUrl.toString(), name, intro })
    });
  } catch (error) {
    await db.execute('DELETE FROM EMAIL_VERIFICATION_LINKS WHERE email = ? AND tokenHash = ?', [email, tokenHash]).catch(() => {});
    await db.execute('DELETE FROM OTP_VERIFICATIONS WHERE email = ?', [email]).catch(() => {});
    throw error;
  }

  return { sent: true };
}

app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true
}));
app.use(express.json({ limit: '8mb' }));
app.use('/api', require('./routes/password-reset')({ db, mailer: transporter }));

const clientDir = path.resolve(__dirname, '../client');
app.use((req, res, next) => {
  if (['/user/visitor.html', '/login/signupVisitor.html', '/signup/visitor', '/visitor'].includes(req.path)) {
    return res.sendFile(path.join(clientDir, 'login/visitor-disabled.html'));
  }
  next();
});
app.get('/js/vendor/exceljs.min.js', (req, res) => res.sendFile(require.resolve('exceljs/dist/exceljs.min.js')));
app.use(express.static(clientDir, { index: false }));













const PORT = process.env.PORT || 5000;

async function sweepFoundRetentionReminders() {
  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();
    const [dueItems] = await connection.execute(
      `SELECT itemID, title FROM ITEMS
       WHERE itemType = 'found'
         AND LOWER(itemStatus) IN ('pending', 'approved')
         AND resolvedAt IS NULL
         AND createdAt <= DATE_SUB(NOW(), INTERVAL 1 YEAR)
         AND donationNoticeSentAt IS NULL
       FOR UPDATE`
    );
    const [admins] = await connection.execute("SELECT userID FROM USERS WHERE LOWER(role) IN ('admin','administrator') AND userStatus = 'active'");
    if (!admins.length) {
      await connection.commit();
      return;
    }
    for (const item of dueItems) {
      const [updated] = await connection.execute(
        'UPDATE ITEMS SET donationNoticeSentAt = NOW() WHERE itemID = ? AND donationNoticeSentAt IS NULL',
        [item.itemID]
      );
      if (!updated.affectedRows) continue;
      const message = `One-year claim period ended for found item "${item.title}" (report #${item.itemID}). Review its status; no automatic donation or deletion was made.`;
      for (const admin of admins) {
        await connection.execute('INSERT INTO NOTIFICATIONS (userID, itemID, message) VALUES (?, ?, ?)', [admin.userID, item.itemID, message]);
      }
    }
    await connection.commit();
    if (dueItems.length) {
      realtime.emitToRole('admin', 'notifications-changed', { reason: 'found-item-retention-review' });
      realtime.emitToRole('admin', 'admin-data-changed', { reason: 'found-item-retention-review' });
    }
  } catch (err) {
    if (connection) await connection.rollback().catch(() => {});
    console.error('Found item retention reminder failed:', err.message);
  } finally {
    connection?.release();
  }
}

/* ================= AUTH MIDDLEWARE ================= */

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.sendStatus(401);

  jwt.verify(token, process.env.JWT_SECRET, async (err, user) => {
    if (err) return res.sendStatus(403);
    if (!await sessionCurrent(user, res)) return;
    req.user = user;
    next();
  });
}

function authenticateAdmin(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.sendStatus(401);

  jwt.verify(token, process.env.JWT_SECRET, async (err, user) => {
    if (err) return res.sendStatus(403);
    if (!await sessionCurrent(user, res)) return;

    if (!isAdminRole(user.role)) {
      return res.status(403).json({ error: "Admin only" });
    }

    req.admin = user;
    req.user = user;
    next();
  });
}

/* ================= ROUTE MODULES ================= */
const adminRoutes = require('./routes/admin');
const notificationRoutes = require('./routes/notifications');
const chatRoutes = require('./routes/chat');
const issueReportRoutes = require('./routes/issue-reports')({ db, authenticateAdmin });
app.use('/api/notifications', notificationRoutes);
app.use('/api/chat', chatRoutes.router);
app.use('/api/issue-reports', issueReportRoutes.router);

app.get('/api/events', (req, res) => {
  const token = req.query.token;
  if (!token) return res.sendStatus(401);

  jwt.verify(token, process.env.JWT_SECRET, async (err, user) => {
    if (err) return res.sendStatus(403);
    if (!await sessionCurrent(user, res)) return;
    realtime.addClient(user, res);
  });
});


async function ensureStoragePhotoColumn() {
  try {
    await db.execute(`
      ALTER TABLE STORAGE_LOCATIONS
      ADD COLUMN photoData LONGTEXT NULL
    `);
  } catch (err) {
    if (err.code !== 'ER_DUP_FIELDNAME') {
      console.warn('Could not ensure STORAGE_LOCATIONS.photoData:', err.message);
    }
  }
}

async function ensureStorageActiveColumn() {
  try {
    await db.execute(`
      ALTER TABLE STORAGE_LOCATIONS
      ADD COLUMN isActive TINYINT(1) NOT NULL DEFAULT 1
    `);
  } catch (err) {
    if (err.code !== 'ER_DUP_FIELDNAME') throw err;
  }
}

async function ensureStoragePickupTypeColumn() {
  try {
    await db.execute(`
      ALTER TABLE STORAGE_LOCATIONS
      ADD COLUMN isPickupLocation TINYINT(1) NOT NULL DEFAULT 0
    `);
  } catch (err) {
    if (err.code !== 'ER_DUP_FIELDNAME') throw err;
  }
}

async function ensureItemPhotoColumn() {
  try {
    await db.execute(`
      ALTER TABLE ITEMS
      ADD COLUMN itemPhotoData LONGTEXT NULL
    `);
  } catch (err) {
    if (err.code !== 'ER_DUP_FIELDNAME') {
      console.warn('Could not ensure ITEMS.itemPhotoData:', err.message);
    }
  }
}

async function ensureItemEditedAtColumn() {
  try {
    await db.execute(`
      ALTER TABLE ITEMS
      ADD COLUMN editedAt TIMESTAMP NULL DEFAULT NULL
    `);
  } catch (err) {
    if (err.code !== 'ER_DUP_FIELDNAME') {
      console.warn('Could not ensure ITEMS.editedAt:', err.message);
    }
  }
}

async function ensureUserProfilePhotoColumn() {
  try {
    await db.execute(`
      ALTER TABLE USERS
      ADD COLUMN profilePhotoData LONGTEXT NULL
    `);
  } catch (err) {
    if (err.code !== 'ER_DUP_FIELDNAME') {
      console.warn('Could not ensure USERS.profilePhotoData:', err.message);
    }
  }
}

async function ensureUserCreatedAtColumn() {
  try {
    await db.execute(`
      ALTER TABLE USERS
      ADD COLUMN createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    `);
  } catch (err) {
    if (err.code !== 'ER_DUP_FIELDNAME') {
      console.warn('Could not ensure USERS.createdAt:', err.message);
    }
  }
}
async function ensureResponsibilityAgreementColumn() {
  try {
    await db.execute('ALTER TABLE USERS ADD COLUMN responsibilityAgreedAt TIMESTAMP NULL DEFAULT NULL');
  } catch (err) {
    if (err.code !== 'ER_DUP_FIELDNAME') {
      console.warn('Could not ensure USERS.responsibilityAgreedAt:', err.message);
    }
  }
}
async function ensureClaimPickupColumns() {
  const columns = [
    ['pickupLocation', 'VARCHAR(255) NULL'],
    ['pickupSchedule', 'VARCHAR(255) NULL'],
    ['adminNote', 'TEXT NULL'],
    ['attachment', 'TEXT NULL'],
    ['retrievedAt', 'TIMESTAMP NULL DEFAULT NULL'],
    ['approvedByUserID', 'INT NULL']
  ];

  for (const [column, definition] of columns) {
    try {
      await db.execute(`ALTER TABLE CLAIMS ADD COLUMN ${column} ${definition}`);
    } catch (err) {
      if (err.code !== 'ER_DUP_FIELDNAME') {
        console.warn(`Could not ensure CLAIMS.${column}:`, err.message);
      }
    }
  }
}

async function ensureFoundRetentionColumn() {
  try {
    await db.execute('ALTER TABLE ITEMS ADD COLUMN donationNoticeSentAt TIMESTAMP NULL DEFAULT NULL');
  } catch (err) {
    if (err.code !== 'ER_DUP_FIELDNAME') console.warn('Could not ensure ITEMS.donationNoticeSentAt:', err.message);
  }
}

async function ensureItemResolvedAtColumn() {
  try {
    await db.execute('ALTER TABLE ITEMS ADD COLUMN resolvedAt TIMESTAMP NULL DEFAULT NULL');
  } catch (err) {
    if (err.code !== 'ER_DUP_FIELDNAME') throw err;
  }

  // Older releases used `claimed` for both approved claims and completed resolutions.
  // Recover unambiguous completed records while leaving claims awaiting pickup active.
  await db.execute(`
    UPDATE ITEMS i
    SET resolvedAt = COALESCE(i.editedAt, i.createdAt, CURRENT_TIMESTAMP)
    WHERE i.itemStatus = 'claimed'
      AND i.resolvedAt IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM CLAIMS c
        WHERE c.itemID = i.itemID
          AND c.claimStatus = 'approved'
          AND c.retrievedAt IS NULL
      )
  `);
}

const DEFAULT_LAST_SEEN_LOCATIONS = [
  'Guard House', 'Overpass', 'CSU Milk Processing Facility', 'CED Building',
  'CHED Caraga Regional Office', 'Gasoline Station', 'Food Tech. Building',
  'Food Innovation Center', 'Agro-Workshop/ CAA TESDA', 'Tissue Culture Laboratory',
  'CAA Building', 'Green House', 'H.E.R.O Learning Commons', 'S & T Building',
  'Hostel Building (e.i Clinic Office)', 'Executive House', 'Diagnostic Laboratory',
  'Farm Mechanization Center', 'New Administration Building', 'Old Administration Building',
  'Oval', 'ORGMS Office/ Bookstore', 'Annex 3/ Senior High School',
  'University Gymnasium & Cultural Center', 'Physical Fitness Office', 'Old CAS Building',
  'Kinaadman Building', 'CEIT Annex Building', 'Hiraya Building', 'Hinang Building',
  'Chapel', 'Eco-Lodge', 'Old Farm Mechanization Center', "Old Gents' Dormitory",
  'Pig Pens', 'Native Chicken House', 'OATC', 'Vermi House/ Nursery/ Poultry',
  'Botanical Garden', 'COFES Annex', 'Annex 2 Building', 'DOST Building',
  'COFES Building', 'COFES Classroom/ Hostel', "New Gents' Dormitory", 'Micoriza Office',
  'Wood Workshop/ Tech Voc Building', 'Rooting Recovery Facility', "New Ladies' Dormitory"
];

const DEFAULT_PICKUP_LOCATIONS = [
  'Office of Student Welfare and Engagements (OSWE)',
  'Office of Campus Safety and Security Services (OCSSS)',
  'Guard House - Main Gate',
  'Guard House - Green Gate',
  'HERO Learning Commons - Second Floor (Left Wing)',
  'HERO Learning Commons - Ground Floor'
];

async function ensureLocationSeedMarkersTable() {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS ASA_LOCATION_SEED_MARKERS (
      seedKey VARCHAR(100) NOT NULL PRIMARY KEY,
      appliedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function ensureEmailVerificationLinksTable() {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS EMAIL_VERIFICATION_LINKS (
      email VARCHAR(100) NOT NULL PRIMARY KEY,
      tokenHash CHAR(64) NOT NULL,
      expiresAt TIMESTAMP NOT NULL,
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function seedLocationListOnce(seedKey, names, isPickupLocation) {
  const [markers] = await db.execute(
    'SELECT seedKey FROM ASA_LOCATION_SEED_MARKERS WHERE seedKey = ? LIMIT 1',
    [seedKey]
  );
  if (markers.length) return;

  for (const name of names) {
    const [existing] = await db.execute(
      'SELECT locationID FROM STORAGE_LOCATIONS WHERE LOWER(TRIM(storageName)) = LOWER(TRIM(?)) OR LOWER(TRIM(building)) = LOWER(TRIM(?)) LIMIT 1',
      [name, name]
    );
    if (existing.length) {
      await db.execute(
        'UPDATE STORAGE_LOCATIONS SET storageName = ?, building = ?, isActive = 1, isPickupLocation = ? WHERE locationID = ?',
        [name, name, isPickupLocation ? 1 : 0, existing[0].locationID]
      );
    } else {
      await db.execute(
        'INSERT INTO STORAGE_LOCATIONS (storageName, building, photoData, isActive, isPickupLocation) VALUES (?, ?, NULL, 1, ?)',
        [name, name, isPickupLocation ? 1 : 0]
      );
    }
  }

  await db.execute('INSERT INTO ASA_LOCATION_SEED_MARKERS (seedKey) VALUES (?)', [seedKey]);
}
 
async function ensureDatabaseColumns() {
  await db.execute("CREATE TABLE IF NOT EXISTS REPORT_RESERVATIONS (id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,userID INT NOT NULL,itemType VARCHAR(5) NOT NULL,used BOOLEAN NOT NULL DEFAULT 0,createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)");
  try{await db.execute('ALTER TABLE REPORT_RESERVATIONS ADD COLUMN used BOOLEAN NOT NULL DEFAULT 0')}catch(e){if(e.code!=='ER_DUP_FIELDNAME')throw e}
  await db.execute("INSERT IGNORE INTO REPORT_RESERVATIONS(id,userID,itemType,createdAt,used) SELECT itemID,userID,itemType,createdAt,1 FROM ITEMS");
  await db.execute('UPDATE REPORT_RESERVATIONS r JOIN ITEMS i ON i.itemID=r.id SET r.used=1');

  for (const column of ['finderName VARCHAR(100) NULL','finderContact VARCHAR(160) NULL']) {
    try { await db.execute('ALTER TABLE ITEMS ADD COLUMN '+column); }
    catch(e) { if(e.code!=='ER_DUP_FIELDNAME') throw e; }
  }

  try { await db.execute('ALTER TABLE USERS ADD COLUMN authVersion INT NOT NULL DEFAULT 0'); }
  catch (err) { if (err.code !== 'ER_DUP_FIELDNAME') throw err; }
  await ensureStoragePhotoColumn();
  await ensureStorageActiveColumn();
  await ensureStoragePickupTypeColumn();
  await ensureItemPhotoColumn();
  await ensureItemEditedAtColumn();
  await ensureUserProfilePhotoColumn();
  await ensureUserCreatedAtColumn();
  await ensureResponsibilityAgreementColumn();
  await ensureClaimPickupColumns();
  await ensureFoundRetentionColumn();
  await ensureItemResolvedAtColumn();
  await ensureLocationSeedMarkersTable();
  await ensureEmailVerificationLinksTable();
  await seedLocationListOnce('campus-last-seen-locations-v1', DEFAULT_LAST_SEEN_LOCATIONS, false);
  await seedLocationListOnce('asa-pickup-locations-v1', DEFAULT_PICKUP_LOCATIONS, true);
}





function normalizeUsername(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/@.*$/, '')
    .replace(/[^a-z0-9._]+/g, '_')
    .replace(/[._]{2,}/g, '_')
    .replace(/^[._]+|[._]+$/g, '');
}

function compactUsername(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/@.*$/, '')
    .replace(/[^a-z0-9]+/g, '');
}

function isAdminRole(role) {
  return ['admin', 'administrator'].includes(String(role || '').trim().toLowerCase());
}

function isAdminLoginAlias(value) {
  const aliases = [
    'admin',
    'administrator',
    'ccis_admin',
    process.env.ADMIN_USERNAME,
    process.env.ADMIN_EMAIL
  ].filter(Boolean).map(compactUsername);
  return aliases.includes(compactUsername(value));
}

function usernameFromRegistration(name, email) {
  const fromEmail = normalizeUsername(email);
  const fromName = normalizeUsername(name);
  return fromEmail || fromName;
}

function isValidUsernameFormat(username) {
  return /^[a-z0-9](?:[a-z0-9._]{1,28}[a-z0-9])$/.test(username);
}

async function ensureDefaultAdminAccount() {
  if (String(process.env.ADMIN_BOOTSTRAP_DISABLED || '').toLowerCase() === 'true') {
    return;
  }

  const adminLoginName = process.env.ADMIN_USERNAME || 'ccis_admin';
  const adminDisplayName = process.env.ADMIN_DISPLAY_NAME || 'CCIS Admin';
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@carsu.edu.ph';
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  try {
    const [admins] = await db.execute(
      `SELECT userID FROM USERS
       WHERE LOWER(email) = LOWER(?)
          OR LOWER(userName) = LOWER(?)
          OR userName = ?
          OR LOWER(REPLACE(REPLACE(REPLACE(userName, ' ', ''), '_', ''), '.', '')) = ?
       LIMIT 1`,
      [adminEmail, adminDisplayName, normalizeUsername(adminLoginName), compactUsername(adminLoginName)]
    );

    if (admins.length) {
      const shouldResetPassword = String(process.env.ADMIN_FORCE_PASSWORD_RESET || '').toLowerCase() === 'true';
      const passwordSql = shouldResetPassword ? ', password = ?' : '';
      const params = shouldResetPassword
        ? [adminDisplayName, adminEmail, passwordHash, admins[0].userID]
        : [adminDisplayName, adminEmail, admins[0].userID];

      await db.execute(
        `UPDATE USERS
         SET userName = ?, email = ?${passwordSql}, role = 'Admin', userStatus = 'active'
         WHERE userID = ?`,
        params
      );
    } else {
      await db.execute(
        `INSERT INTO USERS (userName, email, password, role, userStatus)
         VALUES (?, ?, ?, 'Admin', 'active')`,
        [adminDisplayName, adminEmail, passwordHash]
      );
    }
  } catch (err) {
    console.warn('Could not ensure default admin account:', err.message);
  }
}

const defaultAdminBootstrap = ensureDefaultAdminAccount();

/* ================= AUTH ================= */

app.post('/api/login', async (req, res) => {
  const identifier = String(req.body.identifier || req.body.email || '').trim();
  const { password } = req.body;

  if (!identifier || !password) {
    return res.status(400).json({ error: "Email/username and password are required." });
  }

  try {
    const [users] = await db.execute(
      `SELECT * FROM USERS
       WHERE LOWER(email) = LOWER(?)
          OR LOWER(userName) = LOWER(?)
          OR userName = ?
          OR LOWER(REPLACE(REPLACE(REPLACE(userName, ' ', ''), '_', ''), '.', '')) = ?
          OR (? = 1 AND LOWER(role) IN ('admin', 'administrator'))
       LIMIT 1`,
      [identifier, identifier, normalizeUsername(identifier), compactUsername(identifier), isAdminLoginAlias(identifier) ? 1 : 0]
    );

   if (users.length === 0)
  return res.status(401).json({
    error: "Invalid credentials",
    ...(isAdminLoginAlias(identifier) ? { code: "ADMIN_LOGIN_REQUIRED" } : {})
  });

const user = users[0];
const role = isAdminRole(user.role) ? "Admin" : user.role;

const match = await bcrypt.compare(password, user.password);

    if (!match)
      return res.status(401).json({
        error: "Invalid credentials",
        ...(isAdminRole(user.role) && isAdminLoginAlias(identifier) ? { code: "ADMIN_LOGIN_REQUIRED" } : {})
      });

/* ================= USER STATUS CHECK ================= */

if (!isAdminRole(user.role) && user.userStatus === "pending") {
  let verificationEmailState = 'failed';
  try {
    const verification = await sendVerificationEmail({
      email: user.email,
      name: user.userName || 'there',
      intro: 'Your ASA account is waiting for email verification. Use the link or the 6-digit code below to activate it.'
    });
    verificationEmailState = verification.sent ? 'sent' : 'recently-sent';
  } catch (verificationError) {
    console.warn('Could not send login verification email:', verificationError.message);
  }
  return res.status(403).json({
    error: "Your account is registered but still needs email verification. Check your email for a verification link or code.",
    code: "EMAIL_NOT_VERIFIED",
    email: user.email,
    verificationEmailState
  });
}

if (user.userStatus === "suspended") {
  return res.status(403).json({
    error: "Your account has been suspended."
  });
}

    if (String(user.role || '').trim().toLowerCase() === 'visitor') {
      return res.status(403).json({ error: 'Visitor accounts are no longer supported. Please contact an administrator for help.', code: 'VISITOR_DISABLED' });
    }

    const token = jwt.sign(
      {
        userID: user.userID,
        authVersion: user.authVersion || 0,
        role,
        userName: user.userName
      },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    res.json({
      token,
      role,
      userName: user.userName
    });

  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

/* ================= POST ITEM ================= */

app.post('/api/items/post', authenticateToken, async (req, res) => {
  const {
    title,
    description,
    dateOccured,
    itemType,
    categoryID,
    locationID,
    locationDetail,
    itemPhotoData
  } = req.body;

  const finderName=String(req.body.finderName||'').trim();
  const finderContact=String(req.body.finderContact||'').trim();
  if(!['lost','found'].includes(itemType)) return res.status(400).json({error:'Invalid item type.'});
  if(itemType==='found' && (!finderName || finderName.length>100 || !finderContact || finderContact.length>160)) return res.status(400).json({error:'Enter the finder name (up to 100 characters) and phone or email (up to 160 characters).'});
  if (itemType === 'found') {
    const [[pickup]] = await db.execute('SELECT locationID FROM STORAGE_LOCATIONS WHERE locationID = ? AND isActive = 1 AND isPickupLocation = 1 LIMIT 1', [locationID || null]);
    if (!pickup) return res.status(400).json({ error: 'Choose a current pick-up location.' });
  }
  const userID = req.user.userID;
  let cleanItemPhoto = itemPhotoData || null;

  if (cleanItemPhoto && cleanItemPhoto.length > 6_000_000) {
    return res.status(413).json({ error: "Item photo is too large. Please upload a smaller image." });
  }

  if (!title || !description || !dateOccured || !itemType || !categoryID || !locationDetail) {
    return res.status(400).json({ error: "All fields are required." });
  }

  let uploadedPhoto;
  let itemSaved = false;
  let reportConnection;
  try {
    let reservationID=req.body.reservationID;
    uploadedPhoto = await media.photo(cleanItemPhoto, 'items');
    cleanItemPhoto = uploadedPhoto?.url || null;
    if(!reservationID){const [r]=await db.execute('INSERT INTO REPORT_RESERVATIONS(userID,itemType) VALUES(?,?)',[userID,itemType]);reservationID=r.insertId;}
    const [[reservation]]=await db.execute('SELECT id,createdAt FROM REPORT_RESERVATIONS WHERE id=? AND userID=? AND itemType=?',[reservationID,userID,itemType]);
    if(!reservation)return res.status(400).json({error:'Invalid report reservation.'});
    const [[existing]]=await db.execute('SELECT itemID FROM ITEMS WHERE itemID=?',[reservationID]);
    if(existing)return res.status(409).json({error:'This report ID has already been submitted.'});
    reportConnection=await db.getConnection();await reportConnection.beginTransaction();
    const [claimed]=await reportConnection.execute('UPDATE REPORT_RESERVATIONS SET used=1 WHERE id=? AND userID=? AND used=0',[reservation.id,userID]);
    if(!claimed.affectedRows){const error=new Error('This report ID has already been submitted.');error.status=409;throw error;}
    const [result] = await reportConnection.execute(`
      INSERT INTO ITEMS
      (itemID, createdAt, userID, title, description, dateOccured, itemType, categoryID, locationID, locationDetail, itemPhotoData, finderName, finderContact, itemStatus)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
    `, [
      reservation.id, reservation.createdAt, userID,
      title,
      description,
      dateOccured,
      itemType,
      categoryID,
      locationID || null,
      locationDetail,
      cleanItemPhoto, itemType==='found'?finderName:null, itemType==='found'?finderContact:null
    ]);
    await reportConnection.commit();reportConnection.release();reportConnection=null;
    itemSaved = true;
    const [[savedReport]]=await db.execute('SELECT itemID,itemType,createdAt FROM ITEMS WHERE itemID=?',[result.insertId]);

    const [users] = await db.execute(
  'SELECT userName FROM USERS WHERE userID = ?',
  [userID]
);

const userName = users[0]?.userName || "Someone";

await db.execute(`
  INSERT INTO NOTIFICATIONS (userID, itemID, message)
  VALUES (?, ?, ?)
`, [
  userID,
  result.insertId,
  `${userName} reported a ${itemType} item: "${title}".`
]);

const [admins] = await db.execute(
  `SELECT userID FROM USERS WHERE LOWER(role) = 'admin' AND userID <> ?`,
  [userID]
);
await Promise.all(admins.map(admin => db.execute(`
  INSERT INTO NOTIFICATIONS (userID, itemID, message)
  VALUES (?, ?, ?)
`, [
  admin.userID,
  result.insertId,
  `${userName} reported a ${itemType} item: "${title}".`
])));

    realtime.emitToAll('items-changed', { reason: 'item-posted', itemID: result.insertId });
    realtime.emitToRole('admin', 'admin-data-changed', { reason: 'item-posted', itemID: result.insertId });
    realtime.emitToUser(userID, 'notifications-changed', { reason: 'item-posted', itemID: result.insertId });

    res.status(201).json({
      message: "Item posted successfully.",
      itemID: result.insertId, reportCode: reportCode(savedReport)
    });

  } catch (err) {
    if(reportConnection){await reportConnection.rollback();reportConnection.release();}
    if (uploadedPhoto && !itemSaved) await media.destroy(uploadedPhoto).catch(() => console.warn("Could not remove unused item upload"));
    console.error("POST ITEM ERROR:", err);
    res.status(err.status || 500).json({
      error: err.status ? err.message : "Failed to post item.",
      details: err.message
    });
  }
});

/* ================= CLAIM ITEM ================= */

app.get('/api/claims/:id/attachment', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT userID, attachment FROM CLAIMS WHERE claimID = ?', [req.params.id]);
    const claim = rows[0];
    if (!claim || !claim.attachment) return res.sendStatus(404);
    const [users] = await db.execute('SELECT role, userStatus FROM USERS WHERE userID = ?', [req.user.userID]);
    const user = users[0];
    if (!user || user.userStatus !== 'active' || (String(claim.userID) !== String(req.user.userID) && !isAdminRole(user.role))) return res.sendStatus(403);
    const asset = JSON.parse(claim.attachment);
    const upstream = await fetch(media.downloadURL(asset), { signal: AbortSignal.timeout(30000) });
    if (!upstream.ok) return res.status(502).json({ error: 'Document download failed. Please contact the administrator.' });
    res.set('Cache-Control', 'private, no-store');
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Content-Type', asset.mime);
    res.set('Content-Disposition', 'attachment; filename="claim-' + Number(req.params.id) + '.' + asset.ext + '"');
    res.send(Buffer.from(await upstream.arrayBuffer()));
  } catch (err) {
    res.status(err.status || 500).json({ error: 'Could not download claim attachment.' });
  }
});

app.post('/api/claims', authenticateToken, async (req, res) => {
  const { itemID, proof, attachmentData } = req.body;
  if (typeof proof !== "string" || !proof.trim() || proof.length > 300) return res.status(400).json({ error: "Describe your evidence in 1–300 characters." });
  const userID = req.user.userID;
  const isAdmin = String(req.user.role || "").toLowerCase() === "admin";

  try {
    if (isAdmin) {
      await db.execute(`
        INSERT INTO NOTIFICATIONS (userID, itemID, message, createdAt)
        SELECT
          ?,
          c.itemID,
          CONCAT(u.userName, ' requested to claim ', i.itemType, ' item: "', i.title, '".'),
          c.createdAt
        FROM CLAIMS c
        JOIN USERS u ON c.userID = u.userID
        JOIN ITEMS i ON c.itemID = i.itemID
        WHERE c.userID <> ?
          AND NOT EXISTS (
            SELECT 1
            FROM NOTIFICATIONS n
            WHERE n.userID = ?
              AND n.itemID = c.itemID
              AND n.message = CONCAT(u.userName, ' requested to claim ', i.itemType, ' item: "', i.title, '".')
          )
      `, [userID, userID, userID]);
    }
    const [claimants] = await db.execute(
      `SELECT userName, email FROM USERS WHERE userID = ?`,
      [userID]
    );
    const [items] = await db.execute(
      `SELECT title, itemType, resolvedAt FROM ITEMS WHERE itemID = ?`,
      [itemID]
    );

    if (!items.length) return res.status(404).json({ error: 'Item not found.' });
    if (items[0].resolvedAt) return res.status(409).json({ error: 'This item has been resolved and archived.' });

    const claimantName = claimants[0]?.userName || 'Someone';
    const itemTitle = items[0]?.title || 'an item';
    const itemType = items[0]?.itemType || 'item';

    let attachment;
    try {
      if (attachmentData) {
        attachment = await media.upload(attachmentData, 'claims', true);
        delete attachment.url;
      }
      await db.execute(`
        INSERT INTO CLAIMS (userID, itemID, proof, claimStatus, attachment)
        VALUES (?, ?, ?, 'pending', ?)
      `, [userID, itemID, proof || '', attachment ? JSON.stringify(attachment) : null]);
    } catch (err) {
      if (attachment) await media.destroy(attachment).catch(() => console.warn('Could not remove unused claim upload'));
      throw err;
    }

    await db.execute(`
      INSERT INTO NOTIFICATIONS (userID, itemID, message)
      VALUES (?, ?, ?)
    `, [
      userID,
      itemID,
      `Your claim request for "${itemTitle}" has been submitted.`
    ]);

    const [admins] = await db.execute(
      `SELECT userID FROM USERS WHERE LOWER(role) = 'admin' AND userID <> ?`,
      [userID]
    );
    await Promise.all(admins.map(admin => db.execute(`
      INSERT INTO NOTIFICATIONS (userID, itemID, message)
      VALUES (?, ?, ?)
    `, [
      admin.userID,
      itemID,
      `${claimantName} requested to claim ${itemType} item: "${itemTitle}".`
    ])));

    realtime.emitToRole('admin', 'claims-changed', { reason: 'claim-submitted', itemID });
    realtime.emitToUser(userID, 'notifications-changed', { reason: 'claim-submitted', itemID });

    res.json({ message: "Claim submitted" });

  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

/* ================= APPEAL SYSTEM ================= */

app.post('/api/appeals', authenticateToken, async (req, res) => {
  const { itemID, reason } = req.body;
  const userID = req.user.userID;
  const cleanReason = String(reason || '').trim();

  if (!itemID) {
    return res.status(400).json({ error: "Item is required." });
  }
  if (!cleanReason) {
    return res.status(400).json({ error: "Please provide a reason for the appeal." });
  }

  if (cleanReason.length > 300) {
    return res.status(400).json({ error: "Please keep the report reason to 300 characters or fewer." });
  }

  try {
    const [items] = await db.execute(
      'SELECT title FROM ITEMS WHERE itemID = ?',
      [itemID]
    );
    const [users] = await db.execute(
      'SELECT userName FROM USERS WHERE userID = ?',
      [userID]
    );

    if (items.length === 0) {
      return res.status(404).json({ error: "Item not found." });
    }

    const itemTitle = items[0]?.title || 'this item';
    const userName = users[0]?.userName || 'Someone';

    await db.execute(`
      INSERT INTO ITEM_APPEALS (reportedBy, itemID, reason, details)
      VALUES (?, ?, 'other', ?)
    `, [userID, itemID, cleanReason]);

    await db.execute(`
      INSERT INTO NOTIFICATIONS (userID, itemID, message)
      VALUES (?, ?, ?)
    `, [
      userID,
      itemID,
      `Your appeal for "${itemTitle}" has been submitted.`
    ]);

    const [admins] = await db.execute(
      `SELECT userID FROM USERS WHERE LOWER(role) = 'admin' AND userID <> ?`,
      [userID]
    );
    await Promise.all(admins.map(admin => db.execute(`
      INSERT INTO NOTIFICATIONS (userID, itemID, message)
      VALUES (?, ?, ?)
    `, [
      admin.userID,
      itemID,
      `${userName} submitted an appeal for "${itemTitle}".`
    ])));

    realtime.emitToRole('admin', 'admin-data-changed', { reason: 'appeal-submitted', itemID });
    realtime.emitToUser(userID, 'notifications-changed', { reason: 'appeal-submitted', itemID });

    res.json({ message: "Appeal submitted" });

  } catch (err) {
    console.error('APPEAL ERROR:', err);
    res.status(err.status || 500).json({ error: err.message });
  }
});
/* ================= SERVER ================= */

app.get('/api/items/stats', async (req, res) => {
  try {
    const [[stats]] = await db.execute(`
      SELECT
        SUM(CASE WHEN itemType = 'lost' THEN 1 ELSE 0 END) AS totalLost,
        SUM(CASE WHEN itemType = 'found' THEN 1 ELSE 0 END) AS totalFound,
        SUM(CASE WHEN itemStatus = 'claimed' THEN 1 ELSE 0 END) AS totalClaimed
      FROM ITEMS
    `);

    res.json({
      totalLost: Number(stats?.totalLost || 0),
      totalFound: Number(stats?.totalFound || 0),
      totalClaimed: Number(stats?.totalClaimed || 0)
    });
  } catch (err) {
    console.error('ITEM STATS ERROR:', err);
    res.status(500).json({
      error: 'Could not fetch item statistics.',
      details: err.message
    });
  }
});
app.get('/api/items/browse', async (req, res) => {
  try {
    const [items] = await db.execute(`
      SELECT
        i.itemID,
        i.userID,
        i.title,
        i.description,
        i.itemType,
        i.categoryID,
        i.locationID,
        i.locationDetail,
        i.itemPhotoData,
        sl.storageName AS locationName,
        i.dateOccured,
        i.createdAt,
        i.editedAt,
        i.itemStatus,
        c.categoryName,
        sl.photoData AS locationPhoto,
        u.userName AS reporterName,
        u.role AS reporterRole
      FROM ITEMS i
      LEFT JOIN CATEGORIES c ON i.categoryID = c.categoryID
      LEFT JOIN STORAGE_LOCATIONS sl ON i.locationID = sl.locationID
      LEFT JOIN USERS u ON i.userID = u.userID
      WHERE i.itemStatus IN ('pending', 'approved')
        AND i.resolvedAt IS NULL
      ORDER BY i.createdAt DESC
    `);

    res.json(items.map(item=>({...item,reportCode:reportCode(item)})));

  } catch (err) {
    console.error("BROWSE ITEMS ERROR:", err);

    res.status(500).json({
      error: "Could not fetch items.",
      details: err.message
    });
  }
});

app.get('/api/items/archive', authenticateToken, async (req, res) => {
  try {
    const [items] = await db.execute(`
      SELECT
        i.itemID, i.userID, i.title, i.description, i.itemType,
        i.categoryID, i.locationID, i.locationDetail, i.itemPhotoData,
        sl.storageName AS locationName, i.dateOccured, i.createdAt, i.editedAt,
        i.itemStatus, i.resolvedAt, c.categoryName, sl.photoData AS locationPhoto,
        u.userName AS reporterName, u.role AS reporterRole
      FROM ITEMS i
      LEFT JOIN CATEGORIES c ON i.categoryID = c.categoryID
      LEFT JOIN STORAGE_LOCATIONS sl ON i.locationID = sl.locationID
      LEFT JOIN USERS u ON i.userID = u.userID
      WHERE (i.resolvedAt IS NOT NULL OR i.itemStatus = 'resolved')
      ORDER BY i.resolvedAt DESC, i.createdAt DESC
    `);

    res.json(items.map(item => ({ ...item, reportCode: reportCode(item) })));
  } catch (err) {
    console.error('ARCHIVE ITEMS ERROR:', err);
    res.status(500).json({ error: 'Could not fetch archived items.' });
  }
});


app.get('/api/items/my', authenticateToken, async (req, res) => {
  try {
    const [items] = await db.execute(`
      SELECT
        i.itemID, i.finderName, i.finderContact,
        i.userID,
        i.title,
        i.description,
        i.itemType,
        i.locationDetail,
        i.itemPhotoData,
        sl.storageName AS locationName,
        i.dateOccured,
        i.createdAt,
        i.editedAt,
        i.itemStatus,
        c.categoryName,
        sl.photoData AS locationPhoto,
        u.userName AS reporterName,
        u.role AS reporterRole
      FROM ITEMS i
      LEFT JOIN CATEGORIES c ON i.categoryID = c.categoryID
      LEFT JOIN STORAGE_LOCATIONS sl ON i.locationID = sl.locationID
      LEFT JOIN USERS u ON i.userID = u.userID
      WHERE i.userID = ?
      ORDER BY i.createdAt DESC
    `, [req.user.userID]);

    res.json(items.map(item=>({...item,reportCode:reportCode(item)})));
  } catch (err) {
    console.error('MY POSTS ERROR:', err);
    res.status(500).json({ error: 'Could not fetch your posts.', details: err.message });
  }
});

app.put('/api/items/my/:id/recover', authenticateToken, require('./recover-item')(db, realtime));

app.put('/api/items/my/:id', authenticateToken, async (req, res) => {
  const itemID = req.params.id;
  const userID = req.user.userID;
  const title = String(req.body.title || '').trim();
  const description = String(req.body.description || '').trim();

  if (!title || !description) {
    return res.status(400).json({ error: 'Title and description are required.' });
  }

  try {
    const [items] = await db.execute(
      'SELECT itemID FROM ITEMS WHERE itemID = ? AND userID = ? LIMIT 1',
      [itemID, userID]
    );
    if (!items.length) {
      return res.status(404).json({ error: 'Post not found or not owned by this account.' });
    }

    await db.execute(
      'UPDATE ITEMS SET title = ?, description = ?, editedAt = CURRENT_TIMESTAMP WHERE itemID = ? AND userID = ?',
      [title, description, itemID, userID]
    );

    realtime.emitToAll('items-changed', { reason: 'item-updated', itemID });
    realtime.emitToRole('admin', 'admin-data-changed', { reason: 'item-updated', itemID });
    realtime.emitToUser(userID, 'items-changed', { reason: 'item-updated', itemID });

    res.json({ message: 'Post updated successfully.', editedAt: new Date().toISOString() });
  } catch (err) {
    console.error('UPDATE MY POST ERROR:', err);
    res.status(500).json({ error: 'Could not update your post.', details: err.message });
  }
});

app.delete('/api/items/my/:id', authenticateToken, async (req, res) => {
  const itemID = req.params.id;
  const userID = req.user.userID;

  try {
    const [items] = await db.execute(
      'SELECT itemID FROM ITEMS WHERE itemID = ? AND userID = ? LIMIT 1',
      [itemID, userID]
    );
    if (!items.length) {
      return res.status(404).json({ error: 'Post not found or not owned by this account.' });
    }

    await deleteItem(itemID, userID);

    realtime.emitToAll('items-changed', { reason: 'item-deleted', itemID });
    realtime.emitToRole('admin', 'admin-data-changed', { reason: 'item-deleted', itemID });
    realtime.emitToUser(userID, 'items-changed', { reason: 'item-deleted', itemID });

    res.json({ message: 'Post deleted successfully.' });
  } catch (err) {
    console.error('DELETE MY POST ERROR:', err);
    res.status(500).json({ error: 'Could not delete your post.', details: err.message });
  }
});

/* ================= CATEGORIES & LOCATIONS ================= */

app.get('/api/categories', async (req, res) => {
  try {
    const [categories] = await db.execute(`
      SELECT categoryID, categoryName 
      FROM CATEGORIES
      ORDER BY categoryName ASC
    `);

    res.json(categories);
  } catch (err) {
    console.error("CATEGORIES ERROR:", err);
    res.status(500).json({
      error: "Could not fetch categories.",
      details: err.message
    });
  }
});

app.get('/api/locations', async (req, res) => {
  try {
    const [locations] = await db.execute(`
      SELECT locationID, storageName, building, photoData
      FROM STORAGE_LOCATIONS
      WHERE isActive = 1 AND isPickupLocation = 0
      ORDER BY storageName ASC
    `);

    res.json(locations);
  } catch (err) {
    console.error("LOCATIONS ERROR:", err);
    res.status(500).json({
      error: "Could not fetch locations.",
      details: err.message
    });
  }
});

app.get('/api/pickup-locations', async (req, res) => {
  try {
    const [locations] = await db.execute(
      'SELECT locationID, storageName, building, photoData FROM STORAGE_LOCATIONS WHERE isActive = 1 AND isPickupLocation = 1 ORDER BY storageName ASC'
    );
    res.json(locations);
  } catch (err) {
    res.status(500).json({ error: 'Could not fetch pickup locations.' });
  }
});

app.post('/api/locations', authenticateAdmin, async (req, res) => {
  const storageName = String(req.body?.storageName || '').trim();
  if (!storageName || storageName.length > 150) {
    return res.status(400).json({ error: 'Enter a location name up to 150 characters.' });
  }

  try {
    const [existing] = await db.execute(
      'SELECT locationID, isActive FROM STORAGE_LOCATIONS WHERE isPickupLocation = 0 AND (LOWER(TRIM(storageName)) = LOWER(?) OR LOWER(TRIM(building)) = LOWER(?)) LIMIT 1',
      [storageName, storageName]
    );
    if (existing.length && Number(existing[0].isActive) === 1) {
      return res.status(409).json({ error: 'That location already exists.' });
    }

    let locationID;
    if (existing.length) {
      locationID = existing[0].locationID;
      await db.execute(
        'UPDATE STORAGE_LOCATIONS SET storageName = ?, building = ?, isActive = 1, isPickupLocation = 0 WHERE locationID = ?',
        [storageName, storageName, locationID]
      );
    } else {
      const [result] = await db.execute(
        'INSERT INTO STORAGE_LOCATIONS (storageName, building, photoData, isActive, isPickupLocation) VALUES (?, ?, NULL, 1, 0)',
        [storageName, storageName]
      );
      locationID = result.insertId;
    }

    const [[location]] = await db.execute(
      'SELECT locationID, storageName, building, photoData FROM STORAGE_LOCATIONS WHERE locationID = ?',
      [locationID]
    );
    realtime.emitToAll('locations-changed', { action: 'added', locationID });
    res.status(201).json(location);
  } catch (err) {
    console.error('LOCATION CREATE ERROR:', err);
    res.status(500).json({ error: 'Could not save the location.' });
  }
});

app.delete('/api/locations/:locationID', authenticateAdmin, async (req, res) => {
  const locationID = Number(req.params.locationID);
  if (!Number.isInteger(locationID) || locationID < 1) {
    return res.status(400).json({ error: 'A valid location is required.' });
  }

  try {
    const [result] = await db.execute(
      'UPDATE STORAGE_LOCATIONS SET isActive = 0 WHERE locationID = ? AND isActive = 1 AND isPickupLocation = 0',
      [locationID]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Location not found.' });
    realtime.emitToAll('locations-changed', { action: 'removed', locationID });
    res.json({ message: 'Location removed from active options.' });
  } catch (err) {
    console.error('LOCATION REMOVE ERROR:', err);
    res.status(500).json({ error: 'Could not remove the location.' });
  }
});

app.post('/api/pickup-locations', authenticateAdmin, async (req, res) => {
  const storageName = String(req.body?.storageName || '').trim();
  if (!storageName || storageName.length > 150) {
    return res.status(400).json({ error: 'Enter a pick-up location name up to 150 characters.' });
  }

  try {
    const [existing] = await db.execute(
      'SELECT locationID, isActive FROM STORAGE_LOCATIONS WHERE isPickupLocation = 1 AND (LOWER(TRIM(storageName)) = LOWER(?) OR LOWER(TRIM(building)) = LOWER(?)) LIMIT 1',
      [storageName, storageName]
    );
    if (existing.length && Number(existing[0].isActive) === 1) {
      return res.status(409).json({ error: 'That pick-up location already exists.' });
    }

    let locationID;
    if (existing.length) {
      locationID = existing[0].locationID;
      await db.execute(
        'UPDATE STORAGE_LOCATIONS SET storageName = ?, building = ?, isActive = 1, isPickupLocation = 1 WHERE locationID = ?',
        [storageName, storageName, locationID]
      );
    } else {
      const [result] = await db.execute(
        'INSERT INTO STORAGE_LOCATIONS (storageName, building, photoData, isActive, isPickupLocation) VALUES (?, ?, NULL, 1, 1)',
        [storageName, storageName]
      );
      locationID = result.insertId;
    }

    const [[location]] = await db.execute(
      'SELECT locationID, storageName, building, photoData FROM STORAGE_LOCATIONS WHERE locationID = ?',
      [locationID]
    );
    realtime.emitToAll('locations-changed', { action: 'pickup-added', locationID });
    res.status(201).json(location);
  } catch (err) {
    console.error('PICKUP LOCATION CREATE ERROR:', err);
    res.status(500).json({ error: 'Could not save the pick-up location.' });
  }
});

app.delete('/api/pickup-locations/:locationID', authenticateAdmin, async (req, res) => {
  const locationID = Number(req.params.locationID);
  if (!Number.isInteger(locationID) || locationID < 1) {
    return res.status(400).json({ error: 'A valid pick-up location is required.' });
  }

  try {
    const [result] = await db.execute(
      'UPDATE STORAGE_LOCATIONS SET isActive = 0 WHERE locationID = ? AND isActive = 1 AND isPickupLocation = 1',
      [locationID]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Pick-up location not found.' });
    realtime.emitToAll('locations-changed', { action: 'pickup-removed', locationID });
    res.json({ message: 'Pick-up location removed from active options.' });
  } catch (err) {
    console.error('PICKUP LOCATION REMOVE ERROR:', err);
    res.status(500).json({ error: 'Could not remove the pick-up location.' });
  }
});

/* ================= REGISTER WITH OTP ================= */

app.post('/api/register', async (req, res) => {
  const { name, email: submittedEmail, password, role, responsibilityAgreement, firstName, middleInitial, lastName } = req.body;
  const email = typeof submittedEmail === 'string' ? submittedEmail.trim().toLowerCase() : '';

  const studentEmailPattern = /^[a-zA-Z]+(\.[a-zA-Z]+)+@carsu\.edu\.ph$/;

  if (!name || !email || !password || !role) {
    return res.status(400).json({ error: "All fields are required." });
  }
  if (role === 'Visitor') {
    return res.status(403).json({ error: 'Visitor registration is no longer available.', code: 'VISITOR_DISABLED' });
  }
  if (!['Student', 'Staff'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role.' });
  }
  if (responsibilityAgreement !== true) {
    return res.status(400).json({ error: 'Please agree to the ASA community and responsible use terms.' });
  }

  const userName = usernameFromRegistration(name, email);

  if (!isValidUsernameFormat(userName)) {
    return res.status(400).json({
      error: "Username must be 3-30 characters and use only lowercase letters, numbers, dots, or underscores."
    });
  }

  if (role === 'Student' && !studentEmailPattern.test(email)) {
    return res.status(400).json({
      error: "Email must follow firstname.lastname@carsu.edu.ph format."
    });
  }

  if (role === 'Staff') {
    const compactNamePart = value => String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z]/gi, '')
      .toLowerCase();
    const firstNameLetters = compactNamePart(firstName);
    const lastNameLetters = compactNamePart(lastName);
    const initial = String(middleInitial || '').trim().toLowerCase();
    if (!firstNameLetters || !/^[a-z]$/.test(initial) || !lastNameLetters) {
      return res.status(400).json({ error: 'Staff registration requires a first name, one middle initial, and a last name.' });
    }
    const expectedStaffEmail = `${firstNameLetters[0]}${initial}${lastNameLetters}@carsu.edu.ph`;
    if (email !== expectedStaffEmail) {
      return res.status(400).json({ error: 'Staff email must use your first initial, middle initial, and last name with no spaces (for example, rldator@carsu.edu.ph).' });
    }
  }

  try {
    const [existing] = await db.execute(
      "SELECT userID, email, userName FROM USERS WHERE email = ? OR userName = ? LIMIT 1",
      [email, userName]
    );

    if (existing.length > 0) {
      if (String(existing[0].email).toLowerCase() === String(email).toLowerCase()) {
        return res.status(400).json({ error: "Email already registered." });
      }
      return res.status(400).json({ error: "Username already taken. Please use a different email or contact support." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await db.execute(`
      INSERT INTO USERS (userName, email, password, role, userStatus, responsibilityAgreedAt)
      VALUES (?, ?, ?, ?, 'pending', NOW())
    `, [userName, email, hashedPassword, role]);

    await sendVerificationEmail({
      email,
      name,
      intro: `Welcome to ASA. Your username is ${userName}. Use either the verification link or the 6-digit code to activate your lost and found account.`,
      enforceCooldown: false
    });

    res.status(201).json({
      message: "Account created. Check your email for a verification link and code.",
      email,
      userName
    });

  } catch (err) {
    console.error("REGISTER ERROR:", err);
    res.status(500).json({
      error: "Registration failed.",
      details: err.message
    });
  }
});


/* ================= VERIFY EMAIL LINK ================= */

app.post('/api/verify-email', async (req, res) => {
  const token = typeof req.body.token === 'string' ? req.body.token : '';
  if (!token) return res.status(400).json({ error: 'Verification link is missing.' });

  let claims;
  try {
    claims = jwt.verify(token, process.env.JWT_SECRET, { issuer: 'asa-lost-and-found' });
  } catch {
    return res.status(400).json({ error: 'This verification link is invalid or expired. Request a new link or use the code in your email.' });
  }
  if (claims.purpose !== 'asa-email-verification' || typeof claims.email !== 'string') {
    return res.status(400).json({ error: 'This verification link is invalid or expired. Request a new link or use the code in your email.' });
  }

  const email = claims.email.toLowerCase();
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();
    const [users] = await connection.execute(
      'SELECT userID, role, userStatus FROM USERS WHERE LOWER(email) = LOWER(?) LIMIT 1 FOR UPDATE',
      [email]
    );
    if (!users.length) {
      await connection.rollback();
      return res.status(400).json({ error: 'This verification link is invalid or expired. Request a new link or use the code in your email.' });
    }

    const user = users[0];
    if (isAdminRole(user.role)) {
      await connection.rollback();
      return res.status(400).json({ error: 'Administrator accounts do not use email verification.' });
    }
    if (user.userStatus === 'active') {
      await connection.commit();
      return res.json({ message: 'This email is already verified. You can log in.' });
    }
    if (user.userStatus === 'suspended') {
      await connection.rollback();
      return res.status(403).json({ error: 'This account is suspended. Contact an administrator for help.' });
    }

    const [links] = await connection.execute(
      `SELECT tokenHash FROM EMAIL_VERIFICATION_LINKS
       WHERE email = ? AND expiresAt > UTC_TIMESTAMP() FOR UPDATE`,
      [email]
    );
    if (!links.length) {
      await connection.rollback();
      return res.status(400).json({ error: 'This verification link is invalid or expired. Request a new link or use the code in your email.' });
    }
    const storedHash = Buffer.from(String(links[0].tokenHash), 'hex');
    const providedHash = Buffer.from(tokenHash, 'hex');
    if (storedHash.length !== providedHash.length || !crypto.timingSafeEqual(storedHash, providedHash)) {
      await connection.rollback();
      return res.status(400).json({ error: 'This verification link is invalid or expired. Request a new link or use the code in your email.' });
    }

    await connection.execute("UPDATE USERS SET userStatus = 'active' WHERE userID = ?", [user.userID]);
    await connection.execute('DELETE FROM EMAIL_VERIFICATION_LINKS WHERE email = ?', [email]);
    await connection.execute('DELETE FROM OTP_VERIFICATIONS WHERE email = ?', [email]);
    await connection.commit();
    res.json({ message: 'Email verified successfully. You can now log in.' });
  } catch (error) {
    if (connection) await connection.rollback().catch(() => {});
    console.error('VERIFY EMAIL LINK ERROR:', error);
    res.status(500).json({ error: 'Could not verify this link. Please try the code or request another email.' });
  } finally {
    connection?.release();
  }
});


/* ================= RESEND VERIFICATION EMAIL ================= */

app.post('/api/resend-verification', async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email) return res.status(400).json({ error: 'Enter the email address for the account.' });

  const genericMessage = 'If this email belongs to an account awaiting verification, a new link and code have been sent.';
  try {
    const [users] = await db.execute(
      'SELECT email, userName, role, userStatus FROM USERS WHERE LOWER(email) = LOWER(?) LIMIT 1',
      [email]
    );
    if (!users.length || isAdminRole(users[0].role) || users[0].userStatus !== 'pending') {
      return res.json({ message: genericMessage });
    }

    const result = await sendVerificationEmail({
      email: users[0].email,
      name: users[0].userName || 'there',
      intro: 'Use either the verification link or the 6-digit code below to activate your ASA account.'
    });
    if (!result.sent) {
      return res.status(429).json({
        error: `Please wait ${result.retryAfterSeconds} seconds before requesting another verification email.`,
        retryAfterSeconds: result.retryAfterSeconds
      });
    }
    res.json({ message: genericMessage });
  } catch (error) {
    console.error('RESEND VERIFICATION EMAIL ERROR:', error);
    res.status(500).json({ error: 'Could not send a verification email. Please try again later.' });
  }
});


/* ================= VERIFY OTP ================= */

app.post('/api/verify-otp', async (req, res) => {
  const { email, otpCode } = req.body;

  if (!email || !otpCode) {
    return res.status(400).json({ error: "Email and OTP are required." });
  }

  try {
    const [users] = await db.execute(
      "SELECT * FROM USERS WHERE email = ?",
      [email]
    );

    if (users.length === 0) {
      return res.status(404).json({ error: "User not found." });
    }

    const user = users[0];

    if (user.userStatus === "active") {
      return res.json({ message: "Email is already verified. You can log in." });
    }

    const [otps] = await db.execute(`
      SELECT *
      FROM OTP_VERIFICATIONS
      WHERE email = ?
      ORDER BY createdAt DESC
      LIMIT 1
    `, [email]);

    if (otps.length === 0) {
      return res.status(400).json({ error: "No OTP found. Please register again." });
    }

    const otp = otps[0];

    if (otp.attempts >= 5) {
      return res.status(400).json({ error: "Too many attempts. Please register again." });
    }

    if (new Date(otp.expiresAt) < new Date()) {
      return res.status(400).json({ error: "OTP expired. Please request a new code." });
    }

    if (otp.otpCode !== otpCode) {
      await db.execute(
        "UPDATE OTP_VERIFICATIONS SET attempts = attempts + 1 WHERE otpID = ?",
        [otp.otpID]
      );

      return res.status(400).json({ error: "Invalid OTP." });
    }

    await db.execute(
      "UPDATE USERS SET userStatus = 'active' WHERE email = ?",
      [email]
    );

    await db.execute(
      "DELETE FROM OTP_VERIFICATIONS WHERE email = ?",
      [email]
    );

    await db.execute(
      "DELETE FROM EMAIL_VERIFICATION_LINKS WHERE email = ?",
      [email]
    );

    res.json({ message: "Email verified successfully. You can now login." });

  } catch (err) {
    console.error("VERIFY OTP ERROR:", err);
    res.status(500).json({
      error: "OTP verification failed.",
      details: err.message
    });
  }
});


/* ================= RESEND OTP ================= */

app.post('/api/resend-otp', async (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({ error: "Email is required." });
  }

  try {
    const [users] = await db.execute(
      "SELECT * FROM USERS WHERE email = ?",
      [email]
    );

    if (users.length === 0) {
      return res.status(404).json({ error: "User not found." });
    }

    const user = users[0];

    if (String(user.role || '').toLowerCase().includes('admin')) {
      return res.status(400).json({ error: "Admin accounts do not use OTP verification." });
    }

    if (user.userStatus === "active") {
      return res.status(400).json({ error: "Account already verified." });
    }

    const [latestOtps] = await db.execute(`
      SELECT otpID, createdAt
      FROM OTP_VERIFICATIONS
      WHERE email = ?
      ORDER BY createdAt DESC
      LIMIT 1
    `, [email]);

    if (latestOtps.length > 0 && latestOtps[0].createdAt) {
      const elapsedMs = Date.now() - new Date(latestOtps[0].createdAt).getTime();
      if (elapsedMs < OTP_RESEND_COOLDOWN_MS) {
        const retryAfterSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsedMs) / 1000);
        return res.status(429).json({
          error: `Please wait ${retryAfterSeconds} seconds before requesting another OTP.`,
          retryAfterSeconds
        });
      }
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS);

    await db.execute(
      "DELETE FROM OTP_VERIFICATIONS WHERE email = ?",
      [email]
    );

    await db.execute(`
      INSERT INTO OTP_VERIFICATIONS (email, otpCode, expiresAt)
      VALUES (?, ?, ?)
    `, [email, otp, expiresAt]);

    await transporter.sendMail({
      from: ASA_EMAIL_FROM,
      to: email,
      subject: "ASA New Verification Code",
      text: `Hi ${users[0].userName || 'there'}, your new ASA verification code is ${otp}. This code expires in 10 minutes.`,
      html: buildVerificationEmail({
        code: otp,
        name: users[0].userName || 'there',
        intro: 'Here is your new ASA verification code. Use it to finish activating your account.'
      })
    });

    res.json({ message: "New OTP sent to your email." });

  } catch (err) {
    console.error("RESEND OTP ERROR:", err);
    res.status(500).json({
      error: "Could not resend OTP.",
      details: err.message
    });
  }
});

/* ================= ADMIN LOGIN ================= */

app.post('/api/admin/login', async (req, res) => {
  const { managedBy, password } = req.body;

  try {
    await defaultAdminBootstrap;

    const [users] = await db.execute(
      `SELECT * FROM USERS
       WHERE LOWER(role) IN ('admin', 'administrator')
         AND (
           LOWER(email) = LOWER(?)
           OR LOWER(userName) = LOWER(?)
           OR userName = ?
           OR LOWER(REPLACE(REPLACE(REPLACE(userName, ' ', ''), '_', ''), '.', '')) = ?
           OR ? = 1
         )
       LIMIT 1`,
      [managedBy, managedBy, normalizeUsername(managedBy), compactUsername(managedBy), isAdminLoginAlias(managedBy) ? 1 : 0]
    );

    if (users.length === 0)
      return res.status(401).json({ error: "Invalid admin credentials" });

    const user = users[0];

    if (user.userStatus === "suspended")
      return res.status(403).json({ error: "Account suspended." });

    const match = await bcrypt.compare(password, user.password);
    if (!match)
      return res.status(401).json({ error: "Invalid admin credentials" });

    const token = jwt.sign(
      { userID: user.userID, authVersion: user.authVersion || 0, role: "Admin", userName: user.userName },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    res.json({ token, role: "Admin", userName: user.userName, managedBy: user.userName });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

app.use('/api/admin', authenticateAdmin, adminRoutes);

/* ================= MY CLAIMS ================= */

app.get('/api/claims/my', authenticateToken, async (req, res) => {
  const userID = req.user.userID;
  try {
    const [rows] = await db.execute(`
      SELECT
        c.claimID,
        c.claimStatus,
        (c.attachment IS NOT NULL) AS hasAttachment,
        c.createdAt,
        c.pickupLocation,
        c.pickupSchedule,
        c.adminNote,
        c.retrievedAt,
        i.itemID,
        i.title AS itemTitle,
        i.itemType,
        i.itemStatus,
        i.createdAt AS itemCreatedAt,
        i.description
      FROM CLAIMS c
      JOIN ITEMS i ON c.itemID = i.itemID
      WHERE c.userID = ?
      ORDER BY c.createdAt DESC
    `, [userID]);
    res.json(rows.map(row => {
      const { itemCreatedAt, ...claim } = row;
      return {
        ...claim,
        reportCode: reportCode({
          itemID: row.itemID,
          itemType: row.itemType,
          createdAt: itemCreatedAt
        })
      };
    }));
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

app.put('/api/claims/:id/retrieved', authenticateToken, async (req, res) => {
  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();
    const [[claim]] = await connection.execute(
      `SELECT claimID, userID, itemID, claimStatus, retrievedAt
       FROM CLAIMS WHERE claimID = ? AND userID = ? LIMIT 1 FOR UPDATE`,
      [req.params.id, req.user.userID]
    );
    if (!claim) {
      await connection.rollback();
      return res.status(404).json({ error: 'Claim not found.' });
    }
    if (claim.claimStatus !== 'approved') {
      await connection.rollback();
      return res.status(409).json({ error: 'Only an approved claim can be confirmed as picked up.' });
    }
    const newlyRetrieved = !claim.retrievedAt;
    if (newlyRetrieved) {
      await connection.execute(
        'UPDATE CLAIMS SET retrievedAt = NOW() WHERE claimID = ? AND userID = ? AND retrievedAt IS NULL',
        [claim.claimID, req.user.userID]
      );
      await connection.execute(
        'UPDATE ITEMS SET resolvedAt = COALESCE(resolvedAt, NOW()) WHERE itemID = ?',
        [claim.itemID]
      );
      const [admins] = await connection.execute("SELECT userID FROM USERS WHERE LOWER(role) IN ('admin','administrator') AND userStatus = 'active'");
      const message = `The claimant confirmed pickup for claim #${claim.claimID}.`;
      for (const admin of admins) {
        await connection.execute(
          'INSERT INTO NOTIFICATIONS (userID, itemID, message) VALUES (?, ?, ?)',
          [admin.userID, claim.itemID, message]
        );
      }
    }
    const [[updatedClaim]] = await connection.execute('SELECT retrievedAt FROM CLAIMS WHERE claimID = ?', [claim.claimID]);
    await connection.commit();
    if (newlyRetrieved) {
      realtime.emitToAll('items-changed', { reason: 'item-retrieved', itemID: claim.itemID });
      realtime.emitToRole('admin', 'notifications-changed', { reason: 'claim-retrieved', claimID: claim.claimID });
      realtime.emitToRole('admin', 'claims-changed', { reason: 'claim-retrieved', claimID: claim.claimID });
    }
    res.json({ message: 'Pickup confirmed.', retrievedAt: updatedClaim.retrievedAt });
  } catch (err) {
    if (connection) await connection.rollback().catch(() => {});
    res.status(500).json({ error: err.message || 'Could not confirm pickup.' });
  } finally {
    connection?.release();
  }
});

/* ================= ITEM DETAILS ================= */

app.get('/api/items/details/:id', async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT
        i.*,
        c.categoryName,
        u.userName AS reporterName,
        u.role AS reporterRole,
        sl.storageName AS locationName,
        sl.photoData AS locationPhoto
      FROM ITEMS i
      LEFT JOIN CATEGORIES c ON i.categoryID = c.categoryID
      LEFT JOIN USERS u ON i.userID = u.userID
      LEFT JOIN STORAGE_LOCATIONS sl ON i.locationID = sl.locationID
      WHERE i.itemID = ?
    `, [req.params.id]);

    if (rows.length === 0) return res.status(404).json({ error: "Item not found" });
    delete rows[0].finderContact;
    res.json({
      ...rows[0], reportCode:reportCode(rows[0]),
      accountUsername: normalizeUsername(rows[0].userName)
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

/* ================= CHANGE PASSWORD ================= */

app.use('/api/profiles', authenticateToken, require('./routes/profiles').router);

app.get('/api/users/me', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT userID, userName, email, role, userStatus, profilePhotoData, createdAt FROM USERS WHERE userID = ?',
      [req.user.userID]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "User not found." });
    }

    res.json(rows[0]);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

app.put('/api/locations/photo', authenticateAdmin, async (req, res) => {
  const { storageName } = req.body;
  let { photoData } = req.body;

  if (!storageName || typeof storageName !== 'string') {
    return res.status(400).json({ error: "Pick-up location is required." });
  }

  if (!photoData || typeof photoData !== 'string' || !photoData.startsWith('data:image/')) {
    return res.status(400).json({ error: "A valid image is required." });
  }

  if (photoData.length > 6_000_000) {
    return res.status(413).json({ error: "Image is too large. Please upload a smaller photo." });
  }

  let uploadedPhoto;
  let photoSaved = false;
  try {
    uploadedPhoto = await media.photo(photoData, 'locations');
    photoData = uploadedPhoto.url;
    const cleanName = storageName.trim();
    const [existing] = await db.execute(
      `SELECT locationID, photoData FROM STORAGE_LOCATIONS WHERE isPickupLocation = 1 AND (storageName = ? OR building = ?) LIMIT 1`,
      [cleanName, cleanName]
    );

    let locationID;
    if (existing.length) {
      locationID = existing[0].locationID;
      await db.execute(
        `UPDATE STORAGE_LOCATIONS SET photoData = ? WHERE locationID = ?`,
        [photoData, locationID]
      );
    } else {
      const [result] = await db.execute(
        `INSERT INTO STORAGE_LOCATIONS (storageName, building, photoData, isActive, isPickupLocation) VALUES (?, ?, ?, 1, 1)`,
        [cleanName, cleanName, photoData]
      );
      locationID = result.insertId;
    }

    photoSaved = true;
    await media.cleanup([media.publicAsset(existing[0]?.photoData)]);
    res.json({ message: "Building photo saved.", locationID, storageName: cleanName, photoData });
  } catch (err) {
    if (uploadedPhoto && !photoSaved) await media.destroy(uploadedPhoto).catch(() => console.warn("Could not remove unused location upload"));
    console.error("LOCATION PHOTO SAVE ERROR:", err);
    res.status(err.status || 500).json({ error: err.status ? err.message : "Could not save building photo.", details: err.message });
  }
});

app.put('/api/users/change-password', authenticateToken, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const userID = req.user.userID;

  try {
    const [users] = await db.execute('SELECT * FROM USERS WHERE userID = ?', [userID]);
    if (users.length === 0) return res.status(404).json({ error: "User not found." });

    const match = await bcrypt.compare(currentPassword, users[0].password);
    if (!match) return res.status(401).json({ error: "Current password is incorrect." });

    const hashed = await bcrypt.hash(newPassword, 10);
    await db.execute('UPDATE USERS SET password = ? WHERE userID = ?', [hashed, userID]);

    res.json({ message: "Password updated successfully." });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

/* ================= UPDATE PROFILE ================= */

app.put('/api/users/profile', authenticateToken, async (req, res) => {
  const { userName, profilePhotoData } = req.body;
  const userID = req.user.userID;
  const isAdmin = String(req.user.role || "").toLowerCase() === "admin";

  try {
    if (isAdmin) {
      await db.execute(`
        INSERT INTO NOTIFICATIONS (userID, itemID, message, createdAt)
        SELECT
          ?,
          c.itemID,
          CONCAT(u.userName, ' requested to claim ', i.itemType, ' item: "', i.title, '".'),
          c.createdAt
        FROM CLAIMS c
        JOIN USERS u ON c.userID = u.userID
        JOIN ITEMS i ON c.itemID = i.itemID
        WHERE c.userID <> ?
          AND NOT EXISTS (
            SELECT 1
            FROM NOTIFICATIONS n
            WHERE n.userID = ?
              AND n.itemID = c.itemID
              AND n.message = CONCAT(u.userName, ' requested to claim ', i.itemType, ' item: "', i.title, '".')
          )
      `, [userID, userID, userID]);
    }
    if (!userName || !userName.trim()) {
      return res.status(400).json({ error: "Name is required." });
    }

    const [current] = await db.execute('SELECT profilePhotoData FROM USERS WHERE userID = ?', [userID]);
    const unchangedPhoto = profilePhotoData && profilePhotoData === current[0]?.profilePhotoData;
    let cleanPhoto = unchangedPhoto ? profilePhotoData : (typeof profilePhotoData === 'string' && profilePhotoData.startsWith('data:image/') ? profilePhotoData : null);

    if (profilePhotoData !== undefined && profilePhotoData !== null && !cleanPhoto) {
      return res.status(400).json({ error: "A valid profile image is required." });
    }

    if (cleanPhoto && cleanPhoto.length > 4_000_000) {
      return res.status(413).json({ error: "Profile image is too large. Please upload a smaller photo." });
    }

    if (profilePhotoData !== undefined) {
      let uploaded;
      try {
        if (cleanPhoto && !unchangedPhoto) {
          uploaded = await media.photo(cleanPhoto, 'profiles');
          cleanPhoto = uploaded.url;
        }
        await db.execute('UPDATE USERS SET userName = ?, profilePhotoData = ? WHERE userID = ?', [userName.trim(), cleanPhoto, userID]);
        if (!unchangedPhoto) await media.cleanup([media.publicAsset(current[0]?.profilePhotoData)]);
      } catch (err) {
        if (uploaded) await media.destroy(uploaded).catch(() => console.warn('Could not remove unused profile upload'));
        throw err;
      }
    } else {
      await db.execute('UPDATE USERS SET userName = ? WHERE userID = ?', [userName.trim(), userID]);
    }

    const [rows] = await db.execute(
      'SELECT userID, userName, email, role, userStatus, profilePhotoData, createdAt FROM USERS WHERE userID = ?',
      [userID]
    );
    res.json({
      message: "Profile updated successfully.",
      user: rows[0] ? { ...rows[0], accountUsername: normalizeUsername(rows[0].userName) } : null
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

/* ================= CLIENT ROUTES ================= */

const pageRoutes = {
  '/login': 'login/login.html',
  '/selection': 'login/selection.html',
  '/signup/student': 'login/signupStud.html',
  '/signup/staff': 'login/signupStaff.html',
  '/student': 'user/student.html',
  '/staff': 'user/staff.html',
  '/admin': 'user/admin.html',
  '/guest': 'user/guest.html',
  '/dashboard': 'user/dashboard.html',
  '/privacy': 'ASA_details/info.html',
  '/terms': 'ASA_details/info.html',
  '/about': 'ASA_details/about.html'
};

Object.entries(pageRoutes).forEach(([route, file]) => {
  app.get(route, (req, res) => {
    res.sendFile(path.join(clientDir, file));
  });
});

// Preserve existing bookmarks to the former login-page filename.
app.get('/login/landing.html', (req, res) => {
  res.redirect(301, '/login/login.html');
});

app.get('/', (req, res) => {
  res.sendFile(path.join(clientDir, 'login/index.html'));
});

// Catch-all: return index for any unmatched route
app.use((req, res) => {
  res.sendFile(path.join(clientDir, 'login/index.html'));
});

async function startServer() {
  try {
    await ensureDatabaseColumns();
    await require('./routes/profiles').initialize();
    await chatRoutes.initialize();
    await issueReportRoutes.initialize();
    await require('./matching').initialize();
    require('./matching').scan();
    setInterval(() => require('./matching').scan(), 60000).unref();
    await sweepFoundRetentionReminders();
    setInterval(sweepFoundRetentionReminders, 24 * 60 * 60 * 1000).unref();
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error('Server startup failed:', err);
    process.exit(1);
  }
}

startServer();
