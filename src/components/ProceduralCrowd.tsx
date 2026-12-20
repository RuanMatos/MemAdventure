import React, { useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Instance, Instances, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import {
  BodyPartKey,
  breedSpeciesDNA,
  createRng,
  generateSpeciesDNA,
  SpeciesDNA,
} from '../entities/SpeciesDNA';
import type { VFXEvent } from './EcoVFX';
import { RiggedCreature } from './RiggedCreature';

export interface EntityAgent {
  id: number;
  dna: SpeciesDNA;
  position: THREE.Vector3;
  target: THREE.Vector3;
  rotationY: number;
  phaseOffset: number;
  energy: number;
  breedCooldown: number;
  alive: boolean;
}

const MODEL_PATH = '/models/creature_parts.glb';
const RIGGED_LOD_DISTANCE_SQ = 22 * 22;

const ALL_BODY_PARTS: BodyPartKey[] = [
  'head_horn',
  'head_visor',
  'head_beast',
  'torso_heavy',
  'torso_slim',
  'tail_spike',
  'wing_bat',
];

const DEFAULT_HEIGHT_FN = () => 0;

useGLTF.preload(MODEL_PATH);

function pickLandPoint(
  rng: () => number,
  areaSize: number,
  heightAt: (x: number, z: number) => number,
  hasTerrain: boolean
): THREE.Vector3 {
  const half = areaSize * 0.5;
  for (let attempt = 0; attempt < 24; attempt++) {
    const cx = (rng() - 0.5) * areaSize;
    const cz = (rng() - 0.5) * areaSize;
    if (Math.abs(cx) > half || Math.abs(cz) > half) continue;
    const h = heightAt(cx, cz);
    if (!hasTerrain || (h > 0.6 && h < 24)) {
      return new THREE.Vector3(cx, h, cz);
    }
  }
  return new THREE.Vector3(0, heightAt(0, 0), 0);
}

export const ProceduralCrowd: React.FC<{
  initialCount?: number;
  maxPopulation?: number;
  areaSize?: number;
  getHeightAt?: (x: number, z: number) => number;
  onSelectAgent?: (agent: EntityAgent | null) => void;
  selectedAgent?: EntityAgent | null;
  eventsRef?: React.MutableRefObject<VFXEvent[]>;
}> = ({
  initialCount = 45,
  maxPopulation = 90,
  areaSize = 90,
  getHeightAt,
  onSelectAgent,
  selectedAgent,
  eventsRef,
}) => {
  const hasTerrain = Boolean(getHeightAt);
  const heightAt = getHeightAt ?? DEFAULT_HEIGHT_FN;

  const gltf = useGLTF(MODEL_PATH);
  const [renderTick, setRenderTick] = useState(0);
  const nextIdRef = useRef(1);
  const lodTimerRef = useRef(0);
  const nearIdsRef = useRef<Set<number>>(new Set());

  const partAssets = useMemo(() => {
    const nodes = gltf.nodes as Record<string, THREE.Object3D | undefined>;
    const fallbackMat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.2 });
    const map = {} as Record<
      BodyPartKey,
      { geometry: THREE.BufferGeometry; material: THREE.Material }
    >;
    for (const key of ALL_BODY_PARTS) {
      const node = nodes[key];
      if (node && node instanceof THREE.Mesh && node.geometry) {
        const mat = Array.isArray(node.material) ? node.material[0] : node.material;
        map[key] = {
          geometry: node.geometry,
          material: mat ?? fallbackMat,
        };
      } else {
        map[key] = {
          geometry: new THREE.BoxGeometry(0.4, 0.4, 0.4),
          material: fallbackMat,
        };
      }
    }
    return map;
  }, [gltf.nodes]);

  const agentsRef = useRef<EntityAgent[] | null>(null);
  if (agentsRef.current === null) {
    const baseSpecies: SpeciesDNA[] = [];
    for (let i = 0; i < 8; i++) {
      baseSpecies.push(generateSpeciesDNA(7000 + i * 911));
    }
    const hybrids: SpeciesDNA[] = [];
    for (let i = 0; i < 4; i++) {
      hybrids.push(breedSpeciesDNA(baseSpecies[i * 2], baseSpecies[i * 2 + 1], 9500 + i * 313));
    }
    const speciesPool = [...baseSpecies, ...hybrids];

    const initial: EntityAgent[] = [];
    for (let i = 0; i < initialCount; i++) {
      const seed = 7000 + i * 911;
      const rng = createRng(seed);
      const dna = speciesPool[i % speciesPool.length];
      const pos = pickLandPoint(rng, areaSize, heightAt, hasTerrain);
      const target = pickLandPoint(rng, areaSize, heightAt, hasTerrain);

      initial.push({
        id: nextIdRef.current++,
        dna,
        position: pos,
        target,
        rotationY: rng() * Math.PI * 2,
        phaseOffset: rng() * Math.PI * 2,
        energy: 55 + rng() * 40,
        breedCooldown: 5 + rng() * 10,
        alive: true,
      });
    }
    agentsRef.current = initial;
  }

  const { nearAgents, farByPart } = useMemo(() => {
    void renderTick;
    const alive = (agentsRef.current ?? []).filter((a) => a.alive);
    const near: EntityAgent[] = [];
    const buckets: Record<BodyPartKey, EntityAgent[]> = {
      head_horn: [],
      head_visor: [],
      head_beast: [],
      torso_heavy: [],
      torso_slim: [],
      tail_spike: [],
      wing_bat: [],
    };

    const nearIds = nearIdsRef.current;
    const selectedId = selectedAgent?.id;

    for (const agent of alive) {
      if (nearIds.has(agent.id) || agent.id === selectedId) {
        near.push(agent);
      } else {
        buckets[agent.dna.torsoMesh].push(agent);
        buckets[agent.dna.headMesh].push(agent);
        if (agent.dna.extraMesh) {
          buckets[agent.dna.extraMesh].push(agent);
        }
      }
    }

    return { nearAgents: near, farByPart: buckets };
  }, [renderTick, selectedAgent?.id]);

  const torsoRefs = useRef<Record<number, THREE.Object3D | null>>({});
  const headRefs = useRef<Record<number, THREE.Object3D | null>>({});
  const extraRefs = useRef<Record<number, THREE.Object3D | null>>({});

  useFrame(({ clock, camera }, delta) => {
    const agents = agentsRef.current;
    if (!agents) return;

    const dt = Math.min(delta, 0.05);
    const elapsed = clock.getElapsedTime();
    const half = areaSize * 0.5;
    let populationChanged = false;
    let aliveCount = 0;
    for (const a of agents) {
      if (a.alive) aliveCount++;
    }

    const newBorns: EntityAgent[] = [];

    for (let i = 0; i < agents.length; i++) {
      const agent = agents[i];
      if (!agent.alive) continue;

      // Metabolic energy drain & passive grazing recovery
      agent.energy -= dt * (agent.dna.behavior === 'aggressive' ? 1.8 : 1.1);
      if (agent.dna.behavior !== 'aggressive') {
        agent.energy = Math.min(
          100,
          agent.energy + dt * (agent.dna.behavior === 'passive' ? 1.45 : 0.7)
        );
      }
      agent.breedCooldown = Math.max(0, agent.breedCooldown - dt);

      if (agent.energy <= 0) {
        agent.alive = false;
        eventsRef?.current.push({
          type: 'death',
          position: agent.position.clone(),
        });
        populationChanged = true;
        continue;
      }

      // Ecological interactions: predation, fleeing, and same-species breeding
      if (agent.dna.behavior === 'aggressive' && agent.energy < 85) {
        let nearestPrey: EntityAgent | null = null;
        let nearestDist = 16;
        for (let j = 0; j < agents.length; j++) {
          const other = agents[j];
          if (!other.alive || other.id === agent.id || other.dna.behavior === 'aggressive') {
            continue;
          }
          const d = agent.position.distanceTo(other.position);
          if (d < nearestDist) {
            nearestDist = d;
            nearestPrey = other;
          }
        }
        if (nearestPrey) {
          agent.target.copy(nearestPrey.position);
          if (nearestDist < 1.35) {
            nearestPrey.alive = false;
            agent.energy = Math.min(100, agent.energy + 45);
            eventsRef?.current.push({
              type: 'predation',
              position: nearestPrey.position.clone(),
            });
            populationChanged = true;
          }
        }
      } else if (agent.dna.behavior !== 'aggressive') {
        let nearestPredator: EntityAgent | null = null;
        let nearestDist = 9.5;
        for (let j = 0; j < agents.length; j++) {
          const other = agents[j];
          if (!other.alive || other.dna.behavior !== 'aggressive') continue;
          const d = agent.position.distanceTo(other.position);
          if (d < nearestDist) {
            nearestDist = d;
            nearestPredator = other;
          }
        }
        if (nearestPredator) {
          const awayX = agent.position.x - nearestPredator.position.x;
          const awayZ = agent.position.z - nearestPredator.position.z;
          const len = Math.hypot(awayX, awayZ) || 1;
          agent.target.set(
            THREE.MathUtils.clamp(agent.position.x + (awayX / len) * 12, -half, half),
            agent.position.y,
            THREE.MathUtils.clamp(agent.position.z + (awayZ / len) * 12, -half, half)
          );
        }
      }

      // Same-species breeding
      if (
        agent.energy > 72 &&
        agent.breedCooldown <= 0 &&
        aliveCount + newBorns.length < maxPopulation
      ) {
        for (let j = i + 1; j < agents.length; j++) {
          const mate = agents[j];
          if (
            !mate.alive ||
            mate.breedCooldown > 0 ||
            mate.energy <= 70 ||
            mate.dna.speciesName !== agent.dna.speciesName
          ) {
            continue;
          }
          if (agent.position.distanceTo(mate.position) < 2.4) {
            const childSeed = Math.floor(elapsed * 1000) + nextIdRef.current * 137;
            const childDna = breedSpeciesDNA(agent.dna, mate.dna, childSeed);
            const cx = THREE.MathUtils.clamp((agent.position.x + mate.position.x) * 0.5, -half, half);
            const cz = THREE.MathUtils.clamp((agent.position.z + mate.position.z) * 0.5, -half, half);
            const cy = heightAt(cx, cz);

            if (!hasTerrain || cy > 0.6) {
              const childRng = createRng(childSeed);
              const childPos = new THREE.Vector3(cx, cy, cz);
              newBorns.push({
                id: nextIdRef.current++,
                dna: childDna,
                position: childPos,
                target: pickLandPoint(childRng, areaSize, heightAt, hasTerrain),
                rotationY: childRng() * Math.PI * 2,
                phaseOffset: childRng() * Math.PI * 2,
                energy: 65,
                breedCooldown: 14,
                alive: true,
              });
              eventsRef?.current.push({
                type: 'birth',
                position: childPos.clone(),
              });
              agent.energy -= 24;
              mate.energy -= 24;
              agent.breedCooldown = 18;
              mate.breedCooldown = 18;
              populationChanged = true;
              break;
            }
          }
        }
      }

      // Movement toward target
      const dx = agent.target.x - agent.position.x;
      const dz = agent.target.z - agent.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 1.2) {
        const rng = createRng(agent.id * 173 + Math.floor(elapsed * 10));
        agent.target.copy(pickLandPoint(rng, areaSize, heightAt, hasTerrain));
      } else {
        const step = agent.dna.speed * dt;
        const nextX = agent.position.x + (dx / dist) * step;
        const nextZ = agent.position.z + (dz / dist) * step;
        const nextH = heightAt(nextX, nextZ);

        if (
          Math.abs(nextX) < half &&
          Math.abs(nextZ) < half &&
          (!hasTerrain || (nextH > 0.6 && nextH < 24))
        ) {
          agent.position.x = nextX;
          agent.position.z = nextZ;
          agent.position.y = nextH;
          agent.rotationY = Math.atan2(dx, dz);
        } else {
          const rng = createRng(agent.id * 251 + Math.floor(elapsed * 17));
          agent.target.copy(pickLandPoint(rng, areaSize, heightAt, hasTerrain));
        }
      }

      // Update GPU-instanced transforms for far agents
      if (!nearIdsRef.current.has(agent.id) && agent.id !== selectedAgent?.id) {
        const bounce = Math.abs(Math.sin(elapsed * 5.5 + agent.phaseOffset)) * 0.14;
        const baseY = agent.position.y + bounce;
        const [sx, sy, sz] = agent.dna.scale;

        const torsoObj = torsoRefs.current[agent.id];
        if (torsoObj) {
          torsoObj.position.set(agent.position.x, baseY, agent.position.z);
          torsoObj.rotation.set(0, agent.rotationY, 0);
          torsoObj.scale.set(sx, sy, sz);
        }

        const headObj = headRefs.current[agent.id];
        if (headObj) {
          headObj.position.set(agent.position.x, baseY + 0.88 * sy, agent.position.z);
          headObj.rotation.set(0, agent.rotationY, 0);
          headObj.scale.set(sx, sy, sz);
        }

        const extraObj = extraRefs.current[agent.id];
        if (extraObj && agent.dna.extraMesh) {
          const extraY =
            agent.dna.extraMesh === 'wing_bat' ? baseY + 0.62 * sy : baseY + 0.35 * sy;
          const flap =
            agent.dna.extraMesh === 'wing_bat'
              ? Math.sin(elapsed * 7.5 + agent.phaseOffset) * 0.25
              : 0;
          const wag =
            agent.dna.extraMesh === 'tail_spike'
              ? Math.sin(elapsed * 5.0 + agent.phaseOffset) * 0.35
              : 0;
          extraObj.position.set(agent.position.x, extraY, agent.position.z);
          extraObj.rotation.set(flap, agent.rotationY + wag, 0);
          extraObj.scale.set(sx, sy, sz);
        }
      }
    }

    if (newBorns.length > 0) {
      agents.push(...newBorns);
    }

    if (populationChanged) {
      agentsRef.current = agents.filter((a) => a.alive);
    }

    // Re-bucket near (< 22m) vs far (> 22m) every 0.5s or on population change
    lodTimerRef.current += dt;
    let lodChanged = false;
    if (populationChanged || lodTimerRef.current >= 0.5) {
      lodTimerRef.current = 0;
      const nextNear = new Set<number>();
      for (const a of agentsRef.current ?? []) {
        if (!a.alive) continue;
        const dSq = a.position.distanceToSquared(camera.position);
        if (dSq <= RIGGED_LOD_DISTANCE_SQ || a.id === selectedAgent?.id) {
          nextNear.add(a.id);
        }
      }

      if (nextNear.size !== nearIdsRef.current.size) {
        lodChanged = true;
      } else {
        for (const id of nextNear) {
          if (!nearIdsRef.current.has(id)) {
            lodChanged = true;
            break;
          }
        }
      }
      if (lodChanged) {
        nearIdsRef.current = nextNear;
      }
    }

    if (populationChanged || lodChanged) {
      setRenderTick((v) => v + 1);
    }
  });

  const handleSelect = (e: ThreeEvent<MouseEvent>, agent: EntityAgent) => {
    e.stopPropagation();
    onSelectAgent?.(agent);
  };

  return (
    <group name="procedural-crowd">
      {/* Near creatures (< 22m) & selectedAgent: full skeletal RiggedCreature */}
      {nearAgents.map((agent) => (
        <RiggedCreature
          key={agent.id}
          agent={agent}
          onClick={() => onSelectAgent?.(agent)}
        />
      ))}

      {/* Distant creatures (> 22m): GPU-instanced static parts */}
      {ALL_BODY_PARTS.map((partKey) => {
        const partAgents = farByPart[partKey];
        if (partAgents.length === 0) return null;

        const isTorso = partKey.startsWith('torso_');
        const isHead = partKey.startsWith('head_');

        return (
          <Instances
            key={`${partKey}-${renderTick}`}
            limit={maxPopulation}
            geometry={partAssets[partKey].geometry}
            material={partAssets[partKey].material}
            castShadow
            receiveShadow
          >
            {partAgents.map((agent) => (
              <Instance
                key={`${partKey}-${agent.id}`}
                ref={(el) => {
                  if (isTorso) {
                    torsoRefs.current[agent.id] = el as unknown as THREE.Object3D | null;
                  } else if (isHead) {
                    headRefs.current[agent.id] = el as unknown as THREE.Object3D | null;
                  } else {
                    extraRefs.current[agent.id] = el as unknown as THREE.Object3D | null;
                  }
                }}
                color={isTorso ? agent.dna.primaryColor : agent.dna.secondaryColor}
                position={[agent.position.x, agent.position.y, agent.position.z]}
                onClick={(e) => handleSelect(e, agent)}
              />
            ))}
          </Instances>
        );
      })}
    </group>
  );
};
