'use client';
/**
 * The headless grid: one hook that owns everything the screen parts need.
 * State (controlled or not), search with debounce, filters, the 3-step sort,
 * pages, row picking with Shift-range and "Select All 6,245", pinned columns,
 * virtual rows and the screen-reader announcements. TanStack Table v9 runs the
 * rows in memory (filter, sort, page); in server mode it only holds the page.
 *
 * `<DataGrid>` is this hook plus the parts in the house layout, so an app can
 * start with `<DataGrid>` and move to the hook and parts without changing its
 * columns, rows or state.
 *
 * @module data-grid/use-data-grid
 */
import {
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  columnFilteringFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type PaginationState,
  type Row as TanRow,
  type RowData,
  type RowSelectionState,
  type SortingState,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { DEFAULT_LOCALE, formatCount, formatRange } from './format.js';
import {
  compareValues,
  countActiveFilters,
  defaultFilterMatch,
  GRID_PAGE_SIZES,
  isEmptyValue,
  isFilterValueActive,
  makeState,
  MAX_QUICK_FILTERS,
  nextSort,
  pageOf,
  searchWords,
  textMatchesWords,
  withoutFilters,
  type CellValue,
  type FilterValue,
  type GridChange,
  type GridSort,
  type GridState,
  type SortDir,
} from './model.js';
import type { DataGridOptions, GridColumn, GridFilter, GridSelection, SortChoice } from './types.js';

/** Stable features at module scope (TanStack Table v9: features must not change between renders). */
const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
  rowSelectionFeature,
});
export type GridFeatures = typeof features;

/** Phones: 640 px wide or less. */
export const PHONE_QUERY = '(max-width: 640px)';
/** Above this many rows on screen, only the rows in view are drawn. */
export const VIRTUAL_FROM = 100;
const SEARCH_COLUMN = '__search';
export const SELECT_COLUMN = '__select';
export const ACTIONS_COLUMN = '__actions';
const DEFAULT_WIDTH = 140;

/** Row heights in px, the same numbers as the CSS tokens (40 laptop, 48 phone; 52/56 comfortable). */
export function rowHeightOf(density: 'compact' | 'comfortable', phone: boolean): number {
  if (density === 'comfortable') return phone ? 56 : 52;
  return phone ? 48 : 40;
}

/** True on a phone-sized screen; follows rotation and window resizes. */
export function useIsPhone(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => undefined;
      const query = window.matchMedia(PHONE_QUERY);
      query.addEventListener('change', onChange);
      return () => query.removeEventListener('change', onChange);
    },
    () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(PHONE_QUERY).matches : false),
    () => false,
  );
}

function isProduction(): boolean {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  return env?.NODE_ENV === 'production';
}

/** The value a filter compares, as a list or one value. */
function asList(value: FilterValue | undefined): string[] {
  if (value === undefined) return [];
  if (typeof value === 'string') return value ? [value] : [];
  if (Array.isArray(value)) return [...(value as readonly string[])];
  return [];
}

const EMPTY_SELECTION: GridSelection = { keys: [], allMatching: false };

interface SearchValue {
  words: string[];
  filters: Readonly<Record<string, FilterValue>>;
}

