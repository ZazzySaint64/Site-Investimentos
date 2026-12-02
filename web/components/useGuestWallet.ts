"use client";

import { useMemo, useSyncExternalStore } from "react";
import { GUEST_KEY, parseGuestWallet, type GuestWallet } from "@/lib/guest-wallet";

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

/** Changes what is saved now, which another tab may have changed. False when the browser refuses. */
function update(change: (current: GuestWallet) => GuestWallet): boolean {
  try {
    window.localStorage.setItem(GUEST_KEY, JSON.stringify(change(parseGuestWallet(read()))));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(CHANGED));
  return true;
}

function clear(): boolean {
  try {
    window.localStorage.removeItem(GUEST_KEY);
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(CHANGED));
  return true;
}

/** `wallet` is null until the browser can read it. */
export function useGuestWallet() {
  const raw = useSyncExternalStore<string | null>(subscribe, read, () => null);
  const wallet = useMemo(() => (raw === null ? null : parseGuestWallet(raw)), [raw]);
  return { wallet, update, clear };
}
