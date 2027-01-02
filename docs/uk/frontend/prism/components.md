---
sidebar_position: 2
id: "uk/frontend/prism/components"
slug: "/uk/docs/frontend/prism/components"
title: "Каталог компонентів"
description: "Покомпонентний довідник віджетів у Prism."
locale: "uk"
canonicalId: "frontend/prism/components"
canonicalSha256: "5b82015ce77cad4e"
---

# Каталог компонентів {#components-catalog}

Оберіть завдання, спробуйте приклад і відкрийте **Вихідний код**, щоб переглянути TypeScript.
Довідник залишається доступним навіть із вимкненим JavaScript.

| Завдання | Перейти до |
| --- | --- |
| Пояснити помилку або показати перебіг | [Стан і зворотний зв'язок](#status--feedback) |
| Запропонувати перезавантаження без втрати чернетки | [Сповіщення про оновлення](#update-notices) |
| Показати записи | [Відображення даних](#data-display) |
| Переходити між екранами | [Навігація](#navigation) |
| Зібрати введені дані | [Форми](#input--form) |
| Організувати сторінку | [Утиліти макета](#layout--utility) або [макети сторінок](./layouts.md) |
| Зібрати робочий простір для документів | [Макет документа](#doclayout) або [дослідницькі робочі простори](./research.md) |

Використовуйте [блоки](./blocks.md) для готових секцій екрана.
Перед інтеграцією компонента перевірте [імпорти](#per-component-subpaths) і [поведінку клавіатури](#accessibility--across-the-catalog).

## Стан і зворотний зв'язок {#status--feedback}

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
| `onClose` | `() => void` | — | Колбек закриття (кнопка закриття відображається лише коли `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Візуальна насиченість |
| `icon` | `ReactNode \| false` | (похідне) | Перевизначення (або `false`, щоб приховати) |
| `closable` | `boolean` | `false` | Показувати кнопку закриття (обов'язково, щоб `onClose` відображав кнопку) |

**`<FormAlert>`** — це канонічна поверхня для **вбудованих** помилок
форм; toast/snackbar зарезервовано для тимчасових фонових
подій. За замовчуванням використовується `severity="error"`; передавайте повідомлення через
**children** (властивості `error` немає). Коли увімкнено `autoScroll`, компонент
враховує `prefers-reduced-motion: reduce` (використовуючи `behavior: 'instant'` замість
`'smooth'`). Поєднуйте з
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
застосунок і рендерте його сповіщення над маршрутизатором. Зчитувач належить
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

Наведений вище зчитувач порівнює лише ідентифікатори збірок. Для технічного обслуговування використовуйте довірену
кінцеву точку стану, яка явно авторизує або завершує утримання. Визначте, як
відображати кожен стан, перш ніж вмикати блокувальну відповідь.

| Знімок | Що бачить користувач | Коли змінюється |
| --- | --- | --- |
| `current` | Жодного сповіщення | Також початковий серверний знімок до першого зчитування. |
| `scheduled` | Неблокувальне оголошення | Необов'язкове поле `checkAt` у мілісекундах епохи запитує повторне зчитування. Досягнення цього моменту не може запустити утримання. |
| `holding` | Модальне вікно з обов'язковим `title` | Підтверджений статус або `updates.hold(data)` після автентифікованої відмови через технічне обслуговування. |
| `unconfirmed` | Блокувальне сповіщення залишається відкритим | Зчитування не вдалося або зв'язок зник під час утримання. Запропонуйте `updates.refresh()`. |
| `available` / `load-error` | Неблокувальне сповіщення з наданою вами дією | Інша збірка або помилка попереднього завантаження Vite. Сама помилка ресурсу не може довести наявність оновлення. |

`useUpdateMonitor` запускає та звільняє спостерігача разом зі своїм компонентом.
Стандартні інтервали становлять 60 секунд у звичайному режимі та 5 секунд під час блокування.
Час очікування зчитування спливає через 5 секунд. Приховані або офлайнові вкладки припиняють опитування й
перевіряють знову після повернення. Саме лише невдале зчитування не може зняти утримання. Тримайте
форму змонтованою за модальним вікном. Клавіша Escape і кліки по фону не можуть його
закрити. Монітор ніколи не перезавантажує вкладку і не повторює операцію користувача.
Щоб ініціалізувати монітор у ранньому модулі початкового завантаження або серверно-нейтральному коді
без підтягування React чи MUI, імпортуйте `createUpdateMonitor` (та його типи
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
з `@omnitron-dev/prism/update-monitor` — він експортує ту саму фабрику,
що й `@omnitron-dev/prism/components/alert`, водночас залишаючи `useUpdateMonitor` та
`UpdateNotice` у UI-точці входу.
Дивіться, як [Console обробляє невдалий маршрут](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` також експортує `<NotificationCenter>` —
доступний з клавіатури діалог сповіщень, який використовується в Console і спільних
дослідницьких робочих просторах. Відкриття діалогу ніколи не позначає елементи прочитаними автоматично;
хост передає авторизовані, розбиті на сторінки `items: NotificationCenterItem[]`,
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

Тимчасові глобальні сповіщення. `<PrismProvider>` **не** монтує
хост для snackbar автоматично — обгорніть ваш застосунок у `<SnackbarProvider>` (із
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
| `position` | `{ vertical, horizontal }` (`SnackbarOrigin` з MUI) | — |
| `key` | `string \| number` | — |

`useSnackbar()` також надає скорочені методи `success` / `error` / `warning` /
`info` / `close`. Налаштовуйте `defaultDuration`, `defaultPosition`
та `sx` у `<SnackbarProvider>` (`maxSnackbars` оголошено в типі властивостей
для сумісності, але ігнорується під час виконання: одночасно відображається щонайбільше один snackbar,
і кожен виклик `show()` замінює поточний).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="uk" />

`<ConfirmDialog>` є керованим компонентом — прокидайте `open` /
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
доки він виконується. Усередині `<ConfirmDialog>` захищає і `onConfirm`, і
`onClose` синхронним ref `acting`, тож швидкі подвійні кліки чи повторно вхідні
колбеки ігноруються ще до того, як React зафіксує вимкнений стан, пригнічує повтори
утримуваної клавіші `Enter` (`event.repeat`) на `DialogActions` і переміщує фокус на
`[role="dialog"]` у `useLayoutEffect` щоразу, коли `open && loading` вимикає
сфокусовану кнопку дії — або коли `disabled` відкликає підтвердження, доки фокус на кнопці **Підтвердити**
(залишаючи фокус на **Скасувати**, якщо фокус був на **Скасувати**) — щоб фокус ніколи
не падав на `document.body` (утримуючи `Escape` усередині діалогу навіть за
миттєвого відхилення або зміни прав доступу під час перегляду). Також експортується пресет `<DeleteDialog>`. Передайте
`mobileSheet` (за замовчуванням `false`) у `<ConfirmDialog>` або `<DeleteDialog>` — або
застосуйте експортований хелпер `mobileDialogSheetSx` із
`@omnitron-dev/prism/components/confirm-dialog` до власного MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` — щоб відображати нижню шторку
нижче брейкпойнта `sm` (до `90dvh`, із врахуванням безпечних зон та `env(keyboard-inset-height)`,
прокручуваним вмістом і перенесенням кнопок дій), залишаючи десктопний режим, `fullScreen`
та `scroll="body"` без змін.

Для тривалих операційних переглядів, де заголовок і кнопки рішення мають залишатися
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

Не передавайте `onClose`, доки перегляд не можна безпечно закрити; фокус повертається до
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

Смуга завантаження на всю область перегляду — типове використання як fallback для Suspense:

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
спеціалізовані експорти `<CardSkeleton>` і `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="uk" />

Дружня картка порожнього стану. Використовуйте її для кожного списку, який може бути порожнім.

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
пресет-варіантами.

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
обробників подій — вони проходять через глобальні обробники помилок window.
Не передавайте `fallback`, щоб використовувати вбудований екран помилки (із деталями
стека в режимі розробки).

Розміщуйте межу маршруту навколо outlet і тримайте постійні редактори
поза нею. Якщо нове значення `resetKeys` спричиняє збій, межа
показує fallback один раз. Наступна зміна ключів скидає
вже видимий fallback. Це запобігає повторним спробам рендерингу невдалого маршруту під час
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
перехід вкладки у фоновий режим, із чим таймер тривалості справляється неправильно.
`totalMs` — це лише знаменник для заповненої частки; якщо його не передати,
кільце починається повним. Воно перемикається на `warningColor` нижче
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

`StatCard` приймає `label` і `value` (обидві властивості обов'язкові), а також
`change` (відсоткове значення, що відображається з напрямком зміни), `icon`,
`color`, `subtitle` та `loading`. Компонент розширює
`Omit<CardProps, 'children'>`, тож `title` є валідною властивістю —
успадкованою від `Card` — проте це *заголовок картки*, а не
показник статистики. Плитка, якій передали `title` і `total`, відрендерить заголовок із
порожньою статистикою під ним, через що неправильна пара на перший погляд не виглядає
зламаною. У вузьких контейнерах `StatCard` використовує вбудований
контейнерний запит (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`,
якщо передано `icon`): текстова колонка охайно переноситься (`minWidth: 0`,
`overflowWrap: 'anywhere'`), скелетони завантаження обмежуються `maxWidth: '100%'`, а
декоративна обгортка `icon` (`aria-hidden="true"`) автоматично ховається при ширині менше
`10rem`.

| Властивість | Тип | За замовчуванням | Примітки |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Візуальна виразність |
| `title` | `ReactNode` | — | Заголовок картки |
| `subheader` | `ReactNode` | — | Підзаголовок картки |
| `headerAction` | `ReactNode` | — | Слот у правому верхньому куті заголовка |
| `actions` | `ReactNode` | — | Рядок дій у нижньому колонтитулі |
| `disablePadding` | `boolean` | `false` | Прибрати внутрішні відступи вмісту |

`Card` розширює компонент `Card` із MUI, тому властивості MUI (`onClick`, `elevation`,
`sx`, …) передаються наскрізь. `CardSection` і `StatCard` також
експортуються. Картки зазвичай розміщують у `<Grid>` — сам `<Card>`
не керує макетом.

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
| `online` / `offline` | `boolean` | — | Точка індикатора статусу |
| `badge` | `ReactNode` | — | Кутовий бейдж (наприклад, лічильник) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Резервне відображення є **детермінованим** — те саме ім'я завжди дає
той самий колір та ініціали, тож користувачів легко візуально розпізнати
навіть без фотографій.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="uk" />

`<Badge>` обгортає компонент Badge з MUI (використовуйте `badgeContent` / `variant="dot"`).
Для накладання лічильника зручнішим є допоміжний компонент `<CountBadge>` (із `count` /
`max`); `<StatusDot>` рендерить окрему
точку статусу:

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

Низькорівнева таблиця. Для більшості таблиць у застосунку краще використовувати
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) або
`<AdminDataTable>` (переекспортований із `components/admin-filters`),
які додають фільтрацію, сортування, пагінацію та дії над рядками.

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

Починаючи з Prism 0.4.13, задайте `rowHeader: true` для колонки, яка ідентифікує кожен запис. Її клітинки стають нативними заголовками рядків, тож екранний диктор може ідентифікувати запис під час читання показника в іншій колонці.
Компонент також підтримує властивості `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — рендерить по одному підписаному
`<tbody>` для кожної групи на поточній сторінці, причому рядки `data-group-header`,
які не можна виділити, пропускаються навігацією стрілками в `TableViewport` і виключаються
з підрахунку пагінації зі збереженням початкових індексів сторінки у зворотних викликах рядків)
і `loading` (див. `TableProps`). І `Table`, і `AdminDataTable` використовують
обмежену область перегляду `TableViewport`, на яку можна навести фокус із клавіатури, з локалізованим `scrollLabel`.
Пагінація залишається за межами області прокрутки й адаптується до ширини контейнера
(приховуючи селектор кількості рядків на сторінці, якщо не передано `onRowsPerPageChange`,
прибираючи дублікати активного розміру сторінки та скидаючи переміщуваний фокус
меню пагінації при повторному відкритті);
`maxHeight` обмежує кількість рядків. Фіксовані клітинки заголовка використовують непрозору поверхню теми.
Рядки з `onRowClick` приймають неповторювані натискання `Enter` і `Space`, коли фокус перебуває
на самому рядку (ігноруючи утримання клавіші `event.repeat`); події клавіатури від
вкладених інтерактивних елементів керування (включно з `[role="combobox"]` і `[role="option"]`)
зберігають свою початкову поведінку.

Використовуйте `TableColumn.minWidth` або `sx` таблиці для зручної читабельності колонок.
`AdminDataTable` приймає `minWidth` для таблиці та `ColumnDef.minWidth` для
окремих колонок. Для складеної таблиці MUI безпосередньо повторно використовуйте ту саму область перегляду:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Тримайте пагінацію поза `TableViewport`. Вона забезпечує область прокрутки, а не дані
рядків, сортування чи другу реалізацію пагінації.

Для числових порівнянь у спільному діапазоні, де користувачам екранних дикторів і зрячим
читачам потрібні точні значення поряд із візуальними маркерами, `@omnitron-dev/prism/components/table`
(також переекспортований із `@omnitron-dev/prism/components` та кореня пакета) експортує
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

`ComparisonScale` рендерить нативну таблицю `<table>` із заголовками рядків, декоративною
SVG-доріжкою точкового графіка (`aria-hidden="true"`) та значеннями `<bdi>`. Кожен рядок використовує
одну з чотирьох різних форм маркерів (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` рендериться на початку діапазону, `null` рендерить `missingLabel` (за замовчуванням
`'—'`) без маркера, а некоректні межі, дубльовані ідентифікатори, непідтримувані форми чи
значення поза межами діапазону викидають `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (також
переекспортований із `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` і `@omnitron-dev/prism`) надає
адміністративну таблицю із серверною пагінацією, сортуванням і вибором рядків, побудовану на
`TableViewport` з явним розділенням станів читання, завдяки чому застарілі рядки та передчасні
підсумки ніколи не просочуються крізь зміни запиту або авторизації.

| Стан | Властивості | Поведінка рендерингу |
| --- | --- | --- |
| Перше читання або зміна області дії | `loading={true}` (має пріоритет над `refreshing`) | Встановлює `aria-busy="true"` на таблицю, рендерить мітку `role="status"` (`loadingLabel`, за замовчуванням `'Loading data…'`) поза зайнятою таблицею, показує скелетони рядків із `aria-hidden` і приховує попередні рядки, `loadError`, `renderExpanded`, `bulkActions` та `TablePagination` (пригнічуючи передчасні підсумки `0–0 of 0`). |
| Оновлення тієї самої авторизованої сторінки | `refreshing={true}` із підтвердженими `data` (`loading={false}`) | Встановлює `aria-busy="true"`, оголошує `refreshingLabel` (за замовчуванням `'Refreshing data…'`, із чистим перенесенням на вузьких областях перегляду) поза таблицею, залишає поточні рядки й діапазон видимими лише для читання, вимикає сортування, вибір, клавіатурну навігацію `TableViewport` і пагінацію (негайно закриваючи будь-яке відкрите портальне меню кількості рядків на сторінці через `<TablePagination key={busy ? 'pending' : 'ready'}>`), приховує `bulkActions` та частковий `loadError`, встановлює `inert` на `<tbody>`, рендерить розгорнуті рядки деталей як плоскі сусідні елементи `<TableRow key="detail:...">` (тож розгортання, згортання або сортування рядків зберігає фокус на елементах керування та незбережені редагування без повторного монтування основного рядка), паркує фокус клавіатури з ключового рядка, розгорнутого ключового рядка деталей (`rowKey` або `row.id != null` / `data-keyed`, залишаючи інтерактивні рядки з `tabIndex={-1}`), вимкненого елемента керування заголовка (`<StyledTableHead>`) або зникаючої масової дії на `TableViewport` (`[role="region"]`) — водночас залишаючи відновлення фокуса портальним діалогам, відкритим із масових дій — і повертає фокус на цей самий DOM-вузол після чистого оновлення (скасовуючи відновлення при зміні пагінації/сортування, взаємодії користувача або відсутності рядка), а також блокує вказівник, клік, зміну, надсилання та клавіатурну активацію з **порталів React** усередині клітинок або розгорнутих рядків (залишаючи `Tab` і `Escape` активними для переміщення фокуса та закриття). |
| Оновлення без придатних рядків | `refreshing={true}` з `data={[]}` | Рендерить лише статус `refreshingLabel` і скелетони `aria-hidden`; приховує `emptyMessage`, `loadError`, пагінацію та `Previous page`. |
| Підтверджений порожній запит | `data={[]}`, `total={0}`, `!loading && !refreshing`, без `loadError` | Рендерить `<EmptyIcon />` та `emptyMessage` (`role="status"`), без діапазону пагінації та з неінтерактивними звичайними заголовками сортування. |
| Порожня наступна сторінка | `data={[]}`, `total > 0`, `!loading && !refreshing`, без `loadError` | Оголошує `paginationLabels.emptyPage` (за замовчуванням `'No rows on this page'`) і рендерить кнопку `Previous page` з можливістю фокусування (`paginationLabels.previousPage`), коли `page > 0`, без оманливого діапазону. |
| Помилка читання | Непорожній `loadError`, `!loading && !refreshing` | За `data={[]}`: відображає `loadErrorLabels.empty` (`'Could not load this data'`) + деталі помилки, пригнічує `emptyMessage` і пагінацію та залишає `Previous page` активною, коли `page > 0`. За `data.length > 0`: рендерить банер попередження (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) над наявними рядками. |

`AdminDataTable` не зберігає внутрішнього кешу попередніх сторінок. Передайте `viewportRef`
(`Ref<HTMLDivElement>`), щоб посилатися на постійну область прокрутки `TableViewport`
(без пагінації) у всіх станах завантаження, оновлення, порожнього результату та помилки —
наприклад, як `fallbackFocusRef` оверлею, коли початковий рядок зникає з
таблиці, поки відкрито панель деталей. Усередині горизонтально прокручуваного
`TableViewport` елементи керування з `:focus-visible` (`button`, `a[href]`,
`[role="button"]`), рамка або кільце фокуса яких обрізаються біля будь-якого горизонтального краю,
прокручуються в область видимості горизонтально (`behavior: 'instant'`, як у LTR, так і в RTL)
без прокручування сторінки чи повторного переміщення фокуса (пропускається під час програмного
відновлення фокуса після оновлення). Його панель масових дій використовує гнучке перенесення із
`marginInlineEnd: 'auto'` на лічильнику вибраних елементів і `scrollMarginBlock: '6px'`
на елементах керування панелі масових дій і пагінації, тож масові дії охайно переносяться в
LTR і RTL при ширині `320px` та 200% розмірі тексту без обрізання кілець фокуса, а
очищення вибору, видалення всіх рядків або оновлення повертає фокус із видаленої
кнопки масової дії на `TableViewport`, якщо фокус не перемістився в інше місце. Його
елемент керування пагінацією приховує селектор розміру сторінки, якщо не передано `onPageSizeChange`,
прибирає дублікати активного `pageSize`, скидає фокус меню при повторному відкритті, закриває відкриті
меню розміру сторінки, якщо їх перериває читання, паркує ініційований із клавіатури фокус пагінації
на `TableViewport` під час `busy`/`loading` і повертає фокус на
відповідну кнопку пагінації, щойно надходить запитана сторінка (або на кнопку
**Previous page** порожньої сторінки, коли наступна сторінка стає порожньою). Вмикайте
`refreshing` **лише** тоді, коли автентифікований користувач, права доступу, робочий простір,
фільтри, сортування та сторінка залишаються незмінними. Щойно будь-що з цього змінюється, очистьте
попередні `data`, `total`, `selectedKeys`, відкриті меню рядків і `loadError`, встановіть
`loading={true}` та відкидайте запізнілі відповіді від застарілих запитів.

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

Обгортка для ApexCharts зі стандартними параметрами, що враховують тему.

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

`useChart` об'єднує ваші перевизначення зі стандартними налаштуваннями теми Prism
(кольори, лінії сітки, підказки, шрифти). Завжди використовуйте цей хук
замість передавання сирих опцій ApexCharts — це забезпечує узгодженість
оформлення.

Окрема точка входу `components/chart` не дає діаграмам потрапляти до основного
barrel-файлу компонентів застосунку. Бібліотека побудови графіків завантажується ліниво.
Числові значення висоти резервують простір для графіка під час завантаження; обгортка
може стискатися всередині flex/grid-робочих областей. Підказки та легенди
успадковують активну тему, включно з користувацькими префіксами CSS-змінних.
Налаштування `prefers-reduced-motion` вимикає анімації, навіть якщо код виклику їх вмикає.

Для операційних часових рядів використовуйте прямі лінії, явні одиниці вимірювання та мітки
локального або UTC-часу. `ChartSeries` приймає `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` та
`Array<{ x: string | number; y: [number, number] | null }>` (для інтервалів `rangeBar` і
`rangeArea`, тоді як `number[]` верхнього рівня залишається числовим для кругових
і кільцевих діаграм pie/donut). Для відсутніх значень використовуйте `null` (`y: null`);
не підставляйте нуль і не з'єднуйте довгі прогалини. Забезпечте доступну назву
(`role="img"`, `aria-label`) і табличну альтернативу, коли важливі точні значення.
Елементи керування вибором мають бути звичайними кнопками з підтримкою клавіатури поза
межами зображення. `ChartLegends` переносить довгі підписи.

Підтримувані значення `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Типу `column` немає — використовуйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="uk" />

Слайди передаються як **children** (а не властивість-масив `slides`):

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

Керуйте станом відкриття та індексом через `useLightbox`, а потім розгорніть
`getLightboxProps()` у `<Lightbox>` (який приймає масив `slides`).
Властивості `controller` немає:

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

Навігація з клавіатури (стрілки, Esc), керування масштабом, мініатюри,
лічильник, опційні кнопки завантаження та поширення.

### Вибір точки на карті {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="uk" />

Оберіть точку на локальному шарі GeoJSON, переміщуйте карту або очистьте вибір. Приклад працює з вбудованим воркером карти та власними даними.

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

Додає: контейнер із фіксованим співвідношенням сторін через `ratio` (без зсуву макета),
резервний варіант при помилці (URL у `fallbackSrc` або `ReactNode` у `fallback`),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, що рендериться навіть при
показі `fallback` або коли `src`/`srcSet` порожні),
ліниве завантаження за замовчуванням (вимикається через `disableLazy`) та
опційний `placeholder` під час завантаження. (Назва властивості — `ratio`, а не
`aspectRatio`.) Оновлення джерела (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) збільшують внутрішнє покоління рендерингу, яке синхронно перемонтовує
базовий `<img>` та ігнорує застарілі колбеки `onLoad`/`onError` від попередніх
запитів, запобігаючи миготінню старих пікселів при швидких переходах `A → B → A`.

Для інтерактивних поверхонь завантаження або зміни аватара чи банера імпортуйте `<ImageAction>`
(разом з `Image` та `ImageWithDefault`) з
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

`ImageAction` обгортає `<Image>` в один доступний `ButtonBase` із центрованою
іконкою `CameraIcon` (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`); будь-яку дію видалення
розміщуйте як сусідню кнопку, а не вкладайте інтерактивні елементи всередину.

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

Кожен тег має форму `{ id, name, slug, postCount, … }`; хмара тегів
масштабує їхній розмір пропорційно до `postCount`. `variant="list"` натомість
рендерить рейтинговий список. `onTagClick` отримує повний об'єкт тегу.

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
| `heading` | `string` | — | Заголовок сторінки над ланцюжком |
| `activeLast` | `boolean` | `false` | Залишати останній елемент клікабельним |
| `backHref` | `string` | — | Показує стрілку «назад» перед заголовком |
| `action` | `ReactNode` | — | Слот для дій праворуч |
| `linkComponent` | `ElementType` | — | Компонент `Link` маршрутизатора для клієнтської навігації |

Передайте `linkComponent` (наприклад, `Link` з react-router), щоб посилання
ланцюжка навігації залишалися на боці клієнта. Надайте батьківським елементам реальні
адреси призначення, а поточну сторінку залиште без `href`. Поточна сторінка оголошується
за допомогою `aria-current="page"`. Посилання «назад», елементи ланцюжка та згорнуті
посилання переповнення забезпечують мінімальний розмір інтерактивної цілі `24 × 24` px.
Цей сайт містить виправлення Prism, яке зберігає читабельність обох рівнів в активній темі до гідратації.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="uk" />

Випадне меню. Поєднується з `<IconButton>` або будь-яким іншим тригером:

`<Menu>` керується конфігурацією — передайте `items` (масив `MenuItemDef[]`), а
станом відкриття та прив'язки керуйте через хук `useMenu`. Дочірніх компонентів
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
Для контекстного меню правої кнопки миші також експортується варіант `<ContextMenu>`.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="uk" />

Багатоколонкове випадне меню для сайтів із глибокою навігацією. Воно
керується конфігурацією — передайте масив `data` (дочірнього компонента
`<MegaMenuColumn>` немає). Використовуйте `MegaMenu` (автоматичний режим) або явні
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

Компактні картки для навігаційних центрів. `<NavCard>` здійснює перехід через
`to` + `linkComponent` (не `href`); `icon` має тип `ReactNode`.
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

Конструктор бічної навігації. `<DashboardLayout>` використовує його
всередині; ви можете застосовувати його окремо:

Керується властивістю `data` — масивом секцій, кожна з яких має
опційний `subheader` та масив `items` (активний стан визначається
автоматично з маршрутизатора):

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

Передавайте елементи іконок React напряму або передайте рядкові ключі іконок разом із мапою
`render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (без
`render.navIcon` рядкові ключі рендеряться як звичайний текст).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
— це явні варіанти макета.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="uk" />

Індикатор завантаження у верхній частині сторінки — відображається під час переходів
між маршрутами. Передайте йому поточний `pathname` (та за потреби `search`) з
маршрутизатора; індикатор завершується, коли ці значення змінюються:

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

Горизонтальний за замовчуванням; передайте `orientation="vertical"` для бічного
степера. `StepperActions` + `useStepper` забезпечують логіку переходу
далі/назад/скидання.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="uk" />

Окремого компонента `<Tab>` немає. Передайте масив `tabs`
об'єктів `{ value, label, content }` або скомпонуйте дочірні `<TabPanel>` —
`<Tabs>` будує панель вкладок зі значень `value` / `label` кожної панелі та
рендерить активну. `onChange` отримує нове значення напряму.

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

Хук `useTabs` керує станом активного значення, коли це потрібно
поза компонентом. Перевизначення теми `MuiTab` у Prism застосовують внутрішній
контур фокуса клавіатури (`outlineOffset: -4`) для `:focus-visible` /
`.Mui-focusVisible`, щоб рамки фокуса не обрізалися на обох краях усередині
прокручуваних смуг вкладок (`.MuiTabs-scroller`) без зміни області натискання.

Некеровані вкладки обирають доступний елемент. Якщо всі елементи вимкнено, активної
панелі немає. Керовані вкладки, чиє значення `value` відсутнє або вимкнене, також
залишають усі вбудовані панелі неактивними. Для попереднього перегляду лише для читання
або подання, що очікує гідратації, зберігайте вибір у керованому стані `value` та
`onChange`, рендерячи початковий вміст поза вимкненою смугою вкладок (або через
зовнішній `panelId`); подальше ввімкнення вкладок активує цей вибір. Передайте `panelId`
у `TabItem`, щоб зв'язати вкладку із зовнішньою панеллю, коли `content` не вказано,
та задайте `compactBelow` (`Breakpoint | number`), щоб вимірювати flex-слот смуги
вкладок (за винятком `action`) через `ResizeObserver` і перемикатися на `NativeSelect`
нижче порогового значення — з чистим перенесенням фокуса при зміні режиму, збереженням
вибору без виклику `onChange` та перемиканням ролей панелей на `role="region"`
(вкладки з можливістю закриття залишаються вкладками на будь-якій ширині).

Щоб окремі вкладки можна було закривати, встановіть `closable: true` для кожного
елемента та передайте `onClose(value)`. Іконка закриття є частиною цієї вкладки, а
клавіша **Delete** надсилає запит на закриття, коли вкладка у фокусі. Натискання кнопки
закриття не вибирає неактивну вкладку. `closeDisabled` блокує закриття, залишаючи
вибір доступним; `closeLabel` надає локалізовану доступну назву. Ті самі параметри
працюють і для дочірніх компонентів `TabPanel`. Закриття є запитом: код виклику
відповідає за підтвердження та видалення, а в керованому режимі — також за вибір.
Після видалення фокус переходить на наступну доступну вкладку або на попередню при
закритті останньої — лише якщо фокус залишався на вкладці, що закривається, або на
`document.body`. Переміщення фокуса в інше місце (або скасування відкладеного закриття)
скасовує очікуване відновлення фокуса вкладки, тому подальше видалення ніколи не
перехопить фокус. Коли всі вкладки видалено, код виклику має перевести фокус на
елемент створення або іншу логічну наступну дію. За замовчуванням вкладки не закриваються.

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
за допомогою `<ScrollSpySection id="…">` та зчитуйте поточну видиму секцію
з хука `useScrollSpy()` (`activeId`) для керування власною навігацією.
Універсального віджета навігації `<ScrollSpy items={…}>` немає:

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

Відстежує, яка секція перебуває в полі зору, через `activeId`. Використовується на
сторінках документації.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="uk" />

Прокручує вікно вгору щоразу, коли змінюється маршрут —
передайте поточний `pathname` з маршрутизатора:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Це скидає прокрутку під час навігації — це не плаваюча кнопка
«догори». Для неї дивіться хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="uk" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кросбраузерне стилізування нативної прокрутки. При точному вказівнику повзунок
прозорий у стані спокою та з'являється при наведенні на контейнер або фокусуванні з
клавіатури всередині. Зміна видимості не впливає на розмір області прокрутки.
Сенсорне введення та режим примусових кольорів (forced-colors) зберігають видимість
нативних елементів керування.

`autoHide` за замовчуванням має значення `true`; встановіть `autoHide={false}` для
постійного відображення повзунка. `hideScrollbar`, як і раніше, явно приховує смугу,
зберігаючи прокрутку. Спільний базовий CSS надає вкладеним областям із переповненням
таку саму поведінку.

## Поля введення та форми {#input--form}

### `Field` (простір імен: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="uk" />

`Field` — це **простір імен** інтегрованих із react-hook-form полів введення:
ви використовуєте `<Field.Text>`, `<Field.Select>`, `<Field.Number>` тощо,
а не єдиний поліморфний елемент `<Field>`. Кожне поле зчитує дані з
охоплюючого `FormProvider` із react-hook-form за `name`:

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

Кожне текстове поле розширює пропси `TextField` із MUI такими додатковими параметрами:

| Проп | Тип | Примітки |
| ---- | ---- | ----- |
| `name` | `string` | Прив'язується до поля react-hook-form (обов'язковий) |
| `rules` | `RegisterOptions` | Правила валідації react-hook-form для конкретного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Успадковано від MUI `TextField` |

Якщо обгорнути форму в [`<SchemaProvider>`](./forms.md), повідомлення
схеми Zod автоматично передаються у поля (з підтримкою i18n); `rules`
перевизначає правила для окремого поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="uk" />

Компактний чип статусу або категорії (це не HTML-елемент форми `<label>`).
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
Кольорові мітки `soft` обчислюють контрастність відносно своєї напівпрозорої
заливки, накладеної на поверхню `paper` теми, а не лише відносно самого кольору
`paper`. Вони підбирають тон із контрастністю щонайменше 4.5:1 для дрібного
тексту, за потреби використовуючи розширену тональну шкалу Prism. Це також
коректно обробляє пресети з інвертованими тональними ролями в темному режимі.
Мітки `inverted` використовують для порівняння власну білу поверхню.

Кольори залишаються прив'язаними до CSS-змінних теми та власного префікса.
Звичайні палітри MUI без відповідного тону або брендові кольори, які може
обчислити лише браузер, повертаються до семантичного тексту. `sx` може
перевизначити оформлення; змінюючи колір поверхні або тексту, перевіряйте
підсумкову контрастність. Завжди додавайте текстове позначення стану поруч із
кольором і використовуйте розбірливий розмір тексту в масштабованих
візуалізаціях.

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

Коли `debounce > 0`, обробник `onChange` викликається через указану кількість
мілісекунд після того, як користувач припиняє введення (він отримує чистий
рядок) — це позбавляє потреби підключати `useDebounce` у кожному місці
виклику. Кнопка очищення вже вбудована. `aria-label` задає доступну назву
поля незалежно від плейсхолдера, а `clearTooltip` підписує кнопку очищення.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="uk" />

`<DateRangePicker>` — це діалогове вікно, кероване хуком
`useDateRangePicker`: розгорніть повернуте хуком значення у пропси компонента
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

`variant` приймає значення `'input'` (за замовчуванням) або `'calendar'`;
передайте `translations` для локалізації діалогу (зокрема `loading`,
`loadError` і `retry` для бандлу `@mui/x-date-pickers`, що підвантажується на
вимогу під час першого відкриття діалогу — Escape та Cancel залишаються
активними під час завантаження, Apply очікує завантаження й валідації полів, а
помилка завантаження показує банер з `role="alert"` і кнопкою повтору). Також
експортується `<DateRangeInput>` — вбудована форма з двох полів, що відкриває
діалог за натисканням Enter або Пробілу та синхронізує зовнішні оновлення
`startDate`/`endDate` навіть під час завантаження.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="uk" />

Для полів тривалості (TTL, таймаути). Значення задає тривалість
**у секундах** (`null` = постійно/безстроково):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` отримує значення `number | null` (у секундах). Довільні значення
вимагають цілого числа в діапазоні `1..9999` (`/^\d+$/`); порожні, нульові,
від'ємні, дробові, записані в експоненційній формі або позадіапазонні чернетки
залишаються невалідними без виклику `onChange` — ані втрата фокусу, ані зміна
одиниці часу не відновлюють застаріле валідне значення. Невалідні чернетки
відображають видиме повідомлення з `role="alert"`, пов'язане через
`aria-describedby`, встановлюють нативну валідність обмежень через
`setCustomValidity` (блокуючи надсилання форми за натисканням `Enter`) та
синхронно сповіщають `onValidityChange?: (valid: boolean) => void`, щоб
батьківські форми й діалоги могли вимикати підтвердження, доки значення
`false`. Віддзеркалені батьківські оновлення залишають користувацький режим
відкритим для редагування навіть тоді, коли кількість секунд збігається з
пресетом, тоді як зовнішня зміна `value` замінює чернетку без округлення
непредставних значень (наприклад, `1.5` години відображається як `1.5` і
повідомляє `onValidityChange(false)`, доки не буде виправлено або замінено
пресетом).

Перемикач одиниць використовує `Select` від Prism зі скиданням фокусу (тож
скасування за `Escape` і повторне відкриття повертають рухомий фокус до
активного варіанта) з адаптивними розмірами `min(...)` і правилами
`whiteSpace: 'normal'` / `overflowWrap: 'anywhere'`, завдяки чому довгі
перекладені назви одиниць і повідомлення валідації `role="alert"` охайно
переносяться при ширині `320px` і 200% масштабі тексту без горизонтального
переповнення. Група пресетів має `aria-label={labels?.title ?? 'Duration'}`,
а flex-перенесення на базі `rem` запобігає обрізанню елементів керування.
Передайте `labels` (`DurationPickerLabels`), щоб локалізувати підписи пресетів
(`presets`), назви користувацьких одиниць (`hours`, `days`, `weeks`, `months`),
доступні імена полів (`amount`, `unit`) і повідомлення валідації
(`invalidAmount`, за замовчуванням `'Enter a whole number from 1 to 9999.'`).

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="uk" />

Випадний список країн за ISO 3166 із прапорами та пошуком. Він **не містить
вбудованих ресурсів** — споживач сам надає список `options` (і за потреби
функцію `getFlagSrc`); Prism не включає до бандлу довідників країн:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значення й подія зміни передають код ISO 3166-1 alpha-2 у нижньому регістрі
(передайте `null` для очищення, а також необов'язкові `worldwideValue` /
`worldwideLabel` для глобального варіанта). Усередині селектора назва кожної
країни озвучується **лише один раз** зі значення поля та видимого тексту
варіанта (обгортки прапорів і глобуса мають `aria-hidden="true"` з `alt=""`),
підписи варіантів охайно переносяться (`overflowWrap: 'anywhere'`) при
ширині `320px` і 200% масштабі тексту, а підписи ISO-кодів використовують
контраст `text.secondary`.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="uk" />

Текстовий редактор із форматуванням на базі TipTap і рендерер лише для читання.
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

Зміни передаються синхронно в транзакції редактора; затримуйте (debounce)
ресурсомістке збереження або попередній перегляд на боці хоста, а не
основну чернетку.
Вимкнені елементи панелі інструментів передають `disabled` безпосередньо до
`ButtonBase`, тому недоступні команди пропускаються під час навігації Tab і
не можуть бути активовані; `useToolbarState` обчислює `canUndo` та `canRedo`
незалежно, тож порожній стек скасування ніколи не блокує повторення дії.

Для менших бандлів, коли маршрут не потребує підсвічування синтаксису або редагування:

- Імпортуйте `Editor` із `@omnitron-dev/prism/components/editor/plain`, щоб
  отримати ті самі пресети панелі інструментів і звичайні редаговані блоки коду
  (зі збереженням атрибута мови блоку коду) без включення граматик lowlight
  або селектора мови до бандлу.
- Імпортуйте `TipTapRenderer` і `registerTipTapNode` із
  `@omnitron-dev/prism/components/tiptap-renderer` для відображення лише для
  читання без підтягування залежностей редактора.

Формат зберігання — JSON-документ TipTap: портативний між режимами
редагування та перегляду, придатний для індексації в повнотекстовому пошуку й
безпечніший за сирий HTML. (Рендерер експортується як `TipTapRenderer` —
зверніть увагу на велику літеру T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="uk" />

Використовуйте виділену точку входу для відображення збережених документів TipTap, Markdown або HTML. Імпортуйте таблицю стилів один раз у точці входу застосунку, якщо контент містить підсвічений код. Рендерер автоматично визначає формат за отриманим контентом.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Пропси: `content`, `compact`, `className`, `sx`,
`markdownComponents` і `routerLinkComponent` (передайте `Link`, обізнаний із
маршрутизатором, щоб внутрішні посилання залишалися на боці клієнта).

Для рендерингу Markdown і санітизованого HTML без граматик підсвічування
синтаксису імпортуйте `MarkdownView` (із `MarkdownProps`) з
`@omnitron-dev/prism/components/markdown-view` — він виконує ланцюжок `rehypeRaw` →
`rehypeSanitize` → користувацькі `rehypePlugins`, підтримує `embeddedMedia="text"`
та опційний `math` (відкладено завантажуючи KaTeX разом із
`@omnitron-dev/prism/components/research/styles.css` для `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` і блоків із позначкою `math`/`latex`/`tex`, захищаючи
грошові значення на кшталт `\$5` і копіюючи чистий TeX у буфер обміну), але не
включає `rehype-highlight` (`Markdown` у `content-renderer` обгортає
`MarkdownView` із підсвічуванням синтаксису та використовує той самий проп `math`).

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
shortcut?, onSelect }`. Підтримується нечіткий пошук за заголовком і ключовими
словами, навігація стрілками + Enter, а Esc закриває палітру. Передайте `open` /
`onOpenChange` для керованого режиму.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="uk" />

Панель фільтрів над адміністративними таблицями з типами фільтрів `search`,
`select`, `multi-select`, `date-range`, `boolean` та `number-range`. Стан
централізовано: оголосіть `filters` (`FilterConfig[]`), зберігайте єдиний
об'єкт `values` і оновлюйте його через єдиний `onChange`:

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

Кожен фільтр описується як `{ key, type, label, options?, … }`. Модуль
також експортує `AdminDataTable`, `StatusChip` і `AmountCell` для
адміністративних таблиць (або імпортуйте лише `AdminDataTable` з
`@omnitron-dev/prism/components/admin-filters/admin-data-table` та лише `StatusChip`
з `@omnitron-dev/prism/components/admin-filters/status-chip`, щоб не тягнути
повну панель фільтрів і barrel-експорт іконок у чанк маршруту). Передайте
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) до
`AdminDataTable`, щоб локалізувати чекбокси вибору рядків та оголошення про
вибір. (Експорту `<AdminFilters>` і вбудованого збереження як подання
немає.) Елементи керування переносяться в межах доступної ширини. Фільтр
`search` розтягується, заповнюючи вільний простір; селекти та фільтри діапазону
стискаються до того, як спричинять переповнення. Використовуйте одне поле
пошуку з debounce на панель — очікувані відкладені зміни прив'язані до свого
`searchKey`, тож перемикання полів пошуку, отримання зовнішніх оновлень `values`
або виклик скидання негайно скасовують застарілі відкладені правки;
віддзеркалені відправлення залишають новіші натискання клавіш недоторканими, а
спрацювання об'єднує актуальні значення непошукових фільтрів без перезапуску
таймера debounce при сторонніх рендерах фільтрів.

Діапазони дат зберігають `<key>From` і `<key>To`, а числові діапазони —
`<key>Min` і `<key>Max`. Оновлення діапазону дат передає обидві межі в одному
виклику `onChange`, зберігаючи значення інших фільтрів. Передайте
`dateRangeTranslations` і `dateRangePickerTranslations` до `<FilterToolbar>`, щоб
локалізувати поля `date-range` та спливні календарі; `placeholder` на
конкретному записі `date-range` перевизначає спільний плейсхолдер діапазону
дат. Перемикачі-чипи `boolean` виставляють `aria-pressed` і охайно
переносяться через `multilineChipSx` (`minHeight: '2rem'`), тоді як фільтри
`number-range` рендерять семантичні `<fieldset>`/`<legend>` з автопідлаштованою
сіткою полів `min`/`max` (`aria-label="<label> min"` / `"<label> max"`), які
залишаються розбірливими при ширині `320px` і 200% масштабі тексту. Неповний
діапазон, зокрема числовий нуль, вважається активним і може бути скинутий.
`onReset` дає змогу хосту відновити власні значення за замовчуванням.

## Макет та утиліти {#layout--utility}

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

Використовуйте `width` для прив'язок зліва/справа та `height` для прив'язок зверху/знизу (попередньо визначеного пропса `size` немає). Варіанти задаються через пропс `variant`:
- `temporary` (за замовчуванням) — накладається поверх вмісту, закривається при кліку на фон
- `persistent` — зсуває вміст
- `permanent` — завжди видима

Тимчасові висувні панелі автоматично встановлюють `aria-labelledby` на видимий заголовок `title`, якщо ви не передасте `PaperProps['aria-label']` або `PaperProps['aria-labelledby']`. Передайте `closeLabel` (за замовчуванням `'Close drawer'`), щоб локалізувати кнопку закриття `44×44` у заголовку; значення `transitionDuration={0}` застосовується автоматично, коли активний параметр `prefers-reduced-motion: reduce`. Передайте `returnFocusRef` та `fallbackFocusRef` (окремий ref або впорядкований масив ref, наприклад `[viewportRef, searchRef]`), щоб делегувати відновлення фокусу при закритті хуку `useOverlayFocusReturn`, який перевіряє видимість відносно `visualViewport`, обрізаючих предків прокрутки та сусідніх елементів, що перекривають ціль, перш ніж вибрати перший видимий елемент.

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="uk" />

Обгортка для вмісту з вертикальним стеком (узгоджений `gap` між секціями, необов'язковий `fill`). Вона **не** рендерить шапку із заголовком або хлібними крихтами — скомпонуйте `<Breadcrumbs>` + заголовок над нею або використайте макет. Для хлібних крихт використовуйте окремий компонент `<Breadcrumbs>` (див. вище):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="uk" />

Використовуйте `DocSidebar` для сторінок і `DocSectionNav` для заголовків у межах поточної сторінки. Надайте кожній сторінці стабільний ідентифікатор та `href`, щоб її можна було відкрити в іншій вкладці. Передайте ідентифікатор поточної сторінки як `activeId`. Для розділу, який лише групує теми, передайте `children` і не вказуйте `href`.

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

У статичному макеті Lumen компонент `DocSidebar` автоматично реєструє ініціалізатор для поточної сторінки. Власний індекс може використовувати таку саму поведінку. Розмістіть його кореневий елемент **всередині** прокручуваного `nav` або `aside`. Використовуйте стабільний заголовок та ідентифікатор першого елемента на сервері й клієнті.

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

Lumen збирає по одному ініціалізатору на документ. Він враховує фокус клавіатури, фрагментні цілі в бічній панелі та ручне прокручування читача. Серверний хук повертає порожній об'єкт без рендерера-збирача або коли функцію вимкнено. Якщо скрипти вимкнено, поточне посилання залишається позначеним і придатним для використання.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="uk" />

`<Accordion>` керується конфігурацією — передайте масив `items` (дочірнього компонента `<Accordion.Item>` немає). За замовчуванням відкривається лише одна панель; передайте `multiple`, щоб дозволити відкриття кількох панелей одночасно:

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

Структура елемента: `{ id, title, subtitle?, content, icon?, disabled? }`. Також експортується зручна обгортка `<SimpleAccordion>`; вона призначає детерміновані `id` та `aria-controls` на основі `useId()` для `AccordionSummary`, зберігаючи будь-який зовнішній `id` для прямого посилання незмінним під час SSR та гідратації.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="uk" />

Модуль `animate` експортує `AnimateBorder` — компонент `Box` з анімованою градієнтною рамкою — та `MotionLazy`, провайдер, який ліниво завантажує можливості framer-motion (універсальної обгортки для анімації появи на кшталт `<Animate type="fade-up">` немає):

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

Вбудовує SVG і застосовує колір через CSS-маску (за замовчуванням використовує `currentColor` — передайте будь-який CSS-колір, наприклад токен теми через `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Дозволяє тонувати іконки без експорту окремих копій для кожного кольору.

### Висувна панель налаштувань — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="uk" />

Вбудована панель налаштувань застосунку (режим теми, макет, пресет кольорів). Обгорніть застосунок у `<SettingsProvider>`, змонтуйте `<SettingsDrawer>` один раз і відкривайте його через хук `useSettingsDrawer` — єдиного компонента `<Settings>` із пропсами `open`/`onClose` немає:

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

Стан зберігається у сховищі налаштувань Prism (`useSettingsStore` з `@omnitron-dev/prism/state`) із записом у localStorage. Передайте `labels` до `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`, `close`, `mode`, `colorMode`, `light`, `dark`, `system`), щоб локалізувати заголовок панелі (прив'язаний до `aria-labelledby` контейнера paper), елементи керування панелі та назви режимів теми.

### Журнал змін — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="uk" />

Рендерить стрічку змін (єдиного компонента `<Changelog>` немає — скомпонуйте `<ChangelogTimeline>` з дочірніх елементів `<ChangelogEntry>`):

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

- **Керування фокусом** — `useFocusTrap` у модальних вікнах і висувних панелях, `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) при закритті.
- **Клавіатурну навігацію** — повноцінну підтримку для меню, вкладок, покрокових індикаторів, палітри команд і лайтбокса.
- **ARIA-ролі** — коректні атрибути `role` / `aria-*`.
- **Текст для екранних дикторів** — стильовий хелпер `srOnly`, `SkipLink` та `announceToScreenReader` (`@omnitron-dev/prism/core`) для кнопок лише з іконками й індикаторів стану.
- **Зменшення руху** — анімації враховують `prefers-reduced-motion`.

Кнопки, поля введення та селекти успадковують основу доступності MUI v9, яка відповідає стандарту WCAG 2.1 AA з коробки.

## Рефи (React 19) {#refs-react-19}

Кожен компонент Prism надає доступ до свого базового DOM-елемента через стандартний пропс `ref`. React 19 передає `ref` безпосередньо через пропси — **жодної обгортки `forwardRef`** немає, і в місцях виклику у споживачів також не потрібен `React.forwardRef`.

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

Компоненти, які надають імперативний хендл, додають його тип через поле `ref?: Ref<HandleType>` в інтерфейсі своїх пропсів — така сама зручність у місці виклику, без зайвого шаблонного коду `useImperativeHandle` на стороні споживача.

## Пропси слотів MUI v9 {#mui-v9-slot-props}

Для компонентів зі слотами (`<TextField>`, `<Select>`, `<Autocomplete>`, …) Prism повторно експортує API `slotProps` із MUI v9. Застарілі форми `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` досі працюють для зворотної сумісності, але виводять попередження про застарілість у режимі розробки MUI v9 — переходьте на `slotProps={{ input: { … } }}` тощо під час роботи з кожним компонентом-споживачем.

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

Використовуйте загальний реекспорт компонентів (barrel) для наведених нижче елементів керування. В [індексі пакета](../../reference/api-index.mdx) перелічено окремі точки входу для більших модулів, таких як карта та редактор досліджень.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Додаткові експорти {#also-exported}

Ці компоненти експортуються з `@omnitron-dev/prism/components`, але не мали окремого розділу вище. Вони наведені з реальними сигнатурами замість вигаданих прикладів — головне тут те, що вони існують.

### Списки та макет {#lists-and-layout}

| Компонент | Сигнатура | Опис |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Віртуалізований список на базі `@tanstack/react-virtual`. Вимірює рядки під час монтування, тому **змінна висота працює коректно**, а рядок може розширюватися без порушення прокрутки. Зберігайте `getKey` стабільним і передавайте новий масив `items` при зміні порядку, щоб кешовані вимірювання рядків зберігалися під час прокрутки та сторонніх ререндерів батьківського компонента. Задайте `maxHeight`, коли батьківський контейнер не обмежений за висотою, наприклад усередині Dialog (застосовує `contain: 'content'` замість `'strict'`, щоб вьюпорти з автовисотою залишалися видимими). `onEndReached` вимірює реальну відстань прокрутки відносно `loadMoreThreshold` і спрацьовує один раз за кожне досягнення порога (і знову, якщо доданий хвіст залишається в межах діапазону) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Обгортає кожен прямий дочірній елемент у комірку сітки |
| `ContentRoot` | стилізований `div` | Типографічний контейнер, у який рендерер контенту виводить вміст |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навігація документацією](#doclayout) з необов'язковою компактною рейкою |

### Контент {#content}

| Компонент | Сигнатура | Опис |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (у `@omnitron-dev/prism/components` і `content-renderer`) додає підсвічування синтаксису; `MarkdownView` експортується **лише** з `@omnitron-dev/prism/components/markdown-view` (не з `@omnitron-dev/prism/components`) і рендерить очищений Markdown + HTML без граматик підсвічування; обидва приймають `math` для лінивого завантаження KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Один емодзі з набору без завантаження всього датасету пікера (окремий підшлях `@omnitron-dev/prism/components/emoji`; стан помилки завантаження SVG Twemoji залишається ізольованим для кожного гліфа `native`) |
| `FlagIcon` | `{ code?, src?, alt?, … }` | Прапор країни, який використовується в `CountrySelect` / `Field.CountrySelect`. Для самостійного використання вказуйте локалізований `alt` (якщо його пропустити, значенням за замовчуванням стане `code` у верхньому регістрі, тоді як явний `alt=""` залишає іконку декоративною навіть за наявності `code`); якщо `src` відсутній або не завантажується, іменований прапор зберігає `role="img"` та `aria-label` на резервному `<span>` із SVG-глобусом з `aria-hidden="true" focusable="false"`, а зміна `src` скидає стан помилки |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, який повертається до резервної іконки, якщо джерело не вдається завантажити |

### Зворотний зв'язок та накладання {#feedback-and-overlays}

| Компонент | Сигнатура | Опис |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Сповіщення всередині потоку сторінки, а не на її краю. Щодо помилок форм див. політику в розділі [Форми](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для інтерфейсів, над якими немає `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Спливне вікно (popover), для якого створено `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Аватари з накладанням та лічильником переповнення |

### Графіки {#charts}

| Компонент | Сигнатура | Опис |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Рядки легенди, придатні для використання окремо від графіка |
| `ChartLoading` | `{ sx, className, type }` | Скелетон у формі графіка |

### Внутрішні компоненти навігації {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` і `NavSectionMini` складають навігаційний API та задокументовані вище. Деталі, з яких вони зібрані — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — експортуються, щоб проєкт міг побудувати структуру навігації, яку не покривають чотири пресети. Використовуйте їх лише в таких випадках; готові пресети вже містять усю поведінку доступності.

### В інших розділах {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` та `MapCoverageLayer` мають власну сторінку: [Карти](./maps.md). Поля введення `Field.*` описані в розділі [Форми](./forms.md).

## Дослідницькі документи {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="uk" />

`@omnitron-dev/prism/components/research` додає шлях Markdown зі збереженням вихідного коду → типізований документ → React (а також експортує автономний компонент `ResearchDiagram` із підтримкою `embeddedMedia?: 'inline' | 'text'`, щоб допускати суворо текстові блок-схеми до завантаження Mermaid, залишаючи рушії, відмінні від Mermaid, у вигляді блоків вихідного коду). Імпортуйте `@omnitron-dev/prism/components/research/styles.css` один раз. Він підтримує GFM, стабільні Unicode-якорі заголовків, виноски, вкладки, KaTeX та суворі діаграми Mermaid. `parseResearchMarkdown(source, documentId)` повертає дерево документа, структуру заголовків і діагностику; атрибути вузлів зберігають позиції у вихідному тексті.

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

Використовуйте `$...$` / `$$...$$` для формул, блок коду `mermaid` для діаграм і блок коду `prism` із вмістом `{"type":"quantity","version":1,"props":{"value":3}}` для зареєстрованого віджета. `:::note`, `:::warning` та `:::tabs` із вкладеними `:::tab{label="..."}` використовують синтаксис директив. Користувацькі віджети — це звичайні React-компоненти, що належать хосту, із явною версійованою валідацією пропсів. Вихідний документ не може імпортувати JavaScript, реєструвати компоненти або надавати доступ. Реєстри належать кожному окремому документу, а не спільному стану процесу. `TipTapRenderer` також надає `nodeRenderers` та `inheritRegisteredNodes`; наявні глобальні реєстрації залишаються підтримуваними за замовчуванням, тоді як `ResearchDocument` вимикає успадкування.

Сирий HTML і непідтримувані конструкції залишаються інертними та супроводжуються діагностикою вихідного коду. Непідтримувані рушії діаграм зберігають свій вихідний код; Pintora не інтерпретується як Mermaid. TeX виконується з вимкненим режимом довіри та обмеженнями на розгортання макросів і розмір. Вихідний код Mermaid не може змінювати конфігурацію рендерера; відрендерений SVG очищується та відображається як ізольоване SVG-зображення, зберігаючи стилі макета без вставки контрольованого документом CSS на сторінку. Активні елементи та посилання видаляються; межа зображення у браузері вимикає виконання скриптів і завантаження зовнішніх ресурсів. Зміни теми виконуються послідовно. Діаграми центруються аж до своєї природної ширини та зменшуються до 75% на вузьких екранах перед появою горизонтального прокручування; користувацькі рендерери можуть повторно використовувати `diagramMediaStyle(viewBox, fit)` і `useDiagramFontRevision(fontFamily)` із `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"` під час рендерингу вмісту, який використовує явні якорі заголовків `{#id}`, фрагментні посилання з просторами імен та виноски в стилі Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вкладені виноски з додатковими двокрапками, буквальні непарні відкривальні маркери, непошкоджені блоки коду всередині коду/математики/сирого HTML та виноски одразу після завершеного HTML-коментаря або простого парного `<div>`). Для рендерингу недовірених або приватних повідомлень `Markdown` із `@omnitron-dev/prism/components/content-renderer` та `MarkdownView` із `@omnitron-dev/prism/components/markdown-view` підтримують `embeddedMedia="text"`, щоб відображати описи зображень, залишаючи звичайні посилання клікабельними. Обмеження на вихідний код, AST, блоки й ребра обмежують прийняті вхідні дані, **а не час виконання**: Mermaid працює в головному потоці браузера. Віджети, що належать хосту, повинні самостійно дотримуватися політик хоста щодо доступності, ресурсів, мережі та дозволів. Цей рендерер забезпечує відображення, а не перевірку доведень чи предметно-специфічну семантику доведень. Хост володіє незмінним ідентифікатором ревізії, перевіркою дайджесту, авторизацією та публікацією. Невідомі або збійні блоки зберігають вихідний код, а не маскуються під успішну перевірку.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="uk" />

Блочно-орієнтований науковий редактор на основі Tiptap/ProseMirror, який використовує той самий контракт Markdown, формул, діаграм і віджетів, що й `ResearchDocument`.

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

`initialSource` навмисно є лише початковим значенням, а не контрольованим рядком на кожне натискання клавіші. Замінюйте React `key` під час завантаження іншої редакції або явного узгодження конфлікту. `onChange` отримує синхронний незмінний знімок `ResearchSnapshot` (`format`, `blocks`, `getSource()`); операція збереження не чекає на відкладене оновлення (debounce). Зберігайте повернутий Markdown, а не внутрішній JSON ProseMirror. Хост володіє ревізіями, авторизацією, запитами на збереження, конфліктами та спільною роботою.

| Проп | Призначення |
| ---- | ----------- |
| `initialSource` | Початковий Markdown. Для незмінених блоків зберігається оригінальний вихідний текст. |
| `onChange` | Знімок транзакції; зберігайте останній знімок у `ref`, щоб уникнути повторного рендерингу всього застосунку. |
| `ref` | `getSnapshot()`, `focus()` і `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Блокує як елементи керування, так і редаговану поверхню. |
| `maxSourceLength` | Обмеження довжини вихідного коду в кодових одиницях UTF-16, обмежене глобальним лімітом парсера дослідницьких документів. |
| `labels`, `previewLabels` | Підписи елементів керування редактора та спільного наукового попереднього перегляду. |
| `widgets` | Явний реєстр `ResearchWidgets` з обмеженою областю дії. |
| `insertions` | Додаткові шаблони блоків `{ id, label, source, keywords? }`, надані хостом. |
| `blockControls` | Показувати одну контекстну панель керування блоком збоку (за замовчуванням `true`). Клавіатурні команди залишаються доступними, коли її приховано. |
| `className`, `sx` | Налаштування зовнішнього вигляду, сумісне з темою. |

Введіть `/` у порожньому абзаці, щоб відкрити палітру вставки. Заголовки, списки, списки завдань, код, вбудовані формули та прості таблиці GFM мають редаговану структуру. Блокові формули, діаграми, зареєстровані віджети та непідтримуваний синтаксис зберігають вихідний код як атомарні блоки з науковим попереднім переглядом і діалогом редагування вихідного коду. Контекстна бічна панель пропонує вставку та меню блока біля блока під курсором або вибраного блока. Перетягніть маркер, щоб змінити порядок; на сенсорних пристроях використовуйте меню. Комбінація Ctrl/Command + Alt + Up/Down переміщує поточний блок без вказівника. Усі три способи використовують спільні транзакції ProseMirror на основі ідентифікаторів, відхиляють застарілі ідентифікатори та зберігають курсор усередині переміщеного абзацу. Кожна окрема операція з блоком є незалежним кроком скасування, відокремленим від сусіднього введення тексту. Підписи `blockMenu` та `dragBlock` можна локалізувати. Для документа монтується лише одна бічна панель; науковий вміст не копіюється в друге редаговане DOM-дерево. Редагування всього документа та вихідного коду блока є явними операціями. Перемикання в режим `readOnly` закриває відкриті діалоги редагування та блокує команди транзакцій. Непідтримувані об'єднання комірок у таблицях та операції, що перевищують бюджет, відхиляються, а не тихо вирівнюються чи обрізаються; якщо фільтр ProseMirror відхиляє транзакцію редагування документа, вихідного коду блока або посилання, редактор генерує подію `source_rejected` і залишає діалог відкритим зі збереженим введенням користувача.

Незачеплені блоки зберігають оригінальні символи кінця рядка та синтаксис. Відредаговані підтримувані блоки серіалізуються з екрануванням Markdown. Це **не** є гарантією побайтового збереження після кожного редагування: перенесення через HTML-буфер обміну може канонізувати звичайний Markdown. Атоми формул, непрозорий науковий вихідний код і підтримуване форматування зберігаються. Посилання у стилі виносок (reference-style), вирівняні таблиці та невідомі конструкції залишаються блоками вихідного коду замість деструктивної апроксимації. Ідентифікатори блоків сеансу не є стабільними ідентифікаторами публікації чи цитування; зберігайте незмінний ідентифікатор редакції та локатори вихідного коду в моделі застосунку.

Науковий попередній перегляд активується поблизу області перегляду. React не виконує повторний рендеринг батьківського документа для кожної транзакції; серіалізація незмінених блоків кешується за незмінним вузлом ProseMirror. Серіалізація та структурна перевірка все одно мають витрати, пропорційні розміру документа, а подання вузлів React мають власну вартість. Вимірюйте затримку введення в браузері окремо від парсингу чи серіалізації; жодних гарантій сталого часу редагування або довільного розміру документа не надається.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="uk" />

Налаштовувана поверхня React Flow для типізованих зв'язків знань. Модель даних не залежить від координат вузлів React Flow. Зв'язок є повноправним вузлом з упорядкованими, іменованими вхідними та вихідними входженнями; він не сплющується у непов'язані попарні ребра.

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

Компонент не засвідчує зв'язок. Хост визначає, чи представляє він цитування, гіпотезу, виведення або інший зв'язок. Повторювані учасники в різних ролях зберігаються, а цикли дозволені. Валідація вхідних даних відхиляє дубльовані ідентифікатори та висячі посилання. Ідентифікатори сутностей і зв'язків мають незалежні простори імен.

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
| `edgeLabelGap` | Мінімальний проміжок у просторі полотна між виміряними мітками ролей і вузлами; за замовчуванням 8. |
| `edgeLabelMaxWidth` | Максимальна ширина мітки до перенесення рядків, в одиницях полотна; за замовчуванням 240. |
| `className`, `sx` | Стилізація та інтеграція з темою. |

Індекс із пошуком і мапа мають спільний вибір. Елемент розгортання відкриває доступну повноекранну робочу область, діалог якої отримує доступну назву з видимого заголовка графа (`aria-labelledby`), зберігаючи при цьому вибір і макет; клавіша Escape або кнопка згортання закриває діалог і повертає фокус клавіатури на кнопку розгортання (`labels.title`, `labels.expand` та `labels.collapse` локалізують ці елементи керування). Доступні з клавіатури елементи керування індексом і подання списком надають альтернативу просторовій навігації. Обмежений окіл допускає зв'язок лише разом з усіма його кінцевими точками. Інтерфейс явно повідомляє про пропущені зв'язки. Великий граф починається з індексу, з якого користувач обирає окіл; відсутнє ребро в цьому поданні не означає відсутності зв'язку. Передавайте лише авторизовані дані: цей бюджет відображення не є контролем доступу, обмеженням сховища або заміною серверної пагінації. Стандартна сітка є детермінованим початковим макетом, а не причинно-наслідковим упорядкуванням. Використовуйте `entityNodeId` та `relationNodeId` під час передачі координат.

Мітки ролей використовують один спільний вимірюваний шар розміщення. Кожне впорядковане входження зберігає свій повний текст та ідентифікатор, включно з повторюваними учасниками. Prism вимірює відрендерений прямокутник мітки, переносить довгі назви ролей і розміщує прямокутники так, щоб вони не перекривали інші мітки та вузли. Зміщені мітки мають пунктирну лінію-виноску до середини власного шляху. Розміщення є детермінованим для виміряної геометрії; воно не гарантує глобально мінімального макета та не кодує семантичний пріоритет через позицію.

Компонент перераховує розміщення, коли змінюються шляхи, текст, шрифти або розміри вузлів. Панорамування та масштабування трансформують ту саму геометрію простору. Елемент припасування до області перегляду враховує мітки за межами вузлів; подальші редагування зберігають область перегляду користувача. Усі допущені ребра залишаються змонтованими, щоб відсікання за областю перегляду не могло непомітно відкинути ролі або змінити їхнє розміщення. `visibleBudget` і надалі обмежує допущену проєкцію інцидентності. Виберіть лінію, щоб оглянути її зв'язок і повний упорядкований список портів; індекс із пошуком залишається клавіатурною альтернативою. Використовуйте `useKnowledgeNavigation` із `@omnitron-dev/prism/components/knowledge-graph` для керування вкладеною навігацією по околу (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) зі збереженням фокуса.

### Вибір рушія та межі застосування {#engine-choices-and-scope}

Науковий редактор розширює наявний стек Tiptap/ProseMirror, уникаючи другої несумісної моделі документа. BlockNote надає готовий блоковий досвід на базі ProseMirror; Lexical пропонує іншу систему стану редактора та плагінів; Slate/Plate, Milkdown, Editor.js і Quill мають інші контракти інтеграції. Жоден із них не є автоматично швидшим для цього навантаження. Обраний підхід об’єднує в межах одного контракту дизайн MUI, що належить хост-застосунку Prism, збереження Markdown і науковий рендеринг. Підписки на транзакції та ізольований рендеринг React спроєктовані з урахуванням [рекомендацій щодо продуктивності Tiptap](https://tiptap.dev/docs/guides/performance).

Для інтерактивних діаграм зв’язків з можливістю інспектування використовується React Flow. Його [рекомендації щодо продуктивності](https://reactflow.dev/learn/advanced-use/performance) визначають використання стабільних компонентів вузлів, мемоізованих проєкцій та обмежених подань. Рендерери на основі Canvas або WebGL, як-от Cytoscape чи Sigma, залишаються можливими варіантами на рівні хост-застосунку для агрегованих оглядів після вимірювання реального масштабу. Поточний компонент не є необмеженим полотном на мільйон вузлів або рушієм семантичного виведення. Обидва компоненти підтримують підписи, дані, політики та реєстри розширень, що належать застосунку; жоден із них не вимагає конкретного предметно-орієнтованого бекенду.

Дослідницький редактор Prism — це незалежно реалізований інтерфейс на відкритому ядрі Tiptap/ProseMirror. Він не містить платного шаблону Tiptap Notion. Стиль взаємодії з блоками не є форматом зберігання або моделлю доведення. Спільна робота в реальному часі, постійні ідентифікатори блоків, офлайн-чернетки, предметно-орієнтовані семантичні команди та перевірка доведень потребують явних протоколів хост-застосунку й не маються на увазі під елементами керування блоками. Браузерний набір приймальних тестів охоплює реальне перетягування, переміщення з клавіатури, вузькі темні макети, доступність і точні зліпки серіалізованого вихідного коду. Окремий тестовий зразок набору тексту на 2000 блоків фіксує часові інтервали від beforeinput до кадру анімації; це локальні діагностичні вимірювання, а не польовий показник INP або заява про найшвидший редактор.

### Додаткові експортовані компоненти {#additional-exported-components}

| Компонент / допоміжна функція | Точка входу | Призначення |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Селектор емодзі з пошуком (набір даних ~80 кБ у gzip; імпортуйте через підшлях, щоб обмежити завантаження межами маршруту) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Рендерер окремого гліфа емодзі без пошукового каталогу селектора |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Санітизований рендерер Markdown + HTML без граматик підсвічування синтаксису (підтримує `math` для лінивого завантаження KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Зображення зі збереженням співвідношення сторін і доступні кнопки дій для аватарів/банерів (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Ізольовані поля форм для завантаження файлів без селекторів дати/часу та бандлів редактора |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Багаторазові стилі мобільного нижнього аркуша нижче `sm` для `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Опціональний допоміжний стиль для чипів, що переносить довгі підписи без пробілів, зберігаючи нестиснутими іконки та кнопки видалення |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Автономний блок діаграми Mermaid зі списком дозволених текстових блок-схем `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Розташування підписів на карті без перекриття з урахуванням пріоритетів навколо елементів керування MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Структуроване відображення TipTap лише для читання без залежностей редактора |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Доступна таблиця числового порівняння зі спільним діапазоном і різними SVG-фігурами |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Доступна панель пагінації з непрозорим курсором (`first`, `previous`, `next`, `pending`, `labels`, `status`) та збереженням фокуса |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Незалежні від сервера допоміжні функції точного форматування десяткових чисел і сум монет (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Незалежна від сервера фабрика монітора оновлень без React або MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Горизонтальна стрічка елементів із CSS scroll-snap, адаптивною шириною `itemWidth` та стрілками прокручування, що реагують на наведення |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Чип статусу зворотного відліку з урахуванням локалі, що переходить через стани `later` → `soon` → `urgent` → `overdue` і має підказку `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Слот розміщення у форматах `tile`/`banner`/`compact` із можливістю згортання та станом завантаження, що зберігає макет |
| `useAccordion` | `@omnitron-dev/prism/components` | Допоміжний хук стану для керованого та некерованого акордеона |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Імперативний тригер межі помилок та допоміжні функції розбору кадрів стека |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Плагін спойлерів Markdown і допоміжні функції перетворення HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Налаштовувані примітиви та розширення панелі інструментів TipTap |

## Вибірковий імпорт компонентів {#opt-in-component-imports}

Console імпортує свої компоненти через виділені точки входу пакета. Кожна точка входу в опублікованій збірці містить як JavaScript, так і декларації типів, тож застосунки можуть використовувати навігацію, зворотний зв’язок і таблиці даних без завантаження карт або текстових редакторів.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Незалежно можна імпортувати такі групи компонентів:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (а також виділені підшляхи таблиць стилів `*/styles.css` для `content-renderer`, `knowledge-graph`, `map`, `research` та `research-editor`).

Використовуйте `@omnitron-dev/prism/core` (або `@omnitron-dev/prism/core/ltr` для застосунків із фіксованим LTR-напрямком без `stylis-plugin-rtl`) для `PrismProvider` і його базових хуків, `@omnitron-dev/prism/ui` для легких примітивів MUI v9 і `PrismDatePicker`, `@omnitron-dev/prism/layouts` для компонування макетів, `@omnitron-dev/prism/state` для сховищ стану, `@omnitron-dev/prism/netron` для RPC і захисників автентифікації, а також незалежні від сервера `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, щоб уникати залежностей клієнтського UI. Кореневий barrel-файл залишається сумісним, проте вибіркові імпорти дають споживачу точніший контроль над графом залежностей.

## Дивіться також {#see-also}

- [Блоки](./blocks.md) — повносторінкові композиції, побудовані з компонентів
- [Макети](./layouts.md) — компоненти оболонки
- [Форми](./forms.md) — `<Field>` + форми на основі схем
- [Каталог хуків](./hooks-catalog.md) — усі 55 хуків React
- [Тема](./theme.md) — кольори, типографіка, темний режим
