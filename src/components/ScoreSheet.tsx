"use client";

import { useEffect, useId, useRef, useState } from "react";
import { DIMENSIONS, getDimension, type DimensionId } from "@/domain/dimensions";
import { formatDay, type DateKey } from "@/domain/dates";
import { levelLabel, QUICK_PICKS, scoreToLevel } from "@/domain/levels";
import type { EntryDoc } from "@/db/schema";
import { NOTE_MAX } from "@/db/schema";
import { levelFill } from "@/lib/colors";
import { haptic } from "@/lib/device";
import { BottomSheet } from "./BottomSheet";
import { LinksEditor } from "./LinksEditor";

interface ScoreSheetProps {
  open: boolean;
  onClose: () => void;
  date: DateKey;
  isToday: boolean;
  entry: EntryDoc | null | undefined;
  /** A single area, or all five. */
  focus: DimensionId | "all";
  threshold: number;
  onScore: (id: DimensionId, value: number) => void;
  onClear: (id: DimensionId) => void;
  onNote: (id: DimensionId | "day", text: string) => void;
  /** Links attached to the day (optional, shown when scoring the whole day). */
  onAddLink?: (link: string) => Promise<boolean>;
  onRemoveLink?: (link: string) => void;
}

export function ScoreSheet({
  open,
  onClose,
  date,
  isToday,
  entry,
  focus,
  threshold,
  onScore,
  onClear,
  onNote,
  onAddLink,
  onRemoveLink,
}: ScoreSheetProps) {
  const dims = focus === "all" ? DIMENSIONS : [getDimension(focus)];
  const title =
    focus === "all" ? `Score ${isToday ? "your day" : formatDay(date, "EEEE d MMM")}` : getDimension(focus).label;

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="h-12 w-full rounded-xl bg-accent text-base font-semibold text-accent-fg active:opacity-90"
        >
          Done
        </button>
      }
    >
      <p className="mb-4 text-sm text-muted">
        0 to 100 in steps of 5. The Avg line is at {threshold}. Changes save as you go, and notes go into your Life
        Diary.
      </p>
      <ul className="flex flex-col gap-6">
        {dims.map((dim) => (
          <li key={dim.id}>
            <ScoreRow
              key={`${date}-${dim.id}-${open}`}
              id={dim.id}
              value={entry?.scores[dim.id]?.value}
              note={entry?.notes[dim.id] ?? ""}
              threshold={threshold}
              onScore={onScore}
              onClear={onClear}
              onNote={onNote}
            />
          </li>
        ))}
      </ul>
      {focus === "all" && (
        <NoteField
          key={`${date}-day-${open}`}
          label="Note for the day"
          initial={entry?.dayNote ?? ""}
          onSave={(text) => onNote("day", text)}
          startOpen={Boolean(entry?.dayNote)}
        />
      )}
      {focus === "all" && onAddLink && onRemoveLink && (
        <LinksEditor links={entry?.links ?? []} onAdd={onAddLink} onRemove={onRemoveLink} />
      )}
    </BottomSheet>
  );
}

interface ScoreRowProps {
  id: DimensionId;
  value: number | undefined;
  note: string;
  threshold: number;
  onScore: (id: DimensionId, value: number) => void;
  onClear: (id: DimensionId) => void;
  onNote: (id: DimensionId, text: string) => void;
}

