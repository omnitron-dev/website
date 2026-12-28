---
sidebar_position: 3
id: "ja/frontend/prism/blocks"
slug: "/ja/docs/frontend/prism/blocks"
title: "ブロック"
description: "ページ全体のコンポジット — 配置してスロットを埋めるだけで画面をリリースできます。"
locale: "ja"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "22d600e497139bb6"
---

# ブロック {#blocks}

ブロックは[レイアウト](./layouts.md)およびコンポーネントの1つ上の階層に位置します。
認証フォームとガード、折りたたみ可能なダッシュボードパネル、フル機能の
データグリッドといった高レベルのコンポジットであり、ルートに配置して
データコールバックを接続するだけでそのままリリースできます。

`AuthBlock`、`DashboardBlock`、および `DataGridBlock` は `@omnitron-dev/prism/blocks` からインポートします。

## `AuthBlock` — 認証フォーム + ルートガード {#authblock}

`AuthBlock` は、すぐに使える認証フォーム（`AuthBlock.Login`、`AuthBlock.Register`、
`AuthBlock.ForgotPassword`、`AuthBlock.ResetPassword`、`AuthBlock.VerifyCode`）の
**名前空間**です（同じコンポーネントは `LoginForm`、`RegisterForm` などとして
個別にもエクスポートされています）。単一の `<AuthBlock mode="…">` コンポーネントは
存在しません。必要なフォームをレンダリングし、`onSubmit` を接続してください。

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

### 共通のフォーム Props {#common-form-props}

| Prop | 型 | 備考 |
| ---- | ---- | ----- |
| `onSubmit` | `(data) => Promise<void> \| void` | フォームの送信ハンドラー |
| `loading` | `boolean` | 無効化 + プログレス表示。省略可 — 下記を参照 |
| `disabled` | `boolean` | フォームを無効化 |
| `schema` | `z.ZodSchema` | 組み込みの Zod バリデーションを上書き |
| `labels` | フィールドごとのラベル上書き | i18n / 文言のカスタマイズ |
| `sx` | `SxProps<Theme>` | フォームラッパーのスタイル |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI スロットの上書き |

これらのフォームは内部で react-hook-form と Zod を使用しているため、
メールアドレスの検証やフィールド単位のエラー表示が標準で備わっています。

**二重送信を防ぐために `loading` を渡す必要はありません。**
フォームは `onSubmit` を await し、react-hook-form 自身の `isSubmitting` に
フォールバックするため、Promise が保留中である間はすべてのコントロールが無効化されます。
サインイン後に実行されるリダイレクトなど、`onSubmit` の解決後もボタンを無効のままに
する必要があり、フォームからは参照できない保留状態を*親コンポーネント*が管理している場合に
`loading` を渡してください。

**`onSubmit` からのエラーメッセージはサニタイズされたうえで表示されます。**
Promise が reject されるとそのエラーが捕捉され、スタックフレーム、errno、
SQL フラグメント、ファイルパス、漏洩した認証情報値といった内部情報のように
見えるものでない限り、メッセージがフォームの上部にレンダリングされます。
チェックは*値*に対して一致判定を行うため、「Password must contain at least 2 digits」や
「Reset token expired」といったメッセージはユーザーに届きますが、`password=hunter2` や
JWT は表示されません。

### フォーム固有の Props {#per-form-props}

| フォーム | Prop | 備考 |
| ---- | ---- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | 組み込みスキーマに反映 |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | デフォルト 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | 再送信が再び有効になるまでの秒数（デフォルト 60） |

最初のリクエストがまだ完了していない間は2回目のクリックに対するガードが働くため、
ダブルクリックしてもコードは2回ではなく1回だけ送信されます。これはレート制限のある
エンドポイントでは特に重要であり、2回目の試行によって完了間近のフローからユーザーが
ロックアウトされるのを防ぎます。

### ルートガード {#route-guards}

このブロックはコンポーズ可能なルートガードもエクスポートしています（それぞれが
`useAuth` フックを受け取るため、独自の認証ストアを組み込めます）。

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

