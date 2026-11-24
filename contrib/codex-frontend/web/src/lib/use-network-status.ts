"use client";
import { useSyncExternalStore } from "react";
import { isOnline, subscribeNetworkChanges } from "./network";
export function useNetworkStatus() {
  return useSyncExternalStore(subscribeNetworkChanges, isOnline, () => true);
}
