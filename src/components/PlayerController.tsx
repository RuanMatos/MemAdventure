import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

export interface PlayerControllerProps {
  getHeightAt: (x: number, z: number) => number;
  playerPosRef: React.MutableRefObject<THREE.Vector3>;
  isSystemOpen: boolean;
  onCameraModeChange: (mode: '1st' | '3rd') => void;
  onPointerLockChange: (locked: boolean) => void;
  onQiAttack: (origin: THREE.Vector3, dir: THREE.Vector3, playerPos: THREE.Vector3) => void;
}

export function PlayerController({
  getHeightAt,
  playerPosRef,
  isSystemOpen,
  onCameraModeChange,
  onPointerLockChange,
  onQiAttack
}: PlayerControllerProps) {
  const { camera, gl } = useThree();

  const cultivatorRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const swordRef = useRef<THREE.Group>(null);
  const qiHaloRef = useRef<THREE.Mesh>(null);

  const velocityRef = useRef(new THREE.Vector3());
  const yawRef = useRef(0);
  const pitchRef = useRef(-0.08);
  const isGroundedRef = useRef(false);
  const cameraModeRef = useRef<'1st' | '3rd'>('3rd');
  const cameraBlendRef = useRef(1);
  const walkPhaseRef = useRef(0);
  const attackCooldownRef = useRef(0);
  const keysRef = useRef(new Set<string>());
  const isPointerLockedRef = useRef(false);
  const isSystemOpenRef = useRef(isSystemOpen);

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

  // Snap initial player Y to terrain
  useEffect(() => {
    const startH = getHeightAt(playerPosRef.current.x, playerPosRef.current.z);
    playerPosRef.current.y = Math.max(startH, 0.5);
  }, [getHeightAt, playerPosRef]);

  useEffect(() => {
    const canvas = gl.domElement;

    const triggerAttack = () => {
      if (attackCooldownRef.current > 0 || isSystemOpenRef.current) return;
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
      if (!isPointerLockedRef.current || isSystemOpenRef.current) return;
      const sensitivity = 0.0022;
      yawRef.current -= e.movementX * sensitivity;
      pitchRef.current -= e.movementY * sensitivity;
      const maxPitch = Math.PI * 0.44;
      pitchRef.current = Math.max(-maxPitch, Math.min(maxPitch, pitchRef.current));
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 || isSystemOpenRef.current) return;
      if (!isPointerLockedRef.current) {
        canvas.requestPointerLock();
        return;
      }
      triggerAttack();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'KeyV' && !e.repeat) {
        const nextMode = cameraModeRef.current === '3rd' ? '1st' : '3rd';
        cameraModeRef.current = nextMode;
        onCameraModeChange(nextMode);
        return;
      }

      if (code === 'KeyE' && !e.repeat && !isSystemOpenRef.current) {
        triggerAttack();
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
  }, [gl.domElement, onCameraModeChange, onPointerLockChange, onQiAttack, playerPosRef]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const elapsed = state.clock.elapsedTime;
    const playerPos = playerPosRef.current;
    const vel = velocityRef.current;

    if (attackCooldownRef.current > 0) {
      attackCooldownRef.current = Math.max(0, attackCooldownRef.current - dt);
    }

    const keys = keysRef.current;
    const systemOpen = isSystemOpenRef.current;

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

    vel.x = moveDir.current.x * speed;
    vel.z = moveDir.current.z * speed;

    if (!systemOpen && keys.has('Space') && isGroundedRef.current) {
      vel.y = 9.5;
      isGroundedRef.current = false;
    }
    vel.y -= 24.0 * dt;

    playerPos.addScaledVector(vel, dt);

    // Clamp to island world bounds
    const maxRadius = 78;
    const distSq = playerPos.x * playerPos.x + playerPos.z * playerPos.z;
    if (distSq > maxRadius * maxRadius) {
      const dist = Math.sqrt(distSq);
      playerPos.x = (playerPos.x / dist) * maxRadius;
      playerPos.z = (playerPos.z / dist) * maxRadius;
    }

    const terrainY = getHeightAt(playerPos.x, playerPos.z);
    const floorY = Math.max(terrainY, -0.3);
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

    // Update cultivator mesh
    if (cultivatorRef.current) {
      cultivatorRef.current.visible = cameraBlendRef.current > 0.15;
      cultivatorRef.current.position.copy(playerPos);
      cultivatorRef.current.rotation.y = yawRef.current;

      if (leftLegRef.current && rightLegRef.current) {
        if (isMoving && isGroundedRef.current) {
          walkPhaseRef.current += dt * (sprinting ? 14 : 9);
          const swing = Math.sin(walkPhaseRef.current) * 0.55;
          leftLegRef.current.rotation.x = swing;
          rightLegRef.current.rotation.x = -swing;
        } else {
          leftLegRef.current.rotation.x *= 0.85;
          rightLegRef.current.rotation.x *= 0.85;
        }
      }

      if (qiHaloRef.current) {
        qiHaloRef.current.rotation.z = elapsed * 0.9;
      }
      if (swordRef.current) {
        swordRef.current.position.y = 1.25 + Math.sin(elapsed * 2.4) * 0.03;
      }
    }

    // Position & orient camera
    eyePos.current.set(playerPos.x, playerPos.y + 1.62, playerPos.z);

    const camDist = 4.6;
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
      {/* Left & Right Legs */}
      <group ref={leftLegRef} position={[-0.14, 0.72, 0]}>
        <mesh position={[0, -0.34, 0]} castShadow>
          <capsuleGeometry args={[0.1, 0.5, 4, 8]} />
          <meshStandardMaterial color={0x16697a} roughness={0.65} metalness={0.1} />
        </mesh>
      </group>
      <group ref={rightLegRef} position={[0.14, 0.72, 0]}>
        <mesh position={[0, -0.34, 0]} castShadow>
          <capsuleGeometry args={[0.1, 0.5, 4, 8]} />
          <meshStandardMaterial color={0x16697a} roughness={0.65} metalness={0.1} />
        </mesh>
      </group>

      {/* Torso / Wuxia Tunic */}
      <mesh position={[0, 1.08, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.32, 0.78, 10]} />
        <meshStandardMaterial color={0x16697a} roughness={0.65} metalness={0.1} />
      </mesh>

      {/* Golden Sash */}
      <mesh position={[0, 0.86, 0]}>
        <cylinderGeometry args={[0.26, 0.27, 0.12, 10]} />
        <meshStandardMaterial color={0xd4af37} roughness={0.3} metalness={0.75} />
      </mesh>

      {/* Sleeves / Arms */}
      <mesh position={[-0.32, 1.12, 0]} rotation={[0, 0, 0.16]} castShadow>
        <capsuleGeometry args={[0.09, 0.42, 4, 8]} />
        <meshStandardMaterial color={0x16697a} roughness={0.65} metalness={0.1} />
      </mesh>
      <mesh position={[0.32, 1.12, 0]} rotation={[0, 0, -0.16]} castShadow>
        <capsuleGeometry args={[0.09, 0.42, 4, 8]} />
        <meshStandardMaterial color={0x16697a} roughness={0.65} metalness={0.1} />
      </mesh>

      {/* Head */}
      <mesh position={[0, 1.66, 0]} castShadow>
        <sphereGeometry args={[0.2, 12, 12]} />
        <meshStandardMaterial color={0xf1c27d} roughness={0.7} />
      </mesh>

      {/* Hair & Topknot */}
      <mesh position={[0, 1.68, 0]}>
        <sphereGeometry args={[0.21, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
        <meshStandardMaterial color={0x141821} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.9, -0.02]}>
        <cylinderGeometry args={[0.06, 0.08, 0.14, 8]} />
        <meshStandardMaterial color={0x141821} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.85, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.08, 0.018, 6, 12]} />
        <meshStandardMaterial color={0xd4af37} roughness={0.3} metalness={0.75} />
      </mesh>

      {/* Spirit Sword on Back */}
      <group ref={swordRef} position={[0.08, 1.25, 0.24]} rotation={[0, 0, -0.45]}>
        <mesh position={[0, 0.2, 0]}>
          <boxGeometry args={[0.045, 1.05, 0.016]} />
          <meshStandardMaterial
            color={0xb8f3ff}
            emissive={0x168aad}
            emissiveIntensity={0.6}
            metalness={0.85}
            roughness={0.15}
          />
        </mesh>
        <mesh position={[0, -0.32, 0]}>
          <boxGeometry args={[0.18, 0.035, 0.05]} />
          <meshStandardMaterial color={0xd4af37} roughness={0.3} metalness={0.75} />
        </mesh>
        <mesh position={[0, -0.44, 0]}>
          <cylinderGeometry args={[0.022, 0.022, 0.22, 8]} />
          <meshStandardMaterial color={0x141821} roughness={0.8} />
        </mesh>
      </group>

      {/* Floating Qi Halo */}
      <mesh ref={qiHaloRef} position={[0, 1.25, 0.26]}>
        <torusGeometry args={[0.42, 0.018, 8, 32]} />
        <meshBasicMaterial color={0x38f8ff} transparent opacity={0.8} />
      </mesh>
    </group>
  );
}
