import { LIVE_SPA_NAMES } from './localdata-spa-names.js';
import { LIVE_ANALYSIS_SPA_GROUPS } from './localdata-spa-groups.js';

export const LOCAL_DATA_PROFILE_SCHEMA_VERSION = 1;

export type GameFamily = 'live' | 'legends' | string;

export type EffectValueKind =
  | 'flat'
  | 'percent'
  | 'perTick'
  | 'spellReference'
  | 'skillReference'
  | 'itemReference'
  | 'raw';

export interface SpaDefinition {
  name: string;
  valueKind?: EffectValueKind;
  secondaryKind?: 'chancePercent' | 'rateModifier' | 'skillReference';
  showMaximum?: boolean;
  semanticTags?: string[];
}

export interface SpellFieldMap {
  ID: number;
  NAME: number;
  TELEPORT_ZONE: number;
  RANGE: number;
  AE_RANGE: number;
  PUSH_BACK: number;
  PUSH_UP: number;
  CAST_TIME: number;
  RECOVERY_TIME: number;
  RECAST_TIME: number;
  DURATION_FORMULA: number;
  DURATION_VALUE: number;
  AE_DURATION: number;
  MANA: number;
  BENEFICIAL: number;
  RESIST_TYPE: number;
  TARGET_TYPE: number;
  CLASS_LEVEL_START: number;
  CLASS_LEVEL_END: number;
  RECOURSE: number;
  CATEGORY: number;
  SUBCATEGORY: number;
  ENDURANCE: number;
  TIMER_ID: number;
}

export interface LocalDataProfileSchema {
  spellFields: SpellFieldMap;
  classOrder: number[];
  unusableSpellLevels: number[];
  effectLocator: {
    mode: 'last-pipe-field';
    expectedColumn?: number;
  };
  dbStringTypes: Record<string, number>;
  targetTypes: Record<number, string>;
  resistTypes: Record<number, string>;
  spaOverrides: Record<number, SpaDefinition>;
  analysisSpaGroups: Record<string, Record<string, number[]>>;
  skillNameOverrides: Record<number, string>;
  mapDirectories: string[];
}

export interface LocalDataProfileRules {
  levelCap: number;
  historicalLevelCaps?: Array<{ cap: number; era: string }>;
  classes: Record<number, string>;
  classShortNames: Record<number, string>;
  classTags: Record<number, string[]>;
  races: Record<number, string>;
  inactiveRaces: Record<number, string>;
  raceAliases: Record<string, number>;
  raceClasses: Record<number, number[]>;
  raceBaseStats: Record<number, number[]>;
  raceStartingCityIds: Record<number, number[]>;
  raceDeities: Record<number, string[]>;
  deityStringIds: Record<number, number>;
  raceDescriptionStringIds: Record<number, number>;
  classDescriptionStringIds: Record<number, number>;
  statDescriptionStringIds: Record<string, number>;
  raceFactionModifierIds: Record<string, number>;
  deityFactionModifierIds: Record<string, number>;
  externalEnrichment: boolean;
  authoritativeMetadataSources: Record<string, { strategy: 'profile' | 'client-strings' | 'achievement-components'; files: string[] }>;
  capabilities: Record<string, boolean>;
}

export interface LocalDataProfileValidation {
  requiredFiles: string[];
  optionalFiles: Record<string, string[]>;
  minimumSpellFields: number;
  requiredDbStringTypes: number[];
  minimumClassWindowCoverage: number;
  minimumEffectCoverage: number;
  minimumExpectedEffectColumnCoverage: number;
}

export interface LocalDataProfile {
  schemaVersion: number;
  id: string;
  family: GameFamily;
  displayName: string;
  description: string;
  schema: LocalDataProfileSchema;
  rules: LocalDataProfileRules;
  validation: LocalDataProfileValidation;
}

const CLASSES: Record<number, string> = {
  1: 'Warrior', 2: 'Cleric', 3: 'Paladin', 4: 'Ranger',
  5: 'Shadow Knight', 6: 'Druid', 7: 'Monk', 8: 'Bard',
  9: 'Rogue', 10: 'Shaman', 11: 'Necromancer', 12: 'Wizard',
  13: 'Magician', 14: 'Enchanter', 15: 'Beastlord', 16: 'Berserker',
};

const CLASS_SHORT_NAMES: Record<number, string> = {
  1: 'WAR', 2: 'CLR', 3: 'PAL', 4: 'RNG', 5: 'SHD', 6: 'DRU',
  7: 'MNK', 8: 'BRD', 9: 'ROG', 10: 'SHM', 11: 'NEC', 12: 'WIZ',
  13: 'MAG', 14: 'ENC', 15: 'BST', 16: 'BER',
};
const CLASS_TAGS: Record<number, string[]> = {
  1: ['archetype:melee'], 2: ['archetype:caster'], 3: ['archetype:hybrid'],
  4: ['archetype:hybrid'], 5: ['archetype:hybrid', 'role:pet'], 6: ['archetype:caster'],
  7: ['archetype:melee'], 8: ['archetype:hybrid'], 9: ['archetype:melee'],
  10: ['archetype:hybrid', 'role:pet'], 11: ['archetype:caster', 'role:pet'],
  12: ['archetype:caster'], 13: ['archetype:caster', 'role:pet'],
  14: ['archetype:caster', 'role:pet'], 15: ['archetype:hybrid', 'role:pet'],
  16: ['archetype:melee'],
};

const LIVE_RACES: Record<number, string> = {
  1: 'Human', 2: 'Barbarian', 3: 'Erudite', 4: 'Wood Elf',
  5: 'High Elf', 6: 'Dark Elf', 7: 'Half Elf', 8: 'Dwarf',
  9: 'Troll', 10: 'Ogre', 11: 'Halfling', 12: 'Gnome',
  128: 'Iksar', 130: 'Vah Shir', 330: 'Froglok', 522: 'Drakkin',
};

const LIVE_RACE_CLASSES: Record<number, number[]> = {
  1: [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14],
  2: [1, 9, 10, 15, 16],
  3: [2, 3, 5, 11, 12, 13, 14],
  4: [1, 4, 6, 8, 9, 15],
  5: [2, 3, 12, 13, 14],
  6: [1, 2, 5, 9, 11, 12, 13, 14],
  7: [1, 3, 4, 6, 8, 9],
  8: [1, 2, 3, 9, 16],
  9: [1, 5, 10, 15, 16],
  10: [1, 5, 10, 15, 16],
  11: [1, 2, 3, 4, 6, 9],
  12: [1, 2, 3, 5, 9, 11, 12, 13, 14],
  128: [1, 5, 7, 10, 11, 15],
  130: [1, 8, 9, 10, 15, 16],
  330: [1, 2, 3, 5, 9, 11, 12],
  522: [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14],
};

