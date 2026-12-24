const assert=require('node:assert/strict');
const data=new Map();
global.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
const S=require('../tournament-store.js');
const create=title=>S.create({title,date:'2026-12-24'});
const existing=create('오갱');
S.addPlayers(existing.id,['실제선수']);
for(const title of ['테스트','오갱테스트23','테스트23대회','오갱 30'])assert.equal(create(title).players.length,0);
for(let n=1;n<=30;n++){
 const event=create('테스트'+n);
 assert.equal(new Set(event.players.map(p=>p.id)).size,n);
 assert.deepEqual(S.getEvent(event.id).players.map(p=>p.name),Array.from({length:n},(_,k)=>'테스트'+String(k+1).padStart(2,'0')));
 assert(S.isTest(event));
 if(n>=3)assert.equal(S.generate(event.id).rounds.length,3);
}
assert.equal(create(' 테스트 23 ').players.length,23);
const before=S.list();
for(const n of [0,31,300])assert.throws(()=>create('테스트'+n),/1~30/);
assert.deepEqual(S.list(),before);
assert.equal(S.getEvent(existing.id).players[0].name,'실제선수');
console.log('PASS 1-30 test roster generation and validation');
