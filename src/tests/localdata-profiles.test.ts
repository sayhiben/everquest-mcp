import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { spawnSync } from 'child_process';
import {
  BUNDLED_PROFILES,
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
  playableCap?: number;
  effectColumn?: number;
  marker?: string;
  requiredDbTypes?: number[];
  transformRow?: (fields: string[], row: number) => void;
}): string {
  const directory = mkdtempSync(join(tmpdir(), `${name}-`));
  const rows: string[] = [];
  for (let row = 0; row < (options.rows ?? 20); row++) {
    const fields = Array.from({ length: options.fieldCount }, () => 'x');
    fields[0] = String(row + 1);
    fields[1] = `Fabricated Spell ${row + 1}`;
    for (let index = 0; index < 16; index++) {
      fields[options.classStart + index] = (row + index) % 2 === 0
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
    options.transformRow?.(fields, row);
    rows.push(fields.join('^'));
  }
  writeFileSync(join(directory, 'spells_us.txt'), rows.join('\n'));
  const dbTypes = options.requiredDbTypes ?? [5, 6, 11];
  writeFileSync(join(directory, 'dbstr_us.txt'), dbTypes.map(type => `1^${type}^Fabricated type ${type}^`).join('\n'));
  writeFileSync(join(directory, 'eqstr_us.txt'), '1 Fabricated client string');
  if (options.marker) writeFileSync(join(directory, 'LaunchPad.ini'), options.marker);
  if (options.playableCap !== undefined) {
    const achievementDirectory = join(directory, 'Resources', 'Achievements');
    mkdirSync(achievementDirectory, { recursive: true });
    const caps = Array.from({ length: options.playableCap }, (_, index) =>
      `1^1^Meet or Exceed the Level Cap (${index + 1})^Fabricated local evidence`
    );
    writeFileSync(join(achievementDirectory, 'AchievementComponentsClient.txt'), caps.join('\n'));
  }
  return directory;
}

function run(): void {
  assert(resolveBundledProfile('live')?.id === 'live-current', 'live alias should be stable');
  assert(resolveBundledProfile('legends')?.id === 'legends-2026-07', 'legends alias should be stable');
  assert(LIVE_CURRENT_PROFILE.rules.levelCap === 130, 'Shattering of Ro Live cap should be 130');
  assert(LEGENDS_2026_07_PROFILE.rules.levelCap === 50, 'Legends cap should be 50');
  assert(Object.values(LEGENDS_2026_07_PROFILE.rules.races).includes('Kerran'), 'Legends should include Kerran');
  assert(!Object.values(LEGENDS_2026_07_PROFILE.rules.races).includes('Drakkin'), 'Legends should keep Drakkin inactive');

  const livePath = makeInstall('everquest-live', { fieldCount: 166, classStart: 36, maximumLevel: 130, effectColumn: 165 });
  const live = resolveLocalDataContext({ gamePath: livePath, requestedProfile: 'auto', profileFile: '' });
  assert(live.diagnostics.status === 'valid' && live.profile.id === 'live-current', 'auto-selection should recognize Live evidence');

  const legendsPath = makeInstall('EverQuest Legends', {
    rows: 60,
    fieldCount: 173,
    classStart: 36,
    maximumLevel: 130,
    playableCap: 50,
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
  const savedProfileFile = process.env.EQ_GAME_PROFILE_FILE;
  process.env.EQ_GAME_PATH = legendsPath;
  process.env.EQ_GAME_PROFILE = 'legends';
  resetLocalDataContextForTests();
  assert(localCapabilityIssue('search_overseer_agents')?.includes('does not support') === true, 'missing capabilities should return a specific explanation');
  assert(localCapabilityIssue('get_class_spells_by_expansion')?.includes('historicalExpansions') === true, 'Legends should reject Live expansion-era assumptions');
  assert(localCapabilityIssue('search_spells') === undefined, 'combined searches should remain available under the profile enrichment policy');
  if (savedGamePath === undefined) delete process.env.EQ_GAME_PATH; else process.env.EQ_GAME_PATH = savedGamePath;
  if (savedProfile === undefined) delete process.env.EQ_GAME_PROFILE; else process.env.EQ_GAME_PROFILE = savedProfile;
  if (savedProfileFile === undefined) delete process.env.EQ_GAME_PROFILE_FILE; else process.env.EQ_GAME_PROFILE_FILE = savedProfileFile;
  resetLocalDataContextForTests();

  const shiftedPath = makeInstall('unknown-shift', {
    fieldCount: 173,
    classStart: 37,
    maximumLevel: 50,
    effectColumn: 172,
    transformRow: fields => { fields[29] = '1'; },
  });
  appendFileSync(join(shiftedPath, 'dbstr_us.txt'), '\n1^77^Fabricated Custom Resist^');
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
      effectLocator: { mode: 'last-pipe-field', expectedColumn: 172 },
      dbStringTypes: { RESIST_TYPE: 77 },
    },
    rules: { levelCap: 50 },
    validation: { minimumSpellFields: 173 },
  }));
  const custom = resolveLocalDataContext({ gamePath: shiftedPath, profileFile: customProfilePath, requestedProfile: 'legends' });
  assert(custom.diagnostics.status === 'valid', 'custom profile should validate the shifted fixture');
  assert(custom.profile.schema.dbStringTypes.RESIST_TYPE === 77, 'custom DB-string override should be inherited');
  assert(custom.profile.rules.levelCap === 50, 'custom rule override should be inherited');
  assert(custom.classIds.join(',') === LIVE_CURRENT_PROFILE.schema.classOrder.join(','), 'custom profiles should inherit explicit class-column order');
  const customDbProcess = spawnSync(process.execPath, ['--input-type=module', '-e',
    "import { getLocalSpell } from './dist/sources/localdata.js'; console.log((await getLocalSpell('1'))?.resist);"], {
    cwd: process.cwd(),
    encoding: 'utf8',
    env: { ...process.env, EQ_GAME_PATH: shiftedPath, EQ_GAME_PROFILE: 'auto', EQ_GAME_PROFILE_FILE: customProfilePath },
  });
  assert(customDbProcess.status === 0 && customDbProcess.stdout.includes('Fabricated Custom Resist'), 'custom DB-string type overrides should affect parsing without a rebuild');

  const unknown = resolveLocalDataContext({ gamePath: shiftedPath, requestedProfile: 'auto', profileFile: '' });
  assert(unknown.diagnostics.status === 'invalid', 'unknown shifted layouts should fail closed');

  const unidentifiablePath = makeInstall('unidentifiable', { rows: 5, fieldCount: 166, classStart: 36, maximumLevel: 50 });
  const unidentifiable = resolveLocalDataContext({ gamePath: unidentifiablePath, requestedProfile: 'auto', profileFile: '' });
  assert(unidentifiable.diagnostics.status === 'invalid', 'an installation with no usable effect structure should fail closed');
  assert(unidentifiable.diagnostics.checks.some(check => check.id === 'profile-auto-selection'), 'unknown auto-selection should be explicit');

  const mutableRegistry = BUNDLED_PROFILES as Record<string, typeof LIVE_CURRENT_PROFILE>;
  mutableRegistry['live-ambiguous-fixture'] = {
    ...LIVE_CURRENT_PROFILE,
    id: 'live-ambiguous-fixture',
    displayName: 'Live Ambiguous Test Fixture',
  };
  try {
    const ambiguous = resolveLocalDataContext({ gamePath: livePath, requestedProfile: 'auto', profileFile: '' });
    assert(ambiguous.diagnostics.status === 'invalid', 'multiple compatible bundled profiles must fail closed');
    assert(ambiguous.diagnostics.checks.some(check => check.id === 'profile-auto-selection' && check.detail.includes('ambiguous')), 'ambiguous auto-selection should be explicit');
  } finally {
    delete mutableRegistry['live-ambiguous-fixture'];
  }

  const lateShiftPath = makeInstall('late-shift', {
    rows: 1500,
    fieldCount: 166,
    classStart: 36,
    maximumLevel: 130,
    effectColumn: 165,
  });
  const lateShiftRows = readFileSync(join(lateShiftPath, 'spells_us.txt'), 'utf8').split('\n');
  for (let row = 1200; row < lateShiftRows.length; row++) {
    const fields = lateShiftRows[row].split('^');
    fields[36] = 'shifted';
    lateShiftRows[row] = fields.join('^');
  }
  writeFileSync(join(lateShiftPath, 'spells_us.txt'), lateShiftRows.join('\n'));
  const lateInspection = inspectLocalDataStructure(lateShiftPath);
  assert(lateInspection.sampledRows === 1500, 'structural inspection must scan the complete spell file');
  const lateShift = resolveLocalDataContext({ gamePath: lateShiftPath, requestedProfile: 'live', profileFile: '' });
  assert(lateShift.diagnostics.status === 'invalid', 'a schema shift after the first 1,000 rows must be detected');

  const sparseEffectsPath = makeInstall('sparse-effects', {
    rows: 100,
    fieldCount: 166,
    classStart: 36,
    maximumLevel: 130,
    effectColumn: 165,
    transformRow: (fields, row) => { if (row > 0) fields[165] = 'x'; },
  });
  const sparseEffects = resolveLocalDataContext({ gamePath: sparseEffectsPath, requestedProfile: 'live', profileFile: '' });
  assert(sparseEffects.diagnostics.status === 'invalid', 'one effect-bearing row must not validate an otherwise incompatible file');
  assert(sparseEffects.diagnostics.checks.some(check => check.id === 'spell-effect-encoding' && !check.passed), 'effect coverage failure should be explicit');

  const missingDbTypePath = makeInstall('missing-db-type', {
    fieldCount: 166,
    classStart: 36,
    maximumLevel: 130,
    effectColumn: 165,
    requiredDbTypes: [5, 6],
  });
  const missingDbType = resolveLocalDataContext({ gamePath: missingDbTypePath, requestedProfile: 'live', profileFile: '' });
  assert(missingDbType.diagnostics.status === 'invalid', 'missing required DB-string types must invalidate the schema');
  assert(missingDbType.diagnostics.capabilities.strings === false, 'missing required DB strings must disable string-backed tools');

  process.env.EQ_GAME_PATH = missingDbTypePath;
  process.env.EQ_GAME_PROFILE = 'live';
  delete process.env.EQ_GAME_PROFILE_FILE;
  resetLocalDataContextForTests();
  assert(localCapabilityIssue('search_game_strings') === undefined, 'self-describing eqstr data should remain usable when the spell profile is invalid');
  assert(localCapabilityIssue('get_spell_data')?.includes('did not validate') === true, 'version-sensitive spell tools must remain disabled when required DB types are missing');
  if (savedGamePath === undefined) delete process.env.EQ_GAME_PATH; else process.env.EQ_GAME_PATH = savedGamePath;
  if (savedProfile === undefined) delete process.env.EQ_GAME_PROFILE; else process.env.EQ_GAME_PROFILE = savedProfile;
  if (savedProfileFile === undefined) delete process.env.EQ_GAME_PROFILE_FILE; else process.env.EQ_GAME_PROFILE_FILE = savedProfileFile;
  resetLocalDataContextForTests();

  const stableSignatureBefore = resolveLocalDataContext({ gamePath: livePath, requestedProfile: 'live', profileFile: '' }).diagnostics.schemaSignature;
  appendFileSync(join(livePath, 'dbstr_us.txt'), '\n999^999^Unrelated patch content^');
  const stableSignatureAfter = resolveLocalDataContext({ gamePath: livePath, requestedProfile: 'live', profileFile: '' }).diagnostics.schemaSignature;
  assert(stableSignatureBefore === stableSignatureAfter, 'compatible content patches must not change the schema signature');

  const reorderedPath = makeInstall('reordered-classes', {
    fieldCount: 166,
    classStart: 36,
    maximumLevel: 130,
    effectColumn: 165,
    transformRow: (fields, row) => {
      if (row !== 0) return;
      fields[1] = 'Cleric Only Custom Proc';
      for (let index = 36; index <= 51; index++) fields[index] = '255';
      fields[36] = '5';
      fields[165] = '1|999|2|0|0';
    },
  });
  const reorderedProfilePath = join(reorderedPath, 'reordered-profile.json');
  writeFileSync(reorderedProfilePath, JSON.stringify({
    schemaVersion: 1,
    id: 'reordered-classes-profile',
    family: 'custom',
    displayName: 'Reordered Classes Profile',
    extends: 'live-current',
    schema: {
      classOrder: [2, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
      spaOverrides: {
        999: { name: 'Custom Proc Effect', valueKind: 'spellReference', semanticTags: [] },
      },
      analysisSpaGroups: {
        getSpellProcEffectAnalysis: { 'Custom Proc': [999] },
      },
    },
  }));
  const reordered = resolveLocalDataContext({ gamePath: reorderedPath, profileFile: reorderedProfilePath });
  assert(reordered.diagnostics.status === 'valid', 'a valid custom class order and SPA mapping should resolve');
  const reorderedProcess = spawnSync(process.execPath, ['--input-type=module', '-e',
    "import { getExclusiveSpells, getSpellProcEffectAnalysis, getZoneMapPOIs } from './dist/sources/localdata.js'; console.log(await getExclusiveSpells('Cleric')); console.log(await getSpellProcEffectAnalysis('Cleric')); console.log(await getZoneMapPOIs('fabricatedzone'));"], {
    cwd: process.cwd(),
    encoding: 'utf8',
    env: { ...process.env, EQ_GAME_PATH: reorderedPath, EQ_GAME_PROFILE: 'auto', EQ_GAME_PROFILE_FILE: reorderedProfilePath },
  });
  assert(reorderedProcess.status === 0, `custom profile smoke process should succeed: ${reorderedProcess.stderr}`);
  assert(reorderedProcess.stdout.includes('Cleric Only Custom Proc'), 'class tools must honor the profile class-column order');
  assert(reorderedProcess.stdout.includes('Custom Proc'), 'derived SPA analyses must honor profile-owned mappings');

  const rootMapDirectory = join(reorderedPath, 'Brewall Maps');
  mkdirSync(rootMapDirectory, { recursive: true });
  writeFileSync(join(rootMapDirectory, 'fabricatedzone.txt'), 'P 1, 2, 3, 255, 255, 255, 2, Fabricated Landmark');
  const mapContext = resolveLocalDataContext({ gamePath: reorderedPath, profileFile: reorderedProfilePath });
  assert(mapContext.diagnostics.capabilities.maps === true, 'root Brewall Maps directories should enable map capability');
  const mapProcess = spawnSync(process.execPath, ['--input-type=module', '-e',
    "import { getZoneMapPOIs } from './dist/sources/localdata.js'; console.log(await getZoneMapPOIs('fabricatedzone'));"], {
    cwd: process.cwd(),
    encoding: 'utf8',
    env: { ...process.env, EQ_GAME_PATH: reorderedPath, EQ_GAME_PROFILE: 'auto', EQ_GAME_PROFILE_FILE: reorderedProfilePath },
  });
  assert(mapProcess.status === 0 && mapProcess.stdout.includes('Fabricated Landmark'), 'map loading must use the same profile directories as capability validation');

  process.env.EQ_GAME_PATH = reorderedPath;
  process.env.EQ_GAME_PROFILE_FILE = reorderedProfilePath;
  process.env.EQ_GAME_PROFILE = 'auto';
  resetLocalDataContextForTests();
  assert(localCapabilityIssue('search_aa')?.includes('alternateAdvancement') === true, 'AA tools must use exact capability mapping');
  assert(localCapabilityIssue('get_player_customization_overview')?.includes('playerCustomization') === true, 'customization tools must use exact capability mapping');
  if (savedGamePath === undefined) delete process.env.EQ_GAME_PATH; else process.env.EQ_GAME_PATH = savedGamePath;
  if (savedProfile === undefined) delete process.env.EQ_GAME_PROFILE; else process.env.EQ_GAME_PROFILE = savedProfile;
  if (savedProfileFile === undefined) delete process.env.EQ_GAME_PROFILE_FILE; else process.env.EQ_GAME_PROFILE_FILE = savedProfileFile;
  resetLocalDataContextForTests();

  let unknownFieldRejected = false;
  try {
    parseCustomProfile(JSON.stringify({ schemaVersion: 1, id: 'bad-profile', extends: 'live', surprise: true }));
  } catch {
    unknownFieldRejected = true;
  }
  assert(unknownFieldRejected, 'custom profiles should reject unknown fields');

  let stringBooleanRejected = false;
  try {
    parseCustomProfile(JSON.stringify({
      schemaVersion: 1,
      id: 'string-boolean-profile',
      family: 'custom',
      displayName: 'String Boolean Profile',
      extends: 'live',
      rules: { externalEnrichment: 'false' },
    }));
  } catch {
    stringBooleanRejected = true;
  }
  assert(stringBooleanRejected, 'string-valued booleans must be rejected instead of enabling Live enrichment');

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