const LIVE_RACE_BASE_STATS: Record<number, number[]> = {
  1: [75, 75, 75, 75, 75, 75, 75],
  2: [103, 95, 82, 70, 70, 60, 55],
  3: [60, 70, 70, 70, 83, 107, 70],
  4: [65, 65, 95, 80, 80, 75, 75],
  5: [55, 65, 85, 70, 95, 92, 80],
  6: [60, 65, 90, 75, 83, 99, 60],
  7: [70, 70, 90, 85, 60, 75, 75],
  8: [90, 90, 70, 90, 83, 60, 45],
  9: [108, 109, 83, 75, 60, 52, 40],
  10: [130, 127, 70, 70, 67, 60, 37],
  11: [70, 75, 95, 90, 80, 67, 50],
  12: [60, 70, 85, 85, 67, 98, 60],
  128: [70, 70, 90, 85, 80, 75, 55],
  130: [90, 75, 90, 70, 70, 65, 65],
  330: [70, 80, 100, 100, 75, 75, 50],
  522: [70, 80, 85, 75, 80, 85, 75],
};

const LIVE_STARTING_CITY_IDS: Record<number, number[]> = {
  1: [1, 382], 2: [29], 3: [23], 4: [54], 5: [61], 6: [40],
  7: [382, 3], 8: [60], 9: [52], 10: [49], 11: [19], 12: [55],
  128: [82], 130: [155], 330: [50], 522: [394],
};

const LIVE_RACE_DEITIES: Record<number, string[]> = {
  1: ['Agnostic', 'Bertoxxulous', 'Bristlebane', 'Cazic-Thule', 'Erollisi Marr', 'Innoruuk', 'Karana', 'Mithaniel Marr', 'Prexus', 'Quellious', 'Rallos Zek', 'Rodcet Nife', 'Solusek Ro', 'The Tribunal', 'Tunare'],
  2: ['Agnostic', 'Bristlebane', 'Rallos Zek', 'The Tribunal', 'Tunare'],
  3: ['Agnostic', 'Bristlebane', 'Cazic-Thule', 'Prexus', 'Quellious', 'Solusek Ro'],
  4: ['Agnostic', 'Bristlebane', 'Karana', 'Tunare'],
  5: ['Agnostic', 'Karana', 'Mithaniel Marr', 'Tunare'],
  6: ['Agnostic', 'Cazic-Thule', 'Innoruuk', 'Solusek Ro'],
  7: ['Agnostic', 'Bristlebane', 'Karana', 'Tunare'],
  8: ['Agnostic', 'Bertoxxulous', 'Brell Serilis', 'Bristlebane', 'Innoruuk', 'The Tribunal', 'Tunare'],
  9: ['Agnostic', 'Cazic-Thule', 'Innoruuk', 'Rallos Zek'],
  10: ['Agnostic', 'Cazic-Thule', 'Rallos Zek'],
  11: ['Agnostic', 'Brell Serilis', 'Bristlebane', 'Karana'],
  12: ['Agnostic', 'Bertoxxulous', 'Brell Serilis', 'Bristlebane', 'Solusek Ro'],
  128: ['Cazic-Thule'],
  130: ['Agnostic', 'The Tribunal'],
  330: ['Mithaniel Marr'],
  522: ['Agnostic', 'Bertoxxulous', 'Bristlebane', 'Cazic-Thule', 'Erollisi Marr', 'Innoruuk', 'Karana', 'Mithaniel Marr', 'Prexus', 'Quellious', 'Rallos Zek', 'Rodcet Nife', 'Solusek Ro', 'The Tribunal', 'Tunare', 'Veeshan'],
};

const DEITY_STRING_IDS: Record<number, number> = {
  3250: 0, 3251: 201, 3252: 202, 3253: 203, 3254: 206,
  3255: 207, 3256: 204, 3257: 205, 3258: 208, 3259: 209,
  3260: 210, 3261: 213, 3262: 211, 3263: 214, 3264: 215,
  3265: 216, 3266: 212,
};

const RACE_DESCRIPTION_STRING_IDS: Record<number, number> = {
  2: 3239, 6: 3240, 8: 3241, 3: 3242, 7: 3243, 11: 3244, 5: 3245, 1: 3246,
  128: 3247, 10: 3248, 9: 3249, 130: 3273, 4: 3274, 330: 3316, 12: 3339,
};
const CLASS_DESCRIPTION_STRING_IDS: Record<number, number> = {
  8: 3317, 15: 3318, 2: 3319, 6: 3320, 14: 3321, 13: 3322, 7: 3323, 11: 3324,
  3: 3325, 4: 3326, 9: 3327, 5: 3328, 10: 3329, 1: 3330, 12: 3331, 16: 3332,
};
const STAT_DESCRIPTION_STRING_IDS: Record<string, number> = {
  Strength: 3332, Stamina: 3333, Agility: 3334, Dexterity: 3335,
  Wisdom: 3336, Intelligence: 3337, Charisma: 3338,
};

const RACE_FACTION_MODIFIER_IDS: Record<string, number> = {
  human: 51, barbarian: 52, erudite: 53, 'wood elf': 54,
  'high elf': 55, 'dark elf': 56, 'half elf': 57, dwarf: 58,
  troll: 59, ogre: 60, halfling: 61, gnome: 62,
  iksar: 178, 'vah shir': 180, froglok: 661, drakkin: 1106,
  de: 56, he: 55, we: 54, hef: 57,
};

const DEITY_FACTION_MODIFIER_IDS: Record<string, number> = {
  bertoxxulous: 201, 'brell serilis': 202, brell: 202,
  'cazic-thule': 203, 'cazic thule': 203, cazic: 203,
  'erollisi marr': 204, erollisi: 204, bristlebane: 205, fizzlethorp: 205,
  innoruuk: 206, karana: 207, 'mithaniel marr': 208, mithaniel: 208,
  prexus: 209, quellious: 210, 'rallos zek': 211, rallos: 211,
  'rodcet nife': 212, rodcet: 212, 'solusek ro': 213, solusek: 213,
  'the tribunal': 214, tribunal: 214, tunare: 215, veeshan: 216,
  agnostic: 396,
};

const SPELL_FIELDS: SpellFieldMap = {
  ID: 0,
  NAME: 1,
  TELEPORT_ZONE: 3,
  RANGE: 4,
  AE_RANGE: 5,
  PUSH_BACK: 6,
  PUSH_UP: 7,
  CAST_TIME: 8,
  RECOVERY_TIME: 9,
  RECAST_TIME: 10,
  DURATION_FORMULA: 11,
  DURATION_VALUE: 12,
  AE_DURATION: 13,
  MANA: 14,
  BENEFICIAL: 28,
  RESIST_TYPE: 29,
  TARGET_TYPE: 30,
  CLASS_LEVEL_START: 36,
  CLASS_LEVEL_END: 51,
  RECOURSE: 81,
  CATEGORY: 87,
  SUBCATEGORY: 88,
  ENDURANCE: 96,
  TIMER_ID: 97,
};

