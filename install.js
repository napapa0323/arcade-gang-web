(()=>{
 const root=document.documentElement
 const board=location.pathname.startsWith('/display')
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 let request=null
 const installed=()=>root.classList.add('installed')
 if(navigator.standalone||matchMedia('(display-mode:standalone)').matches||matchMedia('(display-mode:fullscreen)').matches)installed()
 addEventListener('beforeinstallprompt',e=>{
  e.preventDefault()
  request=e
 })
 addEventListener('appinstalled',()=>{request=null;installed()})
 document.addEventListener('click',async e=>{
  if(!e.target.closest('.appInstall'))return
  if(request){
   const prompt=request
   request=null
   try{
    await prompt.prompt()
    if((await prompt.userChoice).outcome==='accepted')installed()
    return
   }catch{}
  }
  const dialog=document.createElement('dialog')
  dialog.id='installGuide'
  const steps=ios?['Safari에서 이 페이지를 열어 주세요.','공유 메뉴에서 ‘홈 화면에 추가’를 선택하세요.','‘웹 앱으로 열기’가 보이면 켠 뒤 ‘추가’를 누르세요.']:
   /Android/.test(navigator.userAgent)?['Chrome에서 이 페이지를 열어 주세요.','오른쪽 위 ⋮ 메뉴에서 ‘홈 화면에 추가’ 또는 ‘앱 설치’를 선택하세요.','‘설치’ 또는 ‘추가’를 누르세요.']:
   ['Chrome 또는 Edge에서 이 페이지를 열어 주세요.','주소창 오른쪽의 설치 아이콘이나 브라우저 메뉴에서 앱 설치를 선택하세요.']
  dialog.innerHTML='<h2 id="installTitle">오갱 '+(board?'전광판':'운영')+' 앱 설치</h2><ol>'+steps.map(s=>'<li>'+s+'</li>').join('')+'</ol><p>이미 설치했다면 앱 아이콘으로 열어 주세요.</p><button type="button">닫기</button>'
  dialog.setAttribute('aria-labelledby','installTitle')
  document.body.append(dialog)
  dialog.querySelector('button').onclick=()=>dialog.close()
  dialog.onclose=()=>dialog.remove()
  dialog.showModal()
 })
})()
