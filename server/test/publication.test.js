const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'synthetic-test-key-only-32-characters';
process.env.DOTENV_CONFIG_QUIET = 'true';
const dbPath = require.resolve('../db');
const rows = [{itemID: 10, title: 'Legacy wallet', itemType: 'found', itemStatus: 'pending', createdAt: '2026-12-16T00:00:00Z'}];
let reservation, insertedStatus;
const connection = {
  async beginTransaction() {}, async commit() {}, async rollback() {}, release() {},
  async execute(sql, args) {
    if (sql.includes('UPDATE REPORT_RESERVATIONS')) return [{affectedRows:1}];
    if (sql.includes('INSERT INTO ITEMS')) {
      assert.match(sql, /'approved'\)/);
      insertedStatus = 'approved';
      rows.push({itemID: 11, title: args[2], itemType: args[5], itemStatus: insertedStatus, createdAt: '2026-12-16T00:00:00Z'});
      return [{insertId:11}];
    }
    throw Error('Unexpected transaction query');
  }
};
const db = {
  async getConnection() { return connection; },
  async execute(sql, args) {
    if (sql.includes('SELECT authVersion, role, userStatus')) return [[{authVersion:1, role:'Student', userStatus:'active'}]];
    if (sql.includes('isPickupLocation = 1')) return [[{locationID:2}]];
    if (sql.includes('SELECT id,itemType FROM REPORT_RESERVATIONS')) return [[reservation].filter(Boolean)];
    if (sql.includes('INSERT INTO REPORT_RESERVATIONS')) { reservation={id:11,itemType:'found'}; return [{insertId:11}]; }
    if (sql.includes('SELECT id,createdAt,used,itemType')) return [[{...reservation,createdAt:'2026-12-16T00:00:00Z',used:0}]];
    if (sql.includes('SELECT itemID,itemType,createdAt FROM ITEMS')) return [[rows.find(i=>i.itemID===args[0])].filter(Boolean)];
    if (sql.includes('SELECT userName FROM USERS')) return [[{userName:'Test Student'}]];
    if (sql.includes("LOWER(role) = 'admin'")) return [[]];
    if (sql.includes('INSERT INTO NOTIFICATIONS')) return [{}];
    if (sql.includes('FROM ITEMS i') && (sql.includes('LIMIT ? OFFSET ?') || sql.includes('i.itemID = ?'))) {
      assert.match(sql, /itemStatus IN \('approved','pending'\)/);
      assert.doesNotMatch(sql, /finderContact|finderName|SELECT \*/i);
      return [sql.includes('i.itemID = ?') ? rows.filter(i=>i.itemID===Number(args[0])) : rows];
    }
    throw Error('Unexpected query: ' + sql.slice(0,70));
  }
};
require.cache[dbPath] = {id:dbPath,filename:dbPath,loaded:true,exports:db};
const app = require('../server');
test('new reports publish immediately and legacy pending reports remain visible', async () => {
  const server = app.listen(0,'127.0.0.1');
  await new Promise(r=>server.once('listening',r));
  const base='http://127.0.0.1:'+server.address().port+'/api';
  const token=jwt.sign({userID:1,role:'Student',authVersion:1},process.env.JWT_SECRET);
  try {
    const post=await fetch(base+'/items/post',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({
      title:'New wallet', description:'Fictional', dateOccured:'2026-12-16',itemType:'found',categoryID:1,locationID:2,
      locationDetail:'Test office',finderName:'Private name',finderContact:'Private contact',requestKey:'publication_test_001'
    })});
    assert.equal(post.status,201); assert.equal(insertedStatus,'approved');
    const listing=await (await fetch(base+'/items/browse')).json();
    assert.deepEqual(listing.map(i=>i.itemID).sort(),[10,11]);
    for (const id of [10,11]) {
      const denied=await fetch(base+'/items/details/'+id);
      assert.equal(denied.status,401);
      const response=await fetch(base+'/items/details/'+id,{headers:{Authorization:'Bearer '+token}});
      assert.equal(response.status,200);
      const item=await response.json();assert.equal(item.itemID,id);
      assert.ok(!('finderContact' in item) && !('finderName' in item));
    }
  } finally { await new Promise(r=>server.close(r)); }
});