const DB_STRING_TYPES: Record<string, number> = {
  AA_NAME: 1, AA_DESCRIPTION: 4, SPELL_CATEGORY: 5, SPELL_DESCRIPTION: 6,
  COMBAT_ABILITY: 27, BONUS_DESCRIPTION: 34, SPELL_GROUP_NAME: 40,
  FACTION_NAME: 45, AUGMENT_GROUP: 46, OVERSEER_MINION_SHORT: 52,
  OVERSEER_MINION_FULL: 53, OVERSEER_TRAIT: 54, OVERSEER_QUEST_NAME: 56,
  OVERSEER_QUEST_DESC: 57, OVERSEER_MINION_BIO: 61, MERCENARY_TIER: 22,
  MERCENARY_DESC: 23, MERCENARY_STANCE_NAME: 24, MERCENARY_STANCE_DESC: 25,
  MERCENARY_STANCE_SHORT: 26, MERCENARY_TYPE: 36,
  MERCENARY_ABILITY_NAME: 37, MERCENARY_ABILITY_DESC: 38, RACE_NAME: 11,
  RACE_DESCRIPTION: 8, CLASS_DESCRIPTION: 9, DEITY_DESCRIPTION: 14,
  ALT_CURRENCY: 17, ALT_CURRENCY_DESC: 47, TRIBUTE_NAME: 48,
  TRIBUTE_DESC: 49, GUILD_TRIBUTE_NAME: 50, GUILD_TRIBUTE_DESC: 51,
  OVERSEER_TRAIT_DESC: 55, OVERSEER_JOB_NAME: 62, OVERSEER_JOB_DESC: 63,
  OVERSEER_ARCHETYPE_NAME: 64, OVERSEER_INCAP_NAME: 58,
  OVERSEER_INCAP_DESC: 59, OVERSEER_DIFFICULTY: 66,
  OVERSEER_QUEST_CATEGORY: 67, ITEM_EFFECT_DESC: 43, RESIST_TYPE: 39,
  CURRENCY_NAME: 44, BANNER_CATEGORY: 32, EXPANSION_NAME: 20,
  EVENT_BANNER: 30, EVENT_DESCRIPTION: 31, OVERSEER_SUCCESS: 68,
  OVERSEER_FAILURE: 69, CREATURE_RACE: 12, STARTING_CITY: 15,
  OVERSEER_JOB_CLASS_DESC: 65, AUGMENT_SLOT_TYPE: 16, ITEM_LORE_GROUP: 7,
};

const TARGET_TYPES: Record<number, string> = {
  1: 'Line of Sight', 2: 'AE (PC v1)', 3: 'Group v1', 4: 'PB AE',
  5: 'Single', 6: 'Self', 8: 'Targeted AE', 9: 'Animal', 10: 'Undead',
  13: 'Lifetap', 14: 'Pet', 15: 'Corpse', 36: 'Free Target',
  40: 'AE (PC v2)', 41: 'Group v2', 42: 'Directional AE', 44: 'Beam',
  46: 'Target Ring AE',
};

const RESIST_TYPES: Record<number, string> = {
  0: 'Unresistable', 1: 'Magic', 2: 'Fire', 3: 'Cold', 4: 'Poison',
  5: 'Disease', 6: 'Chromatic', 7: 'Prismatic', 8: 'Physical',
  9: 'Corruption',
};

const LIVE_SKILL_NAMES: Record<number, string> = {
  0: '1H Blunt', 1: '1H Slashing', 2: '2H Blunt', 3: '2H Slashing',
  4: 'Abjuration', 5: 'Alteration', 6: 'Apply Poison', 7: 'Archery', 8: 'Backstab',
  9: 'Bind Wound', 10: 'Bash', 11: 'Block', 12: 'Brass Instruments', 13: 'Channeling',
  14: 'Conjuration', 15: 'Defense', 16: 'Disarm', 17: 'Disarm Traps', 18: 'Divination',
  19: 'Dodge', 20: 'Double Attack', 21: 'Dragon Punch', 22: 'Dual Wield',
  23: 'Eagle Strike', 24: 'Evocation', 25: 'Feign Death', 26: 'Flying Kick',
  27: 'Forage', 28: 'Hand to Hand', 29: 'Hide', 30: 'Kick', 31: 'Meditate',
  32: 'Mend', 33: 'Offense', 34: 'Parry', 35: 'Pick Lock', 36: '1H Piercing',
  37: 'Riposte', 38: 'Round Kick', 39: 'Safe Fall', 40: 'Sense Heading', 41: 'Singing',
  42: 'Sneak', 43: 'Specialize Abjuration', 44: 'Specialize Alteration',
  45: 'Specialize Conjuration', 46: 'Specialize Divination', 47: 'Specialize Evocation',
  48: 'Pick Pockets', 49: 'Stringed Instruments', 50: 'Swimming', 51: 'Throwing',
  52: 'Tiger Claw', 53: 'Tracking', 54: 'Wind Instruments', 55: 'Fishing',
  56: 'Make Poison', 57: 'Tinkering', 58: 'Research', 59: 'Alchemy', 60: 'Baking',
  61: 'Tailoring', 62: 'Sense Traps', 63: 'Blacksmithing', 64: 'Fletching',
  65: 'Brewing', 66: 'Alcohol Tolerance', 67: 'Begging', 68: 'Jewelry Making',
  69: 'Pottery', 70: 'Percussion Instruments', 71: 'Intimidation', 72: 'Berserking',
  73: 'Taunt', 74: 'Frenzy', 75: 'Remove Traps', 76: 'Triple Attack', 77: '2H Piercing',
};

const SPA_VALUE_KINDS: Record<number, SpaDefinition> = Object.fromEntries(
  Object.entries(LIVE_SPA_NAMES).map(([spa, name]) => [spa, { name, valueKind: 'raw' as EffectValueKind }])
);

