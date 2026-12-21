import { useEffect, useMemo, useLayoutEffect, useRef } from 'react';
import type { ConstructionPiece } from '../sect/ConstructionPhysics';
import { piecePosition } from '../sect/ConstructionSpace';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type ArchitecturalPiece = 'foundation' | 'floor' | 'wall' | 'column' | 'stairs' | 'roof' | 'door';
export interface ConstructionRendererProps {
  type: ArchitecturalPiece;
  position: [number, number, number];
  rotation?: number;
  preview?: boolean;
  roofProfile?: 'ridge' | 'slope';
}

type Surface = 'wood' | 'stone' | 'tile';
function makeTexture(surface: Surface): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(256, 256);
  let seed = 9321;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const noise = random() - 0.5;
    let v: number;
    let rgb: number[];
    if (surface === 'wood') {
      v = 9 * Math.sin(x * 0.42 + 2 * Math.sin(y * 0.025)) +
          5 * Math.sin(x * 1.5 + Math.sin(y * 0.06)) + noise * 12;
      rgb = [112 + v, 63 + v * 0.7, 40 + v * 0.45];
    } else if (surface === 'stone') {
      v = 8 * Math.sin(x * 0.07 + Math.sin(y * 0.09) * 2) + noise * 25;
      rgb = [113 + v, 111 + v, 99 + v];
    } else {
      const row = Math.floor(y / 32);
      const u = ((x + (row % 2) * 16) % 32) / 32;
      const seam = y % 32 < 2 ? -25 : 0;
      v = Math.cos(u * Math.PI * 2) * 9 + noise * 7 + seam;
      rgb = [54 + v, 83 + v, 79 + v];
    }
    const i = (y * 256 + x) * 4;
    image.data[i] = rgb[0]; image.data[i + 1] = rgb[1]; image.data[i + 2] = rgb[2]; image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

// Shared materials and geometry live for the lifetime of the scene.
let shared: ReturnType<typeof createShared> | undefined;
function createShared() {
  const materials = {} as Record<Surface, THREE.MeshStandardMaterial>;
  for (const surface of ['wood', 'stone', 'tile'] as const) {
    materials[surface] = new THREE.MeshStandardMaterial({
      map: makeTexture(surface), roughness: surface === 'tile' ? 0.48 : 0.86,
      side: THREE.DoubleSide
    });
  }
  return { materials, geometries: new Map<string, Partial<Record<Surface, THREE.BufferGeometry>>>() };
}

function pieceGeometry(type: ArchitecturalPiece, roofProfile: 'ridge' | 'slope') {
  const cache = shared!.geometries;
  const cacheKey = type === 'roof' ? `${type}:${roofProfile}` : type;
  const cached = cache.get(cacheKey);
  if (cached) return cached;
  const parts: Record<Surface, THREE.BufferGeometry[]> = { wood: [], stone: [], tile: [] };
  const add = (geometry: THREE.BufferGeometry, surface: Surface, x: number, y: number, z: number) => {
    geometry.translate(x, y, z);
    parts[surface].push(geometry);
  };
  const box = (s: Surface, w: number, h: number, d: number, x: number, y: number, z: number) =>
    add(new THREE.BoxGeometry(w, h, d), s, x, y, z);
  if (type === 'foundation') {
    box('stone', 2, 0.28, 2, 0, 0.14, 0);
    box('stone', 2.06, 0.08, 2.06, 0, 0.32, 0);
  } else if (type === 'floor') {
    for (let i = 0; i < 8; i++) box('wood', 0.246, 0.13, 2, -0.875 + i * 0.25, 0.065, 0);
  } else if (type === 'column') {
    box('stone', 0.42, 0.22, 0.42, 0, 0.11, 0);
    add(new THREE.CylinderGeometry(0.14, 0.18, 2, 16), 'wood', 0, 1.15, 0);
    box('wood', 0.46, 0.19, 0.46, 0, 2.12, 0);
  } else if (type === 'wall' || type === 'door') {
    if (type === 'wall') box('stone', 2, 2.2, 0.15, 0, 1.1, 0);
    for (const x of [-0.92, 0.92]) box('wood', 0.15, 2.25, 0.23, x, 1.12, 0);
    box('wood', 2.1, 0.16, 0.25, 0, 2.16, 0);
    if (type === 'door') {
      for (const x of [-0.42, 0.42]) {
        box('wood', 0.81, 2, 0.11, x, 1, 0);
        for (const dx of [-0.23, 0, 0.23]) box('wood', 0.025, 0.85, 0.14, x + dx, 1.5, 0);
      }
    } else {
      box('wood', 2, 0.13, 0.2, 0, 0.15, 0);
      // Timber lattice on both faces of the plaster panels.
      for (const side of [-1, 1]) {
        const z = side * 0.095;
        box('wood', 1.75, 0.08, 0.05, 0, 1.05, z);
        box('wood', 1.75, 0.07, 0.05, 0, 1.92, z);
        for (const x of [-0.6, -0.3, 0, 0.3, 0.6])
          box('wood', 0.035, 0.83, 0.045, x, 1.49, z);
        box('wood', 1.72, 0.035, 0.045, 0, 1.49, z);
      }
    }
  } else if (type === 'stairs') {
    for (let i = 0; i < 8; i++) box('stone', 1.7, (i + 1) * 0.26, 0.25, 0, (i + 1) * 0.13, 0.875 - i * 0.25);
  } else if (type === 'roof') {
    const roof = new THREE.PlaneGeometry(2, 2, 24, 24);
    roof.rotateX(-Math.PI / 2);
    const vertices = roof.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i), z = vertices.getZ(i);
      const t = (z + 1) * 0.5;
      const height = roofProfile === 'ridge' ? 0.8 + 0.12 * (1 - Math.abs(z)) : 0.8 * (1 - t);
      const eave = 0.13 * Math.pow(Math.abs(x), 6) * Math.pow(Math.abs(z), 3);
      vertices.setY(i, height + eave + 0.035 * Math.pow(0.5 + 0.5 * Math.cos(x * Math.PI * 8), 4));
    }
    roof.computeVertexNormals();
    add(roof, 'tile', 0, 0, 0);
    if (roofProfile === 'ridge') box('tile', 2, 0.09, 0.12, 0, 0.93, 0);
    box('wood', 2, 0.08, 2, 0, -0.04, 0);
  }
  const result: Partial<Record<Surface, THREE.BufferGeometry>> = {};
  for (const surface of ['wood', 'stone', 'tile'] as const) {
    if (!parts[surface].length) continue;
    result[surface] = mergeGeometries(parts[surface])!;
    parts[surface].forEach(g => g.dispose());
  }
  cache.set(cacheKey, result);
  return result;
}

