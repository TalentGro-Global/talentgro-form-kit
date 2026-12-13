'use client';
/**
 * Search and filters: the search box, the quick filter (at most 2 in the top
 * bar, laptop only), the Filter button with its count, the Filter sheet (right
 * side on a laptop, bottom sheet on a phone with "Sort By" first), and the slim
 * chips line with Clear All (laptop only).
 *
 * @module data-grid/filters
 */
import { Dialog } from '@base-ui/react/dialog';
import { Menu } from '@base-ui/react/menu';
import {
  ArrowDown01Icon,
  Cancel01Icon,
  FilterHorizontalIcon,
  Search01Icon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import type { RowData } from '@tanstack/react-table';
import { useEffect, useId, useState } from 'react';
import { GridIcon, useGridPortal } from './cells.js';
import {
  countActiveFilters,
  isFilterValueActive,
  type DateRangeValue,
  type FilterValue,
  type GridSort,
} from './model.js';
import type { GridFilter } from './types.js';
import type { DataGridApi } from './use-data-grid.js';

const listOf = (value: FilterValue | undefined): string[] =>
  value === undefined ? [] : typeof value === 'string' ? (value ? [value] : []) : Array.isArray(value) ? [...(value as readonly string[])] : [];

const optionLabel = <Row,>(filter: GridFilter<Row>, value: string) =>
  filter.options?.find((option) => option.value === value)?.label ?? value;

/** A date range in words: the preset's label, or "1 Dec 2026 to 13 Dec 2026". */
export function rangeLabel<Row>(filter: GridFilter<Row>, range: DateRangeValue): string {
  if (range.preset) return optionLabel(filter, range.preset);
  const day = (iso: string) => {
    const t = Date.parse(iso);
    return Number.isNaN(t)
      ? iso
      : new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(t);
  };
  if (range.from && range.to) return `${day(range.from)} to ${day(range.to)}`;
  if (range.from) return `From ${day(range.from)}`;
  return range.to ? `Until ${day(range.to)}` : '';
}

// ------------------------------------------------------------------ search

export function SearchBox({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** Screen-reader words ("Search contacts by name, email or city"). */
  label?: string;
}) {
  return (
    <div className="tgg-search" role="search">
      <GridIcon icon={Search01Icon} />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && value) {
            event.preventDefault();
            onChange('');
          }
        }}
      />
      {value ? (
        <button type="button" className="tgg-search-clear" onClick={() => onChange('')} aria-label="Clear search">
          <GridIcon icon={Cancel01Icon} size={14} />
        </button>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------ quick filter

/** A filter in the top bar: a menu of choices. Its button says what is picked ("Stage · Qualified"). */
export function QuickFilter<Row>({
  filter,
  value,
  onChange,
}: {
  filter: GridFilter<Row>;
  value: FilterValue | undefined;
  onChange: (value: FilterValue | undefined) => void;
}) {
  const container = useGridPortal();
  const single = filter.kind === 'single';
  const picked = listOf(value);
  const summary =
    picked.length === 1 ? optionLabel(filter, picked[0] as string) : picked.length > 1 ? `${String(picked.length)} selected` : null;
  return (
    <Menu.Root>
      <Menu.Trigger
        className="tgg-qf"
        data-active={picked.length > 0 || undefined}
        aria-label={summary ? `${filter.label}: ${summary}` : filter.label}
      >
        <span>{filter.label}</span>
        {summary ? (
          <>
            <span aria-hidden="true">·</span>
            <span className="tgg-qf-value">{summary}</span>
          </>
        ) : null}
        <GridIcon icon={ArrowDown01Icon} size={14} />
      </Menu.Trigger>
      <Menu.Portal container={container}>
        <Menu.Positioner className="tgg-positioner tg-grid-layer" sideOffset={6} align="start">
          <Menu.Popup className="tgg-popup">
            {(filter.options ?? []).map((option) => (
              <Menu.CheckboxItem
                key={option.value}
                className="tgg-menu-item"
                checked={picked.includes(option.value)}
                closeOnClick={single}
                onCheckedChange={(on) => {
                  if (single) onChange(on ? option.value : undefined);
                  else onChange(on ? [...picked, option.value] : picked.filter((v) => v !== option.value));
                }}
              >
                <span className="tgg-menu-check" data-round={single || undefined}>
                  <Menu.CheckboxItemIndicator>
                    <GridIcon icon={Tick02Icon} size={12} />
                  </Menu.CheckboxItemIndicator>
                </span>
                {option.label}
              </Menu.CheckboxItem>
            ))}
            {picked.length > 0 ? (
              <>
                <div className="tgg-menu-sep" />
                <Menu.Item className="tgg-menu-item" onClick={() => onChange(undefined)}>
                  Clear {filter.label}
                </Menu.Item>
              </>
            ) : null}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

// ------------------------------------------------------------------ filter button

/** Opens the Filter sheet. Shows how many sheet filters are on ("Filter 2"). */
export function FilterButton({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button
      type="button"
      className="tgg-btn"
      data-active={count > 0 || undefined}
      onClick={onClick}
      aria-haspopup="dialog"
    >
      <GridIcon icon={FilterHorizontalIcon} />
      Filter
      {count > 0 ? (
        <>
          <span className="tgg-count">{count}</span>
          <span className="tgg-sr"> on</span>
        </>
      ) : null}
    </button>
  );
}

// ------------------------------------------------------------------ chips

/**
 * The slim line under the top bar (laptop only), while sheet filters are on:
 * one removable chip per value and Clear All, which clears only the sheet's
 * filters (a quick filter's button already says what it holds).
 */
export function FilterChips<Row extends RowData>({ grid }: { grid: DataGridApi<Row> }) {
  const chips: { key: string; label: string; value: string; remove: () => void }[] = [];
  for (const filter of grid.sheetFilters) {
    const value = grid.state.filters[filter.key];
    if (!isFilterValueActive(value)) continue;
    if (filter.kind === 'date-range') {
      chips.push({
        key: filter.key,
        label: filter.label,
        value: rangeLabel(filter, value as DateRangeValue),
        remove: () => grid.setFilter(filter.key, undefined),
      });
      continue;
    }
    const picked = listOf(value);
    for (const item of picked) {
      chips.push({
        key: `${filter.key}:${item}`,
        label: filter.label,
        value: optionLabel(filter, item),
        remove: () =>
          grid.setFilter(
            filter.key,
            filter.kind === 'single' ? undefined : picked.filter((v) => v !== item),
          ),
      });
    }
  }
  if (chips.length === 0) return null;
  return (
    <div className="tgg-chips" role="group" aria-label="Filters on">
      {chips.map((chip) => (
        <span className="tgg-chip" key={chip.key}>
          <span className="tgg-chip-key">{chip.label}:</span> {chip.value}
          <button type="button" onClick={chip.remove} aria-label={`Remove ${chip.label} ${chip.value}`}>
            <GridIcon icon={Cancel01Icon} size={12} />
          </button>
        </span>
      ))}
      <button type="button" className="tgg-link" onClick={grid.clearSheetFilters}>
        Clear All
      </button>
    </div>
  );
}

// ------------------------------------------------------------------ the sheet

function ChoiceGroup({
  title,
  options,
  picked,
  single,
  onChange,
}: {
  title: string;
  options: readonly { value: string; label: string }[];
  picked: string[];
  single: boolean;
  onChange: (next: string[]) => void;
}) {
  const id = useId();
  return (
    <div className="tgg-fgroup" role="group" aria-labelledby={id}>
      <div className="tgg-fgroup-title">
        <span id={id}>{title}</span>
        {picked.length > 0 ? (
          <button type="button" className="tgg-link" onClick={() => onChange([])} aria-label={`Clear ${title}`}>
            Clear
          </button>
        ) : null}
      </div>
      <div className="tgg-opts">
        {options.map((option) => {
          const on = picked.includes(option.value);
          return (
            <button
              type="button"
              key={option.value}
              className="tgg-opt"
              aria-pressed={on}
              onClick={() =>
                onChange(single ? (on ? [] : [option.value]) : on ? picked.filter((v) => v !== option.value) : [...picked, option.value])
              }
            >
              {on ? <GridIcon icon={Tick02Icon} size={14} /> : null}
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DateRangeGroup<Row>({
  filter,
  value,
  onChange,
}: {
  filter: GridFilter<Row>;
  value: DateRangeValue;
  onChange: (next: DateRangeValue) => void;
}) {
  const id = useId();
  const custom = Boolean(value.from || value.to);
  const choices = [{ value: '', label: 'Any Time' }, ...(filter.options ?? [])];
  return (
    <div className="tgg-fgroup" role="group" aria-labelledby={id}>
      <div className="tgg-fgroup-title">
        <span id={id}>{filter.label}</span>
      </div>
      <div className="tgg-opts" role="radiogroup" aria-labelledby={id}>
        {choices.map((choice) => {
          const on = !custom && (value.preset ?? '') === choice.value;
          return (
            <button
              type="button"
              role="radio"
              key={choice.value || 'any'}
              className="tgg-opt"
              aria-checked={on}
              onClick={() => onChange(choice.value ? { preset: choice.value } : {})}
            >
              {choice.label}
            </button>
          );
        })}
      </div>
      {filter.customRange !== false ? (
        <div className="tgg-range">
          <label>
            <span>From</span>
            <input
              type="date"
              value={value.from ?? ''}
              max={value.to}
              onChange={(event) => onChange({ from: event.target.value || undefined, to: value.to })}
            />
          </label>
          <label>
            <span>To</span>
            <input
              type="date"
              value={value.to ?? ''}
              min={value.from}
              onChange={(event) => onChange({ from: value.from, to: event.target.value || undefined })}
            />
          </label>
        </div>
      ) : null}
    </div>
  );
}

/**
 * The Filter sheet: one section per filter that is not a quick filter. Changes
 * wait as a draft until Apply; Reset empties the draft; Apply shows how many
 * filters the draft holds. On a phone it is a bottom sheet with "Sort By" first.
 */
export function FilterSheet<Row extends RowData>({
  grid,
  open,
  onOpenChange,
}: {
  grid: DataGridApi<Row>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const container = useGridPortal();
  const applied = grid.state.filters;
  const appliedSort = grid.state.sort;
  const withSort = grid.phone && grid.sortChoices.length > 0;
  const [draft, setDraft] = useState<Record<string, FilterValue>>({ ...applied });
  const [draftSort, setDraftSort] = useState<GridSort | null>(appliedSort);
  useEffect(() => {
    if (open) {
      setDraft({ ...applied });
      setDraftSort(appliedSort);
    }
  }, [open, applied, appliedSort]);
  const keys = grid.sheetFilters.map((filter) => filter.key);
  const pick = (values: Readonly<Record<string, FilterValue>>) =>
    JSON.stringify(keys.map((key) => (isFilterValueActive(values[key]) ? values[key] : null)));
  const sortChanged = withSort && JSON.stringify(draftSort) !== JSON.stringify(appliedSort);
  const changed = pick(draft) !== pick(applied) || sortChanged;
  const draftCount = countActiveFilters(draft, keys);
  const set = (key: string, value: FilterValue | undefined) =>
    setDraft((current) => {
      const next = { ...current };
      if (value === undefined || !isFilterValueActive(value)) delete next[key];
      else next[key] = value;
      return next;
    });
  const reset = () => {
    setDraft((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !keys.includes(key))));
    if (withSort) setDraftSort(null);
  };
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal container={container}>
        <Dialog.Backdrop className="tgg-backdrop tg-grid-layer" />
        <Dialog.Popup className="tgg-sheet tg-grid-layer" data-phone={grid.phone || undefined}>
          <div className="tgg-sheet-head">
            <Dialog.Title className="tgg-sheet-title">Filters</Dialog.Title>
            <Dialog.Close className="tgg-btn tgg-btn-ghost tgg-btn-icon" aria-label="Close filters">
              <GridIcon icon={Cancel01Icon} />
            </Dialog.Close>
          </div>
          <div className="tgg-sheet-body">
            {withSort ? (
              <ChoiceGroup
                title="Sort By"
                options={grid.sortChoices.map((choice) => ({ value: `${choice.key}.${choice.dir}`, label: choice.label }))}
                picked={draftSort ? [`${draftSort.key}.${draftSort.dir}`] : []}
                single
                onChange={(next) => {
                  const choice = grid.sortChoices.find((c) => `${c.key}.${c.dir}` === next[0]);
                  setDraftSort(choice ? { key: choice.key, dir: choice.dir } : null);
                }}
              />
            ) : null}
            {grid.sheetFilters.map((filter) =>
              filter.kind === 'date-range' ? (
                <DateRangeGroup
                  key={filter.key}
                  filter={filter}
                  value={(draft[filter.key] as DateRangeValue | undefined) ?? {}}
                  onChange={(next) => set(filter.key, next)}
                />
              ) : (
                <ChoiceGroup
                  key={filter.key}
                  title={filter.label}
                  options={filter.options ?? []}
                  picked={listOf(draft[filter.key])}
                  single={filter.kind === 'single'}
                  onChange={(next) => set(filter.key, filter.kind === 'single' ? next[0] : next)}
                />
              ),
            )}
          </div>
          <div className="tgg-sheet-foot">
            <button
              type="button"
              className="tgg-btn"
              disabled={draftCount === 0 && !(withSort && draftSort)}
              onClick={reset}
            >
              Reset
            </button>
            <button
              type="button"
              className="tgg-btn tgg-btn-primary"
              disabled={!changed}
              onClick={() => {
                grid.applyFilters(draft, sortChanged ? draftSort : undefined);
                onOpenChange(false);
              }}
            >
              Apply{draftCount ? ` (${String(draftCount)})` : ''}
            </button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
