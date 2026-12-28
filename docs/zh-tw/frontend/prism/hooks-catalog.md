---
sidebar_position: 6
id: "zh-tw/frontend/prism/hooks-catalog"
slug: "/zh-tw/docs/frontend/prism/hooks-catalog"
title: "Hooks 目錄"
description: "從 @omnitron-dev/prism/hooks 匯出的 55 個 React Hook。"
locale: "zh-tw"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "99fae4d7b3473d0f"
---

# Hooks 目錄 {#hooks-catalog}

`@omnitron-dev/prism/hooks` 提供了元件內部使用並公開給您的程式碼使用的 Hook。所有 Hook 在需要時皆透過 `useIsomorphicLayoutEffect` 支援 SSR 安全。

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

目前的陣列為 `value`（而非 `items`）。回傳值如下：

| 成員 | 效果 |
| ------ | ------ |
| `value` | 目前的陣列 |
| `setValue(items)` | 取代整個陣列 |
| `push(item)` | 在尾端新增項目 |
| `pushMany(items)` | 在尾端新增多個項目 |
| `remove(itemOrPredicate)` | 移除第一個符合的值或條件判斷式 |
| `removeAt(index)` | 移除指定索引的項目 |
| `removeWhere(pred)` | 移除所有符合條件判斷式的項目 |
| `updateAt(index, item)` | 取代指定索引的項目 |
| `updateAtPartial(index, partial)` | 合併指定索引項目的部分屬性 |
| `updateWhere(pred, update)` | 更新所有符合條件判斷式的項目 |
| `insertAt(index, item)` | 在指定索引插入項目 |
| `move(from, to)` | 重新排序 |
| `swap(a, b)` | 交換兩個索引的項目 |
| `clear()` | 重設為 `[]` |
| `reset()` | 重設為初始值 |
| `reverse()` / `sort(cmp?)` | 就地重新排序 |

此外還提供非突變（non-mutating）輔助函式（`filter`、`find`、`findIndex`、`includes`）以及計算讀取屬性（`length`、`isEmpty`、`first`、`last`）。

### `useAsync<T>` {#useasynct}

生命週期安全的非同步狀態 — 會處理擷取資料期間元件卸載（unmount）的情況。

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
選項：`{ initialData, immediate, onSuccess, onError }`。在解析完成前卸載時，狀態永遠不會更新（不會產生記憶體洩漏警告）。若需要不追蹤資料的射後不理（fire-and-forget）變體，請參閱 `useAsyncFn`（`{ execute, loading, error }`）。

### `useUpdateEffect` {#useupdateeffect}

會跳過第一次轉譯（render）的 `useEffect` — 適用於「對 prop 變更做出反應，但不在初始掛載（mount）時觸發」的場景：

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

響應式儲存鏡像。兩者皆回傳物件（而非 `[value, setValue]` 元組）：

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` 回傳 `{ state, setState, remove, hasValue }`，並在分頁工作階段（tab session）的重新載入期間保留資料。`useCookies(key, initialState, options)` 回傳 `{ state, setState, setField, resetState }` — 它管理單一 cookie 鍵，而非清單。與 `useLocalStorage`（從 `@omnitron-dev/prism/hooks` 重新匯出）搭配使用。

### `useConfigFromQuery` {#useconfigfromquery}

將**佈景主題設定**（preset / mode / primary / direction / density / contrast）與 URL 查詢參數同步 — 用於可分享的展示/預覽連結。它不是通用的 schema 驅動查詢狀態 Hook。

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

瀏覽器的「上一頁」和「下一頁」會更新 `configFromUrl`。若要鏡像設定面板所做的編輯，請傳入 `{ syncToUrl: true, values: currentSettings }`。傳入的分享連結在掛載時具有較高優先權。變更時會保留其他查詢參數、URL 片段（fragment）以及路由器的歷史紀錄狀態。

支援的參數：`preset`、`mode`、`primary`（十六進位色碼）、`dir`、`density`、`contrast`（可透過 `paramNames` 選項重新命名）。若需任意型別化的查詢狀態，請自行解析 `URLSearchParams` 或使用路由器的 loader。

## 計時器與生命週期 {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` 會倒數至指定的時間戳記，每秒跳動一次並回傳兩位數字串。
`useCountdownSeconds(n)` 是手動啟動的倒數計時器（非常適合 OTP 重新傳送計時器）— 在您呼叫 `start()` 之前會維持在 `n`。

### `useThrottle<T>` {#usethrottlet}

將快速變動的值節流（throttle）為每 `ms` 毫秒最多更新一次：

```tsx
const throttled = useThrottle(scrollY, 100);
```

與防抖動（debounce）不同 — 節流會先觸發前緣（leading edge），之後在每個時間視窗內最多觸發一次。

### `useOnlineStatus` {#useonlinestatus}

