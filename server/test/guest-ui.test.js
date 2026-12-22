const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../../client/js/guest.js'),'utf8');
test('guest dialog offers explicit login, sign-up and dismissal', () => {
  const html = fs.readFileSync(path.join(__dirname,'../../client/user/guest.html'),'utf8');
  const dialog = html.split('id="loginGatePopup"')[1];
  assert.match(dialog,/href="\/login\/login.html"/);
  assert.match(dialog,/href="\/login\/selection.html"/);
  assert.match(dialog,/onclick="closeLoginGate\(\)"/);
  assert.match(dialog,/role="dialog"/);
});
test('guest cards contain only public fields and gate actions without navigation', () => {
  const listeners = {}, nodes = {};
  const classes = new Set();
  let focused = false;
  const popup = {classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x)},
    querySelector:()=>({focus:()=>{focused=true}})};
  const trigger = {focus:()=>{focused=true}};
  const document = {body:{style:{}},activeElement:trigger,
    addEventListener:(name,fn)=>{listeners[name]=fn},
    getElementById:id=>id==='loginGatePopup'?popup:(nodes[id] ||= {textContent:'',innerHTML:''})};
  const context = {document,window:{location:{origin:'http://localhost'}},Element:class {},HTMLElement:class {},customElements:{define(){}},console};
  vm.createContext(context); vm.runInContext(source,context);
  context.renderGuestItems('grid',[{itemID:1,title:'Wallet',itemType:'found',categoryName:'Bags',
    locationName:'Library',description:'SECRET_DESCRIPTION',reporterName:'SECRET_NAME',itemPhotoData:'SECRET_PHOTO'}]);
  assert.match(nodes.grid.innerHTML,/Wallet/);
  assert.doesNotMatch(nodes.grid.innerHTML,/SECRET_/);
  assert.match(nodes.grid.innerHTML,/triggerLoginGate\('details'\)/);
  context.triggerLoginGate('details');
  assert.ok(classes.has('active')); assert.ok(focused);
  assert.match(nodes.gateTitle.textContent,/View Details/);
  listeners.keydown({key:'Escape'});
  assert.ok(!classes.has('active')); assert.equal(document.body.style.overflow,'');
  context.triggerLoginGate('post'); context.closeLoginGate();
  assert.ok(!classes.has('active'));
});
