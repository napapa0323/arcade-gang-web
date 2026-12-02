(function(root){
 'use strict';
 function prepare(saved){
  if(!saved?.plan?.some((p,i)=>p.type==='points'&&saved.plan[i+1]?.type==='points')||saved.pointsCumulative)return saved;
  const firstCount=saved.formatVersion===4?Math.ceil(saved.teams.length/3):saved.stageGroups?.[1]?.length;
  const indices=saved.formatVersion===4?Object.keys(saved.duels??{}).filter(i=>(saved.duels[i].rankings?.length??saved.duels[i].results?.length??0)>0).map(Number):saved.history??[];
  if(saved.plan[0].type!=='points'&&indices.length||!firstCount&&indices.length||indices.some(i=>i>=firstCount))throw Error('이 대회에는 이전 방식으로 진행한 2R 이후 결과 또는 중간 ACE전 결과가 있습니다. 기록은 그대로 보존했습니다. 누적 방식은 새 대회에서 시작해주세요.');
  const next=structuredClone(saved);next.pointsCumulative=true;next.index=Math.min(next.index,Math.max(0,(firstCount??1)-1));next.startedRounds=[1];next.openedRounds=(next.openedRounds??[]).filter(r=>r===1);next.savedPhase='ready';next.viewPhase='ready';if(next.stageGroups)for(const r of Object.keys(next.stageGroups))if(Number(r)>1)delete next.stageGroups[r];next.tieChoices={};return next;
 }
 root.ArcadePointsPolicy={prepare};if(typeof module!=='undefined')module.exports=root.ArcadePointsPolicy;
})(typeof globalThis!=='undefined'?globalThis:this);
