---
sidebar_position: 3
id: "zh/frontend/prism/blocks"
slug: "/zh/docs/frontend/prism/blocks"
title: "区块"
description: "整页级组合组件 —— 放入路由、填充插槽，即可快速交付完整页面。"
locale: "zh"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "776a5541088ddb55"
---

# 区块 {#blocks}

区块（Block）位于[布局](./layouts.md)与基础组件之上一层。它们是更高层级的组合组件——包括认证表单与守卫、可折叠的仪表盘面板、完整的数据表格——只需将其放入路由、接入你的数据回调即可快速交付页面。

从 `@omnitron-dev/prism/blocks` 导入 `AuthBlock`、`DashboardBlock` 和 `DataGridBlock`。

## `AuthBlock` — 认证表单与路由守卫 {#authblock}

`AuthBlock` 是一个包含开箱即用认证表单的**命名空间**——包括 `AuthBlock.Login`、`AuthBlock.Register`、`AuthBlock.ForgotPassword`、`AuthBlock.ResetPassword`、`AuthBlock.VerifyCode`（这些组件同时也作为独立导出提供，如 `LoginForm`、`RegisterForm` 等）。并不存在单一的 `<AuthBlock mode="…">` 组件——只需按需渲染对应的表单并绑定其 `onSubmit`：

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
| ---------------- | -------- | -------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### 通用表单 Props {#common-form-props}

| Prop | 类型 | 说明 |
| ---- | ---- | ---- |
| `onSubmit` | `(data) => Promise<void> \| void` | 表单提交处理函数 |
| `loading` | `boolean` | 禁用表单并显示加载进度。可选——见下文 |
| `disabled` | `boolean` | 禁用表单 |
| `schema` | `z.ZodSchema` | 覆盖内置的 Zod 校验规则 |
| `labels` | 按字段覆盖的标签 | 国际化（i18n）或文案自定义 |
| `sx` | `SxProps<Theme>` | 表单外层容器样式 |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI 插槽属性覆盖 |

这些表单内部基于 react-hook-form + Zod 构建——因此开箱即带有邮箱校验和字段级错误提示。

**你无需传入 `loading` 来防止重复提交。**
表单会自动 `await` 你的 `onSubmit` 并回退使用 react-hook-form 自身的 `isSubmitting` 状态，因此在 Promise 处于待定（pending）状态期间所有控件都会被禁用。仅当*父组件*持有表单无法感知的待定状态时才需传入 `loading`——例如登录后触发跳转的场景，此时按钮需要在 `onSubmit` 完成之后仍保持禁用。

**来自 `onSubmit` 的错误消息会经过脱敏处理后展示。** 异常（rejection）会被捕获并在表单上方渲染其错误消息，除非该消息看起来包含内部信息——例如堆栈帧、errno 错误码、SQL 片段、文件路径或泄露的凭据值。该检测针对*值*进行匹配，因此像“Password must contain at least 2 digits”和“Reset token expired”这样的提示会展示给用户；而 `password=hunter2` 或 JWT 令牌则会被拦截。

### 各表单专属 Props {#per-form-props}

| 表单 | Prop | 说明 |
| ---- | ---- | ---- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | 传入内置校验 schema |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | 默认为 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | 重新发送按钮再次启用的冷却秒数（默认 60） |

在首个请求尚未完成时，重新发送操作会被保护以防止二次点击，因此双击只会发送一次验证码而非两次——这在存在限流保护的接口上尤为重要，因为第二次请求往往会导致用户正在完成的流程被锁定。

### 路由守卫 {#route-guards}

该区块还导出了可组合的路由守卫（每个守卫均接收一个 `useAuth` Hook，以便接入你自己的认证状态存储）：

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

此外还导出了 `hasRole` / `hasPermission` / `createConditionalRender` 辅助函数，用于内联权限判断。

## `<DashboardBlock>` — 可折叠内容面板 {#dashboardblock--collapsible-content-panel}

当你需要一个独立于相邻区域进行加载、报错或折叠的带标题区块时，可以使用 `DashboardBlock`。只需传入主体内容，并将次要操作放入 `actions` 中即可。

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
| `title` / `subtitle` | `string` | 标题文本 |
| `icon` | `ReactNode` | 标题前置图标 |
| `actions` | `ReactNode` | 右上角标题栏操作插槽 |
| `children` | `ReactNode` | 面板主体内容 |
| `footer` | `ReactNode` | 底部插槽 |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | 视觉风格与尺寸 |
| `loading` | `boolean` | 显示加载骨架屏 |
| `error` | `boolean` | 显示错误状态（`errorConfig`） |
| `collapsible` | `boolean` | 启用折叠控制；默认为 `false` |
| `defaultCollapsed` | `boolean` | 非受控区块的初始折叠状态 |
| `mountOnEnter` | `boolean` | 首次展开时才挂载内容，并在后续折叠时保留其状态 |
| `slotProps.header.headingComponent` | `h1` 至 `h6` | 独立于视觉尺寸选择语义化标题层级 |
| `collapsed` / `onCollapseChange` | `boolean` / 回调函数 | 受控折叠状态及变更请求回调 |

从 Prism 0.4.13 起，标题与折叠箭头共同组成一个按钮。点击任意一处、轻触标题行，或使用 Tab 键聚焦后按 Enter 或 Space 即可切换折叠。随后按 Tab 键将聚焦至诸如**刷新**等次要操作按钮，点击这些按钮会保持面板当前折叠状态不变。屏幕阅读器会播报标题与展开状态。同一版本还新增了 `mountOnEnter` 和 `slotProps.header.headingComponent`。

