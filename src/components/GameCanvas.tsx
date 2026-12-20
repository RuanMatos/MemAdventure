import { Suspense, useCallback, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createIslandWorld } from '../world/IslandGenerator';
import { ProceduralMobManager } from '../entities/ProceduralMobFactory';
import { QiVFXManager } from '../vfx/QiVFX';
import { EcoVFX, type VFXEvent } from './EcoVFX';
import { PlayerController } from './PlayerController';
import { PostProcessingEffects } from './PostProcessingEffects';
import { ProceduralCrowd, type EntityAgent } from './ProceduralCrowd';

export interface GameCanvasProps {
  isSystemOpen: boolean;
  selectedAgent?: EntityAgent | null;
  onCameraModeChange: (mode: '1st' | '3rd') => void;
  onPointerLockChange: (locked: boolean) => void;
  onUseQi: (amount: number) => boolean;
  onAddXp: (amount: number) => void;
  onRegenQi: (amount: number) => void;
  onLogEvent: (msg: string) => void;
  onSelectAgent?: (agent: EntityAgent | null) => void;
}

function EnvironmentSetup() {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmremGenerator = new THREE.PMREMGenerator(gl);
    pmremGenerator.compileEquirectangularShader();

    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.55;

    roomEnv.dispose();
    pmremGenerator.dispose();

    return () => {
      scene.environment = null;
      envTarget.dispose();
    };
  }, [gl, scene]);

  return null;
}

function SkyDome() {
  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          topColor: { value: new THREE.Color(0x061626) },
          midColor: { value: new THREE.Color(0x133c55) },
          horizonColor: { value: new THREE.Color(0x2a6f78) }
        },
        vertexShader: `
          varying vec3 vWorldPosition;
          void main() {
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vWorldPosition = worldPos.xyz;
            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: `
          uniform vec3 topColor;
          uniform vec3 midColor;
          uniform vec3 horizonColor;
          varying vec3 vWorldPosition;
          void main() {
            float h = normalize(vWorldPosition).y;
            vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.32, max(h, 0.0)));
            col = mix(col, topColor, smoothstep(0.32, 0.85, max(h, 0.0)));
            gl_FragColor = vec4(col, 1.0);
          }
        `
      }),
    []
  );

  useEffect(() => {
    return () => {
      skyMat.dispose();
    };
  }, [skyMat]);

  return (
    <mesh material={skyMat}>
      <sphereGeometry args={[260, 24, 16]} />
    </mesh>
  );
}

function GameWorld({
  isSystemOpen,
  selectedAgent,
  onCameraModeChange,
  onPointerLockChange,
  onUseQi,
  onAddXp,
  onRegenQi,
  onLogEvent,
  onSelectAgent
}: GameCanvasProps) {
  const { scene } = useThree();
  const playerPosRef = useRef(new THREE.Vector3(0, 8, 12));
  const eventsRef = useRef<VFXEvent[]>([]);

  const world = useMemo(() => createIslandWorld(2026), []);
  const mobManagerRef = useRef<ProceduralMobManager | null>(null);
  const vfxManagerRef = useRef<QiVFXManager | null>(null);

  useEffect(() => {
    const mobs = new ProceduralMobManager(scene, world.getHeightAt);
    mobs.spawnInitialMobs(14);
    mobManagerRef.current = mobs;

    const vfx = new QiVFXManager(scene);
    vfxManagerRef.current = vfx;

    return () => {
      mobManagerRef.current = null;
      vfxManagerRef.current = null;
    };
  }, [scene, world]);

  const handleQiAttack = useCallback(
    (origin: THREE.Vector3, dir: THREE.Vector3, playerPos: THREE.Vector3) => {
      if (!onUseQi(12)) {
        onLogEvent('Insufficient Qi! Wait for spiritual regeneration.');
        return;
      }

      vfxManagerRef.current?.spawnSwordSlash(origin, dir);
      vfxManagerRef.current?.spawnQiBurst(origin.clone().addScaledVector(dir, 1.5), 0x38f8ff);

      const hit = mobManagerRef.current?.triggerAttackOnNearest(playerPos, 7.5);
      if (hit) {
        if (hit.killed) {
          onAddXp(hit.xp);
          onLogEvent(`Defeated ${hit.name}! +${hit.xp} XP`);
          vfxManagerRef.current?.spawnQiBurst(
            playerPos.clone().addScaledVector(dir, 3.0),
            0xfbbf24
          );
        } else {
          onLogEvent(`Struck ${hit.name} with Qi Sword Slash!`);
        }
      }
    },
    [onAddXp, onLogEvent, onUseQi]
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const elapsed = state.clock.elapsedTime;
    world.update(dt, elapsed);
    mobManagerRef.current?.update(dt, elapsed, playerPosRef.current);
    vfxManagerRef.current?.update(dt);
    onRegenQi(6 * dt);
  });

  return (
    <>
      <color attach="background" args={[0x0b1f2e]} />
      <fogExp2 attach="fog" args={[0x102b3d, 0.0085]} />

      <EnvironmentSetup />
      <SkyDome />

      <hemisphereLight args={[0x9be7ff, 0x1b332b, 0.85]} position={[0, 60, 0]} />
      <directionalLight
        color={0xfff1d6}
        intensity={2.2}
        position={[48, 72, 36]}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={5}
        shadow-camera-far={220}
        shadow-camera-left={-75}
        shadow-camera-right={75}
        shadow-camera-top={75}
        shadow-camera-bottom={-75}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />
      <directionalLight color={0x4deeea} intensity={0.55} position={[-40, 28, -45]} />

      <primitive object={world.group} />

      <Suspense fallback={null}>
        <ProceduralCrowd
          initialCount={45}
          maxPopulation={90}
          areaSize={90}
          getHeightAt={world.getHeightAt}
          onSelectAgent={onSelectAgent}
          eventsRef={eventsRef}
        />
      </Suspense>

      <EcoVFX selectedAgent={selectedAgent ?? null} eventsRef={eventsRef} />

      <PlayerController
        getHeightAt={world.getHeightAt}
        playerPosRef={playerPosRef}
        isSystemOpen={isSystemOpen}
        onCameraModeChange={onCameraModeChange}
        onPointerLockChange={onPointerLockChange}
        onQiAttack={handleQiAttack}
      />

      <PostProcessingEffects />
    </>
  );
}

export function GameCanvas(props: GameCanvasProps) {
  return (
    <div className="canvas-container">
      <Canvas
        shadows
        dpr={[1, 2]}
        gl={{
          antialias: false,
          stencil: false,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
          outputColorSpace: THREE.SRGBColorSpace
        }}
        camera={{ fov: 65, near: 0.1, far: 450 }}
        onPointerMissed={() => props.onSelectAgent?.(null)}
      >
        <GameWorld {...props} />
      </Canvas>
    </div>
  );
}
