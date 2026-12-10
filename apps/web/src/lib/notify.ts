/**
 * FE-DS.2B (item 10): a thin, consistent wrapper over the already-installed `sonner` dependency
 * — a single place every future feature calls into, instead of importing `toast` from "sonner"
 * directly and inventing its own styling/duration per call site. Four tones only
 * (success/error/warning/info), matching the brief's list. Deliberately does not export a
 * generic `notify.custom` escape hatch — if a future call site needs something these four don't
 * cover, that is a reason to extend this file, not to bypass it.
 *
 * Callers are responsible for only calling `notify.success` after their own async action has
 * actually resolved (never optimistically) and for not calling this alongside an existing inline
 * success/error message for the same action (duplicate messaging) — this module has no way to
 * enforce either at compile time, so each call site states which case applies in its own comment.
 */
import { toast } from "sonner";

export const notify = {
  success: (message: string, description?: string) => toast.success(message, { description }),
  error: (message: string, description?: string) => toast.error(message, { description }),
  warning: (message: string, description?: string) => toast.warning(message, { description }),
  info: (message: string, description?: string) => toast.info(message, { description }),
};
