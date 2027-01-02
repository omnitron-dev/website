---
sidebar_position: 3
id: "zh-tw/frontend/prism/blocks"
slug: "/zh-tw/docs/frontend/prism/blocks"
title: "區塊"
description: "全頁複合元件 — 放入頁面、填入插槽，即可交付完整畫面。"
locale: "zh-tw"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "560ad2d168602b21"
---

# 區塊 {#blocks}

區塊（Blocks）位於[版面配置](./layouts.md)與一般元件之上一個層級。它們是較高階的複合元件——包含驗證表單與守衛、可收合的儀表板面板、完整的資料表格——只要放進路由中、接上資料回呼函式，即可上線使用。

請從 `@omnitron-dev/prism/blocks` 匯入 `AuthBlock`、`DashboardBlock` 與 `DataGridBlock`。

## `AuthBlock` — 驗證表單與路由守衛 {#authblock}

`AuthBlock` 是一個包含現成驗證表單的**命名空間（namespace）**——提供 `AuthBlock.Login`、`AuthBlock.Register`、`AuthBlock.ForgotPassword`、`AuthBlock.ResetPassword`、`AuthBlock.VerifyCode`（同樣的元件也以獨立具名匯出提供，如 `LoginForm`、`RegisterForm` 等）。此處並沒有單一的 `<AuthBlock mode="…">` 元件——請直接渲染所需的表單並接上其 `onSubmit`：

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

### 表單類型 {#the-forms}

| 成員（命名空間） | 獨立匯出 | 提交酬載（Payload） |
| ------------------ | ----------------- | -------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### 通用表單 Props {#common-form-props}

| Prop | 型別 | 說明 |
| ---- | ---- | ----- |
| `onSubmit` | `(data) => Promise<void> \| void` | 表單提交處理函式 |
| `loading` | `boolean` | 停用表單並顯示進度指示。選填 — 詳見下方說明 |
| `disabled` | `boolean` | 停用表單 |
| `schema` | `z.ZodSchema` | 覆寫內建的 Zod 驗證結構 |
| `labels` | 各欄位標籤覆寫物件 | 用於 i18n 或文案自訂 |
| `sx` | `SxProps<Theme>` | 表單外層容器的樣式 |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI 插槽（slot）覆寫設定 |

表單內部採用 react-hook-form 搭配 Zod，因此開箱即支援電子郵件格式驗證與欄位層級錯誤訊息。

**您不需要為了防止重複提交而手動傳入 `loading`。**表單會等待您的 `onSubmit` 完成，並自動回退使用 react-hook-form 本身的 `isSubmitting`，因此在 Promise 尚未完成期間，所有控制項都會維持停用狀態。只有當*父層元件*擁有表單看不到的等待狀態時（例如登入完成後執行的導向流程，需要讓按鈕在 `onSubmit` 解析完成後仍維持停用），才需要傳入 `loading`。

**系統會顯示來自 `onSubmit` 的錯誤訊息，並先經過淨化處理。**當提交發生 rejection 時，表單會擷取錯誤並將訊息顯示在表單上方，除非內容看起來像是內部資訊——例如堆疊追蹤（stack frame）、errno、SQL 片段、檔案路徑，或外洩的憑證值。檢查機制比對的是*實際的值*，因此像是 `"Password must contain at least 2 digits"` 與 `"Reset token expired"` 會正常顯示給使用者，而 `password=hunter2` 或 JWT 則會被過濾掉。

### 各表單專屬 Props {#per-form-props}

| 表單 | Prop | 說明 |
| ---- | ---- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` 與 `showForgotPassword` 預設皆為 `true` |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` 預設為 `false`；`requireTerms` 預設為 `true` |
| Register / ResetPassword | `minPasswordLength` | 傳入內建驗證 schema 的最小密碼長度（預設為 `8`） |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | 預設為 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | 重新寄送按鈕再度啟用前的冷卻秒數（預設為 60） |

