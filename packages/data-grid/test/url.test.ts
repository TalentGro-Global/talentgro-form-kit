import { DEFAULT_STATE, type GridState } from '../src/model.js';
import { isNewHistoryEntry, readGridState, writeGridState } from '../src/url.js';

const state = (patch: Partial<GridState>): GridState => ({ ...DEFAULT_STATE, ...patch });

describe('URL helper', () => {
  it('round-trips page, size, sort, search and every filter kind', () => {
    const next = state({
      page: 3,
      pageSize: 50,
      sort: { key: 'name', dir: 'desc' },
      search: 'priya',
      filters: { stage: ['Lead', 'Qualified'], owner: 'Team North', activity: { from: '2026-12-01', to: '2026-12-13' }, when: { preset: '30d' } },
    });
    const kinds = { stage: 'multi', owner: 'single', activity: 'date-range', when: 'date-range' } as const;
    const params = writeGridState('keep=1', next, { filterKinds: kinds });
    expect(params.toString()).toBe(
      'keep=1&page=3&size=50&sort=name.desc&q=priya&f.stage=Lead&f.stage=Qualified&f.owner=Team+North&f.activity=2026-12-01..2026-12-13&f.when=30d',
    );
    expect(readGridState(params, { filterKinds: kinds })).toEqual(next);
  });

  it('leaves defaults out of the URL and reads a one-value list back as a list', () => {
    const params = writeGridState('', state({ filters: { stage: ['Lead'] } }), { filterKinds: { stage: 'multi' } });
    expect(params.toString()).toBe('f.stage=Lead');
    expect(readGridState(params, { filterKinds: { stage: 'multi' } }).filters).toEqual({ stage: ['Lead'] });
  });

  it('uses a prefix for a second grid and keeps the first grid apart', () => {
    const params = writeGridState('page=2', state({ page: 4, search: 'x' }), { ns: 'runs' });
    expect(params.toString()).toBe('page=2&runs.page=4&runs.q=x');
    expect(readGridState(params, { ns: 'runs' }).page).toBe(4);
    expect(readGridState(params).page).toBe(2);
  });

  it('falls back to the defaults on bad values', () => {
    const read = readGridState('page=-4&size=33&sort=drop%20table.asc&f.bad%20key=1');
    expect(read).toEqual(DEFAULT_STATE);
  });

  it('writes "no sort" when the grid has a default sort', () => {
    const options = { sort: { key: 'name', dir: 'asc' as const } };
    const params = writeGridState('', state({ sort: null }), options);
    expect(params.get('sort')).toBe('none.asc');
    expect(readGridState(params, options).sort).toBeNull();
    expect(readGridState('', options).sort).toEqual({ key: 'name', dir: 'asc' });
  });

  it('accepts a plain search object from a router', () => {
    expect(readGridState({ page: 2, 'f.stage': ['Lead', 'Customer'] }).filters).toEqual({ stage: ['Lead', 'Customer'] });
  });

  it('adds a history entry for pages and filters, not for typing', () => {
    expect(isNewHistoryEntry(DEFAULT_STATE, state({ page: 2 }), { replace: false, reason: 'page' })).toBe(true);
    expect(isNewHistoryEntry(DEFAULT_STATE, state({ search: 'a' }), { replace: true, reason: 'search' })).toBe(false);
  });
});
