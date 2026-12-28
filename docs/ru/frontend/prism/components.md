---
sidebar_position: 2
id: "ru/frontend/prism/components"
slug: "/ru/docs/frontend/prism/components"
title: "Каталог компонентов"
description: "Справочник по отдельным компонентам и виджетам в Prism."
locale: "ru"
canonicalId: "frontend/prism/components"
canonicalSha256: "5bbfee8e7783f50d"
---

# Каталог компонентов {#components-catalog}

Выберите задачу, попробуйте пример и откройте **Source code**, чтобы изучить TypeScript-код.
Справочник остаётся доступным при отключённом JavaScript.

| Задача | Перейти к |
| --- | --- |
| Объяснить ошибку или показать прогресс | [Статус и обратная связь](#status--feedback) |
| Предложить перезагрузку без потери черновика | [Уведомления об обновлениях](#update-notices) |
| Представить записи | [Отображение данных](#data-display) |
| Переключаться между экранами | [Навигация](#navigation) |
| Собрать ввод пользователя | [Формы](#input--form) |
| Организовать страницу | [Утилиты компоновки](#layout--utility) или [макеты страниц](./layouts.md) |
| Собрать рабочее пространство для документов | [Макет документа](#doclayout) или [исследовательские рабочие пространства](./research.md) |

Используйте [блоки](./blocks.md) для готовых секций экрана.
Перед интеграцией компонента проверьте [импорты](#per-component-subpaths) и [поведение с клавиатуры](#accessibility--across-the-catalog).

## Статус и обратная связь {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Этот пример запускается в корректном состоянии. Выберите **Show validation error**, чтобы изучить
`FormAlert`; сообщение относится к этому примеру.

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
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Определяет иконку и цвет |
| `title` | `ReactNode` | — | Полужирная заглавная строка |
| `onClose` | `() => void` | — | Отображает кнопку закрытия |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Визуальная выразительность |
| `icon` | `ReactNode \| false` | (определяется автоматически) | Переопределение (или `false` для скрытия) |
| `closable` | `boolean` | `false` | Показать кнопку закрытия |

**`<FormAlert>`** — это каноническая поверхность для **встроенных** ошибок
форм; всплывающие уведомления (toast/snackbar) предназначены для временных фоновых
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

Сохраняйте редактор смонтированным при поступлении новой сборки. Создайте один монитор на
приложение и отображайте его уведомление над маршрутизатором. Функция чтения принадлежит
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

Приведённая выше функция чтения только сравнивает идентификаторы сборок. Для технического обслуживания используйте доверенную
конечную точку статуса, которая явно разрешает или снимает блокировку. Решите, как
отображать каждое состояние, прежде чем включать блокирующий ответ.

| Снимок состояния | Что видит пользователь | Когда меняется |
| --- | --- | --- |
| `current` | Уведомлений нет | Также является начальным снимком сервера до первого чтения. |
| `scheduled` | Неблокирующее объявление | Необязательный параметр `checkAt` в миллисекундах эпохи Unix запрашивает повторное чтение. Достижение этого времени не может запустить блокировку. |
| `holding` | Модальное окно с обязательным `title` | Подтверждённый статус или вызов `updates.hold(data)` после авторизованного отказа в связи с обслуживанием. |
| `unconfirmed` | Блокирующее уведомление остаётся открытым | Сбой чтения или потеря соединения во время блокировки. Предложите `updates.refresh()`. |
| `available` / `load-error` | Неблокирующее уведомление с предоставленным вами действием | Другая сборка или ошибка предзагрузки Vite. Сама по себе ошибка ресурса не доказывает наличие обновления. |

`useUpdateMonitor` запускает и освобождает наблюдателя вместе со своим компонентом.
Интервалы по умолчанию составляют 60 секунд в обычном режиме и 5 секунд при блокировке.
Таймаут чтения — 5 секунд. Скрытые или автономные вкладки прекращают опрос и
проверяют снова при возврате. Один лишь сбой чтения не может снять блокировку. Держите
форму смонтированной за модальным окном. Нажатие Escape и клики по фону не могут его
закрыть. Монитор никогда не перезагружает вкладку и не повторяет операцию пользователя.
Посмотрите, как [Console обрабатывает сбойный маршрут](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` также экспортирует `<NotificationCenter>` —
доступный с клавиатуры диалог уведомлений, используемый в Console и исследовательских
рабочих пространствах для совместной работы. Открытие диалога никогда не отмечает элементы прочитанными автоматически;
хост предоставляет авторизованные постраничные `items: NotificationCenterItem[]`,
`unreadCount`, состояние фильтра `unreadOnly`, а также обратные вызовы `onOpenItem`, `onMarkRead` и
необязательный `onMarkAllRead`.

```tsx
import { NotificationCenter, type NotificationCenterItem } from '@omnitron-dev/prism/components/alert';

export function InboxDialog({ open, onClose, items }: {
  open: boolean;
  onClose: () => void;
  items: NotificationCenterItem[];
}) {
  return (
    <NotificationCenter
      open={open}
      onOpenChange={(next) => { if (!next) onClose(); }}
      unreadCount={items.filter((i) => !i.read).length}
      unreadOnly={false}
      onUnreadOnlyChange={() => {}}
      items={items}
      onOpenItem={() => {}}
      onMarkRead={() => {}}
    />
  );
}
```

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="ru" />

Временные глобальные уведомления. `<PrismProvider>` **не** монтирует
хост snackbar автоматически — оберните приложение в `<SnackbarProvider>` (из
`@omnitron-dev/prism/components/snackbar` или `@omnitron-dev/prism`) перед
вызовом `useSnackbar()`:

```tsx
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { Button } from '@omnitron-dev/prism/ui';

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

export function CopyPanel({ text }: { text: string }) {
  return (
    <SnackbarProvider maxSnackbars={3} defaultDuration={4_000}>
      <CopyButton text={text} />
    </SnackbarProvider>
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
`info` / `close`. Настройте `defaultDuration`, `defaultPosition`,
`maxSnackbars` и `sx` в `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ru" />

`<ConfirmDialog>` — это управляемый компонент: передавайте `open` /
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

`onConfirm` может быть асинхронным — передайте `loading`, чтобы показывать
индикатор загрузки во время выполнения. Также экспортируется пресет `<DeleteDialog>`.

Для длительных операционных проверок, где заголовок и кнопки решения должны оставаться
видимыми при прокрутке подтверждающих данных, `@omnitron-dev/prism/components/confirm-dialog`
также экспортирует `<ReviewDialog>`:

```tsx
import { ReviewDialog } from '@omnitron-dev/prism/components/confirm-dialog';
import { Button } from '@omnitron-dev/prism/ui';

export function StopReview({ open, onClose, onConfirm }: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ReviewDialog
      open={open}
      title="Review stop plan"
      onClose={onClose}
      actions={<Button variant="contained" onClick={onConfirm}>Confirm</Button>}
    >
      <p>Inspect retained containers and digest before approving.</p>
    </ReviewDialog>
  );
}
```

Не передавайте `onClose`, пока проверку нельзя безопасно закрыть; фокус возвращается к
триггеру после закрытия с помощью `useOverlayFocusReturn`.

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
один дочерний элемент (не фрагмент).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="ru" />

Индикатор загрузки на весь экран — типичный сценарий использования как fallback для Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Передайте `portal` для рендеринга через портал или переопределите
индикатор прогресса с помощью `slots.progress` / `slotProps.progress`.
Также экспортируются `SplashScreen` (брендированный полноэкранный экран) и `Spinner` (встроенный индикатор).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="ru" />

Анимированный заполнитель на время загрузки данных.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` оборачивает компонент Skeleton из MUI (`variant`: `text` /
`circular` / `rectangular`). Для составных заполнителей используйте
специализированные экспорты `<CardSkeleton>` и `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="ru" />

Информативная карточка пустого состояния. Используйте в каждом списке, который может быть пустым.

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
обработчиков событий — они передаются в глобальные обработчики ошибок `window`.
Не передавайте `fallback`, чтобы использовать встроенный экран ошибки (с подробностями
стека в режиме разработки).

Разместите границу маршрута вокруг `outlet` и держите постоянные редакторы
за её пределами. Если новое значение `resetKeys` вызывает сбой, граница
показывает `fallback` один раз. Последующее изменение ключей сбрасывает уже
отображённый `fallback`. Это предотвращает повторную попытку загрузки сбойного маршрута
во время того же обновления.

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

Линейный и круговой варианты; детерминированный и недетерминированный
режимы. (Единого экспорта `<Progress>` нет — выбирайте
конкретный компонент.)

`CountdownRing` ведёт обратный отсчёт до **крайнего срока** (`Date` или ISO-строка),
а не в течение заданной длительности: он переживает повторное монтирование и
перевод вкладки в фон, с чем таймеры длительности не справляются.
`totalMs` служит лишь знаменателем для заполненной доли — если его не указывать,
кольцо начинается полностью заполненным. Оно переключается на `warningColor` ниже
`warningThresholdMs` и на `expiredColor` после истечения крайнего срока.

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

`StatCard` принимает `label` и `value` (оба обязательны), а также `change` (процент, отображаемый с направлением), `icon`, `color`, `subtitle` и `loading`. Компонент расширяет `Omit<CardProps, 'children'>`, поэтому `title` является допустимым пропсом — он унаследован от `Card` — но это *заголовок карточки*, а не показатель статистики. Плитка, которой переданы `title` и `total`, отобразит заголовок с пустым показателем под ним, из-за чего неверная пара на первый взгляд не выглядит сломанной.

| Пропс | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Визуальный вес |
| `title` | `ReactNode` | — | Заголовок шапки карточки |
| `subheader` | `ReactNode` | — | Подзаголовок шапки карточки |
| `headerAction` | `ReactNode` | — | Слот в правом верхнем углу шапки |
| `actions` | `ReactNode` | — | Строка действий в нижней части карточки |
| `disablePadding` | `boolean` | `false` | Убрать внутренние отступы содержимого |

`Card` расширяет `Card` из MUI, поэтому пропсы MUI (`onClick`, `elevation`, `sx`, …) передаются напрямую. Также экспортируются `CardSection` и `StatCard`. Карточки обычно располагаются в `<Grid>` — сам компонент `<Card>` не отвечает за раскладку.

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

| Пропс | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | URL изображения; при отсутствии используются инициалы |
| `name` | `string` | — | Используется для инициалов и текста `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Точка-индикатор статуса |
| `badge` | `ReactNode` | — | Угловой значок (например, счётчик) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Резервное отображение **детерминировано** — одно и то же имя всегда даёт один и тот же цвет и инициалы, поэтому пользователей легко различить визуально даже без фотографий.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ru" />

`<Badge>` оборачивает MUI `Badge` (используйте `badgeContent` / `variant="dot"`). Для наложения счётчика удобнее вспомогательный компонент `<CountBadge>` (с `count` / `max`); `<StatusDot>` отображает отдельную точку статуса:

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

`max` ограничивает отображаемое значение суффиксом `+` (`99+`); `variant="dot"` показывает цветную точку без числа.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ru" />

Низкоуровневая таблица. Для большинства таблиц в приложении лучше использовать [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) или `<AdminDataTable>` (реэкспортируется из `components/admin-filters`), которые добавляют фильтрацию, сортировку, пагинацию и действия над строками.

`<Table>` управляется через конфигурацию — передайте `columns` + `data` (это не композиция в стиле MUI из `<TableRow>` / `<TableCell>`):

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

Начиная с Prism 0.4.13, задайте `rowHeader: true` для столбца, который идентифицирует каждую запись. Его ячейки становятся нативными заголовками строк, поэтому программа чтения с экрана может определить запись при чтении показателя в другом столбце.
Компонент также поддерживает пропсы `selectable`, `sortable`, `paginated` и `loading` (см. `TableProps`). И `Table`, и `AdminDataTable` используют ограниченный по размеру и доступный для фокуса с клавиатуры `TableViewport` с локализуемым `scrollLabel`. Пагинация остаётся за пределами области прокрутки и подстраивается под ширину контейнера; `maxHeight` ограничивает высоту строк. Закреплённые ячейки заголовка используют непрозрачную поверхность темы. Строки с `onRowClick` реагируют на нажатия Enter и Space, когда фокус находится на самой строке; события клавиатуры от вложенных элементов управления сохраняют своё исходное поведение.

Используйте `TableColumn.minWidth` или `sx` таблицы, чтобы столбцы оставались читаемыми. `AdminDataTable` принимает `minWidth` для всей таблицы и `ColumnDef.minWidth` для отдельных столбцов. Для составной таблицы MUI переиспользуйте этот же viewport напрямую:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Держите пагинацию за пределами `TableViewport`. Он предоставляет область прокрутки, а не данные строк, сортировку или вторую реализацию пагинации.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="ru" />

Обёртка над ApexCharts с настройками по умолчанию, учитывающими текущую тему.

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

`useChart` объединяет ваши переопределения со значениями по умолчанию из темы Prism (цвета, линии сетки, всплывающие подсказки, шрифты). Всегда используйте его вместо прямой передачи сырых параметров ApexCharts — это сохраняет единое оформление.

Отдельная точка входа `components/chart` не включает графики в основной реэкспорт компонентов приложения. Библиотека построения графиков загружается лениво. Числовые значения высоты резервируют место под график во время загрузки; обёртка может сжиматься внутри flex/grid-областей. Всплывающие подсказки и легенды наследуют активную тему, включая пользовательские префиксы CSS-переменных. `prefers-reduced-motion` отключает анимации, даже если вызывающий код их включает.

Для операционных временных рядов используйте прямые линии, явные единицы измерения и метки локального времени или UTC. `{ x, y: null }` обозначает пропущенные отсчёты; не подставляйте ноль и не соединяйте длинные разрывы. Укажите доступное имя (`role="img"`, `aria-label`) и табличную альтернативу, когда важны точные значения. Элементы управления выбором должны быть обычными кнопками с поддержкой клавиатуры за пределами изображения. `ChartLegends` переносит длинные подписи.

Поддерживаемые значения `type`: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (Типа `column` нет — используйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="ru" />

Слайды передаются как **children** (а не через пропс-массив `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Пропс | Тип | По умолчанию |
| ---- | ---- | ------- |
| `children` | `ReactNode` (слайды) | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number` (мс) | — |
| `pauseOnHover` | `boolean` | — |
| `loop` | `boolean` | — |
| `dots` | `boolean` | — |
| `arrows` | `boolean` | — |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (пикс.) | — |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="ru" />

Управляйте состоянием открытия и текущим индексом с помощью `useLightbox`, затем передайте `getLightboxProps()` через спред-оператор в `<Lightbox>` (который принимает массив `slides`). Пропса `controller` здесь нет:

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

Навигация с клавиатуры (стрелки, Esc), управление масштабом, миниатюры, счётчик, опциональные кнопки скачивания и «Поделиться».

### Выбор точки на карте {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="ru" />

Выберите точку на локальном слое GeoJSON, переместите карту или сбросьте выбор. Пример работает с поставляемым воркером карты и собственными данными.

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

Добавляет: контейнер с фиксированным соотношением сторон через `ratio` (без смещения макета), резервный вариант при ошибке (URL `fallbackSrc` или `ReactNode` в `fallback`), ленивую загрузку по умолчанию (отключается через `disableLazy`) и опциональный `placeholder` на время загрузки. (Пропс называется `ratio`, а не `aspectRatio`.)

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

Каждый тег имеет вид `{ id, name, slug, postCount, … }`; облако задаёт размер тегов пропорционально `postCount`. `variant="list"` отображает вместо этого ранжированный список. `onTagClick` получает объект тега целиком.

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

| Проп | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Цепочка навигации |
| `heading` | `string` | — | Заголовок страницы над цепочкой навигации |
| `activeLast` | `boolean` | `false` | Оставить последний элемент кликабельным |
| `backHref` | `string` | — | Показывает стрелку «назад» перед заголовком |
| `action` | `ReactNode` | — | Слот для действия справа |
| `linkComponent` | `ElementType` | — | Компонент `Link` роутера для клиентской навигации |

Передайте `linkComponent` (например, `Link` из react-router), чтобы ссылки в цепочке навигации работали на стороне клиента. Укажите реальные адреса для родительских элементов и оставьте текущую страницу без `href`. Текущая страница объявляется с помощью `aria-current="page"`. Этот сайт включает исправление Prism, которое сохраняет читаемость обоих уровней в активной теме ещё до гидратации.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ru" />

Выпадающее меню. Работает в паре с `<IconButton>` или любым другим триггером:

Компонент `<Menu>` управляется через конфигурацию — передайте `items` (массив `MenuItemDef[]`), а состоянием открытия и привязки управляйте с помощью хука `useMenu`. Дочерних компонентов `<MenuItem>` / `<MenuDivider>` нет:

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

Многоколоночное выпадающее меню для сайтов с глубокой навигацией. Оно управляется через конфигурацию — передайте массив `data` (дочернего компонента `<MegaMenuColumn>` нет). Используйте `MegaMenu` (автоматический выбор) или явные варианты `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Компактные карточки для навигационных разделов. `<NavCard>` выполняет переход через `to` + `linkComponent` (а не `href`); `icon` имеет тип `ReactNode`. `<NavCardGrid>` автоматически переносит карточки в зависимости от `minTileWidth` (а не фиксированного числа `columns`):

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

Конструктор боковой навигации. Компонент `<DashboardLayout>` использует его внутри себя, но вы можете применять его и самостоятельно:

Управляется пропом `data` — массивом секций, каждая из которых содержит необязательный `subheader` и массив `items` (активное состояние определяется из роутера автоматически):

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

Индикатор загрузки в верхней части страницы — отображается во время переходов между маршрутами. Передайте ему текущее значение `pathname` (и при необходимости `search`) из роутера; индикатор завершается, когда они изменяются:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (по умолчанию 100 мс) предотвращает мерцание при быстрых переходах.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="ru" />

Компонент `<Stepper>` управляется через конфигурацию — передайте массив `steps` (отдельного компонента `<Step>` нет):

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

По умолчанию горизонтальный; передайте `orientation="vertical"` для вертикального пошагового индикатора. `StepperActions` + `useStepper` обеспечивают логику перехода вперёд, назад и сброса.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ru" />

Отдельного компонента `<Tab>` нет. Либо передайте массив `tabs` из объектов `{ value, label, content }`, либо скомпонуйте дочерние элементы `<TabPanel>` — `<Tabs>` построит панель вкладок из `value` / `label` каждой панели и отрисует активную. В `onChange` передаётся непосредственно новое значение.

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

Хук `useTabs` управляет состоянием активного значения, когда оно требуется вне компонента.

Неконтролируемые вкладки выбирают доступный элемент. Если все элементы отключены, активная панель отсутствует. Для предпросмотра только для чтения или представления, ожидающего гидратации, храните выбор в контролируемом состоянии через `value` и `onChange`. Выбранное содержимое остаётся читаемым, пока `disabled` блокирует ввод; последующее включение вкладок сохраняет этот выбор.

Чтобы сделать отдельные вкладки закрываемыми, задайте `closable: true` для каждого элемента и передайте `onClose(value)`. Значок закрытия является частью самой вкладки, а клавиша **Delete** запрашивает закрытие, когда вкладка в фокусе. Нажатие кнопки закрытия не делает неактивную вкладку выбранной. Свойство `closeDisabled` временно запрещает закрытие, оставляя возможность выбора; `closeLabel` задаёт локализованное доступное имя. Те же параметры работают и для дочерних компонентов `TabPanel`. Закрытие представляет собой запрос: вызывающий код отвечает за подтверждение и удаление, а также за выбор вкладки в контролируемом режиме. После удаления фокус переходит на следующую доступную вкладку или на предыдущую при закрытии последней. Когда удалены все вкладки, вызывающий код должен перевести фокус на элемент создания новой вкладки или другое логически следующее действие. По умолчанию вкладки остаются незакрываемыми.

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

Оберните содержимое в `<ScrollSpyProvider>`, отметьте каждую отслеживаемую область с помощью `<ScrollSpySection id="…">` и считывайте видимую секцию из хука `useScrollSpy()` (`activeId`) для управления собственной навигацией. Готового универсального навигационного виджета `<ScrollSpy items={…}>` нет:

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

Отслеживает видимую секцию через `activeId`. Используется на страницах документации.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ru" />

Прокручивает окно обратно наверх при каждом изменении маршрута — передайте текущее значение `pathname` из роутера:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Этот компонент сбрасывает прокрутку при навигации — это не плавающая кнопка «наверх». Для такой кнопки обратитесь к хуку `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="ru" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кроссбраузерная стилизация нативной прокрутки. При использовании точного указателя ползунок остаётся прозрачным в состоянии покоя и появляется при наведении на контейнер или при фокусе с клавиатуры внутри него. Изменение видимости не влияет на размер области прокрутки. При сенсорном вводе и в режиме принудительных цветов нативные элементы управления остаются заметными.

`autoHide` по умолчанию равен `true`; установите `autoHide={false}`, чтобы ползунок отображался постоянно. `hideScrollbar` по-прежнему явно скрывает полосу прокрутки, сохраняя саму прокрутку. Общий базовый CSS обеспечивает такое же поведение для вложенных областей с переполнением.

## Поля ввода и формы {#input--form}

### `Field` (пространство имён: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="ru" />

`Field` — это **пространство имён** для полей ввода, интегрированных с react-hook-form:
вы используете `<Field.Text>`, `<Field.Select>`, `<Field.Number>` и т. д.,
а не единый полиморфный элемент `<Field>`. Каждое поле считывает данные из
окружающего `FormProvider` из react-hook-form по пропсу `name`:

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

Каждое текстовое поле расширяет пропсы MUI `TextField` следующими:

| Пропс | Тип | Примечания |
| ----- | --- | ---------- |
| `name` | `string` | Сопоставляется с полем react-hook-form (обязательный) |
| `rules` | `RegisterOptions` | Правила валидации react-hook-form на уровне отдельного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Унаследованы от MUI `TextField` |

Когда вы оборачиваете форму в [`<SchemaProvider>`](./forms.md), сообщения
схемы Zod передаются в поля (с учётом интернационализации); `rules`
переопределяет их на уровне поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ru" />

Небольшой чип статуса или категории (не HTML-элемент формы `<label>`). Используйте
`color` + `variant` для плашек статуса; `StatusLabel` и
`BooleanLabel` предоставляются как готовые пресеты:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Изолированная точка входа — `@omnitron-dev/prism/components/label`. Доступны варианты:
`soft` (по умолчанию), `filled`, `outlined` и `inverted`. Цветные метки в варианте `soft`
вычисляют контрастность относительно их полупрозрачной заливки, наложенной на бумажную
поверхность темы, а не только относительно цвета самой поверхности. Они выбирают тон с
контрастностью не менее 4.5:1 для мелкого текста, при необходимости используя расширенную
тональную шкалу Prism. Это также корректно работает для пресетов с инвертированными тональными ролями в тёмной теме. Метки `inverted`
используют для сравнения свою белую поверхность.

Цвета остаются привязанными к CSS-переменным темы и пользовательскому префиксу. Обычные палитры MUI
без подходящего тона или фирменные цвета, которые могут быть вычислены только
браузером, возвращаются к семантическому цвету текста. `sx` может переопределять оформление;
при изменении цвета поверхности или текста проверяйте итоговую контрастность. Дублируйте
цвет текстовым обозначением состояния и используйте разборчивый размер шрифта внутри масштабируемых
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

Когда `debounce > 0`, `onChange` срабатывает через указанное количество мс после того, как
пользователь перестаёт печатать (колбэк получает исходную строку) — это избавляет вас от необходимости
подключать `useDebounce` в каждом месте вызова. Кнопка очистки уже встроена.
`aria-label` задаёт имя поля независимо от его плейсхолдера;
`clearTooltip` задаёт подсказку для кнопки очистки.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ru" />

`<DateRangePicker>` — это диалоговое окно, управляемое хуком
`useDateRangePicker`: передайте возвращаемые хуком пропсы через спред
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

`variant` может принимать значения `'input'` (по умолчанию) или `'calendar'`; передайте
`translations`, чтобы локализовать диалог. Также экспортируется `<DateRangeInput>` —
строчная форма с двумя полями.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ru" />

Для ввода длительности (TTL, таймауты). Значение представляет собой длительность
**в секундах** (`null` = постоянно / бессрочно):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` получает `number | null` (в секундах). Передайте `labels`,
чтобы локализовать названия единиц времени.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ru" />

Выпадающий список стран по стандарту ISO 3166 с флагами и поиском. Он
**не содержит встроенных ресурсов** — потребитель сам передаёт список `options` (и
при необходимости функцию `getFlagSrc`); Prism не включает в бандл справочник
стран:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

В качестве значения и при изменении используется двухбуквенный код ISO 3166-1 alpha-2 в нижнем регистре.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ru" />

Редактор форматированного текста на базе TipTap и компонент для отображения только для чтения.
Пропс `toolbar` принимает **пресет** (`'full' | 'standard' |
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

Изменения передаются синхронно при транзакции редактора; ресурсоёмкое сохранение или предпросмотры следует ограничивать с помощью debounce на стороне хоста, а не в основном черновике.

Формат хранения — JSON-документ TipTap: он переносим между режимами
редактирования и просмотра, пригоден для полнотекстового поиска и безопаснее сырого HTML.
(Экспортируемый компонент отображения называется `TipTapRenderer` — обратите внимание на заглавную T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ru" />

Используйте выделенную точку входа для отображения сохранённых документов TipTap, Markdown или HTML. Импортируйте таблицу стилей один раз в точке входа приложения, если контент содержит подсвеченный код. Компонент сам определяет формат по переданному содержимому.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Пропсы: `content`, `compact`, `className`, `sx`,
`markdownComponents` и `routerLinkComponent` (передайте
`Link`, интегрированный с роутером, чтобы внутренние ссылки обрабатывались на стороне клиента).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ru" />

Палитра команд в стиле `Cmd+K`. Она самостоятельно управляет состоянием открытия через
`triggerKey` (по умолчанию `'k'` + клавиша-модификатор платформы) — достаточно передать
`actions`:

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
shortcut?, onSelect }`. Поддерживается нечёткий поиск по заголовку и ключевым словам; навигация стрелками
и клавишей Enter; Esc закрывает палитру. Для управляемого режима передайте `open` / `onOpenChange`.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ru" />

Панель фильтров над административными таблицами — типы фильтров: `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`.
Состояние централизовано: объявите `filters` (массив
`FilterConfig[]`), храните единый объект `values` и обновляйте его через
единый `onChange`:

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

Каждый фильтр имеет вид `{ key, type, label, options?, … }`. Модуль
также экспортирует `AdminDataTable`, `StatusChip` и `AmountCell` для
административных таблиц. (Компонент `<AdminFilters>` не экспортируется, как и встроенное
сохранение в представление.) Элементы управления переносятся в пределах доступной ширины. Фильтр `search`
растягивается, занимая свободное пространство; выпадающие списки и диапазоны сжимаются до того, как
смогут вызвать переполнение. Используйте одно поле поиска с задержкой (debounce) на панель инструментов.

Диапазоны дат сохраняются в `<key>From` и `<key>To`; числовые диапазоны — в `<key>Min` и
`<key>Max`. Обновление диапазона дат передаёт оба конца в одном вызове `onChange`, сохраняя
остальные значения фильтров. Частичный диапазон, включая числовой ноль, считается активным
и может быть сброшен. `onReset` позволяет хосту восстановить собственные значения по умолчанию.

## Компоновка и утилиты {#layout--utility}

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

Используйте `width` для привязки слева/справа и `height` для привязки сверху/снизу
(предустановленного пропса `size` нет). Варианты задаются через пропс `variant`:
- `temporary` (по умолчанию) — перекрывает контент и закрывается по клику на затемнённый фон
- `persistent` — сдвигает основной контент
- `permanent` — видна постоянно

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ru" />

Обёртка контента в виде вертикального стека (согласованный отступ `gap` между секциями,
опциональный `fill`). Она **не** отрисовывает заголовок или хлебные крошки —
добавьте `<Breadcrumbs>` и заголовок над ней либо используйте компонент макета. Для хлебных крошек используйте самостоятельный компонент `<Breadcrumbs>`
(см. выше):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ru" />

Используйте `DocSidebar` для страниц и `DocSectionNav` для заголовков внутри текущей
страницы. Задайте каждой странице стабильный ID и `href`, чтобы её можно было открыть в другой вкладке.
Передайте ID текущей страницы в `activeId`. Для раздела, который только группирует темы,
укажите его `children` и опустите `href`.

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

При статическом макете Lumen компонент `DocSidebar` регистрирует инициализатор для
текущей страницы автоматически. Пользовательский индекс может использовать то же поведение.
Разместите его корневой элемент **внутри** прокручиваемого `nav` или `aside`. Используйте стабильные
заголовок и ID первого элемента как на сервере, так и на клиенте.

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

Lumen собирает по одному инициализатору на документ. Он учитывает фокус клавиатуры,
якорные ссылки внутри боковой панели и ручную прокрутку читателя. Серверный
хук возвращает пустой объект при отсутствии собирающего рендерера или когда
функция отключена. При отключённых скриптах текущая ссылка остаётся помеченной и работоспособной.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ru" />

`<Accordion>` управляется конфигурацией — передайте массив `items` (дочернего
элемента `<Accordion.Item>` нет). По умолчанию открыта только одна панель; передайте
`multiple`, чтобы разрешить открытие нескольких панелей одновременно:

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

Формат элемента: `{ id, title, subtitle?, content, icon?, disabled? }`.
Также экспортируется удобная обёртка `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ru" />

Модуль `animate` экспортирует `AnimateBorder` — компонент `Box` с
анимированной градиентной рамкой — и `MotionLazy`, провайдер, который
лениво загружает возможности framer-motion (универсальной обёртки появления
вроде `<Animate type="fade-up">` нет):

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
`currentColor` — можно передать любой CSS-цвет, например токен темы
через `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Позволяет перекрашивать иконки без экспорта отдельных копий для каждого цвета.

### Панель настроек — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ru" />

Встроенная панель настроек приложения (режим темы, компоновка, цветовая схема).
Оберните приложение в `<SettingsProvider>`, смонтируйте `<SettingsDrawer>`
один раз и открывайте его через хук `useSettingsDrawer` — единого
компонента `<Settings>` с пропсами `open`/`onClose` нет:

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

Состояние хранится в сторе настроек Prism (`useSettingsStore`
из `@omnitron-dev/prism/state`) и сохраняется в localStorage.

### Журнал изменений — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ru" />

Отображает ленту изменений (единого компонента `<Changelog>` нет —
составьте `<ChangelogTimeline>` из дочерних элементов
`<ChangelogEntry>`):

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

## Доступность — во всём каталоге {#accessibility--across-the-catalog}

Каждый интерактивный компонент обеспечивает:

- **Управление фокусом** — `useFocusTrap` в модальных окнах и выдвижных панелях,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) при закрытии.
- **Навигацию с клавиатуры** — полноценную поддержку для меню, вкладок,
  пошаговых индикаторов, палитры команд и лайтбокса.
- **ARIA-роли** — корректные атрибуты `role` / `aria-*`.
- **Текст для скринридеров** — стилевой хелпер `srOnly`, `SkipLink` и
  `announceToScreenReader` (`@omnitron-dev/prism/core`) для кнопок только с иконкой
  и индикаторов состояния.
- **Снижение движения** — анимации учитывают настройку `prefers-reduced-motion`.

Кнопки, поля ввода и выпадающие списки наследуют базу доступности MUI v9,
которая соответствует стандарту WCAG 2.1 AA «из коробки».

## Рефы (React 19) {#refs-react-19}

Каждый компонент Prism предоставляет доступ к своему базовому DOM-элементу через
стандартный пропс `ref`. React 19 передаёт `ref` напрямую через пропсы —
**обёртка `forwardRef` не требуется**,
и на стороне потребителя также не нужен `React.forwardRef`.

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
через поле `ref?: Ref<HandleType>` в интерфейсе своих пропсов —
с таким же удобным синтаксисом вызова и без лишнего кода `useImperativeHandle`
на стороне потребителя.

## Пропсы слотов MUI v9 {#mui-v9-slot-props}

Для компонентов со слотами (`<TextField>`, `<Select>`, `<Autocomplete>`, …) Prism реэкспортирует API `slotProps` из MUI v9. Устаревшие формы `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` по-прежнему работают для обратной совместимости, но в режиме разработки MUI v9 выводят предупреждение об устаревании — переходите на `slotProps={{ input: { … } }}` и аналогичные конструкции по мере работы с каждым компонентом-потребителем.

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

## Импорты компонентов {#per-component-subpaths}

Используйте индексный модуль компонентов для элементов управления ниже. В [индексе пакета](../../reference/api-index.mdx) перечислены выделенные точки входа для более крупных модулей, таких как карта и редактор исследовательских документов.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Также экспортируются {#also-exported}

Эти компоненты экспортируются из `@omnitron-dev/prism/components` и не имели отдельных разделов в каталоге. Здесь приведены их реальные сигнатуры вместо вымышленных примеров — главное, чтобы вы знали об их существовании.

### Списки и макет {#lists-and-layout}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Виртуализированный список на базе `@tanstack/react-virtual`. Измеряет строки по мере их монтирования, поэтому **поддерживает переменную высоту**, а строка может разворачиваться без нарушения прокрутки. Функция `getKey` должна быть стабильной — именно она сохраняется при изменении порядка. Задайте `maxHeight`, если родительский элемент не ограничен по высоте, например внутри Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Оборачивает каждый прямой дочерний элемент в ячейку сетки |
| `ContentRoot` | стилизованный `div` | Типографский контейнер, в который рендерер контента выводит содержимое |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навигация по документам](#doclayout) с опциональной компактной панелью |

### Контент {#content}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | Рендерер Markdown, используемый страницами контента |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Одно эмодзи из набора без загрузки всего датасета пикера |
| `FlagIcon` | `{ code, … }` | Флаг страны, используемый в `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, который отображает резервную иконку при ошибке загрузки источника |

### Обратная связь и наложения {#feedback-and-overlays}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Уведомление внутри потока контента, а не у края страницы. Правила отображения ошибок в формах см. в разделе [Формы](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для областей интерфейса, над которыми нет `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Всплывающее окно, для работы с которым создан хук `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Перекрывающиеся аватары со счётчиком скрытых элементов |

### Графики {#charts}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Строки легенды, которые можно использовать отдельно от графика |
| `ChartLoading` | `{ sx, className, type }` | Скелетон в форме графика |

### Внутренние компоненты навигации {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` и `NavSectionMini`
составляют публичный API навигации и описаны выше. Составные части, из
которых они собраны — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`,
`NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` —
экспортируются на случай, если проекту понадобится структура навигации, не
покрытая четырьмя пресетами. Используйте их только в таких ситуациях: готовые
пресеты уже включают необходимое поведение для доступности.

### В других разделах {#elsewhere}

Компоненты `Map`, `MapMarker`, `MapPointPicker` и `MapCoverageLayer` описаны
на отдельной странице: [Карты](./maps.md). Поля ввода `Field.*` находятся в
разделе [Формы](./forms.md).

## Исследовательские документы {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ru" />

Пакет `@omnitron-dev/prism/components/research` добавляет конвейер обработки Markdown → типизированный документ → React с сохранением исходного текста. Импортируйте `@omnitron-dev/prism/components/research/styles.css` один раз. Поддерживаются GFM, стабильные Unicode-якоря заголовков, блоки примечаний (admonitions), вкладки, KaTeX и строгие диаграммы Mermaid. Функция `parseResearchMarkdown(source, documentId)` возвращает дерево документа, структуру заголовков и диагностические сообщения; атрибуты узлов сохраняют позиции в исходном тексте.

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

Используйте `$...$` / `$$...$$` для формул, блок кода `mermaid` для диаграмм и блок кода `prism` с содержимым `{"type":"quantity","version":1,"props":{"value":3}}` для зарегистрированного виджета. Конструкции `:::note`, `:::warning` и `:::tabs` со вложенными `:::tab{label="..."}` используют синтаксис директив. Пользовательские виджеты — это обычные React-компоненты на стороне хост-приложения с явной версионированной валидацией пропсов. Исходный текст не может импортировать JavaScript, регистрировать компоненты или предоставлять права доступа. Реестры принадлежат каждому конкретному документу, а не глобальному состоянию процесса. `TipTapRenderer` также предоставляет `nodeRenderers` и `inheritRegisteredNodes`; существующие глобальные регистрации продолжают поддерживаться по умолчанию, тогда как `ResearchDocument` отключает наследование.

Сырой HTML и неподдерживаемые конструкции остаются инертными и сопровождаются диагностикой по исходному коду. Неподдерживаемые движки диаграмм сохраняют исходный текст; Pintora не интерпретируется как Mermaid. TeX выполняется с отключённым режимом доверия (`trust`) и ограничениями на раскрытие макросов и размер. Исходный код Mermaid не может изменять конфигурацию рендерера; сгенерированный SVG очищается и отображается как изолированное SVG-изображение, сохраняя стили макета без вставки управляемого документом CSS на страницу. Активные элементы и ссылки удаляются; граница браузерного изображения отключает выполнение скриптов и загрузку внешних ресурсов. Смены темы сериализуются. Диаграммы центрируются до их естественной ширины и сжимаются до 75% на узких экранах перед появлением горизонтальной прокрутки; пользовательские рендереры могут переиспользовать `diagramMediaStyle(viewBox, fit)` и `useDiagramFontRevision(fontFamily)` из `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"` при рендеринге контента, использующего явные якоря заголовков `{#id}` и ссылки на фрагменты с пространством имён. Для рендеринга недоверенных или приватных сообщений компонент `Markdown` из `@omnitron-dev/prism/components/content-renderer` поддерживает `embeddedMedia="text"`, отображая описания изображений и оставляя обычные ссылки кликабельными. Ограничения на исходный текст, AST, блоки и рёбра ограничивают принимаемые входные данные, **но не время выполнения**: Mermaid работает в основном потоке браузера. Виджеты на стороне хоста должны самостоятельно соблюдать политики хоста по доступности, ресурсам, сети и правам доступа. Этот рендерер отвечает за представление, а не за проверку доказательств или предметно-ориентированную семантику доказательств. Хост-приложение отвечает за неизменяемый идентификатор ревизии, проверку дайджеста, авторизацию и публикацию. Неизвестные или сбойные блоки сохраняют исходный текст, а не маскируются под успешную верификацию.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ru" />

Блочный научный редактор на базе Tiptap/ProseMirror с тем же контрактом
Markdown, формул, диаграмм и виджетов, что и `ResearchDocument`.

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

Свойство `initialSource` намеренно задаёт только начальное состояние, а не
контролируемую строку при каждом нажатии клавиши. Заменяйте React-атрибут
`key` при загрузке другой редакции или явном разрешении конфликта. Обработчик
`onChange` получает синхронный неизменяемый снимок `ResearchSnapshot`
(`format`, `blocks`, `getSource()`); операция сохранения не ждёт отложенного
обновления. Сохраняйте возвращаемый Markdown, а не внутренний JSON
ProseMirror. За ревизии, авторизацию, запросы на сохранение, конфликты и
совместную работу отвечает хост-приложение.

| Проп | Назначение |
| ---- | ---------- |
| `initialSource` | Начальный Markdown. Исходный текст сохраняется для неизменённых блоков. |
| `onChange` | Снимок транзакции; храните последний снимок в `ref`, чтобы избежать повторного рендеринга всего приложения. |
| `ref` | Методы `getSnapshot()` и `focus()`. |
| `readOnly` | Блокирует как элементы управления, так и редактируемую область. |
| `maxSourceLength` | Ограничение длины исходного текста в кодовых единицах UTF-16, ограниченное глобальным лимитом парсера исследовательских документов. |
| `labels`, `previewLabels` | Подписи элементов управления редактора и общие подписи научного предпросмотра. |
| `widgets` | Явный локально ограниченный реестр `ResearchWidgets`. |
| `insertions` | Дополнительные шаблоны блоков `{ id, label, source, keywords? }`, предоставляемые хост-приложением. |
| `blockControls` | Показывать единое контекстное поле управления блоками (по умолчанию `true`). Клавиатурные команды остаются доступными даже при скрытии. |
| `className`, `sx` | Настройка оформления, совместимая с темой. |

Введите `/` в пустом абзаце, чтобы открыть палитру вставки. Заголовки, списки,
списки задач, код, строчные формулы и обычные таблицы GFM имеют редактируемую
структуру. Блочные формулы, диаграммы, зарегистрированные виджеты и
неподдерживаемый синтаксис сохраняют исходный текст как атомарные блоки с
научным предпросмотром и диалоговым окном исходного кода. Контекстная боковая
панель предлагает вставку и меню блока на уровне блока под курсором или
выделенного блока. Перетащите маркер захвата для изменения порядка; на
сенсорных устройствах используйте меню. Комбинация Ctrl/Command + Alt + Up/Down
перемещает текущий блок без использования указателя. Все три способа используют
транзакции ProseMirror на основе идентификаторов, отклоняют устаревшие
идентификаторы и сохраняют позицию курсора внутри перемещённого абзаца.
Каждая отдельная операция с блоком является независимым шагом отмены,
отделённым от соседнего ввода текста. Подписи `blockMenu` и `dragBlock` можно
локализовать. Для всего документа монтируется только одна боковая панель
управления; научный контент не дублируется во второе редактируемое DOM-дерево.
Редактирование всего документа и исходного кода блока являются явными
операциями. Переключение в режим `readOnly` закрывает открытые диалоги
редактирования и блокирует команды транзакций. Неподдерживаемые объединения
ячеек таблиц и операции, превышающие бюджет, отклоняются, а не сглаживаются или
обрезаются незаметно.

Незатронутые блоки сохраняют исходные окончания строк и синтаксис.
Отредактированные поддерживаемые блоки сериализуются с экранированием
Markdown. Это **не** означает гарантию побайтового сохранения после каждого
редактирования: перенос через буфер обмена HTML может канонизировать обычный
Markdown. Атомы формул, непрозрачный научный исходный код и поддерживаемое
форматирование сохраняются. Справочные ссылки (reference-style links),
выровненные таблицы и неизвестные конструкции остаются блоками исходного кода
вместо деструктивного приближения. Сессионные идентификаторы блоков не являются
стабильными идентификаторами публикаций или цитирований; храните неизменяемый
идентификатор редакции и локаторы исходного текста в модели приложения.

Научные предпросмотры активируются при приближении к области просмотра
(viewport). React не перерисовывает родительский документ при каждой
транзакции; сериализация неизменённых блоков кэшируется по неизменяемому узлу
ProseMirror. Сериализация и структурная валидация по-прежнему имеют сложность,
пропорциональную размеру документа, а React-представления узлов (node views)
также требуют ресурсов. Измеряйте задержку ввода в браузере отдельно от
парсинга и сериализации; гарантии редактирования за константное время или
работы с документами произвольного размера не предоставляются.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ru" />

Настраиваемая рабочая область на базе React Flow для типизированных связей знаний. Модель данных не зависит от координат узлов React Flow. Отношение является полноправным узлом с упорядоченными именованными входными и выходными вхождениями; оно не сводится к несвязанным попарным рёбрам.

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

Компонент не верифицирует само отношение. Хост-приложение определяет, представляет ли оно цитирование, гипотезу, вывод или иную связь. Повторяющиеся участники в разных ролях сохраняются, а циклы допускаются. Валидация входных данных отклоняет дублирующиеся идентификаторы и висячие ссылки. Идентификаторы сущностей и отношений имеют независимые пространства имён.

| Свойство | Назначение |
| -------- | ---------- |
| `data` | Объект `KnowledgeGraphData` с сущностями и отношениями. |
| `visibleBudget` | Максимальное количество видимых узлов сущностей и отношений; по умолчанию 300. |
| `labels` | Локализованные элементы управления, инструкции и диагностические сообщения. |
| `onSelect` | Выбор сущности или отношения, включая сброс выделения. |
| `layout` | Переданные хостом координаты для `KnowledgeProjection`. |
| `onLayoutChange` | Визуальные координаты после перетаскивания; не является семантической мутацией графа. |
| `renderDetails` | Инспектор хоста для выбранного объекта. |
| `height` | Высота карты, по умолчанию 560px. |
| `edgeLabelGap` | Минимальный зазор в координатах холста между измеренными метками ролей и узлами; по умолчанию 8. |
| `edgeLabelMaxWidth` | Максимальная ширина метки до переноса строки в единицах холста; по умолчанию 240. |
| `className`, `sx` | Стилизация и интеграция с темой. |

Индекс с возможностью поиска и карта используют общее выделение. Кнопка разворачивания открывает доступную полноэкранную рабочую область, диалоговое окно которой получает доступное имя из видимого заголовка графа (`aria-labelledby`), сохраняя текущее выделение и раскладку; клавиша Escape или кнопка сворачивания закрывает диалог и возвращает фокус клавиатуры на кнопку разворачивания (`labels.title`, `labels.expand` и `labels.collapse` локализуют эти элементы управления). Доступные с клавиатуры элементы управления индексом и представление в виде списка служат альтернативой пространственной навигации. Ограниченная окрестность включает отношение только целиком со всеми его конечными точками. Интерфейс явно сообщает об опущенных отношениях. Работа с большим графом начинается с индекса, из которого пользователь выбирает окрестность; отсутствие ребра в текущем представлении не означает отсутствия связи. Передавайте только авторизованные данные: этот бюджет отображения не является механизмом контроля доступа, ограничением хранения или заменой серверной пагинации. Сетка по умолчанию представляет собой детерминированную стартовую раскладку, а не причинно-следственное упорядочивание. При передаче координат используйте `entityNodeId` и `relationNodeId`.

Метки ролей используют общий измеренный слой размещения. Каждое упорядоченное вхождение сохраняет свой полный текст и идентификатор, включая повторяющихся участников. Prism измеряет отрендеренную рамку метки, переносит длинные названия ролей и размещает рамки без пересечения с другими метками и узлами. Смещённые метки соединяются пунктирной выносной линией с серединой собственного пути. Размещение детерминировано для измеренной геометрии; оно не претендует на глобальную минимальность раскладки и не кодирует семантический приоритет через положение.

Компонент пересчитывает размещение при изменении путей, текста, шрифтов или размеров узлов. Панорамирование и масштабирование трансформируют единую геометрию пространства. Элемент управления подгонкой масштаба учитывает метки, выходящие за границы узлов; последующие изменения сохраняют текущую область просмотра пользователя. Все допущенные рёбра остаются смонтированными, поэтому отсечение по области просмотра не может незаметно отбросить роли или изменить их размещение. При этом `visibleBudget` по-прежнему ограничивает допущенную проекцию инцидентности. Выберите линию, чтобы просмотреть её отношение и полный упорядоченный список портов; индекс с поиском остаётся клавиатурной альтернативой. Используйте `useKnowledgeNavigation` из `@omnitron-dev/prism/components/knowledge-graph` для управления навигацией по вложенным окрестностям (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) с сохранением фокуса.

### Выбор движка и область применения {#engine-choices-and-scope}

Научный редактор расширяет существующий стек Tiptap/ProseMirror, позволяя избежать второй несовместимой модели документа. BlockNote предоставляет готовую блочную работу поверх ProseMirror; Lexical предлагает другую модель состояния редактора и систему плагинов; Slate/Plate, Milkdown, Editor.js и Quill задают иные контракты интеграции. Ни одно из этих решений не является автоматически более быстрым для данной нагрузки. Выбранный подход сохраняет дизайн MUI под управлением хоста Prism, сохранность Markdown и научный рендеринг в рамках единого контракта. Подписки на транзакции и изолированный рендеринг React спроектированы с учётом [рекомендаций по производительности Tiptap](https://tiptap.dev/docs/guides/performance).

Для интерактивных инспектируемых диаграмм связей используется React Flow. На основе его [рекомендаций по производительности](https://reactflow.dev/learn/advanced-use/performance) реализованы стабильные компоненты узлов, мемоизированные проекции и ограниченные представления. Рендереры на базе Canvas или WebGL, такие как Cytoscape или Sigma, остаются возможным выбором на уровне хост-приложения для агрегированных обзоров после замера реального масштаба. Текущий компонент не является неограниченным холстом на миллион узлов или движком семантического логического вывода. Оба компонента поддерживают метки, данные, политики и реестры расширений, принадлежащие приложению; ни один из них не требует конкретного предметного бэкенда.

Исследовательский редактор Prism представляет собой независимо реализованный интерфейс на открытом ядре Tiptap/ProseMirror. Он не включает платный шаблон Tiptap Notion. Блочный стиль взаимодействия не является форматом хранения или моделью доказательства. Совместная работа в реальном времени, долговременные идентификаторы блоков, офлайн-черновики, предметно-ориентированные семантические команды и проверка доказательств требуют явных протоколов со стороны хоста и не подразумеваются наличием блочных элементов управления. Браузерный приёмочный набор тестов охватывает реальное перетаскивание, перемещение с клавиатуры, узкие тёмные макеты, доступность и точные сериализованные снимки исходного текста. Отдельный тестовый сценарий ввода в документе из 2000 блоков фиксирует тайминги от beforeinput до кадра анимации; это локальные диагностические замеры, а не полевые показатели INP или заявление о самом быстром редакторе.

### Дополнительные экспортируемые компоненты {#additional-exported-components}

| Компонент / вспомогательная функция | Точка входа | Назначение |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Селектор эмодзи с поиском (набор данных ~80 КБ после gzip; импортируйте через этот подпуть, чтобы ограничить загрузку областью маршрута) |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Доступная панель пагинации на основе непрозрачных курсоров (`first`, `previous`, `next`, `pending`, `labels`, `status`) с сохранением фокуса |
| `<Rail>` | `@omnitron-dev/prism/components` | Горизонтальная лента элементов с CSS scroll-snap, адаптивным `itemWidth` и стрелками прокрутки, реагирующими на наведение |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Индикатор статуса обратного отсчёта с учётом локали, переходящий по состояниям `later` → `soon` → `urgent` → `overdue`, со всплывающей подсказкой `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Сворачиваемый слот размещения в форматах `tile`/`banner`/`compact` с состоянием загрузки, сохраняющим геометрию макета |
| `useAccordion` | `@omnitron-dev/prism/components` | Вспомогательный хук состояния управляемого и неуправляемого аккордеона |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Императивный триггер предохранителя и вспомогательные функции разбора кадров стека |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Плагин спойлеров для Markdown и вспомогательные функции преобразования HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Настраиваемые примитивы и расширения панели инструментов TipTap |

## Выборочный импорт компонентов {#opt-in-component-imports}

Console импортирует свои компоненты через выделенные точки входа пакета. Каждая точка входа содержит как JavaScript, так и объявления типов в публикуемой сборке, поэтому приложения могут использовать навигацию, компоненты обратной связи и таблицы данных без загрузки карт или редакторов форматированного текста.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Следующие группы компонентов можно импортировать независимо:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs` (а также выделенные подпути таблиц стилей `*/styles.css` для `chart`, `content-renderer`, `knowledge-graph`, `map`, `research` и `research-editor`).

Используйте `@omnitron-dev/prism/core` для `PrismProvider` и его основных хуков, `@omnitron-dev/prism/ui` для легковесных примитивов MUI v9 и `PrismDatePicker`, `@omnitron-dev/prism/layouts` для композиции макетов, `@omnitron-dev/prism/state` для хранилищ и `@omnitron-dev/prism/netron` для RPC и защитников авторизации. Корневой реэкспортирующий модуль остаётся совместимым, но выборочные импорты дают потребителю более точный контроль над графом зависимостей.

## Смотрите также {#see-also}

- [Блоки](./blocks.md) — полностраничные композиции, собранные из компонентов
- [Макеты](./layouts.md) — компоненты оболочки приложения
- [Формы](./forms.md) — `<Field>` и формы на основе схем
- [Каталог хуков](./hooks-catalog.md) — все 55 хуков React
- [Тема](./theme.md) — цвета, типографика, тёмная тема
