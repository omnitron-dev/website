---
sidebar_position: 3
id: "vi/frontend/prism/blocks"
slug: "/vi/docs/frontend/prism/blocks"
title: "Các Block"
description: "Các tổ hợp toàn trang — đặt vào, điền các slot và hoàn thiện một màn hình."
locale: "vi"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "bc5ba640b872dcbb"
---

# Các Block {#blocks}

Các block nằm ở một tầng cao hơn [các layout](./layouts.md) và component.
Chúng là các tổ hợp ở mức cao hơn — form xác thực + guard, panel bảng điều khiển
có thể thu gọn, bảng dữ liệu đầy đủ — để bạn đưa vào một route,
nối với các callback dữ liệu của mình và triển khai.

Import `AuthBlock`, `DashboardBlock` và `DataGridBlock` từ `@omnitron-dev/prism/blocks`.

## `AuthBlock` — các form xác thực + route guard {#authblock}

`AuthBlock` là một **namespace** chứa các form xác thực dựng sẵn —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (các component này
cũng được export riêng lẻ dưới tên `LoginForm`, `RegisterForm`, v.v.).
Không có component đơn lẻ `<AuthBlock mode="…">` — hãy render form bạn cần
và nối với `onSubmit` của nó:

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

### Các form {#the-forms}

