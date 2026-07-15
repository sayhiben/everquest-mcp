# EverQuest Legends local-data validation

This project treats the installed EverQuest Legends client as the primary data
source. Online EverQuest databases are not evidence that a Legends value is
correct.

## Current finding

The locally installed build inspected on July 14, 2026 is structurally compatible
with the server's basic spell reader:

- `spells_us.txt` contains 73,960 nonblank records.
- Every record contains exactly 173 caret-delimited fields.
- Every record has a valid numeric ID and nonempty name.
- 71,224 records contain compact spell-effect data.
- The parser loads all 73,960 records, plus all 73,960 cast-message records.
- All 17 expected local inputs or directories checked by the probe are present.

This establishes that the server can physically read this build. It does not
certify every hardcoded field or value mapping.

## Locally demonstrated corrections

The first probe found semantic errors even though parsing succeeded:

- SPA 59 was labeled `Infravision`. Local spell descriptions consistently show it
  is `Damage Shield` (for example, `Inferno Shield`).
- SPA 87 was labeled `Damage Shield`. Local descriptions show it is
  `Magnification` (for example, `Glimpse`).
- Target types 51 and 52 were shown as unknown. The local UI string table names
  these `Single Friendly (or Self)` and `Single Friendly (or Target's Target)`.

Those mappings and damage-shield analysis references have been corrected and are
covered by golden checks. These findings also demonstrate why record count and
field count alone are insufficient.

## Run the local probe

The machine-specific `.eql-local.json` is ignored by Git and is already configured
on this PC. On another machine, copy `.eql-local.example.json` and update the path.

```powershell
npm run probe:eql
```

Use the strict version in a local test workflow:

```powershell
npm run test:eql
```

To start the built MCP server with the local Legends path:

```powershell
npm run build
npm run start:eql
```

The probe is read-only. It inventories expected inputs, scans every spell record,
reports fixed-field and mapping coverage, and compares raw records with MCP output
using `validation/eql-golden-spells.json`.

## What is plausible now

The strongest current candidate is a restricted capability: local spell lookup
for fields covered by client-verified golden tests. IDs, names, fixed timing and
cost fields, class levels, local descriptions, messages, and compact raw effects
are being extracted successfully for the initial samples.

The entire spell-analysis surface is not yet certified. The file uses target-type
IDs that remain unmapped, and a named SPA can still have the wrong hardcoded name.
Analyses that select spells by SPA are especially sensitive: a wrong mapping can
return convincing but incorrect rankings and class profiles.

Static files also do not say whether a record is enabled, obtainable, appropriate
to the current Legends progression stage, or compatible with Legends multiclass
rules. Those require a separate Legends availability model or checks performed in
the running client.

## Next validation work

Grow the golden set to 10-20 spells verified in the client. Include direct damage,
healing, buffs, debuffs, damage shields, recourses, unusual target types, stacking,
and spells whose Legends class or level differs from ordinary EverQuest. For each
spell, record the client-displayed cost, cast/recast time, duration, target, class
level, and effect meaning. A broad compatibility claim should wait until that set
passes and the unmapped target types relevant to player spells are resolved.
