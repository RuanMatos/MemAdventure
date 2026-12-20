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

const NAME_PREFIXES = [
  'Ignis',
  'Jade',
  'Azure',
  'Crimson',
  'Void',
  'Storm',
  'Frost',
  'Shadow',
  'Obsidian',
  'Celestial',
];

const NAME_SUFFIXES = [
  'drake',
  'stalker',
  'golem',
  'weaver',
  'fiend',
  'wolf',
  'specter',
  'wyrm',
  'sentinel',
  'imp',
];

const PRIMARY_PALETTE = [
  '#1e293b',
  '#334155',
  '#0f766e',
  '#7f1d1d',
  '#312e81',
  '#1e3a5f',
  '#3f3f46',
  '#4c1d95',
];

const SECONDARY_PALETTE = [
  '#38bdf8',
  '#10b981',
  '#f59e0b',
  '#f97316',
  '#e11d48',
  '#a855f7',
  '#22d3ee',
  '#fde047',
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

  const prefix = pick(NAME_PREFIXES, rng);
  const suffix = pick(NAME_SUFFIXES, rng);
  const speciesName = `${prefix}${suffix}`;

  const headMesh = pick(HEAD_PARTS, rng);
  const torsoMesh = pick(TORSO_PARTS, rng);
  const extraMesh = pick(EXTRA_PARTS, rng);

  const primaryColor = pick(PRIMARY_PALETTE, rng);
  const secondaryColor = pick(SECONDARY_PALETTE, rng);

  const sx = 0.85 + rng() * 0.35;
  const sy = 0.88 + rng() * 0.32;
  const sz = 0.85 + rng() * 0.35;
  const scale: [number, number, number] = [
    Number(sx.toFixed(2)),
    Number(sy.toFixed(2)),
    Number(sz.toFixed(2)),
  ];

  const behavior = pick(BEHAVIORS, rng);
  const speed =
    behavior === 'aggressive'
      ? Number((3.1 + rng() * 1.4).toFixed(2))
      : behavior === 'curious'
        ? Number((2.4 + rng() * 1.0).toFixed(2))
        : Number((1.7 + rng() * 0.9).toFixed(2));

  return {
    seed,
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

  const halfA = parentA.speciesName.slice(0, Math.ceil(parentA.speciesName.length * 0.5));
  const halfB = parentB.speciesName.slice(Math.floor(parentB.speciesName.length * 0.5));
  const speciesName = `${halfA}${halfB}`;

  const mutate = (val: number) => Number((val * (0.92 + rng() * 0.16)).toFixed(2));
  const scale: [number, number, number] = [
    mutate((parentA.scale[0] + parentB.scale[0]) * 0.5),
    mutate((parentA.scale[1] + parentB.scale[1]) * 0.5),
    mutate((parentA.scale[2] + parentB.scale[2]) * 0.5),
  ];

  return {
    seed: childSeed,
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
