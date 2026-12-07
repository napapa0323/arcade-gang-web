/* Shared, data-only presentation for individual and team point heats. */
(() => {
 'use strict';
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const short=value=>Array.from(String(value??'')).length>5?Array.from(String(value)).slice(0,5).join('')+'…':String(value??'');
 function result(rank,points){return `<span class="pc-rank ${rank===1?'pc-first':''}">${rank?rank+'위':'이탈'}</span><span class="${rank?'pc-earned':'pc-zero'}">${rank?'+':''}${points}점</span>`;}
 function render(target,groups,{team=false}={}){
  const rows=Math.max(1,Math.ceil(groups.length/2));
  target.style.removeProperty('height');
  target.classList.add('points-card-view');
  const fitting=document.body.dataset.deskScreen==='bracket';
  const available=innerHeight-target.getBoundingClientRect().top-window.scrollY-28;
  const rowHeight=Math.max(team?200:125,Math.min(team?250:172,(available-(rows-1)*14)/rows));
  const cardWidth=target.clientWidth/Math.min(groups.length||1,2);
  const nameSize=Math.max(16,Math.min(34,rowHeight*(team ? .17 : .25),cardWidth/15));
  const layout=fitting?`;height:${rowHeight*rows+(rows-1)*14}px;--pc-name:${nameSize}px`:'';
  target.innerHTML=`<div class="points-board ${team?'pc-teams':'pc-individual'}" style="--pc-rows:${rows}${layout}">${groups.map(g=>`<article class="pc-group ${g.current?'pc-current':''} ${g.done?'pc-done':''}" ${g.attributes??''} role="button" tabindex="${g.enabled?0:-1}" aria-label="${g.heat}조 ${g.done?'결과 확정':g.current?'현재 경기':'대기'}"><header class="pc-heading"><h3>${g.heat}조 <small>${g.round}R${team?' · 팀 포인트전':''}</small></h3><span>${g.done?'결과 확정':g.current?'현재 경기':'대기'}</span></header><div class="pc-entries">${g.players.map((p,l)=>`<section class="pc-entry" ${p.attributes??''}><div class="pc-lane">${l+1}레인</div><strong class="pc-name" title="${esc(p.name??'빈 레인')}">${esc(p.name?short(p.name):'—')}</strong>${team?`<div class="pc-roster">${(p.members??[]).map(m=>`<span ${m.attributes??''} title="${esc(m.name)}">${esc(short(m.name))}</span>`).join('<span class="pc-dot">·</span>')}</div><div class="pc-games">${(p.games??[]).map(game=>`<div class="pc-game" ${game.attributes??''}><small>${game.number}경기</small><span class="pc-driver" title="${esc(game.name)}">${esc(short(game.name))}</span>${game.pending?`<span class="pc-pending">${esc(game.pending)}</span>`:result(game.rank,game.points)}</div>`).join('')}</div><div class="pc-total"><small>조 합계</small><b>${p.points??0}<small>점</small></b></div><div class="pc-cumulative">누적 ${p.total??0}점</div>`:g.done&&p.name?`<div class="pc-result">${result(p.rank,p.points)}</div><div class="pc-cumulative">누적 ${p.total??0}점</div>`:`<div class="pc-cumulative">${p.name?'누적 '+(p.total??0)+'점':'빈 레인'}</div>`}</section>`).join('')}</div>${!g.done?`<footer class="pc-note">${esc(g.note??(team?'출전자는 경기 시작 시 선택':'경기 결과 대기'))}</footer>`:''}</article>`).join('')}</div>`;
 }
 window.ArcadePointsCards={render};
})();
