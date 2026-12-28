---
sidebar_position: 3
id: "vi/frontend/prism/blocks"
slug: "/vi/docs/frontend/prism/blocks"
title: "Các Block"
description: "Thành phần tổng hợp toàn trang — đưa vào, điền các slot và triển khai ngay một màn hình."
locale: "vi"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "22d600e497139bb6"
---

# Các Block {#blocks}

Các block nằm ở một cấp cao hơn [bố cục](./layouts.md) và các component.
Chúng là các thành phần tổng hợp ở mức cao hơn — biểu mẫu xác thực + route guard,
bảng điều khiển (dashboard panel) có thể thu gọn, một data-grid hoàn chỉnh — mà bạn chỉ cần đặt
vào một route, kết nối với các callback dữ liệu của mình và đưa vào sử dụng.

Import `AuthBlock`, `DashboardBlock` và `DataGridBlock` từ `@omnitron-dev/prism/blocks`.

## `AuthBlock` — biểu mẫu xác thực + route guard {#authblock}

`AuthBlock` là một **namespace** gồm các biểu mẫu xác thực làm sẵn —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (các component tương tự
cũng được export riêng lẻ dưới tên `LoginForm`,
`RegisterForm`, v.v.). Không có component đơn lẻ nào dạng `<AuthBlock mode="…">` —
hãy render biểu mẫu bạn cần và kết nối hàm `onSubmit` của nó:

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

