---
sidebar_position: 6
id: "zh-tw/frontend/prism/hooks-catalog"
slug: "/zh-tw/docs/frontend/prism/hooks-catalog"
title: "Hooks 目錄"
description: "由 @omnitron-dev/prism/hooks 匯出的 48 個 React Hook。"
locale: "zh-tw"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "36c23d1e6d1058b1"
---

# Hooks 目錄 {#hooks-catalog}

`@omnitron-dev/prism/hooks` 提供了元件內部使用的 Hook，同時也公開供您的程式碼使用。所有 Hook 在需要時皆透過 `useIsomorphicLayoutEffect` 確保 SSR 安全。

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## 狀態與資料 {#state--data}

### `useArray<T>` {#usearrayt}

無需手動呼叫 setState 的反應式陣列操作：

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

目前的陣列為 `value`（而非 `items`）。回傳值如下：

| 成員 | 作用 |
| ------ | ------ |
| `value` | 目前的陣列 |
| `setValue(items)` | 取代整個陣列 |
| `push(item)` | 附加至尾端 |
| `pushMany(items)` | 批次附加多個項目 |
| `remove(itemOrPredicate)` | 移除第一個符合的值或述詞條件項目 |
| `removeAt(index)` | 移除指定索引的項目 |
| `removeWhere(pred)` | 移除所有符合述詞條件的項目 |
| `updateAt(index, item)` | 取代指定索引的項目 |
| `updateAtPartial(index, partial)` | 合併更新指定索引的部分欄位 |
| `updateWhere(pred, update)` | 更新所有符合述詞條件的項目 |
| `insertAt(index, item)` | 在指定索引插入項目 |
| `move(from, to)` | 重新排序 |
| `swap(a, b)` | 交換兩個索引位置的項目 |
| `clear()` | 重設為 `[]` |
| `reset()` | 重設為初始值 |
| `reverse()` / `sort(cmp?)` | 就地重新排序 |

此外亦提供非變異輔助函式（`filter`、`find`、`findIndex`、`includes`）與計算讀取屬性（`length`、`isEmpty`、`first`、`last`）。

### `useAsync<T>` {#useasynct}

具備生命週期安全性的非同步狀態管理 — 可妥善處理在擷取過程中卸載元件的情況。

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

回傳 `{ data, loading, error, execute, reset, setData, setError }`。選項為：`{ initialData, immediate, onSuccess, onError }`。若在解析完成前卸載元件，狀態永遠不會更新（不會出現記憶體洩漏警告）。若需要不追蹤資料的射後不理（fire-and-forget）變體，請參閱 `useAsyncFn`（`{ execute, loading, error }`）。

### `useUpdateEffect` {#useupdateeffect}

跳過初次算繪的 `useEffect` — 適用於「僅在屬性變更時反應，初次掛載時不執行」的情境：

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

反應式儲存空間鏡像。兩者皆回傳物件（而非 `[value, setValue]` 元組）：

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` 回傳 `{ state, setState, remove, hasValue }`，並在分頁工作階段內的重新載入之間保留狀態。`useCookies(key, initialState, options)` 回傳 `{ state, setState, setField, resetState }` — 它管理單一 Cookie 鍵，而非清單。可搭配 `useLocalStorage`（由 `@omnitron-dev/prism/hooks` 重新匯出）使用。

### `useConfigFromQuery` {#useconfigfromquery}

將**佈景主題設定**（preset / mode / primary / direction / density / contrast）與 URL 查詢參數同步 — 適用於可分享的展示或預覽連結。它並非通用的結構描述驅動查詢狀態 Hook。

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

瀏覽器的上一頁與下一頁操作會更新 `configFromUrl`。若要鏡像設定面板所做的編輯，請傳入 `{ syncToUrl: true, values: currentSettings }`。掛載時會以傳入的分享連結為優先。變更時會保留其他查詢參數、URL 片段以及路由器的歷史記錄狀態。

支援辨識的參數包括：`preset`、`mode`、`primary`（十六進位色碼）、`dir`、`density`、`contrast`（可透過 `paramNames` 選項重新命名）。若需要任意型別的查詢狀態，請自行解析 `URLSearchParams` 或使用路由器載入器（router loader）。

## 計時器與生命週期 {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` 會倒數至指定的時間戳記，每秒更新一次並回傳兩位數字串。`useCountdownSeconds(n)` 則是手動啟動的倒數計時器（非常適合用於 OTP 重發計時器）— 在您呼叫 `start()` 之前會維持在 `n`。

### `useThrottle<T>` {#usethrottlet}

將快速變動的值節流為每 `ms` 最多更新一次：

```tsx
const throttled = useThrottle(scrollY, 100);
```

與防抖（debounce）不同 — 節流（throttle）會先發出前緣值（leading edge），之後在每個時間視窗內最多發出一次。

### `useOnlineStatus` {#useonlinestatus}

反應式的 `navigator.onLine`。回傳的是物件，而非單純的布林值：

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

