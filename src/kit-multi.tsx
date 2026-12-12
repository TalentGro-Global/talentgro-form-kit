"use client";

/**
 * Form Kit multi-select with chips and tag input (round 18).
 *
 * Multi-select: a searchable menu (Base UI Combobox, `multiple`); picked items
 * show as removable chips in the box; Backspace in an empty search removes
 * the last chip; an optional max ("You can pick up to 5"). Long lists (1000+)
 * stay fast: the filter runs in memory and at most 50 rows render, with
 * "Keep typing to see more" under them.
 *
 * Tag input: free text; Enter or a comma adds, duplicates are skipped (any
 * case), spaces trimmed, a max count and a max length per tag, and pasting
 * "a, b, c" adds three.
 *
 * @module components/form-kit/kit-multi
 */

import { useId, useMemo, useRef, useState } from "react";
import { Combobox } from "@base-ui/react/combobox";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { cn } from "./cn.js";
import { kitBox } from "./kit-field.js";
import { KIT_MENU, KIT_NOTE } from "./kit-styles.js";

/* ─── Shared chip ────────────────────────────────────────────────────────── */

/** Calm, neutral chips (owner, round 19: no orange in the box). The tick in the open menu stays orange. */
const CHIP =
  "inline-flex min-h-8 max-w-full items-center gap-0.5 rounded-lg border border-[var(--fk-rule)] bg-[var(--fk-hover)] py-[3px] pr-0 pl-2.5 text-[15px] leading-tight text-[var(--fk-tx)]";
/** The remove cross: a 32 px tap area, grey, darker on hover. */
const CHIP_X =
  "-my-[3px] grid size-8 shrink-0 cursor-pointer place-items-center rounded-md text-[var(--fk-tx2)] transition-colors duration-150 hover:text-[var(--fk-tx)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--fk-or)] disabled:cursor-not-allowed";

/* ─── Search rules (pure, tested) ────────────────────────────────────────── */

export interface KitMultiOption {
  id: string;
  label: string;
  /** Extra words the search also matches. */
  keywords?: string;
}

const norm = (s: string): string =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/**
 * Filters in memory: labels that start with the query first, then the rest
 * that contain it. Returns at most `limit` rows and whether more matched.
 */
export function filterKitOptions<T extends KitMultiOption>(options: readonly T[], query: string, limit = 50): { rows: T[]; more: boolean } {
  const q = norm(query);
  const starts: T[] = [];
  const contains: T[] = [];
  for (const o of options) {
    if (!q) {
      starts.push(o);
    } else {
      const label = norm(o.label);
      if (label.startsWith(q)) starts.push(o);
      else if (label.includes(q) || (o.keywords && norm(o.keywords).includes(q))) contains.push(o);
    }
    // Stop early: more than the limit is enough to say "Keep typing".
    if (starts.length > limit) break;
  }
  const all = [...starts, ...contains];
  return { rows: all.slice(0, limit), more: all.length > limit };
}

/* ─── Multi-select with chips ────────────────────────────────────────────── */

export interface KitMultiSelectProps {
  id: string;
  options: readonly KitMultiOption[];
  value: readonly string[];
  onChange: (ids: string[]) => void;
  /** Most picks allowed; shows "You can pick up to 5". */
  max?: number;
  placeholder?: string;
  invalid?: boolean;
  disabled?: boolean;
  /** Rows rendered at once (default 50). */
  limit?: number;
}

