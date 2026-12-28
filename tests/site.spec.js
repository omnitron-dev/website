import { test, expect } from '@playwright/test';
import manifest from '../package.json' with { type: 'json' };
import apiIndex from '../src/data/api-index.json' with { type: 'json' };

const sdk = manifest.dependencies['@omnitron-dev/lumen'];

async function expectHomeRelease(page) {
  const link = page.locator('a.release');
  const label = `Omnitron ${sdk}`;
  await expect(link).toHaveAttribute('href', `https://github.com/omnitron-dev/omni/releases/tag/v${sdk}`);
  await expect(link).toHaveAccessibleName(label);
  await expect(link).toHaveText(label);
  await expect(link).toBeInViewport({ ratio: 1 });
  const first = await link.evaluate(anchor => {
    const text = anchor.firstChild;
    if (text?.nodeType !== Node.TEXT_NODE) return null;
    const range = document.createRange();
    range.selectNodeContents(text);
    return { text: text.data, lines: range.getClientRects().length };
  });
  expect(first).toEqual({ text: label, lines: 1 });
}

async function chooseTheme(page, mode) {
  await page.getByRole('button', { name: /^Color theme:/ }).click();
  await page.getByRole('menuitem', { name: new RegExp('^' + mode + '(?: · current)?$') }).click();
  await expect(page.getByRole('menu')).toHaveCount(0);
}

for (const width of [320, 768, 1440]) {
  for (const mode of ['dark', 'light']) {
    test(`home and documentation at ${width}px in ${mode}`, async ({ page }, testInfo) => {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.setViewportSize({ width, height: 1000 });
      await page.addInitScript(value => localStorage.setItem('omnitron-theme', value), mode);
      for (const [name, route] of [['home', '/'], ['guide', '/docs/lumen/this-site']]) {
        const response = await page.goto(route);
        expect(response.status()).toBe(200);
        await expect(page.locator('html')).toHaveAttribute('data-prism-color-scheme', mode);
        await expect(page.locator('h1')).toHaveCount(1);
        await page.evaluate(() => document.fonts.ready);
        if (name === 'home') await expectHomeRelease(page);
        await expect(page.locator('.brand .MuiTypography-root')).toHaveCSS('color', mode === 'dark' ? 'rgb(230, 237, 240)' : 'rgb(22, 32, 38)');
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        const bottomGap = await page.evaluate(() => document.documentElement.scrollHeight - document.querySelector('.site-colophon').getBoundingClientRect().bottom - window.scrollY);
        expect(bottomGap).toBeLessThan(2);
        await page.screenshot({ path: testInfo.outputPath(`${name}-${width}-${mode}.png`), fullPage: true });
      }
      expect(errors).toEqual([]);
    });
  }
}

test('theme toggle updates shared identity and mobile section navigation works', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/docs/lumen/this-site');
  await chooseTheme(page, 'Light');
  await expect(page.locator('.brand .MuiTypography-root')).toHaveCSS('color', 'rgb(22, 32, 38)');
  await page.getByRole('button', { name: 'In this section', exact: true }).click();
  await page.getByRole('navigation', { name: 'Mobile documentation sections' }).getByRole('link', { name: 'Authoring with Lumen' }).click();
  await expect(page).toHaveURL(/\/docs\/lumen\/authoring$/);
});

