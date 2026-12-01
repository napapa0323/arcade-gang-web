(() => {
 'use strict';
 const cues={round:'preview-round-opening.mp3',racer:'preview-racer-intro.mp3',heat:'sample-heat-winner-a.mp3',qualifier:'preview-finalist.mp3',final:'preview-grand-final.mp3',champion:'preview-champion.mp3'};
 const silent='data:audio/wav;base64,UklGRpYDAABXQVZFZm10IBAAAAABAAEAIlYAAESsAAACABAAZGF0YXIDAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';
 const factory={create({notify=()=>{}}={}){
  let player=null,volume=.8,muted=false,attempt=0;
  function stop(){attempt++;if(player){player.pause();try{player.currentTime=0;}catch{}}}
  function ensure(src){if(!player)player=new Audio(src);else if(player.getAttribute?.('src')!==src)player.src=src;player.preload='auto';return player;}
  return {stop,setVolume(value){volume=Math.max(0,Math.min(1,Number(value)||0));if(player)player.volume=volume;},setMuted(value){muted=!!value;if(player)player.muted=muted;},async unlock(){
   if(player&&!player.paused)return;stop();const mine=attempt;ensure(silent);player.volume=0;player.muted=false;
   try{await player.play();if(mine===attempt){player.pause();player.currentTime=0;player.volume=volume;player.muted=muted;}}catch{if(mine===attempt){player.volume=volume;player.muted=muted;}throw Error('소리를 켜려면 관중 화면의 소리 켜기 버튼을 눌러주세요.');}
  },play(cue){
   if(!cues[cue])return false;stop();const mine=attempt;
   try{ensure('assets/audio/'+cues[cue]);player.volume=volume;player.muted=muted;player.play()?.catch(error=>{if(mine===attempt)notify(error.name==='NotAllowedError'?'브라우저가 음악을 차단했습니다. 화면의 소리 켜기 또는 재생 버튼을 눌러주세요.':'음악 파일을 읽지 못했습니다. 새로고침해주세요.');});}catch{notify('이 브라우저에서 음악을 재생할 수 없습니다.');}return true;
  }};
 }};
 window.ArcadeMusicAudio=factory;window.ArcadePreviewAudio=factory;
})();
