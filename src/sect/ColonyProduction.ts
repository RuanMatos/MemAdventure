export type CropKind = 'wheat' | 'cotton' | 'herbs';
export const CROPS: Record<CropKind, { days: number; seedCost: number; yield: number; seasons: number[] }> = {
  wheat: { days: 4, seedCost: 2, yield: 8, seasons: [0, 1, 2] },
  cotton: { days: 5, seedCost: 3, yield: 6, seasons: [1, 2] },
  herbs: { days: 6, seedCost: 4, yield: 5, seasons: [0, 1, 2, 3] }
};
export interface CropPlot { x: number; z: number; crop: CropKind; growth: number }
export interface ProductionState {
  research: number;
  unlocked: CropKind[];
  plots: CropPlot[];
  seeds: number;
  food: number;
  herbs: number;
  fiber: number;
}
export function createProductionState(): ProductionState {
  return { research: 0, unlocked: [], plots: [], seeds: 20, food: 0, herbs: 0, fiber: 0 };
}
export function tickProduction(state: ProductionState, days: number, season: number, researchers: number, farmers: number): ProductionState {
  const dt = Math.max(0, days);
  const research = Math.min(100, state.research + dt * Math.max(0, researchers) * 25);
  const unlocked: CropKind[] = research >= 75 ? ['wheat', 'cotton', 'herbs'] :
    research >= 50 ? ['wheat', 'cotton'] : research >= 25 ? ['wheat'] : [];
  const plots = state.plots.map(p => ({
    ...p,
    growth: CROPS[p.crop].seasons.includes(season) && farmers > 0
      ? Math.min(1, p.growth + dt * Math.max(0, farmers) / Math.max(1, state.plots.length) / CROPS[p.crop].days)
      : p.growth
  }));
  return { ...state, research, unlocked, plots };
}
export function plantCrop(state: ProductionState, crop: CropKind, x: number, z: number, validLand: (x: number, z: number) => boolean): ProductionState {
  const cost = CROPS[crop].seedCost;
  if (!Number.isInteger(x) || !Number.isInteger(z) || !state.unlocked.includes(crop) ||
    state.seeds < cost || !validLand(x, z) || state.plots.some(p => p.x === x && p.z === z)) return state;
  return { ...state, seeds: state.seeds - cost, plots: [...state.plots, { x, z, crop, growth: 0 }] };
}
export function harvestCrops(state: ProductionState, farmers: number): ProductionState {
  if (farmers <= 0) return state;
  const next = { ...state, plots: state.plots.map(p => ({ ...p })) };
  for (const p of next.plots) {
    if (p.growth < 1) continue;
    const amount = CROPS[p.crop].yield;
    if (p.crop === 'wheat') next.food += amount;
    else if (p.crop === 'herbs') next.herbs += amount;
    else next.fiber += amount;
    next.seeds += 1;
    p.growth = 0;
  }
  return next;
}
