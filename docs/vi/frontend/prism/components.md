---
sidebar_position: 2
id: "vi/frontend/prism/components"
slug: "/vi/docs/frontend/prism/components"
title: "Danh mục component"
description: "Tài liệu tham chiếu theo từng component cho các widget trong Prism."
locale: "vi"
canonicalId: "frontend/prism/components"
canonicalSha256: "ad7d30b82411651b"
---

# Danh mục component {#components-catalog}

Chọn một tác vụ, thử ví dụ và mở **Source code** để xem mã TypeScript.
Tài liệu tham chiếu vẫn khả dụng ngay cả khi tắt JavaScript.

| Tác vụ | Đi tới |
| --- | --- |
| Giải thích lỗi hoặc hiển thị tiến trình | [Trạng thái và phản hồi](#status--feedback) |
| Đề xuất tải lại trang mà không làm mất bản nháp | [Thông báo cập nhật](#update-notices) |
| Trình bày bản ghi | [Hiển thị dữ liệu](#data-display) |
| Di chuyển giữa các màn hình | [Điều hướng](#navigation) |
| Thu thập dữ liệu nhập | [Biểu mẫu](#input--form) |
| Bố trí trang | [Tiện ích bố cục](#layout--utility) hoặc [bố cục trang](./layouts.md) |
| Lắp ghép không gian làm việc tài liệu | [Bố cục tài liệu](#doclayout) hoặc [không gian làm việc nghiên cứu](./research.md) |

Sử dụng [các block](./blocks.md) cho các phần màn hình hoàn chỉnh.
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
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Quyết định icon + màu sắc |
| `title` | `ReactNode` | — | Dòng tiêu đề in đậm ở đầu |
| `onClose` | `() => void` | — | Hiển thị nút đóng |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Độ nổi bật trực quan |
| `icon` | `ReactNode \| false` | (suy ra) | Ghi đè (hoặc `false` để ẩn) |
| `closable` | `boolean` | `false` | Hiển thị nút đóng |

**`<FormAlert>`** là bề mặt chuẩn cho lỗi biểu mẫu **nội tuyến** (inline)
— toast/snackbar được dành riêng cho các sự kiện nền thoáng qua. Nó mặc định
có `severity="error"`; truyền thông báo qua **children** (không có prop `error`).
Kết hợp với `react-hook-form`:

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

Giữ cho trình soạn thảo vẫn được mount khi có bản build mới. Tạo một monitor cho mỗi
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

Bộ đọc ở trên chỉ so sánh các build ID. Đối với bảo trì, hãy sử dụng một endpoint
trạng thái đáng tin cậy để cấp phép hoặc kết thúc việc tạm giữ (hold) một cách tường minh.
Quyết định cách hiển thị từng trạng thái trước khi bật phản hồi chặn.

| Snapshot | Những gì người dùng thấy | Khi nào trạng thái thay đổi |
| --- | --- | --- |
| `current` | Không có thông báo | Cũng là snapshot ban đầu phía máy chủ, trước lần đọc đầu tiên. |
| `scheduled` | Thông báo không chặn (nonblocking) | `checkAt` tùy chọn theo mili-giây epoch yêu cầu thực hiện một lần đọc khác. Chạm mốc thời gian đó không thể tự bắt đầu một trạng thái tạm giữ. |
| `holding` | Modal kèm `title` bắt buộc | Trạng thái đã được xác minh hoặc `updates.hold(data)` sau một từ chối bảo trì đã được xác thực. |
| `unconfirmed` | Thông báo chặn vẫn mở | Lần đọc thất bại hoặc mất kết nối trong khi đang tạm giữ. Cung cấp `updates.refresh()`. |
| `available` / `load-error` | Thông báo không chặn kèm hành động do bạn cung cấp | Bản build khác hoặc lỗi preload của Vite. Chỉ riêng lỗi tài nguyên không thể chứng minh có bản cập nhật. |

`useUpdateMonitor` khởi chạy và giải phóng observer cùng với component của nó.
Chu kỳ mặc định là 60 giây ở trạng thái bình thường và 5 giây khi bị chặn.
Các lần đọc hết thời gian chờ sau 5 giây. Tab bị ẩn hoặc ngoại tuyến sẽ ngừng polling và
kiểm tra lại khi quay trở lại. Chỉ một lần đọc thất bại không thể xóa trạng thái tạm giữ.
Giữ cho biểu mẫu vẫn được mount phía sau modal. Phím Escape và nhấp vào nền (backdrop)
không thể đóng modal này. Monitor không bao giờ tải lại tab hay thử lại thao tác của người dùng.
Xem cách [Console xử lý một route bị lỗi](../../omnitron/console.md#publishing-console-updates).

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="vi" />

Thông báo toàn cục thoáng qua. Được mount một lần bởi `<PrismProvider>`;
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
| ---- | ---- | ------- |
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

`<ConfirmDialog>` là một controlled component — truyền các prop `open` /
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
trong khi chờ hoàn tất. Một preset `<DeleteDialog>` cũng được export.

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

Tooltip chuẩn của MUI tích hợp với theme của Prism. Bọc một phần tử con
duy nhất (không dùng fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="vi" />

Thanh tải toàn khung nhìn (full-viewport) — trường hợp sử dụng điển hình là fallback cho Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Truyền `portal` để render qua portal, hoặc ghi đè chỉ báo tiến trình
thông qua `slots.progress` / `slotProps.progress`.
`SplashScreen` (toàn màn hình có thương hiệu) và `Spinner` (nội tuyến)
cũng được export.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="vi" />

Placeholder có hiệu ứng động trong khi dữ liệu đang tải.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` bọc thành phần Skeleton của MUI (`variant`: `text` /
`circular` / `rectangular`). Đối với các placeholder kết hợp, hãy sử dụng
các export chuyên dụng `<CardSkeleton>` và `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="vi" />

Thẻ trạng thái trống thân thiện. Sử dụng trên mọi danh sách có thể bị trống.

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

`illustration` và `icon` đều nhận một `ReactNode` (không có sẵn
hình minh họa đặt tên trước). `icon` được render bên trong một khung tròn
có màu; `illustration` được render nguyên trạng.
`SearchEmptyContent` và `LoadingEmptyContent` là các biến thể
preset.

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
sự kiện — những lỗi đó đi qua các trình xử lý lỗi `window` toàn cục.
Bỏ qua `fallback` để sử dụng màn hình lỗi tích hợp sẵn (có chi tiết
stack ở chế độ dev).

Đặt một route boundary xung quanh outlet và giữ các trình soạn thảo bền vững
bên ngoài nó. Nếu một giá trị `resetKeys` mới gây ra lỗi, boundary sẽ
hiển thị fallback một lần. Một thay đổi tiếp theo đối với các key sẽ đặt lại
fallback đang hiển thị. Điều này ngăn việc thử lại route bị lỗi trong
cùng một bản cập nhật.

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

`CountdownRing` đếm ngược tới một **mốc thời hạn (deadline)** (`Date` hoặc chuỗi
ISO), chứ không phải theo một khoảng thời gian: nó hoạt động bền bỉ qua lần remount và
khi tab chạy nền, hai tình huống mà bộ đếm theo khoảng thời gian xử lý sai.
`totalMs` chỉ là mẫu số cho phần được tô đầy — bỏ qua
nó và vòng tròn sẽ bắt đầu ở trạng thái đầy. Nó chuyển sang `warningColor` khi dưới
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
`change` (tỷ lệ phần trăm, hiển thị kèm chiều tăng/giảm), `icon`,
`color`, `subtitle` và `loading`. Nó kế thừa
`Omit<CardProps, 'children'>`, nên `title` là một prop hợp lệ —
được kế thừa từ `Card` — nhưng đó là *tiêu đề của card*, không phải
số liệu thống kê. Một ô được truyền `title` và `total` sẽ hiển thị một tiêu đề với phần
thống kê trống bên dưới, đó là lý do cặp prop sai này thoạt nhìn không
có vẻ bị lỗi.

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | -------- | ------- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Độ nổi trực quan |
| `title` | `ReactNode` | — | Tiêu đề phần đầu card |
| `subheader` | `ReactNode` | — | Tiêu đề phụ phần đầu card |
| `headerAction` | `ReactNode` | — | Vị trí thao tác ở góc trên bên phải phần đầu |
| `actions` | `ReactNode` | — | Hàng thao tác ở phần chân card |
| `disablePadding` | `boolean` | `false` | Bỏ khoảng đệm nội dung |

`Card` kế thừa `Card` của MUI, nên các prop của MUI (`onClick`, `elevation`,
`sx`, …) được truyền thẳng xuống. `CardSection` và `StatCard` cũng được
export. Các card thường được sắp xếp trong một `<Grid>` — bản thân `<Card>`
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
| ---- | ---- | -------- | ------- |
| `src` | `string` | — | URL hình ảnh; fallback về chữ cái đầu |
| `name` | `string` | — | Dùng để lấy chữ cái đầu + văn bản `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Chấm chỉ báo trạng thái |
| `badge` | `ReactNode` | — | Huy hiệu ở góc (ví dụ: số lượng) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Giá trị fallback mang tính **tất định** — cùng một tên luôn tạo ra
cùng màu sắc + các chữ cái đầu, giúp nhận diện người dùng trực quan
ngay cả khi không có ảnh.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="vi" />

`<Badge>` bọc ngoài Badge của MUI (dùng `badgeContent` / `variant="dot"`).
Để hiển thị lớp phủ số lượng, helper `<CountBadge>` (với `count` /
`max`) sẽ tiện dụng hơn; `<StatusDot>` hiển thị một chấm trạng thái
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

`max` giới hạn giá trị hiển thị với hậu tố `+` (`99+`);
`variant="dot"` hiển thị một chấm màu mà không có chữ số.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="vi" />

Bảng ở mức thấp. Đối với hầu hết bảng trong ứng dụng, hãy ưu tiên dùng
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) hoặc
`<AdminDataTable>` (được re-export từ `components/admin-filters`)
vì chúng bổ sung lọc, sắp xếp, phân trang và các thao tác trên hàng.

`<Table>` hoạt động theo cấu hình — truyền vào `columns` + `data` (nó không phải
kiểu ghép thành phần như `<TableRow>` / `<TableCell>` của MUI):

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

Từ Prism 0.4.13, hãy đặt `rowHeader: true` trên cột dùng để định danh từng bản ghi. Các ô của cột này trở thành tiêu đề hàng gốc, giúp trình đọc màn hình nhận biết được bản ghi khi đang đọc một giá trị đo lường ở cột khác.
Component cũng hỗ trợ các prop `selectable`, `sortable`, `paginated`
và `loading` (xem `TableProps`). Cả `Table` và `AdminDataTable` đều sử dụng
`TableViewport` có giới hạn kích thước, có thể focus bằng bàn phím với `scrollLabel` bản địa hóa được.
Phần phân trang vẫn nằm ngoài vùng cuộn và tự thích ứng với chiều rộng container;
`maxHeight` giới hạn chiều cao hiển thị của các hàng. Các ô tiêu đề cố định (sticky) sử dụng bề mặt theme mờ đục.
Các hàng có `onRowClick` nhận phím Enter và Space khi chính hàng đó đang được focus;
sự kiện bàn phím từ các điều khiển lồng bên trong vẫn giữ nguyên hành vi ban đầu.

Sử dụng `TableColumn.minWidth` hoặc `sx` của bảng để giữ cho các cột dễ đọc.
`AdminDataTable` nhận `minWidth` cho bảng và `ColumnDef.minWidth` cho
từng cột riêng lẻ. Đối với bảng MUI tự kết hợp, hãy tái sử dụng trực tiếp cùng viewport đó:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Hãy giữ phần phân trang bên ngoài `TableViewport`. Nó cung cấp vùng cuộn, chứ không quản lý
dữ liệu hàng, sắp xếp hay một cơ chế phân trang thứ hai.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="vi" />

Wrapper cho ApexCharts với các giá trị mặc định đồng bộ theo theme.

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

`useChart` gộp các cấu hình ghi đè của bạn vào giá trị mặc định theo theme Prism
(màu sắc, đường lưới, tooltip, phông chữ). Hãy luôn đi qua hook này
thay vì truyền trực tiếp các tùy chọn ApexCharts thô — giúp giữ cho giao diện
nhất quán.

Entry point độc lập `components/chart` giữ các biểu đồ tách khỏi barrel
component chính của ứng dụng. Thư viện vẽ biểu đồ được tải lười (lazy load). Chiều cao dạng số giúp giữ sẵn
không gian cho biểu đồ trong khi đang tải; wrapper có thể thu nhỏ bên trong các không gian làm việc flex/grid.
Tooltip và chú giải kế thừa theme đang hoạt động, bao gồm cả các tiền tố biến CSS
tùy chỉnh. `prefers-reduced-motion` tắt hiệu ứng chuyển động ngay cả khi phía gọi bật chúng lên.

Đối với chuỗi thời gian vận hành, hãy dùng đường thẳng, đơn vị rõ ràng và nhãn thời gian
địa phương/UTC. `{ x, y: null }` biểu diễn các mẫu bị thiếu; không thay thế bằng số 0 hoặc nối
các khoảng trống dài. Cung cấp tên trợ năng (`role="img"`, `aria-label`) và một
bảng thay thế khi giá trị chính xác là quan trọng. Các nút điều khiển lựa chọn nên là các nút
thông thường thao tác được bằng bàn phím nằm bên ngoài hình ảnh. `ChartLegends` tự xuống dòng cho các nhãn dài.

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
| ---- | ---- | -------- |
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

Điều khiển trạng thái mở/chỉ mục bằng `useLightbox`, sau đó spread
`getLightboxProps()` lên `<Lightbox>` (component này nhận một mảng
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

Chọn một điểm trên lớp GeoJSON cục bộ, kéo xoay bản đồ hoặc xóa lựa chọn. Ví dụ này chạy với map worker đóng gói sẵn và dữ liệu riêng của nó.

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

Bổ sung: container theo tỷ lệ khung hình qua `ratio` (không gây dịch chuyển bố cục),
fallback khi lỗi (URL `fallbackSrc` hoặc một `ReactNode` `fallback`),
tải lười mặc định (tắt bằng `disableLazy`), và
`placeholder` tùy chọn khi đang tải. (`ratio` là tên prop — không phải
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

Mỗi thẻ có dạng `{ id, name, slug, postCount, … }`; đám mây thẻ định kích thước
các thẻ tỷ lệ thuận với `postCount`. `variant="list"` hiển thị dưới dạng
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
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Chuỗi liên kết đường dẫn |
| `heading` | `string` | — | Tiêu đề trang phía trên các mục điều hướng |
| `activeLast` | `boolean` | `false` | Giữ mục cuối cùng có thể nhấp được |
| `backHref` | `string` | — | Hiển thị mũi tên quay lại trước tiêu đề |
| `action` | `ReactNode` | — | Khe hành động ở bên phải |
| `linkComponent` | `ElementType` | — | Component `Link` của router cho điều hướng phía client |

Truyền `linkComponent` (ví dụ `Link` của react-router) để giữ cho các liên kết breadcrumb điều hướng ở phía client. Cung cấp đích đến thực tế cho các mục cấp trên và để trang hiện tại không có `href`. Trang hiện tại được thông báo bằng `aria-current="page"`. Trang web này bao gồm bản sửa của Prism giúp giữ cả hai cấp độ đều dễ đọc trong giao diện đang hoạt động trước khi hydrate.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="vi" />

Menu thả xuống. Kết hợp với `<IconButton>` hoặc bất kỳ trigger nào:

`<Menu>` được điều khiển bằng cấu hình — truyền `items` (một mảng `MenuItemDef[]`), và điều khiển trạng thái mở/neo (open/anchor) bằng hook `useMenu`. Không có các component con `<MenuItem>` / `<MenuDivider>`:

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

Cấu trúc của mỗi phần tử: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Một biến thể `<ContextMenu>` cũng được export cho các menu chuột phải.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="vi" />

Menu thả xuống nhiều cột dành cho các trang web có cấu trúc điều hướng sâu. Component này được điều khiển bằng cấu hình — truyền vào một mảng `data` (không có component con `<MegaMenuColumn>`). Sử dụng `MegaMenu` (tự động), hoặc các biến thể tường minh `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Các thẻ nhỏ gọn cho trung tâm điều hướng. `<NavCard>` điều hướng thông qua `to` + `linkComponent` (không dùng `href`); `icon` là một `ReactNode`. `<NavCardGrid>` tự động xuống dòng dựa trên `minTileWidth` (không dùng số lượng `columns` cố định):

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

Trình tạo thanh điều hướng bên (sidebar). `<DashboardLayout>` sử dụng component này ở bên trong; bạn cũng có thể dùng độc lập:

Được điều khiển bởi prop `data` — một mảng các nhóm (section), mỗi nhóm có `subheader` tùy chọn và một mảng `items` (trạng thái active được suy ra tự động từ router):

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

`delay` (mặc định 100ms) giúp tránh bị nhấp nháy ở các lần chuyển đổi nhanh.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="vi" />

`<Stepper>` được điều khiển bằng cấu hình — truyền một mảng `steps` (không có component `<Step>` riêng biệt):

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

Mặc định theo chiều ngang; truyền `orientation="vertical"` cho stepper đặt bên cạnh. `StepperActions` + `useStepper` xử lý việc kết nối tiến/lùi/đặt lại (next/back/reset).

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="vi" />

Không có component `<Tab>` riêng biệt. Bạn có thể truyền một mảng `tabs` gồm `{ value, label, content }`, hoặc kết hợp các phần tử con `<TabPanel>` — `<Tabs>` tự tạo thanh tab từ `value` / `label` của từng panel và hiển thị panel đang hoạt động. `onChange` nhận trực tiếp giá trị mới.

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

Các tab không kiểm soát (uncontrolled) sẽ chọn một mục đang được bật. Nếu mọi mục đều bị vô hiệu hóa (`disabled`), sẽ không có panel nào hoạt động. Đối với bản xem trước chỉ đọc hoặc khung nhìn đang chờ hydrate, hãy giữ lựa chọn trong state `value` và `onChange` được kiểm soát (controlled). Nội dung đã chọn vẫn có thể đọc được trong khi `disabled` ngăn thao tác nhập; khi bật lại các tab, lựa chọn đó vẫn được giữ nguyên.

Đối với các tab có thể đóng riêng lẻ, hãy đặt `closable: true` trên từng mục và cung cấp `onClose(value)`. Biểu tượng đóng là một phần của tab đó, và phím **Delete** sẽ yêu cầu đóng khi tab đang được focus. Nhấp vào nút đóng không làm chọn một tab chưa được kích hoạt. `closeDisabled` tạm ngưng việc đóng trong khi vẫn cho phép chọn tab; `closeLabel` cung cấp tên trợ năng đã được bản địa hóa. Các tùy chọn tương tự cũng hoạt động trên các phần tử con `TabPanel`. Việc đóng là một yêu cầu: bên gọi (caller) chịu trách nhiệm xác nhận và gỡ bỏ, cũng như xử lý lựa chọn trong chế độ kiểm soát (controlled mode). Focus sẽ chuyển sang tab khả dụng tiếp theo sau khi gỡ bỏ, hoặc sang tab liền trước khi đóng tab cuối cùng. Khi tất cả các tab đã bị gỡ bỏ, bên gọi nên focus vào nút điều khiển tạo mới hoặc một hành động hợp lý tiếp theo khác. Mặc định các tab vẫn không thể đóng.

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

Bọc nội dung trong `<ScrollSpyProvider>`, đánh dấu từng vùng được theo dõi bằng `<ScrollSpySection id="…">`, và đọc phần đang hiển thị trong khung nhìn từ hook `useScrollSpy()` (`activeId`) để điều khiển thanh điều hướng của riêng bạn. Không có widget điều hướng tích hợp sẵn `<ScrollSpy items={…}>`:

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

Cuộn cửa sổ trở lại đầu trang bất cứ khi nào route thay đổi — truyền `pathname` hiện tại từ router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Component này đặt lại vị trí cuộn khi điều hướng — đây không phải là nút nổi "cuộn lên đầu trang". Để làm nút đó, hãy xem hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="vi" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Tạo kiểu đa trình duyệt cho thao tác cuộn gốc (native scrolling). Trên thiết bị có con trỏ chính xác (fine pointer), con trượt (thumb) sẽ trong suốt khi nhàn rỗi và xuất hiện khi di chuột vào vùng chứa hoặc có focus bàn phím bên trong. Việc hiển thị này không làm thay đổi kích thước của vùng cuộn (scrollport). Thiết bị cảm ứng và chế độ forced-colors vẫn giữ các điều khiển gốc dễ nhận biết.

`autoHide` mặc định là `true`; đặt `autoHide={false}` để con trượt luôn hiển thị. `hideScrollbar` vẫn ẩn thanh cuộn một cách tường minh trong khi vẫn giữ nguyên khả năng cuộn. CSS nền tảng dùng chung mang lại hành vi tương tự cho các vùng overflow lồng nhau.

## Nhập liệu & biểu mẫu {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="vi" />

`Field` là một **namespace** gồm các thành phần nhập liệu tích hợp react-hook-form — bạn sử dụng `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, v.v., chứ không dùng một phần tử `<Field>` đa hình duy nhất. Mỗi trường đọc dữ liệu từ `FormProvider` của react-hook-form bao quanh thông qua `name`:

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

Các thành phần có sẵn bao gồm `Field.Text`, `Field.Select`, `Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`, `Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`, `Field.Slider`, `Field.DatePicker`, `Field.TimePicker`, `Field.DateTimePicker`, `Field.Code`, `Field.Upload`, `Field.Phone`, `Field.CountrySelect`, `Field.Editor`, cùng nhiều thành phần khác.

Mỗi trường văn bản kế thừa các prop của `TextField` từ MUI và bổ sung thêm:

| Prop | Kiểu | Ghi chú |
| ---- | ---- | ------- |
| `name` | `string` | Ánh xạ tới trường trong react-hook-form (bắt buộc) |
| `rules` | `RegisterOptions` | Quy tắc kiểm tra hợp lệ của react-hook-form cho từng trường |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Kế thừa từ MUI `TextField` |

Khi bạn bọc biểu mẫu trong [`<SchemaProvider>`](./forms.md), các thông báo từ schema Zod sẽ được truyền vào từng trường (có hỗ trợ i18n); `rules` dùng để ghi đè theo từng trường.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="vi" />

Một chip trạng thái/danh mục nhỏ (không phải thẻ `<label>` của biểu mẫu HTML). Dùng `color` + `variant` cho các nhãn trạng thái dạng viên thuốc; `StatusLabel` và `BooleanLabel` là các preset dựng sẵn:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Entry point tách biệt là `@omnitron-dev/prism/components/label`. Các biến thể gồm `soft` (mặc định), `filled`, `outlined` và `inverted`. Các nhãn `soft` có màu sẽ đo độ tương phản dựa trên lớp nền bán trong suốt được hòa trộn lên bề mặt `paper` của theme, thay vì chỉ dựa vào màu `paper` đơn thuần. Chúng tự chọn tông màu có độ tương phản tối thiểu 4.5:1 cho chữ nhỏ, sử dụng thang sắc độ mở rộng của Prism khi cần thiết. Cơ chế này cũng xử lý các preset có vai trò sắc độ đảo ngược ở chế độ tối. Các nhãn `inverted` sử dụng bề mặt màu trắng của chúng để làm mốc so sánh.

Màu sắc vẫn gắn với các biến CSS và tiền tố tùy chỉnh của theme. Các bảng màu MUI thuần không có tông màu phù hợp, hoặc màu thương hiệu chỉ có thể phân giải bởi trình duyệt, sẽ quay về dùng màu chữ ngữ nghĩa. `sx` có thể ghi đè cách hiển thị; khi thay đổi màu bề mặt hoặc màu chữ, hãy kiểm tra độ tương phản kết quả. Luôn đi kèm mô tả trạng thái bằng chữ bên cạnh màu sắc và sử dụng cỡ chữ dễ đọc bên trong các biểu diễn trực quan có thu phóng.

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

Khi `debounce > 0`, `onChange` sẽ kích hoạt sau bấy nhiêu mili-giây kể từ lúc người dùng ngừng gõ (hàm nhận chuỗi thô) — giúp bạn không phải tự gắn `useDebouncedValue` ở từng nơi gọi. Nút xóa được tích hợp sẵn. `aria-label` đặt tên cho ô nhập liệu độc lập với placeholder của nó; `clearTooltip` đặt tên cho nút xóa.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="vi" />

`<DateRangePicker>` là một hộp thoại được điều khiển bởi hook `useDateRangePicker` — hãy spread giá trị trả về của hook vào component này (các giá trị ngày có kiểu Day.js):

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

`variant` nhận giá trị `'input'` (mặc định) hoặc `'calendar'`; truyền `translations` để bản địa hóa hộp thoại. Component `<DateRangeInput>` (dạng hai trường nhập liệu trên cùng một dòng) cũng được export kèm theo.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="vi" />

Dành cho các trường nhập thời lượng (TTL, timeout). Giá trị là khoảng thời gian **tính bằng giây** (`null` = vĩnh viễn/không giới hạn):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` nhận giá trị `number | null` (giây). Truyền `labels` để bản địa hóa các chuỗi đơn vị thời gian.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="vi" />

Danh sách thả xuống chọn quốc gia theo chuẩn ISO 3166 có cờ và tìm kiếm. Component này **không kèm tài nguyên tĩnh** — bên sử dụng cung cấp danh sách `options` (và tùy chọn thêm hàm phân giải `getFlagSrc`); Prism không đóng gói sẵn dữ liệu quốc gia:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Giá trị đầu vào và giá trị thay đổi là mã ISO 3166-1 alpha-2 viết thường.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="vi" />

Trình soạn thảo văn bản định dạng phong phú dựa trên TipTap và trình hiển thị chỉ đọc. Prop `toolbar` nhận một **preset** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) hoặc một cấu hình tường minh dạng `{ items: [...] }` — không nhận mảng trần:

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

Các thay đổi được gửi đồng bộ theo từng transaction của trình soạn thảo; hãy debounce các tác vụ lưu trữ hoặc xem trước tốn kém ở phía host, chứ không phải trên bản nháp gốc.

Định dạng lưu trữ là tài liệu JSON của TipTap — dễ dàng chuyển đổi giữa chế độ chỉnh sửa/xem, có thể lập chỉ mục để tìm kiếm toàn văn, và an toàn hơn HTML thô. (Tên export của trình hiển thị là `TipTapRenderer` — lưu ý chữ T viết hoa.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="vi" />

Sử dụng entry point chuyên biệt để hiển thị các tài liệu TipTap đã lưu, Markdown hoặc HTML. Import stylesheet một lần ở điểm khởi đầu của ứng dụng nếu nội dung có chứa mã nguồn được tô sáng cú pháp. Trình hiển thị tự chọn định dạng dựa trên nội dung mà nó nhận vào.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Các prop: `content`, `compact`, `className`, `sx`, `markdownComponents`, và `routerLinkComponent` (truyền một `Link` tích hợp router để giữ các liên kết nội bộ điều hướng ở phía client).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="vi" />

Bảng lệnh kiểu `Cmd+K`. Component tự quản lý trạng thái đóng/mở thông qua `triggerKey` (mặc định là `'k'` + phím meta của nền tảng) — bạn chỉ cần truyền `actions`:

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

Mỗi action có dạng `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`. Hỗ trợ tìm kiếm mờ theo tiêu đề + từ khóa; điều hướng bằng phím mũi tên + Enter; Esc để đóng. Truyền `open` / `onOpenChange` nếu muốn dùng ở chế độ controlled.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="vi" />

Thanh công cụ lọc phía trên các bảng quản trị — hỗ trợ các kiểu bộ lọc `search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range`. Trạng thái được quản lý tập trung: khai báo `filters` (một mảng `FilterConfig[]`), giữ một đối tượng `values` duy nhất và cập nhật thông qua một hàm `onChange` duy nhất:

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

Mỗi bộ lọc có dạng `{ key, type, label, options?, … }`. Module này cũng export `AdminDataTable`, `StatusChip` và `AmountCell` cho các giao diện bảng quản trị. (Không có export `<AdminFilters>` và không có tính năng lưu thành chế độ xem tích hợp sẵn.) Các điều khiển tự xuống dòng trong phạm vi chiều rộng khả dụng. Bộ lọc `search` tự giãn ra để tận dụng khoảng trống dư; các điều khiển chọn và khoảng giá trị tự co lại trước khi bị tràn. Chỉ sử dụng một trường tìm kiếm có debounce cho mỗi thanh công cụ.

Khoảng ngày lưu giá trị vào `<key>From` và `<key>To`; khoảng số lưu vào `<key>Min` và `<key>Max`. Khi cập nhật khoảng ngày, cả hai đầu mút được phát ra trong cùng một lần gọi `onChange`, giữ nguyên các giá trị lọc khác. Một khoảng chỉ điền một đầu, kể cả giá trị số `0`, vẫn được tính là đang kích hoạt và có thể đặt lại. `onReset` cho phép phía host khôi phục các giá trị mặc định riêng.

## Bố cục & tiện ích {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="vi" />

Ngăn kéo cạnh bên — trái, phải, trên, dưới:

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

Dùng `width` cho neo trái/phải và `height` cho neo trên/dưới (không có prop `size` dựng sẵn). Các biến thể thông qua prop `variant`:
- `temporary` (mặc định) — phủ lên trên nội dung, đóng khi nhấp vào nền mờ
- `persistent` — đẩy nội dung sang một bên
- `permanent` — luôn hiển thị

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="vi" />

Một wrapper nội dung xếp chồng theo chiều dọc (khoảng cách `gap` nhất quán giữa các phần, tùy chọn `fill`). Component này **không** render phần tiêu đề hay breadcrumb ở đầu trang — hãy tự ghép `<Breadcrumbs>` + một thẻ tiêu đề phía trên nó, hoặc sử dụng một layout. Đối với breadcrumb, hãy dùng component `<Breadcrumbs>` độc lập (ở phần trên):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="vi" />

Sử dụng `DocSidebar` cho danh sách các trang và `DocSectionNav` cho các tiêu đề mục trong trang hiện tại. Cấp cho mỗi trang một ID ổn định và một `href` để người dùng có thể mở trong tab khác. Truyền ID của trang hiện tại vào `activeId`. Đối với chương chỉ dùng để nhóm các chủ đề, hãy cung cấp `children` và bỏ qua `href`.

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

Với bố cục Lumen tĩnh, `DocSidebar` tự động đăng ký bộ khởi tạo cho trang hiện tại. Một chỉ mục tùy chỉnh cũng có thể dùng hành vi tương tự. Hãy đặt phần tử gốc của nó **bên trong** một thẻ `nav` hoặc `aside` có thể cuộn. Sử dụng tiêu đề và ID của mục đầu tiên ổn định giữa server và client.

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

Lumen thu thập một bộ khởi tạo cho mỗi tài liệu. Cơ chế này tôn trọng tiêu điểm bàn phím, các liên kết neo fragment bên trong thanh bên và thao tác cuộn thủ công của người đọc. Hook phía server trả về một đối tượng rỗng khi không có trình render thu thập hoặc khi bị tắt. Ngay cả khi tắt script, liên kết hiện tại vẫn được đánh dấu và sử dụng được bình thường.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="vi" />

`<Accordion>` được cấu hình qua dữ liệu — truyền vào một mảng `items` (không có component con `<Accordion.Item>`). Mặc định chỉ mở một mục tại một thời điểm; truyền `multiple` để cho phép mở nhiều bảng cùng lúc:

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

Cấu trúc mỗi mục: `{ id, title, subtitle?, content, icon?, disabled? }`. Một wrapper tiện ích `<SimpleAccordion>` cũng được export kèm theo.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="vi" />

Module `animate` export `AnimateBorder` — một `Box` có viền chuyển sắc động — và `MotionLazy`, một provider tải lười các tính năng của framer-motion (không có wrapper hiệu ứng xuất hiện chung kiểu `<Animate type="fade-up">`):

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

Nhúng trực tiếp SVG và áp màu thông qua CSS mask (mặc định dùng `currentColor` — truyền bất kỳ màu CSS nào, ví dụ một token của theme thông qua `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Cho phép bạn đổi màu biểu tượng mà không cần xuất nhiều bản sao theo từng màu.

### Ngăn cài đặt — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="vi" />

Ngăn cài đặt trong ứng dụng (chế độ giao diện, bố cục, bảng màu dựng sẵn). Bọc ứng dụng trong `<SettingsProvider>`, gắn `<SettingsDrawer>` một lần và mở nó thông qua hook `useSettingsDrawer` — không có component `<Settings>` đơn lẻ nào nhận prop `open`/`onClose`:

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

Trạng thái được lưu giữ bởi store cài đặt của Prism (`useSettingsStore` từ `@omnitron-dev/prism/state`) — và được lưu bền vững vào localStorage.

### Nhật ký thay đổi — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="vi" />

Hiển thị dòng thời gian các thay đổi (không có component `<Changelog>` đơn lẻ — hãy kết hợp `<ChangelogTimeline>` cùng các phần tử con `<ChangelogEntry>`):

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

Mỗi component tương tác đều hỗ trợ:

- **Quản lý tiêu điểm** — `useFocusTrap` trong modal/drawer, `useReturnFocus` khi đóng.
- **Điều hướng bằng bàn phím** — hỗ trợ đầy đủ cho menu, tab, stepper, bảng lệnh và lightbox.
- **Vai trò ARIA** — thuộc tính `role` / `aria-*` chính xác.
- **Văn bản cho trình đọc màn hình** — `<VisuallyHidden>` cho các nút chỉ có biểu tượng và chỉ báo trạng thái.
- **Giảm chuyển động** — hiệu ứng chuyển động tuân thủ `prefers-reduced-motion`.

Các nút bấm / ô nhập liệu / ô chọn đều kế thừa nền tảng khả năng truy cập của MUI v9, vốn đạt chuẩn WCAG 2.1 AA ngay khi sử dụng.

## Refs (React 19) {#refs-react-19}

Mỗi component của prism đều bộc lộ phần tử DOM bên dưới thông qua prop `ref` tiêu chuẩn. React 19 truyền `ref` trực tiếp qua props — **không cần lớp bọc `forwardRef`** trung gian nào, và phía sử dụng cũng không cần đến `React.forwardRef`.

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

Các component có bộc lộ imperative handle sẽ gắn kiểu handle thông qua trường `ref?: Ref<HandleType>` trên interface props của chúng — giữ nguyên trải nghiệm gọi gọn gàng và không cần thủ tục `useImperativeHandle` ở phía người dùng.

## Slot props của MUI v9 {#mui-v9-slot-props}

Đối với các component hỗ trợ slot (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), Prism re-export API `slotProps` của MUI v9.
Các dạng cũ `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
vẫn hoạt động để tương thích ngược nhưng sẽ phát ra cảnh báo lỗi thời
(deprecation warning) trong chế độ dev của MUI v9 — hãy chuyển sang
`slotProps={{ input: { … } }}` và tương tự khi bạn chỉnh sửa từng nơi sử dụng.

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

Sử dụng barrel component cho các control bên dưới. Trang [chỉ mục package](../../reference/api-index.mdx) liệt kê các điểm truy cập chuyên biệt cho những tính năng lớn hơn, chẳng hạn như bản đồ và trình soạn thảo nghiên cứu.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Các thành phần được export khác {#also-exported}

Những thành phần này được export từ `@omnitron-dev/prism/components` nhưng
chưa có mục riêng tại đây. Chúng được liệt kê kèm chữ ký thực tế thay vì
ví dụ tự tạo — điểm còn thiếu trước đây chỉ là ghi nhận sự tồn tại của chúng.

### Danh sách và bố cục {#lists-and-layout}

| Component | Signature | Mô tả |
| --------- | --------- | ----- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Danh sách ảo hóa (windowed list) trên `@tanstack/react-virtual`. Tự động đo kích thước từng hàng khi mount, nên **hỗ trợ chiều cao thay đổi** và một hàng có thể mở rộng mà không làm hỏng thanh cuộn. `getKey` phải ổn định — đây là khóa được giữ nguyên khi sắp xếp lại thứ tự. Thiết lập `maxHeight` khi phần tử cha không bị giới hạn chiều cao, ví dụ bên trong một Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Bọc mỗi phần tử con trực tiếp trong một ô lưới |
| `ContentRoot` | styled `div` | Container kiểu chữ mà trình kết xuất nội dung sẽ vẽ vào |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Điều hướng tài liệu](#doclayout) với thanh rail thu gọn tùy chọn |

### Nội dung {#content}

| Component | Signature | Mô tả |
| --------- | --------- | ----- |
| `Markdown` | `{ children, className, … }` | Trình kết xuất Markdown được các trang nội dung sử dụng |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Một emoji từ bộ biểu tượng mà không cần tải toàn bộ dữ liệu của trình chọn |
| `FlagIcon` | `{ code, … }` | Quốc kỳ, tương tự như cách `Field.CountrySelect` sử dụng |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` tự động chuyển sang hiển thị một icon dự phòng khi nguồn ảnh gặp lỗi |

### Phản hồi và lớp phủ {#feedback-and-overlays}

| Component | Signature | Mô tả |
| --------- | --------- | ----- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Cảnh báo nằm ngay trong luồng nội dung thay vì ở cạnh trang. Đối với lỗi biểu mẫu, hãy xem quy ước trong [Biểu mẫu](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar không cần provider — dùng cho bề mặt giao diện không có `<PrismProvider>` ở phía trên |
| `CustomPopover` | `{ … }` | Popover mà `usePopover()` được thiết kế dành riêng cho nó |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Nhóm avatar xếp chồng lên nhau kèm bộ đếm số lượng vượt quá |

### Biểu đồ {#charts}

| Component | Signature | Mô tả |
| --------- | --------- | ----- |
| `ChartLegends` | `{ … }` | Các hàng chú thích, có thể dùng tách biệt khỏi biểu đồ |
| `ChartLoading` | `{ sx, className, type }` | Khung xương tải (skeleton) có hình dạng biểu đồ |

### Thành phần nội bộ của điều hướng {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` và `NavSectionMini`
là API điều hướng chính và đã được trình bày ở trên. Các thành phần cấu tạo
nên chúng — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — được
export để dự án có thể tự xây dựng dạng điều hướng mà bốn cấu hình sẵn
chưa đáp ứng. Chỉ nên dùng đến chúng trong trường hợp đó; các cấu hình sẵn
đã tích hợp sẵn hành vi trợ năng (accessibility).

### Các mục khác {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` và `MapCoverageLayer` có trang tài liệu
riêng: [Bản đồ](./maps.md). Các input `Field.*` nằm trong [Biểu mẫu](./forms.md).

## Tài liệu nghiên cứu {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

`@omnitron-dev/prism/components/research` bổ sung một luồng chuyển đổi bảo toàn mã nguồn từ Markdown → tài liệu định kiểu → React. Import `@omnitron-dev/prism/components/research/styles.css` một lần duy nhất. Module này hỗ trợ GFM, anchor tiêu đề Unicode ổn định, khối cảnh báo (admonition), tab, KaTeX và biểu đồ Mermaid nghiêm ngặt. `parseResearchMarkdown(source, documentId)` trả về cây tài liệu, dàn ý tiêu đề và các thông báo chẩn đoán; thuộc tính của node giữ nguyên vị trí trong mã nguồn.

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

Sử dụng `$...$` / `$$...$$` cho công thức toán học, khối mã `mermaid` cho biểu đồ, và khối mã `prism` chứa `{"type":"quantity","version":1,"props":{"value":3}}` cho widget đã đăng ký. `:::note`, `:::warning`, và `:::tabs` kèm `:::tab{label="..."}` lồng bên trong sử dụng cú pháp directive. Các widget tùy chỉnh là những component React thông thường do ứng dụng chủ (host) quản lý với bước kiểm tra hợp lệ prop theo phiên bản rõ ràng. Mã nguồn tài liệu không thể import JavaScript, đăng ký component hay cấp quyền truy cập. Các registry thuộc về từng tài liệu riêng lẻ, không nằm trong trạng thái toàn tiến trình. `TipTapRenderer` cũng cung cấp `nodeRenderers` và `inheritRegisteredNodes`; các đăng ký toàn cục hiện có vẫn được hỗ trợ mặc định, trong khi `ResearchDocument` tắt tính năng kế thừa này.

HTML thô và các cấu trúc không được hỗ trợ vẫn giữ ở trạng thái trơ (inert) kèm theo thông báo chẩn đoán nguồn. Các engine biểu đồ không được hỗ trợ sẽ giữ nguyên mã nguồn gốc; Pintora không bị diễn giải thành Mermaid. TeX chạy ở chế độ tắt `trust` cùng các giới hạn về mở rộng macro và kích thước. Mã nguồn Mermaid không thể thay đổi cấu hình bộ kết xuất; SVG kết xuất ra được làm sạch (sanitize) và hiển thị dưới dạng ảnh SVG cô lập, bảo toàn các style bố cục mà không chèn CSS do tài liệu kiểm soát vào trang. Các phần tử tương tác và liên kết bị loại bỏ; ranh giới ảnh của trình duyệt vô hiệu hóa việc thực thi script và tải tài nguyên ngoài. Các thay đổi giao diện (theme) được tuần tự hóa. Giới hạn về mã nguồn/AST/block/edge chỉ chặn đầu vào được chấp nhận, **không giới hạn thời gian thực thi**: Mermaid chạy trên main thread của trình duyệt. Các widget do host sở hữu phải tự tuân thủ các chính sách về khả năng truy cập, tài nguyên, mạng và quyền hạn của host. Bộ kết xuất này chỉ cung cấp lớp trình bày, không thực hiện kiểm chứng chứng minh hay xử lý ngữ nghĩa Noesis. Host nắm giữ danh tính phiên bản bất biến, xác minh digest, phân quyền và xuất bản. Các khối không xác định hoặc lỗi sẽ giữ nguyên mã nguồn gốc thay vì giả mạo là đã xác minh thành công.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Một trình soạn thảo khoa học hướng khối (block-oriented) sử dụng Tiptap/ProseMirror và dùng chung hợp đồng Markdown, công thức toán, biểu đồ và widget với `ResearchDocument`.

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

`initialSource` được thiết kế có chủ đích chỉ làm giá trị khởi tạo, không phải chuỗi được điều khiển (controlled string) sau mỗi lần gõ phím. Hãy thay thế React `key` khi tải một ấn bản khác hoặc khi đối soát xung đột một cách tường minh. `onChange` nhận một `ResearchSnapshot` bất biến đồng bộ (`format`, `blocks`, `getSource()`); thao tác lưu không cần chờ cập nhật debounce. Hãy lưu trữ Markdown trả về, không lưu JSON nội bộ của ProseMirror. Host chịu trách nhiệm quản lý các phiên bản, phân quyền, yêu cầu lưu, xung đột và cộng tác.

| Prop | Mục đích |
| ---- | ------- |
| `initialSource` | Markdown khởi tạo. Mã nguồn gốc được giữ nguyên cho các khối không bị chỉnh sửa. |
| `onChange` | Snapshot của transaction; hãy giữ snapshot mới nhất trong một ref để tránh render lại toàn bộ ứng dụng. |
| `ref` | `getSnapshot()` và `focus()`. |
| `readOnly` | Khóa cả các điều khiển lẫn vùng có thể chỉnh sửa. |
| `maxSourceLength` | Giới hạn độ dài mã nguồn tính theo đơn vị mã UTF-16, bị chặn trên bởi giới hạn toàn cục của bộ phân tích research. |
| `labels`, `previewLabels` | Các nhãn điều khiển trình soạn thảo và nhãn xem trước khoa học dùng chung. |
| `widgets` | Registry `ResearchWidgets` tường minh và có phạm vi riêng. |
| `insertions` | Các mẫu chèn khối bổ sung `{ id, label, source, keywords? }` do host cung cấp. |
| `blockControls` | Hiển thị một thanh lề điều khiển khối theo ngữ cảnh (mặc định `true`). Các lệnh bàn phím vẫn hoạt động khi ẩn. |
| `className`, `sx` | Tùy chỉnh giao diện trình bày tương thích với theme. |

Gõ `/` trong một đoạn văn trống để mở bảng chọn chèn khối. Tiêu đề, danh sách, danh sách công việc, mã nguồn, công thức nội dòng và bảng GFM đơn giản đều có cấu trúc chỉnh sửa được. Công thức dạng khối, biểu đồ, widget đã đăng ký và cú pháp không được hỗ trợ sẽ bảo toàn mã nguồn dưới dạng khối nguyên tử kèm bản xem trước khoa học và hộp thoại chỉnh mã nguồn. Thanh lề ngữ cảnh cung cấp thao tác chèn và menu khối tại khối đang được trỏ chuột hoặc chọn. Kéo tay nắm để sắp xếp lại; sử dụng menu trên thiết bị cảm ứng. Nhấn Ctrl/Command + Alt + Up/Down để di chuyển khối hiện tại mà không cần chuột. Cả ba cách đều dùng chung các transaction ProseMirror dựa trên định danh, từ chối các định danh đã cũ và giữ nguyên vị trí con trỏ bên trong đoạn văn được di chuyển. Mỗi thao tác khối rời rạc là một bước hoàn tác (undo) độc lập, tách biệt khỏi việc gõ phím liền kề. Nhãn `blockMenu` và `dragBlock` có thể bản địa hóa. Chỉ một thanh lề duy nhất được gắn cho toàn tài liệu; nội dung khoa học không bị sao chép vào một cây DOM chỉnh sửa thứ hai. Các thao tác sửa toàn bộ tài liệu và sửa mã nguồn khối là những hành động tường minh. Chuyển sang `readOnly` sẽ đóng các hộp thoại chỉnh sửa đang mở và khóa các lệnh transaction. Các ô bảng gộp dòng/cột không được hỗ trợ và các thao tác vượt ngân sách sẽ bị từ chối, không bị làm phẳng hay cắt xén âm thầm.

Các khối không chạm tới sẽ bảo toàn ký tự xuống dòng và cú pháp ban đầu. Các khối được hỗ trợ sau khi chỉnh sửa sẽ được tuần tự hóa với quy tắc thoát ký tự (escaping) Markdown. Đây **không** phải là cam kết bảo toàn chính xác từng byte sau mọi chỉnh sửa: việc dán qua clipboard HTML có thể chuẩn hóa lại Markdown thông thường. Các nguyên tử công thức, mã nguồn khoa học mờ đục và các định dạng được hỗ trợ vẫn được giữ nguyên. Liên kết kiểu tham chiếu, bảng căn lề và các cấu trúc không xác định vẫn là các khối mã nguồn gốc thay vì bị ước lượng làm hỏng cấu trúc. ID khối trong phiên làm việc không phải là ID xuất bản hay trích dẫn ổn định; hãy lưu định danh ấn bản bất biến và bộ định vị nguồn trong mô hình dữ liệu của ứng dụng.

Các bản xem trước khoa học được kích hoạt khi nằm gần khung nhìn (viewport). React không render lại tài liệu cha sau mỗi transaction; quá trình tuần tự hóa các khối không đổi được lưu đệm theo node ProseMirror bất biến. Quá trình tuần tự hóa và kiểm tra hợp lệ cấu trúc vẫn có chi phí tỷ lệ thuận với kích thước tài liệu, và các node view của React cũng tiêu tốn tài nguyên. Hãy đo độ trễ nhập liệu của trình duyệt tách biệt khỏi quá trình phân tích cú pháp hay tuần tự hóa; không có cam kết nào về thời gian chỉnh sửa hằng số hay kích thước tài liệu tùy ý.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

Một bề mặt React Flow có thể cấu hình cho các quan hệ tri thức định kiểu. Mô hình dữ liệu độc lập với tọa độ node của React Flow. Một quan hệ là một node hạng nhất với các lượt xuất hiện đầu vào và đầu ra có thứ tự và tên gọi; nó không bị làm phẳng thành các cạnh nối cặp không liên quan.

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

Component không chứng thực tính đúng đắn của quan hệ. Host quyết định xem nó biểu diễn trích dẫn, giả thuyết, suy dẫn hay một loại quan hệ khác. Các thực thể tham gia lặp lại ở các vai trò khác nhau vẫn được bảo toàn, và đồ thị cho phép có chu trình. Bước kiểm tra dữ liệu đầu vào sẽ từ chối các định danh trùng lặp và tham chiếu treo. ID thực thể và ID quan hệ có không gian tên độc lập với nhau.

| Prop | Mục đích |
| ---- | ------- |
| `data` | `KnowledgeGraphData` chứa các thực thể và quan hệ. |
| `visibleBudget` | Số node thực thể + quan hệ hiển thị tối đa; mặc định 300. |
| `labels` | Các nhãn điều khiển, hướng dẫn và thông báo chẩn đoán đã bản địa hóa. |
| `onSelect` | Sự kiện chọn thực thể hoặc quan hệ, bao gồm cả bỏ chọn. |
| `layout` | Tọa độ do host cung cấp cho một `KnowledgeProjection`. |
| `onLayoutChange` | Tọa độ trực quan sau thao tác kéo; không phải là biến đổi ngữ nghĩa đồ thị. |
| `renderDetails` | Trình kiểm tra (inspector) của host cho đối tượng đang chọn. |
| `height` | Chiều cao bản đồ, mặc định 560px. |
| `edgeLabelGap` | Khoảng cách tối thiểu trong không gian canvas giữa nhãn vai trò đã đo và các node; mặc định 8. |
| `edgeLabelMaxWidth` | Chiều rộng tối đa của nhãn trước khi xuống dòng, tính theo đơn vị canvas; mặc định 240. |
| `className`, `sx` | Tùy chỉnh giao diện và tích hợp theme. |

Chỉ mục có thể tìm kiếm và bản đồ dùng chung trạng thái lựa chọn. Điều khiển mở rộng mở ra một không gian làm việc toàn màn hình dễ tiếp cận trong khi vẫn giữ nguyên lựa chọn và bố cục; phím Escape đóng không gian này lại. Các điều khiển chỉ mục hỗ trợ bàn phím và chế độ xem danh sách cung cấp phương án thay thế cho điều hướng không gian. Một vùng lân cận có giới hạn chỉ tiếp nhận một quan hệ khi có đầy đủ tất cả các điểm đầu cuối của nó. Giao diện báo cáo tường minh các quan hệ bị lược bỏ. Một đồ thị lớn bắt đầu bằng một chỉ mục để người dùng chọn vùng lân cận; việc thiếu một cạnh trên chế độ xem đó không đồng nghĩa với việc không có mối quan hệ. Chỉ truyền dữ liệu đã được cấp quyền: ngân sách trình bày này không phải là kiểm soát truy cập, giới hạn lưu trữ hay giải pháp thay thế cho phân trang phía máy chủ. Lưới mặc định là bố cục khởi đầu tất định, không phải thứ tự nhân quả. Sử dụng `entityNodeId` và `relationNodeId` khi cung cấp tọa độ.

Các nhãn vai trò dùng chung một lớp đặt vị trí dựa trên đo đạc. Mọi lượt xuất hiện có thứ tự đều giữ nguyên toàn bộ văn bản và định danh của nó, kể cả các thực thể tham gia lặp lại. Prism đo khung nhãn đã kết xuất, xuống dòng các vai trò dài và đặt khung cách biệt khỏi các nhãn và node khác. Các nhãn bị dịch chuyển sẽ có một đường dẫn chấm nối về trung điểm đường đi của chính nó. Cách đặt vị trí này mang tính tất định đối với hình học đã đo; nó không khẳng định đây là bố cục tối ưu toàn cục hay mã hóa mức độ ưu tiên ngữ nghĩa thông qua vị trí.

Component tính toán lại vị trí khi đường dẫn, văn bản, phông chữ hoặc kích thước node thay đổi. Thao tác kéo và thu phóng biến đổi cùng một hệ hình học thế giới (world geometry). Điều khiển vừa khung (fit) bao gồm cả các nhãn nằm ngoài biên node; các chỉnh sửa sau đó vẫn giữ nguyên khung nhìn của người dùng. Toàn bộ các cạnh đã được tiếp nhận đều giữ trạng thái gắn kết (mounted) để kỹ thuật loại bỏ theo khung nhìn (viewport culling) không âm thầm làm mất vai trò hay thay đổi vị trí của chúng. `visibleBudget` vẫn giới hạn phép chiếu liên thuộc được tiếp nhận. Chọn một đường nối để kiểm tra quan hệ và danh sách cổng có thứ tự đầy đủ của nó; chỉ mục có thể tìm kiếm vẫn là lựa chọn thay thế bằng bàn phím.

### Lựa chọn engine và phạm vi {#engine-choices-and-scope}

Trình soạn thảo khoa học mở rộng nền tảng Tiptap/ProseMirror sẵn có, tránh tạo ra một mô hình tài liệu thứ hai không tương thích. BlockNote cung cấp trải nghiệm dạng khối dựng sẵn trên ProseMirror; Lexical cung cấp một hệ thống trạng thái trình soạn thảo và plugin khác; Slate/Plate, Milkdown, Editor.js và Quill mang đến các hợp đồng tích hợp khác nhau. Không lựa chọn nào tự động nhanh hơn cho khối lượng công việc này. Hướng đi được chọn giữ thiết kế MUI do host làm chủ của Prism, khả năng bảo toàn Markdown và kết xuất khoa học dưới cùng một hợp đồng. Tài liệu [hướng dẫn tối ưu hiệu năng](https://tiptap.dev/docs/guides/performance) của Tiptap đã định hướng cho các đăng ký transaction và cơ chế kết xuất React cô lập.

React Flow được sử dụng cho các sơ đồ quan hệ tương tác có thể kiểm tra chi tiết. Tài liệu [hướng dẫn tối ưu hiệu năng](https://reactflow.dev/learn/advanced-use/performance) của thư viện này định hướng cho các node component ổn định, các phép chiếu được memoize và các khung nhìn có giới hạn. Các bộ kết xuất Canvas hoặc WebGL như Cytoscape hoặc Sigma vẫn là những lựa chọn khả thi ở cấp host cho các góc nhìn tổng quan gộp nhóm sau khi đã đo đạc quy mô thực tế. Component hiện tại không phải là một canvas triệu node không giới hạn hay một engine suy luận ngữ nghĩa. Cả hai component đều hỗ trợ nhãn, dữ liệu, chính sách và registry mở rộng do ứng dụng sở hữu; không component nào yêu cầu một backend miền cụ thể.

Trình soạn thảo nghiên cứu của Prism là một giao diện được triển khai độc lập trên lõi mở Tiptap/ProseMirror. Nó không bao gồm gói mẫu Notion trả phí của Tiptap. Phong cách tương tác theo khối không phải là định dạng lưu trữ hay mô hình chứng minh. Cộng tác thời gian thực, định danh khối bền vững, bản nháp ngoại tuyến, các lệnh ngữ nghĩa Noesis và kiểm chứng chứng minh đòi hỏi các giao thức tường minh ở phía host và không tự động có sẵn thông qua các điều khiển khối. Bộ kiểm thử chấp nhận trên trình duyệt bao phủ thao tác kéo thực tế, di chuyển bằng bàn phím, bố cục tối hẹp, khả năng truy cập và snapshot mã nguồn tuần tự hóa chính xác. Một mẫu thử nghiệm gõ phím 2000 khối riêng biệt ghi lại thời gian từ `beforeinput` đến frame hoạt ảnh; đây là các phép đo chẩn đoán cục bộ, không phải chỉ số INP thực tế ngoài hiện trường hay tuyên bố là trình soạn thảo nhanh nhất.

## Import component tùy chọn {#opt-in-component-imports}

Console import các component thông qua các entry point riêng biệt của package. Mỗi entry đều có cả JavaScript và file khai báo kiểu trong bản build được phát hành, nhờ đó ứng dụng có thể sử dụng điều hướng, phản hồi người dùng và bảng dữ liệu mà không cần tải bản đồ hay trình soạn thảo rich-text.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Các nhóm component sau đây có thể được import độc lập:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

Sử dụng `@omnitron-dev/prism/core` cho `PrismProvider` và các hook cốt lõi của nó, `@omnitron-dev/prism/layouts` để tổ chức layout, `@omnitron-dev/prism/state` cho store và `@omnitron-dev/prism/auth` cho guard. Bản đồ và trình soạn thảo vẫn giữ nguyên các subpath tường minh hiện có và chỉ cần được tải trên những route sử dụng chúng. Root barrel vẫn duy trì khả năng tương thích, nhưng các import tùy chọn giúp consumer kiểm soát chặt chẽ hơn đồ thị phụ thuộc của mình.

## Xem thêm {#see-also}

- [Blocks](./blocks.md) — các thành phần tổng hợp toàn trang được xây dựng từ các component
- [Layouts](./layouts.md) — các component khung vỏ (shell)
- [Forms](./forms.md) — `<Field>` + biểu mẫu hướng schema
- [Danh mục Hooks](./hooks-catalog.md) — hơn 25 React hook
- [Theme](./theme.md) — màu sắc, kiểu chữ, chế độ tối
