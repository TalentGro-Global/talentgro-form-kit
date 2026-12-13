/**
 * The grid's state and logic, free of React so it can be tested and used in
 * server code: the grid state every table shares (page, page size, sort,
 * search, filters), the 3-step sort cycle, search and filter matching, page
 * numbers, and the CSV export built in chunks.
 *
 * Ported from the CRM's grid model (talentgro-emails `grid-model.ts`), with
 * filters widened from one string to the three filter kinds of design F
 * (choice chips, one choice, date range).
 *
 * @module data-grid/model
 */

export type SortDir = 'asc' | 'desc';

export interface GridSort {
  key: string;
  dir: SortDir;
}

/** A date range filter: a preset the app names ("30d") or a from/to pair (ISO dates, "2026-12-01"). */
export interface DateRangeValue {
  preset?: string;
  from?: string;
  to?: string;
}

/**
 * One filter's value: a list for choice chips (`multi`), one value for a
 * single choice (`single`), a range for dates (`date-range`).
 */
export type FilterValue = string | readonly string[] | DateRangeValue;

/** Everything that decides which rows show. Plain JSON: fits a URL, a query key and a schema. */
export interface GridState {
  /** 1-based. */
  page: number;
  pageSize: number;
  sort: GridSort | null;
  search: string;
  /** Filter key to its value; a missing key or an empty value does not filter. */
  filters: Readonly<Record<string, FilterValue>>;
}

/** Why the state changed, and how it should land in the browser history. */
export interface GridChange {
  /** True while typing in search: replace the history entry instead of adding one. */
  replace: boolean;
  reason: 'search' | 'sort' | 'filter' | 'page' | 'size' | 'reset';
}

export type FilterKind = 'multi' | 'single' | 'date-range';

export interface FilterOption {
  value: string;
  label: string;
}

/** The page sizes offered by default. */
export const GRID_PAGE_SIZES: readonly number[] = [10, 25, 50, 100];
export const DEFAULT_PAGE_SIZE = 25;
/** At most this many quick filters sit in the top bar (owner rule, 13 Dec 2026). */
export const MAX_QUICK_FILTERS = 2;

export const DEFAULT_STATE: GridState = {
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
  sort: null,
  search: '',
  filters: {},
};

/** A full state from a partial one (missing parts take the defaults). */
export function makeState(partial: Partial<GridState> = {}): GridState {
  return { ...DEFAULT_STATE, ...partial, filters: { ...(partial.filters ?? {}) } };
}

// ------------------------------------------------------------------ sort

/** For `aria-sort` on a column header. */
export function ariaSortOf(sort: GridSort | null, key: string): 'ascending' | 'descending' | 'none' {
  if (sort?.key !== key) return 'none';
  return sort.dir === 'asc' ? 'ascending' : 'descending';
}

/**
 * The header click cycle: the first direction, then the other one, then no
 * sort (A to Z, Z to A, off). `required` lists that are always sorted flip
 * back to the first direction instead of turning off.
 */
export function nextSort(
  current: GridSort | null,
  key: string,
  firstDir: SortDir = 'asc',
  required = false,
): GridSort | null {
  const other: SortDir = firstDir === 'asc' ? 'desc' : 'asc';
  const dir = current?.key === key ? current.dir : null;
  if (dir === null) return { key, dir: firstDir };
  if (dir === firstDir) return { key, dir: other };
  return required ? { key, dir: firstDir } : null;
}

export type CellValue = string | number | boolean | Date | null | undefined;

export const isEmptyValue = (value: CellValue): value is null | undefined | '' =>
  value === null || value === undefined || value === '';

const collators = new Map<string, Intl.Collator>();
function collator(locale: string): Intl.Collator {
  let c = collators.get(locale);
  if (!c) {
    c = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
    collators.set(locale, c);
  }
  return c;
}

/** Numbers and dates as numbers, words in a natural order ("Unit 2" before "Unit 10"). */
export function compareValues(a: CellValue, b: CellValue, locale = 'en-IN'): number {
  const na = a instanceof Date ? a.getTime() : a;
  const nb = b instanceof Date ? b.getTime() : b;
  if (typeof na === 'number' && typeof nb === 'number') return na - nb;
  if (typeof na === 'boolean' && typeof nb === 'boolean') return Number(na) - Number(nb);
  return collator(locale).compare(String(na), String(nb));
}

// ------------------------------------------------------------------ search

function normalize(value: string): string {
  return value.toLocaleLowerCase('en-IN').normalize('NFKD').replace(/\s+/g, ' ').trim();
}

/** The search box's words, normalised; empty when nothing is typed. */
export function searchWords(search: string): string[] {
  return normalize(search).split(' ').filter(Boolean);
}

/** Does the text hold every word? ("geo india" finds "Geography of India".) */
export function textMatchesWords(text: string, words: readonly string[]): boolean {
  if (words.length === 0) return true;
  const hay = normalize(text);
  return words.every((word) => hay.includes(word));
}

// ------------------------------------------------------------------ filters

/** Is this value a real filter (not empty)? */
export function isFilterValueActive(value: FilterValue | undefined): boolean {
  if (value === undefined) return false;
  if (typeof value === 'string') return value !== '';
  if (Array.isArray(value)) return value.length > 0;
  const range = value as DateRangeValue;
  return Boolean(range.preset || range.from || range.to);
}

