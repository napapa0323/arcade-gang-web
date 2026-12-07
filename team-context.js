(() => {
 'use strict';window.ArcadeTeamContext={create({getState,busy,audience,save,notify}){
 if(audience)return;const E=ArcadeTeamEdit,menu=document.createElement('div'),dialog=document.createElement('dialog');let moving=null;
 menu.className='race-context-menu';menu.hidden=true;menu.setAttribute('role','menu');dialog.className='context-dialog';dialog.innerHTML='<form><h2></h2><label>이름<input required maxlength="20" autocomplete="off"></label><p role="status"></p><div><button type="button">취소</button><button class="primary">저장</button></div></form>';document.body.append(menu,dialog);
 const bar=document.createElement('div');bar.className='move-instruction';bar.hidden=true;bar.innerHTML='<span>이동할 팀의 팀원을 클릭하세요. 두 선수의 팀을 맞바꿉니다.</span><button>이동 취소</button>';document.body.append(bar);bar.querySelector('button').onclick=()=>{moving=null;bar.hidden=true;};
 function apply(fn){if(busy()||getState().ended)return;try{fn();save();return true;}catch(e){notify(e.message);return false;}}
 function edit(title,value,fn){dialog.querySelector('h2').textContent=title;dialog.querySelector('input').value=value;dialog.querySelector('p').textContent='';dialog.querySelector('form').onsubmit=e=>{e.preventDefault();if(apply(()=>fn(dialog.querySelector('input').value)))dialog.close();};dialog.showModal();dialog.querySelector('input').focus();}
 dialog.querySelector('button[type=button]').onclick=()=>dialog.close();
 const manage=document.createElement('dialog');manage.className='context-dialog team-manage-dialog';document.body.append(manage);
 function form(title,body,action){manage.innerHTML='<form><h2>'+title+'</h2>'+body+'<p role="status"></p><div><button type="button">취소</button><button class="primary">저장</button></div></form>';manage.querySelector('button[type=button]').onclick=()=>manage.close();manage.querySelector('form').onsubmit=e=>{e.preventDefault();if(busy())return;try{action();save();manage.close();}catch(error){manage.querySelector('[role=status]').textContent=error.message;}};manage.showModal();}
 function roster(team){const esc=TournamentStore.escapeHTML;form('팀 명단 수정 · '+esc(team.name),team.members.map(p=>`<label>${esc(p.name)}<input data-roster-name="${esc(p.id)}" value="${esc(p.name)}" required maxlength="20"></label><label class="roster-exclude"><input type="checkbox" data-roster-out="${esc(p.id)}" ${p.withdrawn?'checked':''} ${E.editable(getState(),p.id)?'':'disabled'}> 미출전 처리</label>`).join(''),()=>E.roster(getState(),team.id,team.members.map(p=>({name:manage.querySelector(`[data-roster-name="${p.id}"]`).value,withdrawn:manage.querySelector(`[data-roster-out="${p.id}"]`).checked}))));}
 function results(index,selectedGame=0){const T=ArcadeTeams,s=getState(),m=T.schedule(s)[index],r=s.duels[index],esc=TournamentStore.escapeHTML,count=T.pointMode(s,m)?r?.rankings?.length??0:r?.results?.length??0;if(!count){notify('먼저 저장된 경기 결과가 있어야 수정할 수 있습니다.');return;}const game=Math.min(selectedGame,count-1),current=T.pointMode(s,m)?r.rankings[game].finishers:[r.results[game]];form('경기 결과 수정 · '+m.heat+'조',`<label>라운드 · 조<select id="edit-result-match">${T.schedule(s).filter(x=>s.duels[x.index]?.rankings?.length||s.duels[x.index]?.results?.length).map(x=>`<option value="${x.index}" ${x.index===index?'selected':''}>${x.round}R · ${x.heat}조</option>`).join('')}</select></label><label>경기<select id="edit-result-game">${Array.from({length:count},(_,i)=>`<option value="${i}" ${i===game?'selected':''}>${i+1}경기</option>`).join('')}</select></label><p>도착 순위를 지정하세요. 순위가 없는 팀은 미선택으로 두세요.</p>`+m.teams.filter(Boolean).map((team,i)=>`<section class="result-editor-team"><h3>${esc(team.name)}</h3><label>출전자<select data-result-player="${i}"><option value="">기존 출전자 미기록</option>${team.members.map(p=>`<option value="${esc(p.id)}" ${r.lineups?.[game]?.[i]?.id===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label><label>${T.pointMode(s,m)?'순위':'결과'}<select data-result-rank="${i}"><option value="">미선택</option>${Array.from({length:T.pointMode(s,m)?m.teams.length:1},(_,rank)=>`<option value="${rank}" ${current.indexOf(i)===rank?'selected':''}>${T.pointMode(s,m)?rank+1+'위':'승리'}</option>`).join('')}</select></label></section>`).join(''),()=>{const order=[...manage.querySelectorAll('[data-result-rank]')].filter(x=>x.value!=='').sort((a,b)=>Number(a.value)-Number(b.value));if(order.some((x,i)=>Number(x.value)!==i))throw Error('1위부터 중복 없이 순서대로 지정해주세요.');const finishers=order.map(x=>Number(x.dataset.resultRank)),ids=[...manage.querySelectorAll('[data-result-player]')].map(x=>x.value);let edit=E.correction(s,index,game,finishers,ids);if(edit.needsReset){if(!confirm('승자가 바뀌어 영향을 받는 후속 경기 '+edit.count+'개의 결과를 초기화해야 합니다. 변경할까요?'))return;edit=E.correction(s,index,game,finishers,ids,true);}Object.keys(s).forEach(k=>delete s[k]);Object.assign(s,edit.state);});manage.querySelector('#edit-result-match').onchange=e=>{const next=Number(e.target.value);manage.close();results(next,0);};manage.querySelector('#edit-result-game').onchange=e=>{const next=Number(e.target.value);manage.close();results(index,next);};}
 function hideMenu(){
  if(!menu.hidden&&typeof menu.hidePopover==='function')menu.hidePopover();
  menu.hidden=true;
 }
 function showMenu(e){
  if(e.target.closest('input,textarea,select,[contenteditable=true],[data-desk-review]'))return;
  const s=getState(),T=ArcadeTeams;
  const gameTarget=e.target.closest('[data-edit-match]');
  const group=e.target.closest('[data-team-match]');
  const target=e.target.closest('[data-edit-team]:not([data-edit-team=""]),[data-edit-member]:not([data-edit-member=""])');
  const matchIndex=Number(gameTarget?.dataset.editMatch??group?.dataset.teamMatch??s.index);
  const match=T.schedule(s)[matchIndex];
  if(!match)return;
  e.preventDefault();
  hideMenu();
  if(busy()||s.ended||dialog.open||manage.open)return;
  moving=null;bar.hidden=true;
  const id=target?.dataset.editMember;
  const member=id?E.find(s,id):null;
  const team=member?.team??s.teams.find(t=>t.id===target?.dataset.editTeam);
  const actions=[];

  if(member){
   const {player}=member;
   actions.push(['선수 이름 수정',()=>edit('선수 이름 수정',player.name,v=>E.rename(s,id,v))]);
   if(E.editable(s,id)){
    actions.push([player.withdrawn?'이 자리에 참가자 추가':'참가자 교체',()=>edit('참가자 교체','',v=>E.replace(s,id,v))]);
    actions.push(['다른 팀으로 이동',()=>{
     moving=id;bar.hidden=false;
     const admin=menu.closest('dialog[open]');
     if(admin)admin.close();
    }]);
    if(!player.withdrawn&&s.plan?.every(p=>p.type==='points'))actions.push(['삭제 · 미출전 처리',()=>{
     if(confirm(player.name+' 선수를 제외할까요? 팀 명단에서 미출전으로 표시합니다. 경기 점수는 팀별로 기록합니다.'))apply(()=>E.remove(s,id));
    }]);
   }
  }
  for(const choice of team?[team]:match.teams.filter(Boolean)){
   const suffix=team?'':' · '+choice.name;
   actions.push(['팀 이름 수정'+suffix,()=>edit('팀 이름 수정',choice.name,v=>E.renameTeam(s,choice.id,v))]);
   actions.push(['팀 명단 수정'+suffix,()=>roster(choice)]);
  }
  const recorded=Object.keys(s.duels).map(Number).filter(i=>s.duels[i]?.rankings?.length||s.duels[i]?.results?.length);
  actions.push(['경기 결과 수정',()=>results(recorded.includes(matchIndex)?matchIndex:recorded.at(-1)??matchIndex,Number(gameTarget?.dataset.editGame??0))]);

  menu.replaceChildren(...actions.map(([label,fn])=>{
   const b=document.createElement('button');
   b.type='button';b.textContent=label;b.setAttribute('role','menuitem');
   b.onclick=event=>{event.stopPropagation();hideMenu();fn();};
   return b;
  }));
  const host=e.target.closest('dialog[open]')??document.body;
  if(menu.parentElement!==host)host.append(menu);
  menu.hidden=false;
  if(typeof menu.showPopover==='function')menu.showPopover();
  menu.style.left=Math.max(8,Math.min(e.clientX,innerWidth-menu.offsetWidth-8))+'px';
  menu.style.top=Math.max(8,Math.min(e.clientY,innerHeight-menu.offsetHeight-8))+'px';
  menu.querySelector('button').focus();
 }
 menu.setAttribute('popover','manual');
 menu.style.margin='0';
 menu.style.inset='auto';
 menu.style.maxHeight='calc(100dvh - 16px)';
 menu.style.overflowY='auto';
 document.addEventListener('contextmenu',showMenu);
 document.addEventListener('click',e=>{if(dialog.open||manage.open){if(!dialog.contains(e.target)&&!manage.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();}return;}if(!menu.contains(e.target))hideMenu();if(!moving||bar.contains(e.target))return;const target=e.target.closest('[data-edit-member]');if(!target)return;e.preventDefault();e.stopImmediatePropagation();if(apply(()=>E.move(getState(),moving,target.dataset.editMember))){moving=null;bar.hidden=true;}},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){hideMenu();moving=null;bar.hidden=true;}});
 }};
})();