響應式 `navigator.onLine`。回傳物件，而非單純的布林值：

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

監聽 `online` 與 `offline` 事件（透過 `useSyncExternalStore` 實現 SSR 安全）。

## 版面配置與尺寸 {#layout--sizing}

### `useClientRect` {#useclientrect}

邊界矩形（bounding rect）與捲動尺寸。此 Hook 會提供 ref：

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

數值預設為 `0`（絕不為 null），並在視窗大小調整或捲動時更新。

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

內部進行了防抖動處理（預設為 100 ms）以避免頻繁重繪（render thrash），並公開與 MUI 對齊的斷點布林值。

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` 回傳捲動位置 `x` / `y`（而非 `scrollX` / `scrollY`），以及方向與邊緣旗標。`useScrollOffsetTop(defaultValue)` 回傳 `{ offsetTop, elementRef }` — 附加 `elementRef` 即可追蹤元素的偏移量，而非使用固定的像素值。

### `useBackToTop` {#usebacktotop}

回傳可見狀態與捲動至頂端的處理函式。閾值為位置參數 — 可為 `'NN%'` 字串（捲動進度）或像素數值（距離底部的距離）；預設為 `'90%'`：

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
```

## 可見性與焦點 {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

此 Hook 會回傳要附加的 `ref` 回呼函式（不接收 ref 參數）：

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

接收分頁擷取函式（而非 `hasMore`/`onLoadMore` 設定），並自行管理分頁狀態：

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

擷取函式應回傳 `{ items, pageInfo: { hasNextPage, endCursor } }`；此 Hook 會將各頁資料扁平化為 `items`，並在 `sentinelRef` 進入可視區域時自動載入。請節制使用 — 對大多數應用程式而言，分頁（pagination）比無限捲動更友善。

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

將 Tab 鍵導覽限制在容器內部（選項：`enabled`、`autoFocus`、`restoreFocus`、`focusableSelector`）。modal / drawer / dialog 元件在內部皆使用此 Hook。

### `useKeyboardShortcut` {#usekeyboardshortcut}

快捷鍵是一個描述物件 `{ key, ctrl?, shift?, alt?, meta? }`（每次呼叫一個），而非 `'cmd+k'` 字串或陣列：

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` 會同時比對 Ctrl 或 Cmd 鍵。設定 `ignoreInputs: true` 可在焦點位於 input / textarea / contenteditable 元素內時停用快捷鍵（預設為關閉）；`enabled` 可完全切換監聽器的啟用狀態。

## 互動 {#interaction}

### `useDoubleClick` {#usedoubleclick}

區分單擊與雙擊（內建延遲，因此單擊只會在雙擊時間視窗過後才觸發）。選項包含 `click`、`doubleClick`、`timeout`；此 Hook 會回傳單一的點擊處理函式：

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

依需求觸發查詢，而非在掛載時自動執行。傳入查詢函式，並呼叫 `query(variables)` 來執行它：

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

### `useMutation` (Prism 版) {#usemutation-prisms}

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

Prism 的 `useMutation` 回傳 `{ mutate, isLoading, isSuccess, isError, isIdle, data, error, reset }` — 請在 `onMutate` 中執行樂觀更新（optimistic updates），並在 `onError` 中回滾（沒有獨立的 `optimistic`/`rollback` 選項）。

針對 RPC 變更（mutations），請優先使用 `@omnitron-dev/netron-react` 的 `useMutation` — 它與快取系統整合。Prism 版本適用於非 RPC 操作。

### `usePopoverHover` {#usepopoverhover}

由滑鼠懸停（hover）管理的彈出視窗（popover）開啟狀態。回傳觸發器 ref、開啟/關閉處理函式以及錨點元素（不提供 `triggerProps` / `popoverProps` 組合包）：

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

回傳 `{ visible, toggle, show, hide, type }`（狀態與輔助函式，而非預先建置的按鈕）。將 `type` 與 `toggle` 連接到您自己的輸入框裝飾元件（adornment）：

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

在用戶端為 `useLayoutEffect`，在伺服器端為 `useEffect` — 可避免 SSR 警告：

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

每當您的 effect 需要在轉譯後同步執行且專案有使用 SSR 時，請使用此 Hook。

## 元件內部使用的 Hook {#hooks-used-internally-by-components}

這些 Hook 雖有公開匯出，但通常會透過對應的元件來使用：

| Hook | 元件 / 領域 |
| ---- | --------- |
| `useMenu` | `<Menu>`（來自 `@omnitron-dev/prism`） |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — 僅限開啟狀態與索引；縮放功能由元件自行管理 |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>`（來自 `/core`） |
| `useSettingsStore` | 設定 / 佈景主題模式 / 密度（來自 `/state`） |
| `useLayoutContext` | 版面配置（來自 `/layouts`） |

