import { correctionTarget, parseCorrection } from "@shared/correct";
import { dueLabel } from "@shared/format";
import { flipMeridiem, parseTask, parseTasks } from "@shared/parse";
import type { ParsedTask, Task } from "@shared/types";
import * as haptics from "./haptics";
import { askPermission } from "./notifications";
import { getPrefs } from "./prefs";
import { addTasks, getTasks, removeTask, restoreTask, updateTask } from "./tasks";
import { showToast } from "./toast";

export function read(text: string, multi: boolean): ParsedTask[] {
  if (multi) return parseTasks(text);
  const one = parseTask(text);
  return one ? [one] : [];
}

/** "no, make it 6" changes the task you just added instead of making a new one. */
function applyCorrection(raw: string): boolean {
  const now = Date.now();
  const target = correctionTarget(getTasks(), now);
  if (!target) return false;
  const fix = parseCorrection(raw, target, now);
  if (!fix) return false;

  haptics.success();
  if (fix.kind === "remove") {
    removeTask(target.id);
    showToast({ lead: "Removed", title: target.title, actions: [{ label: "Undo", run: () => restoreTask(target) }] });
    return true;
  }

  const before: Partial<Task> = {
    title: target.title,
    due: target.due,
    hasTime: target.hasTime,
    priority: target.priority,
  };
  updateTask(target.id, fix.patch);
  const changed = { ...target, ...fix.patch };
  const detail = fix.patch.priority
    ? `${fix.patch.priority} priority`
    : fix.patch.title
      ? undefined
      : (dueLabel(changed, now) ?? undefined);
  showToast({
    lead: "Updated",
    title: changed.title,
    detail,
    actions: [{ label: "Undo", run: () => updateTask(target.id, before) }],
  });
  return true;
}

export interface CaptureResult {
  /** Ids of new tasks, in order. Empty for a correction. */
  added: string[];
  handled: boolean;
}

/** Turns a spoken or typed sentence into changes to the list. */
export function capture(raw: string, { flip = false }: { flip?: boolean } = {}): CaptureResult {
  if (applyCorrection(raw)) return { added: [], handled: true };
  const parsed = read(raw, getPrefs().multi);
  if (parsed.length === 0) return { added: [], handled: false };
  if (flip && parsed.length === 1) parsed[0] = flipMeridiem(parsed[0]);

  const created = addTasks(parsed);
  haptics.success();
  const ids = created.map((t) => t.id);
  const undo = { label: "Undo", run: () => ids.forEach(removeTask) };
  showToast(
    created.length === 1
      ? { lead: "Added", title: created[0].title, detail: dueLabel(created[0], Date.now()) ?? undefined, actions: [undo] }
      : { lead: "Added", title: `${created.length} tasks`, detail: created.map((t) => t.title).join(", "), actions: [undo] },
  );

  // The first task with a date is the moment a reminder permission makes sense.
  if (getPrefs().reminders && created.some((t) => t.due != null)) void askPermission().catch(() => {});

  return { added: ids, handled: true };
}
