---
sidebar_position: 6
id: "zh-tw/frontend/prism/hooks-catalog"
slug: "/zh-tw/docs/frontend/prism/hooks-catalog"
title: "Hooks 目錄"
description: "@omnitron-dev/prism/hooks 匯出的 55 個 React Hook。"
locale: "zh-tw"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "69121b4e447611d9"
---

# Hooks 目錄 {#hooks-catalog}

`@omnitron-dev/prism/hooks` 提供了元件內部使用的 Hook，並開放給您的程式碼呼叫。凡有需要處皆透過 `useIsomorphicLayoutEffect` 確保 SSR 安全性。

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## 狀態與資料 {#state--data}

### `useArray<T>` {#usearrayt}

無需手動呼叫 setState 即可進行響應式陣列操作：

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

目前的陣列為 `value`（而非 `items`）。回傳值包含：

| 成員 | 效果 |
| ---- | ---- |
| `value` | 目前陣列 |
| `setValue(items)` | 取代整個陣列 |
| `push(item)` | 附加項目 |
| `pushMany(items)` | 附加多個項目 |
| `remove(itemOrPredicate)` | 移除第一個符合的值或條件函式 |
| `removeAt(index)` | 移除指定索引處的項目 |
| `removeWhere(pred)` | 移除所有符合條件函式的項目 |
| `updateAt(index, item)` | 取代指定索引處的項目 |
| `updateAtPartial(index, partial)` | 在指定索引處合併部分更新 |
| `updateWhere(pred, update)` | 更新所有符合條件函式的項目 |
| `insertAt(index, item)` | 在指定索引處插入項目 |
| `move(from, to)` | 重新排序 |
| `swap(a, b)` | 交換兩個索引的項目 |
| `clear()` | 重設為 `[]` |
| `reset()` | 重設為初始值 |
| `reverse()` / `sort(cmp?)` | 就地重新排序 |

此外亦提供非變異輔助函式（`filter`、`find`、`findIndex`、`includes`）與計算讀取屬性（`length`、`isEmpty`、`first`、`last`）。

### `useAsync<T>` {#useasynct}

具備生命週期安全性的非同步狀態 —— 能妥善處理擷取期間元件卸載（unmount）的情況。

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

回傳 `{ data, loading, error, execute, reset, setData, setError }`。選項為：`{ initialData, immediate, onSuccess, onError }`。若在 Promise 解析前卸載，狀態便不會更新（不會出現記憶體洩漏警告）。若需要不追蹤資料的「射後不理」（fire-and-forget）變體，請參閱 `useAsyncFn`（`{ execute, loading, error }`）。

### `useUpdateEffect` {#useupdateeffect}

會跳過首次渲染的 `useEffect` —— 適用於「僅在 prop 變更時反應，而不於初始掛載時觸發」的情境：

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

響應式儲存空間鏡像。兩者皆回傳物件（而非 `[value, setValue]` 元組）：

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` 回傳 `{ state, setState, remove, hasValue }`，且在分頁工作階段期間重新載入頁面後仍會保留資料。`useCookies(key, initialState, options)` 回傳 `{ state, setState, setField, resetState }` —— 它管理單一 Cookie 鍵值，而非列表。可搭配 `useLocalStorage`（由 `@omnitron-dev/prism/hooks` 重新匯出）使用，後者回傳 `[value, setValue, removeValue]` 元組而非物件。

### `useConfigFromQuery` {#useconfigfromquery}

將**佈景主題設定**（`preset` / `mode` / `primary` / `direction` / `density` / `contrast`）與 URL 查詢參數同步 —— 用於產生可分享的示範或預覽連結。它並非通用的結構描述驅動查詢狀態 Hook。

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

瀏覽器的「上一頁」與「下一頁」操作會更新 `configFromUrl`。若要反映設定面板所做的編輯，請傳入 `{ syncToUrl: true, values: currentSettings }`。掛載時，傳入的分享連結會優先套用。變更時會保留其他查詢參數、URL 片段以及路由器的歷史紀錄狀態。

支援辨識的參數：`preset`、`mode`、`primary`（十六進位色碼）、`dir`、`density`、`contrast`（可透過 `paramNames` 選項重新命名）。若需要任意型別的查詢狀態，請自行解析 `URLSearchParams` 或使用路由器載入器（loader）。

## 計時器與生命週期 {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` 接收一個 `Date` 實例（預設 `placeholder: '- -'`），每秒倒數一次並回傳兩位數字串。`useCountdownSeconds(n)` 為手動啟動的倒數計時器（非常適合 OTP 重發計時器）—— 在您呼叫 `start()` 之前會維持在 `n`。

