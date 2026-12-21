import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createIslandWorld } from '../world/IslandGenerator';
import { QiVFXManager } from '../vfx/QiVFX';
import { EcoVFX, type VFXEvent } from './EcoVFX';
import { PlayerController } from './PlayerController';
import { FrameBudget } from './FrameBudget';
import { CourtyardPath } from './CourtyardPath';
import { PostProcessingEffects } from './PostProcessingEffects';
import type { EntityAgent } from './ProceduralCrowd';
import { SectHUD } from './SectHUD';
import { SectWorldLayer } from './SectWorldLayer';
import { TacticalCamera } from './TacticalCamera';
import { ConstructionRenderer, ConstructionBatch } from './ConstructionRenderer';
import { ConstructionHUD } from './ConstructionHUD';
import { WeatherAtmosphere } from './WeatherAtmosphere';
import { WildlifeWorld } from './WildlifeWorld';
import { WildlifeGuide } from './WildlifeGuide';
import { type ConstructionPiece, type PieceKind } from '../sect/ConstructionPhysics';
import { queueConstruction, removeLastConstruction } from '../sect/ConstructionWork';
import { surfaceY } from '../sect/ConstructionNavigation';
import { canBuildModule, constructionWalkHeight, createStarterShelter, isConstructionBlocked, makePiece, piecePosition } from '../sect/ConstructionSpace';
import { getColonyConditions } from '../sect/ColonyClock';
import { parseColonySave } from '../sect/ColonySave';
import { CropFields, validCropLand } from './CropFields';
import { createProductionState, plantCrop, type CropKind } from '../sect/ColonyProduction';
import {
  createInitialSectState, tickSectSimulation, placeBuilding, recruitDisciple,
  openDiscipleDantian, assignDiscipleJob,
  type BuildingType, type DiscipleJob, type SectState
} from '../sect/SectSimulation';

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
  onControlModeChange?: (tactical: boolean) => void;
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

interface SectWorldProps {
  world: ReturnType<typeof createIslandWorld>;
  sect: SectState;
  tactical: boolean;
  buildType: BuildingType | null;
  ghostPos: { x: number; y: number; z: number } | null;
  onTick: (dt: number) => void;
  onGhost: (pos: { x: number; y: number; z: number } | null) => void;
  onPlace: (x: number, z: number) => void;
  onCancel: () => void;
  pieces: ConstructionPiece[];
  previewPiece: ConstructionPiece | null;
  previewValid: boolean;
  modulePlaneY: number | null;
  commandPlaneY: number | null;
  speed: number;
  selectedDiscipleId: string | null;
  onSelectDisciple: (id: string) => void;
  onCommandMove: (x: number, z: number) => void;
  selectedCrop: CropKind | null;
  cropPreview: { x: number; z: number; valid: boolean } | null;
  onHarvestTree: (id: number) => void;
  wildlifeRegistry: MutableRefObject<Map<string,EntityAgent>>;
  focusRequest: { x: number; z: number; revision: number } | null;
}

