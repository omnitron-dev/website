---
sidebar_position: 7
id: "ru/frontend/prism/theme"
slug: "/ru/docs/frontend/prism/theme"
title: "Тема"
description: "Палитра, типографика, тени, тёмная тема, пресеты."
locale: "ru"
canonicalId: "frontend/prism/theme"
canonicalSha256: "fe387c90a8acd33d"
---

# Тема {#theme}

Тема Prism — это тема MUI v9 с расширениями (пользовательские тени, токены плотности, брендовые пресеты, переопределение основного цвета во время выполнения). Фабричная функция `createPrismTheme` создаёт полноценную тему MUI из небольшого набора высокоуровневых параметров.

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

> В большинстве приложений `createPrismTheme` не вызывается напрямую — `<PrismProvider>` сам формирует тему из хранилища настроек. Используйте эту фабрику, когда тема нужна вне React (SSR, Storybook, тесты).

## Палитра {#palette}

`createPrismTheme` не принимает «сырой» объект `palette` от MUI. Вместо этого вы выбираете `preset` и (опционально) `primaryColor`, а Prism автоматически формирует полную палитру — включая светлую и тёмную цветовые схемы, а также канальные варианты цветов. Итоговый объект `theme.palette` представляет собой стандартную палитру MUI:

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

Чтобы задать цвет бренда, передайте `primaryColor: '#7c4dff'` — Prism сам вычислит светлый и тёмный оттенки, а также контрастный цвет текста. Для более глубокой настройки передайте исходные параметры MUI через опцию `overrides` (`createPrismTheme({ overrides: { palette: { … } } })`).

### Семантические цветовые токены {#semantic-colour-tokens}

Избегайте hex-кодов в коде приложения — используйте токены темы:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Благодаря этому тёмный режим работает автоматически, а вы можете менять оформление, не затрагивая код компонентов.

### Читаемые поверхности статусов {#readable-status-surfaces}

Стандартные и мягкие уведомления, мягкие чипы и мягкие метки придерживаются единой политики контрастности. Prism сравнивает оттенки семантических цветов с их полупрозрачной заливкой, наложенной поверх `background.paper`, и при наличии подходящего варианта выбирает оттенок с контрастностью не менее 4,5:1. При этом сохраняется цветовой токен и генерируются правила для обеих схем, поэтому пользовательские префиксы CSS-переменных и мгновенное переключение между светлой и тёмной темой продолжают работать. Это также распространяется на компоненты MUI `Alert` и `Chip`, используемые напрямую внутри `PrismProvider` или с `createPrismTheme`.

Пользовательские палитры могут использовать как обычные тональные роли MUI, так и инвертированную тёмную шкалу Prism. Если ни один из переданных оттенков не обеспечивает достаточную читаемость или цвет может быть вычислен только браузером, Prism использует `text.primary`. В инвертированных метках в качестве запасного варианта применяются белая поверхность темы и серый текст. Цвета, разрешаемые браузером, нестандартные фоны родительских элементов и переопределения `sx` на уровне приложения по-прежнему требуют проверки контрастности в итоговом интерфейсе; расчёт предполагает наличие непрозрачного `background.paper` под полупрозрачной заливкой.

Свойство `color` у уведомления переопределяет его внешний вид, тогда как `severity` по-прежнему определяет его смысл и иконку. Например, `<Alert severity="warning" color="error">` использует палитру ошибки вместе с иконкой предупреждения. Для пояснения состояния используйте не только цвет, но и текст.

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

Применяется через `<Typography>` или `sx`:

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

Соглашение: используйте единицы отступа (`p: 2`), а не значения в пикселях (`p: '16px'`) — это сохраняет единый ритм вёрстки и упрощает его настройку.

## Форма и тени {#shape--shadows}

Задайте базовый радиус скругления через параметр `borderRadius` (число в пикселях) — `createPrismTheme({ borderRadius: 8 })`. В итоговой теме MUI он доступен как `theme.shape.borderRadius`. Тени генерируются автоматически:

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

Для `shadows` используйте `<Paper elevation={N}>`, а для пользовательских вариантов — `boxShadow: 'customShadows.z4'` через `sx`.

## Тёмный режим {#dark-mode}

Prism компилирует обе цветовые схемы MUI. Компонент использует CSS-переменные для цветов и `theme.applyStyles('dark', styles)` для правил конкретной схемы; он не должен выбирать отображаемые стили с помощью `theme.palette.mode`.

`PrismProvider` поддерживает три явные модели управления режимом:

| Владелец | Конфигурация провайдера | Обновление предпочтения |
| --- | --- | --- |
| Настройки приложения | Без пропсов режима | `usePrismContext().setMode()` или хранилище настроек |
| Родительский компонент | `mode` и `onModeChange` | Родительский компонент обновляет управляемый проп |
| Настройки веб-сайта | `modeStorageKey` и необязательный `defaultMode` | `usePrismContext().setMode()`; нативный MUI сохраняет и синхронизирует значение |

