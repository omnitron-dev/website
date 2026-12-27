import { expect, test } from '@playwright/test';

const locales = [
  ['en', 'English', 'Language', 'Open navigation', 'In this section', 'Close drawer', 'Quickstart'],
  ['ru', 'Русский', 'Язык интерфейса', 'Открыть навигацию', 'В этом разделе', 'Закрыть меню', 'Быстрый старт'],
  ['uk', 'Українська', 'Мова інтерфейсу', 'Відкрити навігацію', 'У цьому розділі', 'Закрити меню', 'Швидкий старт'],
  ['es', 'Español', 'Idioma', 'Abrir navegación', 'En esta sección', 'Cerrar menú', 'Inicio rápido'],
  ['fr', 'Français', 'Langue', 'Ouvrir la navigation', 'Dans cette section', 'Fermer le menu', 'Démarrage rapide'],
  ['de', 'Deutsch', 'Sprache', 'Navigation öffnen', 'In diesem Abschnitt', 'Menü schließen', 'Schnellstart'],
  ['ja', '日本語', '言語', 'ナビゲーションを開く', 'このセクション内', 'メニューを閉じる', 'クイックスタート'],
  ['zh', '中文', '语言', '打开导航', '本节目录', '关闭菜单', '快速入门'],
  ['pt-br', 'Português (BR)', 'Idioma', 'Abrir navegação', 'Nesta seção', 'Fechar menu', 'Início rápido'],
  ['ko', '한국어', '언어', '탐색 열기', '이 섹션', '메뉴 닫기', '빠른 시작'],
  ['zh-tw', '繁體中文', '語言', '開啟導覽', '本節目錄', '關閉選單', '快速入門'],
  ['pl', 'Polski', 'Język', 'Otwórz nawigację', 'W tej sekcji', 'Zamknij menu', 'Szybki start'],
  ['it', 'Italiano', 'Lingua', 'Apri navigazione', 'In questa sezione', 'Chiudi menu', 'Guida rapida'],
  ['tr', 'Türkçe', 'Dil', 'Gezinmeyi aç', 'Bu bölümde', 'Menüyü kapat', 'Hızlı Başlangıç'],
  ['vi', 'Tiếng Việt', 'Ngôn ngữ', 'Mở điều hướng', 'Trong mục này', 'Đóng trình đơn', 'Hướng dẫn nhanh'],
  ['id', 'Bahasa Indonesia', 'Bahasa', 'Buka navigasi', 'Di bagian ini', 'Tutup menu', 'Panduan Cepat'],
];

const themeNames = [
  'Color theme', 'Тема оформления', 'Тема оформлення', 'Tema de color',
  'Thème de couleur', 'Farbschema', 'カラーテーマ', '配色主题',
  'Tema de cor', '색상 테마', '色彩主題', 'Motyw kolorystyczny',
  'Tema cromatico', 'Renk teması', 'Chủ đề màu', 'Tema warna',
];

const query = '?ref=manual&tag=C%2B%2B&tag=omnitron';
const hash = '#the-stack';
const prefix = (code) => code === 'en' ? '' : '/' + code;
const intro = (code) => prefix(code) + '/docs/intro';
const quickstart = (code) => prefix(code) + '/docs/getting-started/quickstart';

async function expectTranslation(page, code) {
  await expect(page).toHaveURL((url) =>
    url.pathname.replace(/\/$/, '') === intro(code) && url.search === query && url.hash === hash,
  );
  await expect(page.locator('html')).toHaveAttribute('lang', code);
  await expect(page.locator(hash)).toBeInViewport();
  if (code !== 'en') {
    await expect(page.locator('nav[aria-label="Docs pagination"], nav[aria-label="Table of contents"]')).toHaveCount(0);
  }
}

test('keyboard locale switching preserves the live section and query across all languages', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(intro('en') + query);
  for (const [i, [code, , language]] of locales.entries()) {
    const [next, nativeName] = locales[(i + 1) % locales.length];
    const trigger = page.getByRole('button', { name: language + ': ' + code.toUpperCase(), exact: true });
    await expect(trigger).toBeEnabled();
    if (i === 0) await page.evaluate((anchor) => { window.location.hash = anchor; }, hash);
    await trigger.press('Enter');
    const menu = page.getByRole('menu', { name: language, exact: true });
    await expect(menu.getByRole('menuitem')).toHaveCount(locales.length);
    await expect(menu.locator('[aria-current="page"]')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    const target = menu.getByRole('menuitem', { name: nativeName + ' (' + next.toUpperCase() + ')', exact: true });
    await expect(target).toBeFocused();
    await expect(target).toHaveAttribute('lang', next);
    await expect(target).toHaveAttribute('hreflang', next);
    await page.keyboard.press('Enter');
    await expectTranslation(page, next);
  }
  expect(errors).toEqual([]);
});