`useCarousel` 刻意未列於上表中。它匯出輪播狀態 — 索引、邊界、自動播放 — 供您自行轉譯的滑動元件使用，且它**不會**驅動 `<Carousel>`：該元件內部維護一份相同的獨立狀態，且不接收受控（controlled）props，因此您對該 Hook 所做的任何操作都無法移動它。請擇一使用。

深色模式是透過 `useSettingsStore`（`mode`、`setMode`、`toggleMode`）驅動的 — 並沒有 `useColorMode` Hook。`<ConfirmDialog>` 與 `<CommandPalette>` 僅提供元件（沒有配套的 `use*` Hook）。

## 組合模式 {#composition-patterns}

Hook 可以自由組合使用：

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

以下列出 `@omnitron-dev/prism/hooks` 匯出的其他 Hook 及其簽章，方便直接查找每一個匯出的 Hook。

### 狀態 {#state}

| Hook | 簽章 | 用途 |
| ---- | ---- | ---- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | 帶有 `setTrue` / `setFalse` / `toggle` 方法的布林值，適用於每個對話框所需的開啟與關閉狀態 |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | 支援部分更新的 `setState`，類似類別元件的狀態更新方式 |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | 多選狀態 — 選取、取消選取、切換、全選 |
| `usePrevious` | `<T>(value: T): T \| undefined` | 取得前一次渲染的值 |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | 複製內容並附帶會自動重設的 `copied` 旗標 |

### 計時器與生命週期 {#timers-and-lifecycle}

| Hook | 簽章 | 用途 |
| ---- | ---- | ---- |
| `useCountdown` | `(options: UseCountdownOptions)` | 依據指定時長進行倒數；另請參閱上方的 `useCountdownDate` / `useCountdownSeconds` |
| `useTimeout` | `(callback: () => void, delay: number)` | 可在回呼函式變更時維持運作、並於元件卸載時自動清除的 `setTimeout` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | 對響應式數值進行防抖（debounce），僅在靜默 `delay` 毫秒後發出最新值 |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | 對函式呼叫進行防抖，相較於 `useDebounce` 則是對數值進行防抖 |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | `useThrottle` 的回呼函式對應版本 |
| `useInterval` | `(callback: () => void, delay: number \| null)` | 可在回呼函式變更時維持運作的 `setInterval`；傳入 **`null` 即可暫停**，無需使用條件式 Hook |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | 新增事件監聽器並於元件卸載時移除，依據事件名稱提供型別推斷 |
| `useIsClient` | `(): UseIsClientReturn` | 在 SSR 期間與首次渲染時為 false，之後為 true — 作為 hydration 防護 |
| `useMounted` | `(): UseMountedReturn` | 判斷元件是否仍處於掛載狀態 — 用於防護非同步作業完成時的更新 |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | 略過首次渲染的 `useLayoutEffect` |

### 版面配置與尺寸 {#layout-and-sizing}

| Hook | 簽章 | 用途 |
| ---- | ---- | ---- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | 以單一值傳回目前的中斷點（breakpoint） |
| `useBreakpoints` | `(): UseBreakpointsReturn` | 一次取得所有中斷點的狀態 — 當元件需要依據多個中斷點進行分支判斷時使用 |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | 與上述相同，以一組布林值形式提供分支判斷 |
| `useMediaQuery` | `(query: string): boolean` | 單一媒體查詢（media query） |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | 拆解出符合狀態的媒體查詢 |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | 鎖定頁面（body）捲動 — 適用於強制回應視窗（modal） |
| `useScrollToTop` | `(options?: { threshold?: number })` | 提供 `scrollToTop` 函式以及按鈕是否應該顯示的狀態 |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | 一次取得多張圖片的尺寸 |

### 指標與鍵盤 {#pointer-and-keyboard}

| Hook | 簽章 | 用途 |
| ---- | ---- | ---- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | 當點擊發生在回傳 ref 元素的外部時觸發 |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | 無需額外元件即可管理彈出視窗（popover）的錨點與開啟狀態 |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | 基於 `useKeyboardShortcut` 封裝的 Enter 鍵處理 |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | 基於 `useKeyboardShortcut` 封裝的 Escape 鍵處理 |

其他頁面中提到的 Hook —— `useSnackbar`、`useLightbox`、`useCarousel`、
`useChart`、`useMenu`、`usePrismContext`、`useOverlayFocusReturn`、
`useLayoutContext`、`useSettingsStore` —— 係從 `/components`、`/core`、
`/layouts` 與 `/state` 匯出，而非 `/hooks`，因此未列入本清單。

## 延伸閱讀 {#see-also}

- [元件目錄](./components.md) — 與這些 Hook 搭配使用的元件
- [表單](./forms.md) — 表單模式中使用的 Hook
- [netron-react Hook](../netron/react.md) — RPC 專用 Hook
  （從 Titan 後端擷取資料時請使用該處的 Hook，而非本頁項目）
