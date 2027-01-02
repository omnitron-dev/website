---
sidebar_position: 7
id: "uk/frontend/prism/theme"
slug: "/uk/docs/frontend/prism/theme"
title: "Тема"
description: "Палітра, типографіка, тіні, темний режим, пресети."
locale: "uk"
canonicalId: "frontend/prism/theme"
canonicalSha256: "39a3d0925456a44a"
---

# Тема {#theme}

Тема Prism — це тема MUI v9 з розширеннями (власні тіні, токени щільності, пресети бренду, перевизначення основного кольору під час виконання). Фабрика `createPrismTheme` створює повністю сформовану тему MUI з невеликого набору високорівневих параметрів.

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
> створює тему зі сховища налаштувань замість вас. Звертайтеся до фабрики,
> коли тема потрібна поза React (SSR, Storybook, тести). Щоб уникнути
> включення в бандл усіх каталогів `@mui/material/locale`, передайте конкретний об'єкт MUI
> `Localization` через `<PrismProvider muiLocale={enUS}>` (підтримується як у
> `@omnitron-dev/prism/core`, так і в `/core/ltr`, типово — `enUS`) або викличте
> `createPrismThemeWithLocale(locale, options)` з `@omnitron-dev/prism/theme`
> (рядковий варіант `createPrismTheme({ locale })` зберігає повний реєстр локалей).

## Палітра {#palette}

`createPrismTheme` не приймає сирий об'єкт MUI `palette`. Натомість ви
обираєте `preset` і (за бажанням) `primaryColor`, а Prism будує для вас
повну палітру — включно зі світлою та темною колірними схемами й варіантами каналів.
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
світлий і темний відтінки та контрастний текст. Для глибшого налаштування передайте
сирі параметри MUI через опцію `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Семантичні токени кольорів {#semantic-colour-tokens}

Уникайте hex-кодів у коді застосунку — використовуйте токени теми:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Завдяки цьому темний режим працює автоматично, а ви можете змінювати оформлення,
не торкаючись коду компонентів.

### Читабельні поверхні станів {#readable-status-surfaces}

Стандартні та м'які сповіщення (alerts), м'які чипи й м'які мітки мають спільну політику
контрастності. Prism порівнює семантичні колірні тони з їхнім напівпрозорим
заповненням, накладеним на `background.paper`, і за можливості обирає тон із контрастом
щонайменше 4.5:1. Він зберігає колірний токен і генерує правила для обох схем,
тож власні префікси CSS-змінних і перемикання між світлим і темним режимами наживо
продовжують працювати. Це також охоплює MUI `Alert` і `Chip`, які використовуються напряму
під `PrismProvider` або `createPrismTheme`.

Користувацькі палітри можуть використовувати або звичайні тональні ролі MUI, або інвертовану
темну шкалу Prism. Коли жоден із наданих тонів не є читабельним або колір може бути
визначений лише браузером, Prism використовує `text.primary`. Інвертовані мітки
використовують білу поверхню теми та сірий резервний текст. Кольори, що обчислюються браузером,
власні фони батьківських елементів і перевизначення `sx` у застосунку все одно
потребують перевірки контрасту у фінальному інтерфейсі; розрахунок передбачає непрозорий
`background.paper` під напівпрозорим заповненням.

Властивість `color` у сповіщення перевизначає його вигляд; `severity` і надалі визначає
його сенс та іконку. Наприклад, `<Alert severity="warning" color="error">`
використовує палітру помилки з іконкою попередження. Пояснюйте стан не лише кольором, а й текстом.

## Типографіка {#typography}

Prism визначає три сімейства шрифтів (`typography.fontFamily` у
`@omnitron-dev/prism/theme`). `createPrismTheme` залишає типове значення MUI
`typography.fontSize` (`14`) без змін; масштабуванням кореневого `rem` під час виконання (`12–20` px,
типово `16`) керує `useSettingsStore`, а застосовує його до `<html>` компонент
`PrismProvider`:

- **`primary`** (основний текст та інтерфейс): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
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

`spacing: 8` означає `theme.spacing(N) === 8 × N` пікселів. Скорочення
`sx` інтерпретують числа в одиницях відступів:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Узгоджене правило: використовуйте одиниці відступів (`p: 2`), а не піксельні значення
(`p: '16px'`) — це зберігає узгоджений і легко налаштовуваний ритм.

## Форма й тіні {#shape--shadows}

Задайте базовий радіус через параметр `borderRadius` (число в пікселях) —
`createPrismTheme({ borderRadius: 8 })`. Він стає доступним як `theme.shape.borderRadius`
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
`theme.shadows`. `@omnitron-dev/prism/theme` також експортує допоміжні функції для роботи з кольорами та міксинами,
серед яких `generateColorScale`, `invertColorScale`, `getContrastRatio`,
`getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`,
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName` і
`syntaxHighlightStyles`.