function GameWorld({
  isSystemOpen,
  selectedAgent,
  onCameraModeChange,
  onPointerLockChange,
  onUseQi,
  onRegenQi,
  onLogEvent,
  onSelectAgent,
  world, sect, tactical, buildType, ghostPos, onTick, onGhost, onPlace, onCancel,
  pieces, previewPiece, previewValid, modulePlaneY, commandPlaneY, speed,
  selectedDiscipleId, onSelectDisciple, onCommandMove, selectedCrop, cropPreview, wildlifeRegistry, focusRequest, onHarvestTree
}: GameCanvasProps & SectWorldProps) {
  const { scene, gl, camera } = useThree();
  const [quality, setQuality] = useState<'low' | 'high'>('low');
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const pointer = useMemo(() => new THREE.Vector2(), []);
  const regenTime = useRef(0);
  useEffect(() => {
    if (!tactical || buildType || selectedCrop) return;
    const canvas = gl.domElement;
    const pickTree = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const rect = canvas.getBoundingClientRect();
      pointer.set((event.clientX-rect.left)/rect.width*2-1, -(event.clientY-rect.top)/rect.height*2+1);
      raycaster.setFromCamera(pointer,camera);
      const hit = raycaster.intersectObjects(world.treeMeshes,false)[0];
      if (hit?.instanceId === undefined) return;
      const ids = hit.object.userData.treeIds as number[] | undefined;
      if (ids?.[hit.instanceId] !== undefined) onHarvestTree(ids[hit.instanceId]);
    };
    canvas.addEventListener('pointerdown',pickTree);
    return () => canvas.removeEventListener('pointerdown',pickTree);
  }, [tactical, buildType, selectedCrop, gl, camera, pointer, raycaster, world, onHarvestTree]);
  const playerPosRef = useRef(new THREE.Vector3(0, 8, 12));
  const eventsRef = useRef<VFXEvent[]>([]);

  const sectTimeRef = useRef(0);
  const sunRef = useRef<THREE.DirectionalLight>(null);
  const blocked = useCallback((x: number, z: number, y: number) =>
    world.obstacles.blocked(x,z,y) ||
      [[0,0],[.28,0],[-.28,0],[0,.28],[0,-.28]].some(([dx,dz]) => isConstructionBlocked(pieces,x+dx,z+dz,y)) ||
      sect.buildings.some(b => Math.abs(y-b.y)<2 && Math.hypot(x-b.x,z-b.z)<(b.type === 'dormitory' ? 2 : 1.5)+.3),
    [pieces, world, sect.buildings]);
  const walkHeight = useCallback((x: number, z: number, y: number, ground: number) =>
    constructionWalkHeight(pieces, x, z, y, ground), [pieces]);
  const vfxManagerRef = useRef<QiVFXManager | null>(null);

  useEffect(() => {
    if (tactical) return;
    const vfx = new QiVFXManager(scene);
    vfxManagerRef.current = vfx;

    return () => {
      vfxManagerRef.current = null;
    };
  }, [scene, world, tactical]);

  const handleQiAttack = useCallback(
    (origin: THREE.Vector3, dir: THREE.Vector3, _playerPos: THREE.Vector3) => {
      if (!onUseQi(12)) {
        onLogEvent('Insufficient Qi! Wait for spiritual regeneration.');
        return;
      }

      vfxManagerRef.current?.spawnSwordSlash(origin, dir);
      vfxManagerRef.current?.spawnQiBurst(origin.clone().addScaledVector(dir, 1.5), 0x38f8ff);


    },
    [onLogEvent, onUseQi]
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const elapsed = state.clock.elapsedTime;
    world.update(dt, elapsed);
    vfxManagerRef.current?.update(dt);
    if (!tactical) {
      regenTime.current += dt;
      if (regenTime.current >= .25) {
        onRegenQi(6 * regenTime.current);
        regenTime.current = 0;
      }
    }
    if (speed > 0) sectTimeRef.current += dt;
    if (sectTimeRef.current >= 0.25) {
      sectTimeRef.current -= 0.25;
      onTick(0.25 * speed);
    }
    if (sunRef.current) {
      const c = getColonyConditions(sect.elapsedSeconds ?? 90);
      const daylight = Math.max(0.06, Math.min(1, Math.sin((c.hour - 5) * Math.PI / 14)));
      sunRef.current.intensity = 2.2 * daylight * (c.weather === 'Clear' ? 1 : 0.72);
    }
  });

  return (
    <>
      <color attach="background" args={[0x0b1f2e]} />
      <fogExp2 attach="fog" args={[0x102b3d, 0.0085]} />

      <EnvironmentSetup />
      <SkyDome />

      <hemisphereLight args={[0x9be7ff, 0x1b332b, 0.85]} position={[0, 60, 0]} />
      <directionalLight
        ref={sunRef}
        color={0xfff1d6}
        intensity={2.2}
        position={[48, 72, 36]}
        castShadow
        shadow-mapSize={[1024, 1024]}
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
      <CourtyardPath heightAt={world.getHeightAt} />
      {tactical && <group position={[-7, world.getHeightAt(-7, 7), 7]}>
        {[[0,.22], [.45,.22], [.9,.22], [.225,.59], [.675,.59]].map(([x,y],i) =>
          <group key={i} position={[x,y,0]} rotation={[Math.PI/2,0,0]}>
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[.22,.24,1.55,12]} />
              <meshStandardMaterial color="#61432f" roughness={.95} />
            </mesh>
            {[-.78,.78].map(z => <mesh key={z} position={[0,z,0]} rotation={[Math.PI/2,0,0]}>
              <circleGeometry args={[.19,12]} />
              <meshStandardMaterial color="#c09a69" roughness={.9} side={THREE.DoubleSide} />
            </mesh>)}
          </group>)}
      </group>}
      <WeatherAtmosphere elapsedSeconds={sect.elapsedSeconds ?? 90} />
      <CropFields plots={sect.production?.plots ?? []} heightAt={world.getHeightAt} preview={cropPreview} />
      <ConstructionBatch pieces={pieces} />
      {(sect.buildOrders ?? []).map(o => <ConstructionRenderer key={'order_'+o.piece.id}
        type={o.piece.kind} position={piecePosition(o.piece)} rotation={(o.piece.rotation ?? 0)*Math.PI/2} preview />)}
      {previewPiece && <group>
        <ConstructionRenderer type={previewPiece.kind} position={piecePosition(previewPiece)} rotation={(previewPiece.rotation ?? 0) * Math.PI / 2} preview />
        <mesh position={[previewPiece.x * 2, piecePosition(previewPiece)[1] + 0.04, previewPiece.z * 2]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.85, 1.05, 4]} />
          <meshBasicMaterial color={previewValid ? '#71c9a3' : '#e26b57'} transparent opacity={0.8} side={THREE.DoubleSide} />
        </mesh>
      </group>}
      <SectWorldLayer sect={sect} getHeightAt={world.getHeightAt}
        selectedDiscipleId={selectedDiscipleId} onSelectDisciple={tactical && modulePlaneY === null && !buildType && !selectedCrop ? onSelectDisciple : undefined}
        buildMode={tactical ? buildType : null} ghostPos={ghostPos} />

      <WildlifeWorld heightAt={world.getHeightAt} selectedId={selectedAgent?.id}
        onSelect={onSelectAgent} registry={wildlifeRegistry} />
      <EcoVFX selectedAgent={selectedAgent ?? null} eventsRef={eventsRef} />

      {!tactical && <PlayerController
        getHeightAt={world.getHeightAt}
        playerPosRef={playerPosRef}
        isSystemOpen={isSystemOpen}
        disabled={tactical}
        isPositionBlocked={blocked}
        getWalkHeightAt={walkHeight}
        onCameraModeChange={onCameraModeChange}
        onPointerLockChange={onPointerLockChange}
        onInteract={() => {
          const p = playerPosRef.current;
          const tree = world.obstacles.nearestTree(p.x,p.z,new Set(sect.harvestedTrees ?? []),2.2);
          if (tree) onHarvestTree(tree.id);
          return Boolean(tree);
        }}
        onQiAttack={handleQiAttack}
      />}
      <TacticalCamera active={tactical && !isSystemOpen} getHeightAt={world.getHeightAt}
        selectedBuildType={buildType} onGhostPosChange={onGhost}
        modulePlaneY={modulePlaneY}
        commandPlaneY={commandPlaneY}
        focusRequest={focusRequest}
        groundPlacement={Boolean(selectedCrop)}
        onCommandMove={onCommandMove}
        onPlaceBuilding={onPlace} onCancelBuild={onCancel} />

      <FrameBudget quality={quality} onQualityChange={setQuality} />
      <PostProcessingEffects quality={quality} />
    </>
  );
}

