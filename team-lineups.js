(function(root){
 'use strict';const T=root.ArcadeTeams,base={...T};
 function slot(s,m=T.schedule(s)[s.index]){const r=s.duels[m.index];return T.pointMode(s,m)?r?.rankings?.length??0:r?.results?.length??0;}
 function available(s,side){
  const m=T.schedule(s)[s.index],r=s.duels[m.index],game=slot(s,m);
  const members=m.teams[side]?.members.filter(p=>!p.withdrawn)??[];
  if(m.pushOut&&game===1&&r?.results[0]===side){
   return members.filter(p=>p.id===r.lineups?.[0]?.[side]?.id);
  }
  const used=Object.entries(r?.lineups??{}).filter(([key])=>Number(key)<game).map(([,players])=>players[side]?.id);
  return members.filter(p=>!used.includes(p.id));
 }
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
 function setRoundPushOut(s,enabled){
  const schedule=T.schedule(s),match=schedule[s.index];
  if(!match||s.ended||T.pointMode(s,match)||match.pushOut===enabled)return null;
  const round=match.round;
  if(s.history.some(entry=>(entry.round??schedule[entry.index]?.round)>round))return null;
  const played=s.history.some(entry=>(entry.round??schedule[entry.index]?.round)===round);
  const next=s.startedRounds.includes(round)?restartRound(s):structuredClone(s);
  if(!next)return null;
  if(enabled)(next.pushOutRounds??={})[round]=true;
  else delete next.pushOutRounds?.[round];
  return T.valid(next)?{state:next,clearsResults:played}:null;
 }

 function canRecord(s){
  const m=T.schedule(s)[s.index];
  return (!s.namedLineups&&!m?.pushOut)||T.needsAce(s)||!!lineup(s);
 }
 function validLineups(s){
  if(!base.valid(s))return false;
  try{
   for(const m of T.schedule(s)){
    const record=s.duels[m.index];
    if(!record)continue;
    const seen=new Set(),maximum=T.regulationCount(m),lineups=record.lineups??{};
    for(const [key,players] of Object.entries(lineups)){
     const game=Number(key);
     if(!Number.isInteger(game)||game<0||game>=maximum||players.length!==m.teams.filter(Boolean).length)return false;
     for(let side=0;side<players.length;side++){
      const driver=players[side];
      if(!driver||!m.teams[side].members.some(p=>p.id===driver.id)||typeof driver.name!=='string')return false;
      const carries=m.pushOut&&game===1&&record.results[0]===side;
      if(carries?driver.id!==lineups[0]?.[side]?.id:seen.has(driver.id))return false;
      seen.add(driver.id);
     }
    }
    if(m.pushOut&&record.results.some((_,game)=>!lineups[game]))return false;
   }
   return true;
  }catch{return false;}
 }
 Object.assign(T,{slot,available,lineup,setLineup,restartRound,setRoundPushOut,
  initial(e){return{...base.initial(e),namedLineups:true};},
  recordPoints(s,a,b){return canRecord(s)&&base.recordPoints(s,a,b);},
  record(s,side){return canRecord(s)&&base.record(s,side);},
  undo(s){
   const ok=base.undo(s);
   if(ok){
    const r=s.duels[s.index];
    if(r?.lineups)for(const key of Object.keys(r.lineups))if(Number(key)>=slot(s))delete r.lineups[key];
   }
   return ok;
  },
  valid:validLineups,
 });
})(globalThis);
