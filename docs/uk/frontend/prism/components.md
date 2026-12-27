---
sidebar_position: 2
id: "uk/frontend/prism/components"
slug: "/uk/docs/frontend/prism/components"
title: "Каталог компонентів"
description: "Покомпонентний довідник для віджетів у Prism."
locale: "uk"
canonicalId: "frontend/prism/components"
canonicalSha256: "88dd242d3d87f241"
---

# Каталог компонентів {#components-catalog}

Оберіть завдання, спробуйте приклад і відкрийте **Вихідний код**, щоб переглянути TypeScript.
Довідник залишається доступним і з вимкненим JavaScript.

| Завдання | Перейти до |
| --- | --- |
| Пояснити помилку або показати перебіг | [Статус і зворотний зв'язок](#status--feedback) |
| Запропонувати перезавантаження без втрати чернетки | [Сповіщення про оновлення](#update-notices) |
| Показати записи | [Відображення даних](#data-display) |
| Переходити між екранами | [Навігація](#navigation) |
| Зібрати введені дані | [Форми](#input--form) |
| Упорядкувати сторінку | [Утиліти розмітки](#layout--utility) або [макети сторінок](./layouts.md) |
| Зібрати робочий простір документів | [Макет документа](#doclayout) або [дослідницькі робочі простори](./research.md) |

Використовуйте [блоки](./blocks.md) для готових секцій екрана.
Перед інтеграцією компонента перевірте [імпорти](#per-component-subpaths) та [поведінку клавіатури](#accessibility--across-the-catalog).

## Статус і зворотний зв'язок {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Цей приклад починається у валідному стані. Оберіть **Показати помилку валідації**, щоб оглянути
`FormAlert`; повідомлення належить цьому прикладу.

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
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Візуальна виразність |
| `icon` | `ReactNode \| false` | (виводиться) | Перевизначення (або `false`, щоб приховати) |
| `closable` | `boolean` | `false` | Показувати кнопку закриття |

**`<FormAlert>`** — це канонічний елемент для **вбудованих** (inline) помилок
форми — toast/snackbar призначений для тимчасових фонових
подій. За замовчуванням він має `severity="error"`; передавайте повідомлення як
**children** (властивості `error` немає). Поєднуйте з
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

### Сповіщення про оновлення {#update-notices}

Залишайте редактор змонтованим, коли надходить нова збірка. Створіть один монітор на
застосунок і відображайте його сповіщення над маршрутизатором. Читач належить
вашому застосунку. У цьому прикладі сервер публікує `{ "version": "…" }`
за адресою `/build.json`, а HTML містить відповідний тег `<meta name="build">`.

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

Наведений вище читач порівнює лише ідентифікатори збірок. Для технічного обслуговування використовуйте довірену
кінцеву точку стану, яка явно дозволяє або завершує утримання. Визначте, як
відображати кожен стан, перш ніж вмикати блокувальну реакцію.

| Знімок | Що бачить користувач | Коли він змінюється |
| --- | --- | --- |
| `current` | Жодного сповіщення | Також є початковим знімком сервера до першого зчитування. |
| `scheduled` | Неблокувальне оголошення | Необов'язковий `checkAt` у мілісекундах епохи запитує повторне зчитування. Його досягнення не може розпочати утримання. |
| `holding` | Модальне вікно з обов'язковим `title` | Підтверджений статус або `updates.hold(data)` після автентифікованої відмови через технічне обслуговування. |
| `unconfirmed` | Блокувальне сповіщення залишається відкритим | Зчитування не вдалося або зв'язок було втрачено під час утримання. Запропонуйте `updates.refresh()`. |
| `available` / `load-error` | Неблокувальне сповіщення з наданою вами дією | Інша збірка або помилка попереднього завантаження Vite. Сама лише помилка ресурсу не може довести наявність оновлення. |

`useUpdateMonitor` запускає та звільняє спостерігача разом зі своїм компонентом.
Інтервали за замовчуванням становлять 60 секунд у звичайному режимі та 5 секунд під час блокування.
Тайм-аут зчитування — 5 секунд. Приховані або офлайн-вкладки припиняють опитування й
перевіряють знову після повернення. Саме лише невдале зчитування не може зняти утримання. Залишайте
форму змонтованою за модальним вікном. Натискання Escape і кліки по фону не можуть його
закрити. Монітор ніколи не перезавантажує вкладку і не повторює операцію користувача.
Дивіться, як [Console обробляє невдалий маршрут](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` також експортує `<NotificationCenter>` —
доступне з клавіатури діалогове вікно сповіщень, яке використовується в Console та спільних
дослідницьких робочих просторах. Відкриття діалогового вікна ніколи не позначає елементи прочитаними автоматично;
хост передає авторизовані пагіновані `items: NotificationCenterItem[]`,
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

Тимчасові глобальні сповіщення. Монтуються один раз у `<PrismProvider>`;
викликаються звідусіль:

```tsx
import { useSnackbar } from '@omnitron-dev/prism';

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
`info` / `close`. Максимальний розмір стеку налаштовується на рівні
провайдера (`maxSnackbars`).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="uk" />

`<ConfirmDialog>` — керований компонент: передавайте `open` /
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

`onConfirm` може бути асинхронним — передайте `loading`, щоб показувати індикатор завантаження,
доки він виконується. Також експортується пресет `<DeleteDialog>`.

Для тривалих операційних переглядів, де заголовок і кнопки рішень мають залишатися
видимими під час прокручування доказів, `@omnitron-dev/prism/components/confirm-dialog`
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

Не передавайте `onClose`, доки перегляд неможливо безпечно закрити; фокус повертається до
тригера після виходу через `useOverlayFocusReturn`.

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

Стандартна підказка MUI з інтеграцією теми Prism. Обгортайте
один дочірній елемент (не фрагмент).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="uk" />

Індикатор завантаження на весь екран — типове використання як fallback для Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Передайте `portal`, щоб рендерити через портал, або перевизначте
індикатор перебігу через `slots.progress` / `slotProps.progress`.
Також експортуються `SplashScreen` (брендований повноекранний) і `Spinner` (вбудований).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="uk" />

Анімований заповнювач під час завантаження даних.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` обгортає Skeleton з MUI (`variant`: `text` /
`circular` / `rectangular`). Для складених заповнювачів використовуйте
окремі експорти `<CardSkeleton>` і `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="uk" />

Дружня картка порожнього стану. Використовуйте на кожному списку, який може бути порожнім.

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

І `illustration`, і `icon` приймають `ReactNode` (вбудованих
іменованих ілюстрацій немає). `icon` рендериться всередині
круглої кольорової обгортки; `illustration` рендериться як є.
`SearchEmptyContent` і `LoadingEmptyContent` — це готові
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

Перехоплює синхронні помилки рендерингу. Не перехоплює асинхронні помилки та помилки
обробників подій — вони потрапляють до глобальних обробників помилок `window`.
Не передавайте `fallback`, щоб використовувати вбудований екран помилки (з деталями
стеку в режимі розробки).

Розміщуйте межу помилок маршруту навколо outlet і тримайте постійні редактори
поза нею. Якщо нове значення `resetKeys` спричиняє збій, межа
показує fallback один раз. Наступна зміна ключів скидає
вже видимий fallback. Це запобігає повторним спробам запуску невдалого маршруту під час
того самого оновлення.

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

Лінійний і круговий варіанти; визначений і невизначений
режими. (Єдиного експорту `<Progress>` немає — обирайте
конкретний компонент.)

`CountdownRing` веде зворотний відлік до **кінцевого терміну** (`Date` або рядок
ISO), а не протягом заданої тривалості: він переживає повторне монтування та
перехід вкладки у фон — обидва випадки, у яких таймер тривалості працює некоректно.
`totalMs` є лише знаменником для заповненої частки — не передавайте
його, і кільце почнеться повністю заповненим. Воно перемикається на `warningColor` нижче
`warningThresholdMs` і на `expiredColor` після завершення терміну.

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

`StatCard` приймає `label` і `value` (обидва обов’язкові), а також
`change` (відсоток, що відображається разом із напрямком), `icon`,
`color`, `subtitle` та `loading`. Він розширює
`Omit<CardProps, 'children'>`, тож `title` є коректним пропом —
успадкованим від `Card` — але це *заголовок картки*, а не
статистичний показник. Плитка, якій передано `title` і `total`,
відображає заголовок із порожнім показником під ним, через що
неправильна пара на перший погляд не виглядає зламаною.

| Проп | Тип | Типово | Примітки |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Візуальна вага |
| `title` | `ReactNode` | — | Заголовок у шапці картки |
| `subheader` | `ReactNode` | — | Підзаголовок у шапці картки |
| `headerAction` | `ReactNode` | — | Слот угорі праворуч у шапці |
| `actions` | `ReactNode` | — | Рядок дій у нижній частині |
| `disablePadding` | `boolean` | `false` | Прибрати внутрішні відступи вмісту |

`Card` розширює `Card` із MUI, тому пропи MUI (`onClick`, `elevation`,
`sx`, …) передаються напряму. Також експортуються `CardSection` і `StatCard`.
Картки зазвичай розміщують у `<Grid>` — сам `<Card>` не відповідає за макет.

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
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | URL зображення; за відсутності використовуються ініціали |
| `name` | `string` | — | Використовується для ініціалів і тексту `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Крапка індикатора статусу |
| `badge` | `ReactNode` | — | Кутовий бейдж (наприклад, лічильник) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Резервний варіант є **детермінованим** — одне й те саме ім’я завжди
дає однаковий колір та ініціали, тому користувачів можна візуально
розрізняти навіть без фото.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="uk" />

`<Badge>` обгортає MUI Badge (використовуйте `badgeContent` / `variant="dot"`).
Для накладання лічильника зручнішим є допоміжний компонент `<CountBadge>`
(із `count` / `max`); `<StatusDot>` рендерить окрему
крапку статусу:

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

`max` обмежує відображуване значення суфіксом `+` (`99+`);
`variant="dot"` показує кольорову крапку без числа.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="uk" />

Низькорівнева таблиця. Для більшості таблиць у застосунку краще використовувати
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) або
`<AdminDataTable>` (повторно експортований із `components/admin-filters`),
які додають фільтрацію, сортування, пагінацію та дії над рядками.

`<Table>` керується конфігурацією — передайте `columns` + `data` (це не
композиція в стилі MUI із `<TableRow>` / `<TableCell>`):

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

Починаючи з Prism 0.4.13, установіть `rowHeader: true` для стовпця, який ідентифікує кожен запис. Його клітинки стають нативними заголовками рядків, тож зчитувач екрана може визначити запис під час читання показника в іншому стовпці.
Компонент також підтримує пропи `selectable`, `sortable`, `paginated`
і `loading` (див. `TableProps`). І `Table`, і `AdminDataTable` використовують
обмежену область перегляду `TableViewport`, на яку можна перевести фокус із клавіатури, з локалізованим `scrollLabel`.
Пагінація залишається за межами області прокручування та адаптується до ширини контейнера;
`maxHeight` обмежує кількість рядків. Фіксовані клітинки заголовків використовують непрозору поверхню теми.
Рядки з `onRowClick` реагують на Enter і Space, коли фокус перебуває на самому рядку;
події клавіатури вкладених елементів керування зберігають свою початкову поведінку.

Використовуйте `TableColumn.minWidth` або `sx` таблиці, щоб стовпці залишалися читабельними.
`AdminDataTable` приймає `minWidth` для всієї таблиці та `ColumnDef.minWidth` для
окремих стовпців. Для складеної таблиці MUI використовуйте ту саму область перегляду напряму:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Залишайте пагінацію за межами `TableViewport`. Цей компонент надає лише область прокручування,
а не дані рядків, сортування чи другу реалізацію пагінації.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="uk" />

Обгортка над ApexCharts із типовими налаштуваннями, що враховують тему.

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

`useChart` об’єднує ваші перевизначення з типовими налаштуваннями теми Prism
(кольори, лінії сітки, підказки, шрифти). Завжди використовуйте його
замість передавання сирих параметрів ApexCharts — це забезпечує узгоджене
оформлення.

Окрема точка входу `components/chart` виключає графіки з основного реекспорту
компонентів застосунку. Бібліотека побудови графіків завантажується ліниво. Числові значення висоти резервують
місце під графік під час завантаження; обгортка може стискатися всередині flex/grid-робочих областей.
Підказки та легенди успадковують активну тему, включно з власними префіксами
CSS-змінних. `prefers-reduced-motion` вимикає анімації, навіть якщо викликач їх увімкнув.

Для операційних часових рядів використовуйте прямі лінії, явні одиниці вимірювання та мітки
локального/UTC-часу. `{ x, y: null }` позначає пропущені вимірювання; не підставляйте нулі й не з’єднуйте
довгі розриви. Забезпечте доступну назву (`role="img"`, `aria-label`) і табличну
альтернативу, коли важливі точні значення. Елементи керування вибором мають бути звичайними
кнопками з підтримкою клавіатури поза зображенням. `ChartLegends` переносить довгі підписи.

Підтримувані значення `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Типу `column` немає — використовуйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="uk" />

Слайди передаються як **children** (а не через проп із масивом `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Проп | Тип | Типово |
| ---- | ---- | ------- |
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

Керуйте станом відкриття й індексу за допомогою `useLightbox`, а потім розгорніть
`getLightboxProps()` у `<Lightbox>` (який приймає масив `slides`).
Пропа `controller` немає:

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

Навігація з клавіатури (стрілки, Esc), керування масштабуванням, мініатюри,
лічильник, опційні кнопки завантаження й поширення.

### Вибір точки на мапі {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="uk" />

Виберіть точку на локальному шарі GeoJSON, перемістіть мапу або очистьте вибір. Приклад працює з вбудованим воркером мапи та власними даними.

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

Додає: контейнер зі співвідношенням сторін через `ratio` (без зсуву макета),
резервний вміст у разі помилки (URL `fallbackSrc` або `fallback` типу ReactNode),
типове ліниве завантаження (вимикається через `disableLazy`) та опційний
`placeholder` під час завантаження. (Проп називається `ratio` — не
`aspectRatio`.)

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

Кожен тег має вигляд `{ id, name, slug, postCount, … }`; хмара змінює розмір
тегів пропорційно до `postCount`. `variant="list"` натомість рендерить
рейтинговий список. `onTagClick` отримує повний об’єкт тегу.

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
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Ланцюжок навігації |
| `heading` | `string` | — | Заголовок сторінки над навігаційним ланцюжком |
| `activeLast` | `boolean` | `false` | Залишити останній елемент клікабельним |
| `backHref` | `string` | — | Показує стрілку «назад» перед заголовком |
| `action` | `ReactNode` | — | Слот для дії праворуч |
| `linkComponent` | `ElementType` | — | Компонент `Link` маршрутизатора для клієнтської навігації |

Передайте `linkComponent` (наприклад, `Link` з react-router), щоб посилання навігаційного ланцюжка працювали на стороні клієнта. Для батьківських елементів вкажіть реальні адреси призначення, а поточну сторінку залиште без `href`. Поточна сторінка позначається атрибутом `aria-current="page"`. Цей сайт містить виправлення Prism, яке зберігає читабельність обох рівнів у активній темі ще до гідратації.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="uk" />

Випадне меню. Поєднується з `<IconButton>` або будь-яким іншим тригером:

`<Menu>` керується конфігурацією — передайте `items` (`MenuItemDef[]`), а станом відкриття та прив'язки керуйте за допомогою хука `useMenu`. Дочірніх компонентів `<MenuItem>` / `<MenuDivider>` немає:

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
Для контекстного меню правої кнопки миші також експортується варіант `<ContextMenu>`.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="uk" />

Багатоколонкове випадне меню для сайтів із глибокою структурою навігації. Воно керується конфігурацією — передайте масив `data` (дочірнього компонента `<MegaMenuColumn>` немає). Використовуйте `MegaMenu` (автоматичний режим) або явні варіанти `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Компактні картки для навігаційних розділів. `<NavCard>` виконує перехід через `to` + `linkComponent` (не `href`); `icon` має тип `ReactNode`. `<NavCardGrid>` автоматично переносить елементи на основі `minTileWidth` (а не фіксованої кількості `columns`):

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

Конструктор навігації бічної панелі. `<DashboardLayout>` використовує його всередині; ви також можете застосовувати його окремо:

Керується пропом `data` — масивом секцій, кожна з яких містить необов'язковий `subheader` та масив `items` (активний стан визначається з маршрутизатора автоматично):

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` — це явні варіанти компонування.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="uk" />

Індикатор завантаження у верхній частині сторінки — відображається під час переходів між маршрутами. Передавайте йому поточний `pathname` (та за потреби `search`) з маршрутизатора; індикатор завершує роботу, коли вони змінюються:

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

За замовчуванням горизонтальний; передайте `orientation="vertical"` для вертикального розташування. `StepperActions` + `useStepper` забезпечують логіку переходів вперед/назад/скидання.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="uk" />

Окремого компонента `<Tab>` немає. Або передайте масив `tabs` зі структурою `{ value, label, content }`, або скомпонуйте дочірні `<TabPanel>` — `<Tabs>` побудує панель вкладок зі значень `value` / `label` кожної панелі й відобразить активну. `onChange` отримує нове значення безпосередньо.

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

Хук `useTabs` керує станом активного значення, коли він потрібен за межами компонента.

Неконтрольовані вкладки вибирають доступний елемент. Якщо всі елементи вимкнені, активної панелі немає. Для попереднього перегляду лише для читання або подання, що очікує гідратації, зберігайте вибір у контрольованому стані `value` та `onChange`. Вибраний вміст залишається доступним для читання, доки `disabled` блокує введення; подальше ввімкнення вкладок зберігає цей вибір.

Щоб окремі вкладки можна було закривати, встановіть `closable: true` для потрібних елементів і передайте `onClose(value)`. Іконка закриття є частиною відповідної вкладки, а натискання **Delete** надсилає запит на закриття, коли вкладка має фокус. Натискання кнопки закриття не вибирає неактивну вкладку. `closeDisabled` призупиняє можливість закриття, залишаючи вибір доступним; `closeLabel` надає локалізовану назву для засобів доступності. Ті самі параметри працюють для дочірніх `TabPanel`. Закриття — це запит: викликач відповідає за підтвердження й видалення, а також за вибір у контрольованому режимі. Після видалення фокус переходить до наступної доступної вкладки або до попередньої, якщо закрито останню. Коли всі вкладки видалено, викликач має перевести фокус на елемент створення нової вкладки або на іншу логічну наступну дію. За замовчуванням вкладки залишаються незакривними.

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

Обгорніть вміст у `<ScrollSpyProvider>`, позначте кожну відстежувану область за допомогою `<ScrollSpySection id="…">` і зчитуйте поточну видиму секцію з хука `useScrollSpy()` (`activeId`), щоб керувати власною навігацією. Готового універсального навігаційного віджета `<ScrollSpy items={…}>` немає:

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

Відстежує, яка секція перебуває в полі зору, за допомогою `activeId`. Використовується на сторінках документації.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="uk" />

Прокручує вікно вгору під час кожної зміни маршруту — передайте поточний `pathname` з маршрутизатора:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Цей компонент скидає прокручування під час навігації — це не плаваюча кнопка «догори». Для неї дивіться хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="uk" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кросбраузерна стилізація нативного прокручування. На пристроях із точним курсором повзунок прозорий у стані спокою й з'являється при наведенні на контейнер або при фокусі клавіатури всередині. Зміна видимості не змінює розмір області прокручування. Сенсорне введення та режим примусових кольорів (forced-colors) зберігають нативні елементи керування видимими.

`autoHide` за замовчуванням має значення `true`; встановіть `autoHide={false}` для постійного відображення повзунка. `hideScrollbar` все так само явно приховує смугу прокручування, зберігаючи саму можливість прокручування. Спільний базовий CSS забезпечує таку саму поведінку для вкладених областей переповнення.

## Введення та форми {#input--form}

### `Field` (простір імен: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="uk" />

`Field` — це **простір імен** інтегрованих із react-hook-form полів введення:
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

Серед доступних учасників простору імен — `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` та інші.

Кожне текстове поле розширює пропси `TextField` із MUI, а також додає:

| Проп | Тип | Примітки |
| ---- | ---- | ----- |
| `name` | `string` | Зіставляється з полем react-hook-form (обов’язковий) |
| `rules` | `RegisterOptions` | Правила валідації react-hook-form для конкретного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Успадковано від `TextField` із MUI |

Коли ви обгортаєте форму в [`<SchemaProvider>`](./forms.md), повідомлення
схеми Zod передаються в поля (з урахуванням i18n); `rules`
перевизначають їх для окремого поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="uk" />

Невеликий чип статусу або категорії (не HTML-елемент форми `<label>`). Використовуйте
`color` + `variant` для індикаторів статусу; `StatusLabel` та
`BooleanLabel` є готовими пресетами:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Ізольована точка входу — `@omnitron-dev/prism/components/label`. Доступні
варіанти: `soft` (за замовчуванням), `filled`, `outlined` та `inverted`. Кольорові
м’які мітки (`soft`) вимірюють контрастність відносно своєї напівпрозорої заливки,
накладеної на поверхню paper теми, а не лише відносно самого кольору paper. Вони
обирають тон із контрастністю щонайменше 4.5:1 для дрібного тексту, за потреби
використовуючи розширену тональну шкалу Prism. Це також охоплює пресети з
інвертованими тональними ролями в темному режимі. Інвертовані мітки (`inverted`)
використовують для порівняння свою білу поверхню.

Кольори залишаються прив’язаними до CSS-змінних теми та власного префікса. Звичайні
палітри MUI без придатного тону або брендові кольори, які може розв’язати лише
браузер, відкочуються до семантичного тексту. Проп `sx` може перевизначити
відображення; змінюючи колір поверхні або тексту, перевіряйте підсумкову
контрастність. Додавайте текстовий стан поруч із кольором та використовуйте
розбірливі розміри шрифту всередині масштабованих візуалізацій.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="uk" />

Поле пошуку з усуненням брязкоту (debounce) та кнопкою очищення:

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

Коли `debounce > 0`, `onChange` спрацьовує через зазначену кількість мс після того,
як користувач припиняє введення (і отримує необроблений рядок) — це позбавляє
необхідності підключати `useDebouncedValue` у кожному місці виклику. Кнопка
очищення вбудована. `aria-label` задає ім’я поля незалежно від його заповнювача;
`clearTooltip` задає підказку для кнопки очищення.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="uk" />

`<DateRangePicker>` — це діалогове вікно, кероване хуком
`useDateRangePicker`: розгорніть на нього результат роботи хука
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

`variant` приймає `'input'` (за замовчуванням) або `'calendar'`; передайте
`translations`, щоб локалізувати діалог. Також експортується `<DateRangeInput>`
(вбудована форма з двома полями).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="uk" />

Для полів типу «як довго» (TTL, тайм-аути). Значення задається як тривалість
**у секундах** (`null` = постійно / безстроково):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` отримує `number | null` (секунди). Передайте `labels`, щоб
локалізувати назви одиниць часу.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="uk" />

Випадний список країн за ISO 3166 із прапорами та пошуком. Він
**не містить вбудованих ресурсів** — споживач передає список `options` (та за
бажанням функцію `getFlagSrc`); Prism не включає до бандла дані про країни:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значення та подія зміни передають дволітерний код ISO 3166-1 alpha-2 у нижньому регістрі.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="uk" />

Текстовий редактор форматованого тексту на базі TipTap та рендерер лише для читання.
Проп `toolbar` приймає **пресет** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) або явну конфігурацію
`{ items: [...] }` — не голий масив:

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

Зміни передаються синхронно під час транзакції редактора; затримку (debounce)
для ресурсоємного збереження чи попереднього перегляду виконуйте в хості, а не
в основній чернетці.

Формат зберігання — JSON-документ TipTap: він переносимий між режимами
редагування та перегляду, придатний для індексації повнотекстового пошуку й
безпечніший за сирий HTML. (Рендерер експортується як `TipTapRenderer` — зверніть
увагу на велику літеру T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="uk" />

Використовуйте окрему точку входу для відображення збережених документів TipTap,
Markdown або HTML. Імпортуйте таблицю стилів один раз у точці входу застосунку,
якщо вміст містить підсвічений код. Рендерер визначає формат за отриманим
вмістом.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Пропси: `content`, `compact`, `className`, `sx`,
`markdownComponents` та `routerLinkComponent` (передайте компонент `Link`,
обізнаний із маршрутизатором, щоб внутрішні посилання залишалися на боці клієнта).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="uk" />

Палітра команд у стилі `Cmd+K`. Вона самостійно керує станом відкриття через
`triggerKey` (за замовчуванням `'k'` + клавіша-модифікатор платформи) — просто
передайте `actions`:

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
shortcut?, onSelect }`. Підтримується нечіткий пошук за `title` + `keywords`,
навігація клавішами зі стрілками + Enter, закриття через Esc. Передайте `open` /
`onOpenChange` для керованого режиму.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="uk" />

Панель фільтрів над адміністративними таблицями — типи фільтрів `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Стан централізований:
оголосіть `filters` (масив `FilterConfig[]`), зберігайте єдиний об’єкт `values` і
оновлюйте його через один `onChange`:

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

Кожен фільтр має форму `{ key, type, label, options?, … }`. Модуль
також експортує `AdminDataTable`, `StatusChip` та `AmountCell` для
адміністративних таблиць. (Окремого експорту `<AdminFilters>` та вбудованого
збереження як подання немає.) Елементи керування переносяться в межах доступної
ширини. Фільтр `search` розтягується, щоб зайняти вільний простір; селекти та
елементи діапазону стискаються, перш ніж вийти за межі контейнера. Використовуйте
одне поле пошуку з debounce на панель інструментів.

Діапазони дат зберігають `<key>From` і `<key>To`; числові діапазони — `<key>Min` та
`<key>Max`. Оновлення діапазону дат передає обидві межі за один виклик `onChange`,
зберігаючи інші значення фільтрів. Неповний діапазон, включно з числовим нулем,
вважається активним і може бути скинутий. `onReset` дозволяє хосту відновити
власні значення за замовчуванням.

## Макет і утиліти {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="uk" />

Бічна панель — ліворуч, праворуч, угорі, знизу:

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

Використовуйте `width` для прив’язки ліворуч/праворуч і `height` для
угорі/знизу (готового пропса `size` немає). Варіанти задаються пропом `variant`:
- `temporary` (за замовчуванням) — накладається поверх, закривається при натисканні на підкладку
- `persistent` — зсуває вміст
- `permanent` — завжди видима

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="uk" />

Обгортка вмісту з вертикальним стеком (узгоджений `gap` між секціями,
опційний `fill`). Вона **не** рендерить заголовок або навігаційний ланцюжок —
розмістіть `<Breadcrumbs>` + заголовок над нею або використайте макет. Для
навігаційного ланцюжка використовуйте окремий компонент `<Breadcrumbs>` (вище):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="uk" />

Використовуйте `DocSidebar` для сторінок і `DocSectionNav` для заголовків на поточній
сторінці. Надайте кожній сторінці стабільний ID та `href`, щоб її можна було відкрити
в іншій вкладці. Передайте ID поточної сторінки як `activeId`. Для розділу, який
лише групує теми, передайте його `children` і опустіть `href`.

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

У статичному макеті Lumen компонент `DocSidebar` автоматично реєструє ініціалізатор
для поточної сторінки. Власний індекс може використовувати ту саму поведінку.
Розмістіть його корінь **всередині** прокручуваного `nav` або `aside`. Використовуйте
стабільні `title` та ID першого елемента на сервері й на клієнті.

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
якірні фрагменти всередині бічної панелі та ручне прокручування читача. Серверний
хук повертає порожній об’єкт без рендерера-збирача або коли функцію вимкнено. Якщо
скрипти вимкнені, поточне посилання залишається позначеним і придатним для переходу.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="uk" />

`<Accordion>` керується конфігурацією — передайте масив `items` (дочірнього
компонента `<Accordion.Item>` немає). За замовчуванням відкрита лише одна секція;
передайте `multiple`, щоб дозволити відкривати кілька панелей одночасно:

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

Структура елемента: `{ id, title, subtitle?, content, icon?, disabled? }`.
Також експортується спрощена обгортка `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="uk" />

Модуль `animate` експортує `AnimateBorder` — `Box` з анімованою
градієнтною рамкою — та `MotionLazy`, провайдер, який ліниво завантажує
можливості framer-motion (загальної обгортки появи на кшталт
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
`currentColor` — передайте будь-який колір CSS, наприклад токен теми через `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Дозволяє тонувати іконки без експорту окремих копій для кожного кольору.

### Панель налаштувань — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="uk" />

Вбудована панель налаштувань застосунку (режим теми, макет, колірна схема).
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

Стан зберігається у сховищі налаштувань Prism (`useSettingsStore`
з `@omnitron-dev/prism/state`) і записується в `localStorage`.

### Журнал змін — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="uk" />

Рендерить стрічку змін (єдиного компонента `<Changelog>`
немає — складайте `<ChangelogTimeline>` із дочірніх елементів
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

Кожен інтерактивний компонент підтримує:

- **Керування фокусом** — `useFocusTrap` у модальних вікнах і бічних панелях,
  `useReturnFocus` при закритті.
- **Навігація з клавіатури** — повноцінна підтримка для меню, вкладок,
  покрокових індикаторів, палітри команд, лайтбокса.
- **Ролі ARIA** — коректні атрибути `role` / `aria-*`.
- **Текст для екранних зчитувачів** — `<VisuallyHidden>` для кнопок лише з
  іконками та індикаторів стану.
- **Зменшений рух** — анімації враховують `prefers-reduced-motion`.

Кнопки, поля введення та селекти успадковують фундамент доступності MUI v9,
який відповідає стандарту WCAG 2.1 AA з коробки.

## Робота з ref (React 19) {#refs-react-19}

Кожен компонент Prism надає доступ до свого базового DOM-елемента через
стандартний проп `ref`. React 19 передає `ref` безпосередньо через пропси —
немає **жодної обгортки `forwardRef`**, через яку доводиться прокидати посилання,
і на боці споживача також не потрібно використовувати `React.forwardRef`.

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

Компоненти, що надають імперативний дескриптор, прикріплюють тип дескриптора
через поле `ref?: Ref<HandleType>` у своєму інтерфейсі пропсів —
така сама ергономіка на місці виклику без шаблонного коду `useImperativeHandle`
на боці споживача.

## Пропси слотів MUI v9 {#mui-v9-slot-props}

Для компонентів зі слотами (`<TextField>`, `<Select>`, `<Autocomplete>`, …) Prism повторно експортує API `slotProps` із MUI v9. Застарілі форми `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` усе ще працюють для зворотної сумісності, але виводять попередження про застарілість у режимі розробки MUI v9 — переходьте на `slotProps={{ input: { … } }}` тощо під час оновлення кожного споживача.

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

Така сама міграція стосується компонентів Tabs (`TabIndicatorProps` → `slotProps.indicator`), Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`) та Autocomplete (`componentsProps` → `slotProps`).

## Імпорти компонентів {#per-component-subpaths}

Використовуйте barrel-модуль компонентів для елементів керування нижче. В [індексі пакетів](../../reference/api-index.mdx) перелічено окремі точки входу для більших модулів, як-от карта та редактор досліджень.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Також експортується {#also-exported}

Ці компоненти експортуються з `@omnitron-dev/prism/components` і не мали окремого розділу вище. Вони наведені з їхніми реальними сигнатурами замість вигаданих прикладів — тут бракувало саме відомостей про їхню наявність.

### Списки та макет {#lists-and-layout}

| Компонент | Сигнатура | Опис |
| --------- | --------- | ---- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Віртуалізований список на базі `@tanstack/react-virtual`. Вимірює рядки під час монтування, тому **змінна висота підтримується**, а рядок може розгортатися без порушення прокручування. `getKey` має бути стабільним — саме він зберігається під час перевпорядкування. Задайте `maxHeight`, якщо висота батьківського контейнера не обмежена, наприклад усередині Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Обгортає кожен прямий дочірній елемент у комірку сітки |
| `ContentRoot` | styled `div` | Типографічний контейнер, у який виконує рендеринг рендерер контенту |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навігація документацією](#doclayout) з опціональною компактною панеллю |

### Контент {#content}

| Компонент | Сигнатура | Опис |
| --------- | --------- | ---- |
| `Markdown` | `{ children, className, … }` | Рендерер Markdown, який використовується на сторінках контенту |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Один емодзі з набору без завантаження повного набору даних засобу вибору |
| `FlagIcon` | `{ code, … }` | Прапор країни, який використовується в `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, що повертає резервну іконку, якщо джерело не завантажилося |

### Зворотний зв'язок та накладення {#feedback-and-overlays}

| Компонент | Сигнатура | Опис |
| --------- | --------- | ---- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Сповіщення всередині потоку контенту, а не біля краю сторінки. Щодо помилок форм див. правила в розділі [Форми](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для поверхні, над якою немає `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Випливне вікно (popover), для якого створено `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Накладені один на одного аватари з лічильником надлишку |

### Діаграми {#charts}

| Компонент | Сигнатура | Опис |
| --------- | --------- | ---- |
| `ChartLegends` | `{ … }` | Рядки легенди, які можна використовувати окремо від діаграми |
| `ChartLoading` | `{ sx, className, type }` | Скелетон у формі діаграми |

### Внутрішні компоненти навігації {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` та `NavSectionMini` складають API навігації та описані вище. Компоненти, з яких вони зібрані — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — експортуються для випадків, коли проєкту потрібна форма навігації, яку не покривають чотири пресети. Використовуйте їх лише тоді; готові пресети вже забезпечують коректну поведінку доступності.

### В інших розділах {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` та `MapCoverageLayer` мають власну сторінку: [Карти](./maps.md). Поля введення `Field.*` описані в розділі [Форми](./forms.md).

## Дослідницькі документи {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="uk" />

`@omnitron-dev/prism/components/research` додає шлях «Markdown зі збереженням вихідного тексту → типізований документ → React». Імпортуйте `@omnitron-dev/prism/components/research/styles.css` один раз. Він підтримує GFM, стабільні Unicode-якорі заголовків, застереження (admonitions), вкладки, KaTeX та суворі діаграми Mermaid. `parseResearchMarkdown(source, documentId)` повертає дерево документа, структуру заголовків і діагностику; атрибути вузлів зберігають позиції у вихідному тексті.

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

Використовуйте `$...$` / `$$...$$` для математичних формул, блок коду `mermaid` для діаграм і блок `prism` із вмістом `{"type":"quantity","version":1,"props":{"value":3}}` для зареєстрованого віджета. `:::note`, `:::warning` та `:::tabs` із вкладеними `:::tab{label="..."}` використовують синтаксис директив. Користувацькі віджети — це звичайні React-компоненти, якими володіє хост, із явною версіонованою валідацією пропсів. Вихідний документ не може імпортувати JavaScript, реєструвати компоненти чи надавати доступ. Реєстри належать кожному окремому документу, а не спільному стану процесу. `TipTapRenderer` також надає `nodeRenderers` та `inheritRegisteredNodes`; наявні глобальні реєстрації підтримуються за замовчуванням, тоді як `ResearchDocument` вимикає успадкування.

Необроблений HTML та непідтримувані конструкції залишаються інертними з діагностикою вихідного тексту. Непідтримувані рушії діаграм зберігають свій вихідний код; Pintora не інтерпретується як Mermaid. TeX виконується з вимкненим режимом довіри (trust) та обмеженнями на розгортання макросів і розмір. Вихідний код Mermaid не може змінювати конфігурацію рендерера; відрендерений SVG очищується та відображається як ізольоване SVG-зображення, зберігаючи стилі макета без вставляння контрольованого документом CSS на сторінку. Активні елементи та посилання видаляються; межа зображення браузера блокує скрипти та зовнішні ресурси. Зміни теми виконуються послідовно. Діаграми центруються до їхньої природної ширини та зменшуються до 75% на вузьких екранах перед увімкненням горизонтального прокручування; користувацькі рендерери можуть повторно використовувати `diagramMediaStyle(viewBox, fit)` та `useDiagramFontRevision(fontFamily)` з `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"` під час рендерингу контенту, що використовує явні якорі заголовків `{#id}` та фрагментні посилання з простором імен. Для рендерингу недовірених або приватних повідомлень компонент `Markdown` із `@omnitron-dev/prism/components/content-renderer` підтримує `embeddedMedia="text"`, щоб відображати описи зображень і водночас залишати звичайні посилання клікабельними. Обмеження вихідного коду/AST/блоків/ребер лімітують прийняті вхідні дані, **а не час виконання**: Mermaid працює в головному потоці браузера. Віджети, якими володіє хост, мають самостійно дотримуватися політик хоста щодо доступності, ресурсів, мережі та дозволів. Цей рендерер забезпечує візуальне представлення, а не перевірку доведень чи доменно-специфічну семантику доведень. Хост відповідає за незмінну ідентифікацію ревізій, перевірку дайджестів, авторизацію та публікацію. Невідомі або збійні блоки зберігають вихідний код замість того, щоб видавати себе за успішно перевірені.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="uk" />

Блоково-орієнтований науковий редактор, який використовує Tiptap/ProseMirror і той самий контракт для Markdown, формул, діаграм і віджетів, що й `ResearchDocument`.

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

`initialSource` навмисно є лише початковим значенням, а не керованим рядком на кожне натискання клавіші. Замініть React `key` під час завантаження іншої редакції або явного узгодження конфлікту. `onChange` отримує синхронний незмінний об'єкт `ResearchSnapshot` (`format`, `blocks`, `getSource()`); операція збереження не чекає на оновлення з debounce. Зберігайте повернений Markdown, а не внутрішній JSON ProseMirror. Хост володіє ревізіями, авторизацією, запитами на збереження, конфліктами та спільною роботою.

| Проп | Призначення |
| ---- | ----------- |
| `initialSource` | Початковий Markdown. Для незмінених блоків зберігається оригінальний вихідний текст. |
| `onChange` | Знімок транзакції; зберігайте останній знімок у `ref`, щоб уникнути повторного рендерингу всього застосунку. |
| `ref` | `getSnapshot()` та `focus()`. |
| `readOnly` | Блокує як елементи керування, так і редаговану поверхню. |
| `maxSourceLength` | Обмеження довжини вихідного тексту в кодових одиницях UTF-16, обмежене глобальним лімітом парсера досліджень. |
| `labels`, `previewLabels` | Елементи керування редактора та спільні підписи наукового попереднього перегляду. |
| `widgets` | Явний ізольований реєстр `ResearchWidgets`. |
| `insertions` | Додаткові рецепти блоків `{ id, label, source, keywords? }`, надані хостом. |
| `blockControls` | Показувати одну контекстну панель керування блоком (за замовчуванням `true`). Команди клавіатури залишаються доступними, навіть коли її приховано. |
| `className`, `sx` | Налаштування відображення, сумісне з темою. |

Введіть `/` у порожньому абзаці, щоб відкрити палітру вставлення. Заголовки, списки, списки завдань, код, вбудовані формули та прості таблиці GFM мають редаговану структуру. Блокові формули, діаграми, зареєстровані віджети та непідтримуваний синтаксис зберігають вихідний код як атомарні блоки з науковим попереднім переглядом і діалогом редагування вихідного коду. Контекстна бокова панель (gutter) пропонує вставлення та меню блоку біля блоку, на який наведено курсор або який вибрано. Перетягніть маркер (grip), щоб змінити порядок; на сенсорних пристроях використовуйте меню. Сполучення Ctrl/Command + Alt + Up/Down переміщує поточний блок без вказівного пристрою. Усі три способи використовують спільні транзакції ProseMirror на основі ідентифікаторів, відхиляють застарілі ідентифікатори та зберігають курсор усередині переміщеного абзацу. Кожна окрема операція над блоком є самостійним кроком скасування (undo), відокремленим від сусіднього набору тексту. Підписи `blockMenu` та `dragBlock` можна локалізувати. Для документа монтується лише одна бокова панель; науковий контент не копіюється в друге редаговане дерево DOM. Редагування всього документа та вихідного коду окремого блоку є явними операціями. Перемикання в режим `readOnly` закриває відкриті діалоги редагування та блокує команди транзакцій. Непідтримувані об'єднання комірок таблиць (spans) та операції, що перевищують ліміти, відхиляються, а не мовчки сплющуються чи обрізаються.

Незаймані блоки зберігають оригінальні закінчення рядків і синтаксис. Відредаговані підтримувані блоки серіалізуються з екрануванням Markdown. Це **не** є гарантією точного побайтового збереження після кожного редагування: перенесення через HTML-буфер обміну може канонізувати звичайний Markdown. Атоми формул, непрозорий науковий вихідний код і підтримуване форматування зберігаються. Посилання у стилі виносок (reference-style), вирівняні таблиці та невідомі конструкції залишаються блоками вихідного коду замість деструктивного наближення. Сесійні ідентифікатори блоків не є стабільними ідентифікаторами публікації чи цитування; зберігайте незмінну ідентичність редакції та локатори вихідного тексту в моделі застосунку.

Наукові попередні перегляди активуються поблизу видимої області (viewport). React не перерендерює батьківський документ під час кожної транзакції; серіалізація незмінених блоків кешується за незмінним вузлом ProseMirror. Серіалізація та структурна валідація все одно мають витрати, пропорційні розміру документа, а React node views також мають свою вартість. Вимірюйте затримку введення в браузері окремо від парсингу чи серіалізації; жодних гарантій щодо константного часу редагування чи довільного розміру документа не надається.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="uk" />

Налаштовувана поверхня React Flow для типізованих відношень знань. Модель даних
не залежить від координат вузлів React Flow. Відношення є повноцінним вузлом з
упорядкованими, іменованими вхідними та вихідними входженнями; воно не
сплющується у непов'язані попарні ребра.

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

Компонент не сертифікує відношення. Хост визначає, чи представляє воно
цитування, гіпотезу, виведення чи інше відношення. Повторювані учасники в
різних ролях зберігаються, а цикли дозволені. Валідація вхідних даних відхиляє
дублікати ідентифікаторів та висячі посилання. Ідентифікатори сутностей і
відношень мають незалежні простори імен.

| Властивість | Призначення |
| ---- | ------- |
| `data` | `KnowledgeGraphData` із сутностями та відношеннями. |
| `visibleBudget` | Максимальна кількість видимих вузлів сутностей і відношень; за замовчуванням 300. |
| `labels` | Локалізовані елементи керування, інструкції та діагностика. |
| `onSelect` | Вибір сутності або відношення, включно зі скиданням вибору. |
| `layout` | Координати, передані хостом для `KnowledgeProjection`. |
| `onLayoutChange` | Візуальні координати після перетягування; не є семантичною мутацією графа. |
| `renderDetails` | Інспектор хоста для вибраного об'єкта. |
| `height` | Висота мапи, за замовчуванням 560px. |
| `edgeLabelGap` | Мінімальний відступ у просторі полотна між виміряними мітками ролей та вузлами; за замовчуванням 8. |
| `edgeLabelMaxWidth` | Максимальна ширина мітки до перенесення в одиницях полотна; за замовчуванням 240. |
| `className`, `sx` | Стилізація та інтеграція з темою. |

Індекс із можливістю пошуку та мапа мають спільний вибір. Елемент керування
розгортанням відкриває доступну повноекранну робочу область, діалогове вікно
якої отримує свою доступну назву з видимого заголовка графа (`aria-labelledby`),
зберігаючи вибір і розташування; клавіша Escape або кнопка згортання закриває
діалогове вікно та повертає фокус клавіатури на кнопку розгортання
(`labels.title`, `labels.expand` і `labels.collapse` локалізують ці елементи
керування). Доступні з клавіатури елементи керування індексом та подання списку
забезпечують альтернативу просторовій навігації. Обмежене сусідство допускає
відношення лише разом з усіма його кінцевими точками. Інтерфейс користувача явно
повідомляє про пропущені відношення. Великий граф починається з індексу, з якого
користувач обирає сусідство; відсутність ребра на такому поданні не означає
відсутності зв'язку. Передавайте лише авторизовані дані: цей бюджет
відображення не є контролем доступу, обмеженням сховища чи заміною серверної
пагінації. Типова сітка є детермінованим початковим розташуванням, а не
причинно-наслідковим упорядкуванням. Використовуйте `entityNodeId` і
`relationNodeId` під час передавання координат.

Мітки ролей використовують спільний шар виміряного розміщення. Кожне
впорядковане входження зберігає свій повний текст та ідентичність, включно з
повторюваними учасниками. Prism вимірює відрендерений прямокутник мітки,
переносить довгі ролі та розміщує прямокутники так, щоб вони не перекривали інші
мітки й вузли. Зміщені мітки мають пунктирну виноску до середини власного шляху.
Розміщення є детермінованим для виміряної геометрії; воно не гарантує глобально
мінімального компонування та не кодує семантичний пріоритет через позицію.

Компонент перераховує розміщення, коли змінюються шляхи, текст, шрифти або
розміри вузлів. Панорамування та масштабування трансформують ту саму світову
геометрію. Елемент керування вписуванням ураховує мітки поза межами вузлів;
подальші редагування зберігають область перегляду користувача. Усі допущені
ребра залишаються змонтованими, щоб відсікання областю перегляду не могло
непомітно відкинути ролі або змінити їхнє розміщення. `visibleBudget` усе одно
обмежує допущену проєкцію інцидентності. Виберіть лінію, щоб оглянути її
відношення та повний упорядкований список портів; індекс із пошуком залишається
клавіатурною альтернативою. Використовуйте `useKnowledgeNavigation` з
`@omnitron-dev/prism/components/knowledge-graph` для керування вкладеною
навігацією сусідством (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`,
`KnowledgeViewport`) зі збереженням фокусу.

### Вибір рушіїв та область застосування {#engine-choices-and-scope}

Науковий редактор розширює наявний стек Tiptap/ProseMirror, уникаючи другої
несумісної моделі документа. BlockNote надає готовий блоковий інтерфейс на базі
ProseMirror; Lexical пропонує інший стан редактора та систему плагінів;
Slate/Plate, Milkdown, Editor.js і Quill мають інші контракти інтеграції.
Жоден із них не є автоматично швидшим для такого навантаження. Обраний підхід
об'єднує дизайн MUI, що належить хосту Prism, збереження Markdown та науковий
рендеринг під одним контрактом. [Настанови щодо
продуктивності](https://tiptap.dev/docs/guides/performance) Tiptap лягли в
основу підписок на транзакції та ізольованого рендерингу React.

React Flow використовується для інтерактивних діаграм відношень із можливістю
інспектування. Його [настанови щодо
продуктивності](https://reactflow.dev/learn/advanced-use/performance) визначають
використання стабільних компонентів вузлів, мемоїзованих проєкцій та обмежених
подань. Рендерери на Canvas або WebGL, як-от Cytoscape чи Sigma, залишаються
можливим вибором на рівні хоста для агрегованих оглядів після вимірювання
фактичного масштабу. Поточний компонент не є необмеженим полотном на мільйон
вузлів чи рушієм семантичного виведення. Обидва компоненти підтримують мітки,
дані, політики та реєстри розширень, що належать застосунку; жоден із них не
вимагає конкретного предметно-орієнтованого бекенду.

Дослідницький редактор Prism — це незалежно реалізований інтерфейс на
відкритому ядрі Tiptap/ProseMirror. Він не містить платного шаблону Tiptap
Notion. Стиль взаємодії з блоками не є форматом зберігання чи моделлю
доведення. Спільна робота в реальному часі, довговічні ідентифікатори блоків,
офлайн-чернетки, предметно-орієнтовані семантичні команди та перевірка доведень
вимагають явних протоколів хоста і не передбачаються самими елементами
керування блоками. Браузерний набір приймальних тестів охоплює реальне
перетягування, переміщення з клавіатури, вузькі темні макети, доступність та
точні серіалізовані знімки вихідного тексту. Окремий тестовий приклад введення
тексту на 2000 блоках фіксує інтервали від beforeinput до кадру анімації; це
локальні діагностичні вимірювання, а не польовий показник INP і не твердження
про найшвидший редактор.

## Вибірковий імпорт компонентів {#opt-in-component-imports}

Console імпортує свої компоненти через окремі точки входу пакета. Кожна точка входу містить як JavaScript, так і оголошення типів в опублікованій збірці, тож застосунки можуть використовувати навігацію, сповіщення та таблиці даних без завантаження мап або редакторів форматованого тексту.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Наведені нижче групи компонентів можна імпортувати незалежно:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

Використовуйте `@omnitron-dev/prism/core` для `PrismProvider` і його базових хуків, `@omnitron-dev/prism/layouts` для компонування макетів, `@omnitron-dev/prism/state` для сховищ та `@omnitron-dev/prism/auth` для обмежувачів доступу. Мапи та редактори зберігають свої наявні явні підшляхи й можуть завантажуватися лише на тих маршрутах, де вони потрібні. Кореневий barrel-файл залишається сумісним, проте вибірковий імпорт дає споживачеві точніший контроль над графом залежностей.

## Дивіться також {#see-also}

- [Блоки](./blocks.md) — повносторінкові композиції, побудовані з компонентів
- [Макети](./layouts.md) — компоненти оболонки
- [Форми](./forms.md) — `<Field>` та форми на основі схем
- [Каталог хуків](./hooks-catalog.md) — понад 25 React-хуків
- [Тема](./theme.md) — кольори, типографіка, темний режим
