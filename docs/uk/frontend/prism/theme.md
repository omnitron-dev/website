---
sidebar_position: 7
id: "uk/frontend/prism/theme"
slug: "/uk/docs/frontend/prism/theme"
title: "Тема"
description: "Палітра, типографіка, тіні, темний режим, пресети."
locale: "uk"
canonicalId: "frontend/prism/theme"
canonicalSha256: "f22ea63bcdecddf8"
---

# Тема {#theme}

Тема Prism — це тема MUI v9 з розширеннями (власні тіні,
токени щільності, брендові пресети, перевизначення основного кольору під час виконання).
Фабрика `createPrismTheme` створює повноцінну тему MUI на основі
невеликого набору високорівневих параметрів.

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
> створює тему для вас зі сховища налаштувань. Використовуйте фабрику,
> коли тема потрібна поза React (SSR, Storybook, тести).

## Палітра {#palette}

`createPrismTheme` не приймає сирий об'єкт MUI `palette`. Натомість ви
обираєте `preset` і (необов'язково) `primaryColor`, а Prism створює для вас
повну палітру — включно зі світлою/темною колірними схемами та варіантами каналів.
Отримана `theme.palette` є стандартною палітрою MUI:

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
світлі/темні відтінки та контрастний текст. Для глибшого налаштування передайте
сирі параметри MUI через опцію `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Семантичні токени кольору {#semantic-colour-tokens}

Уникайте hex-кодів у коді застосунку — використовуйте токени теми:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Завдяки цьому темний режим працює автоматично, і ви можете змінювати оформлення,
не торкаючись коду компонентів.

### Читабельні поверхні статусу {#readable-status-surfaces}

Стандартні та м'які сповіщення (`Alert`), м'які чипи (`Chip`) і м'які мітки мають єдину політику
контрастності. Prism порівнює семантичні колірні тони з їхнім напівпрозорим
заповненням, накладеним поверх `background.paper`, обираючи тон із контрастом щонайменше
4.5:1, коли він доступний. Він зберігає токен кольору та генерує правила для обох
схем, тож користувацькі префікси CSS-змінних і перемикання світлої/темної теми на льоту
продовжують працювати. Це також охоплює MUI `Alert` і `Chip`, що використовуються напряму під
`PrismProvider` або `createPrismTheme`.

Користувацькі палітри можуть використовувати як звичайні тональні ролі MUI, так і інвертовану
темну шкалу Prism. Коли жоден із наданих тонів не є читабельним або колір може
обчислити лише браузер, Prism використовує `text.primary`. Інвертовані мітки
використовують білу поверхню теми та сірий текст як запасний варіант. Кольори, які обчислює браузер,
користувацькі батьківські фони та перевизначення `sx` у застосунку все одно
потребують перевірки контрастності в готовому інтерфейсі; обчислення припускає непрозорий
`background.paper` під напівпрозорим заповненням.

Властивість `color` у сповіщення перевизначає його вигляд; `severity` усе одно визначає його
сенс та іконку. Наприклад, `<Alert severity="warning" color="error">`
використовує палітру помилки з іконкою попередження. Для пояснення стану використовуйте не лише колір,
а й текст.

## Типографіка {#typography}

Prism визначає три сімейства шрифтів (`typography.fontFamily` у
`@omnitron-dev/prism/theme`) і встановлює для `CreatePrismThemeOptions.fontSize` значення за замовчуванням
**`16`** px (обмежене діапазоном `12–20`):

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

`spacing: 8` означає `theme.spacing(N) === 8 × N` пікселів. Скорочення
`sx` інтерпретує числа в одиницях відступу:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Домовленість: використовуйте одиниці відступу (`p: 2`), а не значення в пікселях
(`p: '16px'`) — це зберігає ритм послідовним і гнучким для налаштування.

## Форма та тіні {#shape--shadows}

Задайте базовий радіус за допомогою параметра `borderRadius` (кількість пікселів) —
`createPrismTheme({ borderRadius: 8 })`. Він з'являється як `theme.shape.borderRadius`
у результуючій темі MUI. Тіні використовують стандартний 25-кроковий кортеж MUI `shadows`,
згенерований функцією `createShadows(primaryColor?, opacityMultiplier?)` (плюс
`darkShadow` для темних поверхонь; `PrismTheme` **не** додає об'єкт
`customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Використовуйте `<Paper elevation={N}>` або `sx={{ boxShadow: 2 }}`, щоб обрати крок із
`theme.shadows`. `@omnitron-dev/prism/theme` також експортує допоміжні функції для кольорів і міксинів,
зокрема `generateColorScale`, `invertColorScale`, `getContrastRatio`,
`getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`,
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`,
`syntaxHighlightStyles`, а також keyframes анімацій (`spinKeyframes`,
`pulseKeyframes`, `shimmerKeyframes`, `fadeInKeyframes`, `slideUpKeyframes`).

## Темний режим {#dark-mode}

Prism компілює обидві колірні схеми MUI. Компонент використовує CSS-змінні для
кольорів і `theme.applyStyles('dark', styles)` для правил конкретної схеми;
він не повинен обирати стилі рендерингу через `theme.palette.mode`.

`PrismProvider` підтримує три явні моделі володіння:

| Власник | Конфігурація провайдера | Оновлення налаштування |
| --- | --- | --- |
| Налаштування застосунку | Без пропсів режиму | `usePrismContext().setMode()` або сховище налаштувань |
| Батьківський компонент | `mode` та `onModeChange` | Батьківський компонент оновлює контрольований проп |
| Налаштування вебсайту | `modeStorageKey` і необов'язковий `defaultMode` | `usePrismContext().setMode()`; нативний MUI зберігає та синхронізує його |

Не поєднуйте `mode` із `modeStorageKey`. Контрольований вибір ніколи не записує
до глобального сховища налаштувань Prism. Перевага може мати значення `light`, `dark` або `system`;
`theme.palette.mode` — це обчислена палітра. `toggleMode()` обирає протилежну
обчислену палітру, тоді як `setMode('system')` відновлює відстеження операційної системи.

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
побачити зміну кольору, контрасту, пресета чи розміру шрифту перед натисканням **Зберегти** (**Save**). Зберігайте
чернетку у формі. Передавайте лише ті поля, які переглядаються, а `mode` передавайте
окремо під час попереднього перегляду світлого чи темного режиму. **Скасувати** (**Cancel**) очищає чернетку та
відновлює збережений вигляд. Перезавантаження сторінки також скидає чернетку.

Щоб зберегти віддалене налаштування, дочекайтеся підтвердження чернетки сервером, а потім
застосуйте підтверджені значення за допомогою `useSettingsStore.getState().updateSettings(values)`.
Якщо збереження не вдалося, збережіть чернетку доступною для повторної спроби. [Реалізація провайдера](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/prism/src/core/provider.tsx)

### Запобігання миготінню неправильної теми (SSR) {#flash-of-wrong-theme-prevention-ssr}

Використовуйте ту саму конфігурацію `PrismProvider` (`modeStorageKey` і `defaultMode`)
у серверному макеті та клієнтському дереві й рендерте `PrismThemeScript` перед
видимим вмістом. Він використовує `InitColorSchemeScript` від MUI та фактичний селектор
провайдера; не додавайте окрему ініціалізацію сайту, слухач сховища чи CSS-палітру.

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
збережене налаштування до завантаження React. Явне значення за замовчуванням `system` також генерує
запасне CSS-правило media для читача без JavaScript або доступу до сховища. Явні
налаштування light/dark і примусові режими мають пріоритет. Скрипт приймає
CSP `nonce`; під час рендерингу поза провайдером передайте відповідний `attribute`.

У рендерері зі збиранням стилів, такому як Lumen, Prism також надає низькопріоритетне
правило полотна для стандартного селектора класу або атрибута даних. З літеральним
фоном палітри браузер може відмалювати збережений режим до того, як надійде зовнішній CSS.
Фон, виражений як CSS-змінна, усе одно потребує свого визначення.
Дозвольте той самий nonce і в політиці скриптів, і в політиці стилів. Власні стилі
сайту мають пріоритет.

Щоб перевірити перше відмалювання, оберіть Dark у системі, що використовує Light, затримайте зовнішній CSS
і перезавантажте сторінку. Перевірте фон документа до запуску першого клієнтського
модуля. Повторіть із протилежними налаштуваннями та з вибраним System.

Для палітри застосунку передайте `themeOverrides={({ mode }) => ({ palette: ... })}`.
Фабрика обчислює цей колбек для **обох** конкретних режимів, і ніколи для `system`.
Зберігайте спільні визначення типографіки та компонентів незалежними від режиму в цьому
колбеку. Стилі компонентів використовують `theme.vars` і `theme.applyStyles()`, щоб їхня початкова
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

Заздалегідь налаштовані палітри для поширених естетик. Оберіть одну за назвою через
параметр `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Доступні пресети (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Кожен пресет надає парні світлу й темну палітри. Його візуальна
ідентичність не замінює вибраний режим. Оберіть пресет, а потім накладіть зверху
`primaryColor`, `borderRadius` і `density`.

## Щільність {#density}

Три рівні щільності регулюють відступи, типографіку та розміри елементів керування:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Таблиці, списки, форми та діалогові вікна реагують автоматично. Корисно для
інформаційно насичених адміністративних панелей.

## Міксини {#mixins}

Повторно використовувані допоміжні стилі (більшість — це функції, що повертають `CSSObject`, який ви
розгортаєте в `sx`):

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
| `bgBlur({ blur, color })` | Розмиття фону |
| `borderGradient({ color, borderWidth, borderRadius })` | Градієнтна рамка |
| `maxLine({ lines, lineHeight })` | Багаторядкове обрізання з трикрапкою |
| `scrollbarStyles(theme, { autoHide: true })` | Нативна смуга прокрутки в стилі теми; поява при наведенні/фокусі на точних вказівниках |
| `hideScrollX` / `hideScrollY` | Контейнери з прихованою смугою прокрутки (об'єкти) |

(Окремі помічники для смуги прокрутки та обрізання тексту також експортуються за іменем:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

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
кнопки — contained, без верхнього регістру»).

## Експорт CSS-змінних {#css-variables-export}

Для компонентів і CSS навколо провайдера Prism використовуйте змінні, які генерує
MUI, наприклад `var(--prism-palette-primary-main)`. Вони слідують за активною колірною
схемою та налаштованим префіксом без іншого генератора тем.

`generateCssVariables(theme, config)` проєктує єдину обчислену палітру в
окремий словник змінних для споживачів поза MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Результатом є об'єкт, а не рядок таблиці стилів. У браузері цей API також
встановлює проєкцію в документ. Він не надає парних SSR-схем
і не замінює `PrismThemeScript`; не запускайте його як другого власника режиму поруч із
провайдером.

## Антипатерни {#anti-patterns}

- **Жорстко задані hex-кольори в компонентах.** Використовуйте
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`, щоб працювали темний
  режим і перемикання тем.
- **`px` усюди.** Використовуйте одиниці відступу; відносні `rem` для
  типографіки.
- **Кілька `<ThemeProvider>` у дереві.** Плутанина в
  успадкуванні та дублювання правил `CssBaseline`.
- **`styled()` для кожного компонента задля одноразових кольорів.** Віддавайте перевагу `sx`
  для одноразових стилів і `styled()` для повторюваних шаблонів.
- **Конкуруючі власники режиму.** Оберіть сховище налаштувань, контрольований батьківський компонент
  або нативне збереження на сайті; не додавайте окремі слухачі сховища чи медіазапитів для сайту.
- **Селектори сусідніх елементів `:not(:first-of-type)` / `:nth-of-type`
  у `styleOverrides`.** MUI v9 відмовився від застарілого підходу of-type
  на користь явних класів позиції
  (`firstButton` / `middleButton` / `lastButton` у
  `ToggleButtonGroup`, схожі теги в інших згрупованих
  компонентах). Форма of-type мовчки спрацьовує неправильно, щойно
  споживачі додають елементи-обгортки або фрагменти; позиція дочірнього елемента
  (`:first-child` / `:last-child` / `:nth-child`) є
  універсальною заміною, коли класу позиції немає.
- **Обгортки `forwardRef` у коді компонентів.** React 19
  передає `ref` через пропси автоматично — оголошуйте
  `ref?: Ref<HTMLElement>` в інтерфейсі пропсів і використовуйте
  його напряму. Без `forwardRef` і без додаткового `displayName`.

## Спільна айдентика Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Omnitron Console та цей сайт документації використовують спільні токени палітри,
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
| `omnitronTheme({ mode })` | Зворотний виклик `PrismProvider.themeOverrides`, що повертає парні світлі/темні перевизначення MUI та CSS-змінні `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Необроблені токени кольорів, шрифтів і радіусів заокруглення, а також карта CSS-змінних (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Доступний SVG-знак із підтримкою `state: 'idle' \| 'loading' \| 'success' \| 'error'` (призупиняє анімацію поза екраном або за `prefers-reduced-motion`) та парний логотип бренду |
| `OmnitronSplash` | Повноекранна заставка завантаження, побудована на основі `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Необроблена геометрія шляхів SVG та статична SVG-розмітка для фавіконок або SSR-оболонок |

## Куровані UI-примітиви — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` — це легка точка входу MUI v9 у Prism (116
експортів) для споживачів, яким потрібні тематизовані примітиви без підключення
важких пакетів компонентів: вона експортує `PrismThemeProvider`, `useTheme`, `useMediaQuery`,
`PrismIconProvider`, `Scrollbar`, базові поверхні та поля вводу MUI (`Box`, `Stack`,
`Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, …),
а також локалізовані компоненти вибору дати й часу (`PrismDatePicker`, `PrismTimePicker`,
`PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

## Сімейства іконок застосунку {#application-icon-families}

`PrismIconProvider` із `@omnitron-dev/prism/icons` надає семантичний набір іконок
для макетів, редакторів, графів і слотів MUI, включно з порталами (`@omnitron-dev/prism/icons`
також експортує `createPrismIcon`, `DuotoneIcon` і понад 45 іменованих семантичних іконок, як-от
`AddIcon`, `SearchIcon` і `PanelCollapseIcon`). Його проп `icons`
приймає частковий `PrismIconSet`; відсутні слоти зберігають батьківську або вбудовану іконку.
Використовуйте `Record<PrismIconName, PrismIconComponent>` для перевірки покриття кожного
слота на етапі компіляції та `prismIconNames` для їх переліку. Передані компоненти приймають
`SvgIconProps`, прокидають ref до SVG та зберігають семантику доступності MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Застосунок самостійно надає та ліцензує свої графічні ресурси. Провайдер не завантажує
іконки й не замінює відрендерений DOM. Слоти MUI на рівні компонента та явні пропи іконок
мають вищий пріоритет; вкладені провайдери успадковують зовнішній набір.

## Дивіться також {#see-also}

- [Каталог компонентів](./components.md) — компоненти, стилізовані за допомогою цих токенів
- [Макети](./layouts.md) — `<DashboardLayout>` зчитує щільність інтерфейсу
- [Каталог хуків](./hooks-catalog.md) — `useSettingsStore`, хуки з підтримкою теми
- [Документація щодо темизації MUI v9](https://mui.com/material-ui/customization/theming/) — базова основа
