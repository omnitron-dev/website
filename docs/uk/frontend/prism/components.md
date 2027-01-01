---
sidebar_position: 2
id: "uk/frontend/prism/components"
slug: "/uk/docs/frontend/prism/components"
title: "Каталог компонентів"
description: "Довідник кожного компонента для віджетів у Prism."
locale: "uk"
canonicalId: "frontend/prism/components"
canonicalSha256: "c3d61a3f242be50a"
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
| Скомпонувати сторінку | [Утиліти компонування](#layout--utility) або [макети сторінок](./layouts.md) |
| Зібрати робочий простір для документів | [Макет документа](#doclayout) або [робочі простори досліджень](./research.md) |

Використовуйте [блоки](./blocks.md) для готових секцій екрана.
Перед інтеграцією компонента перевірте [імпорти](#per-component-subpaths) та [поведінку клавіатури](#accessibility--across-the-catalog).

## Стан і зворотний зв'язок {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Цей приклад починається у коректному стані. Виберіть **Показати помилку валідації**, щоб перевірити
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
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Візуальна виразність |
| `icon` | `ReactNode \| false` | (визначається автоматично) | Перевизначення (або `false`, щоб приховати) |
| `closable` | `boolean` | `false` | Показувати кнопку закриття |

**`<FormAlert>`** — це канонічна поверхня для **вбудованих** помилок
форми — toast/snackbar призначений для тимчасових фонових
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

Залишайте редактор змонтованим, коли надходить нова збірка. Створіть один монітор на
застосунок і рендерьте його сповіщення над маршрутизатором. Функція читання належить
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

Наведена вище функція читання порівнює лише ідентифікатори збірки. Для технічного обслуговування використовуйте надійну
кінцеву точку стану, яка явно авторизує або завершує утримання. Визначте, як
відображати кожен стан, перш ніж вмикати блокувальну відповідь.

| Знімок | Що бачить користувач | Коли змінюється |
| --- | --- | --- |
| `current` | Жодного сповіщення | Також це початковий серверний знімок до першого читання. |
| `scheduled` | Неблокувальне оголошення | Необов'язкове поле `checkAt` у мілісекундах епохи запитує повторне читання. Досягнення цього часу не може розпочати утримання. |
| `holding` | Модальне вікно з обов'язковим `title` | Підтверджений статус або `updates.hold(data)` після автентифікованої відмови через технічне обслуговування. |
| `unconfirmed` | Блокувальне сповіщення залишається відкритим | Не вдалося виконати читання або зникло з'єднання під час утримання. Запропонуйте `updates.refresh()`. |
| `available` / `load-error` | Неблокувальне сповіщення з наданою вами дією | Інша збірка або помилка попереднього завантаження Vite. Сама по собі помилка ресурсу не може довести наявність оновлення. |

`useUpdateMonitor` запускає та звільняє спостерігача разом із компонентом.
Стандартні інтервали становлять 60 секунд у звичайному режимі та 5 секунд під час блокування.
Час очікування читання спливає через 5 секунд. Приховані вкладки або вкладки в режимі офлайн припиняють опитування і
перевіряють знову після повернення. Сама по собі невдала спроба читання не може зняти утримання. Залишайте
форму змонтованою за модальним вікном. Клавіша Escape та натискання на тло не можуть закрити
його. Монітор ніколи не перезавантажує вкладку і не повторює операцію користувача.
Щоб ініціалізувати монітор у ранньому модулі початкового завантаження або серверно-нейтральному коді
без підключення React чи MUI, імпортуйте `createUpdateMonitor` (і його типи
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
з `@omnitron-dev/prism/update-monitor` — він експортує ту саму фабрику,
що й `@omnitron-dev/prism/components/alert`, залишаючи `useUpdateMonitor` та
`UpdateNotice` усередині UI-точки входу.
Дивіться, як [Console обробляє невдалий маршрут](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` також експортує `<NotificationCenter>` —
діалогове вікно сповіщень, доступне з клавіатури, яке використовується в Console та спільних
дослідницьких робочих просторах. Відкриття діалогового вікна ніколи не позначає елементи як прочитані автоматично;
хост передає авторизовані, розбиті на сторінки `items: NotificationCenterItem[]`,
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
хост snackbar автоматично — обгорніть ваш застосунок у `<SnackbarProvider>` (з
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

`<ConfirmDialog>` є контрольованим компонентом — передавайте `open` /
`onClose` / `onConfirm` (хука `useConfirmDialog` не існує):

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
поки він виконується. Також експортується пресет `<DeleteDialog>`. Передайте
`mobileSheet` (за замовчуванням `false`) у `<ConfirmDialog>` або `<DeleteDialog>` — або
застосуйте експортований допоміжний об'єкт `mobileDialogSheetSx` із
`@omnitron-dev/prism/components/confirm-dialog` до власного компонента MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>`, — щоб відображати нижню панель
нижче брейкпойнта `sm` (до `90dvh`, із врахуванням безпечної зони та `env(keyboard-inset-height)`,
прокручуваним вмістом і перенесенням дій), залишаючи десктопний вигляд, `fullScreen`
та `scroll="body"` без змін.

Для тривалих операційних перевірок, де заголовок і кнопки ухвалення рішень мають залишатися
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

Не передавайте `onClose`, поки перевірку не можна безпечно закрити; після виходу фокус повертається до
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

Повноекранний індикатор завантаження — типове використання як fallback для Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Передайте `portal`, щоб рендерити через портал, або перевизначте
індикатор прогресу за допомогою `slots.progress` / `slotProps.progress`.
Також експортуються `SplashScreen` (брендований повноекранний екран завантаження) і `Spinner` (вбудований).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="uk" />

Анімований заповнювач під час завантаження даних.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` обгортає компонент Skeleton із MUI (`variant`: `text` /
`circular` / `rectangular`). Для складених заповнювачів використовуйте
спеціалізовані експорти `<CardSkeleton>` і `<TableSkeleton>`.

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

Обидві властивості `illustration` та `icon` приймають `ReactNode` (вбудованих
іменованих ілюстрацій немає). `icon` рендериться всередині
круглої кольорової обгортки; `illustration` рендериться як є.
`SearchEmptyContent` і `LoadingEmptyContent` є готовими
варіантами-пресетами.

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

Перехоплює синхронні помилки рендерингу. Не перехоплює асинхронні помилки чи помилки
обробників подій — вони потрапляють до глобальних обробників помилок window.
Не передавайте `fallback`, щоб використовувати вбудований екран помилки (із деталями стека в режимі розробки).

Розміщуйте межу помилок маршруту навколо outlet і тримайте постійні редактори
поза нею. Якщо нове значення `resetKeys` спричиняє збій, межа помилок
показує fallback один раз. Наступна зміна ключів скидає
вже видимий fallback. Це запобігає повторній спробі завантажити невдалий маршрут під час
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
режими. (Єдиного експорту `<Progress>` немає — обирайте
конкретний компонент.)

`CountdownRing` веде зворотний відлік до **кінцевого терміну** (`Date` або рядок
ISO), а не протягом заданої тривалості: він переживає повторне монтування та
перехід вкладки у фоновий режим, із чим таймер тривалості працює некоректно.
`totalMs` є лише знаменником для заповненої частки — якщо не передавати
його, кільце починає відлік повністю заповненим. Воно перемикається на `warningColor` нижче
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

`StatCard` приймає `label` і `value` (обидва обов’язкові), а також
`change` (відсоткове значення, що відображається з напрямком зміни), `icon`,
`color`, `subtitle` та `loading`. Він розширює
`Omit<CardProps, 'children'>`, тож `title` є валідним пропом —
успадкованим від `Card`, — однак це *заголовок картки*, а не
статистичний показник. Плитка, якій передано `title` і `total`, рендерить заголовок із
порожнім показником під ним, через що неправильна пара на перший
погляд не виглядає зламаною. У вузьких контейнерах `StatCard` використовує вбудований
запит контейнера (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`,
якщо передано `icon`): текстова колонка переноситься охайно (`minWidth: 0`,
`overflowWrap: 'anywhere'`), скелетони завантаження обмежуються `maxWidth: '100%'`, а
декоративна обгортка `icon` (`aria-hidden="true"`) автоматично приховується за ширини менше
`10rem`.

| Проп | Тип | Типово | Примітки |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Візуальна вага |
| `title` | `ReactNode` | — | Заголовок картки |
| `subheader` | `ReactNode` | — | Підзаголовок картки |
| `headerAction` | `ReactNode` | — | Слот у правому верхньому куті заголовка |
| `actions` | `ReactNode` | — | Рядок дій у нижній частині |
| `disablePadding` | `boolean` | `false` | Вимкнути внутрішні відступи вмісту |

`Card` розширює компонент `Card` з MUI, тому пропи MUI (`onClick`, `elevation`,
`sx`, …) передаються наскрізно. Також експортуються `CardSection` і `StatCard`.
Картки зазвичай розміщуються в `<Grid>` — сам `<Card>`
не керує компонуванням.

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
| `src` | `string` | — | URL зображення; за відсутності або помилки використовуються ініціали |
| `name` | `string` | — | Використовується для ініціалів і тексту `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Точка-індикатор статусу |
| `badge` | `ReactNode` | — | Кутовий бейдж (наприклад, лічильник) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Запасний варіант є **детермінованим** — те саме ім’я завжди дає
однаковий колір і ініціали, тож користувачів можна візуально розпізнавати
навіть без фотографій.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="uk" />

`<Badge>` обгортає MUI Badge (використовуйте `badgeContent` / `variant="dot"`).
Для накладення лічильника зручніший хелпер `<CountBadge>` (із `count` /
`max`); `<StatusDot>` рендерить окрему точку
статусу:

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
`variant="dot"` показує кольорову точку без числа.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="uk" />

Низькорівнева таблиця. Для більшості таблиць у застосунках надавайте перевагу
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) або
`<AdminDataTable>` (повторно експортується з `components/admin-filters`),
які додають фільтрацію, сортування, пагінацію та дії над рядками.

`<Table>` керується конфігурацією — передавайте `columns` + `data` (це не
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

Починаючи з Prism 0.4.13, задайте `rowHeader: true` для колонки, яка ідентифікує кожен запис. Її комірки стають нативними заголовками рядків, тож зчитувач екрана може визначити запис під час читання показника в іншій колонці.
Компонент також підтримує пропи `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — рендерить один іменований
`<tbody>` для кожної групи на поточній сторінці з невибірними рядками `data-group-header`,
які пропускаються під час навігації клавішами зі стрілками у `TableViewport` і виключаються з
підрахунку пагінації, зберігаючи початкові індекси сторінки в колбеках рядків),
і `loading` (див. `TableProps`). І `Table`, і `AdminDataTable` використовують
обмежений, доступний для фокусування з клавіатури `TableViewport` із локалізованим `scrollLabel`.
Пагінація залишається за межами області прокручування та адаптується до ширини контейнера;
`maxHeight` обмежує кількість рядків. Фіксовані комірки заголовка використовують непрозору поверхню теми.
Рядки з `onRowClick` реагують на Enter і Space, коли фокус перебуває на самому рядку;
події клавіатури від вкладених елементів керування зберігають свою початкову поведінку.

Використовуйте `TableColumn.minWidth` або `sx` таблиці для зручного читання колонок.
`AdminDataTable` приймає `minWidth` для таблиці та `ColumnDef.minWidth` для
окремих колонок. Для складеної таблиці MUI повторно використовуйте ту саму область перегляду напряму:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Залишайте пагінацію за межами `TableViewport`. Вона забезпечує область прокручування, а не дані
рядків, сортування чи другу реалізацію пагінації.

Для числових порівнянь зі спільною шкалою, де користувачам зчитувачів екрана та зрячим
читачам потрібні точні значення поруч із візуальними маркерами, `@omnitron-dev/prism/components/table`
(також повторно експортується з `@omnitron-dev/prism/components` та кореня пакета) експортує
`ComparisonScale` (разом із `ComparisonScaleProps` і `ComparisonScaleRow`):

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

`ComparisonScale` рендерить нативну `<table>` із заголовками рядків, декоративною
SVG-шкалою точкової діаграми (`aria-hidden="true"`) та значеннями `<bdi>`. Кожен рядок використовує
одну з чотирьох різних форм маркерів (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` відображається на початку діапазону, `null` рендерить `missingLabel` (типово
`'—'`) без маркера, а некоректні межі, дубльовані ідентифікатори, непідтримувані форми чи
значення поза діапазоном викидають `RangeError`.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="uk" />

Обгортка навколо ApexCharts із типовими налаштуваннями, адаптованими до теми.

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

`useChart` об’єднує ваші перевизначення з типовими параметрами теми Prism
(кольорами, лініями сітки, підказками, шрифтами). Завжди використовуйте його
замість передавання сирих параметрів ApexCharts — це зберігає узгодженість
оформлення.

Окрема точка входу `components/chart` не допускає потрапляння графіків до основного barrel-файла
компонентів застосунку. Бібліотека побудови графіків завантажується ліниво. Числові значення висоти резервують
місце для графіка під час завантаження; обгортка може стискатися всередині робочих областей flex/grid.
Підказки та легенди успадковують активну тему, зокрема користувацькі префікси
CSS-змінних. `prefers-reduced-motion` вимикає анімації, навіть якщо викликач їх увімкнув.

Для операційних часових рядів використовуйте прямі лінії, явні одиниці вимірювання та мітки локального/UTC
часу. `ChartSeries` приймає `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` та
`Array<{ x: string | number; y: [number, number] | null }>` (для інтервалів `rangeBar` і
`rangeArea`, тоді як `number[]` верхнього рівня залишається числовим для діаграм pie/donut).
Використовуйте `null` (`y: null`) для пропущених вимірів; не підставляйте нулі та не з’єднуйте
великі прогалини. Надавайте доступну назву (`role="img"`, `aria-label`) і табличну
альтернативу, коли важливі точні значення. Елементи вибору мають бути звичайними
кнопками з керуванням із клавіатури поза зображенням. `ChartLegends` переносить довгі підписи.

Підтримувані значення `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Типу `column` немає — використовуйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="uk" />

Слайди передаються як **children** (а не через проп масиву `slides`):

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

Керуйте станом відкриття та індексом за допомогою `useLightbox`, а потім передайте
`getLightboxProps()` через spread у `<Lightbox>` (який приймає масив `slides`).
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

Навігація клавіатурою (стрілки, Esc), керування масштабом, мініатюри,
лічильник, опційні кнопки завантаження та поширення.

### Вибір точки на мапі {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="uk" />

Виберіть точку на локальному шарі GeoJSON, переміщуйте мапу або очистьте вибір. Приклад працює з комплектним воркером мапи та власними даними.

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

Додає: контейнер зі співвідношенням сторін через `ratio` (без зміщення макета),
запасний варіант у разі помилки (`fallbackSrc` URL або `fallback` ReactNode),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, що рендериться навіть під час
показу `fallback` або коли `src`/`srcSet` порожні),
ліниве завантаження за замовчуванням (вимикається через `disableLazy`) та
опційний `placeholder` під час завантаження. (Назва пропа — `ratio`, а не
`aspectRatio`.) Оновлення джерела (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) збільшують внутрішнє покоління рендера, яке синхронно перемонтовує
базовий `<img>` та ігнорує застарілі колбеки `onLoad`/`onError`
від скасованих запитів, запобігаючи мерехтінню старих пікселів під час швидких переходів `A → B → A`.

Для інтерактивних поверхонь завантаження або зміни аватара чи банера імпортуйте `<ImageAction>`
(разом з `Image` та `ImageWithDefault`) із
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

`ImageAction` обгортає `<Image>` в одну доступну кнопку `ButtonBase` із центрованою
іконкою `CameraIcon` (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`); тримайте будь-яку дію видалення як
сусідню кнопку, а не вкладайте інтерактивні елементи всередину.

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

Кожен тег має формат `{ id, name, slug, postCount, … }`; хмара масштабує
розмір тегів пропорційно до `postCount`. `variant="list"` рендерить
ранжований список замість хмари. `onTagClick` отримує повний об’єкт тегу.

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
| `heading` | `string` | — | Заголовок сторінки над ланцюжком навігації |
| `activeLast` | `boolean` | `false` | Залишати останній елемент клікабельним |
| `backHref` | `string` | — | Показує стрілку «Назад» перед заголовком |
| `action` | `ReactNode` | — | Слот дій праворуч |
| `linkComponent` | `ElementType` | — | Компонент `Link` маршрутизатора для клієнтської навігації |

Передайте `linkComponent` (наприклад, `Link` з react-router), щоб посилання в навігаційному ланцюжку залишалися клієнтськими. Задайте батьківським елементам реальні адреси призначення, а поточну сторінку залиште без `href`. Поточна сторінка оголошується за допомогою `aria-current="page"`. Посилання «Назад», елементи ланцюжка та згорнутого переповнення забезпечують мінімальний розмір інтерактивної цілі `24 × 24` px. Цей сайт містить виправлення Prism, яке зберігає читабельність обох рівнів в активній темі ще до гідратації.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="uk" />

Випадне меню. Поєднується з `<IconButton>` або будь-яким іншим тригером:

`<Menu>` керується через конфігурацію — передайте `items` (масив `MenuItemDef[]`) і керуйте станом відкриття та прив'язки за допомогою хука `useMenu`. Дочірніх компонентів `<MenuItem>` / `<MenuDivider>` немає:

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

Багатоколонкове випадне меню для сайтів із глибокою структурою навігації. Воно
керується через конфігурацію — передайте масив `data` (дочірнього компонента
`<MegaMenuColumn>` немає). Використовуйте `MegaMenu` (автоматичний режим) або
явні варіанти `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Компактні картки для навігаційних розділів. `<NavCard>` виконує перехід через
`to` + `linkComponent` (а не `href`); `icon` має тип `ReactNode`.
`<NavCardGrid>` автоматично переносить елементи на новий рядок на основі
`minTileWidth` (без фіксованої кількості `columns`):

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
всередині; ви можете використовувати його й окремо:

Керується властивістю `data` — масивом секцій, кожна з яких має необов'язковий
`subheader` і масив `items` (активний стан визначається автоматично з
маршрутизатора):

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` — це явні
варіанти макета.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="uk" />

Індикатор завантаження у верхній частині сторінки — відображається під час
переходів між маршрутами. Передайте йому поточний `pathname` (і за потреби
`search`) з маршрутизатора; індикатор завершується, коли вони змінюються:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (за замовчуванням 100 мс) допомагає уникнути мерехтіння під час швидких
переходів.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="uk" />

`<Stepper>` керується через конфігурацію — передайте масив `steps` (окремого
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

Горизонтальний за замовчуванням; передайте `orientation="vertical"` для
вертикального покрокового індикатора. `StepperActions` + `useStepper`
забезпечують логіку переходу далі/назад/скидання.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="uk" />

Окремого компонента `<Tab>` немає. Або передайте масив `tabs` з об'єктами
`{ value, label, content }`, або скомпонуйте дочірні елементи `<TabPanel>` —
`<Tabs>` побудує панель вкладок із `value` / `label` кожної панелі й
відрендерить активну. `onChange` отримує нове значення напряму.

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

Хук `useTabs` керує станом активного значення, коли вам потрібен доступ до
нього поза компонентом.

Некеровані вкладки вибирають доступний елемент. Якщо всі елементи вимкнені,
активної панелі немає. Керовані вкладки, чий `value` відсутній або вимкнений, також залишають усі вбудовані панелі неактивними. Для попереднього перегляду лише для читання або подання, що очікує гідратації, зберігайте вибір у керованому стані `value` та `onChange`, рендерячи початковий вміст поза вимкненою панеллю вкладок (або через зовнішній `panelId`); подальше ввімкнення вкладок активує цей вибір. Передайте `panelId` в
`TabItem`, щоб зв'язати вкладку із зовнішньою панеллю, коли `content` не задано, і
вкажіть `compactBelow` (`Breakpoint | number`), щоб вимірювати flex-слот панелі
вкладок (за винятком `action`) через `ResizeObserver` і перемикатися на
`NativeSelect` нижче заданого порога — із коректним перенесенням фокуса під час
зміни режиму, збереженням вибору без виклику `onChange` та перемиканням ролей
панелей на `role="region"` (вкладки з можливістю закриття залишаються вкладками
на будь-якій ширині).

Щоб зробити окремі вкладки доступними для закриття, встановіть `closable: true`
для кожного елемента та передайте `onClose(value)`. Іконка закриття є частиною
відповідної вкладки, а клавіша **Delete** надсилає запит на закриття, коли
вкладка у фокусі. Натискання кнопки закриття не вибирає неактивну вкладку.
`closeDisabled` призупиняє можливість закриття, залишаючи вибір доступним;
`closeLabel` надає локалізовану назву для засобів доступності. Ті самі параметри
працюють і для дочірніх елементів `TabPanel`. Закриття є запитом: сторона
виклику відповідає за підтвердження та видалення, а також за вибір у керованому
режимі. Після видалення фокус переміщується на наступну доступну вкладку або на
попередню, якщо закрито останню. Коли всі вкладки видалено, сторона виклику має
перевести фокус на елемент створення нової вкладки або на іншу логічну наступну
дію. За замовчуванням вкладки залишаються без можливості закриття.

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

Обгорніть вміст у `<ScrollSpyProvider>`, позначте кожну відстежувану область за
допомогою `<ScrollSpySection id="…">` та зчитуйте поточну видиму секцію з хука
`useScrollSpy()` (`activeId`), щоб керувати власною навігацією. Універсального
навігаційного віджета `<ScrollSpy items={…}>` немає:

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

Відстежує, яка секція перебуває в полі зору, через `activeId`. Використовується
на сторінках документації.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="uk" />

Прокручує вікно вгору щоразу, коли змінюється маршрут — передайте поточний
`pathname` з маршрутизатора:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Це скидає прокручування під час навігації — це не плаваюча кнопка «Прокрутити
вгору». Для неї дивіться хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="uk" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кросбраузерна стилізація нативного прокручування. Для точного вказівника повзунок
у стані спокою прозорий і з'являється під час наведення на контейнер або
фокусування з клавіатури всередині. Зміна видимості не впливає на розмір області
прокручування. Сенсорне введення та режим примусових кольорів залишають нативні
елементи керування видимими.

`autoHide` за замовчуванням має значення `true`; встановіть `autoHide={false}`,
щоб повзунок відображався постійно. `hideScrollbar` усе ще явно приховує смугу
прокручування, зберігаючи саме прокручування. Спільна базова таблиця стилів CSS
надає таку саму поведінку вкладеним областям із переповненням.

## Введення та форми {#input--form}

### `Field` (простір імен: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="uk" />

`Field` — це **простір імен** полів введення, інтегрованих із react-hook-form: ви використовуєте `<Field.Text>`, `<Field.Select>`, `<Field.Number>` тощо, а не єдиний поліморфний елемент `<Field>`. Кожне поле зчитує дані з навколишнього `FormProvider` із react-hook-form за допомогою `name`:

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

Доступні компоненти включають `Field.Text`, `Field.Select`, `Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`, `Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`, `Field.Slider`, `Field.DatePicker`, `Field.TimePicker`, `Field.DateTimePicker`, `Field.Code`, `Field.Upload`, `Field.Phone`, `Field.CountrySelect`, `Field.Editor` тощо.

Кожне текстове поле розширює пропси MUI `TextField`, а також додає:

| Проп | Тип | Примітки |
| ---- | ---- | ----- |
| `name` | `string` | Прив'язується до поля react-hook-form (обов'язково) |
| `rules` | `RegisterOptions` | Правила валідації react-hook-form для конкретного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Успадковано від MUI `TextField` |

Коли ви обгортаєте форму в [`<SchemaProvider>`](./forms.md), повідомлення схеми Zod передаються в поля (з урахуванням i18n); `rules` перевизначає їх для окремого поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="uk" />

Невеликий індикатор (chip) статусу/категорії (не HTML-елемент форми `<label>`). Використовуйте `color` + `variant` для позначок статусу; `StatusLabel` та `BooleanLabel` — це готові пресети:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Ізольована точка входу — `@omnitron-dev/prism/components/label`. Доступні варіанти: `soft` (за замовчуванням), `filled`, `outlined` та `inverted`. Кольорові м'які мітки вимірюють контрастність відносно своєї напівпрозорої заливки, накладеної поверх поверхні `paper` теми, а не лише відносно самого кольору `paper`. Вони обирають тон із контрастністю щонайменше 4.5:1 для дрібного тексту, за потреби використовуючи розширену тональну шкалу Prism. Це також обробляє пресети з інвертованими тональними ролями темного режиму. Інвертовані мітки використовують для порівняння свою білу поверхню.

Кольори залишаються прив'язаними до CSS-змінних теми та власного префікса. Звичайні палітри MUI без відповідного тону або брендові кольори, які може обчислити лише браузер, повертаються до семантичного кольору тексту. Проп `sx` може перевизначати відображення; змінюючи колір поверхні або тексту, перевіряйте результуючу контрастність. Поряд із кольором зберігайте текстове позначення стану та використовуйте читабельні розміри тексту всередині масштабованих візуалізацій.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="uk" />

Поле пошуку з відкладеним спрацюванням (debounce) та кнопкою очищення:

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

Коли `debounce > 0`, `onChange` спрацьовує через відповідну кількість мілісекунд після того, як користувач припиняє введення (отримує необроблений рядок) — це позбавляє потреби підключати `useDebounce` у кожному місці виклику. Кнопка очищення вбудована. `aria-label` іменує поле введення незалежно від його заповнювача; `clearTooltip` іменує кнопку очищення.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="uk" />

`<DateRangePicker>` — це діалогове вікно, кероване хуком `useDateRangePicker`: розгорніть результат хука в пропси компонента (дати є значеннями Day.js):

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

`variant` може бути `'input'` (за замовчуванням) або `'calendar'`; передавайте `translations` для локалізації діалогу (зокрема `loading`, `loadError` та `retry` для бандла `@mui/x-date-pickers`, що завантажується на вимогу при першому відкритті діалогу — клавіша Escape та кнопка Cancel залишаються активними під час завантаження, Apply чекає, доки поля завантажаться та пройдуть валідацію, а помилка завантаження відображає банер із `role="alert"` та елементом керування Retry). Також експортується `<DateRangeInput>` (вбудована форма з двома полями, що відкриває діалог при натисканні Enter або Space і синхронізує зовнішні оновлення `startDate`/`endDate` навіть під час завантаження).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="uk" />

Для полів введення тривалості (TTL, тайм-аути). Значення — це тривалість **у секундах** (`null` = постійно/безстроково):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` отримує `number | null` (у секундах). Передайте `labels`, щоб локалізувати назви одиниць виміру.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="uk" />

Випадаючий список країн за стандартом ISO 3166 із прапорами та пошуком. Він **не містить вбудованих ресурсів** — споживач передає список `options` (і за потреби функцію `getFlagSrc`); Prism не включає в бандл жодних даних про країни:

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

Текстовий редактор форматованого тексту на базі TipTap і засіб перегляду лише для читання. Проп `toolbar` приймає **пресет** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) або явну конфігурацію `{ items: [...] }` — не голий масив:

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

Зміни передаються синхронно під час транзакції редактора; реалізуйте відкладення (debounce) для дорогого збереження чи попереднього перегляду на боці хоста, а не в основній чернетці.
Вимкнені елементи панелі інструментів передають `disabled` безпосередньо в `ButtonBase`, тому недоступні команди пропускаються під час навігації клавішею Tab і не можуть бути активовані; `useToolbarState` обчислює `canUndo` та `canRedo` незалежно, щоб порожній стек скасування ніколи не вимикав повтор.

Для менших бандлів, коли маршруту не потрібне підсвічування синтаксису або редагування:

- Імпортуйте `Editor` з `@omnitron-dev/prism/components/editor/plain`, щоб отримати ті самі пресети панелі інструментів і звичайні редаговані блоки коду (зі збереженням атрибута мови блоку коду) без включення граматик lowlight чи вибору мови.
- Імпортуйте `TipTapRenderer` та `registerTipTapNode` з `@omnitron-dev/prism/components/tiptap-renderer` для відображення лише для читання без підтягування залежностей редактора.

Формат зберігання — JSON-документ TipTap, портативний між режимами редагування та перегляду, придатний для повнотекстового індексування та безпечніший за необроблений HTML.
(Експорт засобу візуалізації має назву `TipTapRenderer` — зверніть увагу на велику літеру T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="uk" />

Використовуйте виділену точку входу для відображення збережених документів TipTap, Markdown або HTML. Імпортуйте таблицю стилів один раз у точці входу застосунку, якщо вміст містить підсвічений код. Засіб візуалізації обирає формат на основі отриманого вмісту.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Пропси: `content`, `compact`, `className`, `sx`, `markdownComponents` та `routerLinkComponent` (передайте `Link` із підтримкою маршрутизатора, щоб внутрішні посилання залишалися на боці клієнта).

Під час візуалізації Markdown та очищеного HTML без граматик підсвічування синтаксису імпортуйте `MarkdownView` (разом із `MarkdownProps`) з `@omnitron-dev/prism/components/markdown-view` — він виконує конвеєр `rehypeRaw` → `rehypeSanitize` → користувацькі `rehypePlugins` та підтримує `embeddedMedia="text"` і необов'язковий проп `math` (ліниве завантаження KaTeX разом із `@omnitron-dev/prism/components/research/styles.css` для `$...$`, `$$...$$`, `\(...\)`, `\[...\]` і блоків `math`/`latex`/`tex` із захистом грошових значень на кшталт `\$5` і копіюванням чистого TeX у буфер обміну), пропускаючи при цьому `rehype-highlight` (`Markdown` у `content-renderer` обгортає `MarkdownView` із підсвічуванням синтаксису та використовує той самий проп `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="uk" />

Палітра команд у стилі `Cmd+K`. Вона самостійно керує станом відкриття через `triggerKey` (за замовчуванням `'k'` + клавіша meta платформи) — просто передайте `actions`:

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

Кожна дія має структуру `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`. Нечіткий пошук за `title` + `keywords`; навігація стрілками + Enter; Esc закриває палітру. Передайте `open` / `onOpenChange` для керованого режиму.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="uk" />

Панель фільтрів над адміністративними таблицями — типи фільтрів `search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range`. Стан централізовано: оголосіть `filters` (масив `FilterConfig[]`), зберігайте єдиний об'єкт `values` і оновлюйте його через єдиний `onChange`:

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

Кожен фільтр має вигляд `{ key, type, label, options?, … }`. Модуль також експортує `AdminDataTable`, `StatusChip` та `AmountCell` для інтерфейсів адміністративних таблиць (або імпортуйте лише `AdminDataTable` з `@omnitron-dev/prism/components/admin-filters/admin-data-table` і лише `StatusChip` з `@omnitron-dev/prism/components/admin-filters/status-chip`, щоб не включати повну панель фільтрів та збірник іконок у чанк маршруту). Передайте `selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) у `AdminDataTable`, щоб локалізувати прапорці вибору рядків і оголошення про вибір. (Експорту `<AdminFilters>` та вбудованого збереження подання не існує.) Елементи керування переносяться в межах доступної ширини. Фільтр `search` розтягується, щоб зайняти вільний простір; елементи вибору та діапазону стискаються, перш ніж вийти за межі контейнера. Використовуйте одне поле пошуку з debounce на панель інструментів.

Діапазони дат зберігають `<key>From` та `<key>To`; числові діапазони зберігають `<key>Min` та `<key>Max`. Оновлення діапазону дат передає обидві межі в одному `onChange`, зберігаючи інші значення фільтрів. Передайте `dateRangeTranslations` та `dateRangePickerTranslations` у `<FilterToolbar>`, щоб локалізувати поля `date-range` і спливні календарі; окремий `placeholder` для запису `date-range` перевизначає спільний заповнювач діапазону дат. Частковий діапазон, включно з числовим нулем, вважається активним і може бути скинутий. `onReset` дозволяє хосту відновити власні значення за замовчуванням.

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

Використовуйте `width` для прив'язок ліворуч/праворуч та `height` для прив'язок угорі/унизу (попередньо визначеної властивості `size` немає). Варіанти задаються через властивість `variant`:
- `temporary` (типово) — накладається поверх вмісту та закривається при натисканні на фон
- `persistent` — зсуває вміст
- `permanent` — завжди видима

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="uk" />

Вертикально складена обгортка для вмісту (узгоджений відступ `gap` між секціями, опційний `fill`). Вона **не** рендерить заголовок або навігаційну стежку — додайте `<Breadcrumbs>` + заголовок над нею або скористайтеся макетом. Для навігаційної стежки використовуйте окремий компонент `<Breadcrumbs>` (вище):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="uk" />

Використовуйте `DocSidebar` для сторінок і `DocSectionNav` для заголовків у межах поточної сторінки. Призначте кожній сторінці стабільний ID та `href`, щоб її можна було відкрити в іншій вкладці. Передайте ID поточної сторінки через `activeId`. Для розділу, який лише групує теми, передайте `children` і опустіть `href`.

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

У статичному макеті Lumen компонент `DocSidebar` реєструє ініціалізатор для поточної сторінки автоматично. Користувацький індекс може використовувати таку саму поведінку. Розмістіть його корінь **усередині** прокручуваного елемента `nav` або `aside`. Використовуйте стабільний заголовок та ID першого елемента як на сервері, так і на клієнті.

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

Lumen збирає один ініціалізатор на документ. Він поважає фокус клавіатури, фрагментні цілі в межах бічної панелі та ручне прокручування читача. Серверний хук повертає порожній об'єкт за відсутності рендерера-збирача або коли функцію вимкнено. Якщо скрипти вимкнено, поточне посилання залишається позначеним і працездатним.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="uk" />

Компонент `<Accordion>` керується конфігурацією — передайте масив `items` (дочірнього компонента `<Accordion.Item>` не існує). Типово відкривається лише одна панель; передайте `multiple`, щоб дозволити відкривати кілька панелей одночасно:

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

Структура елемента: `{ id, title, subtitle?, content, icon?, disabled? }`. Також експортується зручна обгортка `<SimpleAccordion>`; вона призначає детерміновані `id` та `aria-controls` на основі `useId()` для `AccordionSummary`, зберігаючи будь-який зовнішній `id` для глибоких посилань незмінним між SSR та гідратацією.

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

Вбудовує SVG і застосовує колір через CSS-маску (типово використовує `currentColor` — передайте будь-кий CSS-колір, наприклад токен теми через `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Дає змогу тонувати іконки без експорту окремих копій для кожного кольору.

### Панель налаштувань — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="uk" />

Вбудована панель налаштувань застосунку (режим теми, компонування, пресет кольорів). Обгорніть застосунок у `<SettingsProvider>`, змонтуйте `<SettingsDrawer>` один раз і відкривайте його через хук `useSettingsDrawer` — єдиного компонента `<Settings>` із властивостями `open`/`onClose` немає:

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

Стан підтримується сховищем налаштувань Prism (`useSettingsStore` з `@omnitron-dev/prism/state`) — із збереженням у localStorage. Передайте `labels` у `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`, `close`, `mode`, `colorMode`, `light`, `dark`, `system`), щоб локалізувати заголовок панелі (прив'язаний до `aria-labelledby` контейнера paper), елементи керування панелі та назви режимів теми.

### Журнал змін — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="uk" />

Рендерить стрічку змін (єдиного компонента `<Changelog>` немає — сформуйте `<ChangelogTimeline>` із дочірніх елементів `<ChangelogEntry>`):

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

- **Керування фокусом** — `useFocusTrap` у модальних вікнах і висувних панелях, `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) під час закриття.
- **Навігація з клавіатури** — повноцінна підтримка для меню, вкладок, покрокових індикаторів, палітри команд, лайтбокса.
- **Ролі ARIA** — коректні атрибути `role` / `aria-*`.
- **Текст для екранних зчитувачів** — допоміжний стиль `srOnly`, `SkipLink` та `announceToScreenReader` (`@omnitron-dev/prism/core`) для кнопок лише з іконками й індикаторів стану.
- **Зменшена анімація** — анімації враховують `prefers-reduced-motion`.

Кнопки, поля введення та списки вибору успадковують основу доступності MUI v9, яка «з коробки» відповідає стандарту WCAG 2.1 AA.

## Посилання ref (React 19) {#refs-react-19}

Кожен компонент prism надає доступ до свого базового DOM-елемента через стандартну властивість `ref`. React 19 передає `ref` безпосередньо через props — тут **немає обгортки `forwardRef`**, через яку доводилося б прокидати посилання, і в місцях виклику також не потрібно використовувати `React.forwardRef`.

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

Компоненти, які відкривають імперативний інтерфейс керування (handle), прив'язують його тип через поле `ref?: Ref<HandleType>` у своєму інтерфейсі props — та сама ергономіка на стороні виклику, без зайвого шаблонного коду `useImperativeHandle` у споживача.

## Властивості слотів MUI v9 {#mui-v9-slot-props}

Для компонентів зі слотами (`<TextField>`, `<Select>`, `<Autocomplete>`, …) prism повторно експортує API `slotProps` із MUI v9. Застарілі форми `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` усе ще працюють для зворотної сумісності, але виводять попередження про застарілість у режимі розробки MUI v9 — переходьте на `slotProps={{ input: { … } }}` тощо під час оновлення кожного місця використання.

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

Така сама міграція стосується Tabs (`TabIndicatorProps` → `slotProps.indicator`), Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`) та Autocomplete (`componentsProps` → `slotProps`).

## Імпорти компонентів {#per-component-subpaths}

Використовуйте загальний експорт компонентів (barrel) для наведених нижче елементів керування. В [індексі пакетів](../../reference/api-index.mdx) перелічено окремі точки входу для більших функцій, як-от карти та редактор досліджень.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Також експортується {#also-exported}

Ці компоненти експортуються з `@omnitron-dev/prism/components` і не мали окремого розділу вище. Вони наведені з реальними сигнатурами замість вигаданих прикладів — головне було зафіксувати їхню наявність.

### Списки та компонування {#lists-and-layout}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ----------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Віртуалізований список на базі `@tanstack/react-virtual`. Вимірює рядки під час монтування, тому **змінні висоти працюють коректно**, а рядок може розгортатися без порушення прокрутки. Зберігайте `getKey` стабільним і передавайте новий масив `items` при зміні порядку, щоб кешовані вимірювання рядків зберігалися під час прокрутки та непов'язаних повторних рендерів батьківського компонента. Задавайте `maxHeight`, коли висота батьківського елемента не обмежена, наприклад усередині Dialog (застосовує `contain: 'content'` замість `'strict'`, щоб області перегляду з автоматичною висотою залишалися видимими). `onEndReached` вимірює реальну відстань прокрутки відносно `loadMoreThreshold` і спрацьовує один раз за кожен вхід у порогову зону (а також повторно, якщо дописаний кінець списку залишається в межах діапазону) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Обгортає кожен прямий дочірній елемент у комірку сітки |
| `ContentRoot` | styled `div` | Типографічний контейнер, у який рендерить рендерер вмісту |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навігація документацією](#doclayout) з опційною компактною панеллю |

### Вміст {#content}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ----------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (у `content-renderer`) додає підсвічування синтаксису; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) рендерить очищений Markdown + HTML без граматик підсвічування; обидва приймають `math` для лінивого завантаження KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Один емодзі з набору без завантаження всього датасету вибірника (окремий підшлях `@omnitron-dev/prism/components/emoji`; стан збою завантаження SVG Twemoji ізолюється окремо для кожного символу `native`) |
| `FlagIcon` | `{ code, … }` | Прапор країни, як у `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, який повертає резервну іконку в разі збою завантаження джерела |

### Зворотний зв'язок та накладання {#feedback-and-overlays}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ----------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Сповіщення безпосередньо в потоці вмісту, а не на краю сторінки. Правила обробки помилок форм дивіться у [Формах](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для поверхні, над якою немає `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Спливаюче вікно, для якого створено `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Накладені аватари з лічильником надлишку |

### Діаграми {#charts}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ----------- |
| `ChartLegends` | `{ … }` | Рядки легенди, які можна використовувати окремо від діаграми |
| `ChartLoading` | `{ sx, className, type }` | Скелетон у формі діаграми |

### Внутрішні компоненти навігації {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` та `NavSectionMini` складають основний API навігації й описані вище. Елементи, з яких вони збираються — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — експортуються для випадків, коли проєкту потрібно побудувати структуру навігації, яку не покривають чотири готові пресети. Використовуйте їх лише тоді, коли це справді необхідно; уся поведінка доступності вже реалізована в пресетах.

### В інших розділах {#elsewhere}

Компоненти `Map`, `MapMarker`, `MapPointPicker` та `MapCoverageLayer` мають власну сторінку: [Карти](./maps.md). Поля введення `Field.*` описані в розділі [Форми](./forms.md).

## Дослідницькі документи {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="uk" />

`@omnitron-dev/prism/components/research` додає шлях «Markdown із збереженням початкового коду → типізований документ → React» (а також експортує окремий компонент `ResearchDiagram` із підтримкою `embeddedMedia?: 'inline' | 'text'`, що дає змогу приймати суворо текстові блок-схеми до завантаження Mermaid, залишаючи рушії, відмінні від Mermaid, у вигляді блоків вихідного коду). Імпортуйте `@omnitron-dev/prism/components/research/styles.css` один раз. Він підтримує GFM, стабільні Unicode-якорі заголовків, виноски, вкладки, KaTeX і суворі діаграми Mermaid. `parseResearchMarkdown(source, documentId)` повертає дерево документа, структуру заголовків і діагностику; атрибути вузлів зберігають позиції у вихідному тексті.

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

Використовуйте `$...$` / `$$...$$` для математичних формул, блок коду `mermaid` для діаграм і блок коду `prism` із вмістом `{"type":"quantity","version":1,"props":{"value":3}}` для зареєстрованого віджета. `:::note`, `:::warning` та `:::tabs` із вкладеними `:::tab{label="..."}` використовують синтаксис директив. Користувацькі віджети — це звичайні React-компоненти, якими володіє хост, із явною версіонованою валідацією пропсів. Вихідний текст не може імпортувати JavaScript, реєструвати компоненти або надавати доступ. Реєстри належать кожному документу окремо, а не глобальному стану процесу. `TipTapRenderer` також надає `nodeRenderers` та `inheritRegisteredNodes`; наявні глобальні реєстрації залишаються підтримуваними за замовчуванням, тоді як `ResearchDocument` вимикає успадкування.

Необроблений HTML і непідтримувані конструкції залишаються інертними та супроводжуються діагностикою вихідного коду. Непідтримувані рушії діаграм зберігають свій вихідний код; Pintora не інтерпретується як Mermaid. TeX виконується з вимкненим режимом довіри та обмеженнями на розгортання макросів і розмір. Вихідний код Mermaid не може змінювати конфігурацію рендерера; згенерований SVG очищується та відображається як ізольоване SVG-зображення, зберігаючи стилі макета без вставлення контрольованого документом CSS на сторінку. Активні елементи та посилання видаляються; межа зображення браузера вимикає виконання скриптів і завантаження зовнішніх ресурсів. Зміни теми серіалізуються. Діаграми центруються в межах своєї природної ширини та стискаються до 75% на вузьких екранах перед появою горизонтальної прокрутки; користувацькі рендерери можуть повторно використовувати `diagramMediaStyle(viewBox, fit)` і `useDiagramFontRevision(fontFamily)` з `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"`, коли рендерите контент, що використовує явні якорі заголовків `{#id}`, посилання на фрагменти з просторами імен і виноски у стилі Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вкладені виноски з додатковими двокрапками, буквальні непарні відкривальні маркери, незмінені блоки коду всередині коду/формул/сирого HTML та виноски одразу після завершеного HTML-коментаря або простого парного `<div>`). Для рендерингу недовірених або приватних повідомлень `Markdown` з `@omnitron-dev/prism/components/content-renderer` і `MarkdownView` з `@omnitron-dev/prism/components/markdown-view` підтримують `embeddedMedia="text"`, щоб відображати описи зображень, залишаючи звичайні посилання клікабельними. Обмеження на вихідний код, AST, блоки та ребра обмежують прийнятий вхід, **а не час виконання**: Mermaid працює в головному потоці браузера. Віджети, що належать хосту, повинні незалежно дотримуватися політик хоста щодо доступності, ресурсів, мережі та дозволів. Цей рендерер забезпечує візуальне представлення, а не перевірку доведень чи предметно-орієнтовану семантику доведень. Хост відповідає за незмінну ідентичність ревізії, перевірку дайджесту, авторизацію та публікацію. Невідомі або збійні блоки зберігають вихідний код замість того, щоб маскуватися під успішну перевірку.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="uk" />

Блоково-орієнтований науковий редактор на основі Tiptap/ProseMirror, що використовує той самий контракт Markdown, математичних формул, діаграм і віджетів, що й `ResearchDocument`.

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

`initialSource` навмисно є початковим значенням, а не контрольованим рядком на кожному натисканні клавіші. Замінюйте React `key`, коли завантажуєте іншу редакцію або явно узгоджуєте конфлікт. `onChange` отримує синхронний незмінний `ResearchSnapshot` (`format`, `blocks`, `getSource()`); операція збереження не чекає на відкладене оновлення. Зберігайте повернутий Markdown, а не внутрішній JSON ProseMirror. Хост володіє ревізіями, авторизацією, запитами збереження, конфліктами та спільною роботою.

| Властивість | Призначення |
| ---- | ------- |
| `initialSource` | Початковий Markdown. Для незмінених блоків зберігається початковий вихідний код. |
| `onChange` | Знімок транзакції; зберігайте останній знімок у `ref`, щоб уникнути повторного рендерингу всього застосунку. |
| `ref` | `getSnapshot()` і `focus()`. |
| `readOnly` | Блокує як елементи керування, так і редаговану поверхню. |
| `maxSourceLength` | Обмеження довжини вихідного коду в кодових одиницях UTF-16, обмежене глобальним лімітом парсера дослідницьких документів. |
| `labels`, `previewLabels` | Елементи керування редактора та спільні підписи наукового попереднього перегляду. |
| `widgets` | Явний ізольований реєстр `ResearchWidgets`. |
| `insertions` | Додаткові рецепти блоків `{ id, label, source, keywords? }`, надані хостом. |
| `blockControls` | Показувати одну контекстну панель керування блоком (за замовчуванням `true`). Клавіатурні команди залишаються доступними, коли її приховано. |
| `className`, `sx` | Налаштування оформлення, сумісне з темою. |

Введіть `/` у порожньому абзаці, щоб відкрити палітру вставлення. Заголовки, списки, списки завдань, код, вбудовані формули та прості таблиці GFM мають редаговану структуру. Блокові формули, діаграми, зареєстровані віджети та непідтримуваний синтаксис зберігають вихідний код як атомарні блоки з науковим попереднім переглядом і діалогом перегляду вихідного коду. Контекстна панель пропонує вставлення та меню блока біля блока, на який наведено курсор або який вибрано. Перетягуйте маркер захвату, щоб змінити порядок; на сенсорних пристроях користуйтеся меню. Комбінація Ctrl/Command + Alt + Вгору/Вниз переміщує поточний блок без вказівника. Усі три шляхи використовують спільні транзакції ProseMirror на основі ідентифікаторів, відхиляють застарілі ідентифікатори та зберігають курсор усередині переміщеного абзацу. Кожна дискретна операція над блоком є незалежним кроком скасування, відокремленим від суміжного введення тексту. Підписи `blockMenu` і `dragBlock` можна локалізувати. Для документа монтується лише одна контекстна панель; науковий контент не копіюється в друге редаговане дерево DOM. Редагування всього документа та вихідного коду окремого блока є явними операціями. Перемикання в режим `readOnly` закриває відкриті діалоги редагування та блокує команди транзакцій. Непідтримувані об'єднання клітинок у таблицях і операції з перевищенням бюджету відхиляються, а не мовчки вирівнюються чи обрізаються; якщо фільтр ProseMirror відхиляє транзакцію редагування документа, вихідного коду блока або посилання, редактор генерує `source_rejected` і залишає діалог відкритим зі збереженим вводом користувача.

Неторкнуті блоки зберігають початкові символи завершення рядків і синтаксис. Відредаговані підтримувані блоки серіалізуються з екрануванням Markdown. Це **не** гарантує побайтового збереження після кожного редагування: передавання HTML через буфер обміну може канонізувати звичайний Markdown. Атоми формул, непрозорий науковий вихідний код і підтримуване форматування зберігаються. Посилання в стилі виносок, вирівняні таблиці та невідомі конструкції залишаються блоками вихідного коду, а не наближаються з втратою структури. Ідентифікатори блоків сесії не є стабільними ідентифікаторами публікації або цитування; зберігайте незмінну ідентичність редакції та локатори вихідного коду в моделі застосунку.

Науковий попередній перегляд активується поблизу області перегляду. React не виконує повторний рендеринг батьківського документа для кожної транзакції; серіалізація незмінених блоків кешується за незмінним вузлом ProseMirror. Серіалізація та структурна валідація все одно мають витрати, пропорційні розміру документа, а подання вузлів React також мають свою вартість. Вимірюйте затримку введення в браузері окремо від парсингу або серіалізації; жодних гарантій щодо сталого часу редагування чи довільного розміру документа не надається.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="uk" />

Налаштовувана поверхня React Flow для типізованих зв'язків знань. Модель даних не залежить від координат вузлів React Flow. Зв'язок є вузлом першого класу з упорядкованими іменованими вхідними та вихідними входженнями; він не сплющується в непов'язані попарні ребра.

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

Компонент не засвідчує зв'язок. Хост визначає, чи представляє він цитування, гіпотезу, виведення або інший зв'язок. Повторні учасники в різних ролях зберігаються, а цикли дозволені. Валідація вхідних даних відхиляє дублікати ідентифікаторів і висячі посилання. Ідентифікатори сутностей і зв'язків мають незалежні простори імен.

| Властивість | Призначення |
| ---- | ------- |
| `data` | `KnowledgeGraphData` із сутностями та зв'язками. |
| `visibleBudget` | Максимальна кількість видимих вузлів сутностей + зв'язків; за замовчуванням 300. |
| `labels` | Локалізовані елементи керування, інструкції та діагностика. |
| `onSelect` | Вибір сутності або зв'язку, включно зі скиданням вибору. |
| `layout` | Надані хостом координати для `KnowledgeProjection`. |
| `onLayoutChange` | Візуальні координати після перетягування; це не семантична мутація графа. |
| `renderDetails` | Інспектор хоста для вибраного об'єкта. |
| `height` | Висота карти, за замовчуванням 560px. |
| `edgeLabelGap` | Мінімальний проміжок у просторі полотна між виміряними підписами ролей і вузлами; за замовчуванням 8. |
| `edgeLabelMaxWidth` | Максимальна ширина підпису перед перенесенням, в одиницях полотна; за замовчуванням 240. |
| `className`, `sx` | Стилізація та інтеграція з темою. |

Індекс із можливістю пошуку та карта мають спільний вибір. Кнопка розгортання відкриває доступну повноекранну робочу область, діалог якої бере свою доступну назву з видимого заголовка графа (`aria-labelledby`), зберігаючи вибір і розташування; натискання Escape або кнопки згортання закриває діалог і повертає фокус клавіатури на кнопку розгортання (`labels.title`, `labels.expand` та `labels.collapse` локалізують ці елементи керування). Доступні з клавіатури елементи керування індексом і подання списку забезпечують альтернативи просторовій навігації. Обмежений окіл допускає зв'язок лише разом з усіма його кінцевими точками. Інтерфейс користувача явно повідомляє про пропущені зв'язки. Великий граф починається з індексу, з якого користувач обирає окіл; відсутнє ребро в такому поданні не означає відсутності зв'язку. Передавайте лише авторизовані дані: цей бюджет відображення не є контролем доступу, обмеженням сховища або заміною серверної пагінації. Сітка за замовчуванням є детермінованим початковим розташуванням, а не причинно-наслідковим упорядкуванням. Використовуйте `entityNodeId` і `relationNodeId`, коли передаєте координати.

Підписи ролей використовують спільний виміряний шар розміщення. Кожне впорядковане входження зберігає свій повний текст та ідентичність, включно з повторними учасниками. Prism вимірює відрендерену рамку підпису, переносить довгі ролі та розміщує рамки так, щоб вони не перекривали інші підписи й вузли. Зміщені підписи мають пунктирну лінію-виноску до середини власного шляху. Розміщення є детермінованим для виміряної геометрії; воно не стверджує глобально мінімального компонування та не кодує семантичний пріоритет через позицію.

Компонент перераховує розміщення при зміні шляхів, тексту, шрифтів або розмірів вузлів. Панорамування та масштабування трансформують ту саму світову геометрію. Елемент керування вписуванням у вікно враховує підписи за межами вузлів; подальші редагування зберігають область перегляду користувача. Усі допущені ребра залишаються змонтованими, щоб відсікання за областю перегляду не могло мовчки відкинути ролі або змінити їхнє розміщення. `visibleBudget` усе одно обмежує допущену проєкцію інцидентності. Виберіть лінію, щоб переглянути її зв'язок і повний упорядкований список портів; індекс із пошуком залишається клавіатурною альтернативою. Використовуйте `useKnowledgeNavigation` з `@omnitron-dev/prism/components/knowledge-graph` для керування вкладеною навігацією околом (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) зі збереженням фокуса.

### Вибір рушіїв та область застосування {#engine-choices-and-scope}

Науковий редактор розширює наявний стек Tiptap/ProseMirror, що дає змогу уникнути появи другої несумісної моделі документа. BlockNote надає готовий блоковий інтерфейс на базі ProseMirror; Lexical пропонує іншу систему стану редактора та плагінів; Slate/Plate, Milkdown, Editor.js і Quill мають інші контракти інтеграції. Жоден із них не є автоматично швидшим для такого навантаження. Обраний підхід об'єднує власний MUI-дизайн хост-застосунку в Prism, збереження Markdown і рендеринг наукових матеріалів у межах єдиного контракту. Рекомендації Tiptap щодо [продуктивності](https://tiptap.dev/docs/guides/performance) лягли в основу підписок на транзакції та ізольованого рендерингу React.

Для інтерактивних діаграм зв'язків із можливістю інспектування використовується React Flow. Його [рекомендації щодо продуктивності](https://reactflow.dev/learn/advanced-use/performance) визначають побудову стабільних компонентів вузлів, мемоізованих проєкцій та обмежених представлень. Рендерери на Canvas або WebGL, як-от Cytoscape чи Sigma, залишаються можливими варіантами рівня хоста для агрегованих оглядів після вимірювання фактичного масштабу. Поточний компонент не є необмеженим полотном на мільйон вузлів чи рушієм семантичного виведення. Обидва компоненти підтримують власні мітки, дані, політики та реєстри розширень застосунку; жоден не вимагає конкретного предметного бекенду.

Дослідницький редактор Prism — це незалежно реалізований інтерфейс на відкритому ядрі Tiptap/ProseMirror. Він не містить платного шаблону Tiptap Notion. Блоковий стиль взаємодії не є форматом зберігання або моделлю доведення. Спільна робота в реальному часі, постійні ідентифікатори блоків, офлайн-чернетки, предметно-орієнтовані семантичні команди та перевірка доведень потребують явних протоколів хоста й не маються на увазі самими елементами керування блоками. Набір браузерних приймальних тестів охоплює реальне перетягування, навігацію з клавіатури, вузькі темні макети, доступність і точні серіалізовані знімки вихідного коду. Окремий тестовий сценарій введення тексту з 2000 блоками фіксує затримки від beforeinput до animation-frame; це локальні діагностичні вимірювання, а не польовий показник INP чи твердження про найшвидший редактор.

### Додаткові експортовані компоненти {#additional-exported-components}

| Компонент / хелпер | Точка входу | Призначення |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Селектор емодзі з пошуком (набір даних ~80 кБ у gzip; імпортуйте через його підшлях, щоб обмежувати завантаження рівнем маршруту) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Рендерер окремого гліфа емодзі без пошукового каталогу вибору |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Санітизований рендерер Markdown + HTML без граматик підсвічування синтаксису (підтримує `math` для лінивого завантаження KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Зображення зі збереженням пропорцій та доступні кнопки дій для аватара/банера (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Ізольовані поля форми для завантаження файлів без засобів вибору дати/часу чи бандлів редактора |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Багаторазові стилі нижнього аркуша для мобільних пристроїв нижче `sm` для `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Опційний допоміжний стиль для чипів, що переносить довгі мітки без пробілів, залишаючи іконки та кнопки видалення без стиснення |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Окремий блок діаграми Mermaid із дозволеним списком текстових блок-схем через `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Розташування підписів на карті за пріоритетом без перекриттів навколо елементів керування MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Структуроване відображення TipTap лише для читання без залежностей редактора |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Доступна таблиця числового порівняння зі спільним діапазоном і різними SVG-фігурами |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Доступна панель пагінації за непрозорим курсором (`first`, `previous`, `next`, `pending`, `labels`, `status`) зі збереженням фокуса |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Незалежні від сервера хелпери для точного форматування десяткових чисел і сум монет (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Незалежна від сервера фабрика монітора оновлень без React і MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Горизонтальна стрічка елементів із прив'язкою прокрутки CSS scroll-snap, адаптивною шириною `itemWidth` та стрілками прокрутки, що реагують на наведення |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Локалізований чип статусу зворотного відліку з переходами `later` → `soon` → `urgent` → `overdue` та підказкою `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Згортуваний слот розміщення `tile`/`banner`/`compact` зі станом завантаження, що зберігає макет |
| `useAccordion` | `@omnitron-dev/prism/components` | Допоміжний хук керованого/некерованого стану акордеона |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Імперативний тригер межі помилок та хелпери для розбору кадрів стека |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Плагін спойлерів для Markdown та хелпери перетворення HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Налаштовувані примітиви й розширення панелі інструментів TipTap |

## Вибірковий імпорт компонентів {#opt-in-component-imports}

Console імпортує свої компоненти через виділені точки входу пакета. Кожна точка входу в опублікованій збірці містить як JavaScript, так і декларації типів, тож застосунки можуть використовувати навігацію, зворотний зв'язок і таблиці даних без завантаження карт чи текстових редакторів форматованого тексту.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Незалежно можна імпортувати такі групи компонентів:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (плюс виділені підшляхи таблиць стилів `*/styles.css` для `content-renderer`, `knowledge-graph`, `map`, `research` та `research-editor`).

Використовуйте `@omnitron-dev/prism/core` (або `@omnitron-dev/prism/core/ltr` для застосунків із фіксованим LTR без `stylis-plugin-rtl`) для `PrismProvider` та його базових хуків, `@omnitron-dev/prism/ui` для легких примітивів MUI v9 і `PrismDatePicker`, `@omnitron-dev/prism/layouts` для композиції макетів, `@omnitron-dev/prism/state` для сховищ стану, `@omnitron-dev/prism/netron` для RPC і гардів автентифікації, а також незалежні від сервера `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, коли потрібно уникнути залежностей клієнтського UI. Кореневий barrel-файл залишається сумісним, однак вибірковий імпорт дає споживачеві точніший контроль над графом залежностей.

## Дивіться також {#see-also}

- [Блоки](./blocks.md) — повносторінкові композиції, побудовані з компонентів
- [Макети](./layouts.md) — компоненти оболонки
- [Форми](./forms.md) — `<Field>` + форми на основі схем
- [Каталог хуків](./hooks-catalog.md) — усі 55 хуків React
- [Тема](./theme.md) — кольори, типографіка, темний режим
