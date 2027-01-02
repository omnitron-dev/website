---
sidebar_position: 3
id: "zh/frontend/prism/blocks"
slug: "/zh/docs/frontend/prism/blocks"
title: "区块"
description: "整页级复合组件 —— 直接引入、填充插槽，即可快速交付完整页面。"
locale: "zh"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "6d193e6911aed289"
---

# 区块 {#blocks}

区块位于[布局](./layouts.md)和基础组件之上的一层。它们是更高层级的复合组件 —— 包含认证表单与守卫、可折叠的仪表盘面板以及完整的数据表格 —— 只需将其放入路由并接入数据回调，即可快速交付。

从 `@omnitron-dev/prism/blocks` 导入 `AuthBlock`、`DashboardBlock` 和 `DataGridBlock`。

## `AuthBlock` —— 认证表单与路由守卫 {#authblock}

`AuthBlock` 是一个包含现成认证表单的**命名空间** —— 提供 `AuthBlock.Login`、`AuthBlock.Register`、`AuthBlock.ForgotPassword`、`AuthBlock.ResetPassword` 和 `AuthBlock.VerifyCode`（这些组件也以 `LoginForm`、`RegisterForm` 等名称单独导出）。这里并没有单个 `<AuthBlock mode="…">` 组件 —— 请按需渲染对应的表单并绑定其 `onSubmit`：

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

<PrismExample example="auth-login" deferred="true" hydrate="visible" locale="zh" />

### 表单组件 {#the-forms}

| 成员（命名空间） | 独立导出 | 提交负载 |
| ------------------ | ----------------- | -------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### 通用表单属性 {#common-form-props}

| 属性 | 类型 | 说明 |
| ---- | ---- | ----- |
| `onSubmit` | `(data) => Promise<void> \| void` | 表单的提交处理函数 |
| `loading` | `boolean` | 禁用表单并显示进度。可选 —— 见下文 |
| `disabled` | `boolean` | 禁用表单 |
| `schema` | `z.ZodSchema` | 覆盖内置的 Zod 校验规则 |
| `labels` | 按字段覆盖标签 | 国际化 / 文案自定义 |
| `sx` | `SxProps<Theme>` | 表单外层容器样式 |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI 插槽属性覆盖 |

这些表单内部使用了 react-hook-form + Zod —— 无需额外配置即可获得邮箱格式校验和字段级错误提示。

**你无需手动传入 `loading` 来防止重复提交。** 表单会等待 `onSubmit` 执行完成，并回退使用 react-hook-form 自带的 `isSubmitting`，因此在 Promise 处于 pending 状态期间，所有控件都会保持禁用。仅当*父组件*持有表单无法感知的挂起状态时才需要传入 `loading` —— 例如登录成功后执行重定向，希望按钮在 `onSubmit` 解析之后仍保持禁用。

**来自 `onSubmit` 的错误信息会在脱敏后显示。** 异常拒绝会被捕获并在表单上方渲染其消息，除非该消息看起来像是内部信息 —— 例如堆栈帧、errno 错误码、SQL 片段、文件路径或泄露的凭据值。该检测基于*值*本身进行匹配，因此“Password must contain at least 2 digits”和“Reset token expired”会正常展示给用户，而 `password=hunter2` 或 JWT 不会泄露。

### 各表单专用属性 {#per-form-props}

| 表单 | 属性 | 说明 |
| ---- | ---- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` 和 `showForgotPassword` 默认为 `true` |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` 默认为 `false`；`requireTerms` 默认为 `true` |
| Register / ResetPassword | `minPasswordLength` | 传入内置校验 schema（默认为 `8`） |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | 默认为 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | 重新发送按钮再次启用的冷却秒数（默认为 60） |

在首个请求仍在进行时，重新发送操作会拦截第二次点击，因此双击只会发送一次验证码而非两次 —— 这在设有速率限制的接口上尤为重要，否则第二次尝试可能会导致用户正在完成的验证流程被锁定。

### 路由守卫 {#route-guards}

该区块还导出了可组合的路由守卫（每个守卫都接收一个 `useAuth` hook，便于你接入自己的认证状态存储）：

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

`AuthGuard` 还接收 `loadingComponent` 和 `unauthenticatedComponent`；`GuestGuard` 接收 `loadingComponent`、`onAuthenticated` 和 `authenticatedComponent`；而 `RoleBasedGuard` 额外接收 `permissionStrategy`（`'any' | 'all'`，默认为 `'all'`）、`requireEmailVerified`（默认为 `false`）以及 `onAccessDenied`（调用时传入 `'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`）。

此外还导出了 `hasRole`、`hasPermission` 和 `createConditionalRender` 辅助函数用于内联权限检查。`hasRole` 和 `hasPermission` 采用失败关闭（fail-closed）策略：传入空的要求数组（`[]`）时始终返回 `false`。

## `<DashboardBlock>` —— 可折叠内容面板 {#dashboardblock--collapsible-content-panel}

当你需要一个能够独立于相邻区域进行加载、报错或折叠的带标题区块时，可以使用 `DashboardBlock`。传入主内容，并将次级操作放入 `actions` 中。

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

