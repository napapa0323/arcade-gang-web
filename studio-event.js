const picked=TournamentStore.getEvent(new URLSearchParams(location.search).get('event'));
window.demoEvent=picked&&!picked.endedAt&&(!picked.rounds||picked.studio)?picked:null;
