import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
async function load(path) {
  const result=await build({entryPoints:[path],bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent'});
  return import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
}
const catalog=await load('src/entities/WildlifeCatalog.ts');
const geometry=await load('src/components/WildlifeGeometry.ts');
const dna=await load('src/entities/SpeciesDNA.ts');

test('catalog identifiers and deterministic DNA are valid',()=>{
  assert.equal(new Set(catalog.WILDLIFE.map(e=>e.id)).size,catalog.WILDLIFE.length);
  for(const entry of catalog.WILDLIFE) {
    const a=catalog.createWildlifeDNA(entry,123);
    assert.deepEqual(a,catalog.createWildlifeDNA(entry,123));
    assert.equal(a.form,entry.form);
    assert.ok(a.scale.every(n=>n>0 && Number.isFinite(n)));
  }
});
test('all animal forms produce finite colored geometry and reuse caches',()=>{
  for(const entry of catalog.WILDLIFE) {
    const d=catalog.createWildlifeDNA(entry,123);
    const parts=geometry.getWildlifeParts(d);
    assert.equal(parts,geometry.getWildlifeParts(d));
    for(const part of [parts.body,parts.head,parts.leg,parts.tail,parts.far,parts.wing].filter(Boolean)) {
      const pos=part.getAttribute('position'), color=part.getAttribute('color');
      assert.ok(pos.count>0 && color.count===pos.count,entry.id);
      assert.ok([...pos.array].every(Number.isFinite),entry.id);
    }
  }
});
test('offspring retains a parent form and legacy contracts',()=>{
  const a=catalog.createWildlifeDNA(catalog.WILDLIFE[0],1);
  const b=catalog.createWildlifeDNA(catalog.WILDLIFE[1],2);
  const child=dna.breedSpeciesDNA(a,b,3);
  assert.ok([a.form,b.form].includes(child.form));
  assert.ok(child.scale.every(n=>n>0));
});
