import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTestModule } from './load-test-module.mjs';
const { exports: motion } = await loadTestModule(new URL('../src/animation/MotionBlend.ts', import.meta.url));
test('motion eases into travel and work and settles at rest',()=>{
  let state={phase:0,travel:0,work:0};
  state=motion.advanceMotion(state,1/60,1,1);
  assert.ok(state.travel>0 && state.travel<1 && state.work>0 && state.work<1);
  for(let i=0;i<120;i++) state=motion.advanceMotion(state,1/60,1,1);
  assert.ok(state.travel>.99 && state.work>.99);
  for(let i=0;i<120;i++) state=motion.advanceMotion(state,1/60,0,0);
  assert.ok(state.travel<.01 && state.work<.01);
});
test('long frames and invalid targets cannot overshoot weights',()=>{
  const state=motion.advanceMotion({phase:0,travel:0,work:0},5,10,-1);
  assert.ok(state.travel>0 && state.travel<1);
  assert.equal(state.work,0);
});
