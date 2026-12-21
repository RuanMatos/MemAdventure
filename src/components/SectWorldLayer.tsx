import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DiscipleModel } from './DiscipleModel';
import {
  BUILDING_COSTS,
  BuildingType,
  Disciple,
  SectBuilding,
  SectState,
} from '../sect/SectSimulation';

export interface SectWorldLayerProps {
  sect: SectState;
  getHeightAt: (x: number, z: number) => number;
  buildMode?: BuildingType | null;
  ghostPos?: { x: number; y: number; z: number } | null;
  selectedDiscipleId?: string | null;
  onSelectDisciple?: (id: string) => void;
}

const BuildingMesh: React.FC<{
  building: SectBuilding;
  y: number;
  isGhost?: boolean;
  ghostValid?: boolean;
}> = ({ building, y, isGhost = false, ghostValid = true }) => {
  const ghostColor = ghostValid ? '#10b981' : '#ef4444';
  const ghostOpacity = 0.45;

  const stoneProps = isGhost
    ? { color: ghostColor, transparent: true, opacity: ghostOpacity, roughness: 0.4 }
    : { color: '#525e6b', roughness: 0.85, metalness: 0.1 };
  const roofProps = isGhost
    ? { color: ghostColor, transparent: true, opacity: ghostOpacity, roughness: 0.4 }
    : { color: '#1b5e55', roughness: 0.55, metalness: 0.15 };
  const woodProps = isGhost
    ? { color: ghostColor, transparent: true, opacity: ghostOpacity, roughness: 0.4 }
    : { color: '#6b3f28', roughness: 0.8 };
  const glowProps = isGhost
    ? { color: ghostColor, transparent: true, opacity: ghostOpacity }
    : {
        color: '#5efce8',
        emissive: '#00e5c3',
        emissiveIntensity: 1.5,
        roughness: 0.2,
      };

  return (
    <group position={[building.x, y, building.z]}>
      {building.type === 'altar' && (
        <group>
          <mesh position={[0, 0.2, 0]} castShadow={!isGhost} receiveShadow={!isGhost}>
            <cylinderGeometry args={[2.2, 2.5, 0.4, 8]} />
            <meshStandardMaterial {...stoneProps} />
          </mesh>
          <mesh position={[0, 0.55, 0]} castShadow={!isGhost} receiveShadow={!isGhost}>
            <cylinderGeometry args={[1.5, 1.7, 0.3, 8]} />
            <meshStandardMaterial {...stoneProps} />
          </mesh>
          {[-1.2, 1.2].map((px, i) => (
            <mesh key={i} position={[px, 1.6, 0]} castShadow={!isGhost}>
              <cylinderGeometry args={[0.14, 0.16, 2.2, 8]} />
              <meshStandardMaterial {...roofProps} />
            </mesh>
          ))}
          <mesh position={[0, 2.75, 0]} castShadow={!isGhost}>
            <boxGeometry args={[3.2, 0.24, 0.45]} />
            <meshStandardMaterial {...roofProps} />
          </mesh>
          <mesh position={[0, 1.55, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.65, 0.05, 8, 24]} />
            <meshStandardMaterial {...glowProps} />
          </mesh>
        </group>
      )}

      {building.type === 'dormitory' && (
        <group>
          <mesh position={[0, 0.15, 0]} castShadow={!isGhost} receiveShadow={!isGhost}>
            <boxGeometry args={[4.2, 0.3, 3.4]} />
            <meshStandardMaterial {...stoneProps} />
          </mesh>
          <mesh position={[0, 1.15, 0]} castShadow={!isGhost} receiveShadow={!isGhost}>
            <boxGeometry args={[3.6, 1.7, 2.8]} />
            <meshStandardMaterial {...woodProps} />
          </mesh>
          <mesh position={[0, 2.35, 0]} rotation={[0, Math.PI / 4, 0]} castShadow={!isGhost}>
            <coneGeometry args={[3.1, 1.1, 4]} />
            <meshStandardMaterial {...roofProps} />
          </mesh>
          <mesh position={[0, 2.95, 0]}>
            <octahedronGeometry args={[0.2, 0]} />
            <meshStandardMaterial {...glowProps} />
          </mesh>
        </group>
      )}

      {building.type === 'alchemy' && (
        <group>
          <mesh position={[0, 0.2, 0]} castShadow={!isGhost} receiveShadow={!isGhost}>
            <cylinderGeometry args={[1.8, 2.0, 0.4, 12]} />
            <meshStandardMaterial {...stoneProps} />
          </mesh>
          <mesh position={[0, 1.1, 0]} castShadow={!isGhost}>
            <cylinderGeometry args={[0.95, 1.15, 1.4, 12]} />
            <meshStandardMaterial {...woodProps} />
          </mesh>
          <mesh position={[0, 1.9, 0]}>
            <sphereGeometry args={[0.65, 12, 12]} />
            <meshStandardMaterial
              {...(isGhost
                ? glowProps
                : {
                    color: '#fb923c',
                    emissive: '#f97316',
                    emissiveIntensity: 1.6,
                    roughness: 0.25,
                  })}
            />
          </mesh>
          <mesh position={[0, 2.75, 0]} rotation={[0, Math.PI / 4, 0]} castShadow={!isGhost}>
            <coneGeometry args={[1.8, 0.85, 4]} />
            <meshStandardMaterial {...roofProps} />
          </mesh>
        </group>
      )}

      {building.type === 'watchtower' && (
        <group>
          <mesh position={[0, 0.25, 0]} castShadow={!isGhost} receiveShadow={!isGhost}>
            <boxGeometry args={[2.4, 0.5, 2.4]} />
            <meshStandardMaterial {...stoneProps} />
          </mesh>
          <mesh position={[0, 2.2, 0]} castShadow={!isGhost}>
            <cylinderGeometry args={[0.85, 1.1, 3.4, 8]} />
            <meshStandardMaterial {...woodProps} />
          </mesh>
          <mesh position={[0, 4.15, 0]} rotation={[0, Math.PI / 4, 0]} castShadow={!isGhost}>
            <coneGeometry args={[1.85, 1.0, 4]} />
            <meshStandardMaterial {...roofProps} />
          </mesh>
          <mesh position={[0, 4.85, 0]}>
            <octahedronGeometry args={[0.25, 0]} />
            <meshStandardMaterial {...glowProps} />
          </mesh>
        </group>
      )}
    </group>
  );
};

