import { schedule } from "node-cron";
import { processTimezone } from "../lib/reminderBuckets.js";
import { sendFollowUpReminders } from "./sendFollowUpReminders.js";

export function startReminderCron() {
  // Same zone the rest of the app reads dates in, so 08:00 here is 08:00 on a
  // lead's follow-up date. Logged because a VM left on UTC is otherwise silent.
  const timezone = processTimezone();
  schedule(
    "0 8 * * *",
    () => {
      void sendFollowUpReminders({ dryRun: false }).catch((error: unknown) => {
        console.error("Reminder digest failed", error);
      });
    },
    { timezone },
  );
  console.log(
    `Reminder digest scheduled daily at 08:00 ${timezone} (email off unless REMINDERS_EMAIL_ENABLED=true)`,
  );
}