當第一次重新寄送的請求仍在進行中時，系統會阻擋第二次點擊，因此連點兩下只會送出一組驗證碼而非兩組——這在設有速率限制（rate-limited）的端點上特別重要，因為第二次嘗試往往正是導致使用者在完成流程前被鎖定的原因。

### 路由守衛 {#route-guards}

此區塊模組也匯出了可組合的路由守衛（每個守衛都會接收一個 `useAuth` hook，方便您接入自己的驗證狀態管理）：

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

`AuthGuard` 亦支援 `loadingComponent` 與 `unauthenticatedComponent`；`GuestGuard` 支援 `loadingComponent`、`onAuthenticated` 與 `authenticatedComponent`；而 `RoleBasedGuard` 則額外支援 `permissionStrategy`（`'any' | 'all'`，預設為 `'all'`）、`requireEmailVerified`（預設為 `false`），以及 `onAccessDenied`（呼叫時會傳入 `'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`）。

此外亦匯出了 `hasRole`、`hasPermission` 與 `createConditionalRender` 輔助函式，供行內權限檢查使用。`hasRole` 與 `hasPermission` 採用 fail-closed 設計：若傳入空的需求陣列（`[]`），一律回傳 `false`。

## `<DashboardBlock>` — 可收合內容面板 {#dashboardblock--collapsible-content-panel}

當頁面需要一個能獨立於相鄰區塊進行載入、失敗處理或收合的帶標題區段時，請使用 `DashboardBlock`。只要提供主要內容，並將次要指令放進 `actions` 即可。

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
| `title` / `subtitle` | `string` | 標頭文字 |
| `icon` | `ReactNode` | 標頭前置圖示 |
| `actions` | `ReactNode` | 標頭右上角插槽 |
| `children` | `ReactNode` | 面板主體內容 |
| `footer` | `ReactNode` | 頁尾插槽 |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | 視覺樣式與尺寸 |
| `loading` | `boolean` | 顯示載入骨架畫面（skeleton） |
| `loadingConfig` | `LoadingConfig` | 骨架畫面／載入指示覆寫設定（`skeleton`、`skeletonRows`、`loadingComponent`） |
| `error` | `boolean` | 顯示錯誤狀態（`errorConfig`） |
| `errorConfig` | `ErrorConfig` | 錯誤介面設定（`message`、`onRetry`、`errorComponent`） |
| `empty` | `boolean` | 顯示空狀態（`emptyConfig`） |
| `emptyConfig` | `EmptyConfig` | 空狀態介面設定（`title`、`description`、`icon`、`action`、`emptyComponent`） |
| `labels` | `DashboardBlockLabels` | 文案覆寫設定（`error`、`retry`、`expand`、`collapse`） |
| `catchErrors` | `boolean` | 使用內部含重試功能的 `<ErrorBoundary>` 包裹主體；預設為 `true` |
| `disablePadding` | `boolean` | 移除主體內距（padding）；預設為 `false` |
| `footerDivider` | `boolean` | 在 `footer` 上方顯示分隔線；預設為 `true` |
| `collapsible` | `boolean` | 啟用收合控制；預設為 `false` |
| `defaultCollapsed` | `boolean` | 非受控（uncontrolled）區塊的初始收合狀態 |
| `mountOnEnter` | `boolean` | 於第一次展開時才掛載內容，並在後續收合時保留狀態 |
| `slotProps` | `{ header?, content?, footer? }` | 插槽覆寫設定，包含 `slotProps.header.headingComponent`（`h1`–`h6`） |
| `collapsed` / `onCollapseChange` | `boolean` / 回呼函式 | 受控收合狀態與狀態變更請求回呼 |
| `sx` | `SxProps<Theme>` | 區塊外層容器的樣式 |

自 Prism 0.4.13 起，標題與展開箭頭會組成單一按鈕。您可以點擊任一處、輕觸標題列，或透過 Tab 聚焦後按下 Enter 或 Space 鍵來切換。接著按 Tab 會移動到次要操作（例如 **Refresh**），這些操作會維持面板目前的展開／收合狀態。螢幕閱讀器也會朗讀標題與目前的展開狀態。同一版本亦新增了 `mountOnEnter` 與 `slotProps.header.headingComponent`。