<PrismExample example="dashboard-block" deferred="true" hydrate="visible" locale="zh" />

| 属性 | 类型 | 用途 |
| ---- | ---- | ------- |
| `title` / `subtitle` | `string` | 头部标题与副标题文本 |
| `icon` | `ReactNode` | 头部前置图标 |
| `actions` | `ReactNode` | 头部右上角插槽 |
| `children` | `ReactNode` | 面板主体内容 |
| `footer` | `ReactNode` | 底部插槽 |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | 视觉风格与尺寸 |
| `loading` | `boolean` | 显示加载骨架屏 |
| `loadingConfig` | `LoadingConfig` | 骨架屏 / 加载器自定义配置（`skeleton`、`skeletonRows`、`loadingComponent`） |
| `error` | `boolean` | 显示错误状态（`errorConfig`） |
| `errorConfig` | `ErrorConfig` | 错误界面配置（`message`、`onRetry`、`errorComponent`） |
| `empty` | `boolean` | 显示空状态（`emptyConfig`） |
| `emptyConfig` | `EmptyConfig` | 空状态界面配置（`title`、`description`、`icon`、`action`、`emptyComponent`） |
| `labels` | `DashboardBlockLabels` | 文案覆盖（`error`、`retry`、`expand`、`collapse`） |
| `catchErrors` | `boolean` | 使用带重试功能的内部 `<ErrorBoundary>` 包裹主体内容；默认为 `true` |
| `disablePadding` | `boolean` | 移除主体内边距；默认为 `false` |
| `footerDivider` | `boolean` | 在 `footer` 上方渲染分隔线；默认为 `true` |
| `collapsible` | `boolean` | 启用折叠控制；默认为 `false` |
| `defaultCollapsed` | `boolean` | 非受控区块的初始折叠状态 |
| `mountOnEnter` | `boolean` | 首次展开时才挂载内容，并在后续折叠时保留状态 |
| `slotProps` | `{ header?, content?, footer? }` | 插槽属性覆盖，包括 `slotProps.header.headingComponent`（`h1`–`h6`） |
| `collapsed` / `onCollapseChange` | `boolean` / callback | 受控折叠状态与变更请求回调 |
| `sx` | `SxProps<Theme>` | 区块容器样式 |

从 Prism 0.4.13 开始，标题和折叠箭头共同组成一个按钮。点击其中任意位置、轻触标题行，或使用 Tab 聚焦后按 Enter 或 Space 均可触发切换。随后按 Tab 会移动到诸如 **Refresh** 之类的次级操作上，而不会改变面板当前状态。屏幕阅读器会播报标题和展开状态。同一版本还新增了 `mountOnEnter` 和 `slotProps.header.headingComponent`。

`DashboardBlockHeader`、`DashboardBlockContent` 和 `DashboardBlockFooter` 与 `EmptyConfig`、`DashboardBlockLabels` 类型一同导出，用于完全自定义的组合；`useDashboardBlock` 则用于驱动折叠、加载与错误状态（包括 `actions.setLoading()`、`actions.setError()`、`actions.clearError()` 和 `actions.reset()`）。

能力开关与状态相互独立：若未启用 `collapsible`，即使传入了折叠状态，区块仍会保持展开、不渲染折叠按钮并忽略上下文中的折叠操作。自定义头部会从 `useDashboardBlockContext` 读取同一个 `collapsible` 标志。启用折叠的区块会折叠其完整主体内容，包括加载、错误和空状态；而头部始终保持可用。

使用 `defaultCollapsed` 管理内部状态，或将 `collapsed` 与 `onCollapseChange` 配对使用以由调用方托管状态。在这两种模式下，该回调都会上报发起的变更请求。公开的 hook 会提供状态属性，因此在展开透传这些属性时请显式启用折叠能力：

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

外部控件可以调用该 hook 的 `actions.expand()`、`actions.collapse()` 和 `actions.toggleCollapse()` 来更新同一份受控状态。

## `<DataGridBlock>` —— 支持筛选、排序与分页的数据表格 {#datagridblock--filterable--sortable--paginated-table}

这是最常用的区块。它封装了 **MUI X DataGrid**，并在统一的 props API 背后增加了工具栏、行操作、行选择以及空状态与错误状态。列配置采用 MUI 的 `GridColDef`，行数据则通过 `rows` 属性直接传入：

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

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="zh" />

### 列定义 {#columns}

列使用标准的 MUI X `GridColDef` —— `field`、`headerName`、`flex` / `width`、`sortable`、`renderCell`、`valueGetter` 等（并非自定义的 `ColumnDef`）。列可见性可通过 `columnVisibilityModel` / `onColumnVisibilityChange` 或工具栏中的 `columnVisibility` 切换器控制。`<DataGridBlock>` 内部的自定义工具栏或插槽子组件可以通过 `@omnitron-dev/prism/blocks` 中的 `useDataGridBlockContext()` 读取表格状态。

### 行操作 {#row-actions}