## Темний режим {#dark-mode}

Prism компілює обидві колірні схеми MUI. Компонент використовує CSS-змінні для
кольорів і `theme.applyStyles('dark', styles)` для правил, специфічних для схеми;
він не повинен обирати стилі рендерингу через `theme.palette.mode`.

`PrismProvider` підтримує три явні моделі володіння:

| Власник | Конфігурація провайдера | Оновлення налаштування |
| --- | --- | --- |
| Налаштування застосунку | Без пропсів режиму | `usePrismContext().setMode()` або сховище налаштувань |
| Батьківський компонент | `mode` і `onModeChange` | Батьківський компонент оновлює керований проп |
| Налаштування вебсайту | `modeStorageKey` і необов'язковий `defaultMode` | `usePrismContext().setMode()`; нативний MUI зберігає та синхронізує його |

Не поєднуйте `mode` із `modeStorageKey`. Керований вибір ніколи не записує значення у
глобальне сховище налаштувань Prism. Вибраний параметр має значення `light`, `dark` або `system`;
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
побачити зміну кольору, контрасту, пресета чи розміру шрифту перед тим, як натиснути **Save**. Тримайте
чернетку у формі. Передавайте лише ті поля, які переглядаються, а `mode` передавайте
окремо під час перегляду світлого чи темного режиму. **Cancel** очищає чернетку й
відновлює збережений вигляд. Перезавантаження сторінки також скасовує чернетку.

