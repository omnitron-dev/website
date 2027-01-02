---
sidebar_position: 3
id: "ja/frontend/prism/blocks"
slug: "/ja/docs/frontend/prism/blocks"
title: "ブロック"
description: "フルページの複合コンポーネント — 1つ配置してスロットを埋めるだけで画面をリリースできます。"
locale: "ja"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "560ad2d168602b21"
---

# ブロック {#blocks}

ブロックは[レイアウト](./layouts.md)やコンポーネントの1つ上の階層に位置します。
認証フォーム＋ガード、折りたたみ可能なダッシュボードパネル、フル機能のデータグリッドといった高レベルな複合コンポーネントであり、ルートに配置してデータコールバックを接続するだけでそのままリリースできます。

`AuthBlock`、`DashboardBlock`、`DataGridBlock` は `@omnitron-dev/prism/blocks` からインポートします。

## `AuthBlock` — 認証フォーム＋ルートガード {#authblock}

`AuthBlock` は、すぐに使える認証フォーム（`AuthBlock.Login`、`AuthBlock.Register`、`AuthBlock.ForgotPassword`、`AuthBlock.ResetPassword`、`AuthBlock.VerifyCode`）をまとめた**名前空間（namespace）**です（同じコンポーネントは `LoginForm`、`RegisterForm` などとしても個別にエクスポートされています）。単一の `<AuthBlock mode="…">` コンポーネントは存在しません。必要なフォームをレンダリングし、その `onSubmit` を接続してください。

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

<PrismExample example="auth-login" deferred="true" hydrate="visible" locale="ja" />

### フォーム一覧 {#the-forms}

| メンバー（名前空間） | 個別エクスポート | 送信ペイロード |
| ------------------ | ----------------- | -------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### 共通フォーム Props {#common-form-props}

| Prop | 型 | 備考 |
| ---- | ---- | ----- |
| `onSubmit` | `(data) => Promise<void> \| void` | フォームの送信ハンドラー |
| `loading` | `boolean` | 無効化＋プログレス表示。省略可（下記参照） |
| `disabled` | `boolean` | フォームを無効化 |
| `schema` | `z.ZodSchema` | 組み込みの Zod バリデーションを上書き |
| `labels` | フィールドごとのラベル上書き | i18n／文言のカスタマイズ |
| `sx` | `SxProps<Theme>` | フォームラッパーのスタイル |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI スロットの上書き |

フォームは内部で react-hook-form + Zod を使用しているため、メールアドレスのバリデーションやフィールド単位のエラー表示が標準で利用できます。

**二重送信を防ぐために `loading` を渡す必要はありません。**
フォームは渡された `onSubmit` を await し、react-hook-form 自身の `isSubmitting` にフォールバックするため、Promise が保留中である間はすべてのコントロールが無効化されます。`loading` は、たとえばサインイン後に実行されるリダイレクトなど、フォーム側からは見えない保留状態を*親コンポーネント*が管理しており、`onSubmit` の解決後もボタンを無効のまま維持したい場合に渡してください。

**`onSubmit` からのエラーメッセージはサニタイズされたうえで表示されます。**
reject された場合はエラーが捕捉され、そのメッセージがフォームの上部にレンダリングされます。ただし、スタックフレーム、errno、SQL フラグメント、ファイルパス、漏洩した認証情報値など、内部情報に見えるものは除外されます。マッチングは*値*に対して行われるため、「Password must contain at least 2 digits」や「Reset token expired」といったメッセージはユーザーに表示されますが、`password=hunter2` や JWT は表示されません。

### フォーム別の Props {#per-form-props}

| フォーム | Prop | 備考 |
| ---- | ---- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` と `showForgotPassword` のデフォルトは `true` |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` のデフォルトは `false`、`requireTerms` のデフォルトは `true` |
| Register / ResetPassword | `minPasswordLength` | 組み込みスキーマに渡されます（デフォルト `8`） |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | デフォルト 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | 再送信が再び有効になるまでの秒数（デフォルト 60） |

