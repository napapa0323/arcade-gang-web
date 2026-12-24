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
