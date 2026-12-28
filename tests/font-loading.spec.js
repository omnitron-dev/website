import { test, expect } from '@playwright/test';

const latin = '/fonts/inter-6/inter-latin-wght-normal.woff2';
const cyrillic = '/fonts/inter-6/inter-cyrillic-wght-normal.woff2';
const fontPattern = '**/fonts/inter-6/*.woff2';
const measuredElements = ['.home-hero h1', '.hero-description', '.hero-actions a', '.topology-node strong'];

async function bounds(page) {
  return page.evaluate(selectors => Object.fromEntries(selectors.map(selector => {
    const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect();
    return [selector, { x, y, width, height }];
  })), measuredElements);
}

async function actualHeadingFonts(context, page) {
  const session = await context.newCDPSession(page);
  try {
    await session.send('DOM.enable');
    await session.send('CSS.enable');
    const { root } = await session.send('DOM.getDocument');
    const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector: '.home-hero h1' });
    const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId });
    return fonts;
  } finally {
    await session.detach();
  }
}

async function settlePaint(session) {
  // Native capture crosses a paint boundary without awaiting the intentionally delayed fonts.
  await session.send('Page.captureScreenshot', { format: 'png' });
}

test.describe('font delivery without JavaScript', () => {
  test.use({ javaScriptEnabled: false, reducedMotion: 'reduce' });

  for (const width of [390, 1440]) {
    for (const locale of ['en', 'ru', 'uk']) {
      // The no-script language picker includes the native names of all languages.
      const fontFiles = [latin, cyrillic];
      test(`late fonts keep the first reading frame stable in ${locale} at ${width}px`, async ({ page, context }) => {
        await page.setViewportSize({ width, height: 1000 });
        let releaseFonts;
        const fontsAllowed = new Promise(resolve => { releaseFonts = resolve; });
        const requested = [];
        const responses = [];
        const session = await context.newCDPSession(page);
        const shifts = [];
        let measureShifts = false;
        session.on('PerformanceTimeline.timelineEvent', ({ event }) => {
          if (measureShifts && event.type === 'layout-shift' && !event.layoutShiftDetails.hadRecentInput) shifts.push(event.layoutShiftDetails.value);
        });
        await session.send('PerformanceTimeline.enable', { eventTypes: ['layout-shift'] });
        page.on('response', response => {
          if (response.ok() && fontFiles.includes(new URL(response.url()).pathname)) responses.push(response);
        });
        // Force the same-origin sources. Browsers with this policy must
        // remain readable even if both font responses arrive very late.
        await page.route(url => url.pathname === '/' || url.pathname === '/ru' || url.pathname === '/uk', async route => {
          const response = await route.fetch();
          await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': "font-src 'self'" } });
        });
        await page.route(fontPattern, async route => {
          requested.push(new URL(route.request().url()).pathname);
          await fontsAllowed;
          await route.continue();
        });
        try {
          await page.goto(locale === 'en' ? '/' : '/' + locale, { waitUntil: 'domcontentloaded' });
          await expect.poll(() => requested.toSorted()).toEqual(fontFiles.toSorted());
          await expect(page.locator('.home-hero h1')).toBeVisible();
          expect(await page.evaluate(() => [...document.fonts].filter(font => font.family.includes('Inter Local')).map(font => font.display))).toEqual(['optional', 'optional']);
          // Cross the browser's short font block period while the real requests remain pending.
          await page.waitForTimeout(250);
          await settlePaint(session);
          expect((await actualHeadingFonts(context, page)).every(font => !font.isCustomFont)).toBe(true);
          const before = await bounds(page);
          measureShifts = true;
          releaseFonts();
          await expect.poll(() => responses.length).toBe(fontFiles.length);
          await page.evaluate(() => document.fonts.ready);
          await settlePaint(session);
          expect(await bounds(page)).toEqual(before);
          expect(shifts).toEqual([]);
          expect(responses.map(response => new URL(response.url()).pathname).toSorted()).toEqual(fontFiles.toSorted());
          for (const response of responses) {
            expect(response.ok()).toBe(true);
            expect(response.headers()['content-type']).toMatch(/^font\/woff2(?:;|$)/);
            const bytes = await response.body();
            expect(bytes.subarray(0, 4).toString()).toBe('wOF2');
            expect(bytes.byteLength).toBe(new URL(response.url()).pathname === latin ? 46628 : 18084);
          }
          // Check successful decoding independently of font selection. With optional,
          // even a later navigation may keep fallback for its entire lifetime.
          // Routing also disables HTTP caching, so reload is not a warm-cache oracle.
          // https://drafts.csswg.org/css-fonts/#valdef-font-face-font-display-optional
          expect(await page.evaluate(() => [...document.fonts]
            .filter(font => font.family.includes('Inter Local') && font.status !== 'unloaded')
            .map(font => ({ weight: font.weight, status: font.status }))))
            .toEqual(fontFiles.map(() => ({ weight: '100 900', status: 'loaded' })));
        } finally {
          releaseFonts();
          await session.detach();
        }
      });
    }
  }
});

for (const lang of ['en', 'ru', 'uk']) {
  test(`first and next document render Inter directly from CSS in ${lang}`, async ({ page, context }) => {
    const prefix = lang === 'en' ? '' : '/' + lang;
    const requests = [];
    page.on('request', request => {
      if (request.resourceType() === 'font' && request.url().startsWith('http')) requests.push(request.url());
    });
    const session = await context.newCDPSession(page);
    try {
      await session.send('DOM.enable');
      await session.send('CSS.enable');
      for (const path of [prefix || '/', prefix + '/docs/intro']) {
        await page.goto(path, { waitUntil: 'domcontentloaded' });
        const selector = '.site-header .main-navigation a';
        await expect(page.locator(selector).first()).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        const { root } = await session.send('DOM.getDocument');
        for (const element of [selector, 'main h1']) {
          const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector: element });
          const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId });
          expect(fonts.length).toBeGreaterThan(0);
          for (const font of fonts) {
            expect(font.isCustomFont, `${path} ${element} ${font.postScriptName}`).toBe(true);
            expect(font.familyName).toContain('Inter');
          }
        }
      }
      expect(requests).toEqual([]);
    } finally {
      await session.detach();
    }
  });
}
