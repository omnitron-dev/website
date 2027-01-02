---
sidebar_position: 6
id: "zh-tw/frontend/prism/hooks-catalog"
slug: "/zh-tw/docs/frontend/prism/hooks-catalog"
title: "Hooks 目錄"
description: "從 @omnitron-dev/prism/hooks 匯出的 55 個 React Hooks。"
locale: "zh-tw"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "deb65e64719e63bb"
---

# Hooks 目錄 {#hooks-catalog}

`@omnitron-dev/prism/hooks` 提供了元件內部使用並公開給您程式碼呼叫的 Hooks。在需要的地方皆透過 `useIsomorphicLayoutEffect` 確保 SSR 安全。

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## 狀態與資料 {#state--data}

### `useArray<T>` {#usearrayt}

無需手動呼叫 setState 的響應式陣列操作：

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

目前的陣列為 `value`（而非 `items`）。回傳內容：

| 成員 | 效果 |
| ---- | ---- |
| `value` | 目前的陣列 |
| `setValue(items)` | 取代整個陣列 |
| `push(item)` | 附加項目 |
| `pushMany(items)` | 附加多個項目 |
| `remove(itemOrPredicate)` | 移除第一個符合的值或條件函式 |
| `removeAt(index)` | 移除指定索引的項目 |
| `removeWhere(pred)` | 移除所有符合條件函式的項目 |
| `updateAt(index, item)` | 取代指定索引的項目 |
| `updateAtPartial(index, partial)` | 合併部分物件至指定索引的項目 |
| `updateWhere(pred, update)` | 更新所有符合條件函式的項目 |
| `insertAt(index, item)` | 在指定索引插入項目 |
| `move(from, to)` | 重新排序 |
| `swap(a, b)` | 交換兩個索引的項目 |
| `clear()` | 重設為 `[]` |
| `reset()` | 重設為初始值 |
| `reverse()` / `sort(cmp?)` | 就地重新排序 |

此外還提供非變更輔助方法（`filter`、`find`、`findIndex`、`includes`）以及計算讀取屬性（`length`、`isEmpty`、`first`、`last`）。

### `useAsync<T>` {#useasynct}

具備生命週期安全性的非同步狀態管理 — 可妥善處理在擷取資料期間元件卸載（unmount）的情況。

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

回傳 `{ data, loading, error, execute, reset, setData, setError }`。
選項：`{ initialData, immediate, onSuccess, onError }`。若在解析完成前卸載，狀態永遠不會更新（不會出現記憶體洩漏警告）。若需要不追蹤資料的即發即忘（fire-and-forget）變體，請參閱 `useAsyncFn`（`{ execute, loading, error }`）。

### `useUpdateEffect` {#useupdateeffect}

會跳過首次渲染的 `useEffect` — 適合用於「對屬性變更做出反應，但不在初始掛載時執行」的情境：

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

響應式儲存鏡像。兩者皆回傳一個物件（而非 `[value, setValue]` 元組）：

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` 回傳 `{ state, setState, remove, hasValue }`，並在分頁工作階段內重新載入後仍保留資料。`useCookies(key, initialState, options)` 回傳 `{ state, setState, setField, resetState }` — 它管理單一 cookie 鍵，而非清單。這兩者可搭配 `useLocalStorage`（由 `@omnitron-dev/prism/hooks` 重新匯出）使用，但後者回傳的是 `[value, setValue, removeValue]` 元組而非物件。

### `useConfigFromQuery` {#useconfigfromquery}

將**佈景主題設定**（preset / mode / primary / direction / density / contrast）與 URL 查詢參數同步 — 適用於可分享的展示/預覽連結。它不是通用的 schema 驅動查詢狀態 hook。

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

瀏覽器的「上一頁」與「下一頁」會更新 `configFromUrl`。若要將設定面板所做的編輯同步反映至 URL，請傳入 `{ syncToUrl: true, values: currentSettings }`。掛載時，傳入的分享連結會優先套用。變更時會保留其他查詢參數、URL 片段（fragment）以及路由的歷史記錄狀態。

支援的參數：`preset`、`mode`、`primary`（十六進位色碼）、`dir`、`density`、`contrast`（可透過 `paramNames` 選項重新命名）。若需要任意型別的查詢狀態，請自行解析 `URLSearchParams` 或使用路由的 loader。

## 計時器與生命週期 {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` 接收一個 `Date` 執行個體（預設 `placeholder: '- -'`），每秒倒數一次並回傳兩位數的字串。`useCountdownSeconds(n)` 則是手動啟動的倒數計時器（非常適合用於重新傳送 OTP 驗證碼的計時器）— 在您呼叫 `start()` 之前，它會一直保持在 `n`。

