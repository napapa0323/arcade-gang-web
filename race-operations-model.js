/* New competition formats are opt-in; old tournament results keep their engine. */
(function(root){
 'use strict';
 const M=root.RaceModel,base={...M},clone=x=>JSON.parse(JSON.stringify(x));
 const advanced=s=>s?.formatVersion===2;
 const tag=m=>`${m.round}:${m.wave}:${m.heat}`;
 function planValid(plan){return Array.isArray(plan)&&plan.length>=1&&plan.length<=30&&plan.every((p,i)=>p&&['knockout','points'].includes(p.type)&&Number.isInteger(p.advance)&&p.advance>=1&&p.advance<=64&&(i!==plan.length-1||p.advance===1));}
 function groups(names,target=0){
  let count=target?Math.max(target,Math.ceil(names.length/3)):Math.ceil(names.length/3);count=Math.min(count,names.length);
  const out=Array.from({length:count},()=>[null,null,null]);names.forEach((n,i)=>out[i%count][Math.floor(i/count)]=n);return out;
 }
 function standings(s,round=Infinity){
  const rows=new Map();const all=getSchedule(s);
  for(const m of all){if(m.round>round||m.type!=='points')continue;for(const name of m.lanes.filter(Boolean))if(!rows.has(name))rows.set(name,{name,points:0,played:0});
   const ranks=s.rankings?.[m.index];if(ranks)ranks.forEach((lane,i)=>{const name=m.lanes[lane],row=rows.get(name);if(row){row.points+=(s.pointValues??[3,2,1])[i];row.played++;}});for(const lane of s.dnf?.[m.index]??[]){const row=rows.get(m.lanes[lane]);if(row)row.played++;}
  }
  let last=null,rank=0;return [...rows.values()].sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name,'ko')).map((p,i)=>{if(p.points!==last)rank=i+1;last=p.points;return{...p,rank};});
 }
 function pointRows(s,all,round){
  const rows=new Map();for(const m of all){if(m.type!=='points'||m.round>round)continue;for(const name of m.lanes.filter(Boolean))if(!rows.has(name))rows.set(name,{name,points:0});s.rankings?.[m.index]?.forEach((lane,i)=>{const row=rows.get(m.lanes[lane]);if(row)row.points+=(s.pointValues??[3,2,1])[i];});}
  return [...rows.values()].sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name,'ko'));
 }
 function groups(values,target=0){const count=Math.max(Math.ceil(values.length/3),Math.min(target||Math.ceil(values.length/3),values.length)),out=Array.from({length:count},()=>[]);values.forEach((x,i)=>out[i%count].push(x));return out.map(a=>[...a,...Array(3-a.length).fill(null)]);}
 function getSchedule(s){
  if(!advanced(s))return base.getSchedule(s);
  const all=[];let entrants=s.entrants.slice();
  function append(round,wave,lanes,sources=[null,null,null],heat){const m={round,wave,heat,type:s.plan[round-1].type,lanes,sources,labels:sources.map(i=>i===null?null:`${all[i].heat}조 승자`),index:all.length,final:round===s.plan.length};const edit=s.edits?.[tag(m)];if(edit){m.lanes=edit.lanes.slice();m.sources=[null,null,null];m.labels=[null,null,null];}if(s.winners[all.length]===undefined)m.lanes=m.lanes.map((n,l)=>{if((s.withdrawn??[]).includes(n)){m.sources[l]=null;return null;}return n;});m.sources=m.sources.map(i=>i!==null&&all[i]?.cancelled?null:i);m.cancelled=!m.lanes.some(Boolean)&&m.sources.every(i=>i===null);all.push(m);return m.index;}
  for(let r=1;r<=s.plan.length;r++){
   entrants=[...new Set([...entrants,...(s.lateEntrants?.[r]??[])])].filter(n=>!(s.withdrawn??[]).includes(n));const config=s.plan[r-1],target=r===s.plan.length?1:Math.min(config.advance,entrants.length);
   const printedPoint=s.pointGroups?.[r-1],usable=printedPoint&&printedPoint.flat().filter(Boolean).length===entrants.length&&printedPoint.flat().filter(Boolean).every(n=>entrants.includes(n));const initial=s.stageGroups?.[r]??(config.type==='points'&&usable?printedPoint:groups(entrants,config.type==='knockout'?target:0).map(lanes=>{if(config.type!=='points')return lanes;const shift=(r-1)%3;return lanes.map((_,i)=>lanes[(i+3-shift)%3]);}));
   let previous=initial.map((lanes,g)=>append(r,1,lanes.slice(),undefined,g+1)),wave=1;
   if(config.type==='points'){
    if(previous.some(i=>!all[i].cancelled&&!s.rankings?.[i]))return all;if(s.plan[r]?.type==='points')continue;
    const scored=pointRows(s,all,r).filter(p=>entrants.includes(p.name)),n=Math.min(target,scored.length),cut=scored[n-1]?.points;
    const above=scored.filter(p=>p.points>cut).map(p=>p.name),tied=scored.filter(p=>p.points===cut).map(p=>p.name),slots=n-above.length;
    let choice=tied;if(tied.length>slots){choice=s.tieChoices?.[r];if(!Array.isArray(choice)||choice.length!==slots||new Set(choice).size!==choice.length||choice.some(n=>!tied.includes(n))){all.at(-1).tie={round:r,names:tied,slots,above};return all;}}
    entrants=[...above,...choice];
   }else{
    while(previous.length>target){
     const buckets=groups(previous,Math.min(target,previous.length));wave++;
     previous=buckets.map((refs,g)=>{const sources=refs.map(x=>x??null);return append(r,wave,sources.map(i=>i===null?null:all[i].lanes[s.winners[i]]??null),sources,g+1);});
    }
    if(previous.some(i=>!all[i].cancelled&&s.winners[i]===undefined))return all;
    entrants=previous.map(i=>all[i].lanes[s.winners[i]]);
   }
   entrants=entrants.filter(n=>!(s.withdrawn??[]).includes(n));if(!entrants.length)return all;
  }
  return all;
 }
 function initial(event){
  if(!event?.plan)return base.initial(event);
  if(!planValid(event.plan))throw Error('라운드 설정을 확인해주세요.');
  return{formatVersion:2,pointsCumulative:true,pointGroups:clone(event.rounds),pointValues:[3,2,1],eventId:event.id,bracketId:event.bracketId,eventTitle:event.title,entrants:event.players.map(p=>p.name),plan:clone(event.plan),stageGroups:{1:clone(event.rounds[0])},index:0,winners:{},rankings:{},history:[],startedRounds:[1],openedRounds:[]};
 }
 function valid(s){
  if(!advanced(s))return base.valid(s);
  try{
   if(s.pointValues&&(!Array.isArray(s.pointValues)||s.pointValues.length!==3||s.pointValues.some(n=>!Number.isInteger(n)||n<0||n>100)))return false;
   if(!planValid(s.plan)||!Array.isArray(s.entrants)||s.entrants.length<3||s.entrants.length>64||new Set(s.entrants).size!==s.entrants.length||s.entrants.some(n=>typeof n!=='string'||!n.trim()||Array.from(n).length>20)||!Number.isInteger(s.index)||!s.winners||Array.isArray(s.winners)||!Array.isArray(s.history))return false;
   if(!Array.isArray(s.startedRounds)||s.startedRounds[0]!==1||s.startedRounds.some((r,i)=>r!==i+1)||s.startedRounds.length>s.plan.length)return false;
   const all=getSchedule(s);if(!all[s.index]||!base.ready(all[s.index])||new Set(s.history).size!==s.history.length||s.history.length!==Object.keys(s.winners).length)return false;
   for(const i of s.history){const m=all[i],lane=s.winners[i];if(!m||!s.startedRounds.includes(m.round)||!Number.isInteger(lane))return false;if(m.type==='points'){const ranks=s.rankings?.[i],dnf=s.dnf?.[i]??[];if(!Array.isArray(ranks)||!Array.isArray(dnf))return false;const assigned=ranks.concat(dnf);if(assigned.length!==m.lanes.filter(Boolean).length||new Set(assigned).size!==assigned.length||assigned.some(l=>!Number.isInteger(l)||!m.lanes[l])||(ranks[0]??-1)!==lane)return false;}else if(!m.lanes[lane])return false;}

   for(const [key,edit] of Object.entries(s.edits??{})){if(!/^\d+:\d+:\d+$/.test(key)||!Array.isArray(edit.lanes)||edit.lanes.length!==3||edit.lanes.some(n=>n!==null&&!s.entrants.includes(n)))return false;}
   return true;
  }catch{return false;}
 }
 function win(s,lane){if(s.ended)return false;if(!advanced(s))return base.win(s,lane);const m=getSchedule(s)[s.index];if(!base.ready(m)||!M.isRoundStarted(s)||m.type==='points'||!Number.isInteger(lane)||!m.lanes[lane]||s.winners[s.index]!==undefined)return false;s.winners[s.index]=lane;s.history.push(s.index);s.skipped=(s.skipped??[]).filter(i=>i!==s.index);return true;}
 function rank(s,lanes,dnf=[]){if(!Array.isArray(lanes)||!Array.isArray(dnf))return false;const m=getSchedule(s)[s.index],assigned=lanes.concat(dnf);if(!advanced(s)||s.ended||m?.type!=='points'||!M.isRoundStarted(s)||s.winners[s.index]!==undefined||assigned.length!==m.lanes.filter(Boolean).length||new Set(assigned).size!==assigned.length||assigned.some(l=>!Number.isInteger(l)||!m.lanes[l]))return false;s.rankings??={};s.dnf??={};s.rankings[s.index]=lanes.slice();s.dnf[s.index]=dnf.slice();s.winners[s.index]=lanes[0]??-1;s.history.push(s.index);s.skipped=(s.skipped??[]).filter(i=>i!==s.index);return true;}

 function nextIndex(s){const all=getSchedule(s),pending=all.map((m,i)=>({m,i})).filter(x=>!x.m.cancelled&&s.winners[x.i]===undefined);if(!pending.length)return null;const first=pending[0].m,ready=pending.filter(x=>x.m.round===first.round&&x.m.wave===first.wave&&base.ready(x.m));const normal=ready.filter(x=>!(s.skipped??[]).includes(x.i)),candidates=normal.length?normal:ready;return(candidates.find(x=>x.i>s.index)??candidates[0])?.i??null;}
 function select(s,index){if(s.ended)return false;const m=getSchedule(s)[index],pending=getSchedule(s).find((m,i)=>!m.cancelled&&s.winners[i]===undefined);if(!Number.isInteger(index)||!base.ready(m)||m.cancelled||!M.isRoundStarted(s,m.round)||s.winners[index]!==undefined||pending&&(m.round!==pending.round||m.wave!==pending.wave))return false;s.index=index;s.skipped=(s.skipped??[]).filter(i=>i!==index);return true;}
 function skip(s){const all=getSchedule(s),m=all[s.index];if(s.ended||!M.isRoundStarted(s)||s.winners[s.index]!==undefined)return null;const options=all.map((x,i)=>({x,i})).filter(({x,i})=>i!==s.index&&x.round===m.round&&x.wave===m.wave&&s.winners[i]===undefined&&base.ready(x));if(!options.length)return null;s.skipped=[...new Set([...(s.skipped??[]),s.index])];const next=options.find(x=>!s.skipped.includes(x.i))??options[0];s.index=next.i;s.skipped=s.skipped.filter(i=>i!==next.i);return next.i;}
 function undo(s){if(s.ended)return false;if(!advanced(s)){const last=base.historyOf(s).at(-1),m=getSchedule(s)[last];if(!m||!base.undo(s))return false;for(const key of Object.keys(s.edits??{})){const [r,w]=key.split(':').map(Number);if(r>m.round||r===m.round&&w>m.wave)delete s.edits[key];}if(getSchedule(s)[s.index]?.cancelled){const i=nextIndex(s);if(i!==null)s.index=i;}return true;}const i=s.history.pop();if(i===undefined)return false;const all=getSchedule(s),r=all[i].round;delete s.winners[i];delete s.rankings?.[i];delete s.dnf?.[i];for(const key of Object.keys(s.stageGroups??{}))if(Number(key)>r)delete s.stageGroups[key];for(const key of Object.keys(s.edits??{})){const [round,wave]=key.split(':').map(Number);if(round>r||round===r&&wave>all[i].wave)delete s.edits[key];}for(const k of Object.keys(s.tieChoices??{}))if(Number(k)>=r)delete s.tieChoices[k];s.startedRounds=s.startedRounds.filter(x=>x<=r);s.openedRounds=(s.openedRounds??[]).filter(x=>x<=r);s.index=i;return true;}
 function editLane(s,from,lane,to,targetLane){
  if(s.ended)throw Error('종료된 대회는 편성할 수 없습니다.');if(![from,lane,to,targetLane].every(Number.isInteger)||lane<0||lane>2||targetLane<0||targetLane>2)throw Error('올바른 조와 레인을 선택해주세요.');const all=getSchedule(s),a=all[from],b=all[to];if(!a||!b||a.round!==b.round||a.wave!==b.wave||s.winners[from]!==undefined||s.winners[to]!==undefined||!base.ready(a)||!base.ready(b)||!a.lanes[lane]||b.lanes[targetLane])throw Error('같은 차수의 미진행 조에서 빈 레인으로 이동해주세요.');
  const edits=s.edits??={};edits[tag(a)]={lanes:a.lanes.slice()};edits[tag(b)]={lanes:b.lanes.slice()};edits[tag(b)].lanes[targetLane]=a.lanes[lane];edits[tag(a)].lanes[lane]=null;
 }
 function tieChoice(s,names){const tie=getSchedule(s).at(-1)?.tie;if(!tie||names.length!==tie.slots||new Set(names).size!==names.length||names.some(n=>!tie.names.includes(n)))return false;s.tieChoices??={};s.tieChoices[tie.round]=names.slice();return true;}
 function addPlayer(s,name,round){
  const all=getSchedule(s),current=all[s.index];if(s.ended)throw Error('종료된 대회입니다.');if((advanced(s)?s.entrants:(s.printed??M.printed).flat(2)).includes(name))throw Error('이미 참가한 선수 이름입니다.');
  if(round<current.round||round===current.round&&current.wave>1)throw Error('진행 중인 승자 경기에는 추가할 수 없습니다. 다음 라운드부터 등록해주세요.');
  if(advanced(s)){s.entrants.push(name);s.lateEntrants??={};s.lateEntrants[round]=[...(s.lateEntrants[round]??[]),name];if(round===current.round){const heats=(s.stageGroups[round]??groups([...new Set(all.filter(m=>m.round===round&&m.wave===1).flatMap(m=>m.lanes.filter(Boolean)))])).map(a=>a.slice());const pending=all.filter(m=>m.round===round&&m.wave===1&&s.winners[m.index]===undefined);const candidate=pending.find(m=>m.lanes.includes(null));if(candidate){const lanes=candidate.lanes.slice();lanes[lanes.indexOf(null)]=name;heats[candidate.heat-1]=lanes;if(s.edits?.[tag(candidate)])s.edits[tag(candidate)]={lanes};}else heats.push([name,null,null]);s.stageGroups[round]=heats;}}
  else{s.printed??=JSON.parse(JSON.stringify(M.printed));s.operationalLayout=true;for(let r=round;r<=3;r++){const heats=s.printed[r-1];const candidate=heats.find((h,g)=>h.includes(null)&&(r>current.round||s.winners[all.find(m=>m.round===r&&m.wave===1&&m.heat===g+1)?.index]===undefined));if(candidate)candidate[candidate.indexOf(null)]=name;else heats.push([name,null,null]);}}
 }
 function withdraw(s,name){if(s.ended)throw Error('종료된 대회입니다.');const all=getSchedule(s),current=all[s.index];s.withdrawn=[...new Set([...(s.withdrawn??[]),name])];s.edits??={};for(const m of all){if(s.winners[m.index]===undefined&&m.lanes.includes(name)&&base.ready(m)){s.edits[tag(m)]={lanes:m.lanes.map(n=>n===name?null:n)};}}
 if(!advanced(s)){s.printed??=JSON.parse(JSON.stringify(M.printed));s.operationalLayout=true;for(let r=current.round+1;r<=3;r++)s.printed[r-1]=s.printed[r-1].map(h=>h.map(n=>n===name?null:n));}
 const updated=getSchedule(s);if(updated[s.index]?.cancelled){const next=nextIndex(s);if(next!==null)s.index=next;else throw Error('진행 가능한 선수가 남아 있지 않습니다. 대회 종료를 이용해주세요.');}}
 function champion(s){const all=getSchedule(s);if(!all.length||all.some((m,i)=>!m.cancelled&&s.winners[i]===undefined))return null;if(!advanced(s))return all.at(-1).lanes[s.winners[all.length-1]];if(all.at(-1).round!==s.plan.length)return null;const last=all.at(-1);if(last.type==='points'){const tie=last.tie;if(tie&&!s.tieChoices?.[last.round])return null;return s.tieChoices?.[last.round]?.[0]??pointRows(s,all,last.round)[0]?.name??null;}return last.lanes[s.winners[last.index]]??null;}
 Object.assign(M,{initial,getSchedule,valid,champion,select(s,index){const m=getSchedule(s)[index];if(s.ended||!Number.isInteger(index)||!base.ready(m)||m.cancelled||!M.isRoundStarted(s,m.round)||s.winners[index]!==undefined)return false;s.index=index;s.skipped=(s.skipped??[]).filter(i=>i!==index);return true;},win,rank,addPlayer,withdraw,startedRoundsOf:s=>s.startedRounds??base.startedRoundsOf(s),isRoundStarted:(s,r=getSchedule(s)[s.index]?.round)=>(s.startedRounds??base.startedRoundsOf(s)).includes(r),startRound(s){if(s.ended)return false;const m=getSchedule(s)[s.index];if(!base.ready(m)||M.isRoundStarted(s))return false;if(advanced(s)){s.stageGroups??={};if(!s.stageGroups[m.round])s.stageGroups[m.round]=getSchedule(s).filter(x=>x.round===m.round&&x.wave===1).map(x=>x.lanes.slice());}s.startedRounds=[...(s.startedRounds??base.startedRoundsOf(s)),m.round];return true;},nextIndex,select,skip,undo,standings,planValid,groups,editLane,tieChoice,tag,isAdvanced:advanced,isFinal:(s,m=getSchedule(s)[s.index])=>advanced(s)?m.type!=='points'&&m.round===s.plan.length&&getSchedule(s).filter(x=>x.round===m.round&&x.wave===m.wave).length===1:m.round===4,roundCount:s=>advanced(s)?s.plan.length:4,next(s){if(s.winners[s.index]===undefined)return false;const i=nextIndex(s);if(i===null)return false;s.index=i;return true;},awardType(s){if(!advanced(s))return base.awardType(s);const m=getSchedule(s)[s.index];if(champion(s))return'champion';if(m.type==='points')return'heat';const all=getSchedule(s).filter(x=>x.round===m.round);return m.wave===all.at(-1).wave?'qualifier':'heat';}});
 // Match edits are also applied by the legacy engine, before dependent winners resolve.
 root.RaceModel=M;
})(typeof globalThis!=='undefined'?globalThis:this);
