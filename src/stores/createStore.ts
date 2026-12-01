"use client";
import { useSyncExternalStore } from "react";

/*
 * A small store kept in memory. Nothing is written to the device: no cookies,
 * no local storage. A choice lasts for the visit and is gone when the tab closes.
 * (The same shape as the fleet's stores, without the part that remembers.)
 */
export interface Store<T> {
  /** Read inside a component; the component redraws when the value changes. */
  use(): T;
  get(): T;
  set(value: T): void;
  update(fn: (prev: T) => T): void;
  subscribe(listener: () => void): () => void;
}

export function createStore<T>(initial: T, apply?: (value: T) => void): Store<T> {
  let value = initial;
  const listeners = new Set<() => void>();
  const get = () => value;
  const set = (next: T) => {
    if (Object.is(next, value)) return;
    value = next;
    apply?.(next);
    listeners.forEach((l) => l());
  };
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  };
  return {
    use: () => useSyncExternalStore(subscribe, get, () => initial),
    get,
    set,
    update: (fn) => set(fn(value)),
    subscribe,
  };
}

/** Mark the page itself, so the stylesheet can follow a choice without any script of its own. */
export function mark(name: string, value: string | null) {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  if (value === null) delete html.dataset[name];
  else html.dataset[name] = value;
}