export function useDataGrid<Row extends RowData>(options: DataGridOptions<Row>) {
  const {
    title,
    noun = 'rows',
    columns,
    rows,
    rowKey,
    mode = 'client',
    rowCount,
    keyset,
    filters = [],
    selectable = false,
    rowActions = [],
    sortRequired = false,
    pagination = true,
    pageSizes = GRID_PAGE_SIZES,
    virtual = 'auto',
    density = 'compact',
    locale = DEFAULT_LOCALE,
    loading = false,
    fetching = false,
  } = options;
  const client = mode === 'client';
  const phone = useIsPhone();
  const count = useCallback((n: number) => formatCount(n, locale), [locale]);

  // ---------------------------------------------------------------- state (controlled or not)

  const [innerState, setInnerState] = useState<GridState>(() => makeState(options.defaultState));
  const state = options.state ?? innerState;
  const stateRef = useRef(state);
  stateRef.current = state;
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const setState = useCallback((next: GridState, change: GridChange) => {
    if (!optionsRef.current.state) setInnerState(next);
    optionsRef.current.onStateChange?.(next, change);
  }, []);
  const update = useCallback(
    (patch: Partial<GridState>, reason: GridChange['reason'], replace = false) => {
      setState({ ...stateRef.current, ...patch }, { replace, reason });
    },
    [setState],
  );

  // ---------------------------------------------------------------- columns

  const shownColumns = useMemo(
    () => columns.filter((column) => !column.hidden && !(phone && column.hideOnPhone)),
    [columns, phone],
  );
  const [userPins, setUserPins] = useState<string[] | null>(null);
  const pinnedKeys = useMemo(() => {
    const keys = userPins ?? shownColumns.filter((column) => column.pin === 'left').map((column) => column.key);
    return keys.filter((key) => shownColumns.some((column) => column.key === key));
  }, [userPins, shownColumns]);
  const orderedColumns = useMemo(() => {
    const pinned = pinnedKeys
      .map((key) => shownColumns.find((column) => column.key === key))
      .filter((column): column is GridColumn<Row> => Boolean(column));
    return [...pinned, ...shownColumns.filter((column) => !pinnedKeys.includes(column.key))];
  }, [pinnedKeys, shownColumns]);
  const pinColumn = useCallback(
    (key: string, pinned: boolean) => {
      setUserPins((current) => {
        const base = current ?? pinnedKeys;
        return pinned ? [...base.filter((k) => k !== key), key] : base.filter((k) => k !== key);
      });
    },
    [pinnedKeys],
  );
  const widthOf = useCallback(
    (column: GridColumn<Row>) => (phone ? (column.phoneWidth ?? column.width) : column.width) ?? DEFAULT_WIDTH,
    [phone],
  );
  const selectWidth = phone ? 44 : 48;
  const actionsWidth = phone ? 48 : 56;
  const hasActions = rowActions.length > 0;
  /** Sticky offsets for the pinned columns (px from the left, or right for Actions). */
  const offsets = useMemo(() => {
    const out: Record<string, { left?: number; right?: number }> = {};
    let left = 0;
    if (selectable) {
      out[SELECT_COLUMN] = { left: 0 };
      left = selectWidth;
    }
    for (const column of orderedColumns) {
      if (!pinnedKeys.includes(column.key)) break;
      out[column.key] = { left };
      left += widthOf(column);
    }
    if (hasActions) out[ACTIONS_COLUMN] = { right: 0 };
    return out;
  }, [selectable, selectWidth, orderedColumns, pinnedKeys, widthOf, hasActions]);
  const lastPinnedKey = pinnedKeys.length ? pinnedKeys[pinnedKeys.length - 1] : selectable ? SELECT_COLUMN : undefined;
  const tableWidth =
    (selectable ? selectWidth : 0) +
    orderedColumns.reduce((sum, column) => sum + widthOf(column), 0) +
    (hasActions ? actionsWidth : 0);

  const canSort = useCallback(
    (column: GridColumn<Row>) => column.sortable ?? (client ? Boolean(column.value) : false),
    [client],
  );

  // ---------------------------------------------------------------- filters

  const quickFilters = useMemo(
    () => (phone ? [] : filters.filter((filter) => filter.quick).slice(0, MAX_QUICK_FILTERS)),
    [filters, phone],
  );
  const quickKeys = quickFilters.map((filter) => filter.key);
  const sheetFilters = useMemo(
    () => filters.filter((filter) => !quickKeys.includes(filter.key)),
    // quickKeys is derived from quickFilters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filters, quickFilters],
  );
  const quickCount = filters.filter((filter) => filter.quick).length;
  useEffect(() => {
    if (quickCount > MAX_QUICK_FILTERS && !isProduction()) {
      console.warn(
        `[data-grid] "${title}" has ${String(quickCount)} quick filters. At most ${String(MAX_QUICK_FILTERS)} sit in the top bar (owner rule); the rest are shown in the Filter sheet.`,
      );
    }
  }, [quickCount, title]);
  const sheetKeys = sheetFilters.map((filter) => filter.key);
  /** The number on the Filter button: filters on inside the sheet. */
  const sheetCount = countActiveFilters(state.filters, sheetKeys);
  const activeFilterCount = countActiveFilters(state.filters, filters.map((filter) => filter.key));
  const words = useMemo(() => searchWords(state.search), [state.search]);
  const searching = words.length > 0;
  const filtered = searching || activeFilterCount > 0;

  const setFilter = useCallback(
    (key: string, value: FilterValue | undefined) => {
      const next = { ...stateRef.current.filters };
      if (value === undefined || !isFilterValueActive(value)) delete next[key];
      else next[key] = value;
      update({ filters: next, page: 1 }, 'filter');
    },
    [update],
  );
  const applyFilters = useCallback(
    (values: Readonly<Record<string, FilterValue>>, sort?: GridSort | null) => {
      const next: Partial<GridState> = { filters: values, page: 1 };
      if (sort !== undefined) next.sort = sort;
      update(next, 'filter');
    },
    [update],
  );
  const clearSheetFilters = useCallback(() => {
    update({ filters: withoutFilters(stateRef.current.filters, sheetKeys), page: 1 }, 'filter');
  }, [update, sheetKeys]);

  // ---------------------------------------------------------------- search box

  const searchOption = options.search ?? true;
  const searchSettings = typeof searchOption === 'object' ? searchOption : {};
  const debounceMs = searchSettings.debounceMs ?? (client ? 120 : 250);
  const minLength = searchSettings.minLength ?? (client ? 1 : 2);
  const [searchInput, setSearchInput] = useState(state.search);
  const lastSent = useRef(state.search);
  useEffect(() => {
    // Back, a link or Clear changed the search: show it in the box.
    if (state.search !== lastSent.current) {
      lastSent.current = state.search;
      setSearchInput(state.search);
    }
  }, [state.search]);
  useEffect(() => {
    const typed = searchInput.trim();
    const next = typed.length >= minLength ? typed : '';
    if (next === stateRef.current.search) return;
    const timer = setTimeout(() => {
      lastSent.current = next;
      update({ search: next, page: 1 }, 'search', true);
    }, debounceMs);
    return () => clearTimeout(timer);
  }, [searchInput, minLength, debounceMs, update]);
  const clearSearchAndFilters = useCallback(() => {
    setSearchInput('');
    lastSent.current = '';
    update({ search: '', filters: {}, page: 1 }, 'reset');
  }, [update]);

  // ---------------------------------------------------------------- the table (TanStack)

  const columnsRef = useRef(columns);
  columnsRef.current = columns;
  const filtersRef = useRef(filters);
  filtersRef.current = filters;
  const columnKeys = columns.map((column) => `${column.key}:${column.value ? 1 : 0}`).join();
  const passes = useCallback(
    (row: Row, value: SearchValue) => {
      if (value.words.length) {
        const text = columnsRef.current
          .filter((column) => column.value && column.searchable !== false)
          .map((column) => {
            const v = column.value?.(row);
            return Array.isArray(v) ? v.join(' ') : v instanceof Date ? '' : String(v ?? '');
          })
          .join(' ');
        if (!textMatchesWords(text, value.words)) return false;
      }
      return filtersRef.current.every((filter) => {
        const v = value.filters[filter.key];
        if (!isFilterValueActive(v)) return true;
        if (filter.match) return filter.match(row, v as FilterValue);
        const column = columnsRef.current.find((c) => c.key === filter.key);
        return defaultFilterMatch(column?.value?.(row), v as FilterValue);
      });
    },
    [],
  );
  const tableColumns = useMemo<ColumnDef<GridFeatures, Row>[]>(
    () => [
      { id: SEARCH_COLUMN, accessorFn: () => '', enableSorting: false },
      ...columnsRef.current.map(
        (column): ColumnDef<GridFeatures, Row> =>
          column.value
            ? {
                id: column.key,
                accessorFn: (row: Row) => {
                  const v = column.value?.(row);
                  const flat = Array.isArray(v) ? v.join(', ') : (v as CellValue);
                  // Empty values stay last in both directions.
                  return isEmptyValue(flat) ? undefined : flat;
                },
                sortUndefined: 'last',
                sortFn: (a: TanRow<GridFeatures, Row>, b: TanRow<GridFeatures, Row>, id: string) =>
                  compareValues(a.getValue(id), b.getValue(id), locale),
              }
            : { id: column.key, accessorFn: () => '', enableSorting: false },
      ),
    ],
    // Rebuilt only when the set of columns changes, never per render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [columnKeys, locale],
  );
  const globalFilter: SearchValue | undefined =
    client && filtered ? { words, filters: state.filters } : undefined;
  const sorting = useMemo<SortingState>(
    () => (state.sort ? [{ id: state.sort.key, desc: state.sort.dir === 'desc' }] : []),
    [state.sort],
  );
  const paginationState: PaginationState = { pageIndex: state.page - 1, pageSize: state.pageSize };

  // ---------------------------------------------------------------- selection

  const [innerSelection, setInnerSelection] = useState<GridSelection>(EMPTY_SELECTION);
  const selection = options.selection ?? innerSelection;
  const selectionRef = useRef(selection);
  selectionRef.current = selection;
  const setSelection = useCallback((next: GridSelection) => {
    if (!optionsRef.current.selection) setInnerSelection(next);
    optionsRef.current.onSelectionChange?.(next);
  }, []);
  const rowSelection = useMemo<RowSelectionState>(
    () => Object.fromEntries(selection.keys.map((key) => [key, true])),
    [selection.keys],
  );

  const table = useTable({
    features,
    columns: tableColumns,
    data: rows as Row[],
    getRowId: (row: Row) => rowKey(row),
    state: { sorting, pagination: paginationState, globalFilter, rowSelection },
    onSortingChange: () => undefined,
    onPaginationChange: () => undefined,
    onGlobalFilterChange: () => undefined,
    onRowSelectionChange: () => undefined,
    getColumnCanGlobalFilter: (column: { id: string }) => column.id === SEARCH_COLUMN,
    globalFilterFn: (row: TanRow<GridFeatures, Row>, _id: string, value: SearchValue) => passes(row.original, value),
    enableMultiSort: false,
    sortDescFirst: false,
    autoResetPageIndex: false,
    manualSorting: !client,
    manualFiltering: !client,
    manualPagination: !client || !pagination,
    ...(client ? {} : { rowCount: rowCount ?? rows.length }),
  });

  const total: number | null = client ? table.getFilteredRowModel().rows.length : (rowCount ?? null);
  const shownRows = table.getRowModel().rows;
  const paged = pagination && !keyset ? pageOf(total ?? 0, state.page, state.pageSize) : null;

  // A page past the end (rows went away, or an old link) shows the last page instead.
  useEffect(() => {
    if (paged && !loading && (total ?? 0) > 0 && paged.page !== stateRef.current.page) {
      setState({ ...stateRef.current, page: paged.page }, { replace: true, reason: 'page' });
    }
  }, [paged, loading, total, setState]);

  // "Select All" no longer means the same rows once search or filters change.
  const filterKey = JSON.stringify([state.search, state.filters]);
  const lastFilterKey = useRef(filterKey);
  useEffect(() => {
    if (lastFilterKey.current === filterKey) return;
    lastFilterKey.current = filterKey;
    if (selectionRef.current.allMatching) setSelection({ ...selectionRef.current, allMatching: false });
  }, [filterKey, setSelection]);

  const lastClicked = useRef<string | null>(null);
  const shownKeys = useMemo(() => shownRows.map((row) => row.id), [shownRows]);
  const selectedSet = useMemo(() => new Set(selection.keys), [selection.keys]);
  const pageState: 'all' | 'some' | 'none' =
    shownKeys.length > 0 && shownKeys.every((key) => selectedSet.has(key))
      ? 'all'
      : shownKeys.some((key) => selectedSet.has(key))
        ? 'some'
        : 'none';

  /** A click anywhere in the checkbox cell. With Shift: every row from the last click to this one. */
  const toggleRow = useCallback(
    (key: string, shift = false) => {
      const current = selectionRef.current;
      const set = new Set(current.keys);
      const turnOn = !set.has(key);
      const from = shift && lastClicked.current !== null ? shownKeys.indexOf(lastClicked.current) : -1;
      const to = shownKeys.indexOf(key);
      if (from !== -1 && to !== -1) {
        const [a, b] = from < to ? [from, to] : [to, from];
        for (let i = a; i <= b; i += 1) {
          const k = shownKeys[i] as string;
          if (turnOn) set.add(k);
          else set.delete(k);
        }
      } else if (turnOn) set.add(key);
      else set.delete(key);
      lastClicked.current = key;
      setSelection({ keys: [...set], allMatching: false });
    },
    [shownKeys, setSelection],
  );
  const togglePage = useCallback(() => {
    const set = new Set(selectionRef.current.keys);
    if (pageState === 'all') for (const key of shownKeys) set.delete(key);
    else for (const key of shownKeys) set.add(key);
    setSelection({ keys: [...set], allMatching: false });
  }, [pageState, shownKeys, setSelection]);
  const selectAllMatching = useCallback(() => {
    const keys = client ? table.getFilteredRowModel().rows.map((row) => row.id) : shownKeys;
    setSelection({ keys, allMatching: true });
  }, [client, table, shownKeys, setSelection]);
  const clearSelection = useCallback(() => {
    lastClicked.current = null;
    setSelection(EMPTY_SELECTION);
  }, [setSelection]);
  const selectedCount = selection.allMatching ? (total ?? selection.keys.length) : selection.keys.length;
  /** "Select All 6,245" shows once the whole page is picked and more rows match. */
  const canSelectAllMatching =
    selectable && pageState === 'all' && !selection.allMatching && (total ?? 0) > shownKeys.length;

  // ---------------------------------------------------------------- sort

  const setSort = useCallback((sort: GridSort | null) => update({ sort, page: 1 }, 'sort'), [update]);
  const toggleSort = useCallback(
    (column: GridColumn<Row>) => {
      setSort(nextSort(stateRef.current.sort, column.key, column.firstSort ?? 'asc', sortRequired));
    },
    [setSort, sortRequired],
  );
  const sortChoices: readonly SortChoice[] = useMemo(
    () =>
      options.sortChoices ??
      shownColumns.filter(canSort).flatMap((column) => {
        const first: SortDir = column.firstSort ?? 'asc';
        const other: SortDir = first === 'asc' ? 'desc' : 'asc';
        const words = (dir: SortDir) => (dir === 'asc' ? 'A to Z' : 'Z to A');
        return [
          { label: `${column.header}, ${words(first)}`, key: column.key, dir: first },
          { label: `${column.header}, ${words(other)}`, key: column.key, dir: other },
        ];
      }),
    [options.sortChoices, shownColumns, canSort],
  );

  // ---------------------------------------------------------------- pages

  const setPage = useCallback((page: number) => update({ page }, 'page'), [update]);
  const setPageSize = useCallback((pageSize: number) => update({ pageSize, page: 1 }, 'size'), [update]);

  // ---------------------------------------------------------------- virtual rows

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const rowHeight = rowHeightOf(density, phone);
  const virtualOn = virtual === true || (virtual === 'auto' && shownRows.length > VIRTUAL_FROM);
  // TanStack Virtual returns fresh functions each render, so React Compiler skips
  // this hook on purpose (it reads the virtualizer every render, nothing stale).
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: shownRows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    getItemKey: (index) => shownRows[index]?.id ?? index,
    overscan: 10,
    enabled: virtualOn,
  });

  // ---------------------------------------------------------------- status and words

  const error = typeof options.error === 'string' ? { message: options.error } : (options.error ?? null);
  const status: 'loading' | 'error' | 'empty' | 'no-results' | 'ready' = error
    ? 'error'
    : loading && shownRows.length === 0
      ? 'loading'
      : shownRows.length === 0
        ? filtered
          ? 'no-results'
          : 'empty'
        : 'ready';

  const sortColumn = state.sort ? columns.find((column) => column.key === state.sort?.key) : undefined;
  const sortWords = state.sort && sortColumn
    ? `Sorted by ${sortColumn.header}, ${state.sort.dir === 'asc' ? 'A to Z' : 'Z to A'}. `
    : '';
  let announcement = '';
  if (selectedCount > 0) announcement = `${count(selectedCount)} selected.`;
  else if (status === 'ready' && paged && total) {
    announcement = `${sortWords}Showing ${formatRange(paged.from, paged.to, locale)} of ${count(total)} ${noun}.`;
  } else if (status === 'no-results') announcement = `No ${noun} match.`;
  else if (status === 'error') announcement = `${title} did not load.`;

  return {
    // identity and words
    title,
    noun,
    locale,
    count,
    phone,
    density,
    rowKey,
    // state
    state,
    setState,
    update,
    // columns
    columns: orderedColumns,
    allColumns: columns,
    canSort,
    widthOf,
    pinnedKeys,
    pinColumn,
    offsets,
    lastPinnedKey,
    tableWidth,
    selectWidth,
    actionsWidth,
    rowActions,
    // filters and search
    filters,
    quickFilters,
    sheetFilters,
    sheetCount,
    activeFilterCount,
    filtered,
    searching,
    setFilter,
    applyFilters,
    clearSheetFilters,
    clearSearchAndFilters,
    search: searchOption !== false,
    searchSettings,
    searchInput,
    setSearchInput,
    // rows
    table,
    rows: shownRows,
    total,
    paged,
    keyset: options.keyset,
    pagination,
    pageSizes,
    setPage,
    setPageSize,
    // sort
    sortRequired,
    setSort,
    toggleSort,
    sortChoices,
    // selection
    selectable,
    selection,
    setSelection,
    isSelected: (key: string) => selectedSet.has(key),
    toggleRow,
    togglePage,
    pageState,
    selectAllMatching,
    canSelectAllMatching,
    clearSelection,
    selectedCount,
    // states
    status,
    loading,
    fetching,
    error,
    empty: options.empty,
    onRowOpen: options.onRowOpen,
    rowLabel: options.rowLabel,
    headerMenu: (options.headerMenu ?? true) && !phone,
    announcement,
    // virtual
    scrollRef,
    virtualizer,
    virtualOn,
    rowHeight,
    asList,
  };
}

/** What `useDataGrid` returns: pass it to the parts (`GridTable`, `GridPager`, ...). */
export type DataGridApi<Row extends RowData> = ReturnType<typeof useDataGrid<Row>>;
export type { GridFilter };