for (const spa of [
  0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 46, 47, 48, 49, 50, 54, 55, 69, 79,
  86, 87, 92, 101, 106, 111, 114, 132, 133, 146, 158, 163, 165, 170, 179,
  269, 270, 271, 273, 274, 275, 327, 335, 336, 349, 365, 366, 461, 462,
  463, 464, 497, 502, 504,
]) {
  SPA_VALUE_KINDS[spa] = { ...SPA_VALUE_KINDS[spa], name: SPA_VALUE_KINDS[spa]?.name ?? '', valueKind: 'flat', showMaximum: true };
}
for (const spa of [3, 31, 11, 130, 140, 173, 200, 202, 203, 218, 219, 220, 221, 250, 255, 345, 346, 372, 373, 374, 375, 376, 377, 380, 385, 386, 403, 423, 452, 471, 472, 474, 475, 520, 521, 127, 128, 129]) {
  SPA_VALUE_KINDS[spa] = { ...SPA_VALUE_KINDS[spa], name: SPA_VALUE_KINDS[spa]?.name ?? '', valueKind: 'percent', showMaximum: true };
}
for (const spa of [34, 35, 108, 137, 144, 353, 494, 495, 496]) {
  SPA_VALUE_KINDS[spa] = { ...SPA_VALUE_KINDS[spa], name: SPA_VALUE_KINDS[spa]?.name ?? '', valueKind: 'perTick' };
}
for (const spa of [85, 289, 339, 340, 350, 419, 420]) {
  SPA_VALUE_KINDS[spa] = { ...SPA_VALUE_KINDS[spa], name: SPA_VALUE_KINDS[spa]?.name ?? '', valueKind: 'spellReference', secondaryKind: 'chancePercent' };
}
for (const spa of [119, 120]) {
  SPA_VALUE_KINDS[spa] = { ...SPA_VALUE_KINDS[spa], name: SPA_VALUE_KINDS[spa]?.name ?? '', valueKind: 'spellReference', secondaryKind: 'rateModifier' };
}
SPA_VALUE_KINDS[32] = { ...SPA_VALUE_KINDS[32], name: SPA_VALUE_KINDS[32]?.name ?? '', valueKind: 'itemReference' };
for (const spa of [136, 174, 175, 188, 297, 328, 434]) {
  SPA_VALUE_KINDS[spa] = { ...SPA_VALUE_KINDS[spa], name: SPA_VALUE_KINDS[spa]?.name ?? '', valueKind: 'flat', secondaryKind: 'skillReference' };
}

function tagSpas(tag: string, spas: number[]): void {
  for (const spa of spas) {
    const definition = SPA_VALUE_KINDS[spa] ?? { name: '', valueKind: 'raw' as EffectValueKind };
    definition.semanticTags = [...new Set([...(definition.semanticTags ?? []), tag])];
    SPA_VALUE_KINDS[spa] = definition;
  }
}

tagSpas('role:heal', [0, 147]);
tagSpas('role:tank', [1, 55, 69, 162, 172]);
tagSpas('role:dps', [0, 79, 85, 119, 330, 374, 413]);
tagSpas('role:nuke', [0, 79, 85, 119, 374, 413]);
tagSpas('role:control', [21, 22, 23, 31, 58, 74, 76, 94, 99]);
tagSpas('role:utility', [3, 26, 57, 59, 106, 123]);
tagSpas('role:pet', [33, 71, 106, 109, 131, 150, 152, 162, 167, 168, 169, 367]);
tagSpas('role:mobility', [3, 26, 57]);
tagSpas('role:buff', [2, 3, 4, 5, 11, 15, 21, 35, 36, 55, 69, 100, 127, 170, 192, 264, 294]);
tagSpas('effect:slow', [11]);
tagSpas('effect:root', [99]);
tagSpas('effect:stun', [21]);
tagSpas('effect:mesmerize', [31]);
tagSpas('effect:charm', [22]);
tagSpas('effect:snare', [3]);
tagSpas('effect:hitPoints', [0]);
tagSpas('effect:mana', [15]);
tagSpas('effect:blind', [20]);
tagSpas('effect:fear', [23]);
tagSpas('effect:silence', [96]);
tagSpas('effect:dispel', [27]);
tagSpas('effect:healOverTime', [100]);
tagSpas('effect:cure', [35, 36, 37]);
tagSpas('effect:resurrection', [82]);
tagSpas('effect:summonPet', [33]);
tagSpas('effect:swarmPet', [71]);
tagSpas('effect:petEnhancement', [105, 167, 180, 181, 182, 183, 196, 197, 205, 209, 225, 276, 277, 319]);
tagSpas('effect:haste', [11]);
tagSpas('effect:slow', [147]);
tagSpas('effect:illusion', [58, 86, 121]);
tagSpas('effect:resurrection', [81]);
tagSpas('effect:lifetap', [347]);
tagSpas('effect:range', [113]);
tagSpas('analysis:ignoreTargetMatrix', [10, 254]);
tagSpas('analysis:beneficialOffensive', [85, 87]);
tagSpas('analysis:negativeEmergency', [92]);
tagSpas('analysis:negativeDebuff', [1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 46, 47, 48, 49, 50, 146]);
tagSpas('analysis:defenseBeneficialPositive', [0]);
tagSpas('analysis:defenseBeneficial', [1, 34, 46, 47, 48, 49, 50, 69]);

const COMMON_CAPABILITIES: Record<string, boolean> = {
  spells: true,
  spellStrings: true,
  strings: true,
  gameStrings: true,
  zones: true,
  maps: true,
  skillCaps: true,
  baseStats: true,
  acMitigation: true,
  spellStacking: true,
  achievements: true,
  factions: true,
  alternateAdvancement: true,
  combatAbilities: true,
  lore: true,
  help: true,
  overseer: true,
  mercenaries: true,
  drakkin: true,
  playerCustomization: true,
  spellRequirements: true,
  historicalExpansions: true,
  characterCreationRules: true,
};

