import { supportedPieces, type ConstructionPiece, type PieceKind } from './ConstructionPhysics';
import type { SectState } from './SectSimulation';

export interface ColonySave {
  version: 1;
  sect: SectState;
  pieces: ConstructionPiece[];
}

const KINDS = new Set<PieceKind>(['foundation', 'floor', 'wall', 'column', 'door', 'stairs', 'roof']);
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

export function parseColonySave(text: string): ColonySave | null {
  try {
    const value = JSON.parse(text) as ColonySave;
    if (!value || value.version !== 1 || !value.sect || !Array.isArray(value.pieces)) return null;
    const { sect, pieces } = value;
    if (sect.harvestedTrees !== undefined && (!Array.isArray(sect.harvestedTrees) ||
      !sect.harvestedTrees.every(id => Number.isInteger(id) && id >= 0 && id < 2000))) return null;
    if (sect.production && (!finite(sect.production.research) || !finite(sect.production.seeds) ||
      !finite(sect.production.fiber) || !finite(sect.production.food) || !finite(sect.production.herbs) ||
      !Array.isArray(sect.production.unlocked) || !Array.isArray(sect.production.plots) ||
      !sect.production.plots.every(p => p && ['wheat', 'cotton', 'herbs'].includes(p.crop) &&
        finite(p.x) && finite(p.z) && finite(p.growth)))) return null;
    if (typeof sect.sectName !== 'string' || !sect.resources ||
      !['wood', 'stone', 'food', 'herbs', 'spiritStones'].every(k =>
        finite(sect.resources[k as keyof typeof sect.resources]) && sect.resources[k as keyof typeof sect.resources] >= 0) ||
      !Array.isArray(sect.disciples) || !Array.isArray(sect.buildings) || !Array.isArray(sect.jianghuLog) ||
      !finite(sect.eventCooldown) || !finite(sect.onboardingStep) ||
      !sect.disciples.every(d => d && typeof d.id === 'string' && typeof d.name === 'string' &&
        [d.x, d.z, d.targetX, d.targetZ, d.qi, d.maxQi, d.hunger, d.morale].every(finite)) ||
      !pieces.every(p => p && typeof p.id === 'string' && KINDS.has(p.kind) &&
        [p.x, p.y, p.z].every(Number.isInteger) && p.y >= 0 && p.y <= 9 &&
        (p.rotation === undefined || [0, 1, 2, 3].includes(p.rotation)))) return null;
    if (new Set(pieces.map(p => p.id)).size !== pieces.length ||
      new Set(pieces.map(p => `${p.x},${p.y},${p.z}`)).size !== pieces.length ||
      supportedPieces(pieces).size !== pieces.length) return null;
    if (sect.buildOrders !== undefined && (!Array.isArray(sect.buildOrders) ||
      !sect.buildOrders.every(o => o && o.piece && typeof o.piece.id === 'string' && KINDS.has(o.piece.kind) &&
        [o.piece.x, o.piece.y, o.piece.z].every(Number.isInteger) && o.piece.y >= 0 && o.piece.y <= 9 &&
        finite(o.progress) && o.progress >= 0 && o.progress <= 1 &&
        (o.phase === undefined || ['collect','build'].includes(o.phase)) &&
        (o.pickupProgress === undefined || finite(o.pickupProgress) && o.pickupProgress >= 0 && o.pickupProgress <= 1) &&
        (o.piece.rotation === undefined || [0,1,2,3].includes(o.piece.rotation))))) return null;
    return value;
  } catch {
    return null;
  }
}
