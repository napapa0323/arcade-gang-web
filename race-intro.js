(() => {
 'use strict';
 const timing=window.ArcadeIntroTiming;
 const openingDuration=(round,final)=>round?(final?timing.teamFinalOpening:timing.teamOpening):0;

 window.ArcadeRaceIntro={
  duration(count,round=0,final=false){return Math.round((count*timing.card+openingDuration(round,final))*1000);},
  create(){
   const el=document.createElement('div');
   el.className='team-race-intro intro-overlay';
   el.hidden=true;
   el.innerHTML='<div class="intro-slash"></div><div class="intro-copy"><span></span><strong></strong><small></small></div><div class="intro-index"></div>';
   document.body.append(el);
   const copy=el.querySelector('.intro-copy'),index=el.querySelector('.intro-index'),slash=el.querySelector('.intro-slash');
   function show({label,name,caption,number,color}){
    copy.querySelector('span').textContent=label;
    copy.querySelector('strong').textContent=name;
    copy.querySelector('small').textContent=caption;
    index.textContent=number;
    slash.style.background=color;
   }
   let timeline,timer,endsAt=0,remaining=0,finished=true,finish=()=>{};
   function arm(){
    clearTimeout(timer);
    if(finished)return;
    endsAt=Date.now()+remaining;
    timer=setTimeout(()=>{timeline?.progress(1,true);finish();},remaining);
   }
   return {
    stop(){finished=true;clearTimeout(timer);timeline?.kill();el.hidden=true;},
    play(entries,{teams=false,round=0,final=false,elapsed=0,playCue=()=>{},playVoice=()=>{},reveal=()=>{},stopCue=()=>{},complete=()=>{}}={}){
     clearTimeout(timer);
     finished=false;
     timeline?.kill();
     el.hidden=false;
     finish=()=>{
      if(finished)return;
      finished=true;clearTimeout(timer);el.hidden=true;stopCue();complete();
     };
     const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
     const opening=openingDuration(round,final),seek=elapsed/1000;
     timeline=gsap.timeline({paused:true,defaults:{ease:'power3.out'},onComplete:finish});
     function card(start,duration,details){
      timeline.call(()=>show(details),[],start)
       .fromTo(copy,{x:reduced?0:120,autoAlpha:0,scale:reduced?1:1.12},{x:0,autoAlpha:1,scale:1,duration:reduced?.08:.32,immediateRender:false},start)
       .fromTo(slash,{xPercent:reduced?0:-120},{xPercent:0,duration:reduced?.01:.4,immediateRender:false},start)
       .fromTo(index,{x:reduced?0:-60,autoAlpha:0},{x:0,autoAlpha:1,duration:reduced?.08:.35,immediateRender:false},start)
       .to([copy,index],{autoAlpha:0,x:reduced?0:-70,duration:reduced?.08:.22},start+duration-.22);
     }
     if(round){
      const number=String(round).padStart(2,'0');
      card(0,opening,{label:'TEAM BATTLE',name:final?'GRAND FINAL':'ROUND '+number,caption:'ARCADE GANG',number,color:'var(--cyan)'});
      timeline.call(()=>{if(seek<=timing.roundVoice)playVoice(final||round>9?'final-round':'round-'+round);},[],timing.roundVoice);
     }
     if(seek<opening){
      playCue(final?'final':'round',seek);
      timeline.call(()=>playCue('racer'),[],opening);
     }else{
      playCue('racer',seek-opening);
     }
     entries.forEach((p,i)=>{
      const t=opening+i*timing.card;
      const lane=(p.lane??i)+1,number=String(lane).padStart(2,'0');
      timeline.call(()=>reveal(lane-1),[],t);
      card(t,timing.card,{label:(teams?'TEAM / ':'LANE ')+number,name:p.name,
       caption:teams?p.members.map(x=>x.name).join(' 쨌 '):p.teamName+' / ARCADE GANG 쨌 ENTER THE RACE',
       number,color:['var(--cyan)','var(--purple)','#efeff3'][lane-1]});
      if(!teams&&seek<=t+timing.laneVoice)timeline.call(()=>playVoice('lane-'+lane),[],t+timing.laneVoice);
     });
     const duration=ArcadeRaceIntro.duration(entries.length,round,final);
     timeline.to({}, {duration:0},duration/1000).play(seek,false);
     remaining=Math.max(0,duration-elapsed);
     arm();
    },
    finish(){timeline?.kill();finish();},
    pause(){remaining=Math.max(0,endsAt-Date.now());clearTimeout(timer);timeline?.pause();},
    resume(){timeline?.resume();arm();}
   };
  }
 };
})();
