---
sidebar_position: 3
id: "zh-tw/frontend/prism/blocks"
slug: "/zh-tw/docs/frontend/prism/blocks"
title: "區塊"
description: "全頁複合元件——直接放入、填入插槽，即可交付畫面。"
locale: "zh-tw"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "22d600e497139bb6"
---

# 區塊 {#blocks}

區塊位於[版面配置](./layouts.md)與元件之上的一層。它們是更高階的複合元件——包含驗證表單與守衛、可收合的儀表板面板、完整的資料表格——只要放進路由中、接上資料回呼函式即可交付使用。

從 `@omnitron-dev/prism/blocks` 匯入 `AuthBlock`、`DashboardBlock` 與 `DataGridBlock`。

## `AuthBlock` — 驗證表單與路由守衛 {#authblock}

`AuthBlock` 是現成驗證表單的**命名空間**——包含 `AuthBlock.Login`、`AuthBlock.Register`、`AuthBlock.ForgotPassword`、`AuthBlock.ResetPassword`、`AuthBlock.VerifyCode`（這些元件也以 `LoginForm`、`RegisterForm` 等名稱個別匯出）。並沒有單一的 `<AuthBlock mode="…">` 元件——請直接繪製所需的表單並接上其 `onSubmit`：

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

| 成員（命名空間） | 獨立匯出 | 提交酬載 |
| ------------------ | -------- | -------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### 通用表單屬性 {#common-form-props}

| 屬性 | 型別 | 說明 |
| ---- | ---- | ---- |
| `onSubmit` | `(data) => Promise<void> \| void` | 表單的提交處理函式 |
| `loading` | `boolean` | 停用表單並顯示進度。選填——請見下文 |
| `disabled` | `boolean` | 停用表單 |
| `schema` | `z.ZodSchema` | 覆寫內建的 Zod 驗證規則 |
| `labels` | 各欄位標籤覆寫物件 | 國際化（i18n）／文案自訂 |
| `sx` | `SxProps<Theme>` | 表單外層容器的樣式 |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI 插槽覆寫設定 |

這些表單內部採用 react-hook-form 搭配 Zod，因此內建即提供電子郵件驗證與欄位層級的錯誤訊息。

**你不需要為了防止重複提交而傳入 `loading`。**表單會等待你的 `onSubmit` 執行完成，並退回使用 react-hook-form 自身的 `isSubmitting`，因此在 Promise 處於待處理（pending）期間所有控制項都會保持停用。只有當*父元件*持有表單無法察覺的待處理狀態時——例如登入後執行的重新導向，需要在 `onSubmit` 解析完成後仍維持按鈕停用——才需傳入 `loading`。

**來自 `onSubmit` 的錯誤訊息會經過淨化處理後再顯示。**若發生拒絕（rejection），系統會擷取其訊息並繪製於表單上方，但若看起來屬於內部資訊——例如堆疊框架、errno 錯誤碼、SQL 片段、檔案路徑或外洩的憑證值——則會加以過濾。此機制比對的是*值本身*，因此「Password must contain at least 2 digits」與「Reset token expired」會呈現給使用者，而 `password=hunter2` 與 JWT 則不會。

### 個別表單屬性 {#per-form-props}

| 表單 | 屬性 | 說明 |
| ---- | ---- | ---- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | 套用至內建的驗證結構描述（schema） |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | 預設為 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | 重新啟用「重新傳送」按鈕前的等待秒數（預設為 60） |

當第一次請求尚未完成時，系統會防護「重新傳送」不被再次點擊，因此連點兩下只會寄出一個驗證碼而非兩個——這在設有速率限制的端點上尤為重要，避免第二次嘗試導致使用者在完成流程時遭到鎖定。

### 路由守衛 {#route-guards}

此區塊亦匯出可組合的路由守衛（每個守衛都會接收一個 `useAuth` Hook，方便你串接自己的驗證狀態儲存區）：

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