インラインでのチェック用に `hasRole` / `hasPermission` / `createConditionalRender`
ヘルパーもエクスポートされています。

## `<DashboardBlock>` — 折りたたみ可能なコンテンツパネル {#dashboardblock--collapsible-content-panel}

隣接する要素から独立して読み込み、エラー表示、折りたたみを行うタイトル付きセクションには `DashboardBlock` を使用します。コンテンツを渡し、補助的なコマンドは `actions` に配置します。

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

| Prop | 型 | 目的 |
| ---- | ---- | ------- |
| `title` / `subtitle` | `string` | ヘッダーテキスト |
| `icon` | `ReactNode` | ヘッダー先頭のアイコン |
| `actions` | `ReactNode` | 右上のヘッダースロット |
| `children` | `ReactNode` | パネル本体 |
| `footer` | `ReactNode` | フッタースロット |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | 表示スタイル |
| `loading` | `boolean` | ローディングスケルトンを表示 |
| `error` | `boolean` | エラー状態を表示（`errorConfig`） |
| `collapsible` | `boolean` | 折りたたみコントロールを有効化。デフォルトは `false` |
| `defaultCollapsed` | `boolean` | 非制御ブロックの初期状態 |
| `mountOnEnter` | `boolean` | 初回展開時にマウントし、以降の折りたたみ時も状態を保持 |
| `slotProps.header.headingComponent` | `h1` から `h6` | 見た目のサイズとは独立してセマンティックな見出しレベルを選択 |
| `collapsed` / `onCollapseChange` | `boolean` / コールバック | 制御された状態および要求された変更 |

Prism 0.4.13 以降では、タイトルとシェブロンが1つのボタンを構成します。どちらをクリックしても、見出し行をタップしても、Tab でフォーカスを当てて Enter または Space を押しても動作します。その後 Tab を押すと **Refresh** などの補助アクションへフォーカスが移動し、パネルは現在の状態を維持します。スクリーンリーダーはタイトルと展開状態を読み上げます。同じバージョンで `mountOnEnter` と `slotProps.header.headingComponent` も追加されました。

完全にカスタムな構成を行うために `DashboardBlockHeader`、`DashboardBlockContent`、
および `DashboardBlockFooter` がエクスポートされており、`useDashboardBlock` で
折りたたみ状態やローディング状態を制御できます。

機能と状態は分離されています。`collapsible` が指定されていない場合、折りたたみ状態が
渡されていてもブロックは展開されたままとなり、折りたたみボタンはレンダリングされず、
コンテキストの折りたたみアクションも無視されます。カスタムヘッダーは `useDashboardBlockContext`
から同じ `collapsible` フラグを読み取ります。有効化されたブロックは、ローディング状態、
エラー状態、空状態を含む本体全体を折りたたみますが、ヘッダーは引き続き利用可能です。

内部状態を使う場合は `defaultCollapsed` を使用し、呼び出し元が状態を所有する場合は
`collapsed` と `onCollapseChange` を組み合わせて使用します。コールバックはどちらの
モードでも要求された変更を報告します。公開フックは状態 Props を提供するため、
スプレッドして渡す際には機能を明示的に有効にしてください。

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

外部コントロールでは、フックの `actions.expand()`、`actions.collapse()`、および
`actions.toggleCollapse()` を使用して、同じ制御状態を更新できます。

## `<DataGridBlock>` — フィルタリング / ソート / ページネーション対応テーブル {#datagridblock--filterable--sortable--paginated-table}

最もよく使われるブロックです。**MUI X DataGrid** をラップし、
ツールバー、行アクション、選択機能、および空状態・エラー状態の各表示を
単一の Prop API の背後に統合しています。列は MUI の `GridColDef` であり、
行データは `rows` Prop を通じて直接渡します。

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

### 列（Columns） {#columns}

列は標準の MUI X `GridColDef`（`field`、`headerName`、`flex` / `width`、
`sortable`、`renderCell`、`valueGetter` など）です（独自の `ColumnDef` ではありません）。
列の表示・非表示は `columnVisibilityModel` / `onColumnVisibilityChange`、
またはツールバーの `columnVisibility` トグルで制御します。`<DataGridBlock>` 内の
カスタムツールバーやスロットの子要素は、`@omnitron-dev/prism/blocks` の
`useDataGridBlockContext()` を通じてグリッドの状態を読み取ることができます。

