"use client";

import { useEffect, useState } from "react";
import { todayKey, type DateKey } from "@/domain/dates";

/** Today's local date key; updates after midnight and when the app comes back to the foreground. */
export function useToday(): DateKey {
  const [today, setToday] = useState<DateKey>(() => todayKey());
  useEffect(() => {
    const refresh = () => setToday(todayKey());
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return today;
}
