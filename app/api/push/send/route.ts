import { markSent, takeDue } from "@/lib/push/core";
import { configureWebPush, isAuthorized, pushConfigured } from "@/lib/push/server";
import { updateStore } from "@/lib/push/store";

/**
 * Sends every reminder that has come due. Call it on a schedule (every minute or five)
 * with `Authorization: Bearer $CRON_SECRET`.
 */
async function sendDue(request: Request) {
  if (!pushConfigured() || !process.env.CRON_SECRET) {
    return Response.json({ error: "Push is not set up on this server." }, { status: 503 });
  }
  if (!isAuthorized(request)) return Response.json({ error: "Unauthorized." }, { status: 401 });

  const webpush = configureWebPush();
  const now = Date.now();

  const result = await updateStore(async (data) => {
    let sent = 0;
    let failed = 0;
    let removed = 0;
    for (const [id, device] of Object.entries(data)) {
      const { due, rest } = takeDue(device, now);
      const delivered = [];
      let gone = false;
      for (const reminder of due) {
        try {
          await webpush.sendNotification(
            device.subscription,
            JSON.stringify({ title: reminder.title, body: reminder.body, tag: reminder.id, url: "/app" }),
            { TTL: 60 * 60, urgency: "high", timeout: 10_000 },
          );
          delivered.push(reminder);
          sent += 1;
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) {
            gone = true; // the browser dropped the subscription
            break;
          }
          failed += 1;
          // Keep it queued: the next run tries again until it goes stale.
          rest.reminders.push(reminder);
        }
      }
      if (gone) {
        delete data[id];
        removed += 1;
      } else {
        data[id] = markSent({ ...rest, reminders: rest.reminders.sort((a, b) => a.at - b.at) }, delivered, now);
      }
    }
    return { sent, failed, removed };
  }, now);

  return Response.json(result);
}

export const GET = sendDue;
export const POST = sendDue;
