import Link from "next/link";
import type { ReactNode } from "react";

const POINTS: { title: string; body: string; icon: ReactNode }[] = [
  {
    title: "No login",
    body: "No account, email or password. Just open it and start.",
    icon: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6M3 3l18 18" />,
  },
  {
    title: "Local data",
    body: "Your scores and birth date are stored only on this device.",
    icon: <path d="M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM11 18h2" />,
  },
  {
    title: "Privacy first",
    body: "No trackers, ads or analytics in the app.",
    icon: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM9 12l2 2 4-4" />,
  },
  {
    title: "No server",
    body: "Nothing you enter is uploaded. It works offline, too.",
    icon: <path d="M3 15a4 4 0 0 0 4 4h9a5 5 0 0 0 1-9.9A6 6 0 0 0 5.3 9.5 4 4 0 0 0 3 15zM3 3l18 18" />,
  },
];

/**
 * The app's privacy promise, shown on first open and in Settings.
 * Every statement here must stay true: no accounts, no uploads, no trackers.
 */
export function PrivacyPromise({ compact = false }: { compact?: boolean }) {
  return (
    <section aria-label="Your privacy" className="rounded-2xl border border-accent/40 bg-accent-soft p-3">
      <ul className="grid grid-cols-2 gap-2">
        {POINTS.map((point) => (
          <li key={point.title} className="flex gap-2 rounded-xl bg-bg/60 p-2.5">
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="mt-0.5 shrink-0 text-accent"
              aria-hidden
            >
              {point.icon}
            </svg>
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-wide uppercase">{point.title}</p>
              {!compact && <p className="text-xs text-muted">{point.body}</p>}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-2.5 px-1 text-sm">
        <strong>Everything runs on your phone.</strong>{" "}
        <span className="text-muted">
          Scoring, charts and PDF exports are all done on this device. Your data only leaves it when you export or share
          a file yourself.
        </span>{" "}
        <Link href="/privacy/" className="font-medium text-accent underline-offset-4 hover:underline">
          Privacy details
        </Link>
      </p>
    </section>
  );
}
