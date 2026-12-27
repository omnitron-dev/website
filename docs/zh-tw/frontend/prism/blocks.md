---
sidebar_position: 3
id: "zh-tw/frontend/prism/blocks"
slug: "/zh-tw/docs/frontend/prism/blocks"
title: "區塊"
description: "完整頁面複合元件 — 直接放入、填入插槽，即可交付畫面。"
locale: "zh-tw"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "776a5541088ddb55"
---

# 區塊 {#blocks}

區塊位於[版面配置](./layouts.md)與元件的上一層。
它們是更高層級的複合元件（包含驗證表單與路由守衛、可收合的儀表板面板、完整的資料格線），讓你直接放入路由、連接資料回呼函式即可交付功能。

從 `@omnitron-dev/prism/blocks` 匯入 `AuthBlock`、`DashboardBlock` 與 `DataGridBlock`。

## `AuthBlock` — 驗證表單與路由守衛 {#authblock}

`AuthBlock` 是一個包含現成驗證表單的**命名空間（namespace）** —
`AuthBlock.Login`、`AuthBlock.Register`、`AuthBlock.ForgotPassword`、
`AuthBlock.ResetPassword`、`AuthBlock.VerifyCode`（這些元件也分別以 `LoginForm`、
`RegisterForm` 等名稱單獨匯出）。這裡沒有單一的 `<AuthBlock mode="…">`
元件 — 請直接渲染你需要的表單並連接它的 `onSubmit`：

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

| 成員（命名空間） | 獨立匯出 | 送出酬載（payload） |
| ------------------ | ----------------- | -------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### 通用表單屬性 {#common-form-props}

| 屬性 | 型別 | 說明 |
| ---- | ---- | ----- |
| `onSubmit` | `(data) => Promise<void> \| void` | 表單的送出處理函式 |
| `loading` | `boolean` | 停用表單並顯示進度。選填 — 詳見下方說明 |
| `disabled` | `boolean` | 停用表單 |
| `schema` | `z.ZodSchema` | 覆寫內建的 Zod 驗證規則 |
| `labels` | 各欄位標籤覆寫物件 | 國際化（i18n）或文案自訂 |
| `sx` | `SxProps<Theme>` | 表單外層容器的樣式 |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI 插槽（slot）覆寫設定 |

這些表單內部使用 react-hook-form + Zod — 你可以免費獲得電子郵件驗證與欄位層級的錯誤提示。

**你不需要為了防止重複送出而傳入 `loading`。**
表單會等待你的 `onSubmit` 執行完成，並自動回退使用 react-hook-form 自身的 `isSubmitting` 狀態，因此在 Promise 尚未完成期間，所有控制項都會維持停用。只有當*父層元件*擁有表單看不見的等待狀態時才需要傳入 `loading` — 例如登入後執行的頁面重新導向，需要在 `onSubmit` 解析完成後仍維持按鈕停用狀態。

**來自 `onSubmit` 的錯誤訊息會經過淨化處理後顯示。** Promise 被拒絕（rejection）時會被攔截，並將其錯誤訊息渲染在表單上方，除非該訊息看起來像是內部資訊 — 例如堆疊追蹤框架（stack frame）、errno 錯誤碼、SQL 片段、檔案路徑或外洩的憑證值。檢查機制比對的是*實際的值*，因此「Password must contain at least 2 digits」與「Reset token expired」會正常顯示給使用者；而 `password=hunter2` 與 JWT 則不會外洩。

### 各表單專屬屬性 {#per-form-props}

| 表單 | 屬性 | 說明 |
| ---- | ---- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | 傳遞給內建的驗證結構（schema） |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | 預設為 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | 重新啟用重寄按鈕前的冷卻秒數（預設為 60） |

當第一個重寄請求仍在進行中時，系統會防止使用者再次點擊重寄，因此連按兩下只會寄出一組驗證碼而非兩組 — 這在設有速率限制（rate-limited）的端點上尤為重要，因為第二次嘗試往往會導致使用者在完成流程前就被鎖定。

