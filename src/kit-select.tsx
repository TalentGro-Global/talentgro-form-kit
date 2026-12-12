"use client";

/**
 * Form Kit select menu: one set of menus everywhere (owner, 11 Dec 2026).
 *
 * A box with "Select one" inside, a grey chevron, and a menu that opens above
 * everything (Base UI popover, so a dialog never cuts it off) and upward when
 * there is no room below. Plain grey icons, rows 38 px, long text cut with
 * "...", picked rows tinted, a thin light scrollbar and a "Scroll" chip that
 * scrolls the list when tapped. Long lists get a search box; `multi` picks
 * several. Keyboard: arrows, Home, End, Enter, Esc, and typing searches.
 *
 * @module components/form-kit/kit-select
 */

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { ArrowDown01Icon, Search01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { cn } from "./cn.js";
import { kitBox } from "./kit-field.js";
import { KIT_MENU } from "./kit-styles.js";

export interface KitOption {
  id: string;
  label: string;
  icon?: IconSvgElement;
  /** Small grey text at the end of the row (a dial code). */
  end?: string;
  /** Extra words the search also matches. */
  keywords?: string;
}

interface Common {
  id: string;
  options: readonly KitOption[];
  placeholder?: string;
  invalid?: boolean;
  /** Search box at the top. Default: on for more than 8 options. */
  search?: boolean;
  disabled?: boolean;
  onBlur?: () => void;
  /** Accessible name when the label is not a `<label for>` (rare). */
  ariaLabel?: string;
  className?: string;
  /** Replaces the text in the box (the phone box shows only "+91"). */
  triggerContent?: React.ReactNode;
}

export type KitSelectProps =
  | (Common & { multi?: false; value: string; onChange: (id: string) => void })
  | (Common & { multi: true; value: readonly string[]; onChange: (ids: string[]) => void });

const ROW = 38;

/** Lower-case text without accents, for search. */
function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

export function KitSelect(props: KitSelectProps): React.JSX.Element {
  const { id, options, placeholder = "Select one", invalid, disabled, onBlur, ariaLabel, className, triggerContent } = props;
  const multi = props.multi === true;
  const picked = useMemo(() => (multi ? (props.value as readonly string[]) : props.value ? [props.value as string] : []), [multi, props.value]);
  const showSearch = props.search ?? options.length > 8;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [moreBelow, setMoreBelow] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const shown = useMemo(() => {
    const q = norm(query);
    if (!q) return options;
    const starts = options.filter((o) => norm(o.label).startsWith(q));
    const rest = options.filter((o) => !norm(o.label).startsWith(q) && norm(`${o.label} ${o.keywords ?? ""} ${o.end ?? ""}`).includes(q));
    return [...starts, ...rest];
  }, [options, query]);

  // On open: start on the picked row and show it.
  useEffect(() => {
    if (!open) return;
    const i = Math.max(
      0,
      options.findIndex((o) => picked.includes(o.id)),
    );
    setActive(i);
    setQuery("");
    const t = window.setTimeout(() => {
      listRef.current?.querySelector<HTMLElement>(`[data-index="${i}"]`)?.scrollIntoView?.({ block: "nearest" });
      updateMore();
    }, 0);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per opening
  }, [open]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView?.({ block: "nearest" });
  }, [active]);

  useEffect(() => {
    setActive(0);
    updateMore();
  }, [query]);

  function updateMore(): void {
    const el = listRef.current;
    setMoreBelow(!!el && el.scrollHeight - el.scrollTop - el.clientHeight > 4);
  }

  function pick(optId: string): void {
    if (props.multi) {
      const next = picked.includes(optId) ? picked.filter((p) => p !== optId) : [...picked, optId];
      props.onChange(next);
    } else {
      props.onChange(optId);
      setOpen(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent): void {
    const last = shown.length - 1;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(last, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Home" && !showSearch) {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End" && !showSearch) {
      e.preventDefault();
      setActive(last);
    } else if (e.key === "PageDown") {
      e.preventDefault();
      setActive((a) => Math.min(last, a + 6));
    } else if (e.key === "PageUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 6));
    } else if (e.key === "Enter" || (e.key === " " && !showSearch)) {
      e.preventDefault();
      const o = shown[active];
      if (o) pick(o.id);
    } else if (e.key === "Tab") {
      setOpen(false);
    } else if (!showSearch && e.key.length === 1 && /\S/.test(e.key)) {
      // Type a letter to jump to the next option that starts with it.
      const k = e.key.toLowerCase();
      const from = shown.findIndex((o, i) => i > active && norm(o.label).startsWith(k));
      const i = from >= 0 ? from : shown.findIndex((o) => norm(o.label).startsWith(k));
      if (i >= 0) setActive(i);
    }
  }

  const labels = options.filter((o) => picked.includes(o.id)).map((o) => o.label);
  const display = labels.join(", ");

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) onBlur?.();
      }}
    >
      <Popover.Trigger
        disabled={disabled}
        render={
          <button
            id={id}
            type="button"
            role="combobox"
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? `${id}-error` : undefined}
            aria-label={ariaLabel}
            onKeyDown={(e) => {
              if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
                e.preventDefault();
                setOpen(true);
              }
            }}
            className={cn(
              kitBox(invalid, "h-auto min-h-11 w-full cursor-pointer gap-2.5 py-2.5 pr-3 pl-3.5 text-left text-base leading-snug outline-none"),
              "focus-visible:border-[var(--fk-or)] focus-visible:shadow-[0_1px_2px_rgba(16,24,40,0.05),0_0_0_4px_rgba(239,72,7,0.14)]",
              open && "border-[var(--fk-or)] shadow-[0_1px_2px_rgba(16,24,40,0.05),0_0_0_4px_rgba(239,72,7,0.14)]",
              disabled && "cursor-not-allowed opacity-60",
              className,
            )}
          />
        }
      >
        {triggerContent ?? (
          // Never cut with "...": a long pick wraps and the box grows (owner, round 18).
          <span className={cn("min-w-0 flex-1 [overflow-wrap:anywhere]", display ? "text-[var(--fk-tx)]" : "text-[var(--fk-ph)]")}>{display || placeholder}</span>
        )}
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          className={cn("size-5 shrink-0 text-[var(--fk-tx2)] transition-transform duration-200", open && "rotate-180")}
          strokeWidth={1.8}
          aria-hidden="true"
        />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="start" sideOffset={6} collisionPadding={8} className="z-[1000]">
          <Popover.Popup
            initialFocus={showSearch ? searchRef : listRef}
            finalFocus
            onKeyDown={onKeyDown}
            className={cn(KIT_MENU, "flex w-[max(var(--anchor-width),220px)] max-w-[calc(100vw-16px)] flex-col p-1.5")}
          >
            {showSearch && (
              <div className="relative mb-1.5">
                <HugeiconsIcon
                  icon={Search01Icon}
                  className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-[var(--fk-tx3)]"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
                <input
                  ref={searchRef}
                  type="text"
                  role="searchbox"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search"
                  aria-label="Search the list"
                  aria-controls={listId}
                  aria-activedescendant={shown[active] ? `${listId}-${active}` : undefined}
                  autoComplete="off"
                  spellCheck={false}
                  className="fk-input h-10 w-full rounded-lg border border-[var(--fk-rule)] bg-[var(--fk-bg)] pr-3 pl-9 text-base text-[var(--fk-tx)] outline-none focus:border-[var(--fk-or)]"
                />
              </div>
            )}
            <div className="relative">
              <ul
                ref={listRef}
                id={listId}
                role="listbox"
                tabIndex={showSearch ? -1 : 0}
                aria-multiselectable={multi || undefined}
                aria-labelledby={id}
                aria-activedescendant={!showSearch && shown[active] ? `${listId}-${active}` : undefined}
                onScroll={updateMore}
                style={{ maxHeight: `min(${ROW * 7 + 4}px, calc(var(--available-height, 400px) - ${showSearch ? 64 : 16}px))` }}
                className="fk-scroll overflow-y-auto outline-none"
              >
                {shown.length === 0 && <li className="px-3 py-2.5 text-[15px] text-[var(--fk-tx2)]">No match. Try other words.</li>}
                {shown.map((o, i) => {
                  const on = picked.includes(o.id);
                  return (
                    <li
                      key={o.id}
                      id={`${listId}-${i}`}
                      data-index={i}
                      role="option"
                      aria-selected={on}
                      onPointerMove={() => setActive(i)}
                      onClick={() => pick(o.id)}
                      className={cn(
                        "flex min-h-[38px] cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[15px] leading-snug text-[var(--fk-tx)] select-none",
                        on ? "bg-[var(--fk-or-tint)]" : i === active && "bg-[var(--fk-hover)]",
                        on && i === active && "bg-[var(--fk-or-tint2)]",
                      )}
                    >
                      {multi && (
                        <span
                          className={cn(
                            "grid size-[18px] shrink-0 place-items-center rounded-[5px] border-[1.5px] transition-[background-color,border-color] duration-150",
                            on ? "border-[var(--fk-or)] bg-[var(--fk-or)]" : "border-[var(--fk-ctl)] bg-[var(--fk-field)]",
                          )}
                          aria-hidden="true"
                        >
                          {on && <HugeiconsIcon icon={Tick02Icon} className="size-3 text-white" strokeWidth={3} />}
                        </span>
                      )}
                      {o.icon && <HugeiconsIcon icon={o.icon} className="size-[18px] shrink-0 text-[var(--fk-tx2)]" strokeWidth={1.7} aria-hidden="true" />}
                      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{o.label}</span>
                      {o.end && <span className="shrink-0 text-sm text-[var(--fk-tx2)] tabular-nums">{o.end}</span>}
                      {!multi && on && <HugeiconsIcon icon={Tick02Icon} className="size-[18px] shrink-0 text-[var(--fk-or-ink)]" strokeWidth={2.2} aria-hidden="true" />}
                    </li>
                  );
                })}
              </ul>
              {moreBelow && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => listRef.current?.scrollBy({ top: ROW * 4, behavior: "smooth" })}
                  className="absolute bottom-1.5 left-1/2 inline-flex h-7 -translate-x-1/2 cursor-pointer items-center gap-1 rounded-full border border-[var(--fk-rule)] bg-[var(--fk-panel)] px-2.5 text-[13px] text-[var(--fk-tx2)] shadow-[var(--fk-shadow-box)] hover:text-[var(--fk-tx)]"
                >
                  Scroll
                  <HugeiconsIcon icon={ArrowDown01Icon} className="size-3.5" strokeWidth={2} aria-hidden="true" />
                </button>
              )}
            </div>
            {multi && (
              <div className="mt-1.5 flex justify-end border-t border-[var(--fk-rule)] px-1 pt-1.5">
                <Popover.Close className="h-9 cursor-pointer rounded-lg px-3 text-[15px] font-medium text-[var(--fk-or-ink)] hover:bg-[var(--fk-or-tint)]">Done</Popover.Close>
              </div>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
