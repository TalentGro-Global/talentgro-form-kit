/**
 * Table state in the URL, so Back, refresh and a shared link open the same
 * view. Plain functions over `URLSearchParams` (no router, no React), the same
 * format as the CRM's `useGridUrlState`:
 *
 *   ?page=3&size=50&sort=name.asc&q=priya&f.stage=Lead&f.stage=Qualified&f.activity=30d
 *
 * - Default values stay out of the URL (page 1, the default size and sort, no search).
 * - Filters are `f.<key>` params: a list repeats the param, a date range is
 *   `from..to` (either side may be empty) or a preset word.
 * - Two grids on one page use a prefix (`ns`): `runs.page=2`, `runs.f.status=failed`.
 * - Every value is checked; anything odd falls back to the default.
 *
 * The React hook that reads and writes through any router is
 * `useUrlGridState` (`@talentgro/data-grid/headless`).
 *
 * @module data-grid/url
 */
import {
  DEFAULT_PAGE_SIZE,
  GRID_PAGE_SIZES,
  isFilterValueActive,
  type DateRangeValue,
  type FilterKind,
  type FilterValue,
  type GridChange,
  type GridSort,
  type GridState,
} from './model.js';

export interface GridUrlOptions {
  /** A prefix for a second grid on the same page ("runs" gives `runs.page`). */
  ns?: string;
  /** The page size when the URL has none (it stays out of the URL). Default 25. */
  pageSize?: number;
  /** The page sizes the grid offers; any other size falls back to `pageSize`. */
  pageSizes?: readonly number[];
  /** The sort when the URL has none (it stays out of the URL). */
  sort?: GridSort | null;
  /** How to read each filter. Without it: one value is a string, several are a list, "a..b" is a range. */
  filterKinds?: Readonly<Record<string, FilterKind>>;
}

/** Anything that reads like `URLSearchParams`, or a plain search object from a router. */
export type SearchParamsInput =
  | Pick<URLSearchParams, 'getAll' | 'keys'>
  | Readonly<Record<string, unknown>>
  | string;

const MAX_PAGE = 100_000;
const MAX_FILTERS = 20;
const MAX_VALUES = 50;
const MAX_TEXT = 200;
const KEY = /^[A-Za-z0-9_-]{1,40}$/;
const SORT = /^([A-Za-z0-9_-]{1,40})\.(asc|desc)$/;
/** "No sort" on a grid that has a default sort. */
const NO_SORT = 'none.asc';

const keyOf = (ns: string | undefined, name: string) => (ns ? `${ns}.${name}` : name);

/** Turns any input into real `URLSearchParams` (a copy, never the caller's object). */
export function toSearchParams(input: SearchParamsInput): URLSearchParams {
  if (typeof input === 'string') return new URLSearchParams(input);
  if (typeof (input as URLSearchParams).getAll === 'function' && typeof (input as URLSearchParams).keys === 'function') {
    const source = input as Pick<URLSearchParams, 'getAll' | 'keys'>;
    const out = new URLSearchParams();
    for (const name of new Set(source.keys())) for (const value of source.getAll(name)) out.append(name, value);
    return out;
  }
  const out = new URLSearchParams();
  for (const [name, value] of Object.entries(input as Record<string, unknown>)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) for (const item of value) out.append(name, String(item));
    else out.append(name, String(value));
  }
  return out;
}

const clean = (value: string | null | undefined): string => (value ?? '').trim().slice(0, MAX_TEXT);

function readInt(value: string | null, min: number, max: number): number | undefined {
  if (value === null || !/^\d{1,7}$/.test(value)) return undefined;
  const n = Number(value);
  return n >= min && n <= max ? n : undefined;
}

function readRange(text: string): DateRangeValue {
  const at = text.indexOf('..');
  if (at === -1) return { preset: text };
  const from = text.slice(0, at);
  const to = text.slice(at + 2);
  const range: DateRangeValue = {};
  if (/^\d{4}-\d{2}-\d{2}$/.test(from)) range.from = from;
  if (/^\d{4}-\d{2}-\d{2}$/.test(to)) range.to = to;
  return range;
}

function writeRange(range: DateRangeValue): string | undefined {
  if (range.from || range.to) return `${range.from ?? ''}..${range.to ?? ''}`;
  return range.preset || undefined;
}