### `useThrottle<T>` {#usethrottlet}

將快速變化的值節流（throttle）為每 `ms` 毫秒最多更新一次（可選的第三個參數為 `{ leading?: boolean; trailing?: boolean }`，兩者預設皆為 `true`）：

```tsx
const throttled = useThrottle(scrollY, 100);
```

與 debounce 不同，throttle 會立即觸發前緣（leading edge），之後在每個時間視窗內最多觸發一次。

### `useOnlineStatus` {#useonlinestatus}

響應式的 `navigator.onLine`。回傳的是一個物件，而非單純的布林值：

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

監聽 `online` 與 `offline` 事件（透過 `useSyncExternalStore` 確保 SSR 安全）。

## 版面配置與尺寸 {#layout--sizing}

### `useClientRect` {#useclientrect}

邊界矩形（bounding rect）與捲動尺寸。此 hook 會自行提供 ref：

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

數值預設為 `0`（永不為 null），並會在視窗調整大小或捲動時更新。亦接受可選的 `(inputRef?, eventType?)` 參數，並回傳 `scrollWidth`、`scrollHeight` 及 `update`。

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

底層由 `useSyncExternalStore` 支援，以提供一致的 SSR / hydration 快照（`initialWidth` 預設為 `1200`，`initialHeight` 預設為 `800`），內部預設以 `100` 毫秒進行防抖（debounce）以避免頻繁重新渲染；可接收可選的 `{ breakpoints?, debounce?, initialWidth?, initialHeight? }`，並公開與 MUI 對齊的斷點布林值（`isTablet: 600–899px`、`isDesktop: >= 900px`、`isLargeDesktop: >= 1200px`）。

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` 回傳捲動位置 `x` / `y`（而非 `scrollX` / `scrollY`），以及捲動方向和邊緣旗標。`useScrollOffsetTop(defaultValue)` 回傳 `{ offsetTop, elementRef }` — 將 `elementRef` 附加到目標元素即可追蹤該元素的偏移量，而無須使用固定的像素值。

### `useBackToTop` {#usebacktotop}

回傳顯示狀態以及回到頂部的處理函式（`{ isVisible, onBackToTop, setIsVisible }`）。門檻值為位置參數 — 可為 `'NN%'` 字串（捲動進度）或像素數字（距離底部的距離）；預設為 `'90%'`，並可選擇傳入第二個參數 `debounce`（預設為 `false`）：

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

## 可見性與焦點 {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

此 hook 會回傳要附加的 `ref` 回呼函式（它不接收 ref 參數）：

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

回傳 `{ ref, entry, isIntersecting, disconnect }`。為延遲載入（lazy-loading）模式的基礎工具。

### `useInfiniteScroll` {#useinfinitescroll}

接收一個分頁資料擷取函式（而非 `hasMore`/`onLoadMore` 設定），並自行管理分頁狀態：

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

該擷取函式會回傳 `{ items, pageInfo: { hasNextPage, endCursor } }`；hook 會將各分頁攤平為 `items`（同時也會回傳 `pages`、`error`、`isLoading`、`isEmpty`、`totalCount`、`refresh`、`reset`、`prependItems`、`appendItems`、`removeItem` 及 `updateItem`），並在 `sentinelRef` 進入可視區域交集時自動載入下一頁。請謹慎使用 — 對大多數應用程式而言，傳統分頁比無限捲動更為友善。

### `useFocusTrap` {#usefocustrap}

此 hook 回傳 `{ ref, focusFirst, focusLast }` — 請解構取得 `ref`。啟用選項為 `enabled`（而非 `active`）：

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

將 Tab 鍵導覽限制在容器內部（選項：`enabled`、`autoFocus`、`restoreFocus`、`focusableSelector`）。modal / drawer / dialog 等元件內部皆使用此 hook。

### `useKeyboardShortcut` {#usekeyboardshortcut}

快速鍵是一個描述物件 `{ key, ctrl?, shift?, alt?, meta? }`（每次呼叫定義一個），而非 `'cmd+k'` 字串或陣列：

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` 會同時比對 Ctrl 或 Cmd 鍵。設定 `ignoreInputs: true` 可在焦點位於 input / textarea / contenteditable 內時停用快速鍵（預設為關閉）；`enabled` 可用於完全切換監聽器的啟用狀態。

