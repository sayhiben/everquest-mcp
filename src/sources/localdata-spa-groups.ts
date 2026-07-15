// Profile-owned SPA groupings used by derived local spell analyses.
//
// Keeping these mappings with the bundled profile data means a custom profile can
// replace an analysis group when a game version assigns different SPA semantics.
export const LIVE_ANALYSIS_SPA_GROUPS: Record<string, Record<string, number[]>> = {
  getClassOffensiveProfile: {
    'Direct Damage': [0], DoT: [0], Slow: [11], 'Debuff AC': [1],
    'Debuff ATK': [2], 'Debuff STR': [4], Snare: [3], Root: [99],
    Stun: [21], Mez: [31, 74], Charm: [22], Fear: [23], Blind: [20],
    Silence: [96], 'Mana Drain': [15], 'Damage Shield': [87], Proc: [85],
  },
  getClassEmergencyAbilityAnalysis: {
    'Feign Death': [68], 'Gate/Teleport': [26, 43, 82, 100], Invisibility: [12],
    'Absorb/Rune': [54, 55, 170, 179], 'Cure/Dispel': [36, 77, 145],
    'Fade/Aggro Drop': [92],
  },
  getClassDefensiveProfile: {
    'Rune/Absorb': [55, 54, 63, 97], Heal: [0], 'HP Regen': [34, 69],
    'AC Buff': [1], 'Fire Resist': [46], 'Cold Resist': [47], 'Poison Resist': [48],
    'Disease Resist': [49], 'Magic Resist': [50], 'Damage Shield': [87, 89],
    Cure: [36, 77], 'Fade/Aggro': [92, 68], 'Root/Snare': [99, 3],
    Stun: [21], Mez: [31, 74], Fear: [23],
  },
  getClassSpellEffectDiversity: {
    'Damage/HP': [0, 79, 98, 101, 104], 'Stats (STR-CHA)': [4, 5, 6, 7, 8, 9, 10],
    Resists: [46, 47, 48, 49, 50, 146], Regen: [34, 35, 108, 137, 144],
    'Crowd Control': [21, 22, 23, 31, 58, 74, 76, 94, 99],
    Defense: [1, 54, 55, 170, 179, 130, 132, 133, 134],
    Offense: [2, 11, 85, 119, 120, 130, 136, 184, 202],
    Utility: [12, 25, 26, 43, 57, 68, 80, 81, 82, 86, 91],
  },
  getClassPetSpellProfile: {
    'Summon Pet': [33, 45, 72], Charm: [22],
    'Pet Buff': [167, 180, 181, 182, 183, 196, 197, 225, 276, 277, 319, 322, 386, 460],
    'Pet Heal': [205], 'Pet Shield': [105], Familiar: [109],
  },
  getClassUtilitySpellComparison: {
    Resurrect: [80],
    'Gate/Teleport': [26, 43, 82, 100],
    'Summon Player': [81],
    'Summon Corpse': [91],
    'Bind Affinity': [25],
    Invisibility: [12],
    Levitate: [57],
    'Water Breathing': [14],
    'See Invisible': [13],
    'Dispel Magic': [36],
    Cure: [77, 145],
    Illusion: [86],
    'Feign Death': [68],
    'Pacify/Calm': [18, 76],
    Identify: [30],
    'Mana Regen': [35],
    'HP Regen': [34],
    'Damage Shield': [87],
    Haste: [11],
  },
  getSpellProcEffectAnalysis: {
    'Spell Proc': [85], 'Melee Proc': [119], 'Range Proc': [120], 'Proc Rate Modifier': [139],
  },
  getClassDebuffProfile: {
    'Slow (Attack Speed)': [147],
    'Haste Reduction': [11],
    'AC Debuff': [1],
    'ATK Debuff': [2],
    'Stat Debuff (STR/DEX/AGI/STA/INT/WIS/CHA)': [4, 5, 6, 7, 8, 9, 10],
    'Resist Debuff (Fire/Cold/Magic/Poison/Disease/Corruption)': [46, 47, 48, 49, 50, 146],
    Snare: [31], Blind: [20], Silence: [162],
    'Aggro Increase': [114],
    'Spell Casting Speed Debuff': [127],
    'Fragile (Increase Dmg Taken)': [160, 117],
  },
  getClassTauntAggroProfile: {
    'Adjust Aggro': [92], 'Aggro Lock': [114], 'AE Taunt': [125], Taunt: [138], Hate: [158],
  },
  getSpellSummonAnalysis: {
    'Summon Pet': [33, 45, 72], 'Summon Item': [32], 'Summon Player': [81],
    'Summon Corpse': [91], 'Summon Familiar': [109],
  },
  getClassRegenProfile: {
    'HP Regen': [34, 144], 'Mana Regen': [35], 'Endurance Regen': [108, 137],
  },
  getSpellDamageShieldProfile: {
    'Damage Shield': [87], 'Reverse DS': [89], 'Reverse Damage Shield': [111],
  },
  getSpellRuneAbsorbProfile: {
    Stoneskin: [54], 'Damage Absorb': [55], 'Absorb Magic Damage': [63],
    'Absorb Rune': [170], 'Absorb Damage': [179],
  },
  getClassCureSpellProfile: {
    'Dispel Magic': [36], 'Dispel Detrimental': [77], 'Cure Corruption': [145], Curse: [116],
  },
  getClassTransportProfile: {
    'Movement Speed': [3], Invisibility: [12], 'Water Breathing': [14],
    'Bind Affinity': [25], Gate: [26], Levitate: [57],
  },
  getClassResistDebuffProfile: {
    'Fire Resist': [46], 'Cold Resist': [47], 'Poison Resist': [48],
    'Disease Resist': [49], 'Magic Resist': [50], 'Corruption Resist': [146], 'Resist All': [349],
  },
  getClassManaRecoveryProfile: {
    Mana: [15], 'Mana Regen': [35], 'Transfer Mana': [88], 'Mana/HP Return': [115],
    'Max Mana': [163], 'Mana Regen from Spells': [267], 'Max Mana Mod': [270],
    'Max Mana 2': [274], 'Max Mana Increase': [336], 'Mana Drain': [404], Mana2: [412],
    'Mana Absorb': [469],
  },
  getClassSpellFocusProfile: {
    'Spell Haste': [127], 'Spell Duration Increase': [128], 'Spell Duration Decrease': [129],
    'Twincast Chance': [140], 'Spell Crit Chance': [200], 'Spell Crit Damage': [203],
    'DoT Damage': [218], 'Heal Amount': [219], 'Heal Amount2': [220], 'Nuke Damage': [221],
    'Increase Damage': [250], 'Crit DoT Damage': [341], 'Crit Heal': [342],
    'Crit Spell Damage': [373], 'Critical Heal Chance': [374], 'Crit HoT Chance': [376],
    'Crit HoT Amount': [377], 'Crit Spell2': [384], 'Spell Damage': [413], 'Increase Healing': [414],
  },
  getClassMeleeCombatProfile: {
    Strikethrough: [130], 'Primary Melee Double': [173], 'Parry Chance': [176],
    'Dodge Chance': [177], 'Riposte Chance': [178], Accuracy: [184], Headshot: [185],
    'Slay Undead': [187], 'Double Riposte': [189], 'Frontal Backstab Chance': [192],
    'Chaotic Stab': [193], 'Shield Block Chance': [194], 'Melee Crit Chance': [202],
    'Triple Backstab': [210], 'Triple Attack': [255], 'Dual Wield': [345],
    'Double Attack': [346], 'Melee Flurry': [380], 'Flurry Chance': [385],
    'Triple Attack Chance': [423], 'Double Attack Chance': [475],
  },
  getClassStatBuffProfile: {
    STR: [4], DEX: [5], AGI: [6], STA: [7], INT: [8], WIS: [9], CHA: [10], 'Stats Cap': [259],
  },
  getClassLifetapProfile: {
    HP: [0], 'Max HP': [69], 'HP Limit': [79], 'Reduce Target HP %': [98],
    'HP Change': [101], 'Max HP Change': [104], 'Max HP Mod': [269], 'Max HP 2': [273],
    'Max HP Increase': [335], 'Lifetap from Weapon': [347], 'HP Change per Tick': [353],
  },
  getClassAggroManagementProfile: {
    'Adjust Aggro': [92], Aggro: [114], 'AE Taunt': [125], Taunt: [138], Hate: [158],
    'AE Hate': [365], 'Spell Hate': [366], 'Improved Taunt': [485],
  },
  getClassEnduranceProfile: {
    'Stamina/Endurance': [24], Endurance: [107], 'Endurance Regen': [108, 137],
    'Max Endurance': [165], 'Endurance Burn': [252], 'Endurance Regen from Spells': [268],
    'Max Endurance Mod': [271], 'Max Endurance 2': [275], 'Worn Endurance Regen': [367],
    'Endurance Drain': [405], 'Endurance Absorb': [454, 470],
  },
  getClassSkillModifierProfile: {
    'Skill Damage': [136], 'Skill Damage Mod': [174], 'Skill Damage Mod2': [175],
    'Increase Skill Damage': [188], 'Archery Damage Mod': [207], 'Offhand Damage Mod': [208],
    'Increase Archery': [216], 'Skill Attack': [297], 'Skill Accuracy Mod': [298],
    'Archery Damage': [302], 'Skill Specialization': [354], 'Reduce Skill Timer': [359],
    'Reduce Combat Skill Timer': [361], 'Skill Min Damage Mod': [402],
    'Skill Base Damage Mod': [434], 'Skill Min Damage2': [442],
  },
  getClassSongModifierProfile: {
    'Song DoT': [150], 'Song DoT2': [151], 'Bard AE DoT': [164], 'Add Singing Mod': [212],
    'Song Mod Cap': [213], 'Increase Singing': [217], 'Instrument Mod': [348],
    'Song Range': [358], 'Song AOE': [360],
  },
  getClassACAttackProfile: {
    AC: [1], ATK: [2], 'AC Soft Cap': [171], 'AC vs Type': [272], 'Melee Damage Amt': [328],
    'Base Damage Adj': [351], 'Base Damage': [408], AC2: [411], 'Worn Attack Cap': [424],
    'Worn Attack': [468],
  },
  getClassHasteSlowProfile: { 'Melee Haste': [11], Slow: [147], 'Pet Haste': [167] },
  getClassDeathSaveProfile: {
    'Feign Death': [68], 'Shroud of Stealth': [195], 'Max Negative HP': [264], DeathSave: [265],
    'Fake Death': [333], 'Feign Death Chance': [389], Fade: [439],
  },
  getClassResistBuffProfile: {
    'Fire Resist (Mirrored)': [42], 'Fire Resist': [46], 'Cold Resist': [47],
    'Poison Resist': [48], 'Disease Resist': [49], 'Magic Resist': [50], 'Resist Adj': [93],
    'Corruption Resist': [146], 'Resist All': [349],
  },
  getClassHPRegenProfile: {
    'HP Regen': [34], 'HP Regen Per Tick': [144], 'HP Regen from Spells': [266],
    'Worn Regen': [356], 'Worn HP Regen Cap': [399],
  },
  getClassMovementProfile: {
    'Movement Speed': [3], 'Water Breathing': [14], Snare: [31], Transport: [43],
    Levitate: [57], 'Teleport Zone': [82], Teleport: [100], Shrink: [153],
  },
  getClassDamageShieldProfile: {
    'Damage Shield': [87], 'Reverse Damage Shield': [89], 'Reverse DS Debuff': [111],
    'Spell Damage Shield': [304], 'Block DS': [317],
  },
  getClassStunMezProfile: {
    Stun: [21], Mesmerize: [74], Calm: [76], 'Add Stun Resist': [110],
    'Stun Resist': [131], 'AE Stun Resist': [190], 'Stun Resist 2': [191],
    'Shield Bash Stun': [201],
  },
  getClassSpellFocusLimitProfileFocus: {
    'Spell Haste': [127], 'Spell Duration Increase': [128], 'Spell Duration Decrease': [129],
    'Mitigate Melee Damage': [132], 'Mitigate Spell Damage': [133], 'Twincast Chance': [140],
    'Absorb Rune': [170], 'Spell Crit Chance': [200], 'Melee Crit Chance': [202],
    'Spell Crit Damage': [203], 'DoT Damage': [218], 'Heal Amount': [219],
    'Nuke Damage': [221], 'Increase Damage': [250], 'Improved Spell Effect': [289],
  },
  getClassSpellFocusLimitProfileLimit: {
    'Limit: Detrimental': [226], 'Limit: Beneficial': [227], 'Limit: Spell Type': [228],
    'Limit: Min Mana': [229], 'Limit: Spell Class': [230], 'Limit: Spell Subclass': [231],
    'Limit: Combat Skills': [232, 293], 'Limit: Non-Combat Skills': [233],
    'Limit: Spell Group': [253], 'Limit: Min Level': [286], 'Limit: Max Level': [287],
    'Limit: Cast Time': [288], 'Limit: Spell': [290], 'Limit: Min Duration': [291],
    'Limit: Effect': [292], 'Limit: Target': [294], 'Limit: Mana Min': [295, 310],
    'Limit: Mana Max': [296], 'Limit: Mana Max 2': [309], 'Limit: Max Level 2': [311],
    'Limit: Resist Min': [312], 'Limit: Resist Max': [313],
  },
  getClassCharmFearProfile: {
    Charm: [22], Fear: [23], 'Group Fear Immunity': [123], 'Charm Immunity': [172],
  },
  getClassCritProfile: {
    'Crit HoT': [169], 'Primary Melee Double': [173], 'Spell Crit Chance': [200],
    'Melee Crit Chance': [202], 'Spell Crit Damage': [203], 'Pet Melee Crit Damage': [209],
    'Triple Attack': [255], 'Pet Flurry': [276], 'Pet Crit': [277], 'Frenzied Devastation': [321],
  },
  getClassAvoidanceProfile: {
    Strikethrough: [130], 'Parry Chance': [176], 'Dodge Chance': [177], 'Riposte Chance': [178],
    Accuracy: [184], 'Double Riposte': [189], 'Shield Block Chance': [194],
    'Dodge Chance 2': [204], 'Combat Stability': [211], 'All Avoidance': [222],
    'Accuracy Mod': [279], 'Block Behind': [307], 'Double Melee Round': [308],
  },
  getClassSpecialAttackProfile: {
    Rampage: [124], Headshot: [185], 'Slay Undead': [187], 'Frontal Backstab Chance': [192],
    'Chaotic Stab': [193], 'Backstab from Front': [198], 'Triple Backstab': [210],
    'Headshot Damage': [280], 'Assassinate Damage': [281], 'Finishing Blow Damage': [282],
    'Secondary Bash': [303], 'AE Melee': [320],
  },
  getClassVisibilityProfile: {
    Invisibility: [12], 'See Invisible': [13], Ultravision: [28], Infravision: [29],
    'Detect Undead': [51], 'Detect Summoned': [52], 'Detect Animals': [53],
    'True North': [56], Divination: [66], 'Bind Sight': [73],
  },
  getClassSilenceAmnesiaProfile: {
    'Restrict Spell School': [84], Amnesia: [95], Screech: [112], Silence: [162],
  },
  getClassProcProfile: {
    'Spell Proc': [85], 'Melee Proc': [119], 'Range Proc': [120], 'Proc Rate Modifier': [139],
    'Spell Proc 2': [256], 'Sympathetic Proc': [258],
  },
  getClassMaxHPManaProfile: {
    'Max HP': [69], 'HP Limit': [79], 'Max HP Change': [104], 'Max Mana Change': [106],
    'Max Mana': [163], 'Max HP Mod %': [269], 'Max Mana Mod %': [270],
    'Max HP 2': [273], 'Max Mana 2': [274], 'Max Endurance': [275],
  },
  getClassSpellScalingAnalysis: {
    'HP Change': [0], 'HP Increase': [79], 'Max Mana Increase': [69], AC: [2],
    'Disease Counter': [35], 'Poison Counter': [36], 'AC (Debuff)': [1],
  },
  getClassIllusionProfile: { Illusion: [58], 'Spell Proc (Illusion)': [85] },
  getClassSummonProfile: {
    'Summon Item': [32], 'Summon Pet': [33], 'Call of Hero': [38], 'Summon Corpse': [106],
    'Summon to Bind': [108], 'Summon Companion': [109], 'Summon Target': [150],
    'Summon Familiar': [151], 'Summon Horse': [152],
  },
  getClassRootSnareProfile: { Root: [30], Snare: [31], 'Root (SPA 99)': [99] },
  getClassDispelProfile: {
    'Cancel Magic': [27], 'Dispel Magic': [36], 'Cure Curse': [116],
    'Cure Disease': [35], 'Cure Poison': [40], 'Cure Blind': [41],
  },
  getClassResistProfile: {
    'Fire Resist': [46], 'Cold Resist': [47], 'Poison Resist': [48],
    'Disease Resist': [49], 'Magic Resist': [50],
  },
};
