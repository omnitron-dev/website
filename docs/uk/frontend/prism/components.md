---
sidebar_position: 2
id: "uk/frontend/prism/components"
slug: "/uk/docs/frontend/prism/components"
title: "Каталог компонентів"
description: "Покомпонентний довідник для віджетів у Prism."
locale: "uk"
canonicalId: "frontend/prism/components"
canonicalSha256: "f4023e5e312fb93b"
---

# Каталог компонентів {#components-catalog}

Оберіть завдання, спробуйте приклад і відкрийте **Вихідний код**, щоб переглянути TypeScript.
Довідник залишається доступним навіть із вимкненим JavaScript.

| Завдання | Перейти до |
| --- | --- |
| Пояснити помилку або показати прогрес | [Статус і зворотний зв'язок](#status--feedback) |
| Запропонувати перезавантаження без втрати чернетки | [Сповіщення про оновлення](#update-notices) |
| Представити записи | [Відображення даних](#data-display) |
| Переходити між екранами | [Навігація](#navigation) |
| Зібрати введені дані | [Форми](#input--form) |
| Організувати сторінку | [Утиліти макетів](#layout--utility) або [макети сторінок](./layouts.md) |
| Зібрати робочий простір для документів | [Макет документа](#doclayout) або [робочі простори для досліджень](./research.md) |

Використовуйте [блоки](./blocks.md) для готових секцій екрана.
Перевірте [імпорти](#per-component-subpaths) та [роботу з клавіатурою](#accessibility--across-the-catalog)
перед інтеграцією компонента.

## Статус і зворотний зв'язок {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Цей приклад починається у валідному стані. Оберіть **Показати помилку валідації**, щоб переглянути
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
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Візуальна насиченість |
| `icon` | `ReactNode \| false` | (визначається автоматично) | Перевизначення (або `false`, щоб приховати) |
| `closable` | `boolean` | `false` | Показувати кнопку закриття |

**`<FormAlert>`** — це канонічний компонент для **вбудованих** помилок
форми — спливні сповіщення (toast/snackbar) призначені для тимчасових фонових
подій. За замовчуванням має `severity="error"`; передавайте повідомлення як
**children** (властивості `error` немає). Використовуйте в парі з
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
застосунок і рендерьте його сповіщення над маршрутизатором. Функція зчитування належить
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

Наведена вище функція зчитування порівнює лише ідентифікатори збірок. Для технічного обслуговування використовуйте надійну
кінцеву точку статусу, яка явно авторизує або завершує утримання. Визначте спосіб
відображення кожного стану, перш ніж вмикати блокувальну відповідь.

| Знімок стану | Що бачить користувач | Коли змінюється |
| --- | --- | --- |
| `current` | Без сповіщення | Також початковий серверний знімок до першого зчитування. |
| `scheduled` | Неблокувальне оголошення | Необов'язкове значення `checkAt` у мілісекундах епохи запитує повторне зчитування. Його досягнення не може розпочати утримання. |
| `holding` | Модальне вікно з обов'язковим `title` | Підтверджений статус або `updates.hold(data)` після автентифікованої відмови через технічне обслуговування. |
| `unconfirmed` | Блокувальне сповіщення залишається відкритим | Зчитування не вдалося або під час утримання втрачено з'єднання. Запропонуйте `updates.refresh()`. |
| `available` / `load-error` | Неблокувальне сповіщення з наданою вами дією | Інша збірка або помилка попереднього завантаження Vite. Сама лише помилка ресурсу не може довести наявність оновлення. |

`useUpdateMonitor` запускає та звільняє спостерігач разом зі своїм компонентом.
Інтервали за замовчуванням становлять 60 секунд у звичайному режимі та 5 секунд під час блокування.
Час очікування зчитування спливає через 5 секунд. Приховані або офлайн-вкладки припиняють опитування і
перевіряють знову після повернення. Саме лише невдале зчитування не може зняти утримання. Залишайте
форму змонтованою за модальним вікном. Натискання Escape та кліки по фону не можуть закрити
його. Монітор ніколи не перезавантажує вкладку і не повторює операцію користувача.
Дивіться, як [Console обробляє невдалий маршрут](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` також експортує `<NotificationCenter>` —
доступний з клавіатури діалог сповіщень, який використовується в Console та спільних
робочих просторах для досліджень. Відкриття діалогу ніколи не позначає елементи як прочитані автоматично;
хост надає авторизовані елементи з пагінацією `items: NotificationCenterItem[]`,
`unreadCount`, стан фільтра `unreadOnly`, зворотні виклики `onOpenItem`, `onMarkRead` та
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

Тимчасові глобальні сповіщення. `<PrismProvider>` **не** монтує
хост спливних сповіщень (snackbar) автоматично — обгорніть ваш застосунок у `<SnackbarProvider>` (із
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
`maxSnackbars` та `sx` на `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="uk" />

`<ConfirmDialog>` — це контрольований компонент: передавайте `open` /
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

`onConfirm` може бути асинхронним — передайте `loading`, щоб показати індикатор завантаження,
поки операція виконується. Також експортується пресет `<DeleteDialog>`.

Для тривалих операційних перевірок, де заголовок і кнопки рішення мають залишатися
видимими під час прокручування свідчень, `@omnitron-dev/prism/components/confirm-dialog`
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

Не передавайте `onClose`, поки перевірку не можна безпечно закрити; фокус повертається до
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

Індикатор завантаження на всю область перегляду — типове використання як fallback для Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Передайте `portal` для рендерингу через портал або перевизначте
індикатор прогресу через `slots.progress` / `slotProps.progress`.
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
окремі експорти `<CardSkeleton>` та `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="uk" />

Дружня картка порожнього стану. Використовуйте її в кожному списку, який може бути порожнім.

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

Перехоплює синхронні помилки рендерингу. Не перехоплює асинхронні помилки або помилки
обробників подій — вони проходять через глобальні обробники помилок вікна.
Не передавайте `fallback`, щоб використовувати вбудований екран помилки (з деталями
стеку в режимі розробки).

Розмістіть запобіжник маршруту навколо outlet і тримайте постійні редактори
поза ним. Якщо нове значення `resetKeys` спричиняє збій, запобіжник
показує fallback один раз. Наступна зміна ключів скидає вже
видимий fallback. Це запобігає повторним спробам завантажити невдалий маршрут під час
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

Лінійний і круговий варіанти; визначений (determinate) та невизначений (indeterminate)
режими. (Єдиного експорту `<Progress>` немає — обирайте
конкретний компонент.)

`CountdownRing` веде зворотний відлік до **кінцевого терміну** (`Date` або рядок
ISO), а не протягом певної тривалості: він переживає повторне монтування та
перехід вкладки у фон, з чим таймер тривалості не справляється.
`totalMs` — це лише знаменник для заповненої частки: не передавайте
його, і кільце почнеться повним. Воно перемикається на `warningColor` нижче
`warningThresholdMs` і на `expiredColor` після завершення кінцевого терміну.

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

`StatCard` приймає `label` та `value` (обидва обов'язкові), а також `change` (відсоток, що відображається з напрямком зміни), `icon`, `color`, `subtitle` та `loading`. Він розширює `Omit<CardProps, 'children'>`, тому `title` є валідною властивістю — успадкованою від `Card` — але це *заголовок картки*, а не статистичний показник. Плитка, якій передано `title` і `total`, відрендерить заголовок із порожнім показником під ним, через що неправильна пара на перший погляд не виглядає зламаною. У вузьких контейнерах `StatCard` використовує вбудований контейнерний запит (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`, якщо передано `icon`): текстова колонка акуратно переноситься (`minWidth: 0`, `overflowWrap: 'anywhere'`), скелетони завантаження обмежуються `maxWidth: '100%'`, а декоративна обгортка `icon` (`aria-hidden="true"`) автоматично приховується за ширини менше `10rem`.

| Властивість | Тип | За замовчуванням | Примітки |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Візуальна виразність |
| `title` | `ReactNode` | — | Заголовок картки |
| `subheader` | `ReactNode` | — | Підзаголовок картки |
| `headerAction` | `ReactNode` | — | Слот у верхньому правому куті заголовка |
| `actions` | `ReactNode` | — | Рядок дій у нижній частині |
| `disablePadding` | `boolean` | `false` | Прибрати внутрішні відступи вмісту |

`Card` розширює компонент `Card` із MUI, тому властивості MUI (`onClick`, `elevation`, `sx`, …) передаються наскрізно. Також експортуються `CardSection` та `StatCard`. Картки зазвичай розташовують у `<Grid>` — сам `<Card>` не керує розміткою.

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

| Властивість | Тип | За замовчуванням | Примітки |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | URL зображення; за відсутності використовуються ініціали |
| `name` | `string` | — | Використовується для ініціалів і тексту `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Точка індикатора статусу |
| `badge` | `ReactNode` | — | Кутовий бейдж (наприклад, лічильник) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Резервний варіант є **детермінованим** — однакове ім'я завжди дає той самий колір та ініціали, тому користувачів можна візуально розрізнити навіть без фотографій.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="uk" />

`<Badge>` є обгорткою над MUI Badge (використовуйте `badgeContent` / `variant="dot"`). Для накладання лічильника зручнішим є допоміжний компонент `<CountBadge>` (з `count` / `max`); `<StatusDot>` рендерить окрему точку статусу:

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

`max` обмежує відображуване значення із суфіксом `+` (`99+`); `variant="dot"` показує кольорову точку без числа.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="uk" />

Низькорівнева таблиця. Для більшості таблиць у застосунку краще використовувати [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) або `<AdminDataTable>` (повторно експортований із `components/admin-filters`), які додають фільтрацію, сортування, пагінацію та дії над рядками.

`<Table>` керується конфігурацією — передайте `columns` + `data` (це не композиція у стилі MUI із `<TableRow>` / `<TableCell>`):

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

Починаючи з Prism 0.4.13, встановіть `rowHeader: true` для колонки, яка ідентифікує кожен запис. Її клітинки стають нативними заголовками рядків, щоб екранний диктор міг ідентифікувати запис під час читання значення в іншій колонці.
Компонент також підтримує властивості `selectable`, `sortable`, `paginated` і `loading` (див. `TableProps`). І `Table`, і `AdminDataTable` використовують обмежений, доступний для фокусування з клавіатури `TableViewport` із локалізованим параметром `scrollLabel`.
Пагінація залишається поза межами прокручуваної області й адаптується до ширини контейнера; `maxHeight` обмежує висоту рядків. Фіксовані клітинки заголовка використовують непрозору поверхню теми.
Рядки з `onRowClick` приймають Enter і Space, коли фокус перебуває на самому рядку; події клавіатури від вкладених елементів керування зберігають свою початкову поведінку.

Використовуйте `TableColumn.minWidth` або `sx` таблиці для забезпечення читабельності колонок. `AdminDataTable` приймає `minWidth` для таблиці та `ColumnDef.minWidth` для окремих колонок. Для складеної таблиці MUI використовуйте той самий viewport напряму:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Тримайте пагінацію поза межами `TableViewport`. Він забезпечує область прокручування, а не дані рядків, сортування чи другу реалізацію пагінації.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="uk" />

Обгортка для ApexCharts зі стандартними налаштуваннями, адаптованими до теми.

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

`useChart` об'єднує ваші перевизначення зі стандартними налаштуваннями теми Prism (кольори, лінії сітки, підказки, шрифти). Завжди використовуйте його замість передавання сирих параметрів ApexCharts — це забезпечує узгодженість оформлення.

Окрема точка входу `components/chart` тримає графіки поза основним експортом компонентів застосунку. Бібліотека побудови графіків завантажується ліниво. Числові значення висоти резервують місце під графік під час завантаження; обгортка може стискатися всередині робочих областей flex/grid. Підказки та легенди успадковують активну тему, включно з користувацькими префіксами CSS-змінних. `prefers-reduced-motion` вимикає анімації, навіть якщо їх увімкнув викликач.

Для операційних часових рядів використовуйте прямі лінії, явні одиниці вимірювання та мітки локального/UTC часу. `{ x, y: null }` позначає відсутні вимірювання; не підставляйте нуль і не з'єднуйте довгі прогалини. Забезпечте доступну назву (`role="img"`, `aria-label`) і табличну альтернативу, коли важливі точні значення. Елементи керування вибором мають бути звичайними кнопками поза зображенням, доступними з клавіатури. `ChartLegends` переносить довгі підписи.

Підтримувані значення `type`: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (Типу `column` немає — використовуйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="uk" />

Слайди передаються як **дочірні елементи** (не через властивість-масив `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Властивість | Тип | За замовчуванням |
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

Керуйте станом відкриття та індексом за допомогою `useLightbox`, а потім передайте `getLightboxProps()` через spread у `<Lightbox>` (який приймає масив `slides`). Властивості `controller` немає:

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

Навігація з клавіатури (стрілки, Esc), елементи керування масштабом, мініатюри, лічильник, опціональні кнопки завантаження/поширення.

### Вибір точки на карті {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="uk" />

Оберіть точку на локальному шарі GeoJSON, перемістіть карту або очистіть вибір. Приклад працює з пакетованим воркером карти та власними даними.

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

Додає: контейнер зі співвідношенням сторін через `ratio` (без зсуву розмітки), резервний вміст у разі помилки (URL `fallbackSrc` або `ReactNode` у `fallback`), ліниве завантаження за замовчуванням (вимикається за допомогою `disableLazy`) та опціональний `placeholder` під час завантаження. (Назва властивості — `ratio`, а не `aspectRatio`.)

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

Кожен тег має формат `{ id, name, slug, postCount, … }`; хмара масштабує розмір тегів пропорційно до `postCount`. `variant="list"` натомість рендерить ранжований список. `onTagClick` отримує повний об'єкт тегу.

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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Ланцюжок навігаційних крихт |
| `heading` | `string` | — | Заголовок сторінки над крихтами |
| `activeLast` | `boolean` | `false` | Залишати останню крихту клікабельною |
| `backHref` | `string` | — | Показує стрілку повернення перед заголовком |
| `action` | `ReactNode` | — | Слот для дій праворуч |
| `linkComponent` | `ElementType` | — | Компонент `Link` маршрутизатора для клієнтської навігації |

Передайте `linkComponent` (наприклад, `Link` із react-router), щоб посилання навігаційних крихт працювали на боці клієнта. Для батьківських елементів указуйте реальні адреси призначення, а поточну сторінку залишайте без `href`. Поточна сторінка позначається атрибутом `aria-current="page"`. На цьому сайті застосовано виправлення Prism, яке зберігає читабельність обох рівнів в активній темі ще до гідратації.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="uk" />

Випадне меню. Поєднується з `<IconButton>` або будь-яким тригером:

`<Menu>` керується конфігурацією — передайте `items` (масив `MenuItemDef[]`), а станом відкриття та прив'язкою керуйте через хук `useMenu`. Окремих дочірніх компонентів `<MenuItem>` / `<MenuDivider>` немає:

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
Також експортується варіант `<ContextMenu>` для контекстних меню за правим кліком.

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

Конструктор навігації для бічної панелі. Компонент `<DashboardLayout>` використовує його внутрішньо, але ви можете застосовувати його окремо:

Керується властивістю `data` — масивом секцій, кожна з яких містить необов'язковий `subheader` та масив `items` (активний стан визначається автоматично на основі маршрутизатора):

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` — це явні варіанти розташування.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="uk" />

Смужка завантаження у верхній частині сторінки — відображається під час переходів між маршрутами. Передайте їй поточний `pathname` (і за потреби `search`) із маршрутизатора; індикатор завершується, коли ці значення змінюються:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (за замовчуванням 100 мс) запобігає миготінню під час швидких переходів.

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

За замовчуванням орієнтація горизонтальна; передайте `orientation="vertical"` для бічного покрокового індикатора. `StepperActions` + `useStepper` забезпечують логіку кнопок «Далі», «Назад» і «Скинути».

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="uk" />

Окремого компонента `<Tab>` немає. Ви можете або передати в `tabs` масив об'єктів `{ value, label, content }`, або скомпонувати дочірні елементи `<TabPanel>` — `<Tabs>` формує панель вкладок із `value` / `label` кожної панелі та відображає активну з них. `onChange` отримує нове значення безпосередньо.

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

Хук `useTabs` керує станом активного значення, коли вам потрібно робити це поза межами компонента.

Некеровані вкладки обирають доступний елемент. Якщо всі елементи вимкнено, активної панелі немає. Для попереднього перегляду в режимі лише читання або подання, що очікує на гідратацію, зберігайте вибір у керованому стані `value` та `onChange`. Обраний вміст залишається читабельним, доки `disabled` блокує введення; подальше ввімкнення вкладок зберігає цей вибір.

Щоб зробити окремі вкладки закриваними, встановіть `closable: true` для кожного елемента та передайте `onClose(value)`. Іконка закриття є частиною відповідної вкладки, а клавіша **Delete** надсилає запит на закриття, коли вкладка перебуває у фокусі. Клік по кнопці закриття не робить неактивну вкладку активною. `closeDisabled` призупиняє можливість закриття, залишаючи вибір вкладки доступним; `closeLabel` задає локалізовану назву для засобів доступності. Ті самі параметри працюють і для дочірніх елементів `TabPanel`. Закриття є запитом: сторона виклику відповідає за підтвердження та видалення, а також за вибір активної вкладки в керованому режимі. Після видалення фокус переходить на наступну доступну вкладку або на попередню, якщо закрито останню. Коли видалено всі вкладки, сторона виклику має перевести фокус на елемент керування створенням або іншу логічну наступну дію. За замовчуванням вкладки залишаються незакриваними.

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

Обгорніть вміст у `<ScrollSpyProvider>`, позначте кожну відстежувану область за допомогою `<ScrollSpySection id="…">` і зчитуйте видиму в області перегляду секцію з хука `useScrollSpy()` (`activeId`), щоб керувати власною навігацією. Універсального віджета навігації `<ScrollSpy items={…}>` немає:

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

Відстежує, яка секція перебуває в області перегляду, за допомогою `activeId`. Використовується на сторінках документації.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="uk" />

Прокручує вікно вгору щоразу, коли змінюється маршрут — передайте поточний `pathname` із маршрутизатора:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Цей компонент скидає прокрутку під час навігації — це не плаваюча кнопка «повернутися вгору». Для неї дивіться хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="uk" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кросбраузерна стилізація нативної прокрутки. На пристроях із точним вказівником повзунок прозорий у стані спокою та з'являється при наведенні курсора на контейнер або при фокусі з клавіатури всередині нього. Зміна видимості не змінює розмір області прокрутки. Сенсорне введення та режим примусових кольорів залишають нативні елементи керування доступними для виявлення.

`autoHide` за замовчуванням має значення `true`; встановіть `autoHide={false}`, щоб повзунок відображався постійно. `hideScrollbar` усе ще явно приховує смугу прокрутки, зберігаючи можливість прокручування. Спільний базовий CSS забезпечує таку саму поведінку для вкладених областей із переповненням.

## Введення та форми {#input--form}

### `Field` (простір імен: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="uk" />

`Field` — це **простір імен** полів введення, інтегрованих із react-hook-form:
ви використовуєте `<Field.Text>`, `<Field.Select>`, `<Field.Number>` тощо,
а не єдиний поліморфний елемент `<Field>`. Кожне поле зчитує дані з
навколишнього `FormProvider` бібліотеки react-hook-form за допомогою `name`:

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

Серед доступних елементів — `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` та інші.

Кожне текстове поле розширює властивості `TextField` із MUI, додаючи такі параметри:

| Властивість | Тип | Примітки |
| ---- | ---- | ----- |
| `name` | `string` | Прив'язується до поля react-hook-form (обов'язково) |
| `rules` | `RegisterOptions` | Правила валідації react-hook-form для конкретного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Успадковано від MUI `TextField` |

Якщо обгорнути форму в [`<SchemaProvider>`](./forms.md), повідомлення
схеми Zod передаватимуться до полів (із підтримкою i18n); `rules`
перевизначає їх на рівні окремого поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="uk" />

Невеликий бейдж статусу або категорії (не HTML-тег форми `<label>`). Використовуйте
`color` + `variant` для індикаторів статусу; `StatusLabel` і
`BooleanLabel` є готовими пресетами:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Ізольована точка входу — `@omnitron-dev/prism/components/label`. Доступні варіанти:
`soft` (за замовчуванням), `filled`, `outlined` та `inverted`. Кольорові мітки
варіанта `soft` обчислюють контрастність відносно своєї напівпрозорої заливки,
накладеної на поверхню `paper` поточної теми, а не лише відносно самого кольору `paper`.
Вони добирають тон із контрастністю щонайменше 4.5:1 для дрібного тексту, використовуючи
за потреби розширену тональну шкалу Prism. Це також охоплює пресети з інвертованими
тональними ролями в темному режимі. Мітки варіанта `inverted` використовують для
порівняння власну білу поверхню.

Кольори залишаються прив'язаними до CSS-змінних теми та користувацького префікса.
Звичайні палітри MUI без відповідного тону або брендові кольори, які може
обчислити лише браузер, повертаються до семантичного тексту. `sx` може
перевизначити оформлення; змінюючи колір поверхні або тексту, перевіряйте
підсумкову контрастність. Поряд із кольором зазначайте текстовий стан і
використовуйте розбірливий розмір тексту в масштабованих візуалізаціях.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="uk" />

Поле пошуку із затримкою (`debounce`) та кнопкою очищення:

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

Коли `debounce > 0`, `onChange` викликається через зазначену кількість мілісекунд
після того, як користувач припиняє вводити текст (отримує вихідний рядок) — це
позбавляє потреби підключати `useDebounce` у кожному місці виклику. Кнопка очищення
вбудована. `aria-label` задає ім'я поля незалежно від його заповнювача (`placeholder`);
`clearTooltip` задає підказку для кнопки очищення.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="uk" />

`<DateRangePicker>` — це діалогове вікно, кероване хуком
`useDateRangePicker`: розгорніть результат хука через spread-оператор у компонент
(дати мають тип значень Day.js):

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

`variant` може бути `'input'` (за замовчуванням) або `'calendar'`; передайте
`translations`, щоб локалізувати діалогове вікно. Також експортується компонент
`<DateRangeInput>` (вбудована форма з двома полями).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="uk" />

Для введення тривалості (TTL, таймаути). Значення задається **у секундах**
(`null` = постійно/безстроково):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` отримує `number | null` (у секундах). Передайте `labels`,
щоб локалізувати назви одиниць виміру.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="uk" />

Випадний список країн за стандартом ISO 3166 із прапорами та пошуком. Він
**не містить вбудованих ресурсів** — споживач передає список `options` (та
за бажанням функцію `getFlagSrc`); Prism не додає до бандлу жодних даних про країни:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значення та подія зміни мають формат дволітерного коду ISO 3166-1 alpha-2 у нижньому регістрі.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="uk" />

Редактор форматованого тексту на базі TipTap і рендерер лише для читання.
Властивість `toolbar` приймає **пресет** (`'full' | 'standard' |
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

Зміни передаються синхронно під час транзакції редактора; затримку (`debounce`)
для ресурсоємного збереження або попереднього перегляду реалізуйте на боці хоста,
а не в основній чернетці.

Формат збереження — JSON-документ TipTap: він портативний між режимами
редагування й перегляду, індексується для повнотекстового пошуку та безпечніший за
сирий HTML. (Експорт рендерера має назву `TipTapRenderer` — зверніть увагу на велику літеру T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="uk" />

Використовуйте окрему точку входу для відображення збережених документів TipTap, Markdown або HTML. Імпортуйте таблицю стилів один раз у точці входу застосунку, якщо вміст містить підсвічений код. Рендерер обирає формат на основі отриманого вмісту.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Властивості: `content`, `compact`, `className`, `sx`,
`markdownComponents` та `routerLinkComponent` (передайте `Link`,
інтегрований із маршрутизатором, щоб внутрішні переходи залишалися клієнтськими).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="uk" />

Палітра команд у стилі `Cmd+K`. Вона самостійно керує станом відкриття через
`triggerKey` (за замовчуванням `'k'` + мета-клавіша платформи) — достатньо передати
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

Кожна дія має структуру `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Нечіткий пошук виконується за `title` + `keywords`;
навігація клавішами зі стрілками + Enter; Esc закриває палітру. Передайте
`open` / `onOpenChange` для керованого режиму.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="uk" />

Панель фільтрів над адміністративними таблицями — підтримує типи фільтрів `search`,
`select`, `multi-select`, `date-range`, `boolean`, `number-range`. Стан
централізовано: оголосіть `filters` (масив `FilterConfig[]`), зберігайте єдиний
об'єкт `values` і оновлюйте його через один `onChange`:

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
адміністративних таблиць. (Окремого експорту `<AdminFilters>` і вбудованого
збереження як подання немає.) Елементи керування переносяться в межах доступної
ширини. Фільтр `search` розширюється, щоб зайняти вільний простір; селекти й
елементи діапазону стискаються перед тим, як вийти за межі контейнера. На одну
панель використовуйте одне поле пошуку із затримкою (`debounce`).

Діапазони дат зберігають `<key>From` і `<key>To`; числові діапазони зберігають
`<key>Min` і `<key>Max`. Оновлення діапазону дат передає обидві межі в одному
виклику `onChange`, зберігаючи решту значень фільтрів. Передайте `dateRangeTranslations`
та `dateRangePickerTranslations` до `<FilterToolbar>`, щоб локалізувати поля введення
`date-range` і спливні календарі; властивість `placeholder` на окремому елементі
`date-range` перевизначає спільний заповнювач діапазону дат. Частково заповнений
діапазон, зокрема з числовим нулем, вважається активним і може бути скинутий.
`onReset` дає змогу хосту відновити власні значення за замовчуванням.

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

Використовуйте `width` для лівого/правого положення та `height` для верхнього/нижнього
(фіксованої властивості `size` немає). Варіанти задаються через `variant`:
- `temporary` (за замовчуванням) — накладається поверх вмісту, закривається при натисканні на фон
- `persistent` — зсуває вміст
- `permanent` — завжди видима

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="uk" />

Контейнер для вертикального стеку вмісту (узгоджений відступ `gap` між секціями,
опціональний `fill`). Він **не** рендерить заголовок або навігаційний ланцюжок —
розмістіть `<Breadcrumbs>` + заголовок над ним або використайте макет. Для
навігаційного ланцюжка використовуйте окремий компонент `<Breadcrumbs>` (описаний вище):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="uk" />

Використовуйте `DocSidebar` для сторінок і `DocSectionNav` для заголовків у межах
поточної сторінки. Надайте кожній сторінці стабільний ID та `href`, щоб її можна
було відкрити в іншій вкладці. Передайте ID поточної сторінки як `activeId`. Для
розділу, який лише групує теми, вкажіть його `children` і не задавайте `href`.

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
поточної сторінки. Користувацький індекс може використовувати таку саму поведінку.
Розмістіть його кореневий елемент **всередині** прокручуваного `nav` або `aside`.
Використовуйте стабільний заголовок та ID першого елемента на сервері й клієнті.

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
переходи за фрагментами в межах бічної панелі та ручне прокручування читача.
Серверний хук повертає порожній об'єкт за відсутності рендерера-збирача або коли
цю поведінку вимкнено. Якщо скрипти вимкнено, поточне посилання залишається
позначеним і придатним для використання.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="uk" />

`<Accordion>` керується конфігурацією — передайте масив `items` (дочірнього
компонента `<Accordion.Item>` немає). За замовчуванням відкритою може бути лише
одна панель; передайте `multiple`, щоб дозволити відкривати кілька панелей одночасно:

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

Модуль `animate` експортує `AnimateBorder` — компонент `Box` з анімованою
градієнтною рамкою — та `MotionLazy`, провайдер, що ліниво завантажує можливості
framer-motion (загальної обгортки появи на кшталт `<Animate type="fade-up">` немає):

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
`currentColor` — передайте будь-який CSS-колір, наприклад токен теми через `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Дає змогу тонувати іконки без експорту окремих файлів для кожного кольору.

### Панель налаштувань — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="uk" />

Вбудована панель налаштувань застосунку (режим теми, макет, кольорова палітра).
Обгорніть застосунок у `<SettingsProvider>`, змонтуйте `<SettingsDrawer>`
один раз і відкривайте її через хук `useSettingsDrawer` — єдиного
компонента `<Settings>` із властивостями `open`/`onClose` немає:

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

### Історія змін — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="uk" />

Відображає стрічку змін (єдиного компонента `<Changelog>` немає —
складайте `<ChangelogTimeline>` із дочірніх елементів `<ChangelogEntry>`):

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

Кожен інтерактивний компонент забезпечує:

- **Керування фокусом** — `useFocusTrap` у модальних вікнах і висувних панелях,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) під час закриття.
- **Навігація з клавіатури** — повноцінна підтримка для меню, вкладок,
  покрокових майстрів, палітри команд і лайтбокса.
- **Ролі ARIA** — коректні атрибути `role` / `aria-*`.
- **Текст для екранних дикторів** — стильовий помічник `srOnly`, `SkipLink` і
  `announceToScreenReader` (`@omnitron-dev/prism/core`) для кнопок лише з іконкою
  та індикаторів стану.
- **Зменшений рух** — анімації враховують `prefers-reduced-motion`.

Кнопки, поля введення та селекти успадковують основу доступності MUI v9,
що відповідає стандарту WCAG 2.1 AA «із коробки».

## Посилання `ref` (React 19) {#refs-react-19}

Кожен компонент Prism надає доступ до свого базового DOM-елемента через
стандартну властивість `ref`. React 19 передає `ref` безпосередньо через
властивості — обгортка `forwardRef` **більше не потрібна**, як і
виклик `React.forwardRef` на боці споживача.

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

Компоненти, які відкривають імперативний інтерфейс, додають тип дескриптора
через поле `ref?: Ref<HandleType>` у своєму інтерфейсі властивостей — та сама
зручність у місці виклику без шаблонного коду `useImperativeHandle` з боку споживача.

## Властивості слотів MUI v9 {#mui-v9-slot-props}

Для компонентів зі слотами (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) Prism повторно експортує API `slotProps` із MUI v9.
Застарілі форми `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
усе ще працюють для зворотної сумісності, але виводять попередження
про застарілість у режимі розробки MUI v9 — переходьте на `slotProps={{ input: { … } }}`
тощо під час оновлення кожного споживача.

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

Та сама міграція стосується Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`) та Autocomplete
(`componentsProps` → `slotProps`).

## Імпорт компонентів {#per-component-subpaths}

Використовуйте загальний файл реекспорту компонентів для наведених нижче елементів керування. В [індексі пакетів](../../reference/api-index.mdx) наведено окремі точки входу для більших функцій, як-от мапа та дослідницький редактор.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Також експортуються {#also-exported}

Ці компоненти експортуються з `@omnitron-dev/prism/components` і не мали
окремого опису вище. Наведено їхні реальні сигнатури замість вигаданих прикладів — бракувало лише згадки про їхнє існування.

### Списки та макет {#lists-and-layout}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Віртуалізований список на основі `@tanstack/react-virtual`. Вимірює рядки під час монтування, тому **підтримується змінна висота**, і рядок може розгортатися без порушення прокручування. `getKey` має бути стабільним — саме він зберігається при зміні порядку. Вказуйте `maxHeight`, коли висота батьківського контейнера не обмежена, наприклад усередині Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Обгортає кожен прямий дочірній елемент у клітинку сітки |
| `ContentRoot` | стилізований `div` | Типографічний контейнер, у який рендерер контенту виводить вміст |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навігація документацією](#doclayout) з необов'язковою компактною панеллю |

### Контент {#content}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | Рендерер Markdown, який використовується на сторінках контенту |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Один емодзі з набору без завантаження повного набору даних інструмента вибору |
| `FlagIcon` | `{ code, … }` | Прапор країни, як використовується в `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, що перемикається на іконку, якщо джерело не завантажилося |

### Зворотний зв'язок та накладення {#feedback-and-overlays}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Сповіщення безпосередньо в потоці контенту, а не на краю сторінки. Для помилок форм дивіться політику в [Формах](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для інтерфейсів, над якими немає `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Спливне вікно (popover), для якого створено `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Група аватарів із перекриттям та лічильником переповнення |

### Діаграми {#charts}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Рядки легенди, які можна використовувати окремо від діаграми |
| `ChartLoading` | `{ sx, className, type }` | Скелетон у формі діаграми |

### Внутрішні компоненти навігації {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` та `NavSectionMini`
становлять API навігації та описані вище. Частини, з яких вони зібрані —
`Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` —
експортуються, щоб проєкт міг побудувати структуру навігації, яку не покривають
чотири готові конфігурації. Звертайтеся до них лише в такому разі;
готові конфігурації вже містять поведінку доступності.

### В інших розділах {#elsewhere}

Компоненти `Map`, `MapMarker`, `MapPointPicker` і `MapCoverageLayer` мають
власну сторінку: [Мапи](./maps.md). Поля введення `Field.*` описані в [Формах](./forms.md).

## Дослідницькі документи {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="uk" />

`@omnitron-dev/prism/components/research` додає шлях перетворення Markdown → типізований документ → React зі збереженням вихідного коду. Імпортуйте `@omnitron-dev/prism/components/research/styles.css` один раз. Підтримуються GFM, стабільні Unicode-якорі заголовків, виноски, вкладки, KaTeX і суворі діаграми Mermaid. `parseResearchMarkdown(source, documentId)` повертає дерево документа, структуру заголовків і діагностику; атрибути вузлів зберігають позиції у вихідному тексті.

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

Використовуйте `$...$` / `$$...$$` для математичних формул, блок коду `mermaid` для діаграм і блок коду `prism` із вмістом `{"type":"quantity","version":1,"props":{"value":3}}` для зареєстрованого віджета. `:::note`, `:::warning` та `:::tabs` із вкладеними `:::tab{label="..."}` використовують синтаксис директив. Користувацькі віджети — це звичайні React-компоненти, що належать хост-застосунку, з явною версіонованою валідацією властивостей. Вихідний текст не може імпортувати JavaScript, реєструвати компоненти або надавати доступ. Реєстри належать кожному окремому документу, а не глобальному стану процесу. `TipTapRenderer` також надає `nodeRenderers` і `inheritRegisteredNodes`; наявні глобальні реєстрації залишаються підтримуваними за замовчуванням, тоді як `ResearchDocument` вимикає успадкування.

Необроблений HTML і непідтримувані конструкції залишаються інертними та супроводжуються діагностикою вихідного тексту. Непідтримувані рушії діаграм зберігають свій вихідний код; Pintora не інтерпретується як Mermaid. TeX виконується з вимкненим режимом довіри (trust) та обмеженнями на розгортання й розмір. Вихідний код Mermaid не може змінювати конфігурацію рендерера; відрендерений SVG проходить санітизацію й відображається як ізольоване SVG-зображення, зберігаючи стилі макета без вставлення контрольованого документом CSS на сторінку. Активні елементи й посилання видаляються; межа зображення браузера вимикає скрипти та зовнішні ресурси. Зміни теми серіалізуються. Діаграми центруються до своєї природної ширини та стискаються до 75% на вузьких екранах перед увімкненням горизонтального прокручування; власні рендерери можуть повторно використовувати `diagramMediaStyle(viewBox, fit)` і `useDiagramFontRevision(fontFamily)` із `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"`, коли рендерите контент, який використовує явні якорі заголовків `{#id}` і фрагментні посилання з просторами імен. Для рендерингу недовірених або приватних повідомлень `Markdown` із `@omnitron-dev/prism/components/content-renderer` підтримує `embeddedMedia="text"`, щоб показувати описи зображень, залишаючи звичайні посилання клікабельними. Обмеження на вихідний текст/AST/блоки/ребра обмежують лише допустимі вхідні дані, **а не час виконання**: Mermaid працює в головному потоці браузера. Віджети, що належать хосту, мають самостійно дотримуватися політик хоста щодо доступності, ресурсів, мережі та дозволів. Цей рендерер забезпечує лише відображення, а не перевірку доведень чи предметно-орієнтовану семантику доведень. Хост-застосунок відповідає за незмінний ідентифікатор ревізії, перевірку дайджесту, авторизацію та публікацію. Невідомі або збійні блоки зберігають вихідний код, а не маскуються під успішну перевірку.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="uk" />

Блочно-орієнтований науковий редактор, що використовує Tiptap/ProseMirror і той самий
контракт Markdown, математичних формул, діаграм і віджетів, що й `ResearchDocument`.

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

`initialSource` навмисно є початковим значенням, а не керованим рядком при кожному
натисканні клавіші. Замініть React `key`, коли завантажуєте іншу редакцію або явно
узгоджуєте конфлікт. `onChange` отримує синхронний незмінний об'єкт
`ResearchSnapshot` (`format`, `blocks`, `getSource()`); операція збереження не
чекає на відкладене оновлення (debounce). Зберігайте повернутий Markdown, а не внутрішній
ProseMirror JSON. Хост-застосунок керує ревізіями, авторизацією, запитами на збереження,
конфліктами та спільною роботою.

| Властивість | Призначення |
| ---- | ------- |
| `initialSource` | Початковий Markdown. Для незмінених блоків зберігається оригінальний вихідний текст. |
| `onChange` | Знімок транзакції; зберігайте останній знімок у ref, щоб уникнути повторного рендерингу всього застосунку. |
| `ref` | `getSnapshot()` і `focus()`. |
| `readOnly` | Блокує як елементи керування, так і редаговану область. |
| `maxSourceLength` | Обмеження довжини вихідного тексту в кодових одиницях UTF-16, обмежене глобальним лімітом парсера дослідницьких документів. |
| `labels`, `previewLabels` | Елементи керування редактора та спільні підписи наукового попереднього перегляду. |
| `widgets` | Явний, обмежений областю дії реєстр `ResearchWidgets`. |
| `insertions` | Додаткові шаблони блоків `{ id, label, source, keywords? }`, надані хостом. |
| `blockControls` | Показувати одну контекстну панель керування блоком (за замовчуванням `true`). Клавіатурні команди залишаються доступними, коли панель приховано. |
| `className`, `sx` | Налаштування оформлення, сумісне з темою. |

Введіть `/` у порожньому абзаці, щоб відкрити палітру вставлення. Заголовки, списки,
списки завдань, код, вбудовані формули та прості таблиці GFM мають редаговану структуру.
Блочні формули, діаграми, зареєстровані віджети та непідтримуваний синтаксис зберігають
вихідний код як атомарні блоки з науковим попереднім переглядом і діалогом редагування вихідного коду.
Контекстна бічна панель пропонує вставлення та меню блоку біля блоку під курсором або вибраного блоку.
Перетягніть маркер захоплення, щоб змінити порядок; на сенсорних пристроях використовуйте меню. Ctrl/Command +
Alt + Up/Down переміщує поточний блок без вказівного пристрою. Усі три шляхи використовують спільні
транзакції ProseMirror на основі ідентифікаторів, відхиляють застарілі ідентифікатори та зберігають
курсор усередині переміщеного абзацу. Кожна окрема операція над блоком є
незалежним кроком скасування, відокремленим від суміжного введення тексту. Підписи `blockMenu` та `dragBlock`
підлягають локалізації. Для документа монтується лише одна бічна панель; науковий
контент не копіюється в друге редаговане дерево DOM. Редагування всього документа та
вихідного коду блоку є явними операями. Перемикання в режим `readOnly` закриває відкриті
діалоги редагування та блокує команди транзакцій. Непідтримувані об'єднання клітинок таблиці та
операції, що перевищують бюджет, відхиляються,
а не мовчки сплющуються чи обрізаються.

Незачеплені блоки зберігають оригінальні закінчення рядків і синтаксис. Відредаговані підтримувані
блоки серіалізуються з екрануванням Markdown. Це **не** означає гарантії точного
побайтового збереження після кожного редагування: перенесення через буфер обміну HTML може канонізувати
звичайний Markdown. Атоми формул, непрозорий науковий вихідний код і підтримуване
форматування зберігаються. Посилання у стилі виносок (reference-style), вирівняні таблиці та невідомі
конструкції залишаються блоками вихідного коду, а не деструктивно апроксимуються.
Ідентифікатори блоків сесії не є стабільними ідентифікаторами публікації чи цитування; зберігайте незмінний
ідентифікатор редакції та локатори вихідного тексту в моделі застосунку.

Наукові попередні перегляди активуються поблизу області перегляду. React не виконує повторний рендеринг
батьківського документа для кожної транзакції; серіалізація незмінених блоків
кешується за незмінним вузлом ProseMirror. Серіалізація та структурна валідація
все одно мають витрати, пропорційні розміру документа, а подання вузлів React також мають свою
вартість. Вимірюйте затримку введення в браузері окремо від парсингу чи серіалізації;
не надається жодних гарантій редагування за сталий час або підтримки довільного розміру документа.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="uk" />

Налаштовувана поверхня React Flow для типізованих зв'язків знань. Модель даних
не залежить від координат вузлів React Flow. Зв'язок є повноправним вузлом
першого класу з упорядкованими іменованими вхідними та вихідними входженнями;
він не сплющується в непов'язані попарні ребра.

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

Компонент не верифікує зміст зв'язку. Хост визначає, чи він представляє
цитування, гіпотезу, виведення чи інший тип зв'язку. Повторні учасники в
різних ролях зберігаються, а цикли дозволені. Валідація вхідних даних відхиляє
дублікати ідентифікаторів та висячі посилання. Ідентифікатори сутностей і
зв'язків мають незалежні простори імен.

| Властивість | Призначення |
| ---- | ------- |
| `data` | `KnowledgeGraphData` із сутностями та зв'язками. |
| `visibleBudget` | Максимальна кількість видимих вузлів сутностей і зв'язків; за замовчуванням 300. |
| `labels` | Локалізовані елементи керування, інструкції та діагностика. |
| `onSelect` | Вибір сутності або зв'язку, включно зі скиданням вибору. |
| `layout` | Координати, надані хостом для `KnowledgeProjection`. |
| `onLayoutChange` | Візуальні координати після перетягування; не є семантичною мутацією графа. |
| `renderDetails` | Інспектор хоста для вибраного об'єкта. |
| `height` | Висота мапи, за замовчуванням 560px. |
| `edgeLabelGap` | Мінімальний зазор у просторі полотна між виміряними мітками ролей і вузлами; за замовчуванням 8. |
| `edgeLabelMaxWidth` | Максимальна ширина мітки до перенесення рядка в одиницях полотна; за замовчуванням 240. |
| `className`, `sx` | Стилізація та інтеграція з темою. |

Індекс із пошуком і мапа мають спільний вибір. Кнопка розгортання відкриває
доступну повноекранну робочу область, діалогове вікно якої отримує доступну
назву з видимого заголовка графа (`aria-labelledby`), зберігаючи вибір і
розташування; натискання Escape або кнопки згортання закриває діалогове вікно
та повертає фокус клавіатури на кнопку розгортання (`labels.title`,
`labels.expand` і `labels.collapse` локалізують ці елементи керування). Доступні
з клавіатури елементи керування індексом і подання списком надають альтернативу
просторовій навігації. Обмежене сусідство допускає зв'язок лише разом з усіма
його кінцевими точками. Інтерфейс користувача явно повідомляє про пропущені
зв'язки. Великий граф починається з індексу, з якого користувач обирає окіл;
відсутнє ребро на цьому поданні не означає відсутність зв'язку. Передавайте лише
авторизовані дані: цей бюджет відображення не є контролем доступу, обмеженням
сховища або заміною серверної пагінації. Сітка за замовчуванням є детермінованим
початковим розташуванням, а не причинно-наслідковим упорядкуванням.
Використовуйте `entityNodeId` і `relationNodeId` під час передавання координат.

Мітки ролей використовують спільний виміряний шар розміщення. Кожне впорядковане
входження зберігає свій повний текст та ідентичність, включно з повторними
учасниками. Prism вимірює відрендерений прямокутник мітки, переносить довгі
назви ролей і розміщує прямокутники так, щоб вони не перекривали інші мітки та
вузли. Зміщені мітки мають пунктирну виноску до середини власного шляху.
Розміщення є детермінованим для виміряної геометрії; воно не гарантує глобально
мінімальне компонування та не кодує семантичний пріоритет через позицію.

Компонент перераховує розміщення, коли змінюються шляхи, текст, шрифти або
розміри вузлів. Панорамування та масштабування трансформують ту саму геометрію
простору. Елемент керування вписуванням у вікно враховує мітки за межами
вузлів; подальші редагування зберігають поточну область перегляду користувача.
Усі допущені ребра залишаються змонтованими, щоб відсікання за областю перегляду
не могло непомітно відкинути ролі або змінити їхнє розміщення. `visibleBudget` і
надалі обмежує допущену проєкцію інцидентності. Виберіть лінію, щоб оглянути
її зв'язок і повний упорядкований список портів; індекс із пошуком залишається
альтернативою для роботи з клавіатури. Використовуйте `useKnowledgeNavigation` з
`@omnitron-dev/prism/components/knowledge-graph` для керування вкладеною
навігацією околом (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`,
`KnowledgeViewport`) зі збереженням фокусу.

### Вибір рушіїв та межі застосування {#engine-choices-and-scope}

Науковий редактор розширює наявний стек Tiptap/ProseMirror, уникаючи другої
несумісної моделі документа. BlockNote надає готовий блоковий інтерфейс на
базі ProseMirror; Lexical пропонує іншу модель стану редактора та систему
плагінів; Slate/Plate, Milkdown, Editor.js і Quill мають інші контракти
інтеграції. Жоден із них не є автоматично швидшим для такого навантаження.
Обраний підхід об'єднує контрольований хостом дизайн MUI у Prism, збереження
Markdown і науковий рендеринг під єдиним контрактом. Підписки на транзакції та
ізольований рендеринг React спроєктовані з урахуванням
[рекомендацій щодо продуктивності Tiptap](https://tiptap.dev/docs/guides/performance).

React Flow використовується для інтерактивних діаграм зв'язків, доступних для
інспектування. На основі його
[рекомендацій щодо продуктивності](https://reactflow.dev/learn/advanced-use/performance)
реалізовано стабільні компоненти вузлів, мемоізовані проєкції та обмежені
подання. Рендерери на Canvas або WebGL, як-от Cytoscape чи Sigma, залишаються
можливим вибором на рівні хоста для агрегованих оглядів після вимірювання
реального масштабу. Поточний компонент не є необмеженим полотном на мільйон
вузлів чи рушієм семантичного виведення. Обидва компоненти підтримують мітки,
дані, політики та реєстри розширень, якими володіє застосунок; жоден із них не
вимагає конкретного предметного бекенду.

Дослідницький редактор Prism є незалежно реалізованим інтерфейсом на базі
відкритого ядра Tiptap/ProseMirror. Він не містить платного шаблону Tiptap
Notion. Стиль взаємодії з блоками не є форматом зберігання або моделлю
доведення. Спільна робота в реальному часі, постійні ідентифікатори блоків,
офлайн-чернетки, предметно-орієнтовані семантичні команди та перевірка доведень
вимагають явних протоколів хоста й не маються на увазі самими елементами
керування блоками. Набір приймальних браузерних тестів перевіряє реальне
перетягування, переміщення з клавіатури, вузькі темні макети, доступність і
точні серіалізовані знімки вихідного коду. Окремий тестовий приклад введення
тексту з 2000 блоками фіксує затримки від beforeinput до кадру анімації; це
локальні діагностичні вимірювання, а не польовий показник INP і не твердження
про найшвидший редактор.

### Додаткові експортовані компоненти {#additional-exported-components}

| Компонент / допоміжна утиліта | Точка входу | Призначення |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Селектор емодзі з пошуком (~80 кБ gz набору даних; імпортуйте через його підшлях, щоб обмежити завантаження конкретним маршрутом) |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Доступна панель пагінації з непрозорим курсором (`first`, `previous`, `next`, `pending`, `labels`, `status`) зі збереженням фокусу |
| `<Rail>` | `@omnitron-dev/prism/components` | Горизонтальна стрічка елементів із прив'язкою прокручування CSS, адаптивним `itemWidth` і стрілками прокручування, що реагують на наведення |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Чип статусу зворотного відліку з урахуванням локалі, що переходить через стани `later` → `soon` → `urgent` → `overdue` і має підказку `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Згортуваний слот розміщення `tile`/`banner`/`compact` зі станом завантаження, що зберігає макет |
| `useAccordion` | `@omnitron-dev/prism/components` | Допоміжний хук стану контрольованого/неконтрольованого акордеона |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Імперативний тригер межі помилок і допоміжні функції розбору кадрів стека |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Плагін спойлерів Markdown і допоміжні функції перетворення HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Налаштовувані примітиви та розширення панелі інструментів TipTap |

## Вибірковий імпорт компонентів {#opt-in-component-imports}

Console імпортує свої компоненти через окремі точки входу пакета. Кожна точка входу в опублікованій збірці містить як JavaScript, так і декларації типів, тож застосунки можуть використовувати навігацію, сповіщення та таблиці даних без завантаження мап або редакторів форматованого тексту.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Незалежно можна імпортувати такі групи компонентів:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs` (а також окремі підшляхи таблиць стилів `*/styles.css` для `chart`, `content-renderer`, `knowledge-graph`, `map`, `research` та `research-editor`).

Використовуйте `@omnitron-dev/prism/core` для `PrismProvider` та його базових хуків, `@omnitron-dev/prism/ui` для легких примітивів MUI v9 і `PrismDatePicker`, `@omnitron-dev/prism/layouts` для композиції макетів, `@omnitron-dev/prism/state` для сховищ стану та `@omnitron-dev/prism/netron` для RPC і захисників автентифікації. Кореневий barrel-експорт залишається сумісним, але вибіркові імпорти дають споживачу точніший контроль над графом залежностей.

## Дивіться також {#see-also}

- [Блоки](./blocks.md) — повносторінкові композиції, побудовані з компонентів
- [Макети](./layouts.md) — компоненти оболонки
- [Форми](./forms.md) — `<Field>` та форми на основі схем
- [Каталог хуків](./hooks-catalog.md) — усі 55 хуків React
- [Тема](./theme.md) — кольори, типографіка, темна тема