export function ConstructionRenderer({ type, position, rotation = 0, preview = false, roofProfile = 'ridge' }: ConstructionRendererProps) {
  const materials = useMemo(() => {
    shared ??= createShared();
    if (!preview) return shared.materials;
    return Object.fromEntries(Object.entries(shared.materials).map(([key, mat]) => {
      const ghost = mat.clone();
      ghost.transparent = true;
      ghost.opacity = 0.55;
      ghost.depthWrite = false;
      return [key, ghost];
    })) as Record<Surface, THREE.MeshStandardMaterial>;
  }, [preview]);
  useEffect(() => () => {
    if (preview) Object.values(materials).forEach(m => m.dispose());
  }, [materials, preview]);
  const geometries = pieceGeometry(type, roofProfile);
  return <group position={position} rotation={[0, rotation, 0]} dispose={null}>
    {(['wood', 'stone', 'tile'] as const).map(surface => geometries[surface] &&
      <mesh key={surface} geometry={geometries[surface]} material={materials[surface]}
        castShadow={!preview} receiveShadow={!preview} />)}
  </group>;
}

function SurfaceBatch({ geometry, mat, pieces }: {
  geometry: THREE.BufferGeometry; mat: THREE.Material; pieces: ConstructionPiece[];
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!mesh.current) return;
    const transform = new THREE.Object3D();
    pieces.forEach((p,i) => {
      transform.position.set(...piecePosition(p));
      transform.rotation.y = (p.rotation ?? 0)*Math.PI/2;
      transform.updateMatrix();
      mesh.current!.setMatrixAt(i,transform.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [pieces]);
  return <instancedMesh ref={mesh} args={[geometry,mat,pieces.length]} castShadow receiveShadow dispose={null} />;
}

export function ConstructionBatch({ pieces }: { pieces: ConstructionPiece[] }) {
  const groups = useMemo(() => {
    shared ??= createShared();
    const grouped = new Map<string,ConstructionPiece[]>();
    for (const p of pieces) {
      const key = p.kind + ':' + (p.kind === 'roof' ? p.roofProfile ?? 'ridge' : '');
      const group = grouped.get(key) ?? [];
      group.push(p); grouped.set(key,group);
    }
    return [...grouped].map(([key,items]) => {
      const first = items[0];
      return { key, items, geometry: pieceGeometry(first.kind,first.roofProfile ?? 'ridge') };
    });
  }, [pieces]);
  return <>{groups.flatMap(g => (['wood','stone','tile'] as const).map(surface =>
    g.geometry[surface] && <SurfaceBatch key={g.key+surface} geometry={g.geometry[surface]!}
      mat={shared!.materials[surface]} pieces={g.items} />))}</>;
}
