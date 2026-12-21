import * as THREE from 'three';
import { fbm2D, seededRandom } from './Noise';

export function addGroundCover(group: THREE.Group, heightAt: (x: number, z: number) => number, seed: number) {
  const random = seededRandom(seed + 821);
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < 7; i++) {
    const angle = i * 2.39996;
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const x = dx * random() * 0.15, z = dz * random() * 0.15;
    const h = 0.16 + random() * 0.26, w = 0.018 + random() * 0.018;
    const n = positions.length / 3;
    positions.push(x - dz * w, 0, z + dx * w, x + dz * w, 0, z - dx * w,
      x + dx * h * 0.22 - dz * w * 0.55, h * 0.62, z + dz * h * 0.22 + dx * w * 0.55,
      x + dx * h * 0.22 + dz * w * 0.55, h * 0.62, z + dz * h * 0.22 - dx * w * 0.55,
      x + dx * h * 0.55, h, z + dz * h * 0.55);
    indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, side: THREE.DoubleSide });
  const tiles = Array.from({ length: 16 }, () => [] as { matrix: THREE.Matrix4; color: THREE.Color }[]);
  const transform = new THREE.Object3D(), color = new THREE.Color();
  const dry = new THREE.Color(0x8c8655), green = new THREE.Color(0x526b3d);
  let count = 0;
  for (let i = 0; i < 42000 && count < 11000; i++) {
    const x = (random() - 0.5) * 126, z = (random() - 0.5) * 126;
    const y = heightAt(x, z);
    if (y < 1.8 || y > 12 || Math.hypot(x, z) < 4.3) continue;
    const patch = fbm2D(x * 0.15, z * 0.15, 2, 2, 0.5, seed + 90);
    if (random() > Math.max(0.12, 0.52 + patch * 0.7)) continue;
    transform.position.set(x, y - 0.045, z);
    transform.rotation.y = random() * Math.PI * 2;
    transform.scale.setScalar(0.65 + random() * 0.75);
    transform.updateMatrix();
    color.copy(green).lerp(dry, Math.max(0, Math.min(1, 0.24 + patch * 0.5 + random() * 0.2)));
    const tx = Math.min(3,Math.max(0,Math.floor((x+63)/31.5)));
    const tz = Math.min(3,Math.max(0,Math.floor((z+63)/31.5)));
    tiles[tz*4+tx].push({ matrix: transform.matrix.clone(), color: color.clone() });
    count++;
  }
  for (const tile of tiles) {
    if (!tile.length) continue;
    const grass = new THREE.InstancedMesh(geometry,material,tile.length);
    grass.receiveShadow = true;
    tile.forEach((item,i) => { grass.setMatrixAt(i,item.matrix); grass.setColorAt(i,item.color); });
    grass.computeBoundingSphere();
    group.add(grass);
  }
}
