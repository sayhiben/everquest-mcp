import { createHash } from 'node:crypto';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { hasArgument, projectRoot, resolveEqGamePath } from './eql-config.mjs';

const argv = process.argv.slice(2);
const strict = hasArgument(argv, '--strict');
const eqGamePath = resolveEqGamePath(argv);
const spellPath = resolve(eqGamePath, 'spells_us.txt');
const goldenPath = resolve(projectRoot, 'validation', 'eql-golden-spells.json');

const expectedInputs = [
  'spells_us.txt',
  'spells_us_str.txt',
  'dbstr_us.txt',
  'eqstr_us.txt',
  'Resources/skillcaps.txt',
  'Resources/basedata.txt',
  'Resources/ACMitigation.txt',
  'Resources/SpellStackingGroups.txt',
  'Resources/ZoneNames.txt',
  'Resources/Achievements',
  'Resources/Faction',
  'Resources/OvrJobClient.txt',
  'Resources/bannercategories.txt',
  'Resources/campsitecategories.txt',
  'Resources/playercustomization.txt',
  'maps',
  'Help'
];

const classNames = [
  'WAR', 'CLR', 'PAL', 'RNG', 'SHD', 'DRU', 'MNK', 'BRD',
  'ROG', 'SHM', 'NEC', 'WIZ', 'MAG', 'ENC', 'BST', 'BER'
];

function parseEffects(fields) {
  const effectField = [...fields].reverse().find((field) => field.includes('|'));
  if (!effectField) return [];
  return effectField.split('$').flatMap((slot) => {
    const parts = slot.split('|');
    if (parts.length < 3) return [];
    return [{
      slot: Number(parts[0]),
      spa: Number(parts[1]),
      base: Number(parts[2])
    }];
  });
}

function spellRecord(fields) {
  const classes = {};
  classNames.forEach((name, index) => {
    const level = Number(fields[36 + index]);
    if (Number.isFinite(level) && level < 255) classes[name] = level;
  });

  return {
    id: Number(fields[0]),
    name: fields[1],
    fieldCount: fields.length,
    mana: Number(fields[14]),
    castTimeMs: Number(fields[8]),
    recoveryTimeMs: Number(fields[9]),
    recastTimeMs: Number(fields[10]),
    durationFormula: Number(fields[11]),
    durationValue: Number(fields[12]),
    beneficial: Number(fields[28]),
    resistType: Number(fields[29]),
    targetType: Number(fields[30]),
    classes,
    effects: parseEffects(fields)
  };
}

function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]));
  }
  return value;
}

function compareExpected(actual, expected, prefix = '') {
  const failures = [];
  for (const [key, value] of Object.entries(expected)) {
    const label = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object') {
      if (JSON.stringify(stable(actual[key])) !== JSON.stringify(stable(value))) {
        failures.push(`${label}: expected ${JSON.stringify(value)}, got ${JSON.stringify(actual[key])}`);
      }
    } else if (actual[key] !== value) {
      failures.push(`${label}: expected ${JSON.stringify(value)}, got ${JSON.stringify(actual[key])}`);
    }
  }
  return failures;
}

function numericKeysFromSource(source, constantName) {
  const match = source.match(new RegExp(`const ${constantName}:[\\s\\S]*?= \\{([\\s\\S]*?)\\n\\};`));
  if (!match) return new Set();
  return new Set([...match[1].matchAll(/(?:^|,)\s*(\d+)\s*:/gm)].map((entry) => Number(entry[1])));
}

if (!existsSync(spellPath)) throw new Error(`spells_us.txt not found under ${eqGamePath}`);

const golden = JSON.parse(readFileSync(goldenPath, 'utf8'));
const goldenIds = new Set(golden.spells.map((spell) => spell.expectedRaw.id));
const fieldCounts = new Map();
const targetCounts = new Map();
const observedSpaIds = new Set();
const records = new Map();
const ids = new Set();
let nonBlankLines = 0;
let malformedRecords = 0;
let duplicateIds = 0;
let recordsWithEffects = 0;

const lines = createInterface({ input: createReadStream(spellPath, { encoding: 'utf8' }), crlfDelay: Infinity });
for await (const line of lines) {
  if (!line.trim()) continue;
  nonBlankLines += 1;
  const fields = line.split('^');
  fieldCounts.set(fields.length, (fieldCounts.get(fields.length) || 0) + 1);

  const id = Number(fields[0]);
  if (!Number.isInteger(id) || !fields[1] || fields.length < 52) {
    malformedRecords += 1;
    continue;
  }
  if (ids.has(id)) duplicateIds += 1;
  ids.add(id);

  const targetType = Number(fields[30]);
  targetCounts.set(targetType, (targetCounts.get(targetType) || 0) + 1);
  const effects = parseEffects(fields);
  if (effects.length) recordsWithEffects += 1;
  effects.forEach((effect) => observedSpaIds.add(effect.spa));

  if (goldenIds.has(id)) records.set(id, spellRecord(fields));
}

