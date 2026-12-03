import { extraEndpointHosts, pushConfigured, readJson, sameOrigin } from "@/lib/push/server";
import { isAllowedEndpoint } from "@/lib/push/core";
import { deviceId, updateStore } from "@/lib/push/store";

/** Forgets a device: no more pushes, and its reminders are deleted. */
export async function POST(request: Request) {
  if (!pushConfigured()) return Response.json({ error: "Push is not set up on this server." }, { status: 503 });
  if (!sameOrigin(request)) return Response.json({ error: "Not allowed." }, { status: 403 });

  const body = (await readJson(request)) as { endpoint?: unknown } | null;
  const endpoint = typeof body?.endpoint === "string" ? body.endpoint : "";
  if (!isAllowedEndpoint(endpoint, extraEndpointHosts())) {
    return Response.json({ error: "That request isn't valid." }, { status: 400 });
  }
  await updateStore((data) => {
    delete data[deviceId(endpoint)];
  }, Date.now());
  return Response.json({ ok: true });
}
