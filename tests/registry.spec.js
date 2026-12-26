import { test, expect } from '@playwright/test';
import manifest from '../package.json' with { type: 'json' };

const sdk = manifest.dependencies['@omnitron-dev/lumen'];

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
  expect(markdown).toContain(`npm view @omnitron-dev/titan@${sdk} version --registry=${registry}`);
  expect(markdown).not.toMatch(/npm (?:whoami|login)/);
  for (const scope of ['@omnitron-dev', '@xec-sh', '@kysera']) {
    expect(markdown).toContain(scope + ':registry=' + registry);
  }
  expect(markdown).toContain('scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]');
  expect(markdown).not.toMatch(/_authToken|registry\.npmjs\.org/);
});

test('static code keeps versioned identifiers readable and copyable at the edge', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  try {
    for (const [route, literals] of [
      ['/', ['signals@1.0.0']],
      ['/docs/getting-started/installation', ['users@1.0.0']],
      ['/docs/frontend/netron/middleware', ['auth@1.0.0.signin']],
      ['/docs/titan/modules/tokens-reference', ['Health@1.0.0']],
      ['/docs/getting-started/quickstart', [`@omnitron-dev/titan@${sdk}`, 'signals@1.0.0']],
    ]) {
      await page.goto(route);
      for (const literal of literals) {
        const sample = page.locator('pre:visible').filter({ hasText: literal }).first();
        await expect(sample).toBeVisible();
        await expect(sample).toHaveAttribute('data-code', new RegExp(literal.replaceAll('.', '\\.')));
        // Cloudflare operates on individual HTML text nodes. The complete
        // literal must be readable as DOM text without resembling an address.
        const exposed = await sample.evaluate((pre, value) => {
          const nodes = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT);
          while (nodes.nextNode()) if (nodes.currentNode.data.includes(value)) return true;
          return false;
        }, literal);
        expect(exposed).toBe(false);
      }
    }
  } finally {
    await page.close();
  }
});
