import { dueLabel } from "@shared/format";
import { reminderTime } from "@shared/schedule";
import type { Task } from "@shared/types";
import * as Notifications from "expo-notifications";
import { AndroidImportance, IosAuthorizationStatus } from "expo-notifications";
import { Platform } from "react-native";

/**
 * Reminders are scheduled on the phone itself, so they arrive with the app closed
 * and without any server.
 */

export const supported = Platform.OS !== "web";
/** iOS keeps at most 64 pending notifications per app. */
const MAX_PENDING = 60;
const CATEGORY = "task";
const CHANNEL = "reminders";

export type Permission = "unsupported" | "undetermined" | "granted" | "denied";

export async function setUpNotifications() {
  if (!supported) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: "Reminders",
      importance: AndroidImportance.HIGH,
    });
  }
  await Notifications.setNotificationCategoryAsync(CATEGORY, [
    { identifier: "done", buttonTitle: "Done", options: { opensAppToForeground: true } },
    { identifier: "snooze", buttonTitle: "In 1 hour", options: { opensAppToForeground: true } },
  ]);
}

export async function getPermission(): Promise<Permission> {
  if (!supported) return "unsupported";
  const status = await Notifications.getPermissionsAsync();
  if (status.granted || status.ios?.status === IosAuthorizationStatus.PROVISIONAL) return "granted";
  return status.canAskAgain ? "undetermined" : "denied";
}

export async function askPermission(): Promise<Permission> {
  const before = await getPermission();
  if (before !== "undetermined") return before;
  await Notifications.requestPermissionsAsync();
  return getPermission();
}

async function schedule(tasks: Task[], enabled: boolean) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!enabled || (await getPermission()) !== "granted") return;

  const now = Date.now();
  const upcoming = tasks
    .map((task) => ({ task, at: reminderTime(task) }))
    .filter((r): r is { task: Task; at: number } => r.at !== null && r.at > now)
    .sort((a, b) => a.at - b.at)
    .slice(0, MAX_PENDING);

  for (const { task, at } of upcoming) {
    await Notifications.scheduleNotificationAsync({
      identifier: task.id,
      content: {
        title: task.title,
        body: dueLabel(task, at) ?? "Due now",
        sound: true,
        categoryIdentifier: CATEGORY,
        data: { taskId: task.id },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
    });
  }
}

let queue: Promise<unknown> = Promise.resolve();

/** Replaces everything pending with what the list says now. Calls run one at a time. */
export function syncReminders(tasks: Task[], enabled: boolean) {
  if (!supported) return;
  queue = queue.then(() => schedule(tasks, enabled)).catch((error) => console.warn("Reminders", error));
}
