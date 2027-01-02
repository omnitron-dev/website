---
sidebar_position: 2
id: "uk/frontend/prism/components"
slug: "/uk/docs/frontend/prism/components"
title: "Каталог компонентів"
description: "Покомпонентний довідник віджетів у Prism."
locale: "uk"
canonicalId: "frontend/prism/components"
canonicalSha256: "6d5991d519077381"
---

# Каталог компонентів {#components-catalog}

Виберіть завдання, випробуйте приклад і відкрийте **Вихідний код**, щоб переглянути TypeScript.
Довідник залишається доступним навіть із вимкненим JavaScript.

| Завдання | Перейти до |
| --- | --- |
| Пояснити помилку або показати прогрес | [Статус і зворотний зв'язок](#status--feedback) |
| Запропонувати перезавантаження без втрати чернетки | [Повідомлення про оновлення](#update-notices) |
| Показати записи | [Відображення даних](#data-display) |
| Переходити між екранами | [Навігація](#navigation) |
| Зібрати введені дані | [Форми](#input--form) |
| Упорядкувати сторінку | [Утиліти компонування](#layout--utility) або [макети сторінок](./layouts.md) |
| Зібрати робочий простір для документів | [Макет документа](#doclayout) або [дослідницькі робочі простори](./research.md) |

Використовуйте [блоки](./blocks.md) для готових секцій екрана.
Перед інтеграцією компонента перевірте [імпорти](#per-component-subpaths) і [клавіатурну поведінку](#accessibility--across-the-catalog).

## Статус і зворотний зв'язок {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Цей приклад запускається у валідному стані. Натисніть **Показати помилку валідації**, щоб оглянути
`FormAlert`; повідомлення стосується цього прикладу.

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
| `onClose` | `() => void` | — | Колбек закриття (відображає кнопку закриття лише коли `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Візуальна насиченість |
| `icon` | `ReactNode \| false` | (визначається автоматично) | Перевизначення (або `false`, щоб приховати) |
| `closable` | `boolean` | `false` | Показувати кнопку закриття (обов'язково, щоб `onClose` відображав кнопку) |

**`<FormAlert>`** — це канонічна поверхня для **вбудованих** помилок
форми — toast/snackbar зарезервовані для тимчасових фонових
подій. За замовчуванням використовується `severity="error"`; передавайте повідомлення як
**children** (властивості `error` немає). Коли увімкнено `autoScroll`, компонент
дотримується `prefers-reduced-motion: reduce` (використовує `behavior: 'instant'` замість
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

### Повідомлення про оновлення {#update-notices}

Залишайте редактор змонтованим, коли надходить нова збірка. Створюйте один монітор на
застосунок і відображайте його повідомлення над маршрутизатором. Зчитувач належить
вашому застосунку. У цьому прикладі сервер публікує `{ "version": "…" }`
за адресою `/build.json`, а HTML містить відповідний `<meta name="build">`.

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

Наведений вище зчитувач лише порівнює ідентифікатори збірок. Для обслуговування використовуйте довірену
кінцеву точку статусу, яка явно авторизує або завершує блокування. Вирішіть, як
відображати кожен стан, перш ніж вмикати блокувальну реакцію.

| Знімок | Що бачить користувач | Коли змінюється |
| --- | --- | --- |
| `current` | Жодного повідомлення | Також початковий серверний знімок перед першим зчитуванням. |
| `scheduled` | Неблокувальне оголошення | Необов'язковий `checkAt` у мілісекундах епохи запитує повторне зчитування. Його досягнення не може розпочати блокування. |
| `holding` | Модальне вікно з обов'язковим `title` | Підтверджений статус або `updates.hold(data)` після автентифікованої відмови на обслуговування. |
| `unconfirmed` | Блокувальне повідомлення залишається відкритим | Зчитування не вдалося або зникло з'єднання під час блокування. Запропонуйте `updates.refresh()`. |
| `available` / `load-error` | Неблокувальне повідомлення з наданою вами дією | Інша збірка або помилка попереднього завантаження Vite. Сама лише помилка ресурсу не може довести наявність оновлення. |

`useUpdateMonitor` запускає й звільняє спостерігач разом зі своїм компонентом.
Інтервали за замовчуванням становлять 60 секунд у звичайному режимі та 5 секунд під час блокування.
Зчитування завершуються за тайм-аутом через 5 секунд. Приховані або офлайн-вкладки зупиняють опитування й
перевіряють знову після повернення. Саме лише невдале зчитування не може зняти блокування. Тримайте
форму змонтованою за модальним вікном. Натискання Escape і кліки по фону не можуть його
закрити. Монітор ніколи не перезавантажує вкладку і не повторює операцію користувача.
Щоб ініціалізувати монітор у ранньому модулі початкового завантаження або серверно-нейтральному коді
без підключення React чи MUI, імпортуйте `createUpdateMonitor` (та його типи
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
з `@omnitron-dev/prism/update-monitor` — він експортує ту саму фабрику,
що й `@omnitron-dev/prism/components/alert`, залишаючи `useUpdateMonitor` і
`UpdateNotice` всередині UI-точки входу.
Дивіться, як [Console обробляє невдалий маршрут](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` також експортує `<NotificationCenter>` —
доступний з клавіатури діалог сповіщень, який використовують Console та спільні
дослідницькі робочі простори. Відкриття діалогу ніколи не позначає елементи прочитаними автоматично;
хост передає авторизовані посторінкові `items: NotificationCenterItem[]`,
`unreadCount`, стан фільтра `unreadOnly`, а також колбеки `onOpenItem`, `onMarkRead` і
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

Тимчасові глобальні сповіщення. `<PrismProvider>` **не** монтує хост
snackbar автоматично — обгорніть свій застосунок у `<SnackbarProvider>` (з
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

`useSnackbar()` також надає скорочення `success` / `error` / `warning` /
`info` / `close`. Налаштуйте `defaultDuration`, `defaultPosition`
і `sx` у `<SnackbarProvider>` (`maxSnackbars` оголошено в типі властивостей
для сумісності, але під час виконання ігнорується: водночас відображається щонайбільше один snackbar,
і кожен виклик `show()` замінює поточний).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="uk" />

`<ConfirmDialog>` є контрольованим компонентом — передавайте `open` /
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
поки він виконується. Усередині `<ConfirmDialog>` захищає і `onConfirm`, і
`onClose` синхронним ref `acting`, тому швидкі подвійні кліки або повторні
колбеки ігноруються до того, як React застосує вимкнений стан, пригнічує повтори утримуваного
`Enter` (`event.repeat`) у `DialogActions` і переносить фокус на
`[role="dialog"]` у `useLayoutEffect` щоразу, коли `open && loading` вимикає сфокусовану
кнопку дії — або коли `disabled` скасовує підтвердження, поки кнопка **Confirm**
має фокус (залишаючи **Cancel** у фокусі, якщо фокус був на **Cancel**) — тож фокус ніколи не
падає на `document.body` (утримуючи `Escape` усередині діалогу навіть при
миттєвому відхиленні або зміні прав доступу під час перегляду). Також експортується пресет `<DeleteDialog>`. Передайте
`mobileSheet` (за замовчуванням `false`) у `<ConfirmDialog>` або `<DeleteDialog>` — або
застосуйте експортований хелпер `mobileDialogSheetSx` з
`@omnitron-dev/prism/components/confirm-dialog` до власного MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` — щоб відображати нижню панель
нижче `sm` (до `90dvh`, з урахуванням safe-area та `env(keyboard-inset-height)`,
прокручуваним вмістом і перенесенням кнопок дій), залишаючи десктоп, `fullScreen`
і `scroll="body"` без змін.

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

Не передавайте `onClose`, поки перегляд не можна безпечно закрити; після виходу фокус повертається до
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

Повноекранна панель завантаження — типове використання як fallback для Suspense:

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

`<Skeleton>` обгортає MUI Skeleton (`variant`: `text` /
`circular` / `rectangular`). Для складених заповнювачів використовуйте
спеціальні експорти `<CardSkeleton>` і `<TableSkeleton>`.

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
`SearchEmptyContent` і `LoadingEmptyContent` є попередньо налаштованими
варіантами.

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
обробників подій — вони проходять через глобальні обробники помилок window.
Не передавайте `fallback`, щоб використовувати вбудований екран помилки (із деталями
стеку в режимі розробки).

Розміщуйте межу помилок маршруту навколо outlet і тримайте постійні редактори
поза нею. Якщо нове значення `resetKeys` спричиняє збій, межа помилок
показує fallback один раз. Наступна зміна ключів скидає вже
видимий fallback. Це запобігає повторним спробам для невдалого маршруту під час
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
перехід вкладки у фоновий режим — обидві ситуації, у яких таймер тривалості помиляється.
`totalMs` є лише знаменником для заповненої частки — не передавайте
його, і кільце почне заповнення повним. Воно перемикається на `warningColor` нижче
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

`StatCard` приймає `label` та `value` (обидва обов’язкові), а також
`change` (відсоткове значення, що відображається з напрямком), `icon`,
`color`, `subtitle` та `loading`. Компонент розширює
`Omit<CardProps, 'children'>`, тому `title` є валідною властивістю —
успадкованою від `Card` — проте це *заголовок картки*, а не
показник статистики. Плитка, якій передано `title` та `total`, відображає
заголовок із порожнім показником під ним, через що неправильна пара властивостей
на перший погляд не виглядає зламаною. На вузьких контейнерах `StatCard`
використовує вбудований контейнерний запит (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`,
коли передано `icon`): текстова колонка акуратно переноситься (`minWidth: 0`,
`overflowWrap: 'anywhere'`), скелетони завантаження обмежуються `maxWidth: '100%'`, а
декоративна обгортка `icon` (`aria-hidden="true"`) автоматично приховується за ширини
менш як `10rem`.

| Властивість | Тип | За замовчуванням | Примітки |
| ----------- | --- | ---------------- | -------- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Візуальна вага |
| `title` | `ReactNode` | — | Заголовок у шапці картки |
| `subheader` | `ReactNode` | — | Підзаголовок у шапці картки |
| `headerAction` | `ReactNode` | — | Слот у верхньому правому куті шапки |
| `actions` | `ReactNode` | — | Рядок дій у нижній частині картки |
| `disablePadding` | `boolean` | `false` | Прибрати внутрішні відступи вмісту |

Card розширює `Card` із MUI, тому властивості MUI (`onClick`, `elevation`,
`sx`, …) передаються наскрізь. Також експортуються `CardSection` і
`StatCard`. Зазвичай картки розміщують у `<Grid>` — сам `<Card>`
не відповідає за компонування.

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
| ----------- | --- | ---------------- | -------- |
| `src` | `string` | — | URL зображення; за відсутності використовуються ініціали |
| `name` | `string` | — | Використовується для ініціалів і тексту `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Індикатор статусу у вигляді крапки |
| `badge` | `ReactNode` | — | Кутовий бейдж (наприклад, лічильник) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Резервне відображення є **детермінованим** — однакове ім’я завжди дає
той самий колір і ті самі ініціали, тож користувачів можна візуально розрізнити
навіть без фотографій.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="uk" />

`<Badge>` є обгорткою над MUI Badge (використовуйте `badgeContent` / `variant="dot"`).
Для накладання лічильника зручнішим є допоміжний компонент `<CountBadge>` (із `count` /
`max`); `<StatusDot>` відображає окрему крапку статусу:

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
`<AdminDataTable>` (повторно експортується з `components/admin-filters`),
які додають фільтрацію, сортування, пагінацію та дії для рядків.

`<Table>` керується конфігурацією — передавайте `columns` + `data` (це не
композиція зі стилю MUI з `<TableRow>` / `<TableCell>`):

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

Починаючи з Prism 0.4.13, задавайте `rowHeader: true` для стовпця, який ідентифікує кожен запис. Його комірки стають нативними заголовками рядків, завдяки чому програма зчитування з екрана може визначити запис під час читання значення в іншому стовпці.
Компонент також підтримує властивості `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — рендерить по одному підписаному
`<tbody>` на групу на поточній сторінці з невибірковими рядками `data-group-header`,
які пропускаються навігацією клавішами зі стрілками в `TableViewport` і не враховуються
в підрахунку пагінації, водночас зберігаючи початкові індекси сторінки у функціях зворотного виклику рядків)
та `loading` (див. `TableProps`). І `Table`, і `AdminDataTable` використовують
обмежений `TableViewport`, на який можна перевести фокус із клавіатури, із локалізовним `scrollLabel`.
Пагінація залишається поза областю прокручування й адаптується до ширини контейнера
(приховує селектор кількості рядків на сторінку, якщо `onRowsPerPageChange` не передано,
усуває дублікати активного розміру сторінки та скидає рухомий фокус
меню пагінації при повторному відкритті);
`maxHeight` обмежує висоту рядків. Комірки фіксованого заголовка використовують непрозору поверхню теми.
Рядки з `onRowClick` приймають неповторювані натискання `Enter` і `Space`, коли фокус перебуває
безпосередньо на рядку (ігноруючи утримання клавіші `event.repeat`); події клавіатури від
вкладених інтерактивних елементів керування (зокрема `[role="combobox"]` і `[role="option"]`)
зберігають свою початкову поведінку.

Використовуйте `TableColumn.minWidth` або `sx` таблиці, щоб стовпці залишалися читабельними.
`AdminDataTable` приймає `minWidth` для всієї таблиці та `ColumnDef.minWidth` для
окремих стовпців. Для скомпонованої таблиці MUI можна повторно використати той самий в’юпорт безпосередньо:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Тримайте пагінацію поза `TableViewport`. Він забезпечує лише область прокручування, а не дані
рядків, сортування чи другу реалізацію пагінації.

Для числових порівнянь у спільному діапазоні, де користувачам програм зчитування з екрана й зрячим
читачам потрібні точні значення разом із візуальними маркерами, `@omnitron-dev/prism/components/table`
(також повторно експортується з `@omnitron-dev/prism/components` та кореня пакета) експортує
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

`ComparisonScale` рендерить нативну `<table>` із заголовками рядків, декоративною
SVG-доріжкою точкової діаграми (`aria-hidden="true"`) та значеннями в `<bdi>`. Кожен рядок використовує
одну з чотирьох окремих форм маркера (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` відображається на початку діапазону, `null` відображає `missingLabel` (за замовчуванням
`'—'`) без маркера, а некоректні межі, дубльовані ідентифікатори, непідтримувані форми чи
значення поза діапазоном викидають `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (також
повторно експортується з `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` та `@omnitron-dev/prism`) надає
адміністративну таблицю із серверною пагінацією, сортуванням і вибором рядків, побудовану на основі
`TableViewport` із чітким розмежуванням станів читання, завдяки чому застарілі рядки та передчасні
підсумки ніколи не просочуються між змінами запитів або авторизації.

| Стан | Властивості | Відображувана поведінка |
| --- | --- | --- |
| Перше читання або зміна області | `loading={true}` (має пріоритет над `refreshing`) | Встановлює `aria-busy="true"` на таблиці, рендерить підпис `role="status"` (`loadingLabel`, за замовчуванням `'Loading data…'`) поза зайнятою таблицею, показує скелетні рядки з `aria-hidden` і приховує попередні рядки, `loadError`, `renderExpanded`, `bulkActions` та `TablePagination` (пригнічуючи передчасні підсумки `0–0 of 0`). |
| Оновлення тієї самої авторизованої сторінки | `refreshing={true}` із підтвердженими `data` (`loading={false}`) | Встановлює `aria-busy="true"`, оголошує `refreshingLabel` (за замовчуванням `'Refreshing data…'`, акуратно переноситься на вузьких в’юпортах) поза таблицею, залишає поточні рядки та діапазон видимими лише для читання, вимикає сортування, вибір, клавіатурну навігацію `TableViewport` та пагінацію (негайно закриваючи будь-яке відкрите портальне меню кількості рядків на сторінку через `<TablePagination key={busy ? 'pending' : 'ready'}>`), приховує `bulkActions` і частковий `loadError`, встановлює `inert` на `<tbody>`, переводить клавіатурний фокус із рядка з ключем або розгорнутого рядка деталей із ключем (`rowKey` або `row.id != null` / `data-keyed`, утримуючи інтерактивні рядки з `tabIndex={-1}` і додаючи префікс `group:` до ключів фрагментів груп) на `TableViewport` (`[role="region"]`) і відновлює фокус на той самий DOM-вузол після чистого оновлення (скасовуючи відновлення при змінах пагінації/сортування, взаємодії користувача або відсутності рядка), а також блокує події вказівника, кліку, зміни, надсилання та активації з клавіатури з **порталів React** усередині комірок або розгорнутих рядків (залишаючи `Tab` і `Escape` активними для переміщення фокусу та закриття). |
| Оновлення без придатних рядків | `refreshing={true}` із `data={[]}` | Рендерить лише статус `refreshingLabel` та скелетони з `aria-hidden`; приховує `emptyMessage`, `loadError`, пагінацію та `Previous page`. |
| Підтверджений порожній запит | `data={[]}`, `total={0}`, `!loading && !refreshing`, без `loadError` | Рендерить `<EmptyIcon />` та `emptyMessage` (`role="status"`), без діапазону пагінації та з неінтерактивними звичайними заголовками сортування. |
| Порожня наступна сторінка | `data={[]}`, `total > 0`, `!loading && !refreshing`, без `loadError` | Оголошує `paginationLabels.emptyPage` (за замовчуванням `'No rows on this page'`) та рендерить кнопку `Previous page` з можливістю фокусу (`paginationLabels.previousPage`), коли `page > 0`, без оманливого діапазону. |
| Помилка читання | Непорожній `loadError`, `!loading && !refreshing` | За `data={[]}`: відображає `loadErrorLabels.empty` (`'Could not load this data'`) + деталі помилки, пригнічує `emptyMessage` та пагінацію і залишає `Previous page` активною, коли `page > 0`. За `data.length > 0`: рендерить банер попередження (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) над наявними рядками. |

`AdminDataTable` не зберігає внутрішнього кешу попередніх сторінок. Передайте `viewportRef`
(`Ref<HTMLDivElement>`), щоб посилатися на сталу область прокручування `TableViewport`
(без пагінації) між станами завантаження, оновлення, порожнього результату й помилки —
наприклад, як `fallbackFocusRef` для накладання, коли рядок, із якого відкрили деталі, зникає з
таблиці, поки відкрита бічна панель деталей. Усередині горизонтально прокручуваного
`TableViewport` елементи керування `:focus-visible` (`button`, `a[href]`,
`[role="button"]`), рамка або кільце фокусу яких обрізані з будь-якого горизонтального краю,
горизонтально прокручуються в поле зору (`behavior: 'instant'`, як у LTR, так і в RTL)
без прокручування сторінки або повторного переміщення фокусу (пропускається під час програмного
відновлення фокусу при оновленні). Його панель масових дій використовує перенесення flex-елементів із
`marginInlineEnd: 'auto'` для лічильника вибраних елементів, тож масові дії акуратно переносяться в
LTR і RTL при ширині `320px` і розмірі тексту 200% без обрізання кілець фокусу. Елемент керування
пагінацією приховує селектор розміру сторінки, якщо `onPageSizeChange` не передано,
усуває дублікати активного `pageSize`, скидає фокус меню при повторному відкритті, закриває відкриті
меню розміру сторінки, якщо їх перериває читання, тимчасово переводить ініційований із клавіатури
фокус пагінації на `TableViewport`, поки триває `busy`/`loading`, і відновлює фокус на
відповідній кнопці пагінації, щойно надійде запитана сторінка (або на кнопці порожньої сторінки
**Previous page**, коли наступна сторінка стає порожньою). Використовуйте
`refreshing` **лише** тоді, коли автентифікований користувач, права доступу, робочий простір,
фільтри, сортування та сторінка не змінилися. Щойно змінюється будь-який із цих параметрів, очистьте
попередні `data`, `total`, `selectedKeys`, відкриті меню рядків і `loadError`, установіть
`loading={true}` та відкидайте запізнілі відповіді від уже замінених запитів.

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

Обгортка для ApexCharts зі стандартними налаштуваннями, що враховують тему.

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

`useChart` об'єднує ваші перевизначення зі стандартними параметрами теми Prism (кольори, лінії сітки, підказки, шрифти). Завжди використовуйте цей хук замість передачі сирих опцій ApexCharts — це забезпечує узгоджене оформлення тем.

Окрема точка входу `components/chart` дозволяє не включати графіки до основного barrel-експорту компонентів застосунку. Бібліотека побудови графіків завантажується ліниво. Числові значення висоти резервують простір для графіка під час завантаження; обгортка може стискатися всередині flex/grid-робочих областей. Підказки та легенди успадковують активну тему, включно з користувацькими префіксами CSS-змінних. Налаштування `prefers-reduced-motion` вимикає анімації, навіть якщо їх увімкнув код виклику.

Для операційних часових рядів використовуйте прямі лінії, явні одиниці вимірювання та мітки локального/UTC-часу. `ChartSeries` приймає `Array<number | null>`, `number[][]`, `Array<{ x: string | number; y: number | null }>` та `Array<{ x: string | number; y: [number, number] | null }>` (для інтервалів `rangeBar` і `rangeArea`, тоді як `number[]` верхнього рівня залишається числовим для кругових і кільцевих діаграм). Використовуйте `null` (`y: null`) для пропущених вимірів; не підставляйте нуль і не з'єднуйте довгі розриви. Надайте доступну назву (`role="img"`, `aria-label`) та табличну альтернативу, коли важливі точні значення. Елементи керування вибором мають бути звичайними кнопками з підтримкою клавіатури поза межами зображення. `ChartLegends` переносить довгі підписи.

Підтримувані значення `type`: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (Типу `column` немає — використовуйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="uk" />

Слайди передаються як **children** (а не властивість масиву `slides`):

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

Керуйте станом відкриття/індексу за допомогою `useLightbox`, а потім розгорніть `getLightboxProps()` на `<Lightbox>` (який приймає масив `slides`). Властивості `controller` немає:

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

Навігація з клавіатури (стрілки, Esc), елементи керування масштабом, мініатюри, лічильник, опційні кнопки завантаження/поширення.

### Вибір точки на мапі {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="uk" />

Оберіть точку на локальному шарі GeoJSON, переміщуйте мапу або очистьте вибір. Приклад працює з вбудованим у пакет воркером мапи та власними даними.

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

Додає: контейнер зі співвідношенням сторін через `ratio` (без зсуву макета), резервний варіант при помилці (URL `fallbackSrc` або `ReactNode` `fallback`), `overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, рендериться навіть при відображенні `fallback` або коли `src`/`srcSet` порожні), ліниве завантаження за замовчуванням (вимикається через `disableLazy`) та опційний `placeholder` завантаження. (Назва властивості — `ratio`, а не `aspectRatio`.) Оновлення джерела (`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`) збільшують внутрішнє покоління рендеру, що синхронно перемонтовує базовий `<img>` та ігнорує застарілі колбеки `onLoad`/`onError` від скасованих запитів, запобігаючи мерехтінню застарілих пікселів під час швидких переходів `A → B → A`.

Для інтерактивних поверхонь завантаження або зміни аватара чи банера імпортуйте `<ImageAction>` (разом з `Image` та `ImageWithDefault`) з `@omnitron-dev/prism/components/image`:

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

`ImageAction` обгортає `<Image>` в один доступний `ButtonBase` із центрованою іконкою `CameraIcon` (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`, `aria-controls`/`aria-describedby`/`aria-haspopup`); будь-яку дію видалення тримайте як сусідню кнопку, а не вкладайте інтерактивні елементи всередину.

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

Кожен тег має вигляд `{ id, name, slug, postCount, … }`; хмара масштабує розмір тегів пропорційно до `postCount`. `variant="list"` натомість рендерить рейтинговий список. `onTagClick` отримує повний об'єкт тегу.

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
| `backHref` | `string` | — | Показує стрілку «назад» перед заголовком |
| `action` | `ReactNode` | — | Слот для дії праворуч |
| `linkComponent` | `ElementType` | — | Компонент `Link` маршрутизатора для клієнтської навігації |

Передайте `linkComponent` (наприклад, `Link` з react-router), щоб посилання хлібних крихт залишалися клієнтськими. Надайте батьківським елементам реальні адреси призначення, а поточну сторінку залиште без `href`. Поточна сторінка оголошується через `aria-current="page"`. Посилання «назад», елементи хлібних крихт та згорнутого переповнення забезпечують розмір інтерактивної цілі щонайменше `24 × 24` px. Цей сайт містить виправлення Prism, яке зберігає обидва рівні читабельними в активній темі ще до гідратації.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="uk" />

Випадне меню. Поєднується з `<IconButton>` або будь-яким тригером:

`<Menu>` керується конфігурацією — передайте `items` (`MenuItemDef[]`) і керуйте станом відкриття/прив'язки за допомогою хука `useMenu`. Окремих дочірніх компонентів `<MenuItem>` / `<MenuDivider>` немає:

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

Структура елемента: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`. Також експортується варіант `<ContextMenu>` для контекстних меню правого кліку.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="uk" />

Багатоколонкове випадне меню для сайтів із глибокою навігацією. Воно керується конфігурацією — передайте масив `data` (дочірнього компонента `<MegaMenuColumn>` немає). Використовуйте `MegaMenu` (автоматичний вибір) або явні варіанти `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Компактні картки для навігаційних центрів. `<NavCard>` виконує навігацію через `to` + `linkComponent` (а не `href`); `icon` має тип `ReactNode`. `<NavCardGrid>` автоматично переносить елементи на основі `minTileWidth` (а не фіксованої кількості `columns`):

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

Керується властивістю `data` — масивом секцій, кожна з яких має опційний `subheader` та масив `items` (активний стан визначається з маршрутизатора автоматично):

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

Передавайте React-елементи іконок напряму або передавайте рядкові ключі іконок разом із мапою `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (без `render.navIcon` рядкові ключі рендеряться як звичайний текст).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` — явні варіанти макета.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="uk" />

Індикатор завантаження у верхній частині сторінки — відображається під час переходів між маршрутами. Передавайте йому поточний `pathname` (і за потреби `search`) із маршрутизатора; індикатор завершується, коли ці значення змінюються:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (за замовчуванням 100мс) запобігає мерехтінню під час швидких переходів.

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

Горизонтальний за замовчуванням; передайте `orientation="vertical"` для бічного степера. `StepperActions` + `useStepper` забезпечують прив'язку кнопок «далі»/«назад»/«скинути».

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="uk" />

Окремого компонента `<Tab>` немає. Або передайте масив `tabs` із об'єктів `{ value, label, content }`, або скомпонуйте дочірні `<TabPanel>` — `<Tabs>` побудує панель вкладок зі значень `value` / `label` кожної панелі та відрендерить активну. `onChange` отримує нове значення напряму.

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

Хук `useTabs` керує станом активного значення, коли це потрібно поза межами компонента. Перевизначення теми `MuiTab` у Prism застосовують внутрішній контур фокуса клавіатури (`outlineOffset: -4`) для `:focus-visible` / `.Mui-focusVisible`, щоб кільця фокуса залишалися необрізаними всередині прокручуваних смуг вкладок (`.MuiTabs-scroller`) на обох краях без зміни областей натискання.

Неконтрольовані вкладки обирають доступний елемент. Якщо всі елементи вимкнені, активної панелі немає. Контрольовані вкладки, чиє `value` відсутнє або вимкнене, також залишають усі вбудовані панелі неактивними. Для попереднього перегляду лише для читання або подання, що очікує на гідратацію, зберігайте вибір у контрольованому стані `value` та `onChange`, рендерячи початковий вміст поза вимкненою панеллю вкладок (або через зовнішній `panelId`); подальше ввімкнення вкладок активує цей вибір. Передайте `panelId` у `TabItem`, щоб зв'язати вкладку із зовнішньою панеллю, коли `content` опущено, і встановіть `compactBelow` (`Breakpoint | number`), щоб вимірювати flex-слот смуги вкладок (за винятком `action`) через `ResizeObserver` і перемикатися на `NativeSelect` нижче заданого порога — із плавним передаванням фокуса при зміні режиму, збереженням вибору без виклику `onChange` та перемиканням ролей панелей на `role="region"` (закривані вкладки залишаються вкладками за будь-якої ширини).

Для вкладок, які можна закривати індивідуально, встановіть `closable: true` для кожного елемента та передайте `onClose(value)`. Іконка закриття є частиною цієї вкладки, а клавіша **Delete** запитує закриття, коли вкладка має фокус. Натискання на закриття не обирає неактивну вкладку. `closeDisabled` призупиняє можливість закриття, залишаючи вибір доступним; `closeLabel` надає локалізовану доступну назву. Ті самі опції працюють і для дочірніх `<TabPanel>`. Закриття є запитом: код виклику відповідає за підтвердження та видалення, а також за вибір у контрольованому режимі. Після видалення фокус переміщується на наступну доступну вкладку або на попередню при закритті останньої — лише якщо фокус залишався на закриваній вкладці або `document.body`. Переміщення фокуса в інше місце (або скасування відкладеного закриття) скасовує очікуване відновлення фокуса вкладки, тому пізніше видалення ніколи не перехопить фокус. Коли всі вкладки видалено, код виклику має перевести фокус на елемент керування створенням або іншу логічну наступну дію. Стандартні вкладки залишаються незакриваними.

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

Обгорніть вміст у `<ScrollSpyProvider>`, позначте кожну відстежувану область за допомогою `<ScrollSpySection id="…">` та зчитуйте поточну видиму секцію з хука `useScrollSpy()` (`activeId`), щоб керувати власною навігацією. Універсального віджета навігації «все в одному» `<ScrollSpy items={…}>` немає:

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

Відстежує через `activeId`, яка секція перебуває в області перегляду. Використовується на сторінках документації.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="uk" />

Прокручує вікно назад догори щоразу, коли змінюється маршрут — передайте поточний `pathname` із маршрутизатора:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Це скидає прокрутку під час навігації — це не плаваюча кнопка «догори». Для неї див. хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="uk" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кросбраузерна стилізація нативної прокрутки. При використанні точного вказівника повзунок є прозорим у стані спокою та з'являється при наведенні курсора на контейнер або фокусі клавіатури всередині. Видимість не змінює розмір області прокрутки. Сенсорне введення та режим примусових кольорів зберігають нативні елементи керування видимими.

`autoHide` за замовчуванням дорівнює `true`; встановіть `autoHide={false}` для постійного відображення повзунка. `hideScrollbar` усе ще явно приховує смугу, зберігаючи можливість прокрутки. Спільна базова таблиця стилів надає вкладеним областям із переповненням таку саму поведінку.

## Поля введення та форми {#input--form}

### `Field` (простір імен: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="uk" />

`Field` — це **простір імен** для полів введення, інтегрованих із react-hook-form:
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

Серед доступних компонентів — `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` та інші.

Кожне текстове поле розширює пропси `TextField` із MUI, додаючи такі параметри:

| Проп | Тип | Примітки |
| ---- | ---- | ----- |
| `name` | `string` | Прив'язується до поля react-hook-form (обов'язковий) |
| `rules` | `RegisterOptions` | Правила валідації react-hook-form для конкретного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Успадковано від `TextField` у MUI |

Коли ви обгортаєте форму в [`<SchemaProvider>`](./forms.md), повідомлення
зі схеми Zod автоматично потрапляють у поля (з підтримкою i18n); `rules`
перевизначає налаштування для конкретного поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="uk" />

Невелика плашка статусу або категорії (не HTML-елемент `<label>` для форм).
Використовуйте `color` + `variant` для індикаторів статусу; `StatusLabel` і
`BooleanLabel` є готовими пресетами:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Ізольована точка входу — `@omnitron-dev/prism/components/label`. Доступні варіанти:
`soft` (за замовчуванням), `filled`, `outlined` і `inverted`. Кольорові м'які мітки
вимірюють контрастність відносно своєї напівпрозорої заливки, накладеної на
поверхню `paper` теми, а не лише відносно кольору `paper`. Вони обирають тон із
контрастністю щонайменше 4.5:1 для дрібного тексту, використовуючи за потреби
розширену тональну шкалу Prism. Це також охоплює пресети з інвертованими
тональними ролями в темній темі. Інвертовані мітки для порівняння використовують
свою білу поверхню.

Кольори залишаються прив'язаними до CSS-змінних теми та власного префікса. Звичайні
палітри MUI без придатного тону або брендові кольори, які можуть бути обчислені лише
браузером, повертаються до семантичного кольору тексту. `sx` може перевизначати
відображення; змінюючи колір поверхні або тексту, перевіряйте отриману контрастність.
Завжди поєднуйте колір із текстовим позначенням стану та використовуйте розбірливі
розміри тексту в масштабованих візуалізаціях.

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

Якщо `debounce > 0`, `onChange` спрацьовує через зазначену кількість мс після
того, як користувач припиняє введення (передається необроблений рядок) — це
позбавляє потреби підключати `useDebounce` у кожному місці виклику. Кнопка очищення
вже вбудована. `aria-label` задає назву поля незалежно від його плейсхолдера;
`clearTooltip` визначає підпис для кнопки очищення.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="uk" />

`<DateRangePicker>` — це діалогове вікно, кероване хуком
`useDateRangePicker` — передайте повернуті хуком властивості через spread
(дати представлені значеннями Day.js):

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

`variant` може бути `'input'` (за замовчуванням) або `'calendar'`; передавайте
`translations` для локалізації діалогу (включно з `loading`, `loadError` і
`retry` для бандла `@mui/x-date-pickers`, що завантажується на вимогу під час
першого відкриття діалогу — Escape і «Скасувати» залишаються активними під час
завантаження, «Застосувати» очікує завантаження та валідації полів, а помилка
завантаження показує банер із `role="alert"` та кнопкою повтору). Також
експортується `<DateRangeInput>` (вбудована форма з двох полів, що відкриває
діалог за натисканням Enter або Space і синхронізує зовнішні оновлення
`startDate`/`endDate` навіть під час завантаження).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="uk" />

Для полів тривалості (TTL, тайм-аути). Значенням є тривалість
**у секундах** (`null` = постійно/безстроково):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` отримує `number | null` (секунди). Власні значення потребують цілого
числа в діапазоні `1..9999` (`/^\d+$/`); порожні, нульові, від'ємні, дробові,
експоненційні або позадіапазонні чернетки залишаються невалідними без виклику
`onChange` — ані втрата фокуса, ані зміна одиниці вимірювання не відновлюють
застаріле валідне значення. Невалідні чернетки відображають видиме повідомлення з
`role="alert"`, пов'язане через `aria-describedby`, встановлюють нативну валідність
обмежень через `setCustomValidity` (блокуючи надсилання форми за натисканням
`Enter`) і синхронно сповіщають `onValidityChange?: (valid: boolean) => void`,
щоб батьківські форми й діалоги могли вимикати підтвердження, доки значення
дорівнює `false`. Повторні оновлення з батьківського компонента залишають
користувацький режим відкритим для редагування, навіть якщо кількість секунд
збігається з пресетом, тоді як зовнішня зміна `value` замінює чернетку без
округлення значень, які неможливо представити точно (наприклад, `1.5` години
відображається як `1.5` і передає `onValidityChange(false)`, доки не буде
виправлено або замінено пресетом).

Селектор одиниць вимірювання використовує `Select` із Prism зі скиданням фокуса
(тож скасування за допомогою `Escape` і повторне відкриття повертає рухомий фокус
до активного варіанта), група пресетів має `aria-label={labels?.title ?? 'Duration'}`,
а гнучке перенесення на основі `rem` зберігає елементи керування без обрізання за
ширини `320px` і 200% розміру тексту. Передавайте `labels`
(`DurationPickerLabels`), щоб локалізувати підписи пресетів (`presets`), рядки
власних одиниць (`hours`, `days`, `weeks`, `months`), доступні назви полів
(`amount`, `unit`) і повідомлення валідації (`invalidAmount`, за замовчуванням
`'Enter a whole number from 1 to 9999.'`).

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="uk" />

Випадний список країн за стандартом ISO 3166 із прапорами та пошуком. Компонент
**не містить вбудованих ресурсів** — споживач передає список `options` (і за
потреби функцію `getFlagSrc`); Prism не додає до бандла жодних даних про країни:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значенням і параметром події зміни є код ISO 3166-1 alpha-2 у нижньому регістрі.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="uk" />

Редактор форматованого тексту на базі TipTap і рендерер лише для читання.
Проп `toolbar` приймає **пресет** (`'full' | 'standard' |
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

Зміни передаються синхронно під час транзакції редактора; додавайте debounce для ресурсомісткого збереження або попереднього перегляду на боці хоста, а не в основній чернетці.
Вимкнені елементи панелі інструментів передають `disabled` безпосередньо в `ButtonBase`,
тому недоступні команди пропускаються під час навігації клавішею Tab і не можуть
активуватися; `useToolbarState` обчислює `canUndo` і `canRedo` незалежно, тож
порожній стек скасування ніколи не вимикає повтор дії.

Для зменшення розміру бандла, коли маршрут не потребує підсвічування синтаксису або редагування:

- Імпортуйте `Editor` із `@omnitron-dev/prism/components/editor/plain`, щоб отримати
  ті самі пресети панелі інструментів і прості редаговані блоки коду (зі збереженням
  атрибута мови блоку коду) без включення в бандл граматик lowlight або вибору мови.
- Імпортуйте `TipTapRenderer` та `registerTipTapNode` із
  `@omnitron-dev/prism/components/tiptap-renderer` для відображення лише для читання
  без підключення залежностей редактора.

Формат зберігання — JSON-документ TipTap: він портативний між режимами
редагування та перегляду, придатний до індексування для повнотекстового пошуку й
безпечніший за необроблений HTML. (Експорт рендерера називається
`TipTapRenderer` — зверніть увагу на велику літеру T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="uk" />

Використовуйте окрему точку входу для відображення збережених документів TipTap, Markdown або HTML. Імпортуйте таблицю стилів один раз у точці входу застосунку, якщо контент містить підсвічений код. Рендерер визначає формат за отриманим контентом.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Пропси: `content`, `compact`, `className`, `sx`,
`markdownComponents` і `routerLinkComponent` (передайте
`Link` із підтримкою маршрутизатора, щоб внутрішні посилання залишалися на боці клієнта).

Для рендерингу Markdown і санітизованого HTML без граматик підсвічування
синтаксису імпортуйте `MarkdownView` (разом із `MarkdownProps`) із
`@omnitron-dev/prism/components/markdown-view` — він виконує конвеєр `rehypeRaw` →
`rehypeSanitize` → користувацькі `rehypePlugins` і підтримує `embeddedMedia="text"`
та опційний `math` (ліниво завантажуючи KaTeX разом із
`@omnitron-dev/prism/components/research/styles.css` для `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` і блоків із позначками `math`/`latex`/`tex`, оберігаючи
грошові суми на кшталт `\$5` та копіюючи чистий TeX у буфер обміну), але не
включає `rehype-highlight` (`Markdown` у `content-renderer` обгортає
`MarkdownView` із підсвічуванням синтаксису та використовує той самий проп `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="uk" />

Палітра команд у стилі `Cmd+K`. Вона самостійно керує станом відкриття через
`triggerKey` (за замовчуванням `'k'` + системна мета-клавіша) — достатньо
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

Кожна дія має формат `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Пошук із нечітким збігом виконується за заголовком і
ключовими словами; навігація працює клавішами зі стрілками та Enter; Esc
закриває вікно. Передайте `open` / `onOpenChange` для керованого режиму.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="uk" />

Панель фільтрів над адміністративними таблицями — типи фільтрів `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Стан централізований:
оголосіть `filters` (`FilterConfig[]`), зберігайте єдиний об'єкт `values` і
оновлюйте його через один обробник `onChange`:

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
також експортує `AdminDataTable`, `StatusChip` і `AmountCell` для інтерфейсів
адміністративних таблиць (або імпортуйте лише `AdminDataTable` із
`@omnitron-dev/prism/components/admin-filters/admin-data-table` і лише `StatusChip`
із `@omnitron-dev/prism/components/admin-filters/status-chip`, щоб не тягнути
всю панель фільтрів і barrel-файл іконок у чанк маршруту). Передайте
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) в
`AdminDataTable` для локалізації прапорців вибору рядків і оголошень про вибір.
(Експорту `<AdminFilters>` або вбудованого збереження вигляду немає.) Елементи
керування переносяться в межах доступної ширини. Фільтр `search` розтягується на
вільний простір; селектори та діапазони стискаються до того, як можуть вийти за
межі контейнера. Використовуйте одне поле пошуку з debounce на панель —
відкладені зміни прив'язані до свого `searchKey`, тому перемикання полів пошуку,
отримання зовнішніх оновлень `values` або виклик скидання негайно скасовують
застарілі відкладені правки, повторно надіслані підтвердження залишають новіші
натискання клавіш недоторканими, а спрацювання об'єднує актуальні значення інших
фільтрів без перезапуску таймера debounce під час ререндеру непов'язаних фільтрів.

Діапазони дат зберігають `<key>From` і `<key>To`; числові діапазони зберігають
`<key>Min` і `<key>Max`. Оновлення діапазону дат передає обидва кінці в одному
виклику `onChange`, зберігаючи значення інших фільтрів. Передайте
`dateRangeTranslations` і `dateRangePickerTranslations` у `<FilterToolbar>`, щоб
локалізувати поля `date-range` і спливні календарі; параметр `placeholder` на
окремому фільтрі `date-range` перевизначає спільний плейсхолдер діапазону дат.
Перемикачі `boolean` надають `aria-pressed` і коректно переносяться за допомогою
`multilineChipSx` (`minHeight: '2rem'`), тоді як фільтри `number-range` рендерять
семантичні `<fieldset>`/`<legend>` з адаптивною сіткою полів `min`/`max`
(`aria-label="<label> min"` / `"<label> max"`), що залишаються розбірливими за
ширини `320px` і 200% розміру тексту. Частково заповнений діапазон, включно з
числовим нулем, вважається активним і може бути скинутий. `onReset` дозволяє
хосту відновити власні значення за замовчуванням.

## Компонування та утиліти {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="uk" />

Бічна панель — ліворуч, праворуч, згори, знизу:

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

Використовуйте `width` для прив'язки зліва/справа та `height` для верху/низу
(попередньо визначеного пропа `size` немає). Варіанти задаються пропом `variant`:
- `temporary` (за замовчуванням) — накладається поверх вмісту, закривається при натисканні на фон
- `persistent` — зсуває вміст
- `permanent` — видима завжди

Тимчасові панелі автоматично встановлюють `aria-labelledby` на видимий заголовок `title`,
якщо ви не передали `PaperProps['aria-label']` або
`PaperProps['aria-labelledby']`. Передайте `closeLabel` (за замовчуванням `'Close drawer'`), щоб
локалізувати кнопку закриття `44×44` у заголовку; значення `transitionDuration={0}`
застосовується автоматично, коли активний `prefers-reduced-motion: reduce`. Передайте
`returnFocusRef` і `fallbackFocusRef` (окремий ref або впорядкований масив ref,
наприклад `[viewportRef, searchRef]`), щоб делегувати відновлення фокуса після закриття
хуку `useOverlayFocusReturn`, який перевіряє видимість відносно
`visualViewport`, обрізних контейнерів прокрутки та перекривних сусідніх елементів перед тим, як
обрати першу видиму ціль.

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="uk" />

Обгортка вмісту з вертикальним стеком (узгоджений `gap` між секціями,
необов'язковий `fill`). Вона **не** рендерить шапку із заголовком або навігаційним ланцюжком —
скомпонуйте `<Breadcrumbs>` + заголовок над нею або використайте
макет. Для навігаційного ланцюжка використовуйте окремий компонент `<Breadcrumbs>`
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
сторінки. Надайте кожній сторінці стабільний ID і `href`, щоб її можна було відкрити в іншій вкладці.
Передайте ID поточної сторінки як `activeId`. Для розділу, який лише групує теми,
вкажіть його `children` і не передавайте `href`.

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

У статичному макеті Lumen компонент `DocSidebar` автоматично реєструє ініціалізатор для
поточної сторінки. Власний індекс може використовувати таку саму поведінку.
Розмістіть його кореневий елемент **усередині** прокручуваного `nav` або `aside`. Використовуйте стабільний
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

Lumen збирає по одному ініціалізатору на документ. Він поважає фокус із клавіатури,
цільові фрагменти в бічній панелі та ручну прокрутку читачем.
Серверний хук повертає порожній об'єкт без рендерера-збирача або коли
його вимкнено. Якщо скрипти вимкнені, поточне посилання залишається позначеним і придатним до використання.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="uk" />

`<Accordion>` керується конфігурацією — передайте масив `items` (дочірнього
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
детерміновані `id` та `aria-controls` на основі `useId()` для `AccordionSummary`,
залишаючи будь-який зовнішній `id` для прямих посилань незмінним під час SSR і гідратації.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="uk" />

Модуль `animate` експортує `AnimateBorder` — компонент `Box` з
анімованою градієнтною рамкою — та `MotionLazy`, провайдер, що
ліниво завантажує можливості framer-motion (універсальної обгортки входу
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

Дає змогу тонувати іконки без експорту копій для кожного кольору.

### Панель налаштувань — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="uk" />

Вбудована панель налаштувань застосунку (режим теми, макет, колірний пресет).
Огорніть застосунок у `<SettingsProvider>`, змонтуйте `<SettingsDrawer>`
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
із `@omnitron-dev/prism/state`) із записом у localStorage. Передайте `labels`
у `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`), щоб локалізувати заголовок
панелі (прив'язаний до `aria-labelledby` контейнера paper), елементи керування панеллю та назви режимів теми.

### Журнал змін — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="uk" />

Відображає стрічку змін (єдиного компонента `<Changelog>`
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

- **Керування фокусом** — `useFocusTrap` у модальних вікнах і панелях,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) під час закриття.
- **Навігація з клавіатури** — повнофункціональна для меню, вкладок,
  покрокових майстрів, палітри команд, лайтбокса.
- **Ролі ARIA** — коректні атрибути `role` / `aria-*`.
- **Текст для зчитувачів екрана** — стильовий хелпер `srOnly`, `SkipLink` та
  `announceToScreenReader` (`@omnitron-dev/prism/core`) для кнопок лише з іконкою
  й індикаторів стану.
- **Зменшений рух** — анімації враховують `prefers-reduced-motion`.

Кнопки, поля введення та селекти успадковують основу доступності MUI v9,
яка відповідає стандарту WCAG 2.1 AA «з коробки».

## Рефи (React 19) {#refs-react-19}

Кожен компонент Prism відкриває доступ до базового DOM-елемента через
стандартний проп `ref`. React 19 передає `ref` безпосередньо через пропси —
**обгортка `forwardRef` не потрібна**, і в місцях виклику також не потрібно
використовувати `React.forwardRef`.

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

Компоненти, що надають імперативний дескриптор, приєднують тип
дескриптора через поле `ref?: Ref<HandleType>` в інтерфейсі своїх пропсів —
така сама зручність у місці виклику, без зайвого шаблону `useImperativeHandle`
на стороні споживача.

## Пропси слотів у MUI v9 {#mui-v9-slot-props}

Для компонентів зі слотами (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) Prism повторно експортує API `slotProps` із MUI v9.
Застарілі форми `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
досі працюють для зворотної сумісності, але виводять попередження про застарілість
у режимі розробки MUI v9 — переходьте на `slotProps={{ input: { … } }}`
тощо в міру оновлення кожного місця використання.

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

Використовуйте спільний експорт компонентів для наведених нижче елементів керування. В [індексі пакетів](../../reference/api-index.mdx) перелічено окремі точки входу для більших можливостей, як-от карта та редактор досліджень.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Інші експорти {#also-exported}

Ці компоненти експортуються з `@omnitron-dev/prism/components`, але не мали окремого
розділу вище. Вони наведені з реальними сигнатурами замість вигаданих прикладів — головне,
що варто знати про їхню наявність.

### Списки та компонування {#lists-and-layout}

| Компонент | Сигнатура | Що це |
| --------- | --------- | ----- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Віконний список на базі `@tanstack/react-virtual`. Вимірює рядки під час монтування, тому **змінна висота працює**, і рядок може розгортатися без порушення прокрутки. Зберігайте `getKey` стабільним і передавайте новий масив `items` при зміні порядку, щоб кешовані вимірювання рядків зберігалися під час прокрутки та сторонніх рендерів батьківського компонента. Задайте `maxHeight`, коли батьківський контейнер не обмежений за висотою, наприклад усередині Dialog (застосовує `contain: 'content'` замість `'strict'`, щоб області перегляду з автоматичною висотою залишалися видимими). `onEndReached` вимірює реальну відстань прокрутки відносно `loadMoreThreshold` і спрацьовує один раз за досягнення порогу (і знову, якщо дописаний хвіст залишається в межах діапазону) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Обгортає кожен прямий дочірній елемент у клітинку сітки |
| `ContentRoot` | стилізований `div` | Типографічний контейнер, у який рендерить рендерер вмісту |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навігація документацією](#doclayout) з необов'язковою компактною рейкою |

### Вміст {#content}

| Компонент | Сигнатура | Що це |
| --------- | --------- | ----- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (у `@omnitron-dev/prism/components` та `content-renderer`) додає підсвічування синтаксису; `MarkdownView` експортується **лише** з `@omnitron-dev/prism/components/markdown-view` (не з `@omnitron-dev/prism/components`) і рендерить очищений Markdown + HTML без граматик підсвічування; обидва приймають `math` для лінивого завантаження KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Один емодзі з набору без завантаження повного набору даних вибирача (окремий підшлях `@omnitron-dev/prism/components/emoji`; стан помилки SVG Twemoji залишається ізольованим для кожного гліфа `native`) |
| `FlagIcon` | `{ code, … }` | Прапор країни, як використовується у `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, який перемикається на запасну іконку в разі помилки завантаження джерела |

### Зворотний зв'язок і накладання {#feedback-and-overlays}

| Компонент | Сигнатура | Що це |
| --------- | --------- | ----- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Сповіщення всередині потоку вмісту, а не на краю сторінки. Правила для помилок форм дивіться у [Формах](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для інтерфейсів, над якими немає `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Випливне вікно, для якого створено `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Накладені один на одного аватари з лічильником переповнення |

### Діаграми {#charts}

| Компонент | Сигнатура | Що це |
| --------- | --------- | ----- |
| `ChartLegends` | `{ … }` | Рядки легенди, які можна використовувати окремо від діаграми |
| `ChartLoading` | `{ sx, className, type }` | Скелетон у формі діаграми |

### Внутрішні елементи навігації {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` та `NavSectionMini`
складають API навігації й задокументовані вище. Частини, з яких вони зібрані —
`Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` —
експортуються, щоб проєкт міг побудувати структуру навігації, яку не охоплюють чотири пресети.
Звертайтеся до них лише в такому разі; пресети вже містять потрібну поведінку доступності.

### В інших розділах {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` та `MapCoverageLayer` мають власну
сторінку: [Карти](./maps.md). Поля введення `Field.*` описані у [Формах](./forms.md).

## Дослідницькі документи {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="uk" />

`@omnitron-dev/prism/components/research` додає шлях зі збереженням вихідного коду: Markdown → типізований документ → React (і експортує автономний компонент `ResearchDiagram` із підтримкою `embeddedMedia?: 'inline' | 'text'`, який допускає суворо текстові блок-схеми до завантаження Mermaid, водночас залишаючи рушії, відмінні від Mermaid, у вигляді блоків вихідного коду). Імпортуйте `@omnitron-dev/prism/components/research/styles.css` один раз. Він підтримує GFM, стабільні Unicode-якорі заголовків, виноски, вкладки, KaTeX і суворі діаграми Mermaid. `parseResearchMarkdown(source, documentId)` повертає дерево документа, структуру заголовків і діагностику; атрибути вузлів зберігають позиції у вихідному тексті.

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

Використовуйте `$...$` / `$$...$$` для математичних формул, огороджений блок `mermaid` для діаграм і огороджений блок `prism`, що містить `{"type":"quantity","version":1,"props":{"value":3}}`, для зареєстрованого віджета. `:::note`, `:::warning` та `:::tabs` із вкладеними `:::tab{label="..."}` використовують синтаксис директив. Користувацькі віджети — це звичайні React-компоненти, що належать хосту, з явною версіонованою валідацією пропсів. Вихідний документ не може імпортувати JavaScript, реєструвати компоненти чи надавати доступ. Реєстри належать кожному окремому документу, а не спільному стану процесу. `TipTapRenderer` також надає `nodeRenderers` та `inheritRegisteredNodes`; наявні глобальні реєстрації залишаються підтриманими за замовчуванням, тоді як `ResearchDocument` вимикає успадкування.

Необроблений HTML і непідтримувані конструкції залишаються інертними та супроводжуються діагностикою вихідного коду. Непідтримувані рушії діаграм зберігають свій вихідний текст; Pintora не інтерпретується як Mermaid. TeX виконується з вимкненим довіреним режимом і обмеженнями на розширення та розмір. Вихідний код Mermaid не може змінювати конфігурацію рендерера; відрендерений SVG очищується та відображається як ізольоване SVG-зображення, зберігаючи стилі макета без вставлення контрольованого документом CSS на сторінку. Активні елементи та посилання видаляються; межа браузерного зображення вимикає виконання скриптів і завантаження зовнішніх ресурсів. Зміни теми серіалізуються. Діаграми центруються в межах своєї природної ширини й стискаються до 75% на вузьких екранах перед тим, як з'явиться горизонтальне прокручування; користувацькі рендерери можуть повторно використовувати `diagramMediaStyle(viewBox, fit)` та `useDiagramFontRevision(fontFamily)` з `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"` під час рендерингу вмісту, що використовує явні якорі заголовків `{#id}`, посилання на фрагменти з просторами імен і виноски у стилі Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вкладені виноски з додатковими двокрапками, буквальні непарні відкривальні маркери, цілісні огородження всередині коду/формул/необробленого HTML і виноски одразу після завершеного HTML-коментаря або простого парного `<div>`). Для рендерингу недовірених або приватних повідомлень `Markdown` із `@omnitron-dev/prism/components/content-renderer` та `MarkdownView` із `@omnitron-dev/prism/components/markdown-view` підтримують `embeddedMedia="text"`, щоб відображати описи зображень, залишаючи звичайні посилання клікабельними. Ліміти вихідного коду, AST, блоків і ребер обмежують прийняті вхідні дані, **а не час виконання**: Mermaid працює в головному потоці браузера. Віджети, що належать хосту, повинні самостійно дотримуватися політик доступності, ресурсів, мережі та дозволів хоста. Цей рендерер забезпечує лише відображення, а не перевірку доведень чи предметно-орієнтовану семантику доведення. Хост володіє незмінною ідентичністю ревізії, перевіркою дайджесту, авторизацією та публікацією. Невідомі або збійні блоки зберігають вихідний код замість того, щоб маскуватися під успішну перевірку.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="uk" />

Блочно-орієнтований науковий редактор, що використовує Tiptap/ProseMirror і той самий контракт Markdown, математичних формул, діаграм і віджетів, що й `ResearchDocument`.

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

`initialSource` навмисно є лише початковим значенням, а не контрольованим рядком на кожному натисканні клавіші. Замінюйте React `key` під час завантаження іншої редакції або явного узгодження конфлікту. `onChange` отримує синхронний незмінний знімок `ResearchSnapshot` (`format`, `blocks`, `getSource()`); операція збереження не чекає на відкладене оновлення. Зберігайте повернений Markdown, а не внутрішній JSON ProseMirror. Хост володіє ревізіями, авторизацією, запитами на збереження, конфліктами та спільною роботою.

| Проп | Призначення |
| ---- | ----------- |
| `initialSource` | Початковий Markdown. Оригінальний вихідний текст зберігається для незмінених блоків. |
| `onChange` | Знімок транзакції; зберігайте останній знімок у ref, щоб уникнути повторного рендерингу всього застосунку. |
| `ref` | `getSnapshot()`, `focus()` та `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Блокує як елементи керування, так і область редагування. |
| `maxSourceLength` | Ліміт довжини вихідного тексту в кодових одиницях UTF-16, обмежений глобальним лімітом дослідницького парсера. |
| `labels`, `previewLabels` | Елементи керування редактора та спільні підписи наукового попереднього перегляду. |
| `widgets` | Явний реєстр `ResearchWidgets` з обмеженою областю дії. |
| `insertions` | Додаткові шаблони блоків `{ id, label, source, keywords? }`, надані хостом. |
| `blockControls` | Показувати одну контекстну панель керування блоком (за замовчуванням `true`). Клавіатурні команди залишаються доступними, коли її приховано. |
| `className`, `sx` | Налаштування оформлення, сумісне з темою. |

Введіть `/` у порожньому абзаці, щоб відкрити палітру вставки. Заголовки, списки, списки завдань, код, вбудовані формули та прості таблиці GFM мають редаговану структуру. Блокові формули, діаграми, зареєстровані віджети та непідтримуваний синтаксис зберігають вихідний код як атомарні блоки з науковим попереднім переглядом і діалогом редагування вихідного коду. Контекстна бокова панель пропонує вставку та меню блоку біля блоку, на який наведено курсор або який вибрано. Перетягуйте маркер захоплення, щоб змінити порядок; на сенсорних пристроях користуйтеся меню. Комбінація Ctrl/Command + Alt + Up/Down переміщує поточний блок без вказівника. Усі три шляхи використовують спільні транзакції ProseMirror на основі ідентичності, відхиляють застарілі ідентичності та зберігають курсор усередині переміщеного абзацу. Кожна дискретна операція з блоком є окремим кроком скасування, відокремленим від суміжного введення тексту. Підписи `blockMenu` та `dragBlock` можна локалізувати. Для документа монтується лише одна бокова панель; науковий вміст не копіюється в друге редаговане DOM-дерево. Редагування всього документа та вихідного коду окремого блоку є явними операціями. Перемикання в режим `readOnly` закриває відкриті діалоги редагування та блокує команди транзакцій. Непідтримувані об'єднання клітинок таблиць і операції, що перевищують бюджет, відхиляються, а не тихо вирівнюються чи обрізаються; якщо фільтр ProseMirror відхиляє транзакцію редагування документа, вихідного коду блоку або посилання, редактор генерує подію `source_rejected` і залишає діалог відкритим зі збереженим введенням користувача.

Неторкнуті блоки зберігають початкові закінчення рядків і синтаксис. Відредаговані підтримувані блоки серіалізуються з екрануванням Markdown. Це **не** гарантує побайтового збереження після кожного редагування: передавання через HTML-буфер обміну може канонізувати звичайний Markdown. Атоми формул, непрозорий науковий вихідний код і підтримуване форматування зберігаються. Посилання у стилі виносок, вирівняні таблиці та невідомі конструкції залишаються блоками вихідного коду, а не наближаються з втратою структури. Ідентифікатори блоків сеансу не є стабільними ідентифікаторами публікації чи цитування; зберігайте незмінну ідентичність редакції та локатори вихідного коду в моделі застосунку.

Науковий попередній перегляд активується поблизу видимої області (viewport). React не перерендерює батьківський документ для кожної транзакції; серіалізація незмінених блоків кешується за незмінним вузлом ProseMirror. Серіалізація та структурна валідація все одно мають витрати, пропорційні розміру документа, а React-подання вузлів також потребують ресурсів. Вимірюйте затримку введення у браузері окремо від парсингу чи серіалізації; жодних гарантій щодо константного часу редагування або довільного розміру документа не надається.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="uk" />

Налаштовувана поверхня React Flow для типізованих зв'язків знань. Модель даних не залежить від координат вузлів React Flow. Зв'язок є повноцінним вузлом першого класу з упорядкованими іменованими входженнями входу та виходу; він не зводиться до непов'язаних попарних ребер.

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

Компонент не засвідчує істинність зв'язку. Хост визначає, чи представляє він цитування, гіпотезу, виведення або інше відношення. Повторювані учасники в різних ролях зберігаються, а цикли дозволені. Валідація вхідних даних відхиляє дублікати ідентифікаторів і завислі посилання. Ідентифікатори сутностей і зв'язків мають незалежні простори імен.

| Проп | Призначення |
| ---- | ----------- |
| `data` | `KnowledgeGraphData` із сутностями та зв'язками. |
| `visibleBudget` | Максимальна кількість видимих вузлів сутностей і зв'язків; за замовчуванням 300. |
| `labels` | Локалізовані елементи керування, інструкції та діагностика. |
| `onSelect` | Вибір сутності або зв'язку, включно зі скиданням вибору. |
| `layout` | Надані хостом координати для `KnowledgeProjection`. |
| `onLayoutChange` | Візуальні координати після перетягування; це не семантична мутація графа. |
| `renderDetails` | Інспектор хоста для вибраного об'єкта. |
| `height` | Висота карти, за замовчуванням 560px. |
| `edgeLabelGap` | Мінімальний зазор у просторі полотна між виміряними мітками ролей і вузлами; за замовчуванням 8. |
| `edgeLabelMaxWidth` | Максимальна ширина мітки до перенесення в одиницях полотна; за замовчуванням 240. |
| `className`, `sx` | Стилізація та інтеграція з темою. |

Індекс із пошуком і карта мають спільний стан вибору. Елемент керування розгортанням відкриває доступну повноекранну робочу область, діалог якої отримує доступну назву з видимого заголовка графа (`aria-labelledby`), зберігаючи вибір і розташування; клавіша Escape або кнопка згортання закриває діалог і повертає фокус клавіатури на кнопку розгортання (`labels.title`, `labels.expand` і `labels.collapse` локалізують ці елементи керування). Доступні з клавіатури елементи керування індексом і подання списку слугують альтернативою просторовій навігації. Обмежений окіл допускає зв'язок лише разом з усіма його кінцевими точками. Інтерфейс явно повідомляє про пропущені зв'язки. Великий граф починається з індексу, з якого користувач обирає окіл; відсутнє ребро в такому поданні не означає відсутності зв'язку. Передавайте лише авторизовані дані: цей бюджет відображення не є контролем доступу, обмеженням сховища чи заміною серверної пагінації. Стандартна сітка є детермінованим початковим розташуванням, а не причинно-наслідковим упорядкуванням. Використовуйте `entityNodeId` та `relationNodeId`, коли передаєте координати.

Мітки ролей використовують спільний виміряний шар розміщення. Кожне впорядковане входження зберігає свій повний текст та ідентичність, включно з повторюваними учасниками. Prism вимірює відрендерений блок мітки, переносить довгі назви ролей і розташовує блоки так, щоб вони не перекривали інші мітки та вузли. Зміщені мітки мають пунктирну лінію-виноску до середини власного шляху. Розміщення є детермінованим для виміряної геометрії; воно не претендує на глобально мінімальне компонування та не кодує семантичний пріоритет через позицію.

Компонент переобчислює розміщення, коли змінюються шляхи, текст, шрифти або розміри вузлів. Панорамування та масштабування трансформують ту саму геометрію світу. Елемент керування вписуванням у вікно враховує мітки поза межами вузлів; подальші редагування зберігають поточну видиму область користувача. Усі допущені ребра залишаються змонтованими, щоб відсікання за видимою областю не могло непомітно відкинути ролі або змінити їхнє розміщення. `visibleBudget` все одно обмежує допущену проєкцію інцидентності. Виберіть лінію, щоб оглянути її зв'язок і повний упорядкований список портів; індекс із пошуком залишається клавіатурною альтернативою. Використовуйте `useKnowledgeNavigation` з `@omnitron-dev/prism/components/knowledge-graph` для керування вкладеною навігацією околом (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) зі збереженням фокуса.

### Вибір рушія та межі застосування {#engine-choices-and-scope}

Науковий редактор розширює наявний стек Tiptap/ProseMirror, що дає змогу уникнути
другої несумісної моделі документа. BlockNote надає готовий блоковий
інтерфейс поверх ProseMirror; Lexical пропонує іншу систему стану редактора та
плагінів; Slate/Plate, Milkdown, Editor.js і Quill мають інші контракти інтеграції.
Жоден із них не є автоматично швидшим для цього навантаження. Обраний шлях
зберігає належний хосту дизайн MUI у Prism, збереження Markdown та науковий
рендеринг у межах єдиного контракту.
[Настанови щодо продуктивності](https://tiptap.dev/docs/guides/performance) Tiptap визначили
підхід до підписок на транзакції та ізольованого рендерингу React.

Для інтерактивних діаграм зв'язків із можливістю інспектування використовується React Flow. Його
[настанови щодо продуктивності](https://reactflow.dev/learn/advanced-use/performance)
лежать в основі стабільних компонентів вузлів, мемоїзованих проєкцій та обмежених подань.
Рендерери на Canvas або WebGL, такі як Cytoscape чи Sigma, залишаються можливим вибором на рівні хоста
для агрегованих оглядів після вимірювання реального масштабу. Поточний
компонент не є необмеженим полотном на мільйон вузлів або рушієм семантичного
виведення. Обидва компоненти підтримують належні застосунку мітки, дані, політики та
реєстри розширень; жоден із них не потребує конкретного доменного бекенду.

Дослідницький редактор Prism є незалежно реалізованим інтерфейсом поверх відкритого
ядра Tiptap/ProseMirror. Він не включає платний шаблон Tiptap Notion.
Блоковий стиль взаємодії не є форматом зберігання чи моделлю доведень. Спільна робота
в реальному часі, сталі ідентифікатори блоків, офлайн-чернетки, доменно-специфічні семантичні команди
та перевірка доведень вимагають явних протоколів хоста і не маються на увазі під
елементами керування блоками. Набір приймальних тестів у браузері охоплює реальне перетягування, навігацію
з клавіатури, вузькі темні макети, доступність і точні серіалізовані знімки вихідного коду.
Окремий тестовий набір друку на 2000 блоків фіксує таймінги від beforeinput до кадру анімації;
це локальні діагностичні вимірювання, а не польовий INP або заява про найшвидший редактор.

### Додаткові експортовані компоненти {#additional-exported-components}

| Компонент / допоміжна функція | Точка входу | Призначення |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Селектор емодзі з пошуком (набір даних ~80 kB gz; імпортуйте через його підшлях, щоб обмежувати його областю маршруту) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Рендерер окремого гліфа емодзі без пошукового каталогу селектора |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Санітизований рендерер Markdown + HTML без граматик підсвічування синтаксису (підтримує `math` для лінивого завантаження KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Зображення зі збереженням пропорцій та доступні кнопки дій для аватара/банера (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Ізольовані поля форм для завантаження файлів без бандлів вибору дати/часу чи редактора |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Повторно використовувані стилі мобільного нижнього аркуша нижче `sm` для `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Опційний допоміжний стиль для чіпів, що переносить довгі мітки без пробілів і не стискає іконки/кнопки видалення |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Автономний блок діаграми Mermaid із білим списком текстових блок-схем `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Пріоритетне розміщення міток карти без перекриття навколо елементів керування MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Структуроване відображення TipTap лише для читання без залежностей редактора |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Доступна таблиця числового порівняння зі спільним діапазоном і виразними формами SVG |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Доступна панель пагінації з непрозорим курсором (`first`, `previous`, `next`, `pending`, `labels`, `status`) зі збереженням фокуса |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Серверно-нейтральні допоміжні функції точного форматування десяткових чисел і сум монет (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Серверно-нейтральна фабрика монітора оновлень без React чи MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Горизонтальна стрічка елементів із прив'язкою прокрутки CSS, адаптивним `itemWidth` і стрілками прокрутки, чутливими до наведення |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Локалізований чіп стану зворотного відліку з переходами `later` → `soon` → `urgent` → `overdue` та підказкою `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Згортуваний слот розміщення `tile`/`banner`/`compact` зі станом завантаження, що зберігає макет |
| `useAccordion` | `@omnitron-dev/prism/components` | Допоміжний хук для контрольованого/неконтрольованого стану акордеона |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Імперативний тригер межі помилок і допоміжні функції розбору кадрів стека |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Плагін спойлерів для Markdown та допоміжні функції конвертації HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Налаштовувані примітиви та розширення панелі інструментів TipTap |

## Опційний імпорт компонентів {#opt-in-component-imports}

Console імпортує свої компоненти через виділені точки входу пакета. Кожна точка входу в опублікованій збірці містить як JavaScript, так і декларації типів, тож застосунки можуть використовувати навігацію, зворотний зв'язок і таблиці даних без завантаження карт чи текстових редакторів.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Наведені нижче групи компонентів можна імпортувати незалежно:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (плюс виділені підшляхи таблиць стилів `*/styles.css` для `content-renderer`, `knowledge-graph`, `map`, `research` і `research-editor`).

Використовуйте `@omnitron-dev/prism/core` (або `@omnitron-dev/prism/core/ltr` для застосунків із фіксованим LTR без `stylis-plugin-rtl`) для `PrismProvider` і його базових хуків, `@omnitron-dev/prism/ui` для легковагових примітивів MUI v9 та `PrismDatePicker`, `@omnitron-dev/prism/layouts` для композиції макетів, `@omnitron-dev/prism/state` для сховищ стану, `@omnitron-dev/prism/netron` для RPC та охоронців автентифікації, а також серверно-нейтральні `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, коли потрібно уникнути залежностей клієнтського UI. Кореневий barrel-файл залишається сумісним, але опційний імпорт дає споживачеві точніший контроль над графом залежностей.

## Дивіться також {#see-also}

- [Блоки](./blocks.md) — повносторінкові композиції, побудовані з компонентів
- [Макети](./layouts.md) — компоненти оболонки
- [Форми](./forms.md) — `<Field>` + форми на основі схем
- [Каталог хуків](./hooks-catalog.md) — усі 55 хуків React
- [Тема](./theme.md) — кольори, типографіка, темна тема
