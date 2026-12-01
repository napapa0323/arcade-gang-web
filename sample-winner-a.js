(() => {
 'use strict';
 window.ArcadeSampleWinnerAudio={create({allowed,notify=()=>{}}){
  let player=null,enabled=true,attempt=0;
  function stop(){attempt++;if(player){player.pause();player.currentTime=0;}}
  return {
   stop,
   setEnabled(value){enabled=!!value;if(!enabled)stop();},
   play({award,audience,preview}){
    if(!allowed||!enabled||award!=='heat')return false;
    // Keep the existing operator-only sound policy. Isolated design previews may audition locally.
    if(audience&&!preview)return true;
    stop();const mine=attempt;
    try{
     player??=new Audio('assets/audio/sample-heat-winner-a.mp3');player.preload='auto';player.volume=.8;player.currentTime=0;
     const pending=player.play();pending?.catch(error=>{if(mine!==attempt)return;notify(error.name==='NotAllowedError'?'음악 재생이 차단됐습니다. 재생 버튼을 눌러 다시 확인해주세요.':'샘플 음악을 재생하지 못했습니다. 새로고침 후 다시 시도해주세요.');});
    }catch{notify('이 브라우저에서 샘플 음악을 재생할 수 없습니다.');}
    return true;
   }
  };
 }};
})();
