export interface LocalDataSnapshotIdentity {
  version?: number;
  profileId?: string;
  schemaSignature?: string;
}

export const LOCAL_DATA_SNAPSHOT_VERSION = 2;

export function getSnapshotCompatibilityIssue(
  snapshot: LocalDataSnapshotIdentity,
  currentProfileId: string,
  currentSchemaSignature: string,
): string | undefined {
  if (snapshot.version !== LOCAL_DATA_SNAPSHOT_VERSION || !snapshot.profileId || !snapshot.schemaSignature) {
    return 'The saved baseline is a legacy or unidentifiable version-1 snapshot. It was left untouched; save a new baseline before comparing updates.';
  }
  if (snapshot.profileId !== currentProfileId) {
    return `The saved baseline uses profile ${snapshot.profileId}, but the current installation uses ${currentProfileId}. Cross-profile comparisons are refused.`;
  }
  if (snapshot.schemaSignature !== currentSchemaSignature) {
    return `The saved baseline schema signature (${snapshot.schemaSignature}) differs from the current validated schema (${currentSchemaSignature}). Save a new baseline after verifying the profile.`;
  }
  return undefined;
}