最初のリクエストが処理中の間は再送信ボタンへの2回目のクリックがガードされるため、ダブルクリックしてもコードは2回ではなく1回だけ送信されます。レート制限のあるエンドポイントでは2回目の試行で完了間近のフローからユーザーがロックアウトされてしまうため、この仕組みが重要になります。

### ルートガード {#route-guards}

このブロックは、組み合わせ可能なルートガードもエクスポートしています（いずれも `useAuth` フックを受け取るため、独自の認証ストアを組み込めます）。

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

`AuthGuard` は `loadingComponent` と `unauthenticatedComponent` も受け付けます。`GuestGuard` は `loadingComponent`、`onAuthenticated`、`authenticatedComponent` を受け付けます。さらに `RoleBasedGuard` は `permissionStrategy`（`'any' | 'all'`、デフォルトは `'all'`）、`requireEmailVerified`（デフォルトは `false`）、および `onAccessDenied`（`'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'` を引数として呼び出されます）を受け付けます。

インラインでのチェック用に `hasRole`、`hasPermission`、`createConditionalRender` ヘルパーもエクスポートされています。`hasRole` と `hasPermission` はフェイルクローズ（安全側に倒す設計）になっており、必須配列として空配列（`[]`）を渡した場合は常に `false` を返します。

## `<DashboardBlock>` — 折りたたみ可能なコンテンツパネル {#dashboardblock--collapsible-content-panel}

周囲の要素から独立して読み込み、エラー表示、折りたたみを行うタイトル付きセクションには `DashboardBlock` を使用します。コンテンツ本体を渡し、補助的なコマンドは `actions` に配置してください。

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

<PrismExample example="dashboard-block" deferred="true" hydrate="visible" locale="ja" />

| Prop | 型 | 用途 |
| ---- | ---- | ------- |
| `title` / `subtitle` | `string` | ヘッダーテキスト |
| `icon` | `ReactNode` | ヘッダー先頭のアイコン |
| `actions` | `ReactNode` | ヘッダー右上のスロット |
| `children` | `ReactNode` | パネル本体 |
| `footer` | `ReactNode` | フッタースロット |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | 表示スタイル |
| `loading` | `boolean` | ローディングスケルトンを表示 |
| `loadingConfig` | `LoadingConfig` | スケルトン／ローダーの上書き（`skeleton`、`skeletonRows`、`loadingComponent`） |
| `error` | `boolean` | エラー状態を表示（`errorConfig`） |
| `errorConfig` | `ErrorConfig` | エラー UI 設定（`message`、`onRetry`、`errorComponent`） |
| `empty` | `boolean` | 空状態を表示（`emptyConfig`） |
| `emptyConfig` | `EmptyConfig` | 空状態 UI 設定（`title`、`description`、`icon`、`action`、`emptyComponent`） |
| `labels` | `DashboardBlockLabels` | 文言の上書き（`error`、`retry`、`expand`、`collapse`） |
| `catchErrors` | `boolean` | 本体を再試行機能付きの内部 `<ErrorBoundary>` でラップ。デフォルト `true` |
| `disablePadding` | `boolean` | 本体のパディングを削除。デフォルト `false` |
| `footerDivider` | `boolean` | `footer` の上に区切り線を描画。デフォルト `true` |
| `collapsible` | `boolean` | 折りたたみ操作を有効化。デフォルト `false` |
| `defaultCollapsed` | `boolean` | 非制御ブロックの初期状態 |
| `mountOnEnter` | `boolean` | 初回展開時にマウントし、以降の折りたたみでも状態を保持 |
| `slotProps` | `{ header?, content?, footer? }` | スロットの上書き（`slotProps.header.headingComponent`（`h1`–`h6`）を含む） |
| `collapsed` / `onCollapseChange` | `boolean` / コールバック | 制御された状態および要求された変更 |
| `sx` | `SxProps<Theme>` | ブロックコンテナのスタイル |

Prism 0.4.13 以降では、タイトルとシェブロンアイコンが1つのボタンを構成します。どちらかをクリックするか、見出し行をタップするか、Tab キーでフォーカスして Enter または Space を押して操作できます。その後 Tab キーを押すと **Refresh** などの補助アクションへフォーカスが移動し、パネルは現在の状態を維持します。スクリーンリーダーにはタイトルと展開状態が読み上げられます。同じバージョンで `mountOnEnter` と `slotProps.header.headingComponent` も追加されました。

