---
sidebar_position: 7
id: "uk/frontend/prism/theme"
slug: "/uk/docs/frontend/prism/theme"
title: "Тема"
description: "Палітра, типографіка, тіні, темний режим, пресети."
locale: "uk"
canonicalId: "frontend/prism/theme"
canonicalSha256: "76ed7e63ad37d4d6"
---

# Тема {#theme}

Тема Prism — це тема MUI v9 із розширеннями (власні тіні, токени щільності, брендові пресети, перевизначення основного кольору під час виконання). Фабрика `createPrismTheme` формує повноцінну тему MUI з невеликого набору високорівневих параметрів.

```tsx
import { createPrismTheme } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({
  preset:       'luxury',   // brand palette (see Presets below)
  mode:         'dark',     // 'light' | 'dark' | 'system'
  primaryColor: '#7c4dff',  // runtime primary override (hex)
  borderRadius: 8,          // base radius in px (not `shape`)
  density:      'standard', // 'compact' | 'standard' | 'comfortable'
});
```

> Більшість застосунків ніколи не викликають `createPrismTheme` напряму — `<PrismProvider>` будує тему зі сховища налаштувань за вас. Використовуйте фабрику тоді, коли тема потрібна поза React (SSR, Storybook, тести). Щоб не включати до бандла всі каталоги `@mui/material/locale`, передайте конкретний об'єкт `Localization` із MUI через `<PrismProvider muiLocale={enUS}>` (підтримується і в `@omnitron-dev/prism/core`, і в `/core/ltr`, за замовчуванням `enUS`) або викличте `createPrismThemeWithLocale(locale, options)` з `@omnitron-dev/prism/theme` (варіант `createPrismTheme({ locale })` на основі рядка зберігає повний реєстр локалей).

## Палітра {#palette}

`createPrismTheme` не приймає сирий об'єкт `palette` з MUI. Натомість ви обираєте `preset` і (за потреби) `primaryColor`, а Prism будує для вас повну палітру — включно зі світлою/темною колірними схемами та канальними варіантами. Отриманий `theme.palette` є стандартною палітрою MUI:

```typescript
theme.palette = {
  mode: 'light' | 'dark',
  primary:   { main, light, dark, contrastText },
  secondary: { main, light, dark, contrastText },
  error / warning / info / success: { main, light, dark, contrastText },
  text:       { primary, secondary, disabled },
  background: { default, paper, neutral },   // 'neutral' for subtle section bg
  action:     { active, hover, selected, disabled, disabledBackground, focus },
  divider,
}
```

Щоб задати колір бренду, передайте `primaryColor: '#7c4dff'` — Prism сам обчислить світлий/темний відтінки та контрастний текст. Для глибшого налаштування передавайте сирі параметри MUI через опцію `overrides` (`createPrismTheme({ overrides: { palette: { … } } })`).

### Семантичні токени кольорів {#semantic-colour-tokens}

Уникайте шістнадцяткових кодів кольорів у коді застосунку — використовуйте токени теми:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Завдяки цьому темний режим працює автоматично, і ви можете змінювати оформлення, не торкаючись коду компонентів.

### Читабельні поверхні статусів {#readable-status-surfaces}

Стандартні й м'які сповіщення, м'які чипи та м'які мітки дотримуються єдиної політики контрастності. Prism порівнює семантичні колірні тони з їхнім напівпрозорим заповненням, накладеним поверх `background.paper`, обираючи тон із контрастом щонайменше 4.5:1, якщо такий доступний. При цьому зберігається токен кольору та генеруються правила для обох схем, тож власні префікси CSS-змінних і миттєве перемикання між світлою та темною темами продовжують працювати. Це також охоплює `Alert` і `Chip` із MUI, коли вони використовуються напряму під `PrismProvider` або `createPrismTheme`.

Користувацькі палітри можуть використовувати або звичайні тональні ролі MUI, або інвертовану темну шкалу Prism. Якщо жоден із наданих тонів не є читабельним або колір може бути обчислений лише браузером, Prism використовує `text.primary`. Інвертовані мітки використовують білу поверхню теми та запасний сірий колір тексту. Кольори, що обчислюються браузером, нестандартні фони батьківських елементів і перевизначення `sx` на рівні застосунку все одно потребують перевірки контрастності у фінальному інтерфейсі; розрахунок припускає непрозорий `background.paper` під напівпрозорим заповненням.

