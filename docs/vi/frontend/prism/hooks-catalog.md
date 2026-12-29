---
sidebar_position: 6
id: "vi/frontend/prism/hooks-catalog"
slug: "/vi/docs/frontend/prism/hooks-catalog"
title: "Danh mục hooks"
description: "55 React hook được export từ @omnitron-dev/prism/hooks."
locale: "vi"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "7c7b746d24ff859a"
---

# Danh mục hooks {#hooks-catalog}

`@omnitron-dev/prism/hooks` cung cấp các hook được các component sử dụng nội bộ và được export sẵn cho code của bạn. Tất cả đều an toàn với SSR thông qua `useIsomorphicLayoutEffect` khi cần thiết.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Trạng thái & dữ liệu {#state--data}

### `useArray<T>` {#usearrayt}

Thao tác mảng phản ứng (reactive) mà không cần gọi setState thủ công:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

Mảng hiện tại là `value` (không phải `items`). Giá trị trả về:

| Thành phần | Tác dụng |
| ------ | ------ |
| `value` | Mảng hiện tại |
| `setValue(items)` | Thay thế toàn bộ mảng |
| `push(item)` | Thêm phần tử vào cuối |
| `pushMany(items)` | Thêm nhiều phần tử vào cuối |
| `remove(itemOrPredicate)` | Xóa phần tử đầu tiên khớp giá trị hoặc hàm điều kiện |
| `removeAt(index)` | Xóa phần tử tại vị trí index |
| `removeWhere(pred)` | Xóa tất cả phần tử khớp hàm điều kiện |
| `updateAt(index, item)` | Thay thế phần tử tại vị trí index |
| `updateAtPartial(index, partial)` | Gộp một phần (partial) tại vị trí index |
| `updateWhere(pred, update)` | Cập nhật tất cả phần tử khớp hàm điều kiện |
| `insertAt(index, item)` | Chèn phần tử tại vị trí index |
| `move(from, to)` | Sắp xếp lại vị trí |
| `swap(a, b)` | Hoán đổi hai vị trí index |
| `clear()` | Đặt lại về `[]` |
| `reset()` | Đặt lại về giá trị ban đầu |
| `reverse()` / `sort(cmp?)` | Sắp xếp lại trực tiếp trên mảng |

Ngoài ra còn có các helper không làm thay đổi mảng gốc (`filter`, `find`, `findIndex`, `includes`) và các giá trị đọc được tính toán sẵn (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Quản lý trạng thái bất đồng bộ an toàn theo vòng đời — xử lý tình huống unmount trong khi đang fetch.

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

Trả về `{ data, loading, error, execute, reset, setData, setError }`.
Tùy chọn: `{ initialData, immediate, onSuccess, onError }`. Nếu unmount trước khi promise được resolve → trạng thái sẽ không bao giờ cập nhật (không có cảnh báo rò rỉ bộ nhớ). Đối với biến thể fire-and-forget không theo dõi dữ liệu, hãy xem `useAsyncFn` (`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect` bỏ qua lần render đầu tiên — hữu ích khi muốn "phản ứng với sự thay đổi của prop nhưng không chạy ở lần mount ban đầu":

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Các bản sao lưu trữ phản ứng. Cả hai đều trả về một object (không phải tuple `[value, setValue]`):

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` trả về `{ state, setState, remove, hasValue }` và tồn tại qua các lần tải lại trang trong phiên làm việc của tab. `useCookies(key, initialState, options)` trả về `{ state, setState, setField, resetState }` — nó quản lý một khóa cookie đơn lẻ, không phải danh sách. Thường dùng cùng `useLocalStorage` (được re-export từ `@omnitron-dev/prism/hooks`), vốn trả về một tuple `[value, setValue, removeValue]` thay vì một object.

### `useConfigFromQuery` {#useconfigfromquery}

Đồng bộ **cấu hình theme** (preset / mode / primary / direction / density / contrast) với các query param trên URL — phục vụ cho các liên kết demo/preview có thể chia sẻ. Đây không phải là hook quản lý query-state tổng quát theo schema.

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

Nút Back và Forward của trình duyệt sẽ cập nhật `configFromUrl`. Để phản ánh các chỉnh sửa từ bảng cài đặt, hãy truyền `{ syncToUrl: true, values: currentSettings }`. Liên kết được chia sẻ gửi tới sẽ được ưu tiên khi mount. Các thay đổi vẫn giữ nguyên các query parameter khác, URL fragment và history state của router.

Các tham số được nhận diện: `preset`, `mode`, `primary` (hex), `dir`, `density`, `contrast` (đổi tên qua tùy chọn `paramNames`). Đối với query-state có kiểu dữ liệu tùy ý, hãy tự phân tích `URLSearchParams` hoặc sử dụng router loader.

## Bộ đếm thời gian & vòng đời {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` nhận vào một instance `Date` (mặc định `placeholder: '- -'`), đếm từng giây và trả về các chuỗi có hai chữ số. `useCountdownSeconds(n)` là bộ đếm ngược khởi chạy thủ công (lý tưởng cho bộ đếm gửi lại OTP) — nó giữ nguyên ở giá trị `n` cho đến khi bạn gọi `start()`.

### `useThrottle<T>` {#usethrottlet}

Điều tiết (throttle) một giá trị thay đổi nhanh xuống tối đa một lần cập nhật mỗi `ms` (tham số thứ 3 tùy chọn `{ leading?: boolean; trailing?: boolean }`, cả hai đều mặc định là `true`):

```tsx
const throttled = useThrottle(scrollY, 100);
```

Khác với debounce — throttle phát ra giá trị ở đầu chu kỳ (leading edge) và sau đó tối đa một lần trong mỗi khoảng thời gian.

### `useOnlineStatus` {#useonlinestatus}

`navigator.onLine` dạng phản ứng. Trả về một object, không phải boolean thuần túy:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Lắng nghe các sự kiện `online` + `offline` (an toàn với SSR thông qua `useSyncExternalStore`).

## Bố cục & kích thước {#layout--sizing}

### `useClientRect` {#useclientrect}

Kích thước bounding rect + kích thước cuộn. Hook tự cung cấp ref:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Các giá trị mặc định là `0` (không bao giờ null) và cập nhật khi resize / scroll. Cũng chấp nhận các tham số tùy chọn `(inputRef?, eventType?)` và trả về `scrollWidth`, `scrollHeight`, cùng `update`.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

Được debounce nội bộ (`100` ms theo mặc định) để tránh render quá nhiều; chấp nhận tùy chọn `{ breakpoints?, debounce?, initialWidth?, initialHeight? }` và cung cấp các biến boolean breakpoint tương thích với MUI.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` trả về vị trí cuộn `x` / `y` (không phải `scrollX` / `scrollY`) cùng hướng cuộn + các cờ biên. `useScrollOffsetTop(defaultValue)` trả về `{ offsetTop, elementRef }` — gắn `elementRef` để theo dõi offset của một phần tử thay vì dùng giá trị pixel cố định.

### `useBackToTop` {#usebacktotop}

Trả về trạng thái hiển thị + hàm xử lý cuộn lên đầu trang (`{ isVisible, onBackToTop, setIsVisible, value, type }`). Ngưỡng kích hoạt là một tham số theo vị trí — chuỗi `'NN%'` (tiến độ cuộn) hoặc số pixel (khoảng cách từ cuối trang); mặc định `'90%'`, với tham số thứ 2 tùy chọn `debounce` (mặc định `false`):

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

## Hiển thị & focus {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

Hook trả về callback `ref` để gắn vào phần tử (nó không nhận ref làm tham số):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

Trả về `{ ref, entry, isIntersecting, disconnect }`. Là nền tảng cho các mẫu lazy-loading.

### `useInfiniteScroll` {#useinfinitescroll}

Nhận vào một hàm fetch trang (không phải cấu hình `hasMore`/`onLoadMore`) và tự quản lý trạng thái phân trang:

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

Hàm fetch trả về `{ items, pageInfo: { hasNextPage, endCursor } }`; hook làm phẳng các trang thành `items` (đồng thời trả về `pages`, `error`, `isLoading`, `isEmpty`, `totalCount`, `refresh`, `reset`, `prependItems`, `appendItems`, `removeItem`, và `updateItem`) và tự động tải thêm khi `sentinelRef` giao với khung nhìn. Hãy sử dụng cân nhắc — phân trang truyền thống thân thiện hơn cuộn vô hạn đối với hầu hết ứng dụng.

### `useFocusTrap` {#usefocustrap}

Hook trả về `{ ref, focusFirst, focusLast }` — hãy destructure lấy `ref`.
Tùy chọn kích hoạt là `enabled` (không phải `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Giữ điều hướng phím Tab bên trong container (các tùy chọn: `enabled`, `autoFocus`, `restoreFocus`, `focusableSelector`). Các component modal / drawer / dialog đều sử dụng hook này ở bên trong.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Phím tắt là một object mô tả `{ key, ctrl?, shift?, alt?, meta? }` (một phím tắt cho mỗi lần gọi), không phải chuỗi `'cmd+k'` hay một mảng:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` khớp với phím Ctrl hoặc Cmd. Đặt `ignoreInputs: true` để tắt phím tắt khi focus đang nằm trong input / textarea / contenteditable (mặc định tắt); `enabled` bật hoặc tắt hoàn toàn listener.

## Tương tác {#interaction}

### `useDoubleClick` {#usedoubleclick}

Phân biệt nhấp chuột đơn và nhấp đúp (có độ trễ tích hợp để click đơn chỉ kích hoạt sau khi hết khoảng thời gian chờ double-click). Các tùy chọn là `click`, `doubleClick`, `timeout`; hook trả về một hàm xử lý click duy nhất:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Kích hoạt một query theo nhu cầu thay vì ngay khi mount. Truyền vào một hàm query; gọi `query(variables)` để thực thi nó:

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

Trả về `{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }` với các tùy chọn `cacheTime` / `staleTime` / `retry`.

### `useMutation` (của Prism) {#usemutation-prisms}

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

`useMutation` của Prism trả về `{ mutate, mutateAsync, status, isLoading, isSuccess, isError, isIdle, data, error, reset }` và chấp nhận `onMutate`, `onSuccess`, `onError`, `onSettled`, `retry`, và `retryDelay` — hãy thực hiện cập nhật lạc quan (optimistic update) trong `onMutate` và khôi phục lại trong `onError` (không có tùy chọn `optimistic`/`rollback` riêng).

Đối với RPC mutation, hãy ưu tiên `useMutation` từ `@omnitron-dev/netron-react` — nó tích hợp trực tiếp với cache.
Phiên bản của Prism dùng cho các thao tác không phải RPC.

### `usePopoverHover` {#usepopoverhover}

Quản lý trạng thái mở của popover dựa trên thao tác hover. Trả về trigger ref + các hàm xử lý mở/đóng + phần tử neo (không có các gói `triggerProps` / `popoverProps`):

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

Trả về `{ visible, toggle, show, hide, type }` (trạng thái + các hàm hỗ trợ, không phải nút dựng sẵn). Gắn `type` và `toggle` vào adornment của riêng bạn:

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

## SSR & đồng hình {#ssr--isomorphism}

### `useIsomorphicLayoutEffect` {#useisomorphiclayouteffect}

Dùng `useLayoutEffect` trên client và `useEffect` trên server — tránh các cảnh báo SSR:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Sử dụng bất cứ khi nào effect của bạn cần thực thi đồng bộ sau khi render và ứng dụng có dùng SSR.

## Các hook được component sử dụng nội bộ {#hooks-used-internally-by-components}

Các hook này được export nhưng thường được dùng thông qua component tương ứng:

| Hook | Component / phạm vi |
| ---- | --------- |
| `useMenu` | `<Menu>` (từ `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — chỉ quản lý trạng thái mở và chỉ số; component tự quản lý mức thu phóng |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (từ `/core`) |
| `useSettingsStore` | cài đặt / chế độ theme / mật độ hiển thị (từ `/state`) |
| `useLayoutContext` | các layout (từ `/layouts`) |

`useCarousel` cố ý vắng mặt khỏi bảng trên. Nó export trạng thái của carousel — chỉ số, giới hạn, autoplay — cho một slider do bạn tự render, và nó **không** điều khiển `<Carousel>`: component đó tự giữ bản sao trạng thái riêng và không nhận các prop điều khiển, nên mọi thao tác bạn làm với hook đều không thể làm nó dịch chuyển. Chỉ chọn dùng một trong hai.

Chế độ tối (dark mode) được điều khiển thông qua `useSettingsStore` (`mode`, `setMode`, `toggleMode`) — không có hook `useColorMode`. `<ConfirmDialog>` và `<CommandPalette>` chỉ tồn tại ở dạng component (không có hook `use*` đi kèm).

## Các mẫu kết hợp {#composition-patterns}

Các hook kết hợp với nhau một cách tự do:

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

## Các hook được export khác {#also-exported}

Các hook khác được export từ `@omnitron-dev/prism/hooks` được liệt kê bên dưới cùng
chữ ký (signature) của chúng để bạn có thể tra cứu trực tiếp mọi hook đã export.

### Trạng thái (State) {#state}

| Hook | Chữ ký | Chức năng |
| ---- | ------ | --------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Trả về `{ value, onTrue, onFalse, onToggle, setValue }` cho trạng thái đóng/mở |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` hỗ trợ cập nhật từng phần, tương tự như trong class component |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Trạng thái chọn nhiều mục — chọn, bỏ chọn, đảo trạng thái, chọn tất cả |
| `usePrevious` | `<T>(value: T): T \| undefined` | Giá trị từ lần render trước đó |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Trả về `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }`; `state` sẽ đặt lại về `'idle'` sau `resetTimeout` |

### Bộ đếm thời gian và vòng đời {#timers-and-lifecycle}

| Hook | Chữ ký | Chức năng |
| ---- | ------ | --------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Đếm ngược theo một khoảng thời gian; xem thêm `useCountdownDate` / `useCountdownSeconds` ở trên |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout` giữ nguyên bộ đếm khi callback thay đổi, tự dọn dẹp khi unmount và trả về `{ reset, clear, isActive }` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Debounce một giá trị reactive và chỉ phát ra giá trị mới sau `delay` ms không có thay đổi |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Trả về `{ debouncedCallback, cancel, flush }` |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | Trả về một hàm callback đã được throttle (`options`: `{ leading?, trailing? }`) |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval` hoạt động ổn định khi callback thay đổi; **`null` sẽ tạm dừng bộ đếm** thay vì phải gọi hook có điều kiện |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Đăng ký listener và gỡ bỏ khi unmount, với kiểu dữ liệu được suy luận theo tên sự kiện |
| `useIsClient` | `(): UseIsClientReturn` | Trả về `false` trong SSR và lần render đầu tiên, `true` ở các lần sau — dùng để bảo vệ quá trình hydration |
| `useMounted` | `(): { isMounted: () => boolean }` | Trả về callback `{ isMounted }` để kiểm tra trạng thái trước khi hoàn tất tác vụ bất đồng bộ (không phải một giá trị boolean tĩnh) |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect` bỏ qua lần render đầu tiên |

### Bố cục và kích thước {#layout-and-sizing}

| Hook | Chữ ký | Chức năng |
| ---- | ------ | --------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Breakpoint hiện tại dưới dạng một giá trị duy nhất |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Trạng thái của tất cả các breakpoint cùng lúc — dùng khi component cần rẽ nhánh theo nhiều breakpoint |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Tương tự như trên, dưới dạng tập hợp các giá trị boolean để rẽ nhánh |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | Hook media query của MUI |
| `useResponsiveQuery` | `(query: string): boolean` | Trả về giá trị `boolean` thuần thông qua `window.matchMedia(query)` mà không cần MUI theme context |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Khóa thao tác cuộn của thẻ body — thường dùng cho modal |
| `useScrollToTop` | `(options?: { threshold?: number })` | Hàm `scrollToTop` kèm theo trạng thái cho biết nút có nên hiển thị hay không |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Lấy kích thước của nhiều ảnh cùng lúc |

### Con trỏ và bàn phím {#pointer-and-keyboard}

| Hook | Chữ ký | Chức năng |
| ---- | ------ | --------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | Kích hoạt khi người dùng nhấp chuột ra bên ngoài phần tử được trả về (hoặc `providedRef`) |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Quản lý phần tử neo (anchor) và trạng thái đóng/mở cho popover mà không cần component bọc |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Bắt phím Enter, xây dựng trên `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Bắt phím Escape, xây dựng trên `useKeyboardShortcut` |

Các hook được nhắc đến ở những trang khác — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore` — được export từ `/components`,
`/core`, `/layouts` và `/state` thay vì `/hooks`, do đó chúng không có
trong danh sách này.

## Xem thêm {#see-also}

- [Danh mục components](./components.md) — các component đi kèm
  với những hook này
- [Biểu mẫu (Forms)](./forms.md) — các hook sử dụng trong những mẫu biểu mẫu
- [netron-react hooks](../netron/react.md) — các hook chuyên biệt cho RPC
  (hãy dùng các hook đó, không dùng các hook ở đây, để fetch dữ liệu từ Titan backend)
