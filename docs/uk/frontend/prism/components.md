---
sidebar_position: 2
id: "uk/frontend/prism/components"
slug: "/uk/docs/frontend/prism/components"
title: "Каталог компонентів"
description: "Довідник за окремими компонентами для віджетів у Prism."
locale: "uk"
canonicalId: "frontend/prism/components"
canonicalSha256: "978d64acbedfcd66"
---

# Каталог компонентів {#components-catalog}

Виберіть задачу, спробуйте приклад і відкрийте **Вихідний код**, щоб переглянути TypeScript.
Довідник залишається доступним навіть із вимкненим JavaScript.

| Задача | Перейдіть до |
| --- | --- |
| Пояснити помилку або показати прогрес | [Стан і зворотний зв’язок](#status--feedback) |
| Запропонувати перезавантаження без втрати чернетки | [Сповіщення про оновлення](#update-notices) |
| Представити записи | [Відображення даних](#data-display) |
| Переходити між екранами | [Навігація](#navigation) |
| Зібрати введені дані | [Форми](#input--form) |
| Організувати сторінку | [Допоміжні засоби макета](#layout--utility) або [макети сторінок](./layouts.md) |
| Скласти робочий простір документа | [Макет документа](#doclayout) або [робочі простори для досліджень](./research.md) |

Використовуйте [блоки](./blocks.md) для готових секцій екрана.
Перед інтеграцією компонента перевірте [імпорти](#per-component-subpaths) та [поведінку клавіатури](#accessibility--across-the-catalog).

## Стан і зворотний зв’язок {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Цей приклад починається у валідному стані. Натисніть **Show validation error**, щоб перевірити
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
| `title` | `ReactNode` | — | Початковий рядок жирним шрифтом |
| `onClose` | `() => void` | — | Відображає кнопку закриття |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Візуальна насиченість |
| `icon` | `ReactNode \| false` | (похідне значення) | Перевизначення (або `false`, щоб приховати) |
| `closable` | `boolean` | `false` | Показати кнопку закриття |

**`<FormAlert>`** — це канонічний елемент для **вбудованих** помилок
форм; toast/snackbar зарезервовано для тимчасових фонових подій.
За замовчуванням використовується `severity="error"`; передавайте повідомлення через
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

Не розмонтовуйте редактор, коли надходить нова збірка. Створіть один монітор на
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

Наведена вище функція зчитування лише порівнює ідентифікатори збірок. Для технічного обслуговування використовуйте надійну
кінцеву точку статусу, яка явно дозволяє або завершує утримання. Визначте, як
відображати кожен стан, перш ніж вмикати блокувальну реакцію.

| Знімок стану | Що бачить користувач | Коли змінюється |
| --- | --- | --- |
| `current` | Немає сповіщення | Також початковий серверний знімок стану до першого зчитування. |
| `scheduled` | Неблокувальне оголошення | Необов’язкове поле `checkAt` у мілісекундах епохи запитує повторне зчитування. Досягнення цього часу не може розпочати блокування. |
| `holding` | Модальне вікно з обов’язковим `title` | Підтверджений статус або `updates.hold(data)` після автентифікованої відмови через технічне обслуговування. |
| `unconfirmed` | Блокувальне сповіщення залишається відкритим | Зчитування завершилося невдачею або зникло з’єднання під час утримання. Запропонуйте `updates.refresh()`. |
| `available` / `load-error` | Неблокувальне сповіщення з наданою вами дією | Інша збірка або помилка попереднього завантаження Vite. Сама по собі помилка ресурсу не доводить наявність оновлення. |

`useUpdateMonitor` запускає та звільняє спостерігача разом зі своїм компонентом.
Інтервали за замовчуванням становлять 60 секунд у звичайному режимі та 5 секунд під час блокування.
Таймаут зчитування — 5 секунд. Приховані або офлайн-вкладки припиняють опитування й
перевіряють стан знову після повернення. Саме лише невдале зчитування не може зняти утримання. Залишайте
форму змонтованою під модальним вікном. Натискання Escape і кліки по фону не можуть його
закрити. Монітор ніколи не перезавантажує вкладку і не повторює дію користувача.
Дивіться, як [Console обробляє невдалий маршрут](../../omnitron/console.md#publishing-console-updates).

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="uk" />

Тимчасові глобальні сповіщення. Монтується один раз через `<PrismProvider>`;
викликайте з будь-якого місця:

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
`info` / `close`. Максимальна кількість у стеку налаштовується на рівні
провайдера (`maxSnackbars`).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="uk" />

`<ConfirmDialog>` — це контрольований компонент; передавайте `open` /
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
поки операція виконується. Також експортується готовий варіант `<DeleteDialog>`.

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

Анімований заповнювач на час завантаження даних.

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

`fallback` отримує єдиний об’єкт `FallbackProps`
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
Не передавайте `fallback`, щоб використовувати вбудований екран помилки (з деталями стека
в режимі розробки).

Розмістіть межу помилок маршруту навколо outlet і тримайте постійні редактори
поза нею. Якщо нове значення `resetKeys` спричиняє збій, межа помилок
показує fallback один раз. Наступна зміна ключів скидає вже
відображений fallback. Це запобігає повторним спробам відкрити невдалий маршрут під час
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
потрібний компонент.)

`CountdownRing` веде зворотний відлік до **кінцевого терміну** (`Date` або
рядок ISO), а не протягом заданої тривалості: він коректно переживає повторне монтування та
перехід вкладки у фон, із чим таймер тривалості не справляється.
`totalMs` є лише знаменником для заповненої частки — якщо його не вказати,
кільце починає заповненим повністю. Воно перемикається на `warningColor` нижче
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

`StatCard` приймає `label` і `value` (обидва обов'язкові), а також `change` (відсоткове значення, що відображається з напрямком), `icon`, `color`, `subtitle` і `loading`. Він розширює `Omit<CardProps, 'children'>`, тому `title` є валідним пропом — успадкованим від `Card` — але це *заголовок картки*, а не показник. Плитка, якій передано `title` і `total`, відрендерить заголовок із порожнім показником під ним, через що неправильна пара не виглядає зламаною з першого погляду.

| Проп | Тип | За замовчуванням | Примітки |
| ---- | ---- | ---------------- | -------- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Візуальна вага |
| `title` | `ReactNode` | — | Заголовок картки |
| `subheader` | `ReactNode` | — | Підзаголовок картки |
| `headerAction` | `ReactNode` | — | Слот у правій верхній частині заголовка |
| `actions` | `ReactNode` | — | Рядок дій у нижній частині |
| `disablePadding` | `boolean` | `false` | Вимкнути внутрішні відступи вмісту |

`Card` розширює `Card` із MUI, тож пропи MUI (`onClick`, `elevation`, `sx`, …) передаються наскрізно. Також експортуються `CardSection` і `StatCard`. Картки зазвичай розташовують у `<Grid>` — сам `<Card>` не керує розміткою.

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
| ---- | ---- | ---------------- | -------- |
| `src` | `string` | — | URL зображення; за відсутності підставляються ініціали |
| `name` | `string` | — | Використовується для ініціалів і тексту `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Індикатор статусу (крапка) |
| `badge` | `ReactNode` | — | Кутовий бейдж (наприклад, лічильник) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Резервне відображення є **детермінованим** — однакове ім'я завжди дає той самий колір та ініціали, тому користувачів можна візуально розрізнити навіть без фотографій.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="uk" />

`<Badge>` обгортає `Badge` з MUI (використовуйте `badgeContent` / `variant="dot"`). Для накладеного лічильника зручнішим є допоміжний компонент `<CountBadge>` (із `count` / `max`); `<StatusDot>` рендерить окрему крапку статусу:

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

`max` обмежує відображуване значення із суфіксом `+` (`99+`); `variant="dot"` показує кольорову крапку без числа.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="uk" />

Низькорівнева таблиця. Для більшості таблиць у застосунку краще використовувати [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) або `<AdminDataTable>` (реекспортується з `components/admin-filters`), які додають фільтрацію, сортування, пагінацію та дії з рядками.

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

Починаючи з Prism 0.4.13, встановлюйте `rowHeader: true` для стовпця, який ідентифікує кожен запис. Його комірки стають нативними заголовками рядків, тож екранний диктор може визначити запис під час читання показника в іншому стовпці.
Компонент також підтримує пропи `selectable`, `sortable`, `paginated` і `loading` (див. `TableProps`). І `Table`, і `AdminDataTable` використовують обмежений `TableViewport`, на який можна встановити фокус із клавіатури, з локалізованим `scrollLabel`. Пагінація залишається поза областю прокручування й адаптується до ширини контейнера; `maxHeight` обмежує висоту рядків. Фіксовані комірки заголовка використовують непрозору поверхню теми. Рядки з `onRowClick` приймають Enter і Space, коли фокус перебуває на самому рядку; події клавіатури від вкладених елементів керування зберігають свою початкову поведінку.

Використовуйте `TableColumn.minWidth` або `sx` таблиці, щоб стовпці залишалися читабельними. `AdminDataTable` приймає `minWidth` для таблиці та `ColumnDef.minWidth` для окремих стовпців. Для скомпонованої таблиці MUI перевикористовуйте ту саму область перегляду напряму:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Тримайте пагінацію поза `TableViewport`. Вона забезпечує область прокручування, а не дані рядків, сортування чи другу реалізацію пагінації.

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

`useChart` об'єднує ваші перевизначення зі стандартними налаштуваннями теми Prism (кольори, лінії сітки, підказки, шрифти). Завжди використовуйте його замість передачі сирих параметрів ApexCharts — це забезпечує узгодженість оформлення.

Окрема точка входу `components/chart` не дає діаграмам потрапляти в основний барел-файл компонентів застосунку. Бібліотека побудови графіків завантажується ліниво. Числові значення висоти резервують місце для графіка під час завантаження; обгортка може стискатися всередині flex/grid-робочих просторів. Підказки та легенди успадковують активну тему, включно з користувацькими префіксами CSS-змінних. `prefers-reduced-motion` вимикає анімації, навіть якщо їх увімкнув код виклику.

Для операційних часових рядів використовуйте прямі лінії, явні одиниці вимірювання та мітки локального або UTC-часу. `{ x, y: null }` позначає пропущені вимірювання; не підставляйте нуль і не з'єднуйте довгі прогалини. Надавайте доступну назву (`role="img"`, `aria-label`) і табличну альтернативу, коли важливі точні значення. Елементи керування вибором мають бути звичайними кнопками поза зображенням, доступними з клавіатури. `ChartLegends` переносить довгі підписи.

Підтримувані значення `type`: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (Типу `column` немає — використовуйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="uk" />

Слайди передаються як **дочірні елементи** (а не через проп масиву `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Проп | Тип | За замовчуванням |
| ---- | ---- | ---------------- |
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

Керуйте станом відкриття та індексом за допомогою `useLightbox`, а потім передайте `getLightboxProps()` через спред-оператор у `<Lightbox>` (який приймає масив `slides`). Пропа `controller` немає:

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

Навігація з клавіатури (стрілки, Esc), керування масштабуванням, мініатюри, лічильник, опційні кнопки завантаження та поширення.

### Вибір точки на карті {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="uk" />

Виберіть точку на локальному шарі GeoJSON, переміщуйте карту або очистьте вибір. Приклад працює з убудованим воркером карти та власними даними.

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

Додає: контейнер із заданим співвідношенням сторін через `ratio` (без зсуву макета), резервний вміст у разі помилки (URL `fallbackSrc` або `ReactNode` у `fallback`), ліниве завантаження за замовчуванням (вимикається через `disableLazy`) та опційний `placeholder` під час завантаження. (Проп називається `ratio`, а не `aspectRatio`.)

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
| `heading` | `string` | — | Заголовок сторінки над навігаційним ланцюжком |
| `activeLast` | `boolean` | `false` | Залишати останній елемент клікабельним |
| `backHref` | `string` | — | Показує стрілку «назад» перед заголовком |
| `action` | `ReactNode` | — | Слот для дій праворуч |
| `linkComponent` | `ElementType` | — | Компонент `Link` маршрутизатора для клієнтської навігації |

Передайте `linkComponent` (наприклад, `Link` з react-router), щоб посилання
навігаційного ланцюжка працювали на стороні клієнта. Для батьківських елементів укажіть реальні адреси призначення, а поточну сторінку залиште без `href`. Поточна сторінка позначається атрибутом `aria-current="page"`. Цей сайт містить виправлення Prism, яке зберігає читабельність обох рівнів в активній темі ще до гідратації.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="uk" />

Випадне меню. Поєднується з `<IconButton>` або будь-яким іншим тригером:

`<Menu>` керується конфігурацією — передайте `items` (масив `MenuItemDef[]`), а
станом відкриття та якорем керуйте за допомогою хука `useMenu`. Окремих дочірніх
компонентів `<MenuItem>` / `<MenuDivider>` немає:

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
Також експортується варіант `<ContextMenu>` для контекстних меню, що викликаються правою кнопкою миші.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="uk" />

Багатоколонкове випадне меню для сайтів із розгалуженою навігацією. Воно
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

Компактні картки для навігаційних розділів. `<NavCard>` виконує перехід через
`to` + `linkComponent` (не `href`); `icon` має тип `ReactNode`.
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

Конструктор навігації для бічної панелі. `<DashboardLayout>` використовує його
всередині, але ви можете застосовувати його окремо:

Керується властивістю `data` — масивом секцій, кожна з яких містить
необов’язковий `subheader` і масив `items` (активний стан
визначається автоматично з маршрутизатора):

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
це явні варіанти макета.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="uk" />

Індикатор завантаження у верхній частині сторінки — відображається під час переходів між маршрутами. Передайте
йому поточний `pathname` (і за потреби `search`) із
маршрутизатора; індикатор завершує роботу, коли ці значення змінюються:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (за замовчуванням 100 мс) допомагає уникнути мерехтіння під час швидких переходів.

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

За замовчуванням горизонтальний; передайте `orientation="vertical"` для бокового
покрокового індикатора. `StepperActions` + `useStepper` забезпечують прив’язку дій «далі», «назад»
і «скинути».

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="uk" />

Окремого компонента `<Tab>` немає. Ви можете передати масив `tabs`
з елементів `{ value, label, content }` або скомпонувати дочірні елементи
`<TabPanel>` — `<Tabs>` будує панель вкладок зі значень
`value` / `label` кожної панелі та рендерить активну. `onChange`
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

Хук `useTabs` керує станом активного значення, коли вам
потрібен доступ до нього поза межами компонента.

Некеровані вкладки вибирають доступний елемент. Якщо всі елементи вимкнені, активної
панелі немає. Для перегляду в режимі лише для читання або подання, що очікує на гідратацію, зберігайте
вибір у керованому стані `value` та `onChange`. Вибраний вміст залишається
читабельним, тоді як `disabled` блокує введення; подальше ввімкнення вкладок зберігає цей
вибір.

Щоб зробити окремі вкладки доступними для закриття, установіть `closable: true` для кожного елемента та передайте
`onClose(value)`. Іконка закриття є частиною цієї вкладки, а натискання **Delete** надсилає запит
на закриття, коли вкладка перебуває у фокусі. Натискання кнопки закриття не вибирає неактивну вкладку.
`closeDisabled` призупиняє можливість закриття, залишаючи вибір доступним;
`closeLabel` надає локалізовану назву для засобів доступності. Ті самі параметри працюють і для дочірніх елементів
`TabPanel`. Закриття є запитом: сторона, що викликає компонент, відповідає за підтвердження та
видалення, а в керованому режимі — ще й за вибір. Після видалення фокус переміщується на наступну доступну
вкладку або на попередню, якщо закрито останню. Коли всі вкладки
видалено, сторона виклику має перевести фокус на елемент керування створенням нової вкладки або на іншу логічну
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
за допомогою `<ScrollSpySection id="…">` і зчитуйте поточну видиму секцію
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

Відстежує, яка секція зараз перебуває в області перегляду, через `activeId`. Використовується на сторінках
документації.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="uk" />

Прокручує вікно назад догори під час кожної зміни маршруту —
передайте поточний `pathname` із маршрутизатора:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Цей компонент скидає прокручування під час навігації — це не плаваюча
кнопка «догори». Для неї дивіться хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="uk" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кросбраузерна стилізація нативного прокручування. На пристроях із точним вказівником повзунок є
прозорим у стані спокою й з’являється під час наведення курсора на контейнер або переходу фокуса клавіатури всередину.
Видимість повзунка не змінює розмір області прокручування. Сенсорне введення та режим примусових кольорів
залишають нативні елементи керування видимими.

`autoHide` за замовчуванням має значення `true`; установіть `autoHide={false}` для постійно видимого повзунка.
`hideScrollbar` усе ще явно приховує смугу прокручування, зберігаючи саму можливість прокручування.
Спільна базова таблиця стилів CSS надає вкладеним областям із переповненням таку саму поведінку.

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

Серед доступних елементів є `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` та інші.

Кожне текстове поле розширює пропси `TextField` із MUI та додає:

| Проп | Тип | Примітки |
| ---- | ---- | ----- |
| `name` | `string` | Зіставляється з полем react-hook-form (обов'язково) |
| `rules` | `RegisterOptions` | Правила валідації react-hook-form для конкретного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Успадковано від MUI `TextField` |

Якщо ви обгорнете форму в [`<SchemaProvider>`](./forms.md), повідомлення
схеми Zod передаються в поля (з урахуванням i18n); `rules`
перевизначає їх на рівні окремого поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="uk" />

Невеликий бейдж статусу або категорії (не HTML-елемент `<label>` для форм).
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
варіанти: `soft` (за замовчуванням), `filled`, `outlined` та `inverted`. Кольорові
мітки `soft` обчислюють контраст відносно свого напівпрозорого заповнення,
накладеного поверх паперової поверхні теми, а не лише відносно кольору самої
поверхні. Вони обирають тон із контрастністю щонайменше 4.5:1 для дрібного
тексту, за потреби використовуючи розширену тональну шкалу Prism. Це також
коректно працює для пресетів з інвертованими тональними ролями в темній темі.
Інвертовані мітки (`inverted`) використовують для порівняння свою білу поверхню.

Кольори залишаються прив'язаними до CSS-змінних теми та власного префікса. Звичайні
палітри MUI без відповідного тону або брендові кольори, які може розв'язати лише
браузер, відкатуються до семантичного тексту. Проп `sx` може перевизначати
відображення; змінюючи колір поверхні або тексту, перевіряйте підсумкову
контрастність. Поряд із кольором зазначайте текстовий стан і використовуйте
розбірливий розмір тексту всередині масштабованих візуалізацій.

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

Коли `debounce > 0`, `onChange` спрацьовує через відповідну кількість мілісекунд
після того, як користувач припиняє вводити текст (отримує необроблений рядок) —
це позбавляє потреби підключати `useDebouncedValue` у кожному місці виклику.
Кнопка очищення вже вбудована. `aria-label` задає ім'я поля введення незалежно
від його підказки (`placeholder`); `clearTooltip` задає підпис для кнопки очищення.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="uk" />

`<DateRangePicker>` — це діалогове вікно, кероване хуком
`useDateRangePicker`: розгорніть повернуті хуком пропси на компонент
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

`variant` може бути `'input'` (за замовчуванням) або `'calendar'`; передайте
`translations`, щоб локалізувати діалогове вікно. Також експортується
`<DateRangeInput>` (вбудована форма з двома полями).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="uk" />

Для полів тривалості «як довго» (TTL, тайм-аути). Значення задається як тривалість
**у секундах** (`null` = постійно / безстроково):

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
**не містить вбудованих асетів** — споживач сам надає список `options` (та за
бажанням функцію `getFlagSrc`); Prism не додає до бандлу жодних даних про країни:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значення та аргумент події зміни — дволітерний код ISO 3166-1 alpha-2 у нижньому регістрі.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="uk" />

Текстовий редактор із розширеним форматуванням на базі TipTap та рендерер лише
для читання. Проп `toolbar` приймає **пресет** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) або явну конфігурацію
`{ items: [...] }` — а не просто масив:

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

Зміни передаються синхронно під час транзакції редактора; виконуйте затримку
(debounce) для ресурсомісткого збереження чи попереднього перегляду на стороні хоста,
а не для основного чернеткового стану.

Формат зберігання — JSON-документ TipTap: він переносимий між режимами
редагування та перегляду, індексується для повнотекстового пошуку та безпечніший
за сирий HTML. (Ім'я експортованого рендерера — `TipTapRenderer`, зверніть увагу
на велику літеру T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="uk" />

Використовуйте окрему точку входу для відображення збережених документів TipTap,
Markdown або HTML. Підключіть таблицю стилів один раз у точці входу застосунку,
якщо вміст містить підсвічений код. Рендерер сам визначає формат за отриманим вмістом.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Пропси: `content`, `compact`, `className`, `sx`,
`markdownComponents` та `routerLinkComponent` (передайте інтегрований із
маршрутизатором `Link`, щоб внутрішні переходи залишалися на стороні клієнта).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="uk" />

Палітра команд у стилі `Cmd+K`. Вона самостійно керує станом відкриття через
`triggerKey` (за замовчуванням `'k'` + системна мета-клавіша) — достатньо передати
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
shortcut?, onSelect }`. Підтримується нечіткий пошук за `title` + `keywords`,
навігація клавішами зі стрілками + Enter та закриття через Esc. Для контрольованого
режиму передайте `open` / `onOpenChange`.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="uk" />

Панель фільтрів над адміністративними таблицями — підтримуються типи фільтрів
`search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range`.
Стан централізований: опишіть `filters` (масив `FilterConfig[]`), зберігайте
єдиний об'єкт `values` і оновлюйте його через один обробник `onChange`:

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
також експортує `AdminDataTable`, `StatusChip` та `AmountCell` для
адміністративних таблиць. (Експорту `<AdminFilters>` та вбудованої функції
збереження як подання немає.) Елементи керування переносяться в межах доступної
ширини. Фільтр `search` розтягується, щоб зайняти вільний простір; елементи вибору
та діапазонів стискаються, перш ніж вийти за межі контейнера. Використовуйте одне
поле пошуку з debounce на панель інструментів.

Діапазони дат зберігаються у `<key>From` та `<key>To`; числові діапазони — у
`<key>Min` та `<key>Max`. Оновлення діапазону дат передає обидві межі в одному
виклику `onChange`, зберігаючи значення інших фільтрів. Неповний діапазон, включно
з числовим нулем, вважається активним і може бути скинутий. `onReset` дозволяє
хосту відновити власні значення за замовчуванням.

## Компонування та утиліти {#layout--utility}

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

Використовуйте `width` для прив'язки зліва/справа та `height` для зверху/знизу
(передвстановленого пропа `size` немає). Варіанти задаються пропом `variant`:
- `temporary` (за замовчуванням) — накладається поверх вмісту, закривається кліком по підкладці
- `persistent` — зсуває вміст
- `permanent` — видима постійно

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="uk" />

Обгортка вмісту з вертикальним стеком (узгоджений відступ `gap` між секціями,
необов'язковий проп `fill`). Вона **не** рендерить заголовок або навігаційний
ланцюжок — додайте `<Breadcrumbs>` + заголовок над нею або використайте макет
сторінки. Для навігаційних ланцюжків використовуйте окремий компонент
`<Breadcrumbs>` (описаний вище):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="uk" />

Використовуйте `DocSidebar` для сторінок і `DocSectionNav` для заголовків у межах
поточної сторінки. Призначте кожній сторінці стабільний ID та `href`, щоб її можна
було відкрити в іншій вкладці. Передайте ID поточної сторінки як `activeId`. Для
розділу, який лише групує теми, вкажіть `children` і не задавайте `href`.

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

У статичному макеті Lumen компонент `DocSidebar` реєструє ініціалізатор для
поточної сторінки автоматично. Користувацький покажчик може використовувати таку
саму поведінку. Розмістіть його корінь **всередині** прокручуваного елемента `nav`
або `aside`. Використовуйте стабільний заголовок та ID першого елемента на сервері
й на клієнті.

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

Lumen збирає по одному ініціалізатору на документ. Він поважає фокус із
клавіатури, якірні фрагменти в бічній панелі та ручне прокручування читачем.
Серверний хук повертає порожній об'єкт, якщо немає рендерера-збирача або коли
він вимкнений. Коли скрипти вимкнені, поточне посилання залишається позначеним і
працездатним.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="uk" />

`<Accordion>` керується конфігурацією — передайте масив `items` (дочірнього
компонента `<Accordion.Item>` немає). За замовчуванням відкривається лише одна
секція; передайте `multiple`, щоб дозволити відкриття кількох панелей одночасно:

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
Також експортується зручна обгортка `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="uk" />

Модуль `animate` експортує `AnimateBorder` — `Box` з анімованою
градієнтною рамкою — та `MotionLazy`, провайдер, який ліниво завантажує
можливості framer-motion (універсальної обгортки появи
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
`currentColor` — передайте будь-який CSS-колір, наприклад токен теми через `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Дозволяє тонувати іконки без експорту окремих копій для кожного кольору.

### Панель налаштувань — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="uk" />

Вбудована в застосунок панель налаштувань (режим теми, компонування, пресет
кольорів). Обгорніть застосунок у `<SettingsProvider>`, змонтуйте `<SettingsDrawer>`
один раз і відкривайте його через хук `useSettingsDrawer` — єдиного компонента
`<Settings>` із пропсами `open`/`onClose` немає:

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
з `@omnitron-dev/prism/state`) із записом у localStorage.

### Журнал змін — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="uk" />

Відображає стрічку змін (єдиного компонента `<Changelog>` немає — скомпонуйте
`<ChangelogTimeline>` із дочірніх `<ChangelogEntry>`):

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

## Доступність — для всього каталогу {#accessibility--across-the-catalog}

Кожен інтерактивний компонент підтримує:

- **Керування фокусом** — `useFocusTrap` у модальних вікнах і панелях (`Drawer`),
  `useReturnFocus` під час закриття.
- **Навігація з клавіатури** — повноцінна підтримка для меню, вкладок,
  кроків (`Stepper`), палітри команд і лайтбокса.
- **ARIA-ролі** — коректні атрибути `role` / `aria-*`.
- **Текст для екранних зчитувачів** — `<VisuallyHidden>` для кнопок лише з
  іконками та індикаторів стану.
- **Зменшений рух** — анімації враховують `prefers-reduced-motion`.

Кнопки, поля введення та селекти успадковують основу доступності MUI v9, яка
відповідає вимогам WCAG 2.1 AA прямо з коробки.

## Посилання `ref` (React 19) {#refs-react-19}

Кожен компонент Prism надає доступ до свого базового DOM-елемента через
стандартний проп `ref`. React 19 передає `ref` безпосередньо через пропси —
тут **немає обгортки `forwardRef`**, крізь яку потрібно прокидати посилання,
і на стороні виклику також не потрібен `React.forwardRef`.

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

Компоненти, які надають імперативний дескриптор (handle), додають його тип
через поле `ref?: Ref<HandleType>` у власному інтерфейсі пропсів — ергономіка
на стороні виклику ідентична, без шаблонного `useImperativeHandle` у споживача.

## Пропси слотів MUI v9 {#mui-v9-slot-props}

Для компонентів зі слотами (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) Prism повторно експортує API `slotProps` із MUI v9.
Застарілі форми `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
усе ще працюють для зворотної сумісності, але виводять попередження про
застарілість у режимі розробки MUI v9 — переходьте на `slotProps={{ input: { … } }}`
тощо в міру оновлення кожного споживача.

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

Така сама міграція стосується компонентів Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`) та Autocomplete
(`componentsProps` → `slotProps`).

## Імпорти компонентів {#per-component-subpaths}

Для наведених нижче елементів керування використовуйте загальний barrel-імпорт компонентів. В [індексі пакета](../../reference/api-index.mdx) перелічено окремі точки входу для більших модулів, таких як мапа та редактор досліджень.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Також експортується {#also-exported}

Ці елементи експортуються з `@omnitron-dev/prism/components` і раніше не були
описані тут. Вони наведені з їхніми реальними сигнатурами замість вигаданих
прикладів — раніше бракувало саме згадки про те, що вони існують.

### Списки та розмітка {#lists-and-layout}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Віртуалізований список на основі `@tanstack/react-virtual`. Вимірює рядки під час монтування, тому **підтримується змінна висота**, і рядок може розгортатися без порушення прокрутки. Функція `getKey` має бути стабільною — саме вона зберігає стан під час зміни порядку. Вкажіть `maxHeight`, якщо висота батьківського елемента не обмежена, наприклад усередині Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Обгортає кожен прямий дочірній елемент у клітинку сітки |
| `ContentRoot` | стилізований `div` | Типографічний контейнер, у який рендерер контенту виводить вміст |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навігація документом](#doclayout) з опціональною компактною бічною панеллю |

### Контент {#content}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | Рендерер Markdown, який використовується на сторінках контенту |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Одне емодзі з набору без завантаження повного набору даних селектора |
| `FlagIcon` | `{ code, … }` | Прапор країни, що використовується в `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | Компонент `<Image>`, який показує резервну іконку, якщо джерело не завантажилося |

### Зворотний зв’язок і накладання {#feedback-and-overlays}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Сповіщення безпосередньо в потоці контенту, а не на краю сторінки. Щодо помилок форм дивіться правила в розділі [Форми](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для інтерфейсу, над яким немає `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Спливне вікно (popover), для якого створено `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Група аватарів із перекриттям та лічильником надлишку |

### Діаграми {#charts}

| Компонент | Сигнатура | Призначення |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Рядки легенди, які можна використовувати окремо від діаграми |
| `ChartLoading` | `{ sx, className, type }` | Скелетон у формі діаграми |

### Внутрішні елементи навігації {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` і `NavSectionMini`
утворюють основний API навігації й задокументовані вище. Складові частини, з яких вони
зібрані — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` —
експортуються для того, щоб проєкт міг побудувати структуру навігації, яку не
покривають чотири готові пресети. Використовуйте їх лише в таких випадках, адже
готові пресети вже містять усю необхідну поведінку доступності.

### Інше {#elsewhere}

Компоненти `Map`, `MapMarker`, `MapPointPicker` та `MapCoverageLayer` мають власну
сторінку: [Мапи](./maps.md). Поля введення `Field.*` описано в розділі [Форми](./forms.md).

## Дослідницькі документи {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="uk" />

`@omnitron-dev/prism/components/research` додає шлях «Markdown із збереженням вихідного коду → типізований документ → React». Імпортуйте `@omnitron-dev/prism/components/research/styles.css` один раз. Модуль підтримує GFM, стабільні Unicode-якорі заголовків, застереження (admonitions), вкладки, KaTeX і суворі діаграми Mermaid. `parseResearchMarkdown(source, documentId)` повертає дерево документа, структуру заголовків та діагностику; атрибути вузлів зберігають позиції у вихідному тексті.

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

Використовуйте `$...$` / `$$...$$` для математики, блок коду `mermaid` для діаграм і блок коду `prism`, що містить `{"type":"quantity","version":1,"props":{"value":3}}`, для зареєстрованого віджета. `:::note`, `:::warning` та `:::tabs` із вкладеними `:::tab{label="..."}` використовують синтаксис директив. Користувацькі віджети — це звичайні React-компоненти, що належать хосту, з явною версіонованою валідацією пропсів. Вихідний текст не може імпортувати JavaScript, реєструвати компоненти чи надавати доступ. Реєстри належать кожному окремому документу, а не глобальному стану процесу. `TipTapRenderer` також надає `nodeRenderers` та `inheritRegisteredNodes`; наявні глобальні реєстрації підтримуються за замовчуванням, тоді як `ResearchDocument` вимикає успадкування.

Сирий HTML та непідтримувані конструкції залишаються інертними з формуванням діагностики вихідного коду. Непідтримувані рушії діаграм зберігають свій вихідний код; Pintora не інтерпретується як Mermaid. TeX виконується з вимкненим режимом довіри та обмеженнями на розгортання макросів і розмір. Вихідний код Mermaid не може змінювати конфігурацію рендерера; відрендерений SVG очищується (санітизується) та відображається як ізольоване SVG-зображення, зберігаючи стилі макета без вставки контрольованого документом CSS на сторінку. Активні елементи та посилання видаляються; межа зображення браузера вимикає скрипти та зовнішні ресурси. Зміни теми серіалізуються. Діаграми центруються в межах своєї природної ширини та стискаються до 75% на вузьких екранах перед тим, як з'явиться горизонтальна прокрутка; власні рендерери можуть повторно використовувати `diagramMediaStyle(viewBox, fit)` та `useDiagramFontRevision(fontFamily)` з `@omnitron-dev/prism/components/doc-layout`. Передавайте `sourceProfile="docusaurus"` під час рендерингу вмісту, який використовує явні якорі заголовків `{#id}` та посилання на фрагменти з просторами імен. Для рендерингу недовірених або приватних повідомлень `Markdown` з `@omnitron-dev/prism/components/content-renderer` підтримує `embeddedMedia="text"`, щоб відображати описи зображень, залишаючи звичайні посилання клікабельними. Обмеження на вихідний текст, AST, блоки та ребра обмежують прийняті вхідні дані, **а не час виконання**: Mermaid працює в головному потоці браузера. Віджети, що належать хосту, повинні самостійно дотримуватися політик хоста щодо доступності, ресурсів, мережі та дозволів. Цей рендерер забезпечує представлення, а не перевірку доведень чи предметно-орієнтовану семантику доведення. Хост володіє незмінною ідентичністю ревізії, перевіркою дайджесту, авторизацією та публікацією. Невідомі блоки або блоки з помилками зберігають вихідний код замість того, щоб маскуватися під успішну верифікацію.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="uk" />

Блочно-орієнтований науковий редактор, який використовує Tiptap/ProseMirror і той самий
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

`initialSource` навмисно є початковим значенням, а не контрольованим рядком на кожне
натискання клавіші. Замініть React `key` під час завантаження іншої редакції або
явного узгодження конфлікту. `onChange` отримує синхронний незмінний знімок
`ResearchSnapshot` (`format`, `blocks`, `getSource()`); операція збереження не
чекає на відкладене (debounced) оновлення. Зберігайте повернутий Markdown, а не
внутрішній JSON ProseMirror. Хост володіє ревізіями, авторизацією, запитами на
збереження, конфліктами та спільною роботою.

| Властивість | Призначення |
| ---- | ------- |
| `initialSource` | Початковий Markdown. Для незмінених блоків зберігається оригінальний вихідний текст. |
| `onChange` | Знімок транзакції; зберігайте останній знімок у ref, щоб уникнути повторного рендерингу всього застосунку. |
| `ref` | `getSnapshot()` та `focus()`. |
| `readOnly` | Блокує як елементи керування, так і редаговану область. |
| `maxSourceLength` | Обмеження довжини вихідного тексту в кодових одиницях UTF-16, обмежене глобальним лімітом парсера дослідницьких документів. |
| `labels`, `previewLabels` | Мітки елементів керування редактора та спільні мітки наукового попереднього перегляду. |
| `widgets` | Явний реєстр `ResearchWidgets` з обмеженою областю дії. |
| `insertions` | Додаткові шаблони блоків `{ id, label, source, keywords? }`, надані хостом. |
| `blockControls` | Показувати одну контекстну бічну панель блоку (за замовчуванням `true`). Клавіатурні команди залишаються доступними, коли панель приховано. |
| `className`, `sx` | Налаштування представлення, сумісне з темою. |

Введіть `/` у порожньому абзаці, щоб відкрити палітру вставки. Заголовки, списки,
списки завдань, код, вбудовані рівняння та прості таблиці GFM мають редаговану структуру.
Блокові рівняння, діаграми, зареєстровані віджети та непідтримуваний синтаксис зберігають
вихідний код як атомарні блоки з науковим попереднім переглядом і діалогом редагування
вихідного коду. Контекстна бічна панель пропонує вставку та меню блоку біля блоку під
курсором або вибраного блоку. Перетягніть маркер, щоб змінити порядок; на сенсорних
пристроях використовуйте меню. Ctrl/Command + Alt + Up/Down переміщує поточний блок без
вказівника. Усі три шляхи використовують спільні транзакції ProseMirror на основі
ідентифікаторів, відхиляють застарілі ідентифікатори та зберігають курсор усередині
переміщеного абзацу. Кожна окрема операція над блоком є незалежним кроком скасування
(undo), відокремленим від сусіднього набору тексту. Мітки `blockMenu` та `dragBlock`
можна локалізувати. Для документа монтується лише одна бічна панель; науковий вміст не
копіюється в друге редаговане дерево DOM. Редагування всього документа та вихідного коду
блоку є явними операціями. Перемикання в режим `readOnly` закриває відкриті діалоги
редагування та блокує команди транзакцій. Непідтримувані об'єднання клітинок у таблицях і
операції, що перевищують бюджет, відхиляються, а не тихо вирівнюються чи обрізаються.

Незмінені блоки зберігають оригінальні символи закінчення рядка та синтаксис. Відредаговані
підтримувані блоки серіалізуються з екрануванням Markdown. Це **не** гарантує побайтового
збереження після кожного редагування: перенесення через буфер обміну HTML може канонізувати
звичайний Markdown. Атоми формул, непрозорий науковий вихідний код і підтримуване
форматування зберігаються. Посилання у стилі виносок, вирівняні таблиці та невідомі
конструкції залишаються блоками вихідного коду, а не деструктивно апроксимуються.
Ідентифікатори блоків сесії не є стабільними ідентифікаторами публікації чи цитування;
зберігайте незмінну ідентичність редакції та локатори вихідного коду в моделі застосунку.

Наукові попередні перегляди активуються поблизу видимої області. React не перерендерює
батьківський документ для кожної транзакції; серіалізація незмінених блоків кешується
за незмінним вузлом ProseMirror. Серіалізація та структурна валідація все ще мають витрати,
пропорційні розміру документа, а подання вузлів React також мають свою вартість. Вимірюйте
затримку введення в браузері окремо від парсингу чи серіалізації; не надається жодних
гарантій щодо константного часу редагування чи довільного розміру документа.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="uk" />

Налаштовувана поверхня React Flow для типізованих відношень знань. Модель
даних не залежить від координат вузлів React Flow. Відношення є повноправним
вузлом з упорядкованими іменованими вхідними та вихідними входженнями; воно не
зводиться до непов'язаних попарних ребер.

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

Компонент не верифікує відношення. Хост визначає, чи представляє воно цитування,
гіпотезу, виведення або інше відношення. Повторювані учасники в різних ролях
зберігаються, а цикли дозволені. Валідація вхідних даних відхиляє дублікати
ідентифікаторів та завислі посилання. Ідентифікатори сутностей і відношень мають
незалежні простори імен.

| Властивість | Призначення |
| ---- | ------- |
| `data` | `KnowledgeGraphData` із сутностями та відношеннями. |
| `visibleBudget` | Максимальна кількість видимих вузлів сутностей + відношень; за замовчуванням 300. |
| `labels` | Локалізовані елементи керування, інструкції та діагностика. |
| `onSelect` | Вибір сутності або відношення, включно зі скиданням вибору. |
| `layout` | Надані хостом координати для `KnowledgeProjection`. |
| `onLayoutChange` | Візуальні координати після перетягування; не є семантичною мутацією графа. |
| `renderDetails` | Інспектор хоста для вибраного об'єкта. |
| `height` | Висота карти, за замовчуванням 560px. |
| `edgeLabelGap` | Мінімальний проміжок у просторі полотна між виміряними мітками ролей і вузлами; за замовчуванням 8. |
| `edgeLabelMaxWidth` | Максимальна ширина мітки перед перенесенням, в одиницях полотна; за замовчуванням 240. |
| `className`, `sx` | Стилізація та інтеграція з темою. |

Індекс із пошуком і карта мають спільний вибір. Кнопка розгортання відкриває доступну повноекранну робочу область, діалог якої бере свою доступну назву з видимого заголовка графа (`aria-labelledby`), зберігаючи вибір і розташування; клавіша Escape або кнопка згортання закриває діалог і повертає фокус клавіатури на кнопку розгортання (`labels.title`, `labels.expand` та `labels.collapse` локалізують ці елементи керування). Доступні з клавіатури елементи керування індексом
і подання списку забезпечують альтернативи просторовій навігації. Обмежений окіл
допускає відношення лише разом з усіма його кінцевими точками. Інтерфейс явно
повідомляє про пропущені відношення. Великий граф починається з індексу, з якого
користувач обирає окіл; відсутнє ребро в цьому поданні не означає відсутності зв'язку.
Передавайте лише авторизовані дані: цей бюджет представлення не є контролем доступу,
обмеженням сховища або заміною серверної пагінації. Стандартна сітка є детермінованим
початковим розташуванням, а не причинно-наслідковим впорядкуванням. Використовуйте
`entityNodeId` та `relationNodeId` під час передачі координат.

Мітки ролей спільно використовують один вимірюваний шар розміщення. Кожне впорядковане
входження зберігає свій повний текст та ідентичність, включно з повторюваними
учасниками. Prism вимірює відрендерений прямокутник мітки, переносить довгі назви ролей
і розміщує прямокутники так, щоб вони не перекривали інші мітки та вузли. Зміщені мітки
мають пунктирну виноску до середини свого шляху. Розміщення є детермінованим для
виміряної геометрії; воно не гарантує глобально мінімального макета та не кодує
семантичний пріоритет через позицію.

Компонент перераховує розміщення, коли змінюються шляхи, текст, шрифти або розміри
вузлів. Панорамування та масштабування трансформують ту саму геометрію сцени. Кнопка
вписування в екран враховує мітки за межами вузлів; подальші редагування зберігають
поточну видиму область користувача. Усі допущені ребра залишаються змонтованими, щоб
відсікання за межами видимої області не могло тихо відкинути ролі чи змінити їхнє
розміщення. `visibleBudget` усе одно обмежує допущену проєкцію інцидентності. Виберіть
лінію, щоб оглянути її відношення та повний упорядкований список портів; індекс із
пошуком залишається клавіатурною альтернативою.

### Вибір рушія та межі застосування {#engine-choices-and-scope}

Науковий редактор розширює наявний стек Tiptap/ProseMirror, уникаючи створення
другої несумісної моделі документа. BlockNote забезпечує готовий блоковий інтерфейс на
базі ProseMirror; Lexical пропонує іншу систему стану редактора та плагінів; Slate/Plate,
Milkdown, Editor.js та Quill мають інші контракти інтеграції. Жоден із них не є автоматично
швидшим для такого навантаження. Обраний шлях об'єднує під одним контрактом дизайн MUI на
боці хоста в Prism, збереження Markdown та науковий рендеринг.
[Рекомендації щодо продуктивності](https://tiptap.dev/docs/guides/performance) Tiptap
визначили підхід до підписок на транзакції та ізольованого рендерингу React.

React Flow використовується для інтерактивних діаграм відношень із можливістю інспектування.
Його [рекомендації щодо продуктивності](https://reactflow.dev/learn/advanced-use/performance)
визначають використання стабільних компонентів вузлів, мемоїзованих проєкцій та
обмежених подань. Рендерери на основі Canvas або WebGL, такі як Cytoscape чи Sigma,
залишаються можливим вибором на рівні хоста для агрегованих оглядів після вимірювання
реального масштабу. Поточний компонент не є необмеженим полотном на мільйон вузлів або
рушієм семантичного виведення. Обидва компоненти підтримують мітки, дані, політики та
реєстри розширень, що належать застосунку; жоден із них не вимагає конкретного
предметно-орієнтованого бекенду.

Дослідницький редактор Prism є незалежно реалізованим інтерфейсом на відкритому ядрі
Tiptap/ProseMirror. Він не включає платний шаблон Tiptap Notion. Стиль взаємодії з блоками
не є форматом зберігання чи моделлю доведення. Спільна робота в реальному часі, постійні
ідентифікатори блоків, офлайн-чернетки, предметно-орієнтовані семантичні команди та
перевірка доведень вимагають явних протоколів хоста і не передбачаються елементами
керування блоками. Набір приймальних браузерних тестів охоплює реальне перетягування,
переміщення з клавіатури, вузькі темні макети, доступність і точні серіалізовані знімки
вихідного коду. Окремий тестовий приклад із набором тексту на 2000 блоках фіксує часові
затримки від події beforeinput до кадру анімації; це локальні діагностичні вимірювання,
а не польовий показник INP чи твердження про найшвидший редактор.

## Вибірковий імпорт компонентів {#opt-in-component-imports}

Console імпортує свої компоненти через окремі точки входу пакета. Кожна точка входу містить як JavaScript, так і оголошення типів у публікованій збірці, тому застосунки можуть використовувати навігацію, зворотний зв'язок і таблиці даних без завантаження мап або редакторів форматованого тексту.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Незалежно можна імпортувати такі групи компонентів:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

Використовуйте `@omnitron-dev/prism/core` для `PrismProvider` та його базових хуків, `@omnitron-dev/prism/layouts` для композиції макетів, `@omnitron-dev/prism/state` для сховищ стану та `@omnitron-dev/prism/auth` для захисників доступу. Мапи та редактори зберігають свої наявні явні підшляхи й можуть завантажуватися лише на тих маршрутах, де вони потрібні. Кореневий barrel-експорт залишається сумісним, але вибіркові імпорти дають споживачеві точніший контроль над графом залежностей.

## Дивіться також {#see-also}

- [Блоки](./blocks.md) — повносторінкові композиції, побудовані з компонентів
- [Макети](./layouts.md) — компоненти оболонки
- [Форми](./forms.md) — `<Field>` та форми на основі схем
- [Каталог хуків](./hooks-catalog.md) — понад 25 React-хуків
- [Тема](./theme.md) — кольори, типографіка, темний режим
