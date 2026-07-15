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

function* readSpellRows(path: string): Generator<string[]> {
  const fd = openSync(path, 'r');
  const buffer = Buffer.alloc(1024 * 1024);
  let carry = '';
  try {
    while (true) {
      const bytesRead = readSync(fd, buffer, 0, buffer.length, null);
      if (bytesRead === 0) break;
      carry += buffer.subarray(0, bytesRead).toString('latin1');
      let newline: number;
      while ((newline = carry.indexOf('\n')) >= 0) {
        const line = carry.slice(0, newline).replace(/\r$/, '');
        carry = carry.slice(newline + 1);
        if (line.trim().length > 0) yield line.split('^');
      }
    }
    const finalLine = carry.replace(/\r$/, '');
    if (finalLine.trim().length > 0) yield finalLine.split('^');
  } finally {
    closeSync(fd);
  }
}

export function inspectLocalDataStructure(gamePath: string): LocalDataStructuralInspection {
  const spellPath = join(gamePath, 'spells_us.txt');
  if (!existsSync(spellPath)) {
    return { sampledRows: 0, fieldCountDistribution: {}, candidateClassWindows: [], effectColumns: {} };
  }
  const fieldCountDistribution: Record<number, number> = {};
  const effectColumns: Record<number, number> = {};
  const maximumColumns = 96;
  const columnStats = Array.from({ length: maximumColumns }, () => ({ numeric: 0, sentinel: 0, plausible: 0 }));
  let rows = 0;
  for (const fields of readSpellRows(spellPath)) {
    rows++;
    fieldCountDistribution[fields.length] = (fieldCountDistribution[fields.length] ?? 0) + 1;
    for (let index = 0; index < Math.min(fields.length, maximumColumns); index++) {
      if (!/^-?\d+$/.test(fields[index] ?? '')) continue;
      const value = Number(fields[index]);
      columnStats[index].numeric++;
      if (value === 250 || value === 254 || value === 255) columnStats[index].sentinel++;
      if (value >= 1 && value < 250) columnStats[index].plausible++;
    }
    for (let index = fields.length - 1; index >= 0; index--) {
      if (!fields[index].includes('|')) continue;
      if (fields[index].split('$').some(slot => /^\d+\|-?\d+\|-?\d+/.test(slot))) {
        effectColumns[index] = (effectColumns[index] ?? 0) + 1;
      }
      break;
    }
  }

  const classCount = Object.keys(LIVE_CURRENT_PROFILE.rules.classes).length;
  const candidateClassWindows: LocalDataStructuralInspection['candidateClassWindows'] = [];
  for (let start = 0; start + classCount <= maximumColumns; start++) {
    const window = columnStats.slice(start, start + classCount);
    const numericRatio = rows > 0 ? Math.min(...window.map(column => column.numeric / rows)) : 0;
    const classLike = window.every(column =>
      column.numeric / Math.max(rows, 1) >= 0.9 &&
      column.sentinel / Math.max(column.numeric, 1) >= 0.5 &&
      column.plausible > 0
    );
    if (classLike) candidateClassWindows.push({ start, end: start + classCount - 1, numericRatio });
  }
  const configuredStart = LIVE_CURRENT_PROFILE.schema.spellFields.CLASS_LEVEL_START;
  const configuredEnd = LIVE_CURRENT_PROFILE.schema.spellFields.CLASS_LEVEL_END;
  let maximumObservedClassLevel = 0;
  for (const fields of readSpellRows(spellPath)) {
    for (let index = configuredStart; index <= configuredEnd; index++) {
      const value = Number(fields[index]);
      if (value >= 1 && value < 250) maximumObservedClassLevel = Math.max(maximumObservedClassLevel, value);
    }
  }
  const dominantEffectColumn = Object.entries(effectColumns)
    .map(([column, count]) => [Number(column), count] as const)
    .sort((a, b) => b[1] - a[1])[0]?.[0];
  return {
    sampledRows: rows,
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
      inactiveRaces: profile.rules.inactiveRaces,
      validation: profile.validation,
    })).digest('hex').slice(0, 16),
    classWindow: [profile.schema.spellFields.CLASS_LEVEL_START, profile.schema.spellFields.CLASS_LEVEL_END],
  };

  for (const relativePath of profile.validation.requiredFiles) {
    const present = existsSync(join(gamePath, relativePath));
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
    checks.push({
      id: `capability:${capability}`,
      passed: present,
      severity: 'warning',
      detail: present
        ? `${capability} source files are present`
        : `${capability} is unavailable because one or more optional files are missing`,
    });
  }
  capabilities.maps = capabilities.maps !== false && profile.schema.mapDirectories.some(relativePath => existsSync(join(gamePath, relativePath)));
  checks.push({
    id: 'capability:maps',
    passed: capabilities.maps,
    severity: 'warning',
    detail: capabilities.maps ? 'A supported map directory is present' : 'maps is unavailable because no supported map directory is present',
  });

  const spellPath = join(gamePath, 'spells_us.txt');
  if (existsSync(spellPath)) {
    try {
      let rows = 0;
      let qualifyingRows = 0;
      let numericRows = 0;
      const counts = new Map<number, number>();
      const start = profile.schema.spellFields.CLASS_LEVEL_START;
      const end = profile.schema.spellFields.CLASS_LEVEL_END;
      let usable = 0;
      let unusable = 0;
      let aboveCap = 0;
      const usableByClass = Array.from({ length: end - start + 1 }, () => 0);
      const effectColumns = new Map<number, number>();
      let validEffectRows = 0;

      for (const fields of readSpellRows(spellPath)) {
        rows++;
        counts.set(fields.length, (counts.get(fields.length) ?? 0) + 1);
        if (fields.length < profile.validation.minimumSpellFields) continue;
        qualifyingRows++;
        let classWindowNumeric = true;
        for (let index = start; index <= end; index++) {
          if (!/^-?\d+$/.test(fields[index] ?? '')) {
            classWindowNumeric = false;
            break;
          }
        }
        if (classWindowNumeric) {
          numericRows++;
          for (let index = start; index <= end; index++) {
            const level = Number(fields[index]);
            if (profile.schema.unusableSpellLevels.includes(level) || level === 250) unusable++;
            else if (level >= 1 && level <= profile.rules.levelCap) {
              usable++;
              usableByClass[index - start]++;
            } else if (level > profile.rules.levelCap) aboveCap++;
          }
        }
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

      const enoughFields = rows > 0 && qualifyingRows / rows >= 0.99;
      checks.push({
        id: 'spell-row-width',
        passed: enoughFields,
        severity: 'error',
        detail: `${qualifyingRows}/${rows} spell rows contain at least ${profile.validation.minimumSpellFields} fields`,
      });
      const numericRatio = qualifyingRows > 0 ? numericRows / qualifyingRows : 0;
      const classWindowValid = numericRatio >= profile.validation.minimumClassWindowCoverage;
      checks.push({
        id: 'spell-class-window',
        passed: classWindowValid,
        severity: 'error',
        detail: `${numericRows}/${qualifyingRows} qualifying rows have numeric class levels in columns ${start}-${end}`,
      });
      const distributionValid = numericRows === 0 || (usable > 0 && unusable > 0);
      checks.push({
        id: 'spell-class-distribution',
        passed: distributionValid,
        severity: 'error',
        detail: `${usable} usable and ${unusable} unusable inspected class-level cells`,
      });
      checks.push({
        id: 'spell-level-cap-evidence',
        passed: true,
        severity: 'info',
        detail: aboveCap === 0
          ? `No class-level cells exceed playable cap ${profile.rules.levelCap}`
          : `${aboveCap} class-level cells exceed playable cap ${profile.rules.levelCap} and will be excluded as inaccessible client content`,
      });
      const classesWithoutEvidence = profile.schema.classOrder.filter((_, position) => usableByClass[position] === 0);
      checks.push({
        id: 'active-class-evidence',
        passed: classesWithoutEvidence.length === 0,
        severity: 'error',
        detail: classesWithoutEvidence.length === 0
          ? `All ${profile.schema.classOrder.length} configured classes have usable spell-level evidence`
          : `No usable inspected spell-level evidence for class IDs: ${classesWithoutEvidence.join(', ')}`,
      });

      const effectCoverage = qualifyingRows > 0 ? validEffectRows / qualifyingRows : 0;
      checks.push({
        id: 'spell-effect-encoding',
        passed: effectCoverage >= profile.validation.minimumEffectCoverage,
        severity: 'error',
        detail: `${validEffectRows}/${qualifyingRows} qualifying rows contain structurally valid effect slots`,
      });
      const expectedEffectColumn = profile.schema.effectLocator.expectedColumn;
      if (expectedEffectColumn !== undefined && validEffectRows > 0) {
        const matched = effectColumns.get(expectedEffectColumn) ?? 0;
        checks.push({
          id: 'spell-effect-column',
          passed: matched / validEffectRows >= profile.validation.minimumExpectedEffectColumnCoverage,
          severity: 'error',
          detail: `${matched}/${validEffectRows} effect-bearing rows use expected column ${expectedEffectColumn}`,
        });
      }

      const levelCapSource = profile.rules.authoritativeMetadataSources.levelCap;
      if (levelCapSource?.strategy === 'achievement-components') {
        const observedCaps: number[] = [];
        for (const relativePath of levelCapSource.files) {
          const fullPath = join(gamePath, relativePath);
          if (!existsSync(fullPath)) continue;
          const data = readFileSync(fullPath, 'latin1');
          for (const match of data.matchAll(/Meet or Exceed the Level Cap \((\d+)\)/g)) observedCaps.push(Number(match[1]));
        }
        const observedCap = observedCaps.length > 0 ? Math.max(...observedCaps) : undefined;
        checks.push({
          id: 'authoritative-level-cap',
          passed: observedCap === profile.rules.levelCap,
          severity: 'error',
          detail: observedCap === undefined
            ? 'No authoritative level-cap evidence was found in the configured achievement components'
            : `Achievement components identify playable cap ${observedCap}; profile configures ${profile.rules.levelCap}`,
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
      const missingTypes = profile.validation.requiredDbStringTypes.filter(type => !types.has(type));
      if (missingTypes.length > 0) {
        capabilities.strings = false;
        capabilities.spellStrings = false;
      }
      checks.push({
        id: 'dbstr-types',
        passed: missingTypes.length === 0,
        severity: 'error',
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
    if (profile.validation.requiredDbStringTypes.length > 0) {
      checks.push({
        id: 'dbstr-types',
        passed: false,
        severity: 'error',
        detail: `dbstr_us.txt is missing; required type(s): ${profile.validation.requiredDbStringTypes.join(', ')}`,
      });
    }
    capabilities.strings = false;
    capabilities.spellStrings = false;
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
    const effectCandidates = inspection.dominantEffectColumn === undefined
      ? passingProfiles
      : passingProfiles.filter(candidate => candidate.schema.effectLocator.expectedColumn === inspection.dominantEffectColumn);
    const familyCandidates = legends.detected
      ? passingProfiles.filter(candidate => candidate.family === 'legends')
      : effectCandidates.length > 0
        ? effectCandidates
        : passingProfiles;
    if (!legends.detected && effectCandidates.length > 0 && inspection.dominantEffectColumn !== undefined) {
      autoEvidence.push(`dominant effect column ${inspection.dominantEffectColumn} matches ${effectCandidates.map(candidate => candidate.id).join(', ')}`);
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

const SAFE_ON_INVALID_PROFILE = new Set([
  'search_game_strings', 'search_help_topics', 'get_help_topic', 'get_help_topic_content_analysis',
  'get_zone_map', 'get_map_statistics', 'get_map_poi_label_analysis',
  'get_map_poi_functional_classification', 'get_map_poi_zone_detail', 'get_local_data_status',
]);

const COMBINED_LOCAL_TOOLS = new Set(['search_all', 'search_spells', 'search_zones', 'get_spell', 'get_zone', 'search_all_local_data']);

const CAPABILITY_TOOL_GROUPS: Record<string, string[]> = {
  alternateAdvancement: [
    'search_aa', 'get_aa', 'get_aa_overview', 'get_aa_name_group_analysis',
    'get_aa_role_theme_analysis', 'search_aa_by_description', 'get_aa_spell_correlation',
    'get_aa_ability_rank_analysis',
  ],
  overseer: [
    'search_overseer_agents', 'get_overseer_agent', 'search_overseer_quests', 'get_overseer_quest',
    'get_overseer_incapacitations', 'get_overseer_quest_summary', 'search_overseer_agents_by_trait',
    'get_overseer_job_overview', 'get_overseer_slot_analysis', 'get_overseer_minion_rarity_analysis',
    'get_overseer_quest_efficiency_analysis', 'get_overseer_agent_trait_job_matrix',
    'get_overseer_quest_category_guide', 'get_overseer_agent_job_coverage_optimizer',
    'get_overseer_quest_difficulty_analysis', 'get_overseer_trait_synergy_analysis',
    'get_overseer_quest_slot_job_analysis',
  ],
  mercenaries: [
    'search_mercenaries', 'get_mercenary', 'get_mercenary_stances', 'get_mercenary_overview',
    'get_mercenary_ability_overview', 'get_mercenary_tier_analysis', 'get_mercenary_class_synergy',
    'get_mercenary_ability_spell_analysis',
  ],
  drakkin: ['list_drakkin_heritages', 'get_drakkin_heritage_class_analysis'],
  playerCustomization: ['get_player_customization_overview', 'get_race_appearance_options'],
  spellRequirements: ['get_spell_requirement_overview', 'get_spell_requirement_class_breakdown'],
  achievements: [
    'search_achievements', 'get_achievement', 'list_achievement_categories', 'get_achievement_category',
    'get_achievement_overview', 'get_achievement_component_overview', 'get_achievement_requirement_analysis',
    'get_achievement_category_depth_analysis', 'get_achievement_point_optimizer',
    'get_achievement_completion_complexity',
  ],
  combatAbilities: [
    'search_combat_abilities', 'get_combat_ability_overview', 'get_combat_ability_class_analysis',
    'get_class_combat_ability_profile',
  ],
  help: ['search_help_topics', 'get_help_topic', 'get_help_topic_content_analysis'],
  lore: ['search_lore', 'get_lore', 'get_lore_overview', 'get_lore_theme_analysis'],
  gameStrings: ['search_game_strings', 'get_game_string_category_analysis'],
  strings: [
    'get_race_info', 'get_class_info', 'get_deity_info', 'get_stat_info',
    'search_alt_currencies', 'search_tributes', 'get_tribute', 'get_hot_zone_bonuses',
    'search_augment_groups', 'search_item_effects', 'get_item_effect', 'get_banner_categories',
    'search_game_events', 'get_game_event', 'search_creature_types',
    'list_augment_slot_types', 'search_item_lore_groups', 'get_game_event_overview',
    'get_game_event_calendar_analysis',
    'get_currency_overview', 'get_creature_type_overview', 'get_tribute_overview',
    'get_item_effect_overview', 'get_db_string_type_overview', 'get_tribute_benefit_analysis',
    'get_tribute_role_analysis', 'get_item_effect_spell_correlation',
    'get_item_effect_category_breakdown', 'get_tribute_efficiency_analysis',
    'get_augmentation_system_analysis',
  ],
  factions: [
    'search_factions', 'get_faction', 'get_factions_by_race', 'get_factions_by_deity',
    'get_factions_by_class', 'get_character_factions', 'get_faction_overview', 'compare_factions',
    'get_faction_modifier_overview', 'get_faction_starting_value_analysis', 'get_faction_network_analysis',
    'get_deity_faction_impact_analysis', 'get_creature_type_faction_correlation',
    'get_zone_faction_web_analysis', 'get_faction_category_analysis',
  ],
  skillCaps: [
    'get_skill_caps', 'compare_skill_caps', 'get_skill_overview', 'get_skill_cap_progression_analysis',
    'get_skill_cap_cross_class_comparison',
  ],
  baseStats: [
    'get_base_stats', 'compare_base_stats', 'get_base_stat_overview',
    'get_base_stat_growth_curve_analysis',
  ],
  acMitigation: ['get_ac_mitigation', 'get_ac_mitigation_comparison', 'get_ac_mitigation_progression_analysis'],
  spellStacking: [
    'get_spell_stacking', 'search_stacking_groups', 'get_spell_stacking_overview',
    'get_spell_stacking_conflict_analysis',
  ],
  maps: [
    'get_zone_map', 'get_map_statistics', 'get_map_poi_label_analysis',
    'get_map_poi_functional_classification', 'get_map_poi_zone_detail',
  ],
  zones: [
    'search_zones_by_name', 'search_zones_by_level', 'get_leveling_zones_guide',
    'get_zone_level_statistics', 'get_zone_content_density_ranking', 'get_zone_level_gap_analysis',
    'get_zone_level_overlap_analysis',
  ],
  historicalExpansions: [
    'list_expansions', 'get_expansion', 'compare_expansions', 'get_expansion_timeline',
    'get_expansion_content_density', 'get_expansion_impact_score', 'get_expansion_faction_timeline',
    'get_achievement_expansion_timeline', 'get_class_level_cap_progression', 'get_class_spells_by_expansion',
  ],
  characterCreationRules: [
    'get_factions_by_deity', 'get_deity_info', 'compare_races', 'compare_deities', 'list_all_races',
    'list_all_deities', 'get_race_class_matrix', 'get_character_creation_guide', 'get_deity_class_matrix',
    'get_race_stat_comparison', 'get_deity_overview', 'get_starting_city_lore',
    'get_deity_faction_impact_analysis', 'get_race_deity_optimizer',
  ],
};

const TOOL_CAPABILITIES = new Map<string, string[]>();
for (const [capability, toolNames] of Object.entries(CAPABILITY_TOOL_GROUPS)) {
  for (const toolName of toolNames) {
    const capabilities = TOOL_CAPABILITIES.get(toolName) ?? [];
    if (!capabilities.includes(capability)) capabilities.push(capability);
    TOOL_CAPABILITIES.set(toolName, capabilities);
  }
}

export function localCapabilityIssue(toolName: string): string | undefined {
  const context = getLocalDataContext();
  if (context.diagnostics.status === 'invalid') {
    if (SAFE_ON_INVALID_PROFILE.has(toolName)) {
      const required = TOOL_CAPABILITIES.get(toolName) ?? [];
      const missing = required.find(capability => context.diagnostics.capabilities[capability] === false);
      return missing ? `${context.profile.displayName} is missing the ${missing} dataset required by ${toolName}.` : undefined;
    }
    const errors = context.diagnostics.checks
      .filter(check => check.severity === 'error' && !check.passed)
      .map(check => check.detail)
      .slice(0, 3);
    return `Local game data profile ${context.profile.id} did not validate: ${errors.join('; ')}. Run npm run localdata:validate or set EQ_GAME_PROFILE explicitly.`;
  }
  if (COMBINED_LOCAL_TOOLS.has(toolName)) return undefined;
  const requiredCapabilities = TOOL_CAPABILITIES.get(toolName) ?? ['spells'];
  for (const capability of requiredCapabilities) {
    if (context.diagnostics.capabilities[capability] === false) {
      return `${context.profile.displayName} does not support the ${capability} dataset required by ${toolName}. The server will not substitute another game version's rules.`;
    }
  }
  return undefined;
}

export function resolveGameFile(relativePath: string): string {
  return resolve(getLocalDataContext().gamePath, relativePath);
}