Щоб зберегти віддалене налаштування, дочекайтеся підтвердження чернетки сервером, а потім
застосуйте підтверджені значення через `useSettingsStore.getState().updateSettings(values)`.
Якщо збереження не вдалося, збережіть чернетку для повторної спроби. [Реалізація провайдера](https://github.com/omnitron-dev/omni/blob/v0.4.48/packages/prism/src/core/provider-root.tsx)

### Провайдер із фіксованим LTR без пакета RTL (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Застосунки з напрямком письма зліва направо, яким не потрібне перемикання на RTL під час виконання, можуть імпортувати
`PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`,
`createPrismSsrThemeScope`, `PrismContext` і `usePrismContext` із
`@omnitron-dev/prism/core/ltr` замість `@omnitron-dev/prism/core`. Точка входу LTR
використовує той самий кеш Emotion, палітри, базові стилі та локалізацію, але без
імпорту `stylis-plugin-rtl`:

- `features.rtl` примусово встановлюється в `false`, а `theme.direction` залишається `'ltr'`.
- `defaultSettings.direction` ігнорується, а `setDirection()` стає порожньою операцією (no-op),
  залишаючи будь-яке раніше збережене в сховищі налаштування RTL недоторканим замість того,
  щоб перезаписувати його.
- Імпортуйте `@omnitron-dev/prism/core/ltr` узгоджено в усіх серверних і клієнтських
  точках входу; імпорт повної точки входу `@omnitron-dev/prism/core` будь-де в тому самому
  бандлі повертає `stylis-plugin-rtl` назад.

### Запобігання миготінню неправильної теми (SSR) {#flash-of-wrong-theme-prevention-ssr}

Використовуйте однакову конфігурацію `PrismProvider` (`modeStorageKey` і `defaultMode`)
у серверному макеті та клієнтському дереві, і рендерьте `PrismThemeScript` перед
видимим вмістом. Він використовує `InitColorSchemeScript` із MUI та фактичний селектор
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
збережене налаштування ще до завантаження React. Явне типове значення `system` також додає
резервне CSS media-правило для читачів без JavaScript або доступу до сховища. Явні
налаштування світлого/темного режимів і примусові режими мають пріоритет. Скрипт приймає CSP `nonce`;
коли він рендериться поза провайдером, передайте відповідний `attribute`.

У збиральному рендерері, такому як Lumen, Prism також надає низькопріоритетне правило
полотна (canvas) для стандартного класу або селектора data-атрибута. За наявності літерального
фону палітри браузер може відмалювати збережений режим ще до надходження зовнішнього CSS.
Фон, заданий як CSS-змінна, усе одно потребує свого визначення.
Дозвольте той самий nonce як у політиці скриптів, так і в політиці стилів. Власні стилі сайту
мають пріоритет.

Щоб перевірити перше відмальовування, виберіть Dark у системі зі світлим режимом (Light), затримайте
зовнішній CSS і перезавантажте сторінку. Перевірте фон документа до запуску першого клієнтського
модуля. Повторіть зі зворотними налаштуваннями та з вибраним System.

Для власної палітри застосунку передайте `themeOverrides={({ mode }) => ({ palette: ... })}`.
Фабрика обчислює цей колбек для **обох** конкретних режимів, і ніколи для `system`.
Зберігайте спільні визначення типографіки та компонентів незалежними від режиму цього колбеку.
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

Попередньо налаштовані палітри для поширених естетик. Оберіть одну за назвою через
опцію `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Доступні пресети (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Кожен пресет надає парну світлу та темну палітри. Його візуальна
ідентичність не замінює вибраний режим. Оберіть пресет, а потім нашаруйте зверху
`primaryColor`, `borderRadius` і `density`.

## Щільність {#density}

Три рівні щільності налаштовують відступи + типографіку + розміри елементів керування:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Таблиці, списки, форми й діалоги реагують автоматично. Зручно для
насичених інформацією адміністративних інтерфейсів.

## Міксини {#mixins}

Багаторазові допоміжні стилі (більшість із них — функції, що повертають `CSSObject`, який ви
розгортаєте в `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Вбудовані міксини (ключі в об'єкті `mixins`):

| Міксин | Ефект |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Градієнтне заповнення тексту |
| `bgGradient({ direction, colors, ... })` | Лінійний градієнтний фон |
| `bgBlur({ blur, color })` | Розмиття фону за елементом |
| `borderGradient({ color, borderWidth, borderRadius })` | Градієнтна рамка |
| `maxLine({ lines, lineHeight })` | Багаторядкове обрізання з трикрапкою |
| `scrollbarStyles(theme, { autoHide: true })` | Нативна стилізована смуга прокрутки; показ при наведенні/фокусі на точних вказівниках |
| `hideScrollX` / `hideScrollY` | Контейнери з прихованою смугою прокрутки (об'єкти) |

(Окремі помічники для смуги прокрутки та обрізання тексту також експортуються за іменем:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Для компактних елементів керування з іконкою, де круглий контур фокусу з клавіатури має
обрамляти внутрішню іконку, а не широку область натискання, розгорніть
`iconFocusRingProps(options?: IconFocusRingOptions)` із
`@omnitron-dev/prism/theme` (або кореня пакета) на фокусовану кнопку чи
посилання та позначте квадратну обгортку іконки атрибутом `data-prism-focus-icon` (або власним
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
Вона переносить круглий контур `:focus-visible` / `.Mui-focusVisible` на
відповідну дочірню іконку через `&:has(...)`, адаптується до `Highlight` за
`forced-colors: active`, пригнічує кільце, коли вказівник натискає на вже
сфокусований з клавіатури елемент керування, та коректно відступає до запасного варіанта, коли `:has()` або селектор іконки
відсутні.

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

Корисно для впровадження єдиних правил у всьому проєкті (наприклад, «усі
кнопки мають варіант contained, без верхнього регістру»).

## Експорт CSS-змінних {#css-variables-export}

Для компонентів і CSS навколо провайдера Prism використовуйте змінні, які генерує MUI, наприклад `var(--prism-palette-primary-main)`. Вони автоматично відстежують активну колірну схему та налаштований префікс без додаткового генератора тем.

`generateCssVariables(theme, config)` проєктує одну обчислену палітру в окремий словник змінних для споживачів поза MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Результатом є об'єкт, а не рядок таблиці стилів. У браузері цей API також застосовує проєкцію до документа. Він не надає парних SSR-схем і не замінює `PrismThemeScript`; не запускайте його як другого власника режиму поруч із провайдером.

## Антипатерни {#anti-patterns}

- **Жорстко зашиті hex-кольори в компонентах.** Використовуйте `theme.palette.X` / `sx={{ color: 'primary.main' }}`, щоб коректно працювали темний режим і перемикання тем.
- **`px` усюди.** Використовуйте одиниці відступів; для типографіки — відносні `rem`.
- **Кілька `<ThemeProvider>` у дереві компонентів.** Це заплутує успадкування та дублює правила `CssBaseline`.
- **`styled()` для окремих компонентів заради одноразових кольорів.** Для одноразових стилів краще використовувати `sx`, а `styled()` — для повторюваних патернів.
- **Конкуруючі власники режиму.** Оберіть сховище налаштувань, контрольований батьківський компонент або нативне збереження стану вебсайту; не додавайте окремі слухачі сховища чи медіазапитів на рівні сайту.
- **Сусідні селектори `:not(:first-of-type)` / `:nth-of-type` у `styleOverrides`.** У MUI v9 застарілий патерн of-type замінено явними класами позиціонування (`firstButton` / `middleButton` / `lastButton` у `ToggleButtonGroup`, аналогічні мітки в інших згрупованих компонентах). Форма of-type непомітно дає збій, щойно споживачі додають елементи-обгортки або фрагменти; універсальною заміною за відсутності класу позиції є селектори позиції дочірніх елементів (`:first-child` / `:last-child` / `:nth-child`).
- **Обгортки `forwardRef` у коді компонентів.** React 19 автоматично передає `ref` через пропси — оголосіть `ref?: Ref<HTMLElement>` в інтерфейсі пропсів і використовуйте його напряму. Жодного `forwardRef` і жодного подальшого налаштування `displayName`.

## Спільна айдентика Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Як Omnitron Console, так і цей сайт документації використовують спільні токени палітри, перевизначення теми MUI та векторний знак бренду через `@omnitron-dev/prism/identity`:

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
| `omnitronTokens` / `omnitronCssVariables(mode)` | Необроблені токени кольорів, шрифтів і радіусів, а також карта CSS-змінних (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Доступний SVG-знак із підтримкою `state: 'idle' \| 'loading' \| 'success' \| 'error'` (зупиняє анімації поза екраном або за `prefers-reduced-motion`) та парний логотип бренду |
| `OmnitronSplash` | Повноекранна заставка завантаження, побудована на основі `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Необроблена геометрія SVG-шляхів і статична SVG-розмітка для фавіконок або SSR-оболонок |

## Підібрані UI-примітиви — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` — це легковагова точка входу MUI v9 у Prism (118 експортів) для споживачів, яким потрібні тематизовані примітиви без підключення важких бандлів компонентів: вона експортує `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx` (опціональний допоміжний об'єкт для перенесення довгих міток чипів без пробілів зі збереженням нестиснених елементів іконки/аватара/видалення та `minHeight`, що враховує щільність; для батьківського елемента задайте `minWidth: 0`), `Scrollbar`, основні поверхні й поля введення MUI (`Box`, `Stack`, `Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, `Select`, `TextField`, …), а також локалізовані поля введення дати й часу (`PrismDatePicker`, `PrismTimePicker`, `PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

`Select` і `TextField` (із `select`), експортовані з `@omnitron-dev/prism/ui`, обгортають примітиви MUI так, щоб повторне відкриття випадаючого меню одразу після закриття скидало рухомий фокус на вибрану опцію без повторного монтування поля. Обидві обгортки зберігають `native`, користувацькі `slots.select`, `MenuProps.slots.list` та перевизначення рівня теми `MuiTextField.defaultProps.slots.select` / `MuiMenu.defaultProps.slots.list`.

## Сімейства іконок застосунку {#application-icon-families}

`PrismIconProvider` з `@omnitron-dev/prism/icons` надає семантичний набір іконок для макетів, редакторів, графів і слотів MUI, включно з порталами (`@omnitron-dev/prism/icons` також експортує `createPrismIcon`, `DuotoneIcon`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon` [слот `themePicker` для кнопок відкриття меню оформлення, окремий від опцій режиму], `CameraIcon` [слот `camera`] та понад 45 іменованих семантичних іконок, як-от `AddIcon`, `SearchIcon` і `PanelCollapseIcon`). Його проп `icons` приймає частковий `PrismIconSet` і ліниво розв'язує перевизначення для кожного відрендереного слота (перевіряючи React-компонент, обгортки `forwardRef`, `memo` і `lazy` без виклику завантажувачів під час SSR); відсутні слоти зберігають іконку батьківського провайдера або вбудованого набору. Використовуйте `selectPrismIcons(profile, names)` для вибору валідованої підмножини слотів іконок для вибіркового посторінкового бандлінгу (викидає `TypeError` для невідомих слотів або некоректних компонентів), `Record<PrismIconName, PrismIconComponent>` для покриття кожного слота на етапі компіляції та `prismIconNames` для їх переліку. Передані компоненти приймають `SvgIconProps`, перенаправляють ref на SVG та зберігають семантику доступності MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Застосунок самостійно надає та ліцензує свою графіку. Провайдер не завантажує іконки й не замінює відрендерений DOM. Слоти MUI на рівні компонентів і явні пропси іконок мають пріоритет; вкладені провайдери успадковують зовнішній набір.

## Дивіться також {#see-also}

- [Каталог компонентів](./components.md) — компоненти, стилізовані за допомогою цих токенів
- [Макети](./layouts.md) — `<DashboardLayout>` зчитує щільність
- [Каталог хуків](./hooks-catalog.md) — `useSettingsStore`, хуки, чутливі до теми
- [Документація з тем MUI v9](https://mui.com/material-ui/customization/theming/) — базова основа