export const LIVE_CURRENT_PROFILE: LocalDataProfile = {
  schemaVersion: LOCAL_DATA_PROFILE_SCHEMA_VERSION,
  id: 'live-current',
  family: 'live',
  displayName: 'EverQuest Live: Shattering of Ro (current)',
  description: 'EverQuest Live client layout and game rules verified against Shattering of Ro in 2026-07.',
  schema: {
    spellFields: SPELL_FIELDS,
    classOrder: Object.keys(CLASSES).map(Number).sort((a, b) => a - b),
    unusableSpellLevels: [0, 254, 255],
    effectLocator: { mode: 'last-pipe-field', expectedColumn: 165 },
    dbStringTypes: DB_STRING_TYPES,
    targetTypes: TARGET_TYPES,
    resistTypes: RESIST_TYPES,
    spaOverrides: SPA_VALUE_KINDS,
    analysisSpaGroups: LIVE_ANALYSIS_SPA_GROUPS,
    skillNameOverrides: LIVE_SKILL_NAMES,
    mapDirectories: ['maps/Brewall', 'maps', 'Maps/Brewall', 'Maps', 'Brewall Maps'],
  },
  rules: {
    levelCap: 130,
    historicalLevelCaps: [
      { cap: 50, era: 'Classic' }, { cap: 60, era: 'Kunark/Velious' },
      { cap: 65, era: 'Planes of Power' }, { cap: 70, era: 'Omens of War' },
      { cap: 75, era: 'The Serpent\'s Spine' }, { cap: 80, era: 'Secrets of Faydwer' },
      { cap: 85, era: 'Seeds of Destruction' }, { cap: 90, era: 'House of Thule' },
      { cap: 95, era: 'Veil of Alaris' }, { cap: 100, era: 'Rain of Fear' },
      { cap: 105, era: 'The Broken Mirror' }, { cap: 110, era: 'Ring of Scale' },
      { cap: 115, era: 'Torment of Velious' }, { cap: 120, era: 'Terror of Luclin' },
      { cap: 125, era: 'Laurion\'s Song' }, { cap: 130, era: 'Shattering of Ro' },
    ],
    classes: CLASSES,
    classShortNames: CLASS_SHORT_NAMES,
    classTags: CLASS_TAGS,
    races: LIVE_RACES,
    inactiveRaces: {},
    raceAliases: { de: 6, he: 5, we: 4, hef: 7 },
    raceClasses: LIVE_RACE_CLASSES,
    raceBaseStats: LIVE_RACE_BASE_STATS,
    raceStartingCityIds: LIVE_STARTING_CITY_IDS,
    raceDeities: LIVE_RACE_DEITIES,
    deityStringIds: DEITY_STRING_IDS,
    raceDescriptionStringIds: RACE_DESCRIPTION_STRING_IDS,
    classDescriptionStringIds: CLASS_DESCRIPTION_STRING_IDS,
    statDescriptionStringIds: STAT_DESCRIPTION_STRING_IDS,
    raceFactionModifierIds: RACE_FACTION_MODIFIER_IDS,
    deityFactionModifierIds: DEITY_FACTION_MODIFIER_IDS,
      externalEnrichment: true,
    authoritativeMetadataSources: {
      levelCap: { strategy: 'profile', files: [] },
      activeClasses: { strategy: 'client-strings', files: ['dbstr_us.txt', 'spells_us.txt'] },
      activeRaces: { strategy: 'client-strings', files: ['dbstr_us.txt'] },
    },
    capabilities: COMMON_CAPABILITIES,
  },
  validation: {
    requiredFiles: ['spells_us.txt'],
    optionalFiles: {
      strings: ['dbstr_us.txt'],
      gameStrings: ['eqstr_us.txt'],
      spellStrings: ['spells_us_str.txt'],
      skillCaps: ['Resources/skillcaps.txt'],
      baseStats: ['Resources/basedata.txt'],
      acMitigation: ['Resources/ACMitigation.txt'],
      spellStacking: ['Resources/SpellStackingGroups.txt'],
      zones: ['Resources/ZoneNames.txt'],
      achievements: ['Resources/Achievements/AchievementsClient.txt'],
      factions: ['Resources/Faction/FactionBaseData.txt'],
      lore: ['Storyline'],
      help: ['Help'],
      overseer: ['Resources/OvrMiniClient.txt', 'Resources/OvrQstClient.txt'],
      drakkin: ['Resources/playercustomization.txt'],
      playerCustomization: ['Resources/playercustomization.txt'],
      spellRequirements: ['Resources/spellrequirementassociations.txt'],
    },
    minimumSpellFields: 166,
    requiredDbStringTypes: [5, 6, 11],
    minimumClassWindowCoverage: 0.99,
    minimumEffectCoverage: 0.9,
    minimumExpectedEffectColumnCoverage: 0.99,
  },
};

const LEGENDS_RACES: Record<number, string> = {
  1: 'Human', 2: 'Barbarian', 3: 'Erudite', 4: 'Wood Elf',
  5: 'High Elf', 6: 'Dark Elf', 7: 'Half Elf', 8: 'Dwarf',
  9: 'Troll', 10: 'Ogre', 11: 'Halfling', 12: 'Gnome',
  128: 'Iksar', 130: 'Kerran', 330: 'Froglok',
};

export const LEGENDS_2026_07_PROFILE: LocalDataProfile = {
  ...LIVE_CURRENT_PROFILE,
  id: 'legends-2026-07',
  family: 'legends',
  displayName: 'EverQuest Legends (2026-07)',
  description: 'EverQuest Legends profile verified after the 2026-07-06 spell layout update.',
  schema: {
    ...LIVE_CURRENT_PROFILE.schema,
    spellFields: { ...SPELL_FIELDS, CLASS_LEVEL_START: 36, CLASS_LEVEL_END: 51 },
    effectLocator: { mode: 'last-pipe-field', expectedColumn: 172 },
  },
  rules: {
    ...LIVE_CURRENT_PROFILE.rules,
    levelCap: 50,
    historicalLevelCaps: undefined,
    races: LEGENDS_RACES,
    inactiveRaces: { 522: 'Drakkin' },
    raceAliases: { de: 6, he: 5, we: 4, hef: 7 },
    // The client exposes active Loadouts but no reliable complete race/class,
    // deity, starting-stat, or starting-city matrix. Do not reuse Live rules.
    raceClasses: {},
    raceBaseStats: {},
    raceStartingCityIds: {},
    raceDeities: {},
    deityStringIds: {},
    raceDescriptionStringIds: {},
    classDescriptionStringIds: {},
    statDescriptionStringIds: {},
    raceFactionModifierIds: {},
    deityFactionModifierIds: {},
    externalEnrichment: false,
    authoritativeMetadataSources: {
      levelCap: { strategy: 'achievement-components', files: ['Resources/Achievements/AchievementComponentsClient.txt'] },
      activeClasses: { strategy: 'client-strings', files: ['dbstr_us.txt', 'spells_us.txt'] },
      activeRaces: { strategy: 'profile', files: ['Resources/Achievements/AchievementComponentsClient.txt'] },
    },
    capabilities: {
      ...COMMON_CAPABILITIES,
      overseer: false,
      mercenaries: false,
      drakkin: false,
      historicalExpansions: false,
      characterCreationRules: false,
    },
  },
  validation: {
    ...LIVE_CURRENT_PROFILE.validation,
    minimumSpellFields: 173,
  },
};

export const BUNDLED_PROFILES: Readonly<Record<string, LocalDataProfile>> = {
  [LIVE_CURRENT_PROFILE.id]: LIVE_CURRENT_PROFILE,
  [LEGENDS_2026_07_PROFILE.id]: LEGENDS_2026_07_PROFILE,
};

export const PROFILE_ALIASES: Readonly<Record<string, string>> = {
  live: LIVE_CURRENT_PROFILE.id,
  legends: LEGENDS_2026_07_PROFILE.id,
};

