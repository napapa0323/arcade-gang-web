// The projector owns its audio context. Unlock on a tap on this device.
const BoardSound=(()=>{
 const button=document.getElementById('boardSound')
 const buffers=new Map(),playing=new Set()
 let ctx,enabled=false,manual=false,generation=0,last='',current=null,round=''
 const voice=name=>'race-voices/'+name
 function label(){
  button.textContent=enabled?'소리 끄기':'소리 켜기'
  button.setAttribute('aria-pressed',String(enabled))
 }
 function stop(){
  generation++
  for(const source of playing)source.stop()
  playing.clear()
 }
 function load(file){
  if(!buffers.has(file)){
   const pending=fetch('/assets/audio/'+file+'.mp3').then(r=>{
    if(!r.ok)throw Error('audio')
    return r.arrayBuffer()
   }).then(bytes=>ctx.decodeAudioData(bytes)).catch(()=>{buffers.delete(file);return null})
   buffers.set(file,pending)
  }
  return buffers.get(file)
 }
 async function play(file,delay=0,volume=1){
  const id=generation,start=ctx.currentTime+delay
  const buffer=await load(file)
  if(!enabled||generation!==id)return
  if(!buffer){button.textContent='음원 재시도';return}
  if(ctx.currentTime-start>1.5)return
  const source=ctx.createBufferSource(),gain=ctx.createGain()
  source.buffer=buffer
  gain.gain.value=volume
  source.connect(gain).connect(ctx.destination)
  playing.add(source)
  source.onended=()=>playing.delete(source)
  source.start(Math.max(start,ctx.currentTime))
 }
 function sync(p,scene,ms){
  current=p?{p,scene,ms}:null
  const key=p?[p.id,p.at,p.freeze||0,scene].join(':'):''
  if(key===last)return
  last=key
  stop()
  if(!p){round='';return}
  if(!enabled||p.freeze||document.hidden)return
  const roundKey=p.id+':'+p.round
  const opening=round!==roundKey
  round=roundKey
  if(scene==='awards'){
   if((p.result||p.replayAwards)&&ms<3000)play(voice('wow-winner'),.25)
  }else if(scene==='qualifier'){
   if(ms<2200)play(voice('you-win'),Math.max(0,2-ms/1000))
  }else if(scene==='win'){
   const r=p.result
   if(r.winner!=null&&ms<1800){
    const final=p.grand&&p.list.length===1&&p.list[r.h]?.done
    play(voice(final?'wow-winner':'you-win'))
   }
  }else if(scene==='intro'){
   const time=(ms-(p.result?7200:0))/1000
   if(time<1.5)play('racer-intro-bed',0,.35)
   p.list[p.h]?.live.forEach((name,i)=>{
    const delay=.3+2.7*i-time
    if(name&&delay>-.65)play(voice('lane-'+(i+1)),Math.max(0,delay))
   })
  }else if(opening&&(scene==='cards'||p.openRound&&scene==='grid')&&!p.noIntro&&!p.list.some(g=>g.done)){
   if(p.grand||p.round<=9)play(voice(p.grand?'final-round':'round-'+p.round))
  }
 }
 async function enable(){
  try{
   ctx??=new (window.AudioContext||window.webkitAudioContext)()
   await ctx.resume()
   if(ctx.state!=='running')throw Error('blocked')
   enabled=true;label()
   last=''
   if(current)sync(current.p,current.scene,current.ms)
   for(const file of ['lane-1','lane-2','lane-3','you-win','wow-winner','final-round'])load(voice(file))
   load('racer-intro-bed')
  }catch{enabled=false;label();button.textContent='소리 다시 켜기'}
 }
 button.onclick=()=>{
  manual=true
  if(!enabled||ctx.state!=='running'||button.textContent==='음원 재시도')return enable()
  enabled=false;stop();label()
 }
 document.getElementById('wide').addEventListener('click',()=>{if(!manual&&!enabled)enable()},{capture:true})
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden)stop()
  else if(enabled&&ctx.state!=='running')enable()
 })
 label()
 return {sync}
})()