test('Pagefind queries the generated local index and follows a real document', async ({ page }) => {
  const responses = [];
  page.on('response', response => { if (response.url().includes('/pagefind/')) responses.push(response); });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Search', exact: false });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Search documentation' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('searchbox', { name: 'Search query' }).press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.press('Enter');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Semantic AI' })).toHaveCount(0);
  await expect(dialog).toHaveCSS('opacity', '1');
  const bounds = await dialog.boundingBox();
  const query = dialog.getByRole('searchbox', { name: 'Search query' });
  await query.fill('"zznonexistentsearchtermzz"');
  await expect(dialog).toContainText('No results found');
  expect(Math.abs((await dialog.boundingBox()).height - bounds.height)).toBeLessThan(1.5);
  await query.fill('circuit breaker');
  const first = dialog.locator('.lumen-search-result-link').first();
  await expect(first).toBeVisible();
  expect(Math.abs((await dialog.boundingBox()).height - bounds.height)).toBeLessThan(1.5);
  expect(responses.some(response => response.url().includes('wasm.en.pagefind') && response.ok())).toBe(true);
  expect(responses.filter(response => !response.ok())).toEqual([]);
  const target = await first.getAttribute('href');
  await first.click();
  await expect(page).toHaveURL(new RegExp(target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  await expect(page.locator('h1')).toBeVisible();
});

for (const prefix of ['', '/ru']) {
  test(`API results and document links stay in place while the search module loads (${prefix || 'en'})`, async ({ page }) => {
    await page.setViewportSize({ width: 1536, height: 840 });
    let release;
    const paused = new Promise(resolve => { release = resolve; });
    const requested = page.waitForRequest('**/assets/api-explorer*.js');
    await page.route('**/assets/api-explorer*.js', async route => {
      await paused;
      await route.continue();
    });
    const explorer = page.locator('.api-explorer');
    const search = explorer.getByRole('searchbox');
    const geometry = () => page.evaluate(() => ['.api-explorer', '.api-list li', '#next', '.site-footer'].map(selector => {
      const { top, height } = document.querySelector(selector).getBoundingClientRect();
      return [top, height];
    }));
    await page.addInitScript(() => {
      window.apiShifts = [];
      new PerformanceObserver(list => {
        for (const shift of list.getEntries()) {
          if (!shift.hadRecentInput && shift.sources.some(source => document.querySelector('main')?.contains(source.node))) {
            window.apiShifts.push(shift.value);
          }
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    try {
      await page.goto(prefix + '/docs/reference/api-index', { waitUntil: 'domcontentloaded' });
      await requested;
      await page.evaluate(() => document.fonts.ready);
      await expect(search).toBeDisabled();
      await expect(explorer.locator('select:disabled')).toHaveCount(2);
      await expect(explorer.locator('.api-pagination button:disabled')).toHaveCount(2);
      await expect(explorer.locator('.api-list > li')).toHaveCount(40);
      const before = await geometry();
      release();
      await expect(search).toBeEnabled();
      await expect(explorer.locator('.api-pagination button').last()).toBeEnabled();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      expect(await page.evaluate(() => window.apiShifts)).toEqual([]);
      expect(await geometry()).toEqual(before);
      await search.fill('WorkerSqliteDialect');
      await expect(explorer.locator('.api-list > li')).toHaveCount(1);
      await expect(explorer.locator('.api-pagination')).toHaveCount(0);
      const [[top, height], , [next, nextHeight], [footer]] = await geometry();
      expect(next).toBeGreaterThanOrEqual(top + height);
      expect(next - top - height).toBeLessThan(100);
      expect(footer).toBeGreaterThanOrEqual(next + nextHeight);
      expect(footer - next).toBeLessThan(300);
      expect(footer).toBeLessThan(2 * 840);
    } finally { release(); }
  });
}

test('API index exposes sources and entry points without scripts at 320px', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 760 } });
  try {
    await page.goto('/docs/reference/api-index');
    const explorer = page.getByRole('region', { name: 'Public API explorer' });
    await expect(explorer.getByRole('searchbox')).toBeDisabled();
    await expect(explorer.locator('.api-list > li')).toHaveCount(40);
    await expect(explorer.locator('.api-source').first()).toHaveAttribute('href', new RegExp('/blob/' + apiIndex.revision));
    await explorer.locator('summary').click();
    await expect(explorer.locator('details li')).toHaveCount(apiIndex.entryPoints.length);
    await expect(explorer.locator('details a').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  } finally { await page.close(); }
});

test('API search identifies the source, ranks exact matches and recovers from empty filters', async ({ page }) => {
  await page.goto('/docs/reference/api-index');
  const explorer = page.getByRole('region', { name: 'Public API explorer' });
  const input = explorer.getByLabel('Search API');
  const source = explorer.getByRole('link', { name: /Source commit/ });
  await expect(source).toHaveAttribute('href', 'https://github.com/omnitron-dev/omni/tree/' + apiIndex.revision);
  await input.fill('  button  ');
  const first = explorer.locator('ul').first().getByRole('listitem').first();
  await expect(first.locator('code').first()).toHaveText(/^Button$/i);
  await input.fill('sqlite-worker WorkerSqliteDialect');
  await expect(explorer.getByRole('status')).toContainText('1 result');
  await expect(first.locator('code').first()).toHaveText('WorkerSqliteDialect');
  await explorer.getByLabel('Package', { exact: true }).selectOption('@omnitron-dev/prism');
  await expect(explorer.getByRole('status')).toContainText('0 results');
  await explorer.getByRole('button', { name: 'Clear filters' }).click();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('');
  await expect(explorer.getByLabel('Package', { exact: true })).toHaveValue('');
  await explorer.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(explorer.getByRole('status')).toBeFocused();
  await expect(explorer.getByRole('status')).toBeInViewport();
  await expect(explorer.getByRole('status')).toContainText('41–80');
});

for (const width of [320, 1440]) {
  test(`documentation shortcuts reach the CLI without scripts at ${width}px`, async ({ browser }) => {
    const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width, height: 900 } });
    try {
      await page.goto('/');
      const nav = page.getByRole('navigation', { name: 'Documentation shortcuts' });
      await expect(nav.getByRole('link')).toHaveCount(3);
      await nav.getByRole('link', { name: /Check a running node/ }).click();
      await expect(page.locator('#check-a-running-node')).toBeInViewport();
      await expect(page.locator('article')).toContainText('omnitron remote status edge');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    } finally { await page.close(); }
  });
}

test('release preview and recovery link to the current stack workflow', async ({ page }) => {
  await page.goto('/docs/deployment#preview-the-change');
  const article = page.getByRole('article').first();
  await expect(page.locator('#preview-the-change')).toBeInViewport();
  await expect(article).toContainText('omnitron stack check-release example test');
  await expect(article).toContainText('omnitron stack start example test --release "$RELEASE_ID" --dry-run');
  await expect(article.locator('pre').filter({ hasText: /omnitron (rollback|deploy app)\b/ })).toHaveCount(0);
  await article.getByRole('link', { name: 'See the CLI behavior' }).click();
  await expect(page.locator('#stack-deployment-and-rollback')).toBeInViewport();
  await page.goBack();
  await expect(page.locator('#rollback')).toContainText('Rollback');
});

test('API explorer is a working React island with canonical guide links', async ({ page }) => {
  await page.goto('/docs/reference/api-index');
  const explorer = page.getByRole('region', { name: 'Public API explorer' });
  await expect(explorer).toBeVisible();
  await explorer.getByLabel('Search API').fill('OmnitronMark');
  const row = explorer.locator('li').filter({ has: page.getByText('OmnitronMark', { exact: true }) });
  await expect(row).toHaveCount(1);
  const mark = apiIndex.symbols.find(symbol => symbol.name === 'OmnitronMark');
  expect(mark.source).toMatch(/^packages\/prism\/.+#L\d+$/);
  const sourceBase = `https://github.com/omnitron-dev/omni/blob/${apiIndex.revision}/`;
  await expect(row.getByRole('link', { name: 'Source' })).toHaveAttribute('href', sourceBase + mark.source);
  const stylesheet = apiIndex.entryPoints.find(entry => entry.kind === 'stylesheet');
  await explorer.getByText('Browse all package entry points', { exact: true }).click();
  await expect(explorer.locator('details li').filter({ has: page.getByText(stylesheet.path, { exact: true }) })
    .getByRole('link', { name: 'Source' })).toHaveAttribute('href', sourceBase + stylesheet.source);
  const guide = row.getByRole('link', { name: 'Guide →' }).first();
  await expect(guide).toHaveAttribute('href', '/docs/frontend/prism/theme');
  await guide.click();
  await expect(page.locator('h1')).toBeVisible();
});

test('visible playground uses its compiled worker and recovers after a deadline', async ({ page }) => {
  const workers = [];
  page.on('worker', worker => workers.push(worker.url()));
  await page.goto('/docs/lumen/authoring');
  const island = page.locator('[data-component="Playground"]');
  await island.scrollIntoViewIfNeeded();
  const playground = page.locator('.lumen-netron-playground');
  await expect(playground).toBeVisible();
  await playground.getByRole('button', { name: 'Run code' }).click();
  await expect(playground.locator('.lumen-playground-result')).toContainText('2,');
  await expect(playground.locator('.lumen-playground-result')).toContainText('6');
  expect(workers.some(url => url.includes('/assets/'))).toBe(true);
  await playground.getByRole('textbox').fill('while (true) {}');
  await playground.getByRole('button', { name: 'Run code' }).click();
  await expect(playground.locator('.lumen-playground-error')).toContainText(/timed out|interrupted/i);
  await playground.getByRole('textbox').fill('return 21 * 2');
  await playground.getByRole('button', { name: 'Run code' }).click();
  await expect(playground.locator('.lumen-playground-result')).toHaveText('42');
});

test('Mermaid source activates the real diagram engine in the production client', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/docs/lumen/authoring');
  const diagram = page.locator('[data-component="MermaidDiagram"]').first();
  await diagram.scrollIntoViewIfNeeded();
  await expect(diagram.locator('.lumen-diagram-content > svg')).toBeVisible();
  await expect(diagram.locator('svg .node')).toHaveCount(5);
  // Mermaid wraps a label into adjacent SVG tspans without text-node spaces.
  await expect(diagram.locator('svg .node').filter({ hasText: /Document\s*source/ })).toHaveCount(1);
  await expect(diagram.locator('svg .node').filter({ hasText: /Markdown\s*mirror/ })).toHaveCount(1);
  await expect(diagram.getByRole('alert')).toHaveCount(0);
  await diagram.getByText('Diagram source', { exact: true }).click();
  await expect(diagram.locator('pre')).toContainText('flowchart LR');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.screenshot({ path: testInfo.outputPath('diagram-320-dark.png') });
  const viewport = diagram.locator('.lumen-diagram-content');
  const scroll = await viewport.evaluate(element => { element.scrollLeft = element.scrollWidth; return element.scrollLeft; });
  expect(scroll).toBeGreaterThan(0);
  await page.screenshot({ path: testInfo.outputPath('diagram-320-dark-scrolled.png') });
  await diagram.getByRole('button', { name: 'Fit diagram' }).press('Enter');
  await expect.poll(() => viewport.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await diagram.getByRole('button', { name: 'Readable size' }).press('Space');
  await expect.poll(() => viewport.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
});

test('generated type annotations and math remain readable in the document', async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem('omnitron-theme', 'dark'));
  await page.setViewportSize({ width: 320, height: 900 });
  const response = await page.goto('/docs/lumen/authoring');
  const html = await response.text();
  expect(html).toContain('number[]');
  expect(html).toContain('katex-mathml');
  const annotation = page.locator('.lumen-twoslash-popup');
  await expect(annotation).toContainText('number[]');
  await expect(annotation).toBeVisible();
  const formula = page.locator('.katex-display .katex-html');
  await formula.scrollIntoViewIfNeeded();
  await expect(formula).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => [...document.fonts].some(font => font.family.includes('KaTeX') && font.status === 'loaded'))).toBe(true);
  // Lumen can share token rules in an external SSR stylesheet.
  const token = page.locator('.shiki span:not(.line)').filter({ hasText: /\S/ }).first();
  const darkColor = await token.evaluate(element => getComputedStyle(element).color);
  await page.screenshot({ path: testInfo.outputPath('authoring-320-dark.png') });
  await chooseTheme(page, 'Light');
  await expect.poll(() => token.evaluate(element => getComputedStyle(element).color)).not.toBe(darkColor);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.screenshot({ path: testInfo.outputPath('authoring-320-light.png') });
});


