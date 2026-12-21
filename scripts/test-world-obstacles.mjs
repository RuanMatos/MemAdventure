import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTestModule } from './load-test-module.mjs';
const { exports: world } = await loadTestModule(new URL('../src/world/WorldObstacles.ts', import.meta.url));
const { exports: sim } = await loadTestModule(new URL('../src/sect/SectSimulation.ts', import.meta.url));
const tree = { id: 3, kind: 'tree', x: 2, z: 0, y: 2, radius: .3, height: 5 };

test('obstacles respect height and harvested state', () => {
  const index = new world.WorldObstacles();
  index.add(tree);
  assert.equal(index.blocked(2,0,2),true);
  assert.equal(index.blocked(2,0,9),false);
  assert.equal(index.nearestTree(0,0,new Set(),3)?.id,3);
  index.setHarvested([3]);
  assert.equal(index.blocked(2,0,2),false);
});
test('disciple collects a real tree once and receives wood', () => {
  let state = sim.createInitialSectState(()=>2);
  state = { ...state, disciples: [{ ...state.disciples[0], job:'gather', schedule:'work',
    x:1, z:0, targetX:1, targetZ:0 }] };
  const wood = state.resources.wood;
  for (let i=0;i<24;i++) state = sim.tickSectSimulation(state,.25,()=>2,undefined,[tree]);
  assert.deepEqual(state.harvestedTrees,[3]);
  assert.equal(state.resources.wood,wood+8);
});
