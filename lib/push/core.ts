/**
 * Pure logic for background reminders: validating what a device sends, deciding what is due.
 * No Node or network APIs here, so it is easy to test.
 */

export interface PushSubscriptionData {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export interface PushReminder {
  /** The task's id. */
  id: string;
  title: string;
  body: string;
  /** When to notify, in ms since the epoch. */
  at: number;
}

export interface Device {
  subscription: PushSubscriptionData;
  reminders: PushReminder[];
  /** Reminders already pushed ("id:at" -> when), so a re-sync never sends them twice. */
  sent: Record<string, number>;
  updatedAt: number;
}

/** A reminder this much past due is dropped instead of sent (the cron job was down). */
export const STALE_MS = 60 * 60_000;
const SENT_MEMORY_MS = 2 * 24 * 60 * 60_000;
/** Devices that have not synced for this long are forgotten. */
export const DEVICE_TTL_MS = 60 * 24 * 60 * 60_000;
export const MAX_REMINDERS = 100;
/** How many devices a server holds unless PUSH_MAX_DEVICES says otherwise. */
export const MAX_DEVICES = 200;

export function deviceLimit(setting: string | undefined): number {
  const limit = Number(setting);
  return Number.isInteger(limit) && limit > 0 ? limit : MAX_DEVICES;
}

/** A device already on the list may always sync. A new one needs a free place. */
export function hasRoom(devices: Record<string, unknown>, id: string, limit: number): boolean {
  return id in devices || Object.keys(devices).length < limit;
}

/**
 * Push services a browser hands out. The server only ever contacts these hosts,
 * so a made-up endpoint can't make it call somewhere else.
 */
const PUSH_HOST_SUFFIXES = [
  "fcm.googleapis.com",
  "android.googleapis.com",
  "updates.push.services.mozilla.com",
  "push.services.mozilla.com",
  "push.apple.com",
  "notify.windows.com",
];

/** `extraHosts` are "host" or "host:port" entries, for local testing with a self-signed certificate. */
export function isAllowedEndpoint(endpoint: string, extraHosts: string[] = []): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (extraHosts.includes(url.host)) return url.protocol === "https:";
  if (url.protocol !== "https:") return false;
  return PUSH_HOST_SUFFIXES.some((suffix) => url.hostname === suffix || url.hostname.endsWith(`.${suffix}`));
}

const KEY = /^[A-Za-z0-9_-]{8,256}$/;

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= max ? trimmed : null;
}

export interface SyncBody {
  subscription: PushSubscriptionData;
  reminders: PushReminder[];
}

/** Checks what a browser sent. Returns null for anything that is not a valid sync. */
export function parseSyncBody(raw: unknown, extraHosts: string[] = []): SyncBody | null {
  if (!raw || typeof raw !== "object") return null;
  const body = raw as Record<string, unknown>;
  const sub = body.subscription as Record<string, unknown> | undefined;
  if (!sub || typeof sub !== "object") return null;

  const endpoint = text(sub.endpoint, 2048);
  const keys = sub.keys as Record<string, unknown> | undefined;
  if (!endpoint || !keys || typeof keys !== "object") return null;
  const p256dh = typeof keys.p256dh === "string" && KEY.test(keys.p256dh) ? keys.p256dh : null;
  const auth = typeof keys.auth === "string" && KEY.test(keys.auth) ? keys.auth : null;
  if (!p256dh || !auth || !isAllowedEndpoint(endpoint, extraHosts)) return null;

  if (!Array.isArray(body.reminders) || body.reminders.length > MAX_REMINDERS) return null;
  const reminders: PushReminder[] = [];
  for (const item of body.reminders) {
    if (!item || typeof item !== "object") return null;
    const r = item as Record<string, unknown>;
    const id = text(r.id, 64);
    const title = text(r.title, 200);
    const at = typeof r.at === "number" && Number.isFinite(r.at) ? r.at : null;
    if (!id || !title || at === null) return null;
    reminders.push({ id, title, body: text(r.body, 200) ?? "", at });
  }
  return { subscription: { endpoint, keys: { p256dh, auth } }, reminders };
}

const sentKey = (r: PushReminder) => `${r.id}:${r.at}`;

/** Replaces a device's pending reminders with what it just sent, remembering what was already pushed. */
export function syncDevice(existing: Device | undefined, body: SyncBody, now: number): Device {
  const sent: Record<string, number> = {};
  for (const [key, when] of Object.entries(existing?.sent ?? {})) {
    if (now - when < SENT_MEMORY_MS) sent[key] = when;
  }
  const reminders = body.reminders
    .filter((r) => r.at > now - STALE_MS && !(sentKey(r) in sent))
    .sort((a, b) => a.at - b.at);
  return { subscription: body.subscription, reminders, sent, updatedAt: now };
}

/** Splits a device's reminders into what to send now and what stays queued. */
export function takeDue(device: Device, now: number): { due: PushReminder[]; rest: Device } {
  const due: PushReminder[] = [];
  const waiting: PushReminder[] = [];
  for (const r of device.reminders) {
    if (r.at > now) waiting.push(r);
    else if (now - r.at <= STALE_MS) due.push(r);
    // else: too old, dropped
  }
  return { due, rest: { ...device, reminders: waiting } };
}

/** Records reminders as pushed. */
export function markSent(device: Device, sent: PushReminder[], now: number): Device {
  const next = { ...device.sent };
  for (const r of sent) next[sentKey(r)] = now;
  return { ...device, sent: next };
}
