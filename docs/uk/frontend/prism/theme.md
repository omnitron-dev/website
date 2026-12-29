---
sidebar_position: 7
id: "uk/frontend/prism/theme"
slug: "/uk/docs/frontend/prism/theme"
title: "Тема"
description: "Палітра, типографіка, тіні, темний режим, пресети."
locale: "uk"
canonicalId: "frontend/prism/theme"
canonicalSha256: "3c4a18414827e790"
---

# Тема {#theme}

Тема Prism — це тема MUI v9 з розширеннями (власні тіні, токени щільності, брендові пресети, перевизначення основного кольору під час виконання). Фабрика `createPrismTheme` створює повноцінну тему MUI на основі невеликого набору високорівневих параметрів.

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

> Більшість застосунків ніколи не викликають `createPrismTheme` напряму — `<PrismProvider>` самостійно формує тему зі сховища налаштувань. Використовуйте фабрику, коли тема потрібна поза межами React (SSR, Storybook, тести).

## Палітра {#palette}

`createPrismTheme` не приймає сирий об’єкт `palette` з MUI. Натомість ви обираєте `preset` і (за бажанням) `primaryColor`, а Prism автоматично формує повну палітру — включно зі світлою/темною колірними схемами та канальними варіантами. Результуюча `theme.palette` є стандартною палітрою MUI:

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

Щоб задати брендовий колір, передайте `primaryColor: '#7c4dff'` — Prism автоматично обчислить світлий/темний відтінки та контрастний колір тексту. Для глибшої кастомізації передавайте сирі параметри MUI через опцію `overrides` (`createPrismTheme({ overrides: { palette: { … } } })`).

### Семантичні колірні токени {#semantic-colour-tokens}

Уникайте hex-кодів у коді застосунку — використовуйте токени теми:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Це забезпечує автоматичну роботу темного режиму та дозволяє змінювати оформлення, не торкаючись коду компонентів.

### Читабельні поверхні станів {#readable-status-surfaces}

Стандартні та м’які сповіщення, м’які чипи й м’які мітки використовують єдину політику контрастності. Prism порівнює семантичні колірні тони з їхнім напівпрозорим заповненням, накладеним на `background.paper`, та за наявності обирає тон із контрастом щонайменше 4.5:1. Він зберігає колірний токен і генерує правила для обох схем, тож користувацькі префікси CSS-змінних і миттєве перемикання між світлою й темною темами продовжують працювати. Це також охоплює компоненти MUI `Alert` і `Chip`, які використовуються напряму всередині `PrismProvider` або `createPrismTheme`.

Користувацькі палітри можуть використовувати як звичайні тональні ролі MUI, так і інвертовану темну шкалу Prism. Якщо жоден із наданих тонів не є читабельним або колір може бути обчислений лише браузером, Prism використовує `text.primary`. Інвертовані мітки використовують білу поверхню теми та сірий резервний текст. Кольори, що обчислюються браузером, власні фони батьківських елементів і перевизначення `sx` у застосунку все одно потребують перевірки контрастності у фінальному інтерфейсі; обчислення виходять із припущення, що під напівпрозорим заповненням міститься непрозорий `background.paper`.

Властивість `color` у сповіщенні перевизначає його зовнішній вигляд; `severity` і надалі визначає його зміст та іконку. Наприклад, `<Alert severity="warning" color="error">` використовує палітру помилки разом з іконкою попередження. Пояснюйте стан не лише кольором, а й текстом.

## Типографіка {#typography}

Prism визначає три сімейства шрифтів (`typography.fontFamily` у `@omnitron-dev/prism/theme`) і встановлює значення за замовчуванням для `CreatePrismThemeOptions.fontSize` на рівні **`16`** px (обмежено діапазоном `12–20`):

