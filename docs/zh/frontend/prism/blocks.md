---
sidebar_position: 3
id: "zh/frontend/prism/blocks"
slug: "/zh/docs/frontend/prism/blocks"
title: "区块"
description: "整页级复合组件——放入即可用，填充插槽即可快速交付完整界面。"
locale: "zh"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "bc5ba640b872dcbb"
---

# 区块 {#blocks}

区块位于[布局](./layouts.md)和基础组件之上的一层。它们是更高层级的复合组件——例如认证表单与路由守卫、可折叠的仪表盘面板、完整的数据表格——只需放入路由、绑定数据回调，即可交付页面。

从 `@omnitron-dev/prism/blocks` 导入 `AuthBlock`、`DashboardBlock` 和 `DataGridBlock`。

## `AuthBlock` — 认证表单与路由守卫 {#authblock}

`AuthBlock` 是一个提供开箱即用认证表单的**命名空间**——包含 `AuthBlock.Login`、`AuthBlock.Register`、`AuthBlock.ForgotPassword`、`AuthBlock.ResetPassword` 和 `AuthBlock.VerifyCode`（这些组件也以 `LoginForm`、`RegisterForm` 等名称单独导出）。这里并没有单独的 `<AuthBlock mode="…">` 组件——只需渲染所需的表单并绑定其 `onSubmit`：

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

| 成员（命名空间） | 单独导出 | 提交载荷 |
| ------------------ | -------- | -------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### 通用表单 Props {#common-form-props}

| Prop | 类型 | 说明 |
| ---- | ---- | ---- |
| `onSubmit` | `(data) => Promise<void> \| void` | 表单的提交处理函数 |
| `loading` | `boolean` | 禁用表单并显示加载进度。可选——见下文 |
| `disabled` | `boolean` | 禁用表单 |
| `schema` | `z.ZodSchema` | 覆盖内置的 Zod 校验规则 |
| `labels` | 按字段覆盖的标签 | 国际化（i18n）或文案自定义 |
| `sx` | `SxProps<Theme>` | 表单外层容器的样式 |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI 插槽覆盖配置 |

这些表单内部使用 react-hook-form + Zod，因此开箱即可获得邮箱格式校验和字段级错误提示。

**你无需为了防止重复提交而手动传入 `loading`。** 表单会等待你的 `onSubmit` 执行完成，并回退使用 react-hook-form 自身的 `isSubmitting` 状态，因此在 Promise 处于 pending 期间所有控件都会保持禁用状态。只有当*父组件*持有表单无法感知的等待状态时才需要传入 `loading`——例如登录后执行的跳转，此时按钮需要在 `onSubmit` 解析完成之后继续保持禁用。

**`onSubmit` 抛出的错误消息会经过脱敏处理后再展示。** Promise rejection 会被捕获，其错误消息会渲染在表单上方；但如果它看起来像内部信息——例如堆栈帧、errno、SQL 片段、文件路径或泄露的凭据值——则会被过滤。该机制会匹配*值*本身，因此类似“Password must contain at least 2 digits”和“Reset token expired”的提示会展示给用户，而 `password=hunter2` 或 JWT 则不会。

### 各表单专属 Props {#per-form-props}

| 表单 | Prop | 说明 |
| ---- | ---- | ---- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` 和 `showForgotPassword` 默认为 `true` |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` 默认为 `false`；`requireTerms` 默认为 `true` |
| Register / ResetPassword | `minPasswordLength` | 传入内置校验 Schema（默认为 `8`） |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | 默认为 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | 重新启用“重新发送”前的冷却秒数（默认为 60） |

当第一次请求仍未完成时，“重新发送”会防止二次点击，因此双击只会发送一次验证码而非两次——这在有速率限制的接口上尤为重要，因为第二次尝试往往会导致用户在完成流程前被锁定。

### 路由守卫 {#route-guards}

该区块还导出了可组合的路由守卫（每个守卫都接收一个 `useAuth` Hook，方便接入你自己的认证状态管理）：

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

`AuthGuard` 还支持 `loadingComponent` 和 `unauthenticatedComponent`；`GuestGuard` 支持 `loadingComponent`、`onAuthenticated` 和 `authenticatedComponent`；`RoleBasedGuard` 额外支持 `permissionStrategy`（`'any' | 'all'`，默认为 `'all'`）、`requireEmailVerified`（默认为 `false`）以及 `onAccessDenied`（调用时传入 `'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`）。

此外还导出了 `hasRole`、`hasPermission` 和 `createConditionalRender` 辅助函数用于内联权限检查。`hasRole` 和 `hasPermission` 采用“默认拒绝”（fail closed）策略：传入空的所需权限/角色数组（`[]`）时始终返回 `false`。

## `<DashboardBlock>` — 可折叠内容面板 {#dashboardblock--collapsible-content-panel}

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

