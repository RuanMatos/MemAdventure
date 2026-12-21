import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';
const source = await readFile(new URL('../src/sect/ColonyProduction.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const p = await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));
test('research unlocks crops and validates planting', () => {
  let s = p.createProductionState();
  const land = () => true;
  assert.equal(p.plantCrop(s, 'wheat', 1, 1, land), s);
  s = p.tickProduction(s, 5, 0, 1, 0);
  const planted = p.plantCrop(s, 'wheat', 1, 1, land);
  assert.equal(planted.seeds, 18);
  assert.equal(p.plantCrop(planted, 'wheat', 1, 1, land), planted);
  assert.equal(p.plantCrop(planted, 'wheat', 2, 1, () => false), planted);
});
test('season and labor govern growth and harvest', () => {
  let s = p.tickProduction(p.createProductionState(), 10, 1, 1, 0);
  s = p.plantCrop(s, 'cotton', 0, 0, () => true);
  const winter = p.tickProduction(s, 10, 3, 0, 1);
  assert.equal(winter.plots[0].growth, 0);
  const grown = p.tickProduction(winter, 5, 1, 0, 1);
  assert.equal(grown.plots[0].growth, 1);
  assert.equal(p.harvestCrops(grown, 0).fiber, 0);
  assert.equal(p.harvestCrops(grown, 1).fiber, 6);
});
