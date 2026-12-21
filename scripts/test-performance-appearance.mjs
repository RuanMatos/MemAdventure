import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTestModule } from './load-test-module.mjs';
const load = async name => (await loadTestModule(new URL(`../src/sect/${name}.ts`,import.meta.url))).exports;
const { findTerrainPath } = await load('ConstructionPhysics');
const { findColonyRoute } = await load('ConstructionNavigation');
const { discipleAppearance } = await load('DiscipleAppearance');

test('unreachable terrain search remains bounded', () => {
  let samples=0;
  const height=()=>{ samples++; return 4.2; };
  assert.equal(findTerrainPath({x:0,z:0},{x:20,z:0},height,
    {maxVisited:100,blocked:x=>x===1}),null);
  assert.ok(samples<300);
});
test('blocked ground route does not fall back to surface graph', () => {
  assert.equal(findColonyRoute({x:0,z:0},{x:5,z:0},[],()=>4.2,x=>x===1),null);
});
test('disciple appearance is varied and stable by identifier', () => {
  assert.notEqual(discipleAppearance('disc_1').robe,discipleAppearance('disc_2').robe);
  assert.deepEqual(discipleAppearance('disc_99'),discipleAppearance('disc_99'));
});
