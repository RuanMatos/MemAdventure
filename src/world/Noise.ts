/**
 * Deterministic PRNG (Mulberry32) returning values in [0, 1).
 */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GRAD2: ReadonlyArray<readonly [number, number]> = [
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;

const permCache = new Map<number, Uint8Array>();

function getPermutation(seed: number): Uint8Array {
  const key = seed | 0;
  const cached = permCache.get(key);
  if (cached) return cached;

  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;

  const rand = seededRandom(key);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = p[i];
    p[i] = p[j];
    p[j] = tmp;
  }

  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) {
    perm[i] = p[i & 255];
  }

  if (permCache.size > 32) {
    permCache.clear();
  }
  permCache.set(key, perm);
  return perm;
}

/**
 * 2D Simplex noise returning values approximately in [-1, 1].
 */
export function simplex2D(x: number, y: number, seed = 1337): number {
  const perm = getPermutation(seed);

  const s = (x + y) * F2;
  const i = Math.floor(x + s);
  const j = Math.floor(y + s);

  const t = (i + j) * G2;
  const X0 = i - t;
  const Y0 = j - t;
  const x0 = x - X0;
  const y0 = y - Y0;

  const i1 = x0 > y0 ? 1 : 0;
  const j1 = x0 > y0 ? 0 : 1;

  const x1 = x0 - i1 + G2;
  const y1 = y0 - j1 + G2;
  const x2 = x0 - 1 + 2 * G2;
  const y2 = y0 - 1 + 2 * G2;

  const ii = i & 255;
  const jj = j & 255;

  let n0 = 0;
  let t0 = 0.5 - x0 * x0 - y0 * y0;
  if (t0 > 0) {
    t0 *= t0;
    const g0 = GRAD2[perm[ii + perm[jj]] & 7];
    n0 = t0 * t0 * (g0[0] * x0 + g0[1] * y0);
  }

  let n1 = 0;
  let t1 = 0.5 - x1 * x1 - y1 * y1;
  if (t1 > 0) {
    t1 *= t1;
    const g1 = GRAD2[perm[ii + i1 + perm[jj + j1]] & 7];
    n1 = t1 * t1 * (g1[0] * x1 + g1[1] * y1);
  }

  let n2 = 0;
  let t2 = 0.5 - x2 * x2 - y2 * y2;
  if (t2 > 0) {
    t2 *= t2;
    const g2 = GRAD2[perm[ii + 1 + perm[jj + 1]] & 7];
    n2 = t2 * t2 * (g2[0] * x2 + g2[1] * y2);
  }

  return 70 * (n0 + n1 + n2);
}

/**
 * 2D Fractal Brownian Motion returning normalized values in [-1, 1].
 */
export function fbm2D(
  x: number,
  y: number,
  octaves = 4,
  lacunarity = 2.0,
  gain = 0.5,
  seed = 1337
): number {
  let sum = 0;
  let amplitude = 1;
  let frequency = 1;
  let maxAmp = 0;

  for (let o = 0; o < octaves; o++) {
    sum += simplex2D(x * frequency, y * frequency, seed + o * 101) * amplitude;
    maxAmp += amplitude;
    amplitude *= gain;
    frequency *= lacunarity;
  }

  return maxAmp > 0 ? sum / maxAmp : 0;
}

/**
 * 2D Ridged multifractal noise returning values in [0, 1], ideal for mountain peaks.
 */
export function ridge2D(
  x: number,
  y: number,
  octaves = 4,
  lacunarity = 2.1,
  gain = 0.5,
  seed = 4242
): number {
  let sum = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let weight = 1;
  let maxAmp = 0;

  for (let o = 0; o < octaves; o++) {
    let signal = simplex2D(x * frequency, y * frequency, seed + o * 131);
    signal = 1 - Math.abs(signal);
    signal *= signal;
    signal *= weight;
    weight = Math.min(1, Math.max(0, signal * 2));

    sum += signal * amplitude;
    maxAmp += amplitude;
    frequency *= lacunarity;
    amplitude *= gain;
  }

  return maxAmp > 0 ? sum / maxAmp : 0;
}
