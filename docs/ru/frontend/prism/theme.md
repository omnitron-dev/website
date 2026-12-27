---
sidebar_position: 7
id: "ru/frontend/prism/theme"
slug: "/ru/docs/frontend/prism/theme"
title: "Тема"
description: "Палитра, типографика, тени, тёмный режим, пресеты."
locale: "ru"
canonicalId: "frontend/prism/theme"
canonicalSha256: "0b0d9e12ae050b04"
---

# Тема {#theme}

Тема Prism представляет собой тему MUI v9 с расширениями (пользовательские тени, токены плотности, фирменные пресеты, переопределение основного цвета во время выполнения). Фабрика `createPrismTheme` собирает полноценную тему MUI из небольшого набора высокоуровневых параметров.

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

> Большинство приложений никогда не вызывают `createPrismTheme` напрямую — `<PrismProvider>`
> собирает тему из хранилища настроек автоматически. Используйте фабрику,
> когда тема нужна за пределами React (SSR, Storybook, тесты).

## Палитра {#palette}

`createPrismTheme` не принимает сырой объект MUI `palette`. Вместо этого вы
выбираете `preset` и (при необходимости) `primaryColor`, а Prism формирует
полную палитру — включая светлую/тёмную цветовые схемы и канальные варианты —
за вас. Итоговый объект `theme.palette` является стандартной палитрой MUI:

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

