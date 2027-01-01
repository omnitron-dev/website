---
sidebar_position: 7
id: "ru/frontend/prism/theme"
slug: "/ru/docs/frontend/prism/theme"
title: "Тема"
description: "Палитра, типографика, тени, тёмный режим, пресеты."
locale: "ru"
canonicalId: "frontend/prism/theme"
canonicalSha256: "e1d59eadaaad33a4"
---

# Тема {#theme}

Тема Prism представляет собой тему MUI v9 с расширениями (пользовательские тени, токены плотности, брендовые пресеты, переопределение основного цвета во время выполнения). Фабричная функция `createPrismTheme` формирует полноценную тему MUI из небольшого набора высокоуровневых параметров.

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

> Большинство приложений никогда не вызывают `createPrismTheme` напрямую — `<PrismProvider>` создаёт тему из хранилища настроек автоматически. Используйте фабрику, когда тема нужна вне React (SSR, Storybook, тесты). Чтобы не включать в бандл все каталоги `@mui/material/locale`, передайте конкретный объект MUI `Localization` через `<PrismProvider muiLocale={enUS}>` (поддерживается как в `@omnitron-dev/prism/core`, так и в `/core/ltr`, по умолчанию `enUS`) или вызовите `createPrismThemeWithLocale(locale, options)` из `@omnitron-dev/prism/theme` (строковый вариант `createPrismTheme({ locale })` сохраняет полный реестр локалей).

## Палитра {#palette}

`createPrismTheme` не принимает сырой объект `palette` из MUI. Вместо этого вы выбираете `preset` и (при необходимости) `primaryColor`, а Prism сам формирует полную палитру — включая светлую и тёмную цветовые схемы, а также канальные варианты. Итоговый объект `theme.palette` является стандартной палитрой MUI:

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

Чтобы задать фирменный цвет, передайте `primaryColor: '#7c4dff'` — Prism вычислит светлые/тёмные оттенки и цвет контрастного текста. Для более тонкой настройки передайте сырые параметры MUI через опцию `overrides` (`createPrismTheme({ overrides: { palette: { … } } })`).

### Семантические цветовые токены {#semantic-colour-tokens}

Избегайте hex-кодов в коде приложения — используйте токены темы:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Благодаря этому тёмный режим работает автоматически, а оформление можно менять, не затрагивая код компонентов.

### Читаемые поверхности статусов {#readable-status-surfaces}

Стандартные и мягкие уведомления, мягкие чипы и мягкие метки используют единую политику контрастности. Prism сравнивает семантические цветовые тона с их полупрозрачной заливкой, наложенной поверх `background.paper`, и при наличии выбирает тон с контрастностью не менее 4.5:1. При этом сохраняется цветовой токен и генерируются правила для обеих схем, поэтому пользовательские префиксы CSS-переменных и мгновенное переключение между светлой и тёмной темами продолжают работать. Это также распространяется на компоненты MUI `Alert` и `Chip`, используемые напрямую внутри `PrismProvider` или `createPrismTheme`.

Пользовательские палитры могут использовать либо обычные тональные роли MUI, либо инвертированную тёмную шкалу Prism. Если ни один из предоставленных тонов не обеспечивает достаточную читаемость или цвет может быть вычислен только браузером, Prism использует `text.primary`. Для инвертированных меток в качестве резервного варианта применяются белая поверхность и серый текст из темы. Цвета, разрешаемые браузером, нестандартные фоны родительских элементов и переопределения `sx` в приложении по-прежнему требуют проверки контрастности в итоговом интерфейсе; расчёт предполагает наличие непрозрачного `background.paper` под полупрозрачной заливкой.

Свойство `color` у уведомления переопределяет его внешний вид; `severity` по-прежнему определяет его смысл и иконку. Например, `<Alert severity="warning" color="error">` использует палитру ошибок с иконкой предупреждения. Чтобы пояснить состояние, используйте не только цвет, но и текст.

## Типографика {#typography}

Prism определяет три семейства шрифтов (`typography.fontFamily` в `@omnitron-dev/prism/theme`) и задаёт для `CreatePrismThemeOptions.fontSize` значение по умолчанию **`16`** px (ограничено диапазоном `12–20`):

- **`primary`** (основной текст и интерфейс): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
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

`spacing: 8` означает `theme.spacing(N) === 8 × N` пикселей. Сокращённая запись в `sx` интерпретирует числа в единицах отступа:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Соглашение: используйте единицы отступа (`p: 2`), а не значения в пикселях (`p: '16px'`) — это сохраняет единый и легко настраиваемый ритм интерфейса.

## Форма и тени {#shape--shadows}

