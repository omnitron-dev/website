---
sidebar_position: 6
id: "uk/frontend/prism/hooks-catalog"
slug: "/uk/docs/frontend/prism/hooks-catalog"
title: "Каталог хуків"
description: "55 React-хуків, що експортуються з @omnitron-dev/prism/hooks."
locale: "uk"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "2b823334b95f4cc8"
---

# Каталог хуків {#hooks-catalog}

`@omnitron-dev/prism/hooks` містить хуки, які використовуються компонентами
внутрішньо та доступні для вашого коду. Усі вони безпечні для SSR завдяки
використанню `useIsomorphicLayoutEffect`, де це потрібно.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Стан і дані {#state--data}

### `useArray<T>` {#usearrayt}

Реактивні операції з масивом без ручного виклику setState:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

Поточний масив зберігається в `value` (не `items`). Повертає:

| Елемент | Ефект |
| ------ | ------ |
| `value` | Поточний масив |
| `setValue(items)` | Замінити весь масив |
| `push(item)` | Додати в кінець |
| `pushMany(items)` | Додати кілька елементів у кінець |
| `remove(itemOrPredicate)` | Видалити перше відповідне значення або за предикатом |
| `removeAt(index)` | Видалити за індексом |
| `removeWhere(pred)` | Видалити всі елементи, що задовольняють предикат |
| `updateAt(index, item)` | Замінити за індексом |
| `updateAtPartial(index, partial)` | Злити часткове оновлення за індексом |
| `updateWhere(pred, update)` | Оновити всі елементи, що задовольняють предикат |
| `insertAt(index, item)` | Вставити за індексом |
| `move(from, to)` | Змінити порядок |
| `swap(a, b)` | Поміняти місцями два індекси |
| `clear()` | Скинути до `[]` |
| `reset()` | Скинути до початкового значення |
| `reverse()` / `sort(cmp?)` | Перевпорядкувати на місці |

Крім того, є незмінювальні допоміжні методи (`filter`, `find`, `findIndex`, `includes`) та
обчислювані властивості (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Асинхронний стан, безпечний для життєвого циклу — коректно обробляє розмонтування під час запиту.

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
Параметри: `{ initialData, immediate, onSuccess, onError }`. Розмонтування
до завершення промісу → стан ніколи не оновлюється (без попереджень про витік пам'яті). Для
варіанту «запустити й забути» без відстеження даних див. `useAsyncFn`
(`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect`, який пропускає перший рендер — корисно, коли потрібно «реагувати на
зміну пропсу, але не на початкове монтування»:

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Реактивні дзеркала сховища. Обидва повертають об'єкт (не кортеж `[value, setValue]`):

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
зберігається між перезавантаженнями в межах сесії вкладки. `useCookies(key, initialState,
options)` повертає `{ state, setState, setField, resetState }` — він керує
одним ключем cookie, а не списком. Працює в парі з `useLocalStorage` (реекспортованим
із `@omnitron-dev/prism/hooks`), який повертає кортеж `[value, setValue, removeValue]`,
а не об'єкт.

### `useConfigFromQuery` {#useconfigfromquery}

Синхронізує **конфігурацію теми** (preset / mode / primary / direction /
density / contrast) із параметрами запиту URL — для посилань демо/попереднього перегляду, якими можна ділитися.
Це не універсальний хук стану запиту на основі схеми.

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

Кнопки браузера «Назад» і «Вперед» оновлюють `configFromUrl`. Щоб відображати зміни, внесені через
панель налаштувань, передайте `{ syncToUrl: true, values: currentSettings }`. Вхідне
спільне посилання має пріоритет під час монтування. Зміни зберігають інші
параметри запиту, фрагмент URL і стан історії маршрутизатора.

Розпізнавані параметри: `preset`, `mode`, `primary` (hex), `dir`, `density`,
`contrast` (перейменування через параметр `paramNames`). Для довільного типізованого
стану запиту розбирайте `URLSearchParams` самостійно або використовуйте завантажувач маршрутизатора.

## Таймери та життєвий цикл {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` приймає екземпляр `Date` (за замовчуванням
`placeholder: '- -'`), відлічує щосекунди та повертає двоцифрові рядки.
`useCountdownSeconds(n)` — це зворотний відлік із ручним запуском (ідеально для таймерів
повторного надсилання OTP) — він залишається на `n`, доки ви не викличете `start()`.

### `useThrottle<T>` {#usethrottlet}

Обмежує частоту оновлення значення, яке швидко змінюється, щонайбільше одним оновленням за `ms` (необов'язковий 3-й
аргумент `{ leading?: boolean; trailing?: boolean }`, обидва за замовчуванням `true`):

```tsx
const throttled = useThrottle(scrollY, 100);
```

Відрізняється від debounce — throttle видає початкове значення на передньому фронті, а потім
щонайбільше одне значення за вікно часу.

### `useOnlineStatus` {#useonlinestatus}

Реактивний `navigator.onLine`. Повертає об'єкт, а не просто булеве значення:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Слухає події `online` + `offline` (безпечний для SSR через
`useSyncExternalStore`).

## Компонування та розміри {#layout--sizing}

### `useClientRect` {#useclientrect}

Обмежувальний прямокутник + розміри прокрутки. Хук сам надає ref:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Значення за замовчуванням дорівнюють `0` (ніколи не null) й оновлюються при зміні розміру або прокрутці. Також приймає
необов'язкові аргументи `(inputRef?, eventType?)` і повертає `scrollWidth`,
`scrollHeight` та `update`.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

Працює на базі `useSyncExternalStore` для узгоджених знімків SSR/гідратації
(`initialWidth` за замовчуванням `1200`, `initialHeight` за замовчуванням `800`), із внутрішнім
debounce (`100` мс за замовчуванням), щоб уникнути зайвих перерендерів; приймає необов'язковий об'єкт
`{ breakpoints?, debounce?, initialWidth?, initialHeight? }` і надає
булеві прапорці контрольних точок відповідно до MUI (`isTablet: 600–899px`, `isDesktop: >= 900px`,
`isLargeDesktop: >= 1200px`).

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` повертає координати прокрутки `x` / `y` (не `scrollX` / `scrollY`),
а також напрямок + прапорці меж. `useScrollOffsetTop(defaultValue)` повертає
`{ offsetTop, elementRef }` — прикріпіть `elementRef`, щоб відстежувати зміщення елемента
замість фіксованого значення в пікселях.

### `useBackToTop` {#usebacktotop}

Повертає стан видимості + обробник прокрутки догори (`{ isVisible, onBackToTop,
setIsVisible }`). Поріг передається позиційним аргументом — рядок `'NN%'`
(прогрес прокрутки) або число в пікселях (відстань від низу); за замовчуванням
`'90%'`, із необов'язковим 2-м аргументом `debounce` (за замовчуванням `false`):

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error, retry } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
// optional 2nd arg: { crossOrigin?, timeout?, immediate? }
```

## Видимість і фокус {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

Хук повертає callback `ref`, який потрібно прикріпити (він не приймає ref аргументом):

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
хук об'єднує сторінки в плоский масив `items` (також повертаючи `pages`, `error`,
`isLoading`, `isEmpty`, `totalCount`, `refresh`, `reset`, `prependItems`,
`appendItems`, `removeItem` і `updateItem`) та автоматично підвантажує дані, коли `sentinelRef`
перетинає область видимості. Використовуйте помірно — для більшості застосунків пагінація зручніша за нескінченну
прокрутку.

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
`autoFocus`, `restoreFocus`, `focusableSelector`). Компоненти modal / drawer /
dialog використовують його внутрішньо.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Комбінація клавіш задається об'єктом-дескриптором `{ key, ctrl?, shift?, alt?, meta? }`
(одна на виклик), а не рядком `'cmd+k'` чи масивом:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` відповідає Ctrl або Cmd. Установіть `ignoreInputs: true`, щоб приглушити
гарячу клавішу, коли фокус перебуває в input / textarea / contenteditable
(вимкнено за замовчуванням); `enabled` повністю вмикає або вимикає слухач.

## Взаємодія {#interaction}

### `useDoubleClick` {#usedoubleclick}

Розрізняє одинарний і подвійний клік (вбудована затримка, щоб одинарний
клік спрацьовував лише після вікна очікування подвійного кліку). Параметри — `click`,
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
викликайте `query(variables)` для її виконання:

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
isFetching, isRefetching, query, refetch, reset, setData }` із необов'язковими
`cacheTime` / `staleTime` / `retry`.

