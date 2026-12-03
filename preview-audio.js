(() => {
 'use strict';
 const cues={round:'preview-round-opening.mp3',racer:'racer-intro-bed.mp3',heat:'sample-heat-winner-a.mp3',qualifier:'preview-finalist.mp3',final:'preview-grand-final.mp3',champion:'preview-champion.mp3'};
 const silent='data:audio/wav;base64,UklGRpYDAABXQVZFZm10IBAAAAABAAEAIlYAAESsAAACABAAZGF0YXIDAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';
 const timing=Object.freeze({card:2.45,laneVoice:.32,roundVoice:.88,winnerVoice:1.02,reducedChampionFadeAt:3.5,teamOpening:3.35,teamFinalOpening:5.35});
 const lineFiles=new Set([...Array.from({length:9},(_,i)=>'round-'+(i+1)),
  'final-round','you-win','wow-winner','lane-1','lane-2','lane-3']);

 const factory={create({notify=()=>{}}={}){
  let volume=.8,muted=false,voiceActive=false;
  const bed=channel();
  const voice=channel(()=>{voiceActive=false;applyMix();});

  function channel(onEnded=()=>{}){
   let player,attempt=0;
   function stop(){attempt++;if(player){player.pause();try{player.currentTime=0;}catch{}}}
   function prepare(src){
    if(!player){player=new Audio();player.preload='auto';player.addEventListener('ended',onEnded);}
    if(player.getAttribute('src')!==src)player.src=src;
    return player;
   }
   return {
    stop,
    mix(gain,quiet){if(player){player.volume=gain;player.muted=quiet;}},
    async unlock(){
     if(player&&!player.paused)return;
     stop();
     const mine=attempt, element=prepare(silent);
     element.volume=0;element.muted=false;
     try{await element.play();}
     finally{if(mine===attempt){stop();applyMix();}}
    },
    play(src,gain,offset=0,onFailure=()=>{}){
     stop();
     const mine=attempt;
     const fail=error=>{
      if(mine!==attempt)return;
      onFailure();
      notify(error.name==='NotAllowedError'?'소리를 재생하려면 화면의 소리 켜기 버튼을 눌러주세요.':'음성 또는 음악 파일을 읽지 못했습니다.');
     };
     try{
      const element=prepare(src);
      element.volume=gain;element.muted=muted;
      if(offset>0)element.currentTime=offset;
      element.play()?.catch(fail);
     }catch(error){fail(error);}
    }
   };
  }
  function bedGain(){return volume*(voiceActive?.48:1);}
  function applyMix(){bed.mix(bedGain(),muted);voice.mix(volume,muted);}
  function stopVoice(){voice.stop();voiceActive=false;applyMix();}
  function stop(){bed.stop();stopVoice();}
  return {
   stop,
   setVolume(value){volume=Math.max(0,Math.min(1,Number(value)||0));applyMix();},
   setMuted(value){muted=!!value;applyMix();},
   async unlock(){
    try{await Promise.all([bed.unlock(),voice.unlock()]);}
    catch{throw Error('소리를 켜려면 관중 화면의 소리 켜기 버튼을 눌러주세요.');}
   },
   play(cue,offset=0){
    if(!cues[cue])return false;
    stopVoice();
    bed.play('assets/audio/'+cues[cue],bedGain(),offset);
    return true;
   },
   playVoice(line){
    if(!lineFiles.has(line))return false;
    voiceActive=true;applyMix();
    voice.play('assets/audio/race-voices/'+line+'.mp3',volume,0,()=>{voiceActive=false;applyMix();});
    return true;
   }
  };
 }};
 window.ArcadeIntroTiming=timing;
 window.ArcadeMusicAudio=factory;
 window.ArcadePreviewAudio=factory;
})();
