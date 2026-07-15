#!/usr/bin/env node

import { resolve } from 'path';
import { BUNDLED_PROFILES } from '../sources/localdata-profiles.js';
import { inspectLocalDataStructure, resolveLocalDataContext } from '../sources/localdata-context.js';

function option(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

const gamePath = resolve(option('--game-dir') ?? process.env.EQ_GAME_PATH ?? '.');
const requestedProfile = option('--profile');
const profileFile = option('--profile-file') ?? process.env.EQ_GAME_PROFILE_FILE;
const includeHashes = process.argv.includes('--hashes');
const asJson = process.argv.includes('--json');

try {
  const inspection = inspectLocalDataStructure(gamePath);
  const candidateIds = requestedProfile ? [requestedProfile] : Object.keys(BUNDLED_PROFILES);
  const candidates = profileFile
    ? [resolveLocalDataContext({ gamePath, profileFile: resolve(profileFile), includeHashes })]
    : candidateIds.map(profile => resolveLocalDataContext({ gamePath, requestedProfile: profile, profileFile: '', includeHashes }));
  const structuralMatches = candidates.filter(candidate => candidate.diagnostics.status === 'valid');
  const automatic = !profileFile && !requestedProfile
    ? resolveLocalDataContext({ gamePath, requestedProfile: 'auto', profileFile: '', includeHashes })
    : undefined;
  const matches = automatic
    ? automatic.diagnostics.status === 'valid'
      ? candidates.filter(candidate => candidate.profile.id === automatic.profile.id)
      : []
    : structuralMatches;
  const report = {
    gamePath,
    inspection,
    automaticSelection: automatic ? {
      status: automatic.diagnostics.status,
      profileId: automatic.profile.id,
      evidence: automatic.diagnostics.autoEvidence,
      failures: automatic.diagnostics.checks.filter(check => !check.passed && check.severity === 'error'),
    } : undefined,
    structurallyMatchingProfiles: structuralMatches.map(candidate => candidate.profile.id),
    matchingProfiles: matches.map(candidate => candidate.profile.id),
    suggestedOverride: matches.length === 1 ? `EQ_GAME_PROFILE=${matches[0].profile.id}` : undefined,
    candidates: candidates.map(candidate => ({
      id: candidate.profile.id,
      family: candidate.profile.family,
      status: candidate.diagnostics.status,
      schemaSignature: candidate.diagnostics.schemaSignature,
      capabilities: candidate.diagnostics.capabilities,
      failedInvariants: candidate.diagnostics.checks.filter(check => !check.passed),
      fileHashes: candidate.diagnostics.fileHashes,
    })),
  };

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`Local data validation: ${gamePath}`);
    console.log(`Inspected spell rows: ${inspection.sampledRows}`);
    console.log(`Field counts: ${Object.entries(inspection.fieldCountDistribution).map(([count, rows]) => `${count} (${rows} rows)`).join(', ') || 'none'}`);
    console.log(`Candidate class windows: ${inspection.candidateClassWindows.map(window => `${window.start}-${window.end} (${(window.numericRatio * 100).toFixed(0)}%)`).join(', ') || 'none'}`);
    console.log(`Effect columns: ${Object.entries(inspection.effectColumns).map(([column, rows]) => `${column} (${rows} rows)`).join(', ') || 'none'}`);
    console.log('');
    for (const candidate of report.candidates) {
      console.log(`${candidate.id}: ${candidate.status} [${candidate.schemaSignature}]`);
      for (const failure of candidate.failedInvariants) console.log(`  - ${failure.severity}: ${failure.detail}`);
    }
    console.log('');
    if (automatic) console.log(`Automatic selection: ${automatic.diagnostics.status} (${automatic.profile.id}) — ${automatic.diagnostics.autoEvidence.join('; ') || 'no family evidence'}`);
    console.log(`Structurally matching profiles: ${report.structurallyMatchingProfiles.join(', ') || 'none'}`);
    console.log(`Matching profiles: ${report.matchingProfiles.join(', ') || 'none'}`);
    if (report.suggestedOverride) console.log(`Suggested override: ${report.suggestedOverride}`);
    else if (report.matchingProfiles.length > 1) console.log('Selection is ambiguous; choose an exact profile or provide a custom profile file.');
  }
  process.exitCode = matches.length === 1 ? 0 : 1;
} catch (error) {
  console.error(`Local data validation failed: ${(error as Error).message}`);
  process.exitCode = 1;
}