test('header identity unfolds on hover and keyboard focus and respects reduced motion', async ({ page }, testInfo) => {
  await page.goto('/docs/intro');
  const brand = page.getByRole('link', { name: 'Omnitron home' });
  const facet = brand.locator('[data-facet]').first();
  const transform = () => facet.evaluate(element => getComputedStyle(element).transform);
  await expect.poll(transform).toBe('none');
  await brand.hover();
  await expect.poll(transform).not.toBe('none');
  await facet.evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished)));
  await page.screenshot({ path: testInfo.outputPath('header-hover.png') });
  await page.mouse.move(700, 300);
  await expect.poll(transform).toBe('none');
  await page.getByRole('link', { name: 'Skip to content' }).focus();
  await page.keyboard.press('Tab');
  await expect(brand).toBeFocused();
  expect(await brand.evaluate(element => element.matches(':focus-visible'))).toBe(true);
  await expect.poll(transform).not.toBe('none');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(transform).toBe('none');
  await brand.hover();
  await expect.poll(transform).toBe('none');
});

for (const width of [320, 1440]) {
  test(`pagination keeps document direction at ${width}px with either neighbor absent`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    for (const [route, previous, next] of [['/docs/intro', false, true], ['/docs/lumen/authoring', true, true], ['/docs/lumen/this-site', true, false]]) {
      await page.goto(route);
      const pagination = page.getByRole('navigation', { name: 'Docs pagination' });
      await pagination.scrollIntoViewIfNeeded();
      const bounds = await pagination.boundingBox();
      const prev = pagination.locator('.lumen-pagination-prev');
      const forward = pagination.locator('.lumen-pagination-next');
      await expect(prev).toHaveCount(previous ? 1 : 0);
      await expect(forward).toHaveCount(next ? 1 : 0);
      if (previous) {
        expect((await prev.boundingBox()).x).toBeCloseTo(bounds.x, 0);
        const arrow = await prev.locator('.lumen-pagination-arrow').boundingBox();
        const label = await prev.locator('.lumen-pagination-label').boundingBox();
        expect(arrow.x + arrow.width).toBeLessThan(label.x);
      }
      if (next) {
        expect((await forward.boundingBox()).x).toBeGreaterThan(bounds.x + bounds.width / 2);
        const arrow = await forward.locator('.lumen-pagination-arrow').boundingBox();
        const label = await forward.locator('.lumen-pagination-label').boundingBox();
        expect(label.x + label.width).toBeLessThan(arrow.x);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      if (route === '/docs/intro') await page.screenshot({ path: testInfo.outputPath(`pagination-${width}.png`) });
    }
  });
}

