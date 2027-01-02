---
sidebar_position: 6
id: "vi/frontend/prism/hooks-catalog"
slug: "/vi/docs/frontend/prism/hooks-catalog"
title: "Danh mục hook"
description: "55 React hook được export từ @omnitron-dev/prism/hooks."
locale: "vi"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "deb65e64719e63bb"
---

# Danh mục hook {#hooks-catalog}

`@omnitron-dev/prism/hooks` cung cấp các hook được sử dụng nội bộ bởi các
component và được export ra để dùng trong code của bạn. Tất cả đều hỗ trợ SSR
an toàn thông qua `useIsomorphicLayoutEffect` khi cần thiết.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Trạng thái & dữ liệu {#state--data}

### `useArray<T>` {#usearrayt}

Các thao tác mảng mang tính reactive mà không cần gọi setState thủ công:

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
| `push(item)` | Thêm vào cuối |
| `pushMany(items)` | Thêm nhiều phần tử vào cuối |
| `remove(itemOrPredicate)` | Xóa phần tử đầu tiên khớp giá trị hoặc predicate |
| `removeAt(index)` | Xóa tại chỉ mục |
| `removeWhere(pred)` | Xóa tất cả các phần tử khớp predicate |
| `updateAt(index, item)` | Thay thế tại chỉ mục |
| `updateAtPartial(index, partial)` | Gộp partial tại chỉ mục |
| `updateWhere(pred, update)` | Cập nhật tất cả các phần tử khớp predicate |
| `insertAt(index, item)` | Chèn tại chỉ mục |
| `move(from, to)` | Sắp xếp lại vị trí |
| `swap(a, b)` | Hoán đổi hai chỉ mục |
| `clear()` | Đặt lại về `[]` |
| `reset()` | Đặt lại về giá trị ban đầu |
| `reverse()` / `sort(cmp?)` | Sắp xếp lại tại chỗ |

Cùng với các hàm trợ giúp không làm thay đổi mảng gốc (`filter`, `find`, `findIndex`, `includes`) và
các thuộc tính đọc được tính toán sẵn (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Trạng thái bất đồng bộ an toàn theo vòng đời — xử lý trường hợp unmount trong khi đang fetch.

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
Các tùy chọn: `{ initialData, immediate, onSuccess, onError }`. Nếu unmount
trước khi resolve → trạng thái sẽ không bao giờ cập nhật (không có cảnh báo rò rỉ bộ nhớ). Đối với
biến thể fire-and-forget không theo dõi dữ liệu, hãy xem `useAsyncFn`
(`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect` bỏ qua lần render đầu tiên — hữu ích khi cần "phản ứng với
thay đổi prop nhưng không chạy ở lần mount ban đầu":

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Các bản phản chiếu lưu trữ reactive. Cả hai đều trả về một object (không phải tuple `[value, setValue]`):

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` trả về `{ state, setState, remove, hasValue }` và
vẫn giữ nguyên qua các lần tải lại trong phiên làm việc của tab. `useCookies(key, initialState,
options)` trả về `{ state, setState, setField, resetState }` — nó quản lý
một khóa cookie đơn lẻ, không phải một danh sách. Đi kèm với `useLocalStorage` (được export lại
từ `@omnitron-dev/prism/hooks`), hook này trả về một tuple `[value, setValue, removeValue]`
thay vì một object.

### `useConfigFromQuery` {#useconfigfromquery}

Đồng bộ hóa **cấu hình theme** (preset / mode / primary / direction /
density / contrast) với các tham số truy vấn URL — phục vụ cho các liên kết demo/xem trước
có thể chia sẻ. Đây không phải là một hook quản lý query-state tổng quát theo schema.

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

Nút Back và Forward của trình duyệt sẽ cập nhật `configFromUrl`. Để phản chiếu các chỉnh sửa từ
bảng cài đặt, hãy truyền `{ syncToUrl: true, values: currentSettings }`. Một
liên kết được chia sẻ gửi tới sẽ được ưu tiên khi mount. Các thay đổi vẫn giữ nguyên các tham số
truy vấn khác, URL fragment và trạng thái lịch sử của router.

Các tham số được nhận diện: `preset`, `mode`, `primary` (hex), `dir`, `density`,
`contrast` (đổi tên qua tùy chọn `paramNames`). Đối với query-state định kiểu tùy ý,
hãy tự phân tích `URLSearchParams` hoặc sử dụng router loader.

## Bộ đếm thời gian & vòng đời {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` nhận vào một thực thể `Date` (mặc định
`placeholder: '- -'`), đếm lùi mỗi giây và trả về các chuỗi gồm hai chữ số.
`useCountdownSeconds(n)` là bộ đếm ngược được khởi chạy thủ công (lý tưởng cho bộ đếm
gửi lại OTP) — nó giữ nguyên ở `n` cho đến khi bạn gọi `start()`.

### `useThrottle<T>` {#usethrottlet}

Giới hạn tần suất cập nhật của một giá trị thay đổi nhanh xuống tối đa một lần mỗi `ms` (tham số
thứ 3 tùy chọn `{ leading?: boolean; trailing?: boolean }`, cả hai mặc định là `true`):

```tsx
const throttled = useThrottle(scrollY, 100);
```

Khác với debounce — throttle phát ra giá trị ở đầu chu kỳ (leading edge) và sau đó
tối đa một lần trong mỗi khoảng thời gian.

### `useOnlineStatus` {#useonlinestatus}

`navigator.onLine` dạng reactive. Trả về một object, không phải một giá trị boolean đơn thuần:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Lắng nghe các sự kiện `online` + `offline` (an toàn cho SSR thông qua
`useSyncExternalStore`).

## Bố cục & kích thước {#layout--sizing}

### `useClientRect` {#useclientrect}

Bounding rect + kích thước cuộn. Hook tự cung cấp ref:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Các giá trị mặc định là `0` (không bao giờ là null) và cập nhật khi resize / scroll. Cũng chấp nhận
các tham số tùy chọn `(inputRef?, eventType?)` và trả về `scrollWidth`,
`scrollHeight`, và `update`.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

Được xây dựng trên `useSyncExternalStore` để đảm bảo snapshot SSR/hydration nhất quán
(`initialWidth` mặc định `1200`, `initialHeight` mặc định `800`), được debounce
nội bộ (mặc định `100` ms) để tránh render dồn dập; chấp nhận tùy chọn
`{ breakpoints?, debounce?, initialWidth?, initialHeight? }` và cung cấp
các biến boolean breakpoint tương thích MUI (`isTablet: 600–899px`, `isDesktop: >= 900px`,
`isLargeDesktop: >= 1200px`).

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` trả về vị trí cuộn `x` / `y` (không phải `scrollX` / `scrollY`)
cùng với hướng + các cờ cạnh (edge flags). `useScrollOffsetTop(defaultValue)` trả về
`{ offsetTop, elementRef }` — gắn `elementRef` để theo dõi khoảng cách offset của một phần tử
thay vì dùng một giá trị pixel cố định.

### `useBackToTop` {#usebacktotop}

Trả về trạng thái hiển thị + hàm xử lý cuộn lên đầu trang (`{ isVisible, onBackToTop,
setIsVisible }`). Ngưỡng kích hoạt là tham số theo vị trí — một chuỗi `'NN%'`
(tiến độ cuộn) hoặc một số pixel (khoảng cách tính từ đáy); mặc định
`'90%'`, với tham số thứ 2 tùy chọn là `debounce` (mặc định `false`):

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

## Khả năng hiển thị & tiêu điểm {#visibility--focus}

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

Trả về `{ ref, entry, isIntersecting, disconnect }`. Nền tảng cho
các mẫu lazy-loading.

### `useInfiniteScroll` {#useinfinitescroll}

Nhận vào một hàm fetch theo trang (không phải cấu hình `hasMore`/`onLoadMore`) và
tự quản lý trạng thái phân trang:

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

Hàm fetch trả về `{ items, pageInfo: { hasNextPage, endCursor } }`;
hook sẽ làm phẳng các trang thành `items` (đồng thời trả về `pages`, `error`,
`isLoading`, `isEmpty`, `totalCount`, `refresh`, `reset`, `prependItems`,
`appendItems`, `removeItem`, và `updateItem`) và tự động tải khi `sentinelRef`
giao cắt (intersect). Hãy sử dụng tiết chế — phân trang thông thường thân thiện hơn
cuộn vô hạn đối với hầu hết các ứng dụng.

### `useFocusTrap` {#usefocustrap}

Hook trả về `{ ref, focusFirst, focusLast }` — hãy destructure `ref`.
Tùy chọn kích hoạt là `enabled` (không phải `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Giữ điều hướng phím Tab bên trong vùng chứa (các tùy chọn: `enabled`,
`autoFocus`, `restoreFocus`, `focusableSelector`). Các component modal / drawer /
dialog sử dụng hook này ở bên trong.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Phím tắt là một object mô tả `{ key, ctrl?, shift?, alt?, meta? }`
(mỗi lần gọi một phím tắt), không phải chuỗi `'cmd+k'` hay một mảng:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` khớp với phím Ctrl hoặc Cmd. Đặt `ignoreInputs: true` để tạm tắt
phím tắt khi tiêu điểm đang nằm trong input / textarea / contenteditable
(mặc định tắt); `enabled` bật/tắt hoàn toàn bộ lắng nghe sự kiện.

## Tương tác {#interaction}

### `useDoubleClick` {#usedoubleclick}

Phân biệt nhấp chuột đơn và nhấp chuột đúp (có độ trễ tích hợp để sự kiện nhấp đơn
chỉ kích hoạt sau khoảng thời gian chờ nhấp đúp). Các tùy chọn gồm `click`,
`doubleClick`, `timeout`; hook trả về một trình xử lý nhấp chuột duy nhất:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Kích hoạt truy vấn theo yêu cầu thay vì ngay khi mount. Truyền vào một hàm truy vấn;
gọi `query(variables)` để thực thi nó:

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

Trả về `{ data, error, isLoading, isSuccess, isError, isCalled,
isFetching, isRefetching, query, refetch, reset, setData }` với các tùy chọn bổ sung
`cacheTime` / `staleTime` / `retry`.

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

`useMutation` của Prism trả về `{ mutate, mutateAsync, status, isLoading,
isSuccess, isError, isIdle, data, error, reset }` và chấp nhận `onMutate`,
`onSuccess`, `onError`, `onSettled`, `retry`, và `retryDelay` — thực hiện cập nhật lạc quan
(optimistic updates) trong `onMutate` và khôi phục lại trong `onError` (không có các tùy chọn
`optimistic`/`rollback` riêng biệt).

Đối với các RPC mutation, hãy ưu tiên sử dụng `useMutation` từ
`@omnitron-dev/netron-react` — nó tích hợp sẵn với bộ nhớ đệm (cache).
Phiên bản của Prism dành cho các thao tác không phải RPC.

### `usePopoverHover` {#usepopoverhover}

Quản lý trạng thái mở của popover khi di chuột. Trả về trigger ref + các trình xử lý
mở/đóng + phần tử neo (không có các gói thuộc tính `triggerProps` / `popoverProps`):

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

Trả về `{ visible, toggle, show, hide, type }` (trạng thái + các hàm trợ giúp, không phải một
nút dựng sẵn). Kết nối `type` và `toggle` vào phần trang trí (adornment) của riêng bạn:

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

## SSR & tính đẳng hình {#ssr--isomorphism}

### `useIsomorphicLayoutEffect` {#useisomorphiclayouteffect}

Là `useLayoutEffect` ở phía client; là `useEffect` ở phía server — tránh
các cảnh báo SSR:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Sử dụng bất cứ khi nào effect của bạn cần thực thi đồng bộ sau khi render
và ứng dụng có sử dụng SSR.

## Các hook được dùng nội bộ bởi component {#hooks-used-internally-by-components}

Các hook này được export ra nhưng thường được dùng thông qua
component tương ứng:

| Hook | Component / khu vực |
| ---- | --------- |
| `useMenu` | `<Menu>` (từ `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — chỉ quản lý trạng thái mở và chỉ mục; component tự quản lý mức thu phóng |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (từ `/core`) |
| `useSettingsStore` | cài đặt / chế độ theme / mật độ (từ `/state`) |
| `useLayoutContext` | các bố cục (từ `/layouts`) |

`useCarousel` cố ý không có mặt trong bảng đó. Nó export
trạng thái của carousel — chỉ mục, giới hạn, tự động phát — cho một slider do bạn tự render,
và nó **không** điều khiển `<Carousel>`: component đó tự giữ
bản sao riêng của cùng trạng thái và không nhận prop điều khiển (controlled props), nên mọi thao tác
bạn thực hiện với hook đều không thể dịch chuyển nó. Chỉ sử dụng một trong hai.

Chế độ tối (Dark mode) được điều khiển thông qua `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) — không có hook `useColorMode`. `<ConfirmDialog>` và
`<CommandPalette>` chỉ có dạng component (không có hook `use*` đi kèm).

## Các mẫu kết hợp {#composition-patterns}

Các hook kết hợp tự do với nhau:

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

## Các hook khác được export {#also-exported}

Các hook bổ sung được export từ `@omnitron-dev/prism/hooks` được liệt kê bên dưới cùng chữ ký của chúng để có thể tìm trực tiếp mọi hook được export.

### Trạng thái {#state}

| Hook | Chữ ký | Chức năng |
| ---- | ------ | --------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Trả về `{ value, onTrue, onFalse, onToggle, setValue }` cho trạng thái mở/đóng |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` hỗ trợ cập nhật từng phần, tương tự như trong class component |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Trạng thái chọn nhiều mục — chọn, bỏ chọn, bật/tắt, chọn tất cả |
| `usePrevious` | `<T>(value: T): T \| undefined` | Giá trị từ lần render trước đó |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Trả về `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }`; `state` tự đặt lại về `'idle'` sau `resetTimeout` |

### Bộ định thời và vòng đời {#timers-and-lifecycle}

| Hook | Chữ ký | Chức năng |
| ---- | ------ | --------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Đếm ngược từ một khoảng thời gian; xem thêm `useCountdownDate` / `useCountdownSeconds` ở trên |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout` vẫn hoạt động khi callback thay đổi, tự xóa khi unmount và trả về `{ reset, clear, isActive }` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Debounce một giá trị reactive và chỉ phát ra sau `delay` ms yên tĩnh |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay: 500)` | Trả về `{ debouncedCallback, cancel, flush }` |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | Trả về hàm callback đã được throttle (`options`: `{ leading?, trailing? }`) |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval` vẫn hoạt động khi callback thay đổi; **`null` sẽ tạm dừng** thay vì phải dùng hook có điều kiện |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Thêm listener và gỡ bỏ khi unmount, được định kiểu theo tên sự kiện |
| `useIsClient` | `(): UseIsClientReturn` | Trả về `false` trong lúc SSR và lần render đầu tiên, `true` sau đó — dùng để bảo vệ quá trình hydration |
| `useMounted` | `(): { isMounted: () => boolean }` | Trả về callback `{ isMounted }` để bảo vệ các tác vụ bất đồng bộ hoàn tất (không phải một giá trị boolean thuần) |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect` bỏ qua lần render đầu tiên |

### Bố cục và kích thước {#layout-and-sizing}

| Hook | Chữ ký | Chức năng |
| ---- | ------ | --------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Breakpoint hiện tại dưới dạng một giá trị duy nhất |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Trạng thái của mọi breakpoint cùng lúc — hãy dùng hook này khi component rẽ nhánh theo nhiều breakpoint |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Tương tự, dưới dạng tập hợp các giá trị boolean để rẽ nhánh |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | Hook media query của MUI |
| `useResponsiveQuery` | `(query: string): boolean` | Dựa trên `useSyncExternalStore` (`false` trong lúc SSR), trả về giá trị `boolean` thuần qua `window.matchMedia(query)` mà không cần MUI theme context |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Khóa cuộn trang trên body — thứ mà một modal cần |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` kèm trạng thái cho biết có nên hiển thị nút hay không |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Kích thước của nhiều ảnh cùng lúc |

### Con trỏ và bàn phím {#pointer-and-keyboard}

| Hook | Chữ ký | Chức năng |
| ---- | ------ | --------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | Kích hoạt khi có lượt nhấp bên ngoài phần tử được trả về (hoặc `providedRef`) |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Anchor + trạng thái mở cho một popover, không đi kèm component |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Phím Enter, được xây dựng trên `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Phím Escape, được xây dựng trên `useKeyboardShortcut` |

Các hook được nhắc đến ở các trang khác — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore` — được export từ `/components`,
`/core`, `/layouts` và `/state` thay vì từ `/hooks`, đó là lý do chúng
không có trong danh sách này.

## Xem thêm {#see-also}

- [Danh mục component](./components.md) — các component đi kèm
  với những hook này
- [Biểu mẫu](./forms.md) — các hook được dùng trong các mô hình biểu mẫu
- [Các hook của netron-react](../netron/react.md) — các hook chuyên biệt cho RPC
  (hãy dùng các hook đó, không dùng các hook ở đây, để lấy dữ liệu từ backend Titan)
