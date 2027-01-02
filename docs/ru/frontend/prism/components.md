---
sidebar_position: 2
id: "ru/frontend/prism/components"
slug: "/ru/docs/frontend/prism/components"
title: "Каталог компонентов"
description: "Справочник по отдельным компонентам и виджетам в Prism."
locale: "ru"
canonicalId: "frontend/prism/components"
canonicalSha256: "5b82015ce77cad4e"
---

# Каталог компонентов {#components-catalog}

Выберите задачу, попробуйте пример в действии и откройте **Source code**, чтобы изучить TypeScript-код.
Справочник остаётся доступным даже при отключённом JavaScript.

| Задача | Перейти к |
| --- | --- |
| Объяснить ошибку или показать прогресс | [Статус и обратная связь](#status--feedback) |
| Предложить перезагрузку без потери черновика | [Уведомления об обновлениях](#update-notices) |
| Отобразить записи | [Отображение данных](#data-display) |
| Перейти между экранами | [Навигация](#navigation) |
| Собрать пользовательский ввод | [Формы](#input--form) |
| Организовать страницу | [Утилиты компоновки](#layout--utility) или [макеты страниц](./layouts.md) |
| Собрать рабочую область документа | [Макет документа](#doclayout) или [рабочие области для исследований](./research.md) |

Для готовых разделов экрана используйте [блоки](./blocks.md).
Перед интеграцией компонента проверьте [импорты](#per-component-subpaths) и
[поведение при работе с клавиатурой](#accessibility--across-the-catalog).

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
| `onClose` | `() => void` | — | Колбэк закрытия (кнопка закрытия отображается только при `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Визуальная насыщенность |
| `icon` | `ReactNode \| false` | (определяется автоматически) | Переопределение (или `false`, чтобы скрыть) |
| `closable` | `boolean` | `false` | Показать кнопку закрытия (необходимо, чтобы `onClose` отображал кнопку) |

**`<FormAlert>`** — это каноническая поверхность для **встроенных** ошибок
форм; всплывающие уведомления (toast/snackbar) предназначены для временных фоновых
событий. По умолчанию используется `severity="error"`; передавайте сообщение как
**children** (свойства `error` нет). Когда включён `autoScroll`, компонент
учитывает `prefers-reduced-motion: reduce` (используя `behavior: 'instant'` вместо
`'smooth'`). Использование в паре с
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

Не размонтируйте редактор при появлении новой сборки. Создайте один монитор на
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

Приведённая выше функция чтения сравнивает только идентификаторы сборок. Для режима обслуживания используйте доверенный
эндпоинт статуса, который явно разрешает или завершает удержание (hold). Прежде чем
включать блокирующую реакцию, определите способ отображения каждого состояния.

| Снимок | Что видит пользователь | Когда изменяется |
| --- | --- | --- |
| `current` | Нет уведомления | Также является начальным снимком на сервере до первого чтения. |
| `scheduled` | Неблокирующее объявление | Необязательное поле `checkAt` в миллисекундах эпохи запрашивает повторное чтение. Наступление этого времени само по себе не может запустить удержание. |
| `holding` | Модальное окно с обязательным `title` | Подтверждённый статус или вызов `updates.hold(data)` после аутентифицированного отказа по причине обслуживания. |
| `unconfirmed` | Блокирующее уведомление остаётся открытым | Сбой чтения или потеря соединения во время удержания. Предложите `updates.refresh()`. |
| `available` / `load-error` | Неблокирующее уведомление с предоставленным вами действием | Другая сборка или ошибка предзагрузки Vite. Ошибка ресурса сама по себе не доказывает наличие обновления. |

`useUpdateMonitor` запускает и освобождает наблюдатель вместе с жизненным циклом своего компонента.
Интервалы по умолчанию составляют 60 секунд в обычном режиме и 5 секунд при блокировке.
Тайм-аут чтения — 5 секунд. Скрытые или отключённые от сети вкладки прекращают опрос и
выполняют повторную проверку при возвращении. Единичный сбой чтения сам по себе не может снять удержание.
Оставляйте форму смонтированной под модальным окном. Клавиша Escape и клики по фону не могут
его закрыть. Монитор никогда не перезагружает вкладку и не повторяет пользовательские операции.
Чтобы инициализировать монитор в раннем модуле начальной загрузки или в серверно-нейтральном коде
без подключения React или MUI, импортируйте `createUpdateMonitor` (а также его типы
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
из `@omnitron-dev/prism/update-monitor` — этот модуль экспортирует точно такую же фабрику,
как и `@omnitron-dev/prism/components/alert`, оставляя `useUpdateMonitor` и
`UpdateNotice` внутри UI-точки входа.
Подробнее о том, как [Console обрабатывает сбой маршрута](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

Модуль `@omnitron-dev/prism/components/alert` также экспортирует `<NotificationCenter>` —
доступный с клавиатуры диалог уведомлений, используемый в Console и совместных
рабочих областях для исследований. Открытие диалога никогда не отмечает элементы прочитанными автоматически;
хост передаёт авторизованные постраничные данные `items: NotificationCenterItem[]`,
`unreadCount`, состояние фильтра `unreadOnly`, колбэки `onOpenItem`, `onMarkRead` и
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

Временные глобальные уведомления. `<PrismProvider>` **не** монтирует контейнер
для snackbar автоматически — оберните ваше приложение в `<SnackbarProvider>` (из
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
для совместимости, но игнорируется во время выполнения: одновременно отображается не более одного
snackbar, и каждый вызов `show()` заменяет текущий).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ru" />

`<ConfirmDialog>` — управляемый компонент: передайте `open` /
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

`onConfirm` может быть асинхронным — передайте `loading`, чтобы показывать индикатор загрузки,
пока операция выполняется. Внутри `<ConfirmDialog>` защищает и `onConfirm`, и
`onClose` синхронным ref `acting`, поэтому быстрые двойные клики или повторные
вызовы игнорируются ещё до того, как React применит состояние `disabled`; подавляет повторы
удерживаемой клавиши `Enter` (`event.repeat`) в `DialogActions`; и переводит фокус на
`[role="dialog"]` в `useLayoutEffect`, когда `open && loading` отключает
сфокусированную кнопку действия — или когда `disabled` отменяет возможность подтверждения, пока **Confirm**
удерживает фокус (оставляя фокус на **Cancel**, если он был на **Cancel**), — чтобы фокус никогда
не сбрасывался на `document.body` (удерживая обработку `Escape` внутри диалога даже при
мгновенном отклонении или изменении прав доступа в процессе проверки). Также экспортируется пресет `<DeleteDialog>`. Передайте
`mobileSheet` (по умолчанию `false`) в `<ConfirmDialog>` или `<DeleteDialog>` — либо
примените экспортированный хелпер `mobileDialogSheetSx` из
`@omnitron-dev/prism/components/confirm-dialog` к пользовательскому MUI-компоненту
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>`, — чтобы ниже `sm` отображалась нижняя выдвижная панель
(высотой до `90dvh`, с учётом safe-area и `env(keyboard-inset-height)`,
с прокручиваемым содержимым и переносом кнопок действий), оставляя десктопный режим, `fullScreen`
и `scroll="body"` без изменений.

Для длительных операционных проверок, где заголовок и кнопки принятия решения должны оставаться
видимыми во время прокрутки материалов, `@omnitron-dev/prism/components/confirm-dialog`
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
элементу-триггеру после закрытия через `useOverlayFocusReturn`.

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

Полноэкранная полоса загрузки — типичный сценарий использования в качестве fallback для Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Передайте `portal`, чтобы рендерить через портал, или переопределите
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

`<Skeleton>` оборачивает MUI Skeleton (`variant`: `text` /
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

Оба свойства `illustration` и `icon` принимают `ReactNode` (встроенных
именованных иллюстраций нет). `icon` отображается внутри
круглой цветной обёртки; `illustration` выводится как есть.
Пресетные варианты — `SearchEmptyContent` и `LoadingEmptyContent`.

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

Перехватывает синхронные ошибки рендеринга. Не перехватывает асинхронные ошибки и ошибки в
обработчиках событий — они попадают в глобальные обработчики ошибок `window`.
Не передавайте `fallback`, чтобы использовать встроенный экран ошибки (с подробностями стека
в режиме разработки).

Размещайте границу ошибок маршрута вокруг outlet и держите постоянные редакторы
за её пределами. Если к сбою приводит новое значение `resetKeys`, граница
показывает `fallback` один раз. Последующее изменение ключей сбрасывает уже
отображаемый `fallback`. Это предотвращает повторную попытку рендера сбойного маршрута в ходе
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
ISO), а не в течение заданной длительности: он корректно переживает повторное монтирование и
перевод вкладки в фоновый режим, с чем обычный таймер длительности не справляется.
`totalMs` служит лишь знаменателем для вычисления заполненной доли — если не указывать
его, кольцо начнёт отсчёт полностью заполненным. Оно переключается на `warningColor` при значении ниже
`warningThresholdMs` и на `expiredColor` после истечения срока.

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

`StatCard` принимает `label` и `value` (оба обязательные), а также `change` (процентное изменение, отображаемое с направлением), `icon`, `color`, `subtitle` и `loading`. Компонент расширяет `Omit<CardProps, 'children'>`, поэтому `title` является допустимым пропсом — он наследуется от `Card` — но задаёт *заголовок карточки*, а не показатель статистики. Плитка, которой переданы `title` и `total`, отрисует заголовок с пустым показателем под ним, поэтому ошибочная пара пропсов на первый взгляд не выглядит сломанной. На узких контейнерах `StatCard` использует встроенный контейнерный запрос (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`, если передан `icon`): текстовая колонка переносится корректно (`minWidth: 0`, `overflowWrap: 'anywhere'`), скелетоны загрузки ограничиваются `maxWidth: '100%'`, а декоративная обёртка `icon` (`aria-hidden="true"`) автоматически скрывается при ширине менее `10rem`.

| Пропс | Тип | По умолчанию | Примечания |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Визуальный акцент |
| `title` | `ReactNode` | — | Текст заголовка карточки |
| `subheader` | `ReactNode` | — | Подзаголовок карточки |
| `headerAction` | `ReactNode` | — | Слот в правом верхнем углу заголовка |
| `actions` | `ReactNode` | — | Строка действий в нижней части карточки |
| `disablePadding` | `boolean` | `false` | Отключить внутренние отступы содержимого |

`Card` расширяет `Card` из MUI, поэтому пропсы MUI (`onClick`, `elevation`, `sx`, …) передаются напрямую. Также экспортируются `CardSection` и `StatCard`. Карточки обычно размещают внутри `<Grid>` — сам компонент `<Card>` раскладкой не управляет.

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
| `src` | `string` | — | URL изображения; при отсутствии отображаются инициалы |
| `name` | `string` | — | Используется для инициалов и текста `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Точка-индикатор статуса |
| `badge` | `ReactNode` | — | Бейдж в углу (например, счётчик) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Запасной вариант **детерминирован** — одно и то же имя всегда даёт одинаковые цвет и инициалы, поэтому пользователей можно визуально различать даже без фотографий.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ru" />

`<Badge>` оборачивает `Badge` из MUI (используйте `badgeContent` / `variant="dot"`). Для наложения счётчика удобнее вспомогательный компонент `<CountBadge>` (с `count` / `max`); `<StatusDot>` отрисовывает отдельную точку статуса:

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

`<Table>` настраивается через конфигурацию — передайте `columns` и `data` (это не композиция в стиле MUI из `<TableRow>` / `<TableCell>`):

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

Начиная с Prism 0.4.13, задайте `rowHeader: true` для колонки, которая идентифицирует каждую запись. Её ячейки становятся нативными заголовками строк, благодаря чему программа чтения с экрана может определить запись при чтении значения в другой колонке.
Компонент также поддерживает пропсы `selectable`, `sortable`, `paginated`, `rowGroup` (`{ key, label, header, collapsed? }` — отрисовывает по одному подписанному `<tbody>` для каждой группы на текущей странице с невыбираемыми строками `data-group-header`, которые пропускаются при навигации стрелками в `TableViewport` и исключаются из подсчёта пагинации, при этом в колбэках строк сохраняются исходные индексы на странице) и `loading` (см. `TableProps`). И `Table`, и `AdminDataTable` используют ограниченный контейнер `TableViewport`, доступный для фокуса с клавиатуры и оснащённый локализуемым пропсом `scrollLabel`. Пагинация остаётся за пределами области прокрутки и подстраивается под ширину контейнера (скрывая выбор количества строк на странице, когда `onRowsPerPageChange` не задан, устраняя дублирование активного размера страницы и сбрасывая перемещаемый фокус меню пагинации при повторном открытии); `maxHeight` ограничивает высоту списка строк. Закреплённые ячейки заголовка используют непрозрачную поверхность темы. Строки с `onRowClick` принимают неповторяющиеся нажатия `Enter` и `Space`, когда фокус находится на самой строке (игнорируя `event.repeat` при удержании клавиши); клавиатурные события от вложенных интерактивных элементов управления (включая `[role="combobox"]` и `[role="option"]`) сохраняют своё исходное поведение.

Используйте `TableColumn.minWidth` или пропс `sx` таблицы для обеспечения читаемости колонок. `AdminDataTable` принимает `minWidth` для всей таблицы и `ColumnDef.minWidth` для отдельных колонок. Для композиционной таблицы MUI используйте ту же область просмотра напрямую:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Размещайте пагинацию за пределами `TableViewport`. Этот компонент предоставляет только область прокрутки, а не данные строк, сортировку или вторую реализацию пагинации.

Для числовых сравнений в общем диапазоне, где пользователям программ чтения с экрана и зрячим читателям нужны точные значения наряду с визуальными маркерами, модуль `@omnitron-dev/prism/components/table` (также реэкспортируется из `@omnitron-dev/prism/components` и корня пакета) экспортирует `ComparisonScale` (вместе с `ComparisonScaleProps` и `ComparisonScaleRow`):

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

`ComparisonScale` отрисовывает нативную таблицу `<table>` с заголовками строк, декоративной SVG-шкалой точечной диаграммы (`aria-hidden="true"`) и значениями в `<bdi>`. Каждая строка использует одну из четырёх различных форм маркера (`'circle' | 'square' | 'diamond' | 'triangle'`); значение `0` отображается в начале диапазона, `null` выводит `missingLabel` (по умолчанию `'—'`) без маркера, а недопустимые границы, дублирующиеся идентификаторы, неподдерживаемые формы или значения вне диапазона выбрасывают исключение `RangeError`.

### `<AdminDataTable>` {#admindatatable}

Модуль `@omnitron-dev/prism/components/admin-filters/admin-data-table` (также реэкспортируется из `@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components` и `@omnitron-dev/prism`) предоставляет административную таблицу с серверной пагинацией, сортировкой и выбором строк на базе `TableViewport`, с явным разделением состояний чтения, благодаря чему устаревшие строки и преждевременные итоги никогда не попадают в интерфейс при смене запроса или прав авторизации.

| Состояние | Пропсы | Поведение при отрисовке |
| --- | --- | --- |
| Первое чтение или смена области видимости | `loading={true}` (имеет приоритет над `refreshing`) | Устанавливает `aria-busy="true"` для таблицы, отрисовывает подпись с `role="status"` (`loadingLabel`, по умолчанию `'Loading data…'`) за пределами занятой таблицы, показывает строки-скелетоны с `aria-hidden` и скрывает предыдущие строки, `loadError`, `renderExpanded`, `bulkActions` и `TablePagination` (подавляя преждевременные итоги `0–0 of 0`). |
| Обновление той же авторизованной страницы | `refreshing={true}` с подтверждёнными `data` (`loading={false}`) | Устанавливает `aria-busy="true"`, объявляет `refreshingLabel` (по умолчанию `'Refreshing data…'`, с аккуратным переносом на узких экранах) за пределами таблицы, оставляет текущие строки и диапазон видимыми только для чтения, отключает сортировку, выбор строк, клавиатурную навигацию в `TableViewport` и пагинацию (немедленно закрывая любое открытое меню выбора числа строк в портале через `<TablePagination key={busy ? 'pending' : 'ready'}>`), скрывает `bulkActions` и частичный `loadError`, устанавливает `inert` на `<tbody>`, отрисовывает раскрытые строки деталей как плоские соседние элементы `<TableRow key="detail:...">` (поэтому раскрытие, сворачивание или сортировка строк сохраняют фокус на элементах управления и несохранённые правки без перемонтирования основной строки), переносит клавиатурный фокус с ключевой строки, раскрытой ключевой строки деталей (`rowKey` или `row.id != null` / `data-keyed`, оставляя интерактивные строки с `tabIndex={-1}`), отключённого элемента заголовка (`<StyledTableHead>`) или исчезающего массового действия на `TableViewport` (`[role="region"]`) — оставляя восстановление фокуса диалогам в порталах, открытым из массовых действий — и возвращает фокус на тот же DOM-узел после чистого обновления (отменяя восстановление при смене пагинации/сортировки, взаимодействии пользователя или отсутствии строки), а также блокирует указатель, клики, изменения, отправку форм и клавиатурную активацию из **порталов React** внутри ячеек или раскрытых строк (оставляя `Tab` и `Escape` активными для перемещения фокуса и закрытия). |
| Обновление без доступных строк | `refreshing={true}` с `data={[]}` | Отрисовывает только статус `refreshingLabel` и скелетоны с `aria-hidden`; скрывает `emptyMessage`, `loadError`, пагинацию и кнопку `Previous page`. |
| Подтверждённый пустой результат запроса | `data={[]}`, `total={0}`, `!loading && !refreshing`, без `loadError` | Отрисовывает `<EmptyIcon />` и `emptyMessage` (`role="status"`) без диапазона пагинации и с простыми неинтерактивными заголовками сортировки. |
| Пустая последующая страница | `data={[]}`, `total > 0`, `!loading && !refreshing`, без `loadError` | Объявляет `paginationLabels.emptyPage` (по умолчанию `'No rows on this page'`) и отрисовывает доступную для фокуса кнопку `Previous page` (`paginationLabels.previousPage`) при `page > 0` без вводящего в заблуждение диапазона. |
| Ошибка чтения | Непустой `loadError`, `!loading && !refreshing` | При `data={[]}`: отображает `loadErrorLabels.empty` (`'Could not load this data'`) и подробности ошибки, подавляет `emptyMessage` и пагинацию, оставляя `Previous page` активной при `page > 0`. При `data.length > 0`: отрисовывает баннер предупреждения (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) над существующими строками. |

`AdminDataTable` не хранит внутренний кэш предыдущих страниц. Передайте `viewportRef` (`Ref<HTMLDivElement>`), чтобы ссылаться на постоянную область прокрутки `TableViewport` (исключая пагинацию) во время загрузки, обновления, пустых состояний и ошибок — например, в качестве `fallbackFocusRef` для оверлея, когда исходная строка исчезает из таблицы при открытой панели деталей. Внутри горизонтально прокручиваемого `TableViewport` элементы управления с `:focus-visible` (`button`, `a[href]`, `[role="button"]`), чья рамка или кольцо фокуса обрезаются у любого из горизонтальных краёв, прокручиваются в область видимости по горизонтали (`behavior: 'instant'`, как в LTR, так и в RTL) без прокрутки всей страницы и повторного перемещения фокуса (пропускается при программном восстановлении фокуса после обновления). Панель массовых действий использует flex-перенос с `marginInlineEnd: 'auto'` у счётчика выбранных строк и `scrollMarginBlock: '6px'` у элементов панели массовых действий и пагинации, благодаря чему массовые действия аккуратно переносятся в LTR и RTL при ширине `320px` и размере текста 200% без обрезания колец фокуса, а снятие выделения, удаление всех строк или обновление возвращает фокус с исчезнувшей кнопки массового действия на `TableViewport`, если фокус не был переведён в другое место. Элемент управления пагинацией скрывает селектор размера страницы при отсутствии `onPageSizeChange`, удаляет дубликаты активного `pageSize`, сбрасывает фокус меню при повторном открытии, закрывает открытые меню выбора размера страницы при прерывании чтением, переводит вызванный с клавиатуры фокус пагинации на `TableViewport` на время `busy`/`loading` и возвращает фокус на соответствующую кнопку пагинации после загрузки запрошенной страницы (или на кнопку **Previous page** на пустой странице, когда последующая страница становится пустой). Включайте `refreshing` **только** тогда, когда аутентифицированный пользователь, права доступа, рабочее пространство, фильтры, сортировка и страница не изменились. При изменении любого из этих параметров очистите предыдущие `data`, `total`, `selectedKeys`, открытые меню строк и `loadError`, установите `loading={true}` и отбросьте запоздалые ответы от устаревших запросов.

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

`useChart` объединяет ваши переопределения со значениями по умолчанию из темы Prism (цвета, линии сетки, всплывающие подсказки, шрифты). Всегда используйте его вместо передачи сырых опций ApexCharts — это сохраняет единое оформление.

Отдельная точка входа `components/chart` не включает графики в основной реэкспортный файл (barrel) компонентов приложения. Библиотека построения графиков загружается лениво. Числовые значения высоты резервируют место под график во время загрузки; обёртка может сжиматься внутри flex/grid-контейнеров рабочей области. Всплывающие подсказки и легенды наследуют активную тему, включая пользовательские префиксы CSS-переменных. Настройка `prefers-reduced-motion` отключает анимацию, даже если вызывающий код её включает.

Для операционных временных рядов используйте прямые линии, явные единицы измерения и метки локального или UTC-времени. `ChartSeries` принимает `Array<number | null>`, `number[][]`, `Array<{ x: string | number; y: number | null }>` и `Array<{ x: string | number; y: [number, number] | null }>` (для интервалов `rangeBar` и `rangeArea`, тогда как массив верхнего уровня `number[]` остаётся числовым для круговых и кольцевых диаграмм `pie`/`donut`). Для отсутствующих отсчётов используйте `null` (`y: null`); не подставляйте ноль и не соединяйте длинные разрывы. Указывайте доступное имя (`role="img"`, `aria-label`) и предоставляйте табличную альтернативу, когда важны точные значения. Элементы управления выбором должны быть обычными кнопками с поддержкой клавиатуры вне изображения графика. `ChartLegends` переносит длинные подписи.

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
| ---- | ---- | ------------ |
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

Управляйте состоянием открытия и индексом с помощью `useLightbox`, а затем передайте результат `getLightboxProps()` через spread на `<Lightbox>` (который принимает массив `slides`). Пропа `controller` нет:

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

Навигация с клавиатуры (стрелки, Esc), управление масштабом, миниатюры, счётчик, опциональные кнопки скачивания и «поделиться».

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

Добавляет: контейнер с заданным соотношением сторон через `ratio` (без смещения макета), запасной вариант при ошибке (URL `fallbackSrc` или `ReactNode` в `fallback`), `overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, который отображается даже при показе `fallback` или при пустых `src`/`srcSet`), ленивую загрузку по умолчанию (отключается через `disableLazy`) и опциональный `placeholder` загрузки. (Имя пропа — `ratio`, а не `aspectRatio`.) Обновления источника (`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`) увеличивают внутреннее поколение рендера, синхронно перемонтируют базовый `<img>` и игнорируют устаревшие коллбэки `onLoad`/`onError` от вытесненных запросов, исключая мерцание старых пикселей при быстрых переходах `A → B → A`.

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

`ImageAction` оборачивает `<Image>` в доступный элемент `ButtonBase` с отцентрированной иконкой `CameraIcon` (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`, `aria-controls`/`aria-describedby`/`aria-haspopup`); размещайте действие удаления как соседнюю кнопку, а не вкладывайте интерактивные элементы внутрь него.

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

Каждый тег имеет вид `{ id, name, slug, postCount, … }`; облако задаёт размер тегов пропорционально `postCount`. Вариант `variant="list"` вместо этого отображает ранжированный список. Коллбэк `onTagClick` получает объект тега целиком.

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
| ---- | ---- | ------------ | ---------- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Цепочка навигационных крошек |
| `heading` | `string` | — | Заголовок страницы над крошками |
| `activeLast` | `boolean` | `false` | Оставить последнюю крошку кликабельной |
| `backHref` | `string` | — | Показывает стрелку «назад» перед заголовком |
| `action` | `ReactNode` | — | Слот для действия справа |
| `linkComponent` | `ElementType` | — | Компонент `Link` роутера для клиентской навигации |

Передайте `linkComponent` (например, `Link` из `react-router`), чтобы ссылки навигационной цепочки работали на стороне клиента. Указывайте реальные адреса для родительских пунктов и оставляйте текущую страницу без `href`. Текущая страница объявляется с помощью `aria-current="page"`. Для кнопки «назад», ссылок цепочки и свёрнутых ссылок переполнения обеспечивается размер интерактивной области не менее `24 × 24` px. Этот сайт включает исправление Prism, которое сохраняет читаемость обоих уровней в активной теме до гидратации.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ru" />

Выпадающее меню. Используется в паре с `<IconButton>` или любым другим триггером:

`<Menu>` настраивается конфигурацией — передайте `items` (массив `MenuItemDef[]`) и управляйте состоянием открытия и привязки через хук `useMenu`. Дочерних компонентов `<MenuItem>` / `<MenuDivider>` нет:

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

Структура элемента: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`. Также экспортируется вариант `<ContextMenu>` для контекстных меню по правому клику.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ru" />

Многоколоночное выпадающее меню для сайтов с глубокой структурой навигации. Оно настраивается конфигурацией — передайте массив `data` (дочернего компонента `<MegaMenuColumn>` нет). Используйте `MegaMenu` (автоматический выбор) или явные варианты `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Компактные карточки для навигационных разделов. `<NavCard>` выполняет переход через `to` + `linkComponent` (не `href`); `icon` имеет тип `ReactNode`. `<NavCardGrid>` автоматически переносит элементы на основе `minTileWidth` (а не фиксированного количества `columns`):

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

Конструктор боковой навигации. `<DashboardLayout>` использует его внутри; вы можете применять его самостоятельно:

Управляется пропом `data` — массивом секций, каждая из которых содержит опциональный `subheader` и массив `items` (активное состояние определяется из роутера автоматически):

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

Передавайте React-элементы иконок напрямую или передавайте строковые ключи иконок вместе с картой `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (без `render.navIcon` строковые ключи отображаются как обычный текст).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` — явные варианты раскладки.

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

`<Stepper>` настраивается конфигурацией — передайте массив `steps` (отдельного компонента `<Step>` нет):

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

По умолчанию горизонтальный; передайте `orientation="vertical"` для бокового пошагового индикатора. `StepperActions` + `useStepper` обеспечивают привязку действий «далее», «назад» и «сброс».

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ru" />

Отдельного компонента `<Tab>` нет. Либо передайте массив `tabs` из объектов `{ value, label, content }`, либо скомпонуйте дочерние элементы `<TabPanel>` — `<Tabs>` построит панель вкладок из `value` / `label` каждой панели и отобразит активную. Коллбэк `onChange` получает новое значение напрямую.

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

Хук `useTabs` управляет состоянием активного значения, когда оно требуется вне компонента. Переопределения темы `MuiTab` в Prism применяют внутренний контур клавиатурного фокуса (`outlineOffset: -4`) для `:focus-visible` / `.Mui-focusVisible`, чтобы рамка фокуса не обрезалась у краёв прокручиваемых полос вкладок (`.MuiTabs-scroller`) без изменения области нажатия.

Неуправляемые вкладки выбирают доступный элемент. Если отключены все элементы, активной панели нет. Управляемые вкладки, чьё значение `value` отсутствует или отключено, также оставляют все встроенные панели неактивными. Для предпросмотра только для чтения или представления, ожидающего гидратации, храните выбор в управляемом состоянии `value` и `onChange`, отображая начальное содержимое вне отключённой полосы вкладок (или через внешний `panelId`); включение вкладок затем активирует этот выбор. Передайте `panelId` в `TabItem`, чтобы связать вкладку с внешней панелью, когда `content` не указан, и задайте `compactBelow` (`Breakpoint | number`), чтобы измерять flex-слот полосы вкладок (без учёта `action`) через `ResizeObserver` и переключаться на `NativeSelect` ниже порога — с корректным переносом фокуса при смене режима, сохранением выбора без вызова `onChange` и переключением ролей панелей на `role="region"` (закрываемые вкладки остаются вкладками при любой ширине).

Чтобы сделать отдельные вкладки закрываемыми, задайте `closable: true` для каждого элемента и передайте `onClose(value)`. Иконка закрытия является частью самой вкладки, а клавиша **Delete** запрашивает закрытие, когда вкладка в фокусе. Нажатие кнопки закрытия не выбирает неактивную вкладку. `closeDisabled` приостанавливает возможность закрытия, оставляя доступным выбор вкладки; `closeLabel` задаёт локализованное доступное имя. Те же параметры работают и для дочерних элементов `TabPanel`. Закрытие — это запрос: вызывающий код отвечает за подтверждение и удаление, а в управляемом режиме также за выбор активной вкладки. После удаления фокус переходит на следующую доступную вкладку или на предыдущую при закрытии последней — но только если фокус оставался на закрываемой вкладке или `document.body`. Перевод фокуса в другое место (или отмена отложенного закрытия) отменяет ожидающее восстановление фокуса вкладки, чтобы последующее удаление никогда не перехватывало фокус. Когда все вкладки удалены, вызывающий код должен перевести фокус на элемент создания вкладки или другое логически следующее действие. По умолчанию вкладки остаются незакрываемыми.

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

Оберните содержимое в `<ScrollSpyProvider>`, отметьте каждую отслеживаемую область компонентом `<ScrollSpySection id="…">` и считывайте видимую сейчас секцию из хука `useScrollSpy()` (`activeId`), чтобы управлять собственной навигацией. Универсального навигационного виджета `<ScrollSpy items={…}>` нет:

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

Прокручивает окно обратно наверх при каждом изменении маршрута — передайте текущее значение `pathname` из роутера:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Этот компонент сбрасывает прокрутку при навигации — это не плавающая кнопка «наверх». Для такой кнопки см. хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="ru" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кроссбраузерная стилизация нативной прокрутки. При использовании точного указателя (мыши) ползунок в состоянии покоя прозрачен и появляется при наведении на контейнер или при клавиатурном фокусе внутри него. Изменение видимости не меняет размер области прокрутки. При сенсорном вводе и в режиме принудительных цветов (`forced-colors`) нативные элементы управления остаются заметными.

`autoHide` по умолчанию имеет значение `true`; задайте `autoHide={false}` для постоянно видимого ползунка. `hideScrollbar` по-прежнему явно скрывает полосу прокрутки, сохраняя саму прокрутку. Общий базовый слой CSS обеспечивает такое же поведение для вложенных областей с переполнением.

## Ввод данных и формы {#input--form}

### `Field` (пространство имён: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="ru" />

`Field` — это **пространство имён** для полей ввода, интегрированных с `react-hook-form`:
вы используете `<Field.Text>`, `<Field.Select>`, `<Field.Number>` и т. д.,
а не единый полиморфный элемент `<Field>`. Каждое поле считывает данные из
окружающего `FormProvider` из `react-hook-form` по свойству `name`:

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
| `name` | `string` | Сопоставляется с полем `react-hook-form` (обязательный) |
| `rules` | `RegisterOptions` | Правила валидации `react-hook-form` для отдельного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Унаследованы от `TextField` из MUI |

Если обернуть форму в [`<SchemaProvider>`](./forms.md), сообщения об ошибках
из схемы Zod передаются в поля (с поддержкой i18n); `rules`
переопределяет их на уровне отдельного поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ru" />

Небольшой чип статуса или категории (не HTML-тег `<label>` для формы). Используйте
`color` + `variant` для плашек статуса; `StatusLabel` и
`BooleanLabel` предоставляются как готовые пресеты:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Изолированная точка входа — `@omnitron-dev/prism/components/label`. Поддерживаются варианты
`soft` (по умолчанию), `filled`, `outlined` и `inverted`. Цветные метки `soft`
вычисляют контрастность относительно своей полупрозрачной заливки, наложенной поверх поверхности `paper` темы,
а не только относительно цвета самой поверхности `paper`. Они выбирают тон с
контрастностью не ниже 4.5:1 для мелкого текста, при необходимости используя расширенную тоновую шкалу Prism.
Это также корректно обрабатывает пресеты с инвертированными тоновыми ролями для тёмной темы.
Метки `inverted` для сравнения используют свою белую поверхность.

Цвета остаются привязанными к CSS-переменным темы и пользовательскому префиксу. Обычные палитры MUI
без подходящего тона или фирменные цвета, которые могут быть вычислены только
браузером, откатываются к семантическому цвету текста. Проп `sx` позволяет переопределить оформление;
при изменении цвета поверхности или текста проверяйте итоговую контрастность. Сохраняйте
текстовое обозначение состояния наряду с цветом и используйте разборчивый размер шрифта внутри масштабируемых
визуализаций.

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

При `debounce > 0` обработчик `onChange` срабатывает через указанное количество миллисекунд после того, как
пользователь перестанет печатать (получая исходную строку), что избавляет вас от
необходимости подключать `useDebounce` в каждом месте вызова. Кнопка очистки
встроена. `aria-label` задаёт имя поля независимо от плейсхолдера;
`clearTooltip` задаёт подсказку для кнопки очистки.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ru" />

`<DateRangePicker>` — это диалоговое окно, управляемое хуком
`useDateRangePicker`: передайте в него возвращаемые хуком пропсы через spread-оператор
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

Параметр `variant` принимает значение `'input'` (по умолчанию) или `'calendar'`; передайте
`translations` для локализации диалога (включая `loading`, `loadError` и
`retry` для бандла `@mui/x-date-pickers`, который подгружается по требованию при
первом открытии диалога — клавиша Escape и кнопка отмены остаются активными во время загрузки, кнопка применения ждёт
загрузки и валидации полей, а при ошибке загрузки отображается баннер с `role="alert"`
и кнопкой повтора Retry). Также экспортируется `<DateRangeInput>` (строчная форма с двумя полями,
открывающая диалог по нажатию Enter или пробела и синхронизирующая внешние обновления
`startDate`/`endDate` даже во время загрузки).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ru" />

Для полей ввода длительности (TTL, таймауты). Значение задаётся
**в секундах** (`null` означает бессрочно / без ограничения):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

Обработчик `onChange` получает значение `number | null` (в секундах). Для произвольных значений требуется целое
число в диапазоне `1..9999` (`/^\d+$/`); пустые, нулевые, отрицательные, десятичные, экспоненциальные или
выходящие за границы диапазона черновики остаются невалидными и не вызывают `onChange` — ни потеря фокуса,
ни смена единицы времени не возвращают устаревшее валидное значение. Невалидные черновики отображают
видимое сообщение с `role="alert"`, связанное через `aria-describedby`, устанавливают нативную
валидность ограничения через `setCustomValidity` (блокируя отправку формы по
`Enter`) и синхронно уведомляют `onValidityChange?: (valid: boolean) => void`,
чтобы родительские формы и диалоги могли отключать подтверждение при значении `false`. Повторно переданные от родителя
обновления сохраняют возможность редактирования в пользовательском режиме, даже если число секунд совпадает с пресетом,
тогда как внешнее изменение `value` заменяет черновик без округления
непредставимых значений (например, `1.5` часа отображается как `1.5` и сообщает
`onValidityChange(false)` до исправления или выбора пресета).

Выбор единиц измерения использует компонент `Select` из Prism со сбросом фокуса (поэтому отмена по
`Escape` и повторное открытие возвращают переходящий фокус на активный пункт) с адаптивным размером
через `min(...)` и стилями `whiteSpace: 'normal'` / `overflowWrap: 'anywhere'`, чтобы
длинные переведённые названия единиц и сообщения валидации `role="alert"` аккуратно переносились
при ширине `320px` и масштабе текста 200% без горизонтальной прокрутки. Группа пресетов
имеет атрибут `aria-label={labels?.title ?? 'Duration'}`, а перенос flex-элементов на основе `rem`
не допускает обрезания элементов управления. Передайте `labels`
(`DurationPickerLabels`) для локализации заголовков пресетов (`presets`), названий пользовательских
единиц (`hours`, `days`, `weeks`, `months`), доступных имён полей
(`amount`, `unit`) и сообщения валидации (`invalidAmount`, по умолчанию
`'Enter a whole number from 1 to 9999.'`).

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ru" />

Выпадающий список стран по стандарту ISO 3166 с флагами и поиском. Он
**не содержит встроенных ресурсов** — потребитель передаёт список `options` (и
при необходимости функцию `getFlagSrc`); Prism не включает в бандл справочники
стран:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значение и событие изменения используют строчный двухбуквенный код ISO 3166-1 alpha-2 (передайте `null` для очистки,
а также опциональные `worldwideValue` / `worldwideLabel` для глобального варианта). Внутри
выпадающего списка название каждой страны объявляется скринридером **один раз** из значения поля и
видимого текста опции (обёртки флага и глобуса имеют `aria-hidden="true"` и
`alt=""`), подписи опций аккуратно переносятся (`overflowWrap: 'anywhere'`) при ширине `320px`
и размере текста 200%, а подписи с кодом ISO используют контраст `text.secondary`.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ru" />

Редактор форматированного текста на базе TipTap и компонент для отображения в режиме только для чтения. Проп
`toolbar` принимает **пресет** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) или явную
конфигурацию `{ items: [...] }` — не простой массив:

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

Изменения передаются синхронно при транзакции редактора; задержку (debounce) для дорогостоящего сохранения или предпросмотра реализуйте на стороне хоста, а не в основном черновике.
Отключённые элементы панели инструментов передают `disabled` напрямую в `ButtonBase`, поэтому
недоступные команды пропускаются при навигации по Tab и не могут быть активированы;
`useToolbarState` вычисляет `canUndo` и `canRedo` независимо, чтобы пустой
стек отмены никогда не отключал повтор действия.

Для уменьшения размера бандла, когда маршруту не требуется подсветка синтаксиса или редактирование:

- Импортируйте `Editor` из `@omnitron-dev/prism/components/editor/plain` для тех же
  пресетов панели инструментов и обычных редактируемых блоков кода (с сохранением атрибута языка
  блока кода) без включения грамматик `lowlight` и выбора языка.
- Импортируйте `TipTapRenderer` и `registerTipTapNode` из
  `@omnitron-dev/prism/components/tiptap-renderer` для отображения только для чтения
  без подключения зависимостей редактора.

Формат хранения — JSON-документ TipTap: он переносим между режимами
редактирования и просмотра, индексируется для полнотекстового поиска и безопаснее сырого HTML.
(Экспорт рендерера называется `TipTapRenderer` — обратите внимание на заглавную T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ru" />

Используйте выделенную точку входа для отображения сохранённых документов TipTap, Markdown или HTML. Импортируйте таблицу стилей один раз в точке входа приложения, если контент содержит блоки кода с подсветкой синтаксиса. Рендерер выбирает формат по полученному содержимому.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Пропсы: `content`, `compact`, `className`, `sx`,
`markdownComponents` и `routerLinkComponent` (передайте совместимый с роутером компонент
`Link`, чтобы внутренние переходы выполнялись на стороне клиента).

При рендеринге Markdown и очищенного HTML без грамматик подсветки синтаксиса
импортируйте `MarkdownView` (вместе с `MarkdownProps`) из
`@omnitron-dev/prism/components/markdown-view` — он запускает цепочку `rehypeRaw` →
`rehypeSanitize` → пользовательские `rehypePlugins` и поддерживает `embeddedMedia="text"`,
а также опциональный проп `math` (с ленивой загрузкой KaTeX вместе со стилями
`@omnitron-dev/prism/components/research/styles.css` для `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` и ограждённых блоков `math`/`latex`/`tex`, защищая при этом
денежные значения вроде `\$5` и копируя чистый TeX в буфер обмена),
исключая при этом `rehype-highlight` (`Markdown` в `content-renderer` оборачивает
`MarkdownView` с подсветкой синтаксиса и разделяет тот же проп `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ru" />

Палитра команд в стиле `Cmd+K`. Она самостоятельно управляет открытым состоянием через
`triggerKey` (по умолчанию `'k'` + модификатор платформы) — достаточно передать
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
shortcut?, onSelect }`. Поддерживается нечёткий поиск по `title` и `keywords`, навигация стрелками
и выбор по Enter, закрытие по Esc. Для контролируемого режима передайте `open` / `onOpenChange`.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ru" />

Панель фильтров над административными таблицами — с типами фильтров `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`.
Состояние централизовано: объявите `filters` (массив
`FilterConfig[]`), храните единый объект `values` и обновляйте его через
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

Каждый фильтр задаётся как `{ key, type, label, options?, … }`. Модуль
также экспортирует `AdminDataTable`, `StatusChip` и `AmountCell` для
административных табличных представлений (либо импортируйте отдельно `AdminDataTable` из
`@omnitron-dev/prism/components/admin-filters/admin-data-table` и `StatusChip`
из `@omnitron-dev/prism/components/admin-filters/status-chip`, чтобы не включать
в чанк маршрута всю панель фильтров и реэкспорт иконок). Передайте
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) в
`AdminDataTable` для локализации чекбоксов выбора строк и объявлений о выделении.
(Экспорт `<AdminFilters>` и встроенное сохранение представлений отсутствуют.)
Элементы управления переносятся в пределах доступной ширины. Фильтр `search`
растягивается, занимая свободное пространство; списки выбора и диапазоны сжимаются до того, как
смогут вызвать переполнение. Используйте одно поле поиска с задержкой ввода на панель инструментов — ожидающие отложенные
изменения привязаны к своему `searchKey`, поэтому переключение полей поиска, получение
внешних обновлений `values` или вызов сброса немедленно отменяют устаревшие отложенные изменения,
подтверждённые сервером значения оставляют более новые нажатия клавиш нетронутыми, а срабатывание таймера объединяет
актуальные значения остальных фильтров без перезапуска таймера debounce при
посторонних рендерах фильтров.

Диапазоны дат хранят `<key>From` и `<key>To`; числовые диапазоны хранят `<key>Min` и
`<key>Max`. Обновление диапазона дат передаёт оба конца в одном вызове `onChange`, сохраняя
остальные значения фильтров. Передайте `dateRangeTranslations` и
`dateRangePickerTranslations` в `<FilterToolbar>` для локализации полей ввода `date-range`
и всплывающих календарей; параметр `placeholder` у отдельной записи `date-range`
переопределяет общий плейсхолдер диапазона дат. Чипы-переключатели `boolean` выставляют
`aria-pressed` и аккуратно переносятся с помощью `multilineChipSx` (`minHeight: '2rem'`),
а фильтры `number-range` рендерят семантический `<fieldset>`/`<legend>` с
адаптивной сеткой `auto-fit` из полей `min`/`max` (`aria-label="<label> min"` /
`"<label> max"`), которые остаются читаемыми при ширине `320px` и размере текста 200%. Частично
заданный диапазон, включая числовой ноль, считается активным и может быть сброшен. Обработчик `onReset` позволяет
хосту восстановить собственные значения по умолчанию.

## Компоновка и утилиты {#layout--utility}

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
(предустановленного свойства `size` нет). Варианты через свойство `variant`:
- `temporary` (по умолчанию) — перекрывает содержимое, закрывается при клике по подложке
- `persistent` — сдвигает содержимое
- `permanent` — отображается постоянно

Временные панели автоматически связывают `aria-labelledby` с видимым заголовком `title`,
если вы не передали `PaperProps['aria-label']` или `PaperProps['aria-labelledby']`.
Передайте `closeLabel` (по умолчанию `'Close drawer'`), чтобы локализовать
кнопку закрытия размером `44×44` в заголовке; значение `transitionDuration={0}`
применяется автоматически, когда активен режим `prefers-reduced-motion: reduce`.
Передайте `returnFocusRef` и `fallbackFocusRef` (либо одиночный ref, либо
упорядоченный массив ref, например `[viewportRef, searchRef]`), чтобы делегировать
возврат фокуса при закрытии хуку `useOverlayFocusReturn`, который проверяет видимость
относительно `visualViewport`, обрезающих прокручиваемых предков и перекрывающих
соседних элементов перед выбором первой видимой цели.

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ru" />

Обёртка содержимого с вертикальным стеком (единообразный отступ `gap` между
разделами, опциональный `fill`). Она **не** отображает заголовок или хлебные
крошки — скомпонуйте `<Breadcrumbs>` + заголовок над ней или используйте макет.
Для хлебных крошек применяйте отдельный компонент `<Breadcrumbs>` (см. выше):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ru" />

Используйте `DocSidebar` для страниц и `DocSectionNav` для заголовков на текущей
странице. Назначьте каждой странице стабильный ID и `href`, чтобы её можно было
открыть в другой вкладке. Передайте ID текущей страницы в `activeId`. Для раздела,
который только группирует темы, передайте `children` и опустите `href`.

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

При использовании статического макета Lumen `DocSidebar` регистрирует инициализатор
для текущей страницы автоматически. Пользовательский индекс может использовать
такое же поведение. Разместите его корневой элемент **внутри** прокручиваемого
`nav` или `aside`. Используйте стабильный заголовок и ID первого элемента на
сервере и клиенте.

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

Lumen собирает по одному инициализатору на документ. Он учитывает фокус с
клавиатуры, фрагментные ссылки внутри боковой панели и ручную прокрутку читателя.
Серверный хук возвращает пустой объект, если отсутствует собирающий рендерер
или если функция отключена. При отключённых скриптах текущая ссылка остаётся
отмеченной и работоспособной.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ru" />

`<Accordion>` управляется конфигурацией — передайте массив `items` (дочернего
компонента `<Accordion.Item>` нет). По умолчанию открыта только одна панель;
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
детерминированные `id` на основе `useId()` и `aria-controls` для `AccordionSummary`,
сохраняя при этом любой внешний `id` для глубоких ссылок без изменений между SSR и гидратацией.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ru" />

Модуль `animate` экспортирует `AnimateBorder` — компонент `Box` с
анимированной градиентной рамкой — и `MotionLazy`, провайдер, который
лениво загружает возможности framer-motion (универсальной обёртки
появления `<Animate type="fade-up">` нет):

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
`currentColor` — передайте любой CSS-цвет, например токен темы через `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Позволяет тонировать иконки без экспорта отдельных копий для каждого цвета.

### Панель настроек — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ru" />

Встроенная в приложение панель настроек (режим темы, макет, цветовая палитра).
Оберните приложение в `<SettingsProvider>`, смонтируйте `<SettingsDrawer>`
один раз и открывайте панель с помощью хука `useSettingsDrawer` — единого
компонента `<Settings>` со свойствами `open`/`onClose` не существует:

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

Состояние поддерживается хранилищем настроек Prism (`useSettingsStore`
из `@omnitron-dev/prism/state`) и сохраняется в `localStorage`. Передайте
`labels` в `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`), чтобы локализовать
заголовок панели (связанный с `aria-labelledby` элемента paper), элементы управления
и названия режимов темы.

### Журнал изменений — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ru" />

Отображает ленту изменений (единого компонента `<Changelog>` нет —
скомпонуйте `<ChangelogTimeline>` из дочерних элементов `<ChangelogEntry>`):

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

- **Управление фокусом** — `useFocusTrap` в модальных окнах и боковых панелях,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) при закрытии.
- **Клавиатурная навигация** — полнофункциональная поддержка для меню, вкладок,
  пошаговых мастеров, палитры команд, лайтбокса.
- **Роли ARIA** — корректные атрибуты `role` / `aria-*`.
- **Текст для скринридеров** — стилевой хелпер `srOnly`, `SkipLink` и
  `announceToScreenReader` (`@omnitron-dev/prism/core`) для кнопок без текста
  и индикаторов состояния.
- **Уменьшение движения** — анимации учитывают `prefers-reduced-motion`.

Кнопки, поля ввода и выпадающие списки наследуют базовую систему доступности
MUI v9, которая соответствует требованиям WCAG 2.1 AA из коробки.

## Ссылки ref (React 19) {#refs-react-19}

Каждый компонент Prism предоставляет доступ к своему базовому DOM-элементу
через стандартное свойство `ref`. React 19 передаёт `ref` напрямую через
свойства (props) — **нет обёртки `forwardRef`**, через которую нужно пробрасывать
ссылки, и потребителям также не нужно использовать `React.forwardRef`.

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

Компоненты, предоставляющие императивный дескриптор, добавляют его тип через
поле `ref?: Ref<HandleType>` в интерфейсе своих свойств — эргономика вызова
остаётся прежней, без лишнего шаблонного кода с `useImperativeHandle` на стороне
потребителя.

## Свойства слотов MUI v9 {#mui-v9-slot-props}

Для компонентов со слотами (`<TextField>`, `<Select>`, `<Autocomplete>`, …)
Prism реэкспортирует API `slotProps` из MUI v9. Устаревшие формы
`InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` продолжают работать
для обратной совместимости, но выводят предупреждение об устаревании в режиме
разработки MUI v9 — переходите на `slotProps={{ input: { … } }}` и аналогичные
по мере обновления каждого потребителя.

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

Такая же миграция относится к Tabs (`TabIndicatorProps` → `slotProps.indicator`),
Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`) и Autocomplete
(`componentsProps` → `slotProps`).

## Импорты компонентов {#per-component-subpaths}

Используйте корневой файл экспорта (barrel) компонентов для приведённых ниже элементов управления. В [индексе пакетов](../../reference/api-index.mdx) перечислены выделенные точки входа для более крупных модулей, таких как карты и редактор исследований.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Также экспортируются {#also-exported}

Эти компоненты экспортируются из `@omnitron-dev/prism/components`, но не имели
отдельного описания выше. Они приведены с реальными сигнатурами вместо вымышленных
примеров — важно просто знать об их наличии.

### Списки и компоновка {#lists-and-layout}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Виртуализированный список на базе `@tanstack/react-virtual`. Измеряет строки при монтировании, поэтому **поддерживает переменную высоту**, а строка может раскрываться без нарушения прокрутки. Сохраняйте `getKey` стабильным и передавайте новый массив `items` при переупорядочивании, чтобы кэшированные измерения строк переживали прокрутку и сторонние перерисовки родителя. Задайте `maxHeight`, если высота родителя не ограничена, например внутри Dialog (применяет `contain: 'content'` вместо `'strict'`, чтобы области просмотра с автовысотой оставались видимыми). `onEndReached` измеряет реальное расстояние прокрутки относительно `loadMoreThreshold` и срабатывает один раз при достижении порога (и повторно, если догруженный хвост остаётся в пределах диапазона) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Оборачивает каждого прямого потомка в ячейку сетки |
| `ContentRoot` | стилизованный `div` | Типографический контейнер, в который рендерер контента выводит содержимое |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навигация по документам](#doclayout) с опциональной компактной боковой панелью |

### Контент {#content}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (в `@omnitron-dev/prism/components` и `content-renderer`) добавляет подсветку синтаксиса; `MarkdownView` экспортируется **только** из `@omnitron-dev/prism/components/markdown-view` (не из `@omnitron-dev/prism/components`) и рендерит очищенный Markdown + HTML без грамматик подсветки; оба поддерживают `math` для ленивой загрузки KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Один эмодзи из набора без загрузки полного набора данных селектора (отдельный подпуть `@omnitron-dev/prism/components/emoji`; состояние ошибки SVG Twemoji изолировано для каждого символа `native`) |
| `FlagIcon` | `{ code?, src?, alt?, … }` | Флаг страны, используемый в `CountrySelect` / `Field.CountrySelect`. При самостоятельном использовании задайте локализованный `alt` (если его опустить, используется `code` в верхнем регистре, а явный `alt=""` сохраняет иконку декоративной даже при наличии `code`); если `src` отсутствует или не загрузился, именованный флаг сохраняет `role="img"` и `aria-label` на резервном `<span>` с SVG-глобусом `aria-hidden="true" focusable="false"`, а изменение `src` сбрасывает состояние ошибки |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, который отображает резервную иконку при ошибке загрузки источника |

### Обратная связь и оверлеи {#feedback-and-overlays}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Уведомление внутри потока страницы, а не у её края. По поводу ошибок форм см. правила в разделе [Формы](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для областей, над которыми нет `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Всплывающее окно, для работы с которым создан `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Перекрывающиеся аватары со счётчиком переполнения |

### Графики {#charts}

| Компонент | Сигнатура | Назначение |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Строки легенды, которые можно использовать отдельно от графика |
| `ChartLoading` | `{ sx, className, type }` | Скелетон в форме графика |

### Внутренние компоненты навигации {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` и `NavSectionMini`
составляют API навигации и документированы выше. Строительные блоки, из которых
они собраны — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` —
экспортируются для случаев, когда проекту требуется форма навигации, не покрытая
четырьмя готовыми пресетами. Обращайтесь к ним только в таких ситуациях: всю
логику доступности обеспечивают пресеты.

### В других разделах {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` и `MapCoverageLayer` описаны на
собственной странице: [Карты](./maps.md). Поля ввода `Field.*` находятся
в разделе [Формы](./forms.md).

## Исследовательские документы {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ru" />

Пакет `@omnitron-dev/prism/components/research` добавляет конвейер Markdown → типизированный документ → React с сохранением исходного текста (а также экспортирует самостоятельный компонент `ResearchDiagram` с поддержкой `embeddedMedia?: 'inline' | 'text'`, позволяющий принимать строго текстовые блок-схемы до загрузки Mermaid и сохранять диаграммы для движков, отличных от Mermaid, в виде исходных блоков). Импортируйте `@omnitron-dev/prism/components/research/styles.css` один раз. Поддерживаются GFM, стабильные Unicode-якоря заголовков, блоки примечаний, вкладки, KaTeX и строгие диаграммы Mermaid. Функция `parseResearchMarkdown(source, documentId)` возвращает дерево документа, оглавление и диагностические сообщения; атрибуты узлов сохраняют позиции в исходном тексте.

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

Используйте `$...$` / `$$...$$` для математических формул, блок кода `mermaid` для диаграмм и блок `prism` с содержимым `{"type":"quantity","version":1,"props":{"value":3}}` для зарегистрированного виджета. Директивы `:::note`, `:::warning` и `:::tabs` с вложенными `:::tab{label="..."}` используют синтаксис директив. Пользовательские виджеты — это обычные React-компоненты, принадлежащие хост-приложению, с явной версионированной валидацией пропсов. Исходный текст не может импортировать JavaScript, регистрировать компоненты или предоставлять доступ. Реестры принадлежат каждому документу отдельно, а не глобальному состоянию процесса. `TipTapRenderer` также предоставляет `nodeRenderers` и `inheritRegisteredNodes`; существующие глобальные регистрации по умолчанию продолжают поддерживаться, тогда как `ResearchDocument` отключает наследование.

Сырой HTML и неподдерживаемые конструкции остаются инертными и сопровождаются диагностикой по исходному тексту. Неподдерживаемые движки диаграмм сохраняют свой исходный код; Pintora не интерпретируется как Mermaid. TeX выполняется с отключённым режимом доверия (`trust`) и с ограничениями на раскрытие макросов и размер. Исходный код Mermaid не может изменять конфигурацию рендерера; отрендеренный SVG очищается и отображается как изолированное SVG-изображение, сохраняя стили компоновки без вставки управляемого документом CSS на страницу. Активные элементы и ссылки удаляются; граница изображения в браузере отключает выполнение скриптов и загрузку внешних ресурсов. Изменения темы сериализуются. Диаграммы центрируются вплоть до своей естественной ширины и сжимаются до 75% на узких экранах перед появлением горизонтальной прокрутки; пользовательские рендереры могут повторно использовать `diagramMediaStyle(viewBox, fit)` и `useDiagramFontRevision(fontFamily)` из `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"` при рендеринге контента, использующего явные якоря заголовков `{#id}`, фрагментные ссылки с пространством имён и выноски в стиле Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вложенные выноски с дополнительными двоеточиями, буквальные незакрытые открывающие маркеры, нетронутые блоки кода внутри кода/математики/сырого HTML, а также выноски непосредственно после завершённого HTML-комментария или простого парного `<div>`). Для рендеринга недоверенных или приватных сообщений компоненты `Markdown` из `@omnitron-dev/prism/components/content-renderer` и `MarkdownView` из `@omnitron-dev/prism/components/markdown-view` поддерживают `embeddedMedia="text"`, чтобы отображать текстовые описания изображений, сохраняя обычные ссылки кликабельными. Ограничения на исходный текст, AST, блоки и рёбра ограничивают принимаемые входные данные, **но не время выполнения**: Mermaid запускается в основном потоке браузера. Виджеты, принадлежащие хосту, должны самостоятельно соблюдать политики доступности, ресурсов, сети и разрешений хоста. Этот рендерер обеспечивает отображение, а не проверку доказательств или предметно-ориентированную семантику доказательств. Хост отвечает за неизменяемый идентификатор ревизии, проверку дайджеста, авторизацию и публикацию. Неизвестные или завершившиеся ошибкой блоки сохраняют исходный текст вместо того, чтобы маскироваться под успешно проверенные.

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

`initialSource` намеренно задаётся только как начальное значение, а не как управляемая строка при каждом нажатии клавиши. Заменяйте React `key` при загрузке другой редакции или при явном разрешении конфликта. `onChange` получает синхронный неизменяемый снимок `ResearchSnapshot` (`format`, `blocks`, `getSource()`); операция сохранения не ждёт отложенного обновления. Сохраняйте возвращаемый Markdown, а не внутренний ProseMirror JSON. Хост отвечает за ревизии, авторизацию, запросы на сохранение, конфликты и совместную работу.

| Свойство | Назначение |
| ---- | ------- |
| `initialSource` | Начальный Markdown. Для неизменённых блоков сохраняется оригинальный исходный текст. |
| `onChange` | Снимок транзакции; храните последний снимок в `ref`, чтобы избежать повторного рендеринга всего приложения. |
| `ref` | `getSnapshot()`, `focus()` и `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Блокирует как элементы управления, так и редактируемую область. |
| `maxSourceLength` | Ограничение длины исходного текста в кодовых единицах UTF-16, ограниченное глобальным лимитом парсера research. |
| `labels`, `previewLabels` | Элементы управления редактора и общие подписи научного предпросмотра. |
| `widgets` | Явный реестр `ResearchWidgets` с ограниченной областью видимости. |
| `insertions` | Дополнительные заготовки блоков `{ id, label, source, keywords? }`, предоставляемые хостом. |
| `blockControls` | Показывать одну контекстную панель управления блоком (по умолчанию `true`). Клавиатурные команды остаются доступными, даже когда она скрыта. |
| `className`, `sx` | Настройка оформления, совместимая с темой. |

Введите `/` в пустом абзаце, чтобы открыть палитру вставки. Заголовки, списки, списки задач, код, строчные формулы и обычные таблицы GFM имеют редактируемую структуру. Блочные формулы, диаграммы, зарегистрированные виджеты и неподдерживаемый синтаксис сохраняют исходный текст как атомарные блоки с научным предпросмотром и диалоговым окном исходного кода. Контекстная панель управления предлагает вставку и меню блока у наведённого или выбранного блока. Перетаскивайте маркер захвата для изменения порядка; на сенсорных устройствах используйте меню. Комбинация Ctrl/Command + Alt + Вверх/Вниз перемещает текущий блок без использования указателя. Все три способа используют транзакции ProseMirror на основе идентификаторов, отклоняют устаревшие идентификаторы и сохраняют курсор внутри перемещённого абзаца. Каждая дискретная операция с блоком представляет собой независимый шаг отмены, отделённый от соседнего ввода текста. Подписи `blockMenu` и `dragBlock` можно локализовать. Для всего документа монтируется только одна панель управления; научный контент не копируется во второе редактируемое DOM-дерево. Редактирование всего документа и исходного текста отдельного блока являются явными операциями. Переключение в `readOnly` закрывает открытые диалоги редактирования и блокирует команды транзакций. Неподдерживаемые объединения ячеек таблиц и операции, превышающие лимиты, отклоняются, а не сглаживаются или обрезаются молча; если фильтр ProseMirror отклоняет транзакцию редактирования документа, исходного текста блока или ссылки, редактор вызывает `source_rejected` и оставляет диалог открытым с сохранённым вводом пользователя.

Незатронутые блоки сохраняют исходные окончания строк и синтаксис. Отредактированные поддерживаемые блоки сериализуются с экранированием Markdown. Это **не** является гарантией побайтового сохранения после каждого редактирования: перенос через буфер обмена HTML может канонизировать обычный Markdown. Атомы формул, непрозрачный научный исходный код и поддерживаемое форматирование сохраняются. Ссылки в стиле сносок, выровненные таблицы и неизвестные конструкции остаются блоками исходного кода, а не подвергаются деструктивной аппроксимации. Сеансовые идентификаторы блоков не являются стабильными идентификаторами публикации или цитирования; храните неизменяемый идентификатор редакции и локаторы исходного текста в модели вашего приложения.

Научный предпросмотр активируется вблизи области просмотра. React не перерисовывает родительский документ на каждую транзакцию; сериализация неизменённых блоков кэшируется по неизменяемому узлу ProseMirror. Затраты на сериализацию и структурную валидацию по-прежнему пропорциональны размеру документа, а React-представления узлов имеют собственные накладные расходы. Измеряйте задержку ввода в браузере отдельно от парсинга или сериализации; гарантии редактирования за константное время или работы с документами произвольного размера не предоставляются.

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

Компонент не сертифицирует отношение. Хост определяет, представляет ли оно цитирование, гипотезу, вывод или иную связь. Повторяющиеся участники в разных ролях сохраняются, а циклы допускаются. Валидация входных данных отклоняет дублирующиеся идентификаторы и висячие ссылки. Идентификаторы сущностей и отношений имеют независимые пространства имён.

| Свойство | Назначение |
| ---- | ------- |
| `data` | `KnowledgeGraphData` с сущностями и отношениями. |
| `visibleBudget` | Максимум видимых узлов сущностей и отношений; по умолчанию 300. |
| `labels` | Локализованные элементы управления, инструкции и диагностические сообщения. |
| `onSelect` | Выбор сущности или отношения, включая снятие выделения. |
| `layout` | Координаты для `KnowledgeProjection`, предоставленные хостом. |
| `onLayoutChange` | Визуальные координаты после перетаскивания; не является семантической мутацией графа. |
| `renderDetails` | Инспектор хоста для выбранного объекта. |
| `height` | Высота карты, по умолчанию 560px. |
| `edgeLabelGap` | Минимальный зазор в пространстве холста между измеренными подписями ролей и узлами; по умолчанию 8. |
| `edgeLabelMaxWidth` | Максимальная ширина подписи до переноса строк, в единицах холста; по умолчанию 240. |
| `className`, `sx` | Стилизация и интеграция с темой. |

Доступный для поиска индекс и карта разделяют общее выделение. Элемент управления развёртыванием открывает доступное полноэкранное рабочее пространство, диалог которого получает доступное имя из видимого заголовка графа (`aria-labelledby`), сохраняя при этом выделение и компоновку; клавиша Escape или кнопка сворачивания закрывает диалог и возвращает фокус клавиатуры на кнопку развёртывания (`labels.title`, `labels.expand` и `labels.collapse` локализуют эти элементы управления). Доступные с клавиатуры элементы управления индексом и списочное представление служат альтернативами пространственной навигации. Ограниченная окрестность допускает отношение только вместе со всеми его конечными точками. Пользовательский интерфейс явно сообщает об опущенных отношениях. Большой граф открывается с индекса, из которого пользователь выбирает окрестность; отсутствие ребра в этом представлении не означает отсутствия связи. Передавайте только авторизованные данные: этот бюджет отображения не является контролем доступа, ограничением хранения или заменой серверной пагинации. Сетка по умолчанию представляет собой детерминированную начальную компоновку, а не причинно-следственное упорядочение. Используйте `entityNodeId` и `relationNodeId` при передаче координат.

Подписи ролей используют общий слой измеренного размещения. Каждое упорядоченное вхождение сохраняет свой полный текст и идентификатор, включая повторяющихся участников. Prism измеряет прямоугольник отрендеренной подписи, переносит длинные названия ролей и размещает прямоугольники так, чтобы они не перекрывали другие подписи и узлы. Смещённые подписи соединяются пунктирной выноской с серединой собственного пути. Размещение детерминировано для измеренной геометрии; оно не претендует на глобально минимальную компоновку и не кодирует семантический приоритет через позицию.

Компонент пересчитывает размещение при изменении путей, текста, шрифтов или размеров узлов. Панорамирование и масштабирование трансформируют ту же мировую геометрию. Элемент управления «вписать в экран» включает подписи за пределами границ узлов; последующие правки сохраняют область просмотра пользователя. Все допущенные рёбра остаются смонтированными, поэтому отсечение по области просмотра не может незаметно отбросить роли или изменить их размещение. `visibleBudget` по-прежнему ограничивает допущенную проекцию инцидентности. Выберите линию, чтобы просмотреть её отношение и полный упорядоченный список портов; доступный для поиска индекс остаётся альтернативой для работы с клавиатуры. Используйте `useKnowledgeNavigation` из `@omnitron-dev/prism/components/knowledge-graph` для управления навигацией по вложенным окрестностям (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) с сохранением фокуса.

### Выбор движков и границы применимости {#engine-choices-and-scope}

Научный редактор расширяет существующий стек Tiptap/ProseMirror, позволяя избежать появления второй несовместимой модели документа. BlockNote предоставляет готовую блочную архитектуру на базе ProseMirror; Lexical предлагает иную модель состояния редактора и систему плагинов; Slate/Plate, Milkdown, Editor.js и Quill задают другие контракты интеграции. Ни одно из этих решений не является автоматически более быстрым для подобной нагрузки. Выбранный подход объединяет управляемый хостом MUI-дизайн Prism, сохранение Markdown и научный рендеринг в рамках единого контракта. Подписки на транзакции и изолированный рендеринг React спроектированы с учётом [руководства по производительности Tiptap](https://tiptap.dev/docs/guides/performance).

Для инспектируемых интерактивных диаграмм связей используется React Flow. Его [руководство по производительности](https://reactflow.dev/learn/advanced-use/performance) легло в основу стабильных компонентов узлов, мемоизированных проекций и ограниченных представлений. После замеров реального масштаба для агрегированных обзоров на уровне хост-приложения по-прежнему можно выбрать Canvas- или WebGL-рендереры, такие как Cytoscape или Sigma. Текущий компонент не является безразмерным холстом на миллион узлов или движком семантического вывода. Оба компонента поддерживают подписи, данные, политики и реестры расширений на стороне приложения; ни один из них не требует конкретного предметного бэкенда.

Исследовательский редактор Prism представляет собой независимо реализованный интерфейс на открытом ядре Tiptap/ProseMirror. Он не включает платный шаблон Tiptap Notion. Блочный стиль взаимодействия не является форматом хранения или моделью доказательств. Совместная работа в реальном времени, устойчивые идентификаторы блоков, офлайн-черновики, предметно-ориентированные семантические команды и проверка доказательств требуют явных протоколов со стороны хост-приложения и не подразумеваются самими блочными элементами управления. Браузерный набор приёмочных тестов охватывает реальное перетаскивание, перемещение с клавиатуры, узкие тёмные макеты, доступность и точные снимки сериализованного исходного текста. Отдельный тестовый сценарий ввода в документе из 2000 блоков фиксирует задержки beforeinput-to-animation-frame; это локальные диагностические замеры, а не полевые показатели INP и не заявление о самом быстром редакторе.

### Дополнительные экспортируемые компоненты {#additional-exported-components}

| Компонент / хелпер | Точка входа | Назначение |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Селектор эмодзи с поиском (набор данных ~80 kB gz; импортируйте через этот подпуть, чтобы ограничить загрузку нужным маршрутом) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Рендерер одного глифа эмодзи без каталога поиска для пикера |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Очищенный (sanitized) рендерер Markdown + HTML без грамматик подсветки синтаксиса (поддерживает `math` для ленивой загрузки KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Изображения с сохранением пропорций и доступные кнопки действий для аватаров/баннеров (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Изолированные поля формы для загрузки файлов без пикеров даты/времени и бандлов редактора |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Переиспользуемые стили мобильной нижней панели (bottom-sheet) для экранов меньше `sm` в `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Опциональный стилевой хелпер для чипов, позволяющий переносить длинные метки без пробелов, сохраняя иконки и кнопки удаления без сжатия |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Автономный блок диаграммы Mermaid с белым списком текстовых блок-схем `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Размещение подписей на карте без перекрытий с учётом приоритетов вокруг элементов управления MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Структурированное отображение TipTap только для чтения без зависимостей редактора |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Доступная таблица числового сравнения с общим диапазоном и различными SVG-фигурами |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Доступная панель пагинации с непрозрачным курсором (`first`, `previous`, `next`, `pending`, `labels`, `status`) и сохранением фокуса |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Серверно-нейтральные хелперы точного форматирования десятичных чисел и сумм в монетах (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Серверно-нейтральная фабрика монитора обновлений без React и MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Горизонтальная лента элементов с CSS scroll-snap, адаптивным `itemWidth` и реагирующими на наведение стрелками прокрутки |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Локализованный чип статуса обратного отсчёта с переходами `later` → `soon` → `urgent` → `overdue` и всплывающей подсказкой `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Сворачиваемый слот размещения в режимах `tile`/`banner`/`compact` с состоянием загрузки, сохраняющим геометрию макета |
| `useAccordion` | `@omnitron-dev/prism/components` | Хелпер управляемого и неуправляемого состояния аккордеона |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Императивный триггер предохранителя (error boundary) и хелперы разбора кадров стека |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Плагин спойлеров для Markdown и хелперы конвертации HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Настраиваемые примитивы и расширения панели инструментов TipTap |

## Выборочный импорт компонентов {#opt-in-component-imports}

Console импортирует свои компоненты через выделенные точки входа пакета. Каждая точка входа в опубликованной сборке содержит как JavaScript, так и объявления типов, поэтому приложения могут использовать навигацию, уведомления обратной связи и таблицы данных без загрузки карт или текстовых редакторов.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Независимо можно импортировать следующие группы компонентов:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (а также выделенные подпути таблиц стилей `*/styles.css` для `content-renderer`, `knowledge-graph`, `map`, `research` и `research-editor`).

Используйте `@omnitron-dev/prism/core` (или `@omnitron-dev/prism/core/ltr` для приложений с фиксированным направлением текста слева направо без `stylis-plugin-rtl`) для `PrismProvider` и его базовых хуков, `@omnitron-dev/prism/ui` — для лёгких примитивов MUI v9 и `PrismDatePicker`, `@omnitron-dev/prism/layouts` — для композиции макетов, `@omnitron-dev/prism/state` — для хранилищ состояния, `@omnitron-dev/prism/netron` — для RPC и гардов аутентификации, а серверно-нейтральные `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` — когда необходимо исключить зависимости клиентского UI. Корневой индексный модуль (barrel) сохраняет совместимость, однако выборочный импорт даёт приложению-потребителю более строгий контроль над графом зависимостей.

## Смотрите также {#see-also}

- [Блоки](./blocks.md) — полностраничные композиции, собранные из компонентов
- [Макеты](./layouts.md) — компоненты оболочки
- [Формы](./forms.md) — `<Field>` и формы на основе схем
- [Каталог хуков](./hooks-catalog.md) — все 55 React-хуков
- [Тема](./theme.md) — цвета, типографика, тёмная тема
