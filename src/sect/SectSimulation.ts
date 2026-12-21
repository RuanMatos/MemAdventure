import type { TreeResource } from '../world/WorldObstacles';
import { findColonyRoute, type NavPoint } from './ConstructionNavigation';
import { tickConstruction, type BuildOrder } from './ConstructionWork';
import type { ConstructionPiece } from './ConstructionPhysics';
import { getColonyConditions } from './ColonyClock';
import { createProductionState, harvestCrops, tickProduction, type ProductionState } from './ColonyProduction';

export type BuildingType = 'altar' | 'dormitory' | 'alchemy' | 'watchtower';

export type DiscipleJob = 'gather' | 'build' | 'cultivate' | 'patrol' | 'idle' | 'research' | 'farm';

export interface SectResources {
  spiritStones: number;
  wood: number;
  stone: number;
  herbs: number;
  food: number;
}

export interface SectBuilding {
  id: string;
  type: BuildingType;
  name: string;
  x: number;
  y: number;
  z: number;
  level: number;
}

export interface Disciple {
  id: string;
  name: string;
  realm: string;
  dantianOpened: boolean;
  qi: number;
  maxQi: number;
  hunger: number;
  morale: number;
  job: DiscipleJob;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  color: string;
  schedule?: 'auto' | 'work' | 'rest' | 'cultivate';
  path?: NavPoint[];
  elevation?: number;
  targetY?: number;
  buildOrderId?: string;
  carryingMaterials?: boolean;
  pathRetryAt?: number;
  treeId?: number;
  treeWork?: number;
  failedTreeId?: number;
}

export interface SectState {
  harvestedTrees?: number[];
  hasBuiltModule?: boolean;
  constructionPieces?: ConstructionPiece[];
  buildOrders?: BuildOrder[];
  production?: ProductionState;
  elapsedSeconds?: number;
  eventCooldown: number;
  sectName: string;
  resources: SectResources;
  buildings: SectBuilding[];
  disciples: Disciple[];
  jianghuLog: string[];
  onboardingStep: number;
}

export const BUILDING_COSTS: Record<
  BuildingType,
  { label: string; wood: number; stone: number; spiritStones: number; desc: string }
> = {
  altar: {
    label: 'Cultivation Altar',
    wood: 15,
    stone: 25,
    spiritStones: 20,
    desc: 'Gathers ambient Heaven & Earth Qi for disciple cultivation.',
  },
  dormitory: {
    label: 'Jade Dormitory',
    wood: 30,
    stone: 15,
    spiritStones: 10,
    desc: 'Houses disciples, restoring morale and reducing hunger.',
  },
  alchemy: {
    label: 'Alchemy Furnace',
    wood: 10,
    stone: 30,
    spiritStones: 25,
    desc: 'Refines spirit herbs into Qi-boosting elixirs.',
  },
  watchtower: {
    label: 'Spirit Watchtower',
    wood: 25,
    stone: 25,
    spiritStones: 15,
    desc: 'Protects the sect perimeter from rogue cultivators.',
  },
};

const CULTIVATION_REALMS = [
  'Mortal Body',
  'Qi Condensation I',
  'Qi Condensation III',
  'Qi Condensation VI',
  'Foundation Establishment',
  'Golden Core',
  'Nascent Soul',
];

const DISCIPLE_NAMES = [
  'Lin Feng',
  'Su Yan',
  'Xiao Chen',
  'Bai Ling',
  'Mo Han',
  'Ye Qing',
  'Shen Wei',
  'Gu Yao',
  'Tang Hao',
  'Lu Xue',
  'Qin Yu',
  'Zhao Ming',
];

const DISCIPLE_COLORS = [
  '#38bdf8',
  '#10b981',
  '#a78bfa',
  '#f59e0b',
  '#f43f5e',
  '#2dd4bf',
];

const JIANGHU_EVENTS = [
  'A wandering Daoist left a pouch of Spirit Stones at the mountain gate.',
  'Jade Spirit Vein surged! Disciples feel Heaven & Earth Qi flowing.',
  'Scouts spotted a Nine-Tailed Spirit Fox near the bamboo grove.',
  'Merchant caravan from Azure Cloud City traded herbs for firewood.',
  'A distant thunder tribulation echoed across the Eastern Sea.',
  'Elder Bai shared sword-intent insights, lifting sect morale.',
];

let nextIdCounter = 100;
function genId(prefix: string): string {
  nextIdCounter += 1;
  return `${prefix}_${nextIdCounter}`;
}

