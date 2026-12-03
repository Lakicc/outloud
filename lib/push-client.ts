"use client";

import { dueLabel } from "./format";
import { reminderTime } from "./reminders";
import type { Task } from "./types";

/** The server's public key. Background reminders are only offered when it is set. */
export const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

/** Reminders that came due this recently are still sent, so a save just after the time doesn't lose one. */
const LOOKBACK_MS = 30 * 60_000;
const LOOKAHEAD_MS = 60 * 24 * 60 * 60_000;
const MAX = 100;

export interface ReminderPayload {
  id: string;
  title: string;
  body: string;
  at: number;
}

/** What the server should notify about: every open task with a reminder time. */
export function buildReminders(tasks: Task[], now: number): ReminderPayload[] {
  const list: ReminderPayload[] = [];
  for (const task of tasks) {
    const at = reminderTime(task);
    if (at === null || at < now - LOOKBACK_MS || at > now + LOOKAHEAD_MS) continue;
    list.push({ id: task.id, title: task.title, body: dueLabel(task, at) ?? "Due now", at });
  }
  return list.sort((a, b) => a.at - b.at).slice(0, MAX);
}

export function pushSupported(): boolean {
  return (
    VAPID_PUBLIC_KEY !== "" &&
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function keyBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padded = base64Url.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(base64Url.length / 4) * 4, "=");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration();
  if (!existing) await navigator.serviceWorker.register("/sw.js");
  return navigator.serviceWorker.ready;
}

async function post(path: string, body: unknown): Promise<boolean> {
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export type EnableResult = { ok: true } | { ok: false; reason: "unsupported" | "denied" | "failed" };

/** Asks for permission, subscribes this device and sends its reminders to the server. */
export async function enablePush(tasks: Task[]): Promise<EnableResult> {
  if (!pushSupported()) return { ok: false, reason: "unsupported" };
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { ok: false, reason: "denied" };
  try {
    const reg = await registration();
    const subscription =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) }));
    const ok = await post("/api/push/sync", { subscription: subscription.toJSON(), reminders: buildReminders(tasks, Date.now()) });
    if (!ok) {
      await subscription.unsubscribe();
      return { ok: false, reason: "failed" };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: "failed" };
  }
}

/** Sends the current reminders for this device, if it is subscribed. */
export async function syncPush(tasks: Task[]): Promise<void> {
  if (!pushSupported() || Notification.permission !== "granted") return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const subscription = await reg?.pushManager.getSubscription();
    if (!subscription) return;
    await post("/api/push/sync", { subscription: subscription.toJSON(), reminders: buildReminders(tasks, Date.now()) });
  } catch {
    /* try again on the next change */
  }
}

/** Stops background reminders on this device and tells the server to forget it. */
export async function disablePush(): Promise<void> {
  if (!pushSupported()) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const subscription = await reg?.pushManager.getSubscription();
    if (!subscription) return;
    await post("/api/push/unsubscribe", { endpoint: subscription.endpoint });
    await subscription.unsubscribe();
  } catch {
    /* nothing more to do */
  }
}
