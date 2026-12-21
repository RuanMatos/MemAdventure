import { WorldObstacles } from './WorldObstacles';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fbm2D, ridge2D, seededRandom } from './Noise';
import { addGroundCover } from './GroundCover';

export interface IslandWorld {
  group: THREE.Group;
  obstacles: WorldObstacles;
  treeMeshes: THREE.InstancedMesh[];
  setHarvestedTrees: (ids: readonly number[]) => void;
  getHeightAt: (x: number, z: number) => number;
  update: (dt: number, elapsed: number) => void;
}

const TERRAIN_SIZE = 160;
const SEGMENTS = 160;
const WATER_LEVEL = 0.0;
const ALTAR_HEIGHT = 4.2;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Generates a lush procedural Wuxia Spirit Island (~160x160m) with:
 * - Multi-biome vertex-colored terrain (sand, terraced jade grass, slate rock, spirit-snow peak)
 * - Animated translucent spirit-water plane
 * - Instanced bamboo groves, Wuxia pine trees, boulders, and glowing Spirit Qi Crystals
 * - Central ancient Wuxia Stone Altar & Torii-style Spirit Gate with levitating Qi runes
 */
export function createIslandWorld(seed = 8848, options: { showLegacyAltar?: boolean } = {}): IslandWorld {
  const group = new THREE.Group();
  group.name = 'WuxiaSpiritIsland';

  const rand = seededRandom(seed);
  // Leaf sprays on crossed cards, generated locally with a fixed seed.
  const leafSize = 128;
  const leafPixels = new Uint8Array(leafSize * leafSize * 4);
  const leafRandom = seededRandom(seed + 917);
  for (let leaf = 0; leaf < 520; leaf++) {
    const cx = 12 + leafRandom() * 104;
    const cy = 12 + leafRandom() * 104;
    const dx = (cx - 64) / 54, dy = (cy - 64) / 54;
    if (dx * dx + dy * dy > 0.75 + leafRandom() * 0.3) continue;
    const angle = leafRandom() * Math.PI;
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const tone = Math.floor(155 + leafRandom() * 100);
    for (let y = Math.max(0, Math.floor(cy - 6)); y < Math.min(leafSize, cy + 6); y++) {
      for (let x = Math.max(0, Math.floor(cx - 6)); x < Math.min(leafSize, cx + 6); x++) {
        const u = (x - cx) * ca + (y - cy) * sa;
        const v = -(x - cx) * sa + (y - cy) * ca;
        if (u * u / 30 + v * v / 5 > 1) continue;
        const i = (y * leafSize + x) * 4;
        leafPixels[i] = tone; leafPixels[i + 1] = tone; leafPixels[i + 2] = tone;
        leafPixels[i + 3] = 255;
      }
    }
  }
  const leafTexture = new THREE.DataTexture(leafPixels, leafSize, leafSize);
  leafTexture.magFilter = THREE.LinearFilter;
  leafTexture.minFilter = THREE.LinearMipMapLinearFilter;
  leafTexture.generateMipmaps = true;
  leafTexture.needsUpdate = true;
  const foliageCards = (width: number, height: number, elevation: number) => {
    const cards = [0, Math.PI / 3, Math.PI * 2 / 3].map((angle, index) => {
      const card = new THREE.PlaneGeometry(width, height);
      card.rotateX((index - 1) * 0.18);
      card.rotateY(angle);
      card.translate(0, elevation + index * 0.12, 0);
      return card;
    });
    const merged = mergeGeometries(cards)!;
    cards.forEach((card) => card.dispose());
    return merged;
  };
  const gridSize = SEGMENTS + 1;
  const heights = new Float32Array(gridSize * gridSize);

  // Peak offset in the north-northwest quadrant for dramatic Wuxia skyline
  const peakX = -16;
  const peakZ = -34;

  const sampleProceduralHeight = (x: number, z: number): number => {
    const distFromCenter = Math.hypot(x, z);
    // Organic coastline distortion
    const coastWarp = fbm2D(x * 0.018, z * 0.018, 3, 2.0, 0.5, seed + 11) * 14;
    const islandRadius = 70 + coastWarp;
    const radialNorm = distFromCenter / Math.max(24, islandRadius);

    // Smooth island falloff from center to seabed
    const islandMask = 1 - smoothstep(0.62, 1.06, radialNorm);
    const seabed = -3.8 + fbm2D(x * 0.03, z * 0.03, 2, 2.0, 0.5, seed + 23) * 0.9;

    // Base rolling hills & terraced mid-ground
    const baseNoise = fbm2D(x * 0.022, z * 0.022, 4, 2.0, 0.5, seed + 37);
    let landHeight = 2.0 + (baseNoise * 0.5 + 0.5) * 6.5;

    // Subtle Wuxia rice/spirit-field terracing on mid-elevations
    const terraceStep = 1.6;
    const terraced =
      Math.floor(landHeight / terraceStep) * terraceStep +
      smoothstep(0.15, 0.85, (landHeight % terraceStep) / terraceStep) * terraceStep;
    landHeight = lerp(landHeight, terraced, 0.42);

    // Dramatic Wuxia mountain peak
    const distToPeak = Math.hypot(x - peakX, z - peakZ);
    const peakEnvelope = Math.exp(-(distToPeak * distToPeak) / (2 * 21 * 21));
    const ridge = ridge2D(x * 0.032, z * 0.032, 4, 2.1, 0.52, seed + 71);
    const mountainHeight = peakEnvelope * (14.5 + ridge * 13.5);

    // Secondary eastern rocky outcrop
    const distToEast = Math.hypot(x - 34, z + 14);
    const eastOutcrop =
      Math.exp(-(distToEast * distToEast) / (2 * 13 * 13)) * (5.5 + ridge * 4.5);

    let h = lerp(seabed, landHeight + mountainHeight + eastOutcrop, islandMask);

    // Flatten central Spirit Altar plaza around (0, 0)
    const altarDist = distFromCenter;
    if (altarDist < 18) {
      const altarBlend = 1 - smoothstep(8.5, 18.0, altarDist);
      h = lerp(h, ALTAR_HEIGHT, altarBlend);
    }

    return h;
  };

  // Build terrain geometry
  const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, SEGMENTS, SEGMENTS);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let iz = 0; iz <= SEGMENTS; iz++) {
    for (let ix = 0; ix <= SEGMENTS; ix++) {
      const idx = iz * gridSize + ix;
      const vx = posAttr.getX(idx);
      const vz = posAttr.getZ(idx);
      const h = sampleProceduralHeight(vx, vz);
      heights[idx] = h;
      posAttr.setY(idx, h);
    }
  }
  terrainGeo.computeVertexNormals();

  // Exact barycentric height query matching PlaneGeometry triangulation
  const getHeightAt = (x: number, z: number): number => {
    const half = TERRAIN_SIZE * 0.5;
    if (x < -half || x > half || z < -half || z > half) {
      return sampleProceduralHeight(x, z);
    }

    const gx = ((x + half) / TERRAIN_SIZE) * SEGMENTS;
    const gz = ((z + half) / TERRAIN_SIZE) * SEGMENTS;

    const ix = Math.min(SEGMENTS - 1, Math.max(0, Math.floor(gx)));
    const iz = Math.min(SEGMENTS - 1, Math.max(0, Math.floor(gz)));

    const fx = gx - ix;
    const fz = gz - iz;

    const a = heights[iz * gridSize + ix];
    const b = heights[(iz + 1) * gridSize + ix];
    const c = heights[(iz + 1) * gridSize + (ix + 1)];
    const d = heights[iz * gridSize + (ix + 1)];

    if (fx + fz <= 1) {
      return a + fx * (d - a) + fz * (b - a);
    }
    return c + (1 - fx) * (b - c) + (1 - fz) * (d - c);
  };

  // Compute smooth biome vertex colors (sand -> jade grass -> slate rock -> spirit-snow peak)
  const normAttr = terrainGeo.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);

  const cWetSand = new THREE.Color(0x7e7559);
  const cSand = new THREE.Color(0xe2d2a7);
  const cJadeGrass = new THREE.Color(0x536747);
  const cLushGrass = new THREE.Color(0x78865b);
  const cSlateRock = new THREE.Color(0x4c5663);
  const cDarkSlate = new THREE.Color(0x363e48);
  const cSpiritSnow = new THREE.Color(0xdcf7f3);
  const tmpColor = new THREE.Color();
  const grassTmp = new THREE.Color();
  const rockTmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const ny = normAttr.getY(i); // 1 = flat, 0 = vertical cliff

    const detail = fbm2D(vx * 0.08, vz * 0.08, 2, 2.0, 0.5, seed + 199) * 0.5 + 0.5;
    grassTmp.copy(cJadeGrass).lerp(cLushGrass, detail);
    rockTmp.copy(cDarkSlate).lerp(cSlateRock, detail);

    if (vy < 0.35) {
      const t = smoothstep(-2.2, 0.35, vy);
      tmpColor.copy(cWetSand).lerp(cSand, t);
    } else if (vy < 2.2) {
      const t = smoothstep(0.9, 2.2, vy);
      tmpColor.copy(cSand).lerp(grassTmp, t);
    } else if (vy < 14.5) {
      const highRockBlend = smoothstep(9.2, 14.5, vy);
      tmpColor.copy(grassTmp).lerp(rockTmp, highRockBlend);
    } else {
      const snowBlend = smoothstep(14.5, 19.2, vy);
      tmpColor.copy(rockTmp).lerp(cSpiritSnow, snowBlend);
    }

    // Steep slopes blend into slate rock
    const slopeRock = 1 - smoothstep(0.62, 0.84, ny);
    tmpColor.lerp(rockTmp, slopeRock * 0.9);

    // Subtle stone-plaza tint around the central altar
    const altarDist = Math.hypot(vx, vz);
    if (altarDist < 10.5) {
      const plazaBlend = 1 - smoothstep(7.0, 10.5, altarDist);
      tmpColor.lerp(cSlateRock, plazaBlend * 0.55);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  // Tileable, seeded fine grain modulates the large-scale biome colors.
  const textureSize = 128;
  const texels = new Uint8Array(textureSize * textureSize * 4);
  const textureRandom = seededRandom(seed + 402);
  for (let i = 0; i < textureSize * textureSize; i++) {
    const shade = Math.round(218 + textureRandom() * 37);
    texels.set([shade, shade, shade, 255], i * 4);
  }
  const terrainGrain = new THREE.DataTexture(texels, textureSize, textureSize);
  terrainGrain.wrapS = terrainGrain.wrapT = THREE.RepeatWrapping;
  terrainGrain.repeat.set(80, 80);
  terrainGrain.magFilter = THREE.LinearFilter;
  terrainGrain.minFilter = THREE.LinearMipMapLinearFilter;
  terrainGrain.generateMipmaps = true;
  terrainGrain.needsUpdate = true;
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: terrainGrain,
    bumpMap: terrainGrain,
    bumpScale: 0.035,
    roughness: 0.86,
    metalness: 0.04,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  group.add(terrainMesh);
  addGroundCover(group, getHeightAt, seed);

  // Animated translucent Spirit-Water plane
  const waterGeo = new THREE.PlaneGeometry(460, 460, 72, 72);
  waterGeo.rotateX(-Math.PI / 2);
  const waterTime = { value: 0 };

  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x169aa8,
    emissive: 0x0b4b5c,
    emissiveIntensity: 0.35,
    roughness: 0.16,
    metalness: 0.25,
    transparent: true,
    opacity: 0.78,
  });
  waterMat.onBeforeCompile = shader => {
    shader.uniforms.uWaterTime = waterTime;
    shader.vertexShader = 'uniform float uWaterTime;\n' + shader.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        objectNormal = normalize(vec3(
          -0.0072 * cos(position.x * 0.08 + uWaterTime * 1.3),
           1.0,
           0.0072 * sin(position.z * 0.09 - uWaterTime * 1.05))); `)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.y += sin(position.x * 0.08 + uWaterTime * 1.3) * 0.09
          + cos(position.z * 0.09 - uWaterTime * 1.05) * 0.08;`);
  };
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // Helper to estimate terrain normal Y at any (x, z)
  const getSlopeY = (x: number, z: number): number => {
    const eps = 0.6;
    const hL = getHeightAt(x - eps, z);
    const hR = getHeightAt(x + eps, z);
    const hD = getHeightAt(x, z - eps);
    const hU = getHeightAt(x, z + eps);
    const dx = (hR - hL) / (2 * eps);
    const dz = (hU - hD) / (2 * eps);
    return 1 / Math.sqrt(dx * dx + 1 + dz * dz);
  };

  // --- Instanced Vegetation, Boulders & Spirit Qi Crystals ---
  const dummy = new THREE.Object3D();
  const obstacles = new WorldObstacles();
  const treeMeshes: THREE.InstancedMesh[] = [];
  const treeInstances = new Map<number, { meshes: THREE.InstancedMesh[]; index: number; matrix: THREE.Matrix4 }>();
  let lastHarvested = new Set<number>();
  let worldTime = 0;
  const falling = new Map<number, number>();
  const fallMatrix = new THREE.Matrix4(), pivotMatrix = new THREE.Matrix4(), spinMatrix = new THREE.Matrix4();
  const pivot = new THREE.Vector3();
  const hiddenMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  const registerTree = (id: number, index: number, meshes: THREE.InstancedMesh[]) => {
    const matrix = new THREE.Matrix4();
    meshes[0].getMatrixAt(index, matrix);
    treeInstances.set(id, { meshes, index, matrix });
  };
  const setHarvestedTrees = (ids: readonly number[]) => {
    const next = new Set(ids);
    for (const id of new Set([...lastHarvested, ...next])) {
      if (lastHarvested.has(id) === next.has(id)) continue;
      const item = treeInstances.get(id);
      if (!item) continue;
      if (next.has(id)) falling.set(id, worldTime);
      else {
        falling.delete(id);
        for (const mesh of item.meshes) {
          mesh.setMatrixAt(item.index, item.matrix);
          mesh.instanceMatrix.needsUpdate = true;
        }
      }
    }
    lastHarvested = next;
    obstacles.setHarvested(ids);
  };

  // 1. Bamboo Groves (culms + foliage tops)
  const bambooPositions: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];
  for (let i = 0; i < 650 && bambooPositions.length < 150; i++) {
    const x = (rand() - 0.5) * 130;
    const z = (rand() - 0.5) * 130;
    if (Math.hypot(x, z) < 12.5) continue; // Keep altar clear
    const y = getHeightAt(x, z);
    if (y < 2.2 || y > 8.5) continue;
    if (getSlopeY(x, z) < 0.82) continue;

    // Cluster bamboo in groves using noise
    const grove = fbm2D(x * 0.05, z * 0.05, 2, 2.0, 0.5, seed + 303);
    if (grove < -0.05) continue;

    bambooPositions.push({
      x,
      y,
      z,
      scale: 0.75 + rand() * 0.65,
      rot: rand() * Math.PI * 2,
    });
  }

  if (bambooPositions.length > 0) {
    const culmGeo = new THREE.CylinderGeometry(0.11, 0.16, 6.2, 6);
    culmGeo.translate(0, 3.1, 0);
    const culmMat = new THREE.MeshStandardMaterial({
      color: 0x78845a,
      roughness: 0.55,
    });
    const culmInst = new THREE.InstancedMesh(culmGeo, culmMat, bambooPositions.length);
    culmInst.castShadow = true;
    culmInst.receiveShadow = true;

    const leafGeo = foliageCards(2.2, 2.8, 6.0);
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x586e44,
      map: leafTexture, alphaTest: 0.38, side: THREE.DoubleSide,
      roughness: 0.75,
    });
    const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, bambooPositions.length);
    leafInst.castShadow = true;

    bambooPositions.forEach((p, idx) => {
      dummy.position.set(p.x, p.y - 0.1, p.z);
      dummy.rotation.set((rand() - 0.5) * 0.08, p.rot, (rand() - 0.5) * 0.08);
      dummy.scale.set(p.scale, p.scale * (0.9 + rand() * 0.35), p.scale);
      dummy.updateMatrix();
      culmInst.setMatrixAt(idx, dummy.matrix);
      leafInst.setMatrixAt(idx, dummy.matrix);
      obstacles.add({ id: idx, kind: 'tree', x: p.x, z: p.z, y: p.y, radius: .16*p.scale, height: 6.2*p.scale });
      registerTree(idx, idx, [culmInst, leafInst]);
    });
    culmInst.userData.treeIds = leafInst.userData.treeIds = bambooPositions.map((_, i) => i);
    treeMeshes.push(culmInst, leafInst);
    group.add(culmInst, leafInst);
  }

  // 2. Wuxia Pine Trees (higher terraces & mountain slopes)
  const pinePositions: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];
  for (let i = 0; i < 650 && pinePositions.length < 95; i++) {
    const x = (rand() - 0.5) * 134;
    const z = (rand() - 0.5) * 134;
    if (Math.hypot(x, z) < 13.5) continue;
    const y = getHeightAt(x, z);
    if (y < 4.5 || y > 15.5) continue;
    if (getSlopeY(x, z) < 0.72) continue;

    pinePositions.push({
      x,
      y,
      z,
      scale: 0.8 + rand() * 0.75,
      rot: rand() * Math.PI * 2,
    });
  }

  if (pinePositions.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.2, 0.36, 3.6, 6);
    trunkGeo.translate(0, 1.8, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x4b382a,
      roughness: 0.9,
    });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, pinePositions.length);
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = true;
    const branches = Array.from({ length: 5 }, (_, i) => {
      const angle = i * Math.PI * 2 / 5;
      const branch = new THREE.CylinderGeometry(0.045, 0.13, 2.0, 5);
      branch.rotateZ(0.95);
      branch.rotateY(angle);
      branch.translate(Math.cos(angle) * 0.72, 3.35 + i * 0.18, -Math.sin(angle) * 0.72);
      return branch;
    });
    const branchGeo = mergeGeometries(branches)!;
    branches.forEach((branch) => branch.dispose());
    const branchInst = new THREE.InstancedMesh(branchGeo, trunkMat, pinePositions.length);
    branchInst.castShadow = true;

    const crownLowerGeo = foliageCards(4.2, 2.3, 3.6);
    const crownUpperGeo = foliageCards(2.9, 2.5, 5.1);
    const pineMat = new THREE.MeshStandardMaterial({
      color: 0x405b43,
      map: leafTexture, alphaTest: 0.38, side: THREE.DoubleSide,
      roughness: 0.82,
    });
    const crownLowerInst = new THREE.InstancedMesh(crownLowerGeo, pineMat, pinePositions.length);
    const crownUpperInst = new THREE.InstancedMesh(crownUpperGeo, pineMat, pinePositions.length);
    crownLowerInst.castShadow = true;
    crownUpperInst.castShadow = true;

    pinePositions.forEach((p, idx) => {
      dummy.position.set(p.x, p.y - 0.15, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);
      branchInst.setMatrixAt(idx, dummy.matrix);
      crownLowerInst.setMatrixAt(idx, dummy.matrix);
      crownUpperInst.setMatrixAt(idx, dummy.matrix);
      obstacles.add({ id: 1000+idx, kind: 'tree', x: p.x, z: p.z, y: p.y, radius: .36*p.scale, height: 4*p.scale });
      registerTree(1000+idx, idx, [trunkInst, branchInst, crownLowerInst, crownUpperInst]);
    });
    const pineMeshes = [trunkInst, branchInst, crownLowerInst, crownUpperInst];
    for (const mesh of pineMeshes) mesh.userData.treeIds = pinePositions.map((_, i) => 1000+i);
    treeMeshes.push(...pineMeshes);
    group.add(...pineMeshes);
  }

  // 3. Boulders (shoreline, cliffs, mountain base)
  const boulderCount = 85;
  const boulderGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const boulderMat = new THREE.MeshStandardMaterial({
    color: 0x5c6672,
    roughness: 0.92,
    flatShading: true,
  });
  const boulderInst = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderCount);
  boulderInst.castShadow = true;
  boulderInst.receiveShadow = true;

  let bIdx = 0;
  for (let i = 0; i < 400 && bIdx < boulderCount; i++) {
    const x = (rand() - 0.5) * 140;
    const z = (rand() - 0.5) * 140;
    if (Math.hypot(x, z) < 11.5) continue;
    const y = getHeightAt(x, z);
    if (y < -0.4 || y > 18.0) continue;

    const sx = 0.6 + rand() * 1.4;
    const sy = 0.45 + rand() * 0.95;
    const sz = 0.6 + rand() * 1.3;
    dummy.position.set(x, y + sy * 0.25, z);
    dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    obstacles.add({ id: 2000+bIdx, kind: 'rock', x, z, y: y-sy*.5, radius: Math.max(sx,sz)*.8, height: sy*1.5 });
    boulderInst.setMatrixAt(bIdx++, dummy.matrix);
  }
  boulderInst.count = bIdx;
  group.add(boulderInst);

  // 4. Glowing Cyan/Jade Spirit Qi Crystals
  const crystalCount = 48;
  const crystalGeo = new THREE.OctahedronGeometry(0.45, 0);
  crystalGeo.scale(0.65, 2.1, 0.65);
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x5efce8,
    emissive: 0x00e5c3,
    emissiveIntensity: 1.5,
    roughness: 0.15,
    metalness: 0.2,
  });
  const crystalInst = new THREE.InstancedMesh(crystalGeo, crystalMat, crystalCount);

  let cIdx = 0;
  for (let i = 0; i < 500 && cIdx < crystalCount; i++) {
    const x = (rand() - 0.5) * 130;
    const z = (rand() - 0.5) * 130;
    const dist = Math.hypot(x, z);
    if (dist < 10.5 && dist > 6.5) continue; // Avoid clipping altar steps
    if (dist <= 6.5) continue;
    const y = getHeightAt(x, z);
    if (y < 1.5) continue;

    const scale = 0.65 + rand() * 1.25;
    dummy.position.set(x, y + scale * 0.55, z);
    dummy.rotation.set((rand() - 0.5) * 0.35, rand() * Math.PI * 2, (rand() - 0.5) * 0.35);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    obstacles.add({ id: 3000+cIdx, kind: 'crystal', x, z, y, radius: .32*scale, height: 1.8*scale });
    crystalInst.setMatrixAt(cIdx++, dummy.matrix);
  }
  crystalInst.count = cIdx;
  group.add(crystalInst);

  // --- Central Ancient Wuxia Stone Altar & Torii-Style Spirit Gate ---
  let updateAltar = (_elapsed: number): void => {};
  if (options.showLegacyAltar !== false) {
  const altarGroup = new THREE.Group();
  altarGroup.position.set(0, ALTAR_HEIGHT, 0);

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x626c78,
    roughness: 0.85,
    metalness: 0.08,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0x3b444f,
    roughness: 0.78,
    metalness: 0.12,
  });
  const jadeGlowMat = new THREE.MeshStandardMaterial({
    color: 0x72fff0,
    emissive: 0x10e8c6,
    emissiveIntensity: 1.6,
    roughness: 0.2,
    metalness: 0.3,
  });

  // 3 stepped stone dais tiers
  const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.6, 0.45, 16), stoneMat);
  tier1.position.y = 0.225;
  tier1.receiveShadow = true;
  tier1.castShadow = true;

  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.8, 0.45, 16), darkStoneMat);
  tier2.position.y = 0.675;
  tier2.receiveShadow = true;
  tier2.castShadow = true;

  const tier3 = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.1, 0.35, 16), stoneMat);
  tier3.position.y = 1.075;
  tier3.receiveShadow = true;
  tier3.castShadow = true;

  const daisRing = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.07, 8, 48), jadeGlowMat);
  daisRing.rotation.x = Math.PI / 2;
  daisRing.position.y = 0.91;

  altarGroup.add(tier1, tier2, tier3, daisRing);

  // Torii-style Spirit Gate pillars & lintels
  const pillarGeo = new THREE.CylinderGeometry(0.36, 0.44, 7.2, 12);
  const plinthGeo = new THREE.BoxGeometry(1.25, 0.6, 1.25);

  for (const side of [-1, 1]) {
    const px = side * 3.4;
    const plinth = new THREE.Mesh(plinthGeo, darkStoneMat);
    plinth.position.set(px, 1.5, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;

    const pillar = new THREE.Mesh(pillarGeo, stoneMat);
    pillar.position.set(px, 5.1, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;

    altarGroup.add(plinth, pillar);
  }

  // Lower tie beam (Nuki)
  const nuki = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.42, 0.52), darkStoneMat);
  nuki.position.set(0, 6.8, 0);
  nuki.castShadow = true;

  // Upper main lintel (Kasagi) + upturned Wuxia eaves
  const kasagi = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.58, 0.85), darkStoneMat);
  kasagi.position.set(0, 8.65, 0);
  kasagi.castShadow = true;

  const kasagiCap = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.25, 1.05), stoneMat);
  kasagiCap.position.set(0, 9.0, 0);
  kasagiCap.castShadow = true;

  const leftEave = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 0.9), darkStoneMat);
  leftEave.position.set(-5.3, 8.95, 0);
  leftEave.rotation.z = -0.24;
  leftEave.castShadow = true;

  const rightEave = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 0.9), darkStoneMat);
  rightEave.position.set(5.3, 8.95, 0);
  rightEave.rotation.z = 0.24;
  rightEave.castShadow = true;

  altarGroup.add(nuki, kasagi, kasagiCap, leftEave, rightEave);

  // Floating glowing Spirit Rings & Runes inside the Gate
  const floatingCenter = new THREE.Group();
  floatingCenter.position.set(0, 4.6, 0);

  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.06, 10, 42), jadeGlowMat);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.05, 10, 36), jadeGlowMat);
  const coreCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), jadeGlowMat);
  coreCrystal.scale.set(0.8, 1.45, 0.8);

  floatingCenter.add(outerRing, innerRing, coreCrystal);

  // Orbiting rune shards
  const runeShards: THREE.Mesh[] = [];
  const runeCount = 6;
  const runeGeo = new THREE.OctahedronGeometry(0.18, 0);
  runeGeo.scale(0.7, 1.6, 0.7);
  for (let i = 0; i < runeCount; i++) {
    const rune = new THREE.Mesh(runeGeo, jadeGlowMat);
    runeShards.push(rune);
    floatingCenter.add(rune);
  }

  const altarLight = new THREE.PointLight(0x38f9d7, 3.5, 28, 1.5);
  altarLight.position.set(0, 0, 0);
  floatingCenter.add(altarLight);

  altarGroup.add(floatingCenter);
  group.add(altarGroup);

  updateAltar = (elapsed: number): void => {
    // Gentle levitation & rotation of central Spirit Gate rings and runes
    floatingCenter.position.y = 4.6 + Math.sin(elapsed * 1.6) * 0.28;
    outerRing.rotation.y = elapsed * 0.55;
    outerRing.rotation.x = Math.sin(elapsed * 0.7) * 0.25;
    innerRing.rotation.y = -elapsed * 0.85;
    innerRing.rotation.z = Math.cos(elapsed * 0.6) * 0.35;
    coreCrystal.rotation.y = elapsed * 1.1;

    for (let i = 0; i < runeShards.length; i++) {
      const angle = (i / runeShards.length) * Math.PI * 2 + elapsed * 0.75;
      const radius = 2.35;
      runeShards[i].position.set(
        Math.cos(angle) * radius,
        Math.sin(elapsed * 2.2 + i * 1.1) * 0.35,
        Math.sin(angle) * radius
      );
      runeShards[i].rotation.y = -angle;
    }
  };
  }

  // Update loop for spirit-water ripples and optional legacy altar.
  const update = (_dt: number, elapsed: number): void => {
    worldTime = elapsed;
    for (const [id, start] of falling) {
      const item = treeInstances.get(id);
      if (!item) { falling.delete(id); continue; }
      const t = Math.min(1, Math.max(0, (elapsed-start)/.8));
      pivot.setFromMatrixPosition(item.matrix);
      pivotMatrix.makeTranslation(pivot.x, pivot.y, pivot.z);
      spinMatrix.makeRotationZ(t*t*1.35);
      fallMatrix.makeTranslation(-pivot.x,-pivot.y,-pivot.z).premultiply(spinMatrix).premultiply(pivotMatrix).multiply(item.matrix);
      for (const mesh of item.meshes) {
        mesh.setMatrixAt(item.index, t >= 1 ? hiddenMatrix : fallMatrix);
        mesh.instanceMatrix.needsUpdate = true;
      }
      if (t >= 1) falling.delete(id);
    }
    updateAltar(elapsed);
    // Subtle animated ripples on the Spirit-Water plane
    waterTime.value = elapsed;
  };

  return {
    group,
    obstacles,
    treeMeshes,
    setHarvestedTrees,
    getHeightAt,
    update,
  };
}