Чтобы задать фирменный цвет, передайте `primaryColor: '#7c4dff'` — Prism вычислит
светлые/тёмные оттенки и контрастный текст. Для более глубокой настройки передайте
сырые параметры MUI через опцию `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Семантические токены цвета {#semantic-colour-tokens}

Избегайте шестнадцатеричных кодов цветов в коде приложения — используйте токены темы:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Благодаря этому тёмный режим работает автоматически, а оформление можно менять,
не затрагивая код компонентов.

### Читаемые поверхности статусов {#readable-status-surfaces}

Стандартные и мягкие (soft) уведомления, мягкие чипы (soft chips) и мягкие метки (soft labels) подчиняются единой политике
контрастности. Prism сравнивает семантические цветовые тона с их полупрозрачной
заливкой, наложенной на `background.paper`, и выбирает тон с контрастностью не менее
4.5:1, если он доступен. При этом сохраняется токен цвета и генерируются правила
для обеих схем, поэтому пользовательские префиксы CSS-переменных и переключение светлой/тёмной
темы на лету продолжают работать. Это также распространяется на MUI `Alert` и `Chip`, используемые напрямую внутри
`PrismProvider` или `createPrismTheme`.

Пользовательские палитры могут использовать либо обычные тональные роли MUI, либо инвертированную
тёмную шкалу Prism. Если ни один из переданных тонов не обеспечивает достаточной читаемости или цвет может
быть разрешён только браузером, Prism использует `text.primary`. Инвертированные метки
используют белую поверхность темы и серый цвет текста в качестве запасного варианта. Цвета, разрешаемые
браузером, пользовательские фоны родительских элементов и переопределения `sx` на уровне приложения по-прежнему
требуют проверки контрастности в итоговом интерфейсе; расчёт предполагает наличие непрозрачного
`background.paper` под полупрозрачной заливкой.

Свойство `color` у уведомления переопределяет его внешний вид; при этом `severity` по-прежнему определяет
смысл и иконку. Например, `<Alert severity="warning" color="error">`
использует палитру ошибки вместе с иконкой предупреждения. Для объяснения состояния используйте не только цвет, но и текст.

## Типографика {#typography}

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

Применяйте через `<Typography>` или `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Отступы {#spacing}

`spacing: 8` означает `theme.spacing(N) === 8 × N` пикселей. Сокращённая запись
`sx` интерпретирует числа в единицах отступов:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Соглашение: используйте единицы отступов (`p: 2`), а не значения в пикселях
(`p: '16px'`) — это сохраняет единый и настраиваемый ритм интерфейса.

## Форма и тени {#shape--shadows}

Задайте базовый радиус скругления через параметр `borderRadius` (число в пикселях) —
`createPrismTheme({ borderRadius: 8 })`. В итоговой теме MUI он доступен как `theme.shape.borderRadius`.
Тени генерируются автоматически:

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

Используйте `<Paper elevation={N}>` для `shadows` и `boxShadow: 'customShadows.z4'`
через `sx` для пользовательских вариантов.

## Тёмный режим {#dark-mode}

Prism компилирует обе цветовые схемы MUI. Компонент использует CSS-переменные для
цветов и `theme.applyStyles('dark', styles)` для правил конкретной схемы;
он не должен выбирать стили отрисовки по `theme.palette.mode`.

`PrismProvider` поддерживает три явные модели владения режимом:

| Владелец | Конфигурация провайдера | Обновление настройки |
| --- | --- | --- |
| Настройки приложения | Без пропсов режима | `usePrismContext().setMode()` или хранилище настроек |
| Родительский компонент | `mode` и `onModeChange` | Родитель обновляет управляемый проп |
| Настройка сайта | `modeStorageKey` и опционально `defaultMode` | `usePrismContext().setMode()`; нативный MUI сохраняет и синхронизирует её |

Не сочетайте `mode` с `modeStorageKey`. Управляемый выбор никогда не записывает
данные в глобальное хранилище настроек Prism. Предпочтение принимает значения `light`, `dark` или `system`;
`theme.palette.mode` — это разрешённая палитра. `toggleMode()` выбирает противоположную
разрешённую палитру, тогда как `setMode('system')` восстанавливает отслеживание настроек операционной системы.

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

В Prism 0.4.13 добавлен проп `appearance` в `PrismProvider`. Используйте его для
форм, в которых пользователь хочет увидеть изменение цвета, контрастности, пресета или размера шрифта
до нажатия **Сохранить** (**Save**). Храните черновик в состоянии формы. Передавайте только поля,
для которых выполняется предпросмотр, а `mode` передавайте отдельно при предпросмотре светлой или тёмной темы.
Кнопка **Отмена** (**Cancel**) очищает черновик и восстанавливает сохранённое оформление. Перезагрузка
страницы также сбрасывает черновик.

Чтобы сохранить удалённую настройку, дождитесь подтверждения черновика от сервера, затем
примените подтверждённые значения с помощью `useSettingsStore.getState().updateSettings(values)`.
Если сохранение завершилось ошибкой, сохраните черновик доступным для повторной попытки. Управляемый `mode` и
`appearance` оба доступны в опубликованном пакете Prism 0.4.13. [Реализация провайдера](https://github.com/omnitron-dev/omni/blob/4b113978b5f41a7a4702823cfa313930923439ee/packages/prism/src/core/provider.tsx)

### Предотвращение мелькания неверной темы (SSR) {#flash-of-wrong-theme-prevention-ssr}

Опубликованный пакет Prism 0.4.12 включает как `PrismThemeScript`, так и
`modeStorageKey`.

Используйте одинаковую конфигурацию провайдера в серверном макете и клиентском дереве.
Рендерите `PrismThemeScript` до видимого содержимого. Он использует
`InitColorSchemeScript` из MUI и фактический селектор провайдера; не добавляйте отдельный
скрипт инициализации сайта, слушатель хранилища или CSS-палитру.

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
сохранённое предпочтение до загрузки React. Явное значение по умолчанию `system` также добавляет
CSS-резерв на основе медиазапроса для читателей без JavaScript или доступа к хранилищу. Явные
предпочтения светлой/тёмной темы и принудительные режимы имеют приоритет. Скрипт принимает
CSP `nonce`; при рендеринге вне провайдера передавайте соответствующий `attribute`.

В собирающем рендерере, таком как Lumen, Prism также предоставляет правило полотна (canvas) с низким приоритетом
для стандартного селектора класса или data-атрибута. При использовании литерального цвета фона в палитре
браузер может отрисовать сохранённый режим до загрузки внешнего CSS. Фон, заданный как CSS-переменная,
по-прежнему требует своего определения. Разрешите один и тот же `nonce` как в политике скриптов, так и в политике стилей.
Собственные стили сайта имеют приоритет.

Чтобы проверить первую отрисовку, выберите Dark в системе со светлой темой (Light), задержите загрузку внешнего CSS
и перезагрузите страницу. Проверьте фон документа до выполнения первого клиентского модуля.
Повторите проверку с обратными настройками и при выбранном режиме System.

Для палитры приложения передайте `themeOverrides={({ mode }) => ({ palette: ... })}`.
Фабрика вызывает этот колбэк для **обоих** конкретных режимов и никогда для `system`.
Сохраняйте общие определения типографики и компонентов независимыми от режима в этом колбэке.
Стили компонентов используют `theme.vars` и `theme.applyStyles()`, благодаря чему их начальная
серверная и клиентская разметка остаётся стабильной.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Пресеты {#presets}

Предварительно настроенные палитры для распространённых визуальных стилей. Выберите один по имени через
параметр `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Доступные пресеты (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Каждый пресет предоставляет парные светлую и тёмную палитры. Его визуальная
индивидуальность не подменяет выбранный режим. Выберите пресет, а затем наложите поверх
`primaryColor`, `borderRadius` и `density`.

## Плотность {#density}

Три уровня плотности настраивают отступы + типографику + размеры элементов управления:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Таблицы, списки, формы и диалоговые окна реагируют автоматически. Удобно для
насыщенных информацией административных интерфейсов.

## Миксины {#mixins}

Переиспользуемые вспомогательные стили (большинство из них — функции, возвращающие `CSSObject`, который вы
разворачиваете в `sx`):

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
| `maxLine({ lines, lineHeight })` | Многострочное обрезание текста с многоточием |
| `scrollbarStyles(theme, { autoHide: true })` | Нативная полоса прокрутки в стиле темы; появляется при наведении/фокусе на точных указателях |
| `hideScrollX` / `hideScrollY` | Контейнеры со скрытой полосой прокрутки (объекты) |

(Отдельные вспомогательные функции для полос прокрутки и обрезания текста также экспортируются по имени:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## Переопределение темы компонентов {#components-theme-overrides}

Передавайте сырые переопределения компонентов MUI через параметр `overrides`:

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
кнопки типа `contained`, без верхнего регистра»).

## Экспорт CSS-переменных {#css-variables-export}

Для компонентов и CSS вокруг провайдера Prism используйте переменные, генерируемые
MUI, такие как `var(--prism-palette-primary-main)`. Они автоматически следуют за активной цветовой
схемой и настроенным префиксом без дополнительного генератора темы.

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
устанавливает проекцию в документ. Он не предоставляет парные SSR-схемы
и не заменяет `PrismThemeScript`; не запускайте его как второго владельца режима рядом с
провайдером.

## Антипаттерны {#anti-patterns}

- **Жёстко заданные hex-цвета в компонентах.** Используйте
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`, чтобы работали тёмный
  режим и переключение тем.
- **`px` повсюду.** Используйте единицы отступов; для типографики —
  относительные `rem`.
- **Несколько `<ThemeProvider>` в дереве.** Приводит к путанице
  в наследовании и дублированию контейнеров уведомлений (snackbar hosts).
- **`styled()` на уровне каждого компонента для разовых цветов.** Для единичных случаев
  предпочитайте `sx`, а `styled()` — для повторяющихся паттернов.
- **Конкурирующие владельцы режима.** Выберите хранилище настроек, управляемого родителя
  или нативное сохранение на уровне сайта; не добавляйте отдельные слушатели хранилища или медиазапросов на уровне сайта.
- **Соседние селекторы `:not(:first-of-type)` / `:nth-of-type`
  в `styleOverrides`.** MUI v9 отказался от устаревшего паттерна `of-type`
  в пользу явных классов позиции
  (`firstButton` / `middleButton` / `lastButton` у
  `ToggleButtonGroup` и аналогичные классы у других сгруппированных
  компонентов). Вариант `of-type` незаметно даёт сбой, как только
  потребители добавляют элементы-обёртки или фрагменты; позиционирование среди дочерних элементов
  (`:first-child` / `:last-child` / `:nth-child`) является
  универсальной заменой, когда класс позиции отсутствует.
- **Обёртки `forwardRef` в коде компонентов.** React 19
  передаёт `ref` через пропсы автоматически — объявите
  `ref?: Ref<HTMLElement>` в интерфейсе пропсов и используйте
  его напрямую. Без `forwardRef` и без последующей настройки `displayName`.

## Семейства иконок приложения {#application-icon-families}

`PrismIconProvider` из `@omnitron-dev/prism/icons` предоставляет семантический набор иконок
макетам, редакторам, графам и слотам MUI, включая порталы. Его проп `icons`
принимает частичный объект `PrismIconSet`; отсутствующие слоты сохраняют иконку родителя или встроенную иконку.
Используйте `Record<PrismIconName, PrismIconComponent>` для проверки покрытия каждого
слота на этапе компиляции и `prismIconNames` для их перечисления. Передаваемые компоненты принимают
`SvgIconProps`, пробрасывают SVG-ref и сохраняют семантику доступности MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Приложение самостоятельно поставляет и лицензирует свои графические материалы. Провайдер не загружает
иконки по сети и не заменяет отрендеренный DOM. Слоты MUI на уровне компонента и явные пропсы иконок
имеют приоритет; вложенные провайдеры наследуют внешний набор.

## Смотрите также {#see-also}

- [Каталог компонентов](./components.md) — компоненты, стилизованные через эти токены
- [Макеты](./layouts.md) — `<DashboardLayout>` считывает плотность
- [Каталог хуков](./hooks-catalog.md) — `useSettingsStore`, хуки с поддержкой темы
- [Документация по темизации MUI v9](https://mui.com/material-ui/customization/theming/) — базовая основа
