---
sidebar_position: 2
id: "ru/frontend/prism/components"
slug: "/ru/docs/frontend/prism/components"
title: "Каталог компонентов"
description: "Покомпонентный справочник по виджетам в Prism."
locale: "ru"
canonicalId: "frontend/prism/components"
canonicalSha256: "f4023e5e312fb93b"
---

# Каталог компонентов {#components-catalog}

Выберите задачу, попробуйте пример в действии и откройте **Source code**, чтобы изучить TypeScript-код.
Справочник остаётся доступным и при отключённом JavaScript.

| Задача | Перейти к |
| --- | --- |
| Объяснить ошибку или показать прогресс | [Статус и обратная связь](#status--feedback) |
| Предложить перезагрузку без потери черновика | [Уведомления об обновлениях](#update-notices) |
| Отобразить записи | [Отображение данных](#data-display) |
| Переключаться между экранами | [Навигация](#navigation) |
| Собрать пользовательский ввод | [Формы](#input--form) |
| Организовать структуру страницы | [Утилиты компоновки](#layout--utility) или [макеты страниц](./layouts.md) |
| Собрать рабочее пространство для документов | [Макет документа](#doclayout) или [рабочие пространства для исследований](./research.md) |

Используйте [блоки](./blocks.md) для готовых секций экрана.
Перед интеграцией компонента проверьте [импорты](#per-component-subpaths) и [поведение с клавиатуры](#accessibility--across-the-catalog).

## Статус и обратная связь {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Этот пример начинается с валидного состояния. Нажмите **Show validation error**, чтобы проверить
`FormAlert`; сообщение относится к данному примеру.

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
| `title` | `ReactNode` | — | Заголовок жирным шрифтом в начале |
| `onClose` | `() => void` | — | Отображает кнопку закрытия |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Визуальная выразительность |
| `icon` | `ReactNode \| false` | (определяется автоматически) | Переопределение иконки (или `false`, чтобы скрыть) |
| `closable` | `boolean` | `false` | Показать кнопку закрытия |

**`<FormAlert>`** — это канонический компонент для **встроенных** ошибок
формы: toast/snackbar зарезервированы для кратковременных фоновых
событий. По умолчанию используется `severity="error"`; передавайте сообщение как
**children** (свойства `error` у компонента нет). Использование совместно с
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

Сохраняйте редактор смонтированным, когда поступает новая сборка. Создайте один монитор на
приложение и отрендерите его уведомление над маршрутизатором. Функция чтения (reader) принадлежит
вашему приложению. В этом примере сервер публикует `{ "version": "…" }`
по пути `/build.json`, а HTML содержит соответствующий тег `<meta name="build">`.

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

Приведённая выше функция чтения лишь сравнивает идентификаторы сборок. Для режима обслуживания используйте доверенную
конечную точку статуса, которая явно разрешает или завершает блокировку. Определите, как
отображать каждое состояние, прежде чем включать блокирующий ответ.

| Снимок состояния | Что видит пользователь | Когда изменяется |
| --- | --- | --- |
| `current` | Уведомления нет | Также является начальным снимком на сервере до первого чтения. |
| `scheduled` | Неблокирующее объявление | Необязательное поле `checkAt` в миллисекундах эпохи Unix запрашивает повторное чтение. Достижение этого времени не может запустить блокировку. |
| `holding` | Модальное окно с обязательным `title` | Подтверждённый статус или вызов `updates.hold(data)` после аутентифицированного отказа из-за обслуживания. |
| `unconfirmed` | Блокирующее уведомление остаётся открытым | Чтение завершилось ошибкой или пропало соединение во время блокировки. Предложите `updates.refresh()`. |
| `available` / `load-error` | Неблокирующее уведомление с заданным вами действием | Другая версия сборки или ошибка предзагрузки Vite. Ошибка ресурса сама по себе не доказывает наличие обновления. |

`useUpdateMonitor` запускает и освобождает наблюдателя вместе со своим компонентом.
Интервалы по умолчанию составляют 60 секунд в обычном режиме и 5 секунд при блокировке.
Таймаут чтения — 5 секунд. Скрытые или офлайн-вкладки прекращают опрос и
выполняют проверку повторно при возврате. Сама по себе ошибка чтения не может снять блокировку. Держите
форму смонтированной под модальным окном. Клавиша Escape и клики по фону не могут закрыть
его. Монитор никогда не перезагружает вкладку и не повторяет операцию пользователя автоматически.
Посмотрите, как [Console обрабатывает ошибку маршрута](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` также экспортирует `<NotificationCenter>` —
доступное с клавиатуры диалоговое окно уведомлений, используемое в Console и совместных
рабочих пространствах для исследований. Открытие диалога никогда не отмечает элементы прочитанными автоматически;
хост передаёт авторизованный постраничный список `items: NotificationCenterItem[]`,
`unreadCount`, состояние фильтра `unreadOnly`, а также колбэки `onOpenItem`, `onMarkRead` и
опциональный `onMarkAllRead`.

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

Кратковременные глобальные уведомления. `<PrismProvider>` **не** монтирует
хост для snackbar автоматически — оберните приложение в `<SnackbarProvider>` (из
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
`info` / `close`. Настраивайте `defaultDuration`, `defaultPosition`,
`maxSnackbars` и `sx` на `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ru" />

`<ConfirmDialog>` — это управляемый компонент: передавайте `open` /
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

`onConfirm` может быть асинхронным — передайте `loading`, чтобы отобразить индикатор загрузки,
пока промис выполняется. Также экспортируется готовый вариант `<DeleteDialog>`.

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

Не передавайте `onClose`, пока проверку нельзя безопасно закрыть; фокус возвращается к
элементу-триггеру после закрытия с помощью `useOverlayFocusReturn`.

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

Полноэкранный индикатор загрузки — типичное применение в качестве fallback для Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Передайте `portal` для рендеринга через портал или переопределите
индикатор прогресса с помощью `slots.progress` / `slotProps.progress`.
Также экспортируются `SplashScreen` (брендированный полноэкранный экран загрузки) и `Spinner` (встроенный индикатор).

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

И `illustration`, и `icon` принимают `ReactNode` (встроенных
именованных иллюстраций нет). `icon` отображается внутри
круглой цветной подложки; `illustration` рендерится как есть.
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

Размещайте предохранитель маршрута вокруг outlet и оставляйте постоянные редакторы
снаружи него. Если сбой вызван новым значением `resetKeys`, предохранитель
показывает fallback один раз. Последующее изменение ключей сбрасывает уже
отображённый fallback. Это предотвращает повторную попытку загрузки сбойного маршрута в течение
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
режимы. (Единого экспорта `<Progress>` нет — выберите
конкретный компонент.)

`CountdownRing` ведёт обратный отсчёт до **конечного срока** (`Date` или ISO-строка),
а не заданной длительности: он переживает повторное монтирование и
перевод вкладки в фоновый режим, с чем таймер длительности не справляется.
`totalMs` служит лишь знаменателем для заполненной доли — если его опустить,
кольцо начинается полностью заполненным. Индикатор окрашивается в `warningColor`, когда до конца срока остаётся времени меньше порога
`warningThresholdMs`, и в `expiredColor` по истечении срока.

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
`change` (процентное изменение, отображаемое с направлением), `icon`,
`color`, `subtitle` и `loading`. Компонент расширяет
`Omit<CardProps, 'children'>`, поэтому `title` является допустимым пропом —
унаследованным от `Card` — но это *заголовок карточки*, а не
метрика. Плитка с `title` и `total` отобразит заголовок с
пустым значением метрики под ним, из-за чего ошибочная пара на первый взгляд
не выглядит сломанной. В узких контейнерах `StatCard` использует встроенный
container query (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
при наличии `icon`): текстовая колонка корректно переносится (`minWidth: 0`,
`overflowWrap: 'anywhere'`), скелетоны загрузки ограничиваются `maxWidth: '100%'`, а
декоративная обёртка `icon` (`aria-hidden="true"`) автоматически скрывается при ширине меньше
`10rem`.

| Проп | Тип | По умолчанию | Примечания |
| ---- | --- | ------------ | ---------- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Визуальный стиль |
| `title` | `ReactNode` | — | Заголовок в шапке карточки |
| `subheader` | `ReactNode` | — | Подзаголовок в шапке карточки |
| `headerAction` | `ReactNode` | — | Слот в правом верхнем углу шапки |
| `actions` | `ReactNode` | — | Строка действий в нижней части карточки |
| `disablePadding` | `boolean` | `false` | Убрать внутренние отступы содержимого |

Компонент `Card` расширяет `Card` из MUI, поэтому пропы MUI (`onClick`, `elevation`,
`sx` и т. д.) пробрасываются напрямую. Также экспортируются `CardSection` и `StatCard`.
Карточки обычно размещают внутри `<Grid>` — сам по себе `<Card>`
не управляет раскладкой.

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
| ---- | --- | ------------ | ---------- |
| `src` | `string` | — | URL изображения; при отсутствии отображаются инициалы |
| `name` | `string` | — | Используется для инициалов и текста `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Точка-индикатор статуса |
| `badge` | `ReactNode` | — | Угловой бейдж (например, счётчик) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Запасной вариант **детерминирован** — одно и то же имя всегда даёт
одинаковый цвет и инициалы, поэтому пользователей легко различать визуально
даже без фотографий.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ru" />

`<Badge>` является обёрткой над MUI Badge (используйте `badgeContent` / `variant="dot"`).
Для наложения счётчика удобнее использовать вспомогательный компонент `<CountBadge>` (с `count` /
`max`); `<StatusDot>` отображает отдельную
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

`max` ограничивает отображаемое значение суффиксом `+` (`99+`);
`variant="dot"` показывает цветную точку без числа.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ru" />

Низкоуровневая таблица. Для большинства таблиц в приложении лучше использовать
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) или
`<AdminDataTable>` (реэкспортируется из `components/admin-filters`),
которые добавляют фильтрацию, сортировку, пагинацию и действия со строками.

`<Table>` управляется через конфигурацию — передайте `columns` + `data` (это не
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

Начиная с Prism 0.4.13, задавайте `rowHeader: true` для колонки, которая идентифицирует каждую запись. Её ячейки становятся нативными заголовками строк, благодаря чему программа чтения с экрана сможет определить запись при чтении показателя в другой колонке.
Компонент также поддерживает пропы `selectable`, `sortable`, `paginated`
и `loading` (см. `TableProps`). И `Table`, и `AdminDataTable` используют
ограниченную область прокрутки `TableViewport`, доступную для фокуса с клавиатуры и оснащённую локализуемым `scrollLabel`.
Пагинация остаётся за пределами области прокрутки и подстраивается под ширину контейнера;
`maxHeight` ограничивает высоту списка строк. Закреплённые ячейки заголовка используют непрозрачную поверхность темы.
Строки с `onRowClick` реагируют на нажатие Enter и пробела, когда фокус находится на самой строке;
события клавиатуры от вложенных элементов управления сохраняют своё исходное поведение.

Для удобочитаемости колонок используйте `TableColumn.minWidth` или проп `sx` таблицы.
`AdminDataTable` принимает `minWidth` для всей таблицы и `ColumnDef.minWidth` для
отдельных колонок. Для составной таблицы MUI переиспользуйте ту же область просмотра напрямую:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Размещайте пагинацию вне `TableViewport`. Этот компонент предоставляет область прокрутки, а не данные
строк, сортировку или вторую реализацию пагинации.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="ru" />

Обёртка над ApexCharts с настройками по умолчанию, согласованными с темой.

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

`useChart` объединяет ваши переопределения с настройками темы Prism по умолчанию
(цвета, линии сетки, всплывающие подсказки, шрифты). Всегда используйте его
вместо передачи сырых параметров ApexCharts — это сохраняет единообразие
оформления.

Отдельная точка входа `components/chart` не включает графики в основной
barrel-файл компонентов приложения. Библиотека построения графиков загружается лениво. Числовые значения высоты резервируют
место под график во время загрузки; обёртка может сжиматься внутри flex/grid-областей.
Подсказки и легенды наследуют активную тему, включая пользовательские префиксы
CSS-переменных. `prefers-reduced-motion` отключает анимации, даже если вызывающий код их включает.

Для операционных временных рядов используйте прямые линии, явные единицы измерения и метки локального/UTC-времени.
`{ x, y: null }` обозначает пропущенные отсчёты; не подставляйте ноль и не соединяйте
длинные разрывы. Укажите доступное имя (`role="img"`, `aria-label`) и табличную
альтернативу, когда важны точные значения. Элементы выбора должны быть обычными
кнопками с управлением с клавиатуры вне изображения. `ChartLegends` переносит длинные подписи.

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
| ---- | --- | ------------ |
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

Управляйте состоянием открытия и текущего индекса с помощью `useLightbox`, а затем передайте
`getLightboxProps()` через спред-оператор в `<Lightbox>` (который принимает массив
`slides`). Пропа `controller` нет:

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
счётчик, опциональные кнопки скачивания и «Поделиться».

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

Добавляет: контейнер с соотношением сторон через `ratio` (без сдвига макета),
запасной вариант при ошибке (URL `fallbackSrc` или ReactNode `fallback`),
ленивую загрузку по умолчанию (отключается через `disableLazy`) и
опциональный `placeholder` на время загрузки. (Проп называется `ratio`, а не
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
теги пропорционально `postCount`. `variant="list"` вместо этого отображает
ранжированный список. `onTagClick` получает объект тега целиком.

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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Цепочка навигации |
| `heading` | `string` | — | Заголовок страницы над цепочкой навигации |
| `activeLast` | `boolean` | `false` | Оставить последний элемент кликабельным |
| `backHref` | `string` | — | Отображает стрелку «назад» перед заголовком |
| `action` | `ReactNode` | — | Слот для действия справа |
| `linkComponent` | `ElementType` | — | Компонент `Link` роутера для клиентской навигации |

Передайте `linkComponent` (например, `Link` из react-router), чтобы ссылки навигационной цепочки оставались клиентскими. Укажите для родительских элементов реальные адреса, а текущую страницу оставьте без `href`. Текущая страница объявляется с помощью `aria-current="page"`. На этом сайте применяется исправление Prism, благодаря которому оба уровня остаются читаемыми в активной теме ещё до гидратации.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ru" />

Выпадающее меню. Сочетается с `<IconButton>` или любым триггером:

Компонент `<Menu>` настраивается через конфигурацию — передайте `items` (массив `MenuItemDef[]`) и управляйте состоянием открытия и привязки через хук `useMenu`. Дочерних компонентов `<MenuItem>` / `<MenuDivider>` нет:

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
Также экспортируется вариант `<ContextMenu>` для контекстных меню, вызываемых правой кнопкой мыши.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ru" />

Многоколоночное выпадающее меню для сайтов с глубокой структурой навигации. Оно настраивается через конфигурацию — передайте массив `data` (дочернего компонента `<MegaMenuColumn>` нет). Используйте `MegaMenu` (автоматический режим) или явные варианты `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Компактные карточки для навигационных разделов. `<NavCard>` выполняет переход через `to` + `linkComponent` (а не `href`); `icon` имеет тип `ReactNode`. `<NavCardGrid>` автоматически переносит элементы с учётом `minTileWidth` (без фиксированного числа столбцов `columns`):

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

Конструктор навигации для боковой панели. Компонент `<DashboardLayout>` использует его внутри, но вы можете применять его и отдельно:

Управляется свойством `data` — массивом разделов, каждый из которых содержит необязательный `subheader` и массив `items` (активное состояние определяется автоматически на основе роутера):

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

Индикатор загрузки в верхней части страницы — отображается при переходах между маршрутами. Передавайте ему текущее значение `pathname` (и при необходимости `search`) из роутера; индикатор завершает работу, когда эти значения изменяются:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

Параметр `delay` (по умолчанию 100 мс) предотвращает мерцание при быстрых переходах.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="ru" />

`<Stepper>` настраивается через конфигурацию — передайте массив `steps` (отдельного компонента `<Step>` нет):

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

По умолчанию отображается горизонтально; передайте `orientation="vertical"` для вертикального бокового пошагового индикатора. Связка `StepperActions` + `useStepper` отвечает за логику кнопок «далее», «назад» и «сброс».

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ru" />

Отдельного компонента `<Tab>` нет. Либо передайте массив `tabs` из объектов `{ value, label, content }`, либо скомпонуйте дочерние элементы `<TabPanel>` — `<Tabs>` сформирует панель вкладок из `value` / `label` каждой панели и отобразит активную. В `onChange` напрямую передаётся новое значение.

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

Хук `useTabs` управляет состоянием активного значения, если оно требуется вам за пределами компонента.

Неуправляемые вкладки выбирают доступный элемент. Если отключены все элементы, активной панели нет. Для предпросмотра только для чтения или представления, ожидающего гидратации, храните выбор в управляемом состоянии `value` и `onChange`. Выбранное содержимое остаётся доступным для чтения, пока `disabled` блокирует ввод; при последующем включении вкладок этот выбор сохраняется.

Чтобы вкладки можно было закрывать по отдельности, задайте `closable: true` для каждого элемента и передайте `onClose(value)`. Иконка закрытия является частью самой вкладки, а клавиша **Delete** запрашивает закрытие, когда вкладка находится в фокусе. Нажатие на кнопку закрытия не делает неактивную вкладку выбранной. Параметр `closeDisabled` временно запрещает закрытие, сохраняя возможность выбора вкладки; `closeLabel` задаёт локализованное доступное имя. Те же параметры работают и для дочерних элементов `TabPanel`. Закрытие — это запрос: вызывающий код отвечает за подтверждение и удаление, а также за выбор вкладки в управляемом режиме. После удаления фокус переходит на следующую доступную вкладку или на предыдущую при закрытии последней. Когда все вкладки удалены, вызывающему коду следует перевести фокус на элемент создания вкладки или другое логичное следующее действие. По умолчанию вкладки остаются незакрываемыми.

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

Оберните содержимое в `<ScrollSpyProvider>`, отметьте каждую отслеживаемую область с помощью `<ScrollSpySection id="…">` и считывайте видимый в данный момент раздел из хука `useScrollSpy()` (`activeId`) для управления собственной навигацией. Готового универсального навигационного виджета `<ScrollSpy items={…}>` нет:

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

Прокручивает окно обратно наверх при каждом изменении маршрута — передавайте текущее значение `pathname` из роутера:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Этот компонент сбрасывает прокрутку при переходе — это не плавающая кнопка «наверх». Для такой кнопки используйте хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="ru" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кроссбраузерная стилизация нативной прокрутки. При использовании точного указателя ползунок остаётся прозрачным в состоянии покоя и появляется при наведении на контейнер или при фокусе клавиатуры внутри него. Изменение видимости не влияет на размер области прокрутки. При сенсорном вводе и в режиме принудительных цветов (forced-colors) нативные элементы управления остаются видимыми.

Параметр `autoHide` по умолчанию имеет значение `true`; задайте `autoHide={false}`, чтобы ползунок отображался постоянно. `hideScrollbar` по-прежнему явно скрывает полосу прокрутки, сохраняя саму возможность прокрутки. Базовые общие CSS-стили обеспечивают такое же поведение и для вложенных областей с переполнением.

## Ввод и формы {#input--form}

### `Field` (пространство имён: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="ru" />

`Field` — это **пространство имён** для полей ввода, интегрированных с
react-hook-form: вы используете `<Field.Text>`, `<Field.Select>`,
`<Field.Number>` и т. д., а не единый полиморфный элемент `<Field>`.
Каждое поле получает данные из окружающего `FormProvider`
(react-hook-form) по пропсу `name`:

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

Доступные компоненты включают `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` и другие.

Каждое текстовое поле расширяет пропсы MUI `TextField` следующими параметрами:

| Пропс | Тип | Примечания |
| ---- | ---- | ----- |
| `name` | `string` | Сопоставляется с полем react-hook-form (обязательный) |
| `rules` | `RegisterOptions` | Правила валидации react-hook-form для конкретного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Унаследованы от MUI `TextField` |

Если обернуть форму в [`<SchemaProvider>`](./forms.md), сообщения из
схемы Zod передаются в поля автоматически (с поддержкой i18n);
`rules` переопределяет их для конкретного поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ru" />

Небольшой чип статуса или категории (не путайте с HTML-тегом `<label>`
для форм). Используйте `color` + `variant` для индикаторов статуса;
`StatusLabel` и `BooleanLabel` представляют собой готовые пресеты:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Изолированная точка входа — `@omnitron-dev/prism/components/label`.
Доступны варианты `soft` (по умолчанию), `filled`, `outlined` и `inverted`.
Цветные метки `soft` рассчитывают контрастность относительно полупрозрачной
заливки, наложенной поверх поверхности `paper` темы, а не относительно цвета
`paper` в отрыве от заливки. При необходимости используется расширенная
тональная шкала Prism, чтобы подобрать тон с контрастностью не ниже 4.5:1 для
мелкого текста. Это также корректно работает для пресетов с инвертированными
тональными ролями в тёмной теме. Вариант `inverted` выполняет сравнение
относительно своей белой поверхности.

Цвета остаются привязанными к CSS-переменным темы и пользовательскому префиксу.
Обычные палитры MUI без подходящего тона или фирменные цвета, которые могут быть
вычислены только браузером, откатываются к семантическому цвету текста. Пропс
`sx` позволяет переопределить оформление; при изменении цвета фона или текста
проверяйте итоговую контрастность. Дублируйте цветовой индикатор текстовым
состоянием и используйте читаемый размер шрифта внутри масштабируемых визуализаций.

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

Когда `debounce > 0`, колбэк `onChange` вызывается через указанное число
миллисекунд после того, как пользователь прекратил ввод (получает исходную
строку) — это избавляет вас от необходимости подключать `useDebounce` в
каждом месте вызова. Кнопка очистки уже встроена. `aria-label` задаёт имя
поля независимо от плейсхолдера, а `clearTooltip` задаёт подсказку для
кнопки очистки.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ru" />

`<DateRangePicker>` — это диалоговое окно, управляемое хуком
`useDateRangePicker`: просто передайте возвращаемый объект хука через
spread-оператор (даты представлены значениями Day.js):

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

Пропс `variant` принимает значение `'input'` (по умолчанию) или
`'calendar'`; передайте `translations` для локализации диалога. Также
экспортируется `<DateRangeInput>` (встроенная форма с двумя полями).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ru" />

Для ввода длительности (TTL, таймауты). Значением является длительность
**в секундах** (`null` означает бессрочно / не ограничено):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

Колбэк `onChange` получает `number | null` (в секундах). Передайте
`labels`, чтобы локализовать подписи единиц измерения.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ru" />

Выпадающий список стран по стандарту ISO 3166 с флагами и поиском.
Компонент **не содержит встроенных ресурсов** — вызывающая сторона сама
передаёт список `options` (и при необходимости функцию `getFlagSrc` для
получения пути к флагу); Prism не включает данные о странах в бандл:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значение и передаваемый в обработчик изменения код соответствуют
стандарту ISO 3166-1 alpha-2 в нижнем регистре.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ru" />

WYSIWYG-редактор текста на базе TipTap и компонент для отображения только
для чтения. Пропс `toolbar` принимает **пресет** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) либо явную конфигурацию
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

Изменения передаются синхронно в момент транзакции редактора; ресурсоёмкое
сохранение или обновление предпросмотра следует ограничивать с помощью
debounce на стороне хоста, а не в самом источнике черновика.

Формат хранения — JSON-документ TipTap: он переносим между режимами
редактирования и просмотра, подходит для полнотекстовой индексации и
безопаснее сырого HTML. (Компонент отображения экспортируется под именем
`TipTapRenderer` — обратите внимание на заглавную T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ru" />

Используйте выделенную точку входа для отображения сохранённых документов
TipTap, Markdown или HTML. Импортируйте таблицу стилей один раз в точке
входа приложения, если контент включает подсветку синтаксиса кода.
Рендерер автоматически выбирает формат на основе переданного содержимого.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Пропсы: `content`, `compact`, `className`, `sx`,
`markdownComponents` и `routerLinkComponent` (передайте `Link` вашего
маршрутизатора, чтобы внутренние ссылки открывались на стороне клиента).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ru" />

Палитра команд в стиле `Cmd+K`. Она самостоятельно управляет состоянием
открытия через `triggerKey` (по умолчанию `'k'` + системная
клавиша-модификатор) — достаточно передать `actions`:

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

Каждое действие имеет структуру `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Поддерживается нечёткий поиск по заголовку и
ключевым словам, навигация стрелками и выбор клавишей Enter, а Esc
закрывает окно. Для управляемого режима передайте `open` / `onOpenChange`.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ru" />

Панель фильтров над административными таблицами с типами `search`,
`select`, `multi-select`, `date-range`, `boolean` и `number-range`.
Состояние централизовано: вы объявляете `filters` (`FilterConfig[]`),
храните единый объект `values` и обновляете его через один колбэк
`onChange`:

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

Каждый фильтр задаётся в виде `{ key, type, label, options?, … }`. Модуль
также экспортирует `AdminDataTable`, `StatusChip` и `AmountCell` для
административных таблиц. (Экспорта `<AdminFilters>` и встроенного
сохранения представлений нет.) Элементы управления переносятся в пределах
доступной ширины. Фильтр `search` растягивается, занимая свободное
пространство, а списки выбора и диапазоны сжимаются до того, как переполнят
контейнер. Используйте одно поле поиска с задержкой (debounce) на панель
инструментов.

Диапазоны дат сохраняются в `<key>From` и `<key>To`, а числовые диапазоны —
в `<key>Min` и `<key>Max`. Обновление диапазона дат передаёт обе границы в
одном вызове `onChange`, сохраняя значения остальных фильтров. Передайте
`dateRangeTranslations` и `dateRangePickerTranslations` в `<FilterToolbar>`,
чтобы локализовать поля ввода `date-range` и всплывающие календари;
собственный `placeholder` у конкретного фильтра `date-range` переопределяет
общий плейсхолдер диапазона дат. Частично заданный диапазон, включая
числовой ноль, считается активным и может быть сброшен. Колбэк `onReset`
позволяет хосту восстановить собственные значения по умолчанию.

## Макет и утилиты {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="ru" />

Боковая или выдвижная панель — слева, справа, сверху или снизу:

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

Используйте `width` при привязке к левому/правому краю и `height` при
привязке к верхнему/нижнему (предустановленного пропса `size` нет).
Варианты задаются через пропс `variant`:
- `temporary` (по умолчанию) — перекрывает содержимое и закрывается при клике на подложку
- `persistent` — сдвигает содержимое
- `permanent` — всегда отображается

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ru" />

Контейнер-обёртка с вертикальным стеком (единообразный `gap` между
секциями, опциональный `fill`). Он **не** отрисовывает заголовок или
хлебные крошки — скомпонуйте `<Breadcrumbs>` + заголовок над ним или
используйте готовый макет. Для навигационной цепочки используйте
отдельный компонент `<Breadcrumbs>` (описан выше):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ru" />

Используйте `DocSidebar` для навигации по страницам и `DocSectionNav` для
заголовков внутри текущей страницы. Назначайте каждой странице стабильный
идентификатор и `href`, чтобы её можно было открыть в отдельной вкладке.
Передайте идентификатор текущей страницы в `activeId`. Для раздела, который
только группирует темы, укажите `children` и опустите `href`.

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

В статическом макете Lumen компонент `DocSidebar` автоматически
регистрирует инициализатор для текущей страницы. Пользовательский индекс
может использовать то же поведение. Разместите его корневой элемент
**внутри** прокручиваемого `nav` или `aside`. Используйте стабильный
заголовок и идентификатор первого элемента на сервере и на клиенте.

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

Lumen собирает по одному инициализатору на документ. Он учитывает фокус
клавиатуры, целевые фрагменты внутри боковой панели и ручную прокрутку
читателя. Серверный хук возвращает пустой объект при отсутствии
собирающего рендерера или когда функция отключена. При отключённых скриптах
текущая ссылка остаётся выделенной и работоспособной.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ru" />

`<Accordion>` настраивается через конфигурацию — передайте массив `items`
(дочернего компонента `<Accordion.Item>` нет). По умолчанию открыта только
одна панель; передайте `multiple`, чтобы разрешить открытие нескольких
панелей одновременно:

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
анимированной градиентной рамкой — и `MotionLazy`, провайдер для ленивой
загрузки возможностей framer-motion (универсальной обёртки появления вроде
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

Встраивает SVG и применяет цвет через CSS-маску (по умолчанию
используется `currentColor` — вы можете передать любой CSS-цвет,
например токен темы через `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Позволяет перекрашивать иконки без необходимости экспортировать отдельные
копии для каждого цвета.

### Панель настроек — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ru" />

Встроенная в приложение панель настроек (режим темы, макет, цветовая
схема). Оберните приложение в `<SettingsProvider>`, смонтируйте
`<SettingsDrawer>` один раз и открывайте панель через хук
`useSettingsDrawer` — единого компонента `<Settings>` с пропсами
`open`/`onClose` нет:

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

Состояние хранится в хранилище настроек Prism (`useSettingsStore`
из `@omnitron-dev/prism/state`) и сохраняется в localStorage.

### Журнал изменений — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ru" />

Отображает ленту изменений (единого компонента `<Changelog>` нет —
составляйте `<ChangelogTimeline>` из дочерних элементов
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

## Доступность — по всему каталогу {#accessibility--across-the-catalog}

Каждый интерактивный компонент включает:

- **Управление фокусом** — `useFocusTrap` в модальных окнах и боковых
  панелях, `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) при закрытии.
- **Навигация с клавиатуры** — полноценная поддержка для меню, вкладок,
  пошаговых мастеров, палитры команд и лайтбокса.
- **ARIA-роли** — корректные атрибуты `role` / `aria-*`.
- **Текст для скринридеров** — вспомогательный стиль `srOnly`, а также
  `SkipLink` и `announceToScreenReader` (`@omnitron-dev/prism/core`) для
  кнопок с одними иконками и индикаторов состояния.
- **Уменьшение движения** — анимации учитывают `prefers-reduced-motion`.

Кнопки, поля ввода и выпадающие списки наследуют базовую поддержку
доступности MUI v9, которая соответствует стандарту WCAG 2.1 AA из коробки.

## Ссылки ref (React 19) {#refs-react-19}

Каждый компонент Prism предоставляет доступ к нижележащему DOM-элементу
через стандартный пропс `ref`. React 19 передаёт `ref` напрямую через
пропсы — здесь **нет обёртки `forwardRef`**, через которую нужно
пробрасывать ссылку, и в коде потребителя также не требуется
`React.forwardRef`.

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

Компоненты, предоставляющие императивный интерфейс, добавляют его тип
через поле `ref?: Ref<HandleType>` в интерфейсе своих пропсов — такая же
эргономика вызова без лишнего шаблонного кода с `useImperativeHandle` на
стороне потребителя.

## Пропсы слотов MUI v9 {#mui-v9-slot-props}

Для компонентов со слотами (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) Prism повторно экспортирует API `slotProps` из MUI v9.
Устаревшие формы `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
по-прежнему работают для обратной совместимости, но в режиме разработки
MUI v9 выводят предупреждение об устаревании — при работе с каждым
потребителем переходите на `slotProps={{ input: { … } }}` и аналогичные
конструкции.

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

Такая же миграция применяется к Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`) и Autocomplete
(`componentsProps` → `slotProps`).

## Импорт компонентов {#per-component-subpaths}

Для приведённых ниже элементов управления используйте barrel-экспорт компонентов. В [указателе пакета](../../reference/api-index.mdx) перечислены выделенные точки входа для более крупных возможностей, таких как карта и исследовательский редактор.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Также экспортируется {#also-exported}

Эти компоненты экспортируются из `@omnitron-dev/prism/components`, но ранее
не были здесь описаны. Они перечислены с их реальными сигнатурами вместо
вымышленных примеров — важно прежде всего то, что они существуют.

### Списки и макет {#lists-and-layout}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Виртуализированный список на базе `@tanstack/react-virtual`. Измеряет строки при монтировании, поэтому **поддерживается переменная высота**, и строка может разворачиваться без нарушения прокрутки. `getKey` должен быть стабильным — именно он сохраняется при переупорядочивании. Задайте `maxHeight`, если родитель не ограничен по высоте, например внутри Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Оборачивает каждого прямого потомка в ячейку сетки |
| `ContentRoot` | styled `div` | Типографский контейнер, в который рендерит отрисовщик контента |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навигация по документу](#doclayout) с опциональной компактной боковой панелью |

### Контент {#content}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | Отрисовщик Markdown, используемый страницами контента |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Один эмодзи из набора без загрузки всего датасета средства выбора |
| `FlagIcon` | `{ code, … }` | Флаг страны, используемый компонентом `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, который переключается на резервную иконку при ошибке загрузки источника |

### Обратная связь и оверлеи {#feedback-and-overlays}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Уведомление внутри потока контента, а не у края страницы. Правила для ошибок форм см. в разделе [Формы](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для областей, над которыми нет `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Всплывающее окно, для которого предназначен `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Перекрывающиеся аватары со счётчиком переполнения |

### Диаграммы {#charts}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Строки легенды, которые можно использовать отдельно от диаграммы |
| `ChartLoading` | `{ sx, className, type }` | Скелетон в форме диаграммы |

### Внутренние компоненты навигации {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` и `NavSectionMini`
составляют API навигации и описаны выше. Части, из которых они собраны —
`Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` —
экспортируются, чтобы проект мог построить структуру навигации, не
покрываемую четырьмя пресетами. Обращайтесь к ним только в таких случаях;
пресеты уже включают поведение доступности.

### В других разделах {#elsewhere}

Компоненты `Map`, `MapMarker`, `MapPointPicker` и `MapCoverageLayer`
описаны на отдельной странице: [Карты](./maps.md). Поля ввода `Field.*`
находятся в разделе [Формы](./forms.md).

## Исследовательские документы {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ru" />

`@omnitron-dev/prism/components/research` добавляет конвейер Markdown с сохранением исходного текста → типизированный документ → React. Импортируйте `@omnitron-dev/prism/components/research/styles.css` один раз. Поддерживаются GFM, стабильные Unicode-якоря заголовков, блоки примечаний, вкладки, KaTeX и строгие диаграммы Mermaid. `parseResearchMarkdown(source, documentId)` возвращает дерево документа, структуру заголовков и диагностику; атрибуты узлов сохраняют позиции в исходном тексте.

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

Используйте `$...$` / `$$...$$` для математических формул, блок кода `mermaid` для диаграмм и блок кода `prism` с содержимым `{"type":"quantity","version":1,"props":{"value":3}}` для зарегистрированного виджета. `:::note`, `:::warning` и `:::tabs` со вложенными `:::tab{label="..."}` используют синтаксис директив. Пользовательские виджеты — это обычные React-компоненты, принадлежащие хост-приложению, с явной версионированной валидацией пропсов. Исходный документ не может импортировать JavaScript, регистрировать компоненты или предоставлять права доступа. Реестры принадлежат каждому документу, а не глобальному состоянию процесса. `TipTapRenderer` также предоставляет `nodeRenderers` и `inheritRegisteredNodes`; существующие глобальные регистрации продолжают поддерживаться по умолчанию, тогда как `ResearchDocument` отключает наследование.

Необработанный HTML и неподдерживаемые конструкции остаются инертными с выводом диагностики по исходному тексту. Неподдерживаемые движки диаграмм сохраняют свой исходный код; Pintora не интерпретируется как Mermaid. TeX запускается с отключённым режимом доверия (`trust`) и ограничениями на раскрытие макросов и размер. Исходный код Mermaid не может изменять конфигурацию отрисовщика; полученный SVG очищается и отображается как изолированное SVG-изображение, сохраняя стили макета без вставки управляемого документом CSS на страницу. Активные элементы и ссылки удаляются; граница изображения в браузере отключает выполнение скриптов и загрузку внешних ресурсов. Смены темы сериализуются. Диаграммы центрируются вплоть до их естественной ширины и на узких экранах сжимаются до 75% перед появлением горизонтальной прокрутки; пользовательские отрисовщики могут повторно использовать `diagramMediaStyle(viewBox, fit)` и `useDiagramFontRevision(fontFamily)` из `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"` при рендеринге контента, использующего явные якоря заголовков `{#id}` и ссылки на фрагменты с пространствами имён. Для рендеринга недоверенных или приватных сообщений компонент `Markdown` из `@omnitron-dev/prism/components/content-renderer` поддерживает `embeddedMedia="text"`, позволяющий показывать описания изображений, сохраняя обычные ссылки кликабельными. Ограничения на исходный текст, AST, блоки и рёбра ограничивают принимаемые входные данные, **но не время выполнения**: Mermaid выполняется в основном потоке браузера. Принадлежащие хосту виджеты должны самостоятельно соблюдать политики доступности, ресурсов, сети и разрешений хоста. Этот отрисовщик обеспечивает только представление, а не проверку доказательств или предметно-специфичную семантику доказательств. Хост владеет неизменяемым идентификатором ревизии, проверкой дайджеста, авторизацией и публикацией. Неизвестные или завершившиеся с ошибкой блоки сохраняют исходный текст, а не маскируются под успешную проверку.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ru" />

Блочный научный редактор на базе Tiptap/ProseMirror, использующий тот же
контракт Markdown, математических формул, диаграмм и виджетов, что и `ResearchDocument`.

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

`initialSource` намеренно задаёт только начальное значение, а не управляемую
строку при каждом нажатии клавиши. Заменяйте React-атрибут `key` при загрузке
другой редакции или явном разрешении конфликта. `onChange` получает синхронный
неизменяемый снимок `ResearchSnapshot` (`format`, `blocks`, `getSource()`);
операция сохранения не ждёт отложенного (debounced) обновления. Сохраняйте
возвращаемый Markdown, а не внутренний JSON ProseMirror. Хост-приложение
отвечает за ревизии, авторизацию, запросы на сохранение, конфликты и
совместную работу.

| Свойство | Назначение |
| -------- | ---------- |
| `initialSource` | Начальный Markdown. Для неизменённых блоков сохраняется исходный текст. |
| `onChange` | Снимок транзакции; храните последний снимок в `ref`, чтобы избежать повторного рендеринга всего приложения. |
| `ref` | `getSnapshot()` и `focus()`. |
| `readOnly` | Блокирует как элементы управления, так и редактируемую область. |
| `maxSourceLength` | Ограничение длины исходного текста в кодовых единицах UTF-16, ограниченное глобальным пределом парсера исследовательских документов. |
| `labels`, `previewLabels` | Надписи элементов управления редактора и общие подписи научного предпросмотра. |
| `widgets` | Явный реестр `ResearchWidgets` с областью видимости редактора. |
| `insertions` | Дополнительные рецепты блоков `{ id, label, source, keywords? }`, предоставляемые хостом. |
| `blockControls` | Показывать одно контекстное поле управления блоками (по умолчанию `true`). Клавиатурные команды остаются доступными, даже когда оно скрыто. |
| `className`, `sx` | Настройка внешнего вида, совместимая с темой. |

Введите `/` в пустом абзаце, чтобы открыть палитру вставки. Заголовки, списки,
списки задач, код, строчные формулы и обычные таблицы GFM имеют редактируемую
структуру. Блочные формулы, диаграммы, зарегистрированные виджеты и
неподдерживаемый синтаксис сохраняют исходный код в виде атомарных блоков с
научным предпросмотром и диалогом редактирования исходника. Контекстная боковая
панель (gutter) предлагает вставку и меню блока на уровне наведённого или
выделенного блока. Перетаскивайте маркер захвата для изменения порядка; на
сенсорных устройствах используйте меню. Сочетание Ctrl/Command + Alt + Стрелка
вверх/вниз перемещает текущий блок без указателя. Все три способа используют
транзакции ProseMirror на основе идентификаторов, отклоняют устаревшие
идентификаторы и сохраняют курсор внутри перемещённого абзаца. Каждая отдельная
операция над блоком представляет собой самостоятельный шаг отмены, отделённый
от соседнего ввода текста. Надписи `blockMenu` и `dragBlock` поддерживают
локализацию. Для документа монтируется только одна боковая панель; научный
контент не копируется во второе редактируемое дерево DOM. Редактирование всего
документа и исходного кода блока являются явными операциями. Переключение в
режим `readOnly` закрывает открытые диалоги редактирования и блокирует команды
транзакций. Неподдерживаемые объединения ячеек таблиц и операции, превышающие
бюджет, отклоняются, а не сглаживаются и не обрезаются молча.

Незатронутые блоки сохраняют исходные окончания строк и синтаксис.
Отредактированные поддерживаемые блоки сериализуются с экранированием Markdown.
Это **не** гарантия побайтового сохранения после каждого редактирования:
перенос через буфер обмена HTML может канонизировать обычный Markdown. Атомы
формул, непрозрачный научный исходный код и поддерживаемое форматирование
сохраняются. Справочные ссылки (reference-style), выровненные таблицы и
неизвестные конструкции остаются блоками исходного кода, а не аппроксимируются
с потерей данных. Идентификаторы блоков сеанса не являются стабильными
идентификаторами публикации или цитирования; храните неизменяемый идентификатор
редакции и локаторы исходного кода в модели приложения.

Научный предпросмотр активируется вблизи области просмотра. React не
перерисовывает родительский документ при каждой транзакции; сериализация
неизменённых блоков кэшируется по неизменяемому узлу ProseMirror. Сериализация
и структурная валидация по-прежнему имеют затраты, пропорциональные размеру
документа, а представления узлов React также требуют ресурсов. Измеряйте
задержку ввода в браузере отдельно от парсинга или сериализации; гарантии
редактирования за константное время или работы с документами произвольного
размера не даются.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ru" />

Настраиваемая поверхность на базе React Flow для типизированных отношений знаний. Модель данных не зависит от координат узлов React Flow. Отношение выступает полноценным узлом с упорядоченными именованными вхождениями входов и выходов, а не сводится к несвязанным попарным рёбрам.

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

Компонент не верифицирует само отношение. Хост-приложение определяет, представляет ли оно цитирование, гипотезу, вывод или иной тип связи. Повторяющиеся участники в разных ролях сохраняются, циклы допускаются. Валидация входных данных отклоняет дублирующиеся идентификаторы и висячие ссылки. Идентификаторы сущностей и отношений имеют независимые пространства имён.

| Свойство | Назначение |
| ---- | ------- |
| `data` | Объект `KnowledgeGraphData` с сущностями и отношениями. |
| `visibleBudget` | Максимальное количество видимых узлов сущностей и отношений; по умолчанию 300. |
| `labels` | Локализованные элементы управления, инструкции и диагностические сообщения. |
| `onSelect` | Выбор сущности или отношения, включая сброс выбора. |
| `layout` | Координаты для `KnowledgeProjection`, передаваемые хост-приложением. |
| `onLayoutChange` | Визуальные координаты после перетаскивания; не является семантической мутацией графа. |
| `renderDetails` | Инспектор выбранного объекта со стороны хост-приложения. |
| `height` | Высота карты, по умолчанию 560px. |
| `edgeLabelGap` | Минимальный зазор в координатах холста между измеренными метками ролей и узлами; по умолчанию 8. |
| `edgeLabelMaxWidth` | Максимальная ширина метки до переноса строки в единицах холста; по умолчанию 240. |
| `className`, `sx` | Стилизация и интеграция с темой. |

Индекс с поиском и карта используют общий выбор. Элемент управления разворачиванием открывает доступное полноэкранное рабочее пространство, диалоговое окно которого получает доступное имя из видимого заголовка графа (`aria-labelledby`), сохраняя текущий выбор и раскладку; клавиша Escape или кнопка сворачивания закрывает диалог и возвращает клавиатурный фокус на кнопку разворачивания (`labels.title`, `labels.expand` и `labels.collapse` локализуют эти элементы управления). Доступные с клавиатуры элементы управления индексом и списочное представление служат альтернативой пространственной навигации. Ограниченная окрестность включает отношение только вместе со всеми его конечными точками. Интерфейс явно сообщает об исключённых отношениях. Крупный граф открывается с индекса, из которого пользователь выбирает нужную окрестность; отсутствие ребра в таком представлении не означает отсутствия связи. Передавайте только авторизованные данные: этот бюджет отображения не является механизмом контроля доступа, ограничением хранилища или заменой серверной пагинации. Сетка по умолчанию представляет собой детерминированную стартовую раскладку, а не причинно-следственное упорядочение. При передаче координат используйте `entityNodeId` и `relationNodeId`.

Метки ролей используют общий слой измеренного размещения. Каждое упорядоченное вхождение сохраняет свой полный текст и идентичность, включая повторяющихся участников. Prism измеряет отрендеренный прямоугольник метки, переносит длинные названия ролей и размещает блоки так, чтобы они не перекрывали другие метки и узлы. Смещённые метки соединяются пунктирной выноской с серединой собственного пути. Размещение детерминировано для измеренной геометрии; оно не претендует на глобально минимальную раскладку и не кодирует семантический приоритет через позицию.

Компонент пересчитывает размещение при изменении путей, текста, шрифтов или размеров узлов. Панорамирование и масштабирование трансформируют ту же самую геометрию сцены. Элемент управления подгонкой масштаба учитывает метки, выходящие за границы узлов; последующие правки сохраняют область просмотра пользователя. Все допущенные рёбра остаются смонтированными, поэтому отсечение по области просмотра не может незаметно отбросить роли или изменить их расположение. `visibleBudget` по-прежнему ограничивает допущенную проекцию инцидентности. Выберите линию, чтобы просмотреть её отношение и полный упорядоченный список портов; индекс с поиском остаётся клавиатурной альтернативой. Используйте `useKnowledgeNavigation` из `@omnitron-dev/prism/components/knowledge-graph` для управления навигацией по вложенным окрестностям (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) с сохранением фокуса.

### Выбор движков и область применения {#engine-choices-and-scope}

Научный редактор расширяет существующий стек Tiptap/ProseMirror, позволяя избежать второй несовместимой модели документа. BlockNote предоставляет готовый блочный интерфейс поверх ProseMirror; Lexical предлагает другую модель состояния редактора и систему плагинов; Slate/Plate, Milkdown, Editor.js и Quill задают иные контракты интеграции. Ни один из этих вариантов не является автоматически быстрее для такой нагрузки. Выбранный подход объединяет управляемый хостом дизайн MUI в Prism, сохранение Markdown и научный рендеринг в рамках единого контракта. [Руководство по производительности](https://tiptap.dev/docs/guides/performance) Tiptap легло в основу подписок на транзакции и изолированного рендеринга React.

React Flow используется для инспектируемых интерактивных диаграмм отношений. Его [руководство по производительности](https://reactflow.dev/learn/advanced-use/performance) определяет применение стабильных компонентов узлов, мемоизированных проекций и ограниченных представлений. Рендереры на базе Canvas или WebGL, такие как Cytoscape или Sigma, остаются возможным выбором на уровне хост-приложения для агрегированных обзоров после замера реального масштаба. Текущий компонент не является неограниченным холстом на миллион узлов или движком семантического вывода. Оба компонента поддерживают метки, данные, политики и реестры расширений, принадлежащие приложению; ни один из них не требует конкретного предметного бэкенда.

Исследовательский редактор Prism представляет собой независимо реализованный интерфейс на открытом ядре Tiptap/ProseMirror. Он не включает платный шаблон Tiptap Notion. Стиль взаимодействия с блоками не является форматом хранения или моделью доказательства. Совместная работа в реальном времени, долговременные идентификаторы блоков, офлайн-черновики, предметно-ориентированные семантические команды и проверка доказательств требуют явных протоколов со стороны хост-приложения и не подразумеваются самими блочными элементами управления. Браузерный набор приёмочных тестов охватывает реальное перетаскивание, перемещение с клавиатуры, узкие тёмные макеты, доступность и точные снимки сериализованного исходного кода. Отдельный тестовый сценарий ввода текста в документе из 2000 блоков фиксирует время от beforeinput до кадра анимации; это локальные диагностические замеры, а не полевая метрика INP или заявление о самом быстром редакторе.

### Дополнительные экспортируемые компоненты {#additional-exported-components}

| Компонент / вспомогательная функция | Точка входа | Назначение |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Селектор эмодзи с поиском (набор данных ~80 КБ в gz; импортируйте через подпуть, чтобы ограничить загрузку рамками маршрута) |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Доступная панель пагинации с непрозрачным курсором (`first`, `previous`, `next`, `pending`, `labels`, `status`) и сохранением фокуса |
| `<Rail>` | `@omnitron-dev/prism/components` | Горизонтальная лента элементов с CSS scroll-snap, адаптивной шириной `itemWidth` и стрелками прокрутки, реагирующими на наведение |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Учитывающий локаль чип статуса обратного отсчёта с переходом `later` → `soon` → `urgent` → `overdue` и подсказкой с элементом `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Сворачиваемый слот размещения в режимах `tile`/`banner`/`compact` с состоянием загрузки, сохраняющим макет |
| `useAccordion` | `@omnitron-dev/prism/components` | Вспомогательный хук для управляемого и неуправляемого состояния аккордеона |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Императивный триггер предохранителя ошибок и вспомогательные функции разбора кадров стека |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Плагин спойлеров для Markdown и вспомогательные функции преобразования HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Настраиваемые примитивы и расширения панели инструментов TipTap |

## Выборочный импорт компонентов {#opt-in-component-imports}

Console импортирует свои компоненты через выделенные точки входа пакета. Каждая точка входа в опубликованной сборке содержит как JavaScript, так и файлы объявлений типов, поэтому приложения могут использовать навигацию, обратную связь и таблицы данных без загрузки карт или редакторов форматированного текста.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Независимый импорт поддерживается для следующих групп компонентов:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs` (а также выделенные подпути стилей `*/styles.css` для `chart`, `content-renderer`, `knowledge-graph`, `map`, `research` и `research-editor`).

Используйте `@omnitron-dev/prism/core` для `PrismProvider` и его базовых хуков, `@omnitron-dev/prism/ui` для легковесных примитивов MUI v9 и `PrismDatePicker`, `@omnitron-dev/prism/layouts` для компоновки макетов, `@omnitron-dev/prism/state` для хранилищ и `@omnitron-dev/prism/netron` для RPC и защитников аутентификации. Корневой индексный модуль остаётся совместимым, однако выборочный импорт даёт потребителю более строгий контроль над графом зависимостей.

## См. также {#see-also}

- [Блоки](./blocks.md) — полностраничные композиции, собранные из компонентов
- [Макеты](./layouts.md) — компоненты оболочки
- [Формы](./forms.md) — `<Field>` и формы на основе схем
- [Каталог хуков](./hooks-catalog.md) — все 55 React-хуков
- [Тема](./theme.md) — цвета, типографика, тёмная тема
