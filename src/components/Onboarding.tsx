"use client";

import { useId, useState } from "react";
import { DIMENSIONS } from "@/domain/dimensions";
import { LEVEL_LABELS, type Level } from "@/domain/levels";
import { DEFAULT_THRESHOLD } from "@/domain/scoring";
import { levelFill } from "@/lib/colors";
import { BottomSheet } from "./BottomSheet";
import { Brand } from "./Brand";
import { PrivacyPromise } from "./PrivacyPromise";

interface OnboardingProps {
  open: boolean;
  onFinish: (values: { displayName: string; threshold: number }) => void;
}

const RANGES: Record<Level, string> = { 0: "0–19", 1: "20–39", 2: "40–59", 3: "60–79", 4: "80–100" };

/** First run, 3 short steps: the five wealths, the scale, then name and threshold. */
export function Onboarding({ open, onFinish }: OnboardingProps) {
  const [step, setStep] = useState(0);
  const [displayName, setDisplayName] = useState("");
  const [threshold, setThreshold] = useState(DEFAULT_THRESHOLD);
  const nameId = useId();
  const thresholdId = useId();

  const finish = () => onFinish({ displayName: displayName.trim(), threshold });
  const titles = ["Five kinds of wealth", "Score each from 0 to 100", "Make it yours"];

  return (
    <BottomSheet
      open={open}
      onClose={finish}
      title={titles[step] ?? ""}
      footer={
        <div className="flex items-center gap-3">
          <p className="text-sm text-muted" aria-live="polite">
            Step {step + 1} of 3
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
              onClick={() => (step < 2 ? setStep(step + 1) : finish())}
              className="h-12 rounded-xl bg-accent px-6 font-semibold text-accent-fg"
            >
              {step < 2 ? "Next" : "Start"}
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

      {step === 2 && (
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
