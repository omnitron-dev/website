---
sidebar_position: 6
id: "zh-tw/frontend/prism/hooks-catalog"
slug: "/zh-tw/docs/frontend/prism/hooks-catalog"
title: "Hooks 目錄"
description: "從 @omnitron-dev/prism/hooks 匯出的 55 個 React Hook。"
locale: "zh-tw"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "7c7b746d24ff859a"
---

# Hooks 目錄 {#hooks-catalog}

`@omnitron-dev/prism/hooks` 提供元件內部使用並開放給您的程式碼呼叫的 Hook。所有 Hook 在需要時皆透過 `useIsomorphicLayoutEffect` 確保 SSR 安全。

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

目前的陣列為 `value`（而非 `items`）。回傳值包含：

| 成員 | 效果 |
| ------ | ------ |
| `value` | 目前的陣列 |
| `setValue(items)` | 取代整個陣列 |
| `push(item)` | 附加單一項目 |
| `pushMany(items)` | 附加多個項目 |
| `remove(itemOrPredicate)` | 移除第一個符合的值或條件函式結果 |
| `removeAt(index)` | 移除指定索引的項目 |
| `removeWhere(pred)` | 移除所有符合條件函式的項目 |
| `updateAt(index, item)` | 取代指定索引的項目 |
| `updateAtPartial(index, partial)` | 合併更新指定索引項目的部分屬性 |
| `updateWhere(pred, update)` | 更新所有符合條件函式的項目 |
| `insertAt(index, item)` | 在指定索引插入項目 |
| `move(from, to)` | 重新排序 |
| `swap(a, b)` | 交換兩個索引的項目 |
| `clear()` | 重設為 `[]` |
| `reset()` | 重設為初始值 |
| `reverse()` / `sort(cmp?)` | 原地重新排序 |

此外還提供非可變（non-mutating）輔助函式（`filter`、`find`、`findIndex`、`includes`）以及計算屬性讀取（`length`、`isEmpty`、`first`、`last`）。

### `useAsync<T>` {#useasynct}

生命週期安全的非同步狀態 — 妥善處理擷取期間元件卸載的情況。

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

回傳 `{ data, loading, error, execute, reset, setData, setError }`。選項：`{ initialData, immediate, onSuccess, onError }`。若在解析（resolve）前卸載元件，狀態永遠不會更新（不會出現記憶體洩漏警告）。若需要不追蹤資料的「射後不理」（fire-and-forget）變體，請參閱 `useAsyncFn`（`{ execute, loading, error }`）。

### `useUpdateEffect` {#useupdateeffect}

略過首次渲染的 `useEffect` — 適用於「僅在 prop 變更時觸發，初次掛載時不執行」的情境：

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

響應式儲存空間映射。兩者皆回傳物件（而非 `[value, setValue]` 元組）：

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` 回傳 `{ state, setState, remove, hasValue }`，並在分頁工作階段內的重新載入後仍保留資料。`useCookies(key, initialState, options)` 回傳 `{ state, setState, setField, resetState }` — 它管理單一 cookie 鍵值，而非清單。與之搭配的還有 `useLocalStorage`（從 `@omnitron-dev/prism/hooks` 重新匯出），它回傳的是 `[value, setValue, removeValue]` 元組，而非物件。

### `useConfigFromQuery` {#useconfigfromquery}

將**佈景主題設定**（preset / mode / primary / direction / density / contrast）與 URL 查詢參數同步 — 適用於可分享的展示或預覽連結。它並非通用的 schema 驅動查詢狀態 Hook。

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

瀏覽器的「上一頁」與「下一頁」操作會更新 `configFromUrl`。若要同步設定面板所做的編輯，請傳入 `{ syncToUrl: true, values: currentSettings }`。掛載時若網址帶有傳入的分享連結參數，將以該參數為優先。變更時會保留其他查詢參數、URL 片段（fragment）以及路由器的歷史紀錄狀態。

可辨識的參數包括：`preset`、`mode`、`primary`（hex 色碼）、`dir`、`density`、`contrast`（可透過 `paramNames` 選項重新命名）。若需任意型別的查詢狀態管理，請自行解析 `URLSearchParams` 或使用路由器 loader。

## 計時器與生命週期 {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` 接收一個 `Date` 執行個體（預設 `placeholder: '- -'`），每秒更新一次並回傳兩位數字串。`useCountdownSeconds(n)` 則是手動啟動的倒數計時器（非常適合用於重新傳送 OTP 的倒數計時）— 在呼叫 `start()` 之前，它會維持在 `n`。

