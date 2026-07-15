import { mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { spawnSync } from 'child_process';
import {
  LEGENDS_2026_07_PROFILE,
  LIVE_CURRENT_PROFILE,
  parseCustomProfile,
  resolveBundledProfile,
} from '../sources/localdata-profiles.js';
import {
  inspectLocalDataStructure,
  localCapabilityIssue,
  resetLocalDataContextForTests,
  resolveLocalDataContext,
} from '../sources/localdata-context.js';
import { getSnapshotCompatibilityIssue } from '../sources/localdata-snapshots.js';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

function makeInstall(name: string, options: {
  rows?: number;
  fieldCount: number;
  classStart: number;
  maximumLevel: number;
  effectColumn?: number;
  marker?: string;
}): string {
  const directory = mkdtempSync(join(tmpdir(), `${name}-`));
  const rows: string[] = [];
  for (let row = 0; row < (options.rows ?? 20); row++) {
    const fields = Array.from({ length: options.fieldCount }, () => 'x');
    fields[0] = String(row + 1);
    fields[1] = `Fabricated Spell ${row + 1}`;
    for (let index = 0; index < 16; index++) {
      fields[options.classStart + index] = (row + index) % 3 === 0
        ? '255'
        : String(row === 0 && index === 1 ? options.maximumLevel : Math.min(options.maximumLevel, 1 + row));
    }
    if (options.effectColumn !== undefined) {
      fields[options.effectColumn] = row === 0
        ? '1|85|2|50|0'
        : row === 1
          ? '1|999999|42|0|0'
          : '1|0|10|0|100';
    }
    rows.push(fields.join('^'));
  }
  writeFileSync(join(directory, 'spells_us.txt'), rows.join('\n'));
  if (options.marker) writeFileSync(join(directory, 'LaunchPad.ini'), options.marker);
  return directory;
}

function run(): void {
  assert(resolveBundledProfile('live')?.id === 'live-current', 'live alias should be stable');
  assert(resolveBundledProfile('legends')?.id === 'legends-2026-07', 'legends alias should be stable');
  assert(LIVE_CURRENT_PROFILE.rules.levelCap === 125, 'Live cap should remain 125');
  assert(LEGENDS_2026_07_PROFILE.rules.levelCap === 50, 'Legends cap should be 50');
  assert(Object.values(LEGENDS_2026_07_PROFILE.rules.races).includes('Kerran'), 'Legends should include Kerran');
  assert(!Object.values(LEGENDS_2026_07_PROFILE.rules.races).includes('Drakkin'), 'Legends should keep Drakkin inactive');

  const livePath = makeInstall('everquest-live', { fieldCount: 80, classStart: 36, maximumLevel: 125, effectColumn: 79 });
  const live = resolveLocalDataContext({ gamePath: livePath, requestedProfile: 'auto', profileFile: '' });
  assert(live.diagnostics.status === 'valid' && live.profile.id === 'live-current', 'auto-selection should recognize Live evidence');

  const legendsPath = makeInstall('EverQuest Legends', {
    fieldCount: 173,
    classStart: 36,
    maximumLevel: 50,
    effectColumn: 172,
    marker: 'Product=EverQuest Legends',
  });
  const legends = resolveLocalDataContext({ gamePath: legendsPath, requestedProfile: 'auto', profileFile: '' });
  assert(legends.diagnostics.status === 'valid' && legends.profile.id === 'legends-2026-07', 'auto-selection should recognize Legends');
  assert(legends.diagnostics.capabilities.overseer === false, 'Legends should not expose Overseer');
  assert(legends.profile.rules.externalEnrichment === false, 'Legends should disable Live web enrichment');
  const preJulyProfilePath = join(legendsPath, 'pre-july-profile.json');
  writeFileSync(preJulyProfilePath, JSON.stringify({
    schemaVersion: 1,
    id: 'legends-pre-july-shift',
    family: 'legends',
    displayName: 'Legends Pre-July Shift',
    extends: 'legends-2026-07',
    schema: { spellFields: { CLASS_LEVEL_START: 35, CLASS_LEVEL_END: 50 } },
  }));
  const preJuly = resolveLocalDataContext({ gamePath: legendsPath, profileFile: preJulyProfilePath });
  assert(preJuly.diagnostics.status === 'invalid', 'the pre-July 35-50 class window must fail against the corrected EQL fixture');
  const statusProcess = spawnSync(process.execPath, ['--input-type=module', '-e',
    "import { getLocalDataStatus } from './dist/sources/localdata.js'; console.log(await getLocalDataStatus());"], {
    cwd: process.cwd(),
    encoding: 'utf8',
    env: { ...process.env, EQ_GAME_PATH: legendsPath, EQ_GAME_PROFILE: 'legends', EQ_GAME_PROFILE_FILE: '' },
  });
  assert(statusProcess.status === 0, `Legends status smoke process should succeed: ${statusProcess.stderr}`);
  assert(statusProcess.stdout.includes('**Level Cap:** 50'), 'Legends status should report level cap 50');
  assert(statusProcess.stdout.includes('**Spell Class Columns:** 36-51') && statusProcess.stdout.includes('expected column 172'), 'Legends status should expose verified schema facts');
  assert(statusProcess.stdout.includes('Kerran'), 'Legends status should report Kerran');
  assert(statusProcess.stdout.includes('**Inactive Races:** Drakkin'), 'Legends status should report Drakkin as inactive');
  assert(!statusProcess.stdout.includes('Vah Shir') && !statusProcess.stdout.includes('**Level Cap:** 125'), 'Legends status should not leak Live race or cap rules');
  const validatorProcess = spawnSync(process.execPath, ['dist/cli/localdata-validate.js', '--game-dir', legendsPath, '--json'], {
    cwd: process.cwd(),
    encoding: 'utf8',
    env: { ...process.env, EQ_GAME_PROFILE: 'auto', EQ_GAME_PROFILE_FILE: '' },
  });
  assert(validatorProcess.status === 0, `validator should uniquely select the Legends fixture: ${validatorProcess.stderr}`);
  assert(validatorProcess.stdout.includes('legends-2026-07') && validatorProcess.stdout.includes('candidateClassWindows'), 'validator should report its selected profile and inferred offsets');
  const effectProcess = spawnSync(process.execPath, ['--input-type=module', '-e',
    "import { getLocalSpell } from './dist/sources/localdata.js'; console.log(JSON.stringify([(await getLocalSpell('1'))?.effects, (await getLocalSpell('2'))?.effects]));"], {
    cwd: process.cwd(),
    encoding: 'utf8',
    env: { ...process.env, EQ_GAME_PATH: legendsPath, EQ_GAME_PROFILE: 'legends', EQ_GAME_PROFILE_FILE: '' },
  });
  assert(effectProcess.stdout.includes('Fabricated Spell 2'), 'spell-reference SPAs should resolve against the parsed spell index');
  assert(effectProcess.stdout.includes('SPA 999999') && effectProcess.stdout.includes('42'), 'unknown SPA values should retain their numeric identity and value');
  const profileAwareOutputProcess = spawnSync(process.execPath, ['--input-type=module', '-e',
    "import { getClassManaEfficiencyByLevel } from './dist/sources/localdata.js'; import { handleToolCall } from './dist/tools.js'; console.log(await getClassManaEfficiencyByLevel('Cleric')); console.log(await handleToolCall('get_class_spells_by_expansion', { class_name: 'Cleric' }));"], {
    cwd: process.cwd(),
    encoding: 'utf8',
    env: { ...process.env, EQ_GAME_PATH: legendsPath, EQ_GAME_PROFILE: 'legends', EQ_GAME_PROFILE_FILE: '' },
  });
  assert(profileAwareOutputProcess.status === 0, 'profile-aware analysis smoke process should succeed');
  assert(!profileAwareOutputProcess.stdout.includes('51-60') && !profileAwareOutputProcess.stdout.includes('Level 125'), 'Legends analyses should stop at the level-50 cap');
  assert(profileAwareOutputProcess.stdout.includes('historicalExpansions') && !profileAwareOutputProcess.stdout.includes('Classic/Kunark'), 'Legends must reject Live expansion-era analysis');
  const savedGamePath = process.env.EQ_GAME_PATH;
  const savedProfile = process.env.EQ_GAME_PROFILE;
  process.env.EQ_GAME_PATH = legendsPath;
  process.env.EQ_GAME_PROFILE = 'legends';
  resetLocalDataContextForTests();
  assert(localCapabilityIssue('search_overseer_minions')?.includes('does not support') === true, 'missing capabilities should return a specific explanation');
  assert(localCapabilityIssue('get_class_spells_by_expansion')?.includes('historicalExpansions') === true, 'Legends should reject Live expansion-era assumptions');
  assert(localCapabilityIssue('search_spells') === undefined, 'combined searches should remain available under the profile enrichment policy');
  if (savedGamePath === undefined) delete process.env.EQ_GAME_PATH; else process.env.EQ_GAME_PATH = savedGamePath;
  if (savedProfile === undefined) delete process.env.EQ_GAME_PROFILE; else process.env.EQ_GAME_PROFILE = savedProfile;
  resetLocalDataContextForTests();

  const shiftedPath = makeInstall('unknown-shift', { fieldCount: 90, classStart: 37, maximumLevel: 50, effectColumn: 89 });
  const oldProfile = resolveLocalDataContext({ gamePath: shiftedPath, requestedProfile: 'live-current', profileFile: '' });
  assert(oldProfile.diagnostics.status === 'invalid', 'old profile must fail a shifted class window');
  const mismatchProcess = spawnSync(process.execPath, ['--input-type=module', '-e',
    "import { handleToolCall } from './dist/tools.js'; console.log(await handleToolCall('get_spell_data', { id: '1' }));"], {
    cwd: process.cwd(),
    encoding: 'utf8',
    env: { ...process.env, EQ_GAME_PATH: shiftedPath, EQ_GAME_PROFILE: 'live-current', EQ_GAME_PROFILE_FILE: '' },
  });
  assert(mismatchProcess.stdout.includes('did not validate'), 'version-sensitive tools must fail closed under a mismatched profile');
  const inspection = inspectLocalDataStructure(shiftedPath);
  assert(inspection.candidateClassWindows.some(window => window.start === 37 && window.end === 52), 'diagnostics should infer the shifted class window');

  const customProfilePath = join(shiftedPath, 'custom-profile.json');
  writeFileSync(customProfilePath, JSON.stringify({
    schemaVersion: 1,
    id: 'fixture-shifted',
    family: 'custom',
    displayName: 'Fixture Shifted',
    extends: 'live-current',
    schema: {
      spellFields: { CLASS_LEVEL_START: 37, CLASS_LEVEL_END: 52 },
      dbStringTypes: { RESIST_TYPE: 77 },
    },
    rules: { levelCap: 50 },
    validation: { minimumSpellFields: 53 },
  }));
  const custom = resolveLocalDataContext({ gamePath: shiftedPath, profileFile: customProfilePath, requestedProfile: 'legends' });
  assert(custom.diagnostics.status === 'valid', 'custom profile should validate the shifted fixture');
  assert(custom.profile.schema.dbStringTypes.RESIST_TYPE === 77, 'custom DB-string override should be inherited');
  assert(custom.profile.rules.levelCap === 50, 'custom rule override should be inherited');
  assert(custom.classIds.join(',') === LIVE_CURRENT_PROFILE.schema.classOrder.join(','), 'custom profiles should inherit explicit class-column order');

  const unknown = resolveLocalDataContext({ gamePath: shiftedPath, requestedProfile: 'auto', profileFile: '' });
  assert(unknown.diagnostics.status === 'invalid', 'unknown shifted layouts should fail closed');

  const ambiguousPath = makeInstall('ambiguous', { rows: 5, fieldCount: 80, classStart: 36, maximumLevel: 50 });
  const ambiguous = resolveLocalDataContext({ gamePath: ambiguousPath, requestedProfile: 'auto', profileFile: '' });
  assert(ambiguous.diagnostics.status === 'invalid', 'ambiguous auto-selection should fail closed');
  assert(ambiguous.diagnostics.checks.some(check => check.id === 'profile-auto-selection'), 'ambiguity should be explicit');

  let unknownFieldRejected = false;
  try {
    parseCustomProfile(JSON.stringify({ schemaVersion: 1, id: 'bad-profile', extends: 'live', surprise: true }));
  } catch {
    unknownFieldRejected = true;
  }
  assert(unknownFieldRejected, 'custom profiles should reject unknown fields');

  let duplicateClassOrderRejected = false;
  try {
    parseCustomProfile(JSON.stringify({
      schemaVersion: 1,
      id: 'duplicate-class-order',
      family: 'custom',
      displayName: 'Duplicate Class Order',
      extends: 'live',
      schema: { classOrder: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 15] },
    }));
  } catch {
    duplicateClassOrderRejected = true;
  }
  assert(duplicateClassOrderRejected, 'duplicate class IDs should be rejected');

  const semanticOverride = parseCustomProfile(JSON.stringify({
    schemaVersion: 1,
    id: 'semantic-override',
    family: 'custom',
    displayName: 'Semantic Override',
    extends: 'live',
    schema: {
      spaOverrides: {
        0: { semanticTags: [] },
        999: { name: 'Custom Hit Points', valueKind: 'flat', semanticTags: ['effect:hitPoints', 'role:heal'] },
      },
    },
  }));
  assert(semanticOverride.schema.spaOverrides[0].semanticTags?.length === 0, 'custom profiles should be able to remove inherited SPA semantics');
  assert(semanticOverride.schema.spaOverrides[999].semanticTags?.includes('effect:hitPoints') === true, 'custom profiles should move SPA semantics without rebuilding');

  assert(LEGENDS_2026_07_PROFILE.schema.spaOverrides[999999] === undefined, 'unknown SPA values should remain unmapped');
  assert(getSnapshotCompatibilityIssue({ version: 1 }, 'live-current', 'abc')?.includes('version-1') === true, 'legacy snapshots should be refused');
  assert(getSnapshotCompatibilityIssue({ version: 2, profileId: 'legends-2026-07', schemaSignature: 'abc' }, 'live-current', 'abc')?.includes('Cross-profile') === true, 'cross-profile snapshots should be refused');
  assert(getSnapshotCompatibilityIssue({ version: 2, profileId: 'live-current', schemaSignature: 'abc' }, 'live-current', 'abc') === undefined, 'matching snapshot identities should compare');
  console.log('Local-data profile tests passed!');
}

run();