test('reading order identifies the destination category at a boundary', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/docs/utilities/kb');
  const pager = page.getByRole('navigation', { name: 'Docs pagination' });
  await expect(pager.getByRole('link', { name: 'Previous msgpack', exact: true })).toHaveAttribute('href', '/docs/utilities/msgpack');
  const next = pager.getByRole('link', { name: 'Next · Testing Overview', exact: true });
  await expect(next).toHaveAttribute('href', '/docs/testing');
  await next.click();
  await expect(page).toHaveURL(/\/docs\/testing$/);
  const previous = pager.getByRole('link', { name: 'Previous · Utilities kb', exact: true });
  await expect(previous).toHaveAttribute('href', '/docs/utilities/kb');
  await expect(pager.getByRole('link', { name: 'Next @omnitron-dev/testing', exact: true })).toHaveAttribute('href', '/docs/testing/testing-package');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await previous.click();
  await expect(page).toHaveURL(/\/docs\/utilities\/kb$/);
});

test('category landing pages sit between their previous document and first child', async ({ page }) => {
  for (const [route, previous, firstChild] of [
    ['/docs/tutorial', '/docs/getting-started/project-structure', '/docs/tutorial/scaffold'],
    ['/docs/titan/netron', '/docs/titan/errors/classification', '/docs/titan/netron/services'],
    ['/docs/frontend/prism', '/docs/frontend/overview', '/docs/frontend/prism/components'],
  ]) {
    await page.goto(route);
    const pagination = page.getByRole('navigation', { name: 'Docs pagination' });
    await expect(pagination.locator('.lumen-pagination-prev')).toHaveAttribute('href', previous);
    await expect(pagination.locator('.lumen-pagination-next')).toHaveAttribute('href', firstChild);
    await pagination.locator('.lumen-pagination-next').click();
    await expect(page).toHaveURL(new RegExp(firstChild + '$'));
    await expect(page.locator('.lumen-pagination-prev')).toHaveAttribute('href', route);
  }
});

test('the next fragment opens the document pager after the last content section', async ({ page }) => {
  for (const [route, destination] of [
    ['getting-started/installation', 'getting-started/quickstart'], ['tutorial/scaffold', 'tutorial/service'],
    ['tutorial/service', 'tutorial/auth'], ['tutorial/auth', 'tutorial/frontend'],
    ['tutorial/frontend', 'tutorial/tests'], ['tutorial/tests', 'tutorial/deploy'],
  ]) {
    await page.goto('/docs/' + route + '#next');
    const target = page.locator(':target');
    await expect(target.getByRole('navigation', { name: 'Docs pagination' }).locator('.lumen-pagination-next'))
      .toHaveAttribute('href', '/docs/' + destination);
    await expect(page.locator('article').getByRole('heading', { name: 'Next', exact: true })).toHaveCount(0);
    await expect(page.locator('.lumen-doc-toc a[href="#next"]')).toHaveCount(0);
  }
});

test('Netron HTTP failure and deadline guidance is part of the document outline', async ({ page }) => {
  await page.goto('/docs/titan/netron/transports#http-failures-and-deadlines');
  const heading = page.getByRole('heading', { name: 'HTTP failures and deadlines' });
  await expect(heading).toHaveAttribute('id', 'http-failures-and-deadlines');
  await expect(page.locator('.lumen-doc-toc a[href="#http-failures-and-deadlines"]')).toHaveCount(1);
  await expect(page.locator('article pre').filter({ hasText: 'HTTP failures and deadlines' })).toHaveCount(0);
});

test('system theme follows OS changes while explicit choices persist', async ({ page }, testInfo) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/docs/intro');
  const shell = page.locator('html');
  const button = page.getByRole('button', { name: /^Color theme:/ });
  await expect(button).toHaveAccessibleName('Color theme: System');
  await expect(shell).toHaveAttribute('data-prism-color-scheme', 'dark');
  await expect(button.locator('svg')).toHaveAttribute('data-theme-icon', 'system');
  await chooseTheme(page, 'System');
  await expect(button).toBeFocused();
  await chooseTheme(page, 'Light');
  await expect(shell).toHaveAttribute('data-prism-color-scheme', 'light');
  await expect(button.locator('svg')).toHaveAttribute('data-theme-icon', 'light');
  await page.reload();
  await expect(button).toHaveAccessibleName('Color theme: Light');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(shell).toHaveAttribute('data-prism-color-scheme', 'light');
  await chooseTheme(page, 'System');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('omnitron-theme'))).toBe('system');
  await expect(shell).toHaveAttribute('data-prism-color-scheme', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(shell).toHaveAttribute('data-prism-color-scheme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(shell).toHaveAttribute('data-prism-color-scheme', 'dark');
  await page.reload();
  await expect(button).toHaveAccessibleName('Color theme: System');
  await chooseTheme(page, 'Dark');
  await expect(button.locator('svg')).toHaveAttribute('data-theme-icon', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(shell).toHaveAttribute('data-prism-color-scheme', 'dark');
  await button.click();
  await page.screenshot({ path: testInfo.outputPath('theme-options.png') });
  await expect(page.getByRole('menuitem', { name: 'Dark · current' })).toBeVisible();
});

test('theme menu supports keyboard selection, escape and mobile focus return', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/docs/intro');
  const button = page.getByRole('button', { name: /^Color theme:/ });
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menu')).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Light' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitem', { name: 'Dark' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(button).toBeFocused();
  await expect(button).toHaveAccessibleName('Color theme: Dark');
  await page.keyboard.press('Space');
  await expect(page.getByRole('menu')).toBeVisible();
  const menu = await page.getByRole('menu').boundingBox();
  expect(menu.x).toBeGreaterThanOrEqual(0);
  expect(menu.x + menu.width).toBeLessThanOrEqual(320);
  await page.screenshot({ path: testInfo.outputPath('theme-menu-320.png') });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(button).toBeFocused();
  expect(await button.evaluate(element => getComputedStyle(element).outlineStyle)).not.toBe('none');
});

