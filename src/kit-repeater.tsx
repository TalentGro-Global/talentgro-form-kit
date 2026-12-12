"use client";

/**
 * Form Kit repeater (round 18). The step header lives in `kit-steps.tsx`.
 *
 * Repeater ("Add another", for example education entries): add and remove
 * rows up to a max; focus moves into a new row; Remove asks nothing but shows
 * "Undo" for 5 seconds. Each row gets a stable key so typing never jumps.
 *
 * @module components/form-kit/kit-repeater
 */

import { useEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Delete02Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { cn } from "./cn.js";

/* ─── Repeater ───────────────────────────────────────────────────────────── */

export interface KitRepeaterRow<T> {
  /** Stable key (never the index). */
  key: string;
  value: T;
}

export interface KitRepeaterProps<T> {
  id: string;
  rows: ReadonlyArray<KitRepeaterRow<T>>;
  onChange: (rows: Array<KitRepeaterRow<T>>) => void;
  /** A new empty row's value. */
  makeEmpty: () => T;
  /** Draws one row; put the first input's id as `${rowId}-first` so focus can move to it. */
  renderRow: (row: KitRepeaterRow<T>, index: number, rowId: string) => React.ReactNode;
  /** Word for one row ("education"); used in "Add another education", "Education 2". */
  noun: string;
  max?: number;
  /** Rows that always stay (default 1). */
  min?: number;
  disabled?: boolean;
}

let keySeq = 0;
/** A fresh row key, for rows added by a tap. First rows rendered on the server need a fixed key ("first") so hydration matches. */
export function newRowKey(): string {
  keySeq += 1;
  return `r${Date.now().toString(36)}${keySeq}`;
}

const UNDO_MS = 5000;

export function KitRepeater<T>({ id, rows, onChange, makeEmpty, renderRow, noun, max = 5, min = 1, disabled }: KitRepeaterProps<T>): React.JSX.Element {
  const [removed, setRemoved] = useState<{ row: KitRepeaterRow<T>; index: number } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const title = noun.charAt(0).toUpperCase() + noun.slice(1);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  /** After the row renders, focus its first box (or the row itself). */
  function focusRow(key: string): void {
    requestAnimationFrame(() => {
      const el = document.getElementById(`${id}-${key}-first`) ?? document.getElementById(`${id}-${key}`);
      el?.focus();
      el?.scrollIntoView?.({ block: "nearest" });
    });
  }

  function add(): void {
    if (rows.length >= max) return;
    const row = { key: newRowKey(), value: makeEmpty() };
    onChange([...rows, row]);
    focusRow(row.key);
  }

  function remove(index: number): void {
    const row = rows[index];
    if (!row) return;
    onChange(rows.filter((_, i) => i !== index));
    setRemoved({ row, index });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setRemoved(null), UNDO_MS);
  }

  function undo(): void {
    if (!removed) return;
    const next = [...rows];
    next.splice(Math.min(removed.index, next.length), 0, removed.row);
    onChange(next.slice(0, max));
    focusRow(removed.row.key);
    setRemoved(null);
    window.clearTimeout(timer.current);
  }

  return (
    <div id={id}>
      <ol className="space-y-4">
        {rows.map((row, i) => {
          const rowId = `${id}-${row.key}`;
          return (
            <li key={row.key} id={rowId} tabIndex={-1} aria-labelledby={`${rowId}-t`} className="rounded-xl border border-[var(--fk-rule)] p-4 outline-none">
              <div className="mb-3 flex min-h-8 items-center justify-between gap-2">
                <h4 id={`${rowId}-t`} className="text-sm font-medium text-[var(--fk-lab)]">
                  {title} {i + 1}
                </h4>
                {rows.length > min && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => remove(i)}
                    aria-label={`Remove ${noun} ${i + 1}`}
                    className="-my-1.5 -mr-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-sm text-[var(--fk-tx2)] transition-colors duration-150 hover:bg-[var(--fk-hover)] hover:text-[var(--fk-rd-ink)] focus-visible:outline-2 focus-visible:outline-[var(--fk-or)]"
                  >
                    <HugeiconsIcon icon={Delete02Icon} className="size-[18px]" strokeWidth={1.8} aria-hidden="true" />
                    Remove
                  </button>
                )}
              </div>
              {renderRow(row, i, rowId)}
            </li>
          );
        })}
      </ol>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2" aria-live="polite">
        {rows.length < max ? (
          <button
            type="button"
            disabled={disabled}
            onClick={add}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-dashed border-[var(--fk-ctl)] px-4 text-[15px] font-medium text-[var(--fk-tx)] transition-[background-color,border-color] duration-150 hover:border-[var(--fk-or)] hover:bg-[var(--fk-or-tint)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fk-or)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <HugeiconsIcon icon={PlusSignIcon} className="size-[18px]" strokeWidth={2} aria-hidden="true" />
            Add another {noun}
          </button>
        ) : (
          <p className="text-sm text-[var(--fk-tx2)]">You can add up to {max}.</p>
        )}
        {removed && (
          <p className="flex items-center gap-2 text-sm text-[var(--fk-tx2)]">
            {title} {removed.index + 1} removed.
            <button type="button" onClick={undo} className="min-h-11 cursor-pointer rounded-lg px-2 font-medium text-[var(--fk-or-ink)] underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-[var(--fk-or)]">
              Undo
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