const TOP_LEVEL_KEYS = ['schemaVersion', 'id', 'family', 'displayName', 'description', 'extends', 'schema', 'rules', 'validation'];
const SCHEMA_KEYS = ['spellFields', 'classOrder', 'unusableSpellLevels', 'effectLocator', 'dbStringTypes', 'targetTypes', 'resistTypes', 'spaOverrides', 'analysisSpaGroups', 'skillNameOverrides', 'mapDirectories'];
const RULE_KEYS = ['levelCap', 'historicalLevelCaps', 'classes', 'classShortNames', 'classTags', 'races', 'inactiveRaces', 'raceAliases', 'raceClasses', 'raceBaseStats', 'raceStartingCityIds', 'raceDeities', 'deityStringIds', 'raceDescriptionStringIds', 'classDescriptionStringIds', 'statDescriptionStringIds', 'raceFactionModifierIds', 'deityFactionModifierIds', 'externalEnrichment', 'authoritativeMetadataSources', 'capabilities'];
const VALIDATION_KEYS = ['requiredFiles', 'optionalFiles', 'minimumSpellFields', 'requiredDbStringTypes', 'minimumClassWindowCoverage', 'minimumEffectCoverage', 'minimumExpectedEffectColumnCoverage'];
const EFFECT_LOCATOR_KEYS = ['mode', 'expectedColumn'];
const SPELL_FIELD_KEYS = Object.keys(SPELL_FIELDS);
const SPA_DEFINITION_KEYS = ['name', 'valueKind', 'secondaryKind', 'showMaximum', 'semanticTags'];
const METADATA_SOURCE_KEYS = ['strategy', 'files'];
const HISTORICAL_CAP_KEYS = ['cap', 'era'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertKnownKeys(value: unknown, keys: string[], path: string): void {
  if (!isRecord(value)) throw new Error(`${path} must be an object`);
  const unknown = Object.keys(value).filter(key => !keys.includes(key));
  if (unknown.length > 0) throw new Error(`${path} contains unknown field(s): ${unknown.join(', ')}`);
}

function mergeProfileValue(base: unknown, override: unknown): unknown {
  if (override === undefined) return base;
  if (Array.isArray(override)) return [...override];
  if (isRecord(base) && isRecord(override)) {
    const merged: Record<string, unknown> = { ...base };
    for (const [key, value] of Object.entries(override)) {
      merged[key] = mergeProfileValue(base[key], value);
    }
    return merged;
  }
  return override;
}

function assertNonEmptyString(value: unknown, path: string): asserts value is string {
  if (typeof value !== 'string' || value.trim().length === 0) throw new Error(`${path} must be a non-empty string`);
}

function assertBoolean(value: unknown, path: string): asserts value is boolean {
  if (typeof value !== 'boolean') throw new Error(`${path} must be a boolean`);
}

function assertInteger(value: unknown, path: string, minimum = 0): asserts value is number {
  if (!Number.isInteger(value) || (value as number) < minimum) throw new Error(`${path} must be an integer >= ${minimum}`);
}

function assertStringArray(value: unknown, path: string): asserts value is string[] {
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string')) throw new Error(`${path} must be an array of strings`);
}

function assertIntegerArray(value: unknown, path: string): asserts value is number[] {
  if (!Array.isArray(value) || value.some(item => !Number.isInteger(item))) throw new Error(`${path} must be an array of integers`);
}

function assertUnique(values: readonly unknown[], path: string): void {
  if (new Set(values).size !== values.length) throw new Error(`${path} must not contain duplicates`);
}

function assertNumericKeyedRecord(value: unknown, path: string): asserts value is Record<string, unknown> {
  if (!isRecord(value) || Object.keys(value).some(key => !/^\d+$/.test(key))) throw new Error(`${path} must be an object with numeric keys`);
}

function assertStringRecord(value: unknown, path: string): asserts value is Record<string, string> {
  if (!isRecord(value)) throw new Error(`${path} must be an object`);
  for (const [key, item] of Object.entries(value)) {
    if (!key || typeof item !== 'string' || item.trim().length === 0) throw new Error(`${path}.${key} must be a non-empty string`);
  }
}

function assertIntegerRecord(value: unknown, path: string): asserts value is Record<string, number> {
  if (!isRecord(value)) throw new Error(`${path} must be an object`);
  for (const [key, item] of Object.entries(value)) assertInteger(item, `${path}.${key}`);
}

function assertRatio(value: unknown, path: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) throw new Error(`${path} must be a number between 0 and 1`);
}

function assertSafeRelativePath(path: string): void {
  if (!path || /^([a-z]:|[\\/])/i.test(path) || path.split(/[\\/]/).includes('..')) {
    throw new Error(`Profile file path must be a safe relative path: ${path}`);
  }
}

