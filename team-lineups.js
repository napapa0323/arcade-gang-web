(function(root){
 'use strict';const T=root.ArcadeTeams,base={...T};
 function slot(s,m=T.schedule(s)[s.index]){const r=s.duels[m.index];return T.pointMode(s,m)?r?.rankings?.length??0:r?.results?.length??0;}
 function available(s,side){const m=T.schedule(s)[s.index],r=s.duels[m.index],used=Object.entries(r?.lineups??{}).filter(([key])=>Number(key)<slot(s)).map(([,players])=>players[side]?.id);return m.teams[side]?.members.filter(p=>!p.withdrawn&&!used.includes(p.id))??[];}
 function lineup(s){const m=T.schedule(s)[s.index];return s.duels[m.index]?.lineups?.[slot(s)]??null;}
 function setLineup(s,ids){const m=T.schedule(s)[s.index];if(s.ended||T.complete(s,m)||T.needsAce(s)||!s.startedRounds.includes(m.round)||!Array.isArray(ids)||ids.length!==m.teams.filter(Boolean).length)return false;const players=ids.map((id,i)=>available(s,i).find(p=>p.id===id));if(players.some(p=>!p))return false;const r=s.duels[m.index]??={results:[],rankings:[],aces:null,aceWinner:null};r.lineups??={};r.lineups[slot(s)]=players.map((p,i)=>({id:p.id,name:p.name,teamId:m.teams[i].id}));return true;}
 function restartRound(s){
  const schedule=T.schedule(s),round=schedule[s.index]?.round;
  if(s.ended||!round||!s.startedRounds.includes(round))return null;
  if(s.history.some(entry=>(entry.round??schedule[entry.index]?.round)>round))return null;

  const next=structuredClone(s);
  const affected=new Set(schedule.filter(match=>match.round>=round).map(match=>match.index));
  for(const index of affected){
   delete next.duels[index];
   delete next.teamIntroduced?.[index];
  }
  next.history=next.history.filter(entry=>{
   const clear=affected.has(entry.index)||(entry.round??0)>=round;
   if(clear&&entry.startsQualification)delete next.qualifierStart;
   return !clear;
  });
  for(const records of [next.pointAdvancers,next.forcedPointRounds,next.restEnds]){
   for(const key of Object.keys(records??{}))if(Number(key)>=round)delete records[key];
  }
  next.startedRounds=next.startedRounds.filter(value=>value<=round);
  if(next.openedRounds)next.openedRounds=next.openedRounds.filter(value=>value<round);
  next.presentation=null;
  next.viewPhase='ready';

  const restarted=T.schedule(next).find(match=>match.round===round&&T.ready(match)&&!T.complete(next,match));
  if(!restarted)return null;
  next.index=restarted.index;
  return T.valid(next)?next:null;
 }
 function canRecord(s){return !s.namedLineups||T.needsAce(s)||!!lineup(s);}
 Object.assign(T,{slot,available,lineup,setLineup,restartRound,initial(e){return{...base.initial(e),namedLineups:true};},recordPoints(s,a,b){return canRecord(s)&&base.recordPoints(s,a,b);},record(s,side){return canRecord(s)&&base.record(s,side);},undo(s){const ok=base.undo(s);if(ok){const r=s.duels[s.index];if(r?.lineups)for(const key of Object.keys(r.lineups))if(Number(key)>=slot(s))delete r.lineups[key];}return ok;},valid(s){if(!base.valid(s))return false;try{for(const m of T.schedule(s)){const seen=new Set();for(const [index,players]of Object.entries(s.duels[m.index]?.lineups??{})){if(!Number.isInteger(Number(index))||Number(index)<0||Number(index)>=m.teams[0].members.length||players.length!==m.teams.filter(Boolean).length)return false;for(let i=0;i<players.length;i++){const p=players[i];if(!p||!m.teams[i].members.some(x=>x.id===p.id)||seen.has(p.id)||typeof p.name!=='string')return false;seen.add(p.id);}}}return true;}catch{return false;}}});
})(globalThis);