同時也匯出 `hasRole` / `hasPermission` / `createConditionalRender` 輔助函式，供行內權限檢查使用。

## `<DashboardBlock>` — 可收合內容面板 {#dashboardblock--collapsible-content-panel}

當需要一個具備標題、可獨立於相鄰區塊進行載入、顯示錯誤或摺疊的區段時，請使用 `DashboardBlock`。請提供主體內容，並將次要指令放入 `actions`。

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

| 屬性 | 型別 | 用途 |
| ---- | ---- | ---- |
| `title` / `subtitle` | `string` | 標頭文字 |
| `icon` | `ReactNode` | 標頭前置圖示 |
| `actions` | `ReactNode` | 標頭右上角插槽 |
| `children` | `ReactNode` | 面板主體 |
| `footer` | `ReactNode` | 頁尾插槽 |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | 視覺樣式 |
| `loading` | `boolean` | 顯示載入骨架（skeleton） |
| `error` | `boolean` | 顯示錯誤狀態（`errorConfig`） |
| `collapsible` | `boolean` | 啟用收合控制項；預設為 `false` |
| `defaultCollapsed` | `boolean` | 非受控區塊的初始狀態 |
| `mountOnEnter` | `boolean` | 首次展開時才掛載，並在後續收合時保留狀態 |
| `slotProps.header.headingComponent` | `h1` 至 `h6` | 獨立於視覺尺寸指定語意化的標題層級 |
| `collapsed` / `onCollapseChange` | `boolean` / 回呼函式 | 受控狀態與狀態變更請求回呼 |

自 Prism 0.4.13 起，標題與展開箭頭圖示合併為單一按鈕。可點擊其中任一處、輕觸標題列，或使用 Tab 鍵聚焦後按下 Enter 或 Space 鍵。接著按 Tab 會移至例如**重新整理**等次要動作，這些動作會維持面板當前的展開或收合狀態。螢幕閱讀器會播報標題與展開狀態。同一版本亦新增了 `mountOnEnter` 與 `slotProps.header.headingComponent`。

為了支援完全自訂的組合方式，套件亦匯出了 `DashboardBlockHeader`、`DashboardBlockContent` 與 `DashboardBlockFooter`，並可透過 `useDashboardBlock` 驅動收合與載入狀態。

能力與狀態是分開的：若未設定 `collapsible`，即使傳入了收合狀態，區塊仍會保持展開、不會繪製收合按鈕，且會忽略來自上下文（context）的收合動作。自訂標頭會從 `useDashboardBlockContext` 讀取相同的 `collapsible` 旗標。啟用收合功能後，區塊會收合整個主體內容（包含載入、錯誤與空白狀態），而標頭則維持可用。

若由元件內部管理狀態請使用 `defaultCollapsed`，若由呼叫端持有狀態則請搭配使用 `collapsed` 與 `onCollapseChange`。在這兩種模式下，該回呼都會回報請求的狀態變更。公開 Hook 會提供狀態屬性，因此在展開傳入這些屬性時請明確啟用收合能力：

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

外部控制項可使用該 Hook 的 `actions.expand()`、`actions.collapse()` 與 `actions.toggleCollapse()` 來更新同一份受控狀態。

## `<DataGridBlock>` — 可篩選 / 可排序 / 可分頁表格 {#datagridblock--filterable--sortable--paginated-table}

最常使用的區塊。它封裝了 **MUI X DataGrid**，並在單一屬性 API 背後整合了工具列、資料列動作、選取功能以及空白／錯誤狀態。欄位採用 MUI 的 `GridColDef`，資料列則直接透過 `rows` 屬性傳入：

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

欄位為標準的 MUI X `GridColDef`——支援 `field`、`headerName`、`flex` / `width`、`sortable`、`renderCell`、`valueGetter` 等屬性（並非自訂的 `ColumnDef`）。欄位顯示與否可透過 `columnVisibilityModel` / `onColumnVisibilityChange` 或工具列的 `columnVisibility` 切換器控制。`<DataGridBlock>` 內部的自訂工具列或插槽子元件可透過 `@omnitron-dev/prism/blocks` 匯出的 `useDataGridBlockContext()` 讀取表格狀態。