模組同時匯出了 `DashboardBlockHeader`、`DashboardBlockContent` 與 `DashboardBlockFooter` 以供完全自訂組合，並提供 `EmptyConfig` 與 `DashboardBlockLabels` 型別；而 `useDashboardBlock` 則用來驅動收合、載入與錯誤狀態（包含 `actions.setLoading()`、`actions.setError()`、`actions.clearError()` 與 `actions.reset()`）。

「能力（capability）」與「狀態（state）」是彼此分離的：若未設定 `collapsible`，即使傳入了收合狀態，區塊仍會保持展開、不渲染收合按鈕，並忽略來自 context 的收合操作。自訂標頭會從 `useDashboardBlockContext` 讀取相同的 `collapsible` 旗標。啟用收合功能的區塊會連同載入、錯誤與空狀態一併收合整個主體內容，同時保留標頭可供操作。

若要由內部管理狀態請使用 `defaultCollapsed`，若要由呼叫端管理狀態則請搭配使用 `collapsed` 與 `onCollapseChange`。在這兩種模式下，回呼函式都會回報請求的變更。公開 hook 會提供狀態相關 props，因此在展開（spread）這些 props 時請明確啟用收合能力：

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

外部控制項可使用該 hook 提供的 `actions.expand()`、`actions.collapse()` 與 `actions.toggleCollapse()` 來更新同一份受控狀態。

## `<DataGridBlock>` — 可篩選 / 可排序 / 可分頁資料表格 {#datagridblock--filterable--sortable--paginated-table}

這是使用頻率最高的區塊。它封裝了 **MUI X DataGrid**，並透過單一組 prop API 加入工具列、資料列操作、選取功能以及空狀態／錯誤狀態。欄位採用 MUI 的 `GridColDef`，而資料列則直接透過 `rows` prop 傳入：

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

### 欄位 {#columns}

欄位定義採用標準 MUI X 的 `GridColDef`——包含 `field`、`headerName`、`flex` / `width`、`sortable`、`renderCell`、`valueGetter` 等（並非自訂的 `ColumnDef`）。欄位顯示與否可透過 `columnVisibilityModel` / `onColumnVisibilityChange`，或透過工具列的 `columnVisibility` 切換器進行控制。`<DataGridBlock>` 內部的自訂工具列或插槽子元件可透過從 `@omnitron-dev/prism/blocks` 匯入的 `useDataGridBlockContext()` 讀取表格狀態。

### 資料列操作 {#row-actions}

當某一資料列有 1 至 2 個可見操作時，`rowActions` 會渲染為帶有 `Tooltip` 的行內 `IconButton`；當可見操作達 3 個以上時，則會自動收合為該資料列的下拉選單。每個操作都必須具備識別 key，並在觸發時接收該資料列與點擊事件（可使用 `rowActionsWidth` 調整操作欄寬度，預設為 `80`）：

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

操作項目支援 `disabled` / `hidden`（可為布林值或 `(row) => boolean`）、`color` 與 `divider`。（本元件沒有內建的 `confirm` 欄位——請在 `onClick` 中自行開啟 `<ConfirmDialog>`。）

### 選取與批次操作 {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` 會回報 MUI 的 `GridRowSelectionModel`；您可以依據該選取狀態來驅動自己的批次操作列。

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

在預設情況下，所有工具列控制項（`quickFilter`、`columnVisibility`、`densitySelector`、`export.csv`、`export.print`）、`selection.enabled` 與 `disableRowSelectionOnClick` 皆預設為 `true`，而 `height` 預設為 `500`。`DataGridToolbarConfig` 為了向前相容而宣告了 `export.excel`、`export.fileName` 與 `columnVisibility.defaultModel`，但在 `v0.4.47` 中尚未串接至 MUI X `DataGrid`；若您需要自訂初始欄位顯示狀態或匯出選項，請直接在 `<DataGridBlock>` 上傳入 `columnVisibilityModel` 或 `slotProps`。其他 `<DataGridBlock>` props 還包含 `error`、`errorMessage`、`onRetry`、`density`、`autoHeight`、`height`、`hideFooter`、`rowHeight`、`onRowDoubleClick`、`selectionModel`、`slots`、`slotProps`，以及 `disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` / `disableVirtualization` 等開關。

