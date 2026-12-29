---
sidebar_position: 2
id: "ru/frontend/prism/components"
slug: "/ru/docs/frontend/prism/components"
title: "Каталог компонентов"
description: "Справочник по отдельным компонентам и виджетам в Prism."
locale: "ru"
canonicalId: "frontend/prism/components"
canonicalSha256: "7872f54437ee52d5"
---

# Каталог компонентов {#components-catalog}

Выберите задачу, попробуйте пример и откройте **Исходный код**, чтобы изучить TypeScript.
Справочник остаётся доступным даже при отключённом JavaScript.

| Задача | Раздел |
| --- | --- |
| Объяснить ошибку или показать прогресс | [Статус и обратная связь](#status--feedback) |
| Предложить перезагрузку без потери черновика | [Уведомления об обновлениях](#update-notices) |
| Отобразить записи | [Отображение данных](#data-display) |
| Переключаться между экранами | [Навигация](#navigation) |
| Собрать ввод пользователя | [Формы](#input--form) |
| Скомпоновать страницу | [Утилиты компоновки](#layout--utility) или [макеты страниц](./layouts.md) |
| Собрать рабочее пространство для документов | [Макет документа](#doclayout) или [исследовательские пространства](./research.md) |

Используйте [блоки](./blocks.md) для готовых секций экрана.
Перед интеграцией компонента проверьте [импорты](#per-component-subpaths) и [поведение с клавиатурой](#accessibility--across-the-catalog).

## Статус и обратная связь {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Этот пример открывается в валидном состоянии. Нажмите **Показать ошибку валидации**, чтобы
посмотреть `FormAlert`; сообщение относится только к этому примеру.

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
| `title` | `ReactNode` | — | Начальная строка полужирным шрифтом |
| `onClose` | `() => void` | — | Отображает кнопку закрытия |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Визуальная выразительность |
| `icon` | `ReactNode \| false` | (вычисляется) | Переопределение (или `false`, чтобы скрыть) |
| `closable` | `boolean` | `false` | Показать кнопку закрытия |

**`<FormAlert>`** — это канонический элемент для **встроенных** ошибок
формы: уведомления toast/snackbar предназначены только для кратковременных фоновых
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

Оставляйте редактор смонтированным, когда поступает новая сборка. Создайте один
монитор на приложение и рендерите его уведомление над маршрутизатором. Функция чтения
принадлежит вашему приложению. В этом примере сервер публикует `{ "version": "…" }`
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

Приведённая выше функция чтения сравнивает только идентификаторы сборок. Для
режима обслуживания используйте доверенную конечную точку статуса, которая явно
санкционирует или завершает удержание. Заранее определите отображение каждого
состояния, прежде чем включать блокирующий ответ.

| Снимок состояния | Что видит пользователь | Когда меняется |
| --- | --- | --- |
| `current` | Уведомления нет | Также является начальным снимком на сервере до первого чтения. |
| `scheduled` | Неблокирующее объявление | Необязательное значение `checkAt` в миллисекундах эпохи Unix запрашивает повторное чтение. Его наступление само по себе не может запустить удержание. |
| `holding` | Модальное окно с обязательным `title` | Подтверждённый статус или вызов `updates.hold(data)` после авторизованного отказа в обслуживании. |
| `unconfirmed` | Блокирующее уведомление остаётся открытым | Сбой чтения или потеря соединения во время удержания. Предложите пользователю `updates.refresh()`. |
| `available` / `load-error` | Неблокирующее уведомление с переданным вами действием | Другая сборка или ошибка предзагрузки Vite. Одна лишь ошибка ресурса не может доказать наличие обновления. |

`useUpdateMonitor` запускает и освобождает наблюдатель вместе со своим компонентом.
Интервалы по умолчанию — 60 секунд в обычном режиме и 5 секунд при блокировке.
Тайм-аут чтения составляет 5 секунд. Скрытые или автономные вкладки прекращают опрос
и выполняют повторную проверку при возврате. Один лишь сбой чтения не может снять
удержание. Держите форму смонтированной за модальным окном. Клавиша Escape и клики
по фону не могут закрыть его. Монитор никогда не перезагружает вкладку и не повторяет
операцию пользователя.
Чтобы инициализировать монитор в раннем модуле начальной загрузки или в серверно-нейтральном
коде без подключения React или MUI, импортируйте `createUpdateMonitor` (и его типы
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
из `@omnitron-dev/prism/update-monitor` — он экспортирует ту же самую фабрику,
что и `@omnitron-dev/prism/components/alert`, сохраняя `useUpdateMonitor` и
`UpdateNotice` внутри UI-точки входа.
Посмотрите, [как Console обрабатывает сбой маршрута](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` также экспортирует `<NotificationCenter>` —
доступный с клавиатуры диалог уведомлений, используемый в Console и совместных
исследовательских пространствах. Открытие диалога никогда не отмечает элементы как
прочитанные автоматически; хост передаёт авторизованные постраничные `items: NotificationCenterItem[]`,
`unreadCount`, состояние фильтра `unreadOnly`, а также коллбэки `onOpenItem`, `onMarkRead` и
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

`useSnackbar()` также предоставляет вспомогательные методы `success` / `error` / `warning` /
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

Для длительных операционных проверок, где заголовок и кнопки принятия решения должны
оставаться видимыми при прокрутке материалов, `@omnitron-dev/prism/components/confirm-dialog`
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

Не передавайте `onClose`, пока проверку нельзя безопасно закрыть; фокус возвращается
к элементу запуска после закрытия через `useOverlayFocusReturn`.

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

Передайте `portal`, чтобы рендерить через портал, или переопределите
индикатор прогресса через `slots.progress` / `slotProps.progress`.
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

И `illustration`, и `icon` принимают `ReactNode` (встроенных именованных
иллюстраций нет). `icon` рендерится внутри круглой цветной обёртки, а
`illustration` выводится как есть. Пресетные варианты —
`SearchEmptyContent` и `LoadingEmptyContent`.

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

Перехватывает синхронные ошибки рендеринга. Не перехватывает асинхронные ошибки и
ошибки обработчиков событий — они передаются глобальным обработчикам ошибок `window`.
Опустите `fallback`, чтобы использовать встроенный экран ошибки (с подробностями стека
в режиме разработки).

Разместите предохранитель маршрута вокруг outlet и держите постоянные редакторы
снаружи него. Если сбой вызвало новое значение `resetKeys`, предохранитель
покажет fallback один раз. Последующее изменение ключей сбрасывает уже
отображённый fallback. Это предотвращает повторную попытку открыть сбойный маршрут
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
режимы. (Единого экспорта `<Progress>` нет — выбирайте конкретный
компонент.)

`CountdownRing` ведёт обратный отсчёт до **крайнего срока** (`Date` или
строка ISO), а не заданной длительности: он корректно переживает повторное
монтирование и переход вкладки в фоновый режим — оба сценария, в которых
таймер длительности даёт сбой. `totalMs` служит лишь знаменателем для
заполненной доли кольца — если его опустить, кольцо начнёт отсчёт полностью
заполненным. При остатке времени ниже `warningThresholdMs` цвет меняется на
`warningColor`, а после наступления крайнего срока — на `expiredColor`.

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
`color`, `subtitle` и `loading`. Он расширяет
`Omit<CardProps, 'children'>`, поэтому `title` является допустимым пропом —
унаследованным от `Card` — но это *заголовок карточки*, а не
показатель статистики. Плитка, которой переданы `title` и `total`, отобразит заголовок с
пустым показателем под ним, поэтому неправильная пара пропов на первый взгляд
не выглядит сломанной. В узких контейнерах `StatCard` использует встроенный
container query (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
при передаче `icon`): колонка с текстом аккуратно переносится (`minWidth: 0`,
`overflowWrap: 'anywhere'`), скелетоны загрузки ограничены шириной `maxWidth: '100%'`, а
декоративная обёртка `icon` (`aria-hidden="true"`) автоматически скрывается при ширине менее
`10rem`.

| Свойство | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Визуальная выразительность |
| `title` | `ReactNode` | — | Заголовок шапки карточки |
| `subheader` | `ReactNode` | — | Подзаголовок шапки карточки |
| `headerAction` | `ReactNode` | — | Слот в правом верхнем углу шапки |
| `actions` | `ReactNode` | — | Строка действий в нижней части |
| `disablePadding` | `boolean` | `false` | Отключить внутренние отступы содержимого |

Card расширяет компонент `Card` из MUI, поэтому пропы MUI (`onClick`, `elevation`,
`sx`, …) передаются напрямую. Также экспортируются `CardSection` и `StatCard`.
Карточки обычно размещаются внутри `<Grid>` — сам `<Card>`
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

| Свойство | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | URL изображения; при отсутствии отображаются инициалы |
| `name` | `string` | — | Используется для инициалов и текста `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Точка индикатора статуса |
| `badge` | `ReactNode` | — | Угловой бейдж (например, счётчик) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Резервное отображение **детерминировано** — одно и то же имя всегда даёт
одинаковые цвет и инициалы, поэтому пользователей легко визуально различать
даже без фотографий.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ru" />

`<Badge>` оборачивает MUI Badge (используйте `badgeContent` / `variant="dot"`).
Для наложения счётчика удобнее вспомогательный компонент `<CountBadge>` (с `count` /
`max`); `<StatusDot>` отображает отдельную точку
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

`<Table>` управляется конфигурацией — передавайте `columns` + `data` (это не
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

Начиная с Prism 0.4.13, задавайте `rowHeader: true` для столбца, который идентифицирует каждую запись. Его ячейки становятся нативными заголовками строк, благодаря чему программа чтения с экрана может определить запись во время чтения показателя в другом столбце.
Компонент также поддерживает пропы `selectable`, `sortable`, `paginated`
и `loading` (см. `TableProps`). И `Table`, и `AdminDataTable` используют
ограниченный по размерам, доступный с клавиатуры `TableViewport` с локализуемым `scrollLabel`.
Пагинация остаётся за пределами области прокрутки и подстраивается под ширину контейнера;
`maxHeight` ограничивает область строк. Закреплённые ячейки заголовка используют непрозрачную поверхность темы.
Строки с `onRowClick` реагируют на Enter и Space, когда фокус находится на самой строке;
клавиатурные события вложенных элементов управления сохраняют своё исходное поведение.

Чтобы столбцы оставались читаемыми, используйте `TableColumn.minWidth` или `sx` таблицы.
`AdminDataTable` принимает `minWidth` для всей таблицы и `ColumnDef.minWidth` для
отдельных столбцов. Для составной таблицы MUI переиспользуйте тот же viewport напрямую:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Оставляйте пагинацию за пределами `TableViewport`. Он обеспечивает только область прокрутки, а не
данные строк, сортировку или вторую реализацию пагинации.

Для числовых сравнений в общем диапазоне, где пользователям программ чтения с экрана и зрячим
читателям нужны точные значения наряду с визуальными маркерами, модуль `@omnitron-dev/prism/components/table`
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

`ComparisonScale` рендерит нативный элемент `<table>` с заголовками строк, декоративной
дорожкой точечного графика SVG (`aria-hidden="true"`) и значениями в `<bdi>`. Каждая строка использует
одну из четырёх различных форм маркера (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` отображается в начале диапазона, `null` отображает `missingLabel` (по умолчанию
`'—'`) без маркера, а некорректные границы, дублирующиеся идентификаторы, неподдерживаемые формы или
значения вне диапазона выбрасывают `RangeError`.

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

`useChart` объединяет ваши переопределения со значениями по умолчанию темы Prism
(цвета, линии сетки, всплывающие подсказки, шрифты). Всегда используйте его
вместо передачи сырых опций ApexCharts — это сохраняет единообразие
оформления.

Отдельная точка входа `components/chart` не включает графики в основной
реэкспорт компонентов приложения. Библиотека построения графиков загружается лениво. Числовые значения высоты резервируют
место под график на время загрузки; обёртка может сжиматься внутри flex/grid-рабочих пространств.
Всплывающие подсказки и легенды наследуют активную тему, включая пользовательские префиксы
CSS-переменных. `prefers-reduced-motion` отключает анимацию, даже если вызывающий код её включает.

Для операционных временных рядов используйте прямые линии, явные единицы измерения и метки
локального или UTC-времени. `ChartSeries` принимает `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` и
`Array<{ x: string | number; y: [number, number] | null }>` (для интервалов `rangeBar` и
`rangeArea`, тогда как верхнеуровневый `number[]` остаётся числовым для круговых и кольцевых
диаграмм `pie`/`donut`). Используйте `null` (`y: null`) для пропущенных отсчётов; не подставляйте ноль и не соединяйте
длинные разрывы. Предоставляйте доступное имя (`role="img"`, `aria-label`) и табличную
альтернативу, когда важны точные значения. Элементы управления выбором должны быть обычными
кнопками с поддержкой клавиатуры за пределами изображения. `ChartLegends` переносит длинные подписи.

Поддерживаемые значения `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Типа `column` нет — используйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="ru" />

Слайды передаются как **children** (а не через проп-массив `slides`):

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
| `spacing` | `number` (пикс.) | — |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="ru" />

Управляйте состоянием открытия и индекса с помощью `useLightbox`, а затем передайте
`getLightboxProps()` через spread в `<Lightbox>` (который принимает массив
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

Навигация с клавиатуры (стрелки, Esc), элементы управления масштабом, миниатюры,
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
резервный контент при ошибке (URL `fallbackSrc` или `ReactNode` в `fallback`),
ленивую загрузку по умолчанию (отключается через `disableLazy`) и
необязательный `placeholder` загрузки. (Проп называется `ratio` — а не
`aspectRatio`.) Обновление источника (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) увеличивает внутреннее поколение рендера, которое синхронно перемонтирует
базовый `<img>` и игнорирует устаревшие колбэки `onLoad`/`onError`
от вытесненных запросов, предотвращая мелькание устаревших пикселей при быстрых переходах `A → B → A`.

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
пропорционален `postCount`. Вариант `variant="list"` вместо этого отображает
ранжированный список. В `onTagClick` передаётся полный объект тега.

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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Цепочка навигационных крошек |
| `heading` | `string` | — | Заголовок страницы над крошками |
| `activeLast` | `boolean` | `false` | Оставить последний элемент кликабельным |
| `backHref` | `string` | — | Показывает стрелку «Назад» перед заголовком |
| `action` | `ReactNode` | — | Слот для действия справа |
| `linkComponent` | `ElementType` | — | Компонент `Link` роутера для клиентской навигации |

Передайте `linkComponent` (например, `Link` из react-router), чтобы навигация по ссылкам в крошках оставалась на стороне клиента. Задайте родительским элементам реальные адреса назначения, а текущую страницу оставьте без `href`. Текущая страница объявляется через `aria-current="page"`. Кнопка «Назад», ссылки крошек и свёрнутые элементы переполнения обеспечивают размер интерактивной области не менее `24 × 24` px. Этот сайт включает исправление Prism, благодаря которому оба уровня остаются читаемыми в активной теме ещё до гидратации.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ru" />

Выпадающее меню. Используется в паре с `<IconButton>` или любым другим триггером:

`<Menu>` управляется конфигурацией — передайте `items` (массив `MenuItemDef[]`), а состоянием открытия и привязки управляйте с помощью хука `useMenu`. Дочерних компонентов `<MenuItem>` и `<MenuDivider>` нет:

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

Многоколоночное выпадающее меню для сайтов с глубокой навигацией. Оно управляется конфигурацией — передайте массив `data` (дочернего компонента `<MegaMenuColumn>` нет). Используйте `MegaMenu` (автоматический режим) или явные варианты `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Компактные карточки для навигационных разделов. `<NavCard>` выполняет переход через `to` + `linkComponent` (а не `href`); `icon` имеет тип `ReactNode`. `<NavCardGrid>` автоматически переносит элементы по ширине `minTileWidth` (без фиксированного числа `columns`):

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

Конструктор навигации для боковой панели. Компонент `<DashboardLayout>` использует его внутри себя; вы также можете применять его самостоятельно:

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

Индикатор загрузки в верхней части страницы — отображается при переходах между маршрутами. Передавайте ему текущее значение `pathname` (и при необходимости `search`) из роутера; индикатор завершает работу, когда они изменяются:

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

По умолчанию отображается горизонтально; передайте `orientation="vertical"` для вертикального пошагового индикатора. `StepperActions` и `useStepper` обеспечивают логику переходов вперёд/назад и сброса.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ru" />

Отдельного компонента `<Tab>` нет. Передайте либо массив `tabs` из объектов `{ value, label, content }`, либо вложите дочерние `<TabPanel>` — `<Tabs>` построит панель вкладок из `value` / `label` каждой панели и отобразит активную. `onChange` получает новое значение напрямую.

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

Неуправляемые вкладки выбирают доступный элемент. Если отключены все элементы, активной панели нет. Для предпросмотра только для чтения или представления, ожидающего гидратации, храните выбранную вкладку в управляемом состоянии `value` и `onChange`. Выбранное содержимое остаётся читаемым, пока `disabled` блокирует ввод; последующее включение вкладок сохранит этот выбор.

Чтобы сделать отдельные вкладки закрываемыми, задайте `closable: true` для нужных элементов и передайте `onClose(value)`. Значок закрытия является частью самой вкладки, а клавиша **Delete** запрашивает закрытие, когда вкладка находится в фокусе. Нажатие на кнопку закрытия не делает неактивную вкладку выбранной. `closeDisabled` приостанавливает возможность закрытия, оставляя выбор доступным; `closeLabel` задаёт локализованное имя для средств доступности. Те же параметры работают и для дочерних `TabPanel`. Закрытие — это запрос: вызывающий код отвечает за подтверждение и удаление, а в управляемом режиме — ещё и за переключение выбора. После удаления фокус переходит на следующую доступную вкладку или на предыдущую при закрытии последней. Когда все вкладки удалены, вызывающему коду следует перевести фокус на элемент создания вкладки или другое логически следующее действие. По умолчанию вкладки остаются незакрываемыми.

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

Оберните содержимое в `<ScrollSpyProvider>`, отметьте каждую отслеживаемую область с помощью `<ScrollSpySection id="…">` и считывайте видимый в области просмотра раздел из хука `useScrollSpy()` (`activeId`), чтобы управлять собственной навигацией. Универсального виджета навигации `<ScrollSpy items={…}>` нет:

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

Отслеживает через `activeId`, какой раздел сейчас находится в области видимости. Используется на страницах документации.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ru" />

Прокручивает окно обратно вверх при каждом изменении маршрута — передайте текущее значение `pathname` из роутера:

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

Кроссбраузерная стилизация нативной прокрутки. При использовании точного указателя бегунок остаётся прозрачным в состоянии покоя и появляется при наведении на контейнер или при клавиатурном фокусе внутри него. Изменение видимости не влияет на размер области прокрутки. При сенсорном вводе и в режиме принудительных цветов нативные элементы управления остаются заметными.

`autoHide` по умолчанию равен `true`; задайте `autoHide={false}`, чтобы бегунок отображался постоянно. `hideScrollbar` по-прежнему явно скрывает полосу прокрутки, сохраняя саму возможность прокрутки. Общие базовые стили CSS обеспечивают такое же поведение для вложенных областей с переполнением.

## Поля ввода и формы {#input--form}

### `Field` (пространство имён: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="ru" />

`Field` — это **пространство имён** элементов ввода, интегрированных с react-hook-form: вы используете `<Field.Text>`, `<Field.Select>`, `<Field.Number>` и т. д., а не единый полиморфный элемент `<Field>`. Каждое поле считывает данные из окружающего `FormProvider` библиотеки react-hook-form по параметру `name`:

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

| Пропс | Тип | Примечания |
| ---- | ---- | ----- |
| `name` | `string` | Связывается с полем react-hook-form (обязательный) |
| `rules` | `RegisterOptions` | Правила валидации react-hook-form для конкретного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Наследуются от `TextField` из MUI |

Когда вы оборачиваете форму в [`<SchemaProvider>`](./forms.md), сообщения из схемы Zod передаются в поля автоматически (с учётом i18n); `rules` переопределяет правила для отдельного поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ru" />

Небольшой индикатор статуса или категории (не HTML-тег `<label>` для форм). Используйте `color` + `variant` для статусных меток; `StatusLabel` и `BooleanLabel` — готовые пресеты:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Изолированная точка входа — `@omnitron-dev/prism/components/label`. Доступны варианты
`soft` (по умолчанию), `filled`, `outlined` и `inverted`. Цветные метки в варианте `soft`
измеряют контрастность относительно своей полупрозрачной заливки, наложенной на поверхность `paper` текущей темы, а не только относительно цвета самой поверхности `paper`. Они подбирают тон с контрастностью не менее 4.5:1 для мелкого текста, при необходимости используя расширенную тональную шкалу Prism. Это также корректно работает для пресетов с инвертированными тональными ролями в тёмной теме. Для варианта `inverted` сравнение выполняется относительно его белой поверхности.

Цвета остаются привязанными к CSS-переменным темы и пользовательскому префиксу. Обычные палитры MUI без подходящего тона или фирменные цвета, которые могут быть вычислены только браузером, откатываются к семантическому цвету текста. Пропс `sx` может переопределять внешний вид; при изменении цвета фона или текста проверяйте итоговую контрастность. Дублируйте цветовой статус текстом и используйте разборчивый размер шрифта внутри масштабируемых визуализаций.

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

Если `debounce > 0`, обработчик `onChange` вызывается через указанное число миллисекунд после того, как пользователь перестаёт печатать (в него передаётся исходная строка) — это избавляет от необходимости подключать `useDebounce` в каждом месте вызова. Кнопка очистки встроена. `aria-label` задаёт доступное имя поля независимо от плейсхолдера, а `clearTooltip` подписывает кнопку очистки.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ru" />

`<DateRangePicker>` — это диалоговое окно, управляемое хуком
`useDateRangePicker`: передайте возвращаемый хуком объект через spread-оператор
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

Пропс `variant` принимает значение `'input'` (по умолчанию) или `'calendar'`; передайте
`translations` для локализации диалога (включая `loading`, `loadError` и
`retry` для бандла `@mui/x-date-pickers`, подгружаемого по требованию при первом открытии диалога: клавиша Escape и кнопка «Отмена» остаются активными во время загрузки, кнопка «Применить» ожидает загрузки и валидации полей, а ошибка загрузки выводит баннер с `role="alert"` и кнопкой повтора). Также экспортируется `<DateRangeInput>` — встроенная форма с двумя полями, открывающая диалог по нажатию Enter или пробела и синхронизирующая внешние обновления `startDate`/`endDate` даже во время загрузки.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ru" />

Для ввода длительности (TTL, таймауты). Значение задаётся
**в секундах** (`null` = постоянно/бессрочно):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

В `onChange` передаётся `number | null` (в секундах). Передайте `labels`
для локализации названий единиц времени.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ru" />

Выпадающий список стран стандарта ISO 3166 с флагами и поиском. Он
**не содержит встроенных ресурсов** — вызывающий код сам передаёт список `options` (и,
при желании, резолвер `getFlagSrc`); Prism не включает данные о странах в бандл:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значение и аргумент изменения представляют собой двухбуквенный код ISO 3166-1 alpha-2 в нижнем регистре.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ru" />

Редактор форматированного текста на базе TipTap и компонент для отображения в режиме только для чтения. Пропс
`toolbar` принимает **пресет** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) либо явную
конфигурацию `{ items: [...] }`, а не просто массив:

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

Изменения передаются синхронно при транзакции редактора; задержку (debounce) для ресурсоёмкого сохранения или предпросмотра следует настраивать на стороне хоста, а не в основном черновике.
Отключённые элементы панели инструментов передают `disabled` напрямую в `ButtonBase`, поэтому
недоступные команды пропускаются при навигации клавишей Tab и не могут быть активированы;
`useToolbarState` вычисляет `canUndo` и `canRedo` независимо, благодаря чему пустой стек отмены никогда не блокирует повтор действия.

Для уменьшения размера бандла на маршрутах, где не требуется подсветка синтаксиса или редактирование:

- Импортируйте `Editor` из `@omnitron-dev/prism/components/editor/plain`, чтобы получить те же пресеты панели инструментов и обычные редактируемые блоки кода (с сохранением атрибута языка блока кода) без включения грамматик lowlight и выбора языка в бандл.
- Импортируйте `TipTapRenderer` и `registerTipTapNode` из
  `@omnitron-dev/prism/components/tiptap-renderer` для отображения только для чтения
  без подключения зависимостей редактора.

Формат хранения — JSON-документ TipTap: он переносим между режимами редактирования и просмотра, подходит для полнотекстового поиска и безопаснее сырого HTML.
(Компонент отображения экспортируется как `TipTapRenderer` — обратите внимание на заглавную T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ru" />

Используйте отдельную точку входа для отображения сохранённых документов TipTap, Markdown или HTML. Импортируйте таблицу стилей один раз в точке входа приложения, если контент содержит код с подсветкой синтаксиса. Рендерер автоматически выбирает формат на основе переданного содержимого.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Пропсы: `content`, `compact`, `className`, `sx`,
`markdownComponents` и `routerLinkComponent` (передайте компонент
`Link` вашего роутера, чтобы внутренние ссылки обрабатывались на стороне клиента).

Для рендеринга Markdown и очищенного HTML без грамматик подсветки синтаксиса
импортируйте `MarkdownView` (вместе с `MarkdownProps`) из
`@omnitron-dev/prism/components/markdown-view` — он последовательно применяет `rehypeRaw` →
`rehypeSanitize` → пользовательские `rehypePlugins` и поддерживает `embeddedMedia="text"`,
при этом исключая `rehype-highlight` (`Markdown` в `content-renderer` оборачивает
`MarkdownView` с добавлением подсветки синтаксиса).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ru" />

Палитра команд в стиле `Cmd+K`. Она самостоятельно управляет состоянием открытия через
`triggerKey` (по умолчанию `'k'` + мета-клавиша платформы) — достаточно передать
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
shortcut?, onSelect }`. Поддерживается нечёткий поиск по заголовку и ключевым словам, навигация стрелками + Enter, а Esc закрывает окно. Для управляемого режима передайте `open` / `onOpenChange`.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ru" />

Панель фильтров над административными таблицами с поддержкой типов фильтров `search`, `select`,
`multi-select`, `date-range`, `boolean` и `number-range`. Состояние централизовано: вы объявляете `filters` (массив
`FilterConfig[]`), храните единый объект `values` и обновляете его через
один обработчик `onChange`:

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

Каждый фильтр описывается объектом `{ key, type, label, options?, … }`. Модуль
также экспортирует `AdminDataTable`, `StatusChip` и `AmountCell` для
интерфейсов административных таблиц (или импортируйте отдельно `AdminDataTable` из
`@omnitron-dev/prism/components/admin-filters/admin-data-table` и отдельно `StatusChip`
из `@omnitron-dev/prism/components/admin-filters/status-chip`, чтобы не включать всю панель фильтров и реэкспорт иконок в чанк маршрута). Передайте
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) в
`AdminDataTable` для локализации чекбоксов выбора строк и объявлений о выделении.
(Экспорта `<AdminFilters>` нет, как нет и встроенного сохранения представлений.) Элементы управления переносятся в пределах доступной ширины. Фильтр `search` расширяется, чтобы занять свободное пространство, а списки выбора и поля диапазонов сжимаются до того, как переполнят контейнер. Используйте одно поле поиска с задержкой ввода на панель инструментов.

Диапазоны дат сохраняют значения в `<key>From` и `<key>To`, а числовые диапазоны — в `<key>Min` и
`<key>Max`. Изменение диапазона дат передаёт обе границы в одном вызове `onChange`, сохраняя остальные значения фильтров. Передайте `dateRangeTranslations` и
`dateRangePickerTranslations` в `<FilterToolbar>` для локализации полей `date-range`
и всплывающих календарей; параметр `placeholder` на уровне отдельного элемента `date-range` переопределяет общий плейсхолдер диапазона дат. Частично заданный диапазон, включая числовой ноль, считается активным и может быть сброшен. `onReset` позволяет хосту восстановить собственные значения по умолчанию.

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

Используйте `width` для привязки слева/справа и `height` для привязки сверху/снизу
(предустановленного свойства `size` нет). Варианты задаются через свойство `variant`:
- `temporary` (по умолчанию) — перекрывает содержимое и закрывается при клике на подложку
- `persistent` — сдвигает содержимое
- `permanent` — всегда видна

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ru" />

Обёртка для контента с вертикальным стеком (единый отступ `gap` между секциями,
опциональное свойство `fill`). Она **не** отрисовывает заголовок или шапку
с хлебными крошками — скомпонуйте `<Breadcrumbs>` + заголовок над ней или используйте
макет. Для хлебных крошек применяйте отдельный компонент `<Breadcrumbs>`
(см. выше):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ru" />

Используйте `DocSidebar` для страниц и `DocSectionNav` для заголовков на текущей
странице. Задайте каждой странице стабильный идентификатор и `href`, чтобы её можно было открыть в другой вкладке.
Передайте идентификатор текущей страницы в `activeId`. Для раздела, который только группирует темы,
передайте `children` и опустите `href`.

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

#### Восстановление позиции текущей страницы до активации {#sidebar-position}

При использовании статического макета Lumen компонент `DocSidebar` автоматически регистрирует инициализатор для
текущей страницы. Пользовательский указатель может использовать то же поведение.
Разместите его корневой элемент **внутри** прокручиваемого `nav` или `aside`. Используйте стабильный
заголовок и идентификатор первого элемента на сервере и клиенте.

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
фрагментные ссылки внутри боковой панели и ручную прокрутку читателя.
Серверный хук возвращает пустой объект без собирающего рендерера или при
отключении функции. При отключённых скриптах текущая ссылка остаётся отмеченной и рабочей.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ru" />

Компонент `<Accordion>` управляется через конфигурацию — передайте массив `items`
(дочернего компонента `<Accordion.Item>` нет). По умолчанию открыта только одна панель;
передайте `multiple`, чтобы можно было открыть сразу несколько:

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
Также экспортируется удобная обёртка `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ru" />

Модуль `animate` экспортирует `AnimateBorder` — компонент `Box` с
анимированной градиентной рамкой — и `MotionLazy`, провайдер для
ленивой загрузки возможностей framer-motion (универсальной
обёртки входа `<Animate type="fade-up">` нет):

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
`currentColor` — можно передать любой цвет CSS, например токен темы
через `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Позволяет окрашивать иконки без экспорта отдельных копий для каждого цвета.

### Панель настроек — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ru" />

Встроенная панель настроек приложения (режим темы, макет, цветовая палитра).
Оберните приложение в `<SettingsProvider>`, один раз смонтируйте `<SettingsDrawer>`
и открывайте её с помощью хука `useSettingsDrawer` — единого
компонента `<Settings>` со свойствами `open`/`onClose` нет:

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

Отображает ленту изменений (единого компонента `<Changelog>`
нет — составляйте `<ChangelogTimeline>` из дочерних
элементов `<ChangelogEntry>`):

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

Каждый интерактивный компонент:

- **Управление фокусом** — `useFocusTrap` в модальных окнах и выдвижных панелях,
  а также `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) при закрытии.
- **Навигация с клавиатуры** — полноценная поддержка для меню, вкладок,
  пошаговых индикаторов, палитры команд и лайтбокса.
- **Роли ARIA** — корректные атрибуты `role` / `aria-*`.
- **Текст для программ чтения с экрана** — стилевой хелпер `srOnly`, компонент `SkipLink` и
  функция `announceToScreenReader` (`@omnitron-dev/prism/core`) для кнопок только с иконкой
  и индикаторов состояния.
- **Уменьшение движения** — анимации учитывают `prefers-reduced-motion`.

Кнопки, поля ввода и выпадающие списки наследуют базовую систему доступности MUI v9,
которая соответствует стандарту WCAG 2.1 AA «из коробки».

## Ссылки ref (React 19) {#refs-react-19}

Каждый компонент Prism предоставляет доступ к своему базовому DOM-элементу через
стандартное свойство `ref`. React 19 передаёт `ref` напрямую через props
— здесь **нет обёртки `forwardRef`**, через которую нужно пробрасывать ссылку,
и в вызывающем коде `React.forwardRef` также не требуется.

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
тип в поле `ref?: Ref<HandleType>` своего интерфейса props
— эргономика вызова остаётся прежней, без лишнего кода с `useImperativeHandle`
на стороне потребителя.

## Свойства слотов (slotProps) в MUI v9 {#mui-v9-slot-props}

Для компонентов со слотами (`<TextField>`, `<Select>`,
`<Autocomplete>` и т. д.) Prism реэкспортирует API `slotProps` из MUI v9.
Устаревшие формы `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
по-прежнему работают для обратной совместимости, но выводят предупреждение
об устаревании в режиме разработки MUI v9 — при обновлении вызывающего кода переходите на `slotProps={{ input: { … } }}`
и аналогичные конструкции.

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

Для приведённых ниже элементов управления используйте общий индекс компонентов (barrel). В [индексе пакетов](../../reference/api-index.mdx) перечислены выделенные точки входа для более крупных возможностей, таких как карта и редактор исследований.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Также экспортируется {#also-exported}

Эти сущности экспортируются из `@omnitron-dev/prism/components`, но ранее не имели
отдельного описания. Они приведены с реальными сигнатурами, а не с вымышленными примерами — главное,
что их существование теперь зафиксировано.

### Списки и макет {#lists-and-layout}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Оконный список поверх `@tanstack/react-virtual`. Измеряет строки при монтировании, поэтому **поддерживаются строки переменной высоты**, и строка может разворачиваться без сбоя прокрутки. Сохраняйте стабильность `getKey` и передавайте новый массив `items` при переупорядочивании, чтобы кэшированные измерения строк сохранялись при прокрутке и посторонних рендерах родителя. Задавайте `maxHeight`, если высота родительского контейнера не ограничена, например внутри Dialog (применяет `contain: 'content'` вместо `'strict'`, чтобы области просмотра с автоматической высотой оставались видимыми). `onEndReached` измеряет реальное расстояние прокрутки относительно `loadMoreThreshold` и срабатывает один раз при каждом достижении порога (и повторно, если добавленный хвост остаётся в пределах диапазона) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Оборачивает каждый прямой дочерний элемент в ячейку сетки |
| `ContentRoot` | styled `div` | Типографический контейнер, в который отрисовывает рендерер контента |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навигация по документации](#doclayout) с опциональной компактной панелью |

### Контент {#content}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, … }` | `Markdown` (в `content-renderer`) добавляет подсветку синтаксиса; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) отрисовывает очищенный Markdown + HTML без грамматик подсветки |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Один эмодзи из набора без загрузки всего датасета пикера (отдельный подпуть `@omnitron-dev/prism/components/emoji`; состояние ошибки загрузки SVG Twemoji изолируется для каждого символа `native`) |
| `FlagIcon` | `{ code, … }` | Флаг страны, используемый в `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, который отображает резервную иконку при ошибке загрузки источника |

### Обратная связь и наложения {#feedback-and-overlays}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Уведомление внутри потока контента, а не у края страницы. Правила отображения ошибок форм см. в разделе [Формы](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Уведомление Snackbar без провайдера — для поверхностей, над которыми нет `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Всплывающее окно popover, для которого предназначен хук `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Перекрывающиеся аватары со счётчиком переполнения |

### Графики {#charts}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Строки легенды, которые можно использовать отдельно от графика |
| `ChartLoading` | `{ sx, className, type }` | Скелетон в форме графика |

### Внутренние компоненты навигации {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` и `NavSectionMini`
образуют API навигации и описаны выше. Элементы, из которых они собираются —
`Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` —
экспортируются, чтобы проект мог построить структуру навигации, не покрываемую четырьмя
пресетами. Используйте их только в этом случае; пресеты уже включают необходимое
поведение для доступности.

### В других разделах {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` и `MapCoverageLayer` описаны на отдельной
странице: [Карты](./maps.md). Поля ввода `Field.*` находятся в разделе [Формы](./forms.md).

## Исследовательские документы {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ru" />

`@omnitron-dev/prism/components/research` добавляет конвейер Markdown → типизированный документ → React с сохранением исходного текста. Импортируйте `@omnitron-dev/prism/components/research/styles.css` один раз. Поддерживаются GFM, стабильные Unicode-якоря заголовков, блоки примечаний, вкладки, KaTeX и строгие диаграммы Mermaid. Функция `parseResearchMarkdown(source, documentId)` возвращает дерево документа, структуру заголовков и диагностические сообщения; атрибуты узлов сохраняют позиции в исходном тексте.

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

Используйте `$...$` / `$$...$$` для формул, блок кода `mermaid` для диаграмм и блок `prism` с содержимым `{"type":"quantity","version":1,"props":{"value":3}}` для зарегистрированного виджета. Блоки `:::note`, `:::warning` и `:::tabs` с вложенными `:::tab{label="..."}` используют синтаксис директив. Пользовательские виджеты — это обычные React-компоненты на стороне хоста с явной версионированной валидацией пропсов. Исходный документ не может импортировать JavaScript, регистрировать компоненты или предоставлять доступ. Реестры принадлежат каждому документу отдельно, а не глобальному состоянию процесса. `TipTapRenderer` также предоставляет `nodeRenderers` и `inheritRegisteredNodes`; существующие глобальные регистрации по умолчанию продолжают поддерживаться, тогда как `ResearchDocument` отключает наследование.

Сырой HTML и неподдерживаемые конструкции остаются инертными и сопровождаются диагностикой по исходнику. Неподдерживаемые движки диаграмм сохраняют свой исходный текст; Pintora не интерпретируется как Mermaid. TeX выполняется с отключённым режимом доверия и ограничениями на раскрытие макросов и размер. Исходный код Mermaid не может изменять конфигурацию рендерера; сгенерированный SVG проходит очистку и отображается как изолированное SVG-изображение, сохраняя стили компоновки без вставки управляемого документом CSS на страницу. Активные элементы и ссылки удаляются; граница браузерного изображения отключает выполнение скриптов и загрузку внешних ресурсов. Изменения темы выполняются последовательно. Диаграммы выравниваются по центру вплоть до своей естественной ширины и на узких экранах сжимаются до 75%, прежде чем появляется горизонтальная прокрутка; пользовательские рендереры могут переиспользовать `diagramMediaStyle(viewBox, fit)` и `useDiagramFontRevision(fontFamily)` из `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"` при рендеринге контента, использующего явные якоря заголовков `{#id}`, ссылки на фрагменты с пространствами имён и выноски в стиле Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вложенные выноски с дополнительными двоеточиями, буквальные незакрытые открывающие теги, нетронутые блоки кода внутри кода/формул/сырого HTML и выноски сразу после завершённого HTML-комментария или простого парного `<div>`). Для рендеринга недоверенных или приватных сообщений `Markdown` из `@omnitron-dev/prism/components/content-renderer` и `MarkdownView` из `@omnitron-dev/prism/components/markdown-view` поддерживают `embeddedMedia="text"`, отображая описания изображений и оставляя обычные ссылки кликабельными. Ограничения на размер исходника, AST, количество блоков и рёбер ограничивают принимаемые входные данные, **а не время выполнения**: Mermaid работает в основном потоке браузера. Виджеты на стороне хоста должны самостоятельно соблюдать политики доступности, ресурсов, сети и разрешений хоста. Этот рендерер отвечает за представление, а не за проверку доказательств или предметную семантику доказательств. Хост отвечает за неизменяемый идентификатор ревизии, проверку дайджеста, авторизацию и публикацию. Неизвестные или завершившиеся с ошибкой блоки сохраняют исходный текст, а не маскируются под успешную проверку.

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

`initialSource` намеренно задаёт только начальное значение, а не является управляемой строкой при каждом нажатии клавиши. Заменяйте React `key` при загрузке другой редакции или явном разрешении конфликта. `onChange` получает синхронный неизменяемый снимок `ResearchSnapshot` (`format`, `blocks`, `getSource()`); операция сохранения не ждёт отложенного (debounce) обновления. Сохраняйте возвращённый Markdown, а не внутренний JSON ProseMirror. Хост отвечает за ревизии, авторизацию, запросы на сохранение, конфликты и совместную работу.

| Проп | Назначение |
| ---- | ---------- |
| `initialSource` | Начальный Markdown. Для неизменённых блоков сохраняется исходный текст. |
| `onChange` | Снимок транзакции; храните последний снимок в ref, чтобы избежать перерисовки всего приложения. |
| `ref` | `getSnapshot()` и `focus()`. |
| `readOnly` | Блокирует как элементы управления, так и редактируемую область. |
| `maxSourceLength` | Ограничение длины исходного текста в кодовых единицах UTF-16, ограниченное глобальным лимитом парсера исследовательских документов. |
| `labels`, `previewLabels` | Элементы управления редактора и общие подписи для научного предпросмотра. |
| `widgets` | Явный реестр `ResearchWidgets` с областью видимости компонента. |
| `insertions` | Дополнительные шаблоны блоков `{ id, label, source, keywords? }`, предоставляемые хостом. |
| `blockControls` | Отображать одну контекстную панель управления блоками на полях (по умолчанию `true`). Клавиатурные команды остаются доступными при скрытии. |
| `className`, `sx` | Настройка оформления, совместимая с темой. |

Введите `/` в пустом абзаце, чтобы открыть палитру вставки. Заголовки, списки, списки задач, код, строчные формулы и простые таблицы GFM имеют редактируемую структуру. Блочные формулы, диаграммы, зарегистрированные виджеты и неподдерживаемый синтаксис сохраняют исходный текст как атомарные блоки с научным предпросмотром и диалогом редактирования исходника. Контекстная панель на полях предлагает вставку и меню блока рядом с блоком под курсором или выделением. Перетаскивайте маркер захвата для изменения порядка; на сенсорных устройствах используйте меню. Сочетание Ctrl/Command + Alt + Up/Down перемещает текущий блок без использования указателя. Все три способа используют транзакции ProseMirror на основе идентификаторов, отклоняют устаревшие идентификаторы и сохраняют курсор внутри перемещённого абзаца. Каждая отдельная операция над блоком представляет собой самостоятельный шаг отмены, отделённый от соседнего ввода текста. Подписи `blockMenu` и `dragBlock` можно локализовать. Для всего документа монтируется только одна панель на полях; научное содержимое не копируется во второе редактируемое DOM-дерево. Редактирование всего документа и исходного текста блока являются явными операциями. Переключение в режим `readOnly` закрывает открытые диалоги редактирования и блокирует команды транзакций. Неподдерживаемые объединения ячеек таблиц и операции, превышающие лимит, отклоняются, а не сглаживаются и не обрезаются молча; если фильтр ProseMirror отклоняет транзакцию редактирования документа, исходного текста блока или ссылки, редактор генерирует событие `source_rejected` и оставляет диалог открытым с сохранённым пользовательским вводом.

Незатронутые блоки сохраняют исходные окончания строк и синтаксис. Отредактированные поддерживаемые блоки сериализуются с экранированием Markdown. Это **не** является гарантией побайтового сохранения после каждого редактирования: перенос через HTML-буфер обмена может канонизировать обычный Markdown. Атомы формул, непрозрачный научный исходный текст и поддерживаемое форматирование сохраняются. Ссылки в стиле сносок, выровненные таблицы и неизвестные конструкции остаются исходными блоками, а не подвергаются деструктивной аппроксимации. Идентификаторы блоков сессии не являются стабильными идентификаторами публикации или цитирования; храните неизменяемый идентификатор редакции и локаторы исходного текста в модели приложения.

Научные предпросмотры активируются при приближении к области просмотра. React не перерисовывает родительский документ при каждой транзакции; сериализация неизменённых блоков кэшируется по неизменяемому узлу ProseMirror. Сериализация и структурная валидация по-прежнему имеют затраты, пропорциональные размеру документа, а представления узлов React также несут накладные расходы. Измеряйте задержку ввода в браузере отдельно от парсинга или сериализации; гарантии редактирования за константное время или поддержки документов произвольного размера не предоставляются.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ru" />

Настраиваемая поверхность React Flow для типизированных отношений знаний. Модель данных не зависит от координат узлов React Flow. Отношение является узлом первого класса с упорядоченными именованными входными и выходными вхождениями; оно не сводится к набору несвязанных попарных рёбер.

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

Компонент не верифицирует отношение. Хост определяет, представляет ли оно цитирование, гипотезу, вывод или другое отношение. Повторяющиеся участники в разных ролях сохраняются, и циклы разрешены. Валидация входных данных отклоняет дублирующиеся идентификаторы и висячие ссылки. Идентификаторы сущностей и отношений имеют независимые пространства имён.

| Проп | Назначение |
| ---- | ---------- |
| `data` | Данные `KnowledgeGraphData` с сущностями и отношениями. |
| `visibleBudget` | Максимальное количество видимых узлов сущностей и отношений; по умолчанию 300. |
| `labels` | Локализованные элементы управления, инструкции и диагностика. |
| `onSelect` | Выбор сущности или отношения, включая сброс выбора. |
| `layout` | Координаты для `KnowledgeProjection`, предоставляемые хостом. |
| `onLayoutChange` | Визуальные координаты после перетаскивания; не является семантическим изменением графа. |
| `renderDetails` | Инспектор хоста для выбранного объекта. |
| `height` | Высота карты, по умолчанию 560px. |
| `edgeLabelGap` | Минимальный зазор в пространстве холста между измеренными подписями ролей и узлами; по умолчанию 8. |
| `edgeLabelMaxWidth` | Максимальная ширина подписи до переноса в единицах холста; по умолчанию 240. |
| `className`, `sx` | Стилизация и интеграция с темой. |

Индекс с возможностью поиска и карта используют общее выделение. Элемент управления разворачиванием открывает доступное полноэкранное рабочее пространство, диалоговое окно которого получает доступное имя из видимого заголовка графа (`aria-labelledby`), сохраняя выделение и раскладку; клавиша Escape или кнопка сворачивания закрывает диалог и возвращает фокус клавиатуры на кнопку разворачивания (`labels.title`, `labels.expand` и `labels.collapse` локализуют эти элементы управления). Доступные с клавиатуры элементы управления индексом и представление списка служат альтернативой пространственной навигации. Ограниченная окрестность включает отношение только вместе со всеми его конечными узлами. Пользовательский интерфейс явно сообщает об опущенных отношениях. Большой граф начинается с индекса, из которого пользователь выбирает окрестность; отсутствие ребра на таком представлении не означает отсутствие связи. Передавайте только авторизованные данные: этот бюджет отображения не является контролем доступа, ограничением хранилища или заменой серверной пагинации. Сетка по умолчанию — это детерминированная стартовая раскладка, а не причинно-следственное упорядочение. Используйте `entityNodeId` и `relationNodeId` при передаче координат.

Подписи ролей разделяют один общий слой измеренного размещения. Каждое упорядоченное вхождение сохраняет свой полный текст и идентификатор, включая повторяющихся участников. Prism измеряет отображаемый прямоугольник подписи, переносит длинные названия ролей и размещает блоки так, чтобы они не перекрывали другие подписи и узлы. Смещённые подписи соединяются пунктирной выноской с серединой своего пути. Размещение детерминировано для измеренной геометрии; оно не претендует на глобально минимальную раскладку и не кодирует семантический приоритет через положение.

Компонент пересчитывает размещение при изменении путей, текста, шрифтов или размеров узлов. Панорамирование и масштабирование трансформируют ту же мировую геометрию. Элемент подгонки вида учитывает подписи за пределами границ узлов; последующие правки сохраняют область просмотра пользователя. Все включённые рёбра остаются смонтированными, чтобы отсечение по области просмотра не могло незаметно отбросить роли или изменить их размещение. При этом `visibleBudget` по-прежнему ограничивает допущенную проекцию инцидентности. Выберите линию, чтобы просмотреть её отношение и полный упорядоченный список портов; индекс с поиском остаётся альтернативой для работы с клавиатуры. Используйте `useKnowledgeNavigation` из `@omnitron-dev/prism/components/knowledge-graph` для управления навигацией по вложенным окрестностям (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) с сохранением фокуса.

### Выбор движка и область применения {#engine-choices-and-scope}

Научный редактор расширяет существующий стек Tiptap/ProseMirror, позволяя избежать появления второй несовместимой модели документа. BlockNote предоставляет готовую блочную работу поверх ProseMirror; Lexical предлагает другую систему состояния редактора и плагинов; Slate/Plate, Milkdown, Editor.js и Quill задают иные контракты интеграции. Ни один из этих вариантов не оказывается быстрее автоматически для подобной нагрузки. Выбранный подход объединяет принадлежащий хосту дизайн MUI из Prism, сохранение разметки Markdown и научный рендеринг в рамках единого контракта. [Руководство по производительности](https://tiptap.dev/docs/guides/performance) Tiptap легло в основу подписок на транзакции и изолированного React-рендеринга.

Для инспектируемых интерактивных диаграмм связей используется React Flow. Его [руководство по производительности](https://reactflow.dev/learn/advanced-use/performance) определяет использование стабильных компонентов узлов, мемоизированных проекций и ограниченных представлений. Рендереры на базе Canvas или WebGL, такие как Cytoscape или Sigma, остаются возможным выбором на уровне хоста для агрегированных обзоров после измерения реального масштаба. Текущий компонент не является неограниченным холстом на миллион узлов или движком семантического вывода. Оба компонента поддерживают определяемые приложением метки, данные, политики и реестры расширений; ни один из них не требует конкретного предметного бэкенда.

Исследовательский редактор Prism — это независимо реализованный интерфейс на открытом ядре Tiptap/ProseMirror. Он не включает платный шаблон Tiptap Notion. Блочный стиль взаимодействия не является форматом хранения или моделью доказательства. Совместная работа в реальном времени, устойчивые идентификаторы блоков, офлайн-черновики, предметно-специфичные семантические команды и проверка доказательств требуют явных протоколов хоста и не подразумеваются элементами управления блоками. Браузерный приёмочный набор тестов охватывает реальное перетаскивание, перемещение с клавиатуры, узкие тёмные макеты, доступность и точные сериализованные снимки исходного текста. Отдельный тестовый сценарий ввода в документе из 2000 блоков фиксирует задержки от beforeinput до кадра анимации; это локальные диагностические измерения, а не полевой показатель INP или заявление о самом быстром редакторе.

### Дополнительные экспортируемые компоненты {#additional-exported-components}

| Компонент / вспомогательная функция | Точка входа | Назначение |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Селектор эмодзи с поиском (набор данных ~80 КБ в gzip; импортируйте через этот подпуть, чтобы ограничить загрузку нужным маршрутом) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Рендерер одиночного глифа эмодзи без каталога поиска селектора |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Очищенный рендерер Markdown + HTML без грамматик подсветки синтаксиса |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Структурированное отображение TipTap только для чтения без зависимостей редактора |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Доступная таблица числового сравнения с общим диапазоном и различимыми SVG-фигурами |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Доступная панель пагинации с непрозрачным курсором (`first`, `previous`, `next`, `pending`, `labels`, `status`) и сохранением фокуса |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Независимые от сервера вспомогательные функции точного форматирования десятичных чисел и сумм монет (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Независимая от сервера фабрика монитора обновлений без React и MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Горизонтальная лента элементов с CSS-привязкой прокрутки (scroll snap), адаптивным `itemWidth` и стрелками прокрутки, реагирующими на наведение |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Учитывающий локаль индикатор обратного отсчёта, переходящий по состояниям `later` → `soon` → `urgent` → `overdue`, со всплывающей подсказкой `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Сворачиваемый слот размещения формата `tile`/`banner`/`compact` с состоянием загрузки, сохраняющим геометрию макета |
| `useAccordion` | `@omnitron-dev/prism/components` | Вспомогательный хук для управляемого и неуправляемого состояния аккордеона |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Императивный триггер предохранителя (error boundary) и функции разбора кадров стека |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Плагин спойлеров для Markdown и вспомогательные функции преобразования HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Настраиваемые примитивы и расширения панели инструментов TipTap |

## Выборочный импорт компонентов {#opt-in-component-imports}

Console импортирует свои компоненты через выделенные точки входа пакета. В опубликованной сборке для каждой точки входа присутствуют как JavaScript-код, так и файлы объявлений типов, поэтому приложения могут использовать навигацию, компоненты обратной связи и таблицы данных без загрузки карт или полнофункциональных текстовых редакторов.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Следующие группы компонентов можно импортировать независимо:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (плюс отдельные подпути таблиц стилей `*/styles.css` для `content-renderer`, `knowledge-graph`, `map`, `research` и `research-editor`).

Используйте `@omnitron-dev/prism/core` (или `@omnitron-dev/prism/core/ltr` для приложений с фиксированным направлением слева направо без `stylis-plugin-rtl`) для `PrismProvider` и базовых хуков, `@omnitron-dev/prism/ui` для лёгких примитивов MUI v9 и `PrismDatePicker`, `@omnitron-dev/prism/layouts` для композиции макетов, `@omnitron-dev/prism/state` для хранилищ состояния, `@omnitron-dev/prism/netron` для RPC и защитников аутентификации, а также независимые от сервера `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, когда нужно избежать зависимостей клиентского UI. Корневой реэкспорт (barrel) сохраняет совместимость, но выборочный импорт даёт потребителю более строгий контроль над графом зависимостей.

## См. также {#see-also}

- [Блоки](./blocks.md) — полностраничные композиции, собранные из компонентов
- [Макеты](./layouts.md) — компоненты каркаса интерфейса
- [Формы](./forms.md) — `<Field>` и формы, управляемые схемой
- [Каталог хуков](./hooks-catalog.md) — все 55 React-хуков
- [Тема](./theme.md) — цвета, типографика, тёмный режим
