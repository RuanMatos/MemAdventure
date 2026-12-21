import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

export function CourtyardPath({ heightAt }: { heightAt: (x: number, z: number) => number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const stones = useMemo(() => {
    const result: { matrix: THREE.Matrix4; color: THREE.Color }[] = [];
    const dummy = new THREE.Object3D();
    let seed = 8127;
    const random = () => { seed = (Math.imul(seed,1664525)+1013904223) >>> 0; return seed/4294967296; };
    for (let row=0; row<12; row++) for (let col=0; col<3; col++) {
      const x = (col-1)*.69 + (row%2 ? .12 : -.12);
      const z = 4.15 + row*.68;
      dummy.position.set(x,heightAt(x,z)+.015,z);
      dummy.rotation.set(0,(random()-.5)*.08,0);
      dummy.scale.set(.61+random()*.04,.055,.58+random()*.04);
      dummy.updateMatrix();
      result.push({ matrix: dummy.matrix.clone(),
        color: new THREE.Color(0x777b6d).lerp(new THREE.Color(0xa39b80),random()*.65) });
    }
    return result;
  }, [heightAt]);
  useLayoutEffect(() => {
    if (!mesh.current) return;
    stones.forEach((stone,i) => { mesh.current!.setMatrixAt(i,stone.matrix); mesh.current!.setColorAt(i,stone.color); });
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [stones]);
  return <instancedMesh ref={mesh} args={[undefined,undefined,stones.length]} receiveShadow>
    <boxGeometry args={[1,1,1]} />
    <meshStandardMaterial roughness={.92} />
  </instancedMesh>;
}
