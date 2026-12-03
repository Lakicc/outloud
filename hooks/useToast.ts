"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

export interface ToastAction {
  label: string;
  run: () => void;
}

export interface ToastState {
  id: number;
  message: ReactNode;
  actions: ToastAction[];
  ms: number;
}

export type ShowToast = (message: ReactNode, actions?: ToastAction[], ms?: number) => void;

/** One short-lived message at a time, each with its own buttons. */
export function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const showToast = useCallback<ShowToast>((message, actions = [], ms = 5000) => {
    window.clearTimeout(timer.current);
    setToast({ id: Date.now() + Math.random(), message, actions, ms });
    timer.current = window.setTimeout(() => setToast(null), ms);
  }, []);

  const dismissToast = useCallback(() => {
    window.clearTimeout(timer.current);
    setToast(null);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return { toast, showToast, dismissToast };
}
