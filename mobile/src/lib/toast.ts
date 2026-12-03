import { useSyncExternalStore } from "react";

export interface ToastAction {
  label: string;
  run: () => void;
}

export interface Toast {
  id: number;
  /** Muted lead-in, e.g. "Added". */
  lead?: string;
  title: string;
  detail?: string;
  actions: ToastAction[];
}

let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let counter = 0;
const listeners = new Set<() => void>();

function set(next: Toast | null) {
  current = next;
  listeners.forEach((l) => l());
}

export function showToast(toast: Omit<Toast, "id" | "actions"> & { actions?: ToastAction[] }, ms = 5000) {
  clearTimeout(timer);
  set({ actions: [], ...toast, id: ++counter });
  timer = setTimeout(() => set(null), ms);
}

export function hideToast() {
  clearTimeout(timer);
  set(null);
}

export function useToast(): Toast | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => null,
  );
}
