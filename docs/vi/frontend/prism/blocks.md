---
sidebar_position: 3
id: "vi/frontend/prism/blocks"
slug: "/vi/docs/frontend/prism/blocks"
title: "Khối giao diện"
description: "Thành phần tổng hợp toàn trang — đặt vào, điền các slot và hoàn thiện một màn hình."
locale: "vi"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "7796e8c166eaf1fb"
---

# Khối giao diện {#blocks}

Các khối giao diện (Blocks) nằm cao hơn một tầng so với [bố cục (layouts)](./layouts.md) và các component. Đây là các thành phần tổng hợp cấp cao hơn — biểu mẫu xác thực + route guard, bảng điều khiển có thể thu gọn, lưới dữ liệu đầy đủ — mà bạn chỉ cần đặt vào một route, nối với các callback dữ liệu của mình và đưa vào sử dụng.

Import `AuthBlock`, `DashboardBlock` và `DataGridBlock` từ `@omnitron-dev/prism/blocks`.

## `AuthBlock` — biểu mẫu xác thực + route guard {#authblock}

`AuthBlock` là một **namespace** chứa các biểu mẫu xác thực dựng sẵn — `AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`, `AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (chính các component này cũng được export riêng lẻ dưới dạng `LoginForm`, `RegisterForm`, v.v.). Không có component đơn lẻ `<AuthBlock mode="…">` nào — hãy render biểu mẫu bạn cần và nối `onSubmit` của nó:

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

### Các prop dùng chung cho biểu mẫu {#common-form-props}

| Prop | Kiểu dữ liệu | Ghi chú |
| ---- | ------------ | ------- |
| `onSubmit` | `(data) => Promise<void> \| void` | Hàm xử lý submit cho biểu mẫu |
| `loading` | `boolean` | Vô hiệu hóa + hiển thị tiến trình. Tùy chọn — xem bên dưới |
| `disabled` | `boolean` | Vô hiệu hóa biểu mẫu |
| `schema` | `z.ZodSchema` | Ghi đè schema kiểm tra hợp lệ Zod tích hợp sẵn |
| `labels` | ghi đè nhãn theo từng trường | Tùy chỉnh i18n / nội dung văn bản |
| `sx` | `SxProps<Theme>` | Style cho phần bao bọc biểu mẫu |
| `slotProps` | `{ wrapper, submitButton, textField }` | Ghi đè slot của MUI |

Các biểu mẫu sử dụng react-hook-form + Zod ở bên trong — bạn có sẵn tính năng kiểm tra email và lỗi theo từng trường.

**Bạn không cần phải truyền `loading` để ngăn việc submit hai lần.** Biểu mẫu sẽ await hàm `onSubmit` của bạn và tự dự phòng bằng `isSubmitting` của chính react-hook-form, nhờ đó mọi thành phần điều khiển đều bị vô hiệu hóa trong suốt thời gian promise đang chờ xử lý. Chỉ truyền `loading` khi *component cha* nắm giữ một trạng thái chờ mà biểu mẫu không thể nhìn thấy — ví dụ như một lệnh chuyển hướng chạy sau khi đăng nhập, nơi nút bấm cần tiếp tục bị vô hiệu hóa ngay cả sau khi `onSubmit` đã hoàn tất.

**Thông báo lỗi từ `onSubmit` sẽ được hiển thị sau khi lọc sạch.** Khi promise bị reject, lỗi sẽ được bắt lại và hiển thị thông báo phía trên biểu mẫu, trừ khi nó trông giống thông tin nội bộ — như stack frame, mã lỗi errno, đoạn truy vấn SQL, đường dẫn tệp hoặc giá trị thông tin xác thực bị rò rỉ. Bộ lọc đối chiếu theo *giá trị*, vì vậy "Password must contain at least 2 digits" và "Reset token expired" sẽ đến được với người dùng; còn `password=hunter2` hay một chuỗi JWT thì không.

### Prop riêng cho từng biểu mẫu {#per-form-props}

| Biểu mẫu | Prop | Ghi chú |
| -------- | ---- | ------- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` và `showForgotPassword` mặc định là `true` |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` mặc định là `false`; `requireTerms` mặc định là `true` |
| Register / ResetPassword | `minPasswordLength` | Truyền vào schema tích hợp sẵn (mặc định `8`) |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Mặc định 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Số giây trước khi nút Gửi lại được kích hoạt lại (mặc định 60) |

Tính năng gửi lại mã được bảo vệ trước lượt nhấp thứ hai trong khi yêu cầu đầu tiên vẫn đang mở, nhờ vậy nhấp đúp chỉ gửi một mã thay vì hai — điều này rất quan trọng với các endpoint bị giới hạn tần suất (rate-limited), nơi lần thử thứ hai chính là nguyên nhân khiến người dùng bị khóa khỏi luồng mà họ đang hoàn tất.

### Route guard {#route-guards}

Khối này cũng export các route guard có thể kết hợp (mỗi guard nhận một hook `useAuth` để bạn có thể gắn store xác thực của riêng mình):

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

`AuthGuard` cũng nhận `loadingComponent` và `unauthenticatedComponent`; `GuestGuard` nhận `loadingComponent`, `onAuthenticated`, và `authenticatedComponent`; và `RoleBasedGuard` nhận thêm `permissionStrategy` (`'any' | 'all'`, mặc định `'all'`), `requireEmailVerified` (mặc định `false`), và `onAccessDenied` (được gọi với `'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`).

