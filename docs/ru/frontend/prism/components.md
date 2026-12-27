---
sidebar_position: 2
id: "ru/frontend/prism/components"
slug: "/ru/docs/frontend/prism/components"
title: "Каталог компонентов"
description: "Покомпонентный справочник виджетов в Prism."
locale: "ru"
canonicalId: "frontend/prism/components"
canonicalSha256: "88dd242d3d87f241"
---

# Каталог компонентов {#components-catalog}

Выберите задачу, попробуйте пример и откройте **Source code**, чтобы изучить TypeScript-код.
Справочник остаётся доступным и при отключённом JavaScript.

| Задача | Перейти к |
| --- | --- |
| Объяснить ошибку или показать прогресс | [Статус и обратная связь](#status--feedback) |
| Предложить перезагрузку без потери черновика | [Уведомления об обновлениях](#update-notices) |
| Представить записи | [Отображение данных](#data-display) |
| Переключаться между экранами | [Навигация](#navigation) |
| Собрать ввод пользователя | [Формы](#input--form) |
| Организовать страницу | [Утилиты макета](#layout--utility) или [макеты страниц](./layouts.md) |
| Собрать рабочее пространство для документов | [Макет документа](#doclayout) или [исследовательские рабочие пространства](./research.md) |

Для готовых разделов экрана используйте [блоки](./blocks.md).
Перед интеграцией компонента проверьте [импорты](#per-component-subpaths) и [поведение клавиатуры](#accessibility--across-the-catalog).

## Статус и обратная связь {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Этот пример изначально находится в корректном состоянии. Нажмите **Show validation error**, чтобы изучить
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

| Проп | Тип | По умолчанию | Примечания |
| ---- | --- | ------------ | ---------- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Определяет иконку и цвет |
| `title` | `ReactNode` | — | Жирная заглавная строка |
| `onClose` | `() => void` | — | Отрисовывает кнопку закрытия |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Визуальная выразительность |
| `icon` | `ReactNode \| false` | (определяется автоматически) | Переопределение (или `false`, чтобы скрыть) |
| `closable` | `boolean` | `false` | Показывать кнопку закрытия |

**`<FormAlert>`** — канонический элемент для **встроенных** ошибок форм
(всплывающие уведомления toast/snackbar предназначены только для временных фоновых
событий). По умолчанию используется `severity="error"`; передавайте текст сообщения как
**children** (пропа `error` нет). Использование в паре с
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
приложение и отрисовывайте его уведомление над маршрутизатором. Функция чтения принадлежит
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

Приведённая выше функция чтения сравнивает только идентификаторы сборок. Для технического обслуживания используйте доверенный
эндпоинт статуса, который явно разрешает или завершает блокировку. Определите, как
отображать каждое состояние, прежде чем включать блокирующую реакцию.

| Снимок состояния | Что видит пользователь | Когда меняется |
| --- | --- | --- |
| `current` | Нет уведомления | Также исходный серверный снимок состояния до первого чтения. |
| `scheduled` | Неблокирующее объявление | Необязательное поле `checkAt` в миллисекундах эпохи Unix запрашивает повторное чтение. Достижение этого времени не может запустить блокировку. |
| `holding` | Модальное окно с обязательным `title` | Подтверждённый статус или `updates.hold(data)` после аутентифицированного отказа на время обслуживания. |
| `unconfirmed` | Блокирующее уведомление остаётся открытым | Чтение не удалось или потеряно соединение во время блокировки. Предложите `updates.refresh()`. |
| `available` / `load-error` | Неблокирующее уведомление с предоставленным вами действием | Другая сборка или ошибка предзагрузки Vite. Сама по себе ошибка ресурса не доказывает наличие обновления. |

`useUpdateMonitor` запускает и освобождает наблюдатель вместе со своим компонентом.
Интервалы по умолчанию составляют 60 секунд в обычном режиме и 5 секунд при блокировке.
Тайм-аут чтения — 5 секунд. Скрытые или находящиеся в офлайне вкладки приостанавливают опрос и
выполняют повторную проверку при возвращении. Сама по себе ошибка чтения не может снять блокировку. Оставляйте
форму смонтированной под модальным окном. Нажатие Escape и клик по фону не могут закрыть
его. Монитор никогда не перезагружает вкладку и не повторяет операцию пользователя.
Посмотрите, как [Console обрабатывает сбойный маршрут](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` также экспортирует `<NotificationCenter>` —
доступное с клавиатуры диалоговое окно уведомлений, используемое в Console и совместных
исследовательских рабочих пространствах. Открытие диалога никогда не отмечает элементы прочитанными автоматически;
хост-приложение передаёт авторизованные постраничные элементы `items: NotificationCenterItem[]`,
`unreadCount`, состояние фильтра `unreadOnly`, а также колбэки `onOpenItem`, `onMarkRead` и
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

Временные глобальные уведомления. Монтируются один раз с помощью `<PrismProvider>`;
вызывайте из любого места:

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
| ---- | --- | ------------ |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (мс) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` также предоставляет сокращённые методы `success` / `error` / `warning` /
`info` / `close`. Максимальное количество уведомлений в стеке настраивается на
уровне провайдера (`maxSnackbars`).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ru" />

`<ConfirmDialog>` — управляемый компонент: передавайте `open` /
`onClose` / `onConfirm` (хука `useConfirmDialog` не существует):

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

`onConfirm` может быть асинхронным — передайте `loading`, чтобы показывать индикатор загрузки
во время выполнения. Также экспортируется готовый пресет `<DeleteDialog>`.

Для длительных операционных проверок, где заголовок и кнопки принятия решения должны оставаться
видимыми при прокрутке подтверждающих материалов, `@omnitron-dev/prism/components/confirm-dialog`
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

Не передавайте `onClose`, пока проверку нельзя безопасно закрыть; после закрытия фокус возвращается к
триггеру через `useOverlayFocusReturn`.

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

Стандартная всплывающая подсказка MUI с интеграцией темы Prism. Оборачивайте ею
единственный дочерний элемент (не фрагмент).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="ru" />

Полноэкранная панель загрузки — типичный сценарий использования в качестве fallback для Suspense:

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

`<Skeleton>` оборачивает Skeleton из MUI (`variant`: `text` /
`circular` / `rectangular`). Для составных заполнителей используйте
специализированные экспорты `<CardSkeleton>` и `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="ru" />

Дружелюбная карточка пустого состояния. Используйте её в каждом списке, который может оказаться пустым.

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

`illustration` и `icon` принимают `ReactNode` (встроенных
именованных иллюстраций нет). `icon` отрисовывается внутри
круглой цветной подложки; `illustration` отрисовывается как есть.
`SearchEmptyContent` и `LoadingEmptyContent` являются готовыми
пресетами.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="ru" />

`fallback` принимает единственный объект `FallbackProps`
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
обработчиков событий — они передаются глобальным обработчикам ошибок `window`.
Не указывайте `fallback`, чтобы использовать встроенный экран ошибки (с подробностями стека
в режиме разработки).

Разместите предохранитель маршрута вокруг outlet и держите постоянные редакторы
за его пределами. Если новое значение `resetKeys` вызывает сбой, предохранитель
показывает fallback один раз. Последующее изменение ключей сбрасывает
уже отображаемый fallback. Это предотвращает повторные попытки загрузки сбойного маршрута в
рамках одного и того же обновления.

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

`CountdownRing` ведёт обратный отсчёт до **конечного срока** (`Date` или строка
ISO), а не заданной длительности: он корректно переживает повторное монтирование и
перевод вкладки в фоновый режим, с которыми таймер длительности не справляется.
`totalMs` служит только знаменателем для заполненной доли — не указывайте
его, и кольцо начнёт заполненным полностью. Оно переключается на `warningColor` ниже
порога `warningThresholdMs` и на `expiredColor` после истечения срока.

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
`change` (процентное значение, отображаемое с направлением изменения), `icon`,
`color`, `subtitle` и `loading`. Компонент расширяет
`Omit<CardProps, 'children'>`, поэтому `title` является допустимым пропом —
он унаследован от `Card`, — но задаёт *заголовок карточки*, а не
статистический показатель. Плитка, которой переданы `title` и `total`,
отобразит заголовок с пустым значением под ним, поэтому такая ошибочная пара
на первый взгляд не выглядит сломанной.

| Проп | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Визуальная выразительность |
| `title` | `ReactNode` | — | Заголовок в шапке карточки |
| `subheader` | `ReactNode` | — | Подзаголовок в шапке карточки |
| `headerAction` | `ReactNode` | — | Слот в правом верхнем углу шапки |
| `actions` | `ReactNode` | — | Строка действий в нижней части |
| `disablePadding` | `boolean` | `false` | Отключить внутренние отступы содержимого |

`Card` расширяет компонент `Card` из MUI, поэтому пропы MUI (`onClick`, `elevation`,
`sx`, …) передаются напрямую. Также экспортируются `CardSection` и `StatCard`.
Карточки обычно располагают внутри `<Grid>` — сам по себе `<Card>` за раскладку не отвечает.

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
| `src` | `string` | — | URL изображения; при отсутствии отображаются инициалы |
| `name` | `string` | — | Используется для инициалов и текста `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Точка-индикатор статуса |
| `badge` | `ReactNode` | — | Значок в углу (например, счётчик) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Резервный вариант **детерминирован** — одно и то же имя всегда даёт
одинаковые цвет и инициалы, поэтому пользователей можно визуально различать
даже без фотографий.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ru" />

`<Badge>` оборачивает `Badge` из MUI (используйте `badgeContent` / `variant="dot"`).
Для наложения счётчика удобнее вспомогательный компонент `<CountBadge>` (с пропом `count` /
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

`max` ограничивает отображаемое значение, добавляя суффикс `+` (`99+`);
`variant="dot"` показывает цветную точку без числа.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ru" />

Низкоуровневая таблица. Для большинства таблиц в приложении лучше использовать
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) или
`<AdminDataTable>` (реэкспортируется из `components/admin-filters`),
которые добавляют фильтрацию, сортировку, пагинацию и действия над строками.

`<Table>` настраивается декларативно через конфигурацию — передайте `columns` + `data`
(это не композиция в стиле MUI из `<TableRow>` / `<TableCell>`):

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

Начиная с Prism 0.4.13 задавайте `rowHeader: true` для столбца, который идентифицирует каждую запись. Его ячейки становятся нативными заголовками строк, благодаря чему программа чтения с экрана может определить запись при озвучивании показателя в другом столбце.
Компонент также поддерживает пропы `selectable`, `sortable`, `paginated`
и `loading` (см. `TableProps`). И `Table`, и `AdminDataTable` используют
ограниченную область просмотра `TableViewport` с поддержкой фокуса с клавиатуры и локализуемым пропом `scrollLabel`.
Пагинация остаётся за пределами области прокрутки и подстраивается под ширину контейнера;
`maxHeight` ограничивает высоту области строк. Закреплённые ячейки заголовка используют непрозрачную поверхность темы.
Строки с `onRowClick` реагируют на нажатие Enter и пробела, когда фокус находится на самой строке;
события клавиатуры от вложенных элементов управления сохраняют своё исходное поведение.

Чтобы столбцы оставались читаемыми, используйте `TableColumn.minWidth` или проп `sx` таблицы.
`AdminDataTable` принимает `minWidth` для всей таблицы и `ColumnDef.minWidth` для
отдельных столбцов. Для составной таблицы MUI переиспользуйте ту же область просмотра напрямую:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Размещайте пагинацию за пределами `TableViewport`. Этот компонент предоставляет только область прокрутки,
а не данные строк, сортировку или вторую реализацию пагинации.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="ru" />

Обёртка над ApexCharts со значениями по умолчанию, учитывающими тему оформления.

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

`useChart` объединяет ваши переопределения со значениями по умолчанию из темы Prism
(цвета, линии сетки, всплывающие подсказки, шрифты). Всегда используйте этот хук
вместо передачи сырых параметров ApexCharts — это сохранит единый стиль оформления.

Отдельная точка входа `components/chart` не включает графики в основной
реэкспорт компонентов приложения. Библиотека построения графиков загружается лениво. Числовые значения высоты резервируют
место под график на время загрузки; обёртка может сжиматься внутри рабочих областей flex/grid.
Всплывающие подсказки и легенды наследуют активную тему, включая пользовательские префиксы CSS-переменных.
Настройка `prefers-reduced-motion` отключает анимацию, даже если она явно включена в параметрах вызова.

Для операционных временных рядов используйте прямые линии, явные единицы измерения и метки локального времени
или UTC. Значение `{ x, y: null }` обозначает пропущенные отсчёты; не подставляйте ноль и не соединяйте
длинные разрывы. Обеспечьте доступное имя (`role="img"`, `aria-label`) и табличную
альтернативу, когда важны точные значения. Элементы выбора должны быть обычными
кнопками с управлением с клавиатуры, размещёнными вне изображения. `ChartLegends` переносит длинные подписи на следующую строку.

Поддерживаемые значения `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Типа `column` нет — используйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="ru" />

Слайды передаются как **дочерние элементы (`children`)** (а не через проп-массив `slides`):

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
| `pauseOnHover` | `boolean` | — |
| `loop` | `boolean` | — |
| `dots` | `boolean` | — |
| `arrows` | `boolean` | — |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | — |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="ru" />

Управляйте состоянием открытия и текущим индексом через `useLightbox`, затем передайте
`getLightboxProps()` через спред-оператор в `<Lightbox>` (который принимает массив `slides`).
Пропа `controller` нет:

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
счётчик, опциональные кнопки скачивания и отправки.

### Выбор точки на карте {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="ru" />

Выберите точку на локальном слое GeoJSON, перемещайте карту или сбросьте выбор. Пример работает со встроенным воркером карты и собственными данными.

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

Добавляет контейнер с заданным соотношением сторон через `ratio` (без смещения макета),
запасной вариант при ошибке (URL `fallbackSrc` или `ReactNode` в `fallback`),
ленивую загрузку по умолчанию (отключается через `disableLazy`) и необязательный
`placeholder` на время загрузки. (Проп называется именно `ratio`, а не `aspectRatio`.)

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
тегов пропорционально `postCount`. При `variant="list"` вместо облака отображается
ранжированный список. Обработчик `onTagClick` получает объект тега целиком.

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
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Цепочка навигационных ссылок |
| `heading` | `string` | — | Заголовок страницы над цепочкой навигации |
| `activeLast` | `boolean` | `false` | Оставить последний элемент цепочки кликабельным |
| `backHref` | `string` | — | Показывает стрелку «Назад» перед заголовком |
| `action` | `ReactNode` | — | Слот для действия справа |
| `linkComponent` | `ElementType` | — | Компонент `Link` маршрутизатора для клиентской навигации |

Передайте `linkComponent` (например, `Link` из react-router), чтобы
ссылки в хлебных крошках работали на стороне клиента. Укажите реальные
адреса для родительских пунктов, а текущую страницу оставьте без `href`.
Текущая страница объявляется с помощью `aria-current="page"`. На этом сайте
применяется исправление Prism, которое сохраняет читаемость обоих уровней
в активной теме до гидратации.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ru" />

Выпадающее меню. Используется в паре с `<IconButton>` или любым другим триггером:

Компонент `<Menu>` управляется конфигурацией — передайте `items`
(массив `MenuItemDef[]`), а состоянием открытия и привязки (anchor)
управляйте с помощью хука `useMenu`. Отдельных дочерних компонентов
`<MenuItem>` / `<MenuDivider>` здесь нет:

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

Многоколоночное выпадающее меню для сайтов с глубокой навигацией. Оно
управляется конфигурацией — передайте массив `data` (дочернего компонента
`<MegaMenuColumn>` не существует). Используйте `MegaMenu` (автоматический выбор)
или явные варианты `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Компактные карточки для навигационных разделов. `<NavCard>` выполняет переход
через `to` + `linkComponent` (а не `href`); `icon` имеет тип `ReactNode`.
`<NavCardGrid>` автоматически переносит элементы на основе `minTileWidth`
(а не фиксированного количества `columns`):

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

Конструктор навигации для боковой панели. `<DashboardLayout>` использует его
внутри себя, но вы можете применять его и отдельно:

Управляется свойством `data` — массивом секций, каждая из которых
содержит необязательный `subheader` и массив `items` (активное состояние
определяется из маршрутизатора автоматически):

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

Явные варианты компоновки: `NavSectionVertical` / `NavSectionHorizontal` /
`NavSectionMini`.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="ru" />

Индикатор загрузки в верхней части страницы — отображается во время
переходов между маршрутами. Передайте ему текущий `pathname` (и при
необходимости `search`) из маршрутизатора; при их изменении индикатор
завершает работу:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (по умолчанию 100 мс) предотвращает мерцание при быстрых переходах.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="ru" />

`<Stepper>` управляется конфигурацией — передайте массив `steps`
(отдельного компонента `<Step>` нет):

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

По умолчанию располагается горизонтально; передайте `orientation="vertical"`
для вертикального бокового шагового индикатора. `StepperActions` + `useStepper`
обеспечивают привязку действий «далее», «назад» и «сброс».

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ru" />

Отдельного компонента `<Tab>` не существует. Вы можете либо передать
массив `tabs` из элементов `{ value, label, content }`, либо скомпоновать
дочерние компоненты `<TabPanel>` — `<Tabs>` построит панель вкладок из
`value` / `label` каждой панели и отобразит активную. `onChange` получает
новое значение напрямую.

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

Хук `useTabs` управляет состоянием активного значения, если вам нужно
работать с ним вне компонента.

Неуправляемые вкладки выбирают доступный элемент. Если отключены все элементы,
активная панель отсутствует. Для предпросмотра только для чтения или
представления, ожидающего гидратации, храните выбор в управляемом состоянии
через `value` и `onChange`. Выбранное содержимое остаётся читаемым, пока
`disabled` блокирует ввод; последующее включение вкладок сохраняет этот выбор.

Чтобы отдельные вкладки можно было закрывать, задайте `closable: true` для
каждого элемента и передайте `onClose(value)`. Значок закрытия является частью
этой вкладки, а клавиша **Delete** запрашивает закрытие, когда вкладка находится
в фокусе. Нажатие кнопки закрытия не выбирает неактивную вкладку.
`closeDisabled` приостанавливает возможность закрытия, оставляя выбор вкладки
доступным; `closeLabel` задаёт локализованное доступное имя. Те же параметры
работают и для дочерних элементов `TabPanel`. Закрытие — это запрос:
вызывающий код отвечает за подтверждение и удаление, а также за выбор вкладки
в управляемом режиме. После удаления фокус переходит к следующей доступной
вкладке или к предыдущей, если закрыта последняя. Когда удалены все вкладки,
вызывающий код должен перевести фокус на элемент создания новой вкладки или
другое логически следующее действие. По умолчанию вкладки остаются незакрываемыми.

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

Оберните содержимое в `<ScrollSpyProvider>`, отметьте каждую отслеживаемую
область с помощью `<ScrollSpySection id="…">` и считывайте видимый сейчас
раздел из хука `useScrollSpy()` (`activeId`) для управления собственной
навигацией. Готового виджета навигации «всё в одном» вида `<ScrollSpy items={…}>` нет:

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

Отслеживает, какой раздел находится в области видимости, через `activeId`.
Используется на страницах документации.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ru" />

Прокручивает окно обратно наверх при каждом изменении маршрута —
передайте текущий `pathname` из маршрутизатора:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Этот компонент сбрасывает прокрутку при навигации — это не плавающая
кнопка «Наверх». Для неё используйте хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="ru" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кроссбраузерная стилизация нативной прокрутки. При использовании точного
указателя (мыши) ползунок прозрачен в состоянии покоя и появляется при
наведении на контейнер или при фокусе клавиатуры внутри него. Изменение
видимости не влияет на размер области прокрутки. При сенсорном вводе и в
режиме принудительных цветов (forced-colors) нативные элементы управления
остаются заметными.

`autoHide` по умолчанию имеет значение `true`; задайте `autoHide={false}`,
чтобы ползунок отображался постоянно. `hideScrollbar` по-прежнему явно
скрывает полосу прокрутки, сохраняя саму возможность прокрутки. Общий базовый
CSS обеспечивает такое же поведение для вложенных областей с переполнением.

## Ввод и формы {#input--form}

### `Field` (пространство имён: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="ru" />

`Field` — это **пространство имён** полей ввода, интегрированных с react-hook-form: вы используете `<Field.Text>`, `<Field.Select>`, `<Field.Number>` и т. д., а не единый полиморфный элемент `<Field>`. Каждое поле считывает данные из окружающего `FormProvider` из react-hook-form по параметру `name`:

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

Доступные элементы включают `Field.Text`, `Field.Select`, `Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`, `Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`, `Field.Slider`, `Field.DatePicker`, `Field.TimePicker`, `Field.DateTimePicker`, `Field.Code`, `Field.Upload`, `Field.Phone`, `Field.CountrySelect`, `Field.Editor` и другие.

Каждое текстовое поле расширяет пропы `TextField` из MUI следующими свойствами:

| Проп | Тип | Примечания |
| ---- | ---- | ----- |
| `name` | `string` | Сопоставляется с полем react-hook-form (обязательно) |
| `rules` | `RegisterOptions` | Правила валидации react-hook-form для конкретного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Унаследованы от `TextField` из MUI |

Когда вы оборачиваете форму в [`<SchemaProvider>`](./forms.md), сообщения схем Zod передаются в поля (с поддержкой i18n); `rules` переопределяет их для конкретного поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ru" />

Небольшой индикатор статуса/категории (не HTML-элемент формы `<label>`). Используйте `color` + `variant` для статусных бейджей; `StatusLabel` и `BooleanLabel` — это готовые пресеты:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Изолированная точка входа — `@omnitron-dev/prism/components/label`. Доступны варианты `soft` (по умолчанию), `filled`, `outlined` и `inverted`. Цветные метки в варианте `soft` вычисляют контраст относительно их полупрозрачной заливки, наложенной поверх поверхности `paper` темы, а не только относительно цвета `paper`. Они выбирают тон с контрастом не менее 4.5:1 для мелкого текста, при необходимости используя расширенную тональную шкалу Prism. Это также учитывает пресеты с инвертированными тональными ролями для тёмной темы. Метки в варианте `inverted` используют для сравнения свою белую поверхность.

Цвета остаются привязанными к CSS-переменным темы и пользовательскому префиксу. Обычные палитры MUI без подходящего тона или фирменные цвета, которые могут быть вычислены только браузером, откатываются к семантическому тексту. Проп `sx` позволяет переопределить оформление; при изменении цвета поверхности или текста проверяйте итоговый контраст. Дополняйте цветовое кодирование текстовым статусом и используйте читаемые размеры текста внутри масштабируемых визуализаций.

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

Когда `debounce > 0`, `onChange` срабатывает через указанное количество миллисекунд после того, как пользователь перестал печатать (получает исходную строку) — это избавляет от необходимости подключать `useDebouncedValue` в каждом месте вызова. Кнопка очистки встроена. `aria-label` задаёт имя поля независимо от его placeholder; `clearTooltip` задаёт подсказку для кнопки очистки.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ru" />

`<DateRangePicker>` — это диалоговое окно, управляемое хуком `useDateRangePicker`: передайте в него возвращаемые хуком свойства через spread-оператор (даты представляют собой значения Day.js):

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

`variant` принимает значение `'input'` (по умолчанию) или `'calendar'`; передайте `translations` для локализации диалога. Также экспортируется `<DateRangeInput>` (встроенная форма из двух полей).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ru" />

Для ввода длительности (TTL, таймауты). Значение представляет собой длительность **в секундах** (`null` = постоянно/бессрочно):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` получает `number | null` (в секундах). Передайте `labels` для локализации обозначений единиц измерения.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ru" />

Выпадающий список стран по стандарту ISO 3166 с флагами и поиском. Он **не содержит встроенных ресурсов** — потребитель сам передаёт список `options` (и опционально резолвер `getFlagSrc`); Prism не включает данные о странах в бандл:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значение и аргумент обработчика изменений представляют собой код ISO 3166-1 alpha-2 в нижнем регистре.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ru" />

Текстовый редактор форматированного текста на базе TipTap и компонент для чтения. Проп `toolbar` принимает **пресет** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) или явную конфигурацию `{ items: [...] }` — а не просто массив:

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

Изменения передаются синхронно при транзакции редактора; выполняйте debounce ресурсоёмкого сохранения или предпросмотра на стороне хоста, а не в основном черновике.

Формат хранения — JSON-документ TipTap: он переносим между режимами редактирования и просмотра, индексируется для полнотекстового поиска и безопаснее сырого HTML. (Экспортируемый рендерер называется `TipTapRenderer` — обратите внимание на заглавную букву T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ru" />

Используйте выделенную точку входа для отображения сохранённых документов TipTap, Markdown или HTML. Если контент содержит подсвеченный код, импортируйте таблицу стилей один раз во входном файле приложения. Рендерер сам выбирает формат на основе полученного контента.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Пропы: `content`, `compact`, `className`, `sx`, `markdownComponents` и `routerLinkComponent` (передайте `Link`, интегрированный с маршрутизатором, чтобы внутренние ссылки обрабатывались на стороне клиента).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ru" />

Палитра команд в стиле `Cmd+K`. Она самостоятельно управляет состоянием открытия через `triggerKey` (по умолчанию `'k'` + модификатор платформы) — достаточно передать `actions`:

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

Каждое действие имеет вид `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`. Нечёткий поиск работает по `title` и `keywords`; навигация — клавишами со стрелками и Enter; Esc закрывает палитру. Передайте `open` / `onOpenChange` для управляемого режима.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ru" />

Панель фильтров над таблицами администрирования — поддерживаются типы фильтров `search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range`. Состояние централизовано: объявите `filters` (`FilterConfig[]`), храните единый объект `values` и обновляйте его через единый `onChange`:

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

Каждый фильтр имеет структуру `{ key, type, label, options?, … }`. Модуль также экспортирует `AdminDataTable`, `StatusChip` и `AmountCell` для административных таблиц. (Экспорта `<AdminFilters>` и встроенной функции сохранения как представления нет.) Элементы управления переносятся в пределах доступной ширины. Фильтр `search` расширяется, чтобы занять свободное пространство; выпадающие списки и контролы диапазонов сжимаются до того, как смогут выйти за пределы контейнера. Используйте не более одного поля поиска с задержкой ввода на одну панель.

Диапазоны дат сохраняются в `<key>From` и `<key>To`; числовые диапазоны — в `<key>Min` и `<key>Max`. Обновление диапазона дат передаёт оба конца за один вызов `onChange`, сохраняя остальные значения фильтров. Частичный диапазон, включая числовой ноль, считается активным и может быть сброшен. `onReset` позволяет хосту восстановить собственные значения по умолчанию.

## Макет и утилиты {#layout--utility}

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

Используйте `width` для привязки слева/справа и `height` для привязки сверху/снизу (предустановленного пропа `size` нет). Варианты задаются через проп `variant`:
- `temporary` (по умолчанию) — перекрывает контент, закрывается по клику на затемнённую область
- `persistent` — сдвигает контент
- `permanent` — видна всегда

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ru" />

Обёртка для контента в виде вертикального стека (согласованный `gap` между секциями, опциональный `fill`). Она **не** отрисовывает заголовок или хлебные крошки — скомбинируйте её с `<Breadcrumbs>` и заголовком сверху либо используйте макет страницы. Для хлебных крошек используйте отдельный компонент `<Breadcrumbs>` (описан выше):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ru" />

Используйте `DocSidebar` для списка страниц и `DocSectionNav` для заголовков внутри текущей страницы. Назначьте каждой странице стабильный ID и `href`, чтобы её можно было открыть в другой вкладке. Передайте ID текущей страницы в `activeId`. Для раздела, который только группирует темы, укажите `children` и опустите `href`.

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

При статическом макете Lumen компонент `DocSidebar` регистрирует инициализатор для текущей страницы автоматически. Пользовательский указатель может использовать такое же поведение. Поместите его корень **внутрь** прокручиваемого `nav` или `aside`. Используйте стабильные значения `title` и ID первого элемента как на сервере, так и на клиенте.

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

Lumen собирает по одному инициализатору на документ. Он учитывает фокус клавиатуры, фрагментные якоря внутри боковой панели и ручную прокрутку читателем. Серверный хук возвращает пустой объект при отсутствии собирающего рендерера или при отключении. Если скрипты отключены, текущая ссылка остаётся выделенной и рабочей.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ru" />

`<Accordion>` настраивается через конфигурацию — передайте массив `items` (дочернего компонента `<Accordion.Item>` нет). По умолчанию открывается только одна панель; передайте `multiple`, чтобы разрешить открытие нескольких панелей одновременно:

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

Формат элемента: `{ id, title, subtitle?, content, icon?, disabled? }`. Также экспортируется удобная обёртка `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ru" />

Модуль `animate` экспортирует `AnimateBorder` — компонент `Box` с анимированной градиентной рамкой — и `MotionLazy`, провайдер для ленивой загрузки возможностей framer-motion (универсальной обёртки входа вроде `<Animate type="fade-up">` нет):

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

Позволяет перекрашивать иконки без экспорта отдельных копий для каждого цвета.

### Панель настроек — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ru" />

Встроенная в приложение панель настроек (режим темы, макет, цветовая схема). Оберните приложение в `<SettingsProvider>`, смонтируйте `<SettingsDrawer>` один раз и открывайте её через хук `useSettingsDrawer` — единого компонента `<Settings>` с пропами `open`/`onClose` не существует:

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

Состояние поддерживается хранилищем настроек Prism (`useSettingsStore` из `@omnitron-dev/prism/state`) и сохраняется в localStorage.

### Журнал изменений — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ru" />

Отображает ленту изменений (единого компонента `<Changelog>` нет — составляйте `<ChangelogTimeline>` из дочерних элементов `<ChangelogEntry>`):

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

Каждый интерактивный компонент:

- **Управление фокусом** — `useFocusTrap` в модальных окнах и выдвижных панелях, `useReturnFocus` при закрытии.
- **Навигация с клавиатуры** — полноценная поддержка для меню, вкладок, пошаговых индикаторов, палитры команд и лайтбокса.
- **ARIA-роли** — корректные атрибуты `role` / `aria-*`.
- **Текст для скринридеров** — `<VisuallyHidden>` для кнопок с одними иконками и индикаторов состояния.
- **Уменьшение движения** — анимации учитывают `prefers-reduced-motion`.

Кнопки, поля ввода и выпадающие списки наследуют базовую систему доступности MUI v9, которая соответствует стандарту WCAG 2.1 AA из коробки.

## Передача ref (React 19) {#refs-react-19}

Каждый компонент Prism предоставляет доступ к своему базовому DOM-элементу через стандартный проп `ref`. React 19 передаёт `ref` напрямую через пропы — дополнительная обёртка `forwardRef` **не требуется**, и вызывающему коду также не нужен `React.forwardRef`.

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

Компоненты, предоставляющие императивный интерфейс (imperative handle), описывают его тип через поле `ref?: Ref<HandleType>` в интерфейсе своих пропов — удобство использования в месте вызова остаётся прежним, без лишнего кода с `useImperativeHandle` на стороне потребителя.

## Пропсы слотов MUI v9 {#mui-v9-slot-props}

Для компонентов со слотами (`<TextField>`, `<Select>`, `<Autocomplete>`, …) prism реэкспортирует API `slotProps` из MUI v9. Устаревшие формы `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` по-прежнему работают для обратной совместимости, но выводят предупреждение об устаревании в режиме разработки MUI v9 — переходите на `slotProps={{ input: { … } }}` и аналогичные конструкции по мере работы с каждым компонентом.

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

Такая же миграция относится к Tabs (`TabIndicatorProps` → `slotProps.indicator`), Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`) и Autocomplete (`componentsProps` → `slotProps`).

## Импорт компонентов {#per-component-subpaths}

Для перечисленных ниже элементов управления используйте общий реэкспорт (barrel) компонентов. В [индексе пакета](../../reference/api-index.mdx) приведены отдельные точки входа для более крупных возможностей, таких как карта и исследовательский редактор.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Также экспортируются {#also-exported}

Эти компоненты экспортируются из `@omnitron-dev/prism/components` и ранее не были описаны в этом разделе. Они приведены с их реальными сигнатурами вместо вымышленных примеров — ранее не хватало самого указания на то, что они существуют.

### Списки и компоновка {#lists-and-layout}

| Компонент | Сигнатура | Описание |
| --------- | --------- | -------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Виртуализированный список на базе `@tanstack/react-virtual`. Измеряет строки при монтировании, поэтому **поддерживается переменная высота**, а строка может раскрываться без нарушения прокрутки. Функция `getKey` должна быть стабильной — именно она сохраняется при изменении порядка элементов. Задайте `maxHeight`, если высота родителя не ограничена, например внутри Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Оборачивает каждый прямой дочерний элемент в ячейку сетки |
| `ContentRoot` | стилизованный `div` | Типографский контейнер, в который выполняет отрисовку рендерер контента |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навигация по документу](#doclayout) с опциональной компактной панелью |

### Контент {#content}

| Компонент | Сигнатура | Описание |
| --------- | --------- | -------- |
| `Markdown` | `{ children, className, … }` | Рендерер Markdown, используемый на страницах контента |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Один эмодзи из набора без загрузки всего датасета пикера |
| `FlagIcon` | `{ code, … }` | Флаг страны, используемый в `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | Компонент `<Image>`, который отображает резервную иконку при ошибке загрузки источника |

### Обратная связь и наложения {#feedback-and-overlays}

| Компонент | Сигнатура | Описание |
| --------- | --------- | -------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Уведомление внутри потока контента, а не у края страницы. По вопросам ошибок форм см. правила в разделе [Формы](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для областей, над которыми нет `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Всплывающее окно (popover), для работы с которым создан хук `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Перекрывающиеся аватары со счётчиком скрытых элементов |

### Графики {#charts}

| Компонент | Сигнатура | Описание |
| --------- | --------- | -------- |
| `ChartLegends` | `{ … }` | Строки легенды, которые можно использовать отдельно от графика |
| `ChartLoading` | `{ sx, className, type }` | Скелетон в форме графика |

### Внутренние компоненты навигации {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` и `NavSectionMini` составляют публичный API навигации и описаны выше. Составные части, из которых они собраны — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — экспортируются для того, чтобы проект мог построить структуру навигации, не покрываемую четырьмя готовыми пресетами. Используйте их только в таких случаях; встроенное поведение доступности реализовано именно в пресетах.

### В других разделах {#elsewhere}

Для `Map`, `MapMarker`, `MapPointPicker` и `MapCoverageLayer` отведена отдельная страница: [Карты](./maps.md). Поля ввода `Field.*` описаны в разделе [Формы](./forms.md).

## Исследовательские документы {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ru" />

Пакет `@omnitron-dev/prism/components/research` добавляет конвейер Markdown → типизированный документ → React с сохранением исходного текста. Импортируйте `@omnitron-dev/prism/components/research/styles.css` один раз. Поддерживаются GFM, стабильные Unicode-якоря заголовков, блоки примечаний (admonitions), вкладки, KaTeX и строгие диаграммы Mermaid. Функция `parseResearchMarkdown(source, documentId)` возвращает дерево документа, оглавление заголовков и диагностику; атрибуты узлов сохраняют позиции в исходном тексте.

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

Используйте `$...$` / `$$...$$` для формул, блок кода `mermaid` для диаграмм и блок кода `prism` с содержимым `{"type":"quantity","version":1,"props":{"value":3}}` для зарегистрированного виджета. Для `:::note`, `:::warning` и `:::tabs` с вложенными `:::tab{label="..."}` используется синтаксис директив. Пользовательские виджеты представляют собой обычные React-компоненты на стороне хост-приложения с явной версионированной валидацией пропсов. Исходный документ не может импортировать JavaScript, регистрировать компоненты или предоставлять доступ. Реестры принадлежат каждому конкретному документу, а не глобальному состоянию процесса. `TipTapRenderer` также предоставляет `nodeRenderers` и `inheritRegisteredNodes`; существующие глобальные регистрации по умолчанию остаются поддерживаемыми, тогда как `ResearchDocument` отключает наследование.

Необработанный HTML и неподдерживаемые конструкции остаются инертными и сопровождаются диагностикой исходного текста. Неподдерживаемые движки диаграмм сохраняют свой исходный код; Pintora не интерпретируется как Mermaid. TeX выполняется с отключённым режимом доверия (`trust`) и ограничениями на раскрытие макросов и размер. Исходный код Mermaid не может изменять конфигурацию рендерера; полученный SVG очищается и отображается как изолированное SVG-изображение, сохраняя стили раскладки без внедрения контролируемого документом CSS на страницу. Активные элементы и ссылки удаляются; граница браузерного изображения отключает выполнение скриптов и загрузку внешних ресурсов. Смены темы сериализуются. Диаграммы центрируются до своей естественной ширины и на узких экранах уменьшаются до 75 % перед появлением горизонтальной прокрутки; пользовательские рендереры могут переиспользовать `diagramMediaStyle(viewBox, fit)` и `useDiagramFontRevision(fontFamily)` из `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"` при отрисовке контента, использующего явные якоря заголовков `{#id}` и фрагментные ссылки с пространствами имён. Для отрисовки недоверенных или приватных сообщений компонент `Markdown` из `@omnitron-dev/prism/components/content-renderer` поддерживает `embeddedMedia="text"`, чтобы отображать описания изображений, оставляя обычные ссылки кликабельными. Ограничения на исходный текст, AST, блоки и рёбра ограничивают принимаемые входные данные, **а не время выполнения**: Mermaid выполняется в основном потоке браузера. Виджеты на стороне хоста должны самостоятельно соблюдать политики доступности, ресурсов, сети и разрешений хоста. Этот рендерер отвечает за представление, а не за проверку доказательств или предметно-ориентированную семантику доказательств. Хост владеет неизменяемым идентификатором ревизии, проверкой дайджеста, авторизацией и публикацией. Неизвестные или сбойные блоки сохраняют исходный текст вместо того, чтобы маскироваться под успешную верификацию.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ru" />

Блочный научный редактор на базе Tiptap/ProseMirror, использующий тот же контракт Markdown, формул, диаграмм и виджетов, что и `ResearchDocument`.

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

Проп `initialSource` намеренно задаёт только начальное значение, а не является управляемой строкой при каждом нажатии клавиши. Заменяйте React-ключ `key` при загрузке другой редакции или явном разрешении конфликта. `onChange` получает синхронный неизменяемый снимок `ResearchSnapshot` (`format`, `blocks`, `getSource()`); операция сохранения не ждёт отложенного (debounced) обновления. Сохраняйте возвращаемый Markdown, а не внутренний JSON ProseMirror. Хост отвечает за ревизии, авторизацию, запросы на сохранение, конфликты и совместную работу.

| Проп | Назначение |
| ---- | ---------- |
| `initialSource` | Начальный Markdown. Для неизменённых блоков сохраняется исходный текст. |
| `onChange` | Снимок транзакции; храните последний снимок в `ref`, чтобы не перерисовывать всё приложение. |
| `ref` | Методы `getSnapshot()` и `focus()`. |
| `readOnly` | Блокирует как элементы управления, так и редактируемую область. |
| `maxSourceLength` | Ограничение длины исходного текста в кодовых единицах UTF-16, ограниченное глобальным лимитом парсера исследовательских документов. |
| `labels`, `previewLabels` | Элементы управления редактора и общие подписи научного предпросмотра. |
| `widgets` | Явный, изолированный реестр `ResearchWidgets`. |
| `insertions` | Дополнительные заготовки блоков `{ id, label, source, keywords? }`, передаваемые хостом. |
| `blockControls` | Показывать одну контекстную боковую панель блока (по умолчанию `true`). Клавиатурные команды остаются доступными и при её скрытии. |
| `className`, `sx` | Настройка оформления, совместимая с темой. |

Введите `/` в пустом абзаце, чтобы открыть палитру вставки. Заголовки, списки, списки задач, код, строчные формулы и простые таблицы GFM имеют редактируемую структуру. Блочные формулы, диаграммы, зарегистрированные виджеты и неподдерживаемый синтаксис сохраняют исходный текст в виде атомарных блоков с научным предпросмотром и диалогом просмотра исходного кода. Контекстная боковая панель предлагает вставку и меню блока рядом с блоком под курсором или текущим выделенным блоком. Перетащите маркер (grip), чтобы изменить порядок; на сенсорных устройствах используйте меню. Сочетание Ctrl/Command + Alt + Up/Down перемещает текущий блок без указателя. Все три способа используют транзакции ProseMirror на основе идентификаторов, отклоняют устаревшие идентификаторы и сохраняют курсор внутри перемещённого абзаца. Каждая отдельная операция с блоком является независимым шагом отмены (undo), отделённым от соседнего ввода текста. Подписи `blockMenu` и `dragBlock` поддерживают локализацию. Для всего документа монтируется только одна боковая панель; научный контент не копируется во второе редактируемое DOM-дерево. Редактирование всего документа и исходного текста отдельного блока являются явными операциями. Переключение в режим `readOnly` закрывает открытые диалоги редактирования и блокирует команды транзакций. Неподдерживаемые объединения ячеек таблиц и операции, превышающие бюджет, отклоняются, а не сглаживаются или обрезаются незаметно.

Незатронутые блоки сохраняют исходные окончания строк и синтаксис. Отредактированные поддерживаемые блоки сериализуются с экранированием Markdown. Это **не** означает гарантию побайтового сохранения после каждого редактирования: перенос через буфер обмена в формате HTML может канонизировать обычный Markdown. Атомы формул, непрозрачный научный исходный код и поддерживаемое форматирование сохраняются. Справочные ссылки (reference-style), выровненные таблицы и неизвестные конструкции остаются блоками исходного кода, а не подвергаются деструктивной аппроксимации. Идентификаторы блоков сессии не являются стабильными идентификаторами публикации или цитирования; храните неизменяемый идентификатор редакции и локаторы исходного текста в модели приложения.

Научные предпросмотры активируются при приближении к области просмотра (viewport). React не перерисовывает родительский документ при каждой транзакции; сериализация неизменённых блоков кэшируется по неизменяемому узлу ProseMirror. Сериализация и структурная валидация по-прежнему имеют затраты, пропорциональные размеру документа, а представления узлов React (node views) также требуют ресурсов. Измеряйте задержку ввода в браузере отдельно от парсинга или сериализации; гарантии редактирования за константное время или работы с документами произвольного размера не предоставляются.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ru" />

Настраиваемая поверхность React Flow для типизированных отношений знаний. Модель данных не зависит от координат узлов React Flow. Отношение представляет собой полноправный узел с упорядоченными именованными вхождениями входов и выходов и не сводится к несвязанным попарным рёбрам.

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

Компонент не верифицирует семантику отношения: хост-приложение само определяет, обозначает ли оно цитирование, гипотезу, вывод или иной тип связи. Повторяющиеся участники в разных ролях сохраняются, а циклы допускаются. Валидация входных данных отклоняет дублирующиеся идентификаторы и висячие ссылки. Идентификаторы сущностей и отношений имеют независимые пространства имён.

| Свойство | Назначение |
| ---- | ------- |
| `data` | Объект `KnowledgeGraphData` с сущностями и отношениями. |
| `visibleBudget` | Максимальное количество видимых узлов сущностей и отношений; по умолчанию 300. |
| `labels` | Локализованные элементы управления, инструкции и диагностические сообщения. |
| `onSelect` | Выбор сущности или отношения, включая сброс выбора. |
| `layout` | Передаваемые хостом координаты для `KnowledgeProjection`. |
| `onLayoutChange` | Визуальные координаты после перетаскивания; не является семантической мутацией графа. |
| `renderDetails` | Инспектор хоста для выбранного объекта. |
| `height` | Высота карты, по умолчанию 560px. |
| `edgeLabelGap` | Минимальный зазор в пространстве холста между измеренными метками ролей и узлами; по умолчанию 8. |
| `edgeLabelMaxWidth` | Максимальная ширина метки до переноса строки в единицах холста; по умолчанию 240. |
| `className`, `sx` | Стилизация и интеграция с темой. |

Индекс с возможностью поиска и карта используют общее состояние выбора. Элемент управления разворачиванием открывает доступное полноэкранное рабочее пространство, диалоговое окно которого получает доступное имя из видимого заголовка графа (`aria-labelledby`) с сохранением выбора и раскладки; нажатие Escape или кнопки сворачивания закрывает диалог и возвращает фокус клавиатуры на кнопку разворачивания (`labels.title`, `labels.expand` и `labels.collapse` локализуют эти элементы управления). Доступные с клавиатуры элементы индекса и представление в виде списка служат альтернативой пространственной навигации. Ограниченная окрестность включает отношение только целиком со всеми его конечными точками. Интерфейс явно сообщает об исключённых отношениях. Крупный граф открывается с индекса, в котором пользователь выбирает окрестность; отсутствие ребра в таком представлении не означает отсутствие связи. Передавайте только авторизованные данные: этот бюджет отображения не является средством контроля доступа, ограничением хранения или заменой серверной пагинации. Сетка по умолчанию представляет собой детерминированную начальную раскладку, а не причинно-следственное упорядочивание. При передаче координат используйте `entityNodeId` и `relationNodeId`.

Метки ролей располагаются в общем слое расчёта позиций. Каждое упорядоченное вхождение сохраняет свой полный текст и идентификатор, включая повторяющихся участников. Prism измеряет отрендеренный прямоугольник метки, переносит длинные названия ролей и размещает блоки так, чтобы они не перекрывали другие метки и узлы. Смещённые метки соединяются пунктирной выносной линией с серединой собственного пути. Размещение детерминировано для измеренной геометрии; оно не гарантирует глобально минимальную раскладку и не кодирует семантический приоритет через позицию.

Компонент пересчитывает размещение при изменении путей, текста, шрифтов или размеров узлов. Панорамирование и масштабирование трансформируют ту же геометрию мира. Элемент управления подгонкой области учитывает метки, выходящие за границы узлов; последующие изменения сохраняют текущую область просмотра пользователя. Все допущенные рёбра остаются смонтированными, поэтому отсечение по области просмотра не может незаметно отбросить роли или изменить их расположение. Параметр `visibleBudget` по-прежнему ограничивает допустимую проекцию инцидентности. Выберите линию, чтобы просмотреть соответствующее отношение и его полный упорядоченный список портов; индекс с поиском остаётся клавиатурной альтернативой. Используйте `useKnowledgeNavigation` из `@omnitron-dev/prism/components/knowledge-graph` для управления навигацией по вложенным окрестностям (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) с сохранением фокуса.

### Выбор движка и область применения {#engine-choices-and-scope}

Научный редактор расширяет существующий стек Tiptap/ProseMirror, позволяя избежать второй несовместимой модели документа. BlockNote предоставляет готовый блочный интерфейс на базе ProseMirror; Lexical предлагает другую модель состояния редактора и систему плагинов; Slate/Plate, Milkdown, Editor.js и Quill задают иные контракты интеграции. Ни один из них не является автоматически более быстрым для такой нагрузки. Выбранный подход объединяет в одном контракте управляемый хостом дизайн MUI из Prism, сохранение разметки Markdown и научный рендеринг. [Руководство по производительности](https://tiptap.dev/docs/guides/performance) Tiptap легло в основу подписок на транзакции и изолированного React-рендеринга.

React Flow используется для инспектируемых интерактивных диаграмм отношений. Его [руководство по производительности](https://reactflow.dev/learn/advanced-use/performance) определяет применение стабильных компонентов узлов, мемоизированных проекций и ограниченных представлений. Рендереры на основе Canvas или WebGL, такие как Cytoscape или Sigma, остаются возможным выбором на уровне хост-приложения для агрегированных обзоров после измерения реального масштаба. Текущий компонент не является неограниченным холстом на миллион узлов или движком семантического вывода. Оба компонента поддерживают принадлежащие приложению метки, данные, политики и реестры расширений; ни один из них не требует конкретного предметного бэкенда.

Исследовательский редактор Prism представляет собой самостоятельно реализованный интерфейс поверх открытого ядра Tiptap/ProseMirror. Он не включает платный шаблон Tiptap Notion. Блочный стиль взаимодействия не является форматом хранения или моделью доказательства. Совместная работа в реальном времени, устойчивые идентификаторы блоков, офлайн-черновики, предметно-ориентированные семантические команды и проверка доказательств требуют явных протоколов со стороны хоста и не подразумеваются наличием блочных элементов управления. Набор приёмочных браузерных тестов охватывает реальное перетаскивание, перемещение с клавиатуры, узкие тёмные макеты, доступность и точные снимки сериализованного исходного кода. Отдельный тестовый сценарий ввода текста в документе из 2000 блоков фиксирует задержки от beforeinput до кадра анимации — это локальные диагностические замеры, а не полевые показатели INP или заявление о самом быстром редакторе.

## Выборочный импорт компонентов {#opt-in-component-imports}

Console импортирует свои компоненты через отдельные точки входа пакета. Каждая точка входа содержит как JavaScript-код, так и файлы объявлений типов в публикуемой сборке, поэтому приложения могут использовать навигацию, обратную связь и таблицы данных без загрузки карт или текстовых редакторов.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Независимо можно импортировать следующие группы компонентов:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

Используйте `@omnitron-dev/prism/core` для `PrismProvider` и его базовых хуков, `@omnitron-dev/prism/layouts` для композиции макетов, `@omnitron-dev/prism/state` для хранилищ и `@omnitron-dev/prism/auth` для гардов. Карты и редакторы сохраняют свои существующие явные подпути и могут загружаться только на тех маршрутах, где они необходимы. Корневой barrel-файл остаётся совместимым, но выборочный импорт даёт потребителю более строгий контроль над графом зависимостей.

## Смотрите также {#see-also}

- [Блоки](./blocks.md) — полностраничные композиции, собранные из компонентов
- [Макеты](./layouts.md) — компоненты оболочки
- [Формы](./forms.md) — `<Field>` и формы на основе схем
- [Каталог хуков](./hooks-catalog.md) — более 25 хуков React
- [Тема](./theme.md) — цвета, типографика и тёмная тема