完全なカスタム構成用に `DashboardBlockHeader`、`DashboardBlockContent`、`DashboardBlockFooter` が `EmptyConfig` 型および `DashboardBlockLabels` 型とともにエクスポートされており、`useDashboardBlock` によって折りたたみ・読み込み・エラーの各状態（`actions.setLoading()`、`actions.setError()`、`actions.clearError()`、`actions.reset()` を含む）を制御できます。

機能（capability）と状態（state）は分離されています。`collapsible` が有効でない場合、折りたたみ状態が渡されていてもブロックは展開されたままとなり、折りたたみボタンは描画されず、コンテキストの折りたたみアクションも無視されます。カスタムヘッダーは `useDashboardBlockContext` から同じ `collapsible` フラグを読み取ります。機能が有効なブロックは、ローディング・エラー・空状態を含む本体全体を一括で折りたたみますが、ヘッダーはそのまま利用できます。

内部状態として管理する場合は `defaultCollapsed` を使用し、呼び出し元が状態を管理する場合は `collapsed` と `onCollapseChange` を組み合わせて使用してください。このコールバックはどちらのモードでも要求された変更を通知します。公開フックは状態関連の Props を返すため、それらをスプレッド展開する際は機能を明示的に有効にしてください。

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

外部のコントロールからは、フックの `actions.expand()`、`actions.collapse()`、`actions.toggleCollapse()` を使用して同じ制御状態を更新できます。

## `<DataGridBlock>` — フィルタ・ソート・ページネーション対応テーブル {#datagridblock--filterable--sortable--paginated-table}

最もよく使われるブロックです。**MUI X DataGrid** をラップし、ツールバー、行アクション、選択機能、空状態／エラー状態を単一の Prop API の背後に統合しています。列には MUI の `GridColDef` を使用し、行データは `rows` prop で直接渡します。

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

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="ja" />

### 列定義 {#columns}

列は標準の MUI X `GridColDef`（`field`、`headerName`、`flex` / `width`、`sortable`、`renderCell`、`valueGetter` など）です（独自の `ColumnDef` ではありません）。列の表示／非表示は、`columnVisibilityModel` / `onColumnVisibilityChange` またはツールバーの `columnVisibility` トグルで制御します。`<DataGridBlock>` 内のカスタムツールバーやスロットの子要素は、`@omnitron-dev/prism/blocks` の `useDataGridBlockContext()` を通じてグリッドの状態を読み取ることができます。

### 行アクション {#row-actions}

ある行で表示されるアクションが 1〜2 個の場合、`rowActions` は `Tooltip` 付きのインライン `IconButton` として描画されます。3 個以上のアクションが表示される場合は、行ごとのドロップダウンメニューに折りたたまれます。各アクションにはキーが設定され、行データとクリックイベントを受け取ります（アクション列の幅を調整するには `rowActionsWidth`、デフォルト `80` を使用してください）。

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

アクションは `disabled` / `hidden`（boolean または `(row) => boolean`）、`color`、および `divider` をサポートしています（組み込みの `confirm` フィールドはありませんので、`onClick` から独自の `<ConfirmDialog>` を開いてください）。

### 選択と一括操作 {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` は MUI の `GridRowSelectionModel` を通知します。この選択状態をもとに独自の一括操作バーを駆動してください。

### ツールバー設定 {#toolbar-config}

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

デフォルトでは、すべてのツールバーコントロール（`quickFilter`、`columnVisibility`、`densitySelector`、`export.csv`、`export.print`）、`selection.enabled`、および `disableRowSelectionOnClick` は `true` に設定されており、`height` のデフォルトは `500` です。`export.excel`、`export.fileName`、`columnVisibility.defaultModel` は将来の互換性のために `DataGridToolbarConfig` 上で宣言されていますが、`v0.4.47` 時点では MUI X `DataGrid` に接続されていません。初期の表示列やエクスポートオプションをカスタマイズする必要がある場合は、`<DataGridBlock>` に直接 `columnVisibilityModel` や `slotProps` を渡してください。その他の `<DataGridBlock>` props には、`error`、`errorMessage`、`onRetry`、`density`、`autoHeight`、`height`、`hideFooter`、`rowHeight`、`onRowDoubleClick`、`selectionModel`、`slots`、`slotProps`、および `disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` / `disableVirtualization` の各トグルがあります。

