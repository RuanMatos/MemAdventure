import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTestModule } from './load-test-module.mjs';

const load = async name => (await loadTestModule(new URL(`../src/sect/${name}.ts`, import.meta.url))).exports;
const space = await load('ConstructionSpace');
const physics = await load('ConstructionPhysics');
const clock = await load('ColonyClock');
const simulation = await load('SectSimulation');
const saves = await load('ColonySave');

test('starter shelter is structurally supported and can be saved', () => {
  const pieces = space.createStarterShelter();
  assert.equal(physics.supportedPieces(pieces).size, pieces.length);
  const sect = simulation.createInitialSectState(() => 4.2);
  assert.ok(saves.parseColonySave(JSON.stringify({ version: 1, sect, pieces })));
  assert.equal(saves.parseColonySave('invalid'), null);
});

test('walls block movement and floors provide walk surfaces', () => {
  const wall = { id: 'w', kind: 'wall', x: 0, y: 2, z: 0 };
  assert.equal(space.isConstructionBlocked([wall], 0, 0, 4.2), true);
  assert.equal(space.isConstructionBlocked([wall], 3, 0, 4.2), false);
  const floor = { id: 'f', kind: 'floor', x: 0, y: 1, z: 0 };
  assert.ok(space.constructionWalkHeight([floor], 0, 0, 4.2, 4.2) > 4.2);
});

test('calendar advances seasons and rest suppresses work', () => {
  assert.equal(clock.getColonyConditions(12 * clock.SECONDS_PER_DAY).season, 'Summer');
  const state = simulation.createInitialSectState(() => 4.2);
  state.disciples = state.disciples.map(d => ({ ...d, schedule: 'rest' }));
  const next = simulation.tickSectSimulation(state, 0.25, () => 4.2);
  assert.equal(next.resources.wood, state.resources.wood);
  assert.ok(next.elapsedSeconds > state.elapsedSeconds);
});