Các hàm hỗ trợ `hasRole`, `hasPermission`, và `createConditionalRender` được export để kiểm tra trực tiếp trong code. `hasRole` và `hasPermission` áp dụng cơ chế fail-closed (từ chối mặc định khi thiếu điều kiện): truyền vào một mảng yêu cầu rỗng (`[]`) luôn trả về `false`.

## `<DashboardBlock>` — khung nội dung có thể thu gọn {#dashboardblock--collapsible-content-panel}

Sử dụng `DashboardBlock` cho một phân vùng có tiêu đề có thể tải, báo lỗi hoặc thu gọn độc lập với các thành phần lân cận. Cung cấp nội dung chính và đặt các lệnh phụ vào `actions`.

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

| Prop | Kiểu dữ liệu | Mục đích |
| ---- | ------------ | -------- |
| `title` / `subtitle` | `string` | Văn bản tiêu đề |
| `icon` | `ReactNode` | Biểu tượng đầu tiêu đề |
| `actions` | `ReactNode` | Slot góc trên bên phải của phần đầu |
| `children` | `ReactNode` | Phần thân của khung |
| `footer` | `ReactNode` | Slot chân trang |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Kiểu hiển thị trực quan |
| `loading` | `boolean` | Hiển thị khung xương tải (loading skeleton) |
| `loadingConfig` | `LoadingConfig` | Ghi đè skeleton/loader (`skeleton`, `skeletonRows`, `loadingComponent`) |
| `error` | `boolean` | Hiển thị trạng thái lỗi (`errorConfig`) |
| `errorConfig` | `ErrorConfig` | Cấu hình giao diện lỗi (`message`, `onRetry`, `errorComponent`) |
| `empty` | `boolean` | Hiển thị trạng thái trống (`emptyConfig`) |
| `emptyConfig` | `EmptyConfig` | Cấu hình giao diện trống (`title`, `description`, `icon`, `action`, `emptyComponent`) |
| `labels` | `DashboardBlockLabels` | Ghi đè nội dung văn bản (`error`, `retry`, `expand`, `collapse`) |
| `catchErrors` | `boolean` | Bọc phần thân trong một `<ErrorBoundary>` nội bộ kèm nút thử lại; mặc định `true` |
| `disablePadding` | `boolean` | Bỏ khoảng đệm của phần thân; mặc định `false` |
| `footerDivider` | `boolean` | Hiển thị đường phân cách phía trên `footer`; mặc định `true` |
| `collapsible` | `boolean` | Bật các điều khiển thu gọn; mặc định `false` |
| `defaultCollapsed` | `boolean` | Trạng thái ban đầu cho khối không kiểm soát (uncontrolled) |
| `mountOnEnter` | `boolean` | Mount ở lần mở rộng đầu tiên và giữ nguyên trạng thái ở các lần thu gọn sau |
| `slotProps` | `{ header?, content?, footer? }` | Ghi đè slot, bao gồm `slotProps.header.headingComponent` (`h1`–`h6`) |
| `collapsed` / `onCollapseChange` | `boolean` / callback | Trạng thái có kiểm soát (controlled) và các thay đổi được yêu cầu |
| `sx` | `SxProps<Theme>` | Style cho container của khối |

Từ Prism 0.4.13, tiêu đề và mũi tên gập (chevron) hợp thành một nút duy nhất. Bạn có thể nhấp vào một trong hai, chạm vào hàng tiêu đề, hoặc focus bằng phím Tab rồi nhấn Enter hoặc Space. Phím Tab sau đó sẽ chuyển sang các hành động phụ như **Refresh**, vốn giữ nguyên trạng thái hiện tại của khung. Trình đọc màn hình sẽ đọc tiêu đề và trạng thái đang mở rộng. Phiên bản này cũng bổ sung thêm `mountOnEnter` và `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent`, và `DashboardBlockFooter` được export để lắp ghép tùy biến hoàn toàn bên cạnh các kiểu `EmptyConfig` và `DashboardBlockLabels`, còn `useDashboardBlock` điều khiển trạng thái thu gọn, đang tải và lỗi (bao gồm `actions.setLoading()`, `actions.setError()`, `actions.clearError()`, và `actions.reset()`).