### 行アクション {#row-actions}

`rowActions` は行ごとのメニューにレンダリングされ、各アクションはキーを持ち、
対象の行とイベントを受け取ります。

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

アクションは `disabled` / `hidden`（boolean または `(row) => boolean`）、
`color`、および `divider` をサポートしています（組み込みの `confirm` フィールドは
ありません。`onClick` から独自の `<ConfirmDialog>` を開いてください）。

### 選択と一括操作 {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` は MUI の `GridRowSelectionModel` を報告します。
その選択状態から独自の一括操作バーを制御してください。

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

サーバー主導のページング・ソート・フィルタリングには
`useDataGridBlock` フックを使用します。`fetcher` を渡し、その戻り値を
ブロックにスプレッドして渡します（サーバーページネーションモード）。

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

ツールバーはスペース区切りの検索語を `filterModel.quickFilterValues` に
適用します。クライアントグリッドではデバウンス期間の直後に行がフィルタリングされます。
サーバーグリッドでは同じ検索語が `fetcher` に渡され、結合されたテキストとして
`quickFilterValue` も利用できます。置き換えられた処理をキャンセルできるよう、
リクエストの `signal` を HTTP クライアントに転送してください。古いリクエストが
サーバー側で後から完了した場合でも、グリッドには最新のレスポンスのみが表示されます。
Escape キーで検索をクリアできます。ツールバーを省略するには `toolbar={{ show: false }}` を渡してください。

このフックは `refresh()` と `reset()` も返します。クライアントサイドデータの
場合は、完全な `rows` 配列をそのまま渡し、デフォルト（`'client'`）の
ページネーションモードを使用してください。

## ブロックを使うべき場面と独自に構成すべき場面 {#when-to-use-a-block-vs-compose-your-own}

| ブロックを選ぶべき場合… | コンポーネントを組み合わせるべき場合… |
| ----------------------- | ------------------------ |
| 画面が標準的なパターンに一致している | レイアウトがテンプレートと異なる |
| 類似する多くの画面で一貫性を保ちたい | その画面が固有の構成である |
| 細かい制御よりも反復の速さが重要である | 速度よりもピクセル単位の精密さが重要である |
| 管理画面 / オペレーター向け画面を構築している | マーケティング / パンフレットページを構築している |

ブロックは公開コンポーネントとフックの組み合わせで構成されているため、
移行コストは低く抑えられています。`<DataGridBlock>` の枠に収まらなくなった場合でも、
ページの残りの部分を変更せずに、MUI X の `<DataGrid>` 直接利用（または `<FilterToolbar>` +
Prism の `<Table>`）へ切り替えられます。

## サブパスインポート {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## ガード専用エントリーポイント {#guard-only-entry-point}

フォームやレイアウトの依存関係なしでガードだけが必要な場合は、`@omnitron-dev/prism/auth` を使用します。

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

このエントリーポイントでは `AuthGuard`、`GuestGuard`、`RoleBasedGuard`、`hasRole`、`hasPermission`、`createConditionalRender` およびそれらの型がエクスポートされています。ガードはルーターに依存しません。アプリケーションのセッションと現在のサーバーポリシーに裏付けられた認証フックを提供してください。`RoleBasedGuard` はレンダリング中に権限を評価するため、エフェクトが状態を更新している間に取り消された子要素が古いレンダリング結果として一瞬表示されることはありません。なお、UI ガードはバックエンドの認可の代わりにはなりません。

Omnitron はこのエントリーポイントを[RPC由来のケイパビリティ](../../omnitron/access.md)と組み合わせて使用し、Console と CLI で同じロールポリシーを維持しています。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — ブロックを構成する要素
- [レイアウト](./layouts.md) — ブロックを収容するシェル
- [フォーム](./forms.md) — `<AuthBlock>` が使用するプリミティブ
