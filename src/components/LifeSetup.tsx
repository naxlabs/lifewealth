"use client";

import { useId, useState, type FormEvent } from "react";
import { isDateKey, type DateKey } from "@/domain/dates";
import { DEFAULT_LIFE_YEARS, MAX_LIFE_YEARS } from "@/domain/life";

export interface LifeSetupValues {
  birthDate: DateKey;
  lifeYears: number;
  displayName: string;
}

interface LifeSetupProps {
  initial: Partial<LifeSetupValues>;
  today: DateKey;
  submitLabel: string;
  onSubmit: (values: LifeSetupValues) => void;
}

const QUICK_YEARS = [70, 80, 90, 100] as const;

/** Birth date, expected lifespan and name, used to draw the life calendar. */
export function LifeSetup({ initial, today, submitLabel, onSubmit }: LifeSetupProps) {
  const [birthDate, setBirthDate] = useState(initial.birthDate ?? "");
  const [lifeYears, setLifeYears] = useState(initial.lifeYears ?? DEFAULT_LIFE_YEARS);
  const [displayName, setDisplayName] = useState(initial.displayName ?? "");
  const [error, setError] = useState<string | null>(null);
  const birthId = useId();
  const yearsId = useId();
  const nameId = useId();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!isDateKey(birthDate) || birthDate > today) {
      setError("Enter a birth date that is not in the future.");
      return;
    }
    const age = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
    if (!Number.isInteger(lifeYears) || lifeYears < 1 || lifeYears > MAX_LIFE_YEARS) {
      setError(`Life expectancy must be between 1 and ${MAX_LIFE_YEARS} years.`);
      return;
    }
    if (lifeYears < age) {
      setError(`Life expectancy should be at least your current age (${age}).`);
      return;
    }
    setError(null);
    onSubmit({ birthDate, lifeYears, displayName: displayName.trim() });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <div>
        <label htmlFor={birthId} className="mb-1 block font-medium">
          Date of birth
        </label>
        <input
          id={birthId}
          type="date"
          required
          max={today}
          min="1900-01-01"
          value={birthDate}
          autoComplete="bday"
          onChange={(event) => setBirthDate(event.target.value)}
          className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-base"
        />
      </div>

      <div>
        <label htmlFor={yearsId} className="mb-1 block font-medium">
          Life expectancy (years)
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <input
            id={yearsId}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_LIFE_YEARS}
            value={Number.isNaN(lifeYears) ? "" : lifeYears}
            onChange={(event) => setLifeYears(event.target.valueAsNumber)}
            className="h-12 w-24 rounded-xl border border-line bg-surface px-3 text-base tabular-nums"
          />
          {QUICK_YEARS.map((years) => (
            <button
              key={years}
              type="button"
              aria-pressed={lifeYears === years}
              onClick={() => setLifeYears(years)}
              className={`h-11 min-w-12 rounded-full border px-3 text-sm font-medium ${
                lifeYears === years ? "border-accent bg-accent-soft" : "border-line hover:bg-surface"
              }`}
            >
              {years}
            </button>
          ))}
        </div>
        <p className="mt-1 text-sm text-muted">The classic life calendar uses 90 years. Pick what feels right for you.</p>
      </div>

      <div>
        <label htmlFor={nameId} className="mb-1 block font-medium">
          Name <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id={nameId}
          value={displayName}
          maxLength={40}
          autoComplete="given-name"
          onChange={(event) => setDisplayName(event.target.value)}
          className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-base"
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-warning">
          {error}
        </p>
      )}

      <p className="text-sm text-muted">Your birth date stays on this device. It is only included in exports you make.</p>

      <button type="submit" className="h-12 w-full rounded-xl bg-accent text-base font-semibold text-accent-fg">
        {submitLabel}
      </button>
    </form>
  );
}
