---
sidebar_position: 2
id: "uk/frontend/prism/components"
slug: "/uk/docs/frontend/prism/components"
title: "Каталог компонентів"
description: "Покомпонентний довідник віджетів у Prism."
locale: "uk"
canonicalId: "frontend/prism/components"
canonicalSha256: "7872f54437ee52d5"
---

# Каталог компонентів {#components-catalog}

Виберіть завдання, спробуйте приклад і відкрийте **Вихідний код**, щоб переглянути TypeScript.
Довідник залишається доступним навіть із вимкненим JavaScript.

| Завдання | Перейти до |
| --- | --- |
| Пояснити помилку або показати перебіг виконання | [Стан і зворотний зв'язок](#status--feedback) |
| Запропонувати перезавантаження без втрати чернетки | [Сповіщення про оновлення](#update-notices) |
| Відобразити записи | [Відображення даних](#data-display) |
| Переходити між екранами | [Навігація](#navigation) |
| Зібрати введені дані | [Форми](#input--form) |
| Упорядкувати сторінку | [Допоміжні компоненти макета](#layout--utility) або [макети сторінок](./layouts.md) |
| Зібрати робочий простір для документів | [Макет документа](#doclayout) або [робочі простори досліджень](./research.md) |

Використовуйте [блоки](./blocks.md) для готових секцій екрана.
Перевірте [імпорти](#per-component-subpaths) та [поведінку клавіатури](#accessibility--across-the-catalog),
перш ніж інтегрувати компонент.

## Стан і зворотний зв'язок {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Цей приклад починається в коректному стані. Виберіть **Показати помилку валідації**, щоб переглянути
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

**`<FormAlert>`** — це канонічна поверхня для **вбудованих** помилок
форми — toast/snackbar зарезервовано для тимчасових фонових
подій. За замовчуванням використовується `severity="error"`; передавайте повідомлення як
**children** (властивості `error` немає). Використовуйте разом із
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

Зберігайте редактор змонтованим, коли надходить нова збірка. Створіть один монітор на
застосунок і відображайте його сповіщення над маршрутизатором. Функція читання належить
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

Наведена вище функція читання порівнює лише ідентифікатори збірок. Для технічного обслуговування використовуйте довірену
кінцеву точку стану, яка явно авторизує або завершує утримання. Визначте, як
відображати кожен стан, перш ніж вмикати блокувальну відповідь.

| Знімок стану | Що бачить користувач | Коли змінюється |
| --- | --- | --- |
| `current` | Без сповіщень | Також є початковим серверним знімком стану до першого зчитування. |
| `scheduled` | Неблокувальне оголошення | Необов'язкове поле `checkAt` у мілісекундах епохи запитує повторне зчитування. Досягнення цього часу не може розпочати утримання. |
| `holding` | Модальне вікно з обов'язковим `title` | Підтверджений статус або `updates.hold(data)` після автентифікованої відмови через технічне обслуговування. |
| `unconfirmed` | Блокувальне сповіщення залишається відкритим | Зчитування не вдалося або втрачено з'єднання під час утримання. Запропонуйте `updates.refresh()`. |
| `available` / `load-error` | Неблокувальне сповіщення з наданою вами дією | Інша збірка або помилка попереднього завантаження Vite. Сама по собі помилка ресурсу не може довести наявність оновлення. |

`useUpdateMonitor` запускає та звільняє спостерігача разом зі своїм компонентом.
Інтервали за замовчуванням становлять 60 секунд у звичайному режимі та 5 секунд під час блокування.
Час очікування зчитування спливає через 5 секунд. Приховані або офлайн-вкладки припиняють опитування й
перевіряють знову після повернення. Одне невдале зчитування саме по собі не може скасувати утримання. Залишайте
форму змонтованою за модальним вікном. Клавіша Escape та натискання на фон не можуть закрити
його. Монітор ніколи не перезавантажує вкладку й не повторює операцію користувача.
Щоб ініціалізувати монітор у ранньому модулі початкового завантаження або в серверно-нейтральному коді
без підтягування React чи MUI, імпортуйте `createUpdateMonitor` (і його типи
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
із `@omnitron-dev/prism/update-monitor` — він експортує ту саму фабрику,
що й `@omnitron-dev/prism/components/alert`, залишаючи `useUpdateMonitor` і
`UpdateNotice` всередині UI-точки входу.
Дивіться, як [Console обробляє невдалий маршрут](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` також експортує `<NotificationCenter>` —
доступний з клавіатури діалог сповіщень, який використовується в Console та спільних
робочих просторах досліджень. Відкриття діалогу ніколи не позначає елементи прочитаними автоматично;
хост передає авторизований пагінований список `items: NotificationCenterItem[]`,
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
хост snackbar автоматично — обгорніть ваш застосунок у `<SnackbarProvider>` (із
`@omnitron-dev/prism/components/snackbar` або `@omnitron-dev/prism`) перед
викликом `useSnackbar()`:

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
`maxSnackbars` і `sx` на `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="uk" />

`<ConfirmDialog>` — це керований компонент: передайте `open` /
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
поки він виконується. Також експортується готовий варіант `<DeleteDialog>`.

Для тривалих операційних перевірок, де заголовок і кнопки рішень мають залишатися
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

Повноекранна панель завантаження — типове використання як fallback для Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Передайте `portal`, щоб рендерити через портал, або перевизначте
індикатор перебігу через `slots.progress` / `slotProps.progress`.
Також експортуються `SplashScreen` (брендований повноекранний екран) і `Spinner` (вбудований індикатор).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="uk" />

Анімований заповнювач під час завантаження даних.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` обгортає MUI Skeleton (`variant`: `text` /
`circular` / `rectangular`). Для складених заповнювачів використовуйте
спеціальні експорти `<CardSkeleton>` і `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="uk" />

Зручна картка порожнього стану. Використовуйте в кожному списку, який може бути порожнім.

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

`illustration` і `icon` приймають `ReactNode` (вбудованих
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
обробників подій — вони обробляються глобальними обробниками помилок `window`.
Не передавайте `fallback`, щоб використовувати вбудований екран помилки (з деталями стека
в режимі розробки).

Розмістіть межу маршруту навколо outlet і тримайте постійні редактори
поза нею. Якщо нове значення `resetKeys` спричиняє збій, межа
показує fallback один раз. Наступна зміна ключів скидає
вже видимий fallback. Це запобігає повторним спробам відкрити невдалий маршрут під час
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

Лінійний і круговий варіанти; детермінований та недетермінований
режими. (Єдиного експорту `<Progress>` немає — вибирайте
конкретний компонент.)

`CountdownRing` веде зворотний відлік до **кінцевого терміну** (`Date` або ISO-рядка),
а не протягом заданої тривалості: він переживає повторне монтування та
перехід вкладки у фоновий режим — у обох цих випадках таймер тривалості помиляється.
`totalMs` є лише знаменником для заповненої частки — не передавайте
його, і кільце почнеться заповненим. Воно перемикається на `warningColor` нижче
`warningThresholdMs` і на `expiredColor` після спливання кінцевого терміну.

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

`StatCard` приймає `label` і `value` (обидва обов’язкові), а також `change` (відсоткове значення, що відображається з напрямком зміни), `icon`, `color`, `subtitle` та `loading`. Компонент розширює `Omit<CardProps, 'children'>`, тож `title` є валідною властивістю — успадкованою від `Card`, — але це *заголовок картки*, а не статистичний показник. Плитка, якій передано `title` і `total`, відрендерить заголовок із порожнім показником під ним, через що неправильна пара властивостей на перший погляд не виглядає зламаною. У вузьких контейнерах `StatCard` використовує вбудований container query (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`, коли передано `icon`): текстова колонка охайно переноситься (`minWidth: 0`, `overflowWrap: 'anywhere'`), скелетони завантаження обмежуються `maxWidth: '100%'`, а декоративна обгортка `icon` (`aria-hidden="true"`) автоматично приховується за ширини менше `10rem`.

| Властивість | Тип | За замовчуванням | Примітки |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Візуальна виразність |
| `title` | `ReactNode` | — | Заголовок у шапці картки |
| `subheader` | `ReactNode` | — | Підзаголовок у шапці картки |
| `headerAction` | `ReactNode` | — | Слот у правому верхньому куті шапки |
| `actions` | `ReactNode` | — | Рядок дій у нижній частині картки |
| `disablePadding` | `boolean` | `false` | Прибрати внутрішні відступи контенту |

`Card` розширює компонент `Card` із MUI, тому властивості MUI (`onClick`, `elevation`, `sx`, …) передаються далі напряму. Також експортуються `CardSection` і `StatCard`. Картки зазвичай розміщують у `<Grid>` — сам `<Card>` не керує компонуванням.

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
| `src` | `string` | — | URL зображення; за відсутності підставляються ініціали |
| `name` | `string` | — | Використовується для ініціалів і тексту `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Крапка-індикатор статусу |
| `badge` | `ReactNode` | — | Кутовий бейдж (наприклад, лічильник) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Резервне відображення є **детермінованим** — те саме ім’я завжди формує однаковий колір і ті самі ініціали, тож користувачів легко розрізняти візуально навіть без фотографій.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="uk" />

`<Badge>` є обгорткою над MUI Badge (використовуйте `badgeContent` / `variant="dot"`). Для накладання лічильника зручніше використовувати допоміжний компонент `<CountBadge>` (із `count` / `max`), а `<StatusDot>` рендерить окрему крапку статусу:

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

Низькорівнева таблиця. Для більшості таблиць у застосунках краще використовувати [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) або `<AdminDataTable>` (повторно експортується з `components/admin-filters`), які додають фільтрацію, сортування, пагінацію та дії над рядками.

`<Table>` керується конфігурацією — передавайте `columns` + `data` (це не композиція в стилі MUI з `<TableRow>` / `<TableCell>`):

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

Починаючи з Prism 0.4.13, задайте `rowHeader: true` для колонки, що ідентифікує кожен запис. Її клітинки стають нативними заголовками рядків, тож екранний зчитувач може називати запис під час читання показника в іншій колонці. Компонент також підтримує властивості `selectable`, `sortable`, `paginated` і `loading` (див. `TableProps`). І `Table`, і `AdminDataTable` використовують обмежену область перегляду `TableViewport` із можливістю фокусування з клавіатури та локалізованим `scrollLabel`. Пагінація залишається поза межами області прокручування й адаптується до ширини контейнера; `maxHeight` обмежує висоту рядків. Фіксовані клітинки заголовка використовують непрозору поверхню теми. Рядки з `onRowClick` реагують на Enter і Space, коли фокус перебуває на самому рядку; події клавіатури від вкладених елементів керування зберігають свою початкову поведінку.

Для зручної ширини колонок використовуйте `TableColumn.minWidth` або `sx` таблиці. `AdminDataTable` приймає `minWidth` для таблиці та `ColumnDef.minWidth` для окремих колонок. Для складеної таблиці MUI можна напряму повторно використати ту саму область перегляду:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Тримайте пагінацію поза `TableViewport`. Вона забезпечує лише область прокручування, а не дані рядків, сортування чи другу реалізацію пагінації.

Для числових порівнянь зі спільною шкалою, де користувачам екранних зчитувачів і зрячим читачам потрібні точні значення поруч із візуальними маркерами, `@omnitron-dev/prism/components/table` (також повторно експортується з `@omnitron-dev/prism/components` і кореня пакета) експортує `ComparisonScale` (разом із `ComparisonScaleProps` і `ComparisonScaleRow`):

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

`ComparisonScale` рендерить нативний елемент `<table>` із заголовками рядків, декоративною SVG-доріжкою точкової діаграми (`aria-hidden="true"`) та значеннями в `<bdi>`. Кожен рядок використовує одну з чотирьох виразних форм маркера (`'circle' | 'square' | 'diamond' | 'triangle'`); `0` відображається на початку діапазону, `null` виводить `missingLabel` (за замовчуванням `'—'`) без маркера, а некоректні межі, дубльовані ідентифікатори, непідтримувані форми чи значення поза діапазоном спричиняють `RangeError`.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="uk" />

Обгортка над ApexCharts з усталеними налаштуваннями, що враховують тему.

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

`useChart` об’єднує ваші перевизначення з усталеними налаштуваннями теми Prism (кольори, лінії сітки, підказки, шрифти). Завжди користуйтеся ним замість передавання сирих параметрів ApexCharts — це зберігає узгодженість оформлення.

Окрема точка входу `components/chart` не дає діаграмам потрапляти до основного barrel-експорту компонентів застосунку. Бібліотека побудови графіків завантажується ліниво. Числові значення висоти резервують місце під графік під час завантаження; обгортка може стискатися всередині робочих областей flex/grid. Підказки й легенди успадковують активну тему, включно з користувацькими префіксами CSS-змінних. `prefers-reduced-motion` вимикає анімації, навіть якщо сторона виклику їх увімкнула.

Для операційних часових рядів використовуйте прямі лінії, явні одиниці вимірювання та мітки часу в локальному або UTC-форматі. `ChartSeries` приймає `Array<number | null>`, `number[][]`, `Array<{ x: string | number; y: number | null }>` та `Array<{ x: string | number; y: [number, number] | null }>` (для інтервалів `rangeBar` і `rangeArea`, тоді як `number[]` верхнього рівня залишається числовим для секторних і кільцевих діаграм). Використовуйте `null` (`y: null`) для пропущених вимірів; не підставляйте нуль і не з’єднуйте довгі розриви. Надавайте доступну назву (`role="img"`, `aria-label`) і табличну альтернативу, коли точні значення мають значення. Елементи керування вибором мають бути звичайними кнопками, доступними з клавіатури, поза межами зображення. `ChartLegends` переносить довгі підписи.

Підтримувані значення `type`: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (Типу `column` немає — використовуйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="uk" />

Слайди передаються як **children** (не як властивість-масив `slides`):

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

Керуйте станом відкриття та індексом за допомогою `useLightbox`, а потім передавайте `getLightboxProps()` у `<Lightbox>` (який приймає масив `slides`). Властивості `controller` немає:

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

Навігація з клавіатури (стрілки, Esc), керування масштабом, мініатюри, лічильник, необов’язкові кнопки завантаження та поширення.

### Вибір точки на карті {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="uk" />

Виберіть точку на локальному шарі GeoJSON, перемістіть карту або очистьте вибір. Приклад працює з комплектним воркером карти та власними даними.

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

Додає: контейнер із фіксованим співвідношенням сторін через `ratio` (без зсуву макета), резервний варіант у разі помилки (URL у `fallbackSrc` або ReactNode у `fallback`), ліниве завантаження за замовчуванням (вимикається через `disableLazy`) та необов’язковий `placeholder` під час завантаження. (Назва властивості — `ratio`, а не `aspectRatio`.) Оновлення джерела (`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`) збільшують внутрішнє покоління рендера, яке синхронно перемонтовує базовий `<img>` та ігнорує застарілі колбеки `onLoad`/`onError` від попередніх запитів, запобігаючи миготінню старих пікселів під час швидких переходів `A → B → A`.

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

Кожен тег має вигляд `{ id, name, slug, postCount, … }`; хмара масштабує теги пропорційно до `postCount`. `variant="list"` натомість рендерить ранжований список. `onTagClick` отримує повний об’єкт тега.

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
| `activeLast` | `boolean` | `false` | Залишити останню крихту клікабельною |
| `backHref` | `string` | — | Показує стрілку назад перед заголовком |
| `action` | `ReactNode` | — | Слот для дії праворуч |
| `linkComponent` | `ElementType` | — | Компонент `Link` маршрутизатора для клієнтської навігації |

Передайте `linkComponent` (наприклад, `Link` із react-router), щоб посилання навігаційних крихт залишалися клієнтськими. Задайте батьківським елементам реальні адреси призначення, а поточну сторінку залиште без `href`. Поточна сторінка оголошується за допомогою `aria-current="page"`. Кнопка «Назад», навігаційні крихти та згорнуті посилання переповнення забезпечують розмір інтерактивної цілі щонайменше `24 × 24` px. Цей сайт містить виправлення Prism, яке зберігає читабельність обох рівнів у активній темі до гідратації.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="uk" />

Випадне меню. Працює в парі з `<IconButton>` або будь-яким іншим тригером:

`<Menu>` керується через конфігурацію — передайте `items` (`MenuItemDef[]`) і керуйте станом відкриття та прив'язки за допомогою хука `useMenu`. Дочірніх компонентів `<MenuItem>` / `<MenuDivider>` немає:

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
Для контекстних меню правої кнопки миші також експортується варіант `<ContextMenu>`.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="uk" />

Багатоколонкове випадне меню для сайтів із глибокою навігацією. Воно керується через конфігурацію — передайте масив `data` (дочірнього компонента `<MegaMenuColumn>` немає). Використовуйте `MegaMenu` (автоматичний вибір) або явні варіанти `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Компактні картки для навігаційних хабів. `<NavCard>` здійснює перехід через `to` + `linkComponent` (не `href`); `icon` має тип `ReactNode`. `<NavCardGrid>` автоматично переносить елементи на основі `minTileWidth` (а не фіксованої кількості `columns`):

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

Конструктор бічної навігації. `<DashboardLayout>` використовує його внутрішньо; ви можете використовувати його окремо:

Керується властивістю `data` — масивом секцій, кожна з яких має необов'язковий `subheader` і масив `items` (активний стан визначається з маршрутизатора автоматично):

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

Індикатор завантаження у верхній частині сторінки — відображається під час переходів між маршрутами. Передайте йому поточний `pathname` (і за потреби `search`) з маршрутизатора; індикатор завершується, коли ці значення змінюються:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (за замовчуванням 100ms) запобігає мерехтінню під час швидких переходів.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="uk" />

`<Stepper>` керується через конфігурацію — передайте масив `steps` (окремого компонента `<Step>` немає):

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

Горизонтальний за замовчуванням; передайте `orientation="vertical"` для бічного покрокового індикатора. `StepperActions` + `useStepper` забезпечують зв'язування дій «далі» / «назад» / «скинути».

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="uk" />

Окремого компонента `<Tab>` немає. Або передайте масив `tabs` з об'єктів `{ value, label, content }`, або скомпонуйте дочірні `<TabPanel>` — `<Tabs>` формує панель вкладок зі значень `value` / `label` кожної панелі та рендерить активну. `onChange` отримує нове значення безпосередньо.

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

Хук `useTabs` керує станом активного значення, коли це потрібно поза межами компонента.

Некеровані вкладки обирають доступний елемент. Якщо всі елементи вимкнено, активної панелі немає. Для попереднього перегляду лише для читання або подання, що очікує на гідратацію, зберігайте вибір у керованому стані `value` та `onChange`. Обраний вміст залишається доступним для читання, тоді як `disabled` блокує введення; подальше увімкнення вкладок зберігає цей вибір.

Для вкладок, які можна закривати індивідуально, встановіть `closable: true` для кожного елемента та передайте `onClose(value)`. Іконка закриття є частиною цієї вкладки, а натискання **Delete** надсилає запит на закриття, коли вкладка у фокусі. Натискання кнопки закриття не робить неактивну вкладку обраною. `closeDisabled` призупиняє можливість закриття, залишаючи вибір доступним; `closeLabel` задає локалізовану назву для засобів доступності. Ті самі параметри працюють і для дочірніх `TabPanel`. Закриття — це запит: сторона виклику відповідає за підтвердження та видалення, а також за вибір у керованому режимі. Після видалення фокус переходить до наступної доступної вкладки або до попередньої, якщо закрито останню. Коли всі вкладки видалено, сторона виклику має перевести фокус на елемент керування створенням або іншу логічну наступну дію. За замовчуванням вкладки залишаються такими, що не закриваються.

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

Обгорніть вміст у `<ScrollSpyProvider>`, позначте кожну відстежувану область за допомогою `<ScrollSpySection id="…">` та зчитуйте секцію в області видимості з хука `useScrollSpy()` (`activeId`), щоб керувати власною навігацією. Універсального віджета навігації `<ScrollSpy items={…}>` «все в одному» немає:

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

Відстежує, яка секція перебуває в області видимості, через `activeId`. Використовується на сторінках документації.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="uk" />

Прокручує вікно назад догори щоразу при зміні маршруту — передайте поточний `pathname` з маршрутизатора:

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

Кросбраузерна стилізація нативної прокрутки. При використанні точного вказівника повзунок прозорий у стані спокою й з'являється при наведенні на контейнер або фокусі з клавіатури всередині нього. Зміна видимості не змінює розмір області прокрутки. Сенсорне введення та режим примусових кольорів зберігають видимість нативних елементів керування.

`autoHide` за замовчуванням має значення `true`; задайте `autoHide={false}` для постійного відображення повзунка. `hideScrollbar` усе ще явно приховує смугу прокрутки, зберігаючи саму прокрутку. Спільна базова таблиця стилів CSS забезпечує таку саму поведінку для вкладених областей переповнення.

## Введення та форми {#input--form}

### `Field` (простір імен: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="uk" />

`Field` — це **простір імен** полів введення, інтегрованих із react-hook-form:
ви використовуєте `<Field.Text>`, `<Field.Select>`, `<Field.Number>` тощо,
а не один поліморфний елемент `<Field>`. Кожне поле зчитує дані з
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

Доступні учасники включають `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` тощо.

Кожне текстове поле розширює властивості `TextField` із MUI, додаючи:

| Властивість | Тип | Примітки |
| ---- | ---- | ----- |
| `name` | `string` | Відповідає полю react-hook-form (обов'язково) |
| `rules` | `RegisterOptions` | Правила валідації react-hook-form для конкретного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Успадковано від MUI `TextField` |

Якщо обгорнути форму в [`<SchemaProvider>`](./forms.md), повідомлення схеми
Zod передаються у поля (з урахуванням i18n); `rules` перевизначає
їх для окремого поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="uk" />

Невеликий чип статусу або категорії (не HTML-елемент форми `<label>`). Використовуйте
`color` + `variant` для статусних індикаторів; `StatusLabel` і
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
мітки варіанта `soft` обчислюють контрастність відносно своєї напівпрозорої заливки,
накладеної на поверхню `paper` поточної теми, а не лише відносно самого кольору `paper`.
Вони обирають тон із контрастністю щонайменше 4.5:1 для дрібного тексту,
за потреби використовуючи розширену тональну шкалу Prism. Це також коректно працює
для пресетів з інвертованими тональними ролями у темній темі. Інвертовані
мітки використовують для порівняння свою білу поверхню.

Кольори залишаються прив'язаними до CSS-змінних теми та власного префікса. Звичайні
палітри MUI без відповідного тону або брендові кольори, які може розв'язати лише
браузер, повертаються до семантичного кольору тексту. `sx` може перевизначити
відображення; під час зміни кольору поверхні або тексту перевіряйте підсумкову
контрастність. Доповнюйте колір текстовим позначенням стану та використовуйте
розбірливий розмір шрифту всередині масштабованих візуалізацій.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="uk" />

Поле пошуку з відкладеним викликом (debounce) та кнопкою очищення:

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
як користувач припиняє вводити текст (отримує необроблений рядок) — це позбавляє потреби
підключати `useDebounce` у кожному місці виклику. Кнопка очищення вже
вбудована. `aria-label` задає назву поля незалежно від його заповнювача (placeholder);
`clearTooltip` задає підпис для кнопки очищення.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="uk" />

`<DateRangePicker>` — це діалогове вікно, кероване хуком
`useDateRangePicker`: розгорніть результат хука на компонент через spread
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

`variant` може бути `'input'` (за замовчуванням) або `'calendar'`; передайте
`translations`, щоб локалізувати діалогове вікно (включно з `loading`, `loadError` та
`retry` для пакета `@mui/x-date-pickers`, що підвантажується за запитом під час
першого відкриття діалогу — Escape і Скасувати залишаються активними під час завантаження,
Застосувати очікує завершення завантаження та валідації полів, а у разі помилки
завантаження відображається банер із `role="alert"` та кнопкою повтору). Також
експортується `<DateRangeInput>` — вбудована форма з двома полями, яка відкриває
діалог за натисканням Enter або Пробілу та синхронізує зовнішні оновлення
`startDate`/`endDate` навіть під час завантаження.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="uk" />

Для введення тривалості (TTL, тайм-аути). Значення задається тривалістю
**у секундах** (`null` = постійно/безстроково):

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
**не містить вбудованих ресурсів** — споживач передає список `options` (і
за потреби функцію-розв'язувач `getFlagSrc`); Prism не додає до бандла
жодних даних про країни:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значення та подія зміни використовують дволітерний код ISO 3166-1 alpha-2 у нижньому регістрі.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="uk" />

Редактор форматованого тексту на базі TipTap і компонент для перегляду лише для читання.
Властивість `toolbar` приймає **пресет** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) або явну конфігурацію
`{ items: [...] }` — але не просто масив:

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

Зміни передаються синхронно під час транзакції редактора; відкладайте (debounce) ресурсомістке збереження або попередній перегляд на боці хоста, а не в основній чернетці.
Вимкнені елементи панелі інструментів передають `disabled` безпосередньо в `ButtonBase`, тому
недоступні команди пропускаються під час навігації клавішею Tab і не можуть бути активовані;
`useToolbarState` обчислює `canUndo` та `canRedo` незалежно, завдяки чому порожній
стек скасування ніколи не блокує повтор дії.

Щоб зменшити розмір бандла, коли маршруту не потрібне підсвічування синтаксису або редагування:

- Імпортуйте `Editor` із `@omnitron-dev/prism/components/editor/plain`, щоб отримати ті самі
  пресети панелі інструментів і звичайні редаговані блоки коду (зі збереженням атрибута
  мови блоку коду) без включення граматик lowlight чи селектора мов до бандла.
- Імпортуйте `TipTapRenderer` і `registerTipTapNode` із
  `@omnitron-dev/prism/components/tiptap-renderer` для відображення лише для читання
  без підтягування залежностей редактора.

Форматом збереження є JSON-документ TipTap — переносимий між режимами
редагування та перегляду, придатний для повнотекстового пошуку та безпечніший за сирий HTML.
(Компонент відображення експортується як `TipTapRenderer` — зверніть увагу на велику літеру T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="uk" />

Використовуйте окрему точку входу для відображення збережених документів TipTap, Markdown або HTML. Імпортуйте таблицю стилів один раз у точці входу застосунку, якщо вміст містить підсвічений код. Компонент відображення автоматично обирає формат за отриманим вмістом.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Властивості: `content`, `compact`, `className`, `sx`,
`markdownComponents` та `routerLinkComponent` (передайте
`Link`, інтегрований із маршрутизатором, щоб внутрішні посилання відкривалися на боці клієнта).

Під час рендерингу Markdown та очищеного HTML без граматик підсвічування синтаксису
імпортуйте `MarkdownView` (разом із `MarkdownProps`) із
`@omnitron-dev/prism/components/markdown-view` — він виконує ланцюжок `rehypeRaw` →
`rehypeSanitize` → користувацькі `rehypePlugins` та підтримує `embeddedMedia="text"`,
пропускаючи `rehype-highlight` (`Markdown` у `content-renderer` обгортає
`MarkdownView`, додаючи підсвічування синтаксису).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="uk" />

Палітра команд у стилі `Cmd+K`. Вона самостійно керує станом відкриття через
`triggerKey` (за замовчуванням `'k'` + клавіша-модифікатор платформи) — достатньо передати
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
shortcut?, onSelect }`. Нечіткий пошук за назвою та ключовими словами; навігація
стрілками + Enter; Esc закриває палітру. Передайте `open` / `onOpenChange` для
керованого режиму.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="uk" />

Панель фільтрів над адміністративними таблицями з типами фільтрів `search`, `select`,
`multi-select`, `date-range`, `boolean` та `number-range`.
Стан централізовано: оголосіть `filters` (типу
`FilterConfig[]`), зберігайте єдиний об'єкт `values` і оновлюйте його через
єдиний обробник `onChange`:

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

Кожен фільтр має структуру `{ key, type, label, options?, … }`. Модуль
також експортує `AdminDataTable`, `StatusChip` і `AmountCell` для
адміністративних таблиць (або імпортуйте лише `AdminDataTable` із
`@omnitron-dev/prism/components/admin-filters/admin-data-table` і лише `StatusChip`
із `@omnitron-dev/prism/components/admin-filters/status-chip`, щоб не включати
повну панель фільтрів і загальний індекс іконок до чанка маршруту). Передайте
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) у
`AdminDataTable`, щоб локалізувати прапорці вибору рядків та оголошення кількості вибраного.
(Експорту `<AdminFilters>` немає, як і вбудованого збереження вигляду.) Елементи керування
переносяться в межах доступної ширини. Фільтр `search` розтягується, займаючи вільний простір;
випадні списки та діапазонні елементи стискаються до того, як зможуть вийти за межі контейнера.
Використовуйте одне поле пошуку з відкладеним викликом (debounce) на панель інструментів.

Діапазони дат зберігають `<key>From` і `<key>To`; числові діапазони зберігають `<key>Min` і
`<key>Max`. Оновлення діапазону дат передає обидві межі в одному виклику `onChange`, зберігаючи
інші значення фільтрів. Передайте `dateRangeTranslations` і
`dateRangePickerTranslations` у `<FilterToolbar>`, щоб локалізувати поля введення `date-range`
і спливні календарі; параметр `placeholder` на окремому фільтрі `date-range`
перевизначає спільний заповнювач для діапазону дат. Частковий діапазон, включно з
числовим нулем, вважається активним і може бути скинутий. `onReset` дає змогу хосту відновити
власні значення за замовчуванням.

## Компонування та утиліти {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="uk" />

Бічна панель — ліворуч, праворуч, угорі, унизу:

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

Використовуйте `width` для прив'язки ліворуч/праворуч і `height` для прив'язки вгорі/внизу (попередньо визначеного пропса `size` немає). Варіанти через пропс `variant`:
- `temporary` (типово) — перекриває вміст, закривається при натисканні на тло
- `persistent` — зсуває вміст
- `permanent` — завжди видима

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="uk" />

Обгортка для вертикального стека вмісту (узгоджений відступ `gap` між секціями, опційний `fill`). Вона **не** рендерить заголовок або навігаційний ланцюжок — розмістіть `<Breadcrumbs>` + заголовок над нею або використайте макет. Для навігаційного ланцюжка використовуйте окремий компонент `<Breadcrumbs>` (вище):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="uk" />

Використовуйте `DocSidebar` для сторінок і `DocSectionNav` для заголовків у межах поточної сторінки. Надайте кожній сторінці стабільний ідентифікатор та `href`, щоб її можна було відкрити в іншій вкладці. Передайте поточний ідентифікатор сторінки як `activeId`. Для розділу, який лише групує теми, передайте `children` і не вказуйте `href`.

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

У статичному макеті Lumen компонент `DocSidebar` автоматично реєструє ініціалізатор для поточної сторінки. Користувацький індекс може використовувати таку саму поведінку. Розмістіть його корінь **усередині** прокручуваного `nav` або `aside`. Використовуйте стабільний заголовок та ідентифікатор першого елемента на сервері й клієнті.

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

Lumen збирає по одному ініціалізатору на документ. Він поважає фокус клавіатури, фрагментні цілі в межах бічної панелі та ручне прокручування читачем. Серверний хук повертає порожній об'єкт без рендерера-збирача або коли його вимкнено. Якщо скрипти вимкнено, поточне посилання залишається позначеним і придатним для використання.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="uk" />

`<Accordion>` керується конфігурацією — передайте масив `items` (дочірнього елемента `<Accordion.Item>` немає). Типово відкритою може бути лише одна панель; передайте `multiple`, щоб дозволити відкриття кількох панелей одночасно:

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

Структура елемента: `{ id, title, subtitle?, content, icon?, disabled? }`. Також експортується зручна обгортка `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="uk" />

Модуль `animate` експортує `AnimateBorder` — компонент `Box` з анімованою градієнтною рамкою — та `MotionLazy`, провайдер, який ліниво завантажує можливості framer-motion (універсальної обгортки появи `<Animate type="fade-up">` немає):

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

Вбудовує SVG і застосовує колір через CSS-маску (типово використовує `currentColor` — передайте будь-який колір CSS, наприклад токен теми через `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Дозволяє тонувати іконки без експорту копій для кожного кольору.

### Панель налаштувань — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="uk" />

Вбудована панель налаштувань застосунку (режим теми, макет, пресет кольорів). Обгорніть застосунок у `<SettingsProvider>`, змонтуйте `<SettingsDrawer>` один раз і відкривайте її через хук `useSettingsDrawer` — єдиного компонента `<Settings>` із пропсами `open`/`onClose` немає:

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

Стан зберігається у сховищі налаштувань Prism (`useSettingsStore` з `@omnitron-dev/prism/state`) — із записом у localStorage.

### Журнал змін — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="uk" />

Рендерить стрічку змін (єдиного компонента `<Changelog>` немає — скомпонуйте `<ChangelogTimeline>` із дочірніх елементів `<ChangelogEntry>`):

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

- **Керування фокусом** — `useFocusTrap` у модальних вікнах і бічних панелях, `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) при закритті.
- **Навігація з клавіатури** — повноцінна підтримка для меню, вкладок, покрокових індикаторів, палітри команд та лайтбоксу.
- **Ролі ARIA** — коректні атрибути `role` / `aria-*`.
- **Текст для читачів екрана** — допоміжний стиль `srOnly`, `SkipLink` та `announceToScreenReader` (`@omnitron-dev/prism/core`) для кнопок лише з іконкою та індикаторів стану.
- **Зменшений рух** — анімації враховують `prefers-reduced-motion`.

Кнопки, поля введення та селекти успадковують основу доступності MUI v9, яка «з коробки» відповідає стандарту WCAG 2.1 AA.

## Рефи (React 19) {#refs-react-19}

Кожен компонент prism надає доступ до свого базового елемента DOM через стандартний пропс `ref`. React 19 передає `ref` безпосередньо через пропси — **немає обгортки `forwardRef`**, крізь яку потрібно прокидати посилання, і в коді споживачів також не потрібен `React.forwardRef`.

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

Компоненти, що надають імперативний дескриптор, прикріплюють його тип через поле `ref?: Ref<HandleType>` у своєму інтерфейсі пропсів — така сама зручність на стороні виклику, без зайвого шаблону `useImperativeHandle` для споживача.

## Пропси слотів MUI v9 {#mui-v9-slot-props}

Для компонентів зі слотами (`<TextField>`, `<Select>`, `<Autocomplete>`, …) prism реекспортує API `slotProps` із MUI v9. Застарілі форми `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` досі працюють для зворотної сумісності, але виводять попередження про застарілість у режимі розробки MUI v9 — переходьте на `slotProps={{ input: { … } }}` тощо під час роботи з кожним споживачем.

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

Та сама міграція стосується Tabs (`TabIndicatorProps` → `slotProps.indicator`), Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`) та Autocomplete (`componentsProps` → `slotProps`).

## Імпорти компонентів {#per-component-subpaths}

Використовуйте barrel-модуль компонентів для елементів керування нижче. В [індексі пакетів](../../reference/api-index.mdx) перелічено окремі точки входу для більших функцій, як-от мапа та дослідницький редактор.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Також експортується {#also-exported}

Ці компоненти експортуються з `@omnitron-dev/prism/components` і не мали окремого розділу тут. Вони наведені зі своїми реальними сигнатурами, а не вигаданими прикладами — бракувало лише згадки про те, що вони існують.

### Списки та компонування {#lists-and-layout}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ----------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Віртуалізований список на базі `@tanstack/react-virtual`. Вимірює рядки під час монтування, тому **змінна висота працює** і рядок може розгортатися без порушення прокручування. Зберігайте `getKey` стабільним і передавайте новий масив `items` при зміні порядку, щоб кешовані виміри рядків зберігалися під час прокручування та непов'язаних повторних рендерів батьківського компонента. Вказуйте `maxHeight`, коли батьківський елемент не обмежений по висоті, наприклад усередині Dialog (застосовує `contain: 'content'` замість `'strict'`, щоб області перегляду з автовисотою залишалися видимими). `onEndReached` вимірює реальну відстань прокручування відносно `loadMoreThreshold` і спрацьовує один раз за досягнення порогу (та знову, коли доданий хвіст залишається в межах діапазону) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Обгортає кожен прямий дочірній елемент у комірку сітки |
| `ContentRoot` | стилізований `div` | Типографічний контейнер, у який рендерер вмісту виводить контент |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навігація документацією](#doclayout) з опційною компактною рейкою |

### Вміст {#content}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ----------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, … }` | `Markdown` (у `content-renderer`) додає підсвічування синтаксису; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) рендерить санітизований Markdown + HTML без граматик підсвічування |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Одне емодзі з набору без завантаження датасету палітри вибору (окремий підшлях `@omnitron-dev/prism/components/emoji`; стан помилки SVG Twemoji залишається ізольованим для кожного гліфа `native`) |
| `FlagIcon` | `{ code, … }` | Прапор країни, який використовує `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, який відкочується до іконки в разі збою завантаження джерела |

### Зворотний зв'язок та накладання {#feedback-and-overlays}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ----------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Сповіщення в потоці документа, а не на краю сторінки. Щодо помилок форм див. політику в розділі [Форми](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для поверхні, над якою немає `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Випливне вікно (popover), для якого створено `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Накладені одне на одного зображення профілів із лічильником надлишку |

### Діаграми {#charts}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ----------- |
| `ChartLegends` | `{ … }` | Рядки легенди, які можна використовувати окремо від діаграми |
| `ChartLoading` | `{ sx, className, type }` | Скелетон у формі діаграми |

### Внутрішні компоненти навігації {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` та `NavSectionMini` утворюють API навігації й описані вище. Компоненти, з яких вони зібрані — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — експортуються для того, щоб проєкт міг побудувати структуру навігації, яку не покривають чотири пресети. Використовуйте їх лише в таких випадках; пресети містять логіку доступності.

### В інших розділах {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` та `MapCoverageLayer` мають власну сторінку: [Мапи](./maps.md). Поля введення `Field.*` описані в розділі [Форми](./forms.md).

## Дослідницькі документи {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="uk" />

`@omnitron-dev/prism/components/research` додає шлях «Markdown із збереженням вихідного коду → типізований документ → React». Імпортуйте `@omnitron-dev/prism/components/research/styles.css` один раз. Він підтримує GFM, стабільні Unicode-якорі заголовків, примітки, вкладки, KaTeX і суворі діаграми Mermaid. `parseResearchMarkdown(source, documentId)` повертає дерево документа, структуру заголовків і діагностику; атрибути вузлів зберігають вихідні позиції.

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

Використовуйте `$...$` / `$$...$$` для математичних формул, блок коду `mermaid` для діаграм і блок коду `prism` із вмістом `{"type":"quantity","version":1,"props":{"value":3}}` для зареєстрованого віджета. `:::note`, `:::warning` і `:::tabs` із вкладеними `:::tab{label="..."}` використовують синтаксис директив. Користувацькі віджети — це звичайні React-компоненти, що належать хосту, з явною версіонованою валідацією пропсів. Вихідний текст не може імпортувати JavaScript, реєструвати компоненти чи надавати доступ. Реєстри належать кожному окремому документу, а не глобальному стану процесу. `TipTapRenderer` також надає `nodeRenderers` і `inheritRegisteredNodes`; наявні глобальні реєстрації залишаються підтримуваними за замовчуванням, тоді як `ResearchDocument` вимикає успадкування.

Сирий HTML і непідтримувані конструкції залишаються інертними та супроводжуються діагностикою вихідного коду. Непідтримувані рушії діаграм зберігають свій вихідний код; Pintora не інтерпретується як Mermaid. TeX виконується з вимкненим режимом довіри та обмеженнями на розгортання макросів і розмір. Вихідний код Mermaid не може змінювати конфігурацію рендерера; відрендерений SVG очищується та відображається як ізольоване SVG-зображення, зберігаючи стилі макета без вставлення контрольованого документом CSS на сторінку. Активні елементи та посилання видаляються; межа зображення у браузері вимикає скрипти та зовнішні ресурси. Зміни теми виконуються послідовно. Діаграми центруються до своєї природної ширини та стискаються до 75% на вузьких екранах перед появою горизонтальної прокрутки; власні рендерери можуть повторно використовувати `diagramMediaStyle(viewBox, fit)` і `useDiagramFontRevision(fontFamily)` з `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"` під час рендерингу вмісту, що використовує явні якорі заголовків `{#id}`, фрагментні посилання з просторами імен і виноски у стилі Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вкладені виноски з додатковими двокрапками, буквальні непарні відкривальні маркери, неушкоджені блоки коду всередині коду/математики/сирого HTML і виноски одразу після завершеного HTML-коментаря або простого парного `<div>`). Для рендерингу недовірених або приватних повідомлень `Markdown` з `@omnitron-dev/prism/components/content-renderer` і `MarkdownView` з `@omnitron-dev/prism/components/markdown-view` підтримують `embeddedMedia="text"`, щоб показувати описи зображень, залишаючи звичайні посилання клікабельними. Обмеження на вихідний код, AST, блоки та ребра обмежують прийняті вхідні дані, а **не час виконання**: Mermaid працює в головному потоці браузера. Віджети, що належать хосту, повинні самостійно дотримуватися політик хоста щодо доступності, ресурсів, мережі та дозволів. Цей рендерер забезпечує відображення, а не перевірку доведень або предметно-орієнтовану семантику доведень. Хост володіє незмінним ідентифікатором ревізії, перевіркою дайджесту, авторизацією та публікацією. Невідомі або збійні блоки зберігають вихідний код, а не маскуються під успішну перевірку.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="uk" />

Блоково-орієнтований науковий редактор, що використовує Tiptap/ProseMirror і той самий контракт Markdown, математичних формул, діаграм та віджетів, що й `ResearchDocument`.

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

`initialSource` навмисно є лише початковим значенням, а не керованим рядком при кожному натисканні клавіші. Замініть React `key`, коли завантажуєте іншу редакцію або явно узгоджуєте конфлікт. `onChange` отримує синхронний незмінний `ResearchSnapshot` (`format`, `blocks`, `getSource()`); операція збереження не чекає на відкладене (debounced) оновлення. Зберігайте повернутий Markdown, а не внутрішній JSON ProseMirror. Хост відповідає за ревізії, авторизацію, запити на збереження, конфлікти та спільну роботу.

| Проп | Призначення |
| ---- | ----------- |
| `initialSource` | Початковий Markdown. Для незмінених блоків зберігається оригінальний вихідний текст. |
| `onChange` | Знімок транзакції; зберігайте останній знімок у ref, щоб уникнути повторного рендерингу всього застосунку. |
| `ref` | `getSnapshot()` та `focus()`. |
| `readOnly` | Блокує як елементи керування, так і редаговану область. |
| `maxSourceLength` | Обмеження довжини вихідного тексту в кодових одиницях UTF-16, обмежене глобальним лімітом парсера досліджень. |
| `labels`, `previewLabels` | Елементи керування редактора та спільні підписи наукового попереднього перегляду. |
| `widgets` | Явний ізольований реєстр `ResearchWidgets`. |
| `insertions` | Додаткові шаблони блоків `{ id, label, source, keywords? }`, які надає хост. |
| `blockControls` | Показувати одну контекстну панель керування блоком на полях (за замовчуванням `true`). Команди з клавіатури залишаються доступними, навіть коли панель прихована. |
| `className`, `sx` | Сумісне з темою налаштування оформлення. |

Введіть `/` у порожньому абзаці, щоб відкрити палітру вставки. Заголовки, списки, списки завдань, код, вбудовані рівняння та прості таблиці GFM мають редаговану структуру. Блокові рівняння, діаграми, зареєстровані віджети та непідтримуваний синтаксис зберігають вихідний код як атомарні блоки з науковим попереднім переглядом і діалогом редагування вихідного коду. Контекстна панель на полях пропонує вставку та меню блока біля наведеного або вибраного блока. Перетягніть ручку захоплення, щоб змінити порядок; на сенсорних пристроях користуйтеся меню. Комбінація Ctrl/Command + Alt + Up/Down переміщує поточний блок без вказівника. Усі три способи використовують спільні транзакції ProseMirror на основі ідентифікаторів, відхиляють застарілі ідентифікатори та зберігають курсор усередині переміщеного абзацу. Кожна окрема операція над блоком є незалежним кроком скасування (undo), відокремленим від суміжного введення тексту. Підписи `blockMenu` і `dragBlock` можна локалізувати. Для документа монтується лише одна бічна панель керування; науковий вміст не копіюється до другого редагованого дерева DOM. Редагування всього документа та вихідного коду окремого блока є явними операціями. Перемикання в режим `readOnly` закриває відкриті діалоги редагування та блокує команди транзакцій. Непідтримувані об'єднання клітинок таблиці та операції, що перевищують бюджет, відхиляються, а не тихо вирівнюються чи обрізаються; якщо фільтр ProseMirror відхиляє транзакцію редагування документа, вихідного коду блока або посилання, редактор генерує `source_rejected` і залишає діалог відкритим зі збереженими введеними користувачем даними.

Незмінені блоки зберігають оригінальні закінчення рядків і синтаксис. Відредаговані підтримувані блоки серіалізуються з екрануванням Markdown. Це **не** гарантія побайтового збереження після кожного редагування: перенесення через буфер обміну HTML може канонізувати звичайний Markdown. Атоми формул, непрозорий науковий вихідний код і підтримуване форматування зберігаються. Посилання в стилі виносок, вирівняні таблиці та невідомі конструкції залишаються блоками вихідного коду, а не деструктивно апроксимуються. Сесійні ідентифікатори блоків не є стабільними ідентифікаторами публікації чи цитування; зберігайте незмінний ідентифікатор редакції та локатори джерел у моделі застосунку.

Наукові попередні перегляди активуються поблизу видимої області екрана. React не перерендерює батьківський документ для кожної транзакції; серіалізація незмінених блоків кешується за незмінним вузлом ProseMirror. Серіалізація та структурна валідація все одно мають витрати, пропорційні розміру документа, а React-подання вузлів також мають власну вартість. Вимірюйте затримку введення в браузері окремо від парсингу чи серіалізації; жодних гарантій щодо константного часу редагування чи довільного розміру документа не надається.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="uk" />

Налаштовувана поверхня React Flow для типізованих зв'язків знань. Модель даних не залежить від координат вузлів React Flow. Зв'язок є повноцінним вузлом із впорядкованими іменованими вхідними та вихідними входженнями; він не зводиться до непов'язаних попарних ребер.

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

Компонент не засвідчує достовірність зв'язку. Хост визначає, чи представляє він цитування, гіпотезу, виведення або інше відношення. Повторювані учасники в різних ролях зберігаються, а цикли дозволені. Валідація вхідних даних відхиляє дублікати ідентифікаторів та висячі посилання. Ідентифікатори сутностей і зв'язків мають незалежні простори імен.

| Проп | Призначення |
| ---- | ----------- |
| `data` | `KnowledgeGraphData` із сутностями та зв'язками. |
| `visibleBudget` | Максимальна кількість видимих вузлів сутностей і зв'язків; за замовчуванням 300. |
| `labels` | Локалізовані елементи керування, інструкції та діагностика. |
| `onSelect` | Вибір сутності або зв'язку, включно зі скиданням вибору. |
| `layout` | Надані хостом координати для `KnowledgeProjection`. |
| `onLayoutChange` | Візуальні координати після перетягування; не є семантичною мутацією графа. |
| `renderDetails` | Інспектор хоста для вибраного об'єкта. |
| `height` | Висота мапи, за замовчуванням 560px. |
| `edgeLabelGap` | Мінімальний зазор у просторі полотна між виміряними мітками ролей і вузлами; за замовчуванням 8. |
| `edgeLabelMaxWidth` | Максимальна ширина мітки до перенесення рядка в одиницях полотна; за замовчуванням 240. |
| `className`, `sx` | Стилізація та інтеграція з темою. |

Індекс із пошуком і мапа мають спільний стан вибору. Елемент керування розгортанням відкриває доступну повноекранну робочу область, діалогове вікно якої отримує свою доступну назву з видимого заголовка графа (`aria-labelledby`), зберігаючи при цьому вибір і макет; клавіша Escape або кнопка згортання закриває діалог і повертає клавіатурний фокус на кнопку розгортання (`labels.title`, `labels.expand` і `labels.collapse` локалізують ці елементи керування). Доступні з клавіатури елементи керування індексом і подання у вигляді списку надають альтернативу просторовій навігації. Обмежений окіл допускає зв'язок лише разом з усіма його кінцевими точками. Інтерфейс явно повідомляє про пропущені зв'язки. Великий граф відкривається з індексу, з якого користувач обирає окіл; відсутнє ребро в цьому поданні не означає відсутності зв'язку. Передавайте лише авторизовані дані: цей бюджет відображення не є контролем доступу, лімітом сховища або заміною серверної пагінації. Сітка за замовчуванням є детермінованим початковим макетом, а не причинно-наслідковим упорядкуванням. Використовуйте `entityNodeId` і `relationNodeId` під час передачі координат.

Мітки ролей використовують один спільний виміряний шар розміщення. Кожне впорядковане входження зберігає свій повний текст та ідентичність, включно з повторюваними учасниками. Prism вимірює відрендерену рамку мітки, переносить довгі назви ролей і розміщує рамки так, щоб вони не перекривали інші мітки та вузли. Зміщені мітки мають пунктирну лінію-виноску до середини власного шляху. Розміщення є детермінованим для виміряної геометрії; воно не претендує на глобально мінімальний макет і не кодує семантичний пріоритет через позицію.

Компонент перераховує розміщення, коли змінюються шляхи, текст, шрифти або розміри вузлів. Панорамування та масштабування трансформують ту саму геометрію простору. Елемент керування припасуванням враховує мітки за межами границь вузлів; подальші редагування зберігають область перегляду користувача. Усі допущені ребра залишаються змонтованими, тож відсікання за межами області перегляду (viewport culling) не може непомітно відкинути ролі або змінити їхнє розміщення. `visibleBudget` все одно обмежує допущену проєкцію інцидентності. Виберіть лінію, щоб оглянути її зв'язок і повний впорядкований список портів; індекс із пошуком залишається альтернативою для клавіатури. Використовуйте `useKnowledgeNavigation` з `@omnitron-dev/prism/components/knowledge-graph`, щоб керувати вкладеною навігацією околом (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`), зберігаючи фокус.

### Вибір рушіїв та межі застосування {#engine-choices-and-scope}

Науковий редактор розширює наявний стек Tiptap/ProseMirror, що дає змогу уникнути другої несумісної моделі документа. BlockNote надає готовий блоковий інтерфейс поверх ProseMirror; Lexical забезпечує іншу систему стану редактора та плагінів; Slate/Plate, Milkdown, Editor.js і Quill пропонують інші контракти інтеграції. Жоден із них не є автоматично швидшим для цього робочого навантаження. Обраний підхід об'єднує в межах одного контракту дизайн MUI, що контролюється хостом Prism, збереження Markdown і рендеринг наукового контенту. Підписки на транзакції та ізольований рендеринг React розроблено з урахуванням [настанов щодо продуктивності](https://tiptap.dev/docs/guides/performance) Tiptap.

Для інтерактивних діаграм зв'язків із можливістю інспектування використовується React Flow. Його [настанови щодо продуктивності](https://reactflow.dev/learn/advanced-use/performance) лягли в основу стабільних компонентів вузлів, мемоїзованих проєкцій та обмежених представлень. Рендерери на базі Canvas або WebGL, як-от Cytoscape чи Sigma, залишаються можливим вибором на рівні хоста для агрегованих оглядів після вимірювання фактичного масштабу. Поточний компонент не є необмеженим полотном на мільйон вузлів або рушієм семантичного логічного виведення. Обидва компоненти підтримують підписи, дані, політики та реєстри розширень, що належать застосунку; жоден із них не вимагає конкретного доменного бекенду.

Дослідницький редактор Prism — це незалежно реалізований інтерфейс на відкритому ядрі Tiptap/ProseMirror. Він не містить платного шаблону Tiptap Notion. Блоковий стиль взаємодії не є форматом зберігання або моделлю доведення. Спільна робота в реальному часі, постійні ідентифікатори блоків, офлайн-чернетки, доменно-специфічні семантичні команди та перевірка доведень потребують явних хост-протоколів і не забезпечуються самими блоковими елементами керування. Набір приймальних браузерних тестів охоплює реальне перетягування, переміщення з клавіатури, вузькі темні макети, доступність і точні серіалізовані знімки вихідного тексту. Окремий тестовий сценарій введення тексту з 2000 блоками фіксує часові інтервали від beforeinput до кадру анімації; це локальні діагностичні вимірювання, а не польові метрики INP чи заявка на звання найшвидшого редактора.

### Додаткові експортовані компоненти {#additional-exported-components}

| Компонент / допоміжна функція | Точка входу | Призначення |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Вибір емодзі з можливістю пошуку (набір даних ~80 kB у gzip; імпортуйте через його підшлях, щоб обмежити завантаження конкретним маршрутом) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Рендерер окремого гліфа емодзі без каталогу пошуку для вибору |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Санітизований рендерер Markdown + HTML без граматик підсвічування синтаксису |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Структуроване відображення TipTap лише для читання без залежностей редактора |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Доступна числова таблиця порівняння зі спільним діапазоном і виразними формами SVG |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Доступна панель пагінації за непрозорим курсором (`first`, `previous`, `next`, `pending`, `labels`, `status`) зі збереженням фокусу |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Серверно-нейтральні допоміжні функції точного форматування десяткових чисел і сум монет (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Серверно-нейтральна фабрика монітора оновлень без React і MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Горизонтальна стрічка елементів із прив'язкою прокручування CSS, адаптивною шириною `itemWidth` і стрілками прокручування, чутливими до наведення курсора |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Локалізований індикатор зворотного відліку стану, що переходить через стани `later` → `soon` → `urgent` → `overdue`, із підказкою `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Згортуваний слот розміщення `tile`/`banner`/`compact` зі станом завантаження, що зберігає макет |
| `useAccordion` | `@omnitron-dev/prism/components` | Допоміжний хук для керованого та некерованого стану акордеона |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Імперативний тригер запобіжника помилок і допоміжні функції розбору кадрів стека |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Плагін спойлерів для Markdown та допоміжні функції конвертації HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Налаштовувані примітиви панелі інструментів і розширення для TipTap |

## Вибірковий імпорт компонентів {#opt-in-component-imports}

Console імпортує свої компоненти через окремі точки входу пакета. Кожна точка входу в опублікованій збірці містить як JavaScript, так і декларації типів, тож застосунки можуть використовувати навігацію, зворотний зв'язок і таблиці даних без завантаження мап або повнофункціональних текстових редакторів.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Незалежно можна імпортувати такі групи компонентів:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (а також окремі підшляхи таблиць стилів `*/styles.css` для `content-renderer`, `knowledge-graph`, `map`, `research` та `research-editor`).

Використовуйте `@omnitron-dev/prism/core` (або `@omnitron-dev/prism/core/ltr` для застосунків із фіксованим напрямком LTR без `stylis-plugin-rtl`) для `PrismProvider` та його базових хуків, `@omnitron-dev/prism/ui` для легковагових примітивів MUI v9 і `PrismDatePicker`, `@omnitron-dev/prism/layouts` для компонування макетів, `@omnitron-dev/prism/state` для сховищ стану, `@omnitron-dev/prism/netron` для RPC і захисників автентифікації, а також серверно-нейтральні `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, коли потрібно уникнути залежностей клієнтського інтерфейсу. Кореневий індексний експорт залишається сумісним, але вибірковий імпорт дає споживачу точніший контроль над графом залежностей.

## Див. також {#see-also}

- [Блоки](./blocks.md) — повносторінкові композиції, побудовані з компонентів
- [Макети](./layouts.md) — компоненти оболонки
- [Форми](./forms.md) — `<Field>` та форми на основі схем
- [Каталог хуків](./hooks-catalog.md) — усі 55 React-хуків
- [Тема](./theme.md) — кольори, типографіка, темна тема
