---
sidebar_position: 3
id: "ja/frontend/prism/blocks"
slug: "/ja/docs/frontend/prism/blocks"
title: "ブロック"
description: "ページ全体の複合コンポーネント — 配置してスロットを埋めるだけで画面が完成します。"
locale: "ja"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "bc5ba640b872dcbb"
---

# ブロック {#blocks}

ブロックは[レイアウト](./layouts.md)やコンポーネントの1つ上の階層に位置します。
認証フォームとガード、折りたたみ可能なダッシュボードパネル、フル機能のデータグリッドといった高レベルな複合コンポーネントであり、ルートに配置してデータコールバックを接続するだけでそのままリリースできます。

`AuthBlock`、`DashboardBlock`、`DataGridBlock` は `@omnitron-dev/prism/blocks` からインポートします。

## `AuthBlock` — 認証フォームとルートガード {#authblock}

`AuthBlock` は、すぐに使える認証フォームの**名前空間（namespace）**です。
`AuthBlock.Login`、`AuthBlock.Register`、`AuthBlock.ForgotPassword`、
`AuthBlock.ResetPassword`、`AuthBlock.VerifyCode` が含まれます（同じコンポーネントは
`LoginForm`、`RegisterForm` などとして個別にもエクスポートされています）。
単一の `<AuthBlock mode="…">` コンポーネントは存在しません。必要なフォームを
レンダリングして、その `onSubmit` を接続してください。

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
| `loading` | `boolean` | フォームを無効化し、プログレス表示を行います。任意指定 — 下記を参照 |
| `disabled` | `boolean` | フォームを無効化します |
| `schema` | `z.ZodSchema` | 組み込みの Zod バリデーションを上書きします |
| `labels` | フィールドごとのラベル上書き | i18n や文言のカスタマイズ用 |
| `sx` | `SxProps<Theme>` | フォームラッパーのスタイル |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI スロットの上書き |

これらのフォームは内部で react-hook-form + Zod を使用しているため、メール形式の
バリデーションやフィールド単位のエラー表示をそのまま利用できます。

**二重送信を防ぐために `loading` を渡す必要はありません。**
フォームは `onSubmit` を await し、react-hook-form 自身の `isSubmitting` に
フォールバックするため、Promise が保留中である間はすべてのコントロールが無効化されます。
`loading` を渡すのは、フォームから見えない保留状態を*親コンポーネント*が管理している場合（たとえばサインイン後にリダイレクトが走り、`onSubmit` の解決後もボタンを無効のまま維持したい場合など）です。

**`onSubmit` からのエラーメッセージはサニタイズされたうえで表示されます。**
Promise の reject は捕捉され、そのメッセージがフォームの上部にレンダリングされます。ただし、スタックフレーム、errno、SQL フラグメント、ファイルパス、漏洩した認証情報値など、内部情報とみなされるものは除外されます。判定は*値*に対して行われるため、「Password must contain at least 2 digits」や「Reset token expired」のようなメッセージはユーザーに表示されますが、`password=hunter2` や JWT などは表示されません。

### フォーム固有の Props {#per-form-props}

| フォーム | Prop | 備考 |
| ---- | ---- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` と `showForgotPassword` のデフォルトは `true` |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` のデフォルトは `false`、`requireTerms` のデフォルトは `true` |
| Register / ResetPassword | `minPasswordLength` | 組み込みスキーマに渡されます（デフォルトは `8`） |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | デフォルトは 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | 再送信が再び有効になるまでの秒数（デフォルトは 60） |

最初のリクエストがまだ完了していない間は、再送信の 2 回目のクリックがガードされるため、ダブルクリックしてもコードは 2 通ではなく 1 通しか送信されません。レート制限のあるエンドポイントでは 2 回目の試行によってユーザーがフローからロックアウトされることがあるため、この制御が重要になります。

### ルートガード {#route-guards}

このブロックは、コンポーズ可能なルートガードもエクスポートしています（各ガードは独自の認証ストアを組み込めるよう `useAuth` フックを受け取ります）。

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