Властивість `color` сповіщення перевизначає його зовнішній вигляд; `severity` надалі визначає його значення та іконку. Наприклад, `<Alert severity="warning" color="error">` використовує палітру помилок разом з іконкою попередження. Пояснюйте стан не лише кольором, а й текстом.

## Типографіка {#typography}

Prism визначає три сімейства шрифтів (`typography.fontFamily` у `@omnitron-dev/prism/theme`). `createPrismTheme` залишає типове значення `typography.fontSize` у MUI (`14`) без змін; масштабування кореневого `rem` під час виконання (`12–20` px, за замовчуванням `16`) контролюється через `useSettingsStore` і застосовується до `<html>` компонентом `PrismProvider`:

- **`primary`** (основний текст і UI): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (заголовки `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (код і табличні дані): `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

```typescript
// Key variant defaults from packages/prism/src/theme/typography.ts:
// (MUI's default fontSize: 14 / htmlFontSize: 16 are not overridden here;
//  root 12–20 px scaling is driven by PrismProvider + useSettingsStore.)
// h1: { fontSize: '3rem',    fontWeight: 700, lineHeight: 1.25, letterSpacing: '-0.025em' }
// h2: { fontSize: '2.25rem', fontWeight: 700, lineHeight: 1.25 }
// subtitle1: { fontSize: '1rem',     fontWeight: 500, lineHeight: 1.5 }
// subtitle2: { fontSize: '0.875rem', fontWeight: 500, lineHeight: 1.5 }
// body1:     { fontSize: '1rem',     fontWeight: 400, lineHeight: 1.625 }
// body2:     { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.625 }
// caption:   { fontSize: '0.75rem',  fontWeight: 400, lineHeight: 1.5 }
// overline:  { fontSize: '0.75rem',  fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }
// button:    { fontWeight: 600, textTransform: 'none' }
```

Застосовуйте через `<Typography>` або `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Відступи {#spacing}

`spacing: 8` означає, що `theme.spacing(N) === 8 × N` пікселів. Скорочення в `sx` інтерпретують числа в одиницях відступів:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Угода: використовуйте одиниці відступів (`p: 2`), а не значення в пікселях (`p: '16px'`) — це зберігає узгоджений і керований ритм інтерфейсу.

## Форма та тіні {#shape--shadows}

Задайте базовий радіус за допомогою опції `borderRadius` (число в px) — `createPrismTheme({ borderRadius: 8 })`. У результуючій темі MUI він доступний як `theme.shape.borderRadius`. Для тіней використовується стандартний 25-кроковий кортеж `shadows` із MUI, що генерується функцією `createShadows(primaryColor?, opacityMultiplier?)` (плюс `darkShadow` для темних поверхонь; `PrismTheme` **не** додає об'єкт `customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Використовуйте `<Paper elevation={N}>` або `sx={{ boxShadow: 2 }}`, щоб обрати крок із `theme.shadows`. `@omnitron-dev/prism/theme` також експортує допоміжні функції для кольорів і міксинів, зокрема `generateColorScale`, `invertColorScale`, `getContrastRatio`, `getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`, `PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName` та `syntaxHighlightStyles`.

## Темний режим {#dark-mode}

Prism компілює обидві колірні схеми MUI. Компонент використовує CSS-змінні для кольорів і `theme.applyStyles('dark', styles)` для правил конкретної схеми; йому не слід обирати стилі рендерингу через `theme.palette.mode`.

`PrismProvider` підтримує три явні моделі володіння режимом:

| Власник | Конфігурація провайдера | Оновлення налаштування |
| --- | --- | --- |
| Налаштування застосунку | Без пропів режиму | `usePrismContext().setMode()` або сховище налаштувань |
| Батьківський компонент | `mode` і `onModeChange` | Батьківський компонент оновлює контрольований проп |
| Налаштування сайту | `modeStorageKey` і необов'язковий `defaultMode` | `usePrismContext().setMode()`; нативний MUI зберігає та синхронізує його |

Не поєднуйте `mode` із `modeStorageKey`. Контрольований вибір ніколи не записує значення до глобального сховища налаштувань Prism. Вибране налаштування має значення `light`, `dark` або `system`; `theme.palette.mode` — це обчислена палітра. `toggleMode()` обирає протилежну обчислену палітру, тоді як `setMode('system')` відновлює відстеження системної теми.

```tsx
import { PrismProvider, usePrismContext } from '@omnitron-dev/prism/core';
import { IconButton } from '@omnitron-dev/prism/ui';
import { ThemeModeIcon } from '@omnitron-dev/prism/icons';

function ModeToggle() {
  const { settings, toggleMode } = usePrismContext();
  return (
    <IconButton aria-label="Switch colour theme" onClick={toggleMode}>
      <ThemeModeIcon mode={settings.mode} />
    </IconButton>
  );
}

export function App() {
  return <PrismProvider><ModeToggle /></PrismProvider>;
}
```

### Попередній перегляд змін перед збереженням {#preview-before-saving}

`PrismProvider` приймає проп `appearance` для форм, де користувач хоче побачити зміну кольору, контрасту, пресета або розміру шрифту перед тим, як натиснути **Зберегти**. Зберігайте чернетку у формі. Передавайте лише ті поля, які переглядаються, а `mode` передавайте окремо під час попереднього перегляду світлого чи темного режиму. **Скасувати** очищає чернетку та відновлює збережене оформлення. Перезавантаження сторінки також скидає чернетку.

Щоб зберегти віддалене налаштування, дочекайтеся, доки сервер прийме чернетку, а потім застосуйте підтверджені значення через `useSettingsStore.getState().updateSettings(values)`. Якщо збереження не вдалося, збережіть чернетку для повторної спроби. [Реалізація провайдера](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/prism/src/core/provider-root.tsx)

### Фіксований LTR-провайдер без RTL-пакета (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Застосунки з напрямком письма зліва направо, яким не потрібне перемикання на RTL під час виконання, можуть імпортувати `PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`, `createPrismSsrThemeScope`, `PrismContext` та `usePrismContext` із `@omnitron-dev/prism/core/ltr` замість `@omnitron-dev/prism/core`. Точка входу LTR використовує той самий кеш Emotion, палітри, базові стилі та локалізацію без імпорту `stylis-plugin-rtl`:

- `features.rtl` примусово встановлюється в `false`, а `theme.direction` залишається `'ltr'`.
- `defaultSettings.direction` ігнорується, а `setDirection()` стає порожньою операцією (no-op), залишаючи будь-яке раніше збережене в сховищі RTL-налаштування недоторканим замість його перезапису.
- Імпортуйте `@omnitron-dev/prism/core/ltr` узгоджено в серверних і клієнтських точках входу; імпорт повної точки входу `@omnitron-dev/prism/core` будь-де в тому самому бандлі знову підтягне `stylis-plugin-rtl`.

### Запобігання миготінню неправильної теми (SSR) {#flash-of-wrong-theme-prevention-ssr}

Використовуйте однакову конфігурацію `PrismProvider` (`modeStorageKey` і `defaultMode`) у серверному макеті та клієнтському дереві й рендерите `PrismThemeScript` перед видимим вмістом. Він використовує `InitColorSchemeScript` із MUI та фактичний селектор провайдера; не додавайте окрему ініціалізацію сайту, слухач сховища чи CSS-палітру.

```tsx
import { PrismProvider, PrismThemeScript } from '@omnitron-dev/prism/core';
import type { ReactNode } from 'react';

export function SiteTheme({ children }: { children: ReactNode }) {
  return (
    <PrismProvider modeStorageKey="site-theme" defaultMode="system">
      <PrismThemeScript modeStorageKey="site-theme" defaultMode="system" />
      {children}
    </PrismProvider>
  );
}
```

Обидві палітри присутні у статичному HTML. Невеликий початковий скрипт обирає збережене налаштування ще до завантаження React. Явно вказане значення за замовчуванням `system` також генерує запасне медіаправило CSS для читачів без JavaScript або доступу до сховища. Явні налаштування світлого/темного режиму та примусові режими мають вищий пріоритет. Скрипт приймає CSP `nonce`; якщо він рендериться поза провайдером, передайте відповідний `attribute`.

У рендерері зі збиранням стилів, такому як Lumen, Prism також надає низькопріоритетне правило полотна для стандартного класу або селектора data-атрибута. За наявності літерального фону палітри браузер може відмалювати збережений режим ще до надходження зовнішнього CSS. Фон, заданий через CSS-змінну, усе ще потребує свого визначення. Дозвольте той самий nonce у політиках як скриптів, так і стилів. Власні стилі сайту мають вищий пріоритет.

Щоб перевірити перше відмалювання, оберіть Dark на системі, що використовує Light, затримайте зовнішній CSS і перезавантажте сторінку. Перевірте фон документа до виконання першого клієнтського модуля. Повторіть із протилежними налаштуваннями та з вибраним варіантом System.

Для палітри застосунку передайте `themeOverrides={({ mode }) => ({ palette: ... })}`. Фабрика обчислює цей зворотний виклик для **обох** конкретних режимів, і ніколи для `system`. Тримайте спільні визначення типографіки та компонентів незалежними від режиму в цьому зворотному виклику. Стилі компонентів використовують `theme.vars` та `theme.applyStyles()`, завдяки чому їхня початкова серверна й клієнтська розмітка залишається стабільною.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Пресети {#presets}

Попередньо налаштовані палітри для поширених естетик. Оберіть одну за назвою через опцію `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Доступні пресети (`PRESET_NAMES`): `default-light`, `default-dark`, `luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`, `minimal`. Кожен пресет містить парні світлу й темну палітри. Його візуальна ідентичність не замінює обраний режим. Оберіть пресет, а потім накладіть поверх нього `primaryColor`, `borderRadius` і `density`.

## Щільність {#density}

Три рівні щільності регулюють відступи + типографіку + розміри елементів керування:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Таблиці, списки, форми й діалогові вікна реагують автоматично. Корисно для адміністративних інтерфейсів із високою щільністю інформації.

## Міксини {#mixins}

Багаторазові допоміжні стилі (здебільшого функції, що повертають `CSSObject`, який ви розгортаєте в `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Вбудовані міксини (ключі об'єкта `mixins`):

| Міксин | Ефект |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Градієнтне заповнення тексту |
| `bgGradient({ direction, colors, ... })` | Лінійний градієнтний фон |
| `bgBlur({ blur, color })` | Розмиття заднього фону |
| `borderGradient({ color, borderWidth, borderRadius })` | Градієнтна рамка |
| `maxLine({ lines, lineHeight })` | Багаторядкове обрізання з трикрапкою |
| `scrollbarStyles(theme, { autoHide: true })` | Нативна стилізована смуга прокрутки; показ при наведенні/фокусі на точних вказівниках |
| `hideScrollX` / `hideScrollY` | Контейнери з прихованою смугою прокрутки (об'єкти) |

(Окремі допоміжні функції для смуг прокрутки й обрізання тексту також експортуються за іменами: `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Для компактних елементів керування з іконками, де кругла рамка клавіатурного фокусу має обрамляти внутрішню іконку, а не широку область натискання, розгорніть `iconFocusRingProps(options?: IconFocusRingOptions)` з `@omnitron-dev/prism/theme` (або з кореня пакета) на фокусовану кнопку чи посилання та позначте квадратну обгортку іконки атрибутом `data-prism-focus-icon` (або власним `iconSelector`):

```tsx
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { iconFocusRingProps, type IconFocusRingOptions } from '@omnitron-dev/prism/theme';

const ringOptions: IconFocusRingOptions = { offset: 2 };

export function CompactIconAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <ButtonBase aria-label={label} onClick={onClick} {...iconFocusRingProps(ringOptions)}>
      <Box component="span" data-prism-focus-icon sx={{ display: 'inline-flex' }}>
        ★
      </Box>
    </ButtonBase>
  );
}
```

`iconFocusRingProps` повертає `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`. Він переносить круглу рамку `:focus-visible` / `.Mui-focusVisible` на відповідну дочірню іконку через `&:has(...)`, адаптується до `Highlight` у режимі `forced-colors: active`, пригнічує рамку, коли вказівник натискає на вже сфокусований з клавіатури елемент керування, та коректно відступає до стандартної поведінки, якщо `:has()` або селектор іконки відсутні.

## Перевизначення теми компонентів {#components-theme-overrides}

Передавайте сирі перевизначення компонентів MUI через опцію `overrides`:

```typescript
createPrismTheme({
  overrides: {
    components: {
      MuiButton: {
        defaultProps:  { variant: 'contained', size: 'medium' },
        styleOverrides: {
          root: { borderRadius: 8, textTransform: 'none' },
        },
      },
      MuiTextField: {
        defaultProps: { variant: 'outlined', size: 'small' },
      },
    },
  },
});
```

Корисно для забезпечення єдиних правил у межах усього проєкту (наприклад, «усі кнопки мають варіант contained, без верхнього регістру»).

## Експорт CSS-змінних {#css-variables-export}

Для компонентів і CSS навколо провайдера Prism використовуйте змінні, які генерує MUI, наприклад `var(--prism-palette-primary-main)`. Вони автоматично слідують за активною колірною схемою та налаштованим префіксом без окремого генератора тем.

`generateCssVariables(theme, config)` проєктує єдину розв'язану палітру в окремий словник змінних для споживачів поза MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Результатом є об'єкт, а не рядок таблиці стилів. У браузері цей API також встановлює проєкцію в документ. Він не надає парних SSR-схем і не замінює `PrismThemeScript`; не запускайте його як другого власника режиму поруч із провайдером.

## Антипатерни {#anti-patterns}

- **Жорстко зашиті hex-кольори в компонентах.** Використовуйте `theme.palette.X` / `sx={{ color: 'primary.main' }}`, щоб темний режим і перемикання тем працювали коректно.
- **`px` усюди.** Використовуйте одиниці інтервалів; відносні `rem` для типографіки.
- **Кілька `<ThemeProvider>` у дереві.** Це призводить до заплутаного успадкування та дублювання правил `CssBaseline`.
- **Покомпонентний `styled()` для одноразових кольорів.** Віддавайте перевагу `sx` для одноразових стилів і `styled()` для повторюваних патернів.
- **Конкуруючі власники режиму.** Оберіть сховище налаштувань, контрольований батьківський компонент або нативне збереження стану вебсайту; не додавайте окремі слухачі сховища чи медіазапитів для кожного сайту.
- **Селектори сусідніх елементів `:not(:first-of-type)` / `:nth-of-type` у `styleOverrides`.** MUI v9 відмовився від застарілого патерну of-type на користь явних класів позиції (`firstButton` / `middleButton` / `lastButton` у `ToggleButtonGroup` та аналогічних тегів в інших згрупованих компонентах). Форма of-type мовчки спрацьовує неправильно, щойно споживачі додають обгорткові елементи або фрагменти; позиційні селектори дочірніх елементів (`:first-child` / `:last-child` / `:nth-child`) є універсальною заміною за відсутності класу позиції.
- **Обгортки `forwardRef` у коді компонентів.** React 19 автоматично передає `ref` через пропси — оголосіть `ref?: Ref<HTMLElement>` в інтерфейсі пропсів і використовуйте його напряму. Жодного `forwardRef` і жодного подальшого `displayName`.

## Спільна айдентика Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

І консоль Omnitron, і цей сайт документації спільно використовують свої токени палітри, перевизначення теми MUI та векторний знак бренду через `@omnitron-dev/prism/identity`:

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';
import {
  omnitronTheme,
  OmnitronBrand,
  OmnitronMark,
  OmnitronSplash,
  omnitronTokens,
  omnitronCssVariables,
} from '@omnitron-dev/prism/identity';
import type { ReactNode } from 'react';

export function BrandedShell({ children }: { children: ReactNode }) {
  return (
    <PrismProvider themeOverrides={omnitronTheme}>
      <OmnitronBrand size={28} />
      <OmnitronMark size={24} state="loading" label="Syncing" />
      {children}
    </PrismProvider>
  );
}
```

| Експорт | Призначення |
| --- | --- |
| `omnitronTheme({ mode })` | Колбек `PrismProvider.themeOverrides`, що повертає парні світлі/темні перевизначення MUI та CSS-змінні `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Необроблені токени кольорів, шрифтів і радіусів та мапа CSS-змінних (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Доступний SVG-знак із підтримкою `state: 'idle' \| 'loading' \| 'success' \| 'error'` (призупиняє анімації поза екраном або за `prefers-reduced-motion`) та парна композиція логотипа й назви бренду |
| `OmnitronSplash` | Повноекранна заставка завантаження, побудована навколо `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Необроблена геометрія SVG-шляхів і статична SVG-розмітка для фавіконок або SSR-оболонок |

## Добірка UI-примітивів — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` — це легковагова точка входу MUI v9 у Prism (118 експортів) для споживачів, яким потрібні тематизовані примітиви без підтягування важких бандлів компонентів: вона експортує `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx` (опційний хелпер перенесення тексту для довгих міток чипів без пробілів зі збереженням нестиснених елементів іконки/аватара/видалення та `minHeight` з урахуванням щільності; залишайте у батьківського елемента `minWidth: 0`), `Scrollbar`, базові поверхні та поля вводу MUI (`Box`, `Stack`, `Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, `Select`, `TextField`, …), а також локалізовані поля вибору дати й часу (`PrismDatePicker`, `PrismTimePicker`, `PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

`Select` і `TextField` (із `select`), експортовані з `@omnitron-dev/prism/ui`, обгортають примітиви MUI так, щоб повторне відкриття випадаючого меню одразу після закриття скидало рухомий фокус на вибраний параметр без повторного монтування поля. Обидві обгортки зберігають `native`, користувацькі `slots.select`, `MenuProps.slots.list` та перевизначення рівня теми `MuiTextField.defaultProps.slots.select` / `MuiMenu.defaultProps.slots.list`.

Перевизначення теми для `Button`, `Chip` та `TextField` масштабуються через `pxToRem` / одиниці `rem` — зокрема розміри шрифтів кнопок, розміри іконок, форми `circle`/`square`, висоти чипів (`minHeight: 'calc(1lh + 2px)'` на кореневому елементі, масштабовані мітки MUI без фіксованих у `px` перевизначень стискання `.MuiChip-labelSmall`/`Medium`), лінійні блоки полів вводу, відступи, поля міток і трансформації вирізу згорнутої контурної мітки — щоб мітки та значення залишалися розбірливими й не обрізалися за 200% розміру тексту в браузері в компактній і стандартній щільності.

## Сімейства іконок застосунку {#application-icon-families}

`PrismIconProvider` із `@omnitron-dev/prism/icons` надає семантичний набір іконок для макетів, редакторів, графів і слотів MUI, включно з порталами (`@omnitron-dev/prism/icons` також експортує `createPrismIcon`, `DuotoneIcon`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon` [слот `themePicker` для кнопок відкриття меню оформлення, окремий від варіантів режиму], `CameraIcon` [слот `camera`] та понад 45 іменованих семантичних іконок, таких як `AddIcon`, `SearchIcon` і `PanelCollapseIcon`). Його проп `icons` приймає частковий `PrismIconSet` і ліниво розв'язує перевизначення для кожного відрендереного слота (валідуючи React-компонент, обгортки `forwardRef`, `memo` та `lazy` без виклику завантажувачів під час SSR); відсутні слоти зберігають іконку батьківського або вбудованого набору. Використовуйте `selectPrismIcons(profile, names)`, щоб вибрати провалідовану підмножину слотів іконок для вибіркового посторінкового бандлінгу (викидає `TypeError` для невідомих слотів або недійсних компонентів), `Record<PrismIconName, PrismIconComponent>` для покриття кожного слота на етапі компіляції та `prismIconNames` для їх переліку. Передані компоненти приймають `SvgIconProps`, передають далі SVG ref і зберігають семантику доступності MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Застосунок самостійно надає та ліцензує свою графіку. Провайдер не завантажує іконки й не замінює відрендерений DOM. Слоти MUI на рівні компонента та явні пропси іконок мають пріоритет; вкладені провайдери успадковують зовнішній набір.

## Дивіться також {#see-also}

- [Каталог компонентів](./components.md) — компоненти, тематизовані через ці токени
- [Макети](./layouts.md) — `<DashboardLayout>` зчитує щільність
- [Каталог хуків](./hooks-catalog.md) — `useSettingsStore`, хуки з підтримкою теми
- [Документація з тематизації MUI v9](https://mui.com/material-ui/customization/theming/) — базова основа
