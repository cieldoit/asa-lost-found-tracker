const test = require('node:test');
const assert = require('node:assert/strict');
process.env.JWT_SECRET = 'synthetic-test-key-only-32-characters';
process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_QUIET = 'true';
const { otpDigest } = require('../security-controls');
const dbPath = require.resolve('../db');
const mailPath = require.resolve('../mailer');
let user = null, otp = null, committed = 0, rolledBack = 0;
const connection = {
  async beginTransaction() {},
  async execute(sql, args) {
    if (sql.includes('INSERT INTO USERS')) { user = { userID: 1, role: args[3], userStatus: 'pending' }; return [{}]; }
    if (sql.includes('INSERT INTO OTP_VERIFICATIONS')) { otp = { otpID: 1, codeDigest: args[2], attempts: 0 }; return [{}]; }
    if (sql.includes('SELECT userID, role, userStatus')) return [[user].filter(Boolean)];
    if (sql.includes('SELECT otpID, codeDigest, attempts')) return [[otp].filter(Boolean)];
    if (sql.includes("UPDATE USERS SET userStatus = 'active'")) { user.userStatus = 'active'; return [{}]; }
    if (sql.includes('DELETE FROM OTP_VERIFICATIONS')) { otp = null; return [{}]; }
    if (sql.includes('DELETE FROM EMAIL_VERIFICATION_LINKS')) return [{}];
    if (sql.includes('UPDATE OTP_VERIFICATIONS SET attempts')) { otp.attempts++; return [{}]; }
    throw Error('Unexpected transaction query');
  },
  async commit() { committed++; }, async rollback() { rolledBack++; }, release() {}
};
const db = { async execute(sql, args) {
  if (sql.includes('SELECT userID, email, userName') || sql.includes('SELECT createdAt FROM EMAIL_VERIFICATION_LINKS')) return [[]];
  if (sql.includes('INSERT INTO EMAIL_VERIFICATION_LINKS') || sql.includes('DELETE FROM EMAIL_VERIFICATION_LINKS')) return [{}];
  if (sql.includes('DELETE FROM OTP_VERIFICATIONS')) { otp = null; return [{}]; }
  if (sql.includes('INSERT INTO OTP_VERIFICATIONS')) { otp = { otpID: 1, codeDigest: args[1], attempts: 0 }; return [{}]; }
  throw Error('Unexpected query'); },
  async getConnection() { return connection; } };
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: db };
require.cache[mailPath] = { id: mailPath, filename: mailPath, loaded: true, exports: { async sendMail() { throw Error('Synthetic mail failure'); } } };
const app = require('../server');
test('registration remains pending after mail failure; suspended OTP cannot activate', async () => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise(r => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const post = (route, body) => fetch(base + route, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) });
  try {
    const response = await post('/api/register', { name:'Test Student', email:'test.student@carsu.edu.ph', password:'Synthetic test pass!', role:'Student', responsibilityAgreement:true });
    assert.equal(response.status, 201); assert.equal(user.userStatus, 'pending'); assert.equal(committed, 1);
    assert.equal(otp, null);
    otp = { otpID: 1, codeDigest: otpDigest('test.student@carsu.edu.ph', '123456'), attempts: 0 };
    user.userStatus = 'suspended';
    assert.equal((await post('/api/verify-otp', {email:'test.student@carsu.edu.ph', otpCode:'123456'})).status, 400);
    assert.equal(user.userStatus, 'suspended'); assert.ok(rolledBack > 0);
    user.userStatus = 'pending';
    assert.equal((await post('/api/verify-otp', {email:'test.student@carsu.edu.ph', otpCode:'123456'})).status, 200);
    assert.equal(user.userStatus, 'active'); assert.equal(otp, null);
  } finally { await new Promise(r => server.close(r)); }
});
