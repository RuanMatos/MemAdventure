export type PieceKind = 'foundation' | 'column' | 'floor' | 'wall' | 'door' | 'stairs' | 'roof';

// Coordinates are integer grid cells, with y measured in storeys.
export interface ConstructionPiece {
  id: string;
  kind: PieceKind;
  x: number;
  y: number;
  z: number;
  rotation?: 0 | 1 | 2 | 3;
  roofProfile?: 'ridge' | 'slope';
}

export function canPlacePiece(pieces: readonly ConstructionPiece[], piece: ConstructionPiece): boolean {
  if (![piece.x, piece.y, piece.z].every(Number.isInteger) || piece.y < 0) return false;
  if (pieces.some(p => p.id === piece.id || (p.x === piece.x && p.y === piece.y && p.z === piece.z))) return false;
  return supportedPieces([...pieces, piece]).has(piece.id);
}

export function supportedPieces(pieces: readonly ConstructionPiece[]): Set<string> {
  const supported = new Set<string>();
  for (const p of pieces) if (p.kind === 'foundation' && p.y === 0) supported.add(p.id);
  let changed = true;
  while (changed) {
    changed = false;
    for (const p of pieces) {
      if (supported.has(p.id)) continue;
      const hasSupport = pieces.some(q => supported.has(q.id) && (
        (q.x === p.x && q.z === p.z && q.y === p.y - 1 &&
          ((['foundation', 'floor'].includes(q.kind) && ['wall', 'column', 'door', 'stairs', 'floor'].includes(p.kind)) ||
           (['column', 'wall', 'stairs'].includes(q.kind) && ['floor', 'roof'].includes(p.kind)))) ||
        (q.y === p.y - 1 && Math.abs(q.x - p.x) + Math.abs(q.z - p.z) === 1 &&
          ['wall', 'column', 'stairs'].includes(q.kind) && ['roof', 'floor'].includes(p.kind)) ||
        (q.y === p.y && q.kind === 'foundation' &&
          Math.abs(q.x - p.x) + Math.abs(q.z - p.z) === 1 && p.kind === 'foundation' && p.y === 0)
      ));
      if (hasSupport) { supported.add(p.id); changed = true; }
    }
  }
  return supported;
}

export function removeAndCollapse(pieces: readonly ConstructionPiece[], id: string) {
  const remaining = pieces.filter(p => p.id !== id);
  const supported = supportedPieces(remaining);
  return {
    standing: remaining.filter(p => supported.has(p.id)),
    collapsed: remaining.filter(p => !supported.has(p.id))
  };
}

// Walkable surfaces are foundations, floors and stairs. Stairs connect adjacent storeys.
export function findConstructionPath(pieces: readonly ConstructionPiece[], startId: string, endId: string): string[] | null {
  const walkable = pieces.filter(p => ['foundation', 'floor', 'stairs'].includes(p.kind));
  const start = walkable.find(p => p.id === startId);
  if (!start || !walkable.some(p => p.id === endId)) return null;
  const queue: string[][] = [[start.id]];
  const seen = new Set([start.id]);
  for (let i = 0; i < queue.length; i++) {
    const path = queue[i];
    const p = walkable.find(q => q.id === path[path.length - 1])!;
    if (p.id === endId) return path;
    for (const q of walkable) {
      const horizontal = Math.abs(p.x - q.x) + Math.abs(p.z - q.z);
      const vertical = Math.abs(p.y - q.y);
      const stair = p.kind === 'stairs' ? p : q.kind === 'stairs' ? q : null;
      const alongStair = !stair || ((stair.rotation ?? 0) % 2 === 0 ? p.x === q.x : p.z === q.z);
      if (!seen.has(q.id) && horizontal === 1 && (vertical === 0 ||
        (vertical === 1 && stair && alongStair))) {
        seen.add(q.id);
        queue.push([...path, q.id]);
      }
    }
  }
  return null;
}

export interface TerrainPathOptions {
  cellSize?: number;
  maxSlope?: number;
  maxVisited?: number;
  blocked?: (x: number, z: number) => boolean;
}

type SearchNode = { x: number; z: number; g: number; f: number };
class MinHeap {
  private items: SearchNode[] = [];
  get length() { return this.items.length; }
  push(node: SearchNode) {
    const a = this.items;
    let i = a.length;
    a.push(node);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (a[parent].f <= node.f) break;
      a[i] = a[parent]; i = parent;
    }
    a[i] = node;
  }
  pop(): SearchNode {
    const a = this.items, first = a[0], last = a.pop()!;
    if (!a.length) return first;
    let i = 0;
    while (i * 2 + 1 < a.length) {
      let child = i * 2 + 1;
      if (child + 1 < a.length && a[child + 1].f < a[child].f) child++;
      if (a[child].f >= last.f) break;
      a[i] = a[child]; i = child;
    }
    a[i] = last;
    return first;
  }
}

export function findTerrainPath(
  start: { x: number; z: number }, end: { x: number; z: number },
  heightAt: (x: number, z: number) => number, options: TerrainPathOptions = {}
): { x: number; z: number }[] | null {
  const size = options.cellSize ?? 1;
  if (!(size > 0)) return null;
  const slope = options.maxSlope ?? 0.8;
  const sx = Math.round(start.x / size), sz = Math.round(start.z / size);
  const ex = Math.round(end.x / size), ez = Math.round(end.z / size);
  const key = (x: number, z: number) => `${x},${z}`;
  const open = new MinHeap();
  open.push({ x: sx, z: sz, g: 0, f: Math.abs(ex - sx) + Math.abs(ez - sz) });
  const costs = new Map([[key(sx, sz), 0]]);
  const parents = new Map<string, { x: number; z: number }>();
  const heights = new Map<string, number>();
  const height = (x: number, z: number) => {
    const k = key(x, z);
    if (!heights.has(k)) heights.set(k, heightAt(x * size, z * size));
    return heights.get(k)!;
  };
  let visited = 0;
  while (open.length && visited++ < (options.maxVisited ?? 12000)) {
    const p = open.pop();
    if (p.g !== costs.get(key(p.x, p.z))) continue;
    if (p.x === ex && p.z === ez) {
      const path = [{ x: p.x * size, z: p.z * size }];
      let cursor = p;
      while (cursor.x !== sx || cursor.z !== sz) {
        const prev = parents.get(key(cursor.x, cursor.z))!;
        path.push({ x: prev.x * size, z: prev.z * size });
        cursor = { ...prev, g: 0, f: 0 };
      }
      return path.reverse();
    }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = p.x + dx, z = p.z + dz;
      const wx = x * size, wz = z * size;
      if (options.blocked?.(wx, wz)) continue;
      const rise = Math.abs(height(x, z) - height(p.x, p.z)) / size;
      if (!Number.isFinite(rise) || rise > slope) continue;
      const g = p.g + 1 + rise;
      const k = key(x, z);
      if (g >= (costs.get(k) ?? Infinity)) continue;
      costs.set(k, g);
      parents.set(k, { x: p.x, z: p.z });
      open.push({ x, z, g, f: g + Math.abs(ex - x) + Math.abs(ez - z) });
    }
  }
  return null;
}

