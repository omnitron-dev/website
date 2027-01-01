---
sidebar_position: 6
id: "uk/frontend/prism/hooks-catalog"
slug: "/uk/docs/frontend/prism/hooks-catalog"
title: "Каталог хуків"
description: "55 React-хуків, що експортуються з @omnitron-dev/prism/hooks."
locale: "uk"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "69121b4e447611d9"
---

# Каталог хуків {#hooks-catalog}

`@omnitron-dev/prism/hooks` надає хуки, які використовуються всередині компонентів і доступні для вашого коду. Усі хуки сумісні з SSR завдяки використанню `useIsomorphicLayoutEffect` за потреби.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Стан і дані {#state--data}

### `useArray<T>` {#usearrayt}

Реактивні операції з масивами без ручного setState:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

Поточний масив — `value` (не `items`). Повертає:

| Елемент | Дія |
| ------ | ------ |
| `value` | Поточний масив |
| `setValue(items)` | Замінити весь масив |
| `push(item)` | Додати в кінець |
| `pushMany(items)` | Додати кілька елементів у кінець |
| `remove(itemOrPredicate)` | Видалити перший збіг за значенням або предикатом |
| `removeAt(index)` | Видалити за індексом |
| `removeWhere(pred)` | Видалити всі елементи, що відповідають предикату |
| `updateAt(index, item)` | Замінити елемент за індексом |
| `updateAtPartial(index, partial)` | Частково оновити (злити поля) за індексом |
| `updateWhere(pred, update)` | Оновити всі елементи, що відповідають предикату |
| `insertAt(index, item)` | Вставити за індексом |
| `move(from, to)` | Перемістити (змінити порядок) |
| `swap(a, b)` | Поміняти місцями два індекси |
| `clear()` | Скинути до `[]` |
| `reset()` | Скинути до початкового значення |
| `reverse()` / `sort(cmp?)` | Змінити порядок на місці |

Крім того, доступні немутабельні допоміжні методи (`filter`, `find`, `findIndex`, `includes`) та обчислювані властивості (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Безпечний щодо життєвого циклу асинхронний стан — коректно обробляє розмонтування компонента під час запиту.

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
Опції: `{ initialData, immediate, onSuccess, onError }`. Якщо компонент
розмонтується до завершення запиту, стан не оновлюється (жодних попереджень
про витоки пам'яті). Для варіанта «запустити й забути» без відстеження даних
дивіться `useAsyncFn` (`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect`, який пропускає перший рендер — корисний для сценарію
«реагувати на зміну пропа, але не на початкове монтування»:

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Реактивні дзеркала сховища. Обидва повертають об'єкт (а не кортеж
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
зберігає дані між перезавантаженнями в межах сесії вкладки.
`useCookies(key, initialState, options)` повертає `{ state, setState, setField, resetState }` —
він керує одним ключем cookie, а не списком. Працює в парі з `useLocalStorage`
(реекспортованим із `@omnitron-dev/prism/hooks`), який повертає кортеж
`[value, setValue, removeValue]`, а не об'єкт.

### `useConfigFromQuery` {#useconfigfromquery}

Синхронізує **конфігурацію теми** (preset / mode / primary / direction /
density / contrast) з query-параметрами URL — для посилань на демо та
попередній перегляд, якими можна ділитися. Це не універсальний хук для
роботи зі станом query-параметрів на основі схеми.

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

Кнопки «Назад» і «Вперед» у браузері оновлюють `configFromUrl`. Щоб
відображати зміни з панелі налаштувань в URL, передайте
`{ syncToUrl: true, values: currentSettings }`. Вхідне спільне посилання
має пріоритет під час монтування. Зміни зберігають інші query-параметри,
фрагмент URL і стан історії маршрутизатора.

Розпізнавані параметри: `preset`, `mode`, `primary` (hex), `dir`, `density`,
`contrast` (перейменувати можна через опцію `paramNames`). Для довільного
типізованого стану в query-параметрах розбирайте `URLSearchParams` самостійно
або використовуйте завантажувач маршрутизатора.

## Таймери та життєвий цикл {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` приймає екземпляр `Date` (за
замовчуванням `placeholder: '- -'`), оновлюється щосекунди та повертає
двозначні рядки. `useCountdownSeconds(n)` — це зворотний відлік із ручним
запуском (ідеально підходить для таймерів повторного надсилання OTP):
значення залишається рівним `n`, доки ви не викличете `start()`.

### `useThrottle<T>` {#usethrottlet}

Обмежує частоту оновлення значення, що швидко змінюється, щонайбільше одним
оновленням за `ms` (необов'язковий 3-й аргумент
`{ leading?: boolean; trailing?: boolean }`, обидва за замовчуванням мають
значення `true`):

```tsx
const throttled = useThrottle(scrollY, 100);
```

Відрізняється від debounce — throttle одразу видає перше значення (leading
edge), а далі не більше одного за інтервал.

### `useOnlineStatus` {#useonlinestatus}

Реактивний `navigator.onLine`. Повертає об'єкт, а не просте булеве значення:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Прослуховує події `online` і `offline` (безпечний для SSR завдяки
`useSyncExternalStore`).

## Макет і розміри {#layout--sizing}

### `useClientRect` {#useclientrect}

Обмежувальний прямокутник і розміри прокрутки. Хук сам надає ref:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Значення за замовчуванням дорівнюють `0` (ніколи не `null`) та оновлюються
під час зміни розміру або прокрутки. Також приймає необов'язкові аргументи
`(inputRef?, eventType?)` і повертає `scrollWidth`, `scrollHeight` та `update`.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

Побудований на `useSyncExternalStore` для узгоджених знімків під час SSR і
гідратації (`initialWidth` за замовчуванням `1200`, `initialHeight` за
замовчуванням `800`), із внутрішнім debounce (`100` мс за замовчуванням) для
уникнення зайвих рендерів; приймає необов'язковий об'єкт
`{ breakpoints?, debounce?, initialWidth?, initialHeight? }` і надає булеві
прапорці брейкпойнтів, узгоджені з MUI (`isTablet: 600–899px`,
`isDesktop: >= 900px`, `isLargeDesktop: >= 1200px`).

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` повертає позицію прокрутки `x` / `y` (а не `scrollX` /
`scrollY`), а також напрямок і прапорці досягнення країв.
`useScrollOffsetTop(defaultValue)` повертає `{ offsetTop, elementRef }` —
прив'яжіть `elementRef`, щоб відстежувати зміщення елемента замість
фіксованого значення в пікселях.

### `useBackToTop` {#usebacktotop}

Повертає стан видимості та обробник прокрутки догори (`{ isVisible,
onBackToTop, setIsVisible, value, type }`). Поріг передається позиційним
аргументом — рядком `'NN%'` (прогрес прокрутки) або числом у пікселях
(відстань від нижнього краю); за замовчуванням `'90%'`, із необов'язковим
2-м аргументом `debounce` (за замовчуванням `false`):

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

Хук повертає колбек `ref` для прив'язки до елемента (він не приймає ref як аргумент):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

Повертає `{ ref, entry, isIntersecting, disconnect }`. Основа для реалізації
лінивого завантаження.

### `useInfiniteScroll` {#useinfinitescroll}

Приймає функцію завантаження сторінки (а не конфігурацію `hasMore`/`onLoadMore`)
і самостійно керує станом пагінації:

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
хук об'єднує сторінки в єдиний масив `items` (також повертаючи `pages`, `error`,
`isLoading`, `isEmpty`, `totalCount`, `refresh`, `reset`, `prependItems`,
`appendItems`, `removeItem` і `updateItem`) та автоматично підвантажує дані,
коли `sentinelRef` потрапляє в область видимості. Використовуйте помірно — для
більшості застосунків звичайна пагінація зручніша за нескінченну прокрутку.

### `useFocusTrap` {#usefocustrap}

Хук повертає `{ ref, focusFirst, focusLast }` — деструктуруйте `ref`.
Опція активації називається `enabled` (не `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Утримує навігацію клавішею Tab всередині контейнера (опції: `enabled`,
`autoFocus`, `restoreFocus`, `focusableSelector`). Компоненти модальних вікон,
висувних панелей і діалогів використовують його всередині.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Клавіатурне скорочення задається об'єктом-дескриптором `{ key, ctrl?, shift?, alt?, meta? }`
(одне на виклик), а не рядком `'cmd+k'` чи масивом:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` спрацьовує як на Ctrl, так і на Cmd. Установіть `ignoreInputs: true`,
щоб вимикати скорочення, коли фокус перебуває в полі вводу (input / textarea /
contenteditable) (вимкнено за замовчуванням); `enabled` повністю вмикає або
вимикає обробник.

## Взаємодія {#interaction}

### `useDoubleClick` {#usedoubleclick}

Розрізняє одинарне й подвійне натискання (вбудована затримка гарантує, що
одинарне натискання спрацьовує лише після завершення вікна очікування
подвійного кліку). Опції: `click`, `doubleClick`, `timeout`; хук повертає
єдиний обробник кліку:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Запускає запит на вимогу, а не під час монтування. Передайте функцію запиту
та викличте `query(variables)` для виконання:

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
параметрами `cacheTime` / `staleTime` / `retry`.

### `useMutation` (із Prism) {#usemutation-prisms}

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

Хук `useMutation` із Prism повертає `{ mutate, mutateAsync, status, isLoading,
isSuccess, isError, isIdle, data, error, reset }` і приймає `onMutate`,
`onSuccess`, `onError`, `onSettled`, `retry` та `retryDelay` — виконуйте
оптимістичні оновлення в `onMutate` і відкочуйте їх в `onError` (окремих опцій
`optimistic`/`rollback` немає).

Для RPC-мутацій краще використовувати `useMutation` із
`@omnitron-dev/netron-react` — він інтегрується з кешем.
Версія з Prism призначена для не-RPC операцій.

### `usePopoverHover` {#usepopoverhover}

Стан відкриття спливного вікна (popover), керований наведенням курсора.
Повертає ref тригера, обробники відкриття/закриття та елемент прив'язки (без
згрупованих об'єктів `triggerProps` / `popoverProps`):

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

Повертає `{ visible, toggle, show, hide, type }` (стан і допоміжні функції, а не
готову кнопку). Прив'яжіть `type` і `toggle` до власного елемента оформлення поля:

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

Використовуйте щоразу, коли ваш ефект потребує синхронного виконання після
рендеру в середовищі з SSR.

## Хуки для внутрішнього використання в компонентах {#hooks-used-internally-by-components}

Ці хуки експортуються, але зазвичай використовуються опосередковано через
відповідний компонент:

| Хук | Компонент / область |
| ---- | --------- |
| `useMenu` | `<Menu>` (з `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — лише стан відкриття та індекс; масштабуванням керує сам компонент |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (з `/core`) |
| `useSettingsStore` | налаштування / режим теми / щільність (з `/state`) |
| `useLayoutContext` | макети (з `/layouts`) |

Хук `useCarousel` навмисно відсутній у цій таблиці. Він експортує стан
каруселі — індекс, межі, автовідтворення — для слайдера, який ви рендерите
самостійно, і **не** керує компонентом `<Carousel>`: цей компонент зберігає
власну копію того самого стану й не приймає контрольованих пропів, тому жодні
дії з хуком не зможуть ним керувати. Використовуйте або одне, або інше.

Темна тема керується через `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) — окремого хука `useColorMode` не існує. `<ConfirmDialog>` та
`<CommandPalette>` доступні лише як компоненти (без супутніх хуків `use*`).

## Шаблони композиції {#composition-patterns}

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

Інші хуки, що експортуються з `@omnitron-dev/prism/hooks`, перелічено нижче
разом із їхніми сигнатурами, щоб кожен експортований хук можна було знайти безпосередньо.

### Стан {#state}

| Хук | Сигнатура | Що робить |
| ---- | --------- | ------------ |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Повертає `{ value, onTrue, onFalse, onToggle, setValue }` для стану відкриття/закриття |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` із частковими оновленнями, як у класовому компоненті |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Стан множинного вибору — вибір, зняття вибору, перемикання, вибір усіх |
| `usePrevious` | `<T>(value: T): T \| undefined` | Значення з попереднього рендера |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Повертає `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }`; `state` скидається до `'idle'` після `resetTimeout` |

### Таймери та життєвий цикл {#timers-and-lifecycle}

| Хук | Сигнатура | Що робить |
| ---- | --------- | ------------ |
| `useCountdown` | `(options: UseCountdownOptions)` | Зворотний відлік від заданої тривалості; дивіться також `useCountdownDate` / `useCountdownSeconds` вище |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout`, який зберігається при зміні зворотного виклику, очищується при розмонтуванні та повертає `{ reset, clear, isActive }` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Застосовує debounce до реактивного значення та передає його лише після `delay` мс тиші |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Повертає `{ debouncedCallback, cancel, flush }` |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | Повертає функцію зворотного виклику з обмеженням частоти (`options`: `{ leading?, trailing? }`) |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval`, який зберігається при зміні зворотного виклику; **`null` ставить його на паузу**, тому не потребує умовного хука |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Додає слухач і видаляє його при розмонтуванні, типізований за назвою події |
| `useIsClient` | `(): UseIsClientReturn` | False під час SSR та першого рендера, true надалі — запобіжник гідратації |
| `useMounted` | `(): { isMounted: () => boolean }` | Повертає зворотний виклик `{ isMounted }` для перевірки перед завершенням асинхронних операцій (не просто булеве значення) |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect`, який пропускає перший рендер |

### Макет і розміри {#layout-and-sizing}

| Хук | Сигнатура | Що робить |
| ---- | --------- | ------------ |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Поточна контрольна точка як одне значення |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Стан усіх контрольних точок одразу — використовуйте, коли компонент розгалужується за кількома з них |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Те саме, але у вигляді набору булевих значень для розгалуження |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | Хук медіазапитів MUI |
| `useResponsiveQuery` | `(query: string): boolean` | Побудований на `useSyncExternalStore` (`false` під час SSR), повертає просте значення `boolean` через `window.matchMedia(query)` без потреби в контексті теми MUI |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Блокує прокручування body — саме те, що потрібно для модального вікна |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` плюс ознака того, чи має відображатися кнопка |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Розміри кількох зображень одночасно |

### Вказівник і клавіатура {#pointer-and-keyboard}

| Хук | Сигнатура | Що робить |
| ---- | --------- | ------------ |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | Спрацьовує, коли клік відбувається поза межами повернутого елемента (або `providedRef`) |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Прив'язка та стан відкриття для спливного блоку (popover) без окремого компонента |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Клавіша Enter поверх `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Клавіша Escape поверх `useKeyboardShortcut` |

Хуки, згадані на інших сторінках — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore` — експортуються з `/components`,
`/core`, `/layouts` та `/state`, а не з `/hooks`, тому їх немає
в цьому переліку.

## Дивіться також {#see-also}

- [Каталог компонентів](./components.md) — компоненти, що працюють у парі
  з цими хуками
- [Форми](./forms.md) — хуки, що використовуються в патернах форм
- [Хуки netron-react](../netron/react.md) — специфічні для RPC хуки
  (використовуйте саме їх, а не ці, для отримання даних із бекенду Titan)
