import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { BuildingType } from '../sect/SectSimulation';

export interface TacticalCameraProps {
  active: boolean;
  getHeightAt: (x: number, z: number) => number;
  selectedBuildType: BuildingType | null;
  onGhostPosChange: (pos: { x: number; y: number; z: number } | null) => void;
  onPlaceBuilding: (x: number, z: number) => void;
  onCancelBuild?: () => void;
  modulePlaneY?: number | null;
  commandPlaneY?: number | null;
  focusRequest?: { x: number; z: number; revision: number } | null;
  onCommandMove?: (x: number, z: number) => void;
  groundPlacement?: boolean;
}

export function TacticalCamera({
  active,
  getHeightAt,
  selectedBuildType,
  onGhostPosChange,
  onPlaceBuilding,
  onCancelBuild,
  modulePlaneY = null,
  commandPlaneY = null,
  focusRequest = null,
  onCommandMove,
  groundPlacement = false
}: TacticalCameraProps) {
  const { camera, gl } = useThree();

  const focusRef = useRef(new THREE.Vector3(0, 2, 0));
  useEffect(() => {
    if (focusRequest) focusRef.current.set(focusRequest.x,getHeightAt(focusRequest.x,focusRequest.z),focusRequest.z);
  }, [focusRequest,getHeightAt]);
  const yawRef = useRef(0.35);
  const distanceRef = useRef(17);
  const keysRef = useRef(new Set<string>());
  const isRightDraggingRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });
  const rightStartRef = useRef({ x: 0, y: 0 });
  const rightMovedRef = useRef(false);
  const pointerNdcRef = useRef(new THREE.Vector2(0, 0));
  const ghostPosRef = useRef<{ x: number; y: number; z: number } | null>(null);

  const raycasterRef = useRef(new THREE.Raycaster());
  const activeRef = useRef(active);
  const selectedBuildRef = useRef(selectedBuildType);
  const modulePlaneRef = useRef(modulePlaneY);
  const commandPlaneRef = useRef(commandPlaneY);
  useEffect(() => { commandPlaneRef.current = commandPlaneY; }, [commandPlaneY]);
  const groundPlacementRef = useRef(groundPlacement);
  useEffect(() => { groundPlacementRef.current = groundPlacement; }, [groundPlacement]);
  useEffect(() => { modulePlaneRef.current = modulePlaneY; }, [modulePlaneY]);

  useEffect(() => {
    activeRef.current = active;
    if (active && document.pointerLockElement) {
      document.exitPointerLock();
    }
    if (!active) {
      keysRef.current.clear();
      isRightDraggingRef.current = false;
      ghostPosRef.current = null;
      onGhostPosChange(null);
    }
  }, [active, onGhostPosChange]);

  useEffect(() => {
    selectedBuildRef.current = selectedBuildType;
    if (!selectedBuildType && modulePlaneY === null && !groundPlacement) {
      ghostPosRef.current = null;
      onGhostPosChange(null);
    }
  }, [selectedBuildType, modulePlaneY, groundPlacement, onGhostPosChange]);

  useEffect(() => {
    const canvas = gl.domElement;

    const raycastTerrain = (clientX: number, clientY: number, planeY = modulePlaneRef.current): { x: number; y: number; z: number } | null => {
      const rect = canvas.getBoundingClientRect();
      pointerNdcRef.current.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      raycasterRef.current.setFromCamera(pointerNdcRef.current, camera);
      const ray = raycasterRef.current.ray;
      if (planeY !== null) {
        const hit = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY), new THREE.Vector3());
        return hit ? { x: hit.x, y: hit.y, z: hit.z } : null;
      }

      // March along ray to intersect getHeightAt(x, z)
      let prevT = 4;
      let prevDiff = ray.origin.y + ray.direction.y * prevT - getHeightAt(
        ray.origin.x + ray.direction.x * prevT,
        ray.origin.z + ray.direction.z * prevT
      );

      for (let t = 6; t <= 160; t += 2) {
        const px = ray.origin.x + ray.direction.x * t;
        const py = ray.origin.y + ray.direction.y * t;
        const pz = ray.origin.z + ray.direction.z * t;
        const diff = py - getHeightAt(px, pz);

        if (prevDiff > 0 && diff <= 0) {
          // Binary refine
          let lo = prevT;
          let hi = t;
          for (let i = 0; i < 6; i++) {
            const mid = (lo + hi) * 0.5;
            const mx = ray.origin.x + ray.direction.x * mid;
            const my = ray.origin.y + ray.direction.y * mid;
            const mz = ray.origin.z + ray.direction.z * mid;
            if (my - getHeightAt(mx, mz) > 0) lo = mid;
            else hi = mid;
          }
          const finalT = (lo + hi) * 0.5;
          const fx = ray.origin.x + ray.direction.x * finalT;
          const fz = ray.origin.z + ray.direction.z * finalT;
          const fy = getHeightAt(fx, fz);
          return { x: fx, y: fy, z: fz };
        }
        prevT = t;
        prevDiff = diff;
      }
      return null;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!activeRef.current) return;
      if (e.code === 'Escape' && (selectedBuildRef.current || modulePlaneRef.current !== null || groundPlacementRef.current)) {
        onCancelBuild?.();
        return;
      }
      keysRef.current.add(e.code);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const handleWheel = (e: WheelEvent) => {
      if (!activeRef.current) return;
      e.preventDefault();
      distanceRef.current = Math.max(12, Math.min(55, distanceRef.current + e.deltaY * 0.03));
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!activeRef.current) return;

      if (isRightDraggingRef.current) {
        if (Math.hypot(e.clientX - rightStartRef.current.x, e.clientY - rightStartRef.current.y) > 5) rightMovedRef.current = true;
        const dx = e.clientX - lastMouseRef.current.x;
        yawRef.current -= dx * 0.006;
        lastMouseRef.current = { x: e.clientX, y: e.clientY };
      }

      if (selectedBuildRef.current || modulePlaneRef.current !== null || groundPlacementRef.current) {
        const hit = raycastTerrain(e.clientX, e.clientY);
        ghostPosRef.current = hit;
        onGhostPosChange(hit);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (!activeRef.current) return;
      if (e.button === 2) {
        isRightDraggingRef.current = true;
        rightStartRef.current = { x: e.clientX, y: e.clientY };
        rightMovedRef.current = false;
        lastMouseRef.current = { x: e.clientX, y: e.clientY };
      } else if (e.button === 0 && (selectedBuildRef.current || modulePlaneRef.current !== null || groundPlacementRef.current)) {
        const hit = raycastTerrain(e.clientX, e.clientY);
        if (hit && hit.y > 0.4) {
          onPlaceBuilding(hit.x, hit.z);
        }
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.button === 2) {
        if (activeRef.current && isRightDraggingRef.current && !rightMovedRef.current &&
          !selectedBuildRef.current && modulePlaneRef.current === null && !groundPlacementRef.current) {
          const hit = raycastTerrain(e.clientX, e.clientY, commandPlaneRef.current);
          if (hit && hit.y > 0.4) onCommandMove?.(hit.x, hit.z);
        }
        isRightDraggingRef.current = false;
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      if (activeRef.current) e.preventDefault();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('contextmenu', handleContextMenu);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      canvas.removeEventListener('wheel', handleWheel);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      canvas.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [camera, getHeightAt, gl.domElement, onCancelBuild, onGhostPosChange, onPlaceBuilding, onCommandMove]);

  useFrame((_, delta) => {
    if (!activeRef.current) return;
    const dt = Math.min(delta, 0.05);
    const keys = keysRef.current;

    // Q / E rotation
    if (keys.has('KeyQ')) yawRef.current += 1.6 * dt;
    if (keys.has('KeyE')) yawRef.current -= 1.6 * dt;

    // WASD / Arrow panning relative to camera yaw
    const forwardX = -Math.sin(yawRef.current);
    const forwardZ = -Math.cos(yawRef.current);
    const rightX = Math.cos(yawRef.current);
    const rightZ = -Math.sin(yawRef.current);

    let panX = 0;
    let panZ = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) {
      panX += forwardX;
      panZ += forwardZ;
    }
    if (keys.has('KeyS') || keys.has('ArrowDown')) {
      panX -= forwardX;
      panZ -= forwardZ;
    }
    if (keys.has('KeyD') || keys.has('ArrowRight')) {
      panX += rightX;
      panZ += rightZ;
    }
    if (keys.has('KeyA') || keys.has('ArrowLeft')) {
      panX -= rightX;
      panZ -= rightZ;
    }

    const panLen = Math.hypot(panX, panZ);
    if (panLen > 0.001) {
      const panSpeed = 26 * dt;
      focusRef.current.x = Math.max(-68, Math.min(68, focusRef.current.x + (panX / panLen) * panSpeed));
      focusRef.current.z = Math.max(-68, Math.min(68, focusRef.current.z + (panZ / panLen) * panSpeed));
    }

    const groundH = getHeightAt(focusRef.current.x, focusRef.current.z);
    focusRef.current.y += (Math.max(0, groundH) - focusRef.current.y) * Math.min(1, dt * 8);

    // 45-degree overhead isometric-style angle
    const dist = distanceRef.current;
    const horiz = dist * 0.707;
    const vert = dist * 0.707;

    camera.position.set(
      focusRef.current.x + Math.sin(yawRef.current) * horiz,
      focusRef.current.y + vert,
      focusRef.current.z + Math.cos(yawRef.current) * horiz
    );
    camera.lookAt(focusRef.current);
  });

  return null;
}