Не комбинируйте `mode` с `modeStorageKey`. Управляемый выбор никогда не записывает данные в глобальное хранилище настроек Prism. Предпочтение принимает значения `light`, `dark` или `system`; `theme.palette.mode` — это вычисленная палитра. `toggleMode()` выбирает противоположную вычисленную палитру, а `setMode('system')` восстанавливает отслеживание настроек операционной системы.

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

`PrismProvider` принимает проп `appearance` для форм, в которых пользователь хочет увидеть изменение цвета, контрастности, пресета или размера шрифта перед нажатием **Save**. Храните черновик в состоянии формы. Передавайте только те поля, для которых выполняется предпросмотр, и передавайте `mode` отдельно при предпросмотре светлой или тёмной темы. Кнопка **Cancel** очищает черновик и восстанавливает сохранённое оформление. Перезагрузка страницы также сбрасывает черновик.

Чтобы сохранить настройки на сервере, дождитесь подтверждения черновика от сервера, а затем примените подтверждённые значения с помощью `useSettingsStore.getState().updateSettings(values)`. Если сохранение не удалось, оставьте черновик доступным для повторной попытки. [Реализация провайдера](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/prism/src/core/provider.tsx)

### Предотвращение мерцания неправильной темы (SSR) {#flash-of-wrong-theme-prevention-ssr}

Используйте одинаковую конфигурацию `PrismProvider` (`modeStorageKey` и `defaultMode`) в серверном макете и клиентском дереве, а также отрисовывайте `PrismThemeScript` перед видимым содержимым. Он использует `InitColorSchemeScript` из MUI и фактический селектор провайдера; не добавляйте отдельный начальный скрипт сайта, обработчик хранилища или CSS-палитру.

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

Обе палитры присутствуют в статическом HTML. Небольшой начальный скрипт выбирает сохранённое предпочтение ещё до загрузки React. Явно заданное значение `system` по умолчанию также добавляет резервное CSS-правило с медиазапросом для читателей без JavaScript или доступа к хранилищу. Явные предпочтения светлой/тёмной темы и принудительные режимы имеют более высокий приоритет. Скрипт принимает CSP `nonce`; при рендеринге вне провайдера передайте соответствующий `attribute`.

В собирающем рендерере, таком как Lumen, Prism также предоставляет правило фона с низким приоритетом для стандартного селектора класса или data-атрибута. При использовании буквального цвета фона палитры браузер может отрисовать сохранённый режим до загрузки внешнего CSS. Фон, заданный через CSS-переменную, по-прежнему требует своего определения. Разрешите один и тот же `nonce` в политиках как для скриптов, так и для стилей. Собственные стили сайта имеют приоритет.

Чтобы проверить первую отрисовку, выберите Dark на системе со светлой темой, задержите загрузку внешнего CSS и перезагрузите страницу. Проверьте фон документа до выполнения первого клиентского модуля. Повторите проверку с обратными настройками и при выбранном значении System.

