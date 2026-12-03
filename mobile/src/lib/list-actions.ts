import { shareText, sortTasks } from "@shared/format";
import { Alert, Share } from "react-native";
import { exportBackup, pickBackup } from "./backup";
import { askPermission } from "./notifications";
import { getPrefs, setPref } from "./prefs";
import { getTasks, mergeTasks, replaceTasks } from "./tasks";
import { showToast } from "./toast";

/** Actions on the whole list, used by the menu and by search. */

const count = (n: number) => `${n} ${n === 1 ? "task" : "tasks"}`;

export function shareList() {
  const open = getTasks()
    .filter((t) => !t.done)
    .sort(sortTasks);
  if (open.length === 0) {
    showToast({ title: "Nothing open to share yet" });
    return;
  }
  void Share.share({ message: shareText(open, Date.now()) }).catch(() => showToast({ title: "Sharing isn't available here" }));
}

export function exportList() {
  const tasks = getTasks();
  if (tasks.length === 0) {
    showToast({ title: "Nothing to export yet" });
    return;
  }
  void exportBackup(tasks).catch(() => showToast({ title: "Couldn't export. Try again in a moment." }));
}

export async function importList() {
  try {
    const result = await pickBackup();
    if (!result) return;
    if (!result.ok) return Alert.alert("Couldn't import", result.error);
    if (result.tasks.length === 0) return Alert.alert("Couldn't import", "There were no tasks in that file.");
    const found = count(result.tasks.length);
    Alert.alert(`Import ${found}?`, "Add them to your list, or replace what is here.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Replace",
        style: "destructive",
        onPress: () => {
          const previous = getTasks();
          replaceTasks(result.tasks);
          showToast({ title: `Replaced the list with ${found}`, actions: [{ label: "Undo", run: () => replaceTasks(previous) }] });
        },
      },
      {
        text: "Add",
        onPress: () => {
          const previous = getTasks();
          const added = mergeTasks(result.tasks);
          showToast({ title: `Imported ${count(added)}`, actions: [{ label: "Undo", run: () => replaceTasks(previous) }] });
        },
      },
    ]);
  } catch {
    Alert.alert("Couldn't import", "That file couldn't be read.");
  }
}

export function clearCompleted() {
  const previous = getTasks();
  const done = previous.filter((t) => t.done).length;
  if (done === 0) return;
  replaceTasks(previous.filter((t) => !t.done));
  showToast({ title: `Cleared ${done} completed`, actions: [{ label: "Undo", run: () => replaceTasks(previous) }] });
}

export async function toggleReminders() {
  const next = !getPrefs().reminders;
  setPref("reminders", next);
  if (next) await askPermission();
}
