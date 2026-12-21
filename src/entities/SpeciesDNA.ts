import type { WildlifeForm, WildlifeEntry } from './WildlifeCatalog';

export type BodyPartKey =
  | 'head_horn'
  | 'head_visor'
  | 'head_beast'
  | 'torso_heavy'
  | 'torso_slim'
  | 'tail_spike'
  | 'wing_bat';

export type MobBehavior = 'aggressive' | 'curious' | 'passive';

export interface SpeciesDNA {
  speciesId?: string;
  form?: WildlifeForm;
  habitat?: WildlifeEntry['habitat'];
  seed: number;
  speciesName: string;
  headMesh: 'head_horn' | 'head_visor' | 'head_beast';
  torsoMesh: 'torso_heavy' | 'torso_slim';
  extraMesh: 'tail_spike' | 'wing_bat' | null;
  primaryColor: string;
  secondaryColor: string;
  scale: [number, number, number];
  behavior: MobBehavior;
  speed: number;
}

export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface MythicTemplate {
  name: string;
  headMesh: SpeciesDNA['headMesh'];
  torsoMesh: SpeciesDNA['torsoMesh'];
  extraMesh: SpeciesDNA['extraMesh'];
  primaryColor: string;
  secondaryColor: string;
  behavior: MobBehavior;
}

const MYTHIC_TEMPLATES: MythicTemplate[] = [
  {
    name: 'Qilin',
    headMesh: 'head_horn',
    torsoMesh: 'torso_slim',
    extraMesh: 'tail_spike',
    primaryColor: '#0f766e',
    secondaryColor: '#fde047',
    behavior: 'curious',
  },
  {
    name: 'Jiuwei',
    headMesh: 'head_beast',
    torsoMesh: 'torso_slim',
    extraMesh: 'tail_spike',
    primaryColor: '#e2e8f0',
    secondaryColor: '#e11d48',
    behavior: 'curious',
  },
  {
    name: 'Qinglong',
    headMesh: 'head_horn',
    torsoMesh: 'torso_heavy',
    extraMesh: 'wing_bat',
    primaryColor: '#1e3a5f',
    secondaryColor: '#38bdf8',
    behavior: 'aggressive',
  },
  {
    name: 'Taotie',
    headMesh: 'head_beast',
    torsoMesh: 'torso_heavy',
    extraMesh: 'tail_spike',
    primaryColor: '#1e293b',
    secondaryColor: '#f97316',
    behavior: 'aggressive',
  },
  {
    name: 'BaiZe',
    headMesh: 'head_horn',
    torsoMesh: 'torso_slim',
    extraMesh: null,
    primaryColor: '#334155',
    secondaryColor: '#10b981',
    behavior: 'passive',
  },
  {
    name: 'Xuanwu',
    headMesh: 'head_visor',
    torsoMesh: 'torso_heavy',
    extraMesh: 'tail_spike',
    primaryColor: '#3f3f46',
    secondaryColor: '#38bdf8',
    behavior: 'passive',
  },
  {
    name: 'Zhuque',
    headMesh: 'head_horn',
    torsoMesh: 'torso_slim',
    extraMesh: 'wing_bat',
    primaryColor: '#7f1d1d',
    secondaryColor: '#f59e0b',
    behavior: 'aggressive',
  },
  {
    name: 'MoYuan',
    headMesh: 'head_beast',
    torsoMesh: 'torso_heavy',
    extraMesh: null,
    primaryColor: '#312e81',
    secondaryColor: '#a855f7',
    behavior: 'aggressive',
  },
  {
    name: 'JianXiu',
    headMesh: 'head_visor',
    torsoMesh: 'torso_slim',
    extraMesh: null,
    primaryColor: '#4c1d95',
    secondaryColor: '#e11d48',
    behavior: 'aggressive',
  },
  {
    name: 'DaoJun',
    headMesh: 'head_visor',
    torsoMesh: 'torso_slim',
    extraMesh: null,
    primaryColor: '#f1f5f9',
    secondaryColor: '#22d3ee',
    behavior: 'curious',
  },
];
const MYTHIC_FORMS: Record<string, WildlifeForm> = {
  Qilin:'deer', Jiuwei:'fox', Qinglong:'dragon', Taotie:'lion', BaiZe:'lion',
  Xuanwu:'turtle', Zhuque:'bird', MoYuan:'wolf', JianXiu:'wolf', DaoJun:'deer'
};

const CULTIVATION_PREFIXES = [
  'Azure',
  'Jade',
  'Crimson',
  'Celestial',
  'Void',
  'Spirit',
  'Astral',
  'Abyssal',
  'Golden',
  'Obsidian',
];

const NAME_SUFFIXES = [
  'Qilin',
  'Jiuwei',
  'Qinglong',
  'Taotie',
  'BaiZe',
  'Xuanwu',
  'Zhuque',
  'MoYuan',
  'JianXiu',
  'DaoJun',
];

