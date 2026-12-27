---
sidebar_position: 3
id: "vi/frontend/prism/blocks"
slug: "/vi/docs/frontend/prism/blocks"
title: "Khối giao diện"
description: "Các tổ hợp toàn trang — đặt vào route, điền các slot và hoàn thiện ngay một màn hình."
locale: "vi"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "776a5541088ddb55"
---

# Khối giao diện {#blocks}

Khối giao diện (Blocks) nằm ở tầng cao hơn một bậc so với [bố cục](./layouts.md) và các component.
Đây là những tổ hợp cấp cao hơn — biểu mẫu xác thực + route guard,
bảng điều khiển có thể thu gọn, hay bảng dữ liệu đầy đủ — để bạn
đưa vào một route, nối với các callback dữ liệu của mình và triển khai ngay.

Import `AuthBlock`, `DashboardBlock` và `DataGridBlock` từ `@omnitron-dev/prism/blocks`.

## `AuthBlock` — biểu mẫu xác thực + route guard {#authblock}

`AuthBlock` là một **namespace** chứa các biểu mẫu xác thực dựng sẵn —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (các component
tương tự cũng được export riêng lẻ dưới tên `LoginForm`,
`RegisterForm`, v.v.). Không có một component `<AuthBlock mode="…">`
duy nhất nào — hãy render biểu mẫu bạn cần và gắn handler `onSubmit` cho nó:

```tsx
import { AuthBlock } from '@omnitron-dev/prism/blocks';

function SignInPage() {
  return (
    <AuthBlock.Login
      onSubmit={async ({ email, password, rememberMe }) => {
        await authService.signIn({ email, password });
        navigate('/');
      }}
      showRememberMe
      showForgotPassword
      onForgotPassword={() => navigate('/recover')}
      showSocialLogin
      socialProviders={[
        { id: 'google', name: 'Google', icon: <GoogleIcon />, onClick: oauthGoogle },
        { id: 'github', name: 'GitHub', icon: <GithubIcon />, onClick: oauthGithub },
      ]}
    />
  );
}
```

<PrismExample example="auth-login" deferred="true" hydrate="visible" locale="vi" />

### Các biểu mẫu {#the-forms}