## 互動 {#interaction}

### `useDoubleClick` {#usedoubleclick}

區分單擊與雙擊（內建延遲，因此單擊僅會在雙擊判定時間視窗結束後才觸發）。選項包含 `click`、`doubleClick`、`timeout`；此 hook 會回傳單一個點擊處理函式：

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

依需求手動觸發查詢，而非在掛載時自動執行。傳入一個查詢函式，並呼叫 `query(variables)` 來執行它：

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

回傳 `{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }`，並支援可選的 `cacheTime` / `staleTime` / `retry` 設定。

### `useMutation`（Prism 版本） {#usemutation-prisms}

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

Prism 的 `useMutation` 回傳 `{ mutate, mutateAsync, status, isLoading, isSuccess, isError, isIdle, data, error, reset }`，並接受 `onMutate`、`onSuccess`、`onError`、`onSettled`、`retry` 以及 `retryDelay` — 請在 `onMutate` 中執行樂觀更新（optimistic updates），並在 `onError` 中回滾（沒有獨立的 `optimistic`/`rollback` 選項）。

針對 RPC 變更操作，建議優先使用 `@omnitron-dev/netron-react` 的 `useMutation` — 它已與快取系統整合。Prism 版本適用於非 RPC 操作。

### `usePopoverHover` {#usepopoverhover}

由滑鼠懸停（hover）管理的彈出視窗（popover）開啟狀態。回傳觸發器 ref、開啟/關閉處理函式以及錨點元素（不提供 `triggerProps` / `popoverProps` 整合包）：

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

回傳 `{ visible, toggle, show, hide, type }`（僅提供狀態與輔助函式，而非預建按鈕）。請將 `type` 與 `toggle` 串接至您自訂的輸入框裝飾元件（adornment）：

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

## SSR 與同構 {#ssr--isomorphism}

### `useIsomorphicLayoutEffect` {#useisomorphiclayouteffect}

在用戶端為 `useLayoutEffect`，在伺服器端則為 `useEffect` — 可避免 SSR 警告：

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

每當您的 effect 需要在渲染後同步執行且應用程式支援 SSR 時，請使用此 hook。

## 元件內部使用的 Hooks {#hooks-used-internally-by-components}

這些 hook 雖有公開匯出，但通常透過對應的元件來使用：

