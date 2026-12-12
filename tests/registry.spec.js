import { test, expect } from '@playwright/test';

const guide = '/docs/getting-started/package-registry';
const registry = 'https://registry.omnitron.dev/';

test('a reader can go from the home page to package access and the first service without JavaScript', async ({ browser, baseURL }, testInfo) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  try {
    await page.goto('/');
    const link = page.getByRole('link', { name: 'Set up registry access', exact: true });
    await expect(link).toHaveAttribute('href', guide);
    await link.press('Enter');
    await expect(page.locator('h1')).toContainText('Omnitron registry');
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({ path: testInfo.outputPath('registry-' + width + '.png') });
    }
    await expect(page.locator('#access')).toBeAttached();
    await expect(page.locator('#troubleshooting')).toBeAttached();
    await page.locator('a[href="/docs/getting-started/quickstart"]:visible').first().click();
    await expect(page).toHaveURL(/\/docs\/getting-started\/quickstart$/);
    await expect(page.locator('a[href$="package-registry#access"]').first()).toBeVisible();
  } finally {
    await page.close();
  }
});

test('the downloadable setup guide follows the checked-in npm and pnpm routes', async ({ request }) => {
  const response = await request.get(guide + '.md');
  expect(response.ok()).toBe(true);
  const markdown = await response.text();
  expect(markdown).toContain('npm whoami --registry=' + registry);
  expect(markdown).toContain('npm login --auth-type=legacy --registry=' + registry);
  for (const scope of ['@omnitron-dev', '@xec-sh', '@kysera']) {
    expect(markdown).toContain(scope + ':registry=' + registry);
  }
  expect(markdown).toContain('scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]');
  expect(markdown).not.toMatch(/_authToken|registry\.npmjs\.org/);
});
