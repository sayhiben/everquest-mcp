import {
  closeSync,
  existsSync,
  openSync,
  readFileSync,
  readSync,
  statSync,
} from 'fs';
import { createHash } from 'crypto';
import { basename, isAbsolute, join, resolve } from 'path';
import {
  BUNDLED_PROFILES,
  LEGENDS_2026_07_PROFILE,
  LIVE_CURRENT_PROFILE,
  LocalDataProfile,
  parseCustomProfile,
  resolveBundledProfile,
  validateResolvedProfile,
} from './localdata-profiles.js';

export type ProfileSelectionStatus = 'valid' | 'invalid' | 'unavailable';
export type ProfileSelectionSource = 'auto' | 'explicit' | 'custom-file' | 'default-no-data';

export interface ProfileValidationCheck {
  id: string;
  passed: boolean;
  severity: 'error' | 'warning' | 'info';
  detail: string;
}

export interface LocalDataDiagnostics {
  status: ProfileSelectionStatus;
  source: ProfileSelectionSource;
  profileFile?: string;
  requestedProfile: string;
  profileId: string;
  family: string;
  displayName: string;
  gamePath: string;
  schemaSignature: string;
  autoEvidence: string[];
  checks: ProfileValidationCheck[];
  capabilities: Record<string, boolean>;
  fileHashes?: Record<string, string>;
}

export interface LocalDataContext {
  gamePath: string;
  profile: LocalDataProfile;
  diagnostics: LocalDataDiagnostics;
  classIds: number[];
  unusableSpellLevels: ReadonlySet<number>;
  catalogs: {
    classes: Map<number, string>;
    races: Map<number, string>;
    capabilities: Map<string, boolean>;
  };
  caches: Map<string, unknown>;
}

export interface LocalDataStructuralInspection {
  sampledRows: number;
  fieldCountDistribution: Record<number, number>;
  candidateClassWindows: Array<{ start: number; end: number; numericRatio: number }>;
  effectColumns: Record<number, number>;
  dominantEffectColumn?: number;
  maximumObservedClassLevel?: number;
}

export interface ResolveLocalDataContextOptions {
  gamePath?: string;
  requestedProfile?: string;
  profileFile?: string;
  includeHashes?: boolean;
}

function readPrefix(path: string, maxBytes = 4 * 1024 * 1024): string {
  const size = Math.min(statSync(path).size, maxBytes);
  const buffer = Buffer.alloc(size);
  const fd = openSync(path, 'r');
  try {
    const read = readSync(fd, buffer, 0, size, 0);
    return buffer.subarray(0, read).toString('latin1');
  } finally {
    closeSync(fd);
  }
}

function detectLegends(gamePath: string): { detected: boolean; evidence: string[] } {
  const evidence: string[] = [];
  if (/everquest[ _-]*legends/i.test(basename(resolve(gamePath)))) {
    evidence.push('installation directory name contains "EverQuest Legends"');
  }

  const markerFiles = [
    'LaunchPad.ini',
    '.DownloadInfo.txt',
    'eqhost.txt',
    join('Resources', 'Achievements', 'AchievementsClient.txt'),
    'eqstr_us.txt',
  ];
  for (const relativePath of markerFiles) {
    const fullPath = join(gamePath, relativePath);
    if (!existsSync(fullPath)) continue;
    try {
      const data = readPrefix(fullPath, relativePath === 'eqstr_us.txt' ? 2 * 1024 * 1024 : 512 * 1024);
      if (/EverQuest\s+Legends/i.test(data)) {
        evidence.push(`${relativePath} contains an EverQuest Legends product marker`);
      }
    } catch {
      // A marker is optional evidence. File validation reports required failures.
    }
  }
  return { detected: evidence.length > 0, evidence };
}

function sampleSpellRows(path: string): string[][] {
  const data = readPrefix(path, 8 * 1024 * 1024);
  return data
    .split(/\r?\n/)
    .filter(line => line.trim().length > 0)
    .slice(0, 1000)
    .map(line => line.split('^'));
}