`AuthGuard` はさらに `loadingComponent` と `unauthenticatedComponent` を受け取り、
`GuestGuard` は `loadingComponent`、`onAuthenticated`、`authenticatedComponent` を受け取ります。また `RoleBasedGuard` はこれらに加えて `permissionStrategy`（`'any' | 'all'`、デフォルト `'all'`）、`requireEmailVerified`（デフォルト `false`）、`onAccessDenied`（`'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'` を引数に呼び出されます）を受け取ります。

インラインでの判定用に `hasRole`、`hasPermission`、`createConditionalRender` ヘルパーもエクスポートされています。`hasRole` と `hasPermission` はフェイルクローズで動作し、必須項目として空配列（`[]`）を渡した場合は常に `false` を返します。

## `<DashboardBlock>` — 折りたたみ可能なコンテンツパネル {#dashboardblock--collapsible-content-panel}

`DashboardBlock` は、周囲と独立して読み込み・エラー表示・折りたたみを行えるタイトル付きセクションに使用します。コンテンツ本体を渡したうえで、補助的な操作は `actions` に配置してください。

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
| `title` / `subtitle` | `string` | ヘッダーのテキスト |
| `icon` | `ReactNode` | ヘッダー先頭のアイコン |
| `actions` | `ReactNode` | ヘッダー右上のスロット |
| `children` | `ReactNode` | パネル本体 |
| `footer` | `ReactNode` | フッタースロット |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | 表示スタイル |
| `loading` | `boolean` | ローディングスケルトンを表示します |
| `loadingConfig` | `LoadingConfig` | スケルトン・ローダーの上書き設定（`skeleton`, `skeletonRows`, `loadingComponent`） |
| `error` | `boolean` | エラー状態を表示します（`errorConfig`） |
| `errorConfig` | `ErrorConfig` | エラー UI 設定（`message`, `onRetry`, `errorComponent`） |
| `empty` | `boolean` | 空状態を表示します（`emptyConfig`） |
| `emptyConfig` | `EmptyConfig` | 空状態 UI 設定（`title`, `description`, `icon`, `action`, `emptyComponent`） |
| `labels` | `DashboardBlockLabels` | 文言の上書き（`error`, `retry`, `expand`, `collapse`） |
| `catchErrors` | `boolean` | 再試行機能付きの内部 `<ErrorBoundary>` で本体をラップします。デフォルトは `true` |
| `disablePadding` | `boolean` | 本体のパディングを除去します。デフォルトは `false` |
| `footerDivider` | `boolean` | `footer` の上に区切り線を描画します。デフォルトは `true` |
| `collapsible` | `boolean` | 折りたたみコントロールを有効化します。デフォルトは `false` |
| `defaultCollapsed` | `boolean` | 非制御（uncontrolled）ブロックの初期状態 |
| `mountOnEnter` | `boolean` | 初回展開時にマウントし、以降の折りたたみ時も状態を保持します |
| `slotProps` | `{ header?, content?, footer? }` | スロットの上書き設定（`slotProps.header.headingComponent`（`h1`–`h6`）を含む） |
| `collapsed` / `onCollapseChange` | `boolean` / コールバック | 制御（controlled）状態と変更要求の通知 |
| `sx` | `SxProps<Theme>` | ブロックコンテナのスタイル |

Prism 0.4.13 以降では、タイトルとシェブロン（山括弧アイコン）が 1 つのボタンとして統合されています。どちらをクリックしても、見出し行をタップしても、あるいは Tab でフォーカスして Enter または Space を押しても開閉できます。その後 Tab を押すと **Refresh** などの補助アクションにフォーカスが移動し、それらを実行してもパネルの開閉状態は維持されます。スクリーンリーダーにはタイトルと展開状態が読み上げられます。同じバージョンで `mountOnEnter` と `slotProps.header.headingComponent` も追加されました。

