---
sidebar_position: 7
id: "uk/frontend/prism/theme"
slug: "/uk/docs/frontend/prism/theme"
title: "Тема"
description: "Палітра, типографіка, тіні, темний режим, пресети."
locale: "uk"
canonicalId: "frontend/prism/theme"
canonicalSha256: "0b0d9e12ae050b04"
---

# Тема {#theme}

Тема Prism — це тема MUI v9 із розширеннями (власні тіні, токени щільності, брендові пресети, динамічне перевизначення основного кольору під час виконання). Фабрика `createPrismTheme` формує повноцінну тему MUI з невеликого набору високорівневих параметрів.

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

> Більшість застосунків ніколи не викликають `createPrismTheme` напряму —
> `<PrismProvider>` будує тему зі сховища налаштувань за вас. Звертайтеся до фабрики,
> коли тема потрібна поза React (SSR, Storybook, тести).

## Палітра {#palette}

`createPrismTheme` не приймає сирий об'єкт MUI `palette`. Натомість ви
обираєте `preset` і (необов'язково) `primaryColor`, а Prism самостійно формує
повну палітру — включно зі світлою/темною колірними схемами та варіантами каналів.
Отримане значення `theme.palette` є стандартною палітрою MUI:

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

Щоб задати колір бренду, передайте `primaryColor: '#7c4dff'` — Prism вирахує
світлі/темні відтінки та контрастний текст. Для глибшого налаштування передайте
сирі параметри MUI через опцію `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Семантичні токени кольорів {#semantic-colour-tokens}

Уникайте hex-кодів у коді застосунку — використовуйте токени теми:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Це забезпечує автоматичну роботу темного режиму та дозволяє змінювати
оформлення без втручання в код компонентів.

### Читабельні поверхні статусів {#readable-status-surfaces}

Стандартні та м'які сповіщення, м'які чипи й м'які мітки використовують спільну
політику контрастності. Prism порівнює семантичні відтінки кольорів із їхнім
напівпрозорим заповненням, накладеним поверх `background.paper`, обираючи відтінок
із контрастністю щонайменше 4.5:1, якщо такий є. Він зберігає токен кольору та
генерує правила для обох схем, тож власні префікси CSS-змінних і миттєве
перемикання світлого/темного режимів продовжують працювати. Це також охоплює
MUI `Alert` і `Chip`, які використовуються безпосередньо всередині `PrismProvider`
або `createPrismTheme`.

Користувацькі палітри можуть використовувати або звичайні тональні ролі MUI, або
інвертовану темну шкалу Prism. Якщо жоден із наданих відтінків не є читабельним або
колір може бути розрахований лише браузером, Prism використовує `text.primary`.
Інвертовані мітки використовують білу поверхню теми та запасний сірий колір тексту.
Кольори, що розраховуються браузером, користувацькі батьківські фони та
перевизначення `sx` на рівні застосунку все одно потребують перевірки контрастності
у фінальному інтерфейсі; розрахунок передбачає непрозорий `background.paper` під
напівпрозорим заповненням.

Властивість `color` сповіщення перевизначає його вигляд; `severity` надалі визначає
його зміст та іконку. Наприклад, `<Alert severity="warning" color="error">`
використовує палітру помилки з іконкою попередження. Окрім кольору, пояснюйте
стан текстом.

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

`spacing: 8` означає `theme.spacing(N) === 8 × N` пікселів. Скорочення
`sx` інтерпретує числа в одиницях відступів:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Домовленість: використовуйте одиниці відступів (`p: 2`), а не значення в
пікселях (`p: '16px'`) — це зберігає ритм послідовним і гнучким для налаштування.

## Форма та тіні {#shape--shadows}

Задайте базовий радіус через параметр `borderRadius` (число у px) —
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
він не повинен обирати стилі рендерингу через `theme.palette.mode`.

`PrismProvider` підтримує три явні моделі володіння:

| Власник | Конфігурація провайдера | Оновлення налаштування |
| --- | --- | --- |
| Налаштування застосунку | Без пропів режиму | `usePrismContext().setMode()` або сховище налаштувань |
| Батьківський компонент | `mode` та `onModeChange` | Батьківський компонент оновлює контрольований проп |
| Налаштування вебсайту | `modeStorageKey` та необов'язковий `defaultMode` | `usePrismContext().setMode()`; вбудований механізм MUI зберігає та синхронізує його |

Не поєднуйте `mode` з `modeStorageKey`. Контрольований вибір ніколи не записується
до глобального сховища налаштувань Prism. Налаштування має значення `light`, `dark`
або `system`; `theme.palette.mode` — це розрахована палітра. `toggleMode()` обирає
протилежну розраховану палітру, тоді як `setMode('system')` відновлює відстеження
операційної системи.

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

У Prism 0.4.13 додано проп `appearance` до `PrismProvider`. Використовуйте його у
формах, де користувач хоче побачити зміну кольору, контрастності, пресету або
розміру шрифту перед тим, як натиснути **Зберегти**. Зберігайте чернетку у формі.
Передавайте лише ті поля, які переглядаються, а `mode` передавайте окремо під час
попереднього перегляду світлого чи темного режиму. **Скасувати** очищає чернетку та
відновлює збережений вигляд. Перезавантаження сторінки також скидає чернетку.

Щоб зберегти віддалене налаштування, дочекайтеся, поки сервер прийме чернетку, а
потім застосуйте підтверджені значення за допомогою
`useSettingsStore.getState().updateSettings(values)`. Якщо збереження не вдалося,
збережіть чернетку для повторної спроби. Контрольований `mode` та `appearance`
обидва доступні в опублікованому пакеті Prism 0.4.13. [Реалізація провайдера](https://github.com/omnitron-dev/omni/blob/4b113978b5f41a7a4702823cfa313930923439ee/packages/prism/src/core/provider.tsx)

### Запобігання миготінню неправильної теми (SSR) {#flash-of-wrong-theme-prevention-ssr}

Опублікований пакет Prism 0.4.12 містить і `PrismThemeScript`, і
`modeStorageKey`.

Використовуйте однакову конфігурацію провайдера у серверному макеті та клієнтському
дереві. Рендерте `PrismThemeScript` перед видимим вмістом. Він використовує
`InitColorSchemeScript` із MUI та фактичний селектор провайдера; не додавайте
окрему ініціалізацію на рівні сайту, слухач сховища чи CSS-палітру.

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
збережене налаштування до завантаження React. Явне значення за замовчуванням `system`
також генерує резервне CSS-правило media для читача без JavaScript або доступу до
сховища. Явні налаштування light/dark і примусові режими мають пріоритет. Скрипт
приймає CSP `nonce`; під час рендерингу поза провайдером передайте відповідний
`attribute`.

У збиральному рендерері, такому як Lumen, Prism також надає низькопріоритетне
правило полотна для стандартного класу або селектора data-атрибута. За літерального
фону палітри браузер може відмалювати збережений режим до надходження зовнішнього
CSS. Фон, заданий через CSS-змінну, усе одно потребує свого визначення. Дозвольте
той самий nonce у політиках як для скриптів, так і для стилів. Власні стилі сайту
мають пріоритет.

Щоб перевірити перше відмальовування, оберіть Dark у системі, що використовує Light,
затримайте зовнішній CSS і перезавантажте сторінку. Перевірте фон документа до
запуску першого клієнтського модуля. Повторіть зі зворотними налаштуваннями та з
обраним режимом System.

Для палітри застосунку передайте `themeOverrides={({ mode }) => ({ palette: ... })}`.
Фабрика обчислює цей колбек для **обох** конкретних режимів, і ніколи для `system`.
Залишайте спільну типографіку та визначення компонентів незалежними від режиму
цього колбека. Стилі компонентів використовують `theme.vars` та `theme.applyStyles()`,
щоб їхня початкова серверна та клієнтська розмітка залишалася стабільною.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Пресети {#presets}

Попередньо налаштовані палітри для поширених естетик. Оберіть одну за назвою
через параметр `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Доступні пресети (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Кожен пресет надає парні світлу та темну палітри. Його візуальна
ідентичність не замінює обраний режим. Оберіть пресет, а потім накладіть поверх
`primaryColor`, `borderRadius` і `density`.

## Щільність {#density}

Три рівні щільності регулюють відступи, типографіку та розміри елементів керування:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Таблиці, списки, форми та діалоги реагують автоматично. Корисно для
інформаційно насичених адміністративних інтерфейсів.

## Міксини {#mixins}

Повторно використовувані допоміжні засоби стилів (більшість — це функції, які
повертають `CSSObject` для розгортання в `sx`):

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
| `scrollbarStyles(theme, { autoHide: true })` | Нативна стилізована смуга прокрутки; показ при наведенні/фокусі на точних вказівниках |
| `hideScrollX` / `hideScrollY` | Контейнери з прихованою смугою прокрутки (об'єкти) |

(Окремі хелпери для смуг прокрутки/обрізання також експортуються поіменно:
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

Корисно для закріплення домовленостей у межах усього проєкту (наприклад, «усі
кнопки мають тип contained, без верхнього регістру»).

## Експорт CSS-змінних {#css-variables-export}

Для компонентів і CSS навколо провайдера Prism використовуйте змінні, які генерує
MUI, наприклад `var(--prism-palette-primary-main)`. Вони наслідують активну колірну
схему та налаштований префікс без потреби в іншому генераторі тем.

`generateCssVariables(theme, config)` проєктує одну розраховану палітру в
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
встановлює проєкцію в документ. Він не надає парних SSR-схем і не замінює
`PrismThemeScript`; не запускайте його як другого власника режиму поруч із
провайдером.

## Антипатерни {#anti-patterns}

- **Жорстко задані hex-кольори в компонентах.** Використовуйте
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`, щоб темний
  режим і перемикання тем працювали коректно.
- **`px` усюди.** Використовуйте одиниці відступів; відносні `rem` для
  типографіки.
- **Кілька `<ThemeProvider>` у дереві.** Заплутане успадкування,
  дубльовані хости сповіщень snackbar.
- **`styled()` для окремих компонентів заради разових кольорів.** Надавайте
  перевагу `sx` для одиничних випадків; `styled()` — для повторюваних патернів.
- **Конкуруючі власники режиму.** Оберіть сховище налаштувань, контрольований
  батьківський компонент або нативне збереження на рівні вебсайту; не додавайте
  окремі слухачі сховища чи медіазапитів для сайту.
- **Селектори сусідніх елементів `:not(:first-of-type)` / `:nth-of-type`
  у `styleOverrides`.** У MUI v9 відмовилися від застарілого патерну `of-type`
  на користь явних класів позиції (`firstButton` / `middleButton` / `lastButton`
  у `ToggleButtonGroup`, аналогічні мітки в інших згрупованих компонентах).
  Форма `of-type` непомітно дає збій, щойно споживачі додають обгорткові
  елементи або фрагменти; універсальною заміною за відсутності класу позиції є
  дочірня позиція (`:first-child` / `:last-child` / `:nth-child`).
- **Обгортки `forwardRef` у коді компонентів.** React 19
  передає `ref` через пропи автоматично — оголошуйте
  `ref?: Ref<HTMLElement>` в інтерфейсі пропів і використовуйте
  його напряму. Жодного `forwardRef`, жодного подальшого `displayName`.

## Сімейства іконок застосунку {#application-icon-families}

`PrismIconProvider` із `@omnitron-dev/prism/icons` надає семантичний набір іконок
для макетів, редакторів, графів і слотів MUI, включно з порталами. Його проп `icons`
приймає частковий `PrismIconSet`; відсутні слоти зберігають іконку батьківського
провайдера або вбудовану іконку. Використовуйте `Record<PrismIconName, PrismIconComponent>`
для перевірки покриття кожного слота під час компіляції та `prismIconNames` для їх
переліку. Передані компоненти приймають `SvgIconProps`, прокидають `ref` до SVG і
зберігають семантику доступності MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Застосунок самостійно надає та ліцензує власну графіку. Провайдер не завантажує
іконки й не замінює відрендерений DOM. Слоти MUI на рівні компонентів і явні пропи
іконок мають пріоритет; вкладені провайдери успадковують зовнішній набір.

## Дивіться також {#see-also}

- [Каталог компонентів](./components.md) — компоненти, стилізовані за допомогою цих токенів
- [Макети](./layouts.md) — `<DashboardLayout>` зчитує щільність
- [Каталог хуків](./hooks-catalog.md) — `useSettingsStore`, хуки, чутливі до теми
- [Документація з тем MUI v9](https://mui.com/material-ui/customization/theming/) — базова основа