export function validateResolvedProfile(profile: LocalDataProfile): void {
  if (!isRecord(profile)) throw new Error('Profile must be an object');
  if (profile.schemaVersion !== LOCAL_DATA_PROFILE_SCHEMA_VERSION) throw new Error(`Unsupported profile schemaVersion ${profile.schemaVersion}`);
  if (typeof profile.id !== 'string' || !/^[a-z0-9][a-z0-9._-]*$/.test(profile.id)) {
    throw new Error('Profile id must contain only lowercase letters, numbers, dot, underscore, or hyphen');
  }
  assertNonEmptyString(profile.family, 'profile.family');
  assertNonEmptyString(profile.displayName, 'profile.displayName');
  assertNonEmptyString(profile.description, 'profile.description');
  if (!isRecord(profile.schema)) throw new Error('profile.schema must be an object');
  if (!isRecord(profile.rules)) throw new Error('profile.rules must be an object');
  if (!isRecord(profile.validation)) throw new Error('profile.validation must be an object');

  assertInteger(profile.rules.levelCap, 'rules.levelCap', 1);
  assertBoolean(profile.rules.externalEnrichment, 'rules.externalEnrichment');
  if (profile.rules.historicalLevelCaps !== undefined) {
    if (!Array.isArray(profile.rules.historicalLevelCaps)) throw new Error('rules.historicalLevelCaps must be an array');
    const caps: number[] = [];
    for (let index = 0; index < profile.rules.historicalLevelCaps.length; index++) {
      const cap = profile.rules.historicalLevelCaps[index];
      if (!isRecord(cap)) throw new Error(`rules.historicalLevelCaps.${index} must be an object`);
      assertInteger(cap.cap, `rules.historicalLevelCaps.${index}.cap`, 1);
      assertNonEmptyString(cap.era, `rules.historicalLevelCaps.${index}.era`);
      caps.push(cap.cap);
    }
    assertUnique(caps, 'rules.historicalLevelCaps caps');
  }

  if (!isRecord(profile.schema.spellFields)) throw new Error('schema.spellFields must be an object');
  const fields = profile.schema.spellFields;
  for (const name of SPELL_FIELD_KEYS) assertInteger((fields as unknown as Record<string, unknown>)[name], `schema.spellFields.${name}`);
  const fieldIndexes = Object.values(fields);
  assertUnique(fieldIndexes, 'schema.spellFields column indexes');
  if (fields.CLASS_LEVEL_END < fields.CLASS_LEVEL_START) throw new Error('schema.spellFields.CLASS_LEVEL_END must not precede CLASS_LEVEL_START');

  assertIntegerArray(profile.schema.classOrder, 'schema.classOrder');
  assertUnique(profile.schema.classOrder, 'schema.classOrder');
  assertIntegerArray(profile.schema.unusableSpellLevels, 'schema.unusableSpellLevels');
  assertUnique(profile.schema.unusableSpellLevels, 'schema.unusableSpellLevels');
  if (!isRecord(profile.schema.effectLocator) || profile.schema.effectLocator.mode !== 'last-pipe-field') {
    throw new Error('Only the safe last-pipe-field effect locator is supported');
  }
  if (profile.schema.effectLocator.expectedColumn !== undefined) assertInteger(profile.schema.effectLocator.expectedColumn, 'schema.effectLocator.expectedColumn');
  assertIntegerRecord(profile.schema.dbStringTypes, 'schema.dbStringTypes');
  assertNumericKeyedRecord(profile.schema.targetTypes, 'schema.targetTypes');
  assertStringRecord(profile.schema.targetTypes as unknown as Record<string, string>, 'schema.targetTypes');
  assertNumericKeyedRecord(profile.schema.resistTypes, 'schema.resistTypes');
  assertStringRecord(profile.schema.resistTypes as unknown as Record<string, string>, 'schema.resistTypes');
  assertNumericKeyedRecord(profile.schema.skillNameOverrides, 'schema.skillNameOverrides');
  assertStringRecord(profile.schema.skillNameOverrides as unknown as Record<string, string>, 'schema.skillNameOverrides');
  assertStringArray(profile.schema.mapDirectories, 'schema.mapDirectories');
  assertUnique(profile.schema.mapDirectories, 'schema.mapDirectories');

  assertNumericKeyedRecord(profile.schema.spaOverrides, 'schema.spaOverrides');
  const valueKinds = new Set<EffectValueKind>(['flat', 'percent', 'perTick', 'spellReference', 'skillReference', 'itemReference', 'raw']);
  const secondaryKinds = new Set(['chancePercent', 'rateModifier', 'skillReference']);
  for (const [spa, definition] of Object.entries(profile.schema.spaOverrides)) {
    if (!isRecord(definition)) throw new Error(`schema.spaOverrides.${spa} must be an object`);
    if (typeof definition.name !== 'string') throw new Error(`schema.spaOverrides.${spa}.name must be a string`);
    if (definition.valueKind !== undefined && !valueKinds.has(definition.valueKind as EffectValueKind)) throw new Error(`schema.spaOverrides.${spa}.valueKind is invalid`);
    if (definition.secondaryKind !== undefined && !secondaryKinds.has(String(definition.secondaryKind))) throw new Error(`schema.spaOverrides.${spa}.secondaryKind is invalid`);
    if (definition.showMaximum !== undefined) assertBoolean(definition.showMaximum, `schema.spaOverrides.${spa}.showMaximum`);
    if (definition.semanticTags !== undefined) {
      assertStringArray(definition.semanticTags, `schema.spaOverrides.${spa}.semanticTags`);
      assertUnique(definition.semanticTags, `schema.spaOverrides.${spa}.semanticTags`);
    }
  }

  if (!isRecord(profile.schema.analysisSpaGroups)) throw new Error('schema.analysisSpaGroups must be an object');
  for (const [groupName, group] of Object.entries(profile.schema.analysisSpaGroups)) {
    assertNonEmptyString(groupName, 'schema.analysisSpaGroups key');
    if (!isRecord(group)) throw new Error(`schema.analysisSpaGroups.${groupName} must be an object`);
    for (const [label, spas] of Object.entries(group)) {
      assertNonEmptyString(label, `schema.analysisSpaGroups.${groupName} label`);
      assertIntegerArray(spas, `schema.analysisSpaGroups.${groupName}.${label}`);
      assertUnique(spas, `schema.analysisSpaGroups.${groupName}.${label}`);
    }
  }

  assertNumericKeyedRecord(profile.rules.classes, 'rules.classes');
  assertStringRecord(profile.rules.classes as unknown as Record<string, string>, 'rules.classes');
  const classIds = Object.keys(profile.rules.classes).map(Number).sort((a, b) => a - b);
  const classNames = Object.values(profile.rules.classes).map(name => name.trim().toLowerCase());
  assertUnique(classNames, 'rules.classes names');
  const width = fields.CLASS_LEVEL_END - fields.CLASS_LEVEL_START + 1;
  if (width !== profile.schema.classOrder.length || classIds.length !== profile.schema.classOrder.length) {
    throw new Error(`Class level window width ${width}, classOrder length ${profile.schema.classOrder.length}, and configured class count ${classIds.length} must match`);
  }
  if (profile.schema.classOrder.some(classId => !classIds.includes(classId))) throw new Error('schema.classOrder must contain every configured class ID exactly once');

  assertNumericKeyedRecord(profile.rules.classShortNames, 'rules.classShortNames');
  assertStringRecord(profile.rules.classShortNames as unknown as Record<string, string>, 'rules.classShortNames');
  if (classIds.some(classId => !profile.rules.classShortNames[classId])) throw new Error('rules.classShortNames must define every configured class');
  assertNumericKeyedRecord(profile.rules.classTags, 'rules.classTags');
  for (const [classId, tags] of Object.entries(profile.rules.classTags)) {
    if (!classIds.includes(Number(classId))) throw new Error(`rules.classTags.${classId} references an unknown class`);
    assertStringArray(tags, `rules.classTags.${classId}`);
    assertUnique(tags, `rules.classTags.${classId}`);
  }

  for (const [path, record, valueKind] of [
    ['rules.races', profile.rules.races, 'string'],
    ['rules.inactiveRaces', profile.rules.inactiveRaces, 'string'],
  ] as const) {
    assertNumericKeyedRecord(record, path);
    if (valueKind === 'string') assertStringRecord(record as unknown as Record<string, string>, path);
  }
  assertIntegerRecord(profile.rules.raceAliases, 'rules.raceAliases');
  for (const [path, record] of [
    ['rules.raceClasses', profile.rules.raceClasses],
    ['rules.raceBaseStats', profile.rules.raceBaseStats],
    ['rules.raceStartingCityIds', profile.rules.raceStartingCityIds],
  ] as const) {
    assertNumericKeyedRecord(record, path);
    for (const [key, values] of Object.entries(record)) {
      assertIntegerArray(values, `${path}.${key}`);
      if (path !== 'rules.raceBaseStats') assertUnique(values, `${path}.${key}`);
    }
  }
  assertNumericKeyedRecord(profile.rules.raceDeities, 'rules.raceDeities');
  for (const [key, values] of Object.entries(profile.rules.raceDeities)) {
    assertStringArray(values, `rules.raceDeities.${key}`);
    assertUnique(values, `rules.raceDeities.${key}`);
  }
  for (const [path, record] of [
    ['rules.deityStringIds', profile.rules.deityStringIds],
    ['rules.raceDescriptionStringIds', profile.rules.raceDescriptionStringIds],
    ['rules.classDescriptionStringIds', profile.rules.classDescriptionStringIds],
  ] as const) {
    assertNumericKeyedRecord(record, path);
    for (const [key, value] of Object.entries(record)) assertInteger(value, `${path}.${key}`);
  }
  assertIntegerRecord(profile.rules.statDescriptionStringIds, 'rules.statDescriptionStringIds');
  assertIntegerRecord(profile.rules.raceFactionModifierIds, 'rules.raceFactionModifierIds');
  assertIntegerRecord(profile.rules.deityFactionModifierIds, 'rules.deityFactionModifierIds');
  if (!isRecord(profile.rules.capabilities)) throw new Error('rules.capabilities must be an object');
  for (const [capability, enabled] of Object.entries(profile.rules.capabilities)) {
    assertNonEmptyString(capability, 'rules.capabilities key');
    assertBoolean(enabled, `rules.capabilities.${capability}`);
  }

  if (!isRecord(profile.rules.authoritativeMetadataSources)) throw new Error('rules.authoritativeMetadataSources must be an object');
  const metadataFiles: string[] = [];
  for (const [fact, source] of Object.entries(profile.rules.authoritativeMetadataSources)) {
    if (!isRecord(source) || !['profile', 'client-strings', 'achievement-components'].includes(String(source.strategy))) throw new Error(`rules.authoritativeMetadataSources.${fact}.strategy is invalid`);
    assertStringArray(source.files, `rules.authoritativeMetadataSources.${fact}.files`);
    metadataFiles.push(...source.files);
  }

  assertStringArray(profile.validation.requiredFiles, 'validation.requiredFiles');
  assertUnique(profile.validation.requiredFiles, 'validation.requiredFiles');
  if (!isRecord(profile.validation.optionalFiles)) throw new Error('validation.optionalFiles must be an object');
  const optionalFiles: string[] = [];
  for (const [capability, files] of Object.entries(profile.validation.optionalFiles)) {
    assertStringArray(files, `validation.optionalFiles.${capability}`);
    assertUnique(files, `validation.optionalFiles.${capability}`);
    optionalFiles.push(...files);
  }
  assertInteger(profile.validation.minimumSpellFields, 'validation.minimumSpellFields', 1);
  if (profile.validation.minimumSpellFields <= fields.CLASS_LEVEL_END) throw new Error('validation.minimumSpellFields must include the complete class level window');
  assertIntegerArray(profile.validation.requiredDbStringTypes, 'validation.requiredDbStringTypes');
  assertUnique(profile.validation.requiredDbStringTypes, 'validation.requiredDbStringTypes');
  assertRatio(profile.validation.minimumClassWindowCoverage, 'validation.minimumClassWindowCoverage');
  assertRatio(profile.validation.minimumEffectCoverage, 'validation.minimumEffectCoverage');
  assertRatio(profile.validation.minimumExpectedEffectColumnCoverage, 'validation.minimumExpectedEffectColumnCoverage');

  for (const path of [...profile.validation.requiredFiles, ...optionalFiles, ...metadataFiles, ...profile.schema.mapDirectories]) assertSafeRelativePath(path);
}

