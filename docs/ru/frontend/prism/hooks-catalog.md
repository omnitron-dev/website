---
sidebar_position: 6
id: "ru/frontend/prism/hooks-catalog"
slug: "/ru/docs/frontend/prism/hooks-catalog"
title: "Каталог хуков"
description: "55 React-хуков, экспортируемых из @omnitron-dev/prism/hooks."
locale: "ru"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "deb65e64719e63bb"
---

# Каталог хуков {#hooks-catalog}

Пакет `@omnitron-dev/prism/hooks` предоставляет хуки, которые используются компонентами внутри библиотеки и открыты для вашего кода. Все они поддерживают SSR благодаря `useIsomorphicLayoutEffect` там, где это необходимо.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Состояние и данные {#state--data}

### `useArray<T>` {#usearrayt}

Реактивные операции с массивами без ручного вызова setState:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

Текущий массив доступен в `value` (а не `items`). Возвращает:

| Элемент | Действие |
| ------ | ------ |
| `value` | Текущий массив |
| `setValue(items)` | Заменить весь массив |
| `push(item)` | Добавить в конец |
| `pushMany(items)` | Добавить несколько элементов в конец |
| `remove(itemOrPredicate)` | Удалить первый совпадающий элемент или по предикату |
| `removeAt(index)` | Удалить по индексу |
| `removeWhere(pred)` | Удалить все элементы, удовлетворяющие предикату |
| `updateAt(index, item)` | Заменить по индексу |
| `updateAtPartial(index, partial)` | Объединить частичное обновление по индексу |
| `updateWhere(pred, update)` | Обновить все элементы, удовлетворяющие предикату |
| `insertAt(index, item)` | Вставить по индексу |
| `move(from, to)` | Изменить порядок |
| `swap(a, b)` | Поменять местами два индекса |
| `clear()` | Сбросить в `[]` |
| `reset()` | Сбросить к начальному значению |
| `reverse()` / `sort(cmp?)` | Изменить порядок на месте |

Плюс немутирующие вспомогательные методы (`filter`, `find`, `findIndex`, `includes`) и вычисляемые свойства (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Безопасное относительно жизненного цикла асинхронное состояние — корректно обрабатывает размонтирование во время запроса.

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

Возвращает `{ data, loading, error, execute, reset, setData, setError }`.
Параметры: `{ initialData, immediate, onSuccess, onError }`. При размонтировании до завершения промиса состояние не обновляется (без предупреждений об утечках). Для варианта «запустил и забыл» без отслеживания данных используйте `useAsyncFn` (`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect`, который пропускает первый рендер — полезно для сценария «реагировать на изменение пропа, но не на первичное монтирование»:

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Реактивные отражения хранилища. Оба возвращают объект (а не кортеж `[value, setValue]`):

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` возвращает `{ state, setState, remove, hasValue }` и сохраняет данные при перезагрузке страницы в рамках сессии вкладки. `useCookies(key, initialState, options)` возвращает `{ state, setState, setField, resetState }` — он управляет одним ключом cookie, а не списком. Работает в паре с `useLocalStorage` (реэкспортируется из `@omnitron-dev/prism/hooks`), который возвращает кортеж `[value, setValue, removeValue]`, а не объект.

### `useConfigFromQuery` {#useconfigfromquery}

Синхронизирует **конфигурацию темы** (preset / mode / primary / direction / density / contrast) с параметрами запроса URL — для ссылок на демо и предпросмотр, которыми можно делиться. Это не универсальный хук состояния URL-параметров на основе схемы.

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

Кнопки «Назад» и «Вперёд» в браузере обновляют `configFromUrl`. Чтобы отражать изменения из панели настроек, передайте `{ syncToUrl: true, values: currentSettings }`. Входящая ссылка имеет приоритет при монтировании. Изменения сохраняют остальные параметры запроса, фрагмент URL и состояние истории маршрутизатора.

Распознаваемые параметры: `preset`, `mode`, `primary` (hex), `dir`, `density`, `contrast` (переименовать можно через параметр `paramNames`). Для произвольного типизированного состояния в URL-параметрах разбирайте `URLSearchParams` вручную или используйте загрузчик маршрутизатора.

## Таймеры и жизненный цикл {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` принимает экземпляр `Date` (`placeholder: '- -'` по умолчанию), обновляется каждую секунду и возвращает двузначные строки. `useCountdownSeconds(n)` — это обратный отсчёт с ручным запуском (идеально для таймеров повторной отправки OTP): он остаётся равным `n`, пока вы не вызовете `start()`.

### `useThrottle<T>` {#usethrottlet}

Ограничивает частоту обновления быстро меняющегося значения до не более одного раза за `ms` миллисекунд (необязательный 3-й аргумент `{ leading?: boolean; trailing?: boolean }`, оба по умолчанию `true`):

```tsx
const throttled = useThrottle(scrollY, 100);
```

Отличается от debounce: throttle сразу выдаёт передний фронт (leading edge), а затем не более одного значения за интервал.

### `useOnlineStatus` {#useonlinestatus}

Реактивный `navigator.onLine`. Возвращает объект, а не простое булево значение:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Подписывается на события `online` и `offline` (поддерживает SSR через `useSyncExternalStore`).

## Макет и размеры {#layout--sizing}

### `useClientRect` {#useclientrect}

Ограничивающий прямоугольник и размеры прокрутки. Хук сам предоставляет ref:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Значения по умолчанию равны `0` (никогда не null) и обновляются при изменении размера или прокрутке. Также принимает необязательные аргументы `(inputRef?, eventType?)` и возвращает `scrollWidth`, `scrollHeight` и `update`.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

Построен на основе `useSyncExternalStore` для согласованных снимков при SSR и гидратации (`initialWidth` по умолчанию `1200`, `initialHeight` по умолчанию `800`), с внутренним debounce (`100` мс по умолчанию) для предотвращения лишних перерисовок; принимает необязательный объект `{ breakpoints?, debounce?, initialWidth?, initialHeight? }` и предоставляет булевы флаги брейкпоинтов в стиле MUI (`isTablet: 600–899px`, `isDesktop: >= 900px`, `isLargeDesktop: >= 1200px`).

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` возвращает координаты прокрутки `x` / `y` (а не `scrollX` / `scrollY`), а также направление и флаги границ. `useScrollOffsetTop(defaultValue)` возвращает `{ offsetTop, elementRef }` — привяжите `elementRef`, чтобы отслеживать смещение элемента вместо фиксированного значения в пикселях.

### `useBackToTop` {#usebacktotop}

Возвращает состояние видимости и обработчик прокрутки наверх (`{ isVisible, onBackToTop, setIsVisible }`). Порог задаётся позиционным аргументом — строкой `'NN%'` (прогресс прокрутки) или числом в пикселях (расстояние от низа); по умолчанию `'90%'`, с необязательным 2-м аргументом `debounce` (по умолчанию `false`):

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

## Видимость и фокус {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

Хук возвращает колбэк `ref` для привязки (он не принимает ref в качестве аргумента):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

Возвращает `{ ref, entry, isIntersecting, disconnect }`. Основа для паттернов ленивой загрузки.

### `useInfiniteScroll` {#useinfinitescroll}

Принимает функцию загрузки страницы (а не конфигурацию `hasMore`/`onLoadMore`) и сам управляет состоянием пагинации:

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

Функция загрузки возвращает `{ items, pageInfo: { hasNextPage, endCursor } }`; хук объединяет страницы в плоский массив `items` (также возвращая `pages`, `error`, `isLoading`, `isEmpty`, `totalCount`, `refresh`, `reset`, `prependItems`, `appendItems`, `removeItem` и `updateItem`) и автоматически подгружает следующую страницу при попадании `sentinelRef` в область видимости. Используйте с осторожностью — для большинства приложений обычная пагинация удобнее бесконечной прокрутки.

### `useFocusTrap` {#usefocustrap}

Хук возвращает `{ ref, focusFirst, focusLast }` — деструктурируйте `ref`.
Параметр активации называется `enabled` (а не `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Удерживает навигацию по Tab внутри контейнера (параметры: `enabled`, `autoFocus`, `restoreFocus`, `focusableSelector`). Компоненты модальных окон, выдвижных панелей и диалогов используют его внутри.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Комбинация клавиш задаётся объектом-дескриптором `{ key, ctrl?, shift?, alt?, meta? }` (по одному на вызов), а не строкой `'cmd+k'` или массивом:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` срабатывает и для Ctrl, и для Cmd. Установите `ignoreInputs: true`, чтобы отключать комбинацию клавиш, пока фокус находится в input / textarea / contenteditable (по умолчанию выключено); `enabled` полностью включает или отключает обработчик.

## Взаимодействие {#interaction}

### `useDoubleClick` {#usedoubleclick}

Различает одиночный и двойной клик (со встроенной задержкой, чтобы одиночный клик срабатывал только после истечения интервала для двойного клика). Параметры: `click`, `doubleClick`, `timeout`; хук возвращает единый обработчик клика:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Выполняет запрос по требованию, а не при монтировании. Передайте функцию запроса и вызовите `query(variables)` для запуска:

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

Возвращает `{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }` с необязательными параметрами `cacheTime` / `staleTime` / `retry`.

### `useMutation` (версия Prism) {#usemutation-prisms}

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

Версия `useMutation` из Prism возвращает `{ mutate, mutateAsync, status, isLoading, isSuccess, isError, isIdle, data, error, reset }` и принимает `onMutate`, `onSuccess`, `onError`, `onSettled`, `retry` и `retryDelay` — выполняйте оптимистичные обновления в `onMutate` и откатывайте их в `onError` (отдельных параметров `optimistic`/`rollback` нет).

Для RPC-мутаций предпочтительнее использовать `useMutation` из `@omnitron-dev/netron-react` — он интегрируется с кэшем. Версия из Prism предназначена для операций без RPC.

### `usePopoverHover` {#usepopoverhover}

Управление состоянием открытия всплывающего окна при наведении курсора. Возвращает ref триггера, обработчики открытия/закрытия и элемент привязки (без готовых наборов `triggerProps` / `popoverProps`):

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

Возвращает `{ visible, toggle, show, hide, type }` (состояние и вспомогательные функции, а не готовую кнопку). Передайте `type` и `toggle` в ваш собственный элемент оформления поля ввода:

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

## SSR и изоморфизм {#ssr--isomorphism}

### `useIsomorphicLayoutEffect` {#useisomorphiclayouteffect}

`useLayoutEffect` на клиенте и `useEffect` на сервере — позволяет избежать предупреждений SSR:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Используйте всегда, когда эффекту требуется синхронное выполнение после рендера в приложении с SSR.

## Хуки для внутреннего использования компонентами {#hooks-used-internally-by-components}

Эти хуки экспортируются, но обычно используются через соответствующий компонент:

| Хук | Компонент / область |
| ---- | --------- |
| `useMenu` | `<Menu>` (из `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — только открытие и индекс; масштабированием управляет сам компонент |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (из `/core`) |
| `useSettingsStore` | настройки / режим темы / плотность (из `/state`) |
| `useLayoutContext` | макеты (из `/layouts`) |

Хук `useCarousel` намеренно отсутствует в этой таблице. Он экспортирует состояние карусели — индекс, границы, автопрокрутку — для слайдера, который вы рендерите самостоятельно, и **не** управляет компонентом `<Carousel>`: этот компонент хранит собственную копию того же состояния и не принимает управляемых пропов, поэтому ни одно действие с хуком не сможет его переключить. Используйте либо хук, либо компонент.

Тёмная тема управляется через `useSettingsStore` (`mode`, `setMode`, `toggleMode`) — отдельного хука `useColorMode` нет. `<ConfirmDialog>` и `<CommandPalette>` существуют только как компоненты (без сопутствующего хука `use*`).

## Паттерны композиции {#composition-patterns}

Хуки свободно комбинируются друг с другом:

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

## Также экспортируются {#also-exported}

Ниже перечислены остальные хуки, экспортируемые из `@omnitron-dev/prism/hooks`, с
их сигнатурами, чтобы каждый экспортируемый хук можно было найти напрямую.

### Состояние {#state}

| Хук | Сигнатура | Назначение |
| --- | --------- | ---------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Возвращает `{ value, onTrue, onFalse, onToggle, setValue }` для управления состоянием открытия/закрытия |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` с частичными обновлениями, как в классовых компонентах |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Состояние множественного выбора — выбрать, снять выбор, переключить, выбрать всё |
| `usePrevious` | `<T>(value: T): T \| undefined` | Значение из предыдущего рендера |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Возвращает `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }`; `state` сбрасывается в `'idle'` по истечении `resetTimeout` |

### Таймеры и жизненный цикл {#timers-and-lifecycle}

| Хук | Сигнатура | Назначение |
| --- | --------- | ---------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Обратный отсчёт от заданной длительности; см. также `useCountdownDate` / `useCountdownSeconds` выше |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout`, устойчивый к смене колбэка, очищающийся при размонтировании и возвращающий `{ reset, clear, isActive }` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Применяет debounce к реактивному значению и передаёт его только после `delay` мс без изменений |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Возвращает `{ debouncedCallback, cancel, flush }` |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | Возвращает функцию обратного вызова с троттлингом (`options`: `{ leading?, trailing? }`) |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval`, устойчивый к смене колбэка; **`null` ставит его на паузу**, избавляя от необходимости вызывать хук по условию |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Добавляет обработчик события и удаляет его при размонтировании, с типизацией по имени события |
| `useIsClient` | `(): UseIsClientReturn` | Возвращает `false` во время SSR и при первом рендере, затем `true` — защита для гидратации |
| `useMounted` | `(): { isMounted: () => boolean }` | Возвращает колбэк `{ isMounted }` для проверки при завершении асинхронных операций (не просто булево значение) |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect`, пропускающий первый рендер |

### Компоновка и размеры {#layout-and-sizing}

| Хук | Сигнатура | Назначение |
| --- | --------- | ---------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Текущий брейкпоинт в виде одного значения |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Состояние всех брейкпоинтов сразу — используйте, когда ветвление в компоненте зависит от нескольких брейкпоинтов |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | То же самое, но в виде набора булевых флагов для ветвления |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | Хук медиазапросов MUI |
| `useResponsiveQuery` | `(query: string): boolean` | Построен на `useSyncExternalStore` (`false` во время SSR) и возвращает `boolean` через `window.matchMedia(query)` без необходимости в контексте темы MUI |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Блокирует прокрутку `body` — то, что нужно для модального окна |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` и признак того, нужно ли показывать кнопку |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Размеры нескольких изображений сразу |

### Указатель и клавиатура {#pointer-and-keyboard}

| Хук | Сигнатура | Назначение |
| --- | --------- | ---------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | Срабатывает при клике за пределами возвращаемого (или переданного в `providedRef`) элемента |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Якорь и состояние открытия для всплывающего окна (popover) без отдельного компонента |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Обработка клавиши Enter поверх `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Обработка клавиши Escape поверх `useKeyboardShortcut` |

Хуки, упомянутые на других страницах — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore` — экспортируются из `/components`,
`/core`, `/layouts` и `/state`, а не из `/hooks`, поэтому они
отсутствуют в этом списке.

## Смотрите также {#see-also}

- [Каталог компонентов](./components.md) — компоненты, работающие в паре
  с этими хуками
- [Формы](./forms.md) — хуки, используемые в паттернах работы с формами
- [Хуки netron-react](../netron/react.md) — хуки для работы с RPC
  (для получения данных с бэкенда Titan используйте их, а не эти)