### `useThrottle<T>` {#usethrottlet}

將快速變動的值節流（throttle）為每 `ms` 毫秒最多更新一次（可選的第 3 個參數為 `{ leading?: boolean; trailing?: boolean }`，兩者預設皆為 `true`）：

```tsx
const throttled = useThrottle(scrollY, 100);
```

與防抖（debounce）不同 — 節流會先觸發前沿（leading edge），之後在每個時間視窗內最多觸發一次。

### `useOnlineStatus` {#useonlinestatus}

響應式的 `navigator.onLine`。回傳值為物件，而非單純的布林值：

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

監聽 `online` 與 `offline` 事件（透過 `useSyncExternalStore` 確保 SSR 安全）。

## 版面配置與尺寸 {#layout--sizing}

### `useClientRect` {#useclientrect}

邊界矩形（bounding rect）與捲動尺寸。此 Hook 會直接提供 ref：

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

數值預設為 `0`（絕不為 null），並會在視窗調整大小或捲動時更新。此外亦接受可選的 `(inputRef?, eventType?)` 參數，並回傳 `scrollWidth`、`scrollHeight` 與 `update`。

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

內部已套用防抖（預設 `100` 毫秒）以避免過度重新渲染；接受可選的 `{ breakpoints?, debounce?, initialWidth?, initialHeight? }` 選項，並提供與 MUI 一致的斷點布林值。

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` 回傳捲動位置 `x` / `y`（而非 `scrollX` / `scrollY`），以及捲動方向與邊緣旗標。`useScrollOffsetTop(defaultValue)` 回傳 `{ offsetTop, elementRef }` — 附加 `elementRef` 即可追蹤元素的偏移量，而非使用固定的像素值。

### `useBackToTop` {#usebacktotop}

回傳顯示狀態與返回頂部處理函式（`{ isVisible, onBackToTop, setIsVisible, value, type }`）。門檻值為位置參數 — 可以是 `'NN%'` 字串（捲動進度）或像素數值（距離底部的距離）；預設為 `'90%'`，並支援可選的第 2 個參數 `debounce`（預設為 `false`）：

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

## 可見度與焦點 {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

此 Hook 會回傳可供附加的 `ref` 回呼函式（不接收 ref 參數）：

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

回傳 `{ ref, entry, isIntersecting, disconnect }`。是延遲載入（lazy-loading）模式的基礎工具。

### `useInfiniteScroll` {#useinfinitescroll}

接收分頁擷取函式（而非 `hasMore`/`onLoadMore` 設定物件），並自行管理分頁狀態：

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

擷取函式會回傳 `{ items, pageInfo: { hasNextPage, endCursor } }`；Hook 會將各分頁攤平為 `items`（同時回傳 `pages`、`error`、`isLoading`、`isEmpty`、`totalCount`、`refresh`、`reset`、`prependItems`、`appendItems`、`removeItem` 與 `updateItem`），並在 `sentinelRef` 進入可視範圍時自動載入下一頁。請斟酌使用 — 對多數應用程式而言，傳統分頁比無限捲動更友善。

### `useFocusTrap` {#usefocustrap}

此 Hook 回傳 `{ ref, focusFirst, focusLast }` — 請解構取出 `ref`。啟用選項為 `enabled`（而非 `active`）：

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

將 Tab 鍵焦點導覽限制在容器內部（選項：`enabled`、`autoFocus`、`restoreFocus`、`focusableSelector`）。Modal / Drawer / Dialog 元件內部皆使用此 Hook。

### `useKeyboardShortcut` {#usekeyboardshortcut}

快捷鍵為描述子物件 `{ key, ctrl?, shift?, alt?, meta? }`（每次呼叫對應一組），而非 `'cmd+k'` 字串或陣列：

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` 會同時比對 Ctrl 或 Cmd 鍵。設定 `ignoreInputs: true` 可在焦點位於 input / textarea / contenteditable 元素內時停用快捷鍵（預設為關閉）；`enabled` 則控制是否整體啟用監聽器。

