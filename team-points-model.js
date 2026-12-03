(function(root){
 'use strict';const T=root.ArcadeTeams,old={...T},modern=s=>s?.formatVersion===4;
 function groups(values,size){let count=Math.ceil(values.length/size);if(!count)return[];const out=Array.from({length:count},()=>[]);values.forEach((v,i)=>out[i%count].push(v));return out;}
 function mixed(plan){return plan.some((p,i)=>p.type==='points'&&plan.slice(i+1).some(next=>next.type==='knockout'));}
 function initial(e){const s=old.initial(e);if(!e.plan)return s;if(!Array.isArray(e.plan)||!e.plan.length||e.plan.length>30||e.plan.some(p=>!['points','knockout'].includes(p.type)||!Number.isInteger(p.advance)||p.advance<1))throw Error('팀전 라운드 설정을 확인해주세요.');return{...s,formatVersion:4,pointsCumulative:true,plan:structuredClone(e.plan),...(mixed(e.plan)?{qualifierStart:1}:{})};}
 function pointMode(s,m=schedule(s)[s.index]){return modern(s)&&(m?.type==='points'||m?.ace);}
 function required(m){return m.ace?1:old.regulationCount(m);}
 function complete(s,m){if(pointMode(s,m))return !!s.forcedPointRounds?.[m.round]||(s.duels[m.index]?.rankings?.length??0)===required(m);return winner(s,m)!==null;}
 function winner(s,m){if(!modern(s))return old.winner(s,m);if(!m?.teams[0])return null;if(!m.teams[1])return m.sources[1]===null?0:null;if(pointMode(s,m)){if(!complete(s,m))return null;const scores=matchScores(s,m),max=Math.max(...scores),best=scores.map((n,i)=>n===max?i:null).filter(i=>i!==null);return best.length===1?best[0]:null;}return old.winner(s,m);}
 function matchScores(s,m){if(!pointMode(s,m))return m.teams.map((_,i)=>(s.duels[m.index]?.results??[]).filter(x=>x===i).length);const totals=m.teams.map(()=>0);for(const result of s.duels[m.index]?.rankings??[])result.finishers.forEach((side,rank)=>totals[side]+=3-rank);return totals;}
 function standings(s,all=schedule(s),round=Infinity){const rows=new Map(s.teams.map(t=>[t.id,{team:t,points:0,played:0}]));for(const m of all){if(m.round>round||m.type!=='points'||m.ace)continue;const scores=matchScores(s,m);m.teams.forEach((t,i)=>{if(t){const r=rows.get(t.id);r.points+=scores[i];r.played+=s.duels[m.index]?.rankings?.length??0;}});}return[...rows.values()].sort((a,b)=>b.points-a.points||a.team.id.localeCompare(b.team.id));}
 function cut(rows,count){const n=Math.min(count,rows.length),value=rows[n-1]?.points,above=rows.filter(r=>r.points>value).map(r=>r.team),tie=rows.filter(r=>r.points===value).map(r=>r.team);return{above,tie,slots:n-above.length};}
 function build(s,forceRound=0){const all=[],finalists=[];let pool=s.teams.slice(),column=0,previousSources=[];
  const qualification=Number.isInteger(s.qualifierStart);
  function add(round,wave,teams,sources,type,ace=false,heat=1){const m={index:all.length,round,wave,column:column+wave,heat,teams,sources:sources??teams.map(()=>null),type,ace,pushOut:type==='knockout'&&s.pushOutRounds?.[round]===true,final:!qualification&&round===s.plan.length};all.push(m);return m;}
  const rounds=qualification?s.plan.length+3:s.plan.length;
  for(let r=1;r<=rounds;r++){
   const qualifying=qualification&&r>=s.qualifierStart;
   if(qualifying&&(finalists.length===3||pool.length<=1)){
    const remaining=finalists.length===3?[]:pool;
    const entries=finalists.concat(remaining.map(team=>({team,source:previousSources.find(x=>x.id===team.id)?.source??null})));
    const m=add(r,1,entries.map(x=>x.team),entries.map(x=>x.source),'knockout');
    m.final=true;
    const side=winner(s,m);
    return{all,advancers:side===null?null:[m.teams[side]],finalists:entries.map(x=>x.team)};
   }
   const plan=s.plan[r-1]??{type:'knockout',advance:1};
   const target=qualifying||r===s.plan.length?1:Math.min(plan.advance,pool.length);
   const roundTeams=pool.slice();let wave=1,qualified=[];

   if(plan.type==='points'){
    const heats=groups(pool,3).map(teams=>teams.map((_,i)=>teams[(i+teams.length-(r-1)%teams.length)%teams.length])).map((teams,i)=>add(r,wave,teams,teams.map(t=>previousSources.find(x=>x.id===t.id)?.source??null),'points',false,i+1));
    const forced=!!s.forcedPointRounds?.[r],final=!qualification&&r===s.plan.length;
    const minimum=qualifying||final?1:Math.min(2,pool.length);
    const maximum=qualifying||final?1:pool.length;
    const slots=Math.max(minimum,target);
    const eligible=new Set(pool.map(t=>t.id));
    if(forceRound===r){
     return{all,advancers:null,decision:{round:r,slots,min:minimum,max:maximum,qualifying,final,
      rows:standings(s,all,r).filter(row=>eligible.has(row.team.id))}};
    }
    if(heats.some(m=>!complete(s,m)))return{all,advancers:null};
    if(!forced&&!s.pointAdvancers?.[r]&&s.plan[r]?.type==='points'){previousSources=pool.map(t=>({id:t.id,source:heats.find(m=>m.teams.some(x=>x.id===t.id))?.index??null}));column+=wave;continue;}
    const choice=s.pointAdvancers?.[r];
    const validCount=forced?choice?.length>=minimum&&choice?.length<=maximum:choice?.length===slots||choice?.length===target;
    if(!Array.isArray(choice)||!validCount||new Set(choice).size!==choice.length||choice.some(id=>!eligible.has(id))){
     return{all,advancers:null,decision:{round:r,slots,min:minimum,max:maximum,qualifying,final,
      rows:standings(s,all,r).filter(row=>eligible.has(row.team.id))}};
    }
    qualified=choice.map(id=>pool.find(t=>t.id===id)).map(team=>({team,source:heats.find(m=>m.teams.some(t=>t.id===team.id))?.index??null}));
    if(!qualifying){pool=qualified.map(x=>x.team);previousSources=qualified.map(x=>({id:x.team.id,source:x.source}));}
   }else{
    let refs=pool.map(t=>({team:t,source:previousSources.find(x=>x.id===t.id)?.source??null}));let matches=[];
    do{matches=groups(refs,s.heatSize??2).map((group,i)=>{const pair=group.length===1?[group[0],{team:null,source:null}]:group;return add(r,wave,pair.map(x=>x.team),pair.map(x=>x.source),'knockout',false,i+1);});
     const next=matches.map(m=>({team:winner(s,m)===null?null:m.teams[winner(s,m)],source:m.index}));
     if(matches.length<=target){if(matches.some(m=>winner(s,m)===null))return{all,advancers:null};qualified=next.filter(x=>x.team);if(!qualifying){pool=qualified.map(x=>x.team);previousSources=qualified.map(x=>({id:x.team.id,source:x.source}));}break;}
     refs=next;wave++;
    }while(wave<100);
   }
   if(qualifying){
    finalists.push(...qualified);
    const selected=new Set(qualified.map(x=>x.team.id));
    pool=roundTeams.filter(t=>!selected.has(t.id));
    previousSources=pool.map(t=>({id:t.id,source:all.find(m=>m.round===r&&m.teams.some(x=>x?.id===t.id))?.index??null}));
   }
   column+=wave;
  }
  return{all,advancers:pool,finalists:finalists.map(x=>x.team)};
 }
 function schedule(s){return modern(s)?build(s).all:old.schedule(s);}
 function ready(m){return old.ready(m)&&m.teams.every((t,i)=>!!t||m.sources[i]===null);}
 function nextIndex(s){if(!modern(s))return old.nextIndex(s);const pending=schedule(s).filter(m=>ready(m)&&!complete(s,m));return(pending.find(m=>m.index>s.index)??pending[0])?.index??null;}
 function recordPoints(s,finishers,dnf){const m=schedule(s)[s.index];if(!modern(s)||s.ended||!pointMode(s,m)||!ready(m)||!s.startedRounds.includes(m.round)||complete(s,m)||!Array.isArray(finishers)||!Array.isArray(dnf))return false;const partition=finishers.concat(dnf),sides=m.teams.map((t,i)=>t?i:null).filter(i=>i!==null);if(partition.length!==sides.length||new Set(partition).size!==partition.length||partition.some(i=>!Number.isInteger(i)||!sides.includes(i)))return false;const rec=s.duels[m.index]??={results:[],aces:null,aceWinner:null,rankings:[]};if(m.ace&&(!rec.aces||rec.aces.length!==sides.length))return false;rec.rankings??=[];rec.rankings.push({finishers:finishers.slice(),dnf:dnf.slice()});s.history.push({index:m.index,kind:'points',slot:rec.rankings.length-1});return true;}
 function record(s,side){if(!modern(s))return old.record(s,side);const m=schedule(s)[s.index];if(s.ended||m.type!=='knockout'||!ready(m)||!m.teams[1]||!s.startedRounds.includes(m.round)||complete(s,m)||!Number.isInteger(side)||!m.teams[side])return false;const r=s.duels[m.index]??={results:[],aces:null,aceWinner:null};if(r.results.length>=required(m))return false;r.results.push(side);s.history.push({index:m.index,kind:'member',slot:r.results.length-1});return true;}
 function aceWin(s,side){if(!modern(s))return old.aceWin(s,side);const m=schedule(s)[s.index],r=s.duels[m.index];if(s.ended||m.ace||!needsAce(s)||!r?.aces||!aceSides(s,m).includes(side))return false;r.aceWinner=side;s.history.push({index:m.index,kind:'ace'});return true;}
 function needsAce(s){if(!modern(s))return old.needsAce(s);const m=schedule(s)[s.index],r=s.duels[m.index];if(m.ace)return!complete(s,m);return m.type==='knockout'&&old.aceSides(s,m).length>1&&r?.aceWinner===null;}
 function aceSides(s,m=schedule(s)[s.index]){return m.ace?m.teams.map((t,i)=>t?i:null).filter(i=>i!==null):old.aceSides(s,m);}
 function setAces(s,ids){const m=schedule(s)[s.index];if(!modern(s))return old.setAces(s,ids);if(!needsAce(s)||s.ended||complete(s,m))return false;const full=m.ace?ids:old.normalizeAces(s,m,ids);if(!full||full.length!==m.teams.length||full.some((id,i)=>aceSides(s,m).includes(i)?!m.teams[i].members.some(p=>p.id===id):id!==null))return false;const rec=s.duels[m.index]??={results:[],rankings:[],aces:null,aceWinner:null};rec.aces=full.slice();return true;}
 function pointDecision(s){return modern(s)?build(s).decision??null:null;}
 function discardUnplayedAfter(s,schedule,round){
  for(const m of schedule){
   if(m.round<=round)continue;
   const record=s.duels[m.index];
   if(record&&!record.results?.length&&!record.rankings?.length&&record.aceWinner==null)delete s.duels[m.index];
   delete s.teamIntroduced?.[m.index];
  }
  s.openedRounds=s.openedRounds?.filter(r=>r<=round);
  if(s.restEnds)for(const key of Object.keys(s.restEnds))if(Number(key)>round)delete s.restEnds[key];
 }
 function resumeQualification(s){
  if(!modern(s)||s.qualifierStart||s.ended||!mixed(s.plan))return s;
  const last=s.history.at(-1);
  const legacy=schedule(s);
  const current=legacy[s.index];
  const choice=last?.kind==='point-choice'?legacy[last.index]:null;
  const savedChoice=choice?s.pointAdvancers?.[choice.round]:null;
  if(choice&&savedChoice?.length&&current?.round>=choice.round){
   const next=structuredClone(s);
   next.qualifierStart=choice.round;
   next.index=last.index;
   next.presentation=null;
   next.viewPhase='ready';
   next.startedRounds=next.startedRounds.filter(r=>r<=choice.round);
   discardUnplayedAfter(next,legacy,choice.round);
   if(savedChoice.length>1){
    next.history.pop();
    delete next.pointAdvancers[choice.round];
    delete next.forcedPointRounds?.[choice.round];
   }
   return valid(next)?next:s;
  }
  if(current?.type!=='points'||s.pointAdvancers?.[current.round])return s;
  const next={...s,qualifierStart:current.round};
  return valid(next)?next:s;
 }
 function forcedDecision(s){
  if(!modern(s)||s.ended)return null;
  const m=schedule(s)[s.index];
  if(m?.type!=='points'||m.ace||s.pointAdvancers?.[m.round]||!s.startedRounds.includes(m.round))return null;
  const projected=s.qualifierStart?s:{...s,qualifierStart:m.round};
  return build(projected,m.round).decision??null;
 }
 function chooseAdvancers(s,ids,{force=false}={}){
  if(s.ended||!Array.isArray(ids))return false;
  const d=force?forcedDecision(s):pointDecision(s);
  if(!d||new Set(ids).size!==ids.length||ids.some(id=>!d.rows.some(x=>x.team.id===id)))return false;
  if(force?ids.length<d.min||ids.length>d.max:ids.length!==d.slots)return false;
  const startsQualification=force&&!s.qualifierStart;
  if(startsQualification)s.qualifierStart=d.round;
  if(force)(s.forcedPointRounds??={})[d.round]=true;
  (s.pointAdvancers??={})[d.round]=ids.slice();
  s.history.push({index:s.index,kind:'point-choice',round:d.round,...(startsQualification?{startsQualification:true}:{})});
  return true;
 }
 function champion(s){if(!modern(s))return old.champion(s);return build(s).advancers?.[0]??null;}
 function undo(s){if(!modern(s))return old.undo(s);if(s.ended)return false;const last=s.history.pop();if(!last)return false;if(last.kind==='point-choice'){discardUnplayedAfter(s,schedule(s),last.round);delete s.pointAdvancers?.[last.round];delete s.forcedPointRounds?.[last.round];if(last.startsQualification)delete s.qualifierStart;s.startedRounds=s.startedRounds.filter(r=>r<=last.round);s.index=last.index;return true;}if(s.pointAdvancers){const r=schedule(s)[last.index]?.round??1;for(const k of Object.keys(s.pointAdvancers))if(Number(k)>=r){delete s.pointAdvancers[k];delete s.forcedPointRounds?.[k];}}const before=schedule(s),round=before[last.index]?.round??1,r=s.duels[last.index];if(last.kind==='points'){r.rankings.pop();if(!r.rankings.length)delete s.duels[last.index];}else if(last.kind==='ace')r.aceWinner=null;else{r.results.pop();r.aceWinner=null;r.aces=null;if(!r.results.length)delete s.duels[last.index];}for(const key of Object.keys(s.duels)){const rec=s.duels[key];if(!rec.results?.length&&!rec.rankings?.length)delete s.duels[key];}s.index=last.index;s.startedRounds=s.startedRounds.filter(r=>r<=round);return true;}

 function valid(s){if(!modern(s))return old.valid(s);try{if(!Array.isArray(s.plan)||!s.plan.length||s.plan.length>30||s.plan.some(p=>!['points','knockout'].includes(p.type)||!Number.isInteger(p.advance)||p.advance<1)||!Array.isArray(s.startedRounds)||!s.startedRounds.includes(1)||s.startedRounds.some((r,i)=>r!==i+1))return false;const legacy={...s,formatVersion:3,duels:{},history:[],index:0,startedRounds:[1]};if(!old.valid(legacy))return false;const all=schedule(s);if(!Number.isInteger(s.index)||!ready(all[s.index])||!Array.isArray(s.history))return false;let count=0;for(const [key,r]of Object.entries(s.duels)){const m=all[Number(key)];if(!m||!ready(m)||!s.startedRounds.includes(m.round))return false;if(pointMode(s,m)){if(!Array.isArray(r.rankings)||r.rankings.length>required(m))return false;for(const result of r.rankings){const p=result.finishers.concat(result.dnf);if(p.length!==m.teams.length||new Set(p).size!==p.length||p.some(i=>!Number.isInteger(i)||!m.teams[i]))return false;}if(m.ace&&r.rankings.length&&(!r.aces||r.aces.length!==m.teams.length))return false;count+=r.rankings.length;}else{if(!old.validRecord(s,m,r))return false;count+=r.results.length+(r.aceWinner!==null?1:0);}if(r.aces&&r.aces.some((id,i)=>id!==null&&!m.teams[i]?.members.some(p=>p.id===id)))return false;}return count===s.history.filter(h=>h.kind!=='point-choice').length&&s.history.filter(h=>h.kind==='point-choice').length===Object.keys(s.pointAdvancers??{}).length;}catch{return false;}}
 Object.assign(T,{pointGroups:groups,initial,schedule,winner,ready,nextIndex,record,aceWin,needsAce,aceSides,setAces,champion,undo,valid,recordPoints,pointMode,complete:(s,m=schedule(s)[s.index])=>modern(s)?complete(s,m):old.winner(s,m)!==null,matchScores,standings,pointDecision,forcedDecision,resumeQualification,chooseAdvancers,isModern:modern});
})(typeof globalThis!=='undefined'?globalThis:this);
