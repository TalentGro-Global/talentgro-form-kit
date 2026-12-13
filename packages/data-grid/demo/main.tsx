/**
 * The demo page (not published): the Contacts table of design F with 6,245
 * made-up rows. Query options, for the screenshots and the speed check:
 *   ?theme=dark            dark mode (a `dark` class on <body>)
 *   ?scenario=empty|error|loading|refetch
 *   ?rows=100000&pages=0   one long list (virtual rows), for the speed check
 */
import {
  Delete02Icon,
  Download04Icon,
  Edit02Icon,
  Mail01Icon,
  PlusSignIcon,
  Tag01Icon,
  Upload04Icon,
  ViewIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { StrictMode, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  AvatarName,
  DataGrid,
  StatusBadge,
  TagsCell,
  type BadgeTone,
  type DateRangeValue,
  type GridColumn,
  type GridFilter,
} from '../src/index.js';
import '../src/data-grid.css';
import { CITIES, formatAgo, makeContacts, NOW, OWNERS, SOURCES, STAGES, TAGS, type Contact, type Stage } from './data.js';

const params = new URLSearchParams(window.location.search);
if (params.get('theme') === 'dark') document.body.classList.add('dark');
const scenario = params.get('scenario');
const rowCount = Number(params.get('rows') ?? 6245);
const pages = params.get('pages') !== '0';

const Icon = ({ icon }: { icon: IconSvgElement }) => <HugeiconsIcon icon={icon} size={16} strokeWidth={1.8} aria-hidden="true" />;
const TONES: Record<Stage, BadgeTone> = { Lead: 'info', Qualified: 'warning', Customer: 'success' };
const DAY = 86_400_000;
const opts = (list: readonly string[]) => list.map((value) => ({ value, label: value }));

const columns: GridColumn<Contact>[] = [
  {
    key: 'name',
    header: 'Name',
    value: (c) => c.name,
    width: 220,
    phoneWidth: 176,
    pin: 'left',
    cell: (c) => <AvatarName name={c.name} onOpen={() => undefined} />,
  },
  { key: 'email', header: 'Email', value: (c) => c.email, width: 240, cell: (c) => <span className="demo-secondary">{c.email}</span> },
  { key: 'phone', header: 'Phone', value: (c) => c.phone, width: 150, cell: (c) => <span className="demo-secondary demo-tnum">{c.phone}</span> },
  { key: 'city', header: 'City', value: (c) => c.city, width: 116 },
  { key: 'stage', header: 'Stage', value: (c) => c.stage, width: 124, cell: (c) => <StatusBadge label={c.stage} tone={TONES[c.stage]} /> },
  { key: 'source', header: 'Source', value: (c) => c.source, width: 124, cell: (c) => <span className="demo-secondary">{c.source}</span> },
  { key: 'tags', header: 'Tags', value: (c) => c.tags, sortable: false, width: 170, cell: (c) => <TagsCell tags={c.tags} /> },
  {
    key: 'lastActivity',
    header: 'Last Activity',
    value: (c) => c.lastActivity,
    firstSort: 'desc',
    searchable: false,
    width: 136,
    cell: (c) => <span className="demo-secondary">{formatAgo(c.lastActivity)}</span>,
  },
  { key: 'owner', header: 'Owner', value: (c) => c.owner, width: 136 },
];

const PRESET_DAYS: Record<string, number> = { '7d': 7, '30d': 30, '90d': 90 };

const filters: GridFilter<Contact>[] = [
  { key: 'stage', label: 'Stage', options: opts(STAGES), quick: true },
  { key: 'owner', label: 'Owner', options: opts(OWNERS) },
  {
    key: 'lastActivity',
    label: 'Last Activity',
    kind: 'date-range',
    options: [
      { value: '7d', label: 'Last 7 Days' },
      { value: '30d', label: 'Last 30 Days' },
      { value: '90d', label: 'Last 90 Days' },
    ],
    match: (c, value) => {
      const range = value as DateRangeValue;
      if (range.preset) return c.lastActivity >= NOW - (PRESET_DAYS[range.preset] ?? 0) * DAY;
      if (range.from && c.lastActivity < Date.parse(range.from)) return false;
      if (range.to && c.lastActivity >= Date.parse(range.to) + DAY) return false;
      return true;
    },
  },
  { key: 'source', label: 'Source', options: opts(SOURCES) },
  { key: 'tags', label: 'Tags', options: opts(TAGS) },
  { key: 'city', label: 'City', options: opts(CITIES) },
];

function App() {
  const all = useMemo(() => makeContacts(rowCount), []);
  const [rows, setRows] = useState(all);
  const [toast, setToast] = useState<string | null>(null);
  const shown = scenario === 'empty' || scenario === 'error' || scenario === 'loading' ? [] : rows;
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(null), 2400);
  };
  const remove = (ids: readonly string[]) => {
    const gone = new Set(ids);
    setRows((current) => current.filter((c) => !gone.has(c.id)));
  };
  return (
    <main className="demo-page">
      <DataGrid<Contact>
        title="Contacts"
        titleAs="h1"
        noun="contacts"
        columns={columns}
        rows={shown}
        rowKey={(c) => c.id}
        rowLabel={(c) => c.name}
        search={{ placeholder: 'Search contacts', label: 'Search contacts by name, email, phone or city' }}
        filters={filters}
        sortChoices={[
          { label: 'Name, A to Z', key: 'name', dir: 'asc' },
          { label: 'Name, Z to A', key: 'name', dir: 'desc' },
          { label: 'Last Activity, Newest', key: 'lastActivity', dir: 'desc' },
          { label: 'Last Activity, Oldest', key: 'lastActivity', dir: 'asc' },
          { label: 'Stage', key: 'stage', dir: 'asc' },
          { label: 'City, A to Z', key: 'city', dir: 'asc' },
        ]}
        selectable
        pagination={pages}
        loading={scenario === 'loading'}
        fetching={scenario === 'refetch'}
        error={scenario === 'error' ? { message: 'The server took too long to answer.', onRetry: () => window.location.reload() } : null}
        empty={
          <>
            <p className="tgg-msg-title">No contacts yet</p>
            <p>Add people one by one, or bring in a spreadsheet.</p>
            <div className="tgg-msg-row">
              <button type="button" className="tgg-btn">
                Import CSV
              </button>
              <button type="button" className="tgg-btn tgg-btn-primary">
                <Icon icon={PlusSignIcon} />
                Add Contact
              </button>
            </div>
          </>
        }
        bulkActions={[
          { key: 'tag', label: 'Add Tag', shortLabel: 'Tag', icon: <Icon icon={Tag01Icon} />, onRun: (s) => say(`Tag added to ${String(s.keys.length)} contacts`) },
          { key: 'export', label: 'Export', icon: <Icon icon={Download04Icon} />, onRun: () => say('Export started') },
          {
            key: 'delete',
            label: 'Delete',
            icon: <Icon icon={Delete02Icon} />,
            tone: 'danger',
            confirm: (n) => ({
              title: `Delete ${n === 1 ? '1 contact' : `${n.toLocaleString('en-IN')} contacts`}?`,
              body: 'They leave every list and stop getting emails. This cannot be undone.',
              confirmLabel: 'Delete',
            }),
            onRun: (s) => remove(s.keys),
          },
        ]}
        rowActions={[
          { key: 'open', label: 'Open Contact', icon: <Icon icon={ViewIcon} />, onRun: () => undefined },
          { key: 'email', label: 'Send Email', icon: <Icon icon={Mail01Icon} />, onRun: () => undefined },
          { key: 'edit', label: 'Edit Details', icon: <Icon icon={Edit02Icon} />, onRun: () => undefined },
          { key: 'tag', label: 'Add Tag', icon: <Icon icon={Tag01Icon} />, onRun: () => undefined },
          {
            key: 'delete',
            label: 'Delete Contact',
            icon: <Icon icon={Delete02Icon} />,
            tone: 'danger',
            confirm: (c) => ({ title: `Delete ${c.name}?`, body: 'This cannot be undone.', confirmLabel: 'Delete' }),
            onRun: (c) => remove([c.id]),
          },
        ]}
        actions={({ phone }) => (
          <>
            {phone ? null : (
              <button type="button" className="tgg-btn">
                <Icon icon={Upload04Icon} />
                Import
              </button>
            )}
            <button type="button" className="tgg-btn tgg-btn-primary">
              <Icon icon={PlusSignIcon} />
              {phone ? 'Add' : 'Add Contact'}
            </button>
          </>
        )}
      />
      {toast ? (
        <div className="demo-toast tg-grid-layer" role="status">
          {toast}
        </div>
      ) : null}
    </main>
  );
}

const style = document.createElement('style');
style.textContent = `
  html, body { margin: 0; height: 100%; background: #f3f3f1; }
  body.dark { background: #1f1d1b; }
  .demo-page { height: 100dvh; display: flex; flex-direction: column; }
  .demo-secondary { color: var(--tg-grid-text-secondary); }
  .demo-tnum { font-variant-numeric: tabular-nums; }
  .tgg-msg-row { display: flex; gap: 8px; }
  .demo-toast { position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); z-index: 80; padding: 10px 14px; border-radius: 10px; background: var(--tg-grid-raised); border: 1px solid var(--tg-grid-border); box-shadow: var(--tg-grid-shadow-popover); }
`;
document.head.append(style);

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