完全にカスタムな構成を行いたい場合は `DashboardBlockHeader`、`DashboardBlockContent`、`DashboardBlockFooter` がエクスポートされており、`useDashboardBlock` によって折りたたみ・ローディング・エラー状態（`actions.setLoading()`、`actions.setError()`、`actions.clearError()`、`actions.reset()` を含む）を駆動できます。なお、`EmptyConfig` と `DashboardBlockLabels` は `@omnitron-dev/prism/blocks` のバレルからは再エクスポートされておらず、コンポーネントの内部モジュールからエクスポートされています。

機能（capability）と状態（state）は分離されています。`collapsible` を指定しない場合、たとえ collapsed 状態が渡されていてもブロックは展開されたままとなり、折りたたみボタンは描画されず、コンテキスト経由の折りたたみアクションも無視されます。カスタムヘッダーは `useDashboardBlockContext` から同じ `collapsible` フラグを参照します。有効化されたブロックは、ローディング状態・エラー状態・空状態を含め本体全体を折りたたみますが、ヘッダーはそのまま残ります。

内部状態を使う場合は `defaultCollapsed` を、呼び出し側で状態を管理する場合は `collapsed` と `onCollapseChange` のペアを使用してください。コールバックはどちらのモードでも変更要求を通知します。公開フックは状態用の Props を返すため、それらをスプレッドする際は折りたたみ機能自体を明示的に有効化してください。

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

外部のコントロールからは、フックの `actions.expand()`、`actions.collapse()`、`actions.toggleCollapse()` を呼び出して、その制御状態を更新できます。

## `<DataGridBlock>` — フィルタ・ソート・ページネーション対応テーブル {#datagridblock--filterable--sortable--paginated-table}

最もよく使われるブロックです。**MUI X DataGrid** をラップし、ツールバー、行アクション、選択機能、空状態・エラー状態表示を単一の Prop API の背後に統合しています。カラムには MUI の `GridColDef` を使用し、行データは `rows` prop に直接渡します。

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

### カラム {#columns}

カラムは標準的な MUI X の `GridColDef`（`field`、`headerName`、`flex` / `width`、`sortable`、`renderCell`、`valueGetter` など）です（独自の `ColumnDef` ではありません）。カラムの表示状態は `columnVisibilityModel` / `onColumnVisibilityChange`、またはツールバーの `columnVisibility` トグルで制御します。`<DataGridBlock>` 内のカスタムツールバーやスロットの子要素は、`@omnitron-dev/prism/blocks` の `useDataGridBlockContext()` を使ってグリッドの状態を読み取ることができます。

### 行アクション {#row-actions}

ある行に対して表示可能なアクションが 1〜2 個の場合は `rowActions` が `Tooltip` 付きのインライン `IconButton` として描画され、3 個以上の場合は行ごとのドロップダウンメニューにまとめられます。各アクションにはキーが割り当てられ、行データとクリックイベントを受け取ります（アクション列の幅を調整するには `rowActionsWidth`、デフォルト `80` を使用してください）。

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

各アクションは `disabled` / `hidden`（boolean または `(row) => boolean`）、`color`、`divider` に対応しています。（組み込みの `confirm` フィールドはありません。必要な場合は `onClick` 内から独自の `<ConfirmDialog>` を開いてください。）

### 選択と一括操作 {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` は MUI の `GridRowSelectionModel` を通知します。この選択状態をもとに独自の一括操作バーを駆動できます。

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

デフォルトでは、すべてのツールバーコントロール（`quickFilter`、`columnVisibility`、`densitySelector`、`export.csv`、`export.print`）、`selection.enabled`、および `disableRowSelectionOnClick` が `true` に設定されており、`height` のデフォルトは `500` です。`export.excel`、`export.fileName`、`columnVisibility.defaultModel` は将来の互換性のために `DataGridToolbarConfig` 上で宣言されていますが、`v0.4.43` 時点では MUI X `DataGrid` に接続されていません。初期表示カラムやエクスポートオプションをカスタマイズする必要がある場合は、`<DataGridBlock>` に `columnVisibilityModel` や `slotProps` を直接渡してください。このほか `<DataGridBlock>` には `error`、`errorMessage`、`onRetry`、`density`、`autoHeight`、`height`、`hideFooter`、`rowHeight`、`onRowDoubleClick`、`selectionModel`、`slots`、`slotProps`、および `disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` / `disableVirtualization` といったトグル用 Props が用意されています。