### 資料列動作 {#row-actions}

`rowActions` 會繪製於每一資料列的操作選單中——每個動作都具備鍵值，並會接收到該筆資料列與事件物件：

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

動作支援 `disabled` / `hidden`（布林值或 `(row) => boolean`）、`color` 與 `divider`。（沒有內建的 `confirm` 欄位——請在 `onClick` 中自行開啟 `<ConfirmDialog>`。）

### 選取與批次操作 {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` 會回報 MUI 的 `GridRowSelectionModel`；你可以根據該選取結果驅動自己的批次操作列。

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

### 伺服器端資料 — `useDataGridBlock` {#server-side-data--usedatagridblock}

針對由伺服器端驅動的分頁／排序／篩選，請使用 `useDataGridBlock` Hook：傳入一個 `fetcher` 並將其回傳值展開傳遞給區塊（伺服器端分頁模式）：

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

工具列會將以空白分隔的搜尋關鍵字套用至 `filterModel.quickFilterValues`。用戶端表格會在防抖（debounce）視窗結束後立即篩選資料列；伺服器端表格則會將相同的關鍵字傳遞給 fetcher，並可透過 `quickFilterValue` 取得串接後的文字。請將請求的 `signal` 轉傳給你的 HTTP 用戶端，以取消已被取代的舊請求。即使伺服器較晚完成舊的請求，表格仍只會顯示最新一次的回應結果。按下 Escape 鍵可清除搜尋。若要省略工具列，請傳入 `toolbar={{ show: false }}`。

該 Hook 亦會回傳 `refresh()` 與 `reset()`。若為用戶端資料，只需直接傳入完整的 `rows` 陣列，並使用預設的 `'client'` 分頁模式即可。

## 何時使用區塊，何時自行組合 {#when-to-use-a-block-vs-compose-your-own}

| 何時適合直接採用區塊 | 何時適合自行組合元件 |
| -------------------- | -------------------- |
| 畫面符合標準模式 | 版面配置與範本不同 |
| 希望在多個相似畫面間保持一致性 | 該畫面具有獨特性 |
| 迭代速度比細部控制更重要 | 像素級精準控制比開發速度更重要 |
| 正在建置管理後台／操作員介面 | 正在建置行銷／宣傳頁面 |

這些區塊皆由公開元件與 Hook 組合而成，因此抽換或改寫的成本很低。當 `<DataGridBlock>` 不敷使用時，可以直接改用 MUI X 的 `<DataGrid>`（或 `<FilterToolbar>` 搭配 Prism 的 `<Table>`），而無需更動頁面的其餘部分。

## 子路徑匯入 {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## 僅含守衛的進入點 {#guard-only-entry-point}

當你只需要守衛功能而不需要表單或版面配置相依套件時，請使用 `@omnitron-dev/prism/auth`：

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

此進入點匯出了 `AuthGuard`、`GuestGuard`、`RoleBasedGuard`、`hasRole`、`hasPermission`、`createConditionalRender` 及其相關型別。守衛本身不依賴特定路由器。請提供一個由應用程式工作階段（session）與當前伺服器原則所支援的驗證 Hook。`RoleBasedGuard` 會在繪製期間評估授權，因此當 effect 正在更新狀態時，已遭撤銷權限的子元件不會因過時繪製（stale render）而短暫出現。UI 守衛永遠無法取代後端授權。

Omnitron 將此進入點與[RPC 衍生的權限能力](../../omnitron/access.md)搭配使用，在 Console 與 CLI 中維持一致的角色原則。

## 延伸閱讀 {#see-also}

- [元件目錄](./components.md) — 區塊是由哪些元件組成的
- [版面配置](./layouts.md) — 承載區塊的外框容器
- [表單](./forms.md) — `<AuthBlock>` 內部所使用的基礎元件
