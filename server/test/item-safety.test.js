const test = require('node:test');
const assert = require('node:assert/strict');
const {sweepTurnover, routes} = require('../item-safety');
test('overdue found items notify each active admin once and mark the notice', async () => {
  const calls=[], events=[];
  const c={async beginTransaction(){},async commit(){calls.push('commit')},async rollback(){},release(){},
    async execute(sql,args){
      calls.push([sql,args]);
      if(sql.startsWith('SELECT itemID')) {
        assert.match(sql,/itemType = 'found'/); assert.match(sql,/INTERVAL 5 HOUR/);
        assert.match(sql,/foundTurnedOverAt IS NULL AND foundTurnoverNoticeAt IS NULL/);
        return [[{itemID:7,title:'Wallet'}]];
      }
      if(sql.startsWith('SELECT userID')) return [[{userID:1},{userID:2}]];
      return [{affectedRows:1}];
    }};
  assert.equal(await sweepTurnover({getConnection:async()=>c},{emitToRole(...a){events.push(a)}}),1);
  assert.equal(calls.filter(x=>Array.isArray(x)&&x[0].startsWith('INSERT INTO NOTIFICATIONS')).length,2);
  assert.equal(calls.filter(x=>Array.isArray(x)&&x[0].startsWith('UPDATE ITEMS')).length,1);
  assert.equal(calls.at(-1),'commit'); assert.equal(events.length,2);
});
test('no admins leaves overdue items eligible for a later check', async () => {
  const queries=[];
  const c={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql){
    queries.push(sql);return sql.startsWith('SELECT itemID') ? [[{itemID:7,title:'Wallet'}]] : [[]];
  }};
  assert.equal(await sweepTurnover({getConnection:async()=>c},{emitToRole(){throw Error('unexpected')}}),0);
  assert.ok(!queries.some(q=>q.startsWith('UPDATE')||q.startsWith('INSERT')));
});
test('notification failure rolls back the marker for retry', async () => {
  let rolledBack=false, released=false;
  const c={async beginTransaction(){},async commit(){throw Error('unexpected')},async rollback(){rolledBack=true},release(){released=true},
    async execute(sql){
      if(sql.startsWith('SELECT itemID'))return [[{itemID:7,title:'Wallet'}]];
      if(sql.startsWith('SELECT userID'))return [[{userID:1}]];
      if(sql.startsWith('INSERT'))throw Error('database error');
      return [{}];
    }};
  await assert.rejects(sweepTurnover({getConnection:async()=>c},{emitToRole(){}}));
  assert.ok(rolledBack && released);
});
test('flag and turnover endpoints enforce authorization middleware', () => {
  const token=()=>{},admin=()=>{};
  const router=routes({db:{},realtime:{},authenticateToken:token,authenticateAdmin:admin});
  const route=path=>router.stack.find(layer=>layer.route?.path===path).route;
  assert.equal(route('/items/:id/flag').stack[0].handle,token);
  assert.equal(route('/admin/items/:id/turnover').stack[0].handle,admin);
});

test('screening flags explicit fabrication and inappropriate language for review only', () => {
  const {screeningReason} = require('../item-safety');
  assert.equal(screeningReason('Wallet','Found near the library'),null);
  assert.equal(screeningReason('Wallet','This report is fake'),'possible fabricated report');
  assert.equal(screeningReason('Book','This is a fucking test'),'potentially inappropriate language');
});