const DiscipleActor: React.FC<{
  disciple: Disciple;
  getHeightAt: (x: number, z: number) => number;
  selected?: boolean;
  onSelect?: (id: string) => void;
}> = ({ disciple, getHeightAt, selected, onSelect }) => {
  const groupRef = useRef<THREE.Group>(null);
  const auraRef = useRef<THREE.Mesh>(null);
  const currentPos = useRef(
    new THREE.Vector3(disciple.x, getHeightAt(disciple.x, disciple.z), disciple.z)
  );

  useFrame((state, delta) => {
    const g = groupRef.current;
    if (!g) return;

    const targetY = disciple.elevation ?? getHeightAt(disciple.x, disciple.z);
    const lerpAlpha = Math.min(1, delta * 8);
    currentPos.current.x = THREE.MathUtils.lerp(currentPos.current.x, disciple.x, lerpAlpha);
    currentPos.current.z = THREE.MathUtils.lerp(currentPos.current.z, disciple.z, lerpAlpha);
    currentPos.current.y = THREE.MathUtils.lerp(currentPos.current.y, targetY, lerpAlpha);

    const bob =
      disciple.job === 'cultivate'
        ? Math.sin(state.clock.elapsedTime * 2.5) * 0.12 + 0.18
        : Math.abs(Math.sin(state.clock.elapsedTime * 6)) * 0.06;

    g.position.set(currentPos.current.x, currentPos.current.y + bob, currentPos.current.z);

    const dx = disciple.targetX - currentPos.current.x;
    const dz = disciple.targetZ - currentPos.current.z;
    if (Math.hypot(dx, dz) > 0.2) {
      const target = Math.atan2(dx, dz);
      const turn = Math.atan2(Math.sin(target-g.rotation.y), Math.cos(target-g.rotation.y));
      g.rotation.y += turn * (1-Math.exp(-delta*12));
    }

    if (auraRef.current) {
      auraRef.current.rotation.z = state.clock.elapsedTime * 1.8;
    }
  });

  return (
    <group ref={groupRef}>
      {onSelect && <mesh position={[0,.9,0]} onPointerDown={event => {
        if (event.button === 0) { event.stopPropagation(); onSelect(disciple.id); }
      }}>
        <capsuleGeometry args={[.32,1.15,4,8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>}
      <DiscipleModel moving={Math.hypot(disciple.targetX - disciple.x, disciple.targetZ - disciple.z) > 0.4 && disciple.schedule !== 'rest'}
        id={disciple.id} job={disciple.job} working={(disciple.treeWork ?? 0) > 0 ||
          (['build','farm','research'].includes(disciple.job) && !disciple.carryingMaterials &&
            Math.hypot(disciple.targetX-disciple.x,disciple.targetZ-disciple.z)<.25 &&
            disciple.schedule !== 'rest')} />
      {disciple.carryingMaterials && <group position={[0, 0.9, -0.24]}>
        <mesh castShadow>
          <boxGeometry args={[0.43, 0.48, 0.24]} />
          <meshStandardMaterial color="#795438" roughness={0.9} />
        </mesh>
        {[-0.14, 0.14].map(x => <mesh key={x} position={[x, 0, 0]}>
          <boxGeometry args={[0.035, 0.5, 0.26]} />
          <meshStandardMaterial color="#b4a17a" />
        </mesh>)}
      </group>}
      {selected && <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.4, 0.46, 32]} />
        <meshBasicMaterial color="#e3c889" transparent opacity={0.8} />
      </mesh>}
      {/* Dantian / Cultivation Qi Ring */}
      {disciple.dantianOpened && disciple.job === 'cultivate' && (
        <mesh ref={auraRef} position={[0, 0.72, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.42, 0.028, 6, 20]} />
          <meshStandardMaterial
            color={disciple.job === 'cultivate' ? '#5efce8' : '#fde047'}
            emissive={disciple.job === 'cultivate' ? '#00e5c3' : '#f59e0b'}
            emissiveIntensity={0.3}
            transparent opacity={0.3}
          />
        </mesh>
      )}
    </group>
  );
};

