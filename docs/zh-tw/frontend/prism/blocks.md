---
sidebar_position: 3
id: "zh-tw/frontend/prism/blocks"
slug: "/zh-tw/docs/frontend/prism/blocks"
title: "區塊"
description: "整頁式複合元件——直接套用、填入插槽，即可交付完整畫面。"
locale: "zh-tw"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "bc5ba640b872dcbb"
---

# 區塊 {#blocks}

區塊位於[版面配置](./layouts.md)與元件的上一層。
它們是更高階的複合元件——包含驗證表單與路由守衛、可收合的儀表板面板、完整的資料表格——只需將其放入路由中並接上資料回呼函式，即可立即上線使用。

從 `@omnitron-dev/prism/blocks` 匯入 `AuthBlock`、`DashboardBlock` 與 `DataGridBlock`。

## `AuthBlock` — 驗證表單與路由守衛 {#authblock}

`AuthBlock` 是一個包含現成驗證表單的**命名空間**——提供 `AuthBlock.Login`、`AuthBlock.Register`、`AuthBlock.ForgotPassword`、`AuthBlock.ResetPassword` 與 `AuthBlock.VerifyCode`（這些元件也以 `LoginForm`、`RegisterForm` 等名稱個別匯出）。這裡並沒有單一的 `<AuthBlock mode="…">` 元件——請直接渲染所需的表單，並連接其 `onSubmit`：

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

<PrismExample example="auth-login" deferred="true" hydrate="visible" locale="zh-tw" />

### 表單種類 {#the-forms}

| 成員（命名空間） | 獨立匯出 | 送出承載資料 |
| ------------------ | ----------------- | -------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### 通用表單 Props {#common-form-props}

| Prop | 型別 | 說明 |
| ---- | ---- | ----- |
| `onSubmit` | `(data) => Promise<void> \| void` | 表單的送出處理函式 |
| `loading` | `boolean` | 停用控制項並顯示進度指示。選填——見下方說明 |
| `disabled` | `boolean` | 停用整個表單 |
| `schema` | `z.ZodSchema` | 覆寫內建的 Zod 驗證規則 |
| `labels` | 各欄位標籤覆寫設定 | 用於多語系（i18n）或文案自訂 |
| `sx` | `SxProps<Theme>` | 表單外層容器的樣式 |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI 插槽（slot）覆寫設定 |

這些表單內部使用 react-hook-form + Zod——開箱即享有電子郵件格式驗證與欄位層級錯誤提示。

**您不需要傳入 `loading` 來防止重複送出。**
表單會等待您的 `onSubmit` 執行完成，並自動回退使用 react-hook-form 自身的 `isSubmitting` 狀態，因此在 Promise 尚未完成期間，所有控制項都會保持停用。只有當*父元件*擁有表單本身無法感知的待處理狀態時（例如登入後執行的頁面跳轉，需要讓按鈕在 `onSubmit` 完成後仍維持停用），才需要傳入 `loading`。

**`onSubmit` 拋出的錯誤訊息會在淨化處理後顯示。** 若發生拒絕（rejection），系統會擷取該錯誤並在表單上方渲染訊息，除非該訊息看起來像是內部資訊——例如堆疊框架（stack frame）、errno、SQL 片段、檔案路徑或外洩的憑證值。檢查機制比對的是*值*本身，因此「Password must contain at least 2 digits」與「Reset token expired」會正常顯示給使用者，而 `password=hunter2` 與 JWT 則不會。

### 各表單專用 Props {#per-form-props}

| 表單 | Prop | 說明 |
| ---- | ---- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` 與 `showForgotPassword` 預設皆為 `true` |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` 預設為 `false`；`requireTerms` 預設為 `true` |
| Register / ResetPassword | `minPasswordLength` | 傳入內建驗證結構的最小長度（預設為 `8`） |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | 預設為 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | 重新傳送按鈕再次啟用前的冷卻秒數（預設為 60） |

在第一次請求尚未完成前，系統會阻擋第二次點擊「重新傳送」，因此連點兩下只會送出一組驗證碼而非兩組——這在設有速率限制（rate-limit）的端點上尤為重要，因為第二次嘗試往往會導致使用者在完成流程前遭到鎖定。