export function inspectLocalDataStructure(gamePath: string): LocalDataStructuralInspection {
  const spellPath = join(gamePath, 'spells_us.txt');
  if (!existsSync(spellPath)) {
    return { sampledRows: 0, fieldCountDistribution: {}, candidateClassWindows: [], effectColumns: {} };
  }
  const rows = sampleSpellRows(spellPath);
  const fieldCountDistribution: Record<number, number> = {};
  const effectColumns: Record<number, number> = {};
  for (const fields of rows) {
    fieldCountDistribution[fields.length] = (fieldCountDistribution[fields.length] ?? 0) + 1;
    for (let index = fields.length - 1; index >= 0; index--) {
      if (!fields[index].includes('|')) continue;
      if (fields[index].split('$').some(slot => /^\d+\|-?\d+\|-?\d+/.test(slot))) {
        effectColumns[index] = (effectColumns[index] ?? 0) + 1;
      }
      break;
    }
  }

  const classCount = Object.keys(LIVE_CURRENT_PROFILE.rules.classes).length;
  const maximumWidth = Math.min(...rows.map(fields => fields.length), 96);
  const candidateClassWindows: LocalDataStructuralInspection['candidateClassWindows'] = [];
  for (let start = 0; start + classCount <= maximumWidth; start++) {
    const numericRows = rows.filter(fields => fields.slice(start, start + classCount).every(value => /^-?\d+$/.test(value ?? '')));
    const numericRatio = rows.length > 0 ? numericRows.length / rows.length : 0;
    if (numericRatio < 0.9) continue;
    const values = numericRows.flatMap(fields => fields.slice(start, start + classCount).map(Number));
    const hasUsable = values.some(value => value >= 1 && value < 254);
    const hasUnusable = values.some(value => value === 0 || value === 254 || value === 255);
    if (hasUsable && hasUnusable) candidateClassWindows.push({ start, end: start + classCount - 1, numericRatio });
  }
  const configuredStart = LIVE_CURRENT_PROFILE.schema.spellFields.CLASS_LEVEL_START;
  const configuredEnd = LIVE_CURRENT_PROFILE.schema.spellFields.CLASS_LEVEL_END;
  const maximumObservedClassLevel = Math.max(0, ...rows.flatMap(fields =>
    fields.slice(configuredStart, configuredEnd + 1)
      .map(Number)
      .filter(value => value >= 1 && value < 254)
  ));
  const dominantEffectColumn = Object.entries(effectColumns)
    .map(([column, count]) => [Number(column), count] as const)
    .sort((a, b) => b[1] - a[1])[0]?.[0];
  return {
    sampledRows: rows.length,
    fieldCountDistribution,
    candidateClassWindows,
    effectColumns,
    dominantEffectColumn,
    maximumObservedClassLevel: maximumObservedClassLevel || undefined,
  };
}