export const SectWorldLayer: React.FC<SectWorldLayerProps> = ({
  sect,
  getHeightAt,
  buildMode = null,
  ghostPos = null,
  selectedDiscipleId = null,
  onSelectDisciple,
}) => {
  const canAfford = buildMode
    ? sect.resources.wood >= BUILDING_COSTS[buildMode].wood &&
      sect.resources.stone >= BUILDING_COSTS[buildMode].stone &&
      sect.resources.spiritStones >= BUILDING_COSTS[buildMode].spiritStones
    : false;
  const ghostValid = Boolean(ghostPos && ghostPos.y >= 0.4 && canAfford);

  return (
    <group name="SectWorldLayer">
      {sect.buildings.map((b) => (
        <BuildingMesh key={b.id} building={b} y={getHeightAt(b.x, b.z)} />
      ))}

      {sect.disciples.map((d) => (
        <DiscipleActor key={d.id} disciple={d} getHeightAt={getHeightAt}
          selected={selectedDiscipleId === d.id} onSelect={onSelectDisciple} />
      ))}

      {buildMode && ghostPos && (
        <BuildingMesh
          building={{
            id: 'ghost_preview',
            type: buildMode,
            name: BUILDING_COSTS[buildMode].label,
            x: ghostPos.x,
            y: ghostPos.y,
            z: ghostPos.z,
            level: 1,
          }}
          y={ghostPos.y}
          isGhost
          ghostValid={ghostValid}
        />
      )}
    </group>
  );
};
