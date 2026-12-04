(() => {
 'use strict';
 const $=selector=>document.querySelector(selector);
 const esc=TournamentStore.escapeHTML;
 const query=new URLSearchParams(location.search);
 window.ArcadeRaceDesk={enabled:query.get('layout')!=='classic'&&!window.ArcadePreview,create({audience,actions}){
  const root=document.createElement('main');
  root.className='race-desk';
  root.innerHTML=`<section class="desk-content" aria-label="오갱 경기 운영"><div class="desk-brand"><img src="assets/wordmark.png" alt="ARCADE GANG"></div>
   <section class="desk-home"><h1>대회 진행 현황</h1><ol class="desk-progress"></ol><div class="desk-home-match"><div><h2></h2><p></p></div><button class="desk-primary" data-desk="start"></button></div></section>
   <section class="desk-bracket"><h1>대진표</h1><div class="desk-round-tabs" aria-label="대진표 라운드"></div><p class="desk-edit-hint" hidden>선수나 팀을 오른쪽 클릭해 편집하세요. 터치 화면에서는 길게 누르세요.</p></section>
   <section class="desk-race"><div class="desk-race-heading"><h1></h1><strong></strong></div><div class="desk-lanes"></div><div class="desk-next-up"><b></b><span></span></div><div class="desk-race-controls"></div></section>
   <section class="desk-rest"><h1></h1><output aria-label="남은 휴식 시간"></output><p>운영자가 시작하면 다음 라운드가 진행됩니다.</p><button class="desk-primary" data-desk="start">라운드 시작</button></section>
   <section class="desk-recover"><h1>경기 수정·복구</h1><p></p><div class="desk-recover-actions"></div></section>
   <section class="desk-settings"><h1>경기 설정</h1><div class="desk-settings-fields"><label>라운드 사이 휴식 <input name="minutes" type="number" min="0" max="120" step="1"> 분</label><label>음량 <input name="volume" type="range" min="0" max="100"></label><label><input name="music" type="checkbox"> 경기 음악</label><button data-desk="restartTimer">현재 휴식 타이머 다시 시작</button></div></section>
   <nav class="desk-nav" aria-label="경기 운영 화면"></nav></section>`;
  document.body.prepend(root);document.body.classList.add('desk-enabled');
  const node=selector=>root.querySelector(selector);
  const button=(id,label,options={})=>`<button type="button" data-desk="${id}"${options.primary?' class="desk-primary"':''}${options.disabled?' disabled':''}>${esc(label)}</button>`;
  const capture='<button type="button" data-capture>캡처</button>';
  let view=audience?'bracket':'home',snapshot,bracketRound=null,revealed=-1;
  function open(name){view=name;if(name!=='bracket'){bracketRound=null;node('.desk-edit-hint').hidden=true;document.body.classList.remove('desk-editing');}if(snapshot)render(snapshot);actions.layout?.();}
  function render(data){
   snapshot=data;
   const {round,match,phase,rounds,lanes,next,waiting,ended,busy,complete,points,history}=data;
   const showRest=waiting&&!['tools','recover','points','roster'].includes(view);
   const showRace=(audience||view==='race')&&['intro','racing','winner','result','champion','round-intro'].includes(phase);
   const screen=showRest?'rest':showRace?'race':view;
   document.body.dataset.deskScreen=screen;document.body.classList.toggle('desk-final',!!data.final);
   node('.desk-home-match h2').textContent=match;
   node('.desk-home-match p').textContent=ended?'대회 종료':data.progress;
   const start=node('.desk-home button');start.textContent=data.startLabel??(phase==='racing'?'경기 화면 보기':complete?'다음 경기':'경기 시작');start.disabled=ended||busy||complete&&!next&&!data.startLabel;
   node('.desk-progress').innerHTML=rounds.map(item=>`<li class="${item.state}"><b>${esc(item.label)}</b><span>${esc(item.detail)}</span></li>`).join('');
   node('.desk-bracket h1').textContent=data.bracketTitle??'대진표';
   node('.desk-round-tabs').innerHTML=rounds.map(item=>`<button type="button" data-round="${item.round}" aria-pressed="${item.round===(bracketRound??round)}">${esc(item.label)}</button>`).join('');
   node('.desk-race-heading h1').textContent=phase==='champion'||data.champion&&!busy?data.champion??match:match;
   node('.desk-race-heading strong').textContent=data.champion&&!busy?'최종 우승':{intro:'선수 소개 중','round-intro':'라운드 소개 중',racing:'경기 진행 중',winner:'결과 발표',champion:'최종 우승',result:'결과 확정'}[phase]??'출전 준비';
   const laneBoard=node('.desk-lanes');laneBoard.style.setProperty('--lanes',Math.max(lanes.length,1));
   const focus=document.activeElement?.dataset.deskLane;
   laneBoard.innerHTML=lanes.map(lane=>{
    const isShown=phase!=='intro'||lane.index<=revealed;
    const active=phase==='intro'&&lane.index===revealed;
    const selectable=phase==='racing'&&!audience&&!ended&&!busy&&lane.canPick;
    const content=`<span>LANE ${String(lane.index+1).padStart(2,'0')}</span><strong title="${esc(isShown?lane.name??'':'')}">${isShown?esc(lane.name??'—'):''}</strong>${isShown&&lane.note?`<small>${esc(lane.note)}</small>`:''}`;
    const appearance=`class="desk-lane${active?' is-revealed':''}${isShown?'':' is-pending'}${lane.selected?' is-picked':''}" style="--lane-color:var(--desk-lane-${lane.index+1})"`;
    const context=lane.teamId?`data-edit-team="${esc(lane.teamId)}" data-edit-member="${esc(lane.memberId??'')}"`:`data-current-lane="${lane.index}"`;
    return selectable?`<button type="button" ${appearance} ${context} data-desk-lane="${lane.index}" aria-pressed="${!!lane.selected}">${content}</button>`:`<div ${appearance} ${context}>${content}</div>`;
   }).join('');
   if(focus!==undefined)laneBoard.querySelector(`[data-desk-lane="${focus}"]`)?.focus({preventScroll:true});
   node('.desk-next-up b').textContent=next?'다음 출전 · '+next.label:'다음 출전';
   node('.desk-next-up span').textContent=next?.names?.join(' · ')||'대기 중';
   node('.desk-race-controls').innerHTML=audience?'':phase==='intro'||phase==='round-intro'?button('skip','소개 건너뛰기'):
    phase==='racing'?button('cancel','취소',{disabled:busy||ended})+(data.canDefer?button('defer','이 조는 나중에'):'')+`<span>${points?'도착한 선수부터 순서대로 선택하세요.':'경기가 끝나면 승자를 선택하세요.'}</span>`+button('confirm','다음 경기',{primary:true,disabled:!data.canConfirm||busy||ended}):
    phase==='result'?button('bracket','대진표')+(data.tie?button('points','진출자 선택',{primary:true}):button('advance','다음 경기',{primary:true,disabled:!next&&!data.followUp||busy||ended})):'';
   node('.desk-rest h1').textContent=round+'라운드 시작까지';node('.desk-rest button').disabled=ended||busy;
   if(data.clock){const timer=node('.desk-rest output');const value=data.clock();if(timer.textContent!==value)timer.textContent=value;}
   node('.desk-recover p').textContent=round+'라운드 · '+(data.format??'토너먼트');
   node('.desk-recover-actions').innerHTML=(data.recovery??[]).map(x=>button(x.action,x.label,{disabled:x.disabled||busy||ended})).join('');
   const nav=audience?button('fullscreen','전체화면')+button('audio','소리 켜기'):screen==='home'?button('bracket','전체 대진표')+button('tools','휴식 타이머')+button('undo','실행 취소',{disabled:!history||busy||ended})+button('recover','경기 수정·복구',{disabled:busy||ended})+button('tools','소리 설정')+button('audience','관중 화면')+'<a class="desk-return" href="index.html#ready">대회 관리</a>':
    screen==='bracket'?button('home','현황으로')+button('edit','명단 편집',{disabled:busy||ended})+(data.tie?button('points','진출자 선택',{primary:true}):'')+(data.forceTeam?button('forceTeam','팀 강제 진출'):'')+button('fullscreen','전체화면')+capture+button('tools','설정'):
    screen==='rest'?button('tools','휴식 시간 설정')+button('fullscreen','전체화면')+capture:
    screen==='race'?(busy?'':button('home','현황으로')+button('bracket','대진표')+button('fullscreen','전체화면')+capture):button('home','현황으로')+button('bracket','대진표');
   const navNode=node('.desk-nav');if(navNode.dataset.markup!==nav){navNode.innerHTML=nav;navNode.dataset.markup=nav;document.dispatchEvent(new Event('arcade-capture-controls'));}
   if(screen==='tools'&&data.settings){for(const input of root.querySelectorAll('.desk-settings input')){if(input===document.activeElement)continue;if(input.type==='checkbox')input.checked=data.settings[input.name];else input.value=data.settings[input.name];}node('[data-desk=restartTimer]').disabled=!waiting||ended;}
  }
  root.addEventListener('click',event=>{
   if(!snapshot)return;
   if(audience){const action=event.target.closest('[data-desk]')?.dataset.desk;if(action==='fullscreen'||action==='audio')actions[action]?.();return;}
   const lane=event.target.closest('[data-desk-lane]');if(lane){actions.pick(Number(lane.dataset.deskLane));return;}
   const round=event.target.closest('[data-round]');if(round){bracketRound=Number(round.dataset.round);render(snapshot);actions.layout?.();return;}
   const control=event.target.closest('[data-desk]');if(!control)return;
   const action=control.dataset.desk;
   if(['home','bracket','recover','tools','points','roster'].includes(action)){open(action);if(action==='roster')actions.roster?.();return;}
   if(action==='edit'){const hint=node('.desk-edit-hint');hint.hidden=!hint.hidden;if(!hint.hidden)document.body.classList.add('desk-editing');else document.body.classList.remove('desk-editing');return;}
   if(action==='start'||action==='advance'){view='race';actions[action]?.();render(snapshot);return;}
   actions[action]?.();
  });
  node('.desk-settings').addEventListener('change',event=>{const input=event.target;if(input.matches('input')&&input.validity.valid)actions.setting?.(input.name,input.type==='checkbox'?input.checked:Number(input.value));});
  setInterval(()=>{if(snapshot?.waiting&&snapshot.clock){const out=node('.desk-rest output');const value=snapshot.clock();if(out.textContent!==value)out.textContent=value;}},250);
  return {render,open,bracketRound:()=>view==='bracket'?bracketRound:null,reveal(lane){revealed=lane;if(snapshot)render(snapshot);},race(){view='race';revealed=-1;},finish(){view='race';},isRace:()=>view==='race'};
 }};
})();
