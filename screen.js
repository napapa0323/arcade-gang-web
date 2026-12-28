const $=id=>document.getElementById(id),colors=['#56e6ff','#d88dff','#ff749e']
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let data,stamp='',receivedAt=0
const short=x=>x&&[...x].length>6?[...x].slice(0,5).join('')+'…':x||'—'
function showWinner(p,ms){
 const panel=$('roundWinner')
 panel.style.setProperty('--elapsed',-ms+'ms')
 panel.querySelector('.title').textContent='ROUND '+String(p.round).padStart(2,'0')+' WINNER'
 const name=panel.querySelector('b')
 name.textContent=p.qualifier
 name.style.removeProperty('--size')
 panel.hidden=false
 const frame=panel.querySelector('.stage')
 const ratio=name.offsetWidth/frame.offsetWidth
 if(ratio>.91)name.style.setProperty('--size',10.9/ratio+'cqw')
}
function read(){
 const previous=data
 data=window.fixedBoard?window.remoteBoard:JSON.parse(localStorage.getItem('og-air')||'null');stamp=''
 // Run fresh transitions from receipt, including the first lane on slower mobile networks.
 if(data&&(previous?.id!==data.id||previous.at!==data.at)){
  const age=Date.now()-data.at
  receivedAt=(data.result||data.intro||data.qualifier)&&Math.abs(age)<8000?Date.now():Math.min(Date.now(),data.at)
 }
 if(!data){$('awards').hidden=true;$('roundWinner').hidden=true;BoardSound.sync(null);$('msg').textContent='경기 송출 대기 중';$('table').hidden=true;$('cards').hidden=false;$('queue').hidden=true;$('cards').innerHTML='<img alt="Arcade Gang" style="grid-column:1/-1;grid-row:1/-1;width:58%;height:100%;object-fit:contain;margin:auto;mix-blend-mode:screen" src="studio-wordmark.png">';$('queue').replaceChildren();$('table').replaceChildren();$('clock').textContent='';$('info').textContent='';$('label').textContent='';document.querySelector('.group').textContent='ARCADE GANG'}
 tick()
}
function showAwards(p){
 const panel=$('awards'),row=p.list[0],win=row.winner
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
}
function scene(p,ms){
 if(p.grand&&p.list.length===1&&p.list[0].done&&p.list[0].winner!=null&&p.mode==='auto')return 'awards'
 if(p.preview&&p.mode==='auto')return 'grid'
 if(p.qualifier)return ms<10000?'qualifier':'grid'
 if(p.mode==='rest'&&p.end>Date.now())return p.tour||ms%25000<15000?'grid':'rank'
 if(p.mode!=='auto'&&p.mode!=='rest')return p.mode
 if(p.result&&ms<7200)return ms<3200?'win':'grid'
 if(p.h<0)return p.tour?'grid':'rank'
 if(p.intro&&ms<(p.result?7200:0)+8100)return 'intro'
 if(!p.intro&&!p.noIntro&&!p.list.some(g=>g.done)&&p.mode==='auto'){
 let t=ms%(p.tour?25000:35000);return t<10000?'cards':t<25000?'grid':'rank'
 }
 return 'cards'
}
function grid(p,idx){
 let box=$('table'),groups=p.list
 const feeds=[]
 box.className='lineups';box.style.setProperty('--rows',groups.length)
 if(p.tour){
 let columns=[],i=0
 while(i<groups.length){
  let n=groups.length-i===4?2:Math.min(3,groups.length-i)
  let rows=groups.slice(i,i+n)
  rows.forEach((g,k)=>feeds.push(' feed'+(k<n-1?' stem':'')+(g.done?' advanced':'')))
  columns.push('<div class="'+(rows.every(g=>g.done)?'advanced':'')+'" style="flex:'+n+'">'+rows.map((g,k)=>'<span class="'+(g.done?'won':'')+'">'+(g.done?esc(short(g.names[g.winner])):(i+k+1)+'조 승자')+'</span>').join('')+'</div>');i+=n
 }
 box.innerHTML='<div class="matches"></div><div class="qualified">'+columns.join('')+'</div>'
 }else box.innerHTML='<div class="matches"></div>'
 box.querySelector('.matches').innerHTML=groups.map((g,j)=>'<div class="match '+(idx===j?'active':'')+(feeds[j]||'')+'"><b>'+(j+1)+'조</b>'+g.names.map((n,k)=>'<span class="'+(g.winner===k?'won':'')+'"><i style="color:'+colors[k]+'">0'+(k+1)+'</i>'+esc(short(n))+(n&&g.score&&(!p.tour||p.team)?'<small class="'+(g.score[k]==null||g.dnf?.[k]?'dnf':'')+'">'+(g.score[k]==null?'이탈':(g.dnf?.[k]?'이탈 ':'')+g.score[k]+(p.tour?'승':'점'))+'</small>':'')+'</span>').join('')+'</div>').join('')
}
function rank(p){
 let box=$('table');box.className='ranks'
 let count=Math.ceil(p.totals.length/2)
 box.style.setProperty('--rankRows',Math.max(1,count))
 box.innerHTML=p.totals.map(([name,pts],index)=>{
 let r=p.totals.findIndex(a=>a[1]===pts)+1
 return '<div class="rank '+(r===1?'lead':'')+'"><i>'+String(r).padStart(2,'0')+'</i>'+esc(short(name))+'<b>'+pts+'점</b></div>'
 }).join('')
}
function tick(){
 if(!data)return
 let p=data,ms=Math.max(0,(p.freeze||Date.now())-receivedAt),k=scene(p,ms),h=k==='win'?p.result.h:p.h,group=p.list[h]
 if(!group&&k==='cards')k='grid'
 let seconds=Math.max(0,Math.ceil((p.end-(p.freeze||Date.now()))/1000))
 $('clock').textContent=seconds?'휴식 '+String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0'):''
 BoardSound.sync(p,k,ms)
 // Keep the finalist preview silent until the operator opens the final.
 if(k==='grid'&&p.preview){p={...p,...p.preview};h=-1}
 if(p.grand&&p.list.length===1&&k==='grid'){
  h=0
  group=p.list[0]
  k=group.done&&group.winner!=null?'awards':'cards'
 }
 if(stamp===k)return
 stamp=k
 $('awards').hidden=k!=='awards'
 if(k==='qualifier')return showWinner(p,ms)
 $('roundWinner').hidden=true
 if(k==='awards')return showAwards(p)
 $('sweep').innerHTML='<i></i>'
 let cards=['intro','win','cards'].includes(k)
 $('table').hidden=cards;$('cards').hidden=$('queue').hidden=!cards
 document.querySelector('.group').innerHTML='<b>'+(p.grand?'FINAL':'ROUND '+String(p.round).padStart(2,'0'))+'</b><i></i>'+esc(p.stage)+'<i></i><strong id="heat">'+(cards?(p.grand?'':(h+1)+'조'):k==='rank'?'누적 순위':'전체 대진표')+'</strong>'
 $('msg').textContent=({grid:p.preview?'경기 시작 대기':p.list.filter(g=>g.done).length+' / '+p.list.length+'조 완료',rank:'포인트 합산',win:'경기 결과',intro:group?.heat==='대장전'?'대장전 · 동점 팀 소개':p.team?'팀 소개':'선수 소개',cards:p.grand&&p.preview?'결승 시작 대기':group?.heat||'현재 경기'})[k]
 $('info').textContent=p.finalists?.length?'결승 진출　'+p.finalists.map(short).join(' · '):p.title;$('label').textContent=p.freeze?'일시 정지':'ARCADE GANG';$('line').hidden=true
 if(k==='rank'){if(p.h<0&&p.totals.length){let leaders=p.totals.filter(t=>t[1]===p.totals[0][1]);$('msg').textContent=(leaders.length===1?'누적 1위　'+short(leaders[0][0]):'공동 1위　'+leaders.length+(p.team?'팀':'명'))+'　'+leaders[0][1]+'점'}return rank(p)}
 if(k==='grid')return grid(p,h)
 let row=k==='win'?p.result.names:(group.live||group.names),heat=0,groups=[row]
 $('cards').innerHTML=Array.from({length:3}).map((n,i)=>'<button class="lane"><div class="inner"><div class="streak"></div><div class="medal"><div class="label">LANE</div><div class="number">0'+(i+1)+'</div><div class="result" hidden><svg viewBox="0 0 32 32"><path d="M5 23 2 8l8 6 6-10 6 10 8-6-3 15Z M6 27h20"/></svg>WINNER</div><i class="star"></i></div><div class="name"></div></div></button>').join('')+'<i class="vs">VS</i><i class="vs">VS</i>';
 document.querySelectorAll('.lane').forEach((el,i)=>{
 el.disabled=true;el.querySelector('.name').textContent=short(row[i])
 if(k==='win'){
 let win=p.result.winner===i
 el.classList.add(win?'selected':'out');el.querySelector('.result').hidden=!win

 }
 if(group.members&&row[i]){let line=document.createElement('small');line.className='teamLine';if(row[i]===group.members[i]){let names=row[i].split(' · ');el.querySelector('.name').textContent=short(names[0]);line.textContent=short(names[1])}else line.textContent=group.members[i];el.querySelector('.name').append(line);el.querySelector('.name').classList.add('teamName')}
 if(k==='win'&&!p.tour&&row[i]){
  const score=document.createElement('b'),pts=p.result.points?.[i]
  score.className='racePoints'+(pts==null||p.result.dnf?.[i]?' dnf':'')
  score.textContent=pts==null?'이탈':(p.result.dnf?.[i]?'이탈 ':'')+pts+'점'
  el.querySelector('.name').append(score)
 }
 if(k==='intro'&&!matchMedia('(prefers-reduced-motion:reduce)').matches)el.animate([{opacity:0,transform:'translateY(12vh) scale(.8)'},{opacity:1,transform:'none'}],{duration:500,delay:i*2700-ms+(p.result?7200:0),fill:'backwards'})
 })
 let next=k==='win'?p.h:Array.from({length:p.list.length-1},(_,i)=>(h+i+1)%p.list.length).find(i=>!p.list[i].done)
 $('queue').hidden=p.grand
 $('queue').innerHTML=p.list[next]?'<b>다음 출전　'+(next+1)+'조</b>'+p.list[next].names.map((n,i)=>'<span><small style="color:'+colors[i]+'">0'+(i+1)+'</small>'+esc(short(n))+'</span>').join(''):'<b>마지막 조</b>'
}
window.onstorage=e=>{if(!window.fixedBoard&&e.key==='og-air')read()};window.addEventListener('boardUpdate',read)
document.ondblclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
read();setInterval(tick,130)
