const picked=TournamentStore.getEvent(new URLSearchParams(location.search).get('event'));
window.demoEvent=picked&&!picked.endedAt&&/^테스트\s*\d+$/.test(picked.title)?picked:null;
