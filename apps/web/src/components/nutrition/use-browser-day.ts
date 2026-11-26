"use client";

import { useSyncExternalStore } from "react";
import { localCalendarDay } from "@fuel/shared";

function subscribe(check: () => void) {
  const timer = window.setInterval(check, 60_000);
  window.addEventListener("focus", check);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("focus", check);
  };
}

const currentDay = () => localCalendarDay();
const serverDay = () => "";

/** Server rendering has no access to the browser's time zone. */
export function useBrowserDay() {
  return useSyncExternalStore(subscribe, currentDay, serverDay);
}