### サーバーサイドデータ — `useDataGridBlock` {#server-side-data--usedatagridblock}

サーバー駆動のページネーション・ソート・フィルタリングには `useDataGridBlock` フックを使用します。`fetcher` を渡し、返された状態とハンドラーをサーバーページネーションモードのブロックに接続してください。`grid` を `<DataGridBlock>` に直接スプレッド**しないでください**。`grid.error` は `Error | null` であるのに対し、`<DataGridBlock>` の `error` prop は `boolean` であるため（`error={!!grid.error}` および `errorMessage={grid.error?.message}` として変換します）、また `total`、`refresh`、`reset` は `DataGridBlock` の Props ではないためです。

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

ツールバーは空白区切りの検索語を `filterModel.quickFilterValues` に適用します。クライアントグリッドではデバウンス期間の後に直ちに行をフィルタリングします。サーバーグリッドでは同じ検索語を fetcher に渡し、結合された文字列を `quickFilterValue` として利用できます。古いリクエストをキャンセルできるよう、リクエストの `signal` を HTTP クライアントに転送してください。たとえ古いリクエストの完了がサーバー側で遅れたとしても、グリッドには常に最新のレスポンスのみが表示されます。Escape キーを押すと検索がクリアされます。ツールバーを省略するには `toolbar={{ show: false }}` を渡してください。

このフックは `initialSortModel`、`initialFilterModel`、`autoFetch`（デフォルト `true`）、`keepPreviousData`（デフォルト `true`）も受け取り、`error`（`Error | null`）、`refresh()`、`reset()` を返します。クライアントサイドのデータの場合は、全行の `rows` 配列をそのまま渡し、デフォルトの（`'client'`）ページネーションモードを使用してください。

## ブロックを使うべき場面と独自に構成すべき場面 {#when-to-use-a-block-vs-compose-your-own}

| ブロックを選ぶべき場合 | コンポーネントを組み合わせるべき場合 |
| ----------------------- | ------------------------ |
| 画面が標準的なパターンに一致する | レイアウトがテンプレートと異なる |
| 類似した多くの画面間で一貫性を保ちたい | 画面が固有のデザインである |
| 細かな制御よりも反復開発のスピードを重視する | スピードよりもピクセル単位の精度を重視する |
| 管理画面 / オペレーター向け画面を構築している | マーケティング / 製品紹介ページを構築している |

ブロックは公開コンポーネントとフックの組み合わせで構成されているため、後から切り替えるコストは低く抑えられています。`<DataGridBlock>` の機能で収まらなくなった場合でも、ページの残りの部分を変更することなく、MUI X の `<DataGrid>` を直接使用する方法（または `<FilterToolbar>` と Prism の `<Table>` の組み合わせ）へ移行できます。

## サブパスインポート {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## ガード専用エントリーポイント {#guard-only-entry-point}

フォームやレイアウトへの依存なしにガードだけが必要な場合は、`@omnitron-dev/prism/auth` を使用します。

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

このエントリーポイントからは、`AuthGuard`、`GuestGuard`、`RoleBasedGuard`、`hasRole`、`hasPermission`、`createConditionalRender` およびそれらの型がエクスポートされます。ガードはルーターに依存しません。アプリケーションのセッションと現在のサーバーポリシーに基づいた認証フックを渡してください。`RoleBasedGuard` はレンダリング中に権限を評価するため、エフェクトが状態を更新する間の古いレンダーで、取り消された子要素が一時的に表示されることはありません。なお、UI ガードがバックエンドの認可の代わりになることはありません。

Omnitron はこのエントリーポイントを [RPC 由来のケイパビリティ](../../omnitron/access.md) とともに使用し、Console と CLI で同じロールポリシーを維持しています。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — ブロックを構成する要素について
- [レイアウト](./layouts.md) — ブロックを配置するシェル
- [フォーム](./forms.md) — `<AuthBlock>` が使用するプリミティブ