| Thành viên (namespace) | Export riêng lẻ | Payload khi submit |
| ---------------------- | --------------- | ------------------ |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Các prop chung của form {#common-form-props}

| Prop | Kiểu | Ghi chú |
| ---- | ---- | ------- |
| `onSubmit` | `(data) => Promise<void> \| void` | Hàm xử lý submit cho form |
| `loading` | `boolean` | Vô hiệu hóa + hiển thị tiến trình. Tùy chọn — xem bên dưới |
| `disabled` | `boolean` | Vô hiệu hóa form |
| `schema` | `z.ZodSchema` | Ghi đè cơ chế kiểm tra hợp lệ Zod tích hợp sẵn |
| `labels` | ghi đè nhãn theo từng trường | Tùy biến i18n / nội dung chữ |
| `sx` | `SxProps<Theme>` | Style cho phần bao bọc form |
| `slotProps` | `{ wrapper, submitButton, textField }` | Ghi đè slot của MUI |

Các form sử dụng react-hook-form + Zod ở bên trong — bạn có sẵn
kiểm tra hợp lệ email và lỗi theo từng trường.

**Bạn không cần truyền `loading` để ngăn việc submit hai lần.**
Form tự `await` hàm `onSubmit` của bạn và dựa vào `isSubmitting`
của chính react-hook-form, vì vậy mọi control đều bị vô hiệu hóa trong suốt
thời gian promise đang chờ xử lý. Chỉ truyền `loading` khi *component cha*
nắm giữ một trạng thái chờ mà form không thể thấy — chẳng hạn như
chuyển hướng chạy sau khi đăng nhập, nơi nút bấm cần giữ trạng thái
vô hiệu hóa ngay cả sau khi `onSubmit` đã hoàn tất.

**Thông báo lỗi từ `onSubmit` được hiển thị sau khi làm sạch.**
Lỗi reject sẽ được bắt và thông điệp của nó được render phía trên form,
trừ khi nó trông giống thông tin nội bộ — như stack frame, mã errno,
đoạn SQL, đường dẫn tệp hoặc giá trị thông tin xác thực bị rò rỉ.
Cơ chế này khớp theo *giá trị*, nên "Password must contain at least 2 digits"
và "Reset token expired" vẫn tới được người dùng; còn `password=hunter2`
và một JWT thì không.

### Các prop theo từng form {#per-form-props}

| Form | Prop | Ghi chú |
| ---- | ---- | ------- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` và `showForgotPassword` mặc định là `true` |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` mặc định là `false`; `requireTerms` mặc định là `true` |
| Register / ResetPassword | `minPasswordLength` | Truyền vào schema tích hợp sẵn (mặc định `8`) |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Mặc định 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Số giây trước khi nút Gửi lại được bật lại (mặc định 60) |

Nút gửi lại được bảo vệ chống bấm lần thứ hai trong khi yêu cầu đầu tiên
vẫn đang mở, nhờ đó việc nhấp đúp chỉ gửi một mã thay vì hai — điều này
rất quan trọng với endpoint có giới hạn tốc độ (rate-limit), nơi lần thử
thứ hai chính là thứ khiến người dùng bị khóa khỏi luồng họ đang hoàn tất.

### Các route guard {#route-guards}

Block này cũng export các route guard có thể kết hợp (mỗi guard nhận
một hook `useAuth` để bạn gắn auth store của riêng mình):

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

`AuthGuard` cũng nhận `loadingComponent` và `unauthenticatedComponent`;
`GuestGuard` nhận `loadingComponent`, `onAuthenticated` và
`authenticatedComponent`; và `RoleBasedGuard` nhận thêm
`permissionStrategy` (`'any' | 'all'`, mặc định `'all'`),
`requireEmailVerified` (mặc định `false`) và `onAccessDenied` (được gọi với
`'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`).

Các hàm hỗ trợ `hasRole`, `hasPermission` và `createConditionalRender`
được export để kiểm tra nội tuyến. `hasRole` và `hasPermission` áp dụng
cơ chế fail-closed: truyền vào một mảng yêu cầu rỗng (`[]`) luôn trả về `false`.

## `<DashboardBlock>` — panel nội dung có thể thu gọn {#dashboardblock--collapsible-content-panel}

Dùng `DashboardBlock` cho một phần có tiêu đề tự tải, xử lý lỗi hoặc thu gọn độc lập với các phần lân cận. Cung cấp nội dung chính và đặt các lệnh phụ vào `actions`.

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
| `title` / `subtitle` | `string` | Văn bản phần đầu |
| `icon` | `ReactNode` | Biểu tượng đầu dòng ở phần đầu |
| `actions` | `ReactNode` | Slot góc trên bên phải phần đầu |
| `children` | `ReactNode` | Phần thân panel |
| `footer` | `ReactNode` | Slot chân trang |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Kiểu hiển thị trực quan |
| `loading` | `boolean` | Hiển thị skeleton đang tải |
| `loadingConfig` | `LoadingConfig` | Ghi đè skeleton/loader (`skeleton`, `skeletonRows`, `loadingComponent`) |
| `error` | `boolean` | Hiển thị trạng thái lỗi (`errorConfig`) |
| `errorConfig` | `ErrorConfig` | Cấu hình UI lỗi (`message`, `onRetry`, `errorComponent`) |
| `empty` | `boolean` | Hiển thị trạng thái trống (`emptyConfig`) |
| `emptyConfig` | `EmptyConfig` | Cấu hình UI trống (`title`, `description`, `icon`, `action`, `emptyComponent`) |
| `labels` | `DashboardBlockLabels` | Ghi đè nội dung chữ (`error`, `retry`, `expand`, `collapse`) |
| `catchErrors` | `boolean` | Bọc phần thân trong một `<ErrorBoundary>` nội bộ kèm nút thử lại; mặc định `true` |
| `disablePadding` | `boolean` | Bỏ phần đệm thân panel; mặc định `false` |
| `footerDivider` | `boolean` | Render đường phân cách phía trên `footer`; mặc định `true` |
| `collapsible` | `boolean` | Bật các điều khiển thu gọn; mặc định `false` |
| `defaultCollapsed` | `boolean` | Trạng thái ban đầu cho block không kiểm soát (uncontrolled) |
| `mountOnEnter` | `boolean` | Mount khi mở rộng lần đầu và giữ lại trạng thái ở các lần thu gọn sau |
| `slotProps` | `{ header?, content?, footer? }` | Ghi đè slot, bao gồm `slotProps.header.headingComponent` (`h1`–`h6`) |
| `collapsed` / `onCollapseChange` | `boolean` / callback | Trạng thái được kiểm soát (controlled) và các thay đổi được yêu cầu |
| `sx` | `SxProps<Theme>` | Style cho container của block |

Từ Prism 0.4.13, tiêu đề và mũi tên chevron hợp thành một nút duy nhất. Nhấp vào một trong hai, chạm vào hàng tiêu đề, hoặc focus bằng Tab rồi nhấn Enter hoặc Space. Phím Tab sau đó sẽ chuyển sang các hành động phụ như **Refresh**, giúp giữ nguyên trạng thái hiện tại của panel. Trình đọc màn hình sẽ đọc tên tiêu đề và trạng thái đang mở rộng. Phiên bản này cũng bổ sung `mountOnEnter` và `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent` và
`DashboardBlockFooter` được export để tự kết hợp hoàn toàn tùy biến,
và `useDashboardBlock` điều khiển trạng thái thu gọn, đang tải và lỗi (bao gồm
`actions.setLoading()`, `actions.setError()`, `actions.clearError()` và
`actions.reset()`). Lưu ý rằng `EmptyConfig` và `DashboardBlockLabels` được
export từ module nội bộ của component chứ không được re-export từ
barrel `@omnitron-dev/prism/blocks`.

Khả năng và trạng thái tách biệt với nhau: khi không có `collapsible`, block vẫn
giữ trạng thái mở rộng, không render nút thu gọn và bỏ qua các hành động thu gọn
từ context, ngay cả khi một trạng thái thu gọn đã được truyền vào. Các header
tùy biến cũng đọc cùng cờ `collapsible` đó từ `useDashboardBlockContext`. Khi được
bật, block sẽ thu gọn toàn bộ phần thân, bao gồm các trạng thái đang tải, lỗi
và trống; phần đầu của nó vẫn khả dụng.

Dùng `defaultCollapsed` cho trạng thái nội bộ, hoặc kết hợp `collapsed` với
`onCollapseChange` cho trạng thái do bên gọi nắm giữ. Callback sẽ báo cáo các
thay đổi được yêu cầu ở cả hai chế độ. Hook công khai cung cấp các prop trạng thái,
vì vậy hãy bật rõ ràng khả năng thu gọn khi spread chúng:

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

Các điều khiển bên ngoài có thể dùng `actions.expand()`, `actions.collapse()` và
`actions.toggleCollapse()` của hook để cập nhật cùng trạng thái được kiểm soát đó.

## `<DataGridBlock>` — bảng có thể lọc / sắp xếp / phân trang {#datagridblock--filterable--sortable--paginated-table}

Block được sử dụng nhiều nhất. Nó bọc **MUI X DataGrid** và bổ sung
thanh công cụ, hành động theo dòng, chọn dòng và các trạng thái trống/lỗi
đằng sau một API prop thống nhất. Các cột là `GridColDef` của MUI và các dòng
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

Các cột là `GridColDef` chuẩn của MUI X — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter`, v.v.
(Không phải một `ColumnDef` tự chế.) Khả năng hiển thị cột được điều khiển qua
`columnVisibilityModel` / `onColumnVisibilityChange`, hoặc nút bật/tắt
`columnVisibility` trên thanh công cụ. Thanh công cụ tùy biến hoặc các slot con bên trong
`<DataGridBlock>` có thể đọc trạng thái lưới thông qua `useDataGridBlockContext()` từ
`@omnitron-dev/prism/blocks`.

### Hành động theo dòng {#row-actions}

Khi có 1–2 hành động hiển thị cho một dòng, `rowActions` render dưới dạng các
`IconButton` nội tuyến kèm `Tooltip`; khi có từ 3 hành động trở lên hiển thị,
chúng sẽ gộp thành một menu thả xuống theo từng dòng. Mỗi hành động đều có key
và nhận vào dữ liệu dòng cùng sự kiện click (dùng `rowActionsWidth`, mặc định `80`,
để điều chỉnh độ rộng cột hành động):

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

Các hành động hỗ trợ `disabled` / `hidden` (boolean hoặc `(row) => boolean`),
`color` và `divider`. (Không có trường `confirm` tích hợp sẵn — hãy tự mở
`<ConfirmDialog>` của bạn từ `onClick`.)

### Chọn dòng & thao tác hàng loạt {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` báo cáo `GridRowSelectionModel` của MUI; hãy điều khiển
thanh thao tác hàng loạt của riêng bạn từ vùng chọn đó.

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

Theo mặc định, tất cả điều khiển thanh công cụ (`quickFilter`, `columnVisibility`,
`densitySelector`, `export.csv`, `export.print`), `selection.enabled` và
`disableRowSelectionOnClick` đều mặc định là `true`, còn `height` mặc định là `500`.
`export.excel`, `export.fileName` và `columnVisibility.defaultModel` được
khai báo trên `DataGridToolbarConfig` để tương thích về sau nhưng chưa được nối
vào `DataGrid` của MUI X ở bản `v0.4.43`; hãy truyền trực tiếp `columnVisibilityModel`
hoặc `slotProps` trên `<DataGridBlock>` khi bạn cần tùy chọn hiển thị ban đầu hoặc xuất
dữ liệu tùy biến. Các prop bổ sung của `<DataGridBlock>` bao gồm `error`, `errorMessage`,
`onRetry`, `density`, `autoHeight`, `height`, `hideFooter`, `rowHeight`,
`onRowDoubleClick`, `selectionModel`, `slots`, `slotProps` và các nút bật/tắt
`disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` /
`disableVirtualization`.

### Dữ liệu phía server — `useDataGridBlock` {#server-side-data--usedatagridblock}

Đối với phân trang/sắp xếp/lọc do server điều khiển, hãy dùng hook `useDataGridBlock`:
truyền một `fetcher` và gắn trạng thái cùng các handler trả về của nó vào block
ở chế độ phân trang server. **Không** spread trực tiếp `grid` lên `<DataGridBlock>`
— `grid.error` có kiểu `Error | null` trong khi prop `error` của `<DataGridBlock>`
là kiểu `boolean` (hãy chuyển đổi bằng `error={!!grid.error}` và
`errorMessage={grid.error?.message}`), và `total`, `refresh`, `reset` không phải
là prop của `DataGridBlock`:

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

Thanh công cụ áp dụng các từ khóa tìm kiếm phân tách bằng khoảng trắng vào
`filterModel.quickFilterValues`. Lưới phía client lọc các dòng của chúng ngay
sau khoảng thời gian debounce. Lưới phía server truyền chính các từ khóa đó tới
fetcher, với `quickFilterValue` có sẵn dưới dạng chuỗi văn bản đã ghép. Hãy chuyển
tiếp `signal` của yêu cầu tới HTTP client của bạn để hủy các tác vụ đã bị thay thế.
Lưới chỉ hiển thị phản hồi mới nhất, ngay cả khi server hoàn tất một yêu cầu cũ hơn
sau đó. Nhấn Escape để xóa tìm kiếm. Truyền `toolbar={{ show: false }}` để bỏ qua thanh công cụ.

Hook này cũng nhận `initialSortModel`, `initialFilterModel`, `autoFetch`
(mặc định `true`) và `keepPreviousData` (mặc định `true`), đồng thời trả về `error`
(`Error | null`), `refresh()` và `reset()`. Đối với dữ liệu phía client, chỉ cần
truyền toàn bộ mảng `rows` và dùng chế độ phân trang mặc định (`'client'`).

## Khi nào nên dùng block so với tự kết hợp {#when-to-use-a-block-vs-compose-your-own}

| Nên dùng block khi… | Tự kết hợp component khi… |
| ------------------- | ------------------------- |
| Màn hình khớp với một mẫu chuẩn | Bố cục khác với mẫu có sẵn |
| Bạn muốn sự nhất quán giữa nhiều màn hình tương tự | Màn hình có thiết kế riêng biệt |
| Tốc độ lặp lại quan trọng hơn mức độ kiểm soát | Độ chính xác từng pixel quan trọng hơn tốc độ |
| Bạn đang xây dựng giao diện quản trị / vận hành | Bạn đang xây dựng trang tiếp thị / giới thiệu |

Các block được kết hợp từ các component và hook công khai, nên việc chuyển đổi ra ngoài rất ít tốn kém. Nếu nhu cầu vượt quá `<DataGridBlock>`, bạn có thể chuyển sang dùng trực tiếp `<DataGrid>` của MUI X (hoặc `<FilterToolbar>` + `<Table>` của Prism) mà không cần thay đổi phần còn lại của trang.

## Import theo subpath {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Entry point chỉ dành cho guard {#guard-only-entry-point}

Sử dụng `@omnitron-dev/prism/auth` khi bạn cần các guard mà không kéo theo phụ thuộc của form hay layout:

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

Entry point này export `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` cùng các kiểu dữ liệu của chúng. Các guard không phụ thuộc vào router. Hãy cung cấp một hook xác thực dựa trên phiên đăng nhập của ứng dụng và chính sách hiện hành của server. `RoleBasedGuard` đánh giá quyền cấp phép ngay trong quá trình render, nhờ đó các component con đã bị thu hồi quyền không thể xuất hiện ở một lần render cũ trong khi effect đang cập nhật state. Các guard ở tầng UI không bao giờ thay thế được việc phân quyền ở backend.

Omnitron sử dụng entry point này cùng với [các capability suy xuất từ RPC](../../omnitron/access.md), giữ nguyên cùng chính sách vai trò trong Console và CLI.

## Xem thêm {#see-also}

- [Danh mục component](./components.md) — các thành phần cấu tạo nên block
- [Layout](./layouts.md) — các khung vỏ chứa block
- [Form](./forms.md) — `<AuthBlock>` sử dụng các thành phần cơ bản này