同时导出了 `DashboardBlockHeader`、`DashboardBlockContent` 和 `DashboardBlockFooter` 用于完全自定义的组合，以及用于驱动折叠/加载状态的 `useDashboardBlock`。

能力（capability）与状态（state）相互独立：若未启用 `collapsible`，即便传入了折叠状态，区块仍会保持展开、不渲染折叠按钮且忽略上下文中的折叠操作。自定义头部组件通过 `useDashboardBlockContext` 读取同一个 `collapsible` 标志。启用折叠的区块会收起其完整的主体内容，包括加载中、错误及空状态；其标题栏则始终保持可用。

使用 `defaultCollapsed` 管理内部状态，或将 `collapsed` 与 `onCollapseChange` 配对使用以由调用方控制状态。无论处于哪种模式，该回调都会上报折叠状态变更请求。公共 Hook 会返回状态 Props，因此展开透传这些 Props 时请显式开启折叠能力：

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

外部控件可以调用该 Hook 提供的 `actions.expand()`、`actions.collapse()` 和 `actions.toggleCollapse()` 来更新同一个受控状态。

## `<DataGridBlock>` — 可筛选 / 可排序 / 可分页表格 {#datagridblock--filterable--sortable--paginated-table}

使用最广泛的区块。它封装了 **MUI X DataGrid**，并在统一的 Prop API 背后集成了工具栏、行操作、行选择以及空状态/错误状态。列配置采用标准的 MUI `GridColDef`，行数据则通过 `rows` Prop 直接传入：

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

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="zh" />

### 列定义 {#columns}

列定义即为标准的 MUI X `GridColDef`——包含 `field`、`headerName`、`flex` / `width`、`sortable`、`renderCell`、`valueGetter` 等（而非自造的 `ColumnDef`）。列可见性可通过 `columnVisibilityModel` / `onColumnVisibilityChange` 或工具栏的 `columnVisibility` 切换器进行控制。

### 行操作 {#row-actions}

`rowActions` 渲染在每行的操作菜单中——每一项带有唯一键，并在点击时接收当前行数据与事件对象：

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

操作项支持 `disabled` / `hidden`（布尔值或 `(row) => boolean`）、`color` 以及 `divider`。（没有内置的 `confirm` 字段——请在 `onClick` 中自行打开 `<ConfirmDialog>`。）

### 选择与批量操作 {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` 会回调 MUI 的 `GridRowSelectionModel`；你可以基于该选中集合驱动自己的批量操作栏。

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

对于由服务端驱动的分页、排序与筛选，可使用 `useDataGridBlock` Hook：传入一个 `fetcher` 函数并将返回结果展开到区块组件上（服务端分页模式）：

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

工具栏会将空格分隔的搜索词应用到 `filterModel.quickFilterValues`。客户端表格会在防抖窗口结束后立即对行数据进行过滤；服务端表格则会将相同的搜索词传递给 `fetcher`，同时提供拼接后的文本 `quickFilterValue`。请将请求的 `signal` 透传给你的 HTTP 客户端，以便取消已被取代的旧请求。即使服务端较晚才完成旧请求的响应，表格也只会展示最新一次请求的响应结果。按 Esc 键可清空搜索框。传入 `toolbar={{ show: false }}` 可隐藏工具栏。

该 Hook 还会返回 `refresh()` 和 `reset()` 方法。对于客户端数据，只需传入完整的 `rows` 数组并使用默认的分页模式（`'client'`）即可。

## 何时使用区块 vs 自行组合组件 {#when-to-use-a-block-vs-compose-your-own}

| 何时选用区块…… | 何时自行组合组件…… |
| -------------- | ------------------ |
| 页面符合标准交互模式 | 布局与标准模板不同 |
| 希望在多个相似页面间保持一致性 | 页面具有高度独特性 |
| 迭代速度比精细控制更重要 | 像素级精准控制比开发速度更重要 |
| 正在构建管理后台 / 运维控制台界面 | 正在构建营销 / 产品宣传页面 |

区块本身就是基于公共组件与 Hook 组合而成的，因此退回底层组装的成本很低。如果 `<DataGridBlock>` 无法满足需求，你可以直接改用 MUI X `<DataGrid>`（或 `<FilterToolbar>` 搭配 Prism 的 `<Table>`），而无需改动页面的其余部分。

## 子路径导入 {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## 仅含守卫的入口 {#guard-only-entry-point}

当你只需要路由守卫而不想引入表单或布局依赖时，请使用 `@omnitron-dev/prism/auth`：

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

该入口导出 `AuthGuard`、`GuestGuard`、`RoleBasedGuard`、`hasRole`、`hasPermission`、`createConditionalRender` 及其相关类型。这些守卫与路由实现无关，只需传入由应用会话与当前服务端策略支持的认证 Hook 即可。`RoleBasedGuard` 会在渲染期间评估权限，因此即使在 Effect 更新状态的过程中，权限已被撤销的子组件也不会在过期渲染中闪现。UI 守卫永远不能替代后端鉴权。

Omnitron 将此入口与[基于 RPC 派生的能力（capabilities）](../../omnitron/access.md)配合使用，从而在 Console 与 CLI 中保持一致的角色策略。

## 另请参阅 {#see-also}

- [组件目录](./components.md) — 构成区块的基础组件
- [布局](./layouts.md) — 承载区块的外壳容器
- [表单](./forms.md) — `<AuthBlock>` 所使用的底层原语
