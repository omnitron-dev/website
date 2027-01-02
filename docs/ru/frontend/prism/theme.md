---
sidebar_position: 7
id: "ru/frontend/prism/theme"
slug: "/ru/docs/frontend/prism/theme"
title: "Тема"
description: "Палитра, типографика, тени, тёмный режим, пресеты."
locale: "ru"
canonicalId: "frontend/prism/theme"
canonicalSha256: "108ee2d5bb579cc7"
---

# Тема {#theme}

Тема Prism представляет собой тему MUI v9 с расширениями (пользовательские тени,
токены плотности, брендовые пресеты, переопределение основного цвета во время
выполнения). Фабрика `createPrismTheme` строит полноценную тему MUI на основе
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
> `<PrismProvider>` строит тему за вас на основе хранилища настроек. Обращайтесь
> к фабрике, когда тема нужна вне React (SSR, Storybook, тесты). Чтобы избежать
> включения в бандл всех каталогов `@mui/material/locale`, передайте конкретный
> объект `Localization` из MUI через `<PrismProvider muiLocale={enUS}>`
> (поддерживается как в `@omnitron-dev/prism/core`, так и в `/core/ltr`, по
> умолчанию `enUS`) или вызовите `createPrismThemeWithLocale(locale, options)`
> из `@omnitron-dev/prism/theme` (строковый вариант `createPrismTheme({ locale })`
> сохраняет полный реестр локалей).

## Палитра {#palette}

