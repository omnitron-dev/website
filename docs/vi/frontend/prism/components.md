---
sidebar_position: 2
id: "vi/frontend/prism/components"
slug: "/vi/docs/frontend/prism/components"
title: "Danh mục thành phần"
description: "Tài liệu tham khảo theo từng thành phần cho các widget trong Prism."
locale: "vi"
canonicalId: "frontend/prism/components"
canonicalSha256: "978d64acbedfcd66"
---

# Danh mục thành phần {#components-catalog}

Chọn một tác vụ, thử ví dụ và mở **Mã nguồn** để kiểm tra mã TypeScript.
Tài liệu tham khảo vẫn khả dụng ngay cả khi tắt JavaScript.

| Tác vụ | Đi tới |
| --- | --- |
| Giải thích lỗi hoặc hiển thị tiến trình | [Trạng thái và phản hồi](#status--feedback) |
| Đề xuất tải lại mà không làm mất bản nháp | [Thông báo cập nhật](#update-notices) |
| Trình bày bản ghi | [Hiển thị dữ liệu](#data-display) |
| Di chuyển giữa các màn hình | [Điều hướng](#navigation) |
| Thu thập dữ liệu đầu vào | [Biểu mẫu](#input--form) |
| Sắp xếp trang | [Tiện ích bố cục](#layout--utility) hoặc [bố cục trang](./layouts.md) |
| Lắp ghép không gian làm việc tài liệu | [Bố cục tài liệu](#doclayout) hoặc [không gian làm việc nghiên cứu](./research.md) |

Sử dụng [các khối dựng sẵn](./blocks.md) cho toàn bộ phần màn hình hoàn chỉnh.
Kiểm tra [lệnh import](#per-component-subpaths) và [hành vi bàn phím](#accessibility--across-the-catalog)
trước khi tích hợp một thành phần.

## Trạng thái & phản hồi {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Mẫu này bắt đầu ở trạng thái hợp lệ. Chọn **Show validation error** để kiểm tra
`FormAlert`; thông báo lỗi này thuộc về ví dụ hiện tại.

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
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Độ đậm nhạt trực quan |
| `icon` | `ReactNode \| false` | (tự suy ra) | Ghi đè (hoặc `false` để ẩn) |
| `closable` | `boolean` | `false` | Hiển thị nút đóng |

**`<FormAlert>`** là bề mặt chuẩn cho các lỗi biểu mẫu **nội tuyến**
— toast/snackbar được dành riêng cho các sự kiện nền thoáng qua. Thành phần này mặc định dùng `severity="error"`; hãy truyền thông báo qua
**children** (không có prop `error`). Kết hợp cùng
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

Giữ trình soạn thảo được gắn (mounted) khi có bản dựng mới. Tạo một bộ giám sát cho mỗi
ứng dụng và kết xuất thông báo của nó phía trên router. Trình đọc thuộc về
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

Trình đọc ở trên chỉ so sánh ID bản dựng. Đối với việc bảo trì, hãy sử dụng một
endpoint trạng thái đáng tin cậy cho phép hoặc kết thúc trạng thái tạm giữ một cách tường minh. Hãy quyết định cách
hiển thị từng trạng thái trước khi bật phản hồi chặn.

| Snapshot | Nội dung người dùng thấy | Thời điểm thay đổi |
| --- | --- | --- |
| `current` | Không có thông báo | Cũng là snapshot máy chủ ban đầu, trước lần đọc đầu tiên. |
| `scheduled` | Thông báo không chặn | `checkAt` tùy chọn (tính bằng mili-giây epoch) yêu cầu thực hiện một lần đọc khác. Khi chạm mốc thời gian này cũng không thể tự bắt đầu trạng thái tạm giữ. |
| `holding` | Một modal với `title` bắt buộc | Trạng thái đã được xác minh hoặc `updates.hold(data)` sau khi từ chối bảo trì được xác thực. |
| `unconfirmed` | Thông báo chặn vẫn mở | Lần đọc thất bại hoặc mất kết nối trong lúc đang tạm giữ. Cung cấp `updates.refresh()`. |
| `available` / `load-error` | Thông báo không chặn kèm hành động do bạn cung cấp | Bản dựng khác biệt hoặc lỗi preload của Vite. Riêng lỗi tài nguyên không đủ để chứng minh có bản cập nhật. |

`useUpdateMonitor` khởi động và giải phóng observer cùng vòng đời thành phần của nó.
Chu kỳ mặc định là 60 giây ở trạng thái bình thường và 5 giây khi bị chặn.
Các lần đọc hết thời gian chờ sau 5 giây. Tab bị ẩn hoặc ngoại tuyến sẽ dừng polling và
kiểm tra lại khi quay trở lại. Một lần đọc thất bại đơn lẻ không thể xóa trạng thái tạm giữ. Hãy giữ
biểu mẫu được gắn phía sau modal. Phím Escape và thao tác nhấp vào backdrop không thể đóng
modal này. Bộ giám sát không bao giờ tự tải lại tab hay tự thử lại thao tác của người dùng.
Xem cách [Console xử lý một route thất bại](../../omnitron/console.md#publishing-console-updates).

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="vi" />

Các thông báo toàn cục thoáng qua. Được gắn một lần bởi `<PrismProvider>`;
kích hoạt từ bất kỳ đâu:

```tsx
import { useSnackbar } from '@omnitron-dev/prism';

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
`info` / `close`. Số lượng xếp chồng tối đa được cấu hình ở cấp
provider (`maxSnackbars`).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="vi" />

`<ConfirmDialog>` là một thành phần có kiểm soát (controlled) — truyền lần lượt `open` /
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

`onConfirm` có thể là hàm bất đồng bộ — truyền `loading` để hiển thị vòng xoay chờ
trong khi chờ xử lý. Một preset `<DeleteDialog>` cũng được xuất sẵn.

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

Tooltip chuẩn của MUI được tích hợp theme Prism. Hãy bọc một
phần tử con duy nhất (không dùng fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="vi" />

Thanh tải toàn khung nhìn — cách dùng phổ biến là làm Suspense fallback:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Truyền `portal` để kết xuất qua portal, hoặc ghi đè
chỉ báo tiến trình thông qua `slots.progress` / `slotProps.progress`.
`SplashScreen` (toàn màn hình gắn thương hiệu) và `Spinner` (nội tuyến)
cũng được xuất sẵn.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="vi" />

Placeholder có hiệu ứng động trong khi dữ liệu đang tải.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` bọc Skeleton của MUI (`variant`: `text` /
`circular` / `rectangular`). Đối với các placeholder phức hợp, hãy sử dụng
các thành phần chuyên dụng `<CardSkeleton>` và `<TableSkeleton>` được xuất sẵn.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="vi" />

Thẻ trạng thái trống thân thiện. Sử dụng trên mọi danh sách có thể bị rỗng.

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

Cả `illustration` và `icon` đều nhận một `ReactNode` (không có
hình minh họa đặt tên sẵn nào tích hợp bên trong). `icon` được kết xuất trong một
vỏ bọc tròn có màu; `illustration` được kết xuất nguyên trạng.
`SearchEmptyContent` và `LoadingEmptyContent` là các biến thể
cấu hình sẵn.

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

Bắt các lỗi kết xuất đồng bộ. Không bắt các lỗi bất đồng bộ / trình xử lý
sự kiện — các lỗi đó đi qua trình xử lý lỗi toàn cục của window.
Bỏ qua `fallback` để sử dụng màn hình lỗi tích hợp sẵn (có kèm chi tiết
ngăn xếp ở chế độ dev).

Đặt một boundary theo route xung quanh outlet và giữ các trình soạn thảo bền vững
nằm ngoài nó. Nếu một giá trị `resetKeys` mới gây ra lỗi, boundary sẽ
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

Các biến thể tuyến tính và hình tròn; ở chế độ xác định (determinate) và không xác định (indeterminate).
(Không có một thành phần `<Progress>` duy nhất nào được xuất — hãy chọn
thành phần cụ thể.)

`CountdownRing` đếm ngược tới một **mốc thời hạn** (`Date` hoặc chuỗi
ISO), chứ không đếm theo một khoảng thời lượng: nó hoạt động bền bỉ qua lần gắn lại (remount) và khi
tab chạy nền, cả hai tình huống mà bộ đếm thời lượng thường tính sai.
`totalMs` chỉ là mẫu số cho phần được tô đầy — bỏ qua
nó thì vòng tròn sẽ bắt đầu ở trạng thái đầy. Nó chuyển sang `warningColor` khi xuống dưới
`warningThresholdMs` và sang `expiredColor` khi quá thời hạn.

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
`change` (tỷ lệ phần trăm, hiển thị kèm hướng thay đổi), `icon`,
`color`, `subtitle` và `loading`. Component này mở rộng từ
`Omit<CardProps, 'children'>`, vì vậy `title` là một prop hợp lệ —
được kế thừa từ `Card` — nhưng đó là *tiêu đề của card*, không phải
số liệu thống kê. Một ô được truyền `title` và `total` sẽ hiển thị phần
tiêu đề với một vùng thống kê trống bên dưới, đó là lý do tại sao cặp
prop sai này thoạt nhìn không có vẻ bị lỗi.

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Độ nổi trực quan |
| `title` | `ReactNode` | — | Tiêu đề phần đầu card |
| `subheader` | `ReactNode` | — | Tiêu đề phụ phần đầu card |
| `headerAction` | `ReactNode` | — | Vị trí hành động ở góc trên bên phải phần đầu |
| `actions` | `ReactNode` | — | Hàng các nút hành động ở chân card |
| `disablePadding` | `boolean` | `false` | Bỏ khoảng đệm nội dung |

`Card` kế thừa `Card` của MUI, do đó các prop của MUI (`onClick`, `elevation`,
`sx`, …) đều được truyền thẳng xuống. `CardSection` và `StatCard` cũng
được export kèm theo. Các card thường được sắp xếp bên trong `<Grid>` —
bản thân `<Card>` không xử lý bố cục.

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
| `src` | `string` | — | URL hình ảnh; dùng chữ cái viết tắt làm fallback nếu lỗi/trống |
| `name` | `string` | — | Dùng để tạo chữ cái viết tắt + văn bản `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Chấm chỉ báo trạng thái |
| `badge` | `ReactNode` | — | Huy hiệu ở góc (ví dụ: bộ đếm) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Cơ chế fallback có tính **xác định (deterministic)** — cùng một tên luôn tạo ra
cùng một màu sắc và bộ chữ cái viết tắt, giúp người dùng vẫn dễ dàng được nhận
diện trực quan ngay cả khi không có ảnh đại diện.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="vi" />

`<Badge>` bọc lại MUI Badge (sử dụng `badgeContent` / `variant="dot"`).
Để hiển thị lớp phủ bộ đếm, helper `<CountBadge>` (với `count` /
`max`) sẽ tiện dụng hơn; `<StatusDot>` hiển thị một chấm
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

`max` giới hạn giá trị hiển thị kèm hậu tố `+` (`99+`);
`variant="dot"` hiển thị một chấm màu không kèm chữ số.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="vi" />

Component bảng cấp thấp. Với phần lớn các bảng trong ứng dụng, nên ưu tiên dùng
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) hoặc
`<AdminDataTable>` (được re-export từ `components/admin-filters`)
vì chúng bổ sung sẵn tính năng lọc, sắp xếp, phân trang và hành động trên từng hàng.

`<Table>` hoạt động dựa trên cấu hình — chỉ cần truyền `columns` + `data` (không phải
kiểu kết hợp `<TableRow>` / `<TableCell>` như MUI):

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

Từ Prism 0.4.13, hãy đặt `rowHeader: true` trên cột định danh mỗi bản ghi. Các ô của cột đó sẽ trở thành tiêu đề hàng gốc (native row header), giúp trình đọc màn hình có thể xác định được bản ghi khi đang đọc giá trị đo lường ở một cột khác.
Component này cũng hỗ trợ các prop `selectable`, `sortable`, `paginated`
và `loading` (xem `TableProps`). Cả `Table` và `AdminDataTable` đều sử dụng
`TableViewport` có giới hạn kích thước, có thể focus bằng bàn phím với `scrollLabel` hỗ trợ bản địa hóa.
Phần phân trang nằm ngoài vùng cuộn và tự thích ứng với chiều rộng của container;
`maxHeight` giới hạn chiều cao phần hiển thị hàng. Các ô tiêu đề cố định (sticky header) sử dụng bề mặt nền đục của theme.
Các hàng có `onRowClick` chấp nhận phím Enter và Space khi chính hàng đó đang được focus;
các sự kiện bàn phím từ những điều khiển lồng bên trong vẫn giữ nguyên hành vi ban đầu.

Sử dụng `TableColumn.minWidth` hoặc `sx` của bảng để đảm bảo các cột dễ đọc.
`AdminDataTable` nhận `minWidth` cho toàn bảng và `ColumnDef.minWidth` cho
từng cột riêng lẻ. Đối với bảng MUI tự kết hợp, hãy tái sử dụng trực tiếp cùng một viewport đó:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Hãy đặt phần phân trang bên ngoài `TableViewport`. Component này chỉ cung cấp vùng cuộn,
chứ không quản lý dữ liệu hàng, sắp xếp hay một cơ chế phân trang thứ hai.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="vi" />

Lớp bọc ApexCharts với các cấu hình mặc định nhận biết theme.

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

`useChart` hợp nhất các tùy chỉnh ghi đè của bạn vào cấu hình mặc định theo theme của Prism
(màu sắc, đường lưới, tooltip, phông chữ). Luôn đi qua hook này
thay vì truyền trực tiếp tùy chọn ApexCharts thô — để giữ cho giao diện
đồng nhất.

Entry point độc lập `components/chart` giúp tách biểu đồ ra khỏi file barrel
component chính của ứng dụng. Thư viện vẽ biểu đồ được tải lười (lazy-load). Giá trị chiều cao dạng số sẽ giữ sẵn
không gian cho biểu đồ trong lúc tải; lớp bọc có thể thu hẹp bên trong các không gian làm việc flex/grid.
Tooltip và chú giải (legend) kế thừa theme đang hoạt động, bao gồm cả tiền tố biến CSS
tùy chỉnh. `prefers-reduced-motion` sẽ vô hiệu hóa hoạt ảnh ngay cả khi mã gọi có bật chúng.

Đối với chuỗi thời gian vận hành, hãy sử dụng đường thẳng, đơn vị rõ ràng và nhãn thời gian
địa phương/UTC. `{ x, y: null }` biểu thị các mẫu dữ liệu bị thiếu; không thay thế bằng số 0 hay nối liền
các khoảng trống dài. Cung cấp tên hỗ trợ khả năng tiếp cận (`role="img"`, `aria-label`) và một bảng
thay thế khi giá trị chính xác là quan trọng. Các điều khiển chọn lựa nên là những nút thông thường
thao tác được bằng bàn phím nằm bên ngoài phần hình ảnh biểu đồ. `ChartLegends` sẽ tự động xuống dòng với các nhãn dài.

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
`getLightboxProps()` vào `<Lightbox>` (component nhận một mảng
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
bộ đếm và các nút tải xuống/chia sẻ tùy chọn.

### Bộ chọn điểm trên bản đồ {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="vi" />

Chọn một điểm trên lớp GeoJSON cục bộ, kéo dịch bản đồ hoặc xóa lựa chọn. Ví dụ này chạy cùng map worker được đóng gói sẵn và dữ liệu riêng của nó.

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

Bổ sung thêm: container giữ tỷ lệ khung hình thông qua `ratio` (tránh dịch chuyển bố cục),
xử lý dự phòng khi lỗi (`fallbackSrc` URL hoặc một `fallback` ReactNode),
tải lười theo mặc định (tắt bằng `disableLazy`) và `placeholder`
tùy chọn trong lúc tải. (Tên prop là `ratio` — không phải
`aspectRatio`.)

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
các thẻ tỷ lệ thuận với `postCount`. `variant="list"` sẽ hiển thị dưới dạng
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

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | -------- | ------- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Chuỗi liên kết đường dẫn |
| `heading` | `string` | — | Tiêu đề trang phía trên chuỗi liên kết |
| `activeLast` | `boolean` | `false` | Giữ mục cuối cùng có thể nhấp được |
| `backHref` | `string` | — | Hiển thị mũi tên quay lại trước tiêu đề |
| `action` | `ReactNode` | — | Vị trí cho thao tác bên phải |
| `linkComponent` | `ElementType` | — | `Link` của router cho điều hướng phía client |

Truyền `linkComponent` (ví dụ `Link` của react-router) để giữ các liên kết breadcrumb hoạt động ở phía client. Cung cấp đích đến thực tế cho các mục cấp cha và không đặt `href` cho trang hiện tại. Trang hiện tại được công bố bằng `aria-current="page"`. Trang này có sẵn phần hiệu chỉnh của Prism giúp cả hai cấp độ luôn dễ đọc trong giao diện đang kích hoạt trước khi hydration diễn ra.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="vi" />

Menu thả xuống. Kết hợp với `<IconButton>` hoặc bất kỳ phần tử kích hoạt nào:

`<Menu>` hoạt động theo cấu hình — truyền `items` (một `MenuItemDef[]`), và điều khiển trạng thái mở/neo bằng hook `useMenu`. Không có các component con `<MenuItem>` / `<MenuDivider>`:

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
Biến thể `<ContextMenu>` cũng được export cho menu chuột phải.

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

Các thẻ nhỏ gọn cho trung tâm điều hướng. `<NavCard>` điều hướng thông qua `to` + `linkComponent` (không phải `href`); `icon` là một `ReactNode`. `<NavCardGrid>` tự động xuống dòng dựa trên `minTileWidth` (không dùng số lượng `columns` cố định):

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

Trình dựng điều hướng thanh bên. `<DashboardLayout>` sử dụng component này ở bên trong; bạn có thể dùng nó độc lập:

Được điều khiển bởi prop `data` — một mảng các phần, mỗi phần có `subheader` tùy chọn và một mảng `items` (trạng thái đang hoạt động được suy ra tự động từ router):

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

Thanh tải ở đầu trang — hiển thị trong lúc chuyển route. Cung cấp `pathname` hiện tại (và tùy chọn `search`) từ router; thanh sẽ hoàn tất khi các giá trị đó thay đổi:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (mặc định 100ms) giúp tránh nhấp nháy khi chuyển đổi nhanh.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="vi" />

`<Stepper>` hoạt động theo cấu hình — truyền vào một mảng `steps` (không có component `<Step>` riêng):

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

Mặc định nằm ngang; truyền `orientation="vertical"` để dùng stepper dọc ở cạnh bên. `StepperActions` + `useStepper` đảm nhiệm việc nối kết tiếp theo/quay lại/đặt lại.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="vi" />

Không có component `<Tab>` riêng biệt. Bạn có thể truyền một mảng `tabs` gồm `{ value, label, content }`, hoặc kết hợp các phần tử con `<TabPanel>` — `<Tabs>` tạo dải tab từ `value` / `label` của mỗi panel và render panel đang hoạt động. `onChange` nhận trực tiếp giá trị mới.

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

Các tab không kiểm soát (uncontrolled) sẽ chọn một mục đang được bật. Nếu mọi mục đều bị vô hiệu hóa, sẽ không có panel nào hoạt động. Đối với bản xem trước chỉ đọc hoặc giao diện đang chờ hydration, hãy giữ lựa chọn trong trạng thái được kiểm soát qua `value` và `onChange`. Nội dung đã chọn vẫn có thể đọc được trong khi `disabled` ngăn tương tác nhập liệu; khi bật lại các tab, lựa chọn đó vẫn được giữ nguyên.

Đối với các tab có thể đóng riêng lẻ, hãy đặt `closable: true` trên từng mục và cung cấp `onClose(value)`. Biểu tượng đóng là một phần của tab đó, và phím **Delete** sẽ yêu cầu đóng khi tab đang được focus. Nhấp vào nút đóng sẽ không chọn một tab đang không hoạt động. `closeDisabled` tạm ngưng thao tác đóng trong khi vẫn cho phép chọn tab; `closeLabel` cung cấp tên trợ năng đã được bản địa hóa. Các tùy chọn tương tự cũng hoạt động trên các phần tử con `TabPanel`. Thao tác đóng là một yêu cầu: bên gọi chịu trách nhiệm xác nhận và xóa bỏ, cũng như cập nhật lựa chọn ở chế độ kiểm soát (controlled). Focus sẽ chuyển sang tab khả dụng tiếp theo sau khi xóa, hoặc tab liền trước khi đóng tab cuối cùng. Khi tất cả tab bị xóa, bên gọi nên chuyển focus tới nút tạo mới hoặc một hành động tiếp theo hợp lý khác. Theo mặc định, các tab vẫn không thể đóng.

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

Bọc nội dung trong `<ScrollSpyProvider>`, đánh dấu từng vùng cần theo dõi bằng `<ScrollSpySection id="…">`, và đọc phần đang nằm trong khung nhìn từ hook `useScrollSpy()` (`activeId`) để điều khiển thanh điều hướng của riêng bạn. Không có widget điều hướng tất-cả-trong-một `<ScrollSpy items={…}>`:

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

Cuộn cửa sổ trở lại đầu trang mỗi khi route thay đổi — truyền `pathname` hiện tại từ router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Component này đặt lại vị trí cuộn khi điều hướng — nó không phải là nút nổi "cuộn lên đầu trang". Để làm điều đó, hãy xem hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="vi" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Tạo kiểu nhất quán trên các trình duyệt cho thanh cuộn gốc. Trên thiết bị trỏ chính xác (chuột), thanh kéo sẽ trong suốt khi nhàn rỗi và xuất hiện khi di chuột vào vùng chứa hoặc khi có focus bàn phím bên trong. Việc hiển thị không làm thay đổi kích thước của vùng cuộn (scrollport). Thao tác cảm ứng và chế độ màu cưỡng bức (forced-colors) giữ cho các điều khiển gốc luôn dễ nhận biết.

`autoHide` mặc định là `true`; đặt `autoHide={false}` để thanh kéo luôn hiển thị. `hideScrollbar` vẫn ẩn thanh cuộn một cách tường minh trong khi vẫn giữ nguyên khả năng cuộn. CSS nền dùng chung giúp các vùng tràn lồng nhau có cùng hành vi này.

## Nhập liệu & biểu mẫu {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="vi" />

`Field` là một **namespace** gồm các input tích hợp với react-hook-form —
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

Các thành viên hiện có bao gồm `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor`, và nhiều thành phần khác.

Mỗi trường văn bản kế thừa các prop `TextField` của MUI cộng thêm:

| Prop | Kiểu | Ghi chú |
| ---- | ---- | ----- |
| `name` | `string` | Ánh xạ tới trường trong react-hook-form (bắt buộc) |
| `rules` | `RegisterOptions` | Quy tắc kiểm tra hợp lệ của react-hook-form cho từng trường |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Kế thừa từ `TextField` của MUI |

Khi bạn bọc biểu mẫu trong [`<SchemaProvider>`](./forms.md), các thông báo từ
schema Zod sẽ tự động truyền vào các trường (có hỗ trợ i18n); `rules`
ghi đè trên từng trường.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="vi" />

Một chip trạng thái/danh mục nhỏ (không phải thẻ `<label>` của biểu mẫu HTML). Dùng
`color` + `variant` cho các nhãn trạng thái; `StatusLabel` và
`BooleanLabel` là các preset có sẵn:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Entry point tách biệt là `@omnitron-dev/prism/components/label`. Các biến thể gồm
`soft` (mặc định), `filled`, `outlined` và `inverted`. Các nhãn `soft` có màu sẽ
đo độ tương phản dựa trên phần nền bán trong suốt được hòa trộn trên bề mặt
`paper` của theme, thay vì chỉ so với màu `paper` đơn thuần. Chúng chọn một tông màu có
độ tương phản tối thiểu 4.5:1 cho văn bản nhỏ, sử dụng thang sắc độ mở rộng của Prism khi
cần. Điều này cũng xử lý các preset có vai trò sắc độ đảo ngược ở chế độ tối. Các nhãn
`inverted` sử dụng bề mặt màu trắng của chúng để thực hiện phép so sánh.

Màu sắc vẫn gắn kết với các biến CSS của theme và tiền tố tùy chỉnh. Các bảng màu MUI
thông thường không có tông màu phù hợp, hoặc màu thương hiệu chỉ trình duyệt mới phân giải được,
sẽ quay về dùng màu văn bản ngữ nghĩa. `sx` có thể ghi đè phần hiển thị;
khi thay đổi màu bề mặt hoặc màu văn bản, hãy kiểm tra độ tương phản thu được. Luôn giữ một
trạng thái bằng chữ đi kèm với màu sắc và sử dụng cỡ chữ dễ đọc bên trong các biểu đồ/hình ảnh được thu phóng.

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
người dùng ngừng gõ (hàm nhận vào chuỗi gốc) — giúp bạn không cần phải
tự nối `useDebouncedValue` tại từng nơi gọi. Nút xóa được tích hợp sẵn.
`aria-label` đặt tên cho ô nhập độc lập với placeholder của nó;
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

`variant` là `'input'` (mặc định) hoặc `'calendar'`; truyền
`translations` để bản địa hóa hộp thoại. `<DateRangeInput>` (biểu mẫu
nội tuyến hai trường) cũng được export.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="vi" />

Dùng cho các ô nhập "bao lâu" (TTL, timeout). Giá trị là khoảng thời gian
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

Dropdown quốc gia chuẩn ISO 3166 kèm quốc kỳ + tìm kiếm. Component này
**không kèm sẵn tài nguyên (asset-free)** — phía sử dụng cung cấp danh sách `options` (và
tùy chọn hàm phân giải `getFlagSrc`); Prism không đóng gói dữ liệu
quốc gia:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Giá trị / giá trị thay đổi là mã ISO 3166-1 alpha-2 viết thường.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="vi" />

Trình soạn thảo văn bản đa định dạng và trình hiển thị chỉ đọc dựa trên TipTap. Prop
`toolbar` nhận một **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) hoặc một cấu hình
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

Các thay đổi được gửi đồng bộ ngay trên transaction của trình soạn thảo; hãy debounce các thao tác lưu trữ hoặc xem trước tốn tài nguyên ở phía host, chứ không debounce bản nháp chính thức.

Định dạng lưu trữ là tài liệu JSON của TipTap — dễ dàng chuyển đổi giữa
chế độ sửa/xem, lập chỉ mục được cho tìm kiếm toàn văn, và an toàn hơn HTML thô.
(Thành phần export cho trình hiển thị là `TipTapRenderer` — lưu ý chữ T viết hoa.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="vi" />

Sử dụng entry point chuyên biệt để hiển thị các tài liệu TipTap đã lưu, Markdown hoặc HTML. Import stylesheet một lần ở entry của ứng dụng nếu nội dung có chứa mã nguồn được tô sáng cú pháp. Trình hiển thị sẽ tự chọn định dạng dựa trên nội dung mà nó nhận được.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Các prop: `content`, `compact`, `className`, `sx`,
`markdownComponents`, và `routerLinkComponent` (truyền vào một
`Link` nhận biết router để giữ các liên kết nội bộ điều hướng ở phía client).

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

Mỗi action có dạng `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Hỗ trợ tìm kiếm mờ theo title + keywords; các phím
mũi tên + Enter; phím Esc để đóng. Truyền `open` / `onOpenChange` cho
chế độ có kiểm soát.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="vi" />

Thanh công cụ bộ lọc phía trên các bảng quản trị — các loại bộ lọc `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Trạng thái được quản lý
tập trung: khai báo `filters` (một mảng `FilterConfig[]`), giữ một object
`values` duy nhất, và cập nhật thông qua một hàm `onChange` duy nhất:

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
các giao diện bảng quản trị. (Không có export `<AdminFilters>` và không
có tính năng lưu thành chế độ xem tích hợp sẵn.) Các điều khiển tự xuống dòng trong phạm vi chiều rộng khả dụng. Bộ lọc
`search` sẽ giãn ra để tận dụng khoảng trống dư; các điều khiển select và range sẽ co lại trước khi
chúng có thể bị tràn. Chỉ sử dụng một trường tìm kiếm có debounce trên mỗi thanh công cụ.

Khoảng ngày lưu `<key>From` và `<key>To`; khoảng số lưu `<key>Min` và
`<key>Max`. Việc cập nhật khoảng ngày phát ra cả hai đầu mút trong một lần gọi `onChange`, đồng thời giữ nguyên
các giá trị lọc khác. Một khoảng chỉ có một đầu, bao gồm cả giá trị số 0, vẫn được tính là đang hoạt động
và có thể đặt lại. `onReset` cho phép phía host khôi phục các giá trị mặc định của riêng mình.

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

Dùng `width` cho các neo trái/phải và `height` cho các neo trên/dưới
(không có prop `size` đặt sẵn). Các biến thể thông qua prop `variant`:
- `temporary` (mặc định) — hiển thị phủ lên trên, đóng khi nhấp vào lớp nền
- `persistent` — đẩy nội dung sang một bên
- `permanent` — luôn hiển thị

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="vi" />

Wrapper nội dung xếp chồng theo chiều dọc (khoảng cách `gap` giữa các phần nhất quán,
tùy chọn `fill`). Component này **không** hiển thị tiêu đề hay phần đầu breadcrumb
— hãy kết hợp `<Breadcrumbs>` + một heading phía trên nó, hoặc dùng một
layout. Đối với breadcrumb, hãy sử dụng component `<Breadcrumbs>` độc lập
(ở trên):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="vi" />

Dùng `DocSidebar` cho các trang và `DocSectionNav` cho các tiêu đề mục trong trang
hiện tại. Gán cho mỗi trang một ID ổn định và một `href` để có thể mở ở tab khác.
Truyền ID của trang hiện tại vào `activeId`. Đối với một chương chỉ dùng để nhóm các chủ đề,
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

Với bố cục Lumen tĩnh, `DocSidebar` tự động đăng ký trình khởi tạo cho
trang hiện tại. Một mục lục tùy chỉnh cũng có thể sử dụng hành vi tương tự.
Đặt phần tử gốc của nó **bên trong** một thẻ `nav` hoặc `aside` có thể cuộn. Sử dụng tiêu đề
và ID mục đầu tiên ổn định giữa server và client.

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

Lumen thu thập một trình khởi tạo cho mỗi tài liệu. Nó tôn trọng tiêu điểm bàn phím,
các đích fragment bên trong thanh bên và thao tác cuộn thủ công của người đọc. Hook
phía server trả về một object rỗng khi không có trình kết xuất thu thập hoặc khi
bị tắt. Khi script bị vô hiệu hóa, liên kết hiện tại vẫn được đánh dấu và sử dụng được bình thường.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="vi" />

`<Accordion>` được điều khiển bằng cấu hình — truyền vào một mảng `items` (không
có phần tử con `<Accordion.Item>`). Mặc định chỉ mở một mục tại một thời điểm; truyền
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

Cấu trúc của mỗi mục: `{ id, title, subtitle?, content, icon?, disabled? }`.
Wrapper tiện lợi `<SimpleAccordion>` cũng được export.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="vi" />

Module `animate` export `AnimateBorder` — một `Box` có đường viền
gradient chuyển động — và `MotionLazy`, một provider tải lười
các tính năng của framer-motion (không có wrapper hiệu ứng xuất hiện chung dạng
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

Nhúng trực tiếp một SVG và áp dụng màu sắc thông qua CSS mask (mặc định dùng
`currentColor` — truyền bất kỳ màu CSS nào, ví dụ một token của theme
thông qua `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Giúp bạn nhuộm màu các biểu tượng mà không cần xuất nhiều bản sao cho từng màu.

### Ngăn cài đặt — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="vi" />

Ngăn cài đặt trong ứng dụng (chế độ giao diện, bố cục, bảng màu cài sẵn).
Bọc ứng dụng trong `<SettingsProvider>`, gắn `<SettingsDrawer>`
một lần, và mở nó thông qua hook `useSettingsDrawer` — không có
một component `<Settings>` đơn lẻ nào với các prop `open`/`onClose`:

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

Trạng thái được lưu bởi store cài đặt của Prism (`useSettingsStore`
từ `@omnitron-dev/prism/state`) — được lưu bền vững vào localStorage.

### Nhật ký thay đổi — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="vi" />

Hiển thị dòng thời gian các thay đổi (không có component `<Changelog>`
đơn lẻ — hãy kết hợp một `<ChangelogTimeline>` gồm các phần tử con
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

- **Quản lý tiêu điểm** — `useFocusTrap` trong các modal/drawer,
  `useReturnFocus` khi đóng.
- **Điều hướng bằng bàn phím** — hỗ trợ đầy đủ cho menu, tab,
  stepper, bảng lệnh, lightbox.
- **Vai trò ARIA** — các thuộc tính `role` / `aria-*` chính xác.
- **Văn bản cho trình đọc màn hình** — `<VisuallyHidden>` cho các nút chỉ có
  biểu tượng và các chỉ báo theo trạng thái.
- **Giảm chuyển động** — các hoạt ảnh tôn trọng `prefers-reduced-motion`.

Các button / input / select kế thừa nền tảng khả năng truy cập của MUI v9,
vốn tuân thủ sẵn WCAG 2.1 AA.

## Refs (React 19) {#refs-react-19}

Mọi component của Prism đều phơi bày phần tử DOM bên dưới thông qua
prop `ref` tiêu chuẩn. React 19 định tuyến `ref` trực tiếp qua props
— **không có lớp bọc `forwardRef`** phải đi xuyên qua,
và phía gọi cũng không cần dùng `React.forwardRef`.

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

Các component cung cấp imperative handle sẽ gắn kiểu handle đó
thông qua trường `ref?: Ref<HandleType>` trong interface props của chúng
— trải nghiệm gọi tại nơi sử dụng hoàn toàn tương đồng, không cần thủ tục rườm rà `useImperativeHandle`
ở phía người dùng.

## Slot props của MUI v9 {#mui-v9-slot-props}

Đối với các component hỗ trợ slot (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), prism tái xuất (re-export) API `slotProps` của MUI v9.
Các dạng cũ `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
vẫn hoạt động để đảm bảo tương thích ngược nhưng sẽ phát ra cảnh báo
lỗi thời (deprecation warning) trong chế độ dev của MUI v9 — hãy chuyển sang `slotProps={{ input: { … } }}`,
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
(`BackdropProps` → `slotProps.backdrop`) và Autocomplete
(`componentsProps` → `slotProps`).

## Import component {#per-component-subpaths}

Hãy sử dụng barrel của component cho các điều khiển dưới đây. [Danh mục gói](../../reference/api-index.mdx) liệt kê các điểm nhập (entry point) riêng cho những tính năng lớn hơn, chẳng hạn như bản đồ và trình soạn thảo nghiên cứu.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Các thành phần khác được export {#also-exported}

Các thành phần này được export từ `@omnitron-dev/prism/components` nhưng chưa có mục riêng
ở đây. Chúng được liệt kê kèm theo chữ ký thực tế thay vì các ví dụ tự tạo — thông tin
còn thiếu trước đây chỉ là sự tồn tại của chúng.

### Danh sách và bố cục {#lists-and-layout}

| Thành phần | Chữ ký | Mô tả |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Danh sách dạng cửa sổ (windowed list) xây dựng trên `@tanstack/react-virtual`. Đo kích thước các hàng khi chúng được mount, do đó **chiều cao thay đổi linh hoạt hoạt động bình thường** và một hàng có thể mở rộng mà không làm hỏng thanh cuộn. `getKey` phải ổn định — đây là giá trị được giữ nguyên khi sắp xếp lại thứ tự. Hãy đặt `maxHeight` khi phần tử cha không bị giới hạn chiều cao, ví dụ bên trong một Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Bọc mỗi phần tử con trực tiếp vào một ô lưới (grid cell) |
| `ContentRoot` | `div` đã được tạo kiểu (styled) | Container kiểu chữ (typographic) mà trình kết xuất nội dung vẽ vào |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Điều hướng tài liệu](#doclayout) với thanh rail thu gọn tùy chọn |

### Nội dung {#content}

| Thành phần | Chữ ký | Mô tả |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | Trình kết xuất Markdown được các trang nội dung sử dụng |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Một emoji từ một bộ biểu tượng mà không cần tải bộ dữ liệu của trình chọn (picker) |
| `FlagIcon` | `{ code, … }` | Quốc kỳ, giống như thành phần được `Field.CountrySelect` sử dụng |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` tự động chuyển sang biểu tượng dự phòng (fallback) khi nguồn ảnh bị lỗi |

### Phản hồi và lớp phủ {#feedback-and-overlays}

| Thành phần | Chữ ký | Mô tả |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Cảnh báo nằm trong luồng nội dung thay vì ở mép trang. Đối với lỗi biểu mẫu, xem quy tắc trong [Biểu mẫu](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar không cần provider — dành cho bề mặt không có `<PrismProvider>` bao phía trên |
| `CustomPopover` | `{ … }` | Popover được thiết kế riêng cho `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Các ảnh đại diện xếp chồng lên nhau kèm bộ đếm số lượng vượt quá giới hạn |

### Biểu đồ {#charts}

| Thành phần | Chữ ký | Mô tả |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Các hàng chú giải (legend), có thể sử dụng độc lập bên ngoài biểu đồ |
| `ChartLoading` | `{ sx, className, type }` | Khung tải (skeleton) có hình dạng biểu đồ |

### Thành phần nội bộ của điều hướng {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` và `NavSectionMini`
là API điều hướng và đã được trình bày ở trên. Các thành phần cấu tạo nên chúng
— `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — được
export để dự án có thể tự xây dựng bố cục điều hướng mà bốn preset có sẵn chưa
đáp ứng. Chỉ sử dụng chúng trong trường hợp đó; các preset đã tích hợp sẵn hành vi
hỗ trợ truy cập (accessibility).

### Ở các trang khác {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` và `MapCoverageLayer` có trang tài liệu
riêng: [Bản đồ](./maps.md). Các ô nhập liệu `Field.*` nằm trong [Biểu mẫu](./forms.md).

## Tài liệu nghiên cứu {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

`@omnitron-dev/prism/components/research` bổ sung luồng xử lý Markdown bảo toàn mã nguồn → tài liệu định kiểu → React. Import `@omnitron-dev/prism/components/research/styles.css` một lần. Gói này hỗ trợ GFM, các anchor tiêu đề Unicode ổn định, admonition, tab, KaTeX và sơ đồ Mermaid nghiêm ngặt. `parseResearchMarkdown(source, documentId)` trả về cây tài liệu, đề mục các tiêu đề và thông tin chẩn đoán; các thuộc tính của node giữ lại vị trí trong mã nguồn.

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

Sử dụng `$...$` / `$$...$$` cho biểu thức toán học, khối mã `mermaid` cho sơ đồ và khối mã `prism` chứa `{"type":"quantity","version":1,"props":{"value":3}}` cho một widget đã đăng ký. `:::note`, `:::warning` và `:::tabs` với các `:::tab{label="..."}` lồng bên trong sử dụng cú pháp directive. Các widget tùy chỉnh là các React component thông thường do host sở hữu với bước kiểm tra prop có phiên bản rõ ràng. Mã nguồn đầu vào không thể import JavaScript, đăng ký component hay cấp quyền truy cập. Các registry thuộc về từng tài liệu, không thuộc trạng thái dùng chung toàn tiến trình. `TipTapRenderer` cũng cung cấp `nodeRenderers` và `inheritRegisteredNodes`; các đăng ký toàn cục hiện có vẫn được hỗ trợ theo mặc định, trong khi `ResearchDocument` tắt tính năng kế thừa.

HTML thô và các cấu trúc không được hỗ trợ vẫn giữ trạng thái bất hoạt kèm thông tin chẩn đoán mã nguồn. Các engine sơ đồ không được hỗ trợ giữ nguyên mã nguồn của chúng; Pintora không được diễn giải như Mermaid. TeX chạy với chế độ trust bị tắt cùng các giới hạn mở rộng và kích thước. Mã nguồn Mermaid không thể thay đổi cấu hình trình kết xuất; SVG được kết xuất được làm sạch (sanitize) và hiển thị dưới dạng ảnh SVG cô lập, bảo toàn các style bố cục mà không chèn CSS do tài liệu kiểm soát vào trang. Các phần tử tương tác và liên kết bị loại bỏ; ranh giới ảnh của trình duyệt vô hiệu hóa việc chạy script và tải tài nguyên bên ngoài. Các thay đổi giao diện (theme) được tuần tự hóa. Sơ đồ được căn giữa tối đa bằng chiều rộng tự nhiên của chúng và thu nhỏ xuống 75% trên màn hình hẹp trước khi cuộn ngang; các trình kết xuất tùy chỉnh có thể tái sử dụng `diagramMediaStyle(viewBox, fit)` và `useDiagramFontRevision(fontFamily)` từ `@omnitron-dev/prism/components/doc-layout`. Truyền `sourceProfile="docusaurus"` khi kết xuất nội dung sử dụng các anchor tiêu đề `{#id}` tường minh và các liên kết phân mảnh có namespace. Để kết xuất tin nhắn không đáng tin cậy hoặc riêng tư, `Markdown` từ `@omnitron-dev/prism/components/content-renderer` hỗ trợ `embeddedMedia="text"` để hiển thị mô tả ảnh trong khi vẫn giữ các liên kết thông thường có thể nhấp được. Các giới hạn về mã nguồn/AST/khối/cạnh giới hạn đầu vào được chấp nhận, **không giới hạn thời gian thực thi**: Mermaid chạy trên luồng chính của trình duyệt. Các widget do host sở hữu phải tự tuân thủ độc lập các chính sách về khả năng truy cập, tài nguyên, mạng và quyền hạn của host. Trình kết xuất này chỉ đảm nhiệm việc hiển thị, không thực hiện kiểm tra chứng minh (proof checking) hay ngữ nghĩa chứng minh đặc thù theo miền. Host sở hữu định danh phiên bản bất biến, xác minh digest, phân quyền và xuất bản. Các khối không xác định hoặc bị lỗi sẽ giữ nguyên mã nguồn thay vì giả mạo như đã xác minh thành công.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Trình soạn thảo khoa học hướng khối sử dụng Tiptap/ProseMirror và tuân theo cùng hợp đồng Markdown, toán học, sơ đồ và widget như `ResearchDocument`.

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

`initialSource` được thiết kế có chủ đích làm giá trị khởi tạo ban đầu, không phải chuỗi được kiểm soát trên mỗi lần gõ phím. Hãy thay thế React `key` khi tải một ấn bản khác hoặc khi giải quyết xung đột một cách tường minh. `onChange` nhận một `ResearchSnapshot` bất biến đồng bộ (`format`, `blocks`, `getSource()`); thao tác lưu không cần chờ cập nhật debounce. Hãy lưu trữ chuỗi Markdown trả về, không lưu JSON nội bộ của ProseMirror. Host chịu trách nhiệm về các phiên bản, phân quyền, yêu cầu lưu, xung đột và cộng tác.

| Prop | Mục đích |
| ---- | ------- |
| `initialSource` | Markdown ban đầu. Mã nguồn gốc được giữ lại cho các khối không thay đổi. |
| `onChange` | Snapshot của transaction; giữ snapshot mới nhất trong một ref để tránh render lại toàn bộ ứng dụng. |
| `ref` | `getSnapshot()` và `focus()`. |
| `readOnly` | Khóa cả các điều khiển lẫn vùng có thể chỉnh sửa. |
| `maxSourceLength` | Giới hạn độ dài mã nguồn tính bằng đơn vị mã UTF-16, bị ràng buộc bởi giới hạn toàn cục của bộ phân tích research parser. |
| `labels`, `previewLabels` | Các nhãn điều khiển trình soạn thảo và nhãn xem trước khoa học dùng chung. |
| `widgets` | Registry `ResearchWidgets` tường minh, giới hạn phạm vi. |
| `insertions` | Các mẫu khối `{ id, label, source, keywords? }` bổ sung do host cung cấp. |
| `blockControls` | Hiển thị một lề điều khiển khối theo ngữ cảnh (mặc định `true`). Các phím tắt vẫn khả dụng khi ẩn. |
| `className`, `sx` | Tùy chỉnh giao diện tương thích với theme. |

Gõ `/` trong một đoạn văn trống để mở bảng chọn chèn khối. Tiêu đề, danh sách, danh sách công việc, mã nguồn, phương trình nội tuyến và bảng GFM đơn giản có cấu trúc chỉnh sửa được. Phương trình khối, sơ đồ, widget đã đăng ký và cú pháp không được hỗ trợ giữ nguyên mã nguồn dưới dạng các khối nguyên tử kèm bản xem trước khoa học và hộp thoại mã nguồn. Lề điều khiển theo ngữ cảnh cung cấp thao tác chèn và menu khối tại khối đang di chuột hoặc đang chọn. Kéo tay nắm để sắp xếp lại; sử dụng menu trên thiết bị cảm ứng. Ctrl/Command + Alt + Up/Down di chuyển khối hiện tại mà không cần con trỏ chuột. Cả ba cách đều dùng chung các transaction ProseMirror dựa trên định danh, từ chối các định danh đã cũ và giữ nguyên con trỏ bên trong đoạn văn được di chuyển. Mỗi thao tác khối rời rạc là một bước hoàn tác độc lập, tách biệt với việc gõ phím liền kề. Các nhãn `blockMenu` và `dragBlock` có thể bản địa hóa. Chỉ một lề điều khiển duy nhất được gắn cho toàn bộ tài liệu; nội dung khoa học không bị sao chép vào một cây DOM có thể chỉnh sửa thứ hai. Các thao tác chỉnh sửa toàn bộ tài liệu và mã nguồn khối là các thao tác tường minh. Chuyển sang `readOnly` sẽ đóng các hộp thoại chỉnh sửa đang mở và khóa các lệnh transaction. Các nhịp ô bảng không được hỗ trợ và các thao tác vượt quá ngân sách sẽ bị từ chối, chứ không bị làm phẳng hoặc cắt bớt một cách âm thầm.

Các khối không bị chạm tới vẫn giữ nguyên ký tự xuống dòng và cú pháp gốc. Các khối được hỗ trợ sau khi chỉnh sửa sẽ được tuần tự hóa với cơ chế escape của Markdown. Đây **không** phải là cam kết bảo toàn chính xác từng byte sau mọi lần chỉnh sửa: việc truyền qua clipboard HTML có thể chuẩn hóa lại Markdown thông thường. Các nguyên tử công thức, mã nguồn khoa học mờ đục và định dạng được hỗ trợ vẫn được giữ lại. Liên kết kiểu tham chiếu, bảng có căn chỉnh và các cấu trúc không xác định vẫn là các khối mã nguồn thay vì bị xấp xỉ hóa một cách phá hủy. ID khối theo phiên không phải là ID xuất bản hoặc trích dẫn ổn định; hãy lưu giữ định danh ấn bản bất biến và bộ định vị mã nguồn trong mô hình dữ liệu của ứng dụng.

Các bản xem trước khoa học được kích hoạt khi ở gần khung nhìn (viewport). React không render lại tài liệu cha cho mỗi transaction; quá trình tuần tự hóa các khối không thay đổi được lưu đệm theo node ProseMirror bất biến. Quá trình tuần tự hóa và kiểm tra tính hợp lệ về cấu trúc vẫn có chi phí tỷ lệ thuận với kích thước tài liệu, và các node view của React cũng có chi phí riêng. Hãy đo lường độ trễ đầu vào của trình duyệt tách biệt với quá trình phân tích cú pháp hoặc tuần tự hóa; không có cam kết chỉnh sửa theo thời gian hằng số hay kích thước tài liệu tùy ý.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

Một bề mặt React Flow có thể cấu hình cho các quan hệ tri thức định kiểu. Mô hình dữ liệu độc lập với tọa độ node của React Flow. Một quan hệ là một node hạng nhất với các lần xuất hiện đầu vào và đầu ra có thứ tự và được đặt tên; nó không bị làm phẳng thành các cạnh cặp đôi không liên quan.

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

Component không chứng thực cho quan hệ đó. Host quyết định liệu nó đại diện cho trích dẫn, giả thuyết, suy dẫn hay một quan hệ khác. Các thành phần tham gia lặp lại trong các vai trò khác nhau được giữ nguyên và cho phép tồn tại chu trình. Bước kiểm tra đầu vào từ chối các định danh trùng lặp và tham chiếu treo. ID thực thể và ID quan hệ có các namespace độc lập.

| Prop | Mục đích |
| ---- | ------- |
| `data` | `KnowledgeGraphData` chứa các thực thể và quan hệ. |
| `visibleBudget` | Tổng số node thực thể + quan hệ hiển thị tối đa; mặc định 300. |
| `labels` | Các điều khiển, hướng dẫn và thông tin chẩn đoán đã được bản địa hóa. |
| `onSelect` | Lựa chọn thực thể hoặc quan hệ, bao gồm cả việc bỏ chọn. |
| `layout` | Tọa độ do host cung cấp cho một `KnowledgeProjection`. |
| `onLayoutChange` | Tọa độ trực quan sau khi kéo; không phải đột biến ngữ nghĩa của đồ thị. |
| `renderDetails` | Trình kiểm tra của host cho đối tượng đang chọn. |
| `height` | Chiều cao bản đồ, mặc định 560px. |
| `edgeLabelGap` | Khoảng cách tối thiểu trong không gian canvas giữa nhãn vai trò đã đo đạc và các node; mặc định 8. |
| `edgeLabelMaxWidth` | Chiều rộng tối đa của nhãn trước khi xuống dòng, tính theo đơn vị canvas; mặc định 240. |
| `className`, `sx` | Tùy biến giao diện và tích hợp theme. |

Chỉ mục có thể tìm kiếm và bản đồ dùng chung trạng thái lựa chọn. Điều khiển mở rộng mở ra một không gian làm việc toàn màn hình hỗ trợ khả năng truy cập, trong đó hộp thoại lấy tên truy cập từ tiêu đề đồ thị đang hiển thị (`aria-labelledby`) mà vẫn giữ nguyên lựa chọn và bố cục; nhấn Escape hoặc Thu gọn sẽ đóng hộp thoại và khôi phục tiêu điểm bàn phím về nút mở rộng (`labels.title`, `labels.expand` và `labels.collapse` bản địa hóa các điều khiển này). Các điều khiển chỉ mục có thể thao tác bằng bàn phím và chế độ xem danh sách cung cấp giải pháp thay thế cho điều hướng không gian. Một vùng lân cận có giới hạn chỉ tiếp nhận một quan hệ khi đi kèm tất cả các điểm đầu cuối của nó. Giao diện báo cáo tường minh các quan hệ bị lược bỏ. Một đồ thị lớn bắt đầu bằng một chỉ mục để người dùng chọn một vùng lân cận; việc thiếu một cạnh trên chế độ xem đó không đồng nghĩa với việc không có mối quan hệ. Chỉ truyền dữ liệu đã được cấp quyền: ngân sách hiển thị này không phải là cơ chế kiểm soát truy cập, giới hạn lưu trữ hay giải pháp thay thế cho phân trang phía máy chủ. Lưới mặc định là một bố cục khởi đầu tất định, không phải thứ tự nhân quả. Sử dụng `entityNodeId` và `relationNodeId` khi cung cấp tọa độ.

Các nhãn vai trò dùng chung một lớp sắp đặt có đo đạc. Mọi lần xuất hiện theo thứ tự đều giữ nguyên toàn bộ văn bản và định danh, bao gồm cả các thành phần tham gia lặp lại. Prism đo hộp nhãn đã kết xuất, ngắt dòng các vai trò dài và đặt các hộp tránh chồng lấn lên nhãn khác và các node. Các nhãn bị dịch chuyển sẽ có đường dẫn nét đứt nối tới trung điểm đường dẫn của chính nó. Cách sắp đặt là tất định đối với hình học đã đo đạc; nó không khẳng định một bố cục tối ưu toàn cục hay mã hóa mức độ ưu tiên ngữ nghĩa thông qua vị trí.

Component tính toán lại vị trí khi đường dẫn, văn bản, phông chữ hoặc kích thước node thay đổi. Thao tác kéo và thu phóng biến đổi trên cùng hệ hình học thế giới. Điều khiển vừa khung bao gồm cả các nhãn nằm ngoài biên node; các chỉnh sửa tiếp theo vẫn giữ nguyên khung nhìn của người dùng. Tất cả các cạnh được tiếp nhận vẫn được gắn (mount) để việc cắt tỉa theo khung nhìn không thể âm thầm loại bỏ vai trò hoặc làm thay đổi vị trí của chúng. `visibleBudget` vẫn giới hạn phép chiếu liên kết được tiếp nhận. Chọn một đường nối để kiểm tra quan hệ của nó và danh sách cổng đầy đủ theo thứ tự; chỉ mục có thể tìm kiếm vẫn là lựa chọn thay thế bằng bàn phím.

### Lựa chọn engine và phạm vi {#engine-choices-and-scope}

Trình soạn thảo khoa học mở rộng stack Tiptap/ProseMirror hiện có, tránh tạo ra một mô hình tài liệu thứ hai không tương thích. BlockNote cung cấp trải nghiệm dạng khối dựng sẵn trên ProseMirror; Lexical cung cấp một hệ thống trạng thái trình soạn thảo và plugin khác; Slate/Plate, Milkdown, Editor.js và Quill mang lại các hợp đồng tích hợp khác nhau. Không có giải pháp nào tự động nhanh hơn cho khối lượng công việc này. Hướng đi được chọn giữ thiết kế MUI do host sở hữu của Prism, khả năng bảo toàn Markdown và việc kết xuất khoa học dưới một hợp đồng thống nhất. Tài liệu [hướng dẫn hiệu năng](https://tiptap.dev/docs/guides/performance) của Tiptap đã định hướng cho cơ chế đăng ký transaction và việc kết xuất React cô lập.

React Flow được sử dụng cho các sơ đồ quan hệ tương tác có thể kiểm tra. Tài liệu [hướng dẫn hiệu năng](https://reactflow.dev/learn/advanced-use/performance) của thư viện này định hướng cho các node component ổn định, các phép chiếu được memoize và các chế độ xem có giới hạn. Các trình kết xuất Canvas hoặc WebGL như Cytoscape hoặc Sigma vẫn là các lựa chọn khả thi ở cấp độ host cho các góc nhìn tổng quan gộp sau khi đo đạc quy mô thực tế. Component hiện tại không phải là một canvas hàng triệu node không giới hạn hay một engine suy luận ngữ nghĩa. Cả hai component đều hỗ trợ nhãn, dữ liệu, chính sách và registry mở rộng do ứng dụng sở hữu; không component nào yêu cầu một backend theo miền cụ thể.

Trình soạn thảo nghiên cứu của Prism là một giao diện được triển khai độc lập trên lõi Tiptap/ProseMirror mã nguồn mở. Nó không bao gồm mẫu Notion trả phí của Tiptap. Kiểu tương tác theo khối không phải là định dạng lưu trữ hay mô hình chứng minh. Cộng tác thời gian thực, định danh khối bền vững, bản nháp ngoại tuyến, các lệnh ngữ nghĩa đặc thù theo miền và kiểm tra chứng minh đều yêu cầu các giao thức tường minh của host và không được hàm ý bởi các điều khiển khối. Bộ kiểm thử chấp nhận trên trình duyệt bao gồm các thao tác kéo thực tế, di chuyển bằng bàn phím, bố cục tối trên màn hình hẹp, khả năng truy cập và các snapshot mã nguồn tuần tự hóa chính xác. Một mẫu thử gõ phím 2000 khối riêng biệt ghi lại thời gian từ beforeinput đến animation frame; đây là các phép đo chẩn đoán cục bộ, không phải chỉ số INP thực tế hay tuyên bố là trình soạn thảo nhanh nhất.

## Import component có chọn lọc {#opt-in-component-imports}

Console import các component của mình thông qua các entry point riêng biệt của package. Mỗi entry đều có cả JavaScript và tệp khai báo trong bản build được phát hành, nhờ đó ứng dụng có thể sử dụng điều hướng, phản hồi và bảng dữ liệu mà không cần nạp bản đồ hay trình soạn thảo văn bản đa định dạng.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Các nhóm component sau có thể được import độc lập:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

Sử dụng `@omnitron-dev/prism/core` cho `PrismProvider` và các hook cốt lõi của nó, `@omnitron-dev/prism/layouts` để kết hợp layout, `@omnitron-dev/prism/state` cho các store và `@omnitron-dev/prism/auth` cho các guard. Bản đồ và trình soạn thảo vẫn giữ nguyên các subpath tường minh hiện có và có thể chỉ được nạp trên những route cần đến chúng. Root barrel vẫn giữ nguyên khả năng tương thích, nhưng các import có chọn lọc giúp bên sử dụng kiểm soát chặt chẽ hơn đồ thị phụ thuộc của mình.

## Xem thêm {#see-also}

- [Blocks](./blocks.md) — các thành phần tổng hợp toàn trang được xây dựng từ component
- [Layouts](./layouts.md) — các component khung vỏ (shell)
- [Forms](./forms.md) — `<Field>` + biểu mẫu điều khiển theo schema
- [Danh mục Hooks](./hooks-catalog.md) — hơn 25 React hook
- [Theme](./theme.md) — màu sắc, kiểu chữ, chế độ tối
