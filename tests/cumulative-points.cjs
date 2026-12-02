const assert=require('node:assert/strict');
const M=require('../live-model.js');require('../race-operations-model.js');
const T=require('../team-model.js');require('../team-points-model.js');
const S=require('../tournament-store.js'),P=require('../points-policy.js');
const players=Array.from({length:12},(_,i)=>({id:'p'+i,name:'선수'+i}));
const plan=Array.from({length:5},()=>({type:'points',advance:1}));
const e={id:'cumulative',bracketId:'b',players,plan,rounds:S.buildRounds(players.map(p=>p.name),()=>.42,5)};
const s=M.initial(e);
for(let n=0;n<100;n++){
 const m=M.getSchedule(s)[s.index];if(!M.isRoundStarted(s))M.startRound(s);
 M.rank(s,m.lanes.map((name,i)=>name?i:null).filter(i=>i!==null));
 const tie=M.getSchedule(s).at(-1).tie;if(tie)M.tieChoice(s,tie.names.slice(0,tie.slots));
 assert(M.valid(s));if(!M.next(s))break;
}
assert(M.standings(s).every(r=>r.played===5));
assert.equal(M.standings(s).reduce((a,r)=>a+r.points,0),120);
for(let r=1;r<=5;r++)assert.equal(M.getSchedule(s).filter(m=>m.round===r).flatMap(m=>m.lanes).filter(Boolean).length,12);
const teams=Array.from({length:6},(_,i)=>({id:'t'+i,name:'팀'+i,members:players.slice(i*2,i*2+2).map(p=>p.id)}));
const t=T.initial({...e,teamSettings:{size:2,method:'manual',teams}});
for(let n=0;n<200&&!T.champion(t);n++){
 const decision=T.pointDecision(t);if(decision){assert(T.chooseAdvancers(t,[decision.rows[0].team.id]));continue;}const m=T.schedule(t)[t.index];assert(!m.ace);if(!t.startedRounds.includes(m.round))t.startedRounds.push(m.round);
 if(m.ace){assert.equal(m.round,5);T.setAces(t,m.teams.map(v=>v.members[0].id));}
 assert(T.recordPoints(t,m.teams.map((_,i)=>i),[]));assert(T.valid(t));
 if(T.complete(t,m)){const next=T.nextIndex(t);if(next!==null)t.index=next;}
}
assert(T.champion(t));assert(T.standings(t).every(r=>r.played===10));
assert.equal(T.standings(t).reduce((a,r)=>a+r.points,0),120);
const old=structuredClone(s);delete old.pointsCumulative;
assert.throws(()=>P.prepare(old),/以前|이전 방식/);
const safe=M.initial(e);delete safe.pointsCumulative;M.rank(safe,[0,1,2]);
const migrated=P.prepare(safe);assert(migrated.pointsCumulative);assert.deepEqual(migrated.rankings,safe.rankings);
console.log('PASS 5-round full participation, exact individual/team totals, no point ACE and manual final selection, old-result protection and safe R1 migration');

