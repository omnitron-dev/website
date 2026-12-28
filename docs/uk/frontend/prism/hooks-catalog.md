---
sidebar_position: 6
id: "uk/frontend/prism/hooks-catalog"
slug: "/uk/docs/frontend/prism/hooks-catalog"
title: "Каталог хуків"
description: "55 React-хуків, які експортуються з @omnitron-dev/prism/hooks."
locale: "uk"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "99fae4d7b3473d0f"
---

# Каталог хуків {#hooks-catalog}

`@omnitron-dev/prism/hooks` постачає хуки, які внутрішньо використовуються
компонентами та відкриті для вашого коду. Усі вони безпечні для SSR завдяки
`useIsomorphicLayoutEffect`, де це потрібно.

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

Поточним масивом є `value` (не `items`). Повертає:

| Елемент | Ефект |
| ------ | ------ |
| `value` | Поточний масив |
| `setValue(items)` | Замінити весь масив |
| `push(item)` | Додати в кінець |
| `pushMany(items)` | Додати кілька елементів |
| `remove(itemOrPredicate)` | Видалити перший збіг за значенням або предикатом |
| `removeAt(index)` | Видалити за індексом |
| `removeWhere(pred)` | Видалити всі елементи, що відповідають предикату |
| `updateAt(index, item)` | Замінити за індексом |
| `updateAtPartial(index, partial)` | Об’єднати часткове оновлення за індексом |
| `updateWhere(pred, update)` | Оновити всі елементи, що відповідають предикату |
| `insertAt(index, item)` | Вставити за індексом |
| `move(from, to)` | Змінити порядок |
| `swap(a, b)` | Поміняти місцями два індекси |
| `clear()` | Скинути до `[]` |
| `reset()` | Скинути до початкового значення |
| `reverse()` / `sort(cmp?)` | Змінити порядок на місці |

