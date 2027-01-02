---
sidebar_position: 2
id: "uk/frontend/prism/components"
slug: "/uk/docs/frontend/prism/components"
title: "Каталог компонентів"
description: "Покомпонентний довідник віджетів у Prism."
locale: "uk"
canonicalId: "frontend/prism/components"
canonicalSha256: "d2d4a7372837a278"
---

# Каталог компонентів {#components-catalog}

Оберіть завдання, спробуйте приклад і відкрийте **Source code**, щоб переглянути TypeScript.
Довідник залишається доступним навіть із вимкненим JavaScript.

| Завдання | Перейти до |
| --- | --- |
| Пояснити помилку або показати перебіг | [Стан і зворотний зв'язок](#status--feedback) |
| Запропонувати перезавантаження без втрати чернетки | [Сповіщення про оновлення](#update-notices) |
| Показати записи | [Відображення даних](#data-display) |
| Переходити між екранами | [Навігація](#navigation) |
| Зібрати введені дані | [Форми](#input--form) |
| Упорядкувати сторінку | [Утиліти компонування](#layout--utility) або [макети сторінок](./layouts.md) |
| Зібрати робочий простір документа | [Макет документа](#doclayout) або [дослідницькі робочі простори](./research.md) |

Використовуйте [блоки](./blocks.md) для готових секцій екрана.
Перед інтеграцією компонента перевірте [імпорти](#per-component-subpaths) та [поведінку клавіатури](#accessibility--across-the-catalog).

## Стан і зворотний зв'язок {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Цей приклад запускається у коректному стані. Оберіть **Show validation error**, щоб переглянути
`FormAlert`; це повідомлення належить лише до цього прикладу.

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
| `onClose` | `() => void` | — | Колбек закриття (кнопка закриття рендериться лише за `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Візуальна насиченість |
| `icon` | `ReactNode \| false` | (визначається автоматично) | Перевизначення (або `false`, щоб приховати) |
| `closable` | `boolean` | `false` | Показати кнопку закриття (необхідно, щоб `onClose` рендерив кнопку) |

**`<FormAlert>`** — це канонічна поверхня для **вбудованих** помилок
форми — toast/snackbar зарезервовано для короткочасних фонових
подій. За замовчуванням має `severity="error"`; передавайте повідомлення через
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

Залишайте редактор змонтованим, коли надходить нова збірка. Створюйте один монітор на
застосунок і рендерьте його сповіщення над маршрутизатором. Читач належить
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

Наведений вище читач лише порівнює ідентифікатори збірок. Для технічного обслуговування використовуйте довірений
ендпоїнт стану, який явно дозволяє або завершує утримання. Перед увімкненням блокувальної відповіді вирішіть, як відображати кожен стан.

| Знімок | Що бачить користувач | Коли змінюється |
| --- | --- | --- |
| `current` | Жодного сповіщення | Також початковий серверний знімок до першого читання. |
| `scheduled` | Неблокувальне оголошення | Необов'язковий `checkAt` у мілісекундах епохи запитує повторне читання. Його досягнення не може запустити утримання. |
| `holding` | Модальне вікно з обов'язковим `title` | Підтверджений стан або `updates.hold(data)` після автентифікованої відмови через технічне обслуговування. |
| `unconfirmed` | Блокувальне сповіщення залишається відкритим | Збій читання або втрата з'єднання під час утримання. Запропонуйте `updates.refresh()`. |
| `available` / `load-error` | Неблокувальне сповіщення з наданою вами дією | Інша збірка або помилка попереднього завантаження Vite. Сама по собі помилка ресурсу не може довести наявність оновлення. |

`useUpdateMonitor` запускає та звільняє спостерігача разом зі своїм компонентом.
Інтервали за замовчуванням становлять 60 секунд у звичайному режимі та 5 секунд під час блокування.
Читання завершуються за тайм-аутом через 5 секунд. Приховані або офлайн-вкладки припиняють опитування й
повторно перевіряють стан після повернення. Саме лише невдале читання не може зняти утримання. Залишайте
форму змонтованою за модальним вікном. Натискання Escape і кліки по фону не можуть його
закрити. Монітор ніколи не перезавантажує вкладку та не повторює дію користувача.
Щоб ініціалізувати монітор у ранньому модулі завантаження або серверно-нейтральному коді
без підключення React чи MUI, імпортуйте `createUpdateMonitor` (та його типи
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
із `@omnitron-dev/prism/update-monitor` — він експортує ту саму фабрику, що й
`@omnitron-dev/prism/components/alert`, водночас залишаючи `useUpdateMonitor` і
`UpdateNotice` всередині UI-точки входу.
Дивіться, як [Console обробляє збій маршруту](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` також експортує `<NotificationCenter>` —
доступний з клавіатури діалог сповіщень, який використовується в Console та спільних
дослідницьких робочих просторах. Відкриття діалогу ніколи не позначає елементи як прочитані автоматично;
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

Короткочасні глобальні сповіщення. `<PrismProvider>` **не** монтує
хост snackbar автоматично — обгорніть ваш застосунок у `<SnackbarProvider>` (з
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
    <SnackbarProvider defaultDuration={4_000}>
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
`info` / `close`. Налаштовуйте `defaultDuration`, `defaultPosition`
і `sx` на `<SnackbarProvider>` (`maxSnackbars` оголошено в типі властивостей
для сумісності, але ігнорується під час виконання: одночасно рендериться щонайбільше один snackbar,
і кожен виклик `show()` замінює поточний).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="uk" />

`<ConfirmDialog>` є керованим компонентом — передавайте `open` /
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
поки він виконується. Усередині `<ConfirmDialog>` захищає як `onConfirm`, так і
`onClose` синхронним рефом `acting`, тому швидкі подвійні кліки або повторні вхідні
колбеки ігноруються до того, як React зафіксує стан вимкнення, утримуючи асинхронні дії
заблокованими, доки активний `loading`. Також експортується пресет `<DeleteDialog>`. Передайте
`mobileSheet` (за замовчуванням `false`) у `<ConfirmDialog>` або `<DeleteDialog>` — або
застосуйте експортований хелпер `mobileDialogSheetSx` із
`@omnitron-dev/prism/components/confirm-dialog` до кастомного MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` — щоб рендерити нижню панель
нижче за `sm` (до `90dvh`, з урахуванням safe-area та `env(keyboard-inset-height)`,
прокручуваним вмістом і перенесенням кнопок дій), залишаючи десктопний режим, `fullScreen`
і `scroll="body"` без змін.

Для тривалих операційних перевірок, де заголовок і кнопки рішення мають залишатися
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

Не передавайте `onClose`, доки перевірку не можна безпечно закрити; фокус повертається до
елемента запуску після закриття через `useOverlayFocusReturn`.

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

Повноекранна смуга завантаження — типове використання як fallback для Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Передайте `portal`, щоб рендерити через портал, або перевизначте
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
спеціалізовані експорти `<CardSkeleton>` і `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="uk" />

Зрозуміла картка порожнього стану. Використовуйте на кожному списку, який може бути порожнім.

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
пресети.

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
обробників подій — вони потрапляють до глобальних обробників помилок window.
Не передавайте `fallback`, щоб використовувати вбудований екран помилки (із деталями
стеку в режимі розробки).

Розмістіть межу маршруту навколо outlet і залишайте постійні редактори
поза нею. Якщо нове значення `resetKeys` спричиняє збій, межа
показує fallback один раз. Наступна зміна ключів скидає вже
видимий fallback. Це запобігає повторним спробам рендерингу невдалого маршруту під час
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

Лінійний і круговий варіанти; детермінований і недетермінований
режими. (Єдиного експорту `<Progress>` немає — обирайте
конкретний компонент.)

`CountdownRing` веде зворотний відлік до **кінцевого терміну** (`Date` або рядок
ISO), а не протягом заданої тривалості: він переживає повторне монтування та
перехід вкладки у фоновий режим — обидві ситуації, з якими таймер тривалості працює неправильно.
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

`StatCard` приймає `label` і `value` (обидва обов'язкові), а також
`change` (відсоток, що відображається із зазначенням напрямку), `icon`,
`color`, `subtitle` та `loading`. Компонент розширює
`Omit<CardProps, 'children'>`, тому `title` є допустимим пропом —
успадкованим від `Card` — але це *заголовок картки*, а не
статистичний показник. Плитка, якій передано `title` і `total`, відобразить заголовок із
порожнім показником під ним, через що неправильна пара на перший погляд не виглядає
зламаною. На вузьких контейнерах `StatCard` використовує вбудований
контейнерний запит (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`,
коли передано `icon`): текстова колонка охайно переноситься (`minWidth: 0`,
`overflowWrap: 'anywhere'`), скелетони завантаження обмежуються шириною `maxWidth: '100%'`, а
декоративна обгортка `icon` (`aria-hidden="true"`) автоматично приховується при ширині менш як
`10rem`.

| Проп | Тип | За замовчуванням | Примітки |
| ---- | --- | ---------------- | -------- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Візуальна виразність |
| `title` | `ReactNode` | — | Заголовок картки |
| `subheader` | `ReactNode` | — | Підзаголовок картки |
| `headerAction` | `ReactNode` | — | Слот у верхньому правому куті заголовка |
| `actions` | `ReactNode` | — | Рядок дій у нижній частині |
| `disablePadding` | `boolean` | `false` | Прибрати внутрішні відступи вмісту |

Card розширює `Card` з MUI, тому пропи MUI (`onClick`, `elevation`,
`sx`, …) передаються далі напряму. Також експортуються `CardSection` і `StatCard`.
Картки зазвичай розміщують у `<Grid>` — сам `<Card>`
не відповідає за макет.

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

| Проп | Тип | За замовчуванням | Примітки |
| ---- | --- | ---------------- | -------- |
| `src` | `string` | — | URL зображення; за відсутності використовуються ініціали |
| `name` | `string` | — | Використовується для ініціалів і тексту `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Крапка-індикатор статусу |
| `badge` | `ReactNode` | — | Кутовий бейдж (наприклад, лічильник) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Резервне відображення є **детермінованим** — однакове ім'я завжди формує
той самий колір та ініціали, тож користувачів можна візуально розрізняти
навіть без фотографій.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="uk" />

`<Badge>` обгортає MUI Badge (використовуйте `badgeContent` / `variant="dot"`).
Для накладання лічильника зручнішим є допоміжний компонент `<CountBadge>` (із `count` /
`max`); `<StatusDot>` відображає окрему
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

Низькорівнева таблиця. Для більшості таблиць у застосунках краще використовувати
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) або
`<AdminDataTable>` (повторно експортується з `components/admin-filters`),
які додають фільтрацію, сортування, пагінацію та дії над рядками.

`<Table>` керується конфігурацією — передайте `columns` + `data` (це не
композиція у стилі MUI з `<TableRow>` / `<TableCell>`):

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

Починаючи з Prism 0.4.13, встановлюйте `rowHeader: true` для колонки, яка ідентифікує кожен запис. Її клітинки стають нативними заголовками рядків, тож екранний зчитувач може ідентифікувати запис під час читання значення в іншій колонці.
Компонент також підтримує пропи `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — формує один підписаний
`<tbody>` на групу на поточній сторінці з невиділюваними рядками `data-group-header`,
які пропускаються під час навігації клавішами зі стрілками у `TableViewport` і виключаються з
підрахунку пагінації зі збереженням початкових індексів сторінки в колбеках рядків),
а також `loading` (див. `TableProps`). І `Table`, і `AdminDataTable` використовують
обмежений `TableViewport` із підтримкою фокусу з клавіатури та локалізованим `scrollLabel`.
Пагінація залишається за межами області прокручування й адаптується до ширини контейнера
(приховує перемикач кількості рядків на сторінку, якщо `onRowsPerPageChange` не задано,
прибирає дублікати активного розміру сторінки та скидає рухомий фокус меню пагінації
при повторному відкритті);
`maxHeight` обмежує висоту рядків. Фіксовані клітинки заголовка використовують непрозору поверхню теми.
Рядки з `onRowClick` реагують на Enter і Space, коли фокус перебуває безпосередньо на рядку;
клавіатурні події від вкладених елементів керування зберігають свою стандартну поведінку.

Використовуйте `TableColumn.minWidth` або `sx` таблиці, щоб колонки залишалися читабельними.
`AdminDataTable` приймає `minWidth` для таблиці та `ColumnDef.minWidth` для
окремих колонок. Для складеної таблиці MUI використовуйте ту саму область перегляду напряму:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Тримайте пагінацію за межами `TableViewport`. Він забезпечує область прокручування, а не дані рядків,
сортування чи другу реалізацію пагінації.

Для числових порівнянь зі спільним діапазоном, де користувачам екранних зчитувачів і зрячим
читачам потрібні точні значення поряд із візуальними маркерами, `@omnitron-dev/prism/components/table`
(також повторно експортується з `@omnitron-dev/prism/components` і кореня пакета) експортує
`ComparisonScale` (разом із `ComparisonScaleProps` та `ComparisonScaleRow`):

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

`ComparisonScale` рендерить нативний `<table>` із заголовками рядків, декоративною
SVG-шкалою точкової діаграми (`aria-hidden="true"`) та значеннями у `<bdi>`. Кожен рядок використовує
одну з чотирьох різних форм маркерів (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` відображається на початку діапазону, `null` відображає `missingLabel` (за замовчуванням
`'—'`) без маркера, а некоректні межі, дубльовані ідентифікатори, непідтримувані форми чи
значення поза діапазоном викидають `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (також
повторно експортується з `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` і `@omnitron-dev/prism`) надає
адміністративну таблицю із серверною пагінацією, сортуванням і вибором рядків, побудовану на основі
`TableViewport` із чітким розмежуванням станів читання, щоб застарілі рядки та передчасні
підсумки ніколи не просочувалися між змінами запиту або авторизації.

| Стан | Пропи | Поведінка відображення |
| --- | --- | --- |
| Перше читання або зміна області | `loading={true}` (має пріоритет над `refreshing`) | Встановлює `aria-busy="true"` на таблиці, рендерить підпис `role="status"` (`loadingLabel`, за замовчуванням `'Loading data…'`) за межами зайнятої таблиці, показує скелетон-рядки з `aria-hidden` і приховує попередні рядки, `loadError`, `renderExpanded`, `bulkActions` та `TablePagination` (пригнічуючи передчасні підсумки `0–0 of 0`). |
| Оновлення тієї самої авторизованої сторінки | `refreshing={true}` із підтвердженими `data` (`loading={false}`) | Встановлює `aria-busy="true"`, оголошує `refreshingLabel` (за замовчуванням `'Refreshing data…'`) за межами таблиці, залишає поточні рядки та діапазон видимими в режимі лише для читання, вимикає сортування, вибір, навігацію клавіатурою у `TableViewport` і пагінацію, приховує `bulkActions` і частковий `loadError`, встановлює `inert` на `<tbody>`, переміщує фокус клавіатури з рядка з ключем (`rowKey` або `row.id != null` / `data-keyed`, утримуючи інтерактивні рядки з `tabIndex={-1}`) на `TableViewport` (`[role="region"]`) і відновлює фокус на тому самому вузлі DOM після чистого оновлення (скасовуючи відновлення при зміні пагінації/сортування, взаємодії користувача або відсутності рядка), а також блокує події вказівника, кліку, зміни, надсилання та активації з клавіатури від **порталів React** всередині клітинок або розгорнутих рядків (залишаючи активними `Tab` і `Escape` для переміщення фокусу та закриття). |
| Оновлення без придатних рядків | `refreshing={true}` із `data={[]}` | Рендерить лише статус `refreshingLabel` і скелетони з `aria-hidden`; приховує `emptyMessage`, `loadError`, пагінацію та `Previous page`. |
| Підтверджений порожній запит | `data={[]}`, `total={0}`, `!loading && !refreshing`, без `loadError` | Рендерить `<EmptyIcon />` та `emptyMessage` (`role="status"`) без діапазону пагінації та з неінтерактивними простими заголовками сортування. |
| Порожня наступна сторінка | `data={[]}`, `total > 0`, `!loading && !refreshing`, без `loadError` | Оголошує `paginationLabels.emptyPage` (за замовчуванням `'No rows on this page'`) і рендерить фокусовану кнопку `Previous page` (`paginationLabels.previousPage`), коли `page > 0`, без оманливого діапазону. |
| Помилка читання | Непорожній `loadError`, `!loading && !refreshing` | За `data={[]}`: показує `loadErrorLabels.empty` (`'Could not load this data'`) + деталі помилки, пригнічує `emptyMessage` і пагінацію та залишає активною кнопку `Previous page`, коли `page > 0`. За `data.length > 0`: рендерить банер попередження (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) над наявними рядками. |

`AdminDataTable` не зберігає внутрішнього кешу попередніх сторінок. Його елемент
керування пагінацією приховує вибір розміру сторінки, якщо `onPageSizeChange` не задано,
прибирає дублікати активного `pageSize` та скидає фокус меню при повторному відкритті. Вмикайте
`refreshing` **лише** тоді, коли автентифікований користувач, права доступу, робочий простір,
фільтри, сортування та сторінка залишаються незмінними. Щойно змінюється будь-що з переліченого, очистьте
попередні `data`, `total`, `selectedKeys`, відкриті меню рядків і `loadError`, встановіть
`loading={true}` та відкидайте запізнілі відповіді від замінених запитів.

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

<PrismExample example="chart" deferred="true" hydrate="visible" locale="uk" />

Обгортка над ApexCharts зі значеннями за замовчуванням, що враховують тему.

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

`useChart` об'єднує ваші перевизначення зі значеннями за замовчуванням у темі Prism
(кольори, лінії сітки, підказки, шрифти). Завжди використовуйте його
замість передавання сирих опцій ApexCharts — це забезпечує узгодженість оформлення.

Окрема точка входу `components/chart` тримає діаграми поза основним barrel-файлом
компонентів застосунку. Бібліотека побудови графіків завантажується ліниво. Числові значення висоти резервують
місце для графіка під час завантаження; обгортка може стискатися всередині flex/grid-контейнерів.
Підказки та легенди успадковують активну тему, включно з користувацькими префіксами
CSS-змінних. `prefers-reduced-motion` вимикає анімації, навіть якщо код виклику їх увімкнув.

Для операційних часових рядів використовуйте прямі лінії, явні одиниці вимірювання та мітки локального/UTC часу.
`ChartSeries` приймає `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` та
`Array<{ x: string | number; y: [number, number] | null }>` (для інтервалів `rangeBar` і
`rangeArea`, тоді як `number[]` верхнього рівня залишається числовим для секторних/кільцевих
діаграм). Використовуйте `null` (`y: null`) для пропущених точок; не підставляйте нуль і не з'єднуйте
довгі розриви. Надавайте доступну назву (`role="img"`, `aria-label`) та табличну
альтернативу, коли точні значення мають значення. Елементи керування вибором мають бути звичайними
кнопками з підтримкою клавіатури за межами зображення. `ChartLegends` переносить довгі підписи.

Підтримувані значення `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Типу `column` не існує — використовуйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" hydrate="visible" locale="uk" />

Слайди передаються як **children** (а не через проп масиву `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Проп | Тип | За замовчуванням |
| ---- | --- | ---------------- |
| `children` | `ReactNode` (слайди) | — |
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

<PrismExample example="lightbox" hydrate="visible" locale="uk" />

Керуйте станом відкриття та індексу за допомогою `useLightbox`, а потім передайте
`getLightboxProps()` через spread у `<Lightbox>` (який приймає масив
`slides`). Пропа `controller` немає:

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

Навігація з клавіатури (стрілки, Esc), елементи керування масштабуванням, мініатюри,
лічильник, опційні кнопки завантаження та поширення.

### Вибір точки на карті {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="uk" />

Виберіть точку на локальному шарі GeoJSON, переміщуйте карту або очистьте вибір. Приклад працює з комплектним воркером карти та власними даними.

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
резервний вміст у разі помилки (`fallbackSrc` URL або `fallback` ReactNode),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, рендериться навіть коли
відображається `fallback` або коли `src`/`srcSet` порожні),
відкладене завантаження за замовчуванням (вимкніть за допомогою `disableLazy`) та
необов'язковий `placeholder` під час завантаження. (Назва властивості — `ratio`, а не
`aspectRatio`.) Оновлення джерела (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) збільшують внутрішнє покоління рендеру, яке синхронно перемонтовує
базовий `<img>` і ігнорує застарілі зворотні виклики `onLoad`/`onError`
від витіснених запитів, уникаючи миготіння застарілих пікселів під час швидких
переходів `A → B → A`.

Для інтерактивних поверхонь завантаження/зміни аватара або банера імпортуйте `<ImageAction>`
(поруч з `Image` та `ImageWithDefault`) із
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

`ImageAction` обгортає `<Image>` в один доступний `ButtonBase` із відцентрованою
іконкою `CameraIcon` (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`); будь-яку дію видалення залишайте
сусідньою кнопкою, а не вкладайте інтерактивні елементи всередину неї.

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

Кожен тег має вигляд `{ id, name, slug, postCount, … }`; хмара масштабує
розмір тегів пропорційно до `postCount`. `variant="list"` натомість рендерить
ранжований список. `onTagClick` отримує повний об'єкт тегу.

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
| `backHref` | `string` | — | Показує стрілку «назад» перед заголовком |
| `action` | `ReactNode` | — | Слот для дії праворуч |
| `linkComponent` | `ElementType` | — | Компонент `Link` роутера для клієнтської навігації |

Передайте `linkComponent` (наприклад, `Link` з react-router), щоб
посилання навігаційних крихт залишалися на боці клієнта. Для предків указуйте реальні призначення, а поточну сторінку залишайте без `href`. Поточна сторінка оголошується за допомогою `aria-current="page"`. Посилання «назад», крихти та посилання згорнутого переповнення забезпечують розмір інтерактивної цілі щонайменше `24 × 24` px. Цей сайт містить виправлення Prism, яке зберігає читабельність обох рівнів в активній темі ще до гідратації.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="uk" />

Випадне меню. Поєднується з `<IconButton>` або будь-яким іншим тригером:

`<Menu>` керується конфігурацією — передайте `items` (масив `MenuItemDef[]`) і
керуйте станом відкриття та прив'язки за допомогою хука `useMenu`. Окремих дочірніх компонентів
`<MenuItem>` / `<MenuDivider>` немає:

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
Також експортується варіант `<ContextMenu>` для контекстних меню правою кнопкою миші.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="uk" />

Багатоколонкове випадне меню для сайтів із глибокою навігацією. Воно
керується конфігурацією — передайте масив `data` (дочірнього компонента `<MegaMenuColumn>`
немає). Використовуйте `MegaMenu` (автоматичний режим) або явні
варіанти `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Компактні картки для навігаційних хабів. `<NavCard>` здійснює навігацію через
`to` + `linkComponent` (а не `href`); `icon` має тип `ReactNode`.
`<NavCardGrid>` автоматично переносить елементи на основі `minTileWidth` (а не фіксованої
кількості `columns`):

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

Конструктор навігації бічної панелі. `<DashboardLayout>` використовує його
всередині; ви можете застосовувати його окремо:

Керується властивістю `data` — масивом секцій, кожна з яких має
необов'язковий `subheader` і масив `items` (активний стан
визначається з роутера автоматично):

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

Передавайте React-елементи іконок безпосередньо або передавайте рядкові ключі іконок разом із мапою
`render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (без
`render.navIcon` рядкові ключі рендеряться як звичайний текст).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` —
це явні варіанти макета.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="uk" />

Індикатор завантаження у верхній частині сторінки — відображається під час переходів між маршрутами. Передавайте
йому поточний `pathname` (і за потреби `search`) із
роутера; він завершується, коли ці значення змінюються:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (за замовчуванням 100 мс) запобігає миготінню під час швидких переходів.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="uk" />

`<Stepper>` керується конфігурацією — передайте масив `steps` (окремого
компонента `<Step>` немає):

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

За замовчуванням горизонтальний; передайте `orientation="vertical"` для бічного
степера. `StepperActions` + `useStepper` забезпечують зв'язування переходів «далі»/«назад»/«скинути».

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="uk" />

Окремого компонента `<Tab>` немає. Або передайте масив `tabs`
зі структурою `{ value, label, content }`, або скомпонуйте дочірні елементи `<TabPanel>` —
`<Tabs>` формує смугу вкладок із `value` / `label` кожної панелі
та рендерить активну. `onChange`
отримує нове значення безпосередньо.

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

Хук `useTabs` керує станом активного значення замість вас, коли це
потрібно за межами компонента.

Некеровані вкладки вибирають доступний елемент. Якщо всі елементи вимкнені,
активної панелі немає. Керовані вкладки, у яких `value` відсутній або вимкнений, також залишають усі
вбудовані панелі неактивними. Для попереднього перегляду лише для читання або подання, що очікує гідратації,
зберігайте вибір у керованому стані `value` та `onChange`, рендерячи
початковий вміст поза межами вимкненої смуги вкладок (або через зовнішній `panelId`);
увімкнення вкладок після цього активує цей вибір. Передайте `panelId` у `TabItem`, щоб зв'язати вкладку із зовнішньою панеллю, коли
`content` опущено, і задайте `compactBelow` (`Breakpoint | number`), щоб вимірювати
flex-слот смуги вкладок (за винятком `action`) через `ResizeObserver` і перемикатися
на `NativeSelect` нижче порога — плавно передаючи фокус під час зміни
режиму, зберігаючи вибір без виклику `onChange` та перемикаючи ролі панелей
на `role="region"` (вкладки з можливістю закриття залишаються вкладками за будь-якої ширини).

Для вкладок, які можна закривати індивідуально, задайте `closable: true` для кожного елемента та передайте
`onClose(value)`. Іконка закриття є частиною такої вкладки, а клавіша **Delete** надсилає запит на
закриття, коли вкладка має фокус. Натискання кнопки закриття не вибирає неактивну вкладку.
`closeDisabled` призупиняє можливість закриття, залишаючи вибір доступним;
`closeLabel` надає локалізовану доступну назву. Ті самі параметри працюють і для
дочірніх елементів `TabPanel`. Закриття є запитом: за підтвердження та
видалення, а також за вибір у керованому режимі відповідає сторона виклику. Після видалення фокус переміщується на наступну доступну
вкладку або на попередню, якщо закрито останню. Коли всі вкладки
видалено, сторона виклику має перевести фокус на елемент керування створенням або іншу логічну
наступну дію. За замовчуванням вкладки залишаються незакривними.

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

Обгорніть вміст у `<ScrollSpyProvider>`, позначте кожну відстежувану область
за допомогою `<ScrollSpySection id="…">` і зчитуйте видиму секцію
з хука `useScrollSpy()` (`activeId`), щоб керувати власною
навігацією. Універсального навігаційного віджета `<ScrollSpy items={…}>` немає:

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

Відстежує, яка секція перебуває в області перегляду, через `activeId`. Використовується на сторінках
документації.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="uk" />

Прокручує вікно назад догори щоразу, коли змінюється маршрут —
передайте поточний `pathname` з роутера:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Це скидає прокручування під час навігації — це не плаваюча
кнопка «догори». Для цього дивіться хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="uk" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кросбраузерна стилізація нативного прокручування. За наявності точного вказівника повзунок
прозорий у стані спокою та з'являється при наведенні на контейнер або при фокусі з клавіатури всередині.
Видимість не змінює розмір області прокручування. Сенсорне введення та режим примусових кольорів
залишають нативні елементи керування помітними.

`autoHide` за замовчуванням має значення `true`; установіть `autoHide={false}` для постійно видимого повзунка.
`hideScrollbar` усе ще явно приховує смугу прокручування, зберігаючи саме прокручування.
Спільний базовий CSS забезпечує таку саму поведінку для вкладених областей переповнення.

## Введення даних і форми {#input--form}

### `Field` (простір імен: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="uk" />

`Field` — це **простір імен** полів введення, інтегрованих із react-hook-form: ви використовуєте `<Field.Text>`, `<Field.Select>`, `<Field.Number>` тощо, а не єдиний поліморфний елемент `<Field>`. Кожне поле зчитує дані з навколишнього `FormProvider` бібліотеки react-hook-form за `name`:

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

Доступні компоненти включають `Field.Text`, `Field.Select`, `Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`, `Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`, `Field.Slider`, `Field.DatePicker`, `Field.TimePicker`, `Field.DateTimePicker`, `Field.Code`, `Field.Upload`, `Field.Phone`, `Field.CountrySelect`, `Field.Editor` та інші.

Кожне текстове поле розширює пропси `TextField` з MUI і додатково приймає:

| Проп | Тип | Примітки |
| ---- | ---- | -------- |
| `name` | `string` | Прив’язується до поля react-hook-form (обов’язковий) |
| `rules` | `RegisterOptions` | Правила валідації react-hook-form для окремого поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Успадковано від `TextField` з MUI |

Якщо ви обгортаєте форму в [`<SchemaProvider>`](./forms.md), повідомлення зі схеми Zod передаються у поля (з підтримкою i18n); `rules` перевизначає налаштування для окремого поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="uk" />

Невеликий чип статусу або категорії (це не HTML-елемент форми `<label>`). Використовуйте `color` + `variant` для індикаторів статусу; `StatusLabel` і `BooleanLabel` є готовими пресетами:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Ізольована точка входу — `@omnitron-dev/prism/components/label`. Доступні варіанти: `soft` (за замовчуванням), `filled`, `outlined` та `inverted`. Для кольорових м’яких міток (`soft`) контрастність вимірюється відносно їхньої напівпрозорої заливки, накладеної поверх поверхні paper теми, а не лише самого кольору paper. Вони обирають тон із контрастністю щонайменше 4.5:1 для дрібного тексту, використовуючи за потреби розширену тональну шкалу Prism. Це також охоплює пресети з інвертованими тональними ролями в темній темі. Інвертовані мітки використовують для порівняння свою білу поверхню.

Кольори залишаються прив’язаними до CSS-змінних теми та користувацького префікса. Звичайні палітри MUI без відповідного тону або фірмові кольори, які може обчислити лише браузер, відкочуються до семантичного кольору тексту. Проп `sx` може перевизначати зовнішній вигляд; змінюючи колір поверхні чи тексту, перевіряйте підсумкову контрастність. Завжди супроводжуйте колір текстовим позначенням стану та використовуйте розбірливий розмір тексту всередині масштабованих візуалізацій.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="uk" />

Поле пошуку з відкладеним спрацюванням (debounce) і кнопкою очищення:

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

Коли `debounce > 0`, `onChange` викликається через зазначену кількість мілісекунд після того, як користувач припиняє введення (передається сирий рядок) — це позбавляє потреби підключати `useDebounce` у кожному місці виклику. Кнопка очищення вбудована. Атрибут `aria-label` задає назву поля незалежно від його плейсхолдера; `clearTooltip` задає назву кнопки очищення.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="uk" />

`<DateRangePicker>` — це діалогове вікно, кероване хуком `useDateRangePicker` — просто передайте результат хука через оператор розгортання (дати є значеннями Day.js):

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

`variant` набуває значення `'input'` (за замовчуванням) або `'calendar'`; передайте `translations` для локалізації діалогу (включно з `loading`, `loadError` і `retry` для бандла `@mui/x-date-pickers`, що завантажується на вимогу під час першого відкриття діалогу — клавіша Escape і кнопка скасування залишаються активними під час завантаження, кнопка підтвердження чекає, доки поля завантажаться й пройдуть валідацію, а в разі помилки завантаження показується банер із `role="alert"` та елементом повторної спроби). Також експортується `<DateRangeInput>` (вбудована форма з двох полів, яка відкриває діалог за натискання Enter або Space і синхронізує зовнішні оновлення `startDate`/`endDate` навіть під час завантаження).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="uk" />

Для полів тривалості (TTL, тайм-аути). Значення задається як тривалість **у секундах** (`null` = постійно / безстроково):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` отримує `number | null` (секунди). Передайте `labels`, щоб локалізувати назви одиниць виміру.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="uk" />

Випадний список країн за стандартом ISO 3166 із прапорами та пошуком. Він **не містить вбудованих ресурсів** — споживач сам передає список `options` (і за потреби функцію `getFlagSrc`); Prism не додає до бандла дані про країни:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значення та аргумент події зміни — це код ISO 3166-1 alpha-2 у нижньому регістрі.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="uk" />

Редактор форматованого тексту на базі TipTap і рендерер лише для читання. Проп `toolbar` приймає **пресет** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) або явну конфігурацію `{ items: [...] }` — а не просто масив:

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

Зміни передаються синхронно під час транзакції редактора; затримуйте (debounce) ресурсомістке збереження або попередній перегляд на боці хоста, а не в основній чернетці.
Вимкнені елементи панелі інструментів передають `disabled` безпосередньо до `ButtonBase`, тому недоступні команди пропускаються під час навігації клавішею Tab і не можуть спрацювати; `useToolbarState` обчислює `canUndo` та `canRedo` незалежно, тож порожній стек скасування ніколи не вимикає повтор дії.

Щоб зменшити розмір бандла, коли маршруту не потрібне підсвічування синтаксису або редагування:

- Імпортуйте `Editor` з `@omnitron-dev/prism/components/editor/plain`, щоб отримати ті самі пресети панелі інструментів і звичайні редаговані блоки коду (зі збереженням атрибута мови блоку коду) без додавання граматик lowlight чи селектора мови до бандла.
- Імпортуйте `TipTapRenderer` і `registerTipTapNode` з `@omnitron-dev/prism/components/tiptap-renderer` для відображення лише для читання без підтягування залежностей редактора.

Формат зберігання — JSON-документ TipTap: він переносимий між режимами редагування й перегляду, індексується для повнотекстового пошуку й безпечніший за сирий HTML.
(Експорт рендерера називається `TipTapRenderer` — зверніть увагу на велику літеру T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="uk" />

Використовуйте окрему точку входу для відображення збережених документів TipTap, Markdown або HTML. Імпортуйте таблицю стилів один раз у точці входу застосунку, якщо контент містить підсвічений код. Рендерер сам обирає формат на основі отриманого контенту.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Пропси: `content`, `compact`, `className`, `sx`, `markdownComponents` і `routerLinkComponent` (передайте `Link`, обізнаний із маршрутизатором, щоб внутрішні посилання працювали на боці клієнта).

Під час рендерингу Markdown та очищеного HTML без граматик підсвічування синтаксису імпортуйте `MarkdownView` (разом із `MarkdownProps`) з `@omnitron-dev/prism/components/markdown-view` — він виконує конвеєр `rehypeRaw` → `rehypeSanitize` → користувацькі `rehypePlugins`, підтримує `embeddedMedia="text"` та опційний проп `math` (ліниво завантажуючи KaTeX разом із `@omnitron-dev/prism/components/research/styles.css` для `$...$`, `$$...$$`, `\(...\)`, `\[...\]` і огороджених блоків `math`/`latex`/`tex`, водночас захищаючи грошові суми на кшталт `\$5` і копіюючи чистий TeX у буфер обміну), але не включає `rehype-highlight` (`Markdown` у `content-renderer` обгортає `MarkdownView` підсвічуванням синтаксису й підтримує той самий проп `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="uk" />

Палітра команд у стилі `Cmd+K`. Вона самостійно керує станом відкриття через `triggerKey` (за замовчуванням `'k'` + мета-клавіша платформи) — достатньо передати `actions`:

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

Кожна дія має структуру `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`. Нечіткий пошук працює за заголовком і ключовими словами; навігація — клавішами зі стрілками + Enter; Esc закриває палітру. Передайте `open` / `onOpenChange` для керованого режиму.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="uk" />

Панель фільтрів над адміністративними таблицями — підтримує типи фільтрів `search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range`. Стан централізовано: оголосіть `filters` (масив `FilterConfig[]`), зберігайте єдиний об’єкт `values` і оновлюйте його через один обробник `onChange`:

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

Кожен фільтр має вигляд `{ key, type, label, options?, … }`. Модуль також експортує `AdminDataTable`, `StatusChip` і `AmountCell` для інтерфейсів адміністративних таблиць (або імпортуйте лише `AdminDataTable` з `@omnitron-dev/prism/components/admin-filters/admin-data-table` та лише `StatusChip` з `@omnitron-dev/prism/components/admin-filters/status-chip`, щоб не включати всю панель фільтрів і barrel-експорт іконок у чанк маршруту). Передайте `selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) до `AdminDataTable`, щоб локалізувати чекбокси вибору рядків і сповіщення про вибір. (Експорту `<AdminFilters>` і вбудованої функції збереження подань немає.) Елементи керування переносяться в межах доступної ширини. Фільтр `search` розширюється, щоб зайняти вільний простір; елементи вибору та діапазону стискаються перед тим, як вийти за межі контейнера. Використовуйте одне поле пошуку з відкладеним спрацюванням на панель інструментів.

Діапазони дат зберігаються як `<key>From` і `<key>To`; числові діапазони — як `<key>Min` і `<key>Max`. Оновлення діапазону дат передає обидві межі в одному виклику `onChange`, зберігаючи значення інших фільтрів. Передайте `dateRangeTranslations` і `dateRangePickerTranslations` у `<FilterToolbar>`, щоб локалізувати поля введення `date-range` та спливні календарі; параметр `placeholder` на окремому елементі `date-range` перевизначає спільний плейсхолдер діапазону дат. Частково заповнений діапазон, зокрема числове значення нуль, вважається активним і може бути скинутий. Проп `onReset` дає хосту змогу відновити власні значення за замовчуванням.

## Розмітка та утиліти {#layout--utility}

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

Використовуйте `width` для лівої/правої прив'язки та `height` для верхньої/нижньої
(передвстановленого пропса `size` немає). Варіанти задаються через пропс `variant`:
- `temporary` (за замовчуванням) — накладається поверх контенту, закривається після кліку по фону
- `persistent` — зсуває контент
- `permanent` — завжди видима

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="uk" />

Вертикальний контейнер-обгортка для контенту (узгоджений проміжок `gap` між секціями,
необов'язковий `fill`). Він **не** рендерить заголовок або навігаційний ланцюжок —
складайте `<Breadcrumbs>` + заголовок над ним або використовуйте готовий макет. Для навігаційних ланцюжків використовуйте окремий компонент `<Breadcrumbs>` (вище):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="uk" />

Використовуйте `DocSidebar` для сторінок і `DocSectionNav` для заголовків у межах поточної
сторінки. Задайте кожній сторінці стабільний ідентифікатор і `href`, щоб її можна було відкрити в іншій вкладці.
Передайте ідентифікатор поточної сторінки як `activeId`. Для розділу, який лише групує теми,
передайте `children` і опустіть `href`.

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
поточної сторінки. Власний покажчик може використовувати ту саму поведінку.
Розмістіть його кореневий елемент **усередині** прокручуваного `nav` або `aside`. Використовуйте стабільний
заголовок і ідентифікатор першого елемента на сервері та клієнті.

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

Lumen збирає по одному ініціалізатору на документ. Він враховує фокус клавіатури,
якірні посилання в межах бічної панелі та ручне прокручування читача. Серверний
хук повертає порожній об'єкт без рендерера-колектора або коли його вимкнено. Якщо скрипти вимкнені, поточне посилання залишається позначеним і придатним для переходу.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="uk" />

`<Accordion>` керується конфігурацією — передайте масив `items` (дочірнього
компонента `<Accordion.Item>` немає). За замовчуванням одночасно відкрита лише одна панель; передайте
`multiple`, щоб дозволити відкривати кілька панелей одночасно:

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
Також експортується зручна обгортка `<SimpleAccordion>`; вона призначає
детерміновані `id` та `aria-controls` на основі `useId()` у `AccordionSummary`,
зберігаючи будь-який зовнішній `id` для прямого посилання незмінним під час SSR і гідратації.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="uk" />

Модуль `animate` експортує `AnimateBorder` — `Box` з
анімованою градієнтною рамкою — та `MotionLazy`, провайдер, який
ліниво завантажує можливості framer-motion (універсальної обгортки
для появи `<Animate type="fade-up">` немає):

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

Вбудовує SVG і застосовує колір через CSS-маску (за замовчуванням
використовує `currentColor` — передайте будь-який CSS-колір, наприклад токен теми
через `sx`):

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
з `@omnitron-dev/prism/state`) — із записом у localStorage. Передайте `labels`
у `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`), щоб локалізувати заголовок панелі
(прив'язаний до `aria-labelledby` контейнера `paper`), елементи керування панеллю та назви режимів теми.

### Журнал змін — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="uk" />

Рендерить стрічку змін (єдиного компонента `<Changelog>`
немає — складайте `<ChangelogTimeline>` з дочірніх
елементів `<ChangelogEntry>`):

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

Кожен інтерактивний компонент має:

- **Керування фокусом** — `useFocusTrap` у модальних вікнах і бічних панелях,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) під час закриття.
- **Навігація з клавіатури** — повноцінна підтримка для меню, вкладок,
  покрокових майстрів, палітри команд, лайтбоксу.
- **Ролі ARIA** — коректні атрибути `role` / `aria-*`.
- **Текст для екранних зчитувачів** — допоміжний стиль `srOnly`, `SkipLink` і
  `announceToScreenReader` (`@omnitron-dev/prism/core`) для кнопок лише з іконкою
  та індикаторів стану.
- **Зменшення руху** — анімації враховують `prefers-reduced-motion`.

Кнопки, поля введення та списки вибору успадковують основу доступності MUI v9,
яка відповідає стандарту WCAG 2.1 AA з коробки.

## Рефи (React 19) {#refs-react-19}

Кожен компонент Prism надає доступ до свого базового DOM-елемента через
стандартний пропс `ref`. React 19 передає `ref` через пропси
напряму — **немає обгортки `forwardRef`**, крізь яку потрібно прокидати реф,
і в коді споживачів також не потрібен `React.forwardRef`.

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

Компоненти, які надають імперативний хендл, додають його тип
через поле `ref?: Ref<HandleType>` у своєму інтерфейсі пропсів —
така сама зручність у місці виклику, без зайвого шаблону `useImperativeHandle`
на боці споживача.

## Пропси слотів MUI v9 {#mui-v9-slot-props}

Для компонентів зі слотами (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) Prism повторно експортує API `slotProps` з MUI v9.
Застарілі форми `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
усе ще працюють для зворотної сумісності, але виводять попередження про застарівання
в режимі розробки MUI v9 — мігруйте на `slotProps={{ input: { … } }}`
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

## Імпорти компонентів {#per-component-subpaths}

Використовуйте barrel-модуль компонентів для наведених нижче елементів керування. В [індексі пакета](../../reference/api-index.mdx) перелічено окремі точки входу для більших функціональних модулів, як-от карта та редактор досліджень.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Також експортується {#also-exported}

Ці компоненти експортуються з `@omnitron-dev/prism/components` і раніше не мали
тут окремого опису. Вони наведені з реальними сигнатурами замість вигаданих прикладів — бракувало лише інформації про їхнє існування.

### Списки та розмітка {#lists-and-layout}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Віртуалізований список на базі `@tanstack/react-virtual`. Вимірює рядки під час монтування, тому **змінна висота працює**, а рядок може розгортатися без порушення прокручування. Тримайте `getKey` стабільним і передавайте новий масив `items` під час зміни порядку, щоб кешовані вимірювання рядків зберігалися між прокручуваннями та непов'язаними повторними рендерами батьківського компонента. Вказуйте `maxHeight`, коли батьківський контейнер не обмежений за висотою, наприклад усередині Dialog (застосовує `contain: 'content'` замість `'strict'`, щоб області перегляду з автовисотою залишалися видимими). `onEndReached` вимірює реальну відстань прокручування відносно `loadMoreThreshold` і спрацьовує один раз за досягнення порогу (і знову, якщо дописаний хвіст залишається в межах діапазону) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Обгортає кожен прямий дочірній елемент у клітинку сітки |
| `ContentRoot` | стилізований `div` | Типографський контейнер, у який рендерить контент-рендерер |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навігація документацією](#doclayout) з необов'язковою компактною бічною смугою |

### Контент {#content}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (у `@omnitron-dev/prism/components` та `content-renderer`) додає підсвічування синтаксису; `MarkdownView` експортується **лише** з `@omnitron-dev/prism/components/markdown-view` (не з `@omnitron-dev/prism/components`) і рендерить очищений Markdown + HTML без граматик підсвічування; обидва приймають `math` для лінивого KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Один емодзі з набору без завантаження повного датасету пікера (окремий підшлях `@omnitron-dev/prism/components/emoji`; стан помилки завантаження Twemoji SVG ізолюється окремо для кожного гліфа `native`) |
| `FlagIcon` | `{ code, … }` | Прапор країни, як використовується у `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, який підставляє резервну іконку в разі помилки завантаження джерела |

### Зворотний зв'язок та накладання {#feedback-and-overlays}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Сповіщення всередині потоку сторінки, а не на краю екрана. Щодо помилок форм див. правила в розділі [Форми](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для поверхні, над якою немає `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Спливаюче вікно, для якого створено `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Аватари з перекриттям і лічильником надлишкових елементів |

### Діаграми {#charts}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Рядки легенди, які можна використовувати окремо від діаграми |
| `ChartLoading` | `{ sx, className, type }` | Скелетон у формі діаграми |

### Внутрішні компоненти навігації {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` і `NavSectionMini`
утворюють API навігації та описані вище. Компоненти, з яких вони зібрані —
`Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` —
експортуються для випадків, коли проєкту потрібна форма навігації, яку не покривають чотири пресети. Звертайтеся до них лише тоді; саме пресети забезпечують поведінку доступності.

### В інших розділах {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` та `MapCoverageLayer` мають власну
сторінку: [Карти](./maps.md). Поля введення `Field.*` описано в розділі [Форми](./forms.md).

## Дослідницькі документи {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="uk" />

`@omnitron-dev/prism/components/research` додає шлях «Markdown зі збереженням вихідного коду → типізований документ → React» (і експортує автономний `ResearchDiagram`, який підтримує `embeddedMedia?: 'inline' | 'text'`, щоб допускати суворі суто текстові блок-схеми перед завантаженням Mermaid, водночас зберігаючи рушії, відмінні від Mermaid, як блоки вихідного коду). Імпортуйте `@omnitron-dev/prism/components/research/styles.css` один раз. Він підтримує GFM, стабільні Unicode-якорі заголовків, зауваження, вкладки, KaTeX і суворі діаграми Mermaid. `parseResearchMarkdown(source, documentId)` повертає дерево документа, структуру заголовків і діагностику; атрибути вузлів зберігають вихідні позиції.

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

Використовуйте `$...$` / `$$...$$` для математики, блок з обмежувачем `mermaid` для діаграм і блок з обмежувачем `prism`, що містить `{"type":"quantity","version":1,"props":{"value":3}}`, для зареєстрованого віджета. `:::note`, `:::warning` та `:::tabs` із вкладеними `:::tab{label="..."}` використовують синтаксис директив. Користувацькі віджети — це звичайні React-компоненти, що належать хосту, з явною версіонованою валідацією пропсів. Вихідний код не може імпортувати JavaScript, реєструвати компоненти або надавати доступ. Реєстри належать кожному документу окремо, а не стану на рівні всього процесу. `TipTapRenderer` також надає `nodeRenderers` та `inheritRegisteredNodes`; наявні глобальні реєстрації залишаються підтримуваними за замовчуванням, тоді як `ResearchDocument` вимикає успадкування.

Сирий HTML і непідтримувані конструкції залишаються інертними з діагностикою вихідного коду. Непідтримувані рушії діаграм зберігають свій вихідний код; Pintora не інтерпретується як Mermaid. TeX виконується з вимкненим режимом довіри (`trust`) та обмеженнями на розширення й розмір. Вихідний код Mermaid не може змінювати конфігурацію рендерера; відрендерений SVG санітизується та відображається як ізольоване SVG-зображення, зберігаючи стилі компонування без вставки CSS, керованого документом, на сторінку. Активні елементи та посилання видаляються; межа зображення браузера вимикає виконання скриптів і зовнішні ресурси. Зміни теми серіалізуються. Діаграми центруються до своєї природної ширини та стискаються до 75% на вузьких екранах перед горизонтальним прокручуванням; користувацькі рендерери можуть повторно використовувати `diagramMediaStyle(viewBox, fit)` та `useDiagramFontRevision(fontFamily)` з `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"` під час рендерингу вмісту, що використовує явні якорі заголовків `{#id}`, посилання на фрагменти з просторами імен і виноски в стилі Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вкладені виноски з додатковими двокрапками, буквальні незакриті відкривальні теги, недоторкані блоки з обмежувачами всередині коду/математики/сирого HTML і виноски безпосередньо після завершеного HTML-коментаря або простого парного `<div>`). Для рендерингу недовірених або приватних повідомлень `Markdown` з `@omnitron-dev/prism/components/content-renderer` і `MarkdownView` з `@omnitron-dev/prism/components/markdown-view` підтримують `embeddedMedia="text"` для відображення описів зображень зі збереженням клікабельності звичайних посилань. Обмеження на вихідний код/AST/блоки/ребра обмежують прийняті вхідні дані, **а не час виконання**: Mermaid працює в головному потоці браузера. Віджети, що належать хосту, повинні самостійно дотримуватися політик доступності, ресурсів, мережі та дозволів хоста. Цей рендерер забезпечує представлення, а не перевірку доведень або предметно-орієнтовану семантику доведень. Хост володіє незмінною ідентичністю ревізії, перевіркою дайджесту, авторизацією та публікацією. Невідомі або збійні блоки зберігають вихідний код замість того, щоб видавати себе за успішну перевірку.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="uk" />

Блоково-орієнтований науковий редактор, що використовує Tiptap/ProseMirror і той самий контракт Markdown, математики, діаграм та віджетів, що й `ResearchDocument`.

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

`initialSource` навмисно є початковим значенням, а не керованим рядком на кожне натискання клавіші. Замініть React `key` під час завантаження іншої редакції або явного узгодження конфлікту. `onChange` отримує синхронний незмінний знімок `ResearchSnapshot` (`format`, `blocks`, `getSource()`); операція збереження не чекає на оновлення з дебаунсом. Зберігайте повернутий Markdown, а не внутрішній JSON ProseMirror. Хост володіє ревізіями, авторизацією, запитами на збереження, конфліктами та спільною роботою.

| Властивість | Призначення |
| ---- | ------- |
| `initialSource` | Початковий Markdown. Оригінальний вихідний код зберігається для незмінених блоків. |
| `onChange` | Знімок транзакції; зберігайте останній знімок у ref, щоб уникнути повторного рендерингу всього застосунку. |
| `ref` | `getSnapshot()`, `focus()` і `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Блокує як елементи керування, так і редаговану поверхню. |
| `maxSourceLength` | Обмеження довжини вихідного коду в кодових одиницях UTF-16, обмежене глобальним лімітом парсера дослідницьких документів. |
| `labels`, `previewLabels` | Елементи керування редактора та спільні підписи наукового попереднього перегляду. |
| `widgets` | Явний, ізольований реєстр `ResearchWidgets`. |
| `insertions` | Додаткові рецепти блоків `{ id, label, source, keywords? }`, надані хостом. |
| `blockControls` | Показувати одну контекстну бічну панель блоку (за замовчуванням `true`). Клавіатурні команди залишаються доступними, коли вона прихована. |
| `className`, `sx` | Налаштування представлення, сумісне з темою. |

Введіть `/` у порожньому абзаці, щоб відкрити палітру вставки. Заголовки, списки, списки завдань, код, вбудовані формули та прості таблиці GFM мають редаговану структуру. Блокові формули, діаграми, зареєстровані віджети та непідтримуваний синтаксис зберігають вихідний код як атомарні блоки з науковим попереднім переглядом і діалогом вихідного коду. Контекстна бічна панель пропонує вставку та меню блоку біля блоку під курсором або вибраного блоку. Перетягніть ручку захоплення, щоб змінити порядок; на сенсорних пристроях використовуйте меню. Ctrl/Command + Alt + Up/Down переміщує поточний блок без вказівника. Усі три шляхи використовують спільні транзакції ProseMirror на основі ідентифікаторів, відхиляють застарілі ідентифікатори та зберігають курсор усередині переміщеного абзацу. Кожна дискретна операція з блоком є незалежним кроком скасування, відокремленим від сусіднього введення тексту. Підписи `blockMenu` і `dragBlock` піддаються локалізації. Для документа монтується лише одна бічна панель; науковий вміст не копіюється в друге редаговане дерево DOM. Редагування всього документа та вихідного коду блоку є явними операціями. Перехід у режим `readOnly` закриває відкриті діалоги редагування та блокує команди транзакцій. Непідтримувані об'єднання клітинок таблиці та операції, що перевищують бюджет, відхиляються, а не тихо вирівнюються або обрізаються; якщо фільтр ProseMirror відхиляє транзакцію редагування документа, вихідного коду блоку чи посилання, редактор генерує `source_rejected` і залишає діалог відкритим зі збереженим введенням користувача.

Недоторкані блоки зберігають оригінальні закінчення рядків і синтаксис. Відредаговані підтримувані блоки серіалізуються з екрануванням Markdown. Це **не** є гарантією точного побайтового збереження після кожного редагування: передача через HTML-буфер обміну може канонізувати звичайний Markdown. Атоми формул, непрозорий науковий вихідний код і підтримуване форматування зберігаються. Посилання у стилі виносок, вирівняні таблиці та невідомі конструкції залишаються блоками вихідного коду замість деструктивної апроксимації. Ідентифікатори блоків сеансу не є стабільними ідентифікаторами публікації чи цитування; зберігайте незмінну ідентичність редакції та локатори вихідного коду в моделі застосунку.

Науковий попередній перегляд активується поблизу області перегляду. React не виконує повторний рендеринг батьківського документа для кожної транзакції; серіалізація незмінених блоків кешується за незмінним вузлом ProseMirror. Серіалізація та структурна валідація все одно мають витрати, пропорційні розміру документа, а подання вузлів React також мають свою вартість. Вимірюйте затримку введення в браузері окремо від парсингу чи серіалізації; жодних гарантій щодо редагування за сталий час або довільного розміру документа не надається.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="uk" />

Налаштовувана поверхня React Flow для типізованих зв'язків знань. Модель даних незалежна від координат вузлів React Flow. Зв'язок є повноправним вузлом з упорядкованими іменованими входженнями входу та виходу; він не зводиться до непов'язаних парних ребер.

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

Компонент не сертифікує зв'язок. Хост визначає, чи представляє він цитування, гіпотезу, виведення або інший зв'язок. Повторювані учасники в різних ролях зберігаються, а цикли дозволені. Валідація вхідних даних відхиляє дублікати ідентифікаторів і висячі посилання. Ідентифікатори сутностей і зв'язків мають незалежні простори імен.

| Властивість | Призначення |
| ---- | ------- |
| `data` | `KnowledgeGraphData` із сутностями та зв'язками. |
| `visibleBudget` | Максимальна кількість видимих вузлів сутностей + зв'язків; за замовчуванням 300. |
| `labels` | Локалізовані елементи керування, інструкції та діагностика. |
| `onSelect` | Вибір сутності або зв'язку, включно зі скиданням вибору. |
| `layout` | Надані хостом координати для `KnowledgeProjection`. |
| `onLayoutChange` | Візуальні координати після перетягування; не є семантичною мутацією графа. |
| `renderDetails` | Інспектор хоста для вибраного об'єкта. |
| `height` | Висота карти, за замовчуванням 560px. |
| `edgeLabelGap` | Мінімальний проміжок у просторі полотна між виміряними мітками ролей і вузлами; за замовчуванням 8. |
| `edgeLabelMaxWidth` | Максимальна ширина мітки перед перенесенням, в одиницях полотна; за замовчуванням 240. |
| `className`, `sx` | Стилізація та інтеграція з темою. |

Індекс із можливістю пошуку та карта поділяють спільний вибір. Елемент керування розгортанням відкриває доступну повноекранну робочу область, діалог якої бере свою доступну назву з видимого заголовка графа (`aria-labelledby`), зберігаючи вибір і компонування; клавіша Escape або кнопка згортання закриває діалог і повертає фокус клавіатури на кнопку розгортання (`labels.title`, `labels.expand` і `labels.collapse` локалізують ці елементи керування). Доступні з клавіатури елементи керування індексом і подання списком надають альтернативи просторовій навігації. Обмежений окіл допускає зв'язок лише разом з усіма його кінцевими точками. Інтерфейс користувача явно повідомляє про пропущені зв'язки. Великий граф починається з індексу, з якого користувач обирає окіл; відсутнє ребро в цьому поданні не означає відсутності зв'язку. Передавайте лише авторизовані дані: цей бюджет представлення не є контролем доступу, обмеженням сховища або заміною серверної пагінації. Стандартна сітка є детермінованим початковим компонуванням, а не причинно-наслідковим упорядкуванням. Використовуйте `entityNodeId` і `relationNodeId` під час передавання координат.

Мітки ролей поділяють один виміряний шар розміщення. Кожне впорядковане входження зберігає свій повний текст та ідентичність, включно з повторюваними учасниками. Prism вимірює відрендерений блок мітки, переносить довгі ролі та розміщує блоки вільно від інших міток і вузлів. Зміщені мітки мають пунктирну виносну лінію до середини власного шляху. Розміщення є детермінованим для виміряної геометрії; воно не стверджує глобально мінімальне компонування та не кодує семантичний пріоритет через позицію.

Компонент переобчислює розміщення, коли змінюються шляхи, текст, шрифти або розміри вузлів. Панорамування та масштабування трансформують ту саму геометрію світу. Елемент керування вписуванням у вікно включає мітки за межами границь вузлів; подальші редагування зберігають область перегляду користувача. Усі допущені ребра залишаються змонтованими, тому відсікання області перегляду не може непомітно відкинути ролі або змінити їхнє розміщення. `visibleBudget` усе одно обмежує допущену проєкцію інцидентності. Виберіть лінію, щоб оглянути її зв'язок і повний упорядкований список портів; індекс із можливістю пошуку залишається клавіатурною альтернативою. Використовуйте `useKnowledgeNavigation` з `@omnitron-dev/prism/components/knowledge-graph`, щоб керувати вкладеною навігацією околом (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) зі збереженням фокуса.

### Вибір рушія та межі застосування {#engine-choices-and-scope}

Науковий редактор розширює наявний стек Tiptap/ProseMirror, що дає змогу уникнути появи другої несумісної моделі документа. BlockNote надає готовий блоковий інтерфейс на базі ProseMirror; Lexical пропонує іншу систему стану редактора та плагінів; Slate/Plate, Milkdown, Editor.js і Quill мають інші контракти інтеграції. Жоден із них не є автоматично швидшим для такого навантаження. Обраний підхід об'єднує контрольований хостом MUI-дизайн Prism, збереження Markdown і науковий рендеринг у межах єдиного контракту. [Рекомендації щодо продуктивності](https://tiptap.dev/docs/guides/performance) від Tiptap лягли в основу підписок на транзакції та ізольованого React-рендерингу.

Для інтерактивних діаграм зв'язків із можливістю інспектування використовується React Flow. Його [рекомендації щодо продуктивності](https://reactflow.dev/learn/advanced-use/performance) визначають використання стабільних компонентів вузлів, мемоїзованих проєкцій та обмежених подань. Canvas- або WebGL-рендерери, як-от Cytoscape чи Sigma, залишаються можливим вибором на рівні хоста для агрегованих оглядів після вимірювання реального масштабу. Поточний компонент не є необмеженим полотном на мільйон вузлів чи рушієм семантичного виведення. Обидва компоненти підтримують підписи, дані, політики та реєстри розширень, що належать застосунку; жоден із них не вимагає конкретного доменного бекенду.

Дослідницький редактор Prism — це незалежно реалізований інтерфейс на відкритому ядрі Tiptap/ProseMirror. Він не містить платного шаблону Tiptap Notion. Блоковий стиль взаємодії не є форматом зберігання або моделлю доведення. Спільна робота в реальному часі, постійні ідентифікатори блоків, офлайн-чернетки, доменно-специфічні семантичні команди та перевірка доведень потребують явних протоколів хоста й не маються на увазі самими лише блоковими елементами керування. Браузерний набір приймальних тестів охоплює реальне перетягування, переміщення з клавіатури, вузькі темні макети, доступність і точні серіалізовані знімки вихідного коду. Окремий тестовий сценарій введення тексту з 2000 блоків фіксує затримки від beforeinput до кадру анімації; це локальні діагностичні вимірювання, а не польові показники INP чи твердження про найшвидший редактор.

### Додаткові експортовані компоненти {#additional-exported-components}

| Компонент / допоміжна утиліта | Точка входу | Призначення |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Селектор емодзі з пошуком (набір даних ~80 кБ у gz; імпортуйте через його підшлях, щоб обмежити завантаження певним маршрутом) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Рендерер окремого гліфа емодзі без каталогу пошуку селектора |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Санітизований рендерер Markdown + HTML без граматик підсвічування синтаксису (підтримує `math` для лінивого завантаження KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Зображення із заданим співвідношенням сторін і доступні кнопки дій для аватарів/банерів (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Ізольовані поля форм для завантаження файлів без засобів вибору дати/часу чи бандлів редактора |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Багаторазові стилі мобільного нижнього аркуша нижче `sm` для `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Опційний допоміжний стиль для чипів, що переносить довгі підписи без пробілів, зберігаючи розмір іконок і кнопок видалення без стиснення |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Автономний блок діаграм Mermaid із переліком дозволених текстових блок-схем `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Розташування підписів на карті без накладання з урахуванням пріоритетів навколо елементів керування MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Структуроване відображення TipTap лише для читання без залежностей редактора |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Доступна таблиця числового порівняння зі спільною шкалою та розрізнюваними SVG-фігурами |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Доступна панель пагінації з непрозорим курсором (`first`, `previous`, `next`, `pending`, `labels`, `status`) і збереженням фокуса |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Серверно-нейтральні допоміжні функції точного форматування десяткових чисел і сум у монетах (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Серверно-нейтральна фабрика монітора оновлень без React або MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Горизонтальна стрічка елементів із CSS scroll-snap, адаптивним `itemWidth` і стрілками прокручування, чутливими до наведення |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Локалізований чип статусу зворотного відліку, що переходить через стани `later` → `soon` → `urgent` → `overdue`, з підказкою `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Згортаний слот розміщення `tile`/`banner`/`compact` зі станом завантаження, що зберігає макет |
| `useAccordion` | `@omnitron-dev/prism/components` | Допоміжний хук для керованого та некерованого стану акордеона |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Імперативний тригер межі помилок і допоміжні функції розбору кадрів стека |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Плагін спойлерів для Markdown і допоміжні функції конвертації HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Налаштовувані примітиви та розширення панелі інструментів TipTap |

## Вибірковий імпорт компонентів {#opt-in-component-imports}

Console імпортує свої компоненти через окремі точки входу пакета. Кожна точка входу містить як JavaScript, так і типові декларації в опублікованій збірці, завдяки чому застосунки можуть використовувати навігацію, зворотний зв'язок і таблиці даних без завантаження карт або візуальних текстових редакторів.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Незалежно можна імпортувати такі групи компонентів:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (а також окремі підшляхи таблиць стилів `*/styles.css` для `content-renderer`, `knowledge-graph`, `map`, `research` і `research-editor`).

Використовуйте `@omnitron-dev/prism/core` (або `@omnitron-dev/prism/core/ltr` для застосунків із фіксованим LTR без `stylis-plugin-rtl`) для `PrismProvider` та його базових хуків, `@omnitron-dev/prism/ui` — для легковагових примітивів MUI v9 і `PrismDatePicker`, `@omnitron-dev/prism/layouts` — для композиції макетів, `@omnitron-dev/prism/state` — для сховищ стану, `@omnitron-dev/prism/netron` — для RPC і захисників автентифікації, а також серверно-нейтральні `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, коли потрібно уникнути залежностей клієнтського UI. Кореневий barrel-файл зберігає сумісність, однак вибіркові імпорти дають споживачеві жорсткіший контроль над графом залежностей.

## Дивіться також {#see-also}

- [Блоки](./blocks.md) — повносторінкові композиції, побудовані з компонентів
- [Макети](./layouts.md) — компоненти каркасу
- [Форми](./forms.md) — `<Field>` та форми на основі схем
- [Каталог хуків](./hooks-catalog.md) — усі 55 React-хуків
- [Тема](./theme.md) — кольори, типографіка, темна тема
