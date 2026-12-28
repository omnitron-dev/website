---
sidebar_position: 3
id: "zh/frontend/prism/blocks"
slug: "/zh/docs/frontend/prism/blocks"
title: "区块"
description: "整页级组合组件——直接引入、填充插槽，即可交付完整页面。"
locale: "zh"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "22d600e497139bb6"
---

# 区块 {#blocks}

区块位于[布局](./layouts.md)和组件之上。它们是更高层级的组合单元——包括身份验证表单与路由守卫、可折叠仪表盘面板、完整的数据表格——只需放入路由、连接数据回调即可交付页面。

从 `@omnitron-dev/prism/blocks` 导入 `AuthBlock`、`DashboardBlock` 和 `DataGridBlock`。

## `AuthBlock` — 身份验证表单 + 路由守卫 {#authblock}

`AuthBlock` 是一个包含现成身份验证表单的**命名空间**——包括 `AuthBlock.Login`、`AuthBlock.Register`、`AuthBlock.ForgotPassword`、`AuthBlock.ResetPassword` 和 `AuthBlock.VerifyCode`（这些组件也会作为 `LoginForm`、`RegisterForm` 等单独导出）。不存在单一的 `<AuthBlock mode="…">` 组件——只需按需渲染对应的表单并绑定其 `onSubmit`：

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

### 表单列表 {#the-forms}

| 成员（命名空间） | 独立导出 | 提交载荷 |
| ------------------ | ----------------- | -------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### 通用表单属性 {#common-form-props}

| 属性 | 类型 | 说明 |
| ---- | ---- | ----- |
| `onSubmit` | `(data) => Promise<void> \| void` | 表单提交处理函数 |
| `loading` | `boolean` | 禁用表单并显示进度指示。可选——详见下文 |
| `disabled` | `boolean` | 禁用表单 |
| `schema` | `z.ZodSchema` | 覆盖内置的 Zod 校验规则 |
| `labels` | 按字段覆盖的标签映射 | 国际化 / 文案自定义 |
| `sx` | `SxProps<Theme>` | 表单外层容器样式 |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI 插槽属性覆盖 |

这些表单内部使用 react-hook-form + Zod，因此开箱即带有邮箱格式校验和字段级错误提示。

**无需传入 `loading` 即可防止重复提交。**表单会等待你的 `onSubmit` 执行，并自动回退使用 react-hook-form 自身的 `isSubmitting` 状态，因此在 Promise 处于待定（pending）状态期间，所有控件都会保持禁用。仅当*父组件*持有表单无法感知的待定状态时才需要传入 `loading`——例如登录后执行页面跳转时，需要让按钮在 `onSubmit` 完成后继续保持禁用。

**来自 `onSubmit` 的错误消息会经过脱敏处理后显示。**表单会捕获抛出的异常（rejection）并将其消息渲染在表单上方，除非消息看起来包含内部信息——如堆栈帧、errno 错误码、SQL 片段、文件路径或泄露的凭据值。该机制会匹配*具体的值*，因此“Password must contain at least 2 digits”和“Reset token expired”会展示给用户，而 `password=hunter2` 和 JWT 则会被过滤掉。

### 各表单专属属性 {#per-form-props}

| 表单 | 属性 | 说明 |
| ---- | ---- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | 传入内置校验 schema |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | 默认值为 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | 重新启用“重新发送”按钮前的等待秒数（默认 60） |

“重新发送”按钮在首次请求尚未完成前会拦截二次点击，因此双击也只会发送一次验证码而非两次——这在存在限流（rate-limit）的接口上尤为重要，否则第二次请求很可能会直接锁定用户正在完成的验证流程。

### 路由守卫 {#route-guards}

该区块还导出了可组合的路由守卫（每个守卫都接收一个 `useAuth` hook，便于你接入自己的身份验证状态管理）：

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

同时还导出了 `hasRole` / `hasPermission` / `createConditionalRender` 辅助函数，用于内联权限判断。

## `<DashboardBlock>` — 可折叠内容面板 {#dashboardblock--collapsible-content-panel}

当需要一个独立于相邻区块进行加载、报错或折叠的带标题区域时，可使用 `DashboardBlock`。只需提供主体内容，并将次级操作放入 `actions` 插槽即可。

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
| `title` / `subtitle` | `string` | 标题栏文本 |
| `icon` | `ReactNode` | 标题前置图标 |
| `actions` | `ReactNode` | 标题栏右上角操作插槽 |
| `children` | `ReactNode` | 面板主体内容 |
| `footer` | `ReactNode` | 底部插槽 |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | 视觉样式 |
| `loading` | `boolean` | 显示加载骨架屏 |
| `error` | `boolean` | 显示错误状态（`errorConfig`） |
| `collapsible` | `boolean` | 启用折叠控制；默认为 `false` |
| `defaultCollapsed` | `boolean` | 非受控区块的初始折叠状态 |
| `mountOnEnter` | `boolean` | 首次展开时才挂载内容，并在后续折叠时保留状态 |
| `slotProps.header.headingComponent` | `h1` 到 `h6` | 独立于视觉尺寸指定语义化标题层级 |
| `collapsed` / `onCollapseChange` | `boolean` / 回调函数 | 受控折叠状态与状态变更请求回调 |

从 Prism 0.4.13 起，标题与折叠箭头共同构成一个按钮。点击其中任意一处、轻触标题行，或通过 Tab 键聚焦后按 Enter 或 Space 均可切换折叠状态。继续按 Tab 键则会聚焦到次级操作（例如 **Refresh**），触发这些操作会保持面板当前的展开/折叠状态不变。屏幕阅读器会播报标题和当前的展开状态。同一版本还新增了 `mountOnEnter` 和 `slotProps.header.headingComponent`。

