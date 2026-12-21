import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTestModule } from './load-test-module.mjs';
const load = async name => (await loadTestModule(new URL(`../src/sect/${name}.ts`, import.meta.url))).exports;
const nav = await load('ConstructionNavigation');
const work = await load('ConstructionWork');
const sim = await load('SectSimulation');
const space = await load('ConstructionSpace');
const saves = await load('ColonySave');
const ground = () => 4.2;
const p = (kind,x,y,z,rotation=0) => ({id:`${kind}_${x}_${y}_${z}`,kind,x,y,z,rotation});

test('routes between floors using aligned stairs and rejects missing stairs', () => {
  const low=p('floor',0,1,1), stair=p('stairs',0,2,0), high=p('floor',0,3,-1);
  const start={x:0,z:2,y:nav.surfaceY(low)}, end={x:0,z:-2,y:nav.surfaceY(high)};
  const route=nav.findColonyRoute(start,end,[low,stair,high],ground);
  assert.ok(route?.some(q => q.y > 5 && q.y < 6));
  assert.equal(nav.findColonyRoute(start,end,[low,high],ground),null);
  assert.equal(nav.findColonyRoute(start,end,[low,{...stair,rotation:1},high],ground),null);
});

test('orders reserve materials, wait for workers, and cancel with refund', () => {
  const s={...sim.createInitialSectState(ground),constructionPieces:space.createStarterShelter()};
  const piece=space.makePiece('foundation',10,0,0,0);
  const queued=work.queueConstruction(s,piece,ground);
  assert.equal(queued.buildOrders.length,1);
  assert.equal(queued.resources.stone,s.resources.stone-4);
  assert.equal(work.queueConstruction(queued,piece,ground).buildOrders.length,1);
  const waiting=work.tickConstruction(queued,0.25,ground);
  assert.equal(waiting.buildOrders[0].progress,0);
  const cancelled=work.cancelLastConstruction(waiting);
  assert.equal(cancelled.resources.stone,s.resources.stone);
});

test('worker collects materials, travels and completes a saved order', () => {
  let s={...sim.createInitialSectState(ground),constructionPieces:space.createStarterShelter()};
  s.disciples=s.disciples.map((d,i)=>({...d,job:i===0?'build':'idle',schedule:'work',
    x:0,z:5,targetX:0,targetZ:5,targetY:4.2}));
  const piece=space.makePiece('foundation',10,0,0,0);
  s=work.queueConstruction(s,piece,ground);
  assert.ok(saves.parseColonySave(JSON.stringify({version:1,sect:s,pieces:s.constructionPieces})));
  for(let i=0;i<300 && s.buildOrders.length;i++) s=sim.tickSectSimulation(s,0.25,ground);
  assert.equal(s.buildOrders.length,0);
  assert.ok(s.constructionPieces.some(q=>q.id===piece.id));
});

test('simulation follows stair elevations to an upper floor', () => {
  const low=p('floor',0,1,1), stair=p('stairs',0,2,0), high=p('floor',0,3,-1);
  let s={...sim.createInitialSectState(ground),constructionPieces:[low,stair,high]};
  s.disciples=s.disciples.map((d,i)=>({...d,job:'idle',schedule:'work',x:0,z:2,
    elevation:nav.surfaceY(low),targetX:0,targetZ:-2,targetY:nav.surfaceY(high)}));
  let maxY=0;
  for(let i=0;i<30;i++) {
    s=sim.tickSectSimulation(s,0.25,ground);
    maxY=Math.max(maxY,s.disciples[0].elevation??0);
  }
  assert.ok(Math.abs(s.disciples[0].z+2)<0.2);
  assert.ok(maxY>6.5);
});

test('a resting builder releases the order to another worker', () => {
  let s={...sim.createInitialSectState(ground),constructionPieces:space.createStarterShelter()};
  s.disciples=s.disciples.map((d,i)=>({...d,job:i<2?'build':'idle',schedule:'work',
    x:0,z:5,targetX:0,targetZ:5,targetY:4.2}));
  s=work.queueConstruction(s,space.makePiece('foundation',10,0,0,0),ground);
  s=work.tickConstruction(s,0.25,ground);
  const first=s.buildOrders[0].workerId;
  s.disciples=s.disciples.map(d=>d.id===first?{...d,schedule:'rest'}:d);
  s=work.tickConstruction(s,0.25,ground);
  assert.ok(s.buildOrders[0].workerId);
  assert.notEqual(s.buildOrders[0].workerId,first);
  assert.equal(s.buildOrders[0].phase,'collect');
});