| Thành phần (namespace) | Export độc lập | Payload khi submit |
| ---------------------- | -------------- | ------------------ |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Các prop chung của biểu mẫu {#common-form-props}

| Prop | Kiểu | Ghi chú |
| ---- | ---- | ------- |
| `onSubmit` | `(data) => Promise<void> \| void` | Hàm xử lý khi submit biểu mẫu |
| `loading` | `boolean` | Vô hiệu hóa và hiển thị trạng thái đang xử lý. Tùy chọn — xem bên dưới |
| `disabled` | `boolean` | Vô hiệu hóa biểu mẫu |
| `schema` | `z.ZodSchema` | Ghi đè schema xác thực Zod tích hợp sẵn |
| `labels` | ghi đè nhãn theo từng trường | Tùy chỉnh i18n / nội dung hiển thị |
| `sx` | `SxProps<Theme>` | Style cho wrapper của biểu mẫu |
| `slotProps` | `{ wrapper, submitButton, textField }` | Ghi đè slot của MUI |

Các biểu mẫu sử dụng react-hook-form + Zod ở bên trong — bạn có sẵn
tính năng xác thực email và báo lỗi ở cấp độ trường nhập liệu.

**Bạn không cần phải truyền `loading` để ngăn việc gửi hai lần (double submit).**
Biểu mẫu sẽ await hàm `onSubmit` của bạn và tự động sử dụng giá trị
`isSubmitting` của react-hook-form, do đó mọi điều khiển đều bị vô hiệu hóa trong suốt
thời gian promise đang chờ xử lý. Chỉ truyền `loading` khi component *cha* giữ một trạng thái
đang chờ mà biểu mẫu không thể thấy — chẳng hạn như một thao tác chuyển hướng chạy sau khi đăng nhập,
nơi nút bấm cần tiếp tục bị vô hiệu hóa ngay cả sau khi `onSubmit` đã hoàn tất.

**Thông báo lỗi từ `onSubmit` được hiển thị sau khi đã lọc an toàn.** Một lỗi bị từ chối (rejection)
sẽ được bắt lại và thông báo của nó được render phía trên biểu mẫu, trừ khi nội dung trông
giống thông tin nội bộ — chẳng hạn như stack frame, mã errno, đoạn truy vấn SQL,
đường dẫn tệp, hoặc giá trị thông tin xác thực bị rò rỉ. Cơ chế này khớp theo *giá trị*, nên
"Mật khẩu phải chứa ít nhất 2 chữ số" và "Token đặt lại đã hết hạn"
sẽ hiển thị tới người dùng; còn `password=hunter2` và JWT thì không.

### Các prop riêng cho từng biểu mẫu {#per-form-props}

| Biểu mẫu | Prop | Ghi chú |
| -------- | ---- | ------- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | Truyền vào schema tích hợp sẵn |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Mặc định 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Số giây trước khi nút Gửi lại được bật lại (mặc định 60) |

Nút gửi lại mã được bảo vệ khỏi cú nhấp thứ hai trong khi yêu cầu đầu tiên vẫn
đang xử lý, vì vậy việc nhấp đúp chỉ gửi một mã thay vì hai — điều này
rất quan trọng đối với endpoint có giới hạn tốc độ (rate-limited), nơi lần thử thứ hai chính là nguyên nhân
khiến người dùng bị khóa khỏi luồng xác thực mà họ đang hoàn tất.

### Route guard {#route-guards}

Block này cũng export các route guard có thể kết hợp (mỗi guard nhận một
hook `useAuth` để bạn có thể gắn store xác thực của riêng mình):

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
được export để phục vụ việc kiểm tra trực tiếp (inline check).

## `<DashboardBlock>` — bảng nội dung có thể thu gọn {#dashboardblock--collapsible-content-panel}

Sử dụng `DashboardBlock` cho một phân vùng có tiêu đề có thể tải, báo lỗi hoặc thu gọn độc lập với các thành phần lân cận. Cung cấp phần nội dung và đặt các lệnh phụ vào `actions`.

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
| `title` / `subtitle` | `string` | Văn bản tiêu đề |
| `icon` | `ReactNode` | Icon ở đầu tiêu đề |
| `actions` | `ReactNode` | Slot góc trên bên phải của phần đầu |
| `children` | `ReactNode` | Phần thân của bảng nội dung |
| `footer` | `ReactNode` | Slot chân trang |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Kiểu hiển thị trực quan |
| `loading` | `boolean` | Hiển thị khung xương đang tải (loading skeleton) |
| `error` | `boolean` | Hiển thị trạng thái lỗi (`errorConfig`) |
| `collapsible` | `boolean` | Bật các điều khiển thu gọn; mặc định `false` |
| `defaultCollapsed` | `boolean` | Trạng thái ban đầu cho block dạng uncontrolled |
| `mountOnEnter` | `boolean` | Mount trong lần mở rộng đầu tiên và giữ lại state ở các lần thu gọn sau |
| `slotProps.header.headingComponent` | `h1` đến `h6` | Chọn cấp độ heading ngữ nghĩa độc lập với kích thước hiển thị |
| `collapsed` / `onCollapseChange` | `boolean` / callback | Trạng thái được kiểm soát (controlled) và các thay đổi được yêu cầu |

Từ Prism 0.4.13, tiêu đề và mũi tên chevron hợp thành một nút duy nhất. Hãy nhấp vào một trong hai, chạm vào hàng tiêu đề, hoặc focus vào nó bằng phím Tab rồi nhấn Enter hoặc Space. Phím Tab sau đó sẽ di chuyển tới các hành động phụ như **Refresh**, giúp giữ nguyên trạng thái hiện tại của bảng. Trình đọc màn hình sẽ đọc tiêu đề và trạng thái mở rộng. Phiên bản này cũng bổ sung thêm `mountOnEnter` và `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent` và
`DashboardBlockFooter` được export để tùy biến kết hợp hoàn toàn,
và `useDashboardBlock` điều khiển trạng thái thu gọn/đang tải.

Khả năng hỗ trợ và trạng thái hoạt động tách biệt nhau: khi không bật `collapsible`, block sẽ luôn
mở rộng, không render nút thu gọn và bỏ qua các hành động thu gọn từ context, ngay cả
khi một trạng thái `collapsed` được truyền vào. Các header tùy chỉnh cũng đọc cùng cờ `collapsible` đó
từ `useDashboardBlockContext`. Một block được bật tính năng này sẽ thu gọn toàn bộ
phần thân của nó, bao gồm cả trạng thái loading, error và empty; phần header của nó vẫn luôn hiển thị.

Sử dụng `defaultCollapsed` cho trạng thái nội bộ, hoặc ghép cặp `collapsed` với
`onCollapseChange` cho trạng thái do bên gọi sở hữu. Callback sẽ báo cáo các thay đổi
được yêu cầu ở cả hai chế độ. Hook công khai cung cấp sẵn các prop trạng thái, vì vậy hãy bật
tính năng thu gọn một cách tường minh khi spread chúng:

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

Các điều khiển bên ngoài có thể sử dụng `actions.expand()`, `actions.collapse()` và
`actions.toggleCollapse()` của hook để cập nhật cùng trạng thái controlled đó.

## `<DataGridBlock>` — bảng có thể lọc / sắp xếp / phân trang {#datagridblock--filterable--sortable--paginated-table}

Đây là block được sử dụng nhiều nhất. Nó bao bọc **MUI X DataGrid** và bổ sung thêm
thanh công cụ, hành động trên hàng, cơ chế chọn hàng, cùng các trạng thái trống/lỗi đằng sau
một prop API duy nhất. Các cột là `GridColDef` của MUI và dữ liệu hàng được truyền
trực tiếp qua prop `rows`:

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
          renderCell: (p) => <span>{fDate(p.value)}</span> },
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

