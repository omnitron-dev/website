---
sidebar_position: 7
id: "ru/frontend/prism/theme"
slug: "/ru/docs/frontend/prism/theme"
title: "Тема"
description: "Палитра, типографика, тени, тёмный режим, пресеты."
locale: "ru"
canonicalId: "frontend/prism/theme"
canonicalSha256: "f22ea63bcdecddf8"
---

# Тема {#theme}

Тема Prism — это тема MUI v9 с расширениями (пользовательские тени,
токены плотности, пресеты бренда, переопределение основного цвета во время выполнения).
Фабрика `createPrismTheme` формирует полноценную тему MUI из
небольшого набора высокоуровневых опций.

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
> `<PrismProvider>` самостоятельно собирает тему из хранилища настроек.
> Используйте эту фабрику, когда тема нужна вне React (SSR, Storybook, тесты).

## Палитра {#palette}

`createPrismTheme` не принимает сырой объект MUI `palette`. Вместо этого вы
выбираете `preset` и (при необходимости) `primaryColor`, а Prism сам формирует
полную палитру — включая светлую и тёмную цветовые схемы, а также канальные
варианты. Итоговый объект `theme.palette` представляет собой стандартную палитру MUI:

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

Чтобы задать фирменный цвет, передайте `primaryColor: '#7c4dff'` — Prism сам
вычислит светлые и тёмные оттенки, а также цвет контрастного текста. Для более
глубокой настройки передавайте сырые опции MUI через параметр `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Семантические цветовые токены {#semantic-colour-tokens}

Избегайте hex-кодов в коде приложения — используйте токены темы:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Это обеспечивает автоматическую работу тёмного режима и позволяет менять
оформление, не затрагивая код компонентов.

### Читаемые поверхности статусов {#readable-status-surfaces}

Стандартные и мягкие уведомления, мягкие чипы и мягкие метки используют единую
политику контрастности. Prism сравнивает оттенки семантических цветов с их
полупрозрачной заливкой, наложенной поверх `background.paper`, и при наличии
выбирает оттенок с контрастностью не менее 4.5:1. При этом сохраняется цветовой
токен и генерируются правила для обеих схем, поэтому пользовательские префиксы
CSS-переменных и переключение между светлым и тёмным режимами на лету продолжают
работать. Это также распространяется на MUI `Alert` и `Chip`, используемые
напрямую внутри `PrismProvider` или `createPrismTheme`.

Пользовательские палитры могут использовать либо обычные тональные роли MUI,
либо инвертированную тёмную шкалу Prism. Если ни один из переданных оттенков
не обеспечивает достаточную читаемость или цвет может быть вычислен только
браузером, Prism применяет `text.primary`. Инвертированные метки используют
белую поверхность темы и серый текст в качестве запасного варианта. Цвета,
разрешаемые браузером, нестандартные родительские фоны и переопределения `sx`
на уровне приложения по-прежнему требуют проверки контрастности в итоговом
интерфейсе: расчёт исходит из того, что под полупрозрачной заливкой находится
непрозрачный `background.paper`.

Свойство `color` у уведомления переопределяет его внешний вид, тогда как
`severity` по-прежнему определяет его смысл и иконку. Например,
`<Alert severity="warning" color="error">` использует палитру ошибки с иконкой
предупреждения. Для пояснения состояния используйте не только цвет, но и текст.

## Типографика {#typography}

Prism определяет три семейства шрифтов (`typography.fontFamily` в
`@omnitron-dev/prism/theme`) и задаёт для `CreatePrismThemeOptions.fontSize`
значение по умолчанию **`16`** px (с ограничением в диапазоне `12–20`):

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

`spacing: 8` означает, что `theme.spacing(N) === 8 × N` пикселей. Сокращения в
`sx` интерпретируют числа в единицах отступов:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Соглашение: используйте единицы отступов (`p: 2`), а не значения в пикселях
(`p: '16px'`) — это сохраняет единый и легко настраиваемый ритм.

## Форма и тени {#shape--shadows}

Базовый радиус скругления задаётся через опцию `borderRadius` (число в px) —
`createPrismTheme({ borderRadius: 8 })`. В итоговой теме MUI он доступен как
`theme.shape.borderRadius`. Для теней используется стандартный 25-шаговый кортеж
MUI `shadows`, создаваемый функцией `createShadows(primaryColor?, opacityMultiplier?)`
(а также `darkShadow` для тёмных поверхностей; `PrismTheme` **не** добавляет
объект `customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Используйте `<Paper elevation={N}>` или `sx={{ boxShadow: 2 }}`, чтобы выбрать шаг
из `theme.shadows`. Пакет `@omnitron-dev/prism/theme` также экспортирует
вспомогательные функции для работы с цветами и миксинами, включая
`generateColorScale`, `invertColorScale`, `getContrastRatio`, `getContrastText`,
`lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`,
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`,
`syntaxHighlightStyles` и ключевые кадры анимаций (`spinKeyframes`,
`pulseKeyframes`, `shimmerKeyframes`, `fadeInKeyframes`, `slideUpKeyframes`).

## Тёмный режим {#dark-mode}

Prism компилирует обе цветовые схемы MUI. Компонент должен использовать
CSS-переменные для цветов и `theme.applyStyles('dark', styles)` для правил,
зависящих от схемы; не следует выбирать отображаемые стили через
`theme.palette.mode`.

`PrismProvider` поддерживает три явные модели управления режимом:

| Владелец | Конфигурация провайдера | Обновление настройки |
| --- | --- | --- |
| Настройки приложения | Без пропсов режима | `usePrismContext().setMode()` или хранилище настроек |
| Родительский компонент | `mode` и `onModeChange` | Родитель обновляет контролируемый проп |
| Настройка сайта | `modeStorageKey` и необязательный `defaultMode` | `usePrismContext().setMode()`; нативный механизм MUI сохраняет и синхронизирует значение |

Не сочетайте `mode` с `modeStorageKey`. Контролируемый выбор никогда не
записывается в глобальное хранилище настроек Prism. Пользовательское
предпочтение может быть `light`, `dark` или `system`; `theme.palette.mode` — это
вычисленная палитра. `toggleMode()` переключает на противоположную вычисленную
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
**Save**. Храните черновик в форме. Передавайте только просматриваемые поля, а
при предпросмотре светлого или тёмного режима передавайте `mode` отдельно.
**Cancel** очищает черновик и восстанавливает сохранённое оформление.
Перезагрузка страницы также сбрасывает черновик.

Чтобы сохранить настройку на сервере, дождитесь подтверждения черновика
сервером, а затем примените подтверждённые значения через
`useSettingsStore.getState().updateSettings(values)`. Если сохранение
завершилось ошибкой, сохраните черновик для повторной попытки.
[Реализация провайдера](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/prism/src/core/provider.tsx)

### Предотвращение мерцания неверной темы (SSR) {#flash-of-wrong-theme-prevention-ssr}

Используйте одинаковую конфигурацию `PrismProvider` (`modeStorageKey` и
`defaultMode`) в серверном макете и клиентском дереве, и рендерите
`PrismThemeScript` до видимого содержимого. Он использует `InitColorSchemeScript`
из MUI и фактический селектор провайдера; не добавляйте отдельный скрипт
инициализации сайта, слушатель хранилища или CSS-палитру.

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

Обе палитры присутствуют в статическом HTML. Небольшой стартовый скрипт выбирает
сохранённую настройку до загрузки React. Явно заданное значение по умолчанию
`system` также добавляет резервное CSS-правило по медиа-запросу для
пользователей без JavaScript или доступа к хранилищу. Явные предпочтения
светлого/тёмного режима и принудительные режимы имеют приоритет. Скрипт
принимает CSP `nonce`; при рендеринге вне провайдера передайте соответствующий
`attribute`.

В собирающем рендерере, таком как Lumen, Prism также добавляет правило холста с
низким приоритетом для стандартного селектора класса или data-атрибута. Если
фон задан литеральным цветом палитры, браузер сможет отрисовать сохранённый режим
до загрузки внешнего CSS. Фоновому цвету, заданному через CSS-переменную, всё
равно требуется её определение. Разрешите один и тот же nonce как в политике
скриптов, так и в политике стилей. Собственные стили сайта имеют более высокий
приоритет.

Чтобы проверить первую отрисовку, выберите Dark в системе со светлой темой,
задержите загрузку внешнего CSS и перезагрузите страницу. Проверьте фон
документа до выполнения первого клиентского модуля. Повторите проверку с
обратными настройками и при выборе System.

Для палитры приложения передайте `themeOverrides={({ mode }) => ({ palette: ... })}`.
Фабрика вызывает этот колбэк для **обоих** конкретных режимов и никогда не
передаёт `system`. Общие настройки типографики и компонентов не должны зависеть
от режима из этого колбэка. Стили компонентов используют `theme.vars` и
`theme.applyStyles()`, благодаря чему начальная разметка на сервере и клиенте
остаётся стабильной.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Пресеты {#presets}

Предварительно настроенные палитры для популярных визуальных стилей. Выберите
нужную по имени через опцию `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Доступные пресеты (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Каждый пресет предоставляет парные светлую и тёмную палитры. Его
визуальный стиль не заменяет выбранный режим. Выберите пресет, а затем при
необходимости настройте поверх него `primaryColor`, `borderRadius` и `density`.

## Плотность {#density}

Три уровня плотности регулируют отступы, типографику и размеры элементов управления:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Таблицы, списки, формы и диалоги адаптируются автоматически. Это удобно для
административных интерфейсов с высокой плотностью информации.

## Миксины {#mixins}

Переиспользуемые вспомогательные функции стилей (большинство из них возвращают
`CSSObject`, который можно развернуть в `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Встроенные миксины (ключи объекта `mixins`):

| Миксин | Эффект |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Градиентная заливка текста |
| `bgGradient({ direction, colors, ... })` | Линейный градиент фона |
| `bgBlur({ blur, color })` | Размытие фона (backdrop blur) |
| `borderGradient({ color, borderWidth, borderRadius })` | Градиентная граница |
| `maxLine({ lines, lineHeight })` | Многострочное усечение с многоточием |
| `scrollbarStyles(theme, { autoHide: true })` | Нативная полоса прокрутки в стиле темы; появление при наведении/фокусе на точных указателях |
| `hideScrollX` / `hideScrollY` | Контейнеры со скрытой полосой прокрутки (объекты) |

(Отдельные хелперы для полос прокрутки и усечения текста также экспортируются по
имени: `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## Переопределения темы для компонентов {#components-theme-overrides}

Передавайте сырые переопределения компонентов MUI через опцию `overrides`:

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

Полезно для соблюдения единых соглашений по всему проекту (например, «все
кнопки в стиле contained, без верхнего регистра»).

## Экспорт CSS-переменных {#css-variables-export}

Для компонентов и CSS вокруг провайдера Prism используйте переменные,
генерируемые MUI, например `var(--prism-palette-primary-main)`. Они
автоматически следуют активной цветовой схеме и заданному префиксу без
отдельного генератора темы.

`generateCssVariables(theme, config)` проецирует одну вычисленную палитру в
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
не заменяет `PrismThemeScript`; не запускайте его в качестве второго владельца
режима наряду с провайдером.

## Антипаттерны {#anti-patterns}

- **Жёстко заданные hex-цвета в компонентах.** Используйте
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`, чтобы корректно
  работали тёмный режим и переключение тем.
- **`px` повсюду.** Используйте единицы отступов и относительные `rem` для
  типографики.
- **Несколько `<ThemeProvider>` в дереве.** Это путает наследование и
  дублирует правила `CssBaseline`.
- **Отдельный `styled()` для разовых цветов в компоненте.** Для единичных
  случаев используйте `sx`, а `styled()` — для повторяющихся паттернов.
- **Конкурирующие владельцы режима.** Выберите хранилище настроек,
  контролируемый родительский компонент или нативное сохранение настроек сайта;
  не добавляйте отдельные слушатели хранилища или медиа-запросов для сайта.
- **Селекторы соседних элементов `:not(:first-of-type)` / `:nth-of-type` в
  `styleOverrides`.** В MUI v9 отказались от устаревшего шаблона `of-type` в
  пользу явных позиционных классов (`firstButton` / `middleButton` /
  `lastButton` в `ToggleButtonGroup` и аналогичных меток в других
  сгруппированных компонентах). Вариант `of-type` незаметно перестаёт
  срабатывать, как только потребители добавляют элементы-обёртки или
  фрагменты; если позиционный класс отсутствует, универсальной заменой служат
  селекторы позиции дочерних элементов (`:first-child` / `:last-child` /
  `:nth-child`).
- **Обёртки `forwardRef` в коде компонентов.** React 19 передаёт `ref` через
  пропсы автоматически — объявите `ref?: Ref<HTMLElement>` в интерфейсе пропсов
  и используйте его напрямую. Никаких `forwardRef` и последующего задания
  `displayName`.

## Единая айдентика Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

И Omnitron Console, и этот сайт документации используют общие токены палитры,
переопределения темы MUI и векторный фирменный знак через `@omnitron-dev/prism/identity`:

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
| `omnitronTheme({ mode })` | Колбэк `PrismProvider.themeOverrides`, возвращающий парные светлые и тёмные переопределения MUI и CSS-переменные `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Исходные токены цветов, шрифтов и скруглений, а также карта CSS-переменных (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Доступный SVG-знак с поддержкой `state: 'idle' \| 'loading' \| 'success' \| 'error'` (приостанавливающий анимации вне экрана или при `prefers-reduced-motion`) и парная фирменная композиция с логотипом |
| `OmnitronSplash` | Полноэкранная заставка загрузки на базе `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Исходная геометрия SVG-контуров и статическая SVG-разметка для фавиконок или SSR-оболочек |

## Отобранные UI-примитивы — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` — это лёгкая точка входа MUI v9 в Prism (116
экспортов) для потребителей, которым нужны темизированные примитивы без
подключения тяжёлых бандлов компонентов: она экспортирует `PrismThemeProvider`,
`useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar`, базовые
поверхности и поля ввода MUI (`Box`, `Stack`, `Paper`, `Button`, `IconButton`,
`Typography`, `Dialog`, `Menu`, `Tooltip`, …), а также локализованные поля выбора
даты и времени (`PrismDatePicker`, `PrismTimePicker`, `PrismDateTimePicker`,
`datePickerEnUS`, `datePickerRuRU`).

## Семейства иконок приложения {#application-icon-families}

`PrismIconProvider` из `@omnitron-dev/prism/icons` передаёт семантический набор
иконок макетам, редакторам, графам и слотам MUI, включая порталы (`@omnitron-dev/prism/icons`
также экспортирует `createPrismIcon`, `DuotoneIcon` и более 45 именованных
семантических иконок, таких как `AddIcon`, `SearchIcon` и `PanelCollapseIcon`).
Его проп `icons` принимает частичный `PrismIconSet`; отсутствующие слоты
сохраняют родительскую или встроенную иконку. Используйте
`Record<PrismIconName, PrismIconComponent>` для проверки покрытия каждого слота
на этапе компиляции и `prismIconNames` для их перечисления. Передаваемые
компоненты принимают `SvgIconProps`, пробрасывают ref на SVG и сохраняют
семантику доступности MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Приложение само предоставляет и лицензирует графику. Провайдер не загружает
иконки по сети и не подменяет отрендеренный DOM. Слоты MUI на уровне компонентов
и явно переданные пропы иконок имеют приоритет; вложенные провайдеры наследуют
внешний набор.

## Смотрите также {#see-also}

- [Каталог компонентов](./components.md) — компоненты, темизируемые с помощью этих токенов
- [Макеты](./layouts.md) — `<DashboardLayout>` считывает плотность интерфейса
- [Каталог хуков](./hooks-catalog.md) — `useSettingsStore`, хуки с поддержкой тем
- [Документация по темизации MUI v9](https://mui.com/material-ui/customization/theming/) — базовая основа
