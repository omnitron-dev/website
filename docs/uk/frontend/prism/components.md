---
sidebar_position: 2
id: "uk/frontend/prism/components"
slug: "/uk/docs/frontend/prism/components"
title: "Каталог компонентів"
description: "Довідник віджетів у Prism за окремими компонентами."
locale: "uk"
canonicalId: "frontend/prism/components"
canonicalSha256: "5bbfee8e7783f50d"
---

# Каталог компонентів {#components-catalog}

Оберіть завдання, спробуйте приклад і відкрийте **Вихідний код**, щоб переглянути TypeScript.
Довідник залишається доступним навіть із вимкненим JavaScript.

| Завдання | Перейти до |
| --- | --- |
| Пояснити помилку або показати перебіг виконання | [Стан і зворотний зв'язок](#status--feedback) |
| Запропонувати перезавантаження без втрати чернетки | [Сповіщення про оновлення](#update-notices) |
| Відобразити записи | [Відображення даних](#data-display) |
| Переходити між екранами | [Навігація](#navigation) |
| Зібрати введені дані | [Форми](#input--form) |
| Організувати розташування елементів на сторінці | [Утиліти розмітки](#layout--utility) або [макети сторінок](./layouts.md) |
| Зібрати робочий простір для документів | [Макет документа](#doclayout) або [робочі простори досліджень](./research.md) |

Використовуйте [блоки](./blocks.md) для готових секцій екрана.
Перед інтеграцією компонента перевірте [імпорти](#per-component-subpaths) та [поведінку клавіатури](#accessibility--across-the-catalog).

## Стан і зворотний зв'язок {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Цей приклад запускається у валідному стані. Натисніть **Показати помилку валідації**, щоб переглянути
`FormAlert`; це повідомлення стосується лише цього прикладу.

<PrismExample example="alert" hydrate="visible" locale="uk" />

```tsx
import { Alert, FormAlert } from '@omnitron-dev/prism';

<Alert severity="warning" title="Storage low">
  90% of the bucket quota is in use.
</Alert>

<FormAlert title="Invalid email">
  Please enter a valid email address.
</FormAlert>
```

| Властивість | Тип | За замовчуванням | Примітки |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Визначає іконку та колір |
| `title` | `ReactNode` | — | Жирний початковий рядок |
| `onClose` | `() => void` | — | Відображає кнопку закриття |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Візуальна виразність |
| `icon` | `ReactNode \| false` | (визначається автоматично) | Перевизначення (або `false`, щоб приховати) |
| `closable` | `boolean` | `false` | Показати кнопку закриття |

**`<FormAlert>`** — це канонічний елемент для **вбудованих** помилок
форми — toast/snackbar призначено для тимчасових фонових подій.
За замовчуванням використовується `severity="error"`; передавайте
повідомлення як **дочірні елементи** (властивості `error` немає).
Використовуйте разом із `react-hook-form`:

```tsx
const { formState, register } = useForm();

<form>
  {formState.errors.root && (
    <FormAlert>{formState.errors.root.message}</FormAlert>
  )}
  <input {...register('email')} />
</form>
```

### Сповіщення про оновлення {#update-notices}

Зберігайте редактор змонтованим, коли надходить нова збірка. Створюйте один
монітор на застосунок і рендерте його сповіщення над маршрутизатором. Функція
зчитування належить вашому застосунку. У цьому прикладі сервер публікує
`{ "version": "…" }` за адресою `/build.json`, а HTML містить відповідний тег
`<meta name="build">`.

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

Наведена вище функція зчитування лише порівнює ідентифікатори збірок. Для технічного
обслуговування використовуйте довірену кінцеву точку стану, яка явно дозволяє або
завершує блокування. Перш ніж вмикати блокувальну реакцію, визначте, як
відображати кожен стан.

| Знімок стану | Що бачить користувач | Коли змінюється |
| --- | --- | --- |
| `current` | Жодного сповіщення | Також початковий знімок на сервері до першого зчитування. |
| `scheduled` | Неблокувальне оголошення | Необов'язкове поле `checkAt` у мілісекундах епохи запитує повторне зчитування. Досягнення цього часу не може запустити блокування. |
| `holding` | Модальне вікно з обов'язковим `title` | Підтверджений стан або виклик `updates.hold(data)` після автентифікованої відмови через технічне обслуговування. |
| `unconfirmed` | Блокувальне сповіщення залишається відкритим | Зчитування не вдалося або з'єднання було втрачено під час блокування. Запропонуйте `updates.refresh()`. |
| `available` / `load-error` | Неблокувальне сповіщення з наданою вами дією | Інша збірка або помилка попереднього завантаження Vite. Сама по собі помилка ресурсу не може довести наявність оновлення. |

`useUpdateMonitor` запускає та звільняє спостерігач разом зі своїм компонентом.
Інтервали за замовчуванням становлять 60 секунд у звичайному режимі та 5 секунд
під час блокування. Час очікування зчитування спливає через 5 секунд. Приховані або
офлайн-вкладки припиняють опитування й виконують повторну перевірку після повернення.
Саме лише невдале зчитування не може зняти блокування. Залишайте форму змонтованою
під модальним вікном. Натискання Escape і кліки по фону не можуть його закрити.
Монітор ніколи не перезавантажує вкладку й не повторює операцію користувача.
Див., як [Console обробляє невдалий маршрут](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` також експортує `<NotificationCenter>` —
доступний з клавіатури діалог сповіщень, який використовується в Console та спільних
робочих просторах досліджень. Відкриття діалогу ніколи не позначає елементи прочитаними
автоматично; хост передає авторизовані, розбиті на сторінки `items: NotificationCenterItem[]`,
`unreadCount`, стан фільтра `unreadOnly`, колбеки `onOpenItem`, `onMarkRead` і
необов'язковий `onMarkAllRead`.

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

<PrismExample example="snackbar" hydrate="visible" locale="uk" />

Тимчасові глобальні сповіщення. `<PrismProvider>` **не** монтує хост snackbar
автоматично — обгорніть ваш застосунок у `<SnackbarProvider>` (з
`@omnitron-dev/prism/components/snackbar` або `@omnitron-dev/prism`), перш ніж
викликати `useSnackbar()`:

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

| Властивість | Тип | За замовчуванням |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (мс) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` також надає скорочені методи `success` / `error` / `warning` /
`info` / `close`. Налаштуйте `defaultDuration`, `defaultPosition`,
`maxSnackbars` і `sx` у `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="uk" />

`<ConfirmDialog>` є керованим компонентом — передайте `open` /
`onClose` / `onConfirm` (хука `useConfirmDialog` немає):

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

`onConfirm` може бути асинхронним — передайте `loading`, щоб показувати
індикатор завантаження, доки проміс не виконається. Також експортується
попередньо налаштований `<DeleteDialog>`.

Для тривалих операційних перевірок, де заголовок і кнопки рішень мають
залишатися видимими під час прокручування доказів, `@omnitron-dev/prism/components/confirm-dialog`
також експортує `<ReviewDialog>`:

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

Не передавайте `onClose`, доки перевірку не можна безпечно закрити; після
закриття фокус повертається до тригера через `useOverlayFocusReturn`.

### `<Tooltip>` {#tooltip}

<PrismExample example="tooltip" hydrate="visible" locale="uk" />

```tsx
import { Tooltip } from '@omnitron-dev/prism';

<Tooltip title="Restart this app" placement="top">
  <IconButton onClick={restart}>
    <RefreshIcon />
  </IconButton>
</Tooltip>
```

Стандартна підказка MUI з інтеграцією теми Prism. Обгортайте один
дочірній елемент (не фрагмент).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="uk" />

Панель завантаження на всю область перегляду — типове використання як запасний UI для Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Передайте `portal`, щоб рендерити через портал, або перевизначте
індикатор прогресу за допомогою `slots.progress` / `slotProps.progress`.
Також експортуються `SplashScreen` (брендований повноекранний) і
`Spinner` (вбудований).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="uk" />

Анімований заповнювач під час завантаження даних.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` обгортає компонент Skeleton з MUI (`variant`: `text` /
`circular` / `rectangular`). Для складених заповнювачів використовуйте
спеціальні експорти `<CardSkeleton>` і `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="uk" />

Зрозуміла картка порожнього стану. Використовуйте її в кожному списку, який може бути порожнім.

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

`illustration` та `icon` приймають `ReactNode` (вбудованих
іменованих ілюстрацій немає). `icon` рендериться всередині круглої
кольорової обгортки; `illustration` рендериться як є.
`SearchEmptyContent` і `LoadingEmptyContent` — це попередньо налаштовані
варіанти.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="uk" />

`fallback` отримує один об'єкт `FallbackProps`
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

Перехоплює синхронні помилки рендерингу. Не перехоплює асинхронні помилки та
помилки в обробниках подій — вони проходять через глобальні обробники помилок вікна.
Не передавайте `fallback`, щоб використовувати вбудований екран помилки (із деталями
стеку в режимі розробки).

Розміщуйте межу маршруту навколо виходу (`outlet`) і тримайте постійні редактори
поза нею. Якщо нове значення `resetKeys` спричиняє збій, межа показує
запасний UI один раз. Наступна зміна ключів скидає вже
видимий запасний UI. Це запобігає повторним спробам завантажити невдалий
маршрут під час того самого оновлення.

### `<LinearProgress>` / `<CircularProgress>` / `<ProgressBar>` / `<CountdownRing>` {#linearprogress--circularprogress--progressbar--countdownring}

<PrismExample example="progress" hydrate="visible" locale="uk" />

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

Лінійний і круговий варіанти; детермінований та недетермінований
режими. (Єдиного експорту `<Progress>` немає — обирайте
конкретний компонент.)

`CountdownRing` веде зворотний відлік до **кінцевого терміну** (`Date` або
рядок ISO), а не протягом заданої тривалості: він переживає повторне монтування
та переведення вкладки у фон — обидва випадки, у яких таймер тривалості працює
некоректно. `totalMs` є лише знаменником для заповненої частки — якщо його
не передавати, кільце починає заповненим повністю. Воно перемикається на
`warningColor` нижче `warningThresholdMs` і на `expiredColor` після спливу терміну.

## Відображення даних {#data-display}

### `<Card>` {#card}

<PrismExample example="card" hydrate="visible" locale="uk" />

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

`StatCard` приймає `label` та `value` (обидва обов’язкові), а також `change` (відсоткове значення, що відображається з напрямком зміни), `icon`, `color`, `subtitle` та `loading`. Компонент розширює `Omit<CardProps, 'children'>`, тому `title` є коректним пропом — успадкованим від `Card`, — але це *заголовок картки*, а не показник статистики. Плитка, якій передали `title` і `total`, відрендерить заголовок із порожньою статистикою під ним, тому неправильна пара на перший погляд не виглядає зламаною.

| Проп | Тип | Типово | Примітки |
| ---- | ---- | ------ | -------- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Візуальна виразність |
| `title` | `ReactNode` | — | Заголовок у шапці картки |
| `subheader` | `ReactNode` | — | Підзаголовок у шапці картки |
| `headerAction` | `ReactNode` | — | Слот у правому верхньому куті шапки |
| `actions` | `ReactNode` | — | Рядок дій у нижній частині |
| `disablePadding` | `boolean` | `false` | Вимкнути внутрішні відступи вмісту |

Card розширює `Card` з MUI, тому пропи MUI (`onClick`, `elevation`, `sx`, …) передаються далі. Також експортуються `CardSection` і `StatCard`. Картки зазвичай розміщують у `<Grid>` — сам `<Card>` не керує компонуванням.

### `<Avatar>` {#avatar}

<PrismExample example="avatar" hydrate="visible" locale="uk" />

```tsx
import { Avatar, CustomAvatarGroup } from '@omnitron-dev/prism';

<Avatar src={user.avatarUrl} name={user.name} size="md" />
<Avatar name="Alice" online />
<CustomAvatarGroup
  max={3}
  avatars={team.map(u => ({ name: u.name, src: u.avatarUrl }))}
/>
```

| Проп | Тип | Типово | Примітки |
| ---- | ---- | ------ | -------- |
| `src` | `string` | — | URL зображення; резервний варіант — ініціали |
| `name` | `string` | — | Використовується для ініціалів і тексту `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Індикатор статусу у вигляді крапки |
| `badge` | `ReactNode` | — | Кутовий бейдж (наприклад, лічильник) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Резервне відображення є **детермінованим** — одне й те саме ім’я завжди дає однаковий колір та ініціали, тож користувачів можна візуально розрізняти навіть без фотографій.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="uk" />

`<Badge>` є обгорткою над Badge з MUI (використовуйте `badgeContent` / `variant="dot"`). Для накладання лічильника зручнішим є допоміжний компонент `<CountBadge>` (з `count` / `max`), а `<StatusDot>` рендерить окрему крапку статусу:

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

`max` обмежує відображуване значення суфіксом `+` (`99+`); `variant="dot"` показує кольорову крапку без числа.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="uk" />

Низькорівнева таблиця. Для більшості таблиць у застосунках краще використовувати [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) або `<AdminDataTable>` (реекспортується з `components/admin-filters`), які додають фільтрацію, сортування, пагінацію та дії для рядків.

`<Table>` керується конфігурацією — передайте `columns` + `data` (це не композиція в стилі MUI з `<TableRow>` / `<TableCell>`):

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

Починаючи з Prism 0.4.13, встановлюйте `rowHeader: true` для стовпця, який ідентифікує кожен запис. Його комірки стають нативними заголовками рядків, тож екранний зчитувач може визначити запис під час читання значення в іншому стовпці. Компонент також підтримує пропи `selectable`, `sortable`, `paginated` та `loading` (див. `TableProps`). І `Table`, і `AdminDataTable` використовують обмежений `TableViewport`, на який можна перевести фокус з клавіатури, з локалізованим `scrollLabel`. Пагінація залишається за межами області прокручування й адаптується до ширини контейнера; `maxHeight` обмежує висоту рядків. Фіксовані комірки заголовка використовують непрозору поверхню теми. Рядки з `onRowClick` приймають Enter і Space, коли фокус перебуває безпосередньо на рядку; події клавіатури від вкладених елементів керування зберігають свою початкову поведінку.

Використовуйте `TableColumn.minWidth` або `sx` таблиці, щоб стовпці залишалися читабельними. `AdminDataTable` приймає `minWidth` для всієї таблиці та `ColumnDef.minWidth` для окремих стовпців. Для складеної таблиці MUI використовуйте той самий viewport безпосередньо:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Тримайте пагінацію за межами `TableViewport`. Він забезпечує область прокручування, а не дані рядків, сортування чи другу реалізацію пагінації.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="uk" />

Обгортка над ApexCharts зі стандартними налаштуваннями, що враховують тему.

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

`useChart` об’єднує ваші перевизначення зі стандартними налаштуваннями теми Prism (кольори, лінії сітки, підказки, шрифти). Завжди використовуйте його замість передачі необроблених параметрів ApexCharts — це зберігає узгодженість оформлення.

Окрема точка входу `components/chart` не дає діаграмам потрапляти до основного barrel-файлу компонентів застосунку. Бібліотека побудови графіків завантажується ліниво. Числові значення висоти резервують місце під графік під час завантаження; обгортка може стискатися всередині робочих областей flex/grid. Підказки та легенди успадковують активну тему, включно з користувацькими префіксами CSS-змінних. `prefers-reduced-motion` вимикає анімації, навіть якщо код виклику їх увімкнув.

Для операційних часових рядів використовуйте прямі лінії, явні одиниці вимірювання та мітки локального часу або UTC. `{ x, y: null }` позначає пропущені вимірювання; не підставляйте нулі й не з’єднуйте довгі прогалини. Надайте доступну назву (`role="img"`, `aria-label`) і табличну альтернативу, коли важливі точні значення. Елементи керування вибором мають бути звичайними кнопками за межами зображення, доступними з клавіатури. `ChartLegends` переносить довгі підписи.

Підтримувані значення `type`: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (Типу `column` немає — використовуйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="uk" />

Слайди передаються як **дочірні елементи** (а не через проп-масив `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Проп | Тип | Типово |
| ---- | ---- | ------ |
| `children` | `ReactNode` (слайди) | — |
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

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="uk" />

Керуйте станом відкриття та індексом за допомогою `useLightbox`, а потім розгорніть `getLightboxProps()` у `<Lightbox>` (який приймає масив `slides`). Пропа `controller` немає:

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

Навігація з клавіатури (стрілки, Esc), керування масштабом, мініатюри, лічильник, опційні кнопки завантаження та поширення.

### Вибір точки на мапі {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="uk" />

Оберіть точку на локальному шарі GeoJSON, перемістіть мапу або очистьте вибір. Приклад працює з вбудованим воркером мапи та власними даними.

### `<Image>` {#image}

<PrismExample example="image" hydrate="visible" locale="uk" />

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

Додає: контейнер зі співвідношенням сторін через `ratio` (без зміщення макета), резервний вміст у разі помилки (URL у `fallbackSrc` або `ReactNode` у `fallback`), типове ліниве завантаження (вимикається через `disableLazy`) та опційний `placeholder` під час завантаження. (Назва пропа — `ratio`, а не `aspectRatio`.)

### `<TagCloud>` {#tagcloud}

<PrismExample example="tags" hydrate="visible" locale="uk" />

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

Кожен тег має вигляд `{ id, name, slug, postCount, … }`; хмара масштабує теги пропорційно до `postCount`. `variant="list"` натомість рендерить ранжований список. `onTagClick` отримує повний об’єкт тегу.

## Навігація {#navigation}

### `<Breadcrumbs>` {#breadcrumbs}

<PrismExample example="breadcrumbs" hydrate="visible" locale="uk" />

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

| Властивість | Тип | За замовчуванням | Примітки |
| ----------- | --- | ---------------- | -------- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Ланцюжок навігаційних крихт |
| `heading` | `string` | — | Заголовок сторінки над навігаційним ланцюжком |
| `activeLast` | `boolean` | `false` | Залишити останній елемент клікабельним |
| `backHref` | `string` | — | Показує стрілку «назад» перед заголовком |
| `action` | `ReactNode` | — | Слот для дій праворуч |
| `linkComponent` | `ElementType` | — | Компонент `Link` маршрутизатора для клієнтської навігації |

Передайте `linkComponent` (наприклад, `Link` із react-router), щоб посилання навігаційного ланцюжка працювали на стороні клієнта. Для батьківських елементів задайте реальні адреси призначення, а поточну сторінку залиште без `href`. Поточна сторінка оголошується за допомогою `aria-current="page"`. Цей сайт містить виправлення Prism, яке зберігає читабельність обох рівнів у активній темі ще до гідратації.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="uk" />

Випадне меню. Поєднується з `<IconButton>` або будь-яким іншим тригером:

`<Menu>` керується конфігурацією — передайте `items` (масив `MenuItemDef[]`) і керуйте станом відкриття та прив'язки за допомогою хука `useMenu`. Дочірніх компонентів `<MenuItem>` / `<MenuDivider>` немає:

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

Структура елемента: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Для контекстних меню правого кліку також експортується варіант `<ContextMenu>`.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="uk" />

Багатоколонкове випадне меню для сайтів із глибокою навігацією. Воно керується конфігурацією — передайте масив `data` (дочірнього компонента `<MegaMenuColumn>` немає). Використовуйте `MegaMenu` (автоматичний режим) або явні варіанти `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

<PrismExample example="nav-card" hydrate="visible" locale="uk" />

Компактні картки для навігаційних вузлів. `<NavCard>` виконує перехід через `to` + `linkComponent` (а не `href`); `icon` має тип `ReactNode`. `<NavCardGrid>` автоматично переносить рядки на основі `minTileWidth` (а не фіксованої кількості `columns`):

```tsx
import { Link as RouterLink } from 'react-router-dom';

<NavCardGrid minTileWidth={260} gap={3}>
  <NavCard title="Apps"     to="/apps"     linkComponent={RouterLink} icon={<BoxIcon />}  description="Manage applications" />
  <NavCard title="Infra"    to="/infra"    linkComponent={RouterLink} icon={<GridIcon />} description="Containers + services" />
  <NavCard title="Settings" to="/settings" linkComponent={RouterLink} icon={<CogIcon />}  description="Per-user preferences" />
</NavCardGrid>
```

### `<NavSection>` {#navsection}

<PrismExample example="nav-section" hydrate="visible" locale="uk" />

Конструктор навігації бічної панелі. `<DashboardLayout>` використовує його всередині; ви можете застосовувати його окремо:

Керується властивістю `data` — масивом секцій, кожна з яких має необов'язковий `subheader` і масив `items` (активний стан визначається автоматично з маршрутизатора):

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` — явні варіанти компонування.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="uk" />

Індикатор завантаження у верхній частині сторінки — показується під час переходів між маршрутами. Передайте йому поточний `pathname` (і за потреби `search`) із маршрутизатора; індикатор завершує роботу, коли ці значення змінюються:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (за замовчуванням 100 мс) запобігає мерехтінню під час швидких переходів.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="uk" />

`<Stepper>` керується конфігурацією — передайте масив `steps` (окремого компонента `<Step>` немає):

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

За замовчуванням горизонтальний; передайте `orientation="vertical"` для бокового крокового індикатора. `StepperActions` + `useStepper` забезпечують логіку переходу вперед/назад/скидання.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="uk" />

Окремого компонента `<Tab>` немає. Передайте або масив `tabs` з об'єктів `{ value, label, content }`, або скомпонуйте дочірні `<TabPanel>` — `<Tabs>` побудує панель вкладок із `value` / `label` кожної панелі та відобразить активну. `onChange` отримує нове значення безпосередньо.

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

Хук `useTabs` керує станом активного значення, коли воно потрібне поза межами компонента.

Некеровані вкладки вибирають доступний елемент. Якщо всі елементи вимкнені, активної панелі немає. Для попереднього перегляду лише для читання або подання, яке очікує на гідратацію, зберігайте вибір у керованому стані через `value` та `onChange`. Вибраний вміст залишається доступним для читання, тоді як `disabled` блокує взаємодію; подальше ввімкнення вкладок зберігає цей вибір.

Для окремих вкладок із можливістю закриття встановіть `closable: true` на кожному елементі та передайте `onClose(value)`. Іконка закриття є частиною відповідної вкладки, а клавіша **Delete** ініціює запит на закриття, коли вкладка має фокус. Натискання кнопки закриття не робить неактивну вкладку вибраною. `closeDisabled` призупиняє можливість закриття, залишаючи доступним вибір; `closeLabel` задає локалізовану доступну назву. Ті самі параметри працюють для дочірніх `TabPanel`. Закриття є запитом: сторона, що викликає, відповідає за підтвердження й видалення, а в керованому режимі — також за вибір. Після видалення фокус переміщується на наступну доступну вкладку або на попередню, якщо закрито останню. Коли всі вкладки видалено, сторона, що викликає, має перенести фокус на елемент створення нової вкладки або іншу логічну наступну дію. За замовчуванням вкладки не мають кнопки закриття.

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

<PrismExample example="scroll-spy" hydrate="visible" locale="uk" />

Обгорніть вміст у `<ScrollSpyProvider>`, позначте кожну відстежувану область за допомогою `<ScrollSpySection id="…">` та зчитуйте видиму в області перегляду секцію з хука `useScrollSpy()` (`activeId`) для керування власною навігацією. Універсального віджета навігації `<ScrollSpy items={…}>` немає:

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

Відстежує, яка секція перебуває в полі зору, через `activeId`. Використовується на сторінках документації.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="uk" />

Прокручує вікно вгору щоразу при зміні маршруту — передайте поточний `pathname` з маршрутизатора:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Це скидає прокрутку під час навігації — це не плаваюча кнопка «догори». Для неї дивіться хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="uk" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кросбраузерна стилізація нативної прокрутки. За точного вказівника (fine pointer) повзунок у стані спокою прозорий і з'являється при наведенні на контейнер або отриманні фокуса клавіатурою всередині. Зміна видимості не впливає на розмір області прокрутки. Сенсорне введення та режим примусових кольорів (forced-colors) зберігають нативні елементи керування помітними.

`autoHide` за замовчуванням має значення `true`; встановіть `autoHide={false}` для постійно видимого повзунка. `hideScrollbar` усе одно явно приховує смугу прокрутки, зберігаючи можливість прокручування. Спільний базовий CSS забезпечує таку саму поведінку для вкладених областей із переповненням.

## Введення та форми {#input--form}

### `Field` (простір імен: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="uk" />

`Field` — це **простір імен** полів введення, інтегрованих із react-hook-form:
ви використовуєте `<Field.Text>`, `<Field.Select>`, `<Field.Number>` тощо,
а не єдиний поліморфний елемент `<Field>`. Кожне поле зчитує дані з
навколишнього `FormProvider` із react-hook-form за допомогою `name`:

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

Доступні компоненти включають `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` та інші.

Кожне текстове поле розширює пропси MUI `TextField`, а також додає:

| Пропс | Тип | Примітки |
| ---- | ---- | ----- |
| `name` | `string` | Зіставляється з полем react-hook-form (обов'язково) |
| `rules` | `RegisterOptions` | Правила валідації react-hook-form для конкретного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Успадковано від MUI `TextField` |

Якщо ви обгортаєте форму в [`<SchemaProvider>`](./forms.md), повідомлення
схеми Zod передаються в поля (з урахуванням i18n); `rules`
перевизначає їх для окремого поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="uk" />

Невеликий чип статусу або категорії (не HTML-елемент форми `<label>`). Використовуйте
`color` + `variant` для індикаторів статусу; `StatusLabel` і
`BooleanLabel` є готовими пресетами:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Ізольована точка входу — `@omnitron-dev/prism/components/label`. Варіанти:
`soft` (за замовчуванням), `filled`, `outlined` та `inverted`. Кольорові м'які мітки
обчислюють контраст відносно свого напівпрозорого заповнення, накладеного на поверхню
`paper` теми, а не лише відносно кольору `paper`. Вони вибирають тон із контрастністю
щонайменше 4.5:1 для дрібного тексту, за потреби використовуючи розширену тональну шкалу Prism.
Це також обробляє пресети з інвертованими тональними ролями для темної теми. Інвертовані
мітки використовують для порівняння свою білу поверхню.

Кольори залишаються прив'язаними до CSS-змінних теми та власного префікса. Звичайні палітри MUI
без відповідного тону або брендові кольори, які може обчислити лише браузер,
повертаються до семантичного тексту. `sx` може перевизначати відображення;
змінюючи колір поверхні або тексту, перевіряйте отриману контрастність. Поряд із
кольором залишайте текстове позначення стану та використовуйте розбірливі розміри тексту в масштабованих
візуалізаціях.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="uk" />

Поле пошуку із затримкою введення (debounce) та кнопкою очищення:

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

Коли `debounce > 0`, `onChange` спрацьовує через відповідну кількість мс після того, як
користувач припиняє друкувати (він отримує вихідний рядок) — це позбавляє вас потреби
підключати `useDebounce` у кожному місці виклику. Кнопка очищення вже
вбудована. `aria-label` задає назву поля введення незалежно від його плейсхолдера;
`clearTooltip` задає назву кнопки очищення.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="uk" />

`<DateRangePicker>` — це діалогове вікно, кероване хуком
`useDateRangePicker`: розгорніть на нього повернені хуком пропси
(дати є значеннями Day.js):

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

`variant` має значення `'input'` (за замовчуванням) або `'calendar'`; передайте
`translations` для локалізації діалогового вікна. Також експортується
`<DateRangeInput>` (вбудована форма з двох полів).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="uk" />

Для введення тривалості (TTL, тайм-аути). Значення задається
**у секундах** (`null` = постійно / безстроково):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` отримує `number | null` (секунди). Передайте `labels`,
щоб локалізувати назви одиниць виміру.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="uk" />

Випадаючий список країн за стандартом ISO 3166 із прапорами та пошуком. Він
**не містить вбудованих ресурсів** — споживач передає список `options` (і
за потреби функцію `getFlagSrc`); Prism не додає до бандлу жодних даних про
країни:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значення та подія зміни — це код ISO 3166-1 alpha-2 у нижньому регістрі.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="uk" />

Текстовий редактор форматованого тексту на основі TipTap і рендерер лише для читання. Пропс
`toolbar` приймає **пресет** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) або явну конфігурацію
`{ items: [...] }` — не простий масив:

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

Зміни передаються синхронно під час транзакції редактора; затримуйте (debounce) ресурсомістке збереження або попередній перегляд на боці хоста, а не авторитетну чернетку.

Формат зберігання — JSON-документ TipTap: переносимий між режимами
редагування та перегляду, придатний для повнотекстового пошуку й безпечніший за чистий HTML.
(Експорт рендерера називається `TipTapRenderer` — зверніть увагу на велику літеру T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="uk" />

Використовуйте окрему точку входу для відображення збережених документів TipTap, Markdown або HTML. Імпортуйте таблицю стилів один раз у точці входу застосунку, якщо вміст містить підсвічений код. Рендерер вибирає формат на основі отриманого вмісту.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Пропси: `content`, `compact`, `className`, `sx`,
`markdownComponents` та `routerLinkComponent` (передайте
`Link` із підтримкою маршрутизатора, щоб внутрішні посилання залишалися клієнтськими).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="uk" />

Палітра команд у стилі `Cmd+K`. Вона самостійно керує станом відкриття через
`triggerKey` (за замовчуванням `'k'` + клавіша-модифікатор платформи) — просто передайте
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

Кожна дія має вигляд `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Нечіткий пошук за `title` + `keywords`; стрілки + Enter;
Esc закриває. Передайте `open` / `onOpenChange` для
керованого режиму.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="uk" />

Панель фільтрів над адміністративними таблицями — типи фільтрів `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`.
Стан централізований: оголосіть `filters` (`FilterConfig[]`),
зберігайте єдиний об'єкт `values` і оновлюйте його через
один обробник `onChange`:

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

Кожен фільтр має вигляд `{ key, type, label, options?, … }`. Модуль
також експортує `AdminDataTable`, `StatusChip` і `AmountCell` для
інтерфейсів адміністративних таблиць. (Немає експорту `<AdminFilters>` і
вбудованого збереження як подання.) Елементи керування переносяться в межах доступної ширини. Фільтр `search`
розширюється, щоб зайняти вільний простір; елементи вибору та діапазонів стискаються, перш ніж
вийти за межі контейнера. Використовуйте одне поле пошуку із затримкою введення (debounce) на панель інструментів.

Діапазони дат зберігають `<key>From` і `<key>To`; числові діапазони зберігають `<key>Min` і
`<key>Max`. Оновлення діапазону дат передає обидві межі в одному `onChange`, зберігаючи
інші значення фільтрів. Частковий діапазон, включно з числовим нулем, вважається активним
і може бути скинутий. `onReset` дозволяє хосту відновити власні значення за замовчуванням.

## Макет та утиліти {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="uk" />

Бічна панель — зліва, справа, зверху, знизу:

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

Використовуйте `width` для лівої/правої прив'язки та `height` для верхньої/нижньої
(пропса-пресета `size` немає). Варіанти через пропс `variant`:
- `temporary` (за замовчуванням) — накладається поверх, закривається при натисканні на фон
- `persistent` — зсуває вміст
- `permanent` — видима постійно

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="uk" />

Обгортка вмісту з вертикальним стеком (послідовний інтервал `gap` між секціями,
опціональний `fill`). Вона **не** рендерить заголовок або
навігаційний ланцюжок — скомпонуйте `<Breadcrumbs>` + заголовок над нею або використайте
макет. Для навігаційних ланцюжків використовуйте окремий компонент `<Breadcrumbs>`
(вище):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="uk" />

Використовуйте `DocSidebar` для сторінок і `DocSectionNav` для заголовків у межах поточної
сторінки. Призначте кожній сторінці стабільний ID та `href`, щоб її можна було відкрити в іншій вкладці.
Передайте ID поточної сторінки як `activeId`. Для розділу, який лише групує теми,
вкажіть його `children` і не задавайте `href`.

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

#### Відновлення поточної сторінки перед активацією {#sidebar-position}

У статичному макеті Lumen `DocSidebar` автоматично реєструє ініціалізатор для
поточної сторінки. Власний індекс може використовувати таку саму поведінку.
Розмістіть його корінь **всередині** прокручуваного `nav` або `aside`. Використовуйте стабільний
заголовок та ID першого елемента на сервері й на клієнті.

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

Lumen збирає по одному ініціалізатору на документ. Він поважає фокус клавіатури,
фрагментні посилання в межах бічної панелі та ручне прокручування читачем.
Серверний хук повертає порожній об'єкт без рендерера-збирача або коли
вимкнений. Якщо скрипти вимкнено, поточне посилання залишається позначеним і придатним для використання.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="uk" />

`<Accordion>` налаштовується через конфігурацію — передайте масив `items` (дочірнього
компонента `<Accordion.Item>` немає). За замовчуванням відкрита лише одна панель; передайте
`multiple`, щоб дозволити відкриття кількох панелей одночасно:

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

Формат елемента: `{ id, title, subtitle?, content, icon?, disabled? }`.
Також експортується зручна обгортка `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="uk" />

Модуль `animate` експортує `AnimateBorder` — `Box` з
анімованою градієнтною рамкою — та `MotionLazy`, провайдер, який
ліниво завантажує можливості framer-motion (універсальної обгортки появи
`<Animate type="fade-up">` немає):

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

<PrismExample example="svg" hydrate="visible" locale="uk" />

Вбудовує SVG і застосовує колір через CSS-маску (за замовчуванням використовує
`currentColor` — передайте будь-який CSS-колір, наприклад токен теми
через `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Дозволяє тонувати іконки без експорту окремих копій для кожного кольору.

### Панель налаштувань — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="uk" />

Вбудована в застосунок панель налаштувань (режим теми, макет, колірна схема).
Обгорніть застосунок у `<SettingsProvider>`, змонтуйте `<SettingsDrawer>`
один раз і відкривайте його через хук `useSettingsDrawer` — єдиного
компонента `<Settings>` із пропсами `open`/`onClose` немає:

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

Стан підтримується сховищем налаштувань Prism (`useSettingsStore`
з `@omnitron-dev/prism/state`) і зберігається в localStorage.

### Журнал змін — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="uk" />

Рендерить стрічку змін (єдиного компонента `<Changelog>`
немає — скомпонуйте `<ChangelogTimeline>` із дочірніх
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

## Доступність — у всьому каталозі {#accessibility--across-the-catalog}

Кожен інтерактивний компонент:

- **Керування фокусом** — `useFocusTrap` у модальних вікнах і бічних панелях,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) при закритті.
- **Навігація з клавіатури** — повноцінна підтримка для меню, вкладок,
  покрокових індикаторів (stepper), палітри команд і лайтбокса.
- **Ролі ARIA** — коректні атрибути `role` / `aria-*`.
- **Текст для зчитувачів екрана** — допоміжний стиль `srOnly`, `SkipLink` та
  `announceToScreenReader` (`@omnitron-dev/prism/core`) для кнопок лише з іконкою
  та індикаторів стану.
- **Зменшений рух** — анімації враховують `prefers-reduced-motion`.

Кнопки, поля введення та випадаючі списки успадковують основу доступності MUI v9,
яка відповідає стандарту WCAG 2.1 AA з коробки.

## Рефи (React 19) {#refs-react-19}

Кожен компонент Prism надає доступ до свого базового DOM-елемента через
стандартний пропс `ref`. React 19 передає `ref` безпосередньо через пропси
— **немає обгортки `forwardRef`**, крізь яку потрібно прокидати посилання,
і в місцях виклику споживачам також не потрібен `React.forwardRef`.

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

Компоненти, які надають імперативний хендл (imperative handle), приєднують тип
хендла через поле `ref?: Ref<HandleType>` у своєму інтерфейсі пропсів
— ідентична ергономіка в місці виклику, жодного шаблонного коду з `useImperativeHandle`
на боці споживача.

## Властивості слотів MUI v9 {#mui-v9-slot-props}

Для компонентів зі слотами (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) prism повторно експортує API `slotProps` із MUI v9.
Застарілі форми `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
усе ще працюють для зворотної сумісності, але в режимі розробки MUI v9 виводять
попередження про застарілість — переходьте на `slotProps={{ input: { … } }}`
тощо під час оновлення кожного місця використання.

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

Така сама міграція стосується Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`) та Autocomplete
(`componentsProps` → `slotProps`).

## Імпорти компонентів {#per-component-subpaths}

Використовуйте спільний файл експорту (barrel) компонентів для наведених нижче елементів керування. В [індексі пакетів](../../reference/api-index.mdx) перелічено окремі точки входу для більших функцій, як-от мапа та дослідницький редактор.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Інші експорти {#also-exported}

Ці компоненти експортуються з `@omnitron-dev/prism/components` і не мали тут
окремого опису. Вони наведені зі своїми реальними сигнатурами замість вигаданих прикладів —
бракувало лише згадки про те, що вони існують.

### Списки та макет {#lists-and-layout}

| Компонент | Сигнатура | Опис |
| --------- | --------- | ---- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Віконний список поверх `@tanstack/react-virtual`. Вимірює рядки під час їх монтування, тому **змінна висота працює коректно**, а рядок може розгортатися без порушення прокручування. `getKey` має бути стабільним — саме він зберігається під час зміни порядку. Вказуйте `maxHeight`, коли батьківський контейнер не обмежений за висотою, наприклад усередині Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Обгортає кожен прямий дочірній елемент у комірку сітки |
| `ContentRoot` | стилізований `div` | Типографічний контейнер, у який рендерер вмісту виводить контент |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навігація документом](#doclayout) з опціональною компактною бічною панеллю |

### Вміст {#content}

| Компонент | Сигнатура | Опис |
| --------- | --------- | ---- |
| `Markdown` | `{ children, className, … }` | Рендерер Markdown, який використовується на сторінках вмісту |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Одне емодзі з набору без завантаження повного набору даних засобу вибору |
| `FlagIcon` | `{ code, … }` | Прапор країни, як використовується в `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, який повертається до резервної іконки, якщо джерело не вдалося завантажити |

### Зворотний зв'язок і накладення {#feedback-and-overlays}

| Компонент | Сигнатура | Опис |
| --------- | --------- | ---- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Сповіщення всередині потоку документа, а не на краю сторінки. Щодо помилок форм див. політику в розділі [Форми](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для поверхонь, над якими немає `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Виринаюче вікно (popover), для якого створено `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Накладені аватари з лічильником надлишку |

### Діаграми {#charts}

| Компонент | Сигнатура | Опис |
| --------- | --------- | ---- |
| `ChartLegends` | `{ … }` | Рядки легенди, які можна використовувати окремо від діаграми |
| `ChartLoading` | `{ sx, className, type }` | Скелетон у формі діаграми |

### Внутрішні елементи навігації {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` і `NavSectionMini`
складають API навігації та описані вище. Частини, з яких вони зібрані —
`Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` —
експортуються, щоб проєкт міг побудувати форму навігації, яку не охоплюють
чотири готові пресети. Звертайтеся до них лише в такому разі; пресети вже
забезпечують поведінку доступності.

### В інших розділах {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` і `MapCoverageLayer` мають власну
сторінку: [Мапи](./maps.md). Поля введення `Field.*` описано в розділі [Форми](./forms.md).

## Дослідницькі документи {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="uk" />

`@omnitron-dev/prism/components/research` додає конвеєр Markdown зі збереженням вихідного коду → типізований документ → React. Імпортуйте `@omnitron-dev/prism/components/research/styles.css` один раз. Він підтримує GFM, стабільні Unicode-якорі заголовків, застереження (admonitions), вкладки, KaTeX і суворі діаграми Mermaid. `parseResearchMarkdown(source, documentId)` повертає дерево документа, структуру заголовків і діагностику; атрибути вузлів зберігають позиції у вихідному тексті.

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

Використовуйте `$...$` / `$$...$$` для математичних формул, блок коду `mermaid` для діаграм і блок коду `prism` із вмістом `{"type":"quantity","version":1,"props":{"value":3}}` для зареєстрованого віджета. `:::note`, `:::warning` і `:::tabs` із вкладеними `:::tab{label="..."}` використовують синтаксис директив. Користувацькі віджети — це звичайні React-компоненти, що належать хосту, з явною версіонованою валідацією властивостей. Вихідний текст не може імпортувати JavaScript, реєструвати компоненти чи надавати доступ. Реєстри належать кожному документу окремо, а не глобальному стану процесу. `TipTapRenderer` також надає `nodeRenderers` та `inheritRegisteredNodes`; наявні глобальні реєстрації залишаються підтримуваними за замовчуванням, тоді як `ResearchDocument` вимикає успадкування.

Сирий HTML і непідтримувані конструкції залишаються інертними з діагностикою вихідного коду. Непідтримувані рушії діаграм зберігають свій вихідний код; Pintora не інтерпретується як Mermaid. TeX виконується з вимкненим режимом довіри (`trust`) та обмеженнями на розширення й розмір. Вихідний код Mermaid не може змінювати конфігурацію рендерера; відрендерений SVG проходить санітизацію та відображається як ізольоване SVG-зображення, зберігаючи стилі макета без додавання контрольованого документом CSS на сторінку. Активні елементи та посилання видаляються; межа зображення браузера вимикає скрипти й зовнішні ресурси. Зміни теми серіалізуються. Діаграми центруються в межах своєї природної ширини та стискаються до 75% на вузьких екранах перед появою горизонтального прокручування; користувацькі рендерери можуть повторно використовувати `diagramMediaStyle(viewBox, fit)` і `useDiagramFontRevision(fontFamily)` з `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"`, коли рендерите контент, який використовує явні якорі заголовків `{#id}` та фрагментні посилання з просторами імен. Для рендерингу недовірених або приватних повідомлень компонент `Markdown` із `@omnitron-dev/prism/components/content-renderer` підтримує `embeddedMedia="text"`, щоб відображати описи зображень, залишаючи звичайні посилання клікабельними. Ліміти на вихідний текст/AST/блоки/ребра обмежують прийняті вхідні дані, **а не час виконання**: Mermaid працює в головному потоці браузера. Віджети, що належать хосту, повинні самостійно дотримуватися політик доступності, ресурсів, мережі та дозволів хоста. Цей рендерер забезпечує представлення, а не перевірку доведень або предметно-орієнтовану семантику доведення. Хост володіє незмінним ідентифікатором ревізії, перевіркою дайджесту, авторизацією та публікацією. Невідомі або збійні блоки зберігають вихідний код, а не маскуються під успішну перевірку.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="uk" />

Блоковий науковий редактор, що використовує Tiptap/ProseMirror і той самий
контракт Markdown, математики, діаграм і віджетів, що й `ResearchDocument`.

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

`initialSource` навмисно є лише початковим значенням, а не керованим рядком на кожному
натисканні клавіші. Замінюйте React `key` під час завантаження іншої редакції або явного
узгодження конфлікту. `onChange` отримує синхронний незмінний знімок
`ResearchSnapshot` (`format`, `blocks`, `getSource()`); операція збереження не
чекає на відкладене (debounced) оновлення. Зберігайте повернений Markdown, а не внутрішній
JSON ProseMirror. Хост володіє ревізіями, авторизацією, запитами на збереження,
конфліктами та спільною роботою.

| Властивість | Призначення |
| ----------- | ----------- |
| `initialSource` | Початковий Markdown. Для незмінених блоків зберігається оригінальний вихідний код. |
| `onChange` | Знімок транзакції; зберігайте останній знімок у ref, щоб уникнути повторного рендерингу всього застосунку. |
| `ref` | `getSnapshot()` та `focus()`. |
| `readOnly` | Блокує як елементи керування, так і редаговану область. |
| `maxSourceLength` | Обмеження довжини вихідного тексту в кодових одиницях UTF-16, обмежене глобальним лімітом парсера дослідницьких документів. |
| `labels`, `previewLabels` | Підписи елементів керування редактора та спільні підписи наукового попереднього перегляду. |
| `widgets` | Явний обмежений областю видимості реєстр `ResearchWidgets`. |
| `insertions` | Додаткові шаблони блоків `{ id, label, source, keywords? }`, які надає хост. |
| `blockControls` | Показувати одну контекстну бічну панель блоку (за замовчуванням `true`). Команди клавіатури залишаються доступними, коли її приховано. |
| `className`, `sx` | Налаштування оформлення, сумісне з темою. |

Введіть `/` у порожньому абзаці, щоб відкрити палітру вставки. Заголовки, списки,
списки завдань, код, вбудовані рівняння та прості таблиці GFM мають редаговану структуру.
Блокові рівняння, діаграми, зареєстровані віджети й непідтримуваний синтаксис зберігають
вихідний код як атомарні блоки з науковим попереднім переглядом і діалогом редагування
вихідного коду. Контекстна бічна панель пропонує вставку та меню блоку біля блоку під
курсором або вибраного блоку. Перетягуйте маркер захвату, щоб змінити порядок; на сенсорних
пристроях користуйтеся меню. Сполучення Ctrl/Command + Alt + Up/Down переміщує поточний блок
без указівника. Усі три способи використовують спільні транзакції ProseMirror на основі
ідентифікаторів, відхиляють застарілі ідентифікатори та зберігають курсор усередині переміщеного
абзацу. Кожна окрема операція над блоком є незалежним кроком скасування (undo), відокремленим
від сусіднього введення тексту. Підписи `blockMenu` та `dragBlock` підтримують локалізацію.
Для документа монтується лише одна бічна панель; науковий вміст не копіюється до другого
редагованого дерева DOM. Редагування всього документа та вихідного коду окремого блоку є явними
операціями. Перемикання в режим `readOnly` закриває відкриті діалоги редагування та блокує
команди транзакцій. Непідтримувані об'єднання клітинок у таблицях і операції, що перевищують
бюджет, відхиляються, а не спрощуються чи обрізаються мовчки.

Неторкані блоки зберігають оригінальні закінчення рядків і синтаксис. Відредаговані підтримувані
блоки серіалізуються з екрануванням Markdown. Це **не** є гарантією точного
побайтового збереження після кожного редагування: передавання через буфер обміну HTML може
канонізувати звичайний Markdown. Атоми формул, непрозорий науковий вихідний код і підтримуване
форматування зберігаються. Посилання у стилі виносок, вирівняні таблиці та невідомі
конструкції залишаються вихідними блоками замість деструктивного наближення.
Ідентифікатори блоків сеансу не є стабільними ідентифікаторами публікації чи цитування;
зберігайте незмінний ідентифікатор редакції та локатори вихідного тексту в моделі застосунку.

Науковий попередній перегляд активується поблизу області перегляду. React не виконує повторний
рендеринг батьківського документа для кожної транзакції; серіалізація незмінених блоків
кешується за незмінним вузлом ProseMirror. Серіалізація та структурна валідація все одно мають
витрати, пропорційні розміру документа, а подання вузлів React (node views) також мають свою
вартість. Вимірюйте затримку введення в браузері окремо від парсингу чи серіалізації;
жодних гарантій щодо константного часу редагування чи довільного розміру документа не надається.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="uk" />

Налаштовувана поверхня React Flow для типізованих зв’язків знань. Модель даних
не залежить від координат вузлів React Flow. Зв’язок є повноправним вузлом
першого порядку з упорядкованими іменованими вхідними та вихідними входженнями;
він не сплющується до непов’язаних попарних ребер.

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

Компонент не сертифікує зв’язок. Хост визначає, чи представляє він цитування,
гіпотезу, виведення або інший зв’язок. Повторювані учасники в різних ролях
зберігаються, а цикли дозволені. Валідація вхідних даних відхиляє дублікати
ідентифікаторів та висячі посилання. Ідентифікатори сутностей і зв’язків мають
незалежні простори імен.

| Проп | Призначення |
| ---- | ----------- |
| `data` | `KnowledgeGraphData` із сутностями та зв’язками. |
| `visibleBudget` | Максимальна кількість видимих вузлів сутностей і зв’язків; за замовчуванням 300. |
| `labels` | Локалізовані елементи керування, інструкції та діагностичні повідомлення. |
| `onSelect` | Вибір сутності або зв’язку, включно зі скиданням вибору. |
| `layout` | Координати, надані хостом для `KnowledgeProjection`. |
| `onLayoutChange` | Візуальні координати після перетягування; це не є семантичною зміною графа. |
| `renderDetails` | Хост-інспектор для вибраного об’єкта. |
| `height` | Висота мапи, за замовчуванням 560px. |
| `edgeLabelGap` | Мінімальний проміжок у просторі полотна між виміряними мітками ролей та вузлами; за замовчуванням 8. |
| `edgeLabelMaxWidth` | Максимальна ширина мітки до перенесення в одиницях полотна; за замовчуванням 240. |
| `className`, `sx` | Стилізація та інтеграція з темою. |

Індекс із пошуком і мапа мають спільний вибір. Елемент керування розгортанням відкриває доступну повноекранну робочу область, діалогове вікно якої отримує свою доступну назву з видимого заголовка графа (`aria-labelledby`), зберігаючи при цьому вибір і макет; клавіша Escape або дія «Згорнути» закриває діалогове вікно та повертає фокус клавіатури на кнопку розгортання (`labels.title`, `labels.expand` і `labels.collapse` локалізують ці елементи керування). Доступні з клавіатури елементи керування індексом і подання списком забезпечують альтернативу просторовій навігації. Обмежений окіл допускає зв’язок лише разом з усіма його кінцевими точками. Інтерфейс користувача явно повідомляє про пропущені зв’язки. Великий граф починається з індексу, з якого користувач обирає окіл; відсутнє ребро в цьому поданні не означає відсутності зв’язку. Передавайте лише авторизовані дані: цей бюджет відображення не є контролем доступу, обмеженням сховища або заміною серверної пагінації. Типова сітка є детермінованим початковим макетом, а не причинно-наслідковим упорядкуванням. Використовуйте `entityNodeId` і `relationNodeId`, коли передаєте координати.

Мітки ролей спільно використовують один виміряний шар розміщення. Кожне впорядковане входження зберігає свій повний текст та ідентичність, включно з повторюваними учасниками. Prism вимірює відрендерений прямокутник мітки, переносить довгі назви ролей і розміщує прямокутники вільно від інших міток та вузлів. Зміщені мітки мають пунктирну лінію-виноску до середини власного шляху. Розміщення є детермінованим для виміряної геометрії; воно не гарантує глобально мінімального макета й не кодує семантичний пріоритет через позицію.

Компонент перераховує розміщення, коли змінюються шляхи, текст, шрифти або розміри вузлів. Панорамування та масштабування трансформують ту саму світову геометрію. Елемент керування масштабуванням у межі екрана враховує мітки за межами вузлів; подальші редагування зберігають поточну область перегляду користувача. Усі допущені ребра залишаються змонтованими, щоб відсікання за областю перегляду не могло непомітно відкинути ролі або змінити їхнє розміщення. `visibleBudget` усе одно обмежує допущену проєкцію інцидентності. Виберіть лінію, щоб оглянути її зв’язок і повний упорядкований список портів; індекс із пошуком залишається альтернативою для клавіатури. Використовуйте `useKnowledgeNavigation` із `@omnitron-dev/prism/components/knowledge-graph` для керування вкладеною навігацією околом (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) зі збереженням фокусу.

### Вибір рушіїв та межі застосування {#engine-choices-and-scope}

Науковий редактор розширює наявний стек Tiptap/ProseMirror, уникаючи другої несумісної моделі документа. BlockNote надає готовий блоковий досвід на ProseMirror; Lexical пропонує іншу систему стану редактора та плагінів; Slate/Plate, Milkdown, Editor.js і Quill мають інші контракти інтеграції. Жоден із них не є автоматично швидшим для такого навантаження. Обраний підхід об’єднує дизайн MUI, що належить хосту Prism, збереження Markdown та науковий рендеринг під одним контрактом. Підписки на транзакції та ізольований React-рендеринг спираються на [рекомендації щодо продуктивності](https://tiptap.dev/docs/guides/performance) Tiptap.

React Flow використовується для інтерактивних діаграм зв’язків, придатних для інспектування. Його [рекомендації щодо продуктивності](https://reactflow.dev/learn/advanced-use/performance) лежать в основі стабільних компонентів вузлів, мемоїзованих проєкцій та обмежених подань. Рендерери на основі Canvas або WebGL, як-от Cytoscape чи Sigma, залишаються можливим вибором на рівні хоста для агрегованих оглядів після вимірювання реального масштабу. Поточний компонент не є необмеженим полотном на мільйон вузлів або рушієм семантичного виведення. Обидва компоненти підтримують підписи, дані, політики та реєстри розширень, що належать застосунку; жоден із них не вимагає конкретного доменного бекенда.

Дослідницький редактор Prism — це незалежно реалізований інтерфейс на відкритому ядрі Tiptap/ProseMirror. Він не містить платного шаблону Tiptap Notion. Блоковий стиль взаємодії не є форматом зберігання або моделлю доведення. Спільна робота в реальному часі, постійні ідентифікатори блоків, офлайн-чернетки, доменно-специфічні семантичні команди та перевірка доведень потребують явних протоколів хоста й не маються на увазі самими елементами керування блоками. Браузерний набір приймальних тестів охоплює реальне перетягування, переміщення з клавіатури, вузькі темні макети, доступність і точні серіалізовані знімки вихідного тексту. Окремий тестовий приклад введення з 2000 блоків фіксує таймінги від beforeinput до кадру анімації; це локальні діагностичні вимірювання, а не польовий показник INP або заява про найшвидший редактор.

### Додаткові експортовані компоненти {#additional-exported-components}

| Компонент / допоміжна утиліта | Точка входу | Призначення |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Селектор емодзі з пошуком (набір даних ~80 КБ у gz; імпортуйте через його підшлях, щоб обмежити завантаження конкретним маршрутом) |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Доступна панель пагінації на непрозорих курсорах (`first`, `previous`, `next`, `pending`, `labels`, `status`) зі збереженням фокусу |
| `<Rail>` | `@omnitron-dev/prism/components` | Горизонтальна стрічка елементів із CSS scroll-snap, адаптивним `itemWidth` та стрілками прокручування, що реагують на наведення |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Індикатор статусу зворотного відліку з урахуванням локалі, що переходить через `later` → `soon` → `urgent` → `overdue` із підказкою `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Згортаний слот розміщення у варіантах `tile`/`banner`/`compact` зі станом завантаження, що зберігає макет |
| `useAccordion` | `@omnitron-dev/prism/components` | Допоміжний хук керування станом контрольованого або неконтрольованого акордеона |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Імперативний тригер межі помилок та допоміжні функції розбору кадрів стека |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Плагін спойлерів для Markdown та допоміжні утиліти перетворення HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Налаштовувані примітиви панелі інструментів і розширення TipTap |

## Вибірковий імпорт компонентів {#opt-in-component-imports}

Консоль імпортує свої компоненти через окремі точки входу пакета. Кожна точка входу в опублікованій збірці містить як JavaScript, так і декларації типів, тож застосунки можуть використовувати навігацію, зворотний зв’язок і таблиці даних без завантаження мап або редакторів форматованого тексту.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Наведені нижче групи компонентів можна імпортувати незалежно:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs` (а також окремі підшляхи таблиць стилів `*/styles.css` для `chart`, `content-renderer`, `knowledge-graph`, `map`, `research` і `research-editor`).

Використовуйте `@omnitron-dev/prism/core` для `PrismProvider` та його базових хуків, `@omnitron-dev/prism/ui` для легковагових примітивів MUI v9 і `PrismDatePicker`, `@omnitron-dev/prism/layouts` для композиції макетів, `@omnitron-dev/prism/state` для сховищ стану та `@omnitron-dev/prism/netron` для RPC і захисників автентифікації. Кореневий barrel-файл залишається сумісним, але вибірковий імпорт дає споживачу точніший контроль над графом залежностей.

## Див. також {#see-also}

- [Блоки](./blocks.md) — повносторінкові композиції, побудовані з компонентів
- [Макети](./layouts.md) — компоненти оболонки
- [Форми](./forms.md) — `<Field>` та форми на основі схем
- [Каталог хуків](./hooks-catalog.md) — усі 55 React-хуків
- [Тема](./theme.md) — кольори, типографіка, темний режим
