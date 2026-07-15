# Local game-data profiles

Local client files are not a stable public API. `everquest-mcp` therefore resolves a versioned profile before using positional spell columns, DB-string type IDs, SPA semantics, or game rules.

## Bundled profiles

| Stable selector | Current profile | Family | Level cap | Notes |
|---|---|---|---:|---|
| `live` | `live-current` | EverQuest Live: Shattering of Ro | 130 | Class columns 36–51, effects at column 165 |
| `legends` | `legends-2026-07` | EverQuest Legends | 50 | Class columns 36–51, effects at column 172, Kerran active, Drakkin inactive, no Live web enrichment |

The aliases are stable and will move to a newer compatible bundled profile when one is added. Use the exact ID when a deployment must remain pinned.

The implementation is based on upstream `everquest-mcp` main at [`ecf7e22`](https://github.com/ArtSabintsev/everquest-mcp/commit/ecf7e22c515e697bea3026d5c852c44142fdb874). The bundled Legends schema incorporates the class-column correction verified by the EQL reference implementation in [`322e95f`](https://github.com/ArtSabintsev/everquest-legends-mcp/commit/322e95fc0da4d776501ba52a1cb6d7101847346d).

## Selection

- `EQ_GAME_PATH` points to the game installation.
- `EQ_GAME_PROFILE=auto|live|legends|<exact-profile-id>` selects a bundled profile. The default is `auto`.
- `EQ_GAME_PROFILE_FILE=<absolute JSON path>` selects a custom profile and takes precedence over `EQ_GAME_PROFILE`.

Automatic selection scans the complete spell file and checks required files, row widths, the class-level window, usable/unusable level distributions, effect-slot coverage, expected effect columns, DB-string data sets, product markers, level-cap evidence, and optional feature files. It fails closed if no profile or more than one semantic family remains plausible. File hashes are provenance only and do not decide compatibility.

Metadata strategies distinguish discovered client labels/evidence from verified profile facts. The Legends playable cap is checked against the locally installed achievement-component records, while the profile retains facts such as the verified playable-race set that are not safely inferable from the headerless client data.

Combined searches honor the profile's enrichment policy. Live may enrich local spell and zone records from community sites; Legends and custom non-Live profiles do not. Source-specific Allakhazam, Lucy, EQResource, and similar tools remain registered, but those sites describe EverQuest Live and are not treated as EQL authorities.

Run the read-only diagnostic before enabling an updated installation:

```sh
EQ_GAME_PATH=/path/to/EverQuest npm run localdata:validate
```

Useful options are `--game-dir <path>`, `--profile <id>`, `--profile-file <absolute-path>`, `--hashes`, and `--json`. The report lists matching profiles, candidate class windows, observed effect columns, failed invariants, capability availability, and a suggested override.

## Custom profile contract

Custom profiles are declarative JSON. They may extend one bundled profile and replace individual values:

```json
{
  "schemaVersion": 1,
  "id": "my-legends-patch",
  "family": "custom",
  "displayName": "My Legends patch",
  "description": "Client layout verified on a private test install",
  "extends": "legends-2026-07",
  "schema": {
    "spellFields": {
      "CLASS_LEVEL_START": 37,
      "CLASS_LEVEL_END": 52
    },
    "effectLocator": {
      "mode": "last-pipe-field",
      "expectedColumn": 173
    },
    "dbStringTypes": {
      "RESIST_TYPE": 77
    },
    "spaOverrides": {
      "85": {
        "name": "Trigger Spell",
        "valueKind": "spellReference",
        "secondaryKind": "chancePercent"
      }
    },
    "analysisSpaGroups": {
      "getSpellProcEffectAnalysis": {
        "Trigger Spell": [85]
      }
    }
  },
  "rules": {
    "levelCap": 50,
    "externalEnrichment": false,
    "capabilities": {
      "overseer": false
    }
  },
  "validation": {
    "minimumSpellFields": 174,
    "minimumClassWindowCoverage": 0.99,
    "minimumEffectCoverage": 0.9,
    "minimumExpectedEffectColumnCoverage": 0.99
  }
}
```

Top-level fields are `schemaVersion`, `id`, `family`, `displayName`, optional `description`, optional `extends`, `schema`, `rules`, and `validation`.

- `schema` contains `spellFields`, `classOrder`, `unusableSpellLevels`, `effectLocator`, `dbStringTypes`, `targetTypes`, `resistTypes`, `spaOverrides`, `analysisSpaGroups`, `skillNameOverrides`, and `mapDirectories`.
- SPA `valueKind` is one of `flat`, `percent`, `perTick`, `spellReference`, `skillReference`, `itemReference`, or `raw`. Optional `secondaryKind` is `chancePercent`, `rateModifier`, or `skillReference`. Declarative `semanticTags` drive derived heal, damage, control, utility, pet, and similar analyses, so a custom profile can move a meaning to a different numeric SPA without code changes.
- `rules` contains the level cap, historical caps, active class/race catalogs, inactive races, character-creation fallbacks, faction modifier fallbacks, declarative `authoritativeMetadataSources`, capability declarations, and `externalEnrichment` policy.
- `validation` contains `requiredFiles`, capability-to-optional-file declarations, `minimumSpellFields`, `requiredDbStringTypes`, and minimum coverage ratios for the class window, effect encoding, and expected effect column.

Unknown fields, unsafe paths, invalid or duplicate column mappings, unsupported locator behavior, malformed class windows, duplicate unusable values, invalid SPA encodings, and IDs that conflict with bundled profiles or aliases are rejected. Executable code and regular-expression behavior are not part of the format. Numeric values that lack a verified mapping are retained as numeric IDs.

## Maintainer smoke procedure

1. Build the current upstream branch and run `npm test`.
2. Run `npm run localdata:validate -- --game-dir <live-install> --hashes` and confirm exactly `live-current` matches, the class window is 36–51, the effect column is 165, and the cap is 130.
3. Run the same command against EQL and confirm exactly `legends-2026-07` matches, the class window is 36–51, the effect column is 172, and the cap is 50 in `get_local_data_status`.
4. Check an EQL spell from every class and an unknown SPA. Spell references must resolve through the parsed spell index; unknown values must remain numeric.
5. Exercise a missing feature such as Overseer and confirm the response says it is unsupported instead of returning an empty result.
6. Confirm combined spell and zone searches do not contain Allakhazam/Live enrichment under the Legends profile.
7. Save a fresh snapshot, patch the client, validate again, and compare aggregate counts/distributions only when profile ID and schema signature still match.

Real client files and snapshots are validation inputs and must not be committed. The automated fixtures are fabricated and copyright-safe.
