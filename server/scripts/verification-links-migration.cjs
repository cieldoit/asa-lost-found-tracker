const db = require('../db');
const apply = process.argv.includes('--apply');
(async () => {
  const [rows] = await db.execute(
    'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
    ['EMAIL_VERIFICATION_LINKS']
  );
  console.log(JSON.stringify({ mode: apply ? 'apply' : 'preview', tableExists: rows.length > 0 }));
  if (apply && !rows.length) {
    await db.execute(
      'CREATE TABLE IF NOT EXISTS EMAIL_VERIFICATION_LINKS (' +
      'email VARCHAR(100) NOT NULL PRIMARY KEY, tokenHash CHAR(64) NOT NULL, ' +
      'expiresAt TIMESTAMP NOT NULL, createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)'
    );
  }
})().catch(() => { console.error('Verification link migration failed.'); process.exitCode = 1; })
  .finally(() => db.end());
