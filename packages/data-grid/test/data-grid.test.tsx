import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import axe from 'axe-core';
import { useState } from 'react';
import { DataGrid, TagsCell, type GridColumn, type GridFilter, type GridState } from '../src/index.js';

interface Person {
  id: string;
  name: string;
  city: string;
  stage: string;
  tags: string[];
}

const CITIES = ['Pune', 'Delhi', 'Kochi', 'Patna'];
const STAGES = ['Lead', 'Qualified', 'Customer'];
function people(n: number): Person[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${String(i + 1)}`,
    name: `Person ${String(i + 1).padStart(5, '0')}`,
    city: CITIES[i % CITIES.length] as string,
    stage: STAGES[i % STAGES.length] as string,
    tags: i % 2 ? ['Alumni', 'MBA', 'Parent'] : [],
  }));
}

const columns: GridColumn<Person>[] = [
  { key: 'name', header: 'Name', value: (p) => p.name, pin: 'left' },
  { key: 'city', header: 'City', value: (p) => p.city },
  { key: 'stage', header: 'Stage', value: (p) => p.stage },
  { key: 'tags', header: 'Tags', value: (p) => p.tags, sortable: false, cell: (p) => <TagsCell tags={p.tags} /> },
];
const filters: GridFilter<Person>[] = [
  { key: 'stage', label: 'Stage', options: STAGES.map((v) => ({ value: v, label: v })), quick: true },
  { key: 'city', label: 'City', options: CITIES.map((v) => ({ value: v, label: v })) },
];

function grid(props: Partial<Parameters<typeof DataGrid<Person>>[0]> = {}, rows = people(60)) {
  return render(
    <DataGrid<Person>
      title="People"
      noun="people"
      columns={columns}
      rows={rows}
      rowKey={(p) => p.id}
      rowLabel={(p) => p.name}
      filters={filters}
      selectable
      search={false}
      {...props}
    />,
  );
}

const bodyRows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1);
const firstName = () => within(bodyRows()[0] as HTMLElement).getAllByRole('cell')[1]?.textContent;
const showing = () => document.querySelector('.tgg-showing');
const header = (name: string) => screen.getByRole('columnheader', { name: new RegExp(`^${name}`) });

async function noAxeViolations(container: HTMLElement) {
  // Colour contrast needs real layout (checked in the Playwright run, scripts/shots.mjs).
  const result = await axe.run(container.ownerDocument.body, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

describe('<DataGrid>', () => {
  it('sorts in 3 states with aria-sort: A to Z, Z to A, off', () => {
    grid({}, people(5).reverse());
    expect(firstName()).toBe('Person 00005');
    const button = within(header('Name')).getByRole('button', { name: /^Name(?!.*column options)/ });
    fireEvent.click(button);
    expect(header('Name')).toHaveAttribute('aria-sort', 'ascending');
    expect(firstName()).toBe('Person 00001');
    fireEvent.click(button);
    expect(header('Name')).toHaveAttribute('aria-sort', 'descending');
    expect(firstName()).toBe('Person 00005');
    fireEvent.click(button);
    expect(header('Name')).toHaveAttribute('aria-sort', 'none');
    expect(firstName()).toBe('Person 00005');
  });

  it('ticks a row from anywhere in the checkbox cell, not only the box', () => {
    grid();
    const cell = within(bodyRows()[0] as HTMLElement).getAllByRole('cell')[0] as HTMLElement;
    const label = cell.querySelector('label') as HTMLLabelElement;
    fireEvent.click(label);
    expect(screen.getByRole('checkbox', { name: 'Select Person 00001' })).toBeChecked();
    expect(bodyRows()[0]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('toolbar', { name: 'Actions for the picked rows' })).toHaveTextContent('1selected');
  });

  it('picks a range with Shift-click', () => {
    grid();
    const labelOf = (i: number) => (within(bodyRows()[i] as HTMLElement).getAllByRole('cell')[0] as HTMLElement).querySelector('label') as HTMLElement;
    fireEvent.click(labelOf(1));
    fireEvent.click(labelOf(4), { shiftKey: true });
    const ticked = screen.getAllByRole('checkbox', { name: /^Select Person/ }).filter((box) => (box as HTMLInputElement).checked);
    expect(ticked.map((box) => box.getAttribute('aria-label'))).toEqual([
      'Select Person 00002',
      'Select Person 00003',
      'Select Person 00004',
      'Select Person 00005',
    ]);
  });

  it('selects the page, then "Select All 60" across pages, with the mixed state', () => {
    const onRun = vi.fn();
    grid({ bulkActions: [{ key: 'export', label: 'Export', onRun }] });
    const all = screen.getByRole('checkbox', { name: 'Select all people on this page' }) as HTMLInputElement;
    fireEvent.click(within(bodyRows()[0] as HTMLElement).getAllByRole('cell')[0]?.querySelector('label') as HTMLElement);
    expect(all.indeterminate).toBe(true);
    fireEvent.click(all.closest('label') as HTMLElement);
    expect(all).toBeChecked();
    expect(screen.getByRole('toolbar')).toHaveTextContent('25selected');
    fireEvent.click(screen.getByRole('button', { name: 'Select All 60' }));
    expect(screen.getByRole('toolbar')).toHaveTextContent('60selected');
    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    expect(onRun).toHaveBeenCalledWith(expect.objectContaining({ allMatching: true, keys: expect.arrayContaining(['p60']) }), expect.anything());
    expect((onRun.mock.calls[0]?.[0] as { keys: string[] }).keys).toHaveLength(60);
  });

  it('filter sheet: draft until Apply, Apply shows the count, Reset clears, the Filter button counts', () => {
    grid();
    fireEvent.click(screen.getByRole('button', { name: /^Filter/ }));
    const sheet = screen.getByRole('dialog', { name: 'Filters' });
    const apply = within(sheet).getByRole('button', { name: /^Apply/ });
    expect(apply).toBeDisabled();
    // Stage is a quick filter on a laptop, so the sheet holds only City.
    expect(within(sheet).queryByRole('group', { name: 'Stage' })).toBeNull();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Pune' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Delhi' }));
    expect(apply).toHaveTextContent('Apply (1)');
    // Nothing changes under the open sheet until Apply (the modal hides the table from roles).
    expect(showing()).toHaveTextContent('Showing 1–25 of 60');
    fireEvent.click(apply);
    expect(screen.getByRole('button', { name: /^Filter/ })).toHaveTextContent('Filter1 on');
    expect(showing()).toHaveTextContent('Showing 1–25 of 30');
    expect(screen.getByRole('group', { name: 'Filters on' })).toHaveTextContent('City: Pune');
    fireEvent.click(screen.getByRole('button', { name: /^Filter/ }));
    const again = screen.getByRole('dialog', { name: 'Filters' });
    fireEvent.click(within(again).getByRole('button', { name: 'Reset' }));
    fireEvent.click(within(again).getByRole('button', { name: /^Apply/ }));
    expect(screen.getByRole('button', { name: /^Filter/ })).toHaveTextContent(/^Filter$/);
    expect(showing()).toHaveTextContent('of 60');
  });

  it('warns in development when an app passes more than 2 quick filters, and shows only 2', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const many: GridFilter<Person>[] = ['stage', 'city', 'name'].map((key) => ({
      key,
      label: key[0]?.toUpperCase() + key.slice(1),
      options: [{ value: 'x', label: 'x' }],
      quick: true,
    }));
    grid({ filters: many });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('has 3 quick filters'));
    expect(document.querySelectorAll('.tgg-qf')).toHaveLength(2);
    warn.mockRestore();
  });

  it('server mode: hands every change to onStateChange and shows the server total', () => {
    const changes: [GridState, string][] = [];
    function Server() {
      const [state, setState] = useState<GridState>({ page: 1, pageSize: 25, sort: null, search: '', filters: {} });
      return (
        <DataGrid<Person>
          title="People"
          noun="people"
          mode="server"
          rowCount={6245}
          columns={columns.map((c) => ({ ...c, sortable: c.key !== 'tags' }))}
          rows={people(25)}
          rowKey={(p) => p.id}
          state={state}
          onStateChange={(next, change) => {
            changes.push([next, change.reason]);
            setState(next);
          }}
          search={false}
        />
      );
    }
    render(<Server />);
    expect(showing()).toHaveTextContent('Showing 1–25 of 6,245');
    fireEvent.click(within(header('City')).getByRole('button', { name: /^City(?!.*column options)/ }));
    expect(changes.at(-1)).toEqual([{ page: 1, pageSize: 25, sort: { key: 'city', dir: 'asc' }, search: '', filters: {} }, 'sort']);
    fireEvent.click(screen.getByRole('button', { name: 'Page 2' }));
    expect(changes.at(-1)?.[0].page).toBe(2);
    expect(changes.at(-1)?.[1]).toBe('page');
    // The rows are the server's: the grid never re-sorts them (no checkbox column here).
    expect(within(bodyRows()[0] as HTMLElement).getAllByRole('cell')[0]).toHaveTextContent('Person 00001');
  });

  it('search waits a moment, then filters and says when nothing matches', async () => {
    vi.useFakeTimers();
    grid({ search: true });
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzqx' } });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    vi.useRealTimers();
    expect(screen.getByRole('status')).toHaveTextContent('No matches for “zzqx”');
    fireEvent.click(screen.getByRole('button', { name: 'Clear Search and Filters' }));
    await waitFor(() => expect(bodyRows()).toHaveLength(25));
  });

  it('formats every count in the product locale', () => {
    grid({ pagination: true }, people(1200));
    expect(showing()).toHaveTextContent('Showing 1–25 of 1,200');
  });

  it('shows the error with Try Again and the empty state with the app words', () => {
    const onRetry = vi.fn();
    const { unmount } = grid({ error: { message: 'The server took too long.', onRetry } }, []);
    expect(screen.getByRole('alert')).toHaveTextContent('People did not load');
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(onRetry).toHaveBeenCalled();
    unmount();
    grid({ empty: <p>Add your first person.</p> }, []);
    expect(screen.getByRole('status')).toHaveTextContent('Add your first person.');
  });

  it('asks before a Delete', () => {
    const onRun = vi.fn();
    grid({
      bulkActions: [
        { key: 'delete', label: 'Delete', tone: 'danger', confirm: (n) => ({ title: `Delete ${String(n)} people?`, confirmLabel: 'Delete' }), onRun },
      ],
    });
    fireEvent.click(within(bodyRows()[0] as HTMLElement).getAllByRole('cell')[0]?.querySelector('label') as HTMLElement);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveTextContent('Delete 1 people?');
    expect(onRun).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(onRun).toHaveBeenCalledTimes(1);
  });

  it('has no axe violations: default, rows picked, filter sheet, empty, error', async () => {
    const first = grid();
    await noAxeViolations(first.container);
    fireEvent.click(within(bodyRows()[0] as HTMLElement).getAllByRole('cell')[0]?.querySelector('label') as HTMLElement);
    await noAxeViolations(first.container);
    fireEvent.click(screen.getByRole('button', { name: /^Filter/ }));
    await noAxeViolations(first.container);
    first.unmount();
    const empty = grid({}, []);
    await noAxeViolations(empty.container);
    empty.unmount();
    const failed = grid({ error: 'Network down.' }, []);
    await noAxeViolations(failed.container);
  });
});

describe('<TagsCell>', () => {
  it('shows one chip and "+N" with the rest for screen readers', () => {
    render(<TagsCell tags={['Alumni', 'MBA', 'Parent']} />);
    expect(screen.getByText('Alumni')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '2 more tags: MBA, Parent' })).toHaveTextContent('+2');
  });
  it('shows a dash when there are none', () => {
    render(<TagsCell tags={[]} />);
    expect(screen.getByLabelText('Empty')).toHaveTextContent('–');
  });
});
