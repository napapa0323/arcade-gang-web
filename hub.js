(() => {
 'use strict';
 const S=TournamentStore,$=s=>document.querySelector(s),esc=S.escapeHTML;
 let current=null,page='home',toastTimer,planChanged=false;
 function toast(message,error=false){$('#toast').textContent=message;$('#toast').classList.toggle('error',error);$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3500);}
 function attempt(fn){try{return fn();}catch(e){toast(e.message,true);return null;}}
 function event(){current=current?S.getEvent(current.id):S.active();return current;}
 function canChangeRoster(){const e=event();if(!e)return false;if(S.hasResults(e))throw Error('경기 진행 화면의 참가자 관리에서 추가·수정·삭제해주세요.');if(e.rounds&&!confirm('명단을 바꾸면 기존 대진표를 다시 생성해야 합니다. 계속할까요?'))return false;return true;}
 const stages=['home','register','draw','results'];
 function numbered(e){
  return !!e && /^테스트\s*\d+$/.test(e.title) && !e.endedAt && (!e.rounds || !S.hasResults(e));
 }
 function demoLink(e,step){
  return (step==='resume'&&e.studio?'control':'studio')+'?event='+encodeURIComponent(e.id)+(step==='draw'?'#rules':'');
 }
 function route(next,fromHistory=false){
  if(next==='ready')next='draw';
  if(!stages.includes(next))next='home';
  if(next!=='home'&&!event()){toast('대회를 먼저 선택해주세요.');next='home';}
  if((next==='register'||next==='draw')&&numbered(current)){
   const dest=demoLink(current,next);
   if(fromHistory)location.replace(dest);else location.assign(dest);
   return;
  }
  page=next;
  document.querySelectorAll('[data-page]').forEach(el=>el.hidden=el.dataset.page!==page);
  document.querySelectorAll('.steps [data-go]').forEach((button,index)=>{
   const active=button.dataset.go===page;
   button.classList.toggle('active',active);
   button.classList.toggle('done',index<stages.indexOf(page));
   button.disabled=index>0&&!current;
   if(active)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');
  });
  const url=new URL(location.href);
  url.hash=page;
  if(page==='home')url.searchParams.delete('event');
  else url.searchParams.set('event',current.id);
  if(url.href!==location.href)(fromHistory?history.replaceState:history.pushState).call(history,null,'',url);
  render();
  window.scrollTo({top:0,behavior:'instant'});
 }
 function followLocation(){
  const id=new URLSearchParams(location.search).get('event');
  if(id)current=S.getEvent(id)??S.active();
  route(location.hash.slice(1)||'home',true);
 }
 function readRace(e){
  if(!e.bracketId)return null;
  const race=S.raceState(e);
  const model=e.teamSettings?ArcadeTeams:RaceModel;
  return race&&model.valid(race)?race:null;
 }
 function winnerName(e,race){
  if(!race)return null;
  if(e.teamSettings)return ArcadeTeams.champion(race)?.name??null;
  const name=RaceModel.champion(race);
  return name?(race.aliases?.[name]??name):null;
 }
 function raceLink(e){return 'live.html?event='+encodeURIComponent(e.id);}
 function resultRows(e,race){
  if(!race)return [];
  if(e.teamSettings){
   const T=ArcadeTeams;
   return T.schedule(race).flatMap(match=>{
    const record=race.duels?.[match.index],points=T.pointMode(race,match);
    if(!record?.results?.length&&!record?.rankings?.length)return [];
    const names=match.teams.filter(Boolean).map(team=>team.name);
    const scores=T.matchScores(race,match);
    const winner=T.winner(race,match);
    const totals=match.teams.flatMap((team,lane)=>team?[team.name+' '+(scores[lane]??0)+(points?'점':'승')]:[]);
    if(!points&&winner!==null&&match.teams[winner])totals.push('승리 '+match.teams[winner].name);
    return [[match.round+'R · '+match.heat+'조'+(match.ace?' · ACE전':''),names.join(' · '),totals.join(' / ')]];
   });
  }
  const alias=name=>race.aliases?.[name]??name;
  return RaceModel.getSchedule(race).flatMap(match=>{
   if(race.winners[match.index]===undefined)return [];
   const names=match.lanes.filter(Boolean).map(alias);
   const winner=match.lanes[race.winners[match.index]];
   const rankings=race.rankings?.[match.index]??[];
   const outcome=match.type==='points'?(rankings.map((lane,i)=>(i+1)+'위 '+alias(match.lanes[lane])+' '+((race.pointValues??[3,2,1])[i])+'점').join(' · ')||'완주자 없음'):winner?'승자 '+alias(winner):'결과 확정';
   return [[match.round+'R · '+match.wave+'차 · '+match.heat+'조',names.join(' · '),outcome]];
  });
 }
 function renderResults(e){
  const race=readRace(e),winner=winnerName(e,race),rows=resultRows(e,race);
  const points=race?(e.teamSettings?ArcadeTeams.standings(race):RaceModel.standings(race)).filter(row=>row.played>0):[];
  let previousPoints,rank=0;
  $('#point-results').hidden=!points.length;
  $('#point-result-rows').innerHTML=points.map((row,index)=>{
   if(row.points!==previousPoints)rank=index+1;
   previousPoints=row.points;
   const name=e.teamSettings?row.team.name:race.aliases?.[row.name]??row.name;
   return '<tr><td>'+rank+'위</td><td>'+esc(name)+'</td><td>'+row.points+'점</td></tr>';
  }).join('');
  $('#results-meta').textContent=e.title+' · '+e.date+' · '+e.raceClass;
  $('#result-status').textContent=winner?'최종 우승':e.endedAt?'종료된 대회':rows.length?'경기 진행 중':'경기 시작 전';
  $('#result-winner').textContent=winner??(rows.length?rows.length+'개 경기 기록':'확정된 경기 기록 없음');
  $('#result-summary').classList.toggle('has-winner',!!winner);
  const live=$('#results-live');live.hidden=!e.rounds||(!winner&&e.endedAt);live.href=raceLink(e);live.textContent=winner?'경기 운영 다시 열기 →':'경기 운영으로 돌아가기 →';
  $('#result-rows').innerHTML=rows.length?rows.map(row=>'<tr>'+row.map(cell=>'<td>'+esc(cell)+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="3">기록된 경기가 없습니다.</td></tr>';
 }
 function renderEvents(){
  const events=S.list();
  $('#event-list').innerHTML=events.length?events.map(e=>{
   const race=readRace(e),winner=winnerName(e,race),finished=!!winner||!!e.endedAt;
   const status=winner?'완료 · '+winner:e.endedAt?'종료':race?'경기 진행 중':e.rounds?'경기 준비 완료':'참가 접수 중';
   const target=finished?'results':e.rounds?'live':'register';
   return `<article class="session-card"><div><span class="session-state">${esc(status)}</span><h3>${esc(e.title)}</h3><small>${esc(e.date)} · ${esc(e.raceClass)} · ${e.players.length}명</small></div><button data-activate="${esc(e.id)}" data-target="${target}">${finished?'결과 보기 →':'이어서 진행 →'}</button></article>`;
  }).join(''):'<p class="session-empty">등록된 대회가 없습니다.</p>';
 }
 function presentedRounds(e){if(e.teamSettings){const saved=S.raceState(e),s=ArcadeTeams.valid(saved)?saved:ArcadeTeams.initial(e),all=ArcadeTeams.schedule(s);return Array.from({length:e.plan?.length??Math.max(...all.map(m=>m.round))},(_,r)=>all.filter(m=>m.round===r+1&&!m.ace&&(m.wave??1)===1).map(m=>Array.from({length:3},(_,i)=>m.teams[i]?.name??(m.sources[i]!==null&&m.sources[i]!==undefined?'승자 대기':null))));}if(!e.plan){const saved=S.raceState(e);return(saved?.printed??e.rounds).map(r=>r.map(h=>h.map(n=>saved?.aliases?.[n]??n)));}const saved=S.raceState(e),s=saved&&RaceModel.valid(saved)?saved:RaceModel.initial(e),all=RaceModel.getSchedule(s);return e.plan.map((p,r)=>all.filter(m=>m.round===r+1&&m.wave===1&&!m.cancelled).map(m=>m.lanes.map(n=>s.aliases?.[n]??n)));}
 function roundTables(e){return presentedRounds(e).map((heats,r)=>`<section class="round-preview"><h3>${r+1}R <span>ROUND 0${r+1}</span></h3><table><thead><tr><th>조</th><th>1레인</th><th>2레인</th><th>3레인</th></tr></thead><tbody>${heats.length?heats.map((lanes,g)=>`<tr><td>${String(g+1).padStart(2,'0')}</td>${lanes.map(n=>`<td class="${n?'':'empty'}">${n?esc(n):'—'}</td>`).join('')}</tr>`).join(''):'<tr><td colspan=4>앞 라운드 진출자 확정 후 편성됩니다.</td></tr>'}</tbody></table></section>`).join('');}
 function renderPreviousRosters(){
  const container=$('#bulk-source'),select=$('#bulk-source-event');
  const selected=select.value;
  const sources=S.list().filter(e=>e.id!==current?.id&&e.players?.length)
   .sort((a,b)=>b.date.localeCompare(a.date));
  container.hidden=!sources.length||!!current?.endedAt||S.hasResults(current);
  select.replaceChildren();
  for(const source of sources){
   const option=document.createElement('option');option.value=source.id;
   option.textContent=source.date+' · '+source.title+' · '+source.players.length+'명';
   select.append(option);
  }
  select.value=sources.some(source=>source.id===selected)?selected:sources[0]?.id??'';
 }
 function previousRosterNames(event){
  const race=S.raceState(event);
  if(race?.teams?.length)return race.teams.flatMap(team=>team.members.map(player=>player.name));
  return event.players.map(player=>race?.aliases?.[player.name]??player.name);
 }
 $('#load-previous-roster').onclick=()=>attempt(()=>{
  const target=event(),source=S.getEvent($('#bulk-source-event').value);
  if(!target||!source||target.id===source.id||target.endedAt||S.hasResults(target))return;
  const input=$('#bulk-names');
  const currentNames=input.value.split(/\r?\n/).map(S.cleanName).filter(Boolean);
  const seen=new Set([...target.players.map(p=>p.name),...currentNames].map(name=>name.toLocaleLowerCase()));
  const added=[];
  for(const value of previousRosterNames(source)){
   const name=S.cleanName(value),key=name.toLocaleLowerCase();
   if(name&&!seen.has(key)){added.push(name);seen.add(key);}
  }
  if(!added.length){toast('새로 불러올 이름이 없습니다.');return;}
  input.value=currentNames.concat(added).join('\n');
  toast(added.length+'명을 불러왔습니다. 이름을 확인한 뒤 참가 접수를 눌러주세요.');
  input.focus();
 });
 function renderRoster(){if(!current)return;renderPreviousRosters();const term=$('#roster-search').value.trim().toLocaleLowerCase(),players=current.players.map((p,i)=>({...p,number:i+1})).filter(p=>p.name.toLocaleLowerCase().includes(term));const locked=S.hasResults(current)||!!current.endedAt;$('#roster-list').innerHTML=players.length?players.map(p=>`<div class="roster-row"><span class="roster-no">${String(p.number).padStart(2,'0')}</span><div><strong>${esc(p.name)}</strong></div><button data-remove="${p.id}" aria-label="${esc(p.name)} 접수 취소" ${locked?'disabled':''}>삭제</button></div>`).join(''):`<div class="roster-empty">${term?'일치하는 참가자가 없습니다.':'아직 접수된 선수가 없습니다.<br>첫 번째 레이서의 이름을 남겨주세요.'}</div>`;$('#player-count').textContent=current.players.length;$('#roster-count').textContent=String(current.players.length).padStart(2,'0');$('#to-draw').disabled=current.players.length<3;document.querySelector('#register-event-name').innerHTML=esc(`${current.title} · ${current.date} · ${current.raceClass}`)+(locked?` <a href="live.html?event=${encodeURIComponent(current.id)}" style="color:var(--cyan)">경기 운영에서 참가자 추가·수정하기 ↗</a>`:'');$('#player-name').disabled=locked;$('#player-form button').disabled=locked;$('#add-bulk').disabled=locked;}
 function render(){event();if(page==='home'){renderEvents();return;}if(page==='results'&&current){renderResults(current);return;}if(!current)return;$('#register-event-name').textContent=`${current.title} · ${current.date} · ${current.raceClass}`;renderRoster();if(page==='draw'){renderPlan();window.ArcadeTeamSetup?.render(current);$('#event-tools').hidden=!!current.endedAt||!!winnerName(current,readRace(current));const locked=S.hasResults(current)||!!current.endedAt;$('#draw-event-name').textContent=`${current.title} · ${current.players.length}명 접수 완료`;$('#draw-count').textContent=current.players.length;document.querySelector('#draw-empty p').innerHTML=current.teamSettings?'기본 3개 팀이 한 조에서 대결합니다. 각 팀원이 출전한 경기의 승수를 합산하고, 최다 승수가 같은 팀끼리 ACE전을 진행합니다.':current.plan?'첫 라운드의 조를 편성합니다.<br>다음 라운드는 실제 진출자가 확정된 뒤 편성됩니다.':'각 라운드마다 3인조·2인조로 편성합니다.<br>라운드 진출자는 이후 라운드에서 빠집니다.';document.querySelector('.draw-actions p').textContent=current.teamSettings?'팀별 참가자와 개인 대진을 확인해주세요. 승리 팀이 다음 단계로 올라갑니다.':current.plan?'첫 라운드 출전 선수와 레인을 확인해주세요. 이후 조는 진출자가 결정된 뒤 편성됩니다.':'접수한 이름 그대로 편성했습니다. 선수 이름과 레인을 확인해주세요. 3개 라운드에서 각 선수는 각 레인에 한 번씩 배치됩니다.';document.querySelectorAll('.settings-strip strong')[1].textContent=current.teamSettings?(current.plan?.some(p=>p.type==='points')?'팀 포인트전 · 운영자 진출 선택':'팀 토너먼트 · ACE전'):current.plan?current.plan.length+'개 라운드':'토너먼트 3R';document.querySelectorAll('.settings-strip strong')[2].textContent=current.teamSettings?'팀원별 대진 + 동점 ACE전':current.plan?'라운드별 진출자 재편성':'3라운드 · 각 레인 1회';document.querySelectorAll('.settings-strip strong')[3].textContent=current.teamSettings?'승리 팀 진출':current.plan?'설정한 인원만 다음 라운드 진출':'라운드별 1명 → 3인 결승';$('#draw-empty').hidden=!!current.rounds;$('#generated-view').hidden=!current.rounds;$('#generate').disabled=current.players.length<3||locked;$('#regenerate').disabled=locked;$('#draw-lock-note').textContent=locked?'이미 경기 결과가 있어 명단·대진표 변경이 잠겨 있습니다.':'추첨 후에도 경기 결과가 확정되기 전에는 다시 편성할 수 있습니다.';if(current.rounds)$('#draw-rounds').innerHTML=roundTables(current);}}
 document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>attempt(()=>route(b.dataset.go)));
 $('#event-form').onsubmit=e=>{e.preventDefault();attempt(()=>{current=S.create({title:$('#event-title').value,date:$('#event-date').value,raceClass:$('#event-class').value});$('#receipt').textContent=current.players.length?'테스트 선수 '+current.players.length+'명을 자동 접수했습니다.'+(current.players.length<3?' 대진표는 3명부터 만들 수 있습니다.':''):'이름을 입력하고 접수 완료를 눌러주세요.';$('#receipt').className='receipt';route('register');$('#player-name').focus();});};
 $('#event-list').onclick=e=>{
  const button=e.target.closest('[data-activate]');
  if(!button)return;
  attempt(()=>{
   current=S.activate(button.dataset.activate);
   if(numbered(current))location.href=demoLink(current,'resume');
   else if(button.dataset.target==='live')location.href=raceLink(current);
   else route(button.dataset.target);
  });
 };

 $('#player-form').onsubmit=e=>{e.preventDefault();try{const name=S.validateName($('#player-name').value,current.players);if(!canChangeRoster())return;current=S.addPlayers(current.id,[name]);$('#player-name').value='';$('#receipt').className='receipt success';$('#receipt').textContent=`${name}님, 참가 접수가 완료됐습니다. 트랙에서 만나요!`;renderRoster();$('#player-name').focus();}catch(error){$('#receipt').className='receipt error';$('#receipt').textContent=error.message;$('#player-name').focus();}};
 $('#add-bulk').onclick=()=>attempt(()=>{const names=$('#bulk-names').value.split(/\r?\n/).map(S.cleanName).filter(Boolean);if(!names.length)throw Error('한 줄에 한 명씩 이름을 입력해주세요.');if(!canChangeRoster())return;current=S.addPlayers(current.id,names);$('#bulk-names').value='';renderRoster();toast(`${names.length}명의 참가 접수를 완료했습니다.`);});
 $('#roster-list').onclick=e=>{const b=e.target.closest('[data-remove]');if(!b)return;attempt(()=>{const player=current.players.find(p=>p.id===b.dataset.remove);if(!player||!confirm(`${player.name}님의 접수를 취소할까요?`))return;if(!canChangeRoster())return;current=S.removePlayer(current.id,player.id);renderRoster();});};
 $('#roster-search').oninput=renderRoster;$('#to-draw').onclick=()=>attempt(()=>route('draw'));
 function readPlan(){return [...document.querySelectorAll('[data-plan-type]')].map((x,i)=>({type:x.value,advance:Number(document.querySelector(`[data-plan-advance="${i}"]`)?.value??1)}));}
 function defaultPlan(count=5){return Array.from({length:count},(_,i)=>({type:i<count-2?'points':'knockout',advance:1}));}
 function planRows(plan=null){const count=Number($('#plan-count').value);
 const values=Array.from({length:count},(_,i)=>plan?.[i]??defaultPlan(count)[i]);$('#plan-rows').innerHTML=values.map((p,i)=>`<div class="plan-row"><b>${i+1}R</b><select data-plan-type="${i}" aria-label="${i+1}R 경기 방식"><option value="knockout" ${p.type==='knockout'?'selected':''}>토너먼트</option><option value="points" ${p.type==='points'?'selected':''}>포인트전</option></select>${p.type==='points'&&(i===count-1||values[i+1].type==='points')?`<span class="points-round-note">${i===count-1?'최종 누적 총점으로 결정':'전원 다음 라운드 참가 · 점수 누적'}</span>`:`<label>${p.type==='points'?'포인트전 합산 후 진출':i===count-1?'최종 우승':'다음 라운드 진출'} <input data-plan-advance="${i}" aria-label="${i+1}R 진출 인원" type="number" min="1" max="64" value="${i===count-1?1:p.advance}" ${i===count-1?'disabled':''}> ${current?.teamSettings?'팀':'명'}</label>`}</div>`).join('');document.querySelectorAll('[data-plan-type]').forEach(select=>select.onchange=()=>{planRows(readPlan());markPlanChanged();});}
 function renderPlan(){planChanged=false;const e=current;$('#confirm-bracket').disabled=false;document.querySelector('#plan-mode option[value=legacy]').textContent=e.teamSettings?'팀 토너먼트 · 승리 팀 진출':'기존 토너먼트 · 3R에서 각 1명 진출 → 3인 결승';$('#plan-mode').value=e.plan?'custom':'legacy';$('#custom-plan').hidden=!e.plan;$('#plan-count').querySelectorAll('[data-old-count]').forEach(x=>x.remove());if(e.plan&&(e.plan.length<3||e.plan.length>10)){const opt=document.createElement('option');opt.value=String(e.plan.length);opt.textContent='기존 '+e.plan.length+'개 라운드';opt.disabled=true;opt.dataset.oldCount='1';$('#plan-count').append(opt);}$('#plan-count').value=String(e.plan?.length??5);planRows(e.plan);const locked=S.hasResults(e)||!!e.endedAt;document.querySelectorAll('.round-plan-settings input,.round-plan-settings select,.round-plan-settings button').forEach(x=>x.disabled=locked||x.hasAttribute('data-plan-advance')&&Number(x.dataset.planAdvance)===Number($('#plan-count').value)-1);$('#plan-saved-note').textContent=locked?'진행된 대회는 경기 방식을 변경할 수 없습니다.':'직접 설정 기본: 5개 라운드 · 포인트전 3R + 토너먼트 2R';}
 function markPlanChanged(){
  planChanged=true;
  $('#confirm-bracket').disabled=!!current.rounds;
  $('#plan-saved-note').textContent='대진표 추첨 시 새 경기 방식이 적용됩니다.';
 }
 $('#plan-mode').onchange=()=>{
  $('#custom-plan').hidden=$('#plan-mode').value==='legacy';
  const saved=current.plan?.length>=3&&current.plan.length<=10?current.plan:null;
  $('#plan-count').value=String(saved?.length??5);
  planRows(saved);
  markPlanChanged();
 };
 $('#plan-count').onchange=()=>{planRows(readPlan());markPlanChanged();};
 $('#plan-rows').addEventListener('input',event=>{if(event.target.matches('input'))markPlanChanged();});
 function generate(){
  attempt(()=>{
   const e=event();
   if(!e)return;
   if(e.rounds&&!confirm('현재 대진표를 다시 추첨할까요?'))return;
   const options=planChanged?{plan:$('#plan-mode').value==='legacy'?null:readPlan()}:undefined;
   current=S.generate(e.id,options);
   render();
   toast('대진표 추첨을 완료했습니다.');
  });
 }
 $('#end-selected-event').onclick=()=>attempt(()=>{
  const e=event();
  if(!e||e.endedAt||winnerName(e,readRace(e))||!confirm('‘'+e.title+'’ 대회를 강제종료할까요?'))return;
  current=S.finish(e.id);
  route(S.getEvent(e.id)?'results':'home');
 });
 $('#generate').onclick=generate;
 $('#regenerate').onclick=generate;
 $('#confirm-bracket').onclick=()=>attempt(()=>{
  const e=event();
  if(e?.rounds&&!planChanged)location.href=raceLink(e);
 });
 function backup(){attempt(()=>{const e=event();if(!e)return;const data={event:e,race:S.raceState(e),exportedAt:new Date().toISOString()},blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`ARCADE_GANG_${e.date}_${e.id.slice(0,8)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});}
 $('#export-results').onclick=backup;
 document.addEventListener('arcade-team-config-saved',()=>attempt(render));
 for(const name of ['popstate','pageshow','hashchange'])window.addEventListener(name,()=>attempt(followLocation));
 window.addEventListener('storage',e=>{if(e.key===S.KEY||current&&e.key===S.raceKey(current))attempt(render);});
 const now=new Date(),localDate=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
 $('#event-date').value=localDate;
 attempt(()=>{current=S.active();followLocation();});
})();
