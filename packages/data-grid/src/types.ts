/**
 * The public types of the grid: columns, filters, actions, selection and the
 * props of the ready `<DataGrid>`. Every feature is a prop that can be left
 * out or switched off.
 *
 * @module data-grid/types
 */
import type { ReactNode } from 'react';
import type {
  CellValue,
  FilterKind,
  FilterOption,
  FilterValue,
  GridChange,
  GridState,
  SortDir,
} from './model.js';

/** What a cell renderer gets besides the row. */
export interface CellContext {
  rowIndex: number;
  selected: boolean;
  phone: boolean;
}

export interface GridColumn<Row> {
  /** Stable id: the sort key, the URL key and the filter key it pairs with. */
  key: string;
  /** Title Case words ("Last Activity"). Empty for an icon-only column (screen readers get "Actions"). */
  header: string;
  /** The value used to sort, search and filter, and the default cell text. */
  value?: (row: Row) => CellValue | readonly string[];
  /** What the cell shows. Default: `value` as text, or "–" when empty. */
  cell?: (row: Row, ctx: CellContext) => ReactNode;
  /**
   * The column can be sorted. Default: true when it has a `value` (rows in
   * memory). Server mode: set it for the columns the server can sort.
   */
  sortable?: boolean;
  /** The first click's direction (default A to Z): "desc" for newest or biggest first. */
  firstSort?: SortDir;
  /** Search looks in this column. Default: true when `value` gives text. */
  searchable?: boolean;
  /** Width in px on a laptop. Default 140. */
  width?: number;
  /** Width in px on a phone. Default: `width`. */
  phoneWidth?: number;
  /** Start pinned. Users can pin more columns from the header menu. */
  pin?: 'left';
  /** Code option only: the column is left out (owner rule: no show/hide on screen). */
  hidden?: boolean;
  /** Left out on phones (the row's own page shows it). */
  hideOnPhone?: boolean;
  /** Numbers: right-aligned with tabular figures. */
  numeric?: boolean;
  /** The cell's text in a CSV export. Columns without it are left out. */
  csv?: (row: Row) => string;
}

export interface GridFilter<Row> {
  /** The filter's key in the state and URL (`f.<key>`). Usually a column key. */
  key: string;
  /** Title Case ("Stage"). */
  label: string;
  /** "multi" (choice chips, default), "single" (one choice) or "date-range". */
  kind?: FilterKind;
  /** The choices. For a date range: the presets ("Last 30 Days"), an Any Time chip is added. */
  options?: readonly FilterOption[];
  /**
   * In the top bar on a laptop, as a quick filter. At most 2 (owner rule: one,
   * two only when the table has lots of room); the rest live in the Filter sheet.
   * Phones never show quick filters.
   */
  quick?: boolean;
  /** Rows in memory: does this row pass? Default: compares the column with the same key. */
  match?: (row: Row, value: FilterValue) => boolean;
  /** Date range: offer From and To date boxes under the presets. Default true. */
  customRange?: boolean;
}

/** A "are you sure" step before an action runs (every Delete has one). */
export interface ConfirmSpec {
  title: string;
  body?: ReactNode;
  /** The red button's words ("Delete 3 Contacts"). */
  confirmLabel: string;
}

export interface GridRowAction<Row> {
  key: string;
  label: string;
  icon?: ReactNode;
  tone?: 'default' | 'danger';
  hidden?: (row: Row) => boolean;
  confirm?: ConfirmSpec | ((row: Row) => ConfirmSpec);
  onRun: (row: Row) => void;
}

export interface GridSelection {
  /** Picked row keys. */
  keys: readonly string[];
  /** "Select All 6,245": every row that matches the search and filters, on every page. */
  allMatching: boolean;
}

export interface GridBulkAction {
  key: string;
  /** Laptop words ("Add Tag"). */
  label: string;
  /** Phone words ("Tag"); default `label`. */
  shortLabel?: string;
  icon?: ReactNode;
  tone?: 'default' | 'danger';
  confirm?: ConfirmSpec | ((count: number) => ConfirmSpec);
  /** `keys` are the picked rows; when `allMatching`, the server gets the state (search, filters) instead. */
  onRun: (selection: GridSelection, state: GridState) => void;
}