function advanceRealm(current: string): string {
  const idx = CULTIVATION_REALMS.indexOf(current);
  if (idx >= 0 && idx < CULTIVATION_REALMS.length - 1) {
    return CULTIVATION_REALMS[idx + 1];
  }
  return current;
}

function pickLandTarget(
  cx: number,
  cz: number,
  radius: number,
  getHeightAt: (x: number, z: number) => number
): { x: number; z: number } {
  for (let i = 0; i < 8; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 3 + Math.random() * radius;
    const tx = cx + Math.cos(angle) * dist;
    const tz = cz + Math.sin(angle) * dist;
    if (Math.hypot(tx, tz) < 62 && getHeightAt(tx, tz) > 0.6) {
      return { x: tx, z: tz };
    }
  }
  return { x: cx, z: cz };
}

export function createInitialSectState(
  _getHeightAt: (x: number, z: number) => number
): SectState {
  const starterX = 0;
  const starterZ = 0;

  const disciples: Disciple[] = [
    {
      id: 'disc_1',
      name: 'Lin Feng',
      realm: 'Qi Condensation I',
      dantianOpened: true,
      qi: 24,
      maxQi: 100,
      hunger: 88,
      morale: 85,
      job: 'cultivate',
      x: starterX - 2.5,
      z: starterZ + 2.0,
      targetX: starterX - 1.5,
      targetZ: starterZ + 1.5,
      color: '#38bdf8',
    },
    {
      id: 'disc_2',
      name: 'Su Yan',
      realm: 'Mortal Body',
      dantianOpened: false,
      qi: 0,
      maxQi: 80,
      hunger: 92,
      morale: 80,
      job: 'gather',
      x: starterX + 3.0,
      z: starterZ + 3.0,
      targetX: starterX + 9.0,
      targetZ: starterZ + 6.0,
      color: '#10b981',
    },
    {
      id: 'disc_3',
      name: 'Xiao Chen',
      realm: 'Mortal Body',
      dantianOpened: false,
      qi: 0,
      maxQi: 80,
      hunger: 85,
      morale: 78,
      job: 'patrol',
      x: starterX + 1.0,
      z: starterZ - 3.5,
      targetX: 0,
      targetZ: 10,
      color: '#f59e0b',
    },
  ];

  return {
    elapsedSeconds: 90,
    production: createProductionState(),
    eventCooldown: 14,
    sectName: 'Azure Jade Sect',
    resources: {
      spiritStones: 80,
      wood: 90,
      stone: 75,
      herbs: 24,
      food: 60,
    },
    buildings: [],
    disciples,
    jianghuLog: [
      'Azure Jade Sect founded on Spirit Island.',
      'Tip: Press [B] for Tactical Mode to construct sect buildings.',
    ],
    onboardingStep: 0,
  };
}

