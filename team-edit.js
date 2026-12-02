(function(root){
 'use strict';
 function find(s,id){for(const team of s.teams){const slot=team.members.findIndex(p=>p.id===id);if(slot>=0)return{team,slot,player:team.members[slot]};}throw Error('선수를 찾을 수 없습니다.');}
 function editable(s,id){const {team,slot}=find(s,id);return !s.ended&&!root.ArcadeTeams.schedule(s).some(m=>{const side=m.teams.findIndex(t=>t?.id===team.id),r=s.duels[m.index];return side>=0&&r&&((r.rankings?.length??r.results?.length??0)>0||r.aces?.includes(id));});}
 function name(value){value=value.trim();if(!value||Array.from(value).length>20)throw Error('이름은 1~20글자로 입력해주세요.');return value;}
 function renameTeam(s,id,value){value=name(value);if(s.ended)throw Error('종료한 대회입니다.');const team=s.teams.find(t=>t.id===id);if(!team)throw Error('팀을 찾을 수 없습니다.');if(s.teams.some(t=>t.id!==id&&t.name.toLocaleLowerCase()===value.toLocaleLowerCase()))throw Error('같은 팀명이 있습니다.');team.name=value;}
 function rename(s,id,value){if(s.ended)throw Error('종료한 대회입니다.');const p=find(s,id).player;value=name(value);if(s.teams.flatMap(t=>t.members).some(x=>x.id!==id&&!x.withdrawn&&x.name===value))throw Error('같은 선수 이름이 있습니다.');p.name=value;}
 function move(s,from,to){if(from===to)return;if(!editable(s,from)||!editable(s,to))throw Error('경기 결과가 있는 팀의 선수는 이동할 수 없습니다.');const a=find(s,from),b=find(s,to);[a.team.members[a.slot],b.team.members[b.slot]]=[b.player,a.player];}
 function remove(s,id){if(!editable(s,id))throw Error('경기 결과가 있는 팀의 선수는 삭제할 수 없습니다.');if(!s.plan?.every(p=>p.type==='points'))throw Error('토너먼트의 선수 제외는 대회 편성 화면에서 조정해주세요.');find(s,id).player.withdrawn=true;}
 function replace(s,id,value){if(!editable(s,id))throw Error('경기 결과가 있는 팀의 선수는 교체할 수 없습니다.');rename(s,id,value);delete find(s,id).player.withdrawn;}
 root.ArcadeTeamEdit={find,editable,renameTeam,rename,move,remove,replace};
 if(typeof module!=='undefined')module.exports=root.ArcadeTeamEdit;
})(globalThis);
