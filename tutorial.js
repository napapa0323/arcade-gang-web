window.ogPractice=new URLSearchParams(location.search).get('tutorial')==='1'
if(window.ogPractice){
 const home=location.pathname==='/'||location.pathname.endsWith('/index.html')
 if(home)sessionStorage.removeItem('og-tutorial')
 window.addEventListener('DOMContentLoaded',()=>{
  const q=x=>document.querySelector(x)
  const spot=document.createElement('div'),card=document.createElement('div')
  spot.id='spot';spot.setAttribute('aria-hidden','true')
  card.id='coach';card.setAttribute('role','region');card.setAttribute('aria-label','경기 운영 튜토리얼')
  card.innerHTML='<div id="coachTop"><span></span><button type="button" id="endGuide">연습 종료 ×</button></div><div aria-live="polite"><h2></h2><p id="coachText"></p></div><div id="coachBottom"><span><i></i></span><b>강조된 곳을 누르세요</b><button type="button" id="advanceGuide">다음</button></div>'
  const advance=card.querySelector('#advanceGuide')
  function leave(){sessionStorage.removeItem('og-tutorial');location.replace('/')}
  card.querySelector('#endGuide').onclick=leave
  if(q('#learn'))q('#learn').hidden=true
  let target,allowed,after,layoutFrame,token=0
  const viewport=window.visualViewport
  function layout(){
   if(!target?.isConnected)return
   const r=target.getBoundingClientRect(),w=viewport?.width||innerWidth,top=viewport?.offsetTop||0,bottom=top+(viewport?.height||innerHeight)
   Object.assign(spot.style,{left:(r.left-5)+'px',top:(r.top-5)+'px',width:(r.width+10)+'px',height:(r.height+10)+'px'})
   const cw=card.offsetWidth
   let x=Math.max(12,Math.min(w-12-cw,r.left+r.width/2-cw/2))
   const below=bottom-r.bottom-30,above=r.top-top-30
   const side=r.right+cw+32<w?1:r.left>cw+32?-1:0
   const beside=side&&Math.max(below,above)<235
   if(beside)x=side===1?r.right+18:r.left-cw-18
   card.style.maxHeight=Math.max(96,beside?bottom-top-26:Math.max(below,above))+'px'
   const h=card.offsetHeight
   let y=beside?r.top+r.height/2-h/2:below>=h||below>=above?r.bottom+16:r.top-16-h
   Object.assign(card.style,{left:x+'px',top:Math.max(top+10,Math.min(y,bottom-h-10))+'px'})
  }
  function schedule(){cancelAnimationFrame(layoutFrame);layoutFrame=requestAnimationFrame(layout)}
  for(const source of [window,viewport])if(source){source.addEventListener('resize',schedule);source.addEventListener('scroll',schedule,true)}
  function step(stage,selector,title,body,act,button,allow){
   const node=typeof selector==='string'?q(selector):selector
   if(!node){leave();return}
   target=node;after=act;allowed=allow||(!button?node:null)
   const host=q('dialog[open]')||document.body
   if(card.parentNode!==host)host.append(spot,card)
   card.querySelector('#coachTop span').textContent='연습 중　'+['대회 만들기','참가 접수','경기 방식','경기 진행','수정과 복구','실전 준비'][stage-1]+'　'+stage+'/6'
   card.querySelector('h2').textContent=title;card.querySelector('p').textContent=body
   card.querySelector('i').style.width=stage/6*100+'%'
   advance.hidden=!button;advance.disabled=false;advance.textContent=button||'다음'
   card.querySelector('#coachBottom b').hidden=!!button
   advance.onclick=()=>{if(target===node)act()}
   card.scrollTop=0
   const id=++token
   if(node.matches('button,input,select'))node.setAttribute('aria-describedby','coachText')
   if(document.activeElement?.matches('input,select')&&document.activeElement!==node)document.activeElement.blur()
   node.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'})
   layout();schedule()
   for(const t of [180,500])setTimeout(()=>{if(id===token)layout()},t)
  }
  function guard(e){
   if(card.contains(e.target))return
   if(e.type==='contextmenu'||!allowed?.contains(e.target)){
    e.preventDefault();e.stopImmediatePropagation()
    if(e.type==='click'){target?.scrollIntoView({block:'center',behavior:'instant'});schedule()}
    return
   }
   if(e.type==='click'&&allowed.matches('.kind')&&!e.target.closest('button'))return
   if(e.type==='click'&&advance.hidden&&after){
    const run=after,id=token
    setTimeout(()=>{if(id===token)run()},0)
   }
  }
  for(const event of ['click','contextmenu','pointerdown'])document.addEventListener(event,guard,true)
  document.addEventListener('keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();leave();return}
   if(e.key==='Tab'){
    const items=[...(allowed?[allowed,...allowed.querySelectorAll('input,button,select')]:[]),advance,card.querySelector('#endGuide')].filter(n=>n.matches('button,input,select')&&!n.disabled&&!n.hidden)
    e.preventDefault();items[(items.indexOf(e.target)+(e.shiftKey?-1:1)+items.length)%items.length]?.focus();return
   }
   if(card.contains(e.target))return
   if(e.key==='Enter'&&!e.isComposing&&e.target.matches('input')){
    e.preventDefault();e.stopImmediatePropagation();if(!advance.hidden)advance.click();return
   }
   if(!allowed?.contains(e.target)||e.ctrlKey&&!e.target.matches('input')){e.preventDefault();e.stopImmediatePropagation()}
  },true)
  function titleStep(){
   const field=q('#event-title')
   field.value='오갱 연습전'
   step(1,field,'대회 이름부터 정해요','연습 기록은 실제 대회에 저장되거나 전광판에 나오지 않습니다. 이름을 바꾸거나 예시를 그대로 사용하세요.',()=>{
    if(!field.value.trim())field.value='오갱 연습전'
    step(1,'#new button','대회 만들기를 누르세요','날짜는 오늘로 설정됐습니다. 실전에서는 날짜와 종목을 확인한 뒤 대회를 만드세요.',null)
   },'이름 확인',field)
  }
  function entry(){
   if(q('#names li'))return registered()
   let input=q('#nick')
   step(2,input,'첫 참가자의 닉네임을 입력하세요','예를 들어 ‘오갱’이라고 입력하세요. 실전에서도 한 명씩 추가하거나 명단 편집으로 여러 명을 한 번에 등록합니다.',()=>{
    if(!input.value.trim()){input.value='오갱'}
    step(2,'#add','참가자 추가를 누르세요','명단에 닉네임이 들어갑니다. 나머지 연습 선수는 자동으로 채워 드립니다.',()=>{
     if(!q('#names li'))return entry()
     window.fillPractice();registered()
    })
   },'입력 확인',input)
   advance.textContent='예시 사용'
   input.oninput=()=>{advance.textContent=input.value.trim()?'입력 확인':'예시 사용'}
  }
  function registered(){
   step(2,'#next','경기 방식 선택으로 이동하세요','참가자 12명이 준비됐습니다. 실전에서는 명단과 인원수를 확인한 뒤 이 버튼을 누르세요.',null)
  }
  function rules(){
   step(3,'.kind','개인전 또는 팀전을 누르세요','개인전은 선수 한 명씩, 팀전은 두 명이 한 팀으로 출전합니다. 연습하고 싶은 쪽을 선택하세요.',()=>{
    const team=q('#pair').classList.contains('picked')
    const choose=()=>step(3,'#preset','경기 방식을 고르세요','기본은 1~3R 포인트 합산 후 4~5R 토너먼트입니다. 승자만 고르는 연습은 토너먼트를 선택하세요.',()=>{
     step(3,'#next',team?'팀명과 팀원을 확인하세요':'대진표를 생성하세요',team?'다음 화면에서 팀명과 두 선수의 조합을 확인합니다.':'등록한 선수가 자동으로 조에 배정됩니다. 별도 시작 버튼 없이 바로 진행합니다.',team?sheet:null)
    },'이 방식으로 연습',q('#preset'))
    if(team)step(3,'#team','두 명씩 팀을 만듭니다','랜덤은 무작위로 두 명씩 묶습니다. 직접 편성은 접수 순서로 묶고 다음 화면에서 선수를 바꿀 수 있습니다.',choose,'편성 방식 확인',q('#team'))
    else choose()
   })
  }
  function sheet(){
   const field=q('#pairList input')
   step(3,field,'첫 팀의 이름을 확인하세요','팀명은 직접 바꿀 수 있습니다. 함께 표시된 두 이름은 팀원입니다. 실전에서는 다른 선수를 골라 서로 교환할 수 있습니다.',()=>{
    const names=[...document.querySelectorAll('#pairList input')].map(x=>x.value.trim().toLowerCase())
    if(!names[0]||/[<>]/.test(names[0])||new Set(names).size!==names.length){field.focus();card.querySelector('p').textContent='다른 팀과 겹치지 않는 팀명을 입력하세요. 꺾쇠는 사용할 수 없습니다.';return}
    step(3,'#drawTeams','대진표 생성을 누르세요','확인한 팀 조합 그대로 경기 화면이 열립니다.',null)
   },'팀명 확인',field)
  }
  function race(){
   const team=!!q('.match'),tour=!!q('#wrap.tree')||!!window.demoEvent.studio.modes[0]
   const lane=i=>q('.current').querySelectorAll('.lane')[i]
   const pick=team?'팀':'선수'
   const choose=(i,title,text,fn)=>step(4,lane(i),title,text,fn)
   const finish=()=>step(4,'.current .finish','완료를 눌러 결과를 확정하세요',tour?'승자를 확인하고 완료를 누릅니다. '+(team?'같은 팀이 두 번 이기면 진출합니다.':'승자는 다음 단계로 올라갑니다.'):'3레인은 이탈로 남겨 두세요. 아무도 선택하지 않고 완료하면 전원 이탈입니다.',undo)
   const second=()=>tour?finish():choose(1,'두 번째로 도착한 '+pick+'을 누르세요','완주한 선수만 순서대로 누르세요. 이탈한 선수는 선택하지 않으면 설정한 이탈 점수가 적용됩니다.',finish)
   choose(0,tour?'승리한 '+pick+'을 누르세요':'먼저 도착한 '+pick+'을 누르세요','보라색으로 표시된 조가 현재 경기입니다. 1레인이 먼저 들어왔다고 가정해 보세요. '+(tour?'승자 한 곳만 선택합니다.':'라운드 설정에서 정한 1위 점수가 적용됩니다.'),second)
   function undo(){
    step(4,'#undo','방금 확정한 결과를 취소해 보세요','실수했다면 실행 취소로 한 단계 돌아갑니다. 지금은 완료 직전의 선택 상태로 돌아갑니다.',()=>step(4,'#redo','다시 실행을 누르세요','취소한 결과가 다시 적용됩니다. '+(team?'같은 조의 2경기를 이어갑니다.':'다음 조가 자동 선택됩니다.'),team?runTwo:edit))
   }
   function runTwo(){
    choose(1,'2경기는 다른 팀을 선택하세요',tour?'이번에는 2레인이 이겼습니다. 두 팀이 1승씩 나눠 가지면 대장전이 열립니다.':'이번에는 2레인만 완주했습니다. 두 경기 점수를 합산하며 대장전은 없습니다.',()=>step(4,'.current .finish','2경기 결과를 확정하세요',tour?'동점 팀만 대장전에 출전합니다.':'두 경기의 합계가 표시되고 다음 조로 넘어갑니다.',()=>{
     if(tour)choose(0,'대장전 승자를 선택하세요','이번에는 1레인 팀을 선택하세요. 동점인 두 팀 중 승리한 팀이 진출합니다.',()=>step(4,'.current .finish','진출 팀을 확정하세요','완료를 누르면 다음 조로 이동합니다.',edit))
     else edit()
    }))
   }
   function edit(){
    step(5,'#editMode','편집을 눌러 보세요','경기 도중에도 이름이나 결과를 수정할 수 있습니다. 편집 중에는 눌러도 승자로 기록되지 않습니다.',()=>{
     step(5,'.done .lane','완료한 조의 '+pick+'을 누르세요','완료된 경기의 명단과 결과를 다시 확인합니다. 노트북에서는 우클릭으로도 열 수 있습니다.',()=>{
      step(5,'#x','내용을 확인하고 ×를 누르세요','실전에서는 수정 후 변경 적용을 누르세요. 지금은 수정 없이 닫고 경기로 돌아갑니다.',share)
     })
    })
   }
   function share(){
    step(6,'#lockDesk','다른 기기에서 이어하려면','다른 기기에서 오갱 홈을 열고 PIN을 입력한 뒤 이어서 진행을 누르세요. 자리를 비울 때는 잠금을 누르세요. 연습은 저장되지 않습니다.',()=>step(6,'#pause','전광판을 잠시 멈출 때','송출 일시 정지는 관중 화면만 멈춥니다. 실전에서는 수정이 끝난 뒤 송출 재개를 누르세요.',()=>step(6,'#tabs','연습을 마쳤습니다',tour?'한 단계의 모든 조가 끝나면 다음 단계로 이동합니다. 홈으로 돌아가 실제 대회를 만들어 보세요.':'기본 3R까지 합산한 뒤 최종 승자를 확정하면 다음 라운드로 이동합니다. 홈으로 돌아가 실제 대회를 만들어 보세요.',leave,'연습 마치기'),'마무리 안내'),'다음 안내')
   }
  }
  if(home)titleStep()
  else if(q('#nick')){
   function route(){if(location.hash==='#rules')rules();else entry()}
   window.addEventListener('hashchange',route);route()
  }else if(q('.current'))race()
 })
}
