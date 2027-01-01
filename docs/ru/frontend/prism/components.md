---
sidebar_position: 2
id: "ru/frontend/prism/components"
slug: "/ru/docs/frontend/prism/components"
title: "Каталог компонентов"
description: "Покомпонентный справочник по виджетам в Prism."
locale: "ru"
canonicalId: "frontend/prism/components"
canonicalSha256: "c3d61a3f242be50a"
---

# Каталог компонентов {#components-catalog}

Выберите задачу, попробуйте пример и откройте **Source code**, чтобы изучить TypeScript-код.
Справочник остаётся доступным даже при отключённом JavaScript.

| Задача | Раздел |
| --- | --- |
| Объяснить ошибку или показать прогресс | [Статус и обратная связь](#status--feedback) |
| Предложить перезагрузку без потери черновика | [Уведомления об обновлениях](#update-notices) |
| Отобразить записи | [Отображение данных](#data-display) |
| Переключаться между экранами | [Навигация](#navigation) |
| Собрать ввод пользователя | [Формы](#input--form) |
| Организовать страницу | [Утилиты компоновки](#layout--utility) или [макеты страниц](./layouts.md) |
| Собрать рабочее пространство для документов | [Макет документов](#doclayout) или [исследовательские рабочие пространства](./research.md) |

Используйте [блоки](./blocks.md) для готовых секций экрана.
Перед интеграцией компонента проверьте [импорты](#per-component-subpaths) и [поведение клавиатуры](#accessibility--across-the-catalog).

## Статус и обратная связь {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Этот пример начинается в валидном состоянии. Выберите **Show validation error**, чтобы изучить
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

| Проп | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Определяет иконку и цвет |
| `title` | `ReactNode` | — | Жирная верхняя строка |
| `onClose` | `() => void` | — | Отрисовывает кнопку закрытия |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Визуальная выразительность |
| `icon` | `ReactNode \| false` | (вычисляется) | Переопределение (или `false`, чтобы скрыть) |
| `closable` | `boolean` | `false` | Показать кнопку закрытия |

**`<FormAlert>`** — это каноническая поверхность для **встроенных** ошибок
форм: всплывающие уведомления (toast/snackbar) зарезервированы для кратковременных фоновых
событий. По умолчанию используется `severity="error"`; передавайте сообщение через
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

Сохраняйте редактор смонтированным, когда поступает новая сборка. Создайте один монитор на
приложение и отрисуйте его уведомление над маршрутизатором. Функция чтения принадлежит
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

Приведённая выше функция чтения сравнивает только идентификаторы сборок. Для технического обслуживания используйте доверенную
конечную точку состояния, которая явно разрешает или завершает удержание. Решите, как
отображать каждое состояние, прежде чем включать блокирующий ответ.

| Снимок | Что видит пользователь | Когда меняется |
| --- | --- | --- |
| `current` | Уведомления нет | Также является начальным серверным снимком до первого чтения. |
| `scheduled` | Неблокирующее объявление | Необязательный параметр `checkAt` в миллисекундах эпохи запрашивает повторное чтение. Наступление этого времени не может запустить удержание. |
| `holding` | Модальное окно с обязательным `title` | Подтверждённый статус или вызов `updates.hold(data)` после аутентифицированного отказа по причине обслуживания. |
| `unconfirmed` | Блокирующее уведомление остаётся открытым | Чтение не удалось или связь была потеряна во время удержания. Предложите `updates.refresh()`. |
| `available` / `load-error` | Неблокирующее уведомление с предоставленным вами действием | Другая сборка или ошибка предзагрузки Vite. Сама по себе ошибка ресурса не доказывает наличие обновления. |

`useUpdateMonitor` запускает и освобождает наблюдатель вместе со своим компонентом.
Интервалы по умолчанию составляют 60 секунд в обычном режиме и 5 секунд в состоянии блокировки.
Тайм-аут чтения — 5 секунд. Скрытые или офлайн-вкладки прекращают опрос и
выполняют повторную проверку при возвращении. Одна лишь ошибка чтения не может снять удержание. Держите
форму смонтированной за модальным окном. Клавиша Escape и клики по фону не могут
его закрыть. Монитор никогда не перезагружает вкладку и не повторяет операцию пользователя.
Чтобы инициализировать монитор в раннем модуле начальной загрузки или в серверно-нейтральном коде
без подключения React или MUI, импортируйте `createUpdateMonitor` (и его типы
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
из `@omnitron-dev/prism/update-monitor` — он экспортирует точно такую же фабрику,
что и `@omnitron-dev/prism/components/alert`, оставляя `useUpdateMonitor` и
`UpdateNotice` внутри UI-точки входа.
Узнайте, как [Console обрабатывает сбойный маршрут](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` также экспортирует `<NotificationCenter>` —
доступный с клавиатуры диалог уведомлений, используемый в Console и совместных
исследовательских рабочих пространствах. Открытие диалога никогда не отмечает элементы прочитанными автоматически;
хост-приложение передаёт авторизованные постраничные `items: NotificationCenterItem[]`,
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

Кратковременные глобальные уведомления. `<PrismProvider>` **не** монтирует
контейнер для snackbar автоматически — оберните приложение в `<SnackbarProvider>` (из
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

| Проп | Тип | По умолчанию |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (мс) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (`SnackbarOrigin` из MUI) | — |
| `key` | `string \| number` | — |

`useSnackbar()` также предоставляет сокращённые методы `success` / `error` / `warning` /
`info` / `close`. Настройте `defaultDuration`, `defaultPosition`,
`maxSnackbars` и `sx` на `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ru" />

`<ConfirmDialog>` — это управляемый компонент: передайте `open` /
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

`onConfirm` может быть асинхронным — передайте `loading`, чтобы показывать индикатор загрузки
во время его выполнения. Также экспортируется пресет `<DeleteDialog>`. Передайте
`mobileSheet` (по умолчанию `false`) в `<ConfirmDialog>` или `<DeleteDialog>` — либо
примените экспортируемый хелпер `mobileDialogSheetSx` из
`@omnitron-dev/prism/components/confirm-dialog` к пользовательскому MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>`, — чтобы отображать нижнюю шторку
на ширине ниже `sm` (высотой до `90dvh`, с учётом safe-area и `env(keyboard-inset-height)`,
прокручиваемым содержимым и переносящимися действиями), не меняя поведение на десктопе, в режиме `fullScreen`
и при `scroll="body"`.

Для длительных операционных проверок, где заголовок и кнопки принятия решений должны оставаться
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

Не передавайте `onClose`, пока проверку нельзя безопасно закрыть; после закрытия фокус возвращается на
триггер с помощью `useOverlayFocusReturn`.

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

Полноэкранная полоса загрузки — типичное применение в качестве fallback для Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Передайте `portal`, чтобы отрисовывать через портал, или переопределите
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
отдельные экспорты `<CardSkeleton>` и `<TableSkeleton>`.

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

Оба пропа `illustration` и `icon` принимают `ReactNode` (встроенных
именованных иллюстраций нет). `icon` отрисовывается внутри
круглой цветной обёртки; `illustration` отрисовывается как есть.
Доступны готовые варианты `SearchEmptyContent` и `LoadingEmptyContent`.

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
обработчиков событий — они попадают в глобальные обработчики ошибок `window`.
Не передавайте `fallback`, чтобы использовать встроенный экран ошибки (с подробностями
стека в режиме разработки).

Разместите предохранитель маршрута вокруг outlet и держите постоянные редакторы
за его пределами. Если новое значение `resetKeys` вызывает сбой, предохранитель
показывает fallback один раз. Последующее изменение ключей сбрасывает
уже отображаемый fallback. Это предотвращает повторную попытку загрузки сбойного маршрута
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

Линейный и круговой варианты; определённый и неопределённый
режимы. (Единого экспорта `<Progress>` нет — выбирайте
конкретный компонент.)

`CountdownRing` ведёт обратный отсчёт до **конечного срока** (`Date` или строка
ISO), а не заданной длительности: он переживает повторное монтирование и
перевод вкладки в фон, с чем таймер длительности не справляется.
`totalMs` служит лишь знаменателем для заполненной доли — если его не
указывать, кольцо начинается полностью заполненным. Оно переключается на `warningColor` ниже
`warningThresholdMs` и на `expiredColor` после наступления срока.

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

`StatCard` принимает обязательные пропсы `label` и `value`, а также `change` (процент, отображаемый с указанием направления изменения), `icon`, `color`, `subtitle` и `loading`. Компонент расширяет `Omit<CardProps, 'children'>`, поэтому `title` остаётся допустимым пропсом, унаследованным от `Card`, однако он задаёт *заголовок карточки*, а не сам показатель. Плитка с пропсами `title` и `total` отобразит заголовок с пустым показателем под ним, из-за чего ошибочная пара пропсов при беглом взгляде не выглядит сломанной. На узких контейнерах `StatCard` использует встроенный container query (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'` при наличии `icon`): текстовая колонка корректно переносится (`minWidth: 0`, `overflowWrap: 'anywhere'`), скелетоны загрузки ограничиваются шириной `maxWidth: '100%'`, а декоративная обёртка `icon` (`aria-hidden="true"`) автоматически скрывается при ширине менее `10rem`.

| Проп | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Визуальный вес |
| `title` | `ReactNode` | — | Заголовок шапки карточки |
| `subheader` | `ReactNode` | — | Подзаголовок шапки карточки |
| `headerAction` | `ReactNode` | — | Слот в правом верхнем углу шапки |
| `actions` | `ReactNode` | — | Строка действий в нижней части карточки |
| `disablePadding` | `boolean` | `false` | Отключить внутренние отступы содержимого |

`Card` расширяет `Card` из MUI, поэтому пропсы MUI (`onClick`, `elevation`, `sx`, …) передаются напрямую. Также экспортируются `CardSection` и `StatCard`. Карточки обычно располагают внутри `<Grid>` — сам `<Card>` не отвечает за раскладку.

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
| `src` | `string` | — | URL изображения; при отсутствии или ошибке используются инициалы |
| `name` | `string` | — | Используется для инициалов и текста `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Точка-индикатор статуса |
| `badge` | `ReactNode` | — | Угловой бейдж (например, счётчик) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Резервное отображение **детерминировано** — одно и то же имя всегда даёт один и тот же цвет и инициалы, поэтому пользователей легко различать визуально даже без фотографий.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ru" />

`<Badge>` оборачивает `Badge` из MUI (используйте `badgeContent` / `variant="dot"`). Для наложенного счётчика удобнее вспомогательный компонент `<CountBadge>` (с `count` / `max`); `<StatusDot>` отображает отдельную точку статуса:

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

Низкоуровневая таблица. Для большинства таблиц в приложениях лучше использовать [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) или `<AdminDataTable>` (реэкспортируется из `components/admin-filters`), которые добавляют фильтрацию, сортировку, пагинацию и действия со строками.

`<Table>` управляется через конфигурацию — передайте `columns` и `data` (это не композиция из `<TableRow>` / `<TableCell>` в стиле MUI):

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

Начиная с Prism 0.4.13, задайте `rowHeader: true` для столбца, идентифицирующего каждую запись. Его ячейки становятся нативными заголовками строк, чтобы программа чтения с экрана могла определять запись при чтении показателя в другом столбце. Компонент также поддерживает пропсы `selectable`, `sortable`, `paginated`, `rowGroup` (`{ key, label, header, collapsed? }` — отображает по одному подписанному `<tbody>` для каждой группы на текущей странице с невыделяемыми строками `data-group-header`, которые пропускаются при навигации стрелками в `TableViewport` и исключаются из подсчёта пагинации при сохранении исходных индексов страницы в колбэках строк) и `loading` (см. `TableProps`). И `Table`, и `AdminDataTable` используют ограниченный по размерам и фокусируемый с клавиатуры `TableViewport` с локализуемым `scrollLabel`. Пагинация остаётся за пределами области прокрутки и подстраивается под ширину контейнера; `maxHeight` ограничивает область строк. Закреплённые ячейки заголовка используют непрозрачную поверхность темы. Строки с `onRowClick` реагируют на Enter и пробел, когда фокус находится на самой строке; события клавиатуры от вложенных элементов управления сохраняют своё исходное поведение.

Используйте `TableColumn.minWidth` или `sx` таблицы, чтобы столбцы оставались читаемыми. `AdminDataTable` принимает `minWidth` для таблицы и `ColumnDef.minWidth` для отдельных столбцов. Для составной таблицы MUI переиспользуйте этот же viewport напрямую:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Оставляйте пагинацию за пределами `TableViewport`. Он предоставляет область прокрутки, а не данные строк, сортировку или вторую реализацию пагинации.

Для числовых сравнений в общем диапазоне, где пользователям программ чтения с экрана и зрячим пользователям нужны точные значения наряду с визуальными маркерами, `@omnitron-dev/prism/components/table` (также реэкспортируется из `@omnitron-dev/prism/components` и корня пакета) экспортирует `ComparisonScale` (вместе с `ComparisonScaleProps` и `ComparisonScaleRow`):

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

`ComparisonScale` рендерит нативный `<table>` с заголовками строк, декоративной SVG-дорожкой точечной диаграммы (`aria-hidden="true"`) и значениями в `<bdi>`. Каждая строка использует одну из четырёх различных форм маркера (`'circle' | 'square' | 'diamond' | 'triangle'`); `0` отображается в начале диапазона, `null` выводит `missingLabel` (по умолчанию `'—'`) без маркера, а недопустимые границы, дублирующиеся идентификаторы, неподдерживаемые формы или значения вне диапазона выбрасывают `RangeError`.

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

`useChart` объединяет ваши переопределения с настройками темы Prism по умолчанию (цвета, линии сетки, всплывающие подсказки, шрифты). Всегда используйте его вместо передачи сырых опций ApexCharts — это сохраняет единое оформление.

Отдельная точка входа `components/chart` не включает графики в основной реэкспорт компонентов приложения. Библиотека построения графиков загружается лениво. Числовые значения высоты резервируют место под график на время загрузки; обёртка может сжиматься внутри рабочих областей flex и grid. Всплывающие подсказки и легенды наследуют активную тему, включая пользовательские префиксы CSS-переменных. Настройка `prefers-reduced-motion` отключает анимацию, даже если вызывающий код её включает.

Для эксплуатационных временных рядов используйте прямые линии, явные единицы измерения и метки локального или UTC-времени. `ChartSeries` принимает `Array<number | null>`, `number[][]`, `Array<{ x: string | number; y: number | null }>` и `Array<{ x: string | number; y: [number, number] | null }>` (для интервалов `rangeBar` и `rangeArea`, тогда как `number[]` верхнего уровня остаётся числовым массивом для круговых и кольцевых диаграмм). Для пропущенных значений используйте `null` (`y: null`); не подставляйте ноль и не соединяйте длинные разрывы. Указывайте доступное имя (`role="img"`, `aria-label`) и табличную альтернативу, когда важны точные значения. Элементы управления выбором должны быть обычными кнопками с поддержкой клавиатуры за пределами изображения. `ChartLegends` переносит длинные метки.

Поддерживаемые значения `type`: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (Типа `column` нет — используйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="ru" />

Слайды передаются как **дочерние элементы** (`children`), а не через проп-массив `slides`:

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

Управляйте состоянием открытия и индекса с помощью `useLightbox`, затем передайте `getLightboxProps()` через spread в `<Lightbox>` (который принимает массив `slides`). Пропа `controller` нет:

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

Навигация с клавиатуры (стрелки, Esc), управление масштабом, миниатюры, счётчик, опциональные кнопки скачивания и отправки.

### Выбор точки на карте {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="ru" />

Выберите точку на локальном слое GeoJSON, переместите карту или сбросьте выбор. Пример работает со встроенным воркером карты и собственными данными.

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

Добавляет: контейнер с заданным соотношением сторон через `ratio` (без сдвига макета), резервное отображение при ошибке (URL `fallbackSrc` или `ReactNode` в `fallback`), `overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, который отображается даже при показе `fallback` или при пустых `src`/`srcSet`), ленивую загрузку по умолчанию (отключается через `disableLazy`) и опциональный `placeholder` на время загрузки. (Проп называется `ratio` — не `aspectRatio`.) Обновления источника (`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`) увеличивают внутренний счётчик поколения рендера, который синхронно перемонтирует базовый `<img>` и игнорирует устаревшие колбэки `onLoad`/`onError` от вытесненных запросов, предотвращая мелькание старых пикселей при быстрых переходах `A → B → A`.

Для интерактивных поверхностей загрузки или смены аватара или баннера импортируйте `<ImageAction>` (наряду с `Image` и `ImageWithDefault`) из `@omnitron-dev/prism/components/image`:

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

`ImageAction` оборачивает `<Image>` в один доступный компонент `ButtonBase` с центрированной иконкой `CameraIcon` (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`, `aria-controls`/`aria-describedby`/`aria-haspopup`); любое действие удаления размещайте как соседнюю кнопку, а не вкладывайте интерактивные элементы внутрь него.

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

Каждый тег имеет вид `{ id, name, slug, postCount, … }`; облако масштабирует теги пропорционально `postCount`. `variant="list"` вместо этого отображает ранжированный список. `onTagClick` получает полный объект тега.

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
| `heading` | `string` | — | Заголовок страницы над навигационной цепочкой |
| `activeLast` | `boolean` | `false` | Оставить последний элемент кликабельным |
| `backHref` | `string` | — | Отображает стрелку «назад» перед заголовком |
| `action` | `ReactNode` | — | Слот действий с правой стороны |
| `linkComponent` | `ElementType` | — | Компонент `Link` роутера для клиентской навигации |

Передайте `linkComponent` (например, `Link` из react-router), чтобы ссылки навигационной цепочки оставались клиентскими. Укажите для родительских элементов реальные адреса, а текущую страницу оставьте без `href`. Текущая страница объявляется с помощью `aria-current="page"`. Ссылка возврата, элементы навигационной цепочки и свёрнутые ссылки переполнения обеспечивают размер интерактивной цели не менее `24 × 24` px. Этот сайт включает исправление Prism, которое сохраняет читаемость обоих уровней в активной теме до гидратации.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ru" />

Выпадающее меню. Используется в паре с `<IconButton>` или любым триггером:

Компонент `<Menu>` управляется конфигурацией — передайте `items` (массив `MenuItemDef[]`) и управляйте состоянием открытия/привязки с помощью хука `useMenu`. Дочерних компонентов `<MenuItem>` / `<MenuDivider>` нет:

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
управляется конфигурацией — передайте массив `data` (дочернего компонента `<MegaMenuColumn>`
нет). Используйте `MegaMenu` (автовыбор) или явные варианты
`MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Компактные карточки для навигационных разделов. `<NavCard>` выполняет переход через
`to` + `linkComponent` (не `href`); `icon` имеет тип `ReactNode`.
`<NavCardGrid>` автоматически переносит элементы по ширине на основе `minTileWidth` (а не фиксированного
числа `columns`):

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

Конструктор навигации боковой панели. `<DashboardLayout>` использует его
внутри себя; вы можете применять его самостоятельно:

Управляется свойством `data` — массивом секций, каждая из которых содержит
необязательный `subheader` и массив `items` (активное состояние
определяется из роутера автоматически):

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

Явные варианты макета — `NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="ru" />

Индикатор загрузки в верхней части страницы — отображается при переходах между маршрутами. Передайте
ему текущий `pathname` (и при необходимости `search`) из
роутера; индикатор завершается, когда они изменяются:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

Параметр `delay` (по умолчанию 100 мс) предотвращает мерцание при быстрых переходах.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="ru" />

Компонент `<Stepper>` управляется конфигурацией — передайте массив `steps` (отдельного
компонента `<Step>` нет):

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

По умолчанию ориентирован горизонтально; для бокового пошагового индикатора передайте `orientation="vertical"`.
`StepperActions` + `useStepper` обеспечивают привязку перехода вперёд, назад и сброса.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ru" />

Отдельного компонента `<Tab>` нет. Либо передайте массив `tabs`
со структурой `{ value, label, content }`, либо скомпонуйте дочерние элементы `<TabPanel>`
— `<Tabs>` построит панель вкладок из `value` / `label` каждой панели
и отрендерит активную. Обработчик `onChange`
получает новое значение напрямую.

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

Хук `useTabs` управляет состоянием активного значения, если вам
нужно работать с ним вне компонента.

Неконтролируемые вкладки выбирают доступный элемент. Если все элементы отключены, активная панель
отсутствует. Контролируемые вкладки, у которых `value` отсутствует или отключено, также оставляют все
встроенные панели неактивными. Для предпросмотра только для чтения или представления, ожидающего гидратации, храните
выбор в контролируемом состоянии `value` и `onChange`, отображая исходное содержимое вне отключённой полосы вкладок (или через внешний `panelId`); последующее включение вкладок активирует этот выбор. Передайте `panelId` в `TabItem`, чтобы связать вкладку с внешней панелью, если
`content` опущен, и задайте `compactBelow` (`Breakpoint | number`), чтобы измерять
flex-слот панели вкладок (за исключением `action`) с помощью `ResizeObserver` и переключаться
на `NativeSelect` ниже порога — с корректной передачей фокуса при смене
режима, сохранением выбора без вызова `onChange` и переключением ролей панелей
на `role="region"` (закрываемые вкладки остаются вкладками при любой ширине).

Для вкладок с возможностью индивидуального закрытия задайте `closable: true` для каждого элемента и передайте
`onClose(value)`. Значок закрытия является частью этой вкладки, а клавиша **Delete** запрашивает
закрытие, когда вкладка находится в фокусе. Нажатие на закрытие не делает неактивную вкладку выбранной.
Свойство `closeDisabled` приостанавливает закрытие, сохраняя возможность выбора;
`closeLabel` задаёт локализованное доступное имя. Те же параметры работают и для
дочерних элементов `TabPanel`. Закрытие — это запрос: вызывающая сторона отвечает за подтверждение и
удаление, а также за выбор вкладки в контролируемом режиме. После удаления фокус переходит на следующую доступную
вкладку либо на предыдущую при закрытии последней. Когда все вкладки
удалены, вызывающая сторона должна перевести фокус на элемент управления созданием или другое логичное
следующее действие. По умолчанию вкладки остаются незакрываемыми.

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

Оберните содержимое в `<ScrollSpyProvider>`, отметьте каждую отслеживаемую область
с помощью `<ScrollSpySection id="…">` и получайте текущую видимую секцию
из хука `useScrollSpy()` (`activeId`) для управления собственной
навигацией. Универсального навигационного виджета `<ScrollSpy items={…}>` нет:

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

Отслеживает, какая секция находится в области видимости, через `activeId`. Используется на страницах
документации.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ru" />

Прокручивает окно обратно наверх при каждом изменении маршрута —
передайте текущий `pathname` из роутера:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Этот компонент сбрасывает прокрутку при навигации — это не плавающая
кнопка «наверх». Для неё используйте хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="ru" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кроссбраузерная стилизация нативной прокрутки. При использовании точного указателя ползунок
прозрачен в состоянии покоя и появляется при наведении на контейнер или при клавиатурном фокусе внутри него.
Видимость не изменяет размер области прокрутки. Сенсорный ввод и режим принудительных цветов
сохраняют нативные элементы управления видимыми.

По умолчанию `autoHide` имеет значение `true`; задайте `autoHide={false}` для постоянного отображения ползунка.
`hideScrollbar` по-прежнему явно скрывает полосу прокрутки, сохраняя возможность скролла.
Базовый общий CSS обеспечивает такое же поведение для вложенных областей с переполнением.

## Поля ввода и формы {#input--form}

### `Field` (пространство имён: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="ru" />

`Field` — это **пространство имён** для полей ввода, интегрированных с `react-hook-form`: вы используете `<Field.Text>`, `<Field.Select>`, `<Field.Number>` и т. д., а не единый полиморфный элемент `<Field>`. Каждое поле считывает состояние из окружающего `FormProvider` из `react-hook-form` по атрибуту `name`:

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

Каждое текстовое поле расширяет свойства `TextField` из MUI следующими параметрами:

| Свойство | Тип | Примечания |
| ---- | ---- | ----- |
| `name` | `string` | Сопоставляется с полем `react-hook-form` (обязательно) |
| `rules` | `RegisterOptions` | Правила валидации `react-hook-form` для отдельного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Унаследованы от `TextField` из MUI |

Если обернуть форму в [`<SchemaProvider>`](./forms.md), сообщения из схемы Zod автоматически передаются в поля (с учётом i18n); `rules` переопределяет их для конкретного поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ru" />

Небольшой индикатор статуса или категории (не HTML-тег `<label>` для формы). Используйте `color` + `variant` для статусных бейджей; `StatusLabel` и `BooleanLabel` — это готовые пресеты:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Изолированная точка входа — `@omnitron-dev/prism/components/label`. Доступны варианты `soft` (по умолчанию), `filled`, `outlined` и `inverted`. Цветные метки `soft` вычисляют контрастность относительно своей полупрозрачной заливки, наложенной на поверхность `paper` текущей темы, а не только относительно цвета `paper`. Они подбирают тон с контрастностью не менее 4.5:1 для мелкого текста, при необходимости используя расширенную тональную шкалу Prism. Это также корректно работает для пресетов с инвертированными тональными ролями в тёмной теме. Вариант `inverted` для сравнения использует свою белую поверхность.

Цвета остаются привязанными к CSS-переменным темы и пользовательскому префиксу. Обычные палитры MUI без подходящего тона или фирменные цвета, которые могут быть вычислены только браузером, откатываются к семантическому цвету текста. Параметр `sx` позволяет переопределить оформление; при изменении цвета поверхности или текста обязательно проверяйте итоговую контрастность. Сохраняйте текстовое обозначение состояния рядом с цветом и используйте читаемые размеры шрифта внутри масштабируемых визуализаций.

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

Когда `debounce > 0`, обработчик `onChange` срабатывает через указанное количество миллисекунд после того, как пользователь перестал печатать (он получает исходную строку) — это избавляет вас от необходимости подключать `useDebounce` в каждом месте вызова. Кнопка очистки встроена. Атрибут `aria-label` задаёт имя поля независимо от его плейсхолдера; `clearTooltip` задаёт подсказку для кнопки очистки.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ru" />

`<DateRangePicker>` — это диалоговое окно, управляемое хуком `useDateRangePicker`: просто передайте в него возвращаемый объект хука через spread (даты представлены значениями Day.js):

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

Свойство `variant` принимает значение `'input'` (по умолчанию) или `'calendar'`; передайте `translations` для локализации диалога (включая `loading`, `loadError` и `retry` для подгружаемого по требованию бандла `@mui/x-date-pickers`, который загружается при первом открытии диалога — клавиша Escape и кнопка отмены остаются активными во время загрузки, кнопка применения ждёт загрузки и валидации полей, а при ошибке загрузки отображается баннер с `role="alert"` и кнопкой повтора). Также экспортируется `<DateRangeInput>` — встроенная форма с двумя полями, открывающая диалог по нажатию Enter или пробела и синхронизирующая внешние обновления `startDate`/`endDate` даже во время загрузки.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ru" />

Предназначен для ввода длительности (TTL, таймауты). Значение представляет собой длительность **в секундах** (`null` = постоянно/бессрочно):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` получает значение `number | null` (в секундах). Передайте `labels` для локализации названий единиц измерения.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ru" />

Выпадающий список стран по стандарту ISO 3166 с флагами и поиском. Компонент **не содержит встроенных ресурсов** — потребитель сам передаёт список `options` (и опционально функцию `getFlagSrc`); Prism не включает данные о странах в бандл:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

В качестве значения и аргумента изменения используется код ISO 3166-1 alpha-2 в нижнем регистре.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ru" />

Текстовый редактор форматированного текста (rich-text) на базе TipTap и рендерер только для чтения. Свойство `toolbar` принимает **пресет** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) либо явную конфигурацию `{ items: [...] }`, а не просто массив:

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

Изменения передаются синхронно при транзакции редактора; ресурсоёмкое сохранение или предпросмотр следует откладывать с помощью debounce на стороне хоста, а не в основном черновике. Отключённые элементы панели инструментов передают `disabled` напрямую в `ButtonBase`, благодаря чему недоступные команды пропускаются при навигации клавишей Tab и не могут быть активированы; `useToolbarState` вычисляет `canUndo` и `canRedo` независимо, поэтому пустой стек отмены никогда не блокирует повтор действия.

Для уменьшения размера бандла на маршрутах, где не требуется подсветка синтаксиса или редактирование:

- Импортируйте `Editor` из `@omnitron-dev/prism/components/editor/plain`, чтобы получить те же пресеты панели инструментов и обычные редактируемые блоки кода (с сохранением атрибута языка блока кода) без включения грамматик `lowlight` и выбора языка.
- Импортируйте `TipTapRenderer` и `registerTipTapNode` из `@omnitron-dev/prism/components/tiptap-renderer` для отображения только для чтения без подключения зависимостей редактора.

Формат хранения — JSON-документ TipTap: он переносим между режимами редактирования и просмотра, индексируется для полнотекстового поиска и безопаснее сырого HTML. (Обратите внимание: экспортируется `TipTapRenderer` с заглавной буквой T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ru" />

Используйте выделенную точку входа для отображения сохранённых документов TipTap, Markdown или HTML. Импортируйте таблицу стилей один раз в точке входа приложения, если контент содержит код с подсветкой синтаксиса. Рендерер сам выбирает формат на основе переданного содержимого.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Свойства: `content`, `compact`, `className`, `sx`, `markdownComponents` и `routerLinkComponent` (передайте `Link` из вашего маршрутизатора, чтобы внутренние переходы оставались на стороне клиента).

При рендеринге Markdown и очищенного HTML без грамматик подсветки синтаксиса импортируйте `MarkdownView` (вместе с `MarkdownProps`) из `@omnitron-dev/prism/components/markdown-view` — он выполняет цепочку `rehypeRaw` → `rehypeSanitize` → пользовательские `rehypePlugins`, поддерживает `embeddedMedia="text"` и опциональный параметр `math` (лениво подгружающий KaTeX вместе с `@omnitron-dev/prism/components/research/styles.css` для `$...$`, `$$...$$`, `\(...\)`, `\[...\]` и блоков с метками `math`/`latex`/`tex`, защищая денежные значения вроде `\$5` и копируя чистый TeX в буфер обмена), но исключает `rehype-highlight` (компонент `Markdown` в `content-renderer` оборачивает `MarkdownView`, добавляя подсветку синтаксиса, и разделяет тот же параметр `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ru" />

Палитра команд в стиле `Cmd+K`. Она самостоятельно управляет состоянием открытия через `triggerKey` (по умолчанию `'k'` + системная клавиша-модификатор) — достаточно передать `actions`:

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

Каждое действие имеет структуру `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`. Поддерживается нечёткий поиск по заголовку и ключевым словам, навигация стрелками и Enter, а также закрытие по Esc. Для управляемого режима передавайте `open` / `onOpenChange`.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ru" />

Панель фильтров над административными таблицами — поддерживаются типы фильтров `search`, `select`, `multi-select`, `date-range`, `boolean` и `number-range`. Состояние централизовано: объявите `filters` (`FilterConfig[]`), храните единый объект `values` и обновляйте его через один обработчик `onChange`:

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

Каждый фильтр описывается как `{ key, type, label, options?, … }`. Модуль также экспортирует `AdminDataTable`, `StatusChip` и `AmountCell` для административных таблиц (либо вы можете импортировать только `AdminDataTable` из `@omnitron-dev/prism/components/admin-filters/admin-data-table` и только `StatusChip` из `@omnitron-dev/prism/components/admin-filters/status-chip`, чтобы не включать всю панель фильтров и набор иконок в чанк маршрута). Передайте `selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) в `AdminDataTable` для локализации чекбоксов выбора строк и объявлений о выделении. (Экспорта `<AdminFilters>` и встроенного сохранения представлений нет.) Элементы управления переносятся в пределах доступной ширины. Фильтр `search` расширяется, чтобы занять свободное пространство; выпадающие списки и диапазоны сжимаются до того, как выйдут за границы контейнера. Используйте не более одного поля поиска с debounce на одну панель инструментов.

Диапазоны дат сохраняют значения в `<key>From` и `<key>To`; числовые диапазоны — в `<key>Min` и `<key>Max`. Обновление диапазона дат передаёт оба конца в одном вызове `onChange`, сохраняя остальные значения фильтров. Передайте `dateRangeTranslations` и `dateRangePickerTranslations` в `<FilterToolbar>`, чтобы локализовать поля ввода `date-range` и всплывающие календари; параметр `placeholder` у отдельного элемента `date-range` переопределяет общий плейсхолдер диапазона дат. Частично заданный диапазон, включая числовой ноль, считается активным и может быть сброшен. Обработчик `onReset` позволяет хост-приложению восстановить собственные значения по умолчанию.

## Макет и утилиты {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="ru" />

Боковая панель — слева, справа, сверху, снизу:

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
- `temporary` (по умолчанию) — перекрывает содержимое, закрывается по клику на затемнение
- `persistent` — сдвигает содержимое
- `permanent` — отображается постоянно

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ru" />

Обёртка для вертикального стека содержимого (единый `gap` между секциями, опциональный `fill`). Она **не** отрисовывает заголовок или навигационную цепочку — скомпонуйте `<Breadcrumbs>` и заголовок над ней либо используйте готовый макет. Для навигационной цепочки используйте отдельный компонент `<Breadcrumbs>` (см. выше):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ru" />

Используйте `DocSidebar` для страниц и `DocSectionNav` для заголовков на текущей странице. Задайте каждой странице стабильный идентификатор и `href`, чтобы её можно было открыть в другой вкладке. Передайте идентификатор текущей страницы в `activeId`. Для раздела, который только группирует темы, передайте `children` и опустите `href`.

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

В статическом макете Lumen компонент `DocSidebar` регистрирует инициализатор для текущей страницы автоматически. Пользовательский указатель может использовать то же поведение. Разместите его корневой элемент **внутри** прокручиваемого `nav` или `aside`. Используйте одинаковые стабильные заголовок и идентификатор первого элемента на сервере и на клиенте.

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

Lumen собирает по одному инициализатору на документ. Он учитывает фокус клавиатуры, целевые фрагменты внутри боковой панели и ручную прокрутку читателя. Серверный хук возвращает пустой объект без собирающего рендерера или при отключении. При отключённых скриптах текущая ссылка остаётся отмеченной и работоспособной.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ru" />

`<Accordion>` управляется через конфигурацию — передайте массив `items` (дочернего компонента `<Accordion.Item>` нет). По умолчанию открывается только одна панель; передайте `multiple`, чтобы разрешить одновременное открытие нескольких панелей:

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

Структура элемента: `{ id, title, subtitle?, content, icon?, disabled? }`. Также экспортируется удобная обёртка `<SimpleAccordion>`: она назначает детерминированные `id` и `aria-controls` на основе `useId()` для `AccordionSummary`, сохраняя любой внешний `id` для прямой ссылки при SSR и гидратации.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ru" />

Модуль `animate` экспортирует `AnimateBorder` — `Box` с анимированной градиентной рамкой — и `MotionLazy` — провайдер, который лениво загружает возможности framer-motion (универсальной обёртки появления `<Animate type="fade-up">` нет):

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

Встраивает SVG и задаёт цвет через CSS-маску (по умолчанию использует `currentColor` — передайте любой цвет CSS, например токен темы через `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Позволяет окрашивать иконки без экспорта отдельных копий для каждого цвета.

### Выдвижная панель настроек — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ru" />

Внутриприкладная панель настроек (режим темы, макет, цветовая палитра). Оберните приложение в `<SettingsProvider>`, смонтируйте `<SettingsDrawer>` один раз и открывайте панель через хук `useSettingsDrawer` — единого компонента `<Settings>` с пропами `open`/`onClose` нет:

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

Состояние хранится в хранилище настроек Prism (`useSettingsStore` из `@omnitron-dev/prism/state`) и сохраняется в localStorage. Передайте `labels` в `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`, `close`, `mode`, `colorMode`, `light`, `dark`, `system`), чтобы локализовать заголовок панели (связан с `aria-labelledby` контейнера paper), элементы управления и названия режимов темы.

### Журнал изменений — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ru" />

Отрисовывает ленту изменений (единого компонента `<Changelog>` нет — скомпонуйте `<ChangelogTimeline>` из дочерних `<ChangelogEntry>`):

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

- **Управление фокусом** — `useFocusTrap` в модальных окнах и выдвижных панелях, `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) при закрытии.
- **Навигация с клавиатуры** — полноценная поддержка для меню, вкладок, пошаговых индикаторов, палитры команд и лайтбокса.
- **Роли ARIA** — корректные атрибуты `role` / `aria-*`.
- **Текст для программ экранного доступа** — стилевой хелпер `srOnly`, `SkipLink` и `announceToScreenReader` (`@omnitron-dev/prism/core`) для кнопок только с иконками и индикаторов состояния.
- **Уменьшение движения** — анимации учитывают `prefers-reduced-motion`.

Кнопки, поля ввода и выпадающие списки наследуют базу доступности MUI v9, которая соответствует стандарту WCAG 2.1 AA из коробки.

## Ссылки ref (React 19) {#refs-react-19}

Каждый компонент prism предоставляет доступ к базовому DOM-элементу через стандартный проп `ref`. React 19 передаёт `ref` напрямую через пропы — здесь **нет обёртки `forwardRef`**, через которую нужно пробрасывать ссылку, и вызывающему коду также не требуется `React.forwardRef`.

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

Компоненты, предоставляющие императивный дескриптор, указывают его тип через поле `ref?: Ref<HandleType>` в интерфейсе своих пропов — такая же эргономика вызова без лишнего шаблонного кода с `useImperativeHandle` на стороне потребителя.

## Пропы слотов MUI v9 {#mui-v9-slot-props}

Для компонентов со слотами (`<TextField>`, `<Select>`, `<Autocomplete>`, …) prism реэкспортирует API `slotProps` из MUI v9. Устаревшие формы `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` всё ещё работают для обратной совместимости, но выводят предупреждение об устаревании в режиме разработки MUI v9 — при работе с каждым потребителем переходите на `slotProps={{ input: { … } }}` и аналогичные конструкции.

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

Такой же переход относится к Tabs (`TabIndicatorProps` → `slotProps.indicator`), Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`) и Autocomplete (`componentsProps` → `slotProps`).

## Импорт компонентов {#per-component-subpaths}

Для перечисленных ниже элементов управления используйте общий индекс компонентов. В [индексе пакета](../../reference/api-index.mdx) приведены отдельные точки входа для более крупных возможностей, таких как карта и исследовательский редактор.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Также экспортируются {#also-exported}

Эти компоненты экспортируются из `@omnitron-dev/prism/components`, но ранее не имели отдельного описания здесь. Они перечислены с реальными сигнатурами вместо выдуманных примеров — раньше не хватало самой информации об их существовании.

### Списки и макет {#lists-and-layout}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Оконный список поверх `@tanstack/react-virtual`. Измеряет строки при монтировании, поэтому **поддерживает переменную высоту** и строка может расширяться без нарушения прокрутки. Сохраняйте `getKey` стабильным и передавайте новый массив `items` при изменении порядка, чтобы кэшированные измерения строк переживали прокрутку и посторонние перерисовки родителя. Задайте `maxHeight`, если высота родителя не ограничена, например внутри Dialog (применяет `contain: 'content'` вместо `'strict'`, чтобы области просмотра с автоматической высотой оставались видимыми). `onEndReached` измеряет реальное расстояние прокрутки относительно `loadMoreThreshold` и срабатывает один раз при достижении порога (и повторно, если дописанный хвост остаётся в пределах диапазона) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Оборачивает каждый прямой дочерний элемент в ячейку сетки |
| `ContentRoot` | styled `div` | Типографский контейнер, в который отрисовывает рендерер содержимого |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навигация по документам](#doclayout) с опциональной компактной боковой полосой |

### Содержимое {#content}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (в `content-renderer`) добавляет подсветку синтаксиса; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) отрисовывает очищенный Markdown + HTML без грамматик подсветки; оба принимают `math` для ленивой загрузки KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Один эмодзи из набора без загрузки всего датасета пикера (отдельный подпуть `@omnitron-dev/prism/components/emoji`; состояние ошибки загрузки Twemoji SVG изолируется для каждого глифа `native`) |
| `FlagIcon` | `{ code, … }` | Флаг страны, используется в `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` с откатом к иконке при ошибке загрузки источника |

### Обратная связь и оверлеи {#feedback-and-overlays}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Уведомление внутри потока страницы, а не у края экрана. Для ошибок форм см. правила в [Формах](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Всплывающее уведомление без провайдера — для областей, над которыми нет `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Всплывающее окно, для которого предназначен `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Перекрывающиеся аватары со счётчиком переполнения |

### Графики {#charts}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Строки легенды, пригодные к использованию отдельно от графика |
| `ChartLoading` | `{ sx, className, type }` | Скелетон в форме графика |

### Внутренние компоненты навигации {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` и `NavSectionMini` составляют публичный API навигации и описаны выше. Составные части, из которых они собраны — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader`, — экспортируются, чтобы проект мог построить структуру навигации, не покрываемую четырьмя готовыми вариантами. Обращайтесь к ним только в таких случаях; готовые варианты уже включают в себя поведение доступности.

### В других разделах {#elsewhere}

Для `Map`, `MapMarker`, `MapPointPicker` и `MapCoverageLayer` есть отдельная страница: [Карты](./maps.md). Поля ввода `Field.*` описаны в разделе [Формы](./forms.md).

## Исследовательские документы {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ru" />

`@omnitron-dev/prism/components/research` добавляет цепочку обработки Markdown с сохранением исходного текста → типизированный документ → React (а также экспортирует самостоятельный компонент `ResearchDiagram` с поддержкой `embeddedMedia?: 'inline' | 'text'`, который допускает строго текстовые блок-схемы до загрузки Mermaid и сохраняет диаграммы на других движках в виде блоков исходного кода). Импортируйте `@omnitron-dev/prism/components/research/styles.css` один раз. Модуль поддерживает GFM, стабильные Unicode-якори заголовков, блоки предупреждений (admonitions), вкладки, KaTeX и строгие диаграммы Mermaid. Функция `parseResearchMarkdown(source, documentId)` возвращает дерево документа, структуру заголовков и диагностические сообщения; атрибуты узлов сохраняют позиции в исходном тексте.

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

Используйте `$...$` / `$$...$$` для формул, блок кода `mermaid` для диаграмм и блок кода `prism` с содержимым `{"type":"quantity","version":1,"props":{"value":3}}` для зарегистрированного виджета. `:::note`, `:::warning` и `:::tabs` с вложенными `:::tab{label="..."}` используют синтаксис директив. Пользовательские виджеты представляют собой обычные React-компоненты на стороне хоста с явной версионированной валидацией свойств. Исходный документ не может импортировать JavaScript, регистрировать компоненты или предоставлять права доступа. Реестры принадлежат каждому документу отдельно, а не глобальному состоянию процесса. `TipTapRenderer` также предоставляет `nodeRenderers` и `inheritRegisteredNodes`; существующие глобальные регистрации поддерживаются по умолчанию, тогда как `ResearchDocument` отключает наследование.

Сырой HTML и неподдерживаемые конструкции остаются инертными и сопровождаются диагностикой по исходному тексту. Неподдерживаемые движки диаграмм сохраняют свой исходный текст; Pintora не интерпретируется как Mermaid. TeX выполняется с отключённым режимом доверия и ограничениями на раскрытие макросов и размер. Исходный текст Mermaid не может изменять конфигурацию рендерера; сформированный SVG очищается и отображается как изолированное SVG-изображение, сохраняя стили разметки без вставки управляемого документом CSS на страницу. Активные элементы и ссылки удаляются; граница изображения в браузере отключает выполнение скриптов и загрузку внешних ресурсов. Смены темы сериализуются. Диаграммы центрируются вплоть до своей естественной ширины и на узких экранах сжимаются до 75% перед появлением горизонтальной прокрутки; пользовательские рендереры могут переиспользовать `diagramMediaStyle(viewBox, fit)` и `useDiagramFontRevision(fontFamily)` из `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"` при отрисовке контента, использующего явные якори заголовков `{#id}`, ссылки на фрагменты с пространством имён и выноски в стиле Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вложенные выноски с дополнительными двоеточиями, буквальные непарные открывающие маркеры, нетронутые блоки кода внутри кода/формул/сырого HTML и выноски сразу после завершённого HTML-комментария или простого парного `<div>`). Для отрисовки недоверенных или приватных сообщений `Markdown` из `@omnitron-dev/prism/components/content-renderer` и `MarkdownView` из `@omnitron-dev/prism/components/markdown-view` поддерживают `embeddedMedia="text"`, отображая описания изображений и сохраняя обычные ссылки кликабельными. Ограничения на исходный текст, AST, блоки и рёбра ограничивают принимаемые входные данные, **но не время выполнения**: Mermaid работает в основном потоке браузера. Виджеты на стороне хоста должны самостоятельно соблюдать политики доступности, ресурсов, сети и разрешений хоста. Данный рендерер отвечает за представление, а не за проверку доказательств или предметную семантику доказательств. Хост отвечает за неизменяемый идентификатор ревизии, проверку дайджеста, авторизацию и публикацию. Неизвестные или сбойные блоки сохраняют исходный текст, а не маскируются под успешно прошедшие проверку.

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

Свойство `initialSource` намеренно является только начальным значением, а не управляемой строкой на каждое нажатие клавиши. Заменяйте React-атрибут `key` при загрузке другой редакции или явном разрешении конфликта. `onChange` получает синхронный неизменяемый снимок `ResearchSnapshot` (`format`, `blocks`, `getSource()`); операция сохранения не ждёт отложенного (debounced) обновления. Сохраняйте возвращаемый Markdown, а не внутренний JSON ProseMirror. Хост отвечает за ревизии, авторизацию, запросы на сохранение, конфликты и совместную работу.

| Свойство | Назначение |
| -------- | ---------- |
| `initialSource` | Начальный Markdown. Для неизменённых блоков сохраняется исходный текст. |
| `onChange` | Снимок транзакции; храните последний снимок в `ref`, чтобы избежать перерисовки всего приложения. |
| `ref` | Методы `getSnapshot()` и `focus()`. |
| `readOnly` | Блокирует как элементы управления, так и редактируемую область. |
| `maxSourceLength` | Ограничение длины исходного текста в кодовых единицах UTF-16, ограниченное глобальным лимитом парсера research. |
| `labels`, `previewLabels` | Элементы управления редактора и общие подписи научного предпросмотра. |
| `widgets` | Явный реестр `ResearchWidgets` с ограниченной областью видимости. |
| `insertions` | Дополнительные рецепты вставки блоков `{ id, label, source, keywords? }`, предоставляемые хостом. |
| `blockControls` | Показывать одну контекстную панель управления блоком (по умолчанию `true`). Команды с клавиатуры остаются доступными, даже если она скрыта. |
| `className`, `sx` | Настройка оформления, совместимая с темой. |

Введите `/` в пустом абзаце, чтобы открыть палитру вставки. Заголовки, списки, списки задач, код, строчные формулы и обычные таблицы GFM имеют редактируемую структуру. Блочные формулы, диаграммы, зарегистрированные виджеты и неподдерживаемый синтаксис сохраняют исходный текст как атомарные блоки с научным предпросмотром и диалогом просмотра/редактирования исходного кода. Контекстная боковая панель предлагает вставку и меню блока на уровне наведённого или выбранного блока. Перетащите маркер для изменения порядка; на сенсорных устройствах используйте меню. Комбинация Ctrl/Command + Alt + Вверх/Вниз перемещает текущий блок без использования указателя. Все три способа используют общие транзакции ProseMirror на основе идентификаторов, отклоняют устаревшие идентификаторы и сохраняют курсор внутри перемещённого абзаца. Каждая дискретная операция с блоком является независимым шагом отмены (undo), отделённым от соседнего ввода текста. Подписи `blockMenu` и `dragBlock` можно локализовать. Для документа монтируется только одна боковая панель; научный контент не дублируется во второе редактируемое DOM-дерево. Редактирование всего документа и исходного текста блока являются явными операциями. Переключение в режим `readOnly` закрывает открытые диалоги редактирования и блокирует команды транзакций. Неподдерживаемые объединения ячеек таблиц и операции, превышающие бюджет, отклоняются, а не выравниваются и не обрезаются молча; если фильтр ProseMirror отклоняет транзакцию редактирования документа, исходного текста блока или ссылки, редактор генерирует событие `source_rejected` и оставляет диалог открытым с сохранением введённых пользователем данных.

Нетронутые блоки сохраняют исходные окончания строк и синтаксис. Отредактированные поддерживаемые блоки сериализуются с экранированием Markdown. Это **не** гарантирует точного побайтового сохранения после каждого редактирования: перенос через буфер обмена HTML может канонизировать обычный Markdown. Атомы формул, непрозрачный научный исходный текст и поддерживаемое форматирование сохраняются. Ссылки в стиле сносок (reference-style), выровненные таблицы и неизвестные конструкции остаются блоками исходного кода вместо деструктивной аппроксимации. Идентификаторы блоков в рамках сессии не являются стабильными идентификаторами публикации или цитирования; храните неизменяемый идентификатор редакции и локаторы исходного текста в модели приложения.

Научный предпросмотр активируется рядом с областью просмотра. React не перерисовывает родительский документ при каждой транзакции; сериализация неизменённых блоков кэшируется по неизменяемому узлу ProseMirror. Тем не менее сериализация и структурная валидация имеют затраты, пропорциональные размеру документа, а React node views также требуют ресурсов. Измеряйте задержку ввода в браузере отдельно от парсинга или сериализации; гарантии редактирования за константное время или работы с документами произвольного размера не предоставляются.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ru" />

Настраиваемая поверхность React Flow для типизированных связей знаний. Модель данных не зависит от координат узлов React Flow. Отношение является полноправным узлом с упорядоченными именованными входными и выходными вхождениями; оно не сводится к несвязанным попарным рёбрам.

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

Компонент не удостоверяет истинность отношения. Хост сам определяет, представляет ли оно цитирование, гипотезу, вывод или другую связь. Повторяющиеся участники в разных ролях сохраняются, а циклы разрешены. Валидация входных данных отклоняет дублирующиеся идентификаторы и висячие ссылки. Идентификаторы сущностей и отношений имеют независимые пространства имён.

| Свойство | Назначение |
| -------- | ---------- |
| `data` | Объект `KnowledgeGraphData` с сущностями и отношениями. |
| `visibleBudget` | Максимальное количество видимых узлов сущностей и отношений; по умолчанию 300. |
| `labels` | Локализованные элементы управления, инструкции и диагностические сообщения. |
| `onSelect` | Выбор сущности или отношения, включая сброс выбора. |
| `layout` | Предоставленные хостом координаты для `KnowledgeProjection`. |
| `onLayoutChange` | Визуальные координаты после перетаскивания; не является семантическим изменением графа. |
| `renderDetails` | Инспектор на стороне хоста для выбранного объекта. |
| `height` | Высота карты, по умолчанию 560px. |
| `edgeLabelGap` | Минимальный зазор в пространстве холста между измеренными метками ролей и узлами; по умолчанию 8. |
| `edgeLabelMaxWidth` | Максимальная ширина метки до переноса строк, в единицах холста; по умолчанию 240. |
| `className`, `sx` | Стилизация и интеграция с темой. |

Доступный для поиска индекс и карта разделяют общий выбор. Кнопка разворачивания открывает доступную полноэкранную рабочую область, диалог которой получает доступное имя из видимого заголовка графа (`aria-labelledby`), сохраняя при этом выбор и раскладку; клавиша Escape или кнопка сворачивания закрывают диалог и возвращают фокус клавиатуры на кнопку разворачивания (`labels.title`, `labels.expand` и `labels.collapse` локализуют эти элементы управления). Доступные с клавиатуры элементы управления индексом и представление в виде списка предоставляют альтернативу пространственной навигации. Ограниченная окрестность допускает отношение только вместе со всеми его конечными узлами. Интерфейс явно сообщает об исключённых отношениях. Крупный граф открывается с индекса, из которого пользователь выбирает окрестность; отсутствие ребра в этом представлении не означает отсутствия связи. Передавайте только авторизованные данные: этот бюджет отображения не является контролем доступа, ограничением хранилища или заменой серверной пагинации. Сетка по умолчанию является детерминированной стартовой раскладкой, а не причинно-следственным упорядочением. Используйте `entityNodeId` и `relationNodeId` при передаче координат.

Метки ролей используют общий измеренный слой размещения. Каждое упорядоченное вхождение сохраняет свой полный текст и идентификатор, включая повторяющихся участников. Prism измеряет отрисованный прямоугольник метки, переносит длинные названия ролей и размещает прямоугольники так, чтобы они не перекрывали другие метки и узлы. Смещённые метки соединяются пунктирной выносной линией с серединой своего пути. Размещение детерминировано для измеренной геометрии; оно не претендует на глобально минимальную раскладку и не кодирует семантический приоритет через положение.

Компонент пересчитывает размещение при изменении путей, текста, шрифтов или размеров узлов. Панорамирование и масштабирование трансформируют одну и ту же геометрию сцены. Кнопка подгонки вида учитывает метки, выходящие за границы узлов; последующие правки сохраняют область просмотра пользователя. Все допущенные рёбра остаются смонтированными, чтобы отсечение по области просмотра не могло незаметно отбросить роли или изменить их размещение. `visibleBudget` по-прежнему ограничивает допущенную проекцию инцидентности. Выберите линию, чтобы изучить её отношение и полный упорядоченный список портов; индекс с поиском остаётся клавиатурной альтернативой. Используйте `useKnowledgeNavigation` из `@omnitron-dev/prism/components/knowledge-graph` для управления вложенной навигацией по окрестностям (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) с сохранением фокуса.

### Выбор движка и область применения {#engine-choices-and-scope}

Научный редактор расширяет существующий стек Tiptap/ProseMirror, позволяя избежать второй несовместимой модели документа. BlockNote предоставляет готовый блочный интерфейс на базе ProseMirror; Lexical предлагает другую модель состояния редактора и систему плагинов; Slate/Plate, Milkdown, Editor.js и Quill задают иные контракты интеграции. Ни один из них не оказывается автоматически быстрее для данной нагрузки. Выбранный путь объединяет принадлежащий хосту дизайн MUI из Prism, сохранение Markdown и научный рендеринг в рамках единого контракта. [Руководство по производительности](https://tiptap.dev/docs/guides/performance) Tiptap легло в основу подписок на транзакции и изолированного рендеринга React.

Для инспектируемых интерактивных диаграмм связей используется React Flow. Его [руководство по производительности](https://reactflow.dev/learn/advanced-use/performance) определяет использование стабильных компонентов узлов, мемоизированных проекций и ограниченных представлений. Рендереры на Canvas или WebGL, такие как Cytoscape или Sigma, остаются возможными вариантами на уровне хоста для агрегированных обзоров после измерения реального масштаба. Текущий компонент не является неограниченным холстом на миллион узлов или движком семантического вывода. Оба компонента поддерживают метки, данные, политики и реестры расширений, принадлежащие приложению; ни один из них не требует конкретного доменного бэкенда.

Исследовательский редактор Prism представляет собой независимо реализованный интерфейс на открытом ядре Tiptap/ProseMirror. Он не включает платный шаблон Tiptap Notion. Стиль блочного взаимодействия не является форматом хранения или моделью доказательства. Совместная работа в реальном времени, устойчивые идентификаторы блоков, офлайн-черновики, доменно-специфичные семантические команды и проверка доказательств требуют явных хост-протоколов и не подразумеваются самими элементами управления блоками. Браузерный приёмочный набор тестов охватывает реальное перетаскивание, перемещение с клавиатуры, узкие тёмные раскладки, доступность и точные сериализованные снимки исходного текста. Отдельный образец ввода текста из 2000 блоков фиксирует тайминги от beforeinput до animation frame; это локальные диагностические измерения, а не полевой показатель INP и не заявление о самом быстром редакторе.

### Дополнительные экспортируемые компоненты {#additional-exported-components}

| Компонент / вспомогательная функция | Точка входа | Назначение |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Селектор эмодзи с поиском (набор данных ~80 kB gz; импортируйте через этот подпуть, чтобы ограничить область загрузки маршрутом) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Рендерер отдельного глифа эмодзи без каталога поиска селектора |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Очищенный рендерер Markdown + HTML без грамматик подсветки синтаксиса (поддерживает `math` для ленивой загрузки KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Изображения с сохранением пропорций и доступные кнопки действий для аватаров/баннеров (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Изолированные поля формы загрузки файлов без селекторов даты/времени и бандлов редактора |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Переиспользуемые стили мобильной нижней панели ниже точки останова `sm` для `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Опциональный вспомогательный стиль чипа для переноса длинных меток без пробелов с сохранением несжимаемых иконок и кнопок удаления |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Автономный блок диаграмм Mermaid с белым списком текстовых блок-схем `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Приоритетное неперекрывающееся размещение подписей на карте вокруг элементов управления MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Структурированное отображение TipTap только для чтения без зависимостей редактора |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Доступная таблица числового сравнения с общим диапазоном и различимыми SVG-фигурами |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Доступная панель пагинации с непрозрачным курсором (`first`, `previous`, `next`, `pending`, `labels`, `status`) с сохранением фокуса |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Независимые от сервера вспомогательные функции точного форматирования десятичных чисел и сумм монет (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Независимая от сервера фабрика монитора обновлений без React и MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Горизонтальная лента элементов с привязкой прокрутки CSS scroll-snap, адаптивным `itemWidth` и стрелками прокрутки, реагирующими на наведение |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Локализованный чип статуса обратного отсчёта с переходом по состояниям `later` → `soon` → `urgent` → `overdue` и всплывающей подсказкой `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Сворачиваемый слот размещения `tile`/`banner`/`compact` с состоянием загрузки, сохраняющим раскладку |
| `useAccordion` | `@omnitron-dev/prism/components` | Вспомогательный хук управляемого/неуправляемого состояния аккордеона |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Императивный триггер предохранителя и вспомогательные функции разбора кадров стека |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Плагин спойлеров Markdown и вспомогательные функции преобразования HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Настраиваемые примитивы и расширения панели инструментов TipTap |

## Опциональный импорт компонентов {#opt-in-component-imports}

Console импортирует свои компоненты через выделенные точки входа пакета. Каждая точка входа содержит как JavaScript, так и объявления типов в публикуемой сборке, благодаря чему приложения могут использовать навигацию, обратную связь и таблицы данных без загрузки карт или визуальных текстовых редакторов.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Независимо можно импортировать следующие группы компонентов:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (а также выделенные подпути таблиц стилей `*/styles.css` для `content-renderer`, `knowledge-graph`, `map`, `research` и `research-editor`).

Используйте `@omnitron-dev/prism/core` (или `@omnitron-dev/prism/core/ltr` для приложений с фиксированным направлением LTR без `stylis-plugin-rtl`) для `PrismProvider` и его основных хуков, `@omnitron-dev/prism/ui` для легковесных примитивов MUI v9 и `PrismDatePicker`, `@omnitron-dev/prism/layouts` для композиции раскладок, `@omnitron-dev/prism/state` для хранилищ состояния, `@omnitron-dev/prism/netron` для RPC и защитников авторизации, а также независимые от сервера `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, если нужно избежать зависимостей клиентского UI. Корневой barrel-файл остаётся совместимым, однако опциональный импорт даёт потребителю более точный контроль над графом зависимостей.

## См. также {#see-also}

- [Блоки](./blocks.md) — полностраничные композиции, собранные из компонентов
- [Раскладки](./layouts.md) — компоненты каркаса интерфейса
- [Формы](./forms.md) — `<Field>` и формы, управляемые схемами
- [Каталог хуков](./hooks-catalog.md) — все 55 хуков React
- [Тема](./theme.md) — цвета, типографика, тёмный режим