### 路由守衛 {#route-guards}

此區塊同時匯出可組合的路由守衛（每個守衛都會接收一個 `useAuth` hook，方便您接入自有的驗證狀態存放區）：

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

`AuthGuard` 亦支援 `loadingComponent` 與 `unauthenticatedComponent`；`GuestGuard` 支援 `loadingComponent`、`onAuthenticated` 與 `authenticatedComponent`；而 `RoleBasedGuard` 則額外支援 `permissionStrategy`（`'any' | 'all'`，預設為 `'all'`）、`requireEmailVerified`（預設為 `false`）以及 `onAccessDenied`（觸發時會傳入 `'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`）。

此外還匯出了 `hasRole`、`hasPermission` 與 `createConditionalRender` 輔助函式，供行內權限檢查使用。`hasRole` 與 `hasPermission` 採用「預設拒絕（fail-closed）」原則：傳入空的必要陣列（`[]`）時一律回傳 `false`。

## `<DashboardBlock>` — 可收合的內容面板 {#dashboardblock--collapsible-content-panel}

當您需要一個可獨立於相鄰元件進行載入、顯示錯誤或收合的標題區塊時，請使用 `DashboardBlock`。只要提供主要內容，並將次要指令放入 `actions` 即可。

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

<PrismExample example="dashboard-block" deferred="true" hydrate="visible" locale="zh-tw" />

| Prop | 型別 | 用途 |
| ---- | ---- | ------- |
| `title` / `subtitle` | `string` | 頁首標題文字 |
| `icon` | `ReactNode` | 頁首前置圖示 |
| `actions` | `ReactNode` | 頁首右上角插槽 |
| `children` | `ReactNode` | 面板主體內容 |
| `footer` | `ReactNode` | 頁尾插槽 |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | 視覺樣式 |
| `loading` | `boolean` | 顯示載入中骨架屏（skeleton） |
| `loadingConfig` | `LoadingConfig` | 骨架屏／載入器覆寫設定（`skeleton`、`skeletonRows`、`loadingComponent`） |
| `error` | `boolean` | 顯示錯誤狀態（`errorConfig`） |
| `errorConfig` | `ErrorConfig` | 錯誤介面設定（`message`、`onRetry`、`errorComponent`） |
| `empty` | `boolean` | 顯示空狀態（`emptyConfig`） |
| `emptyConfig` | `EmptyConfig` | 空狀態介面設定（`title`、`description`、`icon`、`action`、`emptyComponent`） |
| `labels` | `DashboardBlockLabels` | 文案覆寫設定（`error`、`retry`、`expand`、`collapse`） |
| `catchErrors` | `boolean` | 使用內部含有重試機制的 `<ErrorBoundary>` 包裹主體內容；預設為 `true` |
| `disablePadding` | `boolean` | 移除主體內容內距；預設為 `false` |
| `footerDivider` | `boolean` | 在 `footer` 上方渲染分隔線；預設為 `true` |
| `collapsible` | `boolean` | 啟用收合控制項；預設為 `false` |
| `defaultCollapsed` | `boolean` | 非受控（uncontrolled）區塊的初始狀態 |
| `mountOnEnter` | `boolean` | 僅在首次展開時掛載內容，並在後續收合時保留狀態 |
| `slotProps` | `{ header?, content?, footer? }` | 插槽覆寫設定，包含 `slotProps.header.headingComponent`（`h1`–`h6`） |
| `collapsed` / `onCollapseChange` | `boolean` / callback | 受控（controlled）狀態與狀態變更請求回呼 |
| `sx` | `SxProps<Theme>` | 區塊容器的樣式 |

自 Prism 0.4.13 起，標題與箭頭圖示整合為單一按鈕。您可以點擊任一處、輕觸標題列，或使用 Tab 鍵聚焦後按下 Enter 或空白鍵來切換收合。接著按 Tab 鍵會將焦點移至次要操作（例如 **Refresh**），這些操作會讓面板維持在目前的展開／收合狀態。螢幕閱讀器會播報標題名稱與展開狀態。同一版本亦新增了 `mountOnEnter` 與 `slotProps.header.headingComponent`。