| Prop | 类型 | 用途 |
| ---- | ---- | ---- |
| `title` / `subtitle` | `string` | 标题栏文本 |
| `icon` | `ReactNode` | 标题前置图标 |
| `actions` | `ReactNode` | 标题栏右上角操作插槽 |
| `children` | `ReactNode` | 面板主体内容 |
| `footer` | `ReactNode` | 底部插槽 |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | 视觉样式与尺寸 |
| `loading` | `boolean` | 显示加载骨架屏 |
| `loadingConfig` | `LoadingConfig` | 骨架屏/加载器覆盖配置（`skeleton`、`skeletonRows`、`loadingComponent`） |
| `error` | `boolean` | 显示错误状态（`errorConfig`） |
| `errorConfig` | `ErrorConfig` | 错误界面配置（`message`、`onRetry`、`errorComponent`） |
| `empty` | `boolean` | 显示空状态（`emptyConfig`） |
| `emptyConfig` | `EmptyConfig` | 空状态界面配置（`title`、`description`、`icon`、`action`、`emptyComponent`） |
| `labels` | `DashboardBlockLabels` | 文案覆盖配置（`error`、`retry`、`expand`、`collapse`） |
| `catchErrors` | `boolean` | 使用内置 `<ErrorBoundary>` 包裹主体内容并提供重试能力；默认为 `true` |
| `disablePadding` | `boolean` | 移除主体内容内边距；默认为 `false` |
| `footerDivider` | `boolean` | 在 `footer` 上方渲染分割线；默认为 `true` |
| `collapsible` | `boolean` | 启用折叠控制；默认为 `false` |
| `defaultCollapsed` | `boolean` | 非受控区块的初始折叠状态 |
| `mountOnEnter` | `boolean` | 首次展开时才挂载内容，并在后续折叠时保留状态 |
| `slotProps` | `{ header?, content?, footer? }` | 插槽覆盖配置，包括 `slotProps.header.headingComponent`（`h1`–`h6`） |
| `collapsed` / `onCollapseChange` | `boolean` / 回调函数 | 受控折叠状态与状态变更请求回调 |
| `sx` | `SxProps<Theme>` | 区块容器样式 |

从 Prism 0.4.13 起，标题和折叠箭头共同构成一个按钮。点击其中任意一处、轻触标题行，或使用 Tab 键聚焦后按 Enter 或 Space 键均可切换折叠状态。随后按 Tab 键会移动到诸如**刷新**（**Refresh**）之类的次级操作上，这些操作不会改变面板当前的折叠状态。屏幕阅读器会播报标题及当前的展开状态。同一版本还新增了 `mountOnEnter` 和 `slotProps.header.headingComponent`。

`DashboardBlockHeader`、`DashboardBlockContent` 和 `DashboardBlockFooter` 均已导出以支持完全自定义组合，同时 `useDashboardBlock` 用于驱动折叠、加载和错误状态（包括 `actions.setLoading()`、`actions.setError()`、`actions.clearError()` 和 `actions.reset()`）。请注意，`EmptyConfig` 和 `DashboardBlockLabels` 是从组件的内部模块导出的，并未从 `@omnitron-dev/prism/blocks` 桶文件（barrel）中重新导出。

“能力”与“状态”是分离的：如果没有设置 `collapsible`，即使传入了折叠状态，区块也会保持展开、不渲染折叠按钮，并忽略上下文中的折叠操作。自定义标题栏可以从 `useDashboardBlockContext` 中读取相同的 `collapsible` 标志。启用折叠的区块会折叠其整个主体区域（包括加载、错误和空状态），而标题栏始终保持可用。

使用 `defaultCollapsed` 管理内部状态，或将 `collapsed` 与 `onCollapseChange` 配对使用以交由调用方管理状态。在这两种模式下，回调都会上报请求的状态变更。公共 Hook 会提供状态相关的 props，因此在展开这些 props 时需要显式启用折叠能力：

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

外部控件可以使用该 Hook 的 `actions.expand()`、`actions.collapse()` 和 `actions.toggleCollapse()` 来更新同一份受控状态。

## `<DataGridBlock>` — 支持筛选 / 排序 / 分页的数据表格 {#datagridblock--filterable--sortable--paginated-table}

这是最常用的区块。它封装了 **MUI X DataGrid**，并在单一 Prop API 背后增加了工具栏、行操作、行选择以及空状态/错误状态。列定义采用 MUI 的 `GridColDef`，行数据则直接通过 `rows` prop 传入：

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

列定义采用标准的 MUI X `GridColDef`——如 `field`、`headerName`、`flex` / `width`、`sortable`、`renderCell`、`valueGetter` 等（而不是自定义的 `ColumnDef`）。列可见性可通过 `columnVisibilityModel` / `onColumnVisibilityChange` 或工具栏的 `columnVisibility` 切换器进行控制。`<DataGridBlock>` 内部的自定义工具栏或插槽子组件可以通过 `@omnitron-dev/prism/blocks` 提供的 `useDataGridBlockContext()` 读取表格状态。

### 行操作 {#row-actions}

当某一行可见的操作有 1–2 个时，`rowActions` 会渲染为带 `Tooltip` 的行内 `IconButton`；当可见操作达到 3 个或更多时，它们会折叠为每行一个下拉菜单。每个操作都有唯一的 key，并在触发时接收当前行数据及点击事件（可使用 `rowActionsWidth` 调整操作列宽度，默认为 `80`）：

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

