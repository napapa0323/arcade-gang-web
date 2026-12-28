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
}
