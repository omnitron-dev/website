---
sidebar_position: 7
id: "ru/frontend/prism/theme"
slug: "/ru/docs/frontend/prism/theme"
title: "Тема"
description: "Палитра, типографика, тени, тёмный режим, пресеты."
locale: "ru"
canonicalId: "frontend/prism/theme"
canonicalSha256: "3c4a18414827e790"
---

# Тема {#theme}

Тема Prism представляет собой тему MUI v9 с расширениями (пользовательские тени,
токены плотности, брендовые пресеты, переопределение основного цвета во время
выполнения). Фабрика `createPrismTheme` формирует полноценную тему MUI из
небольшого набора высокоуровневых параметров.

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

> Большинство приложений никогда не вызывают `createPrismTheme` напрямую —
> `<PrismProvider>` строит тему из хранилища настроек автоматически. Используйте
> фабрику тогда, когда тема нужна вне React (SSR, Storybook, тесты).

## Палитра {#palette}

`createPrismTheme` не принимает «сырой» объект MUI `palette`. Вместо этого вы
выбираете `preset` и (при необходимости) `primaryColor`, а Prism сам формирует
полную палитру — включая светлую и тёмную цветовые схемы, а также канальные
варианты. Итоговый объект `theme.palette` является стандартной палитрой MUI:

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

