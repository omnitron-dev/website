---
sidebar_position: 3
id: "ja/frontend/prism/blocks"
slug: "/ja/docs/frontend/prism/blocks"
title: "ブロック"
description: "ページ全体のコンポジット — 配置してスロットを埋めるだけで画面をリリースできます。"
locale: "ja"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "776a5541088ddb55"
---

# ブロック {#blocks}

ブロックは、[レイアウト](./layouts.md)とコンポーネントの1つ上のレイヤーに位置します。認証フォームとガード、折りたたみ可能なダッシュボードパネル、フル機能のデータグリッドといった高レベルのコンポジットであり、ルートに配置してデータコールバックを接続するだけでそのままリリースできます。

`AuthBlock`、`DashboardBlock`、`DataGridBlock` は `@omnitron-dev/prism/blocks` からインポートします。

## `AuthBlock` — 認証フォーム + ルートガード {#authblock}

`AuthBlock` は、すぐに使える認証フォーム（`AuthBlock.Login`、`AuthBlock.Register`、`AuthBlock.ForgotPassword`、`AuthBlock.ResetPassword`、`AuthBlock.VerifyCode`）をまとめた **名前空間** です（同じコンポーネントは `LoginForm`、`RegisterForm` などとしても個別にエクスポートされています）。単一の `<AuthBlock mode="…">` コンポーネントは存在しないため、必要なフォームをレンダリングして `onSubmit` を接続してください：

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
| `loading` | `boolean` | 無効化 + ローディング表示を行います。省略可能 — 下記参照 |
| `disabled` | `boolean` | フォームを無効化します |
| `schema` | `z.ZodSchema` | 組み込みの Zod バリデーションを上書きします |
| `labels` | フィールドごとのラベル上書き | i18n / 文言のカスタマイズ用 |
| `sx` | `SxProps<Theme>` | フォームラッパーのスタイル |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI スロットの上書き |

これらのフォームは内部で react-hook-form と Zod を使用しているため、メールアドレスのバリデーションやフィールド単位のエラー表示が標準で備わっています。

**二重送信を防ぐために `loading` を渡す必要はありません。** フォームは `onSubmit` を await し、react-hook-form 自身の `isSubmitting` にフォールバックするため、Promise が保留中である間はすべてのコントロールが無効化されます。`loading` は、サインイン後のリダイレクトなど、`onSubmit` の完了後もボタンを無効のままにしておきたい場合のように、フォームからは見えない保留状態を *親コンポーネント* が管理しているときに渡してください。

**`onSubmit` からのエラーメッセージはサニタイズされた上で表示されます。** Promise が拒否（reject）されると捕捉され、そのメッセージがフォームの上部にレンダリングされます。ただし、スタックフレーム、errno、SQL フラグメント、ファイルパス、漏洩した認証情報の値など、内部情報に見えるものは除外されます。マッチングは *値* に対して行われるため、「Password must contain at least 2 digits」や「Reset token expired」といったメッセージはユーザーに表示されますが、`password=hunter2` や JWT は表示されません。

### フォーム固有の Props {#per-form-props}

| フォーム | Prop | 備考 |
| ---- | ---- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | 組み込みスキーマに反映されます |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | デフォルトは 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | 再送信が再度有効になるまでの秒数（デフォルトは 60） |

最初のリクエストが進行中である間、再送信（Resend）は2回目のクリックに対してガードされるため、ダブルクリックしてもコードは2回ではなく1回だけ送信されます。これはレート制限のあるエンドポイントにおいて重要であり、2回目の試行によって完了間近のフローからユーザーがロックアウトされるのを防ぎます。

### ルートガード {#route-guards}

このブロックは、組み合わせ可能なルートガードもエクスポートしています（各ガードは `useAuth` フックを受け取るため、独自の認証ストアを接続できます）：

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

インラインチェック用のヘルパーとして `hasRole` / `hasPermission` / `createConditionalRender` もエクスポートされています。

