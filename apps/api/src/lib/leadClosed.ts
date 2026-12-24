import { LEAD_CLOSED_MESSAGE, isLeadClosed } from "@testron/shared";
import { MutationAuthorizationError } from "./mutationAuthorization.js";

/**
 * SPEC-0004-ADD-015: the closed-lead freeze. Every lead write path except adding a note and
 * uploading a file calls this inside its own transaction, on the lead it has just re-read there,
 * so a close that lands first always wins.
 */
export function assertLeadOpen(lead: { status: string }, field = "status") {
  if (isLeadClosed(lead.status)) {
    throw new MutationAuthorizationError(LEAD_CLOSED_MESSAGE, 409, field);
  }
}
