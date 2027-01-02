import { expect, test } from '@playwright/test';

test.describe('site-wide WCAG 2.2 AA, SEO and Prism/Lumen 0.4.51 quality standards', () => {
  test('key routes expose one <main>, one <h1>, zero aria-label on generic elements, named progressbars, and no draft status', async ({ page }) => {
    const routes = [
      '/',
      '/docs/intro',
      '/docs/getting-started/quickstart',
      '/docs/omnitron/architecture',
      '/docs/omnitron/cluster',
      '/docs/frontend/prism/components',
      '/docs/frontend/prism/layouts',
    ];
    for (const route of routes) {
      await page.goto(route);
      const audit = await page.evaluate(() => {
        const mains = Array.from(document.querySelectorAll('main'));
        const nestedMain = mains.some((el) => el.parentElement?.closest('main'));
        const h1s = Array.from(document.querySelectorAll('h1'));
        const badAria = [];
        for (const el of document.querySelectorAll('[aria-label]')) {
          const tag = el.tagName.toLowerCase();
          const role = el.getAttribute('role');
          if ((tag === 'span' || tag === 'div' || tag === 'pre') && !role) {
            badAria.push(`${tag}.${el.className || ''}[aria-label="${el.getAttribute('aria-label')}"]`);
          }
        }
        const unnamedProgress = [];
        for (const el of document.querySelectorAll('[role="progressbar"]')) {
          const hasName = Boolean(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title'));
          if (!hasName) unnamedProgress.push(el.outerHTML.slice(0, 120));
        }
        const draftArticles = document.querySelectorAll('article[data-status="draft"]').length;
        return { mainCount: mains.length, nestedMain, h1Count: h1s.length, badAria, unnamedProgress, draftArticles, title: document.title };
      });
      expect(audit.mainCount, `${route}: expected exactly one <main>`).toBe(1);
      expect(audit.nestedMain, `${route}: nested <main>`).toBe(false);
      expect(audit.h1Count, `${route}: expected exactly one <h1>`).toBe(1);
      expect(audit.badAria, `${route}: prohibited aria-label on generic elements`).toEqual([]);
      expect(audit.unnamedProgress, `${route}: unnamed progressbar`).toEqual([]);
      expect(audit.draftArticles, `${route}: unexpected data-status="draft"`).toBe(0);
      expect(audit.title, `${route}: title must include Omnitron brand`).toContain('Omnitron');
    }

    // Verify zero heading-level skips on docs/omnitron/cluster (e.g. h2 -> h4)
    await page.goto('/docs/omnitron/cluster');
    const skips = await page.evaluate(() => {
      const levels = Array.from(document.querySelectorAll('article.lumen-doc :is(h1,h2,h3,h4,h5,h6)')).map(
        (h) => Number(h.tagName.slice(1)),
      );
      const found = [];
      for (let i = 1; i < levels.length; i++) {
        if (levels[i] > levels[i - 1] + 1) found.push(`h${levels[i - 1]}->h${levels[i]}`);
      }
      return found;
    });
    expect(skips, '/docs/omnitron/cluster: heading level skips').toEqual([]);
  });

  test('Shiki light-mode code tokens satisfy WCAG AA (>= 4.5:1) contrast on docs pages', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('omnitron-theme', 'light'));
    await page.goto('/docs/getting-started/quickstart');
    await expect(page.locator('html')).toHaveAttribute('data-prism-color-scheme', 'light');
    const lowContrast = await page.evaluate(() => {
      function parseRgb(str) {
        const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        return m ? [+m[1], +m[2], +m[3]] : null;
      }
      function lum([r, g, b]) {
        const [lr, lg, lb] = [r, g, b].map((v) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
      }
      function ratio(c1, c2) {
        const l1 = lum(c1), l2 = lum(c2);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      }
      const bg = parseRgb(getComputedStyle(document.querySelector('.lumen-doc pre.lumen-code-block')).backgroundColor) || [255, 255, 255];
      const bad = [];
      for (const span of document.querySelectorAll('.lumen-doc pre.lumen-code-block span')) {
        if (!span.textContent?.trim()) continue;
        const fg = parseRgb(getComputedStyle(span).color);
        if (!fg) continue;
        const r = ratio(fg, bg);
        if (r < 4.5) bad.push({ text: span.textContent.slice(0, 20), color: getComputedStyle(span).color, ratio: Number(r.toFixed(2)) });
      }
      return bad;
    });
    expect(lowContrast, 'light-mode Shiki token contrast < 4.5:1').toEqual([]);
  });

  test('200% browser text-size preserves heading hierarchy and prevents overflow at 320px and 1280px', async ({ page }) => {
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ['/', '/docs/intro', '/vi/docs/omnitron/architecture']) {
        await page.goto(route);
        await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
        await page.evaluate(() => document.fonts.ready);
        const metrics = await page.evaluate(() => {
          const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
          const fs = (sel) => {
            const el = document.querySelector(sel);
            return el ? parseFloat(getComputedStyle(el).fontSize) : null;
          };
          return {
            overflow,
            h1: fs('main h1'),
            h2: fs('main h2'),
            p: fs('main p'),
            headerHeight: document.querySelector('.site-header')?.getBoundingClientRect().height ?? 0,
          };
        });
        expect(metrics.overflow, `${route} at ${width}px @ 200% text size overflowed`).toBeLessThanOrEqual(1);
        if (metrics.h1 && metrics.p) {
          expect(metrics.h1, `${route}: h1 should stay larger than body text at 200%`).toBeGreaterThan(metrics.p);
        }
        if (metrics.h2 && metrics.p) {
          expect(metrics.h2, `${route}: h2 should stay >= body text at 200%`).toBeGreaterThanOrEqual(metrics.p);
        }
        expect(metrics.headerHeight).toBeGreaterThan(0);
      }
    }
  });

  test('homepage Console preview matches dark and light themes live without white flash', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(() => localStorage.setItem('omnitron-theme', 'dark'));
    await page.goto('/');
    const darkLink = page.locator('.console-screen-themed .console-preview-dark');
    const lightLink = page.locator('.console-screen-themed .console-preview-light');
    await expect(darkLink).toBeVisible();
    await expect(lightLink).toBeHidden();

    await page.getByRole('button', { name: /^Color theme:/ }).click();
    await page.getByRole('menuitem', { name: /^Light/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-prism-color-scheme', 'light');
    await expect(lightLink).toBeVisible();
    await expect(darkLink).toBeHidden();
  });

  test('DurationPicker Permanent output, Table row headers, and localized islands work cleanly', async ({ page }) => {
    await page.goto('/docs/frontend/prism/components');
    const duration = page.locator('[data-example="duration"]');
    await duration.scrollIntoViewIfNeeded();
    await expect(duration.locator('output')).toHaveText('3600 seconds');
    await duration.getByRole('button', { name: 'Permanent' }).click();
    await expect(duration.locator('output')).toHaveText('Permanent');

    const table = page.locator('[data-example="table"]');
    await table.scrollIntoViewIfNeeded();
    await expect(table.locator('tbody th[scope="row"]').first()).toBeVisible();

    await page.goto('/ru/docs/frontend/prism/components');
    const ruAlert = page.locator('[data-example="alert"]');
    await ruAlert.scrollIntoViewIfNeeded();
    await expect(ruAlert.locator('figure[data-example] > details > summary')).toHaveText('Исходный код');

    await page.goto('/ru/docs/omnitron/flows');
    const disk = page.getByRole('region', { name: /диск/i }).first();
    await disk.scrollIntoViewIfNeeded();
    const slider = disk.getByRole('slider');
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await expect(disk).not.toContainText('Disk space is low');
  });

  test('SEO endpoints, split llms-full catalog, RSS feed, social cards, JSON-LD, /search?q= and noindex contracts work cleanly', async ({ page, request }) => {
    for (const [path, expectedType] of [
      ['/robots.txt', 'text/plain'],
      ['/sitemap.xml', 'xml'],
      ['/blog/rss.xml', 'xml'],
      ['/llms-full.txt', 'text/plain'],
      ['/llms-full/en/0001.txt', 'text/plain'],
      ['/favicon.ico', 'icon'],
      ['/manifest.webmanifest', 'json'],
      ['/img/og-default.png', 'image/png'],
      ['/img/icon-192.png', 'image/png'],
    ]) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(200);
      const ct = (res.headers()['content-type'] ?? '').toLowerCase();
      if (path === '/robots.txt') {
        const text = await res.text();
        expect(text).toContain('Sitemap: https://omnitron.dev/sitemap.xml');
      } else if (path === '/sitemap.xml') {
        const xml = await res.text();
        expect(xml).toContain('https://omnitron.dev/');
        expect(xml).toContain('xhtml:link');
        expect(xml).not.toMatch(/<loc>[^<]*\/(?:404|search)<\/loc>/);
      } else if (path === '/blog/rss.xml') {
        const xml = await res.text();
        expect(xml).toContain('<rss version="2.0"');
        expect(xml).toContain('/blog/welcome');
      } else if (path === '/llms-full.txt') {
        const text = await res.text();
        expect(text).toContain('# Full text index by language and part');
        expect(text).toContain('llms-full/en/0001.txt');
      } else if (expectedType === 'image/png') {
        expect(ct).toContain('image/png');
      }
    }

    await page.goto('/');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/img\/og-default\.png$/);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
    await expect(page.locator('meta[name="referrer"]')).toHaveAttribute('content', 'strict-origin-when-cross-origin');
    await expect(page.locator('link[rel="alternate"][type="application/rss+xml"]')).toHaveCount(1);
    const homeLd = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
    expect(homeLd['@graph'].map((n) => n['@type'])).toEqual(expect.arrayContaining(['Organization', 'WebSite', 'SoftwareApplication']));

    await page.goto('/docs/getting-started/quickstart');
    const docLd = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
    expect(docLd['@graph'].map((n) => n['@type'])).toEqual(expect.arrayContaining(['BreadcrumbList', 'TechArticle']));

    await page.goto('/blog/welcome');
    const blogLd = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
    expect(blogLd['@graph'].map((n) => n['@type'])).toEqual(expect.arrayContaining(['BreadcrumbList', 'BlogPosting']));

    await page.goto('/404');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'website');

    await page.goto('/search?q=netron');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
    const searchDialog = page.getByRole('dialog');
    await expect(searchDialog).toBeVisible();
    await expect(searchDialog.locator('input')).toHaveValue('netron');
  });
});
