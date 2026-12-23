/**
 * SPEC-0001-ADD-002 (CHG-000053): a chosen password must not start or end with whitespace.
 * Sign-in compares the password exactly as typed, so a saved password must be stored exactly as
 * typed too. Before this rule the profile and user-update routes trimmed it silently, which made
 * " secret123" unusable and turned an all-spaces password into "no change" reported as success.
 */
export const PASSWORD_EDGE_SPACE_MESSAGE = "Remove the space at the start or end";

export function hasEdgeWhitespace(value: string): boolean {
  return value !== value.trim();
}
