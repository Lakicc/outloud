import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

/** A small value kept in memory and saved on the phone. */
export function persisted<T>(key: string, initial: T, revive: (raw: unknown) => T) {
  let value = initial;
  let ready = false;
  /** False when saved data could not be read, so it is never overwritten by an empty list. */
  let writable = true;
  let loading: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  const emit = () => listeners.forEach((l) => l());

  function load(): Promise<void> {
    loading ??= (async () => {
      try {
        const raw = await AsyncStorage.getItem(key);
        if (raw) value = revive(JSON.parse(raw));
      } catch {
        writable = false;
      }
      ready = true;
      emit();
    })();
    return loading;
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    void load();
    return () => {
      listeners.delete(listener);
    };
  }

  return {
    load,
    get: () => value,
    set(next: T) {
      value = next;
      if (writable) void AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
      emit();
    },
    use: () => useSyncExternalStore(subscribe, () => value, () => initial),
    useReady: () => useSyncExternalStore(subscribe, () => ready, () => false),
  };
}
