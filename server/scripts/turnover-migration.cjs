const db = require('../db');
const apply = process.argv.includes('--apply');
const columns = {
  foundTurnedOverAt:'TIMESTAMP NULL DEFAULT NULL',
  foundTurnoverNoticeAt:'TIMESTAMP NULL DEFAULT NULL',
  foundTurnoverAdminID:'INT NULL'
};
(async () => {
  const [existing] = await db.execute("SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='ITEMS'");
  if (!existing.length) throw Error('ITEMS table not found.');
  const present = new Set(existing.map(c => c.COLUMN_NAME.toLowerCase()));
  const missing = Object.entries(columns).filter(([name]) => !present.has(name.toLowerCase()));
  console.log(JSON.stringify({mode:apply ? 'apply' : 'preview', missing:missing.map(([name]) => name)}));
  if (apply) for (const [name,definition] of missing) await db.execute('ALTER TABLE ITEMS ADD COLUMN ' + name + ' ' + definition);
})().catch(() => { console.error('Turnover migration failed. Check database access and schema.'); process.exitCode=1; }).finally(() => db.end());
