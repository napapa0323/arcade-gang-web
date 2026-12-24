const Relay=(()=>{
 const endpoint='https://og-race-transfer.daramgg.workers.dev/'
 const token=/^[0-9a-f]{32}$/
 const parse=()=>{let [id,key]=location.hash.slice(1).split('.');return token.test(id)&&token.test(key)?{id,key,rev:0}:null}
 const db=e=>'og-cloud-'+e.id+'-'+e.studio.version
 const get=e=>JSON.parse(localStorage.getItem(db(e))||'null')
 const put=(e,c)=>localStorage.setItem(db(e),JSON.stringify(c))
 async function api(op,c,extra={}){
  let r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,id:c?.id,key:c?.key,rev:c?.rev,...extra}),signal:AbortSignal.timeout(10000),referrerPolicy:'no-referrer'})
  if(!r.ok)throw Object.assign(Error('연결 실패'),{status:r.status})
  return r.json()
 }
 async function pack(obj){
  let stream=new Blob([JSON.stringify(obj)]).stream().pipeThrough(new CompressionStream('gzip'))
  let a=new Uint8Array(await new Response(stream).arrayBuffer()),b=''
  for(let i=0;i<a.length;i+=16000)b+=String.fromCharCode(...a.subarray(i,i+16000))
  return btoa(b)
 }
 async function unpack(str){
  let a=Uint8Array.from(atob(str),x=>x.charCodeAt(0))
  let stream=new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))
  let text=await new Response(stream).text()
  if(text.length>9000000)throw Error('대회 크기 초과')
  return JSON.parse(text,(k,v)=>{
   if(['__proto__','constructor','prototype'].includes(k)||typeof v==='string'&&/[<>]/.test(v))throw Error('대회 형식 오류')
   return v
  })
 }
 const watchKey='og-screen-link'
 function watch(){
  const fixed=parse()
  if(fixed)window.fixedBoard=true
  let last='',rev=0
  async function loop(){
   try{
    let c=fixed||JSON.parse(localStorage.getItem(watchKey)||'null')
    if(!c)return
    if(c.id!==last){last=c.id;rev=0}
    let d=await api('watch',{...c,rev})
    if(!fixed&&c.id!==JSON.parse(localStorage.getItem(watchKey)||'null')?.id)return
    if(d.air){
     let p=JSON.parse(d.air)
     if(/[<>]/.test(d.air)||!Array.isArray(p.list))throw Error()
     if(fixed||d.air!==localStorage.getItem('og-air')){
      if(fixed){window.remoteBoard=p;window.dispatchEvent(new Event('boardUpdate'))}else{localStorage.setItem('og-air',d.air);window.dispatchEvent(new StorageEvent('storage',{key:'og-air'}))}
     }
     rev=d.rev
    }
   }catch(err){if(err.status===409)document.querySelector('#msg').textContent='공유 종료'}
   finally{setTimeout(loop,1200)}
  }
  loop()
 }
 return {parse,api,get,put,db,pack,unpack,watch,watchKey}
})()
async function dropDesk(e){
 if(!e.studio)return true
 let c=Relay.get(e)
 if(!c)return true
 try{await Relay.api('remove',c)}
 catch(err){if(err.status!==409){alert('인터넷 연결을 확인한 뒤 다시 종료해 주세요.');return false}}
 localStorage.removeItem(Relay.db(e))
 if(JSON.parse(localStorage.getItem(Relay.watchKey)||'null')?.id===c.id)localStorage.removeItem(Relay.watchKey)
 return true
}
async function joinDesk(){
 const c=Relay.parse(),msg=document.querySelector('#joinStatus')
 try{
  if(!c)throw Error()
  const d=await Relay.api('load',c)
  let {event,desk}=await Relay.unpack(d.snapshot)
  if(!event?.studio||!desk?.s||!event.id||!Array.isArray(event.players))throw Error()
  let k='og-desk-'+event.id+'-'+event.studio.version
  if(localStorage.getItem(k+'-dirty'))return location.replace('/control?event='+encodeURIComponent(event.id))
  let existing=TournamentStore.getEvent(event.id)
  if(existing&&Relay.get(existing)?.id!==c.id)throw Error()
  localStorage.setItem(k,JSON.stringify(desk))
  Relay.put(event,{...c,rev:d.rev,reader:d.reader})
  if(d.air)localStorage.setItem('og-air',d.air);TournamentStore.save(event)
  location.replace('/control?event='+encodeURIComponent(event.id))
 }catch{msg.textContent='경기를 열 수 없습니다. 공유 링크와 인터넷 연결을 확인해 주세요.'}
}
function connectDesk(event,k,restore,air){
 const el=id=>document.getElementById(id),btn=el('transfer'),status=el('save')
 let c=Relay.get(event),dirty=!!localStorage.getItem(k+'-dirty'),busy=false,seq=0,timeout,stale=false
 const desk=()=>JSON.parse(localStorage.getItem(k)||'null')
 const track=()=>{if(c){history.replaceState(null,'',location.pathname+location.search+'#'+c.id+'.'+c.key);document.querySelector('a[href="/display"]').href='/display#'+c.id+'.'+c.reader}if(c)localStorage.setItem(Relay.watchKey,JSON.stringify({id:c.id,key:c.reader}));else localStorage.removeItem(Relay.watchKey)}
 track()
 const urls=()=>[location.origin+'/join#'+c.id+'.'+c.key,location.origin+'/display#'+c.id+'.'+c.reader]
 function mark(){
  if(!c||stale)return
  ++seq;dirty=true;localStorage.setItem(k+'-dirty','1');status.textContent='동기화 중…'
  clearTimeout(timeout);timeout=setTimeout(pump,120)
 }
 window.deskSync=mark
 async function payload(){
  let data=desk()
  if(!data){saveInitial();data=desk()}
  const packet=localStorage.getItem('og-air')
  const snapshot=await Relay.pack({event,desk:data})
  await Relay.unpack(snapshot)
  return {snapshot,air:packet||'{}'}
 }
 function saveInitial(){window.saveRaceNow?.()}
 function done(){dirty=false;localStorage.removeItem(k+'-dirty');status.textContent='클라우드 저장 완료'}
 function stop(){
  stale=true;status.textContent='공유 종료 · 기기에만 저장'
  btn.textContent='새 링크 만들기'
 }
 async function pump(){
  if(!c||busy||stale)return
  busy=true
  let turn=seq
  try{
   if(dirty){
    const data=await payload()
    if(turn!==seq)return
    try{
     let d=await Relay.api('save',c,data)
     c.rev=d.rev;Relay.put(event,c)
     if(seq===turn)done()
     return
    }catch(err){if(err.status!==409)throw err}
   }
   let d=await Relay.api('load',c)
   if(seq!==turn)return
   if(d.snapshot){
    let incoming=await Relay.unpack(d.snapshot)
    if(seq!==turn)return
    const conflict=dirty
    if(conflict)localStorage.setItem(k+'-conflict',JSON.stringify(desk().s))
    localStorage.setItem(k,JSON.stringify(incoming.desk))
    localStorage.setItem('og-air',d.air)
    c.rev=d.rev;Relay.put(event,c);done()
    if(el('dlg').open)el('dlg').close()
    restore()
    if(conflict)alert('다른 기기가 먼저 저장했습니다. 최신 결과를 확인하고 다시 입력해 주세요.')
   }else if(!dirty)status.textContent='클라우드 연결됨'
  }catch(err){
   if(err.status===409)stop()
   else status.textContent=err.status===413?'저장 용량 초과 · 기기에 보관':'동기화 대기 · 기기에 보관'
  }finally{busy=false}
 }
 function share(){
  const dialog=document.createElement('dialog')
  dialog.className='shareBox'
  dialog.innerHTML='<h2>경기 공유</h2><p>운영 링크를 가진 누구나 명단과 경기 결과를 수정할 수 있습니다.</p><div class="qrHolder"></div><button class="metal">운영 링크 복사</button><button>전광판 링크 복사 · 조회 전용</button><button>닫기</button>'
  document.body.append(dialog)
  let links=urls(),qr=qrcode(0,'M');qr.addData(links[0]);qr.make()
  dialog.querySelector('.qrHolder').innerHTML=qr.createSvgTag(5,20)
  let buttons=dialog.querySelectorAll('button')
  links.forEach((url,i)=>buttons[i].onclick=async()=>{try{await navigator.clipboard.writeText(url);buttons[i].textContent=(i?'전광판':'운영')+' 링크 복사 완료'}catch{prompt('링크 복사',url)}})
  buttons[2].onclick=()=>dialog.close()
  dialog.onclose=()=>dialog.remove();dialog.showModal()
 }
 btn.onclick=async()=>{
  if(c&&!stale)return share()
  btn.disabled=true;btn.textContent='연결 중…'
  try{
   saveInitial()
   c=await Relay.api('create',null,await payload())
   Relay.put(event,c);track();stale=false;done();share()
  }catch{alert('공유를 시작할 수 없습니다. 인터넷 연결과 명단에 꺾쇠 문자가 있는지 확인해 주세요.')}
  finally{btn.disabled=false;btn.textContent='경기 공유'}
 }
 if(c)pump();else air()
 setInterval(pump,1900)
 window.addEventListener('online',pump)
 document.addEventListener('visibilitychange',()=>{if(dirty||!document.hidden)pump()})
 window.addEventListener('beforeunload',e=>{if(dirty&&!stale){e.preventDefault();e.returnValue=''}})
}
