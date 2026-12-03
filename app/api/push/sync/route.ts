import { deviceLimit, hasRoom, parseSyncBody, syncDevice } from "@/lib/push/core";
import { extraEndpointHosts, pushConfigured, readJson, sameOrigin } from "@/lib/push/server";
import { deviceId, updateStore } from "@/lib/push/store";

/** A device tells the server which reminders it wants, and where to push them. */
export async function POST(request: Request) {
  if (!pushConfigured()) return Response.json({ error: "Push is not set up on this server." }, { status: 503 });
  if (!sameOrigin(request)) return Response.json({ error: "Not allowed." }, { status: 403 });

  const body = parseSyncBody(await readJson(request), extraEndpointHosts());
  if (!body) return Response.json({ error: "That request isn't valid." }, { status: 400 });

  const now = Date.now();
  const limit = deviceLimit(process.env.PUSH_MAX_DEVICES);
  const queued = await updateStore((data) => {
    const id = deviceId(body.subscription.endpoint);
    if (!hasRoom(data, id, limit)) return null;
    const device = syncDevice(data[id], body, now);
    data[id] = device;
    return device.reminders.length;
  }, now);
  if (queued === null) {
    return Response.json({ error: "This server has no room for another device." }, { status: 503 });
  }
  return Response.json({ ok: true, queued });
}
