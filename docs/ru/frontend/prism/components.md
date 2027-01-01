---
sidebar_position: 2
id: "ru/frontend/prism/components"
slug: "/ru/docs/frontend/prism/components"
title: "Каталог компонентов"
description: "Покомпонентный справочник для виджетов в Prism."
locale: "ru"
canonicalId: "frontend/prism/components"
canonicalSha256: "3abe5bbd711c4523"
---

# Каталог компонентов {#components-catalog}

Выберите задачу, попробуйте пример и откройте **Source code**, чтобы изучить TypeScript-код.
Справочник остаётся доступным даже при отключённом JavaScript.

| Задача | Перейти к |
| --- | --- |
| Объяснить ошибку или показать прогресс | [Статус и обратная связь](#status--feedback) |
| Предложить перезагрузку без потери черновика | [Уведомления об обновлениях](#update-notices) |
| Представить записи | [Отображение данных](#data-display) |
| Переключаться между экранами | [Навигация](#navigation) |
| Собрать ввод от пользователя | [Формы](#input--form) |
| Выстроить композицию страницы | [Утилиты вёрстки](#layout--utility) или [макеты страниц](./layouts.md) |
| Собрать рабочее пространство для документов | [Макет документа](#doclayout) или [рабочие пространства для исследований](./research.md) |

Для готовых секций экрана используйте [блоки](./blocks.md).
Перед интеграцией компонента проверьте [импорты](#per-component-subpaths) и [поведение клавиатуры](#accessibility--across-the-catalog).

## Статус и обратная связь {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Этот пример запускается в корректном состоянии. Нажмите **Show validation error**, чтобы изучить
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
| `title` | `ReactNode` | — | Полужирная первая строка |
| `onClose` | `() => void` | — | Отрисовывает кнопку закрытия |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Визуальная выразительность |
| `icon` | `ReactNode \| false` | (определяется автоматически) | Переопределение (или `false`, чтобы скрыть) |
| `closable` | `boolean` | `false` | Показать кнопку закрытия |

**`<FormAlert>`** — это каноническая поверхность для **встроенных** ошибок
форм (toast/snackbar зарезервированы для кратковременных фоновых событий).
По умолчанию используется `severity="error"`; передавайте сообщение как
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

Не размонтируйте редактор при поступлении новой сборки. Создайте один монитор на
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

Приведённый выше считыватель сравнивает только идентификаторы сборок. Для режима обслуживания
используйте доверенную конечную точку статуса, которая явно разрешает или завершает блокировку.
Определитесь, как отображать каждое состояние, прежде чем включать блокирующий ответ.

| Снимок | Что видит пользователь | Когда изменяется |
| --- | --- | --- |
| `current` | Уведомления нет | Также является начальным снимком на сервере до первого чтения. |
| `scheduled` | Неблокирующее объявление | Необязательный параметр `checkAt` в миллисекундах эпохи запрашивает повторное чтение. Наступление этого времени не запускает блокировку. |
| `holding` | Модальное окно с обязательным `title` | Подтверждённый статус или вызов `updates.hold(data)` после аутентифицированного отказа по причине обслуживания. |
| `unconfirmed` | Блокирующее уведомление остаётся открытым | Ошибка чтения или потеря соединения во время блокировки. Предложите `updates.refresh()`. |
| `available` / `load-error` | Неблокирующее уведомление с предоставленным вами действием | Другая сборка или ошибка предзагрузки Vite. Ошибка ресурса сама по себе не доказывает наличие обновления. |

`useUpdateMonitor` запускает и освобождает наблюдатель вместе со своим компонентом.
Интервалы по умолчанию составляют 60 секунд в обычном режиме и 5 секунд при блокировке.
Таймаут чтения — 5 секунд. Скрытые или офлайн-вкладки прекращают опрос и
проверяют состояние снова при возвращении. Ошибка чтения сама по себе не может снять блокировку.
Держите форму примонтированной под модальным окном. Клавиша Escape и клики по фону не могут
его закрыть. Монитор никогда не перезагружает вкладку и не повторяет операцию пользователя.
Чтобы инициализировать монитор в модуле ранней загрузки или в серверно-нейтральном коде
без подтягивания React или MUI, импортируйте `createUpdateMonitor` (и его типы
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
из `@omnitron-dev/prism/update-monitor` — он экспортирует точно ту же фабрику,
что и `@omnitron-dev/prism/components/alert`, оставляя `useUpdateMonitor` и
`UpdateNotice` внутри UI-точки входа.
Посмотрите, как [Console обрабатывает сбойный маршрут](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` также экспортирует `<NotificationCenter>` —
доступный с клавиатуры диалог уведомлений, используемый в Console и совместных
рабочих пространствах для исследований. Открытие диалога никогда не помечает элементы прочитанными автоматически;
хост передаёт авторизованные, разбитые на страницы данные `items: NotificationCenterItem[]`,
`unreadCount`, состояние фильтра `unreadOnly`, коллбэки `onOpenItem`, `onMarkRead` и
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

Кратковременные глобальные уведомления. `<PrismProvider>` **не** монтирует хост
snackbar автоматически — оберните приложение в `<SnackbarProvider>` (из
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
`maxSnackbars` и `sx` на компоненте `<SnackbarProvider>`.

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

`onConfirm` может быть асинхронным — передайте `loading`, чтобы показывать спиннер
на время выполнения. Также экспортируется пресет `<DeleteDialog>`. Передайте
`mobileSheet` (по умолчанию `false`) в `<ConfirmDialog>` или `<DeleteDialog>` — либо
примените экспортируемый хелпер `mobileDialogSheetSx` из
`@omnitron-dev/prism/components/confirm-dialog` к пользовательскому MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` — чтобы отрисовывать нижнюю выдвижную панель
ниже точки останова `sm` (высотой до `90dvh`, с учётом safe-area и `env(keyboard-inset-height)`,
прокручиваемым содержимым и переносом действий), оставляя десктоп, `fullScreen`
и `scroll="body"` без изменений.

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

Опускайте `onClose`, пока проверку нельзя безопасно закрыть; фокус возвращается к
триггеру после закрытия через `useOverlayFocusReturn`.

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

Полноэкранный индикатор загрузки — типичный сценарий использования это fallback для Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Передайте `portal` для рендеринга через портал или переопределите
индикатор прогресса через `slots.progress` / `slotProps.progress`.
Также экспортируются `SplashScreen` (брендированный полноэкранный) и `Spinner` (встроенный).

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
специальные экспорты `<CardSkeleton>` и `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="ru" />

Дружелюбная карточка пустого состояния. Используйте для каждого списка, который может оказаться пустым.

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

И `illustration`, и `icon` принимают `ReactNode` (встроенных именованных
иллюстраций нет). `icon` отрисовывается внутри круглой цветной
обёртки; `illustration` отрисовывается как есть.
`SearchEmptyContent` и `LoadingEmptyContent` являются готовыми
пресетами.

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
обработчиков событий — они проходят через глобальные обработчики ошибок окна.
Опустите `fallback`, чтобы использовать встроенный экран ошибки (с деталями стека
в режиме разработки).

Разместите границу маршрута вокруг outlet и держите постоянные редакторы
снаружи неё. Если новое значение `resetKeys` вызывает сбой, граница
показывает fallback один раз. Последующее изменение ключей сбрасывает уже
видимый fallback. Это предотвращает повторную попытку загрузки сбойного маршрута во время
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

Линейный и круговой варианты; детерминированный и недетерминированный
режимы. (Единого экспорта `<Progress>` нет — выбирайте конкретный
компонент.)

`CountdownRing` ведёт обратный отсчёт до **крайнего срока** (`Date` или строка
ISO), а не в течение длительности: он переживает повторное монтирование и
перевод вкладки в фон, с чем таймер длительности не справляется.
`totalMs` выступает только знаменателем для заполненной доли — опустите
его, и кольцо начнёт с полного заполнения. Оно переключается на `warningColor` ниже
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
`change` (процент, отрисовывается с направлением изменения), `icon`,
`color`, `subtitle` и `loading`. Он расширяет
`Omit<CardProps, 'children'>`, поэтому `title` является допустимым свойством —
унаследованным от `Card`, — но это *заголовок карточки*, а не
показатель статистики. Плитка с `title` и `total` отрисовывает заголовок с
пустым показателем под ним, поэтому неправильная пара не выглядит
сломанной с первого взгляда. На узких контейнерах `StatCard` использует встроенный
container query (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
при переданной `icon`): текстовая колонка аккуратно переносится (`minWidth: 0`,
`overflowWrap: 'anywhere'`), скелетоны загрузки ограничиваются `maxWidth: '100%'`, а
декоративная обёртка `icon` (`aria-hidden="true"`) автоматически скрывается при ширине ниже
`10rem`.

| Свойство | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Визуальная выразительность |
| `title` | `ReactNode` | — | Заголовок шапки карточки |
| `subheader` | `ReactNode` | — | Подзаголовок шапки карточки |
| `headerAction` | `ReactNode` | — | Слот в правом верхнем углу шапки |
| `actions` | `ReactNode` | — | Строка действий в нижней части |
| `disablePadding` | `boolean` | `false` | Убрать отступы содержимого |

`Card` расширяет `Card` из MUI, поэтому свойства MUI (`onClick`, `elevation`,
`sx`, …) передаются напрямую. Также экспортируются `CardSection` и `StatCard`.
Карточки обычно располагаются внутри `<Grid>` — сам `<Card>`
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

| Свойство | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | URL изображения; при отсутствии отображаются инициалы |
| `name` | `string` | — | Используется для инициалов и alt-текста |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Точка индикатора статуса |
| `badge` | `ReactNode` | — | Угловой бейдж (например, счётчик) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Резервное отображение **детерминировано** — одно и то же имя всегда даёт
один и тот же цвет и инициалы, поэтому пользователей можно визуально различать
даже без фотографий.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ru" />

`<Badge>` оборачивает Badge из MUI (используйте `badgeContent` / `variant="dot"`).
Для наложения счётчика удобнее использовать хелпер `<CountBadge>` (с `count` /
`max`); `<StatusDot>` отрисовывает отдельную точку
статуса:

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

`max` ограничивает отображаемое значение с суффиксом `+` (`99+`);
`variant="dot"` показывает цветную точку без числа.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ru" />

Низкоуровневая таблица. Для большинства таблиц в приложении лучше использовать
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) или
`<AdminDataTable>` (реэкспортируется из `components/admin-filters`),
которые добавляют фильтрацию, сортировку, пагинацию и действия со строками.

Компонент `<Table>` управляется через конфигурацию — передайте `columns` и `data`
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

Начиная с Prism 0.4.13 задавайте `rowHeader: true` для столбца, который идентифицирует каждую запись. Его ячейки становятся нативными заголовками строк, благодаря чему программа чтения с экрана может определить запись при чтении значения в другом столбце.
Компонент также поддерживает пропы `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — отрисовывает по одному размеченному
`<tbody>` на каждую группу на текущей странице, причём невыбираемые строки `data-group-header`
пропускаются при навигации клавишами-стрелками в `TableViewport` и исключаются из
подсчёта пагинации, но исходные индексы страницы сохраняются в колбэках строк)
и `loading` (см. `TableProps`). И `Table`, и `AdminDataTable` используют
ограниченный `TableViewport` с поддержкой фокуса с клавиатуры и локализуемым `scrollLabel`.
Пагинация остаётся за пределами области прокрутки и подстраивается под ширину контейнера;
`maxHeight` ограничивает область строк. Закреплённые ячейки заголовка используют непрозрачную поверхность темы.
Строки с `onRowClick` реагируют на Enter и Пробел, когда фокус находится на самой строке;
события клавиатуры от вложенных элементов управления сохраняют своё исходное поведение.

Для обеспечения читаемости столбцов используйте `TableColumn.minWidth` или `sx` таблицы.
`AdminDataTable` принимает `minWidth` для всей таблицы и `ColumnDef.minWidth` для
отдельных столбцов. Для составной MUI-таблицы используйте ту же область прокрутки напрямую:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Размещайте пагинацию за пределами `TableViewport`. Этот компонент отвечает только за область прокрутки,
а не за данные строк, сортировку или вторую реализацию пагинации.

Для числовых сравнений в общем диапазоне, где пользователям программ чтения с экрана и зрячим
пользователям нужны точные значения наряду с визуальными маркерами, пакет `@omnitron-dev/prism/components/table`
(также реэкспортируется из `@omnitron-dev/prism/components` и корневого модуля) экспортирует
`ComparisonScale` (вместе с `ComparisonScaleProps` и `ComparisonScaleRow`):

```tsx
import {
  ComparisonScale,
  type ComparisonScaleProps,
  type ComparisonScaleRow,
} from '@omnitron-dev/prism/components/table';

const rows: readonly ComparisonScaleRow[] = [
  { id: 'p50', label: 'Median', value: 42, shape: 'circle' },
  { id: 'p95', label: 'p95', value: 118, shape: 'diamond' },
  { id: 'p99', label: 'p99', value: null, shape: 'triangle' },
];

const scaleProps: ComparisonScaleProps = {
  caption: 'Request latency by percentile',
  min: 0,
  max: 150,
  unit: 'ms',
  rows,
  formatValue: (v) => `${v} ms`,
  missingLabel: 'N/A',
};

<ComparisonScale {...scaleProps} />;
```

`ComparisonScale` отрисовывает нативный элемент `<table>` с заголовками строк, декоративной
SVG-шкалой точечной диаграммы (`aria-hidden="true"`) и значениями в `<bdi>`. В каждой строке используется
одна из четырёх различных форм маркера (`'circle' | 'square' | 'diamond' | 'triangle'`);
значение `0` отображается в начале диапазона, `null` выводит `missingLabel` (по умолчанию
`'—'`) без маркера, а некорректные границы, дублирующиеся идентификаторы, неподдерживаемые формы или
выходящие за пределы диапазона значения выбрасывают `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (также
реэкспортируется из `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` и `@omnitron-dev/prism`) предоставляет
административную таблицу с серверной пагинацией, сортировкой и выбором строк на базе
`TableViewport` с явным разделением состояний чтения, благодаря чему устаревшие строки и преждевременные
итоги никогда не попадают в интерфейс при изменении запроса или прав доступа.

| Состояние | Пропы | Поведение при отрисовке |
| --- | --- | --- |
| Первое чтение или смена области видимости | `loading={true}` (имеет приоритет над `refreshing`) | Устанавливает `aria-busy="true"` на таблицу, отрисовывает метку с `role="status"` (`loadingLabel`, по умолчанию `'Loading data…'`) за пределами занятой таблицы, показывает строки-скелетоны с `aria-hidden` и скрывает предыдущие строки, `loadError`, `renderExpanded`, `bulkActions` и `TablePagination` (подавляя преждевременные итоги `0–0 of 0`). |
| Обновление той же авторизованной страницы | `refreshing={true}` с подтверждёнными `data` (`loading={false}`) | Устанавливает `aria-busy="true"`, объявляет `refreshingLabel` (по умолчанию `'Refreshing data…'`) за пределами таблицы, оставляет текущие строки и диапазон видимыми в режиме только для чтения, отключает сортировку, выбор строк, клавиатурную навигацию `TableViewport` и пагинацию, скрывает `bulkActions` и частичный `loadError`, устанавливает `inert` на `<tbody>` и блокирует события указателя, клика, изменения, отправки формы и активации с клавиатуры из **порталов React** внутри ячеек или раскрытых строк (оставляя активными `Tab` и `Escape` для перемещения фокуса и закрытия). |
| Обновление без пригодных строк | `refreshing={true}` с `data={[]}` | Отрисовывает только статус `refreshingLabel` и скелетоны с `aria-hidden`; скрывает `emptyMessage`, `loadError`, пагинацию и `Previous page`. |
| Подтверждённый пустой запрос | `data={[]}`, `total={0}`, `!loading && !refreshing`, без `loadError` | Отрисовывает `<EmptyIcon />` и `emptyMessage` (`role="status"`) без диапазона пагинации и с неинтерактивными обычными заголовками сортировки. |
| Пустая последующая страница | `data={[]}`, `total > 0`, `!loading && !refreshing`, без `loadError` | Объявляется `paginationLabels.emptyPage` (по умолчанию `'No rows on this page'`) и отрисовывается фокусируемая кнопка `Previous page` (`paginationLabels.previousPage`) при `page > 0` без вводящего в заблуждение диапазона. |
| Ошибка чтения | Непустой `loadError`, `!loading && !refreshing` | При `data={[]}`: отображает `loadErrorLabels.empty` (`'Could not load this data'`) + детали ошибки, скрывает `emptyMessage` и пагинацию и оставляет кнопку `Previous page` доступной при `page > 0`. При `data.length > 0`: выводит баннер предупреждения (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) над существующими строками. |

`AdminDataTable` не хранит внутренний кэш предыдущих страниц. Включайте режим
`refreshing` **только** в том случае, если аутентифицированный пользователь, права доступа, рабочее пространство,
фильтры, сортировка и страница остались прежними. При изменении любого из этих параметров очистите
предыдущие `data`, `total`, `selectedKeys`, открытые меню строк и `loadError`, задайте
`loading={true}` и отбрасывайте запоздалые ответы от устаревших запросов.

```tsx
import { useState } from 'react';
import {
  AdminDataTable,
  type ColumnDef,
} from '@omnitron-dev/prism/components/admin-filters/admin-data-table';

interface OrderRow {
  id: string;
  number: string;
  status: string;
}

const columns: ColumnDef<OrderRow>[] = [
  { key: 'number', header: 'Order', sortable: true, render: (row) => row.number },
  { key: 'status', header: 'Status', render: (row) => row.status },
];

export function OrdersTable({
  rows,
  total,
  page,
  isScopeChange,
  isSameQueryRefresh,
  loadError,
  onPageChange,
}: {
  rows: OrderRow[];
  total: number;
  page: number;
  isScopeChange: boolean;
  isSameQueryRefresh: boolean;
  loadError: string | null;
  onPageChange: (nextPage: number) => void;
}) {
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());

  const handlePageChange = (nextPage: number) => {
    setSelectedKeys(new Set());
    onPageChange(nextPage);
  };

  return (
    <AdminDataTable<OrderRow>
      columns={columns}
      data={rows}
      total={total}
      page={page}
      pageSize={25}
      onPageChange={handlePageChange}
      rowKey={(row) => row.id}
      loading={isScopeChange}
      refreshing={isSameQueryRefresh}
      loadingLabel="Loading orders…"
      refreshingLabel="Refreshing orders…"
      emptyMessage="No orders found"
      loadError={loadError}
      loadErrorLabels={{
        empty: 'Could not load orders',
        partial: 'Some orders could not be loaded',
      }}
      paginationLabels={{
        emptyPage: 'No orders on this page',
        previousPage: 'Previous page',
      }}
      selectable
      selectedKeys={selectedKeys}
      onSelectionChange={setSelectedKeys}
    />
  );
}
```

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

Отдельная точка входа `components/chart` не включает графики в основной реэкспорт
компонентов приложения. Библиотека построения графиков загружается лениво. Числовые значения высоты
резервируют место под график во время загрузки; обёртка может сжиматься внутри flex- и grid-контейнеров.
Всплывающие подсказки и легенды наследуют активную тему, включая пользовательские префиксы CSS-переменных.
Настройка `prefers-reduced-motion` отключает анимации, даже если вызывающий код их включает.

Для операционных временных рядов используйте прямые линии, явные единицы измерения и метки локального или UTC-времени.
`ChartSeries` принимает `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` и
`Array<{ x: string | number; y: [number, number] | null }>` (для интервалов `rangeBar` и
`rangeArea`, тогда как верхнеуровневый `number[]` остаётся числовым для круговых и кольцевых
диаграмм). Для пропущенных замеров используйте `null` (`y: null`); не подставляйте ноль и не соединяйте
длинные разрывы. Предоставляйте доступное имя (`role="img"`, `aria-label`) и табличную
альтернативу, когда важны точные значения. Элементы выбора должны быть обычными
кнопками с поддержкой клавиатуры за пределами изображения. `ChartLegends` переносит длинные метки.

Поддерживаемые значения `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Типа `column` нет — используйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="ru" />

Слайды передаются как **дочерние элементы** (не через проп-массив `slides`):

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

Управляйте состоянием открытия и индексом с помощью `useLightbox`, затем передайте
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

Навигация с клавиатуры (стрелки, Esc), элементы управления масштабом, миниатюры,
счётчик, опциональные кнопки скачивания и публикации.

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
резервный вариант при ошибке (URL в `fallbackSrc` или ReactNode в `fallback`),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, который отрисовывается даже при
показе `fallback` или пустых `src`/`srcSet`),
ленивую загрузку по умолчанию (отключается через `disableLazy`) и
опциональный `placeholder` на время загрузки. (Проп называется именно `ratio`, а не
`aspectRatio`.) Обновление источника (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) увеличивает внутреннее поколение рендера, синхронно перемонтирует
базовый `<img>` и игнорирует устаревшие колбэки `onLoad`/`onError`
от вытесненных запросов, исключая мелькание старого изображения при быстрых переходах `A → B → A`.

Для интерактивных областей загрузки или смены аватара либо баннера импортируйте `<ImageAction>`
(вместе с `Image` и `ImageWithDefault`) из
`@omnitron-dev/prism/components/image`:

```tsx
import { ImageAction } from '@omnitron-dev/prism/components/image';

<ImageAction
  variant="avatar" // 'avatar' | 'banner'
  src={user.avatarUrl}
  alt={user.name}
  label="Change avatar"
  onClick={openAvatarPicker}
/>
```

`ImageAction` оборачивает `<Image>` в один доступный компонент `ButtonBase` с отцентрированной
иконкой `CameraIcon` (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`); действие удаления размещайте как
соседнюю кнопку, не вкладывая интерактивные элементы внутрь него.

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

Каждый тег имеет вид `{ id, name, slug, postCount, … }`; размер тегов в облаке
пропорционален `postCount`. При `variant="list"` вместо облака отрисовывается
ранжированный список. Колбэк `onTagClick` получает полный объект тега.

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
| ---- | --- | ------------ | ---------- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Цепочка навигационных ссылок |
| `heading` | `string` | — | Заголовок страницы над навигационной цепочкой |
| `activeLast` | `boolean` | `false` | Оставить последний элемент цепочки кликабельным |
| `backHref` | `string` | — | Показывает стрелку «Назад» перед заголовком |
| `action` | `ReactNode` | — | Слот для действия справа |
| `linkComponent` | `ElementType` | — | Компонент `Link` роутера для клиентской навигации |

Передайте `linkComponent` (например, `Link` из react-router), чтобы ссылки навигационной цепочки оставались клиентскими. Укажите реальные адреса назначения для родительских элементов и оставьте текущую страницу без `href`. Текущая страница объявляется с помощью `aria-current="page"`. Для кнопки «Назад», элементов цепочки и свёрнутых ссылок переполнения гарантируется интерактивная область размером не менее `24 × 24` px. На этом сайте используется исправление Prism, благодаря которому оба уровня остаются читаемыми в активной теме ещё до гидратации.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ru" />

Выпадающее меню. Используется в паре с `<IconButton>` или любым триггером:

`<Menu>` строится на основе конфигурации — передайте `items` (массив `MenuItemDef[]`), а состоянием открытия и привязки управляйте с помощью хука `useMenu`. Дочерних компонентов `<MenuItem>` / `<MenuDivider>` нет:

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
Также экспортируется вариант `<ContextMenu>` для контекстных меню по правому клику.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ru" />

Многоколоночное выпадающее меню для сайтов с глубокой структурой навигации. Оно строится на основе конфигурации — передайте массив `data` (дочернего компонента `<MegaMenuColumn>` нет). Используйте `MegaMenu` (автоматический режим) или явные варианты `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Компактные карточки для навигационных разделов. `<NavCard>` выполняет переход через `to` + `linkComponent` (не `href`); `icon` имеет тип `ReactNode`.
`<NavCardGrid>` автоматически переносит элементы на основе `minTileWidth` (без фиксированного числа `columns`):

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

Конструктор навигации боковой панели. `<DashboardLayout>` использует его внутри, но вы можете применять его и самостоятельно:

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

`<Stepper>` строится на основе конфигурации — передайте массив `steps` (отдельного компонента `<Step>` нет):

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

По умолчанию располагается горизонтально; передайте `orientation="vertical"` для бокового пошагового индикатора. `StepperActions` + `useStepper` берут на себя логику переключения «Далее», «Назад» и сброса.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ru" />

Отдельного компонента `<Tab>` нет. Либо передайте массив `tabs` из объектов `{ value, label, content }`, либо скомпонуйте дочерние элементы `<TabPanel>` — `<Tabs>` построит панель вкладок из `value` / `label` каждой панели и отобразит активную. В `onChange` передаётся непосредственно новое значение.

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

Хук `useTabs` управляет состоянием активного значения, если вам нужно контролировать его за пределами компонента.

Неуправляемые вкладки выбирают первый доступный элемент. Если все элементы отключены, активной панели нет. Управляемые вкладки, у которых `value` отсутствует или отключено, также оставляют все встроенные панели неактивными. Для предпросмотра только для чтения или представления, ожидающего гидратации, сохраняйте выбор в управляемом состоянии `value` и `onChange`, отрисовывая исходное содержимое за пределами отключённой панели вкладок (или через внешний `panelId`); последующее включение вкладок активирует этот выбор. Передайте `panelId` в `TabItem`, чтобы связать вкладку с внешней панелью при отсутствии `content`, и задайте `compactBelow` (`Breakpoint | number`), чтобы измерять flex-слот панели вкладок (исключая `action`) через `ResizeObserver` и переключаться на `NativeSelect` ниже порога — с плавным переносом фокуса при смене режима, сохранением выбора без вызова `onChange` и переключением ролей панелей на `role="region"` (закрываемые вкладки остаются вкладками при любой ширине).

Для индивидуально закрываемых вкладок установите `closable: true` на каждом элементе и передайте `onClose(value)`. Иконка закрытия является частью самой вкладки, а клавиша **Delete** запрашивает закрытие, когда фокус находится на вкладке. Клик по кнопке закрытия не выбирает неактивную вкладку. `closeDisabled` блокирует закрытие, оставляя возможность выбора вкладки; `closeLabel` задаёт локализованное доступное имя. Те же параметры работают и для дочерних элементов `TabPanel`. Закрытие — это запрос: вызывающий код отвечает за подтверждение и удаление, а также за выбор вкладки в управляемом режиме. После удаления фокус переходит на следующую доступную вкладку или на предыдущую при закрытии последней. Когда все вкладки удалены, вызывающий код должен перевести фокус на элемент создания новой вкладки или другое логичное следующее действие. По умолчанию вкладки остаются незакрываемыми.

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

Оберните содержимое в `<ScrollSpyProvider>`, отметьте каждую отслеживаемую область с помощью `<ScrollSpySection id="…">` и считывайте видимую сейчас секцию из хука `useScrollSpy()` (`activeId`) для управления собственной навигацией. Готового универсального навигационного виджета `<ScrollSpy items={…}>` нет:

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

Прокручивает окно обратно вверх при каждом изменении маршрута — передайте текущий `pathname` из роутера:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Этот компонент сбрасывает прокрутку при навигации — это не плавающая кнопка «Наверх». Для неё используйте хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="ru" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кроссбраузерная стилизация нативной прокрутки. На устройствах с точным указателем ползунок прозрачен в состоянии покоя и появляется при наведении курсора на контейнер или при попадании клавиатурного фокуса внутрь. Видимость не изменяет размер области прокрутки. При сенсорном вводе и в режиме принудительных цветов нативные элементы управления остаются видимыми.

По умолчанию `autoHide` равен `true`; установите `autoHide={false}` для постоянного отображения ползунка. `hideScrollbar` по-прежнему явно скрывает полосу прокрутки, сохраняя саму возможность прокрутки. Общая базовая CSS-стилизация обеспечивает такое же поведение для вложенных областей с переполнением.

## Ввод и формы {#input--form}

### `Field` (пространство имён: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="ru" />

`Field` — это **пространство имён** для полей ввода, интегрированных с
react-hook-form: вы используете `<Field.Text>`, `<Field.Select>`,
`<Field.Number>` и т. д., а не единый полиморфный элемент `<Field>`. Каждое
поле считывает состояние из окружающего `FormProvider` библиотеки
react-hook-form по `name`:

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

Каждое текстовое поле расширяет пропсы `TextField` из MUI следующими параметрами:

| Проп | Тип | Примечания |
| ---- | ---- | ----- |
| `name` | `string` | Соответствует полю react-hook-form (обязательный) |
| `rules` | `RegisterOptions` | Правила валидации react-hook-form для конкретного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Наследуются от `TextField` из MUI |

Если обернуть форму в [`<SchemaProvider>`](./forms.md), сообщения из схемы Zod
автоматически передаются в поля (с учётом i18n); `rules` переопределяет правила
для отдельного поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ru" />

Небольшой бейдж статуса или категории (не HTML-тег `<label>` для форм).
Используйте `color` и `variant` для индикаторов статуса; `StatusLabel` и
`BooleanLabel` представляют собой готовые пресеты:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Изолированная точка входа — `@omnitron-dev/prism/components/label`. Доступны
варианты `soft` (по умолчанию), `filled`, `outlined` и `inverted`. Цветные
метки `soft` вычисляют контрастность относительно их полупрозрачной заливки,
наложенной на поверхность `paper` темы, а не только относительно цвета самой
бумаги. Они выбирают тон с контрастностью не ниже 4.5:1 для мелкого текста,
при необходимости используя расширенную тональную шкалу Prism. Это также
учитывает пресеты с инвертированными тональными ролями для тёмной темы.
Инвертированные метки (`inverted`) используют для сравнения свою белую
поверхность.

Цвета остаются привязанными к CSS-переменным темы и пользовательскому префиксу.
Обычные палитры MUI без подходящего тона или фирменные цвета, которые могут быть
вычислены только браузером, откатываются к семантическому цвету текста.
Оформление можно переопределить через `sx`; при изменении цвета фона или
текста проверяйте итоговую контрастность. Дублируйте цветовой статус текстом и
используйте читаемый размер шрифта внутри масштабируемых визуализаций.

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

Когда `debounce > 0`, `onChange` срабатывает через указанное количество
миллисекунд после того, как пользователь перестал печатать (в обработчик
передаётся исходная строка) — это избавляет вас от необходимости подключать
`useDebounce` в каждом месте вызова. Кнопка очистки встроена. `aria-label`
задаёт имя поля независимо от плейсхолдера, а `clearTooltip` — подпись кнопки
очистки.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ru" />

`<DateRangePicker>` — это диалоговое окно, управляемое хуком
`useDateRangePicker`: просто передайте возвращаемый хуком объект через spread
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

Параметр `variant` принимает значение `'input'` (по умолчанию) или
`'calendar'`; передайте `translations` для локализации диалога (включая
`loading`, `loadError` и `retry` для бандла `@mui/x-date-pickers`, который
подгружается по требованию при первом открытии окна: клавиша Escape и кнопка
отмены остаются доступными во время загрузки, кнопка применения ждёт загрузки и
валидации полей, а при ошибке загрузки отображается баннер с `role="alert"` и
кнопкой повтора). Также экспортируется `<DateRangeInput>` — встроенная форма
с двумя полями, которая открывает диалог по нажатию Enter или Space и
синхронизирует внешние обновления `startDate`/`endDate` даже во время загрузки.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ru" />

Компонент для ввода длительности (TTL, таймауты). Значение задаётся
**в секундах** (`null` означает бессрочно / без ограничения):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

В `onChange` передаётся значение типа `number | null` (в секундах). Передайте
`labels` для локализации названий единиц измерения.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ru" />

Выпадающий список стран по стандарту ISO 3166 с флагами и поиском. Компонент
**не содержит встроенных ресурсов** — список `options` (и опционально функцию
`getFlagSrc`) передаёт вызывающая сторона; Prism не включает данные о странах в
бандл:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значение и передаваемый при изменении аргумент представляют собой код страны
ISO 3166-1 alpha-2 в нижнем регистре.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ru" />

Редактор форматированного текста на базе TipTap и рендерер только для чтения.
Проп `toolbar` принимает **пресет** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) или явную конфигурацию
`{ items: [...] }` — но не просто массив:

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

Изменения передаются синхронно при каждой транзакции редактора; ресурсоёмкое
сохранение или предпросмотр следует откладывать (debounce) на стороне хоста, а
не в основном черновике. Отключённые элементы панели инструментов передают
`disabled` напрямую в `ButtonBase`, поэтому недоступные команды пропускаются при
навигации клавишей Tab и не могут быть активированы; `useToolbarState` вычисляет
`canUndo` и `canRedo` независимо, чтобы пустой стек отмены никогда не блокировал
повтор.

Чтобы уменьшить размер бандла на маршрутах, где не требуется подсветка
синтаксиса или редактирование:

- Импортируйте `Editor` из `@omnitron-dev/prism/components/editor/plain` — вы
  получите те же пресеты панели инструментов и обычные редактируемые блоки кода
  (с сохранением атрибута языка блока кода) без включения грамматик lowlight и
  выбора языка в бандл.
- Импортируйте `TipTapRenderer` и `registerTipTapNode` из
  `@omnitron-dev/prism/components/tiptap-renderer` для отображения только для
  чтения без подтягивания зависимостей редактора.

Формат хранения — JSON-документ TipTap: он переносим между режимами
редактирования и просмотра, пригоден для полнотекстового индексирования и
безопаснее сырого HTML. (Обратите внимание на регистр: рендерер экспортируется
под именем `TipTapRenderer` с заглавной `T`.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ru" />

Используйте выделенную точку входа для отображения сохранённых документов TipTap,
Markdown или HTML. Подключите таблицу стилей один раз в точке входа приложения,
если контент содержит код с подсветкой синтаксиса. Рендерер автоматически
выбирает формат на основе полученного контента.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Пропсы: `content`, `compact`, `className`, `sx`,
`markdownComponents` и `routerLinkComponent` (передайте компонент `Link`,
связанный с роутером, чтобы внутренние переходы оставались клиентскими).

Для рендеринга Markdown и очищенного HTML без грамматик подсветки синтаксиса
импортируйте `MarkdownView` (вместе с `MarkdownProps`) из
`@omnitron-dev/prism/components/markdown-view` — он выполняет цепочку
`rehypeRaw` → `rehypeSanitize` → пользовательские `rehypePlugins`, поддерживает
`embeddedMedia="text"` и опциональный проп `math` (с ленивой загрузкой KaTeX и
`@omnitron-dev/prism/components/research/styles.css` для выражений `$...$`,
`$$...$$`, `\(...\)`, `\[...\]` и ограждённых блоков `math`/`latex`/`tex`,
корректно защищая денежные значения вроде `\$5` и копируя чистый TeX в буфер
обмена), исключая `rehype-highlight` (`Markdown` в `content-renderer` оборачивает
`MarkdownView`, добавляя подсветку синтаксиса, и поддерживает тот же проп
`math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ru" />

Палитра команд в стиле `Cmd+K`. Она самостоятельно управляет состоянием
открытия через `triggerKey` (по умолчанию `'k'` + модификатор Meta вашей
платформы) — достаточно передать `actions`:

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
shortcut?, onSelect }`. Поддерживается нечёткий поиск по заголовку и ключевым
словам, навигация стрелками, подтверждение по Enter и закрытие по Esc. Для
управляемого режима передайте `open` и `onOpenChange`.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ru" />

Панель фильтров над административными таблицами с поддержкой типов `search`,
`select`, `multi-select`, `date-range`, `boolean` и `number-range`. Состояние
централизовано: опишите `filters` (массив `FilterConfig[]`), храните единый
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
экспортирует `AdminDataTable`, `StatusChip` и `AmountCell` для
административных таблиц (либо вы можете импортировать отдельно `AdminDataTable`
из `@omnitron-dev/prism/components/admin-filters/admin-data-table` и
`StatusChip` из `@omnitron-dev/prism/components/admin-filters/status-chip`, чтобы
не включать всю панель фильтров и реэкспорт иконок в чанк маршрута). Передайте
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) в
`AdminDataTable` для локализации чекбоксов выбора строк и объявлений о
выбранных элементах. (Экспорта `<AdminFilters>` и встроенной функции сохранения
представления нет.) Элементы управления переносятся в пределах доступной ширины.
Фильтр `search` растягивается, занимая свободное пространство, а списки выбора и
диапазоны сжимаются, чтобы не выходить за границы. Используйте одно поле поиска с
debounce на панель.

Диапазоны дат сохраняют значения в `<key>From` и `<key>To`, а числовые
диапазоны — в `<key>Min` и `<key>Max`. При обновлении диапазона дат обе границы
передаются за один вызов `onChange`, сохраняя остальные значения фильтров.
Передайте `dateRangeTranslations` и `dateRangePickerTranslations` в
`<FilterToolbar>`, чтобы локализовать поля ввода `date-range` и всплывающие
календари; параметр `placeholder` у конкретного фильтра `date-range`
переопределяет общий плейсхолдер диапазона дат. Частично заполненный диапазон,
включая числовой ноль, считается активным и может быть сброшен. Проп `onReset`
позволяет хосту восстановить собственные значения по умолчанию.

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
- `temporary` (по умолчанию) — отображается поверх контента, закрывается по клику на подложку
- `persistent` — сдвигает контент
- `permanent` — отображается постоянно

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ru" />

Обёртка контента с вертикальным стеком (единый отступ `gap` между секциями,
опциональный `fill`). Она **не** отрисовывает шапку с заголовком или хлебными
крошками — добавьте `<Breadcrumbs>` + заголовок над ней или используйте
подходящую компоновку. Для хлебных крошек используйте отдельный компонент
`<Breadcrumbs>` (описан выше):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ru" />

Используйте `DocSidebar` для страниц и `DocSectionNav` для заголовков на текущей
странице. Задайте каждой странице стабильный идентификатор и `href`, чтобы её можно
было открыть в другой вкладке. Передайте идентификатор текущей страницы в `activeId`.
Для раздела, который только группирует темы, передайте `children` и опустите `href`.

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

При статической компоновке Lumen компонент `DocSidebar` регистрирует инициализатор
для текущей страницы автоматически. Пользовательский указатель может использовать
то же поведение. Разместите его корень **внутри** прокручиваемого `nav` или `aside`.
Используйте стабильный заголовок и идентификатор первого элемента на сервере и на клиенте.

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

Lumen собирает один инициализатор на документ. Он учитывает фокус клавиатуры,
фрагментные ссылки внутри боковой панели и ручную прокрутку читателя. Серверный
хук возвращает пустой объект без собирающего рендерера или при отключении.
При отключённых скриптах текущая ссылка остаётся отмеченной и рабочей.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ru" />

`<Accordion>` управляется конфигурацией — передайте массив `items` (дочернего
компонента `<Accordion.Item>` нет). По умолчанию открывается только одна панель;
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

Структура элемента: `{ id, title, subtitle?, content, icon?, disabled? }`.
Также экспортируется удобная обёртка `<SimpleAccordion>`; она назначает
детерминированные `id` и `aria-controls` на базе `useId()` для `AccordionSummary`,
сохраняя любой внешний `id` для глубоких ссылок при SSR и гидратации.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ru" />

Модуль `animate` экспортирует `AnimateBorder` — `Box` с анимированной
градиентной рамкой — и `MotionLazy`, провайдер для ленивой загрузки
возможностей framer-motion (универсальной обёртки появления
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

Встраивает SVG и применяет цвет через CSS-маску (по умолчанию используется
`currentColor` — передайте любой CSS-цвет, например токен темы через `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Позволяет перекрашивать иконки без экспорта отдельных цветных копий.

### Панель настроек — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ru" />

Выдвижная панель настроек приложения (режим темы, компоновка, цветовая схема).
Оберните приложение в `<SettingsProvider>`, смонтируйте `<SettingsDrawer>`
один раз и открывайте её через хук `useSettingsDrawer` — единого компонента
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

Состояние хранится в хранилище настроек Prism (`useSettingsStore`
из `@omnitron-dev/prism/state`) и сохраняется в localStorage. Передайте `labels`
в `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`), чтобы локализовать
заголовок панели (связанный с `aria-labelledby` контейнера paper), элементы управления и названия режимов темы.

### Журнал изменений — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ru" />

Отрисовывает ленту изменений (единого компонента `<Changelog>` нет —
соберите `<ChangelogTimeline>` из дочерних `<ChangelogEntry>`):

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

Каждый интерактивный компонент:

- **Управление фокусом** — `useFocusTrap` в модальных окнах и выдвижных панелях,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) при закрытии.
- **Навигация с клавиатуры** — полноценная поддержка для меню, вкладок,
  пошаговых индикаторов, палитры команд и лайтбокса.
- **ARIA-роли** — корректные атрибуты `role` / `aria-*`.
- **Текст для скринридеров** — стилевой хелпер `srOnly`, `SkipLink` и
  `announceToScreenReader` (`@omnitron-dev/prism/core`) для кнопок только с иконкой
  и индикаторов состояния.
- **Снижение движения** — анимации учитывают `prefers-reduced-motion`.

Кнопки, поля ввода и выпадающие списки наследуют базу доступности MUI v9,
которая соответствует стандарту WCAG 2.1 AA из коробки.

## Рефы (React 19) {#refs-react-19}

Каждый компонент Prism предоставляет доступ к базовому DOM-элементу через
стандартный пропс `ref`. React 19 передаёт `ref` напрямую через пропсы —
здесь **нет промежуточной обёртки `forwardRef`**, и вызывающей стороне
тоже не нужно использовать `React.forwardRef`.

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

Компоненты, предоставляющие императивный дескриптор, указывают его
тип через поле `ref?: Ref<HandleType>` в интерфейсе своих пропсов —
та же эргономика вызова без лишнего шаблонного кода с `useImperativeHandle`
на стороне потребителя.

## Пропсы слотов MUI v9 {#mui-v9-slot-props}

Для компонентов со слотами (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) Prism повторно экспортирует API `slotProps` из MUI v9.
Устаревшие формы `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
по-прежнему работают для обратной совместимости, но выводят предупреждение
об устаревании в режиме разработки MUI v9 — переходите на `slotProps={{ input: { … } }}`
и аналоги по мере обновления мест использования.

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

Такая же миграция относится к Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`) и Autocomplete
(`componentsProps` → `slotProps`).

## Импорты компонентов {#per-component-subpaths}

Используйте реэкспорт компонентов (barrel) для перечисленных ниже элементов управления. В [индексе пакетов](../../reference/api-index.mdx) приведены выделенные точки входа для более крупных возможностей, таких как карта и исследовательский редактор.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Также экспортируется {#also-exported}

Эти компоненты экспортируются из `@omnitron-dev/prism/components`, но не имели отдельного
описания выше. Они перечислены с реальными сигнатурами вместо выдуманных примеров —
достаточно знать об их наличии.

### Списки и компоновка {#lists-and-layout}

| Компонент | Сигнатура | Описание |
| --------- | --------- | -------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Оконный список поверх `@tanstack/react-virtual`. Измеряет строки по мере монтирования, поэтому **поддерживается переменная высота**, а строка может раскрываться без поломки прокрутки. Сохраняйте `getKey` стабильным и передавайте новый массив `items` при изменении порядка, чтобы кэшированные измерения строк сохранялись при прокрутке и посторонних рендерах родителя. Задавайте `maxHeight`, если высота родителя не ограничена, например внутри Dialog (применяет `contain: 'content'` вместо `'strict'`, чтобы области просмотра с автовысотой оставались видимыми). `onEndReached` измеряет реальную дистанцию прокрутки относительно `loadMoreThreshold` и срабатывает один раз при достижении порога (и повторно, если добавленный хвост остаётся в пределах диапазона) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Оборачивает каждого прямого потомка в ячейку сетки |
| `ContentRoot` | стилизованный `div` | Типографический контейнер, в который рендерер контента выводит содержимое |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навигация по документации](#doclayout) с опциональной компактной панелью |

### Контент {#content}

| Компонент | Сигнатура | Описание |
| --------- | --------- | -------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (в `content-renderer`) добавляет подсветку синтаксиса; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) отрисовывает очищенный Markdown + HTML без грамматик подсветки; оба принимают `math` для ленивой загрузки KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Один эмодзи из набора без загрузки датасета пикера (отдельный подпуть `@omnitron-dev/prism/components/emoji`; состояние ошибки загрузки Twemoji SVG изолировано для каждого глифа `native`) |
| `FlagIcon` | `{ code, … }` | Флаг страны, используемый в `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, который отображает запасную иконку при ошибке загрузки источника |

### Обратная связь и оверлеи {#feedback-and-overlays}

| Компонент | Сигнатура | Описание |
| --------- | --------- | -------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Уведомление внутри потока контента, а не у края страницы. Правила отображения ошибок форм см. в [Формы](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для областей, над которыми нет `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Всплывающее окно, для которого предназначен хук `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Перекрывающиеся аватары со счётчиком переполнения |

### Графики {#charts}

| Компонент | Сигнатура | Описание |
| --------- | --------- | -------- |
| `ChartLegends` | `{ … }` | Строки легенды, которые можно использовать отдельно от графика |
| `ChartLoading` | `{ sx, className, type }` | Скелетон в форме графика |

### Внутренние элементы навигации {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` и `NavSectionMini`
образуют API навигации и описаны выше. Части, из которых они собраны — `Nav`,
`NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`,
`NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — экспортируются, чтобы проект
мог построить структуру навигации, не охваченную четырьмя пресетами. Используйте
их только в таких случаях; готовые пресеты уже включают корректное поведение
доступности.

### В других разделах {#elsewhere}

Для `Map`, `MapMarker`, `MapPointPicker` и `MapCoverageLayer` выделена отдельная
страница: [Карты](./maps.md). Поля ввода `Field.*` описаны в разделе [Формы](./forms.md).

## Исследовательские документы {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ru" />

`@omnitron-dev/prism/components/research` добавляет цепочку преобразования Markdown → типизированный документ → React с сохранением исходного текста (а также экспортирует автономный компонент `ResearchDiagram` с поддержкой `embeddedMedia?: 'inline' | 'text'`, который допускает строгие чисто текстовые блок-схемы до загрузки Mermaid, сохраняя движки, отличные от Mermaid, в виде исходных блоков). Импортируйте `@omnitron-dev/prism/components/research/styles.css` один раз. Поддерживаются GFM, стабильные Unicode-якоря заголовков, выноски, вкладки, KaTeX и строгие диаграммы Mermaid. Функция `parseResearchMarkdown(source, documentId)` возвращает дерево документа, структуру заголовков и диагностику; атрибуты узлов сохраняют позиции в исходном тексте.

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

Используйте `$...$` / `$$...$$` для математических формул, блок кода `mermaid` для диаграмм и блок `prism` с содержимым `{"type":"quantity","version":1,"props":{"value":3}}` для зарегистрированного виджета. `:::note`, `:::warning` и `:::tabs` с вложенными `:::tab{label="..."}` используют синтаксис директив. Пользовательские виджеты — это обычные React-компоненты, принадлежащие хосту, с явной версионированной валидацией пропсов. Исходный текст не может импортировать JavaScript, регистрировать компоненты или предоставлять доступ. Реестры принадлежат каждому документу, а не состоянию уровня всего процесса. `TipTapRenderer` также предоставляет `nodeRenderers` и `inheritRegisteredNodes`; существующие глобальные регистрации по-прежнему поддерживаются по умолчанию, тогда как `ResearchDocument` отключает наследование.

Сырой HTML и неподдерживаемые конструкции остаются инертными с диагностикой исходного текста. Неподдерживаемые движки диаграмм сохраняют свой исходный код; Pintora не интерпретируется как Mermaid. TeX выполняется с отключённым режимом доверия и ограничениями на раскрытие макросов и размер. Исходный код Mermaid не может изменять конфигурацию рендерера; отрендеренный SVG очищается (санитизируется) и отображается как изолированное SVG-изображение, сохраняя стили вёрстки без вставки управляемого документом CSS на страницу. Активные элементы и ссылки удаляются; граница браузерного изображения отключает скрипты и внешние ресурсы. Изменения темы выполняются последовательно. Диаграммы центрируются до своей естественной ширины и на узких экранах сжимаются до 75%, прежде чем появится горизонтальная прокрутка; пользовательские рендереры могут переиспользовать `diagramMediaStyle(viewBox, fit)` и `useDiagramFontRevision(fontFamily)` из `@omnitron-dev/prism/components/doc-layout`. Передайте `sourceProfile="docusaurus"` при рендеринге содержимого, в котором используются явные якоря заголовков `{#id}`, фрагментные ссылки с пространствами имён и выноски в стиле Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вложенные выноски с дополнительными двоеточиями, буквальные непарные открывающие маркеры, нетронутые блоки ограждения внутри кода/формул/сырого HTML, а также выноски сразу после завершённого HTML-комментария или простого парного `<div>`). Для рендеринга недоверенных или приватных сообщений компоненты `Markdown` из `@omnitron-dev/prism/components/content-renderer` и `MarkdownView` из `@omnitron-dev/prism/components/markdown-view` поддерживают `embeddedMedia="text"`, позволяя отображать описания изображений и при этом сохранять обычные ссылки кликабельными. Ограничения на исходный текст, AST, блоки и рёбра ограничивают принимаемые входные данные, **а не время выполнения**: Mermaid работает в основном потоке браузера. Виджеты, принадлежащие хосту, должны самостоятельно соблюдать политики доступности, ресурсов, сети и разрешений хоста. Этот рендерер обеспечивает отображение, а не проверку доказательств или предметно-ориентированную семантику доказательств. Хост владеет неизменяемым идентификатором ревизии, проверкой дайджеста, авторизацией и публикацией. Неизвестные или сбойные блоки сохраняют исходный текст вместо того, чтобы маскироваться под успешную проверку.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ru" />

Блочно-ориентированный научный редактор на базе Tiptap/ProseMirror, использующий тот же контракт Markdown, математических формул, диаграмм и виджетов, что и `ResearchDocument`.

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

`initialSource` намеренно является только начальным значением, а не управляемой строкой при каждом нажатии клавиши. Заменяйте React-атрибут `key` при загрузке другой редакции или явном разрешении конфликта. `onChange` получает синхронный неизменяемый объект `ResearchSnapshot` (`format`, `blocks`, `getSource()`); операция сохранения не ждёт отложенного (debounced) обновления. Сохраняйте возвращаемый Markdown, а не внутренний JSON ProseMirror. Хост отвечает за ревизии, авторизацию, запросы на сохранение, конфликты и совместную работу.

| Проп | Назначение |
| ---- | ---------- |
| `initialSource` | Начальный Markdown. Исходный текст сохраняется для неизменённых блоков. |
| `onChange` | Снимок транзакции; храните последний снимок в ref, чтобы избежать повторного рендеринга всего приложения. |
| `ref` | `getSnapshot()` и `focus()`. |
| `readOnly` | Блокирует как элементы управления, так и редактируемую область. |
| `maxSourceLength` | Ограничение длины исходного текста в кодовых единицах UTF-16, ограниченное глобальным лимитом парсера research. |
| `labels`, `previewLabels` | Элементы управления редактора и общие подписи научного предпросмотра. |
| `widgets` | Явный реестр `ResearchWidgets` с областью видимости. |
| `insertions` | Дополнительные рецепты блоков `{ id, label, source, keywords? }`, передаваемые хостом. |
| `blockControls` | Показывать одну контекстную панель управления блоками (по умолчанию `true`). Клавиатурные команды остаются доступными, даже когда она скрыта. |
| `className`, `sx` | Настройка оформления, совместимая с темой. |

Введите `/` в пустом абзаце, чтобы открыть палитру вставки. Заголовки, списки, списки задач, код, строчные формулы и обычные таблицы GFM имеют редактируемую структуру. Блочные формулы, диаграммы, зарегистрированные виджеты и неподдерживаемый синтаксис сохраняют исходный текст как атомарные блоки с научным предпросмотром и диалогом редактирования исходного текста. Контекстное поле слева предлагает вставку и меню блока у блока под курсором или у выделенного блока. Перетащите маркер захвата, чтобы изменить порядок; на сенсорных устройствах используйте меню. Комбинация Ctrl/Command + Alt + Up/Down перемещает текущий блок без указателя. Все три способа используют транзакции ProseMirror на основе идентификаторов, отклоняют устаревшие идентификаторы и сохраняют курсор внутри перемещённого абзаца. Каждая дискретная операция с блоком является независимым шагом отмены, отделённым от соседнего набора текста. Подписи `blockMenu` и `dragBlock` локализуемы. Для документа монтируется только одно поле управления; научное содержимое не копируется во второе редактируемое дерево DOM. Редактирование всего документа и исходного текста блока — это явные операции. Переключение в режим `readOnly` закрывает открытые диалоги редактирования и блокирует команды транзакций. Неподдерживаемые объединения ячеек таблиц и операции, превышающие лимит, отклоняются, а не сглаживаются и не обрезаются молча; если фильтр ProseMirror отклоняет транзакцию редактирования документа, исходного текста блока или ссылки, редактор генерирует `source_rejected` и оставляет диалог открытым с сохранённым вводом пользователя.

Незатронутые блоки сохраняют исходные окончания строк и синтаксис. Отредактированные поддерживаемые блоки сериализуются с экранированием Markdown. Это **не** означает гарантию точного побайтового сохранения после каждой правки: перенос через буфер обмена в формате HTML может канонизировать обычный Markdown. Атомы формул, непрозрачный научный исходный текст и поддерживаемое форматирование сохраняются. Ссылочные ссылки (reference-style links), выровненные таблицы и неизвестные конструкции остаются исходными блоками, а не подвергаются деструктивной аппроксимации. Идентификаторы блоков сессии не являются стабильными идентификаторами публикаций или цитирований; храните неизменяемый идентификатор редакции и локаторы исходного текста в модели приложения.

Научный предпросмотр активируется по мере приближения к области просмотра. React не выполняет повторный рендеринг родительского документа при каждой транзакции; сериализация неизменённых блоков кэшируется по неизменяемому узлу ProseMirror. Затраты на сериализацию и структурную валидацию по-прежнему пропорциональны размеру документа, а представления узлов React (node views) также имеют свою стоимость. Измеряйте задержку ввода в браузере отдельно от парсинга или сериализации; гарантии постоянного времени редактирования или поддержки произвольного размера документа не даётся.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ru" />

Настраиваемая поверхность React Flow для типизированных связей знаний. Модель данных не зависит от координат узлов React Flow. Связь является узлом первого класса с упорядоченными именованными входными и выходными вхождениями; она не сводится к несвязанным попарным рёбрам.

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

Компонент не сертифицирует связь. Хост определяет, представляет ли она цитирование, гипотезу, вывод или иную связь. Повторяющиеся участники в разных ролях сохраняются, и циклы допускаются. Валидация входных данных отклоняет дублирующиеся идентификаторы и висячие ссылки. Идентификаторы сущностей и связей имеют независимые пространства имён.

| Проп | Назначение |
| ---- | ---------- |
| `data` | `KnowledgeGraphData` с сущностями и связями. |
| `visibleBudget` | Максимальное число видимых узлов сущностей и связей; по умолчанию 300. |
| `labels` | Локализованные элементы управления, инструкции и диагностика. |
| `onSelect` | Выбор сущности или связи, включая снятие выделения. |
| `layout` | Передаваемые хостом координаты для `KnowledgeProjection`. |
| `onLayoutChange` | Визуальные координаты после перетаскивания; не является семантической мутацией графа. |
| `renderDetails` | Инспектор хоста для выбранного объекта. |
| `height` | Высота карты, по умолчанию 560px. |
| `edgeLabelGap` | Минимальный зазор в пространстве холста между измеренными подписями ролей и узлами; по умолчанию 8. |
| `edgeLabelMaxWidth` | Максимальная ширина подписи до переноса в единицах холста; по умолчанию 240. |
| `className`, `sx` | Стилизация и интеграция с темой. |

Индекс с поддержкой поиска и карта используют общее выделение. Элемент управления разворачиванием открывает доступное полноэкранное рабочее пространство, диалог которого берёт своё доступное имя из видимого заголовка графа (`aria-labelledby`), сохраняя выделение и компоновку; клавиша Escape или кнопка сворачивания закрывают диалог и возвращают фокус клавиатуры на кнопку разворачивания (`labels.title`, `labels.expand` и `labels.collapse` локализуют эти элементы управления). Доступные с клавиатуры элементы управления индексом и представление в виде списка служат альтернативой пространственной навигации. Ограниченная окрестность допускает связь только вместе со всеми её конечными узлами. Пользовательский интерфейс явно сообщает о пропущенных связях. Большой граф начинается с индекса, из которого пользователь выбирает окрестность; отсутствие ребра на этом представлении не означает отсутствия связи. Передавайте только авторизованные данные: этот бюджет отображения не является контролем доступа, ограничением хранилища или заменой серверной пагинации. Сетка по умолчанию представляет собой детерминированную начальную раскладку, а не причинно-следственный порядок. Используйте `entityNodeId` и `relationNodeId` при передаче координат.

Подписи ролей используют общий измеренный слой размещения. Каждое упорядоченное вхождение сохраняет свой полный текст и идентификатор, включая повторяющихся участников. Prism измеряет отрендеренный прямоугольник подписи, переносит длинные названия ролей и размещает прямоугольники вдали от других подписей и узлов. Смещённые подписи соединяются пунктирной выносной линией со средней точкой своего пути. Размещение детерминировано для измеренной геометрии; оно не претендует на глобально минимальную раскладку и не кодирует семантический приоритет через положение.

Компонент пересчитывает размещение при изменении путей, текста, шрифтов или размеров узлов. Панорамирование и масштабирование трансформируют ту же геометрию мира. Элемент управления подгонкой по размеру учитывает подписи за пределами границ узлов; последующие правки сохраняют область просмотра пользователя. Все допущенные рёбра остаются смонтированными, чтобы отсечение по области просмотра (viewport culling) не могло незаметно отбросить роли или изменить их размещение. `visibleBudget` по-прежнему ограничивает допущенную проекцию инцидентности. Выберите линию, чтобы просмотреть её связь и полный упорядоченный список портов; индекс с поиском остаётся клавиатурной альтернативой. Используйте `useKnowledgeNavigation` из `@omnitron-dev/prism/components/knowledge-graph` для управления вложенной навигацией по окрестностям (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) с сохранением фокуса.

### Выбор движка и область применения {#engine-choices-and-scope}

Научный редактор расширяет существующий стек Tiptap/ProseMirror, позволяя избежать появления второй несовместимой модели документа. BlockNote предоставляет готовый блочный интерфейс поверх ProseMirror; Lexical предлагает другую систему состояния редактора и плагинов; Slate/Plate, Milkdown, Editor.js и Quill имеют иные контракты интеграции. Ни один из них не является автоматически более быстрым для такой нагрузки. Выбранный путь сохраняет принадлежащий хост-приложению дизайн MUI из Prism, сохранение Markdown и научный рендеринг в рамках единого контракта. [Руководство по производительности](https://tiptap.dev/docs/guides/performance) Tiptap легло в основу подписок на транзакции и изолированного рендеринга React.

Для инспектируемых интерактивных диаграмм связей используется React Flow. Его [руководство по производительности](https://reactflow.dev/learn/advanced-use/performance) определяет использование стабильных компонентов узлов, мемоизированных проекций и ограниченных представлений. Рендереры на базе Canvas или WebGL, такие как Cytoscape или Sigma, остаются возможными вариантами на уровне хост-приложения для агрегированных обзоров после измерения реального масштаба. Текущий компонент не является безграничным холстом на миллион узлов или движком семантического логического вывода. Оба компонента поддерживают метки, данные, политики и реестры расширений, управляемые приложением; ни один из них не требует конкретного предметного бэкенда.

Исследовательский редактор Prism представляет собой независимо реализованный интерфейс поверх открытого ядра Tiptap/ProseMirror. Он не включает платный шаблон Tiptap Notion. Блочный стиль взаимодействия не является форматом хранения или моделью доказательства. Совместная работа в реальном времени, долговечные идентификаторы блоков, офлайн-черновики, предметно-ориентированные семантические команды и проверка доказательств требуют явных протоколов со стороны хост-приложения и не подразумеваются самими элементами управления блоками. Браузерный приёмочный набор тестов охватывает реальное перетаскивание, перемещение с клавиатуры, узкие тёмные макеты, доступность и точные сериализованные снимки исходного текста. Отдельный тестовый сценарий ввода на 2000 блоков фиксирует время от beforeinput до кадра анимации; это локальные диагностические измерения, а не полевой показатель INP и не заявление о самом быстром редакторе.

### Дополнительные экспортируемые компоненты {#additional-exported-components}

| Компонент / вспомогательная функция | Точка входа | Назначение |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Выбор эмодзи с поиском (набор данных ~80 кБ в gz; импортируйте через этот подпуть, чтобы ограничить его областью маршрута) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Отрисовщик одного глифа эмодзи без каталога поиска средства выбора |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Очищенный рендерер Markdown + HTML без грамматик подсветки синтаксиса (поддерживает `math` для ленивой загрузки KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Изображения с сохранением соотношения сторон и доступные кнопки действий для аватаров/баннеров (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Изолированные поля формы для загрузки файлов без средств выбора даты/времени и бандлов редактора |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Переиспользуемые стили мобильной нижней панели ниже `sm` для `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Опциональный вспомогательный стиль для chip, позволяющий переносить длинные метки без пробелов, сохраняя размер иконок и кнопок удаления |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Автономный блок диаграммы Mermaid с белым списком текстовых блок-схем `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Неперекрывающееся размещение меток карты в порядке приоритета вокруг элементов управления MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Структурированное отображение TipTap только для чтения без зависимостей редактора |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Доступная таблица числового сравнения в общем диапазоне с различными SVG-фигурами |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Доступная панель пагинации с непрозрачным курсором (`first`, `previous`, `next`, `pending`, `labels`, `status`) и сохранением фокуса |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Серверно-нейтральные вспомогательные функции для точного форматирования десятичных чисел и сумм в монетах (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Серверно-нейтральная фабрика монитора обновлений без React и MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Горизонтальная лента элементов с CSS-привязкой прокрутки, адаптивным `itemWidth` и стрелками прокрутки, реагирующими на наведение |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Локализованный chip статуса обратного отсчёта, переходящий по состояниям `later` → `soon` → `urgent` → `overdue` со всплывающей подсказкой `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Сворачиваемый слот размещения `tile`/`banner`/`compact` с состоянием загрузки, сохраняющим макет |
| `useAccordion` | `@omnitron-dev/prism/components` | Вспомогательный хук для управляемого/неуправляемого состояния аккордеона |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Императивный триггер предохранителя ошибок и вспомогательные функции разбора фреймов стека |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Плагин спойлеров для Markdown и вспомогательные функции преобразования HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Настраиваемые примитивы и расширения панели инструментов TipTap |

## Выборочный импорт компонентов {#opt-in-component-imports}

Console импортирует свои компоненты через выделенные точки входа пакета. Каждая точка входа содержит как JavaScript, так и объявления типов в опубликованной сборке, поэтому приложения могут использовать навигацию, обратную связь и таблицы данных без загрузки карт или полнофункциональных текстовых редакторов.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Независимо можно импортировать следующие группы компонентов:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (а также выделенные подпути таблиц стилей `*/styles.css` для `content-renderer`, `knowledge-graph`, `map`, `research` и `research-editor`).

Используйте `@omnitron-dev/prism/core` (или `@omnitron-dev/prism/core/ltr` для приложений с фиксированным направлением LTR без `stylis-plugin-rtl`) для `PrismProvider` и его основных хуков, `@omnitron-dev/prism/ui` для легковесных примитивов MUI v9 и `PrismDatePicker`, `@omnitron-dev/prism/layouts` для композиции макетов, `@omnitron-dev/prism/state` для хранилищ состояния, `@omnitron-dev/prism/netron` для RPC и защитников авторизации, а также серверно-нейтральные `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, если нужно избежать зависимостей клиентского UI. Корневой реэкспорт остаётся совместимым, но выборочный импорт даёт потребителю более точный контроль над графом зависимостей.

## Смотрите также {#see-also}

- [Блоки](./blocks.md) — полностраничные композиции, собранные из компонентов
- [Макеты](./layouts.md) — компоненты оболочки
- [Формы](./forms.md) — `<Field>` и формы на основе схем
- [Каталог хуков](./hooks-catalog.md) — все 55 хуков React
- [Тема](./theme.md) — цвета, типографика, тёмный режим