test('home keeps the original links and article while the recorded request becomes interactive', async ({ page }) => {
  const gate = Promise.withResolvers();
  await page.route(/\/assets\/client\.[\w-]+\.js$/, async route => { await gate.promise; await route.continue(); });
  await page.goto('/', { waitUntil: 'commit' });
  const card = page.locator('.start-paths > a').first();
  const button = page.locator('.trace-controls button').last();
  try {
    await expect(card).toBeVisible();
    await expect(button).toBeDisabled();
    await card.focus();
    await page.evaluate(() => {
      window.homeNodes = ['main', '.contract-grid', '.start-paths > a'].map(selector => document.querySelector(selector));
    });
  } finally { gate.resolve(); }
  await expect(button).toBeEnabled();
  await expect(card).toBeFocused();
  await button.click();
  await expect(page.locator('.request-trace')).toHaveAttribute('data-result', 'missing');
  expect(await page.evaluate(() => window.homeNodes.every(node => node?.isConnected))).toBe(true);
});

test('home topology explains platform boundaries without a second brand mark', async ({ page }) => {
  await page.goto('/');
  const topology = page.getByRole('complementary', { name: 'How the pieces connect' });
  await expect(topology.getByRole('link')).toHaveCount(5);
  await expect(topology.locator('[data-omnitron-mark]')).toHaveCount(0);
  await expect(topology.getByText('Typed RPC', { exact: true })).toBeVisible();
  await expect(topology.getByText('POST /netron/invoke', { exact: true })).toBeVisible();
  await expect(topology.getByText('Publishes your knowledge')).toBeVisible();
  await expect(topology.getByText('Operates your infrastructure')).toBeVisible();
});


for (const [saved, system, expected, background, text] of [
  ['light', 'dark', 'light', 'rgb(243, 246, 247)', 'rgb(22, 32, 38)'],
  ['dark', 'light', 'dark', 'rgb(11, 15, 18)', 'rgb(230, 237, 240)'],
  ['system', 'light', 'light', 'rgb(243, 246, 247)', 'rgb(22, 32, 38)'],
]) {
  test(`theme prepaint applies ${saved} before client modules load`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: system });
    await page.addInitScript(mode => {
      localStorage.setItem('omnitron-theme', mode);
      new PerformanceObserver(list => {
        if (list.getEntries().some(entry => entry.name === 'first-contentful-paint')) {
          window.__firstThemePaint = {
            mode: document.documentElement.dataset.prismColorScheme,
            background: getComputedStyle(document.querySelector('.omnitron-site')).backgroundColor,
            shell: getComputedStyle(document.querySelector('body > .lumen-shell')).backgroundColor,
            body: getComputedStyle(document.body).backgroundColor,
            text: getComputedStyle(document.querySelector('.brand .MuiTypography-root')).color,
          };
        }
      }).observe({ type: 'paint', buffered: true });
    }, saved);
    const css = Promise.withResolvers();
    const request = page.waitForRequest(req => req.resourceType() === 'stylesheet');
    await page.route('**/*', async route => {
      const kind = route.request().resourceType();
      if (kind === 'script') return route.abort();
      if (kind === 'stylesheet') await css.promise;
      return route.continue();
    });
    try {
      await Promise.all([page.goto('/docs/intro', { waitUntil: 'commit' }), request]);
      await expect(page.locator('html')).toHaveAttribute('data-prism-color-scheme', expected);
    } finally {
      css.resolve();
    }
    await expect.poll(() => page.evaluate(() => window.__firstThemePaint)).toEqual({ mode: expected, background, shell: background, body: background, text });
    await expect(page.locator('head link[rel="expect"][blocking="render"][href="#content-start"]')).toHaveCount(1);
    await expect(page.locator('#main-content > #content-start:first-child')).toHaveCount(1);
    await expect(page.locator('h1')).toBeVisible();
  });
}

test('documentation remains readable without JavaScript using the system palette', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, colorScheme: 'light', viewport: { width: 320, height: 900 } });
  try {
    const page = await context.newPage();
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await expectHomeRelease(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    const notes = page.getByRole('link', { name: 'What’s new', exact: true });
    await expect(notes).toHaveAttribute('href', '/docs/community/changelog');
    await notes.click();
    await expect(page.locator('main')).toContainText('Omnitron ' + sdk);
    await page.goto('/docs/intro');
    await expect(page.locator('.omnitron-site')).toHaveCSS('background-color', 'rgb(243, 246, 247)');
    await expect(page.locator('.brand .MuiTypography-root')).toHaveCSS('color', 'rgb(22, 32, 38)');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Choose color theme' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Search/ })).toHaveCount(0);
    const fallback = page.locator('.static-section');
    await fallback.locator('summary').press('Enter');
    await expect(fallback.getByRole('navigation', { name: 'Mobile documentation sections' })).toBeVisible();
    await fallback.locator('summary').press('Enter');
    await page.locator('.static-navigation summary').press('Enter');
    await page.locator('.static-navigation').getByRole('link', { name: 'Operations', exact: true }).click();
    await expect(page).toHaveURL(/\/docs\/omnitron\/overview$/);
    await expect(page.locator('h1')).toBeVisible();
    const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(crumbs.locator('[aria-current="page"]')).toHaveCSS('color', 'rgb(230, 237, 240)');
    await expect(crumbs.getByText('Documentation', { exact: true })).toHaveCSS('color', 'rgb(165, 181, 189)');
  } finally { await context.close(); }
});


