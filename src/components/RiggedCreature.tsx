import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { EntityAgent } from './ProceduralCrowd';

const MODEL_PATH = '/models/creature_parts.glb';

const PART_PREFIXES = ['head_', 'torso_', 'tail_', 'wing_'];

function isPartObjectName(name: string): boolean {
  return PART_PREFIXES.some((p) => name.startsWith(p));
}

useGLTF.preload(MODEL_PATH);

export const RiggedCreature: React.FC<{
  agent: EntityAgent;
  onClick: () => void;
}> = ({ agent, onClick }) => {
  const groupRef = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF(MODEL_PATH);

  const clonedScene = useMemo(() => {
    const clone = SkeletonUtils.clone(scene);
    const activeParts = new Set<string>([agent.dna.torsoMesh, agent.dna.headMesh]);
    if (agent.dna.extraMesh) {
      activeParts.add(agent.dna.extraMesh);
    }

    const primaryTint = new THREE.Color(agent.dna.primaryColor);
    const secondaryTint = new THREE.Color(agent.dna.secondaryColor);

    clone.traverse((obj) => {
      if (obj.name.endsWith('_Rig')) {
        const baseName = obj.name.slice(0, -4);
        obj.visible = activeParts.has(baseName);
      } else if (isPartObjectName(obj.name)) {
        const baseName = obj.name.replace(/_\d+$/, '');
        if (
          activeParts.has(obj.name) ||
          activeParts.has(baseName) ||
          PART_PREFIXES.some((p) => obj.name.startsWith(p))
        ) {
          const matched = Array.from(activeParts).some(
            (part) => obj.name === part || obj.name.startsWith(`${part}_`)
          );
          obj.visible = matched;
        }
      }

      if (obj instanceof THREE.Mesh || obj instanceof THREE.SkinnedMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;

        const isTorso = obj.name.startsWith('torso_');
        const tint = isTorso ? primaryTint : secondaryTint;

        if (Array.isArray(obj.material)) {
          obj.material = obj.material.map((m) => {
            const clonedMat = m.clone();
            if ('color' in clonedMat && clonedMat.color instanceof THREE.Color) {
              clonedMat.color.lerp(tint, 0.45);
            }
            return clonedMat;
          });
        } else if (obj.material) {
          const clonedMat = obj.material.clone();
          if ('color' in clonedMat && clonedMat.color instanceof THREE.Color) {
            clonedMat.color.lerp(tint, 0.45);
          }
          obj.material = clonedMat;
        }
      }
    });

    return clone;
  }, [
    scene,
    agent.dna.torsoMesh,
    agent.dna.headMesh,
    agent.dna.extraMesh,
    agent.dna.primaryColor,
    agent.dna.secondaryColor,
  ]);

  const { actions } = useAnimations(animations, groupRef);

  useEffect(() => {
    const actionList = Object.values(actions);
    for (const action of actionList) {
      if (action) {
        action.reset().fadeIn(0.2).play();
      }
    }
    return () => {
      for (const action of actionList) {
        action?.stop();
      }
    };
  }, [actions]);

  useFrame(({ clock }) => {
    const grp = groupRef.current;
    if (!grp) return;
    const bounce = Math.abs(Math.sin(clock.getElapsedTime() * 5.2 + agent.phaseOffset)) * 0.08;
    grp.position.set(agent.position.x, agent.position.y + bounce, agent.position.z);
    grp.rotation.y = agent.rotationY;
  });

  return (
    <group
      ref={groupRef}
      scale={agent.dna.scale}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <primitive object={clonedScene} />
    </group>
  );
};