| Hook | 元件 / 領域 |
| ---- | ----------- |
| `useMenu` | `<Menu>`（來自 `@omnitron-dev/prism`） |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — 僅控制開啟狀態與索引；縮放功能由元件自行管理 |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>`（來自 `/core`） |
| `useSettingsStore` | 設定 / 佈景主題模式 / 密度（來自 `/state`） |
| `useLayoutContext` | 版面配置（來自 `/layouts`） |

該表格刻意未包含 `useCarousel`。它會匯出輪播狀態（索引、邊界、自動播放）供您自行渲染的滑動元件使用，但它並**不會**驅動 `<Carousel>`：該元件保留了同一份狀態的獨立複本且不接收受控屬性，因此您對該 hook 所做的任何操作都無法移動 `<Carousel>`。請擇一使用。

深色模式是透過 `useSettingsStore`（`mode`、`setMode`、`toggleMode`）來驅動的 — 並不存在 `useColorMode` hook。`<ConfirmDialog>` 與 `<CommandPalette>` 僅提供元件（沒有對應的 `use*` hook）。

## 組合模式 {#composition-patterns}

Hooks 可以自由組合使用：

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

## 其他匯出項目 {#also-exported}

以下列出 `@omnitron-dev/prism/hooks` 匯出的其餘 hook 及其簽章，方便直接查詢每一個匯出的 hook。

### 狀態 {#state}

| Hook | 簽章 | 用途 |
| ---- | --------- | ------------ |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | 回傳 `{ value, onTrue, onFalse, onToggle, setValue }`，用於控制開啟／關閉狀態 |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | 支援部分更新的 `setState`，行為類似類別元件的狀態更新 |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | 多選狀態管理 — 選取、取消選取、切換與全選 |
| `usePrevious` | `<T>(value: T): T \| undefined` | 取得前一次渲染的值 |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | 回傳 `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }`；`state` 會在 `resetTimeout` 後重設為 `'idle'` |

### 計時器與生命週期 {#timers-and-lifecycle}

| Hook | 簽章 | 用途 |
| ---- | --------- | ------------ |
| `useCountdown` | `(options: UseCountdownOptions)` | 從指定時間長度開始倒數；另見上方的 `useCountdownDate` / `useCountdownSeconds` |
| `useTimeout` | `(callback: () => void, delay: number)` | 可因應變動回呼函式的 `setTimeout`，於元件卸載時自動清除，並回傳 `{ reset, clear, isActive }` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | 對響應式數值進行防抖（debounce），僅在停止變動達 `delay` 毫秒後才發出最新值 |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | 回傳 `{ debouncedCallback, cancel, flush }` |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | 回傳經過節流（throttle）處理的回呼函式（`options`：`{ leading?, trailing? }`） |
| `useInterval` | `(callback: () => void, delay: number \| null)` | 可因應變動回呼函式的 `setInterval`；**傳入 `null` 即可暫停**，無需條件式呼叫 hook |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | 新增事件監聽器並於元件卸載時自動移除，依事件名稱推斷型別 |
| `useIsClient` | `(): UseIsClientReturn` | 在 SSR 與首次渲染期間為 `false`，之後為 `true` — 用於水合（hydration）防護 |
| `useMounted` | `(): { isMounted: () => boolean }` | 回傳 `{ isMounted }` 回呼函式以保護非同步作業完成時的狀態（而非單純的布林值） |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | 會略過首次渲染的 `useLayoutEffect` |

### 版面與尺寸 {#layout-and-sizing}

| Hook | 簽章 | 用途 |
| ---- | --------- | ------------ |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | 以單一值回傳目前的斷點 |
| `useBreakpoints` | `(): UseBreakpointsReturn` | 一次取得所有斷點的狀態 — 當元件需依據多個斷點進行分支判斷時適用 |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | 同上，以一組布林值形式提供分支判斷 |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | MUI 媒體查詢（media query）hook |
| `useResponsiveQuery` | `(query: string): boolean` | 底層採用 `useSyncExternalStore`（SSR 期間為 `false`），透過 `window.matchMedia(query)` 直接回傳布林值，無需 MUI 主題 context |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | 鎖定 body 捲動 — 適合用於對話框（modal） |
| `useScrollToTop` | `(options?: { threshold?: number })` | 提供 `scrollToTop` 函式以及按鈕是否應顯示的狀態 |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | 一次取得多張圖片的尺寸資訊 |

### 指標與鍵盤 {#pointer-and-keyboard}

| Hook | 簽章 | 用途 |
| ---- | --------- | ------------ |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | 當點擊發生在回傳（或 `providedRef` 指定）的元素外部時觸發 |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | 無需額外元件即可管理彈出視窗（popover）的錨點與開啟狀態 |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | 監聽 Enter 鍵，封裝自 `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | 監聽 Escape 鍵，封裝自 `useKeyboardShortcut` |

其他頁面提及的 hook — `useSnackbar`、`useLightbox`、`useCarousel`、`useChart`、`useMenu`、`usePrismContext`、`useOverlayFocusReturn`、`useLayoutContext`、`useSettingsStore` — 分別從 `/components`、`/core`、`/layouts` 與 `/state` 匯出，而非 `/hooks`，因此未列於此清單中。

## 延伸閱讀 {#see-also}

- [元件目錄](./components.md) — 搭配這些 hook 使用的元件
- [表單](./forms.md) — 用於表單模式的 hook
- [netron-react hooks](../netron/react.md) — RPC 專用 hook（從 Titan 後端擷取資料時請使用該套件的 hook，而非本頁項目）
