const assert = require('node:assert/strict');
const Teams = require('../team-model.js');
require('../team-points-model.js');
require('../team-lineups.js');

const players = Array.from({length: 24}, (_, i) => ({id: `p${i}`, name: `Player ${i}`}));
const event = {
  id: 'qualification', bracketId: 'test', players, heatSize: 3,
  plan: ['points', 'points', 'points', 'knockout', 'knockout'].map(type => ({type, advance: 1})),
  teamSettings: {
    size: 2, method: 'manual',
    teams: Array.from({length: 12}, (_, i) => ({id: `t${i}`, name: `Team ${i}`, members: [`p${i * 2}`, `p${i * 2 + 1}`]})),
  },
};

function advance(state) {
  const next = Teams.nextIndex(state);
  assert.notEqual(next, null, 'expected a playable match');
  state.index = next;
  return Teams.schedule(state)[next];
}

function recordDriverRace(state) {
  const match = Teams.schedule(state)[state.index];
  if (!state.startedRounds.includes(match.round)) state.startedRounds.push(match.round);
  const drivers = match.teams.filter(Boolean).map((_, lane) => Teams.available(state, lane)[0].id);
  assert(Teams.setLineup(state, drivers));
  if (Teams.pointMode(state, match)) assert(Teams.recordPoints(state, drivers.map((_, lane) => lane), []));
  else assert(Teams.record(state, 0));
  assert(Teams.valid(state));
  return match;
}

function playUntil(state, stop) {
  for (let count = 0; count < 100; count++) {
    if (stop(Teams.schedule(state)[state.index])) return;
    const match = recordDriverRace(state);
    if (stop(match)) return;
    if (Teams.complete(state, match)) advance(state);
  }
  assert.fail('could not reach the next stage');
}

const normal = Teams.initial(event);
playUntil(normal, () => !!Teams.pointDecision(normal));
const decision = Teams.pointDecision(normal);
assert.equal(decision.round, 3);
assert.equal(decision.slots, 1);
assert(decision.rows.every(row => row.played === 6), 'three point rounds retain the whole field');
const firstFinalist = decision.rows[0].team.id;
assert(Teams.chooseAdvancers(normal, [firstFinalist]));
assert.equal(advance(normal).round, 4);
const roundFourTeams = Teams.schedule(normal).filter(m => m.round === 4 && m.wave === 1).flatMap(m => m.teams.filter(Boolean));
assert.deepEqual(roundFourTeams.map(t => t.id).sort(), normal.teams.filter(t => t.id !== firstFinalist).map(t => t.id).sort());
playUntil(normal, match => match.final);
const final = Teams.schedule(normal)[normal.index];
assert.equal(final.round, 6, 'both knockout qualifying rounds take place');
assert.equal(new Set(final.teams.map(t => t.id)).size, 3);
assert(final.teams.some(team => team.id === firstFinalist));
assert.equal(Teams.champion(normal), null);
playUntil(normal, () => !!Teams.champion(normal));
assert(final.teams.some(team => team.id === Teams.champion(normal).id));

const forced = Teams.initial(event);
recordDriverRace(forced);
const savedPoints = structuredClone(forced.duels);
assert(!Teams.chooseAdvancers(forced, ['t0', 't1'], {force: true}));
assert(Teams.chooseAdvancers(forced, ['t0'], {force: true}));
const next = advance(forced);
assert.equal(next.round, 2);
assert.deepEqual(Teams.schedule(forced).filter(m => m.round === 2).flatMap(m => m.teams).map(t => t.id).sort(), forced.teams.slice(1).map(t => t.id).sort());
assert.deepEqual(forced.duels, savedPoints);
assert(Teams.valid(forced));
forced.startedRounds.push(2);
assert(Teams.setLineup(forced, next.teams.map(t => t.members[0].id)));
assert(Teams.undo(forced));
assert.deepEqual(forced.duels, savedPoints);
assert.deepEqual(forced.startedRounds, [1]);
assert(Teams.valid(forced));

const legacy = Teams.initial(event);
delete legacy.qualifierStart;
playUntil(legacy, () => !!Teams.pointDecision(legacy));
const legacyResults = structuredClone(legacy.duels);
const oldSelection = Teams.pointDecision(legacy).rows.slice(0, 2).map(row => row.team.id);
assert(Teams.chooseAdvancers(legacy, oldSelection));
const pending = advance(legacy);
legacy.startedRounds.push(pending.round);
assert(Teams.setLineup(legacy, pending.teams.map(t => t.members[0].id)));
const recovered = Teams.resumeQualification(legacy);
assert.deepEqual(recovered.duels, legacyResults);
assert.equal(Teams.pointDecision(recovered).slots, 1);
assert(Teams.valid(recovered));

console.log('PASS three-round points, one finalist per stage, all other teams continue, three-team final, forced selection, recovery and undo');
