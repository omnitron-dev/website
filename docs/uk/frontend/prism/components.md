---
sidebar_position: 2
id: "uk/frontend/prism/components"
slug: "/uk/docs/frontend/prism/components"
title: "Каталог компонентів"
description: "Покомпонентний довідник віджетів у Prism."
locale: "uk"
canonicalId: "frontend/prism/components"
canonicalSha256: "ad7d30b82411651b"
---

# Каталог компонентів {#components-catalog}

Виберіть завдання, спробуйте приклад і відкрийте **Вихідний код**, щоб переглянути TypeScript.
Довідник залишається доступним навіть із вимкненим JavaScript.

| Завдання | Перейти до |
| --- | --- |
| Пояснити помилку або показати прогрес | [Статус і зворотний зв'язок](#status--feedback) |
| Запропонувати перезавантаження без втрати чернетки | [Сповіщення про оновлення](#update-notices) |
| Подати записи | [Відображення даних](#data-display) |
| Переміщатися між екранами | [Навігація](#navigation) |
| Зібрати введені дані | [Форми](#input--form) |
| Організувати сторінку | [Утиліти макета](#layout--utility) або [макети сторінок](./layouts.md) |
| Зібрати робочий простір для документів | [Макет документа](#doclayout) або [дослідницькі робочі простори](./research.md) |

Використовуйте [блоки](./blocks.md) для готових секцій екрана.
Перед інтеграцією компонента перевірте [імпорти](#per-component-subpaths) та [поведінку клавіатури](#accessibility--across-the-catalog).

## Статус і зворотний зв'язок {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Цей приклад починається у валідному стані. Виберіть **Показати помилку валідації**, щоб переглянути
`FormAlert`; це повідомлення належить цьому прикладу.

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
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Візуальна насиченість |
| `icon` | `ReactNode \| false` | (обчислюється) | Перевизначення (або `false`, щоб приховати) |
| `closable` | `boolean` | `false` | Показувати кнопку закриття |

**`<FormAlert>`** — це канонічна поверхня для **вбудованих** помилок
форм; toast/snackbar призначено для тимчасових фонових подій.
За замовчуванням використовується `severity="error"`; передавайте повідомлення як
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

Наведена вище функція зчитування лише порівнює ідентифікатори збірок. Для технічного обслуговування
використовуйте довірену кінцеву точку стану, яка явно авторизує або завершує утримання.
Перш ніж вмикати блокувальну відповідь, визначте, як відображати кожен стан.

| Знімок | Що бачить користувач | Коли змінюється |
| --- | --- | --- |
| `current` | Без сповіщення | Також початковий серверний знімок до першого зчитування. |
| `scheduled` | Неблокувальне оголошення | Необов'язковий `checkAt` у мілісекундах епохи запитує повторне зчитування. Його досягнення не може розпочати утримання. |
| `holding` | Модальне вікно з обов'язковим `title` | Підтверджений статус або `updates.hold(data)` після автентифікованої відмови через техобслуговування. |
| `unconfirmed` | Блокувальне сповіщення залишається відкритим | Зчитування завершилося з помилкою або втрачено з'єднання під час утримання. Запропонуйте `updates.refresh()`. |
| `available` / `load-error` | Неблокувальне сповіщення з наданою вами дією | Інша збірка або помилка попереднього завантаження Vite. Сама помилка ресурсу не може довести наявність оновлення. |

`useUpdateMonitor` запускає та звільняє спостерігача разом зі своїм компонентом.
Інтервали за замовчуванням становлять 60 секунд у звичайному режимі та 5 секунд під час блокування.
Зчитування завершуються за тайм-аутом через 5 секунд. Приховані або офлайн-вкладки припиняють опитування
і перевіряють знову після повернення. Саме лише невдале зчитування не може зняти утримання. Залишайте
форму змонтованою під модальним вікном. Натискання Escape та кліки по фону не можуть його закрити.
Монітор ніколи не перезавантажує вкладку і не повторює операцію користувача.
Дивіться, як [Console обробляє невдалий маршрут](../../omnitron/console.md#publishing-console-updates).

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="uk" />

Тимчасові глобальні сповіщення. Монтуються один раз через `<PrismProvider>`;
викликаються з будь-якого місця:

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

`<ConfirmDialog>` — це керований компонент: передавайте `open` /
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
поки операція виконується. Також експортується пресет `<DeleteDialog>`.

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

Повноекранна смуга завантаження — типове застосування як fallback для Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Передайте `portal`, щоб рендерити через портал, або перевизначте
індикатор прогресу за допомогою `slots.progress` / `slotProps.progress`.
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
спеціальні експорти `<CardSkeleton>` та `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="uk" />

Дружня картка порожнього стану. Використовуйте в кожному списку, який може бути порожнім.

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
`SearchEmptyContent` та `LoadingEmptyContent` є готовими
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

Перехоплює синхронні помилки рендерингу. Не перехоплює асинхронні помилки та
помилки обробників подій — вони проходять через глобальні обробники помилок window.
Не передавайте `fallback`, щоб використовувати вбудований екран помилки (із деталями
стека в режимі розробки).

Розмістіть межу помилок маршруту навколо outlet і залишайте постійні редактори
поза нею. Якщо нове значення `resetKeys` спричиняє збій, межа помилок
показує fallback один раз. Наступна зміна ключів скидає
вже видимий fallback. Це запобігає повторним спробам відкриття проблемного маршруту
під час того самого оновлення.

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
режими. (Єдиного експорту `<Progress>` немає — вибирайте
потрібний компонент.)

`CountdownRing` веде зворотний відлік до **кінцевого терміну** (`Date` або рядок
ISO), а не протягом тривалості: він переживає повторне монтування та
перехід вкладки у фон, із чим таймер тривалості не справляється.
`totalMs` є лише знаменником для заповненої частки — якщо його не вказати,
кільце починається повним. Воно перемикається на `warningColor` нижче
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

`StatCard` приймає `label` і `value` (обидва обов’язкові), а також `change` (відсоткове значення, що відображається з індикатором напрямку), `icon`, `color`, `subtitle` і `loading`. Компонент розширює `Omit<CardProps, 'children'>`, тому `title` є коректною властивістю — успадкованою від `Card` — але це *заголовок картки*, а не показник статистики. Плитка, якій передали `title` та `total`, відрендерить заголовок із порожнім показником під ним, через що неправильна пара на перший погляд не виглядає зламаною.

| Властивість | Тип | За замовчуванням | Примітки |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Візуальна виразність |
| `title` | `ReactNode` | — | Заголовок шапки картки |
| `subheader` | `ReactNode` | — | Підзаголовок шапки картки |
| `headerAction` | `ReactNode` | — | Слот у верхньому правому куті шапки |
| `actions` | `ReactNode` | — | Рядок дій у нижній частині |
| `disablePadding` | `boolean` | `false` | Вимкнути внутрішні відступи вмісту |

`Card` розширює компонент `Card` з MUI, тому властивості MUI (`onClick`, `elevation`, `sx`, …) передаються наскрізь. Також експортуються `CardSection` і `StatCard`. Картки зазвичай розміщують у `<Grid>` — сам `<Card>` не керує розкладкою.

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
| `src` | `string` | — | URL зображення; резервний варіант — ініціали |
| `name` | `string` | — | Використовується для ініціалів і тексту `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Індикатор статусу (крапка) |
| `badge` | `ReactNode` | — | Кутовий бейдж (наприклад, лічильник) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Резервний варіант **детермінований** — однакове ім’я завжди дає той самий колір та ініціали, тож користувачів легко візуально розрізнити навіть без фото.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="uk" />

`<Badge>` обгортає компонент Badge з MUI (використовуйте `badgeContent` / `variant="dot"`). Для накладеного лічильника зручнішим є допоміжний компонент `<CountBadge>` (із `count` / `max`); `<StatusDot>` рендерить окрему крапку статусу:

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

Низькорівнева таблиця. Для більшості таблиць у застосунку краще використовувати [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) або `<AdminDataTable>` (повторно експортується з `components/admin-filters`), які додають фільтрацію, сортування, пагінацію та дії над рядками.

`<Table>` керується конфігурацією — передайте `columns` і `data` (це не композиція в стилі MUI з `<TableRow>` / `<TableCell>`):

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

Починаючи з Prism 0.4.13, установіть `rowHeader: true` для стовпця, який ідентифікує кожен запис. Його клітинки стають нативними заголовками рядків, тож зчитувач екрана може визначити запис під час читання вимірювання в іншому стовпці. Компонент також підтримує властивості `selectable`, `sortable`, `paginated` та `loading` (див. `TableProps`). І `Table`, і `AdminDataTable` використовують обмежений `TableViewport` із можливістю фокусування з клавіатури та локалізованою властивістю `scrollLabel`. Пагінація залишається поза областю прокрутки й адаптується до ширини контейнера; `maxHeight` обмежує висоту рядків. Фіксовані клітинки заголовка використовують непрозору поверхню теми. Рядки з `onRowClick` реагують на Enter і Space, коли фокус перебуває на самому рядку; клавіатурні події від вкладених елементів керування зберігають свою початкову поведінку.

Використовуйте `TableColumn.minWidth` або `sx` таблиці для зручної ширини стовпців. `AdminDataTable` приймає `minWidth` для всієї таблиці та `ColumnDef.minWidth` для окремих стовпців. Для скомпонованої таблиці MUI повторно використовуйте той самий viewport напряму:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Тримайте пагінацію поза `TableViewport`. Він надає лише область прокрутки, а не дані рядків, сортування чи ще одну реалізацію пагінації.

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

`useChart` об’єднує ваші перевизначення з типовими параметрами теми Prism (кольори, лінії сітки, підказки, шрифти). Завжди використовуйте його замість передавання сирих параметрів ApexCharts — це забезпечує узгоджене оформлення.

Окрема точка входу `components/chart` виключає графіки з головного barrel-файлу компонентів застосунку. Бібліотека побудови графіків завантажується відкладено. Числові значення висоти резервують місце для графіка під час завантаження; обгортка може стискатися всередині flex/grid-робочих просторів. Підказки й легенди успадковують активну тему, включно з користувацькими префіксами CSS-змінних. `prefers-reduced-motion` вимикає анімації, навіть якщо викликач їх увімкнув.

Для операційних часових рядів використовуйте прямі лінії, явні одиниці вимірювання та мітки локального/UTC-часу. `{ x, y: null }` позначає пропущені вибірки; не підставляйте нуль і не з’єднуйте довгі прогалини. Забезпечте доступну назву (`role="img"`, `aria-label`) і табличну альтернативу, коли важливі точні значення. Елементи вибору мають бути звичайними кнопками поза зображенням, доступними з клавіатури. `ChartLegends` переносить довгі підписи.

Підтримувані значення `type`: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (Типу `column` немає — використовуйте `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="uk" />

Слайди передаються як **children** (а не через властивість-масив `slides`):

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

Керуйте станом відкриття та індексом за допомогою `useLightbox`, а потім передайте `getLightboxProps()` на `<Lightbox>` (який приймає масив `slides`). Властивості `controller` немає:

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

Навігація з клавіатури (стрілки, Esc), керування масштабом, мініатюри, лічильник, опційні кнопки завантаження й поширення.

### Вибір точки на карті {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="uk" />

Виберіть точку на локальному шарі GeoJSON, переміщуйте карту або очистьте вибір. Приклад працює з укомплектованим воркером карти та власними даними.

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

Додає: контейнер із фіксованим співвідношенням сторін через `ratio` (без зсуву макета), резервний вміст у разі помилки (URL `fallbackSrc` або `fallback` типу ReactNode), відкладене завантаження за замовчуванням (вимикається через `disableLazy`) та опційний `placeholder` під час завантаження. (Назва властивості — `ratio`, а не `aspectRatio`.)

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

Кожен тег має вигляд `{ id, name, slug, postCount, … }`; хмара масштабує теги пропорційно до `postCount`. `variant="list"` натомість рендерить ранжований список. `onTagClick` отримує повний об’єкт тегу.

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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Елементи навігаційної стежки |
| `heading` | `string` | — | Заголовок сторінки над навігаційною стежкою |
| `activeLast` | `boolean` | `false` | Залишити останній елемент клікабельним |
| `backHref` | `string` | — | Показує стрілку «назад» перед заголовком |
| `action` | `ReactNode` | — | Слот для дії праворуч |
| `linkComponent` | `ElementType` | — | Компонент `Link` маршрутизатора для клієнтської навігації |

Передайте `linkComponent` (наприклад, `Link` із react-router), щоб посилання
навігаційної стежки працювали на боці клієнта. Задайте батьківським елементам реальні адреси призначення, а поточну сторінку залиште без `href`. Поточна сторінка оголошується за допомогою `aria-current="page"`. Цей сайт містить виправлення Prism, яке зберігає читабельність обох рівнів в активній темі ще до гідратації.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="uk" />

Випадне меню. Поєднується з `<IconButton>` або будь-яким іншим тригером:

`<Menu>` керується конфігурацією — передайте `items` (масив `MenuItemDef[]`) і
керуйте станом відкриття та прив'язки за допомогою хука `useMenu`. Дочірніх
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
Також експортується варіант `<ContextMenu>` для контекстних меню за правим кліком.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="uk" />

Багатоколонкове випадне меню для сайтів із розгалуженою навігацією. Воно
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

Конструктор навігації для бічної панелі. Компонент `<DashboardLayout>` використовує його
внутрішньо; ви можете використовувати його окремо:

Керується властивістю `data` — масивом секцій, кожна з яких містить
необов'язковий `subheader` і масив `items` (активний стан
визначається маршрутизатором автоматично):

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
маршрутизатора; індикатор завершується, коли ці значення змінюються:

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
крокового індикатора. `StepperActions` + `useStepper` забезпечують прив'язку дій «далі»/«назад»/«скинути».

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="uk" />

Окремого компонента `<Tab>` немає. Або передайте в `tabs`
масив об'єктів `{ value, label, content }`, або скомпонуйте дочірні
компоненти `<TabPanel>` — `<Tabs>` побудує смугу вкладок на основі `value` / `label`
кожної панелі та відрендерить активну. `onChange`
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

Хук `useTabs` керує станом активного значення за вас, коли це
потрібно за межами компонента.

Некеровані вкладки вибирають доступний елемент. Якщо всі елементи вимкнені, активної
панелі немає. Для попереднього перегляду в режимі лише для читання або подання, що очікує гідратації, зберігайте
вибір у керованому стані `value` та `onChange`. Вибраний вміст залишається
читабельним, поки `disabled` блокує введення; подальше ввімкнення вкладок зберігає цей
вибір.

Для вкладок, які можна закривати окремо, встановіть `closable: true` для кожного елемента та передайте
`onClose(value)`. Іконка закриття є частиною цієї вкладки, а клавіша **Delete** надсилає запит на
закриття, коли вкладка має фокус. Натискання кнопки закриття не вибирає неактивну вкладку.
`closeDisabled` призупиняє можливість закриття, залишаючи вибір доступним;
`closeLabel` надає локалізовану доступну назву. Ті самі параметри працюють і для
дочірніх елементів `TabPanel`. Закриття є запитом: сторона, що викликає, відповідає за підтвердження та
видалення, а також за вибір у керованому режимі. Після видалення фокус переходить до наступної доступної
вкладки або до попередньої, якщо закрито останню. Коли всі вкладки
видалено, сторона, що викликає, має перевести фокус на елемент створення нової вкладки або іншу логічну
наступну дію. За замовчуванням вкладки залишаються такими, що не закриваються.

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

Прокручує вікно назад до самого верху щоразу, коли змінюється маршрут —
передайте поточний `pathname` із маршрутизатора:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Це скидає прокрутку під час навігації — це не плаваюча
кнопка «повернутися вгору». Для неї дивіться хук `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="uk" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Кросбраузерна стилізація нативної прокрутки. На пристроях із точним вказівником повзунок
прозорий у стані спокою та з'являється при наведенні на контейнер або при фокусі з клавіатури всередині.
Зміна видимості не впливає на розмір області прокрутки. Сенсорне введення та режим примусових кольорів
зберігають нативні елементи керування помітними.

`autoHide` за замовчуванням має значення `true`; встановіть `autoHide={false}` для постійного відображення повзунка.
`hideScrollbar` усе ще явно приховує смугу прокрутки, зберігаючи саму прокрутку.
Спільний базовий CSS забезпечує таку саму поведінку для вкладених областей переповнення.

## Введення та форми {#input--form}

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

Кожне текстове поле розширює властивості MUI `TextField`, додаючи такі:

| Властивість | Тип | Примітки |
| ---- | ---- | ----- |
| `name` | `string` | Зв'язується з полем react-hook-form (обов'язково) |
| `rules` | `RegisterOptions` | Правила валідації react-hook-form для конкретного поля |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Успадковано від MUI `TextField` |

Якщо ви обгорнете форму в [`<SchemaProvider>`](./forms.md), повідомлення
схеми Zod передаватимуться в поля (з урахуванням i18n); `rules`
перевизначає їх на рівні окремого поля.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="uk" />

Невеликий чип статусу або категорії (не HTML-елемент форми `<label>`). Використовуйте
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
`soft` (за замовчуванням), `filled`, `outlined` та `inverted`. Кольорові м'які мітки (`soft`)
вимірюють контрастність відносно своєї напівпрозорої заливки, накладеної поверх поверхні
paper теми, а не лише відносно кольору самого тла. Вони добирають тон із
контрастністю щонайменше 4.5:1 для дрібного тексту, за потреби використовуючи розширену
тональну шкалу Prism. Це також обробляє пресети з інвертованими тональними ролями для темної
теми. Інвертовані мітки (`inverted`) для порівняння використовують свою білу поверхню.

Кольори залишаються прив'язаними до CSS-змінних теми та користувацького префікса. Звичайні палітри MUI
без відповідного тону або фірмові кольори, які може визначити лише браузер,
відкочуються до семантичного тексту. `sx` може перевизначити оформлення;
змінюючи колір поверхні або тексту, перевіряйте отриману контрастність. Поряд із кольором
зберігайте текстовий опис стану та використовуйте розбірливі розміри шрифту всередині масштабованих
візуалізацій.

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

Коли `debounce > 0`, `onChange` спрацьовує через зазначену кількість мс після того, як
користувач припинив введення (отримує необроблений рядок) — це позбавляє потреби
підключати `useDebouncedValue` у кожному місці виклику. Кнопка очищення вже
вбудована. `aria-label` називає поле введення незалежно від його плейсхолдера;
`clearTooltip` задає підпис для кнопки очищення.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="uk" />

`<DateRangePicker>` — це діалогове вікно, кероване хуком
`useDateRangePicker` — розгорніть (spread) результат хука в його властивості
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
`translations`, щоб локалізувати діалогове вікно. Також експортується `<DateRangeInput>`
(вбудована форма з двох полів).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="uk" />

Для полів типу «як довго» (TTL, тайм-аути). Значення задає тривалість
**у секундах** (`null` = постійно / безстроково):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` отримує `number | null` (секунди). Передайте `labels`,
щоб локалізувати назви одиниць виміру.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="uk" />

Випадний список країн за ISO 3166 із прапорами та пошуком. Він
**не містить вбудованих ресурсів (asset-free)** — споживач передає список `options` (і
за бажанням функцію `getFlagSrc`); Prism не додає до бандлу дані про
країни:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Значення та подія зміни містять код ISO 3166-1 alpha-2 у нижньому регістрі.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="uk" />

Редактор форматованого тексту на основі TipTap і рендерер лише для читання. Властивість
`toolbar` приймає **пресет** (`'full' | 'standard' |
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

Зміни передаються синхронно під час транзакції редактора; виконуйте debounce для ресурсомісткого збереження чи попереднього перегляду на боці хоста, а не в авторитетній чернетці.

Формат зберігання — JSON-документ TipTap: він переносимий між
редагуванням і переглядом, придатний для повнотекстового пошуку та безпечніший за сирий HTML.
(Рендерер експортується як `TipTapRenderer` — зверніть увагу на велику літеру T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="uk" />

Використовуйте виділену точку входу для відображення збережених документів TipTap, Markdown або HTML. Імпортуйте таблицю стилів один раз у точці входу застосунку, якщо вміст містить підсвічений код. Рендерер автоматично визначає формат на основі отриманого вмісту.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Властивості: `content`, `compact`, `className`, `sx`,
`markdownComponents` і `routerLinkComponent` (передайте
компонент `Link`, інтегрований із роутером, щоб внутрішні посилання залишалися на боці клієнта).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="uk" />

Палітра команд у стилі `Cmd+K`. Вона самостійно керує станом відкриття через
`triggerKey` (за замовчуванням `'k'` + клавіша-модифікатор платформи) — просто передайте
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
shortcut?, onSelect }`. Підтримується нечіткий пошук за заголовком і ключовими словами; навігація
клавішами зі стрілками + Enter; Esc закриває палітру. Передайте `open` / `onOpenChange` для
керованого режиму.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="uk" />

Панель фільтрів над адміністративними таблицями — підтримує типи фільтрів `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Стан централізований:
оголосіть `filters` (масив `FilterConfig[]`), зберігайте єдиний об'єкт `values` і оновлюйте
через один обробник `onChange`:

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
інтерфейсів адміністративних таблиць. (Експорту `<AdminFilters>` немає, як і
вбудованого збереження вигляду.) Елементи керування переносяться в межах доступної ширини. Фільтр `search`
розтягується, щоб зайняти вільний простір; селектори та діапазони стискаються перш ніж
вийти за межі контейнера. Використовуйте одне поле пошуку з debounce на панель інструментів.

Діапазони дат зберігають `<key>From` і `<key>To`; числові діапазони — `<key>Min` і
`<key>Max`. Оновлення діапазону дат передає обидві межі в одному виклику `onChange`, зберігаючи
інші значення фільтрів. Неповний діапазон, включно з числовим нулем, вважається активним
і може бути скинутий. `onReset` дозволяє хосту відновити власні значення за замовчуванням.

## Макет та утиліти {#layout--utility}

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
(передвстановленої властивості `size` немає). Варіанти задаються через властивість `variant`:
- `temporary` (за замовчуванням) — накладається поверх вмісту, закривається натисканням на фон
- `persistent` — зсуває вміст
- `permanent` — завжди видима

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="uk" />

Обгортка для вмісту у вигляді вертикального стека (узгоджений інтервал `gap` між секціями,
необов'язковий `fill`). Вона **не** рендерить заголовок або навігаційний ланцюжок —
компонуйте `<Breadcrumbs>` + заголовок над нею або використовуйте макет.
Для навігаційних ланцюжків використовуйте окремий компонент `<Breadcrumbs>`
(див. вище):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="uk" />

Використовуйте `DocSidebar` для сторінок і `DocSectionNav` для заголовків у межах поточної
сторінки. Надайте кожній сторінці стабільний ID та `href`, щоб її можна було відкрити в іншій вкладці.
Передайте ID поточної сторінки як `activeId`. Для розділу, який лише групує теми,
вкажіть його `children` і не задавайте `href`.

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

У статичному макеті Lumen компонент `DocSidebar` автоматично реєструє ініціалізатор для
поточної сторінки. Користувацький покажчик може використовувати таку саму поведінку.
Розмістіть його корінь **усередині** прокручуваного `nav` або `aside`. Використовуйте стабільний
заголовок і стабільний ID першого елемента на сервері та на клієнті.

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
якірні фрагменти в межах бічної панелі та ручне прокручування читача. Серверний
хук повертає порожній об'єкт за відсутності збирального рендерера або коли
функцію вимкнено. Якщо скрипти вимкнено, поточне посилання залишається позначеним і придатним для використання.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="uk" />

`<Accordion>` керується конфігурацією — передайте масив `items` (дочірнього елемента
`<Accordion.Item>` немає). За замовчуванням відкритою може бути лише одна панель; передайте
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
Також експортується зручна обгортка `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="uk" />

Модуль `animate` експортує `AnimateBorder` — `Box` з
анімованою градієнтною рамкою — та `MotionLazy`, провайдер, що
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

Вбудована панель налаштувань застосунку (режим теми, макет, кольоровий пресет).
Обгорніть застосунок у `<SettingsProvider>`, змонтуйте `<SettingsDrawer>`
один раз і відкривайте його через хук `useSettingsDrawer` — єдиного компонента
`<Settings>` із властивостями `open`/`onClose` немає:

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
з `@omnitron-dev/prism/state`) і записується в localStorage.

### Журнал змін — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="uk" />

Рендерить стрічку змін (єдиного компонента `<Changelog>`
немає — компонуйте `<ChangelogTimeline>` із дочірніх елементів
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

- **Керування фокусом** — `useFocusTrap` у модальних вікнах і панелях,
  `useReturnFocus` під час закриття.
- **Навігація з клавіатури** — повноцінна підтримка для меню, вкладок,
  покрокових майстрів, палітри команд, лайтбокса.
- **ARIA-ролі** — коректні атрибути `role` / `aria-*`.
- **Текст для екранних дикторів** — `<VisuallyHidden>` для кнопок лише з іконкою
  та індикаторів стану.
- **Зменшення руху** — анімації враховують `prefers-reduced-motion`.

Кнопки / поля введення / випадаючі списки успадковують основу доступності MUI v9,
яка відповідає стандарту WCAG 2.1 AA «з коробки».

## Посилання (Refs, React 19) {#refs-react-19}

Кожен компонент Prism надає доступ до свого базового DOM-елемента через
стандартну властивість `ref`. React 19 передає `ref` безпосередньо через
властивості — **обгортка `forwardRef` не потрібна**,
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

Компоненти, які надають імперативний дескриптор, додають його тип
через поле `ref?: Ref<HandleType>` у своєму інтерфейсі властивостей —
ергономіка виклику залишається ідентичною, без потреби в `useImperativeHandle`
на боці споживача.

## Пропси слотів MUI v9 {#mui-v9-slot-props}

Для компонентів зі слотами (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) Prism повторно експортує API `slotProps` із MUI v9.
Застарілі форми `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
усе ще працюють для зворотної сумісності, але виводять попередження про
застарілість у режимі розробки MUI v9 — переходьте на `slotProps={{ input: { … } }}`
тощо під час роботи з кожним відповідним компонентом-споживачем.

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

Використовуйте загальний експорт (barrel) компонентів для наведених нижче елементів керування. В [індексі пакета](../../reference/api-index.mdx) перелічено окремі точки входу для більших модулів, як-от мапи та редактор досліджень.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Також експортуються {#also-exported}

Ці компоненти експортуються з `@omnitron-dev/prism/components`, але не мали
окремого опису вище. Тут наведено їхні реальні сигнатури замість вигаданих
прикладів — головне зафіксувати, що вони існують.

### Списки та макет {#lists-and-layout}

| Компонент | Сигнатура | Опис |
| --------- | --------- | ---- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Віртуалізований список на базі `@tanstack/react-virtual`. Вимірює рядки під час монтування, тому **змінна висота працює коректно**, і рядок може розгортатися без порушення прокручування. `getKey` має бути стабільним — саме він зберігається при зміні порядку. Задайте `maxHeight`, якщо батьківський контейнер не обмежений за висотою, наприклад усередині Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Обгортає кожен прямий дочірній елемент у комірку сітки |
| `ContentRoot` | стилізований `div` | Типографічний контейнер, у який рендерер контенту виводить вміст |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Навігація документом](#doclayout) з необов’язковою компактною панеллю |

### Контент {#content}

| Компонент | Сигнатура | Опис |
| --------- | --------- | ---- |
| `Markdown` | `{ children, className, … }` | Рендерер Markdown, який використовується на сторінках контенту |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Окремий емодзі з набору без завантаження всього набору даних вибору емодзі |
| `FlagIcon` | `{ code, … }` | Прапор країни, який використовується в `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, що перемикається на резервну іконку, якщо джерело зображення недоступне |

### Зворотний зв’язок та накладання {#feedback-and-overlays}

| Компонент | Сигнатура | Опис |
| --------- | --------- | ---- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Сповіщення всередині потоку сторінки, а не біля її краю. Щодо помилок форм див. правила в розділі [Форми](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar без провайдера — для поверхонь, над якими немає `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Спливне вікно (popover), для якого призначено `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Накладені аватари з лічильником переповнення |

### Діаграми {#charts}

| Компонент | Сигнатура | Опис |
| --------- | --------- | ---- |
| `ChartLegends` | `{ … }` | Рядки легенди, які можна використовувати окремо від діаграми |
| `ChartLoading` | `{ sx, className, type }` | Скелетон-заповнювач у формі діаграми |

### Внутрішні компоненти навігації {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` і `NavSectionMini`
складають публічний API навігації й описані вище. Елементи, з яких вони
зібрані — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` —
експортуються, щоб проєкт міг побудувати конфігурацію навігації, яку не
покривають чотири готові пресети. Використовуйте їх лише в таких випадках;
пресети вже містять усю логіку доступності.

### В інших розділах {#elsewhere}

Компоненти `Map`, `MapMarker`, `MapPointPicker` і `MapCoverageLayer` описано
на окремій сторінці: [Мапи](./maps.md). Поля введення `Field.*` наведено в
розділі [Форми](./forms.md).

## Дослідницькі документи {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="uk" />

`@omnitron-dev/prism/components/research` додає маршрут перетворення Markdown → типізований документ → React зі збереженням вихідного тексту. Імпортуйте `@omnitron-dev/prism/components/research/styles.css` один раз. Пакет підтримує GFM, стабільні якорі заголовків у Unicode, виноски, вкладки, KaTeX і суворі діаграми Mermaid. `parseResearchMarkdown(source, documentId)` повертає дерево документа, структуру заголовків і діагностику; атрибути вузлів зберігають позиції у вихідному тексті.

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

Використовуйте `$...$` / `$$...$$` для математичних формул, блок коду `mermaid` для діаграм і блок коду `prism` із вмістом `{"type":"quantity","version":1,"props":{"value":3}}` для зареєстрованого віджета. `:::note`, `:::warning` та `:::tabs` із вкладеними `:::tab{label="..."}` використовують синтаксис директив. Користувацькі віджети — це звичайні React-компоненти, що належать хосту, з явною версіонованою валідацією пропсів. Вихідний текст не може імпортувати JavaScript, реєструвати компоненти або надавати доступ. Реєстри належать кожному окремому документу, а не стану всього процесу. `TipTapRenderer` також надає `nodeRenderers` та `inheritRegisteredNodes`; наявні глобальні реєстрації підтримуються за замовчуванням, тоді як `ResearchDocument` вимикає успадкування.

Сирий HTML і непідтримувані конструкції залишаються інертними та супроводжуються діагностикою вихідного тексту. Непідтримувані рушії діаграм зберігають свій вихідний код; Pintora не інтерпретується як Mermaid. TeX виконується з вимкненим режимом довіри (trust) та з обмеженнями на розгортання макросів і розмір. Вихідний код Mermaid не може змінювати конфігурацію рендерера; відрендерений SVG проходить санітизацію та відображається як ізольоване SVG-зображення, зберігаючи стилі макета без вставляння контрольованого документом CSS на сторінку. Активні елементи та посилання видаляються; межа зображення у браузері вимикає виконання скриптів і завантаження зовнішніх ресурсів. Зміни теми серіалізуються. Обмеження на вихідний текст/AST/блоки/ребра обмежують допустимий ввід, **а не час виконання**: Mermaid працює в головному потоці браузера. Віджети, що належать хосту, повинні самостійно дотримуватися політик хоста щодо доступності, ресурсів, мережі та дозволів. Цей рендерер забезпечує лише відображення, а не перевірку доведень чи семантику Noesis. Хост відповідає за незмінний ідентифікатор ревізії, перевірку дайджесту, авторизацію та публікацію. Невідомі або збійні блоки зберігають вихідний код, а не маскуються під успішну верифікацію.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="uk" />

Блочно-орієнтований науковий редактор на базі Tiptap/ProseMirror із тим самим контрактом для Markdown, математики, діаграм і віджетів, що й у `ResearchDocument`.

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

`initialSource` навмисно є лише початковим значенням, а не контрольованим рядком на кожне натискання клавіші. Замінюйте React `key` під час завантаження іншої редакції або явного узгодження конфлікту. `onChange` отримує синхронний незмінний `ResearchSnapshot` (`format`, `blocks`, `getSource()`); операція збереження не чекає на відкладене оновлення (debounce). Зберігайте повернений Markdown, а не внутрішній JSON ProseMirror. Хост відповідає за ревізії, авторизацію, запити на збереження, конфлікти та спільну роботу.

| Проп | Призначення |
| ---- | ----------- |
| `initialSource` | Початковий Markdown. Оригінальний вихідний текст зберігається для незмінених блоків. |
| `onChange` | Знімок транзакції; зберігайте останній знімок у ref, щоб уникнути повторного рендерингу всього застосунку. |
| `ref` | `getSnapshot()` та `focus()`. |
| `readOnly` | Блокує як елементи керування, так і область редагування. |
| `maxSourceLength` | Обмеження довжини вихідного тексту в кодових одиницях UTF-16, обмежене глобальним лімітом парсера дослідницьких документів. |
| `labels`, `previewLabels` | Підписи елементів керування редактора та спільні підписи наукового попереднього перегляду. |
| `widgets` | Явний ізольований реєстр `ResearchWidgets`. |
| `insertions` | Додаткові шаблони блоків `{ id, label, source, keywords? }`, надані хостом. |
| `blockControls` | Показувати одну контекстну панель керування блоком (за замовчуванням `true`). Клавіатурні команди залишаються доступними, коли панель приховано. |
| `className`, `sx` | Сумісне з темою налаштування зовнішнього вигляду. |

Введіть `/` у порожньому абзаці, щоб відкрити палітру вставлення. Заголовки, списки, списки завдань, код, вбудовані формули та прості таблиці GFM мають редаговану структуру. Блокові формули, діаграми, зареєстровані віджети та непідтримуваний синтаксис зберігають вихідний код як атомарні блоки з науковим попереднім переглядом і діалогом перегляду вихідного тексту. Контекстна бокова панель пропонує вставлення та меню блоку біля блоку під курсором або вибраного блоку. Перетягуйте маркер захвату для зміни порядку; на сенсорних пристроях використовуйте меню. Ctrl/Command + Alt + Up/Down переміщує поточний блок без вказівника. Усі три способи використовують спільні транзакції ProseMirror на основі ідентифікаторів, відхиляють застарілі ідентифікатори та зберігають курсор усередині переміщеного абзацу. Кожна окрема операція з блоком є незалежним кроком скасування (undo), відокремленим від суміжного введення тексту. Підписи `blockMenu` та `dragBlock` можна локалізувати. Для всього документа монтується лише одна бокова панель керування; науковий вміст не копіюється у друге редаговане дерево DOM. Редагування всього документа та вихідного коду блоку є явними операціями. Перемикання в режим `readOnly` закриває відкриті діалоги редагування та блокує команди транзакцій. Непідтримуване об'єднання комірок таблиць і операції, що перевищують бюджет, відхиляються, а не мовчки вирівнюються чи обрізаються.

Незмінені блоки зберігають оригінальні закінчення рядків і синтаксис. Відредаговані підтримувані блоки серіалізуються з екрануванням Markdown. Це **не** гарантує побайтової незмінності після кожного редагування: перенесення через HTML у буфері обміну може канонізувати звичайний Markdown. Атоми формул, непрозорий науковий вихідний код і підтримуване форматування зберігаються. Посилання у стилі виносок (reference-style), вирівняні таблиці та невідомі конструкції залишаються блоками вихідного коду, а не деструктивно апроксимуються. Ідентифікатори блоків сесії не є стабільними ідентифікаторами публікації чи цитування; зберігайте незмінний ідентифікатор редакції та локатори вихідного тексту в моделі застосунку.

Науковий попередній перегляд активується поблизу видимої області (viewport). React не перерендерює батьківський документ на кожну транзакцію; серіалізація незмінених блоків кешується за незмінним вузлом ProseMirror. Серіалізація та структурна валідація все одно мають витрати, пропорційні розміру документа, а React-подання вузлів (node views) також споживають ресурси. Вимірюйте затримку введення в браузері окремо від парсингу чи серіалізації; жодних гарантій щодо константного часу редагування або довільного розміру документа не надається.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="uk" />

Налаштовувана поверхня на базі React Flow для типізованих зв'язків знань. Модель даних не залежить від координат вузлів React Flow. Зв'язок є повноправним вузлом з упорядкованими іменованими вхідними та вихідними входженнями; він не сплющується в непов'язані попарні ребра.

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

Компонент не засвідчує істинність зв'язку. Хост визначає, чи представляє він цитування, гіпотезу, виведення або інший зв'язок. Повторювані учасники в різних ролях зберігаються, а цикли дозволяються. Валідація вхідних даних відхиляє дублікати ідентифікаторів і висячі посилання. Ідентифікатори сутностей і зв'язків мають незалежні простори імен.

| Проп | Призначення |
| ---- | ----------- |
| `data` | `KnowledgeGraphData` із сутностями та зв'язками. |
| `visibleBudget` | Максимальна кількість видимих вузлів сутностей і зв'язків; за замовчуванням 300. |
| `labels` | Локалізовані елементи керування, інструкції та діагностика. |
| `onSelect` | Вибір сутності чи зв'язку, включно зі зняттям вибору. |
| `layout` | Координати, надані хостом для `KnowledgeProjection`. |
| `onLayoutChange` | Візуальні координати після перетягування; це не семантична мутація графа. |
| `renderDetails` | Інспектор хоста для вибраного об'єкта. |
| `height` | Висота мапи, за замовчуванням 560px. |
| `edgeLabelGap` | Мінімальний зазор у координатах полотна між виміряними мітками ролей та вузлами; за замовчуванням 8. |
| `edgeLabelMaxWidth` | Максимальна ширина мітки до перенесення рядка в одиницях полотна; за замовчуванням 240. |
| `className`, `sx` | Стилізація та інтеграція з темою. |

Індекс із пошуком і мапа мають спільний стан вибору. Елемент керування розгортанням відкриває доступну повноекранну робочу область зі збереженням вибору та макета; клавіша Escape закриває її. Доступні з клавіатури елементи керування індексом і подання списком надають альтернативу просторовій навігації. Обмежений окіл допускає зв'язок лише разом з усіма його кінцевими точками. Інтерфейс користувача явно повідомляє про пропущені зв'язки. Великий граф починається з індексу, з якого користувач обирає окіл; відсутнє ребро в цьому поданні не означає відсутності зв'язку. Передавайте лише авторизовані дані: цей бюджет відображення не є контролем доступу, обмеженням сховища чи заміною серверної пагінації. Стандартна сітка є детермінованим початковим макетом, а не причинно-наслідковим упорядкуванням. Використовуйте `entityNodeId` та `relationNodeId` під час передавання координат.

Мітки ролей використовують спільний вимірюваний шар розміщення. Кожне впорядковане входження зберігає свій повний текст та ідентифікатор, включно з повторюваними учасниками. Prism вимірює відрендерений прямокутник мітки, переносить довгі назви ролей і розміщує прямокутники так, щоб вони не перекривали інші мітки та вузли. Зміщені мітки мають пунктирну виноску до середини власного шляху. Розміщення є детермінованим для виміряної геометрії; воно не гарантує глобально мінімального макета і не кодує семантичний пріоритет через позицію.

Компонент переобчислює розміщення, коли змінюються шляхи, текст, шрифти або розміри вузлів. Панорамування та масштабування трансформують ту саму геометрію світу. Елемент керування вписуванням у вікно враховує мітки за межами вузлів; подальші зміни зберігають поточну видиму область користувача. Усі допущені ребра залишаються змонтованими, щоб відсікання за видимою областю не могло непомітно відкинути ролі або змінити їхнє розміщення. `visibleBudget` усе одно обмежує допущену проєкцію інцидентності. Виберіть лінію, щоб оглянути її зв'язок і повний упорядкований список портів; індекс із пошуком залишається альтернативою для роботи з клавіатури.

### Вибір рушіїв та межі застосування {#engine-choices-and-scope}

Науковий редактор розширює наявний стек Tiptap/ProseMirror, що дозволяє уникнути другої несумісної моделі документа. BlockNote надає готовий блоковий інтерфейс на базі ProseMirror; Lexical пропонує іншу модель стану редактора та систему плагінів; Slate/Plate, Milkdown, Editor.js і Quill мають інші контракти інтеграції. Жоден із них не є автоматично швидшим для цього навантаження. Обраний шлях об'єднує дизайн MUI під контролем хоста в Prism, збереження Markdown і науковий рендеринг у межах єдиного контракту. [Рекомендації щодо продуктивності](https://tiptap.dev/docs/guides/performance) від Tiptap визначили підхід до підписок на транзакції та ізольованого рендерингу React.

Для інтерактивних діаграм зв'язків із можливістю інспектування використовується React Flow. Його [рекомендації щодо продуктивності](https://reactflow.dev/learn/advanced-use/performance) лежать в основі стабільних компонентів вузлів, мемоїзованих проєкцій та обмежених подань. Рендерери на Canvas або WebGL, як-от Cytoscape чи Sigma, залишаються можливим вибором на рівні хоста для агрегованих оглядів після вимірювання реального масштабу. Поточний компонент не є необмеженим полотном на мільйон вузлів або рушієм семантичного виведення. Обидва компоненти підтримують підписи, дані, політики та реєстри розширень, якими керує застосунок; жоден із них не вимагає конкретного предметного бекенду.

Дослідницький редактор Prism — це незалежно реалізований інтерфейс на відкритому ядрі Tiptap/ProseMirror. Він не містить платного шаблону Tiptap Notion. Блоковий стиль взаємодії не є форматом зберігання чи моделлю доведення. Спільна робота в реальному часі, постійні ідентифікатори блоків, офлайн-чернетки, семантичні команди Noesis і перевірка доведень вимагають явних протоколів хоста та не передбачаються елементами керування блоками. Браузерний набір приймальних тестів охоплює реальне перетягування, переміщення з клавіатури, вузькі темні макети, доступність і точні серіалізовані знімки вихідного тексту. Окремий тестовий приклад введення з 2000 блоків фіксує часові інтервали від beforeinput до кадру анімації; це локальні діагностичні вимірювання, а не польовий показник INP чи заява про найшвидший редактор.

## Вибірковий імпорт компонентів {#opt-in-component-imports}

Console імпортує свої компоненти через виділені точки входу пакета. Кожна точка входу в опублікованій збірці містить як JavaScript, так і оголошення типів, тож застосунки можуть використовувати навігацію, зворотний зв'язок і таблиці даних без завантаження мап чи редакторів форматованого тексту.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Незалежно можна імпортувати такі групи компонентів:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

Використовуйте `@omnitron-dev/prism/core` для `PrismProvider` та його базових хуків, `@omnitron-dev/prism/layouts` — для побудови макетів, `@omnitron-dev/prism/state` — для сховищ стану та `@omnitron-dev/prism/auth` — для захисників доступу. Мапи та редактори зберігають свої наявні явні підшляхи й можуть завантажуватися лише на тих маршрутах, де вони потрібні. Кореневий barrel-файл залишається сумісним, але вибірковий імпорт надає споживачеві точніший контроль над графом залежностей.

## Дивіться також {#see-also}

- [Блоки](./blocks.md) — повносторінкові композиції, побудовані з компонентів
- [Макети](./layouts.md) — компоненти каркаса інтерфейсу
- [Форми](./forms.md) — `<Field>` та форми на основі схем
- [Каталог хуків](./hooks-catalog.md) — понад 25 React-хуків
- [Тема](./theme.md) — кольори, типографіка, темний режим
