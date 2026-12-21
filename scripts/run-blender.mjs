import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const rootDir = resolve(import.meta.dirname, '..');

function findBlenderExecutable() {
  const pathCheck = spawnSync(
    process.platform === 'win32' ? 'where' : 'which',
    ['blender'],
    { encoding: 'utf8' }
  );
  if (pathCheck.status === 0 && pathCheck.stdout.trim()) {
    return pathCheck.stdout.trim().split(/\r?\n/)[0];
  }

  if (process.platform === 'win32') {
    const baseDir = 'C:\\Program Files\\Blender Foundation';
    if (existsSync(baseDir)) {
      const dirs = readdirSync(baseDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && d.name.toLowerCase().startsWith('blender'))
        .map((d) => d.name)
        .sort((a, b) => b.localeCompare(a, undefined, { numeric: true, sensitivity: 'base' }));

      for (const dir of dirs) {
        const candidate = join(baseDir, dir, 'blender.exe');
        if (existsSync(candidate)) {
          return candidate;
        }
      }
    }
  }

  return null;
}

const mode = process.argv[2] ?? 'generate';
const scriptMap = {
  generate: join(rootDir, 'scripts', 'generate_creature_parts.py'),
  export: join(rootDir, 'scripts', 'export_creature_parts.py'),
  player: join(rootDir, 'scripts', 'blender_wuxia_character.py')
};

const scriptPath = scriptMap[mode];
if (!scriptPath || !existsSync(scriptPath)) {
  console.error(`Unknown mode "${mode}" or missing script: ${scriptPath ?? '(none)'}`);
  console.error('Usage: node scripts/run-blender.mjs <generate|export|player>');
  process.exit(1);
}

const blenderExe = findBlenderExecutable();
if (!blenderExe) {
  console.error('Blender executable not found on PATH or in C:\\Program Files\\Blender Foundation\\.');
  process.exit(1);
}

const args = ['--background'];
const blendFile = join(rootDir, 'blend', 'creature_parts.blend');
if (mode === 'export' && existsSync(blendFile)) {
  args.push(blendFile);
}
args.push('--python', scriptPath);

console.log(`Running: "${blenderExe}" ${args.join(' ')}`);
const result = spawnSync(blenderExe, args, { stdio: 'inherit', cwd: rootDir });
process.exit(result.status ?? 1);