const source = readFileSync(resolve(projectRoot, 'src', 'sources', 'localdata.ts'), 'utf8');
const mappedTargetIds = numericKeysFromSource(source, 'TARGET_TYPES');
const namedSpaIds = numericKeysFromSource(source, 'SPA_NAMES');
const unknownTargets = [...targetCounts.entries()]
  .filter(([id]) => !mappedTargetIds.has(id))
  .sort((a, b) => b[1] - a[1]);
const unknownTargetRecords = unknownTargets.reduce((sum, [, count]) => sum + count, 0);
const unnamedSpaIds = [...observedSpaIds].filter((id) => !namedSpaIds.has(id)).sort((a, b) => a - b);

process.env.EQ_GAME_PATH = eqGamePath;
const { handleToolCall } = await import('../dist/tools.js');
const goldenResults = [];
for (const expectation of golden.spells) {
  const raw = records.get(expectation.expectedRaw.id);
  const rawFailures = raw ? compareExpected(raw, expectation.expectedRaw) : ['record not found'];
  let output = '';
  let outputFailures = [];
  try {
    output = await handleToolCall('get_spell_data', { id: String(expectation.expectedRaw.id) });
    for (const text of expectation.outputContains || []) {
      if (!output.includes(text)) outputFailures.push(`missing output text: ${JSON.stringify(text)}`);
    }
    for (const text of expectation.outputExcludes || []) {
      if (output.includes(text)) outputFailures.push(`unexpected output text: ${JSON.stringify(text)}`);
    }
  } catch (error) {
    outputFailures = [`MCP call failed: ${error instanceof Error ? error.message : String(error)}`];
  }
  goldenResults.push({ name: expectation.name, rawFailures, outputFailures });
}

const shape = [...fieldCounts.entries()].sort((a, b) => a[0] - b[0]);
const structuralPass = malformedRecords === 0 && duplicateIds === 0 && shape.length === 1 && shape[0][0] >= 150;
const goldenFailures = goldenResults.flatMap((result) => [...result.rawFailures, ...result.outputFailures]);
const presentInputs = expectedInputs.filter((input) => existsSync(resolve(eqGamePath, input)));
const file = statSync(spellPath);
const sha256 = createHash('sha256').update(readFileSync(spellPath)).digest('hex').toUpperCase();

console.log('# EverQuest Legends Local Data Probe');
console.log(`\nGame path: ${eqGamePath}`);
console.log(`Inputs present: ${presentInputs.length}/${expectedInputs.length}`);
console.log(`spells_us.txt: ${file.size.toLocaleString()} bytes, ${file.mtime.toISOString()}`);
console.log(`SHA-256: ${sha256}`);
console.log('\n## Structural compatibility');
console.log(`- ${structuralPass ? 'PASS' : 'FAIL'}: ${nonBlankLines.toLocaleString()} records; field shapes ${shape.map(([count, linesAtCount]) => `${count} (${linesAtCount.toLocaleString()})`).join(', ')}`);
console.log(`- Valid IDs/names: ${(nonBlankLines - malformedRecords).toLocaleString()}; malformed: ${malformedRecords}; duplicate IDs: ${duplicateIds}`);
console.log(`- Records with compact effect data: ${recordsWithEffects.toLocaleString()}`);
console.log('\n## Parser coverage warnings');
console.log(`- Target types observed: ${targetCounts.size}; mapped by server: ${[...targetCounts.keys()].filter((id) => mappedTargetIds.has(id)).length}`);
console.log(`- Records using an unmapped target type: ${unknownTargetRecords.toLocaleString()}${unknownTargets.length ? ` (top: ${unknownTargets.slice(0, 8).map(([id, count]) => `${id}=${count}`).join(', ')})` : ''}`);
console.log(`- SPA IDs observed: ${observedSpaIds.size}; IDs without a server label: ${unnamedSpaIds.length}${unnamedSpaIds.length ? ` (${unnamedSpaIds.slice(0, 20).join(', ')})` : ''}`);
console.log('- A present SPA label is not proof that its meaning is correct; golden checks are required.');
console.log('\n## Golden spell checks');
for (const result of goldenResults) {
  const failures = [...result.rawFailures, ...result.outputFailures];
  console.log(`- ${failures.length ? 'FAIL' : 'PASS'}: ${result.name}`);
  failures.forEach((failure) => console.log(`  - ${failure}`));
}
console.log('\n## Assessment');
if (structuralPass && goldenFailures.length === 0) {
  console.log('Basic local spell extraction is structurally compatible and the current golden set passes. Broader semantic compatibility remains unverified.');
} else if (structuralPass) {
  console.log('The file is structurally compatible, but current semantic output fails one or more locally grounded checks.');
} else {
  console.log('The current spell-file shape is not compatible with the assumptions checked by this probe.');
}

if (strict && (!structuralPass || goldenFailures.length > 0)) process.exitCode = 1;
