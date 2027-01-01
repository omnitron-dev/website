---
sidebar_position: 7
id: "uk/frontend/prism/theme"
slug: "/uk/docs/frontend/prism/theme"
title: "Тема"
description: "Палітра, типографіка, тіні, темний режим, пресети."
locale: "uk"
canonicalId: "frontend/prism/theme"
canonicalSha256: "e1d59eadaaad33a4"
---

# Тема {#theme}

Тема Prism — це тема MUI v9 із розширеннями (власні тіні, токени щільності, пресети бренду, перевизначення основного кольору під час виконання). Фабрика `createPrismTheme` створює повноцінно сформовану тему MUI з невеликого набору високорівневих параметрів.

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

> Більшість застосунків ніколи не викликають `createPrismTheme` напряму — `<PrismProvider>`
> автоматично будує тему зі сховища налаштувань. Використовуйте фабрику,
> коли тема потрібна поза React (SSR, Storybook, тести). Щоб не
> додавати до бандла всі каталоги `@mui/material/locale`, передайте конкретний об'єкт MUI
> `Localization` через `<PrismProvider muiLocale={enUS}>` (підтримується в
> `@omnitron-dev/prism/core` і `/core/ltr`, типово `enUS`) або викличте
> `createPrismThemeWithLocale(locale, options)` з `@omnitron-dev/prism/theme`
> (рядковий варіант `createPrismTheme({ locale })` зберігає повний реєстр локалей).

## Палітра {#palette}