## `<DashboardBlock>` — 折りたたみ可能なコンテンツパネル {#dashboardblock--collapsible-content-panel}

周囲の要素とは独立して読み込み・エラー表示・折りたたみを行うタイトル付きセクションには `DashboardBlock` を使用します。コンテンツを指定し、副次的なコマンドは `actions` に配置してください。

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
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | 外観スタイル |
| `loading` | `boolean` | ローディングスケルトンを表示します |
| `error` | `boolean` | エラー状態（`errorConfig`）を表示します |
| `collapsible` | `boolean` | 折りたたみコントロールを有効にします（デフォルトは `false`） |
| `defaultCollapsed` | `boolean` | 非制御（uncontrolled）ブロックの初期状態 |
| `mountOnEnter` | `boolean` | 初回展開時にマウントし、以降の折りたたみ時も状態を保持します |
| `slotProps.header.headingComponent` | `h1` ～ `h6` | 視覚的なサイズとは独立して、セマンティックな見出しレベルを選択します |
| `collapsed` / `onCollapseChange` | `boolean` / コールバック | 制御（controlled）状態および変更リクエストの通知 |

Prism 0.4.13 以降、タイトルとシェブロンは1つのボタンとして構成されています。いずれかをクリックするか、見出し行をタップするか、Tab キーでフォーカスして Enter または Space を押すことで操作できます。その後 Tab キーを押すと **Refresh** などの副次的なアクションへフォーカスが移動し、それらはパネルの現在の開閉状態を維持します。スクリーンリーダーはタイトルと展開状態を読み上げます。同じバージョンで `mountOnEnter` と `slotProps.header.headingComponent` も追加されました。

完全にカスタムな構成を行いたい場合は `DashboardBlockHeader`、`DashboardBlockContent`、`DashboardBlockFooter` がエクスポートされており、`useDashboardBlock` で折りたたみ状態やローディング状態を制御できます。

機能（capability）と状態（state）は分離されています。`collapsible` を指定しない場合、折りたたまれた状態が渡されてもブロックは展開されたままとなり、折りたたみボタンはレンダリングされず、コンテキストの折りたたみアクションも無視されます。カスタムヘッダーは `useDashboardBlockContext` から同じ `collapsible` フラグを読み取ります。有効化されたブロックは、ローディング・エラー・空状態を含む本体全体を折りたたみますが、ヘッダーは利用可能なまま残ります。

内部で状態を管理する場合は `defaultCollapsed` を使用し、呼び出し元が状態を管理する場合は `collapsed` と `onCollapseChange` を組み合わせて使用してください。このコールバックはどちらのモードでもリクエストされた変更を通知します。公開フックは状態用の Props を返すため、それらをスプレッド展開する際は機能を明示的に有効化してください：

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

外部コントロールからは、フックの `actions.expand()`、`actions.collapse()`、`actions.toggleCollapse()` を使用して同じ制御状態を更新できます。

## `<DataGridBlock>` — フィルター / ソート / ページネーション対応テーブル {#datagridblock--filterable--sortable--paginated-table}

最もよく使われるブロックです。**MUI X DataGrid** をラップし、ツールバー、行アクション、行選択、空/エラー状態を単一の Prop API の背後に統合しています。列は MUI の `GridColDef` であり、行データは `rows` Prop 経由で直接渡します：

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

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="ja" />

### 列定義 {#columns}

列は標準の MUI X `GridColDef` です（独自の `ColumnDef` ではなく、`field`、`headerName`、`flex` / `width`、`sortable`、`renderCell`、`valueGetter` などを使用します）。列の表示/非表示は `columnVisibilityModel` / `onColumnVisibilityChange`、またはツールバーの `columnVisibility` トグルで制御します。

### 行アクション {#row-actions}

