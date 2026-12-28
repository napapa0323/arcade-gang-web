function showAwards(p){
 const panel=document.getElementById('awards'),row=p.list[0],win=row.winner
 panel.hidden=false
 const fit=(cell,text)=>{
  cell.textContent=text
  cell.style.fontSize=''
  if(cell.scrollWidth>cell.clientWidth)cell.style.fontSize=(parseFloat(getComputedStyle(cell).fontSize)*cell.clientWidth/cell.scrollWidth*.98/panel.querySelector('.platform').offsetWidth*100)+'cqw'
 }
 fit(panel.querySelector('.event b'),p.title)
 panel.querySelector('time').textContent=(p.date||'').replaceAll('-','.')
 const places=p.podium?.[0]===win?p.podium:[win]
 ;['first','second','third'].forEach((cls,i)=>{
  const cell=panel.querySelector('.'+cls),k=places[i]
  cell.hidden=k==null||!row.names[k]
  cell.replaceChildren()
  if(cell.hidden)return
  const name=document.createElement('b')
  cell.append(name)
  fit(name,row.names[k])
  if(row.members?.[k]&&row.members[k]!==row.names[k]){
   const members=document.createElement('small')
   cell.append(members);fit(members,row.members[k])
  }
 })
 playSpotlight(panel,p)
}

// The stage film has no names. Keep the live text aligned to its 25 fps camera.
function playSpotlight(panel,p){
 const stage=panel.querySelector('.platform')
 const key=p.at==null?null:JSON.stringify([p.id,p.at])
 if(key && stage.dataset.presentation===key)return
 stage.dataset.presentation=key||''
 stage.querySelector('video')?.remove()
 stage.classList.remove('playing')
 if(p.freeze || matchMedia('(prefers-reduced-motion: reduce)').matches)return

 const video=document.createElement('video')
 video.className='spotlight'
 video.muted=true
 video.playsInline=true
 video.setAttribute('aria-hidden','true')
 const finish=()=>{
  if(video.parentNode!==stage)return
  stage.classList.remove('playing')
  video.remove()
 }
 const ease=value=>{
  const t=Math.max(0,Math.min(1,value))
  return t*t*(3-2*t)
 }
 function sync(time){
  if(video.parentNode!==stage)return
  if(panel.hidden){finish();return}
  const elapsed=time-2.08
  const wide=ease((elapsed-.84)/1.12)
  const zoom=1.88-.88*wide+.14*Math.exp(-(((elapsed-.07)/.1)**2))
  const center=311-41*wide
  const nameY=540*.5875
  const offset=270+(nameY-center)*zoom-nameY
  stage.style.setProperty('--zoom',zoom)
  stage.style.setProperty('--lift',offset/9.6+'cqw')
  stage.style.setProperty('--winner-opacity',elapsed>=-.001?1:0)
  stage.style.setProperty('--places',ease((elapsed-1.78)/.25))
  stage.style.setProperty('--details',ease((elapsed-1.94)/.27))
  if(video.requestVideoFrameCallback)video.requestVideoFrameCallback((_,frame)=>sync(frame.mediaTime))
  else requestAnimationFrame(()=>sync(video.currentTime))
 }
 video.onended=video.onerror=finish
 stage.prepend(video)
 sync(0)
 stage.classList.add('playing')
 video.src='spotlight.mp4'
 video.play().catch(finish)
}
