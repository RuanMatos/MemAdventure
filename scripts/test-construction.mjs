import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';
const source = await readFile(new URL('../src/sect/ConstructionPhysics.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const physics = await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));
const piece = (id, kind, x, y, z) => ({ id, kind, x, y, z });
test('placement rejects overlap and unsupported cells', () => {
  const f = piece('f', 'foundation', 0, 0, 0);
  assert.equal(physics.canPlacePiece([f], piece('a', 'wall', 0, 0, 0)), false);
  assert.equal(physics.canPlacePiece([f], piece('a', 'floor', 5, 2, 0)), false);
  assert.equal(physics.canPlacePiece([f], piece('a', 'column', 0, 1, 0)), true);
});
test('removing foundation collapses dependent pieces', () => {
  const f = piece('f', 'foundation', 0, 0, 0);
  const c = piece('c', 'column', 0, 1, 0);
  const r = physics.removeAndCollapse([f, c], 'f');
  assert.deepEqual(r.collapsed.map(p => p.id), ['c']);
});
test('stairs connect adjacent storeys', () => {
  const pieces = [piece('f', 'foundation', 0, 0, 0), { ...piece('s', 'stairs', 1, 0, 0), rotation: 1 }, piece('u', 'floor', 2, 1, 0)];
  assert.deepEqual(physics.findConstructionPath(pieces, 'f', 'u'), ['f', 's', 'u']);
});
test('floor, wall and roof support follows storeys', () => {
  const f = piece('f', 'foundation', 0, 0, 0);
  const floor = piece('floor', 'floor', 0, 1, 0);
  const wall = piece('wall', 'wall', 0, 2, 0);
  const roof = piece('roof', 'roof', 0, 3, 0);
  assert.ok(physics.canPlacePiece([f], floor));
  assert.ok(physics.canPlacePiece([f, floor], wall));
  assert.ok(physics.canPlacePiece([f, floor, wall], roof));
  assert.equal(physics.canPlacePiece([f], roof), false);
});
test('terrain path avoids blocked cells and steep slopes', () => {
  const path = physics.findTerrainPath({ x: 0, z: 0 }, { x: 2, z: 0 }, () => 0, {
    blocked: (x, z) => x === 1 && z === 0
  });
  assert.ok(path && path.length > 3);
  assert.equal(physics.findTerrainPath({ x: 0, z: 0 }, { x: 1, z: 0 },
    x => x === 0 ? 0 : 10, { maxVisited: 20 }), null);
});
