function racePoints(state,order,lane){
 const place=order.indexOf(lane)
 return (state.scoring||[2,1,0,0])[place<0?3:place]
}
function pointTable(state){
 const totals=new Map()
 for(let r=0;r<=state.r;r++){
  if(state.modes[r])continue
  for(const g of state.rounds[r])g.n.forEach((id,k)=>{
   if(id==null||id==='')return
   const pts=state.team?g.runs.reduce((v,a)=>v+a.pts[k],0):g.done?racePoints(state,g.o,k):0
   totals.set(id,(totals.get(id)||0)+pts)
  })
 }
 return [...totals].map(([id,points])=>({id,points,name:state.team?state.teams[id].name:id})).sort((a,b)=>b.points-a.points)
}
function pointsComplete(state,r){
 return !state.modes[r]&&state.rounds[r].every(g=>g.done||!g.n.some(id=>id!==''&&id!=null))
}

function connectDisplay(api){
 const {el,state,view,ev,stage}=api, key='og-air',status=el('status')
 let frozen=false,delay,mode='auto',end=0,revision=0,lastIntro='',voice=false
 const audio={}
 function play(file,volume=1){
  if(!voice)return
  let a=audio[file]??=new Audio('assets/audio/'+file+'.mp3')
  a.volume=volume;a.currentTime=0;a.play().catch(()=>{})
 }
 let timers=[]
 function stop(){timers.forEach(clearTimeout);timers=[];Object.values(audio).forEach(a=>a.pause())}
 function later(fn,ms){timers.push(setTimeout(fn,ms))}
 function intro(row){
  stop();play('racer-intro-bed',.35)
  row.forEach((name,i)=>{if(name)later(()=>play('race-voices/lane-'+(i+1)),300+2700*i)})
 }
 function packet(){
  let s=state(),rows=view(),h=s.h
  const label=id=>s.team?s.teams[id].name:id
  const totals=pointTable(s).map(x=>[x.name,x.points])
  let list=rows.map(g=>{
   let names=g.n.map(label),live=names,score=null
   if(s.team){
    live=names.map((n,k)=>s.tour&&!g.done&&g.runs.length===2&&scoreFor(k)<Math.max(...names.map((_,i)=>scoreFor(i)))?'':n)
    function scoreFor(i){return g.runs.reduce((a,r)=>a+r.pts[i],0)}
    if(g.runs.length)score=g.n.map((_,i)=>g.runs.reduce((a,b)=>a+b.pts[i],0))
   }else if(g.done)score=g.n.map((n,i)=>!n?null:s.tour?(g.o.includes(i)?1:null):racePoints(s,g.o,i))
   return {names,live,dnf:!s.tour&&!s.team&&g.done?g.n.map((_,i)=>!g.o.includes(i)):null,members:s.team?g.n.map(id=>s.teams[id].members.join(' · ')):null,heat:s.team?(g.done?'완료':s.tour&&g.runs.length===s.size?'대장전':(g.runs.length+1)+'경기'):'',done:g.done,score,winner:g.done?(s.team?g.win:g.o[0]):null}
  })
  return {id:ev.id,title:ev.title,date:ev.date,podium:s.finalIndex===s.r&&rows.length===1?rows[0].podium:null,round:s.r+1,grand:s.finalIndex===s.r,finalists:Object.values(s.qualifiers||{}).map(label),stage:s.tour?stage():'포인트전',tour:s.tour,team:s.team,h,list,totals:[...totals].sort((a,b)=>b[1]-a[1]),mode,end,at:Date.now(),rev:++revision}
 }
 // Keep the operator on the completed round. Only the public grid looks ahead.
 function nextDraw(p){
  const s=state()
  if(s.qualifiers?.[s.r]==null||s.finalIndex===s.r||p.openRound||p.result||p.intro)return
  const next=s.rounds.findIndex((rows,i)=>i>s.r&&rows.length)
  if(next<0)return
  const rows=s.rounds[next]
  if(rows.some(g=>g.done||g.runs?.length||g.o.length))return
  p.preview={
   round:next+1,grand:s.finalIndex===next,tour:!!s.modes[next],
   stage:s.finalIndex===next?'최종 결승':s.modes[next]?'조별 경기':'포인트전',
   list:rows.map(g=>({names:g.n.map(id=>s.team?s.teams[id].name:id),members:s.team?g.n.map(id=>s.teams[id].members.join(' · ')):null}))
  }
 }
 function put(p){
  if(!p.freeze)nextDraw(p)
  try{localStorage.setItem(key,JSON.stringify(p));window.deskSync?.();status.textContent=p.preview&&['auto','grid','rest'].includes(p.mode)?(p.preview.grand?'최종 결승 명단 대기':p.preview.round+'R 대진표 대기'):'송출　'+p.round+'R · '+(p.h<0?'종료':(p.h+1)+'조')}
  catch{status.textContent='저장 공간 부족'}
 }
 function sync(wait=0,reason='',before=-1){
  clearTimeout(delay)
  if(frozen&&reason==='시상식'){frozen=false;el('pause').textContent='송출 일시 정지'}
  if(frozen)return
  let done=reason.includes('결과')&&!reason.includes('재입력')
  if(reason)mode='auto',end=0
  let send=()=>{
   let p=packet(),s=state()
   if((reason==='승자 확정'||reason==='진출 확정')&&s.qualifiers?.[s.r]!=null){
    stop()
    const id=s.qualifiers[s.r]
    if(s.rounds.some((rows,i)=>i>s.r&&rows.length))p.qualifier=s.team?s.teams[id].name:id
    p.mode='grid'
    el('sendMode').value='grid'
    if(voice)later(()=>play('race-voices/you-win'),2000)
    put(p)
    return
   }
   if(reason==='라운드 이동'){
    stop()
    p.openRound=true
    p.mode=p.grand?'auto':'grid'
    el('sendMode').value=p.mode
    put(p)
    return
   }
   if(reason==='시상식')p.replayAwards=true
   if(reason)el('sendMode').value='auto'
   if(done&&p.list[before]){
    let g=view()[before],run=g.runs?.at(-1)
    let winner=run?run.o[0]:g.o[0]
    p.result={h:before,winner,names:run?p.list[before].names:p.list[before].live,points:run?run.pts:p.list[before].score,dnf:run?run.pts.map((_,i)=>!run.o.includes(i)):p.list[before].dnf}
    stop()
    if(winner!=null)play('race-voices/'+(p.grand&&p.tour&&p.list.length===1&&g.done?'wow-winner':'you-win'))
   }
   if(reason==='undo'){stop();p.noIntro=true}
   let current=p.list[p.h]
   if(reason==='승자 확정'||reason==='진출 확정')stop()
   p.intro=!!(reason&&!p.noIntro&&current)
   if(p.intro&&!done)intro(current.live)
   if(p.intro&&done)later(()=>intro(current.live),7200)
   put(p)
  }
  if(wait&&!done)delay=setTimeout(send,wait);else send()
 }
 el('pause').onclick=()=>{
  if(!frozen){clearTimeout(delay);stop();let p=JSON.parse(localStorage.getItem(key)||'null')||packet();p.freeze=Date.now();put(p);status.textContent='송출 일시 정지'}
  frozen=!frozen;el('pause').textContent=frozen?'송출 재개':'송출 일시 정지';if(!frozen)sync()
 }
 el('sound').onclick=()=>{voice=!voice;el('sound').textContent=voice?'기기 소리 끄기':'기기 소리 켜기';if(!voice)stop();else play('race-voices/round-'+Math.min(9,state().r+1))}
 el('sendMode').onchange=e=>{
  if(frozen)el('pause').click()
  let value=e.target.value
  mode=value.startsWith('rest')?'rest':value
  end=mode==='rest'?Date.now()+Number(value.slice(4))*60000:0
  stop();sync()
 }
 return sync
}
