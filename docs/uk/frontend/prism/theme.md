---
sidebar_position: 7
id: "uk/frontend/prism/theme"
slug: "/uk/docs/frontend/prism/theme"
title: "Тема"
description: "Палітра, типографіка, тіні, темний режим, пресети."
locale: "uk"
canonicalId: "frontend/prism/theme"
canonicalSha256: "fe387c90a8acd33d"
---

# Тема {#theme}

Тема Prism — це тема MUI v9 з розширеннями (власні тіні,
токени щільності, брендові пресети, перевизначення основного кольору під час виконання).
Фабрикою виступає `createPrismTheme` — вона формує повноцінну тему MUI
з невеликого набору високорівневих параметрів.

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
> автоматично створює тему зі сховища налаштувань. Використовуйте фабрику
> тоді, коли тема потрібна поза межами React (SSR, Storybook, тести).

## Палітра {#palette}

`createPrismTheme` не приймає сирий об'єкт `palette` з MUI. Натомість ви
обираєте `preset` і (за бажанням) `primaryColor`, а Prism будує для вас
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

Щоб задати колір бренду, передайте `primaryColor: '#7c4dff'` — Prism сам обчислить
світлі й темні відтінки та контрастний текст. Для глибшого налаштування передайте
сирі параметри MUI через опцію `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Семантичні токени кольорів {#semantic-colour-tokens}

Уникайте hex-кодів у коді застосунку — використовуйте токени теми:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Завдяки цьому темний режим працює автоматично, і ви можете змінювати оформлення,
не торкаючись коду компонентів.

### Читабельні поверхні статусів {#readable-status-surfaces}

Стандартні та м'які сповіщення, м'які чипси й м'які мітки мають спільну політику
контрастності. Prism порівнює семантичні колірні тони з їхнім напівпрозорим
заповненням, накладеним поверх `background.paper`, і вибирає тон із контрастністю
щонайменше 4.5:1, коли такий доступний. При цьому зберігається токен кольору та
генеруються правила для обох схем, тож власні префікси CSS-змінних і перемикання
між світлою й темною темами наживо продовжують працювати. Це також охоплює
`Alert` і `Chip` з MUI, які використовуються безпосередньо всередині `PrismProvider` або `createPrismTheme`.

Користувацькі палітри можуть використовувати як звичайні тональні ролі MUI, так і
інвертовану темну шкалу Prism. Коли жоден із наданих тонів не є читабельним або колір
може бути обчислений лише браузером, Prism використовує `text.primary`. Інвертовані мітки
використовують білу поверхню теми та сірий резервний колір тексту. Кольори, що
обчислюються браузером, власні батьківські фони та перевизначення `sx` на рівні застосунку
все одно потребують перевірки контрастності у фінальному інтерфейсі; обчислення передбачає
непрозорий `background.paper` під напівпрозорим заповненням.

Властивість `color` у сповіщення перевизначає його вигляд; `severity` надалі визначає
його значення та іконку. Наприклад, `<Alert severity="warning" color="error">`
використовує палітру помилки разом з іконкою попередження. Пояснюйте стан не лише кольором, а й текстом.

## Типографіка {#typography}

```typescript
typography: {
  fontFamily:     '"Inter", "Roboto", sans-serif',
  fontSize:       14,            // base px
  htmlFontSize:   16,            // for rem conversion
  fontWeightLight:     300,
  fontWeightRegular:   400,
  fontWeightMedium:    500,
  fontWeightBold:      700,

  h1: { fontSize: '2.5rem', fontWeight: 700, lineHeight: 1.2 },
  h2: { fontSize: '2rem',   fontWeight: 700, lineHeight: 1.25 },
  // … h3, h4, h5, h6
  subtitle1: { fontSize: '1rem',     fontWeight: 600, lineHeight: 1.5 },
  subtitle2: { fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.5 },
  body1:     { fontSize: '1rem',     fontWeight: 400, lineHeight: 1.5 },
  body2:     { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.5 },
  caption:   { fontSize: '0.75rem',  fontWeight: 400, lineHeight: 1.4 },
  overline:  { fontSize: '0.625rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' },
  button:    { fontWeight: 600, textTransform: 'none' },     // Prism default: no SHOUTY buttons
}
```

Застосовуйте через `<Typography>` або `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Відступи {#spacing}

`spacing: 8` означає `theme.spacing(N) === 8 × N` пікселів. Скорочений запис у
`sx` інтерпретує числа як одиниці відступу:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Угода: використовуйте одиниці відступу (`p: 2`), а не значення в пікселях
(`p: '16px'`) — це зберігає ритм узгодженим і гнучким для налаштування.

## Форма та тіні {#shape--shadows}

Задайте базовий радіус за допомогою параметра `borderRadius` (число в пікселях) —
`createPrismTheme({ borderRadius: 8 })`. Він з'являється як `theme.shape.borderRadius`
у результуючій темі MUI. Тіні генеруються автоматично:

```typescript
shadows: [
  'none',
  '0 1px 2px rgba(0,0,0,0.05)',
  '0 1px 3px rgba(0,0,0,0.07), 0 1px 2px rgba(0,0,0,0.06)',
  // … 24 steps
]

customShadows: {
  z1:   '...',     // softer cards
  z4:   '...',     // floating panels
  z8:   '...',     // modals
  z16:  '...',     // popovers
  primary:   '...', // primary-tinted shadow
  secondary: '...',
  error: '...',
  warning: '...',
  info: '...',
  success: '...',
}
```

Використовуйте `<Paper elevation={N}>` для `shadows`; `boxShadow:
'customShadows.z4'` через `sx` — для користувацьких варіантів.

## Темний режим {#dark-mode}

Prism компілює обидві колірні схеми MUI. Компонент використовує CSS-змінні для
кольорів і `theme.applyStyles('dark', styles)` для правил конкретної схеми;
він не повинен обирати стилі рендерингу на основі `theme.palette.mode`.

`PrismProvider` підтримує три явні моделі володіння станом:

| Власник | Конфігурація провайдера | Оновлення налаштування |
| --- | --- | --- |
| Налаштування застосунку | Без пропсів режиму | `usePrismContext().setMode()` або сховище налаштувань |
| Батьківський компонент | `mode` та `onModeChange` | Батьківський компонент оновлює контрольований проп |
| Налаштування вебсайту | `modeStorageKey` та необов'язковий `defaultMode` | `usePrismContext().setMode()`; нативний MUI зберігає й синхронізує його |

Не поєднуйте `mode` із `modeStorageKey`. Контрольований вибір ніколи не записує дані
у глобальне сховище налаштувань Prism. Перевага може мати значення `light`, `dark` або `system`;
`theme.palette.mode` — це остаточно визначена палітра. `toggleMode()` обирає протилежну
визначену палітру, тоді як `setMode('system')` відновлює відстеження системної теми ОС.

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
побачити зміну кольору, контрасту, пресета чи розміру шрифту перед тим, як натиснути **Save**. Зберігайте
чернетку у формі. Передавайте лише ті поля, які переглядаються, а `mode` передавайте
окремо під час попереднього перегляду світлої або темної теми. **Cancel** очищає чернетку й
відновлює збережений вигляд. Перезавантаження сторінки також скидає чернетку.

Щоб зберегти віддалене налаштування, дочекайтеся, доки сервер прийме чернетку, а потім
застосуйте підтверджені значення за допомогою `useSettingsStore.getState().updateSettings(values)`.
Якщо збереження не вдалося, залиште чернетку доступною для повторної спроби. [Реалізація провайдера](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/prism/src/core/provider.tsx)

### Запобігання миготінню неправильної теми (SSR) {#flash-of-wrong-theme-prevention-ssr}

Використовуйте однакову конфігурацію `PrismProvider` (`modeStorageKey` та `defaultMode`)
у серверному макеті й у клієнтському дереві та рендерите `PrismThemeScript` перед
видимим вмістом. Він використовує `InitColorSchemeScript` з MUI та фактичний селектор
провайдера; не додавайте окремий скрипт ініціалізації сайту, слухач сховища чи CSS-палітру.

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
збережене налаштування ще до завантаження React. Явне значення за замовчуванням `system` також додає
резервне CSS-правило `@media` для читачів без JavaScript або доступу до сховища. Явні
налаштування світлої/темної теми та примусові режими мають пріоритет. Скрипт приймає
CSP `nonce`; якщо він рендериться поза провайдером, передайте відповідний `attribute`.

У рендерері зі збором стилів, такому як Lumen, Prism також надає низькопріоритетне
правило полотна для стандартного класу або селектора data-атрибута. За наявності літерального
фону палітри браузер може відмалювати збережений режим ще до завантаження зовнішнього CSS.
Фон, заданий як CSS-змінна, усе одно потребує свого визначення.
Дозвольте той самий `nonce` як у політиках скриптів, так і в політиках стилів. Власні стилі
сайту мають пріоритет.

Щоб перевірити перше відмалювання, оберіть Dark у системі, яка використовує Light, затримайте зовнішній CSS
і перезавантажте сторінку. Перевірте фон документа до запуску першого клієнтського модуля.
Повторіть перевірку зі зворотними налаштуваннями та з обраним режимом System.

Для палітри застосунку передайте `themeOverrides={({ mode }) => ({ palette: ... })}`.
Фабрика викликає цей зворотний виклик для **обох** конкретних режимів, і ніколи для `system`.
Зберігайте спільну типографіку та визначення компонентів незалежними від параметра `mode`
цього виклику. Стилі компонентів використовують `theme.vars` і `theme.applyStyles()`, щоб їхня початкова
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

Попередньо налаштовані палітри для поширених стилів оформлення. Оберіть потрібний за назвою через
параметр `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Доступні пресети (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Кожен пресет надає парні світлу та темну палітри. Його візуальна
ідентичність не замінює обраний режим. Оберіть пресет, а потім накладіть зверху
`primaryColor`, `borderRadius` і `density`.

## Щільність {#density}

Три рівні щільності регулюють відступи + типографіку + розміри елементів керування:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Таблиці, списки, форми та діалогові вікна реагують автоматично. Корисно для
адміністративних інтерфейсів із високою щільністю інформації.

## Міксини {#mixins}

Багаторазові допоміжні функції стилізації (більшість — це функції, що повертають `CSSObject`, який ви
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
| `bgBlur({ blur, color })` | Розмиття заднього плану |
| `borderGradient({ color, borderWidth, borderRadius })` | Градієнтна рамка |
| `maxLine({ lines, lineHeight })` | Багаторядкове обрізання з трикрапкою |
| `scrollbarStyles(theme, { autoHide: true })` | Нативна стилізована смуга прокручування; показ при наведенні/фокусі на точних вказівниках |
| `hideScrollX` / `hideScrollY` | Контейнери зі прихованою смугою прокручування (об'єкти) |

(Окремі допоміжні функції для смуг прокручування та обрізання тексту також експортуються за іменем:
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

Корисно для дотримання єдиних угод у межах усього проєкту (наприклад, «усі
кнопки мають варіант contained, без верхнього регістру»).

## Експорт CSS-змінних {#css-variables-export}

Для компонентів і CSS навколо провайдера Prism використовуйте змінні, які генерує
MUI, наприклад `var(--prism-palette-primary-main)`. Вони підлаштовуються під активну колірну
схему та налаштований префікс без окремого генератора тем.

`generateCssVariables(theme, config)` проєктує єдину визначену палітру в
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
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`, щоб темний
  режим і перемикання тем працювали коректно.
- **`px` усюди.** Використовуйте одиниці відступу; відносні `rem` — для
  типографіки.
- **Кілька `<ThemeProvider>` у дереві.** Заплутане
  успадкування, дублювання контейнерів для сповіщень (snackbar).
- **Покомпонентний `styled()` для одноразових кольорів.** Віддавайте перевагу `sx`
  для одиничних випадків; `styled()` — для повторюваних патернів.
- **Конкуруючі власники режиму.** Оберіть сховище налаштувань, контрольований батьківський компонент
  або нативне збереження на рівні вебсайту; не додавайте окремих слухачів сховища чи медіазапитів на рівні сайту.
- **Селектори сусідніх елементів `:not(:first-of-type)` / `:nth-of-type`
  у `styleOverrides`.** MUI v9 відмовився від застарілого патерну of-type
  на користь явних класів позиції
  (`firstButton` / `middleButton` / `lastButton` у
  `ToggleButtonGroup`, аналогічні мітки в інших згрупованих
  компонентах). Форма of-type непомітно дає збій, щойно
  споживачі додають елементи-обгортки або фрагменти; позиція дочірнього елемента
  (`:first-child` / `:last-child` / `:nth-child`) є
  універсальною заміною, коли клас позиції відсутній.
- **Обгортки `forwardRef` у коді компонентів.** React 19
  автоматично передає `ref` через пропси — оголосіть
  `ref?: Ref<HTMLElement>` в інтерфейсі пропсів і використовуйте
  його напряму. Жодного `forwardRef` і жодного подальшого `displayName`.

## Спільна айдентика Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Як Omnitron Console, так і цей сайт документації використовують спільні токени палітри,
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
| `omnitronTokens` / `omnitronCssVariables(mode)` | Сирі токени кольорів, шрифтів і радіусів, а також мапа CSS-змінних (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Доступний SVG-знак із підтримкою `state: 'idle' \| 'loading' \| 'success' \| 'error'` (зупиняє анімацію поза екраном або при `prefers-reduced-motion`) та парний логотип із назвою бренду |
| `OmnitronSplash` | Повноекранна заставка завантаження, побудована навколо `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Сира геометрія SVG-шляхів і статична SVG-розмітка для фавіконок або SSR-оболонок |

## Сімейства іконок застосунку {#application-icon-families}

`PrismIconProvider` із `@omnitron-dev/prism/icons` надає семантичний набір іконок
для макетів, редакторів, графіків і слотів MUI, включно з порталами. Його властивість `icons`
приймає частковий `PrismIconSet`; відсутні слоти зберігають батьківську або вбудовану іконку.
Використовуйте `Record<PrismIconName, PrismIconComponent>` для перевірки покриття кожного
слота на етапі компіляції та `prismIconNames` для їх переліку. Передані компоненти приймають
`SvgIconProps`, передають далі SVG ref і зберігають семантику доступності MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Застосунок самостійно постачає та ліцензує свою графіку. Провайдер не завантажує
іконки й не замінює відрендерений DOM. Слоти MUI на рівні компонентів і явно передані
властивості іконок мають вищий пріоритет; вкладені провайдери успадковують зовнішній набір.

## Дивіться також {#see-also}

- [Каталог компонентів](./components.md) — компоненти, що стилізуються за допомогою цих токенів
- [Макети](./layouts.md) — `<DashboardLayout>` зчитує щільність
- [Каталог хуків](./hooks-catalog.md) — `useSettingsStore`, хуки з підтримкою теми
- [Документація з темизації MUI v9](https://mui.com/material-ui/customization/theming/) — базова основа