## 互動 {#interaction}

### `useDoubleClick` {#usedoubleclick}

區分單擊與雙擊（內建延遲，因此單擊僅會在雙擊時間視窗過後觸發）。選項包含 `click`、`doubleClick` 與 `timeout`；此 Hook 會回傳單一的點擊處理函式：

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

按需觸發查詢，而非在元件掛載時自動執行。傳入查詢函式後，呼叫 `query(variables)` 即可執行：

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

回傳 `{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }`，並支援可選的 `cacheTime` / `staleTime` / `retry` 選項。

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

Prism 的 `useMutation` 回傳 `{ mutate, mutateAsync, status, isLoading, isSuccess, isError, isIdle, data, error, reset }`，並接受 `onMutate`、`onSuccess`、`onError`、`onSettled`、`retry` 與 `retryDelay` — 請在 `onMutate` 中執行樂觀更新（optimistic updates），並在 `onError` 中回滾（沒有獨立的 `optimistic` / `rollback` 選項）。

針對 RPC 變更操作（mutations），建議優先使用來自 `@omnitron-dev/netron-react` 的 `useMutation` — 它已與快取整合。Prism 版本則適用於非 RPC 操作。

### `usePopoverHover` {#usepopoverhover}

透過滑鼠懸停（hover）管理的彈出框（popover）開啟狀態。回傳觸發器 ref、開啟/關閉處理函式以及錨點元素（不提供 `triggerProps` / `popoverProps` 整合包）：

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

回傳 `{ visible, toggle, show, hide, type }`（狀態與輔助函式，而非預建按鈕）。請自行將 `type` 與 `toggle` 連接至您的輸入框裝飾元件：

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

在用戶端使用 `useLayoutEffect`；在伺服器端使用 `useEffect` — 以避免 SSR 警告：

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

當您的 effect 需要在渲染後同步執行且應用程式啟用 SSR 時，請使用此 Hook。

## 元件內部使用的 Hook {#hooks-used-internally-by-components}

以下 Hook 雖有對外匯出，但通常會透過對應的元件使用：