Khả năng thu gọn và trạng thái được tách biệt nhau: nếu không có `collapsible`, khối sẽ luôn ở trạng thái mở rộng, không render nút thu gọn và bỏ qua các hành động thu gọn từ context, ngay cả khi trạng thái thu gọn được truyền vào. Các phần đầu tùy chỉnh đọc cùng cờ `collapsible` này từ `useDashboardBlockContext`. Khi được bật, khối sẽ thu gọn toàn bộ phần thân, bao gồm cả các trạng thái đang tải, lỗi và trống; phần đầu vẫn giữ nguyên khả năng tương tác.

Dùng `defaultCollapsed` cho trạng thái nội bộ, hoặc kết hợp `collapsed` với `onCollapseChange` cho trạng thái do bên gọi quản lý. Callback sẽ báo cáo các thay đổi được yêu cầu ở cả hai chế độ. Hook công khai cung cấp các prop trạng thái, vì vậy hãy bật khả năng thu gọn một cách tường minh khi spread chúng:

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

Các điều khiển bên ngoài có thể sử dụng `actions.expand()`, `actions.collapse()` và `actions.toggleCollapse()` của hook để cập nhật cùng trạng thái có kiểm soát đó.

## `<DataGridBlock>` — bảng có thể lọc / sắp xếp / phân trang {#datagridblock--filterable--sortable--paginated-table}

Khối được sử dụng nhiều nhất. Nó bọc **MUI X DataGrid** và bổ sung thanh công cụ, hành động trên từng hàng, chọn hàng và các trạng thái trống/lỗi đằng sau một API prop duy nhất. Các cột là `GridColDef` của MUI và các hàng được truyền trực tiếp qua prop `rows`:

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

### Cột dữ liệu {#columns}

Các cột là `GridColDef` chuẩn của MUI X — `field`, `headerName`, `flex` / `width`, `sortable`, `renderCell`, `valueGetter`, v.v. (Không phải một `ColumnDef` tự chế.) Khả năng hiển thị cột được điều khiển thông qua `columnVisibilityModel` / `onColumnVisibilityChange`, hoặc nút bật/tắt `columnVisibility` trên thanh công cụ. Thanh công cụ tùy chỉnh hoặc các slot con bên trong `<DataGridBlock>` có thể đọc trạng thái của lưới qua `useDataGridBlockContext()` từ `@omnitron-dev/prism/blocks`.

### Hành động theo hàng {#row-actions}

Khi có 1–2 hành động hiển thị cho một hàng, `rowActions` sẽ render thành các `IconButton` nội tuyến kèm `Tooltip`; khi có từ 3 hành động trở lên hiển thị, chúng sẽ gộp vào một menu thả xuống cho từng hàng. Mỗi hành động đều có key riêng và nhận đối tượng hàng cùng sự kiện click (dùng `rowActionsWidth`, mặc định `80`, để điều chỉnh độ rộng cột hành động):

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

Các hành động hỗ trợ `disabled` / `hidden` (boolean hoặc `(row) => boolean`), `color`, và `divider`. (Không có trường `confirm` tích hợp sẵn — hãy tự mở `<ConfirmDialog>` của bạn từ `onClick`.)

### Chọn hàng & thao tác hàng loạt {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` báo cáo `GridRowSelectionModel` của MUI; hãy điều khiển thanh thao tác hàng loạt của riêng bạn từ lựa chọn đó.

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

Theo mặc định, tất cả các điều khiển trên thanh công cụ (`quickFilter`, `columnVisibility`, `densitySelector`, `export.csv`, `export.print`), `selection.enabled`, và `disableRowSelectionOnClick` đều mặc định là `true`, còn `height` mặc định là `500`. `export.excel`, `export.fileName`, và `columnVisibility.defaultModel` được khai báo trên `DataGridToolbarConfig` để tương thích về sau nhưng chưa được nối vào MUI X `DataGrid` trong phiên bản `v0.4.46`; hãy truyền trực tiếp `columnVisibilityModel` hoặc `slotProps` vào `<DataGridBlock>` khi bạn cần tùy chỉnh trạng thái hiển thị cột ban đầu hoặc các tùy chọn xuất dữ liệu. Các prop bổ sung của `<DataGridBlock>` bao gồm `error`, `errorMessage`, `onRetry`, `density`, `autoHeight`, `height`, `hideFooter`, `rowHeight`, `onRowDoubleClick`, `selectionModel`, `slots`, `slotProps`, cùng các cờ bật/tắt `disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` / `disableVirtualization`.