`createPrismTheme` не приймає сирий об'єкт MUI `palette`. Натомість ви
обираєте `preset` і (необов'язково) `primaryColor`, а Prism будує
повну палітру — включно зі світлою/темною колірними схемами та варіантами каналів —
за вас. Отриманий `theme.palette` є стандартною палітрою MUI:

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

Щоб задати колір бренду, передайте `primaryColor: '#7c4dff'` — Prism обчислить
світлий/темний відтінки та контрастний текст. Для глибшого налаштування передайте
сирі параметри MUI через опцію `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Семантичні токени кольору {#semantic-colour-tokens}

Уникайте hex-кодів у коді застосунку — використовуйте токени теми:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Завдяки цьому темний режим працює автоматично, а ви можете змінювати оформлення,
не торкаючись коду компонентів.

### Читабельні поверхні статусів {#readable-status-surfaces}

Стандартні й м'які сповіщення, м'які чипи та м'які мітки мають єдину політику
контрастності. Prism порівнює тони семантичного кольору з їхньою напівпрозорою
заливкою, накладеною поверх `background.paper`, і вибирає тон із контрастністю не менше
4.5:1, коли він доступний. При цьому зберігається токен кольору та генеруються правила
для обох схем, тож власні префікси CSS-змінних і перемикання між світлою/темною темою
наживо продовжують працювати. Це також охоплює MUI `Alert` і `Chip`, що використовуються
напряму під `PrismProvider` або `createPrismTheme`.

Користувацькі палітри можуть використовувати або звичайні тональні ролі MUI, або інвертовану
темну шкалу Prism. Якщо жоден із наданих тонів не є читабельним або колір може
бути обчислений лише браузером, Prism використовує `text.primary`. Інвертовані мітки
використовують білу поверхню теми та сірий текст як запасний варіант. Для кольорів,
які обчислюються браузером, користувацьких батьківських фонів і перевизначень `sx` у застосунку
все одно потрібно перевіряти контрастність у фінальному інтерфейсі; обчислення передбачає
непрозорий `background.paper` під напівпрозорою заливкою.

Властивість `color` сповіщення перевизначає його вигляд; `severity` надалі визначає його
значення та іконку. Наприклад, `<Alert severity="warning" color="error">`
використовує палітру помилки з іконкою попередження. Пояснюйте стан текстом, а не лише кольором.

## Типографіка {#typography}

Prism визначає три сімейства шрифтів (`typography.fontFamily` у
`@omnitron-dev/prism/theme`) і типово задає `CreatePrismThemeOptions.fontSize`
рівним **`16`** px (обмежено діапазоном `12–20`):

- **`primary`** (основний текст і UI): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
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

`spacing: 8` означає `theme.spacing(N) === 8 × N` пікселів. Скорочений запис
`sx` інтерпретує числа в одиницях відступу:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Домовленість: використовуйте одиницю відступу (`p: 2`), а не піксельні значення
(`p: '16px'`) — це зберігає узгоджений і гнучко налаштовуваний ритм.

## Форма та тіні {#shape--shadows}

Задайте базовий радіус через параметр `borderRadius` (число в px) —
`createPrismTheme({ borderRadius: 8 })`. Він стає доступним як `theme.shape.borderRadius`
у результуючій темі MUI. Тіні використовують стандартний 25-кроковий кортеж MUI `shadows`,
згенерований `createShadows(primaryColor?, opacityMultiplier?)` (плюс
`darkShadow` для темних поверхонь; `PrismTheme` **не** додає об'єкт
`customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Використовуйте `<Paper elevation={N}>` або `sx={{ boxShadow: 2 }}`, щоб обрати крок із
`theme.shadows`. `@omnitron-dev/prism/theme` також експортує допоміжні функції для кольорів
і міксинів, зокрема `generateColorScale`, `invertColorScale`, `getContrastRatio`,
`getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`,
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`,
`syntaxHighlightStyles`, а також ключові кадри анімацій (`spinKeyframes`,
`pulseKeyframes`, `shimmerKeyframes`, `fadeInKeyframes`, `slideUpKeyframes`).

## Темний режим {#dark-mode}

Prism компілює обидві колірні схеми MUI. Компонент використовує CSS-змінні для
кольорів і `theme.applyStyles('dark', styles)` для правил конкретної схеми;
він не повинен обирати стилі для рендерингу через `theme.palette.mode`.

`PrismProvider` підтримує три явні моделі володіння:

| Власник | Конфігурація провайдера | Оновлення налаштування |
| --- | --- | --- |
| Налаштування застосунку | Без пропсів режиму | `usePrismContext().setMode()` або сховище налаштувань |
| Батьківський компонент | `mode` і `onModeChange` | Батьківський компонент оновлює контрольований проп |
| Налаштування вебсайту | `modeStorageKey` і необов'язковий `defaultMode` | `usePrismContext().setMode()`; нативний MUI зберігає та синхронізує його |

Не поєднуйте `mode` із `modeStorageKey`. Контрольований вибір ніколи не записує дані
у глобальне сховище налаштувань Prism. Перевага має значення `light`, `dark` або `system`;
`theme.palette.mode` — це обчислена палітра. `toggleMode()` обирає протилежну
обчислену палітру, тоді як `setMode('system')` відновлює відстеження системного режиму ОС.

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

`PrismProvider` приймає проп `appearance` для форм, де користувач хоче
побачити зміну кольору, контрасту, пресета чи розміру шрифту перед натисканням **Save**. Зберігайте
чернетку у формі. Передавайте лише ті поля, які переглядаються, а `mode` передавайте
окремо під час попереднього перегляду світлої або темної теми. **Cancel** очищає чернетку й
відновлює збережений вигляд. Перезавантаження сторінки також скидає чернетку.

Щоб зберегти віддалене налаштування, дочекайтеся, поки сервер прийме чернетку, а потім
застосуйте підтверджені значення за допомогою `useSettingsStore.getState().updateSettings(values)`.
Якщо збереження не вдалося, залиште чернетку доступною для повторної спроби. [Реалізація провайдера](https://github.com/omnitron-dev/omni/blob/v0.4.46/packages/prism/src/core/provider-root.tsx)

### Фіксований LTR-провайдер без RTL-бандла (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Застосунки з напрямком письма зліва направо, яким не потрібне перемикання на RTL під час виконання, можуть імпортувати
`PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`,
`createPrismSsrThemeScope`, `PrismContext` і `usePrismContext` з
`@omnitron-dev/prism/core/ltr` замість `@omnitron-dev/prism/core`. Точка входу LTR
використовує той самий кеш Emotion, палітри, базові стилі та локалізацію без
імпорту `stylis-plugin-rtl`:

- `features.rtl` примусово встановлено в `false`, а `theme.direction` залишається `'ltr'`.
- `defaultSettings.direction` ігнорується, а `setDirection()` стає порожньою операцією (no-op),
  залишаючи будь-яке раніше збережене налаштування RTL у сховищі недоторканим, а не
  перезаписуючи його.
- Імпортуйте `@omnitron-dev/prism/core/ltr` узгоджено в серверних і клієнтських
  точках входу; імпорт повної точки входу `@omnitron-dev/prism/core` будь-де в тому самому
  бандлі знову підтягне `stylis-plugin-rtl`.

### Запобігання миготінню неправильної теми (SSR) {#flash-of-wrong-theme-prevention-ssr}

Використовуйте ту саму конфігурацію `PrismProvider` (`modeStorageKey` і `defaultMode`)
у серверному макеті та клієнтському дереві й рендерте `PrismThemeScript` перед
видимим вмістом. Він використовує `InitColorSchemeScript` від MUI та фактичний селектор
провайдера; не додавайте окрему початкову ініціалізацію сайту, слухача сховища чи CSS-палітру.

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

Обидві палітри присутні у статичному HTML. Невеликий початковий скрипт обирає
збережене налаштування до завантаження React. Явне типове значення `system` також генерує
запасний варіант на основі CSS media для читача без JavaScript або доступу до сховища. Явні
налаштування light/dark і примусові режими мають пріоритет. Скрипт приймає CSP
`nonce`; при рендерингу поза провайдером передайте відповідний `attribute`.

У збиральному рендерері, такому як Lumen, Prism також надає низькопріоритетне
правило canvas для стандартного селектора класу або data-атрибута. За наявності літерального
фону палітри браузер може відмалювати збережений режим ще до завантаження зовнішнього CSS.
Фон, виражений через CSS-змінну, все одно потребує її визначення.
Дозвольте однаковий nonce у політиках як для скриптів, так і для стилів. Власні стилі
сайту мають пріоритет.

Щоб перевірити перше відмалювання, оберіть Dark на системі, що використовує Light, затримайте зовнішній CSS
і перезавантажте сторінку. Перевірте фон документа до запуску першого клієнтського модуля.
Повторіть із протилежними налаштуваннями та з обраним System.

Для палітри застосунку передайте `themeOverrides={({ mode }) => ({ palette: ... })}`.
Фабрика обчислює цей зворотний виклик для **обох** конкретних режимів і ніколи для `system`.
Тримайте спільні визначення типографіки та компонентів незалежними від режиму в цьому зворотному виклику.
Стилі компонентів використовують `theme.vars` і `theme.applyStyles()`, щоб їхня початкова
серверна та клієнтська розмітка залишалася стабільною.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Пресети {#presets}

Попередньо налаштовані палітри для поширених стилістик. Оберіть одну за назвою через
параметр `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Доступні пресети (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Кожен пресет надає парні світлу й темну палітри. Його візуальна
айдентика не замінює обраний режим. Оберіть пресет, а потім накладіть поверх нього
`primaryColor`, `borderRadius` і `density`.

## Щільність {#density}

Три рівні щільності регулюють відступи, типографіку та розміри елементів керування:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Таблиці, списки, форми й діалоги реагують автоматично. Корисно для
інформаційно насичених адміністративних інтерфейсів.

## Міксини {#mixins}

Допоміжні стилі для повторного використання (здебільшого це функції, що повертають `CSSObject`, який ви
розгортаєте в `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Вбудовані міксини (ключі об'єкта `mixins`):

| Міксин | Ефект |
| ----- | ----- |
| `textGradient(direction, ...colors)` | Градієнтна заливка тексту |
| `bgGradient({ direction, colors, ... })` | Лінійний градієнтний фон |
| `bgBlur({ blur, color })` | Розмиття фону за елементом |
| `borderGradient({ color, borderWidth, borderRadius })` | Градієнтна рамка |
| `maxLine({ lines, lineHeight })` | Багаторядкове обрізання тексту з трикрапкою |
| `scrollbarStyles(theme, { autoHide: true })` | Нативна смуга прокрутки в стилі теми; поява при наведенні/фокусі на точних вказівниках |
| `hideScrollX` / `hideScrollY` | Контейнери з прихованою смугою прокрутки (об'єкти) |

(Окремі допоміжні утиліти для смуг прокрутки/обрізання тексту також експортуються за іменем:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Для компактних елементів керування з іконкою, де круглий контур фокусу клавіатури має
обрамляти внутрішню іконку, а не широку область натискання, розгорніть
`iconFocusRingProps(options?: IconFocusRingOptions)` з
`@omnitron-dev/prism/theme` (або кореня пакета) на кнопку або посилання, що отримує фокус,
і позначте квадратну обгортку іконки атрибутом `data-prism-focus-icon` (або власним
`iconSelector`):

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

`iconFocusRingProps` повертає `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`.
Він переносить круглий контур `:focus-visible` / `.Mui-focusVisible` на
відповідну дочірню іконку через `&:has(...)`, адаптується до `Highlight` у режимі
`forced-colors: active`, пригнічує контур, коли вказівник натискає на елемент керування,
який уже має фокус клавіатури, і коректно відступає, коли `:has()` або селектор іконки
відсутні.

## Перевизначення теми компонентів {#components-theme-overrides}

Передавайте сирі перевизначення компонентів MUI через параметр `overrides`:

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

Корисно для закріплення загальнопроєктних домовленостей (наприклад, «усі
кнопки мають варіант contained і без великих літер»).

## Експорт CSS-змінних {#css-variables-export}

Для компонентів і CSS навколо провайдера Prism використовуйте змінні, які
генерує MUI, наприклад `var(--prism-palette-primary-main)`. Вони підлаштовуються
під активну колірну схему та налаштований префікс без окремого генератора теми.

`generateCssVariables(theme, config)` проєктує єдину обчислену палітру в
окремий словник змінних для споживачів, які не використовують MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Результатом є об’єкт, а не рядок таблиці стилів. У браузері цей API також
встановлює проєкцію в документ. Він не надає парних SSR-схем і не замінює
`PrismThemeScript`; не запускайте його як другого власника режиму поруч із
провайдером.

## Антипатерни {#anti-patterns}

- **Жорстко задані hex-кольори в компонентах.** Використовуйте
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`, щоб працювали темний
  режим і перемикання тем.
- **`px` усюди.** Використовуйте одиниці відступів; для типографіки — відносні
  `rem`.
- **Кілька `<ThemeProvider>` у дереві.** Це призводить до плутанини в
  успадкуванні та дублювання правил `CssBaseline`.
- **Виклик `styled()` для кожного компонента заради одноразових кольорів.** Для
  одноразових стилів краще використовувати `sx`; `styled()` — для повторюваних
  патернів.
- **Конкуруючі власники режиму.** Оберіть сховище налаштувань, контрольований
  батьківський компонент або вбудоване збереження стану вебсайту; не додавайте
  окремих слухачів сховища чи медіазапитів для кожного сайту.
- **Селектори сусідніх елементів `:not(:first-of-type)` / `:nth-of-type` у
  `styleOverrides`.** MUI v9 відмовився від застарілого патерну `of-type` на
  користь явних класів позиції (`firstButton` / `middleButton` / `lastButton` у
  `ToggleButtonGroup` та аналогічних маркерів в інших згрупованих компонентах).
  Форма `of-type` непомітно дає збій, щойно споживачі додають обгорткові елементи
  або фрагменти; позиція дочірнього елемента (`:first-child` / `:last-child` /
  `:nth-child`) є універсальною заміною, коли класу позиції немає.
- **Обгортки `forwardRef` у коді компонентів.** React 19 передає `ref` через
  пропси автоматично — оголосіть `ref?: Ref<HTMLElement>` в інтерфейсі пропсів
  і використовуйте його напряму. Без `forwardRef` і без додаткового
  налаштування `displayName`.

## Спільна айдентика Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

І Omnitron Console, і цей сайт документації спільно використовують токени
палітри, перевизначення теми MUI та векторний знак бренду через
`@omnitron-dev/prism/identity`:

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
| `omnitronTheme({ mode })` | Колбек `PrismProvider.themeOverrides`, що повертає парні світле й темне перевизначення MUI та CSS-змінні `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Необроблені токени кольорів, шрифтів і радіусів та мапа CSS-змінних (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Доступний SVG-знак із підтримкою `state: 'idle' \| 'loading' \| 'success' \| 'error'` (призупиняє анімації поза екраном або за `prefers-reduced-motion`) та парний фірмовий блок бренду |
| `OmnitronSplash` | Заставка завантаження на всю поверхню, побудована навколо `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Сира геометрія SVG-шляхів і статична SVG-розмітка для фавіконок або SSR-оболонок |

## Добірка UI-примітивів — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` — це легковагова точка входу Prism для MUI v9 (118
експортів) для споживачів, яким потрібні тематизовані примітиви без підтягування
важких бандлів компонентів: вона експортує `PrismThemeProvider`, `useTheme`,
`useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`
(опційний хелпер для перенесення рядків у довгих мітках чипів без пробілів, який
зберігає іконку, аватар і кнопку видалення нестиснутими та враховує щільність
для `minHeight`; залишайте в батьківського елемента `minWidth: 0`), `Scrollbar`,
базові поверхні й поля вводу MUI (`Box`, `Stack`, `Paper`, `Button`,
`IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, …), а також локалізовані
поля вибору дати й часу (`PrismDatePicker`, `PrismTimePicker`,
`PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

## Сімейства іконок застосунку {#application-icon-families}

`PrismIconProvider` із `@omnitron-dev/prism/icons` надає семантичний набір іконок
для макетів, редакторів, графів і слотів MUI, включно з порталами
(`@omnitron-dev/prism/icons` також експортує `createPrismIcon`, `DuotoneIcon`,
`selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon` [слот `themePicker` для
кнопок відкриття меню оформлення, окремий від варіантів режиму], `CameraIcon`
[слот `camera`], а також понад 45 іменованих семантичних іконок, як-от `AddIcon`,
`SearchIcon` і `PanelCollapseIcon`). Його проп `icons` приймає частковий
`PrismIconSet` і ліниво розв’язує перевизначення для кожного відрендереного
слоту (перевіряючи React-компоненти, обгортки `forwardRef`, `memo` та `lazy` без
виклику завантажувачів під час SSR); відсутні слоти зберігають батьківську або
вбудовану іконку. Використовуйте `selectPrismIcons(profile, names)`, щоб вибрати
перевірену підмножину слотів іконок для вибіркового збирання на рівні сторінки
(викидає `TypeError` у разі невідомих слотів або некоректних компонентів),
`Record<PrismIconName, PrismIconComponent>` — для перевірки покриття кожного
слоту на етапі компіляції, а `prismIconNames` — для їх переліку. Передані
компоненти приймають `SvgIconProps`, передають далі SVG `ref` і зберігають
семантику доступності MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Застосунок надає та ліцензує власну графіку. Провайдер не завантажує іконки
через мережу й не замінює відрендерений DOM. Слоти MUI на рівні компонента та
явні пропси іконок мають пріоритет; вкладені провайдери успадковують зовнішній
набір.

## Див. також {#see-also}

- [Каталог компонентів](./components.md) — компоненти, тематизовані за допомогою цих токенів
- [Макети](./layouts.md) — `<DashboardLayout>` зчитує щільність
- [Каталог хуків](./hooks-catalog.md) — `useSettingsStore`, хуки з урахуванням теми
- [Документація з тематизації MUI v9](https://mui.com/material-ui/customization/theming/) — базова основа
