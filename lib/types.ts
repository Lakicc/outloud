export type Priority = "high" | "normal" | "low";

export interface Repeat {
  freq: "daily" | "weekly" | "monthly" | "yearly";
  /** Every N days/weeks/months/years. */
  interval: number;
  /** For weekly rules: 0 = Sunday ... 6 = Saturday. */
  weekdays?: number[];
}

/** One tick-box inside a task. */
export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface ParsedTask {
  title: string;
  /** Items spotted in "Buy groceries: milk, eggs, bread". Turned into `subtasks` when the task is saved. */
  checklist?: string[];
  /** Epoch ms. Midnight local time when `hasTime` is false. */
  due: number | null;
  hasTime: boolean;
  priority: Priority;
  tags: string[];
  /** Longer description: "The fragrance is called Creed Aventus". */
  notes?: string;
  repeat?: Repeat | null;
  /** True when the time was spoken without am/pm ("at 6"). Only used while previewing. */
  ambiguousTime?: boolean;
}

export interface Task extends ParsedTask {
  id: string;
  subtasks?: Subtask[];
  done: boolean;
  createdAt: number;
  /** The `due` value a reminder has already fired for. */
  remindedFor?: number;
}