export function resolveBundledProfile(idOrAlias: string): LocalDataProfile | undefined {
  const id = PROFILE_ALIASES[idOrAlias] ?? idOrAlias;
  return BUNDLED_PROFILES[id];
}

export function parseCustomProfile(json: string): LocalDataProfile {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch (error) {
    throw new Error(`Custom profile is not valid JSON: ${(error as Error).message}`);
  }
  assertKnownKeys(raw, TOP_LEVEL_KEYS, 'profile');
  const input = raw as Record<string, unknown>;
  if (input.schema !== undefined) {
    assertKnownKeys(input.schema, SCHEMA_KEYS, 'profile.schema');
    const schema = input.schema as Record<string, unknown>;
    if (schema.spellFields !== undefined) assertKnownKeys(schema.spellFields, SPELL_FIELD_KEYS, 'profile.schema.spellFields');
    if (schema.effectLocator !== undefined) assertKnownKeys(schema.effectLocator, EFFECT_LOCATOR_KEYS, 'profile.schema.effectLocator');
    if (schema.spaOverrides !== undefined) {
      if (!isRecord(schema.spaOverrides)) throw new Error('profile.schema.spaOverrides must be an object');
      for (const [spa, definition] of Object.entries(schema.spaOverrides)) assertKnownKeys(definition, SPA_DEFINITION_KEYS, `profile.schema.spaOverrides.${spa}`);
    }
  }
  if (input.rules !== undefined) {
    assertKnownKeys(input.rules, RULE_KEYS, 'profile.rules');
    const rules = input.rules as Record<string, unknown>;
    if (rules.authoritativeMetadataSources !== undefined) {
      if (!isRecord(rules.authoritativeMetadataSources)) throw new Error('profile.rules.authoritativeMetadataSources must be an object');
      for (const [fact, source] of Object.entries(rules.authoritativeMetadataSources)) assertKnownKeys(source, METADATA_SOURCE_KEYS, `profile.rules.authoritativeMetadataSources.${fact}`);
    }
    if (rules.historicalLevelCaps !== undefined) {
      if (!Array.isArray(rules.historicalLevelCaps)) throw new Error('profile.rules.historicalLevelCaps must be an array');
      rules.historicalLevelCaps.forEach((cap, index) => assertKnownKeys(cap, HISTORICAL_CAP_KEYS, `profile.rules.historicalLevelCaps.${index}`));
    }
  }
  if (input.validation !== undefined) assertKnownKeys(input.validation, VALIDATION_KEYS, 'profile.validation');

  const baseId = typeof input.extends === 'string' ? input.extends : undefined;
  const base = baseId ? resolveBundledProfile(baseId) : undefined;
  if (baseId && !base) throw new Error(`Unknown bundled profile in extends: ${baseId}`);
  if (!base && (input.schema === undefined || input.rules === undefined || input.validation === undefined)) {
    throw new Error('A standalone custom profile must define schema, rules, and validation');
  }

  const withoutExtends = { ...input };
  delete withoutExtends.extends;
  const merged = mergeProfileValue(base ?? {}, withoutExtends) as LocalDataProfile;
  validateResolvedProfile(merged);
  if (resolveBundledProfile(merged.id)) throw new Error(`Custom profile id conflicts with bundled profile or alias: ${merged.id}`);
  return merged;
}

validateResolvedProfile(LIVE_CURRENT_PROFILE);
validateResolvedProfile(LEGENDS_2026_07_PROFILE);