### Dữ liệu phía server — `useDataGridBlock` {#server-side-data--usedatagridblock}

Đối với phân trang/sắp xếp/lọc phía server, hãy sử dụng hook `useDataGridBlock`: truyền một `fetcher` và nối trạng thái cùng các hàm xử lý được trả về vào khối ở chế độ phân trang server. **Không** spread trực tiếp `grid` lên `<DataGridBlock>` — `grid.error` có kiểu `Error | null` trong khi prop `error` của `<DataGridBlock>` là `boolean` (hãy chuyển đổi bằng `error={!!grid.error}` và `errorMessage={grid.error?.message}`), và `total`, `refresh`, `reset` không phải là prop của `DataGridBlock`:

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

Thanh công cụ áp dụng các từ khóa tìm kiếm phân tách bằng khoảng trắng vào `filterModel.quickFilterValues`. Lưới phía client sẽ lọc các hàng ngay lập tức sau khoảng thời gian debounce. Lưới phía server truyền chính các từ khóa đó tới `fetcher`, với `quickFilterValue` ở dạng chuỗi văn bản đã nối lại. Hãy chuyển tiếp `signal` của yêu cầu tới HTTP client của bạn để hủy các tác vụ đã bị thay thế. Lưới chỉ hiển thị phản hồi mới nhất, ngay cả khi server hoàn tất một yêu cầu cũ hơn sau đó. Nhấn Escape sẽ xóa ô tìm kiếm. Truyền `toolbar={{ show: false }}` để ẩn thanh công cụ.

Hook này cũng nhận `initialSortModel`, `initialFilterModel`, `autoFetch` (mặc định `true`), và `keepPreviousData` (mặc định `true`), đồng thời trả về `error` (`Error | null`), `refresh()`, và `reset()`. Đối với dữ liệu phía client, bạn chỉ cần truyền đầy đủ mảng `rows` và sử dụng chế độ phân trang mặc định (`'client'`).

## Khi nào nên dùng block hay tự kết hợp component {#when-to-use-a-block-vs-compose-your-own}

| Chọn dùng block khi… | Tự kết hợp component khi… |
| ----------------------- | ------------------------ |
| Màn hình khớp với một mẫu chuẩn | Bố cục khác với mẫu có sẵn |
| Bạn muốn sự nhất quán giữa nhiều màn hình tương tự | Màn hình có thiết kế riêng biệt |
| Tốc độ phát triển quan trọng hơn mức độ kiểm soát | Độ chính xác từng pixel quan trọng hơn tốc độ |
| Bạn đang xây dựng giao diện quản trị / vận hành | Bạn đang xây dựng trang tiếp thị / giới thiệu |

Các block được kết hợp từ các component công khai + hook, vì vậy chi phí tách ra dùng riêng rất thấp. Nếu bạn vượt quá nhu cầu mà `<DataGridBlock>` đáp ứng, hãy chuyển thẳng xuống dùng MUI X `<DataGrid>` (hoặc `<FilterToolbar>` + `<Table>` của Prism) mà không cần thay đổi phần còn lại của trang.

## Import theo subpath {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Điểm truy cập chỉ dành cho guard {#guard-only-entry-point}

Sử dụng `@omnitron-dev/prism/auth` khi bạn cần các guard mà không phụ thuộc vào form hay layout:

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

Điểm truy cập này export `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` cùng các kiểu dữ liệu của chúng. Các guard này độc lập với router. Hãy cung cấp một hook xác thực dựa trên phiên làm việc của ứng dụng và chính sách máy chủ hiện tại. `RoleBasedGuard` đánh giá quyền được cấp ngay trong quá trình render, do đó các thành phần con đã bị thu hồi quyền không thể hiển thị trong một lần render cũ khi effect đang cập nhật state. Các guard ở tầng UI không bao giờ thay thế cho cơ chế phân quyền ở backend.

Omnitron sử dụng điểm truy cập này cùng với [các capability suy xuất từ RPC](../../omnitron/access.md), giúp duy trì cùng một chính sách vai trò trên cả Console và CLI.

## Xem thêm {#see-also}

- [Danh mục component](./components.md) — các thành phần cấu tạo nên block
- [Bố cục](./layouts.md) — khung giao diện chứa các block
- [Biểu mẫu](./forms.md) — `<AuthBlock>` sử dụng các thành phần cơ bản này