### `useMutation` (у Prism) {#usemutation-prisms}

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

`useMutation` у Prism повертає `{ mutate, mutateAsync, status, isLoading,
isSuccess, isError, isIdle, data, error, reset }` і приймає `onMutate`,
`onSuccess`, `onError`, `onSettled`, `retry` та `retryDelay` — виконуйте оптимістичні
оновлення в `onMutate` і відкочуйте зміни в `onError` (окремих параметрів
`optimistic`/`rollback` немає).

Для RPC-мутацій краще використовувати `useMutation` із
`@omnitron-dev/netron-react` — він інтегрується з кешем.
Версія з Prism призначена для не-RPC операцій.

### `usePopoverHover` {#usepopoverhover}

Стан відкриття popover при наведенні курсора. Повертає ref тригера + обробники відкриття/закриття
+ елемент-якір (без наборів `triggerProps` / `popoverProps`):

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
готова кнопка). Підключіть `type` і `toggle` до власного елемента оформлення поля:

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

## SSR та ізоморфність {#ssr--isomorphism}

### `useIsomorphicLayoutEffect` {#useisomorphiclayouteffect}

`useLayoutEffect` на клієнті; `useEffect` на сервері — допомагає уникнути
попереджень SSR:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Використовуйте щоразу, коли вашому ефекту потрібне синхронне виконання після рендеру
і ви використовуєте SSR.

## Хуки, що використовуються компонентами внутрішньо {#hooks-used-internally-by-components}