系統亦匯出 `DashboardBlockHeader`、`DashboardBlockContent` 與 `DashboardBlockFooter` 供完全自訂組合使用，並提供 `useDashboardBlock` 來驅動收合、載入與錯誤狀態（包含 `actions.setLoading()`、`actions.setError()`、`actions.clearError()` 與 `actions.reset()`）。請注意，`EmptyConfig` 與 `DashboardBlockLabels` 是從該元件的內部模組匯出，並未從 `@omnitron-dev/prism/blocks` 的 barrel 檔案重新匯出。

「功能啟用」與「狀態」是分開處理的：若未設定 `collapsible`，即使傳入了收合狀態，區塊仍會保持展開、不渲染收合按鈕，並忽略來自 context 的收合動作。自訂頁首會從 `useDashboardBlockContext` 讀取相同的 `collapsible` 旗標。已啟用收合功能的區塊會收合其完整主體內容（包含載入、錯誤與空狀態），而頁首則會保持可見。

使用 `defaultCollapsed` 管理內部狀態，或搭配 `collapsed` 與 `onCollapseChange` 由呼叫端掌控狀態。無論採用哪種模式，該回呼函式都會回報請求的變更。由於公開的 hook 會提供狀態 props，展開傳遞這些 props 時請明確啟用收合功能：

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

外部控制項可使用該 hook 的 `actions.expand()`、`actions.collapse()` 與 `actions.toggleCollapse()` 來更新同一份受控狀態。

## `<DataGridBlock>` — 支援篩選／排序／分頁的資料表格 {#datagridblock--filterable--sortable--paginated-table}

這是最常使用的區塊元件。它封裝了 **MUI X DataGrid**，並在單一 prop API 後方整合了工具列、資料列操作、選取功能以及空狀態／錯誤狀態。欄位定義採用 MUI 的 `GridColDef`，資料列則透過 `rows` prop 直接傳入：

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

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="zh-tw" />

### 欄位設定 {#columns}

欄位即為標準的 MUI X `GridColDef`——包含 `field`、`headerName`、`flex` / `width`、`sortable`、`renderCell`、`valueGetter` 等屬性（而非自訂的 `ColumnDef`）。欄位顯示與否可透過 `columnVisibilityModel` / `onColumnVisibilityChange`，或工具列中的 `columnVisibility` 切換器來控制。位於 `<DataGridBlock>` 內部的自訂工具列或插槽子元件，可透過 `@omnitron-dev/prism/blocks` 匯出的 `useDataGridBlockContext()` 讀取資料表格狀態。

### 資料列操作 {#row-actions}

當單一資料列有 1–2 個可見操作時，`rowActions` 會渲染為帶有 `Tooltip` 的行內 `IconButton`；當可見操作達 3 個以上時，則會自動收合為該資料列專屬的下拉式選單。每個操作都必須帶有 key，且點擊時會收到該資料列物件與點擊事件（可使用 `rowActionsWidth` 調整操作欄寬度，預設為 `80`）：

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

每個操作支援 `disabled` / `hidden`（可為布林值或 `(row) => boolean` 函式）、`color` 與 `divider`。（目前沒有內建的 `confirm` 欄位——請在 `onClick` 中自行開啟您的 `<ConfirmDialog>`。）

### 選取與批次操作 {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` 會回報 MUI 的 `GridRowSelectionModel`；您可依據該選取結果自行驅動批次操作工具列。

### 工具列設定 {#toolbar-config}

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

在預設情況下，所有工具列控制項（`quickFilter`、`columnVisibility`、`densitySelector`、`export.csv`、`export.print`）、`selection.enabled` 與 `disableRowSelectionOnClick` 皆預設為 `true`，而 `height` 預設為 `500`。`export.excel`、`export.fileName` 與 `columnVisibility.defaultModel` 已基於向前相容性宣告於 `DataGridToolbarConfig` 中，但在 `v0.4.43` 尚未串接至 MUI X `DataGrid`；當您需要自訂初始欄位顯示狀態或匯出選項時，請直接在 `<DataGridBlock>` 上傳入 `columnVisibilityModel` 或 `slotProps`。其他 `<DataGridBlock>` props 還包含 `error`、`errorMessage`、`onRetry`、`density`、`autoHeight`、`height`、`hideFooter`、`rowHeight`、`onRowDoubleClick`、`selectionModel`、`slots`、`slotProps`，以及 `disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` / `disableVirtualization` 等開關選項。

