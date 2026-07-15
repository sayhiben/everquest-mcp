import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { resolveEqGamePath, projectRoot } from './eql-config.mjs';

const eqGamePath = resolveEqGamePath();
const spellFile = resolve(eqGamePath, 'spells_us.txt');

if (!existsSync(spellFile)) {
  throw new Error(`spells_us.txt not found under ${eqGamePath}`);
}

if (!existsSync(resolve(projectRoot, 'dist', 'index.js'))) {
  throw new Error('Build output is missing. Run npm run build before npm run start:eql.');
}

process.env.EQ_GAME_PATH = eqGamePath;
await import('../dist/index.js');
