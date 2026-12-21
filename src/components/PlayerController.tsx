import { Suspense, useEffect, useMemo, useRef } from 'react';
import { advanceMotion } from '../animation/MotionBlend';
import { useFrame, useThree } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';

export interface PlayerControllerProps {
  getHeightAt: (x: number, z: number) => number;
  playerPosRef: React.MutableRefObject<THREE.Vector3>;
  isSystemOpen: boolean;
  disabled?: boolean;
  isPositionBlocked?: (x: number, z: number, feetY: number) => boolean;
  getWalkHeightAt?: (x: number, z: number, feetY: number, ground: number) => number;
  onCameraModeChange: (mode: '1st' | '3rd') => void;
  onPointerLockChange: (locked: boolean) => void;
  onInteract: () => boolean;
  onQiAttack: (origin: THREE.Vector3, dir: THREE.Vector3, playerPos: THREE.Vector3) => void;
}

const WUXIA_PLAYER_MODEL_URL = '/models/wuxia_player.glb';

function WuxiaPlayerModel({
  isMovingRef,
  isSprintingRef
}: {
  isMovingRef: React.MutableRefObject<boolean>;
  isSprintingRef: React.MutableRefObject<boolean>;
}) {
  const { scene, animations } = useGLTF(WUXIA_PLAYER_MODEL_URL);
  const modelRef = useRef<THREE.Group>(null);
  const motion = useRef({ phase: 0, travel: 0, work: 0 });

  const clonedScene = useMemo(() => {
    const cloned = cloneSkeleton(scene);
    cloned.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return cloned;
  }, [scene]);

  const { actions } = useAnimations(animations, modelRef);

  useEffect(() => {
    for (const name of ['Idle', 'Walk']) {
      const action = actions[name];
      if (action) action.reset().setEffectiveWeight(name === 'Idle' ? 1 : 0).play();
    }
    return () => { Object.values(actions).forEach(action => action?.stop()); };
  }, [actions]);

  useFrame((_, delta) => {
    const m = motion.current = advanceMotion(motion.current, delta,
      isMovingRef.current ? (isSprintingRef.current ? 1 : .65) : 0, 0);
    const walk = actions['Walk'], idle = actions['Idle'];
    const weight = Math.min(1, m.travel / .65);
    walk?.setEffectiveWeight(weight);
    idle?.setEffectiveWeight(1-weight);
    if (walk) walk.timeScale = .9 + m.travel * .65;
  });

  // Rotate PI around Y so the -Z / +Y Blender model faces forward along playerYaw
  return (
    <group ref={modelRef} rotation={[0, Math.PI, 0]}>
      <primitive object={clonedScene} />
    </group>
  );
}