Чтобы задать цвет бренда, передайте `primaryColor: '#7c4dff'` — Prism вычислит
светлый/тёмный оттенки и контрастный текст. Для более глубокой настройки
передайте «сырые» параметры MUI через опцию `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Семантические цветовые токены {#semantic-colour-tokens}

Избегайте hex-кодов в коде приложения — используйте токены темы:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Это гарантирует автоматическую работу тёмного режима и позволяет менять
оформление, не затрагивая код компонентов.

### Читаемые поверхности статусов {#readable-status-surfaces}

Стандартные и мягкие (soft) уведомления, мягкие чипы и мягкие метки подчиняются
единой политике контрастности. Prism сравнивает семантические цветовые тона с их
полупрозрачной заливкой, наложенной поверх `background.paper`, и при наличии
выбирает тон с контрастностью не ниже 4.5:1. При этом сохраняется цветовой токен
и генерируются правила для обеих схем, поэтому пользовательские префиксы
CSS-переменных и переключение светлого/тёмного режима на лету продолжают
работать. Это также распространяется на компоненты MUI `Alert` и `Chip`,
используемые напрямую внутри `PrismProvider` или `createPrismTheme`.

Пользовательские палитры могут использовать как обычные тональные роли MUI, так
и инвертированную тёмную шкалу Prism. Если ни один из переданных тонов не
обеспечивает достаточную читаемость или цвет может быть вычислен только
браузером, Prism использует `text.primary`. Инвертированные метки используют
белую поверхность темы и запасной серый цвет текста. Для цветов, вычисляемых
браузером, пользовательских фонов родительских элементов и переопределений `sx` на
уровне приложения всё равно требуется проверка контрастности в итоговом
интерфейсе; расчёт предполагает непрозрачный `background.paper` под
полупрозрачной заливкой.

Свойство `color` у уведомления переопределяет его внешний вид, тогда как
`severity` по-прежнему определяет смысл и иконку. Например,
`<Alert severity="warning" color="error">` использует палитру ошибки вместе с
иконкой предупреждения. Для пояснения состояния используйте не только цвет, но
и текст.

## Типографика {#typography}

Prism определяет три семейства шрифтов (`typography.fontFamily` в
`@omnitron-dev/prism/theme`) и устанавливает значение по умолчанию для
`CreatePrismThemeOptions.fontSize` равным **`16`** px (ограничено диапазоном
`12–20`):

- **`primary`** (основной текст и UI): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (заголовки `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (код и табличные данные): `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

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

Применяйте через `<Typography>` или `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Отступы {#spacing}

`spacing: 8` означает, что `theme.spacing(N) === 8 × N` пикселей. Сокращённая
запись в `sx` интерпретирует числа в единицах отступов:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Соглашение: используйте единицы отступов (`p: 2`), а не значения в пикселях
(`p: '16px'`) — это сохраняет единый ритм и упрощает его настройку.

## Форма и тени {#shape--shadows}

Задайте базовый радиус скругления через опцию `borderRadius` (число в
пикселях) — `createPrismTheme({ borderRadius: 8 })`. В итоговой теме MUI оно
доступно как `theme.shape.borderRadius`. Тени используют стандартный
25-ступенчатый кортеж MUI `shadows`, создаваемый функцией
`createShadows(primaryColor?, opacityMultiplier?)` (плюс `darkShadow` для тёмных
поверхностей; `PrismTheme` **не** добавляет объект `customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Используйте `<Paper elevation={N}>` или `sx={{ boxShadow: 2 }}`, чтобы выбрать
ступень из `theme.shadows`. `@omnitron-dev/prism/theme` также экспортирует
вспомогательные функции для работы с цветами и миксины, включая
`generateColorScale`, `invertColorScale`, `getContrastRatio`, `getContrastText`,
`lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`,
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`,
`syntaxHighlightStyles` и ключевые кадры анимаций (`spinKeyframes`,
`pulseKeyframes`, `shimmerKeyframes`, `fadeInKeyframes`, `slideUpKeyframes`).

## Тёмный режим {#dark-mode}

Prism компилирует обе цветовые схемы MUI. Компонент использует CSS-переменные
для цветов и `theme.applyStyles('dark', styles)` для правил конкретной схемы; он
не должен выбирать отрисовываемые стили на основе `theme.palette.mode`.

`PrismProvider` поддерживает три явные модели владения режимом:

| Владелец | Конфигурация провайдера | Обновление настройки |
| --- | --- | --- |
| Настройки приложения | Без пропсов режима | `usePrismContext().setMode()` или хранилище настроек |
| Родительский компонент | `mode` и `onModeChange` | Родитель обновляет управляемый проп |
| Настройка сайта | `modeStorageKey` и необязательный `defaultMode` | `usePrismContext().setMode()`; нативный MUI сохраняет и синхронизирует значение |

Не совмещайте `mode` с `modeStorageKey`. Управляемый выбор никогда не записывает
значение в глобальное хранилище настроек Prism. Пользовательская настройка
может принимать значения `light`, `dark` или `system`; `theme.palette.mode` — это
разрешённая палитра. `toggleMode()` выбирает противоположную разрешённую
палитру, а `setMode('system')` восстанавливает отслеживание настроек
операционной системы.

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

### Предпросмотр изменений перед сохранением {#preview-before-saving}

`PrismProvider` принимает проп `appearance` для форм, где пользователь хочет
увидеть изменение цвета, контрастности, пресета или размера шрифта до нажатия
**Save**. Храните черновик в форме. Передавайте только те поля, для которых
выполняется предпросмотр, и передавайте `mode` отдельно при предпросмотре светлой
или тёмной темы. **Cancel** очищает черновик и восстанавливает сохранённое
оформление. Перезагрузка страницы также сбрасывает черновик.

Чтобы сохранить настройку на сервере, дождитесь подтверждения черновика от
сервера, а затем примените подтверждённые значения с помощью
`useSettingsStore.getState().updateSettings(values)`. Если сохранение не удалось,
оставьте черновик доступным для повторной попытки. [Реализация провайдера](https://github.com/omnitron-dev/omni/blob/v0.4.43/packages/prism/src/core/provider-root.tsx)

### Фиксированный LTR-провайдер без RTL-бандла (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Приложения с письмом слева направо, которым не требуется переключение RTL во
время выполнения, могут импортировать `PrismProvider`, `PrismThemeScript`,
`PrismThemeScriptContext`, `createPrismSsrThemeScope`, `PrismContext` и
`usePrismContext` из `@omnitron-dev/prism/core/ltr` вместо
`@omnitron-dev/prism/core`. Точка входа LTR использует те же кеш Emotion,
палитры, базовые стили и локализацию, но без импорта `stylis-plugin-rtl`:

- `features.rtl` принудительно устанавливается в `false`, а `theme.direction`
  остаётся `'ltr'`.
- `defaultSettings.direction` игнорируется, а `setDirection()` становится
  пустой операцией (no-op), оставляя ранее сохранённую в хранилище настройку
  RTL нетронутой вместо её перезаписи.
- Импортируйте `@omnitron-dev/prism/core/ltr` согласованно как в серверных, так
  и в клиентских точках входа; импорт полной точки входа
  `@omnitron-dev/prism/core` где-либо в том же бандле вернёт `stylis-plugin-rtl`
  обратно.

### Предотвращение мерцания неверной темы (SSR) {#flash-of-wrong-theme-prevention-ssr}

Используйте одинаковую конфигурацию `PrismProvider` (`modeStorageKey` и
`defaultMode`) в серверном макете и клиентском дереве и рендерите
`PrismThemeScript` до видимого содержимого. Он использует
`InitColorSchemeScript` из MUI и фактический селектор провайдера; не добавляйте
отдельный загрузчик сайта, слушатель хранилища или CSS-палитру.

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

Обе палитры присутствуют в статическом HTML. Небольшой начальный скрипт выбирает
сохранённую настройку ещё до загрузки React. Явно заданное значение по
умолчанию `system` также добавляет резервное CSS-правило по медиа-запросу для
клиентов без JavaScript или без доступа к хранилищу. Явные настройки
`light`/`dark` и принудительные режимы имеют приоритет. Скрипт принимает
CSP `nonce`; при рендеринге вне провайдера передайте соответствующий
`attribute`.

В собирающем рендерере, таком как Lumen, Prism также добавляет правило
низкого приоритета для холста (canvas) под стандартный селектор класса или
data-атрибута. При буквальном фоне палитры браузер сможет отрисовать
сохранённый режим до загрузки внешнего CSS. Фон, выраженный через
CSS-переменную, по-прежнему требует своего определения. Разрешите один и тот же
`nonce` как в политике скриптов, так и в политике стилей. Собственные стили
сайта имеют приоритет.

Чтобы проверить первую отрисовку, выберите Dark в системе с темой Light,
задержите загрузку внешнего CSS и перезагрузите страницу. Проверьте фон
документа до запуска первого клиентского модуля. Повторите проверку с обратными
настройками и с выбранным режимом System.

Для палитры приложения передайте `themeOverrides={({ mode }) => ({ palette: ... })}`.
Фабрика вызывает этот колбэк для **обоих** конкретных режимов и никогда для
`system`. Общие определения типографики и компонентов держите независимыми от
аргумента `mode` этого колбэка. Стили компонентов используют `theme.vars` и
`theme.applyStyles()`, чтобы их начальная серверная и клиентская разметка
оставалась стабильной.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Пресеты {#presets}

Заранее настроенные палитры для распространённых визуальных стилей. Выберите
нужную по имени через опцию `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Доступные пресеты (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Каждый пресет предоставляет парную светлую и тёмную палитры. Его
визуальная индивидуальность не заменяет выбранный режим. Выберите пресет, а
затем наложите сверху `primaryColor`, `borderRadius` и `density`.

## Плотность {#density}

Три уровня плотности регулируют отступы, типографику и размеры элементов
управления:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Таблицы, списки, формы и диалоги подстраиваются автоматически. Это удобно для
насыщенных информацией административных интерфейсов.

## Миксины {#mixins}

Переиспользуемые вспомогательные функции стилей (большинство из них — функции,
возвращающие `CSSObject`, который можно развернуть в `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Встроенные миксины (ключи объекта `mixins`):

| Миксин | Эффект |
| --- | --- |
| `textGradient(direction, ...colors)` | Градиентная заливка текста |
| `bgGradient({ direction, colors, ... })` | Линейный градиентный фон |
| `bgBlur({ blur, color })` | Размытие фона (`backdrop-filter`) |
| `borderGradient({ color, borderWidth, borderRadius })` | Градиентная рамка |
| `maxLine({ lines, lineHeight })` | Многострочное обрезание текста с многоточием |
| `scrollbarStyles(theme, { autoHide: true })` | Нативная тематическая полоса прокрутки; появление при наведении/фокусе для точных указателей |
| `hideScrollX` / `hideScrollY` | Контейнеры со скрытой полосой прокрутки (объекты) |

(Отдельные вспомогательные функции для полос прокрутки и многоточия также
экспортируются по имени: `customScrollbarMixin`, `hideScrollbarMixin`,
`textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Для компактных элементов управления с иконкой, где круговой контур фокуса с
клавиатуры должен обрамлять внутреннюю иконку, а не широкую область нажатия,
разверните `iconFocusRingProps(options?: IconFocusRingOptions)` из
`@omnitron-dev/prism/theme` (или корня пакета) на фокусируемую кнопку или ссылку
и пометьте квадратную обёртку иконки атрибутом `data-prism-focus-icon` (или
пользовательским `iconSelector`):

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

`iconFocusRingProps` возвращает `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`.
Эта функция переносит круговой контур `:focus-visible` / `.Mui-focusVisible` на
соответствующую вложенную иконку с помощью `&:has(...)`, адаптируется к
`Highlight` в режиме `forced-colors: active`, подавляет контур при клике
указателем по элементу, уже находящемуся в клавиатурном фокусе, и корректно
деградирует, если `:has()` или селектор иконки отсутствуют.

## Переопределение темы компонентов {#components-theme-overrides}

Передавайте «сырые» переопределения компонентов MUI через опцию `overrides`:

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

Это удобно для закрепления общепроектных соглашений (например, «все кнопки
имеют вариант `contained` и без верхнего регистра»).

## Экспорт CSS-переменных {#css-variables-export}

Для компонентов и CSS вокруг провайдера Prism используйте переменные,
генерируемые MUI, например `var(--prism-palette-primary-main)`. Они следуют за
активной цветовой схемой и настроенным префиксом без необходимости в ещё одном
генераторе темы.

`generateCssVariables(theme, config)` проецирует одну разрешённую палитру в
отдельный словарь переменных для потребителей вне MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Результатом является объект, а не строка таблицы стилей. В браузере этот API
также устанавливает проекцию в документ. Он не предоставляет парные SSR-схемы и
не заменяет `PrismThemeScript`; не запускайте его как второго владельца режима
рядом с провайдером.

## Антипаттерны {#anti-patterns}

- **Жёстко заданные hex-цвета в компонентах.** Используйте
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`, чтобы работали
  тёмная тема и переключение тем.
- **`px` повсюду.** Используйте единицы отступов и относительные `rem` для
  типографики.
- **Несколько `<ThemeProvider>` в дереве.** Это путает наследование
  и дублирует правила `CssBaseline`.
- **Отдельные `styled()` на уровне компонентов для разовых цветов.** Для единичных случаев используйте `sx`,
  а `styled()` — для повторяющихся паттернов.
- **Конкурирующие владельцы режима.** Выберите хранилище настроек, управляемого родителя
  или встроенное сохранение состояния сайта; не добавляйте собственные слушатели хранилища и media-запросов на уровне сайта.
- **Соседние селекторы `:not(:first-of-type)` / `:nth-of-type`
  в `styleOverrides`.** В MUI v9 отказались от устаревшего паттерна `of-type`
  в пользу явных позиционных классов
  (`firstButton` / `middleButton` / `lastButton` в
  `ToggleButtonGroup` и аналогичных меток в других сгруппированных
  компонентах). Вариант с `of-type` незаметно ломается, как только
  потребители добавляют элементы-обёртки или фрагменты; когда подходящего
  позиционного класса нет, универсальной заменой служат селекторы
  позиции дочернего элемента (`:first-child` / `:last-child` / `:nth-child`).
- **Обёртки `forwardRef` в коде компонентов.** React 19
  передаёт `ref` через пропсы автоматически — объявите
  `ref?: Ref<HTMLElement>` в интерфейсе пропсов и используйте
  его напрямую. Никаких `forwardRef` и последующей настройки `displayName`.

## Общая айдентика Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

И Omnitron Console, и этот сайт документации используют общие токены палитры,
переопределения темы MUI и векторный знак бренда через `@omnitron-dev/prism/identity`:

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

| Экспорт | Назначение |
| --- | --- |
| `omnitronTheme({ mode })` | Колбэк `PrismProvider.themeOverrides`, возвращающий парные светлые/тёмные переопределения MUI и CSS-переменные `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Исходные токены цветов, шрифтов и скруглений, а также карта CSS-переменных (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Доступный SVG-знак с поддержкой `state: 'idle' \| 'loading' \| 'success' \| 'error'` (приостанавливает анимации за пределами экрана или при `prefers-reduced-motion`) и парный логотип бренда |
| `OmnitronSplash` | Полноэкранный сплэш-экран загрузки на основе `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Исходная геометрия SVG-контуров и статическая SVG-разметка для фавиконок или SSR-оболочек |

## Подборка UI-примитивов — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` — это облегчённая точка входа MUI v9 в Prism (116
экспортов) для потребителей, которым нужны стилизованные темой примитивы без подключения тяжёлых
бандлов компонентов: она экспортирует `PrismThemeProvider`, `useTheme`, `useMediaQuery`,
`PrismIconProvider`, `Scrollbar`, базовые поверхности и элементы ввода MUI (`Box`, `Stack`,
`Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, …),
а также локализованные поля выбора даты и времени (`PrismDatePicker`, `PrismTimePicker`,
`PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

## Семейства иконок приложения {#application-icon-families}

`PrismIconProvider` из `@omnitron-dev/prism/icons` передаёт семантический набор иконок
макетам, редакторам, графам и слотам MUI, включая порталы (`@omnitron-dev/prism/icons`
также экспортирует `createPrismIcon`, `DuotoneIcon` и более 45 именованных семантических иконок, таких как
`AddIcon`, `SearchIcon` и `PanelCollapseIcon`). Его проп `icons`
принимает частичный `PrismIconSet`; для незаполненных слотов сохраняется иконка родителя или встроенная иконка.
Используйте `Record<PrismIconName, PrismIconComponent>` для проверки покрытия каждого
слота на этапе компиляции и `prismIconNames` для их перечисления. Передаваемые компоненты принимают
`SvgIconProps`, пробрасывают SVG `ref` и сохраняют семантику доступности MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Графику поставляет и лицензирует само приложение. Провайдер не загружает
иконки по сети и не подменяет отрендеренный DOM. Слоты MUI на уровне компонентов и явно переданные пропсы иконок
имеют более высокий приоритет; вложенные провайдеры наследуют внешний набор.

## Смотрите также {#see-also}

- [Каталог компонентов](./components.md) — компоненты, стилизованные с помощью этих токенов
- [Макеты](./layouts.md) — `<DashboardLayout>` считывает плотность интерфейса
- [Каталог хуков](./hooks-catalog.md) — `useSettingsStore`, хуки с поддержкой темы
- [Документация по темизации MUI v9](https://mui.com/material-ui/customization/theming/) — базовая основа
