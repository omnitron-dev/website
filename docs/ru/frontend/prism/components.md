---
sidebar_position: 2
id: "ru/frontend/prism/components"
slug: "/ru/docs/frontend/prism/components"
title: "Каталог компонентов"
description: "Справочник по каждому компоненту для виджетов в Prism."
locale: "ru"
canonicalId: "frontend/prism/components"
canonicalSha256: "978d64acbedfcd66"
---

# Каталог компонентов {#components-catalog}

Выберите задачу, попробуйте пример и откройте **Исходный код**, чтобы изучить TypeScript.
Справочник остаётся доступным даже при отключённом JavaScript.

| Задача | Перейти к |
| --- | --- |
| Объяснить ошибку или показать прогресс | [Статус и обратная связь](#status--feedback) |
| Предложить перезагрузку без потери черновика | [Уведомления об обновлениях](#update-notices) |
| Представить записи | [Отображение данных](#data-display) |
| Переключаться между экранами | [Навигация](#navigation) |
| Собрать ввод данных | [Формы](#input--form) |
| Организовать страницу | [Утилиты макета](#layout--utility) или [макеты страниц](./layouts.md) |
| Собрать рабочее пространство документа | [Макет документа](#doclayout) или [рабочие пространства для исследований](./research.md) |

Используйте [блоки](./blocks.md) для готовых разделов экрана.
Проверьте [импорты](#per-component-subpaths) и [поведение с клавиатуры](#accessibility--across-the-catalog)
перед интеграцией компонента.

## Статус и обратная связь {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Этот пример начинается в валидном состоянии. Выберите **Показать ошибку валидации**, чтобы изучить
`FormAlert`; сообщение относится только к этому примеру.

<PrismExample example="alert" hydrate="visible" locale="ru" />

```tsx
import { Alert, FormAlert } from '@omnitron-dev/prism';

<Alert severity="warning" title="Storage low">
  90% of the bucket quota is in use.
</Alert>

<FormAlert title="Invalid email">
  Please enter a valid email address.
</FormAlert>
```

| Проп | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Определяет иконку и цвет |
| `title` | `ReactNode` | — | Полужирная первая строка |
| `onClose` | `() => void` | — | Отображает кнопку закрытия |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Визуальная выразительность |
| `icon` | `ReactNode \| false` | (определяется автоматически) | Переопределение (или `false`, чтобы скрыть) |
| `closable` | `boolean` | `false` | Показать кнопку закрытия |

**`<FormAlert>`** — каноническая поверхность для **встроенных** ошибок
форм; всплывающие уведомления toast/snackbar зарезервированы для кратковременных фоновых
событий. По умолчанию используется `severity="error"`; передавайте сообщение как
**children** (пропа `error` нет). Используйте в паре с
`react-hook-form`:

```tsx
const { formState, register } = useForm();

<form>
  {formState.errors.root && (
    <FormAlert>{formState.errors.root.message}</FormAlert>
  )}
  <input {...register('email')} />
</form>
```

### Уведомления об обновлениях {#update-notices}

Не размонтируйте редактор при появлении новой сборки. Создайте один монитор на
приложение и отрендерите его уведомление над маршрутизатором. Функция чтения принадлежит
вашему приложению. В этом примере сервер публикует `{ "version": "…" }`
по адресу `/build.json`, а HTML содержит соответствующий тег `<meta name="build">`.

```tsx
import {
  createUpdateMonitor, UpdateNotice, useUpdateMonitor,
} from '@omnitron-dev/prism/components/alert';

const updates = createUpdateMonitor<void>({
  async read(signal) {
    const loaded = document.querySelector<HTMLMetaElement>('meta[name="build"]')?.content;
    if (!loaded) return null;
    const response = await fetch('/build.json', { signal, cache: 'no-store' });
    if (!response.ok || response.redirected) return null;
    const value = await response.json();
    if (typeof value?.version !== 'string' || !value.version.trim()) return null;
    return { kind: value.version === loaded ? 'current' : 'available', data: undefined };
  },
});

export function BuildBanner() {
  const { kind } = useUpdateMonitor(updates);
  if (kind !== 'available' && kind !== 'load-error') return null;
  return (
    <UpdateNotice kind={kind}
      action={<button type="button" onClick={() => window.location.reload()}>Reload</button>}>
      {kind === 'available' ? 'A new build is available.' : 'A resource could not load.'}
      {' Save your edits before reloading.'}
    </UpdateNotice>
  );
}
```

Функция чтения выше сравнивает только идентификаторы сборок. Для обслуживания используйте доверенную
конечную точку статуса, которая явно разрешает или завершает удержание. Определите, как
отображать каждое состояние, прежде чем включать блокирующий ответ.

| Снимок состояния | Что видит пользователь | Когда меняется |
| --- | --- | --- |
| `current` | Уведомления нет | Также является начальным серверным снимком состояния до первого чтения. |
| `scheduled` | Неблокирующее объявление | Необязательный параметр `checkAt` в миллисекундах эпохи Unix запрашивает повторное чтение. Достижение этого времени не может запустить удержание. |
| `holding` | Модальное окно с обязательным `title` | Подтверждённый статус или `updates.hold(data)` после аутентифицированного отказа из-за обслуживания. |
| `unconfirmed` | Блокирующее уведомление остаётся открытым | Сбой чтения или потеря соединения во время удержания. Предложите `updates.refresh()`. |
| `available` / `load-error` | Неблокирующее уведомление с действием, которое вы задаёте | Другая сборка или ошибка предзагрузки Vite. Одна лишь ошибка ресурса не может доказать наличие обновления. |

`useUpdateMonitor` запускает и освобождает наблюдатель вместе со своим компонентом.
Интервалы по умолчанию составляют 60 секунд в обычном режиме и 5 секунд при блокировке.
Тайм-аут чтения — 5 секунд. Скрытые или находящиеся в автономном режиме вкладки прекращают опрос и
повторяют проверку при возвращении. Один лишь сбой чтения не может снять удержание. Не размонтируйте
форму за модальным окном. Нажатие Escape и клики по фону не могут его закрыть.
Монитор никогда не перезагружает вкладку и не повторяет операцию пользователя.
Посмотрите, [как Console обрабатывает сбой маршрута](../../omnitron/console.md#publishing-console-updates).

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="ru" />

Кратковременные глобальные уведомления. Монтируется один раз через `<PrismProvider>`;
вызывайте откуда угодно:

```tsx
import { useSnackbar } from '@omnitron-dev/prism';

function CopyButton({ text }: { text: string }) {
  const { show } = useSnackbar();
  return (
    <Button onClick={() => {
      navigator.clipboard.writeText(text);
      show({ message: 'Copied', severity: 'success', duration: 2_000 });
    }}>
      Copy
    </Button>
  );
}
```

| Проп | Тип | По умолчанию |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (мс) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` также предоставляет быстрые методы `success` / `error` / `warning` /
`info` / `close`. Максимальный стек настраивается на уровне
провайдера (`maxSnackbars`).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ru" />

`<ConfirmDialog>` — управляемый компонент: передавайте `open` /
`onClose` / `onConfirm` (хука `useConfirmDialog` нет):

```tsx
import { ConfirmDialog } from '@omnitron-dev/prism';

function DeleteButton({ onDelete }: { onDelete: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button color="error" onClick={() => setOpen(true)}>Delete</Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={onDelete}
        title="Delete project?"
        content="This cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Keep"
        confirmColor="error"
      />
    </>
  );
}
```

`onConfirm` может быть асинхронным — передайте `loading`, чтобы показывать индикатор загрузки,
пока он выполняется. Также экспортируется пресет `<DeleteDialog>`.

### `<Tooltip>` {#tooltip}

<PrismExample example="tooltip" hydrate="visible" locale="ru" />

```tsx
import { Tooltip } from '@omnitron-dev/prism';

<Tooltip title="Restart this app" placement="top">
  <IconButton onClick={restart}>
    <RefreshIcon />
  </IconButton>
</Tooltip>
```

Стандартная всплывающая подсказка MUI с интеграцией темы Prism. Оборачивайте
единственный дочерний элемент (не фрагмент).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="ru" />

Индикатор загрузки на всю область просмотра — типичное применение в качестве fallback для Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Передайте `portal`, чтобы рендерить через портал, или переопределите
индикатор прогресса с помощью `slots.progress` / `slotProps.progress`.
Также экспортируются `SplashScreen` (брендированный на весь экран) и `Spinner` (встроенный).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="ru" />

Анимированная заглушка на время загрузки данных.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` оборачивает MUI Skeleton (`variant`: `text` /
`circular` / `rectangular`). Для составных заглушек используйте
специальные экспорты `<CardSkeleton>` и `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="ru" />

Дружелюбная карточка пустого состояния. Используйте в каждом списке, который может оказаться пустым.

```tsx
import { EmptyContent } from '@omnitron-dev/prism';

{items.length === 0 ? (
  <EmptyContent
    title="No projects yet"
    description="Create your first project to get started."
    action={<Button onClick={onCreate}>Create project</Button>}
    icon={<FolderIcon />}
  />
) : (
  <ItemList items={items} />
)}
```

И `illustration`, и `icon` принимают `ReactNode` (встроенных
именованных иллюстраций нет). `icon` рендерится внутри
круглой цветной обёртки; `illustration` рендерится как есть.
`SearchEmptyContent` и `LoadingEmptyContent` являются готовыми
вариантами.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="ru" />

`fallback` получает единственный объект `FallbackProps`
(`{ error, errorInfo, parsedStack, resetErrorBoundary }`):

```tsx
import { ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) =>
    <ErrorScreen error={error} onReset={resetErrorBoundary} />}
  onError={(error, errorInfo) => reportToSentry(error, errorInfo)}
  resetKeys={[location.pathname]}
>
  <Outlet />
</ErrorBoundary>
```

Перехватывает синхронные ошибки рендеринга. Не перехватывает асинхронные ошибки и ошибки
обработчиков событий — они проходят через глобальные обработчики ошибок `window`.
Не передавайте `fallback`, чтобы использовать встроенный экран ошибки (с подробностями стека
в режиме разработки).

Разместите границу маршрута вокруг outlet и держите постоянные редакторы
снаружи неё. Если новое значение `resetKeys` вызывает сбой, граница
показывает fallback один раз. Последующее изменение ключей сбрасывает
уже видимый fallback. Это предотвращает повторные попытки загрузить сбойный маршрут во время
того же обновления.

### `<LinearProgress>` / `<CircularProgress>` / `<ProgressBar>` / `<CountdownRing>` {#linearprogress--circularprogress--progressbar--countdownring}

<PrismExample example="progress" hydrate="visible" locale="ru" />

```tsx
import { LinearProgress, CircularProgress, ProgressBar, CountdownRing }
  from '@omnitron-dev/prism';

<>
  <ProgressBar segments={[{ value: 75, color: 'success' }, { value: 25, color: 'info' }]} />
  <LinearProgress />
  <CircularProgress variant="determinate" value={50} />
  <CountdownRing deadline={expiresAt} totalMs={30_000} />
</>
```

Линейные и круговые варианты; детерминированный и недетерминированный
режимы. (Единого экспорта `<Progress>` нет — выбирайте
конкретный компонент.)

`CountdownRing` ведёт обратный отсчёт до **крайнего срока** (`Date` или строка
ISO), а не в течение заданной длительности: он переживает повторное монтирование и
переход вкладки в фоновый режим, с чем таймер длительности не справляется.
`totalMs` служит только знаменателем для заполненной доли — если его не указывать,
кольцо начинается полностью заполненным. Оно переключается на `warningColor` ниже
`warningThresholdMs` и на `expiredColor` по истечении крайнего срока.

## Отображение данных {#data-display}

### `<Card>` {#card}

<PrismExample example="card" hydrate="visible" locale="ru" />

```tsx
import { Card, StatCard } from '@omnitron-dev/prism';

<Card title="Active users" subheader="last 30 days">
  <Typography variant="h3">1,234</Typography>
</Card>

<Card
  variant="outlined"
  title="Project Alpha"
  headerAction={<IconButton><MoreIcon /></IconButton>}
  actions={<Button>Open</Button>}
>
  <Typography variant="body2">Last updated 2 hours ago</Typography>
</Card>

{/* Pre-composed stat tile: */}
<StatCard label="Revenue" value="$48,200" change={12.5} />
```

`StatCard` принимает `label` и `value` (оба обязательны), а также
`change` (процент, отображаемый с направлением), `icon`,
`color`, `subtitle` и `loading`. Он расширяет
`Omit<CardProps, 'children'>`, поэтому `title` является допустимым свойством —
унаследованным от `Card` — но это *заголовок карточки*, а не
показатель статистики. Плитка, которой передали `title` и `total`, отобразит заголовок с
пустым показателем под ним, из-за чего неправильная пара на первый взгляд не выглядит
сломанной.

| Свойство | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Визуальная выразительность |
| `title` | `ReactNode` | — | Заголовок в шапке карточки |
| `subheader` | `ReactNode` | — | Подзаголовок в шапке карточки |
| `headerAction` | `ReactNode` | — | Слот в правом верхнем углу шапки |
| `actions` | `ReactNode` | — | Строка действий в нижней части |
| `disablePadding` | `boolean` | `false` | Отключить внутренние отступы содержимого |

Card расширяет компонент `Card` из MUI, поэтому свойства MUI (`onClick`, `elevation`,
`sx`, …) передаются напрямую. Также экспортируются `CardSection` и `StatCard`. Карточки обычно располагаются внутри `<Grid>` — сам `<Card>` не управляет раскладкой.

### `<Avatar>` {#avatar}

<PrismExample example="avatar" hydrate="visible" locale="ru" />

```tsx
import { Avatar, CustomAvatarGroup } from '@omnitron-dev/prism';

<Avatar src={user.avatarUrl} name={user.name} size="md" />
<Avatar name="Alice" online />
<CustomAvatarGroup
  max={3}
  avatars={team.map(u => ({ name: u.name, src: u.avatarUrl }))}
/>
```

| Свойство | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | URL изображения; при отсутствии используются инициалы |
| `name` | `string` | — | Используется для инициалов и текста alt |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Точка-индикатор статуса |
| `badge` | `ReactNode` | — | Угловой значок (например, счётчик) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Резервное отображение **детерминировано** — одно и то же имя всегда даёт
одинаковый цвет и инициалы, поэтому пользователей можно визуально различать
даже без фотографий.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ru" />

`<Badge>` оборачивает Badge из MUI (используйте `badgeContent` / `variant="dot"`).
Для наложения счётчика удобнее использовать вспомогательный компонент `<CountBadge>` (с `count` /
`max`); `<StatusDot>` отображает отдельную точку статуса:

```tsx
import { Badge, CountBadge, StatusDot }
  from '@omnitron-dev/prism';

<Badge badgeContent={5}>
  <NotificationsIcon />
</Badge>

<Badge variant="dot" color="error">
  <Avatar src={src} />
</Badge>

<CountBadge count={150} max={99}>
  <ShoppingCartIcon />
</CountBadge>

<StatusDot status="online" pulse />
```

`max` ограничивает отображаемое значение суффиксом `+` (`99+`);
`variant="dot"` показывает цветную точку без числа.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ru" />

Низкоуровневая таблица. Для большинства таблиц в приложениях предпочтительнее использовать
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) или
`<AdminDataTable>` (реэкспортируется из `components/admin-filters`),
которые добавляют фильтрацию, сортировку, пагинацию и действия со строками.

`<Table>` управляется через конфигурацию — передавайте `columns` + `data` (это не
композиция в стиле MUI из `<TableRow>` / `<TableCell>`):

```tsx
import { Table } from '@omnitron-dev/prism';

type UserRow = { id: string; name: string; email: string; karma: number };
declare const users: UserRow[];

<Table<UserRow>
  rowKey="id"
  data={users}
  columns={[
    { id: 'name', label: 'Name' },
    { id: 'email', label: 'Email' },
    { id: 'karma', label: 'Karma', align: 'right',
      render: (u) => u.karma },
  ]}
/>
```

Начиная с Prism 0.4.13, задавайте `rowHeader: true` для столбца, который идентифицирует каждую запись. Его ячейки становятся нативными заголовками строк, благодаря чему программа чтения с экрана может определить запись при чтении показателя в другом столбце.
Компонент также поддерживает свойства `selectable`, `sortable`, `paginated`
и `loading` (см. `TableProps`). И `Table`, и `AdminDataTable` используют
ограниченный по размеру контейнер `TableViewport` с поддержкой фокуса с клавиатуры и локализуемым `scrollLabel`.
Пагинация остаётся за пределами области прокрутки и адаптируется к ширине контейнера;
`maxHeight` ограничивает отображение строк. Закреплённые ячейки заголовка используют непрозрачную поверхность темы.
Строки с `onRowClick` реагируют на Enter и Space, когда фокус находится на самой строке;
события клавиатуры от вложенных элементов управления сохраняют своё исходное поведение.

Используйте `TableColumn.minWidth` или `sx` таблицы, чтобы столбцы оставались читаемыми.
`AdminDataTable` принимает `minWidth` для всей таблицы и `ColumnDef.minWidth` для
отдельных столбцов. Для составной таблицы MUI переиспользуйте этот же контейнер прокрутки напрямую:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Держите пагинацию за пределами `TableViewport`. Он обеспечивает только область прокрутки, а не данные строк,
сортировку или вторую реализацию пагинации.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="ru" />

Обёртка над ApexCharts со значениями по умолчанию, учитывающими тему.

```tsx
import { Chart, useChart } from '@omnitron-dev/prism/components/chart';

function CpuChart({ series }: { series: TimeSeries[] }) {
  const options = useChart({
    chart:   { type: 'area', stacked: true },
    xaxis:   { type: 'datetime' },
    yaxis:   { labels: { formatter: (v) => `${v}%` } },
    legend:  { position: 'top' },
  });

  return <Chart options={options} series={series} type="area" height={320} />;
}
```

`useChart` объединяет ваши переопределения со значениями по умолчанию в стиле темы Prism
(цвета, линии сетки, всплывающие подсказки, шрифты). Всегда используйте его
вместо передачи сырых параметров ApexCharts — это сохраняет единообразие
оформления.

Отдельная точка входа `components/chart` не включает графики в основной
barrel-файл компонентов приложения. Библиотека построения графиков загружается лениво. Числовые значения высоты резервируют
место для графика во время загрузки; обёртка может сжиматься внутри рабочих областей flex/grid.
Всплывающие подсказки и легенды наследуют активную тему, включая пользовательские префиксы
CSS-переменных. `prefers-reduced-motion` отключает анимации, даже если вызывающий код их включает.

Для операционных временных рядов используйте прямые линии, явные единицы измерения и метки локального/UTC-времени.
`{ x, y: null }` обозначает пропущенные измерения; не подставляйте ноль и не соединяйте
длинные разрывы. Обеспечьте доступное имя (`role="img"`, `aria-label`) и табличную
альтернативу, когда важны точные значения. Элементы управления выбором должны быть обычными
кнопками с управлением с клавиатуры за пределами изображения. `ChartLegends` переносит длинные подписи.

Поддерживаемые значения `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Типа `column` нет — используйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="ru" />

Слайды передаются как **children** (а не через свойство-массив `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Свойство | Тип | По умолчанию |
| ---- | ---- | ------- |
| `children` | `ReactNode` (слайды) | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number` (мс) | — |
| `pauseOnHover` | `boolean` | — |
| `loop` | `boolean` | — |
| `dots` | `boolean` | — |
| `arrows` | `boolean` | — |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | — |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="ru" />

Управляйте состоянием открытия и индекса с помощью `useLightbox`, затем передайте
`getLightboxProps()` через спред-оператор в `<Lightbox>` (который принимает массив
`slides`). Свойства `controller` здесь нет:

```tsx
import { Lightbox, useLightbox } from '@omnitron-dev/prism';

function Gallery({ images }: { images: string[] }) {
  const lightbox = useLightbox({ totalSlides: images.length });
  const slides = images.map((src) => ({ src }));
  return (
    <>
      {images.map((src, i) => (
        <img key={src} src={src} onClick={() => lightbox.onOpen(i)} />
      ))}
      <Lightbox slides={slides} {...lightbox.getLightboxProps()} />
    </>
  );
}
```

Навигация с клавиатуры (стрелки, Esc), элементы управления масштабом, миниатюры,
счётчик, опциональные кнопки скачивания и «поделиться».

### Выбор точки на карте {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="ru" />

Выберите точку на локальном слое GeoJSON, перемещайте карту или сбросьте выбор. Пример работает со встроенным воркером карт и собственными данными.

### `<Image>` {#image}

<PrismExample example="image" hydrate="visible" locale="ru" />

```tsx
import { Image } from '@omnitron-dev/prism';

<Image
  src={user.avatarUrl}
  alt={user.name}
  ratio="1/1"
  fallbackSrc="/default-avatar.png"
  placeholder
/>
```

Добавляет: контейнер с соотношением сторон через `ratio` (без сдвига макета),
резервное отображение при ошибке (URL в `fallbackSrc` или `ReactNode` в `fallback`),
ленивую загрузку по умолчанию (отключается через `disableLazy`) и
опциональный `placeholder` на время загрузки. (Свойство называется `ratio`, а не
`aspectRatio`.)

### `<TagCloud>` {#tagcloud}

<PrismExample example="tags" hydrate="visible" locale="ru" />

```tsx
import { TagCloud } from '@omnitron-dev/prism';

<TagCloud
  tags={[
    { id: '1', name: 'react',      slug: 'react',      postCount: 142 },
    { id: '2', name: 'typescript', slug: 'typescript', postCount: 98 },
    { id: '3', name: 'rpc',        slug: 'rpc',        postCount: 31 },
  ]}
  variant="cloud"
  onTagClick={(tag) => navigate(`/search?q=${tag.slug}`)}
/>
```

Каждый тег имеет вид `{ id, name, slug, postCount, … }`; облако задаёт размер
тегов пропорционально `postCount`. `variant="list"` вместо этого отображает
ранжированный список. `onTagClick` получает полный объект тега.

## Навигация {#navigation}

### `<Breadcrumbs>` {#breadcrumbs}

<PrismExample example="breadcrumbs" hydrate="visible" locale="ru" />

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism';

<Breadcrumbs
  heading="Alpha"
  links={[
    { name: 'Home',     href: '/' },
    { name: 'Projects', href: '/projects' },
    { name: 'Alpha' },               // current page — no href
  ]}
/>
```

| Свойство | Тип | По умолчанию | Примечания |
| -------- | --- | ------------ | ---------- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Цепочка навигационных крошек |
| `heading` | `string` | — | Заголовок страницы над крошками |
| `activeLast` | `boolean` | `false` | Оставить последнюю крошку кликабельной |
| `backHref` | `string` | — | Показывает стрелку «назад» перед заголовком |
| `action` | `ReactNode` | — | Слот действия с правой стороны |
| `linkComponent` | `ElementType` | — | Компонент `Link` роутера для клиентской навигации |

Передайте `linkComponent` (например, `Link` из react-router), чтобы ссылки хлебных крошек работали на стороне клиента. Задайте реальные адреса для родительских элементов и оставьте текущую страницу без `href`. Текущая страница объявляется с помощью `aria-current="page"`. Этот сайт включает исправление Prism, которое сохраняет читаемость обоих уровней в активной теме до гидратации.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ru" />

Выпадающее меню. Сочетается с `<IconButton>` или любым другим триггером:

`<Menu>` управляется конфигурацией — передайте `items` (массив `MenuItemDef[]`) и управляйте состоянием открытия и привязки с помощью хука `useMenu`. Дочерних компонентов `<MenuItem>` / `<MenuDivider>` нет:

```tsx
import { Menu, useMenu } from '@omnitron-dev/prism';

function UserMenu() {
  const menu = useMenu();
  return (
    <>
      <IconButton onClick={menu.handleOpen}><MoreIcon /></IconButton>
      <Menu
        {...menu.menuProps}
        items={[
          { key: 'profile',  label: 'Profile',  icon: <ProfileIcon />,  onClick: () => navigate('/me') },
          { key: 'settings', label: 'Settings', icon: <SettingsIcon />, onClick: () => navigate('/settings') },
          { type: 'divider', key: 'd1' },
          { key: 'signout',  label: 'Sign out', icon: <LogoutIcon />,   danger: true, onClick: signOut },
        ]}
      />
    </>
  );
}
```

Формат элемента: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Также экспортируется вариант `<ContextMenu>` для контекстных меню по правому клику.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ru" />

Многоколоночное выпадающее меню для сайтов с глубокой навигацией. Оно управляется конфигурацией — передайте массив `data` (дочернего компонента `<MegaMenuColumn>` нет). Используйте `MegaMenu` (автоматический выбор) или явные варианты `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

```tsx
import { MegaMenu } from '@omnitron-dev/prism';

<MegaMenu
  data={[
    {
      title: 'Products',
      path:  '/products',
      children: [
        { subheader: 'Backend',  items: [
          { title: 'Titan',   path: '/titan' },
          { title: 'Modules', path: '/modules' },
        ]},
        { subheader: 'Frontend', items: [
          { title: 'Prism',        path: '/prism' },
          { title: 'netron-react', path: '/netron-react' },
        ]},
      ],
    },
  ]}
/>
```

### `<NavCard>` / `<NavCardGrid>` {#navcard--navcardgrid}

<PrismExample example="nav-card" hydrate="visible" locale="ru" />

Компактные карточки для навигационных разделов. `<NavCard>` выполняет переход через `to` + `linkComponent` (а не `href`); `icon` имеет тип `ReactNode`. `<NavCardGrid>` автоматически переносит элементы на основе `minTileWidth` (а не фиксированного числа `columns`):

```tsx
import { Link as RouterLink } from 'react-router-dom';

<NavCardGrid minTileWidth={260} gap={3}>
  <NavCard title="Apps"     to="/apps"     linkComponent={RouterLink} icon={<BoxIcon />}  description="Manage applications" />
  <NavCard title="Infra"    to="/infra"    linkComponent={RouterLink} icon={<GridIcon />} description="Containers + services" />
  <NavCard title="Settings" to="/settings" linkComponent={RouterLink} icon={<CogIcon />}  description="Per-user preferences" />
</NavCardGrid>
```

### `<NavSection>` {#navsection}

<PrismExample example="nav-section" hydrate="visible" locale="ru" />

Построитель навигации боковой панели. `<DashboardLayout>` использует его внутри; вы можете использовать его и отдельно:

Управляется свойством `data` — массивом секций, каждая из которых содержит необязательный `subheader` и массив `items` (активное состояние определяется автоматически по роутеру):

```tsx
<NavSection
  data={[
    {
      subheader: 'Main',
      items: [
        { title: 'Dashboard', path: '/', icon: 'home' },
        {
          title: 'Settings',
          path:  '/settings',
          icon:  'cog',
          children: [
            { title: 'Profile',  path: '/settings/profile' },
            { title: 'Security', path: '/settings/security' },
          ],
        },
      ],
    },
  ]}
/>
```

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` — явные варианты раскладки.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="ru" />

Индикатор загрузки в верхней части страницы — отображается во время переходов между маршрутами. Передайте ему текущий `pathname` (и при необходимости `search`) из роутера; загрузка завершается при их изменении:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (по умолчанию 100 мс) предотвращает мерцание при быстрых переходах.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="ru" />

`<Stepper>` управляется конфигурацией — передайте массив `steps` (отдельного компонента `<Step>` нет):

```tsx
import { Stepper } from '@omnitron-dev/prism';

const [activeStep, setActiveStep] = useState(0);

<Stepper
  activeStep={activeStep}
  steps={[
    { label: 'Account', description: 'Email + password' },
    { label: 'Profile', description: 'Name + avatar' },
    { label: 'Plan',    description: 'Choose a tier' },
    { label: 'Confirm', description: 'Review & finish', optional: true },
  ]}
/>
```

По умолчанию горизонтальный; передайте `orientation="vertical"` для вертикального пошагового индикатора. `StepperActions` + `useStepper` берут на себя логику переходов «далее», «назад» и сброса.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ru" />

Отдельного компонента `<Tab>` нет. Либо передайте массив `tabs` из объектов `{ value, label, content }`, либо скомпонуйте дочерние элементы `<TabPanel>` — `<Tabs>` сформирует панель вкладок из `value` / `label` каждой панели и отрисует активную. `onChange` получает новое значение напрямую.

```tsx
import { Tabs, TabPanel } from '@omnitron-dev/prism';

const configuredTabs = <Tabs
  defaultValue="overview"
  onChange={(value) => console.log(value)}
  tabs={[
    { value: 'overview', label: 'Overview', content: <Overview /> },
    { value: 'logs',     label: 'Logs',     content: <Logs /> },
    { value: 'metrics',  label: 'Metrics',  content: <Metrics /> },
  ]}
/>

const composedTabs = <Tabs defaultValue="overview">
  <TabPanel value="overview" label="Overview"><Overview /></TabPanel>
  <TabPanel value="logs"     label="Logs"><Logs /></TabPanel>
  <TabPanel value="metrics"  label="Metrics"><Metrics /></TabPanel>
</Tabs>
```

Хук `useTabs` управляет состоянием активного значения, если оно нужно вам за пределами компонента.

Неуправляемые вкладки выбирают первый доступный элемент. Если все элементы отключены, активная панель отсутствует. Для предпросмотра только для чтения или представления, ожидающего гидратации, храните выбор в управляемом состоянии `value` и `onChange`. Выбранное содержимое остаётся читаемым, пока `disabled` блокирует ввод; последующее включение вкладок сохранит этот выбор.

Для отдельных закрываемых вкладок установите `closable: true` на нужном элементе и передайте `onClose(value)`. Значок закрытия является частью самой вкладки, а клавиша **Delete** запрашивает закрытие, когда вкладка находится в фокусе. Клик по кнопке закрытия не выбирает неактивную вкладку. `closeDisabled` приостанавливает возможность закрытия, оставляя выбор вкладки доступным; `closeLabel` задаёт локализованное доступное имя. Те же параметры работают и на дочерних компонентах `TabPanel`. Закрытие — это запрос: вызывающая сторона отвечает за подтверждение и удаление, а в управляемом режиме — и за выбор вкладки. После удаления фокус переходит к следующей доступной вкладке или к предыдущей при закрытии последней. Когда все вкладки удалены, вызывающая сторона должна перевести фокус на элемент создания новой вкладки или другое логически следующее действие. По умолчанию вкладки остаются незакрываемыми.

```tsx
import { Tabs } from '@omnitron-dev/prism/components/tabs';

<Tabs
  value={activeId}
  onChange={setActiveId}
  onClose={setPendingCloseId}
  tabs={sessions.map(session => ({
    value: session.id,
    label: session.label,
    closable: true,
    closeDisabled: saving,
    closeLabel: `Close ${session.label}`,
  }))}
  variant="scrollable"
  aria-label="Sessions"
/>
```

### `<ScrollSpy>` / `<ScrollSpyProvider>` {#scrollspy--scrollspyprovider}

<PrismExample example="scroll-spy" hydrate="visible" locale="ru" />

Оберните содержимое в `<ScrollSpyProvider>`, отметьте каждую отслеживаемую область с помощью `<ScrollSpySection id="…">` и считывайте видимую секцию из хука `useScrollSpy()` (`activeId`) для управления собственной навигацией. Единого навигационного виджета `<ScrollSpy items={…}>` нет:

```tsx
import { ScrollSpyProvider, ScrollSpySection, useScrollSpy }
  from '@omnitron-dev/prism';

function Toc() {
  const { activeId } = useScrollSpy();
  return (
    <aside>
      {['intro', 'setup', 'api'].map((id) => (
        <a key={id} href={`#${id}`} aria-current={activeId === id}>{id}</a>
      ))}
    </aside>
  );
}

<ScrollSpyProvider>
  <article>
    <ScrollSpySection id="intro">…</ScrollSpySection>
    <ScrollSpySection id="setup">…</ScrollSpySection>
    <ScrollSpySection id="api">…</ScrollSpySection>
  </article>
  <Toc />
</ScrollSpyProvider>
```

Отслеживает, какая секция находится в области видимости, с помощью `activeId`. Используется на страницах документации.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ru" />

Прокручивает окно обратно вверх при каждом изменении маршрута — передайте текущий `pathname` из роутера:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Этот компонент сбрасывает прокрутку при навигации — это не плавающая кнопка «наверх». Для такой кнопки используйте хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="ru" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кроссбраузерная стилизация нативной прокрутки. При использовании точного указателя ползунок остаётся прозрачным в состоянии покоя и появляется при наведении на контейнер или при фокусе с клавиатуры внутри него. Изменение видимости не влияет на размер области прокрутки. Сенсорный ввод и режим принудительных цветов сохраняют нативные элементы управления заметными.

`autoHide` по умолчанию равен `true`; установите `autoHide={false}` для постоянного отображения ползунка. `hideScrollbar` по-прежнему явно скрывает полосу прокрутки, сохраняя саму прокрутку. Общий базовый CSS обеспечивает такое же поведение для вложенных областей с переполнением.

## Ввод и формы {#input--form}

### `Field` (пространство имён: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="ru" />

`Field` — это **пространство имён** полей ввода, интегрированных с react-hook-form:
вы используете `<Field.Text>`, `<Field.Select>`, `<Field.Number>` и т. д.,
а не один полиморфный элемент `<Field>`. Каждое поле считывает данные из
окружающего `FormProvider` из react-hook-form по `name`:

```tsx
import { Field } from '@omnitron-dev/prism';
import { useForm, FormProvider } from 'react-hook-form';

const methods = useForm();

<FormProvider {...methods}>
  <Field.Text   name="email"    label="Email"    type="email" />
  <Field.Text   name="password" label="Password" type="password" />
  <Field.Text   name="bio"      label="Bio"      multiline rows={4} />
  <Field.Select name="role"     label="Role" options={[
    { value: 'viewer', label: 'Viewer' },
    { value: 'admin',  label: 'Admin' },
  ]} />
</FormProvider>
```

Среди доступных компонентов — `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` и другие.

Каждое текстовое поле расширяет пропсы `TextField` из MUI, добавляя:

| Проп | Тип | Примечания |
| ---- | --- | ---------- |
| `name` | `string` | Сопоставляется с полем в react-hook-form (обязательно) |
| `rules` | `RegisterOptions` | Правила валидации react-hook-form для конкретного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Наследуются от `TextField` из MUI |

Если обернуть форму в [`<SchemaProvider>`](./forms.md), сообщения
схемы Zod передаются в поля (с поддержкой i18n); `rules`
переопределяет их на уровне конкретного поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ru" />

Небольшой чип статуса или категории (не HTML-тег формы `<label>`). Используйте
`color` + `variant` для индикаторов статуса; `StatusLabel` и
`BooleanLabel` — готовые пресеты:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Изолированная точка входа — `@omnitron-dev/prism/components/label`. Доступны
варианты `soft` (по умолчанию), `filled`, `outlined` и `inverted`. Цветные
метки `soft` рассчитывают контрастность относительно своей полупрозрачной заливки,
наложенной поверх поверхности `paper` темы, а не просто цвета самой поверхности.
Они выбирают тон с контрастностью не менее 4.5:1 для мелкого текста, при
необходимости используя расширенную тональную шкалу Prism. Это также
поддерживает пресеты с инвертированными тональными ролями в тёмной теме.
Инвертированные метки используют для сравнения свою белую поверхность.

Цвета остаются привязанными к CSS-переменным темы и пользовательскому префиксу.
Обычные палитры MUI без подходящего тона или фирменные цвета, которые могут быть
вычислены только браузером, откатываются к семантическому цвету текста.
`sx` может переопределять оформление; при изменении цвета поверхности или текста
проверяйте итоговую контрастность. Сохраняйте текстовое обозначение состояния
рядом с цветом и используйте читаемые размеры текста внутри масштабируемых
визуализаций.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="ru" />

Поле поиска с задержкой (debounce) и кнопкой очистки:

```tsx
import { SearchInput } from '@omnitron-dev/prism/components/search-input';

<SearchInput
  value={query}
  onChange={(v) => setQuery(v)}
  debounce={300}
  placeholder="Search projects…"
  aria-label="Search projects"
/>
```

Когда `debounce > 0`, `onChange` срабатывает через указанное количество мс после
того, как пользователь перестал печатать (получает исходную строку) — это избавляет
вас от необходимости подключать `useDebouncedValue` в каждом месте вызова. Кнопка
очистки встроена. `aria-label` задаёт имя поля независимо от плейсхолдера;
`clearTooltip` задаёт подсказку для кнопки очистки.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ru" />

`<DateRangePicker>` — это диалоговое окно, управляемое хуком
`useDateRangePicker`: передайте в него возвращаемый объект хука через spread
(даты представлены значениями Day.js):

```tsx
import { DateRangePicker, useDateRangePicker }
  from '@omnitron-dev/prism';

function Filter() {
  const range = useDateRangePicker();
  return (
    <>
      <Button onClick={range.onOpen}>{range.label || 'Pick dates'}</Button>
      <DateRangePicker {...range} variant="calendar" />
    </>
  );
}
```

`variant` принимает значение `'input'` (по умолчанию) или `'calendar'`;
передайте `translations` для локализации диалога. Также экспортируется
компонент `<DateRangeInput>` (строчная форма из двух полей).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ru" />

Для ввода длительности (TTL, тайм-ауты). Значение представляет собой
длительность **в секундах** (`null` = бессрочно / не ограничено):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` получает `number | null` (в секундах). Передайте `labels` для
локализации названий единиц измерения.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ru" />

Выпадающий список стран по стандарту ISO 3166 с флагами и поиском. Он
**не содержит встроенных ресурсов** — потребитель сам передаёт список
`options` (и при желании функцию `getFlagSrc`); Prism не включает в бандл
данные о странах:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значение и передаваемое при изменении значение — двухбуквенный код ISO 3166-1
alpha-2 в нижнем регистре.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ru" />

Текстовый редактор с форматированием на базе TipTap и средство рендеринга только
для чтения. Проп `toolbar` принимает **пресет** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) или явную конфигурацию
`{ items: [...] }`, а не просто массив:

```tsx
import { Editor } from '@omnitron-dev/prism/components/editor';
import { TipTapRenderer } from '@omnitron-dev/prism';

// Edit mode (onChange receives a string — JSON by default, or HTML
// when format="html"):
<Editor
  value={content}
  onChange={setContent}
  format="json"
  toolbar={{ items: ['bold', 'italic', 'link', 'heading', 'bulletList', 'code'] }}
/>

// Read mode (e.g., displaying a saved post):
<TipTapRenderer content={post.content} />
```

Изменения передаются синхронно при транзакции редактора; ресурсоёмкое сохранение
или предпросмотр следует ограничивать через debounce в хост-приложении, а не
в основном черновике.

Формат хранения — JSON-документ TipTap: он переносим между режимами
редактирования и просмотра, индексируется для полнотекстового поиска и
безопаснее сырого HTML. (Экспорт рендерера называется `TipTapRenderer` —
обратите внимание на заглавную букву T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ru" />

Используйте отдельную точку входа для отображения сохранённых документов TipTap,
Markdown или HTML. Импортируйте таблицу стилей один раз во входном файле
приложения, если контент содержит подсвеченный код. Рендерер выбирает формат на
основе полученных данных.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Пропсы: `content`, `compact`, `className`, `sx`, `markdownComponents` и
`routerLinkComponent` (передайте `Link`, интегрированный с роутером, чтобы
внутренние ссылки работали на стороне клиента).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ru" />

Палитра команд в стиле `Cmd+K`. Она сама управляет состоянием открытия через
`triggerKey` (по умолчанию `'k'` + мета-клавиша платформы) — достаточно
передать `actions`:

```tsx
import { CommandPalette }
  from '@omnitron-dev/prism';

function App() {
  return (
    <>
      <Outlet />
      <CommandPalette
        actions={[
          { id: 'new-project', title: 'New project', icon: <PlusIcon />,   onSelect: () => navigate('/projects/new') },
          { id: 'sign-out',    title: 'Sign out',    icon: <LogoutIcon />, onSelect: signOut },
        ]}
      />
    </>
  );
}
```

Каждое действие имеет вид `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Поддерживается нечёткий поиск по `title` + `keywords`,
навигация стрелками + Enter, закрытие по Esc. Для управляемого режима передайте
`open` / `onOpenChange`.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ru" />

Панель фильтров над таблицами администрирования — поддерживаются типы фильтров
`search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range`.
Состояние централизовано: объявите `filters` (`FilterConfig[]`), храните единый
объект `values` и обновляйте его через один обработчик `onChange`:

```tsx
import { FilterToolbar } from '@omnitron-dev/prism';

const [values, setValues] = useState({});

<FilterToolbar
  filters={[
    { key: 'status', type: 'multi-select', label: 'Status',
      options: [{ value: 'active', label: 'Active' }, { value: 'archived', label: 'Archived' }] },
    { key: 'tier', type: 'multi-select', label: 'Tier',
      options: [{ value: 'free', label: 'Free' }, { value: 'pro', label: 'Pro' }] },
    { key: 'q', type: 'search', label: 'Search' },
  ]}
  values={values}
  onChange={setValues}
  onReset={() => setValues({})}
  total={results.length}
/>
```

Каждый фильтр описывается как `{ key, type, label, options?, … }`. Модуль также
экспортирует `AdminDataTable`, `StatusChip` и `AmountCell` для табличных
представлений админки. (Экспорта `<AdminFilters>` и встроенного сохранения
представления нет.) Элементы управления переносятся в пределах доступной ширины.
Фильтр `search` расширяется на свободное пространство; элементы выбора и
диапазонов сжимаются, чтобы не выходить за границы. Используйте одно поле
поиска с debounce на панель инструментов.

Диапазоны дат хранят поля `<key>From` и `<key>To`; числовые диапазоны —
`<key>Min` и `<key>Max`. Обновление диапазона дат отправляет оба конца в одном
вызове `onChange`, сохраняя остальные значения фильтров. Частичный диапазон,
включая числовой ноль, считается активным и может быть сброшен. `onReset`
позволяет хосту восстановить собственные значения по умолчанию.

## Макет и вспомогательные компоненты {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="ru" />

Выдвижная панель — слева, справа, сверху или снизу:

```tsx
import { Drawer } from '@omnitron-dev/prism';

const [open, setOpen] = useState(false);

<Drawer
  open={open}
  onClose={() => setOpen(false)}
  anchor="right"
  width={480}           // px or any CSS width (for left/right anchors)
  title="Edit user"
  footer={<><Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="contained" onClick={save}>Save</Button></>}
>
  <UserForm user={user} />
</Drawer>
```

Используйте `width` для боковых панелей (слева/справа) и `height` для
верхней/нижней (предустановленного пропа `size` нет). Варианты через проп
`variant`:
- `temporary` (по умолчанию) — перекрывает контент, закрывается по клику на фон
- `persistent` — сдвигает контент
- `permanent` — видна постоянно

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ru" />

Обёртка контента в виде вертикального стека (единый `gap` между секциями,
опционально `fill`). Она **не** рендерит заголовок или хлебные крошки —
разместите `<Breadcrumbs>` и заголовок над ней или используйте готовый макет.
Для хлебных крошек используйте отдельный компонент `<Breadcrumbs>` (см. выше):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ru" />

Используйте `DocSidebar` для страниц и `DocSectionNav` для заголовков внутри
текущей страницы. Задайте каждой странице стабильный ID и `href`, чтобы её можно
было открыть в другой вкладке. Передайте ID текущей страницы в `activeId`. Для
раздела, который только группирует темы, укажите `children` и опустите `href`.

```tsx
import { DocLayout, DocSidebar, DocSectionNav }
  from '@omnitron-dev/prism';

<DocLayout
  sidebar={<DocSidebar items={navItems} />}
  sectionNav={<DocSectionNav headings={headings} />}
>
  <article>{content}</article>
</DocLayout>
```

#### Восстановление текущей страницы до активации {#sidebar-position}

При статическом макете Lumen компонент `DocSidebar` регистрирует инициализатор
для текущей страницы автоматически. Пользовательское оглавление может использовать
такое же поведение. Поместите его корень **внутрь** прокручиваемого `nav` или
`aside`. Используйте стабильные заголовок и ID первого элемента как на сервере,
так и на клиенте.

```tsx
import { useRef } from 'react';
import {
  useDocSidebarPrepaint, useDocSidebarScroll,
} from '@omnitron-dev/prism/components/doc-layout';

export function HandbookIndex({ activeId }: { activeId: string }) {
  const root = useRef<HTMLUListElement>(null);
  const firstItem = 'overview';
  const pages = [firstItem, 'guides', 'reference'];
  const options = {
    title: 'Handbook', firstItem, activeId, enabled: pages.includes(activeId),
  };
  const prepaint = useDocSidebarPrepaint(options);
  useDocSidebarScroll(root, options);
  return (
    <nav aria-label="Handbook" style={{ overflowY: 'auto', maxHeight: '70vh' }}>
      <ul ref={root} {...prepaint}>
        {pages.map(id => <li key={id}>
          <a href={'/handbook/' + id} aria-current={id === activeId ? 'page' : undefined}>
            {id}
          </a>
        </li>)}
      </ul>
    </nav>
  );
}
```

Lumen собирает один инициализатор на документ. Он учитывает фокус с клавиатуры,
якорные ссылки внутри боковой панели и ручную прокрутку читателя. Серверный хук
возвращает пустой объект при отсутствии собирающего рендерера или если функция
отключена. При отключённых скриптах ссылка на текущую страницу остаётся
отмеченной и работоспособной.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ru" />

`<Accordion>` управляется конфигурацией — передайте массив `items` (дочернего
компонента `<Accordion.Item>` нет). По умолчанию открыта только одна панель;
передайте `multiple`, чтобы разрешить открытие нескольких панелей одновременно:

```tsx
import { Accordion } from '@omnitron-dev/prism';

<Accordion
  multiple
  items={[
    { id: 'overview',     title: 'Overview',     content: 'What it does.' },
    { id: 'installation', title: 'Installation', content: 'How to install.' },
  ]}
/>
```

Формат элемента: `{ id, title, subtitle?, content, icon?, disabled? }`. Также
экспортируется удобная обёртка `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ru" />

Модуль `animate` экспортирует `AnimateBorder` — компонент `Box` с
анимированной градиентной рамкой — и `MotionLazy`, провайдер, который лениво
подгружает возможности framer-motion (универсальной обёртки появления вроде
`<Animate type="fade-up">` нет):

```tsx
import { AnimateBorder, MotionLazy }
  from '@omnitron-dev/prism';

// Animated gradient border around any content:
<AnimateBorder duration={8}>
  <Card>…</Card>
</AnimateBorder>

// Lazy-load framer-motion once near the app root:
<MotionLazy>
  <App />
</MotionLazy>
```

### `<SvgColor>` {#svgcolor}

<PrismExample example="svg" hydrate="visible" locale="ru" />

Встраивает SVG и применяет цвет через CSS-маску (по умолчанию использует
`currentColor` — можно передать любой CSS-цвет, например токен темы через `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Позволяет перекрашивать иконки без экспорта отдельных копий для каждого цвета.

### Панель настроек — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ru" />

Встроенная панель настроек приложения (режим темы, макет, цветовая палитра).
Оберните приложение в `<SettingsProvider>`, смонтируйте `<SettingsDrawer>` один
раз и открывайте его через хук `useSettingsDrawer` — единого компонента
`<Settings>` с пропсами `open`/`onClose` нет:

```tsx
import { SettingsProvider, SettingsDrawer, useSettingsDrawer }
  from '@omnitron-dev/prism';

function Header() {
  const drawer = useSettingsDrawer();
  return <IconButton onClick={drawer.onOpen}><SettingsIcon /></IconButton>;
}

<SettingsProvider>
  <App />
  <SettingsDrawer />
</SettingsProvider>
```

Состояние хранится в хранилище настроек Prism (`useSettingsStore` из
`@omnitron-dev/prism/state`) и сохраняется в localStorage.

### Журнал изменений — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ru" />

Отображает ленту изменений (единого компонента `<Changelog>` нет — составьте
`<ChangelogTimeline>` из дочерних элементов `<ChangelogEntry>`):

```tsx
import { ChangelogTimeline, ChangelogEntry }
  from '@omnitron-dev/prism';

<ChangelogTimeline>
  <ChangelogEntry version="1.4.0" date="2026-05-16">
    New dashboard — added project overview.
  </ChangelogEntry>
  <ChangelogEntry version="1.3.1" date="2026-05-10">
    Fixed logs — resolved tail buffering.
  </ChangelogEntry>
</ChangelogTimeline>
```

## Доступность во всём каталоге {#accessibility--across-the-catalog}

Каждый интерактивный компонент обеспечивает:

- **Управление фокусом** — `useFocusTrap` в модальных окнах и выдвижных
  панелях, `useReturnFocus` при закрытии.
- **Навигация с клавиатуры** — полноценная поддержка для меню, вкладок,
  пошаговых мастеров, палитры команд и лайтбокса.
- **ARIA-роли** — корректные атрибуты `role` / `aria-*`.
- **Текст для скринридеров** — `<VisuallyHidden>` для кнопок только с иконками
  и индикаторов состояния.
- **Уменьшение движения** — анимации учитывают `prefers-reduced-motion`.

Кнопки, поля ввода и выпадающие списки наследуют базу доступности MUI v9,
которая соответствует WCAG 2.1 AA из коробки.

## Передача `ref` (React 19) {#refs-react-19}

Каждый компонент Prism предоставляет доступ к базовому DOM-элементу через
стандартный проп `ref`. React 19 передаёт `ref` напрямую через пропсы — нет
**никакой обёртки `forwardRef`**, через которую нужно пробрасывать ссылку, и
вызывающему коду также не требуется `React.forwardRef`.

```tsx
import { useRef, useEffect } from 'react';
import { Card } from '@omnitron-dev/prism';

function ScrollIntoViewExample() {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cardRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  return <Card ref={cardRef}>…</Card>;
}
```

Компоненты, предоставляющие императивный дескриптор (handle), добавляют его тип
через поле `ref?: Ref<HandleType>` в интерфейсе своих пропсов — такая же
удобная работа в месте вызова без лишнего шаблонного кода с `useImperativeHandle`
на стороне потребителя.

## Пропсы слотов MUI v9 {#mui-v9-slot-props}

Для компонентов со слотами (`<TextField>`, `<Select>`, `<Autocomplete>`, …) Prism повторно экспортирует API `slotProps` из MUI v9. Устаревшие формы `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` всё ещё работают для обратной совместимости, но выводят предупреждение об устаревании в режиме разработки MUI v9 — переходите на `slotProps={{ input: { … } }}` и аналогичные формы по мере работы с каждым компонентом.

```tsx
// ❌ Legacy (deprecated in MUI v9)
<TextField
  InputProps={{ endAdornment: <PasswordToggle /> }}
  FormHelperTextProps={{ sx: { ml: 0 } }}
/>

// ✅ MUI v9 idiom
<TextField
  slotProps={{
    input: { endAdornment: <PasswordToggle /> },
    formHelperText: { sx: { ml: 0 } },
  }}
/>
```

Такая же миграция применяется к Tabs (`TabIndicatorProps` → `slotProps.indicator`), Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`) и Autocomplete (`componentsProps` → `slotProps`).

## Импорт компонентов {#per-component-subpaths}

Для приведённых ниже элементов управления используйте barrel-экспорт компонентов. В [индексе пакетов](../../reference/api-index.mdx) перечислены выделенные точки входа для более крупных модулей, таких как карта и редактор исследований.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Также экспортируются {#also-exported}

Эти компоненты экспортируются из `@omnitron-dev/prism/components`, но ранее не были здесь описаны. Они приведены с их реальными сигнатурами вместо вымышленных примеров — раньше не хватало самого упоминания об их существовании.

### Списки и макет {#lists-and-layout}

| Компонент | Сигнатура | Что это |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Виртуализированный список на базе `@tanstack/react-virtual`. Измеряет строки по мере монтирования, поэтому **поддерживает переменную высоту**, а строка может раскрываться, не нарушая прокрутку. Функция `getKey` должна быть стабильной — именно она сохраняется при изменении порядка элементов. Задайте `maxHeight`, если родительский контейнер не ограничен по высоте, например внутри Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Оборачивает каждый прямой дочерний элемент в ячейку сетки |
| `ContentRoot` | стилизованный `div` | Типографский контейнер, в который рендерер контента выводит содержимое |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навигация по документу](#doclayout) с необязательной компактной боковой панелью |

### Контент {#content}

| Компонент | Сигнатура | Что это |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | Рендерер Markdown, используемый страницами контента |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Один эмодзи из набора без загрузки всего датасета средства выбора |
| `FlagIcon` | `{ code, … }` | Флаг страны, используемый в `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | Компонент `<Image>`, который отображает резервную иконку при ошибке загрузки источника |

### Обратная связь и оверлеи {#feedback-and-overlays}

| Компонент | Сигнатура | Что это |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Уведомление внутри потока контента, а не на краю страницы. Для ошибок форм смотрите правила в разделе [Формы](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для областей, над которыми нет `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Всплывающее окно, для которого создан хук `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Перекрывающиеся аватары со счётчиком переполнения |

### Графики {#charts}

| Компонент | Сигнатура | Что это |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Строки легенды, которые можно использовать отдельно от графика |
| `ChartLoading` | `{ sx, className, type }` | Скелетон в форме графика |

### Внутренние компоненты навигации {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` и `NavSectionMini` составляют API навигации и описаны выше. Составные части, из которых они собраны — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — экспортируются для случаев, когда проекту требуется структура навигации, не охваченная четырьмя пресетами. Используйте их только в таких ситуациях, поскольку готовые пресеты уже включают поведение для обеспечения доступности.

### В других разделах {#elsewhere}

У компонентов `Map`, `MapMarker`, `MapPointPicker` и `MapCoverageLayer` есть отдельная страница: [Карты](./maps.md). Поля ввода `Field.*` описаны в разделе [Формы](./forms.md).

## Исследовательские документы {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ru" />

`@omnitron-dev/prism/components/research` добавляет конвейер Markdown → типизированный документ → React с сохранением исходного текста. Импортируйте `@omnitron-dev/prism/components/research/styles.css` один раз. Поддерживаются GFM, стабильные Unicode-якоря заголовков, блоки примечаний, вкладки, KaTeX и строгие диаграммы Mermaid. `parseResearchMarkdown(source, documentId)` возвращает дерево документа, оглавление по заголовкам и диагностику; атрибуты узлов сохраняют позиции в исходном тексте.

```tsx
import { ResearchDocument, defineResearchWidget } from '@omnitron-dev/prism/components/research';
import '@omnitron-dev/prism/components/research/styles.css';
import { z } from 'zod';

const props = z.object({ value: z.number().finite() }).strict();
const widgets = {
  quantity: defineResearchWidget(1, input => props.parse(input),
    ({ value }) => <output aria-label="Quantity">{value}</output>),
};
<ResearchDocument source={markdown} documentId="paper-overview" widgets={widgets} contents />;
```

Используйте `$...$` / `$$...$$` для формул, блок кода `mermaid` для диаграмм и блок `prism` с содержимым `{"type":"quantity","version":1,"props":{"value":3}}` для зарегистрированного виджета. `:::note`, `:::warning` и `:::tabs` с вложенными `:::tab{label="..."}` используют синтаксис директив. Пользовательские виджеты — это обычные React-компоненты, принадлежащие хост-приложению, с явной версионированной валидацией пропсов. Исходный текст не может импортировать JavaScript, регистрировать компоненты или предоставлять доступ. Реестры принадлежат каждому документу, а не общему состоянию процесса. `TipTapRenderer` также предоставляет `nodeRenderers` и `inheritRegisteredNodes`; существующие глобальные регистрации продолжают поддерживаться по умолчанию, тогда как `ResearchDocument` отключает наследование.

Сырой HTML и неподдерживаемые конструкции остаются инертными с выдачей диагностики по исходному тексту. Неподдерживаемые движки диаграмм сохраняют свой исходный код; Pintora не интерпретируется как Mermaid. TeX выполняется с отключённым режимом доверия и ограничениями на раскрытие макросов и размер. Исходный текст Mermaid не может изменять конфигурацию рендерера; отрендеренный SVG проходит санитизацию и отображается как изолированное SVG-изображение, сохраняя стили разметки без вставки контролируемого документом CSS на страницу. Активные элементы и ссылки удаляются; граница изображения в браузере отключает выполнение скриптов и загрузку внешних ресурсов. Изменения темы сериализуются. Диаграммы центрируются вплоть до своей естественной ширины и сжимаются до 75% на узких экранах перед появлением горизонтальной прокрутки; пользовательские рендереры могут переиспользовать `diagramMediaStyle(viewBox, fit)` и `useDiagramFontRevision(fontFamily)` из `@omnitron-dev/prism/components/doc-layout`. Передайте `sourceProfile="docusaurus"` при рендеринге контента, использующего явные якоря заголовков `{#id}` и ссылки на фрагменты с пространствами имён. Для рендеринга недоверенных или приватных сообщений `Markdown` из `@omnitron-dev/prism/components/content-renderer` поддерживает `embeddedMedia="text"`, чтобы отображать описания изображений, оставляя обычные ссылки кликабельными. Ограничения на исходный текст, AST, блоки и рёбра ограничивают принимаемый ввод, **а не время выполнения**: Mermaid работает в основном потоке браузера. Принадлежащие хост-приложению виджеты должны самостоятельно соблюдать политики доступности, ресурсов, сети и разрешений хоста. Этот рендерер обеспечивает представление, а не проверку доказательств или предметно-ориентированную семантику доказательств. Хост владеет неизменяемым идентификатором ревизии, проверкой дайджеста, авторизацией и публикацией. Неизвестные или сбойные блоки сохраняют исходный текст вместо того, чтобы маскироваться под успешную проверку.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ru" />

Блочно-ориентированный научный редактор на базе Tiptap/ProseMirror, использующий тот же контракт Markdown, формул, диаграмм и виджетов, что и `ResearchDocument`.

```tsx
import { useRef, useState } from 'react';
import {
  ResearchEditor, type ResearchEditorHandle,
} from '@omnitron-dev/prism/components/research-editor';
import '@omnitron-dev/prism/components/research-editor/styles.css';

function PaperEditor({ edition, source, save }) {
  const editor = useRef<ResearchEditorHandle>(null);
  const [dirty, setDirty] = useState(false);
  return <>
    <ResearchEditor key={edition} ref={editor} initialSource={source}
      maxSourceLength={20000}
      onChange={snapshot => setDirty(snapshot.getSource() !== source)} />
    <button disabled={!dirty} onClick={() => save(editor.current!.getSnapshot().getSource())}>
      Save edition
    </button>
  </>;
}
```

`initialSource` намеренно является начальным значением, а не управляемой строкой при каждом нажатии клавиши. Заменяйте React `key` при загрузке другой редакции или при явном разрешении конфликта. `onChange` получает синхронный неизменяемый `ResearchSnapshot` (`format`, `blocks`, `getSource()`); операция сохранения не ждёт отложенного обновления. Сохраняйте возвращаемый Markdown, а не внутренний JSON ProseMirror. Хост-приложение отвечает за ревизии, авторизацию, запросы на сохранение, конфликты и совместную работу.

| Параметр | Назначение |
| ---- | ------- |
| `initialSource` | Начальный Markdown. Исходный текст сохраняется для неизменённых блоков. |
| `onChange` | Снимок транзакции; храните последний снимок в ссылке (ref), чтобы избежать повторного рендеринга всего приложения. |
| `ref` | `getSnapshot()` и `focus()`. |
| `readOnly` | Блокирует как элементы управления, так и редактируемую область. |
| `maxSourceLength` | Ограничение длины исходного текста в кодовых единицах UTF-16, ограниченное глобальным лимитом парсера исследовательских документов. |
| `labels`, `previewLabels` | Метки элементов управления редактора и общие метки научного предпросмотра. |
| `widgets` | Явный реестр `ResearchWidgets` с областью видимости, ограниченной экземпляром. |
| `insertions` | Дополнительные рецепты блоков `{ id, label, source, keywords? }`, предоставляемые хост-приложением. |
| `blockControls` | Показывать одну контекстную боковую панель блока (по умолчанию `true`). Клавиатурные команды остаются доступными и при скрытии. |
| `className`, `sx` | Настройка оформления, совместимая с темой. |

Введите `/` в пустом абзаце, чтобы открыть палитру вставки. Заголовки, списки, списки задач, код, строчные формулы и обычные таблицы GFM имеют редактируемую структуру. Блочные формулы, диаграммы, зарегистрированные виджеты и неподдерживаемый синтаксис сохраняют исходный текст как атомарные блоки с научным предпросмотром и диалоговым окном исходного кода. Контекстная боковая панель предлагает вставку и меню блока рядом с наведённым или выделенным блоком. Перетаскивайте маркер захвата для изменения порядка; на сенсорных устройствах используйте меню. Сочетание Ctrl/Command + Alt + Up/Down перемещает текущий блок без использования указателя. Все три способа используют транзакции ProseMirror на основе идентификаторов, отклоняют устаревшие идентификаторы и сохраняют курсор внутри перемещённого абзаца. Каждая отдельная операция с блоком является независимым шагом отмены, отделённым от смежного ввода текста. Метки `blockMenu` и `dragBlock` можно локализовать. Для документа монтируется только одна боковая панель; научный контент не копируется во второе редактируемое дерево DOM. Редактирование всего документа и исходного кода блока являются явными операциями. Переключение в `readOnly` закрывает открытые диалоги редактирования и блокирует команды транзакций. Неподдерживаемые объединения ячеек таблиц и операции, превышающие бюджет, отклоняются, а не сглаживаются и не обрезаются молча.

Неизменённые блоки сохраняют исходные переводы строк и синтаксис. Отредактированные поддерживаемые блоки сериализуются с экранированием Markdown. Это **не** гарантия точного побайтового сохранения после каждого редактирования: перенос HTML через буфер обмена может канонизировать обычный Markdown. Атомы формул, непрозрачный научный исходный код и поддерживаемое форматирование сохраняются. Ссылки в стиле определений, выровненные таблицы и неизвестные конструкции остаются блоками исходного текста вместо деструктивной аппроксимации. Сессионные идентификаторы блоков не являются стабильными идентификаторами публикации или цитирования; храните неизменяемый идентификатор редакции и локаторы исходного текста в модели приложения.

Научные предпросмотры активируются вблизи области просмотра. React не перерисовывает родительский документ при каждой транзакции; сериализация неизменённых блоков кэшируется по неизменяемому узлу ProseMirror. Сериализация и структурная валидация всё равно имеют затраты, пропорциональные размеру документа, а представления узлов React также имеют свою стоимость. Измеряйте задержку ввода в браузере отдельно от парсинга или сериализации; гарантии редактирования за константное время или работы с документами произвольного размера не предоставляется.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ru" />

Настраиваемая поверхность React Flow для типизированных отношений знаний. Модель данных не зависит от координат узлов React Flow. Отношение является первоклассным узлом с упорядоченными именованными входными и выходными вхождениями; оно не сглаживается в несвязанные попарные рёбра.

```tsx
import { KnowledgeGraph } from '@omnitron-dev/prism/components/knowledge-graph';
import '@omnitron-dev/prism/components/knowledge-graph/styles.css';

const knowledge = {
  entities: [
    { id: 'premise-a', kind: 'assumption', label: 'A' },
    { id: 'premise-b', kind: 'assumption', label: 'B' },
    { id: 'claim', kind: 'claim', label: 'C' },
  ],
  relations: [{
    id: 'derivation', kind: 'candidate derivation', label: 'Joint premises',
    inputs: [{ entity: 'premise-a', role: 'first' }, { entity: 'premise-b', role: 'second' }],
    outputs: [{ entity: 'claim', role: 'conclusion' }],
  }],
};
<KnowledgeGraph data={knowledge} visibleBudget={300}
  onSelect={selection => inspect(selection)}
  renderDetails={selection => <ObjectDetails selection={selection} />} />;
```

Компонент не сертифицирует отношение. Хост-приложение определяет, представляет ли оно цитирование, гипотезу, вывод или иное отношение. Повторяющиеся участники в разных ролях сохраняются, и циклы допускаются. Валидация входных данных отклоняет дублирующиеся идентификаторы и висячие ссылки. Идентификаторы сущностей и отношений имеют независимые пространства имён.

| Параметр | Назначение |
| ---- | ------- |
| `data` | `KnowledgeGraphData` с сущностями и отношениями. |
| `visibleBudget` | Максимум видимых узлов сущностей и отношений; по умолчанию 300. |
| `labels` | Локализованные элементы управления, инструкции и диагностика. |
| `onSelect` | Выбор сущности или отношения, включая сброс выделения. |
| `layout` | Предоставляемые хост-приложением координаты для `KnowledgeProjection`. |
| `onLayoutChange` | Визуальные координаты после перетаскивания; не является семантическим изменением графа. |
| `renderDetails` | Инспектор хост-приложения для выбранного объекта. |
| `height` | Высота карты, по умолчанию 560px. |
| `edgeLabelGap` | Минимальный зазор в координатах холста между измеренными метками ролей и узлами; по умолчанию 8. |
| `edgeLabelMaxWidth` | Максимальная ширина метки до переноса строк, в единицах холста; по умолчанию 240. |
| `className`, `sx` | Стилизация и интеграция с темой. |

Доступный для поиска индекс и карта разделяют общее выделение. Кнопка разворачивания открывает доступное полноэкранное рабочее пространство, диалоговое окно которого получает своё доступное имя из видимого заголовка графа (`aria-labelledby`), сохраняя при этом выделение и раскладку; клавиша Escape или кнопка сворачивания закрывает диалог и возвращает фокус клавиатуры на кнопку разворачивания (`labels.title`, `labels.expand` и `labels.collapse` локализуют эти элементы управления). Доступные с клавиатуры элементы управления индексом и представление в виде списка служат альтернативой пространственной навигации. Ограниченная окрестность включает отношение только вместе со всеми его конечными точками. Интерфейс явно сообщает об исключённых отношениях. Крупный граф открывается с индекса, из которого пользователь выбирает окрестность; отсутствие ребра в этом представлении не означает отсутствия связи. Передавайте только авторизованные данные: этот бюджет отображения не является контролем доступа, ограничением хранилища или заменой серверной пагинации. Сетка по умолчанию является детерминированной начальной раскладкой, а не причинно-следственным упорядочением. Используйте `entityNodeId` и `relationNodeId` при передаче координат.

Метки ролей используют единый слой измеренного размещения. Каждое упорядоченное вхождение сохраняет свой полный текст и идентификатор, включая повторяющихся участников. Prism измеряет отрендеренный прямоугольник метки, переносит длинные названия ролей и размещает прямоугольники свободно от других меток и узлов. Смещённые метки имеют пунктирную выносную линию к середине собственного пути. Размещение является детерминированным для измеренной геометрии; оно не претендует на глобально минимальную раскладку и не кодирует семантический приоритет через положение.

Компонент пересчитывает размещение при изменении путей, текста, шрифтов или размеров узлов. Панорамирование и масштабирование трансформируют ту же мировую геометрию. Кнопка вписывания в экран учитывает метки за пределами границ узлов; последующие правки сохраняют текущую область просмотра пользователя. Все включённые рёбра остаются смонтированными, чтобы отсечение по области просмотра не могло незаметно отбрасывать роли или менять их размещение. `visibleBudget` по-прежнему ограничивает допущенную проекцию инцидентности. Выберите линию, чтобы изучить её отношение и полный упорядоченный список портов; доступный для поиска индекс остаётся клавиатурной альтернативой.

### Выбор движков и область применения {#engine-choices-and-scope}

Научный редактор расширяет существующий стек Tiptap/ProseMirror, избегая второй несовместимой модели документа. BlockNote предоставляет готовый блочный интерфейс поверх ProseMirror; Lexical предлагает другую систему состояния редактора и плагинов; Slate/Plate, Milkdown, Editor.js и Quill предлагают иные контракты интеграции. Ни один из них не является автоматически быстрее для этой рабочей нагрузки. Выбранный путь сохраняет принадлежащий хост-приложению дизайн MUI из Prism, сохранение Markdown и научный рендеринг в рамках единого контракта. [Руководство по производительности](https://tiptap.dev/docs/guides/performance) Tiptap легло в основу подписок на транзакции и изолированного рендеринга React.

React Flow используется для инспектируемых интерактивных диаграмм отношений. Его [руководство по производительности](https://reactflow.dev/learn/advanced-use/performance) определяет использование стабильных компонентов узлов, мемоизированных проекций и ограниченных представлений. Рендереры на Canvas или WebGL, такие как Cytoscape или Sigma, остаются возможными вариантами на уровне хост-приложения для агрегированных обзоров после измерения реального масштаба. Текущий компонент не является неограниченным холстом на миллион узлов или движком семантического логического вывода. Оба компонента поддерживают принадлежащие приложению метки, данные, политики и реестры расширений; ни один из них не требует конкретного доменного бэкенда.

Научный редактор Prism является независимо реализованным интерфейсом поверх открытого ядра Tiptap/ProseMirror. Он не включает платный шаблон Tiptap Notion. Стиль взаимодействия с блоками не является форматом хранения или моделью доказательств. Совместная работа в реальном времени, долговечные идентификаторы блоков, офлайн-черновики, доменно-специфические семантические команды и проверка доказательств требуют явных протоколов со стороны хост-приложения и не подразумеваются наличием блочных элементов управления. Набор приёмочных браузерных тестов охватывает реальное перетаскивание, перемещение с клавиатуры, узкие тёмные макеты, доступность и точные сериализованные снимки исходного текста. Отдельный тест ввода текста на 2000 блоках фиксирует задержки от beforeinput до кадра анимации; это локальные диагностические измерения, а не полевой показатель INP и не заявление о самом быстром редакторе.

## Выборочный импорт компонентов {#opt-in-component-imports}

Console импортирует свои компоненты через выделенные точки входа пакета. В опубликованной сборке каждая точка входа содержит как JavaScript, так и объявления типов, поэтому приложения могут использовать навигацию, компоненты обратной связи и таблицы данных без загрузки карт или редакторов форматированного текста.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Следующие группы компонентов можно импортировать независимо:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

Используйте `@omnitron-dev/prism/core` для `PrismProvider` и его базовых хуков, `@omnitron-dev/prism/layouts` для композиции макетов, `@omnitron-dev/prism/state` для хранилищ и `@omnitron-dev/prism/auth` для защит (guards). Карты и редакторы сохраняют свои существующие явные подпути и могут загружаться только на тех маршрутах, где они необходимы. Корневой индексный модуль (barrel) остаётся совместимым, но выборочный импорт даёт потребителю более точный контроль над графом зависимостей.

## Смотрите также {#see-also}

- [Блоки](./blocks.md) — полностраничные композиции, построенные из компонентов
- [Макеты](./layouts.md) — компоненты оболочки
- [Формы](./forms.md) — `<Field>` + формы на основе схем
- [Каталог хуков](./hooks-catalog.md) — более 25 React-хуков
- [Тема](./theme.md) — цвета, типографика, тёмный режим
