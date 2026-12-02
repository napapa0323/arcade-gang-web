const assert=require('node:assert/strict'),T=require('../team-model.js');require('../team-points-model.js');const E=require('../team-edit.js');
const players=Array.from({length:9},(_,i)=>({id:'p'+i,name:'선수'+i}));
const s=T.initial({id:'e',bracketId:'b',players,plan:[{type:'points',advance:1},{type:'points',advance:1}],teamSettings:{size:3,method:'manual',teams:Array.from({length:3},(_,i)=>({id:'t'+i,name:'팀'+i,members:players.slice(i*3,i*3+3).map(p=>p.id)}))}});
E.renameTeam(s,'t0','갱스터 팀');E.rename(s,'p0','뉴레이서');E.move(s,'p1','p4');assert.equal(E.find(s,'p1').team.id,'t1');assert(T.valid(s));
E.remove(s,'p2');assert(E.find(s,'p2').player.withdrawn);E.replace(s,'p2','새참가자');assert(!E.find(s,'p2').player.withdrawn);E.remove(s,'p2');
T.recordPoints(s,[0,1,2],[]);const saved=structuredClone(s.duels);assert(!E.editable(s,'p0'));assert.throws(()=>E.move(s,'p0','p1'),/이미 출전/);assert.throws(()=>E.remove(s,'p0'),/이미 출전/);assert.deepEqual(s.duels,saved);
T.recordPoints(s,[0,1,2],[]);T.recordPoints(s,[1,2],[0]);assert(T.complete(s,T.schedule(s)[0]));assert(T.valid(s));assert.deepEqual(T.matchScores(s,T.schedule(s)[0]),[6,7,4]);
assert.throws(()=>E.renameTeam(s,'t1','갱스터 팀'),/같은 팀명/);s.ended={};assert.throws(()=>E.rename(s,'p0','수정'),/종료/);
console.log('PASS team/member rename, unplayed member swap, withdraw/replacement, scored roster protection, 3 games per group and dropout 0');