| Hook | 元件 / 領域 |
| ---- | --------- |
| `useMenu` | `<Menu>`（來自 `@omnitron-dev/prism`） |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — 僅處理開啟狀態與索引；縮放功能由元件本身管理 |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>`（來自 `/core`） |
| `useSettingsStore` | 設定 / 佈景主題模式 / 密度（來自 `/state`） |
| `useLayoutContext` | 版面配置（來自 `/layouts`） |

上表刻意未列出 `useCarousel`。它會匯出輪播狀態（索引、邊界、自動播放）供您自行渲染輪播元件使用，但**不會**驅動 `<Carousel>`：該元件內部維護一份相同狀態的獨立複本，且不接受受控（controlled）props，因此您對此 Hook 所做的任何操作都無法移動它。兩者請擇一使用。

深色模式透過 `useSettingsStore`（`mode`、`setMode`、`toggleMode`）驅動 — 沒有 `useColorMode` Hook。`<ConfirmDialog>` 與 `<CommandPalette>` 僅提供元件（沒有對應的 `use*` Hook）。

## 組合模式 {#composition-patterns}

各個 Hook 可自由組合使用：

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

## 其他匯出的項目 {#also-exported}

以下列出 `@omnitron-dev/prism/hooks` 匯出的其他 Hook 及其簽章，方便直接查詢所有匯出的 Hook。

### 狀態 {#state}

| Hook | 簽章 | 用途 |
| ---- | ---- | ---- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | 回傳 `{ value, onTrue, onFalse, onToggle, setValue }` 用於開啟／關閉狀態 |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | 支援部分更新的 `setState`，類似類別元件的行為 |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | 多選狀態 — 選取、取消選取、切換、全選 |
| `usePrevious` | `<T>(value: T): T \| undefined` | 前一次渲染的值 |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | 回傳 `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }`；`state` 會在經過 `resetTimeout` 後重設為 `'idle'` |

### 計時器與生命週期 {#timers-and-lifecycle}

| Hook | 簽章 | 用途 |
| ---- | ---- | ---- |
| `useCountdown` | `(options: UseCountdownOptions)` | 從指定持續時間倒數計時；另見上方的 `useCountdownDate` / `useCountdownSeconds` |
| `useTimeout` | `(callback: () => void, delay: number)` | 能在回呼函式變更時維持運作的 `setTimeout`，於卸載時清除，並回傳 `{ reset, clear, isActive }` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | 對反應式值進行防抖動處理，僅在靜止 `delay` 毫秒後才發出更新 |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | 回傳 `{ debouncedCallback, cancel, flush }` |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | 回傳節流處理後的回呼函式（`options`：`{ leading?, trailing? }`） |
| `useInterval` | `(callback: () => void, delay: number \| null)` | 能在回呼函式變更時維持運作的 `setInterval`；**傳入 `null` 即可暫停**，無需條件式呼叫 Hook |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | 新增事件監聽器並於卸載時移除，依事件名稱進行型別推斷 |
| `useIsClient` | `(): UseIsClientReturn` | 在 SSR 期間與首次渲染時為 false，之後為 true — 用於水合（hydration）防護 |
| `useMounted` | `(): { isMounted: () => boolean }` | 回傳 `{ isMounted }` 回呼函式以防護非同步完成時的狀態更新（而非單純的布林值） |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | 略過首次渲染的 `useLayoutEffect` |

### 版面配置與尺寸 {#layout-and-sizing}

| Hook | 簽章 | 用途 |
| ---- | ---- | ---- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | 以單一值回傳目前的中斷點 |
| `useBreakpoints` | `(): UseBreakpointsReturn` | 一次取得所有中斷點的狀態 — 當元件需依據多個中斷點進行分支判斷時適用 |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | 同上，但以一組布林值回傳以便進行分支判斷 |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | MUI 媒體查詢 Hook |
| `useResponsiveQuery` | `(query: string): boolean` | 透過 `window.matchMedia(query)` 回傳純 `boolean` 值，無需依賴 MUI 主題上下文 |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | 鎖定 body 捲動 — 適用於對話框（modal） |
| `useScrollToTop` | `(options?: { threshold?: number })` | 提供 `scrollToTop` 函式以及按鈕是否應顯示的狀態 |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | 一次取得多張圖片的尺寸 |

### 指標與鍵盤 {#pointer-and-keyboard}

| Hook | 簽章 | 用途 |
| ---- | ---- | ---- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | 當點擊落在回傳的（或 `providedRef` 指定的）元素外部時觸發 |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | 彈出視窗（popover）的錨點與開啟狀態，不綁定特定元件 |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | 偵測 Enter 鍵，建構於 `useKeyboardShortcut` 之上 |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | 偵測 Escape 鍵，建構於 `useKeyboardShortcut` 之上 |

在其他頁面提及的 Hook —— `useSnackbar`、`useLightbox`、`useCarousel`、`useChart`、`useMenu`、`usePrismContext`、`useOverlayFocusReturn`、`useLayoutContext`、`useSettingsStore` —— 皆是從 `/components`、`/core`、`/layouts` 與 `/state` 匯出，而非從 `/hooks` 匯出，因此未列入此清單。

## 另請參閱 {#see-also}

- [元件目錄](./components.md) — 搭配這些 Hook 使用的元件
- [表單](./forms.md) — 表單模式中使用的 Hook
- [netron-react Hook](../netron/react.md) — RPC 專用 Hook（從 Titan 後端擷取資料時請使用那些 Hook，而非本頁項目）
