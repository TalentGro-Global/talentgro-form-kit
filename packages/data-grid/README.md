# @talentgro/data-grid

The one table for every TalentGro product: lists of contacts, students,
schools, invoices, jobs. Sort, search, filters, pages, picking rows, a
floating selection bar, phone layout, light and dark, built on
[TanStack Table v9](https://tanstack.com/table) and
[TanStack Virtual](https://tanstack.com/virtual), with Base UI menus and
dialogs.

It is screen code only. No data fetching, no router, no API calls, no
secrets: each app gives the rows and decides what an action does.

All rights reserved: see [LICENSE](./LICENSE).

---

## Install

```bash
pnpm add @talentgro/data-grid
```

The app must also have these (the grid uses the app's copy, same as
`@talentgro/form-kit`): `react` and `react-dom` 19.2+, `@base-ui/react` 1.6+,
`@hugeicons/react` 1.1.7+, `@hugeicons/core-free-icons` 4.2.1+.

Load the styles once (root layout or global CSS):

```tsx
import "@talentgro/data-grid/styles.css";
```

The styles are plain CSS with `--tg-grid-*` tokens: no Tailwind `@source`
line is needed. Apps on Tailwind 4 can also import
`@talentgro/data-grid/tailwind.css` to get the grid's colours as utilities
(`bg-grid`, `text-grid-meta`, `border-grid-border`, `rounded-grid`).

---

## Rules for every table

These come from the owner and hold in every product. The package already
follows them; do not work around them.

1. **No Columns button, no row-height switch, no show/hide of columns on
   screen.** Use the code options (`hidden`, `hideOnPhone`, `density`).
2. **Compact rows:** 40 px on a laptop, 48 px on a phone.
3. **One quick filter** outside the Filter button (two only when the table
   has lots of room). Everything else goes in the Filter sheet. More than 2
   `quick` filters prints a warning in development, and only 2 show.
4. **Filter sheet:** a side sheet on a laptop, a bottom sheet on a phone with
   **Sort By first**. Reset and Apply (with the count). The Filter button
   shows how many filters are on.
5. **The whole checkbox cell ticks the row**, not only the small box.
   Shift-click picks a range.
6. **The selection bar floats at the bottom**, never a strip at the top. The
   last row always has room above it.
7. **Every Delete asks first** (`confirm` on the action).
8. **House look:** 14 px text (13 px for small meta), never 12 px, never
   uppercase, Title Case labels, orange `#ef4807` for active states and the
   keyboard-only focus ring, soft paper colours (never pure white or black),
   thin soft borders, 44 px touch targets on a phone.
9. **Numbers in the product's format:** default `en-IN` (1,00,000). "Showing
   1–25 of 6,245".
10. **Every state is designed:** loading skeleton, refetch bar, empty, no
    results (with Clear Search and Filters), error (with Try Again).

---

## Three layers

Pick the smallest layer that does the job.

### (a) `DataGrid`: the ready grid

```tsx
import { DataGrid, StatusBadge, TagsCell, type GridColumn, type GridFilter } from "@talentgro/data-grid";

type Contact = { id: string; name: string; email: string; stage: string; tags: string[] };

const columns: GridColumn<Contact>[] = [
  { key: "name", header: "Name", value: (c) => c.name, pin: "left", width: 220 },
  { key: "email", header: "Email", value: (c) => c.email, width: 240, hideOnPhone: true },
  { key: "stage", header: "Stage", value: (c) => c.stage, cell: (c) => <StatusBadge tone="info">{c.stage}</StatusBadge> },
  { key: "tags", header: "Tags", value: (c) => c.tags, sortable: false, cell: (c) => <TagsCell tags={c.tags} /> },
];

const filters: GridFilter<Contact>[] = [
  { key: "stage", label: "Stage", quick: true, options: [{ value: "Lead", label: "Lead" }, { value: "Customer", label: "Customer" }] },
];

export function Contacts({ rows }: { rows: Contact[] }) {
  return (
    <DataGrid
      title="Contacts"
      noun="contacts"
      columns={columns}
      rows={rows}
      rowKey={(c) => c.id}
      rowLabel={(c) => c.name}
      filters={filters}
      selectable
      bulkActions={[
        { key: "export", label: "Export", onRun: (picked) => exportRows(picked.keys) },
        {
          key: "delete",
          label: "Delete",
          tone: "danger",
          confirm: (n) => ({ title: `Delete ${n} contacts?`, confirmLabel: "Delete" }),
          onRun: (picked, state) => deleteRows(picked, state),
        },
      ]}
      actions={({ phone }) => <button>{phone ? "Add" : "Add Contact"}</button>}
    />
  );
}
```

### (b) Parts: your own layout

```tsx
import { useDataGrid, GridTable, GridPager, SearchBox, FilterButton, FilterSheet, SelectionBar } from "@talentgro/data-grid/parts";

const grid = useDataGrid({ title: "Invoices", columns, rows, rowKey: (r) => r.id });
// ...place <SearchBox>, <GridTable grid={grid} />, <GridPager grid={grid} /> where the page needs them.
```

Every part takes the `grid` object that `useDataGrid` returns.

### (c) Headless: anything custom

```tsx
import { useDataGrid } from "@talentgro/data-grid/headless";

const grid = useDataGrid({ title: "Jobs", columns, rows, rowKey: (r) => r.id });
grid.rows;        // this page's rows, sorted and filtered
grid.setSort({ key: "posted", dir: "desc" });
grid.table;       // the TanStack Table v9 instance
```

Use it for a board, cards only, or any other view of the same rows.

---

## Rows in memory or from a server

**In memory** (`mode="client"`, the default): give every row. Sort, search,
filters and pages run in the browser. Above 100 shown rows, only the rows in
view are drawn (virtual rows), so 1,00,000 rows stay fast.

**From a server** (`mode="server"`): give this page's rows and `rowCount`.
The grid never sorts or filters them itself: it calls `onStateChange` and the
app fetches the next page.

```tsx
const [state, setState] = useState<GridState>(DEFAULT_STATE);
const { data, isFetching, error, refetch } = useContacts(state); // the app's own fetch

<DataGrid
  mode="server"
  title="Contacts"
  columns={columns}
  rows={data?.rows ?? []}
  rowCount={data?.total}
  rowKey={(c) => c.id}
  state={state}
  onStateChange={(next) => setState(next)}
  loading={!data && !error}
  fetching={isFetching}
  error={error ? { message: "The list did not load.", onRetry: refetch } : null}
/>
```

For an index walked with a cursor (no total), give `keyset={{ hasPrev, hasNext, onPrev, onNext }}`.

"Select All 6,245" in server mode gives `{ allMatching: true }` and the state
to the action: the server runs it on every matching row.

---

## State: in the grid, in the app, or in the URL

- Leave out `state` and the grid keeps it (`defaultState` sets the start).
- Give `state` + `onStateChange` to keep it in the app.
- Keep it in the URL with `useUrlGridState(adapter)`. The URL looks like
  `?page=3&size=50&sort=name.desc&q=priya&f.stage=Lead&f.stage=Customer&f.activity=2026-12-01..2026-12-13`.
  Defaults are left out. Bad values fall back to defaults. Typing in search
  replaces the history entry; other changes add one.

```tsx
import { browserUrlAdapter, useUrlGridState } from "@talentgro/data-grid";

const adapter = browserUrlAdapter(); // plain pushState / popstate
const { state, onStateChange } = useUrlGridState(adapter, { ns: "c", filterKinds: { activity: "date-range" } });
<DataGrid state={state} onStateChange={onStateChange} ... />
```

An adapter has three functions, so any router works:

```tsx
// TanStack Router
const adapter: UrlAdapter = {
  read: () => new URLSearchParams(router.state.location.searchStr),
  write: (params, { replace }) => router.navigate({ to: ".", search: Object.fromEntries(params), replace }),
  subscribe: (cb) => router.subscribe("onResolved", cb),
};

// Next.js App Router
const params = useSearchParams();
const adapter: UrlAdapter = {
  read: () => params,
  write: (next, { replace }) => (replace ? router.replace : router.push)(`?${next}`, { scroll: false }),
  subscribe: () => () => undefined, // useSearchParams already re-renders
};
```

Pure helpers for server code: `readGridState` and `writeGridState` from
`@talentgro/data-grid/url`.

---

## Every option

`DataGrid` props (`useDataGrid` takes the same, less the last five):

| Option | What it does | Default |
|---|---|---|
| `title` | Names the table (top bar, screen readers) | required |
| `noun` | Plural word for counts ("contacts") | `"rows"` |
| `columns` | The columns (below) | required |
| `rows` | Every row (client) or this page (server) | required |
| `rowKey` | A stable id for each row | required |
| `mode` | `"client"` or `"server"` | `"client"` |
| `rowCount` | Server: rows that match on every page | |
| `keyset` | Server: Previous / Next paging without a total | |
| `state`, `defaultState`, `onStateChange` | Controlled or uncontrolled state | uncontrolled |
| `selection`, `onSelectionChange` | Controlled picking | uncontrolled |
| `search` | `false`, or `{ placeholder, label, debounceMs, minLength }` | on (120 ms client, 250 ms and 2 letters server) |
| `filters` | The filters (below) | none |
| `selectable` | Checkboxes, Shift-range, select all, selection bar | off |
| `bulkActions` | Buttons in the selection bar | none |
| `rowActions` | The pinned Actions menu per row | none |
| `sortChoices` | Phone "Sort By" list | A to Z and Z to A per sortable column |
| `sortRequired` | Sorting never turns off | off |
| `pagination` | Pages under the table; `false` shows every row | on |
| `pageSizes` | Page size choices | `[10, 25, 50, 100]` |
| `virtual` | Draw only rows in view | `"auto"` (above 100 rows) |
| `density` | `"compact"` (40 px) or `"comfortable"` (52 px), code only | `"compact"` |
| `locale` | Number format | `"en-IN"` |
| `headerMenu` | Sort A to Z, Sort Z to A, Pin to Left | on (laptop) |
| `loading` | First load: skeleton rows | off |
| `fetching` | Refetch: rows dim, a thin bar runs | off |
| `error` | Text or `{ message, onRetry }` | none |
| `empty` | The app's words when there are no rows at all (give the first line `className="tgg-msg-title"`) | "No <noun> yet" |
| `onRowOpen` | Opens a row (click or Enter) | none |
| `rowLabel` | Screen-reader name of a row | "row N" |
| `actions` | Top-bar buttons; a function gets `{ phone }` | none |
| `titleHidden` | Title for screen readers only | off |
| `titleAs` | `"h1"`, `"h2"` or `"h3"` | `"h2"` |
| `height` | px, or `"fill"` the parent | `"fill"` |
| `className` | Extra class on the grid | |

Column (`GridColumn`): `key`, `header`, `value`, `cell`, `sortable`,
`firstSort` (`"desc"` for newest first), `searchable`, `width` (default 140),
`phoneWidth`, `pin: "left"`, `hidden`, `hideOnPhone`, `numeric`, `csv`.

Filter (`GridFilter`): `key`, `label`, `kind` (`"multi"` chips, `"single"`,
`"date-range"`), `options` (date range: the presets), `quick` (at most 2),
`match` (custom test for rows in memory), `customRange` (From and To boxes,
default on).

Cell helpers: `TagsCell` (one chip and "+N", the rest in a popup and read
out), `StatusBadge` (tones `neutral`, `info`, `success`, `warning`,
`danger`, `accent`), `Avatar`, `AvatarName` (with a link or button), `Dash`
(an empty cell, read as "Empty"). `ConfirmDialog` is exported for the app's
own buttons.

---

## Look: tokens, dark mode

Every colour, size and radius is a `--tg-grid-*` token on `.tg-grid`. Set
them on a parent to theme a product:

```css
.crm { --tg-grid-accent: #ef4807; --tg-grid-radius: 12px; }
```

Light by default, even on a dark device. Dark mode follows a class on a
parent: `.dark`, `.tg-grid-dark`, or `[data-theme$="-dark"]`. To follow the
device setting instead, add `.tg-grid-auto` on a parent. Menus and sheets
open inside the grid, so they pick up the same theme.

---

## Accessibility

- Real `table` roles, `aria-sort` on sorted headers, `aria-selected` rows.
- Keyboard: Tab into the table, arrow keys between cells' controls, Space
  ticks a row, Escape closes menus and sheets and clears search.
- A live region reads "3 selected" and result counts.
- Every icon button has a name; "+N" reads the hidden tags.
- The focus ring shows for the keyboard only.
- axe-core: 0 violations on default, rows picked, filter sheet, filters on,
  phone Sort By, empty, error, header menu and confirm, at 1280 and 390 px, light
  and dark (`pnpm shots`), and in the unit tests.

---

## For AI agents: what to pick

**A small table (under ~500 rows, one screen):** layer (a), `mode="client"`,
rows in memory, `pagination` on, no `quick` filter or one. Leave
`virtual`, `density` and `locale` at their defaults.

**A big server table (thousands to millions of rows):** layer (a) with
`mode="server"`, `rowCount` (or `keyset` for cursor paging), state in the URL
with `useUrlGridState`, `loading` on the first load and `fetching` after.
Mark only the columns the server can sort as `sortable`. Bulk actions must
handle `allMatching` by sending the state to the server, never by fetching
every key.

**A phone-first table:** keep 3 to 4 columns, `hideOnPhone` on the rest, set
`phoneWidth` on wide columns, give `sortChoices` for the Sort By sheet (5 to
6 plain choices like "Newest First"), `shortLabel` on bulk actions ("Tag"
for "Add Tag"), and `actions={({ phone }) => ...}` with short words.

**Do not:** add a Columns button, a density switch, a third quick filter, a
top selection strip, 12 px text, uppercase headers, or pure white or black
backgrounds.

---

## Speed

Measured with `pnpm speed` on 13 Dec 2026: 1,00,000 made-up rows in memory,
one long list (no pages), Chromium at 1280x720 on an Apple M5 laptop. Your
numbers depend on the machine; run it again after big changes.

| Check | Result |
|---|---|
| Open the page to the first rows (includes making the rows) | 141 ms |
| Rows in the page at once (virtual rows) | 25 to 27, never 1,00,000 |
| Sort Name A to Z / Z to A | 175 ms / 157 ms |
| Scroll top to bottom in 40 jumps | every jump drawn in 2 frames (33 to 35 ms), no dropped frames |
| Search with no match, until "No matches" shows (includes the 120 ms typing wait) | 440 ms |

For lists bigger than this, use `mode="server"`: the browser then holds one
page only.

---

## Work on the package

```bash
pnpm install
pnpm --filter @talentgro/data-grid test       # unit tests (jsdom, axe)
pnpm --filter @talentgro/data-grid typecheck
pnpm --filter @talentgro/data-grid lint
pnpm --filter @talentgro/data-grid build
pnpm --filter @talentgro/data-grid demo       # the demo page, 6,245 made-up rows
pnpm --filter @talentgro/data-grid demo:build && pnpm --filter @talentgro/data-grid shots   # screenshots + axe, into shots/
pnpm --filter @talentgro/data-grid speed      # the speed check
```

The demo page is not published. Its rows are made up (`.test` emails).