Вони експортуються назовні, але зазвичай використовуються через відповідний
компонент:

| Хук | Компонент / область |
| ---- | --------- |
| `useMenu` | `<Menu>` (з `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — лише відкриття та індекс; масштабуванням керує сам компонент |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (з `/core`) |
| `useSettingsStore` | налаштування / режим теми / щільність (з `/state`) |
| `useLayoutContext` | макети (з `/layouts`) |

`useCarousel` навмисно відсутній у цій таблиці. Він експортує
стан каруселі — індекс, межі, автовідтворення — для слайдера, який ви рендерите
самостійно, і **не** керує `<Carousel>`: цей компонент зберігає
власну копію того самого стану й не приймає керованих пропсів, тому жодні дії
з хуком не зможуть ним рухати. Використовуйте або одне, або інше.

Темний режим керується через `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) — хука `useColorMode` не існує. `<ConfirmDialog>` і
`<CommandPalette>` є виключно компонентами (без парного хука `use*`).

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

## Також експортовані {#also-exported}

Інші хуки, які експортуються з `@omnitron-dev/prism/hooks`, наведено нижче разом із
їхніми сигнатурами, щоб кожен експортований хук можна було знайти безпосередньо.

### Стан {#state}

| Хук | Сигнатура | Призначення |
| --- | --------- | ----------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Повертає `{ value, onTrue, onFalse, onToggle, setValue }` для стану відкриття/закриття |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` із частковими оновленнями, як у класового компонента |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Стан множинного вибору — вибір, зняття вибору, перемикання, вибір усіх |
| `usePrevious` | `<T>(value: T): T \| undefined` | Значення з попереднього рендерингу |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Повертає `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }`; `state` скидається до `'idle'` після `resetTimeout` |

### Таймери та життєвий цикл {#timers-and-lifecycle}

| Хук | Сигнатура | Призначення |
| --- | --------- | ----------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Зворотний відлік від заданої тривалості; див. також `useCountdownDate` / `useCountdownSeconds` вище |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout`, який зберігається при зміні колбека, очищується при розмонтуванні й повертає `{ reset, clear, isActive }` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Застосовує debounce до реактивного значення та видає його лише після `delay` мс тиші |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Повертає `{ debouncedCallback, cancel, flush }` |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | Повертає тротловану функцію зворотного виклику (`options`: `{ leading?, trailing? }`) |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval`, який зберігається при зміні колбека; **`null` призупиняє його**, не вимагаючи умовного виклику хука |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Додає слухач подій і видаляє його при розмонтуванні, типізований за назвою події |
| `useIsClient` | `(): UseIsClientReturn` | Хибне (`false`) під час SSR і першого рендерингу, істинне (`true`) надалі — захист гідратації |
| `useMounted` | `(): { isMounted: () => boolean }` | Повертає колбек `{ isMounted }` для захисту завершення асинхронних операцій (не просто булеве значення) |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect`, який пропускає перший рендеринг |

### Макет і розміри {#layout-and-sizing}

| Хук | Сигнатура | Призначення |
| --- | --------- | ----------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Поточний брейкпойнт як одне значення |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Стан усіх брейкпойнтів одразу — використовуйте його, коли компонент розгалужується за кількома з них |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Те саме, у вигляді набору булевих значень для розгалуження |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | Хук медіазапитів MUI |
| `useResponsiveQuery` | `(query: string): boolean` | Побудований на `useSyncExternalStore` (`false` під час SSR), повертає просте значення `boolean` через `window.matchMedia(query)` без потреби в контексті теми MUI |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Блокує прокрутку body — те, що потрібно модальному вікну |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop`, а також ознака того, чи потрібно показувати кнопку |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Розміри кількох зображень одночасно |

### Вказівник і клавіатура {#pointer-and-keyboard}

| Хук | Сигнатура | Призначення |
| --- | --------- | ----------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | Спрацьовує, коли клік відбувається поза межами поверненого елемента (або `providedRef`) |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Прив'язка та стан відкриття для спливного вікна (popover) без компонента |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Enter поверх `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Escape поверх `useKeyboardShortcut` |

Хуки, згадані на інших сторінках — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn` (приймає
одиночний `fallbackFocusRef` або впорядкований список ref-ів, перевіряючи видимість відносно
`visualViewport`, прокручуваних предків, що обрізають вміст, і закріплених перекриттів — див.
[`<Drawer>`](./components.md#drawer) та [Доступність](./accessibility.md#compose-accessible-screens)),
`useLayoutContext`, `useSettingsStore` — експортуються з `/components`,
`/core`, `/layouts` та `/state`, а не з `/hooks`, тому їх
немає в цьому списку.

## Дивіться також {#see-also}

- [Каталог компонентів](./components.md) — компоненти, що використовуються в парі
  з цими хуками
- [Форми](./forms.md) — хуки, які застосовуються в патернах форм
- [Хуки netron-react](../netron/react.md) — специфічні для RPC хуки
  (використовуйте їх, а не ці, для отримання даних із бекенду Titan)