export function tickSectSimulation(
  state: SectState,
  dt: number,
  getHeightAt: (x: number, z: number) => number,
  isBlocked?: (x: number, z: number) => boolean,
  trees?: readonly TreeResource[]
): SectState {
  const stepDt = Math.max(0, Math.min(dt, 0.25));
  state = tickConstruction(state, stepDt, getHeightAt);
  const elapsedSeconds = (state.elapsedSeconds ?? 90) + stepDt;
  const conditions = getColonyConditions(elapsedSeconds);
  let researchers = 0;
  let farmers = 0;
  let eventCooldown = state.eventCooldown - stepDt;

  const resources = { ...state.resources };
  const logs = [...state.jianghuLog];
  const altarCount = state.buildings.filter((b) => b.type === 'altar').length;
  const dormCount = state.buildings.filter((b) => b.type === 'dormitory').length;
  const alchemyCount = state.buildings.filter((b) => b.type === 'alchemy').length;

  const harvested = new Set(state.harvestedTrees ?? []);
  const reserved = new Set(state.disciples.filter(d => d.job === 'gather' && d.treeId !== undefined).map(d => d.treeId!));
  const disciples = state.disciples.map((d) => {
    const next = { ...d };
    const resting = d.schedule === 'rest' || (d.schedule === 'auto' && (conditions.hour < 6 || conditions.hour >= 22));
    const job = resting ? 'idle' : d.schedule === 'cultivate' ? 'cultivate' : d.job;
    if (resting) {
      next.morale = Math.min(100, next.morale + stepDt * 0.6);
      next.path = undefined;
      next.targetX = next.x;
      next.targetZ = next.z;
    }

    if (job !== 'gather') { next.treeId = undefined; next.treeWork = 0; }
    if (trees && job === 'gather') {
      if (next.treeId !== undefined && harvested.has(next.treeId)) {
        reserved.delete(next.treeId);
        next.treeId = undefined; next.treeWork = 0; next.path = undefined;
      }
      if (next.treeId === undefined && (next.pathRetryAt ?? 0) <= elapsedSeconds) {
        let chosen: TreeResource | undefined;
        let best = Infinity;
        for (const tree of trees) {
          if (harvested.has(tree.id) || reserved.has(tree.id) || tree.id === next.failedTreeId) continue;
          const distance = Math.hypot(tree.x-next.x, tree.z-next.z);
          if (distance < best) { chosen = tree; best = distance; }
        }
        if (chosen) {
          next.treeId = chosen.id; reserved.add(chosen.id);
          const angle = Math.atan2(next.z-chosen.z, next.x-chosen.x);
          const reach = chosen.radius + .85;
          next.targetX = chosen.x + Math.cos(angle)*reach;
          next.targetZ = chosen.z + Math.sin(angle)*reach;
          next.targetY = undefined; next.path = undefined; next.pathRetryAt = undefined;
        } else {
          next.targetX = next.x; next.targetZ = next.z; next.path = undefined;
        }
      }
    }

    // Plan once per order. Waypoints carry height through stairs and upper floors.
    if (!resting && (next.pathRetryAt ?? 0) <= elapsedSeconds && !next.path && Math.hypot(next.targetX-next.x, next.targetZ-next.z) > 0.2) {
      const route = findColonyRoute({ x: next.x, z: next.z, y: next.elevation },
        { x: next.targetX, z: next.targetZ, y: next.targetY }, state.constructionPieces ?? [], getHeightAt,
        isBlocked);
      if (route) next.path = route.slice(1);
      else {
        next.targetX = next.x; next.targetZ = next.z; next.targetY = next.elevation;
        next.pathRetryAt = elapsedSeconds + 2;
        next.buildOrderId = undefined; next.carryingMaterials = false;
        if (next.treeId !== undefined) {
          next.failedTreeId = next.treeId; reserved.delete(next.treeId);
          next.treeId = undefined; next.treeWork = 0;
        }
      }
    }
    while (next.path?.length && Math.hypot(next.path[0].x-next.x, next.path[0].z-next.z) < 0.08) {
      next.elevation = next.path[0].y;
      next.path = next.path.slice(1);
    }
    if (next.path && !next.path.length) next.path = undefined;
    const waypoint = next.path?.[0] ?? { x: next.targetX, z: next.targetZ, y: next.targetY };
    const dx = waypoint.x-next.x, dz = waypoint.z-next.z;
    const dist = Math.hypot(dx,dz);
    const moveSpeed = job === 'patrol' ? 3.2 : 2.1;
    if (!resting && dist > 0.08) {
      const step = Math.min(dist,moveSpeed*stepDt);
      const t = step/dist;
      const currentY = next.elevation ?? getHeightAt(next.x,next.z);
      next.x += dx*t; next.z += dz*t;
      const desiredY = waypoint.y ?? getHeightAt(waypoint.x,waypoint.z);
      next.elevation = currentY+(desiredY-currentY)*t;
    } else if (!resting && (next.pathRetryAt ?? 0) <= elapsedSeconds) {
      if (job !== 'build') next.targetY = undefined;
      // Pick new job-appropriate target
      const anchor = state.buildings[0] ?? { x: 0, z: 0 };
      if (job === 'cultivate') {
        const altar = state.buildings.find((b) => b.type === 'altar') ?? anchor;
        const t = pickLandTarget(altar.x, altar.z, 3.5, getHeightAt);
        next.targetX = t.x;
        next.targetZ = t.z;
      } else if (job === 'gather' && !trees) {
        const t = pickLandTarget(anchor.x, anchor.z, 26, getHeightAt);
        next.targetX = t.x;
        next.targetZ = t.z;
      } else if (job === 'patrol') {
        const t = pickLandTarget(0, 0, 32, getHeightAt);
        next.targetX = t.x;
        next.targetZ = t.z;
      } else if (job === 'farm') {
        const plots = state.production?.plots ?? [];
        const plot = [...plots].sort((a, b) => Math.hypot(a.x - next.x, a.z - next.z) - Math.hypot(b.x - next.x, b.z - next.z))[0];
        next.targetX = plot?.x ?? next.x;
        next.targetZ = plot?.z ?? next.z;
      } else if (job === 'research') {
        next.targetX = 0;
        next.targetZ = 5;
      } else if (job !== 'idle' && job !== 'build' && job !== 'gather') {
        const t = pickLandTarget(anchor.x, anchor.z, 8, getHeightAt);
        next.targetX = t.x;
        next.targetZ = t.z;
      }
    }

    // Job yields & cultivation
    if (job === 'gather') {
      if (!trees) {
        resources.wood += 0.65 * stepDt;
        resources.stone += 0.35 * stepDt;
        resources.herbs += 0.25 * stepDt;
        resources.food += 0.4 * stepDt;
      } else if (!resting && next.treeId !== undefined) {
        const tree = trees.find(t => t.id === next.treeId);
        if (tree && Math.hypot(tree.x-next.x, tree.z-next.z) <= tree.radius + 1.1) {
          next.treeWork = (next.treeWork ?? 0) + stepDt;
          if (next.treeWork >= 3) {
            harvested.add(tree.id); reserved.delete(tree.id);
            resources.wood += 8;
            next.treeId = undefined; next.treeWork = 0; next.path = undefined;
            next.targetX = next.x; next.targetZ = next.z;
          }
        }
      }
    } else if (job === 'cultivate') {
      if (next.dantianOpened) {
        const qiRate = (4.5 + altarCount * 2.5 + alchemyCount * 1.5) * stepDt;
        next.qi += qiRate;
        if (next.qi >= next.maxQi) {
          const newRealm = advanceRealm(next.realm);
          if (newRealm !== next.realm) {
            next.realm = newRealm;
            next.qi = 0;
            next.maxQi = Math.round(next.maxQi * 1.45);
            next.morale = Math.min(100, next.morale + 12);
            logs.unshift(`${next.name} broke through to ${newRealm}!`);
          } else {
            next.qi = next.maxQi;
          }
        }
      }
    } else if (job === 'patrol') {
      next.morale = Math.min(100, next.morale + 1.1 * stepDt);
      resources.spiritStones += 0.12 * stepDt;
    } else if (job === 'build') {
      // Construction consumes reserved materials when the order is placed.
    }
    if (job === 'research' && Math.hypot(next.x, next.z - 5) < 1.5) researchers++;
    if (job === 'farm' && state.production?.plots.some(p => Math.hypot(p.x - next.x, p.z - next.z) < 1.5)) farmers++;

    // Needs decay & dormitory recovery
    next.hunger = Math.max(10, next.hunger - 0.35 * stepDt + dormCount * 0.18 * stepDt);
    const sheltered = state.buildings.some(b => b.type === 'dormitory' && Math.hypot(b.x - next.x, b.z - next.z) < 3);
    if (conditions.temperature < 0 && !sheltered) {
      next.morale = Math.max(0, next.morale - stepDt * Math.min(2, -conditions.temperature * 0.06));
    }
    if (next.hunger < 30 && resources.food >= 2) {
      resources.food -= 2;
      next.hunger = Math.min(100, next.hunger + 35);
    }

    return next;
  });

  // Periodic Jianghu event
  if (eventCooldown <= 0) {
    eventCooldown = 18 + Math.random() * 14;
    const evt = JIANGHU_EVENTS[Math.floor(Math.random() * JIANGHU_EVENTS.length)];
    logs.unshift(evt);
    resources.spiritStones += 5;
  }
  const season = ['Spring', 'Summer', 'Autumn', 'Winter'].indexOf(conditions.season);
  const production = harvestCrops(tickProduction(state.production ?? createProductionState(),
    stepDt / 240, season, researchers, farmers), farmers);
  resources.food += production.food;
  resources.herbs += production.herbs;

  return {
    ...state,
    ...(trees ? { harvestedTrees: [...harvested] } : {}),
    elapsedSeconds,
    production: { ...production, food: 0, herbs: 0 },
    eventCooldown,
    resources: {
      ...resources,
    },
    disciples,
    jianghuLog: logs.slice(0, 12),
  };
}

