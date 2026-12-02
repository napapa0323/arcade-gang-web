(() => {
 'use strict';
 window.ArcadeRestVoice={create({output=()=>true,enabled=()=>true,notify=()=>{}}={}){
  let timerId=null,last=null,unavailable=false;
  function say(text,lang='ko-KR',rate=1.15){if(!output()||!enabled())return;if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){if(!unavailable){notify('이 브라우저에서는 휴식 음성 안내를 지원하지 않습니다.');unavailable=true;}return;}const u=new SpeechSynthesisUtterance(text);u.lang=lang;u.rate=rate;const voices=speechSynthesis.getVoices();u.voice=voices.find(v=>v.lang===lang)??null;speechSynthesis.cancel();speechSynthesis.speak(u);}
  return{cancel(){timerId=null;last=null;if(output())window.speechSynthesis?.cancel();},tick(id,left){if(timerId!==id){timerId=id;last=left;if(left===60)say('다음 라운드 시작 1분 전입니다.');if(left===10)say('다음 라운드 시작 10초 전','ko-KR',2);return;}if(left===last)return;const prior=last;last=left;if(prior>60&&left<=60&&left>10)say('다음 라운드 시작 1분 전입니다.');else if(left===10)say('다음 라운드 시작 10초 전', 'ko-KR',2);else if(left>=0&&left<10&&prior>left)say(['zero','one','two','three','four','five','six','seven','eight','nine'][left],'en-US',1.15);},test(){say('다음 라운드 시작 1분 전입니다.');}};
 }};
})();
