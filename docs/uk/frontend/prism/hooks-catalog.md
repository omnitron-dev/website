---
sidebar_position: 6
id: "uk/frontend/prism/hooks-catalog"
slug: "/uk/docs/frontend/prism/hooks-catalog"
title: "Каталог хуків"
description: "48 React-хуків, які експортуються з @omnitron-dev/prism/hooks."
locale: "uk"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "36c23d1e6d1058b1"
---

# Каталог хуків {#hooks-catalog}

`@omnitron-dev/prism/hooks` містить хуки, які використовуються компонентами
внутрішньо та відкриті для вашого коду. Усі вони безпечні для SSR завдяки
`useIsomorphicLayoutEffect` там, де це потрібно.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Стан і дані {#state--data}

### `useArray<T>` {#usearrayt}

Реактивні операції з масивами без ручного виклику setState:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

Поточний масив — це `value` (а не `items`). Повертає:

| Елемент | Дія |
| ------ | ------ |
| `value` | Поточний масив |
| `setValue(items)` | Замінити весь масив |
| `push(item)` | Додати в кінець |
| `pushMany(items)` | Додати кілька елементів у кінець |
| `remove(itemOrPredicate)` | Видалити перше відповідне значення або елемент за предикатом |
| `removeAt(index)` | Видалити за індексом |
| `removeWhere(pred)` | Видалити всі елементи, що відповідають предикату |
| `updateAt(index, item)` | Замінити елемент за індексом |
| `updateAtPartial(index, partial)` | Об'єднати часткові зміни за індексом |
| `updateWhere(pred, update)` | Оновити всі елементи, що відповідають предикату |
| `insertAt(index, item)` | Вставити за індексом |
| `move(from, to)` | Змінити порядок |
| `swap(a, b)` | Поміняти місцями два індекси |
| `clear()` | Скинути до `[]` |
| `reset()` | Скинути до початкового значення |
| `reverse()` / `sort(cmp?)` | Перевпорядкувати на місці |

Також доступні немутуючі допоміжні методи (`filter`, `find`, `findIndex`, `includes`) та
обчислювані властивості (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Асинхронний стан, безпечний щодо життєвого циклу — коректно обробляє розмонтування під час запиту.

```tsx
const { data, loading, error, execute, reset } = useAsync(
  async (id: string) => fetchUser(id),
  { immediate: false },
);

useEffect(() => { execute(userId); }, [userId]);

if (loading)        return <Spinner />;
if (error)          return <ErrorCard error={error} />;
return <UserCard user={data!} />;
```

Повертає `{ data, loading, error, execute, reset, setData, setError }`.
Параметри: `{ initialData, immediate, onSuccess, onError }`. Якщо компонент
розмонтовано до завершення промісу, стан не оновлюється (без попереджень про витоки). Для
варіанту «запустив і забув» без відстеження даних дивіться `useAsyncFn`
(`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect`, який пропускає перший рендер — корисний для сценарію «реагувати на
зміну пропса, але не на початкове монтування»:

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Реактивні дзеркала сховищ. Обидва хуки повертають об'єкт (а не кортеж
`[value, setValue]`):

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` повертає `{ state, setState, remove, hasValue }` і
зберігає дані між перезавантаженнями в межах сесії вкладки. `useCookies(key, initialState,
options)` повертає `{ state, setState, setField, resetState }` — він керує
одним ключем cookie, а не списком. Працює в парі з `useLocalStorage` (реекспортується
з `@omnitron-dev/prism/hooks`).

### `useConfigFromQuery` {#useconfigfromquery}

Синхронізує **конфігурацію теми** (preset / mode / primary / direction /
density / contrast) із query-параметрами URL — для посилань на демо чи попередній перегляд, якими можна ділитися. Це не універсальний хук для стану запиту на основі схеми.

```tsx
const {
  configFromUrl,   // parsed UrlConfigValues from the current URL
  updateUrl,       // (partial) => void — writes via history.replaceState
  clearUrl,        // () => void — strips all recognised params
  generateUrl,     // (partial, baseUrl?) => string — build a share link
  hasUrlConfig,    // boolean
} = useConfigFromQuery({
  onConfigChange: (cfg) => {
    if (cfg.preset) setPreset(cfg.preset);
    if (cfg.mode)   setMode(cfg.mode);
  },
});

const shareUrl = generateUrl({ preset: 'luxury', mode: 'dark' });
```

Кнопки «Назад» і «Вперед» у браузері оновлюють `configFromUrl`. Щоб відображати зміни, внесені через
панель налаштувань, передайте `{ syncToUrl: true, values: currentSettings }`. Вхідне
посилання, яким поділилися, має пріоритет під час монтування. Зміни зберігають інші
query-параметри, фрагмент URL і стан історії маршрутизатора.

Розпізнавані параметри: `preset`, `mode`, `primary` (hex), `dir`, `density`,
`contrast` (перейменування через параметр `paramNames`). Для довільного типізованого
стану query-параметрів розбирайте `URLSearchParams` самостійно або використовуйте завантажувач маршрутизатора.

## Таймери та життєвий цикл {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` веде зворотний відлік до певної
мітки часу, оновлюючись щосекунди та повертаючи двозначні рядки.
`useCountdownSeconds(n)` — це зворотний відлік із ручним запуском (ідеально підходить для таймерів
повторного надсилання OTP): він залишається на значенні `n`, доки ви не викличете `start()`.

### `useThrottle<T>` {#usethrottlet}

Обмежує частоту оновлення значення, що швидко змінюється, щонайбільше одним оновленням за `ms`:

```tsx
const throttled = useThrottle(scrollY, 100);
```

Відрізняється від debounce — throttle видає початкове значення на вході, а потім
щонайбільше одне значення за часове вікно.

### `useOnlineStatus` {#useonlinestatus}

Реактивний `navigator.onLine`. Повертає об'єкт, а не просте булеве значення:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Слухає події `online` + `offline` (безпечний для SSR через
`useSyncExternalStore`).

## Розмітка та розміри {#layout--sizing}

### `useClientRect` {#useclientrect}

Обмежувальний прямокутник + розміри прокрутки. Хук сам надає ref:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Значення за замовчуванням дорівнюють `0` (ніколи не бувають null) й оновлюються при зміні розміру або прокрутці.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

Внутрішньо застосовує debounce (100 мс за замовчуванням), щоб уникнути зайвих перерендерів, і
надає булеві прапорці контрольних точок, узгоджені з MUI.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` повертає координати прокрутки `x` / `y` (не `scrollX` / `scrollY`),
а також напрямок і прапорці досягнення країв. `useScrollOffsetTop(defaultValue)` повертає
`{ offsetTop, elementRef }` — прикріпіть `elementRef`, щоб відстежувати відступ елемента
замість фіксованого значення в пікселях.

### `useBackToTop` {#usebacktotop}

Повертає стан видимості + обробник прокрутки догори. Поріг передається як
позиційний аргумент — рядок `'NN%'` (прогрес прокрутки) або число в пікселях
(відстань від нижнього краю); за замовчуванням `'90%'`:

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
```

## Видимість і фокус {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

Хук повертає callback `ref` для прикріплення (він не приймає ref як аргумент):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

Повертає `{ ref, entry, isIntersecting, disconnect }`. Основа для
патернів лінивого завантаження.

### `useInfiniteScroll` {#useinfinitescroll}

Приймає функцію завантаження сторінки (а не конфігурацію `hasMore`/`onLoadMore`) і
сам керує станом пагінації:

```tsx
const { items, isFetchingMore, hasNextPage, fetchNextPage, sentinelRef } =
  useInfiniteScroll<Row>(
    async ({ cursor, pageSize }) => {
      const res = await api.list({ cursor, limit: pageSize });
      return { items: res.rows, pageInfo: { hasNextPage: res.hasMore, endCursor: res.next } };
    },
    { pageSize: 20 },
  );

<>
  {items.map(i => <Row key={i.id} {...i} />)}
  <div ref={sentinelRef}>{isFetchingMore && <Spinner />}</div>
</>
```

Функція завантаження повертає `{ items, pageInfo: { hasNextPage, endCursor } }`;
хук об'єднує сторінки в плоский список `items` та автоматично завантажує наступну порцію, коли `sentinelRef`
перетинає область видимості. Використовуйте обережно — для більшості застосунків звичайна пагінація зручніша за нескінченну прокрутку.

### `useFocusTrap` {#usefocustrap}

Хук повертає `{ ref, focusFirst, focusLast }` — деструктуруйте `ref`.
Параметр активації називається `enabled` (не `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Утримує навігацію клавішею Tab усередині контейнера (параметри: `enabled`,
`autoFocus`, `restoreFocus`, `focusableSelector`). Компоненти модального вікна / висувної панелі /
діалогу використовують цей хук внутрішньо.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Комбінація клавіш задається об'єктом-дескриптором `{ key, ctrl?, shift?, alt?, meta? }`
(по одному на виклик), а не рядком `'cmd+k'` чи масивом:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` відповідає клавіші Ctrl або Cmd. Установіть `ignoreInputs: true`, щоб вимкнути
гарячу клавішу, коли фокус перебуває в полі input / textarea / contenteditable
(за замовчуванням вимкнено); `enabled` повністю вмикає або вимикає слухач.

## Взаємодія {#interaction}

### `useDoubleClick` {#usedoubleclick}

Розрізняє одинарний і подвійний клік (вбудована затримка, завдяки якій одинарні
кліки спрацьовують лише після завершення вікна подвійного кліку). Параметри: `click`,
`doubleClick`, `timeout`; хук повертає єдиний обробник кліку:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Запускає запит на вимогу, а не під час монтування. Передайте функцію запиту;
викликайте `query(variables)` для його виконання:

```tsx
const { query, data, isLoading, isSuccess } = useLazyQuery(
  (q: string) => searchApi(q),
  { cacheTime: 60_000 },
);

<>
  <SearchInput value={q} onChange={setQ} debounce={300} />
  <Button onClick={() => query(q)}>Search</Button>
  {isSuccess && <Results items={data!.items} />}
</>
```

Повертає `{ data, error, isLoading, isSuccess, isError, isCalled,
isFetching, isRefetching, query, refetch, reset, setData }` з необов'язковими
параметрами `cacheTime` / `staleTime` / `retry`.

### `useMutation` (від Prism) {#usemutation-prisms}

```tsx
// useMutation(mutationFn, options) — mutationFn is the first positional arg.
const save = useMutation(
  (data) => api.save(data),
  {
    onMutate:  (data) => { setLocal(data); toast.info('Saving…'); },      // optimistic update
    onSuccess: () => toast.success('Saved'),
    onError:   (e) => { setLocal(previous); toast.error(`Save failed: ${e.message}`); }, // rollback
  },
);

<Button onClick={() => save.mutate(values)} disabled={save.isLoading}>
  Save
</Button>
```

`useMutation` із Prism повертає `{ mutate, isLoading, isSuccess, isError,
isIdle, data, error, reset }` — оптимістичні оновлення виконуйте в `onMutate`, а відкочуйте
їх в `onError` (окремих параметрів `optimistic`/`rollback` немає).

Для RPC-мутацій краще використовувати `useMutation` із
`@omnitron-dev/netron-react` — він інтегрується з кешем.
Версія з Prism призначена для не-RPC операцій.

### `usePopoverHover` {#usepopoverhover}

Стан відкриття спливаючого вікна, керований наведенням курсора. Повертає ref тригера + обробники відкриття/закриття + якірний елемент (без готових наборів `triggerProps` / `popoverProps`):

```tsx
const { open, anchorEl, onOpen, onClose, elementRef } =
  usePopoverHover<HTMLDivElement>();

<Box ref={elementRef} onMouseEnter={onOpen} onMouseLeave={onClose}>
  <Avatar />
</Box>
<Popover open={open} anchorEl={anchorEl} onClose={onClose}>
  <UserCard />
</Popover>
```

### `usePasswordVisibility` {#usepasswordvisibility}

Повертає `{ visible, toggle, show, hide, type }` (стан + допоміжні функції, а не
готову кнопку). Підключіть `type` та `toggle` до власного елемента керування в полі вводу:

```tsx
const { type, visible, toggle } = usePasswordVisibility();

<TextField
  type={type}
  slotProps={{
    input: {
      endAdornment: (
        <IconButton onClick={toggle} aria-label="Toggle password visibility">
          {visible ? <VisibilityOff /> : <Visibility />}
        </IconButton>
      ),
    },
  }}
/>
```

## SSR та ізоморфізм {#ssr--isomorphism}

### `useIsomorphicLayoutEffect` {#useisomorphiclayouteffect}

`useLayoutEffect` на клієнті; `useEffect` на сервері — допомагає уникнути
попереджень SSR:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Використовуйте щоразу, коли ваш ефект потребує синхронного виконання після рендера
за наявності SSR.

## Хуки, що використовуються компонентами внутрішньо {#hooks-used-internally-by-components}

Вони експортуються, але зазвичай застосовуються через відповідний
компонент:

| Хук | Компонент / область |
| ---- | --------- |
| `useMenu` | `<Menu>` (з `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — лише стан відкриття та індекс; масштабуванням керує сам компонент |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (з `/core`) |
| `useSettingsStore` | налаштування / режим теми / щільність (з `/state`) |
| `useLayoutContext` | макети (з `/layouts`) |

`useCarousel` навмисно відсутній у цій таблиці. Він експортує
стан каруселі — індекс, межі, автовідтворення — для слайдера, який ви рендерите
самостійно, і **не** керує `<Carousel>`: цей компонент зберігає
власну копію того самого стану та не приймає контрольованих пропсів, тому жодні
дії з хуком не зможуть ним керувати. Використовуйте або одне, або інше.

Темний режим керується через `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) — хука `useColorMode` не існує. `<ConfirmDialog>` та
`<CommandPalette>` існують лише як компоненти (без парного хука `use*`).

## Патерни композиції {#composition-patterns}

Хуки вільно комбінуються між собою:

```tsx
function ProductGrid({ filters }: { filters: ProductFilters }) {
  const { items, isFetchingMore, fetchNextPage, sentinelRef } =
    useInfiniteScroll<Product>(
      async ({ cursor, pageSize }) => {
        const res = await api.list({ ...filters, cursor, limit: pageSize });
        return { items: res.items, pageInfo: { hasNextPage: res.hasMore, endCursor: res.nextCursor } };
      },
      { pageSize: 24 },
    );

  return (
    <Stack>
      <Grid>
        {items.map(p => <ProductCard key={p.id} {...p} />)}
      </Grid>
      <div ref={sentinelRef}>
        {isFetchingMore && <Spinner />}
      </div>
    </Stack>
  );
}
```

## Також експортуються {#also-exported}

Іще двадцять один хук експортується з `@omnitron-dev/prism/hooks` і не мав
окремого опису вище. Тут наведено їхні реальні сигнатури замість вигаданих
прикладів — мета цього розділу в тому, щоб показати, що вони існують і їх
можна знайти, адже саме цього й бракувало.

### Стан {#state}

| Хук | Сигнатура | Що робить |
| ---- | --------- | ------------ |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Булеве значення з `setTrue` / `setFalse` / `toggle` — для стану відкриття й закриття, який потрібен кожному діалоговому вікну |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` із частковими оновленнями, як у класового компонента |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Стан множинного вибору — вибрати, зняти вибір, перемкнути, вибрати все |
| `usePrevious` | `<T>(value: T): T \| undefined` | Значення з попереднього рендера |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Копіювання з прапорцем `copied`, який скидається автоматично |

### Таймери та життєвий цикл {#timers-and-lifecycle}

| Хук | Сигнатура | Що робить |
| ---- | --------- | ------------ |
| `useCountdown` | `(options: UseCountdownOptions)` | Зворотний відлік від заданої тривалості; див. також `useCountdownDate` / `useCountdownSeconds` вище |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout`, що витримує зміну функції зворотного виклику та очищається під час розмонтування |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Застосовує debounce до виклику, тоді як `useDebounce` застосовує debounce до значення |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | Аналог `useThrottle` для функцій зворотного виклику |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval`, що витримує зміну функції зворотного виклику; **`null` призупиняє його**, щоб не доводилося робити умовний виклик хука |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Додає слухач подій і видаляє його під час розмонтування, типізований за назвою події |
| `useIsClient` | `(): UseIsClientReturn` | `false` під час SSR і першого рендера, `true` надалі — захист для гідратації |
| `useMounted` | `(): UseMountedReturn` | Показує, чи компонент досі змонтований — для перевірки перед завершенням асинхронних операцій |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect`, що пропускає перший рендер |

### Макет і розміри {#layout-and-sizing}

| Хук | Сигнатура | Що робить |
| ---- | --------- | ------------ |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Поточна контрольна точка (breakpoint) як одне значення |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Стан усіх контрольних точок одразу — використовуйте його, коли компонент розгалужується за кількома з них |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Те саме, але у вигляді набору булевих прапорців для розгалуження |
| `useMediaQuery` | `(query: string): boolean` | Один медіазапит |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | Медіазапит із деталізованим станом збігу |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Блокує прокручування `body` — те, що потрібно для модального вікна |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop`, а також ознака того, чи варто показувати кнопку |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Розміри кількох зображень одночасно |

### Вказівник і клавіатура {#pointer-and-keyboard}

| Хук | Сигнатура | Що робить |
| ---- | --------- | ------------ |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | Спрацьовує, коли клік відбувається поза межами повернутого `ref` |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Прив'язка (anchor) і стан відкриття для спливного блоку (popover) без окремого компонента |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Клавіша Enter поверх `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Клавіша Escape поверх `useKeyboardShortcut` |

Хуки, згадані на інших сторінках — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useLayoutContext`,
`useSettingsStore` — експортуються з `/components`, `/core`, `/layouts` та
`/state`, а не з `/hooks`, тому їх немає в цьому списку.

## Див. також {#see-also}

- [Каталог компонентів](./components.md) — компоненти, що поєднуються
  з цими хуками
- [Форми](./forms.md) — хуки, що використовуються в патернах форм
- [Хуки netron-react](../netron/react.md) — RPC-специфічні хуки
  (використовуйте саме їх, а не ці, для отримання даних із бекенда Titan)