### 伺服器端資料 — `useDataGridBlock` {#server-side-data--usedatagridblock}

針對由伺服器端驅動的分頁／排序／篩選需求，請使用 `useDataGridBlock` hook：傳入一個 `fetcher`，並將其回傳的狀態與處理函式接上處於伺服器分頁模式的區塊。請**不要**直接將 `grid` 展開傳入 `<DataGridBlock>`——`grid.error` 的型別是 `Error | null`，而 `<DataGridBlock>` 的 `error` prop 是 `boolean`（請以 `error={!!grid.error}` 與 `errorMessage={grid.error?.message}` 進行轉換），且 `total`、`refresh` 與 `reset` 皆非 `DataGridBlock` 的 props：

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

工具列會將以空白分隔的搜尋詞套用至 `filterModel.quickFilterValues`。用戶端表格會在防抖（debounce）視窗結束後立即篩選資料列；伺服器端表格則會將相同的搜尋詞傳給 `fetcher`，並同時提供組合後的字串 `quickFilterValue`。請將請求參數中的 `signal` 轉傳給您的 HTTP 用戶端，以便取消已被新請求取代的舊作業。即使伺服器稍後才完成較早發出的請求，表格也只會顯示最新一次請求的回應。按下 Escape 鍵可清除搜尋。若要隱藏工具列，請傳入 `toolbar={{ show: false }}`。

此 hook 亦接受 `initialSortModel`、`initialFilterModel`、`autoFetch`（預設為 `true`）與 `keepPreviousData`（預設為 `true`），並會回傳 `error`（`Error | null`）、`refresh()` 與 `reset()`。若為用戶端資料，只需直接傳入完整的 `rows` 陣列並使用預設（`'client'`）的分頁模式即可。

## 何時使用區塊與自行組合元件 {#when-to-use-a-block-vs-compose-your-own}

| 適合使用區塊的情況… | 適合自行組合元件的情況… |
| ----------------------- | ------------------------ |
| 畫面符合標準模式 | 版面配置與範本不同 |
| 希望多個相似畫面保持一致 | 該畫面具有獨特性 |
| 迭代速度比細部控制更重要 | 像素級精準度比速度更重要 |
| 正在建置管理／維運人員介面 | 正在建置行銷／宣傳頁面 |

這些區塊皆是由公開元件與 hooks 組合而成，因此切換成本很低。如果 `<DataGridBlock>` 已不敷使用，您可以直接改用 MUI X `<DataGrid>`（或 `<FilterToolbar>` 搭配 Prism `<Table>`），而無須改動頁面上的其餘部分。

## 子路徑匯入 {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## 僅含 Guard 的進入點 {#guard-only-entry-point}

當您需要 guard 但不需要表單或版面配置相依性時，請使用 `@omnitron-dev/prism/auth`：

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

此進入點匯出 `AuthGuard`、`GuestGuard`、`RoleBasedGuard`、`hasRole`、`hasPermission`、`createConditionalRender` 及其型別。Guard 與路由器無關，請提供由應用程式工作階段與目前伺服器原則支援的身份驗證 hook。`RoleBasedGuard` 會在算繪期間評估授權，因此當 effect 更新狀態時，已被撤銷的子元件不會在過時的算繪中短暫出現。UI guard 永遠無法取代後端授權檢查。

Omnitron 會將此進入點搭配 [RPC 衍生權限](../../omnitron/access.md) 使用，藉此在 Console 與 CLI 中維持相同的角色原則。

## 延伸閱讀 {#see-also}

- [元件目錄](./components.md) — 區塊所採用的基礎元件
- [版面配置](./layouts.md) — 容納區塊的外層框架
- [表單](./forms.md) — `<AuthBlock>` 使用的基礎原語