const PRIMARY_PALETTE = [
  '#0f766e',
  '#1e3a5f',
  '#1e293b',
  '#334155',
  '#3f3f46',
  '#7f1d1d',
  '#312e81',
  '#4c1d95',
  '#e2e8f0',
  '#f1f5f9',
];

const SECONDARY_PALETTE = [
  '#38bdf8',
  '#22d3ee',
  '#10b981',
  '#f59e0b',
  '#fde047',
  '#f97316',
  '#e11d48',
  '#a855f7',
];

const HEAD_PARTS: Array<SpeciesDNA['headMesh']> = [
  'head_horn',
  'head_visor',
  'head_beast',
];

const TORSO_PARTS: Array<SpeciesDNA['torsoMesh']> = [
  'torso_heavy',
  'torso_slim',
];

const EXTRA_PARTS: Array<SpeciesDNA['extraMesh']> = [
  'tail_spike',
  'wing_bat',
  null,
];

const BEHAVIORS: MobBehavior[] = ['aggressive', 'curious', 'passive'];

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

export function generateSpeciesDNA(seed: number): SpeciesDNA {
  const rng = createRng(seed);

  const useMythicTemplate = rng() < 0.65;
  const tpl = pick(MYTHIC_TEMPLATES, rng);
  const prefix = pick(CULTIVATION_PREFIXES, rng);

  const speciesName = useMythicTemplate
    ? `${prefix} ${tpl.name}`
    : `${prefix} ${pick(NAME_SUFFIXES, rng)}`;

  const headMesh = useMythicTemplate ? tpl.headMesh : pick(HEAD_PARTS, rng);
  const torsoMesh = useMythicTemplate ? tpl.torsoMesh : pick(TORSO_PARTS, rng);
  const extraMesh = useMythicTemplate ? tpl.extraMesh : pick(EXTRA_PARTS, rng);
  const primaryColor = useMythicTemplate ? tpl.primaryColor : pick(PRIMARY_PALETTE, rng);
  const secondaryColor = useMythicTemplate ? tpl.secondaryColor : pick(SECONDARY_PALETTE, rng);
  const behavior = useMythicTemplate ? tpl.behavior : pick(BEHAVIORS, rng);

  const sx = 0.86 + rng() * 0.34;
  const sy = 0.88 + rng() * 0.32;
  const sz = 0.86 + rng() * 0.34;
  const scale: [number, number, number] = [
    Number(sx.toFixed(2)),
    Number(sy.toFixed(2)),
    Number(sz.toFixed(2)),
  ];

  const speed =
    behavior === 'aggressive'
      ? Number((3.1 + rng() * 1.4).toFixed(2))
      : behavior === 'curious'
        ? Number((2.4 + rng() * 1.0).toFixed(2))
        : Number((1.7 + rng() * 0.9).toFixed(2));

  return {
    seed,
    form: useMythicTemplate ? MYTHIC_FORMS[tpl.name] : pick(['deer','fox','wolf','boar'] as const,rng),
    speciesName,
    headMesh,
    torsoMesh,
    extraMesh,
    primaryColor,
    secondaryColor,
    scale,
    behavior,
    speed,
  };
}

export function breedSpeciesDNA(
  parentA: SpeciesDNA,
  parentB: SpeciesDNA,
  childSeed: number
): SpeciesDNA {
  const rng = createRng(childSeed);

  const partsA = parentA.speciesName.split(' ');
  const partsB = parentB.speciesName.split(' ');
  const prefix = partsA[0] ?? parentA.speciesName.slice(0, 4);
  const suffix = partsB[partsB.length - 1] ?? parentB.speciesName.slice(-5);
  const speciesName = `${prefix} ${suffix}`;

  const mutate = (val: number) => Number((val * (0.92 + rng() * 0.16)).toFixed(2));
  const scale: [number, number, number] = [
    mutate((parentA.scale[0] + parentB.scale[0]) * 0.5),
    mutate((parentA.scale[1] + parentB.scale[1]) * 0.5),
    mutate((parentA.scale[2] + parentB.scale[2]) * 0.5),
  ];

  return {
    seed: childSeed,
    form: rng() < 0.5 ? parentA.form : parentB.form,
    habitat: parentA.habitat ?? parentB.habitat,
    speciesId: parentA.speciesId === parentB.speciesId ? parentA.speciesId : undefined,
    speciesName,
    headMesh: rng() < 0.5 ? parentA.headMesh : parentB.headMesh,
    torsoMesh: rng() < 0.5 ? parentA.torsoMesh : parentB.torsoMesh,
    extraMesh: rng() < 0.5 ? parentA.extraMesh : parentB.extraMesh,
    primaryColor: rng() < 0.5 ? parentA.primaryColor : parentB.primaryColor,
    secondaryColor: rng() < 0.5 ? parentA.secondaryColor : parentB.secondaryColor,
    scale,
    behavior: rng() < 0.5 ? parentA.behavior : parentB.behavior,
    speed: Number((((parentA.speed + parentB.speed) * 0.5) * (0.94 + rng() * 0.12)).toFixed(2)),
  };
}
