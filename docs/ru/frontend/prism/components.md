---
sidebar_position: 2
id: "ru/frontend/prism/components"
slug: "/ru/docs/frontend/prism/components"
title: "Каталог компонентов"
description: "Покомпонентный справочник виджетов в Prism."
locale: "ru"
canonicalId: "frontend/prism/components"
canonicalSha256: "6d5991d519077381"
---

# Каталог компонентов {#components-catalog}

Выберите задачу, попробуйте пример и откройте **Source code**, чтобы изучить TypeScript.
Справочник остаётся доступным даже при отключённом JavaScript.

| Задача | Раздел |
| --- | --- |
| Объяснить ошибку или показать прогресс | [Статус и обратная связь](#status--feedback) |
| Предложить перезагрузку без потери черновика | [Уведомления об обновлениях](#update-notices) |
| Отобразить записи | [Отображение данных](#data-display) |
| Переключаться между экранами | [Навигация](#navigation) |
| Собрать ввод пользователя | [Формы](#input--form) |
| Организовать страницу | [Утилиты компоновки](#layout--utility) или [макеты страниц](./layouts.md) |
| Собрать рабочую область документов | [Макет документа](#doclayout) или [рабочие области исследований](./research.md) |

Используйте [блоки](./blocks.md) для готовых разделов экрана.
Перед интеграцией компонента проверьте [импорты](#per-component-subpaths) и [поведение при работе с клавиатуры](#accessibility--across-the-catalog).

## Статус и обратная связь {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Этот пример начинается в корректном состоянии. Выберите **Show validation error**, чтобы изучить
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
| `title` | `ReactNode` | — | Жирная первая строка |
| `onClose` | `() => void` | — | Колбэк закрытия (кнопка закрытия рендерится только при `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Визуальная выразительность |
| `icon` | `ReactNode \| false` | (определяется автоматически) | Переопределение (или `false`, чтобы скрыть) |
| `closable` | `boolean` | `false` | Показать кнопку закрытия (необходимо, чтобы `onClose` рендерил кнопку) |

**`<FormAlert>`** — это каноническая поверхность для **встроенных** ошибок
формы: toast/snackbar предназначены для кратковременных фоновых
событий. По умолчанию используется `severity="error"`; передавайте сообщение в качестве
**children** (пропа `error` нет). Когда включён `autoScroll`, компонент
учитывает настройку `prefers-reduced-motion: reduce` (используя `behavior: 'instant'` вместо
`'smooth'`). Пример использования с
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
приложение и рендерите его уведомление над маршрутизатором. Функция чтения принадлежит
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

Приведённая выше функция чтения сравнивает только идентификаторы сборок. Для режима обслуживания используйте доверенную
конечную точку статуса, которая явно разрешает или завершает удержание. Определите способ
отображения каждого состояния до включения блокирующего ответа.

| Снимок | Что видит пользователь | Когда изменяется |
| --- | --- | --- |
| `current` | Уведомления нет | Также является начальным серверным снимком до первого чтения. |
| `scheduled` | Неблокирующее объявление | Необязательный параметр `checkAt` в миллисекундах эпохи запрашивает повторное чтение. Достижение этого времени не может запустить удержание. |
| `holding` | Модальное окно с обязательным `title` | Подтверждённый статус или `updates.hold(data)` после авторизованного отказа из-за обслуживания. |
| `unconfirmed` | Блокирующее уведомление остаётся открытым | Чтение завершилось ошибкой или потеряна связь во время удержания. Предложите `updates.refresh()`. |
| `available` / `load-error` | Неблокирующее уведомление с предоставленным вами действием | Другая сборка или ошибка предзагрузки Vite. Ошибка ресурса сама по себе не может доказать наличие обновления. |

`useUpdateMonitor` запускает и освобождает наблюдателя вместе со своим компонентом.
Интервалы по умолчанию составляют 60 секунд в обычном режиме и 5 секунд при блокировке.
Тайм-аут чтения составляет 5 секунд. Скрытые или офлайн-вкладки прекращают опрос и
выполняют повторную проверку при возврате. Неудачное чтение само по себе не может снять удержание. Держите
форму смонтированной за модальным окном. Клавиша Escape и клики по фону не могут закрыть
его. Монитор никогда не перезагружает вкладку и не повторяет операцию пользователя.
Чтобы инициализировать монитор в раннем модуле начальной загрузки или в серверно-нейтральном коде
без подключения React или MUI, импортируйте `createUpdateMonitor` (и его типы
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
из `@omnitron-dev/prism/update-monitor` — он экспортирует точно такую же фабрику,
что и `@omnitron-dev/prism/components/alert`, оставляя `useUpdateMonitor` и
`UpdateNotice` внутри UI-точки входа.
Смотрите, как [Console обрабатывает сбойный маршрут](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

Модуль `@omnitron-dev/prism/components/alert` также экспортирует `<NotificationCenter>` —
доступный с клавиатуры диалог уведомлений, используемый Console и рабочими областями для
совместных исследований. Открытие диалога никогда не отмечает элементы как прочитанные автоматически;
хост-приложение передаёт авторизованный список с пагинацией `items: NotificationCenterItem[]`,
счётчик `unreadCount`, состояние фильтра `unreadOnly`, а также колбэки `onOpenItem`, `onMarkRead` и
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
для snackbar автоматически — оберните приложение в `<SnackbarProvider>` (из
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

| Проп | Тип | По умолчанию |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (мс) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (`SnackbarOrigin` из MUI) | — |
| `key` | `string \| number` | — |

Хук `useSnackbar()` также предоставляет быстрые методы `success` / `error` / `warning` /
`info` / `close`. Настройте `defaultDuration`, `defaultPosition`
и `sx` в `<SnackbarProvider>` (`maxSnackbars` объявлен в типе пропов
для совместимости, но игнорируется во время выполнения: одновременно отображается не более
одного snackbar, и каждый вызов `show()` заменяет текущий).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ru" />

`<ConfirmDialog>` — это управляемый компонент: передавайте `open` /
`onClose` / `onConfirm` (хук `useConfirmDialog` отсутствует):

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
во время его выполнения. Внутри `<ConfirmDialog>` защищает и `onConfirm`, и
`onClose` с помощью синхронной ссылки `acting`, чтобы быстрые двойные клики или повторно входящие
колбэки игнорировались до того, как React применит отключённое состояние, подавляет повторы удержанной
клавиши `Enter` (`event.repeat`) в `DialogActions` и перемещает фокус на
`[role="dialog"]` в `useLayoutEffect`, когда `open && loading` отключает
сфокусированную кнопку действия — или когда `disabled` отзывает подтверждение, пока фокус находится на **Confirm**
(оставляя фокус на **Cancel**, если фокус был на **Cancel**), — чтобы фокус никогда не
сбрасывался на `document.body` (удерживая `Escape` внутри диалога даже при
немедленном отклонении или изменении прав прямо во время проверки). Также экспортируется пресет `<DeleteDialog>`. Передайте
`mobileSheet` (по умолчанию `false`) в `<ConfirmDialog>` или `<DeleteDialog>` — либо
примените экспортируемый вспомогательный стиль `mobileDialogSheetSx` из
`@omnitron-dev/prism/components/confirm-dialog` к пользовательскому MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>`, — чтобы отображать нижнюю шторку
ниже точки останова `sm` (до `90dvh`, с учётом безопасных областей и `env(keyboard-inset-height)`,
прокручиваемым содержимым и переносом кнопок действий), оставляя десктопный режим, `fullScreen`
и `scroll="body"` без изменений.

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

Не передавайте `onClose`, пока проверку нельзя безопасно закрыть; фокус возвращается на
триггер после выхода через `useOverlayFocusReturn`.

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

Индикатор загрузки на всю область просмотра — типичный сценарий использования в качестве fallback для Suspense:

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

Оба пропа `illustration` и `icon` принимают `ReactNode` (встроенных
именованных иллюстраций нет). `icon` рендерится внутри
круглой цветной обёртки; `illustration` рендерится как есть.
Предустановленные варианты — `SearchEmptyContent` и `LoadingEmptyContent`.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="ru" />

Функция `fallback` получает один объект `FallbackProps`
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
обработчиков событий — они обрабатываются глобальными обработчиками ошибок `window`.
Не передавайте `fallback`, чтобы использовать встроенный экран ошибки (с подробностями
стека в режиме разработки).

Разместите границу маршрута вокруг `outlet` и держите постоянные редакторы
за её пределами. Если новое значение `resetKeys` вызывает сбой, граница
показывает fallback один раз. Последующее изменение ключей сбрасывает уже
отображённый fallback. Это предотвращает повторные попытки перехода по сбойному маршруту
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

`CountdownRing` ведёт обратный отсчёт до **конечного срока** (`Date` или ISO-строка),
а не в течение заданной длительности: он переживает перемонтирование и
перевод вкладки в фоновый режим, с чем таймер длительности не справляется.
`totalMs` служит лишь знаменателем для заполненной доли — если его не указывать,
кольцо начинается полностью заполненным. Оно переключается на `warningColor` при значении ниже
`warningThresholdMs` и на `expiredColor` по истечении срока.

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

`StatCard` принимает `label` и `value` (оба обязательны), а также `change` (процент, отображаемый с указанием направления), `icon`, `color`, `subtitle` и `loading`. Он расширяет `Omit<CardProps, 'children'>`, поэтому `title` является допустимым свойством — унаследованным от `Card` — однако это *заголовок карточки*, а не сам показатель. Плитка с заданными `title` и `total` отображает заголовок с пустым показателем под ним, из-за чего неверная пара свойств не выглядит сломанной на первый взгляд. В узких контейнерах `StatCard` использует встроенный контейнерный запрос (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'` при переданном `icon`): текстовый столбец корректно переносится (`minWidth: 0`, `overflowWrap: 'anywhere'`), скелетоны загрузки ограничены по ширине (`maxWidth: '100%'`), а декоративная обёртка `icon` (`aria-hidden="true"`) автоматически скрывается при ширине менее `10rem`.

| Свойство | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Визуальная выразительность |
| `title` | `ReactNode` | — | Заголовок в шапке карточки |
| `subheader` | `ReactNode` | — | Подзаголовок в шапке карточки |
| `headerAction` | `ReactNode` | — | Слот в правом верхнем углу шапки |
| `actions` | `ReactNode` | — | Строка действий в нижней части |
| `disablePadding` | `boolean` | `false` | Отключить внутренние отступы содержимого |

`Card` расширяет компонент `Card` из MUI, поэтому свойства MUI (`onClick`, `elevation`, `sx`, …) передаются напрямую. Также экспортируются `CardSection` и `StatCard`. Карточки обычно размещают внутри `<Grid>` — сам компонент `<Card>` не отвечает за раскладку.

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

Запасной вариант **детерминирован** — одно и то же имя всегда даёт один и тот же цвет и инициалы, поэтому пользователей можно визуально различать даже без фотографий.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ru" />

`<Badge>` оборачивает компонент Badge из MUI (используйте `badgeContent` / `variant="dot"`). Для наложения счётчика удобнее использовать вспомогательный компонент `<CountBadge>` (со свойствами `count` / `max`); `<StatusDot>` отображает отдельную точку статуса:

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

Низкоуровневая таблица. Для большинства таблиц в приложении предпочтительнее использовать [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) или `<AdminDataTable>` (реэкспортируется из `components/admin-filters`), которые добавляют фильтрацию, сортировку, пагинацию и действия со строками.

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

Начиная с Prism 0.4.13, задайте `rowHeader: true` для столбца, который идентифицирует каждую запись. Его ячейки становятся нативными заголовками строк, благодаря чему программа чтения с экрана может определить запись во время чтения значения из другого столбца.
Компонент также поддерживает свойства `selectable`, `sortable`, `paginated`, `rowGroup` (`{ key, label, header, collapsed? }` — отображает по одному подписанному элементу `<tbody>` на каждую группу на текущей странице с невыбираемыми строками `data-group-header`, которые пропускаются при навигации клавишами со стрелками в `TableViewport` и исключаются из подсчёта пагинации с сохранением исходных индексов страницы в колбэках строк) и `loading` (см. `TableProps`). И `Table`, и `AdminDataTable` используют ограниченный фокусируемый с клавиатуры `TableViewport` с локализуемым `scrollLabel`. Пагинация остаётся за пределами области прокрутки и адаптируется к ширине контейнера (скрывая селектор количества строк на странице, если `onRowsPerPageChange` не передан, устраняя дублирование активного размера страницы и сбрасывая перемещаемый фокус меню пагинации при повторном открытии); `maxHeight` ограничивает высоту списка строк. Ячейки закреплённой шапки используют непрозрачную поверхность темы. Строки с `onRowClick` принимают неповторяющиеся нажатия `Enter` и `Space`, когда фокус находится на самой строке (игнорируя удерживание клавиши с `event.repeat`); клавиатурные события от вложенных интерактивных элементов управления (включая `[role="combobox"]` и `[role="option"]`) сохраняют своё исходное поведение.

Используйте `TableColumn.minWidth` или `sx` самой таблицы, чтобы столбцы оставались читаемыми. `AdminDataTable` принимает `minWidth` для всей таблицы и `ColumnDef.minWidth` для отдельных столбцов. Для составной таблицы MUI можно напрямую переиспользовать ту же область просмотра:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Оставляйте пагинацию за пределами `TableViewport`. Она предоставляет область прокрутки, а не данные строк, сортировку или вторую реализацию пагинации.

Для числовых сравнений с общим диапазоном, где пользователям программ чтения с экрана и зрячим читателям нужны точные значения рядом с визуальными маркерами, модуль `@omnitron-dev/prism/components/table` (также реэкспортируется из `@omnitron-dev/prism/components` и корня пакета) экспортирует `ComparisonScale` (вместе с `ComparisonScaleProps` и `ComparisonScaleRow`):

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

`ComparisonScale` отображает нативный элемент `<table>` с заголовками строк, декоративной дорожкой SVG dot-plot (`aria-hidden="true"`) и значениями в `<bdi>`. Каждая строка использует одну из четырёх различных форм маркера (`'circle' | 'square' | 'diamond' | 'triangle'`); `0` отображается в начале диапазона, `null` выводит `missingLabel` (по умолчанию `'—'`) без маркера, а некорректные границы, дублирующиеся идентификаторы, неподдерживаемые формы или выходящие за диапазон значения выбрасывают `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (также реэкспортируется из `@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components` и `@omnitron-dev/prism`) предоставляет административную таблицу с серверной пагинацией, сортировкой и выбором строк, построенную на базе `TableViewport` с явным разделением состояний чтения, благодаря чему устаревшие строки и преждевременные итоги никогда не просачиваются при смене запроса или прав доступа.

| Состояние | Свойства | Поведение при рендеринге |
| --- | --- | --- |
| Первое чтение или смена области видимости | `loading={true}` (имеет приоритет над `refreshing`) | Устанавливает `aria-busy="true"` на таблице, рендерит метку `role="status"` (`loadingLabel`, по умолчанию `'Loading data…'`) за пределами занятой таблицы, показывает строки-скелетоны с `aria-hidden` и скрывает предыдущие строки, `loadError`, `renderExpanded`, `bulkActions` и `TablePagination` (подавляя преждевременные итоги `0–0 of 0`). |
| Обновление той же авторизованной страницы | `refreshing={true}` с подтверждёнными `data` (`loading={false}`) | Устанавливает `aria-busy="true"`, объявляет `refreshingLabel` (по умолчанию `'Refreshing data…'`, с корректным переносом на узких экранах) за пределами таблицы, сохраняет текущие строки и диапазон видимыми только для чтения, отключает сортировку, выбор, клавиатурную навигацию `TableViewport` и пагинацию (немедленно закрывая открытое портальное меню выбора количества строк на странице через `<TablePagination key={busy ? 'pending' : 'ready'}>`), скрывает `bulkActions` и частичную ошибку `loadError`, устанавливает `inert` на `<tbody>`, переносит клавиатурный фокус со строки с ключом или развёрнутой детализированной строки с ключом (`rowKey` или `row.id != null` / `data-keyed`, сохраняя для интерактивных строк `tabIndex={-1}` и добавляя префикс `group:` к ключам фрагментов групп) на `TableViewport` (`[role="region"]`) и восстанавливает фокус на тот же самый DOM-узел после чистого обновления (отменяя восстановление при изменении пагинации/сортировки, действиях пользователя или отсутствии строки), а также блокирует события указателя, клика, изменения, отправки формы и клавиатурной активации из **порталов React** внутри ячеек или развёрнутых строк (оставляя `Tab` и `Escape` активными для перемещения фокуса и закрытия). |
| Обновление без пригодных для показа строк | `refreshing={true}` с `data={[]}` | Рендерит только статус `refreshingLabel` и скелетоны с `aria-hidden`; скрывает `emptyMessage`, `loadError`, пагинацию и `Previous page`. |
| Подтверждённый пустой запрос | `data={[]}`, `total={0}`, `!loading && !refreshing`, нет `loadError` | Рендерит `<EmptyIcon />` и `emptyMessage` (`role="status"`), без диапазона пагинации и с неинтерактивными обычными заголовками сортировки. |
| Пустая последующая страница | `data={[]}`, `total > 0`, `!loading && !refreshing`, нет `loadError` | Объявляет `paginationLabels.emptyPage` (по умолчанию `'No rows on this page'`) и рендерит фокусируемую кнопку `Previous page` (`paginationLabels.previousPage`) при `page > 0` без вводящего в заблуждение диапазона. |
| Ошибка чтения | Непустое значение `loadError`, `!loading && !refreshing` | При `data={[]}`: отображает `loadErrorLabels.empty` (`'Could not load this data'`) + детали ошибки, скрывает `emptyMessage` и пагинацию и оставляет кнопку `Previous page` активной при `page > 0`. При `data.length > 0`: рендерит предупреждающий баннер (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) над существующими строками. |

`AdminDataTable` не хранит внутренний кэш предыдущих страниц. Передайте `viewportRef` (`Ref<HTMLDivElement>`), чтобы ссылаться на постоянную область прокрутки `TableViewport` (без пагинации) во всех состояниях загрузки, обновления, пустого результата и ошибки — например, в качестве `fallbackFocusRef` для оверлея, когда исходная строка исчезает из таблицы при открытой панели деталей. Внутри горизонтально прокручиваемой области `TableViewport` элементы управления в состоянии `:focus-visible` (`button`, `a[href]`, `[role="button"]`), чьи границы или кольцо фокуса обрезаются у любого из горизонтальных краёв, горизонтально прокручиваются в область видимости (`behavior: 'instant'`, как в LTR, так и в RTL) без прокрутки всей страницы и без повторного перемещения фокуса (это пропускается при программном восстановлении фокуса после обновления). Панель массовых действий использует flex-перенос с `marginInlineEnd: 'auto'` на счётчике выбранных элементов, поэтому массовые действия аккуратно переносятся в LTR и RTL при ширине `320px` и размере текста 200% без обрезания колец фокуса. Элемент управления пагинацией скрывает селектор размера страницы, если `onPageSizeChange` не передан, устраняет дублирование активного `pageSize`, сбрасывает фокус меню при повторном открытии, закрывает открытые меню размера страницы, если их прерывает чтение данных, переносит инициированный с клавиатуры фокус пагинации на `TableViewport` во время `busy`/`loading` и возвращает фокус на соответствующую кнопку пагинации после поступления запрошенной страницы (или на кнопку **Previous page** пустой страницы, когда последующая страница становится пустой). Включайте `refreshing` **только** тогда, когда аутентифицированный пользователь, права доступа, рабочее пространство, фильтры, сортировка и страница не изменились. Всякий раз, когда что-либо из этого меняется, очищайте предыдущие `data`, `total`, `selectedKeys`, открытые меню строк и `loadError`, устанавливайте `loading={true}` и отбрасывайте запоздалые ответы от устаревших запросов.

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

`useChart` объединяет ваши переопределения с настройками по умолчанию для темы Prism (цвета, линии сетки, всплывающие подсказки, шрифты). Всегда используйте этот хук вместо передачи «сырых» параметров ApexCharts — это позволяет сохранять единообразие оформления.

Отдельная точка входа `components/chart` не включает графики в основной реэкспорт (barrel) компонентов приложения. Библиотека построения графиков загружается лениво. Числовые значения высоты резервируют место под график на время загрузки; обёртка может сжиматься внутри flex- и grid-контейнеров. Всплывающие подсказки и легенды наследуют активную тему, включая пользовательские префиксы CSS-переменных. Параметр `prefers-reduced-motion` отключает анимации, даже если вызывающий код явно их включает.

Для операционных временных рядов используйте прямые линии, явно указывайте единицы измерения и метки локального или UTC-времени. Тип `ChartSeries` принимает `Array<number | null>`, `number[][]`, `Array<{ x: string | number; y: number | null }>` и `Array<{ x: string | number; y: [number, number] | null }>` (для интервалов `rangeBar` и `rangeArea`, тогда как верхнеуровневый `number[]` остаётся числовым для круговых и кольцевых диаграмм `pie`/`donut`). Для пропущенных замеров используйте `null` (`y: null`); не подставляйте нули и не соединяйте длинные разрывы. Укажите доступное имя (`role="img"`, `aria-label`) и предусмотрите табличную альтернативу, если важны точные значения. Элементы управления выбором должны быть обычными кнопками, доступными с клавиатуры и расположенными вне изображения. `ChartLegends` переносит длинные подписи на новую строку.

Поддерживаемые значения `type`: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (Типа `column` нет — используйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="ru" />

Слайды передаются как **children** (а не через свойство-массив `slides`):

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
| `spacing` | `number` (пикс.) | `0` |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="ru" />

Управляйте состоянием открытия и текущим индексом с помощью `useLightbox`, затем передайте результат `getLightboxProps()` в `<Lightbox>` (который принимает массив `slides`). Свойства `controller` нет:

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

Добавляет: контейнер с заданным соотношением сторон через `ratio` (без сдвига макета), резервное отображение при ошибке (URL `fallbackSrc` или `ReactNode` в `fallback`), `overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, который отображается даже при показе `fallback` или когда `src`/`srcSet` пусты), ленивую загрузку по умолчанию (отключается через `disableLazy`) и опциональный `placeholder` загрузки. (Свойство называется `ratio`, а не `aspectRatio`.) Обновление источника (`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`) увеличивает внутреннее поколение рендера, что синхронно перемонтирует базовый элемент `<img>` и игнорирует устаревшие колбэки `onLoad`/`onError` от отменённых запросов, предотвращая мелькание старых кадров при быстрых переходах `A → B → A`.

Для интерактивных областей загрузки и смены аватара или баннера импортируйте `<ImageAction>` (наряду с `Image` и `ImageWithDefault`) из `@omnitron-dev/prism/components/image`:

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

`ImageAction` оборачивает `<Image>` в один доступный компонент `ButtonBase` с центрированной иконкой `CameraIcon` (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`, `aria-controls`/`aria-describedby`/`aria-haspopup`); кнопку удаления следует размещать как соседний элемент, а не вкладывать интерактивные элементы внутрь.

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

Каждый тег имеет вид `{ id, name, slug, postCount, … }`; облако масштабирует размер тегов пропорционально `postCount`. При `variant="list"` вместо облака отображается ранжированный список. Обработчик `onTagClick` получает полный объект тега.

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
| `heading` | `string` | — | Заголовок страницы над цепочкой |
| `activeLast` | `boolean` | `false` | Оставить последний элемент кликабельным |
| `backHref` | `string` | — | Показывает стрелку «Назад» перед заголовком |
| `action` | `ReactNode` | — | Слот для действия справа |
| `linkComponent` | `ElementType` | — | Компонент `Link` маршрутизатора для клиентской навигации |

Передайте `linkComponent` (например, `Link` из react-router), чтобы навигация по ссылкам оставалась клиентской. Задайте родительским элементам реальные адреса назначения, а текущую страницу оставьте без `href`. Текущая страница объявляется с помощью `aria-current="page"`. Кнопка возврата, элементы цепочки и свёрнутые ссылки переполнения обеспечивают минимальный размер интерактивной области `24 × 24` пикс. На этом сайте включено исправление Prism, благодаря которому оба уровня остаются читаемыми в активной теме ещё до гидратации.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ru" />

Выпадающее меню. Используется вместе с `<IconButton>` или любым другим триггером:

`<Menu>` управляется конфигурацией — передайте `items` (массив `MenuItemDef[]`) и контролируйте состояние открытия и привязки через хук `useMenu`. Дочерние компоненты `<MenuItem>` / `<MenuDivider>` отсутствуют:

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

Структура элемента: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`. Для контекстных меню по правому клику также экспортируется вариант `<ContextMenu>`.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ru" />

Многоколоночное выпадающее меню для сайтов с глубокой структурой навигации. Оно управляется конфигурацией — передайте массив `data` (дочернего компонента `<MegaMenuColumn>` нет). Используйте `MegaMenu` (автоматический выбор) либо явные варианты `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Компактные карточки для навигационных разделов. `<NavCard>` выполняет переход через `to` + `linkComponent` (а не `href`); `icon` имеет тип `ReactNode`. `<NavCardGrid>` автоматически переносит элементы на основе `minTileWidth` (а не фиксированного числа `columns`):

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

Конструктор боковой навигации. `<DashboardLayout>` использует его внутри, но вы можете применять его и отдельно:

Управляется свойством `data` — массивом секций, каждая из которых содержит опциональный `subheader` и массив `items` (активное состояние определяется автоматически на основе маршрутизатора):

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` — явные варианты раскладки.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="ru" />

Индикатор загрузки в верхней части страницы — отображается во время переходов между маршрутами. Передайте ему текущий `pathname` (и опционально `search`) из маршрутизатора; при их изменении загрузка завершается:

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

По умолчанию располагается горизонтально; передайте `orientation="vertical"` для бокового пошагового индикатора. `StepperActions` + `useStepper` обеспечивают связывание кнопок «Далее», «Назад» и «Сбросить».

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ru" />

Отдельного компонента `<Tab>` нет. Либо передайте массив `tabs` из элементов `{ value, label, content }`, либо скомпонуйте дочерние `<TabPanel>` — `<Tabs>` построит панель вкладок из `value` / `label` каждой панели и отобразит активную. `onChange` получает новое значение напрямую.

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

Хук `useTabs` управляет состоянием активного значения, если оно нужно вам вне компонента. Переопределения темы `MuiTab` в Prism применяют внутренний контур клавиатурного фокуса (`outlineOffset: -4`) для `:focus-visible` / `.Mui-focusVisible`, чтобы рамка фокуса не обрезалась по краям прокручиваемых панелей вкладок (`.MuiTabs-scroller`) без изменения области нажатия.

Неуправляемые вкладки выбирают первый доступный элемент. Если все элементы отключены, активной панели нет. Управляемые вкладки, у которых `value` отсутствует или отключено, также оставляют все встроенные панели неактивными. Для режима предварительного просмотра только для чтения или представления, ожидающего гидратации, храните выбор в управляемых `value` и `onChange`, отображая начальное содержимое вне отключённой панели вкладок (или через внешний `panelId`); последующее включение вкладок активирует выбранный элемент. Передайте `panelId` в `TabItem`, чтобы связать вкладку с внешней панелью, если `content` не задан, и укажите `compactBelow` (`Breakpoint | number`), чтобы измерять flex-слот панели вкладок (исключая `action`) с помощью `ResizeObserver` и переключаться на `NativeSelect` ниже порогового значения — при смене режима фокус корректно переносится, выбранная вкладка сохраняется без вызова `onChange`, а роли панелей меняются на `role="region"` (закрываемые вкладки остаются вкладками при любой ширине).

Для индивидуально закрываемых вкладок задайте `closable: true` у каждого элемента и передайте `onClose(value)`. Значок закрытия является частью самой вкладки, а клавиша **Delete** запрашивает закрытие, когда фокус находится на вкладке. Нажатие на кнопку закрытия не выбирает неактивную вкладку. `closeDisabled` временно запрещает закрытие, оставляя выбор доступным; `closeLabel` задаёт локализованное доступное имя. Те же параметры работают и для дочерних компонентов `TabPanel`. Закрытие — это запрос: вызывающий код отвечает за подтверждение и удаление, а также за выбор вкладки в управляемом режиме. После удаления фокус переходит к следующей доступной вкладке или к предыдущей при закрытии последней — но только если фокус оставался на закрываемой вкладке или на `document.body`. Перемещение фокуса в другое место (или отмена отложенного закрытия) сбрасывает запланированное восстановление фокуса, чтобы последующее удаление никогда не перехватывало фокус. Когда все вкладки удалены, вызывающему коду следует перевести фокус на элемент создания вкладки или другое логически следующее действие. По умолчанию вкладки остаются незакрываемыми.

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

Оберните содержимое в `<ScrollSpyProvider>`, отметьте каждую отслеживаемую область компонентом `<ScrollSpySection id="…">` и считывайте видимую секцию из хука `useScrollSpy()` (`activeId`) для управления вашей навигацией. Единого готового виджета навигации `<ScrollSpy items={…}>` нет:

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

Отслеживает, какая секция находится в области просмотра, с помощью `activeId`. Используется на страницах документации.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ru" />

Прокручивает окно обратно к началу страницы при каждом изменении маршрута — передайте текущий `pathname` из маршрутизатора:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Этот компонент сбрасывает прокрутку при переходе — это не плавающая кнопка «Наверх». Для такой кнопки используйте хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="ru" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кроссбраузерная стилизация нативной прокрутки. При использовании точного указателя (мыши) ползунок прозрачен в состоянии покоя и появляется при наведении на контейнер или при попадании клавиатурного фокуса внутрь. Изменение видимости не влияет на размер области прокрутки. Сенсорный ввод и режим принудительных цветов (`forced-colors`) сохраняют нативные элементы управления заметными.

`autoHide` по умолчанию имеет значение `true`; задайте `autoHide={false}`, чтобы ползунок отображался постоянно. `hideScrollbar` по-прежнему явно скрывает полосу прокрутки, сохраняя возможность скроллинга. Общая базовая CSS-стилизация обеспечивает такое же поведение для вложенных областей с переполнением.

## Ввод данных и формы {#input--form}

### `Field` (пространство имён: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="ru" />

`Field` — это **пространство имён** элементов ввода, интегрированных с `react-hook-form`: вы используете `<Field.Text>`, `<Field.Select>`, `<Field.Number>` и т. д., а не единый полиморфный элемент `<Field>`. Каждое поле считывает данные из окружающего `FormProvider` библиотеки `react-hook-form` по имени `name`:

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
| `name` | `string` | Сопоставляется с полем react-hook-form (обязательно) |
| `rules` | `RegisterOptions` | Правила валидации react-hook-form для конкретного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Унаследованы от `TextField` в MUI |

Если обернуть форму в [`<SchemaProvider>`](./forms.md), сообщения из схемы Zod автоматически передаются в поля (с поддержкой i18n); `rules` переопределяет правила для отдельного поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ru" />

Небольшой индикатор статуса или категории (не путать с HTML-тегом `<label>` для форм). Используйте `color` + `variant` для цветовых меток статуса; также доступны готовые пресеты `StatusLabel` и `BooleanLabel`:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Изолированная точка входа — `@omnitron-dev/prism/components/label`. Доступны варианты `soft` (по умолчанию), `filled`, `outlined` и `inverted`. Цветные метки в варианте `soft` измеряют контрастность относительно своей полупрозрачной заливки, наложенной поверх поверхности `paper` из темы, а не просто относительно цвета самой бумаги. Они выбирают оттенок с контрастностью не менее 4.5:1 для мелкого текста, при необходимости используя расширенную тональную шкалу Prism. Это также учитывает пресеты с инвертированными тональными ролями в тёмной теме. Вариант `inverted` для сравнения использует свою белую поверхность.

Цвета остаются привязанными к CSS-переменным темы и пользовательскому префиксу. Обычные палитры MUI без подходящего оттенка или фирменные цвета, которые могут быть вычислены только браузером, используют запасной семантический цвет текста. С помощью `sx` можно переопределить оформление; при изменении цвета поверхности или текста обязательно проверяйте итоговую контрастность. Сохраняйте текстовое обозначение состояния рядом с цветом и используйте читаемый размер шрифта внутри масштабируемых визуализаций.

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

Когда `debounce > 0`, обработчик `onChange` вызывается через указанное количество миллисекунд после того, как пользователь прекращает ввод (он получает исходную строку) — это избавляет от необходимости подключать `useDebounce` в каждом месте вызова. Кнопка очистки встроена. Свойство `aria-label` задаёт имя поля независимо от `placeholder`, а `clearTooltip` задаёт подсказку для кнопки очистки.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ru" />

`<DateRangePicker>` — это диалоговое окно, управляемое хуком `useDateRangePicker`: просто передайте возвращаемый хуком объект через spread-оператор (даты представляют собой значения Day.js):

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

Параметр `variant` принимает значение `'input'` (по умолчанию) или `'calendar'`; передайте `translations` для локализации диалога (включая `loading`, `loadError` и `retry` для бандла `@mui/x-date-pickers`, загружаемого по требованию при первом открытии диалога: клавиша Escape и кнопка отмены остаются активными во время загрузки, кнопка применения ждёт загрузки и валидации полей, а при ошибке загрузки отображается баннер с `role="alert"` и кнопкой повтора). Также экспортируется `<DateRangeInput>` — встроенная форма с двумя полями, открывающая диалог по нажатию Enter или пробела и синхронизирующая внешние обновления `startDate`/`endDate` даже во время загрузки.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ru" />

Предназначен для ввода длительности (TTL, таймауты). Значением является длительность **в секундах** (`null` означает постоянно / бессрочно):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` получает значение `number | null` (в секундах). Произвольные значения требуют целого числа в диапазоне `1..9999` (`/^\d+$/`); пустые, нулевые, отрицательные, дробные, записанные в экспоненциальной нотации или выходящие за пределы диапазона черновики остаются невалидными и не вызывают `onChange` — ни потеря фокуса, ни смена единицы измерения времени не восстанавливают устаревшее валидное значение. Невалидные черновики отображают видимое сообщение с `role="alert"`, связанное через `aria-describedby`, устанавливают нативную валидность ограничений через `setCustomValidity` (блокируя отправку формы по нажатию `Enter`) и синхронно уведомляют `onValidityChange?: (valid: boolean) => void`, чтобы родительские формы и диалоги могли отключать кнопку подтверждения при `false`. Повторно возвращённые родительским компонентом обновления сохраняют режим пользовательского ввода доступным для редактирования, даже если число секунд совпадает с одним из пресетов, тогда как внешнее изменение `value` заменяет черновик без округления непредставимых значений (например, `1.5` часа отображается как `1.5` и вызывает `onValidityChange(false)`, пока значение не будет исправлено или заменено пресетом).

Селектор единиц измерения использует компонент `Select` из Prism со сбросом фокуса (поэтому отмена по `Escape` и повторное открытие сбрасывают перемещаемый фокус на активный вариант), группа пресетов имеет `aria-label={labels?.title ?? 'Duration'}`, а гибкий перенос на основе `rem` предотвращает обрезание элементов управления при ширине `320px` и масштабе текста 200%. Передайте `labels` (`DurationPickerLabels`), чтобы локализовать подписи пресетов (`presets`), названия единиц измерения (`hours`, `days`, `weeks`, `months`), доступные имена полей (`amount`, `unit`) и сообщение валидации (`invalidAmount`, по умолчанию `'Enter a whole number from 1 to 9999.'`).

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ru" />

Выпадающий список стран по стандарту ISO 3166 с флагами и поиском. Компонент **не содержит встроенных ресурсов** — вызывающая сторона передаёт список `options` (и при необходимости функцию-резолвер `getFlagSrc`); Prism не включает данные о странах в бандл:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

В качестве значения и аргумента при изменении передаётся двухбуквенный код ISO 3166-1 alpha-2 в нижнем регистре.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ru" />

Форматированный текстовый редактор на базе TipTap и компонент для отображения только для чтения. Свойство `toolbar` принимает **пресет** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) или явную конфигурацию `{ items: [...] }`, а не просто массив:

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

Изменения передаются синхронно при транзакции редактора; ресурсоёмкое сохранение или предпросмотр следует откладывать (debounce) на стороне хоста, а не в основном черновике. Отключённые элементы панели инструментов напрямую передают `disabled` в `ButtonBase`, благодаря чему недоступные команды пропускаются при навигации клавишей Tab и не могут быть активированы; `useToolbarState` оценивает `canUndo` и `canRedo` независимо друг от друга, поэтому пустой стек отмены никогда не отключает повтор действия.

Для уменьшения размера бандла, когда маршруту не требуется подсветка синтаксиса или редактирование:

- Импортируйте `Editor` из `@omnitron-dev/prism/components/editor/plain`, чтобы получить те же пресеты панели инструментов и обычные редактируемые блоки кода (с сохранением атрибута языка блока кода) без включения грамматик `lowlight` и выбора языка.
- Импортируйте `TipTapRenderer` и `registerTipTapNode` из `@omnitron-dev/prism/components/tiptap-renderer` для отображения только для чтения без подключения зависимостей редактора.

Формат хранения — JSON-документ TipTap: он переносим между режимами редактирования и просмотра, индексируется для полнотекстового поиска и безопаснее сырого HTML. (Обратите внимание на заглавную букву T в экспорте рендерера: `TipTapRenderer`.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ru" />

Используйте отдельную точку входа для отображения сохранённых документов TipTap, Markdown или HTML. Если содержимое включает код с подсветкой синтаксиса, импортируйте таблицу стилей один раз в точке входа приложения. Рендерер сам выбирает формат на основе переданного содержимого.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Свойства: `content`, `compact`, `className`, `sx`, `markdownComponents` и `routerLinkComponent` (передайте компонент `Link`, интегрированный с маршрутизатором, чтобы внутренние переходы оставались на стороне клиента).

Для рендеринга Markdown и санитизированного HTML без грамматик подсветки синтаксиса импортируйте `MarkdownView` (вместе с `MarkdownProps`) из `@omnitron-dev/prism/components/markdown-view` — он выполняет цепочку `rehypeRaw` → `rehypeSanitize` → пользовательские `rehypePlugins` и поддерживает `embeddedMedia="text"`, а также опциональное свойство `math` (ленивую загрузку KaTeX вместе с `@omnitron-dev/prism/components/research/styles.css` для формул `$...$`, `$$...$$`, `\(...\)`, `\[...\]` и блоков кода `math`/`latex`/`tex`, при этом защищая денежные значения вроде `\$5` и копируя чистый TeX в буфер обмена), исключая при этом `rehype-highlight` (компонент `Markdown` в `content-renderer` оборачивает `MarkdownView`, добавляя подсветку синтаксиса, и использует то же свойство `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ru" />

Палитра команд в стиле `Cmd+K`. Она самостоятельно управляет открытым состоянием с помощью `triggerKey` (по умолчанию `'k'` + системная клавиша-модификатор Meta) — достаточно передать `actions`:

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

Каждое действие имеет вид `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`. Поддерживается нечёткий поиск по заголовку и ключевым словам, навигация стрелками + Enter, а закрытие — по Esc. Для управляемого режима передайте `open` / `onOpenChange`.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ru" />

Панель фильтров над административными таблицами — поддерживаются типы фильтров `search`, `select`, `multi-select`, `date-range`, `boolean` и `number-range`. Состояние централизовано: объявите `filters` (массив `FilterConfig[]`), храните единый объект `values` и обновляйте его через один обработчик `onChange`:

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

Каждый фильтр описывается объектом `{ key, type, label, options?, … }`. Модуль также экспортирует `AdminDataTable`, `StatusChip` и `AmountCell` для интерфейсов административных таблиц (или импортируйте отдельно `AdminDataTable` из `@omnitron-dev/prism/components/admin-filters/admin-data-table` и отдельно `StatusChip` из `@omnitron-dev/prism/components/admin-filters/status-chip`, чтобы не включать всю панель фильтров и реэкспорт иконок в чанк маршрута). Передайте `selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) в `AdminDataTable`, чтобы локализовать чекбоксы выбора строк и объявления о выделении. (Экспорта `<AdminFilters>` и встроенной функции сохранения фильтров как представления нет.) Элементы управления переносятся в пределах доступной ширины. Фильтр `search` расширяется, чтобы занять свободное место; выпадающие списки и диапазоны сжимаются до возникновения переполнения. Используйте не более одного поля поиска с задержкой (debounce) на панель инструментов — отложенные правки привязываются к своему `searchKey`, поэтому переключение полей поиска, получение внешних обновлений `values` или вызов сброса немедленно отменяют устаревшие отложенные правки, повторно отражённые отправки оставляют новые нажатия клавиш нетронутыми, а срабатывание таймера объединяет актуальные значения не-поисковых фильтров без перезапуска таймера задержки при несвязанных рендерах фильтров.

Диапазоны дат сохраняются в поля `<key>From` и `<key>To`, а числовые диапазоны — в `<key>Min` и `<key>Max`. Обновление диапазона дат передаёт обе границы в одном вызове `onChange`, сохраняя значения остальных фильтров. Передайте `dateRangeTranslations` и `dateRangePickerTranslations` в `<FilterToolbar>`, чтобы локализовать поля ввода `date-range` и всплывающие календари; свойство `placeholder` у отдельной записи `date-range` переопределяет общий плейсхолдер диапазона дат. Чипы-переключатели `boolean` предоставляют `aria-pressed` и аккуратно переносятся с помощью `multilineChipSx` (`minHeight: '2rem'`), тогда как фильтры `number-range` рендерят семантические `<fieldset>`/`<legend>` с адаптивной сеткой (`auto-fit`) полей `min`/`max` (`aria-label="<label> min"` / `"<label> max"`), которые остаются читаемыми при ширине `320px` и масштабе текста 200%. Частично заданный диапазон, включая числовой ноль, считается активным и может быть сброшен. Обработчик `onReset` позволяет хосту восстановить собственные значения по умолчанию.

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

Используйте `width` для привязки слева/справа и `height` для привязки сверху/снизу (предустановленного пропа `size` нет). Варианты задаются через проп `variant`:
- `temporary` (по умолчанию) — отображается поверх содержимого, закрывается при клике по подложке
- `persistent` — сдвигает содержимое
- `permanent` — видна всегда

Временные панели автоматически связывают `aria-labelledby` с видимым заголовком `title`, если не переданы `PaperProps['aria-label']` или `PaperProps['aria-labelledby']`. Передайте `closeLabel` (по умолчанию `'Close drawer'`), чтобы локализовать кнопку закрытия `44×44` в шапке; `transitionDuration={0}` применяется автоматически при активном `prefers-reduced-motion: reduce`. Передайте `returnFocusRef` и `fallbackFocusRef` (один ref или упорядоченный массив ref-ссылок, например `[viewportRef, searchRef]`), чтобы делегировать возврат фокуса при закрытии хуку `useOverlayFocusReturn`, который проверяет видимость с учётом `visualViewport`, обрезающих прокручиваемых предков и перекрывающих соседних элементов перед выбором первой видимой цели.

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ru" />

Обёртка содержимого в виде вертикального стека (единый `gap` между секциями, опциональный `fill`). Она **не** отрисовывает заголовок или хлебные крошки — расположите `<Breadcrumbs>` и заголовок над ней либо используйте макет. Для хлебных крошек используйте отдельный компонент `<Breadcrumbs>` (см. выше):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ru" />

Используйте `DocSidebar` для страниц и `DocSectionNav` для заголовков внутри текущей страницы. Задайте каждой странице стабильный идентификатор и `href`, чтобы её можно было открыть в другой вкладке. Передайте идентификатор текущей страницы в `activeId`. Для раздела, который лишь группирует темы, укажите `children` и опустите `href`.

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

В статическом макете Lumen `DocSidebar` регистрирует инициализатор для текущей страницы автоматически. Пользовательский указатель может использовать то же поведение. Разместите его корневой элемент **внутри** прокручиваемого `nav` или `aside`. Используйте стабильный заголовок и идентификатор первого элемента на сервере и клиенте.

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

Lumen собирает один инициализатор на документ. Он учитывает клавиатурный фокус, фрагментные цели внутри боковой панели и ручную прокрутку читателя. Серверный хук возвращает пустой объект при отсутствии собирающего рендерера или когда отключён. При отключённых скриптах текущая ссылка остаётся выделенной и рабочей.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ru" />

Компонент `<Accordion>` настраивается конфигурацией — передайте массив `items` (дочернего компонента `<Accordion.Item>` нет). По умолчанию открыта только одна панель; передайте `multiple`, чтобы разрешить открытие нескольких панелей одновременно:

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

Структура элемента: `{ id, title, subtitle?, content, icon?, disabled? }`. Также экспортируется удобная обёртка `<SimpleAccordion>`; она назначает детерминированные `id` и `aria-controls` на основе `useId()` для `AccordionSummary`, сохраняя внешний `id` для прямой ссылки неизменным при SSR и гидратации.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ru" />

Модуль `animate` экспортирует `AnimateBorder` — компонент `Box` с анимированной градиентной рамкой — и `MotionLazy`, провайдер для ленивой загрузки возможностей framer-motion (обобщённой обёртки появления `<Animate type="fade-up">` нет):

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

Позволяет тонировать иконки без экспорта отдельных копий для каждого цвета.

### Панель настроек — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ru" />

Встроенная панель настроек приложения (режим темы, макет, цветовая палитра). Оберните приложение в `<SettingsProvider>`, смонтируйте `<SettingsDrawer>` один раз и открывайте его через хук `useSettingsDrawer` — единого компонента `<Settings>` с пропсами `open`/`onClose` нет:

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

Состояние хранится в хранилище настроек Prism (`useSettingsStore` из `@omnitron-dev/prism/state`) и сохраняется в localStorage. Передайте `labels` в `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`, `close`, `mode`, `colorMode`, `light`, `dark`, `system`), чтобы локализовать заголовок панели (связан с `aria-labelledby` контейнера), элементы управления и названия режимов темы.

### Список изменений — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ru" />

Отрисовывает ленту изменений (единого компонента `<Changelog>` нет — соберите `<ChangelogTimeline>` из дочерних элементов `<ChangelogEntry>`):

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

Каждый интерактивный компонент включает:

- **Управление фокусом** — `useFocusTrap` в модальных окнах и панелях, `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) при закрытии.
- **Клавиатурная навигация** — полноценная поддержка для меню, вкладок, пошаговых индикаторов, палитры команд и лайтбокса.
- **ARIA-роли** — корректные атрибуты `role` / `aria-*`.
- **Текст для программ чтения с экрана** — стилевой хелпер `srOnly`, `SkipLink` и `announceToScreenReader` (`@omnitron-dev/prism/core`) для кнопок с одними иконками и индикаторов состояния.
- **Снижение движения** — анимации учитывают `prefers-reduced-motion`.

Кнопки, поля ввода и выпадающие списки наследуют базовые механизмы доступности MUI v9, соответствующие стандарту WCAG 2.1 AA из коробки.

## Ссылки ref (React 19) {#refs-react-19}

Каждый компонент prism предоставляет доступ к базовому DOM-элементу через стандартный проп `ref`. React 19 передаёт `ref` напрямую через пропсы — здесь **нет обёртки `forwardRef`**, а вызывающему коду не требуется `React.forwardRef`.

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

Компоненты, предоставляющие императивный дескриптор, указывают его тип через поле `ref?: Ref<HandleType>` в интерфейсе своих пропсов — идентичная эргономика вызова без лишнего шаблонного кода с `useImperativeHandle` на стороне потребителя.

## Пропсы слотов MUI v9 {#mui-v9-slot-props}

Для компонентов со слотами (`<TextField>`, `<Select>`, `<Autocomplete>`, …) prism реэкспортирует API `slotProps` из MUI v9. Устаревшие формы `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` всё ещё работают для обратной совместимости, но выводят предупреждение об устаревании в режиме разработки MUI v9 — при правках в коде переходите на `slotProps={{ input: { … } }}` и аналоги.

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

Та же миграция применима к Tabs (`TabIndicatorProps` → `slotProps.indicator`), Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`) и Autocomplete (`componentsProps` → `slotProps`).

## Импорты компонентов {#per-component-subpaths}

Для приведённых ниже элементов управления используйте общий индексный модуль компонентов. В [указателе пакетов](../../reference/api-index.mdx) перечислены выделенные точки входа для более крупных возможностей, таких как карта и редактор исследований.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Также экспортируются {#also-exported}

Эти компоненты экспортируются из `@omnitron-dev/prism/components`, но не имели отдельного описания выше. Они перечислены с реальными сигнатурами вместо выдуманных примеров — чтобы вы знали об их наличии.

### Списки и макет {#lists-and-layout}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Оконный список поверх `@tanstack/react-virtual`. Измеряет строки при монтировании, поэтому **поддерживает переменную высоту**, а строка может раскрываться без поломки прокрутки. Сохраняйте `getKey` стабильным и передавайте новый массив `items` при перестановке, чтобы кэшированные измерения строк переживали прокрутку и сторонние перерисовки родителя. Задавайте `maxHeight`, если высота родителя не ограничена, например внутри Dialog (применяет `contain: 'content'` вместо `'strict'`, чтобы области с автоматической высотой оставались видимыми). `onEndReached` измеряет реальную дистанцию прокрутки относительно `loadMoreThreshold` и срабатывает один раз при каждом достижении порога (и повторно, если добавленный хвост остаётся в пределах порога) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Оборачивает каждый прямой дочерний элемент в ячейку сетки |
| `ContentRoot` | styled `div` | Типографический контейнер, в который отрисовывает рендерер содержимого |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навигация по документации](#doclayout) с опциональной компактной боковой полосой |

### Содержимое {#content}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (в `@omnitron-dev/prism/components` и `content-renderer`) добавляет подсветку синтаксиса; `MarkdownView` экспортируется **только** из `@omnitron-dev/prism/components/markdown-view` (не из `@omnitron-dev/prism/components`) и отрисовывает очищенный Markdown + HTML без грамматик подсветки; оба принимают `math` для ленивой загрузки KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Один эмодзи из набора без загрузки всего датасета средства выбора (отдельный подпуть `@omnitron-dev/prism/components/emoji`; состояние ошибки загрузки Twemoji SVG изолировано для каждого символа `native`) |
| `FlagIcon` | `{ code, … }` | Флаг страны, используемый в `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | Компонент `<Image>`, который при ошибке загрузки источника отображает резервную иконку |

### Обратная связь и наложения {#feedback-and-overlays}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Предупреждение внутри потока документа, а не у края страницы. Относительно ошибок форм см. правила в [Формах](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Всплывающее уведомление без провайдера — для областей, над которыми нет `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Всплывающее окно, для которого предназначен `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Перекрывающиеся аватары со счётчиком переполнения |

### Графики {#charts}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Строки легенды, которые можно использовать отдельно от графика |
| `ChartLoading` | `{ sx, className, type }` | Скелетон в форме графика |

### Внутренние элементы навигации {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` и `NavSectionMini` составляют API навигации и описаны выше. Элементы, из которых они собраны — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — экспортируются, чтобы проект мог построить структуру навигации, не покрываемую четырьмя готовыми вариантами. Обращайтесь к ним только в таких случаях; готовые варианты уже содержат поведение доступности.

### В других разделах {#elsewhere}

Для `Map`, `MapMarker`, `MapPointPicker` и `MapCoverageLayer` есть отдельная страница: [Карты](./maps.md). Поля ввода `Field.*` описаны в разделе [Формы](./forms.md).

## Исследовательские документы {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ru" />

Пакет `@omnitron-dev/prism/components/research` добавляет конвейер Markdown → типизированный документ → React с сохранением исходного кода (а также экспортирует автономный компонент `ResearchDiagram` с поддержкой `embeddedMedia?: 'inline' | 'text'`, позволяющий отображать строгие текстовые блок-схемы до загрузки Mermaid и сохраняющий диаграммы на других движках в виде блоков исходного кода). Импортируйте `@omnitron-dev/prism/components/research/styles.css` один раз. Компонент поддерживает GFM, стабильные Unicode-якоря заголовков, выноски, вкладки, KaTeX и строгие диаграммы Mermaid. Функция `parseResearchMarkdown(source, documentId)` возвращает дерево документа, оглавление заголовков и диагностику; атрибуты узлов сохраняют позиции в исходном тексте.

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

Используйте `$...$` / `$$...$$` для формул, блок кода `mermaid` для диаграмм и блок `prism` с содержимым `{"type":"quantity","version":1,"props":{"value":3}}` для зарегистрированного виджета. Блоки `:::note`, `:::warning` и `:::tabs` с вложенными `:::tab{label="..."}` используют синтаксис директив. Пользовательские виджеты — это обычные React-компоненты на стороне хост-приложения с явной версионированной проверкой свойств. Исходный текст не может импортировать JavaScript, регистрировать компоненты или предоставлять доступ. Реестры принадлежат каждому конкретному документу, а не состоянию всего процесса. `TipTapRenderer` также предоставляет `nodeRenderers` и `inheritRegisteredNodes`; существующие глобальные регистрации по умолчанию сохраняются, тогда как `ResearchDocument` отключает наследование.

Сырой HTML и неподдерживаемые конструкции остаются инертными с выводом диагностики исходного кода. Неподдерживаемые движки диаграмм сохраняют свой исходный код; Pintora не интерпретируется как Mermaid. TeX выполняется с отключённым режимом доверия (`trust`) и с ограничениями на раскрытие макросов и размер. Исходный код Mermaid не может изменять конфигурацию рендерера; сформированный SVG очищается и отображается как изолированное SVG-изображение, сохраняющее стили разметки без вставки CSS, управляемого документом, на страницу. Активные элементы и ссылки удаляются; граница изображения в браузере отключает выполнение скриптов и загрузку внешних ресурсов. Изменения темы выполняются последовательно. Диаграммы выравниваются по центру вплоть до своей естественной ширины и сжимаются до 75% на узких экранах перед появлением горизонтальной прокрутки; пользовательские рендереры могут переиспользовать `diagramMediaStyle(viewBox, fit)` и `useDiagramFontRevision(fontFamily)` из `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"` при отображении содержимого, использующего явные якоря заголовков `{#id}`, ссылки на фрагменты с пространством имён и выноски в стиле Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вложенные выноски с дополнительными двоеточиями, буквальные незакрытые открывающие маркеры, нетронутые блоки кода внутри кода/формул/сырого HTML, а также выноски сразу после завершённого HTML-комментария или простого парного `<div>`). Для отображения недоверенных или приватных сообщений `Markdown` из `@omnitron-dev/prism/components/content-renderer` и `MarkdownView` из `@omnitron-dev/prism/components/markdown-view` поддерживают `embeddedMedia="text"`, чтобы показывать описания изображений, оставляя обычные ссылки кликабельными. Ограничения на исходный код, AST, блоки и рёбра ограничивают принимаемый ввод, **а не время выполнения**: Mermaid работает в основном потоке браузера. Виджеты хост-приложения должны самостоятельно соблюдать политики доступности, ресурсов, сети и разрешений хоста. Этот рендерер обеспечивает представление, а не проверку доказательств или предметно-ориентированную семантику доказательств. Хост-приложение отвечает за неизменяемую идентификацию версий, проверку дайджестов, авторизацию и публикацию. Неизвестные или сбойные блоки сохраняют исходный код, а не маскируются под успешную проверку.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ru" />

Блочно-ориентированный научный редактор, использующий Tiptap/ProseMirror и тот же контракт Markdown, формул, диаграмм и виджетов, что и `ResearchDocument`.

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

`initialSource` намеренно задаёт только начальное состояние, а не управляемую строку при каждом нажатии клавиши. Заменяйте React-ключ `key` при загрузке другой редакции или при явном разрешении конфликта. `onChange` получает синхронный неизменяемый снимок `ResearchSnapshot` (`format`, `blocks`, `getSource()`); операция сохранения не ждёт отложенного обновления. Сохраняйте возвращаемый Markdown, а не внутренний JSON ProseMirror. Хост-приложение отвечает за редакции, авторизацию, запросы на сохранение, конфликты и совместную работу.

| Свойство | Назначение |
| -------- | ---------- |
| `initialSource` | Исходный Markdown. Для неизменённых блоков сохраняется оригинальный исходный текст. |
| `onChange` | Снимок транзакции; храните последний снимок в `ref`, чтобы избежать повторного рендеринга всего приложения. |
| `ref` | `getSnapshot()`, `focus()` и `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Блокирует как элементы управления, так и редактируемую область. |
| `maxSourceLength` | Ограничение длины исходного текста в кодовых единицах UTF-16, ограниченное глобальным лимитом парсера исследований. |
| `labels`, `previewLabels` | Подписи элементов управления редактора и общие подписи научного предпросмотра. |
| `widgets` | Явный, ограниченный областью видимости реестр `ResearchWidgets`. |
| `insertions` | Дополнительные рецепты блоков `{ id, label, source, keywords? }`, предоставляемые хостом. |
| `blockControls` | Показывать одну контекстную панель управления блоком (по умолчанию `true`). Клавиатурные команды остаются доступными, даже если она скрыта. |
| `className`, `sx` | Настройка оформления, совместимая с темой. |

Введите `/` в пустом абзаце, чтобы открыть палитру вставки. Заголовки, списки, списки задач, код, строчные формулы и обычные таблицы GFM имеют редактируемую структуру. Блочные формулы, диаграммы, зарегистрированные виджеты и неподдерживаемый синтаксис сохраняют исходный код в виде атомарных блоков с научным предпросмотром и диалогом исходного кода. Контекстная панель слева предлагает вставку и меню блока у наведённого или выбранного блока. Перетащите маркер для изменения порядка; на сенсорных устройствах используйте меню. Комбинация Ctrl/Command + Alt + Стрелка вверх/вниз перемещает текущий блок без указателя. Все три пути используют транзакции ProseMirror на основе идентификаторов, отклоняют устаревшие идентификаторы и сохраняют курсор внутри перемещённого абзаца. Каждая отдельная операция с блоком является независимым шагом отмены (undo), отделённым от соседнего ввода текста. Подписи `blockMenu` и `dragBlock` локализуемы. Для документа монтируется только одна контекстная панель; научное содержимое не копируется во второе редактируемое DOM-дерево. Редактирование всего документа и исходного кода блока — это явные операции. Переключение в режим `readOnly` закрывает открытые диалоги редактирования и блокирует команды транзакций. Неподдерживаемые объединения ячеек таблиц и операции, превышающие бюджет, отклоняются, а не сглаживаются и не обрезаются молча; если фильтр ProseMirror отклоняет транзакцию редактирования документа, исходного кода блока или ссылки, редактор генерирует событие `source_rejected` и оставляет диалог открытым с сохранением ввода пользователя.

Нетронутые блоки сохраняют исходные окончания строк и синтаксис. Отредактированные поддерживаемые блоки сериализуются с экранированием Markdown. Это **не** означает гарантию побайтового сохранения после каждого редактирования: перенос через буфер обмена HTML может канонизировать обычный Markdown. Атомы формул, непрозрачный научный исходный код и поддерживаемое форматирование сохраняются. Ссылки в стиле сносок (reference-style links), выровненные таблицы и неизвестные конструкции остаются блоками исходного кода вместо деструктивной аппроксимации. Идентификаторы блоков сессии не являются стабильными идентификаторами публикации или цитирования; храните неизменяемый идентификатор редакции и локаторы исходного кода в модели приложения.

Научные предпросмотры активируются вблизи области просмотра. React не перерисовывает родительский документ при каждой транзакции; сериализация неизменённых блоков кэшируется по неизменяемому узлу ProseMirror. Сериализация и структурная проверка всё равно требуют затрат, пропорциональных размеру документа, а узловые представления React имеют собственную стоимость. Измеряйте задержку ввода в браузере отдельно от парсинга или сериализации; гарантии редактирования за константное время или для документов произвольного размера не предоставляется.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ru" />

Настраиваемая поверхность React Flow для типизированных отношений знаний. Модель данных не зависит от координат узлов React Flow. Отношение является полноправным узлом с упорядоченными именованными вхождениями входов и выходов; оно не сглаживается в несвязанные попарные рёбра.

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

Компонент не сертифицирует отношение. Хост-приложение определяет, представляет ли оно цитирование, гипотезу, вывод или другое отношение. Повторяющиеся участники в разных ролях сохраняются, а циклы допускаются. Проверка входных данных отклоняет дублирующиеся идентификаторы и висячие ссылки. Идентификаторы сущностей и отношений имеют независимые пространства имён.

| Свойство | Назначение |
| -------- | ---------- |
| `data` | `KnowledgeGraphData` с сущностями и отношениями. |
| `visibleBudget` | Максимальное число видимых узлов сущностей и отношений; по умолчанию 300. |
| `labels` | Локализованные элементы управления, инструкции и диагностика. |
| `onSelect` | Выбор сущности или отношения, включая сброс выбора. |
| `layout` | Координаты, предоставляемые хостом для `KnowledgeProjection`. |
| `onLayoutChange` | Визуальные координаты после перетаскивания; не является семантической мутацией графа. |
| `renderDetails` | Инспектор хост-приложения для выбранного объекта. |
| `height` | Высота карты, по умолчанию 560px. |
| `edgeLabelGap` | Минимальный зазор в координатах холста между измеренными подписями ролей и узлами; по умолчанию 8. |
| `edgeLabelMaxWidth` | Максимальная ширина подписи до переноса строк, в единицах холста; по умолчанию 240. |
| `className`, `sx` | Стилизация и интеграция с темой. |

Индекс с поиском и карта используют общий выбор. Элемент управления разворачиванием открывает доступное полноэкранное рабочее пространство, диалог которого берёт доступное имя из видимого заголовка графа (`aria-labelledby`), сохраняя при этом выбор и раскладку; клавиша Escape или кнопка «Свернуть» закрывает диалог и возвращает фокус клавиатуры на кнопку разворачивания (подписи локализуются через `labels.title`, `labels.expand` и `labels.collapse`). Элементы управления индексом, доступные с клавиатуры, и списочное представление предоставляют альтернативы пространственной навигации. Ограниченная окрестность включает отношение только вместе со всеми его конечными точками. Интерфейс явно сообщает об опущенных отношениях. Крупный граф открывается с индекса, из которого пользователь выбирает окрестность; отсутствие ребра в этом представлении не означает отсутствия связи. Передавайте только авторизованные данные: этот бюджет отображения не является контролем доступа, ограничением хранилища или заменой серверной пагинации. Сетка по умолчанию — это детерминированная начальная раскладка, а не причинно-следственное упорядочение. При передаче координат используйте `entityNodeId` и `relationNodeId`.

Подписи ролей используют общий измеренный слой размещения. Каждое упорядоченное вхождение сохраняет свой полный текст и идентификатор, включая повторяющихся участников. Prism измеряет отображаемый прямоугольник подписи, переносит длинные названия ролей и размещает прямоугольники вдали от других подписей и узлов. Смещённые подписи соединяются пунктирной выноской с серединой собственного пути. Размещение детерминировано для измеренной геометрии; оно не претендует на глобальную минимальность раскладки и не кодирует семантический приоритет через положение.

Компонент пересчитывает размещение при изменении путей, текста, шрифтов или размеров узлов. Панорамирование и масштабирование преобразуют ту же геометрию мира. Элемент управления подгонкой (fit) включает подписи, выходящие за границы узлов; последующие правки сохраняют область просмотра пользователя. Все допущенные рёбра остаются смонтированными, чтобы отсечение по области просмотра не могло незаметно отбросить роли или изменить их размещение. `visibleBudget` по-прежнему ограничивает допущенную проекцию инцидентности. Выберите линию, чтобы изучить её отношение и полный упорядоченный список портов; индекс с поиском остаётся альтернативой для работы с клавиатуры. Используйте `useKnowledgeNavigation` из `@omnitron-dev/prism/components/knowledge-graph` для управления вложенной навигацией по окрестностям (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) с сохранением фокуса.

### Выбор движка и область применения {#engine-choices-and-scope}

Научный редактор расширяет существующий стек Tiptap/ProseMirror, позволяя избежать второй несовместимой модели документа. BlockNote предоставляет готовый блочный интерфейс поверх ProseMirror; Lexical предлагает другую модель состояния редактора и систему плагинов; Slate/Plate, Milkdown, Editor.js и Quill задают иные контракты интеграции. Ни один из этих вариантов не является автоматически быстрее для данной нагрузки. Выбранный подход объединяет управляемый хостом дизайн MUI из Prism, сохранение Markdown и научный рендеринг в рамках единого контракта. Подписки на транзакции и изолированный рендеринг React спроектированы с учётом [рекомендаций по производительности Tiptap](https://tiptap.dev/docs/guides/performance).

Для инспектируемых интерактивных диаграмм связей используется React Flow. Его [рекомендации по производительности](https://reactflow.dev/learn/advanced-use/performance) легли в основу стабильных компонентов узлов, мемоизированных проекций и ограниченных представлений. Рендереры на базе Canvas или WebGL, такие как Cytoscape или Sigma, остаются возможным выбором на уровне хост-приложения для агрегированных обзоров после замеров реального масштаба. Текущий компонент не представляет собой безграничный холст на миллион узлов или движок семантического вывода. Оба компонента поддерживают задаваемые приложением подписи, данные, политики и реестры расширений; ни один из них не требует конкретного доменного бэкенда.

Исследовательский редактор Prism — это независимо реализованный интерфейс на базе открытого ядра Tiptap/ProseMirror. Он не включает платный шаблон Tiptap Notion. Блочный стиль взаимодействия не является форматом хранения или моделью доказательств. Совместная работа в реальном времени, устойчивые идентификаторы блоков, офлайн-черновики, предметно-ориентированные семантические команды и проверка доказательств требуют явных протоколов со стороны хоста и не подразумеваются наличием блочных элементов управления. Набор браузерных приёмочных тестов охватывает реальное перетаскивание, перемещение с клавиатуры, узкие тёмные макеты, доступность и точные сериализованные снимки исходного текста. Отдельный тестовый пример ввода в документе из 2000 блоков фиксирует тайминги от beforeinput до кадра анимации; это локальные диагностические измерения, а не полевые показатели INP или заявление о самом быстром редакторе.

### Дополнительные экспортируемые компоненты {#additional-exported-components}

| Компонент / вспомогательная функция | Точка входа | Назначение |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Селектор эмодзи с поиском (набор данных ~80 КБ в gzip; импортируйте через подпуть, чтобы ограничить загрузку конкретным маршрутом) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Отрисовка одиночного глифа эмодзи без поискового каталога селектора |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Санитизированный рендерер Markdown + HTML без грамматик подсветки синтаксиса (поддерживает `math` для ленивой загрузки KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Изображения с сохранением пропорций и доступные кнопки действий для аватаров/баннеров (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Изолированные поля формы для загрузки файлов без селекторов даты/времени и бандлов редактора |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Переиспользуемые стили мобильной нижней панели (bottom-sheet) ниже `sm` для `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Опциональный вспомогательный стиль для чипов, переносящий длинные подписи без пробелов и сохраняющий иконки и кнопки удаления без сжатия |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Автономный блок диаграмм Mermaid со списком разрешённых текстовых блок-схем `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Приоритетное неперекрывающееся размещение подписей на карте вокруг элементов управления MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Структурированное отображение документов TipTap только для чтения без зависимостей редактора |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Доступная таблица числового сравнения в общем диапазоне с различными SVG-фигурами |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Доступная панель курсорной пагинации с непрозрачным курсором (`first`, `previous`, `next`, `pending`, `labels`, `status`) и сохранением фокуса |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Серверно-нейтральные вспомогательные функции точного форматирования десятичных чисел и сумм монет (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Серверно-нейтральная фабрика монитора обновлений без React и MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Горизонтальная лента элементов с CSS-привязкой прокрутки, адаптивным `itemWidth` и стрелками прокрутки, реагирующими на наведение |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Локализованный чип статуса обратного отсчёта с переходами `later` → `soon` → `urgent` → `overdue` и всплывающей подсказкой `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Сворачиваемый слот размещения (`tile`/`banner`/`compact`) с состоянием загрузки, сохраняющим макет |
| `useAccordion` | `@omnitron-dev/prism/components` | Вспомогательный хук для управляемого и неуправляемого состояния аккордеона |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Императивный триггер границы ошибок и функции разбора кадров стека вызовов |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Плагин спойлеров для Markdown и вспомогательные функции преобразования HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Настраиваемые примитивы и расширения панели инструментов TipTap |

## Выборочный импорт компонентов {#opt-in-component-imports}

Console импортирует компоненты через выделенные точки входа пакета. В опубликованной сборке каждая точка входа содержит как JavaScript, так и файлы объявлений типов, поэтому приложения могут использовать навигацию, уведомления и таблицы данных без загрузки карт или полнофункциональных текстовых редакторов.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Независимо можно импортировать следующие группы компонентов:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (а также отдельные подпути таблиц стилей `*/styles.css` для `content-renderer`, `knowledge-graph`, `map`, `research` и `research-editor`).

Используйте `@omnitron-dev/prism/core` (или `@omnitron-dev/prism/core/ltr` для приложений с фиксированным направлением текста слева направо без `stylis-plugin-rtl`) для `PrismProvider` и его базовых хуков, `@omnitron-dev/prism/ui` — для облегчённых примитивов MUI v9 и `PrismDatePicker`, `@omnitron-dev/prism/layouts` — для композиции макетов, `@omnitron-dev/prism/state` — для хранилищ состояния, `@omnitron-dev/prism/netron` — для RPC и защитников авторизации, а серверно-нейтральные `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` — когда необходимо избежать зависимостей клиентского UI. Корневой реэкспорт сохраняет совместимость, но выборочный импорт даёт потребителю более строгий контроль над графом зависимостей.

## См. также {#see-also}

- [Блоки](./blocks.md) — полностраничные композиции, собранные из компонентов
- [Макеты](./layouts.md) — компоненты каркаса интерфейса
- [Формы](./forms.md) — `<Field>` и формы, управляемые схемой
- [Каталог хуков](./hooks-catalog.md) — все 55 React-хуков
- [Тема](./theme.md) — цвета, типографика, тёмный режим