for (const path of ['/', '/docs/intro', '/docs/titan/overview']) {
  test(`the current header destination keeps focus, URL and reading position on ${path}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto(path + '?ref=guide#main-content');
    const active = page.locator('.site-header a[aria-current="page"]');
    await expect(active).toHaveAttribute('href', path);
    await page.evaluate(async () => {
      await document.fonts.ready;
      window.scrollTo({ top: 450, behavior: 'instant' });
    });
    const snapshot = () => page.evaluate(() => ({
      href: location.href, started: performance.timeOrigin, scroll: scrollY, entries: history.length,
    }));
    const before = await snapshot();
    expect(before.scroll).toBeGreaterThan(0);
    const loads = [];
    page.on('request', request => {
      if (request.isNavigationRequest() && request.frame() === page.mainFrame()) loads.push(request.url());
    });
    await active.focus();
    await expect(active).toBeFocused();
    expect(await snapshot()).toEqual(before);
    await page.keyboard.press('Enter');
    await active.click();
    expect(loads).toEqual([]);
    expect(await snapshot()).toEqual(before);
  });
}

test('deep pages identify the active section and link only to real ancestor pages', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/docs/titan/di/scopes');
  const siteNav = page.getByRole('navigation', { name: 'Main navigation' });
  const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(siteNav.locator('[aria-current]')).toHaveCount(1);
  await expect(siteNav.getByRole('link', { name: 'Titan', exact: true })).toHaveAttribute('aria-current', 'location');
  expect(await crumbs.getByRole('link').evaluateAll(links => links.map(link => link.getAttribute('href'))))
    .toEqual(['/docs/intro', '/docs/titan/overview', '/docs/titan/di']);
  const current = crumbs.locator('[aria-current="page"]');
  await expect(current).toHaveText('Scopes');
  for (const [mode, foreground, ancestor] of [
    ['Dark', 'rgb(230, 237, 240)', 'rgb(165, 181, 189)'],
    ['Light', 'rgb(22, 32, 38)', 'rgb(83, 100, 109)'],
  ]) {
    await chooseTheme(page, mode);
    await expect(current).toHaveCSS('color', foreground);
    await expect(crumbs.getByText('Dependency Injection', { exact: true })).toHaveCSS('color', ancestor);
  }
  await crumbs.getByRole('link', { name: 'Titan', exact: true }).click();
  await expect(siteNav.getByRole('link', { name: 'Titan', exact: true })).toHaveAttribute('aria-current', 'page');
  await page.goto('/search');
  await expect(crumbs.getByRole('link')).toHaveCount(1);
  await expect(crumbs.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
  await expect(crumbs.locator('[aria-current="page"]')).toHaveText('Search the documentation');
  const footer = await page.locator('.site-colophon').boundingBox();
  expect(Math.abs(footer.y + footer.height - await page.evaluate(() => document.documentElement.scrollHeight))).toBeLessThan(2);
});

test('mobile section, outline and export navigate the same published document', async ({ page, request }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/docs/omnitron/flows');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const drawer = page.getByRole('dialog', { name: 'Navigation' });
  await expect(drawer.getByRole('link', { name: 'Operations' })).toHaveAttribute('aria-current', 'location');
  await drawer.getByRole('button', { name: 'Close drawer' }).click();
  const outline = page.locator('details.page-outline');
  await outline.locator('summary').press('Enter');
  const mirror = outline.getByRole('link', { name: /Read as Markdown/ });
  await expect(mirror).toHaveAttribute('href', '/docs/omnitron/flows.md');
  const response = await request.get(await mirror.getAttribute('href'));
  expect(response.ok()).toBe(true);
  expect(await response.text()).toContain('# Event flows');
  await outline.locator('a[href="#disk-space"]').click();
  await expect(page).toHaveURL(/#disk-space$/);
  await expect(page.locator('#disk-space')).toBeInViewport();
});

test('the current section follows native anchors and the final short section below the fixed header', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/docs/getting-started/project-structure#single-app-layout');
  const toc = page.locator('.lumen-doc-toc').getByRole('navigation', { name: 'Table of contents' });
  await expect(toc.locator('[aria-current=location]')).toHaveAttribute('href', '#single-app-layout');
  const link = toc.getByRole('link', { name: 'Sharing service types', exact: true });
  const typography = () => toc.locator('li > a').evaluateAll(links => links.map(anchor => {
    const text = document.createRange();
    text.selectNodeContents(anchor);
    const { width, height } = text.getBoundingClientRect();
    const { fontFamily, fontWeight } = getComputedStyle(anchor);
    return [fontFamily, fontWeight, width, height];
  }));
  await page.evaluate(() => document.fonts.ready);
  const initial = await typography();
  await link.focus(); await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#sharing-service-types$/);
  await expect(link).toHaveAttribute('aria-current', 'location');
  expect(await typography()).toEqual(initial);
  expect((await page.locator('#sharing-service-types').boundingBox()).y).toBeGreaterThanOrEqual((await page.locator('.site-header').boundingBox()).height);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(toc.locator('[aria-current=location]')).toHaveAttribute('href', '#conventions');
});

test('related guidance closes the overview outline and preserves its published fragment', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/docs/frontend/prism#further-guides');
  const toc = page.locator('.lumen-doc-toc').getByRole('navigation', { name: 'Table of contents' });
  await expect(toc.getByRole('link').last()).toHaveAttribute('href', '#see-also');
  await expect(page.locator('#further-guides')).toBeVisible();
  await expect(toc.getByRole('link', { name: 'Further guides', exact: true })).toHaveAttribute('href', '#further-guides');
  await expect(page.locator('article.lumen-doc').getByRole('link', { name: 'State and persistence', exact: true }).last()).toHaveAttribute('href', '/docs/frontend/prism/state');
});

for (const width of [320, 1440]) {
  test('native file trees preserve long inventories and annotations at ' + width + 'px', async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    for (const route of ['/docs/getting-started/project-structure', '/docs/foundations/monorepo']) {
      await page.goto(route);
      const tree = page.locator('.lumen-file-tree').first();
      await tree.scrollIntoViewIfNeeded();
      await expect(tree).toBeVisible();
      expect(await tree.locator('li').count()).toBeGreaterThan(8);
      expect(await tree.locator('.lumen-file-tree-description').count()).toBeGreaterThan(1);
      const marker = await tree.locator('svg').first().boundingBox();
      expect(marker.width).toBe(16); expect(marker.height).toBe(16);
      const directory = tree.locator('details').first();
      const summary = directory.locator(':scope > summary');
      await summary.focus(); await page.keyboard.press('Enter');
      await expect(directory).not.toHaveAttribute('open');
      await page.keyboard.press('Space'); await expect(directory).toHaveAttribute('open', '');
      for (const mode of ['Dark', 'Light']) {
        await chooseTheme(page, mode);
        await tree.scrollIntoViewIfNeeded();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        expect(await tree.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
        await page.evaluate(() => window.scrollTo(0, 0));
        await expect(page.getByRole('menu')).toHaveCount(0);
        await expect.poll(async () => (await page.locator('.site-header').boundingBox()).y).toBe(0);
        await page.screenshot({ path: testInfo.outputPath(route.split('/').at(-1) + '-' + width + '-' + mode + '.png'), fullPage: true });
      }
    }
  });
}

test('shared sidebar preserves current links and keyboard-operated category state', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  for (const route of ['/docs/getting-started/project-structure', '/docs/titan/netron/services']) {
    await page.goto(route);
    const sidebar = page.getByRole('navigation', { name: 'Documentation sections', exact: true });
    const active = sidebar.locator('a[aria-current=page]');
    await expect(active).toHaveCount(1);
    await expect(active).toBeInViewport({ ratio: 1 });
    await expect(sidebar).toHaveAttribute('data-prism-doc-sidebar', '');
    await expect(active).toHaveAttribute('href', route);
    await active.focus(); await expect(active).toBeFocused();
    const category = sidebar.locator('details').first();
    await expect(category).toHaveJSProperty('open', true);
    await category.locator(':scope > summary').press('Enter');
    await expect(category).toHaveJSProperty('open', false);
    await page.keyboard.press('Space');
    await expect(category).toHaveJSProperty('open', true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
  }
  await page.screenshot({ path: testInfo.outputPath('shared-sidebar-1440.png') });
});

test('late client startup keeps the rendered section tree, focus and reading frame', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 750 });
  let allowStartup;
  const gate = new Promise(resolve => { allowStartup = resolve; });
  await page.route('**/assets/client.*.js', async route => { await gate; await route.continue(); });
  const rail = page.locator('.lumen-doc-sidebar');
  const current = rail.locator('a[aria-current="page"]');
  const group = rail.locator('details').first();
  const measure = () => page.evaluate(() => {
    const box = selector => {
      const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect();
      return [x, y, width, height];
    };
    return [scrollY, document.querySelector('.lumen-doc-sidebar').scrollTop,
      ...box('.site-header'), ...box('#main-content h1'), ...box('#section-index summary')];
  });
  let before, first;
  try {
    await page.goto('/docs/intro', { waitUntil: 'commit' });
    await expect(current).toHaveAttribute('data-lumen-href', '/docs/intro');
    await expect(page.locator('link[rel="stylesheet"]')).toHaveCount(1);
    await page.evaluate(() => document.fonts.ready);
    first = await current.elementHandle();
    await group.locator(':scope > summary').press('Enter');
    await expect(group).toHaveJSProperty('open', false);
    before = await measure();
  } finally {
    allowStartup();
  }
  await expect(current).toHaveAttribute('href', '/docs/intro');
  await expect(page.getByRole('button', { name: /^Color theme:/ })).toBeEnabled();
  expect(await current.evaluate((node, original) => node === original, first)).toBe(true);
  await expect(group).toHaveJSProperty('open', false);
  await expect(group.locator(':scope > summary')).toBeFocused();
  expect(await measure()).toEqual(before);
});

test('desktop documentation links retain the reader’s sidebar position across reload and history', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const rail = page.locator('.lumen-doc-sidebar');
  const current = rail.locator('a[aria-current="page"]');
  const position = () => rail.evaluate(owner => owner.scrollTop);
  const assertPage = async (route, offset) => {
    await expect(current).toHaveAttribute('href', route);
    await expect(current).toBeInViewport({ ratio: 1 });
    if (offset !== undefined) await expect.poll(position).toBeCloseTo(offset, 0);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  };
  const kb = '/docs/utilities/kb', msgpack = '/docs/utilities/msgpack';
  await page.goto(kb);
  await assertPage(kb);
  await rail.evaluate(owner => {
    const active = owner.querySelector('a[aria-current="page"]');
    owner.scrollTop += active.getBoundingClientRect().top - owner.getBoundingClientRect().top - 160;
  });
  const first = await position();
  const neighbor = rail.locator(`a[href="${msgpack}"]`);
  await expect(neighbor).toBeInViewport({ ratio: 1 });
  await neighbor.click();
  await assertPage(msgpack, first);
  await rail.evaluate(owner => { owner.scrollTop += 32; });
  const second = await position();
  await page.reload();
  await assertPage(msgpack, second);
  await page.goBack();
  await assertPage(kb, first);
  await page.screenshot({ path: testInfo.outputPath('kb-after-back.png') });
  await testInfo.attach('sidebar-positions', { contentType: 'application/json', body: JSON.stringify({ kb: first, msgpack: second }) });
  await page.goForward();
  await assertPage(msgpack, second);
});

test('homepage contract uses shared dual-theme syntax highlighting without page overflow', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 1000 });
  await page.goto('/');
  await expect(page.locator('.home-hero .eyebrow')).toHaveCount(0);
  await expect(page.locator('.contract-grid pre > code.shiki')).toHaveCount(2);
  const palettes = [];
  for (const mode of ['Dark', 'Light']) {
    await chooseTheme(page, mode);
    await page.locator('#contract-title').scrollIntoViewIfNeeded();
    const colors = await page.locator('.contract-grid .shiki span[style]').evaluateAll(elements => [...new Set(elements.filter(element => element.textContent.trim()).map(element => getComputedStyle(element).color))]);
    expect(colors.length).toBeGreaterThan(3); palettes.push(colors);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const grid = await page.locator('.contract-grid').boundingBox();
    for (const block of await page.locator('.contract-grid pre').all()) {
      expect(await block.evaluate(element => getComputedStyle(element).overflowX)).toBe('auto');
      expect((await block.boundingBox()).width).toBeLessThanOrEqual(grid.width);
    }
    await page.screenshot({ path: testInfo.outputPath('contract-320-' + mode + '.png') });
  }
  expect(palettes[0]).not.toEqual(palettes[1]);
});


// Test the composed surfaces, not just the individual highlighted fragments.
for (const width of [320, 768, 1440, 1920]) {
  for (const mode of ['light', 'dark']) {
    test(`homepage composition at ${width}px in ${mode}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 1100 });
      await page.addInitScript(value => localStorage.setItem('omnitron-theme', value), mode);
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('data-prism-color-scheme', mode);
      await page.evaluate(() => document.fonts.ready);
      const wordmark = page.locator('.brand .MuiTypography-root');
      await expect(wordmark).toBeVisible();
      expect(await wordmark.evaluate(element => {
        const end = element.getBoundingClientRect().right;
        const link = element.closest('.brand').getBoundingClientRect();
        const actions = document.querySelector('.header-actions').getBoundingClientRect();
        return end <= link.right + 0.5 && end < actions.left;
      })).toBe(true);
      const box = locator => locator.evaluate(element => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        const borders = ['Top', 'Right', 'Bottom', 'Left'].map(side => parseFloat(style[`border${side}Width`]));
        return {
          top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right,
          contentLeft: rect.left + borders[3] + parseFloat(style.paddingLeft),
          contentRight: rect.right - borders[1] - parseFloat(style.paddingRight),
          borders,
          radii: ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map(corner => parseFloat(style[`border${corner}Radius`])),
        };
      });
      const near = (actual, expected, message) => expect.soft(Math.abs(actual - expected), message).toBeLessThanOrEqual(1);
      const hero = await box(page.locator('.home-hero'));
      for (const selector of ['.site-header', '.home-section', '.lumen-footer', '.site-colophon']) {
        for (const element of await page.locator(selector).all()) {
          const bounds = await box(element);
          near(bounds.contentLeft, hero.contentLeft, `${selector}: shared left alignment`);
          near(bounds.contentRight, hero.contentRight, `${selector}: shared right alignment`);
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

      const grid = page.locator('.contract-grid');
      const gridBox = await box(grid);
      expect(gridBox.borders).toEqual([1, 1, 1, 1]);
      const blocks = await page.locator('.contract-grid pre').all();
      expect(blocks).toHaveLength(2);
      const bodies = [];
      for (const block of blocks) {
        const bounds = await box(block);
        bodies.push(bounds);
        expect.soft(bounds.borders, 'the shared frame owns the code border').toEqual([0, 0, 0, 0]);
        expect.soft(bounds.radii, 'no nested rounded frames').toEqual([0, 0, 0, 0]);
        await expect(block).toHaveCSS('overflow-x', 'auto');
        const panel = await box(block.locator('xpath=../..'));
        near(bounds.bottom, panel.bottom, 'code surface fills its panel');
      }
      if (width > 600) {
        near(bodies[0].top, bodies[1].top, 'code starts on the same baseline');
        near(bodies[0].bottom, bodies[1].bottom, 'code surfaces end together');
      } else {
        expect(bodies[1].top).toBeGreaterThan(bodies[0].bottom);
      }
      for (const group of await page.locator('.start-paths').all()) {
        expect((await box(group)).borders).toEqual([1, 1, 1, 1]);
        const cards = await group.locator(':scope > a').all();
        const arrows = [];
        for (const [index, card] of cards.entries()) {
          const bounds = await box(card);
          expect.soft(bounds.radii, 'only the group has rounded corners').toEqual([0, 0, 0, 0]);
          expect.soft(bounds.borders, 'exactly one separator between cards').toEqual(
            index === 0 ? [0, 0, 0, 0] : width > 600 ? [0, 0, 0, 1] : [1, 0, 0, 0]);
          arrows.push(await box(card.locator('.start-path-arrow')));
        }
        if (width > 600) for (const arrow of arrows) near(arrow.bottom, arrows[0].bottom, 'card actions share a baseline');
      }
      for (const section of ['contract', 'ownership']) {
        await page.locator(`section[aria-labelledby="${section}-title"]`).screenshot({ path: testInfo.outputPath(`${section}-${width}-${mode}.png`) });
      }
    });
  }
}