function readFilter(values: string[], kind: FilterKind | undefined): FilterValue | undefined {
  const list = values.map(clean).filter(Boolean).slice(0, MAX_VALUES);
  if (list.length === 0) return undefined;
  const first = list[0] as string;
  if (kind === 'multi') return list;
  if (kind === 'single') return first;
  if (kind === 'date-range') return readRange(first);
  if (list.length > 1) return list;
  return first.includes('..') ? readRange(first) : first;
}

/** The grid's filters in the params: every `f.<key>` (with the prefix when `ns` is set). */
function readFilters(params: URLSearchParams, options: GridUrlOptions): Record<string, FilterValue> {
  const prefix = keyOf(options.ns, 'f.');
  const out: Record<string, FilterValue> = {};
  for (const name of new Set(params.keys())) {
    if (!name.startsWith(prefix) || Object.keys(out).length >= MAX_FILTERS) continue;
    const key = name.slice(prefix.length);
    if (!KEY.test(key)) continue;
    const value = readFilter(params.getAll(name), options.filterKinds?.[key]);
    if (value !== undefined && isFilterValueActive(value)) out[key] = value;
  }
  return out;
}

/** The grid state a URL holds. Unknown or bad values fall back to the defaults. */
export function readGridState(input: SearchParamsInput, options: GridUrlOptions = {}): GridState {
  const params = toSearchParams(input);
  const { ns, pageSize = DEFAULT_PAGE_SIZE, pageSizes = GRID_PAGE_SIZES } = options;
  const size = readInt(params.get(keyOf(ns, 'size')), 1, 1000);
  const sortText = params.get(keyOf(ns, 'sort'));
  const match = sortText ? SORT.exec(sortText) : null;
  let sort: GridSort | null = options.sort ?? null;
  if (sortText === NO_SORT) sort = null;
  else if (match) sort = { key: match[1] as string, dir: match[2] as GridSort['dir'] };
  return {
    page: readInt(params.get(keyOf(ns, 'page')), 1, MAX_PAGE) ?? 1,
    pageSize: size !== undefined && pageSizes.includes(size) ? size : pageSize,
    sort,
    search: clean(params.get(keyOf(ns, 'q'))),
    filters: readFilters(params, options),
  };
}

const sameSort = (a: GridSort | null, b: GridSort | null) => a?.key === b?.key && a?.dir === b?.dir;

/**
 * The params after a grid change: the page's other params stay, the grid's
 * params are written, and defaults are left out.
 */
export function writeGridState(
  input: SearchParamsInput,
  next: GridState,
  options: GridUrlOptions = {},
): URLSearchParams {
  const params = toSearchParams(input);
  const { ns, pageSize = DEFAULT_PAGE_SIZE } = options;
  const set = (name: string, value: string | undefined) => {
    const key = keyOf(ns, name);
    if (value === undefined || value === '') params.delete(key);
    else params.set(key, value);
  };
  set('page', next.page > 1 ? String(next.page) : undefined);
  set('size', next.pageSize !== pageSize ? String(next.pageSize) : undefined);
  const defaultSort = options.sort ?? null;
  set(
    'sort',
    next.sort && !sameSort(next.sort, defaultSort)
      ? `${next.sort.key}.${next.sort.dir}`
      : !next.sort && defaultSort
        ? NO_SORT
        : undefined,
  );
  set('q', next.search.trim() || undefined);
  const prefix = keyOf(ns, 'f.');
  for (const name of [...new Set(params.keys())]) if (name.startsWith(prefix)) params.delete(name);
  for (const [key, value] of Object.entries(next.filters)) {
    if (!KEY.test(key) || !isFilterValueActive(value)) continue;
    const name = keyOf(ns, `f.${key}`);
    if (typeof value === 'string') params.append(name, value);
    else if (Array.isArray(value)) for (const item of value as readonly string[]) params.append(name, item);
    else {
      const text = writeRange(value as DateRangeValue);
      if (text) params.append(name, text);
    }
  }
  return params;
}

/** Does this change need a new history entry (so Back steps back to it)? Typing in search does not. */
export function isNewHistoryEntry(previous: GridState, next: GridState, change: GridChange): boolean {
  if (change.replace) return false;
  return (
    previous.page !== next.page ||
    previous.pageSize !== next.pageSize ||
    !sameSort(previous.sort, next.sort) ||
    JSON.stringify(previous.filters) !== JSON.stringify(next.filters)
  );
}