### 路由守衛 {#route-guards}

此區塊也匯出可組合的路由守衛（每個守衛都會接收一個 `useAuth` hook，讓你接入自己的驗證狀態儲存區）：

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

另外也匯出 `hasRole` / `hasPermission` / `createConditionalRender` 輔助函式，供行內條件檢查使用。

## `<DashboardBlock>` — 可收合的內容面板 {#dashboardblock--collapsible-content-panel}

當你需要一個能獨立於相鄰區塊進行載入、顯示錯誤或收合的帶標題區塊時，請使用 `DashboardBlock`。只要提供內容，並將次要指令放入 `actions` 即可。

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
| ---- | ---- | ------- |
| `title` / `subtitle` | `string` | 標頭文字 |
| `icon` | `ReactNode` | 標頭前置圖示 |
| `actions` | `ReactNode` | 標頭右上角插槽 |
| `children` | `ReactNode` | 面板主體內容 |
| `footer` | `ReactNode` | 頁尾插槽 |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | 視覺樣式 |
| `loading` | `boolean` | 顯示載入骨架畫面（skeleton） |
| `error` | `boolean` | 顯示錯誤狀態（`errorConfig`） |
| `collapsible` | `boolean` | 啟用收合控制項；預設為 `false` |
| `defaultCollapsed` | `boolean` | 非受控區塊的初始狀態 |
| `mountOnEnter` | `boolean` | 首次展開時掛載內容，並在後續收合時保留狀態 |
| `slotProps.header.headingComponent` | `h1` 至 `h6` | 獨立於視覺大小之外，選擇語意化的標題層級 |
| `collapsed` / `onCollapseChange` | `boolean` / 回呼函式 | 受控狀態與請求變更的事件回呼 |

自 Prism 0.4.13 起，標題與展開箭頭（chevron）合併為單一按鈕。你可以點擊兩者任一處、輕觸標題列，或使用 Tab 鍵聚焦後按下 Enter 或空白鍵。接著按 Tab 鍵會移動至次要操作（例如**重新整理（Refresh）**），這些操作會讓面板維持在目前的狀態。螢幕報讀器（screen reader）會播報標題與展開狀態。同一個版本也新增了 `mountOnEnter` 與 `slotProps.header.headingComponent`。

套件也匯出 `DashboardBlockHeader`、`DashboardBlockContent` 與 `DashboardBlockFooter` 供完全自訂組合使用，並由 `useDashboardBlock` 驅動收合與載入狀態。

能力（capability）與狀態（state）是分開的：若未設定 `collapsible`，即使傳入了收合狀態，區塊仍會保持展開、不渲染收合按鈕，並忽略來自 context 的收合動作。自訂標頭會從 `useDashboardBlockContext` 讀取相同的 `collapsible` 旗標。啟用收合功能的區塊會收合其完整主體，包含載入、錯誤與空狀態；標頭則會維持可用狀態。

若要使用內部狀態請設定 `defaultCollapsed`，若要由呼叫端控制狀態，則請搭配 `collapsed` 與 `onCollapseChange`。在兩種模式下，此回呼函式都會回報請求的狀態變更。公開的 hook 會提供狀態屬性，因此在展開（spread）這些屬性時請明確啟用收合能力：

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

外部控制項可以使用該 hook 的 `actions.expand()`、`actions.collapse()` 與 `actions.toggleCollapse()` 來更新同一份受控狀態。

## `<DataGridBlock>` — 可篩選 / 排序 / 分頁的資料表 {#datagridblock--filterable--sortable--paginated-table}

最常使用的區塊。它封裝了 **MUI X DataGrid**，並在單一屬性 API 背後加入了工具列、資料列操作（row actions）、選取功能，以及空狀態／錯誤狀態。欄位定義採用 MUI `GridColDef`，資料列則直接透過 `rows` 屬性傳入：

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

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="zh-tw" />