行操作支持 `disabled` / `hidden`（布尔值或 `(row) => boolean`）、`color` 以及 `divider`。（这里没有内置的 `confirm` 字段——如需确认弹窗，请在 `onClick` 中自行打开 `<ConfirmDialog>`。）

### 行选择与批量操作 {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` 会上报 MUI 的 `GridRowSelectionModel`；你可以基于该选中状态来驱动自己的批量操作栏。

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

默认情况下，所有工具栏控件（`quickFilter`、`columnVisibility`、`densitySelector`、`export.csv`、`export.print`）、`selection.enabled` 以及 `disableRowSelectionOnClick` 均默认为 `true`，而 `height` 默认为 `500`。`DataGridToolbarConfig` 中声明了 `export.excel`、`export.fileName` 和 `columnVisibility.defaultModel` 以保证向前兼容，但在 `v0.4.43` 中尚未接入 MUI X `DataGrid`；如需自定义初始列可见性或导出选项，请直接在 `<DataGridBlock>` 上传入 `columnVisibilityModel` 或 `slotProps`。`<DataGridBlock>` 的其他 props 还包括 `error`、`errorMessage`、`onRetry`、`density`、`autoHeight`、`height`、`hideFooter`、`rowHeight`、`onRowDoubleClick`、`selectionModel`、`slots`、`slotProps`，以及 `disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` / `disableVirtualization` 开关。

### 服务端数据 — `useDataGridBlock` {#server-side-data--usedatagridblock}

对于服务端驱动的分页/排序/筛选，请使用 `useDataGridBlock` Hook：传入一个 `fetcher`，并在服务端分页模式下将它返回的状态和处理函数绑定到区块上。请**不要**直接将 `grid` 展开（spread）到 `<DataGridBlock>` 上——`grid.error` 的类型是 `Error | null`，而 `<DataGridBlock>` 的 `error` prop 是 `boolean`（请通过 `error={!!grid.error}` 和 `errorMessage={grid.error?.message}` 转换），此外 `total`、`refresh` 和 `reset` 也都不是 `DataGridBlock` 的 props：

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

工具栏会将以空格分隔的搜索词应用到 `filterModel.quickFilterValues`。客户端表格会在防抖（debounce）窗口结束后立即对行数据进行筛选。服务端表格会将相同的搜索词传给 `fetcher`，同时提供拼接后的文本 `quickFilterValue`。请将请求的 `signal` 转发给你的 HTTP 客户端，以取消被新请求覆盖的旧请求。即使服务端较晚才完成旧请求的响应，表格也只会展示最新请求的结果。按 Escape 键可清空搜索框。传入 `toolbar={{ show: false }}` 可隐藏工具栏。

该 Hook 还接受 `initialSortModel`、`initialFilterModel`、`autoFetch`（默认为 `true`）和 `keepPreviousData`（默认为 `true`），并返回 `error`（`Error | null`）、`refresh()` 和 `reset()`。对于客户端数据，只需传入完整的 `rows` 数组并使用默认的分页模式（`'client'`）即可。

## 何时使用区块 vs 自行组合 {#when-to-use-a-block-vs-compose-your-own}

| 何时选择区块… | 何时自行组合组件… |
| ----------------------- | ------------------------ |
| 页面符合标准模式 | 布局与模板不同 |
| 希望在多个相似页面之间保持一致性 | 页面具有独特性 |
| 迭代速度比精细控制更重要 | 像素级精度比速度更重要 |
| 正在构建管理后台 / 运维人员界面 | 正在构建营销 / 宣传展示页面 |

这些区块本身就是由公开组件与 Hook 组合而成的，因此退回到自定义实现的成本很低。如果 `<DataGridBlock>` 无法满足需求，可以直接回退使用 MUI X 的 `<DataGrid>`（或使用 `<FilterToolbar>` 搭配 Prism `<Table>`），而无需改动页面的其余部分。

## 子路径导入 {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## 仅包含守卫的入口 {#guard-only-entry-point}

如果只需要守卫而不需要表单或布局依赖，请使用 `@omnitron-dev/prism/auth`：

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

该入口导出了 `AuthGuard`、`GuestGuard`、`RoleBasedGuard`、`hasRole`、`hasPermission`、`createConditionalRender` 及其类型。守卫与路由无关。请提供一个由应用会话和当前服务端策略支持的身份验证 Hook。`RoleBasedGuard` 会在渲染期间评估权限授予情况，因此在 effect 更新状态期间，已被撤销权限的子组件不会因陈旧渲染而显示出来。UI 守卫永远不能替代后端鉴权。

Omnitron 将此入口与[基于 RPC 派生的能力](../../omnitron/access.md)配合使用，从而在 Console 和 CLI 中保持一致的角色策略。

## 另请参阅 {#see-also}

- [组件目录](./components.md) — 区块的组成基础
- [布局](./layouts.md) — 承载区块的外层框架
- [表单](./forms.md) — `<AuthBlock>` 所使用的基础原语
