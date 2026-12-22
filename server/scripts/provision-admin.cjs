// Explicit operator action. Password is supplied through a protected environment variable.
const db = require('../db');
const bcrypt = require('bcrypt');
const { validPassword } = require('../password-policy');
async function main() {
  const userName = String(process.env.ASA_ADMIN_USERNAME || '').trim();
  // The schema requires a unique email. Directly provisioned admins can use
  // a reserved, non-deliverable address and sign in with their username.
  const email = String(process.env.ASA_ADMIN_EMAIL || (userName.toLowerCase() + '@admin.invalid')).trim().toLowerCase();
  const password = process.env.ASA_ADMIN_PASSWORD;
  if (!process.argv.includes('--apply') || !/^[a-z0-9._-]+@(?:carsu\.edu\.ph|admin\.invalid)$/.test(email) ||
      !/^[a-zA-Z0-9._-]{3,50}$/.test(userName) || !validPassword(password)) {
    console.error('Provide approved admin identity and a strong password through protected environment variables. Use --apply to create.');
    process.exitCode = 1; return;
  }
  const [existing] = await db.execute('SELECT userID FROM USERS WHERE LOWER(email)=? OR LOWER(userName)=LOWER(?) LIMIT 1', [email,userName]);
  if (existing.length) throw Error('Account already exists. Review it manually.');
  const hash = await bcrypt.hash(password, 12);
  await db.execute("INSERT INTO USERS (userName,email,password,role,userStatus) VALUES (?,?,?,'Admin','active')", [userName,email,hash]);
  console.log('Administrator created.');
}
main().catch(()=>{ console.error('Provisioning stopped. Review account and database securely.'); process.exitCode=1; }).finally(()=>db.end());
