(() => {
 'use strict';
 window.ArcadeLiveMusic={create({storageKey,role,ownerId,getAudience=()=>null,notify=()=>{}}){
  let settings={enabled:true,muted:false,volume:.75},target=role==='operator'?ownerId:null;
  const player=window.ArcadeMusicAudio.create({notify});
  function normalize(input){if(!input||typeof input!=='object')return null;return{enabled:typeof input.enabled==='boolean'?input.enabled:settings.enabled,muted:typeof input.muted==='boolean'?input.muted:settings.muted,volume:Number.isFinite(input.volume)?Math.min(1,Math.max(0,input.volume)):settings.volume};}
  function apply(input){const next=normalize(input);if(!next)return;settings=next;player.setVolume(settings.volume);player.setMuted(settings.muted||!settings.enabled);if(!settings.enabled)player.stop();}
  try{apply(JSON.parse(localStorage.getItem(storageKey)));}catch{}
  function routed(){return role==='audience'?target==='audience':target===ownerId;}
  return {
   isOutput:()=>routed(),
   get settings(){return {...settings};},
   stop:()=>player.stop(),
   unlock:()=>player.unlock(),
   packet(){const view=getAudience();const next=view&&view.closed!==true?'audience':ownerId;if(next!==target){target=next;if(!routed())player.stop();}return{musicSettings:{...settings},audioTarget:target};},
   receive(message){if(typeof message.audioTarget==='string')target=message.audioTarget;apply(message.musicSettings);if(!routed())player.stop();},
   update(patch){apply({...settings,...patch});try{localStorage.setItem(storageKey,JSON.stringify(settings));}catch{}},
   play(cue,offset){if(!routed()||!settings.enabled||settings.muted)return true;return player.play(cue,offset);},
   playVoice(line){if(!routed()||!settings.enabled||settings.muted)return true;return player.playVoice(line);}
  };
 }};
})();
