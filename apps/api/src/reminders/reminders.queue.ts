import { Queue } from "bullmq";
import IORedis from "ioredis";

/** If Redis is unreachable (no local Redis in this environment yet — see
 * PROJECT_STATUS.md), queue calls must fail fast and quietly rather than
 * hang a request: enableOfflineQueue is off and retries are capped, and
 * every call site below swallows the error so reminder CRUD keeps working
 * even when the due-time job can't be scheduled. */
const connection = new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", {
  maxRetriesPerRequest: 1,
  retryStrategy: () => null,
  enableOfflineQueue: false,
  lazyConnect: true,
  connectTimeout: 500,
});
connection.on("error", () => {});

export const REMINDERS_QUEUE = "reminders";
export const remindersQueue = new Queue(REMINDERS_QUEUE, { connection });

function jobIdFor(reminderId: string) {
  return `reminder-${reminderId}`;
}

/** Schedules (or reschedules) the due-time job for a reminder. Called on
 * create, update, and snooze so the queue always matches the current due_at. */
export async function scheduleReminderJob(reminderId: string, dueAt: string) {
  try {
    await cancelReminderJob(reminderId);
    const delay = Math.max(0, new Date(dueAt).getTime() - Date.now());
    await remindersQueue.add(
      "fire",
      { reminderId },
      { jobId: jobIdFor(reminderId), delay, removeOnComplete: true, removeOnFail: true }
    );
  } catch {
    // Redis unavailable: the reminder still saved to the database, it just
    // won't produce an in-app notification at its due time until Redis is up.
  }
}

/** Called on complete/remove so a cancelled reminder never fires. */
export async function cancelReminderJob(reminderId: string) {
  try {
    const job = await remindersQueue.getJob(jobIdFor(reminderId));
    if (job) await job.remove();
  } catch {
    // Same as above: best-effort only.
  }
}
