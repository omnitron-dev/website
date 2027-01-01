---
sidebar_position: 2
id: "vi/frontend/prism/components"
slug: "/vi/docs/frontend/prism/components"
title: "Danh mục thành phần"
description: "Tài liệu tham chiếu theo từng thành phần cho các widget trong Prism."
locale: "vi"
canonicalId: "frontend/prism/components"
canonicalSha256: "c3d61a3f242be50a"
---

# Danh mục thành phần {#components-catalog}

Chọn một tác vụ, thử ví dụ và mở **Source code** để xem mã TypeScript.
Tài liệu tham chiếu này vẫn khả dụng ngay cả khi tắt JavaScript.

| Tác vụ | Đi tới |
| --- | --- |
| Giải thích lỗi hoặc hiển thị tiến trình | [Trạng thái và phản hồi](#status--feedback) |
| Đề xuất tải lại trang mà không làm mất bản nháp | [Thông báo cập nhật](#update-notices) |
| Trình bày bản ghi dữ liệu | [Hiển thị dữ liệu](#data-display) |
| Di chuyển giữa các màn hình | [Điều hướng](#navigation) |
| Thu thập dữ liệu đầu vào | [Biểu mẫu](#input--form) |
| Sắp xếp trang | [Tiện ích bố cục](#layout--utility) hoặc [bố cục trang](./layouts.md) |
| Lắp ghép không gian làm việc tài liệu | [Bố cục tài liệu](#doclayout) hoặc [không gian làm việc nghiên cứu](./research.md) |

Dùng [các khối](./blocks.md) cho các phần màn hình hoàn chỉnh.
Kiểm tra [cách import](#per-component-subpaths) và [hành vi bàn phím](#accessibility--across-the-catalog)
trước khi tích hợp một thành phần.

## Trạng thái & phản hồi {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Mẫu này khởi đầu ở trạng thái hợp lệ. Chọn **Show validation error** để kiểm tra
`FormAlert`; thông báo lỗi thuộc về riêng ví dụ này.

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
| `onClose` | `() => void` | — | Hiển thị nút đóng |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Độ nổi bật về thị giác |
| `icon` | `ReactNode \| false` | (tự suy ra) | Ghi đè (hoặc truyền `false` để ẩn) |
| `closable` | `boolean` | `false` | Hiển thị nút đóng |

**`<FormAlert>`** là bề mặt chuẩn cho lỗi biểu mẫu **nội tuyến** (inline)
— toast/snackbar được dành riêng cho các sự kiện nền thoáng qua.
Nó mặc định dùng `severity="error"`; hãy truyền thông báo dưới dạng
**children** (không có prop `error`). Kết hợp cùng `react-hook-form`:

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

Giữ cho trình soạn thảo luôn được mount khi có bản build mới. Tạo một bộ giám sát (monitor)
cho mỗi ứng dụng và render thông báo của nó phía trên router. Bộ đọc (reader) thuộc về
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

Bộ đọc ở trên chỉ so sánh các mã build ID. Đối với bảo trì, hãy sử dụng một endpoint
trạng thái đáng tin cậy cho phép ủy quyền hoặc kết thúc trạng thái tạm giữ (hold) một cách tường minh.
Hãy quyết định cách hiển thị từng trạng thái trước khi bật phản hồi chặn (blocking).

| Snapshot | Những gì người dùng thấy | Khi nào trạng thái thay đổi |
| --- | --- | --- |
| `current` | Không có thông báo | Cũng là snapshot ban đầu phía máy chủ, trước lần đọc đầu tiên. |
| `scheduled` | Thông báo không chặn (nonblocking) | Trường tùy chọn `checkAt` tính bằng epoch mili-giây yêu cầu một lần đọc khác. Chạm mốc thời gian này không thể tự bắt đầu trạng thái tạm giữ. |
| `holding` | Một modal bắt buộc có `title` | Trạng thái đã được xác minh hoặc lời gọi `updates.hold(data)` sau một lần từ chối bảo trì đã xác thực. |
| `unconfirmed` | Thông báo chặn vẫn giữ nguyên trạng thái mở | Lần đọc thất bại hoặc mất kết nối trong khi đang tạm giữ. Hãy cung cấp `updates.refresh()`. |
| `available` / `load-error` | Thông báo không chặn kèm hành động bạn cung cấp | Một bản build khác hoặc lỗi preload của Vite. Chỉ riêng lỗi tài nguyên không thể chứng minh có bản cập nhật. |

`useUpdateMonitor` khởi chạy và giải phóng observer cùng vòng đời của thành phần chứa nó.
Chu kỳ mặc định là 60 giây ở trạng thái bình thường và 5 giây khi đang bị chặn.
Các lần đọc hết thời gian chờ (timeout) sau 5 giây. Các tab bị ẩn hoặc ngoại tuyến sẽ ngừng polling và
kiểm tra lại khi quay trở lại. Chỉ một lần đọc thất bại không thể xóa trạng thái tạm giữ. Hãy giữ
biểu mẫu luôn được mount phía sau modal. Nhấn Escape và nhấp vào backdrop không thể đóng
modal này. Bộ giám sát không bao giờ tự tải lại tab hay thử lại thao tác của người dùng.
Để khởi tạo bộ giám sát trong một module bootstrap sớm hoặc mã trung lập với máy chủ
mà không kéo theo React hay MUI, hãy import `createUpdateMonitor` (và các kiểu của nó:
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
từ `@omnitron-dev/prism/update-monitor` — module này export đúng factory tương tự
như `@omnitron-dev/prism/components/alert` trong khi vẫn giữ `useUpdateMonitor` và
`UpdateNotice` nằm trong entry UI.
Xem cách [Console xử lý một route bị lỗi](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` cũng export `<NotificationCenter>`, một
hộp thoại thông báo hỗ trợ điều hướng bàn phím được sử dụng bởi Console và các không gian
làm việc nghiên cứu cộng tác. Việc mở hộp thoại không bao giờ tự động đánh dấu các mục là đã đọc;
ứng dụng chủ (host) cung cấp danh sách `items: NotificationCenterItem[]` đã được phân quyền và phân trang,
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
| ---- | ---- | -------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` cũng cung cấp các hàm rút gọn `success` / `error` / `warning` /
`info` / `close`. Cấu hình `defaultDuration`, `defaultPosition`,
`maxSnackbars` và `sx` trên `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="vi" />

`<ConfirmDialog>` là một controlled component — hãy truyền xuyên suốt `open` /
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

`onConfirm` có thể là hàm bất đồng bộ (async) — truyền `loading` để hiển thị spinner
trong lúc hàm đang xử lý. Một preset `<DeleteDialog>` cũng được export sẵn. Truyền
`mobileSheet` (mặc định `false`) trên `<ConfirmDialog>` hoặc `<DeleteDialog>` — hoặc
áp dụng helper `mobileDialogSheetSx` được export từ
`@omnitron-dev/prism/components/confirm-dialog` lên một MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` tùy chỉnh — để hiển thị dưới dạng bottom sheet
dưới ngưỡng `sm` (tối đa `90dvh`, nhận biết safe-area và `env(keyboard-inset-height)`,
nội dung cuộn được và các nút hành động tự xuống dòng) trong khi vẫn giữ nguyên giao diện desktop, `fullScreen`
và `scroll="body"`.

Đối với các quy trình rà soát vận hành dài, nơi tiêu đề và các nút quyết định phải luôn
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

Bỏ qua `onClose` khi chưa thể đóng phiên rà soát một cách an toàn; tiêu điểm (focus) sẽ quay về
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

Tooltip tiêu chuẩn của MUI được tích hợp theme của Prism. Bọc một
phần tử con duy nhất (không phải fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="vi" />

Thanh tải toàn khung nhìn — cách dùng điển hình là làm Suspense fallback:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Truyền `portal` để render qua portal, hoặc ghi đè
chỉ báo tiến trình thông qua `slots.progress` / `slotProps.progress`.
`SplashScreen` (màn hình chờ toàn trang có nhận diện thương hiệu) và `Spinner` (nội tuyến)
cũng được export sẵn.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="vi" />

Placeholder có hiệu ứng chuyển động trong lúc dữ liệu đang tải.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` bọc Skeleton của MUI (`variant`: `text` /
`circular` / `rectangular`). Đối với các placeholder tổ hợp, hãy sử dụng
các export chuyên dụng `<CardSkeleton>` và `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="vi" />

Thẻ trạng thái trống thân thiện. Dùng cho mọi danh sách có thể bị rỗng.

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
hình minh họa đặt tên sẵn nào tích hợp bên trong). `icon` được render bên trong một
khung bọc hình tròn có màu; `illustration` được render nguyên trạng.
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

Bắt các lỗi render đồng bộ. Không bắt các lỗi bất đồng bộ / lỗi trong
event handler — những lỗi đó đi qua các bộ xử lý lỗi window toàn cục.
Bỏ qua `fallback` để sử dụng màn hình lỗi tích hợp sẵn (có kèm
chi tiết stack ở chế độ dev).

Đặt một route boundary bao quanh outlet và giữ các trình soạn thảo bền vững
nằm bên ngoài nó. Nếu một giá trị `resetKeys` mới gây ra lỗi, boundary sẽ
hiển thị fallback một lần. Một thay đổi tiếp theo đối với các key sẽ đặt lại (reset)
fallback đang hiển thị. Điều này giúp ngăn việc thử lại route bị lỗi trong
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

Có các biến thể dạng thanh ngang và hình tròn; chế độ xác định (determinate) và không xác định
(indeterminate). (Không có một export `<Progress>` duy nhất nào — hãy chọn
đúng thành phần cụ thể.)

`CountdownRing` đếm ngược tới một **mốc thời hạn** (`Date` hoặc chuỗi
ISO), chứ không phải đếm theo một khoảng thời lượng: nó hoạt động bền bỉ qua lần remount và khi
tab chạy nền, cả hai trường hợp mà bộ đếm thời lượng thông thường dễ xử lý sai.
`totalMs` chỉ đóng vai trò mẫu số để tính phần tỷ lệ đã tô — bỏ qua
prop này thì vòng tròn sẽ bắt đầu ở trạng thái đầy. Nó chuyển sang `warningColor` khi thấp hơn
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
`change` (tỷ lệ phần trăm, hiển thị kèm chiều tăng/giảm), `icon`,
`color`, `subtitle` và `loading`. Thành phần này kế thừa
`Omit<CardProps, 'children'>`, nên `title` là một prop hợp lệ —
được kế thừa từ `Card` — nhưng nó là *tiêu đề thẻ* (card header), chứ không phải
số liệu thống kê. Một ô được truyền `title` và `total` sẽ hiển thị phần đầu thẻ với
vùng số liệu trống bên dưới, đó là lý do cặp prop sai này thoạt nhìn không có vẻ
bị lỗi. Trên các container hẹp, `StatCard` sử dụng container query
nội tuyến (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
khi có `icon`): cột văn bản ngắt dòng gọn gàng (`minWidth: 0`,
`overflowWrap: 'anywhere'`), các loading skeleton giới hạn ở `maxWidth: '100%'`, và
lớp bọc `icon` trang trí (`aria-hidden="true"`) tự động ẩn khi chiều rộng dưới
`10rem`.

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Độ nổi trực quan |
| `title` | `ReactNode` | — | Tiêu đề phần đầu thẻ |
| `subheader` | `ReactNode` | — | Phụ đề phần đầu thẻ |
| `headerAction` | `ReactNode` | — | Vị trí thao tác ở góc trên bên phải phần đầu thẻ |
| `actions` | `ReactNode` | — | Hàng thao tác ở chân thẻ |
| `disablePadding` | `boolean` | `false` | Bỏ phần đệm nội dung |

Card kế thừa `Card` của MUI, do đó các prop của MUI (`onClick`, `elevation`,
`sx`, …) đều được truyền thẳng qua. `CardSection` và `StatCard` cũng được
export. Các thẻ thường được sắp xếp trong `<Grid>` — bản thân `<Card>`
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
| `src` | `string` | — | URL hình ảnh; quay về chữ cái viết tắt nếu không có |
| `name` | `string` | — | Dùng cho chữ cái viết tắt và văn bản alt |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Chấm chỉ báo trạng thái |
| `badge` | `ReactNode` | — | Huy hiệu ở góc (ví dụ: số đếm) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Giá trị dự phòng mang tính **tất định** — cùng một tên luôn tạo ra
cùng một màu sắc và chữ cái viết tắt, giúp người dùng vẫn dễ nhận diện trực quan
ngay cả khi không có ảnh đại diện.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="vi" />

`<Badge>` bọc quanh MUI Badge (dùng `badgeContent` / `variant="dot"`).
Để hiển thị lớp phủ số đếm, hàm trợ giúp `<CountBadge>` (với `count` /
`max`) thuận tiện hơn; `<StatusDot>` hiển thị một chấm trạng thái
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
`variant="dot"` hiển thị một chấm màu không kèm số.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="vi" />

Bảng cấp thấp. Đối với hầu hết các bảng trong ứng dụng, hãy ưu tiên
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) hoặc
`<AdminDataTable>` (được re-export từ `components/admin-filters`),
vì chúng bổ sung sẵn tính năng lọc, sắp xếp, phân trang và các thao tác theo hàng.

`<Table>` hoạt động theo cấu hình — truyền `columns` + `data` (thành phần này không
dùng kiểu ghép thành phần `<TableRow>` / `<TableCell>` như MUI):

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

Từ Prism 0.4.13, hãy đặt `rowHeader: true` trên cột định danh cho từng bản ghi. Các ô của cột đó sẽ trở thành tiêu đề hàng gốc, giúp trình đọc màn hình có thể xác định bản ghi khi đang đọc giá trị đo lường ở một cột khác.
Thành phần này cũng hỗ trợ các prop `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — render một
`<tbody>` có nhãn cho mỗi nhóm trên trang hiện tại với các hàng `data-group-header`
không thể chọn, bị bỏ qua khi điều hướng bằng phím mũi tên của `TableViewport` và
không tính vào số lượng phân trang trong khi vẫn giữ nguyên chỉ số trang gốc trong các callback của hàng),
và `loading` (xem `TableProps`). Cả `Table` và `AdminDataTable` đều sử dụng
`TableViewport` có giới hạn vùng cuộn, hỗ trợ focus bằng bàn phím với `scrollLabel` có thể bản địa hóa.
Phần phân trang nằm ngoài vùng cuộn và tự thích ứng theo chiều rộng của container;
`maxHeight` giới hạn số hàng hiển thị. Các ô tiêu đề cố định sử dụng bề mặt nền đặc theo theme.
Các hàng có `onRowClick` chấp nhận phím Enter và Space khi chính hàng đó được focus;
các sự kiện bàn phím từ các điều khiển lồng bên trong vẫn giữ nguyên hành vi gốc.

Dùng `TableColumn.minWidth` hoặc `sx` của bảng để giữ cho các cột dễ đọc.
`AdminDataTable` nhận `minWidth` cho bảng và `ColumnDef.minWidth` cho
từng cột riêng lẻ. Đối với bảng MUI tự kết hợp, hãy tái sử dụng trực tiếp cùng viewport đó:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Giữ phần phân trang nằm ngoài `TableViewport`. Thành phần này cung cấp vùng cuộn, chứ không phải
dữ liệu hàng, việc sắp xếp hay một cơ chế phân trang thứ hai.

Đối với các phép so sánh số học trên cùng thang đo — nơi người dùng trình đọc màn hình và người đọc
trực quan đều cần giá trị chính xác bên cạnh các điểm đánh dấu trực quan — `@omnitron-dev/prism/components/table`
(cũng được re-export từ `@omnitron-dev/prism/components` và gói gốc) export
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

`ComparisonScale` render một thẻ `<table>` gốc với các tiêu đề hàng, một rãnh biểu đồ chấm
SVG trang trí (`aria-hidden="true"`), và các giá trị `<bdi>`. Mỗi hàng sử dụng
một trong bốn hình dạng điểm đánh dấu phân biệt (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` hiển thị ở đầu thang đo, `null` hiển thị `missingLabel` (mặc định
`'—'`) không kèm điểm đánh dấu, còn các cận không hợp lệ, ID trùng lặp, hình dạng không được hỗ trợ hoặc
giá trị ngoài phạm vi sẽ ném ra `RangeError`.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="vi" />

Wrapper cho ApexCharts với các giá trị mặc định nhận biết theme.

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

`useChart` gộp các tùy chỉnh ghi đè của bạn vào các giá trị mặc định theo theme của Prism
(màu sắc, đường lưới, tooltip, phông chữ). Hãy luôn đi qua hook này
thay vì truyền thẳng tùy chọn ApexCharts thô — để giữ giao diện
đồng nhất.

Entry độc lập `components/chart` giúp tách biểu đồ khỏi barrel thành phần chính của
ứng dụng. Thư viện vẽ biểu đồ được tải lười. Chiều cao dạng số sẽ giữ trước
không gian của biểu đồ trong lúc đang tải; lớp bọc ngoài có thể co lại bên trong không gian làm việc flex/grid.
Tooltip và chú giải kế thừa theme đang hoạt động, bao gồm các tiền tố biến CSS
tùy chỉnh. `prefers-reduced-motion` tắt toàn bộ hiệu ứng chuyển động ngay cả khi nơi gọi bật chúng.

Đối với chuỗi thời gian vận hành, hãy dùng đường thẳng, đơn vị rõ ràng và nhãn thời gian
địa phương/UTC. `ChartSeries` chấp nhận `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` và
`Array<{ x: string | number; y: [number, number] | null }>` (dành cho các khoảng của `rangeBar` và
`rangeArea`, trong khi `number[]` ở cấp cao nhất vẫn giữ dạng số cho biểu đồ pie/donut).
Dùng `null` (`y: null`) cho các mẫu bị thiếu; không thay thế bằng số 0 hoặc nối liền
các khoảng trống dài. Cung cấp tên trợ năng (`role="img"`, `aria-label`) và một bảng
thay thế khi giá trị chính xác là quan trọng. Các điều khiển lựa chọn nên là các nút thông thường
vận hành được bằng bàn phím nằm bên ngoài hình ảnh. `ChartLegends` tự động xuống dòng cho các nhãn dài.

Các giá trị `type` được hỗ trợ: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Không có kiểu `column` — hãy dùng `bar`.)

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

Điều khiển trạng thái mở/chỉ số bằng `useLightbox`, sau đó spread
`getLightboxProps()` vào `<Lightbox>` (thành phần này nhận một mảng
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

Điều hướng bằng bàn phím (các phím mũi tên, Esc), nút phóng to/thu nhỏ, ảnh thu nhỏ,
bộ đếm, và các nút tải xuống/chia sẻ tùy chọn.

### Bộ chọn điểm trên bản đồ {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="vi" />

Chọn một điểm trên lớp GeoJSON cục bộ, kéo dịch chuyển bản đồ, hoặc xóa lựa chọn. Ví dụ này chạy với map worker được đóng gói sẵn cùng dữ liệu riêng của nó.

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

Bổ sung: container giữ tỷ lệ khung hình thông qua `ratio` (không bị giật bố cục),
dự phòng khi lỗi (URL `fallbackSrc` hoặc một `ReactNode` `fallback`),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, được render ngay cả khi
đang hiển thị `fallback` hoặc khi `src`/`srcSet` rỗng),
mặc định tải lười (tắt bằng `disableLazy`), và một
`placeholder` tùy chọn khi đang tải. (`ratio` là tên prop — không phải
`aspectRatio`.) Các cập nhật nguồn (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) sẽ tăng thế hệ render nội bộ nhằm remount
thẻ `<img>` bên dưới một cách đồng bộ và bỏ qua các callback `onLoad`/`onError` cũ
từ những request đã bị thay thế, tránh hiện tượng chớp nháy pixel cũ khi chuyển đổi nhanh `A → B → A`.

Đối với các bề mặt tải lên/thay đổi ảnh đại diện hoặc banner có tương tác, hãy import `<ImageAction>`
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

`ImageAction` bọc `<Image>` trong một `ButtonBase` hỗ trợ trợ năng với biểu tượng
`CameraIcon` căn giữa (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`); hãy đặt mọi thao tác xóa như
một nút đồng cấp thay vì lồng các phần tử tương tác vào bên trong nó.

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

Mỗi thẻ là `{ id, name, slug, postCount, … }`; đám mây thẻ định cỡ
các thẻ tỷ lệ thuận với `postCount`. `variant="list"` render một
danh sách xếp hạng thay thế. `onTagClick` nhận toàn bộ đối tượng thẻ.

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

| Thuộc tính | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Chuỗi đường dẫn điều hướng |
| `heading` | `string` | — | Tiêu đề trang phía trên chuỗi điều hướng |
| `activeLast` | `boolean` | `false` | Giữ cho mục cuối cùng có thể nhấp được |
| `backHref` | `string` | — | Hiển thị mũi tên quay lại trước tiêu đề |
| `action` | `ReactNode` | — | Vùng chứa hành động bên phải |
| `linkComponent` | `ElementType` | — | Thành phần `Link` của router cho điều hướng phía client |

Truyền `linkComponent` (ví dụ `Link` của react-router) để giữ các liên kết breadcrumb ở phía client. Gán đích đến thực cho các mục cha và để trang hiện tại không có `href`. Trang hiện tại được công bố bằng `aria-current="page"`. Các liên kết quay lại, breadcrumb và liên kết tràn bị thu gọn đều đảm bảo kích thước vùng tương tác tối thiểu `24 × 24` px. Trang web này tích hợp bản hiệu chỉnh của Prism giúp giữ cả hai cấp độ đều dễ đọc trong theme đang hoạt động trước khi hydrate.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="vi" />

Menu thả xuống. Kết hợp với `<IconButton>` hoặc bất kỳ trigger nào:

`<Menu>` được điều khiển theo cấu hình — truyền `items` (một `MenuItemDef[]`), và điều khiển trạng thái mở/neo bằng hook `useMenu`. Không có các component con `<MenuItem>` / `<MenuDivider>`:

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
Biến thể `<ContextMenu>` cũng được export cho các menu chuột phải.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="vi" />

Menu thả xuống nhiều cột dành cho các trang web có hệ thống điều hướng sâu. Component này được điều khiển theo cấu hình — truyền vào một mảng `data` (không có component con `<MegaMenuColumn>`). Sử dụng `MegaMenu` (tự động), hoặc các biến thể tường minh `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Thẻ gọn nhẹ cho các trung tâm điều hướng. `<NavCard>` điều hướng thông qua `to` + `linkComponent` (không phải `href`); `icon` là một `ReactNode`. `<NavCardGrid>` tự động xuống dòng dựa trên `minTileWidth` (không dùng số lượng `columns` cố định):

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

Trình xây dựng điều hướng thanh bên. `<DashboardLayout>` sử dụng component này ở bên trong; bạn cũng có thể dùng độc lập:

Được điều khiển bởi prop `data` — một mảng các section, mỗi section có `subheader` tùy chọn và một mảng `items` (trạng thái active được tự động suy ra từ router):

```tsx
<NavSection
  data={[
    {
      subheader: 'Main',
      items: [
        { title: 'Dashboard', path: '/', icon: 'home' },
        {
          title: 'Settings',
          path:  '/settings',
          icon:  'cog',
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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` là các biến thể bố cục tường minh.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="vi" />

Thanh tải ở đầu trang — hiển thị trong quá trình chuyển đổi route. Truyền vào `pathname` hiện tại (và tùy chọn `search`) từ router; thanh sẽ hoàn tất khi các giá trị đó thay đổi:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (mặc định 100ms) giúp tránh nhấp nháy khi chuyển trang nhanh.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="vi" />

`<Stepper>` được điều khiển theo cấu hình — truyền vào một mảng `steps` (không có component `<Step>` riêng):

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

Mặc định nằm ngang; truyền `orientation="vertical"` cho stepper dọc. `StepperActions` + `useStepper` xử lý việc kết nối các hành động tiếp theo/quay lại/đặt lại.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="vi" />

Không có component `<Tab>` riêng biệt. Bạn có thể truyền mảng `tabs` gồm các `{ value, label, content }`, hoặc kết hợp các component con `<TabPanel>` — `<Tabs>` sẽ dựng dải tab từ `value` / `label` của mỗi panel và render panel đang hoạt động. `onChange` nhận trực tiếp giá trị mới.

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

Hook `useTabs` quản lý trạng thái giá trị đang hoạt động cho bạn khi bạn cần dùng nó bên ngoài component.

Các tab không được kiểm soát (uncontrolled) sẽ chọn một mục đang được kích hoạt. Nếu mọi mục đều bị vô hiệu hóa, sẽ không có panel nào hoạt động. Các tab được kiểm soát (controlled) có `value` bị thiếu hoặc bị vô hiệu hóa cũng sẽ giữ tất cả các panel nội tuyến ở trạng thái không hoạt động. Đối với chế độ xem trước chỉ đọc hoặc giao diện đang chờ hydrate, hãy giữ lựa chọn trong state `value` và `onChange` được kiểm soát đồng thời render nội dung ban đầu bên ngoài dải tab đang bị vô hiệu hóa (hoặc qua một `panelId` bên ngoài); khi kích hoạt các tab, lựa chọn đó sẽ được kích hoạt. Truyền `panelId` trên một `TabItem` để liên kết tab với một panel bên ngoài khi bỏ qua `content`, và đặt `compactBelow` (`Breakpoint | number`) để đo khe flex của dải tab (không bao gồm `action`) qua `ResizeObserver` và chuyển sang `NativeSelect` khi xuống dưới ngưỡng — chuyển focus mượt mà khi đổi chế độ, giữ nguyên lựa chọn mà không kích hoạt `onChange`, và chuyển vai trò của panel sang `role="region"` (các tab có thể đóng vẫn giữ dạng tab ở mọi chiều rộng).

Đối với các tab có thể đóng riêng lẻ, đặt `closable: true` trên từng mục và cung cấp `onClose(value)`. Biểu tượng đóng là một phần của tab đó, và phím **Delete** yêu cầu đóng khi tab đang có focus. Nhấp vào nút đóng không chọn tab đang không hoạt động. `closeDisabled` tạm ngưng việc đóng trong khi vẫn cho phép chọn tab; `closeLabel` cung cấp tên hỗ trợ truy cập đã được bản địa hóa. Các tùy chọn tương tự cũng hoạt động trên các component con `TabPanel`. Đóng tab là một yêu cầu: bên gọi chịu trách nhiệm xác nhận và xóa tab, cũng như quản lý lựa chọn ở chế độ controlled. Focus sẽ chuyển sang tab khả dụng tiếp theo sau khi xóa, hoặc tab liền trước khi đóng tab cuối cùng. Khi tất cả các tab đã bị xóa, bên gọi nên chuyển focus vào nút tạo mới hoặc hành động hợp lý tiếp theo khác. Mặc định các tab vẫn không thể đóng.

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

Bọc nội dung trong `<ScrollSpyProvider>`, đánh dấu từng vùng được theo dõi bằng `<ScrollSpySection id="…">`, và đọc section đang nằm trong vùng nhìn từ hook `useScrollSpy()` (`activeId`) để tự điều khiển menu điều hướng của bạn. Không có widget điều hướng tích hợp sẵn dạng `<ScrollSpy items={…}>`:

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

Theo dõi section nào đang hiển thị trong vùng nhìn thông qua `activeId`. Được sử dụng bởi các trang tài liệu.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="vi" />

Cuộn cửa sổ trở lại đầu trang mỗi khi route thay đổi — truyền vào `pathname` hiện tại từ router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Component này đặt lại vị trí cuộn khi điều hướng — nó không phải là nút nổi "cuộn lên đầu trang". Để làm nút đó, hãy xem hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="vi" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Tạo kiểu thanh cuộn gốc xuyên trình duyệt. Trên thiết bị trỏ chính xác, con trượt sẽ trong suốt khi ở trạng thái nghỉ và hiện ra khi di chuột vào vùng chứa hoặc khi có focus bàn phím bên trong. Việc hiển thị này không làm thay đổi kích thước vùng cuộn (scrollport). Đầu vào cảm ứng và chế độ màu tương phản bắt buộc vẫn giữ các điều khiển gốc dễ nhận biết.

`autoHide` mặc định là `true`; đặt `autoHide={false}` để con trượt luôn hiển thị. `hideScrollbar` vẫn ẩn thanh cuộn một cách tường minh trong khi vẫn giữ khả năng cuộn. CSS nền tảng dùng chung mang lại hành vi tương tự cho các vùng tràn lồng nhau.

## Nhập liệu & biểu mẫu {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="vi" />

`Field` là một **namespace** gồm các input tích hợp react-hook-form —
bạn dùng `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, v.v.,
chứ không dùng một phần tử `<Field>` đa hình duy nhất. Mỗi trường đọc dữ liệu từ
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

Các thành phần hiện có gồm `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor`, cùng nhiều thành phần khác.

Mỗi trường văn bản kế thừa các prop từ `TextField` của MUI, cộng thêm:

| Prop | Kiểu | Ghi chú |
| ---- | ---- | ----- |
| `name` | `string` | Ánh xạ tới trường trong react-hook-form (bắt buộc) |
| `rules` | `RegisterOptions` | Quy tắc kiểm tra hợp lệ của react-hook-form cho từng trường |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Kế thừa từ `TextField` của MUI |

Khi bạn bọc biểu mẫu trong [`<SchemaProvider>`](./forms.md), các thông báo
từ schema Zod sẽ tự động truyền vào các trường (có hỗ trợ i18n); `rules`
ghi đè theo từng trường.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="vi" />

Một chip trạng thái/danh mục nhỏ (không phải thẻ `<label>` của biểu mẫu HTML). Dùng
`color` + `variant` cho các nhãn trạng thái dạng viên nang; `StatusLabel` và
`BooleanLabel` là các preset có sẵn:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Điểm nhập tách riêng là `@omnitron-dev/prism/components/label`. Các biến thể gồm
`soft` (mặc định), `filled`, `outlined` và `inverted`. Các nhãn `soft` có màu
sẽ tính độ tương phản dựa trên lớp nền bán trong suốt được hòa trộn lên bề mặt
`paper` của theme, thay vì chỉ so với màu `paper` đơn thuần. Chúng chọn tông màu
có độ tương phản tối thiểu 4.5:1 cho chữ nhỏ, sử dụng thang tông mở rộng của Prism
khi cần. Cơ chế này cũng xử lý các preset có vai trò tông đảo ngược trong chế độ
tối. Các nhãn `inverted` dùng chính bề mặt màu trắng của chúng để so sánh.

Màu sắc vẫn gắn với các biến CSS và tiền tố tùy chỉnh của theme. Các bảng màu MUI
thuần không có tông phù hợp, hoặc màu thương hiệu chỉ trình duyệt mới phân giải
được, sẽ quay về dùng màu chữ ngữ nghĩa. `sx` có thể ghi đè phần hiển thị;
khi đổi màu bề mặt hoặc màu chữ, hãy kiểm tra lại độ tương phản thu được. Luôn giữ
nhãn trạng thái bằng chữ đi kèm màu sắc và dùng kích thước chữ dễ đọc trong các
thành phần trực quan hóa có thu phóng.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="vi" />

Ô nhập tìm kiếm có debounce kèm nút xóa nhanh:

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

Khi `debounce > 0`, `onChange` sẽ kích hoạt sau từng đó mili-giây kể từ khi
người dùng ngừng gõ (nhận vào chuỗi gốc) — giúp bạn không cần tự nối
`useDebounce` ở từng nơi gọi. Nút xóa nhanh được tích hợp sẵn. `aria-label`
đặt tên cho ô nhập độc lập với placeholder; `clearTooltip` đặt tên cho nút xóa.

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

`variant` nhận `'input'` (mặc định) hoặc `'calendar'`; truyền `translations`
để bản địa hóa hộp thoại (bao gồm `loading`, `loadError` và `retry` cho gói
`@mui/x-date-pickers` được tải theo nhu cầu khi hộp thoại mở lần đầu —
Escape và Cancel vẫn hoạt động trong lúc đang tải, Apply chờ tới khi các trường
tải xong và được kiểm tra hợp lệ, và khi tải lỗi sẽ hiển thị banner
`role="alert"` kèm nút Retry). `<DateRangeInput>` (biểu mẫu nội dòng hai trường,
mở hộp thoại khi nhấn Enter hoặc Space và đồng bộ các cập nhật
`startDate`/`endDate` từ bên ngoài ngay cả khi đang tải) cũng được export sẵn.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="vi" />

Dùng cho các ô nhập khoảng thời gian (TTL, timeout). Giá trị là thời lượng
**tính bằng giây** (`null` = vĩnh viễn/vô thời hạn):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` nhận giá trị `number | null` (giây). Truyền `labels`
để bản địa hóa chuỗi đơn vị thời gian.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="vi" />

Dropdown chọn quốc gia theo chuẩn ISO 3166 kèm quốc kỳ + tìm kiếm. Component này
**không kèm tài nguyên tĩnh** — bên sử dụng tự cung cấp danh sách `options` (và
tùy chọn hàm `getFlagSrc`); Prism không đóng gói sẵn dữ liệu quốc gia nào:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Giá trị và tham số thay đổi là mã ISO 3166-1 alpha-2 viết thường.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="vi" />

Trình soạn thảo văn bản đa định dạng và trình hiển thị chỉ đọc dựa trên TipTap.
Prop `toolbar` nhận một **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) hoặc cấu hình tường minh
`{ items: [...] }` — không nhận mảng trần:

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

Các thay đổi được gửi đồng bộ ngay trên transaction của trình soạn thảo; hãy debounce các thao tác lưu trữ hoặc xem trước tốn tài nguyên ở phía host, chứ không debounce bản nháp gốc.
Các mục trên thanh công cụ bị vô hiệu hóa sẽ chuyển tiếp `disabled` trực tiếp tới `ButtonBase` để các lệnh không khả dụng bị bỏ qua khi điều hướng bằng Tab và không thể kích hoạt;
`useToolbarState` đánh giá `canUndo` và `canRedo` độc lập nên ngăn xếp undo rỗng sẽ không bao giờ làm vô hiệu hóa redo.

Để giảm kích thước bundle khi một route không cần tô sáng cú pháp hoặc chỉnh sửa:

- Import `Editor` từ `@omnitron-dev/prism/components/editor/plain` để dùng
  cùng các preset thanh công cụ và các khối mã thuần có thể chỉnh sửa (giữ nguyên
  thuộc tính ngôn ngữ của khối mã) mà không phải đóng gói bộ ngữ pháp lowlight
  hay bộ chọn ngôn ngữ.
- Import `TipTapRenderer` và `registerTipTapNode` từ
  `@omnitron-dev/prism/components/tiptap-renderer` để hiển thị chỉ đọc
  mà không kéo theo các dependency của trình soạn thảo.

Định dạng lưu trữ là tài liệu JSON của TipTap — dễ dùng chung giữa
chế độ sửa/xem, lập chỉ mục được cho tìm kiếm toàn văn và an toàn hơn HTML thô.
(Tên export của trình hiển thị là `TipTapRenderer` — lưu ý chữ T viết hoa.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="vi" />

Dùng điểm nhập riêng này để hiển thị các tài liệu TipTap, Markdown hoặc HTML đã lưu. Hãy import stylesheet một lần ở điểm khởi đầu ứng dụng nếu nội dung có chứa mã được tô sáng cú pháp. Trình hiển thị sẽ tự chọn định dạng dựa trên nội dung nhận được.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Các prop: `content`, `compact`, `className`, `sx`,
`markdownComponents` và `routerLinkComponent` (truyền một
`Link` gắn với router để giữ việc điều hướng liên kết nội bộ ở phía client).

Khi render Markdown và HTML đã làm sạch mà không cần bộ ngữ pháp tô sáng cú pháp,
hãy import `MarkdownView` (cùng `MarkdownProps`) từ
`@omnitron-dev/prism/components/markdown-view` — component này chạy `rehypeRaw` →
`rehypeSanitize` → các `rehypePlugins` tùy chỉnh, hỗ trợ `embeddedMedia="text"`
và tùy chọn `math` (tải lười KaTeX cùng
`@omnitron-dev/prism/components/research/styles.css` cho `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` và các khối rào `math`/`latex`/`tex`, đồng thời bảo vệ
các giá trị tiền tệ như `\$5` và sao chép TeX sạch vào clipboard)
trong khi lược bỏ `rehype-highlight` (`Markdown` trong `content-renderer` bọc
`MarkdownView` kèm tính năng tô sáng cú pháp và dùng chung prop `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="vi" />

Bảng lệnh theo phong cách `Cmd+K`. Component tự quản lý trạng thái đóng/mở thông qua
`triggerKey` (mặc định là `'k'` + phím meta của nền tảng) — bạn chỉ cần truyền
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
shortcut?, onSelect }`. Khớp mờ theo `title` + `keywords`; điều hướng bằng
các phím mũi tên + Enter; nhấn Esc để đóng. Truyền `open` / `onOpenChange` để dùng ở
chế độ được kiểm soát.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="vi" />

Thanh công cụ bộ lọc đặt phía trên các bảng quản trị — hỗ trợ các loại bộ lọc
`search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range`.
Trạng thái được quản lý tập trung: khai báo `filters` (một `FilterConfig[]`),
giữ một đối tượng `values` duy nhất và cập nhật qua một hàm `onChange`:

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

Mỗi bộ lọc có cấu trúc `{ key, type, label, options?, … }`. Mô-đun này
cũng export `AdminDataTable`, `StatusChip` và `AmountCell` cho các bề mặt
bảng quản trị (hoặc chỉ import riêng `AdminDataTable` từ
`@omnitron-dev/prism/components/admin-filters/admin-data-table` và riêng `StatusChip`
từ `@omnitron-dev/prism/components/admin-filters/status-chip` để không kéo
toàn bộ thanh công cụ bộ lọc và barrel icon vào chunk của một route). Truyền
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) trên
`AdminDataTable` để bản địa hóa các hộp kiểm chọn hàng và thông báo lựa chọn.
(Không có export `<AdminFilters>` và cũng không có tính năng lưu dạng chế độ xem
tích hợp sẵn.) Các điều khiển tự xuống dòng trong phạm vi chiều rộng khả dụng. Bộ lọc
`search` giãn ra để tận dụng khoảng trống dư; các điều khiển chọn và khoảng giá trị co lại
trước khi bị tràn. Chỉ dùng một trường tìm kiếm có debounce trên mỗi thanh công cụ.

Khoảng ngày lưu `<key>From` và `<key>To`; khoảng số lưu `<key>Min` và
`<key>Max`. Khi cập nhật khoảng ngày, cả hai đầu mút được phát ra trong một lần gọi
`onChange`, vẫn giữ nguyên các giá trị lọc khác. Truyền `dateRangeTranslations` và
`dateRangePickerTranslations` trên `<FilterToolbar>` để bản địa hóa các ô nhập
`date-range` và popover lịch; thuộc tính `placeholder` trên từng mục `date-range`
sẽ ghi đè placeholder dùng chung của khoảng ngày. Một khoảng khuyết một đầu,
bao gồm cả số 0, vẫn được tính là đang kích hoạt và có thể đặt lại. `onReset`
cho phép phía host khôi phục các giá trị mặc định của riêng mình.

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

Dùng `width` cho vị trí neo trái/phải và `height` cho trên/dưới
(không có prop `size` đặt sẵn). Các biến thể qua prop `variant`:
- `temporary` (mặc định) — phủ lên nội dung, đóng khi nhấp vào nền mờ (backdrop)
- `persistent` — đẩy nội dung sang bên
- `permanent` — luôn hiển thị

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="vi" />

Wrapper nội dung xếp chồng theo chiều dọc (`gap` nhất quán giữa các phần,
tùy chọn `fill`). Nó **không** kết xuất phần đầu tiêu đề/breadcrumb
— hãy kết hợp `<Breadcrumbs>` + một tiêu đề phía trên nó, hoặc dùng một
bố cục (layout). Đối với breadcrumbs, hãy dùng component `<Breadcrumbs>`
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
hiện tại. Gán cho mỗi trang một ID ổn định và một `href` để trang có thể mở ở
tab khác. Truyền ID trang hiện tại qua `activeId`. Với chương chỉ dùng để nhóm
các chủ đề, hãy cung cấp `children` của nó và bỏ qua `href`.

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
trang hiện tại. Một mục lục tùy chỉnh có thể dùng hành vi tương tự.
Đặt gốc của nó **bên trong** một thẻ `nav` hoặc `aside` có thể cuộn. Dùng một
tiêu đề và ID mục đầu tiên ổn định trên cả máy chủ và trình khách.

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
các đích phân đoạn (fragment) trong thanh bên và thao tác cuộn thủ công của người đọc. Hook
phía máy chủ trả về một đối tượng rỗng khi không có bộ kết xuất thu thập hoặc khi
bị vô hiệu hóa. Khi tắt script, liên kết hiện tại vẫn được đánh dấu và sử dụng được.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="vi" />

`<Accordion>` được điều khiển bằng cấu hình — truyền vào một mảng `items` (không
có phần tử con `<Accordion.Item>`). Mặc định chỉ mở một mục; truyền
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
Wrapper tiện ích `<SimpleAccordion>` cũng được xuất; nó gán
`id` dựa trên `useId()` có tính tất định và `aria-controls` trên `AccordionSummary`
trong khi giữ nguyên mọi `id` liên kết sâu (deep-link) bên ngoài xuyên suốt SSR và hydration.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="vi" />

Mô-đun `animate` xuất `AnimateBorder` — một `Box` có
viền gradient chuyển động — và `MotionLazy`, một provider giúp
tải lười (lazy-load) các tính năng của framer-motion (không có wrapper
hiệu ứng xuất hiện tổng quát `<Animate type="fade-up">`):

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

Nhúng nội tuyến một SVG và áp dụng màu qua CSS mask (dùng
`currentColor` theo mặc định — truyền bất kỳ màu CSS nào, ví dụ một token
giao diện qua `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Giúp bạn nhuộm màu biểu tượng mà không cần xuất nhiều bản sao theo từng màu.

### Ngăn kéo cài đặt — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="vi" />

Ngăn kéo cài đặt trong ứng dụng (chế độ giao diện, bố cục, bộ màu đặt sẵn).
Bọc ứng dụng trong `<SettingsProvider>`, gắn `<SettingsDrawer>`
một lần, và mở nó qua hook `useSettingsDrawer` — không có
component `<Settings>` đơn lẻ nào nhận prop `open`/`onClose`:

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
từ `@omnitron-dev/prism/state`) — lưu trữ bền vững vào localStorage. Truyền `labels`
trên `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`) để bản địa hóa tiêu đề
ngăn kéo (gắn với `aria-labelledby` của paper), các điều khiển bảng và tên chế độ giao diện.

### Nhật ký thay đổi — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="vi" />

Kết xuất một danh sách các thay đổi (không có component `<Changelog>`
đơn lẻ — hãy kết hợp `<ChangelogTimeline>` từ các phần tử con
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

- **Quản lý tiêu điểm** — `useFocusTrap` trong modal/ngăn kéo,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) khi đóng.
- **Điều hướng bàn phím** — đầy đủ tính năng cho menu, tab,
  stepper, bảng lệnh (command palette), lightbox.
- **Vai trò ARIA** — thuộc tính `role` / `aria-*` chính xác.
- **Văn bản cho trình đọc màn hình** — hàm hỗ trợ kiểu `srOnly`, `SkipLink` và
  `announceToScreenReader` (`@omnitron-dev/prism/core`) cho các nút chỉ có biểu tượng
  và các chỉ báo trạng thái.
- **Giảm chuyển động** — hoạt ảnh tôn trọng `prefers-reduced-motion`.

Các nút / ô nhập / hộp chọn kế thừa nền tảng khả năng truy cập
của MUI v9, vốn tuân thủ chuẩn WCAG 2.1 AA ngay từ đầu.

## Refs (React 19) {#refs-react-19}

Mỗi component của prism đều phơi bày phần tử DOM nền tảng thông qua
prop `ref` tiêu chuẩn. React 19 truyền thẳng `ref` qua props
— **không có wrapper `forwardRef`** phải đi xuyên qua,
và phía sử dụng cũng không cần dùng `React.forwardRef`.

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

Các component phơi bày imperative handle sẽ gắn kiểu handle
qua trường `ref?: Ref<HandleType>` trong interface props của chúng
— trải nghiệm gọi phía sử dụng giống hệt nhau, không cần nghi thức
`useImperativeHandle` ở phía người dùng.

## Slot props của MUI v9 {#mui-v9-slot-props}

Đối với các component hỗ trợ slot (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), prism xuất lại API `slotProps` của MUI v9.
Các dạng cũ `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
vẫn hoạt động để tương thích ngược nhưng phát ra cảnh báo lỗi thời (deprecation warning)
trong chế độ phát triển của MUI v9 — hãy chuyển sang `slotProps={{ input: { … } }}`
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

## Nhập (import) component {#per-component-subpaths}

Dùng barrel component cho các điều khiển bên dưới. [Chỉ mục gói](../../reference/api-index.mdx) liệt kê các điểm vào (entry point) riêng cho các tính năng lớn hơn, chẳng hạn như bản đồ và trình chỉnh sửa nghiên cứu.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Các thành phần khác được xuất {#also-exported}

Những thành phần này được xuất từ `@omnitron-dev/prism/components` và chưa có mục riêng
tại đây. Chúng được liệt kê cùng chữ ký thực tế thay vì ví dụ tự tạo — phần còn
thiếu chỉ là việc ghi nhận sự tồn tại của chúng.

### Danh sách và bố cục {#lists-and-layout}

| Component | Chữ ký (Signature) | Mô tả |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Danh sách cửa sổ hóa (windowed list) trên nền `@tanstack/react-virtual`. Đo lường các hàng khi chúng được gắn kết (mount), vì vậy **chiều cao biến thiên hoạt động tốt** và một hàng có thể mở rộng mà không làm hỏng thanh cuộn. Giữ `getKey` ổn định và truyền mảng `items` mới khi sắp xếp lại để các phép đo hàng đã lưu đệm tồn tại qua các lần cuộn và các lần render lại không liên quan của phần tử cha. Đặt `maxHeight` khi phần tử cha không giới hạn chiều cao, ví dụ bên trong Dialog (áp dụng `contain: 'content'` thay vì `'strict'` để khung nhìn tự động chiều cao vẫn hiển thị). `onEndReached` đo khoảng cách cuộn thực tế so với `loadMoreThreshold` và kích hoạt một lần cho mỗi lần chạm ngưỡng (và kích hoạt lại khi phần đuôi vừa nối thêm vẫn nằm trong phạm vi) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Bọc mỗi phần tử con trực tiếp trong một ô lưới |
| `ContentRoot` | styled `div` | Vùng chứa kiểu chữ (typographic container) mà trình kết xuất nội dung vẽ vào |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Điều hướng tài liệu](#doclayout) với thanh thu gọn (compact rail) tùy chọn |

### Nội dung {#content}

| Component | Chữ ký (Signature) | Mô tả |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (trong `content-renderer`) bổ sung tô sáng cú pháp; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) kết xuất Markdown + HTML đã khử trùng mà không cần ngữ pháp tô sáng; cả hai đều nhận `math` để tải lười KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Một emoji từ bộ có sẵn mà không cần tải tập dữ liệu của trình chọn (đường dẫn con độc lập `@omnitron-dev/prism/components/emoji`; trạng thái lỗi Twemoji SVG được cô lập theo từng ký tự `native`) |
| `FlagIcon` | `{ code, … }` | Quốc kỳ, như được dùng bởi `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` tự chuyển sang biểu tượng dự phòng khi nguồn ảnh lỗi |

### Phản hồi và lớp phủ {#feedback-and-overlays}

| Component | Chữ ký (Signature) | Mô tả |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Cảnh báo nằm trong luồng nội dung thay vì ở cạnh trang. Đối với lỗi biểu mẫu, xem quy tắc trong [Biểu mẫu](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar không cần provider — dành cho bề mặt không có `<PrismProvider>` phía trên |
| `CustomPopover` | `{ … }` | Popover mà `usePopover()` được xây dựng cho |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Các ảnh đại diện xếp chồng kèm số đếm phần tràn |

### Biểu đồ {#charts}

| Component | Chữ ký (Signature) | Mô tả |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Các hàng chú giải, có thể dùng tách biệt khỏi biểu đồ |
| `ChartLoading` | `{ sx, className, type }` | Skeleton có hình dạng biểu đồ |

### Thành phần nội bộ của điều hướng {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` và `NavSectionMini`
là API điều hướng và đã được tài liệu hóa ở trên. Các thành phần cấu thành nên chúng
— `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — được
xuất để dự án có thể xây dựng dạng điều hướng mà bốn mẫu đặt sẵn không
đáp ứng được. Chỉ dùng đến chúng trong trường hợp đó; các mẫu đặt sẵn đã tích hợp sẵn hành vi
khả năng truy cập.

### Ở nơi khác {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` và `MapCoverageLayer` có trang riêng:
[Bản đồ](./maps.md). Các ô nhập `Field.*` nằm trong [Biểu mẫu](./forms.md).

## Tài liệu nghiên cứu {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

`@omnitron-dev/prism/components/research` bổ sung luồng xử lý giữ nguyên mã nguồn từ Markdown → tài liệu định kiểu → React (đồng thời export component độc lập `ResearchDiagram` hỗ trợ `embeddedMedia?: 'inline' | 'text'` để chấp nhận các lưu đồ chỉ chứa văn bản nghiêm ngặt trước khi tải Mermaid, trong khi vẫn giữ các engine không phải Mermaid dưới dạng khối mã nguồn). Import `@omnitron-dev/prism/components/research/styles.css` một lần duy nhất. Module này hỗ trợ GFM, neo tiêu đề Unicode ổn định, khối chú thích (admonition), tab, KaTeX và sơ đồ Mermaid chế độ nghiêm ngặt. `parseResearchMarkdown(source, documentId)` trả về cây tài liệu, dàn ý tiêu đề và thông tin chẩn đoán; các thuộc tính node vẫn giữ nguyên vị trí trong mã nguồn.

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

Sử dụng `$...$` / `$$...$$` cho công thức toán học, khối mã `mermaid` cho sơ đồ và khối mã `prism` chứa `{"type":"quantity","version":1,"props":{"value":3}}` cho widget đã đăng ký. `:::note`, `:::warning` và `:::tabs` cùng các `:::tab{label="..."}` lồng bên trong sử dụng cú pháp chỉ thị (directive). Các widget tùy chỉnh là những React component thông thường thuộc quyền sở hữu của ứng dụng chủ (host), có kiểm tra hợp lệ prop theo phiên bản một cách tường minh. Mã nguồn Markdown không thể import JavaScript, đăng ký component hay cấp quyền truy cập. Các registry thuộc về từng tài liệu riêng lẻ, không thuộc trạng thái toàn tiến trình. `TipTapRenderer` cũng cung cấp `nodeRenderers` và `inheritRegisteredNodes`; các đăng ký toàn cục hiện có vẫn được hỗ trợ mặc định, trong khi `ResearchDocument` tắt tính năng kế thừa này.

HTML thô và các cấu trúc không được hỗ trợ vẫn ở trạng thái vô hiệu hóa kèm theo thông tin chẩn đoán mã nguồn. Các engine sơ đồ không được hỗ trợ sẽ giữ nguyên mã nguồn; Pintora không được diễn giải như Mermaid. TeX chạy với chế độ trust bị tắt cùng các giới hạn về mở rộng macro và kích thước. Mã nguồn Mermaid không thể thay đổi cấu hình của bộ kết xuất; SVG sau khi kết xuất được làm sạch (sanitize) và hiển thị dưới dạng hình ảnh SVG cô lập, giữ nguyên các kiểu bố cục mà không chèn CSS do tài liệu kiểm soát vào trang. Các phần tử tương tác và liên kết bị loại bỏ; ranh giới hình ảnh của trình duyệt vô hiệu hóa script và tài nguyên bên ngoài. Các thay đổi về giao diện (theme) được thực thi tuần tự. Sơ đồ được căn giữa tối đa theo chiều rộng tự nhiên và thu nhỏ xuống 75% trên màn hình hẹp trước khi cuộn ngang; các bộ kết xuất tùy chỉnh có thể tái sử dụng `diagramMediaStyle(viewBox, fit)` và `useDiagramFontRevision(fontFamily)` từ `@omnitron-dev/prism/components/doc-layout`. Truyền `sourceProfile="docusaurus"` khi kết xuất nội dung có sử dụng neo tiêu đề tường minh `{#id}`, liên kết phân mảnh có namespace và các callout theo kiểu Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, callout lồng nhau với dấu hai chấm bổ sung, thẻ mở không khớp được giữ nguyên theo nghĩa đen, khối rào nguyên vẹn bên trong code/toán học/HTML thô, và callout nằm ngay sau một chú thích HTML hoàn chỉnh hoặc thẻ `<div>` có cặp đơn giản). Để kết xuất thông điệp không đáng tin cậy hoặc riêng tư, `Markdown` từ `@omnitron-dev/prism/components/content-renderer` và `MarkdownView` từ `@omnitron-dev/prism/components/markdown-view` hỗ trợ `embeddedMedia="text"` để hiển thị mô tả hình ảnh trong khi vẫn giữ các liên kết thông thường có thể nhấp được. Các giới hạn về mã nguồn/AST/khối/cạnh chỉ giới hạn đầu vào được chấp nhận, **không giới hạn thời gian thực thi**: Mermaid chạy trên luồng chính (main thread) của trình duyệt. Các widget do ứng dụng chủ sở hữu phải tự tuân thủ các chính sách về khả năng truy cập, tài nguyên, mạng và quyền hạn của ứng dụng chủ. Bộ kết xuất này chỉ đảm nhận phần trình bày, không thực hiện kiểm tra chứng minh hay xử lý ngữ nghĩa chứng minh đặc thù theo miền. Ứng dụng chủ quản lý danh tính phiên bản bất biến, xác minh digest, phân quyền và xuất bản. Các khối không xác định hoặc bị lỗi sẽ giữ nguyên mã nguồn thay vì giả mạo như đã xác minh thành công.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Trình soạn thảo khoa học hướng khối sử dụng Tiptap/ProseMirror và cùng hợp đồng Markdown, toán học, sơ đồ và widget như `ResearchDocument`.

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

`initialSource` có chủ đích chỉ dùng làm giá trị khởi tạo ban đầu, không phải là chuỗi được kiểm soát (controlled string) sau mỗi lần gõ phím. Hãy thay thế React `key` khi tải một phiên bản khác hoặc khi hòa giải xung đột một cách tường minh. `onChange` nhận một `ResearchSnapshot` bất biến đồng bộ (`format`, `blocks`, `getSource()`); thao tác lưu không cần chờ cập nhật debounce. Hãy lưu trữ Markdown trả về, không lưu JSON nội bộ của ProseMirror. Ứng dụng chủ quản lý các phiên bản, phân quyền, yêu cầu lưu, xung đột và cộng tác.

| Prop | Mục đích |
| ---- | -------- |
| `initialSource` | Markdown ban đầu. Mã nguồn gốc được giữ nguyên đối với các khối không thay đổi. |
| `onChange` | Snapshot của transaction; giữ snapshot mới nhất trong một ref để tránh kết xuất lại toàn bộ ứng dụng. |
| `ref` | `getSnapshot()` và `focus()`. |
| `readOnly` | Khóa cả các nút điều khiển lẫn bề mặt có thể chỉnh sửa. |
| `maxSourceLength` | Giới hạn độ dài mã nguồn tính theo đơn vị mã UTF-16, bị chặn trên bởi giới hạn toàn cục của trình phân tích cú pháp research. |
| `labels`, `previewLabels` | Các nhãn điều khiển trình soạn thảo và nhãn xem trước khoa học dùng chung. |
| `widgets` | Registry `ResearchWidgets` tường minh và có phạm vi riêng. |
| `insertions` | Các mẫu khối `{ id, label, source, keywords? }` bổ sung do ứng dụng chủ cung cấp. |
| `blockControls` | Hiển thị một thanh điều khiển khối theo ngữ cảnh (mặc định `true`). Các phím tắt vẫn hoạt động khi bị ẩn. |
| `className`, `sx` | Tùy chỉnh giao diện tương thích với theme. |

Gõ `/` trong một đoạn văn trống để mở bảng chèn khối. Tiêu đề, danh sách, danh sách tác vụ, mã nguồn, công thức nội dòng và bảng GFM thuần túy đều có cấu trúc chỉnh sửa được. Công thức dạng khối, sơ đồ, widget đã đăng ký và cú pháp không được hỗ trợ sẽ bảo toàn mã nguồn dưới dạng khối nguyên tử kèm bản xem trước khoa học và hộp thoại mã nguồn. Thanh điều khiển ngữ cảnh cung cấp thao tác chèn và menu khối tại khối đang được di chuột qua hoặc đang chọn. Kéo tay nắm để sắp xếp lại thứ tự; sử dụng menu trên thiết bị cảm ứng. Phím tắt Ctrl/Command + Alt + Up/Down di chuyển khối hiện tại mà không cần con trỏ chuột. Cả ba cách thức đều dùng chung các transaction ProseMirror dựa trên danh tính, từ chối các danh tính đã cũ và giữ nguyên con trỏ bên trong đoạn văn được di chuyển. Mỗi thao tác khối rời rạc là một bước hoàn tác (undo) độc lập, tách biệt với thao tác gõ liền kề. Các nhãn `blockMenu` và `dragBlock` có thể bản địa hóa. Chỉ có một thanh điều khiển duy nhất được gắn cho tài liệu; nội dung khoa học không bị sao chép sang một cây DOM chỉnh sửa thứ hai. Các chỉnh sửa toàn bộ tài liệu và chỉnh sửa mã nguồn khối là những thao tác tường minh. Chuyển sang `readOnly` sẽ đóng các hộp thoại chỉnh sửa đang mở và khóa các lệnh transaction. Các ô bảng gộp (span) không được hỗ trợ và các thao tác vượt quá ngân sách sẽ bị từ chối chứ không bị làm phẳng hoặc cắt xén âm thầm; nếu bộ lọc ProseMirror từ chối một transaction chỉnh sửa tài liệu, mã nguồn khối hoặc liên kết, trình soạn thảo sẽ phát sinh `source_rejected` và giữ hộp thoại mở cùng nguyên vẹn dữ liệu người dùng đã nhập.

Các khối không bị chạm tới vẫn giữ nguyên ký tự xuống dòng và cú pháp gốc. Các khối được hỗ trợ sau khi chỉnh sửa sẽ được tuần tự hóa kèm escape theo quy tắc Markdown. Đây **không** phải là cam kết bảo toàn chính xác từng byte sau mỗi lần chỉnh sửa: việc truyền qua clipboard HTML có thể chuẩn hóa lại Markdown thông thường. Các phần tử công thức nguyên tử, mã nguồn khoa học dạng hộp đen và định dạng được hỗ trợ vẫn được giữ lại. Liên kết dạng tham chiếu, bảng căn lề và các cấu trúc không xác định vẫn giữ nguyên làm khối mã nguồn thay vì bị xấp xỉ hóa gây mất dữ liệu. ID khối trong phiên làm việc không phải là ID xuất bản hay trích dẫn ổn định; hãy lưu giữ danh tính phiên bản bất biến và bộ định vị nguồn trong mô hình dữ liệu của ứng dụng.

Các bản xem trước khoa học được kích hoạt khi nằm gần khung nhìn (viewport). React không kết xuất lại tài liệu cha cho mỗi transaction; kết quả tuần tự hóa của các khối không đổi được lưu đệm theo từng node ProseMirror bất biến. Quá trình tuần tự hóa và kiểm tra hợp lệ cấu trúc vẫn có chi phí tỷ lệ thuận với kích thước tài liệu, và các node view của React cũng có chi phí riêng. Hãy đo lường độ trễ nhập liệu của trình duyệt tách biệt với quá trình phân tích cú pháp hoặc tuần tự hóa; không có đảm bảo nào về thời gian chỉnh sửa hằng số hay hỗ trợ kích thước tài liệu tùy ý.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

Một bề mặt React Flow có thể cấu hình dành cho các quan hệ tri thức định kiểu. Mô hình dữ liệu độc lập với tọa độ node của React Flow. Một quan hệ là một node hạng nhất (first-class) với các lần xuất hiện đầu vào và đầu ra có thứ tự và có tên; nó không bị làm phẳng thành các cạnh ghép cặp không liên quan với nhau.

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

Component không chứng thực tính đúng đắn của quan hệ. Ứng dụng chủ quyết định liệu nó đại diện cho trích dẫn, giả thuyết, suy dẫn hay một quan hệ khác. Các thực thể tham gia lặp lại ở các vai trò khác nhau vẫn được bảo toàn, và chu trình (cycle) được cho phép. Kiểm tra đầu vào sẽ từ chối các danh tính trùng lặp và tham chiếu treo (dangling reference). ID thực thể và ID quan hệ có các namespace độc lập với nhau.

| Prop | Mục đích |
| ---- | -------- |
| `data` | `KnowledgeGraphData` chứa các thực thể và quan hệ. |
| `visibleBudget` | Số lượng tối đa thực thể + node quan hệ hiển thị; mặc định 300. |
| `labels` | Các nhãn điều khiển, hướng dẫn và thông tin chẩn đoán đã được bản địa hóa. |
| `onSelect` | Sự kiện chọn thực thể hoặc quan hệ, bao gồm cả bỏ chọn. |
| `layout` | Tọa độ do ứng dụng chủ cung cấp cho một `KnowledgeProjection`. |
| `onLayoutChange` | Tọa độ trực quan sau khi kéo thả; không phải là biến đổi ngữ nghĩa đồ thị. |
| `renderDetails` | Trình kiểm tra của ứng dụng chủ cho đối tượng đang chọn. |
| `height` | Chiều cao bản đồ, mặc định 560px. |
| `edgeLabelGap` | Khoảng cách tối thiểu trong không gian canvas giữa nhãn vai trò đã đo và các node; mặc định 8. |
| `edgeLabelMaxWidth` | Chiều rộng tối đa của nhãn trước khi xuống dòng, tính theo đơn vị canvas; mặc định 240. |
| `className`, `sx` | Tích hợp styling và theme. |

Chỉ mục có thể tìm kiếm và bản đồ dùng chung trạng thái chọn. Nút điều khiển mở rộng sẽ mở một không gian làm việc toàn màn hình hỗ trợ trợ năng, trong đó hộp thoại lấy tên trợ năng từ tiêu đề đồ thị đang hiển thị (`aria-labelledby`) đồng thời giữ nguyên vùng chọn và bố cục; nhấn Escape hoặc Thu gọn sẽ đóng hộp thoại và khôi phục tiêu điểm bàn phím về nút mở rộng (`labels.title`, `labels.expand` và `labels.collapse` dùng để bản địa hóa các nút điều khiển này). Các điều khiển chỉ mục hỗ trợ bàn phím và chế độ xem danh sách cung cấp giải pháp thay thế cho việc điều hướng không gian. Một vùng lân cận có giới hạn chỉ chấp nhận một quan hệ khi đi kèm đầy đủ tất cả các điểm đầu cuối của nó. Giao diện người dùng báo cáo tường minh các quan hệ bị lược bỏ. Một đồ thị lớn bắt đầu bằng một chỉ mục để người dùng chọn một vùng lân cận; việc thiếu một cạnh trên khung nhìn đó không đồng nghĩa với việc không tồn tại quan hệ. Chỉ truyền dữ liệu đã được cấp quyền: ngân sách trình bày này không phải là cơ chế kiểm soát truy cập, giới hạn lưu trữ hay giải pháp thay thế cho phân trang phía máy chủ. Lưới mặc định là một bố cục khởi đầu tất định, không phải thứ tự nhân quả. Sử dụng `entityNodeId` và `relationNodeId` khi cung cấp tọa độ.

Các nhãn vai trò dùng chung một lớp sắp đặt vị trí đã được đo đạc. Mọi lần xuất hiện theo thứ tự đều giữ nguyên toàn bộ văn bản và danh tính của nó, bao gồm cả các thành phần tham gia lặp lại. Prism đo hộp nhãn được kết xuất, ngắt dòng các vai trò dài và đặt các hộp tránh xa các nhãn và node khác. Các nhãn bị dịch chuyển sẽ có một đường dẫn nét đứt nối tới trung điểm đường dẫn của chính nó. Vị trí đặt nhãn mang tính tất định theo hình học đã đo; nó không khẳng định bố cục tối thiểu toàn cục hay mã hóa mức độ ưu tiên ngữ nghĩa thông qua vị trí.

Component tính toán lại vị trí đặt nhãn khi đường dẫn, văn bản, phông chữ hoặc kích thước node thay đổi. Thao tác kéo (pan) và thu phóng (zoom) biến đổi trên cùng một hình học không gian tổng thể. Điều khiển vừa khung hình (fit) bao gồm cả các nhãn nằm ngoài biên của node; các chỉnh sửa tiếp theo vẫn giữ nguyên khung nhìn của người dùng. Tất cả các cạnh được chấp nhận vẫn được gắn (mount) để kỹ thuật cắt tỉa khung nhìn (viewport culling) không thể âm thầm loại bỏ các vai trò hoặc làm thay đổi vị trí của chúng. `visibleBudget` vẫn giới hạn phép chiếu liên thuộc được chấp nhận. Chọn một đường nối để kiểm tra quan hệ và danh sách cổng có thứ tự đầy đủ của nó; chỉ mục có thể tìm kiếm vẫn đóng vai trò phương án thay thế bằng bàn phím. Sử dụng `useKnowledgeNavigation` từ `@omnitron-dev/prism/components/knowledge-graph` để quản lý điều hướng vùng lân cận lồng nhau (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) mà vẫn bảo toàn tiêu điểm.

### Lựa chọn engine và phạm vi {#engine-choices-and-scope}

Trình soạn thảo khoa học mở rộng stack Tiptap/ProseMirror hiện có, tránh tạo ra một mô hình tài liệu thứ hai không tương thích. BlockNote cung cấp trải nghiệm khối dựng sẵn trên ProseMirror; Lexical cung cấp một hệ thống trạng thái trình soạn thảo và plugin khác; Slate/Plate, Milkdown, Editor.js và Quill đưa ra các hợp đồng tích hợp khác nhau. Không lựa chọn nào tự động nhanh hơn cho khối lượng công việc này. Hướng đi được chọn giữ thiết kế MUI do ứng dụng chủ sở hữu của Prism, khả năng bảo toàn Markdown và kết xuất khoa học dưới cùng một hợp đồng. [Hướng dẫn hiệu năng](https://tiptap.dev/docs/guides/performance) của Tiptap là cơ sở cho việc đăng ký giao dịch và kết xuất React cô lập.

React Flow được sử dụng cho các biểu đồ quan hệ tương tác có thể kiểm tra. [Hướng dẫn hiệu năng](https://reactflow.dev/learn/advanced-use/performance) của thư viện này định hướng cho các component nút ổn định, các phép chiếu được ghi nhớ (memoized) và các khung nhìn có giới hạn. Các trình kết xuất Canvas hoặc WebGL như Cytoscape hoặc Sigma vẫn là những lựa chọn khả thi ở cấp ứng dụng chủ cho các chế độ xem tổng quan tổng hợp sau khi đo đạc quy mô thực tế. Component hiện tại không phải là một canvas hàng triệu nút không giới hạn hay một engine suy luận ngữ nghĩa. Cả hai component đều hỗ trợ nhãn, dữ liệu, chính sách và sổ đăng ký mở rộng do ứng dụng sở hữu; không component nào yêu cầu một backend miền cụ thể.

Trình soạn thảo nghiên cứu của Prism là một giao diện được triển khai độc lập trên lõi mở Tiptap/ProseMirror. Nó không bao gồm mẫu Tiptap Notion trả phí. Kiểu tương tác theo khối không phải là một định dạng lưu trữ hay một mô hình chứng minh. Cộng tác thời gian thực, định danh khối bền vững, bản nháp ngoại tuyến, các lệnh ngữ nghĩa đặc thù theo miền và kiểm tra chứng minh đều yêu cầu các giao thức tường minh từ ứng dụng chủ và không được suy ra mặc nhiên từ các điều khiển khối. Bộ kiểm thử chấp nhận trên trình duyệt bao phủ thao tác kéo thực tế, di chuyển bằng bàn phím, bố cục tối hẹp, khả năng truy cập và ảnh chụp nguồn đã tuần tự hóa chính xác. Một mẫu gõ 2000 khối riêng biệt ghi lại thời gian từ beforeinput đến animation-frame; đây là các phép đo chẩn đoán cục bộ, không phải chỉ số INP thực địa hay tuyên bố là trình soạn thảo nhanh nhất.

### Các component được xuất bổ sung {#additional-exported-components}

| Component / helper | Điểm nhập | Mục đích |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Bộ chọn emoji có thể tìm kiếm (tập dữ liệu ~80 kB gz; nhập qua subpath riêng để giới hạn phạm vi theo route) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Trình kết xuất ký tự emoji đơn lẻ không kèm danh mục tìm kiếm của bộ chọn |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Trình kết xuất Markdown + HTML đã làm sạch không kèm ngữ pháp tô sáng cú pháp (hỗ trợ `math` cho KaTeX tải lười) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Ảnh theo tỷ lệ khung hình và các nút hành động avatar/banner có khả năng truy cập (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Các trường biểu mẫu tải tệp cô lập không kèm bộ chọn ngày/giờ hay gói trình soạn thảo |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Kiểu bottom-sheet trên thiết bị di động có thể tái sử dụng bên dưới `sm` cho `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Helper kiểu chip tùy chọn để ngắt dòng các nhãn dài không có khoảng trắng trong khi giữ nguyên kích thước biểu tượng/nút xóa |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Khối sơ đồ Mermaid độc lập với danh sách cho phép lưu đồ văn bản `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Bố cục nhãn bản đồ không chồng lấn theo thứ tự ưu tiên xung quanh các điều khiển MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Hiển thị TipTap có cấu trúc chỉ đọc không kèm các phụ thuộc trình soạn thảo |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Bảng so sánh số liệu dùng chung dải giá trị có khả năng truy cập với các hình dạng SVG phân biệt |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Thanh phân trang theo con trỏ mờ đục có khả năng truy cập (`first`, `previous`, `next`, `pending`, `labels`, `status`) với bảo toàn tiêu điểm |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Các helper định dạng số thập phân chính xác và lượng coin độc lập với máy chủ (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Factory trình theo dõi cập nhật độc lập với máy chủ không cần React hay MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Dải mục ngang bắt dính cuộn CSS với `itemWidth` thích ứng và các mũi tên cuộn nhận biết di chuột |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip trạng thái đếm ngược nhận biết ngôn ngữ vùng chuyển đổi qua `later` → `soon` → `urgent` → `overdue` kèm tooltip `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Vị trí hiển thị có thể thu gọn `tile`/`banner`/`compact` với trạng thái tải bảo toàn bố cục |
| `useAccordion` | `@omnitron-dev/prism/components` | Helper trạng thái accordion có kiểm soát/không kiểm soát |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Trình kích hoạt ranh giới lỗi mệnh lệnh và các helper phân tích stack frame |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin spoiler Markdown và các helper chuyển đổi HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Các thành phần nguyên thủy thanh công cụ TipTap có thể tùy chỉnh và các phần mở rộng |

## Nhập component tùy chọn {#opt-in-component-imports}

Console nhập các component của mình thông qua các điểm nhập gói chuyên biệt. Mỗi điểm nhập đều có cả JavaScript và tệp khai báo kiểu trong bản dựng được phát hành, nhờ đó các ứng dụng có thể sử dụng điều hướng, phản hồi và bảng dữ liệu mà không cần tải bản đồ hay trình soạn thảo văn bản đa định dạng.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Các nhóm component sau có thể được nhập độc lập:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (cùng các subpath stylesheet `*/styles.css` chuyên biệt cho `content-renderer`, `knowledge-graph`, `map`, `research` và `research-editor`).

Sử dụng `@omnitron-dev/prism/core` (hoặc `@omnitron-dev/prism/core/ltr` cho các ứng dụng LTR cố định không dùng `stylis-plugin-rtl`) cho `PrismProvider` và các hook cốt lõi của nó, `@omnitron-dev/prism/ui` cho các thành phần nguyên thủy MUI v9 gọn nhẹ và `PrismDatePicker`, `@omnitron-dev/prism/layouts` cho việc kết hợp bố cục, `@omnitron-dev/prism/state` cho các store, `@omnitron-dev/prism/netron` cho RPC và auth guard, và các điểm nhập độc lập với máy chủ `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` khi cần tránh các phụ thuộc UI phía client. Barrel gốc vẫn giữ tính tương thích, nhưng việc nhập tùy chọn giúp bên sử dụng kiểm soát chặt chẽ hơn đồ thị phụ thuộc của mình.

## Xem thêm {#see-also}

- [Khối](./blocks.md) — các tổ hợp toàn trang được xây dựng từ các component
- [Bố cục](./layouts.md) — các component khung vỏ
- [Biểu mẫu](./forms.md) — `<Field>` + các biểu mẫu định hướng theo schema
- [Danh mục hook](./hooks-catalog.md) — toàn bộ 55 React hook
- [Chủ đề](./theme.md) — màu sắc, kiểu chữ, chế độ tối
