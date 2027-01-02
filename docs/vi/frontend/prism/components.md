---
sidebar_position: 2
id: "vi/frontend/prism/components"
slug: "/vi/docs/frontend/prism/components"
title: "Danh mục thành phần"
description: "Tài liệu tham khảo từng thành phần cho các widget trong Prism."
locale: "vi"
canonicalId: "frontend/prism/components"
canonicalSha256: "d2d4a7372837a278"
---

# Danh mục thành phần {#components-catalog}

Chọn một tác vụ, dùng thử ví dụ và mở **Source code** để xem mã TypeScript.
Tài liệu tham khảo vẫn khả dụng khi tắt JavaScript.

| Tác vụ | Đi tới |
| --- | --- |
| Giải thích lỗi hoặc hiển thị tiến trình | [Trạng thái và phản hồi](#status--feedback) |
| Đề xuất tải lại mà không làm mất bản nháp | [Thông báo cập nhật](#update-notices) |
| Trình bày bản ghi | [Hiển thị dữ liệu](#data-display) |
| Di chuyển giữa các màn hình | [Điều hướng](#navigation) |
| Thu thập dữ liệu đầu vào | [Biểu mẫu](#input--form) |
| Sắp xếp trang | [Tiện ích bố cục](#layout--utility) hoặc [bố cục trang](./layouts.md) |
| Lắp ghép không gian làm việc tài liệu | [Bố cục tài liệu](#doclayout) hoặc [không gian làm việc nghiên cứu](./research.md) |

Dùng [các khối (blocks)](./blocks.md) cho toàn bộ các phần màn hình.
Kiểm tra [cách import](#per-component-subpaths) và [hành vi bàn phím](#accessibility--across-the-catalog)
trước khi tích hợp một thành phần.

## Trạng thái và phản hồi {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Mẫu này bắt đầu ở trạng thái hợp lệ. Chọn **Show validation error** để kiểm tra
`FormAlert`; thông báo này thuộc về ví dụ này.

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
| `title` | `ReactNode` | — | Dòng mở đầu in đậm |
| `onClose` | `() => void` | — | Callback đóng (chỉ render nút đóng khi `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Độ đậm trực quan |
| `icon` | `ReactNode \| false` | (suy ra) | Ghi đè (hoặc `false` để ẩn) |
| `closable` | `boolean` | `false` | Hiển thị nút đóng (bắt buộc để `onClose` render nút) |

**`<FormAlert>`** là bề mặt chuẩn cho các lỗi biểu mẫu **nội tuyến (inline)**
— toast/snackbar được dành riêng cho các sự kiện nền thoáng qua.
Nó mặc định dùng `severity="error"`; truyền thông báo dưới dạng
**children** (không có prop `error`). Kết hợp với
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

Giữ trình soạn thảo luôn được mount khi có bản build mới. Tạo một bộ giám sát cho mỗi
ứng dụng và render thông báo của nó phía trên router. Trình đọc thuộc về
ứng dụng của bạn. Trong ví dụ này, máy chủ công bố `{ "version": "…" }`
tại `/build.json` và HTML chứa thẻ `<meta name="build">` khớp với phiên bản đó.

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

Trình đọc ở trên chỉ so sánh các ID bản build. Đối với bảo trì, hãy sử dụng một endpoint
trạng thái đáng tin cậy để cho phép hoặc kết thúc việc tạm giữ (hold) một cách tường minh. Quyết định cách
hiển thị từng trạng thái trước khi bật phản hồi chặn.

| Snapshot | Người dùng nhìn thấy gì | Khi nào thay đổi |
| --- | --- | --- |
| `current` | Không có thông báo | Cũng là snapshot ban đầu phía máy chủ, trước lần đọc đầu tiên. |
| `scheduled` | Một thông báo không chặn | `checkAt` tùy chọn (tính bằng mili-giây epoch) yêu cầu thực hiện một lần đọc khác. Khi đến thời điểm đó không thể tự bắt đầu trạng thái tạm giữ. |
| `holding` | Một modal với `title` bắt buộc | Trạng thái đã được xác minh hoặc `updates.hold(data)` sau khi bảo trì từ chối yêu cầu đã xác thực. |
| `unconfirmed` | Thông báo chặn vẫn mở | Lần đọc thất bại hoặc mất kết nối trong khi đang tạm giữ. Cung cấp `updates.refresh()`. |
| `available` / `load-error` | Thông báo không chặn kèm hành động do bạn cung cấp | Bản build khác hoặc lỗi preload của Vite. Riêng lỗi tài nguyên không thể chứng minh có bản cập nhật. |

`useUpdateMonitor` khởi chạy và giải phóng observer cùng với thành phần của nó.
Khoảng thời gian mặc định là 60 giây trong điều kiện bình thường và 5 giây khi bị chặn.
Các lần đọc hết thời gian chờ sau 5 giây. Tab bị ẩn hoặc ngoại tuyến sẽ ngừng polling và
kiểm tra lại khi quay trở lại. Riêng một lần đọc thất bại không thể xóa trạng thái tạm giữ. Giữ
biểu mẫu được mount phía sau modal. Phím Escape và nhấp vào backdrop không thể đóng
modal này. Bộ giám sát không bao giờ tải lại tab hoặc thử lại thao tác của người dùng.
Để khởi tạo bộ giám sát trong một module bootstrap sớm hoặc mã trung lập với máy chủ
mà không kéo theo React hay MUI, hãy import `createUpdateMonitor` (và các kiểu của nó
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
từ `@omnitron-dev/prism/update-monitor` — điểm vào này xuất cùng một factory chính xác
như `@omnitron-dev/prism/components/alert` trong khi vẫn giữ `useUpdateMonitor` và
`UpdateNotice` bên trong điểm vào giao diện người dùng.
Xem cách [Console xử lý một route thất bại](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` cũng xuất `<NotificationCenter>`, một
hộp thoại thông báo hỗ trợ truy cập bằng bàn phím được sử dụng bởi Console và các
không gian làm việc nghiên cứu cộng tác. Việc mở hộp thoại không bao giờ tự động đánh dấu các mục là đã đọc;
ứng dụng lưu trữ cung cấp `items: NotificationCenterItem[]` đã được phân quyền và phân trang,
`unreadCount`, trạng thái bộ lọc `unreadOnly`, các callback `onOpenItem`, `onMarkRead` và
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

`useSnackbar()` cũng cung cấp các hàm rút gọn `success` / `error` / `warning` /
`info` / `close`. Cấu hình `defaultDuration`, `defaultPosition`
và `sx` trên `<SnackbarProvider>` (`maxSnackbars` được khai báo trên kiểu props
để tương thích nhưng bị bỏ qua khi chạy: tại một thời điểm chỉ có tối đa một snackbar được render,
và mỗi lần gọi `show()` sẽ thay thế snackbar hiện tại).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="vi" />

`<ConfirmDialog>` là một thành phần được kiểm soát (controlled component) — truyền các prop `open` /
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
trong khi chờ hoàn tất. Bên trong, `<ConfirmDialog>` bảo vệ cả `onConfirm` và
`onClose` bằng một ref `acting` đồng bộ để các lần nhấp đúp nhanh hoặc các callback tái nhập
bị bỏ qua trước khi React commit trạng thái bị vô hiệu hóa, giữ cho các hành động bất đồng bộ
được khóa trong khi `loading` đang hoạt động. Mẫu dựng sẵn `<DeleteDialog>` cũng được xuất. Truyền
`mobileSheet` (mặc định `false`) trên `<ConfirmDialog>` hoặc `<DeleteDialog>` — hoặc
áp dụng hàm trợ giúp `mobileDialogSheetSx` được xuất từ
`@omnitron-dev/prism/components/confirm-dialog` vào một MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` tùy chỉnh — để render một bottom sheet
dưới breakpoint `sm` (lên tới `90dvh`, nhận biết vùng an toàn và `env(keyboard-inset-height)`,
nội dung cuộn được và các nút hành động tự xuống dòng) trong khi giữ nguyên desktop, `fullScreen`
và `scroll="body"`.

Đối với các phiên rà soát vận hành dài, nơi tiêu đề và các nút quyết định phải luôn
hiển thị trong khi cuộn qua bằng chứng, `@omnitron-dev/prism/components/confirm-dialog`
cũng xuất `<ReviewDialog>`:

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

Bỏ qua `onClose` khi chưa thể đóng phiên rà soát một cách an toàn; tiêu điểm (focus) sẽ quay lại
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

Tooltip chuẩn của MUI được tích hợp theme của Prism. Bọc một
phần tử con duy nhất (không dùng fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="vi" />

Thanh tải toàn khung nhìn — cách dùng điển hình là làm fallback cho Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Truyền `portal` để render qua portal, hoặc ghi đè
chỉ báo tiến trình qua `slots.progress` / `slotProps.progress`.
`SplashScreen` (toàn màn hình có thương hiệu) và `Spinner` (nội tuyến) cũng
được xuất.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="vi" />

Placeholder có hiệu ứng chuyển động trong khi dữ liệu đang tải.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` bọc thành phần Skeleton của MUI (`variant`: `text` /
`circular` / `rectangular`). Đối với các placeholder kết hợp, hãy sử dụng các thành phần
chuyên dụng được xuất là `<CardSkeleton>` và `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="vi" />

Thẻ trạng thái trống thân thiện. Sử dụng trên mọi danh sách có thể rỗng.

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

`illustration` và `icon` đều nhận một `ReactNode` (không có
hình minh họa đặt tên sẵn nào tích hợp). `icon` được render bên trong một
vùng bọc hình tròn có màu; `illustration` được render nguyên trạng.
`SearchEmptyContent` và `LoadingEmptyContent` là các biến thể
dựng sẵn.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="vi" />

`fallback` nhận một đối tượng `FallbackProps` duy nhất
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

Bắt các lỗi render đồng bộ. Không bắt các lỗi bất đồng bộ / trình xử lý
sự kiện — các lỗi đó đi qua trình xử lý lỗi toàn cục của window.
Bỏ qua `fallback` để sử dụng màn hình lỗi tích hợp sẵn (kèm chi tiết
stack ở chế độ dev).

Đặt một boundary cho route xung quanh outlet và giữ các trình soạn thảo bền vững
nằm ngoài nó. Nếu một giá trị `resetKeys` mới gây ra lỗi, boundary sẽ
hiển thị fallback một lần. Một thay đổi tiếp theo đối với các key sẽ đặt lại fallback
đang hiển thị. Điều này ngăn việc thử lại route bị lỗi trong cùng
một lần cập nhật.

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

Các biến thể tuyến tính và hình tròn; chế độ xác định (determinate) và không xác định (indeterminate).
(Không có một thành phần `<Progress>` đơn lẻ nào được xuất — hãy chọn
thành phần cụ thể.)

`CountdownRing` đếm ngược đến một **mốc thời hạn** (`Date` hoặc chuỗi
ISO), chứ không phải cho một khoảng thời lượng: nó tồn tại qua việc remount và
tab chạy nền, cả hai trường hợp mà bộ đếm thời lượng thường xử lý sai.
`totalMs` chỉ là mẫu số cho phần được tô đầy — bỏ qua
nó và vòng tròn sẽ bắt đầu ở trạng thái đầy. Nó chuyển sang `warningColor` khi dưới
`warningThresholdMs` và sang `expiredColor` khi quá mốc thời hạn.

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
`change` (tỷ lệ phần trăm, hiển thị kèm hướng biến động), `icon`,
`color`, `subtitle` và `loading`. Component này kế thừa
`Omit<CardProps, 'children'>`, nên `title` là một prop hợp lệ —
được kế thừa từ `Card` — nhưng đó là *tiêu đề của thẻ (card header)*, không phải
số liệu thống kê. Một ô được truyền `title` và `total` sẽ hiển thị phần đầu thẻ với một
vùng thống kê trống bên dưới, đó là lý do cặp prop sai này nhìn thoáng qua không thấy bị
lỗi. Trên các vùng chứa (container) hẹp, `StatCard` sử dụng inline
container query (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
khi có `icon`): cột văn bản tự xuống dòng gọn gàng (`minWidth: 0`,
`overflowWrap: 'anywhere'`), các skeleton tải dữ liệu giới hạn ở `maxWidth: '100%'`, và
phần bọc `icon` trang trí (`aria-hidden="true"`) tự động ẩn bên dưới
`10rem`.

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Độ nổi khối trực quan |
| `title` | `ReactNode` | — | Tiêu đề phần đầu thẻ |
| `subheader` | `ReactNode` | — | Tiêu đề phụ phần đầu thẻ |
| `headerAction` | `ReactNode` | — | Vị trí hành động góc trên bên phải phần đầu |
| `actions` | `ReactNode` | — | Hàng nút hành động ở phần chân thẻ |
| `disablePadding` | `boolean` | `false` | Bỏ khoảng đệm nội dung |

`Card` kế thừa `Card` của MUI, nên các prop của MUI (`onClick`, `elevation`,
`sx`, …) được truyền xuyên suốt qua. `CardSection` và `StatCard` cũng được
export. Các thẻ thường được sắp xếp trong `<Grid>` — bản thân `<Card>`
không tự xử lý bố cục.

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
| `src` | `string` | — | URL hình ảnh; dùng chữ cái đầu làm phương án dự phòng |
| `name` | `string` | — | Dùng cho chữ cái đầu + văn bản thay thế (`alt`) |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Chấm chỉ báo trạng thái |
| `badge` | `ReactNode` | — | Huy hiệu ở góc (ví dụ: bộ đếm) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Phương án dự phòng mang tính **tất định (deterministic)** — cùng một tên luôn tạo ra
cùng một màu sắc + bộ chữ cái đầu, nhờ vậy người dùng luôn dễ nhận diện trực quan
ngay cả khi không có ảnh đại diện.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="vi" />

`<Badge>` bọc ngoài MUI Badge (dùng `badgeContent` / `variant="dot"`).
Để phủ bộ đếm lên phần tử, helper `<CountBadge>` (với `count` /
`max`) tiện dụng hơn; `<StatusDot>` hiển thị một chấm
trạng thái độc lập:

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

`max` giới hạn giá trị hiển thị với hậu tố `+` (`99+`);
`variant="dot"` hiển thị một chấm màu không kèm chữ số.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="vi" />

Bảng dữ liệu cấp thấp. Đối với hầu hết bảng trong ứng dụng, hãy ưu tiên
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) hoặc
`<AdminDataTable>` (được re-export từ `components/admin-filters`)
vì chúng bổ sung sẵn lọc, sắp xếp, phân trang và hành động trên hàng.

`<Table>` hoạt động theo cấu hình — truyền `columns` + `data` (đây không phải
kiểu lắp ghép `<TableRow>` / `<TableCell>` như của MUI):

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

Từ Prism 0.4.13, hãy đặt `rowHeader: true` trên cột định danh cho từng bản ghi. Các ô của cột đó trở thành tiêu đề hàng gốc (native row header), giúp trình đọc màn hình nhận diện được bản ghi khi đang đọc một giá trị đo lường ở cột khác.
Component này cũng hỗ trợ các prop `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — hiển thị một
`<tbody>` có nhãn cho mỗi nhóm trên trang hiện tại với các hàng `data-group-header` không thể chọn,
được bỏ qua khi điều hướng bằng phím mũi tên trong `TableViewport` và loại khỏi
số lượng phân trang trong khi vẫn giữ nguyên chỉ số trang gốc trong các callback của hàng),
và `loading` (xem `TableProps`). Cả `Table` và `AdminDataTable` đều sử dụng một
`TableViewport` có giới hạn kích thước, có thể focus bằng bàn phím cùng `scrollLabel` hỗ trợ bản địa hóa.
Thanh phân trang nằm bên ngoài vùng cuộn và tự thích ứng với chiều rộng vùng chứa
(ẩn bộ chọn số hàng mỗi trang khi bỏ qua `onRowsPerPageChange`,
loại bỏ trùng lặp kích thước trang đang hoạt động, và đặt lại roving focus của menu phân trang
khi mở lại);
`maxHeight` giới hạn chiều cao hiển thị các hàng. Các ô tiêu đề cố định (sticky header) sử dụng bề mặt theme mờ đục.
Các hàng có `onRowClick` chấp nhận phím Enter và Space khi chính hàng đó được focus;
các sự kiện bàn phím từ các control lồng bên trong vẫn giữ nguyên hành vi gốc.

Dùng `TableColumn.minWidth` hoặc `sx` của bảng để các cột dễ đọc.
`AdminDataTable` nhận `minWidth` cho bảng và `ColumnDef.minWidth` cho
từng cột riêng lẻ. Đối với bảng MUI tự lắp ghép, hãy tái sử dụng trực tiếp chính viewport đó:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Giữ phần phân trang bên ngoài `TableViewport`. Component này chỉ cung cấp vùng cuộn, chứ không cung cấp dữ liệu
hàng, sắp xếp hay một bản triển khai phân trang thứ hai.

Đối với các phép so sánh số trên cùng một dải giá trị mà cả người dùng trình đọc màn hình và người đọc bình thường
đều cần giá trị chính xác song song với các mốc đánh dấu trực quan, `@omnitron-dev/prism/components/table`
(cũng được re-export từ `@omnitron-dev/prism/components` và gói gốc) export
`ComparisonScale` (kèm `ComparisonScaleProps` và `ComparisonScaleRow`):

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

`ComparisonScale` hiển thị một `<table>` gốc với các tiêu đề hàng, một dải biểu đồ chấm SVG trang trí
(`aria-hidden="true"`), và các giá trị `<bdi>`. Mỗi hàng sử dụng
một trong bốn hình dạng mốc phân biệt (`'circle' | 'square' | 'diamond' | 'triangle'`);
giá trị `0` hiển thị ở đầu dải, `null` hiển thị `missingLabel` (mặc định
`'—'`) không kèm mốc, và các cận không hợp lệ, ID trùng lặp, hình dạng không được hỗ trợ hoặc
giá trị vượt ngoài phạm vi sẽ ném ra `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (cũng
được re-export từ `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` và `@omnitron-dev/prism`) cung cấp một
bảng quản trị phân trang phía máy chủ, có sắp xếp và chọn hàng, được xây dựng trên
`TableViewport` với sự tách biệt trạng thái đọc rõ ràng để các hàng cũ và tổng số
chưa xác thực không bao giờ rò rỉ qua các lần thay đổi truy vấn hoặc quyền hạn.

| Trạng thái | Props | Hành vi hiển thị |
| --- | --- | --- |
| Lần đọc đầu tiên hoặc thay đổi phạm vi | `loading={true}` (được ưu tiên hơn `refreshing`) | Đặt `aria-busy="true"` trên bảng, hiển thị nhãn `role="status"` (`loadingLabel`, mặc định `'Loading data…'`) bên ngoài bảng đang bận, hiển thị các hàng skeleton `aria-hidden`, và ẩn các hàng trước đó, `loadError`, `renderExpanded`, `bulkActions` cùng `TablePagination` (chặn hiển thị sớm tổng số `0–0 of 0`). |
| Đang làm mới cùng một trang đã được cấp quyền | `refreshing={true}` với `data` đã xác nhận (`loading={false}`) | Đặt `aria-busy="true"`, thông báo `refreshingLabel` (mặc định `'Refreshing data…'`) bên ngoài bảng, giữ nguyên các hàng hiện tại và dải trang ở chế độ chỉ đọc, vô hiệu hóa sắp xếp, chọn hàng, điều hướng bàn phím của `TableViewport` và phân trang, ẩn `bulkActions` và `loadError` cục bộ, đặt `inert` trên `<tbody>`, tạm giữ focus bàn phím từ một hàng có khóa (`rowKey` hoặc `row.id != null` / `data-keyed`, giữ các hàng tương tác ở `tabIndex={-1}`) lên `TableViewport` (`[role="region"]`) và khôi phục focus về đúng nút DOM đó sau khi làm mới xong sạch sẽ (hủy khôi phục nếu thay đổi phân trang/sắp xếp, người dùng tương tác hoặc hàng không còn tồn tại), đồng thời chặn thao tác con trỏ, click, change, submit và kích hoạt bằng bàn phím từ các **React portal** bên trong ô hoặc hàng mở rộng (vẫn giữ `Tab` và `Escape` hoạt động để di chuyển focus và đóng). |
| Làm mới khi không có hàng khả dụng | `refreshing={true}` với `data={[]}` | Chỉ hiển thị trạng thái `refreshingLabel` và các skeleton `aria-hidden`; ẩn `emptyMessage`, `loadError`, phân trang và `Previous page`. |
| Truy vấn trống đã xác nhận | `data={[]}`, `total={0}`, `!loading && !refreshing`, không có `loadError` | Hiển thị `<EmptyIcon />` và `emptyMessage` (`role="status"`), không có dải phân trang và sử dụng tiêu đề sắp xếp dạng văn bản thuần không tương tác. |
| Trang sau bị trống | `data={[]}`, `total > 0`, `!loading && !refreshing`, không có `loadError` | Thông báo `paginationLabels.emptyPage` (mặc định `'No rows on this page'`) và hiển thị nút `Previous page` có thể focus (`paginationLabels.previousPage`) khi `page > 0` mà không hiển thị dải trang gây hiểu nhầm. |
| Đọc dữ liệu thất bại | `loadError` khác rỗng, `!loading && !refreshing` | Với `data={[]}`: hiển thị `loadErrorLabels.empty` (`'Could not load this data'`) + chi tiết lỗi, ẩn `emptyMessage` và phân trang, đồng thời giữ `Previous page` ở trạng thái bật khi `page > 0`. Với `data.length > 0`: hiển thị biểu ngữ cảnh báo (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) phía trên các hàng hiện có. |

`AdminDataTable` không lưu bộ nhớ đệm nội bộ cho các trang trước đó. Phần điều khiển phân trang
của nó tự động ẩn bộ chọn kích thước trang khi bỏ qua `onPageSizeChange`,
loại bỏ trùng lặp `pageSize` đang hoạt động và đặt lại focus menu khi mở lại. Chỉ bật
`refreshing` khi người dùng đã xác thực, quyền hạn, không gian làm việc (workspace),
bộ lọc, thứ tự sắp xếp và trang hiện tại **không thay đổi**. Bất cứ khi nào có yếu tố nào trong số đó thay đổi, hãy xóa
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

Wrapper của ApexCharts đi kèm các giá trị mặc định nhận biết theme.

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

`useChart` gộp các phần ghi đè của bạn vào cấu hình mặc định theo theme của Prism
(màu sắc, đường lưới, tooltip, phông chữ). Luôn đi qua hook này
thay vì truyền trực tiếp tùy chọn ApexCharts thô — giúp giữ tính nhất quán về giao diện.

Entry point độc lập `components/chart` giúp tách phần biểu đồ ra khỏi barrel component
chính của ứng dụng. Thư viện vẽ biểu đồ được tải lười (lazy load). Chiều cao dạng số sẽ giữ trước
không gian cho biểu đồ trong lúc tải; phần bọc có thể co giãn bên trong các không gian làm việc flex/grid.
Tooltip và chú giải (legend) kế thừa theme đang hoạt động, bao gồm cả các tiền tố biến CSS
tùy chỉnh. `prefers-reduced-motion` sẽ vô hiệu hóa hiệu ứng chuyển động ngay cả khi mã gọi bật chúng.

Đối với chuỗi thời gian vận hành (operational time series), hãy sử dụng đường thẳng, đơn vị rõ ràng và nhãn thời gian theo giờ địa phương/UTC.
`ChartSeries` chấp nhận `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` và
`Array<{ x: string | number; y: [number, number] | null }>` (cho các khoảng `rangeBar` và
`rangeArea`, trong khi mảng cấp cao nhất `number[]` giữ nguyên dạng số cho biểu đồ tròn/vành khuyên
pie/donut). Dùng `null` (`y: null`) cho các mẫu bị thiếu; không thay thế bằng số 0 hoặc nối liền
các khoảng trống dài. Hãy cung cấp tên trợ năng (`role="img"`, `aria-label`) và một bảng dữ liệu
thay thế khi giá trị chính xác đóng vai trò quan trọng. Các nút chọn phải là các nút thông thường
có thể thao tác bằng bàn phím nằm bên ngoài phần hình ảnh. `ChartLegends` tự động xuống dòng cho các nhãn dài.

Các giá trị `type` được hỗ trợ: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Không có kiểu `column` — hãy dùng `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" hydrate="visible" locale="vi" />

Các slide được truyền vào dưới dạng **children** (không phải prop dạng mảng `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | Kiểu | Mặc định |
| ---- | ---- | ------- |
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

<PrismExample example="lightbox" hydrate="visible" locale="vi" />

Điều khiển trạng thái mở/chỉ số bằng `useLightbox`, sau đó spread
`getLightboxProps()` vào `<Lightbox>` (nhận vào một mảng `slides`).
Không có prop `controller`:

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

Điều hướng bằng bàn phím (các phím mũi tên, Esc), điều khiển thu phóng, ảnh thu nhỏ (thumbnail),
bộ đếm, và các nút tải xuống/chia sẻ tùy chọn.

### Bộ chọn điểm trên bản đồ {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="vi" />

Chọn một điểm trên lớp GeoJSON cục bộ, kéo bản đồ hoặc xóa lựa chọn. Ví dụ này chạy cùng map worker được đóng gói sẵn và dữ liệu riêng của nó.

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

Bổ sung: container giữ tỷ lệ khung hình qua `ratio` (không gây xê dịch bố cục), dự phòng khi lỗi (URL `fallbackSrc` hoặc một `fallback` ReactNode), `overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, được kết xuất ngay cả khi đang hiển thị `fallback` hoặc khi `src`/`srcSet` rỗng), tải lười mặc định (tắt bằng `disableLazy`), và `placeholder` tùy chọn khi đang tải. (`ratio` là tên prop — không phải `aspectRatio`.) Các cập nhật nguồn ảnh (`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`) sẽ tăng thế hệ kết xuất nội bộ để remount đồng bộ thẻ `<img>` bên dưới và bỏ qua các callback `onLoad`/`onError` cũ từ những yêu cầu đã bị thay thế, tránh hiện tượng nháy điểm ảnh cũ qua các lần chuyển đổi nhanh `A → B → A`.

Đối với các bề mặt tải lên hoặc thay đổi ảnh đại diện hay banner có tương tác, hãy import `<ImageAction>` (cùng với `Image` và `ImageWithDefault`) từ `@omnitron-dev/prism/components/image`:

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

`ImageAction` bọc `<Image>` trong một `ButtonBase` hỗ trợ trợ năng với `CameraIcon` căn giữa (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`, `aria-controls`/`aria-describedby`/`aria-haspopup`); hãy đặt mọi thao tác xóa thành một nút anh em thay vì lồng các phần tử tương tác vào bên trong nó.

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

Mỗi thẻ có dạng `{ id, name, slug, postCount, … }`; đám mây thẻ sẽ điều chỉnh kích thước thẻ tỷ lệ thuận với `postCount`. `variant="list"` kết xuất dưới dạng danh sách xếp hạng thay thế. `onTagClick` nhận toàn bộ đối tượng thẻ.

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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Chuỗi đường dẫn điều hướng |
| `heading` | `string` | — | Tiêu đề trang phía trên breadcrumbs |
| `activeLast` | `boolean` | `false` | Giữ mục cuối cùng có thể nhấp |
| `backHref` | `string` | — | Hiển thị mũi tên quay lại trước tiêu đề |
| `action` | `ReactNode` | — | Vị trí thao tác bên phải |
| `linkComponent` | `ElementType` | — | `Link` của router cho điều hướng phía client |

Truyền `linkComponent` (ví dụ `Link` của react-router) để giữ các liên kết breadcrumb điều hướng phía client. Cấp đích đến thực cho các mục cấp trên và để trang hiện tại không có `href`. Trang hiện tại được công bố bằng `aria-current="page"`. Các liên kết quay lại, breadcrumb và liên kết tràn bị thu gọn đều bắt buộc kích thước vùng tương tác tối thiểu `24 × 24` px. Trang này bao gồm bản hiệu chỉnh của Prism giúp cả hai cấp đều dễ đọc trong giao diện đang hoạt động trước khi hydrate.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="vi" />

Menu thả xuống. Kết hợp với `<IconButton>` hoặc bất kỳ nút kích hoạt nào:

`<Menu>` hoạt động theo cấu hình — truyền `items` (một mảng `MenuItemDef[]`), và điều khiển trạng thái mở/neo bằng hook `useMenu`. Không có các component con `<MenuItem>` / `<MenuDivider>`:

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

Cấu trúc mục: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`. Biến thể `<ContextMenu>` cũng được export cho menu chuột phải.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="vi" />

Menu thả xuống nhiều cột dành cho các trang có cấu trúc điều hướng sâu. Component hoạt động theo cấu hình — truyền một mảng `data` (không có component con `<MegaMenuColumn>`). Dùng `MegaMenu` (tự động), hoặc các biến thể tường minh `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Các thẻ gọn cho trung tâm điều hướng. `<NavCard>` điều hướng qua `to` + `linkComponent` (không phải `href`); `icon` là một `ReactNode`. `<NavCardGrid>` tự động xuống dòng dựa trên `minTileWidth` (không dùng số `columns` cố định):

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

Trình tạo thanh điều hướng bên. `<DashboardLayout>` sử dụng nội bộ component này; bạn có thể dùng nó độc lập:

Được điều khiển bởi prop `data` — một mảng các phân mục, mỗi phân mục có `subheader` tùy chọn và một mảng `items` (trạng thái đang chọn được suy ra tự động từ router):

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

Truyền trực tiếp các phần tử icon React, hoặc truyền các khóa icon dạng chuỗi cùng với bảng ánh xạ `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (nếu không có `render.navIcon`, các khóa chuỗi sẽ hiển thị dưới dạng văn bản thuần).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` là các biến thể bố cục tường minh.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="vi" />

Thanh tải ở đầu trang — hiển thị trong quá trình chuyển route. Truyền cho nó `pathname` hiện tại (và tùy chọn `search`) từ router; thanh sẽ hoàn tất khi các giá trị này thay đổi:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (mặc định 100ms) giúp tránh nháy hình khi chuyển trang nhanh.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="vi" />

`<Stepper>` hoạt động theo cấu hình — truyền một mảng `steps` (không có component `<Step>` riêng):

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

Mặc định nằm ngang; truyền `orientation="vertical"` để hiển thị theo chiều dọc. `StepperActions` + `useStepper` đảm nhiệm kết nối các thao tác tiếp theo/quay lại/đặt lại.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="vi" />

Không có component `<Tab>` riêng. Bạn có thể truyền mảng `tabs` gồm `{ value, label, content }`, hoặc kết hợp các phần tử con `<TabPanel>` — `<Tabs>` sẽ dựng dải tab từ `value` / `label` của từng panel và kết xuất panel đang hoạt động. `onChange` nhận trực tiếp giá trị mới.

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

Hook `useTabs` giúp quản lý trạng thái giá trị đang chọn khi bạn cần dùng bên ngoài component.

Các tab không kiểm soát (uncontrolled) sẽ chọn một mục đang được bật. Nếu mọi mục đều bị vô hiệu hóa, sẽ không có panel nào hoạt động. Các tab có kiểm soát (controlled) mà `value` bị thiếu hoặc bị vô hiệu hóa cũng giữ tất cả các panel nội tuyến ở trạng thái không hoạt động. Đối với bản xem trước chỉ đọc hoặc giao diện đang chờ hydrate, hãy giữ lựa chọn trong trạng thái kiểm soát `value` và `onChange` trong khi kết xuất nội dung ban đầu bên ngoài dải tab bị vô hiệu hóa (hoặc thông qua `panelId` bên ngoài); khi bật lại các tab, lựa chọn đó sẽ được kích hoạt. Truyền `panelId` trên một `TabItem` để liên kết tab với một panel bên ngoài khi lược bỏ `content`, và đặt `compactBelow` (`Breakpoint | number`) để đo vùng flex của dải tab (không bao gồm `action`) qua `ResizeObserver` và chuyển sang `NativeSelect` khi nhỏ hơn ngưỡng — chuyển tiêu điểm mượt mà khi đổi chế độ, giữ nguyên lựa chọn mà không kích hoạt `onChange`, đồng thời đổi role của panel sang `role="region"` (các tab có thể đóng vẫn giữ nguyên là tab ở mọi độ rộng).

Để cho phép đóng từng tab riêng lẻ, đặt `closable: true` trên mỗi mục và cung cấp `onClose(value)`. Biểu tượng đóng là một phần của tab đó, và phím **Delete** sẽ gửi yêu cầu đóng khi tab đang có tiêu điểm. Nhấp vào nút đóng không chọn một tab đang không hoạt động. `closeDisabled` tạm ngưng thao tác đóng trong khi vẫn cho phép chọn tab; `closeLabel` cung cấp tên trợ năng đã bản địa hóa. Các tùy chọn tương tự cũng hoạt động trên các phần tử con `TabPanel`. Thao tác đóng là một yêu cầu: bên gọi giữ quyền xác nhận và gỡ bỏ, cũng như chọn tab trong chế độ có kiểm soát. Tiêu điểm sẽ chuyển sang tab khả dụng tiếp theo sau khi gỡ bỏ, hoặc tab liền trước khi đóng tab cuối cùng. Khi tất cả các tab bị gỡ bỏ, bên gọi nên chuyển tiêu điểm vào nút tạo mới hoặc một hành động logic tiếp theo khác. Mặc định các tab vẫn không thể đóng.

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

Bọc nội dung trong `<ScrollSpyProvider>`, đánh dấu từng vùng cần theo dõi bằng `<ScrollSpySection id="…">`, và đọc phân mục đang hiển thị trong khung nhìn từ hook `useScrollSpy()` (`activeId`) để điều khiển thanh điều hướng của bạn. Không có widget điều hướng tích hợp sẵn dạng `<ScrollSpy items={…}>`:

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

Theo dõi phân mục nào đang nằm trong khung nhìn qua `activeId`. Được dùng bởi các trang tài liệu.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="vi" />

Cuộn cửa sổ trở lại đầu trang mỗi khi route thay đổi — truyền `pathname` hiện tại từ router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Component này đặt lại vị trí cuộn khi điều hướng — đây không phải nút nổi "cuộn lên đầu trang". Để làm nút đó, hãy xem hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="vi" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Định kiểu cuộn gốc nhất quán trên các trình duyệt. Với con trỏ chính xác (chuột), thanh kéo sẽ trong suốt khi đứng yên và hiện lên khi di chuột vào container hoặc khi có tiêu điểm bàn phím bên trong. Việc hiển thị này không làm thay đổi kích thước vùng cuộn. Thao tác cảm ứng và chế độ forced-colors vẫn giữ các điều khiển gốc dễ nhận biết.

`autoHide` mặc định là `true`; đặt `autoHide={false}` để luôn hiển thị thanh kéo. `hideScrollbar` vẫn ẩn thanh cuộn một cách tường minh trong khi vẫn giữ khả năng cuộn. CSS nền dùng chung áp dụng cùng hành vi này cho các vùng tràn (overflow) lồng nhau.

## Nhập liệu & biểu mẫu {#input--form}

### `Field` (không gian tên: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="vi" />

`Field` là một **không gian tên** (namespace) gồm các thành phần nhập liệu tích hợp react-hook-form —
bạn sử dụng `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, v.v.,
chứ không phải một phần tử `<Field>` đa hình duy nhất. Mỗi trường đọc dữ liệu từ
`FormProvider` của react-hook-form bao quanh nó thông qua `name`:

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

Mỗi trường văn bản mở rộng các prop của MUI `TextField` cùng với:

| Prop | Kiểu | Ghi chú |
| ---- | ---- | ------- |
| `name` | `string` | Ánh xạ tới trường của react-hook-form (bắt buộc) |
| `rules` | `RegisterOptions` | Quy tắc xác thực react-hook-form cho từng trường |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Kế thừa từ MUI `TextField` |

Khi bạn bọc biểu mẫu trong [`<SchemaProvider>`](./forms.md), các thông báo của
schema Zod sẽ tự động truyền vào các trường (có hỗ trợ i18n); `rules`
ghi đè theo từng trường.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="vi" />

Một chip trạng thái/danh mục nhỏ (không phải thẻ `<label>` của biểu mẫu HTML). Dùng
`color` + `variant` cho các nhãn trạng thái dạng pill; `StatusLabel` và
`BooleanLabel` là các preset có sẵn:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Điểm nhập tách biệt là `@omnitron-dev/prism/components/label`. Các biến thể gồm
`soft` (mặc định), `filled`, `outlined` và `inverted`. Các nhãn `soft` có màu
sẽ đo độ tương phản dựa trên lớp nền bán trong suốt được hòa trộn lên bề mặt
paper của theme, thay vì chỉ so với màu paper đơn thuần. Chúng chọn một sắc độ
đạt độ tương phản tối thiểu 4.5:1 cho văn bản nhỏ, sử dụng thang sắc độ mở rộng của
Prism khi cần thiết. Cơ chế này cũng xử lý các preset có vai trò sắc độ đảo ngược
ở chế độ tối. Các nhãn `inverted` dùng bề mặt màu trắng của chính chúng để so sánh.

Màu sắc vẫn gắn kết với các biến CSS và tiền tố tùy chỉnh của theme. Các bảng màu MUI
thông thường không có sắc độ phù hợp, hoặc các màu thương hiệu chỉ có thể được phân giải
bởi trình duyệt, sẽ dự phòng về văn bản ngữ nghĩa (semantic text). `sx` có thể ghi đè
phần hiển thị; khi thay đổi màu bề mặt hoặc màu chữ, hãy kiểm tra độ tương phản thu được.
Hãy giữ trạng thái bằng chữ đi kèm với màu sắc và sử dụng kích thước chữ dễ đọc bên trong
các biểu đồ/trực quan hóa có thu phóng.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="vi" />

Ô nhập liệu tìm kiếm có debounce kèm nút xóa:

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

Khi `debounce > 0`, `onChange` sẽ được kích hoạt sau bấy nhiêu mili-giây kể từ lúc
người dùng ngừng gõ (hàm nhận chuỗi thô) — giúp bạn không phải
tự gắn `useDebounce` tại từng nơi gọi. Nút xóa được tích hợp sẵn.
`aria-label` đặt tên cho ô nhập liệu độc lập với placeholder của nó;
`clearTooltip` đặt tên cho nút xóa.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="vi" />

`<DateRangePicker>` là một hộp thoại được điều khiển bởi hook
`useDateRangePicker` — hãy spread giá trị trả về của hook vào component này
(các ngày là giá trị Day.js):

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

`variant` nhận giá trị `'input'` (mặc định) hoặc `'calendar'`; truyền
`translations` để bản địa hóa hộp thoại (bao gồm `loading`, `loadError` và
`retry` cho gói `@mui/x-date-pickers` tải theo nhu cầu khi hộp thoại mở lần đầu
— Escape và Cancel vẫn hoạt động trong lúc đang tải, Apply chờ cho đến khi các trường
tải xong và được xác thực, và khi tải thất bại sẽ hiển thị một banner `role="alert"`
kèm nút Retry). `<DateRangeInput>` (biểu mẫu nội tuyến gồm hai trường, mở hộp thoại
khi nhấn Enter hoặc Space và đồng bộ các cập nhật `startDate`/`endDate` từ bên ngoài
ngay cả khi đang tải) cũng được export.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="vi" />

Dành cho các trường nhập "thời lượng bao lâu" (TTL, timeout). Giá trị là khoảng thời gian
**tính bằng giây** (`null` = vĩnh viễn/không xác định):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` nhận giá trị `number | null` (giây). Truyền `labels`
để bản địa hóa các chuỗi đơn vị.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="vi" />

Danh sách chọn quốc gia theo chuẩn ISO 3166 kèm quốc kỳ + tìm kiếm. Thành phần này
**không đi kèm tài nguyên (asset-free)** — phía sử dụng sẽ cung cấp danh sách `options`
(và tùy chọn bộ phân giải `getFlagSrc`); Prism không đóng gói dữ liệu quốc gia nào:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Giá trị / sự kiện thay đổi là mã ISO 3166-1 alpha-2 viết thường.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="vi" />

Trình soạn thảo văn bản đa định dạng (rich-text) và trình hiển thị chỉ đọc dựa trên TipTap.
Prop `toolbar` nhận một **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) hoặc cấu hình
`{ items: [...] }` tường minh — không phải một mảng đơn thuần:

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

Các thay đổi được gửi đồng bộ theo transaction của trình soạn thảo; hãy debounce các thao tác lưu trữ hoặc xem trước tốn kém ở phía host, chứ không debounce bản nháp chính thức.
Các mục thanh công cụ bị vô hiệu hóa chuyển tiếp trực tiếp `disabled` tới `ButtonBase` để các
lệnh không khả dụng được bỏ qua khi điều hướng bằng Tab và không thể kích hoạt;
`useToolbarState` đánh giá độc lập `canUndo` và `canRedo` nên ngăn xếp
hoàn tác rỗng không bao giờ vô hiệu hóa nút làm lại (redo).

Để có kích thước bundle nhỏ hơn khi một route không cần tô sáng cú pháp hoặc chỉnh sửa:

- Import `Editor` từ `@omnitron-dev/prism/components/editor/plain` để dùng
  các preset thanh công cụ tương tự và khối mã thuần có thể chỉnh sửa (giữ nguyên thuộc tính
  ngôn ngữ của khối mã) mà không đóng gói các bộ ngữ pháp lowlight hay bộ chọn
  ngôn ngữ.
- Import `TipTapRenderer` và `registerTipTapNode` từ
  `@omnitron-dev/prism/components/tiptap-renderer` để hiển thị chỉ đọc
  mà không kéo theo các dependency của trình soạn thảo.

Định dạng lưu trữ là tài liệu JSON của TipTap — dễ di chuyển giữa
chế độ sửa/xem, có thể lập chỉ mục cho tìm kiếm toàn văn, an toàn hơn HTML thô.
(Tên export của trình hiển thị là `TipTapRenderer` — lưu ý chữ T viết hoa.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="vi" />

Sử dụng điểm nhập chuyên biệt để hiển thị các tài liệu TipTap, Markdown hoặc HTML đã lưu. Import stylesheet một lần ở điểm vào ứng dụng nếu nội dung có mã được tô sáng cú pháp. Trình hiển thị sẽ tự chọn định dạng dựa trên nội dung nhận được.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Các prop: `content`, `compact`, `className`, `sx`,
`markdownComponents` và `routerLinkComponent` (truyền một
`Link` tích hợp router để giữ các liên kết nội bộ ở phía client).

Khi kết xuất Markdown và HTML đã làm sạch mà không cần các bộ ngữ pháp tô sáng cú pháp,
hãy import `MarkdownView` (cùng `MarkdownProps`) từ
`@omnitron-dev/prism/components/markdown-view` — thành phần này chạy `rehypeRaw` →
`rehypeSanitize` → các `rehypePlugins` tùy chỉnh, đồng thời hỗ trợ `embeddedMedia="text"`
và tùy chọn `math` (tải lười KaTeX cùng
`@omnitron-dev/prism/components/research/styles.css` cho `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` và các khối fenced `math`/`latex`/`tex` trong khi vẫn bảo vệ
các giá trị tiền tệ như `\$5` và sao chép mã TeX sạch khi copy vào clipboard)
mà không bao gồm `rehype-highlight` (`Markdown` trong `content-renderer` bọc
`MarkdownView` kèm tô sáng cú pháp và dùng chung prop `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="vi" />

Bảng lệnh kiểu `Cmd+K`. Component tự quản lý trạng thái mở thông qua
`triggerKey` (mặc định là `'k'` + phím meta của nền tảng) — chỉ cần truyền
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

Mỗi hành động có dạng `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Tìm kiếm mờ (fuzzy-match) theo tiêu đề + từ khóa; điều hướng bằng
phím mũi tên + Enter; Esc để đóng. Truyền `open` / `onOpenChange` để dùng
chế độ có kiểm soát (controlled mode).

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="vi" />

Thanh công cụ bộ lọc phía trên các bảng quản trị — hỗ trợ các loại bộ lọc `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Trạng thái được quản lý tập trung:
khai báo `filters` (một `FilterConfig[]`), lưu giữ một đối tượng `values` duy nhất và cập nhật
thông qua một hàm `onChange`:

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

Mỗi bộ lọc có cấu trúc `{ key, type, label, options?, … }`. Module này
cũng export `AdminDataTable`, `StatusChip` và `AmountCell` cho
các giao diện bảng quản trị (hoặc chỉ import riêng `AdminDataTable` từ
`@omnitron-dev/prism/components/admin-filters/admin-data-table` và riêng `StatusChip`
từ `@omnitron-dev/prism/components/admin-filters/status-chip` để không kéo
toàn bộ thanh công cụ bộ lọc và barrel icon vào chunk của một route). Truyền
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) trên
`AdminDataTable` để bản địa hóa các hộp kiểm chọn hàng và thông báo lựa chọn.
(Không có export `<AdminFilters>` và không có tính năng
lưu dưới dạng chế độ xem tích hợp sẵn.) Các điều khiển tự động xuống dòng trong phạm vi chiều rộng khả dụng. Bộ lọc `search`
giãn ra để tận dụng không gian trống; các điều khiển chọn (select) và khoảng (range) co lại trước khi
bị tràn. Hãy sử dụng một trường tìm kiếm có debounce cho mỗi thanh công cụ.

Khoảng ngày lưu `<key>From` và `<key>To`; khoảng số lưu `<key>Min` và
`<key>Max`. Việc cập nhật khoảng ngày phát ra cả hai đầu mút trong một lần gọi `onChange`, giữ nguyên
các giá trị bộ lọc khác. Truyền `dateRangeTranslations` và
`dateRangePickerTranslations` trên `<FilterToolbar>` để bản địa hóa các ô nhập `date-range`
và popover lịch; một `placeholder` riêng trên từng mục `date-range`
sẽ ghi đè placeholder chung của khoảng ngày. Một khoảng không đầy đủ (chỉ có một đầu), bao gồm
cả giá trị số 0, vẫn được tính là đang hoạt động và có thể đặt lại. `onReset` cho phép phía host khôi phục
các giá trị mặc định của riêng mình.

## Bố cục & tiện ích {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="vi" />

Bảng điều khiển bên — trái, phải, trên, dưới:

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

Dùng `width` cho các neo trái/phải và `height` cho trên/dưới
(không có prop `size` đặt sẵn). Các biến thể thông qua prop `variant`:
- `temporary` (mặc định) — phủ lên trên, đóng khi nhấp vào nền mờ
- `persistent` — đẩy nội dung sang một bên
- `permanent` — luôn hiển thị

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="vi" />

Một wrapper nội dung xếp dọc (`gap` nhất quán giữa các phần,
tùy chọn `fill`). Nó **không** render phần đầu trang gồm tiêu đề/breadcrumb —
hãy kết hợp `<Breadcrumbs>` + một tiêu đề phía trên nó, hoặc dùng một
layout. Đối với breadcrumb, hãy dùng component `<Breadcrumbs>` độc lập
(ở trên):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="vi" />

Dùng `DocSidebar` cho danh sách trang và `DocSectionNav` cho các tiêu đề trong trang
hiện tại. Gán cho mỗi trang một ID ổn định và một `href` để có thể mở ở tab khác.
Truyền ID của trang hiện tại vào `activeId`. Đối với chương chỉ dùng để nhóm các chủ đề,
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
trang hiện tại. Một mục lục tùy chỉnh cũng có thể dùng hành vi tương tự.
Đặt phần tử gốc của nó **bên trong** một thẻ `nav` hoặc `aside` có thể cuộn. Dùng một
tiêu đề ổn định và ID mục đầu tiên giống nhau trên server và client.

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
phía server trả về một đối tượng rỗng khi không có bộ render thu thập hoặc khi
bị vô hiệu hóa. Khi tắt script, liên kết hiện tại vẫn được đánh dấu và sử dụng được.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="vi" />

`<Accordion>` hoạt động theo cấu hình — truyền một mảng `items` (không có
component con `<Accordion.Item>`). Mặc định chỉ mở một mục tại một thời điểm; truyền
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

Cấu trúc của item: `{ id, title, subtitle?, content, icon?, disabled? }`.
Một wrapper tiện ích `<SimpleAccordion>` cũng được export; nó gán
`id` và `aria-controls` xác định dựa trên `useId()` lên `AccordionSummary`
trong khi vẫn giữ nguyên mọi `id` deep-link bên ngoài qua quá trình SSR và hydration.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="vi" />

Mô-đun `animate` export `AnimateBorder` — một `Box` có
viền gradient chuyển động — và `MotionLazy`, một provider
tải lười các tính năng framer-motion (không có wrapper hiệu ứng xuất hiện chung
kiểu `<Animate type="fade-up">`):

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

Nhúng trực tiếp một SVG và áp dụng màu thông qua CSS mask (mặc định dùng
`currentColor` — có thể truyền bất kỳ màu CSS nào, ví dụ một theme
token qua `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Giúp bạn đổi màu biểu tượng mà không cần xuất nhiều bản sao theo từng màu.

### Ngăn kéo cài đặt — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="vi" />

Ngăn kéo cài đặt trong ứng dụng (chế độ giao diện, bố cục, bảng màu cài sẵn).
Bọc ứng dụng trong `<SettingsProvider>`, gắn `<SettingsDrawer>`
một lần và mở nó thông qua hook `useSettingsDrawer` — không có
component `<Settings>` đơn lẻ nào với các prop `open`/`onClose`:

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

Trạng thái được quản lý bởi store cài đặt của Prism (`useSettingsStore`
từ `@omnitron-dev/prism/state`) — được lưu bền vững vào localStorage. Truyền `labels`
lên `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`) để bản địa hóa tiêu đề ngăn kéo
(được gắn vào `aria-labelledby` của paper), các nút điều khiển bảng và tên chế độ giao diện.

### Nhật ký thay đổi — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="vi" />

Render một dòng thời gian các thay đổi (không có component `<Changelog>`
đơn lẻ — hãy kết hợp `<ChangelogTimeline>` gồm các
component con `<ChangelogEntry>`):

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

## Khả năng truy cập — trên toàn danh mục {#accessibility--across-the-catalog}

Mọi component tương tác đều có:

- **Quản lý tiêu điểm** — `useFocusTrap` trong modal/drawer,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) khi đóng.
- **Điều hướng bằng bàn phím** — đầy đủ tính năng cho menu, tab,
  stepper, bảng lệnh, lightbox.
- **Vai trò ARIA** — các thuộc tính `role` / `aria-*` chính xác.
- **Văn bản cho trình đọc màn hình** — helper kiểu dáng `srOnly`, `SkipLink` và
  `announceToScreenReader` (`@omnitron-dev/prism/core`) cho các nút chỉ có biểu tượng
  và chỉ báo trạng thái.
- **Giảm chuyển động** — hiệu ứng chuyển động tôn trọng `prefers-reduced-motion`.

Các nút bấm / ô nhập liệu / hộp chọn kế thừa nền tảng khả năng truy cập
của MUI v9, đạt chuẩn WCAG 2.1 AA ngay từ đầu.

## Refs (React 19) {#refs-react-19}

Mỗi component của prism đều công khai phần tử DOM bên dưới thông qua
prop `ref` tiêu chuẩn. React 19 định tuyến `ref` trực tiếp qua props —
**không có wrapper `forwardRef`** nào làm lớp trung gian,
và phía gọi cũng không cần `React.forwardRef`.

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

Các component công khai imperative handle sẽ gắn kiểu handle
thông qua trường `ref?: Ref<HandleType>` trên interface props của chúng —
cú pháp sử dụng tại nơi gọi hoàn toàn giống nhau, không cần thủ tục `useImperativeHandle`
rườm rà ở phía sử dụng.

## Slot props trong MUI v9 {#mui-v9-slot-props}

Đối với các component hỗ trợ slot (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), prism re-export API `slotProps` của MUI v9.
Các dạng cũ `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
vẫn hoạt động để tương thích ngược nhưng sẽ phát ra cảnh báo lỗi thời (deprecation warning)
trong chế độ dev của MUI v9 — hãy chuyển sang `slotProps={{ input: { … } }}`, v.v.
mỗi khi bạn chỉnh sửa các nơi sử dụng.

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
(`BackdropProps` → `slotProps.backdrop`) và Autocomplete
(`componentsProps` → `slotProps`).

## Import component {#per-component-subpaths}

Dùng barrel của component cho các control bên dưới. Trang [chỉ mục gói](../../reference/api-index.mdx) liệt kê các điểm đầu vào riêng biệt cho các tính năng lớn hơn, chẳng hạn như bản đồ và trình soạn thảo nghiên cứu.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Các thành phần khác được export {#also-exported}

Những thành phần này được export từ `@omnitron-dev/prism/components` và chưa có mục riêng
tại đây. Chúng được liệt kê kèm chữ ký thực tế thay vì các ví dụ tự đặt — phần
còn thiếu chỉ là thông tin xác nhận sự tồn tại của chúng.

### Danh sách và bố cục {#lists-and-layout}

| Component | Chữ ký | Mô tả |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Danh sách ảo hóa (windowed list) xây dựng trên `@tanstack/react-virtual`. Đo kích thước hàng khi mount, nên **hỗ trợ chiều cao thay đổi** và một hàng có thể mở rộng mà không làm hỏng thao tác cuộn. Giữ `getKey` ổn định và truyền một mảng `items` mới khi sắp xếp lại để các phép đo hàng đã cache được giữ nguyên qua các lần cuộn và các lần render lại không liên quan của component cha. Đặt `maxHeight` khi phần tử cha không bị giới hạn chiều cao, ví dụ bên trong Dialog (áp dụng `contain: 'content'` thay vì `'strict'` để các viewport tự động tính chiều cao vẫn hiển thị). `onEndReached` đo khoảng cách cuộn thực tế so với `loadMoreThreshold` và kích hoạt một lần cho mỗi lần chạm ngưỡng (và kích hoạt lại khi phần đuôi mới nối thêm vẫn nằm trong phạm vi) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Bọc mỗi phần tử con trực tiếp trong một ô lưới |
| `ContentRoot` | styled `div` | Container kiểu chữ mà trình render nội dung hiển thị vào |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Điều hướng tài liệu](#doclayout) với thanh thu gọn (compact rail) tùy chọn |

### Nội dung {#content}

| Component | Chữ ký | Mô tả |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (trong `@omnitron-dev/prism/components` và `content-renderer`) bổ sung tô sáng cú pháp; `MarkdownView` chỉ được export **duy nhất** từ `@omnitron-dev/prism/components/markdown-view` (không có trong `@omnitron-dev/prism/components`) và render Markdown + HTML đã làm sạch mà không cần bộ ngữ pháp tô sáng; cả hai đều nhận `math` để tải lười KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Một emoji từ bộ biểu tượng mà không cần tải tập dữ liệu của bộ chọn (subpath độc lập `@omnitron-dev/prism/components/emoji`; trạng thái lỗi Twemoji SVG được cô lập theo từng ký tự `native`) |
| `FlagIcon` | `{ code, … }` | Quốc kỳ, được sử dụng bởi `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` tự động chuyển sang biểu tượng dự phòng khi nguồn ảnh bị lỗi |

### Phản hồi và lớp phủ {#feedback-and-overlays}

| Component | Chữ ký | Mô tả |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Cảnh báo nằm trong luồng nội dung thay vì ở mép trang. Với lỗi biểu mẫu, xem quy ước tại [Biểu mẫu](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar không cần provider — dành cho bề mặt không có `<PrismProvider>` phía trên |
| `CustomPopover` | `{ … }` | Popover mà `usePopover()` được xây dựng để phục vụ |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Nhóm ảnh đại diện xếp chồng lên nhau kèm bộ đếm số lượng bị tràn |

### Biểu đồ {#charts}

| Component | Chữ ký | Mô tả |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Các hàng chú giải, có thể sử dụng tách biệt với biểu đồ |
| `ChartLoading` | `{ sx, className, type }` | Khung xương chờ tải (skeleton) có hình dạng biểu đồ |

### Thành phần nội bộ của điều hướng {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` và `NavSectionMini`
là API điều hướng và đã được tài liệu hóa ở trên. Các thành phần cấu tạo nên chúng —
`Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — đều được
export để dự án có thể xây dựng một kiểu điều hướng mà bốn cấu hình sẵn không
đáp ứng. Chỉ nên dùng đến chúng trong trường hợp đó; các cấu hình sẵn đã tích hợp sẵn hành vi
khả năng truy cập.

### Ở nơi khác {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` và `MapCoverageLayer` có trang riêng tại:
[Bản đồ](./maps.md). Các trường nhập liệu `Field.*` nằm trong [Biểu mẫu](./forms.md).

## Tài liệu nghiên cứu {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

`@omnitron-dev/prism/components/research` bổ sung một luồng xử lý bảo toàn mã nguồn theo hướng Markdown → tài liệu có kiểu → React (và export `ResearchDiagram` độc lập hỗ trợ `embeddedMedia?: 'inline' | 'text'` để chỉ chấp nhận các lưu đồ thuần văn bản nghiêm ngặt trước khi tải Mermaid, đồng thời giữ nguyên các engine không phải Mermaid dưới dạng khối mã nguồn). Hãy import `@omnitron-dev/prism/components/research/styles.css` một lần. Thư viện này hỗ trợ GFM, neo tiêu đề Unicode ổn định, các khối chú thích (admonitions), tab, KaTeX và sơ đồ Mermaid nghiêm ngặt. `parseResearchMarkdown(source, documentId)` trả về cây tài liệu, dàn ý tiêu đề và các thông tin chẩn đoán; thuộc tính của nút vẫn giữ nguyên vị trí trong mã nguồn.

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

Sử dụng `$...$` / `$$...$$` cho công thức toán học, khối rào `mermaid` cho sơ đồ, và khối rào `prism` chứa `{"type":"quantity","version":1,"props":{"value":3}}` cho một widget đã đăng ký. `:::note`, `:::warning`, và `:::tabs` với `:::tab{label="..."}` lồng bên trong sử dụng cú pháp directive. Các widget tùy chỉnh là những React component thông thường thuộc quyền sở hữu của host với bước kiểm tra tính hợp lệ của prop có phiên bản rõ ràng. Mã nguồn không thể import JavaScript, đăng ký component hay cấp quyền truy cập. Các registry thuộc về từng tài liệu riêng lẻ, không thuộc về trạng thái toàn tiến trình. `TipTapRenderer` cũng cung cấp `nodeRenderers` và `inheritRegisteredNodes`; các đăng ký toàn cục hiện có vẫn được hỗ trợ mặc định, trong khi `ResearchDocument` tắt tính năng kế thừa này.

HTML thô và các cấu trúc không được hỗ trợ được giữ ở trạng thái vô hiệu (inert) kèm theo thông tin chẩn đoán mã nguồn. Các engine sơ đồ không được hỗ trợ vẫn giữ nguyên mã nguồn của chúng; Pintora không bị diễn giải thành Mermaid. TeX chạy với chế độ tin cậy bị tắt cùng các giới hạn về mở rộng và kích thước. Mã nguồn Mermaid không thể thay đổi cấu hình của bộ kết xuất; SVG đã kết xuất được làm sạch và hiển thị dưới dạng ảnh SVG cô lập, giữ nguyên các kiểu bố cục mà không chèn CSS do tài liệu kiểm soát vào trang. Các phần tử chủ động và liên kết bị loại bỏ; ranh giới ảnh của trình duyệt vô hiệu hóa việc thực thi script và tài nguyên bên ngoài. Các thay đổi về theme được tuần tự hóa. Sơ đồ được căn giữa tối đa theo chiều rộng tự nhiên và thu nhỏ xuống 75% trên màn hình hẹp trước khi cuộn ngang; các bộ kết xuất tùy chỉnh có thể tái sử dụng `diagramMediaStyle(viewBox, fit)` và `useDiagramFontRevision(fontFamily)` từ `@omnitron-dev/prism/components/doc-layout`. Truyền `sourceProfile="docusaurus"` khi kết xuất nội dung sử dụng neo tiêu đề `{#id}` tường minh, liên kết phân mảnh có namespace, và callout kiểu Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, các callout lồng nhau có thêm dấu hai chấm, các thẻ mở không khớp theo nghĩa đen, các khối rào nguyên vẹn bên trong code/math/HTML thô, và các callout nằm ngay sau một chú thích HTML hoàn chỉnh hoặc một thẻ `<div>` ghép cặp đơn giản). Để kết xuất các tin nhắn riêng tư hoặc không đáng tin cậy, `Markdown` từ `@omnitron-dev/prism/components/content-renderer` và `MarkdownView` từ `@omnitron-dev/prism/components/markdown-view` hỗ trợ `embeddedMedia="text"` để hiển thị mô tả hình ảnh trong khi vẫn giữ cho các liên kết thông thường có thể nhấp được. Các giới hạn về nguồn/AST/khối/cạnh giới hạn đầu vào được chấp nhận, **không giới hạn thời gian thực thi**: Mermaid chạy trên luồng chính của trình duyệt. Các widget do host sở hữu phải độc lập tuân thủ các chính sách về khả năng truy cập, tài nguyên, mạng và quyền hạn của host. Bộ kết xuất này chỉ đảm nhiệm phần trình bày, không thực hiện kiểm tra chứng minh (proof checking) hay ngữ nghĩa chứng minh đặc thù miền. Host nắm quyền sở hữu đối với danh tính phiên bản bất biến, xác minh digest, phân quyền và xuất bản. Các khối không xác định hoặc bị lỗi sẽ giữ nguyên mã nguồn thay vì giả mạo như thể đã xác minh thành công.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Một trình soạn thảo khoa học hướng khối sử dụng Tiptap/ProseMirror và cùng hợp đồng Markdown, công thức toán, sơ đồ và widget như `ResearchDocument`.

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

`initialSource` được thiết kế có chủ đích chỉ dùng cho giá trị khởi tạo, không phải là một chuỗi được kiểm soát (controlled string) sau mỗi lần gõ phím. Hãy thay thế React `key` khi tải một ấn bản khác hoặc khi hòa giải xung đột một cách tường minh. `onChange` nhận một `ResearchSnapshot` bất biến đồng bộ (`format`, `blocks`, `getSource()`); thao tác lưu không phải chờ một bản cập nhật bị debounce. Hãy lưu trữ Markdown trả về, không lưu JSON nội bộ của ProseMirror. Host chịu trách nhiệm quản lý phiên bản, phân quyền, yêu cầu lưu, xung đột và cộng tác.

| Prop | Mục đích |
| ---- | ------- |
| `initialSource` | Markdown khởi tạo. Mã nguồn gốc được giữ nguyên cho các khối không thay đổi. |
| `onChange` | Snapshot giao dịch; hãy giữ snapshot mới nhất trong một ref để tránh kết xuất lại toàn bộ ứng dụng. |
| `ref` | `getSnapshot()`, `focus()`, và `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Khóa cả các điều khiển lẫn bề mặt có thể chỉnh sửa. |
| `maxSourceLength` | Giới hạn độ dài mã nguồn tính theo đơn vị mã UTF-16, bị ràng buộc bởi giới hạn toàn cục của bộ phân tích cú pháp nghiên cứu. |
| `labels`, `previewLabels` | Nhãn cho các điều khiển trình soạn thảo và nhãn xem trước khoa học dùng chung. |
| `widgets` | Registry `ResearchWidgets` tường minh, có phạm vi giới hạn. |
| `insertions` | Các công thức chèn khối `{ id, label, source, keywords? }` bổ sung do host cung cấp. |
| `blockControls` | Hiển thị một lề điều khiển khối theo ngữ cảnh (mặc định `true`). Các lệnh bàn phím vẫn khả dụng khi ẩn. |
| `className`, `sx` | Tùy chỉnh trình bày tương thích với theme. |

Gõ `/` trong một đoạn văn trống để mở bảng chọn chèn khối. Tiêu đề, danh sách, danh sách tác vụ, mã nguồn, phương trình nội tuyến và bảng GFM thuần đều có cấu trúc có thể chỉnh sửa. Phương trình dạng khối, sơ đồ, widget đã đăng ký và cú pháp không được hỗ trợ sẽ giữ nguyên mã nguồn dưới dạng các khối nguyên tử đi kèm bản xem trước khoa học và hộp thoại mã nguồn. Lề theo ngữ cảnh cung cấp chức năng chèn và menu khối tại khối đang được trỏ chuột hoặc đang được chọn. Kéo tay nắm để sắp xếp lại thứ tự; sử dụng menu trên các thiết bị cảm ứng. Phím tắt Ctrl/Command + Alt + Lên/Xuống di chuyển khối hiện tại mà không cần con trỏ chuột. Cả ba luồng thao tác đều dùng chung các giao dịch ProseMirror dựa trên danh tính, từ chối các danh tính cũ và bảo toàn vị trí con trỏ bên trong đoạn văn được di chuyển. Mỗi thao tác khối rời rạc là một bước hoàn tác độc lập, tách biệt khỏi việc gõ phím liền kề. Các nhãn `blockMenu` và `dragBlock` có thể bản địa hóa. Chỉ có một lề điều khiển được gắn cho toàn bộ tài liệu; nội dung khoa học không bị sao chép vào một cây DOM có thể chỉnh sửa thứ hai. Các thao tác chỉnh sửa toàn bộ tài liệu và chỉnh sửa mã nguồn khối là những thao tác tường minh. Chuyển sang `readOnly` sẽ đóng các hộp thoại chỉnh sửa đang mở và khóa các lệnh giao dịch. Các khoảng gộp bảng không được hỗ trợ và các thao tác vượt ngân sách sẽ bị từ chối, chứ không bị làm phẳng hay cắt bớt một cách âm thầm; nếu một bộ lọc ProseMirror từ chối giao dịch chỉnh sửa tài liệu, mã nguồn khối hoặc liên kết, trình soạn thảo sẽ phát ra sự kiện `source_rejected` và giữ hộp thoại mở nguyên vẹn với dữ liệu đầu vào của người dùng.

Các khối không bị tác động sẽ bảo toàn ký tự xuống dòng và cú pháp gốc. Các khối được hỗ trợ sau khi chỉnh sửa sẽ được tuần tự hóa với cơ chế thoát ký tự của Markdown. Đây **không** phải là cam kết bảo toàn chính xác từng byte sau mọi lần chỉnh sửa: việc truyền qua clipboard HTML có thể chuẩn hóa Markdown thông thường. Các nguyên tử công thức, mã nguồn khoa học mờ đục và định dạng được hỗ trợ vẫn được giữ lại. Các liên kết kiểu tham chiếu, bảng được căn chỉnh và các cấu trúc chưa biết vẫn giữ nguyên dạng khối mã nguồn thay vì bị xấp xỉ hóa gây mất mát dữ liệu. ID khối theo phiên làm việc không phải là ID xuất bản hay ID trích dẫn ổn định; hãy lưu giữ danh tính ấn bản bất biến và bộ định vị mã nguồn trong mô hình của ứng dụng.

Các bản xem trước khoa học được kích hoạt khi ở gần khung nhìn. React không kết xuất lại tài liệu cha cho mỗi giao dịch; quá trình tuần tự hóa của các khối không thay đổi được lưu vào bộ nhớ đệm theo nút ProseMirror bất biến. Việc tuần tự hóa và kiểm tra cấu trúc vẫn có chi phí tỷ lệ thuận với kích thước tài liệu, và các React node view cũng có chi phí riêng. Hãy đo lường độ trễ đầu vào của trình duyệt tách biệt với quá trình phân tích cú pháp hoặc tuần tự hóa; không có đảm bảo nào về việc chỉnh sửa theo thời gian hằng số hay kích thước tài liệu tùy ý.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

Một bề mặt React Flow có thể cấu hình cho các quan hệ tri thức có kiểu. Mô hình dữ liệu độc lập với tọa độ nút của React Flow. Một quan hệ là một nút hạng nhất (first-class node) với các lần xuất hiện đầu vào và đầu ra có tên và có thứ tự; nó không bị làm phẳng thành các cạnh ghép đôi không liên quan.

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

Component này không chứng thực quan hệ. Host quyết định liệu nó biểu diễn trích dẫn, giả thuyết, suy dẫn hay một quan hệ khác. Các thành phần tham gia lặp lại ở các vai trò khác nhau được bảo toàn, và đồ thị cho phép tồn tại chu trình. Bước kiểm tra tính hợp lệ đầu vào sẽ từ chối các danh tính trùng lặp và các tham chiếu treo. ID thực thể và ID quan hệ có các namespace độc lập.

| Prop | Mục đích |
| ---- | ------- |
| `data` | `KnowledgeGraphData` chứa các thực thể và các quan hệ. |
| `visibleBudget` | Số lượng nút thực thể + quan hệ hiển thị tối đa; mặc định 300. |
| `labels` | Các điều khiển, hướng dẫn và thông tin chẩn đoán đã được bản địa hóa. |
| `onSelect` | Lựa chọn thực thể hoặc quan hệ, bao gồm cả việc bỏ chọn. |
| `layout` | Tọa độ do host cung cấp cho một `KnowledgeProjection`. |
| `onLayoutChange` | Tọa độ trực quan sau khi kéo thả; không phải là một đột biến đồ thị ngữ nghĩa. |
| `renderDetails` | Trình kiểm tra của host cho đối tượng đang được chọn. |
| `height` | Chiều cao bản đồ, mặc định 560px. |
| `edgeLabelGap` | Khoảng cách tối thiểu trong không gian canvas giữa các nhãn vai trò đã đo và các nút; mặc định 8. |
| `edgeLabelMaxWidth` | Chiều rộng tối đa của nhãn trước khi xuống dòng, tính theo đơn vị canvas; mặc định 240. |
| `className`, `sx` | Tích hợp tạo kiểu và theme. |

Chỉ mục có thể tìm kiếm và bản đồ dùng chung trạng thái lựa chọn. Nút mở rộng sẽ mở một không gian làm việc toàn màn hình dễ truy cập, trong đó hộp thoại lấy tên truy cập từ tiêu đề đồ thị đang hiển thị (`aria-labelledby`) trong khi vẫn giữ nguyên lựa chọn và bố cục; nhấn Escape hoặc Thu gọn sẽ đóng hộp thoại và khôi phục tiêu điểm bàn phím về nút mở rộng (`labels.title`, `labels.expand` và `labels.collapse` bản địa hóa các điều khiển này). Các điều khiển chỉ mục hỗ trợ truy cập bằng bàn phím và chế độ xem danh sách cung cấp phương án thay thế cho điều hướng không gian. Một vùng lân cận có giới hạn chỉ chấp nhận một quan hệ khi đi kèm đầy đủ tất cả các điểm đầu cuối của nó. Giao diện người dùng báo cáo tường minh các quan hệ bị lược bỏ. Một đồ thị lớn bắt đầu bằng một chỉ mục để người dùng chọn vùng lân cận từ đó; việc thiếu một cạnh trên chế độ xem đó không đồng nghĩa với việc không có mối quan hệ. Chỉ truyền dữ liệu đã được cấp quyền: ngân sách trình bày này không phải là cơ chế kiểm soát truy cập, giới hạn lưu trữ hay giải pháp thay thế cho phân trang phía máy chủ. Lưới mặc định là một bố cục khởi đầu tất định, không phải là một thứ tự nhân quả. Hãy sử dụng `entityNodeId` và `relationNodeId` khi cung cấp tọa độ.

Các nhãn vai trò dùng chung một lớp định vị đã được đo đạc. Mọi lần xuất hiện có thứ tự đều giữ nguyên toàn bộ văn bản và danh tính của nó, bao gồm cả các thành phần tham gia lặp lại. Prism đo hộp nhãn đã kết xuất, ngắt dòng các vai trò dài, và đặt các hộp tránh xa các nhãn và nút khác. Các nhãn bị dịch chuyển có một đường dẫn nét đứt nối về điểm giữa của đường dẫn riêng chúng. Cách định vị mang tính tất định đối với hình học đã đo; nó không khẳng định một bố cục tối ưu toàn cục hay mã hóa mức độ ưu tiên ngữ nghĩa thông qua vị trí.

Component sẽ tính toán lại vị trí khi đường dẫn, văn bản, phông chữ hoặc kích thước nút thay đổi. Thao tác lia và thu phóng biến đổi trên cùng một hình học không gian chung. Điều khiển vừa khung nhìn bao gồm cả các nhãn nằm ngoài giới hạn nút; các chỉnh sửa tiếp theo vẫn bảo toàn khung nhìn hiện tại của người dùng. Mọi cạnh được chấp nhận đều duy trì trạng thái gắn để cơ chế cắt tỉa theo khung nhìn không thể âm thầm loại bỏ các vai trò hoặc làm thay đổi vị trí của chúng. `visibleBudget` vẫn giới hạn phép chiếu liên thuộc được chấp nhận. Chọn một đường nối để kiểm tra quan hệ của nó cùng danh sách cổng đầy đủ theo thứ tự; chỉ mục có thể tìm kiếm vẫn là một lựa chọn thay thế bằng bàn phím. Sử dụng `useKnowledgeNavigation` từ `@omnitron-dev/prism/components/knowledge-graph` để quản lý điều hướng vùng lân cận lồng nhau (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) mà vẫn bảo toàn tiêu điểm.

### Lựa chọn engine và phạm vi {#engine-choices-and-scope}

Trình soạn thảo khoa học mở rộng stack Tiptap/ProseMirror hiện có, tránh tạo ra một mô hình tài liệu thứ hai không tương thích. BlockNote cung cấp trải nghiệm block dựng sẵn trên ProseMirror; Lexical cung cấp một hệ thống trạng thái trình soạn thảo và plugin khác; Slate/Plate, Milkdown, Editor.js và Quill đưa ra các hợp đồng tích hợp khác nhau. Không giải pháp nào tự động nhanh hơn cho khối lượng công việc này. Hướng tiếp cận được chọn giữ thiết kế MUI thuộc quyền kiểm soát của host trong Prism, khả năng bảo toàn Markdown và kết xuất khoa học dưới cùng một hợp đồng. [Hướng dẫn hiệu năng](https://tiptap.dev/docs/guides/performance) của Tiptap là cơ sở cho các transaction subscription và việc kết xuất React cô lập.

React Flow được dùng cho các sơ đồ quan hệ tương tác có thể kiểm tra. [Hướng dẫn hiệu năng](https://reactflow.dev/learn/advanced-use/performance) của thư viện này là cơ sở cho các node component ổn định, các projection được memoize và các góc nhìn giới hạn phạm vi. Các trình kết xuất Canvas hoặc WebGL như Cytoscape hoặc Sigma vẫn là lựa chọn khả thi ở cấp host cho các tổng quan tập hợp sau khi đo đạc quy mô thực tế. Component hiện tại không phải là một canvas triệu node không giới hạn hay một engine suy luận ngữ nghĩa. Cả hai component đều hỗ trợ nhãn, dữ liệu, chính sách và extension registry thuộc sở hữu của ứng dụng; không component nào yêu cầu một domain backend cụ thể.

Trình soạn thảo nghiên cứu của Prism là một giao diện được triển khai độc lập trên nhân mở Tiptap/ProseMirror. Nó không bao gồm template Tiptap Notion trả phí. Kiểu tương tác theo block không phải là định dạng lưu trữ hay mô hình chứng minh. Cộng tác thời gian thực, định danh block bền vững, bản nháp ngoại tuyến, các lệnh ngữ nghĩa theo miền cụ thể và kiểm tra chứng minh đều yêu cầu giao thức host tường minh và không được suy ra từ các điều khiển block. Bộ kiểm thử chấp nhận trên trình duyệt bao phủ thao tác kéo thực tế, di chuyển bằng bàn phím, bố cục tối hẹp, khả năng truy cập và các snapshot mã nguồn được tuần tự hóa chính xác. Một mẫu gõ 2000 block riêng biệt ghi nhận thời gian từ beforeinput đến animation frame; đây là các phép đo chẩn đoán cục bộ, không phải chỉ số INP thực địa hay tuyên bố trình soạn thảo nhanh nhất.

### Các component được export bổ sung {#additional-exported-components}

| Component / helper | Entry point | Mục đích |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Bộ chọn emoji có thể tìm kiếm (tập dữ liệu ~80 kB gz; import qua subpath riêng để giới hạn phạm vi theo route) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Trình kết xuất ký tự emoji đơn lẻ không kèm danh mục tìm kiếm của bộ chọn |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Trình kết xuất Markdown + HTML đã lọc an toàn không kèm ngữ pháp tô sáng cú pháp (hỗ trợ `math` cho KaTeX tải lười) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Hình ảnh giữ tỷ lệ khung hình và các nút hành động avatar/banner hỗ trợ truy cập (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Các trường biểu mẫu tải tệp cô lập không kèm bộ chọn ngày/giờ hay bundle trình soạn thảo |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Style bottom-sheet trên di động có thể tái sử dụng bên dưới breakpoint `sm` cho `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Helper style chip tùy chọn để xuống dòng các nhãn dài không có khoảng trắng trong khi vẫn giữ nguyên kích thước biểu tượng/nút xóa |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Khối sơ đồ Mermaid độc lập với danh sách cho phép lưu đồ văn bản `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Bố cục nhãn bản đồ không chồng lấn theo thứ tự ưu tiên xung quanh các điều khiển MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Hiển thị nội dung TipTap có cấu trúc ở chế độ chỉ đọc không kèm phụ thuộc trình soạn thảo |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Bảng so sánh số học dùng chung thang đo có khả năng truy cập cao với các hình SVG phân biệt |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Thanh phân trang con trỏ mờ (opaque-cursor) hỗ trợ truy cập (`first`, `previous`, `next`, `pending`, `labels`, `status`) có bảo toàn tiêu điểm (focus) |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Các helper định dạng số thập phân chính xác và lượng coin trung lập với server (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Factory bộ giám sát cập nhật trung lập với server không phụ thuộc React hay MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Thanh cuộn mục ngang CSS scroll-snap với `itemWidth` đáp ứng và mũi tên cuộn nhận biết trạng thái di chuột |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip trạng thái đếm ngược theo ngôn ngữ vùng chuyển đổi qua `later` → `soon` → `urgent` → `overdue` kèm tooltip `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Khe đặt nội dung có thể thu gọn theo dạng `tile`/`banner`/`compact` với trạng thái tải giữ nguyên bố cục |
| `useAccordion` | `@omnitron-dev/prism/components` | Helper quản lý trạng thái accordion có kiểm soát/không kiểm soát |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Các helper kích hoạt error boundary theo kiểu mệnh lệnh và phân tích stack frame |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin spoiler cho Markdown và các helper chuyển đổi HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Các thành phần cơ bản và extension thanh công cụ TipTap có thể tùy biến |

## Import component tùy chọn {#opt-in-component-imports}

Console import các component thông qua các entry point chuyên biệt của gói. Mỗi entry đều có cả JavaScript và tệp khai báo kiểu trong bản build phát hành, nhờ đó ứng dụng có thể dùng điều hướng, phản hồi và bảng dữ liệu mà không cần tải bản đồ hay trình soạn thảo văn bản đa định dạng.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Các nhóm component sau có thể được import độc lập:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (cùng các subpath stylesheet `*/styles.css` chuyên biệt cho `content-renderer`, `knowledge-graph`, `map`, `research` và `research-editor`).

Sử dụng `@omnitron-dev/prism/core` (hoặc `@omnitron-dev/prism/core/ltr` cho các ứng dụng LTR cố định không dùng `stylis-plugin-rtl`) cho `PrismProvider` và các hook cốt lõi của nó, `@omnitron-dev/prism/ui` cho các thành phần cơ bản MUI v9 gọn nhẹ và `PrismDatePicker`, `@omnitron-dev/prism/layouts` cho việc kết hợp bố cục, `@omnitron-dev/prism/state` cho các store, `@omnitron-dev/prism/netron` cho RPC và auth guard, và các gói trung lập với server như `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` khi muốn tránh các phụ thuộc client-UI. Barrel gốc vẫn giữ khả năng tương thích, nhưng việc import tùy chọn giúp bên tiêu dùng kiểm soát chặt chẽ hơn đồ thị phụ thuộc của mình.

## Xem thêm {#see-also}

- [Blocks](./blocks.md) — các tổ hợp toàn trang được xây dựng từ các component
- [Layouts](./layouts.md) — các component khung vỏ (shell)
- [Forms](./forms.md) — `<Field>` + biểu mẫu theo schema
- [Danh mục Hooks](./hooks-catalog.md) — toàn bộ 55 React hook
- [Theme](./theme.md) — màu sắc, kiểu chữ, chế độ tối