export function PlayerController({
  getHeightAt,
  playerPosRef,
  isSystemOpen,
  disabled = false,
  isPositionBlocked,
  getWalkHeightAt,
  onCameraModeChange,
  onPointerLockChange,
  onInteract,
  onQiAttack
}: PlayerControllerProps) {
  const { camera, gl } = useThree();

  const cultivatorRef = useRef<THREE.Group>(null);

  const velocityRef = useRef(new THREE.Vector3());
  const yawRef = useRef(0);
  const pitchRef = useRef(-0.08);
  const isGroundedRef = useRef(false);
  const isMovingRef = useRef(false);
  const isSprintingRef = useRef(false);
  const cameraModeRef = useRef<'1st' | '3rd'>('3rd');
  const cameraBlendRef = useRef(1);
  const interactionTimeRef = useRef(0);
  const gestureRef = useRef<THREE.Group>(null);
  const cameraDistanceRef = useRef(4.6);
  const bodyYawRef = useRef(0);
  const attackCooldownRef = useRef(0);
  const keysRef = useRef(new Set<string>());
  const isPointerLockedRef = useRef(false);
  const isSystemOpenRef = useRef(isSystemOpen);
  const disabledRef = useRef(disabled);

  // Reusable vectors
  const forwardVec = useRef(new THREE.Vector3());
  const rightVec = useRef(new THREE.Vector3());
  const moveDir = useRef(new THREE.Vector3());
  const eyePos = useRef(new THREE.Vector3());
  const thirdPersonPos = useRef(new THREE.Vector3());
  const camTargetPos = useRef(new THREE.Vector3());
  const camLookAt = useRef(new THREE.Vector3());
  const lookDir = useRef(new THREE.Vector3());

  useEffect(() => {
    isSystemOpenRef.current = isSystemOpen;
    if (isSystemOpen && document.pointerLockElement) {
      document.exitPointerLock();
    }
  }, [isSystemOpen]);

  useEffect(() => {
    disabledRef.current = disabled;
    if (disabled) {
      keysRef.current.clear();
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
    }
  }, [disabled]);

  // Snap initial player Y to terrain
  useEffect(() => {
    const startH = getHeightAt(playerPosRef.current.x, playerPosRef.current.z);
    playerPosRef.current.y = Math.max(startH, 0.5);
  }, [getHeightAt, playerPosRef]);

  useEffect(() => {
    const canvas = gl.domElement;

    const triggerAttack = () => {
      if (attackCooldownRef.current > 0 || isSystemOpenRef.current || disabledRef.current) return;
      attackCooldownRef.current = 0.35;

      const dir = new THREE.Vector3(0, 0, -1).applyEuler(
        new THREE.Euler(pitchRef.current, yawRef.current, 0, 'YXZ')
      );
      const origin = playerPosRef.current.clone().add(new THREE.Vector3(0, 1.35, 0));
      onQiAttack(origin, dir.normalize(), playerPosRef.current.clone());
    };

    const handlePointerLockChange = () => {
      const locked = document.pointerLockElement === canvas;
      isPointerLockedRef.current = locked;
      onPointerLockChange(locked);
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!isPointerLockedRef.current || isSystemOpenRef.current || disabledRef.current) return;
      const sensitivity = 0.0022;
      yawRef.current -= e.movementX * sensitivity;
      pitchRef.current -= e.movementY * sensitivity;
      const maxPitch = Math.PI * 0.44;
      pitchRef.current = Math.max(-maxPitch, Math.min(maxPitch, pitchRef.current));
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 || isSystemOpenRef.current || disabledRef.current) return;
      if (!isPointerLockedRef.current) {
        canvas.requestPointerLock();
        return;
      }
      triggerAttack();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (disabledRef.current) return;
      const code = e.code;
      if (code === 'KeyV' && !e.repeat) {
        const nextMode = cameraModeRef.current === '3rd' ? '1st' : '3rd';
        cameraModeRef.current = nextMode;
        onCameraModeChange(nextMode);
        return;
      }

      if (code === 'KeyE' && !e.repeat && !isSystemOpenRef.current) {
        if (onInteract()) interactionTimeRef.current = .8;
        return;
      }

      keysRef.current.add(code);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    document.addEventListener('pointerlockchange', handlePointerLockChange);
    document.addEventListener('mousemove', handleMouseMove);
    canvas.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      document.removeEventListener('pointerlockchange', handlePointerLockChange);
      document.removeEventListener('mousemove', handleMouseMove);
      canvas.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [gl.domElement, onCameraModeChange, onPointerLockChange, onQiAttack, onInteract, playerPosRef]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const playerPos = playerPosRef.current;
    const vel = velocityRef.current;
    interactionTimeRef.current = Math.max(0, interactionTimeRef.current-dt);
    if (gestureRef.current) gestureRef.current.rotation.x =
      Math.sin(Math.PI*interactionTimeRef.current/.8)*.18;

    if (attackCooldownRef.current > 0) {
      attackCooldownRef.current = Math.max(0, attackCooldownRef.current - dt);
    }

    const keys = keysRef.current;
    const systemOpen = isSystemOpenRef.current || disabledRef.current;

    forwardVec.current.set(-Math.sin(yawRef.current), 0, -Math.cos(yawRef.current)).normalize();
    rightVec.current.set(Math.cos(yawRef.current), 0, -Math.sin(yawRef.current)).normalize();

    moveDir.current.set(0, 0, 0);
    if (!systemOpen) {
      if (keys.has('KeyW') || keys.has('ArrowUp')) moveDir.current.add(forwardVec.current);
      if (keys.has('KeyS') || keys.has('ArrowDown')) moveDir.current.sub(forwardVec.current);
      if (keys.has('KeyD') || keys.has('ArrowRight')) moveDir.current.add(rightVec.current);
      if (keys.has('KeyA') || keys.has('ArrowLeft')) moveDir.current.sub(rightVec.current);
    }

    const isMoving = moveDir.current.lengthSq() > 0.001;
    if (isMoving) moveDir.current.normalize();

    const sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const speed = sprinting ? 14.5 : 8.2;

    isMovingRef.current = isMoving && isGroundedRef.current;
    isSprintingRef.current = sprinting;

    const response = 1 - Math.exp(-(isMoving ? 12 : 16) * dt);
    vel.x += (moveDir.current.x * speed - vel.x) * response;
    vel.z += (moveDir.current.z * speed - vel.z) * response;

    if (!systemOpen && keys.has('Space') && isGroundedRef.current) {
      vel.y = 9.5;
      isGroundedRef.current = false;
    }
    vel.y -= 24.0 * dt;

    // Small swept steps prevent crossing thin walls at low frame rates.
    const steps = Math.max(1, Math.ceil(Math.hypot(vel.x,vel.z)*dt/.16));
    for (let i=0; i<steps; i++) {
      const nx = playerPos.x + vel.x*dt/steps;
      if (!isPositionBlocked?.(nx,playerPos.z,playerPos.y)) playerPos.x = nx;
      else vel.x = 0;
      const nz = playerPos.z + vel.z*dt/steps;
      if (!isPositionBlocked?.(playerPos.x,nz,playerPos.y)) playerPos.z = nz;
      else vel.z = 0;
    }
    playerPos.y += vel.y * dt;

    // Clamp to island world bounds
    const maxRadius = 78;
    const distSq = playerPos.x * playerPos.x + playerPos.z * playerPos.z;
    if (distSq > maxRadius * maxRadius) {
      const dist = Math.sqrt(distSq);
      playerPos.x = (playerPos.x / dist) * maxRadius;
      playerPos.z = (playerPos.z / dist) * maxRadius;
    }

    const terrainY = getHeightAt(playerPos.x, playerPos.z);
    const groundY = Math.max(terrainY, -0.3);
    const floorY = getWalkHeightAt?.(playerPos.x, playerPos.z, playerPos.y, groundY) ?? groundY;
    if (playerPos.y <= floorY) {
      playerPos.y = floorY;
      vel.y = 0;
      isGroundedRef.current = true;
    } else {
      isGroundedRef.current = false;
    }

    // Smooth camera blend (1st <-> 3rd person)
    const targetBlend = cameraModeRef.current === '3rd' ? 1 : 0;
    cameraBlendRef.current += (targetBlend - cameraBlendRef.current) * Math.min(1, dt * 10);

    // Update cultivator mesh visibility & transform (always visible in tactical mode)
    if (cultivatorRef.current) {
      cultivatorRef.current.visible = disabledRef.current || cameraBlendRef.current > 0.15;
      cultivatorRef.current.position.copy(playerPos);
      const turn = Math.atan2(Math.sin(yawRef.current-bodyYawRef.current), Math.cos(yawRef.current-bodyYawRef.current));
      bodyYawRef.current += turn*(1-Math.exp(-dt*14));
      cultivatorRef.current.rotation.y = bodyYawRef.current;

    }

    if (disabledRef.current) {
      return;
    }

    // Position & orient camera
    eyePos.current.set(playerPos.x, playerPos.y + 1.62, playerPos.z);

    // Shorten the third-person camera arm near scenery and ease its return.
    let safeDistance = 4.6;
    for (let d=.35; d<=4.6; d+=.2) {
      const x=playerPos.x+Math.sin(yawRef.current)*d;
      const z=playerPos.z+Math.cos(yawRef.current)*d;
      const y=playerPos.y+Math.sin(-pitchRef.current)*d+1.85;
      if (isPositionBlocked?.(x,z,y-.2)) { safeDistance=Math.max(.35,d-.2); break; }
    }
    cameraDistanceRef.current = safeDistance < cameraDistanceRef.current ? safeDistance :
      THREE.MathUtils.lerp(cameraDistanceRef.current,safeDistance,1-Math.exp(-dt*7));
    const camDist = cameraDistanceRef.current;
    const horizDist = Math.cos(pitchRef.current) * camDist;
    const vertOffset = Math.sin(-pitchRef.current) * camDist + 1.85;

    thirdPersonPos.current.set(
      playerPos.x + Math.sin(yawRef.current) * horizDist,
      playerPos.y + vertOffset,
      playerPos.z + Math.cos(yawRef.current) * horizDist
    );

    const camGround = getHeightAt(thirdPersonPos.current.x, thirdPersonPos.current.z);
    if (thirdPersonPos.current.y < camGround + 0.6) {
      thirdPersonPos.current.y = camGround + 0.6;
    }

    camTargetPos.current.lerpVectors(eyePos.current, thirdPersonPos.current, cameraBlendRef.current);
    camera.position.copy(camTargetPos.current);

    lookDir.current
      .set(0, 0, -1)
      .applyEuler(new THREE.Euler(pitchRef.current, yawRef.current, 0, 'YXZ'));
    camLookAt.current.copy(eyePos.current).addScaledVector(lookDir.current, 12);
    camera.lookAt(camLookAt.current);
  });

  return (
    <group ref={cultivatorRef}>
      <group ref={gestureRef}>
        <Suspense fallback={null}>
          <WuxiaPlayerModel isMovingRef={isMovingRef} isSprintingRef={isSprintingRef} />
        </Suspense>
      </group>

      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI/2, 0, 0]}>
        <ringGeometry args={[0.34, 0.36, 32]} />
        <meshBasicMaterial color={0x8ac6ac} transparent opacity={0.48} depthWrite={false} />
      </mesh>
    </group>
  );
}