/** A choice in the phone "Sort By" list. */
export interface SortChoice {
  label: string;
  key: string;
  dir: SortDir;
}

/** Pages from a server that walks an index from a cursor: Previous, "Page 3", Next. */
export interface KeysetPaging {
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}

export interface GridErrorInfo {
  /** What failed, in plain words. */
  message: string;
  onRetry?: () => void;
}

export interface DataGridOptions<Row> {
  /** Names the table (shown in the top bar and read as its name). */
  title: string;
  /** Plural noun for counts and messages ("contacts"). Default "rows". */
  noun?: string;
  columns: readonly GridColumn<Row>[];
  /** Rows in memory: every row. Server mode: this page's rows. */
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  /**
   * "client" (default): sort, search, filters and pages run in the browser.
   * "server": the app fetches each page for `state`; give `rowCount`.
   */
  mode?: 'client' | 'server';
  /** Server mode: the rows that match, on every page. */
  rowCount?: number;
  /** Server mode with keyset paging (no total needed). */
  keyset?: KeysetPaging;
  /** Controlled state (from the URL, or the app's own). Leave out to let the grid keep it. */
  state?: GridState;
  /** The first state when uncontrolled. */
  defaultState?: Partial<GridState>;
  /** Every change; `change.replace` is true while typing in search. */
  onStateChange?: (next: GridState, change: GridChange) => void;
  /** Controlled selection. Leave out to let the grid keep it. */
  selection?: GridSelection;
  onSelectionChange?: (next: GridSelection) => void;
  /** The search box. Default on; `false` hides it. */
  search?: boolean | { placeholder?: string; label?: string; debounceMs?: number; minLength?: number };
  filters?: readonly GridFilter<Row>[];
  /** Row checkboxes, Shift-range, select all, and the floating selection bar. */
  selectable?: boolean;
  bulkActions?: readonly GridBulkAction[];
  /** The pinned Actions column with a menu per row. */
  rowActions?: readonly GridRowAction<Row>[];
  /** Phone "Sort By" choices. Default: A to Z and Z to A for each sortable column. */
  sortChoices?: readonly SortChoice[];
  /** Sorting always on (the header flips instead of turning it off). */
  sortRequired?: boolean;
  /** Pages under the table. Default true; false shows every row (virtual above 100). */
  pagination?: boolean;
  pageSizes?: readonly number[];
  /** Draw only the rows in view. Default "auto": on when more than 100 rows show. */
  virtual?: boolean | 'auto';
  /** Code option only (no switch on screen): "compact" (default, 40 px rows) or "comfortable" (52 px). */
  density?: 'compact' | 'comfortable';
  /** The product's number format. Default "en-IN" (1,00,000). */
  locale?: string;
  /** Header menu (Sort A to Z, Sort Z to A, Pin to Left). Default true on laptop. */
  headerMenu?: boolean;
  /** First page loading: skeleton rows in the real layout. */
  loading?: boolean;
  /** A new page is on its way: old rows dim, a thin bar runs on top. */
  fetching?: boolean;
  error?: GridErrorInfo | string | null;
  /** No rows at all (not a search result): the app's own words and buttons. */
  empty?: ReactNode;
  /** Opens the row (a click on its name, or Enter). */
  onRowOpen?: (row: Row) => void;
  /** Screen-reader name of a row ("Aadhya Agarwal"). */
  rowLabel?: (row: Row) => string;
}

export interface DataGridProps<Row> extends DataGridOptions<Row> {
  /** Buttons at the right of the top bar ("Import", "Add Contact"). A function gets `{ phone }`. */
  actions?: ReactNode | ((ctx: { phone: boolean }) => ReactNode);
  /** Keep the title for screen readers only (the page already shows it). */
  titleHidden?: boolean;
  /** The title's heading level. Default "h2"; "h1" when the table is the page. */
  titleAs?: 'h1' | 'h2' | 'h3';
  /** Height of the grid: a number in px, or "fill" (default) to fill its parent. */
  height?: number | 'fill';
  className?: string;
}
