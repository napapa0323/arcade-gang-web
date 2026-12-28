const Venue=(()=>{
 const endpoint='https://og-race-transfer.daramgg.workers.dev/'
 const S=window.TournamentStore
 const handoff='og.internal'
 const key=e=>e?.studio?'og-desk-'+e.id+'-'+e.studio.version:''
 const here=new URLSearchParams(location.search).get('event')
 const signout=()=>{sessionStorage.removeItem(handoff);location.replace('/')}
 const timedOut=()=>{if(!document.getElementById('access'))signout()}
 let token='',race='',rev=0,busy=false,saving=false,dirty=false,seq=0,remote=null,timer=null,started=false
 let scoring=null
 const by=id=>document.getElementById(id)
 const status=text=>{const el=by('save')||by('savedState');if(el)el.textContent=text}
 async function api(op,data={},retry=true){
  const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,token,rev,...data}),signal:AbortSignal.timeout(15000),referrerPolicy:'no-referrer'}).catch(error=>{
   if(retry&&op==='load')return null
   throw error
  })
  if(!r)return api(op,data,false)
  if(!r.ok){if(r.status===401)timedOut();throw Object.assign(Error('연결 실패'),{status:r.status})}
  return r.json()
 }
 function lock(){document.documentElement.setAttribute('data-locked','')}
 function go(path){
  if(ogPractice){location.assign(path);return}
  const dest=new URL(path,location.href)
  if(dest.origin!==location.origin)return
  sessionStorage.setItem(handoff,JSON.stringify({path:dest.pathname+dest.search,at:Date.now(),token}))
  location.assign(dest.href)
 }
 async function navigate(path){
  if(ogPractice)return go(path)
  if(!await flush())return alert('저장이 끝나지 않았습니다. 연결을 확인하고 다시 눌러 주세요.')
  go(path)
 }
 function err(e){return ({403:'PIN이 일치하지 않습니다.',429:'입력 횟수를 초과했습니다. 5분 후 다시 시도하세요.',400:'서로 다른 4자리 PIN을 입력하세요.',413:'경기 기록의 저장 용량을 초과했습니다.',409:'다른 기기에서 먼저 변경했습니다. 최신 상태를 확인하세요.'})[e.status]||'서버에 연결할 수 없습니다. 인터넷 연결을 확인하세요.'}
 const field='type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autocomplete="off"'
 function gate(){
  const shell=document.createElement('div');shell.id='access'
  shell.innerHTML='<form autocomplete="off"><img src="studio-wordmark.png" alt="Arcade Gang"><div class="accent">RACE CONTROL</div><h1>운영자 입장</h1><p>운영자 PIN 4자리를 입력하세요.</p><input aria-label="운영자 PIN" id="accessPin" '+field+'><button type="submit">입장하기　→</button><output aria-live="polite"></output><button type="button" class="appInstall">앱 설치</button><a href="/display">전광판 보기 ↗</a><a href="/?tutorial=1">튜토리얼 시작</a></form>'
  document.body.append(shell)
  const f=shell.querySelector('form'),input=by('accessPin'),out=f.querySelector('output')
  input.oninput=()=>{input.value=input.value.replace(/[^0-9]/g,'');out.textContent=''}
  f.onsubmit=async e=>{
   e.preventDefault();if(busy)return
   busy=true;out.textContent='확인 중…'
   try{
    token=(await api('login',{pin:input.value})).token
    input.value=''
    await enter()
   }catch(error){out.textContent=err(error);input.value='';input.focus()}
   finally{busy=false}
  }
  if(matchMedia('(pointer:fine)').matches)input.focus()
 }
 function settings(){
  const dialog=document.createElement('dialog')
  dialog.id='pinSettings'
  dialog.innerHTML='<form><h2>운영자 PIN 변경</h2><label>현재 PIN<input '+field+'></label><label>새 PIN<input '+field+'></label><label>새 PIN 확인<input '+field+'></label><output></output><button type="submit">변경 후 다시 로그인</button><button type="button">취소</button></form>'
  document.body.append(dialog)
  dialog.querySelector('button[type=button]').onclick=()=>dialog.close()
  dialog.onclose=()=>dialog.remove()
  dialog.querySelector('form').onsubmit=async e=>{
   e.preventDefault()
   const [pin,replacement,check]=Array.from(dialog.querySelectorAll('input'),i=>i.value),out=dialog.querySelector('output')
   if(check!==replacement){out.textContent='새 PIN이 서로 다릅니다.';return}
   try{await api('change',{pin,replacement});signout()}catch(error){out.textContent=err(error)}
  }
  dialog.showModal()
 }
 async function load(initial=false,force=false){
  const previous=race,before=seq
  const d=await api('load',{rev:force?0:rev})
  if(!initial&&(dirty||seq!==before))return
  if(d.scoring)scoring=JSON.parse(d.scoring)
  if(d.snapshot===null)return
  const content=d.snapshot?await Relay.unpack(d.snapshot):null
  if(!initial&&(dirty||seq!==before))return
  const e=content?.event
  if(e){
   if(e.id!==d.race)throw Error()
   const old=S.getEvent(e.id)
   if(key(e)&&content.desk)localStorage.setItem(key(e),JSON.stringify(content.desk))
   if(!initial&&here===e.id&&key(old)!==key(e)){S.save(e);go((e.studio?'/control':'/studio')+'?event='+encodeURIComponent(e.id));return}
   S.save(e)
   if(d.air)localStorage.setItem('og-air',d.air)
   else localStorage.removeItem('og-air')
  }
  race=d.race;rev=d.rev;remote=e||null
  if(!initial&&previous&&!race&&S.getEvent(previous)&&!S.getEvent(previous).endedAt)S.finish(previous)
  if(!initial&&here&&race!==here){go('/');return}
  if(!initial&&window.refreshDesk&&content?.desk)window.refreshDesk()
  if(!initial&&window.refreshRoster&&e)window.refreshRoster(e)
  if(!initial&&window.refreshHome)window.refreshHome()
 }
 async function enter(){
  await load(true)
  if(here&&here!==race){go('/');return}
  if(here&&remote&&!remote.studio&&by('board')){go('/studio?event='+encodeURIComponent(here));return}
  by('access')?.remove()
  started=true
  window.mountVenue()
  document.documentElement.removeAttribute('data-locked')
  document.querySelectorAll('a[href="./"]').forEach(a=>a.onclick=e=>{e.preventDefault();navigate('/')})
  if(by('pinChange'))by('pinChange').onclick=settings
  for(const b of document.querySelectorAll('[data-lock]'))b.onclick=async()=>{
   if(!await flush())return alert('아직 저장 중입니다. 잠시 후 다시 시도하세요.')
   try{await api('logout')}finally{signout()}
  }
  setInterval(pump,2200)
  window.addEventListener('online',pump)
  document.addEventListener('visibilitychange',()=>{if(dirty||!document.hidden)pump()})
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}})
 }
 async function boot(){
  if(ogPractice){window.mountVenue();document.documentElement.removeAttribute('data-locked');return}
  let carry
  try{carry=JSON.parse(sessionStorage.getItem(handoff))}catch{}
  sessionStorage.removeItem(handoff)
  window.addEventListener('pagehide',lock)
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
  if(carry&&carry.path===location.pathname+location.search&&Date.now()-carry.at<15000&&performance.getEntriesByType('navigation')[0]?.type==='navigate'){
   token=carry.token
   try{await enter();return}catch{token=''}
  }
  gate()
 }
 function mark(){
  if(!started||ogPractice)return
  seq++;dirty=true;status('저장 중…')
  clearTimeout(timer);timer=setTimeout(pump,120)
 }
 async function write(e){
  const k=key(e),desk=k?JSON.parse(localStorage.getItem(k)||'null'):null
  let packet=desk?JSON.parse(localStorage.getItem('og-air')||'null'):null
  const air=packet?.id===e.id?JSON.stringify(packet):''
  const snapshot=await Relay.pack({event:e,desk})
  const prefs=by('rules')&&e.studio?.modes.includes(0)&&e.studio.version!==remote?.studio?.version?e.studio.scoring:undefined
  const d=await api('write',{race:e.id,snapshot,air,scoring:prefs})
  race=e.id;rev=d.rev;remote=e;localStorage.setItem('og-current-venue',race)
 }
 async function pump(){
  if(saving||!started||(busy&&!dirty))return
  saving=true
  const turn=seq
  try{
   if(dirty){
    const e=S.getEvent(here||race)
    await write(e)
    if(seq===turn){dirty=false;status('클라우드 저장 완료')}
   }else await load()
  }catch(e){
   if(e.status===409){
    dirty=false
    try{await load(false,true)}catch{status('동기화 확인 필요')}
    alert(err(e))
   }else status(e.status===413?err(e):'동기화 대기 · 기기에 보관')
  }finally{saving=false}
 }
 async function flush(){
  if(!dirty&&!saving)return true
  for(let i=0;i<320&&saving;i++)await new Promise(resolve=>setTimeout(resolve,100))
  if(dirty&&!saving)await pump()
  return !dirty&&!saving
 }
 async function open(e,settings=false){
  if(ogPractice)return go('/studio?tutorial=1&event='+encodeURIComponent(e.id))
  if(busy)return
  busy=true
  try{
   if(!await flush())return alert('저장 중입니다. 잠시 후 다시 눌러 주세요.')
   if(race&&race!==e.id){alert('진행 중인 대회를 먼저 종료하세요.');return}
   if(!race)await write(e)
   S.activate(e.id)
   go((e.studio&&!settings?'/control':'/studio')+'?event='+encodeURIComponent(e.id)+(settings?'#rules':''))
  }catch(error){alert(err(error));await load(false,true)}finally{busy=false}
 }
 async function finish(e){
  if(race!==e.id)return true
  if(busy){alert('잠시 후 다시 시도하세요.');return false}
  busy=true
  try{
   if(!await flush()||race!==e.id)return false
   const d=await api('finish',{race});rev=d.rev;race='';remote=null;localStorage.removeItem('og-current-venue');return true
  }catch(error){alert(err(error));await load(false,true);return false}
  finally{busy=false}
 }
 return {lastScoring:()=>scoring,boot,open,finish,navigate,mark,current:()=>remote,active:()=>race}
})()