export function placeBuilding(
  state: SectState,
  type: BuildingType,
  x: number,
  z: number,
  getHeightAt: (x: number, z: number) => number
): SectState {
  const cost = BUILDING_COSTS[type];
  if (
    state.resources.wood < cost.wood ||
    state.resources.stone < cost.stone ||
    state.resources.spiritStones < cost.spiritStones
  ) {
    return {
      ...state,
      jianghuLog: [
        `Insufficient resources for ${cost.label}.`,
        ...state.jianghuLog,
      ].slice(0, 12),
    };
  }

  const y = getHeightAt(x, z);
  if (y < 0.4) {
    return {
      ...state,
      jianghuLog: ['Cannot construct sect buildings in Spirit Water.', ...state.jianghuLog].slice(0, 12),
    };
  }

  const newBuilding: SectBuilding = {
    id: genId('bld'),
    type,
    name: cost.label,
    x,
    y,
    z,
    level: 1,
  };

  const nextStep = state.onboardingStep === 0 ? 1 : state.onboardingStep;

  return {
    ...state,
    resources: {
      ...state.resources,
      wood: state.resources.wood - cost.wood,
      stone: state.resources.stone - cost.stone,
      spiritStones: state.resources.spiritStones - cost.spiritStones,
    },
    buildings: [...state.buildings, newBuilding],
    onboardingStep: nextStep,
    jianghuLog: [`Constructed ${cost.label} at (${x.toFixed(0)}, ${z.toFixed(0)}).`, ...state.jianghuLog].slice(
      0,
      12
    ),
  };
}