`createPrismTheme` не принимает сырой объект `palette` от MUI. Вместо этого вы
выбираете `preset` и (при необходимости) `primaryColor`, а Prism формирует
полную палитру — включая светлую и тёмную цветовые схемы, а также варианты
каналов — самостоятельно. Полученный `theme.palette` является стандартной палитрой MUI:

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
светлый и тёмный оттенки и контрастный цвет текста. Для более тонкой настройки
передайте сырые параметры MUI через опцию `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Семантические токены цвета {#semantic-colour-tokens}

Избегайте hex-кодов в коде приложения — используйте токены темы:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Это обеспечивает автоматическую работу тёмного режима и позволяет менять
оформление без правок в коде компонентов.

### Читаемые поверхности статусов {#readable-status-surfaces}

Стандартные и мягкие уведомления (`alert`), мягкие чипы (`chip`) и мягкие
метки (`label`) используют единую политику контрастности. Prism сравнивает
семантические цветовые тоны с их полупрозрачной заливкой, наложенной поверх
`background.paper`, выбирая тон с контрастностью не менее 4.5:1, если такой
доступен. При этом сохраняется токен цвета и генерируются правила для обеих схем,
поэтому пользовательские префиксы CSS-переменных и переключение между светлой и
тёмной темами на лету продолжают работать. Это также распространяется на `Alert`
и `Chip` из MUI, используемые напрямую внутри `PrismProvider` или
`createPrismTheme`.

Пользовательские палитры могут использовать либо обычные тональные роли MUI,
либо инвертированную тёмную шкалу Prism. Если ни один из предоставленных тонов
не является читаемым или цвет может быть вычислен только браузером, Prism
использует `text.primary`. Инвертированные метки используют белую поверхность
темы и серый цвет текста в качестве запасного варианта. Цвета, вычисляемые
браузером, пользовательские фоны родительских элементов и переопределения `sx` на
уровне приложения всё равно требуют проверки контрастности в итоговом
интерфейсе; расчёт предполагает непрозрачный `background.paper` под
полупрозрачной заливкой.

Свойство `color` у уведомления переопределяет его внешний вид; `severity` по-прежнему
определяет его смысл и иконку. Например, `<Alert severity="warning" color="error">`
использует палитру ошибки с иконкой предупреждения. Используйте текст наряду с
цветом для пояснения состояния.

## Типографика {#typography}

Prism определяет три семейства шрифтов (`typography.fontFamily` в
`@omnitron-dev/prism/theme`). `createPrismTheme` оставляет значение
`typography.fontSize` (`14`) по умолчанию из MUI без изменений; масштабирование
корневого `rem` во время выполнения (`12–20` px, по умолчанию `16`)
управляется через `useSettingsStore` и применяется к `<html>` с помощью
`PrismProvider`:

- **`primary`** (основной текст и интерфейс): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (заголовки `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (код и табличные данные): `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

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

Применяйте через `<Typography>` или `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Отступы {#spacing}

`spacing: 8` означает `theme.spacing(N) === 8 × N` пикселей. Сокращённая запись
в `sx` интерпретирует числа в единицах отступа:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Соглашение: используйте единицы отступа (`p: 2`), а не значения в пикселях
(`p: '16px'`) — это сохраняет единый и настраиваемый ритм интерфейса.

## Форма и тени {#shape--shadows}

Задайте базовый радиус скругления через опцию `borderRadius` (число в px) —
`createPrismTheme({ borderRadius: 8 })`. В итоговой теме MUI это значение доступно
как `theme.shape.borderRadius`. Тени используют стандартный 25-ступенчатый
кортеж `shadows` из MUI, создаваемый с помощью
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
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName` и
`syntaxHighlightStyles`.

## Тёмный режим {#dark-mode}

Prism компилирует обе цветовые схемы MUI. Компонент использует CSS-переменные
для цветов и `theme.applyStyles('dark', styles)` для правил конкретной схемы;
он не должен выбирать отображаемые стили с помощью `theme.palette.mode`.

`PrismProvider` поддерживает три явные модели владения режимом:

| Владелец | Конфигурация провайдера | Обновление предпочтения |
| --- | --- | --- |
| Настройки приложения | Без пропсов режима | `usePrismContext().setMode()` или хранилище настроек |
| Родительский компонент | `mode` и `onModeChange` | Родитель обновляет управляемый проп |
| Предпочтение сайта | `modeStorageKey` и необязательный `defaultMode` | `usePrismContext().setMode()`; нативный MUI сохраняет и синхронизирует его |

Не совмещайте `mode` с `modeStorageKey`. Управляемый выбор никогда не записывает
данные в глобальное хранилище настроек Prism. Предпочтение может принимать значения
`light`, `dark` или `system`; `theme.palette.mode` — это вычисленная палитра.
`toggleMode()` выбирает противоположную вычисленную палитру, тогда как
`setMode('system')` восстанавливает отслеживание настроек операционной системы.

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

`PrismProvider` принимает проп `appearance` для форм, в которых пользователь
хочет увидеть изменение цвета, контрастности, пресета или размера шрифта до
нажатия **Save**. Храните черновик в состоянии формы. Передавайте только
просматриваемые поля, а при предпросмотре светлой или тёмной темы передавайте
`mode` отдельно. Нажатие **Cancel** очищает черновик и восстанавливает
сохранённое оформление. Перезагрузка страницы также сбрасывает черновик.

Чтобы сохранить предпочтение на сервере, дождитесь подтверждения черновика от
сервера, а затем примените подтверждённые значения через
`useSettingsStore.getState().updateSettings(values)`. Если сохранение не удалось,
оставьте черновик доступным для повторной попытки. [Реализация провайдера](https://github.com/omnitron-dev/omni/blob/v0.4.49/packages/prism/src/core/provider-root.tsx)

### Провайдер с фиксированным LTR без RTL-бандла (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Приложения с направлением текста слева направо, которым не требуется
переключение RTL во время выполнения, могут импортировать `PrismProvider`,
`PrismThemeScript`, `PrismThemeScriptContext`, `createPrismSsrThemeScope`,
`PrismContext` и `usePrismContext` из `@omnitron-dev/prism/core/ltr` вместо
`@omnitron-dev/prism/core`. Точка входа LTR использует тот же кэш Emotion,
палитры, базовые стили и локализацию, но без импорта `stylis-plugin-rtl`:

- `features.rtl` принудительно устанавливается в `false`, а `theme.direction` остаётся `'ltr'`.
- `defaultSettings.direction` игнорируется, а `setDirection()` становится пустой
  операцией (no-op), оставляя любое ранее сохранённое предпочтение RTL в
  хранилище нетронутым, а не перезаписывая его.
- Импортируйте `@omnitron-dev/prism/core/ltr` согласованно как в серверных, так
  и в клиентских точках входа; импорт полного `@omnitron-dev/prism/core` в любом
  месте того же бандла вернёт `stylis-plugin-rtl` обратно.

### Предотвращение мелькания неверной темы (SSR) {#flash-of-wrong-theme-prevention-ssr}

Используйте одинаковую конфигурацию `PrismProvider` (`modeStorageKey` и
`defaultMode`) в серверном макете и клиентском дереве и рендерите
`PrismThemeScript` до видимого содержимого. Он использует
`InitColorSchemeScript` из MUI и фактический селектор провайдера; не добавляйте
отдельный скрипт инициализации сайта, слушатель хранилища или CSS-палитру.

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
сохранённое предпочтение до загрузки React. Явно заданное значение по умолчанию
`system` также добавляет резервное CSS-правило `@media` для читателей без
JavaScript или доступа к хранилищу. Явные предпочтения `light`/`dark` и
принудительные режимы имеют приоритет. Скрипт принимает CSP `nonce`; при
рендеринге вне провайдера передайте соответствующий `attribute`.

В собирающем рендерере, таком как Lumen, Prism также предоставляет правило
холста низкого приоритета для стандартного селектора класса или data-атрибута.
При использовании литерального фона палитры браузер может отрисовать
сохранённый режим до загрузки внешнего CSS. Фон, выраженный через
CSS-переменную, всё равно требует её определения. Разрешите один и тот же
`nonce` как в политике скриптов, так и в политике стилей. Собственные стили
сайта имеют приоритет.

Чтобы проверить первую отрисовку, выберите Dark в системе, использующей Light,
задержите загрузку внешнего CSS и перезагрузите страницу. Проверьте фон
документа до запуска первого клиентского модуля. Повторите проверку с обратными
предпочтениями и при выбранном System.

Для палитры приложения передавайте
`themeOverrides={({ mode }) => ({ palette: ... })}`. Фабрика вызывает этот
колбэк для **обоих** конкретных режимов, но никогда для `system`. Держите общую
типографику и определения компонентов независимыми от `mode` в этом колбэке.
Стили компонентов используют `theme.vars` и `theme.applyStyles()`, чтобы их
начальная серверная и клиентская разметка оставалась стабильной.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Пресеты {#presets}

Заранее настроенные палитры для распространённых визуальных стилей. Выбирайте
нужный по имени через опцию `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Доступные пресеты (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Каждый пресет предоставляет парную светлую и тёмную палитры. Его
визуальная индивидуальность не заменяет выбранный режим. Выберите пресет, а
затем наложите поверх него `primaryColor`, `borderRadius` и `density`.

## Плотность {#density}

Три уровня плотности настраивают отступы, типографику и размеры элементов управления:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Таблицы, списки, формы и диалоги подстраиваются автоматически. Полезно для
насыщенных информацией административных интерфейсов.

## Миксины {#mixins}

Переиспользуемые вспомогательные средства стилизации (большинство — функции,
возвращающие `CSSObject`, который можно развернуть в `sx`):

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
| `bgGradient({ direction, colors, ... })` | Линейный градиентный фон |
| `bgBlur({ blur, color })` | Размытие фона (`backdrop-filter`) |
| `borderGradient({ color, borderWidth, borderRadius })` | Градиентная рамка |
| `maxLine({ lines, lineHeight })` | Многострочное усечение текста с многоточием |
| `scrollbarStyles(theme, { autoHide: true })` | Нативная полоса прокрутки в стиле темы; появление при наведении/фокусе на точных указателях |
| `hideScrollX` / `hideScrollY` | Контейнеры со скрытой полосой прокрутки (объекты) |

(Отдельные вспомогательные средства для полос прокрутки и усечения текста также
экспортируются поимённо: `customScrollbarMixin`, `hideScrollbarMixin`,
`textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Для компактных элементов управления с иконками, где круглое кольцо фокуса
клавиатуры должно обрамлять внутреннюю иконку, а не широкую область нажатия,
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
Он переносит круглое кольцо `:focus-visible` / `.Mui-focusVisible` на
подходящую дочернюю иконку через `&:has(...)`, адаптируется к `Highlight` при
`forced-colors: active`, подавляет кольцо при клике указателем по уже
сфокусированному с клавиатуры элементу управления и корректно деградирует при
отсутствии `:has()` или селектора иконки.

## Переопределение темы компонентов {#components-theme-overrides}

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
кнопки — `contained`, без заглавных букв»).

## Экспорт CSS-переменных {#css-variables-export}

Для компонентов и CSS-правил внутри провайдера Prism используйте переменные, генерируемые MUI, например `var(--prism-palette-primary-main)`. Они автоматически следуют активной цветовой схеме и настроенному префиксу без отдельного генератора тем.

`generateCssVariables(theme, config)` проецирует одну разрешённую палитру в отдельный словарь переменных для потребителей вне MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Результат представляет собой объект, а не строку таблицы стилей. В браузере этот API также устанавливает проекцию в документ. Он не предоставляет парные SSR-схемы и не заменяет `PrismThemeScript`; не запускайте его как второго владельца режима рядом с провайдером.

## Антипаттерны {#anti-patterns}

- **Жёстко заданные hex-цвета в компонентах.** Используйте `theme.palette.X` / `sx={{ color: 'primary.main' }}`, чтобы работали тёмный режим и переключение тем.
- **Использование `px` повсюду.** Используйте единицы отступов, а для типографики — относительные `rem`.
- **Несколько `<ThemeProvider>` в дереве компонентов.** Это запутывает наследование и дублирует правила `CssBaseline`.
- **Вызовы `styled()` для отдельных компонентов ради разовых цветов.** Для единичных случаев используйте `sx`, а `styled()` — для повторяющихся паттернов.
- **Конкурирующие владельцы режима.** Выберите хранилище настроек, контролируемый родительский компонент или встроенное сохранение состояния сайта; не добавляйте отдельные обработчики хранилища или медиазапросов на уровне сайта.
- **Селекторы соседних элементов `:not(:first-of-type)` / `:nth-of-type` в `styleOverrides`.** В MUI v9 устаревший шаблон of-type заменён явными классами позиции (`firstButton` / `middleButton` / `lastButton` в `ToggleButtonGroup` и аналогичными метками в других сгруппированных компонентах). Вариант of-type незаметно перестаёт срабатывать, как только потребители добавляют элементы-обёртки или фрагменты; универсальной заменой при отсутствии позиционного класса служат псевдоклассы позиции дочернего элемента (`:first-child` / `:last-child` / `:nth-child`).
- **Обёртки `forwardRef` в коде компонентов.** React 19 передаёт `ref` через пропсы автоматически — объявите `ref?: Ref<HTMLElement>` в интерфейсе пропсов и используйте его напрямую. Никаких `forwardRef` и последующих назначений `displayName`.

## Общая айдентика Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

И Omnitron Console, и этот сайт документации разделяют общие токены палитры, переопределения темы MUI и векторный логотип бренда через `@omnitron-dev/prism/identity`:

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
| `OmnitronMark` / `OmnitronBrand` | Доступный SVG-знак с поддержкой `state: 'idle' \| 'loading' \| 'success' \| 'error'` (приостанавливающий анимации вне области просмотра или при `prefers-reduced-motion`) и парный логотип с названием бренда |
| `OmnitronSplash` | Полноэкранная заставка загрузки на базе `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Исходная геометрия SVG-контуров и статическая SVG-разметка для фавиконок или SSR-оболочек |

## Отобранные UI-примитивы — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` — это облегчённая точка входа Prism для MUI v9 (118 экспортов) для потребителей, которым нужны тематизированные примитивы без подключения тяжёлых бандлов компонентов: она экспортирует `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx` (подключаемый хелпер переноса длинных меток chip без пробелов с сохранением исходного размера иконок, аватаров и кнопок удаления, а также `minHeight` с учётом плотности; задайте родителю `minWidth: 0`), `Scrollbar`, базовые поверхности и поля ввода MUI (`Box`, `Stack`, `Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, `Select`, `TextField`, …) и локализованные поля ввода даты и времени (`PrismDatePicker`, `PrismTimePicker`, `PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

`Select` и `TextField` (с `select`), экспортируемые из `@omnitron-dev/prism/ui`, оборачивают примитивы MUI так, чтобы повторное открытие выпадающего меню сразу после закрытия сбрасывало перемещаемый фокус на выбранный пункт без перемонтирования поля. Обе обёртки сохраняют `native`, пользовательские `slots.select`, `MenuProps.slots.list` и переопределения уровня темы `MuiTextField.defaultProps.slots.select` / `MuiMenu.defaultProps.slots.list`.

Переопределения темы для `Button`, `Chip` и `TextField` масштабируются с помощью `pxToRem` / единиц `rem` — включая размеры шрифтов и иконок кнопок, формы `circle`/`square`, высоту chip (`minHeight: 'calc(1lh + 2px)'` на корневом элементе и масштабируемые метки MUI без переопределений сжатия с фиксированными пикселями `.MuiChip-labelSmall`/`Medium`), строчные боксы полей ввода, внутренние отступы, поля меток и трансформации выреза для сжатых меток с контуром, — благодаря чему подписи и значения остаются читаемыми и не обрезаются при 200% размере текста в браузере как при компактной, так и при стандартной плотности.

## Семейства иконок приложения {#application-icon-families}

`PrismIconProvider` из `@omnitron-dev/prism/icons` предоставляет семантический набор иконок для макетов, редакторов, графов и слотов MUI, включая порталы (`@omnitron-dev/prism/icons` также экспортирует `createPrismIcon`, `DuotoneIcon`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon` [слот `themePicker` для кнопок вызова меню оформления, отличный от параметров режима], `CameraIcon` [слот `camera`] и более 45 именованных семантических иконок, таких как `AddIcon`, `SearchIcon` и `PanelCollapseIcon`). Его проп `icons` принимает частичный объект `PrismIconSet` и лениво разрешает переопределения для каждого отображаемого слота (проверяя обёртки компонентов React, `forwardRef`, `memo` и `lazy` без вызова загрузчиков во время SSR); отсутствующие слоты сохраняют иконку родительского провайдера или встроенную иконку. Используйте `selectPrismIcons(profile, names)` для выбора проверенного подмножества слотов иконок при выборочной постраничной сборке (выбрасывает `TypeError` при неизвестных слотах или недопустимых компонентах), `Record<PrismIconName, PrismIconComponent>` для проверки покрытия каждого слота на этапе компиляции и `prismIconNames` для их перечисления. Передаваемые компоненты принимают `SvgIconProps`, пробрасывают ссылку на SVG и сохраняют семантику доступности MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Приложение само предоставляет и лицензирует графику. Провайдер не загружает иконки по сети и не подменяет отрендеренный DOM. Слоты MUI на уровне компонента и явно переданные пропсы иконок имеют приоритет; вложенные провайдеры наследуют внешний набор.

## См. также {#see-also}

- [Каталог компонентов](./components.md) — компоненты, тематизируемые с помощью этих токенов
- [Макеты](./layouts.md) — `<DashboardLayout>` считывает плотность
- [Каталог хуков](./hooks-catalog.md) — `useSettingsStore`, хуки, учитывающие тему
- [Документация по тематизации MUI v9](https://mui.com/material-ui/customization/theming/) — базовая основа
