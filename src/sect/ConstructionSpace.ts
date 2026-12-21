import { canPlacePiece, type ConstructionPiece, type PieceKind } from './ConstructionPhysics';
import type { SectState } from './SectSimulation';

export const CELL_SIZE = 2;
export const STOREY_HEIGHT = 2.2;
export const BUILD_BASE = 4.2;

export const PIECE_COST: Record<PieceKind, { wood: number; stone: number }> = {
  foundation: { wood: 0, stone: 4 }, floor: { wood: 3, stone: 0 },
  wall: { wood: 3, stone: 1 }, column: { wood: 3, stone: 1 },
  door: { wood: 4, stone: 0 }, stairs: { wood: 4, stone: 2 }, roof: { wood: 3, stone: 2 }
};

export function makePiece(kind: PieceKind, x: number, z: number, y: number, rotation: 0 | 1 | 2 | 3): ConstructionPiece {
  const gx = Math.round(x / CELL_SIZE), gz = Math.round(z / CELL_SIZE);
  return { id: `module_${gx}_${y}_${gz}`, kind, x: gx, y, z: gz, rotation };
}

export function canBuildModule(pieces: readonly ConstructionPiece[], piece: ConstructionPiece,
  sect: SectState, heightAt: (x: number, z: number) => number): boolean {
  const cost = PIECE_COST[piece.kind];
  if (sect.resources.wood < cost.wood || sect.resources.stone < cost.stone || !canPlacePiece(pieces, piece)) return false;
  const x = piece.x * CELL_SIZE, z = piece.z * CELL_SIZE;
  if (sect.production?.plots.some(p => Math.abs(p.x - x) < 2 && Math.abs(p.z - z) < 2)) return false;
  if (Math.hypot(x, z) > 65) return false;
  if (sect.buildings.some(b => Math.hypot(b.x - x, b.z - z) < 3.5)) return false;
  if (piece.y === 0) {
    for (const dx of [-0.9, 0.9]) for (const dz of [-0.9, 0.9]) {
      if (Math.abs(heightAt(x + dx, z + dz) - BUILD_BASE) > 0.65) return false;
    }
  }
  return true;
}

export function createStarterShelter(): ConstructionPiece[] {
  const pieces: ConstructionPiece[] = [];
  const add = (kind: PieceKind, x: number, y: number, z: number, rotation: 0 | 1 | 2 | 3 = 0) =>
    pieces.push({ id: `module_${x}_${y}_${z}`, kind, x, y, z, rotation });
  for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) add('foundation', x, 0, z);
  for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) add('floor', x, 1, z);
  for (let x = -1; x <= 1; x++) add('wall', x, 2, -1);
  add('wall', -1, 2, 0, 1); add('wall', 1, 2, 0, 1);
  add('wall', -1, 2, 1); add('door', 0, 2, 1); add('wall', 1, 2, 1);
  for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) {
    add('roof', x, 3, z, z < 0 ? 2 : 0);
    pieces[pieces.length - 1].roofProfile = z === 0 ? 'ridge' : 'slope';
  }
  return pieces;
}

export function piecePosition(piece: Pick<ConstructionPiece, 'x' | 'y' | 'z'>): [number, number, number] {
  const height = piece.y === 0 ? BUILD_BASE - 0.2 : piece.y === 1 ? BUILD_BASE + 0.05
    : BUILD_BASE + 0.18 + (piece.y - 2) * STOREY_HEIGHT;
  return [piece.x * CELL_SIZE, height, piece.z * CELL_SIZE];
}

function localPoint(piece: ConstructionPiece, x: number, z: number): [number, number] {
  const angle = (piece.rotation ?? 0) * Math.PI / 2;
  const dx = x - piece.x * CELL_SIZE, dz = z - piece.z * CELL_SIZE;
  return [Math.cos(angle) * dx - Math.sin(angle) * dz, Math.sin(angle) * dx + Math.cos(angle) * dz];
}

export function isConstructionBlocked(pieces: readonly ConstructionPiece[], x: number, z: number, feetY: number): boolean {
  return pieces.some(piece => {
    if (!['wall', 'column', 'door'].includes(piece.kind)) return false;
    const [, y] = piecePosition(piece);
    if (feetY >= y + STOREY_HEIGHT - 0.15 || feetY + 1.7 <= y) return false;
    const [lx, lz] = localPoint(piece, x, z);
    if (piece.kind === 'column') return Math.hypot(lx, lz) < 0.48;
    if (Math.abs(lz) > 0.4 || Math.abs(lx) > 1.27) return false;
    return piece.kind === 'wall' || Math.abs(lx) > 0.65;
  });
}

export function constructionWalkHeight(pieces: readonly ConstructionPiece[], x: number, z: number, feetY: number, ground: number): number {
  let height = ground;
  for (const piece of pieces) {
    if (!['foundation', 'floor', 'stairs'].includes(piece.kind)) continue;
    const [lx, lz] = localPoint(piece, x, z);
    if (Math.abs(lx) > 1 || Math.abs(lz) > 1) continue;
    const [, base] = piecePosition(piece);
    const surface = piece.kind === 'foundation' ? base + 0.38 : piece.kind === 'floor' ? base + 0.13
      : base + Math.max(0, Math.min(1, (1 - lz) / 2)) * STOREY_HEIGHT;
    if (surface <= feetY + 0.42) height = Math.max(height, surface);
  }
  return height;
}
