const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
process.env.JWT_SECRET = 'synthetic-test-key-only-32-characters';
process.env.NODE_ENV = 'test';
const dbPath = require.resolve('../db');
let status = 'suspended';
const db = {
  async execute(sql, args) {
    if (sql.includes('SELECT authVersion, role, userStatus')) return [[{ authVersion: 1, role: 'Student', userStatus: status }]];
    if (sql.includes('FROM ITEMS i') && sql.includes('i.itemID = ?')) return [[]];
    if (sql.includes('FROM ITEMS i') && sql.includes('LIMIT ? OFFSET ?')) return [[]];
    throw Error('Unexpected query');
  }
};
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: db };
const app = require('../server');
test('Express routes reject suspended sessions and hide unpublished items', async () => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const token = jwt.sign({ userID: 1, role: 'Admin', authVersion: 1 }, process.env.JWT_SECRET);
  try {
    assert.equal((await fetch(base + '/api/users/me', { headers: { Authorization: 'Bearer ' + token } })).status, 401);
    assert.equal((await fetch(base + '/api/admin/stats', { headers: { Authorization: 'Bearer ' + token } })).status, 401);
    assert.equal((await fetch(base + '/api/items/details/1')).status, 401);
    assert.deepEqual(await (await fetch(base + '/api/items/browse')).json(), []);
    const missing = await fetch(base + '/api/no-such-route');
    assert.equal(missing.status, 404); assert.match(missing.headers.get('content-type'), /json/);
    assert.ok(missing.headers.get('content-security-policy'));
    status = 'active';
    assert.equal((await fetch(base + '/api/admin/stats', { headers: { Authorization: 'Bearer ' + token } })).status, 403);
    assert.equal((await fetch(base + '/api/events?token=' + token)).status, 401);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