当某一行可见的操作为 1–2 个时，`rowActions` 会渲染为带 `Tooltip` 的内联 `IconButton`；当可见操作达到 3 个或以上时，则会收起为每行一个的下拉菜单。每个操作都需要指定 key，并会接收当前行数据及点击事件（可使用 `rowActionsWidth` 调整操作列宽度，默认为 `80`）：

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

操作项支持 `disabled` / `hidden`（布尔值或 `(row) => boolean`）、`color` 和 `divider`。（没有内置的 `confirm` 字段 —— 如需确认框，请在 `onClick` 中自行打开 `<ConfirmDialog>`。）

### 选择与批量操作 {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` 会返回 MUI 的 `GridRowSelectionModel`；你可以根据该选中集合驱动自己的批量操作栏。

### 工具栏配置 {#toolbar-config}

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

默认情况下，所有工具栏控件（`quickFilter`、`columnVisibility`、`densitySelector`、`export.csv`、`export.print`）、`selection.enabled` 以及 `disableRowSelectionOnClick` 均默认为 `true`，`height` 默认为 `500`。`DataGridToolbarConfig` 中声明了 `export.excel`、`export.fileName` 和 `columnVisibility.defaultModel` 以保持向前兼容，但在 `v0.4.49` 中尚未接入 MUI X `DataGrid`；如需自定义初始列可见性或导出选项，请直接在 `<DataGridBlock>` 上传递 `columnVisibilityModel` 或 `slotProps`。`<DataGridBlock>` 的其他属性还包括 `error`、`errorMessage`、`onRetry`、`density`、`autoHeight`、`height`、`hideFooter`、`rowHeight`、`onRowDoubleClick`、`selectionModel`、`slots`、`slotProps`，以及 `disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` / `disableVirtualization` 等开关。

### 服务端数据 —— `useDataGridBlock` {#server-side-data--usedatagridblock}

对于服务端驱动的分页、排序与筛选，请使用 `useDataGridBlock` hook：传入一个 `fetcher`，并将其返回的状态和处理函数绑定到处于服务端分页模式的区块上。切勿将 `grid` 直接展开透传给 `<DataGridBlock>` —— `grid.error` 的类型是 `Error | null`，而 `<DataGridBlock>` 的 `error` 属性是 `boolean`（请通过 `error={!!grid.error}` 和 `errorMessage={grid.error?.message}` 转换），并且 `total`、`refresh` 和 `reset` 也不是 `DataGridBlock` 的属性：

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

工具栏会将按空格分隔的搜索词应用到 `filterModel.quickFilterValues`。客户端表格会在防抖窗口结束后立即筛选行数据。服务端表格则会将相同的搜索词传给 fetcher，同时提供拼接后的文本 `quickFilterValue`。请将该请求的 `signal` 透传给你的 HTTP 客户端，以取消已被新请求取代的旧请求。即使服务端较晚返回旧请求的响应，表格也只会展示最新请求的结果。按 Escape 键可清空搜索。传入 `toolbar={{ show: false }}` 即可隐藏工具栏。

该 hook 还接收 `initialSortModel`、`initialFilterModel`、`autoFetch`（默认为 `true`）和 `keepPreviousData`（默认为 `true`），并返回 `error`（`Error | null`）、`refresh()` 和 `reset()`。对于客户端数据，只需传入完整的 `rows` 数组并使用默认的 `'client'` 分页模式即可。

## 何时使用区块 vs 自行组合组件 {#when-to-use-a-block-vs-compose-your-own}

| 适合使用区块的场景… | 适合自行组合组件的场景… |
| ----------------------- | ------------------------ |
| 界面符合标准模式 | 布局与模板不同 |
| 希望在多个相似界面间保持一致性 | 界面具有独特性 |
| 迭代速度比精细控制更重要 | 像素级精度比开发速度更重要 |
| 正在构建管理端 / 运维操作界面 | 正在构建营销 / 宣传展示页面 |

这些区块本身就是由公共组件与 Hook 组合而成的，因此退出使用的成本很低。如果 `<DataGridBlock>` 无法满足进一步的需求，可以直接改用 MUI X `<DataGrid>`（或 `<FilterToolbar>` + Prism `<Table>`），而无需改动页面的其余部分。

## 子路径导入 {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## 仅守卫入口点 {#guard-only-entry-point}

当您只需要守卫而不需要表单或布局依赖时，请使用 `@omnitron-dev/prism/auth`：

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

该入口导出 `AuthGuard`、`GuestGuard`、`RoleBasedGuard`、`hasRole`、`hasPermission`、`createConditionalRender` 及其相关类型。守卫与路由无关。请提供一个由应用会话和当前服务端策略支持的认证 Hook。`RoleBasedGuard` 会在渲染期间评估权限授予状态，因此在 Effect 更新状态期间，已撤销权限的子组件不会因陈旧渲染而闪现。UI 守卫绝不能替代后端鉴权。

Omnitron 将该入口与[源自 RPC 的能力](../../omnitron/access.md)配合使用，在 Console 和 CLI 中保持一致的角色策略。

## 另请参阅 {#see-also}

- [组件目录](./components.md) — 区块的组成基础
- [布局](./layouts.md) — 承载区块的外壳容器
- [表单](./forms.md) — `<AuthBlock>` 所使用的基础原语