/** How many of these filter keys are on. */
export function countActiveFilters(
  values: Readonly<Record<string, FilterValue>>,
  keys: readonly string[] = Object.keys(values),
): number {
  return keys.filter((key) => isFilterValueActive(values[key])).length;
}

/** The filters with these keys removed (Clear All on the sheet's filters). */
export function withoutFilters(
  values: Readonly<Record<string, FilterValue>>,
  keys: readonly string[],
): Record<string, FilterValue> {
  return Object.fromEntries(Object.entries(values).filter(([key]) => !keys.includes(key)));
}

/** Only the filters that are on, so state and URLs stay small. */
export function activeFiltersOnly(values: Readonly<Record<string, FilterValue>>): Record<string, FilterValue> {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => isFilterValueActive(value)));
}

function toTime(value: CellValue): number | null {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value) {
    const t = Date.parse(value);
    return Number.isNaN(t) ? null : t;
  }
  return null;
}

/**
 * The built-in match for a filter, when the app gives none: a list matches any
 * of its values, one value matches exactly, a date range compares the cell's
 * date with from and to (whole days, `to` included). A preset needs the app's
 * own `match`, so it lets every row pass here.
 */
export function defaultFilterMatch(cell: CellValue | readonly string[], value: FilterValue): boolean {
  if (typeof value === 'string') {
    return Array.isArray(cell) ? cell.includes(value) : String(cell ?? '') === value;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return true;
    if (Array.isArray(cell)) return cell.some((item) => value.includes(item));
    return value.includes(String(cell ?? ''));
  }
  const range = value as DateRangeValue;
  if (!range.from && !range.to) return true;
  const t = toTime(Array.isArray(cell) ? undefined : (cell as CellValue));
  if (t === null) return false;
  if (range.from) {
    const from = Date.parse(range.from);
    if (!Number.isNaN(from) && t < from) return false;
  }
  if (range.to) {
    const to = Date.parse(range.to);
    if (!Number.isNaN(to) && t >= to + 86_400_000) return false;
  }
  return true;
}

// ------------------------------------------------------------------ pages

/** Page numbers for a total, the page kept inside the range. */
export function pageOf(
  total: number,
  page: number,
  pageSize: number,
): { page: number; pageCount: number; from: number; to: number } {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);
  const from = total ? (current - 1) * pageSize + 1 : 0;
  const to = Math.min(total, current * pageSize);
  return { page: current, pageCount, from, to };
}

/** Page buttons: first, last, the current one and its neighbours, with gaps ("1 2 … 250"). */
export function pageItems(page: number, pageCount: number): (number | 'gap')[] {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, index) => index + 1);
  const items: (number | 'gap')[] = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(pageCount - 1, Math.max(page + 1, 2));
  if (start > 2) items.push('gap');
  for (let n = start; n <= end; n += 1) items.push(n);
  if (end < pageCount - 1) items.push('gap');
  items.push(pageCount);
  return items;
}

/** Where a sideways-scrolling box has more to show. */
export function scrollEdges(
  scrollLeft: number,
  scrollWidth: number,
  clientWidth: number,
): { left: boolean; right: boolean } {
  return { left: scrollLeft > 1, right: scrollLeft + clientWidth < scrollWidth - 1 };
}

// ------------------------------------------------------------------ export

/** One CSV cell: quoted when it holds a comma, quote or line break; formulas are made inert. */
export function csvCell(value: string): string {
  // A cell starting with = + - @ would run as a formula in a spreadsheet (CSV injection).
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export interface CsvColumn<Row> {
  header: string;
  csv: (row: Row) => string;
}

const nextTick = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });

/**
 * Builds CSV text in parts, a chunk of rows at a time, waiting a tick between
 * chunks so the page stays responsive. `source` is every row (in memory) or an
 * async list of pages (server). Stops when `signal` is aborted.
 */
export async function buildCsvChunks<Row>(
  source: readonly Row[] | AsyncIterable<readonly Row[]>,
  columns: readonly CsvColumn<Row>[],
  options: { chunkSize?: number; signal?: AbortSignal; onProgress?: (done: number) => void } = {},
): Promise<string[]> {
  const { chunkSize = 1000, signal, onProgress } = options;
  const line = (cells: string[]) => cells.map(csvCell).join(',');
  const parts: string[] = [line(columns.map((column) => column.header))];
  let done = 0;
  const addChunk = async (chunk: readonly Row[]) => {
    if (signal?.aborted) throw new DOMException('Export canceled', 'AbortError');
    if (chunk.length === 0) return;
    parts.push(chunk.map((row) => line(columns.map((column) => column.csv(row)))).join('\r\n'));
    done += chunk.length;
    onProgress?.(done);
    await nextTick();
  };
  if (Symbol.asyncIterator in source) {
    for await (const page of source) await addChunk(page);
  } else {
    for (let index = 0; index < source.length; index += chunkSize) {
      await addChunk(source.slice(index, index + chunkSize));
    }
  }
  if (signal?.aborted) throw new DOMException('Export canceled', 'AbortError');
  return parts;
}
