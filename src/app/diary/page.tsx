import type { Metadata } from "next";
import { Suspense } from "react";
import { DiaryScreen } from "./DiaryScreen";

export const metadata: Metadata = { title: "Life Diary" };

export default function DiaryPage() {
  return (
    <Suspense fallback={<div className="pt-2 text-muted">Loading…</div>}>
      <DiaryScreen />
    </Suspense>
  );
}
