---
sidebar_position: 6
id: "uk/frontend/prism/hooks-catalog"
slug: "/uk/docs/frontend/prism/hooks-catalog"
title: "Каталог хуків"
description: "55 хуків React, які експортуються з @omnitron-dev/prism/hooks."
locale: "uk"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "7c7b746d24ff859a"
---

# Каталог хуків {#hooks-catalog}

`@omnitron-dev/prism/hooks` надає хуки, які використовуються компонентами
внутрішньо та відкриті для вашого коду. Усі вони безпечні для SSR завдяки
`useIsomorphicLayoutEffect`, де це необхідно.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Стан і дані {#state--data}

### `useArray<T>` {#usearrayt}

Реактивні операції з масивами без ручних викликів setState:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

Поточний масив — це `value` (а не `items`). Повертає:

| Елемент | Дія |
| ------- | --- |
| `value` | Поточний масив |
| `setValue(items)` | Замінити весь масив |
| `push(item)` | Додати в кінець |
| `pushMany(items)` | Додати кілька елементів у кінець |
| `remove(itemOrPredicate)` | Видалити перший збіг за значенням або предикатом |
| `removeAt(index)` | Видалити за індексом |
| `removeWhere(pred)` | Видалити всі елементи, що відповідають предикату |
| `updateAt(index, item)` | Замінити елемент за індексом |
| `updateAtPartial(index, partial)` | Частково оновити (об'єднати поля) за індексом |
| `updateWhere(pred, update)` | Оновити всі елементи, що відповідають предикату |
| `insertAt(index, item)` | Вставити за індексом |
| `move(from, to)` | Змінити порядок (перемістити) |
| `swap(a, b)` | Поміняти місцями два індекси |
| `clear()` | Скинути до `[]` |
| `reset()` | Скинути до початкового значення |
| `reverse()` / `sort(cmp?)` | Змінити порядок на місці |

Також доступні немутуючі допоміжні методи (`filter`, `find`, `findIndex`, `includes`) та
обчислювані значення для читання (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Безпечний щодо життєвого циклу асинхронний стан — обробляє розмонтування під час запиту.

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
розмонтовано до завершення промісу → стан не оновлюється (без попереджень про витік пам'яті).
Для варіанта типу «запустити й забути» без відстеження даних див. `useAsyncFn`
(`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect`, який пропускає перший рендер — корисний для сценарію «реагувати
на зміну пропсів, але не на початкове монтування»:

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Реактивні дзеркала сховищ. Обидва повертають об'єкт (а не кортеж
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

`useSessionStorage` повертає `{ state, setState, remove, hasValue }` та
зберігає дані при перезавантаженні в межах сесії вкладки. `useCookies(key, initialState,
options)` повертає `{ state, setState, setField, resetState }` — він керує
одним ключем cookie, а не списком. Працює в парі з `useLocalStorage` (повторно
експортованим з `@omnitron-dev/prism/hooks`), який повертає кортеж `[value, setValue, removeValue]`,
а не об'єкт.

### `useConfigFromQuery` {#useconfigfromquery}

Синхронізує **конфігурацію теми** (пресет / режим / основний колір / напрямок /
щільність / контрастність) з параметрами запиту URL — для створення посилань на демо чи
попередній перегляд, якими можна ділитися. Це не є універсальним хуком для стану запиту на основі схеми.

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

Кнопки браузера «Назад» і «Вперед» оновлюють `configFromUrl`. Щоб віддзеркалювати зміни,
внесені панеллю налаштувань, передайте `{ syncToUrl: true, values: currentSettings }`.
Вхідне посилання, яким поділилися, має пріоритет при монтуванні. Зміни зберігають інші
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

`useCountdownDate(date, placeholder?)` приймає екземпляр `Date` (типовий
`placeholder: '- -'`), відраховує щосекунди та повертає двоцифрові рядки.
`useCountdownSeconds(n)` — це таймер зворотного відліку з ручним запуском (ідеально для таймерів
повторного надсилання OTP): він залишається на значенні `n`, доки ви не викличете `start()`.

### `useThrottle<T>` {#usethrottlet}

Обмежує частоту оновлення значення, що швидко змінюється, щонайбільше до одного разу на `ms`
(необов'язковий 3-й аргумент `{ leading?: boolean; trailing?: boolean }`, обидва типово мають значення `true`):

```tsx
const throttled = useThrottle(scrollY, 100);
```

Відрізняється від debounce — throttle одразу випромінює початкове значення (leading edge), а далі
щонайбільше один раз за часове вікно.

### `useOnlineStatus` {#useonlinestatus}

Реактивний `navigator.onLine`. Повертає об'єкт, а не просте булеве значення:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Слухає події `online` + `offline` (безпечний для SSR завдяки
`useSyncExternalStore`).

## Макет і розміри {#layout--sizing}

### `useClientRect` {#useclientrect}

Обмежувальний прямокутник + розміри прокрутки. Хук сам надає ref:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Значення типово дорівнюють `0` (ніколи null) й оновлюються при зміні розміру вікна або прокрутці. Також приймає
необов'язкові аргументи `(inputRef?, eventType?)` і повертає `scrollWidth`,
`scrollHeight` та `update`.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

Внутрішньо використовує debounce (`100` мс типово), щоб уникнути зайвих перерендерів; приймає
необов'язковий об'єкт `{ breakpoints?, debounce?, initialWidth?, initialHeight? }` та
надає булеві значення контрольних точок, узгоджені з MUI.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` повертає координати прокрутки `x` / `y` (а не `scrollX` / `scrollY`),
а також напрямок і прапорці досягнення країв. `useScrollOffsetTop(defaultValue)` повертає
`{ offsetTop, elementRef }` — прикріпіть `elementRef`, щоб відстежувати зміщення елемента
замість фіксованого значення в пікселях.

### `useBackToTop` {#usebacktotop}

Повертає стан видимості + обробник прокрутки догори (`{ isVisible, onBackToTop,
setIsVisible, value, type }`). Поріг передається позиційним аргументом — у вигляді рядка `'NN%'`
(прогрес прокрутки) або числа в пікселях (відстань від нижнього краю); типово
`'90%'`, із необов'язковим 2-м аргументом `debounce` (типово `false`):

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

Хук повертає колбек `ref` для прикріплення (він не приймає ref як аргумент):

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
хук об'єднує сторінки в плоский список `items` (також повертає `pages`, `error`,
`isLoading`, `isEmpty`, `totalCount`, `refresh`, `reset`, `prependItems`,
`appendItems`, `removeItem` і `updateItem`) та автоматично завантажує наступну порцію, коли
`sentinelRef` перетинає область видимості. Використовуйте обережно — для більшості застосунків
пагінація зручніша за нескінченну прокрутку.

### `useFocusTrap` {#usefocustrap}

Хук повертає `{ ref, focusFirst, focusLast }` — деструктуруйте `ref`.
Параметр активації називається `enabled` (а не `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Утримує навігацію клавішею Tab всередині контейнера (параметри: `enabled`,
`autoFocus`, `restoreFocus`, `focusableSelector`). Компоненти модальних вікон, висувних панелей і
діалогів використовують його внутрішньо.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Сполучення клавіш задається об'єктом-дескриптором `{ key, ctrl?, shift?, alt?, meta? }`
(один на виклик), а не рядком `'cmd+k'` або масивом:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` відповідає Ctrl або Cmd. Встановіть `ignoreInputs: true`, щоб вимкнути
перехоплення сполучення клавіш, коли фокус перебуває в полі input / textarea / contenteditable
(типово вимкнено); `enabled` повністю вмикає або вимикає слухач подій.

## Взаємодія {#interaction}

### `useDoubleClick` {#usedoubleclick}

Розрізняє одинарне та подвійне натискання (вбудована затримка гарантує, що одинарне
натискання спрацьовує лише після завершення вікна подвійного кліку). Параметри: `click`,
`doubleClick`, `timeout`; хук повертає єдиний обробник натискання:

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
викличте `query(variables)` для виконання:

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
isFetching, isRefetching, query, refetch, reset, setData }` з необов'язковими параметрами
`cacheTime` / `staleTime` / `retry`.

### `useMutation` (версія Prism) {#usemutation-prisms}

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

`useMutation` із Prism повертає `{ mutate, mutateAsync, status, isLoading,
isSuccess, isError, isIdle, data, error, reset }` і приймає `onMutate`,
`onSuccess`, `onError`, `onSettled`, `retry` та `retryDelay` — виконуйте оптимістичні
оновлення в `onMutate` і відкочуйте їх в `onError` (окремих параметрів
`optimistic`/`rollback` немає).

Для мутацій RPC надавайте перевагу `useMutation` з
`@omnitron-dev/netron-react` — він інтегрується з кешем.
Версія з Prism призначена для операцій, що не є RPC.

### `usePopoverHover` {#usepopoverhover}

Стан відкриття спливаючого вікна, керований наведенням курсора. Повертає ref тригера + обробники
відкриття/закриття + якірний елемент (без пакетів `triggerProps` / `popoverProps`):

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
готову кнопку). Підключіть `type` і `toggle` до власного елемента оформлення поля:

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

Використовуйте щоразу, коли вашому ефекту потрібне синхронне виконання після рендеру,
а ви застосовуєте SSR.

## Хуки, що використовуються компонентами внутрішньо {#hooks-used-internally-by-components}

Ці хуки експортовані, але зазвичай використовуються через відповідний
компонент:

| Хук | Компонент / область |
| --- | ------------------- |
| `useMenu` | `<Menu>` (з `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — лише відкриття та індекс; компонент сам керує масштабуванням |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (з `/core`) |
| `useSettingsStore` | налаштування / режим теми / щільність (з `/state`) |
| `useLayoutContext` | макети (з `/layouts`) |

`useCarousel` навмисно відсутній у цій таблиці. Він експортує
стан каруселі — індекс, межі, автовідтворення — для слайдера, який ви рендерите
самостійно, і **не** керує `<Carousel>`: цей компонент зберігає
власну копію того самого стану та не приймає контрольованих пропсів, тому жодні дії
з хуком не зможуть ним керувати. Використовуйте щось одне.

Темний режим керується через `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) — хука `useColorMode` не існує. `<ConfirmDialog>` та
`<CommandPalette>` існують лише як компоненти (без супутнього хука `use*`).

## Патерни композиції {#composition-patterns}

Хуки вільно компонуються між собою:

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

## Також експортовано {#also-exported}

Нижче наведено інші хуки, що експортуються з `@omnitron-dev/prism/hooks`, разом
із їхніми сигнатурами, щоб ви могли безпосередньо знайти кожен експортований хук.

### Стан {#state}

| Хук | Сигнатура | Призначення |
| ---- | --------- | ------------ |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Повертає `{ value, onTrue, onFalse, onToggle, setValue }` для стану відкриття/закриття |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` із частковими оновленнями, як у класовому компоненті |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Стан множинного вибору — вибір, скасування вибору, перемикання, вибір усього |
| `usePrevious` | `<T>(value: T): T \| undefined` | Значення з попереднього рендера |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Повертає `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }`; `state` скидається до `'idle'` після `resetTimeout` |

### Таймери та життєвий цикл {#timers-and-lifecycle}

| Хук | Сигнатура | Призначення |
| ---- | --------- | ------------ |
| `useCountdown` | `(options: UseCountdownOptions)` | Зворотний відлік від заданої тривалості; див. також `useCountdownDate` / `useCountdownSeconds` вище |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout`, що зберігається при зміні callback-функції, очищується при демонтуванні та повертає `{ reset, clear, isActive }` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Затримує реактивне значення (debounce) і повертає його лише після `delay` мс тиші |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Повертає `{ debouncedCallback, cancel, flush }` |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | Повертає throttled callback-функцію (`options`: `{ leading?, trailing? }`) |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval`, що зберігається при зміні callback-функції; **`null` призупиняє його**, не вимагаючи умовного виклику хука |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Додає слухач подій і видаляє його при демонтуванні, типізований за назвою події |
| `useIsClient` | `(): UseIsClientReturn` | False під час SSR і першого рендера, true після цього — захист гідратації |
| `useMounted` | `(): { isMounted: () => boolean }` | Повертає callback `{ isMounted }` для перевірки перед завершенням асинхронних операцій (не просте булеве значення) |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect`, який пропускає перший рендер |

### Розмітка та розміри {#layout-and-sizing}

| Хук | Сигнатура | Призначення |
| ---- | --------- | ------------ |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Поточний брейкпоінт як одне значення |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Стан усіх брейкпоінтів одразу — використовуйте його, коли компонент розгалужується за кількома з них |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Те саме, але у вигляді набору булевих значень для розгалуження |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | Хук медіазапитів MUI |
| `useResponsiveQuery` | `(query: string): boolean` | Повертає просте значення `boolean` через `window.matchMedia(query)`, не вимагаючи контексту теми MUI |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Блокує прокручування body — те, що потрібно для модального вікна |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop`, а також чи має відображатися кнопка |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Розміри кількох зображень одразу |

### Вказівник і клавіатура {#pointer-and-keyboard}

| Хук | Сигнатура | Призначення |
| ---- | --------- | ------------ |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | Спрацьовує, коли клік відбувається поза межами повернутого (або переданого в `providedRef`) елемента |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Прив’язка (anchor) та стан відкриття для popover без окремого компонента |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Enter, поверх `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Escape, поверх `useKeyboardShortcut` |

Хуки, згадані на інших сторінках — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore` — експортуються з `/components`,
`/core`, `/layouts` і `/state`, а не з `/hooks`, тому їх немає
в цьому списку.

## Дивіться також {#see-also}

- [Каталог компонентів](./components.md) — компоненти, що використовуються
  в парі з цими хуками
- [Форми](./forms.md) — хуки, що використовуються в патернах форм
- [Хуки netron-react](../netron/react.md) — RPC-специфічні хуки
  (використовуйте саме їх, а не ці, для отримання даних із бекенду Titan)
