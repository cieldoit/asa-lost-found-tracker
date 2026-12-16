const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { validPassword } = require('../password-policy');
const { otpDigest, matchesOtp, limitRequests } = require('../security-controls');
const { eligible, createClaim, approveClaim } = require('../claim-integrity');
process.env.JWT_SECRET = 'synthetic-test-key-only-32-characters';

test('password policy enforces minimum and bcrypt byte limit', () => {
  for (const value of ['', '        ', 'short', 'é'.repeat(37), null]) assert.equal(validPassword(value), false);
  assert.equal(validPassword('valid password'), true);
  assert.equal(validPassword('éè'.repeat(18)), true);
  for (const value of ['12345678', 'password123', 'aaaaaaaa']) assert.equal(validPassword(value), false);
});
test('OTP digest binds code and email and rejects invalid digests', () => {
  const digest = otpDigest('A@carsu.edu.ph', '123456');
  assert.equal(matchesOtp('a@carsu.edu.ph', '123456', digest), true);
  assert.equal(matchesOtp('b@carsu.edu.ph', '123456', digest), false);
  assert.equal(matchesOtp('a@carsu.edu.ph', '123457', digest), false);
  assert.equal(matchesOtp('a@carsu.edu.ph', '123456', 'bad'), false);
});
test('rate limit blocks repeated requests', () => {
  const middleware = limitRequests('test', 2, 1);
  let passed = 0, status;
  const res = { set() {}, status(n) { status = n; return this; }, json() {} };
  for (let i = 0; i < 3; i++) middleware({ ip: 'test' }, res, () => passed++);
  assert.equal(passed, 2); assert.equal(status, 429);
});
test('claims require an active found item owned by someone else', () => {
  const item = { userID: 1, itemType: 'found', itemStatus: 'approved', resolvedAt: null };
  assert.equal(eligible(item, 2), true);
  assert.equal(eligible({ ...item, itemStatus: 'pending' }, 2), true);
  for (const changed of [{ userID: 2 }, { itemType: 'lost' }, { itemStatus: 'rejected' }, { itemStatus: 'claimed' }, { resolvedAt: new Date() }])
    assert.equal(eligible({ ...item, ...changed }, 2), false);
});
test('duplicate claims roll back while holding the item lock', async () => {
  const events = [];
  const c = { async beginTransaction() {}, async execute(sql) {
    events.push(sql);
    if (sql.includes('FROM ITEMS')) return [[{ itemID: 1, userID: 1, itemType: 'found', itemStatus: 'approved' }]];
    if (sql.includes('FROM CLAIMS')) return [[{ claimID: 9 }]];
    throw Error('Unexpected write');
  }, async rollback() { events.push('rollback'); }, release() { events.push('release'); } };
  await assert.rejects(createClaim({ getConnection: async () => c }, { itemID: 1, userID: 2, proof: 'test' }), { status: 409 });
  assert.match(events[0], /FOR UPDATE/); assert.deepEqual(events.slice(-2), ['rollback','release']);
});
test('approval rejects a claim that is no longer pending', async () => {
  let rolledBack = false;
  const c = { async beginTransaction() {}, async execute(sql) {
    if (sql.includes('FROM ITEMS')) return [[{ userID: 1, itemType: 'found', itemStatus: 'approved' }]];
    if (sql.includes('FOR UPDATE') && sql.includes('FROM CLAIMS')) return [[{ userID: 2, claimStatus: 'rejected' }]];
    return [[{ itemID: 1 }]];
  }, async rollback() { rolledBack = true; }, release() {} };
  await assert.rejects(approveClaim({ getConnection: async () => c }, 1, {}), { status: 409 });
  assert.equal(rolledBack, true);
});
test('HTML helpers encode text and reject untrusted image URLs', () => {
  const context = { window: {}, location: { origin: 'http://localhost:5000' }, URL };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../../client/js/safe-html.js'), 'utf8'), context);
  const h = context.window.ASAHtml;
  assert.equal(h.escape('<img onerror="x">'), '&lt;img onerror=&quot;x&quot;&gt;');
  assert.equal(h.image('javascript:alert(1)'), '');
  assert.equal(h.image('https://evil.example/image'), '');
  assert.match(h.image('https://res.cloudinary.com/example/image/upload/a.png'), /^https:/);
  assert.doesNotMatch(h.jsString("');alert(1)//"), /['<>/;]/);
});
