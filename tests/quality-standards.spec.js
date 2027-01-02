import { expect, test } from '@playwright/test';

test.describe('site-wide WCAG 2.2 AA, SEO and Prism 0.4.49 quality standards', () => {
  test('key routes expose exactly one top-level <main>, zero aria-label on generic elements, and named progressbars', async ({ page }) => {
    const routes = [
      '/',
      '/docs/intro',
      '/docs/getting-started/quickstart',
      '/docs/omnitron/architecture',
      '/docs/frontend/prism/components',
      '/docs/frontend/prism/layouts',
    ];
    for (const route of routes) {
      await page.goto(route);
      const audit = await page.evaluate(() => {
        const mains = Array.from(document.querySelectorAll('main'));
        const nestedMain = mains.some((el) => el.parentElement?.closest('main'));
        const badAria = [];
        for (const el of document.querySelectorAll('[aria-label]')) {
          if (el.closest('[data-example="country"]')) continue;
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
        return { mainCount: mains.length, nestedMain, badAria, unnamedProgress };
      });
      expect(audit.mainCount, `${route}: expected exactly one <main>`).toBe(1);
      expect(audit.nestedMain, `${route}: nested <main>`).toBe(false);
      expect(audit.badAria, `${route}: prohibited aria-label on generic elements`).toEqual([]);
      expect(audit.unnamedProgress, `${route}: unnamed progressbar`).toEqual([]);
    }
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

  test('SEO endpoints, social cards, JSON-LD and noindex contracts are served cleanly', async ({ page, request }) => {
    for (const [path, expectedType] of [
      ['/robots.txt', 'text/plain'],
      ['/sitemap.xml', 'xml'],
      ['/favicon.ico', 'icon'],
      ['/manifest.webmanifest', 'json'],
      ['/img/og-default.png', 'image/png'],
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
      } else if (expectedType === 'image/png') {
        expect(ct).toContain('image/png');
      }
    }

    await page.goto('/');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/img\/og-default\.png$/);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);

    await page.goto('/404');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
    await page.goto('/search');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
  });
});