此外还导出了 `DashboardBlockHeader`、`DashboardBlockContent` 和 `DashboardBlockFooter` 用于完全自定义的组合，以及 `useDashboardBlock` 来驱动折叠与加载状态。

折叠能力与折叠状态是相互独立的：如果不设置 `collapsible`，即使传入了折叠状态，区块仍会保持展开、不会渲染折叠按钮，并忽略来自上下文的折叠操作。自定义标题栏会从 `useDashboardBlockContext` 中读取相同的 `collapsible` 标志。启用折叠的区块会收起其完整的主体区域（包括加载、错误和空状态），而标题栏始终保持可见可用。

使用 `defaultCollapsed` 可由组件内部管理状态；将 `collapsed` 与 `onCollapseChange` 配对使用则可将状态交由调用方管理。在这两种模式下，回调函数都会上报请求变更的状态。由于公共 hook 只提供状态属性，在展开传入这些属性时需显式启用折叠能力：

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

外部控件可以调用该 hook 返回的 `actions.expand()`、`actions.collapse()` 和 `actions.toggleCollapse()` 来更新同一份受控状态。

## `<DataGridBlock>` — 可筛选 / 可排序 / 可分页表格 {#datagridblock--filterable--sortable--paginated-table}

这是最常用的区块。它封装了 **MUI X DataGrid**，并在单一属性 API 背后集成了工具栏、行操作、行选择以及空状态/错误状态。列配置使用 MUI 的 `GridColDef`，行数据则直接通过 `rows` 属性传入：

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

### 列配置 {#columns}

列配置即标准的 MUI X `GridColDef`——支持 `field`、`headerName`、`flex` / `width`、`sortable`、`renderCell`、`valueGetter` 等属性（而非自定义的 `ColumnDef`）。列可见性可通过 `columnVisibilityModel` / `onColumnVisibilityChange` 受控管理，也可通过工具栏的 `columnVisibility` 切换器控制。`<DataGridBlock>` 内部的自定义工具栏或插槽子组件可以通过 `@omnitron-dev/prism/blocks` 中的 `useDataGridBlockContext()` 读取表格状态。

### 行操作 {#row-actions}

`rowActions` 会渲染为每行的操作菜单——每项都有唯一键值，并在回调中接收该行数据与事件对象：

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

操作项支持 `disabled` / `hidden`（布尔值或 `(row) => boolean`）、`color` 以及 `divider`。（没有内置的 `confirm` 字段——如需二次确认，请在 `onClick` 中自行打开 `<ConfirmDialog>`。）

### 选择与批量操作 {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` 会返回 MUI 的 `GridRowSelectionModel`；你可以基于该选中结果驱动自己的批量操作栏。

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

### 服务端数据 — `useDataGridBlock` {#server-side-data--usedatagridblock}

对于由服务端驱动的分页、排序与筛选，请使用 `useDataGridBlock` hook：传入一个 `fetcher`，并将其返回值展开到区块上（服务端分页模式）：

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

工具栏会将以空格分隔的搜索词应用到 `filterModel.quickFilterValues`。客户端表格会在防抖窗口结束后立即筛选行数据；服务端表格则会将相同的搜索词传递给 `fetcher`，同时提供拼接后的文本 `quickFilterValue`。请将请求的 `signal` 转发给你的 HTTP 客户端，以取消已被新请求替代的旧请求。即使旧请求在服务端较晚完成，表格也只会展示最新一次请求的结果。按 Escape 键可清空搜索。传入 `toolbar={{ show: false }}` 可隐藏工具栏。

该 hook 还会返回 `refresh()` 和 `reset()`。对于客户端数据，只需传入完整的 `rows` 数组并使用默认的分页模式（`'client'`）即可。

## 何时使用区块 vs 自行组合组件 {#when-to-use-a-block-vs-compose-your-own}

| 适合使用区块的场景… | 适合自行组合组件的场景… |
| ----------------------- | ------------------------ |
| 页面符合标准交互模式 | 布局与模板存在差异 |
| 希望在多个相似页面间保持一致性 | 页面具有高度独特性 |
| 迭代速度比精细控制更重要 | 像素级控制比开发速度更重要 |
| 正在构建管理后台 / 运维操作界面 | 正在构建营销页 / 宣传展示页 |

区块本身就是由公共组件与 hook 组合而成的，因此退回到自定义组合的成本很低。如果 `<DataGridBlock>` 无法满足需求，你可以直接退回到 MUI X `<DataGrid>`（或 `<FilterToolbar>` + Prism `<Table>`），而无需改动页面的其余部分。

## 子路径导入 {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## 仅含路由守卫的入口点 {#guard-only-entry-point}

当你只需要路由守卫而不需要表单或布局依赖时，可以使用 `@omnitron-dev/prism/auth`：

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

该入口导出 `AuthGuard`、`GuestGuard`、`RoleBasedGuard`、`hasRole`、`hasPermission`、`createConditionalRender` 及其类型定义。路由守卫与路由库解耦。请提供一个由应用会话和当前服务端策略支持的身份验证 hook。`RoleBasedGuard` 会在渲染期间评估权限授予情况，从而避免在 effect 更新状态前的陈旧渲染中意外展示已被撤销权限的子组件。UI 守卫永远不能替代后端鉴权。

Omnitron 将此入口与[基于 RPC 派生的能力](../../omnitron/access.md)配合使用，从而在 Console 与 CLI 中保持一致的角色策略。

## 另请参阅 {#see-also}

- [组件目录](./components.md) — 区块的底层构成元素
- [布局](./layouts.md) — 承载区块的页面外壳
- [表单](./forms.md) — `<AuthBlock>` 所使用的底层原语
