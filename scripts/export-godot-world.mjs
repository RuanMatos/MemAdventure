import { mkdir, writeFile, copyFile } from 'node:fs/promises';
import { createServer } from 'vite';

// Export the existing deterministic world so both engines share terrain and obstacles.
const server = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null }, appType: 'custom' });
try {
  const { createIslandWorld } = await server.ssrLoadModule('/src/world/IslandGenerator.ts');
  const world = createIslandWorld(2026, { showLegacyAltar: false });
  const geometry = world.group.children.find(child => child.geometry?.attributes?.color)?.geometry;
  if (!geometry) throw new Error('Terrain geometry not found');
  const position = geometry.attributes.position;
  const color = geometry.attributes.color;
  const round = n => Math.round(n * 10000) / 10000;
  const heights = Array.from({ length: position.count }, (_, i) => round(position.getY(i)));
  const colors = Array.from({ length: color.count }, (_, i) => [color.getX(i), color.getY(i), color.getZ(i)].map(round));
  const obstacles = [...new Map([...world.obstacles.cells.values()].flat().map(o => [o.id, o])).values()];
  await mkdir('godot/data', { recursive: true });
  await mkdir('godot/assets', { recursive: true });
  await writeFile('godot/data/island.json', JSON.stringify({ size: 160, segments: 160, heights, colors, obstacles }));
  await copyFile('public/models/wuxia_player.glb', 'godot/assets/wuxia_player.glb');
  console.log(`Exported ${heights.length} terrain vertices and ${obstacles.length} obstacles.`);
} finally {
  await server.close();
}