function validateGameInstall(profile: LocalDataProfile, gamePath: string): {
  checks: ProfileValidationCheck[];
  capabilities: Record<string, boolean>;
  schemaSignature: string;
} {
  const checks: ProfileValidationCheck[] = [];
  const capabilities: Record<string, boolean> = { ...profile.rules.capabilities };
  const signature: Record<string, unknown> = {
    profileSchema: profile.schemaVersion,
    profileMappingHash: createHash('sha256').update(JSON.stringify({
      schema: profile.schema,
      levelCap: profile.rules.levelCap,
      classes: profile.rules.classes,
      races: profile.rules.races,
    })).digest('hex').slice(0, 16),
    classWindow: [profile.schema.spellFields.CLASS_LEVEL_START, profile.schema.spellFields.CLASS_LEVEL_END],
    filePresence: {},
  };

  for (const relativePath of profile.validation.requiredFiles) {
    const present = existsSync(join(gamePath, relativePath));
    (signature.filePresence as Record<string, boolean>)[relativePath] = present;
    checks.push({
      id: `required-file:${relativePath}`,
      passed: present,
      severity: 'error',
      detail: present ? `${relativePath} is present` : `${relativePath} is missing`,
    });
  }

  for (const [capability, files] of Object.entries(profile.validation.optionalFiles)) {
    const present = files.every(relativePath => existsSync(join(gamePath, relativePath)));
    capabilities[capability] = capabilities[capability] !== false && present;
    for (const relativePath of files) {
      (signature.filePresence as Record<string, boolean>)[relativePath] = existsSync(join(gamePath, relativePath));
    }
    checks.push({
      id: `capability:${capability}`,
      passed: present,
      severity: 'warning',
      detail: present
        ? `${capability} source files are present`
        : `${capability} is unavailable because one or more optional files are missing`,
    });
  }
  capabilities.maps = capabilities.maps !== false && (
    existsSync(join(gamePath, 'maps')) ||
    existsSync(join(gamePath, 'Maps')) ||
    existsSync(join(gamePath, 'Brewall Maps'))
  );
  checks.push({
    id: 'capability:maps',
    passed: capabilities.maps,
    severity: 'warning',
    detail: capabilities.maps ? 'A supported map directory is present' : 'maps is unavailable because no supported map directory is present',
  });

  const spellPath = join(gamePath, 'spells_us.txt');
  if (existsSync(spellPath)) {
    try {
      const rows = sampleSpellRows(spellPath);
      const qualifyingRows = rows.filter(fields => fields.length >= profile.validation.minimumSpellFields);
      const counts = new Map<number, number>();
      for (const fields of rows) counts.set(fields.length, (counts.get(fields.length) ?? 0) + 1);
      signature.spellFieldCounts = [...counts.entries()].sort((a, b) => a[0] - b[0]);

      const enoughFields = rows.length > 0 && qualifyingRows.length / rows.length >= 0.8;
      checks.push({
        id: 'spell-row-width',
        passed: enoughFields,
        severity: 'error',
        detail: `${qualifyingRows.length}/${rows.length} sampled spell rows contain at least ${profile.validation.minimumSpellFields} fields`,
      });

      const start = profile.schema.spellFields.CLASS_LEVEL_START;
      const end = profile.schema.spellFields.CLASS_LEVEL_END;
      const numericRows = qualifyingRows.filter(fields => {
        for (let index = start; index <= end; index++) {
          if (!/^-?\d+$/.test(fields[index] ?? '')) return false;
        }
        return true;
      });
      const numericRatio = qualifyingRows.length > 0 ? numericRows.length / qualifyingRows.length : 0;
      const classWindowValid = numericRatio >= 0.9;
      checks.push({
        id: 'spell-class-window',
        passed: classWindowValid,
        severity: 'error',
        detail: `${numericRows.length}/${qualifyingRows.length} qualifying rows have numeric class levels in columns ${start}-${end}`,
      });

      let usable = 0;
      let unusable = 0;
      let aboveCap = 0;
      const usableByClass = Array.from({ length: end - start + 1 }, () => 0);
      for (const fields of numericRows) {
        for (let index = start; index <= end; index++) {
          const level = Number(fields[index]);
          if (profile.schema.unusableSpellLevels.includes(level)) unusable++;
          else if (level >= 1 && level <= profile.rules.levelCap) {
            usable++;
            usableByClass[index - start]++;
          }
          else if (level > profile.rules.levelCap) aboveCap++;
        }
      }
      const distributionValid = numericRows.length === 0 || (usable > 0 && unusable > 0);
      checks.push({
        id: 'spell-class-distribution',
        passed: distributionValid,
        severity: 'error',
        detail: `${usable} usable and ${unusable} unusable sampled class-level cells`,
      });
      checks.push({
        id: 'spell-level-cap-evidence',
        passed: aboveCap === 0,
        severity: 'error',
        detail: aboveCap === 0
          ? `No usable class levels exceed configured cap ${profile.rules.levelCap}`
          : `${aboveCap} sampled class-level cells exceed configured cap ${profile.rules.levelCap}`,
      });
      const classesWithoutEvidence = profile.schema.classOrder.filter((_, position) => usableByClass[position] === 0);
      checks.push({
        id: 'active-class-evidence',
        passed: classesWithoutEvidence.length === 0,
        severity: 'error',
        detail: classesWithoutEvidence.length === 0
          ? `All ${profile.schema.classOrder.length} configured classes have usable spell-level evidence`
          : `No usable sampled spell-level evidence for class IDs: ${classesWithoutEvidence.join(', ')}`,
      });

      const effectColumns = new Map<number, number>();
      let validEffectRows = 0;
      for (const fields of rows) {
        for (let index = fields.length - 1; index >= 0; index--) {
          if (!fields[index].includes('|')) continue;
          const valid = fields[index].split('$').some(slot => /^\d+\|-?\d+\|-?\d+/.test(slot));
          if (valid) {
            validEffectRows++;
            effectColumns.set(index, (effectColumns.get(index) ?? 0) + 1);
          }
          break;
        }
      }
      signature.effectColumns = [...effectColumns.entries()].sort((a, b) => a[0] - b[0]);
      checks.push({
        id: 'spell-effect-encoding',
        passed: validEffectRows > 0 || rows.length < 10,
        severity: 'error',
        detail: `${validEffectRows}/${rows.length} sampled rows contain structurally valid effect slots`,
      });
      const expectedEffectColumn = profile.schema.effectLocator.expectedColumn;
      if (expectedEffectColumn !== undefined && validEffectRows > 0) {
        const matched = effectColumns.get(expectedEffectColumn) ?? 0;
        checks.push({
          id: 'spell-effect-column',
          passed: matched / validEffectRows >= 0.8,
          severity: 'error',
          detail: `${matched}/${validEffectRows} effect-bearing rows use expected column ${expectedEffectColumn}`,
        });
      }
    } catch (error) {
      checks.push({
        id: 'spell-read',
        passed: false,
        severity: 'error',
        detail: `Could not inspect spells_us.txt: ${(error as Error).message}`,
      });
    }
  }

  const dbPath = join(gamePath, 'dbstr_us.txt');
  if (existsSync(dbPath)) {
    try {
      const types = new Set<number>();
      const data = readFileSync(dbPath, 'latin1');
      for (const line of data.split(/\r?\n/)) {
        const first = line.indexOf('^');
        if (first < 0) continue;
        const second = line.indexOf('^', first + 1);
        if (second < 0) continue;
        const type = Number(line.slice(first + 1, second));
        if (Number.isInteger(type)) types.add(type);
      }
      signature.dbStringTypes = [...types].sort((a, b) => a - b);
      const missingTypes = profile.validation.requiredDbStringTypes.filter(type => !types.has(type));
      checks.push({
        id: 'dbstr-types',
        passed: missingTypes.length === 0,
        severity: 'warning',
        detail: missingTypes.length === 0
          ? 'All profile-required DB string types are present'
          : `Missing DB string type(s): ${missingTypes.join(', ')}`,
      });
      const configuredTypes = profile.schema.dbStringTypes;
      const requiresTypes = (names: string[]): boolean => names.every(name => {
        const type = configuredTypes[name];
        return Number.isInteger(type) && types.has(type);
      });
      capabilities.mercenaries = capabilities.mercenaries !== false && requiresTypes(['MERCENARY_TIER', 'MERCENARY_DESC']);
      capabilities.overseer = capabilities.overseer !== false && requiresTypes(['OVERSEER_MINION_SHORT', 'OVERSEER_QUEST_NAME']);
      capabilities.alternateAdvancement = capabilities.alternateAdvancement !== false && requiresTypes(['AA_NAME', 'AA_DESCRIPTION']);
      capabilities.combatAbilities = capabilities.combatAbilities !== false && requiresTypes(['COMBAT_ABILITY']);
    } catch (error) {
      capabilities.mercenaries = false;
      capabilities.alternateAdvancement = false;
      capabilities.combatAbilities = false;
      capabilities.overseer = false;
      checks.push({
        id: 'dbstr-read',
        passed: false,
        severity: 'warning',
        detail: `Could not inspect dbstr_us.txt: ${(error as Error).message}`,
      });
    }
  } else {
    capabilities.mercenaries = false;
    capabilities.alternateAdvancement = false;
    capabilities.combatAbilities = false;
    capabilities.overseer = false;
  }

  const schemaSignature = createHash('sha256')
    .update(JSON.stringify(signature))
    .digest('hex')
    .slice(0, 16);
  return { checks, capabilities, schemaSignature };
}

