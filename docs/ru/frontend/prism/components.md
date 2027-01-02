---
sidebar_position: 2
id: "ru/frontend/prism/components"
slug: "/ru/docs/frontend/prism/components"
title: "Каталог компонентов"
description: "Справочник по каждому компоненту для виджетов в Prism."
locale: "ru"
canonicalId: "frontend/prism/components"
canonicalSha256: "d2d4a7372837a278"
---

# Каталог компонентов {#components-catalog}

Выберите задачу, попробуйте пример и откройте **Source code**, чтобы изучить TypeScript.
Справочник остаётся доступным и при отключённом JavaScript.

| Задача | Перейти к разделу |
| --- | --- |
| Объяснить ошибку или показать прогресс | [Статус и обратная связь](#status--feedback) |
| Предложить перезагрузку без потери черновика | [Уведомления об обновлениях](#update-notices) |
| Отобразить записи | [Отображение данных](#data-display) |
| Переключаться между экранами | [Навигация](#navigation) |
| Собрать ввод пользователя | [Формы](#input--form) |
| Скомпоновать страницу | [Утилиты компоновки](#layout--utility) или [макеты страниц](./layouts.md) |
| Собрать рабочее пространство для документов | [Макет документа](#doclayout) или [исследовательские рабочие пространства](./research.md) |

Используйте [блоки](./blocks.md) для готовых секций экрана.
Перед интеграцией компонента проверьте [импорты](#per-component-subpaths) и [работу с клавиатурой](#accessibility--across-the-catalog).

## Статус и обратная связь {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Этот пример начинается в валидном состоянии. Нажмите **Show validation error**, чтобы изучить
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

| Свойство | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Определяет иконку и цвет |
| `title` | `ReactNode` | — | Полужирная вводная строка |
| `onClose` | `() => void` | — | Коллбэк закрытия (кнопка закрытия отображается только при `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Визуальная выразительность |
| `icon` | `ReactNode \| false` | (вычисляется) | Переопределение (или `false`, чтобы скрыть) |
| `closable` | `boolean` | `false` | Показать кнопку закрытия (необходимо, чтобы при наличии `onClose` отображалась кнопка) |

**`<FormAlert>`** — канонический элемент для **встроенных** ошибок
формы; уведомления toast и snackbar предназначены для кратковременных фоновых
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

Сохраняйте редактор смонтированным при поступлении новой сборки. Создайте один монитор
на приложение и рендерите его уведомление над маршрутизатором. Функция чтения принадлежит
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

Функция чтения выше сравнивает только идентификаторы сборок. Для технического обслуживания используйте доверенную
конечную точку статуса, которая явно разрешает или снимает блокировку. Решите, как
отображать каждое состояние, прежде чем включать блокирующий ответ.

| Снимок состояния | Что видит пользователь | Когда меняется |
| --- | --- | --- |
| `current` | Уведомление отсутствует | Также является начальным серверным снимком до первого чтения. |
| `scheduled` | Неблокирующее объявление | Необязательное поле `checkAt` в миллисекундах эпохи запрашивает повторное чтение. Его наступление само по себе не запускает блокировку. |
| `holding` | Модальное окно с обязательным `title` | Подтверждённый статус или вызов `updates.hold(data)` после аутентифицированного отказа из-за техобслуживания. |
| `unconfirmed` | Блокирующее уведомление остаётся открытым | Сбой чтения или потеря соединения во время блокировки. Предложите `updates.refresh()`. |
| `available` / `load-error` | Неблокирующее уведомление с предоставленным вами действием | Другая сборка или ошибка предзагрузки Vite. Одной ошибки загрузки ресурса недостаточно, чтобы подтвердить обновление. |

`useUpdateMonitor` запускает и освобождает наблюдатель вместе со своим компонентом.
Интервалы по умолчанию составляют 60 секунд в обычном режиме и 5 секунд при блокировке.
Тайм-аут чтения — 5 секунд. Скрытые или офлайн-вкладки прекращают опрос и
выполняют повторную проверку при возвращении. Один лишь сбой чтения не может снять блокировку. Сохраняйте
форму смонтированной за модальным окном. Нажатие Escape и клик по фону не закрывают
его. Монитор никогда не перезагружает вкладку и не повторяет операцию пользователя.
Чтобы инициализировать монитор в модуле ранней загрузки или серверно-независимом коде,
не подтягивая React или MUI, импортируйте `createUpdateMonitor` (и его типы
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
из `@omnitron-dev/prism/update-monitor` — он экспортирует точно ту же фабрику,
что и `@omnitron-dev/prism/components/alert`, оставляя `useUpdateMonitor` и
`UpdateNotice` внутри UI-точки входа.
Посмотрите, как [Console обрабатывает сбойный маршрут](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` также экспортирует `<NotificationCenter>` —
доступный с клавиатуры диалог уведомлений, используемый в Console и совместных
исследовательских рабочих пространствах. Открытие диалога никогда не отмечает элементы прочитанными автоматически;
хост передаёт авторизованный пагинированный список `items: NotificationCenterItem[]`,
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

`useSnackbar()` также предоставляет сокращённые методы `success` / `error` / `warning` /
`info` / `close`. Настраивайте `defaultDuration`, `defaultPosition`
и `sx` на `<SnackbarProvider>` (свойство `maxSnackbars` объявлено в типе пропсов
для совместимости, но игнорируется во время выполнения: одновременно отображается не более одного snackbar,
и каждый вызов `show()` заменяет текущий).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ru" />

`<ConfirmDialog>` — контролируемый компонент: передавайте `open` /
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

`onConfirm` может быть асинхронным — передайте `loading`, чтобы показывать индикатор загрузки,
пока промис выполняется. Внутри `<ConfirmDialog>` защищает оба коллбэка `onConfirm` и
`onClose` синхронным ref `acting`, поэтому быстрые двойные клики или повторные вызовы
игнорируются ещё до того, как React применит состояние `disabled`, удерживая асинхронные действия
заблокированными, пока активно `loading`. Также экспортируется пресет `<DeleteDialog>`. Передайте
`mobileSheet` (по умолчанию `false`) в `<ConfirmDialog>` или `<DeleteDialog>` — или
примените экспортируемый вспомогательный стиль `mobileDialogSheetSx` из
`@omnitron-dev/prism/components/confirm-dialog` к пользовательскому MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>`, чтобы отображать нижнюю шторку
на экранах меньше `sm` (до `90dvh`, с учётом безопасных зон и `env(keyboard-inset-height)`,
прокручиваемым содержимым и переносом кнопок действий), оставляя десктоп, `fullScreen`
и `scroll="body"` без изменений.

Для длинных операционных проверок, где заголовок и кнопки принятия решения должны оставаться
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

Не передавайте `onClose`, пока проверку нельзя безопасно закрыть; фокус возвращается на
триггер после закрытия через `useOverlayFocusReturn`.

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

Индикатор загрузки на всю область просмотра — типичное применение в качестве fallback для Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Передайте `portal` для рендеринга через портал или переопределите
индикатор прогресса через `slots.progress` / `slotProps.progress`.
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
специальные экспорты `<CardSkeleton>` и `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="ru" />

Информативная карточка пустого состояния. Используйте её для каждого списка, который может оказаться пустым.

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
круглой цветной обёртки; `illustration` выводится как есть.
`SearchEmptyContent` и `LoadingEmptyContent` — готовые
варианты.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="ru" />

`fallback` принимает один объект `FallbackProps`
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
в обработчиках событий — они передаются глобальным обработчикам ошибок window.
Не передавайте `fallback`, чтобы использовать встроенный экран ошибки (с подробностями
стека в режиме разработки).

Разместите границу маршрута вокруг outlet и держите постоянные редакторы
снаружи неё. Если новое значение `resetKeys` вызывает сбой, граница
показывает fallback один раз. Последующее изменение ключей сбрасывает
уже отображаемый fallback. Это предотвращает повторную попытку загрузки сбойного маршрута
в рамках того же обновления.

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
режимы. (Единого экспорта `<Progress>` нет — выберите
конкретный компонент.)

`CountdownRing` ведёт обратный отсчёт до **крайнего срока** (`Date` или строка ISO),
а не в течение фиксированной длительности: он переживает повторное монтирование и
переход вкладки в фоновый режим — оба случая, в которых таймер длительности ошибается.
`totalMs` служит только знаменателем для заполненной доли — если не указывать
его, кольцо начнётся полностью заполненным. Оно переключается на `warningColor` ниже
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

`StatCard` принимает `label` и `value` (оба обязательны), а также
`change` (значение в процентах, отображается с указанием направления), `icon`,
`color`, `subtitle` и `loading`. Компонент расширяет
`Omit<CardProps, 'children'>`, поэтому `title` является допустимым свойством —
унаследованным от `Card` — но оно задаёт *заголовок карточки*, а не
статистический показатель. Плитка, которой переданы `title` и `total`, отобразит
заголовок с пустой областью статистики под ним, из-за чего ошибочная пара на первый
взгляд не выглядит сломанной. В узких контейнерах `StatCard` использует встроенный
container query (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
при наличии `icon`): текстовая колонка корректно переносится (`minWidth: 0`,
`overflowWrap: 'anywhere'`), скелетоны загрузки ограничиваются `maxWidth: '100%'`,
а декоративная обёртка `icon` (`aria-hidden="true"`) автоматически скрывается
при ширине менее `10rem`.

| Свойство | Тип | По умолчанию | Примечания |
| -------- | --- | ------------ | ---------- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Визуальная выразительность |
| `title` | `ReactNode` | — | Заголовок шапки карточки |
| `subheader` | `ReactNode` | — | Подзаголовок шапки карточки |
| `headerAction` | `ReactNode` | — | Слот в правом верхнем углу шапки |
| `actions` | `ReactNode` | — | Строка действий в нижней части карточки |
| `disablePadding` | `boolean` | `false` | Убрать внутренние отступы содержимого |

`Card` расширяет компонент `Card` из MUI, поэтому свойства MUI (`onClick`, `elevation`,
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
| -------- | --- | ------------ | ---------- |
| `src` | `string` | — | URL изображения; при отсутствии отображаются инициалы |
| `name` | `string` | — | Используется для инициалов и атрибута `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Точка-индикатор статуса |
| `badge` | `ReactNode` | — | Угловой бейдж (например, счётчик) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Запасной вариант **детерминирован** — одно и то же имя всегда даёт
один и тот же цвет и инициалы, поэтому пользователей легко визуально различать
даже без фотографий.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ru" />

`<Badge>` оборачивает MUI Badge (используйте `badgeContent` / `variant="dot"`).
Для наложения счётчика удобнее вспомогательный компонент `<CountBadge>` (со свойствами `count` /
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

Низкоуровневая таблица. Для большинства таблиц в приложениях предпочтительнее использовать
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) или
`<AdminDataTable>` (реэкспортируется из `components/admin-filters`),
которые добавляют фильтрацию, сортировку, пагинацию и действия со строками.

`<Table>` настраивается через конфигурацию — передайте `columns` + `data` (это не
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

Начиная с Prism 0.4.13, задайте `rowHeader: true` для столбца, который идентифицирует каждую запись. Его ячейки становятся нативными заголовками строк, благодаря чему скринридер может определить запись при чтении показателя в другом столбце.
Компонент также поддерживает свойства `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — отображает по одному подписанному
`<tbody>` для каждой группы на текущей странице, причём невыбираемые строки
`data-group-header` пропускаются при навигации клавишами-стрелками в `TableViewport`
и исключаются из подсчёта пагинации с сохранением исходных индексов страницы в колбэках строк)
и `loading` (см. `TableProps`). И `Table`, и `AdminDataTable` используют ограниченный по размеру
и фокусируемый с клавиатуры `TableViewport` с локализуемым `scrollLabel`.
Пагинация остаётся за пределами области прокрутки и адаптируется к ширине контейнера
(скрывая селектор количества строк на странице, если `onRowsPerPageChange` не задан,
устраняя дублирование активного размера страницы и сбрасывая переходящий фокус меню пагинации
при повторном открытии);
`maxHeight` ограничивает отображаемую область строк. Закреплённые ячейки заголовка используют непрозрачную поверхность темы.
Строки с `onRowClick` реагируют на Enter и Пробел, когда фокус находится на самой строке;
события клавиатуры от вложенных элементов управления сохраняют своё исходное поведение.

Используйте `TableColumn.minWidth` или `sx` таблицы для обеспечения читаемой ширины столбцов.
`AdminDataTable` принимает `minWidth` для всей таблицы и `ColumnDef.minWidth` для
отдельных столбцов. Для составной таблицы MUI переиспользуйте ту же область просмотра напрямую:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Держите пагинацию за пределами `TableViewport`. Этот компонент предоставляет область прокрутки, а не данные
строк, сортировку или вторую реализацию пагинации.

Для числовых сравнений в общем диапазоне, где пользователям скринридеров и зрячим
пользователям нужны точные значения наряду с визуальными маркерами, `@omnitron-dev/prism/components/table`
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
SVG-шкалой точечного графика (`aria-hidden="true"`) и значениями в `<bdi>`. Каждая строка использует
одну из четырёх различных форм маркеров (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` отображается в начале диапазона, `null` выводит `missingLabel` (по умолчанию
`'—'`) без маркера, а некорректные границы, дублирующиеся идентификаторы, неподдерживаемые формы или
значения вне диапазона выбрасывают `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (также
реэкспортируется из `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` и `@omnitron-dev/prism`) предоставляет
административную таблицу с серверной пагинацией, сортировкой и выбором строк, построенную на
`TableViewport` с явным разделением состояний чтения, чтобы устаревшие строки и преждевременные
итоги никогда не просачивались при смене запроса или прав доступа.

| Состояние | Свойства | Отображаемое поведение |
| --- | --- | --- |
| Первое чтение или смена области видимости | `loading={true}` (имеет приоритет над `refreshing`) | Устанавливает `aria-busy="true"` на таблицу, отображает метку с `role="status"` (`loadingLabel`, по умолчанию `'Loading data…'`) за пределами занятой таблицы, показывает строки-скелетоны с `aria-hidden` и скрывает предыдущие строки, `loadError`, `renderExpanded`, `bulkActions` и `TablePagination` (подавляя преждевременный вывод итогов вида `0–0 of 0`). |
| Обновление той же авторизованной страницы | `refreshing={true}` с подтверждёнными `data` (`loading={false}`) | Устанавливает `aria-busy="true"`, объявляет `refreshingLabel` (по умолчанию `'Refreshing data…'`) за пределами таблицы, сохраняет текущие строки и диапазон видимыми в режиме только для чтения, отключает сортировку, выбор, клавиатурную навигацию `TableViewport` и пагинацию, скрывает `bulkActions` и частичную `loadError`, устанавливает `inert` на `<tbody>`, переносит фокус клавиатуры со строки с ключом (`rowKey` или `row.id != null` / `data-keyed`, оставляя интерактивные строки с `tabIndex={-1}`) на `TableViewport` (`[role="region"]`) и восстанавливает фокус на том же самом узле DOM после чистого обновления (отменяя восстановление при изменении пагинации или сортировки, взаимодействии пользователя или отсутствии строки), а также блокирует события указателя, клика, изменения, отправки и активации с клавиатуры из **порталов React** внутри ячеек или раскрытых строк (оставляя `Tab` и `Escape` активными для перемещения фокуса и закрытия). |
| Обновление без пригодных строк | `refreshing={true}` с `data={[]}` | Отображает только статус `refreshingLabel` и скелетоны с `aria-hidden`; скрывает `emptyMessage`, `loadError`, пагинацию и кнопку `Previous page`. |
| Подтверждённый пустой запрос | `data={[]}`, `total={0}`, `!loading && !refreshing`, без `loadError` | Отображает `<EmptyIcon />` и `emptyMessage` (`role="status"`) без диапазона пагинации и с неинтерактивными обычными заголовками сортировки. |
| Пустая последующая страница | `data={[]}`, `total > 0`, `!loading && !refreshing`, без `loadError` | Объявляет `paginationLabels.emptyPage` (по умолчанию `'No rows on this page'`) и отображает фокусируемую кнопку `Previous page` (`paginationLabels.previousPage`) при `page > 0` без вводящего в заблуждение диапазона. |
| Сбой чтения | Непустое `loadError`, `!loading && !refreshing` | При `data={[]}`: отображает `loadErrorLabels.empty` (`'Could not load this data'`) + детали ошибки, скрывает `emptyMessage` и пагинацию и оставляет кнопку `Previous page` активной при `page > 0`. При `data.length > 0`: выводит баннер предупреждения (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) над существующими строками. |

`AdminDataTable` не хранит внутреннего кэша предыдущих страниц. Его элемент управления
пагинацией скрывает селектор размера страницы, если `onPageSizeChange` не задан,
устраняет дублирование активного `pageSize` и сбрасывает фокус меню при повторном открытии. Включайте
`refreshing` **только** в том случае, если аутентифицированный пользователь, права доступа, рабочее пространство,
фильтры, сортировка и страница не изменились. При изменении любого из этих параметров очищайте
предыдущие `data`, `total`, `selectedKeys`, открытые меню строк и `loadError`, устанавливайте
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

`useChart` объединяет ваши переопределения с настройками по умолчанию в стиле Prism
(цвета, линии сетки, всплывающие подсказки, шрифты). Всегда используйте его
вместо передачи сырых опций ApexCharts — это гарантирует единообразие
оформления.

Отдельная точка входа `components/chart` не позволяет графикам попадать в основной
barrel-файл компонентов приложения. Библиотека построения графиков загружается лениво. Числовые значения высоты резервируют
место под график на время загрузки; обёртка может сжиматься внутри flex- и grid-контейнеров.
Всплывающие подсказки и легенды наследуют активную тему, включая пользовательские префиксы CSS-переменных.
`prefers-reduced-motion` отключает анимации, даже если вызывающий код их включает.

Для операционных временных рядов используйте прямые линии, явные единицы измерения и метки времени в локальном формате или UTC.
`ChartSeries` принимает `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` и
`Array<{ x: string | number; y: [number, number] | null }>` (для интервалов `rangeBar` и
`rangeArea`, тогда как верхнеуровневый `number[]` остаётся числовым для круговых и кольцевых
диаграмм). Используйте `null` (`y: null`) для отсутствующих замеров; не подставляйте ноль и не соединяйте
длинные разрывы. Указывайте доступное имя (`role="img"`, `aria-label`) и табличную
альтернативу, когда важны точные значения. Элементы управления выбором должны быть обычными
кнопками с поддержкой клавиатуры за пределами изображения. `ChartLegends` переносит длинные метки.

Поддерживаемые значения `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Типа `column` нет — используйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="ru" />

Слайды передаются как **дочерние элементы** (а не через свойство-массив `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Свойство | Тип | По умолчанию |
| -------- | --- | ------------ |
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

Управляйте состоянием открытия и индекса с помощью `useLightbox`, затем передайте
`getLightboxProps()` через spread-оператор в `<Lightbox>` (который принимает массив
`slides`). Свойства `controller` нет:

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
счётчик, опциональные кнопки скачивания и отправки.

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

Добавляет: контейнер с заданным соотношением сторон через `ratio` (без сдвига макета), запасной вариант при ошибке (URL в `fallbackSrc` или `fallback` как `ReactNode`), `overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, отображается даже при показе `fallback` или когда `src`/`srcSet` пусты), ленивую загрузку по умолчанию (отключается через `disableLazy`) и необязательный `placeholder` на время загрузки. (Свойство называется `ratio` — а не `aspectRatio`.) Обновление источника (`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`) увеличивает внутреннее поколение рендера, что синхронно перемонтирует базовый `<img>` и игнорирует устаревшие колбэки `onLoad`/`onError` от вытесненных запросов, предотвращая мелькание старых пикселей при быстрых переходах `A → B → A`.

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

`ImageAction` оборачивает `<Image>` в единый доступный компонент `ButtonBase` со значком `CameraIcon` по центру (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`, `aria-controls`/`aria-describedby`/`aria-haspopup`); действие удаления размещайте в виде соседней кнопки, а не вкладывайте интерактивные элементы внутрь.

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

Каждый тег имеет вид `{ id, name, slug, postCount, … }`; облако масштабирует теги пропорционально `postCount`. При `variant="list"` вместо облака отображается ранжированный список. `onTagClick` получает полный объект тега.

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
| `activeLast` | `boolean` | `false` | Оставлять последний элемент кликабельным |
| `backHref` | `string` | — | Отображает стрелку «Назад» перед заголовком |
| `action` | `ReactNode` | — | Слот действия справа |
| `linkComponent` | `ElementType` | — | Компонент `Link` маршрутизатора для клиентской навигации |

Передайте `linkComponent` (например, `Link` из react-router), чтобы переходы по ссылкам навигационной цепочки выполнялись на стороне клиента. Задайте родительским элементам реальные адреса назначения, а текущую страницу оставьте без `href`. Текущая страница объявляется с помощью `aria-current="page"`. Для кнопки «Назад», элементов цепочки и свёрнутых ссылок переполнения гарантируется интерактивная область размером не менее `24 × 24` px. На этом сайте включена правка Prism, сохраняющая читаемость обоих уровней в активной теме ещё до гидратации.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ru" />

Выпадающее меню. Сочетается с `<IconButton>` или любым триггером:

`<Menu>` настраивается через конфигурацию — передайте `items` (`MenuItemDef[]`) и управляйте состоянием открытия и привязки через хук `useMenu`. Дочерних компонентов `<MenuItem>` / `<MenuDivider>` нет:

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

Формат элемента: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`. Для контекстных меню по правому клику также экспортируется вариант `<ContextMenu>`.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ru" />

Многоколоночное выпадающее меню для сайтов со сложной структурой навигации. Оно управляется конфигурацией — передайте массив `data` (дочернего компонента `<MegaMenuColumn>` нет). Используйте `MegaMenu` (автоматический режим) либо явные варианты `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Компактные карточки для навигационных разделов. `<NavCard>` выполняет переход через `to` + `linkComponent` (а не `href`); `icon` имеет тип `ReactNode`. `<NavCardGrid>` автоматически переносит элементы на основе `minTileWidth` (без фиксированного числа `columns`):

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

Конструктор боковой навигации. `<DashboardLayout>` использует его внутри, но вы можете применять его и самостоятельно:

Управляется свойством `data` — массивом разделов, каждый из которых содержит необязательный `subheader` и массив `items` (активное состояние определяется из маршрутизатора автоматически):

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

Передавайте React-элементы иконок напрямую либо передавайте строковые ключи иконок вместе со словарём `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (без `render.navIcon` строковые ключи отображаются как обычный текст).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` — явные варианты раскладки.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="ru" />

Индикатор загрузки в верхней части страницы — отображается при переходах между маршрутами. Передавайте ему текущие `pathname` (и при необходимости `search`) из маршрутизатора; загрузка завершается при их изменении:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (по умолчанию 100 мс) предотвращает мерцание при быстрых переходах.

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

По умолчанию горизонтальный; передайте `orientation="vertical"` для вертикального расположения. `StepperActions` + `useStepper` обеспечивают логику кнопок «Далее», «Назад» и сброса.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ru" />

Отдельного компонента `<Tab>` нет. Либо передайте массив `tabs` из объектов `{ value, label, content }`, либо используйте дочерние компоненты `<TabPanel>` — `<Tabs>` построит панель вкладок по значениям `value` / `label` каждой панели и отрисует активную. `onChange` получает новое значение напрямую.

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

Хук `useTabs` управляет состоянием активного значения, если оно требуется вам вне компонента.

Неуправляемые вкладки выбирают доступный элемент. Если отключены все элементы, активной панели нет. Управляемые вкладки с отсутствующим или отключённым `value` также оставляют все встроенные панели неактивными. Для предпросмотра только для чтения или представления, ожидающего гидратации, храните выбор в управляемом состоянии `value` и `onChange`, отрисовывая исходное содержимое вне отключённой панели вкладок (или через внешний `panelId`); последующее включение вкладок активирует этот выбор. Передайте `panelId` в `TabItem`, чтобы связать вкладку с внешней панелью, когда `content` не указан, и задайте `compactBelow` (`Breakpoint | number`), чтобы измерять flex-слот панели вкладок (исключая `action`) через `ResizeObserver` и переключаться на `NativeSelect` ниже пороговой ширины — с плавным переносом фокуса при смене режима, сохранением выбора без вызова `onChange` и переключением ролей панелей на `role="region"` (закрываемые вкладки остаются вкладками при любой ширине).

Для вкладок с индивидуальным закрытием установите `closable: true` для каждого элемента и передайте `onClose(value)`. Значок закрытия является частью самой вкладки, а клавиша **Delete** запрашивает закрытие, когда фокус находится на вкладке. Нажатие на закрытие не выбирает неактивную вкладку. `closeDisabled` приостанавливает возможность закрытия, сохраняя доступность выбора; `closeLabel` задаёт локализованное имя для доступности. Те же параметры работают и для дочерних элементов `TabPanel`. Закрытие — это запрос: вызывающий код отвечает за подтверждение и удаление, а в управляемом режиме — также за выбор вкладки. После удаления фокус переходит на следующую доступную вкладку или на предыдущую при закрытии последней. Когда все вкладки удалены, вызывающий код должен перевести фокус на элемент создания вкладки или на другое логичное следующее действие. По умолчанию вкладки остаются незакрываемыми.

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

Оберните содержимое в `<ScrollSpyProvider>`, пометьте каждую отслеживаемую область с помощью `<ScrollSpySection id="…">` и считывайте видимый раздел из хука `useScrollSpy()` (`activeId`) для управления собственной навигацией. Готового универсального навигационного виджета `<ScrollSpy items={…}>` нет:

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

Отслеживает видимый в данный момент раздел через `activeId`. Используется на страницах документации.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ru" />

Прокручивает окно обратно к началу при каждом изменении маршрута — передайте текущий `pathname` из маршрутизатора:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Этот компонент сбрасывает прокрутку при навигации — это не плавающая кнопка «наверх». Для неё смотрите хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="ru" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кроссбраузерная стилизация нативной прокрутки. На устройствах с точным указателем ползунок прозрачен в состоянии покоя и появляется при наведении на контейнер или при фокусе клавиатуры внутри него. Изменение видимости не влияет на размер области прокрутки. При сенсорном вводе и в режиме принудительных цветов нативные элементы управления остаются заметными.

`autoHide` по умолчанию равен `true`; задайте `autoHide={false}` для постоянного отображения ползунка. `hideScrollbar` по-прежнему явно скрывает полосу прокрутки, сохраняя саму прокрутку. Общий базовый CSS обеспечивает такое же поведение для вложенных областей с переполнением.

## Ввод и формы {#input--form}

### `Field` (пространство имён: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="ru" />

`Field` — это **пространство имён** для полей ввода, интегрированных с react-hook-form: вы используете `<Field.Text>`, `<Field.Select>`, `<Field.Number>` и т. д., а не единый полиморфный элемент `<Field>`. Каждое поле считывает состояние из окружающего провайдера react-hook-form `FormProvider` по свойству `name`:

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

Среди доступных компонентов — `Field.Text`, `Field.Select`, `Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`, `Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`, `Field.Slider`, `Field.DatePicker`, `Field.TimePicker`, `Field.DateTimePicker`, `Field.Code`, `Field.Upload`, `Field.Phone`, `Field.CountrySelect`, `Field.Editor` и другие.

Каждое текстовое поле расширяет свойства `TextField` из MUI и добавляет следующие:

| Свойство | Тип | Примечания |
| ---- | ---- | ----- |
| `name` | `string` | Привязывает компонент к полю react-hook-form (обязательно) |
| `rules` | `RegisterOptions` | Правила валидации react-hook-form для конкретного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Унаследованы от `TextField` из MUI |

Когда вы оборачиваете форму в [`<SchemaProvider>`](./forms.md), сообщения из схемы Zod передаются в поля (с поддержкой i18n); `rules` переопределяет их на уровне конкретного поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ru" />

Небольшой чип статуса или категории (не HTML-элемент `<label>` для формы). Используйте `color` + `variant` для плашек статуса; в качестве пресетов доступны `StatusLabel` и `BooleanLabel`:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Изолированная точка входа — `@omnitron-dev/prism/components/label`. Поддерживаются варианты `soft` (по умолчанию), `filled`, `outlined` и `inverted`. Цветные метки в варианте `soft` вычисляют контраст относительно их полупрозрачной заливки, наложенной поверх поверхности `paper` темы, а не относительно одного лишь цвета `paper`. Они подбирают тон с контрастом не менее 4.5:1 для мелкого текста, при необходимости используя расширенную тональную шкалу Prism. Это также учитывает пресеты с инвертированными тональными ролями для тёмного режима. Метки `inverted` используют для сравнения свою белую поверхность.

Цвета остаются привязанными к CSS-переменным темы и пользовательскому префиксу. Обычные палитры MUI без подходящего тона или фирменные цвета, которые могут быть вычислены только браузером, откатываются к семантическому цвету текста. Свойство `sx` может переопределять оформление; при изменении цвета поверхности или текста обязательно проверяйте итоговый контраст. Дублируйте цветовой статус текстовым обозначением и используйте читаемые размеры шрифта внутри масштабируемых визуализаций.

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

Когда `debounce > 0`, обработчик `onChange` вызывается через указанное количество миллисекунд после того, как пользователь прекратил ввод (и получает исходную строку), что избавляет вас от необходимости подключать `useDebounce` в каждом месте вызова. Кнопка очистки встроена. `aria-label` задаёт имя поля независимо от его `placeholder`; `clearTooltip` задаёт имя и подсказку для кнопки очистки.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ru" />

`<DateRangePicker>` — это диалоговое окно, управляемое хуком `useDateRangePicker`: передайте возвращаемый хуком объект через spread-оператор (даты являются значениями Day.js):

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

`variant` принимает значения `'input'` (по умолчанию) или `'calendar'`; передайте `translations` для локализации диалога (включая `loading`, `loadError` и `retry` для подгружаемого по требованию бандла `@mui/x-date-pickers`, который загружается при первом открытии диалога: клавиша Escape и кнопка отмены остаются доступными во время загрузки, кнопка применения ждёт загрузки и валидации полей, а при ошибке загрузки отображается баннер с `role="alert"` и кнопкой повтора). Также экспортируется `<DateRangeInput>` — встроенная форма с двумя полями, которая открывает диалог по нажатию Enter или Space и синхронизирует внешние обновления `startDate`/`endDate` даже во время загрузки.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ru" />

Для ввода длительности (TTL, таймауты). Значение задаётся **в секундах** (`null` = постоянно / бессрочно):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` получает `number | null` (в секундах). Передайте `labels` для локализации названий единиц измерения.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ru" />

Выпадающий список стран по стандарту ISO 3166 с флагами и поиском. Компонент **не содержит встроенных ресурсов** — потребитель сам передаёт список `options` (и опционально резолвер `getFlagSrc`); Prism не включает данные о странах в бандл:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значение и аргумент `onChange` представляют собой двухбуквенный код ISO 3166-1 alpha-2 в нижнем регистре.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ru" />

Форматированный текстовый редактор на базе TipTap и рендерер только для чтения. Свойство `toolbar` принимает **пресет** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) или явную конфигурацию `{ items: [...] }`, а не просто массив:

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

Изменения передаются синхронно при каждой транзакции редактора; выполняйте debounce для ресурсоёмкого сохранения или предпросмотра на стороне хоста, а не в основном черновике. Отключённые элементы панели инструментов передают `disabled` напрямую в `ButtonBase`, поэтому недоступные команды пропускаются при навигации клавишей Tab и не могут быть активированы; `useToolbarState` вычисляет `canUndo` и `canRedo` независимо, поэтому пустой стек отмены никогда не блокирует повтор действия.

Чтобы уменьшить размер бандла на маршрутах, где не требуется подсветка синтаксиса или редактирование:

- Импортируйте `Editor` из `@omnitron-dev/prism/components/editor/plain` — вы получите те же пресеты панели инструментов и обычные редактируемые блоки кода (с сохранением атрибута языка блока кода) без включения грамматик lowlight и выбора языка в бандл.
- Импортируйте `TipTapRenderer` и `registerTipTapNode` из `@omnitron-dev/prism/components/tiptap-renderer` для отображения только для чтения без загрузки зависимостей редактора.

Формат хранения — JSON-документ TipTap: он переносим между режимами редактирования и просмотра, пригоден для полнотекстового индексирования и безопаснее сырого HTML. (Обратите внимание: экспортируемый рендерер называется `TipTapRenderer` — с заглавной буквой T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ru" />

Используйте выделенную точку входа для отображения сохранённых документов TipTap, Markdown или HTML. Импортируйте таблицу стилей один раз в точке входа приложения, если контент содержит код с подсветкой синтаксиса. Рендерер сам выбирает формат по полученному содержимому.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Свойства: `content`, `compact`, `className`, `sx`, `markdownComponents` и `routerLinkComponent` (передайте компонент `Link`, интегрированный с роутером, чтобы внутренние переходы оставались на стороне клиента).

Для рендеринга Markdown и санитизированного HTML без грамматик подсветки синтаксиса импортируйте `MarkdownView` (с `MarkdownProps`) из `@omnitron-dev/prism/components/markdown-view` — он выполняет цепочку `rehypeRaw` → `rehypeSanitize` → пользовательские `rehypePlugins`, поддерживает `embeddedMedia="text"` и опциональный параметр `math` (лениво загружающий KaTeX вместе со стилями `@omnitron-dev/prism/components/research/styles.css` для формул `$...$`, `$$...$$`, `\(...\)`, `\[...\]` и огороженных блоков `math`/`latex`/`tex`, при этом защищая денежные значения вроде `\$5` и копируя чистый TeX в буфер обмена), но не включает `rehype-highlight` (`Markdown` из `content-renderer` оборачивает `MarkdownView` подсветкой синтаксиса и использует то же свойство `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ru" />

Палитра команд в стиле `Cmd+K`. Она самостоятельно управляет состоянием открытия через `triggerKey` (по умолчанию `'k'` + мета-клавиша платформы) — достаточно передать `actions`:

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

Каждое действие имеет вид `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`. Поддерживается нечёткий поиск по `title` + `keywords`, навигация стрелками + Enter, а Esc закрывает палитру. Для управляемого режима передайте `open` / `onOpenChange`.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ru" />

Панель фильтров над административными таблицами — с типами фильтров `search`, `select`, `multi-select`, `date-range`, `boolean` и `number-range`. Состояние централизовано: вы объявляете `filters` (массив `FilterConfig[]`), храните единый объект `values` и обновляете его через один обработчик `onChange`:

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

Каждый фильтр имеет структуру `{ key, type, label, options?, … }`. Модуль также экспортирует `AdminDataTable`, `StatusChip` и `AmountCell` для поверхностей административных таблиц (либо вы можете импортировать отдельно `AdminDataTable` из `@omnitron-dev/prism/components/admin-filters/admin-data-table` и `StatusChip` из `@omnitron-dev/prism/components/admin-filters/status-chip`, чтобы не включать всю панель фильтров и barrel-файл иконок в чанк маршрута). Передайте `selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) в `AdminDataTable`, чтобы локализовать чекбоксы выбора строк и объявления о выборе. (Экспорта `<AdminFilters>` и встроенного сохранения представлений нет.) Элементы управления переносятся в пределах доступной ширины. Фильтр `search` растягивается, занимая свободное пространство; фильтры выбора и диапазонов сжимаются, чтобы не выходить за границы контейнера. Используйте не более одного поля поиска с debounce на панель инструментов.

Диапазоны дат сохраняют значения в `<key>From` и `<key>To`; числовые диапазоны — в `<key>Min` и `<key>Max`. Обновление диапазона дат передаёт оба конца в одном вызове `onChange`, сохраняя значения остальных фильтров. Передайте `dateRangeTranslations` и `dateRangePickerTranslations` в `<FilterToolbar>`, чтобы локализовать поля ввода `date-range` и всплывающие календари; свойство `placeholder` на конкретном элементе `date-range` переопределяет общий плейсхолдер диапазона дат. Частично заполненный диапазон, включая числовой ноль, считается активным и может быть сброшен. Обработчик `onReset` позволяет хосту восстановить собственные значения по умолчанию.

## Макет и вспомогательные компоненты {#layout--utility}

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
- `temporary` (по умолчанию) — отображается поверх контента, закрывается по клику на затемнённую область
- `persistent` — сдвигает контент
- `permanent` — отображается постоянно

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ru" />

Обёртка контента с вертикальным стеком (единый отступ `gap` между секциями,
опциональное свойство `fill`). Она **не** отрисовывает заголовок или шапку
с навигационной цепочкой — скомпонуйте `<Breadcrumbs>` + заголовок над ней
или используйте макет. Для навигационной цепочки применяйте отдельный компонент
`<Breadcrumbs>` (описанный выше):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ru" />

Используйте `DocSidebar` для страниц и `DocSectionNav` для заголовков внутри текущей
страницы. Задайте каждой странице стабильный идентификатор и `href`, чтобы её можно было
открыть в другой вкладке. Передайте идентификатор текущей страницы в `activeId`. Для раздела,
который только группирует темы, передайте его `children` и опустите `href`.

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

В статическом макете Lumen `DocSidebar` регистрирует инициализатор для
текущей страницы автоматически. Пользовательское оглавление может использовать такое же
поведение. Поместите его корневой элемент **внутри** прокручиваемого `nav` или `aside`.
Используйте стабильный заголовок и идентификатор первого элемента на сервере и клиенте.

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
переходы по фрагментам внутри боковой панели и ручную прокрутку читателя. Серверный
хук возвращает пустой объект при отсутствии собирающего рендерера или при отключении.
Если скрипты отключены, текущая ссылка остаётся выделенной и рабочей.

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
Также экспортируется удобная обёртка `<SimpleAccordion>`: она назначает
детерминированные `id` на основе `useId()` и `aria-controls` для `AccordionSummary`,
сохраняя любой внешний `id` для глубоких ссылок при SSR и гидратации.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ru" />

Модуль `animate` экспортирует `AnimateBorder` — компонент `Box` с анимированной
градиентной рамкой — и `MotionLazy`, провайдер для ленивой загрузки возможностей
framer-motion (общей обёртки появления вроде `<Animate type="fade-up">` нет):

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
`currentColor` — можно передать любой CSS-цвет, например токен темы
через `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Позволяет перекрашивать иконки без экспорта отдельных копий для каждого цвета.

### Выдвижная панель настроек — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ru" />

Выдвижная панель настроек приложения (режим темы, макет, цветовая палитра).
Оберните приложение в `<SettingsProvider>`, смонтируйте `<SettingsDrawer>`
один раз и открывайте её с помощью хука `useSettingsDrawer` — единого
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
из `@omnitron-dev/prism/state`) и сохраняется в localStorage. Передайте `labels`
в `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`), чтобы локализовать заголовок
панели (связанный с `aria-labelledby` элемента paper), элементы управления и названия режимов темы.

### Список изменений — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ru" />

Отрисовывает ленту изменений (единого компонента `<Changelog>`
нет — скомпонуйте `<ChangelogTimeline>` из дочерних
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

## Доступность — во всём каталоге {#accessibility--across-the-catalog}

Каждый интерактивный компонент:

- **Управление фокусом** — `useFocusTrap` в модальных окнах и выдвижных панелях,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) при закрытии.
- **Навигация с клавиатуры** — полноценная поддержка для меню, вкладок,
  пошаговых индикаторов, палитры команд и лайтбокса.
- **ARIA-роли** — корректные атрибуты `role` / `aria-*`.
- **Текст для программ чтения с экрана** — стилевой хелпер `srOnly`, `SkipLink` и
  `announceToScreenReader` (`@omnitron-dev/prism/core`) для кнопок только с иконкой
  и индикаторов состояния.
- **Уменьшение движения** — анимации учитывают `prefers-reduced-motion`.

Кнопки, поля ввода и выпадающие списки наследуют основу доступности MUI v9,
которая соответствует стандарту WCAG 2.1 AA из коробки.

## Ссылки ref (React 19) {#refs-react-19}

Каждый компонент Prism предоставляет доступ к базовому DOM-элементу через
стандартное свойство `ref`. React 19 передаёт `ref` напрямую через props —
никакой **обёртки `forwardRef` нет**, и вызывающему коду также
не требуется `React.forwardRef`.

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

Компоненты, предоставляющие императивный обработчик, указывают его
тип через поле `ref?: Ref<HandleType>` в интерфейсе своих свойств —
эргономика вызова идентична, без лишнего шаблона `useImperativeHandle` на стороне потребителя.

## Свойства слотов MUI v9 {#mui-v9-slot-props}

Для компонентов со слотами (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) Prism реэкспортирует API `slotProps` из MUI v9.
Устаревшие формы `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
по-прежнему работают для обратной совместимости, но выводят предупреждение об
устаревании в режиме разработки MUI v9 — переходите на `slotProps={{ input: { … } }}`
и т. д. по мере работы с каждым потребителем.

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

Аналогичный переход относится к Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`) и Autocomplete
(`componentsProps` → `slotProps`).

## Импорты компонентов {#per-component-subpaths}

Используйте индексный модуль компонентов для элементов управления ниже. В [индексе пакета](../../reference/api-index.mdx) перечислены выделенные точки входа для более крупных возможностей, таких как карта и исследовательский редактор.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Также экспортируется {#also-exported}

Эти компоненты экспортируются из `@omnitron-dev/prism/components` и не имели
отдельного раздела выше. Они приведены с реальными сигнатурами вместо вымышленных
примеров — важно зафиксировать сам факт их наличия.

### Списки и макет {#lists-and-layout}

| Компонент | Сигнатура | Описание |
| --------- | --------- | -------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Оконный список поверх `@tanstack/react-virtual`. Измеряет строки при монтировании, поэтому **поддерживается переменная высота** и строка может расширяться без нарушения прокрутки. Сохраняйте `getKey` стабильным и передавайте новый массив `items` при переупорядочивании, чтобы кэшированные измерения строк сохранялись при прокрутке и несвязанных рендерах родителя. Задавайте `maxHeight`, если родительский контейнер не ограничен по высоте, например внутри Dialog (применяет `contain: 'content'` вместо `'strict'`, чтобы области просмотра с автовысотой оставались видимыми). `onEndReached` измеряет реальное расстояние прокрутки относительно `loadMoreThreshold` и срабатывает один раз при достижении порога (и повторно, если добавленный хвост остаётся в пределах диапазона) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Оборачивает каждый прямой дочерний элемент в ячейку сетки |
| `ContentRoot` | styled `div` | Типографический контейнер, в который рендерер контента выводит содержимое |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навигация по документам](#doclayout) с опциональной компактной полосой |

### Контент {#content}

| Компонент | Сигнатура | Описание |
| --------- | --------- | -------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (в `@omnitron-dev/prism/components` и `content-renderer`) добавляет подсветку синтаксиса; `MarkdownView` экспортируется **только** из `@omnitron-dev/prism/components/markdown-view` (не из `@omnitron-dev/prism/components`) и отрисовывает очищенный Markdown + HTML без грамматик подсветки; оба принимают `math` для ленивой загрузки KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Одно эмодзи из набора без загрузки всего датасета выбора (отдельный подпуть `@omnitron-dev/prism/components/emoji`; состояние ошибки загрузки Twemoji SVG изолируется для каждого глифа `native`) |
| `FlagIcon` | `{ code, … }` | Флаг страны, используемый в `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, который переключается на резервную иконку при ошибке загрузки источника |

### Обратная связь и наложения {#feedback-and-overlays}

| Компонент | Сигнатура | Описание |
| --------- | --------- | -------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Уведомление внутри потока контента, а не у края страницы. Правила для ошибок форм см. в [Формах](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для поверхностей, над которыми нет `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Всплывающее окно, для которого предназначен `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Перекрывающиеся аватары со счётчиком переполнения |

### Графики {#charts}

| Компонент | Сигнатура | Описание |
| --------- | --------- | -------- |
| `ChartLegends` | `{ … }` | Строки легенды, которые можно использовать отдельно от графика |
| `ChartLoading` | `{ sx, className, type }` | Скелетон в форме графика |

### Внутренние компоненты навигации {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` и `NavSectionMini`
составляют API навигации и описаны выше. Части, из которых они собраны —
`Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` —
экспортируются, чтобы проект мог построить навигацию нестандартной формы,
не охваченную четырьмя пресетами. Прибегайте к ним только в таких случаях;
пресеты уже включают необходимое поведение доступности.

### В других разделах {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` и `MapCoverageLayer` описаны на отдельной
странице: [Карты](./maps.md). Поля ввода `Field.*` находятся в разделе [Формы](./forms.md).

## Исследовательские документы {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ru" />

`@omnitron-dev/prism/components/research` добавляет конвейер Markdown → типизированный документ → React с сохранением исходного кода (а также экспортирует автономный компонент `ResearchDiagram` с поддержкой `embeddedMedia?: 'inline' | 'text'`, который допускает строгие чисто текстовые блок-схемы до загрузки Mermaid и оставляет диаграммы на других движках в виде блоков исходного кода). Импортируйте `@omnitron-dev/prism/components/research/styles.css` один раз. Поддерживаются GFM, стабильные Unicode-якоря заголовков, выноски, вкладки, KaTeX и строгие диаграммы Mermaid. `parseResearchMarkdown(source, documentId)` возвращает дерево документа, структуру заголовков и диагностику; атрибуты узлов сохраняют позиции в исходном тексте.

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

Используйте `$...$` / `$$...$$` для математических формул, блок кода `mermaid` для диаграмм и блок кода `prism` с содержимым `{"type":"quantity","version":1,"props":{"value":3}}` для зарегистрированного виджета. `:::note`, `:::warning` и `:::tabs` с вложенными `:::tab{label="..."}` используют синтаксис директив. Пользовательские виджеты — это обычные React-компоненты, принадлежащие хост-приложению, с явной версионированной валидацией пропов. Исходный текст не может импортировать JavaScript, регистрировать компоненты или предоставлять права доступа. Реестры принадлежат каждому конкретному документу, а не глобальному состоянию процесса. `TipTapRenderer` также предоставляет `nodeRenderers` и `inheritRegisteredNodes`: существующие глобальные регистрации по умолчанию продолжают поддерживаться, тогда как `ResearchDocument` отключает наследование.

Необработанный HTML и неподдерживаемые конструкции остаются инертными и сопровождаются диагностикой исходного текста. Неподдерживаемые движки диаграмм сохраняют свой исходный код; Pintora не интерпретируется как Mermaid. TeX выполняется с отключённым режимом доверия (`trust`) и ограничениями на раскрытие макросов и размер. Исходный код Mermaid не может изменять конфигурацию рендерера; итоговый SVG проходит санитизацию и отображается как изолированное SVG-изображение, сохраняя стили макета без вставки управляемого документом CSS на страницу. Активные элементы и ссылки удаляются; граница изображения в браузере отключает скрипты и внешние ресурсы. Переключения темы выполняются последовательно. Диаграммы выравниваются по центру вплоть до своей естественной ширины и на узких экранах сжимаются до 75% перед появлением горизонтальной прокрутки; пользовательские рендереры могут переиспользовать `diagramMediaStyle(viewBox, fit)` и `useDiagramFontRevision(fontFamily)` из `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"` при рендеринге контента, использующего явные якоря заголовков `{#id}`, ссылки на фрагменты с пространствами имён и выноски в стиле Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вложенные выноски с дополнительными двоеточиями, буквальные незакрытые открывающие маркеры, нетронутые блоки кода внутри кода/формул/необработанного HTML, а также выноски сразу после завершённого HTML-комментария или простого парного `<div>`). Для рендеринга недоверенных или приватных сообщений `Markdown` из `@omnitron-dev/prism/components/content-renderer` и `MarkdownView` из `@omnitron-dev/prism/components/markdown-view` поддерживают `embeddedMedia="text"`, чтобы отображать описания изображений, оставляя обычные ссылки кликабельными. Ограничения на исходный код, AST, блоки и рёбра ограничивают принимаемые входные данные, **а не время выполнения**: Mermaid работает в основном потоке браузера. Виджеты, принадлежащие хост-приложению, должны самостоятельно соблюдать политики доступности, ресурсов, сети и разрешений хоста. Этот рендерер отвечает за представление, а не за проверку доказательств или предметную семантику доказательств. Хост-приложение владеет неизменяемым идентификатором ревизии, проверкой дайджеста, авторизацией и публикацией. Неизвестные или завершившиеся с ошибкой блоки сохраняют исходный код, а не маскируются под успешную проверку.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ru" />

Блочный научный редактор на базе Tiptap/ProseMirror, использующий тот же контракт Markdown, математических формул, диаграмм и виджетов, что и `ResearchDocument`.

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

`initialSource` намеренно задаёт только начальное значение, а не является управляемой строкой при каждом нажатии клавиши. Заменяйте React-атрибут `key` при загрузке другой редакции или явном разрешении конфликта. `onChange` получает синхронный неизменяемый снимок `ResearchSnapshot` (`format`, `blocks`, `getSource()`); операция сохранения не ждёт отложенного обновления. Сохраняйте возвращаемый Markdown, а не внутренний JSON ProseMirror. Хост-приложение отвечает за ревизии, авторизацию, запросы на сохранение, конфликты и совместную работу.

| Проп | Назначение |
| ---- | ---------- |
| `initialSource` | Начальный Markdown. Для неизменённых блоков сохраняется исходный текст. |
| `onChange` | Снимок транзакции; сохраняйте последний снимок в `ref`, чтобы избежать повторного рендеринга всего приложения. |
| `ref` | `getSnapshot()`, `focus()` и `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Блокирует как элементы управления, так и редактируемую область. |
| `maxSourceLength` | Ограничение длины исходного текста в кодовых единицах UTF-16, ограниченное глобальным лимитом исследовательского парсера. |
| `labels`, `previewLabels` | Подписи элементов управления редактора и общие подписи научного предпросмотра. |
| `widgets` | Явный реестр `ResearchWidgets` с областью действия на уровне документа. |
| `insertions` | Дополнительные заготовки блоков `{ id, label, source, keywords? }`, предоставляемые хост-приложением. |
| `blockControls` | Показывать одну контекстную боковую панель блока (по умолчанию `true`). Клавиатурные команды остаются доступными и при скрытии. |
| `className`, `sx` | Настройка внешнего вида, совместимая с темой. |

Введите `/` в пустом абзаце, чтобы открыть палитру вставки. Заголовки, списки, списки задач, код, строчные формулы и простые таблицы GFM имеют редактируемую структуру. Блочные формулы, диаграммы, зарегистрированные виджеты и неподдерживаемый синтаксис сохраняют исходный код в виде атомарных блоков с научным предпросмотром и диалоговым окном исходного кода. Контекстная боковая панель предоставляет меню вставки и меню блока для наведённого или выбранного блока. Перетаскивайте ручку захвата для изменения порядка; на сенсорных устройствах используйте меню. Сочетание Ctrl/Command + Alt + Up/Down перемещает текущий блок без указателя. Все три способа используют транзакции ProseMirror на основе идентификаторов, отклоняют устаревшие идентификаторы и сохраняют курсор внутри перемещённого абзаца. Каждая отдельная операция с блоком является независимым шагом отмены, отделённым от соседнего набора текста. Подписи `blockMenu` и `dragBlock` поддерживают локализацию. Для всего документа монтируется только одна боковая панель; научный контент не копируется во второе редактируемое DOM-дерево. Правки всего документа и исходного кода блока являются явными операциями. Переключение в режим `readOnly` закрывает открытые диалоги редактирования и блокирует команды транзакций. Неподдерживаемые объединения ячеек таблиц и операции, превышающие бюджет, отклоняются, а не сглаживаются и не обрезаются молча; если фильтр ProseMirror отклоняет транзакцию редактирования документа, исходного кода блока или ссылки, редактор генерирует `source_rejected` и оставляет диалог открытым, сохраняя введённые пользователем данные.

Незатронутые блоки сохраняют исходные переводы строк и синтаксис. Отредактированные поддерживаемые блоки сериализуются с экранированием Markdown. Это **не** гарантия побайтового сохранения после каждой правки: перенос через HTML-буфер обмена может канонизировать обычный Markdown. Атомы формул, непрозрачный научный исходный код и поддерживаемое форматирование сохраняются. Ссылочные ссылки, выровненные таблицы и неизвестные конструкции остаются блоками исходного кода, а не подвергаются деструктивной аппроксимации. Идентификаторы блоков сессии не являются стабильными идентификаторами публикации или цитирования; храните неизменяемый идентификатор редакции и локаторы исходного текста в модели приложения.

Научные предпросмотры активируются при приближении к области просмотра. React не перерисовывает родительский документ при каждой транзакции; сериализация неизменённых блоков кэшируется по неизменяемому узлу ProseMirror. Затраты на сериализацию и структурную валидацию по-прежнему пропорциональны размеру документа, а представления узлов React также имеют свою стоимость. Измеряйте задержку ввода в браузере отдельно от парсинга или сериализации; гарантии редактирования за константное время или работы с документами произвольного размера не даются.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ru" />

Настраиваемая поверхность React Flow для типизированных связей знаний. Модель данных не зависит от координат узлов React Flow. Связь является узлом первого класса с упорядоченными именованными вхождениями входов и выходов; она не сводится к несвязанным попарным рёбрам.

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

Компонент не верифицирует связь. Хост-приложение определяет, представляет ли она цитирование, гипотезу, вывод или иной тип связи. Повторяющиеся участники в разных ролях сохраняются, а циклы разрешены. Валидация входных данных отклоняет дублирующиеся идентификаторы и висячие ссылки. Идентификаторы сущностей и связей имеют независимые пространства имён.

| Проп | Назначение |
| ---- | ---------- |
| `data` | `KnowledgeGraphData` с сущностями и связями. |
| `visibleBudget` | Максимальное число видимых узлов сущностей и связей; по умолчанию 300. |
| `labels` | Локализованные элементы управления, инструкции и диагностические сообщения. |
| `onSelect` | Выбор сущности или связи, включая снятие выделения. |
| `layout` | Координаты для `KnowledgeProjection`, предоставляемые хост-приложением. |
| `onLayoutChange` | Визуальные координаты после перетаскивания; не является семантической мутацией графа. |
| `renderDetails` | Инспектор хост-приложения для выбранного объекта. |
| `height` | Высота карты, по умолчанию 560px. |
| `edgeLabelGap` | Минимальный зазор в пространстве холста между измеренными метками ролей и узлами; по умолчанию 8. |
| `edgeLabelMaxWidth` | Максимальная ширина метки до переноса строк в единицах холста; по умолчанию 240. |
| `className`, `sx` | Стилизация и интеграция с темой. |

Индекс с возможностью поиска и карта используют общее выделение. Элемент управления разворачиванием открывает доступную полноэкранную рабочую область, диалоговое окно которой получает доступное имя из видимого заголовка графа (`aria-labelledby`), сохраняя текущее выделение и раскладку; клавиша Escape или кнопка сворачивания закрывает диалог и возвращает фокус клавиатуры на кнопку разворачивания (`labels.title`, `labels.expand` и `labels.collapse` локализуют эти элементы управления). Доступные с клавиатуры элементы управления индексом и режим списка служат альтернативой пространственной навигации. Ограниченная окрестность допускает связь только вместе со всеми её конечными узлами. Пользовательский интерфейс явно сообщает об опущенных связях. Большой граф открывается с индекса, из которого пользователь выбирает окрестность; отсутствие ребра в этом представлении не означает отсутствия связи. Передавайте только авторизованные данные: этот бюджет отображения не является контролем доступа, ограничением хранения или заменой серверной пагинации. Сетка по умолчанию является детерминированной начальной раскладкой, а не причинно-следственным упорядочением. Используйте `entityNodeId` и `relationNodeId` при передаче координат.

Метки ролей используют общий измеренный слой размещения. Каждое упорядоченное вхождение сохраняет свой полный текст и идентичность, включая повторяющихся участников. Prism измеряет ограничивающий прямоугольник отрендеренной метки, переносит длинные названия ролей и размещает метки без наложения на другие метки и узлы. Смещённые метки соединяются пунктирной выносной линией с серединой своего пути. Размещение детерминировано для измеренной геометрии; оно не претендует на глобально минимальную раскладку и не кодирует семантический приоритет через положение.

Компонент пересчитывает размещение при изменении путей, текста, шрифтов или размеров узлов. Панорамирование и масштабирование трансформируют ту же мировую геометрию. Кнопка вписывания в экран учитывает метки, выходящие за пределы границ узлов; последующие правки сохраняют текущую область просмотра пользователя. Все допущенные рёбра остаются смонтированными, чтобы отсечение по области просмотра не могло незаметно отбросить роли или изменить их размещение. `visibleBudget` по-прежнему ограничивает допустимую проекцию инцидентности. Выберите линию, чтобы просмотреть её связь и полный упорядоченный список портов; индекс с поиском остаётся клавиатурной альтернативой. Используйте `useKnowledgeNavigation` из `@omnitron-dev/prism/components/knowledge-graph` для управления навигацией по вложенным окрестностям (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) с сохранением фокуса.

### Выбор движка и область применения {#engine-choices-and-scope}

Научный редактор расширяет существующий стек Tiptap/ProseMirror, позволяя избежать второй несовместимой модели документа. BlockNote предоставляет готовый блочный интерфейс поверх ProseMirror; Lexical предлагает другую модель состояния редактора и систему плагинов; Slate/Plate, Milkdown, Editor.js и Quill задают иные контракты интеграции. Ни один из этих вариантов не является автоматически более быстрым для данной нагрузки. Выбранный путь объединяет управляемый хост-приложением дизайн MUI в стиле Prism, сохранение Markdown и научный рендеринг в рамках единого контракта. Подписки на транзакции и изолированный рендеринг React спроектированы с опорой на [руководство по производительности Tiptap](https://tiptap.dev/docs/guides/performance).

Для инспектируемых интерактивных диаграмм связей используется React Flow. На основе его [руководства по производительности](https://reactflow.dev/learn/advanced-use/performance) реализованы стабильные компоненты узлов, мемоизированные проекции и ограниченные области просмотра. Рендереры на базе Canvas или WebGL, такие как Cytoscape или Sigma, остаются возможным выбором на уровне хост-приложения для агрегированных обзоров после замеров реального масштаба. Текущий компонент не является неограниченным холстом на миллион узлов или движком семантического вывода. Оба компонента поддерживают задаваемые приложением подписи, данные, политики и реестры расширений; ни один из них не требует конкретного предметного бэкенда.

Исследовательский редактор Prism представляет собой независимо реализованный интерфейс на открытом ядре Tiptap/ProseMirror. Он не включает платный шаблон Tiptap Notion. Стиль взаимодействия с блоками не является ни форматом хранения, ни моделью доказательств. Совместная работа в реальном времени, постоянные идентификаторы блоков, офлайн-черновики, предметно-ориентированные семантические команды и проверка доказательств требуют явных протоколов со стороны хост-приложения и не подразумеваются самими элементами управления блоками. Браузерный приёмочный набор тестов охватывает реальное перетаскивание, перемещение с клавиатуры, узкие тёмные макеты, доступность и точные сериализованные снимки исходного текста. Отдельный тестовый сценарий ввода на 2000 блоках фиксирует время от beforeinput до кадра анимации; это локальные диагностические измерения, а не полевая метрика INP и не заявление о самом быстром редакторе.

### Дополнительные экспортируемые компоненты {#additional-exported-components}

| Компонент / вспомогательная функция | Точка входа | Назначение |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Селектор эмодзи с поиском (набор данных ~80 kB в gzip; импортируйте через этот подпуть, чтобы ограничить загрузку конкретным маршрутом) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Отрисовщик отдельного глифа эмодзи без поискового каталога селектора |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Санитизированный рендерер Markdown + HTML без грамматик подсветки синтаксиса (поддерживает `math` для ленивой загрузки KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Изображения с сохранением соотношения сторон и доступные кнопки действий для аватаров/баннеров (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Изолированные поля формы для загрузки файлов без бандлов выбора даты/времени или редактора |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Переиспользуемые стили мобильной нижней панели ниже `sm` для `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Опциональный вспомогательный стиль для чипов, позволяющий переносить длинные метки без пробелов и сохранять иконки и кнопки удаления без сжатия |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Автономный блок диаграмм Mermaid с белым списком текстовых блок-схем при `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Непересекающееся размещение подписей на карте с учётом приоритета вокруг элементов управления MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Структурированное отображение документов TipTap только для чтения без зависимостей редактора |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Доступная таблица числового сравнения в общем диапазоне с различными SVG-фигурами |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Доступная панель пагинации с непрозрачным курсором (`first`, `previous`, `next`, `pending`, `labels`, `status`) и сохранением фокуса |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Независимые от серверной среды вспомогательные функции точного форматирования десятичных чисел и сумм монет (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Независимая от серверной среды фабрика монитора обновлений без React и MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Горизонтальная лента элементов с CSS-привязкой прокрутки, адаптивным `itemWidth` и стрелками прокрутки, реагирующими на наведение |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Учитывающий локаль чип статуса обратного отсчёта с переходами `later` → `soon` → `urgent` → `overdue` и всплывающей подсказкой `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Сворачиваемый слот размещения в форматах `tile`/`banner`/`compact` с состоянием загрузки, сохраняющим макет |
| `useAccordion` | `@omnitron-dev/prism/components` | Вспомогательный хук состояния управляемого/неуправляемого аккордеона |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Императивный триггер предохранителя и вспомогательные функции разбора кадров стека |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Плагин спойлеров для Markdown и вспомогательные функции преобразования HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Настраиваемые примитивы и расширения панели инструментов TipTap |

## Точечный импорт компонентов {#opt-in-component-imports}

Console импортирует компоненты через выделенные точки входа пакета. Каждая точка входа содержит как JavaScript-код, так и декларации типов в публикуемой сборке, поэтому приложения могут использовать навигацию, уведомления и таблицы данных без загрузки карт или полнофункциональных текстовых редакторов.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Независимо импортируются следующие группы компонентов:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (а также отдельные подпути таблиц стилей `*/styles.css` для `content-renderer`, `knowledge-graph`, `map`, `research` и `research-editor`).

Используйте `@omnitron-dev/prism/core` (или `@omnitron-dev/prism/core/ltr` для приложений с фиксированным направлением LTR без `stylis-plugin-rtl`) для `PrismProvider` и его базовых хуков, `@omnitron-dev/prism/ui` — для облегчённых примитивов MUI v9 и `PrismDatePicker`, `@omnitron-dev/prism/layouts` — для композиции макетов, `@omnitron-dev/prism/state` — для хранилищ состояния, `@omnitron-dev/prism/netron` — для RPC и защитников авторизации, а также независимые от серверной среды `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, если нужно избежать зависимостей клиентского UI. Корневой индексный модуль сохраняет совместимость, но точечный импорт даёт потребителю более жёсткий контроль над графом зависимостей.

## Смотрите также {#see-also}

- [Блоки](./blocks.md) — полностраничные композиции, собранные из компонентов
- [Макеты](./layouts.md) — компоненты каркаса интерфейса
- [Формы](./forms.md) — `<Field>` и формы на основе схем
- [Каталог хуков](./hooks-catalog.md) — все 55 хуков React
- [Тема](./theme.md) — цвета, типографика, тёмный режим
