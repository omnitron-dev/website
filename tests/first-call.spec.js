import { expect, test } from '@playwright/test';

const guide = '/docs/getting-started/quickstart';
const operator = '/docs/omnitron/cli#inspect-one-stack';

for (const [width, mode] of [[320, 'dark'], [768, 'light'], [1440, 'dark']]) {
  test(`follow a typed call and diagnose a service version at ${width}px`, async ({ page, baseURL }, testInfo) => {
    const offsite = [];
    const errors = [];
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.origin !== new URL(baseURL).origin || url.pathname === '/netron/invoke') offsite.push(request.url());
    });
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize({ width, height: 920 });
    await page.addInitScript(scheme => localStorage.setItem('omnitron-theme', scheme), mode);
    await page.goto('/');
    const trace = page.getByRole('region', { name: 'Recorded HTTP calls' });
    const outcome = trace.locator('.trace-result[role="status"]');
    await expect(outcome).toContainText('HTTP 200');
    await expect(outcome).toContainText('online');
    const version = trace.getByRole('button', {name:'2.0.0'});
    await expect(version).toBeEnabled();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: testInfo.outputPath('first-screen-' + width + '.png') });
    await version.press('Space');
    await expect(version).toBeFocused();
    await expect(version).toHaveAttribute('aria-pressed', 'true');
    await expect(outcome).toContainText('HTTP 404');
    await expect(outcome).not.toContainText('online');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.getByRole('link', { name: 'Build your first service' }).click();
    await expect(page).toHaveURL(new RegExp(guide + '$'));
    await page.locator('[data-component="RequestTrace"]').scrollIntoViewIfNeeded();
    await expect(version).toBeEnabled();
    await trace.locator('summary').press('Enter');
    for (const [target, http] of [['1.0.0', 200], ['2.0.0', 404], ['1.0.0', 200]]) {
      await trace.getByRole('button', {name:target}).click();
      await expect(outcome).toContainText('HTTP ' + http);
      const [request, response] = await trace.locator('pre > code').evaluateAll(nodes => nodes.map(node => JSON.parse(node.textContent)));
      expect(request).toMatchObject({service:'signals@'+target,method:'read',input:[]});
      expect(response.id).toBe(request.id);
      if (http === 200) expect(response).toMatchObject({success:true,data:{status:'online'}});
      else expect(response).toMatchObject({success:false,error:{code:'404',message:'Service signals@2.0.0 not found'}});
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    // Accommodate the two stacked JSON panes below the fixed mobile header.
    const height = Math.ceil((await trace.boundingBox()).height) + 220;
    await page.setViewportSize({ width, height: Math.max(920, height) });
    await trace.evaluate(element => element.scrollIntoView({block:'center'}));
    await page.mouse.move(0, 0);
    await trace.evaluate(element => Promise.allSettled(element.getAnimations({subtree:true})
      .filter(animation => Number.isFinite(animation.effect?.getComputedTiming().endTime))
      .map(animation => animation.finished)));
    await trace.screenshot({ path: testInfo.outputPath('request-' + width + '.png'), animations: 'disabled' });
    await page.setViewportSize({ width, height: 920 });
    await trace.getByRole('link', {name:/Client/}).click();
    await expect(page.locator('[id="4-make-a-typed-call"]')).toBeInViewport();
    expect(offsite).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('read-only commands respect input, keyboard shortcuts and copy the current choice', async ({ page, context, baseURL }, testInfo) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL });
  await page.setViewportSize({width:320,height:900});
  await page.goto(operator);
  const builder = page.getByRole('region', {name:'Stack command builder'});
  const project = builder.getByRole('textbox', {name:'Project'});
  const stack = builder.getByRole('textbox', {name:'Stack'});
  const code = builder.locator('pre code');
  await page.locator('[data-component="StackInspection"]').scrollIntoViewIfNeeded();
  await expect(project).toBeEnabled();
  await expect(code).toHaveText('omnitron stack status reports dev');
  await project.fill('sample');
  await stack.fill('staging');
  await builder.getByRole('radio', {name:'Wait for stable health'}).check();
  await expect(code).toHaveText('omnitron stack status sample staging --wait-healthy 60');
  await builder.getByLabel('JSON output').check();
  await builder.getByRole('radio', {name:'Check prerequisites'}).check();
  const copy = builder.getByRole('button', {name:'Copy command'});
  const command = builder.locator('pre');
  for (const [name, input, file] of [
    ['staging', 'pointer', 'command-320.png'],
    ['stagingNorthMarketplaceIntegrationQueueConsumer001', 'keyboard', 'command-long-320.png'],
  ]) {
    await stack.fill(name);
    const expected = 'omnitron --json stack diagnose sample ' + name;
    await expect(code).toHaveText(expected);
    await expect(command).toHaveAttribute('data-highlight', /ready|plain/);
    expect(await command.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const button = await copy.boundingBox();
    expect(button.y + button.height).toBeLessThanOrEqual((await command.boundingBox()).y);
    await page.mouse.move(0, 0);
    await expect(page.getByRole('tooltip')).toHaveCount(0);
    await builder.screenshot({ path: testInfo.outputPath(file), animations: 'disabled' });
    if (input === 'pointer') await copy.hover();
    else {
      await builder.getByRole('button', { name: 'Reset' }).press('Tab');
      await expect(copy).toBeFocused();
    }
    await expect(page.getByRole('tooltip')).toHaveText('Copy command');
    if (input === 'pointer') await copy.click();
    else await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(expected);
    await expect(page.getByRole('tooltip')).toHaveText('Code copied');
    if (input === 'pointer') await page.mouse.move(0, 0);
    else {
      await page.keyboard.press('Escape');
      await expect(copy).toBeFocused();
    }
    await expect(page.getByRole('tooltip')).toHaveCount(0);
  }
  await stack.press('End');
  await stack.press('/');
  await expect(page.getByRole('dialog', {name:'Search documentation'})).toHaveCount(0);
  for (const invalid of ['', '--help', 'env var', 'unexpected;exit', 'a/b', '$(id)']) {
    await stack.fill(invalid);
    await expect(builder.getByRole('alert')).toContainText('Check both names');
    await expect(code).toHaveCount(0);
    await expect(builder.getByRole('button', {name:'Copy command'})).toHaveCount(0);
  }
  await stack.fill('team-2');
  await builder.getByRole('radio', {name:'Trace a remote transfer'}).check();
  await expect(code).toHaveText('omnitron --json stack progress sample team-2');
  await builder.getByRole('button',{name:'Reset'}).click();
  await expect(code).toHaveText('omnitron stack status reports dev');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('without scripts the recorded call and command examples remain readable', async ({ browser, baseURL }) => {
  const context = await browser.newContext({baseURL, javaScriptEnabled:false, viewport:{width:320,height:850}});
  try {
    const page = await context.newPage();
    await page.goto(guide);
    const trace = page.getByRole('region', {name:'Recorded HTTP calls'});
    await expect(trace.getByRole('button', {name:'2.0.0'})).toBeDisabled();
    await trace.locator('summary').press('Enter');
    await expect(trace.locator('pre').last()).toContainText('online');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.goto(operator);
    const builder = page.getByRole('region', {name:'Stack command builder'});
    await expect(builder.getByRole('textbox', {name:'Project'})).toBeDisabled();
    await expect(builder.locator('pre')).toHaveText('omnitron stack status reports dev');
    expect(await builder.locator('pre').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.goto('/docs/omnitron/console#read-a-warning');
    const tour = page.getByRole('region', { name: 'Console walkthrough' });
    await expect(tour.getByRole('link', { name: 'Search readiness' })).toHaveAttribute('href', '/img/console/readiness-dark.png');
    await expect(tour.getByRole('link', { name: 'Metrics' })).toHaveAttribute('href', '/img/console/metrics-dark.png');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  } finally { await context.close(); }
});

test('reselecting a workspace keeps the current fragment on desktop and closes its mobile drawer', async ({page}) => {
  const path = '/docs/intro?mode=read#the-stack';
  await page.goto(path);
  const nav = page.getByRole('navigation', {name:'Main navigation'});
  await expect(page.getByRole('button', {name:'Search documentation'})).toBeEnabled();
  await nav.getByRole('link', {name:'Learn'}).click();
  await expect(page).toHaveURL(path);
  await page.setViewportSize({width:360,height:820});
  const opener = page.getByRole('button', {name:'Open navigation'});
  await opener.click();
  const menu = page.getByRole('dialog', {name:'Navigation'});
  await menu.getByRole('link', {name:'Learn'}).click();
  await expect(menu).toHaveCount(0);
  await expect(opener).toBeFocused();
  await expect(page).toHaveURL(path);
});

test('the Console preview keeps workspace, application and screenshot in sync', async ({page}, testInfo) => {
  await page.setViewportSize({width:1440,height:1000});
  await page.addInitScript(() => localStorage.setItem('omnitron-theme', 'dark'));
  await page.goto('/');
  await page.getByRole('link', {name:'Inspect the warning'}).click();
  await expect(page).toHaveURL('/docs/omnitron/console#read-a-warning');
  const tour = page.getByRole('region', {name:'Console walkthrough'});
  const overview = tour.getByRole('tab', {name:'Stack overview'});
  await expect(overview).toBeEnabled();
  const screen = tour.getByRole('tabpanel').locator('img');
  const loaded = name => expect.poll(() => screen.evaluate(img =>
    img.complete && img.naturalWidth > 0 ? new URL(img.currentSrc).pathname : null))
    .toBe('/img/console/' + name + '.png');
  await screen.scrollIntoViewIfNeeded();
  await loaded('overview-dark');
  await overview.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await loaded('readiness-dark');
  await expect(tour.getByRole('tabpanel')).toContainText('42 waiting documents');
  await tour.screenshot({ path: testInfo.outputPath('console-1440.png') });
  await page.getByRole('button', {name:/Color theme/}).click();
  await page.getByRole('menuitem', {name:'Light'}).click();
  await expect(page.getByRole('menu', {includeHidden:true})).toHaveCount(0);
  await loaded('readiness-light');

  // Changing the source must reserve the mobile aspect ratio before the
  // first byte arrives. Measure the caption relative to the panel so the
  // check remains independent of the document's scroll position.
  const geometry = () => tour.evaluate(async element => {
    await document.fonts.ready;
    const panel = element.getBoundingClientRect();
    const caption = element.querySelector('[role="tabpanel"] figcaption').getBoundingClientRect();
    return { height: panel.height, caption: caption.top - panel.top };
  });
  const mobile = Promise.withResolvers();
  let requested = false;
  let reserved;
  await page.route('/img/console/readiness-mobile.png', async route => {
    requested = true;
    await mobile.promise;
    await route.continue();
  }, { times: 1 });
  try {
    await page.setViewportSize({width:320,height:850});
    await screen.scrollIntoViewIfNeeded();
    await expect.poll(() => requested).toBe(true);
    reserved = await geometry();
  } finally {
    mobile.resolve();
  }
  await loaded('readiness-mobile');
  await screen.evaluate(img => img.decode());
  const decoded = await geometry();
  expect(Math.abs(decoded.height - reserved.height)).toBeLessThan(0.5);
  expect(Math.abs(decoded.caption - reserved.caption)).toBeLessThan(0.5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  // The mobile panel and its caption are taller than the phone. Keep the
  // breakpoint, but fit the entire panel below the sticky header for the shot.
  const header = page.locator('.site-header');
  const clearance = Math.ceil((await header.boundingBox()).height) + 16;
  const height = Math.ceil((await tour.boundingBox()).height) + clearance * 2;
  await page.setViewportSize({ width: 320, height: Math.max(850, height) });
  await tour.evaluate(element => element.scrollIntoView({ block: 'center' }));
  await expect(tour).toBeInViewport({ ratio: 1 });
  expect((await tour.boundingBox()).y).toBeGreaterThanOrEqual((await header.boundingBox()).height);
  await tour.screenshot({ path: testInfo.outputPath('console-320.png') });
  await page.setViewportSize({width:320,height:850});
  await loaded('readiness-mobile');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await overview.click();
  await loaded('overview-mobile');
  await tour.getByRole('tab', { name: 'Metrics' }).click();
  await loaded('metrics-mobile');
  await expect(tour.getByRole('tabpanel')).toContainText('Three errors accumulated since startup');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await loaded('metrics-light');
});