function hashProfileFiles(profile: LocalDataProfile, gamePath: string): Record<string, string> {
  const result: Record<string, string> = {};
  const files = new Set([
    ...profile.validation.requiredFiles,
    ...Object.values(profile.validation.optionalFiles).flat(),
  ]);
  for (const relativePath of files) {
    const fullPath = join(gamePath, relativePath);
    if (!existsSync(fullPath)) continue;
    try {
      result[relativePath] = createHash('sha256').update(readFileSync(fullPath)).digest('hex');
    } catch {
      // Diagnostics already surface file readability where it affects parsing.
    }
  }
  return result;
}

export function resolveLocalDataContext(options: ResolveLocalDataContextOptions = {}): LocalDataContext {
  const gamePath = options.gamePath ?? process.env.EQ_GAME_PATH ?? '';
  const requestedProfile = (options.requestedProfile ?? process.env.EQ_GAME_PROFILE ?? 'auto').trim().toLowerCase();
  const profileFile = options.profileFile ?? process.env.EQ_GAME_PROFILE_FILE;
  const autoEvidence: string[] = [];
  let autoSelectionError: string | undefined;
  let source: ProfileSelectionSource;
  let profile: LocalDataProfile;

  if (profileFile) {
    if (!isAbsolute(profileFile)) throw new Error('EQ_GAME_PROFILE_FILE must be an absolute path');
    profile = parseCustomProfile(readFileSync(profileFile, 'utf8'));
    source = 'custom-file';
  } else if (requestedProfile !== 'auto') {
    const selected = resolveBundledProfile(requestedProfile);
    if (!selected) {
      throw new Error(`Unknown EQ_GAME_PROFILE "${requestedProfile}". Available profiles: auto, live, legends, ${Object.keys(BUNDLED_PROFILES).join(', ')}`);
    }
    profile = selected;
    source = 'explicit';
  } else if (!gamePath || !existsSync(gamePath)) {
    profile = LIVE_CURRENT_PROFILE;
    source = 'default-no-data';
  } else {
    const legends = detectLegends(gamePath);
    autoEvidence.push(...legends.evidence);
    const inspection = inspectLocalDataStructure(gamePath);
    const passingProfiles = Object.values(BUNDLED_PROFILES).filter(candidate => {
      const result = validateGameInstall(candidate, gamePath);
      return !result.checks.some(check => check.severity === 'error' && !check.passed);
    });
    const familyCandidates = legends.detected
      ? passingProfiles.filter(candidate => candidate.family === 'legends')
      : inspection.maximumObservedClassLevel && inspection.maximumObservedClassLevel > LEGENDS_2026_07_PROFILE.rules.levelCap
        ? passingProfiles.filter(candidate => candidate.family === 'live')
        : inspection.dominantEffectColumn === LEGENDS_2026_07_PROFILE.schema.effectLocator.expectedColumn
          ? passingProfiles.filter(candidate => candidate.family === 'legends')
          : passingProfiles;
    if (!legends.detected && inspection.maximumObservedClassLevel && inspection.maximumObservedClassLevel > LEGENDS_2026_07_PROFILE.rules.levelCap) {
      autoEvidence.push(`observed class level ${inspection.maximumObservedClassLevel}, above the Legends cap`);
    } else if (!legends.detected && inspection.dominantEffectColumn === LEGENDS_2026_07_PROFILE.schema.effectLocator.expectedColumn) {
      autoEvidence.push(`dominant effect column ${inspection.dominantEffectColumn} matches the Legends schema`);
    }
    if (familyCandidates.length === 1) {
      profile = familyCandidates[0];
      autoEvidence.push(`exactly one semantic family and schema profile passed: ${profile.id}`);
    } else {
      profile = familyCandidates[0] ?? passingProfiles[0] ?? LIVE_CURRENT_PROFILE;
      autoSelectionError = familyCandidates.length === 0
        ? `No bundled profile validated this installation. Matching profiles: none.`
        : `Auto-selection is ambiguous across: ${familyCandidates.map(candidate => candidate.id).join(', ')}.`;
    }
    source = 'auto';
  }

  validateResolvedProfile(profile);
  const pathAvailable = Boolean(gamePath && existsSync(gamePath));
  const validation = pathAvailable
    ? validateGameInstall(profile, gamePath)
    : { checks: [], capabilities: { ...profile.rules.capabilities }, schemaSignature: 'unavailable' };
  if (autoSelectionError) {
    validation.checks.unshift({
      id: 'profile-auto-selection',
      passed: false,
      severity: 'error',
      detail: `${autoSelectionError} Set EQ_GAME_PROFILE or EQ_GAME_PROFILE_FILE, or run npm run localdata:validate.`,
    });
  }
  const hasErrors = validation.checks.some(check => check.severity === 'error' && !check.passed);
  const status: ProfileSelectionStatus = !pathAvailable ? 'unavailable' : hasErrors ? 'invalid' : 'valid';
  const diagnostics: LocalDataDiagnostics = {
    status,
    source,
    ...(profileFile ? { profileFile: resolve(profileFile) } : {}),
    requestedProfile,
    profileId: profile.id,
    family: profile.family,
    displayName: profile.displayName,
    gamePath,
    schemaSignature: validation.schemaSignature,
    autoEvidence,
    checks: validation.checks,
    capabilities: validation.capabilities,
    ...(options.includeHashes && pathAvailable ? { fileHashes: hashProfileFiles(profile, gamePath) } : {}),
  };
  return {
    gamePath,
    profile,
    diagnostics,
    classIds: [...profile.schema.classOrder],
    unusableSpellLevels: new Set(profile.schema.unusableSpellLevels),
    catalogs: {
      classes: new Map(Object.entries(profile.rules.classes).map(([id, name]) => [Number(id), name])),
      races: new Map(Object.entries(profile.rules.races).map(([id, name]) => [Number(id), name])),
      capabilities: new Map(Object.entries(diagnostics.capabilities)),
    },
    caches: new Map(),
  };
}

