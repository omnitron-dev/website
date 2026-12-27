---
sidebar_position: 2
id: "ru/frontend/prism/components"
slug: "/ru/docs/frontend/prism/components"
title: "Каталог компонентов"
description: "Покомпонентный справочник по виджетам в Prism."
locale: "ru"
canonicalId: "frontend/prism/components"
canonicalSha256: "ad7d30b82411651b"
---

# Каталог компонентов {#components-catalog}

Выберите задачу, попробуйте пример и откройте **Исходный код**, чтобы изучить код на TypeScript.
Справочник остаётся доступным при отключённом JavaScript.

| Задача | Перейти к разделу |
| --- | --- |
| Объяснить ошибку или показать прогресс | [Статус и обратная связь](#status--feedback) |
| Предложить перезагрузку без потери черновика | [Уведомления об обновлениях](#update-notices) |
| Представить записи | [Отображение данных](#data-display) |
| Переходить между экранами | [Навигация](#navigation) |
| Собрать ввод пользователя | [Формы](#input--form) |
| Организовать страницу | [Утилиты компоновки](#layout--utility) или [макеты страниц](./layouts.md) |
| Собрать рабочее пространство для документов | [Макет документа](#doclayout) или [рабочие пространства исследований](./research.md) |

Используйте [блоки](./blocks.md) для готовых разделов экрана.
Проверьте [импорт](#per-component-subpaths) и [работу с клавиатурой](#accessibility--across-the-catalog)
перед интеграцией компонента.

## Статус и обратная связь {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Этот пример изначально находится в корректном состоянии. Выберите **Показать ошибку валидации**, чтобы посмотреть
`FormAlert`; текст сообщения относится к этому примеру.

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

| Свойство | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Задаёт иконку и цвет |
| `title` | `ReactNode` | — | Жирная первая строка |
| `onClose` | `() => void` | — | Отображает кнопку закрытия |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Визуальный акцент |
| `icon` | `ReactNode \| false` | (вычисляется) | Переопределение (или `false`, чтобы скрыть) |
| `closable` | `boolean` | `false` | Показать кнопку закрытия |

**`<FormAlert>`** — это канонический компонент для **встроенных** ошибок
форм; всплывающие уведомления (toast/snackbar) предназначены для кратковременных фоновых
событий. По умолчанию используется `severity="error"`; передавайте сообщение как
**children** (свойства `error` нет). Используйте в паре с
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

Оставляйте редактор смонтированным при появлении новой сборки. Создайте один монитор на
приложение и отрендерьте его уведомление над маршрутизатором. Функция чтения относится к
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

Приведённая выше функция чтения сравнивает только идентификаторы сборок. Для технического обслуживания используйте доверенную
конечную точку статуса, которая явно разрешает или снимает блокировку. Решите, как
отображать каждое состояние, прежде чем включать блокирующий ответ.

| Снимок состояния | Что видит пользователь | Когда меняется |
| --- | --- | --- |
| `current` | Уведомление не отображается | Также является начальным снимком на сервере до первого чтения. |
| `scheduled` | Неблокирующее объявление | Необязательное поле `checkAt` в миллисекундах эпохи запрашивает повторное чтение. Его наступление само по себе не может включить блокировку. |
| `holding` | Модальное окно с обязательным `title` | Подтверждённый статус или вызов `updates.hold(data)` после аутентифицированного отказа по причине техобслуживания. |
| `unconfirmed` | Блокирующее уведомление остаётся открытым | Во время блокировки чтение завершилось ошибкой или пропало соединение. Предложите `updates.refresh()`. |
| `available` / `load-error` | Неблокирующее уведомление с заданным вами действием | Обнаружена другая сборка или ошибка предзагрузки Vite. Сама по себе ошибка загрузки ресурса не доказывает наличие обновления. |

`useUpdateMonitor` запускает и освобождает наблюдатель вместе со своим компонентом.
Интервалы по умолчанию составляют 60 секунд в обычном режиме и 5 секунд при блокировке.
Тайм-аут чтения — 5 секунд. Скрытые или находящиеся в офлайне вкладки приостанавливают опрос и
выполняют повторную проверку при возврате. Одна лишь ошибка чтения не может снять блокировку. Оставляйте
форму смонтированной за модальным окном. Нажатие Escape и клик по фону не могут закрыть
его. Монитор никогда не перезагружает вкладку и не повторяет пользовательскую операцию.
Посмотрите, как [Console обрабатывает сбой маршрута](../../omnitron/console.md#publishing-console-updates).

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="ru" />

Временные глобальные уведомления. Монтируется один раз через `<PrismProvider>`;
вызывается из любого места:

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

| Свойство | Тип | По умолчанию |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (мс) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` также предоставляет сокращённые методы `success` / `error` / `warning` /
`info` / `close`. Максимальное количество уведомлений в стеке задаётся на
уровне провайдера (`maxSnackbars`).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ru" />

`<ConfirmDialog>` — контролируемый компонент: передавайте `open` /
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

`onConfirm` может быть асинхронным — передайте `loading`, чтобы показывать спиннер
до завершения операции. Также экспортируется готовый пресет `<DeleteDialog>`.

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

Стандартная подсказка MUI с интеграцией темы Prism. Оборачивайте
один дочерний элемент (не фрагмент).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="ru" />

Полноэкранная полоса загрузки — обычно используется как запасное представление (fallback) для Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Передайте `portal`, чтобы рендерить через портал, или переопределите
индикатор прогресса с помощью `slots.progress` / `slotProps.progress`.
Также экспортируются `SplashScreen` (брендированный полноэкранный экран) и `Spinner` (встроенный индикатор).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="ru" />

Анимированная заглушка на время загрузки данных.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` оборачивает Skeleton из MUI (`variant`: `text` /
`circular` / `rectangular`). Для составных заглушек используйте
специализированные экспорты `<CardSkeleton>` и `<TableSkeleton>`.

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

Оба свойства — `illustration` и `icon` — принимают `ReactNode` (встроенных
именованных иллюстраций нет). `icon` отображается внутри
круглой цветной обёртки; `illustration` выводится как есть.
`SearchEmptyContent` и `LoadingEmptyContent` — это готовые
варианты.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="ru" />

`fallback` получает один объект `FallbackProps`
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
обработчиков событий — они обрабатываются глобальными обработчиками ошибок window.
Опустите `fallback`, чтобы использовать встроенный экран ошибки (с подробностями стека
в режиме разработки).

Разместите границу ошибок маршрута вокруг outlet и держите постоянные редакторы
за её пределами. Если новое значение `resetKeys` вызывает сбой, граница
показывает fallback один раз. Последующее изменение ключей сбрасывает
уже отображённый fallback. Это предотвращает повторную попытку открыть сбойный маршрут во время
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

`CountdownRing` ведёт обратный отсчёт до **крайнего срока** (`Date` или
строка ISO), а не в течение заданной длительности: он переживает повторное монтирование и
уход вкладки в фоновый режим — обе ситуации, в которых обычный таймер длительности ошибается.
`totalMs` служит лишь знаменателем для заполненной доли: если опустить его,
кольцо начинается заполненным. Оно переключается на `warningColor`, если остаётся меньше
`warningThresholdMs`, и на `expiredColor` после истечения срока.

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

Компонент `StatCard` принимает `label` и `value` (оба обязательные), а также
`change` (процентное изменение, отображаемое с направлением), `icon`,
`color`, `subtitle` и `loading`. Он расширяет
`Omit<CardProps, 'children'>`, поэтому `title` является допустимым пропом,
унаследованным от `Card`, но это *заголовок карточки*, а не
показатель. Плитка, которой переданы `title` и `total`, отобразит заголовок с
пустым показателем под ним, поэтому ошибочная пара на первый взгляд
не выглядит сломанной.

| Проп | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Визуальный вес |
| `title` | `ReactNode` | — | Заголовок шапки карточки |
| `subheader` | `ReactNode` | — | Подзаголовок шапки карточки |
| `headerAction` | `ReactNode` | — | Слот в правом верхнем углу шапки |
| `actions` | `ReactNode` | — | Строка действий в нижней части |
| `disablePadding` | `boolean` | `false` | Убрать внутренние отступы содержимого |

Card расширяет `Card` из MUI, поэтому пропы MUI (`onClick`, `elevation`,
`sx`, …) передаются напрямую. Также экспортируются `CardSection` и `StatCard`.
Карточки обычно размещают внутри `<Grid>` — сам `<Card>`
не отвечает за раскладку.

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

| Проп | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | URL изображения; резервный вариант — инициалы |
| `name` | `string` | — | Используется для инициалов и alt-текста |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Точка-индикатор статуса |
| `badge` | `ReactNode` | — | Значок в углу (например, счётчик) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Резервный вариант **детерминирован**: одно и то же имя всегда даёт
один и тот же цвет и инициалы, поэтому пользователей легко узнавать
визуально даже без фотографий.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ru" />

`<Badge>` оборачивает Badge из MUI (используйте `badgeContent` / `variant="dot"`).
Для наложения счётчика удобнее вспомогательный компонент `<CountBadge>`
(с пропами `count` / `max`); `<StatusDot>` отображает отдельную
точку статуса:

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

`max` ограничивает отображаемое значение, добавляя суффикс `+` (`99+`);
`variant="dot"` показывает цветную точку без числа.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ru" />

Низкоуровневая таблица. Для большинства таблиц в приложении лучше использовать
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) или
`<AdminDataTable>` (реэкспортируется из `components/admin-filters`),
которые добавляют фильтрацию, сортировку, пагинацию и действия над строками.

`<Table>` управляется через конфигурацию — передавайте `columns` и `data`
(это не композиция из `<TableRow>` / `<TableCell>` в стиле MUI):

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

Начиная с Prism 0.4.13, задавайте `rowHeader: true` для столбца, который идентифицирует каждую запись. Его ячейки становятся нативными заголовками строк, благодаря чему программа чтения с экрана может назвать запись при чтении значения в другом столбце.
Компонент также поддерживает пропы `selectable`, `sortable`, `paginated`
и `loading` (см. `TableProps`). И `Table`, и `AdminDataTable` используют
ограниченный по размеру, доступный для фокуса с клавиатуры `TableViewport` с локализуемым `scrollLabel`.
Пагинация остаётся за пределами области прокрутки и подстраивается под ширину контейнера;
`maxHeight` ограничивает высоту области строк. Закреплённые ячейки заголовка используют непрозрачную поверхность темы.
Строки с `onRowClick` срабатывают на Enter и пробел, когда фокус находится на самой строке;
события клавиатуры от вложенных элементов управления сохраняют исходное поведение.

Для читаемой ширины столбцов используйте `TableColumn.minWidth` или `sx` таблицы.
`AdminDataTable` принимает `minWidth` для всей таблицы и `ColumnDef.minWidth` для
отдельных столбцов. Для составной таблицы MUI используйте ту же область просмотра напрямую:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Оставляйте пагинацию за пределами `TableViewport`. Этот компонент предоставляет только область прокрутки, а не данные строк, сортировку или вторую реализацию пагинации.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="ru" />

Обёртка над ApexCharts с настройками по умолчанию, учитывающими тему.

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

`useChart` объединяет ваши переопределения с настройками по умолчанию в теме Prism
(цвета, линии сетки, всплывающие подсказки, шрифты). Всегда используйте его
вместо передачи необработанных параметров ApexCharts — это сохраняет единообразие
оформления.

Отдельная точка входа `components/chart` позволяет не включать графики в основной
barrel-файл компонентов приложения. Библиотека построения графиков загружается лениво.
Числовые значения высоты резервируют место под график на время загрузки; обёртка
может сжиматься внутри flex/grid-областей. Всплывающие подсказки и легенды наследуют
активную тему, включая пользовательские префиксы CSS-переменных.
`prefers-reduced-motion` отключает анимации, даже если вызывающий код включает их явно.

Для эксплуатационных временных рядов используйте прямые линии, явные единицы измерения
и метки локального времени или UTC. `{ x, y: null }` обозначает пропущенные измерения;
не подставляйте ноль и не соединяйте длинные разрывы. Предусмотрите доступное имя
(`role="img"`, `aria-label`) и табличную альтернативу, когда важны точные значения.
Элементы управления выбором должны быть обычными кнопками с поддержкой клавиатуры
за пределами изображения. `ChartLegends` переносит длинные подписи на несколько строк.

Поддерживаемые значения `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Типа `column` нет — используйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="ru" />

Слайды передаются как **дочерние элементы** (а не через проп-массив `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Проп | Тип | По умолчанию |
| ---- | ---- | ------- |
| `children` | `ReactNode` (слайды) | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number` (мс) | — |
| `pauseOnHover` | `boolean` | `false` |
| `loop` | `boolean` | `false` |
| `dots` | `boolean` | `false` |
| `arrows` | `boolean` | `false` |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | — |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="ru" />

Управляйте состоянием открытия и текущего индекса с помощью `useLightbox`,
а затем передайте результат `getLightboxProps()` через спред в `<Lightbox>`
(который принимает массив `slides`). Пропа `controller` нет:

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

Навигация с клавиатуры (стрелки, Esc), управление масштабом, миниатюры,
счётчик и необязательные кнопки скачивания и «Поделиться».

### Выбор точки на карте {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="ru" />

Выберите точку на локальном слое GeoJSON, перемещайте карту или сбросьте выбор. Пример работает со встроенным в пакет воркером карты и собственными данными.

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
резервный вариант при ошибке (URL в `fallbackSrc` или ReactNode в `fallback`),
ленивую загрузку по умолчанию (отключается через `disableLazy`) и
необязательный `placeholder` на время загрузки. (Проп называется `ratio`, а не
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

Каждый тег имеет вид `{ id, name, slug, postCount, … }`; облако масштабирует
теги пропорционально `postCount`. При `variant="list"` вместо облака выводится
ранжированный список. Обработчик `onTagClick` получает полный объект тега.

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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Цепочка навигации («хлебные крошки») |
| `heading` | `string` | — | Заголовок страницы над цепочкой |
| `activeLast` | `boolean` | `false` | Оставляет последний элемент кликабельным |
| `backHref` | `string` | — | Отображает стрелку «назад» перед заголовком |
| `action` | `ReactNode` | — | Слот для действия справа |
| `linkComponent` | `ElementType` | — | Компонент маршрутизатора `Link` для клиентской навигации |

Передайте `linkComponent` (например, `Link` из react-router), чтобы переходы по «хлебным крошкам» выполнялись на стороне клиента. Задайте родительским элементам реальные адреса, а текущую страницу оставьте без `href`. Текущая страница объявляется с помощью `aria-current="page"`. На этом сайте применяется исправление Prism, благодаря которому оба уровня остаются читаемыми в активной теме ещё до гидратации.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ru" />

Выпадающее меню. Используется в паре с `<IconButton>` или любым другим триггером:

`<Menu>` управляется конфигурацией — передайте `items` (массив `MenuItemDef[]`), а состоянием открытия и привязки управляйте с помощью хука `useMenu`. Дочерних компонентов `<MenuItem>` / `<MenuDivider>` здесь нет:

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

Структура элемента: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Для контекстных меню по правому клику также экспортируется вариант `<ContextMenu>`.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ru" />

Многоколоночное выпадающее меню для сайтов с глубокой структурой навигации. Оно управляется конфигурацией — передайте массив `data` (дочернего компонента `<MegaMenuColumn>` здесь нет). Используйте `MegaMenu` (автоматический выбор) или явные варианты `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Компактные карточки для навигационных разделов. `<NavCard>` выполняет переход через `to` + `linkComponent` (не `href`); `icon` имеет тип `ReactNode`. `<NavCardGrid>` автоматически переносит карточки по строкам на основе `minTileWidth` (а не по фиксированному количеству колонок `columns`):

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

Конструктор боковой навигации. `<DashboardLayout>` использует его внутри себя; вы также можете применять его самостоятельно:

Управляется свойством `data` — массивом разделов, каждый из которых содержит необязательный заголовок `subheader` и массив `items` (активное состояние определяется по маршрутизатору автоматически):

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

Индикатор загрузки в верхней части страницы — отображается во время переходов между маршрутами. Передайте ему текущие `pathname` (и при необходимости `search`) из маршрутизатора; индикатор завершает прогресс при их изменении:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (по умолчанию 100 мс) предотвращает мерцание при быстрых переходах.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="ru" />

`<Stepper>` управляется конфигурацией — передайте массив `steps` (отдельного компонента `<Step>` здесь нет):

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

По умолчанию отображается горизонтально; передайте `orientation="vertical"` для бокового расположения шагов. `StepperActions` + `useStepper` обеспечивают логику переходов «далее», «назад» и сброса.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ru" />

Отдельного компонента `<Tab>` здесь нет. Либо передайте массив `tabs` из объектов `{ value, label, content }`, либо скомпонуйте дочерние элементы `<TabPanel>` — `<Tabs>` строит полосу вкладок на основе `value` / `label` каждой панели и отображает активную из них. `onChange` получает новое значение напрямую.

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

Хук `useTabs` управляет состоянием активного значения за вас, когда оно нужно вне компонента.

Неуправляемые вкладки выбирают доступный элемент. Если отключены все элементы, активной панели нет. Для предпросмотра только для чтения или представления, ожидающего гидратации, храните выбор в управляемом состоянии `value` и `onChange`. Выбранное содержимое остаётся читаемым, пока `disabled` блокирует ввод; при последующем включении вкладок этот выбор сохраняется.

Чтобы сделать отдельные вкладки закрываемыми, задайте `closable: true` для каждого элемента и передайте `onClose(value)`. Значок закрытия является частью самой вкладки, а клавиша **Delete** запрашивает закрытие, когда вкладка находится в фокусе. Нажатие на закрытие не делает неактивную вкладку выбранной. `closeDisabled` приостанавливает возможность закрытия, оставляя переключение доступным; `closeLabel` задаёт локализованное имя для средств доступности. Те же параметры работают и на дочерних элементах `TabPanel`. Закрытие — это запрос: вызывающий код отвечает за подтверждение и удаление, а в управляемом режиме — также за выбор. После удаления фокус переходит к следующей доступной вкладке, либо к предыдущей при закрытии последней. Когда все вкладки удалены, вызывающему коду следует перевести фокус на элемент создания новой вкладки или другое логически следующее действие. По умолчанию вкладки остаются незакрываемыми.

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

Оберните содержимое в `<ScrollSpyProvider>`, отметьте каждую отслеживаемую область с помощью `<ScrollSpySection id="…">` и считывайте находящийся в области видимости раздел из хука `useScrollSpy()` (`activeId`), чтобы управлять собственной навигацией. Универсального навигационного виджета `<ScrollSpy items={…}>` здесь нет:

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

Отслеживает, какой раздел находится в области видимости, через `activeId`. Используется на страницах документации.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ru" />

Прокручивает окно обратно к началу при каждом изменении маршрута — передайте текущее значение `pathname` из маршрутизатора:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Этот компонент сбрасывает прокрутку при навигации — это не плавающая кнопка «наверх». Для неё используйте хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="ru" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кроссбраузерная стилизация нативной прокрутки. При использовании точного указателя ползунок прозрачен в состоянии покоя и появляется при наведении на контейнер или при фокусе клавиатуры внутри него. Видимость не изменяет размер области прокрутки. Сенсорный ввод и режим принудительных цветов (forced-colors) сохраняют видимость нативных элементов управления.

Значение `autoHide` по умолчанию — `true`; задайте `autoHide={false}`, чтобы ползунок оставался видимым постоянно. `hideScrollbar` по-прежнему явно скрывает полосу прокрутки, сохраняя саму прокрутку. Общие базовые стили CSS обеспечивают такое же поведение для вложенных областей с переполнением.

## Ввод и формы {#input--form}

### `Field` (пространство имён: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="ru" />

`Field` — это **пространство имён** для полей ввода, интегрированных с react-hook-form: вы используете `<Field.Text>`, `<Field.Select>`, `<Field.Number>` и т. д., а не единый полиморфный элемент `<Field>`. Каждое поле считывает данные из окружающего `FormProvider` библиотеки react-hook-form по значению `name`:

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

Среди доступных участников есть `Field.Text`, `Field.Select`, `Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`, `Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`, `Field.Slider`, `Field.DatePicker`, `Field.TimePicker`, `Field.DateTimePicker`, `Field.Code`, `Field.Upload`, `Field.Phone`, `Field.CountrySelect`, `Field.Editor` и другие.

Каждое текстовое поле расширяет свойства `TextField` из MUI следующими параметрами:

| Свойство | Тип | Примечания |
| ---- | ---- | ----- |
| `name` | `string` | Соответствует полю react-hook-form (обязательно) |
| `rules` | `RegisterOptions` | Правила валидации react-hook-form для отдельного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Наследуются от MUI `TextField` |

Если обернуть форму в [`<SchemaProvider>`](./forms.md), сообщения схемы Zod передаются в поля (с учётом i18n); параметр `rules` переопределяет их для конкретного поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ru" />

Небольшой значок статуса или категории (не HTML-элемент формы `<label>`). Используйте `color` и `variant` для индикаторов статуса; `StatusLabel` и `BooleanLabel` — готовые пресеты:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Изолированная точка входа — `@omnitron-dev/prism/components/label`. Доступны варианты `soft` (по умолчанию), `filled`, `outlined` и `inverted`. Цветные метки варианта `soft` оценивают контрастность относительно своей полупрозрачной заливки, наложенной на поверхность paper темы, а не только относительно цвета самой поверхности paper. Они подбирают оттенок с контрастностью не менее 4.5:1 для мелкого текста, при необходимости используя расширенную тональную шкалу Prism. Это также учитывает пресеты с инвертированными тональными ролями в тёмной теме. Метки `inverted` используют для сравнения свою белую поверхность.

Цвета остаются привязанными к CSS-переменным темы и пользовательскому префиксу. Обычные палитры MUI без подходящего оттенка, а также фирменные цвета, которые могут быть вычислены только в браузере, переключаются на семантический цвет текста. Свойство `sx` может переопределять оформление; при изменении фона или цвета текста проверяйте итоговую контрастность. Всегда дублируйте цвет текстовым обозначением состояния и используйте читаемые размеры текста внутри масштабируемых визуализаций.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="ru" />

Поле поиска с задержкой ввода (debounce) и кнопкой очистки:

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

Когда `debounce > 0`, обработчик `onChange` вызывается через указанное количество миллисекунд после того, как пользователь перестанет вводить текст (он получает исходную строку) — это избавляет вас от необходимости подключать `useDebouncedValue` в каждом месте вызова. Кнопка очистки встроена. Атрибут `aria-label` задаёт имя поля независимо от его подсказки (placeholder), а `clearTooltip` задаёт подпись кнопки очистки.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ru" />

`<DateRangePicker>` — это диалоговое окно, управляемое хуком `useDateRangePicker`: передайте в него возвращаемый объект хука через spread-оператор (даты представлены значениями Day.js):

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

Параметр `variant` принимает значение `'input'` (по умолчанию) или `'calendar'`; передайте `translations` для локализации диалогового окна. Также экспортируется `<DateRangeInput>` (встроенная форма с двумя полями).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ru" />

Для ввода длительности (TTL, таймауты). Значение представляет собой длительность **в секундах** (`null` означает постоянный или бессрочный режим):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` получает значение типа `number | null` (в секундах). Передайте `labels`, чтобы локализовать названия единиц измерения.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ru" />

Выпадающий список стран по стандарту ISO 3166 с флагами и поиском. Компонент **не содержит встроенных ресурсов** — потребитель сам передаёт список `options` (и при необходимости функцию `getFlagSrc` для получения пути к флагу); Prism не включает данные о странах в сборку:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значение и передаваемый в обработчик аргумент — строчный код страны по стандарту ISO 3166-1 alpha-2.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ru" />

Редактор форматированного текста на базе TipTap и компонент отображения в режиме только для чтения. Свойство `toolbar` принимает **пресет** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) либо явную конфигурацию `{ items: [...] }` — не передавайте обычный массив:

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

Изменения передаются синхронно при транзакции редактора; ресурсоёмкое сохранение или предпросмотр откладывайте (debounce) на стороне хоста, а не в основном черновике.

Формат хранения — JSON-документ TipTap: он переносим между режимами редактирования и просмотра, индексируется для полнотекстового поиска и безопаснее сырого HTML. (Компонент отображения экспортируется как `TipTapRenderer` — обратите внимание на заглавную букву T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ru" />

Используйте отдельную точку входа для отображения сохранённых документов TipTap, Markdown или HTML. Если содержимое включает подсвеченный код, импортируйте таблицу стилей один раз в точке входа приложения. Компонент выбирает формат на основе переданных данных.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Свойства: `content`, `compact`, `className`, `sx`, `markdownComponents` и `routerLinkComponent` (передайте совместимый с роутером компонент `Link`, чтобы внутренние ссылки обрабатывались на стороне клиента).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ru" />

Палитра команд в стиле `Cmd+K`. Она самостоятельно управляет состоянием открытия через `triggerKey` (по умолчанию `'k'` в сочетании с системной клавишей-модификатором) — достаточно передать `actions`:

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

Каждое действие имеет структуру `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`. Поддерживается нечёткий поиск по заголовку и ключевым словам, навигация стрелками и выбор клавишей Enter; Esc закрывает палитру. Для управляемого режима передайте `open` и `onOpenChange`.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ru" />

Панель фильтров над административными таблицами — поддерживает типы `search`, `select`, `multi-select`, `date-range`, `boolean` и `number-range`. Состояние централизовано: опишите `filters` (массив `FilterConfig[]`), храните единый объект `values` и обновляйте его через один обработчик `onChange`:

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

Каждый фильтр задаётся как `{ key, type, label, options?, … }`. Модуль также экспортирует `AdminDataTable`, `StatusChip` и `AmountCell` для интерфейсов административных таблиц. (Экспорта `<AdminFilters>` и встроенного сохранения представлений нет.) Элементы управления переносятся на новую строку в пределах доступной ширины. Фильтр типа `search` расширяется, занимая свободное пространство; элементы выбора и диапазонов сжимаются прежде, чем успеют выйти за границы контейнера. Используйте на панели одно поле поиска с задержкой ввода.

Диапазоны дат сохраняются в полях `<key>From` и `<key>To`, числовые диапазоны — в `<key>Min` и `<key>Max`. При обновлении диапазона дат обе границы передаются в одном вызове `onChange`, сохраняя значения остальных фильтров. Неполный диапазон, включая числовой ноль, считается активным и может быть сброшен. Обработчик `onReset` позволяет хосту восстановить собственные значения по умолчанию.

## Макет и утилиты {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="ru" />

Боковая панель — слева, справа, сверху или снизу:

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

Используйте `width` для привязки слева или справа и `height` — сверху или снизу (предустановленного свойства `size` нет). Варианты задаются через свойство `variant`:
- `temporary` (по умолчанию) — отображается поверх содержимого и закрывается по клику на подложку
- `persistent` — сдвигает содержимое
- `permanent` — всегда видна

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ru" />

Обёртка содержимого с вертикальной раскладкой (согласованный отступ `gap` между секциями и необязательный параметр `fill`). Она **не** отрисовывает заголовок или хлебные крошки — добавьте `<Breadcrumbs>` и заголовок над ней либо используйте макет страницы. Для хлебных крошек применяйте отдельный компонент `<Breadcrumbs>` (описанный выше):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ru" />

Используйте `DocSidebar` для списка страниц и `DocSectionNav` для заголовков внутри текущей страницы. Задавайте каждой странице стабильный идентификатор и `href`, чтобы её можно было открыть в другой вкладке. Передайте идентификатор текущей страницы в `activeId`. Для раздела, который только группирует темы, укажите `children` и опустите `href`.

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

#### Восстановление текущей страницы перед активацией {#sidebar-position}

В статическом макете Lumen компонент `DocSidebar` автоматически регистрирует инициализатор для текущей страницы. Пользовательское оглавление может использовать то же поведение. Разместите его корневой элемент **внутри** прокручиваемого `nav` или `aside`. Используйте стабильные заголовок и идентификатор первого элемента как на сервере, так и на клиенте.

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

Lumen собирает по одному инициализатору на документ. Он учитывает фокус клавиатуры, фрагментные якоря внутри боковой панели и ручную прокрутку читателя. Серверный хук возвращает пустой объект при отсутствии собирающего рендерера или при отключении функции. При отключённых скриптах ссылка на текущую страницу остаётся отмеченной и рабочей.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ru" />

Компонент `<Accordion>` управляется конфигурацией — передайте массив `items` (дочернего компонента `<Accordion.Item>` нет). По умолчанию одновременно открыта одна панель; передайте `multiple`, чтобы разрешить открытие нескольких:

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

Структура элемента: `{ id, title, subtitle?, content, icon?, disabled? }`. Также экспортируется удобная обёртка `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ru" />

Модуль `animate` экспортирует `AnimateBorder` — контейнер `Box` с анимированной градиентной рамкой — и `MotionLazy`, провайдер, который лениво загружает возможности framer-motion (универсальной обёртки появления вроде `<Animate type="fade-up">` нет):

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

Встраивает SVG и применяет цвет через CSS-маску (по умолчанию используется `currentColor` — передайте любой CSS-цвет, например токен темы через `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Позволяет окрашивать иконки без экспорта отдельных копий для каждого цвета.

### Панель настроек — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ru" />

Встроенная панель настроек приложения (режим темы, макет, цветовая палитра). Оберните приложение в `<SettingsProvider>`, смонтируйте `<SettingsDrawer>` один раз и открывайте панель с помощью хука `useSettingsDrawer` — единого компонента `<Settings>` со свойствами `open`/`onClose` нет:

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

Состояние хранится в хранилище настроек Prism (`useSettingsStore` из `@omnitron-dev/prism/state`) и сохраняется в localStorage.

### Журнал изменений — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ru" />

Отображает ленту изменений (единого компонента `<Changelog>` нет — соберите `<ChangelogTimeline>` из дочерних элементов `<ChangelogEntry>`):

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

## Доступность — по всему каталогу {#accessibility--across-the-catalog}

В каждом интерактивном компоненте предусмотрены:

- **Управление фокусом** — `useFocusTrap` в модальных окнах и выдвижных панелях, `useReturnFocus` при закрытии.
- **Навигация с клавиатуры** — полноценная поддержка для меню, вкладок, пошаговых индикаторов, палитры команд и просмотрщика изображений.
- **Роли ARIA** — корректные атрибуты `role` / `aria-*`.
- **Текст для программ чтения с экрана** — `<VisuallyHidden>` для кнопок только с иконками и индикаторов состояния.
- **Сниженная анимация** — анимации учитывают настройку `prefers-reduced-motion`.

Кнопки, поля ввода и выпадающие списки наследуют основу доступности MUI v9, которая из коробки соответствует стандарту WCAG 2.1 AA.

## Ссылки Ref (React 19) {#refs-react-19}

Каждый компонент Prism предоставляет доступ к своему базовому DOM-элементу через стандартное свойство `ref`. React 19 передаёт `ref` напрямую через props — **обёртка `forwardRef` отсутствует**, и на стороне потребителя вызывать `React.forwardRef` также не требуется.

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

Компоненты, предоставляющие императивный обработчик (handle), указывают его тип в поле `ref?: Ref<HandleType>` интерфейса своих свойств — такой же удобный синтаксис вызова без лишнего шаблонного кода `useImperativeHandle` на стороне потребителя.

## Пропы слотов MUI v9 {#mui-v9-slot-props}

Для компонентов со слотами (`<TextField>`, `<Select>`, `<Autocomplete>`, …) Prism повторно экспортирует API `slotProps` из MUI v9. Устаревшие формы `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` по-прежнему работают для обратной совместимости, однако в режиме разработки MUI v9 они выводят предупреждение об устаревании — при изменении каждого потребителя переходите на `slotProps={{ input: { … } }}` и аналогичные записи.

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

Та же миграция относится к Tabs (`TabIndicatorProps` → `slotProps.indicator`), Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`) и Autocomplete (`componentsProps` → `slotProps`).

## Импорт компонентов {#per-component-subpaths}

Для приведённых ниже элементов управления используйте общий реэкспорт компонентов. В [индексе пакетов](../../reference/api-index.mdx) перечислены выделенные точки входа для более крупных возможностей, таких как карта и редактор исследований.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Также экспортируется {#also-exported}

Эти компоненты экспортируются из `@omnitron-dev/prism/components`, но ранее не имели описания в этом каталоге. Они перечислены со своими реальными сигнатурами вместо выдуманных примеров — главное, чего не хватало, это сам факт их существования.

### Списки и компоновка {#lists-and-layout}

| Компонент | Сигнатура | Описание |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Виртуализированный список поверх `@tanstack/react-virtual`. Измеряет строки по мере их монтирования, поэтому **переменная высота работает**, и строка может раскрываться, не нарушая прокрутку. `getKey` должен быть стабильным — именно он сохраняется при перестановке элементов. Задайте `maxHeight`, если родительский контейнер не ограничен по высоте, например внутри Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Оборачивает каждый прямой дочерний элемент в ячейку сетки |
| `ContentRoot` | стилизованный `div` | Типографический контейнер, в который рендерер контента выводит содержимое |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навигация по документу](#doclayout) с опциональной компактной панелью |

### Контент {#content}

| Компонент | Сигнатура | Описание |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | Рендерер Markdown, используемый страницами контента |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Одно эмодзи из набора без загрузки набора данных селектора |
| `FlagIcon` | `{ code, … }` | Флаг страны, используемый в `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, который подставляет резервную иконку, если источник не загрузился |

### Обратная связь и оверлеи {#feedback-and-overlays}

| Компонент | Сигнатура | Описание |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Уведомление внутри потока контента, а не у края страницы. Правила отображения ошибок форм приведены в разделе [Формы](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для области интерфейса, над которой нет `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Поповер, для которого предназначен `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Перекрывающиеся аватары со счётчиком оставшихся |

### Графики {#charts}

| Компонент | Сигнатура | Описание |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Строки легенды, которые можно использовать отдельно от графика |
| `ChartLoading` | `{ sx, className, type }` | Скелетон в форме графика |

### Внутренние компоненты навигации {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` и `NavSectionMini` образуют API навигации и описаны выше. Составные части, из которых они собраны — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — экспортируются, чтобы проект мог построить вариант навигации, который не покрывают четыре готовых пресета. Используйте их только в этом случае: именно пресеты обеспечивают поведение доступности.

### В других разделах {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` и `MapCoverageLayer` вынесены на отдельную страницу: [Карты](./maps.md). Поля ввода `Field.*` описаны в разделе [Формы](./forms.md).

## Исследовательские документы {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ru" />

`@omnitron-dev/prism/components/research` добавляет конвейер Markdown → типизированный документ → React с сохранением исходного текста. Импортируйте `@omnitron-dev/prism/components/research/styles.css` один раз. Поддерживаются GFM, стабильные Unicode-якоря заголовков, выноски (admonitions), вкладки, KaTeX и строгие диаграммы Mermaid. Функция `parseResearchMarkdown(source, documentId)` возвращает дерево документа, структуру заголовков и диагностику; атрибуты узлов сохраняют позиции в исходном тексте.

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

Используйте `$...$` / `$$...$$` для формул, блок кода `mermaid` для диаграмм и блок кода `prism` с содержимым `{"type":"quantity","version":1,"props":{"value":3}}` для зарегистрированного виджета. Блоки `:::note`, `:::warning` и `:::tabs` с вложенными `:::tab{label="..."}` используют синтаксис директив. Пользовательские виджеты — это обычные React-компоненты, принадлежащие хосту, с явной версионированной проверкой пропов. Исходный документ не может импортировать JavaScript, регистрировать компоненты или предоставлять права доступа. Реестры привязаны к каждому отдельному документу, а не к глобальному состоянию процесса. `TipTapRenderer` также предоставляет `nodeRenderers` и `inheritRegisteredNodes`: существующие глобальные регистрации по умолчанию по-прежнему поддерживаются, тогда как `ResearchDocument` отключает наследование.

Сырой HTML и неподдерживаемые конструкции остаются инертными и сопровождаются диагностикой по исходному тексту. Неподдерживаемые движки диаграмм сохраняют свой исходный код; Pintora не интерпретируется как Mermaid. TeX выполняется с отключённым режимом доверия (trust) и ограничениями на раскрытие макросов и размер. Исходный код Mermaid не может изменять конфигурацию рендерера; полученный SVG очищается и отображается как изолированное SVG-изображение, сохраняя стили разметки без вставки управляемого документом CSS на страницу. Активные элементы и ссылки удаляются; граница изображения в браузере отключает выполнение скриптов и загрузку внешних ресурсов. Смены темы выполняются последовательно (сериализуются). Ограничения на исходный текст, AST, блоки и рёбра ограничивают принимаемый ввод, а **не время выполнения**: Mermaid работает в основном потоке браузера. Виджеты на стороне хоста должны самостоятельно соблюдать политики хоста в отношении доступности, ресурсов, сети и прав доступа. Этот рендерер отвечает за отображение, а не за проверку доказательств или семантику предметной области. Хост владеет неизменяемыми идентификаторами ревизий, проверкой контрольных сумм (дайджестов), авторизацией и публикацией. Неизвестные или завершившиеся сбоем блоки сохраняют исходный текст, а не маскируются под успешную проверку.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ru" />

Блочный научный редактор на базе Tiptap/ProseMirror с тем же контрактом для Markdown, формул, диаграмм и виджетов, что и у `ResearchDocument`.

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

`initialSource` намеренно задаёт только начальное значение, а не контролируемую строку на каждое нажатие клавиши. Заменяйте React-атрибут `key` при загрузке другой редакции или явном разрешении конфликта. В `onChange` передаётся синхронный неизменяемый снимок `ResearchSnapshot` (`format`, `blocks`, `getSource()`); операция сохранения не ждёт отложенного (debounced) обновления. Сохраняйте возвращаемый Markdown, а не внутренний JSON ProseMirror. Хост отвечает за ревизии, авторизацию, запросы на сохранение, конфликты и совместную работу.

| Проп | Назначение |
| ---- | ------- |
| `initialSource` | Начальный Markdown. Для неизменённых блоков сохраняется исходный текст. |
| `onChange` | Снимок транзакции; храните последний снимок в ref, чтобы не перерисовывать всё приложение. |
| `ref` | Методы `getSnapshot()` и `focus()`. |
| `readOnly` | Блокирует и элементы управления, и редактируемую область. |
| `maxSourceLength` | Ограничение длины исходного текста в единицах кода UTF-16, дополнительно ограниченное глобальным лимитом парсера исследовательских документов. |
| `labels`, `previewLabels` | Локализуемые подписи элементов управления редактора и общих научных предпросмотров. |
| `widgets` | Явный реестр `ResearchWidgets` с областью видимости уровня документа. |
| `insertions` | Дополнительные шаблоны блоков `{ id, label, source, keywords? }`, передаваемые хостом. |
| `blockControls` | Отображать одну контекстную панель управления блоком (по умолчанию `true`). Команды с клавиатуры остаются доступными, даже если панель скрыта. |
| `className`, `sx` | Настройка оформления, совместимая с темой. |

Введите `/` в пустом абзаце, чтобы открыть палитру вставки. Заголовки, списки, списки задач, код, строчные формулы и простые таблицы GFM имеют редактируемую структуру. Блочные формулы, диаграммы, зарегистрированные виджеты и неподдерживаемый синтаксис сохраняют исходный текст в виде атомарных блоков с научным предпросмотром и диалогом редактирования исходника. Контекстное поле слева предоставляет вставку и меню блока у наведённого или выбранного блока. Перетаскивайте маркер захвата для изменения порядка; на сенсорных устройствах используйте меню. Сочетание Ctrl/Command + Alt + Up/Down перемещает текущий блок без указателя. Все три способа используют транзакции ProseMirror на основе идентификаторов, отклоняют устаревшие идентификаторы и сохраняют позицию курсора внутри перемещённого абзаца. Каждая отдельная операция с блоком образует самостоятельный шаг отмены, отделённый от соседнего ввода текста. Подписи `blockMenu` и `dragBlock` поддерживают локализацию. Для всего документа монтируется только одно контекстное поле; научное содержимое не копируется во второе редактируемое DOM-дерево. Правки всего документа и исходного текста блока являются явными операциями. Переключение в режим `readOnly` закрывает открытые диалоги редактирования и блокирует команды транзакций. Неподдерживаемые объединения ячеек таблиц и операции, превышающие бюджет, отклоняются, а не разворачиваются в плоскую структуру и не усекаются молча.

Неизменённые блоки сохраняют исходные переводы строк и синтаксис. Отредактированные поддерживаемые блоки сериализуются с экранированием Markdown. Это **не** означает гарантию побайтового сохранения после каждой правки: передача через HTML-буфер обмена может канонизировать обычный Markdown. Атомарные формулы, непрозрачный научный исходный код и поддерживаемое форматирование сохраняются. Ссылки с определениями (reference-style links), выровненные таблицы и неизвестные конструкции остаются блоками исходного текста, а не аппроксимируются с потерей данных. Идентификаторы блоков сессии не являются стабильными идентификаторами публикации или цитирования; храните неизменяемый идентификатор редакции и указатели на исходный текст в модели приложения.

Научные предпросмотры активируются при приближении к области просмотра. React не перерисовывает родительский документ на каждую транзакцию; сериализация неизменённых блоков кешируется по неизменяемому узлу ProseMirror. Тем не менее сериализация и проверка структуры всё ещё требуют затрат, пропорциональных размеру документа, а представления узлов React также имеют свою стоимость. Измеряйте задержку ввода в браузере отдельно от разбора или сериализации; гарантии постоянного времени редактирования или поддержки документов произвольного размера не даются.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ru" />

Настраиваемая область React Flow для типизированных отношений знаний. Модель данных не зависит от координат узлов React Flow. Отношение является узлом первого класса с упорядоченными именованными входными и выходными вхождениями; оно не сводится к несвязанным попарным рёбрам.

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

Компонент не верифицирует само отношение. Хост определяет, представляет ли оно цитирование, гипотезу, вывод или другой тип связи. Повторяющиеся участники в разных ролях сохраняются, циклы допускаются. Проверка входных данных отклоняет дублирующиеся идентификаторы и висячие ссылки. Идентификаторы сущностей и отношений находятся в независимых пространствах имён.

| Проп | Назначение |
| ---- | ------- |
| `data` | Объект `KnowledgeGraphData` с сущностями и отношениями. |
| `visibleBudget` | Максимальное количество видимых узлов сущностей и отношений; по умолчанию 300. |
| `labels` | Локализованные подписи элементов управления, инструкций и диагностики. |
| `onSelect` | Выбор сущности или отношения, включая сброс выбора. |
| `layout` | Координаты для проекции `KnowledgeProjection`, переданные хостом. |
| `onLayoutChange` | Визуальные координаты после перетаскивания; это не семантическое изменение графа. |
| `renderDetails` | Инспектор хоста для выбранного объекта. |
| `height` | Высота карты; по умолчанию 560px. |
| `edgeLabelGap` | Минимальный зазор в координатах холста между измеренными подписями ролей и узлами; по умолчанию 8. |
| `edgeLabelMaxWidth` | Максимальная ширина подписи до переноса строк в единицах холста; по умолчанию 240. |
| `className`, `sx` | Стилизация и интеграция с темой. |

Индекс с поиском и карта используют общий выбор. Кнопка разворачивания открывает доступную полноэкранную рабочую область с сохранением выбора и раскладки; клавиша Escape закрывает её. Доступные с клавиатуры элементы управления индексом и представление списком служат альтернативой пространственной навигации. Ограниченная окрестность включает отношение только вместе со всеми его концами. Интерфейс явно сообщает о пропущенных отношениях. Крупный граф открывается с индекса, из которого пользователь выбирает нужную окрестность; отсутствие ребра в этом представлении не означает отсутствия связи. Передавайте только разрешённые данные: этот бюджет отображения не является контролем доступа, ограничением хранилища или заменой серверной пагинации. Сетка по умолчанию — это детерминированная начальная раскладка, а не причинно-следственный порядок. При передаче координат используйте `entityNodeId` и `relationNodeId`.

Подписи ролей размещаются в едином измеренном слое. Каждое упорядоченное вхождение сохраняет полный текст и идентификатор, включая повторяющихся участников. Prism измеряет рамку отрисованной подписи, переносит длинные названия ролей и размещает рамки так, чтобы они не перекрывали другие подписи и узлы. Смещённые подписи соединяются пунктирной выносной линией с серединой собственного пути. Размещение детерминировано для измеренной геометрии; оно не претендует на глобальную минимальность раскладки и не кодирует семантический приоритет через положение.

Компонент пересчитывает размещение при изменении путей, текста, шрифтов или размеров узлов. Панорамирование и масштабирование преобразуют ту же мировую геометрию. Кнопка вписывания в экран учитывает подписи, выходящие за границы узлов; последующие изменения сохраняют текущую область просмотра пользователя. Все включённые рёбра остаются смонтированными, чтобы отсечение по области просмотра (viewport culling) не могло незаметно отбросить роли или изменить их размещение. `visibleBudget` по-прежнему ограничивает допускаемую проекцию инцидентности. Выберите линию, чтобы изучить её отношение и полный упорядоченный список портов; индекс с поиском остаётся доступной с клавиатуры альтернативой.

### Выбор движков и область применения {#engine-choices-and-scope}

Научный редактор расширяет существующий стек Tiptap/ProseMirror, что позволяет избежать появления второй несовместимой модели документа. BlockNote предоставляет готовый блочный интерфейс поверх ProseMirror; Lexical предлагает другую модель состояния редактора и систему плагинов; Slate/Plate, Milkdown, Editor.js и Quill задают иные контракты интеграции. Ни одно из этих решений не является автоматически более быстрым для такой нагрузки. Выбранный путь объединяет принадлежащее хосту оформление MUI в Prism, сохранение Markdown и научный рендеринг в рамках единого контракта. Подход к подпискам на транзакции и изолированному рендерингу React опирается на [руководство по производительности](https://tiptap.dev/docs/guides/performance) Tiptap.

React Flow используется для интерактивных инспектируемых диаграмм отношений. Его [руководство по производительности](https://reactflow.dev/learn/advanced-use/performance) лежит в основе стабильных компонентов узлов, мемоизированных проекций и ограниченных представлений. Рендереры на Canvas или WebGL, такие как Cytoscape или Sigma, остаются возможным выбором на уровне хоста для агрегированных обзоров после замеров реального масштаба. Текущий компонент не является неограниченным холстом на миллион узлов или движком семантического вывода. Оба компонента поддерживают принадлежащие приложению подписи, данные, политики и реестры расширений; ни один из них не требует конкретного бэкенда предметной области.

Исследовательский редактор Prism — это независимо реализованный интерфейс на открытом ядре Tiptap/ProseMirror. Он не включает платный шаблон Tiptap Notion. Стиль взаимодействия с блоками не является форматом хранения или моделью доказательств. Совместная работа в реальном времени, устойчивые идентификаторы блоков, офлайн-черновики, семантические команды предметной области и проверка доказательств требуют явных протоколов на стороне хоста и не обеспечиваются самими элементами управления блоками. Набор приёмочных браузерных тестов проверяет реальное перетаскивание, перемещение с клавиатуры, узкие тёмные раскладки, доступность и точные сериализованные снимки исходного текста. Отдельный пример ввода текста в документе из 2000 блоков фиксирует время от события beforeinput до кадра анимации; это локальные диагностические измерения, а не полевые показатели INP или заявление о самом быстром редакторе.

## Выборочный импорт компонентов {#opt-in-component-imports}

Console импортирует свои компоненты через отдельные точки входа пакета. В опубликованной сборке для каждой точки входа доступны как JavaScript, так и объявления типов, поэтому приложения могут использовать навигацию, элементы обратной связи и таблицы данных без загрузки карт или редакторов форматированного текста.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Следующие группы компонентов можно импортировать независимо:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

Используйте `@omnitron-dev/prism/core` для `PrismProvider` и его основных хуков, `@omnitron-dev/prism/layouts` для композиции макетов, `@omnitron-dev/prism/state` для хранилищ и `@omnitron-dev/prism/auth` для проверок доступа. Карты и редакторы сохраняют свои существующие явные подпути и могут загружаться только на тех маршрутах, где они нужны. Корневой модуль реэкспорта (barrel) остаётся совместимым, но выборочный импорт даёт потребителю более строгий контроль над графом зависимостей.

## См. также {#see-also}

- [Блоки](./blocks.md) — полностраничные составные элементы, собранные из компонентов
- [Макеты](./layouts.md) — компоненты оболочки
- [Формы](./forms.md) — `<Field>` + формы на основе схем
- [Каталог хуков](./hooks-catalog.md) — 25+ хуков React
- [Тема](./theme.md) — цвета, типографика, тёмный режим
