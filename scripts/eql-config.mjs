import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function argumentValue(argv, name) {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] : undefined;
}

export function resolveEqGamePath(argv = process.argv.slice(2)) {
  const fromArgument = argumentValue(argv, '--eq-path');
  if (fromArgument) return resolve(fromArgument);

  if (process.env.EQ_GAME_PATH) return resolve(process.env.EQ_GAME_PATH);

  const configPath = resolve(projectRoot, '.eql-local.json');
  if (existsSync(configPath)) {
    const config = JSON.parse(readFileSync(configPath, 'utf8'));
    if (typeof config.eqGamePath === 'string' && config.eqGamePath.trim()) {
      return resolve(config.eqGamePath);
    }
  }

  throw new Error(
    'EverQuest Legends path not configured. Set EQ_GAME_PATH, pass --eq-path, ' +
    'or copy .eql-local.example.json to .eql-local.json.'
  );
}

export function hasArgument(argv, name) {
  return argv.includes(name);
}