### 欄位設定 {#columns}

欄位採用標準的 MUI X `GridColDef` — `field`、`headerName`、
`flex` / `width`、`sortable`、`renderCell`、`valueGetter` 等
（而非自訂的 `ColumnDef`）。欄位顯示與否可透過 `columnVisibilityModel` / `onColumnVisibilityChange`，或透過工具列的 `columnVisibility` 切換器來控制。

### 資料列操作 {#row-actions}

`rowActions` 會渲染在每列專屬的選單中 — 每個項目都設有鍵值（key），並會接收到該列資料與事件物件：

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

操作項目支援 `disabled` / `hidden`（布林值或 `(row) => boolean`）、`color` 以及 `divider`。（這裡沒有內建的 `confirm` 欄位 — 請在 `onClick` 中自行開啟 `<ConfirmDialog>`。）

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

針對由伺服器驅動的分頁、排序與篩選，請使用 `useDataGridBlock` hook：傳入一個 `fetcher` 函式，並將其回傳值展開傳遞給區塊（伺服器分頁模式）：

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

工具列會將以空白分隔的搜尋詞彙套用至 `filterModel.quickFilterValues`。用戶端資料格線會在防抖（debounce）視窗結束後立即篩選資料列；伺服器端資料格線則會將相同的詞彙傳遞給 fetcher，同時也會以合併文字的形式提供 `quickFilterValue`。請將請求的 `signal` 轉發至你的 HTTP 用戶端，以取消已被取代的舊工作。即使伺服器較晚完成舊的請求，資料格線也只會顯示最新的回應。按下 Escape 鍵可清除搜尋內容。傳入 `toolbar={{ show: false }}` 即可省略工具列。

該 hook 也會回傳 `refresh()` 與 `reset()`。若為用戶端資料，只需傳入完整的 `rows` 陣列並使用預設的（`'client'`）分頁模式即可。

## 何時使用區塊 vs 自行組合元件 {#when-to-use-a-block-vs-compose-your-own}

| 適合使用區塊的情況… | 適合自行組合元件的情況… |
| ----------------------- | ------------------------ |
| 畫面符合標準模式 | 版面配置與範本不同 |
| 你希望多個相似畫面保持一致 | 該畫面具有獨特性 |
| 迭代速度比細部控制更重要 | 像素級精準度比開發速度更重要 |
| 你正在建置管理後台／操作員介面 | 你正在建置行銷／宣傳簡介頁面 |

區塊是由公開的元件與 hooks 組合而成，因此拆開改用底層元件的成本很低。當 `<DataGridBlock>` 無法滿足進階需求時，你可以直接改用 MUI X `<DataGrid>`（或是 `<FilterToolbar>` 搭配 Prism `<Table>`），而無須更動頁面的其餘部分。

## 子路徑匯入 {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## 僅含守衛的進入點 {#guard-only-entry-point}

當你只需要守衛而不希望引入表單或版面配置相依套件時，請使用 `@omnitron-dev/prism/auth`：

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

此進入點會匯出 `AuthGuard`、`GuestGuard`、`RoleBasedGuard`、`hasRole`、`hasPermission`、`createConditionalRender` 及其型別。守衛與路由器（router）無關。請提供一個由應用程式工作階段（session）與目前伺服器政策支援的驗證 hook。`RoleBasedGuard` 會在渲染期間評估授權，因此當 effect 正在更新狀態時，被撤銷權限的子元件不會因過時渲染（stale render）而短暫出現。UI 守衛永遠無法取代後端授權。

Omnitron 會將此進入點搭配[源自 RPC 的權能](../../omnitron/access.md)使用，藉此在 Console 與 CLI 中維持一致的角色政策。

## 延伸閱讀 {#see-also}

- [元件目錄](./components.md) — 區塊所組成的基礎元件
- [版面配置](./layouts.md) — 容納區塊的頁面外殼
- [表單](./forms.md) — `<AuthBlock>` 所使用的基礎原語
