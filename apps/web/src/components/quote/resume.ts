/** CHG-000089: a draft untouched this long asks again even when you saved it last. */
export const RESUME_AFTER_DAYS = 7;

/**
 * CHG-000089: whether reopening a draft asks Continue or Start Over. Only for a draft that has been
 * worked on, opened without a step in the address, and then only when someone else saved it last or
 * it was last saved more than RESUME_AFTER_DAYS ago. Your own recent draft just opens where you left it.
 */
export function shouldAskResume(o: {
  editable: boolean;
  hasStepInUrl: boolean;
  lockVersion: number;
  wizardStep: number;
  updatedAt: string;
  updatedById?: number;
  meId?: number;
  now?: number;
}): boolean {
  if (!o.editable || o.hasStepInUrl || (o.lockVersion <= 1 && o.wizardStep === 0)) return false;
  const someoneElse = o.updatedById !== undefined && o.meId !== undefined && o.updatedById !== o.meId;
  const age = (o.now ?? Date.now()) - new Date(o.updatedAt).getTime();
  return someoneElse || age > RESUME_AFTER_DAYS * 24 * 60 * 60 * 1000;
}