### `useThrottle<T>` {#usethrottlet}

將快速變化的值節流（throttle）為每 `ms` 最多更新一次（可選的第三個參數為 `{ leading?: boolean; trailing?: boolean }`，兩者預設皆為 `true`）：

```tsx
const throttled = useThrottle(scrollY, 100);
```

與防抖（debounce）不同 —— 節流會在前緣（leading edge）發出訊號，接著在每個時間視窗內最多觸發一次。

### `useOnlineStatus` {#useonlinestatus}

響應式的 `navigator.onLine`。回傳的是物件，而非單純的布林值：

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

監聽 `online` 與 `offline` 事件（透過 `useSyncExternalStore` 確保 SSR 安全性）。

## 版面配置與尺寸 {#layout--sizing}

### `useClientRect` {#useclientrect}

邊界矩形與捲動尺寸。此 Hook 會提供 ref：

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

數值預設為 `0`（永不為 null），並會在視窗調整大小或捲動時更新。亦接受可選的 `(inputRef?, eventType?)` 參數，並回傳 `scrollWidth`、`scrollHeight` 與 `update`。

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

底層採用 `useSyncExternalStore` 以確保一致的 SSR／Hydration 快照（`initialWidth` 預設為 `1200`，`initialHeight` 預設為 `800`），內部預設以 `100` 毫秒進行防抖處理以避免過度重複渲染；接受可選的 `{ breakpoints?, debounce?, initialWidth?, initialHeight? }` 參數，並公開與 MUI 對齊的中斷點布林值（`isTablet: 600–899px`、`isDesktop: >= 900px`、`isLargeDesktop: >= 1200px`）。

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` 回傳捲動位置 `x` / `y`（而非 `scrollX` / `scrollY`）以及捲動方向與邊緣旗標。`useScrollOffsetTop(defaultValue)` 回傳 `{ offsetTop, elementRef }` —— 掛上 `elementRef` 即可追蹤元素的偏移量，而不必使用固定的像素值。

### `useBackToTop` {#usebacktotop}

回傳顯示狀態與返回頂端處理函式（`{ isVisible, onBackToTop, setIsVisible, value, type }`）。門檻值為位置參數 —— 可為 `'NN%'` 字串（捲動進度）或像素數字（距離底部的距離）；預設為 `'90%'`，並可選用第二個參數 `debounce`（預設為 `false`）：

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

此 Hook 會回傳要掛載的 `ref` 回呼函式（不需傳入 ref 參數）：

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

回傳 `{ ref, entry, isIntersecting, disconnect }`。這是延遲載入（lazy-loading）模式的基礎。

### `useInfiniteScroll` {#useinfinitescroll}

接收一個分頁擷取函式（而非 `hasMore`/`onLoadMore` 設定），並自行管理分頁狀態：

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

該擷取函式會回傳 `{ items, pageInfo: { hasNextPage, endCursor } }`；此 Hook 會將各分頁攤平為 `items`（同時回傳 `pages`、`error`、`isLoading`、`isEmpty`、`totalCount`、`refresh`、`reset`、`prependItems`、`appendItems`、`removeItem` 與 `updateItem`），並在 `sentinelRef` 進入可視區域時自動載入下一頁。請謹慎使用 —— 對大多數應用程式而言，分頁（pagination）比無限捲動更友善。

### `useFocusTrap` {#usefocustrap}

此 Hook 回傳 `{ ref, focusFirst, focusLast }` —— 請解構出 `ref`。啟用選項為 `enabled`（而非 `active`）：

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

將 Tab 鍵導覽限制在容器內部（選項：`enabled`、`autoFocus`、`restoreFocus`、`focusableSelector`）。Modal、Drawer 與 Dialog 元件皆在內部使用此 Hook。

### `useKeyboardShortcut` {#usekeyboardshortcut}

快捷鍵為描述物件 `{ key, ctrl?, shift?, alt?, meta? }`（每次呼叫定義一組），而非 `'cmd+k'` 字串或陣列：

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` 會同時比對 Ctrl 或 Cmd 鍵。設定 `ignoreInputs: true` 可在焦點位於 `input`、`textarea` 或 `contenteditable` 元素時停用快捷鍵（預設為關閉）；`enabled` 用於切換整個監聽器的啟用狀態。

