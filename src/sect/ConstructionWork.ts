import { type ConstructionPiece, removeAndCollapse, canPlacePiece } from './ConstructionPhysics';
import { CELL_SIZE, PIECE_COST, canBuildModule, piecePosition } from './ConstructionSpace';
import { findColonyRoute, surfaceY, type NavPoint } from './ConstructionNavigation';
import type { SectState } from './SectSimulation';
import { getColonyConditions } from './ColonyClock';

export interface BuildOrder {
  piece: ConstructionPiece; progress: number; workerId?: string;
  phase?: 'collect' | 'build'; pickupProgress?: number;
  retryAt?: number;
}
const placementChecks = new WeakMap<ConstructionPiece[], WeakMap<ConstructionPiece, boolean>>();
function stillSupported(pieces: ConstructionPiece[], piece: ConstructionPiece): boolean {
  let checks = placementChecks.get(pieces);
  if (!checks) { checks = new WeakMap(); placementChecks.set(pieces,checks); }
  let valid = checks.get(piece);
  if (valid === undefined) { valid = canPlacePiece(pieces,piece); checks.set(piece,valid); }
  return valid;
}
export function queueConstruction(state: SectState, piece: ConstructionPiece, heightAt: (x:number,z:number)=>number): SectState {
  const pieces = state.constructionPieces ?? [];
  const orders = state.buildOrders ?? [];
  if (!canBuildModule(pieces, piece, state, heightAt) ||
    orders.some(o => o.piece.x === piece.x && o.piece.y === piece.y && o.piece.z === piece.z)) return state;
  const cost = PIECE_COST[piece.kind];
  return { ...state, buildOrders: [...orders, { piece, progress: 0, phase: 'collect' }],
    resources: { ...state.resources, wood: state.resources.wood-cost.wood, stone: state.resources.stone-cost.stone },
    jianghuLog: ['Construção solicitada.', ...state.jianghuLog].slice(0,12) };
}
export function cancelLastConstruction(state: SectState): SectState {
  const orders = state.buildOrders ?? [];
  if (!orders.length) return state;
  const last = orders[orders.length-1], cost = PIECE_COST[last.piece.kind];
  return { ...state, buildOrders: orders.slice(0,-1),
    resources: { ...state.resources, wood: state.resources.wood+cost.wood, stone: state.resources.stone+cost.stone },
    disciples: state.disciples.map(d => d.id === last.workerId ? { ...d, path: undefined, buildOrderId: undefined,
      carryingMaterials: false, targetX: d.x, targetZ: d.z, targetY: d.elevation } : d) };
}
export function removeLastConstruction(state: SectState): SectState {
  if (state.buildOrders?.length) return cancelLastConstruction(state);
  const pieces = state.constructionPieces ?? [];
  if (!pieces.length) return state;
  const result = removeAndCollapse(pieces, pieces[pieces.length-1].id);
  return { ...state, constructionPieces: result.standing,
    disciples: state.disciples.map(d => ({ ...d, path: undefined })),
    jianghuLog: [`Peça removida. ${result.collapsed.length} peças perderam apoio.`, ...state.jianghuLog].slice(0,12) };
}
function workSites(piece: ConstructionPiece, pieces: ConstructionPiece[], heightAt: (x:number,z:number)=>number): NavPoint[] {
  const x = piece.x*CELL_SIZE, z = piece.z*CELL_SIZE;
  const base = piecePosition(piece)[1];
  const candidates: NavPoint[] = [];
  for (const [dx,dz] of [[0,0],[2,0],[-2,0],[0,2],[0,-2]]) {
    const cx=x+dx, cz=z+dz;
    const ground=heightAt(cx,cz);
    if (Math.abs(ground-base)<1.1) candidates.push({x:cx,z:cz,y:ground});
    for (const p of pieces) if (['foundation','floor','stairs'].includes(p.kind) &&
      p.x*CELL_SIZE===cx && p.z*CELL_SIZE===cz && Math.abs(surfaceY(p)-base)<1.2)
      candidates.push({x:cx,z:cz,y:surfaceY(p)});
  }
  return candidates;
}
export function tickConstruction(state: SectState, dt: number, heightAt: (x:number,z:number)=>number): SectState {
  if (!state.buildOrders?.length) return state;
  const pieces = [...(state.constructionPieces ?? [])];
  const disciples = state.disciples.map(d => ({ ...d }));
  const orders: BuildOrder[] = [];
  const used = new Set<string>();
  const completed: string[] = [];
  const now = state.elapsedSeconds ?? 90;
  const hour = getColonyConditions(state.elapsedSeconds ?? 90).hour;
  const available = (d: typeof disciples[number]) => d.job === 'build' && d.schedule !== 'rest' &&
    !(d.schedule === 'auto' && (hour < 6 || hour >= 22));
  for (const order of state.buildOrders) {
    if ((order.retryAt ?? 0) > now) { orders.push(order); continue; }
    const previous = disciples.find(d => d.buildOrderId === order.piece.id);
    if (previous && !available(previous)) {
      previous.buildOrderId=undefined; previous.carryingMaterials=false; previous.path=undefined;
      previous.targetX=previous.x; previous.targetZ=previous.z; previous.targetY=previous.elevation;
    }
    let currentOrder = previous && !available(previous)
      ? { ...order, workerId: undefined, phase: 'collect' as const, pickupProgress: 0 } : order;
    // A supporting piece may have been removed after this order was placed.
    if (!stillSupported(completed.length ? pieces : state.constructionPieces ?? pieces, order.piece)) {
      const cost = PIECE_COST[order.piece.kind];
      return { ...cancelInvalidOrders(state, order.piece.id, cost),
        disciples: disciples.map(d => d.buildOrderId === order.piece.id
          ? { ...d, buildOrderId: undefined, carryingMaterials: false, path: undefined } : d) };
    }
    let worker = disciples.find(d => d.id === currentOrder.workerId && available(d) &&
      d.buildOrderId === order.piece.id && !used.has(d.id));
    if (!worker) {
      const candidates = disciples.filter(d => available(d) && !used.has(d.id) && !d.buildOrderId)
        .sort((a,b) => Math.hypot(a.x-order.piece.x*2,a.z-order.piece.z*2)-Math.hypot(b.x-order.piece.x*2,b.z-order.piece.z*2));
      for (const d of candidates) {
        const site = { x: 0, z: 5, y: heightAt(0,5) };
        const route = findColonyRoute({x:d.x,z:d.z,y:d.elevation},site,pieces,heightAt,
          (x,z) => Math.hypot(x,z)>72 || heightAt(x,z)<0.4);
        if (!route) continue;
        worker=d;
        currentOrder = { ...currentOrder, phase: 'collect', pickupProgress: 0 };
        d.buildOrderId=order.piece.id; d.targetX=site.x; d.targetZ=site.z; d.targetY=site.y;
        d.path=route.slice(1);
        break;
      }
    }
      if (!worker) { orders.push({ ...currentOrder, workerId: undefined, retryAt: now + 2 }); continue; }
    used.add(worker.id);
    const arrived = Math.hypot(worker.x-worker.targetX,worker.z-worker.targetZ)<0.2 &&
      Math.abs((worker.elevation ?? heightAt(worker.x,worker.z))-(worker.targetY ?? heightAt(worker.x,worker.z)))<0.7;
    if ((currentOrder.phase ?? 'collect') === 'collect') {
      const pickupProgress = (currentOrder.pickupProgress ?? 0) + (arrived ? dt : 0);
      if (pickupProgress >= 1) {
        const sites = workSites(order.piece,pieces,heightAt).sort((a,b) =>
          Math.hypot(a.x-worker!.x,a.z-worker!.z)-Math.hypot(b.x-worker!.x,b.z-worker!.z));
        let route: NavPoint[] | null = null, site: NavPoint | undefined;
        for (const s of sites) {
          route = findColonyRoute({x:worker.x,z:worker.z,y:worker.elevation},s,pieces,heightAt,
            (x,z) => Math.hypot(x,z)>72 || heightAt(x,z)<0.4);
          if (route) { site=s; break; }
        }
        if (route && site) {
          worker.targetX=site.x; worker.targetZ=site.z; worker.targetY=site.y; worker.path=route.slice(1);
          worker.carryingMaterials=true;
          orders.push({ ...currentOrder, workerId: worker.id, phase: 'build', pickupProgress: 1 });
          continue;
        }
      }
      orders.push({ ...currentOrder, workerId: worker.id, pickupProgress: Math.min(1,pickupProgress),
        retryAt: pickupProgress >= 1 ? now + 2 : undefined });
      continue;
    }
    const progress = currentOrder.progress + (arrived ? dt / 4 : 0);
    if (progress >= 1) {
      pieces.push(order.piece); completed.push(order.piece.kind);
      worker.buildOrderId=undefined; worker.path=undefined; worker.carryingMaterials=false;
    } else orders.push({ ...currentOrder, workerId: worker.id, progress });
  }
  return { ...state, hasBuiltModule: state.hasBuiltModule || completed.length > 0,
    constructionPieces: completed.length ? pieces : state.constructionPieces, disciples, buildOrders: orders,
    jianghuLog: completed.length ? [`Construção concluída: ${completed.join(', ')}.`, ...state.jianghuLog].slice(0,12) : state.jianghuLog };
}

function cancelInvalidOrders(state: SectState, id: string, cost: { wood: number; stone: number }): SectState {
  return { ...state, buildOrders: state.buildOrders?.filter(o => o.piece.id !== id),
    resources: { ...state.resources, wood: state.resources.wood+cost.wood, stone: state.resources.stone+cost.stone },
    jianghuLog: ['Ordem cancelada por falta de apoio. Materiais devolvidos.', ...state.jianghuLog].slice(0,12) };
}
