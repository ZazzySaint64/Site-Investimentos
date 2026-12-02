"use client";

import { useMemo, useSyncExternalStore } from "react";
import {
  changeGuestWallet,
  GUEST_FULL,
  GUEST_KEY,
  parseGuestWallet,
  type GuestWallet,
} from "@/lib/guest-wallet";

export const STORAGE_REFUSED = "Este navegador não deixou guardar a carteira.";

// "storage" only fires in the other tabs, so this one tells the same tab.
const CHANGED = "carteira-visitante:mudou";

function subscribe(notify: () => void): () => void {
  window.addEventListener("storage", notify);
  window.addEventListener(CHANGED, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(CHANGED, notify);
  };
}

function read(): string {
  try {
    return window.localStorage.getItem(GUEST_KEY) ?? "";
  } catch {
    return "";
  }
}

/** What is saved now, also after a change in another tab. */
export function readGuestWallet(): GuestWallet {
  return parseGuestWallet(read());
}

/** Changes what is saved now, which another tab may have changed. Returns the problem, or null. */
function update(change: (current: GuestWallet) => GuestWallet): string | null {
  const next = changeGuestWallet(read(), change);
  if (!next) return GUEST_FULL;
  try {
    window.localStorage.setItem(GUEST_KEY, JSON.stringify(next));
  } catch {
    return STORAGE_REFUSED;
  }
  window.dispatchEvent(new Event(CHANGED));
  return null;
}

function clear(): string | null {
  try {
    window.localStorage.removeItem(GUEST_KEY);
  } catch {
    return STORAGE_REFUSED;
  }
  window.dispatchEvent(new Event(CHANGED));
  return null;
}

/** `wallet` is null until the browser can read it. */
export function useGuestWallet() {
  const raw = useSyncExternalStore<string | null>(subscribe, read, () => null);
  const wallet = useMemo(() => (raw === null ? null : parseGuestWallet(raw)), [raw]);
  return { wallet, update, clear };
}