### サーバーサイドデータ — `useDataGridBlock` {#server-side-data--usedatagridblock}

サーバー主導のページング／ソート／フィルタリングには `useDataGridBlock` フックを使用します。`fetcher` を渡し、返された状態とハンドラーをサーバーページネーションモードのブロックに接続してください。`grid` を `<DataGridBlock>` に直接スプレッド展開**しないでください**。`grid.error` は `Error | null` であるのに対し、`<DataGridBlock>` の `error` prop は `boolean` であるため（`error={!!grid.error}` および `errorMessage={grid.error?.message}` で変換してください）、また `total`、`refresh`、`reset` は `DataGridBlock` の props ではないためです。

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

ツールバーはスペース区切りの検索語を `filterModel.quickFilterValues` に適用します。クライアントグリッドはデバウンス期間の直後に行をフィルタリングします。サーバーグリッドは同じ検索語をフェッチャーに渡し、連結されたテキストとして `quickFilterValue` も利用できます。後続のリクエストで不要になった処理をキャンセルするため、リクエストの `signal` を HTTP クライアントに転送してください。サーバーが古いリクエストを後から完了させた場合でも、グリッドには最新のレスポンスのみが表示されます。Escape キーで検索がクリアされます。ツールバーを省略するには `toolbar={{ show: false }}` を渡してください。

このフックは `initialSortModel`、`initialFilterModel`、`autoFetch`（デフォルト `true`）、`keepPreviousData`（デフォルト `true`）も受け付け、`error`（`Error | null`）、`refresh()`、`reset()` を返します。クライアントサイドのデータの場合は、完全な `rows` 配列をそのまま渡し、デフォルト（`'client'`）のページネーションモードを使用してください。

## ブロックを使うべき場面と独自に構成すべき場面 {#when-to-use-a-block-vs-compose-your-own}

| ブロックを選ぶべき場面 | コンポーネントを組み合わせるべき場面 |
| ----------------------- | ------------------------ |
| 画面が標準パターンに一致している | レイアウトがテンプレートと異なる |
| 多くの類似画面で一貫性を保ちたい | 固有の画面である |
| 細かい制御よりも反復速度が重要である | 速度よりもピクセル単位の精度が重要である |
| 管理画面／運用画面を構築している | マーケティング／紹介ページを構築している |

ブロックは公開コンポーネントとフックの組み合わせで構成されているため、別の実装へ切り替えるコストは低く抑えられます。`<DataGridBlock>` で要件を満たせなくなった場合でも、ページの残りの部分を変更することなく、MUI X の `<DataGrid>`（または `<FilterToolbar>` と Prism の `<Table>`）を直接使う構成へ移行できます。

## サブパスインポート {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## ガード専用エントリーポイント {#guard-only-entry-point}

フォームやレイアウトへの依存なしでガードのみが必要な場合は、`@omnitron-dev/prism/auth` を使用してください。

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

このエントリーポイントは、`AuthGuard`、`GuestGuard`、`RoleBasedGuard`、`hasRole`、`hasPermission`、`createConditionalRender` およびそれらの型をエクスポートします。ガードはルーターに依存しません。アプリケーションのセッションと現在のサーバーポリシーに裏付けられた認証フックを渡してください。`RoleBasedGuard` はレンダリング中に権限付与を評価するため、エフェクトが状態を更新する間に古いレンダリング結果として取り消された子要素が表示されることはありません。なお、UI ガードがバックエンドの認可に代わることはありません。

Omnitron はこのエントリーポイントを [RPC 由来のケーパビリティ](../../omnitron/access.md) と併用し、Console と CLI で同一のロールポリシーを維持しています。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — ブロックを構成する要素
- [レイアウト](./layouts.md) — ブロックを配置するシェル
- [フォーム](./forms.md) — `<AuthBlock>` が使用するプリミティブ
