export interface WorldObstacle {
  id: number;
  x: number;
  z: number;
  y: number;
  radius: number;
  height: number;
  kind: 'tree' | 'rock' | 'crystal';
}
export type TreeResource = WorldObstacle & { kind: 'tree' };

// Static spatial index. Harvested trees are ignored by collision queries.
export class WorldObstacles {
  private readonly cells = new Map<string, WorldObstacle[]>();
  private removed = new Set<number>();
  readonly trees: TreeResource[] = [];
  private readonly size = 5;
  add(item: WorldObstacle) {
    if (item.kind === 'tree') this.trees.push(item as TreeResource);
    const r = item.radius + 1;
    for (let x = Math.floor((item.x-r)/this.size); x <= Math.floor((item.x+r)/this.size); x++)
      for (let z = Math.floor((item.z-r)/this.size); z <= Math.floor((item.z+r)/this.size); z++) {
        const key = x + ',' + z;
        this.cells.set(key, [...(this.cells.get(key) ?? []), item]);
      }
  }
  setHarvested(ids: readonly number[]) { this.removed = new Set(ids); }
  blocked(x: number, z: number, feet: number, radius = .3) {
    const items = this.cells.get(Math.floor(x/this.size) + ',' + Math.floor(z/this.size)) ?? [];
    return items.some(o => !this.removed.has(o.id) && feet < o.y + o.height &&
      feet + 1.65 > o.y && Math.hypot(x-o.x, z-o.z) < o.radius + radius);
  }
  nearestTree(x: number, z: number, removed: ReadonlySet<number>, range: number) {
    let best: TreeResource | undefined;
    let distance = range;
    for (const tree of this.trees) {
      const d = Math.hypot(tree.x-x, tree.z-z);
      if (!removed.has(tree.id) && d < distance) { best = tree; distance = d; }
    }
    return best;
  }
}
