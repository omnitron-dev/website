---
sidebar_position: 2
id: "uk/frontend/prism/components"
slug: "/uk/docs/frontend/prism/components"
title: "Каталог компонентів"
description: "Покомпонентний довідник для віджетів у Prism."
locale: "uk"
canonicalId: "frontend/prism/components"
canonicalSha256: "3abe5bbd711c4523"
---

# Каталог компонентів {#components-catalog}

Оберіть завдання, спробуйте приклад і відкрийте **Вихідний код**, щоб переглянути TypeScript.
Довідник залишається доступним навіть із вимкненим JavaScript.

| Завдання | Перейти до |
| --- | --- |
| Пояснити помилку або показати перебіг | [Стан і зворотний зв'язок](#status--feedback) |
| Запропонувати перезавантаження без втрати чернетки | [Сповіщення про оновлення](#update-notices) |
| Відобразити записи | [Відображення даних](#data-display) |
| Переходити між екранами | [Навігація](#navigation) |
| Зібрати введені дані | [Форми](#input--form) |
| Упорядкувати сторінку | [Утиліти макета](#layout--utility) або [макети сторінок](./layouts.md) |
| Зібрати робочий простір документа | [Макет документа](#doclayout) або [дослідницькі робочі простори](./research.md) |

Використовуйте [блоки](./blocks.md) для готових секцій екрана.
Перед інтеграцією компонента перевірте [імпорти](#per-component-subpaths) та [поведінку клавіатури](#accessibility--across-the-catalog).

## Стан і зворотний зв'язок {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Цей приклад запускається у валідному стані. Виберіть **Показати помилку валідації**, щоб оглянути
`FormAlert`; повідомлення належить до цього прикладу.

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
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Візуальна вага |
| `icon` | `ReactNode \| false` | (визначається автоматично) | Перевизначення (або `false`, щоб приховати) |
| `closable` | `boolean` | `false` | Показати кнопку закриття |

**`<FormAlert>`** — це канонічна поверхня для **вбудованих** помилок
форми — toast/snackbar зарезервовано для тимчасових фонових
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

Зберігайте редактор змонтованим, коли надходить нова збірка. Створюйте один монітор на
застосунок і рендерьте його сповіщення над маршрутизатором. Читач (reader) належить
вашому застосунку. У цьому прикладі сервер публікує `{ "version": "…" }`
за шляхом `/build.json`, а HTML містить відповідний тег `<meta name="build">`.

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

Наведений вище читач лише порівнює ідентифікатори збірок. Для технічного обслуговування використовуйте довірену
кінцеву точку статусу, яка явно дозволяє або завершує утримання. Визначте, як
відображати кожен стан, перш ніж вмикати блокувальну реакцію.

| Знімок | Що бачить користувач | Коли змінюється |
| --- | --- | --- |
| `current` | Жодного сповіщення | Також є початковим серверним знімком до першого читання. |
| `scheduled` | Неблокувальне оголошення | Необов'язковий `checkAt` у мілісекундах епохи запитує повторне читання. Досягнення цього часу не може запустити утримання. |
| `holding` | Модальне вікно з обов'язковим `title` | Підтверджений статус або `updates.hold(data)` після автентифікованої відмови через технічне обслуговування. |
| `unconfirmed` | Блокувальне сповіщення залишається відкритим | Не вдалося прочитати або втрачено з'єднання під час утримання. Запропонуйте `updates.refresh()`. |
| `available` / `load-error` | Неблокувальне сповіщення з наданою вами дією | Інша збірка або помилка попереднього завантаження Vite. Сама по собі помилка ресурсу не доводить наявності оновлення. |

`useUpdateMonitor` запускає та звільняє спостерігач разом зі своїм компонентом.
Інтервали за замовчуванням — 60 секунд у звичайному режимі та 5 секунд під час блокування.
Тайм-аут читання становить 5 секунд. Приховані або офлайн-вкладки припиняють опитування й
перевіряють знову після повернення. Сама по собі невдала спроба читання не може зняти утримання. Залишайте
форму змонтованою за модальним вікном. Натискання Escape та кліки по фону не можуть його
закрити. Монітор ніколи не перезавантажує вкладку і не повторює операцію користувача.
Щоб ініціалізувати монітор у ранньому модулі завантаження або серверно-нейтральному коді,
не підтягуючи React чи MUI, імпортуйте `createUpdateMonitor` (і його типи
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
із `@omnitron-dev/prism/update-monitor` — він експортує ту саму фабрику,
що й `@omnitron-dev/prism/components/alert`, залишаючи `useUpdateMonitor` і
`UpdateNotice` у точці входу UI.
Дивіться, як [Console обробляє невдалий маршрут](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` також експортує `<NotificationCenter>` —
доступне з клавіатури діалогове вікно сповіщень, яке використовують Console та спільні
дослідницькі робочі простори. Відкриття діалогу ніколи не позначає елементи прочитаними автоматично;
хост передає авторизовані, розбиті на сторінки `items: NotificationCenterItem[]`,
`unreadCount`, стан фільтра `unreadOnly`, а також зворотні виклики `onOpenItem`, `onMarkRead` і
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
| `position` | `{ vertical, horizontal }` (`SnackbarOrigin` з MUI) | — |
| `key` | `string \| number` | — |

`useSnackbar()` також надає скорочення `success` / `error` / `warning` /
`info` / `close`. Налаштуйте `defaultDuration`, `defaultPosition`,
`maxSnackbars` і `sx` у `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="uk" />

`<ConfirmDialog>` є керованим компонентом — прокиньте `open` /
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

`onConfirm` може бути асинхронним — передайте `loading`, щоб показувати спінер,
поки він виконується. Також експортується пресет `<DeleteDialog>`. Передайте
`mobileSheet` (за замовчуванням `false`) у `<ConfirmDialog>` або `<DeleteDialog>` — або
застосуйте експортований хелпер `mobileDialogSheetSx` із
`@omnitron-dev/prism/components/confirm-dialog` до кастомного MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` — щоб відображати нижню панель (bottom sheet)
нижче `sm` (до `90dvh`, з урахуванням safe-area та `env(keyboard-inset-height)`,
прокручуваним вмістом і перенесенням кнопок дій), залишаючи десктопний вигляд, `fullScreen`
та `scroll="body"` без змін.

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

Не передавайте `onClose`, доки перевірку не можна безпечно закрити; після виходу фокус повертається до
тригера через `useOverlayFocusReturn`.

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
індикатор перебігу через `slots.progress` / `slotProps.progress`.
Також експортуються `SplashScreen` (брендований повноекранний) і `Spinner` (вбудований).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="uk" />

Анімований заповнювач, поки завантажуються дані.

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

Дружня картка порожнього стану. Використовуйте для кожного списку, який може бути порожнім.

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
`SearchEmptyContent` і `LoadingEmptyContent` є готовими
пресетами.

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

Перехоплює синхронні помилки рендеру. Не перехоплює асинхронні помилки або
помилки обробників подій — вони проходять через глобальні обробники помилок `window`.
Не передавайте `fallback`, щоб використовувати вбудований екран помилки (з деталями
стека в режимі розробки).

Розміщуйте межу помилок маршруту навколо outlet і тримайте постійні редактори
поза нею. Якщо нове значення `resetKeys` спричиняє збій, межа помилок
показує fallback один раз. Наступна зміна ключів скидає вже
видимий fallback. Це запобігає повторним спробам виконати невдалий маршрут під час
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

Лінійні та кругові варіанти; визначений (determinate) і невизначений (indeterminate)
режими. (Єдиного експорту `<Progress>` немає — обирайте
конкретний компонент.)

`CountdownRing` веде зворотний відлік до **дедлайну** (`Date` або ISO-рядок),
а не протягом заданої тривалості: він витримує повторне монтування та
перехід вкладки у фон, із чим таймер тривалості помиляється.
`totalMs` є лише знаменником для заповненої частки — не передавайте
його, і кільце почнеться повністю заповненим. Воно перемикається на `warningColor` нижче
`warningThresholdMs` і на `expiredColor` після дедлайну.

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
`change` (відсоток, що відображається з напрямком), `icon`,
`color`, `subtitle` та `loading`. Він розширює
`Omit<CardProps, 'children'>`, тож `title` є валідною властивістю —
успадкованою від `Card`, — але це *шапка картки*, а не
показник статистики. Плитка з `title` і `total` рендерить шапку з
порожнім показником під нею, тому неправильна пара на перший погляд не виглядає
зламаною. На вузьких контейнерах `StatCard` використовує вбудований
контейнерний запит (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`,
коли передано `icon`): текстова колонка охайно переноситься (`minWidth: 0`,
`overflowWrap: 'anywhere'`), скелетони завантаження обмежуються `maxWidth: '100%'`, а
декоративна обгортка `icon` (`aria-hidden="true"`) автоматично ховається нижче
`10rem`.

| Властивість | Тип | За замовчуванням | Примітки |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Візуальна вага |
| `title` | `ReactNode` | — | Заголовок шапки картки |
| `subheader` | `ReactNode` | — | Підзаголовок шапки картки |
| `headerAction` | `ReactNode` | — | Слот угорі праворуч у шапці |
| `actions` | `ReactNode` | — | Рядок дій у нижній частині |
| `disablePadding` | `boolean` | `false` | Прибрати внутрішні відступи вмісту |

Card розширює `Card` із MUI, тому властивості MUI (`onClick`, `elevation`,
`sx`, …) передаються далі. Також експортуються `CardSection` і `StatCard`.
Картки зазвичай розташовують у `<Grid>` — сама `<Card>`
не керує розміткою.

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
| `src` | `string` | — | URL зображення; за відсутності використовує ініціали |
| `name` | `string` | — | Використовується для ініціалів і тексту `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Індикатор статусу (крапка) |
| `badge` | `ReactNode` | — | Кутовий бейдж (наприклад, лічильник) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Резервний варіант є **детермінованим** — те саме ім'я завжди дає
той самий колір і ініціали, тому користувачів легко візуально розрізнити
навіть без фотографій.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="uk" />

`<Badge>` обгортає Badge із MUI (використовуйте `badgeContent` / `variant="dot"`).
Для накладення лічильника ергономічнішим є хелпер `<CountBadge>` (із `count` /
`max`); `<StatusDot>` рендерить окрему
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
`<AdminDataTable>` (переекспортовану з `components/admin-filters`),
які додають фільтрацію, сортування, пагінацію та дії з рядками.

`<Table>` керується конфігурацією — передавайте `columns` + `data` (це не
композиція в стилі MUI з `<TableRow>` / `<TableCell>`):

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

Починаючи з Prism 0.4.13, встановлюйте `rowHeader: true` для стовпця, що ідентифікує кожен запис. Його клітинки стають нативними заголовками рядків, тож екранний диктор може ідентифікувати запис під час читання значення в іншому стовпці.
Компонент також підтримує властивості `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — рендерить один підписаний
`<tbody>` на групу на поточній сторінці, при цьому рядки `data-group-header`,
які не можна вибирати, пропускаються навігацією стрілками у `TableViewport`
і виключаються з підрахунків пагінації зі збереженням вихідних індексів сторінки
у зворотних викликах рядків), а також `loading` (див. `TableProps`). І `Table`, і `AdminDataTable` використовують
обмежений, доступний для фокусування з клавіатури `TableViewport` із локалізованим `scrollLabel`.
Пагінація залишається поза межами області прокручування й адаптується до ширини контейнера;
`maxHeight` обмежує рядки. Фіксовані клітинки заголовка використовують непрозору поверхню теми.
Рядки з `onRowClick` приймають Enter і Space, коли фокус перебуває на самому рядку;
події клавіатури вкладених елементів керування зберігають свою початкову поведінку.

Використовуйте `TableColumn.minWidth` або `sx` таблиці для зручної читабельності стовпців.
`AdminDataTable` приймає `minWidth` для таблиці та `ColumnDef.minWidth` для
окремих стовпців. Для складеної таблиці MUI повторно використовуйте той самий viewport безпосередньо:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Залишайте пагінацію поза межами `TableViewport`. Він забезпечує область прокручування, а не дані
рядків, сортування чи другу реалізацію пагінації.

Для числових порівнянь зі спільним діапазоном, де користувачам екранних дикторів і зрячим
читачам потрібні точні значення поряд із візуальними маркерами, `@omnitron-dev/prism/components/table`
(також переекспортований із `@omnitron-dev/prism/components` та кореня пакета) експортує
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
SVG-доріжкою точкової діаграми (`aria-hidden="true"`) та значеннями `<bdi>`. Кожен рядок використовує
одну з чотирьох різних форм маркера (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` рендериться на початку діапазону, `null` рендерить `missingLabel` (за замовчуванням
`'—'`) без маркера, а некоректні межі, дубльовані ідентифікатори, непідтримувані форми або
значення поза діапазоном викидають `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (також
переекспортований із `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` та `@omnitron-dev/prism`) надає
адміністративну таблицю з серверною пагінацією, сортуванням і вибором рядків, побудовану на
`TableViewport` із явним розділенням станів читання, щоб застарілі рядки та передчасні
підсумки ніколи не просочувалися крізь зміни запиту або авторизації.

| Стан | Властивості | Поведінка під час рендерингу |
| --- | --- | --- |
| Перше читання або зміна області | `loading={true}` (має пріоритет над `refreshing`) | Встановлює `aria-busy="true"` на таблиці, рендерить мітку `role="status"` (`loadingLabel`, за замовчуванням `'Loading data…'`) поза межами зайнятої таблиці, показує скелетні рядки з `aria-hidden` і приховує попередні рядки, `loadError`, `renderExpanded`, `bulkActions` та `TablePagination` (пригнічуючи передчасні підсумки `0–0 of 0`). |
| Оновлення тієї самої авторизованої сторінки | `refreshing={true}` із підтвердженими `data` (`loading={false}`) | Встановлює `aria-busy="true"`, оголошує `refreshingLabel` (за замовчуванням `'Refreshing data…'`) поза межами таблиці, зберігає поточні рядки й діапазон видимими лише для читання, вимикає сортування, вибір, навігацію клавіатурою `TableViewport` та пагінацію, приховує `bulkActions` і частковий `loadError`, встановлює `inert` на `<tbody>` і блокує події вказівника, кліку, зміни, надсилання та активації з клавіатури від **порталів React** усередині клітинок або розгорнутих рядків (залишаючи `Tab` та `Escape` активними для переміщення фокуса та закриття). |
| Оновлення без придатних рядків | `refreshing={true}` з `data={[]}` | Рендерить лише статус `refreshingLabel` і скелети з `aria-hidden`; приховує `emptyMessage`, `loadError`, пагінацію та `Previous page`. |
| Підтверджений порожній запит | `data={[]}`, `total={0}`, `!loading && !refreshing`, без `loadError` | Рендерить `<EmptyIcon />` та `emptyMessage` (`role="status"`), без діапазону пагінації та зі звичайними неінтерактивними заголовками сортування. |
| Порожня наступна сторінка | `data={[]}`, `total > 0`, `!loading && !refreshing`, без `loadError` | Оголошує `paginationLabels.emptyPage` (за замовчуванням `'No rows on this page'`) і рендерить кнопку `Previous page`, доступну для фокусування (`paginationLabels.previousPage`), коли `page > 0`, без оманливого діапазону. |
| Помилка читання | Непорожній `loadError`, `!loading && !refreshing` | За `data={[]}`: відображає `loadErrorLabels.empty` (`'Could not load this data'`) + деталі помилки, пригнічує `emptyMessage` та пагінацію й залишає `Previous page` увімкненою, коли `page > 0`. За `data.length > 0`: рендерить попереджувальний банер (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) над наявними рядками. |

`AdminDataTable` не зберігає внутрішнього кешу попередніх сторінок. Вмикайте
`refreshing` **лише** тоді, коли автентифікований користувач, дозволи, робочий простір,
фільтри, сортування та сторінка не змінилися. Щойно змінюється будь-що з переліченого, очищуйте
попередні `data`, `total`, `selectedKeys`, відкриті меню рядків і `loadError`, встановлюйте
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

`useChart` об'єднує ваші перевизначення з усталеними параметрами теми Prism
(кольори, лінії сітки, підказки, шрифти). Завжди використовуйте його
замість передавання сирих опцій ApexCharts — це зберігає узгодженість
теми.

Окрема точка входу `components/chart` тримає діаграми поза межами головного пакета компонентів
застосунку. Бібліотека побудови графіків завантажується ліниво. Числові значення висоти резервують
місце для графіка під час завантаження; обгортка може стискатися всередині flex/grid-робочих областей.
Підказки та легенди наслідують активну тему, включно з користувацькими префіксами CSS-змінних.
`prefers-reduced-motion` вимикає анімації, навіть якщо їх увімкнено в місці виклику.

Для операційних часових рядів використовуйте прямі лінії, явні одиниці вимірювання та мітки локального/UTC-часу.
`ChartSeries` приймає `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` та
`Array<{ x: string | number; y: [number, number] | null }>` (для інтервалів `rangeBar` та
`rangeArea`, тоді як `number[]` верхнього рівня залишається числовим для кругових і кільцевих
діаграм pie/donut). Використовуйте `null` (`y: null`) для пропущених вимірів; не підставляйте нуль і не з'єднуйте
довгі прогалини. Забезпечуйте доступну назву (`role="img"`, `aria-label`) і табличну
альтернативу, коли важливі точні значення. Елементи керування вибором мають бути звичайними
кнопками, керованими з клавіатури, поза межами зображення. `ChartLegends` переносить довгі мітки.

Підтримувані значення `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Типу `column` немає — використовуйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="uk" />

Слайди передаються як **children** (а не як властивість-масив `slides`):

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

Керуйте станом відкриття/індексу за допомогою `useLightbox`, а потім передавайте
`getLightboxProps()` через spread у `<Lightbox>` (який приймає масив
`slides`). Властивості `controller` немає:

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
резервний варіант у разі помилки (`fallbackSrc` URL або ReactNode `fallback`),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, що рендериться навіть під час
показу `fallback` або коли `src`/`srcSet` порожні),
ліниве завантаження за замовчуванням (вимикається через `disableLazy`) та
опційний `placeholder` для стану завантаження. (Назва властивості — `ratio`, а не
`aspectRatio`.) Оновлення джерела (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) збільшує внутрішнє покоління рендерингу, яке синхронно перемонтовує
базовий `<img>` і ігнорує застарілі зворотні виклики `onLoad`/`onError`
від замінених запитів, уникаючи миготіння застарілих пікселів під час швидких переходів `A → B → A`.

Для інтерактивних поверхонь завантаження або зміни аватара чи банера імпортуйте `<ImageAction>`
(разом із `Image` та `ImageWithDefault`) із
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

`ImageAction` обгортає `<Image>` в один доступний `ButtonBase` із центрованою іконкою
`CameraIcon` (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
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

Кожен тег має вигляд `{ id, name, slug, postCount, … }`; хмара змінює розмір
тегів пропорційно до `postCount`. `variant="list"` натомість рендерить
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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Ланцюжок навігації |
| `heading` | `string` | — | Заголовок сторінки над навігаційним ланцюжком |
| `activeLast` | `boolean` | `false` | Залишати останній елемент клікабельним |
| `backHref` | `string` | — | Показує стрілку «Назад» перед заголовком |
| `action` | `ReactNode` | — | Слот для дій праворуч |
| `linkComponent` | `ElementType` | — | Компонент `Link` маршрутизатора для клієнтської навігації |

Передайте `linkComponent` (наприклад, `Link` із `react-router`), щоб посилання навігаційного ланцюжка працювали на боці клієнта. Для батьківських елементів задайте реальні адреси призначення, а поточну сторінку залиште без `href`. Поточна сторінка оголошується за допомогою `aria-current="page"`. Посилання «Назад», елементи навігаційного ланцюжка та згорнутого переповнення забезпечують розмір інтерактивної цілі щонайменше `24 × 24` px. Цей сайт містить виправлення Prism, яке зберігає читабельність обох рівнів в активній темі ще до гідратації.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="uk" />

Випадне меню. Працює в парі з `<IconButton>` або будь-яким тригером:

`<Menu>` керується конфігурацією — передайте `items` (масив `MenuItemDef[]`), а станом відкриття та прив'язки керуйте через хук `useMenu`. Дочірніх компонентів `<MenuItem>` / `<MenuDivider>` немає:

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

Формат елемента: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Також експортується варіант `<ContextMenu>` для контекстних меню, що відкриваються правою кнопкою миші.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="uk" />

Багатоколонкове випадне меню для сайтів із глибокою навігацією. Воно
керується конфігурацією — передайте масив `data` (дочірнього компонента `<MegaMenuColumn>`
немає). Використовуйте `MegaMenu` (автоматичний вибір) або явні варіанти
`MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Компактні картки для навігаційних розділів. `<NavCard>` здійснює навігацію через
`to` + `linkComponent` (а не `href`); `icon` має тип `ReactNode`.
`<NavCardGrid>` автоматично переносить елементи на новий рядок на основі `minTileWidth` (а не фіксованої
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
внутрішньо; ви також можете застосовувати його окремо:

Керується властивістю `data` — масивом секцій, кожна з яких містить
необов'язковий `subheader` і масив `items` (активний стан
визначається з маршрутизатора автоматично):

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` —
це явні варіанти компонування.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="uk" />

Індикатор завантаження у верхній частині сторінки — відображається під час переходів між маршрутами. Передайте
йому поточний `pathname` (і за потреби `search`) із маршрутизатора; індикатор завершує роботу, коли ці значення змінюються:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (за замовчуванням 100 мс) запобігає мерехтінню під час швидких переходів.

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
покрокового індикатора. `StepperActions` + `useStepper` забезпечують прив'язку кнопок «Далі», «Назад» і «Скинути».

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="uk" />

Окремого компонента `<Tab>` немає. Або передайте масив `tabs`
зі структурою `{ value, label, content }`, або скомпонуйте дочірні елементи `<TabPanel>` —
`<Tabs>` формує панель вкладок із `value` / `label` кожної панелі
та рендерить активну. `onChange` отримує нове значення безпосередньо.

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

Хук `useTabs` керує станом активного значення, коли вам
потрібен доступ до нього поза компонентом.

Неконтрольовані вкладки обирають доступний елемент. Якщо всі елементи вимкнено, активної
панелі немає. Контрольовані вкладки, чиє `value` відсутнє або вимкнене, також залишають усі
вбудовані панелі неактивними. Для попереднього перегляду лише для читання або подання, що очікує на гідратацію,
зберігайте вибір у контрольованому стані `value` та `onChange`, рендерячи
початковий вміст поза вимкненою панеллю вкладок (або через зовнішній `panelId`);
подальше ввімкнення вкладок активує цей вибір. Передайте `panelId` у `TabItem`, щоб пов'язати вкладку із зовнішньою панеллю, коли
`content` пропущено, і задайте `compactBelow` (`Breakpoint | number`), щоб вимірювати
гнучкий слот панелі вкладок (без урахування `action`) через `ResizeObserver` і перемикатися
на `NativeSelect` нижче заданого порога — акуратно переносячи фокус під час зміни
режиму, зберігаючи вибір без виклику `onChange` та змінюючи ролі панелей
на `role="region"` (вкладки з можливістю закриття залишаються вкладками за будь-якої ширини).

Для вкладок з індивідуальним закриттям задайте `closable: true` на кожному елементі та передайте
`onClose(value)`. Іконка закриття є частиною відповідної вкладки, а натискання **Delete** надсилає запит на
закриття, коли вкладка має фокус. Натискання кнопки закриття не обирає неактивну вкладку.
`closeDisabled` призупиняє можливість закриття, залишаючи вибір доступним;
`closeLabel` задає локалізовану назву для засобів доступності. Ті самі параметри працюють і для
дочірніх елементів `TabPanel`. Закриття є запитом: підтвердження та
видалення, а також вибір у контрольованому режимі забезпечує сторона виклику. Після видалення фокус переходить до наступної доступної
вкладки або до попередньої, якщо закрито останню. Коли всі вкладки
видалено, сторона виклику має перевести фокус на елемент створення нової вкладки або на іншу логічну
наступну дію. За замовчуванням вкладки не можна закрити.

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
навігацією. Універсального віджета навігації `<ScrollSpy items={…}>` немає:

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

Відстежує через `activeId`, яка секція перебуває в області видимості. Використовується на сторінках
документації.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="uk" />

Прокручує вікно назад до самого верху щоразу, коли змінюється маршрут —
передайте поточний `pathname` із маршрутизатора:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Це скидає позицію прокручування під час навігації — це не плаваюча
кнопка «повернутися вгору». Для неї дивіться хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="uk" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кросбраузерне стилізування нативного прокручування. На точних вказівних пристроях повзунок
прозорий у стані спокою та з'являється при наведенні на контейнер або отриманні клавіатурного фокуса всередині нього.
Зміна видимості не впливає на розмір області прокручування. Сенсорне введення та режим примусових кольорів
залишають нативні елементи керування помітними.

`autoHide` за замовчуванням має значення `true`; задайте `autoHide={false}`, щоб повзунок відображався постійно.
`hideScrollbar`, як і раніше, явно приховує смугу прокручування, зберігаючи можливість прокручувати вміст.
Спільний базовий CSS забезпечує таку саму поведінку для вкладених областей із переповненням.

## Введення та форми {#input--form}

### `Field` (простір імен: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="uk" />

`Field` — це **простір імен** для полів введення, інтегрованих із react-hook-form: ви використовуєте `<Field.Text>`, `<Field.Select>`, `<Field.Number>` тощо, а не один поліморфний елемент `<Field>`. Кожне поле зчитує дані з навколишнього `FormProvider` бібліотеки react-hook-form за допомогою `name`:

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

До доступних компонентів належать `Field.Text`, `Field.Select`, `Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`, `Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`, `Field.Slider`, `Field.DatePicker`, `Field.TimePicker`, `Field.DateTimePicker`, `Field.Code`, `Field.Upload`, `Field.Phone`, `Field.CountrySelect`, `Field.Editor` та інші.

Кожне текстове поле розширює властивості MUI `TextField`, додаючи:

| Властивість | Тип | Примітки |
| ---- | ---- | ----- |
| `name` | `string` | Відповідає полю react-hook-form (обов'язково) |
| `rules` | `RegisterOptions` | Правила валідації react-hook-form для конкретного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Успадковано від MUI `TextField` |

Коли ви обгортаєте форму в [`<SchemaProvider>`](./forms.md), повідомлення схеми Zod передаються в поля (з урахуванням i18n); `rules` перевизначає їх для кожного окремого поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="uk" />

Невеликий чип статусу або категорії (не HTML-елемент `<label>` для форм). Використовуйте `color` + `variant` для позначок статусу; `StatusLabel` та `BooleanLabel` — це готові пресети:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Ізольована точка входу — `@omnitron-dev/prism/components/label`. Доступні варіанти: `soft` (за замовчуванням), `filled`, `outlined` та `inverted`. Кольорові мітки `soft` обчислюють контрастність відносно своєї напівпрозорої заливки, накладеної на поверхню `paper` теми, а не відносно самого кольору `paper`. Вони підбирають тон із контрастністю не менше 4.5:1 для дрібного тексту, за потреби використовуючи розширену тональну шкалу Prism. Це також охоплює пресети з інвертованими тональними ролями в темній темі. Інвертовані мітки (`inverted`) використовують для порівняння свою білу поверхню.

Кольори залишаються прив'язаними до CSS-змінних теми та користувацького префікса. Звичайні палітри MUI без відповідного тону або брендові кольори, які може визначити лише браузер, повертаються до семантичного тексту. `sx` може перевизначити відображення; змінюючи колір поверхні або тексту, перевіряйте отриману контрастність. Поряд із кольором залишайте текстове позначення стану й використовуйте розбірливі розміри тексту всередині масштабованих візуалізацій.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="uk" />

Поле пошуку із затримкою (debounce) та кнопкою очищення:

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

Коли `debounce > 0`, `onChange` спрацьовує через вказану кількість мс після того, як користувач припиняє введення (передається вихідний рядок) — це позбавляє потреби підключати `useDebounce` у кожному місці виклику. Кнопка очищення вбудована. `aria-label` задає назву поля незалежно від його заповнювача (placeholder); `clearTooltip` задає назву кнопки очищення.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="uk" />

`<DateRangePicker>` — це діалогове вікно, кероване хуком `useDateRangePicker`: розгорніть (spread) результат хука безпосередньо в пропи компонента (дати є значеннями Day.js):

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

`variant` може бути `'input'` (за замовчуванням) або `'calendar'`; передайте `translations` для локалізації діалогу (включно з `loading`, `loadError` та `retry` для бандла `@mui/x-date-pickers`, що завантажується на вимогу під час першого відкриття діалогу — Escape і Скасувати залишаються активними під час завантаження, Застосувати очікує завершення завантаження та валідації полів, а в разі помилки завантаження показується банер із `role="alert"` та кнопкою повтору). Також експортується `<DateRangeInput>` (вбудована форма з двома полями, яка відкриває діалог натисканням Enter або Пробілу та синхронізує зовнішні оновлення `startDate`/`endDate` навіть під час завантаження).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="uk" />

Для введення тривалості (TTL, тайм-аути). Значення задається як тривалість **у секундах** (`null` = постійно/безстроково):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` отримує `number | null` (у секундах). Передайте `labels`, щоб локалізувати назви одиниць виміру.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="uk" />

Випадний список країн ISO 3166 із прапорами та пошуком. Він **не містить вбудованих ресурсів** — споживач сам надає список `options` (і, за потреби, функцію `getFlagSrc`); Prism не включає до бандла дані про країни:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значення та аргумент події зміни — код ISO 3166-1 alpha-2 у нижньому регістрі.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="uk" />

Редактор форматованого тексту на базі TipTap і компонент для перегляду в режимі лише для читання. Властивість `toolbar` приймає **пресет** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) або явну конфігурацію `{ items: [...] }` — не простий масив:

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

Зміни передаються синхронно під час транзакції редактора; виконуйте затримку (debounce) для ресурсомісткого збереження чи попереднього перегляду в хост-застосунку, а не в основній чернетці.
Вимкнені елементи панелі інструментів передають `disabled` безпосередньо до `ButtonBase`, тому недоступні команди пропускаються під час навігації клавішею Tab і не можуть бути активовані; `useToolbarState` обчислює `canUndo` та `canRedo` незалежно, щоб порожній стек скасування ніколи не блокував повтор дії.

Для зменшення розміру бандла, коли маршруту не потрібне підсвічування синтаксису або редагування:

- Імпортуйте `Editor` з `@omnitron-dev/prism/components/editor/plain`, щоб отримати ті самі пресети панелі інструментів і звичайні редаговані блоки коду (зі збереженням атрибута мови блоку коду) без включення в бандл граматик lowlight чи селектора мов.
- Імпортуйте `TipTapRenderer` і `registerTipTapNode` з `@omnitron-dev/prism/components/tiptap-renderer` для відображення лише для читання без підтягування залежностей редактора.

Формат зберігання — JSON-документ TipTap: він переносимий між режимами редагування й перегляду, індексується для повнотекстового пошуку та безпечніший за сирий HTML. (Експорт рендерера має назву `TipTapRenderer` — зверніть увагу на велику літеру T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="uk" />

Використовуйте виділену точку входу для відображення збережених документів TipTap, Markdown або HTML. Імпортуйте таблицю стилів один раз у точці входу застосунку, якщо вміст містить підсвічений код. Рендерер визначає формат за отриманим вмістом.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Властивості: `content`, `compact`, `className`, `sx`, `markdownComponents` та `routerLinkComponent` (передайте `Link`, сумісний із маршрутизатором, щоб внутрішні посилання відкривалися на боці клієнта).

Для рендерингу Markdown і санітизованого HTML без граматик підсвічування синтаксису імпортуйте `MarkdownView` (разом із `MarkdownProps`) з `@omnitron-dev/prism/components/markdown-view` — він виконує конвеєр `rehypeRaw` → `rehypeSanitize` → користувацькі `rehypePlugins`, підтримує `embeddedMedia="text"` та опційний `math` (відкладено завантажує KaTeX разом із `@omnitron-dev/prism/components/research/styles.css` для `$...$`, `$$...$$`, `\(...\)`, `\[...\]` і блоків коду `math`/`latex`/`tex`, захищаючи грошові значення на кшталт `\$5` і копіюючи чистий TeX у буфер обміну), але не включає `rehype-highlight` (`Markdown` у `content-renderer` обгортає `MarkdownView` із підсвічуванням синтаксису та використовує ту саму властивість `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="uk" />

Палітра команд у стилі `Cmd+K`. Вона самостійно керує станом відкриття через `triggerKey` (за замовчуванням `'k'` + мета-клавіша платформи) — просто передайте `actions`:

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

Кожна дія має вигляд `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`. Підтримується нечіткий пошук за заголовком і ключовими словами; навігація клавішами зі стрілками + Enter; Esc закриває палітру. Передайте `open` / `onOpenChange` для керованого режиму.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="uk" />

Панель фільтрів над адміністративними таблицями — типи фільтрів `search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range`. Стан централізований: оголосіть `filters` (`FilterConfig[]`), зберігайте єдиний об'єкт `values` та оновлюйте його через один `onChange`:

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

Кожен фільтр має структуру `{ key, type, label, options?, … }`. Модуль також експортує `AdminDataTable`, `StatusChip` та `AmountCell` для адміністративних таблиць (або імпортуйте лише `AdminDataTable` з `@omnitron-dev/prism/components/admin-filters/admin-data-table` і лише `StatusChip` з `@omnitron-dev/prism/components/admin-filters/status-chip`, щоб не включати всю панель фільтрів і загальний експорт іконок до чанка маршруту). Передайте `selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) в `AdminDataTable` для локалізації прапорців вибору рядків та оголошень про вибір. (Експорту `<AdminFilters>` і вбудованої функції збереження подання немає.) Елементи керування переносяться в межах доступної ширини. Фільтр `search` розтягується, щоб зайняти вільний простір; елементи вибору та діапазонів стискаються, щоб уникнути переповнення. Використовуйте одне поле пошуку із затримкою (debounce) на панель.

Діапазони дат зберігають `<key>From` та `<key>To`; числові діапазони зберігають `<key>Min` та `<key>Max`. Оновлення діапазону дат передає обидві межі в одному виклику `onChange`, зберігаючи значення інших фільтрів. Передайте `dateRangeTranslations` та `dateRangePickerTranslations` у `<FilterToolbar>`, щоб локалізувати поля введення `date-range` та спливні календарі; `placeholder` для конкретного фільтра `date-range` перевизначає спільний заповнювач діапазону дат. Неповний діапазон, включно з числовим нулем, вважається активним і може бути скинутий. `onReset` дає змогу хост-застосунку відновити власні значення за замовчуванням.

## Компонування й утиліти {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="uk" />

Бічна панель — ліворуч, праворуч, угорі або внизу:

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

Використовуйте `width` для прив'язки ліворуч/праворуч і `height` для прив'язки вгорі/внизу
(попередньо заданого пропса `size` немає). Варіанти задаються через пропс `variant`:
- `temporary` (за замовчуванням) — накладається поверх контенту, закривається після кліку на фон
- `persistent` — зсуває контент
- `permanent` — завжди видима

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="uk" />

Обгортка для вертикального стеку контенту (узгоджений `gap` між секціями,
необов'язковий `fill`). Вона **не** рендерить заголовок або навігаційний ланцюжок —
скомпонуйте `<Breadcrumbs>` + заголовок над нею або використайте макет.
Для навігаційного ланцюжка використовуйте окремий компонент `<Breadcrumbs>`
(описаний вище):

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
передайте його `children` і пропустіть `href`.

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
для поточної сторінки. Власний індекс може використовувати таку саму поведінку.
Розмістіть його корінь **усередині** прокручуваного `nav` або `aside`. Використовуйте стабільний
заголовок та ID першого елемента як на сервері, так і на клієнті.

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
цільові фрагменти на бічній панелі та ручне прокручування читачем.
Серверний хук повертає порожній об'єкт без рендерера-збирача або коли функцію
вимкнено. Якщо скрипти вимкнено, поточне посилання залишається позначеним і придатним для використання.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="uk" />

`<Accordion>` керується через конфігурацію — передайте масив `items` (дочірнього
компонента `<Accordion.Item>` немає). За замовчуванням відкривається лише одна панель; передайте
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
детерміновані `id` на основі `useId()` та `aria-controls` для `AccordionSummary`,
зберігаючи будь-який зовнішній `id` для прямих посилань незмінним під час SSR та гідратації.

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

Висувна панель налаштувань у застосунку (режим теми, макет, колірна схема).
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

Стан зберігається в сховищі налаштувань Prism (`useSettingsStore`
із `@omnitron-dev/prism/state`) і записується в localStorage. Передайте `labels`
у `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`), щоб локалізувати заголовок
панелі (прив'язаний до `aria-labelledby` елемента paper), елементи керування панеллю та назви режимів теми.

### Журнал змін — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="uk" />

Відображає стрічку змін (єдиного компонента `<Changelog>`
немає — скомпонуйте `<ChangelogTimeline>` із дочірніх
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

Кожен інтерактивний компонент:

- **Керування фокусом** — `useFocusTrap` у модальних вікнах і висувних панелях,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) під час закриття.
- **Клавіатурна навігація** — повнофункціональна для меню, вкладок,
  степерів, палітри команд та лайтбоксу.
- **ARIA-ролі** — коректні атрибути `role` / `aria-*`.
- **Текст для екранних дикторів** — стильовий хелпер `srOnly`, `SkipLink` та
  `announceToScreenReader` (`@omnitron-dev/prism/core`) для кнопок лише з іконкою
  та індикаторів стану.
- **Зменшений рух** — анімації враховують `prefers-reduced-motion`.

Кнопки, поля введення та випадаючі списки успадковують основу доступності MUI v9,
яка «з коробки» відповідає стандарту WCAG 2.1 AA.

## Рефи (React 19) {#refs-react-19}

Кожен компонент Prism надає доступ до свого базового DOM-елемента через
стандартний пропс `ref`. React 19 передає `ref` через пропси
безпосередньо — **обгортки `forwardRef` немає**,
і в місцях виклику з боку споживача `React.forwardRef` також не потрібен.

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

Компоненти, які надають імперативний дескриптор, прикріплюють його
тип через поле `ref?: Ref<HandleType>` в інтерфейсі своїх пропсів
— та сама зручність у місці виклику, без зайвої церемонії з `useImperativeHandle`
на боці споживача.

## Пропси слотів у MUI v9 {#mui-v9-slot-props}

Для компонентів зі слотами (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) Prism повторно експортує API `slotProps` із MUI v9.
Застарілі форми `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
усе ще працюють для зворотної сумісності, але виводять попередження про застарілість
у режимі розробки MUI v9 — переходьте на `slotProps={{ input: { … } }}`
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

Така сама міграція стосується Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`) та Autocomplete
(`componentsProps` → `slotProps`).

## Імпорти компонентів {#per-component-subpaths}

Для наведених нижче елементів керування використовуйте загальний експорт (barrel) компонентів. В [індексі пакетів](../../reference/api-index.mdx) перелічено окремі точки входу для більших функцій, як-от карти та редактор досліджень.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Також експортується {#also-exported}

Ці компоненти експортуються з `@omnitron-dev/prism/components` і не мали тут
окремого опису. Вони наведені з реальними сигнатурами замість вигаданих прикладів — головне
тут зафіксувати саме їх існування.

### Списки та компонування {#lists-and-layout}

| Компонент | Сигнатура | Опис |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Віртуалізований список на базі `@tanstack/react-virtual`. Вимірює рядки під час монтування, тому **змінні висоти працюють** і рядок може розширюватися без порушення прокручування. Зберігайте `getKey` стабільним і передавайте новий масив `items` при зміні порядку, щоб кешовані вимірювання рядків зберігалися під час прокручування та непов'язаних повторних рендерів батьківського компонента. Задавайте `maxHeight`, коли висота батьківського контейнера не обмежена, наприклад усередині Dialog (застосовує `contain: 'content'` замість `'strict'`, щоб області перегляду з автоматичною висотою залишалися видимими). `onEndReached` вимірює реальну відстань прокручування відносно `loadMoreThreshold` і спрацьовує один раз за досягнення порогу (і повторно, коли доданий фрагмент залишається в межах діапазону) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Обгортає кожен прямий дочірній елемент у комірку сітки |
| `ContentRoot` | styled `div` | Типографічний контейнер, у який рендерить рендерер контенту |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навігація по документації](#doclayout) з необов'язковою компактною рейкою |

### Контент {#content}

| Компонент | Сигнатура | Опис |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (у `content-renderer`) додає підсвічування синтаксису; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) рендерить очищений Markdown + HTML без граматик підсвічування; обидва приймають `math` для лінивого завантаження KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Один емодзі з набору без завантаження всього датасету пікера (окремий підшлях `@omnitron-dev/prism/components/emoji`; стан збою завантаження Twemoji SVG ізолюється для кожного гліфа `native`) |
| `FlagIcon` | `{ code, … }` | Прапор країни, який використовується в `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, який перемикається на запасну іконку, якщо джерело не вдається завантажити |

### Зворотний зв'язок та оверлеї {#feedback-and-overlays}

| Компонент | Сигнатура | Опис |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Сповіщення всередині потоку контенту, а не на краю сторінки. Правила для помилок форм див. у розділі [Форми](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для поверхні, над якою немає `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Поповер, для якого створено `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Аватари, що накладаються один на одного, із лічильником надлишкових елементів |

### Діаграми {#charts}

| Компонент | Сигнатура | Опис |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Рядки легенди, які можна використовувати окремо від діаграми |
| `ChartLoading` | `{ sx, className, type }` | Скелетон у формі діаграми |

### Внутрішні елементи навігації {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` та `NavSectionMini`
формують API навігації та задокументовані вище. Складові частини, з яких вони зібрані —
`Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — експортуються,
щоб проєкт міг побудувати конфігурацію навігації, яку не покривають чотири пресети.
Використовуйте їх лише в такому разі; готові пресети вже містять усю поведінку доступності.

### В інших розділах {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` та `MapCoverageLayer` мають власну
сторінку: [Карти](./maps.md). Поля введення `Field.*` описано в розділі [Форми](./forms.md).

## Дослідницькі документи {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="uk" />

`@omnitron-dev/prism/components/research` додає шлях «Markdown зі збереженням вихідного коду → типізований документ → React» (а також експортує окремий компонент `ResearchDiagram` із підтримкою `embeddedMedia?: 'inline' | 'text'`, щоб приймати суворі суто текстові блок-схеми ще до завантаження Mermaid, зберігаючи інші рушії діаграм як блоки вихідного коду). Імпортуйте `@omnitron-dev/prism/components/research/styles.css` один раз. Підтримуються GFM, стабільні Unicode-якорі заголовків, застереження (admonitions), вкладки, KaTeX і суворі діаграми Mermaid. `parseResearchMarkdown(source, documentId)` повертає дерево документа, структуру заголовків і діагностику; атрибути вузлів зберігають позиції у вихідному тексті.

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

Використовуйте `$...$` / `$$...$$` для математики, блок коду `mermaid` для діаграм і блок `prism`, що містить `{"type":"quantity","version":1,"props":{"value":3}}`, для зареєстрованого віджета. `:::note`, `:::warning` та `:::tabs` із вкладеними `:::tab{label="..."}` використовують синтаксис директив. Користувацькі віджети — це звичайні React-компоненти, що належать хосту, з явною версіонованою валідацією пропсів. Вихідний текст не може імпортувати JavaScript, реєструвати компоненти чи надавати доступ. Реєстри належать кожному окремому документу, а не спільному стану процесу. `TipTapRenderer` також надає `nodeRenderers` та `inheritRegisteredNodes`; наявні глобальні реєстрації залишаються підтриманими за замовчуванням, тоді як `ResearchDocument` вимикає успадкування.

Сирий HTML і непідтримувані конструкції залишаються інертними та супроводжуються діагностикою вихідного тексту. Непідтримувані рушії діаграм зберігають свій вихідний код; Pintora не інтерпретується як Mermaid. TeX виконується з вимкненим режимом довіри (`trust`) та обмеженнями на розгортання макросів і розмір. Вихідний код Mermaid не може змінювати конфігурацію рендерера; відрендерений SVG проходить санітизацію та відображається як ізольоване SVG-зображення, зберігаючи стилі макета без вставлення контрольованого документом CSS на сторінку. Активні елементи та посилання видаляються; межа зображення браузера блокує скрипти й зовнішні ресурси. Зміни теми виконуються послідовно (серіалізовано). Діаграми центруються до своєї природної ширини та зменшуються до 75% на вузьких екранах перед появою горизонтальної прокрутки; власні рендерери можуть повторно використовувати `diagramMediaStyle(viewBox, fit)` і `useDiagramFontRevision(fontFamily)` з `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"` під час рендерингу вмісту, який використовує явні якорі заголовків `{#id}`, посилання на фрагменти з просторами імен та виноски в стилі Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вкладені виноски з додатковими двокрапками, буквальні непарні відкривальні маркери, неушкоджені блоки коду всередині коду/математики/сирого HTML та виноски безпосередньо після завершеного HTML-коментаря або простого парного `<div>`). Для рендерингу недовірених або приватних повідомлень `Markdown` з `@omnitron-dev/prism/components/content-renderer` та `MarkdownView` з `@omnitron-dev/prism/components/markdown-view` підтримують `embeddedMedia="text"`, щоб показувати описи зображень, залишаючи звичайні посилання клікабельними. Обмеження на вихідний текст/AST/блоки/ребра обмежують прийнятий ввід, **а не час виконання**: Mermaid працює в головному потоці браузера. Віджети, що належать хосту, мають самостійно дотримуватися політик доступності, ресурсів, мережі та дозволів хоста. Цей рендерер забезпечує лише подання, а не перевірку доведень чи предметно-орієнтовану семантику доведення. Хост відповідає за незмінну ідентичність ревізії, перевірку дайджестів, авторизацію та публікацію. Невідомі або збійні блоки зберігають вихідний код, а не маскуються під успішну перевірку.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="uk" />

Блоковий науковий редактор на базі Tiptap/ProseMirror із тим самим
контрактом Markdown, математики, діаграм і віджетів, що й у `ResearchDocument`.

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

`initialSource` навмисно є лише початковим значенням, а не керованим рядком на кожне
натискання клавіші. Замініть React-ключ `key` під час завантаження іншої редакції або явного
узгодження конфлікту. `onChange` отримує синхронний незмінний знімок
`ResearchSnapshot` (`format`, `blocks`, `getSource()`); операція збереження не
чекає на відкладене (debounced) оновлення. Зберігайте повернений Markdown, а не внутрішній
ProseMirror JSON. Хост відповідає за ревізії, авторизацію, запити збереження,
конфлікти та спільну роботу.

| Проп | Призначення |
| ---- | ----------- |
| `initialSource` | Початковий Markdown. Для незмінених блоків зберігається оригінальний вихідний текст. |
| `onChange` | Знімок транзакції; зберігайте останній знімок у `ref`, щоб уникнути повторного рендерингу всього застосунку. |
| `ref` | `getSnapshot()` та `focus()`. |
| `readOnly` | Блокує як елементи керування, так і область редагування. |
| `maxSourceLength` | Обмеження довжини вихідного тексту в кодових одиницях UTF-16, обмежене глобальним лімітом парсера досліджень. |
| `labels`, `previewLabels` | Елементи керування редактора та спільні підписи наукового попереднього перегляду. |
| `widgets` | Явний ізольований реєстр `ResearchWidgets`. |
| `insertions` | Додаткові шаблони блоків `{ id, label, source, keywords? }`, надані хостом. |
| `blockControls` | Показувати одну контекстну панель керування блоком (за замовчуванням `true`). Клавіатурні команди залишаються доступними, навіть якщо панель приховано. |
| `className`, `sx` | Налаштування оформлення, сумісне з темою. |

Введіть `/` у порожньому абзаці, щоб відкрити палітру вставки. Заголовки, списки,
списки завдань, код, вбудовані формули та прості таблиці GFM мають редаговану структуру.
Блокові формули, діаграми, зареєстровані віджети й непідтримуваний синтаксис зберігають
вихідний код як атомарні блоки з науковим попереднім переглядом і діалогом редагування вихідного коду.
Контекстна бічна панель пропонує вставку та меню блока біля блока під курсором або вибраного блока.
Перетягуйте ручку захоплення, щоб змінити порядок; на сенсорних пристроях використовуйте меню. Ctrl/Command +
Alt + Стрілка вгору/вниз переміщує поточний блок без вказівника. Усі три способи використовують
транзакції ProseMirror на основі ідентифікаторів, відхиляють застарілі ідентифікатори та зберігають
курсор усередині переміщеного абзацу. Кожна окрема операція з блоком є
незалежним кроком скасування (undo), відокремленим від сусіднього введення тексту. Підписи `blockMenu` і `dragBlock`
підтримують локалізацію. Для документа монтується лише одна бічна панель; науковий
вміст не копіюється до другого редагованого DOM-дерева. Редагування всього документа та
вихідного коду блока є явними операціями. Перемикання в режим `readOnly` закриває відкриті
діалоги редагування та блокує команди транзакцій. Непідтримувані об'єднання клітинок таблиці та
операції, що перевищують ліміти, відхиляються,
а не мовчки сплющуються чи обрізаються; якщо фільтр ProseMirror відхиляє транзакцію редагування документа,
вихідного коду блока або посилання, редактор генерує подію `source_rejected` і
залишає діалог відкритим зі збереженим введенням користувача.

Неторкнуті блоки зберігають початкові закінчення рядків і синтаксис. Відредаговані підтримувані
блоки серіалізуються з екрануванням Markdown. Це **не** гарантія точного
побайтового збереження після кожного редагування: перенесення через HTML-буфер обміну може канонізувати
звичайний Markdown. Атоми формул, непрозорий науковий вихідний код і підтримуване
форматування зберігаються. Посилання у стилі виносок (reference-style), вирівняні таблиці та невідомі
конструкції залишаються блоками вихідного коду замість деструктивної апроксимації.
Сесійні ідентифікатори блоків не є стабільними ідентифікаторами публікації чи цитування; зберігайте незмінну
ідентичність редакції та локатори вихідного коду в моделі застосунку.

Науковий попередній перегляд активується поблизу області перегляду (viewport). React не виконує повторний рендеринг
батьківського документа на кожну транзакцію; серіалізація незмінених блоків
кешується за незмінним вузлом ProseMirror. Серіалізація та структурна валідація
все одно мають витрати, пропорційні розміру документа, а подання вузлів React також мають власну
вартість. Вимірюйте затримку введення в браузері окремо від парсингу чи серіалізації;
гарантія редагування за сталий час або підтримки довільного розміру документа не надається.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="uk" />

Налаштовувана поверхня React Flow для типізованих зв'язків знань. Модель
даних не залежить від координат вузлів React Flow. Зв'язок є повноправним
вузлом із впорядкованими іменованими вхідними та вихідними входженнями; він не сплющується в
непов'язані попарні ребра.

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

Компонент не верифікує зв'язок. Хост визначає, чи
представляє він цитування, гіпотезу, виведення чи інший зв'язок. Повторювані
учасники в різних ролях зберігаються, а цикли дозволені. Валідація вхідних даних
відхиляє дубльовані ідентифікатори та висячі посилання. Ідентифікатори сутностей і
зв'язків мають незалежні простори імен.

| Проп | Призначення |
| ---- | ----------- |
| `data` | `KnowledgeGraphData` із сутностями та зв'язками. |
| `visibleBudget` | Максимальна кількість видимих вузлів сутностей + зв'язків; за замовчуванням 300. |
| `labels` | Локалізовані елементи керування, інструкції та діагностика. |
| `onSelect` | Вибір сутності або зв'язку, включно зі скиданням вибору. |
| `layout` | Координати для `KnowledgeProjection`, надані хостом. |
| `onLayoutChange` | Візуальні координати після перетягування; не є семантичною мутацією графа. |
| `renderDetails` | Інспектор хоста для вибраного об'єкта. |
| `height` | Висота карти, за замовчуванням 560px. |
| `edgeLabelGap` | Мінімальний відступ у просторі полотна між виміряними мітками ролей і вузлами; за замовчуванням 8. |
| `edgeLabelMaxWidth` | Максимальна ширина мітки до перенесення рядка в одиницях полотна; за замовчуванням 240. |
| `className`, `sx` | Стилізація та інтеграція з темою. |

Індекс із пошуком і карта мають спільний вибір. Кнопка розгортання відкриває доступну повноекранну робочу область, діалог якої отримує доступну назву з видимого заголовка графа (`aria-labelledby`), зберігаючи поточний вибір і розкладку; клавіша Escape або кнопка згортання закриває діалог і повертає клавіатурний фокус на кнопку розгортання (`labels.title`, `labels.expand` та `labels.collapse` локалізують ці елементи керування). Доступні з клавіатури елементи керування індексом
та подання списком забезпечують альтернативу просторовій навігації. Обмежений
окіл допускає зв'язок лише разом з усіма його кінцевими точками. Інтерфейс
явно повідомляє про пропущені зв'язки. Великий граф починається з індексу, у
якому користувач обирає окіл; відсутнє ребро в цьому поданні не
означає відсутність зв'язку. Передавайте лише авторизовані дані: цей бюджет
відображення не є контролем доступу, обмеженням сховища або заміною серверної
пагінації. Сітка за замовчуванням є детермінованою початковою розкладкою, а не причинно-наслідковим
упорядкуванням. Використовуйте `entityNodeId` та `relationNodeId` під час передавання координат.

Мітки ролей використовують спільний виміряний шар розміщення. Кожне впорядковане входження зберігає
свій повний текст та ідентичність, включно з повторюваними учасниками. Prism вимірює
відрендерену рамку мітки, переносить довгі назви ролей і розміщує рамки так, щоб вони не перекривали інші мітки та
вузли. Зміщені мітки мають пунктирну виноску до середини власного шляху. Таке
розміщення є детермінованим для виміряної геометрії; воно не гарантує
глобально мінімальної розкладки й не кодує семантичний пріоритет через позицію.

Компонент перераховує розміщення, коли змінюються шляхи, текст, шрифти або розміри
вузлів. Панорамування та масштабування трансформують ту саму геометрію простору. Кнопка припасування враховує
мітки за межами вузлів; подальші зміни зберігають поточну область перегляду користувача.
Усі допущені ребра залишаються змонтованими, тож відсікання за областю перегляду не може непомітно відкинути
ролі або змінити їхнє розміщення. `visibleBudget` усе ще обмежує допущену
проєкцію інцидентності. Виберіть лінію, щоб переглянути її зв'язок і повний
упорядкований список портів; індекс із пошуком залишається клавіатурною альтернативою. Використовуйте
`useKnowledgeNavigation` з `@omnitron-dev/prism/components/knowledge-graph`
для керування вкладеною навігацією околом (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) зі збереженням фокусу.

### Вибір рушіїв та межі можливостей {#engine-choices-and-scope}

Науковий редактор розширює наявний стек Tiptap/ProseMirror, що дає змогу уникнути другої несумісної моделі документа. BlockNote надає готовий блоковий інтерфейс на базі ProseMirror; Lexical пропонує іншу модель стану редактора та систему плагінів; Slate/Plate, Milkdown, Editor.js і Quill мають інші контракти інтеграції. Жоден із них не є автоматично швидшим для такого навантаження. Обраний підхід об'єднує контрольований хостом дизайн MUI у Prism, збереження Markdown та науковий рендеринг у межах єдиного контракту. Рекомендації Tiptap щодо [продуктивності](https://tiptap.dev/docs/guides/performance) лягли в основу підписок на транзакції та ізольованого рендерингу React.

Для інтерактивних діаграм зв'язків із можливістю інспектування використовується React Flow. Його [рекомендації щодо продуктивності](https://reactflow.dev/learn/advanced-use/performance) визначають стабільні компоненти вузлів, мемоїзовані проєкції та обмежені подання. Рендерери на базі Canvas або WebGL, як-от Cytoscape чи Sigma, залишаються можливим вибором на рівні хост-застосунку для агрегованих оглядів після вимірювання реального масштабу. Поточний компонент не є необмеженим полотном на мільйон вузлів чи рушієм семантичного виведення. Обидва компоненти підтримують власні мітки, дані, політики та реєстри розширень застосунку; жоден із них не вимагає конкретного предметного бекенду.

Дослідницький редактор Prism — це незалежно реалізований інтерфейс на відкритому ядрі Tiptap/ProseMirror. Він не містить платного шаблону Tiptap Notion. Блоковий стиль взаємодії не є форматом зберігання або моделлю доведення. Спільна робота в реальному часі, постійні ідентифікатори блоків, офлайн-чернетки, предметно-орієнтовані семантичні команди та перевірка доведень потребують явних протоколів хосту і не забезпечуються самими елементами керування блоками. Браузерний набір приймальних тестів перевіряє реальне перетягування, переміщення з клавіатури, вузькі темні макети, доступність та точні серіалізовані знімки вихідного коду. Окремий тест введення тексту з 2000 блоків фіксує затримки від beforeinput до кадру анімації; це локальні діагностичні вимірювання, а не польові метрики INP чи твердження про найшвидший редактор.

### Додаткові експортовані компоненти {#additional-exported-components}

| Компонент / утиліта | Точка входу | Призначення |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Селектор емодзі з пошуком (набір даних ~80 кБ у gzip; імпортуйте через його підшлях, щоб обмежити завантаження конкретним маршрутом) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Рендерер окремого гліфа емодзі без пошукового каталогу селектора |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Санітизований рендерер Markdown + HTML без граматик підсвічування синтаксису (підтримує `math` для лінивого завантаження KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Зображення із заданим співвідношенням сторін і доступні кнопки дій для аватарів та банерів (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Ізольовані поля форми для завантаження файлів без селекторів дати/часу або бандлів редактора |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Багаторазові стилі мобільного нижнього аркуша нижче контрольної точки `sm` для `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Опційний допоміжний стиль для чіпів, що переносить довгі мітки без пробілів і не стискає іконки та кнопки видалення |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Автономний блок діаграми Mermaid із білим списком текстових блок-схем `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Розміщення підписів на карті без перекриття з урахуванням пріоритетів навколо елементів керування MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Структуроване відображення TipTap лише для читання без залежностей редактора |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Доступна таблиця числового порівняння зі спільним діапазоном і розрізнюваними формами SVG |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Доступна панель пагінації з непрозорим курсором (`first`, `previous`, `next`, `pending`, `labels`, `status`) та збереженням фокусу |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Незалежні від сервера утиліти точного форматування десяткових чисел і сум монет (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Незалежна від сервера фабрика моніторингу оновлень без React і MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Горизонтальна стрічка елементів із прив'язкою прокручування CSS, адаптивною `itemWidth` і стрілками прокручування, чутливими до наведення |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Чіп статусу зворотного відліку з урахуванням локалі, що переходить через `later` → `soon` → `urgent` → `overdue` та має підказку з елементом `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Згортаний слот розміщення у варіантах `tile`/`banner`/`compact` зі станом завантаження, що зберігає макет |
| `useAccordion` | `@omnitron-dev/prism/components` | Допоміжний хук стану контрольованого або неконтрольованого акордеона |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Імперативний тригер межі помилок та утиліти розбору кадрів стека |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Плагін спойлерів для Markdown та утиліти перетворення HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Налаштовувані примітиви та розширення панелі інструментів TipTap |

## Вибірковий імпорт компонентів {#opt-in-component-imports}

Console імпортує свої компоненти через окремі точки входу пакета. Кожна точка входу містить як JavaScript, так і декларації типів у опублікованій збірці, тому застосунки можуть використовувати навігацію, індикатори зворотного зв'язку та таблиці даних без завантаження карт або текстових редакторів.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Наведені нижче групи компонентів можна імпортувати незалежно:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (а також окремі підшляхи таблиць стилів `*/styles.css` для `content-renderer`, `knowledge-graph`, `map`, `research` та `research-editor`).

Використовуйте `@omnitron-dev/prism/core` (або `@omnitron-dev/prism/core/ltr` для застосунків із фіксованим LTR-напрямком без `stylis-plugin-rtl`) для `PrismProvider` і його основних хуків, `@omnitron-dev/prism/ui` для легковагових примітивів MUI v9 та `PrismDatePicker`, `@omnitron-dev/prism/layouts` для композиції макетів, `@omnitron-dev/prism/state` для сховищ стану, `@omnitron-dev/prism/netron` для RPC і гардів автентифікації, а також незалежні від сервера `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, якщо потрібно уникнути залежностей клієнтського UI. Кореневий barrel-модуль зберігає сумісність, але вибірковий імпорт дає споживачу точніший контроль над графом залежностей.

## Див. також {#see-also}

- [Блоки](./blocks.md) — повносторінкові композиції, побудовані з компонентів
- [Макети](./layouts.md) — компоненти оболонки
- [Форми](./forms.md) — `<Field>` та форми на основі схем
- [Каталог хуків](./hooks-catalog.md) — усі 55 хуків React
- [Тема](./theme.md) — кольори, типографіка, темний режим
