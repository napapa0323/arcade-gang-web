(() => {
 'use strict';
 const esc=TournamentStore.escapeHTML;
 const query=new URLSearchParams(location.search);
 window.ArcadeRaceDesk={enabled:query.get('layout')!=='classic'&&!window.ArcadePreview,create({audience,actions,arena=false}){
  const root=document.createElement('main');
  root.className=arena?'race-desk desk-arena':'race-desk';
  root.innerHTML=`<header class="desk-header">
    <div class="desk-brand"><img src="assets/wordmark.png" alt="ARCADE GANG"></div>
    <div class="desk-header-match"><span></span><h1></h1></div>
    <div class="desk-header-tools"><div class="desk-presentation-toggle"></div><nav class="desk-header-actions" aria-label="화면 조작"></nav></div>
   </header>
   <section class="desk-content" aria-label="오갱 경기 운영">
    <ol class="desk-progress" aria-label="대회 진행"></ol>
    <section class="desk-bracket"><div><h1>대진표</h1><p class="desk-bracket-current"></p></div><div class="desk-round-tabs" aria-label="대진표 라운드"></div></section>
    <section class="desk-race">
     <div class="desk-field"><div class="desk-side desk-side-previous"></div><div class="desk-lanes"></div><div class="desk-side desk-side-next"></div></div>
     <div class="desk-race-footer"><div class="desk-next-up"><b></b><span></span></div><div class="desk-start"></div><div class="desk-back"></div></div>
     <div class="desk-race-controls"></div>
    </section>
    <section class="desk-rest"><h1></h1><output aria-label="남은 휴식 시간"></output><button class="desk-primary" data-desk="start">라운드 시작</button></section>
    <section class="desk-recover"><h1>경기 수정·복구</h1><p></p><div class="desk-recover-actions"></div><div class="desk-advanced-actions"></div></section>
    <section class="desk-settings"><h1>경기 설정</h1><div class="desk-settings-fields"><label>라운드 사이 휴식 <input name="minutes" type="number" min="0" max="120" step="1"> 분</label><label>음량 <input name="volume" type="range" min="0" max="100"></label><label><input name="music" type="checkbox"> 경기 음악</label><button data-desk="restartTimer">현재 휴식 타이머 다시 시작</button><button data-desk="audience">관중 화면 열기 ↗</button><button data-capture>캡처</button><a class="desk-return" href="scene-preview.html" target="_blank" rel="noopener">연출 미리보기 ↗</a></div></section>
   </section>`;
  document.body.prepend(root);document.body.classList.add('desk-enabled');
  const node=selector=>root.querySelector(selector);
  const button=(id,label,options={})=>`<button type="button" data-desk="${id}"${options.primary?' class="desk-primary"':''}${options.disabled?' disabled':''}>${esc(label)}</button>`;
  let view='home',snapshot,bracketRound=null,revealed=-1,previousView='home',reviewing=false;
  const secondaryViews=['bracket','recover','tools','points','roster'];
  function open(name){
   if(name==='bracket'&&view!=='bracket')previousView=view;
   view=name;
   if(name!=='bracket')reviewing=false;
   if(name!=='bracket'){
    bracketRound=null;
    document.body.classList.remove('desk-editing');
   }
   if(snapshot)render(snapshot);
   actions.layout?.();
  }
  function render(data){
   snapshot=data;
   const {round,match,phase,rounds,lanes,next,waiting,ended,busy,complete,points}=data;
   const showRest=waiting&&['home','race'].includes(view);
   const screen=showRest?'rest':view==='home'?'race':view;
   document.body.dataset.deskScreen=screen;
   document.body.classList.toggle('desk-final',!!data.final);
   node('.desk-progress').innerHTML=rounds.map(item=>`<li class="${item.state}"${item.state==='live'?' aria-current="step"':''}><b>${esc(item.label)}</b><span>${esc(item.detail)}</span></li>`).join('');
   node('.desk-bracket h1').textContent=data.bracketTitle??'대진표';
   node('.desk-bracket-current').textContent=match+' · 완료된 조를 선택하면 결과를 수정할 수 있습니다.';
   node('.desk-round-tabs').innerHTML=rounds.map(item=>`<button type="button" data-round="${item.round}" aria-pressed="${item.round===(bracketRound??round)}">${esc(item.label)}</button>`).join('');
   reviewing=reviewing&&!!data.previous&&!busy;
   const reviewed=reviewing?data.previous:null;
   const headerMatch=node('.desk-header-match');
   const status={intro:'선수 소개 중','round-intro':'라운드 소개 중',selecting:'출전자 선택',racing:'경기 진행 중',winner:'결과 발표',champion:'최종 우승',result:'결과 확정'};
   const champion=data.champion&&!busy?data.champion:null;
   headerMatch.querySelector('span').textContent=reviewed?'이전 경기 결과':champion?'최종 우승':status[phase]??(ended?'대회 종료':'출전 준비');
   headerMatch.querySelector('h1').textContent=reviewed?.match??champion??match;
   headerMatch.hidden=screen!=='race';
   node('.desk-start').innerHTML=!reviewing&&!audience&&!ended&&!busy&&['ready','selecting'].includes(phase)
    ?button('start',data.startLabel??(complete?'다음 경기 →':'경기 시작 →'),{primary:true,disabled:complete&&!next&&!data.startLabel}):'';
   root.classList.toggle('desk-introducing',phase==='intro'||phase==='round-intro');
   const laneBoard=node('.desk-lanes'), displayedLanes=reviewed?.lanes??lanes;
   laneBoard.style.setProperty('--lanes',Math.max(displayedLanes.length,1));
   const focus=document.activeElement?.dataset.deskLane;
   laneBoard.innerHTML=displayedLanes.map(lane=>{
    const isShown=phase!=='intro'||lane.index<=revealed;
    const active=phase==='intro'&&lane.index===revealed;
    const selectable=!reviewing&&phase==='racing'&&!audience&&!ended&&!busy&&lane.canPick;
    const name=isShown?lane.name??'—':'';
    const nameWidth=Array.from(name).reduce((width,char)=>width+(/[\u0000-\u00ff]/u.test(char)?0.62:1),0);
    const won=arena&&lane.winner&&isShown;
    const picked=arena&&selectable&&lane.selected;
    const nameMarkup=`<strong title="${esc(isShown?lane.name??'':'')}">${esc(name)}</strong>`;
    const result=won?`<span class="desk-podium"><span class="desk-winner-mark"><span class="desk-podium-crown" aria-hidden="true"></span><span class="desk-podium-word">WINNER</span></span>${nameMarkup}</span>`:nameMarkup;
    const content=`<span class="desk-lane-label">레인 <b class="desk-lane-number">${String(lane.index+1).padStart(2,'0')}</b></span>${result}${picked?'<span class="desk-pick-mark">✓ 선택됨</span>':''}${isShown&&lane.note&&!won?`<small>${esc(lane.note)}</small>`:''}`;
    const appearance=`class="desk-lane${active?' is-revealed':''}${isShown?'':' is-pending'}${lane.selected?' is-picked':''}${won?' is-winner':''}" style="--lane-color:var(--desk-lane-${lane.index+1});--name-width:${Math.max(3,nameWidth)}"`;
    const context=reviewed?'':lane.teamId?`data-edit-team="${esc(lane.teamId)}" data-edit-member="${esc(lane.memberId??'')}"`:`data-current-lane="${lane.index}"`;
    return selectable?`<button type="button" ${appearance} ${context} data-desk-lane="${lane.index}" aria-pressed="${!!lane.selected}">${content}</button>`:`<div ${appearance} ${context}>${content}</div>`;
   }).join('');
   if(focus!==undefined)laneBoard.querySelector(`[data-desk-lane="${focus}"]`)?.focus({preventScroll:true});
   const sideButton=(action,label,glyph,disabled=false)=>`<button type="button" data-desk="${action}"${disabled?' disabled':''}><b aria-hidden="true">${glyph}</b><span>${label}</span></button>`;
   const previous=node('.desk-side-previous'),following=node('.desk-side-next');
   previous.innerHTML=audience?'':sideButton('previous','이전 경기','‹',!data.previous||reviewing||busy);
   let nextAction='advance',nextLabel='다음 경기',nextDisabled=ended||busy||(!next&&!data.followUp);
   if(reviewed){nextAction='returnRace';nextLabel='현재 경기';nextDisabled=false;}
   else if(phase==='ready'){nextAction='selectNext';nextDisabled=ended||busy||!data.nextHeat;}
   else if(phase==='racing'){nextAction='confirm';nextDisabled=ended||busy||!data.canConfirm;}
   else if(phase==='result'&&data.tie){nextAction='points';nextLabel='진출자 선택';nextDisabled=ended||busy;}
   following.innerHTML=audience?'':sideButton(nextAction,nextLabel,'›',nextDisabled);
   if(arena){
    node('.desk-back').innerHTML=audience?'':button('backRace','← 되돌리기',{disabled:busy});
    if(!audience&&phase==='racing'){
     node('.desk-start').innerHTML=button('confirm',data.final?'결과 확정':'다음 경기 →',{primary:true,disabled:nextDisabled});
    }else if(!audience&&phase==='result'&&(!nextDisabled||data.tie)){
     node('.desk-start').innerHTML=button(nextAction,nextLabel,{primary:true});
    }else if(!audience&&phase==='ready'&&!ended&&!busy&&!complete){
     node('.desk-start').innerHTML=button('start',data.history?'다음 경기 →':'▶ 경기 시작',{primary:true});
    }
   }

   node('.desk-field').classList.toggle('audience-field',audience);
   node('.desk-field').toggleAttribute('data-desk-review',reviewing);
   node('.desk-next-up').hidden=!next||reviewing;
   node('.desk-next-up b').textContent=next?'다음 출전 · '+next.label:'';
   node('.desk-next-up span').textContent=next?.names?.join(' · ')??'';
   node('.desk-race-controls').innerHTML=!audience&&!reviewing&&(phase==='intro'||phase==='round-intro')?button('skip','소개 건너뛰기'):'';
   node('.desk-rest h1').textContent=round+'라운드 시작까지';node('.desk-rest button').disabled=ended||busy;
   if(data.clock){const timer=node('.desk-rest output');const value=data.clock();if(timer.textContent!==value)timer.textContent=value;}
   node('.desk-recover p').textContent=round+'라운드 · '+(data.format??'토너먼트');
   const recovery=data.recovery??[];
   const routine=new Set(['undo','roster']);
   const recoveryButtons=items=>items.map(x=>button(x.action,x.label,{disabled:x.disabled||busy||ended})).join('');
   node('.desk-recover-actions').innerHTML=recoveryButtons(recovery.filter(x=>routine.has(x.action)))+(data.canDefer&&phase==='racing'?button('defer','이 조는 나중에'):'');
   node('.desk-advanced-actions').innerHTML=recoveryButtons(recovery.filter(x=>!routine.has(x.action)));
   const operatorTools=button('recover','경기 수정',{disabled:ended})+button('tools','설정')+
    (points&&phase==='racing'&&!reviewing&&lanes.some(lane=>lane.selected)?button('clearPicks','순위 다시 선택'):'')+
    '<a class="desk-return" href="'+esc(data.manageUrl??'index.html')+'">대회 관리</a>';
   const header=audience?button('fullscreen','전체 화면')+button('audio','소리 켜기'):
    screen==='bracket'?button('closeBracket','닫기 ×'):
    screen==='race'||screen==='rest'?(busy?'':button('bracket','대진표')+operatorTools+button('fullscreen','전체 화면')):
    button('home','현재 경기로');
   const headerActions=node('.desk-header-actions');
   if(headerActions.dataset.markup!==header){
    headerActions.innerHTML=header;
    headerActions.dataset.markup=header;
   }
   const toggle=node('.desk-presentation-toggle');
   const enabled=data.presentationsEnabled!==false;
   const toggleMarkup=!audience&&!busy&&(screen==='race'||screen==='rest')
    ?button('togglePresentation',enabled?'애니메이션 끄기':'애니메이션 켜기'):'';
   if(toggle.dataset.markup!==toggleMarkup){
    const focused=toggle.contains(document.activeElement);
    toggle.innerHTML=toggleMarkup;
    toggle.dataset.markup=toggleMarkup;
    if(focused)toggle.querySelector('button')?.focus({preventScroll:true});
   }
   if(screen==='tools'&&data.settings){for(const input of root.querySelectorAll('.desk-settings input')){if(input===document.activeElement)continue;if(input.type==='checkbox')input.checked=data.settings[input.name];else input.value=data.settings[input.name];}node('[data-desk=restartTimer]').hidden=!waiting||ended;}
  }
  root.addEventListener('click',event=>{
   if(!snapshot)return;
   if(audience){const action=event.target.closest('[data-desk]')?.dataset.desk;if(action==='fullscreen'||action==='audio')actions[action]?.();return;}
   const lane=event.target.closest('[data-desk-lane]');if(lane){actions.pick(Number(lane.dataset.deskLane));return;}
   const round=event.target.closest('[data-round]');if(round){bracketRound=Number(round.dataset.round);render(snapshot);actions.layout?.();return;}
   const control=event.target.closest('[data-desk]');if(!control)return;
   const action=control.dataset.desk;
   if(['home','bracket','recover','tools','points','roster'].includes(action)){open(action);if(action==='roster')actions.roster?.();return;}
   if(action==='previous'||action==='returnRace'){
    reviewing=action==='previous';
    render(snapshot);
    node(`[data-desk=${reviewing?'returnRace':'previous'}]`)?.focus();
    return;
   }
   if(action==='backRace'){handleBack();return;}
   if(action==='selectNext'){if(snapshot.nextHeat)actions.selectHeat?.(snapshot.nextHeat.index);return;}
   if(action==='closeBracket'){open(previousView);node('[data-desk=bracket]')?.focus();return;}
   if(action==='defer'){open('race');actions.defer?.();return;}
   if(action==='start'||action==='advance'){view='race';actions[action]?.();render(snapshot);return;}
   actions[action]?.();
  });
  document.addEventListener('keydown',event=>{
   if(event.key==='Escape'&&view==='bracket'&&!document.querySelector('dialog[open],.race-context-menu:not([hidden])')){
    event.preventDefault();
    open(previousView);
    node('[data-desk=bracket]')?.focus();
   }
  });
  // Keep one same-page history entry available for each Back action.
  const operatorHistoryKey='arcadeOperator';
  if(!audience){
   history.replaceState({...history.state,[operatorHistoryKey]:false},'',location.href);
   const armBack=()=>history.pushState({...history.state,[operatorHistoryKey]:true},'',location.href);
   armBack();
   window.addEventListener('popstate',()=>{armBack();handleBack();});
  }
  function handleBack(){
    if(secondaryViews.includes(view)){open(view==='bracket'?previousView:'race');return;}
    if(reviewing){reviewing=false;if(snapshot)render(snapshot);return;}
    if(!snapshot||snapshot.busy)return;
    if(!snapshot.history||snapshot.ended){
     if(confirm('홈 화면으로 이동할까요?'))location.assign('index.html');
     return;
    }
    actions.cancelCurrent?.();
  }
  node('.desk-settings').addEventListener('change',event=>{const input=event.target;if(input.matches('input')&&input.validity.valid)actions.setting?.(input.name,input.type==='checkbox'?input.checked:Number(input.value));});
  setInterval(()=>{if(snapshot?.waiting&&snapshot.clock){const out=node('.desk-rest output');const value=snapshot.clock();if(out.textContent!==value)out.textContent=value;}},250);
  return {render,open,isBracket:()=>view==='bracket',bracketRound:()=>view==='bracket'?(bracketRound??snapshot?.round):null,reveal(lane){revealed=lane;if(snapshot)render(snapshot);},race(){view='race';reviewing=false;bracketRound=null;revealed=-1;},finish(){view='race';},isRace:()=>view==='race',isReviewing:()=>reviewing};
 }};
})();