### 伺服器端資料 — `useDataGridBlock` {#server-side-data--usedatagridblock}

若需要由伺服器端驅動分頁、排序與篩選，請使用 `useDataGridBlock` hook：傳入一個 `fetcher` 函式，並將其回傳的狀態與處理函式接至處於伺服器分頁模式的區塊上。請**勿**直接將 `grid` 展開（spread）到 `<DataGridBlock>` 上——`grid.error` 的型別為 `Error | null`，而 `<DataGridBlock>` 的 `error` prop 型別為 `boolean`（請使用 `error={!!grid.error}` 與 `errorMessage={grid.error?.message}` 進行轉換），且 `total`、`refresh` 與 `reset` 並非 `DataGridBlock` 的 props：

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

工具列會將以空白分隔的搜尋詞彙套用至 `filterModel.quickFilterValues`。用戶端資料表格會在防抖（debounce）時間視窗結束後立即篩選資料列；伺服器端資料表格則會將相同的詞彙傳遞給 `fetcher`，並提供合併後的純文字 `quickFilterValue`。請將請求的 `signal` 轉傳給您的 HTTP 用戶端，以取消已被取代的舊請求。即使伺服器較晚才完成先前的舊請求，資料表格也只會顯示最新一次的回應結果。按下 Escape 鍵可清除搜尋條件；若要隱藏工具列，請傳入 `toolbar={{ show: false }}`。

此 hook 亦接受 `initialSortModel`、`initialFilterModel`、`autoFetch`（預設為 `true`）與 `keepPreviousData`（預設為 `true`），並會回傳 `error`（`Error | null`）、`refresh()` 與 `reset()`。若為用戶端資料，只需傳入完整的 `rows` 陣列並使用預設的分頁模式（`'client'`）即可。

## 何時使用區塊 vs 自行組合元件 {#when-to-use-a-block-vs-compose-your-own}

| 適合使用區塊的情境… | 適合自行組合元件的情境… |
| ----------------------- | ------------------------ |
| 畫面符合標準模式 | 版面配置與範本不同 |
| 希望在多個相似畫面之間保持一致性 | 該畫面具有獨特性 |
| 迭代速度比細部控制更重要 | 像素級精準度比速度更重要 |
| 正在建置管理後台／維運介面 | 正在建置行銷／宣傳介紹頁面 |

這些區塊是由公開元件加上 Hook 組合而成，因此抽換與退場成本很低。如果 `<DataGridBlock>` 已不敷使用，您可以直接改用 MUI X 的 `<DataGrid>`（或 `<FilterToolbar>` 搭配 Prism `<Table>`），而無需更動頁面的其餘部分。

## 子路徑匯入 {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## 純守衛進入點 {#guard-only-entry-point}

當您只需要權限守衛，而不需要表單或版面配置相依套件時，請使用 `@omnitron-dev/prism/auth`：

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

此進入點匯出了 `AuthGuard`、`GuestGuard`、`RoleBasedGuard`、`hasRole`、`hasPermission`、`createConditionalRender` 及其型別。守衛與路由器無關。請提供由應用程式工作階段與目前伺服器原則支援的驗證 Hook。`RoleBasedGuard` 會在算繪期間評估授權，因此當 effect 更新狀態時，已被撤銷的子元件不會出現在過時的算繪結果中。UI 守衛永遠不能取代後端授權檢查。

Omnitron 將此進入點搭配 [RPC 衍生的功能權限](../../omnitron/access.md) 使用，藉此在 Console 與 CLI 中維持相同的角色原則。

## 延伸閱讀 {#see-also}

- [元件目錄](./components.md) — 區塊的組成基礎
- [版面配置](./layouts.md) — 承載區塊的外層框架
- [表單](./forms.md) — `<AuthBlock>` 所使用的基礎元件
