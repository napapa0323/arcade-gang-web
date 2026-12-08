const assert=require('node:assert/strict');const M=require('../live-model.js');require('../race-operations-model.js');const S=require('../tournament-store.js');
function event(plan){const names=Array.from({length:25},(_,i)=>'선수'+i);return{id:'test',bracketId:'test',title:'테스트',players:names.map(name=>({name})),rounds:S.buildRounds(names,()=>.42,plan.length),plan};}
function run(plan){const s=M.initial(event(plan));let count=0;while(count++<150){assert(M.valid(s),'state valid at '+count);const m=M.getSchedule(s)[s.index];if(!M.isRoundStarted(s))assert(M.startRound(s));if(m.type==='points')assert(M.rank(s,m.lanes.map((n,i)=>n?i:null).filter(i=>i!==null)));else assert(M.win(s,m.lanes.findIndex(Boolean)));assert(M.valid(s),'result valid');let all=M.getSchedule(s),tie=all.at(-1).tie;if(tie){assert(M.tieChoice(s,tie.names.slice(0,tie.slots)));}if(!M.next(s))break;}assert(count<150);assert(M.valid(s));return s;}
run([{type:'knockout',advance:3},{type:'knockout',advance:1}]);run([{type:'points',advance:64},{type:'points',advance:3},{type:'knockout',advance:1}]);run([{type:'points',advance:1}]);
const s=M.initial(event([{type:'knockout',advance:3},{type:'knockout',advance:1}]));const at=s.index;assert.notEqual(M.skip(s),null);assert(s.skipped.includes(at));M.addPlayer(s,'추가선수',1);assert(M.valid(s));M.withdraw(s,'추가선수');assert(M.valid(s));
let legacy=M.initial();const next=M.skip(legacy);assert(next!==null);assert(M.valid(legacy));M.addPlayer(legacy,'신규참가자',1);assert(M.valid(legacy));assert(M.select(legacy,0));assert(M.win(legacy,0));assert(M.valid(legacy));const saved=JSON.stringify(legacy.winners);M.withdraw(legacy,'블랙잭');assert(M.valid(legacy));assert.equal(JSON.stringify(legacy.winners),saved);
console.log('PASS custom knockout, point accumulation, stage transitions, ties, skip, late registration, withdrawal, legacy result preservation');

for(const state of [M.initial(event([{type:'knockout',advance:3},{type:'knockout',advance:1}])),(()=>{const e=event([{type:'knockout',advance:1}]);delete e.plan;e.rounds=S.buildRounds(e.players.map(p=>p.name),()=>.42);return M.initial(e);})()]){let all=M.getSchedule(state);const twos=all.map((m,index)=>({...m,index})).filter(m=>m.wave===1&&m.round===1&&m.lanes.filter(Boolean).length===2);assert(twos.length>=2);const a=twos[0],b=twos[1],remove=a.lanes.find(Boolean);M.withdraw(state,remove);all=M.getSchedule(state);const solo=all[a.index];M.editLane(state,a.index,solo.lanes.findIndex(Boolean),b.index,b.lanes.findIndex(n=>n===null));if(state.index===a.index)state.index=b.index;assert(M.valid(state));assert(M.getSchedule(state)[a.index].cancelled);assert.equal(M.getSchedule(state)[b.index].lanes.filter(Boolean).length,3);}
console.log('PASS singleton movement into another group, empty group cancelled without shifting results');
for(const state of [M.initial(event([{type:'knockout',advance:1}])),(()=>{const e=event([{type:'knockout',advance:1}]);delete e.plan;e.rounds=S.buildRounds(e.players.map(p=>p.name),()=>.42);return M.initial(e);})()]){
 const first=M.getSchedule(state).find(m=>m.wave===1&&m.lanes.filter(Boolean).length===2);
 for(const name of first.lanes.filter(Boolean))M.withdraw(state,name);
 assert(M.getSchedule(state)[first.index].cancelled);
 let transitioned=false;
 for(let n=0;n<100;n++){
  const current=M.getSchedule(state)[state.index];
  if(!M.isRoundStarted(state))assert(M.startRound(state));
  assert(M.win(state,current.lanes.findIndex(Boolean)));
  const next=M.nextIndex(state);if(next===null)break;
  const following=M.getSchedule(state)[next];
  if(!M.isRoundStarted(state,following.round))break;
  assert(M.select(state,next),'cancelled matches must not block a later wave');
  if(following.wave>1){transitioned=true;break;}
 }
 assert(transitioned,'progressed from first wave to the next wave');
}
console.log('PASS cancelled groups do not block advancement to the next wave');
