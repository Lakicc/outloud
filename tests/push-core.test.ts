import { describe, expect, it } from "vitest";
import {
  MAX_DEVICES,
  STALE_MS,
  deviceLimit,
  hasRoom,
  isAllowedEndpoint,
  markSent,
  parseSyncBody,
  syncDevice,
  takeDue,
  type PushReminder,
} from "../lib/push/core";

const NOW = 1_800_000_000_000;
const subscription = {
  endpoint: "https://fcm.googleapis.com/fcm/send/abc123",
  keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" },
};
const reminder = (id: string, at: number): PushReminder => ({ id, title: `Task ${id}`, body: "Today", at });

describe("isAllowedEndpoint", () => {
  it("accepts the real push services over https", () => {
    for (const url of [
      "https://fcm.googleapis.com/fcm/send/x",
      "https://updates.push.services.mozilla.com/wpush/v2/x",
      "https://web.push.apple.com/x",
      "https://wns2-par02p.notify.windows.com/w/?token=x",
    ])
      expect(isAllowedEndpoint(url)).toBe(true);
  });

  it("refuses everything else", () => {
    for (const url of [
      "http://fcm.googleapis.com/x",
      "https://evil.example/x",
      "https://fcm.googleapis.com.evil.example/x",
      "https://169.254.169.254/latest/meta-data",
      "http://localhost:3000/x",
      "not a url",
    ])
      expect(isAllowedEndpoint(url)).toBe(false);
  });

  it("allows listed local hosts for testing", () => {
    expect(isAllowedEndpoint("https://localhost:9911/push/1", ["localhost:9911"])).toBe(true);
    expect(isAllowedEndpoint("https://localhost:9912/push/1", ["localhost:9911"])).toBe(false);
  });
});

describe("parseSyncBody", () => {
  const good = { subscription, reminders: [{ id: "a", title: "Call mum", body: "Today · 5:00 PM", at: NOW + 1000 }] };

  it("accepts a valid body", () => {
    expect(parseSyncBody(good)).toEqual(good);
  });

  it.each([
    ["no subscription", { reminders: [] }],
    ["bad endpoint", { ...good, subscription: { ...subscription, endpoint: "https://evil.example/x" } }],
    ["bad keys", { ...good, subscription: { ...subscription, keys: { p256dh: "!", auth: "x" } } }],
    ["reminders not an array", { ...good, reminders: "x" }],
    ["bad reminder", { ...good, reminders: [{ id: "a", title: "", at: 1 }] }],
    ["too many", { ...good, reminders: Array.from({ length: 101 }, (_, i) => ({ id: `${i}`, title: "t", at: 1 })) }],
  ])("rejects %s", (_name, body) => {
    expect(parseSyncBody(body)).toBeNull();
  });
});

describe("device limit", () => {
  const full = { one: {}, two: {} };

  it("takes a new device while there is a free place", () => {
    expect(hasRoom(full, "three", 3)).toBe(true);
  });

  it("turns a new device away when full, but keeps serving the ones it has", () => {
    expect(hasRoom(full, "three", 2)).toBe(false);
    expect(hasRoom(full, "two", 2)).toBe(true);
    expect(hasRoom(full, "two", 1)).toBe(true);
  });

  it("falls back to the default for a missing or nonsense setting", () => {
    expect(deviceLimit("5")).toBe(5);
    for (const setting of [undefined, "", "0", "-3", "2.5", "lots"]) expect(deviceLimit(setting)).toBe(MAX_DEVICES);
  });
});

describe("syncDevice and takeDue", () => {
  it("queues only reminders that are upcoming or just due", () => {
    const body = { subscription, reminders: [reminder("old", NOW - STALE_MS - 1), reminder("soon", NOW + 60_000), reminder("late", NOW - 1000)] };
    expect(syncDevice(undefined, body, NOW).reminders.map((r) => r.id)).toEqual(["late", "soon"]);
  });

  it("splits what is due from what waits", () => {
    const device = syncDevice(undefined, { subscription, reminders: [reminder("a", NOW - 1000), reminder("b", NOW + 5000)] }, NOW);
    const { due, rest } = takeDue(device, NOW);
    expect(due.map((r) => r.id)).toEqual(["a"]);
    expect(rest.reminders.map((r) => r.id)).toEqual(["b"]);
  });

  it("never sends a reminder twice, even if the device syncs it again", () => {
    const body = { subscription, reminders: [reminder("a", NOW - 1000)] };
    const first = syncDevice(undefined, body, NOW);
    const { due, rest } = takeDue(first, NOW);
    const afterSend = markSent(rest, due, NOW);
    const resync = syncDevice(afterSend, body, NOW + 60_000);
    expect(resync.reminders).toEqual([]);
  });

  it("sends again when the task was moved to a new time", () => {
    const first = markSent(syncDevice(undefined, { subscription, reminders: [] }, NOW), [reminder("a", NOW - 1000)], NOW);
    const moved = syncDevice(first, { subscription, reminders: [reminder("a", NOW + 3_600_000)] }, NOW);
    expect(moved.reminders.map((r) => r.at)).toEqual([NOW + 3_600_000]);
  });

  it("drops reminders that went stale before the job ran", () => {
    const device = { ...syncDevice(undefined, { subscription, reminders: [] }, NOW), reminders: [reminder("x", NOW - STALE_MS - 5)] };
    expect(takeDue(device, NOW).due).toEqual([]);
  });
});
