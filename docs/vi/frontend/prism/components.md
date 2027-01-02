---
sidebar_position: 2
id: "vi/frontend/prism/components"
slug: "/vi/docs/frontend/prism/components"
title: "Danh mục component"
description: "Tài liệu tham chiếu từng component cho các widget trong Prism."
locale: "vi"
canonicalId: "frontend/prism/components"
canonicalSha256: "cb4d08c7a2b727eb"
---

# Danh mục component {#components-catalog}

Chọn một tác vụ, thử nghiệm ví dụ và mở **Source code** để xem mã TypeScript.
Tài liệu tham chiếu vẫn khả dụng ngay cả khi tắt JavaScript.

| Tác vụ | Đi tới |
| --- | --- |
| Giải thích lỗi hoặc hiển thị tiến trình | [Trạng thái và phản hồi](#status--feedback) |
| Đề xuất tải lại trang mà không làm mất bản nháp | [Thông báo cập nhật](#update-notices) |
| Trình bày bản ghi | [Hiển thị dữ liệu](#data-display) |
| Di chuyển giữa các màn hình | [Điều hướng](#navigation) |
| Thu thập dữ liệu nhập | [Biểu mẫu](#input--form) |
| Sắp xếp trang | [Tiện ích bố cục](#layout--utility) hoặc [bố cục trang](./layouts.md) |
| Lắp ghép không gian làm việc tài liệu | [Bố cục tài liệu](#doclayout) hoặc [không gian làm việc nghiên cứu](./research.md) |

Sử dụng [các block](./blocks.md) cho những phần màn hình hoàn chỉnh.
Kiểm tra [cách import](#per-component-subpaths) và [hành vi bàn phím](#accessibility--across-the-catalog)
trước khi tích hợp một component.

## Trạng thái & phản hồi {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Mẫu này bắt đầu ở trạng thái hợp lệ. Chọn **Show validation error** để kiểm tra
`FormAlert`; thông báo thuộc về ví dụ này.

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
| `onClose` | `() => void` | — | Callback đóng (chỉ render nút đóng khi `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Độ đậm nhạt trực quan |
| `icon` | `ReactNode \| false` | (suy ra tự động) | Ghi đè (hoặc `false` để ẩn) |
| `closable` | `boolean` | `false` | Hiển thị nút đóng (bắt buộc để `onClose` render nút) |

**`<FormAlert>`** là bề mặt chuẩn cho lỗi biểu mẫu **nội tuyến**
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

Giữ nguyên trình soạn thảo được mount khi có bản build mới. Tạo một monitor cho mỗi
ứng dụng và render thông báo của nó phía trên router. Trình đọc thuộc về
ứng dụng của bạn. Trong ví dụ này máy chủ phát hành `{ "version": "…" }`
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

Trình đọc ở trên chỉ so sánh các ID bản build. Đối với việc bảo trì, hãy dùng một endpoint
trạng thái đáng tin cậy để cấp phép hoặc kết thúc trạng thái tạm giữ một cách tường minh. Quyết định cách
hiển thị từng trạng thái trước khi bật phản hồi chặn.

| Snapshot | Người dùng nhìn thấy gì | Khi nào thay đổi |
| --- | --- | --- |
| `current` | Không có thông báo | Đồng thời là snapshot máy chủ ban đầu, trước lần đọc đầu tiên. |
| `scheduled` | Thông báo không chặn | `checkAt` tùy chọn theo mili-giây epoch yêu cầu đọc lại. Chạm mốc thời gian đó không thể tự bắt đầu trạng thái tạm giữ. |
| `holding` | Modal có `title` bắt buộc | Trạng thái đã xác minh hoặc `updates.hold(data)` sau khi bảo trì được xác thực từ chối yêu cầu. |
| `unconfirmed` | Thông báo chặn vẫn mở | Lần đọc thất bại hoặc mất kết nối trong khi đang tạm giữ. Cung cấp `updates.refresh()`. |
| `available` / `load-error` | Thông báo không chặn kèm hành động do bạn cung cấp | Bản build khác hoặc lỗi preload của Vite. Riêng lỗi tài nguyên không thể chứng minh có bản cập nhật. |

`useUpdateMonitor` khởi chạy và giải phóng observer cùng với component của nó.
Chu kỳ mặc định là 60 giây ở trạng thái bình thường và 5 giây khi đang bị chặn.
Các lần đọc hết thời gian chờ sau 5 giây. Tab bị ẩn hoặc ngoại tuyến sẽ dừng thăm dò và
kiểm tra lại khi quay trở lại. Một lần đọc thất bại đơn lẻ không thể xóa trạng thái tạm giữ. Giữ nguyên
biểu mẫu được mount phía sau modal. Nhấn Escape hoặc nhấp vào backdrop không thể đóng
nó. Monitor không bao giờ tải lại tab hay thử lại thao tác của người dùng.
Để khởi tạo monitor trong module bootstrap sớm hoặc mã độc lập với máy chủ
mà không kéo theo React hay MUI, hãy import `createUpdateMonitor` (cùng các kiểu
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
từ `@omnitron-dev/prism/update-monitor` — subpath này export cùng một factory
như `@omnitron-dev/prism/components/alert` trong khi vẫn giữ `useUpdateMonitor` và
`UpdateNotice` bên trong entry giao diện người dùng.
Xem cách [Console xử lý route bị lỗi](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` cũng export `<NotificationCenter>`, một
hộp thoại thông báo hỗ trợ truy cập bằng bàn phím được Console và các không gian làm việc
nghiên cứu cộng tác sử dụng. Việc mở hộp thoại không bao giờ tự động đánh dấu đã đọc;
ứng dụng chủ cung cấp danh sách đã phân trang và được cấp quyền `items: NotificationCenterItem[]`,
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
    <SnackbarProvider defaultDuration={4_000}>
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
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` cũng cung cấp các hàm rút gọn `success` / `error` / `warning` /
`info` / `close`. Cấu hình `defaultDuration`, `defaultPosition`
và `sx` trên `<SnackbarProvider>` (`maxSnackbars` được khai báo trên kiểu props
để tương thích nhưng bị bỏ qua khi chạy: tại một thời điểm chỉ có tối đa một snackbar được render,
và mỗi lần gọi `show()` sẽ thay thế snackbar hiện tại).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="vi" />

`<ConfirmDialog>` là component được kiểm soát (controlled) — truyền xuyên suốt `open` /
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

`onConfirm` có thể là hàm bất đồng bộ — truyền `loading` để hiển thị vòng xoay
trong khi chờ hoàn tất. Bên trong, `<ConfirmDialog>` bảo vệ cả `onConfirm` và
`onClose` bằng ref `acting` đồng bộ để các cú nhấp đúp nhanh hoặc callback gọi lồng nhau
bị bỏ qua trước khi React commit trạng thái disabled, chặn các phím `Enter` giữ lặp lại
(`event.repeat`) trên `DialogActions`, và di chuyển tiêu điểm vào
`[role="dialog"]` trong `useLayoutEffect` bất cứ khi nào `open && loading` vô hiệu hóa một
nút hành động đang được focus để tiêu điểm không rơi về `document.body` (giữ phím `Escape`
được bẫy bên trong hộp thoại ngay cả khi bị từ chối tức thì). Một preset `<DeleteDialog>` cũng được export. Truyền
`mobileSheet` (mặc định `false`) trên `<ConfirmDialog>` hoặc `<DeleteDialog>` — hoặc
áp dụng helper `mobileDialogSheetSx` được export từ
`@omnitron-dev/prism/components/confirm-dialog` vào `<Dialog scroll="paper" sx={mobileDialogSheetSx}>` tùy chỉnh của MUI
— để render dạng bottom sheet dưới ngưỡng `sm` (tối đa `90dvh`, nhận biết safe-area và `env(keyboard-inset-height)`,
nội dung cuộn được và các nút hành động tự xuống dòng) trong khi giữ nguyên desktop, `fullScreen`
và `scroll="body"`.

Đối với các phiên rà soát vận hành dài, nơi tiêu đề và nút quyết định phải luôn
hiển thị trong khi cuộn bằng chứng, `@omnitron-dev/prism/components/confirm-dialog`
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

Bỏ qua `onClose` khi chưa thể đóng phiên rà soát một cách an toàn; tiêu điểm sẽ quay về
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

Tooltip chuẩn của MUI tích hợp theme của Prism. Bọc một
phần tử con duy nhất (không dùng fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="vi" />

Thanh tải toàn màn hình — cách dùng điển hình là fallback cho Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Truyền `portal` để render qua portal, hoặc ghi đè
chỉ báo tiến trình qua `slots.progress` / `slotProps.progress`.
`SplashScreen` (toàn màn hình có thương hiệu) và `Spinner` (nội tuyến)
cũng được export.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="vi" />

Placeholder có hoạt ảnh trong khi dữ liệu đang tải.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` bọc Skeleton của MUI (`variant`: `text` /
`circular` / `rectangular`). Đối với các placeholder kết hợp, hãy dùng
các export chuyên dụng `<CardSkeleton>` và `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="vi" />

Thẻ trạng thái trống thân thiện. Dùng cho mọi danh sách có thể bị trống.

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

Cả `illustration` và `icon` đều nhận `ReactNode` (không có
hình minh họa đặt tên dựng sẵn). `icon` được render bên trong một
vòng tròn có màu bao quanh; `illustration` được render nguyên trạng.
`SearchEmptyContent` và `LoadingEmptyContent` là các biến thể
cài đặt sẵn.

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

Bắt các lỗi render đồng bộ. Không bắt được lỗi bất đồng bộ hoặc lỗi trong
event handler — những lỗi đó đi qua các trình xử lý lỗi toàn cục của window.
Bỏ qua `fallback` để dùng màn hình lỗi dựng sẵn (có chi tiết stack ở
chế độ dev).

Đặt một boundary cấp route xung quanh outlet và giữ các trình soạn thảo bền vững
bên ngoài nó. Nếu giá trị `resetKeys` mới gây ra lỗi, boundary sẽ
hiển thị fallback một lần. Một thay đổi tiếp theo đối với các key sẽ đặt lại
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

Các biến thể tuyến tính và hình tròn; chế độ xác định (determinate) và không xác định (indeterminate).
(Không có export `<Progress>` đơn lẻ — hãy chọn
component cụ thể.)

`CountdownRing` đếm ngược đến một **mốc thời hạn** (`Date` hoặc chuỗi
ISO), chứ không phải theo khoảng thời lượng: nó tồn tại qua việc remount và
tab chạy nền, cả hai trường hợp mà bộ đếm theo thời lượng đều xử lý sai.
`totalMs` chỉ là mẫu số cho phần tỷ lệ được tô đầy — bỏ qua
nó thì vòng tròn sẽ bắt đầu ở trạng thái đầy. Nó chuyển sang `warningColor` khi xuống dưới
`warningThresholdMs` và sang `expiredColor` khi quá hạn.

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
`change` (tỷ lệ phần trăm, hiển thị kèm hướng tăng/giảm), `icon`,
`color`, `subtitle` và `loading`. Thành phần này kế thừa
`Omit<CardProps, 'children'>`, nên `title` là một prop hợp lệ —
được kế thừa từ `Card` — nhưng đó là *tiêu đề của card*, không phải
số liệu thống kê. Một ô được truyền `title` và `total` sẽ hiển thị phần
tiêu đề với vùng số liệu trống bên dưới, đó là lý do cặp prop sai này
thoạt nhìn không có vẻ bị lỗi. Trên các container hẹp, `StatCard` sử
dụng inline container query (`containerType: 'inline-size'`,
`containIntrinsicInlineSize: '12rem'` khi có `icon`): cột văn bản xuống
dòng gọn gàng (`minWidth: 0`, `overflowWrap: 'anywhere'`), các khung
xương tải (loading skeleton) giới hạn ở `maxWidth: '100%'`, và phần bọc
`icon` trang trí (`aria-hidden="true"`) tự động ẩn khi chiều rộng dưới
`10rem`.

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | -------- | ------- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Độ nổi khối trực quan |
| `title` | `ReactNode` | — | Tiêu đề phần đầu card |
| `subheader` | `ReactNode` | — | Tiêu đề phụ phần đầu card |
| `headerAction` | `ReactNode` | — | Vị trí thao tác ở góc trên bên phải phần đầu |
| `actions` | `ReactNode` | — | Hàng thao tác ở chân card |
| `disablePadding` | `boolean` | `false` | Bỏ khoảng đệm (padding) nội dung |

`Card` mở rộng từ `Card` của MUI, nên các prop của MUI (`onClick`, `elevation`,
`sx`, …) đều được truyền thẳng xuống. `CardSection` và `StatCard` cũng được
xuất ra từ gói này. Các card thường được sắp xếp trong một `<Grid>` — bản thân
`<Card>` không xử lý bố cục.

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
| ---- | ---- | -------- | ------- |
| `src` | `string` | — | URL hình ảnh; dự phòng bằng chữ cái đầu tên nếu thiếu |
| `name` | `string` | — | Dùng để tạo chữ cái đầu + văn bản `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Chấm chỉ báo trạng thái |
| `badge` | `ReactNode` | — | Huy hiệu ở góc (ví dụ: số lượng) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Cơ chế dự phòng mang tính **tất định** — cùng một tên luôn tạo ra
cùng màu sắc + chữ cái đầu, giúp người dùng vẫn dễ nhận diện trực quan
ngay cả khi không có ảnh đại diện.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="vi" />

`<Badge>` bọc MUI Badge (dùng `badgeContent` / `variant="dot"`).
Để hiển thị lớp phủ đếm số lượng, helper `<CountBadge>` (với `count` /
`max`) tiện dụng hơn; `<StatusDot>` hiển thị một chấm trạng thái độc lập:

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

Bảng ở tầng thấp (low-level). Với hầu hết các bảng trong ứng dụng, nên ưu tiên
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) hoặc
`<AdminDataTable>` (được tái xuất từ `components/admin-filters`)
vì chúng bổ sung sẵn tính năng lọc, sắp xếp, phân trang và thao tác trên từng hàng.

`<Table>` hoạt động theo cấu hình — truyền vào `columns` + `data` (không phải
cách ghép thành phần `<TableRow>` / `<TableCell>` theo kiểu MUI):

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

Từ Prism 0.4.13, hãy đặt `rowHeader: true` trên cột dùng để định danh mỗi bản ghi. Các ô của cột đó trở thành tiêu đề hàng gốc (native row header), giúp trình đọc màn hình có thể nhận biết bản ghi khi đang đọc giá trị ở cột khác.
Thành phần này cũng hỗ trợ các prop `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — hiển thị một
`<tbody>` có nhãn cho mỗi nhóm trên trang hiện tại, với các hàng
`data-group-header` không thể chọn sẽ bị điều hướng phím mũi tên của
`TableViewport` bỏ qua và không tính vào số lượng phân trang, trong khi
vẫn giữ nguyên chỉ số trang gốc trong các callback của hàng),
và `loading` (xem `TableProps`). Cả `Table` và `AdminDataTable` đều sử dụng
`TableViewport` có giới hạn kích thước, hỗ trợ focus bằng bàn phím với
`scrollLabel` có thể bản địa hóa. Phần phân trang nằm ngoài vùng cuộn và tự
thích ứng với chiều rộng container (ẩn bộ chọn số hàng mỗi trang khi bỏ qua
`onRowsPerPageChange`, loại bỏ trùng lặp kích thước trang đang hoạt động và
đặt lại roving focus của menu phân trang khi mở lại);
`maxHeight` giới hạn chiều cao hiển thị các hàng. Các ô tiêu đề dính (sticky header) sử dụng bề mặt theme không trong suốt.
Các hàng có `onRowClick` chấp nhận phím `Enter` và `Space` không lặp lại khi
chính hàng đó đang được focus (bỏ qua sự kiện giữ phím `event.repeat`); các sự
kiện bàn phím từ những điều khiển tương tác lồng bên trong (bao gồm
`[role="combobox"]` và `[role="option"]`) vẫn giữ nguyên hành vi gốc.

Sử dụng `TableColumn.minWidth` hoặc `sx` của bảng để các cột dễ đọc.
`AdminDataTable` nhận `minWidth` cho bảng và `ColumnDef.minWidth` cho
từng cột riêng lẻ. Với bảng MUI tự ghép thành phần, hãy tái sử dụng trực tiếp
cùng một viewport đó:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Giữ phần phân trang bên ngoài `TableViewport`. Thành phần này chỉ cung cấp vùng cuộn,
không quản lý dữ liệu hàng, sắp xếp hay một cơ chế phân trang thứ hai.

Đối với các phép so sánh số trên cùng một dải giá trị, nơi cả người dùng
trình đọc màn hình lẫn người đọc thông thường đều cần giá trị chính xác
bên cạnh các điểm đánh dấu trực quan, `@omnitron-dev/prism/components/table`
(cũng được tái xuất từ `@omnitron-dev/prism/components` và gói gốc) xuất ra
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

`ComparisonScale` kết xuất một thẻ `<table>` gốc với các tiêu đề hàng, một
dải biểu đồ chấm SVG trang trí (`aria-hidden="true"`) và các giá trị `<bdi>`.
Mỗi hàng sử dụng một trong bốn hình dạng điểm đánh dấu phân biệt
(`'circle' | 'square' | 'diamond' | 'triangle'`); `0` được vẽ ở đầu dải giá trị,
`null` hiển thị `missingLabel` (mặc định `'—'`) không kèm điểm đánh dấu, còn
các cận không hợp lệ, ID trùng lặp, hình dạng không hỗ trợ hoặc giá trị nằm
ngoài dải sẽ ném ra `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (cũng được
tái xuất từ `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` và `@omnitron-dev/prism`) cung cấp một bảng
quản trị phân trang phía máy chủ, hỗ trợ sắp xếp và chọn hàng, được xây dựng
trên `TableViewport` với sự tách biệt rõ ràng các trạng thái đọc để các hàng
cũ và tổng số chưa xác thực không bao giờ bị rò rỉ qua các thay đổi truy vấn
hoặc phân quyền.

| Trạng thái | Props | Hành vi hiển thị |
| --- | --- | --- |
| Lần đọc đầu tiên hoặc thay đổi phạm vi | `loading={true}` (ưu tiên cao hơn `refreshing`) | Đặt `aria-busy="true"` trên bảng, hiển thị nhãn `role="status"` (`loadingLabel`, mặc định `'Loading data…'`) bên ngoài bảng đang bận, hiển thị các hàng skeleton `aria-hidden`, đồng thời ẩn các hàng trước đó, `loadError`, `renderExpanded`, `bulkActions` và `TablePagination` (ngăn hiển thị sớm tổng số `0–0 of 0`). |
| Đang làm mới cùng trang đã được cấp quyền | `refreshing={true}` kèm `data` đã xác nhận (`loading={false}`) | Đặt `aria-busy="true"`, thông báo `refreshingLabel` (mặc định `'Refreshing data…'`, xuống dòng gọn gàng trên màn hình hẹp) bên ngoài bảng, giữ các hàng và dải trang hiện tại hiển thị ở chế độ chỉ đọc, vô hiệu hóa sắp xếp, chọn hàng, điều hướng bàn phím của `TableViewport` và phân trang (đóng ngay mọi menu số hàng mỗi trang đang mở qua portal bằng `<TablePagination key={busy ? 'pending' : 'ready'}>`), ẩn `bulkActions` và `loadError` cục bộ, đặt `inert` trên `<tbody>`, tạm giữ focus bàn phím từ một hàng có khóa (keyed row) hoặc hàng chi tiết mở rộng có khóa (`rowKey` hoặc `row.id != null` / `data-keyed`, giữ các hàng tương tác ở `tabIndex={-1}` và thêm tiền tố `group:` cho khóa fragment của nhóm) lên `TableViewport` (`[role="region"]`) và khôi phục focus về đúng nút DOM đó sau một lần làm mới hoàn tất sạch sẽ (hủy khôi phục nếu phân trang/sắp xếp thay đổi, có tương tác từ người dùng hoặc hàng đó không còn tồn tại), đồng thời chặn con trỏ, nhấp chuột, sự kiện thay đổi, gửi biểu mẫu và kích hoạt bằng bàn phím từ các **React portal** bên trong ô hoặc hàng mở rộng (vẫn giữ `Tab` và `Escape` hoạt động để di chuyển focus và đóng thành phần). |
| Làm mới khi không có hàng khả dụng | `refreshing={true}` với `data={[]}` | Chỉ hiển thị trạng thái `refreshingLabel` và các skeleton `aria-hidden`; ẩn `emptyMessage`, `loadError`, phân trang và `Previous page`. |
| Truy vấn xác nhận rỗng | `data={[]}`, `total={0}`, `!loading && !refreshing`, không có `loadError` | Hiển thị `<EmptyIcon />` và `emptyMessage` (`role="status"`), không có dải phân trang và các tiêu đề sắp xếp ở dạng văn bản thường không tương tác. |
| Trang sau bị rỗng | `data={[]}`, `total > 0`, `!loading && !refreshing`, không có `loadError` | Thông báo `paginationLabels.emptyPage` (mặc định `'No rows on this page'`) và hiển thị nút `Previous page` có thể focus (`paginationLabels.previousPage`) khi `page > 0` mà không hiển thị dải số trang gây hiểu nhầm. |
| Đọc thất bại | `loadError` khác rỗng, `!loading && !refreshing` | Khi `data={[]}`: hiển thị `loadErrorLabels.empty` (`'Could not load this data'`) + chi tiết lỗi, ẩn `emptyMessage` và phân trang, đồng thời giữ nút `Previous page` hoạt động khi `page > 0`. Khi `data.length > 0`: hiển thị biểu ngữ cảnh báo (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) phía trên các hàng hiện có. |

`AdminDataTable` không lưu bộ nhớ đệm nội bộ cho các trang trước đó. Bộ điều
khiển phân trang của nó ẩn bộ chọn kích thước trang khi bỏ qua
`onPageSizeChange`, loại bỏ trùng lặp `pageSize` đang hoạt động, đặt lại focus
của menu khi mở lại, đóng các menu kích thước trang đang mở nếu một thao tác đọc
làm gián đoạn chúng, tạm chuyển focus phân trang xuất phát từ bàn phím lên
`TableViewport` trong khi đang `busy`/`loading`, và khôi phục focus về nút
phân trang tương ứng khi trang được yêu cầu tải về (hoặc về nút
**Previous page** của trang rỗng khi một trang sau trở nên trống). **Chỉ** bật
`refreshing` khi người dùng đã xác thực, quyền hạn, workspace, bộ lọc, thứ tự
sắp xếp và số trang đều không đổi. Bất cứ khi nào một trong các yếu tố đó thay
đổi, hãy xóa `data`, `total`, `selectedKeys`, các menu hàng đang mở và
`loadError` trước đó, đặt `loading={true}`, và loại bỏ các phản hồi đến muộn
từ những yêu cầu đã bị thay thế.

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

Lớp bọc ApexCharts với các giá trị mặc định nhận biết chủ đề.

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

`useChart` hợp nhất các phần ghi đè của bạn vào các giá trị mặc định theo chủ đề Prism
(màu sắc, đường lưới, tooltip, phông chữ). Luôn đi qua hook này
thay vì truyền trực tiếp các tùy chọn ApexCharts thô — giúp giữ tính nhất quán
về giao diện.

Điểm vào `components/chart` độc lập giữ biểu đồ tách biệt khỏi tệp barrel component
chính của ứng dụng. Thư viện vẽ biểu đồ được tải lười (lazy-load). Chiều cao dạng số
giữ sẵn không gian cho biểu đồ trong lúc tải; lớp bọc có thể co lại bên trong không gian làm việc
flex/grid. Tooltip và chú giải (legend) kế thừa chủ đề đang kích hoạt, bao gồm cả các tiền tố
biến CSS tùy chỉnh. `prefers-reduced-motion` tắt hiệu ứng chuyển động ngay cả khi bên gọi bật chúng.

Đối với chuỗi thời gian vận hành, hãy sử dụng đường thẳng, đơn vị rõ ràng và nhãn thời gian
địa phương/UTC. `ChartSeries` chấp nhận `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` và
`Array<{ x: string | number; y: [number, number] | null }>` (cho các khoảng của `rangeBar` và
`rangeArea`, trong khi `number[]` ở cấp cao nhất vẫn giữ dạng số cho biểu đồ pie/donut).
Dùng `null` (`y: null`) cho các mẫu bị thiếu; không thay thế bằng số 0 hoặc nối liền
các khoảng trống dài. Cung cấp tên trợ năng (`role="img"`, `aria-label`) và một bản thay thế
dạng bảng khi giá trị chính xác có ý nghĩa quan trọng. Các điều khiển lựa chọn nên là
những nút bấm thông thường có thể thao tác bằng bàn phím nằm bên ngoài hình ảnh. `ChartLegends` tự động xuống dòng cho các nhãn dài.

Các giá trị `type` được hỗ trợ: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Không có loại `column` — hãy dùng `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="vi" />

Các slide được truyền dưới dạng **children** (không phải prop mảng `slides`):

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

Điều khiển trạng thái mở/chỉ mục bằng `useLightbox`, sau đó spread
`getLightboxProps()` vào `<Lightbox>` (component nhận vào một mảng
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

Chọn một điểm trên lớp GeoJSON cục bộ, kéo xoay bản đồ, hoặc xóa vùng chọn. Ví dụ chạy cùng worker bản đồ được đóng gói sẵn và dữ liệu riêng của nó.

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
ảnh dự phòng khi lỗi (URL `fallbackSrc` hoặc một `fallback` ReactNode),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, được kết xuất ngay cả khi
đang hiển thị `fallback` hoặc khi `src`/`srcSet` trống),
tải lười mặc định (tắt bằng `disableLazy`), và tùy chọn `placeholder` khi đang tải.
(`ratio` là tên prop — không phải `aspectRatio`.) Các cập nhật nguồn (`src`, `srcSet`, `sizes`,
`crossOrigin`, `referrerPolicy`) tăng một thế hệ kết xuất nội bộ giúp gắn lại (remount) phần tử
`<img>` bên dưới một cách đồng bộ và bỏ qua các callback `onLoad`/`onError` cũ từ những
yêu cầu đã bị thay thế, tránh hiện tượng nháy ảnh cũ qua các lần chuyển đổi nhanh `A → B → A`.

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

`ImageAction` bọc `<Image>` trong một `ButtonBase` hỗ trợ trợ năng với biểu tượng `CameraIcon` căn giữa
(`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`); hãy giữ mọi thao tác xóa dưới dạng
một nút ngang hàng thay vì lồng các phần tử tương tác vào bên trong nó.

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

Mỗi thẻ có dạng `{ id, name, slug, postCount, … }`; đám mây thẻ sẽ định cỡ
các thẻ tỷ lệ thuận với `postCount`. `variant="list"` sẽ kết xuất một danh sách
xếp hạng thay thế. `onTagClick` nhận toàn bộ đối tượng thẻ.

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
| `action` | `ReactNode` | — | Khe hành động bên phải |
| `linkComponent` | `ElementType` | — | `Link` của router cho điều hướng phía client |

Truyền `linkComponent` (ví dụ `Link` của react-router) để giữ các liên kết
breadcrumb điều hướng ở phía client. Gán đích đến thực sự cho các mục cấp cha và để trang hiện tại không có `href`. Trang hiện tại được thông báo với `aria-current="page"`. Các liên kết quay lại, breadcrumb và mục tràn được thu gọn đều đảm bảo kích thước vùng tương tác tối thiểu `24 × 24` px. Trang web này tích hợp bản chỉnh sửa của Prism giúp cả hai cấp độ đều dễ đọc trong chủ đề đang kích hoạt trước khi hydrate.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="vi" />

Menu thả xuống. Kết hợp tốt với `<IconButton>` hoặc bất kỳ phần tử kích hoạt nào:

`<Menu>` được điều khiển bằng cấu hình — truyền `items` (một `MenuItemDef[]`), và
quản lý trạng thái mở/neo (open/anchor) bằng hook `useMenu`. Không có các component con
`<MenuItem>` / `<MenuDivider>`:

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
Một biến thể `<ContextMenu>` cũng được export cho các menu chuột phải.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="vi" />

Menu thả xuống nhiều cột dành cho các trang có cấu trúc điều hướng sâu. Component này
được điều khiển bằng cấu hình — truyền một mảng `data` (không có component con
`<MegaMenuColumn>`). Dùng `MegaMenu` (tự động), hoặc các biến thể tường minh
`MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Các thẻ nhỏ gọn cho các trang điều hướng trung tâm. `<NavCard>` điều hướng qua
`to` + `linkComponent` (không phải `href`); `icon` là một `ReactNode`.
`<NavCardGrid>` tự động xuống dòng dựa trên `minTileWidth` (không dùng số lượng
`columns` cố định):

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

Trình tạo điều hướng thanh bên (sidebar). `<DashboardLayout>` sử dụng component này
bên trong; bạn cũng có thể dùng nó độc lập:

Được điều khiển bởi prop `data` — một mảng các phân đoạn, mỗi phân đoạn có một
`subheader` tùy chọn và một mảng `items` (trạng thái kích hoạt được suy ra tự động
từ router):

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

Truyền trực tiếp các phần tử icon React, hoặc truyền các khóa icon dạng chuỗi cùng với một bản đồ
`render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (nếu không có
`render.navIcon`, các khóa dạng chuỗi sẽ được kết xuất thành văn bản thuần).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
là các biến thể bố cục tường minh.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="vi" />

Thanh tải ở đầu trang — hiển thị trong quá trình chuyển đổi tuyến đường (route). Truyền
`pathname` hiện tại (và tùy chọn `search`) từ router cho component; thanh sẽ hoàn tất
khi các giá trị đó thay đổi:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (mặc định 100ms) giúp tránh nhấp nháy trên các chuyển đổi nhanh.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="vi" />

`<Stepper>` được điều khiển bằng cấu hình — truyền một mảng `steps` (không có
component `<Step>` riêng biệt):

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

Mặc định theo chiều ngang; truyền `orientation="vertical"` cho stepper đặt bên
cạnh. `StepperActions` + `useStepper` xử lý phần nối dây next/back/reset.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="vi" />

Không có component `<Tab>` riêng biệt. Bạn có thể truyền một mảng `tabs` gồm
`{ value, label, content }`, hoặc kết hợp các component con `<TabPanel>` —
`<Tabs>` tạo dải tab từ `value` / `label` của mỗi panel và kết xuất panel đang hoạt động.
`onChange` nhận trực tiếp giá trị mới.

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

Hook `useTabs` quản lý trạng thái giá trị đang kích hoạt giúp bạn khi cần dùng
ở bên ngoài component. Phần ghi đè chủ đề `MuiTab` của Prism áp dụng đường viền lấy nét
bàn phím thụt vào trong (`outlineOffset: -4`) trên `:focus-visible` /
`.Mui-focusVisible` để vòng lấy nét không bị cắt xén bên trong dải tab có thể cuộn
(`.MuiTabs-scroller`) ở cả hai mép mà không làm thay đổi vùng nhấn.

Các tab không kiểm soát (uncontrolled) sẽ chọn một mục đang bật. Nếu mọi mục đều bị vô hiệu hóa, sẽ không có
panel nào hoạt động. Các tab có kiểm soát (controlled) mà `value` bị thiếu hoặc bị vô hiệu hóa cũng để tất cả
các panel nội tuyến ở trạng thái không hoạt động. Đối với bản xem trước chỉ đọc hoặc khung nhìn đang chờ hydrate,
hãy giữ lựa chọn trong state `value` và `onChange` có kiểm soát trong khi kết xuất
nội dung ban đầu bên ngoài dải tab bị vô hiệu hóa (hoặc thông qua một `panelId` bên ngoài);
khi bật lại các tab, lựa chọn đó sẽ được kích hoạt. Truyền `panelId` trên `TabItem` để liên kết một tab với panel bên ngoài khi
bỏ qua `content`, và đặt `compactBelow` (`Breakpoint | number`) để đo
khe flex của dải tab (không tính `action`) thông qua `ResizeObserver` và chuyển
sang `NativeSelect` khi nhỏ hơn ngưỡng — chuyển tiêu điểm (focus) mượt mà khi đổi
chế độ, giữ nguyên lựa chọn mà không kích hoạt `onChange`, và chuyển vai trò panel
sang `role="region"` (các tab có thể đóng vẫn giữ nguyên dạng tab ở mọi độ rộng).

Đối với các tab có thể đóng riêng lẻ, đặt `closable: true` trên từng mục và cung cấp
`onClose(value)`. Biểu tượng đóng là một phần của tab đó, và phím **Delete** sẽ yêu cầu
đóng khi tab đang có tiêu điểm. Nhấp vào nút đóng không chọn một tab đang không hoạt động.
`closeDisabled` tạm ngưng việc đóng trong khi vẫn cho phép chọn;
`closeLabel` cung cấp tên trợ năng đã bản địa hóa. Các tùy chọn tương tự cũng hoạt động trên
các phần tử con `TabPanel`. Đóng tab là một yêu cầu: bên gọi sở hữu việc xác nhận và
xóa bỏ, cũng như lựa chọn trong chế độ có kiểm soát. Tiêu điểm chuyển sang tab khả dụng tiếp theo
sau khi xóa, hoặc tab liền trước khi đóng tab cuối cùng. Khi tất cả các tab
bị xóa, bên gọi nên chuyển tiêu điểm vào nút tạo mới hoặc một hành động hợp lý tiếp theo.
Mặc định các tab không thể đóng.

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

Bọc nội dung trong `<ScrollSpyProvider>`, đánh dấu từng vùng được theo dõi
bằng `<ScrollSpySection id="…">`, và đọc phân đoạn đang nằm trong khung nhìn
từ hook `useScrollSpy()` (`activeId`) để điều khiển thanh điều hướng của riêng bạn.
Không có widget điều hướng trọn gói `<ScrollSpy items={…}>`:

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

Theo dõi phân đoạn nào đang nằm trong khung nhìn thông qua `activeId`. Được sử dụng bởi các trang
tài liệu.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="vi" />

Cuộn cửa sổ trở lại đầu trang bất cứ khi nào tuyến đường thay đổi —
truyền `pathname` hiện tại từ router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Component này đặt lại vị trí cuộn khi điều hướng — đây không phải nút nổi
"cuộn lên đầu trang". Để làm nút đó, hãy xem hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="vi" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Tạo kiểu đa trình duyệt cho thanh cuộn gốc. Trên thiết bị trỏ chính xác (fine pointer), con trượt
trong suốt khi nhàn rỗi và xuất hiện khi di chuột qua vùng chứa hoặc lấy nét bàn phím bên trong.
Khả năng hiển thị không làm thay đổi kích thước vùng cuộn (scrollport). Thao tác chạm và chế độ
tương phản bắt buộc (forced-colors) giữ các điều khiển gốc luôn dễ nhận biết.

`autoHide` mặc định là `true`; đặt `autoHide={false}` để giữ con trượt luôn hiển thị.
`hideScrollbar` vẫn ẩn thanh cuộn một cách tường minh trong khi vẫn giữ khả năng cuộn.
CSS cơ sở dùng chung mang lại hành vi tương tự cho các vùng tràn lồng nhau.

## Đầu vào & biểu mẫu {#input--form}

### `Field` (không gian tên: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="vi" />

`Field` là một **namespace** gồm các trường nhập liệu tích hợp react-hook-form —
bạn sử dụng `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, v.v.,
chứ không phải một phần tử `<Field>` đa hình duy nhất. Mỗi trường đọc dữ liệu từ
`FormProvider` của react-hook-form bao quanh thông qua `name`:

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
| ---- | ---- | ------- |
| `name` | `string` | Ánh xạ tới trường react-hook-form (bắt buộc) |
| `rules` | `RegisterOptions` | Quy tắc kiểm tra hợp lệ của react-hook-form cho từng trường |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Kế thừa từ `TextField` của MUI |

Khi bạn bọc biểu mẫu trong [`<SchemaProvider>`](./forms.md), các thông báo
từ schema Zod sẽ được truyền vào các trường (có hỗ trợ i18n); `rules`
ghi đè theo từng trường.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="vi" />

Một chip trạng thái/danh mục nhỏ (không phải thẻ `<label>` của biểu mẫu HTML). Dùng
`color` + `variant` cho các nhãn trạng thái dạng pill; `StatusLabel` và
`BooleanLabel` là các preset:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Điểm nhập tách biệt là `@omnitron-dev/prism/components/label`. Các biến thể gồm
`soft` (mặc định), `filled`, `outlined` và `inverted`. Các nhãn `soft` có màu
đo độ tương phản dựa trên nền bán trong suốt được hòa trộn trên bề mặt paper của theme,
thay vì chỉ so với màu paper đơn thuần. Chúng chọn một tông màu có độ tương phản
tối thiểu 4.5:1 cho văn bản nhỏ, sử dụng thang sắc độ mở rộng của Prism khi
cần thiết. Điều này cũng xử lý các preset có vai trò sắc độ đảo ngược ở chế độ tối.
Các nhãn `inverted` sử dụng bề mặt màu trắng của chúng để so sánh.

Màu sắc vẫn gắn liền với các biến CSS của theme và tiền tố tùy chỉnh. Các bảng màu
MUI thuần không có tông màu phù hợp, hoặc màu thương hiệu chỉ có thể được trình duyệt
phân giải, sẽ dự phòng sang màu chữ ngữ nghĩa. `sx` có thể ghi đè cách trình bày;
khi thay đổi màu bề mặt hoặc màu chữ, hãy kiểm tra độ tương phản kết quả. Luôn giữ
trạng thái dạng chữ đi kèm với màu sắc và sử dụng cỡ chữ dễ đọc trong các biểu đồ
hoặc thành phần trực quan có co giãn.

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

Khi `debounce > 0`, `onChange` kích hoạt sau bấy nhiêu mili-giây kể từ khi
người dùng ngừng gõ (nhận vào chuỗi thô) — giúp bạn không phải
gắn `useDebounce` ở từng nơi gọi. Nút xóa được
tích hợp sẵn. `aria-label` đặt tên cho ô nhập độc lập với placeholder của nó;
`clearTooltip` đặt tên cho nút xóa.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="vi" />

`<DateRangePicker>` là một hộp thoại được điều khiển bởi hook
`useDateRangePicker` — hãy truyền toàn bộ giá trị trả về của hook vào component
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
`retry` cho gói `@mui/x-date-pickers` tải theo nhu cầu khi
hộp thoại mở lần đầu — nút Escape và Hủy vẫn hoạt động trong lúc đang tải, nút Áp dụng chờ
đến khi các trường tải xong và xác thực hợp lệ, và khi tải thất bại sẽ hiển thị
biểu ngữ `role="alert"` kèm nút Thử lại). `<DateRangeInput>` (biểu mẫu
nội tuyến hai trường, mở hộp thoại khi nhấn Enter hoặc Space và đồng bộ các cập nhật
`startDate`/`endDate` từ bên ngoài ngay cả khi đang tải) cũng được xuất ra.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="vi" />

Dùng cho các giá trị nhập "kéo dài bao lâu" (TTL, timeout). Giá trị là khoảng thời gian
**tính bằng giây** (`null` = vĩnh viễn/không xác định):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` nhận giá trị `number | null` (giây). Truyền `labels`
để bản địa hóa chuỗi đơn vị.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="vi" />

Danh sách thả xuống chọn quốc gia theo chuẩn ISO 3166 kèm cờ + tìm kiếm. Thành phần này
**không kèm tài nguyên tĩnh (asset-free)** — bên sử dụng cung cấp danh sách `options` (và
tùy chọn hàm phân giải `getFlagSrc`); Prism không đóng gói sẵn dữ liệu quốc gia nào:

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

Trình soạn thảo văn bản đa định dạng dựa trên TipTap và trình hiển thị chỉ đọc.
Prop `toolbar` nhận một **preset** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) hoặc một đối tượng cấu hình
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

Các thay đổi được gửi đồng bộ ngay trong transaction của trình soạn thảo; hãy debounce các thao tác lưu trữ hoặc xem trước tốn chi phí ở phía host, chứ không debounce bản nháp gốc.
Các mục trên thanh công cụ bị vô hiệu hóa chuyển tiếp `disabled` trực tiếp tới `ButtonBase` để
các lệnh không khả dụng bị bỏ qua khi điều hướng bằng Tab và không thể kích hoạt;
`useToolbarState` đánh giá `canUndo` và `canRedo` độc lập để ngăn xếp hoàn tác rỗng
không bao giờ vô hiệu hóa nút làm lại.

Để có kích thước bundle nhỏ hơn khi một route không cần tô sáng cú pháp hoặc chỉnh sửa:

- Nhập `Editor` từ `@omnitron-dev/prism/components/editor/plain` để dùng
  các preset thanh công cụ tương tự và khối mã có thể chỉnh sửa đơn giản (giữ nguyên thuộc tính
  ngôn ngữ của khối mã) mà không cần đóng gói các grammar của lowlight hoặc bộ chọn
  ngôn ngữ.
- Nhập `TipTapRenderer` và `registerTipTapNode` từ
  `@omnitron-dev/prism/components/tiptap-renderer` để hiển thị chỉ đọc
  mà không kéo theo các dependency của trình soạn thảo.

Định dạng lưu trữ là tài liệu JSON của TipTap — dễ di chuyển giữa chế độ
chỉnh sửa/xem, lập chỉ mục được cho tìm kiếm toàn văn, và an toàn hơn HTML thô.
(Tên export của trình hiển thị là `TipTapRenderer` — lưu ý chữ T viết hoa.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="vi" />

Sử dụng điểm nhập chuyên biệt để hiển thị các tài liệu TipTap đã lưu, Markdown hoặc HTML. Nhập stylesheet một lần ở điểm nhập ứng dụng nếu nội dung có chứa mã được tô sáng cú pháp. Trình hiển thị tự chọn định dạng dựa trên nội dung nhận được.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Các prop: `content`, `compact`, `className`, `sx`,
`markdownComponents`, và `routerLinkComponent` (truyền một component
`Link` gắn với router để giữ các liên kết nội bộ điều hướng ở phía client).

Khi hiển thị Markdown và HTML đã làm sạch mà không cần grammar tô sáng cú pháp,
hãy nhập `MarkdownView` (cùng `MarkdownProps`) từ
`@omnitron-dev/prism/components/markdown-view` — nó chạy qua `rehypeRaw` →
`rehypeSanitize` → các `rehypePlugins` tùy chỉnh, hỗ trợ `embeddedMedia="text"`
và tùy chọn `math` (tải lười KaTeX cùng với
`@omnitron-dev/prism/components/research/styles.css` cho `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` và các khối fenced `math`/`latex`/`tex` đồng thời bảo vệ
các giá trị tiền tệ như `\$5` và sao chép TeX sạch vào clipboard)
trong khi lược bỏ `rehype-highlight` (`Markdown` trong `content-renderer` bọc
`MarkdownView` kèm tính năng tô sáng cú pháp và dùng chung prop `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="vi" />

Bảng lệnh kiểu `Cmd+K`. Thành phần tự quản lý trạng thái mở thông qua
`triggerKey` (mặc định `'k'` + phím meta của hệ điều hành) — chỉ cần truyền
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

Mỗi action có dạng `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`. Khớp mờ theo title + keywords; phím mũi tên
+ Enter để chọn; Esc để đóng. Truyền `open` / `onOpenChange` cho
chế độ có kiểm soát (controlled mode).

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="vi" />

Thanh công cụ bộ lọc phía trên các bảng quản trị — hỗ trợ các loại bộ lọc `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Trạng thái được tập trung hóa: khai báo `filters` (một
`FilterConfig[]`), giữ một đối tượng `values` duy nhất, và cập nhật qua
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

Mỗi bộ lọc có dạng `{ key, type, label, options?, … }`. Mô-đun
cũng xuất `AdminDataTable`, `StatusChip`, và `AmountCell` cho
các giao diện bảng quản trị (hoặc chỉ nhập `AdminDataTable` từ
`@omnitron-dev/prism/components/admin-filters/admin-data-table` và chỉ nhập `StatusChip`
từ `@omnitron-dev/prism/components/admin-filters/status-chip` để giữ
toàn bộ thanh công cụ lọc và barrel icon nằm ngoài chunk của route). Truyền
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) trên
`AdminDataTable` để bản địa hóa các hộp kiểm chọn hàng và thông báo lựa chọn.
(Không có export `<AdminFilters>` và không có
tính năng lưu thành chế độ xem tích hợp sẵn.) Các điều khiển tự xuống dòng trong chiều rộng khả dụng. Bộ lọc `search`
giãn ra để tận dụng không gian trống; các điều khiển chọn và khoảng giá trị thu gọn lại trước khi
có thể bị tràn. Chỉ dùng một trường tìm kiếm có debounce trên mỗi thanh công cụ — các chỉnh sửa đang chờ debounce
được gắn với `searchKey` của chúng, vì vậy khi chuyển trường tìm kiếm, nhận
cập nhật `values` từ bên ngoài, hoặc gọi đặt lại sẽ hủy ngay các chỉnh sửa đang chờ cũ,
các lần gửi bị dội lại giữ nguyên các phím mới gõ hơn, và khi kích hoạt sẽ hợp nhất
các giá trị bộ lọc không phải tìm kiếm mới nhất mà không khởi động lại bộ đếm debounce ở
những lần render bộ lọc không liên quan.

Khoảng ngày lưu `<key>From` và `<key>To`; khoảng số lưu `<key>Min` và
`<key>Max`. Việc cập nhật khoảng ngày phát ra cả hai đầu trong một lần `onChange`, bảo toàn
các giá trị bộ lọc khác. Truyền `dateRangeTranslations` và
`dateRangePickerTranslations` trên `<FilterToolbar>` để bản địa hóa các ô nhập `date-range`
và popover lịch; `placeholder` riêng trên một mục `date-range`
sẽ ghi đè placeholder dùng chung của khoảng ngày. Một khoảng không đầy đủ, bao gồm
giá trị số 0, vẫn được tính là đang kích hoạt và có thể đặt lại. `onReset` cho phép host khôi phục
các giá trị mặc định riêng của mình.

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

Sử dụng `width` cho neo trái/phải và `height` cho neo trên/dưới
(không có prop `size` đặt sẵn). Các biến thể thông qua prop `variant`:
- `temporary` (mặc định) — phủ lên nội dung, đóng khi nhấp vào lớp nền
- `persistent` — đẩy nội dung sang bên
- `permanent` — luôn hiển thị

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="vi" />

Một wrapper nội dung xếp dọc (khoảng cách phần `gap` nhất quán,
tùy chọn `fill`). Nó **không** render tiêu đề/breadcrumb
— hãy kết hợp `<Breadcrumbs>` + một tiêu đề phía trên nó, hoặc dùng một
layout. Đối với breadcrumbs, hãy dùng component `<Breadcrumbs>` độc lập
(ở trên):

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
Truyền ID của trang hiện tại làm `activeId`. Đối với một chương chỉ nhóm các chủ đề,
hãy cung cấp `children` của nó và bỏ qua `href`.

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

Với một bố cục Lumen tĩnh, `DocSidebar` tự động đăng ký bộ khởi tạo cho
trang hiện tại. Một chỉ mục tùy chỉnh có thể sử dụng hành vi tương tự.
Đặt phần tử gốc của nó **bên trong** một `nav` hoặc `aside` có thể cuộn. Sử dụng
tiêu đề và ID mục đầu tiên ổn định trên cả server và client.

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
các đích fragment trong sidebar và thao tác cuộn thủ công của người đọc. Hook trên
server trả về một đối tượng rỗng khi không có trình render thu thập hoặc khi bị
tắt. Khi tắt script, liên kết hiện tại vẫn được đánh dấu và sử dụng được.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="vi" />

`<Accordion>` được điều khiển bằng cấu hình — truyền vào một mảng `items` (không
có thành phần con `<Accordion.Item>`). Mặc định chỉ mở một mục; truyền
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

Cấu trúc phần tử: `{ id, title, subtitle?, content, icon?, disabled? }`.
Một wrapper tiện ích `<SimpleAccordion>` cũng được export; nó gán
`id` và `aria-controls` xác định dựa trên `useId()` lên `AccordionSummary`
trong khi giữ nguyên mọi deep-link `id` bên ngoài xuyên suốt quá trình SSR và hydration.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="vi" />

Module `animate` export `AnimateBorder` — một `Box` với đường viền
gradient chuyển động — và `MotionLazy`, một provider tải lười (lazy-load)
các tính năng của framer-motion (không có wrapper hiệu ứng xuất hiện chung như
`<Animate type="fade-up">`):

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
`currentColor` — truyền bất kỳ màu CSS nào, ví dụ một theme token
qua `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Cho phép bạn tô màu biểu tượng mà không cần xuất nhiều bản sao theo từng màu.

### Ngăn kéo cài đặt — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="vi" />

Ngăn kéo cài đặt trong ứng dụng (chế độ giao diện, bố cục, bộ màu đặt sẵn).
Bọc ứng dụng trong `<SettingsProvider>`, gắn `<SettingsDrawer>`
một lần và mở nó qua hook `useSettingsDrawer` — không có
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

Trạng thái được quản lý bởi Prism settings store (`useSettingsStore`
từ `@omnitron-dev/prism/state`) — được lưu bền vững vào localStorage. Truyền `labels`
vào `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`) để bản địa hóa tiêu đề ngăn kéo
(được nối vào `aria-labelledby` của paper), các điều khiển bảng và tên chế độ giao diện.

### Nhật ký thay đổi — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="vi" />

Render một luồng các thay đổi (không có component `<Changelog>` đơn lẻ nào
— hãy kết hợp một `<ChangelogTimeline>` gồm các thành phần con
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

Mọi component tương tác đều có:

- **Quản lý tiêu điểm (focus)** — `useFocusTrap` trong các modal/drawer,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) khi đóng.
- **Điều hướng bàn phím** — hỗ trợ đầy đủ cho menu, tab,
  stepper, bảng lệnh (command palette), lightbox.
- **Vai trò ARIA** — các thuộc tính `role` / `aria-*` chính xác.
- **Văn bản cho trình đọc màn hình** — helper kiểu dáng `srOnly`, `SkipLink` và
  `announceToScreenReader` (`@omnitron-dev/prism/core`) cho các nút chỉ có biểu tượng
  và chỉ báo trạng thái.
- **Giảm chuyển động** — hiệu ứng chuyển động tôn trọng `prefers-reduced-motion`.

Button / input / select kế thừa nền tảng khả năng truy cập của MUI v9,
vốn tuân thủ chuẩn WCAG 2.1 AA ngay từ đầu.

## Refs (React 19) {#refs-react-19}

Mọi component của prism đều bộc lộ phần tử DOM bên dưới của nó thông qua
prop `ref` tiêu chuẩn. React 19 định tuyến `ref` trực tiếp qua props
— **không có wrapper `forwardRef`** phải bọc qua nhiều lớp,
và phía sử dụng cũng không cần `React.forwardRef`.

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

Các component bộc lộ imperative handle sẽ gắn kiểu handle đó
thông qua trường `ref?: Ref<HandleType>` trên interface props của chúng
— trải nghiệm gọi tương tự nhau, không cần thủ tục `useImperativeHandle`
rườm rà ở phía người dùng.

## Slot props trong MUI v9 {#mui-v9-slot-props}

Đối với các component có slot (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), prism re-export API `slotProps` của MUI v9.
Các dạng cũ `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
vẫn hoạt động để tương thích ngược nhưng sẽ phát ra cảnh báo lỗi thời (deprecation warning)
trong chế độ dev của MUI v9 — hãy chuyển sang `slotProps={{ input: { … } }}`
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

Quá trình chuyển đổi tương tự cũng áp dụng cho Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`), và Autocomplete
(`componentsProps` → `slotProps`).

## Import component {#per-component-subpaths}

Sử dụng barrel của component cho các điều khiển bên dưới. [Chỉ mục gói](../../reference/api-index.mdx) liệt kê các điểm truy cập chuyên biệt cho các tính năng lớn hơn, chẳng hạn như bản đồ và trình soạn thảo nghiên cứu.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Các thành phần khác được export {#also-exported}

Những thành phần này được export từ `@omnitron-dev/prism/components` và chưa có mục riêng
ở đây. Chúng được liệt kê kèm chữ ký thực tế thay vì các ví dụ tự đặt — phần
bị thiếu chỉ là thông tin về sự tồn tại của chúng.

### Danh sách và bố cục {#lists-and-layout}

| Thành phần | Chữ ký | Mô tả |
| ---------- | ------ | ----- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Danh sách ảo hóa (windowed list) dựa trên `@tanstack/react-virtual`. Đo lường các hàng khi chúng mount, nên **chiều cao biến thiên hoạt động tốt** và một hàng có thể mở rộng mà không làm hỏng thanh cuộn. Giữ `getKey` ổn định và truyền một mảng `items` mới khi sắp xếp lại để các phép đo hàng đã cache được giữ nguyên qua các lần cuộn và các lần render không liên quan của component cha. Đặt `maxHeight` khi component cha không bị giới hạn chiều cao, ví dụ bên trong Dialog (áp dụng `contain: 'content'` thay vì `'strict'` để các viewport tự động co giãn chiều cao vẫn hiển thị). `onEndReached` đo khoảng cách cuộn thực tế so với `loadMoreThreshold` và kích hoạt một lần cho mỗi lần chạm ngưỡng (và kích hoạt lại khi phần đuôi vừa nối thêm vẫn nằm trong phạm vi) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Bọc mỗi phần tử con trực tiếp trong một ô lưới |
| `ContentRoot` | styled `div` | Container kiểu chữ mà trình render nội dung vẽ vào |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Điều hướng tài liệu](#doclayout) với thanh rail thu gọn tùy chọn |

### Nội dung {#content}

| Thành phần | Chữ ký | Mô tả |
| ---------- | ------ | ----- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (trong `@omnitron-dev/prism/components` và `content-renderer`) bổ sung tô sáng cú pháp; `MarkdownView` được export **chỉ** từ `@omnitron-dev/prism/components/markdown-view` (không phải `@omnitron-dev/prism/components`) và render Markdown + HTML đã làm sạch mà không cần grammar tô sáng; cả hai đều chấp nhận `math` để tải lười KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Một emoji từ một bộ biểu tượng mà không cần tải tập dữ liệu của trình chọn (subpath độc lập `@omnitron-dev/prism/components/emoji`; trạng thái lỗi Twemoji SVG được cô lập theo từng glyph `native`) |
| `FlagIcon` | `{ code, … }` | Quốc kỳ, như được dùng bởi `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` tự động chuyển về một biểu tượng dự phòng khi nguồn ảnh bị lỗi |

### Phản hồi và lớp phủ {#feedback-and-overlays}

| Thành phần | Chữ ký | Mô tả |
| ---------- | ------ | ----- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Cảnh báo nằm trong luồng nội dung thay vì ở cạnh trang. Đối với lỗi biểu mẫu, hãy xem quy ước trong [Biểu mẫu](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar không cần provider — dành cho bề mặt không có `<PrismProvider>` phía trên |
| `CustomPopover` | `{ … }` | Popover mà `usePopover()` được xây dựng dành cho |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Các ảnh đại diện xếp chồng lên nhau kèm bộ đếm phần tràn |

### Biểu đồ {#charts}

| Thành phần | Chữ ký | Mô tả |
| ---------- | ------ | ----- |
| `ChartLegends` | `{ … }` | Các hàng chú giải (legend), có thể dùng tách biệt khỏi biểu đồ |
| `ChartLoading` | `{ sx, className, type }` | Skeleton có hình dạng của biểu đồ |

### Thành phần nội bộ của điều hướng {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` và `NavSectionMini`
là API điều hướng và đã được trình bày ở trên. Các thành phần cấu thành nên chúng
— `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — được
export để một dự án có thể xây dựng dạng điều hướng mà bốn cấu hình có sẵn chưa
đáp ứng. Chỉ tìm đến chúng trong trường hợp đó; các cấu hình có sẵn đã mang sẵn
hành vi hỗ trợ khả năng truy cập.

### Ở nơi khác {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` và `MapCoverageLayer` có trang
riêng: [Bản đồ](./maps.md). Các input `Field.*` nằm trong [Biểu mẫu](./forms.md).

## Tài liệu nghiên cứu {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

`@omnitron-dev/prism/components/research` bổ sung luồng Markdown bảo toàn mã nguồn → tài liệu định kiểu → React (và export `ResearchDiagram` độc lập hỗ trợ `embeddedMedia?: 'inline' | 'text'` để chấp nhận các lưu đồ chỉ chứa văn bản nghiêm ngặt trước khi tải Mermaid, đồng thời giữ nguyên các engine không phải Mermaid dưới dạng khối mã nguồn). Import `@omnitron-dev/prism/components/research/styles.css` một lần. Thành phần này hỗ trợ GFM, neo tiêu đề Unicode ổn định, khung chú thích (admonition), tab, KaTeX và sơ đồ Mermaid nghiêm ngặt. `parseResearchMarkdown(source, documentId)` trả về cây tài liệu, dàn ý tiêu đề và thông tin chẩn đoán; các thuộc tính node vẫn giữ nguyên vị trí trong mã nguồn.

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

Dùng `$...$` / `$$...$$` cho công thức toán học, khối mã `mermaid` cho sơ đồ, và khối mã `prism` chứa `{"type":"quantity","version":1,"props":{"value":3}}` cho widget đã đăng ký. `:::note`, `:::warning`, và `:::tabs` lồng `:::tab{label="..."}` sử dụng cú pháp directive. Widget tùy chỉnh là các component React thông thường thuộc quyền sở hữu của host với cơ chế kiểm tra hợp lệ prop có phiên bản rõ ràng. Mã nguồn không thể import JavaScript, đăng ký component hay cấp quyền truy cập. Registry thuộc về từng tài liệu riêng lẻ, không phải trạng thái toàn tiến trình. `TipTapRenderer` cũng cung cấp `nodeRenderers` và `inheritRegisteredNodes`; các đăng ký toàn cục hiện có vẫn được hỗ trợ theo mặc định, trong khi `ResearchDocument` tắt tính kế thừa.

HTML thô và các cấu trúc không được hỗ trợ vẫn giữ trạng thái trơ kèm thông tin chẩn đoán mã nguồn. Các engine sơ đồ không được hỗ trợ giữ nguyên mã nguồn; Pintora không được diễn giải thành Mermaid. TeX chạy ở chế độ tắt `trust` cùng các giới hạn mở rộng/kích thước. Mã nguồn Mermaid không thể thay đổi cấu hình bộ kết xuất; SVG kết xuất ra được làm sạch và hiển thị dưới dạng ảnh SVG cô lập, bảo toàn kiểu bố cục mà không chèn CSS do tài liệu kiểm soát vào trang. Các phần tử tương tác và liên kết bị loại bỏ; ranh giới ảnh của trình duyệt vô hiệu hóa script và tài nguyên bên ngoài. Các thay đổi theme được tuần tự hóa. Sơ đồ được căn giữa tối đa theo chiều rộng tự nhiên và thu nhỏ xuống 75% trên màn hình hẹp trước khi cuộn ngang; các bộ kết xuất tùy chỉnh có thể tái sử dụng `diagramMediaStyle(viewBox, fit)` và `useDiagramFontRevision(fontFamily)` từ `@omnitron-dev/prism/components/doc-layout`. Truyền `sourceProfile="docusaurus"` khi kết xuất nội dung dùng neo tiêu đề `{#id}` tường minh, liên kết phân đoạn theo namespace, và callout kiểu Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, callout lồng nhau có thêm dấu hai chấm, thẻ mở không khớp theo nghĩa đen, khối mã nguyên vẹn bên trong code/toán học/HTML thô, và callout nằm ngay sau chú thích HTML hoàn chỉnh hoặc cặp thẻ `<div>` đơn giản). Để kết xuất tin nhắn không đáng tin cậy hoặc riêng tư, `Markdown` từ `@omnitron-dev/prism/components/content-renderer` và `MarkdownView` từ `@omnitron-dev/prism/components/markdown-view` hỗ trợ `embeddedMedia="text"` để hiển thị mô tả ảnh mà vẫn cho phép nhấp vào các liên kết thông thường. Các giới hạn mã nguồn/AST/khối/cạnh ràng buộc đầu vào được chấp nhận, **không giới hạn thời gian thực thi**: Mermaid chạy trên luồng chính của trình duyệt. Widget thuộc quyền sở hữu của host phải tự tuân thủ các chính sách về khả năng truy cập, tài nguyên, mạng và quyền hạn của host. Bộ kết xuất này chỉ phục vụ trình bày, không thực hiện kiểm chứng (proof checking) hay ngữ nghĩa chứng minh đặc thù miền. Host sở hữu định danh phiên bản bất biến, xác minh digest, phân quyền và xuất bản. Các khối không xác định hoặc bị lỗi sẽ giữ nguyên mã nguồn thay vì giả mạo là đã xác minh thành công.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Trình soạn thảo khoa học hướng khối sử dụng Tiptap/ProseMirror và cùng giao ước Markdown, toán học, sơ đồ và widget như `ResearchDocument`.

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

`initialSource` được thiết kế chỉ để làm giá trị khởi tạo, không phải chuỗi được kiểm soát (controlled) trên từng lần gõ phím. Hãy thay thế `key` của React khi tải ấn bản khác hoặc đối soát xung đột một cách tường minh. `onChange` nhận một `ResearchSnapshot` bất biến đồng bộ (`format`, `blocks`, `getSource()`); thao tác lưu không phải chờ cập nhật debounce. Hãy lưu trữ Markdown được trả về, không lưu JSON nội bộ của ProseMirror. Host chịu trách nhiệm về các phiên bản, phân quyền, yêu cầu lưu, xung đột và cộng tác.

| Prop | Mục đích |
| ---- | -------- |
| `initialSource` | Markdown khởi tạo. Mã nguồn gốc được giữ lại cho các khối không thay đổi. |
| `onChange` | Snapshot của transaction; lưu snapshot mới nhất trong một ref để tránh kết xuất lại toàn bộ ứng dụng. |
| `ref` | `getSnapshot()`, `focus()`, và `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Khóa cả các điều khiển lẫn vùng có thể chỉnh sửa. |
| `maxSourceLength` | Giới hạn độ dài mã nguồn tính theo đơn vị mã UTF-16, bị chặn bởi giới hạn toàn cục của bộ phân tích research. |
| `labels`, `previewLabels` | Các nhãn điều khiển trình soạn thảo và nhãn xem trước khoa học dùng chung. |
| `widgets` | Registry `ResearchWidgets` tường minh, có phạm vi giới hạn. |
| `insertions` | Các mẫu khối `{ id, label, source, keywords? }` bổ sung do host cung cấp. |
| `blockControls` | Hiển thị một lề điều khiển khối theo ngữ cảnh (mặc định `true`). Các lệnh bàn phím vẫn khả dụng khi bị ẩn. |
| `className`, `sx` | Tùy chỉnh trình bày tương thích với theme. |

Gõ `/` trong một đoạn văn trống để mở bảng chèn. Tiêu đề, danh sách, danh sách tác vụ, mã nguồn, phương trình nội tuyến và bảng GFM thuần đều có cấu trúc chỉnh sửa được. Phương trình dạng khối, sơ đồ, widget đã đăng ký và cú pháp không được hỗ trợ sẽ bảo toàn mã nguồn dưới dạng các khối nguyên tử kèm bản xem trước khoa học và hộp thoại mã nguồn. Lề điều khiển theo ngữ cảnh cung cấp thao tác chèn và menu khối tại khối đang được di chuột qua hoặc chọn. Kéo tay cầm để sắp xếp lại thứ tự; dùng menu trên thiết bị cảm ứng. Phím Ctrl/Command + Alt + Up/Down di chuyển khối hiện tại mà không cần con trỏ chuột. Cả ba cách đều dùng chung các transaction ProseMirror dựa trên định danh, từ chối các định danh cũ, và bảo toàn con trỏ bên trong đoạn văn đã di chuyển. Mỗi thao tác khối rời rạc là một bước hoàn tác (undo) độc lập, tách biệt với thao tác gõ liền kề. Các nhãn `blockMenu` và `dragBlock` có thể bản địa hóa. Chỉ một lề điều khiển được gắn (mount) cho toàn tài liệu; nội dung khoa học không bị sao chép sang cây DOM có thể chỉnh sửa thứ hai. Các chỉnh sửa toàn bộ tài liệu và mã nguồn khối là những thao tác tường minh. Chuyển sang `readOnly` sẽ đóng các hộp thoại chỉnh sửa đang mở và khóa các lệnh transaction. Các ô bảng gộp (span) không được hỗ trợ và thao tác vượt ngân sách sẽ bị từ chối, không bị làm phẳng hay cắt bớt âm thầm; nếu một bộ lọc ProseMirror từ chối transaction chỉnh sửa tài liệu, mã nguồn khối hoặc liên kết, trình soạn thảo sẽ phát sinh `source_rejected` và giữ hộp thoại mở với nội dung người dùng đã nhập còn nguyên vẹn.

Các khối chưa chạm tới sẽ giữ nguyên ký tự kết thúc dòng và cú pháp gốc. Các khối được hỗ trợ sau khi chỉnh sửa sẽ được tuần tự hóa kèm quy tắc thoát ký tự Markdown. Điều này **không** đồng nghĩa với việc bảo toàn chính xác từng byte sau mọi chỉnh sửa: việc sao chép/dán qua clipboard HTML có thể chuẩn hóa Markdown thông thường. Các nguyên tử công thức, mã nguồn khoa học mờ đục (opaque) và định dạng được hỗ trợ vẫn được giữ lại. Liên kết kiểu tham chiếu, bảng căn lề và các cấu trúc chưa biết sẽ vẫn là khối mã nguồn thay vì bị xấp xỉ hóa gây mất dữ liệu. ID khối theo phiên không phải là ID xuất bản hay trích dẫn ổn định; hãy lưu định danh ấn bản bất biến và bộ định vị nguồn trong mô hình của ứng dụng.

Bản xem trước khoa học được kích hoạt khi ở gần vùng hiển thị (viewport). React không kết xuất lại tài liệu cha cho mỗi transaction; kết quả tuần tự hóa của các khối không thay đổi được lưu đệm theo node ProseMirror bất biến. Việc tuần tự hóa và kiểm tra hợp lệ cấu trúc vẫn có chi phí tỷ lệ thuận với kích thước tài liệu, và các node view của React cũng có chi phí riêng. Hãy đo độ trễ nhập liệu của trình duyệt tách biệt khỏi quá trình phân tích cú pháp hay tuần tự hóa; thành phần không cam kết thời gian chỉnh sửa hằng số hay kích thước tài liệu tùy ý.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

Bề mặt React Flow có thể cấu hình dành cho các quan hệ tri thức định kiểu. Mô hình dữ liệu độc lập với tọa độ node của React Flow. Một quan hệ là một node hạng nhất (first-class) với các lần xuất hiện đầu vào và đầu ra có thứ tự và tên gọi; nó không bị làm phẳng thành các cạnh từng cặp rời rạc.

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

Component này không chứng thực quan hệ. Host tự quyết định xem nó đại diện cho trích dẫn, giả thuyết, suy diễn hay một loại quan hệ khác. Các thành phần tham gia lặp lại ở các vai trò khác nhau vẫn được bảo toàn, và đồ thị có chu trình được cho phép. Kiểm tra hợp lệ đầu vào sẽ từ chối các định danh trùng lặp và tham chiếu treo (dangling). ID thực thể và ID quan hệ có các namespace độc lập.

| Prop | Mục đích |
| ---- | -------- |
| `data` | `KnowledgeGraphData` chứa các thực thể và quan hệ. |
| `visibleBudget` | Số node thực thể + quan hệ hiển thị tối đa; mặc định 300. |
| `labels` | Các nhãn điều khiển, hướng dẫn và thông tin chẩn đoán đã bản địa hóa. |
| `onSelect` | Xử lý chọn thực thể hoặc quan hệ, bao gồm cả thao tác bỏ chọn. |
| `layout` | Tọa độ do host cung cấp cho một `KnowledgeProjection`. |
| `onLayoutChange` | Tọa độ hiển thị sau khi kéo thả; không phải là biến đổi ngữ nghĩa của đồ thị. |
| `renderDetails` | Trình kiểm tra (inspector) của host cho đối tượng đang được chọn. |
| `height` | Chiều cao bản đồ, mặc định 560px. |
| `edgeLabelGap` | Khoảng trống tối thiểu trong không gian canvas giữa nhãn vai trò đã đo và các node; mặc định 8. |
| `edgeLabelMaxWidth` | Chiều rộng nhãn tối đa trước khi xuống dòng, tính theo đơn vị canvas; mặc định 240. |
| `className`, `sx` | Tùy biến giao diện và tích hợp theme. |

Chỉ mục có thể tìm kiếm và bản đồ dùng chung trạng thái chọn. Nút điều khiển mở rộng mở ra một không gian làm việc toàn màn hình hỗ trợ trợ năng với hộp thoại lấy tên trợ năng từ tiêu đề đồ thị đang hiển thị (`aria-labelledby`) trong khi vẫn giữ nguyên lựa chọn và bố cục; phím Escape hoặc nút Thu gọn sẽ đóng hộp thoại và khôi phục tiêu điểm bàn phím về nút mở rộng (`labels.title`, `labels.expand` và `labels.collapse` bản địa hóa các điều khiển này). Các điều khiển chỉ mục hỗ trợ bàn phím và chế độ xem danh sách cung cấp phương án thay thế cho điều hướng không gian. Một vùng lân cận bị giới hạn chỉ tiếp nhận một quan hệ khi có đầy đủ tất cả các điểm đầu cuối của nó. Giao diện người dùng báo cáo rõ ràng các quan hệ bị lược bỏ. Một đồ thị lớn bắt đầu bằng một chỉ mục để người dùng chọn vùng lân cận; việc thiếu một cạnh trên khung nhìn đó không có nghĩa là thiếu mối quan hệ. Chỉ truyền dữ liệu đã được cấp quyền: ngân sách trình bày này không phải là cơ chế kiểm soát truy cập, giới hạn lưu trữ hay giải pháp thay thế cho phân trang phía máy chủ. Lưới mặc định là một bố cục khởi đầu tất định, không phải thứ tự nhân quả. Sử dụng `entityNodeId` và `relationNodeId` khi cung cấp tọa độ.

Các nhãn vai trò dùng chung một lớp bố trí đã đo đạc. Mọi lần xuất hiện theo thứ tự đều giữ nguyên toàn bộ văn bản và định danh, bao gồm cả các thành phần tham gia lặp lại. Prism đo hộp nhãn đã kết xuất, xuống dòng cho các vai trò dài và đặt các hộp tách biệt khỏi các nhãn và node khác. Các nhãn bị dịch chuyển có đường dẫn nét đứt nối tới trung điểm đường dẫn của chính nó. Vị trí đặt nhãn mang tính tất định đối với hình học đã đo; nó không khẳng định bố cục tối thiểu toàn cục hay mã hóa mức độ ưu tiên ngữ nghĩa thông qua vị trí.

Component tính toán lại vị trí đặt nhãn khi đường dẫn, văn bản, phông chữ hoặc kích thước node thay đổi. Thao tác kéo (pan) và thu phóng (zoom) biến đổi cùng một hình học không gian chung. Nút điều khiển căn vừa khung hình (fit) bao gồm cả các nhãn nằm ngoài biên của node; các chỉnh sửa sau đó vẫn bảo toàn vùng nhìn của người dùng. Tất cả các cạnh được tiếp nhận đều vẫn được gắn (mount) để cơ chế loại bỏ ngoài khung nhìn (viewport culling) không thể âm thầm bỏ đi các vai trò hay làm thay đổi vị trí của chúng. `visibleBudget` vẫn giới hạn phép chiếu liên thuộc (incidence projection) được tiếp nhận. Chọn một đường để kiểm tra quan hệ của nó cùng danh sách cổng có thứ tự đầy đủ; chỉ mục có thể tìm kiếm vẫn là lựa chọn thay thế bằng bàn phím. Sử dụng `useKnowledgeNavigation` từ `@omnitron-dev/prism/components/knowledge-graph` để quản lý điều hướng vùng lân cận lồng nhau (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) trong khi vẫn bảo toàn tiêu điểm.

### Lựa chọn engine và phạm vi {#engine-choices-and-scope}

Trình soạn thảo khoa học mở rộng stack Tiptap/ProseMirror hiện có, tránh tạo ra một mô hình tài liệu thứ hai không tương thích. BlockNote cung cấp trải nghiệm theo khối dựng sẵn trên ProseMirror; Lexical cung cấp một hệ thống plugin và trạng thái trình soạn thảo khác; Slate/Plate, Milkdown, Editor.js và Quill đưa ra các hợp đồng tích hợp khác nhau. Không có lựa chọn nào mặc nhiên nhanh hơn cho khối lượng công việc này. Hướng đi được chọn giữ thiết kế MUI do ứng dụng chủ sở hữu của Prism, khả năng bảo toàn Markdown và kết xuất khoa học dưới cùng một hợp đồng. [Hướng dẫn hiệu năng](https://tiptap.dev/docs/guides/performance) của Tiptap là cơ sở cho cơ chế đăng ký transaction và kết xuất React cô lập.

React Flow được sử dụng cho các sơ đồ quan hệ tương tác có thể kiểm tra trực tiếp. [Hướng dẫn hiệu năng](https://reactflow.dev/learn/advanced-use/performance) của nó là cơ sở cho các component node ổn định, phép chiếu được memo hóa và khung nhìn giới hạn. Các trình kết xuất Canvas hoặc WebGL như Cytoscape hoặc Sigma vẫn là lựa chọn khả thi ở cấp ứng dụng chủ cho các chế độ xem tổng quan gộp sau khi đo lường quy mô thực tế. Component hiện tại không phải là một canvas hàng triệu node không giới hạn hay một engine suy luận ngữ nghĩa. Cả hai component đều hỗ trợ nhãn, dữ liệu, chính sách và registry phần mở rộng do ứng dụng sở hữu; không component nào yêu cầu một backend miền cụ thể.

Trình soạn thảo nghiên cứu của Prism là một giao diện được triển khai độc lập trên lõi Tiptap/ProseMirror mã nguồn mở. Nó không bao gồm template Notion trả phí của Tiptap. Kiểu tương tác theo khối không phải là định dạng lưu trữ hay mô hình chứng minh. Cộng tác thời gian thực, định danh khối bền vững, bản nháp ngoại tuyến, các lệnh ngữ nghĩa đặc thù miền và kiểm tra chứng minh đòi hỏi các giao thức tường minh từ ứng dụng chủ và không được suy ra mặc định từ các điều khiển khối. Bộ kiểm thử nghiệm thu trên trình duyệt bao phủ thao tác kéo thực tế, di chuyển bằng bàn phím, bố cục tối chiều ngang hẹp, khả năng truy cập và snapshot mã nguồn tuần tự hóa chính xác. Một mẫu gõ 2000 khối riêng biệt ghi lại thời gian từ beforeinput đến animation-frame; đây là các phép đo chẩn đoán cục bộ, không phải chỉ số INP thực địa hay tuyên bố trình soạn thảo nhanh nhất.

### Các component được export bổ sung {#additional-exported-components}

| Component / helper | Entry point | Mục đích |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Bộ chọn emoji có thể tìm kiếm (bộ dữ liệu ~80 kB gz; import qua subpath riêng để giữ phạm vi theo route) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Trình kết xuất ký tự emoji đơn lẻ không kèm danh mục tìm kiếm của bộ chọn |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Trình kết xuất Markdown + HTML đã làm sạch không kèm ngữ pháp tô sáng cú pháp (hỗ trợ `math` để tải KaTeX lười) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Ảnh giữ tỷ lệ khung hình và các nút hành động avatar/banner đảm bảo khả năng truy cập (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Các trường biểu mẫu tải tệp lên độc lập, không kèm bộ chọn ngày/giờ hay bundle trình soạn thảo |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Style bottom-sheet dùng lại được trên di động dưới ngưỡng `sm` cho `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Helper style chip tùy chọn để ngắt dòng các nhãn dài không có khoảng trắng trong khi giữ icon/nút xóa không bị co lại |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Khối sơ đồ Mermaid độc lập với danh sách cho phép lưu đồ văn bản `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Bố trí nhãn bản đồ không chồng chéo theo thứ tự ưu tiên xung quanh các điều khiển MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Trình hiển thị TipTap có cấu trúc chỉ đọc không cần các dependency của trình soạn thảo |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Bảng so sánh số học dùng chung thang đo đảm bảo khả năng truy cập với các hình khối SVG phân biệt |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Thanh phân trang con trỏ mờ đảm bảo khả năng truy cập (`first`, `previous`, `next`, `pending`, `labels`, `status`) có bảo toàn tiêu điểm |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Các helper định dạng số thập phân chính xác và số lượng coin trung lập với máy chủ (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Factory tạo bộ giám sát cập nhật trung lập với máy chủ, không phụ thuộc React hay MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Thanh cuộn ngang các mục bám vị trí bằng CSS scroll-snap với `itemWidth` đáp ứng và mũi tên cuộn nhận biết trạng thái hover |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip trạng thái đếm ngược theo locale, chuyển đổi qua `later` → `soon` → `urgent` → `overdue` kèm tooltip `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Khe hiển thị có thể thu gọn dạng `tile`/`banner`/`compact` với trạng thái đang tải giữ nguyên bố cục |
| `useAccordion` | `@omnitron-dev/prism/components` | Helper quản lý trạng thái accordion có kiểm soát/không kiểm soát |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Bộ kích hoạt boundary dạng mệnh lệnh và các helper phân tích stack-frame |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin spoiler cho Markdown và các helper chuyển đổi qua lại HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Các thành phần nguyên thủy và phần mở rộng thanh công cụ TipTap có thể tùy chỉnh |

## Import component theo nhu cầu {#opt-in-component-imports}

Console import các component thông qua các entry point chuyên biệt của gói. Mỗi entry đều có cả JavaScript và tệp khai báo kiểu trong bản build được phát hành, nhờ đó ứng dụng có thể sử dụng điều hướng, phản hồi và bảng dữ liệu mà không phải tải bản đồ hay trình soạn thảo văn bản đa định dạng.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Các nhóm component sau có thể được import độc lập:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (cùng các subpath stylesheet `*/styles.css` riêng biệt cho `content-renderer`, `knowledge-graph`, `map`, `research` và `research-editor`).

Sử dụng `@omnitron-dev/prism/core` (hoặc `@omnitron-dev/prism/core/ltr` cho ứng dụng cố định hướng LTR không dùng `stylis-plugin-rtl`) cho `PrismProvider` và các hook lõi của nó, `@omnitron-dev/prism/ui` cho các thành phần nguyên thủy MUI v9 gọn nhẹ và `PrismDatePicker`, `@omnitron-dev/prism/layouts` cho việc kết hợp bố cục, `@omnitron-dev/prism/state` cho các store, `@omnitron-dev/prism/netron` cho RPC và auth guard, và các gói trung lập với máy chủ `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` khi muốn tránh các dependency giao diện phía client. Barrel gốc vẫn giữ khả năng tương thích, nhưng việc import theo nhu cầu giúp ứng dụng sử dụng kiểm soát chặt chẽ hơn đồ thị phụ thuộc của mình.

## Xem thêm {#see-also}

- [Khối giao diện (Blocks)](./blocks.md) — các tổ hợp toàn trang được xây dựng từ các component
- [Bố cục (Layouts)](./layouts.md) — các component khung vỏ
- [Biểu mẫu (Forms)](./forms.md) — `<Field>` + biểu mẫu điều khiển bởi schema
- [Danh mục Hook](./hooks-catalog.md) — toàn bộ 55 React hook
- [Chủ đề (Theme)](./theme.md) — màu sắc, kiểu chữ, chế độ tối
