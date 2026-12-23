import "dotenv/config";
import { startRemindersWorker } from "./queues/reminders.queue";

const worker = startRemindersWorker();

worker.on("completed", (job) => console.log(`[reminders] completed ${job.id}`));
worker.on("failed", (job, err) => console.error(`[reminders] failed ${job?.id}:`, err.message));

console.log("Worker started. Listening for queued jobs...");

process.on("SIGTERM", async () => {
  await worker.close();
  process.exit(0);
});