А також немутуючі допоміжні методи (`filter`, `find`, `findIndex`, `includes`) та
обчислювані властивості (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Асинхронний стан, безпечний до життєвого циклу — обробляє розмонтування під час виконання запиту.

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
до завершення → стан ніколи не оновлюється (без попереджень про витік пам’яті). Для
варіанта «запустив і забув» без відстеження даних дивіться `useAsyncFn`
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

Реактивні дзеркала сховищ. Обидва повертають об’єкт (а не кортеж `[value, setValue]`):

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
одним ключем cookie, а не списком. Працює в парі з `useLocalStorage` (реекспортується
з `@omnitron-dev/prism/hooks`).

### `useConfigFromQuery` {#useconfigfromquery}

Синхронізує **конфігурацію теми** (preset / mode / primary / direction /
density / contrast) із параметрами URL-запиту — для посилань на демо/перегляд,
якими можна ділитися. Це не універсальний хук для стану запиту на основі схеми.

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

Кнопки браузера «Назад» і «Вперед» оновлюють `configFromUrl`. Щоб відображати зміни, зроблені в
панелі налаштувань, передайте `{ syncToUrl: true, values: currentSettings }`. Вхідне
посилання, яким поділилися, має пріоритет під час монтування. Зміни зберігають інші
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

`useCountdownDate(date, placeholder?)` веде зворотний відлік до певної
часової мітки, оновлюючись щосекунди та повертаючи двоцифрові рядки.
`useCountdownSeconds(n)` — це зворотний відлік із ручним запуском (ідеально підходить для таймерів
повторного надсилання OTP) — він залишається на значенні `n`, доки ви не викличете `start()`.

### `useThrottle<T>` {#usethrottlet}

Обмежує частоту оновлення швидко змінюваного значення щонайбільше до одного оновлення за `ms`:

```tsx
const throttled = useThrottle(scrollY, 100);
```

Відрізняється від debounce — throttle видає початкове значення (leading edge), а потім
щонайбільше одне за часове вікно.

### `useOnlineStatus` {#useonlinestatus}

Реактивний `navigator.onLine`. Повертає об’єкт, а не просте булеве значення:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Слухає події `online` + `offline` (безпечний для SSR через
`useSyncExternalStore`).

## Макет і розміри {#layout--sizing}

### `useClientRect` {#useclientrect}

Обмежувальний прямокутник + розміри прокручування. Хук надає `ref`:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Значення за замовчуванням дорівнюють `0` (ніколи не бувають null) і оновлюються під час зміни розміру / прокручування.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

Має внутрішній debounce (100 мс за замовчуванням), щоб уникнути зайвих перерендерів, і
надає булеві прапорці контрольних точок, узгоджені з MUI.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` повертає координати прокручування `x` / `y` (не `scrollX` / `scrollY`),
а також напрямок + прапорці меж. `useScrollOffsetTop(defaultValue)` повертає
`{ offsetTop, elementRef }` — прикріпіть `elementRef`, щоб відстежувати зміщення
елемента замість фіксованого значення в пікселях.

### `useBackToTop` {#usebacktotop}

Повертає стан видимості + обробник прокручування вгору. Поріг є
позиційним аргументом — рядок `'NN%'` (прогрес прокручування) або число в пікселях
(відстань від низу); за замовчуванням `'90%'`:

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

Хук повертає колбек `ref` для прикріплення (він не приймає аргумент `ref`):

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
хук об’єднує сторінки в `items` і автоматично довантажує дані, коли `sentinelRef`
перетинає область видимості. Використовуйте помірно — для більшості застосунків пагінація
зручніша за нескінченне прокручування.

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

Комбінація клавіш задається об’єктом-дескриптором `{ key, ctrl?, shift?, alt?, meta? }`
(по одному на виклик), а не рядком `'cmd+k'` чи масивом:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` відповідає Ctrl або Cmd. Установіть `ignoreInputs: true`, щоб пригнічувати
спрацьовування комбінації, поки фокус перебуває в input / textarea / contenteditable
(вимкнено за замовчуванням); `enabled` повністю перемикає слухач.

## Взаємодія {#interaction}

### `useDoubleClick` {#usedoubleclick}

Розрізняє одинарне та подвійне натискання (вбудована затримка, тому одинарні
кліки спрацьовують лише після завершення вікна подвійного кліку). Параметри: `click`,
`doubleClick`, `timeout`; хук повертає один обробник кліку:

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
викличте `query(variables)` для його виконання:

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
isFetching, isRefetching, query, refetch, reset, setData }` із необов’язковими параметрами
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

`useMutation` у Prism повертає `{ mutate, isLoading, isSuccess, isError,
isIdle, data, error, reset }` — оптимістичні оновлення виконуйте в `onMutate`, а відкат —
в `onError` (окремих параметрів `optimistic`/`rollback` немає).

Для RPC-мутацій віддавайте перевагу `useMutation` з
`@omnitron-dev/netron-react` — він інтегрується з кешем.
Версія з Prism призначена для не-RPC операцій.

### `usePopoverHover` {#usepopoverhover}

Керований наведенням стан відкриття спливного вікна (popover). Повертає `ref` тригера + обробники відкриття/закриття
+ якірний елемент (без наборів `triggerProps` / `popoverProps`):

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
готову кнопку). Підключіть `type` і `toggle` до власного декоративного елемента поля введення:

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

Використовуйте щоразу, коли вашому ефекту потрібне синхронне виконання після рендерингу
і ви застосовуєте SSR.

## Хуки, що використовуються компонентами внутрішньо {#hooks-used-internally-by-components}

Ці хуки експортуються, але зазвичай використовуються через відповідний
компонент:

| Хук | Компонент / область |
| ---- | --------- |
| `useMenu` | `<Menu>` (з `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — лише відкриття та індекс; керування масштабом належить самому компоненту |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (з `/core`) |
| `useSettingsStore` | налаштування / режим теми / щільність (з `/state`) |
| `useLayoutContext` | макети (з `/layouts`) |