export function recruitDisciple(
  state: SectState,
  getHeightAt: (x: number, z: number) => number
): SectState {
  const spiritCost = 25;
  if (state.resources.spiritStones < spiritCost) {
    return {
      ...state,
      jianghuLog: [`Need ${spiritCost} Spirit Stones to recruit a disciple.`, ...state.jianghuLog].slice(
        0,
        12
      ),
    };
  }

  const anchor = state.buildings[0] ?? { x: 0, z: 0 };
  const spawn = pickLandTarget(anchor.x, anchor.z, 6, getHeightAt);
  const idx = state.disciples.length;
  const name = DISCIPLE_NAMES[idx % DISCIPLE_NAMES.length];
  const color = DISCIPLE_COLORS[idx % DISCIPLE_COLORS.length];

  const newDisciple: Disciple = {
    id: genId('disc'),
    name,
    realm: 'Mortal Body',
    dantianOpened: false,
    qi: 0,
    maxQi: 80,
    hunger: 95,
    morale: 90,
    job: 'gather',
    x: spawn.x,
    z: spawn.z,
    targetX: spawn.x + 4,
    targetZ: spawn.z - 3,
    color,
  };

  const nextStep = state.onboardingStep === 2 ? 3 : state.onboardingStep;

  return {
    ...state,
    resources: {
      ...state.resources,
      spiritStones: state.resources.spiritStones - spiritCost,
    },
    disciples: [...state.disciples, newDisciple],
    onboardingStep: nextStep,
    jianghuLog: [`${name} joined the ${state.sectName}!`, ...state.jianghuLog].slice(0, 12),
  };
}

export function openDiscipleDantian(state: SectState, discipleId: string): SectState {
  const target = state.disciples.find((d) => d.id === discipleId);
  if (!target || target.dantianOpened) return state;

  const qiCost = 15;
  if (state.resources.spiritStones < qiCost) {
    return {
      ...state,
      jianghuLog: [`Need ${qiCost} Spirit Stones to open ${target.name}'s Dantian.`, ...state.jianghuLog].slice(
        0,
        12
      ),
    };
  }

  const nextStep = state.onboardingStep <= 1 ? 2 : state.onboardingStep;

  return {
    ...state,
    resources: {
      ...state.resources,
      spiritStones: state.resources.spiritStones - qiCost,
    },
    disciples: state.disciples.map((d) =>
      d.id === discipleId
        ? {
            ...d,
            dantianOpened: true,
            realm: 'Qi Condensation I',
            qi: 10,
            maxQi: 100,
            morale: Math.min(100, d.morale + 15),
          }
        : d
    ),
    onboardingStep: nextStep,
    jianghuLog: [
      `Opened ${target.name}'s Dantian! They can now cultivate Qi.`,
      ...state.jianghuLog,
    ].slice(0, 12),
  };
}

export function assignDiscipleJob(
  state: SectState,
  discipleId: string,
  job: DiscipleJob
): SectState {
  const target = state.disciples.find((d) => d.id === discipleId);
  if (!target || target.job === job) return state;

  return {
    ...state,
    disciples: state.disciples.map((d) => (d.id === discipleId ? { ...d, job, schedule: 'work', path: undefined,
      buildOrderId: undefined, carryingMaterials: false, targetX: d.x, targetZ: d.z, targetY: d.elevation } : d)),
    jianghuLog: [`Assigned ${target.name} to ${job}.`, ...state.jianghuLog].slice(0, 12),
  };
}