## 互動 {#interaction}

### `useDoubleClick` {#usedoubleclick}

區分單擊與雙擊（內建延遲，使單擊僅在雙擊判定視窗結束後才觸發）。選項包含 `click`、`doubleClick`、`timeout`；此 Hook 會回傳單一的點擊處理函式：

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

依需求觸發查詢，而非在元件掛載時立即執行。傳入查詢函式後，呼叫 `query(variables)` 即可執行：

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

回傳 `{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }`，並可選配 `cacheTime`、`staleTime` 與 `retry`。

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

Prism 的 `useMutation` 回傳 `{ mutate, mutateAsync, status, isLoading, isSuccess, isError, isIdle, data, error, reset }`，並接受 `onMutate`、`onSuccess`、`onError`、`onSettled`、`retry` 與 `retryDelay` —— 請在 `onMutate` 中進行樂觀更新（optimistic updates），並在 `onError` 中回滾（此處沒有獨立的 `optimistic`/`rollback` 選項）。

針對 RPC 異動操作（mutations），建議優先使用來自 `@omnitron-dev/netron-react` 的 `useMutation` —— 它與快取系統整合。Prism 版本則適用於非 RPC 的操作。

### `usePopoverHover` {#usepopoverhover}

以滑鼠懸停（hover）控制的 Popover 開啟狀態。回傳觸發元素的 ref、開啟／關閉處理函式與錨點元素（不包含 `triggerProps` / `popoverProps` 組合包）：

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

回傳 `{ visible, toggle, show, hide, type }`（僅提供狀態與輔助函式，而非預設按鈕）。請將 `type` 與 `toggle` 連接到您自訂的裝飾元件中：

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

在用戶端為 `useLayoutEffect`，在伺服器端則為 `useEffect` —— 藉此避免 SSR 警告：

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

每當您的 effect 需要在渲染後同步執行且應用程式啟用了 SSR 時，請使用此 Hook。

## 元件內部使用的 Hook {#hooks-used-internally-by-components}

這些 Hook 雖有公開匯出，但通常透過對應的元件來使用：

