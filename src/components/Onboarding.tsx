"use client";

import { useId, useState, type ComponentType, type SVGProps } from "react";
import { DIMENSIONS } from "@/domain/dimensions";
import { LEVEL_LABELS, type Level } from "@/domain/levels";
import { DEFAULT_THRESHOLD } from "@/domain/scoring";
import { levelFill } from "@/lib/colors";
import { BottomSheet } from "./BottomSheet";
import { DiaryIcon, HeatmapIcon, InsightsIcon, LifeIcon, TodayIcon } from "./Icons";
import { Brand } from "./Brand";
import { PrivacyPromise } from "./PrivacyPromise";

interface OnboardingProps {
  open: boolean;
  onFinish: (values: { displayName: string; threshold: number }) => void;
}

/** What the app offers, shown on the second welcome step. */
const FEATURES: { title: string; body: string; Icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  {
    title: "Wealth today",
    body: "Score the five areas each day. Drag a bar to adjust it and see if every area reaches the Avg line.",
    Icon: TodayIcon,
  },
  { title: "Heatmap", body: "A GitHub-style year of your days, fulfilled days and streaks.", Icon: HeatmapIcon },
  {
    title: "Life calendar",
    body: "Your whole life in weeks, months or years, with the weeks you track in colour.",
    Icon: LifeIcon,
  },
  {
    title: "Life Diary",
    body: "Every note you add becomes a searchable diary of your days.",
    Icon: DiaryIcon,
  },
  { title: "Insights", body: "Weekly, monthly and yearly averages, balance and trends.", Icon: InsightsIcon },
  {
    title: "PDF export",
    body: "Daily, weekly and monthly reports, and your life calendar, ready to print or share.",
    Icon: PdfIcon,
  },
  {
    title: "Install and offline",
    body: "Add it to your home screen. It opens full screen and works without internet.",
    Icon: InstallIcon,
  },
];

function PdfIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
      <path d="M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7l-4-4z" />
      <path d="M14 3v4h4M9 13h6M9 17h4" />
    </svg>
  );
}

function InstallIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
      <path d="M8 2h8a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z" />
      <path d="M12 7v7M9 11l3 3 3-3" />
    </svg>
  );
}

const RANGES: Record<Level, string> = { 0: "0–19", 1: "20–39", 2: "40–59", 3: "60–79", 4: "80–100" };

/**
 * First run, 4 short steps: privacy and the five wealths, what the app can do,
 * the scale, then name and threshold. Closing it at any point keeps the defaults.
 */
export function Onboarding({ open, onFinish }: OnboardingProps) {
  const [step, setStep] = useState(0);
  const [displayName, setDisplayName] = useState("");
  const [threshold, setThreshold] = useState(DEFAULT_THRESHOLD);
  const nameId = useId();
  const thresholdId = useId();

  const finish = () => onFinish({ displayName: displayName.trim(), threshold });
  const titles = ["Five kinds of wealth", "What you can do", "Score each from 0 to 100", "Make it yours"];
  const last = titles.length - 1;

  return (
    <BottomSheet
      open={open}
      onClose={finish}
      title={titles[step] ?? ""}
      footer={
        <div className="flex items-center gap-3">
          <p className="text-sm text-muted" aria-live="polite">
            Step {step + 1} of {titles.length}
          </p>
          <div className="ml-auto flex gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                className="h-12 rounded-xl border border-line px-4 font-medium"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => (step < last ? setStep(step + 1) : finish())}
              className="h-12 rounded-xl bg-accent px-6 font-semibold text-accent-fg"
            >
              {step < last ? "Next" : "Start"}
            </button>
          </div>
        </div>
      }
    >
      {step === 0 && (
        <div className="flex flex-col gap-3">
          <Brand size="lg" className="pb-2" />
          <PrivacyPromise />
          <p className="text-muted">Money is only one of them. Each evening, ask yourself:</p>
          <ul className="flex flex-col gap-2">
            {DIMENSIONS.map((dim) => (
              <li key={dim.id} className="rounded-xl bg-surface p-3">
                <p className="font-semibold">{dim.label}</p>
                <p className="text-sm text-muted">{dim.prompt}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {step === 1 && (
        <div className="flex flex-col gap-3">
          <p className="text-muted">Everything works offline and stays on this device.</p>
          <ul className="flex flex-col gap-2">
            {FEATURES.map(({ title, body, Icon }) => (
              <li key={title} className="flex gap-3 rounded-xl bg-surface p-3">
                <Icon className="mt-0.5 size-6 shrink-0 text-accent" />
                <div className="min-w-0">
                  <p className="font-semibold">{title}</p>
                  <p className="text-sm text-muted">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {step === 2 && (
        <div className="flex flex-col gap-3">
          <p className="text-muted">Every score falls into one of five colour levels, like a GitHub contribution graph.</p>
          <ul className="flex flex-col gap-2">
            {([0, 1, 2, 3, 4] as Level[]).map((level) => (
              <li key={level} className="flex items-center gap-3 rounded-xl bg-surface p-3">
                <span className="size-6 rounded border border-line" style={{ background: levelFill(level) }} aria-hidden />
                <span className="w-16 tabular-nums">{RANGES[level]}</span>
                <span className="font-medium">{LEVEL_LABELS[level]}</span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">
            A day is <strong className="text-fg">fulfilled</strong> when every area reaches the Avg line. Balance beats
            total: 90, 90, 90, 90, 10 is not fulfilled.
          </p>
        </div>
      )}

      {step === 3 && (
        <div className="flex flex-col gap-5">
          <div>
            <label htmlFor={nameId} className="mb-1 block font-medium">
              Your name
            </label>
            <input
              id={nameId}
              value={displayName}
              maxLength={40}
              autoComplete="given-name"
              enterKeyHint="next"
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder="Shown as Wealth (Name · Today)"
              className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-base"
            />
          </div>
          <div>
            <label htmlFor={thresholdId} className="mb-1 flex justify-between font-medium">
              <span>Avg line</span>
              <span className="tabular-nums">{threshold}</span>
            </label>
            <input
              id={thresholdId}
              type="range"
              min={0}
              max={100}
              step={5}
              value={threshold}
              onChange={(event) => setThreshold(Number(event.target.value))}
              className="h-11 w-full"
            />
            <p className="text-sm text-muted">Every area must reach this score for a fulfilled day. You can change it later.</p>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