- **`primary`** (основний текст та інтерфейс): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (заголовки `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (код і табличні дані): `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

```typescript
// Key defaults from packages/prism/src/theme/typography.ts:
// fontSize: 16 (base px), htmlFontSize: 16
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

`spacing: 8` означає `theme.spacing(N) === 8 × N` пікселів. Скорочення `sx` інтерпретують числа в одиницях відступів:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Правило: використовуйте одиниці відступів (`p: 2`), а не піксельні значення (`p: '16px'`) — це зберігає узгоджений та гнучкий візуальний ритм.

## Форма та тіні {#shape--shadows}

Задайте базовий радіус закругленості через опцію `borderRadius` (число в пікселях) — `createPrismTheme({ borderRadius: 8 })`. Він стає доступним як `theme.shape.borderRadius` у результуючій темі MUI. Для тіней використовується стандартний 25-кроковий кортеж `shadows` з MUI, згенерований за допомогою `createShadows(primaryColor?, opacityMultiplier?)` (а також `darkShadow` для темних поверхонь; `PrismTheme` **не** додає об’єкт `customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Використовуйте `<Paper elevation={N}>` або `sx={{ boxShadow: 2 }}`, щоб обрати крок із `theme.shadows`. `@omnitron-dev/prism/theme` також експортує допоміжні функції для роботи з кольорами та міксинами, зокрема `generateColorScale`, `invertColorScale`, `getContrastRatio`, `getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`, `PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`, `syntaxHighlightStyles`, а також ключові кадри анімації (`spinKeyframes`, `pulseKeyframes`, `shimmerKeyframes`, `fadeInKeyframes`, `slideUpKeyframes`).

## Темний режим {#dark-mode}

Prism компілює обидві колірні схеми MUI. Компонент використовує CSS-змінні для кольорів і `theme.applyStyles('dark', styles)` для правил конкретної схеми; він не повинен обирати стилі рендерингу через `theme.palette.mode`.

`PrismProvider` підтримує три явні моделі керування режимом:

| Власник | Конфігурація провайдера | Оновлення налаштування |
| --- | --- | --- |
| Налаштування застосунку | Без пропів режиму | `usePrismContext().setMode()` або сховище налаштувань |
| Батьківський компонент | `mode` та `onModeChange` | Батьківський компонент оновлює контрольований проп |
| Налаштування вебсайту | `modeStorageKey` і необов’язковий `defaultMode` | `usePrismContext().setMode()`; нативний MUI зберігає та синхронізує його |

Не поєднуйте `mode` з `modeStorageKey`. Контрольований вибір ніколи не записує зміни до глобального сховища налаштувань Prism. Параметр вибору має значення `light`, `dark` або `system`; `theme.palette.mode` — це обчислена палітра. `toggleMode()` обирає протилежну обчислену палітру, тоді як `setMode('system')` відновлює відстеження системної теми.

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

`PrismProvider` приймає проп `appearance` для форм, де користувач хоче переглянути зміну кольору, контрасту, пресета або розміру шрифту перед тим, як натиснути **Зберегти**. Зберігайте чернетку у формі. Передавайте лише поля, які переглядаються, і передавайте `mode` окремо під час попереднього перегляду світлого чи темного режиму. **Скасувати** очищає чернетку та відновлює збережений вигляд. Перезавантаження сторінки також скидає чернетку.

Щоб зберегти віддалене налаштування, дочекайтеся підтвердження чернетки сервером, а потім застосуйте підтверджені значення за допомогою `useSettingsStore.getState().updateSettings(values)`. Якщо збереження завершилося помилкою, залиште чернетку доступною для повторної спроби. [Реалізація провайдера](https://github.com/omnitron-dev/omni/blob/v0.4.43/packages/prism/src/core/provider-root.tsx)

### Провайдер із фіксованим LTR без RTL-бандла (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Застосунки з напрямком письма зліва направо (LTR), яким не потрібне перемикання на RTL під час виконання, можуть імпортувати `PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`, `createPrismSsrThemeScope`, `PrismContext` та `usePrismContext` із `@omnitron-dev/prism/core/ltr` замість `@omnitron-dev/prism/core`. Точка входу LTR використовує той самий кеш Emotion, палітри, базові стилі та локалізацію, не імпортуючи `stylis-plugin-rtl`:

- `features.rtl` примусово встановлюється в `false`, а `theme.direction` залишається `'ltr'`.
- `defaultSettings.direction` ігнорується, а `setDirection()` стає порожньою операцією (no-op), залишаючи будь-яке раніше збережене налаштування RTL у сховищі недоторканим замість того, щоб перезаписувати його.
- Імпортуйте `@omnitron-dev/prism/core/ltr` узгоджено як у серверних, так і в клієнтських точках входу; імпорт повної точки входу `@omnitron-dev/prism/core` будь-де в тому самому бандлі знову підтягне `stylis-plugin-rtl`.

### Запобігання миготінню неправильної теми (SSR) {#flash-of-wrong-theme-prevention-ssr}

Використовуйте ту саму конфігурацію `PrismProvider` (`modeStorageKey` і `defaultMode`) у серверному макеті та клієнтському дереві, а також рендерте `PrismThemeScript` перед видимим вмістом. Він використовує `InitColorSchemeScript` з MUI та фактичний селектор провайдера; не додавайте окрему початкову ініціалізацію сайту, слухач сховища чи CSS-палітру.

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

Обидві палітри присутні у статичному HTML. Невеликий початковий скрипт обирає збережене налаштування ще до завантаження React. Явно задане значення за замовчуванням `system` також генерує резервне CSS-правило на основі медіазапиту для читача без JavaScript або доступу до сховища. Явні світлі/темні налаштування та примусові режими мають пріоритет. Скрипт приймає CSP `nonce`; під час рендерингу поза провайдером передайте відповідний `attribute`.

У рендерері зі збором стилів, такому як Lumen, Prism також надає низькопріоритетне правило фону полотна для стандартного класу або селектора data-атрибута. За наявності літерального фону палітри браузер може відмалювати збережений режим ще до завантаження зовнішнього CSS. Фон, заданий як CSS-змінна, усе одно потребує свого визначення. Дозвольте той самий nonce у політиках як для скриптів, так і для стилів. Власні стилі сайту мають вищий пріоритет.

Щоб перевірити перше відмальовування, оберіть темний режим у системі зі світлою темою, затримайте завантаження зовнішнього CSS і перезавантажте сторінку. Перевірте фон документа до запуску першого клієнтського модуля. Повторіть перевірку зі зворотними налаштуваннями та з обраним режимом System.

Для палітри застосунку передайте `themeOverrides={({ mode }) => ({ palette: ... })}`. Фабрика обчислює цей зворотний виклик для **обох** конкретних режимів, і ніколи для `system`. Залишайте спільну типографіку та визначення компонентів незалежними від режиму цього зворотного виклику. Стилі компонентів використовують `theme.vars` і `theme.applyStyles()`, завдяки чому їхня початкова серверна та клієнтська розмітка залишається стабільною.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Пресети {#presets}

Попередньо налаштовані палітри для поширених стилів оформлення. Оберіть одну за назвою через опцію `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Доступні пресети (`PRESET_NAMES`): `default-light`, `default-dark`, `luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`, `minimal`. Кожен пресет надає парні світлу й темну палітри. Його візуальна ідентичність не замінює обраний режим. Оберіть пресет, а потім налаштуйте поверх нього `primaryColor`, `borderRadius` і `density`.

## Щільність {#density}

Три рівні щільності регулюють відступи, типографіку та розміри елементів керування:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Таблиці, списки, форми й діалогові вікна підлаштовуються автоматично. Це корисно для насичених інформацією адміністративних інтерфейсів.

## Міксини {#mixins}

Багаторазові допоміжні функції стилів (більшість із них — функції, що повертають `CSSObject`, який можна розгорнути в `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Вбудовані міксини (ключі в об’єкті `mixins`):

| Міксин | Ефект |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Градієнтне заповнення тексту |
| `bgGradient({ direction, colors, ... })` | Лінійний градієнтний фон |
| `bgBlur({ blur, color })` | Розмиття фону (backdrop blur) |
| `borderGradient({ color, borderWidth, borderRadius })` | Градієнтна рамка |
| `maxLine({ lines, lineHeight })` | Багаторядкове обрізання тексту з трикрапкою |
| `scrollbarStyles(theme, { autoHide: true })` | Нативна смуга прокрутки у стилі теми; поява при наведенні або фокусі на точних вказівниках |
| `hideScrollX` / `hideScrollY` | Контейнери з прихованою смугою прокрутки (об’єкти) |

(Окремі допоміжні функції для смуг прокрутки та обрізання тексту також експортуються поіменно: `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Для компактних елементів керування з іконками, де круглий контур фокуса клавіатури має обрамляти внутрішню іконку, а не широку область натискання, розгорніть `iconFocusRingProps(options?: IconFocusRingOptions)` із `@omnitron-dev/prism/theme` (або з кореня пакета) на фокусовану кнопку чи посилання та позначте квадратну обгортку іконки атрибутом `data-prism-focus-icon` (або власним селектором `iconSelector`):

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

`iconFocusRingProps` повертає `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`. Вона переносить круглий контур `:focus-visible` / `.Mui-focusVisible` на відповідну дочірню іконку через `&:has(...)`, адаптується до `Highlight` у режимі `forced-colors: active`, приховує контур при кліку вказівником по елементу, що вже має фокус із клавіатури, і коректно відкатується до резервної поведінки, якщо `:has()` або селектор іконки відсутні.

## Перевизначення теми для компонентів {#components-theme-overrides}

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

Корисно для закріплення єдиних правил у межах усього проєкту (наприклад, «усі кнопки — залиті, без верхнього регістру»).

## Експорт CSS-змінних {#css-variables-export}

Для компонентів і CSS навколо провайдера Prism використовуйте змінні, які генерує MUI, наприклад `var(--prism-palette-primary-main)`. Вони відповідають активній колірній схемі та налаштованому префіксу без потреби в іншому генераторі тем.

`generateCssVariables(theme, config)` проєктує одну обчислену палітру в окремий словник змінних для споживачів поза MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Результатом є об’єкт, а не рядок таблиці стилів. У браузері цей API також встановлює проєкцію в документ. Він не надає парних SSR-схем і не замінює `PrismThemeScript`; не запускайте його як другого власника режиму поряд із провайдером.

## Антипатерни {#anti-patterns}

- **Жорстко задані hex-кольори в компонентах.** Використовуйте
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`, щоб працювали темний
  режим і перемикання тем.
- **`px` усюди.** Використовуйте одиниці відступів; відносні `rem` — для
  типографіки.
- **Кілька `<ThemeProvider>` у дереві.** Це заплутує
  успадкування й дублює правила `CssBaseline`.
- **Окремі `styled()` для кожного компонента задля одноразових кольорів.** Для одноразових стилів краще використовувати `sx`; `styled()` — для повторюваних патернів.
- **Конкуруючі власники режиму.** Оберіть сховище налаштувань, контрольований батьківський компонент
  або нативне збереження для вебсайту; не додавайте окремі слухачі сховища чи медіазапитів для кожного сайту.
- **Селектори сусідів `:not(:first-of-type)` / `:nth-of-type`
  у `styleOverrides`.** У MUI v9 відмовилися від застарілого патерну of-type
  на користь явних класів позиції
  (`firstButton` / `middleButton` / `lastButton` у
  `ToggleButtonGroup`, подібних тегів в інших згрупованих
  компонентах). Форма of-type непомітно дає збій, щойно
  споживачі додають елементи-обгортки або фрагменти; позиція дочірнього елемента
  (`:first-child` / `:last-child` / `:nth-child`) є
  універсальною заміною, коли класу позиції немає.
- **Обгортки `forwardRef` у коді компонентів.** React 19
  автоматично передає `ref` через пропси — оголосіть
  `ref?: Ref<HTMLElement>` в інтерфейсі пропсів і використовуйте
  його напряму. Без `forwardRef` і без подальшого `displayName`.

## Спільна айдентика Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

І Omnitron Console, і цей сайт документації спільно використовують свої токени палітри,
перевизначення теми MUI та векторний знак бренду через `@omnitron-dev/prism/identity`:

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
| `omnitronTokens` / `omnitronCssVariables(mode)` | Сирі токени кольорів, шрифтів і радіусів, а також мапа CSS-змінних (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Доступний SVG-знак із підтримкою `state: 'idle' \| 'loading' \| 'success' \| 'error'` (зупиняє анімації поза екраном або за `prefers-reduced-motion`) і парне брендове поєднання знака з назвою |
| `OmnitronSplash` | Повноекранна заставка завантаження, побудована навколо `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Сира геометрія SVG-контурів і статична SVG-розмітка для фавіконок або SSR-оболонок |

## Підібрані UI-примітиви — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` — це легковагова точка входу MUI v9 у Prism (116
експортів) для споживачів, яким потрібні тематизовані примітиви без підтягування важких
бандлів компонентів: вона експортує `PrismThemeProvider`, `useTheme`, `useMediaQuery`,
`PrismIconProvider`, `Scrollbar`, базові поверхні та поля введення MUI (`Box`, `Stack`,
`Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, …),
а також локалізовані поля вибору дати й часу (`PrismDatePicker`, `PrismTimePicker`,
`PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

## Сімейства іконок застосунку {#application-icon-families}

`PrismIconProvider` з `@omnitron-dev/prism/icons` надає семантичний набір іконок
для макетів, редакторів, графів і слотів MUI, включно з порталами (`@omnitron-dev/prism/icons`
також експортує `createPrismIcon`, `DuotoneIcon` і понад 45 іменованих семантичних іконок, таких як
`AddIcon`, `SearchIcon` і `PanelCollapseIcon`). Його проп `icons`
приймає частковий `PrismIconSet`; відсутні слоти зберігають батьківську або вбудовану іконку.
Використовуйте `Record<PrismIconName, PrismIconComponent>` для перевірки покриття кожного
слота на етапі компіляції та `prismIconNames` для їх переліку. Передані компоненти приймають
`SvgIconProps`, передають SVG ref і зберігають семантику доступності MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Застосунок самостійно постачає та ліцензує свою графіку. Провайдер не завантажує
іконки й не замінює відрендерений DOM. Слоти MUI на рівні компонента та явні пропси іконок
мають пріоритет; вкладені провайдери успадковують зовнішній набір.

## Див. також {#see-also}

- [Каталог компонентів](./components.md) — компоненти, стилізовані за допомогою цих токенів
- [Макети](./layouts.md) — `<DashboardLayout>` зчитує щільність
- [Каталог хуків](./hooks-catalog.md) — `useSettingsStore`, хуки з підтримкою теми
- [Документація з тем MUI v9](https://mui.com/material-ui/customization/theming/) — базова основа
