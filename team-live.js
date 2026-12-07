(() => {
 'use strict';const T=ArcadeTeams,S=TournamentStore,$=s=>document.querySelector(s),esc=S.escapeHTML,q=new URLSearchParams(location.search),audience=q.has('display'),fixture=q.get('test')==='1';let event,state;
 try{if(fixture){const players=Array.from({length:24},(_,i)=>({id:'tp'+i,name:'팀원'+String(i+1).padStart(2,'0')}));event={id:'sandbox-team24',bracketId:'team24-three-v1',title:'24명 팀전 테스트',date:new Date().toISOString().slice(0,10),players,teamSettings:{size:2,method:'manual',teams:Array.from({length:12},(_,i)=>({id:'tt'+i,name:T.teamNames[i]+' 팀',members:players.slice(i*2,i*2+2).map(p=>p.id)}))},rounds:[[['1팀','2팀',null]]]};if(q.get('format')==='points'){event.id='sandbox-team24-points';event.bracketId='team24-three-points-v1';event.title='24명 팀 포인트전 테스트';event.plan=Array.from({length:3},()=>({type:'points',advance:1}));event.teamSettings.battleType='points';}}else event=S.getEvent(q.get('event'));if(!event?.teamSettings||!event.rounds)throw Error('팀 대진표를 먼저 생성해주세요.');const saved=window.ArcadePointsPolicy?ArcadePointsPolicy.prepare(S.raceState(event)):S.raceState(event);if(saved&&!T.valid(saved))throw Error('기존 경기 기록이 현재 방식과 맞지 않습니다. 기록은 보존했습니다. 새 대회에서 시작해주세요.');state=saved&&(saved.heatSize??2)!==3&&!saved.history?.length?T.initial({...event,heatSize:3}):saved??T.initial(event);}catch(e){document.querySelector('main').textContent=e.message;return;}
 const key=S.raceKey(event),ownerId=crypto.randomUUID(),seen=new Set();let channel=null,view=null,busy=false,phase=['ready','selecting','intro','racing','result'].includes(state.viewPhase)?state.viewPhase:'ready',retired=false,sequence=0,timers=[],pointDraft=[],draftKey='',desk=null,deskWinner=null;
 const summary=document.querySelector('.team-duel');document.querySelector('aside').append(summary);summary.insertAdjacentHTML('beforeend','<article id="team-c-card"><span>TEAM C</span><h2 id="team-c-name"></h2><div class="team-score" id="team-c-score">0</div><div id="team-c-members"></div></article>');
 document.querySelector('.member-current').insertAdjacentHTML('beforeend','<section id="team-player-selection" class="operator-only" hidden></section><section id="team-game-history"></section>');['a','b','c'].forEach(key=>{const list=$('#team-'+key+'-members'),details=document.createElement('details'),heading=document.createElement('summary');heading.textContent='팀원 · 경기별 기록';list.before(details);details.open=true;details.append(heading,list);});document.querySelector('.member-current').insertAdjacentHTML('afterend','<section id="point-decision" class="operator-only" hidden></section>');$('#member-match').insertAdjacentHTML('afterend','<div id="team-current-lineup" class="team-current-lineup"></div>');
 document.querySelector('.team-controls').classList.remove('operator-only');document.querySelectorAll('.team-controls>button').forEach(b=>b.classList.add('operator-only'));if(audience)document.body.classList.add('team-audience');if(fixture)state.teams.forEach((t,i)=>{if(/^\d+팀$/.test(t.name))t.name=T.teamNames[i]+' 팀';});if(event.endedAt)state.ended={at:event.endedAt};state=T.resumeQualification?.(state)??state;
 const footer=document.createElement('footer');footer.className='team-footer';footer.innerHTML='<span class="broadcast-status">진행 중인 조를 선택하면 선수 소개가 시작됩니다.</span>';const teamControls=document.querySelector('.team-controls');teamControls.insertAdjacentHTML('beforeend','<button id="force-team-advance" class="operator-only" hidden>팀 강제 진출</button><button id="team-restart-round" type="button" class="operator-only" hidden>현재 라운드 재시작</button><button id="team-format" type="button" class="operator-only" hidden>경기 방식</button>');footer.append(teamControls);document.body.append(footer);$('#team-current-lineup').append($('#team-result-buttons'));document.querySelector('aside').prepend($('#team-game-history'));
 const adminDialog=document.createElement('dialog');adminDialog.className='team-admin-dialog';adminDialog.innerHTML='<header><strong>경기 운영</strong><button type="button">트리 보기 ×</button></header><div class="admin-dialog-body"></div>';document.body.append(adminDialog);const adminBody=adminDialog.querySelector('.admin-dialog-body');adminBody.append($('#team-player-selection'),$('#ace-selection'),$('#point-decision'));let dismissedDialog='',forceAdvance=false;adminDialog.querySelector('button').onclick=()=>{forceAdvance=false;dismissedDialog=state.index+':'+phase+':'+T.slot(state);adminDialog.close();};
 const formatDialog=document.createElement('dialog');
 formatDialog.className='context-dialog';
 formatDialog.innerHTML='<form><h2></h2><label>팀 경기 방식<select><option value="standard">팀 토너먼트</option><option value="pushout">밀어내기</option></select></label><p>밀어내기는 1경기 승자가 2경기에도 출전합니다. 승자가 다르면 두 선수만 ACE전을 합니다.</p><div><button type="button">취소</button><button class="primary">적용</button></div></form>';
 document.body.append(formatDialog);
 formatDialog.querySelector('button[type=button]').onclick=()=>formatDialog.close();
 function renderAdminDialog(){if(audience){if(adminDialog.open)adminDialog.close();return;}const id=state.index+':'+phase+':'+T.slot(state),show=!busy&&!state.ended&&(!$('#team-player-selection').hidden||!$('#ace-selection').hidden||!$('#point-decision').hidden);if(show&&dismissedDialog!==id){if(!adminDialog.open)adminDialog.showModal();}else if(!show&&adminDialog.open)adminDialog.close();}
 const presentation=ArcadeRaceIntro.create(),winnerPresentation=ArcadeRaceWinner.create();
 const music=ArcadeLiveMusic.create({storageKey:key+'-music-settings-v1',role:audience?'audience':'operator',ownerId,getAudience:()=>view,notify});
 const voice=window.ArcadeRestVoice?.create({output:()=>music.isOutput(),enabled:()=>true,notify});
 function notify(text){$('#team-notice').textContent=text;$('#team-notice').classList.add('show');setTimeout(()=>$('#team-notice').classList.remove('show'),3000);}
 function current(){return T.schedule(state)[state.index];}
 function record(){return state.duels[state.index]??{results:[],rankings:[],aces:null,aceWinner:null};}
 function activeSides(){const m=current();return T.needsAce(state)?T.aceSides(state,m):m.teams.map((t,i)=>t?i:null).filter(i=>i!==null);}
 function names(){const m=current(),r=record(),ace=m.ace||T.needsAce(state);return m.teams.map((team,i)=>!team?null:ace?(activeSides().includes(i)?team.members.find(p=>p.id===r.aces?.[i]):null):T.lineup(state)?.[i]??{name:team.name});}


 function stop(){presentation.stop();winnerPresentation.stop();sequence++;timers.forEach(t=>clearTimeout(t.id));timers=[];busy=false;$('#team-overlay').hidden=true;music.stop();}
 let receivedRevision=state.transportRevision??0;
 function save(kind='state',detail=null){if(audience||retired)return;state.viewPhase=phase;state.transportRevision=(state.transportRevision??0)+1;receivedRevision=state.transportRevision;localStorage.setItem(key,JSON.stringify(state));const message={id:ownerId+'-'+crypto.randomUUID(),state:structuredClone(state),kind,detail,revision:state.transportRevision,at:Date.now(),...music.packet()};channel?.postMessage(message);view?.postMessage({arcadeTeam:message},location.origin);}
 function restorePresentation(){
  const p=state.presentation,elapsed=p?Math.max(0,Date.now()-p.startedAt):Infinity;
  if(p&&elapsed<p.duration){
   if(p.kind==='intro'||p.kind==='team-intro')intro(!audience,p.kind==='team-intro',elapsed);
   else if(p.kind==='result')celebrate(p.detail,!audience,elapsed);
   return;
  }
  if(phase==='intro'){
   phase=p?.kind==='team-intro'?'selecting':'racing';
   if(p?.kind==='team-intro'){state.teamIntroduced??={};state.teamIntroduced[state.index]=true;}
   state.presentation=null;render();if(!audience)save();
  }
  if(audience||state.ended||busy)return;
  if(!desk&&T.complete(state,current())&&!T.pointDecision?.(state)){
   const next=T.nextIndex(state);
   if(next!==null&&select(next))return;
  }
  if(!desk&&phase==='result'&&p?.kind==='result'){
   state.presentation=null;phase='ready';save();render();
  }
 }

 function receive(message){if(!audience||!message||seen.has(message.id)||message.state?.eventId!==event.id||message.state?.bracketId!==event.bracketId||!T.valid(message.state)||(message.revision??message.state.transportRevision??0)<receivedRevision)return;seen.add(message.id);if(seen.size>100)seen.delete(seen.values().next().value);receivedRevision=message.revision??message.state.transportRevision??receivedRevision;stop();state=structuredClone(message.state);phase=['ready','selecting','intro','racing','result'].includes(state.viewPhase)?state.viewPhase:'ready';music.receive(message);render();restorePresentation();}
 try{channel=new BroadcastChannel(key);channel.onmessage=e=>receive(e.data);}catch{notify('별도 창 동기화를 사용할 수 없습니다.');}
 window.addEventListener('message',e=>{if(e.origin!==location.origin)return;if(audience&&e.source===opener&&e.data?.arcadeTeam)receive(e.data.arcadeTeam);if(!audience&&e.source===view&&e.data?.arcadeTeamReady)save();});
 function schedule(fn,ms){const token=sequence,item={fn,at:Date.now()+ms,id:null};item.id=setTimeout(()=>{timers=timers.filter(x=>x!==item);if(token===sequence)fn();},ms);timers.push(item);}
 function intro(publish=true,teams=false,elapsed=0){if(state.ended||retired||busy||!state.startedRounds.includes(current().round)||T.complete(state,current()))return;const m=current();state.teamIntroduced??={};teams=teams||!state.teamIntroduced[m.index];if(!teams&&!T.needsAce(state)&&!T.lineup(state)){phase='selecting';render();if(publish)save();return;}const racers=teams?m.teams.map((team,lane)=>team?({...team,lane}):null).filter(Boolean):names().map((p,i)=>p?({...p,teamName:m.teams[i].name,lane:i}):null).filter(Boolean);if(racers.length!==(teams?m.teams.filter(Boolean).length:activeSides().length)||racers.some(p=>!p)){notify('출전 선수를 먼저 선택해주세요.');return;}stop();desk?.race();
  if(desk&&state.presentationsEnabled===false){
   state.presentation=null;
   state.openedRounds??=[];
   if(teams&&!state.openedRounds.includes(m.round))state.openedRounds.push(m.round);
   if(teams)state.teamIntroduced[m.index]=true;
   phase=teams?'selecting':'racing';
   render();
   if(publish){save();if(teams)preparePlayers();}
   return;
  }
  busy=true;phase='intro';
  let round=state.presentation?.round??0;
  if(publish&&elapsed===0){
   state.openedRounds??=[];
   round=teams&&!state.openedRounds.includes(m.round)?m.round:0;
   if(round)state.openedRounds.push(round);
   state.presentation={kind:teams?'team-intro':'intro',startedAt:Date.now(),duration:ArcadeRaceIntro.duration(racers.length,round,m.final),round};
  }
  if(publish)save(teams?'team-intro':'intro');
  render();
  presentation.play(racers,{teams,round,final:m.final,elapsed,playCue:(cue,offset)=>music.play(cue,offset),playVoice:line=>music.playVoice(line),reveal:lane=>desk?.reveal(lane),stopCue:()=>music.stop(),complete(){busy=false;state.presentation=null;if(teams){state.teamIntroduced[m.index]=true;phase='selecting';}else phase='racing';render();if(publish){save();if(teams)preparePlayers();}}});}
 function preparePlayers(){if(audience||busy||state.ended||T.complete(state,current())||T.needsAce(state))return;phase='selecting';const choices=current().teams.filter(Boolean).map((_,i)=>T.available(state,i));if(choices.every(c=>c.length===1)&&T.setLineup(state,choices.map(c=>c[0].id))){save();intro();}else{save();render();}}
 function renderSelection(){
  const m=current(),panel=$('#team-player-selection'),waiting=!state.startedRounds.includes(m.round);
  panel.hidden=audience||busy||waiting||!state.teamIntroduced?.[m.index]||T.complete(state,m)||T.needsAce(state)||phase!=='selecting';
  if(panel.hidden)return;
  const carrySide=m.pushOut&&T.slot(state)===1?record().results[0]:null;
  const teams=m.teams.filter(Boolean);
  const lineup=T.lineup(state);
  const chosen=teams.map((_,side)=>lineup?.[side]?.id??(side===carrySide?T.available(state,side)[0]?.id??null:null));
  const heading=carrySide===null?'이번 경기 출전자 선택':'밀어내기 · 2경기 출전자 선택';
  const note=carrySide===null?'팀이 정한 선수를 눌러주세요. 모든 팀을 선택하면 선수 소개가 시작됩니다.':'1경기 승자는 자동으로 유지됩니다. 나머지 팀은 1경기에 뛰지 않은 선수를 선택하세요.';
  panel.innerHTML='<h3>'+heading+'</h3><p>'+note+'</p><div class="selection-teams">'+teams.map((team,i)=>{
   const available=T.available(state,i);
   return '<section data-edit-team="'+esc(team.id)+'"><h4>'+esc(team.name)+'</h4>'+team.members.map(p=>{
    const canPlay=available.some(x=>x.id===p.id);
    const status=p.withdrawn?'미출전':i===carrySide&&canPlay?'1경기 승자 · 연속 출전':canPlay?'출전 가능':'선택 불가';
    return '<button data-edit-member="'+esc(p.id)+'" data-select-player="'+esc(p.id)+'" data-side="'+i+'" '+(!canPlay||i===carrySide?'disabled ':'')+'class="'+(chosen[i]===p.id?'picked':'')+'">'+esc(p.name)+'<small>'+status+'</small></button>';
   }).join('')+'</section>';
  }).join('')+'</div>';
  panel.querySelectorAll('[data-select-player]').forEach(b=>b.onclick=()=>{
   if(busy||audience||b.disabled)return;
   const i=Number(b.dataset.side);
   chosen[i]=b.dataset.selectPlayer;
   panel.querySelectorAll('[data-side="'+i+'"]').forEach(x=>x.classList.toggle('picked',x===b));
   if(chosen.every(Boolean)&&T.setLineup(state,chosen)){save();intro();}
  });
 }
 function finalize(){if(audience||retired||!S.isTest(event))return;state.ended={at:Date.now(),reason:'test-cleanup'};save('cleanup');if(fixture){localStorage.removeItem(key);localStorage.removeItem(key+'-music-settings-v1');}else S.purge(event.id);retired=true;notify('테스트 대회가 끝나 관련 기록을 삭제했습니다.');render();}
 function celebrate(detail,publish=true,elapsed=0){stop();const m=current(),winner=T.winner(state,m),champion=T.champion(state),done=T.complete(state,m),allDnf=!!detail?.allDnf;busy=true;phase='result';render();function finish(){busy=false;state.presentation=null;phase=desk?'result':'ready';deskWinner=null;render();if(publish){save();if(champion)finalize();else if(desk&&!T.pointDecision?.(state))deskAdvance();else if(!desk&&done){const next=T.nextIndex(state);if(next!==null)select(next);}}}if(allDnf||desk&&state.presentationsEnabled===false){finish();return;}const award=champion?'champion':done&&!T.pointMode(state,m)?'qualifier':'heat',name=champion?.name??(award==='qualifier'&&winner!==null?m.teams[winner]?.name:detail?.name)??'WINNER';if(publish){if(elapsed===0)state.presentation={kind:'result',detail,startedAt:Date.now(),duration:award==='champion'?8400:award==='qualifier'?6200:4200};save('result',detail);}winnerPresentation.play({name,award,elapsed,round:m.round,heat:m.heat,lane:detail?.side??(T.pointMode(state,m)?record().rankings?.at(-1)?.finishers[0]:winner),playCue:cue=>music.play(cue),playVoice:line=>music.playVoice(line),complete:finish});}

 function award(side){if(audience||retired||state.ended||busy||phase!=='racing')return;const racers=names();const ok=T.needsAce(state)?T.aceWin(state,side):T.record(state,side);if(!ok)return;const detail={side,name:racers[side]?.name};phase='result';celebrate(detail);}
 function select(index,present=true){if(audience||retired||state.ended||busy)return false;const all=T.schedule(state),m=all[index],pending=all.find(x=>T.ready(x)&&!T.complete(state,x));if(!T.ready(m)||T.complete(state,m)||m.round!==pending?.round||(m.wave??1)!==(pending?.wave??1))return false;if(!present&&index===state.index&&phase==='racing'){desk?.open('race');return true;}state.index=index;deskWinner=null;phase='ready';if(!present){stop();desk?.race();}if(!state.startedRounds.includes(m.round)){state.restEnds??={};state.restEnds[m.round]??=Date.now()+Math.max(0,Number(localStorage.getItem('arcade-rest-minutes-v1')??5))*60000;}save();render();if(present&&state.startedRounds.includes(m.round)&&!T.needsAce(state))intro();return true;}
 function gameRows(m){const r=state.duels[m.index];return Array.from({length:(T.pointMode(state,m)?r?.rankings?.length??0:r?.results?.length??0)},(_,j)=>({number:j+1,players:m.teams.filter(Boolean).map((t,i)=>{const player=r.lineups?.[j]?.[i],result=r.rankings?.[j],rank=result?.finishers.indexOf(i);return {name:player?.name??'출전자 미기록',team:t.name,score:T.pointMode(state,m)?rank>=0?3-rank:0:r.results[j]===i?'승':'패',rank:rank>=0?rank+1:null};})}));}
 function renderGameHistory(){const m=current(),rows=gameRows(m);$('#team-game-history').hidden=!rows.length;$('#team-game-history').innerHTML='<h3>이 조의 경기 기록</h3>'+(rows.length?`<div class="game-history-grid">${rows.map(row=>`<article data-edit-match="${m.index}" data-edit-game="${row.number-1}"><h4>${row.number}경기</h4>${row.players.map(p=>`<div><span>${esc(p.name)}<small>${esc(p.team)}</small></span><b>${typeof p.score==='number'?p.score+'점':p.score}</b></div>`).join('')}</article>`).join('')}</div>`:'<p class="history-empty">경기 결과를 저장하면 출전자 이름과 획득 점수가 표시됩니다.</p>');}
 function short(value){value=String(value??'').replace(/\s+팀$/,'');const chars=Array.from(value);return chars.length>5?chars.slice(0,5).join('')+'…':value;}
 function renderPointCards(tree,all){
  const now=current(),lineupVisible=phase==='racing'||phase==='intro',totals=new Map(T.standings(state).map(row=>[row.team.id,row.points]));
  const groups=all.filter(m=>m.round===(desk?.bracketRound()??now.round)&&m.type==='points'&&!m.ace).map(m=>{
   const rows=gameRows(m),r=state.duels[m.index],done=T.complete(state,m),scores=T.matchScores(state,m),live=m.index===state.index,slot=r?.rankings?.length??0;
   return {heat:m.heat,round:m.round,current:live,done,enabled:!audience&&!busy&&!done,attributes:`data-team-match="${m.index}"`,note:live&&phase==='racing'?'현재 경기 진행 중':'출전자는 경기 시작 시 선택',players:m.teams.map((team,i)=>({
    name:team?.name?.replace(/\s+팀$/,''),attributes:team?`data-edit-team="${team.id}"`:'',members:team?.members.map(p=>({name:p.name,attributes:`data-edit-team="${team.id}" data-edit-member="${p.id}"`}))??[],points:scores[i]??0,total:totals.get(team?.id)??0,
    games:rows.map(row=>({number:row.number,name:row.players[i]?.name??'출전자 미기록',rank:row.players[i]?.rank,points:row.players[i]?.score??0,attributes:`data-edit-match="${m.index}" data-edit-game="${row.number-1}"`})).concat(!done&&live&&lineupVisible&&r?.lineups?.[slot]?.[i]?[{number:slot+1,name:r.lineups[slot][i].name,pending:phase==='racing'?'경기 중':'출전 준비'}]:[])
   }))};
  });
  ArcadePointsCards.render(tree,groups,{team:true});tree.querySelector('.points-board').classList.toggle('pc-dense',groups.length>4);
  tree.querySelectorAll('[data-team-match]').forEach(node=>{node.onclick=e=>{if(document.body.classList.contains('desk-editing')){e.target.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:e.clientX,clientY:e.clientY}));return;}if(e.target.closest('[data-edit-member]'))return;select(Number(node.dataset.teamMatch),!desk?.isBracket());};node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(Number(node.dataset.teamMatch),!desk?.isBracket());}};});
 }
 function awaitingSources(m,all){
  return all.some(prior=>prior.round===m.round&&(prior.wave??1)<(m.wave??1)&&!T.complete(state,prior));
 }
 function renderTree(){const full=T.schedule(state),round=desk?.bracketRound(),all=round?full.filter(m=>m.round===round):full,tree=$('#team-tree');const pointView=all[0]&&T.pointMode(state,round?all[0]:current());tree.classList.toggle('points-card-view',!!pointView);if(!all.length){tree.style.height='';tree.innerHTML='<p class="desk-empty">아직 확정된 대진이 없습니다.</p>';return;}if(pointView){tree.style.height='';renderPointCards(tree,all);return;}const columns=[...new Set(all.map(m=>m.column??m.round))],maxRows=Math.max(1,...columns.map(col=>all.filter(m=>(m.column??m.round)===col).length));tree.innerHTML=`<div class="tree-board" style="--tree-cols:${columns.length}"><svg class="tree-lines" aria-hidden="true"></svg>${columns.map(col=>{const matches=all.filter(m=>(m.column??m.round)===col),first=matches[0];return `<section class="tree-column"><h3 class="tree-column-label">${first.round}R · ${first.ace?'ACE전':first.type==='points'?'포인트전':'토너먼트'}</h3>${matches.map(m=>`<div class="tree-node ${m.index===state.index?'now':''} ${T.complete(state,m)?'done':''}" id="team-node-${m.index}" data-team-match="${m.index}" role="button" tabindex="${audience||busy||!T.ready(m)||awaitingSources(m,all)||T.complete(state,m)?-1:0}" aria-label="${m.round}R ${m.heat}조"><div class="tree-node-head"><b>${m.heat}조</b><span>${m.index===state.index?'현재':T.complete(state,m)?'완료':'대기'}</span></div><div class="tree-matchup" style="--sides:${m.teams.length}">${m.teams.map((seed,i)=>{const team=awaitingSources(m,all)?null:seed;return `<div data-edit-team="${esc(team?.id??'')}" class="tree-player ${team&&T.complete(state,m)&&(m.type==='points'?state.pointAdvancers?.[m.round]?.includes(team.id):T.winner(state,m)===i)?'advances':''}"><i>${i+1}레인</i><strong data-edit-team="${team?.id??''}" title="${esc(team?.name??'')}">${esc(team?short(team.name):m.sources[i]!==null&&m.sources[i]!==undefined?(full[m.sources[i]]?.heat??'앞')+'조 승자':'부전승')}</strong><div class="tree-roster">${team?team.members.map(p=>`<button data-edit-team="${team.id}" data-edit-member="${p.id}" title="${esc(p.name)}">${esc(p.withdrawn?'미출전':short(p.name))}</button>`).join(''):''}</div></div>`;}).join('')}</div></div>`).join('')}</section>`;}).join('')}</div>`;
 const fitting=desk?.isBracket();
 const available=innerHeight-tree.getBoundingClientRect().top-window.scrollY-28;
 tree.style.height=fitting?Math.max(maxRows*60+44,Math.min(available,maxRows*116+44))+'px':'';
 const board=tree.querySelector('.tree-board');
 const pitch=Math.max(120,tree.clientHeight-44)/maxRows;
 const row=fitting?Math.max(52,pitch-8):Math.max(27,Math.min(95,pitch-8));
 const laneWidth=(tree.clientWidth/columns.length-45)/Math.max(2,...all.map(match=>match.teams.length));
 const nameSize=fitting?Math.max(14,Math.min(34,row*.44,laneWidth/5)):Math.max(10,Math.min(19,row*.28,laneWidth/6));
 const positions={};
 tree.style.setProperty('--node-height',row+'px');
 tree.style.setProperty('--node-name',nameSize+'px');
 tree.style.setProperty('--desk-member-size',Math.max(10,Math.min(19,nameSize*.62))+'px');
 for(const col of columns){const matches=all.filter(m=>(m.column??m.round)===col);matches.forEach((m,i)=>{const ys=m.sources.filter(x=>x!==null).map(x=>positions[x]).filter(Number.isFinite),y=ys.length?ys.reduce((a,b)=>a+b,0)/ys.length:(i+.5)*pitch;positions[m.index]=y;const node=$('#team-node-'+m.index);node.style.top=(y+32-(fitting?row/2:0))+'px';node.onclick=e=>{if(document.body.classList.contains('desk-editing')){e.target.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:e.clientX,clientY:e.clientY}));return;}if(e.target.closest('[data-edit-member]'))return;select(m.index,!desk?.isBracket());};node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(m.index,!desk?.isBracket());}};});}
 {if(!board.isConnected)return;const box=board.getBoundingClientRect();board.querySelector('svg').innerHTML=all.flatMap(m=>m.sources.map(source=>{if(source===null)return'';const from=$('#team-node-'+source),to=$('#team-node-'+m.index);if(!from||!to)return'';const a=from.getBoundingClientRect(),b=to.getBoundingClientRect(),x=a.right-box.left,y=a.top+a.height/2-box.top,tx=b.left-box.left,ty=b.top+b.height/2-box.top;return `<path d="M ${x} ${y} H ${(x+tx)/2} V ${ty} H ${tx}"/>`;})).join('');}}

 function render(){const m=current(),r=record(),done=T.complete(state,m),points=T.pointMode(state,m),waiting=!state.startedRounds.includes(m.round),champion=T.champion(state),slot=points?r.rankings?.length??0:r.results.length;const nextKey=state.index+':'+slot+':'+!!r.aces;if(nextKey!==draftKey){draftKey=nextKey;pointDraft=[];deskWinner=null;}const scores=T.matchScores(state,m);document.body.dataset.racePhase=phase;document.body.dataset.matchIndex=String(state.index);document.body.dataset.raceRound=String(m.round);document.querySelector('.broadcast-status').textContent=((state.heatSize??2)===2?'이전 2팀 편성 기록 · ':'')+m.round+'R · '+m.heat+'조 · '+(slot+1)+'경기';document.body.classList.toggle('team-points-mode',points);document.body.classList.toggle('team-intermission',waiting);document.body.classList.toggle('team-crowned',!!champion);document.body.classList.toggle('team-selecting',phase==='selecting');
 $('#team-title').textContent=event.title;$('#team-round').textContent=m.final&&!points?'GRAND FINAL':'ROUND '+String(m.round).padStart(2,'0');$('#team-match').textContent=m.heat+'조 · '+(m.ace?'ACE전':points?'팀 포인트전':m.pushOut?'팀 밀어내기':'팀 토너먼트');$('#team-match').dataset.description=m.round+'R · '+m.heat+'조 / '+(m.ace?'ACE전':points?'팀 포인트전':m.pushOut?'팀 밀어내기':'팀 토너먼트');$('#member-note').dataset.hint=points?'도착한 팀만 순서대로 선택하고 저장하세요.':'선수 소개 → 개인 경기 승자 확정 → 다음 선수 소개 · 팀 동점 시 ACE전';$('#team-status').textContent=retired?'테스트 기록 삭제 완료':state.ended?'강제종료됨':busy?'선수 소개·승자 발표 중':waiting?'다음 라운드 시작 대기':T.pointDecision?.(state)?'포인트 집계 완료 · 결승 진출 팀 선택 대기':done?'경기 결과 확정':T.needsAce(state)?'팀 점수 동점 · ACE 선수 선택':phase==='racing'?'현재 경기 진행 중':phase==='selecting'?'각 팀 출전자 선택':'대진표에서 경기할 조를 선택하세요.';
 ['a','b','c'].forEach((key,i)=>{const team=m.teams[i],card=$('#team-'+key+'-name').closest('article');card.hidden=!team;if(!team)return;card.dataset.editTeam=team.id;$('#team-'+key+'-name').textContent=team.name;$('#team-'+key+'-score').textContent=(scores[i]??0)+(points?'점':'승');$('#team-'+key+'-members').innerHTML=team.members.map(p=>`<div class="team-member" data-edit-member="${esc(p.id)}"><span>${esc(p.withdrawn?'미출전':p.name)}</span></div>`).join('')+'<h4>경기별 팀 기록</h4>'+Array.from({length:team.members.length},(_,j)=>{const result=r.rankings?.[j],rank=result?.finishers.indexOf(i),label=points?(result?(rank>=0?(rank+1)+'위 · '+(3-rank)+'점':'이탈 · 0점'):'대기'):(r.results[j]===undefined?'대기':r.results[j]===i?'승리':'패배');return `<div class="team-member"><span>${j+1}경기</span><small>${label}</small></div>`;}).join('');});
 renderSelection();renderGameHistory();const racers=names(),showLineup=phase==='racing'||phase==='intro',gameNumber=Math.min(phase==='result'?Math.max(1,slot):slot+1,T.regulationCount(m));$('#member-label').textContent=m.ace||T.needsAce(state)||r.aces?'ACE MATCH':`조별 ${gameNumber} / ${T.regulationCount(m)}경기 · ${m.pushOut?'밀어내기':'출전 선수는 팀 자율'}`;$('#member-match').textContent=done?(champion?'최종 우승 · '+champion.name:points?'팀 포인트 합산 완료':'팀 승리 · '+m.teams[T.winner(state,m)].name):m.ace?'ACE전 현재 매치업':'현재 매치업';$('#team-current-lineup').style.setProperty('--racers',activeSides().length);$('#member-note').textContent=points?'도착한 팀 순서대로 선택 → 저장 · 출전 선수는 팀에서 결정':'개인 승수 합산 · 동점이면 ACE전';
 renderAceSelection(m,r,waiting);
 const disabled=busy||done||waiting||phase!=='racing'||state.ended;$('#team-result-buttons').style.setProperty('--racers',activeSides().length);$('#team-result-buttons').classList.toggle('readonly',audience);$('#team-result-buttons').innerHTML=m.teams.map((team,i)=>team&&activeSides().includes(i)?(points?`<div class="team-points-card" data-edit-team="${esc(team.id)}"><button data-point-pick="${i}" aria-disabled="${!!(disabled||audience||racers[i]?.withdrawn)}" ${disabled||audience||racers[i]?.withdrawn?'tabindex="-1"':''} class="${pointDraft.includes(i)?'picked':''}"><small data-edit-team="${team.id}">${i+1}레인 · ${esc(team.name)}</small><strong data-edit-team="${esc(team.id)}" data-edit-member="${esc(racers[i]?.id??'')}">${esc(showLineup?racers[i]?.name??'출전자 미정':done?'결과 확정':'출전자 미정')}</strong><small class="current-team-members">${team.members.map(p=>esc(p.withdrawn?'미출전':p.name)).join(' · ')}</small><span>${pointDraft.includes(i)?(pointDraft.indexOf(i)+1)+'위 · '+(3-pointDraft.indexOf(i))+'점':'도착 순위 선택'}</span></button></div>`:`<button data-award="${i}" data-edit-team="${esc(team.id)}" aria-disabled="${!!(disabled||audience)}" ${disabled||audience?'tabindex="-1"':''}><small data-edit-team="${team.id}">${i+1}레인 · ${esc(team.name)}</small><strong data-edit-team="${esc(team.id)}" data-edit-member="${esc(racers[i]?.id??'')}">${esc(showLineup?racers[i]?.name??'출전자 미정':done?'결과 확정':'출전자 미정')}</strong><small class="current-team-members">${team.members.map(p=>esc(p.name)).join(' · ')}</small><span>승자로 선택</span></button>`):'').join('');$('#team-result-buttons').querySelectorAll('[data-award]').forEach(b=>b.onclick=()=>{if(b.getAttribute('aria-disabled')==='true')return;if(confirm(b.textContent+'로 확정할까요?'))award(Number(b.dataset.award));});$('#team-result-buttons').querySelectorAll('[data-point-pick]').forEach(b=>b.onclick=()=>{if(b.getAttribute('aria-disabled')==='true')return;const side=Number(b.dataset.pointPick);pointDraft=pointDraft.includes(side)?pointDraft.filter(x=>x!==side):pointDraft.concat(side);render();});$('#team-points-confirm').hidden=!points;$('#team-points-clear').hidden=true;$('#team-points-confirm').textContent='저장';$('#team-points-confirm').disabled=disabled||audience;
 $('#team-intro').textContent=waiting?m.round+'R 시작 ▶':!state.teamIntroduced?.[m.index]?'팀 소개 ▶':phase==='racing'?'선수 소개 다시 보기':T.needsAce(state)?'ACE전 출전자 확인':slot>0?'다음 경기 시작 ▶':'출전자 선택';$('#team-intro').disabled=busy||done||!!state.ended;const nextIndex=T.nextIndex(state);$('#team-next').hidden=audience||!done||nextIndex===null||!!state.ended;$('#team-next').disabled=busy;$('#team-undo').disabled=busy||!state.history.length||!!state.ended;
 const restart=$('#team-restart-round');
 restart.hidden=audience||retired||waiting||!!state.ended;
 restart.disabled=busy;
 const format=$('#team-format');format.hidden=audience||retired||points||!!state.ended;format.disabled=busy||!!champion;format.textContent=waiting?'다음 라운드 경기 방식':'경기 방식 · '+(m.pushOut?'밀어내기':'토너먼트');
$('#team-rest').hidden=!waiting;$('#team-round-start').disabled=audience||busy||!!state.ended;renderPointDecision();$('#team-champion').hidden=!champion;$('#team-champion-name').textContent=champion?.name??'';
 const all=T.schedule(state),next=all.find(x=>x.index!==state.index&&T.ready(x)&&!awaitingSources(x,all)&&!T.complete(state,x));$('#team-next-list').innerHTML=next?`<span>${next.round}R · ${next.heat}조</span>${next.teams.filter(Boolean).map(t=>`<div data-edit-team="${esc(t.id)}"><h3>${esc(t.name)}</h3><p>출전자 미정</p></div>`).join('')}`:'<p>현재 경기 결과를 기다리고 있습니다.</p>';$('#team-total-scores').innerHTML=state.plan?.some(p=>p.type==='points')?'<h2>팀 누적 포인트</h2>'+T.standings(state).map(x=>`<div data-edit-team="${esc(x.team.id)}"><div><b>${esc(x.team.name)}</b><small>${x.team.members.map(p=>esc(p.withdrawn?'미출전':p.name)).join(' · ')}</small></div><strong>${x.points}점</strong></div>`).join(''):'';$('#team-bracket').hidden=true;renderDesk();renderTree();renderAdminDialog();
 }

 function renderAceSelection(match,record,waiting){
  const panel=$('#ace-selection');
  panel.hidden=audience||waiting||busy||!T.needsAce(state)||!!record.aces;
  if(panel.hidden)return;
  const fixed=T.pushOutAces(state,match);
  if(match.pushOut&&!fixed){panel.textContent='1·2경기의 승자 기록을 확인해주세요.';return;}
  const startButton='<button id="team-ace-start" class="primary">ACE전 시작 ▶</button>';
  panel.innerHTML=activeSides().map(i=>{
   const team=match.teams[i],title='<label data-edit-team="'+esc(team.id)+'">'+esc(team.name);
   if(fixed){
    const driver=team.members.find(p=>p.id===fixed[i]);
    return title+'<strong data-edit-member="'+esc(driver.id)+'">'+esc(driver.name)+'</strong></label>';
   }
   return title+' ACE<select data-ace="'+i+'"><option value="">출전자 선택</option>'+team.members.filter(p=>!p.withdrawn).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join('')+'</select></label>';
  }).join('')+startButton;
  $('#team-ace-start').onclick=()=>{
   if(audience||busy||state.ended)return;
   const ids=fixed??match.teams.map(()=>null);
   if(!fixed)panel.querySelectorAll('[data-ace]').forEach(x=>ids[Number(x.dataset.ace)]=x.value);
   if(!T.setAces(state,ids)){notify('각 팀의 ACE 선수를 확인해주세요.');return;}
   save();intro();
  };
 }

 function renderPointDecision(){
  const panel=$('#point-decision'),forceButton=$('#force-team-advance');
  const forced=!audience&&!busy?T.forcedDecision?.(state):null;
  forceButton.hidden=!forced;
  const ordinary=T.pointDecision?.(state);
  const force=!!(forceAdvance&&forced),d=force?forced:ordinary;
  panel.hidden=!d||busy||audience;
  if(panel.hidden)return;
  const final=d.final;
  const instructions=force
   ?final?'최종 우승 팀 1개를 선택하세요.':d.min===d.max?d.min+'개 팀을 선택하세요.':d.min+'~'+d.max+'개 팀을 선택하세요.'
   :d.slots+'개 팀을 선택하세요.';
  panel.replaceChildren();
  const heading=document.createElement('h2');
  heading.textContent=force?'팀 강제 진출':final?'최종 우승 팀 선택':d.qualifying?'결승 진출 팀 선택':'다음 라운드 진출 팀 선택';
  const note=document.createElement('p');
  note.textContent=instructions+(d.qualifying?' 선택한 팀은 결승으로, 나머지 팀은 다음 라운드로 갑니다.':' 누적 점수를 참고해 선택하세요.')+(force?' 남은 조 경기는 건너뛰고 저장된 점수는 보존합니다.':'');
  const rows=document.createElement('div');
  for(const row of d.rows){
   const label=document.createElement('label'),input=document.createElement('input');
   const name=document.createElement('span'),score=document.createElement('b');
   input.type='checkbox';input.value=row.team.id;name.textContent=row.team.name;score.textContent=row.points+'점';
   label.append(input,name,score);rows.append(label);
  }
  const confirmButton=document.createElement('button');
  confirmButton.type='button';confirmButton.className='primary';confirmButton.disabled=true;
  confirmButton.textContent=final?'우승 팀 확정':d.qualifying?'결승 진출 확정':'진출 팀 확정';
  panel.append(heading,note,rows,confirmButton);
  function selected(){return [...rows.querySelectorAll('input:checked')].map(x=>x.value);}
  function validCount(n){return force?n>=d.min&&n<=d.max:n===d.slots;}
  panel.onchange=()=>{confirmButton.disabled=!validCount(selected().length);};
  confirmButton.onclick=()=>{
   if(audience||busy||state.ended)return;
   const ids=selected();
   if(!validCount(ids.length))return;
   if(force&&!confirm(d.qualifying?'선택한 1팀을 결승에 올리고 남은 팀은 다음 라운드로 보낼까요?':'선택한 '+ids.length+'개 팀을 확정하고 남은 포인트 경기를 건너뛸까요?'))return;
   if(!T.chooseAdvancers(state,ids,{force})){notify('진출 팀을 다시 확인해주세요.');return;}
   forceAdvance=false;dismissedDialog='';
   const next=T.nextIndex(state);
   if(T.champion(state)){save();celebrate({});}
   else if(next!==null&&select(next))return;
   else{save();render();}
  };
 }
 $('#force-team-advance').onclick=()=>{
  if(audience||busy||!T.forcedDecision?.(state))return;
  forceAdvance=true;dismissedDialog='';renderPointDecision();renderAdminDialog();
 };

 $('#team-format').onclick=()=>{
  const button=$('#team-format');
  if(audience||retired||button.hidden||button.disabled)return;
  const m=current(),select=formatDialog.querySelector('select');
  formatDialog.querySelector('h2').textContent=(m.final?'최종 결승':m.round+'라운드')+' 경기 방식';
  select.value=m.pushOut?'pushout':'standard';
  formatDialog.querySelector('form').onsubmit=e=>{
   e.preventDefault();
   const enabled=select.value==='pushout';
   if(enabled===!!current().pushOut){formatDialog.close();return;}
   if(busy||state.ended)return;
   const change=T.setRoundPushOut(state,enabled);
   if(!change){notify('현재 라운드의 경기 방식을 변경할 수 없습니다.');return;}
   if(change.clearsResults&&!confirm('현재 라운드 결과를 초기화하고 새 방식으로 다시 시작할까요? 이전 라운드 기록은 유지됩니다.'))return;
   formatDialog.close();stop();state=change.state;phase='ready';
   dismissedDialog='';forceAdvance=false;pointDraft=[];draftKey='';
   save('round-format');render();
   if(state.startedRounds.includes(current().round))intro();
  };
  formatDialog.showModal();
 };
 $('#team-restart-round').onclick=()=>{
  const button=$('#team-restart-round');
  if(audience||retired||button.hidden||button.disabled)return;
  const restarted=T.restartRound(state);
  if(!restarted){notify('이 라운드를 재시작할 수 없습니다. 저장된 경기 결과를 확인해주세요.');return;}
  const label=current().final?'최종 결승':current().round+'라운드';
  if(!confirm(label+'의 결과와 출전자 선택을 지우고 첫 조부터 다시 시작할까요? 이전 라운드 기록은 유지됩니다.'))return;
  stop();state=restarted;phase='ready';
  pointDraft=[];draftKey='';dismissedDialog='';forceAdvance=false;
  save('restart-round');render();intro();
 };
 $('#team-intro').onclick=()=>{dismissedDialog='';if(!state.startedRounds.includes(current().round))$('#team-round-start').click();else if(T.needsAce(state)){if(record().aces)intro();else renderAdminDialog();}else if(!state.teamIntroduced?.[current().index]||phase==='racing')intro();else preparePlayers();};$('#team-points-clear').onclick=()=>{pointDraft=[];render();};$('#team-points-confirm').onclick=()=>{if(audience||busy||retired||state.ended||phase!=='racing')return;const racers=names(),detail={name:racers[pointDraft[0]]?.name,allDnf:pointDraft.length===0};const missing=current().teams.map((t,i)=>t&&!pointDraft.includes(i)?i:null).filter(i=>i!==null);if(!T.recordPoints(state,pointDraft,missing))return;phase='result';celebrate(detail);};$('#team-next').onclick=()=>{const next=T.nextIndex(state);if(next!==null)select(next);};$('#team-undo').onclick=()=>{if(audience||busy||!confirm('직전 개인 경기 결과를 되돌릴까요?'))return;stop();if(T.undo(state)){phase='ready';save();render();}};$('#team-round-start').onclick=()=>{if(audience||state.ended||busy)return;state.startedRounds.push(current().round);save();render();intro();};
 $('#team-force').onclick=()=>{if(audience||state.ended||!confirm('이 대회를 강제종료할까요?'))return;stop();state.presentation=null;state.ended={at:Date.now(),reason:'operator'};save('ended');if(fixture){localStorage.removeItem(key);localStorage.removeItem(key+'-music-settings-v1');}else S.finish(event.id);retired=S.isTest(event);render();notify(retired?'강제종료하고 테스트 기록을 삭제했습니다.':'강제종료했습니다. 경기 기록은 보존됩니다.');};
 $('#team-display').onclick=()=>{const url=new URL(location.href);url.searchParams.set('display','1');view=window.open(url.href,'arcade-team-audience');music.stop();save();};$('#team-fullscreen').onclick=()=>(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>notify('브라우저 전체 화면 기능을 이용해주세요.'));$('#team-audio').onclick=()=>music.unlock().then(()=>notify('소리 재생을 준비했습니다.')).catch(e=>notify(e.message));document.addEventListener('pointerdown',()=>music.unlock().catch(()=>{}),{once:true});
 setInterval(()=>{const m=current();if(state.startedRounds.includes(m.round)||!state.restEnds?.[m.round]||state.ended){voice?.cancel();return;}const end=state.restEnds[m.round],left=Math.max(0,Math.ceil((end-Date.now())/1000));$('#team-rest-clock').textContent=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0');voice?.tick(m.round+':'+end,left);},250);
 window.addEventListener('storage',e=>{if(e.key===S.KEY&&!fixture){const stored=S.getEvent(event.id);if(!stored||stored.endedAt){stop();state.ended={at:stored?.endedAt??Date.now()};retired=!stored;render();}}if(e.key===key&&audience&&e.newValue){try{const saved=JSON.parse(e.newValue);setTimeout(()=>{if((saved.transportRevision??0)>receivedRevision)receive({id:'storage-'+saved.transportRevision,state:saved,revision:saved.transportRevision});},120);}catch{}}});
 let pausedCapture=null;document.addEventListener('arcade-capture-start',()=>{presentation.pause();winnerPresentation.pause();pausedCapture=timers.map(t=>({fn:t.fn,ms:Math.max(0,t.at-Date.now())}));timers.forEach(t=>clearTimeout(t.id));timers=[];});document.addEventListener('arcade-capture-end',()=>{presentation.resume();winnerPresentation.resume();const pending=pausedCapture;pausedCapture=null;pending?.forEach(t=>schedule(t.fn,t.ms));});
 window.addEventListener('pageshow',e=>{if(e.persisted){stop();const saved=S.raceState(event);if(T.valid(saved))state=T.resumeQualification?.(saved)??saved;phase=['ready','selecting','intro','racing','result'].includes(state.viewPhase)?state.viewPhase:'ready';try{channel=new BroadcastChannel(key);channel.onmessage=e=>receive(e.data);}catch{}render();}});window.addEventListener('pagehide',()=>{stop();voice?.cancel();channel?.close();});
 window.ArcadeTeamContext?.create({getState:()=>state,busy:()=>busy,audience,save:()=>{pointDraft=[];draftKey='';save();render();},notify});
 function deskAdvance(){
  if(audience||busy||state.ended)return;
  if(T.complete(state,current())){$('#team-next').click();return;}
  $('#team-intro').click();
 }
 function deskUndo(){
  const last=state.history.at(-1),match=last&&T.schedule(state)[last.index];
  if(audience||busy||state.ended||!match||!confirm(match.round+'R '+match.heat+'조 '+((last.slot??0)+1)+'경기 결과 또는 진출 결정을 실행 취소할까요?'))return;
  stop();if(T.undo(state)){deskWinner=null;phase='ready';save();desk?.open('race');render();}
 }
 function deskReset(){
  if(audience||busy||state.ended||!confirm('대회를 처음부터 다시 시작할까요? 경기 결과와 진출 기록을 초기화합니다.'))return;
  const reset=T.initial({...event,heatSize:state.heatSize});
  reset.teams=structuredClone(state.teams);
  if(!T.valid(reset)){notify('편성 정보가 있어 대회를 초기화할 수 없습니다.');return;}
  stop();state=reset;deskWinner=null;phase='ready';save('restart-all');desk?.open('home');render();
 }
 function cancelCurrentForBack(){
  if(audience||state.ended)return false;
  const cancelled=structuredClone(state),index=cancelled.index;
  while(cancelled.history.at(-1)?.index===index){
   if(!T.undo(cancelled))return false;
  }
  if(cancelled.history.some(item=>item.index===index)){
   notify('다른 조 경기 결과가 뒤에 있어 먼저 직전 결과부터 되돌려야 합니다.');
   return false;
  }
  delete cancelled.duels[index];
  if(cancelled.teamIntroduced)delete cancelled.teamIntroduced[index];
  cancelled.presentation=null;
  if(!T.valid(cancelled)){notify('경기 기록을 확인해주세요. 취소를 적용하지 않았습니다.');return false;}
  stop();
  state=cancelled;
  deskWinner=null;
  pointDraft=[];
  phase='ready';
  desk.race();
  save();
  render();
  return true;
 }
 function renderDesk(){
  if(!desk)return;
  const all=T.schedule(state),match=current(),round=match.round,points=T.pointMode(state,match),waiting=!state.startedRounds.includes(round),ended=!!state.ended,complete=T.complete(state,match),last=state.history.at(-1),lastResult=state.history.findLast(item=>item.kind!=='point-choice'),lastMatch=all[last?.index];
  const previousMatch=all[lastResult?.index],previousRecord=state.duels[lastResult?.index];
  const previousRanks=previousRecord?.rankings?.[lastResult?.slot]?.finishers;
  const previousWinner=lastResult?.kind==='ace'?previousRecord?.aceWinner:previousRecord?.results?.[lastResult?.slot];
  const next=all.find(item=>item.index!==state.index&&item.index>state.index&&T.ready(item)&&!awaitingSources(item,all)&&!T.complete(state,item))??all.find(item=>item.index!==state.index&&T.ready(item)&&!awaitingSources(item,all)&&!T.complete(state,item));
  const previousSlot=T.slot(state,match)-1;
  const racers=phase==='result'?(record().lineups?.[previousSlot]??names()):names(),scores=T.matchScores(state,match),active=activeSides(),same=all.filter(m=>m.round===round&&(m.wave??1)===(match.wave??1));
  const rounds=Array.from({length:Math.max(state.plan?.length??0,...all.map(m=>m.round))},(_,i)=>{
   const number=i+1,group=all.filter(m=>m.round===number),done=group.length&&group.every(m=>T.complete(state,m)),winner=done?group.at(-1):null;
   return {round:number,label:group.some(m=>m.final)?'결승':number+'R',state:number===round?'live':done?'done':'pending',detail:number===round?(waiting?'시작 대기':match.heat+'조'):winner?(winner.teams[T.winner(state,winner)]?.name??'완료'):'대기'};
  });
  desk.render({round,rounds,presentationsEnabled:state.presentationsEnabled,match:match.final?'최종 결승':round+'라운드 · '+match.heat+'조',phase,busy,waiting,ended,complete,points,currentGroup:match.heat+'조',history:!!last,
   progress:same.length+'조 중 '+same.filter(m=>T.complete(state,m)).length+'조 완료',bracketTitle:points?'팀 포인트전 대진표':'팀 토너먼트 대진표',
   startLabel:phase==='selecting'?'출전자 선택':complete?'다음 경기':undefined,
   nextHeat:same.find(m=>m.index>state.index&&T.ready(m)&&!T.complete(state,m)),
   previous:previousMatch?{match:previousMatch.round+'라운드 · '+previousMatch.heat+'조',lanes:previousMatch.teams.map((team,index)=>{
    const place=previousRanks?.indexOf(index)??-1,winner=previousWinner===index;
    const player=lastResult.kind==='ace'?previousRecord?.aces?.[index]:previousRecord?.lineups?.[lastResult.slot]?.[index];
    return {index,name:player?.name??team?.name,selected:winner||place===0,note:previousRanks?(place>=0?(place+1)+'위 · '+(3-place)+'점':team?'이탈 · 0점':''):winner?'승자':team?.name};
   })}:null,
   lanes:active.map(index=>({index,name:racers[index]?.name??match.teams[index]?.name,teamId:match.teams[index]?.id,memberId:racers[index]?.id,canPick:!complete&&!!racers[index]&&!racers[index].withdrawn,
    selected:points?pointDraft.includes(index):deskWinner===index,note:(match.teams[index]?.name??'')+' · '+(scores[index]??0)+(points?'점':'승')+(pointDraft.includes(index)?' · '+(pointDraft.indexOf(index)+1)+'위':'')})),
   next:next?{label:next.heat+'조',names:next.teams.filter(Boolean).map(team=>team.name)}:null,followUp:!complete,canConfirm:points||deskWinner!==null,clock:()=>$('#team-rest-clock').textContent,
   final:match.final,champion:T.champion(state)?.name,manageUrl:!fixture?'index.html?event='+encodeURIComponent(event.id)+'#draw':null,settings:{minutes:Math.max(0,Number(localStorage.getItem('arcade-rest-minutes-v1')??5)),volume:Math.round(music.settings.volume*100),music:music.settings.enabled},format:points?'팀 포인트전':match.pushOut?'밀어내기':'팀 토너먼트',recovery:[
    {action:'format',label:'경기 방식 변경',disabled:points},
    {action:'restart',label:'현재 라운드 재시작',disabled:waiting},
    {action:'restartAll',label:'대회 처음부터 다시 시작'},
    {action:'undo',label:lastMatch?'실행 취소 · '+lastMatch.round+'R '+lastMatch.heat+'조 '+((last.slot??0)+1)+'경기':'실행 취소',disabled:!last},
    ...(T.forcedDecision?.(state)?[{action:'forceTeam',label:'팀 강제 진출'}]:[]),{action:'force',label:'강제종료'}]});
 }
 if(window.ArcadeRaceDesk?.enabled){
  document.querySelector('.team-tree-scroll').append($('#team-game-history'));
  desk=ArcadeRaceDesk.create({audience,actions:{layout:()=>requestAnimationFrame(renderTree),togglePresentation:()=>{if(busy)return;state.presentationsEnabled=state.presentationsEnabled===false;renderDesk();save();},cancelCurrent:cancelCurrentForBack,selectHeat:index=>{if(index!==state.index)select(index,false);},start:()=>{if(phase==='racing')renderDesk();else deskAdvance();},advance:deskAdvance,skip:()=>presentation.finish(),cancel:()=>desk.open('bracket'),
   pick:index=>{if(audience||busy||phase!=='racing'||state.ended)return;if(T.pointMode(state,current()))$('[data-point-pick="'+index+'"]')?.click();else{deskWinner=deskWinner===index?null:index;renderDesk();}},
   clearPicks:()=>$('#team-points-clear').click(),
   confirm:()=>{if(T.pointMode(state,current())){
    const missing=activeSides().filter(side=>!pointDraft.includes(side));
    if(!missing.length||confirm('미선택 팀 '+missing.length+'곳을 이탈(0점)로 확정할까요?'))$('#team-points-confirm').click();
   }else if(deskWinner!==null)award(deskWinner);},
   audio:()=>$('#team-audio').click(),setting:(name,value)=>{if(audience||state.ended)return;if(name==='minutes')localStorage.setItem('arcade-rest-minutes-v1',String(value));else music.update(name==='volume'?{volume:value/100}:{enabled:value});save('settings');renderDesk();},restartTimer:()=>{if(audience||state.ended||state.startedRounds.includes(current().round))return;state.restEnds??={};state.restEnds[current().round]=Date.now()+Number(localStorage.getItem('arcade-rest-minutes-v1')??5)*60000;save();render();},undo:deskUndo,restart:()=>$('#team-restart-round').click(),restartAll:deskReset,forceTeam:()=>$('#force-team-advance').click(),format:()=>$('#team-format').click(),force:()=>$('#team-force').click(),fullscreen:()=>$('#team-fullscreen').click(),audience:()=>$('#team-display').click()}});
 }
 window.addEventListener('resize',renderTree);window.ArcadeCaptureView=()=>view; render();restorePresentation();if(audience&&opener)opener.postMessage({arcadeTeamReady:true},location.origin);
})();
