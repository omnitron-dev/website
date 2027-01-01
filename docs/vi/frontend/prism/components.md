---
sidebar_position: 2
id: "vi/frontend/prism/components"
slug: "/vi/docs/frontend/prism/components"
title: "Danh mục thành phần"
description: "Tài liệu tham khảo theo từng thành phần cho các widget trong Prism."
locale: "vi"
canonicalId: "frontend/prism/components"
canonicalSha256: "1ef8e0e6ee99cab7"
---

# Danh mục thành phần {#components-catalog}

Chọn một tác vụ, thử ví dụ và mở **Source code** để xem mã TypeScript.
Tài liệu tham khảo vẫn khả dụng ngay cả khi tắt JavaScript.

| Tác vụ | Đi tới |
| --- | --- |
| Giải thích lỗi hoặc hiển thị tiến trình | [Trạng thái và phản hồi](#status--feedback) |
| Đề nghị tải lại trang mà không làm mất bản nháp | [Thông báo cập nhật](#update-notices) |
| Trình bày bản ghi | [Hiển thị dữ liệu](#data-display) |
| Di chuyển giữa các màn hình | [Điều hướng](#navigation) |
| Thu thập dữ liệu nhập | [Biểu mẫu](#input--form) |
| Sắp xếp một trang | [Tiện ích bố cục](#layout--utility) hoặc [bố cục trang](./layouts.md) |
| Lắp ghép không gian làm việc tài liệu | [Bố cục tài liệu](#doclayout) hoặc [không gian làm việc nghiên cứu](./research.md) |

Sử dụng [blocks](./blocks.md) cho các phần màn hình hoàn chỉnh.
Kiểm tra [cách import](#per-component-subpaths) và [hành vi bàn phím](#accessibility--across-the-catalog)
trước khi tích hợp một thành phần.

## Trạng thái & phản hồi {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Mẫu này bắt đầu ở trạng thái hợp lệ. Chọn **Show validation error** để kiểm tra
`FormAlert`; thông báo lỗi này thuộc về riêng ví dụ này.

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
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Quyết định biểu tượng + màu sắc |
| `title` | `ReactNode` | — | Dòng tiêu đề in đậm ở đầu |
| `onClose` | `() => void` | — | Hiển thị nút đóng |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Độ nổi bật trực quan |
| `icon` | `ReactNode \| false` | (suy ra) | Ghi đè (hoặc `false` để ẩn) |
| `closable` | `boolean` | `false` | Hiển thị nút đóng |

**`<FormAlert>`** là bề mặt chuẩn cho lỗi biểu mẫu **nội tuyến** (inline)
— toast/snackbar được dành cho các sự kiện nền thoáng qua. Nó mặc định dùng `severity="error"`; hãy truyền thông báo qua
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

Giữ trình soạn thảo luôn được mount khi có bản build mới. Tạo một monitor cho mỗi
ứng dụng và render thông báo của nó phía trên router. Bộ đọc (reader) thuộc về
ứng dụng của bạn. Trong ví dụ này, máy chủ công bố `{ "version": "…" }`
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

Bộ đọc ở trên chỉ so sánh các build ID. Đối với bảo trì, hãy sử dụng một
status endpoint đáng tin cậy để cấp phép hoặc kết thúc trạng thái tạm giữ (hold) một cách tường minh. Hãy quyết định cách
hiển thị từng trạng thái trước khi bật phản hồi chặn (blocking response).

| Snapshot | Những gì người dùng thấy | Khi nào trạng thái thay đổi |
| --- | --- | --- |
| `current` | Không có thông báo | Cũng là snapshot ban đầu từ máy chủ, trước lần đọc đầu tiên. |
| `scheduled` | Một thông báo không chặn | `checkAt` tùy chọn theo mili-giây epoch yêu cầu thực hiện một lần đọc khác. Chạm mốc thời gian này không thể tự bắt đầu trạng thái hold. |
| `holding` | Một modal với `title` bắt buộc | Trạng thái đã được xác minh hoặc gọi `updates.hold(data)` sau một lần từ chối bảo trì đã xác thực. |
| `unconfirmed` | Thông báo chặn vẫn giữ nguyên trạng thái mở | Lần đọc thất bại hoặc mất kết nối trong khi đang hold. Hãy cung cấp `updates.refresh()`. |
| `available` / `load-error` | Một thông báo không chặn kèm hành động bạn cung cấp | Bản build khác hoặc lỗi preload của Vite. Chỉ riêng lỗi tài nguyên không thể chứng minh có bản cập nhật. |

`useUpdateMonitor` khởi chạy và giải phóng observer cùng với thành phần của nó.
Chu kỳ mặc định là 60 giây ở trạng thái bình thường và 5 giây khi đang bị chặn.
Các lần đọc hết thời gian chờ sau 5 giây. Tab bị ẩn hoặc ngoại tuyến sẽ dừng polling và
kiểm tra lại khi quay lại. Chỉ riêng một lần đọc thất bại không thể xóa trạng thái hold. Giữ
biểu mẫu được mount phía sau modal. Nhấn Escape và nhấp vào backdrop đều không thể đóng
modal này. Monitor không bao giờ tải lại tab hoặc thử lại thao tác của người dùng.
Để khởi tạo monitor trong một module bootstrap sớm hoặc mã trung lập với máy chủ
mà không kéo theo React hay MUI, hãy import `createUpdateMonitor` (cùng các kiểu
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
từ `@omnitron-dev/prism/update-monitor` — module này export chính xác cùng một factory
như `@omnitron-dev/prism/components/alert` trong khi vẫn giữ `useUpdateMonitor` và
`UpdateNotice` bên trong entry của UI.
Xem cách [Console xử lý route bị lỗi](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` cũng export `<NotificationCenter>`, một
hộp thoại thông báo hỗ trợ điều hướng bàn phím được dùng bởi Console và các không gian làm việc
nghiên cứu cộng tác. Việc mở hộp thoại không bao giờ tự động đánh dấu đã đọc các mục;
host cung cấp danh sách đã phân trang và được cấp quyền `items: NotificationCenterItem[]`,
`unreadCount`, trạng thái lọc `unreadOnly`, cùng các callback `onOpenItem`, `onMarkRead` và
`onMarkAllRead` (tùy chọn).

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

Thông báo toàn cục thoáng qua. `<PrismProvider>` **không** tự động mount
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
    <SnackbarProvider maxSnackbars={3} defaultDuration={4_000}>
      <CopyButton text={text} />
    </SnackbarProvider>
  );
}
```

| Prop | Kiểu | Mặc định |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (`SnackbarOrigin` của MUI) | — |
| `key` | `string \| number` | — |

`useSnackbar()` cũng cung cấp các hàm rút gọn `success` / `error` / `warning` /
`info` / `close`. Cấu hình `defaultDuration`, `defaultPosition`,
`maxSnackbars` và `sx` trên `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="vi" />

`<ConfirmDialog>` là một controlled component — hãy truyền `open` /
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
trong khi chờ hoàn tất. Một preset `<DeleteDialog>` cũng được export sẵn. Truyền
`mobileSheet` (mặc định `false`) trên `<ConfirmDialog>` hoặc `<DeleteDialog>` — hoặc
áp dụng helper `mobileDialogSheetSx` được export từ
`@omnitron-dev/prism/components/confirm-dialog` vào một MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` tùy chỉnh — để render thành bottom sheet
dưới breakpoint `sm` (tối đa `90dvh`, nhận biết safe-area và `env(keyboard-inset-height)`,
nội dung cuộn được và các nút hành động tự xuống dòng) trong khi vẫn giữ nguyên giao diện desktop, `fullScreen`
và `scroll="body"`.

Đối với các lượt rà soát vận hành dài, nơi tiêu đề và các nút quyết định phải luôn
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

Bỏ qua `onClose` khi lượt rà soát chưa thể đóng một cách an toàn; tiêu điểm (focus) sẽ quay về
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

Tooltip chuẩn của MUI tích hợp sẵn theme của Prism. Hãy bọc một
phần tử con duy nhất (không dùng fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="vi" />

Thanh tải toàn màn hình (viewport) — cách dùng phổ biến là làm fallback cho Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Truyền `portal` để render qua portal, hoặc ghi đè
chỉ báo tiến trình thông qua `slots.progress` / `slotProps.progress`.
`SplashScreen` (toàn màn hình có nhận diện thương hiệu) và `Spinner` (nội tuyến) cũng
được export sẵn.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="vi" />

Khung giữ chỗ có hiệu ứng động trong khi dữ liệu đang tải.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` bọc Skeleton của MUI (`variant`: `text` /
`circular` / `rectangular`). Đối với các khung giữ chỗ tổng hợp, hãy sử dụng các
export chuyên biệt `<CardSkeleton>` và `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="vi" />

Thẻ trạng thái trống thân thiện. Hãy dùng cho mọi danh sách có thể bị trống.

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

Cả `illustration` và `icon` đều nhận một `ReactNode` (không có sẵn
hình minh họa đặt tên tích hợp). `icon` được render bên trong một
khung tròn có màu; `illustration` được render nguyên trạng.
`SearchEmptyContent` và `LoadingEmptyContent` là các biến thể
cài sẵn.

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

Bắt các lỗi render đồng bộ. Không bắt các lỗi bất đồng bộ hoặc trong trình xử lý
sự kiện — những lỗi đó đi qua trình xử lý lỗi `window` toàn cục.
Bỏ qua `fallback` để sử dụng màn hình lỗi tích hợp sẵn (có chi tiết
stack ở chế độ dev).

Đặt một route boundary bao quanh outlet và giữ các trình soạn thảo bền vững
bên ngoài nó. Nếu một giá trị `resetKeys` mới gây ra lỗi, boundary
sẽ hiển thị fallback một lần. Một thay đổi tiếp theo đối với các key sẽ đặt lại
fallback đang hiển thị. Điều này ngăn việc thử lại route bị lỗi trong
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

Các biến thể dạng tuyến tính và hình tròn; hỗ trợ chế độ xác định (determinate) và không xác định (indeterminate).
(Không có một export `<Progress>` chung duy nhất — hãy chọn đúng
thành phần cụ thể.)

`CountdownRing` đếm ngược tới một **mốc thời hạn** (`Date` hoặc chuỗi
ISO), chứ không phải theo một khoảng thời gian (duration): nó duy trì chính xác qua lần remount và khi
tab chạy nền, cả hai tình huống mà bộ đếm theo duration thường xử lý sai.
`totalMs` chỉ đóng vai trò mẫu số cho phần tỉ lệ đã lấp đầy — bỏ qua
nó thì vòng tròn sẽ bắt đầu ở trạng thái đầy. Vòng tròn chuyển sang `warningColor` khi thấp hơn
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
`change` (một giá trị phần trăm, được render kèm hướng biến động), `icon`,
`color`, `subtitle` và `loading`. Nó kế thừa
`Omit<CardProps, 'children'>`, nên `title` là một prop hợp lệ —
được kế thừa từ `Card` — nhưng đó là *tiêu đề của thẻ*, không phải
số liệu thống kê. Một ô được truyền `title` và `total` sẽ render phần đầu thẻ với một
chỉ số thống kê trống bên dưới, đó là lý do cặp prop sai này thoạt nhìn không có vẻ
bị hỏng. Trên các container hẹp, `StatCard` sử dụng inline
container query (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
khi có `icon`): cột văn bản tự xuống dòng gọn gàng (`minWidth: 0`,
`overflowWrap: 'anywhere'`), các skeleton tải dữ liệu giới hạn ở `maxWidth: '100%'`, và
wrapper chứa `icon` trang trí (`aria-hidden="true"`) sẽ tự động ẩn khi chiều rộng dưới
`10rem`.

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Độ nổi bật trực quan |
| `title` | `ReactNode` | — | Tiêu đề đầu thẻ |
| `subheader` | `ReactNode` | — | Tiêu đề phụ đầu thẻ |
| `headerAction` | `ReactNode` | — | Vị trí hành động góc trên bên phải phần đầu thẻ |
| `actions` | `ReactNode` | — | Hàng nút hành động ở chân thẻ |
| `disablePadding` | `boolean` | `false` | Bỏ phần đệm nội dung |

Card kế thừa `Card` của MUI, nên các prop của MUI (`onClick`, `elevation`,
`sx`, …) được truyền thẳng xuống. `CardSection` và `StatCard` cũng được
export. Các thẻ thường được sắp xếp trong một `<Grid>` — bản thân `<Card>`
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
| `src` | `string` | — | URL hình ảnh; fallback sang chữ cái đầu của tên |
| `name` | `string` | — | Dùng cho chữ cái đầu + văn bản thay thế (alt text) |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Chấm chỉ báo trạng thái |
| `badge` | `ReactNode` | — | Huy hiệu ở góc (ví dụ: số lượng) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Cơ chế fallback mang tính **tất định** — cùng một tên luôn tạo ra
cùng màu sắc + chữ cái đầu, giúp người dùng dễ nhận diện bằng mắt
ngay cả khi không có ảnh đại diện.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="vi" />

`<Badge>` bọc Badge của MUI (dùng `badgeContent` / `variant="dot"`).
Để hiển thị số đếm đè lên trên, helper `<CountBadge>` (với `count` /
`max`) tiện dụng hơn; `<StatusDot>` render một chấm trạng thái
độc lập:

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
`variant="dot"` hiển thị một chấm màu không có chữ số.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="vi" />

Bảng cấp thấp. Đối với hầu hết các bảng trong ứng dụng, nên ưu tiên
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) hoặc
`<AdminDataTable>` (được tái xuất từ `components/admin-filters`)
vì chúng bổ sung sẵn tính năng lọc, sắp xếp, phân trang và thao tác trên hàng.

`<Table>` hoạt động theo cấu hình — truyền `columns` + `data` (không phải
cách kết hợp theo kiểu MUI gồm `<TableRow>` / `<TableCell>`):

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

Từ Prism 0.4.13, hãy đặt `rowHeader: true` trên cột định danh từng bản ghi. Các ô của cột đó trở thành tiêu đề hàng gốc (native row header), giúp trình đọc màn hình có thể nhận diện bản ghi khi đọc số liệu ở cột khác.
Component cũng hỗ trợ các prop `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — hiển thị một
`<tbody>` có nhãn cho mỗi nhóm trên trang hiện tại với các hàng `data-group-header`
không thể chọn, được bỏ qua khi điều hướng bằng phím mũi tên trong `TableViewport` và không tính vào
số lượng phân trang nhưng vẫn giữ nguyên chỉ mục trang gốc trong các callback hàng),
và `loading` (xem `TableProps`). Cả `Table` và `AdminDataTable` đều sử dụng một
`TableViewport` giới hạn vùng hiển thị, có thể nhận tiêu điểm bàn phím với `scrollLabel` hỗ trợ bản địa hóa.
Phần phân trang nằm ngoài vùng cuộn và tự điều chỉnh theo chiều rộng vùng chứa;
`maxHeight` giới hạn chiều cao phần các hàng. Các ô tiêu đề cố định (sticky header) sử dụng bề mặt theme mờ đục.
Các hàng có `onRowClick` chấp nhận phím Enter và Space khi chính hàng đó đang được focus;
sự kiện bàn phím từ các control lồng bên trong vẫn giữ nguyên hành vi gốc.

Sử dụng `TableColumn.minWidth` hoặc `sx` của bảng để các cột dễ đọc.
`AdminDataTable` chấp nhận `minWidth` cho bảng và `ColumnDef.minWidth` cho
từng cột. Đối với bảng MUI tự kết hợp, hãy tái sử dụng trực tiếp cùng viewport đó:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Giữ phần phân trang bên ngoài `TableViewport`. Thành phần này chỉ cung cấp vùng cuộn, không cung cấp dữ liệu hàng,
sắp xếp hay một cài đặt phân trang thứ hai.

Đối với các phép so sánh số trên cùng dải giá trị, nơi người dùng trình đọc màn hình và người đọc thông thường
cần giá trị chính xác đi kèm điểm đánh dấu trực quan, `@omnitron-dev/prism/components/table`
(cũng được tái xuất từ `@omnitron-dev/prism/components` và root) xuất ra
`ComparisonScale` (cùng `ComparisonScaleProps` và `ComparisonScaleRow`):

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

`ComparisonScale` hiển thị một thẻ `<table>` gốc với các tiêu đề hàng, một rãnh
biểu đồ chấm SVG trang trí (`aria-hidden="true"`) và các giá trị `<bdi>`. Mỗi hàng sử dụng
một trong bốn hình dạng điểm đánh dấu riêng biệt (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` hiển thị ở đầu dải giá trị, `null` hiển thị `missingLabel` (mặc định
`'—'`) không có điểm đánh dấu, và các cận không hợp lệ, ID trùng lặp, hình dạng không hỗ trợ hoặc
giá trị nằm ngoài dải sẽ ném ra `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (cũng
được tái xuất từ `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` và `@omnitron-dev/prism`) cung cấp một
bảng quản trị phân trang phía máy chủ, có sắp xếp và chọn hàng, được xây dựng trên
`TableViewport` với sự tách biệt trạng thái đọc rõ ràng để dữ liệu hàng cũ và tổng số
hiển thị sớm không bao giờ rò rỉ qua các lần thay đổi truy vấn hoặc quyền hạn.

| Trạng thái | Props | Hành vi hiển thị |
| --- | --- | --- |
| Lần đọc đầu tiên hoặc thay đổi phạm vi | `loading={true}` (được ưu tiên hơn `refreshing`) | Đặt `aria-busy="true"` trên bảng, hiển thị nhãn `role="status"` (`loadingLabel`, mặc định `'Loading data…'`) bên ngoài bảng đang bận, hiển thị các hàng skeleton `aria-hidden`, đồng thời ẩn các hàng trước đó, `loadError`, `renderExpanded`, `bulkActions` và `TablePagination` (loại bỏ hiển thị sớm tổng số `0–0 of 0`). |
| Làm mới cùng một trang đã được cấp quyền | `refreshing={true}` với `data` đã xác nhận (`loading={false}`) | Đặt `aria-busy="true"`, thông báo `refreshingLabel` (mặc định `'Refreshing data…'`) bên ngoài bảng, giữ nguyên các hàng và phạm vi hiện tại ở chế độ chỉ đọc, vô hiệu hóa sắp xếp, chọn hàng, điều hướng bàn phím của `TableViewport` và phân trang, ẩn `bulkActions` và `loadError` từng phần, đặt `inert` trên `<tbody>`, đồng thời chặn các thao tác con trỏ, nhấp chuột, thay đổi, gửi biểu mẫu và kích hoạt bàn phím từ **React portals** bên trong ô hoặc hàng mở rộng (vẫn giữ `Tab` và `Escape` hoạt động để di chuyển tiêu điểm và đóng). |
| Làm mới khi không có hàng khả dụng | `refreshing={true}` với `data={[]}` | Chỉ hiển thị trạng thái `refreshingLabel` và các skeleton `aria-hidden`; ẩn `emptyMessage`, `loadError`, phân trang và `Previous page`. |
| Truy vấn trống đã xác nhận | `data={[]}`, `total={0}`, `!loading && !refreshing`, không có `loadError` | Hiển thị `<EmptyIcon />` và `emptyMessage` (`role="status"`), không có phạm vi phân trang và dùng tiêu đề sắp xếp thuần không tương tác. |
| Trang sau bị trống | `data={[]}`, `total > 0`, `!loading && !refreshing`, không có `loadError` | Thông báo `paginationLabels.emptyPage` (mặc định `'No rows on this page'`) và hiển thị nút `Previous page` có thể nhận tiêu điểm (`paginationLabels.previousPage`) khi `page > 0` mà không hiển thị phạm vi gây hiểu nhầm. |
| Đọc dữ liệu thất bại | `loadError` không rỗng, `!loading && !refreshing` | Với `data={[]}`: hiển thị `loadErrorLabels.empty` (`'Could not load this data'`) + chi tiết lỗi, ẩn `emptyMessage` và phân trang, đồng thời giữ nút `Previous page` khả dụng khi `page > 0`. Với `data.length > 0`: hiển thị biểu ngữ cảnh báo (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) phía trên các hàng hiện có. |

`AdminDataTable` không lưu bộ nhớ đệm nội bộ cho các trang trước. Chỉ bật
`refreshing` **khi** người dùng đã xác thực, quyền hạn, workspace,
bộ lọc, thứ tự sắp xếp và trang hiện tại không thay đổi. Bất cứ khi nào một trong các yếu tố đó thay đổi, hãy xóa
`data`, `total`, `selectedKeys`, menu hàng đang mở và `loadError` trước đó, đặt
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

Wrapper của ApexCharts với các giá trị mặc định thích ứng theo theme.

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

`useChart` hợp nhất các phần ghi đè của bạn vào cấu hình mặc định theo theme Prism
(màu sắc, đường lưới, tooltip, phông chữ). Luôn sử dụng hook này
thay vì truyền trực tiếp tùy chọn ApexCharts thô — giúp giữ giao diện theme
nhất quán.

Điểm nhập `components/chart` độc lập giữ thư viện biểu đồ tách khỏi barrel component
chính của ứng dụng. Thư viện vẽ biểu đồ được tải lười (lazy load). Chiều cao dạng số giữ trước
không gian của biểu đồ trong khi đang tải; wrapper có thể co lại bên trong các vùng làm việc flex/grid.
Tooltip và chú giải (legend) kế thừa theme đang hoạt động, bao gồm cả các tiền tố biến CSS
tùy chỉnh. `prefers-reduced-motion` tắt hiệu ứng chuyển động ngay cả khi mã gọi bật chúng.

Đối với chuỗi thời gian vận hành, hãy sử dụng đường thẳng, đơn vị rõ ràng và nhãn thời gian
địa phương/UTC. `ChartSeries` chấp nhận `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` và
`Array<{ x: string | number; y: [number, number] | null }>` (cho các khoảng `rangeBar` và
`rangeArea`, trong khi `number[]` cấp cao nhất vẫn giữ kiểu số cho biểu đồ tròn/donut).
Dùng `null` (`y: null`) cho các mẫu bị thiếu; không thay thế bằng số 0 hoặc nối liền
các khoảng trống dài. Cung cấp tên trợ năng (`role="img"`, `aria-label`) và một phương án thay thế dạng bảng
khi giá trị chính xác là quan trọng. Các nút điều khiển lựa chọn nên là các nút thông thường
vận hành được bằng bàn phím đặt bên ngoài hình ảnh. `ChartLegends` tự động xuống dòng cho các nhãn dài.

Các giá trị `type` được hỗ trợ: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Không có kiểu `column` — hãy dùng `bar`.)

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
| ---- | ---- | ------- |
| `children` | `ReactNode` (các slide) | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number` (ms) | — |
| `pauseOnHover` | `boolean` | — |
| `loop` | `boolean` | — |
| `dots` | `boolean` | — |
| `arrows` | `boolean` | — |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | — |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="vi" />

Điều khiển trạng thái mở/chỉ mục bằng `useLightbox`, sau đó trải (spread)
`getLightboxProps()` lên `<Lightbox>` (nhận vào một mảng
`slides`). Không có prop `controller`:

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

Hỗ trợ điều hướng bằng bàn phím (các phím mũi tên, Esc), điều khiển thu phóng, ảnh thu nhỏ,
bộ đếm, và các nút tải xuống/chia sẻ tùy chọn.

### Bộ chọn điểm trên bản đồ {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="vi" />

Chọn một điểm trên lớp GeoJSON cục bộ, kéo xoay bản đồ, hoặc xóa lựa chọn. Ví dụ chạy với map worker đóng gói sẵn và dữ liệu riêng của nó.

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

Bổ sung thêm: vùng chứa theo tỷ lệ khung hình thông qua `ratio` (không gây dịch chuyển bố cục),
ảnh dự phòng khi lỗi (`fallbackSrc` URL hoặc một ReactNode `fallback`),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, được hiển thị ngay cả khi
đang dùng `fallback` hoặc khi `src`/`srcSet` rỗng),
tải lười mặc định (tắt bằng `disableLazy`), và một
`placeholder` tùy chọn trong khi tải. (`ratio` là tên prop — không phải
`aspectRatio`.) Các cập nhật nguồn (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) tăng một thế hệ render nội bộ để gắn lại (remount) phần tử `<img>`
bên dưới một cách đồng bộ và bỏ qua các callback `onLoad`/`onError` cũ
từ những yêu cầu đã bị thay thế, tránh hiện tượng nháy điểm ảnh cũ khi chuyển nhanh theo dạng `A → B → A`.

Đối với các bề mặt tải lên/thay đổi ảnh đại diện hoặc ảnh bìa có tính tương tác, hãy import `<ImageAction>`
(cùng với `Image` và `ImageWithDefault`) từ
`@omnitron-dev/prism/components/image`:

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

`ImageAction` bọc `<Image>` trong một `ButtonBase` hỗ trợ trợ năng với
`CameraIcon` căn giữa (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`); hãy giữ mọi nút thao tác xóa dưới dạng
một nút anh em (sibling) thay vì lồng các phần tử tương tác vào bên trong nó.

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

Mỗi thẻ có dạng `{ id, name, slug, postCount, … }`; đám mây thẻ định cỡ
các thẻ tỷ lệ thuận với `postCount`. `variant="list"` hiển thị dưới dạng
danh sách xếp hạng thay thế. `onTagClick` nhận vào toàn bộ đối tượng thẻ.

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

| Prop | Kiểu dữ liệu | Mặc định | Ghi chú |
| ---- | ------------ | -------- | ------- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Chuỗi breadcrumb |
| `heading` | `string` | — | Tiêu đề trang phía trên chuỗi breadcrumb |
| `activeLast` | `boolean` | `false` | Giữ mục cuối cùng có thể nhấp được |
| `backHref` | `string` | — | Hiển thị mũi tên quay lại trước tiêu đề |
| `action` | `ReactNode` | — | Vùng chứa action ở bên phải |
| `linkComponent` | `ElementType` | — | Component `Link` của router cho điều hướng phía client |

Truyền `linkComponent` (ví dụ `Link` của react-router) để giữ các liên kết breadcrumb hoạt động ở phía client. Cung cấp đích đến thực tế cho các mục cấp cha và không gắn `href` cho trang hiện tại. Trang hiện tại được công bố bằng `aria-current="page"`. Các liên kết quay lại, breadcrumb và mục tràn thu gọn đều đảm bảo kích thước vùng tương tác tối thiểu `24 × 24` px. Trang web này tích hợp bản điều chỉnh của Prism giúp giữ cả hai cấp hiển thị rõ ràng theo theme đang dùng trước khi hydrate.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="vi" />

Menu thả xuống. Kết hợp với `<IconButton>` hoặc bất kỳ trigger nào:

`<Menu>` được điều khiển theo cấu hình — truyền `items` (một mảng `MenuItemDef[]`), và điều khiển trạng thái mở/neo bằng hook `useMenu`. Không có các component con `<MenuItem>` / `<MenuDivider>`:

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

Cấu trúc mục: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Một biến thể `<ContextMenu>` cũng được export cho menu chuột phải.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="vi" />

Dropdown nhiều cột dành cho các trang có cấu trúc điều hướng sâu. Component này được điều khiển theo cấu hình — truyền một mảng `data` (không có component con `<MegaMenuColumn>`). Sử dụng `MegaMenu` (tự động), hoặc các biến thể tường minh `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Các thẻ gọn nhẹ cho trung tâm điều hướng. `<NavCard>` điều hướng thông qua `to` + `linkComponent` (không dùng `href`); `icon` có kiểu `ReactNode`. `<NavCardGrid>` tự động xuống dòng dựa trên `minTileWidth` (không dùng số lượng `columns` cố định):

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

Trình tạo thanh điều hướng sidebar. `<DashboardLayout>` sử dụng component này ở bên trong; bạn cũng có thể dùng độc lập:

Được điều khiển bởi prop `data` — một mảng các section, mỗi section có thể có `subheader` tùy chọn và một mảng `items` (trạng thái active được tự động suy ra từ router):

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

Truyền trực tiếp các React icon element, hoặc truyền các chuỗi khóa icon cùng với bản đồ `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (nếu không có `render.navIcon`, các chuỗi khóa sẽ hiển thị dưới dạng văn bản thuần).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` là các biến thể layout tường minh.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="vi" />

Thanh tải ở đầu trang — hiển thị trong quá trình chuyển route. Truyền `pathname` hiện tại (và tùy chọn `search`) từ router vào; thanh tiến trình sẽ hoàn tất khi các giá trị đó thay đổi:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (mặc định 100ms) giúp tránh nhấp nháy khi chuyển trang nhanh.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="vi" />

`<Stepper>` được điều khiển theo cấu hình — truyền một mảng `steps` (không có component `<Step>` riêng biệt):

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

Mặc định nằm ngang; truyền `orientation="vertical"` cho stepper dọc. `StepperActions` + `useStepper` xử lý việc kết nối điều hướng tiếp theo/quay lại/đặt lại.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="vi" />

Không có component `<Tab>` riêng biệt. Bạn có thể truyền một mảng `tabs` gồm các `{ value, label, content }`, hoặc kết hợp các phần tử con `<TabPanel>` — `<Tabs>` sẽ dựng thanh tab từ `value` / `label` của mỗi panel và render panel đang hoạt động. `onChange` nhận trực tiếp giá trị mới.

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

Hook `useTabs` quản lý trạng thái giá trị đang hoạt động cho bạn khi cần dùng bên ngoài component.

Tab không kiểm soát (uncontrolled) sẽ chọn một mục đang được bật. Nếu mọi mục đều bị vô hiệu hóa, sẽ không có panel nào hoạt động. Tab có kiểm soát (controlled) có `value` bị thiếu hoặc bị vô hiệu hóa cũng khiến tất cả panel nội tuyến không hoạt động. Đối với bản xem trước chỉ đọc hoặc giao diện đang chờ hydrate, hãy giữ lựa chọn trong state `value` và `onChange` có kiểm soát trong khi render nội dung ban đầu bên ngoài thanh tab bị vô hiệu hóa (hoặc thông qua `panelId` bên ngoài); khi bật lại tab, lựa chọn đó sẽ được kích hoạt. Truyền `panelId` trên `TabItem` để liên kết một tab với panel bên ngoài khi lược bỏ `content`, và đặt `compactBelow` (`Breakpoint | number`) để đo khe flex của thanh tab (không tính `action`) bằng `ResizeObserver` và chuyển sang `NativeSelect` khi nhỏ hơn ngưỡng — chuyển focus mượt mà khi đổi chế độ, giữ nguyên lựa chọn mà không kích hoạt `onChange`, và chuyển vai trò panel sang `role="region"` (các tab có thể đóng vẫn giữ dạng tab ở mọi độ rộng).

Để từng tab có thể đóng riêng lẻ, hãy đặt `closable: true` trên mỗi mục và cung cấp `onClose(value)`. Biểu tượng đóng là một phần của tab đó, và phím **Delete** sẽ yêu cầu đóng khi tab đang có focus. Nhấp vào nút đóng không chọn một tab đang không hoạt động. `closeDisabled` tạm ngừng khả năng đóng trong khi vẫn cho phép chọn tab; `closeLabel` cung cấp tên trợ năng được bản địa hóa. Các tùy chọn tương tự cũng hoạt động trên các phần tử con `TabPanel`. Đóng tab chỉ là một yêu cầu: bên gọi chịu trách nhiệm xác nhận và xóa bỏ, cũng như xử lý lựa chọn trong chế độ controlled. Focus sẽ chuyển sang tab khả dụng tiếp theo sau khi xóa, hoặc tab liền trước khi đóng tab cuối cùng. Khi tất cả tab bị xóa, bên gọi nên chuyển focus tới nút tạo mới hoặc hành động tiếp theo hợp lý khác. Mặc định các tab vẫn không thể đóng.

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

Bọc nội dung trong `<ScrollSpyProvider>`, đánh dấu mỗi vùng được theo dõi bằng `<ScrollSpySection id="…">`, và đọc section đang nằm trong khung nhìn từ hook `useScrollSpy()` (`activeId`) để điều khiển thanh điều hướng của riêng bạn. Không có widget điều hướng tích hợp sẵn `<ScrollSpy items={…}>`:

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

Theo dõi section nào đang nằm trong khung nhìn thông qua `activeId`. Được sử dụng bởi các trang tài liệu.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="vi" />

Cuộn cửa sổ trở lại đầu trang mỗi khi route thay đổi — truyền `pathname` hiện tại từ router vào:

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

Tạo kiểu đồng nhất trên các trình duyệt cho thanh cuộn gốc. Với thiết bị trỏ chính xác (fine pointer), thanh kéo sẽ trong suốt khi đứng yên và hiện ra khi di chuột vào vùng chứa hoặc có focus bàn phím bên trong. Việc ẩn/hiện không làm thay đổi kích thước vùng cuộn. Thiết bị cảm ứng và chế độ forced-colors vẫn giữ các điều khiển gốc dễ nhận biết.

`autoHide` mặc định là `true`; đặt `autoHide={false}` để thanh kéo luôn hiển thị. `hideScrollbar` vẫn ẩn thanh cuộn một cách tường minh trong khi vẫn cho phép cuộn. CSS nền tảng dùng chung cũng mang lại hành vi tương tự cho các vùng tràn lồng nhau.

## Đầu vào & biểu mẫu {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="vi" />

`Field` là một **namespace** gồm các trường nhập liệu tích hợp react-hook-form —
bạn sử dụng `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, v.v.,
chứ không phải một phần tử `<Field>` đa hình duy nhất. Mỗi trường đọc dữ liệu từ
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

Các thành phần khả dụng bao gồm `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor`, và nhiều thành phần khác.

Mỗi trường văn bản kế thừa các prop `TextField` của MUI cùng với:

| Prop | Kiểu | Ghi chú |
| ---- | ---- | ----- |
| `name` | `string` | Ánh xạ tới trường của react-hook-form (bắt buộc) |
| `rules` | `RegisterOptions` | Quy tắc xác thực react-hook-form cho từng trường |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Kế thừa từ `TextField` của MUI |

Khi bạn bọc biểu mẫu trong [`<SchemaProvider>`](./forms.md), các thông báo
schema Zod sẽ truyền vào các trường (có hỗ trợ i18n); `rules`
sẽ ghi đè cho từng trường.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="vi" />

Một chip trạng thái/danh mục nhỏ (không phải thẻ `<label>` của biểu mẫu HTML). Dùng
`color` + `variant` cho các nhãn trạng thái; `StatusLabel` và
`BooleanLabel` là các preset:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Entry cô lập là `@omnitron-dev/prism/components/label`. Các biến thể gồm
`soft` (mặc định), `filled`, `outlined` và `inverted`. Các nhãn `soft` có màu
đo độ tương phản dựa trên lớp nền bán trong suốt được tổng hợp trên bề mặt
paper của theme, thay vì chỉ dựa trên màu paper. Chúng chọn tông màu có độ
tương phản ít nhất 4.5:1 cho chữ nhỏ, sử dụng thang tông màu mở rộng của Prism
khi cần. Điều này cũng xử lý các preset có vai trò tông màu đảo ngược ở chế độ tối. Các nhãn
`inverted` sử dụng bề mặt trắng của chúng để so sánh.

Màu sắc vẫn gắn với các biến CSS của theme và tiền tố tùy chỉnh. Các bảng màu
MUI thuần túy không có tông màu phù hợp, hoặc các màu thương hiệu chỉ trình duyệt
mới phân giải được, sẽ lùi về màu chữ ngữ nghĩa. `sx` có thể ghi đè phần hiển thị;
khi thay đổi màu bề mặt hoặc màu chữ, hãy kiểm tra lại độ tương phản thu được. Luôn giữ
một trạng thái bằng văn bản đi kèm với màu sắc và sử dụng kích thước chữ dễ đọc bên trong
các trực quan hóa có co giãn tỷ lệ.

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

Khi `debounce > 0`, `onChange` kích hoạt sau từng đó mili-giây kể từ khi
người dùng ngừng gõ (nhận vào chuỗi thô) — giúp bạn không cần tự nối
`useDebounce` ở mỗi nơi gọi. Nút xóa được tích hợp sẵn.
`aria-label` đặt tên cho ô nhập liệu độc lập với placeholder của nó;
`clearTooltip` đặt tên cho nút xóa.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="vi" />

`<DateRangePicker>` là một hộp thoại được điều khiển bởi hook
`useDateRangePicker` — hãy spread giá trị trả về của hook vào nó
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

`variant` là `'input'` (mặc định) hoặc `'calendar'`; truyền
`translations` để bản địa hóa hộp thoại (bao gồm `loading`, `loadError` và
`retry` cho bundle `@mui/x-date-pickers` tải theo nhu cầu khi
hộp thoại mở lần đầu — Escape và Cancel vẫn khả dụng trong lúc đang tải, Apply chờ
cho đến khi các trường tải xong và xác thực hợp lệ, và khi tải thất bại sẽ hiển thị
biểu ngữ `role="alert"` kèm nút Retry). Một `<DateRangeInput>` (biểu mẫu hai trường
nội tuyến, mở hộp thoại khi nhấn Enter hoặc Space và đồng bộ các cập nhật
`startDate`/`endDate` từ bên ngoài ngay cả khi đang tải) cũng được export.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="vi" />

Dành cho các trường nhập "bao lâu" (TTL, timeout). Giá trị là khoảng thời gian
**tính bằng giây** (`null` = vĩnh viễn/không xác định):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` nhận vào `number | null` (giây). Truyền `labels`
để bản địa hóa các chuỗi đơn vị.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="vi" />

Dropdown quốc gia theo chuẩn ISO 3166 kèm quốc kỳ + tìm kiếm. Thành phần này
**không kèm tài nguyên tĩnh (asset-free)** — phía sử dụng tự cung cấp danh sách `options` (và
tùy chọn hàm phân giải `getFlagSrc`); Prism không đóng gói dữ liệu quốc gia:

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

Trình soạn thảo văn bản đa định dạng (rich-text) và trình kết xuất chỉ đọc dựa trên TipTap.
Prop `toolbar` nhận một **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) hoặc một cấu hình
`{ items: [...] }` tường minh — không nhận mảng trần:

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

Các thay đổi được truyền đồng bộ ngay trên transaction của trình soạn thảo; hãy debounce việc lưu trữ tốn kém hoặc xem trước ở phía host, chứ không debounce bản nháp gốc.
Các mục thanh công cụ bị vô hiệu hóa chuyển tiếp `disabled` trực tiếp tới `ButtonBase` để
các lệnh không khả dụng được bỏ qua khi điều hướng bằng Tab và không thể kích hoạt;
`useToolbarState` đánh giá `canUndo` và `canRedo` độc lập để ngăn xếp undo rỗng
không bao giờ vô hiệu hóa redo.

Để có bundle nhỏ hơn khi một route không cần tô sáng cú pháp hoặc chỉnh sửa:

- Import `Editor` từ `@omnitron-dev/prism/components/editor/plain` để có cùng
  các preset thanh công cụ và khối mã chỉnh sửa dạng thuần (giữ nguyên thuộc tính
  ngôn ngữ của khối mã) mà không đóng gói các bộ ngữ pháp lowlight hay bộ chọn ngôn ngữ.
- Import `TipTapRenderer` và `registerTipTapNode` từ
  `@omnitron-dev/prism/components/tiptap-renderer` để hiển thị chỉ đọc
  mà không kéo theo các dependency của trình soạn thảo.

Định dạng lưu trữ là tài liệu JSON của TipTap — linh hoạt giữa
chỉnh sửa/xem, có thể lập chỉ mục để tìm kiếm toàn văn, an toàn hơn HTML thô.
(Tên export của trình kết xuất là `TipTapRenderer` — lưu ý chữ T viết hoa.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="vi" />

Sử dụng entry point chuyên biệt để hiển thị tài liệu TipTap đã lưu, Markdown hoặc HTML. Import stylesheet một lần trong entry của ứng dụng nếu nội dung có chứa mã nguồn được tô sáng. Trình kết xuất tự chọn định dạng từ nội dung nó nhận được.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Các prop: `content`, `compact`, `className`, `sx`,
`markdownComponents`, và `routerLinkComponent` (truyền một
`Link` nhận biết router để giữ các liên kết nội bộ ở phía client).

Khi kết xuất Markdown và HTML đã được làm sạch mà không cần ngữ pháp tô sáng cú pháp,
hãy import `MarkdownView` (cùng `MarkdownProps`) từ
`@omnitron-dev/prism/components/markdown-view` — nó chạy qua `rehypeRaw` →
`rehypeSanitize` → `rehypePlugins` tùy chỉnh và hỗ trợ `embeddedMedia="text"`
cùng tùy chọn `math` (tải lười KaTeX cùng với
`@omnitron-dev/prism/components/research/styles.css` cho `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` và các khối rào `math`/`latex`/`tex` trong khi vẫn bảo vệ
các giá trị tiền tệ như `\$5` và sao chép TeX sạch khi sao chép vào clipboard)
mà bỏ qua `rehype-highlight` (`Markdown` trong `content-renderer` bọc
`MarkdownView` kèm tô sáng cú pháp và dùng chung prop `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="vi" />

Bảng lệnh kiểu `Cmd+K`. Nó tự quản lý trạng thái mở thông qua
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

Mỗi action có dạng `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Khớp mờ theo title + keywords; phím mũi tên
+ Enter; Esc để đóng. Truyền `open` / `onOpenChange` cho
chế độ có kiểm soát.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="vi" />

Thanh công cụ bộ lọc phía trên các bảng quản trị — các loại bộ lọc `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Trạng thái được tập trung hóa: khai báo `filters` (một
`FilterConfig[]`), giữ một object `values` duy nhất, và cập nhật qua
một hàm `onChange`:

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

Mỗi bộ lọc là `{ key, type, label, options?, … }`. Module này
cũng export `AdminDataTable`, `StatusChip`, và `AmountCell` cho
các giao diện bảng quản trị (hoặc chỉ import `AdminDataTable` từ
`@omnitron-dev/prism/components/admin-filters/admin-data-table` và chỉ import `StatusChip`
từ `@omnitron-dev/prism/components/admin-filters/status-chip` để giữ
toàn bộ thanh công cụ bộ lọc và barrel icon nằm ngoài chunk của route). Truyền
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) trên
`AdminDataTable` để bản địa hóa hộp kiểm chọn hàng và thông báo lựa chọn.
(Không có export `<AdminFilters>` và không tích hợp sẵn
lưu thành chế độ xem.) Các điều khiển tự xuống dòng trong phạm vi độ rộng khả dụng. Một bộ lọc `search`
giãn ra để tận dụng không gian trống; các điều khiển chọn và khoảng giá trị co lại trước khi
chúng có thể tràn ra ngoài. Chỉ dùng một trường tìm kiếm có debounce trên mỗi thanh công cụ.

Khoảng ngày lưu `<key>From` và `<key>To`; khoảng số lưu `<key>Min` và
`<key>Max`. Khi cập nhật khoảng ngày sẽ phát ra cả hai đầu trong một lần gọi `onChange`, bảo toàn
các giá trị bộ lọc khác. Truyền `dateRangeTranslations` và
`dateRangePickerTranslations` trên `<FilterToolbar>` để bản địa hóa các ô nhập `date-range`
và popover lịch; thuộc tính `placeholder` trên từng mục `date-range` riêng lẻ
sẽ ghi đè placeholder dùng chung của khoảng ngày. Một khoảng bán phần, bao gồm cả
số không, được tính là đang kích hoạt và có thể đặt lại. `onReset` cho phép phía host khôi phục
các giá trị mặc định của riêng nó.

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

Dùng `width` cho neo trái/phải và `height` cho neo trên/dưới
(không có prop `size` đặt sẵn). Các biến thể thông qua prop `variant`:
- `temporary` (mặc định) — phủ lên nội dung, đóng khi nhấp vào lớp nền mờ
- `persistent` — đẩy nội dung sang bên
- `permanent` — luôn hiển thị

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="vi" />

Trình bọc nội dung xếp chồng theo chiều dọc (`gap` nhất quán giữa các phần,
tùy chọn `fill`). Thành phần này **không** render phần đầu tiêu đề/breadcrumb
— hãy kết hợp `<Breadcrumbs>` + một tiêu đề phía trên nó, hoặc dùng một
layout. Để hiển thị breadcrumb, hãy dùng component `<Breadcrumbs>`
độc lập (ở trên):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="vi" />

Dùng `DocSidebar` cho các trang và `DocSectionNav` cho các tiêu đề mục trong trang
hiện tại. Gán cho mỗi trang một ID ổn định và một `href` để trang có thể mở trong
tab khác. Truyền ID trang hiện tại vào `activeId`. Đối với một chương chỉ dùng
để nhóm các chủ đề, hãy cung cấp `children` và bỏ qua `href`.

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

Với layout tĩnh của Lumen, `DocSidebar` tự động đăng ký bộ khởi tạo cho
trang hiện tại. Một chỉ mục tùy chỉnh cũng có thể dùng hành vi tương tự.
Đặt phần tử gốc của nó **bên trong** một thẻ `nav` hoặc `aside` có thể cuộn.
Dùng tiêu đề và ID mục đầu tiên ổn định trên cả server và client.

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
các đích fragment trong thanh bên và thao tác cuộn thủ công của người đọc. Hook phía
server trả về một đối tượng rỗng nếu không có renderer thu thập hoặc khi bị vô
hiệu hóa. Khi tắt script, liên kết hiện tại vẫn được đánh dấu và sử dụng được bình thường.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="vi" />

`<Accordion>` được điều khiển bằng cấu hình — truyền vào một mảng `items` (không
có thành phần con `<Accordion.Item>`). Mặc định chỉ mở một mục tại một thời điểm;
truyền `multiple` để cho phép mở nhiều bảng cùng lúc:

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
Một wrapper tiện ích `<SimpleAccordion>` cũng được export; nó gán `id` và
`aria-controls` xác định dựa trên `useId()` lên `AccordionSummary`, đồng thời
giữ nguyên mọi `id` deep-link bên ngoài xuyên suốt SSR và hydration.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="vi" />

Module `animate` export `AnimateBorder` — một `Box` có đường viền gradient
chuyển động — và `MotionLazy`, một provider tải lười các tính năng framer-motion
(không có wrapper hiệu ứng xuất hiện tổng quát kiểu `<Animate type="fade-up">`):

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

Nhúng trực tiếp một SVG và áp dụng màu qua CSS mask (mặc định dùng
`currentColor` — bạn có thể truyền bất kỳ màu CSS nào, ví dụ một theme
token thông qua `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Giúp bạn đổi màu icon mà không cần xuất nhiều bản sao cho từng màu.

### Ngăn cài đặt — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="vi" />

Ngăn cài đặt trong ứng dụng (chế độ giao diện, bố cục, bộ màu đặt sẵn).
Bọc ứng dụng trong `<SettingsProvider>`, gắn `<SettingsDrawer>` một lần và
mở nó qua hook `useSettingsDrawer` — không có một component `<Settings>`
đơn lẻ nào với các prop `open`/`onClose`:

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
từ `@omnitron-dev/prism/state`) — lưu bền vững vào localStorage. Truyền `labels`
vào `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`) để bản địa hóa tiêu đề
ngăn (được nối tới `aria-labelledby` của phần tử paper), các nút điều khiển bảng
và tên chế độ giao diện.

### Nhật ký thay đổi — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="vi" />

Render dòng thời gian các thay đổi (không có một component `<Changelog>`
đơn lẻ — hãy kết hợp `<ChangelogTimeline>` với các phần tử con
`<ChangelogEntry>`):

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

## Khả năng truy cập — trên toàn bộ danh mục {#accessibility--across-the-catalog}

Mọi component tương tác:

- **Quản lý tiêu điểm** — `useFocusTrap` trong modal/drawer,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) khi đóng.
- **Điều hướng bằng bàn phím** — đầy đủ tính năng cho menu, tab,
  stepper, bảng lệnh, lightbox.
- **Vai trò ARIA** — các thuộc tính `role` / `aria-*` chính xác.
- **Văn bản cho trình đọc màn hình** — trình trợ giúp style `srOnly`, `SkipLink`
  và `announceToScreenReader` (`@omnitron-dev/prism/core`) cho các nút chỉ có
  icon và các chỉ báo có trạng thái.
- **Giảm chuyển động** — hiệu ứng tuân thủ `prefers-reduced-motion`.

Các nút bấm / ô nhập liệu / ô chọn kế thừa nền tảng khả năng truy cập
của MUI v9, vốn đạt chuẩn WCAG 2.1 AA ngay từ đầu.

## Refs (React 19) {#refs-react-19}

Mọi component của prism đều để lộ phần tử DOM bên dưới thông qua
prop `ref` tiêu chuẩn. React 19 truyền `ref` trực tiếp qua props —
**không có lớp bọc `forwardRef`** trung gian, và phía mã gọi sử dụng
cũng không cần `React.forwardRef`.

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

Các component cung cấp imperative handle sẽ gắn kiểu handle qua trường
`ref?: Ref<HandleType>` trên interface props của chúng — cách dùng tại
nơi gọi hoàn toàn tương đồng, không cần thủ tục `useImperativeHandle`
rườm rà ở phía sử dụng.

## Slot props trong MUI v9 {#mui-v9-slot-props}

Đối với các component có slot (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), prism export lại API `slotProps` của MUI v9.
Các dạng cũ `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
vẫn hoạt động để tương thích ngược nhưng sẽ phát ra cảnh báo lỗi thời ở
chế độ dev của MUI v9 — hãy chuyển sang `slotProps={{ input: { … } }}`
v.v. khi bạn chỉnh sửa từng nơi sử dụng.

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

## Import component {#per-component-subpaths}

Sử dụng barrel component cho các control bên dưới. Trang [chỉ mục gói](../../reference/api-index.mdx) liệt kê các điểm vào riêng cho những tính năng lớn hơn, chẳng hạn như bản đồ và trình soạn thảo nghiên cứu.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Các thành phần khác được export {#also-exported}

Những thành phần này được export từ `@omnitron-dev/prism/components` nhưng chưa có
mục riêng ở đây. Chúng được liệt kê kèm chữ ký thực tế thay vì các ví dụ tự tạo —
thông tin quan trọng là chúng có tồn tại.

### Danh sách và bố cục {#lists-and-layout}

| Component | Chữ ký | Mô tả |
| --------- | ------ | ----- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Danh sách dạng cửa sổ (windowed list) trên nền `@tanstack/react-virtual`. Đo kích thước hàng ngay khi mount, nên **hỗ trợ chiều cao biến thiên** và một hàng có thể mở rộng mà không làm hỏng thanh cuộn. Hãy giữ `getKey` ổn định và truyền mảng `items` mới khi sắp xếp lại để các phép đo hàng đã cache được giữ nguyên qua các lần cuộn và render lại không liên quan của component cha. Đặt `maxHeight` khi phần tử cha không giới hạn chiều cao, ví dụ bên trong Dialog (áp dụng `contain: 'content'` thay vì `'strict'` để vùng nhìn tự động chiều cao vẫn hiển thị). `onEndReached` đo khoảng cách cuộn thực tế so với `loadMoreThreshold` và kích hoạt một lần cho mỗi lần chạm ngưỡng (và kích hoạt lại nếu phần đuôi được nối thêm vẫn nằm trong phạm vi) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Bọc mỗi phần tử con trực tiếp vào một ô lưới |
| `ContentRoot` | styled `div` | Thẻ `div` kiểu chữ mà trình render nội dung vẽ vào |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Điều hướng tài liệu](#doclayout) với thanh thu gọn tùy chọn |

### Nội dung {#content}

| Component | Chữ ký | Mô tả |
| --------- | ------ | ----- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (trong `content-renderer`) bổ sung tô sáng cú pháp; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) render Markdown + HTML đã làm sạch mà không kèm bộ ngữ pháp tô sáng; cả hai đều nhận `math` để tải lười KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Một emoji từ bộ biểu tượng mà không cần tải tập dữ liệu của bộ chọn (subpath độc lập `@omnitron-dev/prism/components/emoji`; trạng thái lỗi Twemoji SVG được cô lập theo từng ký tự `native`) |
| `FlagIcon` | `{ code, … }` | Quốc kỳ, như được dùng bởi `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` có dự phòng bằng icon khi nguồn ảnh lỗi |

### Phản hồi và lớp phủ {#feedback-and-overlays}

| Component | Chữ ký | Mô tả |
| --------- | ------ | ----- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Cảnh báo nằm trong luồng nội dung thay vì ở mép trang. Với lỗi biểu mẫu, xem quy tắc trong [Biểu mẫu](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar không cần provider — dành cho bề mặt không có `<PrismProvider>` phía trên |
| `CustomPopover` | `{ … }` | Popover mà `usePopover()` được xây dựng để điều khiển |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Các ảnh đại diện xếp chồng kèm số lượng vượt quá giới hạn |

### Biểu đồ {#charts}

| Component | Chữ ký | Mô tả |
| --------- | ------ | ----- |
| `ChartLegends` | `{ … }` | Các hàng chú giải, có thể dùng tách rời khỏi biểu đồ |
| `ChartLoading` | `{ sx, className, type }` | Skeleton có hình dạng biểu đồ |

### Thành phần nội bộ điều hướng {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` và `NavSectionMini`
là API điều hướng và đã được tài liệu hóa ở trên. Các phần tử cấu thành nên
chúng — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — được
export để dự án có thể xây dựng dạng điều hướng mà bốn cấu hình đặt sẵn không
bao phủ. Chỉ dùng đến chúng trong trường hợp đó; các cấu hình đặt sẵn đã tích hợp
sẵn hành vi hỗ trợ khả năng truy cập.

### Ở trang khác {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` và `MapCoverageLayer` có trang riêng:
[Bản đồ](./maps.md). Các ô nhập liệu `Field.*` nằm trong [Biểu mẫu](./forms.md).

## Tài liệu nghiên cứu {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

`@omnitron-dev/prism/components/research` bổ sung luồng chuyển đổi bảo toàn mã nguồn Markdown → tài liệu định kiểu → React (và export thành phần độc lập `ResearchDiagram` hỗ trợ `embeddedMedia?: 'inline' | 'text'` để chấp nhận các lưu đồ chỉ chứa văn bản nghiêm ngặt trước khi tải Mermaid, đồng thời giữ các engine không phải Mermaid ở dạng khối mã nguồn). Import `@omnitron-dev/prism/components/research/styles.css` một lần. Thành phần này hỗ trợ GFM, neo tiêu đề Unicode ổn định, khối chú thích (admonition), tab, KaTeX và biểu đồ Mermaid nghiêm ngặt. `parseResearchMarkdown(source, documentId)` trả về cây tài liệu, dàn ý tiêu đề và thông tin chẩn đoán; các thuộc tính nút giữ nguyên vị trí trong mã nguồn.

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

Sử dụng `$...$` / `$$...$$` cho công thức toán học, khối rào `mermaid` cho biểu đồ và khối rào `prism` chứa `{"type":"quantity","version":1,"props":{"value":3}}` cho widget đã đăng ký. `:::note`, `:::warning` và `:::tabs` với `:::tab{label="..."}` lồng nhau sử dụng cú pháp directive. Các widget tùy chỉnh là những React component thông thường thuộc quyền sở hữu của host với cơ chế xác thực prop theo phiên bản rõ ràng. Mã nguồn không thể import JavaScript, đăng ký component hay cấp quyền truy cập. Các registry thuộc về từng tài liệu riêng lẻ, không phải trạng thái toàn tiến trình. `TipTapRenderer` cũng cung cấp `nodeRenderers` và `inheritRegisteredNodes`; các đăng ký toàn cục hiện có vẫn được hỗ trợ theo mặc định, trong khi `ResearchDocument` tắt tính kế thừa.

HTML thô và các cấu trúc không được hỗ trợ sẽ giữ nguyên trạng thái thụ động kèm theo chẩn đoán mã nguồn. Các engine biểu đồ không được hỗ trợ sẽ giữ nguyên mã nguồn; Pintora không được diễn giải như Mermaid. TeX chạy với chế độ tin cậy bị tắt và có giới hạn mở rộng/kích thước. Mã nguồn Mermaid không thể thay đổi cấu hình trình kết xuất; SVG được kết xuất sẽ được làm sạch (sanitize) và hiển thị dưới dạng ảnh SVG cô lập, bảo toàn các kiểu bố cục mà không chèn CSS do tài liệu kiểm soát vào trang. Các phần tử tương tác và liên kết bị loại bỏ; ranh giới ảnh của trình duyệt vô hiệu hóa script và tài nguyên bên ngoài. Các thay đổi giao diện (theme) được tuần tự hóa. Biểu đồ được căn giữa tối đa theo chiều rộng tự nhiên và thu nhỏ xuống 75% trên màn hình hẹp trước khi cuộn ngang; các trình kết xuất tùy chỉnh có thể tái sử dụng `diagramMediaStyle(viewBox, fit)` và `useDiagramFontRevision(fontFamily)` từ `@omnitron-dev/prism/components/doc-layout`. Truyền `sourceProfile="docusaurus"` khi kết xuất nội dung có sử dụng neo tiêu đề tường minh `{#id}`, liên kết phân mảnh có không gian tên và các callout theo kiểu Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, callout lồng nhau với dấu hai chấm bổ sung, thẻ mở chưa khớp theo nghĩa đen, khối rào nguyên vẹn bên trong mã/toán/HTML thô, và callout ngay sau một chú thích HTML hoàn chỉnh hoặc cặp thẻ `<div>` đơn giản). Để kết xuất tin nhắn không đáng tin cậy hoặc riêng tư, `Markdown` từ `@omnitron-dev/prism/components/content-renderer` và `MarkdownView` từ `@omnitron-dev/prism/components/markdown-view` hỗ trợ `embeddedMedia="text"` để hiển thị mô tả hình ảnh trong khi vẫn giữ các liên kết thông thường có thể nhấp được. Các giới hạn về mã nguồn/AST/khối/cạnh giới hạn dữ liệu đầu vào được chấp nhận, **không phải thời gian thực thi**: Mermaid chạy trên luồng chính của trình duyệt. Các widget do host sở hữu phải độc lập tuân thủ các chính sách về khả năng truy cập, tài nguyên, mạng và quyền hạn của host. Trình kết xuất này chỉ đảm nhiệm phần trình bày, không thực hiện kiểm tra chứng minh hay ngữ nghĩa chứng minh theo miền cụ thể. Host sở hữu danh tính bản sửa đổi bất biến, xác minh digest, phân quyền và xuất bản. Các khối không xác định hoặc gặp lỗi sẽ bảo toàn mã nguồn thay vì giả mạo là đã xác minh thành công.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Trình soạn thảo khoa học hướng khối sử dụng Tiptap/ProseMirror và cùng hợp đồng Markdown, toán học, biểu đồ và widget như `ResearchDocument`.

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

`initialSource` được thiết kế có chủ đích chỉ là giá trị khởi tạo ban đầu, không phải một chuỗi được kiểm soát theo từng lần gõ phím. Hãy thay thế React `key` khi tải phiên bản khác hoặc khi đối chiếu xung đột một cách tường minh. `onChange` nhận một `ResearchSnapshot` bất biến đồng bộ (`format`, `blocks`, `getSource()`); thao tác lưu không cần chờ bản cập nhật debounce. Hãy lưu trữ Markdown được trả về, không phải ProseMirror JSON nội bộ. Host sở hữu các bản sửa đổi, phân quyền, yêu cầu lưu, xung đột và cộng tác.

| Prop | Mục đích |
| ---- | ------- |
| `initialSource` | Markdown ban đầu. Mã nguồn gốc được giữ nguyên cho các khối không thay đổi. |
| `onChange` | Snapshot của transaction; lưu giữ snapshot mới nhất trong một ref để tránh kết xuất lại toàn bộ ứng dụng. |
| `ref` | `getSnapshot()` và `focus()`. |
| `readOnly` | Khóa cả các điều khiển lẫn bề mặt có thể chỉnh sửa. |
| `maxSourceLength` | Giới hạn độ dài mã nguồn theo đơn vị mã UTF-16, bị ràng buộc bởi giới hạn toàn cục của trình phân tích cú pháp nghiên cứu. |
| `labels`, `previewLabels` | Các nhãn điều khiển trình soạn thảo và nhãn xem trước khoa học dùng chung. |
| `widgets` | Registry `ResearchWidgets` tường minh, theo phạm vi. |
| `insertions` | Các công thức chèn khối bổ sung `{ id, label, source, keywords? }` do host cung cấp. |
| `blockControls` | Hiển thị một thanh lề khối theo ngữ cảnh (mặc định `true`). Các lệnh bàn phím vẫn khả dụng khi bị ẩn. |
| `className`, `sx` | Tùy chỉnh trình bày tương thích với theme. |

Gõ `/` trong một đoạn văn trống để mở bảng chọn chèn nội dung. Tiêu đề, danh sách, danh sách công việc, mã nguồn, phương trình nội tuyến và bảng GFM thuần túy có cấu trúc chỉnh sửa được. Phương trình dạng khối, biểu đồ, widget đã đăng ký và cú pháp không được hỗ trợ sẽ bảo toàn mã nguồn dưới dạng các khối nguyên tử kèm bản xem trước khoa học và hộp thoại mã nguồn. Thanh lề ngữ cảnh cung cấp tính năng chèn và menu khối tại khối đang được trỏ chuột hoặc đang chọn. Kéo tay cầm để sắp xếp lại thứ tự; sử dụng menu trên thiết bị cảm ứng. Phím Ctrl/Command + Alt + Up/Down di chuyển khối hiện tại mà không cần con trỏ. Cả ba đường dẫn đều dùng chung các transaction ProseMirror dựa trên danh tính, từ chối các danh tính cũ và giữ nguyên con trỏ bên trong đoạn văn đã di chuyển. Mỗi thao tác khối rời rạc là một bước hoàn tác (undo) độc lập, tách biệt với thao tác gõ liền kề. Các nhãn `blockMenu` và `dragBlock` có thể bản địa hóa được. Chỉ một thanh lề được gắn cho toàn bộ tài liệu; nội dung khoa học không bị sao chép sang cây DOM có thể chỉnh sửa thứ hai. Các thao tác chỉnh sửa toàn tài liệu và chỉnh sửa mã nguồn khối là những thao tác tường minh. Chuyển sang `readOnly` sẽ đóng các hộp thoại chỉnh sửa đang mở và khóa các lệnh transaction. Các nhịp gộp ô bảng không được hỗ trợ và các thao tác vượt ngân sách sẽ bị từ chối, không bị làm phẳng hay cắt bớt một cách âm thầm; nếu bộ lọc ProseMirror từ chối một transaction chỉnh sửa tài liệu, mã nguồn khối hoặc liên kết, trình soạn thảo sẽ phát sinh `source_rejected` và giữ hộp thoại mở với dữ liệu người dùng nhập còn nguyên vẹn.

Các khối không chạm tới sẽ bảo toàn ký tự xuống dòng và cú pháp gốc. Các khối được hỗ trợ sau khi chỉnh sửa sẽ được tuần tự hóa với cơ chế escape Markdown. Đây **không** phải là cam kết bảo toàn chính xác từng byte sau mọi chỉnh sửa: việc truyền qua bảng tạm HTML có thể chuẩn hóa Markdown thông thường. Các nguyên tử công thức, mã nguồn khoa học không minh bạch và định dạng được hỗ trợ sẽ được giữ lại. Liên kết kiểu tham chiếu, bảng căn chỉnh và các cấu trúc chưa xác định vẫn là khối mã nguồn thay vì bị xấp xỉ gây mất dữ liệu. ID khối theo phiên không phải là ID xuất bản hay trích dẫn ổn định; hãy lưu giữ danh tính phiên bản bất biến và bộ định vị mã nguồn trong mô hình của ứng dụng.

Các bản xem trước khoa học được kích hoạt khi ở gần khung nhìn (viewport). React không kết xuất lại tài liệu cha cho mỗi transaction; quá trình tuần tự hóa khối không thay đổi được lưu đệm theo nút ProseMirror bất biến. Việc tuần tự hóa và xác thực cấu trúc vẫn có chi phí tỷ lệ thuận với tài liệu, và các node view của React cũng có chi phí riêng. Hãy đo độ trễ nhập liệu trên trình duyệt tách biệt với quá trình phân tích cú pháp hoặc tuần tự hóa; không có cam kết nào về thời gian chỉnh sửa hằng số hay kích thước tài liệu tùy ý.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

Một bề mặt React Flow có thể cấu hình dành cho các quan hệ tri thức định kiểu. Mô hình dữ liệu độc lập với tọa độ nút của React Flow. Một quan hệ là một nút hạng nhất với các lần xuất hiện đầu vào và đầu ra có tên và thứ tự; nó không bị làm phẳng thành các cạnh theo cặp không liên quan.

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

Component này không chứng thực quan hệ. Host xác định liệu quan hệ đó đại diện cho trích dẫn, giả thuyết, suy diễn hay một quan hệ khác. Các thành phần tham gia lặp lại ở các vai trò khác nhau được bảo toàn và chu trình được phép tồn tại. Quá trình xác thực đầu vào từ chối các danh tính trùng lặp và tham chiếu treo. ID thực thể và ID quan hệ có không gian tên độc lập.

| Prop | Mục đích |
| ---- | ------- |
| `data` | `KnowledgeGraphData` gồm các thực thể và quan hệ. |
| `visibleBudget` | Số nút thực thể + quan hệ hiển thị tối đa; mặc định 300. |
| `labels` | Các điều khiển, hướng dẫn và thông tin chẩn đoán đã được bản địa hóa. |
| `onSelect` | Lựa chọn thực thể hoặc quan hệ, bao gồm cả việc bỏ chọn. |
| `layout` | Tọa độ do host cung cấp cho một `KnowledgeProjection`. |
| `onLayoutChange` | Tọa độ trực quan sau khi kéo; không phải là một biến đổi đồ thị mang tính ngữ nghĩa. |
| `renderDetails` | Trình kiểm tra của host cho đối tượng được chọn. |
| `height` | Chiều cao bản đồ, mặc định 560px. |
| `edgeLabelGap` | Khoảng cách tối thiểu trong không gian canvas giữa các nhãn vai trò đã đo và các nút; mặc định 8. |
| `edgeLabelMaxWidth` | Chiều rộng nhãn tối đa trước khi ngắt dòng, tính theo đơn vị canvas; mặc định 240. |
| `className`, `sx` | Tùy chỉnh kiểu dáng và tích hợp theme. |

Chỉ mục có thể tìm kiếm và bản đồ dùng chung trạng thái lựa chọn. Điều khiển mở rộng mở ra một không gian làm việc toàn màn hình hỗ trợ khả năng truy cập, với hộp thoại lấy tên trợ năng từ tiêu đề đồ thị hiển thị (`aria-labelledby`) đồng thời giữ nguyên lựa chọn và bố cục; phím Escape hoặc nút Thu gọn sẽ đóng hộp thoại và khôi phục tiêu điểm bàn phím về nút mở rộng (`labels.title`, `labels.expand` và `labels.collapse` bản địa hóa các điều khiển này). Các điều khiển chỉ mục hỗ trợ truy cập bằng bàn phím và chế độ xem danh sách cung cấp phương án thay thế cho điều hướng không gian. Một vùng lân cận có giới hạn chỉ tiếp nhận một quan hệ khi đi kèm đầy đủ tất cả các điểm đầu cuối của nó. Giao diện người dùng báo cáo tường minh các quan hệ bị lược bỏ. Một đồ thị lớn bắt đầu bằng một chỉ mục để người dùng chọn vùng lân cận; việc thiếu một cạnh trên chế độ xem đó không đồng nghĩa với việc không có mối quan hệ. Chỉ truyền dữ liệu đã được cấp quyền: ngân sách trình bày này không phải là kiểm soát truy cập, giới hạn lưu trữ hay sự thay thế cho phân trang phía máy chủ. Lưới mặc định là một bố cục khởi đầu tất định, không phải thứ tự nhân quả. Sử dụng `entityNodeId` và `relationNodeId` khi cung cấp tọa độ.

Các nhãn vai trò dùng chung một lớp sắp đặt vị trí đã được đo đạc. Mọi lần xuất hiện có thứ tự đều giữ nguyên văn bản đầy đủ và danh tính của nó, bao gồm cả các thành phần tham gia lặp lại. Prism đo hộp nhãn đã kết xuất, ngắt dòng các vai trò dài và đặt các hộp tránh chồng lấn với các nhãn và nút khác. Các nhãn bị dịch chuyển có đường dẫn chấm nối tới trung điểm đường đi của chính chúng. Vị trí sắp đặt mang tính tất định đối với hình học đã đo; nó không khẳng định một bố cục tối thiểu toàn cục hay mã hóa mức độ ưu tiên ngữ nghĩa thông qua vị trí.

Component này tính toán lại vị trí sắp đặt khi đường dẫn, văn bản, phông chữ hoặc kích thước nút thay đổi. Thao tác kéo (pan) và thu phóng (zoom) biến đổi trên cùng một hình học không gian thế giới. Điều khiển vừa khung hình bao gồm cả các nhãn nằm ngoài ranh giới nút; các chỉnh sửa tiếp theo giữ nguyên khung nhìn của người dùng. Tất cả các cạnh được tiếp nhận đều vẫn được gắn (mount) để kỹ thuật loại bỏ theo khung nhìn (viewport culling) không thể âm thầm loại bỏ các vai trò hoặc làm thay đổi vị trí của chúng. `visibleBudget` vẫn giới hạn phép chiếu liên thuộc được tiếp nhận. Chọn một đường nối để kiểm tra quan hệ của nó cùng danh sách cổng có thứ tự đầy đủ; chỉ mục có thể tìm kiếm vẫn là một lựa chọn thay thế bằng bàn phím. Sử dụng `useKnowledgeNavigation` từ `@omnitron-dev/prism/components/knowledge-graph` để quản lý điều hướng vùng lân cận lồng nhau (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) trong khi vẫn bảo toàn tiêu điểm.

### Lựa chọn engine và phạm vi {#engine-choices-and-scope}

Trình soạn thảo khoa học mở rộng stack Tiptap/ProseMirror hiện có, tránh tạo ra một mô hình tài liệu thứ hai không tương thích. BlockNote cung cấp trải nghiệm dạng khối dựng sẵn trên ProseMirror; Lexical cung cấp một hệ thống trạng thái trình soạn thảo và plugin khác; Slate/Plate, Milkdown, Editor.js và Quill đưa ra các hợp đồng tích hợp khác nhau. Không lựa chọn nào tự động nhanh hơn cho khối lượng công việc này. Hướng đi được chọn giữ thiết kế MUI thuộc quyền sở hữu của host trong Prism, khả năng bảo toàn Markdown và kết xuất khoa học dưới cùng một hợp đồng. [Hướng dẫn hiệu năng](https://tiptap.dev/docs/guides/performance) của Tiptap là cơ sở cho các subscription giao dịch và cơ chế kết xuất React cô lập.

React Flow được dùng cho các sơ đồ quan hệ tương tác có thể kiểm tra. [Hướng dẫn hiệu năng](https://reactflow.dev/learn/advanced-use/performance) của thư viện này định hướng cho các component nút ổn định, phép chiếu được ghi nhớ (memoized) và góc nhìn có giới hạn. Các trình kết xuất Canvas hoặc WebGL như Cytoscape hoặc Sigma vẫn là lựa chọn khả thi ở cấp host cho chế độ xem tổng quan tổng hợp sau khi đo đạc quy mô thực tế. Component hiện tại không phải là một canvas hàng triệu nút không giới hạn hay một engine suy luận ngữ nghĩa. Cả hai component đều hỗ trợ nhãn, dữ liệu, chính sách và registry mở rộng do ứng dụng sở hữu; không component nào yêu cầu một backend miền cụ thể.

Trình soạn thảo nghiên cứu của Prism là một giao diện được triển khai độc lập trên lõi Tiptap/ProseMirror mã nguồn mở. Nó không bao gồm template Tiptap Notion trả phí. Kiểu tương tác khối không phải là định dạng lưu trữ hay mô hình chứng minh. Cộng tác thời gian thực, định danh khối bền vững, bản nháp ngoại tuyến, các lệnh ngữ nghĩa đặc thù miền và kiểm tra chứng minh đều đòi hỏi các giao thức host tường minh và không được ngầm hiểu bởi các điều khiển khối. Bộ kiểm thử chấp nhận trên trình duyệt bao phủ thao tác kéo thực tế, di chuyển bằng bàn phím, bố cục tối hẹp, khả năng truy cập và snapshot nguồn đã tuần tự hóa chính xác. Một mẫu gõ 2000 khối riêng biệt ghi lại thời gian beforeinput-to-animation-frame; đây là các phép đo chẩn đoán cục bộ, không phải chỉ số INP thực tế ngoài môi trường sản xuất hay tuyên bố là trình soạn thảo nhanh nhất.

### Các component được export bổ sung {#additional-exported-components}

| Component / helper | Entry point | Mục đích |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Bộ chọn emoji có thể tìm kiếm (bộ dữ liệu ~80 kB gz; import qua subpath riêng để giới hạn theo route) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Trình kết xuất ký tự emoji đơn lẻ không kèm danh mục tìm kiếm của bộ chọn |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Trình kết xuất Markdown + HTML đã làm sạch không kèm bộ ngữ pháp tô sáng cú pháp (hỗ trợ `math` cho KaTeX tải lười) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Hình ảnh theo tỷ lệ khung hình cùng các nút thao tác ảnh đại diện/banner hỗ trợ khả năng truy cập (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Các trường biểu mẫu tải tệp lên cô lập, không kèm bộ chọn ngày/giờ hay bundle trình soạn thảo |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Style bottom-sheet di động tái sử dụng dưới ngưỡng `sm` cho `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Helper style chip tùy chọn để xuống dòng các nhãn dài không có khoảng trắng trong khi giữ icon/nút xóa không bị co lại |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Khối sơ đồ Mermaid độc lập với danh sách cho phép lưu đồ dạng văn bản `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Bố cục nhãn bản đồ không chồng lấn theo thứ tự ưu tiên xung quanh các điều khiển MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Hiển thị TipTap có cấu trúc chỉ đọc không kèm phụ thuộc trình soạn thảo |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Bảng so sánh số theo dải dùng chung hỗ trợ khả năng truy cập với các hình dạng SVG phân biệt |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Thanh phân trang con trỏ mờ hỗ trợ khả năng truy cập (`first`, `previous`, `next`, `pending`, `labels`, `status`) có bảo toàn focus |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Các helper định dạng số thập phân chính xác và lượng coin trung lập với máy chủ (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Factory bộ giám sát cập nhật trung lập với máy chủ, không phụ thuộc React hay MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Thanh cuộn mục ngang bám cuộn CSS với `itemWidth` đáp ứng và mũi tên cuộn nhận biết hover |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip trạng thái đếm ngược theo ngôn ngữ địa phương chuyển đổi qua `later` → `soon` → `urgent` → `overdue` kèm tooltip `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Vị trí đặt có thể thu gọn dạng `tile`/`banner`/`compact` với trạng thái tải bảo toàn bố cục |
| `useAccordion` | `@omnitron-dev/prism/components` | Helper trạng thái accordion có kiểm soát/không kiểm soát |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Bộ kích hoạt boundary bắt buộc và các helper phân tích stack frame |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin spoiler cho Markdown và các helper chuyển đổi HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Các thành phần cơ bản và phần mở rộng thanh công cụ TipTap có thể tùy biến |

## Import component theo nhu cầu {#opt-in-component-imports}

Console import các component của mình thông qua các entry point gói chuyên biệt. Mỗi entry đều có cả JavaScript và tệp khai báo kiểu trong bản build phát hành, nhờ đó ứng dụng có thể sử dụng điều hướng, phản hồi và bảng dữ liệu mà không cần tải bản đồ hay trình soạn thảo văn bản đa dạng thức.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Các nhóm component sau có thể được import độc lập:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (cùng các subpath stylesheet `*/styles.css` chuyên biệt cho `content-renderer`, `knowledge-graph`, `map`, `research` và `research-editor`).

Sử dụng `@omnitron-dev/prism/core` (hoặc `@omnitron-dev/prism/core/ltr` cho các ứng dụng LTR cố định không dùng `stylis-plugin-rtl`) cho `PrismProvider` và các hook cốt lõi của nó, `@omnitron-dev/prism/ui` cho các thành phần cơ bản MUI v9 gọn nhẹ và `PrismDatePicker`, `@omnitron-dev/prism/layouts` cho kết hợp bố cục, `@omnitron-dev/prism/state` cho các store, `@omnitron-dev/prism/netron` cho RPC và auth guard, cùng các gói trung lập với máy chủ `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` khi muốn tránh phụ thuộc giao diện phía client. File barrel gốc vẫn giữ khả năng tương thích, nhưng import theo nhu cầu giúp bên sử dụng kiểm soát chặt chẽ hơn đồ thị phụ thuộc của mình.

## Xem thêm {#see-also}

- [Khối](./blocks.md) — các tổ hợp toàn trang được xây dựng từ các component
- [Bố cục](./layouts.md) — các component khung vỏ
- [Biểu mẫu](./forms.md) — `<Field>` + biểu mẫu điều khiển theo schema
- [Danh mục hook](./hooks-catalog.md) — toàn bộ 55 React hook
- [Giao diện](./theme.md) — màu sắc, kiểu chữ, chế độ tối
