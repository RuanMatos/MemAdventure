import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { CropKind, CropPlot } from '../sect/ColonyProduction';

const COLORS: Record<CropKind, string> = { wheat: '#c2aa55', cotton: '#a1b58a', herbs: '#5e9360' };

export function validCropLand(x: number, z: number, heightAt: (x: number, z: number) => number,
  occupied: (x: number, z: number) => boolean) {
  if (Math.hypot(x, z) > 62 || occupied(x, z)) return false;
  const h = heightAt(x, z);
  return h > 0.8 && [-0.9, 0.9].every(dx => [-0.9, 0.9].every(dz =>
    Math.abs(heightAt(x + dx, z + dz) - h) < 0.25));
}

export function CropFields({ plots, heightAt, preview }: {
  plots: CropPlot[]; heightAt: (x: number, z: number) => number; preview?: { x: number; z: number; valid: boolean } | null;
}) {
  const stalk = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const points: number[] = [];
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5, x = Math.cos(a), z = Math.sin(a);
      points.push(-z * 0.025, 0, x * 0.025, z * 0.025, 0, -x * 0.025,
        x * 0.16, 0.7 + (i % 2) * 0.16, z * 0.16);
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);
  useEffect(() => () => stalk.dispose(), [stalk]);
  const matrices = useMemo(() => {
    const dummy = new THREE.Object3D();
    const result: { crop: CropKind; matrix: THREE.Matrix4 }[] = [];
    for (const p of plots) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = p.x - 0.72 + i * 0.48, z = p.z - 0.72 + j * 0.48;
      dummy.position.set(x, heightAt(x, z) + 0.035, z);
      dummy.rotation.y = (i + j) * 1.7;
      dummy.scale.setScalar(0.12 + p.growth * 0.75);
      dummy.updateMatrix();
      result.push({ crop: p.crop, matrix: dummy.matrix.clone() });
    }
    return result;
  }, [plots, heightAt]);
  return <group>
    {plots.map(p => <mesh key={`${p.x},${p.z}`} position={[p.x, heightAt(p.x, p.z) + 0.025, p.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[1.95, 1.95]} /><meshStandardMaterial color="#61513a" roughness={1} />
    </mesh>)}
    {(['wheat', 'cotton', 'herbs'] as const).map(crop => {
      const entries = matrices.filter(m => m.crop === crop);
      return entries.length > 0 && <instancedMesh key={crop} args={[stalk, undefined, entries.length]}
        ref={mesh => { if (mesh) { entries.forEach((e, i) => mesh.setMatrixAt(i, e.matrix)); mesh.instanceMatrix.needsUpdate = true; } }}>
        <meshStandardMaterial color={COLORS[crop]} side={THREE.DoubleSide} roughness={0.9} />
      </instancedMesh>;
    })}
    {preview && <mesh position={[preview.x, heightAt(preview.x, preview.z) + 0.06, preview.z]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[2, 2]} /><meshBasicMaterial color={preview.valid ? '#74b58c' : '#c85e4e'} transparent opacity={0.5} />
    </mesh>}
  </group>;
}