| Thành viên (namespace) | Export riêng lẻ | Payload khi submit |
| ---------------------- | --------------- | ------------------ |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Các prop dùng chung của biểu mẫu {#common-form-props}

| Prop | Kiểu | Ghi chú |
| ---- | ---- | ------- |
| `onSubmit` | `(data) => Promise<void> \| void` | Hàm xử lý submit cho biểu mẫu |
| `loading` | `boolean` | Vô hiệu hóa + hiển thị tiến trình. Tùy chọn — xem bên dưới |
| `disabled` | `boolean` | Vô hiệu hóa biểu mẫu |
| `schema` | `z.ZodSchema` | Ghi đè schema xác thực Zod tích hợp sẵn |
| `labels` | ghi đè nhãn theo từng trường | Tùy biến i18n / nội dung hiển thị |
| `sx` | `SxProps<Theme>` | Style cho phần tử bọc (wrapper) của biểu mẫu |
| `slotProps` | `{ wrapper, submitButton, textField }` | Ghi đè các slot của MUI |

Các biểu mẫu sử dụng react-hook-form + Zod ở bên trong — bạn có sẵn
tính năng kiểm tra email và báo lỗi ở cấp độ từng trường.

**Bạn không cần phải truyền `loading` để ngăn việc submit hai lần.**
Biểu mẫu tự động await hàm `onSubmit` của bạn và dựa vào `isSubmitting`
của chính react-hook-form, vì vậy mọi điều khiển đều bị vô hiệu hóa
trong suốt thời gian promise đang chờ xử lý. Chỉ truyền `loading` khi
component *cha* giữ một trạng thái chờ mà biểu mẫu không thể nhìn
thấy — ví dụ như một lệnh chuyển hướng chạy sau khi đăng nhập, nơi
nút bấm cần tiếp tục bị vô hiệu hóa sau khi `onSubmit` đã hoàn tất.

**Thông báo lỗi từ `onSubmit` sẽ được hiển thị sau khi lọc an toàn.**
Một lỗi bị reject sẽ được bắt lại và hiển thị thông báo ở phía trên
biểu mẫu, trừ khi nội dung đó trông giống dữ liệu nội bộ — chẳng hạn
như stack frame, mã errno, đoạn truy vấn SQL, đường dẫn tệp hoặc giá
trị thông tin xác thực bị rò rỉ. Cơ chế này khớp theo *giá trị*, nên các
thông báo như "Password must contain at least 2 digits" và "Reset token
expired" vẫn tới được người dùng; còn `password=hunter2` hay một chuỗi
JWT thì không.

### Prop riêng cho từng biểu mẫu {#per-form-props}

| Biểu mẫu | Prop | Ghi chú |
| -------- | ---- | ------- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | Truyền vào schema tích hợp sẵn |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Mặc định là 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Số giây trước khi nút Gửi lại (Resend) được bật lại (mặc định 60) |

Nút gửi lại được bảo vệ chống bấm đúp khi yêu cầu đầu tiên vẫn đang mở,
nhờ vậy thao tác nhấp đúp chỉ gửi một mã thay vì hai — điều này rất quan
trọng đối với các endpoint có giới hạn tốc độ (rate-limit), nơi lần thử
thứ hai có thể khiến người dùng bị khóa khỏi quy trình mà họ đang hoàn tất.

### Route guards {#route-guards}

Khối này cũng export các route guard có thể kết hợp được (mỗi guard nhận
một hook `useAuth` để bạn gắn store xác thực của riêng mình):

```tsx
import { AuthGuard, GuestGuard, RoleBasedGuard }
  from '@omnitron-dev/prism/blocks';

<AuthGuard useAuth={useAuth} onUnauthenticated={() => navigate('/sign-in')}>
  <Dashboard />
</AuthGuard>

<RoleBasedGuard
  useAuth={useAuth}
  roles={['admin', 'moderator']}
  roleMatchStrategy="any"
  accessDeniedComponent={<Forbidden />}
>
  <AdminPanel />
</RoleBasedGuard>
```

Các hàm trợ giúp `hasRole` / `hasPermission` / `createConditionalRender`
cũng được export để dùng cho các kiểm tra trực tiếp trong component.

## `<DashboardBlock>` — bảng nội dung có thể thu gọn {#dashboardblock--collapsible-content-panel}

Dùng `DashboardBlock` cho một phân vùng có tiêu đề cần tải dữ liệu, báo lỗi hoặc thu gọn độc lập với các phần xung quanh. Cung cấp phần nội dung và đặt các lệnh phụ vào `actions`.

```tsx
import Button from '@mui/material/Button';
import { DashboardBlock } from '@omnitron-dev/prism/blocks';

function RequestsPanel({ count, loading, onRefresh }: {
  count: number;
  loading: boolean;
  onRefresh: () => void;
}) {
  return (
    <DashboardBlock
      title="Requests"
      subtitle="Last 24 hours"
      actions={<Button onClick={onRefresh}>Refresh</Button>}
      loading={loading}
      collapsible
    >
      {count.toLocaleString()} requests
    </DashboardBlock>
  );
}
```

<PrismExample example="dashboard-block" deferred="true" hydrate="visible" locale="vi" />

| Prop | Kiểu | Mục đích |
| ---- | ---- | -------- |
| `title` / `subtitle` | `string` | Văn bản phần đầu (header) |
| `icon` | `ReactNode` | Biểu tượng đứng đầu header |
| `actions` | `ReactNode` | Slot góc trên bên phải của header |
| `children` | `ReactNode` | Thân của bảng |
| `footer` | `ReactNode` | Slot phần chân (footer) |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Kiểu hiển thị trực quan |
| `loading` | `boolean` | Hiển thị skeleton đang tải |
| `error` | `boolean` | Hiển thị trạng thái lỗi (`errorConfig`) |
| `collapsible` | `boolean` | Bật điều khiển thu gọn; mặc định là `false` |
| `defaultCollapsed` | `boolean` | Trạng thái ban đầu cho khối không kiểm soát (uncontrolled) |
| `mountOnEnter` | `boolean` | Mount khi mở rộng lần đầu và giữ nguyên state ở các lần thu gọn sau |
| `slotProps.header.headingComponent` | `h1` đến `h6` | Chọn cấp độ thẻ tiêu đề ngữ nghĩa độc lập với kích thước hiển thị |
| `collapsed` / `onCollapseChange` | `boolean` / callback | Trạng thái được kiểm soát (controlled) và các thay đổi được yêu cầu |

Từ Prism 0.4.13, tiêu đề và biểu tượng mũi tên (chevron) hợp thành một nút duy nhất. Bạn có thể nhấp vào một trong hai, chạm vào hàng tiêu đề, hoặc focus bằng phím Tab rồi nhấn Enter hoặc Space. Phím Tab sau đó sẽ di chuyển đến các thao tác phụ như **Refresh**, những thao tác này giữ nguyên trạng thái đóng/mở hiện tại của bảng. Trình đọc màn hình (screen reader) sẽ đọc tiêu đề cùng trạng thái mở rộng. Phiên bản này cũng bổ sung thêm `mountOnEnter` và `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent` và
`DashboardBlockFooter` được export để tùy biến bố cục hoàn toàn,
còn `useDashboardBlock` điều khiển trạng thái thu gọn/tải dữ liệu.

Khả năng hỗ trợ (capability) và trạng thái (state) được tách biệt: khi không bật `collapsible`, khối vẫn luôn mở rộng, không render nút thu gọn và bỏ qua các thao tác thu gọn từ context, ngay cả khi có truyền vào trạng thái thu gọn. Header tùy chỉnh đọc cùng cờ `collapsible` này từ `useDashboardBlockContext`. Khi đã bật, khối sẽ thu gọn toàn bộ phần thân, bao gồm cả các trạng thái đang tải, lỗi và rỗng; phần header vẫn luôn khả dụng.

Dùng `defaultCollapsed` cho trạng thái nội bộ, hoặc kết hợp `collapsed` với
`onCollapseChange` khi trạng thái do component gọi bên ngoài quản lý. Callback này báo cáo các thay đổi được yêu cầu trong cả hai chế độ. Hook công khai cung cấp sẵn các prop trạng thái, vì vậy hãy bật khả năng thu gọn một cách tường minh khi spread chúng:

```tsx
import { DashboardBlock, useDashboardBlock } from '@omnitron-dev/prism/blocks';

function ActivityPanel() {
  const { blockProps } = useDashboardBlock({ defaultCollapsed: false });
  return (
    <DashboardBlock title="Activity" collapsible {...blockProps}>
      <ActivityFeed />
    </DashboardBlock>
  );
}
```

Các điều khiển bên ngoài có thể gọi `actions.expand()`, `actions.collapse()` và
`actions.toggleCollapse()` từ hook để cập nhật chính trạng thái được kiểm soát đó.

## `<DataGridBlock>` — bảng có lọc / sắp xếp / phân trang {#datagridblock--filterable--sortable--paginated-table}

Đây là khối được sử dụng nhiều nhất. Nó bọc **MUI X DataGrid** và bổ sung
thanh công cụ, thao tác theo hàng, chọn hàng và các trạng thái rỗng/lỗi phía sau
một API prop thống nhất. Các cột sử dụng `GridColDef` của MUI và các hàng
được truyền trực tiếp qua prop `rows`:

```tsx
import { DataGridBlock } from '@omnitron-dev/prism/blocks';

type UserRow = { id: string; email: string; role: string; status: string; createdAt: string };

function UsersPage({ users, loading }: { users: UserRow[]; loading: boolean }) {
  return (
    <DataGridBlock<UserRow>
      rows={users}
      getRowId={(row) => row.id}
      loading={loading}
      columns={[
        { field: 'email',  headerName: 'Email', flex: 1, sortable: true },
        { field: 'role',   headerName: 'Role' },
        { field: 'status', headerName: 'Status',
          renderCell: (p) => <StatusChip status={p.value} /> },
        { field: 'createdAt', headerName: 'Created',
          renderCell: (p) => <DateCell value={p.value} /> },
      ]}
      onRowClick={(params) => navigate(`/users/${params.id}`)}
      rowActions={[
        { key: 'edit',   label: 'Edit',   icon: <EditIcon />,  onClick: (row) => navigate(`/users/${row.id}/edit`) },
        { key: 'remove', label: 'Remove', icon: <TrashIcon />, color: 'error', onClick: handleRemove },
      ]}
      selection={{ enabled: true, checkboxSelection: true }}
      onSelectionChange={(model) => setSelected(model)}
      toolbar={{
        quickFilter:      { enabled: true, placeholder: 'Search by email' },
        export:           { csv: true },
        columnVisibility: { enabled: true },
        densitySelector:  true,
      }}
      pagination={{ defaultPageSize: 25, pageSizeOptions: [25, 50, 100] }}
      empty={{
        title:       'No users yet',
        description: 'Invite your first user.',
        action:      { label: 'Invite', onClick: onInvite },
      }}
    />
  );
}
```

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="vi" />

### Các cột {#columns}

Các cột là `GridColDef` tiêu chuẩn của MUI X — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter`, v.v.
(Không phải một kiểu `ColumnDef` riêng biệt.) Khả năng ẩn/hiện cột được
kiểm soát qua `columnVisibilityModel` / `onColumnVisibilityChange`, hoặc
qua nút bật/tắt `columnVisibility` trên thanh công cụ.

### Thao tác theo hàng {#row-actions}

`rowActions` được render trong menu của từng hàng — mỗi thao tác đều
có key và nhận dữ liệu hàng + sự kiện:

```tsx
rowActions={[
  { key: 'edit',   label: 'Edit',   icon: <EditIcon />,  onClick: (row, e) => { /* … */ } },
  { key: 'view',   label: 'View',   icon: <EyeIcon />,   onClick: (row, e) => { /* … */ } },
  { key: 'remove', label: 'Remove', icon: <TrashIcon />, color: 'error',
    disabled: (row) => row.locked,
    divider: true,
    onClick: (row, e) => { /* … */ },
  },
]}
```

Các thao tác hỗ trợ `disabled` / `hidden` (boolean hoặc `(row) =>
boolean`), `color` và `divider`. (Không có trường `confirm` tích hợp
sẵn — hãy tự mở `<ConfirmDialog>` của bạn từ `onClick`.)

### Chọn hàng & thao tác hàng loạt {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` trả về `GridRowSelectionModel` của MUI; hãy điều khiển
thanh thao tác hàng loạt của riêng bạn dựa trên lựa chọn đó.

### Cấu hình thanh công cụ {#toolbar-config}

```typescript
interface DataGridToolbarConfig {
  show?:             boolean;
  quickFilter?:      { enabled?, placeholder?, debounceMs? };
  export?:           { csv?, excel?, print?, fileName? };
  columnVisibility?: { enabled?, defaultModel? };
  densitySelector?:  boolean;
  actions?:          ReactNode;          // custom toolbar actions
  startContent?:     ReactNode;          // left-aligned custom content
  endContent?:       ReactNode;          // right-aligned custom content
}
```

### Dữ liệu phía server — `useDataGridBlock` {#server-side-data--usedatagridblock}

Đối với việc phân trang/sắp xếp/lọc do server điều khiển, hãy dùng
hook `useDataGridBlock`: truyền vào một `fetcher` và spread kết quả trả về
lên khối (chế độ phân trang server):

```tsx
import { DataGridBlock, useDataGridBlock } from '@omnitron-dev/prism/blocks';

function UsersPage() {
  const grid = useDataGridBlock({
    fetcher: async ({ page, pageSize, sortModel, filterModel, quickFilterValue }) => {
      const res = await usersService.list({ page, pageSize, sortModel, filterModel, q: quickFilterValue });
      return { rows: res.items, total: res.total };   // DataGridFetchResult
    },
    initialPageSize: 25,
  });

  return (
    <DataGridBlock
      columns={columns}
      rows={grid.rows}
      loading={grid.loading}
      pagination={{ mode: 'server', rowCount: grid.total }}
      paginationModel={grid.paginationModel}
      onPaginationChange={grid.onPaginationChange}
      sortModel={grid.sortModel}
      onSortChange={grid.onSortChange}
      filterModel={grid.filterModel}
      onFilterChange={grid.onFilterChange}
    />
  );
}
```

Thanh công cụ áp dụng các từ khóa tìm kiếm phân tách bằng dấu cách vào
`filterModel.quickFilterValues`. Bảng dữ liệu phía client lọc các hàng ngay sau
khoảng thời gian debounce. Bảng dữ liệu phía server truyền các từ khóa tương tự tới `fetcher`,
kèm theo `quickFilterValue` ở dạng chuỗi đã ghép. Hãy chuyển tiếp `signal` của yêu cầu
tới HTTP client của bạn để hủy các tác vụ đã bị thay thế. Bảng chỉ hiển thị
phản hồi mới nhất, ngay cả khi server hoàn tất một yêu cầu cũ hơn
sau đó. Nhấn Escape để xóa nội dung tìm kiếm. Truyền `toolbar={{ show: false }}` để ẩn thanh công cụ.

Hook này cũng trả về `refresh()` và `reset()`. Đối với dữ liệu phía
client, bạn chỉ cần truyền đầy đủ mảng `rows` và dùng chế độ
phân trang mặc định (`'client'`).

## Khi nào nên dùng block so với tự lắp ghép {#when-to-use-a-block-vs-compose-your-own}

| Nên dùng một block khi… | Nên tự lắp ghép component khi… |
| ----------------------- | ------------------------------ |
| Màn hình tuân theo một mẫu chuẩn | Bố cục khác với mẫu có sẵn |
| Bạn muốn sự nhất quán trên nhiều màn hình tương tự | Màn hình mang tính đặc thù riêng |
| Tốc độ lặp và phát triển quan trọng hơn quyền kiểm soát chi tiết | Độ chính xác từng pixel quan trọng hơn tốc độ |
| Bạn đang xây dựng giao diện quản trị / vận hành | Bạn đang xây dựng trang tiếp thị / giới thiệu sản phẩm |

Các block là sự kết hợp của những component và hook công khai, nên
việc tách ra dùng riêng rất ít tốn kém. Nếu nhu cầu vượt quá `<DataGridBlock>`, hãy chuyển xuống dùng
trực tiếp `<DataGrid>` của MUI X (hoặc `<FilterToolbar>` + `<Table>` của
Prism) mà không cần thay đổi phần còn lại của trang.

## Import theo subpath {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Điểm nhập chỉ dành cho guard {#guard-only-entry-point}

Sử dụng `@omnitron-dev/prism/auth` khi bạn cần các guard mà không kéo theo phụ thuộc của biểu mẫu hay bố cục:

```tsx
import { RoleBasedGuard, hasPermission, type AuthState } from '@omnitron-dev/prism/auth';

function TerminalArea() {
  return (
    <RoleBasedGuard useAuth={useConsoleAuthorization} permissions={['OmnitronTerminal.open']}
      loadingComponent={<p>Checking access…</p>}
      accessDeniedComponent={<p>Access unavailable</p>}>
      <TerminalWorkspace />
    </RoleBasedGuard>
  );
}
```

Điểm nhập này export `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` và các kiểu dữ liệu của chúng. Các guard không phụ thuộc vào router. Hãy cung cấp một hook xác thực gắn với phiên làm việc của ứng dụng và chính sách hiện tại của server. `RoleBasedGuard` đánh giá quyền cấp phép ngay trong lúc render, nên các component con đã bị thu hồi quyền không thể xuất hiện trong một lần render cũ khi effect đang cập nhật state. Các guard ở tầng UI không bao giờ thay thế được việc phân quyền ở backend.

Omnitron sử dụng điểm nhập này cùng với [các capability dẫn xuất từ RPC](../../omnitron/access.md), giữ nguyên cùng một chính sách vai trò trên cả Console và CLI.

## Xem thêm {#see-also}

- [Danh mục component](./components.md) — những thành phần tạo nên
  các block
- [Bố cục](./layouts.md) — bộ khung chứa các block
- [Biểu mẫu](./forms.md) — các thành phần cơ sở mà `<AuthBlock>` sử dụng
