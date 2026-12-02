(function(root){
 'use strict';const T=root.ArcadeTeams,old={...T},modern=s=>s?.formatVersion===4;
 function groups(values,size){let count=Math.ceil(values.length/size);if(!count)return[];const out=Array.from({length:count},()=>[]);values.forEach((v,i)=>out[i%count].push(v));return out;}
 function initial(e){const s=old.initial(e);if(!e.plan)return s;if(!Array.isArray(e.plan)||!e.plan.length||e.plan.length>30||e.plan.some(p=>!['points','knockout'].includes(p.type)||!Number.isInteger(p.advance)||p.advance<1))throw Error('팀전 라운드 설정을 확인해주세요.');return{...s,formatVersion:4,pointsCumulative:true,plan:structuredClone(e.plan)};}
 function pointMode(s,m=schedule(s)[s.index]){return modern(s)&&(m?.type==='points'||m?.ace);}
 function required(m){return m.ace?1:m.teams[0]?.members.length??0;}
 function complete(s,m){if(pointMode(s,m))return(s.duels[m.index]?.rankings?.length??0)===required(m);return winner(s,m)!==null;}
 function winner(s,m){if(!modern(s))return old.winner(s,m);if(!m?.teams[0])return null;if(!m.teams[1])return m.sources[1]===null?0:null;if(pointMode(s,m)){if(!complete(s,m))return null;const scores=matchScores(s,m),max=Math.max(...scores),best=scores.map((n,i)=>n===max?i:null).filter(i=>i!==null);return best.length===1?best[0]:null;}return old.winner(s,m);}
 function matchScores(s,m){if(!pointMode(s,m))return m.teams.map((_,i)=>(s.duels[m.index]?.results??[]).filter(x=>x===i).length);const totals=m.teams.map(()=>0);for(const result of s.duels[m.index]?.rankings??[])result.finishers.forEach((side,rank)=>totals[side]+=3-rank);return totals;}
 function standings(s,all=schedule(s),round=Infinity){const rows=new Map(s.teams.map(t=>[t.id,{team:t,points:0,played:0}]));for(const m of all){if(m.round>round||m.type!=='points'||m.ace)continue;const scores=matchScores(s,m);m.teams.forEach((t,i)=>{if(t){const r=rows.get(t.id);r.points+=scores[i];r.played+=s.duels[m.index]?.rankings?.length??0;}});}return[...rows.values()].sort((a,b)=>b.points-a.points||a.team.id.localeCompare(b.team.id));}
 function cut(rows,count){const n=Math.min(count,rows.length),value=rows[n-1]?.points,above=rows.filter(r=>r.points>value).map(r=>r.team),tie=rows.filter(r=>r.points===value).map(r=>r.team);return{above,tie,slots:n-above.length};}
 function build(s){const all=[];let pool=s.teams.slice(),column=0,previousSources=[];
  function add(round,wave,teams,sources,type,ace=false,heat=1){const m={index:all.length,round,wave,column:column+wave,heat,teams,sources:sources??teams.map(()=>null),type,ace,final:round===s.plan.length};all.push(m);return m;}
  for(let r=1;r<=s.plan.length;r++){
   const plan=s.plan[r-1],target=r===s.plan.length?1:Math.min(plan.advance,pool.length);let wave=1;
   if(plan.type==='points'){
    const heats=groups(pool,3).map(teams=>teams.map((_,i)=>teams[(i+teams.length-(r-1)%teams.length)%teams.length])).map((teams,i)=>add(r,wave,teams,teams.map(t=>previousSources.find(x=>x.id===t.id)?.source??null),'points',false,i+1));
    if(heats.some(m=>!complete(s,m)))return{all,advancers:null};if(s.plan[r]?.type==='points'){previousSources=pool.map(t=>({id:t.id,source:heats.find(m=>m.teams.some(x=>x.id===t.id))?.index??null}));column+=wave;continue;}
    let selected=cut(standings(s,all,r).filter(row=>pool.some(t=>t.id===row.team.id)),target),fixed=selected.above;
    while(selected.tie.length>selected.slots){
     wave++;const aceHeats=groups(selected.tie,3).map((teams,i)=>add(r,wave,teams,teams.map(t=>{const previous=[...all].reverse().find(m=>m.teams.some(x=>x?.id===t.id));return previous?.index??null;}),'points',true,i+1));
     if(aceHeats.some(m=>!complete(s,m)))return{all,advancers:null};
     const rows=aceHeats.flatMap(m=>m.teams.map((team,i)=>({team,points:matchScores(s,m)[i]})));selected=cut(rows,selected.slots);fixed=fixed.concat(selected.above);
    }
    pool=fixed.concat(selected.tie);previousSources=pool.map(t=>({id:t.id,source:[...all].reverse().find(m=>m.teams.some(x=>x?.id===t.id))?.index??null}));
   }else{
    let refs=pool.map(t=>({team:t,source:previousSources.find(x=>x.id===t.id)?.source??null}));let matches=[];
    do{matches=groups(refs,2).map((group,i)=>{const pair=[group[0],group[1]??{team:null,source:null}];return add(r,wave,pair.map(x=>x.team),pair.map(x=>x.source),'knockout',false,i+1);});
     const next=matches.map(m=>({team:winner(s,m)===null?null:m.teams[winner(s,m)],source:m.index}));
     if(matches.length<=target){if(matches.some(m=>winner(s,m)===null))return{all,advancers:null};pool=next.map(x=>x.team).filter(Boolean);previousSources=next.filter(x=>x.team).map(x=>({id:x.team.id,source:x.source}));break;}
     refs=next;wave++;
    }while(wave<100);
   }
   column+=wave;
  }
  return{all,advancers:pool};
 }
 function schedule(s){return modern(s)?build(s).all:old.schedule(s);}
 function ready(m){return old.ready(m)&&m.teams.every((t,i)=>!!t||m.sources[i]===null);}
 function nextIndex(s){if(!modern(s))return old.nextIndex(s);const pending=schedule(s).filter(m=>ready(m)&&!complete(s,m));return(pending.find(m=>m.index>s.index)??pending[0])?.index??null;}
 function recordPoints(s,finishers,dnf){const m=schedule(s)[s.index];if(!modern(s)||s.ended||!pointMode(s,m)||!ready(m)||!s.startedRounds.includes(m.round)||complete(s,m)||!Array.isArray(finishers)||!Array.isArray(dnf))return false;const partition=finishers.concat(dnf),sides=m.teams.map((t,i)=>t?i:null).filter(i=>i!==null);if(partition.length!==sides.length||new Set(partition).size!==partition.length||partition.some(i=>!Number.isInteger(i)||!sides.includes(i)))return false;const rec=s.duels[m.index]??={results:[],aces:null,aceWinner:null,rankings:[]};if(m.ace&&(!rec.aces||rec.aces.length!==sides.length))return false;rec.rankings??=[];rec.rankings.push({finishers:finishers.slice(),dnf:dnf.slice()});s.history.push({index:m.index,kind:'points',slot:rec.rankings.length-1});return true;}
 function record(s,side){if(!modern(s))return old.record(s,side);const m=schedule(s)[s.index];if(s.ended||m.type!=='knockout'||!ready(m)||!m.teams[1]||!s.startedRounds.includes(m.round)||complete(s,m)||![0,1].includes(side))return false;const r=s.duels[m.index]??={results:[],aces:null,aceWinner:null};if(r.results.length>=required(m))return false;r.results.push(side);s.history.push({index:m.index,kind:'member',slot:r.results.length-1});return true;}
 function aceWin(s,side){if(!modern(s))return old.aceWin(s,side);const m=schedule(s)[s.index],r=s.duels[m.index];if(s.ended||m.ace||!needsAce(s)||!r?.aces||![0,1].includes(side))return false;r.aceWinner=side;s.history.push({index:m.index,kind:'ace'});return true;}
 function needsAce(s){if(!modern(s))return old.needsAce(s);const m=schedule(s)[s.index],r=s.duels[m.index];if(m.ace)return!complete(s,m);return m.type==='knockout'&&!!m.teams[1]&&!!r&&r.results.length===required(m)&&r.results.filter(x=>x===0).length===r.results.filter(x=>x===1).length&&r.aceWinner===null;}
 function setAces(s,ids){const m=schedule(s)[s.index];if(!modern(s))return old.setAces(s,ids);if(!needsAce(s))return false;if(s.ended||complete(s,m)||ids.length!==m.teams.length||ids.some((id,i)=>!m.teams[i].members.some(p=>p.id===id)))return false;const rec=s.duels[m.index]??={results:[],rankings:[],aces:null,aceWinner:null};rec.aces=ids.slice();return true;}
 function champion(s){if(!modern(s))return old.champion(s);return build(s).advancers?.[0]??null;}
 function undo(s){if(!modern(s))return old.undo(s);if(s.ended)return false;const last=s.history.pop();if(!last)return false;const before=schedule(s),round=before[last.index]?.round??1,r=s.duels[last.index];if(last.kind==='points'){r.rankings.pop();if(!r.rankings.length)delete s.duels[last.index];}else if(last.kind==='ace')r.aceWinner=null;else{r.results.pop();r.aceWinner=null;r.aces=null;if(!r.results.length)delete s.duels[last.index];}for(const key of Object.keys(s.duels)){const rec=s.duels[key];if(!rec.results?.length&&!rec.rankings?.length)delete s.duels[key];}s.index=last.index;s.startedRounds=s.startedRounds.filter(r=>r<=round);return true;}

 function valid(s){if(!modern(s))return old.valid(s);try{if(!Array.isArray(s.plan)||!s.plan.length||s.plan.length>30||s.plan.some(p=>!['points','knockout'].includes(p.type)||!Number.isInteger(p.advance)||p.advance<1)||!Array.isArray(s.startedRounds)||!s.startedRounds.includes(1)||s.startedRounds.some((r,i)=>r!==i+1))return false;const legacy={...s,formatVersion:3,duels:{},history:[],index:0,startedRounds:[1]};if(!old.valid(legacy))return false;const all=schedule(s);if(!Number.isInteger(s.index)||!ready(all[s.index])||!Array.isArray(s.history))return false;let count=0;for(const [key,r]of Object.entries(s.duels)){const m=all[Number(key)];if(!m||!ready(m)||!s.startedRounds.includes(m.round))return false;if(pointMode(s,m)){if(!Array.isArray(r.rankings)||r.rankings.length>required(m))return false;for(const result of r.rankings){const p=result.finishers.concat(result.dnf);if(p.length!==m.teams.length||new Set(p).size!==p.length||p.some(i=>!Number.isInteger(i)||!m.teams[i]))return false;}if(m.ace&&r.rankings.length&&(!r.aces||r.aces.length!==m.teams.length))return false;count+=r.rankings.length;}else{if(!Array.isArray(r.results)||r.results.length>required(m)||r.results.some(i=>i!==0&&i!==1))return false;count+=r.results.length+(r.aceWinner!==null?1:0);}if(r.aces&&r.aces.some((id,i)=>!m.teams[i]?.members.some(p=>p.id===id)))return false;}return count===s.history.length;}catch{return false;}}
 Object.assign(T,{pointGroups:groups,initial,schedule,winner,ready,nextIndex,record,aceWin,needsAce,setAces,champion,undo,valid,recordPoints,pointMode,complete:(s,m=schedule(s)[s.index])=>modern(s)?complete(s,m):old.winner(s,m)!==null,matchScores,standings,isModern:modern});
})(typeof globalThis!=='undefined'?globalThis:this);