for (const [i, [code, , , open, section, close, quickstartLabel]] of locales.entries()) {
  test('mobile section navigation and language links in ' + code, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto(intro(code) + query + hash);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

    const theme = page.getByRole('button', { name: themeNames[i] + ': ' });
    await theme.click();
    const themeMenu = page.getByRole('menu', { name: themeNames[i], exact: true });
    await expect(themeMenu).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(themeMenu).toBeHidden();
    await expect(theme).toBeFocused();

    await page.getByRole('button', { name: section, exact: true }).click();
    const drawer = page.getByRole('dialog');
    const quickstartLink = drawer.getByRole('link', { name: quickstartLabel, exact: true });
    await expect(quickstartLink).toHaveAttribute('href', quickstart(code));
    await drawer.getByRole('button', { name: close, exact: true }).click();
    await expect(drawer).toBeHidden();

    await page.getByRole('button', { name: open, exact: true }).click();
    await expect(drawer.getByRole('button', { name: close, exact: true })).toBeVisible();
    await expect(drawer.locator('a[hreflang]')).toHaveCount(locales.length - 1);
    const [next, nativeName] = locales[(i + 1) % locales.length];
    const target = drawer.getByRole('link', { name: nativeName + ' (' + next.toUpperCase() + ')', exact: true });
    await expect(target).toHaveAttribute('lang', next);
    await expect(target).toHaveAttribute('hreflang', next);
    await target.click();
    await expectTranslation(page, next);
    expect(errors).toEqual([]);
  });
}

test.describe('language navigation without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const width of [320, 1440]) {
    test('native links use the translated document at ' + width + 'px', async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(intro('uk'));
      const nav = page.getByRole('navigation', { name: 'Мова інтерфейсу', exact: true });
      await expect(nav.getByRole('link')).toHaveCount(locales.length);
      await expect(nav.locator('[aria-current="page"]')).toHaveText('Українська');
      for (const [code, nativeName] of locales) {
        const link = nav.getByRole('link', { name: nativeName, exact: true });
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute('lang', code);
        if (code === 'uk') {
          await expect(link).toHaveAttribute('aria-current', 'page');
          await expect(link).toHaveAttribute('aria-disabled', 'true');
          await expect(link).toHaveAttribute('tabindex', '-1');
          await expect(link).not.toHaveAttribute('href');
          await expect(link).toHaveAttribute('data-lumen-href', intro(code));
        } else {
          await expect(link).not.toHaveAttribute('aria-current');
          await expect(link).toHaveAttribute('hreflang', code);
          await expect(link).toHaveAttribute('href', intro(code));
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await nav.getByRole('link', { name: '日本語' }).click();
      await expect(page).toHaveURL(/\/ja\/docs\/intro$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    });
  }
});

for (const width of [1440, 390]) {
  test('sticky header menus keep the reading position at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 840 });
    await page.goto(quickstart('en') + query);
    const button = (name) => page.getByRole('button', { name, exact: true });
    const language = button('Language: EN');
    const menu = page.getByRole('menu');
    const section = '#if-it-fails';
    await expect(language).toBeEnabled();
    await page.evaluate(async (id) => {
      await document.fonts.ready;
      location.hash = id;
    }, section);
    const anchor = page.locator(section);
    await expect(anchor).toBeInViewport();
    const position = await page.evaluate(() => window.scrollY);
    expect(position).toBeGreaterThan(840);

    async function dismiss(trigger, popup, close) {
      await trigger.click();
      await expect(popup).toBeVisible();
      expect(await page.evaluate(() => window.scrollY)).toBe(position);
      await close();
      await expect(popup).toBeHidden();
      await expect(trigger).toBeFocused();
      expect(await page.evaluate(() => window.scrollY)).toBe(position);
    }

    const escape = () => page.keyboard.press('Escape');
    await dismiss(language, menu, escape);
    await dismiss(language, menu, () => menu.locator('[aria-current="page"]').click());
    await dismiss(language, menu, () => page.mouse.click(16, 600));
    await dismiss(button(/^Color theme:/), menu, escape);
    if (width === 390) {
      await dismiss(button('Open navigation'), page.getByRole('dialog'), () => button('Close drawer').click());
    }

    await language.click();
    await menu.locator('[hreflang="ru"]').click();
    await expect(page).toHaveURL((url) =>
      url.pathname.replace(/\/$/, '') === quickstart('ru') && url.search === query && url.hash === section,
    );
    await expect(page.locator(section)).toBeInViewport();
  });
}

test.describe('localized Pagefind search', () => {
  for (const [code, term, expectedPrefix] of [
    ['ru', 'демон', '/ru/'],
    ['ja', 'クイックスタート', '/ja/'],
    ['zh', '快速入门', '/zh/'],
  ]) {
    test(`returns localized results for ${code}`, async ({ page }) => {
      const responses = [];
      page.on('response', (response) => {
        if (response.url().includes('/pagefind/')) responses.push(response);
      });
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(prefix(code) || '/');
      await page.locator('.wide-search').click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      const input = dialog.getByRole('searchbox');
      await input.fill(term);
      const first = dialog.locator('.lumen-search-result-link').first();
      await expect(first).toBeVisible();
      const href = await first.getAttribute('href');
      expect(href?.startsWith(expectedPrefix)).toBe(true);
      expect(responses.filter((r) => !r.ok())).toEqual([]);
      if (code === 'ja') {
        expect(responses.some((r) => r.url().includes('lumen-segments.ja.') && r.ok())).toBe(true);
      }
    });
  }
});
