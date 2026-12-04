/* Capture the browser's pixels, without reconstructing or restyling the page. */
(() => {
 'use strict';
 let stream=null,video=null,connecting=null,busy=false,noticeTimer;
 const buttons=()=>[...document.querySelectorAll('[data-capture]')];
 const connected=()=>stream?.getVideoTracks().some(track=>track.readyState==='live');
 const isAudience=document.body.matches('.audience,.team-audience');
 function notify(message){
  let box=document.querySelector('.capture-notice');
  if(!box){box=document.createElement('div');box.className='capture-notice';box.setAttribute('role','status');document.body.append(box);}
  box.textContent=message;box.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>box.hidden=true,5500);
 }
 function updateControls(){
  const active=connected();
  buttons().forEach(button=>{
   button.disabled=busy;button.setAttribute('aria-busy',String(busy));
   button.title=active?'선택한 화면을 원래 비율로 PNG 저장합니다.':'캡처할 관중 화면을 선택해주세요. 탭을 선택하면 주소창 없이 저장됩니다.';
  });
  document.querySelectorAll('[data-capture-source]').forEach(button=>{button.hidden=!active;button.disabled=busy;});
 }
 function disconnect(){
  const previous=stream;stream=null;
  if(video){video.pause();video.srcObject=null;video=null;}
  previous?.getTracks().forEach(track=>track.stop());updateControls();
 }
 function readableError(error){
  if(['NotAllowedError','AbortError'].includes(error?.name))return '화면 선택을 취소했습니다. 캡처 버튼을 눌러 다시 선택할 수 있습니다.';
  if(error?.name==='NotReadableError')return '선택한 창을 읽을 수 없습니다. 캡처 대상 탭이나 창을 다시 선택해주세요.';
  return error?.message||'화면을 저장하지 못했습니다. 캡처 대상을 다시 선택해주세요.';
 }
 async function connect(){
  if(connected()&&video)return video;
  if(connecting)return connecting;
  if(!navigator.mediaDevices?.getDisplayMedia)throw Error('화면 캡처를 지원하는 Chrome·Edge에서 HTTPS 사이트로 열어주세요. Windows에서는 Win + Shift + S로 캡처할 수 있습니다.');
  // Keep this call within the click gesture. A new connection always uses the
  // browser's chooser; an existing live connection needs no second chooser.
  connecting=(async()=>{
   const selected=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'browser'},audio:false,preferCurrentTab:isAudience,selfBrowserSurface:'include',surfaceSwitching:'include'});
   stream=selected;const track=selected.getVideoTracks()[0];
   if(!track){disconnect();throw Error('캡처할 화면이 없습니다.');}
   track.addEventListener('ended',()=>{if(stream===selected)disconnect();},{once:true});
   video=document.createElement('video');video.muted=true;video.playsInline=true;video.srcObject=selected;
   try{await video.play();}catch(error){disconnect();throw error;}
   if(!connected()||!video)throw Error('캡처 연결이 종료되었습니다. 화면을 다시 선택해주세요.');
   updateControls();return video;
  })();
  try{return await connecting;}finally{connecting=null;}
 }
 function frameReady(source){
  return new Promise((resolve,reject)=>{
   let frameId=null,ended=false;
   const finish=()=>{
    if(ended)return;ended=true;clearTimeout(timer);
    if(frameId!==null)source.cancelVideoFrameCallback?.(frameId);
    source.removeEventListener('loadeddata',available);
    if(!connected())reject(Error('캡처 연결이 종료되었습니다. 화면을 다시 선택해주세요.'));
    else if(!source.videoWidth||!source.videoHeight||source.readyState<2)reject(Error('아직 화면을 읽지 못했습니다. 선택한 창을 열어놓고 다시 눌러주세요.'));
    else resolve();
   };
   const available=()=>{if(source.readyState>=2&&frameId===null)finish();};
   // Static surfaces may not emit another frame; their last frame is still valid.
   const timer=setTimeout(finish,source.readyState>=2?250:5000);
   if(source.requestVideoFrameCallback)frameId=source.requestVideoFrameCallback(finish);
   else if(source.readyState<2)source.addEventListener('loadeddata',available);
  });
 }
 function presentationDocuments(){
  const docs=[document];
  try{const view=window.ArcadeCaptureView?.();if(view&&!view.closed&&view.document!==document)docs.push(view.document);}catch{}
  return docs;
 }
 async function snapshot(){
  const source=await connect(),docs=presentationDocuments();
  // Freeze only the actual displayed animations. No cloned DOM, SVG card,
  // alternate layout, image replacement, forced size or hidden audience iframe.
  docs.forEach(doc=>{doc.dispatchEvent(new Event('arcade-capture-start'));doc.documentElement.classList.add('native-capture-frame');});
  try{
   await new Promise(resolve=>setTimeout(resolve,100));
   await frameReady(source);
   const canvas=document.createElement('canvas');canvas.width=source.videoWidth;canvas.height=source.videoHeight;
   canvas.getContext('2d').drawImage(source,0,0);
   return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('이미지를 저장하지 못했습니다.')),'image/png'));
  }finally{
   docs.forEach(doc=>{doc.documentElement.classList.remove('native-capture-frame');doc.dispatchEvent(new Event('arcade-capture-end'));});
  }
 }
 async function capture(changeSource=false){
  if(busy)return;busy=true;updateControls();
  try{
   if(changeSource)disconnect();
   const blob=await snapshot(),url=URL.createObjectURL(blob),link=document.createElement('a');
   link.href=url;link.download='ARCADE_GANG_'+new Date().toISOString().replace(/[:.]/g,'-')+'.png';link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }catch(error){notify(readableError(error));}finally{busy=false;updateControls();}
 }
 window.ArcadeCapture={snapshot,disconnect};
 if(!buttons().length){const button=document.createElement('button');button.dataset.capture='';button.className='screen-capture';button.textContent='화면 캡처 ↓';document.body.append(button);}
 function bindControls(){buttons().filter(button=>!button.dataset.captureBound).forEach(button=>{
  button.dataset.captureBound='1';
  button.onclick=()=>capture();
  const change=document.createElement('button');change.type='button';change.dataset.captureSource='';change.className='capture-reselect';change.textContent='대상 변경';change.hidden=true;change.title='다른 관중 탭이나 창을 선택합니다.';change.onclick=()=>capture(true);button.after(change);
 });updateControls();}
 document.addEventListener('arcade-capture-controls',bindControls);
 window.addEventListener('pagehide',disconnect);bindControls();
})();