| Hook | 元件／領域 |
| ---- | --------- |
| `useMenu` | `<Menu>`（來自 `@omnitron-dev/prism`） |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — 僅包含開啟狀態與索引；縮放功能由元件自行管理 |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>`（來自 `/core`） |
| `useSettingsStore` | 設定／佈景主題模式／密度（來自 `/state`） |
| `useLayoutContext` | 版面配置（來自 `/layouts`） |

上表刻意未列入 `useCarousel`。它匯出輪播狀態 —— 包含索引、邊界與自動播放 —— 供您自行渲染的滑動元件使用，且它**不會**驅動 `<Carousel>`：該元件內部維護了同一份狀態的獨立複本，且不接受受控（controlled）props，因此您透過該 Hook 執行的任何操作都無法移動 `<Carousel>`。請擇一使用。

深色模式透過 `useSettingsStore`（`mode`、`setMode`、`toggleMode`）控制 —— 本套件沒有 `useColorMode` Hook。`<ConfirmDialog>` 與 `<CommandPalette>` 僅提供元件形式（沒有配套的 `use*` Hook）。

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

## 其他匯出項目 {#also-exported}

以下列出 `@omnitron-dev/prism/hooks` 匯出的其他 Hook 及其簽章，方便直接查找每個已匯出的 Hook。

### 狀態 {#state}

| Hook | 簽章 | 功能說明 |
| ---- | ---- | -------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | 回傳 `{ value, onTrue, onFalse, onToggle, setValue }` 以管理開啟／關閉狀態 |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | 支援部分更新的 `setState`，類似類別元件的作法 |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | 多選狀態——選取、取消選取、切換、全選 |
| `usePrevious` | `<T>(value: T): T \| undefined` | 前一次渲染時的值 |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | 回傳 `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }`；`state` 會在 `resetTimeout` 後重設為 `'idle'` |

### 計時器與生命週期 {#timers-and-lifecycle}

| Hook | 簽章 | 功能說明 |
| ---- | ---- | -------- |
| `useCountdown` | `(options: UseCountdownOptions)` | 從指定時長開始倒數；另請參閱上方的 `useCountdownDate` / `useCountdownSeconds` |
| `useTimeout` | `(callback: () => void, delay: number)` | 可在回呼函式變更時保持運作的 `setTimeout`，於卸載時清除，並回傳 `{ reset, clear, isActive }` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | 對響應式值進行防抖（debounce）處理，僅在靜止 `delay` 毫秒後才發出新值 |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | 回傳 `{ debouncedCallback, cancel, flush }` |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | 回傳節流（throttle）後的回呼函式（`options`：`{ leading?, trailing? }`） |
| `useInterval` | `(callback: () => void, delay: number \| null)` | 可在回呼函式變更時保持運作的 `setInterval`；**傳入 `null` 即可暫停**，無需使用條件式 Hook |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | 新增事件監聽器並於卸載時移除，依事件名稱進行型別推斷 |
| `useIsClient` | `(): UseIsClientReturn` | 在 SSR 與首次渲染期間為 false，之後為 true——用於 hydration 防護 |
| `useMounted` | `(): { isMounted: () => boolean }` | 回傳 `{ isMounted }` 回呼函式以防護非同步完成時的狀態更新（而非單純的布林值） |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | 跳過首次渲染的 `useLayoutEffect` |

### 版面配置與尺寸 {#layout-and-sizing}

| Hook | 簽章 | 功能說明 |
| ---- | ---- | -------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | 以單一值回傳目前的斷點（breakpoint） |
| `useBreakpoints` | `(): UseBreakpointsReturn` | 一次取得所有斷點的狀態——當元件需依多個斷點進行分支判斷時適用 |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | 同上，以一組布林值回傳供條件分支使用 |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | MUI 媒體查詢 Hook |
| `useResponsiveQuery` | `(query: string): boolean` | 底層採用 `useSyncExternalStore`（SSR 期間為 `false`），透過 `window.matchMedia(query)` 直接回傳 `boolean`，不需依賴 MUI 主題 context |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | 鎖定頁面捲動——適用於對話框（modal） |
| `useScrollToTop` | `(options?: { threshold?: number })` | 提供 `scrollToTop` 函式以及是否應顯示按鈕的狀態 |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | 一次取得多張圖片的尺寸 |

### 指標與鍵盤 {#pointer-and-keyboard}

| Hook | 簽章 | 功能說明 |
| ---- | ---- | -------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | 當點擊發生在回傳（或傳入的 `providedRef`）元素外部時觸發 |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | 提供彈出框（popover）所需的錨點與開啟狀態，無需額外封裝元件 |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | 偵測 Enter 鍵，架構於 `useKeyboardShortcut` 之上 |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | 偵測 Escape 鍵，架構於 `useKeyboardShortcut` 之上 |

其他頁面中提到的 Hook——`useSnackbar`、`useLightbox`、`useCarousel`、`useChart`、`useMenu`、`usePrismContext`、`useOverlayFocusReturn`、`useLayoutContext`、`useSettingsStore`——是從 `/components`、`/core`、`/layouts` 與 `/state` 匯出，而非 `/hooks`，因此未列於此清單中。

## 延伸閱讀 {#see-also}

- [元件目錄](./components.md)——與這些 Hook 搭配使用的元件
- [表單](./forms.md)——表單模式中使用的 Hook
- [netron-react Hook](../netron/react.md)——RPC 專用 Hook（從 Titan 後端擷取資料時請使用這些 Hook，而非本頁項目）
