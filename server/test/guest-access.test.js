const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'synthetic-test-key-only-32-characters';
process.env.DOTENV_CONFIG_QUIET = 'true';
const dbPath = require.resolve('../db');
const item = {itemID: 7, title: 'Wallet', itemType: 'found', categoryName: 'Bags',
  locationName: 'Library', createdAt: '2026-12-16T00:00:00Z',
  description: 'Private identifying marks', locationDetail: 'Private desk',
  reporterName: 'Private name', reporterRole: 'Student', finderContact: 'Private phone',
  itemPhotoData: 'private-photo', locationPhoto: 'private-location-photo'};
let status = 'active', role = 'Student', detailQueries = 0;
const db = { async execute(sql) {
  if (sql.includes('SELECT authVersion, role, userStatus')) return [[{authVersion:1, role, userStatus:status}]];
  if (sql.includes('FROM ITEMS i') && sql.includes('LIMIT ? OFFSET ?')) return [[item]];
  if (sql.includes('FROM ITEMS i') && sql.includes('i.itemID = ?')) { detailQueries++; return [[item]]; }
  throw Error('Unexpected query');
}};
require.cache[dbPath] = {id:dbPath,filename:dbPath,loaded:true,exports:db};
const app = require('../server');
test('guest listing is minimal and detail and action routes require a current session', async () => {
  const server = app.listen(0,'127.0.0.1');
  await new Promise(r=>server.once('listening',r));
  const base = 'http://127.0.0.1:'+server.address().port+'/api';
  const token = jwt.sign({userID:1,role:'Student',authVersion:1},process.env.JWT_SECRET);
  const headers = {Authorization:'Bearer '+token};
  try {
    const browse = await fetch(base+'/items/browse?limit=20&offset=0');
    assert.equal(browse.status,200);
    const [listing] = await browse.json();
    assert.deepEqual(Object.keys(listing).sort(), ['itemID','title','itemType','categoryName','locationName','reportCode'].sort());
    for (const route of ['/items/details/7','/items/list','/items/archive']) {
      assert.equal((await fetch(base+route)).status,401);
      assert.equal((await fetch(base+route,{headers:{Authorization:'Bearer invalid'}})).status,401);
    }
    assert.equal((await fetch(base+'/claims',{method:'POST'})).status,401);
    assert.equal((await fetch(base+'/items/post',{method:'POST'})).status,401);
    assert.equal(detailQueries,0);
    const detail = await fetch(base+'/items/details/7',{headers});
    assert.equal(detail.status,200);
    assert.equal((await detail.json()).description,item.description);
    assert.equal((await fetch(base+'/items/list',{headers})).status,200);
    assert.equal((await fetch(base+'/admin/stats',{headers})).status,403);
    status='suspended';
    assert.equal((await fetch(base+'/items/details/7',{headers})).status,401);
    assert.equal(detailQueries,1);
  } finally { await new Promise(r=>server.close(r)); }
});
