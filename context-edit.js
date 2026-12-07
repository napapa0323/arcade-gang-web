(() => {
 'use strict';
 window.ArcadeContextEdit={create({operations:ops,state,busy,audience}){
  if(audience)return;const M=RaceModel,esc=TournamentStore.escapeHTML;let move=null,longPress=null,start=null,suppress=false;
  const menu=document.createElement('div');menu.className='race-context-menu';menu.hidden=true;menu.setAttribute('role','menu');
  const bar=document.createElement('div');bar.className='move-instruction';bar.hidden=true;bar.innerHTML='<span></span><button>이동 취소</button>';bar.querySelector('button').onclick=()=>cancel();
  const dialog=document.createElement('dialog');dialog.className='context-dialog';dialog.innerHTML='<form><h2></h2><label>이름<input maxlength="20" required autocomplete="off"></label><p role="status"></p><div><button type="button">취소</button><button class="primary">저장</button></div></form>';dialog.querySelector('button[type=button]').onclick=()=>dialog.close();document.body.append(menu,bar,dialog);
  function cancel(){move=null;bar.hidden=true;document.body.classList.remove('moving-player');}
  function item(target){const card=target.closest('[data-index]'),player=target.closest('[data-lane],[data-current-lane]');const index=card?Number(card.dataset.index):player?state().index:null;if(index===null)return null;return{index,lane:player?Number(player.dataset.lane??player.dataset.currentLane):null};}
  function edit(title,value,action){dialog.querySelector('h2').textContent=title;const input=dialog.querySelector('input');input.value=value;dialog.querySelector('p').textContent='';dialog.querySelector('form').onsubmit=e=>{e.preventDefault();if(action(input.value))dialog.close();};dialog.showModal();input.focus();}
  function show(e){if(e.target.closest('input,textarea,select,[contenteditable=true],[data-desk-review]'))return;const selected=item(e.target)??{index:state().index,lane:null};const s=state(),m=M.getSchedule(s)[selected.index];if(!m)return;e.preventDefault();if(busy()||s.ended||dialog.open){menu.hidden=true;return;}cancel();const name=selected.lane===null?null:m.lanes[selected.lane],done=s.winners[selected.index]!==undefined,editable=!done&&M.ready(m);const actions=[];
   if(selected.lane===null)m.lanes.filter(Boolean).forEach(player=>{
    const label=s.aliases?.[player]??player;
    actions.push(['이름 수정 · '+label,()=>edit('선수 이름 수정',label,value=>ops.rename(player,value))]);
   });
   if(name){actions.push(['이름 수정',()=>edit('선수 이름 수정',s.aliases?.[name]??name,value=>ops.rename(name,value))]);if(editable){actions.push(['다른 조·레인으로 이동',()=>{move=selected;bar.querySelector('span').textContent=(s.aliases?.[name]??name)+' · 이동할 빈 레인을 클릭하세요';bar.hidden=false;document.body.classList.add('moving-player');}]);actions.push(['삭제 · 남은 경기 제외',()=>{if(confirm((s.aliases?.[name]??name)+' 선수를 남은 경기에서 제외할까요?'))ops.remove(name);}]);}}
   if(editable&&m.wave===1&&m.lanes.includes(null))actions.push(['이 조에 참가자 추가',()=>edit('참가자 추가','',value=>ops.add(value,selected.index,selected.lane!==null&&!name?selected.lane:m.lanes.indexOf(null)))]);
   if(!actions.length)actions.push(['편집 가능한 빈 레인이 없습니다',()=>{}]);menu.innerHTML=actions.map((a,i)=>`<button role="menuitem" data-action="${i}">${esc(a[0])}</button>`).join('');menu.hidden=false;menu.style.left=Math.max(8,Math.min(e.clientX,innerWidth-270))+'px';menu.style.top=Math.max(8,Math.min(e.clientY,innerHeight-actions.length*48-16))+'px';menu.querySelectorAll('button').forEach(b=>b.onclick=event=>{event.stopPropagation();menu.hidden=true;actions[Number(b.dataset.action)][1]();});menu.querySelector('button').focus();
  }
  document.addEventListener('contextmenu',show);
  document.addEventListener('click',e=>{if(suppress&&!menu.contains(e.target)){suppress=false;e.preventDefault();e.stopImmediatePropagation();return;}if(!menu.contains(e.target))menu.hidden=true;if(!move||bar.contains(e.target))return;const target=item(e.target);if(!target)return;e.preventDefault();e.stopImmediatePropagation();if(busy())return;if(target.lane===null||M.getSchedule(state())[target.index].lanes[target.lane]){ops.message('같은 차수의 빈 레인을 선택해주세요.');return;}if(ops.move(move.index,move.lane,target.index,target.lane))cancel();},true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){menu.hidden=true;cancel();}});
  document.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'||!item(e.target))return;start={x:e.clientX,y:e.clientY};longPress=setTimeout(()=>{suppress=true;show(e);},600);});document.addEventListener('pointermove',e=>{if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>8)clearTimeout(longPress);});for(const event of ['pointerup','pointercancel'])document.addEventListener(event,()=>{clearTimeout(longPress);start=null;});
 }};
})();