test('the platform topology renders quoted labels in both themes without literal entities', async ({ page }, testInfo) => {
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto('/docs/omnitron/overview');
  const diagram = page.locator('[data-component="MermaidDiagram"]').first();
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const mode of ['Dark', 'Light']) {
      await chooseTheme(page, mode); await diagram.scrollIntoViewIfNeeded();
      const svg = diagram.locator('.lumen-diagram-content > svg'); await expect(svg).toBeVisible();
      await expect(svg).toContainText('Infrastructure (Docker / bare-metal)');
      await expect(svg).toContainText('Omnitron instance (one per node)');
      await expect(diagram.getByRole('alert')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({ path: testInfo.outputPath('overview-diagram-' + width + '-' + mode + '.png') });
    }
  }
  expect(errors).toEqual([]);
});

for (const width of [320, 1440]) {
  test(`shared home actions remain links with visible keyboard focus at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    const primary = page.getByRole('link', { name: 'Build your first service', exact: true });
    const secondary = page.getByRole('link', { name: 'Privacy by architecture', exact: true });
    await expect(primary).toHaveClass(/MuiButton-contained/);
    await expect(secondary).toHaveClass(/MuiButton-text/);
    await expect(primary).toHaveAttribute('href', '/docs/getting-started/quickstart');
    await expect(secondary).toHaveAttribute('href', '/docs/foundations/privacy');
    await expect(page.locator('.layer-list > a')).toHaveCount(5);
    for (const tile of await page.locator('.layer-list > a, .start-paths > a, .home-tasks > a').all()) {
      await expect(tile).toHaveClass(/MuiCardActionArea-root/);
    }
    for (const mode of ['Dark', 'Light']) {
      await chooseTheme(page, mode);
      await primary.focus();
      await page.keyboard.press('Tab');
      await expect(secondary).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(primary).toBeFocused();
      await expect(primary).toHaveCSS('outline-style', 'solid');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({ path: testInfo.outputPath(`shared-home-${width}-${mode}.png`) });
    }
    await primary.press('Enter');
    await expect(page).toHaveURL(/\/docs\/getting-started\/quickstart$/);
    await expect(page.locator('h1')).toBeVisible();
  });
}

test('mobile navigation uses the shared drawer with keyboard focus restoration', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Open navigation', exact: true });
  await trigger.focus(); await trigger.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Navigation', exact: true });
  await expect(dialog).toBeVisible();
  const close = dialog.getByRole('button', { name: 'Close drawer', exact: true });
  await close.focus(); await page.keyboard.press('Tab');
  await expect(dialog.getByRole('link', { name: 'Learn', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.press('Space');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('link', { name: 'Titan', exact: true }).press('Enter');
  await expect(page).toHaveURL(/\/docs\/titan\/overview$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
