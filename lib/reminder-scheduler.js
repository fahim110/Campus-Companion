
import { prisma } from "@/lib/prisma";

const INTERVAL = 60 * 1000; // 1 minute

async function processDueReminders() {
  try {
    const now = new Date();

    const result = await prisma.reminder.updateMany({
      where: {
        status: "PENDING",
        remindAt: {
          lte: now,
        },
      },
      data: {
        status: "SENT",
        sentAt: now,
      },
    });

    if (result.count > 0) {
      console.log(
        `[Reminder Scheduler] ${result.count} reminder(s) processed.`
      );
    }
  } catch (error) {
    console.error("[Reminder Scheduler] Error:", error);
  }
}

export function startReminderScheduler() {
  if (globalThis.__reminderSchedulerInterval) {
    return;
  }

  console.log("[Reminder Scheduler] Started.");

  // Check immediately
  processDueReminders();

  // Check every minute
  globalThis.__reminderSchedulerInterval = setInterval(
    processDueReminders,
    INTERVAL
  );
}
