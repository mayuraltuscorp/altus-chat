import { Worker } from "bullmq";
import { createServiceRoleClient } from "@platform/database";
import { redisConnection } from "../redis";

export const REMINDERS_QUEUE = "reminders";

const supabase = createServiceRoleClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? ""
);

interface ReminderJobData {
  reminderId: string;
}

/**
 * Fires when a reminder's due_at (or snoozed_until) is reached. Writes an
 * in-app notification row, which the existing notification center already
 * reads — FCM/APNs push dispatch can hook in here once those credentials
 * exist, without changing anything upstream of this worker.
 */
export function startRemindersWorker() {
  return new Worker(
    REMINDERS_QUEUE,
    async (job) => {
      const { reminderId } = job.data as ReminderJobData;
      const { data: reminder, error } = await supabase
        .from("reminders")
        .select("id, owner_id, title, notes, due_at, snoozed_until, status")
        .eq("id", reminderId)
        .maybeSingle();
      if (error) throw error;
      if (!reminder || reminder.status === "completed") return;

      const firedAt = reminder.status === "snoozed" ? reminder.snoozed_until ?? reminder.due_at : reminder.due_at;
      const { error: notifyError } = await supabase.from("notifications").upsert(
        {
          user_id: reminder.owner_id,
          type: "reminder",
          title: reminder.title,
          body: reminder.notes ?? null,
          data: { reminderId: reminder.id },
          dedupe_key: `reminder:${reminder.id}:${firedAt}`,
        },
        { onConflict: "user_id,dedupe_key", ignoreDuplicates: true }
      );
      if (notifyError) throw notifyError;
    },
    { connection: redisConnection }
  );
}