Задайте базовый радиус скругления через параметр `borderRadius` (число в px) — `createPrismTheme({ borderRadius: 8 })`. Он становится доступным как `theme.shape.borderRadius` в итоговой теме MUI. Для теней используется стандартный 25-шаговый кортеж MUI `shadows`, генерируемый функцией `createShadows(primaryColor?, opacityMultiplier?)` (а также `darkShadow` для тёмных поверхностей; `PrismTheme` **не** добавляет объект `customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Используйте `<Paper elevation={N}>` или `sx={{ boxShadow: 2 }}`, чтобы выбрать шаг из `theme.shadows`. Пакет `@omnitron-dev/prism/theme` также экспортирует вспомогательные функции для работы с цветами и миксинами, включая `generateColorScale`, `invertColorScale`, `getContrastRatio`, `getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`, `PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`, `syntaxHighlightStyles` и ключевые кадры анимаций (`spinKeyframes`, `pulseKeyframes`, `shimmerKeyframes`, `fadeInKeyframes`, `slideUpKeyframes`).

## Тёмный режим {#dark-mode}

Prism компилирует обе цветовые схемы MUI. Компонент использует CSS-переменные для цветов и `theme.applyStyles('dark', styles)` для правил конкретной схемы; он не должен выбирать стили отрисовки на основе `theme.palette.mode`.

`PrismProvider` поддерживает три явные модели владения:

| Владелец | Конфигурация провайдера | Обновление настройки |
| --- | --- | --- |
| Настройки приложения | Без пропов режима | `usePrismContext().setMode()` или хранилище настроек |
| Родительский компонент | `mode` и `onModeChange` | Родитель обновляет управляемый проп |
| Настройка сайта | `modeStorageKey` и необязательный `defaultMode` | `usePrismContext().setMode()`; нативный механизм MUI сохраняет и синхронизирует её |

Не совмещайте `mode` с `modeStorageKey`. Управляемый выбор никогда не записывается в глобальное хранилище настроек Prism. Предпочтение принимает значения `light`, `dark` или `system`; `theme.palette.mode` — это вычисленная палитра. `toggleMode()` выбирает противоположную вычисленную палитру, а `setMode('system')` восстанавливает отслеживание настроек операционной системы.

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

`PrismProvider` принимает проп `appearance` для форм, в которых пользователь хочет увидеть изменение цвета, контрастности, пресета или размера шрифта до нажатия **Save**. Храните черновик в самой форме. Передавайте только те поля, для которых выполняется предпросмотр, а при предпросмотре светлой или тёмной темы передавайте `mode` отдельно. **Cancel** очищает черновик и восстанавливает сохранённое оформление. Перезагрузка страницы также сбрасывает черновик.

Чтобы сохранить настройку на сервере, дождитесь, пока сервер примет черновик, затем примените подтверждённые значения через `useSettingsStore.getState().updateSettings(values)`. Если сохранение завершится ошибкой, оставьте черновик доступным для повторной попытки. [Реализация провайдера](https://github.com/omnitron-dev/omni/blob/v0.4.46/packages/prism/src/core/provider-root.tsx)

### Провайдер с фиксированным LTR без RTL-бандла (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Приложения с направлением письма слева направо (LTR), которым не требуется переключение на RTL во время выполнения, могут импортировать `PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`, `createPrismSsrThemeScope`, `PrismContext` и `usePrismContext` из `@omnitron-dev/prism/core/ltr` вместо `@omnitron-dev/prism/core`. Точка входа LTR использует те же кэш Emotion, палитры, базовые стили и локализацию без импорта `stylis-plugin-rtl`:

- `features.rtl` принудительно устанавливается в `false`, а `theme.direction` остаётся равным `'ltr'`.
- `defaultSettings.direction` игнорируется, а `setDirection()` становится пустой операцией (no-op), оставляя любые ранее сохранённые в хранилище RTL-настройки нетронутыми вместо их перезаписи.
- Импортируйте `@omnitron-dev/prism/core/ltr` согласованно во всех серверных и клиентских точках входа; импорт полной точки входа `@omnitron-dev/prism/core` в любом месте того же бандла снова подтянет `stylis-plugin-rtl`.

### Предотвращение мелькания неверной темы (SSR) {#flash-of-wrong-theme-prevention-ssr}

Используйте одинаковую конфигурацию `PrismProvider` (`modeStorageKey` и `defaultMode`) в серверном макете и клиентском дереве и отрисовывайте `PrismThemeScript` перед видимым содержимым. Он использует `InitColorSchemeScript` из MUI и фактический селектор провайдера; не добавляйте отдельный скрипт инициализации сайта, слушатель хранилища или CSS-палитру.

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

Обе палитры присутствуют в статическом HTML. Небольшой инициализирующий скрипт выбирает сохранённое предпочтение ещё до загрузки React. Явно заданное значение по умолчанию `system` также генерирует резервное правило на основе CSS media query для читателей без JavaScript или доступа к хранилищу. Явные предпочтения light/dark и принудительные режимы имеют приоритет. Скрипт принимает CSP `nonce`; при рендеринге вне провайдера передайте соответствующий `attribute`.

В собирающем рендерере, таком как Lumen, Prism также предоставляет правило фона (canvas) с низким приоритетом для стандартного селектора класса или data-атрибута. При использовании буквального цвета фона из палитры браузер может отрисовать сохранённый режим до загрузки внешнего CSS. Фон, заданный через CSS-переменную, всё равно требует её определения. Разрешите один и тот же nonce в политиках для скриптов и стилей. Собственные стили сайта имеют приоритет.

Чтобы проверить первую отрисовку, выберите Dark в системе со светлой темой, задержите загрузку внешнего CSS и перезагрузите страницу. Проверьте фон документа до запуска первого клиентского модуля. Повторите проверку с обратными настройками и при выбранном режиме System.

Для настройки палитры приложения передайте `themeOverrides={({ mode }) => ({ palette: ... })}`. Фабрика вызывает этот колбэк для **обоих** конкретных режимов и никогда для `system`. Держите общую типографику и определения компонентов независимыми от режима в этом колбэке. Стили компонентов используют `theme.vars` и `theme.applyStyles()`, благодаря чему их начальная серверная и клиентская разметка остаётся стабильной.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Пресеты {#presets}

Предварительно настроенные палитры для распространённых визуальных стилей. Выберите нужную по имени через параметр `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Доступные пресеты (`PRESET_NAMES`): `default-light`, `default-dark`, `luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`, `minimal`. Каждый пресет содержит парную светлую и тёмную палитры. Его визуальный стиль не заменяет выбранный режим. Выберите пресет, а затем при необходимости задайте поверх `primaryColor`, `borderRadius` и `density`.

## Плотность {#density}

Три уровня плотности настраивают отступы, типографику и размеры элементов управления:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Таблицы, списки, формы и диалоговые окна адаптируются автоматически. Это полезно для административных интерфейсов с высокой плотностью информации.

## Миксины {#mixins}

Переиспользуемые вспомогательные функции стилей (большинство из них возвращают `CSSObject`, который можно развернуть в `sx`):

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
| `borderGradient({ color, borderWidth, borderRadius })` | Градиентная рамка |
| `maxLine({ lines, lineHeight })` | Многострочное усечение с многоточием |
| `scrollbarStyles(theme, { autoHide: true })` | Нативная полоса прокрутки в стиле темы; появляется при наведении/фокусе на точных указателях |
| `hideScrollX` / `hideScrollY` | Контейнеры со скрытой полосой прокрутки (объекты) |

(Отдельные вспомогательные функции для полос прокрутки и усечения текста также экспортируются по именам: `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Для компактных элементов управления с иконкой, где круглый контур клавиатурного фокуса должен обрамлять внутреннюю иконку, а не всю широкую область нажатия, разверните `iconFocusRingProps(options?: IconFocusRingOptions)` из `@omnitron-dev/prism/theme` (или из корня пакета) на фокусируемую кнопку или ссылку и пометьте квадратную обёртку иконки атрибутом `data-prism-focus-icon` (или пользовательским `iconSelector`):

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

`iconFocusRingProps` возвращает `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`. Она переносит круглый контур `:focus-visible` / `.Mui-focusVisible` на подходящую вложенную иконку с помощью `&:has(...)`, адаптируется к `Highlight` при `forced-colors: active`, подавляет кольцо фокуса при клике указателем по уже сфокусированному с клавиатуры элементу и корректно откатывается к стандартному поведению при отсутствии поддержки `:has()` или селектора иконки.

## Переопределения темы компонентов {#components-theme-overrides}

Передайте сырые переопределения компонентов MUI через параметр `overrides`:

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

Полезно для соблюдения единых соглашений по всему проекту (например, «все кнопки имеют вариант contained, без верхнего регистра»).

## Экспорт CSS-переменных {#css-variables-export}

Для компонентов и CSS вокруг провайдера Prism используйте переменные, генерируемые
MUI, например `var(--prism-palette-primary-main)`. Они автоматически следуют за
активной цветовой схемой и настроенным префиксом без дополнительного генератора тем.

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

Результатом является объект, а не строка таблицы стилей. В браузере этот API также
устанавливает проекцию в документ. Он не предоставляет парные SSR-схемы и не
заменяет `PrismThemeScript`; не запускайте его как второй владелец режима рядом
с провайдером.

## Антипаттерны {#anti-patterns}

- **Жёстко заданные hex-цвета в компонентах.** Используйте
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`, чтобы работали тёмный
  режим и переключение тем.
- **`px` повсюду.** Используйте единицы отступов; для типографики —
  относительные `rem`.
- **Несколько `<ThemeProvider>` в дереве.** Путаница в наследовании и
  дублирующиеся правила `CssBaseline`.
- **`styled()` на уровне компонента для разовых цветов.** Для разовых случаев
  предпочитайте `sx`, а `styled()` — для повторяющихся паттернов.
- **Конкурирующие владельцы режима.** Выберите хранилище настроек, управляемого
  родителя или нативное сохранение на сайте; не добавляйте отдельные обработчики
  хранилища или медиа-запросов для каждого сайта.
- **Селекторы соседних элементов `:not(:first-of-type)` / `:nth-of-type` в
  `styleOverrides`.** В MUI v9 отказались от устаревшего паттерна of-type в
  пользу явных позиционных классов (`firstButton` / `middleButton` /
  `lastButton` у `ToggleButtonGroup` и аналогичных меток у других
  сгруппированных компонентов). Форма of-type незаметно даёт сбой, как только
  потребители добавляют элементы-обёртки или фрагменты; позиционирование дочерних
  элементов (`:first-child` / `:last-child` / `:nth-child`) служит универсальной
  заменой, если позиционного класса нет.
- **Обёртки `forwardRef` в коде компонентов.** React 19 автоматически
  пробрасывает `ref` через пропсы — объявите `ref?: Ref<HTMLElement>` в
  интерфейсе пропсов и используйте его напрямую. Без `forwardRef` и без
  последующего задания `displayName`.

## Общая айдентика Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Как Omnitron Console, так и этот сайт документации используют общие токены палитры,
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
| `omnitronTokens` / `omnitronCssVariables(mode)` | Необработанные токены цвета, шрифтов и скруглений, а также карта CSS-переменных (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Доступный SVG-знак с поддержкой состояний `state: 'idle' \| 'loading' \| 'success' \| 'error'` (приостанавливающий анимации вне экрана или при `prefers-reduced-motion`) и парная фирменная связка со знаком и названием |
| `OmnitronSplash` | Полноэкранная заставка загрузки на базе `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Исходная геометрия SVG-контуров и статическая SVG-разметка для фавиконок или SSR-оболочек |

## Отобранные UI-примитивы — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` — это облегчённая точка входа Prism для MUI v9 (118
экспортов), предназначенная для потребителей, которым нужны тематизированные
примитивы без подключения тяжёлых бандлов компонентов: она экспортирует
`PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`,
`selectPrismIcons`, `multilineChipSx` (опциональный вспомогательный стиль
переноса длинных меток чипов без пробелов с сохранением несжатых иконок, аватара
и кнопки удаления, а также `minHeight` с учётом плотности; сохраняйте у родителя
`minWidth: 0`), `Scrollbar`, базовые поверхности и элементы ввода MUI (`Box`,
`Stack`, `Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`,
`Tooltip`, …) и локализованные поля выбора даты и времени (`PrismDatePicker`,
`PrismTimePicker`, `PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

## Семейства иконок приложения {#application-icon-families}

`PrismIconProvider` из `@omnitron-dev/prism/icons` предоставляет набор
семантических иконок для макетов, редакторов, графов и слотов MUI, включая
порталы (`@omnitron-dev/prism/icons` также экспортирует `createPrismIcon`,
`DuotoneIcon`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon` [слот
`themePicker` для кнопок открытия меню внешнего вида, отдельный от параметров
режима], `CameraIcon` [слот `camera`] и более 45 именованных семантических
иконок, таких как `AddIcon`, `SearchIcon` и `PanelCollapseIcon`). Его проп
`icons` принимает частичный `PrismIconSet` и лениво разрешает переопределения
для каждого отображаемого слота (проверяя обёртки React-компонентов,
`forwardRef`, `memo` и `lazy` без вызова загрузчиков во время SSR);
отсутствующие слоты сохраняют родительскую или встроенную иконку. Используйте
`selectPrismIcons(profile, names)` для выбора проверенного подмножества слотов
иконок при выборочной постраничной сборке (выбрасывает `TypeError` для
неизвестных слотов или некорректных компонентов),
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

Приложение само предоставляет и лицензирует свою графику. Провайдер не
загружает иконки по сети и не заменяет отрендеренный DOM. Слоты MUI на уровне
компонентов и явно переданные пропсы иконок имеют приоритет; вложенные
провайдеры наследуют внешний набор.

## Смотрите также {#see-also}

- [Каталог компонентов](./components.md) — компоненты, стилизуемые с помощью этих токенов
- [Макеты](./layouts.md) — `<DashboardLayout>` считывает плотность
- [Каталог хуков](./hooks-catalog.md) — `useSettingsStore`, хуки, учитывающие тему
- [Документация по темизации MUI v9](https://mui.com/material-ui/customization/theming/) — базовая основа
