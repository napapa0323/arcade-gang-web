(() => {
 'use strict';
 const cues={round:'preview-round-opening.mp3',racer:'preview-racer-intro.mp3',heat:'sample-heat-winner-a.mp3',qualifier:'preview-finalist.mp3',final:'preview-grand-final.mp3',champion:'preview-champion.mp3'};
 window.ArcadePreviewAudio={create({notify=()=>{}}={}){
  let player=null,volume=.8,muted=false,attempt=0;
  function stop(){attempt++;if(player){player.pause();player.currentTime=0;}}
  return {stop,setVolume(value){volume=Math.max(0,Math.min(1,Number(value)||0));if(player)player.volume=volume;},setMuted(value){muted=!!value;if(player)player.muted=muted;},play(cue){
   if(!cues[cue])return false;stop();const mine=attempt;
   try{player=new Audio('assets/audio/'+cues[cue]);player.volume=volume;player.muted=muted;player.preload='auto';player.play()?.catch(error=>{if(mine===attempt)notify(error.name==='NotAllowedError'?'음악을 재생하려면 화면 위 재생 버튼을 눌러주세요.':'미리보기 음악 파일을 읽지 못했습니다. 새로고침해주세요.');});}catch{notify('이 브라우저에서는 음악 재생을 지원하지 않습니다.');}return true;
  }};
 }};
})();