`rowActions` は行ごとのメニューとしてレンダリングされ、それぞれにキーが割り当てられ、対象の行データとイベントを受け取ります：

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

アクションは `disabled` / `hidden`（boolean または `(row) => boolean`）、`color`、および `divider` をサポートしています（組み込みの `confirm` フィールドはないため、確認ダイアログが必要な場合は `onClick` から独自の `<ConfirmDialog>` を開いてください）。

### 選択と一括操作 {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` は MUI の `GridRowSelectionModel` を報告します。その選択情報を使って独自の一括操作バーを駆動してください。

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

### サーバーサイドデータ — `useDataGridBlock` {#server-side-data--usedatagridblock}

サーバー主導のページネーション / ソート / フィルタリングを行う場合は、`useDataGridBlock` フックを使用します。`fetcher` を渡し、その戻り値をブロックにスプレッド展開してください（サーバーページネーションモード）：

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

ツールバーはスペース区切りの検索語を `filterModel.quickFilterValues` に適用します。クライアントグリッドではデバウンス期間の経過後に行が即座にフィルタリングされます。サーバーグリッドでは同じ検索語が `fetcher` に渡され、結合されたテキストとして `quickFilterValue` も利用できます。古い処理をキャンセルできるよう、リクエストの `signal` を HTTP クライアントへ転送してください。サーバーが古いリクエストを後から完了させた場合でも、グリッドには最新のレスポンスのみが表示されます。Escape キーで検索をクリアできます。ツールバーを省略するには `toolbar={{ show: false }}` を渡してください。

このフックは `refresh()` と `reset()` も返します。クライアントサイドデータの場合は、完全な `rows` 配列をそのまま渡し、デフォルト（`'client'`）のページネーションモードを使用してください。

## ブロックを使うべき場面と独自に組み合わせるべき場面 {#when-to-use-a-block-vs-compose-your-own}

| ブロックを選ぶべき場面… | コンポーネントを独自に組み合わせるべき場面… |
| ----------------------- | ------------------------ |
| 画面が標準的なパターンに当てはまる | レイアウトがテンプレートと異なる |
| 類似した多数の画面間で一貫性を保ちたい | 画面がユニークである |
| 細かな制御よりも反復速度を優先したい | 速度よりもピクセル単位の精度が重要である |
| 管理画面やオペレーター向け画面を構築している | マーケティングページや紹介ページを構築している |

ブロックは公開コンポーネントとフックの組み合わせで構成されているため、必要に応じて構成を切り替えるコストは低く抑えられています。`<DataGridBlock>` の範囲に収まらなくなった場合でも、ページの残りの部分を変更することなく、MUI X の `<DataGrid>` を直接使う（あるいは `<FilterToolbar>` と Prism の `<Table>` を組み合わせる）形へ移行できます。

## サブパスインポート {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## ガード専用のエントリーポイント {#guard-only-entry-point}

フォームやレイアウトへの依存なしにガードのみが必要な場合は、`@omnitron-dev/prism/auth` を使用してください：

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

このエントリーからは `AuthGuard`、`GuestGuard`、`RoleBasedGuard`、`hasRole`、`hasPermission`、`createConditionalRender` およびそれらの型がエクスポートされます。ガードはルーターに依存しません。アプリケーションのセッションと現在のサーバーポリシーに基づいた認証フックを渡してください。`RoleBasedGuard` はレンダリング中に権限付与を評価するため、エフェクトが状態を更新している間に古いレンダリング結果として取り消された子要素が表示されることはありません。なお、UI ガードがバックエンドの認可に取って代わることはありません。

Omnitron はこのエントリーを [RPC 由来のケーパビリティ](../../omnitron/access.md) と組み合わせて使用し、Console と CLI で同一のロールポリシーを維持しています。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — ブロックを構成する要素
- [レイアウト](./layouts.md) — ブロックを収容するシェル
- [フォーム](./forms.md) — `<AuthBlock>` が使用するプリミティブ