監聽 `online` 與 `offline` 事件（透過 `useSyncExternalStore` 實現 SSR 安全）。

## 版面配置與尺寸 {#layout--sizing}

### `useClientRect` {#useclientrect}

邊界矩形與捲動尺寸。該 Hook 會提供 `ref`：

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

數值預設為 `0`（絕不會是 null），並會在調整視窗大小或捲動時更新。

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

內部已套用防抖處理（預設 100 ms）以避免算繪效能震盪，並公開與 MUI 對齊的中斷點布林值。

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` 回傳捲動座標 `x` / `y`（而非 `scrollX` / `scrollY`），以及捲動方向與邊緣旗標。`useScrollOffsetTop(defaultValue)` 回傳 `{ offsetTop, elementRef }` — 附加 `elementRef` 即可追蹤元素的偏移量，而不必使用固定的像素值。

### `useBackToTop` {#usebacktotop}

回傳可見性狀態與捲動至頂端的處理函式。閾值為位置參數 — 可傳入 `'NN%'` 字串（捲動進度）或像素數值（距離底部的距離）；預設為 `'90%'`：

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

此 Hook 會回傳要附加的 `ref` 回呼函式（不接受 ref 參數）：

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

接受一個分頁擷取函式（而非 `hasMore`/`onLoadMore` 設定），並自行管理分頁狀態：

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

擷取函式會回傳 `{ items, pageInfo: { hasNextPage, endCursor } }`；Hook 會將各分頁攤平為 `items`，並在 `sentinelRef` 進入可視區域時自動載入下一頁。請謹慎使用 — 對大多數應用程式而言，傳統分頁比無限捲動更友善。

### `useFocusTrap` {#usefocustrap}

此 Hook 回傳 `{ ref, focusFirst, focusLast }` — 請解構取得 `ref`。啟用選項為 `enabled`（而非 `active`）：

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

將 Tab 鍵導覽限制在容器內部（選項：`enabled`、`autoFocus`、`restoreFocus`、`focusableSelector`）。Modal、Drawer 與 Dialog 元件內部皆使用此 Hook。

### `useKeyboardShortcut` {#usekeyboardshortcut}

快捷鍵為描述子物件 `{ key, ctrl?, shift?, alt?, meta? }`（每次呼叫定義一組），而非 `'cmd+k'` 字串或陣列：

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` 會同時比對 Ctrl 或 Cmd 鍵。設定 `ignoreInputs: true` 可在焦點位於 input、textarea 或 contenteditable 元素內時抑制快捷鍵（預設為關閉）；`enabled` 則可完全開關監聽器。

## 互動 {#interaction}

### `useDoubleClick` {#usedoubleclick}

區分單擊與雙擊（內建延遲，因此單擊僅會在雙擊時間視窗過後觸發）。選項包含 `click`、`doubleClick`、`timeout`；此 Hook 會回傳單一的點擊處理函式：

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

依需求手動觸發查詢，而非在掛載時立即執行。傳入查詢函式後，呼叫 `query(variables)` 即可執行：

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

回傳 `{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }`，並支援選用的 `cacheTime` / `staleTime` / `retry`。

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

Prism 的 `useMutation` 回傳 `{ mutate, isLoading, isSuccess, isError, isIdle, data, error, reset }` — 請在 `onMutate` 中執行樂觀更新，並在 `onError` 中進行復原（無獨立的 `optimistic`/`rollback` 選項）。

針對 RPC 變異操作，建議優先使用來自 `@omnitron-dev/netron-react` 的 `useMutation` — 它與快取系統整合。Prism 版本則適用於非 RPC 操作。

### `usePopoverHover` {#usepopoverhover}

透過滑鼠懸停管理的彈出視窗開啟狀態。回傳觸發元素的 ref、開啟／關閉處理函式以及錨點元素（不提供 `triggerProps` / `popoverProps` 組合包）：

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

回傳 `{ visible, toggle, show, hide, type }`（僅提供狀態與輔助函式，而非預建按鈕）。請將 `type` 與 `toggle` 綁定至您自己的裝飾元素（adornment）：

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

在用戶端執行 `useLayoutEffect`；在伺服器端執行 `useEffect` — 可避免 SSR 警告：

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

當您的副作用需要在算繪後同步執行，且應用程式採用 SSR 時，請務必使用此 Hook。

## 元件內部使用的 Hooks {#hooks-used-internally-by-components}

這些 Hook 雖已公開匯出，但通常會透過對應的元件間接使用：

