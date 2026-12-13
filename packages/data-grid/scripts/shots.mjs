// Screenshots of the demo page for the design check, with an axe-core run on
// every screen (colour contrast included, which jsdom cannot check).
//
//   pnpm demo:build && pnpm shots          all shots into shots/ (gitignored)
//   ONLY='picked|empty' pnpm shots         only names matching (a regular expression);
//                                          axe.json keeps the other screens' last results
//
// Needs a Chromium for Playwright (`pnpm exec playwright install chromium`).
// Serves demo/dist with a tiny static server: no other process to start.
import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'demo', 'dist');
const out = path.join(root, 'shots');
if (!existsSync(path.join(dist, 'index.html'))) {
  console.error('Build the demo first: pnpm demo:build');
  process.exit(1);
}
mkdirSync(out, { recursive: true });
const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const file = path.join(dist, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  if (!file.startsWith(dist) || !existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}/`;

const SIZES = [
  { name: '1280', width: 1280, height: 720, phone: false },
  { name: '390', width: 390, height: 844, phone: true },
];
const THEMES = ['light', 'dark'];

/** Clicks the corner of a row's checkbox cell (not the box), proving the whole cell ticks. */
async function tickRow(page, index, shift = false) {
  const cell = page.locator('tbody tr').nth(index).locator('td').first();
  const box = await cell.boundingBox();
  await page.mouse.move(box.x + 4, box.y + 4);
  if (shift) await page.keyboard.down('Shift');
  await page.mouse.down();
  await page.mouse.up();
  if (shift) await page.keyboard.up('Shift');
}

const STATES = [
  { id: '01-default', run: async () => {} },
  {
    id: '02-rows-picked',
    run: async (page) => {
      await tickRow(page, 0);
      await tickRow(page, 2, true);
    },
  },
  {
    id: '03-filter-sheet',
    run: async (page) => {
      await page.getByRole('button', { name: /^Filter/ }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Team North' }).click();
      await page.getByRole('dialog').getByRole('radio', { name: 'Last 30 Days' }).click();
      await page.waitForTimeout(250);
    },
  },
  {
    id: '04-filters-on',
    run: async (page, size) => {
      if (!size.phone) {
        await page.locator('.tgg-qf').first().click();
        await page.getByRole('menuitemcheckbox', { name: 'Qualified' }).click();
        await page.keyboard.press('Escape');
      }
      await page.getByRole('button', { name: /^Filter/ }).click();
      const sheet = page.getByRole('dialog');
      await sheet.getByRole('button', { name: 'Team North' }).click();
      await sheet.getByRole('button', { name: 'Referral' }).click();
      await sheet.getByRole('button', { name: /^Apply/ }).click();
      await page.waitForTimeout(300);
    },
  },
  {
    id: '05-phone-sort-by-sheet',
    phoneOnly: true,
    run: async (page) => {
      await page.getByRole('button', { name: /^Filter/ }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Name, A to Z' }).click();
      await page.waitForTimeout(250);
    },
  },
  { id: '06-empty', query: 'scenario=empty', run: async () => {} },
  { id: '07-error', query: 'scenario=error', run: async () => {} },
  {
    id: '08-header-menu',
    laptopOnly: true,
    run: async (page) => {
      await page.locator('thead th').nth(1).hover();
      await page.getByRole('button', { name: 'Name column options' }).click();
      await page.waitForTimeout(200);
    },
  },
  {
    id: '09-confirm-delete',
    run: async (page) => {
      await tickRow(page, 0);
      await tickRow(page, 1);
      await page.getByRole('button', { name: 'Delete' }).click();
      await page.waitForTimeout(250);
    },
  },
];

const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
const axeReport = [];
const browser = await chromium.launch();
try {
  for (const size of SIZES) {
    for (const theme of THEMES) {
      for (const state of STATES) {
        if (state.phoneOnly && !size.phone) continue;
        if (state.laptopOnly && size.phone) continue;
        const name = `${size.name}-${theme}-${state.id}`;
        if (only && !only.test(name)) continue;
        const context = await browser.newContext({
          viewport: { width: size.width, height: size.height },
          deviceScaleFactor: 2,
          hasTouch: size.phone,
          reducedMotion: 'reduce',
        });
        const page = await context.newPage();
        page.setDefaultTimeout(15000);
        const query = [theme === 'dark' ? 'theme=dark' : '', state.query ?? ''].filter(Boolean).join('&');
        await page.goto(`${base}${query ? `?${query}` : ''}`);
        await page.waitForSelector('.tg-grid');
        await page.waitForTimeout(150);
        await state.run(page, size);
        await page.mouse.move(0, size.height - 1);
        // Clicks inside the sheet can scroll it; show it from the top, as a person first sees it.
        await page.locator('.tgg-sheet-body').evaluate((el) => (el.scrollTop = 0)).catch(() => undefined);
        await page.screenshot({ path: path.join(out, `${name}.png`) });
        await page.addScriptTag({ content: axeSource });
        const result = await page.evaluate(async () =>
          window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }),
        );
        axeReport.push({
          name,
          violations: result.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target.join(' ')) })),
          passes: result.passes.length,
        });
        console.log(`${name}: ${String(result.violations.length)} axe violations, ${String(result.passes.length)} rules passed`);
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
  server.close();
}
const axeFile = path.join(out, 'axe.json');
if (only && existsSync(axeFile)) {
  // A partial run: keep the last results of the screens it did not take.
  const taken = new Set(axeReport.map((r) => r.name));
  const kept = JSON.parse(readFileSync(axeFile, 'utf8')).filter((r) => !taken.has(r.name));
  axeReport.unshift(...kept);
  axeReport.sort((a, b) => a.name.localeCompare(b.name));
}
writeFileSync(axeFile, JSON.stringify(axeReport, null, 2));
const bad = axeReport.filter((r) => r.violations.length);
console.log(`${String(axeReport.length)} screens, ${String(bad.length)} with axe violations`);
if (bad.length) {
  console.log(JSON.stringify(bad, null, 2));
  process.exitCode = 1;
}
