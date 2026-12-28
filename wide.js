const wide=document.getElementById('wide')
let hideTimer
function reveal(){
 clearTimeout(hideTimer)
 wide.classList.remove('asleep')
 let full=document.fullscreenElement||document.webkitFullscreenElement
 wide.textContent=full?'⛶ 전체화면 종료':'⛶ 전체화면'
 if(full)hideTimer=setTimeout(()=>wide.classList.add('asleep'),3000)
}
wide.onclick=async()=>{
 const root=document.documentElement
 try{
  if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document)
  else await (root.requestFullscreen||root.webkitRequestFullscreen).call(root)
 }catch{alert('이 브라우저에서 전체화면을 지원하지 않습니다. PC에서는 F11을 눌러 주세요.')}
}
for(let name of ['pointermove','pointerdown','fullscreenchange','webkitfullscreenchange'])document.addEventListener(name,reveal)
wide.onfocus=reveal
Relay.watch()

// Keep a visible projector awake. The OS may withdraw the lock at any time.
;(()=>{
 const note=document.createElement('button')
 note.type='button'
 note.style.cssText='position:fixed;bottom:2vh;left:50%;transform:translateX(-50%);z-index:99;background:#21192e;color:#f3eaff;border:1px solid #9675b9;border-radius:8px;padding:10px 16px;font:600 14px/1.5 sans-serif;width:max-content;max-width:90vw'
 note.hidden=true
 document.body.append(note)
 let lock,pending=false,retry,hide
 function warn(){
  if(document.hidden)return
  note.textContent='화면 유지 불가 · 기기의 자동 잠금 설정을 확인하세요'
  note.hidden=false
  clearTimeout(hide)
  hide=setTimeout(()=>note.hidden=true,9000)
 }
 async function keep(){
  if(document.hidden||pending||lock&&!lock.released)return
  if(!navigator.wakeLock){warn();return}
  pending=true
  clearTimeout(retry)
  try{
   lock=await navigator.wakeLock.request('screen')
   note.hidden=true
   lock.addEventListener('release',()=>{
    if(document.hidden)return
    retry=setTimeout(keep,1200)
   },{once:true})
  }catch{warn();retry=setTimeout(keep,60000)}
  finally{pending=false}
 }
 note.onclick=()=>{note.hidden=true;keep()}
 for(const name of ['visibilitychange','fullscreenchange','webkitfullscreenchange'])document.addEventListener(name,keep)
 window.addEventListener('pageshow',keep)
 wide.addEventListener('click',keep)
 keep()
})()
