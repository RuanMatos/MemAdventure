import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTestModule } from './load-test-module.mjs';

const { exports: simulation } = await loadTestModule(new URL('../src/sect/SectSimulation.ts', import.meta.url));
const ground = () => 2;

test('resource fractions accumulate across simulation steps', () => {
  let state = simulation.createInitialSectState(ground);
  const initial = state.resources;
  for (let i = 0; i < 16; i++) state = simulation.tickSectSimulation(state, 0.25, ground);
  assert.ok(Math.abs(state.resources.wood - initial.wood - 2.6) < 1e-8);
  assert.ok(Math.abs(state.resources.stone - initial.stone - 1.4) < 1e-8);
  assert.ok(Math.abs(state.resources.spiritStones - initial.spiritStones - 0.48) < 1e-8);
});

test('building and disciple actions update sect state', () => {
  const initial = simulation.createInitialSectState(ground);
  const built = simulation.placeBuilding(initial, 'dormitory', 5, 5, ground);
  assert.equal(built.buildings.length, initial.buildings.length + 1);
  assert.equal(built.resources.wood, initial.resources.wood - 30);
  const opened = simulation.openDiscipleDantian(built, 'disc_2');
  assert.equal(opened.disciples.find((d) => d.id === 'disc_2').dantianOpened, true);
  const recruited = simulation.recruitDisciple(opened, ground);
  assert.equal(recruited.disciples.length, initial.disciples.length + 1);
  assert.equal(recruited.onboardingStep, 3);
});