const EMPTY_PIECES: ConstructionPiece[] = [];
export function GameCanvas(props: GameCanvasProps) {
  const wildlifeRegistry = useRef(new Map<string,EntityAgent>());
  const [focusRequest,setFocusRequest] = useState<{x:number;z:number;revision:number} | null>(null);
  const locateWildlife = useCallback((id:string) => {
    const animal = wildlifeRegistry.current.get(id);
    if (!animal) return;
    props.onSelectAgent?.(animal);
    setFocusRequest(prev => ({ x: animal.position.x, z: animal.position.z, revision: (prev?.revision ?? 0)+1 }));
  }, [props.onSelectAgent]);
  const world = useMemo(() => createIslandWorld(2026, { showLegacyAltar: false }), []);
  const [sect, setSect] = useState<SectState>(() => ({ ...createInitialSectState(world.getHeightAt), constructionPieces: createStarterShelter() }));
  useEffect(() => { world.setHarvestedTrees(sect.harvestedTrees ?? []); }, [world, sect.harvestedTrees]);
  const harvestTree = useCallback((id: number) => {
    setSect(s => {
      if (!world.obstacles.trees.some(t => t.id === id) || s.harvestedTrees?.includes(id)) return s;
      return { ...s, harvestedTrees: [...(s.harvestedTrees ?? []), id],
        resources: { ...s.resources, wood: s.resources.wood + 8 },
        jianghuLog: ['Árvore coletada: +8 madeira.', ...s.jianghuLog].slice(0,12) };
    });
  }, [world]);
  const [tactical, setTactical] = useState(true);
  const [buildType, setBuildType] = useState<BuildingType | null>(null);
  const [ghostPos, setGhostPos] = useState<{ x: number; y: number; z: number } | null>(null);
  const pieces = sect.constructionPieces ?? EMPTY_PIECES;
  const [pieceKind, setPieceKind] = useState<PieceKind | null>(null);
  const [selectedCrop, setSelectedCrop] = useState<CropKind | null>(null);
  const [level, setLevel] = useState(0);
  const [moveLevel, setMoveLevel] = useState(0);
  const [rotation, setRotation] = useState<0 | 1 | 2 | 3>(0);
  const [speed, setSpeed] = useState(1);
  const [selectedDiscipleId, setSelectedDiscipleId] = useState<string | null>(null);
  const selectDisciple = useCallback((id: string) => {
    setSelectedDiscipleId(id);
    setSelectedCrop(null);
    setPieceKind(null);
    setBuildType(null);
    setGhostPos(null);
  }, []);
  const commandMove = useCallback((x: number, z: number) => {
    if (!selectedDiscipleId) return;
    const surface = moveLevel > 0 ? pieces.find(p => ['foundation','floor','stairs'].includes(p.kind) &&
      p.y === moveLevel && Math.hypot(p.x*2-x,p.z*2-z)<1.5) : undefined;
    if (moveLevel > 0 && !surface) return;
    const y = surface ? surfaceY(surface) : world.getHeightAt(x,z);
    if (isConstructionBlocked(pieces,x,z,y)) return;
    setSect(s => ({ ...s, disciples: s.disciples.map(d => d.id === selectedDiscipleId
      ? { ...d, job: 'idle', schedule: 'work', targetX: x, targetZ: z, targetY: y, path: undefined,
        buildOrderId: undefined, carryingMaterials: false } : d) }));
  }, [selectedDiscipleId, pieces, world, moveLevel]);
  const [saveMessage, setSaveMessage] = useState('');
  const saveColony = useCallback(() => {
    try {
      localStorage.setItem('gameweb.colony.v1', JSON.stringify({ version: 1, sect: { ...sect, constructionPieces: undefined }, pieces }));
      setSaveMessage('Seita salva neste navegador.');
    } catch { setSaveMessage('Não foi possível salvar neste navegador.'); }
  }, [sect, pieces]);
  const loadColony = useCallback(() => {
    try {
      const saved = parseColonySave(localStorage.getItem('gameweb.colony.v1') ?? '');
      if (!saved) { setSaveMessage('Nenhum save válido encontrado.'); return; }
      setSect({ ...saved.sect, constructionPieces: saved.pieces });
      setPieceKind(null);
      setBuildType(null);
      setGhostPos(null);
      setTactical(true);
      setSaveMessage('Seita carregada.');
    } catch { setSaveMessage('Não foi possível carregar o save.'); }
  }, []);
  useEffect(() => { props.onControlModeChange?.(tactical); }, [tactical, props.onControlModeChange]);
  const rotatePiece = useCallback(() => setRotation(r => ((r + 1) % 4) as 0 | 1 | 2 | 3), []);
  const selectPiece = useCallback((kind: PieceKind | null) => {
    setSelectedCrop(null);
    setSelectedDiscipleId(null);
    setPieceKind(kind);
    setBuildType(null);
    setGhostPos(null);
    if (kind) setLevel(kind === 'foundation' ? 0 : kind === 'floor' ? 1 : kind === 'roof' ? 3 : 2);
  }, []);
  const handleGhost = useCallback((pos: { x: number; y: number; z: number } | null) => {
    const next = pos && (pieceKind || selectedCrop) ? { ...pos, x: Math.round(pos.x / 2) * 2, z: Math.round(pos.z / 2) * 2 } : pos;
    setGhostPos(prev => prev && next && prev.x === next.x && prev.y === next.y && prev.z === next.z ? prev : next);
  }, [pieceKind, selectedCrop]);
  useEffect(() => {
    const handleRotate = (e: KeyboardEvent) => {
      if (tactical && pieceKind && !props.isSystemOpen && e.code === 'KeyR' && !e.repeat) rotatePiece();
    };
    window.addEventListener('keydown', handleRotate);
    return () => window.removeEventListener('keydown', handleRotate);
  }, [tactical, pieceKind, props.isSystemOpen, rotatePiece]);
  const toggleMode = useCallback(() => {
    if (props.isSystemOpen) return;
    setTactical((v) => !v);
    setBuildType(null);
    setPieceKind(null);
    setSelectedCrop(null);
    setGhostPos(null);
  }, [props.isSystemOpen]);
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyB' && !e.repeat) toggleMode();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [toggleMode]);
  const onTick = useCallback((dt: number) => {
    setSect(prev => {
      let next = prev;
      for (let remaining = dt; remaining > 0.001; remaining -= 0.25) {
        next = tickSectSimulation(next, Math.min(0.25, remaining), world.getHeightAt,
          (x,z) => Math.hypot(x,z)>72 || world.getHeightAt(x,z)<0.4 ||
            world.obstacles.blocked(x,z,world.getHeightAt(x,z),.2), world.obstacles.trees);
      }
      return next;
    });
  }, [world]);
  const previewPiece = useMemo(() => pieceKind && ghostPos
    ? makePiece(pieceKind, ghostPos.x, ghostPos.z, level, rotation) : null,
    [pieceKind, ghostPos, level, rotation]);
  const previewValid = Boolean(previewPiece && canBuildModule(pieces, previewPiece, sect, world.getHeightAt));
  const modulePlaneY = tactical && pieceKind ? piecePosition(makePiece(pieceKind, 0, 0, level, rotation))[1] : null;
  const cropLand = useCallback((x: number, z: number) => validCropLand(x, z, world.getHeightAt,
    (cx, cz) => pieces.some(p => p.y === 0 && Math.abs(p.x * 2 - cx) < 2 && Math.abs(p.z * 2 - cz) < 2)), [world, pieces]);
  const cropPreview = selectedCrop && ghostPos ? { x: ghostPos.x, z: ghostPos.z,
    valid: cropLand(ghostPos.x, ghostPos.z) && !(sect.production?.plots.some(p => p.x === ghostPos.x && p.z === ghostPos.z)) } : null;
  const onPlace = useCallback((x: number, z: number) => {
    if (selectedCrop) {
      const cx = Math.round(x / 2) * 2, cz = Math.round(z / 2) * 2;
      setSect(s => ({ ...s, production: plantCrop(s.production ?? createProductionState(), selectedCrop, cx, cz, cropLand) }));
      return;
    }
    if (pieceKind) {
      const piece = makePiece(pieceKind, x, z, level, rotation);
      if (!canBuildModule(pieces, piece, sect, world.getHeightAt)) return;
      setSect(prev => queueConstruction(prev, piece, world.getHeightAt));
      return;
    }
    if (!buildType) return;
    setSect((prev) => placeBuilding(prev, buildType, x, z, world.getHeightAt));
  }, [buildType, world, pieceKind, level, rotation, pieces, sect, selectedCrop, cropLand]);
  const onCancel = useCallback(() => { setBuildType(null); setPieceKind(null); setSelectedCrop(null); setGhostPos(null); }, []);
  const removeLast = useCallback(() => setSect(removeLastConstruction), []);
  return (
    <div className="canvas-container">
      <Canvas
        shadows
        dpr={1}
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
        <GameWorld {...props} world={world} sect={sect} tactical={tactical}
          buildType={buildType} ghostPos={ghostPos} onTick={onTick}
          onGhost={handleGhost} onPlace={onPlace} onCancel={onCancel}
          pieces={pieces} previewPiece={tactical ? previewPiece : null} previewValid={previewValid}
          modulePlaneY={modulePlaneY} speed={speed} selectedDiscipleId={selectedDiscipleId}
          commandPlaneY={moveLevel > 0 && selectedDiscipleId && !pieceKind && !selectedCrop ? (moveLevel === 1 ? 4.51 : 4.51 + (moveLevel-2)*2.2) : null}
          onSelectDisciple={selectDisciple} onCommandMove={commandMove}
          selectedCrop={selectedCrop} cropPreview={tactical ? cropPreview : null}
          wildlifeRegistry={wildlifeRegistry} focusRequest={focusRequest} onHarvestTree={harvestTree} />
      </Canvas>
      <SectHUD sect={sect} cameraControlMode={tactical ? 'tactical' : 'master'}
        showLegacyBuildBar={false}
        selectedDiscipleId={selectedDiscipleId} onSelectDisciple={selectDisciple}
        selectedBuildType={buildType} onToggleControlMode={toggleMode}
        onSelectBuildType={type => { setBuildType(type); setPieceKind(null); setGhostPos(null); }}
        onRecruitDisciple={() => setSect((s) => recruitDisciple(s, world.getHeightAt))}
        onOpenDantian={(id: string) => setSect((s) => openDiscipleDantian(s, id))}
        onAssignJob={(id: string, job: DiscipleJob) => setSect((s) => assignDiscipleJob(s, id, job))}
        onSchedule={(id, schedule) => setSect(s => ({ ...s, disciples: s.disciples.map(d =>
          d.id === id ? { ...d, schedule, path: undefined } : d) }))} />
      <ConstructionHUD tactical={tactical} selected={pieceKind} level={level} rotation={rotation}
        onCenter={() => setFocusRequest(prev => ({ x: 0, z: 0, revision: (prev?.revision ?? 0)+1 }))}
        pending={sect.buildOrders ?? []} moveLevel={moveLevel} onMoveLevel={setMoveLevel}
        count={pieces.length} elapsed={sect.elapsedSeconds ?? 90} speed={speed}
        onSave={saveColony} onLoad={loadColony} saveMessage={saveMessage}
        selectedName={sect.disciples.find(d => d.id === selectedDiscipleId)?.name}
        production={sect.production} selectedCrop={selectedCrop}
        onCrop={crop => { setSelectedCrop(crop); setPieceKind(null); setBuildType(null); setGhostPos(null); setSelectedDiscipleId(null); }}
        onSelect={selectPiece} onLevel={setLevel} onRotate={rotatePiece} onRemove={removeLast} onSpeed={setSpeed} />
      <div className="world-hint">{tactical ? 'Coleta · clique em uma árvore para obter madeira' : 'Coleta · aproxime-se de uma árvore e pressione E'}</div>
      {tactical && <WildlifeGuide onLocate={locateWildlife} />}
    </div>
  );
}
