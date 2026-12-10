(() => {
 'use strict';
 const M=RaceModel,$=s=>document.querySelector(s),short=name=>M.shortName(state?.aliases?.[name]??name),esc=TournamentStore.escapeHTML;
 const requestedEvent=new URLSearchParams(location.search).get('event');let activeEvent=null;
 try{activeEvent=requestedEvent?TournamentStore.getEvent(requestedEvent):null;if(activeEvent?.teamSettings){const url=new URL('team-live.html',location.href);url.search=location.search;location.replace(url.href);return;}if(requestedEvent&&(!activeEvent?.rounds||!(activeEvent.plan?M.planValid(activeEvent.plan)&&activeEvent.rounds.length===activeEvent.plan.length:M.validBracket(activeEvent.rounds))))throw Error('LOCAL_EVENT_NOT_FOUND');}catch(error){const box=document.createElement('div');box.style.cssText='padding:60px;color:white;font:18px sans-serif';const message=document.createElement('p');message.textContent='이 브라우저에 대진표가 없습니다. 메인에서 대회를 선택하고 대진표를 생성해주세요.';const link=document.createElement('a');link.href='index.html';link.textContent='메인으로 돌아가기';link.style.color='#00e5ca';box.append(message,link);document.body.replaceChildren(box);return;}
 const testMode=new URLSearchParams(location.search).get('test')==='25';
 if(testMode){const players=Array.from({length:25},(_,i)=>({id:'test-player-'+i,name:'테스트'+String(i+1).padStart(2,'0')}));activeEvent={id:'sandbox-25',bracketId:'sandbox-25-v1',title:'운영 테스트 · 실제 기록과 분리',raceClass:'TEST / 25 RACERS',players,rounds:TournamentStore.buildRounds(players.map(p=>p.name),()=>.42)};}
 const testFormat=new URLSearchParams(location.search).get('format')??'legacy';
 if(testMode&&testFormat!=='legacy'){activeEvent.id='sandbox-25-'+testFormat;activeEvent.bracketId='sandbox-25-'+testFormat+(testFormat==='points'?'-v2':'-v1');activeEvent.plan=testFormat==='mixed'?[{type:'knockout',advance:9},{type:'points',advance:3},{type:'knockout',advance:1}]:[{type:'points',advance:1},{type:'points',advance:1},{type:'points',advance:1}];activeEvent.rounds=TournamentStore.buildRounds(activeEvent.players.map(p=>p.name),()=>.42,activeEvent.plan.length);}
 const key=activeEvent?TournamentStore.raceKey(activeEvent):'arcade-gang-live-v2';
 const preview=window.ArcadePreview??null;const audience=!!preview||new URLSearchParams(location.search).has('display');
 let audienceWindow=null;const senderId=Date.now().toString(36)+Math.random().toString(36).slice(2);let lastMessage=null;const seenMessages=new Set();let selectedLane=null;let queuedMatch=null;let autoAdvance=true;
 let state=M.initial(activeEvent),phase='ready',timeline=null,busy=false,channel=null,noticeTimer,operations=null,retired=false,desk=null;
 const liveMusic=preview?null:window.ArcadeLiveMusic?.create({storageKey:key+'-music-settings-v1',role:audience?'audience':'operator',ownerId:senderId,getAudience:()=>audienceWindow,notify:message=>{notify(message);if(audience)$('#audience-audio').classList.add('needs-attention');}});
 const previewMusic=preview?window.ArcadePreviewAudio?.create({notify:message=>notify(message)}):null;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(audience)document.body.classList.add('audience','clean');
 if(preview){state=structuredClone(preview.state);document.body.classList.add('design-preview','screen-started');}else try{const stored=window.ArcadePointsPolicy?ArcadePointsPolicy.prepare(JSON.parse(localStorage.getItem(key))):JSON.parse(localStorage.getItem(key));if(M.valid(stored)&&(!activeEvent||stored.eventId===activeEvent.id&&stored.bracketId===activeEvent.bracketId)){state=stored;state.startedRounds=M.startedRoundsOf(state).slice();}}catch(error){const warning=document.createElement('p');warning.className='stored-race-error';warning.textContent=error.message;document.body.prepend(warning);if(error.message.includes('이전 방식')){document.querySelector('.broadcast').hidden=true;return;}$('#sync-note').textContent='저장된 상태를 확인해주세요.';}
 if(activeEvent?.endedAt)state.ended??={at:activeEvent.endedAt,reason:'operator'};
 if(activeEvent?.endedAt)state.ended??={at:activeEvent.endedAt,reason:'operator'};
 if(activeEvent?.endedAt)state.ended??={at:activeEvent.endedAt};
 if(testMode&&state.testPlayers)activeEvent.players=structuredClone(state.testPlayers);
 if(!preview)try{channel=new BroadcastChannel(key);channel.onmessage=e=>receive(e.data);}catch{$('#sync-note').textContent='이 환경에서는 별도 창 연동을 사용할 수 없습니다';}
 // Local sample data only; no production service or external database is contacted.
 function notify(message){$('#notice').textContent=message;$('#notice').classList.add('show');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('#notice').classList.remove('show'),2300);}
 function persist(event='state',lane=null){if(preview||retired)return;if(!['music-settings','music-test'].includes(event))state.savedPhase=phase;if(testMode)state.testPlayers=activeEvent.players;try{localStorage.setItem(key,JSON.stringify(state));}catch{$('#sync-note').textContent='저장 불가 · 현재 창에서만 진행';}const message={state,event,lane,phase,...liveMusic?.packet(),at:Date.now(),id:senderId+'-'+Math.random().toString(36).slice(2)};channel?.postMessage(message);audienceWindow?.postMessage({arcadeGang:message},location.protocol==='file:'?'*':location.origin);}
 function receive(msg){if(preview)return;if(!msg||(msg.id&&seenMessages.has(msg.id))||!M.valid(msg.state)||(activeEvent&&(msg.state.eventId!==activeEvent.id||msg.state.bracketId!==activeEvent.bracketId)))return;lastMessage=msg.id;if(msg.id){seenMessages.add(msg.id);if(seenMessages.size>100)seenMessages.delete(seenMessages.values().next().value);}liveMusic?.receive(msg);renderMusicControls();if(msg.event==='music-settings')return;if(msg.event==='music-test'){if(Date.now()-msg.at<1500)liveMusic?.play('heat');return;}stop();selectedLane=null;state=structuredClone(msg.state);state.startedRounds=M.startedRoundsOf(state).slice();if(testMode&&state.testPlayers)activeEvent.players=structuredClone(state.testPlayers);phase=scenePhase();if(msg.phase==='racing'&&M.isRoundStarted(state))phase='racing';render();if(Date.now()-msg.at<1500){if(msg.event==='skip'){phase='racing';render();}if(msg.event==='round-intro')animateRoundOpening();if(msg.event==='intro')animateIntro();if(msg.event==='dnf')animateAllDnf();if(msg.event==='winner'&&Number.isInteger(msg.lane)&&state.winners[state.index]===msg.lane)animateWinner(msg.lane);}}
 window.addEventListener('message',e=>{if(audience&&e.source===window.opener&&((location.protocol==='file:'&&e.origin==='null')||e.origin===location.origin)&&e.data?.arcadeGang)receive(e.data.arcadeGang);if(!audience&&e.source===audienceWindow&&e.data?.arcadeGangReady){persist();renderMusicControls();}});
 window.addEventListener('storage',e=>{if(e.key===TournamentStore.KEY&&activeEvent&&!testMode){const item=TournamentStore.getEvent(activeEvent.id);if(!item){stop();state.ended={at:Date.now(),reason:'test-cleanup'};retired=true;render();notify('이 대회의 기록이 삭제되어 진행을 종료했습니다.');return;}if(item?.endedAt&&!state.ended){stop();state.ended={at:item.endedAt};phase='ended';render();if(!audience)persist('ended');}return;}if(e.key!==key||channel)return;try{receive({state:JSON.parse(e.newValue),at:0});}catch{}});
 // Background windows can suspend animation frames. Keep the race transition
 // on a wall clock as well; capture pauses both clocks and nested captures share it.
 let animationClock=null;
 function presentationTimeline(options){
  let done=false;const completed=options.onComplete;
  const clock={handle:null,left:null,at:0,paused:false,
   cancel(){done=true;clearTimeout(this.handle);},
   pause(){this.paused=true;clearTimeout(this.handle);this.left=this.left===null?flow.totalDuration?.()*1000+80:Math.max(0,this.left-(Date.now()-this.at));},
   resume(){this.paused=false;clearTimeout(this.handle);if(done||!Number.isFinite(this.left))return;this.at=Date.now();this.handle=setTimeout(finish,this.left);}
  };
  function finish(){if(done)return;done=true;clearTimeout(clock.handle);if(animationClock===clock)animationClock=null;flow.kill();completed?.();}
  const flow=gsap.timeline({...options,onComplete:finish});animationClock=clock;
  clock.handle=setTimeout(()=>{if(done||clock.paused)return;clock.left=flow.totalDuration?.()*1000+80;clock.resume();},0);
  return flow;
 }
 function stop(){animationClock?.cancel();animationClock=null;previewMusic?.stop();liveMusic?.stop();timeline?.kill();timeline=null;gsap.killTweensOf('.confetti i');gsap.set('.overlay',{autoAlpha:0});gsap.set('.intro-copy,.intro-index,.intro-slash,.winner-copy,.winner-stripe,.opening-content,.opening-counter,.opening-bars i',{clearProps:'transform,opacity,visibility'});busy=false;}
 const introTiming=window.ArcadeIntroTiming;
 function playCue(cue){return (previewMusic??liveMusic)?.play(cue);}
 function playIntroVoice(line){return (previewMusic??liveMusic)?.playVoice(line);}
 function stopCue(){(previewMusic??liveMusic)?.stop();}
 function renderMusicControls(){if(!liveMusic)return;const prefs=liveMusic.settings;$('#music-enabled').checked=prefs.enabled;$('#music-muted').checked=prefs.muted;$('#music-volume').value=String(Math.round(prefs.volume*100));$('#music-volume-value').textContent=Math.round(prefs.volume*100)+'%';$('#music-output').textContent=audience?'관중 화면에서 음악 재생':audienceWindow&&audienceWindow.closed!==true?'관중용 창에서만 재생':'운영 화면에서 음악 재생';}
 function changeMusic(patch){if(audience||preview||retired||state.ended)return;liveMusic?.update(patch);renderMusicControls();persist('music-settings');}
 $('#music-enabled').onchange=e=>changeMusic({enabled:e.target.checked});$('#music-muted').onchange=e=>changeMusic({muted:e.target.checked});$('#music-volume').oninput=e=>changeMusic({volume:Number(e.target.value)/100});
 $('#music-test').onclick=()=>{if(audience||preview)return;liveMusic?.unlock().catch(error=>notify(error.message));persist('music-test');playCue('heat');};
 $('#audience-audio').onclick=async()=>{try{await liveMusic?.unlock();$('#audience-audio').textContent='소리 준비됨 ♪';$('#audience-audio').classList.remove('needs-attention');notify('음악 재생이 준비됐습니다.');}catch(error){notify(error.message);}};
 document.addEventListener('pointerdown',()=>{if(!preview)liveMusic?.unlock().catch(()=>{});},{once:true});


 let breakMinutes=5;try{const n=Number(localStorage.getItem('arcade-rest-minutes-v1'));if(localStorage.getItem('arcade-rest-minutes-v1')!==null&&Number.isInteger(n)&&n>=0&&n<=120)breakMinutes=n;}catch{}
 $('#break-minutes').value=String(breakMinutes);let restAudio=null,restAlerted=null;
 function unlockRestAudio(){if(audience)return;try{restAudio??=new(window.AudioContext||window.webkitAudioContext)();restAudio.resume().catch(()=>{});}catch{}}
 document.addEventListener('pointerdown',unlockRestAudio,{once:true});
 function ringRest(){if(audience||!$('#break-alert').checked)return;try{unlockRestAudio();if(!restAudio)return;for(let i=0;i<3;i++){const o=restAudio.createOscillator(),g=restAudio.createGain(),t=restAudio.currentTime+i*.35;o.frequency.value=i===2?1046:784;g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.001,t+.25);o.connect(g);g.connect(restAudio.destination);o.start(t);o.stop(t+.26);}}catch{}}
 const restVoice=window.ArcadeRestVoice?.create({output:()=>!preview&&(!liveMusic||liveMusic.isOutput()),enabled:()=>!!$('#break-alert').checked,notify});
 function updateRestTimer(waiting,round){
  const out=$('#break-clock'),note=$('#break-note');$('#restart-break').disabled=audience||!waiting||round===1;
  if(!waiting||round===1||state.ended){restVoice?.cancel();out.hidden=true;note.textContent='대진표 확인 후 시작 버튼을 눌러주세요.';return;}
  out.hidden=false;state.restBreaks??={};if(!state.restBreaks[round]&&!audience){state.restBreaks[round]={endsAt:Date.now()+breakMinutes*60000,durationMs:breakMinutes*60000};persist('rest');}
  const timer=state.restBreaks[round];if(!timer){out.textContent='—';note.textContent='휴식 시간 동기화 중';return;}const left=Math.max(0,Math.ceil((timer.endsAt-Date.now())/1000));out.textContent=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0');out.classList.toggle('finished',left===0);$('#round-break').classList.toggle('break-finished',left===0);$('#break-progress-fill').style.transform='scaleX('+Math.max(0,Math.min(1,(timer.endsAt-Date.now())/Math.max(1,timer.durationMs??breakMinutes*60000)))+')';$('#break-prep').textContent=left?'차량 점검 · 배터리 확인 · 출전 준비':'휴식 종료 · 다음 출전 선수는 트랙으로';note.textContent=left?'휴식 중 · 종료 후 운영자가 시작합니다.':'휴식 종료 · 출전 준비해주세요. 시작 버튼을 눌러 진행합니다.';
  const id=round+':'+timer.endsAt;restVoice?.tick(id,left);if(left===0&&restAlerted!==id){restAlerted=id;if(!audience){notify('휴식 시간이 끝났습니다. 다음 라운드를 시작해주세요.');if(!window.speechSynthesis)ringRest();}}
 }
 $('#break-minutes').onchange=()=>{const n=Number($('#break-minutes').value);if(!Number.isInteger(n)||n<0||n>120){$('#break-minutes').value=String(breakMinutes);return;}breakMinutes=n;try{localStorage.setItem('arcade-rest-minutes-v1',String(n));}catch{}notify('휴식 '+n+'분 설정 · 다음 휴식부터 적용, 현재 휴식은 다시 시작 버튼으로 적용');unlockRestAudio();};
 $('#restart-break').onclick=()=>{if(audience||M.isRoundStarted(state))return;const round=M.getSchedule(state)[state.index].round;if(round===1)return;state.restBreaks??={};state.restBreaks[round]={endsAt:Date.now()+breakMinutes*60000,durationMs:breakMinutes*60000};persist('rest');render();};
 let restTicker=setInterval(()=>{const m=M.getSchedule(state)[state.index];updateRestTimer(!M.isRoundStarted(state),m.round);},250);window.addEventListener('pagehide',()=>clearInterval(restTicker));
 function allSourceLabel(schedule,index){return schedule[index].heat+'조 승자';}
 function stageName(schedule,match){
  if(match.type==='points'||match.wave===1)return '';
  const waves=[...new Set(schedule.filter(m=>m.round===match.round&&!m.cancelled).map(m=>m.wave))];
  const remaining=waves.length-1-waves.indexOf(match.wave);
  return remaining===0?'결승':remaining===1?'준결승':remaining===2?'준준결승':match.wave+'차 경기';
 }
 function renderTree(){
  const schedule=M.getSchedule(state),current=schedule[state.index],round=desk?.bracketRound()??current.round;
  const roundEntries=schedule.filter(m=>!m.cancelled&&m.round===round);
  const roundWaves=[...new Set(roundEntries.map(m=>m.wave))];
  const visibleWaves=roundWaves;
  const entries=roundEntries.filter(m=>visibleWaves.includes(m.wave)&&(desk||state.overview||m.wave>=current.wave));
  const waves=[...new Set(entries.map(m=>m.wave))];
  const tree=$('#tournament-tree');tree.style.setProperty('--tree-cols',waves.length);
  const qualified=[];for(let r=1;r<M.roundCount(state);r++){const group=schedule.map((m,i)=>({m,i})).filter(x=>x.m.round===r);const last=group.at(-1);qualified.push(last&&state.winners[last.i]!==undefined?last.m.lanes[state.winners[last.i]]:null);}
  $('#round-qualifiers').innerHTML=qualified.map((name,i)=>`<div class="qualifier ${name?'confirmed':''}"><span class="qualifier-round">${i+1}R</span><div><small>${name?'진출 확정':'경기 진행 중 · 대기'}</small><strong title="${esc(name??'')}">${name?esc(short(name)):'진출자 미정'}</strong></div><b>${name?'✓':'—'}</b></div>`).join('');
  if(M.isAdvanced(state)){const points=state.plan.some(p=>p.type==='points'),rows=M.standings(state);document.querySelector('.qualification-heading h2').textContent=points?'포인트 순위':'라운드 진행';document.querySelector('.qualification-heading>span').textContent=points?'POINT STANDINGS':'ROUND PROGRESS';$('#round-qualifiers').innerHTML=points?rows.filter(x=>x.played>0).slice(0,3).map(x=>`<div class="qualifier confirmed"><span class="qualifier-round">${x.rank}위</span><div><small>${x.played}경기 완료</small><strong>${esc(short(x.name))}</strong></div><b>${x.points}점</b></div>`).join(''):'<p>현재 '+current.round+'R · '+current.wave+'차 경기 진행</p>';}
  tree.classList.toggle('points-card-view',entries[0]?.type==='points');
  if(!entries.length){tree.innerHTML='<p class="desk-empty">아직 확정된 대진이 없습니다.</p>';return;}
  if(entries[0]?.type==='points'){
   const totals=new Map(M.standings(state,round).map(p=>[p.name,p.points]));
   const groups=entries.filter(m=>m.wave===(round===current.round?current.wave:entries[0].wave)).map(m=>({heat:m.heat,round:m.round,current:m.index===state.index,done:state.winners[m.index]!==undefined,enabled:!audience&&!busy&&state.winners[m.index]===undefined,attributes:`data-index="${m.index}"`,note:m.index===state.index&&phase==='racing'?'현재 경기 진행 중 · 도착 순서대로 선택':'출전 준비 · 조를 선택하면 선수 소개',players:m.lanes.map((name,l)=>{const rank=state.rankings?.[m.index]?.indexOf(l)??-1;return{name:name?state.aliases?.[name]??name:null,rank:rank>=0?rank+1:null,points:rank>=0?3-rank:0,total:totals.get(name)??0,attributes:`data-lane="${l}"`};})}));
   ArcadePointsCards.render(tree,groups);tree.querySelector('.points-board').classList.toggle('pc-dense',groups.length>6);document.body.classList.toggle('points-many',groups.length>6);return;
  }
  document.body.classList.remove('points-many');
  const scroll=tree.closest('.tree-scroll');
  const oldScroll=scroll?.scrollLeft??0;
  const oldRound=tree.dataset.displayRound;
  const opening=desk?.isBracket()&&(oldRound!==String(round)||tree.dataset.open!=='true');
  tree.dataset.displayRound=String(round);
  tree.dataset.open=desk?.isBracket()?'true':'false';
  tree.innerHTML=`<div class="tree-board"><svg class="tree-lines" aria-hidden="true"></svg>${waves.map(w=>`<div class="tree-column"><div class="tree-column-label">${M.isFinal(state,entries[0])?'최종 결승':w===1?'조별 경기':w===roundWaves.at(-1)?'결승':w===roundWaves.at(-2)?'준결승':'준준결승'}</div>${entries.filter(m=>m.wave===w).map(m=>`<div class="tree-node ${m.index===state.index?'now':''} ${state.winners[m.index]!==undefined?'done':''}" id="tree-node-${m.index}" data-index="${m.index}" role="button" tabindex="${!audience&&M.ready(m)?'0':'-1'}" aria-label="${m.wave}차 ${m.heat}조 ${M.ready(m)?'선수 소개':'출전자 대기'}" aria-disabled="${audience||!M.ready(m)}"><div class="tree-node-head"><b>${M.isFinal(state,m)?'결승':m.heat+'조'}</b><span>${m.index===state.index?'현재':state.winners[m.index]!==undefined?'완료':''}</span></div><div class="tree-matchup">${m.lanes.map((name,l)=>`<div class="tree-player ${state.winners[m.index]===l?'advances':''} ${!audience&&phase==='racing'&&m.index===state.index&&name&&state.winners[m.index]===undefined?'can-pick':''}" data-lane="${l}" title="${esc(name??m.labels[l]??'빈 레인')}"><i>${l+1}레인</i><span class="${!name&&m.sources[l]!==null?'tree-source':''}">${name?esc(short(name)):m.sources[l]!==null?allSourceLabel(schedule,m.sources[l]):'—'}</span><b>${state.winners[m.index]===l?'✓':''}</b></div>`).join('')}</div></div>`).join('')}</div>`).join('')}</div>`;
  const board=tree.querySelector('.tree-board');
  const maxRows=Math.max(1,...waves.map(w=>entries.filter(m=>m.wave===w).length));
  const fitting=desk?.isBracket();
  const space=innerHeight-tree.getBoundingClientRect().top-window.scrollY-28;
  const available=fitting?Math.max(180,space):Math.max(180,Math.min(innerHeight-tree.getBoundingClientRect().top-100,tree.closest('.tree-scroll')?.clientHeight||Infinity));
  const rowSpace=(available-42)/maxRows-10;
  const rowHeight=fitting?Math.max(48,Math.min(92,rowSpace)):Math.max(28,Math.min(waves.length>1?78:96,rowSpace));
  const pitch=rowHeight+10;
  const scrollWidth=scroll?.clientWidth??tree.clientWidth;
  if(fitting&&waves.length>2)tree.style.width=(scrollWidth+(waves.length-2)*(scrollWidth+28)/2)+'px';
  else tree.style.width='';
  const colWidth=(tree.clientWidth-(waves.length-1)*28)/waves.length;
  const nameSize=fitting?Math.max(14,Math.min(38,rowHeight*.52,(colWidth-50)/12)):Math.max(11,Math.min(waves.length>1?25:34,rowHeight*.36,(colWidth-52)/15));
  tree.style.setProperty('--tree-row-height',rowHeight+'px');
  tree.style.setProperty('--tree-name-size',nameSize+'px');
  tree.style.setProperty('--tree-lane-size',Math.max(9,Math.min(16,nameSize*.55))+'px');
  tree.style.setProperty('--tree-vs-size',Math.max(10,Math.min(18,nameSize*.65))+'px');
  board.style.height=(fitting?maxRows*pitch+42:(maxRows-.5)*pitch+rowHeight+42)+'px';
  board.style.flex='none';
  tree.style.height='auto';
  const positions={};
  waves.forEach(w=>{const list=entries.filter(m=>m.wave===w);list.forEach((m,i)=>{const sourceYs=m.sources.filter(x=>x!==null).map(x=>positions[x]).filter(Number.isFinite);const y=sourceYs.length?sourceYs.reduce((a,b)=>a+b,0)/sourceYs.length:(i+.5)*pitch;positions[m.index]=y;const node=$('#tree-node-'+m.index);node.style.top=(y+36-(fitting?rowHeight/2:0))+'px';});});
  if(fitting&&scroll)scroll.scrollLeft=opening&&round===current.round?Math.max(0,waves.indexOf(current.wave))*(colWidth+28):oldScroll;
  requestAnimationFrame(()=>{const svg=tree.querySelector('svg');if(!svg?.isConnected)return;const base=board.getBoundingClientRect();let paths='';for(const m of entries){const target=$('#tree-node-'+m.index);if(!target)continue;const t=target.getBoundingClientRect();m.sources.forEach((source,lane)=>{if(source===null)return;const sourceNode=$('#tree-node-'+source);if(!sourceNode)return;const from=sourceNode.getBoundingClientRect(),x=from.right-base.left,y=from.top+from.height/2-base.top,tx=t.left-base.left,ty=t.top+t.height/2-base.top;paths+=`<path d="M ${x} ${y} H ${(x+tx)/2} V ${ty} H ${tx}" class="${state.winners[source]!==undefined?'connected':''}"/>`;});}svg.innerHTML=paths;});
 }
 function scenePhase(){const m=M.getSchedule(state)[state.index];return !M.isRoundStarted(state)?'intermission':state.winners[state.index]!==undefined?(M.champion(state)?'champion':'result'):(state.savedPhase==='racing'||state.savedPhase!=='ready'&&(state.openedRounds??[]).includes(m.round))?'racing':'ready';}
 function renderScenes(){
  const all=M.getSchedule(state),m=all[state.index],wave=all.filter(x=>x.round===m.round&&x.wave===m.wave),waiting=!M.isRoundStarted(state),final=M.isFinal(state,m),champion=!!M.champion(state);
  document.body.classList.toggle('points-mode',m.type==='points');document.body.classList.toggle('round-pause',waiting);document.body.classList.toggle('full-overview',!!state.overview);document.body.classList.toggle('compact-field',m.type!=='points'&&!state.overview&&!final&&wave.length>1&&wave.length<=3);document.body.classList.toggle('focus-field',m.type!=='points'&&!state.overview&&!final&&wave.length===1);document.body.classList.toggle('grand-final',final);document.body.classList.toggle('has-champion',champion&&phase!=='winner');
  updateRestTimer(waiting,m.round);$('#break-round-label').textContent=(m.round-1)+'R COMPLETE';$('#break-next').textContent=final?'UP NEXT / 최종 결승 · 세 명의 마지막 대결':`UP NEXT / ROUND 0${m.round} · 다음 라운드 준비`;
  const finalists=[];for(let r=1;r<M.roundCount(state);r++){const last=all.map((match,index)=>({match,index})).filter(x=>x.match.round===r).at(-1);if(last&&state.winners[last.index]!==undefined)finalists.push({round:r,name:last.match.lanes[state.winners[last.index]]});}
  if(M.isAdvanced(state)){finalists.length=0;const names=[...new Set(all.filter(x=>x.round===m.round&&x.wave===1).flatMap(x=>x.lanes.filter(Boolean)))];names.slice(0,6).forEach(name=>finalists.push({round:m.round,name}));}$('#break-finalists').innerHTML=finalists.length?finalists.map(x=>`<div><small>${x.round}R QUALIFIED</small><strong title="${esc(x.name)}">${esc(short(x.name))}</strong><b>✓</b></div>`).join(''):'<p>다음 라운드 출전 준비 중</p>';
  $('#round-break').hidden=!waiting;$('#break-title').textContent=final?'결승을 향한 마지막 휴식':`${m.round-1}R 종료 · ${m.round}R 준비`;$('#start-round').textContent=final?'최종 결승 시작 ▶':`${m.round}R 시작 ▶`;$('#start-round').disabled=audience||busy;$('#show-full-tree').hidden=final;
  $('#showdown-eyebrow').textContent=final?'THREE FINALISTS. ONE CROWN.':`${m.round}R / FINAL QUALIFIER`;$('#showdown-title').textContent=final?'GRAND FINAL':'결승 진출 결정전';$('#showdown-subtitle').textContent=final?'모든 질주의 끝, 단 한 명의 챔피언.':'결승행 티켓은 단 한 장.';$('#showdown-foot').textContent=waiting?'휴식 중 · 운영자의 시작을 기다려주세요.':phase==='racing'?'승자를 선택하세요. 마지막 한 번의 질주.':'선수 소개가 끝나면 경기가 시작됩니다.';
  $('#showdown-lineup').innerHTML=m.lanes.map((name,i)=>`<article class="showdown-racer ${!name?'vacant':''}" data-current-lane="${i}" role="button" tabindex="${!audience&&phase==='racing'&&name?0:-1}" aria-label="${esc(name??'빈 레인')} 승자로 선택"><span class="showdown-seed">${final?(M.isAdvanced(state)?'FINALIST / LANE '+(i+1):(i+1)+'R 진출자'):'LANE 0'+(i+1)}</span><div class="showdown-number">0${i+1}</div><h3 title="${esc(name??'')}">${name?esc(short(name)):'빈 레인'}</h3><small>${final?'FINALIST':'ARCADE GANG RACER'}</small></article>`).join('');
  if(M.isAdvanced(state)&&state.plan[m.round-1]?.type==='points'){document.querySelector('.break-qualified>span').textContent='POINT STANDINGS / 누적 점수';$('#break-finalists').innerHTML=M.standings(state).slice(0,3).map(x=>`<div><small>${x.rank}위 · ${x.points}점</small><strong>${esc(short(x.name))}</strong></div>`).join('');}if(m.type==='points'){$('#showdown-title').textContent='포인트전';$('#showdown-subtitle').textContent='1위부터 도착 순서대로 결과를 기록합니다.';}$('#champion-name').textContent=champion?short(M.champion(state)):'—';$('#replay-celebration').disabled=audience||busy||!champion;
 }
 $('#start-round').onclick=()=>{if(state.ended||audience||busy||!M.startRound(state))return;startMatch(state.index);};$('#show-full-tree').onclick=()=>{if(audience||busy)return;state.overview=!state.overview;render();persist('view');};$('#replay-celebration').onclick=()=>{if(audience||busy||M.awardType(state)!=='champion'||state.winners[state.index]===undefined)return;persist('winner',state.winners[state.index]);animateWinner(state.winners[state.index]);};

 function render(){document.body.classList.toggle('test-purged',state.ended?.reason==='test-cleanup');operations?.render();document.body.classList.toggle('event-ended',!!state.ended);document.body.classList.toggle('presentation-lock',['round-intro','intro'].includes(phase));const schedule=M.getSchedule(state),m=schedule[state.index],nextId=queuedMatch??M.nextIndex(state),following=nextId===state.index?schedule.map((m,i)=>({m,i})).find(x=>x.i!==state.index&&x.m.round===m.round&&x.m.wave===m.wave&&state.winners[x.i]===undefined&&M.ready(x.m))?.i??schedule.findIndex((x,i)=>i!==state.index&&state.winners[i]===undefined):nextId,next=schedule[following],win=state.winners[state.index];$('#round').textContent=M.isFinal(state,m)?'GRAND FINAL':`ROUND 0${m.round}`;$('#heat').textContent=M.isFinal(state,m)?m.lanes.filter(Boolean).length+'인 결승':`${m.wave}차 · ${m.heat}조`;$('#count-label').textContent=M.isFinal(state,m)?'/ GRAND FINAL':`/ ${m.wave}차 경기`; $('#counter').textContent=String(state.index+1).padStart(2,'0');$('#phase').textContent=win!==undefined?'RESULT CONFIRMED':phase==='racing'?'RACE IN PROGRESS':'READY TO RACE';$('#status').textContent=win===-1?'이탈 결과 확정':win!==undefined?'OWN THE TRACK.':phase==='racing'?'현재 경기 진행 중':'TOURNAMENT TREE';$('#result').textContent=win===-1?'전원 이탈 · 모두 0점':win!==undefined?`WINNER · ${m.lanes[win]} / ${win+1}레인`:'출전 선수 확인 · 경기 결과는 운영자가 확정합니다.';
 renderScenes();renderDesk();$('#current-heat-label').textContent=M.isFinal(state,m)?'결승 :':m.heat+'조 :';renderTree();$('#lineup').innerHTML=m.lanes.map((name,i)=>`<article data-current-lane="${i}" role="button" tabindex="${!audience&&phase==='racing'&&name&&win===undefined?0:-1}" aria-label="${esc(name??'빈 레인')} 승자로 선택" class="racer ${!name?'vacant':''} ${win!==undefined?(win===i?'selected':'out'):''}"><div class="lane-head"><span>LANE</span><b>0${i+1}</b></div><h2 title="${esc(name??'빈 레인')}">${name?esc(short(name)):'빈 레인'}</h2><small>${!name?'NO RACER':win===i?'WINNER / 경기 승자':'ARCADE GANG RACER'}</small></article>`).join('');
 $('#next-label').textContent=next?(M.isFinal(state,next)?'GRAND FINAL':`${next.round}R / ${next.wave}차 ${next.heat}조`):M.isFinal(state,m)&&win!==undefined?'ALL HEATS COMPLETE':'다음 경기 준비';$('#next-list').innerHTML=next?next.lanes.map((name,i)=>`<div class="next-player"><span>0${i+1}</span><div><strong title="${esc(name??next.labels[i]??'빈 레인')}">${name?esc(short(name)):next.labels[i]??'빈 레인'}</strong><small>LANE ${i+1} / ${name?'STAND BY':next.sources[i]!==null?'승자 결정 대기':'NO RACER'}</small></div></div>`).join(''):`<div class="next-player"><div><strong>${M.isFinal(state,m)?'최종 결승':m.round+'R 진출 결정전'}</strong><small>${win!==undefined&&M.isFinal(state,m)?'THANK YOU FOR RACING.':'현재 경기 후 다음 출전자 안내'}</small></div></div>`;
 $('#control-match').textContent=`${M.isFinal(state,m)?'최종 결승':m.round+'R · '+m.wave+'차 · '+m.heat+'조'} / ${m.lanes.filter(Boolean).join(' · ')}`;const lastIndex=M.historyOf(state).at(-1);$('#last-winner').textContent=lastIndex!==undefined?(state.winners[lastIndex]===-1?'전원 이탈':short(M.getSchedule(state)[lastIndex].lanes[state.winners[lastIndex]])):'—';$('#winner-buttons').innerHTML=m.lanes.map((name,i)=>name?`<button data-win="${i}"><span>${i+1}레인</span><strong title="${name}">${esc(short(name))}</strong><small>승자로 선택</small></button>`:'').join('');$('#winner-buttons').querySelectorAll('button').forEach(b=>{b.disabled=busy||phase!=='racing'||win!==undefined;b.classList.toggle('picked',selectedLane===Number(b.dataset.win));b.onclick=()=>confirmWinner(Number(b.dataset.win));});$('#confirm-winner').disabled=busy||phase!=='racing'||win!==undefined||selectedLane===null;$('#confirm-winner').textContent=selectedLane===null?'② 승자를 먼저 선택하세요':`${m.lanes[selectedLane]} 승자 확정 ✓`;$('#skip-intro').hidden=!['intro','round-intro'].includes(phase);$('#replay-opening').disabled=busy||!M.isRoundStarted(state)||win!==undefined;$('#intro').textContent=phase==='racing'?'① 선수 소개 다시 보기':'① 선수 소개 재생';$('#intro').disabled=busy||win!==undefined||!M.isRoundStarted(state);$('#show-full-tree').disabled=busy;$('#show-full-tree').textContent=state.overview?'진행 화면으로':'전체 트리 보기';$('#next').disabled=busy||win===undefined||!next;$('#next').textContent=win===undefined?'③ 결과 확정 후 다음 경기':next?'③ 다음 경기 →':'전체 경기 종료';$('#undo').disabled=!Object.keys(state.winners).length;$('#undo-main').disabled=$('#undo').disabled;$('#reset').hidden=!!activeEvent&&!testMode;$('#reset').disabled=phase==='winner'||!!state.ended;$('#control-hint').textContent=!M.isRoundStarted(state)?'라운드 휴식 중 · 라운드 시작 버튼을 눌러 재개하세요':phase==='champion'?'최종 우승 확정 · 우승 연출 다시 보기 가능':phase==='round-intro'?'라운드 오프닝 → 선수 소개 자동 재생':phase==='intro'?'선수 소개 중':phase==='winner'?'승자 발표 중 · 잠시 후 다음 조를 자동 소개합니다':win!==undefined?'경기 결과 확정':phase==='racing'?'경기 종료 후 트리의 승자 이름을 누르세요':'트리에서 경기할 조를 누르면 시작합니다';$('#ticker').textContent=win===-1?'전원 이탈 · 모두 0점 / 다음 경기를 준비해주세요.':win!==undefined?`${m.lanes[win]} WINS.  /  ${M.isFinal(state,m)?'모든 경기가 끝났습니다.':'다음 경기를 준비해주세요.'}`:`ROUND ${m.round} · ${m.heat}조  /  ${m.lanes.filter(Boolean).join('  VS  ')}  /  WELCOME TO THE GANG.`;
 }
 function beginPresentation(forceOpening=false){
  const schedule=M.getSchedule(state),match=schedule[state.index],round=match.round;
  const last=schedule[M.historyOf(state).at(-1)],stage=stageName(schedule,match);
  const stageOpening=!forceOpening&&!!stage&&last?.round===round&&last.wave!==match.wave&&!schedule.some(m=>m.round===round&&m.wave===match.wave&&state.winners[m.index]!==undefined);
  const opening=forceOpening||!(state.openedRounds??[]).includes(round);
  if(opening)state.openedRounds=[...new Set([...(state.openedRounds??[]),round])];
  if(desk&&state.presentationsEnabled===false){
   stop();
   desk.race();
   phase='racing';
   render();
   persist('skip');
   return;
  }
  if(opening||stageOpening){persist('round-intro');animateRoundOpening(stageOpening?stage:'');}
  else{persist('intro');animateIntro();}
 }
 function animateRoundOpening(stage=''){
  if(!M.isRoundStarted(state))return;stop();desk?.race();busy=true;phase='round-intro';const m=M.getSchedule(state)[state.index],final=M.isFinal(state,m);
  if(audience&&!stage){const all=M.getSchedule(state),last=all[M.historyOf(state).at(-1)];if(last?.round===m.round&&last.wave!==m.wave)stage=stageName(all,m);}
  $('#round-opening').classList.toggle('opening-stage',!!stage);$('#round-opening').classList.toggle('opening-final',final&&!stage);$('#round-opening').classList.toggle('opening-first',m.round===1);$('#opening-eyebrow').textContent=final?'THE FINAL SHOWDOWN':m.round===1?'ARCADE GANG PRESENTS / ENTER THE GANG.':'THE NEXT CHAPTER BEGINS';$('#opening-title').textContent=final?'GRAND FINAL':`ROUND 0${m.round}`;$('#opening-subtitle').textContent=final?m.lanes.filter(Boolean).length+'명의 진출자. 단 하나의 왕좌.':m.round===1?'첫 번째 질주가 시작된다.':`${m.round}라운드, 다시 트랙 위로.`;$('#opening-meta').textContent=final?m.lanes.filter(Boolean).length+' FINALISTS / ONE CHAMPION':'TOURNAMENT / ONE TICKET TO THE FINAL';$('#opening-counter').textContent=final?'FINAL':`0${m.round}`;if(stage){$('#opening-eyebrow').textContent='ROUND '+String(m.round).padStart(2,'0')+' / '+(stage==='준결승'?'SEMI FINAL':stage==='결승'?'ROUND FINAL':'KNOCKOUT');$('#opening-title').textContent=stage;$('#opening-subtitle').textContent=m.round+'라운드 '+stage+' 시작';$('#opening-meta').textContent='ARCADE GANG / NEXT STAGE';$('#opening-counter').textContent=String(m.round).padStart(2,'0');}render();gsap.set('#round-opening',{autoAlpha:1});playCue(final?'final':'round');
  timeline=presentationTimeline({defaults:{ease:'power3.out'},onComplete(){gsap.set('#round-opening',{autoAlpha:0});busy=false;animateIntro();}})
   .fromTo('.opening-bars i',{xPercent:reduced?0:-140},{xPercent:0,duration:reduced?.1:.65,stagger:reduced?0:.12},0)
   .fromTo('.opening-counter',{autoAlpha:0,x:reduced?0:100,scale:reduced?1:1.18},{autoAlpha:1,x:0,scale:1,duration:reduced?.1:.8},.12)
   .fromTo('.opening-content',{autoAlpha:0,y:reduced?0:45,scale:reduced?1:1.08},{autoAlpha:1,y:0,scale:1,duration:reduced?.12:.65},.25)
   .call(()=>playIntroVoice(final||m.round>9?'final-round':'round-'+m.round),[],introTiming.roundVoice)
   .to('.opening-content',{autoAlpha:0,y:reduced?0:-35,duration:reduced?.12:.35},final?4.6:3.1)
   .to('#round-opening',{autoAlpha:0,duration:reduced?.12:.35},final?5:3.5);
 }
 $('#replay-opening').onclick=()=>{if(audience||busy||!M.isRoundStarted(state)||state.winners[state.index]!==undefined)return;beginPresentation(true);};
 function animateIntro(){if(!M.isRoundStarted(state))return;stop();desk?.race();busy=true;phase='intro';render();const racers=M.getSchedule(state)[state.index].lanes.map((name,lane)=>({name,lane})).filter(p=>p.name);gsap.set('#intro-overlay',{autoAlpha:1});playCue('racer');timeline=presentationTimeline({defaults:{ease:'power3.out'},onComplete(){stopCue();gsap.set('#intro-overlay',{autoAlpha:0});busy=false;phase='racing';render();if(desk&&!audience)persist('state');}});
 racers.forEach((p,i)=>{const t=i*introTiming.card;timeline.call(()=>{desk?.reveal(p.lane);$('#intro-name').textContent=short(p.name);$('#intro-lane').textContent=M.isFinal(state)?`FINALIST 0${p.lane+1} / ${M.isAdvanced(state)?'LANE '+(p.lane+1):(p.lane+1)+'R 진출자'}`:`LANE 0${p.lane+1}`;$('.intro-copy>small').textContent=M.isFinal(state)?'GRAND FINAL / THE LAST RACE':'ARCADE GANG / ENTER THE RACE';$('#intro-index').textContent=`0${p.lane+1}`;$('.intro-slash').style.background=p.lane===1?'var(--purple)':p.lane===2?'#efeff3':'var(--cyan)';},[],t).call(()=>playIntroVoice('lane-'+(p.lane+1)),[],t+introTiming.laneVoice).fromTo('.intro-copy',{x:reduced?0:120,autoAlpha:0,scale:reduced?1:1.12},{x:0,autoAlpha:1,scale:1,duration:reduced?.08:.32},t).fromTo('.intro-slash',{xPercent:-120},{xPercent:0,duration:reduced?.01:.4},t).fromTo('.intro-index',{x:reduced?0:-60,autoAlpha:0},{x:0,autoAlpha:1,duration:reduced?.08:.35},t).to('.intro-copy,.intro-index',{autoAlpha:0,x:reduced?0:-70,duration:reduced?.08:.22},t+introTiming.card-.22);});timeline.to({}, {duration:0}, racers.length*introTiming.card);}
 function finishIntro(){if(desk&&phase==='round-intro'){stop();phase='racing';render();if(!audience)persist('skip');return;}if(phase==='round-intro'){stop();if(!audience)persist('intro');animateIntro();return;}if(phase!=='intro')return;stop();phase='racing';render();if(!audience)persist('skip');}
 function introduce(){if(state.ended)return;if(audience||busy||state.winners[state.index]!==undefined)return;if(!M.isRoundStarted(state)){notify('휴식 후 라운드 시작 버튼을 눌러주세요.');return;}beginPresentation();}
 function cleanupTest(){if(preview||audience||retired||!activeEvent||!TournamentStore.isTest(activeEvent))return;state.ended={at:Date.now(),reason:'test-cleanup'};persist('ended');if(testMode){localStorage.removeItem(key);localStorage.removeItem(key+'-music-settings-v1');}else TournamentStore.purge(activeEvent.id);retired=true;document.body.classList.add('test-purged');render();notify('테스트 대회가 끝나 관련 기록을 삭제했습니다.');}
 function finishAward(award){
  gsap.set('#winner-overlay',{autoAlpha:0});
  busy=false;
  phase=award==='champion'?'champion':'result';
  render();
  if(audience)return;
  if(award==='champion'){cleanupTest();return;}
  if(desk?!M.getSchedule(state).at(-1)?.tie:autoAdvance||award==='qualifier')advance();
 }
 function presentResult(lane){
  if(desk&&state.presentationsEnabled===false){
   finishAward(M.champion(state)?'champion':'heat');
   persist();
   return;
  }
  if(lane===null){persist('dnf');animateAllDnf();}
  else{persist('winner',lane);animateWinner(lane);}
 }
 function animateAllDnf(){stop();busy=true;phase='winner';render();$('#winner-overlay').classList.remove('qualifier-win','champion-win');$('#award-eyebrow').textContent='RACE RESULT';$('#award-label').textContent='0 POINTS';$('#winner-name').textContent='전원 이탈';$('#award-caption').textContent='모든 출전자 0점 · 완주 순위 없음';$('#winner-meta').textContent='POINTS CONFIRMED';$('#confetti').innerHTML='';gsap.set('#winner-overlay',{autoAlpha:1});timeline=presentationTimeline({onComplete:()=>finishAward('heat')}).to('#winner-overlay',{autoAlpha:0,duration:.3},1.8);}
 function animateWinner(lane){stop();busy=true;phase='winner';render();const m=M.getSchedule(state)[state.index],award=M.awardType(state),special=award!=='heat';if(desk&&award==='heat'){playCue(award);timeline=presentationTimeline({onComplete:()=>finishAward(award)}).to({},{duration:reduced?1.35:2.5});return;}$('#winner-overlay').classList.toggle('qualifier-win',award==='qualifier');$('#winner-overlay').classList.toggle('champion-win',award==='champion');$('#award-label').textContent=award==='champion'?'CHAMPION':award==='qualifier'?'FINALIST':'WINNER';$('#award-eyebrow').textContent=award==='champion'?'THE LAST GANG STANDING':award==='qualifier'?'YOUR TICKET TO THE GRAND FINAL':'LEAVE YOUR NAME ON THE TRACK.';$('#award-caption').textContent=award==='champion'?'오갱의 최종 우승자':award==='qualifier'?`${m.round}R · 결승 진출 확정`:'';$('#winner-name').textContent=short(award==='champion'?M.champion(state):m.lanes[lane]);$('#winner-meta').textContent=M.isFinal(state,m)?`GRAND FINAL / LANE 0${lane+1}`:`ROUND 0${m.round} / ${award==='qualifier'?'FINAL QUALIFIER':'HEAT '+String(m.heat).padStart(2,'0')} / LANE 0${lane+1}`;$('#confetti').innerHTML=reduced?'':Array.from({length:award==='champion'?72:award==='qualifier'?44:22},(_,i)=>`<i style="background:${i%2?'var(--cyan)':'var(--purple)'}"></i>`).join('');gsap.set('#winner-overlay',{autoAlpha:1});playCue(award);timeline=presentationTimeline({defaults:{ease:'power3.out'},onComplete:()=>finishAward(award)}).fromTo('.winner-stripe',{xPercent:reduced?0:-110},{xPercent:0,duration:reduced?.1:.5},0).fromTo('.winner-copy',{autoAlpha:0,scale:reduced?1:1.3,y:reduced?0:20},{autoAlpha:1,scale:1,y:0,duration:reduced?.15:special?.85:.55},.15).call(()=>playIntroVoice(award==='champion'?'wow-winner':'you-win'),[],introTiming.winnerVoice).fromTo('.confetti i',{x:0,y:0,autoAlpha:1},{x:i=>Math.cos(i*2.399)*(special?750:500),y:i=>Math.sin(i*2.399)*(special?500:360),rotation:i=>i*37,autoAlpha:0,duration:1.8,stagger:.015},.3).to('#winner-overlay',{autoAlpha:0,duration:reduced?.15:.4},reduced?(award==='champion'?introTiming.reducedChampionFadeAt:2.35):award==='champion'?8:award==='qualifier'?5.8:3.8);}
 function selectWinner(lane){confirmWinner(lane);}
 function confirmWinner(lane){if(audience||busy||state.ended||phase!=='racing')return;if(M.getSchedule(state)[state.index].type==='points'){operations?.pick(lane);return;}if(!M.win(state,lane))return;selectedLane=null;presentResult(lane);}
 function startMatch(index,present=true){if(state.ended)return;if(audience||['round-intro','intro'].includes(phase))return;if(!M.isRoundStarted(state)){notify('라운드 휴식 중입니다. 라운드 시작을 눌러주세요.');return;}const m=M.getSchedule(state)[index];if(state.winners[index]!==undefined){notify('완료된 경기는 되돌리기로 되돌릴 수 있습니다.');return;}if(!M.isRoundStarted(state,m?.round)){notify('이 라운드는 시작 전입니다.');return;}if(!M.ready(m)){notify('앞선 경기의 승자가 결정된 조만 시작할 수 있습니다.');return;}if(!present&&index===state.index&&phase==='racing'){desk?.open('race');return;}if(phase==='winner'){queuedMatch=index;notify(`${m.wave}차 ${m.heat}조를 다음 경기로 예약했습니다.`);return;}stop();queuedMatch=null;if(!M.select(state,index))return;desk?.race();selectedLane=null;phase='ready';render();if(present)beginPresentation();else persist('state');}
 function advance(){if(state.ended||audience||busy||state.winners[state.index]===undefined)return;const next=queuedMatch??M.nextIndex(state);queuedMatch=null;if(next===null){render();persist();return;}if(!M.isRoundStarted(state,M.getSchedule(state)[next].round)){stop();state.index=next;phase='intermission';render();persist('intermission');return;}startMatch(next);}
 // One delegated handler survives tree redraws and keeps audience input read-only.
 function treeAction(e){if(audience||['round-intro','intro'].includes(phase))return;const card=e.target.closest('[data-index]');if(!card)return;if(document.body.classList.contains('desk-editing')){e.target.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:e.clientX,clientY:e.clientY}));return;}const index=Number(card.dataset.index),lane=e.target.closest('[data-lane]');if(desk?.isBracket()&&state.winners[index]!==undefined){correctPastMatch(index);return;}if(!desk?.isBracket()&&index===state.index&&phase==='racing'&&lane){confirmWinner(Number(lane.dataset.lane));return;}startMatch(index,!desk?.isBracket());}
 $('#tournament-tree').onclick=treeAction;$('#tournament-tree').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();treeAction(e);}};$('#lineup').onclick=e=>{const racer=e.target.closest('[data-current-lane]');if(racer)confirmWinner(Number(racer.dataset.currentLane));};$('#lineup').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();const racer=e.target.closest('[data-current-lane]');if(racer)confirmWinner(Number(racer.dataset.currentLane));}};$('#showdown-lineup').onclick=$('#lineup').onclick;$('#showdown-lineup').onkeydown=$('#lineup').onkeydown;$('#auto-advance').onchange=e=>{autoAdvance=e.target.checked;if(autoAdvance&&phase==='result')advance();};
 $('#confirm-winner').onclick=()=>{if(selectedLane!==null)confirmWinner(selectedLane);};$('#undo-main').onclick=()=>$('#undo').onclick();$('#skip-intro').onclick=()=>{finishIntro();};$('#intro').onclick=introduce;$('#next').onclick=advance;$('#undo').onclick=()=>{if(state.ended||audience||!M.undo(state))return;queuedMatch=null;stop();selectedLane=null;phase='ready';render();persist();notify('직전 결과를 취소했습니다.');};$('#reset').onclick=()=>{if(state.ended||audience||busy||!confirm('샘플 경기 결과 전체를 초기화할까요?'))return;stop();state=M.initial(activeEvent);queuedMatch=null;selectedLane=null;phase='ready';render();persist();};$('#hide-controls').onclick=()=>{document.body.classList.add('clean');requestAnimationFrame(renderTree);};$('#restore').onclick=()=>{document.body.classList.remove('clean');requestAnimationFrame(renderTree);};$('#fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{notify('브라우저의 전체 화면 기능을 이용해주세요.');}};$('#audience').onclick=()=>{const url=new URL(location.href);url.searchParams.set('display','1');audienceWindow=window.open(url.href,'arcade-gang-audience');liveMusic?.stop();liveMusic?.packet();renderMusicControls();if(!audienceWindow)notify('팝업을 허용한 뒤 다시 눌러주세요.');};
 document.addEventListener('keydown',e=>{if(desk&&(document.body.dataset.deskScreen!=='race'||desk.isReviewing())||['round-intro','intro'].includes(phase))return;if(desk&&['1','2','3','n','N'].includes(e.key)){if(desk.isBracket()||document.activeElement?.matches('input,textarea,select')||document.querySelector('dialog[open]'))return;e.preventDefault();if(e.key.toLowerCase()==='n'){if(phase==='racing')deskConfirm();else advance();}else deskPick(Number(e.key)-1);return;}if(e.defaultPrevented||audience||e.ctrlKey||e.altKey||e.metaKey||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;if(e.code==='Space'){if(['BUTTON','A'].includes(document.activeElement?.tagName))return;e.preventDefault();introduce();}else if(['1','2','3'].includes(e.key)){e.preventDefault();selectWinner(Number(e.key)-1);}else if(e.key.toLowerCase()==='n')advance();else if(e.key.toLowerCase()==='h'){document.body.classList.toggle('clean');requestAnimationFrame(renderTree);}});
 async function enterScreen(){liveMusic?.unlock().catch(error=>notify(error.message));try{await document.documentElement.requestFullscreen();document.body.classList.add('screen-started');}catch{notify('전체 화면을 사용할 수 없습니다. F11을 눌러주세요.');document.body.classList.add('screen-started');}}$('#start-audience').onclick=enterScreen;$('#start-windowed').onclick=()=>{liveMusic?.unlock().catch(error=>notify(error.message));document.body.classList.add('screen-started');};$('#audience-fullscreen').onclick=enterScreen;document.addEventListener('fullscreenchange',()=>document.body.classList.toggle('is-fullscreen',!!document.fullscreenElement));
 let captureWasRunning=false,captureDepth=0;document.addEventListener('arcade-capture-start',()=>{if(captureDepth++>0)return;captureWasRunning=!!timeline&&!timeline.paused?.();timeline?.pause?.();animationClock?.pause();});document.addEventListener('arcade-capture-end',()=>{if(captureDepth===0||--captureDepth>0)return;if(captureWasRunning){timeline?.resume?.();animationClock?.resume();}});
 document.addEventListener('click',e=>{if(!['round-intro','intro'].includes(phase))return;if(e.target.closest('#skip-intro,[data-desk=skip],[data-capture],[data-capture-source],.preview-music-toolbar,#audience-fullscreen'))return;e.preventDefault();e.stopImmediatePropagation();},true);
 if(!audience&&!preview&&window.ArcadeOperations){operations=ArcadeOperations.create({state:()=>state,event:()=>activeEvent,busy:()=>busy,phase:()=>phase,notify,
 restore:(saved,event)=>{state=saved;if(event)activeEvent=event;},addPlayer:name=>{if(activeEvent)activeEvent.players.push({id:'late-'+Date.now(),name,registeredAt:Date.now()});},
 changed:()=>{stop();selectedLane=null;phase=scenePhase();if(activeEvent&&!testMode)TournamentStore.save(activeEvent);render();persist('edit');},
 settle:()=>{desk?.open('home');if(M.champion(state)){desk?.race();persist('winner',state.winners[state.index]);animateWinner(state.winners[state.index]);}},start:startMatch,advance,resume:()=>{if(busy||state.ended||!M.isRoundStarted(state)||state.winners[state.index]!==undefined)return;stop();state.openedRounds=[...new Set([...(state.openedRounds??[]),M.getSchedule(state)[state.index].round])];phase='racing';render();persist('skip');},
 defer:()=>{if(busy||state.ended)return;const next=M.skip(state);if(next===null){notify('다른 진행 가능한 조가 없습니다. 대기 조를 확인해주세요.');return;}stop();phase='ready';render();persist('defer');beginPresentation();},
 confirm:(lanes,dnf=[])=>{if(busy||state.ended||phase!=='racing')return;const m=M.getSchedule(state)[state.index];if(m.type==='points'){if(!M.rank(state,lanes,dnf))return;presentResult(lanes[0]??null);}else confirmWinner(lanes[0]);},
 end:()=>{stop();state.ended={at:Date.now(),reason:'operator'};phase='ended';render();persist('ended');if(activeEvent&&!testMode){TournamentStore.finish(activeEvent.id);retired=TournamentStore.isTest(activeEvent);}else if(testMode){localStorage.removeItem(key);localStorage.removeItem(key+'-music-settings-v1');retired=true;}notify(retired?'강제종료하고 테스트 기록을 삭제했습니다.':'강제종료했습니다. 경기 기록은 보존됩니다.');}
 });if(window.ArcadeContextEdit)ArcadeContextEdit.create({operations,state:()=>state,busy:()=>busy,audience,start:startMatch});}
 function deskPick(lane){
  const m=M.getSchedule(state)[state.index];
  if(audience||busy||state.ended||phase!=='racing'||state.winners[state.index]!==undefined||!m.lanes[lane])return;
  if(m.type==='points')operations?.pick(lane);else selectedLane=selectedLane===lane?null:lane;
  renderDesk();
 }
 function deskConfirm(){
  if(audience||busy||state.ended||phase!=='racing')return;
  const match=M.getSchedule(state)[state.index];
  if(match.type==='points'){
   const ranks=operations?.draft()??[];
   const missing=match.lanes.filter((name,index)=>name&&!ranks.includes(index));
   if(!missing.length||confirm('미선택 선수 '+missing.length+'명을 이탈(0점)로 확정할까요?'))$('#ops-confirm')?.click();
  }
  else if(selectedLane!==null)confirmWinner(selectedLane);
 }
 function deskRestore(allRounds,format=null){
  if(audience||busy||state.ended)return;
  const round=allRounds?1:M.getSchedule(state)[state.index].round;
  if(!confirm((allRounds?'대회를 처음부터 다시 시작합니다.':round+'라운드 경기 내용을 초기화합니다.')+' 이후 경기 결과도 함께 초기화됩니다. 계속할까요?'))return;
  const restored=structuredClone(state);
  while(M.historyOf(restored).length){
   const last=M.historyOf(restored).at(-1);
   if(M.getSchedule(restored)[last]?.round<round)break;
   if(!M.undo(restored))return;
  }
  if(format){if(!M.isAdvanced(restored))return;restored.plan[round-1].type=format;delete restored.stageGroups?.[round];for(const tag of Object.keys(restored.edits??{}))if(tag.startsWith(round+':'))delete restored.edits[tag];}
  const resetList=M.getSchedule(restored);
  const first=resetList.find(m=>m.round===round&&!m.cancelled&&M.ready(m));
  if(!first){notify('재시작할 수 있는 대진이 없습니다.');return;}
  restored.index=first.index;restored.startedRounds=M.startedRoundsOf(restored).filter(r=>r<=round);if(!restored.startedRounds.includes(1))restored.startedRounds=[1];
  restored.openedRounds=(restored.openedRounds??[]).filter(r=>r<round);
  for(const key of Object.keys(restored.restBreaks??{}))if(Number(key)>=round)delete restored.restBreaks[key];
  if(!M.valid(restored)){notify('이 편성으로 라운드를 초기화할 수 없습니다.');return;}
  if(format&&activeEvent&&!testMode){try{activeEvent={...activeEvent,plan:structuredClone(restored.plan)};TournamentStore.save(activeEvent);}catch(error){notify(error.message);return;}}
  stop();state=restored;selectedLane=null;queuedMatch=null;phase=M.isRoundStarted(state)?'ready':'intermission';desk?.open('home');render();persist('state');notify(round+'라운드 대진을 복구했습니다.');
 }
 function restoreThroughMatch(index){
  const restored=structuredClone(state),history=M.historyOf(restored),position=history.indexOf(index);
  if(position<0)return false;
  const affected=history.length-position,match=M.getSchedule(restored)[index];
  if(!confirm(`${match.round}라운드 ${match.heat}조 결과를 취소하고 다시 진행할까요?${affected>1?' 이 경기 이후 확정된 '+(affected-1)+'경기 결과도 함께 취소됩니다.':''}`))return false;
  while(M.historyOf(restored).length>position)if(!M.undo(restored))return false;
  if(!M.valid(restored)){notify('경기 기록을 확인해주세요. 취소를 적용하지 않았습니다.');return false;}
  stop();state=restored;queuedMatch=null;selectedLane=null;$('#ops-clear')?.click();
  phase=M.isRoundStarted(state)?'ready':'intermission';desk.race();render();persist('state');return true;
 }
 function correctPastMatch(index){if(audience||busy||state.ended)return;restoreThroughMatch(index);}
 function cancelCurrentForBack(){
  if(audience||busy||state.ended)return false;
  const history=M.historyOf(state),index=history.at(-1);
  if(index===undefined){notify('되돌릴 경기 결과가 없습니다.');return false;}
  return restoreThroughMatch(index);
 }
 function renderDesk(){
  if(!desk)return;
  const schedule=M.getSchedule(state),current=schedule[state.index],round=current.round,alias=name=>state.aliases?.[name]??name;
  const done=m=>state.winners[m.index]!==undefined,waiting=!M.isRoundStarted(state),isFinal=M.isFinal(state,current),resolved=schedule.filter(m=>m.round===round&&m.wave===current.wave&&!m.cancelled),complete=done(current),points=current.type==='points';
  const last=M.historyOf(state).at(-1),lastMatch=schedule[last],lastName=lastMatch?.lanes[state.winners[last]];
  const later=schedule.find(m=>m.index!==state.index&&m.round===round&&m.wave===current.wave&&m.index>state.index&&M.ready(m)&&!done(m))??schedule.find(m=>m.index!==state.index&&m.round>=round&&M.ready(m)&&!done(m));
  const picks=points?(operations?.draft()??[]):selectedLane===null?[]:[selectedLane];
  const rounds=Array.from({length:M.roundCount(state)},(_,i)=>{
   const number=i+1,final=number===M.roundCount(state),matches=schedule.filter(m=>m.round===number&&!m.cancelled),finished=matches.length&&matches.every(done)&&!matches.some(m=>m.tie);
   const qualified=matches.filter(m=>m.wave===matches.at(-1)?.wave&&done(m)).map(m=>m.lanes[state.winners[m.index]]).filter(Boolean).map(alias);
   return{round:number,label:final?'결승':number+'R',state:number===round?'live':finished?'done':final?'final':'pending',detail:number===round?(waiting?'시작 대기':current.heat+'조'):finished?(qualified.length===1?qualified[0]:'완료'):final&&!M.isAdvanced(state)?'진출 '+Math.min(3,round-1)+'/3':'대기'};
  });
  desk.render({round,rounds,presentationsEnabled:state.presentationsEnabled,match:isFinal?'최종 결승':round+'라운드 · '+(stageName(schedule,current)?stageName(schedule,current)+' · ':'')+current.heat+'조',phase,busy,waiting,ended:!!state.ended,complete,points,currentGroup:current.heat+'조',nextHeat:resolved.find(m=>m.index>state.index&&!done(m)&&M.ready(m)),
   previous:lastMatch&&last!==state.index?{match:lastMatch.round+'라운드 · '+lastMatch.heat+'조',lanes:lastMatch.lanes.map((name,index)=>{
    const place=state.rankings?.[last]?.indexOf(index)??-1,winner=state.winners[last]===index;
    return {index,name:name?alias(name):null,selected:winner,note:lastMatch.type==='points'?(place>=0?(place+1)+'위 · '+(state.pointValues??[3,2,1])[place]+'점':name?'이탈 · 0점':''):winner?'승자':''};
   })}:null,canDefer:!busy&&resolved.some(m=>m.index!==state.index&&!done(m)&&M.ready(m)),tie:!!schedule.at(-1)?.tie,history:last!==undefined,
   progress:resolved.length+'조 중 '+resolved.filter(done).length+'조 완료',bracketTitle:points?'포인트전 대진표':'토너먼트 대진표',
   lanes:current.lanes.map((name,index)=>({index,name:name?alias(name):null,canPick:!!name&&!complete,winner:complete&&state.winners[state.index]===index,selected:picks.includes(index)||state.winners[state.index]===index,note:points&&picks.includes(index)?(picks.indexOf(index)+1)+'위 · '+(3-picks.indexOf(index))+'점':complete&&state.winners[state.index]===index?'승자':''})),
   followUp:complete&&M.nextIndex(state)!==null,next:later?{label:(later.round!==round?later.round+'R · ':'')+later.heat+'조',names:later.lanes.filter(Boolean).map(alias)}:null,canConfirm:points||picks.length===1,clock:()=>$('#break-clock').textContent,
   final:isFinal,champion:M.champion(state),manageUrl:activeEvent&&!testMode?'index.html?event='+encodeURIComponent(activeEvent.id)+'#draw':null,settings:{minutes:breakMinutes,volume:Math.round((liveMusic?.settings.volume??.75)*100),music:liveMusic?.settings.enabled??true},format:points?'포인트전':'토너먼트',recovery:[
    ...(M.isAdvanced(state)?[{action:'format',label:points?'토너먼트로 변경':'포인트전으로 변경'}]:[]),
    {action:'restart',label:'현재 라운드 재시작'},{action:'restartAll',label:'대회 처음부터 다시 시작'},
    {action:'undo',label:lastMatch?'실행 취소 · '+lastMatch.round+'R '+lastMatch.heat+'조 '+(lastName?alias(lastName)+' 결과':'결과'):'실행 취소',disabled:last===undefined},
    {action:'roster',label:'참가자 관리'},{action:'force',label:'강제종료'}]});
 }
 if(window.ArcadeRaceDesk?.enabled){
  document.body.append($('#round-opening'),$('#intro-overlay'),$('#winner-overlay'));
  desk=ArcadeRaceDesk.create({audience,arena:true,actions:{layout:()=>requestAnimationFrame(renderTree),togglePresentation:()=>{if(busy)return;state.presentationsEnabled=state.presentationsEnabled===false;renderDesk();persist();},cancelCurrent:cancelCurrentForBack,selectHeat:index=>{if(index!==state.index)startMatch(index,false);},clearPicks:()=>{$('#ops-clear')?.click();renderDesk();},pick:deskPick,confirm:deskConfirm,start:()=>{if(phase==='racing')renderDesk();else if(!M.isRoundStarted(state))$('#start-round').click();else if(state.winners[state.index]!==undefined)advance();else startMatch(state.index);},advance,skip:finishIntro,
   cancel:()=>desk.open('bracket'),defer:()=>$('#ops-defer')?.click(),roster:()=>{const panel=document.querySelector('[data-ops-panel=roster]');if(panel)panel.hidden=false;},undo:()=>{const count=M.historyOf(state).length;$('#ops-undo')?.click();if(M.historyOf(state).length<count)desk.open('race');},force:()=>document.querySelector('[data-ops-tab=end]')?.click(),fullscreen:()=>$('#fullscreen').click(),audience:()=>$('#audience').click(),
   audio:()=>$('#audience-audio').click(),restartTimer:()=>$('#restart-break').click(),setting:(name,value)=>{if(name==='minutes'){const input=$('#break-minutes');input.value=String(value);input.dispatchEvent(new Event('change'));}else changeMusic(name==='volume'?{volume:value/100}:{enabled:value});renderDesk();},restart:()=>deskRestore(false),restartAll:()=>deskRestore(true),format:()=>deskRestore(false,M.getSchedule(state)[state.index].type==='points'?'knockout':'points')}});
 }
 if(activeEvent){$('#live-print').href=testMode?'print.html?test=25&format='+encodeURIComponent(testFormat):'print.html?event='+encodeURIComponent(activeEvent.id);document.querySelector('.sample-tag').textContent=activeEvent.title+' · '+activeEvent.players.length+'명 · '+(activeEvent.plan?activeEvent.plan.length+'개 라운드':'토너먼트 3R');document.querySelector('.on-air>span').textContent=activeEvent.raceClass;}phase=scenePhase();if(!window.gsap){$('#control-hint').textContent='GSAP 파일을 불러오지 못했습니다. lib 폴더를 확인해주세요.';return;}renderMusicControls();render();if(preview){
  const toolbar=document.createElement('div');toolbar.className='preview-music-toolbar';toolbar.setAttribute('aria-label','미리보기 음악 조작');
  const replay=$('#sample-winner-replay');replay.hidden=false;replay.className='preview-replay';
  const silent=['overview','compact','qualifier','intermission','break-finished'].includes(preview.scene);
  replay.textContent=silent?'이 대기 화면은 무음입니다':'화면과 음악 재생 ▶';replay.disabled=silent;
  replay.onclick=()=>{stop();state=structuredClone(preview.state);phase=scenePhase();render();if(preview.opening)animateRoundOpening();else if(preview.scene==='intro')animateIntro();else if(preview.award!==null&&preview.award!==undefined)animateWinner(preview.award);else if(preview.scene==='final')previewMusic?.play('final');else if(preview.scene==='champion')previewMusic?.play('champion');};
  const halt=document.createElement('button');halt.type='button';halt.textContent='정지 ■';halt.onclick=()=>{stop();phase=scenePhase();render();};
  const volume=document.createElement('input');volume.type='range';volume.min='0';volume.max='100';volume.value='80';volume.setAttribute('aria-label','미리보기 음량');volume.oninput=()=>previewMusic?.setVolume(Number(volume.value)/100);
  const muteLabel=document.createElement('label'),mute=document.createElement('input');mute.type='checkbox';mute.onchange=()=>previewMusic?.setMuted(mute.checked);muteLabel.append(mute,document.createTextNode('음소거'));
  toolbar.append(replay,halt,volume,muteLabel);document.body.append(toolbar);
 }
 window.ArcadeCaptureView=()=>audienceWindow;if(!preview&&audience&&window.opener)window.opener.postMessage({arcadeGangReady:true},location.protocol==='file:'?'*':location.origin);window.addEventListener('resize',renderTree);window.addEventListener('pageshow',e=>{if(!e.persisted)return;stop();if(!preview){try{const raw=JSON.parse(localStorage.getItem(key)),saved=window.ArcadePointsPolicy?ArcadePointsPolicy.prepare(raw):raw;if(M.valid(saved))state=saved;channel=new BroadcastChannel(key);channel.onmessage=e=>receive(e.data);}catch{}clearInterval(restTicker);restTicker=setInterval(()=>{const m=M.getSchedule(state)[state.index];updateRestTimer(!M.isRoundStarted(state),m.round);},250);}phase=scenePhase();render();});window.addEventListener('pagehide',()=>{previewMusic?.stop();liveMusic?.stop();restVoice?.cancel();animationClock?.cancel();timeline?.kill();channel?.close();});
})();
