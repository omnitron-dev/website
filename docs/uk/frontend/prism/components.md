---
sidebar_position: 2
id: "uk/frontend/prism/components"
slug: "/uk/docs/frontend/prism/components"
title: "Каталог компонентів"
description: "Покомпонентний довідник для віджетів у Prism."
locale: "uk"
canonicalId: "frontend/prism/components"
canonicalSha256: "cb4d08c7a2b727eb"
---

# Каталог компонентів {#components-catalog}

Оберіть завдання, спробуйте приклад і відкрийте **Вихідний код**, щоб переглянути TypeScript.
Довідник залишається доступним навіть із вимкненим JavaScript.

| Завдання | Перейти до |
| --- | --- |
| Пояснити помилку або показати прогрес | [Статус і зворотний зв’язок](#status--feedback) |
| Запропонувати перезавантаження без втрати чернетки | [Сповіщення про оновлення](#update-notices) |
| Показати записи | [Відображення даних](#data-display) |
| Переходити між екранами | [Навігація](#navigation) |
| Зібрати введені дані | [Форми](#input--form) |
| Організувати сторінку | [Утиліти розмітки](#layout--utility) або [макети сторінок](./layouts.md) |
| Зібрати робочий простір для документів | [Макет документа](#doclayout) або [робочі простори для досліджень](./research.md) |

Використовуйте [блоки](./blocks.md) для готових секцій екрана.
Перед інтеграцією компонента перевірте [імпорти](#per-component-subpaths) та [поведінку з клавіатури](#accessibility--across-the-catalog).

## Статус і зворотний зв’язок {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Цей приклад починається у валідному стані. Виберіть **Показати помилку валідації**, щоб переглянути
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

| Проп | Тип | Типово | Примітки |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Визначає іконку та колір |
| `title` | `ReactNode` | — | Початковий рядок жирним шрифтом |
| `onClose` | `() => void` | — | Зворотний виклик закриття (відображає кнопку закриття лише за `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Візуальна насиченість |
| `icon` | `ReactNode \| false` | (виводиться автоматично) | Перевизначення (або `false`, щоб приховати) |
| `closable` | `boolean` | `false` | Показати кнопку закриття (обов’язково, щоб `onClose` відображав кнопку) |

**`<FormAlert>`** — це канонічний компонент для **вбудованих**
помилок форми, тоді як toast/snackbar призначено для тимчасових фонових
подій. Типово має `severity="error"`; передавайте повідомлення як
**children** (пропа `error` немає). Використовуйте разом із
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
застосунок і рендерте його сповіщення над маршрутизатором. Функція читання належить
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

Наведена вище функція читання лише порівнює ідентифікатори збірок. Для технічного обслуговування використовуйте довірену
кінцеву точку статусу, яка явно авторизує або завершує утримання. Визначте спосіб
відображення кожного стану, перш ніж вмикати блокуючу відповідь.

| Знімок | Що бачить користувач | Коли змінюється |
| --- | --- | --- |
| `current` | Жодного сповіщення | Також це початковий серверний знімок до першого читання. |
| `scheduled` | Неблокуюче оголошення | Необов’язкове поле `checkAt` у мілісекундах епохи запитує ще одне читання. Досягнення цього часу не може запустити утримання. |
| `holding` | Модальне вікно з обов’язковим `title` | Підтверджений статус або виклик `updates.hold(data)` після автентифікованої відмови через технічне обслуговування. |
| `unconfirmed` | Блокуюче сповіщення залишається відкритим | Читання завершилося помилкою або під час утримання зникло з’єднання. Запропонуйте `updates.refresh()`. |
| `available` / `load-error` | Неблокуюче сповіщення з наданою вами дією | Інша збірка або помилка попереднього завантаження Vite. Сама лише помилка ресурсу не доводить наявність оновлення. |

`useUpdateMonitor` запускає та звільняє спостерігача разом із компонентом.
Типові інтервали становлять 60 секунд у звичайному режимі та 5 секунд під час блокування.
Тайм-аут читання — 5 секунд. Приховані вкладки або вкладки без мережі припиняють опитування й
виконують перевірку знову після повернення. Саме по собі невдале читання не може зняти утримання. Залишайте
форму змонтованою за модальним вікном. Клавіша Escape і кліки по фону не можуть закрити
його. Монітор ніколи не перезавантажує вкладку та не повторює операцію користувача.
Щоб ініціалізувати монітор у ранньому модулі початкового завантаження або серверно-нейтральному коді
без підтягування React чи MUI, імпортуйте `createUpdateMonitor` (а також його типи
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
із `@omnitron-dev/prism/update-monitor` — він експортує ту саму фабрику,
що й `@omnitron-dev/prism/components/alert`, залишаючи `useUpdateMonitor` та
`UpdateNotice` у точці входу UI.
Дивіться, як [Console обробляє невдалий маршрут](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` також експортує `<NotificationCenter>` —
доступний із клавіатури діалог сповіщень, який використовують Console та спільні
робочі простори для досліджень. Відкриття діалогу ніколи не позначає елементи прочитаними автоматично;
хост передає авторизовані пагіновані `items: NotificationCenterItem[]`,
`unreadCount`, стан фільтра `unreadOnly`, зворотні виклики `onOpenItem`, `onMarkRead` і
необов’язковий `onMarkAllRead`.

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
хост для snackbar автоматично — обгорніть ваш застосунок у `<SnackbarProvider>` (із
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
    <SnackbarProvider defaultDuration={4_000}>
      <CopyButton text={text} />
    </SnackbarProvider>
  );
}
```

| Проп | Тип | Типово |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (мс) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` також надає скорочені методи `success` / `error` / `warning` /
`info` / `close`. Налаштуйте `defaultDuration`, `defaultPosition`
та `sx` на `<SnackbarProvider>` (`maxSnackbars` оголошено в типі пропів
для сумісності, але ігнорується під час виконання: одночасно відображається щонайбільше один snackbar,
і кожен виклик `show()` замінює поточний).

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

`onConfirm` може бути асинхронним — передайте `loading`, щоб показувати спінер
під час його виконання. Усередині `<ConfirmDialog>` захищає як `onConfirm`, так і
`onClose` за допомогою синхронного ref `acting`, тому швидкі подвійні кліки або повторні
вхідні виклики ігноруються ще до того, як React зафіксує вимкнений стан; пригнічує повтори
утримуваної клавіші `Enter` (`event.repeat`) у `DialogActions`; а також переміщує фокус на
`[role="dialog"]` у `useLayoutEffect`, щойно `open && loading` вимикає
сфокусовану кнопку дії, аби фокус ніколи не падав на `document.body` (утримуючи `Escape`
усередині діалогу навіть у разі миттєвого відхилення). Також експортується пресет `<DeleteDialog>`. Передайте
`mobileSheet` (типово `false`) на `<ConfirmDialog>` чи `<DeleteDialog>` — або
застосуйте експортований хелпер `mobileDialogSheetSx` із
`@omnitron-dev/prism/components/confirm-dialog` до власного MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` — щоб нижче брейкпойнта `sm` відображати нижню панель
(до `90dvh`, із урахуванням safe-area та `env(keyboard-inset-height)`,
прокручуваним вмістом і перенесенням кнопок дій), залишаючи без змін десктопний режим, `fullScreen`
і `scroll="body"`.

Для довгих операційних перевірок, де заголовок і кнопки рішення мають залишатися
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

Смуга завантаження на весь в’юпорт — типове використання як fallback для Suspense:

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

Анімована заглушка на час завантаження даних.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` обгортає Skeleton з MUI (`variant`: `text` /
`circular` / `rectangular`). Для складених заглушок використовуйте
окремі експорти `<CardSkeleton>` і `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="uk" />

Зрозуміла картка порожнього стану. Використовуйте для кожного списку, який може бути порожнім.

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

Як `illustration`, так і `icon` приймають `ReactNode` (вбудованих
іменованих ілюстрацій немає). `icon` рендериться всередині
круглої кольорової обгортки; `illustration` рендериться без змін.
`SearchEmptyContent` і `LoadingEmptyContent` є готовими
пресетами.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="uk" />

`fallback` отримує один об’єкт `FallbackProps`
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
помилки обробників подій — вони потрапляють до глобальних обробників помилок `window`.
Не передавайте `fallback`, щоб використовувати вбудований екран помилки (з деталями
стеку в режимі розробки).

Розміщуйте межу маршруту навколо outlet і залишайте постійні редактори
поза нею. Якщо нове значення `resetKeys` спричиняє збій, межа
показує fallback один раз. Наступна зміна ключів скидає
вже видимий fallback. Це запобігає повторним спробам відрендерити проблемний маршрут під час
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

Лінійний та круговий варіанти; детермінований і недетермінований
режими. (Єдиного експорту `<Progress>` немає — обирайте
конкретний компонент.)

`CountdownRing` веде зворотний відлік до **дедлайну** (`Date` або рядок
ISO), а не протягом заданої тривалості: він переживає повторне монтування та
перехід вкладки у фон — обидва ці випадки таймер тривалості обробляє неправильно.
`totalMs` є лише знаменником для заповненої частки — якщо не
передавати його, кільце починає заповненим повністю. Воно перемикається на `warningColor` нижче
`warningThresholdMs` і на `expiredColor` після настання дедлайну.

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

`StatCard` приймає `label` та `value` (обидва обов’язкові), а також `change` (відсоткове значення, що відображається з напрямком зміни), `icon`, `color`, `subtitle` та `loading`. Компонент розширює `Omit<CardProps, 'children'>`, тому `title` є коректним пропом — успадкованим від `Card` — але це *заголовок картки*, а не показник статистики. Плитка, якій передано `title` та `total`, відрендерить заголовок із порожнім показником під ним, через що неправильна пара на перший погляд не виглядає зламаною. У вузьких контейнерах `StatCard` використовує вбудований контейнерний запит (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`, якщо передано `icon`): текстова колонка коректно переноситься (`minWidth: 0`, `overflowWrap: 'anywhere'`), скелетони завантаження обмежуються `maxWidth: '100%'`, а декоративна обгортка `icon` (`aria-hidden="true"`) автоматично приховується за ширини менше `10rem`.

| Проп | Тип | Типово | Примітки |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Візуальний акцент |
| `title` | `ReactNode` | — | Заголовок шапки картки |
| `subheader` | `ReactNode` | — | Підзаголовок шапки картки |
| `headerAction` | `ReactNode` | — | Слот у верхньому правому куті шапки |
| `actions` | `ReactNode` | — | Рядок дій у нижній частині |
| `disablePadding` | `boolean` | `false` | Прибрати внутрішні відступи вмісту |

`Card` розширює MUI `Card`, тому пропи MUI (`onClick`, `elevation`, `sx`, …) передаються наскрізь. Також експортуються `CardSection` і `StatCard`. Картки зазвичай розміщують у `<Grid>` — сам компонент `<Card>` не керує макетом.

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
| `src` | `string` | — | URL зображення; запасний варіант — ініціали |
| `name` | `string` | — | Використовується для ініціалів і тексту `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Крапка індикатора статусу |
| `badge` | `ReactNode` | — | Кутовий бейдж (наприклад, лічильник) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Запасний варіант є **детермінованим** — одне й те саме ім’я завжди дає однаковий колір та ініціали, тож користувачів можна візуально розпізнавати навіть без фото.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="uk" />

`<Badge>` обгортає MUI `Badge` (використовуйте `badgeContent` / `variant="dot"`). Для накладення лічильника зручнішим є допоміжний компонент `<CountBadge>` (із `count` / `max`); `<StatusDot>` рендерить окрему крапку статусу:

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

Низькорівнева таблиця. Для більшості таблиць у застосунках краще використовувати [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) або `<AdminDataTable>` (реекспортований із `components/admin-filters`), які додають фільтрацію, сортування, пагінацію та дії над рядками.

`<Table>` керується конфігурацією — передайте `columns` + `data` (це не композиція `<TableRow>` / `<TableCell>` у стилі MUI):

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

Починаючи з Prism 0.4.13, встановлюйте `rowHeader: true` для колонки, яка ідентифікує кожен запис. Її клітинки стають нативними заголовками рядків, тож екранний диктор може ідентифікувати запис під час читання значення в іншій колонці.
Компонент також підтримує пропи `selectable`, `sortable`, `paginated`, `rowGroup` (`{ key, label, header, collapsed? }` — рендерить один підписаний `<tbody>` на групу на поточній сторінці з рядками `data-group-header`, які не можна вибрати, які пропускаються під час навігації клавішами зі стрілками у `TableViewport` та виключаються з підрахунку пагінації, але зберігають початкові індекси сторінки в колбеках рядків) і `loading` (див. `TableProps`). І `Table`, і `AdminDataTable` використовують обмежений, доступний для фокуса з клавіатури `TableViewport` із локалізованим `scrollLabel`. Пагінація залишається за межами області прокручування й адаптується до ширини контейнера (приховує селектор кількості рядків на сторінку, якщо `onRowsPerPageChange` не передано, прибирає дублікати активного розміру сторінки та скидає рухомий фокус меню пагінації під час повторного відкриття); `maxHeight` обмежує висоту рядків. Фіксовані клітинки заголовка використовують непрозору поверхню теми. Рядки з `onRowClick` приймають неповторювані натискання `Enter` і `Space`, коли фокус перебуває безпосередньо на рядку (ігноруючи утримання клавіші `event.repeat`); клавіатурні події від вкладених інтерактивних елементів (включно з `[role="combobox"]` та `[role="option"]`) зберігають свою початкову поведінку.

Використовуйте `TableColumn.minWidth` або проп `sx` таблиці для зручної читабельності колонок. `AdminDataTable` приймає `minWidth` для таблиці та `ColumnDef.minWidth` для окремих колонок. Для складеної таблиці MUI перевикористовуйте той самий viewport напряму:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Тримайте пагінацію за межами `TableViewport`. Він забезпечує область прокручування, а не дані рядків, сортування чи другу реалізацію пагінації.

Для числових порівнянь зі спільним діапазоном, де користувачам екранних дикторів і зрячим читачам потрібні точні значення разом із візуальними маркерами, `@omnitron-dev/prism/components/table` (також реекспортований із `@omnitron-dev/prism/components` і кореня пакета) експортує `ComparisonScale` (разом із `ComparisonScaleProps` і `ComparisonScaleRow`):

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

`ComparisonScale` рендерить нативний `<table>` із заголовками рядків, декоративною SVG-шкалою з точками (`aria-hidden="true"`) та значеннями в `<bdi>`. Кожен рядок використовує одну з чотирьох окремих форм маркерів (`'circle' | 'square' | 'diamond' | 'triangle'`); `0` відображається на початку діапазону, `null` рендерить `missingLabel` (типово `'—'`) без маркера, а некоректні межі, дубльовані ідентифікатори, непідтримувані форми або значення поза діапазоном викидають `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (також реекспортований із `@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components` та `@omnitron-dev/prism`) надає адміністративну таблицю із серверною пагінацією, сортуванням і вибором рядків, побудовану на основі `TableViewport` із чітким розділенням станів читання, щоб застарілі рядки та передчасні підсумки ніколи не просочувалися між змінами запиту чи авторизації.

| Стан | Пропи | Поведінка під час рендерингу |
| --- | --- | --- |
| Перше читання або зміна області видимості | `loading={true}` (має пріоритет над `refreshing`) | Встановлює `aria-busy="true"` на таблиці, рендерить підпис із `role="status"` (`loadingLabel`, типово `'Loading data…'`) за межами зайнятої таблиці, показує скелетон-рядки з `aria-hidden` і приховує попередні рядки, `loadError`, `renderExpanded`, `bulkActions` та `TablePagination` (пригнічуючи передчасні підсумки `0–0 of 0`). |
| Оновлення тієї самої авторизованої сторінки | `refreshing={true}` із підтвердженими `data` (`loading={false}`) | Встановлює `aria-busy="true"`, оголошує `refreshingLabel` (типово `'Refreshing data…'`, коректно переноситься на вузьких екранах) за межами таблиці, залишає поточні рядки та діапазон видимими в режимі лише для читання, вимикає сортування, вибір, навігацію клавіатурою у `TableViewport` і пагінацію (негайно закриваючи будь-яке відкрите портальне меню вибору кількості рядків на сторінку через `<TablePagination key={busy ? 'pending' : 'ready'}>`), приховує `bulkActions` і частковий `loadError`, встановлює `inert` на `<tbody>`, тимчасово переводить клавіатурний фокус із рядка з ключем або розгорнутого детального рядка з ключем (`rowKey` або `row.id != null` / `data-keyed`, залишаючи інтерактивні рядки з `tabIndex={-1}` і додаючи префікс `group:` до ключів фрагментів груп) на `TableViewport` (`[role="region"]`) і повертає фокус саме на той самий DOM-вузол після успішного оновлення (скасовуючи відновлення при зміні пагінації/сортування, взаємодії користувача або зникненні рядка), а також блокує події вказівника, кліку, зміни, відправлення та клавіатурної активації з **порталів React** усередині клітинок або розгорнутих рядків (залишаючи активними `Tab` і `Escape` для переміщення фокуса та закриття). |
| Оновлення без придатних рядків | `refreshing={true}` із `data={[]}` | Рендерить лише статус `refreshingLabel` і скелетони `aria-hidden`; приховує `emptyMessage`, `loadError`, пагінацію та `Previous page`. |
| Підтверджений порожній запит | `data={[]}`, `total={0}`, `!loading && !refreshing`, без `loadError` | Рендерить `<EmptyIcon />` та `emptyMessage` (`role="status"`) без діапазону пагінації та з неінтерактивними звичайними заголовками сортування. |
| Порожня наступна сторінка | `data={[]}`, `total > 0`, `!loading && !refreshing`, без `loadError` | Оголошує `paginationLabels.emptyPage` (типово `'No rows on this page'`) і рендерить доступну для фокуса кнопку `Previous page` (`paginationLabels.previousPage`), коли `page > 0`, без оманливого діапазону. |
| Помилка читання | Непорожній `loadError`, `!loading && !refreshing` | За `data={[]}`: відображає `loadErrorLabels.empty` (`'Could not load this data'`) + деталі помилки, пригнічує `emptyMessage` і пагінацію та залишає `Previous page` увімкненою, коли `page > 0`. За `data.length > 0`: рендерить банер попередження (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) над наявними рядками. |

`AdminDataTable` не зберігає жодного внутрішнього кешу попередніх сторінок. Його елемент керування пагінацією приховує селектор розміру сторінки, якщо `onPageSizeChange` не передано, прибирає дублікати активного `pageSize`, скидає фокус меню під час повторного відкриття, закриває відкриті меню розміру сторінки, якщо їх перериває читання, переводить фокус пагінації, ініційованої з клавіатури, на `TableViewport`, поки активний `busy`/`loading`, і повертає фокус на відповідну кнопку пагінації, щойно надійде запитана сторінка (або на кнопку **Previous page** порожньої сторінки, коли наступна сторінка виявляється порожньою). Вмикайте `refreshing` **лише** тоді, коли автентифікований користувач, права доступу, робочий простір, фільтри, сортування та сторінка залишаються незмінними. Щойно змінюється будь-що з переліченого, очищуйте попередні `data`, `total`, `selectedKeys`, відкриті меню рядків і `loadError`, встановлюйте `loading={true}` та відкидайте запізнілі відповіді від заміщених запитів.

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

`useChart` об'єднує ваші перевизначення зі стандартними параметрами теми Prism (кольори, лінії сітки, підказки, шрифти). Завжди використовуйте його замість передавання сирих параметрів ApexCharts — це забезпечує узгодженість оформлення.

Окрема точка входу `components/chart` не включає діаграми до основного індексу компонентів застосунку. Бібліотека побудови графіків завантажується ліниво. Числові значення висоти резервують місце для графіка під час завантаження; обгортка може стискатися всередині flex/grid-областей. Підказки та легенди успадковують активну тему, включно з користувацькими префіксами CSS-змінних. `prefers-reduced-motion` вимикає анімації, навіть якщо код виклику вмикає їх.

Для операційних часових рядів використовуйте прямі лінії, явні одиниці вимірювання та мітки локального або UTC-часу. `ChartSeries` приймає `Array<number | null>`, `number[][]`, `Array<{ x: string | number; y: number | null }>` та `Array<{ x: string | number; y: [number, number] | null }>` (для інтервалів `rangeBar` і `rangeArea`, тоді як `number[]` верхнього рівня залишається числовим для секторних і кільцевих діаграм). Використовуйте `null` (`y: null`) для пропущених значень; не підставляйте нуль і не з'єднуйте довгі розриви. Надайте доступну назву (`role="img"`, `aria-label`) та табличну альтернативу, коли важливі точні значення. Елементи керування вибором мають бути звичайними кнопками поза межами зображення, доступними з клавіатури. `ChartLegends` переносить довгі підписи.

Підтримувані значення `type`: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (Типу `column` немає — використовуйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="uk" />

Слайди передаються як **дочірні елементи** (а не властивість-масив `slides`):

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
| `autoplayInterval` | `number` (мс) | `4000` |
| `pauseOnHover` | `boolean` | `true` |
| `loop` | `boolean` | `false` |
| `dots` | `boolean` | `false` |
| `arrows` | `boolean` | `true` |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | `0` |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="uk" />

Керуйте станом відкриття та індексу за допомогою `useLightbox`, а потім передайте `getLightboxProps()` у `<Lightbox>` (який приймає масив `slides`). Властивості `controller` немає:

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

Навігація з клавіатури (стрілки, Esc), елементи керування масштабуванням, мініатюри, лічильник, опційні кнопки завантаження/поширення.

### Вибір точки на мапі {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="uk" />

Оберіть точку на локальному шарі GeoJSON, перемістіть мапу або скиньте вибір. Приклад працює з убудованим воркером мапи та власними даними.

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

Додає: контейнер зі співвідношенням сторін через `ratio` (без зсуву макета), резервний вміст у разі помилки (URL у `fallbackSrc` або `ReactNode` у `fallback`), `overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, рендериться навіть під час показу `fallback` або коли `src`/`srcSet` порожні), ліниве завантаження за замовчуванням (вимикається через `disableLazy`) та опційний `placeholder` під час завантаження. (Назва властивості — `ratio`, а не `aspectRatio`.) Оновлення джерела (`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`) збільшують внутрішнє покоління рендерингу, яке синхронно перемонтовує базовий `<img>` та ігнорує застарілі зворотні виклики `onLoad`/`onError` від попередніх запитів, запобігаючи миготінню застарілих пікселів під час швидких переходів `A → B → A`.

Для інтерактивних областей завантаження або зміни аватара чи банера імпортуйте `<ImageAction>` (разом з `Image` та `ImageWithDefault`) з `@omnitron-dev/prism/components/image`:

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

`ImageAction` обгортає `<Image>` в один доступний `ButtonBase` із відцентрованим `CameraIcon` (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`, `aria-controls`/`aria-describedby`/`aria-haspopup`); будь-яку дію видалення розміщуйте як сусідню кнопку, а не вкладайте інтерактивні елементи всередину.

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

Кожен тег має вигляд `{ id, name, slug, postCount, … }`; хмара масштабує теги пропорційно до `postCount`. `variant="list"` натомість рендерить ранжований список. `onTagClick` отримує повний об'єкт тегу.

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
| `heading` | `string` | — | Заголовок сторінки над хлібними крихтами |
| `activeLast` | `boolean` | `false` | Залишити останній елемент клікабельним |
| `backHref` | `string` | — | Показує стрілку «Назад» перед заголовком |
| `action` | `ReactNode` | — | Слот для дії праворуч |
| `linkComponent` | `ElementType` | — | Компонент `Link` маршрутизатора для клієнтської навігації |

Передайте `linkComponent` (наприклад, `Link` із react-router), щоб посилання хлібних крихт залишалися клієнтськими. Задавайте батьківським елементам реальні адреси призначення, а поточну сторінку залишайте без `href`. Поточна сторінка оголошується за допомогою `aria-current="page"`. Посилання «Назад», елементи хлібних крихт та згорнуті посилання переповнення забезпечують мінімальний розмір інтерактивної області `24 × 24` px. Цей сайт містить виправлення Prism, яке зберігає читабельність обох рівнів у активній темі до гідратації.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="uk" />

Випадне меню. Працює в парі з `<IconButton>` або будь-яким тригером:

`<Menu>` керується конфігурацією — передайте `items` (масив `MenuItemDef[]`) і керуйте станом відкриття та прив'язки за допомогою хука `useMenu`. Окремих дочірніх компонентів `<MenuItem>` / `<MenuDivider>` немає:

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

Структура елемента: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`. Також експортується варіант `<ContextMenu>` для контекстних меню (по правому кліку).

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

Компактні картки для навігаційних центрів. `<NavCard>` виконує перехід через `to` + `linkComponent` (не `href`); `icon` має тип `ReactNode`. `<NavCardGrid>` автоматично переносить елементи на основі `minTileWidth` (а не фіксованої кількості `columns`):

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

Конструктор бокової навігації. `<DashboardLayout>` використовує його всередині; ви можете застосовувати його окремо:

Керується властивістю `data` — масивом секцій, кожна з яких має опційний `subheader` та масив `items` (активний стан визначається автоматично з маршрутизатора):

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

Передавайте React-елементи іконок безпосередньо або передавайте рядкові ключі іконок разом із мапою `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (без `render.navIcon` рядкові ключі рендеряться як звичайний текст).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` — це явні варіанти макета.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="uk" />

Індикатор завантаження у верхній частині сторінки — відображається під час переходів між маршрутами. Передавайте йому поточний `pathname` (і за потреби `search`) з маршрутизатора; індикатор завершується, коли ці значення змінюються:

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

Горизонтальний за замовчуванням; передайте `orientation="vertical"` для бокового покрокового індикатора. `StepperActions` + `useStepper` забезпечують логіку кроків «Далі», «Назад» та «Скинути».

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="uk" />

Окремого компонента `<Tab>` немає. Передайте масив `tabs` з об'єктами `{ value, label, content }` або скомпонуйте дочірні елементи `<TabPanel>` — `<Tabs>` побудує панель вкладок із `value` / `label` кожної панелі та відрендерить активну. `onChange` отримує нове значення безпосередньо.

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

Хук `useTabs` керує станом активного значення, коли це потрібно поза компонентом. Перевизначення теми `MuiTab` у Prism застосовують внутрішній контур фокуса клавіатури (`outlineOffset: -4`) для `:focus-visible` / `.Mui-focusVisible`, щоб рамки фокуса не обрізалися всередині прокручуваних смуг вкладок (`.MuiTabs-scroller`) з обох країв без зміни області натискання.

Некеровані вкладки обирають увімкнений елемент. Якщо всі елементи вимкнені, активної панелі немає. Керовані вкладки, у яких `value` відсутній або вимкнений, також залишають усі вбудовані панелі неактивними. Для попереднього перегляду лише для читання або подання, що очікує гідратації, зберігайте вибір у керованому стані `value` та `onChange`, рендерячи початковий вміст поза вимкненою смугою вкладок (або через зовнішній `panelId`); увімкнення вкладок тоді активує цей вибір. Передайте `panelId` у `TabItem`, щоб пов'язати вкладку із зовнішньою панеллю, коли `content` опущено, та встановіть `compactBelow` (`Breakpoint | number`), щоб вимірювати flex-слот смуги вкладок (без урахування `action`) через `ResizeObserver` і перемикатися на `NativeSelect` нижче порога — із коректним перенесенням фокуса при зміні режиму, збереженням вибору без виклику `onChange` та зміною ролей панелей на `role="region"` (вкладки з можливістю закриття залишаються вкладками на будь-якій ширині).

Щоб окремі вкладки можна було закривати, установіть `closable: true` на кожному елементі та надайте `onClose(value)`. Іконка закриття є частиною цієї вкладки, а клавіша **Delete** надсилає запит на закриття, коли вкладка у фокусі. Натискання кнопки закриття не вибирає неактивну вкладку. `closeDisabled` тимчасово вимикає закриття, залишаючи вибір доступним; `closeLabel` надає локалізовану доступну назву. Ті самі параметри працюють і для дочірніх елементів `TabPanel`. Закриття — це запит: код виклику відповідає за підтвердження та видалення, а також за вибір у керованому режимі. Після видалення фокус переходить на наступну доступну вкладку або на попередню при закритті останньої. Коли видалено всі вкладки, код виклику має перевести фокус на елемент створення нової вкладки або на іншу логічну наступну дію. За замовчуванням вкладки не закриваються.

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

Обгорніть вміст у `<ScrollSpyProvider>`, позначте кожну відстежувану область за допомогою `<ScrollSpySection id="…">` та зчитуйте поточну видиму секцію з хука `useScrollSpy()` (`activeId`) для керування власною навігацією. Універсального навігаційного віджета `<ScrollSpy items={…}>` немає:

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

(Це скидає прокручування під час навігації, а не плаваюча кнопка «Вгору». Для неї дивіться хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="uk" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кросбраузерна стилізація нативного прокручування. Для точного вказівника повзунок прозорий у стані спокою та з'являється при наведенні на контейнер або при фокусі клавіатури всередині нього. Зміна видимості не впливає на розмір області прокручування. Сенсорне введення та режим примусових кольорів зберігають видимість нативних елементів керування.

`autoHide` за замовчуванням дорівнює `true`; встановіть `autoHide={false}` для постійного відображення повзунка. `hideScrollbar` усе одно явно приховує смугу, зберігаючи прокручування. Спільний базовий CSS забезпечує таку саму поведінку для вкладених областей із переповненням.

## Введення даних та форми {#input--form}

### `Field` (простір імен: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="uk" />

`Field` — це **простір імен** інпут-компонентів, інтегрованих із
react-hook-form: ви використовуєте `<Field.Text>`, `<Field.Select>`,
`<Field.Number>` тощо, а не один поліморфний елемент `<Field>`. Кожне поле
зчитує дані з навколишнього `FormProvider` із react-hook-form за допомогою `name`:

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

Серед доступних компонентів — `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` та інші.

Кожне текстове поле розширює пропси MUI `TextField`, а також додає:

| Проп | Тип | Примітки |
| ---- | ---- | -------- |
| `name` | `string` | Зіставляється з полем react-hook-form (обов'язково) |
| `rules` | `RegisterOptions` | Правила валідації react-hook-form для окремого поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Успадковано від MUI `TextField` |

Коли ви обгортаєте форму в [`<SchemaProvider>`](./forms.md), повідомлення
схеми Zod передаються в поля (з урахуванням i18n); `rules` перевизначає
їх на рівні окремого поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="uk" />

Невеликий чип статусу або категорії (не HTML-тег форми `<label>`).
Використовуйте `color` + `variant` для індикаторів статусу; `StatusLabel` і
`BooleanLabel` є готовими пресетами:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Ізольована точка входу — `@omnitron-dev/prism/components/label`. Доступні
варіанти: `soft` (за замовчуванням), `filled`, `outlined` та `inverted`.
Кольорові `soft`-мітки вимірюють контрастність відносно свого напівпрозорого
заповнення, накладеного на поверхню paper теми, а не лише відносно самого
кольору paper. Вони обирають тон із контрастністю щонайменше 4.5:1 для дрібного
тексту, за потреби використовуючи розширену тональну шкалу Prism. Це також
охоплює пресети з інвертованими тональними ролями темної теми. Мітки
`inverted` використовують для порівняння свою білу поверхню.

Кольори залишаються прив'язаними до CSS-змінних теми та користувацького
префікса. Звичайні палітри MUI без придатного тону або брендові кольори, які
може обчислити лише браузер, повертаються до семантичного кольору тексту.
Проп `sx` може перевизначати відображення; змінюючи колір поверхні або
тексту, перевіряйте отриману контрастність. Зазначайте текстовий статус поряд
із кольором та використовуйте читабельні розміри шрифту всередині масштабованих
візуалізацій.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="uk" />

Поле пошуку з відкладеним оновленням (debounce) та кнопкою очищення:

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

Коли `debounce > 0`, `onChange` спрацьовує через зазначену кількість
мілісекунд після того, як користувач припиняє введення (отримує необроблений
рядок) — це позбавляє необхідності підключати `useDebounce` у кожному місці
виклику. Кнопка очищення вбудована. `aria-label` називає поле незалежно від
його плейсхолдера; `clearTooltip` задає підказку для кнопки очищення.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="uk" />

`<DateRangePicker>` — це діалогове вікно, кероване хуком
`useDateRangePicker`: розгорніть повернуте хуком значення на компонент
(дати мають формат значень Day.js):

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

`variant` набуває значення `'input'` (за замовчуванням) або `'calendar'`;
передайте `translations` для локалізації діалогу (включно з `loading`,
`loadError` і `retry` для бандла `@mui/x-date-pickers`, що завантажується на
вимогу під час першого відкриття діалогу — клавіша Escape і кнопка скасування
залишаються активними під час завантаження, застосування очікує завантаження й
валідації полів, а помилка завантаження показує банер із `role="alert"` та
кнопкою повтору). Також експортується `<DateRangeInput>` (вбудована форма з
двох полів, яка відкриває діалог за натискання Enter або Space і синхронізує
зовнішні оновлення `startDate`/`endDate` навіть під час завантаження).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="uk" />

Для введення тривалості (TTL, тайм-аути). Значення задається як тривалість
**у секундах** (`null` = постійно/безстроково):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` отримує `number | null` (секунди). Передайте `labels` для
локалізації назв одиниць виміру.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="uk" />

Випадний список країн за ISO 3166 із прапорами та пошуком. Він **не містить
вбудованих ресурсів** — споживач передає список `options` (і за потреби
функцію `getFlagSrc`); Prism не додає до бандла дані про країни:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значення та подія зміни передають дволітерний код ISO 3166-1 alpha-2 у
нижньому регістрі.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="uk" />

Редактор форматованого тексту на основі TipTap і компонент лише для читання.
Проп `toolbar` приймає **пресет** (`'full' | 'standard' | 'compact' |
'minimal' | 'chat' | 'inline'`) або явну конфігурацію `{ items: [...] }` —
не просто масив:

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

Зміни передаються синхронно під час транзакції редактора; затримуйте
(debounce) ресурсомістке збереження або попередній перегляд на стороні хоста, а
не в основній чернетці. Вимкнені елементи панелі інструментів передають
`disabled` безпосередньо в `ButtonBase`, тому недоступні команди пропускаються
під час навігації клавішею Tab і не можуть бути активовані; `useToolbarState`
оцінює `canUndo` і `canRedo` незалежно, щоб порожній стек скасування ніколи не
блокував повтор.

Для зменшення розміру бандлів на маршрутах, де не потрібне підсвічування
синтаксису чи редагування:

- Імпортуйте `Editor` з `@omnitron-dev/prism/components/editor/plain`, щоб
  отримати ті самі пресети панелі інструментів і звичайні редаговані блоки
  коду (зі збереженням атрибута мови блоку коду) без додавання до бандла
  граматик lowlight і вибору мови.
- Імпортуйте `TipTapRenderer` та `registerTipTapNode` з
  `@omnitron-dev/prism/components/tiptap-renderer` для відображення лише для
  читання без підтягування залежностей редактора.

Формат зберігання — JSON-документ TipTap: він переносимий між режимами
редагування та перегляду, індексується для повнотекстового пошуку й безпечніший
за сирий HTML. (Експортований рендерер має назву `TipTapRenderer` — зверніть
увагу на велику літеру T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="uk" />

Використовуйте окрему точку входу для відображення збережених документів
TipTap, Markdown або HTML. Імпортуйте таблицю стилів один раз у точці входу
застосунку, якщо контент містить підсвічений код. Рендерер обирає формат
відповідно до отриманого вмісту.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Пропси: `content`, `compact`, `className`, `sx`, `markdownComponents` і
`routerLinkComponent` (передайте `Link` із підтримкою маршрутизатора, щоб
внутрішні посилання працювали на стороні клієнта).

Для рендерингу Markdown і санітизованого HTML без граматик підсвічування
синтаксису імпортуйте `MarkdownView` (разом із `MarkdownProps`) з
`@omnitron-dev/prism/components/markdown-view` — він виконує конвеєр
`rehypeRaw` → `rehypeSanitize` → користувацькі `rehypePlugins`, підтримує
`embeddedMedia="text"` і необов'язковий проп `math` (ліниве завантаження KaTeX
разом із `@omnitron-dev/prism/components/research/styles.css` для `$...$`,
`$$...$$`, `\(...\)`, `\[...\]` і блоків коду з мовами `math`/`latex`/`tex`,
водночас захищаючи грошові значення на кшталт `\$5` і копіюючи чистий TeX у
буфер обміну), але не включає `rehype-highlight` (`Markdown` у
`content-renderer` обгортає `MarkdownView` підсвічуванням синтаксису та
використовує той самий проп `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="uk" />

Палітра команд у стилі `Cmd+K`. Вона самостійно керує станом відкриття через
`triggerKey` (за замовчуванням `'k'` + мета-клавіша платформи) — достатньо
передати `actions`:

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
shortcut?, onSelect }`. Підтримується нечіткий пошук за `title` і `keywords`,
навігація стрілками + Enter, а також закриття клавішею Esc. Передайте `open` /
`onOpenChange` для керованого режиму.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="uk" />

Панель фільтрів над адміністративними таблицями — типи фільтрів `search`,
`select`, `multi-select`, `date-range`, `boolean`, `number-range`. Стан
централізований: оголосіть `filters` (масив `FilterConfig[]`), зберігайте
єдиний об'єкт `values` і оновлюйте його через один `onChange`:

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

Кожен фільтр має вигляд `{ key, type, label, options?, … }`. Модуль також
експортує `AdminDataTable`, `StatusChip` і `AmountCell` для адміністративних
таблиць (або імпортуйте лише `AdminDataTable` з
`@omnitron-dev/prism/components/admin-filters/admin-data-table` і лише
`StatusChip` з `@omnitron-dev/prism/components/admin-filters/status-chip`, щоб
не включати всю панель фільтрів і набір іконок до чанка маршруту). Передайте
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) у
`AdminDataTable` для локалізації прапорців вибору рядків і сповіщень про
вибір. (Експорту `<AdminFilters>` та вбудованого збереження вигляду немає.)
Елементи керування переносяться в межах доступної ширини. Фільтр `search`
розтягується, щоб зайняти вільний простір; елементи `select` і діапазонів
стискаються, щоб уникнути переповнення. Використовуйте одне поле пошуку з
відкладеним оновленням (debounce) на панель — відкладені правки прив'язані до
свого `searchKey`, тому перемикання полів пошуку, отримання зовнішніх
оновлень `values` або виклик скидання негайно скасовують застарілі відкладені
зміни, підтверджені відправлення не затирають новіші натискання клавіш, а
спрацювання об'єднує актуальні значення інших фільтрів без перезапуску таймера
debounce під час сторонніх перемальовувань фільтрів.

Діапазони дат зберігають `<key>From` і `<key>To`; числові діапазони
зберігають `<key>Min` і `<key>Max`. Оновлення діапазону дат надсилає обидві
межі в одному виклику `onChange`, зберігаючи значення інших фільтрів.
Передайте `dateRangeTranslations` і `dateRangePickerTranslations` до
`<FilterToolbar>`, щоб локалізувати поля `date-range` та спливні календарі;
окремий `placeholder` в записі `date-range` перевизначає спільний плейсхолдер
діапазону дат. Частковий діапазон, зокрема з числовим нулем, вважається
активним і може бути скинутий. `onReset` дає змогу хосту відновити власні
значення за замовчуванням.

## Розмітка та утиліти {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="uk" />

Бічна панель — зліва, справа, зверху або знизу:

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

Використовуйте `width` для прив'язки зліва або справа і `height` для прив'язки зверху або знизу
(попередньо встановленої властивості `size` немає). Варіанти через властивість `variant`:
- `temporary` (типово) — накладається поверх контенту, закривається при кліку по підкладці
- `persistent` — зсуває контент
- `permanent` — завжди видима

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="uk" />

Обгортка контенту з вертикальним стеком (узгоджений `gap` між секціями,
опційний `fill`). Вона **не** рендерить заголовок або навігаційний ланцюжок
— скомпонуйте `<Breadcrumbs>` + заголовок над нею або використайте
розмітку. Для навігаційного ланцюжка використовуйте окремий компонент
`<Breadcrumbs>` (вище):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="uk" />

Використовуйте `DocSidebar` для сторінок і `DocSectionNav` для заголовків у межах поточної
сторінки. Надайте кожній сторінці стабільний ідентифікатор і `href`, щоб її можна було відкрити в іншій вкладці.
Передайте ідентифікатор поточної сторінки в `activeId`. Для розділу, який лише групує теми,
вкажіть `children` і опустіть `href`.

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

#### Відновлення поточної сторінки до активації {#sidebar-position}

У статичній розмітці Lumen `DocSidebar` автоматично реєструє ініціалізатор для
поточної сторінки. Власний індекс може використовувати ту саму поведінку.
Розмістіть його кореневий елемент **всередині** прокручуваного `nav` або `aside`. Використовуйте стабільний
заголовок та ідентифікатор першого елемента на сервері й клієнті.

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

Lumen збирає один ініціалізатор на документ. Він враховує фокус клавіатури,
фрагментні цілі в бічній панелі та ручне прокручування читачем. Серверний
хук повертає порожній об'єкт без рендерера-збирача або коли
функцію вимкнено. Якщо скрипти вимкнено, поточне посилання залишається позначеним і придатним для використання.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="uk" />

Компонент `<Accordion>` керується конфігурацією — передайте масив `items` (дочірнього
`<Accordion.Item>` немає). Типово відкривається лише одна панель; передайте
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
детерміновані `id` на основі `useId()` та `aria-controls` на `AccordionSummary`,
зберігаючи будь-який зовнішній `id` для прямих посилань незмінним під час SSR та гідратації.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="uk" />

Модуль `animate` експортує `AnimateBorder` — `Box` з
анімованою градієнтною рамкою — та `MotionLazy`, провайдер, який
ліниво завантажує можливості framer-motion (загальної
обгортки появи `<Animate type="fade-up">` немає):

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

Вбудовує SVG і застосовує колір через CSS-маску (типово
використовує `currentColor` — передайте будь-який CSS-колір, наприклад токен
теми через `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Дає змогу тонувати іконки без експортування копій для кожного кольору.

### Панель налаштувань — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="uk" />

Вбудована в застосунок панель налаштувань (режим теми, розмітка, колірна схема).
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
з `@omnitron-dev/prism/state`) — із записом у localStorage. Передайте `labels`
у `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`), щоб локалізувати заголовок
панелі (прив'язаний до `aria-labelledby` контейнера paper), елементи керування панеллю та назви режимів теми.

### Журнал змін — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="uk" />

Рендерить стрічку змін (єдиного компонента `<Changelog>`
немає — скомпонуйте `<ChangelogTimeline>` із
дочірніх елементів `<ChangelogEntry>`):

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

- **Керування фокусом** — `useFocusTrap` у модальних вікнах та висувних панелях,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) при закритті.
- **Навігація з клавіатури** — повноцінна для меню, вкладок,
  покрокових індикаторів, палітри команд, лайтбокса.
- **Ролі ARIA** — коректні атрибути `role` / `aria-*`.
- **Текст для екранних дикторів** — стильовий хелпер `srOnly`, `SkipLink` та
  `announceToScreenReader` (`@omnitron-dev/prism/core`) для кнопок лише з іконками
  й індикаторів стану.
- **Зменшений рух** — анімації враховують `prefers-reduced-motion`.

Кнопки, поля введення та селекти успадковують базову доступність
MUI v9, яка з коробки відповідає стандарту WCAG 2.1 AA.

## Посилання `ref` (React 19) {#refs-react-19}

Кожен компонент prism надає доступ до свого базового DOM-елемента через
стандартну властивість `ref`. React 19 передає `ref` безпосередньо через props
— проміжної **обгортки `forwardRef` немає**,
і споживачам також не потрібно використовувати `React.forwardRef`.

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

Компоненти, які надають імперативний хендл, додають тип хендла
через поле `ref?: Ref<HandleType>` в інтерфейсі своїх props
— ідентична зручність виклику, без зайвого шаблону `useImperativeHandle`
на боці споживача.

## Властивості слотів MUI v9 (`slotProps`) {#mui-v9-slot-props}

Для компонентів зі слотами (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) prism реекспортує API `slotProps` з MUI v9.
Застарілі форми `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
все ще працюють для зворотної сумісності, але виводять попередження про застарілість
у режимі розробки MUI v9 — переходьте на `slotProps={{ input: { … } }}`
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

Використовуйте barrel-модуль компонентів для наведених нижче елементів керування. В [індексі пакетів](../../reference/api-index.mdx) перелічено окремі точки входу для більших функцій, як-от карта та редактор досліджень.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Також експортується {#also-exported}

Ці компоненти експортуються з `@omnitron-dev/prism/components`, але не мали
окремого розділу тут. Вони наведені з їхніми реальними сигнатурами замість вигаданих прикладів — бракувало
саме згадки про їхнє існування.

### Списки та розмітка {#lists-and-layout}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ----------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Віконний список поверх `@tanstack/react-virtual`. Вимірює рядки під час монтування, тому **змінні висоти працюють**, а рядок може розгортатися без порушення прокрутки. Зберігайте стабільну функцію `getKey` і передавайте новий масив `items` при зміні порядку, щоб кешовані вимірювання рядків зберігалися під час прокручування та непов'язаних повторних рендерів батьківського компонента. Задавайте `maxHeight`, коли батьківський елемент не обмежений по висоті, наприклад усередині Dialog (застосовує `contain: 'content'` замість `'strict'`, щоб області перегляду з автоматичною висотою залишалися видимими). `onEndReached` вимірює реальну відстань прокручування відносно `loadMoreThreshold` і спрацьовує один раз за кожне досягнення порогу (і знову, якщо дописаний хвіст залишається в межах діапазону) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Обгортає кожен прямий дочірній елемент у клітинку сітки |
| `ContentRoot` | стилізований `div` | Типографічний контейнер, у який рендерер контенту виводить вміст |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навігація документом](#doclayout) з опційною компактною панеллю |

### Контент {#content}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ----------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (у `@omnitron-dev/prism/components` і `content-renderer`) додає підсвічування синтаксису; `MarkdownView` експортується **лише** з `@omnitron-dev/prism/components/markdown-view` (не з `@omnitron-dev/prism/components`) і рендерить очищений Markdown + HTML без граматик підсвічування; обидва приймають `math` для лінивого завантаження KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Один емодзі з набору без завантаження повного набору даних палітри вибору (окремий підшлях `@omnitron-dev/prism/components/emoji`; стан помилки SVG Twemoji залишається ізольованим для кожного гліфа `native`) |
| `FlagIcon` | `{ code, … }` | Прапор країни, як використовується у `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, який переходить на резервну іконку, коли джерело не завантажується |

### Зворотний зв'язок та накладання {#feedback-and-overlays}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ----------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Сповіщення всередині потоку контенту, а не на краю сторінки. Щодо помилок форм див. правила у [Формах](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для поверхонь, над якими немає `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Спливаюче вікно, для якого створено `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Накладені аватари з лічильником переповнення |

### Діаграми {#charts}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ----------- |
| `ChartLegends` | `{ … }` | Рядки легенди, які можна використовувати окремо від діаграми |
| `ChartLoading` | `{ sx, className, type }` | Скелетон у формі діаграми |

### Внутрішні компоненти навігації {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` та `NavSectionMini`
утворюють API навігації й описані вище. Частини, з яких вони зібрані — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — експортуються для того,
щоб проєкт міг побудувати формат навігації, який не покривають чотири пресети.
Звертайтеся до них лише в такому разі; пресети забезпечують поведінку доступності.

### В інших розділах {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` і `MapCoverageLayer` мають власну
сторінку: [Карти](./maps.md). Поля введення `Field.*` описані у розділі [Форми](./forms.md).

## Дослідницькі документи {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="uk" />

`@omnitron-dev/prism/components/research` додає шлях перетворення Markdown → типізований документ → React зі збереженням вихідного коду (а також експортує автономний компонент `ResearchDiagram` із підтримкою `embeddedMedia?: 'inline' | 'text'`, щоб допускати суто текстові блок-схеми до завантаження Mermaid, водночас залишаючи рушії, відмінні від Mermaid, у вигляді блоків вихідного коду). Імпортуйте `@omnitron-dev/prism/components/research/styles.css` один раз. Модуль підтримує GFM, стабільні Unicode-якорі заголовків, застереження, вкладки, KaTeX і суворі діаграми Mermaid. `parseResearchMarkdown(source, documentId)` повертає дерево документа, структуру заголовків і діагностику; атрибути вузлів зберігають позиції у вихідному тексті.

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

Використовуйте `$...$` / `$$...$$` для математичних формул, блок коду `mermaid` для діаграм і блок коду `prism` із вмістом `{"type":"quantity","version":1,"props":{"value":3}}` для зареєстрованого віджета. `:::note`, `:::warning` та `:::tabs` із вкладеними `:::tab{label="..."}` використовують синтаксис директив. Користувацькі віджети — це звичайні React-компоненти, якими володіє хост, із явною версійованою валідацією властивостей. Вихідний текст не може імпортувати JavaScript, реєструвати компоненти чи надавати доступ. Реєстри належать кожному окремому документу, а не глобальному стану процесу. `TipTapRenderer` також надає `nodeRenderers` та `inheritRegisteredNodes`; наявні глобальні реєстрації підтримуються за замовчуванням, тоді як `ResearchDocument` вимикає успадкування.

Сирий HTML і непідтримувані конструкції залишаються інертними та супроводжуються діагностикою вихідного коду. Непідтримувані рушії діаграм зберігають свій вихідний код; Pintora не інтерпретується як Mermaid. TeX виконується з вимкненим режимом довіри та обмеженнями на розгортання макросів і розмір. Вихідний код Mermaid не може змінювати конфігурацію рендерера; відрендерений SVG проходить санітизацію та відображається як ізольоване SVG-зображення, зберігаючи стилі макета без вставлення контрольованого документом CSS на сторінку. Активні елементи та посилання видаляються; межа браузерного зображення блокує виконання скриптів і завантаження зовнішніх ресурсів. Зміни теми виконуються послідовно. Діаграми центруються до своєї природної ширини та стискаються до 75% на вузьких екранах перед увімкненням горизонтальної прокрутки; користувацькі рендерери можуть повторно використовувати `diagramMediaStyle(viewBox, fit)` та `useDiagramFontRevision(fontFamily)` з `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"` під час рендерингу вмісту, що використовує явні якорі заголовків `{#id}`, фрагментні посилання з просторами імен і виноски у стилі Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вкладені виноски з додатковими двокрапками, буквальні непарні відкривальні маркери, неушкоджені блоки коду всередині коду/формул/сирого HTML та виноски безпосередньо після завершеного HTML-коментаря або простого парного `<div>`). Для рендерингу недовірених або приватних повідомлень `Markdown` з `@omnitron-dev/prism/components/content-renderer` та `MarkdownView` з `@omnitron-dev/prism/components/markdown-view` підтримують `embeddedMedia="text"`, щоб відображати описи зображень, залишаючи звичайні посилання клікабельними. Обмеження на вихідний текст, AST, блоки й ребра обмежують прийняті вхідні дані, **а не час виконання**: Mermaid працює в головному потоці браузера. Віджети, якими володіє хост, повинні самостійно дотримуватися політик доступності, ресурсів, мережі та дозволів хоста. Цей рендерер забезпечує лише відображення, а не перевірку доведень або предметно-орієнтовану семантику доведень. Хост відповідає за незмінну ідентичність ревізії, перевірку дайджесту, авторизацію та публікацію. Невідомі або збійні блоки зберігають вихідний код замість того, щоб маскуватися під успішну перевірку.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="uk" />

Блоковий науковий редактор на основі Tiptap/ProseMirror із тим самим контрактом
Markdown, формул, діаграм і віджетів, що й у `ResearchDocument`.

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

`initialSource` навмисно є лише початковим значенням, а не контрольованим рядком на
кожне натискання клавіші. Замінюйте React `key` під час завантаження іншої редакції або
явного узгодження конфлікту. `onChange` отримує синхронний незмінний знімок
`ResearchSnapshot` (`format`, `blocks`, `getSource()`); операція збереження не
чекає на відкладене оновлення. Зберігайте повернений Markdown, а не внутрішній
JSON ProseMirror. Хост володіє ревізіями, авторизацією, запитами на збереження,
конфліктами та спільною роботою.

| Властивість | Призначення |
| ----------- | ----------- |
| `initialSource` | Початковий Markdown. Оригінальний вихідний код зберігається для незмінених блоків. |
| `onChange` | Знімок транзакції; зберігайте останній знімок у ref, щоб уникнути повторного рендерингу всього застосунку. |
| `ref` | `getSnapshot()`, `focus()` та `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Блокує як елементи керування, так і редаговану поверхню. |
| `maxSourceLength` | Обмеження довжини вихідного коду в кодових одиницях UTF-16, обмежене глобальним лімітом парсера дослідницьких документів. |
| `labels`, `previewLabels` | Елементи керування редактора та спільні підписи наукового попереднього перегляду. |
| `widgets` | Явний, ізольований областю видимості реєстр `ResearchWidgets`. |
| `insertions` | Додаткові рецепти блоків `{ id, label, source, keywords? }`, які надає хост. |
| `blockControls` | Показувати одну контекстну бічну панель блоків (за замовчуванням `true`). Клавіатурні команди залишаються доступними, коли панель прихована. |
| `className`, `sx` | Налаштування оформлення, сумісне з темою. |

Введіть `/` у порожньому абзаці, щоб відкрити палітру вставлення. Заголовки, списки,
списки завдань, код, рядкові рівняння та звичайні таблиці GFM мають редаговану структуру.
Блокові рівняння, діаграми, зареєстровані віджети та непідтримуваний синтаксис зберігають
вихідний код як атомарні блоки з науковим попереднім переглядом і діалогом вихідного коду.
Контекстна бічна панель пропонує вставлення та меню блока біля наведеного або вибраного
блока. Перетягніть ручку захоплення, щоб змінити порядок; на сенсорних пристроях використовуйте меню.
Ctrl/Command + Alt + Up/Down переміщує поточний блок без вказівника. Усі три способи використовують
спільні транзакції ProseMirror на основі ідентифікаторів, відхиляють застарілі ідентифікатори та зберігають
курсор усередині переміщеного абзацу. Кожна окрема блокова операція є
незалежним кроком скасування, відокремленим від сусіднього введення тексту. Підписи `blockMenu` та `dragBlock`
можна локалізувати. Для всього документа монтується лише одна бічна панель; науковий
вміст не копіюється до другого редагованого дерева DOM. Редагування всього документа та
вихідного коду блока є явними операціями. Перемикання в режим `readOnly` закриває відкриті
діалоги редагування та блокує команди транзакцій. Непідтримувані об'єднання комірок таблиць і
операції, що перевищують бюджет, відхиляються,
а не мовчки спрощуються чи обрізаються; якщо фільтр ProseMirror відхиляє транзакцію редагування документа,
вихідного коду блока чи посилання, редактор генерує `source_rejected` і
залишає діалог відкритим зі збереженим введенням користувача.

Неторкнуті блоки зберігають початкові закінчення рядків і синтаксис. Відредаговані підтримувані
блоки серіалізуються з екрануванням Markdown. Це **не** гарантує побайтового
збереження після кожного редагування: передавання через буфер обміну HTML може канонізувати
звичайний Markdown. Атоми формул, непрозорий науковий вихідний код і підтримуване
форматування зберігаються. Посилання в стилі виносок, вирівняні таблиці та невідомі
конструкції залишаються блоками вихідного коду, а не деструктивно апроксимуються.
Сесійні ідентифікатори блоків не є стабільними ідентифікаторами публікації чи цитування; зберігайте незмінну
ідентичність редакції та локатори вихідного коду в моделі застосунку.

Наукові попередні перегляди активуються поблизу видимої області екрана. React не виконує повторний рендеринг
батьківського документа для кожної транзакції; серіалізація незмінених блоків
кешується за незмінним вузлом ProseMirror. Серіалізація та структурна валідація
все одно мають витрати, пропорційні розміру документа, а React-подання вузлів також мають свою
вартість. Вимірюйте затримку введення в браузері окремо від парсингу чи серіалізації;
жодних гарантій щодо редагування за сталий час або довільного розміру документа не надається.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="uk" />

Налаштовувана поверхня React Flow для типізованих відношень знань. Модель
даних не залежить від координат вузлів React Flow. Відношення є вузлом першого
класу з упорядкованими іменованими вхідними та вихідними входженнями; воно не зводиться до
непов'язаних попарних ребер.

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

Компонент не сертифікує відношення. Хост визначає, чи воно
позначає цитування, гіпотезу, виведення або інше відношення. Повторювані
учасники в різних ролях зберігаються, а цикли дозволені. Валідація вхідних даних
відхиляє дублікати ідентифікаторів і висячі посилання. Ідентифікатори сутностей і
відношень мають незалежні простори імен.

| Властивість | Призначення |
| ----------- | ----------- |
| `data` | `KnowledgeGraphData` із сутностями та відношеннями. |
| `visibleBudget` | Максимальна кількість видимих вузлів сутностей + відношень; за замовчуванням 300. |
| `labels` | Локалізовані елементи керування, інструкції та діагностика. |
| `onSelect` | Вибір сутності або відношення, включно зі скиданням вибору. |
| `layout` | Надані хостом координати для `KnowledgeProjection`. |
| `onLayoutChange` | Візуальні координати після перетягування; це не семантична мутація графа. |
| `renderDetails` | Інспектор хоста для вибраного об'єкта. |
| `height` | Висота мапи, за замовчуванням 560px. |
| `edgeLabelGap` | Мінімальний проміжок у просторі полотна між виміряними мітками ролей і вузлами; за замовчуванням 8. |
| `edgeLabelMaxWidth` | Максимальна ширина мітки до перенесення рядків в одиницях полотна; за замовчуванням 240. |
| `className`, `sx` | Стилізація та інтеграція з темою. |

Індекс із пошуком і мапа мають спільний стан вибору. Кнопка розгортання відкриває доступну повноекранну робочу область, діалог якої отримує своє доступне ім'я з видимого заголовка графа (`aria-labelledby`), зберігаючи вибір і розташування; натискання Escape або кнопки згортання закриває діалог і повертає фокус клавіатури на кнопку розгортання (`labels.title`, `labels.expand` та `labels.collapse` локалізують ці елементи керування). Доступні з клавіатури елементи керування
індексом і подання у вигляді списку слугують альтернативою просторовій навігації. Обмежений
окіл допускає відношення лише разом з усіма його кінцевими точками. Інтерфейс
явно повідомляє про пропущені відношення. Великий граф починається з індексу, з
якого користувач обирає окіл; відсутнє ребро в цьому поданні не
означає відсутність зв'язку. Передавайте лише авторизовані дані: цей бюджет відображення
не є контролем доступу, обмеженням зберігання чи заміною серверної
пагінації. Стандартна сітка є детермінованим початковим розташуванням, а не причинно-наслідковим
упорядкуванням. Використовуйте `entityNodeId` та `relationNodeId` під час передавання координат.

Мітки ролей використовують спільний вимірюваний шар розміщення. Кожне впорядковане входження зберігає
свій повний текст та ідентичність, включно з повторюваними учасниками. Prism вимірює
відрендерений прямокутник мітки, переносить довгі назви ролей і розташовує блоки так, щоб вони не перекривали інші мітки та
вузли. Зміщені мітки мають пунктирну лінію-виноску до середини власного шляху. Розміщення
є детермінованим для виміряної геометрії; воно не претендує на
глобально мінімальне компонування та не кодує семантичний пріоритет через позицію.

Компонент переобчислює розміщення, коли змінюються шляхи, текст, шрифти або розміри вузлів.
Панорамування та масштабування трансформують ту саму світову геометрію. Елемент керування вписуванням у вікно враховує
мітки поза межами вузлів; подальші редагування зберігають поточну область перегляду користувача.
Усі допущені ребра залишаються змонтованими, щоб відсікання за областю перегляду не могло непомітно відкинути
ролі або змінити їхнє розміщення. `visibleBudget` все одно обмежує допущену
проєкцію інцидентності. Виберіть лінію, щоб оглянути її відношення та повний
упорядкований список портів; індекс із пошуком залишається клавіатурною альтернативою. Використовуйте
`useKnowledgeNavigation` з `@omnitron-dev/prism/components/knowledge-graph`
для керування вкладеною навігацією околом (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) зі збереженням фокуса.

### Вибір рушіїв та межі застосування {#engine-choices-and-scope}

Науковий редактор розширює наявний стек Tiptap/ProseMirror, що дає змогу уникнути другої несумісної моделі документа. BlockNote надає готовий блоковий інтерфейс на базі ProseMirror; Lexical пропонує іншу модель стану редактора та систему плагінів; Slate/Plate, Milkdown, Editor.js і Quill мають інші контракти інтеграції. Жоден із них не є автоматично швидшим для цього навантаження. Обраний підхід об'єднує дизайн MUI, яким керує хост-застосунок, збереження Markdown і науковий рендеринг у межах єдиного контракту Prism. [Рекомендації з продуктивності](https://tiptap.dev/docs/guides/performance) Tiptap лягли в основу підписок на транзакції та ізольованого рендерингу React.

Для інтерактивних діаграм зв'язків із можливістю інспектування використовується React Flow. Його [рекомендації з продуктивності](https://reactflow.dev/learn/advanced-use/performance) визначають стабільні компоненти вузлів, мемоїзовані проєкції та обмежені представлення. Рендерери на Canvas або WebGL, як-от Cytoscape чи Sigma, залишаються можливими рішеннями на рівні хост-застосунку для агрегованих оглядів після вимірювання реального масштабу. Поточний компонент не є необмеженим полотном на мільйон вузлів або рушієм семантичного виведення. Обидва компоненти підтримують мітки, дані, політики та реєстри розширень, якими керує застосунок; жоден із них не вимагає конкретного предметного бекенду.

Дослідницький редактор Prism — це незалежно реалізований інтерфейс на відкритому ядрі Tiptap/ProseMirror. Він не містить платного шаблону Tiptap Notion. Блоковий стиль взаємодії не є форматом зберігання або моделлю доведення. Спільна робота в реальному часі, постійні ідентифікатори блоків, офлайн-чернетки, предметно-орієнтовані семантичні команди та перевірка доведень потребують явних протоколів хост-застосунку і не забезпечуються самими елементами керування блоками. Набір браузерних приймальних тестів охоплює реальне перетягування, переміщення з клавіатури, вузькі темні макети, доступність і точні серіалізовані знімки вихідного коду. Окремий тестовий приклад введення тексту в документі з 2000 блоків фіксує час від beforeinput до кадру анімації; це локальні діагностичні вимірювання, а не польові метрики INP чи заявка на найшвидший редактор.

### Додаткові експортовані компоненти {#additional-exported-components}

| Компонент / хелпер | Точка входу | Призначення |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Селектор емодзі з пошуком (набір даних ~80 kB gz; імпортуйте через його підшлях, щоб обмежити його конкретним маршрутом) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Рендерер одного гліфа емодзі без каталогу пошуку селектора |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Очищений рендерер Markdown + HTML без граматик підсвічування синтаксису (підтримує `math` для відкладеного KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Зображення зі збереженням співвідношення сторін і доступні кнопки дій для аватара/банера (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Ізольовані поля форм для завантаження файлів без засобів вибору дати/часу чи бандлів редактора |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Повторно використовувані стилі мобільного нижнього аркуша нижче `sm` для `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Опційний стильовий хелпер для чипів, що переносить довгі мітки без пробілів, не стискаючи іконки та кнопки видалення |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Автономний блок діаграми Mermaid зі списком дозволених текстових блок-схем `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Розташування міток карти за пріоритетом без перекриття навколо елементів керування MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Структуроване відображення TipTap лише для читання без залежностей редактора |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Доступна таблиця числового порівняння зі спільним діапазоном і різними SVG-фігурами |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Доступна панель пагінації з непрозорим курсором (`first`, `previous`, `next`, `pending`, `labels`, `status`) і збереженням фокусу |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Серверно-нейтральні хелпери точного форматування десяткових чисел і сум монет (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Серверно-нейтральна фабрика монітора оновлень без React чи MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Горизонтальна стрічка елементів із CSS scroll-snap, адаптивним `itemWidth` і стрілками прокручування, чутливими до наведення |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Локалізований чип статусу зворотного відліку, що переходить через стани `later` → `soon` → `urgent` → `overdue`, з підказкою `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Згортаний слот розміщення `tile`/`banner`/`compact` зі станом завантаження, що зберігає макет |
| `useAccordion` | `@omnitron-dev/prism/components` | Хелпер стану для керованого й некерованого акордеона |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Імперативний тригер межі помилок і хелпери розбору кадрів стека |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Плагін спойлерів для Markdown та хелпери перетворення HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Налаштовувані примітиви та розширення панелі інструментів TipTap |

## Опційні імпорти компонентів {#opt-in-component-imports}

Console імпортує свої компоненти через окремі точки входу пакета. Кожна точка входу в опублікованій збірці містить як JavaScript, так і декларації типів, тому застосунки можуть використовувати навігацію, зворотний зв'язок і таблиці даних без завантаження карт або форматованих текстових редакторів.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Незалежно можна імпортувати такі групи компонентів:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (а також окремі підшляхи таблиць стилів `*/styles.css` для `content-renderer`, `knowledge-graph`, `map`, `research` і `research-editor`).

Використовуйте `@omnitron-dev/prism/core` (або `@omnitron-dev/prism/core/ltr` для застосунків із фіксованим LTR без `stylis-plugin-rtl`) для `PrismProvider` та його базових хуків, `@omnitron-dev/prism/ui` для легковагових примітивів MUI v9 та `PrismDatePicker`, `@omnitron-dev/prism/layouts` для композиції макетів, `@omnitron-dev/prism/state` для сховищ стану, `@omnitron-dev/prism/netron` для RPC та охоронців автентифікації, а також серверно-нейтральні `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, коли потрібно уникнути залежностей клієнтського інтерфейсу. Кореневий barrel-файл залишається сумісним, але опційні імпорти дають споживачеві точніший контроль над графом залежностей.

## Дивіться також {#see-also}

- [Блоки](./blocks.md) — повносторінкові композиції, побудовані з компонентів
- [Макети](./layouts.md) — компоненти оболонки
- [Форми](./forms.md) — `<Field>` і форми на основі схем
- [Каталог хуків](./hooks-catalog.md) — усі 55 хуків React
- [Тема](./theme.md) — кольори, типографіка, темний режим