Các cột là những `GridColDef` tiêu chuẩn của MUI X — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter`, v.v.
(Không phải một kiểu `ColumnDef` tự chế riêng.) Khả năng hiển thị cột được kiểm soát thông qua
`columnVisibilityModel` / `onColumnVisibilityChange`, hoặc bộ chuyển đổi
`columnVisibility` trên thanh công cụ. Các thanh công cụ tùy chỉnh hoặc component con trong slot bên trong
`<DataGridBlock>` có thể đọc trạng thái của grid thông qua `useDataGridBlockContext()` từ
`@omnitron-dev/prism/blocks`.

### Hành động trên hàng {#row-actions}

`rowActions` được render trong một menu theo từng hàng — mỗi hành động có key riêng và nhận
vào dữ liệu hàng + sự kiện:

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

Các hành động hỗ trợ `disabled` / `hidden` (kiểu boolean hoặc `(row) =>
boolean`), `color` và `divider`. (Không có trường
`confirm` tích hợp sẵn — hãy tự mở `<ConfirmDialog>` của bạn từ `onClick`.)

### Chọn hàng & thao tác hàng loạt {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` trả về `GridRowSelectionModel` của MUI; hãy điều khiển
thanh tác vụ hàng loạt của riêng bạn từ lựa chọn đó.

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

Đối với việc phân trang/sắp xếp/lọc do server điều khiển, hãy sử dụng
hook `useDataGridBlock`: truyền vào một hàm `fetcher` và spread giá trị trả về của nó
lên block (chế độ phân trang phía server):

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
`filterModel.quickFilterValues`. Các grid phía client sẽ lọc hàng ngay lập tức
sau khoảng thời gian debounce. Các grid phía server truyền những từ khóa tương tự tới fetcher,
với `quickFilterValue` có sẵn dưới dạng chuỗi văn bản đã ghép nối. Hãy chuyển tiếp
`signal` của yêu cầu tới HTTP client của bạn để hủy bỏ các tác vụ đã bị thay thế. Grid sẽ chỉ hiển thị
phản hồi mới nhất, ngay cả khi server hoàn thành một yêu cầu cũ hơn
sau đó. Nhấn Escape để xóa nội dung tìm kiếm. Truyền `toolbar={{ show: false }}` để ẩn thanh công cụ.

Hook này cũng trả về `refresh()` và `reset()`. Đối với dữ liệu phía
client, chỉ cần truyền toàn bộ mảng `rows` và sử dụng chế độ phân trang
mặc định (`'client'`).

## Khi nào nên dùng block và khi nào tự kết hợp component {#when-to-use-a-block-vs-compose-your-own}

| Nên dùng block khi… | Nên tự kết hợp component khi… |
| ------------------- | ----------------------------- |
| Màn hình khớp với một mẫu chuẩn | Bố cục khác với mẫu có sẵn |
| Bạn muốn sự nhất quán trên nhiều màn hình tương tự | Màn hình mang tính đặc thù riêng |
| Tốc độ lặp và phát triển quan trọng hơn quyền kiểm soát chi tiết | Độ chính xác từng pixel quan trọng hơn tốc độ |
| Bạn đang xây dựng giao diện quản trị / vận hành | Bạn đang xây dựng trang tiếp thị / giới thiệu sản phẩm |

Các block là sự kết hợp của những component + hook công khai, vì vậy
việc tách ra dùng riêng rất nhẹ nhàng. Nếu nhu cầu vượt quá `<DataGridBlock>`, bạn có thể hạ xuống dùng
trực tiếp `<DataGrid>` của MUI X (hoặc `<FilterToolbar>` + `<Table>` của
Prism) mà không làm thay đổi phần còn lại của trang.

## Import theo subpath {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Entry point chỉ chứa guard {#guard-only-entry-point}

Sử dụng `@omnitron-dev/prism/auth` khi bạn cần các guard mà không kéo theo các dependency của biểu mẫu hoặc bố cục:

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

Entry này export `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` và các kiểu dữ liệu của chúng. Các guard hoạt động độc lập với router. Hãy cung cấp một hook xác thực được hậu thuẫn bởi phiên làm việc của ứng dụng và chính sách hiện tại của server. `RoleBasedGuard` đánh giá quyền truy cập trong quá trình render, do đó các component con đã bị thu hồi quyền không thể xuất hiện trong một lần render cũ (stale render) trong lúc effect đang cập nhật state. UI guard không bao giờ thay thế cho cơ chế phân quyền ở backend.

Omnitron sử dụng entry này cùng với [các capability dẫn xuất từ RPC](../../omnitron/access.md), giúp duy trì cùng một chính sách vai trò (role policy) trên cả Console và CLI.

## Xem thêm {#see-also}

- [Danh mục component](./components.md) — các thành phần cấu tạo nên block
- [Bố cục](./layouts.md) — các khung vỏ chứa block
- [Biểu mẫu](./forms.md) — `<AuthBlock>` sử dụng các thành phần cơ bản này
