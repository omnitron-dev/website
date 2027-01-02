---
sidebar_position: 2
id: "ru/frontend/prism/components"
slug: "/ru/docs/frontend/prism/components"
title: "Каталог компонентов"
description: "Справочник по каждому компоненту и виджету в Prism."
locale: "ru"
canonicalId: "frontend/prism/components"
canonicalSha256: "cb4d08c7a2b727eb"
---

# Каталог компонентов {#components-catalog}

Выберите задачу, попробуйте пример и откройте **Source code**, чтобы изучить TypeScript.
Справочник остаётся доступным и при отключённом JavaScript.

| Задача | Перейти к |
| --- | --- |
| Объяснить ошибку или показать прогресс | [Состояние и обратная связь](#status--feedback) |
| Предложить перезагрузку без потери черновика | [Уведомления об обновлении](#update-notices) |
| Отобразить записи | [Отображение данных](#data-display) |
| Переходить между экранами | [Навигация](#navigation) |
| Собрать ввод пользователя | [Формы](#input--form) |
| Выстроить макет страницы | [Утилиты компоновки](#layout--utility) или [макеты страниц](./layouts.md) |
| Собрать рабочую область документов | [Макет документа](#doclayout) или [рабочие области исследований](./research.md) |

Используйте [блоки](./blocks.md) для готовых разделов экрана.
Перед интеграцией компонента проверьте [импорты](#per-component-subpaths) и [поведение клавиатуры](#accessibility--across-the-catalog).

## Состояние и обратная связь {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Этот пример начинается в валидном состоянии. Нажмите **Show validation error**, чтобы изучить `FormAlert`; текст сообщения относится к этому примеру.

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
| `title` | `ReactNode` | — | Жирная заголовочная строка |
| `onClose` | `() => void` | — | Колбэк закрытия (кнопка закрытия отображается только при `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Визуальная выразительность |
| `icon` | `ReactNode \| false` | (вычисляется) | Переопределение (или `false`, чтобы скрыть) |
| `closable` | `boolean` | `false` | Показывать кнопку закрытия (необходимо, чтобы `onClose` отображал кнопку) |

**`<FormAlert>`** — это канонический элемент для **встроенных** ошибок
формы, тогда как toast/snackbar предназначены для кратковременных фоновых
событий. По умолчанию используется `severity="error"`; передавайте сообщение как
**children** (свойства `error` нет). Использование в паре с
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

### Уведомления об обновлении {#update-notices}

Не размонтируйте редактор при появлении новой сборки. Создайте по одному
монитору на приложение и отображайте его уведомление над маршрутизатором.
Функция чтения принадлежит вашему приложению. В этом примере сервер публикует
`{ "version": "…" }` по адресу `/build.json`, а HTML содержит соответствующий тег `<meta name="build">`.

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

Приведённая выше функция чтения только сравнивает идентификаторы сборок. Для
обслуживания используйте доверенную конечную точку состояния, которая явно
разрешает или завершает блокировку. Решите, как отображать каждое состояние,
прежде чем включать блокирующий ответ.

| Снимок состояния | Что видит пользователь | Когда изменяется |
| --- | --- | --- |
| `current` | Уведомления нет | Также является начальным серверным снимком до первого чтения. |
| `scheduled` | Неблокирующее объявление | Необязательное поле `checkAt` в миллисекундах эпохи Unix запрашивает повторное чтение. Достижение этого времени само по себе не может запустить блокировку. |
| `holding` | Модальное окно с обязательным `title` | Подтверждённый статус или вызов `updates.hold(data)` после аутентифицированного отказа из-за обслуживания. |
| `unconfirmed` | Блокирующее уведомление остаётся открытым | Сбой чтения или потеря соединения во время блокировки. Предложите `updates.refresh()`. |
| `available` / `load-error` | Неблокирующее уведомление с заданным вами действием | Другая сборка или ошибка предзагрузки Vite. Ошибка ресурса сама по себе не доказывает наличие обновления. |

`useUpdateMonitor` запускает и освобождает наблюдатель вместе со своим
компонентом. Интервалы по умолчанию составляют 60 секунд в обычном режиме и
5 секунд во время блокировки. Тайм-аут чтения — 5 секунд. Скрытые или
находящиеся в офлайне вкладки прекращают опрос и выполняют повторную проверку
при возврате. Один лишь сбой чтения не может снять блокировку. Оставляйте
форму смонтированной под модальным окном. Нажатие Escape и клики по фону не
закрывают его. Монитор никогда не перезагружает вкладку и не повторяет
операцию пользователя.
Чтобы инициализировать монитор в модуле ранней загрузки или в серверно-нейтральном
коде без подключения React или MUI, импортируйте `createUpdateMonitor` (и его типы
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
из `@omnitron-dev/prism/update-monitor` — он экспортирует точно такую же фабрику,
что и `@omnitron-dev/prism/components/alert`, оставляя `useUpdateMonitor` и
`UpdateNotice` внутри UI-точки входа.
Посмотрите, как [Console обрабатывает сбой маршрута](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` также экспортирует `<NotificationCenter>` —
доступное с клавиатуры диалоговое окно уведомлений, используемое в Console и
совместных исследовательских рабочих областях. Открытие диалога никогда не
отмечает элементы прочитанными автоматически; хост передаёт авторизованные
постраничные данные `items: NotificationCenterItem[]`, `unreadCount`, состояние
фильтра `unreadOnly`, колбэки `onOpenItem`, `onMarkRead` и необязательный `onMarkAllRead`.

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
    <SnackbarProvider defaultDuration={4_000}>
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

`useSnackbar()` также предоставляет сокращённые методы `success` / `error` /
`warning` / `info` / `close`. Настройте `defaultDuration`, `defaultPosition` и
`sx` на `<SnackbarProvider>` (свойство `maxSnackbars` объявлено в типе пропсов
для совместимости, но игнорируется во время выполнения: одновременно отображается
не более одного snackbar, и каждый вызов `show()` заменяет текущий).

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
индикатор загрузки во время выполнения. Внутри `<ConfirmDialog>` защищает и
`onConfirm`, и `onClose` синхронным ref-флагом `acting`, поэтому быстрые
двойные клики или повторно входящие колбэки игнорируются ещё до того, как
React применит отключённое состояние; подавляет удержание клавиши `Enter`
(`event.repeat`) на `DialogActions` и переносит фокус на `[role="dialog"]` в
`useLayoutEffect` всякий раз, когда `open && loading` отключает сфокусированную
кнопку действия, чтобы фокус не сбрасывался на `document.body` (удерживая
`Escape` внутри диалога даже при мгновенном отклонении). Также экспортируется
пресет `<DeleteDialog>`. Передайте `mobileSheet` (по умолчанию `false`) в
`<ConfirmDialog>` или `<DeleteDialog>` — либо примените экспортируемый
хелпер `mobileDialogSheetSx` из `@omnitron-dev/prism/components/confirm-dialog`
к пользовательскому MUI `<Dialog scroll="paper" sx={mobileDialogSheetSx}>` —
чтобы отображать нижнюю панель (bottom sheet) на экранах меньше `sm` (высотой
до `90dvh`, с учётом safe-area и `env(keyboard-inset-height)`, прокручиваемым
содержимым и переносом кнопок действий), оставляя десктоп, `fullScreen` и
`scroll="body"` без изменений.

Для длительных операционных проверок, где заголовок и кнопки принятия решения
должны оставаться видимыми при прокрутке материалов,
`@omnitron-dev/prism/components/confirm-dialog` также экспортирует `<ReviewDialog>`:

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

Не передавайте `onClose`, пока проверку нельзя безопасно закрыть; после
выхода фокус возвращается к элементу-триггеру через `useOverlayFocusReturn`.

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

Индикатор загрузки на весь экран — типичное применение в качестве fallback для Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Передайте `portal` для рендеринга через портал или переопределите индикатор
прогресса через `slots.progress` / `slotProps.progress`. Также экспортируются
`SplashScreen` (брендированный полноэкранный экран загрузки) и `Spinner` (встроенный).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="ru" />

Анимированный заполнитель на время загрузки данных.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` оборачивает MUI Skeleton (`variant`: `text` / `circular` /
`rectangular`). Для составных заполнителей используйте отдельные экспорты
`<CardSkeleton>` и `<TableSkeleton>`.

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

И `illustration`, и `icon` принимают `ReactNode` (встроенных именованных
иллюстраций нет). `icon` отображается внутри круглой цветной обёртки, а
`illustration` выводится как есть. `SearchEmptyContent` и
`LoadingEmptyContent` — готовые пресеты.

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

Перехватывает синхронные ошибки рендеринга. Не перехватывает асинхронные
ошибки и ошибки обработчиков событий — они проходят через глобальные
обработчики ошибок `window`. Не передавайте `fallback`, чтобы использовать
встроенный экран ошибки (с подробностями стека в режиме разработки).

Размещайте границу маршрута вокруг `outlet`, а постоянные редакторы оставляйте
снаружи неё. Если сбой вызван новым значением `resetKeys`, граница покажет
fallback один раз. Последующее изменение ключей сбрасывает уже отображённый
fallback. Это предотвращает повторную попытку загрузки упавшего маршрута в
ходе того же обновления.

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
режимы. (Единого экспорта `<Progress>` нет — выбирайте конкретный компонент.)

`CountdownRing` ведёт обратный отсчёт до **крайнего срока** (`Date` или
ISO-строка), а не в течение заданной длительности: он переживает повторное
монтирование и переход вкладки в фоновый режим, с чем таймер длительности
справляется неверно. `totalMs` служит лишь знаменателем для заполненной доли —
если его не указывать, кольцо начинается полностью заполненным. Оно
переключается на `warningColor` при значении ниже `warningThresholdMs` и на
`expiredColor` после истечения крайнего срока.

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

`StatCard` принимает `label` и `value` (оба обязательны), а также `change` (процентное значение, отображаемое с указанием направления), `icon`, `color`, `subtitle` и `loading`. Компонент расширяет `Omit<CardProps, 'children'>`, поэтому `title` является допустимым пропсом — унаследованным от `Card`, — но задаёт *заголовок карточки*, а не показатель. Плитка с `title` и `total` отобразит заголовок с пустым показателем под ним, из-за чего ошибочная пара на первый взгляд не выглядит сломанной. В узких контейнерах `StatCard` использует встроенный container query (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`, если передана `icon`): текстовая колонка корректно переносится (`minWidth: 0`, `overflowWrap: 'anywhere'`), скелетоны загрузки ограничиваются `maxWidth: '100%'`, а декоративная обёртка `icon` (`aria-hidden="true"`) автоматически скрывается при ширине менее `10rem`.

| Проп | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Визуальный вес |
| `title` | `ReactNode` | — | Заголовок в шапке карточки |
| `subheader` | `ReactNode` | — | Подзаголовок в шапке карточки |
| `headerAction` | `ReactNode` | — | Слот в правом верхнем углу шапки |
| `actions` | `ReactNode` | — | Строка действий в нижней части |
| `disablePadding` | `boolean` | `false` | Убрать внутренние отступы содержимого |

`Card` расширяет компонент `Card` из MUI, поэтому пропсы MUI (`onClick`, `elevation`, `sx`, …) передаются напрямую. Также экспортируются `CardSection` и `StatCard`. Карточки обычно размещают внутри `<Grid>` — сам компонент `<Card>` не отвечает за раскладку.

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
| `badge` | `ReactNode` | — | Угловой бейдж (например, счётчик) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Резервное отображение **детерминировано** — одно и то же имя всегда даёт одинаковый цвет и инициалы, поэтому пользователей можно визуально различать даже без фотографий.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ru" />

`<Badge>` оборачивает компонент Badge из MUI (используйте `badgeContent` / `variant="dot"`). Для наложения счётчика удобнее вспомогательный компонент `<CountBadge>` (с `count` / `max`); `<StatusDot>` отображает отдельную точку статуса:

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

`max` ограничивает отображаемое значение, добавляя суффикс `+` (`99+`); `variant="dot"` показывает цветную точку без числа.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ru" />

Низкоуровневая таблица. Для большинства таблиц в приложении лучше использовать [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) или `<AdminDataTable>` (реэкспортируется из `components/admin-filters`), которые добавляют фильтрацию, сортировку, пагинацию и действия со строками.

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

Начиная с Prism 0.4.13, указывайте `rowHeader: true` для столбца, который идентифицирует каждую запись. Его ячейки становятся нативными заголовками строк, благодаря чему программа чтения с экрана может определить запись при чтении значения в другом столбце. Компонент также поддерживает пропсы `selectable`, `sortable`, `paginated`, `rowGroup` (`{ key, label, header, collapsed? }` — отрисовывает по одному подписанному `<tbody>` на группу на текущей странице с невыбираемыми строками `data-group-header`, которые пропускаются при навигации стрелками в `TableViewport` и исключаются из подсчёта пагинации, сохраняя при этом исходные индексы страницы в колбэках строк) и `loading` (см. `TableProps`). И `Table`, и `AdminDataTable` используют ограниченную область `TableViewport`, способную получать фокус с клавиатуры, с локализуемым `scrollLabel`. Пагинация остаётся за пределами области прокрутки и адаптируется к ширине контейнера (скрывая переключатель числа строк на странице, если `onRowsPerPageChange` не передан, исключая дублирование активного размера страницы и сбрасывая roving focus меню пагинации при повторном открытии); `maxHeight` ограничивает область строк. Закреплённые ячейки заголовка используют непрозрачную поверхность темы. Строки с `onRowClick` принимают неповторяющиеся нажатия `Enter` и `Space`, когда фокус находится на самой строке (игнорируя удержание клавиши с `event.repeat`); события клавиатуры от вложенных интерактивных элементов управления (включая `[role="combobox"]` и `[role="option"]`) сохраняют своё исходное поведение.

Для хорошей читаемости столбцов используйте `TableColumn.minWidth` или `sx` таблицы. `AdminDataTable` принимает `minWidth` для всей таблицы и `ColumnDef.minWidth` для отдельных столбцов. Для составной таблицы MUI переиспользуйте ту же область просмотра напрямую:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Размещайте пагинацию за пределами `TableViewport`. Этот компонент предоставляет область прокрутки, а не данные строк, сортировку или альтернативную реализацию пагинации.

Для сравнения числовых значений на общей шкале, когда пользователям программ чтения с экрана и зрячим читателям нужны точные значения наряду с визуальными маркерами, пакет `@omnitron-dev/prism/components/table` (также реэкспортируемый из `@omnitron-dev/prism/components` и корневого модуля) экспортирует `ComparisonScale` (вместе с `ComparisonScaleProps` и `ComparisonScaleRow`):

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

`ComparisonScale` отрисовывает нативный элемент `<table>` с заголовками строк, декоративной дорожкой точечной диаграммы на SVG (`aria-hidden="true"`) и значениями в `<bdi>`. Каждая строка использует одну из четырёх различных форм маркера (`'circle' | 'square' | 'diamond' | 'triangle'`); значение `0` отображается в начале диапазона, `null` выводит `missingLabel` (по умолчанию `'—'`) без маркера, а некорректные границы, дублирующиеся идентификаторы, неподдерживаемые формы или значения вне диапазона выбрасывают `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (также реэкспортируется из `@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components` и `@omnitron-dev/prism`) предоставляет административную таблицу с серверной пагинацией, сортировкой и выбором строк, построенную на базе `TableViewport` с явным разделением состояний чтения, благодаря чему устаревшие строки и преждевременные итоги никогда не просачиваются при изменении запроса или прав доступа.

| Состояние | Пропсы | Поведение при отрисовке |
| --- | --- | --- |
| Первичное чтение или смена области видимости | `loading={true}` (имеет приоритет над `refreshing`) | Устанавливает `aria-busy="true"` для таблицы, отрисовывает метку `role="status"` (`loadingLabel`, по умолчанию `'Loading data…'`) за пределами занятой таблицы, показывает строки-скелетоны с `aria-hidden` и скрывает предыдущие строки, `loadError`, `renderExpanded`, `bulkActions` и `TablePagination` (подавляя преждевременные итоги `0–0 of 0`). |
| Обновление той же авторизованной страницы | `refreshing={true}` при подтверждённых `data` (`loading={false}`) | Устанавливает `aria-busy="true"`, объявляет `refreshingLabel` (по умолчанию `'Refreshing data…'`, с аккуратным переносом на узких экранах) за пределами таблицы, оставляет текущие строки и диапазон видимыми в режиме только для чтения, отключает сортировку, выбор, клавиатурную навигацию в `TableViewport` и пагинацию (немедленно закрывая открытое портальное меню выбора числа строк на странице с помощью `<TablePagination key={busy ? 'pending' : 'ready'}>`), скрывает `bulkActions` и частичную ошибку `loadError`, устанавливает `inert` на `<tbody>`, переносит фокус клавиатуры с привязанной по ключу строки или развёрнутой строки деталей с ключом (`rowKey` или `row.id != null` / `data-keyed`, сохраняя для интерактивных строк `tabIndex={-1}` и добавляя префикс `group:` к ключам фрагментов групп) на `TableViewport` (`[role="region"]`) и возвращает фокус на тот же самый DOM-узел после чистого обновления (отменяя восстановление при изменении пагинации или сортировки, действиях пользователя или исчезновении строки), а также блокирует события указателя, клика, изменения, отправки формы и клавиатурной активации из **порталов React** внутри ячеек или развёрнутых строк (оставляя активными `Tab` и `Escape` для перемещения фокуса и закрытия). |
| Обновление без пригодных для показа строк | `refreshing={true}` с `data={[]}` | Отрисовывает только статус `refreshingLabel` и скелетоны `aria-hidden`; скрывает `emptyMessage`, `loadError`, пагинацию и `Previous page`. |
| Подтверждённый пустой результат запроса | `data={[]}`, `total={0}`, `!loading && !refreshing`, без `loadError` | Отрисовывает `<EmptyIcon />` и `emptyMessage` (`role="status"`), без диапазона пагинации и с обычными неинтерактивными заголовками сортировки. |
| Пустая последующая страница | `data={[]}`, `total > 0`, `!loading && !refreshing`, без `loadError` | Объявляет `paginationLabels.emptyPage` (по умолчанию `'No rows on this page'`) и отрисовывает доступную для фокуса кнопку `Previous page` (`paginationLabels.previousPage`) при `page > 0` без вводящего в заблуждение диапазона. |
| Ошибка чтения | Непустой `loadError`, `!loading && !refreshing` | При `data={[]}`: отображает `loadErrorLabels.empty` (`'Could not load this data'`) + детали ошибки, скрывает `emptyMessage` и пагинацию и оставляет `Previous page` активной при `page > 0`. При `data.length > 0`: выводит баннер предупреждения (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) над существующими строками. |

`AdminDataTable` не хранит внутренний кэш предыдущих страниц. Его элемент управления пагинацией скрывает выбор размера страницы, если `onPageSizeChange` не передан, исключает дублирование активного `pageSize`, сбрасывает фокус меню при повторном открытии, закрывает открытые меню размера страницы при прерывании операцией чтения, переносит фокус пагинации, инициированной с клавиатуры, на `TableViewport` во время состояния `busy`/`loading` и возвращает фокус на соответствующую кнопку пагинации после загрузки запрошенной страницы (или на кнопку **Previous page** пустой страницы, когда последующая страница становится пустой). Включайте `refreshing` **только** тогда, когда аутентифицированный пользователь, права доступа, рабочая область, фильтры, сортировка и номер страницы не изменились. При изменении любого из этих параметров очищайте предыдущие `data`, `total`, `selectedKeys`, открытые меню строк и `loadError`, устанавливайте `loading={true}` и отбрасывайте запоздавшие ответы от устаревших запросов.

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

Обёртка над ApexCharts с настройками по умолчанию, учитывающими тему оформления.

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

`useChart` объединяет ваши переопределения со значениями по умолчанию из темы Prism (цвета, линии сетки, всплывающие подсказки, шрифты). Всегда используйте этот хук вместо передачи «сырых» параметров ApexCharts — это сохраняет единообразие оформления.

Отдельная точка входа `components/chart` не включает графики в основной barrel-файл компонентов приложения. Библиотека построения графиков загружается лениво. Числовые значения высоты резервируют место под график на время загрузки; обёртка может сжиматься внутри flex- и grid-контейнеров. Всплывающие подсказки и легенды наследуют активную тему, включая пользовательские префиксы CSS-переменных. Настройка `prefers-reduced-motion` отключает анимации, даже если вызывающий код их включает.

Для операционных временных рядов используйте прямые линии, явные единицы измерения и метки локального времени или UTC. `ChartSeries` принимает `Array<number | null>`, `number[][]`, `Array<{ x: string | number; y: number | null }>` и `Array<{ x: string | number; y: [number, number] | null }>` (для интервалов `rangeBar` и `rangeArea`, тогда как массив верхнего уровня `number[]` остаётся числовым для круговых и кольцевых диаграмм `pie`/`donut`). Используйте `null` (`y: null`) для пропущенных замеров; не подставляйте ноль и не соединяйте длинные разрывы. Указывайте доступное имя (`role="img"`, `aria-label`) и предусматривайте табличную альтернативу, когда важны точные значения. Элементы управления выбором должны быть обычными кнопками с поддержкой клавиатуры за пределами изображения. `ChartLegends` переносит длинные подписи.

Поддерживаемые значения `type`: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (Типа `column` нет — используйте `bar`.)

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
| `autoplayInterval` | `number` (мс) | `4000` |
| `pauseOnHover` | `boolean` | `true` |
| `loop` | `boolean` | `false` |
| `dots` | `boolean` | `false` |
| `arrows` | `boolean` | `true` |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | `0` |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="ru" />

Управляйте состоянием открытия и текущим индексом с помощью `useLightbox`, а затем передайте результат `getLightboxProps()` через spread в `<Lightbox>` (который принимает массив `slides`). Пропа `controller` нет:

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

Навигация с клавиатуры (стрелки, Esc), элементы управления масштабом, миниатюры, счётчик, опциональные кнопки скачивания и отправки.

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

Добавляет: контейнер с заданным соотношением сторон через `ratio` (без сдвига макета), запасной вариант при ошибке (URL в `fallbackSrc` или `ReactNode` в `fallback`), наложение `overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, которое отображается даже при показе `fallback` или при пустых `src`/`srcSet`), ленивую загрузку по умолчанию (отключается через `disableLazy`) и опциональный заполнитель `placeholder` на время загрузки. (Проп называется `ratio`, а не `aspectRatio`.) Обновления источника (`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`) увеличивают внутреннее поколение рендера, которое синхронно пересоздаёт базовый элемент `<img>` и игнорирует устаревшие колбэки `onLoad`/`onError` от прерванных запросов, исключая мелькание старых пикселей при быстрых переходах `A → B → A`.

Для интерактивных областей загрузки или смены аватара и баннера импортируйте `<ImageAction>` (наряду с `Image` и `ImageWithDefault`) из `@omnitron-dev/prism/components/image`:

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

`ImageAction` оборачивает `<Image>` в доступный `ButtonBase` с иконкой `CameraIcon` по центру (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`, `aria-controls`/`aria-describedby`/`aria-haspopup`); кнопку удаления размещайте как соседний элемент, не вкладывая интерактивные элементы внутрь.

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

Каждый тег имеет вид `{ id, name, slug, postCount, … }`; облако масштабирует теги пропорционально значению `postCount`. При `variant="list"` вместо облака отображается ранжированный список. `onTagClick` получает объект тега целиком.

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
| `heading` | `string` | — | Заголовок страницы над «хлебными крошками» |
| `activeLast` | `boolean` | `false` | Оставить последний элемент кликабельным |
| `backHref` | `string` | — | Показывает стрелку «Назад» перед заголовком |
| `action` | `ReactNode` | — | Слот действия справа |
| `linkComponent` | `ElementType` | — | Компонент `Link` роутера для клиентской навигации |

Передайте `linkComponent` (например, `Link` из react-router), чтобы ссылки «хлебных крошек» работали на стороне клиента. Задайте родительским пунктам реальные адреса назначения, а текущую страницу оставьте без `href`. Текущая страница объявляется с помощью `aria-current="page"`. Ссылка возврата, пункты цепочки и свёрнутые ссылки переполнения обеспечивают размер интерактивной области не менее `24 × 24` px. Этот сайт включает исправление Prism, которое сохраняет читаемость обоих уровней в активной теме ещё до гидратации.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ru" />

Выпадающее меню. Используется в паре с `<IconButton>` или любым другим триггером:

`<Menu>` управляется конфигурацией — передайте `items` (массив `MenuItemDef[]`), а состоянием открытия и привязкой управляйте через хук `useMenu`. Отдельных дочерних компонентов `<MenuItem>` и `<MenuDivider>` нет:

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

Структура элемента: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`. Также экспортируется вариант `<ContextMenu>` для контекстных меню, вызываемых правой кнопкой мыши.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ru" />

Многоколоночное выпадающее меню для сайтов с глубокой структурой навигации. Оно управляется конфигурацией — передайте массив `data` (дочернего компонента `<MegaMenuColumn>` не существует). Используйте `MegaMenu` (автоматический режим) или явные варианты `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Компактные карточки для навигационных разделов. `<NavCard>` выполняет переход через `to` + `linkComponent` (а не `href`); `icon` имеет тип `ReactNode`. `<NavCardGrid>` автоматически переносит карточки в зависимости от `minTileWidth` (а не по фиксированному числу колонок `columns`):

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

Конструктор боковой навигации. `<DashboardLayout>` использует его внутри себя, но вы можете применять его и самостоятельно:

Управляется пропом `data` — массивом секций, каждая из которых содержит опциональный `subheader` и массив `items` (активное состояние определяется по роутеру автоматически):

```tsx
import { MenuIcon, FilterIcon } from '@omnitron-dev/prism/icons';

<NavSection
  data={[
    {
      subheader: 'Main',
      items: [
        { title: 'Dashboard', path: '/', icon: <MenuIcon /> },
        {
          title: 'Settings',
          path:  '/settings',
          icon:  <FilterIcon />,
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

Передавайте React-элементы иконок напрямую либо используйте строковые ключи иконок вместе с картой `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (без `render.navIcon` строковые ключи отображаются как обычный текст).

`NavSectionVertical`, `NavSectionHorizontal` и `NavSectionMini` — явные варианты раскладки.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="ru" />

Индикатор загрузки в верхней части страницы — отображается при переходах между маршрутами. Передайте ему текущее значение `pathname` (и при необходимости `search`) из роутера; индикатор завершается при их изменении:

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

По умолчанию горизонтальный; передайте `orientation="vertical"` для вертикального расположения. `StepperActions` и `useStepper` берут на себя логику кнопок «Далее», «Назад» и «Сбросить».

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ru" />

Отдельного компонента `<Tab>` нет. Либо передайте массив `tabs` из объектов `{ value, label, content }`, либо скомпонуйте дочерние элементы `<TabPanel>` — `<Tabs>` построит панель вкладок по значениям `value` и `label` каждой панели и отрисует активную. Колбэк `onChange` получает новое значение напрямую.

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

Хук `useTabs` управляет состоянием активного значения, когда это требуется вне компонента. Переопределения темы `MuiTab` в Prism задают внутренний контур клавиатурного фокуса (`outlineOffset: -4`) для `:focus-visible` / `.Mui-focusVisible`, чтобы рамки фокуса не обрезались у краёв прокручиваемых полос вкладок (`.MuiTabs-scroller`) и не изменяли область нажатия.

Неуправляемые вкладки выбирают первый доступный элемент. Если все элементы отключены, активной панели нет. Управляемые вкладки, у которых `value` отсутствует или отключено, также оставляют все встроенные панели неактивными. Для предпросмотра только для чтения или представления, ожидающего гидратации, храните выбор в управляемом состоянии `value` и `onChange`, а начальное содержимое отображайте вне отключённой полосы вкладок (или через внешний `panelId`); при включении вкладок этот выбор активируется. Передайте `panelId` в `TabItem`, чтобы связать вкладку с внешней панелью, если `content` не указан, и задайте `compactBelow` (`Breakpoint | number`), чтобы измерять flex-слот полосы вкладок (без учёта `action`) через `ResizeObserver` и переключаться на `NativeSelect` ниже заданного порога — с плавной передачей фокуса при смене режима, сохранением выбора без вызова `onChange` и переключением ролей панелей на `role="region"` (закрываемые вкладки остаются вкладками при любой ширине).

Чтобы отдельные вкладки можно было закрывать, установите `closable: true` на нужном элементе и передайте `onClose(value)`. Иконка закрытия является частью самой вкладки, а клавиша **Delete** запрашивает закрытие, когда вкладка находится в фокусе. Нажатие на кнопку закрытия не делает неактивную вкладку выбранной. Проп `closeDisabled` временно запрещает закрытие, сохраняя возможность выбора; `closeLabel` задаёт локализованное доступное имя. Те же параметры работают и для дочерних компонентов `TabPanel`. Закрытие работает как запрос: вызывающий код отвечает за подтверждение и удаление, а также за выбор вкладки в управляемом режиме. После удаления фокус переходит на следующую доступную вкладку либо на предыдущую при закрытии последней. Когда удалены все вкладки, вызывающему коду следует перевести фокус на элемент создания новой вкладки или другое логичное следующее действие. По умолчанию вкладки не закрываются.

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

Оберните содержимое в `<ScrollSpyProvider>`, отметьте каждую отслеживаемую область с помощью `<ScrollSpySection id="…">` и считывайте видимую секцию из хука `useScrollSpy()` (`activeId`) для управления собственной навигацией. Универсального навигационного виджета `<ScrollSpy items={…}>` нет:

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

Отслеживает, какая секция находится в области видимости, через `activeId`. Используется на страницах документации.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ru" />

Прокручивает окно обратно в начало при каждом изменении маршрута — передайте текущее значение `pathname` из роутера:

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

Кроссбраузерная стилизация нативной прокрутки. На устройствах с точным указателем ползунок прозрачен в состоянии покоя и появляется при наведении на контейнер или при клавиатурном фокусе внутри него. Видимость полосы не меняет размеры области прокрутки. При сенсорном вводе и в режиме принудительных цветов (forced-colors) нативные элементы управления остаются видимыми.

`autoHide` по умолчанию равен `true`; установите `autoHide={false}`, чтобы ползунок отображался постоянно. `hideScrollbar` по-прежнему явно скрывает полосу прокрутки, сохраняя саму возможность прокрутки. Общий базовый CSS обеспечивает такое же поведение для вложенных областей с переполнением.

## Поля ввода и формы {#input--form}

### `Field` (пространство имён: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="ru" />

`Field` — это **пространство имён** элементов ввода, интегрированных с react-hook-form: вы используете `<Field.Text>`, `<Field.Select>`, `<Field.Number>` и т. д., а не единый полиморфный элемент `<Field>`. Каждое поле получает данные из окружающего `FormProvider` библиотеки react-hook-form по свойству `name`:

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

Доступные компоненты включают `Field.Text`, `Field.Select`, `Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`, `Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`, `Field.Slider`, `Field.DatePicker`, `Field.TimePicker`, `Field.DateTimePicker`, `Field.Code`, `Field.Upload`, `Field.Phone`, `Field.CountrySelect`, `Field.Editor` и другие.

Каждое текстовое поле расширяет пропсы `TextField` из MUI и добавляет следующие:

| Проп | Тип | Примечания |
| ---- | ---- | ---------- |
| `name` | `string` | Связывается с полем react-hook-form (обязательно) |
| `rules` | `RegisterOptions` | Правила валидации react-hook-form для конкретного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Унаследованы от `TextField` из MUI |

Когда вы оборачиваете форму в [`<SchemaProvider>`](./forms.md), сообщения из схемы Zod передаются в поля (с поддержкой i18n); `rules` переопределяет их для конкретного поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ru" />

Компактный бейдж статуса или категории (не HTML-тег `<label>` для форм). Используйте `color` + `variant` для индикаторов статуса; `StatusLabel` и `BooleanLabel` — готовые пресеты:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Изолированная точка входа — `@omnitron-dev/prism/components/label`. Доступны варианты `soft` (по умолчанию), `filled`, `outlined` и `inverted`. Цветные метки в варианте `soft` вычисляют контрастность относительно своей полупрозрачной заливки, наложенной на поверхность `paper` темы, а не только относительно цвета самой поверхности. Они подбирают тон с контрастностью не менее 4.5:1 для мелкого текста, при необходимости используя расширенную тоновую шкалу Prism. Это также учитывает пресеты с инвертированными тоновыми ролями в тёмной теме. Вариант `inverted` для сравнения использует свою белую поверхность.

Цвета остаются привязанными к CSS-переменным темы и пользовательскому префиксу. Обычные палитры MUI без подходящего тона или фирменные цвета, которые могут быть вычислены только браузером, используют семантический цвет текста в качестве запасного варианта. Проп `sx` позволяет переопределить оформление; при изменении цвета фона или текста проверяйте итоговую контрастность. Дублируйте цветовой статус текстом и используйте читаемые размеры шрифта внутри масштабируемых визуализаций.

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

Когда `debounce > 0`, обработчик `onChange` вызывается через указанное количество миллисекунд после того, как пользователь перестал печатать (в него передаётся исходная строка) — это избавляет от необходимости подключать `useDebounce` в каждом месте вызова. Кнопка очистки встроена. Атрибут `aria-label` задаёт имя поля независимо от его плейсхолдера; `clearTooltip` задаёт подпись для кнопки очистки.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ru" />

`<DateRangePicker>` — это диалоговое окно, управляемое хуком `useDateRangePicker`: просто передайте возвращаемый хуком объект через spread-оператор (даты представлены значениями Day.js):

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

`variant` принимает значения `'input'` (по умолчанию) или `'calendar'`; передайте `translations` для локализации диалога (включая `loading`, `loadError` и `retry` для бандла `@mui/x-date-pickers`, подгружаемого по требованию при первом открытии диалога: клавиша Escape и кнопка отмены остаются доступными во время загрузки, кнопка применения ожидает загрузки и валидации полей, а при сбое загрузки отображается баннер с `role="alert"` и кнопкой повтора). Также экспортируется `<DateRangeInput>` — встроенная форма из двух полей, открывающая диалог по нажатию Enter или Space и синхронизирующая внешние обновления `startDate`/`endDate` даже во время загрузки.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ru" />

Для ввода длительности (TTL, таймауты). Значение представляет собой длительность **в секундах** (`null` означает постоянный/бессрочный период):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` получает `number | null` (в секундах). Передайте `labels` для локализации названий единиц измерения.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ru" />

Выпадающий список стран по стандарту ISO 3166 с флагами и поиском. Компонент **не содержит встроенных ресурсов** — потребитель передаёт список `options` (и опционально функцию `getFlagSrc` для получения изображений флагов); Prism не включает данные о странах в свой бандл:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значение и передаваемый в обработчик изменения код представляют собой двухбуквенный код ISO 3166-1 alpha-2 в нижнем регистре.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ru" />

Редактор форматированного текста на базе TipTap и компонент для отображения только для чтения. Проп `toolbar` принимает **пресет** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) или явную конфигурацию `{ items: [...] }`, а не просто массив:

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

Изменения передаются синхронно при транзакции редактора; ресурсоёмкое сохранение или предпросмотр следует откладывать с помощью debounce на стороне хоста, а не в основном черновике.
Отключённые элементы панели инструментов передают `disabled` напрямую в `ButtonBase`, поэтому недоступные команды пропускаются при навигации клавишей Tab и не могут быть активированы; `useToolbarState` вычисляет `canUndo` и `canRedo` независимо друг от друга, так что пустой стек отмены никогда не блокирует повтор действия.

Чтобы уменьшить размер бандла, когда маршруту не требуются подсветка синтаксиса или редактирование:

- Импортируйте `Editor` из `@omnitron-dev/prism/components/editor/plain`, чтобы получить те же пресеты панели инструментов и обычные редактируемые блоки кода (с сохранением атрибута языка блока кода) без включения грамматик lowlight или выбора языка в бандл.
- Импортируйте `TipTapRenderer` и `registerTipTapNode` из `@omnitron-dev/prism/components/tiptap-renderer` для отображения в режиме только для чтения без подключения зависимостей редактора.

Формат хранения — JSON-документ TipTap: он переносим между режимами редактирования и просмотра, индексируется для полнотекстового поиска и безопаснее сырого HTML. (Обратите внимание: экспортируемый компонент рендерера называется `TipTapRenderer` — с заглавной буквой T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ru" />

Используйте выделенную точку входа для отображения сохранённых документов TipTap, Markdown или HTML. Импортируйте таблицу стилей один раз в точке входа приложения, если контент содержит подсвеченный код. Рендерер автоматически выбирает формат на основе полученного содержимого.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Пропсы: `content`, `compact`, `className`, `sx`, `markdownComponents` и `routerLinkComponent` (передайте `Link`, интегрированный с роутером, чтобы внутренние ссылки обрабатывались на стороне клиента).

Для рендеринга Markdown и очищенного HTML без грамматик подсветки синтаксиса импортируйте `MarkdownView` (вместе с `MarkdownProps`) из `@omnitron-dev/prism/components/markdown-view`: он выполняет цепочку `rehypeRaw` → `rehypeSanitize` → пользовательские `rehypePlugins` и поддерживает `embeddedMedia="text"` и опциональный `math` (с ленивой загрузкой KaTeX и `@omnitron-dev/prism/components/research/styles.css` для `$...$`, `$$...$$`, `\(...\)`, `\[...\]` и ограждённых блоков `math`/`latex`/`tex`, защищая денежные значения вроде `\$5` и копируя чистый TeX в буфер обмена), при этом не включая `rehype-highlight` (`Markdown` в `content-renderer` оборачивает `MarkdownView` с подсветкой синтаксиса и использует тот же проп `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ru" />

Палитра команд в стиле `Cmd+K`. Она самостоятельно управляет состоянием открытия через `triggerKey` (по умолчанию `'k'` + клавиша meta платформы) — просто передайте `actions`:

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

Каждое действие имеет вид `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`. Поддерживается нечёткий поиск по заголовку и ключевым словам; навигация стрелками + Enter; Esc закрывает палитру. Передайте `open` / `onOpenChange` для управляемого режима.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ru" />

Панель фильтров над таблицами администрирования с поддержкой типов фильтров `search`, `select`, `multi-select`, `date-range`, `boolean` и `number-range`. Состояние централизовано: объявите `filters` (`FilterConfig[]`), храните единый объект `values` и обновляйте его через один обработчик `onChange`:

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

Каждый фильтр описывается как `{ key, type, label, options?, … }`. Модуль также экспортирует `AdminDataTable`, `StatusChip` и `AmountCell` для таблиц администрирования (либо вы можете импортировать отдельно `AdminDataTable` из `@omnitron-dev/prism/components/admin-filters/admin-data-table` и `StatusChip` из `@omnitron-dev/prism/components/admin-filters/status-chip`, чтобы не включать всю панель фильтров и реэкспорт иконок в чанк маршрута). Передайте `selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) в `AdminDataTable` для локализации чекбоксов выбора строк и объявлений о выборе. (Экспорта `<AdminFilters>` и встроенного сохранения представлений нет.) Элементы управления переносятся в пределах доступной ширины. Фильтр `search` расширяется, занимая свободное пространство; элементы выбора и диапазонов сжимаются до того, как могут выйти за границы контейнера. Используйте одно поле поиска с задержкой (debounce) на панель инструментов: отложенные изменения привязаны к своему `searchKey`, поэтому переключение полей поиска, получение внешних обновлений `values` или вызов сброса немедленно отменяют устаревшие отложенные правки, подтверждённые отправки не затрагивают более новые нажатия клавиш, а срабатывание таймера объединяет актуальные значения остальных фильтров без перезапуска таймера задержки при перерисовках несвязанных фильтров.

Диапазоны дат сохраняют значения в `<key>From` и `<key>To`; числовые диапазоны — в `<key>Min` и `<key>Max`. Обновление диапазона дат передаёт обе границы в одном вызове `onChange`, сохраняя значения остальных фильтров. Передайте `dateRangeTranslations` и `dateRangePickerTranslations` в `<FilterToolbar>` для локализации полей `date-range` и всплывающих календарей; свойство `placeholder` конкретного фильтра типа `date-range` переопределяет общий плейсхолдер диапазона дат. Частично заданный диапазон, включая числовой ноль, считается активным и может быть сброшен. Обработчик `onReset` позволяет хосту восстановить собственные значения по умолчанию.

## Компоновка и утилиты {#layout--utility}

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

Используйте `width` для привязки слева/справа и `height` для привязки сверху/снизу (предустановленного пропса `size` нет). Варианты поведения задаются через пропс `variant`:
- `temporary` (по умолчанию) — отображается поверх контента и закрывается при клике по подложке
- `persistent` — сдвигает основной контент
- `permanent` — видна постоянно

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ru" />

Обёртка контента с вертикальным стеком (единый `gap` между секциями, необязательный `fill`). Она **не** отрисовывает шапку с заголовком и хлебными крошками — разместите над ней `<Breadcrumbs>` и заголовок самостоятельно либо используйте готовый макет. Для хлебных крошек применяйте отдельный компонент `<Breadcrumbs>` (описан выше):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ru" />

Используйте `DocSidebar` для навигации по страницам и `DocSectionNav` для заголовков внутри текущей страницы. Назначьте каждой странице стабильный идентификатор и `href`, чтобы её можно было открыть в новой вкладке. Передайте идентификатор текущей страницы в `activeId`. Для раздела, который только группирует темы, передайте `children` и не указывайте `href`.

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

В статическом макете Lumen компонент `DocSidebar` регистрирует инициализатор для текущей страницы автоматически. Пользовательское оглавление может использовать то же поведение. Разместите его корень **внутри** прокручиваемого элемента `nav` или `aside`. Используйте одинаковые заголовок и идентификатор первого элемента на сервере и на клиенте.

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

Lumen собирает один инициализатор на документ. Он учитывает фокус клавиатуры, фрагментные ссылки внутри боковой панели и ручную прокрутку читателем. Серверный хук возвращает пустой объект при отсутствии собирающего рендерера или если функция отключена. При отключённых скриптах текущая ссылка остаётся выделенной и рабочей.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ru" />

`<Accordion>` управляется конфигурацией — передайте массив `items` (дочернего компонента `<Accordion.Item>` нет). По умолчанию открыта только одна панель; передайте `multiple`, чтобы разрешить открытие нескольких панелей одновременно:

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

Структура элемента: `{ id, title, subtitle?, content, icon?, disabled? }`. Также экспортируется удобная обёртка `<SimpleAccordion>`; она назначает детерминированные `id` и `aria-controls` на основе `useId()` для `AccordionSummary`, сохраняя внешний `id` для глубоких ссылок неизменным при SSR и гидратации.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ru" />

Модуль `animate` экспортирует `AnimateBorder` — `Box` с анимированной градиентной рамкой — и `MotionLazy`, провайдер для ленивой загрузки возможностей framer-motion (универсальной обёртки появления вида `<Animate type="fade-up">` нет):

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

Встраивает SVG и применяет цвет через CSS-маску (по умолчанию использует `currentColor` — можно передать любой CSS-цвет, например токен темы через `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Позволяет перекрашивать иконки без экспорта отдельных копий для каждого цвета.

### Выдвижная панель настроек — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ru" />

Внутриприкладная панель настроек (режим темы, макет, цветовая схема). Оберните приложение в `<SettingsProvider>`, один раз смонтируйте `<SettingsDrawer>` и открывайте панель через хук `useSettingsDrawer` — единого компонента `<Settings>` с пропсами `open`/`onClose` нет:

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

Состояние хранится в хранилище настроек Prism (`useSettingsStore` из `@omnitron-dev/prism/state`) и сохраняется в localStorage. Передайте `labels` в `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`, `close`, `mode`, `colorMode`, `light`, `dark`, `system`), чтобы локализовать заголовок панели (связанный с `aria-labelledby` контейнера), элементы управления и названия режимов темы.

### Список изменений — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ru" />

Отрисовывает ленту изменений (единого компонента `<Changelog>` нет — составляйте `<ChangelogTimeline>` из дочерних `<ChangelogEntry>`):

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

- **Управление фокусом** — `useFocusTrap` в модальных окнах и выдвижных панелях, `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) при закрытии.
- **Навигация с клавиатуры** — полноценная поддержка для меню, вкладок, пошаговых индикаторов, палитры команд и лайтбокса.
- **Роли ARIA** — корректные атрибуты `role` / `aria-*`.
- **Текст для скринридеров** — стилевой хелпер `srOnly`, `SkipLink` и `announceToScreenReader` (`@omnitron-dev/prism/core`) для кнопок только с иконкой и индикаторов состояния.
- **Снижение движения** — анимации учитывают `prefers-reduced-motion`.

Кнопки, поля ввода и выпадающие списки наследуют базу доступности MUI v9, которая соответствует требованиям WCAG 2.1 AA из коробки.

## Ссылки ref (React 19) {#refs-react-19}

Каждый компонент Prism предоставляет доступ к своему базовому DOM-элементу через стандартный пропс `ref`. В React 19 `ref` передаётся напрямую через пропсы — здесь **нет обёрток `forwardRef`**, и в вызывающем коде `React.forwardRef` также не требуется.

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

Компоненты, предоставляющие императивный дескриптор, указывают его тип через поле `ref?: Ref<HandleType>` в интерфейсе своих пропсов — это даёт такую же удобную работу на стороне вызова без лишнего шаблонного кода вокруг `useImperativeHandle`.

## Пропсы слотов MUI v9 {#mui-v9-slot-props}

Для компонентов со слотами (`<TextField>`, `<Select>`, `<Autocomplete>` и др.) Prism реэкспортирует API `slotProps` из MUI v9. Устаревшие формы `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` по-прежнему работают для обратной совместимости, но выводят предупреждение об устаревании в режиме разработки MUI v9 — переходите на `slotProps={{ input: { … } }}` и аналогичные конструкции по мере обновления мест использования.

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

Для перечисленных ниже элементов управления используйте общий индекс компонентов. В [индексе пакета](../../reference/api-index.mdx) указаны отдельные точки входа для более крупных модулей, таких как карта и редактор исследований.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Дополнительные экспорты {#also-exported}

Эти компоненты экспортируются из `@omnitron-dev/prism/components`, но ранее не были описаны в каталоге. Здесь приведены их реальные сигнатуры вместо вымышленных примеров — главное, что теперь зафиксировано их наличие.

### Списки и компоновка {#lists-and-layout}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Виртуализированный список поверх `@tanstack/react-virtual`. Измеряет строки при монтировании, поэтому **переменная высота поддерживается** и строка может разворачиваться без поломки прокрутки. Сохраняйте `getKey` стабильным и передавайте новый массив `items` при изменении порядка, чтобы кэшированные измерения строк переживали прокрутку и несвязанные ререндеры родителя. Задавайте `maxHeight`, когда высота родителя не ограничена, например внутри Dialog (применяет `contain: 'content'` вместо `'strict'`, чтобы области просмотра с автоматической высотой оставались видимыми). `onEndReached` измеряет реальное расстояние прокрутки относительно `loadMoreThreshold` и срабатывает один раз при достижении порога (и повторно, если догруженный хвост остаётся в пределах диапазона) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Оборачивает каждый прямой дочерний элемент в ячейку сетки |
| `ContentRoot` | стилизованный `div` | Типографский контейнер, в который рендерер контента выводит содержимое |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навигация по документации](#doclayout) с необязательной компактной боковой панелью |

### Контент {#content}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (в `@omnitron-dev/prism/components` и `content-renderer`) добавляет подсветку синтаксиса; `MarkdownView` экспортируется **только** из `@omnitron-dev/prism/components/markdown-view` (не из `@omnitron-dev/prism/components`) и рендерит очищенный Markdown + HTML без грамматик подсветки; оба принимают `math` для ленивой загрузки KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Один эмодзи из набора без загрузки всего датасета пикера (отдельный подпуть `@omnitron-dev/prism/components/emoji`; состояние ошибки загрузки Twemoji SVG изолируется отдельно для каждого глифа `native`) |
| `FlagIcon` | `{ code, … }` | Флаг страны, используемый в `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, который отображает резервную иконку при ошибке загрузки источника |

### Обратная связь и оверлеи {#feedback-and-overlays}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Уведомление внутри потока страницы, а не у её края. По поводу ошибок в формах см. правила в разделе [Формы](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для областей, над которыми нет `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Всплывающее окно, для которого предназначен хук `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Наложенные друг на друга аватары со счётчиком переполнения |

### Графики {#charts}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Строки легенды, которые можно использовать отдельно от графика |
| `ChartLoading` | `{ sx, className, type }` | Скелетон в форме графика |

### Внутренние элементы навигации {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` и `NavSectionMini` образуют API навигации и описаны выше. Составные части, из которых они собраны — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — экспортируются, чтобы проект мог построить навигацию такой формы, которую не покрывают четыре пресета. Обращайтесь к ним только в таких случаях; поведение доступности реализовано именно в пресетах.

### В других разделах {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` и `MapCoverageLayer` вынесены на отдельную страницу: [Карты](./maps.md). Поля ввода `Field.*` описаны в разделе [Формы](./forms.md).

## Исследовательские документы {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ru" />

`@omnitron-dev/prism/components/research` добавляет конвейер Markdown → типизированный документ → React с сохранением исходного кода (а также экспортирует автономный компонент `ResearchDiagram`, поддерживающий `embeddedMedia?: 'inline' | 'text'` для допуска строгих чисто текстовых блок-схем до загрузки Mermaid при сохранении остальных движков диаграмм в виде блоков исходного кода). Импортируйте `@omnitron-dev/prism/components/research/styles.css` один раз. Поддерживаются GFM, стабильные Unicode-якоря заголовков, блоки примечаний, вкладки, KaTeX и строгие диаграммы Mermaid. Функция `parseResearchMarkdown(source, documentId)` возвращает дерево документа, структуру заголовков и диагностику; атрибуты узлов сохраняют позиции в исходном тексте.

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

Используйте `$...$` / `$$...$$` для математических формул, блок кода `mermaid` для диаграмм и блок `prism` с содержимым `{"type":"quantity","version":1,"props":{"value":3}}` для зарегистрированного виджета. `:::note`, `:::warning` и `:::tabs` с вложенными `:::tab{label="..."}` используют синтаксис директив. Пользовательские виджеты представляют собой обычные React-компоненты, принадлежащие хост-приложению, с явной версионированной проверкой свойств. Исходный текст не может импортировать JavaScript, регистрировать компоненты или предоставлять права доступа. Реестры принадлежат каждому документу отдельно, а не глобальному состоянию процесса. `TipTapRenderer` также предоставляет `nodeRenderers` и `inheritRegisteredNodes`; существующие глобальные регистрации по-прежнему поддерживаются по умолчанию, тогда как `ResearchDocument` отключает наследование.

Сырой HTML и неподдерживаемые конструкции остаются инертными с выводом диагностики по исходному коду. Неподдерживаемые движки диаграмм сохраняют свой исходный код; Pintora не интерпретируется как Mermaid. TeX выполняется с отключённым режимом доверия и ограничениями на раскрытие макросов и размер. Исходный код Mermaid не может изменять конфигурацию рендерера; сгенерированный SVG очищается и отображается как изолированное SVG-изображение, сохраняя стили компоновки без вставки на страницу CSS, управляемого документом. Активные элементы и ссылки удаляются; граница изображения в браузере отключает выполнение скриптов и загрузку внешних ресурсов. Изменения темы выполняются последовательно. Диаграммы центрируются вплоть до своей естественной ширины и сжимаются до 75% на узких экранах до появления горизонтальной прокрутки; пользовательские рендереры могут переиспользовать `diagramMediaStyle(viewBox, fit)` и `useDiagramFontRevision(fontFamily)` из `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"` при рендеринге контента, использующего явные якоря заголовков `{#id}`, ссылки на фрагменты с пространством имён и выноски в стиле Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вложенные выноски с дополнительными двоеточиями, буквальные непарные открывающие маркеры, нетронутые блоки кода внутри кода/математики/сырого HTML и выноски сразу после завершённого HTML-комментария или простого парного `<div>`). Для рендеринга недоверенных или приватных сообщений `Markdown` из `@omnitron-dev/prism/components/content-renderer` и `MarkdownView` из `@omnitron-dev/prism/components/markdown-view` поддерживают `embeddedMedia="text"`, чтобы отображать описания изображений, сохраняя обычные ссылки кликабельными. Ограничения на исходный текст/AST/блоки/рёбра ограничивают принимаемые входные данные, **но не время выполнения**: Mermaid работает в основном потоке браузера. Виджеты, принадлежащие хост-приложению, должны самостоятельно соблюдать политики хоста по доступности, ресурсам, сети и разрешениям. Этот рендерер отвечает за представление, а не за проверку доказательств или предметную семантику доказательств. Хост отвечает за неизменяемый идентификатор ревизии, проверку дайджеста, авторизацию и публикацию. Неизвестные или завершившиеся ошибкой блоки сохраняют исходный код, а не маскируются под успешную проверку.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ru" />

Блочно-ориентированный научный редактор на базе Tiptap/ProseMirror, использующий тот же контракт Markdown, математики, диаграмм и виджетов, что и `ResearchDocument`.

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

`initialSource` намеренно задаёт только начальное значение, а не контролируемую строку при каждом нажатии клавиши. Заменяйте React-атрибут `key` при загрузке другой редакции или явном разрешении конфликта. `onChange` получает синхронный неизменяемый снимок `ResearchSnapshot` (`format`, `blocks`, `getSource()`); операция сохранения не ждёт отложенного обновления. Сохраняйте возвращаемый Markdown, а не внутренний JSON ProseMirror. Хост управляет ревизиями, авторизацией, запросами на сохранение, конфликтами и совместной работой.

| Свойство | Назначение |
| ---- | ------- |
| `initialSource` | Начальный Markdown. Для неизменённых блоков сохраняется исходный текст. |
| `onChange` | Снимок транзакции; храните последний снимок в ref, чтобы избежать повторного рендеринга всего приложения. |
| `ref` | `getSnapshot()`, `focus()` и `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Блокирует как элементы управления, так и редактируемую область. |
| `maxSourceLength` | Ограничение длины исходного текста в кодовых единицах UTF-16, ограниченное глобальным лимитом исследовательского парсера. |
| `labels`, `previewLabels` | Элементы управления редактора и общие подписи научного предпросмотра. |
| `widgets` | Явный реестр `ResearchWidgets` с областью видимости. |
| `insertions` | Дополнительные заготовки блоков `{ id, label, source, keywords? }`, предоставляемые хостом. |
| `blockControls` | Показывать единую контекстную панель управления блоками (по умолчанию `true`). Клавиатурные команды остаются доступными даже при её скрытии. |
| `className`, `sx` | Настройка оформления, совместимая с темой. |

Введите `/` в пустом абзаце, чтобы открыть палитру вставки. Заголовки, списки, списки задач, код, строчные формулы и простые таблицы GFM имеют редактируемую структуру. Блочные формулы, диаграммы, зарегистрированные виджеты и неподдерживаемый синтаксис сохраняют исходный код в виде атомарных блоков с научным предпросмотром и диалогом исходного кода. Контекстная боковая панель предоставляет вставку и меню блока у наведённого или выбранного блока. Перетаскивайте маркер захвата для изменения порядка; на сенсорных устройствах используйте меню. Сочетание Ctrl/Command + Alt + Вверх/Вниз перемещает текущий блок без использования указателя. Все три способа используют транзакции ProseMirror на основе идентификаторов, отклоняют устаревшие идентификаторы и сохраняют курсор внутри перемещённого абзаца. Каждая отдельная операция с блоком является независимым шагом отмены, отделённым от соседнего ввода текста. Подписи `blockMenu` и `dragBlock` можно локализовать. Для документа монтируется только одна боковая панель управления; научный контент не копируется во второе редактируемое дерево DOM. Редактирование всего документа и исходного кода блока являются явными операциями. Переключение в `readOnly` закрывает открытые диалоги редактирования и блокирует команды транзакций. Неподдерживаемые объединения ячеек таблиц и операции, превышающие бюджет, отклоняются, а не сглаживаются или обрезаются молча; если фильтр ProseMirror отклоняет транзакцию редактирования документа, исходного кода блока или ссылки, редактор генерирует `source_rejected` и оставляет диалог открытым, сохраняя введённые пользователем данные.

Неизменённые блоки сохраняют исходные окончания строк и синтаксис. Отредактированные поддерживаемые блоки сериализуются с экранированием Markdown. Это **не** означает гарантию побайтового сохранения после каждой правки: передача через HTML-буфер обмена может канонизировать обычный Markdown. Атомы формул, непрозрачный научный исходный код и поддерживаемое форматирование сохраняются. Справочные ссылки, выровненные таблицы и неизвестные конструкции остаются блоками исходного кода вместо разрушительного приближения. Сессионные идентификаторы блоков не являются стабильными идентификаторами публикации или цитирования; храните неизменяемый идентификатор редакции и локаторы исходного кода в модели приложения.

Научный предпросмотр активируется вблизи области просмотра. React не перерисовывает родительский документ при каждой транзакции; сериализация неизменённых блоков кэшируется по неизменяемому узлу ProseMirror. Сериализация и структурная проверка по-прежнему требуют затрат, пропорциональных размеру документа, а React-представления узлов также несут накладные расходы. Измеряйте задержку ввода в браузере отдельно от парсинга или сериализации; гарантии редактирования за константное время или работы с документами произвольного размера не предоставляются.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ru" />

Настраиваемая поверхность React Flow для типизированных отношений знаний. Модель данных не зависит от координат узлов React Flow. Отношение является полноправным узлом с упорядоченными именованными входными и выходными вхождениями; оно не сводится к несвязанным попарным рёбрам.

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

Компонент не верифицирует отношение. Хост определяет, представляет ли оно цитирование, гипотезу, вывод или другое отношение. Повторяющиеся участники в разных ролях сохраняются, а циклы допускаются. Проверка входных данных отклоняет дублирующиеся идентификаторы и висячие ссылки. Идентификаторы сущностей и отношений имеют независимые пространства имён.

| Свойство | Назначение |
| ---- | ------- |
| `data` | Объект `KnowledgeGraphData` с сущностями и отношениями. |
| `visibleBudget` | Максимальное число видимых узлов сущностей и отношений; по умолчанию 300. |
| `labels` | Локализованные элементы управления, инструкции и диагностика. |
| `onSelect` | Выбор сущности или отношения, включая снятие выделения. |
| `layout` | Координаты для `KnowledgeProjection`, предоставляемые хостом. |
| `onLayoutChange` | Визуальные координаты после перетаскивания; не является семантическим изменением графа. |
| `renderDetails` | Инспектор хоста для выбранного объекта. |
| `height` | Высота карты, по умолчанию 560px. |
| `edgeLabelGap` | Минимальный зазор в пространстве холста между измеренными подписями ролей и узлами; по умолчанию 8. |
| `edgeLabelMaxWidth` | Максимальная ширина подписи до переноса в единицах холста; по умолчанию 240. |
| `className`, `sx` | Стилизация и интеграция с темой. |

Индекс с поддержкой поиска и карта разделяют общее выделение. Элемент управления разворачиванием открывает доступное полноэкранное рабочее пространство, диалог которого получает доступное имя из видимого заголовка графа (`aria-labelledby`), сохраняя выделение и компоновку; клавиша Escape или кнопка сворачивания закрывает диалог и возвращает фокус клавиатуры на кнопку разворачивания (`labels.title`, `labels.expand` и `labels.collapse` локализуют эти элементы управления). Доступные с клавиатуры элементы управления индексом и представление в виде списка предоставляют альтернативу пространственной навигации. Ограниченная окрестность включает отношение только вместе со всеми его конечными точками. Интерфейс явно сообщает о пропущенных отношениях. Большой граф начинается с индекса, из которого пользователь выбирает окрестность; отсутствие ребра в этом представлении не означает отсутствия связи. Передавайте только авторизованные данные: этот бюджет отображения не является средством контроля доступа, ограничением хранения или заменой серверной пагинации. Сетка по умолчанию представляет собой детерминированную начальную компоновку, а не причинно-следственное упорядочение. Используйте `entityNodeId` и `relationNodeId` при передаче координат.

Подписи ролей используют общий измеренный слой размещения. Каждое упорядоченное вхождение сохраняет полный текст и идентичность, включая повторяющихся участников. Prism измеряет отрендеренный прямоугольник подписи, переносит длинные названия ролей и размещает прямоугольники вдали от других подписей и узлов. Смещённые подписи соединяются пунктирной выноской с серединой собственного пути. Размещение детерминировано для измеренной геометрии; оно не претендует на глобально минимальную компоновку и не кодирует семантический приоритет через позицию.

Компонент пересчитывает размещение при изменении путей, текста, шрифтов или размеров узлов. Панорамирование и масштабирование трансформируют ту же мировую геометрию. Элемент управления подгонкой учитывает подписи за пределами границ узлов; последующие правки сохраняют область просмотра пользователя. Все допущенные рёбра остаются смонтированными, чтобы отсечение по области просмотра не могло незаметно отбросить роли или изменить их размещение. `visibleBudget` по-прежнему ограничивает допущенную проекцию инцидентности. Выберите линию, чтобы изучить её отношение и полный упорядоченный список портов; индекс с поиском остаётся клавиатурной альтернативой. Используйте `useKnowledgeNavigation` из `@omnitron-dev/prism/components/knowledge-graph` для управления вложенной навигацией по окрестностям (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) с сохранением фокуса.

### Выбор движка и область применения {#engine-choices-and-scope}

Научный редактор расширяет существующий стек Tiptap/ProseMirror, позволяя избежать появления второй несовместимой модели документа. BlockNote предоставляет готовую блочную архитектуру на базе ProseMirror; Lexical предлагает иную систему состояния редактора и плагинов; Slate/Plate, Milkdown, Editor.js и Quill задают другие контракты интеграции. Ни одно из этих решений не является автоматически более быстрым для подобной нагрузки. Выбранный подход объединяет в рамках единого контракта собственный дизайн MUI на стороне хоста в Prism, сохранение разметки Markdown и рендеринг научных материалов. [Рекомендации по производительности](https://tiptap.dev/docs/guides/performance) Tiptap легли в основу организации подписок на транзакции и изолированного рендеринга React.

Для интерактивных инспектируемых диаграмм связей используется React Flow. Его [рекомендации по производительности](https://reactflow.dev/learn/advanced-use/performance) определяют использование стабильных компонентов узлов, мемоизированных проекций и ограниченных представлений. Рендереры на базе Canvas или WebGL, такие как Cytoscape или Sigma, остаются возможными вариантами на уровне хост-приложения для агрегированных обзорных схем после замеров реального масштаба. Текущий компонент не является неограниченным полотном на миллион узлов или движком семантического логического вывода. Оба компонента поддерживают метки, данные, политики и реестры расширений, принадлежащие приложению; ни один из них не требует конкретного предметного бэкенда.

Исследовательский редактор Prism представляет собой независимо реализованный интерфейс на открытом ядре Tiptap/ProseMirror. Он не включает платный шаблон Tiptap Notion. Блочный стиль взаимодействия не является форматом хранения или моделью доказательства. Совместная работа в реальном времени, постоянные идентификаторы блоков, офлайн-черновики, предметно-ориентированные семантические команды и проверка доказательств требуют явных протоколов на стороне хоста и не подразумеваются наличием блочных элементов управления. Набор браузерных приёмочных тестов охватывает реальное перетаскивание, перемещение с клавиатуры, узкие тёмные макеты, доступность и точные сериализованные снимки исходного текста. Отдельный тест ввода текста в документе из 2000 блоков фиксирует интервалы от beforeinput до кадра анимации; это локальные диагностические замеры, а не полевая метрика INP или заявление о самом быстром редакторе.

### Дополнительные экспортируемые компоненты {#additional-exported-components}

| Компонент / вспомогательная функция | Точка входа | Назначение |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Селектор эмодзи с поиском (набор данных ~80 КБ в gzip; импортируйте через этот подпуть, чтобы ограничить загрузку конкретным маршрутом) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Рендерер одиночного глифа эмодзи без поискового каталога селектора |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Безопасный рендерер Markdown + HTML без грамматик подсветки синтаксиса (поддерживает `math` для ленивой загрузки KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Изображения с сохранением пропорций и доступные кнопки действий для аватаров/баннеров (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Изолированные поля формы для загрузки файлов без бандлов выбора даты/времени или редактора |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Переиспользуемые стили мобильной нижней панели ниже точки останова `sm` для `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Подключаемый вспомогательный стиль для chip-элементов, переносящий длинные метки без пробелов и сохраняющий размер иконок и кнопок удаления |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Автономный блок диаграмм Mermaid со списком разрешённых текстовых блок-схем через `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Приоритетное неперекрывающееся размещение подписей на карте вокруг элементов управления MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Структурированное отображение документов TipTap только для чтения без зависимостей редактора |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Доступная таблица числового сравнения с общим диапазоном и различными SVG-фигурами |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Доступная панель пагинации по непрозрачному курсору (`first`, `previous`, `next`, `pending`, `labels`, `status`) с сохранением фокуса |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Независимые от серверной среды вспомогательные функции для точного форматирования десятичных чисел и сумм в монетах (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Независимая от серверной среды фабрика монитора обновлений без зависимостей от React или MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Горизонтальная лента элементов с привязкой прокрутки CSS, адаптивным `itemWidth` и стрелками прокрутки при наведении |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Учитывающий локаль chip-индикатор обратного отсчёта с переходами `later` → `soon` → `urgent` → `overdue` и всплывающей подсказкой `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Сворачиваемый слот размещения (`tile`/`banner`/`compact`) с состоянием загрузки, сохраняющим разметку |
| `useAccordion` | `@omnitron-dev/prism/components` | Вспомогательный хук состояния контролируемого и неконтролируемого аккордеона |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Императивный триггер предохранителя (error boundary) и вспомогательные функции разбора кадров стека |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Плагин спойлеров для Markdown и вспомогательные функции преобразования HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Настраиваемые примитивы и расширения панели инструментов TipTap |

## Выборочный импорт компонентов {#opt-in-component-imports}

Console импортирует свои компоненты через выделенные точки входа пакета. Каждая точка входа содержит как JavaScript, так и объявления типов в публикуемой сборке, поэтому приложения могут использовать навигацию, компоненты обратной связи и таблицы данных без загрузки карт или полнофункциональных текстовых редакторов.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Независимо можно импортировать следующие группы компонентов:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (а также отдельные подпути таблиц стилей `*/styles.css` для `content-renderer`, `knowledge-graph`, `map`, `research` и `research-editor`).

Используйте `@omnitron-dev/prism/core` (или `@omnitron-dev/prism/core/ltr` для приложений с фиксированным направлением текста слева направо без `stylis-plugin-rtl`) для `PrismProvider` и его базовых хуков, `@omnitron-dev/prism/ui` для легковесных примитивов MUI v9 и `PrismDatePicker`, `@omnitron-dev/prism/layouts` для композиции макетов, `@omnitron-dev/prism/state` для хранилищ состояния, `@omnitron-dev/prism/netron` для RPC и защитников авторизации, а также независимые от серверной среды `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, если нужно избежать зависимостей клиентского UI. Корневой реэкспортный модуль остаётся совместимым, однако выборочный импорт даёт потребителю более точный контроль над графом зависимостей.

## Смотрите также {#see-also}

- [Блоки](./blocks.md) — полностраничные композиции, собранные из компонентов
- [Макеты](./layouts.md) — компоненты каркаса приложения
- [Формы](./forms.md) — `<Field>` и формы, управляемые схемами
- [Каталог хуков](./hooks-catalog.md) — все 55 хуков React
- [Тема](./theme.md) — цвета, типографика, тёмный режим
