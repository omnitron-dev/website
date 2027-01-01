---
sidebar_position: 2
id: "ru/frontend/prism/components"
slug: "/ru/docs/frontend/prism/components"
title: "Каталог компонентов"
description: "Покомпонентный справочник по виджетам в Prism."
locale: "ru"
canonicalId: "frontend/prism/components"
canonicalSha256: "1ef8e0e6ee99cab7"
---

# Каталог компонентов {#components-catalog}

Выберите задачу, попробуйте пример и откройте **Исходный код**, чтобы изучить TypeScript.
Справочник остаётся доступным даже при отключённом JavaScript.

| Задача | Перейти к разделу |
| --- | --- |
| Объяснить ошибку или показать прогресс | [Состояние и обратная связь](#status--feedback) |
| Предложить перезагрузку без потери черновика | [Уведомления об обновлениях](#update-notices) |
| Отобразить записи | [Отображение данных](#data-display) |
| Перемещаться между экранами | [Навигация](#navigation) |
| Собрать ввод пользователя | [Формы](#input--form) |
| Организовать страницу | [Утилиты компоновки](#layout--utility) или [макеты страниц](./layouts.md) |
| Собрать рабочее пространство для документов | [Макет документа](#doclayout) или [рабочие пространства исследований](./research.md) |

Используйте [блоки](./blocks.md) для готовых секций экрана.
Перед интеграцией компонента проверьте [импорты](#per-component-subpaths) и [поведение с клавиатурой](#accessibility--across-the-catalog).

## Состояние и обратная связь {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Этот пример запускается в корректном состоянии. Нажмите **Показать ошибку валидации**, чтобы изучить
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
| `title` | `ReactNode` | — | Жирная заглавная строка |
| `onClose` | `() => void` | — | Отображает кнопку закрытия |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Визуальная выразительность |
| `icon` | `ReactNode \| false` | (вычисляется) | Переопределение (или `false`, чтобы скрыть) |
| `closable` | `boolean` | `false` | Показать кнопку закрытия |

**`<FormAlert>`** — канонический элемент для **встроенных** ошибок
формы: всплывающие уведомления (toast/snackbar) зарезервированы для кратковременных фоновых
событий. По умолчанию используется `severity="error"`; передавайте сообщение как
**дочерний элемент (`children`)** (свойства `error` нет). Используйте в паре с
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
приложение и отобразите его уведомление над маршрутизатором. Функция чтения принадлежит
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

Приведённая выше функция чтения сравнивает только идентификаторы сборки. Для обслуживания используйте доверенную
конечную точку статуса, которая явно разрешает или завершает блокировку. Решите, как
отображать каждое состояние, прежде чем включать блокирующий ответ.

| Снимок состояния | Что видит пользователь | Когда меняется |
| --- | --- | --- |
| `current` | Уведомления нет | Также является начальным серверным снимком до первого чтения. |
| `scheduled` | Неблокирующее объявление | Необязательное поле `checkAt` в миллисекундах эпохи Unix запрашивает повторное чтение. Его наступление не может запустить блокировку. |
| `holding` | Модальное окно с обязательным `title` | Подтверждённый статус или вызов `updates.hold(data)` после аутентифицированного отказа из-за обслуживания. |
| `unconfirmed` | Блокирующее уведомление остаётся открытым | Чтение не удалось или соединение было потеряно во время блокировки. Предложите `updates.refresh()`. |
| `available` / `load-error` | Неблокирующее уведомление с предоставленным вами действием | Другая сборка или ошибка предзагрузки Vite. Ошибка ресурса сама по себе не доказывает наличие обновления. |

`useUpdateMonitor` запускает и освобождает наблюдатель вместе со своим компонентом.
Интервалы по умолчанию составляют 60 секунд в обычном режиме и 5 секунд при блокировке.
Тайм-аут чтения — 5 секунд. Скрытые или находящиеся в автономном режиме вкладки прекращают опрос и
проверяют состояние снова при возврате. Неудачное чтение само по себе не может снять блокировку. Оставляйте
форму смонтированной под модальным окном. Нажатие Escape и клик по фону не могут закрыть
его. Монитор никогда не перезагружает вкладку и не повторяет пользовательскую операцию.
Чтобы инициализировать монитор на раннем этапе загрузки или в серверно-нейтральном коде
без подключения React или MUI, импортируйте `createUpdateMonitor` (и его типы
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
из `@omnitron-dev/prism/update-monitor` — он экспортирует точно такую же фабрику,
что и `@omnitron-dev/prism/components/alert`, оставляя `useUpdateMonitor` и
`UpdateNotice` внутри UI-точки входа.
Посмотрите, как [Console обрабатывает сбой маршрута](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` также экспортирует `<NotificationCenter>` —
доступный с клавиатуры диалог уведомлений, используемый в Console и совместных
рабочих пространствах исследований. Открытие диалога никогда не отмечает элементы как прочитанные автоматически;
хост передаёт авторизованный список с постраничной разбивкой `items: NotificationCenterItem[]`,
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

Кратковременные глобальные уведомления. `<PrismProvider>` **не** монтирует
хост уведомлений автоматически — оберните ваше приложение в `<SnackbarProvider>` (из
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
`maxSnackbars` и `sx` на компоненте `<SnackbarProvider>`.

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
во время выполнения. Также экспортируется пресет `<DeleteDialog>`. Передайте
`mobileSheet` (по умолчанию `false`) в `<ConfirmDialog>` или `<DeleteDialog>` — либо
примените экспортируемый вспомогательный стиль `mobileDialogSheetSx` из
`@omnitron-dev/prism/components/confirm-dialog` к пользовательскому MUI-компоненту
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` — чтобы отображать нижнюю панель (bottom sheet)
на экранах меньше `sm` (высотой до `90dvh`, с учётом safe-area и `env(keyboard-inset-height)`,
прокручиваемым содержимым и переносом кнопок действий), оставляя десктопную версию, `fullScreen`
и `scroll="body"` без изменений.

Для длинных операционных проверок, где заголовок и кнопки принятия решений должны оставаться
видимыми при прокрутке материалов, `@omnitron-dev/prism/components/confirm-dialog`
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

Не передавайте `onClose`, пока проверку нельзя безопасно закрыть; после выхода фокус возвращается на
триггер через `useOverlayFocusReturn`.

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

Индикатор загрузки на всю область просмотра — типичное применение в качестве запасного элемента для Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Передайте `portal`, чтобы выполнить рендеринг через портал, или переопределите
индикатор прогресса с помощью `slots.progress` / `slotProps.progress`.
Также экспортируются `SplashScreen` (брендированный полноэкранный) и `Spinner` (встроенный).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="ru" />

Анимированная заглушка на время загрузки данных.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` оборачивает компонент Skeleton из MUI (`variant`: `text` /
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

`illustration` и `icon` принимают `ReactNode` (встроенных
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
в обработчиках событий — они проходят через глобальные обработчики ошибок окна.
Не передавайте `fallback`, чтобы использовать встроенный экран ошибки (с подробностями
стека в режиме разработки).

Разместите предохранитель маршрута вокруг области вывода (`outlet`) и держите постоянные редакторы
за его пределами. Если сбой вызван новым значением `resetKeys`, предохранитель
отобразит запасной UI один раз. Последующее изменение ключей сбрасывает
уже отображаемый запасной UI. Это предотвращает повторные попытки загрузки сбойного маршрута в ходе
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
режимы. (Единого экспорта `<Progress>` нет — выбирайте
конкретный компонент.)

`CountdownRing` ведёт обратный отсчёт до **крайнего срока** (`Date` или строка
ISO), а не в течение заданной длительности: он переживает повторное монтирование и
перевод вкладки в фоновый режим, с чем таймер длительности не справляется.
`totalMs` служит лишь знаменателем для заполненной доли — если его
опустить, кольцо начнётся заполненным. Цвет переключается на `warningColor` при значении ниже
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

`StatCard` принимает `label` и `value` (оба обязательные), а также
`change` (процент, отображаемый с направлением), `icon`,
`color`, `subtitle` и `loading`. Он расширяет
`Omit<CardProps, 'children'>`, поэтому `title` является допустимым свойством —
унаследованным от `Card` — но это *заголовок карточки*, а не
показатель. Плитка, которой переданы `title` и `total`, отобразит заголовок с
пустым показателем под ним, из-за чего ошибочная пара на первый взгляд не выглядит
сломанной. На узких контейнерах `StatCard` использует встроенный
контейнерный запрос (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`,
если передан `icon`): текстовая колонка аккуратно переносится (`minWidth: 0`,
`overflowWrap: 'anywhere'`), заглушки загрузки ограничиваются `maxWidth: '100%'`, а
декоративная обёртка `icon` (`aria-hidden="true"`) автоматически скрывается при ширине менее
`10rem`.

| Свойство | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Визуальная выразительность |
| `title` | `ReactNode` | — | Заголовок в шапке карточки |
| `subheader` | `ReactNode` | — | Подзаголовок в шапке карточки |
| `headerAction` | `ReactNode` | — | Слот в правом верхнем углу шапки |
| `actions` | `ReactNode` | — | Строка действий в нижней части |
| `disablePadding` | `boolean` | `false` | Отключить внутренние отступы содержимого |

Компонент Card расширяет `Card` из MUI, поэтому свойства MUI (`onClick`, `elevation`,
`sx`, …) пробрасываются напрямую. Также экспортируются `CardSection` и `StatCard`.
Карточки обычно располагаются внутри `<Grid>` — сам по себе `<Card>`
не управляет компоновкой.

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
| `online` / `offline` | `boolean` | — | Точка-индикатор статуса |
| `badge` | `ReactNode` | — | Угловой значок (например, счётчик) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Запасное отображение **детерминировано** — одно и то же имя всегда даёт
одинаковый цвет и инициалы, поэтому пользователей легко визуально различать
даже без фотографий.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ru" />

`<Badge>` оборачивает Badge из MUI (используйте `badgeContent` / `variant="dot"`).
Для наложения счётчика удобнее вспомогательный компонент `<CountBadge>` (со свойствами `count` /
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
которые добавляют фильтрацию, сортировку, пагинацию и действия над строками.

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

Начиная с Prism 0.4.13, задайте `rowHeader: true` для столбца, который идентифицирует каждую запись. Его ячейки становятся нативными заголовками строк, чтобы программа чтения с экрана могла определять запись при чтении показателя в другом столбце.
Компонент также поддерживает пропсы `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — отрисовывает по одному размеченному
`<tbody>` на каждую группу на текущей странице с невыбираемыми строками `data-group-header`,
которые пропускаются при навигации клавишами со стрелками в `TableViewport` и исключаются из
подсчёта пагинации с сохранением исходных индексов страницы в колбэках строк)
и `loading` (см. `TableProps`). И `Table`, и `AdminDataTable` используют
ограниченную область `TableViewport` с поддержкой фокуса с клавиатуры и локализуемым `scrollLabel`.
Пагинация остаётся за пределами области прокрутки и подстраивается под ширину контейнера;
`maxHeight` ограничивает строки. Липкие ячейки заголовка используют непрозрачную поверхность темы.
Строки с `onRowClick` реагируют на Enter и Space, когда фокус находится на самой строке;
клавиатурные события вложенных элементов управления сохраняют исходное поведение.

Для удобочитаемости столбцов используйте `TableColumn.minWidth` или `sx` таблицы.
`AdminDataTable` принимает `minWidth` для таблицы и `ColumnDef.minWidth` для
отдельных столбцов. Для составной таблицы MUI переиспользуйте ту же область прокрутки напрямую:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Оставляйте пагинацию за пределами `TableViewport`. Этот компонент предоставляет область прокрутки, а не данные
строк, сортировку или вторую реализацию пагинации.

Для числовых сравнений в общем диапазоне, где пользователям программ чтения с экрана и зрячим
читателям нужны точные значения наряду с визуальными маркерами, `@omnitron-dev/prism/components/table`
(также реэкспортируется из `@omnitron-dev/prism/components` и корня пакета) экспортирует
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
SVG-дорожкой точечной диаграммы (`aria-hidden="true"`) и значениями в `<bdi>`. В каждой строке используется
одна из четырёх различных форм маркеров (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` отображается в начале диапазона, `null` выводит `missingLabel` (по умолчанию
`'—'`) без маркера, а некорректные границы, дублирующиеся ID, неподдерживаемые формы или
значения вне диапазона выбрасывают `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (также
реэкспортируется из `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` и `@omnitron-dev/prism`) предоставляет
административную таблицу с серверной пагинацией, сортировкой и выбором строк, построенную на базе
`TableViewport` с явным разделением состояний чтения, чтобы устаревшие строки и преждевременные
итоговые значения никогда не просачивались при смене запроса или прав доступа.

| Состояние | Пропсы | Отрисовываемое поведение |
| --- | --- | --- |
| Первое чтение или смена области видимости | `loading={true}` (имеет приоритет над `refreshing`) | Устанавливает `aria-busy="true"` для таблицы, отрисовывает метку с `role="status"` (`loadingLabel`, по умолчанию `'Loading data…'`) за пределами занятой таблицы, показывает строки-скелетоны с `aria-hidden` и скрывает предыдущие строки, `loadError`, `renderExpanded`, `bulkActions` и `TablePagination` (подавляя преждевременные итоги `0–0 of 0`). |
| Обновление той же авторизованной страницы | `refreshing={true}` при подтверждённых `data` (`loading={false}`) | Устанавливает `aria-busy="true"`, объявляет `refreshingLabel` (по умолчанию `'Refreshing data…'`) за пределами таблицы, оставляет текущие строки и диапазон видимыми в режиме только для чтения, отключает сортировку, выбор строк, навигацию с клавиатуры в `TableViewport` и пагинацию, скрывает `bulkActions` и частичный `loadError`, устанавливает `inert` для `<tbody>` и блокирует события указателя, клика, изменения, отправки формы и активации с клавиатуры из **React-порталов** внутри ячеек или развёрнутых строк (оставляя активными `Tab` и `Escape` для перемещения фокуса и закрытия). |
| Обновление без пригодных строк | `refreshing={true}` при `data={[]}` | Отрисовывает только статус `refreshingLabel` и скелетоны с `aria-hidden`; скрывает `emptyMessage`, `loadError`, пагинацию и `Previous page`. |
| Подтверждённый пустой запрос | `data={[]}`, `total={0}`, `!loading && !refreshing`, без `loadError` | Отрисовывает `<EmptyIcon />` и `emptyMessage` (`role="status"`) без диапазона пагинации и с неинтерактивными обычными заголовками сортировки. |
| Пустая последующая страница | `data={[]}`, `total > 0`, `!loading && !refreshing`, без `loadError` | Объявляет `paginationLabels.emptyPage` (по умолчанию `'No rows on this page'`) и отрисовывает фокусируемую кнопку `Previous page` (`paginationLabels.previousPage`) при `page > 0` без вводящего в заблуждение диапазона. |
| Ошибка чтения | Непустой `loadError`, `!loading && !refreshing` | При `data={[]}`: отображает `loadErrorLabels.empty` (`'Could not load this data'`) + детали ошибки, подавляет `emptyMessage` и пагинацию и оставляет `Previous page` активной при `page > 0`. При `data.length > 0`: отрисовывает баннер предупреждения (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) над существующими строками. |

`AdminDataTable` не хранит внутренний кэш предыдущих страниц. Включайте
`refreshing` **только** тогда, когда аутентифицированный пользователь, права доступа, рабочее пространство,
фильтры, сортировка и страница не изменились. Всякий раз, когда что-либо из этого меняется, очищайте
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

`useChart` объединяет ваши переопределения со значениями по умолчанию в теме Prism
(цвета, линии сетки, всплывающие подсказки, шрифты). Всегда используйте его,
а не передавайте сырые параметры ApexCharts — это сохраняет единообразие
оформления.

Отдельная точка входа `components/chart` не включает графики в основной
barrel-файл компонентов приложения. Библиотека построения графиков загружается лениво. Числовые высоты резервируют
место под график во время загрузки; обёртка может сжиматься внутри flex/grid-контейнеров рабочего пространства.
Всплывающие подсказки и легенды наследуют активную тему, включая пользовательские префиксы CSS-переменных.
Настройка `prefers-reduced-motion` отключает анимации, даже если вызывающий код их включает.

Для операционных временных рядов используйте прямые линии, явные единицы измерения и метки локального времени или UTC.
`ChartSeries` принимает `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` и
`Array<{ x: string | number; y: [number, number] | null }>` (для интервалов `rangeBar` и
`rangeArea`, тогда как массив `number[]` верхнего уровня остаётся числовым для круговых и кольцевых
диаграмм `pie`/`donut`). Используйте `null` (`y: null`) для отсутствующих замеров; не подставляйте ноль и не соединяйте
длинные пропуски. Указывайте доступное имя (`role="img"`, `aria-label`) и табличную
альтернативу, когда важны точные значения. Элементы управления выбором должны быть обычными
кнопками, доступными с клавиатуры, за пределами изображения. `ChartLegends` переносит длинные подписи.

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

Управляйте состоянием открытия и индексом с помощью `useLightbox`, затем раскройте
`getLightboxProps()` в `<Lightbox>` (который принимает массив `slides`).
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
счётчик, необязательные кнопки скачивания и отправки.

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

Добавляет: контейнер с фиксированным соотношением сторон через `ratio` (без сдвига макета),
запасной вариант при ошибке (URL `fallbackSrc` или `ReactNode` в `fallback`),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)` — отрисовывается даже при
показе `fallback` или когда `src`/`srcSet` пусты),
ленивую загрузку по умолчанию (отключается через `disableLazy`) и
необязательный `placeholder` на время загрузки. (Имя пропа — `ratio`, а не
`aspectRatio`.) Обновления источника (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) увеличивают внутреннее поколение рендера, которое синхронно перемонтирует
лежащий в основе элемент `<img>` и игнорирует устаревшие колбэки `onLoad`/`onError`
от отменённых запросов, предотвращая мелькание старых пикселей при быстрых переходах `A → B → A`.

Для интерактивных областей загрузки или смены аватара либо баннера импортируйте `<ImageAction>`
(наряду с `Image` и `ImageWithDefault`) из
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

`ImageAction` оборачивает `<Image>` в один доступный `ButtonBase` с центрированной
иконкой `CameraIcon` (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`); любое действие удаления размещайте как
соседнюю кнопку, а не вкладывайте интерактивные элементы внутрь.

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
тегов пропорционально `postCount`. `variant="list"` вместо этого отрисовывает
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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Цепочка навигационных ссылок |
| `heading` | `string` | — | Заголовок страницы над цепочкой |
| `activeLast` | `boolean` | `false` | Оставить последний элемент кликабельным |
| `backHref` | `string` | — | Показывает стрелку «Назад» перед заголовком |
| `action` | `ReactNode` | — | Слот для действия справа |
| `linkComponent` | `ElementType` | — | Компонент `Link` роутера для клиентской навигации |

Передайте `linkComponent` (например, `Link` из react-router), чтобы навигация по «хлебным крошкам» оставалась клиентской. Задайте реальные адреса для родительских элементов, а текущую страницу оставьте без `href`. Текущая страница объявляется с помощью `aria-current="page"`. Кнопка «Назад», элементы цепочки и скрытые ссылки в меню переполнения имеют размер интерактивной области не менее `24 × 24` px. На этом сайте включена корректировка Prism, благодаря которой оба уровня остаются читаемыми в активной теме ещё до гидратации.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ru" />

Выпадающее меню. Используется в паре с `<IconButton>` или любым другим триггером:

Компонент `<Menu>` управляется конфигурацией — передайте `items` (массив `MenuItemDef[]`) и управляйте состоянием открытия и привязки через хук `useMenu`. Отдельных дочерних компонентов `<MenuItem>` / `<MenuDivider>` нет:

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

Многоколоночное выпадающее меню для сайтов со сложной структурой навигации. Оно управляется конфигурацией — передайте массив `data` (дочернего компонента `<MegaMenuColumn>` нет). Используйте `MegaMenu` (автоматический выбор) или явные варианты `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Построитель боковой навигации. `<DashboardLayout>` использует его внутри себя, но вы можете применять его и самостоятельно:

Управляется свойством `data` — массивом секций, каждая из которых содержит необязательный `subheader` и массив `items` (активное состояние определяется роутером автоматически):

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

Передавайте React-элементы иконок напрямую либо передавайте строковые ключи иконок вместе с картой `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (без `render.navIcon` строковые ключи отображаются как обычный текст).

Явные варианты компоновки: `NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="ru" />

Полоса загрузки в верхней части страницы — отображается во время переходов между маршрутами. Передайте ей текущие `pathname` (и при необходимости `search`) из роутера; загрузка завершается при их изменении:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

Параметр `delay` (по умолчанию 100 мс) предотвращает мерцание при быстрых переходах.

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

По умолчанию ориентирован горизонтально; передайте `orientation="vertical"` для бокового пошагового индикатора. `StepperActions` + `useStepper` обеспечивают логику переходов вперёд/назад и сброса.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ru" />

Отдельного компонента `<Tab>` нет. Вы можете либо передать массив `tabs` из объектов `{ value, label, content }`, либо составить дочерние элементы `<TabPanel>` — `<Tabs>` построит панель вкладок из `value` / `label` каждой панели и отобразит активную. `onChange` получает новое значение напрямую.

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

Хук `useTabs` управляет состоянием активного значения, когда оно нужно вам за пределами компонента.

Неуправляемые вкладки выбирают доступный (неотключённый) элемент. Если отключены все элементы, активной панели нет. Управляемые вкладки, чьё значение `value` отсутствует или отключено, также оставляют все встроенные панели неактивными. Для предпросмотра только для чтения или представления, ожидающего гидратации, сохраняйте выбор в управляемом состоянии `value` и `onChange`, отображая начальное содержимое за пределами отключённой панели вкладок (или через внешний `panelId`); последующее включение вкладок активирует этот выбор. Передайте `panelId` в `TabItem`, чтобы связать вкладку с внешней панелью, когда `content` не указан, и задайте `compactBelow` (`Breakpoint | number`), чтобы измерять flex-слот панели вкладок (без учёта `action`) с помощью `ResizeObserver` и переключаться на `NativeSelect` ниже заданного порога — с чистым переносом фокуса при смене режима, сохранением выбора без вызова `onChange` и переключением ролей панелей на `role="region"` (закрываемые вкладки остаются вкладками при любой ширине).

Для вкладок, которые можно закрывать по отдельности, установите `closable: true` на нужном элементе и передайте `onClose(value)`. Значок закрытия является частью самой вкладки, а клавиша **Delete** запрашивает закрытие, когда вкладка находится в фокусе. Клик по кнопке закрытия не выбирает неактивную вкладку. `closeDisabled` отключает возможность закрытия, оставляя выбор вкладки доступным; `closeLabel` задаёт локализованное доступное имя. Те же параметры работают и для дочерних элементов `TabPanel`. Закрытие — это запрос: вызывающая сторона отвечает за подтверждение и удаление, а также за выбор вкладки в управляемом режиме. После удаления фокус переходит к следующей доступной вкладке или к предыдущей, если закрыта последняя. Когда удалены все вкладки, вызывающая сторона должна перевести фокус на элемент создания вкладки или другое логичное следующее действие. По умолчанию вкладки остаются незакрываемыми.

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

Оберните содержимое в `<ScrollSpyProvider>`, отметьте каждую отслеживаемую область с помощью `<ScrollSpySection id="…">` и считывайте видимую в данный момент секцию из хука `useScrollSpy()` (`activeId`), чтобы управлять собственной навигацией. Готового универсального виджета навигации `<ScrollSpy items={…}>` нет:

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

Прокручивает окно обратно к началу страницы при каждом изменении маршрута — передайте текущее значение `pathname` из роутера:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Этот компонент сбрасывает прокрутку при навигации — это не плавающая кнопка «Наверх». Для такой кнопки используйте хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="ru" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кроссбраузерная стилизация нативной прокрутки. На устройствах с точным указателем ползунок остаётся прозрачным в покое и появляется при наведении на контейнер или при попадании фокуса клавиатуры внутрь. Изменение его видимости не меняет размер области прокрутки. Сенсорный ввод и режим принудительных цветов сохраняют доступность нативных элементов управления.

Свойство `autoHide` по умолчанию имеет значение `true`; задайте `autoHide={false}` для постоянного отображения ползунка. `hideScrollbar` по-прежнему явно скрывает полосу прокрутки, сохраняя саму возможность прокрутки. Общий базовый CSS-стиль обеспечивает такое же поведение для вложенных областей с переполнением.

## Ввод и формы {#input--form}

### `Field` (пространство имён: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="ru" />

`Field` — это **пространство имён** элементов ввода, интегрированных с react-hook-form:
вы используете `<Field.Text>`, `<Field.Select>`, `<Field.Number>` и т. д.,
а не единый полиморфный элемент `<Field>`. Каждое поле считывает данные из
окружающего `FormProvider` библиотеки react-hook-form по имени `name`:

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

Каждое текстовое поле расширяет пропы `TextField` из MUI следующими свойствами:

| Проп | Тип | Примечания |
| ---- | ---- | ----- |
| `name` | `string` | Сопоставляется с полем react-hook-form (обязательно) |
| `rules` | `RegisterOptions` | Правила валидации react-hook-form для конкретного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Унаследованы от `TextField` из MUI |

Когда вы оборачиваете форму в [`<SchemaProvider>`](./forms.md), сообщения
схемы Zod передаются в поля (с поддержкой i18n); `rules`
переопределяют их на уровне отдельного поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ru" />

Небольшой чип статуса или категории (не HTML-элемент формы `<label>`). Используйте
`color` + `variant` для индикаторов статуса; `StatusLabel` и
`BooleanLabel` являются готовыми пресетами:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Изолированная точка входа — `@omnitron-dev/prism/components/label`. Доступные варианты:
`soft` (по умолчанию), `filled`, `outlined` и `inverted`. Цветные метки варианта `soft`
измеряют контрастность относительно их полупрозрачной заливки, наложенной на поверхность `paper` темы, а не только относительно цвета `paper`. Они подбирают тон с контрастностью не менее 4,5:1 для мелкого текста, при необходимости используя расширенную тональную шкалу Prism. Это также учитывает пресеты с инвертированными тональными ролями для тёмной темы. Для сравнения у меток варианта `inverted` используется их белая поверхность.

Цвета остаются привязанными к CSS-переменным темы и пользовательскому префиксу. Обычные палитры MUI без подходящего тона или фирменные цвета, которые могут быть вычислены только браузером, откатываются к семантическому цвету текста. Свойство `sx` может переопределять оформление; при изменении цвета поверхности или текста проверяйте итоговую контрастность. Сохраняйте текстовое обозначение состояния наряду с цветом и используйте разборчивые размеры текста внутри масштабируемых визуализаций.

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

При `debounce > 0` колбэк `onChange` срабатывает через указанное количество мс после того, как
пользователь перестаёт печатать (он получает исходную строку) — это избавляет вас
от необходимости подключать `useDebounce` в каждом месте вызова. Кнопка очистки
встроена. `aria-label` задаёт имя поля ввода независимо от его плейсхолдера;
`clearTooltip` задаёт название кнопки очистки.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ru" />

`<DateRangePicker>` — это диалоговое окно, управляемое хуком
`useDateRangePicker`: передайте возвращаемый хуком объект в его пропы через spread
(даты являются значениями Day.js):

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

`variant` принимает значения `'input'` (по умолчанию) или `'calendar'`; передайте
`translations` для локализации диалога (включая `loading`, `loadError` и
`retry` для бандла `@mui/x-date-pickers`, подгружаемого по требованию при
первом открытии диалога — клавиша Escape и кнопка Cancel остаются доступными во время загрузки, Apply ждёт
загрузки и валидации полей, а при сбое загрузки отображается баннер с `role="alert"`
и элементом управления Retry). Также экспортируется `<DateRangeInput>` —
встроенная форма с двумя полями, открывающая диалог по Enter или Space и синхронизирующая внешние
обновления `startDate`/`endDate` даже во время загрузки.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ru" />

Для ввода длительности (TTL, тайм-ауты). Значением является длительность
**в секундах** (`null` = постоянно/бессрочно):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` получает `number | null` (в секундах). Передайте `labels`
для локализации названий единиц измерения.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ru" />

Выпадающий список стран по стандарту ISO 3166 с флагами и поиском. Он
**не содержит встроенных ресурсов** — потребитель передаёт список `options` (и
опционально резолвер `getFlagSrc`); Prism не включает данные о странах в бандл:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значение и передаваемое изменение представляют собой двухбуквенный код ISO 3166-1 alpha-2 в нижнем регистре.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ru" />

Редактор форматированного текста на базе TipTap и рендерер только для чтения.
Проп `toolbar` принимает **пресет** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) либо явную конфигурацию
`{ items: [...] }`, а не простой массив:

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

Изменения доставляются синхронно при транзакции редактора; выполняйте debounce для дорогостоящего сохранения или предпросмотра на стороне хоста, а не в основном черновике.
Отключённые элементы панели инструментов передают `disabled` напрямую в `ButtonBase`, поэтому
недоступные команды пропускаются при навигации по Tab и не могут быть активированы;
`useToolbarState` оценивает `canUndo` и `canRedo` независимо друг от друга, чтобы пустой
стек отмены никогда не блокировал повтор (`redo`).

Для уменьшения размера бандла, когда маршруту не требуется подсветка синтаксиса или редактирование:

- Импортируйте `Editor` из `@omnitron-dev/prism/components/editor/plain`, чтобы получить те же
  пресеты панели инструментов и обычные редактируемые блоки кода (с сохранением атрибута
  языка блока кода) без включения грамматик lowlight или выбора языка в бандл.
- Импортируйте `TipTapRenderer` и `registerTipTapNode` из
  `@omnitron-dev/prism/components/tiptap-renderer` для отображения только для чтения
  без подтягивания зависимостей редактора.

Формат хранения — JSON-документ TipTap: он переносим между режимами редактирования и просмотра,
индексируется для полнотекстового поиска и безопаснее чистого HTML.
(Экспорт рендерера называется `TipTapRenderer` — обратите внимание на заглавную букву T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ru" />

Используйте отдельную точку входа для отображения сохранённых документов TipTap, Markdown или HTML. Импортируйте таблицу стилей один раз в точке входа приложения, если контент содержит код с подсветкой синтаксиса. Рендерер выбирает формат на основе получаемого контента.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Пропы: `content`, `compact`, `className`, `sx`,
`markdownComponents` и `routerLinkComponent` (передайте
компонент `Link`, связанный с роутером, чтобы внутренние ссылки обрабатывались на стороне клиента).

При рендеринге Markdown и санитизированного HTML без грамматик подсветки синтаксиса
импортируйте `MarkdownView` (вместе с `MarkdownProps`) из
`@omnitron-dev/prism/components/markdown-view` — он выполняет цепочку `rehypeRaw` →
`rehypeSanitize` → пользовательские `rehypePlugins`, поддерживает `embeddedMedia="text"`
и опциональный `math` (лениво загружая KaTeX вместе со стилями
`@omnitron-dev/prism/components/research/styles.css` для `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` и ограждённых блоков `math`/`latex`/`tex`, защищая от ложного срабатывания
значения валют вроде `\$5` и копируя чистый TeX при копировании в буфер обмена),
исключая при этом `rehype-highlight` (`Markdown` в `content-renderer` оборачивает
`MarkdownView`, добавляя подсветку синтаксиса, и разделяет тот же проп `math`).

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
shortcut?, onSelect }`. Поддерживается нечёткий поиск по заголовку и ключевым словам; навигация клавишами со стрелками + Enter; Esc закрывает палитру. Передайте `open` / `onOpenChange` для
управляемого режима.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ru" />

Панель фильтров над таблицами администратора с типами фильтров `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Состояние централизовано: объявите `filters` (массив
`FilterConfig[]`), храните единый объект `values` и обновляйте его через
один колбэк `onChange`:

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
административных таблиц (или вы можете импортировать только `AdminDataTable` из
`@omnitron-dev/prism/components/admin-filters/admin-data-table` и только `StatusChip`
из `@omnitron-dev/prism/components/admin-filters/status-chip`, чтобы не включать
всю панель фильтров и реэкспорт иконок в чанк маршрута). Передайте
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) в
`AdminDataTable`, чтобы локализовать чекбоксы выбора строк и объявления о выборе.
(Экспорта `<AdminFilters>` нет, как и встроенной функции сохранения представления.) Элементы управления переносятся в пределах доступной ширины. Фильтр `search`
растягивается, занимая свободное пространство; выпадающие списки и элементы выбора диапазонов сжимаются до того, как
смогут выйти за границы контейнера. Используйте одно поле поиска с debounce на панель инструментов.

Диапазоны дат сохраняют значения в `<key>From` и `<key>To`; числовые диапазоны — в `<key>Min` и
`<key>Max`. Обновление диапазона дат передаёт обе границы в одном вызове `onChange`, сохраняя
остальные значения фильтров. Передайте `dateRangeTranslations` и
`dateRangePickerTranslations` в `<FilterToolbar>` для локализации полей ввода `date-range`
и всплывающих календарей; свойство `placeholder` у отдельной записи `date-range`
переопределяет общий плейсхолдер диапазона дат. Неполный диапазон, включая
числовой ноль, считается активным и может быть сброшен. Колбэк `onReset` позволяет хосту восстановить
собственные значения по умолчанию.

## Раскладка и утилиты {#layout--utility}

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

Используйте `width` для привязки слева/справа и `height` для привязки сверху/снизу
(предустановленного пропа `size` нет). Варианты задаются пропом `variant`:
- `temporary` (по умолчанию) — перекрывает контент, закрывается при клике по подложке
- `persistent` — сдвигает контент
- `permanent` — отображается постоянно

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ru" />

Обёртка контента в виде вертикального стека (согласованный `gap` между секциями,
опциональный `fill`). Она **не** рендерит шапку с заголовком и хлебными
крошками — скомпонуйте `<Breadcrumbs>` + заголовок над ней или используйте
готовый layout. Для хлебных крошек используйте отдельный компонент `<Breadcrumbs>`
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
Передайте ID текущей страницы в `activeId`. Для главы, которая лишь группирует темы,
передайте её `children` и опустите `href`.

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

При статической раскладке Lumen компонент `DocSidebar` регистрирует инициализатор для
текущей страницы автоматически. Пользовательский индекс может использовать то же поведение.
Разместите его корневой элемент **внутри** прокручиваемого `nav` или `aside`. Используйте стабильный
заголовок и ID первого элемента на сервере и на клиенте.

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
якорные ссылки внутри боковой панели и ручную прокрутку читателя. Серверный
хук возвращает пустой объект, если нет собирающего рендерера или если функция
отключена. При отключённых скриптах текущая ссылка остаётся выделенной и рабочей.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ru" />

`<Accordion>` управляется конфигурацией — передайте массив `items` (дочернего
компонента `<Accordion.Item>` нет). По умолчанию открыта только одна панель; передайте
`multiple`, чтобы разрешить одновременное открытие нескольких панелей:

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
Также экспортируется удобная обёртка `<SimpleAccordion>`; она назначает
детерминированные `id` и `aria-controls` на основе `useId()` для `AccordionSummary`,
сохраняя при этом любой внешний `id` для глубоких ссылок неизменным при SSR и гидратации.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ru" />

Модуль `animate` экспортирует `AnimateBorder` — `Box` с
анимированной градиентной рамкой — и `MotionLazy`, провайдер, который
лениво подгружает возможности framer-motion (общей обёртки появления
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
`currentColor` — можно передать любой CSS-цвет, например токен темы
через `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Позволяет тонировать иконки без экспорта отдельных копий для каждого цвета.

### Панель настроек — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ru" />

Встроенная панель настроек приложения (режим темы, раскладка, цветовая палитра).
Оберните приложение в `<SettingsProvider>`, смонтируйте `<SettingsDrawer>`
один раз и открывайте панель через хук `useSettingsDrawer` — единого
компонента `<Settings>` с пропами `open`/`onClose` нет:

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
панели (связан с `aria-labelledby` контейнера), элементы управления и названия режимов темы.

### Журнал изменений — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ru" />

Рендерит ленту изменений (единого компонента `<Changelog>` нет —
соберите `<ChangelogTimeline>` из дочерних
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

Каждый интерактивный компонент обеспечивает:

- **Управление фокусом** — `useFocusTrap` в модальных окнах и выдвижных панелях,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) при закрытии.
- **Навигация с клавиатуры** — полноценная поддержка в меню, вкладках,
  пошаговых мастерах, палитре команд и лайтбоксе.
- **ARIA-роли** — корректные атрибуты `role` / `aria-*`.
- **Текст для скринридеров** — стилевой хелпер `srOnly`, `SkipLink` и
  `announceToScreenReader` (`@omnitron-dev/prism/core`) для кнопок без текста
  и индикаторов состояния.
- **Снижение анимаций** — анимации уважают настройку `prefers-reduced-motion`.

Кнопки, поля ввода и селекты наследуют фундамент доступности MUI v9,
который из коробки соответствует требованиям WCAG 2.1 AA.

## Передача ref (React 19) {#refs-react-19}

Каждый компонент Prism предоставляет доступ к своему базовому DOM-элементу через
стандартный проп `ref`. React 19 передаёт `ref` напрямую через пропсы —
**обёртки `forwardRef` больше нет**, и в коде потребителя
`React.forwardRef` также не требуется.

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
тип через поле `ref?: Ref<HandleType>` в интерфейсе пропсов —
точно такой же удобный синтаксис вызова без лишнего кода с `useImperativeHandle`
на стороне потребителя.

## Слот-пропсы MUI v9 {#mui-v9-slot-props}

Для компонентов со слотами (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) Prism реэкспортирует API `slotProps` из MUI v9.
Устаревшие формы `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
пока продолжают работать для обратной совместимости, но в dev-режиме MUI v9 выводят
предупреждение об устаревании — переходите на `slotProps={{ input: { … } }}`
и аналоги по мере обновления каждого места использования.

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

Для перечисленных ниже элементов управления используйте общий реэкспорт (barrel) компонентов. В [индексе пакетов](../../reference/api-index.mdx) приведены отдельные точки входа для более крупных модулей, таких как карты и редактор исследований.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Другие экспорты {#also-exported}

Эти компоненты экспортируются из `@omnitron-dev/prism/components`, но не имели отдельного раздела
здесь. Они приведены с реальными сигнатурами вместо вымышленных примеров — раньше не хватало
самого упоминания об их существовании.

### Списки и раскладка {#lists-and-layout}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Виртуализированный список на базе `@tanstack/react-virtual`. Измеряет строки при монтировании, поэтому **поддерживается переменная высота**, а строка может раскрываться без поломки прокрутки. Сохраняйте стабильность `getKey` и передавайте новый массив `items` при перестановке, чтобы кэшированные измерения строк сохранялись при прокрутке и посторонних ререндерах родителя. Задавайте `maxHeight`, если высота родителя не ограничена, например внутри Dialog (применяет `contain: 'content'` вместо `'strict'`, чтобы области просмотра с автовысотой оставались видимыми). `onEndReached` измеряет реальную дистанцию прокрутки относительно `loadMoreThreshold` и срабатывает один раз при достижении порога (и повторно, если догруженный хвост остаётся в пределах порога) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Оборачивает каждого прямого потомка в ячейку сетки |
| `ContentRoot` | стилизованный `div` | Типографический контейнер, в который рендерит контент-рендерер |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навигация по документации](#doclayout) с опциональной компактной панелью |

### Контент {#content}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (в `content-renderer`) добавляет подсветку синтаксиса; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) рендерит очищенный Markdown + HTML без грамматик подсветки; оба поддерживают `math` для ленивой загрузки KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Один эмодзи из набора без загрузки полного датасета пикера (отдельный подпуть `@omnitron-dev/prism/components/emoji`; состояние ошибки загрузки Twemoji SVG изолируется для каждого символа `native`) |
| `FlagIcon` | `{ code, … }` | Флаг страны, используемый в `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, отображающий запасную иконку при ошибке загрузки источника |

### Обратная связь и оверлеи {#feedback-and-overlays}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Уведомление внутри потока контента, а не у края страницы. Правила отображения ошибок форм см. в [Формах](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для поверхностей, над которыми нет `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Поповер, для работы с которым создан `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Перекрывающиеся аватары со счётчиком переполнения |

### Графики {#charts}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Строки легенды, которые можно использовать отдельно от графика |
| `ChartLoading` | `{ sx, className, type }` | Скелетон в форме графика |

### Внутренние примитивы навигации {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` и `NavSectionMini`
составляют основное API навигации и описаны выше. Составные части, из которых они
собраны — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — экспортируются,
чтобы проект мог построить навигацию такой формы, которую не покрывают четыре пресета.
Обращайтесь к ним только в этом случае; пресеты уже содержат логику доступности.

### В других разделах {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` и `MapCoverageLayer` описаны на отдельной
странице: [Карты](./maps.md). Поля ввода `Field.*` описаны в разделе [Формы](./forms.md).

## Исследовательские документы {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ru" />

`@omnitron-dev/prism/components/research` добавляет конвейер Markdown → типизированный документ → React с сохранением исходного кода (а также экспортирует автономный компонент `ResearchDiagram`, поддерживающий `embeddedMedia?: 'inline' | 'text'` для допуска строгих чисто текстовых блок-схем до загрузки Mermaid с сохранением движков, отличных от Mermaid, в виде исходных блоков). Импортируйте `@omnitron-dev/prism/components/research/styles.css` один раз. Поддерживаются GFM, стабильные Unicode-якоря заголовков, выноски, вкладки, KaTeX и строгие диаграммы Mermaid. Функция `parseResearchMarkdown(source, documentId)` возвращает дерево документа, структуру заголовков и диагностические сообщения; атрибуты узлов сохраняют позиции в исходном тексте.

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

Используйте `$...$` / `$$...$$` для математических формул, блок кода `mermaid` для диаграмм и блок `prism` с содержимым `{"type":"quantity","version":1,"props":{"value":3}}` для зарегистрированного виджета. Директивы `:::note`, `:::warning` и `:::tabs` с вложенными `:::tab{label="..."}` используют синтаксис директив. Пользовательские виджеты — это обычные React-компоненты на стороне хоста с явной версионированной валидацией пропов. Исходный текст не может импортировать JavaScript, регистрировать компоненты или предоставлять права доступа. Реестры принадлежат каждому конкретному документу, а не глобальному состоянию процесса. `TipTapRenderer` также предоставляет `nodeRenderers` и `inheritRegisteredNodes`; существующие глобальные регистрации по-прежнему поддерживаются по умолчанию, тогда как `ResearchDocument` отключает наследование.

Сырой HTML и неподдерживаемые конструкции остаются инертными с выводом диагностики по исходному тексту. Неподдерживаемые движки диаграмм сохраняют свой исходный код; Pintora не интерпретируется как Mermaid. TeX выполняется с отключённым режимом доверия и ограничениями на раскрытие макросов и размер. Исходный код Mermaid не может изменять конфигурацию рендерера; отрендеренный SVG проходит санитизацию и отображается как изолированное SVG-изображение, сохраняя стили раскладки без вставки управляемого документом CSS на страницу. Активные элементы и ссылки удаляются; граница изображения в браузере отключает выполнение скриптов и загрузку внешних ресурсов. Смены темы сериализуются. Диаграммы центрируются вплоть до своей естественной ширины и на узких экранах сжимаются до 75% перед появлением горизонтальной прокрутки; пользовательские рендереры могут переиспользовать `diagramMediaStyle(viewBox, fit)` и `useDiagramFontRevision(fontFamily)` из `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"` при рендеринге контента, использующего явные якоря заголовков `{#id}`, ссылки на фрагменты с пространствами имён и выноски в стиле Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вложенные выноски с дополнительными двоеточиями, буквальные непарные открывающие конструкции, нетронутые блоки кода внутри кода/математики/сырого HTML и выноски сразу после завершённого HTML-комментария или простого парного `<div>`). Для рендеринга недоверенных или приватных сообщений компоненты `Markdown` из `@omnitron-dev/prism/components/content-renderer` и `MarkdownView` из `@omnitron-dev/prism/components/markdown-view` поддерживают `embeddedMedia="text"` для отображения описаний изображений с сохранением кликабельности обычных ссылок. Ограничения на исходный текст, AST, блоки и рёбра ограничивают принимаемый ввод, **а не время выполнения**: Mermaid работает в основном потоке браузера. Виджеты на стороне хоста должны самостоятельно соблюдать политики доступности, ресурсов, сети и разрешений хоста. Этот рендерер отвечает за представление, а не за проверку доказательств или предметную семантику доказательств. Хост владеет неизменяемым идентификатором ревизии, проверкой дайджеста, авторизацией и публикацией. Неизвестные или завершившиеся ошибкой блоки сохраняют исходный текст вместо того, чтобы маскироваться под успешную проверку.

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

`initialSource` намеренно является именно начальным значением, а не управляемой строкой при каждом нажатии клавиши. Заменяйте React-ключ `key` при загрузке другой редакции или при явном разрешении конфликта. `onChange` получает синхронный неизменяемый объект `ResearchSnapshot` (`format`, `blocks`, `getSource()`); операция сохранения не ждёт отложенного обновления. Сохраняйте возвращаемый Markdown, а не внутренний JSON ProseMirror. Хост отвечает за ревизии, авторизацию, запросы на сохранение, конфликты и совместную работу.

| Проп | Назначение |
| ---- | ---------- |
| `initialSource` | Исходный Markdown. Для неизменённых блоков сохраняется оригинальный исходный текст. |
| `onChange` | Снимок транзакции; храните последний снимок в `ref`, чтобы избежать перерисовки всего приложения. |
| `ref` | `getSnapshot()` и `focus()`. |
| `readOnly` | Блокирует как элементы управления, так и редактируемую область. |
| `maxSourceLength` | Ограничение длины исходного текста в кодовых единицах UTF-16, ограниченное глобальным лимитом парсера исследовательских документов. |
| `labels`, `previewLabels` | Элементы управления редактора и общие подписи научного предпросмотра. |
| `widgets` | Явный, ограниченный областью документа реестр `ResearchWidgets`. |
| `insertions` | Дополнительные заготовки блоков `{ id, label, source, keywords? }`, предоставляемые хостом. |
| `blockControls` | Показывать одну контекстную боковую панель блока (по умолчанию `true`). Клавиатурные команды остаются доступными при скрытии. |
| `className`, `sx` | Настройка оформления, совместимая с темой. |

Введите `/` в пустом абзаце, чтобы открыть палитру вставки. Заголовки, списки, списки задач, код, строчные формулы и простые таблицы GFM имеют редактируемую структуру. Блочные формулы, диаграммы, зарегистрированные виджеты и неподдерживаемый синтаксис сохраняют исходный текст как атомарные блоки с научным предпросмотром и диалогом редактирования исходного кода. Контекстная боковая панель предлагает вставку и меню блока у элемента под курсором или у выделенного блока. Перетащите маркер, чтобы изменить порядок; на сенсорных устройствах используйте меню. Сочетание Ctrl/Command + Alt + Up/Down перемещает текущий блок без использования указателя. Все три способа используют транзакции ProseMirror на основе идентификаторов, отклоняют устаревшие идентификаторы и сохраняют позицию курсора внутри перемещённого абзаца. Каждая отдельная операция с блоком является независимым шагом отмены, отделённым от соседнего ввода текста. Подписи `blockMenu` и `dragBlock` локализуемы. Для документа монтируется только одна боковая панель; научный контент не копируется во второе редактируемое DOM-дерево. Редактирование всего документа и исходного текста отдельного блока являются явными операциями. Переключение в режим `readOnly` закрывает открытые диалоги редактирования и блокирует команды транзакций. Неподдерживаемые объединения ячеек таблиц и операции, превышающие лимиты, отклоняются, а не сглаживаются или обрезаются молча; если фильтр ProseMirror отклоняет транзакцию редактирования документа, исходного текста блока или ссылки, редактор формирует ошибку `source_rejected` и оставляет диалог открытым с сохранённым пользовательским вводом.

Незатронутые блоки сохраняют исходные переводы строк и синтаксис. Отредактированные поддерживаемые блоки сериализуются с экранированием Markdown. Это **не** означает гарантию побайтового сохранения после каждого редактирования: перенос через буфер обмена в формате HTML может канонизировать обычный Markdown. Атомы формул, непрозрачный научный исходный код и поддерживаемое форматирование сохраняются. Ссылочные ссылки, выровненные таблицы и неизвестные конструкции остаются исходными блоками, а не подвергаются деструктивной аппроксимации. Идентификаторы блоков сессии не являются стабильными идентификаторами публикации или цитирования; храните неизменяемый идентификатор редакции и локаторы исходного текста в модели вашего приложения.

Научные предпросмотры активируются по мере приближения к области просмотра. React не перерисовывает родительский документ при каждой транзакции; сериализация неизменённых блоков кэшируется по неизменяемому узлу ProseMirror. Затраты на сериализацию и структурную валидацию по-прежнему пропорциональны размеру документа, а React-представления узлов также имеют накладные расходы. Измеряйте задержку ввода в браузере отдельно от парсинга или сериализации; гарантии редактирования за константное время или поддержки документов произвольного размера не предоставляются.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ru" />

Настраиваемая рабочая область React Flow для типизированных связей знаний. Модель данных не зависит от координат узлов React Flow. Связь является полноправным узлом с упорядоченными именованными вхождениями входов и выходов; она не сводится к набору несвязанных попарных рёбер.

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

Компонент не удостоверяет истинность связи. Хост определяет, представляет ли она цитирование, гипотезу, вывод или другую связь. Повторяющиеся участники в разных ролях сохраняются, а циклы допускаются. Валидация входных данных отклоняет дублирующиеся идентификаторы и висячие ссылки. Идентификаторы сущностей и связей имеют независимые пространства имён.

| Проп | Назначение |
| ---- | ---------- |
| `data` | `KnowledgeGraphData` с сущностями и связями. |
| `visibleBudget` | Максимальное число видимых узлов сущностей и связей; по умолчанию 300. |
| `labels` | Локализованные элементы управления, инструкции и диагностические сообщения. |
| `onSelect` | Выбор сущности или связи, включая сброс выбора. |
| `layout` | Координаты для `KnowledgeProjection`, предоставляемые хостом. |
| `onLayoutChange` | Визуальные координаты после перетаскивания; не является семантической мутацией графа. |
| `renderDetails` | Инспектор хоста для выбранного объекта. |
| `height` | Высота карты, по умолчанию 560px. |
| `edgeLabelGap` | Минимальный зазор в координатах холста между измеренными подписями ролей и узлами; по умолчанию 8. |
| `edgeLabelMaxWidth` | Максимальная ширина подписи до переноса строки, в единицах холста; по умолчанию 240. |
| `className`, `sx` | Стилизация и интеграция с темой. |

Индекс с поиском и карта используют общее выделение. Кнопка развёртывания открывает доступную полноэкранную рабочую область, диалоговое окно которой получает доступное имя из видимого заголовка графа (`aria-labelledby`), сохраняя при этом выделение и раскладку; клавиша Escape или кнопка сворачивания закрывают диалог и возвращают фокус клавиатуры на кнопку развёртывания (`labels.title`, `labels.expand` и `labels.collapse` локализуют эти элементы управления). Доступные с клавиатуры элементы управления индексом и режим списка служат альтернативой пространственной навигации. Ограниченная окрестность допускает связь только вместе со всеми её конечными точками. Интерфейс явно сообщает об опущенных связях. Большой граф открывается с индекса, из которого пользователь выбирает окрестность; отсутствие ребра в этом представлении не означает отсутствия связи. Передавайте только авторизованные данные: этот бюджет отображения не является контролем доступа, ограничением хранения или заменой серверной пагинации. Сетка по умолчанию представляет собой детерминированную начальную раскладку, а не причинно-следственное упорядочивание. При передаче координат используйте `entityNodeId` и `relationNodeId`.

Подписи ролей разделяют общий измеренный слой размещения. Каждое упорядоченное вхождение сохраняет свой полный текст и идентификатор, включая повторяющихся участников. Prism измеряет отрендеренную рамку подписи, переносит длинные названия ролей и размещает рамки так, чтобы они не перекрывали другие подписи и узлы. Смещённые подписи соединяются пунктирной выносной линией с серединой собственного пути. Размещение детерминировано для измеренной геометрии; оно не претендует на глобально минимальную раскладку и не кодирует семантический приоритет через положение.

Компонент пересчитывает размещение при изменении путей, текста, шрифтов или размеров узлов. Панорамирование и масштабирование преобразуют ту же мировую геометрию. Кнопка вписывания в экран учитывает подписи за пределами границ узлов; последующие правки сохраняют область просмотра пользователя. Все допущенные рёбра остаются смонтированными, поэтому отсечение по области просмотра не может незаметно отбросить роли или изменить их размещение. `visibleBudget` по-прежнему ограничивает допущенную проекцию инцидентности. Выберите линию, чтобы просмотреть её связь и полный упорядоченный список портов; индекс с поиском остаётся клавиатурной альтернативой. Используйте `useKnowledgeNavigation` из `@omnitron-dev/prism/components/knowledge-graph` для управления навигацией по вложенным окрестностям (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) с сохранением фокуса.

### Выбор движка и область применения {#engine-choices-and-scope}

Научный редактор расширяет существующий стек Tiptap/ProseMirror, позволяя избежать появления второй несовместимой модели документа. BlockNote предоставляет готовый блочный интерфейс поверх ProseMirror; Lexical предлагает другую модель состояния редактора и систему плагинов; Slate/Plate, Milkdown, Editor.js и Quill задают иные контракты интеграции. Ни один из них не работает быстрее автоматически при такой нагрузке. Выбранный подход объединяет в рамках единого контракта MUI-дизайн Prism под управлением хост-приложения, сохранение Markdown и научный рендеринг. При проектировании подписок на транзакции и изолированного рендеринга в React учитывалось [руководство по производительности](https://tiptap.dev/docs/guides/performance) Tiptap.

Для инспектируемых интерактивных диаграмм связей используется React Flow. Его [руководство по производительности](https://reactflow.dev/learn/advanced-use/performance) определяет использование стабильных компонентов узлов, мемоизированных проекций и ограниченных представлений. Рендереры на базе Canvas или WebGL, такие как Cytoscape или Sigma, остаются возможным выбором на уровне хост-приложения для агрегированных обзоров после измерения реального масштаба. Текущий компонент не является неограниченным полотном на миллион узлов или движком семантического вывода. Оба компонента поддерживают задаваемые приложением подписи, данные, политики и реестры расширений; ни один из них не требует конкретного предметного бэкенда.

Исследовательский редактор Prism представляет собой независимо реализованный интерфейс на открытом ядре Tiptap/ProseMirror. Он не включает платный шаблон Tiptap Notion. Стиль взаимодействия с блоками не является форматом хранения или моделью доказательств. Совместная работа в реальном времени, долговечные идентификаторы блоков, офлайн-черновики, предметно-ориентированные семантические команды и проверка доказательств требуют явных протоколов хост-приложения и не подразумеваются самими элементами управления блоками. Браузерный приёмочный набор тестов охватывает реальное перетаскивание, перемещение с клавиатуры, узкие тёмные макеты, доступность и точные снимки сериализованного исходного кода. Отдельный тестовый сценарий ввода в документе из 2000 блоков фиксирует тайминги от события beforeinput до кадра анимации; это локальные диагностические измерения, а не полевые показатели INP или заявление о самом быстром редакторе.

### Дополнительные экспортируемые компоненты {#additional-exported-components}

| Компонент / вспомогательная функция | Точка входа | Назначение |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Селектор эмодзи с поиском (набор данных ~80 кБ gz; импортируйте через этот подпуть, чтобы ограничить загрузку уровнем маршрута) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Рендерер одного глифа эмодзи без поискового каталога селектора |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Санитизированный рендерер Markdown + HTML без грамматик подсветки синтаксиса (поддерживает `math` для ленивой загрузки KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Изображения с сохранением пропорций и доступные кнопки действий для аватаров/баннеров (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Изолированные поля формы загрузки файлов без селекторов даты/времени и бандлов редактора |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Переиспользуемые стили мобильной нижней панели (bottom-sheet) ниже брейкпоинта `sm` для `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Опциональный вспомогательный стиль для chip-компонентов, переносящий длинные подписи без пробелов и сохраняющий размер иконок и кнопок удаления |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Автономный блок диаграммы Mermaid со списком разрешённых текстовых блок-схем при `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Размещение подписей на карте без перекрытий с учётом приоритета вокруг элементов управления MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Структурированное отображение документов TipTap только для чтения без зависимостей редактора |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Доступная таблица числового сравнения в общем диапазоне с различными SVG-фигурами |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Доступная панель пагинации по непрозрачному курсору (`first`, `previous`, `next`, `pending`, `labels`, `status`) с сохранением фокуса |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Сервер-нейтральные вспомогательные функции для точного форматирования десятичных значений и сумм монет (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Сервер-нейтральная фабрика монитора обновлений без зависимостей от React и MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Горизонтальная лента элементов с CSS scroll-snap, адаптивным `itemWidth` и стрелками прокрутки, реагирующими на наведение |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Локализованный статусный chip обратного отсчёта с переходами `later` → `soon` → `urgent` → `overdue` и всплывающей подсказкой `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Сворачиваемый спонсорский слот формата `tile`/`banner`/`compact` с состоянием загрузки, сохраняющим разметку |
| `useAccordion` | `@omnitron-dev/prism/components` | Вспомогательный хук состояния контролируемого и неконтролируемого аккордеона |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Императивный триггер предохранителя (error boundary) и вспомогательные функции разбора кадров стека |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Плагин спойлеров для Markdown и вспомогательные функции преобразования HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Настраиваемые примитивы и расширения панели инструментов TipTap |

## Выборочный импорт компонентов {#opt-in-component-imports}

Console импортирует свои компоненты через выделенные точки входа пакета. Каждая точка входа содержит как JavaScript-код, так и декларации типов в опубликованной сборке, поэтому приложения могут использовать навигацию, компоненты обратной связи и таблицы данных без загрузки карт или текстовых редакторов.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Следующие группы компонентов можно импортировать независимо:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (а также отдельные подпути таблиц стилей `*/styles.css` для `content-renderer`, `knowledge-graph`, `map`, `research` и `research-editor`).

Используйте `@omnitron-dev/prism/core` (или `@omnitron-dev/prism/core/ltr` для приложений с фиксированным направлением текста LTR без `stylis-plugin-rtl`) для `PrismProvider` и его базовых хуков, `@omnitron-dev/prism/ui` для легковесных примитивов MUI v9 и `PrismDatePicker`, `@omnitron-dev/prism/layouts` для композиции макетов, `@omnitron-dev/prism/state` для хранилищ состояния, `@omnitron-dev/prism/netron` для RPC и защитников авторизации (auth guards), а также сервер-нейтральные `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, когда нужно избежать зависимостей от клиентского UI. Корневой индексный модуль (root barrel) сохраняет совместимость, однако выборочные импорты дают потребителю более строгий контроль над графом зависимостей.

## См. также {#see-also}

- [Блоки](./blocks.md) — полностраничные композиции, собранные из компонентов
- [Макеты](./layouts.md) — компоненты каркаса интерфейса
- [Формы](./forms.md) — `<Field>` и формы на основе схем
- [Каталог хуков](./hooks-catalog.md) — все 55 React-хуков
- [Тема](./theme.md) — цвета, типографика, тёмный режим
