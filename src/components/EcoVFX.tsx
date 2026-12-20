import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { EntityAgent } from './ProceduralCrowd';

export interface VFXEvent {
  type: 'birth' | 'predation' | 'death';
  position: THREE.Vector3;
  color?: string;
}

interface ActiveBurst {
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  points: THREE.Points;
  pointsGeo: THREE.BufferGeometry;
  pointsMat: THREE.PointsMaterial;
  velocities: Float32Array;
  age: number;
  duration: number;
}

const EVENT_COLORS: Record<VFXEvent['type'], string> = {
  birth: '#34d399',
  predation: '#f87171',
  death: '#94a3b8',
};

function createSparkTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.4, 'rgba(255, 255, 255, 0.8)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(canvas);
}

export function EcoVFX({
  selectedAgent,
  eventsRef,
}: {
  selectedAgent: EntityAgent | null;
  eventsRef: React.MutableRefObject<VFXEvent[]>;
}) {
  const effectsGroupRef = useRef<THREE.Group>(null);
  const selectionRef = useRef<THREE.Group>(null);
  const activeBurstsRef = useRef<ActiveBurst[]>([]);

  const sparkTexture = useMemo(() => createSparkTexture(), []);
  const sharedRingGeo = useMemo(() => new THREE.RingGeometry(0.32, 0.52, 28), []);

  useEffect(() => {
    return () => {
      sparkTexture.dispose();
      sharedRingGeo.dispose();
      for (const b of activeBurstsRef.current) {
        b.ringMat.dispose();
        b.pointsGeo.dispose();
        b.pointsMat.dispose();
      }
      activeBurstsRef.current = [];
    };
  }, [sparkTexture, sharedRingGeo]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const elapsed = clock.getElapsedTime();
    const group = effectsGroupRef.current;

    // 1. Drain incoming ecological VFX events
    if (group && eventsRef.current.length > 0) {
      while (eventsRef.current.length > 0) {
        const ev = eventsRef.current.shift();
        if (!ev) continue;

        const colorHex = ev.color ?? EVENT_COLORS[ev.type];
        const ringMat = new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(sharedRingGeo, ringMat);
        ring.position.set(ev.position.x, ev.position.y + 0.12, ev.position.z);
        ring.rotation.x = -Math.PI / 2;
        group.add(ring);

        const count = 24;
        const positions = new Float32Array(count * 3);
        const velocities = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
          const idx = i * 3;
          positions[idx] = ev.position.x;
          positions[idx + 1] = ev.position.y + 0.35;
          positions[idx + 2] = ev.position.z;

          const angle = Math.random() * Math.PI * 2;
          const speed = 1.6 + Math.random() * 3.4;
          velocities[idx] = Math.cos(angle) * speed;
          velocities[idx + 1] = 1.5 + Math.random() * 2.8;
          velocities[idx + 2] = Math.sin(angle) * speed;
        }

        const pointsGeo = new THREE.BufferGeometry();
        pointsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const pointsMat = new THREE.PointsMaterial({
          color: colorHex,
          size: 0.28,
          map: sparkTexture,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const points = new THREE.Points(pointsGeo, pointsMat);
        group.add(points);

        activeBurstsRef.current.push({
          ring,
          ringMat,
          points,
          pointsGeo,
          pointsMat,
          velocities,
          age: 0,
          duration: 0.75,
        });
      }
    }

    // 2. Update active bursts & auto-despawn
    const bursts = activeBurstsRef.current;
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.age += dt;
      const t = Math.min(1, b.age / b.duration);

      const scale = 1 + t * 4.5;
      b.ring.scale.setScalar(scale);
      b.ringMat.opacity = (1 - t) * 0.9;

      const posAttr = b.pointsGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let p = 0; p < arr.length; p += 3) {
        arr[p] += b.velocities[p] * dt;
        arr[p + 1] += b.velocities[p + 1] * dt;
        arr[p + 2] += b.velocities[p + 2] * dt;
        b.velocities[p] *= Math.max(0, 1 - dt * 2.2);
        b.velocities[p + 1] += 0.6 * dt;
        b.velocities[p + 2] *= Math.max(0, 1 - dt * 2.2);
      }
      posAttr.needsUpdate = true;
      b.pointsMat.opacity = 1 - t;

      if (b.age >= b.duration) {
        group?.remove(b.ring);
        group?.remove(b.points);
        b.ringMat.dispose();
        b.pointsGeo.dispose();
        b.pointsMat.dispose();
        bursts.splice(i, 1);
      }
    }

    // 3. Follow selectedAgent with Spirit Sense selection ring
    if (selectionRef.current && selectedAgent && selectedAgent.alive) {
      selectionRef.current.position.set(
        selectedAgent.position.x,
        selectedAgent.position.y + 0.08,
        selectedAgent.position.z
      );
      selectionRef.current.rotation.z = elapsed * 1.8;
    }
  });

  return (
    <group name="eco-vfx">
      <group ref={effectsGroupRef} />
      {selectedAgent && selectedAgent.alive && (
        <group ref={selectionRef} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh>
            <ringGeometry args={[0.72, 0.92, 32]} />
            <meshBasicMaterial
              color="#22d3ee"
              transparent
              opacity={0.9}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
          <mesh>
            <ringGeometry args={[0.98, 1.06, 6]} />
            <meshBasicMaterial
              color="#fbbf24"
              transparent
              opacity={0.85}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}