let sharedContext: LocalDataContext | undefined;

export function getLocalDataContext(): LocalDataContext {
  sharedContext ??= resolveLocalDataContext();
  return sharedContext;
}

export function resetLocalDataContextForTests(): void {
  sharedContext = undefined;
}

export function isLocalCapabilityEnabled(capability: string): boolean {
  const context = getLocalDataContext();
  return context.diagnostics.status === 'valid' && context.diagnostics.capabilities[capability] !== false;
}

export function localCapabilityIssue(toolName: string): string | undefined {
  const context = getLocalDataContext();
  const profileIndependent = /game_string|help_topic|zone_map_poi|map_zone|local_data_status/i.test(toolName);
  if (context.diagnostics.status === 'invalid') {
    if (profileIndependent) return undefined;
    const errors = context.diagnostics.checks
      .filter(check => check.severity === 'error' && !check.passed)
      .map(check => check.detail)
      .slice(0, 3);
    return `Local game data profile ${context.profile.id} did not validate: ${errors.join('; ')}. Run npm run localdata:validate or set EQ_GAME_PROFILE explicitly.`;
  }
  if (['search_all', 'search_spells', 'search_zones', 'get_spell', 'get_zone'].includes(toolName)) return undefined;
  const capabilityPatterns: Array<[RegExp, string]> = [
    [/overseer/i, 'overseer'],
    [/mercenar/i, 'mercenaries'],
    [/drakkin|heritage/i, 'drakkin'],
    [/achievement/i, 'achievements'],
    [/combat.*abilit/i, 'combatAbilities'],
    [/help_topic/i, 'help'],
    [/lore/i, 'lore'],
    [/game_string|game_event|tribute|alt_?currenc|item_effect|race_info|class_info|deity_info/i, 'strings'],
    [/faction/i, 'factions'],
    [/(^|_)skill_?cap|skill.*progression/i, 'skillCaps'],
    [/base_?stat|stat.*growth/i, 'baseStats'],
    [/ac_?mitigation/i, 'acMitigation'],
    [/spell.*stack/i, 'spellStacking'],
    [/(^|_)zone_?map|map_?poi|cartograph/i, 'maps'],
    [/local_?zone|zones?_by_(name|level)|teleport.*zone/i, 'zones'],
    [/expansion|(^|_)era($|_)|level.*cap.*progression/i, 'historicalExpansions'],
    [/character.*creation|race.*class.*matrix|race.*deity|deity.*race|list_all_races|compare_races|race.*stat|get_deity_(info|overview)|factions?_by_deity|deity.*faction/i, 'characterCreationRules'],
  ];
  for (const [pattern, capability] of capabilityPatterns) {
    if (pattern.test(toolName) && context.diagnostics.capabilities[capability] === false) {
      return `${context.profile.displayName} does not support the ${capability} dataset for this tool. The server will not substitute EverQuest Live rules.`;
    }
  }
  return undefined;
}

export function resolveGameFile(relativePath: string): string {
  return resolve(getLocalDataContext().gamePath, relativePath);
}