Для палитры приложения передайте `themeOverrides={({ mode }) => ({ palette: ... })}`. Фабрика вызывает этот колбэк для **обоих** конкретных режимов и никогда не передаёт `system`. Делайте общую типографику и определения компонентов независимыми от режима в этом колбэке. Стили компонентов используют `theme.vars` и `theme.applyStyles()`, чтобы их начальная серверная и клиентская разметка оставалась стабильной.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Пресеты {#presets}

Заранее настроенные палитры для популярных визуальных стилей. Выберите нужную по имени через параметр `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Доступные пресеты (`PRESET_NAMES`): `default-light`, `default-dark`, `luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`, `minimal`. Каждый пресет содержит парные светлую и тёмную палитры. Его визуальный стиль не заменяет выбранный режим. Выберите пресет, а затем настройте поверх него `primaryColor`, `borderRadius` и `density`.

## Плотность {#density}

Три уровня плотности регулируют отступы, типографику и размеры элементов управления:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Таблицы, списки, формы и диалоговые окна подстраиваются автоматически. Это удобно для насыщенных информацией административных интерфейсов.

## Миксины {#mixins}

Переиспользуемые стилевые хелперы (большинство из них — функции, возвращающие `CSSObject`, который можно развернуть в `sx`):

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
| `bgBlur({ blur, color })` | Размытие фона (`backdrop blur`) |
| `borderGradient({ color, borderWidth, borderRadius })` | Градиентная рамка |
| `maxLine({ lines, lineHeight })` | Многострочное обрезание текста с многоточием |
| `scrollbarStyles(theme, { autoHide: true })` | Нативная полоса прокрутки в стиле темы; отображение при наведении/фокусе на точных указателях |
| `hideScrollX` / `hideScrollY` | Контейнеры со скрытой полосой прокрутки (объекты) |

(Отдельные хелперы для полос прокрутки и многоточия также экспортируются по имени: `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## Переопределение темы компонентов {#components-theme-overrides}

Передайте «сырые» переопределения компонентов MUI через параметр `overrides`:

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

Удобно для соблюдения единых соглашений по всему проекту (например, «все кнопки типа `contained`, без верхнего регистра»).

## Экспорт CSS-переменных {#css-variables-export}

Для компонентов и CSS-стилей в окружении провайдера Prism используйте переменные, генерируемые MUI, например `var(--prism-palette-primary-main)`. Они автоматически следуют за активной цветовой схемой и настроенным префиксом без необходимости в дополнительном генераторе тем.

`generateCssVariables(theme, config)` проецирует одну вычисленную палитру в отдельный словарь переменных для потребителей вне MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Результатом является объект, а не строка таблицы стилей. В браузере этот API также применяет данную проекцию к документу. Он не предоставляет парные SSR-схемы и не заменяет `PrismThemeScript`; не используйте его как второй источник управления режимом наряду с провайдером.

## Антипаттерны {#anti-patterns}

- **Жёстко заданные hex-цвета в компонентах.** Используйте `theme.palette.X` или `sx={{ color: 'primary.main' }}`, чтобы тёмный режим и переключение тем работали корректно.
- **`px` повсюду.** Используйте единицы отступа, а для типографики — относительные единицы `rem`.
- **Несколько `<ThemeProvider>` в дереве компонентов.** Это приводит к путанице в наследовании и дублированию контейнеров уведомлений (`snackbar`).
- **Использование `styled()` в каждом компоненте для разовых цветов.** Для единичных случаев предпочитайте `sx`, а `styled()` оставляйте для повторяющихся паттернов.
- **Конкурирующие владельцы режима.** Выберите хранилище настроек, управляемый родительский компонент или нативное сохранение настроек сайта; не добавляйте отдельные обработчики хранилища или медиазапросов на уровне сайта.
- **Селекторы соседних элементов `:not(:first-of-type)` / `:nth-of-type` в `styleOverrides`.** В MUI v9 отказались от устаревшего паттерна `of-type` в пользу явных классов позиционирования (`firstButton` / `middleButton` / `lastButton` у `ToggleButtonGroup` и аналогичных меток у других сгруппированных компонентов). Вариант с `of-type` незаметно ломается, как только потребители добавляют обёрточные элементы или фрагменты; позиционные псевдоклассы (`:first-child` / `:last-child` / `:nth-child`) служат универсальной заменой, если класс позиции отсутствует.
- **Обёртки `forwardRef` в коде компонентов.** React 19 автоматически передаёт `ref` через пропсы — объявите `ref?: Ref<HTMLElement>` в интерфейсе пропсов и используйте его напрямую. Без `forwardRef` и последующего задания `displayName`.

## Общая айдентика Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

И Omnitron Console, и этот сайт документации используют общие токены палитры, переопределения темы MUI и векторный знак бренда из `@omnitron-dev/prism/identity`:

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
| `OmnitronMark` / `OmnitronBrand` | Доступный SVG-знак с поддержкой `state: 'idle' \| 'loading' \| 'success' \| 'error'` (с приостановкой анимаций вне экрана или при `prefers-reduced-motion`) и парная логотипная композиция |
| `OmnitronSplash` | Полноэкранная заставка загрузки на базе `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Исходная геометрия SVG-контуров и статическая SVG-разметка для фавиконок или SSR-оболочек |

## Семейства иконок приложения {#application-icon-families}

`PrismIconProvider` из `@omnitron-dev/prism/icons` предоставляет семантический набор иконок
для макетов, редакторов, графов и слотов MUI, включая порталы. Его проп `icons`
принимает частичный `PrismIconSet`; для отсутствующих слотов сохраняется иконка родительского
провайдера или встроенная иконка. Используйте `Record<PrismIconName, PrismIconComponent>` для
проверки покрытия каждого слота на этапе компиляции и `prismIconNames` для их перечисления.
Передаваемые компоненты принимают `SvgIconProps`, пробрасывают ref SVG-элемента и сохраняют
семантику доступности MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Приложение само предоставляет и лицензирует свои графические ресурсы. Провайдер не загружает
иконки по сети и не подменяет отрендеренный DOM. Слоты MUI уровня компонента и явно переданные
пропы иконок имеют приоритет; вложенные провайдеры наследуют внешний набор.

## Смотрите также {#see-also}

- [Каталог компонентов](./components.md) — компоненты, стилизуемые с помощью этих токенов
- [Макеты](./layouts.md) — `<DashboardLayout>` считывает плотность интерфейса
- [Каталог хуков](./hooks-catalog.md) — `useSettingsStore`, хуки с поддержкой темы
- [Документация по темизации MUI v9](https://mui.com/material-ui/customization/theming/) — базовая основа
