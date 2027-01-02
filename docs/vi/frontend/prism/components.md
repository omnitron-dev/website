---
sidebar_position: 2
id: "vi/frontend/prism/components"
slug: "/vi/docs/frontend/prism/components"
title: "Danh mục thành phần"
description: "Tài liệu tham chiếu theo từng thành phần cho các widget trong Prism."
locale: "vi"
canonicalId: "frontend/prism/components"
canonicalSha256: "5b82015ce77cad4e"
---

# Danh mục thành phần {#components-catalog}

Chọn một tác vụ, thử ví dụ và mở **Source code** để kiểm tra mã TypeScript.
Tài liệu tham chiếu vẫn khả dụng khi tắt JavaScript.

| Tác vụ | Đi tới |
| --- | --- |
| Giải thích lỗi hoặc hiển thị tiến trình | [Trạng thái và phản hồi](#status--feedback) |
| Đề xuất tải lại trang mà không mất bản nháp | [Thông báo cập nhật](#update-notices) |
| Trình bày bản ghi | [Hiển thị dữ liệu](#data-display) |
| Di chuyển giữa các màn hình | [Điều hướng](#navigation) |
| Thu thập dữ liệu nhập | [Biểu mẫu](#input--form) |
| Sắp xếp bố cục trang | [Tiện ích bố cục](#layout--utility) hoặc [bố cục trang](./layouts.md) |
| Tạo không gian làm việc tài liệu | [Bố cục tài liệu](#doclayout) hoặc [không gian làm việc nghiên cứu](./research.md) |

Sử dụng [các khối giao diện](./blocks.md) cho các phần màn hình hoàn chỉnh.
Kiểm tra [cách import](#per-component-subpaths) và [hành vi bàn phím](#accessibility--across-the-catalog)
trước khi tích hợp một thành phần.

## Trạng thái & phản hồi {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Ví dụ này bắt đầu ở trạng thái hợp lệ. Chọn **Show validation error** để kiểm tra
`FormAlert`; thông báo này thuộc về ví dụ minh họa.

<PrismExample example="alert" hydrate="visible" locale="vi" />

```tsx
import { Alert, FormAlert } from '@omnitron-dev/prism';

<Alert severity="warning" title="Storage low">
  90% of the bucket quota is in use.
</Alert>

<FormAlert title="Invalid email">
  Please enter a valid email address.
</FormAlert>
```

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | -------- | ------- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Quyết định biểu tượng + màu sắc |
| `title` | `ReactNode` | — | Dòng tiêu đề in đậm ở đầu |
| `onClose` | `() => void` | — | Callback đóng thông báo (chỉ render nút đóng khi `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Độ đậm nhạt trực quan |
| `icon` | `ReactNode \| false` | (tự suy ra) | Ghi đè biểu tượng (hoặc `false` để ẩn) |
| `closable` | `boolean` | `false` | Hiển thị nút đóng (bắt buộc phải bật để `onClose` render nút) |

**`<FormAlert>`** là thành phần chuẩn để hiển thị lỗi biểu mẫu **nội tuyến** (inline)
— toast/snackbar được dành riêng cho các sự kiện nền thoáng qua. Thành phần này mặc định dùng `severity="error"`; hãy truyền thông báo dưới dạng
**children** (không có prop `error`). Khi bật `autoScroll`, thành phần
tôn trọng `prefers-reduced-motion: reduce` (sử dụng `behavior: 'instant'` thay vì
`'smooth'`). Kết hợp với
`react-hook-form`:

```tsx
const { formState, register } = useForm();

<form>
  {formState.errors.root && (
    <FormAlert>{formState.errors.root.message}</FormAlert>
  )}
  <input {...register('email')} />
</form>
```

### Thông báo cập nhật {#update-notices}

Giữ trình soạn thảo luôn được mount khi có bản build mới. Tạo một monitor cho mỗi
ứng dụng và render thông báo của nó phía trên router. Bộ đọc (reader) thuộc về
ứng dụng của bạn. Trong ví dụ này, máy chủ xuất bản `{ "version": "…" }`
tại `/build.json` và HTML chứa thẻ `<meta name="build">` tương ứng.

```tsx
import {
  createUpdateMonitor, UpdateNotice, useUpdateMonitor,
} from '@omnitron-dev/prism/components/alert';

const updates = createUpdateMonitor<void>({
  async read(signal) {
    const loaded = document.querySelector<HTMLMetaElement>('meta[name="build"]')?.content;
    if (!loaded) return null;
    const response = await fetch('/build.json', { signal, cache: 'no-store' });
    if (!response.ok || response.redirected) return null;
    const value = await response.json();
    if (typeof value?.version !== 'string' || !value.version.trim()) return null;
    return { kind: value.version === loaded ? 'current' : 'available', data: undefined };
  },
});

export function BuildBanner() {
  const { kind } = useUpdateMonitor(updates);
  if (kind !== 'available' && kind !== 'load-error') return null;
  return (
    <UpdateNotice kind={kind}
      action={<button type="button" onClick={() => window.location.reload()}>Reload</button>}>
      {kind === 'available' ? 'A new build is available.' : 'A resource could not load.'}
      {' Save your edits before reloading.'}
    </UpdateNotice>
  );
}
```

Bộ đọc ở trên chỉ so sánh các ID bản build. Đối với việc bảo trì, hãy sử dụng một
endpoint trạng thái đáng tin cậy cho phép hoặc kết thúc việc tạm giữ (hold) một cách rõ ràng. Hãy quyết định cách
hiển thị từng trạng thái trước khi bật phản hồi chặn thao tác.

| Snapshot | Người dùng nhìn thấy gì | Khi nào thay đổi |
| --- | --- | --- |
| `current` | Không có thông báo | Cũng là snapshot ban đầu từ máy chủ, trước lần đọc đầu tiên. |
| `scheduled` | Thông báo không chặn thao tác | Tùy chọn `checkAt` tính bằng mili-giây epoch yêu cầu thực hiện một lần đọc khác. Khi chạm mốc này không thể tự động bắt đầu trạng thái tạm giữ. |
| `holding` | Một modal có `title` bắt buộc | Trạng thái đã được xác minh hoặc gọi `updates.hold(data)` sau khi nhận phản hồi từ chối bảo trì đã xác thực. |
| `unconfirmed` | Thông báo chặn vẫn mở | Lần đọc thất bại hoặc mất kết nối trong khi đang tạm giữ. Hãy cung cấp `updates.refresh()`. |
| `available` / `load-error` | Thông báo không chặn kèm hành động bạn cung cấp | Bản build khác hoặc lỗi preload của Vite. Chỉ riêng lỗi tài nguyên không thể chứng minh có bản cập nhật mới. |

`useUpdateMonitor` khởi chạy và giải phóng observer cùng vòng đời component của nó.
Chu kỳ mặc định là 60 giây ở trạng thái bình thường và 5 giây khi đang bị chặn.
Các lần đọc hết thời gian chờ (timeout) sau 5 giây. Tab đang ẩn hoặc ngoại tuyến sẽ ngừng thăm dò (polling) và
kiểm tra lại khi người dùng quay lại. Một lần đọc thất bại đơn lẻ không thể xóa trạng thái tạm giữ. Hãy giữ
biểu mẫu được mount phía sau modal. Phím Escape và thao tác nhấp vào nền (backdrop) không thể đóng
modal này. Monitor không bao giờ tự động tải lại tab hay thử lại thao tác của người dùng.
Để khởi tạo monitor trong một module bootstrap sớm hoặc mã độc lập với máy chủ (server-neutral)
mà không kéo theo React hay MUI, hãy import `createUpdateMonitor` (cùng các kiểu
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
từ `@omnitron-dev/prism/update-monitor` — gói này export chính xác cùng factory
như `@omnitron-dev/prism/components/alert` trong khi giữ `useUpdateMonitor` và
`UpdateNotice` ở điểm vào giao diện người dùng (UI entry).
Xem cách [Console xử lý route thất bại](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` cũng export `<NotificationCenter>`, một
hộp thoại thông báo hỗ trợ truy cập bằng bàn phím được Console và các không gian làm việc
nghiên cứu cộng tác sử dụng. Việc mở hộp thoại không bao giờ tự động đánh dấu các mục là đã đọc;
ứng dụng chủ (host) sẽ cung cấp danh sách đã được phân quyền và phân trang `items: NotificationCenterItem[]`,
`unreadCount`, trạng thái bộ lọc `unreadOnly`, cùng các callback `onOpenItem`, `onMarkRead` và
tùy chọn `onMarkAllRead`.

```tsx
import { NotificationCenter, type NotificationCenterItem } from '@omnitron-dev/prism/components/alert';

export function InboxDialog({ open, onClose, items }: {
  open: boolean;
  onClose: () => void;
  items: NotificationCenterItem[];
}) {
  return (
    <NotificationCenter
      open={open}
      onOpenChange={(next) => { if (!next) onClose(); }}
      unreadCount={items.filter((i) => !i.read).length}
      unreadOnly={false}
      onUnreadOnlyChange={() => {}}
      items={items}
      onOpenItem={() => {}}
      onMarkRead={() => {}}
    />
  );
}
```

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="vi" />

Các thông báo toàn cục thoáng qua. `<PrismProvider>` **không** tự động mount
snackbar host — hãy bọc ứng dụng của bạn bằng `<SnackbarProvider>` (từ
`@omnitron-dev/prism/components/snackbar` hoặc `@omnitron-dev/prism`) trước khi
gọi `useSnackbar()`:

```tsx
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { Button } from '@omnitron-dev/prism/ui';

function CopyButton({ text }: { text: string }) {
  const { show } = useSnackbar();
  return (
    <Button onClick={() => {
      navigator.clipboard.writeText(text);
      show({ message: 'Copied', severity: 'success', duration: 2_000 });
    }}>
      Copy
    </Button>
  );
}

export function CopyPanel({ text }: { text: string }) {
  return (
    <SnackbarProvider defaultDuration={4_000}>
      <CopyButton text={text} />
    </SnackbarProvider>
  );
}
```

| Prop | Kiểu | Mặc định |
| ---- | ---- | -------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` cũng cung cấp các phương thức rút gọn `success` / `error` / `warning` /
`info` / `close`. Cấu hình `defaultDuration`, `defaultPosition`
và `sx` trên `<SnackbarProvider>` (`maxSnackbars` được khai báo trên kiểu props
để đảm bảo tương thích nhưng bị bỏ qua khi chạy: tại một thời điểm chỉ render tối đa một snackbar,
và mỗi lần gọi `show()` sẽ thay thế snackbar hiện tại).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="vi" />

`<ConfirmDialog>` là một controlled component — truyền `open` /
`onClose` / `onConfirm` (không có hook `useConfirmDialog`):

```tsx
import { ConfirmDialog } from '@omnitron-dev/prism';

function DeleteButton({ onDelete }: { onDelete: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button color="error" onClick={() => setOpen(true)}>Delete</Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={onDelete}
        title="Delete project?"
        content="This cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Keep"
        confirmColor="error"
      />
    </>
  );
}
```

`onConfirm` có thể là hàm bất đồng bộ — truyền `loading` để hiển thị spinner
trong khi chờ xử lý. Ở bên trong, `<ConfirmDialog>` bảo vệ cả `onConfirm` lẫn
`onClose` bằng một ref đồng bộ `acting` để các cú nhấp đúp nhanh hoặc callback gọi lồng nhau (re-entrant)
bị bỏ qua trước khi React commit trạng thái vô hiệu hóa, chặn lặp phím `Enter` khi giữ
(`event.repeat`) trên `DialogActions`, và chuyển tiêu điểm (focus) về
`[role="dialog"]` trong `useLayoutEffect` bất cứ khi nào `open && loading` vô hiệu hóa một
nút hành động đang giữ tiêu điểm — hoặc khi `disabled` thu hồi quyền xác nhận trong lúc nút **Confirm**
đang được focus (vẫn giữ tiêu điểm ở nút **Cancel** nếu **Cancel** đang được focus) — nhờ đó tiêu điểm không bao giờ
bị rơi ra `document.body` (giữ phím `Escape` luôn bị giữ trong hộp thoại ngay cả khi
bị từ chối tức thì hoặc quyền thay đổi giữa chừng). Một preset `<DeleteDialog>` cũng được export sẵn. Truyền
`mobileSheet` (mặc định `false`) trên `<ConfirmDialog>` hoặc `<DeleteDialog>` — hoặc
áp dụng helper `mobileDialogSheetSx` được export từ
`@omnitron-dev/prism/components/confirm-dialog` lên một MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` tùy chỉnh — để render dạng bottom sheet
dưới breakpoint `sm` (tối đa `90dvh`, nhận biết vùng an toàn safe-area và `env(keyboard-inset-height)`,
nội dung cuộn được và các nút hành động tự xuống dòng) trong khi giữ nguyên chế độ desktop, `fullScreen`
và `scroll="body"`.

Đối với các phiên duyệt vận hành dài nơi tiêu đề và các nút quyết định phải luôn
hiển thị trong khi cuộn xem bằng chứng, `@omnitron-dev/prism/components/confirm-dialog`
cũng export `<ReviewDialog>`:

```tsx
import { ReviewDialog } from '@omnitron-dev/prism/components/confirm-dialog';
import { Button } from '@omnitron-dev/prism/ui';

export function StopReview({ open, onClose, onConfirm }: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ReviewDialog
      open={open}
      title="Review stop plan"
      onClose={onClose}
      actions={<Button variant="contained" onClick={onConfirm}>Confirm</Button>}
    >
      <p>Inspect retained containers and digest before approving.</p>
    </ReviewDialog>
  );
}
```

Bỏ qua `onClose` trong thời gian phiên duyệt chưa thể đóng một cách an toàn; tiêu điểm sẽ tự quay về
phần tử kích hoạt sau khi thoát thông qua `useOverlayFocusReturn`.

### `<Tooltip>` {#tooltip}

<PrismExample example="tooltip" hydrate="visible" locale="vi" />

```tsx
import { Tooltip } from '@omnitron-dev/prism';

<Tooltip title="Restart this app" placement="top">
  <IconButton onClick={restart}>
    <RefreshIcon />
  </IconButton>
</Tooltip>
```

Tooltip MUI tiêu chuẩn được tích hợp theme của Prism. Bọc xung quanh một
phần tử con duy nhất (không dùng fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="vi" />

Thanh tải toàn khung nhìn (full-viewport) — cách dùng phổ biến là làm fallback cho Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Truyền `portal` để render qua portal, hoặc ghi đè
chỉ báo tiến trình qua `slots.progress` / `slotProps.progress`.
`SplashScreen` (màn hình chờ toàn màn hình có thương hiệu) và `Spinner` (nội tuyến)
cũng được export sẵn.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="vi" />

Phần giữ chỗ (placeholder) có hiệu ứng chuyển động trong khi dữ liệu đang tải.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` bọc thành phần Skeleton của MUI (`variant`: `text` /
`circular` / `rectangular`). Đối với các phần giữ chỗ dạng tổ hợp, hãy sử dụng các thành phần
`<CardSkeleton>` và `<TableSkeleton>` được export riêng.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="vi" />

Thẻ trạng thái trống thân thiện. Sử dụng trên mọi danh sách có khả năng bị trống.

```tsx
import { EmptyContent } from '@omnitron-dev/prism';

{items.length === 0 ? (
  <EmptyContent
    title="No projects yet"
    description="Create your first project to get started."
    action={<Button onClick={onCreate}>Create project</Button>}
    icon={<FolderIcon />}
  />
) : (
  <ItemList items={items} />
)}
```

Cả `illustration` và `icon` đều nhận vào một `ReactNode` (không có
hình minh họa đặt tên sẵn nào tích hợp sẵn). `icon` được render bên trong một
khung bọc hình tròn có màu; `illustration` được render nguyên trạng.
`SearchEmptyContent` và `LoadingEmptyContent` là các biến thể
đặt sẵn (preset).

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="vi" />

`fallback` nhận vào một đối tượng `FallbackProps` duy nhất
(`{ error, errorInfo, parsedStack, resetErrorBoundary }`):

```tsx
import { ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) =>
    <ErrorScreen error={error} onReset={resetErrorBoundary} />}
  onError={(error, errorInfo) => reportToSentry(error, errorInfo)}
  resetKeys={[location.pathname]}
>
  <Outlet />
</ErrorBoundary>
```

Bắt các lỗi render đồng bộ. Không bắt các lỗi bất đồng bộ hoặc lỗi trong
event handler — những lỗi đó đi qua các trình xử lý lỗi toàn cục của window.
Bỏ qua `fallback` để sử dụng màn hình lỗi tích hợp sẵn (kèm chi tiết stack trong chế độ dev).

Đặt một boundary cho route bao quanh outlet và giữ các trình soạn thảo bền vững (persistent editors)
nằm bên ngoài nó. Nếu một giá trị `resetKeys` mới gây ra lỗi, boundary
sẽ hiển thị fallback một lần. Lần thay đổi tiếp theo đối với các key sẽ đặt lại (reset)
fallback đang hiển thị. Điều này giúp tránh việc thử lại route bị lỗi trong
cùng một lần cập nhật.

### `<LinearProgress>` / `<CircularProgress>` / `<ProgressBar>` / `<CountdownRing>` {#linearprogress--circularprogress--progressbar--countdownring}

<PrismExample example="progress" hydrate="visible" locale="vi" />

```tsx
import { LinearProgress, CircularProgress, ProgressBar, CountdownRing }
  from '@omnitron-dev/prism';

<>
  <ProgressBar segments={[{ value: 75, color: 'success' }, { value: 25, color: 'info' }]} />
  <LinearProgress />
  <CircularProgress variant="determinate" value={50} />
  <CountdownRing deadline={expiresAt} totalMs={30_000} />
</>
```

Các biến thể dạng thanh ngang và hình tròn; hỗ trợ chế độ xác định (determinate) và không xác định (indeterminate).
(Không có thành phần `<Progress>` chung nào được export — hãy chọn
thành phần cụ thể.)

`CountdownRing` đếm ngược tới một **mốc thời hạn** (`Date` hoặc chuỗi ISO),
không phải đếm trong một khoảng thời gian: nó vẫn chính xác sau khi remount hoặc khi
tab chạy nền — hai tình huống mà bộ đếm theo khoảng thời gian thường tính sai.
`totalMs` chỉ là mẫu số cho phần tỷ lệ được tô đầy — bỏ qua
nó thì vòng tròn sẽ bắt đầu ở trạng thái đầy. Thành phần sẽ chuyển sang `warningColor` khi xuống dưới
`warningThresholdMs` và chuyển sang `expiredColor` khi quá thời hạn.

## Hiển thị dữ liệu {#data-display}

### `<Card>` {#card}

<PrismExample example="card" hydrate="visible" locale="vi" />

```tsx
import { Card, StatCard } from '@omnitron-dev/prism';

<Card title="Active users" subheader="last 30 days">
  <Typography variant="h3">1,234</Typography>
</Card>

<Card
  variant="outlined"
  title="Project Alpha"
  headerAction={<IconButton><MoreIcon /></IconButton>}
  actions={<Button>Open</Button>}
>
  <Typography variant="body2">Last updated 2 hours ago</Typography>
</Card>

{/* Pre-composed stat tile: */}
<StatCard label="Revenue" value="$48,200" change={12.5} />
```

`StatCard` nhận `label` và `value` (cả hai đều bắt buộc), cùng với
`change` (giá trị phần trăm, được render kèm chiều tăng/giảm), `icon`,
`color`, `subtitle` và `loading`. Nó kế thừa
`Omit<CardProps, 'children'>`, nên `title` là một prop hợp lệ —
được kế thừa từ `Card` — nhưng đó là *tiêu đề thẻ (card header)*, không phải
số liệu thống kê. Một ô được truyền `title` và `total` sẽ render phần tiêu đề cùng một
số liệu trống bên dưới, đó là lý do cặp prop sai này thoạt nhìn không có vẻ
bị lỗi. Trên các container hẹp, `StatCard` sử dụng inline
container query (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
khi có `icon`): cột văn bản tự xuống dòng gọn gàng (`minWidth: 0`,
`overflowWrap: 'anywhere'`), các skeleton tải dữ liệu giới hạn ở `maxWidth: '100%'`, và
phần bọc `icon` trang trí (`aria-hidden="true"`) tự động ẩn khi chiều rộng nhỏ hơn
`10rem`.

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Độ nổi trực quan |
| `title` | `ReactNode` | — | Tiêu đề phần đầu thẻ |
| `subheader` | `ReactNode` | — | Tiêu đề phụ phần đầu thẻ |
| `headerAction` | `ReactNode` | — | Vị trí góc trên bên phải phần đầu thẻ |
| `actions` | `ReactNode` | — | Hàng thao tác ở chân thẻ |
| `disablePadding` | `boolean` | `false` | Bỏ khoảng đệm nội dung |

`Card` kế thừa `Card` của MUI, nên các prop của MUI (`onClick`, `elevation`,
`sx`, …) được truyền thẳng xuống. `CardSection` và `StatCard` cũng được
export. Các thẻ thường được sắp xếp trong một `<Grid>` — bản thân `<Card>`
không xử lý bố cục.

### `<Avatar>` {#avatar}

<PrismExample example="avatar" hydrate="visible" locale="vi" />

```tsx
import { Avatar, CustomAvatarGroup } from '@omnitron-dev/prism';

<Avatar src={user.avatarUrl} name={user.name} size="md" />
<Avatar name="Alice" online />
<CustomAvatarGroup
  max={3}
  avatars={team.map(u => ({ name: u.name, src: u.avatarUrl }))}
/>
```

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | URL ảnh; dự phòng bằng chữ cái đầu |
| `name` | `string` | — | Dùng cho chữ cái đầu + văn bản alt |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Chấm chỉ báo trạng thái |
| `badge` | `ReactNode` | — | Huy hiệu ở góc (ví dụ: số đếm) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Cơ chế dự phòng là **tất định (deterministic)** — cùng một tên luôn tạo ra
cùng màu sắc và chữ cái đầu, giúp người dùng vẫn dễ nhận diện trực quan
ngay cả khi không có ảnh.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="vi" />

`<Badge>` bọc thành phần Badge của MUI (dùng `badgeContent` / `variant="dot"`).
Đối với lớp phủ hiển thị số đếm, helper `<CountBadge>` (với `count` /
`max`) thuận tiện hơn; `<StatusDot>` render một
chấm trạng thái độc lập:

```tsx
import { Badge, CountBadge, StatusDot }
  from '@omnitron-dev/prism';

<Badge badgeContent={5}>
  <NotificationsIcon />
</Badge>

<Badge variant="dot" color="error">
  <Avatar src={src} />
</Badge>

<CountBadge count={150} max={99}>
  <ShoppingCartIcon />
</CountBadge>

<StatusDot status="online" pulse />
```

`max` giới hạn giá trị hiển thị kèm hậu tố `+` (`99+`);
`variant="dot"` hiển thị chấm màu không kèm số.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="vi" />

Thành phần bảng cấp thấp. Với hầu hết bảng trong ứng dụng, hãy ưu tiên
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) hoặc
`<AdminDataTable>` (được re-export từ `components/admin-filters`),
vốn bổ sung thêm lọc, sắp xếp, phân trang và thao tác trên từng hàng.

`<Table>` hoạt động theo cấu hình — truyền vào `columns` + `data` (không phải
cách ghép `<TableRow>` / `<TableCell>` theo kiểu MUI):

```tsx
import { Table } from '@omnitron-dev/prism';

type UserRow = { id: string; name: string; email: string; karma: number };
declare const users: UserRow[];

<Table<UserRow>
  rowKey="id"
  data={users}
  columns={[
    { id: 'name', label: 'Name' },
    { id: 'email', label: 'Email' },
    { id: 'karma', label: 'Karma', align: 'right',
      render: (u) => u.karma },
  ]}
/>
```

Từ Prism 0.4.13, hãy đặt `rowHeader: true` trên cột định danh mỗi bản ghi. Các ô của cột đó trở thành tiêu đề hàng gốc (native row header), giúp trình đọc màn hình xác định được bản ghi khi đang đọc giá trị đo lường ở cột khác.
Thành phần này cũng hỗ trợ các prop `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — render một
`<tbody>` có nhãn cho mỗi nhóm trên trang hiện tại với các hàng `data-group-header` không thể chọn,
được điều hướng phím mũi tên của `TableViewport` bỏ qua và không tính vào
số lượng phân trang trong khi vẫn giữ nguyên chỉ số trang gốc trong các callback của hàng),
và `loading` (xem `TableProps`). Cả `Table` và `AdminDataTable` đều sử dụng
`TableViewport` có giới hạn kích thước, có thể focus bằng bàn phím và hỗ trợ `scrollLabel` có thể bản địa hóa.
Phần phân trang nằm bên ngoài vùng cuộn và tự thích ứng với chiều rộng container
(ẩn bộ chọn số hàng mỗi trang khi bỏ qua `onRowsPerPageChange`,
loại bỏ trùng lặp kích thước trang đang hoạt động, và đặt lại roving
focus của menu phân trang khi mở lại);
`maxHeight` giới hạn chiều cao hiển thị các hàng. Các ô tiêu đề cố định (sticky header) sử dụng bề mặt theme không trong suốt.
Các hàng có `onRowClick` chấp nhận phím `Enter` và `Space` không lặp lại khi chính hàng
đó đang được focus (bỏ qua `event.repeat` khi giữ phím); sự kiện bàn phím từ
các điều khiển tương tác lồng bên trong (bao gồm `[role="combobox"]` và `[role="option"]`)
vẫn giữ nguyên hành vi gốc.

Dùng `TableColumn.minWidth` hoặc `sx` của bảng để các cột dễ đọc.
`AdminDataTable` nhận `minWidth` cho bảng và `ColumnDef.minWidth` cho
từng cột riêng lẻ. Với bảng MUI tự lắp ghép, hãy tái sử dụng trực tiếp cùng một viewport đó:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Giữ phần phân trang bên ngoài `TableViewport`. Thành phần này chỉ cung cấp vùng cuộn, không cung cấp dữ liệu
hàng, sắp xếp hay một cơ chế phân trang thứ hai.

Đối với các phép so sánh số theo cùng thang đo nơi cả người dùng trình đọc màn hình và người đọc
thông thường đều cần giá trị chính xác song song với dấu đánh dấu trực quan, `@omnitron-dev/prism/components/table`
(cũng được re-export từ `@omnitron-dev/prism/components` và gói gốc) export
`ComparisonScale` (cùng với `ComparisonScaleProps` và `ComparisonScaleRow`):

```tsx
import {
  ComparisonScale,
  type ComparisonScaleProps,
  type ComparisonScaleRow,
} from '@omnitron-dev/prism/components/table';

const rows: readonly ComparisonScaleRow[] = [
  { id: 'p50', label: 'Median', value: 42, shape: 'circle' },
  { id: 'p95', label: 'p95', value: 118, shape: 'diamond' },
  { id: 'p99', label: 'p99', value: null, shape: 'triangle' },
];

const scaleProps: ComparisonScaleProps = {
  caption: 'Request latency by percentile',
  min: 0,
  max: 150,
  unit: 'ms',
  rows,
  formatValue: (v) => `${v} ms`,
  missingLabel: 'N/A',
};

<ComparisonScale {...scaleProps} />;
```

`ComparisonScale` render một thẻ `<table>` gốc với các tiêu đề hàng, một dải
dot-plot SVG trang trí (`aria-hidden="true"`), và các giá trị `<bdi>`. Mỗi hàng sử dụng
một trong bốn hình dạng đánh dấu phân biệt (`'circle' | 'square' | 'diamond' | 'triangle'`);
giá trị `0` được render ở điểm bắt đầu của thang đo, `null` render `missingLabel` (mặc định
`'—'`) không có dấu đánh dấu, còn các cận không hợp lệ, ID trùng lặp, hình dạng không được hỗ trợ hoặc
giá trị ngoài phạm vi sẽ ném ra `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (cũng được
re-export từ `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` và `@omnitron-dev/prism`) cung cấp một
bảng quản trị phân trang phía server, hỗ trợ sắp xếp và chọn hàng được xây dựng trên
`TableViewport` với sự tách biệt rõ ràng giữa các trạng thái đọc dữ liệu, đảm bảo các hàng cũ và tổng số chưa hợp lệ
không bao giờ bị lộ qua các lần thay đổi truy vấn hoặc quyền hạn.

| Trạng thái | Props | Hành vi render |
| --- | --- | --- |
| Lần đọc đầu tiên hoặc thay đổi phạm vi | `loading={true}` (được ưu tiên hơn `refreshing`) | Đặt `aria-busy="true"` trên bảng, render một nhãn `role="status"` (`loadingLabel`, mặc định `'Loading data…'`) bên ngoài bảng đang bận, hiển thị các hàng skeleton `aria-hidden`, và ẩn các hàng trước đó, `loadError`, `renderExpanded`, `bulkActions` cùng `TablePagination` (chặn hiển thị tổng số `0–0 of 0` khi chưa có dữ liệu). |
| Đang làm mới cùng trang đã được cấp quyền | `refreshing={true}` với `data` đã xác nhận (`loading={false}`) | Đặt `aria-busy="true"`, thông báo `refreshingLabel` (mặc định `'Refreshing data…'`, xuống dòng gọn gàng trên màn hình hẹp) bên ngoài bảng, giữ nguyên hiển thị các hàng và khoảng hiện tại ở chế độ chỉ đọc, vô hiệu hóa sắp xếp, chọn hàng, điều hướng bàn phím của `TableViewport` và phân trang (đóng ngay mọi menu số hàng mỗi trang mở qua portal thông qua `<TablePagination key={busy ? 'pending' : 'ready'}>`), ẩn `bulkActions` và `loadError` từng phần, đặt `inert` lên `<tbody>`, render các hàng chi tiết mở rộng dưới dạng các phần tử `<TableRow key="detail:...">` ngang hàng phẳng (giúp việc mở rộng, thu gọn hoặc sắp xếp hàng vẫn giữ được các điều khiển đang focus và nội dung chỉnh sửa chưa lưu mà không remount hàng chính), tạm chuyển focus bàn phím từ hàng có khóa, hàng chi tiết có khóa đang mở rộng (`rowKey` hoặc `row.id != null` / `data-keyed`, giữ các hàng tương tác ở `tabIndex={-1}`), điều khiển tiêu đề bị vô hiệu hóa (`<StyledTableHead>`), hoặc thao tác hàng loạt sắp biến mất sang `TableViewport` (`[role="region"]`) — đồng thời nhường việc khôi phục focus cho các hộp thoại qua portal được mở từ thao tác hàng loạt — và khôi phục focus về đúng nút DOM đó sau khi làm mới xong sạch sẽ (hủy khôi phục nếu có thay đổi phân trang/sắp xếp, tương tác người dùng hoặc hàng bị mất), đồng thời chặn sự kiện con trỏ, click, change, submit và kích hoạt bằng bàn phím từ **React portal** bên trong ô hoặc hàng mở rộng (chỉ giữ `Tab` và `Escape` hoạt động để di chuyển focus và đóng). |
| Làm mới khi không có hàng khả dụng | `refreshing={true}` với `data={[]}` | Chỉ render trạng thái `refreshingLabel` và các skeleton `aria-hidden`; ẩn `emptyMessage`, `loadError`, phân trang và `Previous page`. |
| Truy vấn trống đã xác nhận | `data={[]}`, `total={0}`, `!loading && !refreshing`, không có `loadError` | Render `<EmptyIcon />` và `emptyMessage` (`role="status"`), không hiển thị khoảng phân trang và dùng tiêu đề sắp xếp dạng thường không tương tác. |
| Trang sau bị trống | `data={[]}`, `total > 0`, `!loading && !refreshing`, không có `loadError` | Thông báo `paginationLabels.emptyPage` (mặc định `'No rows on this page'`) và render nút `Previous page` (`paginationLabels.previousPage`) có thể focus khi `page > 0` mà không hiển thị khoảng gây hiểu nhầm. |
| Đọc dữ liệu thất bại | `loadError` không rỗng, `!loading && !refreshing` | Khi `data={[]}`: hiển thị `loadErrorLabels.empty` (`'Could not load this data'`) + chi tiết lỗi, ẩn `emptyMessage` và phân trang, đồng thời giữ nút `Previous page` khả dụng khi `page > 0`. Khi `data.length > 0`: render một biểu ngữ cảnh báo (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) phía trên các hàng hiện có. |

`AdminDataTable` không lưu bộ nhớ đệm nội bộ cho các trang trước đó. Hãy truyền `viewportRef`
(`Ref<HTMLDivElement>`) để tham chiếu đến vùng cuộn `TableViewport` bền vững
(không bao gồm phân trang) xuyên suốt các trạng thái tải, làm mới, trống và lỗi —
ví dụ như dùng làm `fallbackFocusRef` của overlay khi hàng vừa mở bị rời khỏi
bảng trong lúc ngăn kéo chi tiết đang mở. Bên trong `TableViewport` có thể cuộn ngang,
các điều khiển `:focus-visible` (`button`, `a[href]`,
`[role="button"]`) có khung hộp hoặc vòng focus bị cắt ở một trong hai mép ngang
sẽ tự cuộn ngang vào vùng nhìn thấy (`behavior: 'instant'`, cho cả LTR và RTL)
mà không cuộn trang hoặc di chuyển focus lần nữa (được bỏ qua trong quá trình khôi phục
focus tự động sau làm mới). Thanh công cụ thao tác hàng loạt sử dụng flex wrap với
`marginInlineEnd: 'auto'` trên bộ đếm đã chọn và `scrollMarginBlock: '6px'`
trên thanh thao tác hàng loạt và các điều khiển phân trang, giúp các thao tác hàng loạt xuống dòng gọn gàng ở
cả LTR và RTL tại độ rộng `320px` và kích thước chữ 200% mà không cắt mất vòng focus; đồng thời
việc bỏ chọn, xóa tất cả hàng hoặc làm mới sẽ đưa focus từ nút thao tác hàng loạt vừa bị gỡ bỏ
trở về `TableViewport` trừ khi focus đã chuyển sang nơi khác. Điều khiển
phân trang ẩn bộ chọn kích thước trang khi bỏ qua `onPageSizeChange`,
loại bỏ trùng lặp `pageSize` đang hoạt động, đặt lại focus menu khi mở lại, đóng các menu
kích thước trang đang mở nếu một lượt đọc dữ liệu làm gián đoạn chúng, tạm chuyển focus phân trang được kích hoạt từ bàn phím
sang `TableViewport` trong khi `busy`/`loading`, và khôi phục focus về
nút phân trang tương ứng ngay khi trang được yêu cầu tải xong (hoặc về nút
**Previous page** của trang trống khi một trang sau trở nên trống). **Chỉ** bật
`refreshing` khi người dùng đã xác thực, quyền hạn, workspace,
bộ lọc, thứ tự sắp xếp và trang không thay đổi. Bất cứ khi nào một trong các yếu tố đó thay đổi, hãy xóa
`data`, `total`, `selectedKeys`, các menu hàng đang mở và `loadError` trước đó, đặt
`loading={true}`, và loại bỏ các phản hồi đến muộn từ những yêu cầu đã bị thay thế.

```tsx
import { useState } from 'react';
import {
  AdminDataTable,
  type ColumnDef,
} from '@omnitron-dev/prism/components/admin-filters/admin-data-table';

interface OrderRow {
  id: string;
  number: string;
  status: string;
}

const columns: ColumnDef<OrderRow>[] = [
  { key: 'number', header: 'Order', sortable: true, render: (row) => row.number },
  { key: 'status', header: 'Status', render: (row) => row.status },
];

export function OrdersTable({
  rows,
  total,
  page,
  isScopeChange,
  isSameQueryRefresh,
  loadError,
  onPageChange,
}: {
  rows: OrderRow[];
  total: number;
  page: number;
  isScopeChange: boolean;
  isSameQueryRefresh: boolean;
  loadError: string | null;
  onPageChange: (nextPage: number) => void;
}) {
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());

  const handlePageChange = (nextPage: number) => {
    setSelectedKeys(new Set());
    onPageChange(nextPage);
  };

  return (
    <AdminDataTable<OrderRow>
      columns={columns}
      data={rows}
      total={total}
      page={page}
      pageSize={25}
      onPageChange={handlePageChange}
      rowKey={(row) => row.id}
      loading={isScopeChange}
      refreshing={isSameQueryRefresh}
      loadingLabel="Loading orders…"
      refreshingLabel="Refreshing orders…"
      emptyMessage="No orders found"
      loadError={loadError}
      loadErrorLabels={{
        empty: 'Could not load orders',
        partial: 'Some orders could not be loaded',
      }}
      paginationLabels={{
        emptyPage: 'No orders on this page',
        previousPage: 'Previous page',
      }}
      selectable
      selectedKeys={selectedKeys}
      onSelectionChange={setSelectedKeys}
    />
  );
}
```

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="vi" />

Lớp bọc ApexCharts với các giá trị mặc định nhận biết theme.

```tsx
import { Chart, useChart } from '@omnitron-dev/prism/components/chart';

function CpuChart({ series }: { series: TimeSeries[] }) {
  const options = useChart({
    chart:   { type: 'area', stacked: true },
    xaxis:   { type: 'datetime' },
    yaxis:   { labels: { formatter: (v) => `${v}%` } },
    legend:  { position: 'top' },
  });

  return <Chart options={options} series={series} type="area" height={320} />;
}
```

`useChart` gộp các tùy chỉnh ghi đè của bạn vào các giá trị mặc định theo theme của Prism (màu sắc, đường lưới, tooltip, phông chữ). Luôn sử dụng hook này thay vì truyền trực tiếp các tùy chọn ApexCharts thô để giữ cho giao diện theme luôn nhất quán.

Điểm nhập độc lập `components/chart` giúp tách biểu đồ ra khỏi barrel component chính của ứng dụng. Thư viện vẽ biểu đồ được tải lười (lazy-load). Chiều cao dạng số sẽ giữ trước không gian của biểu đồ trong lúc đang tải; lớp bọc có thể thu gọn bên trong các vùng làm việc flex/grid. Tooltip và chú giải kế thừa theme đang hoạt động, bao gồm cả các tiền tố biến CSS tùy chỉnh. `prefers-reduced-motion` sẽ vô hiệu hóa hoạt ảnh ngay cả khi bên gọi bật chúng.

Đối với chuỗi thời gian vận hành, hãy sử dụng đường thẳng, đơn vị rõ ràng và nhãn thời gian cục bộ/UTC. `ChartSeries` chấp nhận `Array<number | null>`, `number[][]`, `Array<{ x: string | number; y: number | null }>` và `Array<{ x: string | number; y: [number, number] | null }>` (cho các khoảng `rangeBar` và `rangeArea`, trong khi `number[]` ở cấp cao nhất vẫn giữ dạng số cho biểu đồ pie/donut). Sử dụng `null` (`y: null`) cho các mẫu bị thiếu; không thay thế bằng số 0 hay nối qua các khoảng trống dài. Cung cấp tên hỗ trợ truy cập (`role="img"`, `aria-label`) và một phương án thay thế dạng bảng khi các giá trị chính xác có ý nghĩa quan trọng. Các điều khiển chọn nên là những nút thông thường có thể thao tác bằng bàn phím nằm bên ngoài hình ảnh. `ChartLegends` tự động xuống dòng đối với các nhãn dài.

Các giá trị `type` được hỗ trợ: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (Không có loại `column` — hãy dùng `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="vi" />

Các slide được truyền vào dưới dạng **children** (không phải prop mảng `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | Kiểu | Mặc định |
| ---- | ---- | -------- |
| `children` | `ReactNode` (các slide) | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number` (ms) | `4000` |
| `pauseOnHover` | `boolean` | `true` |
| `loop` | `boolean` | `false` |
| `dots` | `boolean` | `false` |
| `arrows` | `boolean` | `true` |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | `0` |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="vi" />

Điều khiển trạng thái mở/chỉ mục bằng `useLightbox`, sau đó truyền trải `getLightboxProps()` lên `<Lightbox>` (component này nhận một mảng `slides`). Không có prop `controller`:

```tsx
import { Lightbox, useLightbox } from '@omnitron-dev/prism';

function Gallery({ images }: { images: string[] }) {
  const lightbox = useLightbox({ totalSlides: images.length });
  const slides = images.map((src) => ({ src }));
  return (
    <>
      {images.map((src, i) => (
        <img key={src} src={src} onClick={() => lightbox.onOpen(i)} />
      ))}
      <Lightbox slides={slides} {...lightbox.getLightboxProps()} />
    </>
  );
}
```

Điều hướng bằng bàn phím (các phím mũi tên, Esc), điều khiển thu phóng, ảnh thu nhỏ, bộ đếm, các nút tải xuống/chia sẻ tùy chọn.

### Bộ chọn điểm trên bản đồ {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="vi" />

Chọn một điểm trên lớp GeoJSON cục bộ, kéo dịch bản đồ hoặc xóa lựa chọn. Ví dụ chạy với map worker được đóng gói sẵn cùng dữ liệu riêng của nó.

### `<Image>` {#image}

<PrismExample example="image" hydrate="visible" locale="vi" />

```tsx
import { Image } from '@omnitron-dev/prism';

<Image
  src={user.avatarUrl}
  alt={user.name}
  ratio="1/1"
  fallbackSrc="/default-avatar.png"
  placeholder
/>
```

Bổ sung: vùng chứa tỷ lệ khung hình thông qua `ratio` (không gây dịch chuyển bố cục), dự phòng khi lỗi (URL `fallbackSrc` hoặc một ReactNode `fallback`), `overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, được hiển thị ngay cả khi đang dùng `fallback` hoặc khi `src`/`srcSet` rỗng), mặc định tải lười (tắt bằng `disableLazy`), và `placeholder` tùy chọn khi đang tải. (`ratio` là tên prop — không phải `aspectRatio`.) Các cập nhật nguồn ảnh (`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`) sẽ tăng thế hệ kết xuất nội bộ giúp gắn lại thẻ `<img>` bên dưới một cách đồng bộ và bỏ qua các callback `onLoad`/`onError` cũ từ các yêu cầu đã bị thay thế, tránh hiện tượng nhấp nháy pixel cũ khi chuyển đổi nhanh qua lại dạng `A → B → A`.

Đối với các bề mặt tải lên hoặc thay đổi ảnh đại diện hay ảnh bìa có tính tương tác, hãy import `<ImageAction>` (cùng với `Image` và `ImageWithDefault`) từ `@omnitron-dev/prism/components/image`:

```tsx
import { ImageAction } from '@omnitron-dev/prism/components/image';

<ImageAction
  variant="avatar" // 'avatar' | 'banner'
  src={user.avatarUrl}
  alt={user.name}
  label="Change avatar"
  onClick={openAvatarPicker}
/>
```

`ImageAction` bọc `<Image>` trong một `ButtonBase` hỗ trợ truy cập cùng với `CameraIcon` căn giữa (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`, `aria-controls`/`aria-describedby`/`aria-haspopup`); hãy giữ mọi thao tác xóa dưới dạng một nút đồng cấp thay vì lồng các phần tử tương tác vào bên trong nó.

### `<TagCloud>` {#tagcloud}

<PrismExample example="tags" hydrate="visible" locale="vi" />

```tsx
import { TagCloud } from '@omnitron-dev/prism';

<TagCloud
  tags={[
    { id: '1', name: 'react',      slug: 'react',      postCount: 142 },
    { id: '2', name: 'typescript', slug: 'typescript', postCount: 98 },
    { id: '3', name: 'rpc',        slug: 'rpc',        postCount: 31 },
  ]}
  variant="cloud"
  onTagClick={(tag) => navigate(`/search?q=${tag.slug}`)}
/>
```

Mỗi thẻ có dạng `{ id, name, slug, postCount, … }`; đám mây thẻ sẽ điều chỉnh kích thước thẻ tỷ lệ thuận với `postCount`. `variant="list"` hiển thị dưới dạng danh sách xếp hạng thay thế. `onTagClick` nhận toàn bộ đối tượng thẻ.

## Điều hướng {#navigation}

### `<Breadcrumbs>` {#breadcrumbs}

<PrismExample example="breadcrumbs" hydrate="visible" locale="vi" />

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism';

<Breadcrumbs
  heading="Alpha"
  links={[
    { name: 'Home',     href: '/' },
    { name: 'Projects', href: '/projects' },
    { name: 'Alpha' },               // current page — no href
  ]}
/>
```

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | -------- | ------- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Chuỗi đường dẫn breadcrumb |
| `heading` | `string` | — | Tiêu đề trang phía trên các breadcrumb |
| `activeLast` | `boolean` | `false` | Giữ mục breadcrumb cuối cùng có thể nhấp được |
| `backHref` | `string` | — | Hiển thị mũi tên quay lại trước tiêu đề |
| `action` | `ReactNode` | — | Vị trí hành động bên phải |
| `linkComponent` | `ElementType` | — | `Link` của router cho điều hướng phía client |

Truyền `linkComponent` (ví dụ `Link` của react-router) để giữ các liên kết breadcrumb ở phía client. Hãy gán đích đến thực cho các mục cấp cha và để trang hiện tại không có `href`. Trang hiện tại được công bố bằng `aria-current="page"`. Nút quay lại, breadcrumb và các liên kết tràn được thu gọn đều đảm bảo kích thước vùng tương tác tối thiểu `24 × 24` px. Trang này bao gồm phần hiệu chỉnh của Prism giúp cả hai cấp độ luôn dễ đọc trong theme đang hoạt động trước khi hydrate.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="vi" />

Menu thả xuống. Kết hợp với `<IconButton>` hoặc bất kỳ phần tử kích hoạt nào:

`<Menu>` hoạt động theo cấu hình — truyền `items` (kiểu `MenuItemDef[]`) và điều khiển trạng thái mở/neo bằng hook `useMenu`. Không có các component con `<MenuItem>` / `<MenuDivider>`:

```tsx
import { Menu, useMenu } from '@omnitron-dev/prism';

function UserMenu() {
  const menu = useMenu();
  return (
    <>
      <IconButton onClick={menu.handleOpen}><MoreIcon /></IconButton>
      <Menu
        {...menu.menuProps}
        items={[
          { key: 'profile',  label: 'Profile',  icon: <ProfileIcon />,  onClick: () => navigate('/me') },
          { key: 'settings', label: 'Settings', icon: <SettingsIcon />, onClick: () => navigate('/settings') },
          { type: 'divider', key: 'd1' },
          { key: 'signout',  label: 'Sign out', icon: <LogoutIcon />,   danger: true, onClick: signOut },
        ]}
      />
    </>
  );
}
```

Cấu trúc mục: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`. Một biến thể `<ContextMenu>` cũng được export cho menu chuột phải.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="vi" />

Menu thả xuống nhiều cột dành cho các trang có cấu trúc điều hướng sâu. Component này hoạt động theo cấu hình — truyền vào một mảng `data` (không có component con `<MegaMenuColumn>`). Sử dụng `MegaMenu` (tự động), hoặc các biến thể tường minh `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

```tsx
import { MegaMenu } from '@omnitron-dev/prism';

<MegaMenu
  data={[
    {
      title: 'Products',
      path:  '/products',
      children: [
        { subheader: 'Backend',  items: [
          { title: 'Titan',   path: '/titan' },
          { title: 'Modules', path: '/modules' },
        ]},
        { subheader: 'Frontend', items: [
          { title: 'Prism',        path: '/prism' },
          { title: 'netron-react', path: '/netron-react' },
        ]},
      ],
    },
  ]}
/>
```

### `<NavCard>` / `<NavCardGrid>` {#navcard--navcardgrid}

<PrismExample example="nav-card" hydrate="visible" locale="vi" />

Các thẻ gọn nhẹ cho trang điều hướng trung tâm. `<NavCard>` điều hướng thông qua `to` + `linkComponent` (không phải `href`); `icon` là một `ReactNode`. `<NavCardGrid>` tự động xuống dòng dựa trên `minTileWidth` (không phải số lượng `columns` cố định):

```tsx
import { Link as RouterLink } from 'react-router-dom';

<NavCardGrid minTileWidth={260} gap={3}>
  <NavCard title="Apps"     to="/apps"     linkComponent={RouterLink} icon={<BoxIcon />}  description="Manage applications" />
  <NavCard title="Infra"    to="/infra"    linkComponent={RouterLink} icon={<GridIcon />} description="Containers + services" />
  <NavCard title="Settings" to="/settings" linkComponent={RouterLink} icon={<CogIcon />}  description="Per-user preferences" />
</NavCardGrid>
```

### `<NavSection>` {#navsection}

<PrismExample example="nav-section" hydrate="visible" locale="vi" />

Trình dựng điều hướng thanh bên. `<DashboardLayout>` sử dụng component này ở bên trong; bạn cũng có thể dùng nó độc lập:

Được điều khiển bởi prop `data` — một mảng các phần, mỗi phần có `subheader` tùy chọn và một mảng `items` (trạng thái đang hoạt động được suy ra tự động từ router):

```tsx
import { MenuIcon, FilterIcon } from '@omnitron-dev/prism/icons';

<NavSection
  data={[
    {
      subheader: 'Main',
      items: [
        { title: 'Dashboard', path: '/', icon: <MenuIcon /> },
        {
          title: 'Settings',
          path:  '/settings',
          icon:  <FilterIcon />,
          children: [
            { title: 'Profile',  path: '/settings/profile' },
            { title: 'Security', path: '/settings/security' },
          ],
        },
      ],
    },
  ]}
/>
```

Truyền trực tiếp các phần tử icon React, hoặc truyền các khóa chuỗi của icon cùng với bảng ánh xạ `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (nếu không có `render.navIcon`, các khóa chuỗi sẽ hiển thị dưới dạng văn bản thuần).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` là các biến thể bố cục tường minh.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="vi" />

Thanh tải ở đầu trang — hiển thị trong quá trình chuyển đổi route. Truyền vào `pathname` hiện tại (và tùy chọn `search`) từ router; thanh sẽ hoàn tất khi các giá trị này thay đổi:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (mặc định 100ms) tránh hiện tượng nhấp nháy khi chuyển đổi nhanh.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="vi" />

`<Stepper>` hoạt động theo cấu hình — truyền vào một mảng `steps` (không có component `<Step>` riêng lẻ):

```tsx
import { Stepper } from '@omnitron-dev/prism';

const [activeStep, setActiveStep] = useState(0);

<Stepper
  activeStep={activeStep}
  steps={[
    { label: 'Account', description: 'Email + password' },
    { label: 'Profile', description: 'Name + avatar' },
    { label: 'Plan',    description: 'Choose a tier' },
    { label: 'Confirm', description: 'Review & finish', optional: true },
  ]}
/>
```

Mặc định nằm ngang; truyền `orientation="vertical"` cho stepper đặt bên cạnh. `StepperActions` + `useStepper` đảm nhiệm việc kết nối các thao tác tiếp theo/quay lại/đặt lại.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="vi" />

Không có component `<Tab>` riêng lẻ. Bạn có thể truyền một mảng `tabs` gồm `{ value, label, content }`, hoặc kết hợp các component con `<TabPanel>` — `<Tabs>` sẽ dựng dải tab từ `value` / `label` của từng panel và kết xuất panel đang hoạt động. `onChange` nhận trực tiếp giá trị mới.

```tsx
import { Tabs, TabPanel } from '@omnitron-dev/prism';

const configuredTabs = <Tabs
  defaultValue="overview"
  onChange={(value) => console.log(value)}
  tabs={[
    { value: 'overview', label: 'Overview', content: <Overview /> },
    { value: 'logs',     label: 'Logs',     content: <Logs /> },
    { value: 'metrics',  label: 'Metrics',  content: <Metrics /> },
  ]}
/>

const composedTabs = <Tabs defaultValue="overview">
  <TabPanel value="overview" label="Overview"><Overview /></TabPanel>
  <TabPanel value="logs"     label="Logs"><Logs /></TabPanel>
  <TabPanel value="metrics"  label="Metrics"><Metrics /></TabPanel>
</Tabs>
```

Hook `useTabs` quản lý trạng thái giá trị đang hoạt động giúp bạn khi cần dùng bên ngoài component. Các phần ghi đè theme `MuiTab` của Prism áp dụng đường viền focus bàn phím lùi vào trong (`outlineOffset: -4`) trên `:focus-visible` / `.Mui-focusVisible` để vòng focus không bị cắt ở cả hai mép bên trong dải tab có thể cuộn (`.MuiTabs-scroller`) mà không làm thay đổi vùng chạm.

Tab không kiểm soát (uncontrolled) sẽ chọn một mục đang được bật. Nếu mọi mục đều bị vô hiệu hóa, sẽ không có panel nào hoạt động. Tab có kiểm soát (controlled) có `value` bị thiếu hoặc bị vô hiệu hóa cũng khiến tất cả các panel nội tuyến ở trạng thái không hoạt động. Đối với bản xem trước chỉ đọc hoặc khung nhìn đang chờ hydrate, hãy giữ lựa chọn trong trạng thái `value` và `onChange` được kiểm soát trong khi kết xuất nội dung ban đầu bên ngoài dải tab đang bị vô hiệu hóa (hoặc thông qua một `panelId` bên ngoài); khi bật lại các tab, lựa chọn đó sẽ được kích hoạt. Truyền `panelId` trên một `TabItem` để liên kết tab với một panel bên ngoài khi lược bỏ `content`, và đặt `compactBelow` (`Breakpoint | number`) để đo vùng chứa flex của dải tab (không tính `action`) qua `ResizeObserver` và chuyển sang `NativeSelect` khi nhỏ hơn ngưỡng — chuyển focus gọn gàng khi đổi chế độ, giữ nguyên lựa chọn mà không kích hoạt `onChange`, đồng thời đổi role của panel thành `role="region"` (các tab có thể đóng vẫn giữ dạng tab ở mọi chiều rộng).

Đối với từng tab có thể đóng riêng lẻ, hãy đặt `closable: true` trên mỗi mục và cung cấp `onClose(value)`. Biểu tượng đóng là một phần của tab đó, và phím **Delete** sẽ yêu cầu đóng khi tab đang giữ focus. Nhấp vào nút đóng sẽ không chọn một tab đang không hoạt động. `closeDisabled` tạm ngừng việc đóng trong khi vẫn cho phép chọn; `closeLabel` cung cấp tên hỗ trợ truy cập đã được bản địa hóa. Các tùy chọn tương tự cũng hoạt động trên các component con `TabPanel`. Việc đóng chỉ là một yêu cầu: bên gọi chịu trách nhiệm xác nhận và xóa bỏ, cũng như cập nhật lựa chọn ở chế độ có kiểm soát. Focus sẽ di chuyển sang tab khả dụng tiếp theo sau khi xóa, hoặc tab liền trước khi đóng tab cuối cùng — chỉ khi focus vẫn đang nằm trên tab sắp đóng hoặc `document.body`. Việc di chuyển focus đi nơi khác (hoặc hủy thao tác đóng bị trì hoãn) sẽ hủy khôi phục focus tab đang chờ để một lần xóa sau đó không bao giờ cướp mất focus. Khi tất cả các tab đều bị xóa, bên gọi nên chuyển focus sang điều khiển tạo mới hoặc một hành động tiếp theo hợp lý khác. Mặc định các tab vẫn không thể đóng.

```tsx
import { Tabs } from '@omnitron-dev/prism/components/tabs';

<Tabs
  value={activeId}
  onChange={setActiveId}
  onClose={setPendingCloseId}
  tabs={sessions.map(session => ({
    value: session.id,
    label: session.label,
    closable: true,
    closeDisabled: saving,
    closeLabel: `Close ${session.label}`,
  }))}
  variant="scrollable"
  aria-label="Sessions"
/>
```

### `<ScrollSpy>` / `<ScrollSpyProvider>` {#scrollspy--scrollspyprovider}

<PrismExample example="scroll-spy" hydrate="visible" locale="vi" />

Bọc nội dung trong `<ScrollSpyProvider>`, đánh dấu từng vùng cần theo dõi bằng `<ScrollSpySection id="…">`, và đọc phần đang nằm trong khung nhìn từ hook `useScrollSpy()` (`activeId`) để điều khiển thanh điều hướng của riêng bạn. Không có widget điều hướng tích hợp sẵn `<ScrollSpy items={…}>`:

```tsx
import { ScrollSpyProvider, ScrollSpySection, useScrollSpy }
  from '@omnitron-dev/prism';

function Toc() {
  const { activeId } = useScrollSpy();
  return (
    <aside>
      {['intro', 'setup', 'api'].map((id) => (
        <a key={id} href={`#${id}`} aria-current={activeId === id}>{id}</a>
      ))}
    </aside>
  );
}

<ScrollSpyProvider>
  <article>
    <ScrollSpySection id="intro">…</ScrollSpySection>
    <ScrollSpySection id="setup">…</ScrollSpySection>
    <ScrollSpySection id="api">…</ScrollSpySection>
  </article>
  <Toc />
</ScrollSpyProvider>
```

Theo dõi phần nào đang nằm trong khung nhìn thông qua `activeId`. Được sử dụng bởi các trang tài liệu.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="vi" />

Cuộn cửa sổ trở về đầu trang mỗi khi route thay đổi — truyền vào `pathname` hiện tại từ router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Component này đặt lại vị trí cuộn khi điều hướng — nó không phải là nút nổi "cuộn lên đầu trang". Cho nhu cầu đó, hãy xem hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="vi" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Tạo kiểu thanh cuộn gốc nhất quán trên nhiều trình duyệt. Với con trỏ chính xác (fine pointer), thanh kéo sẽ trong suốt khi nhàn rỗi và hiện lên khi di chuột vào vùng chứa hoặc khi có focus bàn phím bên trong. Việc hiển thị không làm thay đổi kích thước vùng cuộn (scrollport). Thao tác chạm và chế độ forced-colors vẫn giữ các điều khiển gốc dễ nhận biết.

`autoHide` mặc định là `true`; đặt `autoHide={false}` để thanh kéo luôn hiển thị. `hideScrollbar` vẫn ẩn thanh cuộn một cách tường minh trong khi vẫn giữ khả năng cuộn. CSS nền tảng dùng chung mang lại hành vi tương tự cho các vùng tràn nội dung lồng nhau.

## Nhập liệu & biểu mẫu {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="vi" />

`Field` là một **namespace** gồm các input tích hợp react-hook-form —
bạn sử dụng `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, v.v.,
chứ không phải một phần tử `<Field>` đa hình duy nhất. Mỗi field đọc từ
`FormProvider` của react-hook-form bao quanh theo `name`:

```tsx
import { Field } from '@omnitron-dev/prism';
import { useForm, FormProvider } from 'react-hook-form';

const methods = useForm();

<FormProvider {...methods}>
  <Field.Text   name="email"    label="Email"    type="email" />
  <Field.Text   name="password" label="Password" type="password" />
  <Field.Text   name="bio"      label="Bio"      multiline rows={4} />
  <Field.Select name="role"     label="Role" options={[
    { value: 'viewer', label: 'Viewer' },
    { value: 'admin',  label: 'Admin' },
  ]} />
</FormProvider>
```

Các thành viên khả dụng bao gồm `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor`, và nhiều thành phần khác.

Mỗi text field kế thừa các prop của `TextField` từ MUI cùng với:

| Prop | Kiểu | Ghi chú |
| ---- | ---- | ------- |
| `name` | `string` | Ánh xạ tới field của react-hook-form (bắt buộc) |
| `rules` | `RegisterOptions` | Quy tắc kiểm tra hợp lệ của react-hook-form cho từng field |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Kế thừa từ MUI `TextField` |

Khi bạn bọc biểu mẫu trong [`<SchemaProvider>`](./forms.md), các thông báo
lỗi từ schema Zod sẽ tự động truyền vào các field (có hỗ trợ i18n); `rules`
sẽ ghi đè theo từng field.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="vi" />

Một chip trạng thái/danh mục nhỏ gọn (không phải thẻ `<label>` của HTML form). Dùng
`color` + `variant` cho các pill trạng thái; `StatusLabel` và
`BooleanLabel` là các preset có sẵn:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Entry point tách riêng là `@omnitron-dev/prism/components/label`. Các variant gồm
`soft` (mặc định), `filled`, `outlined` và `inverted`. Các nhãn `soft` có màu
đo độ tương phản trên nền bán trong suốt được hòa trộn đè lên bề mặt `paper` của theme,
thay vì chỉ dựa trên màu `paper` đơn thuần. Chúng chọn tông màu có độ tương phản ít nhất
4.5:1 cho văn bản kích thước nhỏ, sử dụng dải sắc độ mở rộng của Prism khi
cần thiết. Điều này cũng xử lý các preset có vai trò sắc độ đảo ngược ở chế độ tối. Các nhãn `inverted`
dùng bề mặt màu trắng của chúng để làm mốc so sánh.

Màu sắc vẫn gắn với các biến CSS và tiền tố tùy chỉnh của theme. Các bảng màu MUI thuần
không có tông màu phù hợp, hoặc màu thương hiệu chỉ có thể phân giải bởi
trình duyệt, sẽ dự phòng về màu chữ ngữ nghĩa. `sx` có thể ghi đè cách trình bày;
khi thay đổi màu bề mặt hoặc màu chữ, hãy kiểm tra độ tương phản kết quả. Luôn giữ
trạng thái dạng văn bản đi kèm với màu sắc và sử dụng cỡ chữ dễ đọc bên trong các hình trực quan hóa được thu phóng.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="vi" />

Ô nhập tìm kiếm có debounce kèm nút xóa:

```tsx
import { SearchInput } from '@omnitron-dev/prism/components/search-input';

<SearchInput
  value={query}
  onChange={(v) => setQuery(v)}
  debounce={300}
  placeholder="Search projects…"
  aria-label="Search projects"
/>
```

Khi `debounce > 0`, `onChange` sẽ kích hoạt sau bấy nhiêu ms kể từ khi
người dùng ngừng gõ (nhận vào chuỗi thô) — giúp bạn không cần tự nối
`useDebounce` ở từng nơi gọi. Nút xóa được tích hợp sẵn. `aria-label` đặt tên cho ô nhập độc lập với placeholder của nó;
`clearTooltip` đặt tên cho nút xóa.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="vi" />

`<DateRangePicker>` là một hộp thoại được điều khiển bởi hook
`useDateRangePicker` — truyền rải giá trị trả về của hook vào component này
(các giá trị ngày là đối tượng Day.js):

```tsx
import { DateRangePicker, useDateRangePicker }
  from '@omnitron-dev/prism';

function Filter() {
  const range = useDateRangePicker();
  return (
    <>
      <Button onClick={range.onOpen}>{range.label || 'Pick dates'}</Button>
      <DateRangePicker {...range} variant="calendar" />
    </>
  );
}
```

`variant` là `'input'` (mặc định) hoặc `'calendar'`; truyền
`translations` để bản địa hóa hộp thoại (bao gồm `loading`, `loadError` và
`retry` cho gói `@mui/x-date-pickers` tải theo nhu cầu khi
hộp thoại mở lần đầu — phím Escape và nút Cancel vẫn hoạt động trong lúc đang tải, Apply đợi
cho đến khi các field tải xong và kiểm tra hợp lệ, và khi tải thất bại sẽ hiển thị banner `role="alert"`
kèm nút điều khiển Retry). `<DateRangeInput>` (biểu mẫu nội tuyến hai trường, mở hộp thoại khi nhấn Enter hoặc Space và đồng bộ các cập nhật
`startDate`/`endDate` từ bên ngoài ngay cả trong lúc đang tải) cũng được export.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="vi" />

Dành cho các input kiểu "bao lâu" (TTL, timeout). Giá trị là khoảng thời gian
**tính bằng giây** (`null` = vĩnh viễn/không xác định):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` nhận giá trị `number | null` (giây). Số lượng tùy chỉnh yêu cầu một số nguyên
trong khoảng `1..9999` (`/^\d+$/`); giá trị nháp trống, bằng 0, âm, thập phân, ký hiệu khoa học hoặc
nằm ngoài phạm vi vẫn giữ trạng thái không hợp lệ mà không phát `onChange` — việc blur khỏi ô
hay đổi đơn vị thời gian đều không làm hồi sinh một giá trị hợp lệ cũ. Các bản nháp không hợp lệ hiển thị một
thông báo `role="alert"` hữu hình được liên kết qua `aria-describedby`, thiết lập tính hợp lệ ràng buộc gốc
qua `setCustomValidity` (chặn gửi biểu mẫu khi nhấn `Enter`), và thông báo cho `onValidityChange?: (valid: boolean) => void` một cách đồng bộ
để các form và hộp thoại cha có thể vô hiệu hóa nút xác nhận khi giá trị là `false`. Các cập nhật phản hồi lại
từ component cha giữ cho chế độ tùy chỉnh vẫn sửa được ngay cả khi số giây khớp với một preset,
trong khi một thay đổi `value` từ bên ngoài sẽ thay thế bản nháp mà không làm tròn
các giá trị không biểu diễn được (ví dụ: `1.5` giờ hiển thị là `1.5` và báo cáo
`onValidityChange(false)` cho đến khi được sửa hoặc thay thế bằng một preset).

Bộ chọn đơn vị sử dụng `Select` đặt lại tiêu điểm của Prism (nhờ đó khi hủy bằng
`Escape` và mở lại sẽ đặt lại roving focus về tùy chọn đang chọn) với kích thước
`min(...)` đáp ứng và `whiteSpace: 'normal'` / `overflowWrap: 'anywhere'` để
nhãn đơn vị đã dịch dài và thông báo kiểm tra hợp lệ `role="alert"` xuống dòng gọn gàng
ở độ rộng `320px` và kích thước chữ 200% mà không tràn ngang. Nhóm preset
mang thuộc tính `aria-label={labels?.title ?? 'Duration'}`, và việc xuống dòng flex dựa trên `rem`
giúp các nút điều khiển không bị cắt xén. Truyền `labels`
(`DurationPickerLabels`) để bản địa hóa tiêu đề preset (`presets`), các chuỗi đơn vị tùy chỉnh
(`hours`, `days`, `weeks`, `months`), tên truy cập của trường
(`amount`, `unit`), và thông báo kiểm tra hợp lệ (`invalidAmount`, mặc định
`'Enter a whole number from 1 to 9999.'`).

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="vi" />

Dropdown chọn quốc gia theo chuẩn ISO 3166 kèm quốc kỳ + tìm kiếm. Component này
**không kèm tài nguyên tĩnh (asset-free)** — bên sử dụng tự cung cấp danh sách `options` (và
tùy chọn hàm phân giải `getFlagSrc`); Prism không đóng gói dữ liệu quốc gia nào:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Giá trị / thay đổi là mã ISO 3166-1 alpha-2 viết thường (truyền `null` để xóa,
và tùy chọn `worldwideValue` / `worldwideLabel` cho tùy chọn toàn cầu). Bên trong
bộ chọn, mỗi tên quốc gia được trình đọc màn hình đọc **một lần** từ giá trị trường và
văn bản tùy chọn hiển thị (các phần tử bọc cờ và quả địa cầu mang `aria-hidden="true"` với
`alt=""`), nhãn tùy chọn xuống dòng gọn gàng (`overflowWrap: 'anywhere'`) ở độ rộng `320px`
và kích thước chữ 200%, và chú thích mã ISO dùng độ tương phản `text.secondary`.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="vi" />

Trình soạn thảo văn bản đa định dạng dựa trên TipTap và trình kết xuất chỉ đọc. Prop
`toolbar` nhận một **preset** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) hoặc một cấu hình
`{ items: [...] }` tường minh — không phải một mảng trần:

```tsx
import { Editor } from '@omnitron-dev/prism/components/editor';
import { TipTapRenderer } from '@omnitron-dev/prism';

// Edit mode (onChange receives a string — JSON by default, or HTML
// when format="html"):
<Editor
  value={content}
  onChange={setContent}
  format="json"
  toolbar={{ items: ['bold', 'italic', 'link', 'heading', 'bulletList', 'code'] }}
/>

// Read mode (e.g., displaying a saved post):
<TipTapRenderer content={post.content} />
```

Các thay đổi được truyền đồng bộ ngay trên transaction của trình soạn thảo; hãy debounce việc lưu trữ hoặc xem trước tốn kém ở phía host, không phải trên bản nháp gốc.
Các mục thanh công cụ bị vô hiệu hóa chuyển tiếp `disabled` trực tiếp tới `ButtonBase` để
các lệnh không khả dụng được bỏ qua khi điều hướng bằng phím Tab và không thể kích hoạt;
`useToolbarState` đánh giá `canUndo` và `canRedo` độc lập nhau để một ngăn xếp undo rỗng
không bao giờ vô hiệu hóa redo.

Để có kích thước bundle nhỏ hơn khi một route không cần tô sáng cú pháp hoặc chỉnh sửa:

- Import `Editor` từ `@omnitron-dev/prism/components/editor/plain` để có
  cùng các preset thanh công cụ và các khối mã thuần chỉnh sửa được (vẫn giữ thuộc tính ngôn ngữ của khối mã) mà không đóng gói các grammar của lowlight hay bộ chọn ngôn ngữ.
- Import `TipTapRenderer` và `registerTipTapNode` từ
  `@omnitron-dev/prism/components/tiptap-renderer` để hiển thị chỉ đọc
  mà không kéo theo các dependency của trình soạn thảo.

Định dạng lưu trữ là tài liệu JSON của TipTap — di động giữa
chế độ sửa/xem, lập chỉ mục được cho tìm kiếm toàn văn, an toàn hơn HTML thô.
(Tên export của trình kết xuất là `TipTapRenderer` — lưu ý chữ T viết hoa.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="vi" />

Sử dụng entry point chuyên biệt để hiển thị tài liệu TipTap đã lưu, Markdown hoặc HTML. Import stylesheet một lần ở entry của ứng dụng nếu nội dung có chứa mã nguồn được tô sáng cú pháp. Trình kết xuất tự chọn định dạng từ nội dung mà nó nhận được.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Các prop: `content`, `compact`, `className`, `sx`,
`markdownComponents`, và `routerLinkComponent` (truyền vào một
`Link` nhận biết router để giữ các liên kết nội bộ ở phía client).

Khi kết xuất Markdown và HTML đã làm sạch mà không cần grammar tô sáng cú pháp,
hãy import `MarkdownView` (cùng `MarkdownProps`) từ
`@omnitron-dev/prism/components/markdown-view` — component này chạy `rehypeRaw` →
`rehypeSanitize` → các `rehypePlugins` tùy chỉnh và hỗ trợ `embeddedMedia="text"`
cũng như tùy chọn `math` (tải lười KaTeX cùng với
`@omnitron-dev/prism/components/research/styles.css` cho `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` và các khối fenced `math`/`latex`/`tex` trong khi vẫn bảo vệ
các giá trị tiền tệ như `\$5` và sao chép mã TeX sạch khi chép vào clipboard)
nhưng bỏ qua `rehype-highlight` (`Markdown` trong `content-renderer` bọc
`MarkdownView` kèm tính năng tô sáng cú pháp và dùng chung prop `math` đó).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="vi" />

Bảng lệnh kiểu `Cmd+K`. Component tự quản lý trạng thái mở thông qua
`triggerKey` (mặc định `'k'` + phím meta của nền tảng) — chỉ cần truyền
`actions`:

```tsx
import { CommandPalette }
  from '@omnitron-dev/prism';

function App() {
  return (
    <>
      <Outlet />
      <CommandPalette
        actions={[
          { id: 'new-project', title: 'New project', icon: <PlusIcon />,   onSelect: () => navigate('/projects/new') },
          { id: 'sign-out',    title: 'Sign out',    icon: <LogoutIcon />, onSelect: signOut },
        ]}
      />
    </>
  );
}
```

Mỗi action có dạng `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`. Khớp mờ (fuzzy-match) theo title + keywords; điều hướng bằng phím mũi tên + Enter; Esc để đóng. Truyền `open` / `onOpenChange` cho
chế độ có kiểm soát (controlled mode).

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="vi" />

Thanh công cụ lọc phía trên các bảng quản trị — hỗ trợ các loại bộ lọc `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Trạng thái được tập trung hóa: khai báo `filters` (một mảng
`FilterConfig[]`), giữ một đối tượng `values` duy nhất, và cập nhật thông qua
một hàm `onChange` duy nhất:

```tsx
import { FilterToolbar } from '@omnitron-dev/prism';

const [values, setValues] = useState({});

<FilterToolbar
  filters={[
    { key: 'status', type: 'multi-select', label: 'Status',
      options: [{ value: 'active', label: 'Active' }, { value: 'archived', label: 'Archived' }] },
    { key: 'tier', type: 'multi-select', label: 'Tier',
      options: [{ value: 'free', label: 'Free' }, { value: 'pro', label: 'Pro' }] },
    { key: 'q', type: 'search', label: 'Search' },
  ]}
  values={values}
  onChange={setValues}
  onReset={() => setValues({})}
  total={results.length}
/>
```

Mỗi bộ lọc có dạng `{ key, type, label, options?, … }`. Module này
cũng export `AdminDataTable`, `StatusChip`, và `AmountCell` cho
các giao diện bảng quản trị (hoặc chỉ import riêng `AdminDataTable` từ
`@omnitron-dev/prism/components/admin-filters/admin-data-table` và riêng `StatusChip`
từ `@omnitron-dev/prism/components/admin-filters/status-chip` để giữ
toàn bộ thanh công cụ lọc và icon barrel nằm ngoài route chunk). Truyền
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) trên
`AdminDataTable` để bản địa hóa các hộp kiểm chọn hàng và thông báo lựa chọn.
(Không có export `<AdminFilters>` và không có tính năng lưu thành view tích hợp sẵn.) Các điều khiển tự xuống dòng trong chiều rộng khả dụng. Bộ lọc `search` giãn ra để tận dụng khoảng trống dư; các điều khiển select và range co lại trước khi có thể tràn. Chỉ dùng một trường tìm kiếm có debounce trên mỗi thanh công cụ — các chỉnh sửa đang chờ debounce được gắn với `searchKey` của chúng, vì vậy việc chuyển trường tìm kiếm, nhận cập nhật `values` từ bên ngoài, hoặc gọi đặt lại sẽ hủy ngay lập tức các chỉnh sửa đang chờ cũ, các lần gửi được phản hồi lại vẫn giữ nguyên phím gõ mới hơn, và khi kích hoạt sẽ hợp nhất các giá trị bộ lọc không phải tìm kiếm mới nhất mà không khởi động lại bộ đếm debounce trên các lần render bộ lọc không liên quan.

Khoảng ngày lưu `<key>From` và `<key>To`; khoảng số lưu `<key>Min` và
`<key>Max`. Việc cập nhật một khoảng ngày sẽ phát cả hai đầu mút trong một lần gọi `onChange`, bảo toàn
các giá trị bộ lọc khác. Truyền `dateRangeTranslations` và
`dateRangePickerTranslations` trên `<FilterToolbar>` để bản địa hóa các ô nhập `date-range`
và popover lịch; một `placeholder` trên từng mục `date-range`
sẽ ghi đè placeholder dùng chung của date-range. Các chip bật/tắt `boolean` cung cấp
`aria-pressed` và xuống dòng gọn gàng qua `multilineChipSx` (`minHeight: '2rem'`),
trong khi bộ lọc `number-range` kết xuất một `<fieldset>`/`<legend>` ngữ nghĩa với một
lưới auto-fit gồm các trường `min`/`max` (`aria-label="<label> min"` /
`"<label> max"`) vẫn rõ ràng ở độ rộng `320px` và kích thước chữ 200%. Một khoảng bán phần,
bao gồm cả giá trị số 0, vẫn được tính là đang hoạt động và có thể đặt lại. `onReset` cho phép
host khôi phục các giá trị mặc định của riêng mình.

## Bố cục & tiện ích {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="vi" />

Bảng điều khiển cạnh — trái, phải, trên, dưới:

```tsx
import { Drawer } from '@omnitron-dev/prism';

const [open, setOpen] = useState(false);

<Drawer
  open={open}
  onClose={() => setOpen(false)}
  anchor="right"
  width={480}           // px or any CSS width (for left/right anchors)
  title="Edit user"
  footer={<><Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="contained" onClick={save}>Save</Button></>}
>
  <UserForm user={user} />
</Drawer>
```

Dùng `width` cho neo trái/phải và `height` cho trên/dưới
(không có prop `size` đặt sẵn). Các biến thể thông qua prop `variant`:
- `temporary` (mặc định) — phủ lên trên, đóng khi nhấp vào nền mờ
- `persistent` — đẩy nội dung sang bên
- `permanent` — luôn hiển thị

Các drawer tạm thời tự động đặt `aria-labelledby` trỏ tới tiêu đề `title`
đang hiển thị trừ khi bạn truyền `PaperProps['aria-label']` hoặc
`PaperProps['aria-labelledby']`. Truyền `closeLabel` (mặc định `'Close drawer'`) để
bản địa hóa nút đóng `44×44` ở phần đầu, và `transitionDuration={0}` được
tự động áp dụng khi `prefers-reduced-motion: reduce` đang bật. Truyền
`returnFocusRef` và `fallbackFocusRef` (một ref đơn lẻ hoặc một mảng ref
có thứ tự như `[viewportRef, searchRef]`) để ủy thác việc khôi phục
tiêu điểm khi đóng cho `useOverlayFocusReturn`, hook này kiểm tra khả năng hiển thị đối chiếu với
`visualViewport`, các phần tử cha cuộn cắt vùng nhìn và các phần tử anh em chồng lấp trước khi
chọn mục tiêu hiển thị đầu tiên.

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="vi" />

Một wrapper nội dung xếp dọc (`gap` nhất quán giữa các phần,
tùy chọn `fill`). Nó **không** render phần đầu gồm tiêu đề/breadcrumb
— hãy kết hợp `<Breadcrumbs>` + một tiêu đề ở phía trên, hoặc dùng một
layout. Đối với breadcrumb, hãy dùng thành phần `<Breadcrumbs>`
độc lập (ở trên):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="vi" />

Dùng `DocSidebar` cho các trang và `DocSectionNav` cho các tiêu đề trong trang
hiện tại. Gán cho mỗi trang một ID ổn định và một `href` để có thể mở ở tab khác.
Truyền ID của trang hiện tại vào `activeId`. Đối với một chương chỉ dùng để nhóm các chủ đề,
hãy cung cấp `children` và bỏ qua `href`.

```tsx
import { DocLayout, DocSidebar, DocSectionNav }
  from '@omnitron-dev/prism';

<DocLayout
  sidebar={<DocSidebar items={navItems} />}
  sectionNav={<DocSectionNav headings={headings} />}
>
  <article>{content}</article>
</DocLayout>
```

#### Khôi phục trang hiện tại trước khi kích hoạt {#sidebar-position}

Với bố cục Lumen tĩnh, `DocSidebar` tự động đăng ký bộ khởi tạo cho
trang hiện tại. Một chỉ mục tùy chỉnh có thể dùng cùng hành vi này.
Đặt phần tử gốc của nó **bên trong** một thẻ `nav` hoặc `aside` có thể cuộn. Dùng `title`
và ID mục đầu tiên ổn định trên cả server và client.

```tsx
import { useRef } from 'react';
import {
  useDocSidebarPrepaint, useDocSidebarScroll,
} from '@omnitron-dev/prism/components/doc-layout';

export function HandbookIndex({ activeId }: { activeId: string }) {
  const root = useRef<HTMLUListElement>(null);
  const firstItem = 'overview';
  const pages = [firstItem, 'guides', 'reference'];
  const options = {
    title: 'Handbook', firstItem, activeId, enabled: pages.includes(activeId),
  };
  const prepaint = useDocSidebarPrepaint(options);
  useDocSidebarScroll(root, options);
  return (
    <nav aria-label="Handbook" style={{ overflowY: 'auto', maxHeight: '70vh' }}>
      <ul ref={root} {...prepaint}>
        {pages.map(id => <li key={id}>
          <a href={'/handbook/' + id} aria-current={id === activeId ? 'page' : undefined}>
            {id}
          </a>
        </li>)}
      </ul>
    </nav>
  );
}
```

Lumen thu thập một bộ khởi tạo cho mỗi tài liệu. Nó tôn trọng tiêu điểm bàn phím,
các đích fragment bên trong thanh bên và thao tác cuộn thủ công của người đọc. Hook
phía server trả về một đối tượng rỗng nếu không có trình render thu thập hoặc khi
bị tắt. Khi script bị tắt, liên kết hiện tại vẫn được đánh dấu và sử dụng được.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="vi" />

`<Accordion>` được điều khiển bằng cấu hình — truyền vào một mảng `items` (không
có thành phần con `<Accordion.Item>`). Mặc định chỉ mở một mục tại một thời điểm; truyền
`multiple` để cho phép mở nhiều bảng cùng lúc:

```tsx
import { Accordion } from '@omnitron-dev/prism';

<Accordion
  multiple
  items={[
    { id: 'overview',     title: 'Overview',     content: 'What it does.' },
    { id: 'installation', title: 'Installation', content: 'How to install.' },
  ]}
/>
```

Cấu trúc mục: `{ id, title, subtitle?, content, icon?, disabled? }`.
Một wrapper tiện ích `<SimpleAccordion>` cũng được export; nó gán
`id` và `aria-controls` xác định dựa trên `useId()` lên `AccordionSummary`
đồng thời giữ nguyên mọi `id` deep-link bên ngoài qua cả SSR và quá trình hydration.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="vi" />

Mô-đun `animate` export `AnimateBorder` — một `Box` có
viền gradient chuyển động — và `MotionLazy`, một provider
tải lười các tính năng framer-motion (không có wrapper
hiệu ứng xuất hiện chung `<Animate type="fade-up">`):

```tsx
import { AnimateBorder, MotionLazy }
  from '@omnitron-dev/prism';

// Animated gradient border around any content:
<AnimateBorder duration={8}>
  <Card>…</Card>
</AnimateBorder>

// Lazy-load framer-motion once near the app root:
<MotionLazy>
  <App />
</MotionLazy>
```

### `<SvgColor>` {#svgcolor}

<PrismExample example="svg" hydrate="visible" locale="vi" />

Nhúng trực tiếp một SVG và áp dụng màu sắc thông qua CSS mask (mặc định dùng
`currentColor` — truyền bất kỳ màu CSS nào, ví dụ một theme
token thông qua `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Cho phép bạn nhuộm màu biểu tượng mà không cần xuất nhiều bản sao theo từng màu.

### Ngăn kéo cài đặt — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="vi" />

Ngăn kéo cài đặt trong ứng dụng (chế độ giao diện, bố cục, bộ màu đặt sẵn).
Bọc ứng dụng trong `<SettingsProvider>`, gắn `<SettingsDrawer>`
một lần và mở nó thông qua hook `useSettingsDrawer` — không có
thành phần `<Settings>` đơn lẻ nào với các prop `open`/`onClose`:

```tsx
import { SettingsProvider, SettingsDrawer, useSettingsDrawer }
  from '@omnitron-dev/prism';

function Header() {
  const drawer = useSettingsDrawer();
  return <IconButton onClick={drawer.onOpen}><SettingsIcon /></IconButton>;
}

<SettingsProvider>
  <App />
  <SettingsDrawer />
</SettingsProvider>
```

Trạng thái được lưu trữ bởi Prism settings store (`useSettingsStore`
từ `@omnitron-dev/prism/state`) — được lưu bền vững vào localStorage. Truyền `labels`
trên `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`) để bản địa hóa tiêu đề
ngăn kéo (được gắn vào `aria-labelledby` của paper), các nút điều khiển bảng và tên các chế độ giao diện.

### Nhật ký thay đổi — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="vi" />

Render một dòng thời gian các thay đổi (không có thành phần `<Changelog>`
đơn lẻ — hãy kết hợp `<ChangelogTimeline>` với các
phần tử con `<ChangelogEntry>`):

```tsx
import { ChangelogTimeline, ChangelogEntry }
  from '@omnitron-dev/prism';

<ChangelogTimeline>
  <ChangelogEntry version="1.4.0" date="2026-05-16">
    New dashboard — added project overview.
  </ChangelogEntry>
  <ChangelogEntry version="1.3.1" date="2026-05-10">
    Fixed logs — resolved tail buffering.
  </ChangelogEntry>
</ChangelogTimeline>
```

## Khả năng truy cập — xuyên suốt danh mục {#accessibility--across-the-catalog}

Mọi thành phần tương tác:

- **Quản lý tiêu điểm** — `useFocusTrap` trong các modal/drawer,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) khi đóng.
- **Điều hướng bằng bàn phím** — hỗ trợ đầy đủ cho menu, tab,
  stepper, bảng lệnh, lightbox.
- **Vai trò ARIA** — các thuộc tính `role` / `aria-*` chính xác.
- **Văn bản cho trình đọc màn hình** — helper kiểu `srOnly`, `SkipLink` và
  `announceToScreenReader` (`@omnitron-dev/prism/core`) cho các nút chỉ có
  biểu tượng và các chỉ báo có trạng thái.
- **Giảm chuyển động** — các hoạt ảnh tuân thủ `prefers-reduced-motion`.

Các nút / ô nhập / hộp chọn kế thừa nền tảng khả năng truy cập
của MUI v9, vốn đạt chuẩn WCAG 2.1 AA ngay từ mặc định.

## Refs (React 19) {#refs-react-19}

Mọi thành phần prism đều phơi bày phần tử DOM bên dưới thông qua
prop `ref` tiêu chuẩn. React 19 truyền `ref` trực tiếp qua props
— **không có lớp bọc `forwardRef`** nào để đi qua,
và các điểm gọi phía người dùng cũng không cần `React.forwardRef`.

```tsx
import { useRef, useEffect } from 'react';
import { Card } from '@omnitron-dev/prism';

function ScrollIntoViewExample() {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cardRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  return <Card ref={cardRef}>…</Card>;
}
```

Các thành phần phơi bày imperative handle gắn kiểu handle
thông qua trường `ref?: Ref<HandleType>` trên interface props của chúng
— trải nghiệm tại điểm gọi giống hệt nhau, không cần thủ tục `useImperativeHandle`
rườm rà ở phía người dùng.

## Thuộc tính slot của MUI v9 {#mui-v9-slot-props}

Đối với các thành phần có slot (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), prism re-export API `slotProps` của MUI v9.
Các dạng cũ `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
vẫn hoạt động để tương thích ngược nhưng sẽ phát ra cảnh báo lỗi thời
trong chế độ dev của MUI v9 — hãy chuyển sang `slotProps={{ input: { … } }}`
v.v. khi bạn chỉnh sửa từng điểm sử dụng.

```tsx
// ❌ Legacy (deprecated in MUI v9)
<TextField
  InputProps={{ endAdornment: <PasswordToggle /> }}
  FormHelperTextProps={{ sx: { ml: 0 } }}
/>

// ✅ MUI v9 idiom
<TextField
  slotProps={{
    input: { endAdornment: <PasswordToggle /> },
    formHelperText: { sx: { ml: 0 } },
  }}
/>
```

Việc chuyển đổi tương tự cũng áp dụng cho Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`), và Autocomplete
(`componentsProps` → `slotProps`).

## Nhập các thành phần {#per-component-subpaths}

Dùng barrel thành phần cho các điều khiển bên dưới. [Mục lục gói](../../reference/api-index.mdx) liệt kê các điểm đầu vào riêng cho các tính năng lớn hơn, chẳng hạn như bản đồ và trình soạn thảo nghiên cứu.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Các thành phần khác được export {#also-exported}

Các thành phần này được export từ `@omnitron-dev/prism/components` và chưa có mục riêng
ở đây. Chúng được liệt kê kèm chữ ký thực tế thay vì các ví dụ tự tạo — điều
còn thiếu trước đây là thông tin về sự tồn tại của chúng.

### Danh sách và bố cục {#lists-and-layout}

| Thành phần | Chữ ký | Mô tả |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Danh sách cửa sổ hóa trên nền `@tanstack/react-virtual`. Đo lường từng hàng khi chúng được mount, vì vậy **chiều cao biến đổi hoạt động bình thường** và một hàng có thể mở rộng mà không làm hỏng thanh cuộn. Giữ `getKey` ổn định và truyền một mảng `items` mới khi sắp xếp lại để các phép đo hàng đã lưu đệm được giữ nguyên qua các lần cuộn và các lần render lại không liên quan của thành phần cha. Đặt `maxHeight` khi thành phần cha không bị giới hạn chiều cao, ví dụ bên trong Dialog (áp dụng `contain: 'content'` thay vì `'strict'` để các viewport tự động tính chiều cao vẫn hiển thị). `onEndReached` đo khoảng cách cuộn thực tế so với `loadMoreThreshold` và kích hoạt một lần cho mỗi lần chạm ngưỡng (và kích hoạt lại khi phần đuôi mới nối thêm vẫn nằm trong phạm vi) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Bọc mỗi phần tử con trực tiếp trong một ô lưới |
| `ContentRoot` | styled `div` | Vùng chứa kiểu chữ mà trình render nội dung vẽ vào |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Điều hướng tài liệu](#doclayout) với thanh rail thu gọn tùy chọn |

### Nội dung {#content}

| Thành phần | Chữ ký | Mô tả |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (trong `@omnitron-dev/prism/components` và `content-renderer`) bổ sung tô sáng cú pháp; `MarkdownView` được export **chỉ** từ `@omnitron-dev/prism/components/markdown-view` (không có trong `@omnitron-dev/prism/components`) và render Markdown + HTML đã khử trùng mà không cần ngữ pháp tô sáng; cả hai đều nhận `math` để tải lười KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Một emoji từ bộ biểu tượng mà không cần tải tập dữ liệu của bộ chọn (subpath độc lập `@omnitron-dev/prism/components/emoji`; trạng thái lỗi Twemoji SVG được cô lập riêng theo từng ký tự `native`) |
| `FlagIcon` | `{ code?, src?, alt?, … }` | Quốc kỳ được sử dụng bởi `CountrySelect` / `Field.CountrySelect`. Khi dùng độc lập, hãy đặt `alt` đã bản địa hóa (bỏ qua sẽ quay về dùng `code` viết hoa, còn truyền rõ `alt=""` sẽ giữ biểu tượng ở dạng trang trí ngay cả khi có `code`); nếu thiếu `src` hoặc tải thất bại, một lá cờ có tên vẫn giữ `role="img"` và `aria-label` trên thẻ `<span>` dự phòng cùng với một SVG quả địa cầu có `aria-hidden="true" focusable="false"`, và việc thay đổi `src` sẽ đặt lại trạng thái lỗi |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` quay về dùng một biểu tượng khi nguồn ảnh tải thất bại |

### Phản hồi và lớp phủ {#feedback-and-overlays}

| Thành phần | Chữ ký | Mô tả |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Thông báo cảnh báo nằm trong luồng nội dung thay vì ở cạnh trang. Đối với lỗi biểu mẫu, xem quy tắc tại [Biểu mẫu](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar không cần provider — dành cho bề mặt không có `<PrismProvider>` ở phía trên |
| `CustomPopover` | `{ … }` | Popover được `usePopover()` thiết kế để sử dụng |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Các ảnh đại diện xếp chồng lên nhau kèm bộ đếm phần tràn |

### Biểu đồ {#charts}

| Thành phần | Chữ ký | Mô tả |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Các hàng chú giải, có thể dùng tách biệt khỏi biểu đồ |
| `ChartLoading` | `{ sx, className, type }` | Khung xương có hình dạng biểu đồ |

### Các thành phần nội bộ của điều hướng {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` và `NavSectionMini`
là API điều hướng và đã được tài liệu hóa ở trên. Các phần cấu thành nên chúng
— `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — được
export để dự án có thể xây dựng một dạng điều hướng mà bốn cấu hình sẵn không
bao phủ. Chỉ dùng đến chúng khi thực sự cần; các cấu hình sẵn đã tích hợp sẵn
hành vi hỗ trợ khả năng truy cập.

### Ở các trang khác {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` và `MapCoverageLayer` có trang
riêng: [Bản đồ](./maps.md). Các ô nhập `Field.*` nằm trong [Biểu mẫu](./forms.md).

## Tài liệu nghiên cứu {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

`@omnitron-dev/prism/components/research` bổ sung một luồng xử lý bảo toàn mã nguồn theo dạng Markdown → tài liệu định kiểu → React (đồng thời export thành phần độc lập `ResearchDiagram` hỗ trợ `embeddedMedia?: 'inline' | 'text'` để chấp nhận các lưu đồ thuần văn bản nghiêm ngặt trước khi tải Mermaid, trong khi vẫn giữ các engine không phải Mermaid dưới dạng khối mã nguồn). Chỉ cần import `@omnitron-dev/prism/components/research/styles.css` một lần. Thành phần này hỗ trợ GFM, neo tiêu đề Unicode ổn định, khối chú thích, tab, KaTeX và biểu đồ Mermaid ở chế độ nghiêm ngặt. `parseResearchMarkdown(source, documentId)` trả về cây tài liệu, dàn ý tiêu đề và thông tin chẩn đoán; các thuộc tính của node vẫn lưu giữ vị trí trong mã nguồn.

```tsx
import { ResearchDocument, defineResearchWidget } from '@omnitron-dev/prism/components/research';
import '@omnitron-dev/prism/components/research/styles.css';
import { z } from 'zod';

const props = z.object({ value: z.number().finite() }).strict();
const widgets = {
  quantity: defineResearchWidget(1, input => props.parse(input),
    ({ value }) => <output aria-label="Quantity">{value}</output>),
};
<ResearchDocument source={markdown} documentId="paper-overview" widgets={widgets} contents />;
```

Sử dụng `$...$` / `$$...$$` cho công thức toán học, khối rào `mermaid` cho biểu đồ, và khối rào `prism` chứa `{"type":"quantity","version":1,"props":{"value":3}}` cho một widget đã đăng ký. `:::note`, `:::warning` và `:::tabs` với `:::tab{label="..."}` lồng bên trong sử dụng cú pháp directive. Các widget tùy chỉnh là những React component thông thường thuộc quyền sở hữu của ứng dụng chủ, đi kèm cơ chế kiểm tra tính hợp lệ prop theo phiên bản một cách tường minh. Mã nguồn không thể import JavaScript, đăng ký component hay cấp quyền truy cập. Các registry thuộc về từng tài liệu riêng lẻ, không thuộc trạng thái toàn tiến trình. `TipTapRenderer` cũng cung cấp `nodeRenderers` và `inheritRegisteredNodes`; các đăng ký toàn cục hiện có vẫn được hỗ trợ mặc định, trong khi `ResearchDocument` tắt tính năng kế thừa này.

HTML thô và các cấu trúc không được hỗ trợ sẽ ở trạng thái trơ kèm theo thông tin chẩn đoán từ mã nguồn. Các engine biểu đồ không được hỗ trợ vẫn giữ nguyên mã nguồn; Pintora không bị diễn giải thành Mermaid. TeX chạy với tính năng trust bị tắt cùng các giới hạn về mở rộng và kích thước. Mã nguồn Mermaid không thể thay đổi cấu hình trình kết xuất; SVG được kết xuất sẽ được làm sạch và hiển thị như một ảnh SVG cô lập, bảo toàn các kiểu bố cục mà không chèn CSS do tài liệu kiểm soát vào trang. Các phần tử chủ động và liên kết đều bị loại bỏ; ranh giới ảnh của trình duyệt vô hiệu hóa script và tài nguyên bên ngoài. Các thay đổi giao diện được tuần tự hóa. Biểu đồ được căn giữa tối đa theo chiều rộng tự nhiên và thu nhỏ xuống 75% trên màn hình hẹp trước khi cuộn ngang; các trình kết xuất tùy chỉnh có thể tái sử dụng `diagramMediaStyle(viewBox, fit)` và `useDiagramFontRevision(fontFamily)` từ `@omnitron-dev/prism/components/doc-layout`. Truyền `sourceProfile="docusaurus"` khi kết xuất nội dung có sử dụng neo tiêu đề `{#id}` tường minh, liên kết phân mảnh theo namespace và các khối chú thích kiểu Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, các chú thích lồng nhau dùng thêm dấu hai chấm, thẻ mở không khớp được giữ nguyên văn bản, các khối rào nguyên vẹn bên trong code/toán học/HTML thô, và các chú thích nằm ngay sau một chú thích HTML hoàn chỉnh hoặc cặp thẻ `<div>` đơn giản). Để kết xuất tin nhắn riêng tư hoặc không đáng tin cậy, `Markdown` từ `@omnitron-dev/prism/components/content-renderer` và `MarkdownView` từ `@omnitron-dev/prism/components/markdown-view` hỗ trợ `embeddedMedia="text"` để hiển thị phần mô tả hình ảnh trong khi vẫn giữ các liên kết thông thường có thể nhấp được. Các giới hạn về mã nguồn/AST/khối/cạnh chỉ giới hạn đầu vào được chấp nhận, **chứ không giới hạn thời gian thực thi**: Mermaid chạy trên luồng chính của trình duyệt. Các widget thuộc quyền sở hữu của ứng dụng chủ phải tự tuân thủ các chính sách về khả năng truy cập, tài nguyên, mạng và phân quyền của ứng dụng chủ. Trình kết xuất này chỉ đảm nhiệm phần trình bày, không thực hiện kiểm tra chứng minh hay ngữ nghĩa chứng minh đặc thù theo miền. Ứng dụng chủ quản lý danh tính phiên bản bất biến, xác minh digest, phân quyền và xuất bản. Các khối không xác định hoặc bị lỗi sẽ giữ nguyên mã nguồn thay vì giả dạng như đã xác minh thành công.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Trình soạn thảo khoa học hướng khối sử dụng Tiptap/ProseMirror cùng hợp đồng Markdown, toán học, biểu đồ và widget tương tự như `ResearchDocument`.

```tsx
import { useRef, useState } from 'react';
import {
  ResearchEditor, type ResearchEditorHandle,
} from '@omnitron-dev/prism/components/research-editor';
import '@omnitron-dev/prism/components/research-editor/styles.css';

function PaperEditor({ edition, source, save }) {
  const editor = useRef<ResearchEditorHandle>(null);
  const [dirty, setDirty] = useState(false);
  return <>
    <ResearchEditor key={edition} ref={editor} initialSource={source}
      maxSourceLength={20000}
      onChange={snapshot => setDirty(snapshot.getSource() !== source)} />
    <button disabled={!dirty} onClick={() => save(editor.current!.getSnapshot().getSource())}>
      Save edition
    </button>
  </>;
}
```

`initialSource` được thiết kế đúng nghĩa là giá trị khởi tạo, không phải chuỗi được kiểm soát sau mỗi lần gõ phím. Hãy thay thế React `key` khi tải một ấn bản khác hoặc khi đối soát xung đột một cách tường minh. `onChange` nhận một `ResearchSnapshot` bất biến đồng bộ (`format`, `blocks`, `getSource()`); thao tác lưu không cần chờ bản cập nhật debounce. Hãy lưu trữ chuỗi Markdown được trả về, không lưu JSON nội bộ của ProseMirror. Ứng dụng chủ quản lý các phiên bản, phân quyền, yêu cầu lưu, xung đột và cộng tác.

| Prop | Mục đích |
| ---- | ------- |
| `initialSource` | Markdown khởi tạo. Mã nguồn gốc được giữ nguyên cho các khối không thay đổi. |
| `onChange` | Snapshot của transaction; lưu snapshot mới nhất vào một ref để tránh render lại toàn bộ ứng dụng. |
| `ref` | `getSnapshot()`, `focus()` và `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Khóa cả các điều khiển lẫn bề mặt có thể chỉnh sửa. |
| `maxSourceLength` | Giới hạn độ dài mã nguồn tính theo đơn vị mã UTF-16, bị ràng buộc bởi giới hạn toàn cục của bộ phân tích cú pháp research. |
| `labels`, `previewLabels` | Nhãn cho các điều khiển trình soạn thảo và phần xem trước khoa học dùng chung. |
| `widgets` | Registry `ResearchWidgets` có phạm vi rõ ràng, tường minh. |
| `insertions` | Các mẫu khối `{ id, label, source, keywords? }` bổ sung do ứng dụng chủ cung cấp. |
| `blockControls` | Hiển thị một lề điều khiển khối theo ngữ cảnh (mặc định `true`). Các phím tắt vẫn khả dụng khi ẩn. |
| `className`, `sx` | Tùy chỉnh trình bày tương thích với theme. |

Gõ `/` trong một đoạn văn trống để mở bảng chèn khối. Tiêu đề, danh sách, danh sách tác vụ, mã nguồn, công thức nội tuyến và bảng GFM đơn giản đều có cấu trúc có thể chỉnh sửa trực tiếp. Công thức dạng khối, biểu đồ, widget đã đăng ký và cú pháp không được hỗ trợ sẽ giữ nguyên mã nguồn dưới dạng khối nguyên tử kèm bản xem trước khoa học và hộp thoại mã nguồn. Lề điều khiển theo ngữ cảnh cung cấp thao tác chèn và menu khối tại khối đang được trỏ hoặc đang chọn. Kéo tay cầm để sắp xếp lại thứ tự; sử dụng menu trên thiết bị cảm ứng. Phím Ctrl/Command + Alt + Up/Down di chuyển khối hiện tại mà không cần dùng trỏ chuột. Cả ba cách này đều dùng chung các transaction ProseMirror dựa trên danh tính, từ chối các danh tính đã cũ và giữ nguyên con trỏ bên trong đoạn văn được di chuyển. Mỗi thao tác khối rời rạc là một bước hoàn tác độc lập, tách biệt với thao tác gõ phím liền kề. Các nhãn `blockMenu` và `dragBlock` có thể được bản địa hóa. Chỉ có một lề điều khiển được gắn cho toàn bộ tài liệu; nội dung khoa học không bị sao chép sang cây DOM có thể chỉnh sửa thứ hai. Chỉnh sửa toàn bộ tài liệu và chỉnh sửa mã nguồn của khối là các thao tác tường minh. Chuyển sang `readOnly` sẽ đóng các hộp thoại chỉnh sửa đang mở và khóa các lệnh transaction. Các ô bảng gộp không được hỗ trợ và các thao tác vượt quá giới hạn sẽ bị từ chối thay vì âm thầm làm phẳng hoặc cắt bớt; nếu bộ lọc ProseMirror từ chối một transaction chỉnh sửa tài liệu, mã nguồn khối hoặc liên kết, trình soạn thảo sẽ phát sinh `source_rejected` và giữ hộp thoại mở cùng nguyên vẹn dữ liệu người dùng đã nhập.

Các khối không bị chạm tới vẫn giữ nguyên ký tự kết thúc dòng và cú pháp ban đầu. Các khối được hỗ trợ sau khi chỉnh sửa sẽ được tuần tự hóa với cơ chế escape của Markdown. Đây **không** phải là cam kết bảo toàn chính xác từng byte sau mọi lần chỉnh sửa: việc truyền qua clipboard HTML có thể chuẩn hóa lại Markdown thông thường. Các nguyên tử công thức, mã nguồn khoa học mờ đục và các định dạng được hỗ trợ vẫn được giữ lại. Liên kết kiểu tham chiếu, bảng căn lề và các cấu trúc chưa xác định vẫn giữ nguyên dạng khối mã nguồn thay vì bị xấp xỉ hóa gây mất mát dữ liệu. ID khối trong phiên làm việc không phải là ID xuất bản hay trích dẫn ổn định; hãy lưu giữ danh tính ấn bản bất biến và bộ định vị mã nguồn trong mô hình của ứng dụng.

Các bản xem trước khoa học được kích hoạt khi nằm gần vùng nhìn thấy. React không render lại tài liệu cha cho mỗi transaction; quá trình tuần tự hóa của các khối không thay đổi được lưu đệm theo node ProseMirror bất biến. Quá trình tuần tự hóa và kiểm tra cấu trúc vẫn có chi phí tỷ lệ thuận với kích thước tài liệu, và các React node view cũng tiêu tốn chi phí riêng. Hãy đo lường độ trễ nhập liệu trên trình duyệt tách biệt với quá trình phân tích cú pháp hoặc tuần tự hóa; không có cam kết nào về thời gian chỉnh sửa hằng số hay kích thước tài liệu không giới hạn.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

Một bề mặt React Flow có thể cấu hình dành cho các quan hệ tri thức định kiểu. Mô hình dữ liệu độc lập với tọa độ node của React Flow. Một quan hệ là một node hạng nhất có các lần xuất hiện đầu vào và đầu ra được đặt tên và sắp thứ tự; nó không bị làm phẳng thành các cạnh ghép đôi rời rạc.

```tsx
import { KnowledgeGraph } from '@omnitron-dev/prism/components/knowledge-graph';
import '@omnitron-dev/prism/components/knowledge-graph/styles.css';

const knowledge = {
  entities: [
    { id: 'premise-a', kind: 'assumption', label: 'A' },
    { id: 'premise-b', kind: 'assumption', label: 'B' },
    { id: 'claim', kind: 'claim', label: 'C' },
  ],
  relations: [{
    id: 'derivation', kind: 'candidate derivation', label: 'Joint premises',
    inputs: [{ entity: 'premise-a', role: 'first' }, { entity: 'premise-b', role: 'second' }],
    outputs: [{ entity: 'claim', role: 'conclusion' }],
  }],
};
<KnowledgeGraph data={knowledge} visibleBudget={300}
  onSelect={selection => inspect(selection)}
  renderDetails={selection => <ObjectDetails selection={selection} />} />;
```

Component này không chứng thực quan hệ. Ứng dụng chủ quyết định liệu nó biểu diễn trích dẫn, giả thuyết, suy diễn hay một loại quan hệ khác. Các thành phần tham gia lặp lại ở những vai trò khác nhau vẫn được bảo toàn, và đồ thị cho phép có chu trình. Quá trình kiểm tra đầu vào sẽ từ chối các danh tính trùng lặp và tham chiếu treo. ID thực thể và ID quan hệ có các namespace độc lập với nhau.

| Prop | Mục đích |
| ---- | ------- |
| `data` | `KnowledgeGraphData` chứa các thực thể và quan hệ. |
| `visibleBudget` | Số lượng node thực thể + quan hệ hiển thị tối đa; mặc định 300. |
| `labels` | Các nhãn điều khiển, hướng dẫn và chẩn đoán đã được bản địa hóa. |
| `onSelect` | Sự kiện chọn thực thể hoặc quan hệ, bao gồm cả thao tác bỏ chọn. |
| `layout` | Tọa độ do ứng dụng chủ cung cấp cho một `KnowledgeProjection`. |
| `onLayoutChange` | Tọa độ trực quan sau khi kéo thả; không phải là một đột biến ngữ nghĩa của đồ thị. |
| `renderDetails` | Trình kiểm tra của ứng dụng chủ cho đối tượng đang được chọn. |
| `height` | Chiều cao bản đồ, mặc định 560px. |
| `edgeLabelGap` | Khoảng trống tối thiểu trong không gian canvas giữa các nhãn vai trò đã đo và các node; mặc định 8. |
| `edgeLabelMaxWidth` | Chiều rộng nhãn tối đa trước khi xuống dòng, tính theo đơn vị canvas; mặc định 240. |
| `className`, `sx` | Tùy chỉnh kiểu dáng và tích hợp theme. |

Chỉ mục có thể tìm kiếm và bản đồ dùng chung trạng thái chọn. Nút điều khiển mở rộng sẽ mở ra một không gian làm việc toàn màn hình hỗ trợ trợ năng, trong đó hộp thoại lấy tên trợ năng từ tiêu đề đồ thị đang hiển thị (`aria-labelledby`) mà vẫn giữ nguyên lựa chọn và bố cục; nhấn Escape hoặc Thu gọn sẽ đóng hộp thoại và khôi phục tiêu điểm bàn phím về nút mở rộng (`labels.title`, `labels.expand` và `labels.collapse` dùng để bản địa hóa các nút điều khiển này). Các điều khiển chỉ mục có thể thao tác bằng bàn phím và chế độ xem danh sách cung cấp giải pháp thay thế cho việc điều hướng không gian. Một vùng lân cận có giới hạn chỉ tiếp nhận một quan hệ khi có đầy đủ tất cả các điểm đầu cuối của nó. Giao diện người dùng sẽ báo cáo tường minh các quan hệ bị lược bỏ. Một đồ thị lớn bắt đầu với một chỉ mục để người dùng chọn vùng lân cận; việc thiếu một cạnh trên khung nhìn đó không có nghĩa là mối quan hệ không tồn tại. Chỉ truyền dữ liệu đã được cấp phép: giới hạn trình bày này không phải là cơ chế kiểm soát truy cập, giới hạn lưu trữ hay giải pháp thay thế cho phân trang phía máy chủ. Lưới mặc định là một bố cục khởi tạo tất định, không phải thứ tự nhân quả. Sử dụng `entityNodeId` và `relationNodeId` khi cung cấp tọa độ.

Các nhãn vai trò dùng chung một lớp sắp đặt vị trí đã được đo lường. Mọi lần xuất hiện theo thứ tự đều giữ nguyên văn bản đầy đủ và danh tính của nó, bao gồm cả các thành phần tham gia lặp lại. Prism đo khung nhãn đã kết xuất, ngắt dòng cho các vai trò dài và đặt các khung nhãn tránh xa những nhãn và node khác. Các nhãn bị dịch chuyển sẽ có một đường dẫn nét đứt nối tới trung điểm đường dẫn của chính nó. Cách sắp đặt này mang tính tất định đối với hình học đã đo; nó không khẳng định đây là bố cục tối thiểu toàn cục hay mã hóa mức độ ưu tiên ngữ nghĩa thông qua vị trí.

Component sẽ tính toán lại vị trí khi đường dẫn, văn bản, phông chữ hoặc kích thước node thay đổi. Thao tác kéo và thu phóng biến đổi trên cùng một hình học không gian tổng thể. Nút điều khiển căn vừa sẽ bao gồm cả các nhãn nằm ngoài ranh giới node; các chỉnh sửa sau đó vẫn giữ nguyên vùng nhìn thấy của người dùng. Tất cả các cạnh đã tiếp nhận vẫn được giữ gắn kết để cơ chế cắt tỉa theo vùng nhìn thấy không thể âm thầm loại bỏ các vai trò hoặc làm thay đổi vị trí của chúng. `visibleBudget` vẫn giới hạn phép chiếu liên thuộc được tiếp nhận. Chọn một đường nối để kiểm tra quan hệ và danh sách cổng đầy đủ theo thứ tự của nó; chỉ mục có thể tìm kiếm vẫn đóng vai trò là lựa chọn thay thế bằng bàn phím. Sử dụng `useKnowledgeNavigation` từ `@omnitron-dev/prism/components/knowledge-graph` để quản lý điều hướng vùng lân cận lồng nhau (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) trong khi vẫn bảo toàn tiêu điểm.

### Lựa chọn engine và phạm vi {#engine-choices-and-scope}

Trình soạn thảo khoa học mở rộng stack Tiptap/ProseMirror hiện có, tránh tạo ra một mô hình tài liệu thứ hai không tương thích. BlockNote cung cấp trải nghiệm dạng khối dựng sẵn trên ProseMirror; Lexical cung cấp một hệ thống trạng thái trình soạn thảo và plugin khác; Slate/Plate, Milkdown, Editor.js và Quill đưa ra các hợp đồng tích hợp khác nhau. Không có lựa chọn nào tự động nhanh hơn cho khối lượng công việc này. Hướng đi được chọn giữ thiết kế MUI do ứng dụng chủ sở hữu của Prism, khả năng bảo toàn Markdown và kết xuất khoa học dưới một hợp đồng thống nhất. [Hướng dẫn hiệu năng](https://tiptap.dev/docs/guides/performance) của Tiptap đã định hướng cho việc đăng ký transaction và kết xuất React cô lập.

React Flow được sử dụng cho các sơ đồ quan hệ tương tác có thể kiểm tra. [Hướng dẫn hiệu năng](https://reactflow.dev/learn/advanced-use/performance) của thư viện này định hướng cho các thành phần nút ổn định, phép chiếu được ghi nhớ (memoized) và khung nhìn có giới hạn. Các trình kết xuất Canvas hoặc WebGL như Cytoscape hay Sigma vẫn là các lựa chọn khả thi ở cấp ứng dụng chủ cho các góc nhìn tổng hợp sau khi đo đạc quy mô thực tế. Thành phần hiện tại không phải là một canvas triệu nút không giới hạn hay một engine suy luận ngữ nghĩa. Cả hai thành phần đều hỗ trợ nhãn, dữ liệu, chính sách và registry mở rộng thuộc quyền sở hữu của ứng dụng; không thành phần nào yêu cầu một backend miền cụ thể.

Trình soạn thảo nghiên cứu Prism là một giao diện được triển khai độc lập trên lõi Tiptap/ProseMirror mã nguồn mở. Nó không bao gồm mẫu Tiptap Notion trả phí. Kiểu tương tác dạng khối không phải là định dạng lưu trữ hay mô hình chứng minh. Cộng tác thời gian thực, định danh khối bền vững, bản nháp ngoại tuyến, các lệnh ngữ nghĩa đặc thù miền và kiểm tra chứng minh đều yêu cầu giao thức ứng dụng chủ tường minh và không được ngầm định bởi các điều khiển khối. Bộ kiểm thử chấp nhận trên trình duyệt bao phủ thao tác kéo thực tế, di chuyển bằng bàn phím, bố cục tối hẹp, khả năng truy cập và snapshot mã nguồn tuần tự hóa chính xác. Một mẫu gõ 2000 khối riêng biệt ghi lại thời gian từ beforeinput đến khung hình hoạt ảnh; đây là các phép đo chẩn đoán cục bộ, không phải chỉ số INP thực địa hay tuyên bố trình soạn thảo nhanh nhất.

### Các thành phần được export bổ sung {#additional-exported-components}

| Thành phần / hàm hỗ trợ | Điểm vào | Mục đích |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Bộ chọn emoji có thể tìm kiếm (tập dữ liệu ~80 kB gz; import qua subpath riêng để giới hạn phạm vi theo route) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Trình kết xuất ký tự emoji đơn lẻ không kèm danh mục tìm kiếm của bộ chọn |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Trình kết xuất Markdown + HTML đã làm sạch không kèm ngữ pháp tô sáng cú pháp (hỗ trợ `math` cho KaTeX tải lười) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Hình ảnh theo tỷ lệ khung hình và các nút hành động ảnh đại diện/banner có khả năng truy cập (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Các trường biểu mẫu tải tệp lên cô lập không kèm bộ chọn ngày/giờ hay gói trình soạn thảo |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Style bottom-sheet di động có thể tái sử dụng bên dưới `sm` cho `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Helper style chip tùy chọn để xuống dòng các nhãn dài không có khoảng trắng trong khi giữ nguyên kích thước biểu tượng/nút xóa |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Khối sơ đồ Mermaid độc lập với danh sách cho phép lưu đồ văn bản `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Bố cục nhãn bản đồ không chồng lấn theo thứ tự ưu tiên xung quanh các điều khiển MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Hiển thị TipTap có cấu trúc chỉ đọc không kèm các phụ thuộc trình soạn thảo |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Bảng so sánh số học dùng chung dải giá trị có khả năng truy cập với các hình SVG phân biệt |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Thanh phân trang con trỏ mờ có khả năng truy cập (`first`, `previous`, `next`, `pending`, `labels`, `status`) kèm bảo toàn tiêu điểm |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Các helper định dạng số thập phân chính xác và số lượng coin trung lập phía máy chủ (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Factory trình giám sát cập nhật trung lập phía máy chủ không dùng React hoặc MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Thanh cuộn ngang các mục bám vị trí bằng CSS scroll-snap với `itemWidth` đáp ứng và mũi tên cuộn nhận biết khi di chuột |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip trạng thái đếm ngược nhận biết locale chuyển đổi qua `later` → `soon` → `urgent` → `overdue` kèm tooltip `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Khe đặt `tile`/`banner`/`compact` có thể thu gọn với trạng thái tải giữ nguyên bố cục |
| `useAccordion` | `@omnitron-dev/prism/components` | Helper trạng thái accordion có kiểm soát/không kiểm soát |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Trình kích hoạt error boundary chủ động và các helper phân tích stack-frame |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin spoiler Markdown và các helper chuyển đổi HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Các thành phần gốc thanh công cụ TipTap có thể tùy biến và các phần mở rộng |

## Import thành phần tùy chọn {#opt-in-component-imports}

Console import các thành phần của mình thông qua các điểm vào gói chuyên biệt. Mỗi điểm vào đều có cả JavaScript lẫn khai báo kiểu trong bản dựng phát hành, nhờ đó các ứng dụng có thể sử dụng điều hướng, phản hồi và bảng dữ liệu mà không cần tải bản đồ hay trình soạn thảo văn bản đa dạng thức.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Các nhóm thành phần sau có thể được import độc lập:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (cùng các subpath stylesheet `*/styles.css` chuyên biệt cho `content-renderer`, `knowledge-graph`, `map`, `research` và `research-editor`).

Sử dụng `@omnitron-dev/prism/core` (hoặc `@omnitron-dev/prism/core/ltr` cho các ứng dụng LTR cố định không có `stylis-plugin-rtl`) cho `PrismProvider` và các hook cốt lõi của nó, `@omnitron-dev/prism/ui` cho các thành phần gốc MUI v9 nhẹ và `PrismDatePicker`, `@omnitron-dev/prism/layouts` cho kết hợp bố cục, `@omnitron-dev/prism/state` cho các store, `@omnitron-dev/prism/netron` cho RPC và auth guard, và các gói trung lập phía máy chủ `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` khi tránh các phụ thuộc UI phía client. Barrel gốc vẫn giữ tính tương thích, nhưng import tùy chọn giúp bên sử dụng kiểm soát chặt chẽ hơn đồ thị phụ thuộc của mình.

## Xem thêm {#see-also}

- [Các khối](./blocks.md) — các thành phần tổng hợp toàn trang được xây dựng từ các thành phần
- [Bố cục](./layouts.md) — các thành phần khung giao diện
- [Biểu mẫu](./forms.md) — `<Field>` + biểu mẫu điều khiển bởi schema
- [Danh mục hook](./hooks-catalog.md) — toàn bộ 55 React hook
- [Giao diện](./theme.md) — màu sắc, kiểu chữ, chế độ tối