`useCarousel` навмисно відсутній у цій таблиці. Він експортує
стан каруселі — індекс, межі, автовідтворення — для слайдера, який ви рендерите
самостійно, і **не** керує `<Carousel>`: цей компонент зберігає
власну копію того самого стану й не приймає контрольованих пропсів, тому жодні ваші дії
з хуком не зможуть його перемістити. Використовуйте або одне, або інше.

Темний режим керується через `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) — хука `useColorMode` не існує. `<ConfirmDialog>` і
`<CommandPalette>` доступні лише як компоненти (без парного хука `use*`).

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

Інші хуки, що експортуються з `@omnitron-dev/prism/hooks`, наведені нижче разом
із їхніми сигнатурами, щоб кожен експортований хук можна було знайти безпосередньо.

### Стан {#state}

| Хук | Сигнатура | Призначення |
| --- | --------- | ----------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Логічне значення з методами `setTrue` / `setFalse` / `toggle` — для стану відкриття/закриття, потрібного кожному діалоговому вікну |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` із частковими оновленнями, як у класовому компоненті |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Стан множинного вибору — вибір, скасування вибору, перемикання, вибір усіх елементів |
| `usePrevious` | `<T>(value: T): T \| undefined` | Значення з попереднього рендеру |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Копіювання з прапорцем `copied`, який автоматично скидається |

### Таймери та життєвий цикл {#timers-and-lifecycle}

| Хук | Сигнатура | Призначення |
| --- | --------- | ----------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Зворотний відлік від заданої тривалості; див. також `useCountdownDate` / `useCountdownSeconds` вище |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout`, який коректно обробляє зміну колбеку та очищується при розмонтуванні |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Усуває деренчання реактивного значення й передає його лише після `delay` мс тиші |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Застосовує debounce до виклику функції, тоді як `useDebounce` — до значення |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | Аналог `useThrottle` для колбеків |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval`, який коректно обробляє зміну колбеку; **`null` призупиняє його**, тож не доводиться використовувати умовний хук |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Додає слухач подій і видаляє його при розмонтуванні, типізований за назвою події |
| `useIsClient` | `(): UseIsClientReturn` | Повертає `false` під час SSR і першого рендеру, а потім `true` — захист для гідратації |
| `useMounted` | `(): UseMountedReturn` | Показує, чи компонент усе ще змонтований — для перевірки перед завершенням асинхронних операцій |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect`, який пропускає перший рендер |

### Макет і розміри {#layout-and-sizing}

| Хук | Сигнатура | Призначення |
| --- | --------- | ----------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Поточна контрольна точка (breakpoint) як одне значення |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Стан усіх контрольних точок одразу — використовуйте, коли компонент розгалужується за кількома з них |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Те саме, але у вигляді набору булевих прапорців для розгалуження |
| `useMediaQuery` | `(query: string): boolean` | Один медіа-запит |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | Медіа-запит із розкладеним станом збігу |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Блокує прокручування body — те, що потрібно модальному вікну |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` плюс індикатор того, чи слід показувати кнопку |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Розміри кількох зображень одночасно |

### Вказівник і клавіатура {#pointer-and-keyboard}

| Хук | Сигнатура | Призначення |
| --- | --------- | ----------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | Спрацьовує, коли клік відбувається поза межами поверненого ref |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Прив'язка (anchor) та стан відкриття для спливаючого вікна (popover) без окремого компонента |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Натискання Enter поверх `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Натискання Escape поверх `useKeyboardShortcut` |

Хуки, згадані на інших сторінках — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore` — експортуються з `/components`,
`/core`, `/layouts` та `/state`, а не з `/hooks`, тому їх
немає в цьому переліку.

## Дивіться також {#see-also}

- [Каталог компонентів](./components.md) — компоненти, що використовуються
  разом із цими хуками
- [Форми](./forms.md) — хуки, що застосовуються в патернах форм
- [Хуки netron-react](../netron/react.md) — спеціалізовані хуки для RPC
  (використовуйте саме їх, а не ці, для отримання даних із бекенду Titan)