| Hook | 元件 / 領域 |
| ---- | --------- |
| `useMenu` | `<Menu>`（來自 `@omnitron-dev/prism`） |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — 僅控管開啟狀態與索引；元件本身自行管理縮放狀態 |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>`（來自 `/core`） |
| `useSettingsStore` | 設定 / 佈景主題模式 / 密度（來自 `/state`） |
| `useLayoutContext` | 版面配置（來自 `/layouts`） |

該表格刻意未列出 `useCarousel`。它匯出輪播狀態 — 索引、邊界、自動播放 — 供您自行算繪滑動元件使用，但它並**不會**驅動 `<Carousel>`：該元件內部維護了自身的一份相同狀態複本且不接受受控屬性，因此您透過此 Hook 做的任何操作都無法移動它。請擇一使用即可。

深色模式透過 `useSettingsStore`（`mode`、`setMode`、`toggleMode`）驅動 — 並不存在 `useColorMode` Hook。`<ConfirmDialog>` 與 `<CommandPalette>` 僅提供元件形式（無對應的 `use*` Hook）。

## 組合模式 {#composition-patterns}

Hook 可自由組合使用：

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

## 其他匯出的 Hook {#also-exported}

`@omnitron-dev/prism/hooks` 還匯出了另外二十一個未在此詳列條目的 Hook。這裡僅列出它們的實際簽章，而不撰寫虛構的範例——本節的重點在於讓開發者知道它們存在且能順利找到，這正是先前文件所欠缺的部分。

### 狀態 {#state}

| Hook | 簽章 | 功能說明 |
| ---- | ---- | -------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | 具備 `setTrue` / `setFalse` / `toggle` 方法的布林值狀態，適合用於每個對話方塊都需要的開關狀態 |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | 支援部分更新的 `setState`，行為類似類別元件的狀態更新 |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | 多選狀態管理——支援選取、取消選取、切換與全選 |
| `usePrevious` | `<T>(value: T): T \| undefined` | 取得前一次轉譯（render）時的值 |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | 複製文字至剪貼簿，並提供會自動重設的 `copied` 旗標 |

### 計時器與生命週期 {#timers-and-lifecycle}

| Hook | 簽章 | 功能說明 |
| ---- | ---- | -------- |
| `useCountdown` | `(options: UseCountdownOptions)` | 從指定時間長度開始倒數；另請參閱上方的 `useCountdownDate` / `useCountdownSeconds` |
| `useTimeout` | `(callback: () => void, delay: number)` | 可在回呼函式變更時維持運作、並在元件卸載（unmount）時自動清除的 `setTimeout` |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | 對函式呼叫進行防抖（debounce），相對於對數值進行防抖的 `useDebounce` |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | `useThrottle` 的回呼函式對應版本 |
| `useInterval` | `(callback: () => void, delay: number \| null)` | 可在回呼函式變更時維持運作的 `setInterval`；傳入 **`null` 即可暫停**，無須使用條件式 Hook |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | 註冊事件監聽器並在卸載時移除，依據事件名稱提供型別推導 |
| `useIsClient` | `(): UseIsClientReturn` | 在 SSR 與初次轉譯時為 false，之後為 true——用於水合（hydration）保護 |
| `useMounted` | `(): UseMountedReturn` | 判斷元件是否仍處於掛載（mounted）狀態——用於保護非同步操作完成後的更新 |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | 會略過初次轉譯的 `useLayoutEffect` |

### 版面配置與尺寸 {#layout-and-sizing}

| Hook | 簽章 | 功能說明 |
| ---- | ---- | -------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | 以單一值回傳目前的斷點（breakpoint） |
| `useBreakpoints` | `(): UseBreakpointsReturn` | 一次回傳所有斷點的狀態——當元件需要依據多個斷點進行分支判斷時適用 |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | 功能相同，以一組布林值回傳以便進行條件分支 |
| `useMediaQuery` | `(query: string): boolean` | 單一媒體查詢（media query） |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | 媒體查詢，並將其符合狀態拆分呈現 |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | 鎖定頁面主體捲動——互動視窗（modal）必備功能 |
| `useScrollToTop` | `(options?: { threshold?: number })` | 提供 `scrollToTop` 方法以及是否應顯示按鈕的狀態 |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | 同時取得多張圖片的尺寸 |

### 指標與鍵盤 {#pointer-and-keyboard}

| Hook | 簽章 | 功能說明 |
| ---- | ---- | -------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | 當點擊發生在回傳的 ref 元素外部時觸發 |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | 為彈出視窗（popover）提供錨點與開啟狀態，無須依賴特定元件 |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | 監聽 Enter 鍵，基於 `useKeyboardShortcut` 封裝 |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | 監聽 Escape 鍵，基於 `useKeyboardShortcut` 封裝 |

其他頁面中提到的 Hook——例如 `useSnackbar`、`useLightbox`、`useCarousel`、`useChart`、`useMenu`、`usePrismContext`、`useLayoutContext`、`useSettingsStore`——是從 `/components`、`/core`、`/layouts` 與 `/state` 匯出，而非來自 `/hooks`，因此未包含在這份清單中。

## 延伸閱讀 {#see-also}

- [元件目錄](./components.md) — 與這些 Hook 搭配使用的元件
- [表單](./forms.md) — 表單模式中使用的 Hook
- [netron-react hooks](../netron/react.md) — RPC 專用 Hook（若要從 Titan 後端擷取資料，請使用這些 Hook 而非本頁的 Hook）
