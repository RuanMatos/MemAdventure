import { CELL_SIZE, piecePosition, isConstructionBlocked } from './ConstructionSpace';
import { findTerrainPath, type ConstructionPiece } from './ConstructionPhysics';

export interface NavPoint { x: number; z: number; y?: number }
const walkable = (p: ConstructionPiece) => ['foundation', 'floor', 'stairs'].includes(p.kind);
export function surfaceY(p: ConstructionPiece): number {
  const base = piecePosition(p)[1];
  return base + (p.kind === 'foundation' ? 0.38 : p.kind === 'floor' ? 0.13 : 1.1);
}
function stairDirection(p: ConstructionPiece): [number, number] {
  const a = (p.rotation ?? 0) * Math.PI / 2;
  return [Math.round(Math.sin(a)), Math.round(Math.cos(a))]; // low end
}
function connection(a: ConstructionPiece, b: ConstructionPiece): boolean {
  const dx = b.x - a.x, dz = b.z - a.z;
  if (Math.abs(dx) + Math.abs(dz) !== 1) return false;
  const stair = a.kind === 'stairs' ? a : b.kind === 'stairs' ? b : null;
  if (stair) {
    const other = stair === a ? b : a;
    const [sx, sz] = stairDirection(stair);
    const side = (other.x - stair.x) * sx + (other.z - stair.z) * sz;
    if (!side) return false;
    const endY = piecePosition(stair)[1] + (side < 0 ? 2.2 : 0);
    return Math.abs(surfaceY(other) - endY) < 0.65;
  }
  return Math.abs(surfaceY(a) - surfaceY(b)) < 0.45;
}
function point(p: ConstructionPiece): NavPoint {
  return { x: p.x * CELL_SIZE, z: p.z * CELL_SIZE, y: surfaceY(p) };
}
function clearLink(a: NavPoint, b: NavPoint, pieces: readonly ConstructionPiece[]): boolean {
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    if (isConstructionBlocked(pieces, a.x + (b.x-a.x)*t, a.z + (b.z-a.z)*t,
      (a.y ?? 0) + ((b.y ?? 0)-(a.y ?? 0))*t)) return false;
  }
  return true;
}
interface SurfaceGraph {
  surfaces: ConstructionPiece[];
  neighbors: Map<string, ConstructionPiece[]>;
}
const graphs = new WeakMap<readonly ConstructionPiece[], SurfaceGraph>();
function getGraph(pieces: readonly ConstructionPiece[]): SurfaceGraph {
  const cached = graphs.get(pieces);
  if (cached) return cached;
  const surfaces = pieces.filter(walkable);
  const cells = new Map<string, ConstructionPiece[]>();
  const key = (x: number, z: number) => `${x},${z}`;
  for (const p of surfaces) {
    const k = key(p.x,p.z);
    cells.set(k,[...(cells.get(k) ?? []),p]);
  }
  const neighbors = new Map<string, ConstructionPiece[]>();
  for (const p of surfaces) {
    const adjacent: ConstructionPiece[] = [];
    for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      for (const q of cells.get(key(p.x+dx,p.z+dz)) ?? []) {
        if (connection(p,q) && clearLink(point(p),point(q),pieces)) adjacent.push(q);
      }
    }
    neighbors.set(p.id,adjacent);
  }
  const graph = { surfaces, neighbors };
  graphs.set(pieces,graph);
  return graph;
}
export function findColonyRoute(start: NavPoint, end: NavPoint, pieces: readonly ConstructionPiece[],
  heightAt: (x: number, z: number) => number, blocked?: (x: number, z: number) => boolean): NavPoint[] | null {
  const groundStart = heightAt(start.x,start.z), groundEnd = heightAt(end.x,end.z);
  const sy = start.y ?? groundStart, ey = end.y ?? groundEnd;
  const groundRoute = (a: NavPoint, b: NavPoint): NavPoint[] | null => {
    const path = findTerrainPath(a,b,heightAt,{
      maxVisited: 600, blocked: (x,z) => blocked?.(x,z) === true || isConstructionBlocked(pieces,x,z,heightAt(x,z))
    });
    return path ? [a,...path.map(p => ({ ...p,y:heightAt(p.x,p.z) })),b] : null;
  };
  if (Math.abs(sy-groundStart)<0.4 && Math.abs(ey-groundEnd)<0.4) return groundRoute(start,end);
  const { surfaces, neighbors } = getGraph(pieces);
  const surfaceAt = (p: NavPoint, y: number) => surfaces
    .filter(q => Math.hypot(q.x*CELL_SIZE-p.x,q.z*CELL_SIZE-p.z)<1.05 && Math.abs(surfaceY(q)-y)<0.65)
    .sort((a,b) => Math.abs(surfaceY(a)-y)-Math.abs(surfaceY(b)-y))[0];
  const from = surfaceAt(start,sy), to = surfaceAt(end,ey);
  if ((!from && Math.abs(sy-groundStart)>0.65) || (!to && Math.abs(ey-groundEnd)>0.65)) return null;
  const entries = surfaces.filter(p => Math.abs(surfaceY(p)-heightAt(p.x*CELL_SIZE,p.z*CELL_SIZE))<0.65);
  const starts = from ? [from] : entries.sort((a,b) =>
    Math.hypot(point(a).x-start.x,point(a).z-start.z)-Math.hypot(point(b).x-start.x,point(b).z-start.z)).slice(0,16);
  const ends = to ? [to] : entries.sort((a,b) =>
    Math.hypot(point(a).x-end.x,point(a).z-end.z)-Math.hypot(point(b).x-end.x,point(b).z-end.z)).slice(0,16);
  for (const a of starts) {
    const parents = new Map<string,ConstructionPiece | null>([[a.id,null]]);
    const queue = [a];
    for (let i=0;i<queue.length;i++) for (const q of neighbors.get(queue[i].id) ?? []) {
      if (!parents.has(q.id)) { parents.set(q.id,queue[i]); queue.push(q); }
    }
    const reachable = ends.filter(b => parents.has(b.id));
    if (!reachable.length) continue;
    const pre = from ? [start] : groundRoute(start,point(a));
    if (!pre) continue;
    for (const b of reachable) {
      const post = to ? [end] : groundRoute(point(b),end);
      if (!post) continue;
      const chain: ConstructionPiece[] = [];
      let cursor: ConstructionPiece | null = b;
      while (cursor) { chain.push(cursor); cursor = parents.get(cursor.id) ?? null; }
      return [...pre,...chain.reverse().map(point),...post];
    }
  }
  return null;
}