export function KitMultiSelect({ id, options, value, onChange, max, placeholder = "Search and pick", invalid, disabled, limit = 50 }: KitMultiSelectProps): React.JSX.Element {
  const [query, setQuery] = useState("");
  const [full, setFull] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const noteId = useId();
  const byId = useMemo(() => new Map(options.map((o) => [o.id, o])), [options]);
  const { rows, more } = useMemo(() => filterKitOptions(options, query, limit), [options, query, limit]);
  const rowIds = useMemo(() => rows.map((r) => r.id), [rows]);
  const atMax = max !== undefined && value.length >= max;
  const label = (oid: string): string => byId.get(oid)?.label ?? oid;
  const described = cn(invalid && `${id}-error`, max !== undefined && noteId) || undefined;

  return (
    <div>
      <Combobox.Root<string, true>
        multiple
        autoHighlight
        items={options.map((o) => o.id)}
        filteredItems={rowIds}
        value={value as string[]}
        onValueChange={(next) => {
          if (max !== undefined && next.length > max) {
            setFull(true);
            return;
          }
          setFull(false);
          onChange(next);
        }}
        inputValue={query}
        onInputValueChange={(q) => setQuery(q)}
        itemToStringLabel={label}
        disabled={disabled}
      >
        <Combobox.InputGroup
          ref={boxRef}
          className={kitBox(invalid, cn("h-auto min-h-11 w-full cursor-text flex-wrap gap-1.5 px-2 py-1.5", disabled && "cursor-not-allowed opacity-60"))}
        >
          <Combobox.Chips className="contents">
            {value.map((oid) => (
              <Combobox.Chip key={oid} className={CHIP} aria-label={label(oid)}>
                <span className="min-w-0 [overflow-wrap:anywhere]">{label(oid)}</span>
                <Combobox.ChipRemove className={CHIP_X} aria-label={`Remove ${label(oid)}`}>
                  <HugeiconsIcon icon={Cancel01Icon} className="size-4" strokeWidth={1.6} aria-hidden="true" />
                </Combobox.ChipRemove>
              </Combobox.Chip>
            ))}
          </Combobox.Chips>
          <Combobox.Input
            id={id}
            placeholder={value.length ? "" : placeholder}
            aria-invalid={invalid || undefined}
            aria-describedby={described}
            onKeyDown={(e) => {
              // Backspace in an empty search removes the last chip.
              if (e.key === "Backspace" && !query && value.length && !e.repeat) {
                e.preventDefault();
                setFull(false);
                onChange(value.slice(0, -1));
              }
            }}
            className="fk-input h-8 min-w-[8rem] flex-1 bg-transparent px-1.5 text-base text-[var(--fk-tx)] outline-none"
          />
        </Combobox.InputGroup>
        <Combobox.Portal>
          <Combobox.Positioner anchor={boxRef} side="bottom" align="start" sideOffset={6} collisionPadding={8} className="z-[1000]">
            <Combobox.Popup className={cn(KIT_MENU, "w-[var(--anchor-width)] max-w-[calc(100vw-16px)] p-1.5")}>
              <Combobox.Empty>
                <p className="px-3 py-2.5 text-[15px] text-[var(--fk-tx2)]">No results. Try other words.</p>
              </Combobox.Empty>
              <Combobox.List className="fk-scroll max-h-[min(270px,calc(var(--available-height,400px)-16px))] overflow-y-auto outline-none">
                {(oid: string) => {
                  const on = value.includes(oid);
                  const blocked = atMax && !on;
                  return (
                    <Combobox.Item
                      key={oid}
                      value={oid}
                      disabled={blocked}
                      className={cn(
                        "flex min-h-[38px] cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[15px] leading-snug text-[var(--fk-tx)] outline-none select-none data-highlighted:bg-[var(--fk-hover)] data-selected:bg-[var(--fk-or-tint)] data-disabled:cursor-not-allowed data-disabled:opacity-50",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-[18px] shrink-0 place-items-center rounded-[5px] border-[1.5px] transition-[background-color,border-color] duration-150",
                          on ? "border-[var(--fk-or)] bg-[var(--fk-or)]" : "border-[var(--fk-ctl)] bg-[var(--fk-field)]",
                        )}
                        aria-hidden="true"
                      >
                        {on && <HugeiconsIcon icon={Tick02Icon} className="size-3 text-white" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{label(oid)}</span>
                    </Combobox.Item>
                  );
                }}
              </Combobox.List>
              {more && <p className="border-t border-[var(--fk-rule)] px-3 pt-2 pb-1 text-[13px] text-[var(--fk-tx2)]">Keep typing to see more.</p>}
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
      {max !== undefined && (
        <p id={noteId} className={cn(KIT_NOTE, full && "text-[var(--fk-am-ink)]")} aria-live="polite">
          {full ? `You can pick up to ${max}. Remove one to add another.` : `You can pick up to ${max}.`}
        </p>
      )}
    </div>
  );
}

/* ─── Tag input rules (pure, tested) ─────────────────────────────────────── */

export interface KitTagRules {
  max?: number;
  maxLength?: number;
}

/**
 * Adds the tags in `raw` (split on commas and new lines) to `tags`: trims
 * spaces, skips empty and duplicate ones (any case), cuts at `max`. Returns
 * the new list and a short note when something was skipped.
 */
export function addKitTags(tags: readonly string[], raw: string, { max = 10, maxLength = 30 }: KitTagRules = {}): { tags: string[]; note: string | null } {
  const next = [...tags];
  const seen = new Set(tags.map((t) => t.toLowerCase()));
  let note: string | null = null;
  for (const part of raw.split(/[,\n;]+/)) {
    const tag = part.replace(/\s+/g, " ").trim();
    if (!tag) continue;
    if (tag.length > maxLength) {
      note = `Keep each one under ${maxLength + 1} letters.`;
      continue;
    }
    if (seen.has(tag.toLowerCase())) {
      note = `"${tag}" is already added.`;
      continue;
    }
    if (next.length >= max) {
      note = `You can add up to ${max}.`;
      break;
    }
    seen.add(tag.toLowerCase());
    next.push(tag);
  }
  return { tags: next, note };
}

/* ─── Tag input ──────────────────────────────────────────────────────────── */

export interface KitTagInputProps extends KitTagRules {
  id: string;
  value: readonly string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  invalid?: boolean;
  disabled?: boolean;
}

export function KitTagInput({ id, value, onChange, max = 10, maxLength = 30, placeholder = "Type and press Enter", invalid, disabled }: KitTagInputProps): React.JSX.Element {
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const noteId = `${id}-note`;

  function commit(raw: string): void {
    const r = addKitTags(value, raw, { max, maxLength });
    setNote(r.note);
    if (r.tags.length !== value.length) onChange(r.tags);
  }

  return (
    <div>
      <div
        className={kitBox(invalid, cn("h-auto min-h-11 w-full cursor-text flex-wrap gap-1.5 px-2 py-1.5", disabled && "cursor-not-allowed opacity-60"))}
        onClick={() => inputRef.current?.focus()}
      >
        <ul className="contents" aria-label="Added">
          {value.map((t) => (
            <li key={t} className={CHIP}>
              <span className="min-w-0 [overflow-wrap:anywhere]">{t}</span>
              <button
                type="button"
                disabled={disabled}
                aria-label={`Remove ${t}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onChange(value.filter((x) => x !== t));
                  setNote(null);
                  inputRef.current?.focus();
                }}
                className={CHIP_X}
              >
                <HugeiconsIcon icon={Cancel01Icon} className="size-4" strokeWidth={1.6} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <input
          ref={inputRef}
          id={id}
          value={draft}
          disabled={disabled}
          enterKeyHint="done"
          autoComplete="off"
          placeholder={value.length ? "" : placeholder}
          aria-invalid={invalid || undefined}
          aria-describedby={cn(invalid && `${id}-error`, noteId) || undefined}
          onChange={(e) => {
            const v = e.target.value;
            if (v.includes(",")) {
              const parts = v.split(",");
              const rest = parts.pop() ?? "";
              commit(parts.join(","));
              setDraft(rest.slice(0, maxLength + 1));
            } else {
              setNote(null);
              setDraft(v.slice(0, maxLength + 1));
            }
          }}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text");
            if (/[,\n;]/.test(text)) {
              e.preventDefault();
              commit(draft + text);
              setDraft("");
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (draft.trim()) {
                commit(draft);
                setDraft("");
              }
            } else if (e.key === "Backspace" && !draft && value.length) {
              onChange(value.slice(0, -1));
            }
          }}
          onBlur={() => {
            if (draft.trim()) {
              commit(draft);
              setDraft("");
            }
          }}
          className="fk-input h-8 min-w-[8rem] flex-1 bg-transparent px-1.5 text-base text-[var(--fk-tx)] outline-none"
        />
      </div>
      <p id={noteId} className={cn(KIT_NOTE, note && "text-[var(--fk-am-ink)]")} aria-live="polite">
        {note ?? `${value.length} of ${max}. Press Enter or a comma to add.`}
      </p>
    </div>
  );
}