export function ScoreRow({ id, value, note, threshold, onScore, onClear, onNote }: ScoreRowProps) {
  const dim = getDimension(id);
  const [draft, setDraft] = useState<number | undefined>(value);
  const [editing, setEditing] = useState(false);
  const [synced, setSynced] = useState(value);
  const timer = useRef<number | undefined>(undefined);
  const pending = useRef<number | undefined>(undefined);
  const labelId = useId();

  // Follow changes made elsewhere (for example "Fill in from tracked days"),
  // but never while the user is adjusting this row.
  if (value !== synced) {
    setSynced(value);
    if (!editing) setDraft(value);
  }

  // Save at most every 200 ms while dragging, and always flush on close.
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      if (pending.current !== undefined) onScore(id, pending.current);
    },
    [id, onScore],
  );

  const change = (next: number, immediate = false) => {
    setDraft(next);
    setEditing(true);
    pending.current = next;
    window.clearTimeout(timer.current);
    const flush = () => {
      if (pending.current !== undefined) onScore(id, pending.current);
      pending.current = undefined;
      setEditing(false);
    };
    if (immediate) flush();
    else timer.current = window.setTimeout(flush, 200);
  };

  const level = scoreToLevel(draft);
  const below = draft !== undefined && draft < threshold;

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={labelId} className="font-semibold">
            {dim.label}
          </h3>
          <p className="text-sm text-muted">{dim.prompt}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2" aria-live="polite">
          <span
            className="size-4 rounded border border-line"
            style={{ background: levelFill(level) }}
            aria-hidden
          />
          <span className={`text-2xl font-bold tabular-nums ${below ? "text-warning" : ""}`}>
            {draft ?? "–"}
          </span>
          <span className="w-16 text-sm text-muted">{levelLabel(draft)}</span>
        </div>
      </div>

      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={draft ?? 0}
        aria-labelledby={labelId}
        aria-valuetext={draft === undefined ? "Not scored" : `${draft}, ${levelLabel(draft)}`}
        onChange={(event) => change(Number(event.target.value))}
        onPointerUp={() => haptic()}
        className={`mt-2 h-11 w-full cursor-pointer ${draft === undefined ? "opacity-50" : ""}`}
      />

      <div className="mt-1 flex flex-wrap items-center gap-2">
        {QUICK_PICKS.map((pick) => (
          <button
            key={pick}
            type="button"
            onClick={() => {
              haptic();
              change(pick, true);
            }}
            aria-pressed={draft === pick}
            className={`h-11 min-w-12 rounded-full border px-3 text-sm font-medium tabular-nums ${
              draft === pick ? "border-accent bg-accent-soft" : "border-line hover:bg-surface"
            }`}
          >
            {pick}
          </button>
        ))}
        {draft !== undefined && (
          <button
            type="button"
            onClick={() => {
              window.clearTimeout(timer.current);
              pending.current = undefined;
              setDraft(undefined);
              onClear(id);
            }}
            className="ml-auto h-11 px-2 text-sm text-muted underline-offset-4 hover:underline"
          >
            Clear
          </button>
        )}
      </div>

      <NoteField
        label={`Note on ${dim.label}`}
        initial={note}
        onSave={(text) => onNote(id, text)}
        startOpen={Boolean(note)}
      />
    </div>
  );
}

export function NoteField({
  label,
  initial,
  onSave,
  startOpen,
}: {
  label: string;
  initial: string;
  onSave: (text: string) => void;
  startOpen: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  const [text, setText] = useState(initial);
  const id = useId();

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-1 h-11 text-sm font-medium text-accent underline-offset-4 hover:underline"
      >
        + Add note
      </button>
    );
  }

  return (
    <div className="mt-2">
      <label htmlFor={id} className="mb-1 block text-sm text-muted">
        {label}
      </label>
      <textarea
        id={id}
        value={text}
        maxLength={NOTE_MAX}
        rows={2}
        enterKeyHint="done"
        onChange={(event) => setText(event.target.value)}
        onBlur={() => text !== initial && onSave(text)}
        onFocus={(event) => {
          // keep the field above the on-screen keyboard
          const el = event.currentTarget;
          window.setTimeout(() => el.scrollIntoView({ block: "center", behavior: "smooth" }), 300);
        }}
        className="w-full resize-none rounded-xl border border-line bg-surface p-3 text-base"
      />
      <p className="text-right text-xs text-muted">
        {text.length}/{NOTE_MAX}
      </p>
    </div>
  );
}
