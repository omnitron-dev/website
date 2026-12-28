---
sidebar_position: 2
id: "ja/frontend/prism/components"
slug: "/ja/docs/frontend/prism/components"
title: "コンポーネントカタログ"
description: "Prism のウィジェットに関するコンポーネント別リファレンスです。"
locale: "ja"
canonicalId: "frontend/prism/components"
canonicalSha256: "5bbfee8e7783f50d"
---

# コンポーネントカタログ {#components-catalog}

タスクを選び、サンプルを試してから、**Source code** を開いて TypeScript を確認してください。
このリファレンスは JavaScript を無効にしても閲覧できます。

| タスク | 参照先 |
| --- | --- |
| エラーの説明や進行状況の表示 | [ステータスとフィードバック](#status--feedback) |
| 下書きを失わずにリロードを案内する | [更新通知](#update-notices) |
| レコードの表示 | [データ表示](#data-display) |
| 画面間の移動 | [ナビゲーション](#navigation) |
| 入力の収集 | [フォーム](#input--form) |
| ページの配置 | [レイアウトユーティリティ](#layout--utility) または [ページレイアウト](./layouts.md) |
| ドキュメントワークスペースの構築 | [ドキュメントレイアウト](#doclayout) または [リサーチワークスペース](./research.md) |

画面全体のセクションには [ブロック](./blocks.md) を使用してください。
コンポーネントを組み込む前に、[インポート](#per-component-subpaths) と [キーボード操作](#accessibility--across-the-catalog) を確認してください。

## ステータスとフィードバック {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

このサンプルは有効な状態で開始します。**Show validation error** を選択して
`FormAlert` を確認してください。表示されるメッセージはこの例固有のものです。

<PrismExample example="alert" hydrate="visible" locale="ja" />

```tsx
import { Alert, FormAlert } from '@omnitron-dev/prism';

<Alert severity="warning" title="Storage low">
  90% of the bucket quota is in use.
</Alert>

<FormAlert title="Invalid email">
  Please enter a valid email address.
</FormAlert>
```

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | アイコンと色を制御 |
| `title` | `ReactNode` | — | 太字の先頭行 |
| `onClose` | `() => void` | — | 閉じるボタンを表示 |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 視覚的な重み |
| `icon` | `ReactNode \| false` | (自動導出) | 上書き（非表示にする場合は `false`） |
| `closable` | `boolean` | `false` | 閉じるボタンを表示 |

**`<FormAlert>`** は**インライン**のフォームエラーを表示するための標準サーフェスです（toast や snackbar は一時的なバックグラウンドイベント専用です）。デフォルトは `severity="error"` になっており、メッセージは **children** として渡します（`error` prop はありません）。`react-hook-form` と組み合わせて使用します：

```tsx
const { formState, register } = useForm();

<form>
  {formState.errors.root && (
    <FormAlert>{formState.errors.root.message}</FormAlert>
  )}
  <input {...register('email')} />
</form>
```

### 更新通知 {#update-notices}

新しいビルドが到着してもエディタをマウントしたまま維持します。アプリケーションごとに
1 つのモニターを作成し、ルーターの上位にその通知をレンダリングしてください。リーダーは
アプリケーション側が所有します。この例ではサーバーが `/build.json` で
`{ "version": "…" }` を公開しており、HTML には対応する `<meta name="build">` が含まれています。

```tsx
import {
  createUpdateMonitor, UpdateNotice, useUpdateMonitor,
} from '@omnitron-dev/prism/components/alert';

const updates = createUpdateMonitor<void>({
  async read(signal) {
    const loaded = document.querySelector<HTMLMetaElement>('meta[name="build"]')?.content;
    if (!loaded) return null;
    const response = await fetch('/build.json', { signal, cache: 'no-store' });
    if (!response.ok || response.redirected) return null;
    const value = await response.json();
    if (typeof value?.version !== 'string' || !value.version.trim()) return null;
    return { kind: value.version === loaded ? 'current' : 'available', data: undefined };
  },
});

export function BuildBanner() {
  const { kind } = useUpdateMonitor(updates);
  if (kind !== 'available' && kind !== 'load-error') return null;
  return (
    <UpdateNotice kind={kind}
      action={<button type="button" onClick={() => window.location.reload()}>Reload</button>}>
      {kind === 'available' ? 'A new build is available.' : 'A resource could not load.'}
      {' Save your edits before reloading.'}
    </UpdateNotice>
  );
}
```

上記のリーダーはビルド ID のみを比較します。メンテナンス用途では、ホールドを明示的に
許可または終了する信頼されたステータスエンドポイントを使用してください。ブロッキング応答を
有効にする前に、各状態をどのように表示するか決定しておいてください。

| スナップショット | ユーザーに表示される内容 | 変化するタイミング |
| --- | --- | --- |
| `current` | 通知なし | 初回読み取り前の初期サーバースナップショットも同様です。 |
| `scheduled` | ブロッキングしない告知 | 任意の `checkAt`（エポックミリ秒）で再読み取りを要求します。その時刻に達してもホールドを開始することはできません。 |
| `holding` | 必須の `title` を持つモーダル | 検証済みステータス、または認証済みメンテナンス拒否後の `updates.hold(data)`。 |
| `unconfirmed` | ブロッキング通知が開いたままになる | ホールド中に読み取りが失敗したか、接続が失われました。`updates.refresh()` を提供してください。 |
| `available` / `load-error` | 指定したアクションを含むブロッキングしない通知 | 異なるビルドまたは Vite のプリロードエラー。リソースエラーだけでは更新を証明できません。 |

`useUpdateMonitor` はコンポーネントのライフサイクルに合わせてオブザーバーを開始・解放します。
デフォルトのポーリング間隔は通常時が 60 秒、ブロック中が 5 秒です。
読み取りは 5 秒でタイムアウトします。非表示またはオフラインのタブはポーリングを停止し、
復帰時に再確認します。読み取り失敗だけではホールドを解除できません。フォームは
モーダルの背後にマウントしたまま維持してください。Escape キーや背景クリックでは
閉じられません。モニターがタブをリロードしたりユーザー操作を再試行したりすることはありません。
[Console が失敗したルートをどのように処理するか](../../omnitron/console.md#publishing-console-updates) も参照してください。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` は、Console や共同リサーチワークスペースで使用される
キーボード操作可能な通知ダイアログ `<NotificationCenter>` もエクスポートしています。ダイアログを
開いても項目が自動的に既読になることはありません。ホスト側が認可・ページネーションされた
`items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` フィルター状態、`onOpenItem`、
`onMarkRead`、および任意の `onMarkAllRead` コールバックを提供します。

```tsx
import { NotificationCenter, type NotificationCenterItem } from '@omnitron-dev/prism/components/alert';

export function InboxDialog({ open, onClose, items }: {
  open: boolean;
  onClose: () => void;
  items: NotificationCenterItem[];
}) {
  return (
    <NotificationCenter
      open={open}
      onOpenChange={(next) => { if (!next) onClose(); }}
      unreadCount={items.filter((i) => !i.read).length}
      unreadOnly={false}
      onUnreadOnlyChange={() => {}}
      items={items}
      onOpenItem={() => {}}
      onMarkRead={() => {}}
    />
  );
}
```

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="ja" />

一時的なグローバル通知です。`<PrismProvider>` は snackbar ホストを自動的にはマウント**しません**。
`useSnackbar()` を呼び出す前に、アプリを `<SnackbarProvider>`（`@omnitron-dev/prism/components/snackbar`
または `@omnitron-dev/prism` からインポート）でラップしてください：

```tsx
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { Button } from '@omnitron-dev/prism/ui';

function CopyButton({ text }: { text: string }) {
  const { show } = useSnackbar();
  return (
    <Button onClick={() => {
      navigator.clipboard.writeText(text);
      show({ message: 'Copied', severity: 'success', duration: 2_000 });
    }}>
      Copy
    </Button>
  );
}

export function CopyPanel({ text }: { text: string }) {
  return (
    <SnackbarProvider maxSnackbars={3} defaultDuration={4_000}>
      <CopyButton text={text} />
    </SnackbarProvider>
  );
}
```

| Prop | 型 | デフォルト |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` は `success` / `error` / `warning` / `info` / `close` ショートカットも
公開しています。`<SnackbarProvider>` で `defaultDuration`、`defaultPosition`、
`maxSnackbars`、および `sx` を設定できます。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ja" />

`<ConfirmDialog>` は制御コンポーネントです — `open` / `onClose` / `onConfirm` を
渡してください（`useConfirmDialog` フックはありません）：

```tsx
import { ConfirmDialog } from '@omnitron-dev/prism';

function DeleteButton({ onDelete }: { onDelete: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button color="error" onClick={() => setOpen(true)}>Delete</Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={onDelete}
        title="Delete project?"
        content="This cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Keep"
        confirmColor="error"
      />
    </>
  );
}
```

`onConfirm` には非同期関数を指定できます — 完了を待つ間にスピナーを表示するには
`loading` を渡してください。`<DeleteDialog>` プリセットもエクスポートされています。

根拠をスクロールする間もタイトルと決定ボタンを表示し続ける必要がある長時間の運用レビュー向けに、
`@omnitron-dev/prism/components/confirm-dialog` は `<ReviewDialog>` もエクスポートしています：

```tsx
import { ReviewDialog } from '@omnitron-dev/prism/components/confirm-dialog';
import { Button } from '@omnitron-dev/prism/ui';

export function StopReview({ open, onClose, onConfirm }: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ReviewDialog
      open={open}
      title="Review stop plan"
      onClose={onClose}
      actions={<Button variant="contained" onClick={onConfirm}>Confirm</Button>}
    >
      <p>Inspect retained containers and digest before approving.</p>
    </ReviewDialog>
  );
}
```

レビューを安全に閉じられない間は `onClose` を省略してください。終了後、フォーカスは
`useOverlayFocusReturn` によってトリガー要素へ戻ります。

### `<Tooltip>` {#tooltip}

<PrismExample example="tooltip" hydrate="visible" locale="ja" />

```tsx
import { Tooltip } from '@omnitron-dev/prism';

<Tooltip title="Restart this app" placement="top">
  <IconButton onClick={restart}>
    <RefreshIcon />
  </IconButton>
</Tooltip>
```

Prism テーマを統合した標準的な MUI ツールチップです。単一の子要素（フラグメントではない要素）を
ラップしてください。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="ja" />

ビューポート全体のローディングバーです — 典型的な用途は Suspense のフォールバックです：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

ポータル経由でレンダリングする場合は `portal` を渡し、プログレスインジケーターを上書きする場合は
`slots.progress` / `slotProps.progress` を使用してください。`SplashScreen`（ブランドロゴ入りフルスクリーン）
および `Spinner`（インライン）もエクスポートされています。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="ja" />

データ読み込み中に表示するアニメーション付きプレースホルダーです。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` は MUI の Skeleton（`variant`: `text` / `circular` / `rectangular`）をラップしています。
複合プレースホルダーには、専用の `<CardSkeleton>` および `<TableSkeleton>` エクスポートを使用してください。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="ja" />

親しみやすい空状態のカードです。空になる可能性のあるすべてのリストで使用してください。

```tsx
import { EmptyContent } from '@omnitron-dev/prism';

{items.length === 0 ? (
  <EmptyContent
    title="No projects yet"
    description="Create your first project to get started."
    action={<Button onClick={onCreate}>Create project</Button>}
    icon={<FolderIcon />}
  />
) : (
  <ItemList items={items} />
)}
```

`illustration` と `icon` はどちらも `ReactNode` を受け取ります（組み込みの名前付き
イラストはありません）。`icon` は円形の色付きラッパー内にレンダリングされ、`illustration` は
そのままレンダリングされます。`SearchEmptyContent` と `LoadingEmptyContent` はプリセット
バリアントです。

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="ja" />

`fallback` は単一の `FallbackProps` オブジェクト
（`{ error, errorInfo, parsedStack, resetErrorBoundary }`）を受け取ります：

```tsx
import { ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) =>
    <ErrorScreen error={error} onReset={resetErrorBoundary} />}
  onError={(error, errorInfo) => reportToSentry(error, errorInfo)}
  resetKeys={[location.pathname]}
>
  <Outlet />
</ErrorBoundary>
```

同期的なレンダリングエラーを捕捉します。非同期エラーやイベントハンドラのエラーは捕捉しません —
それらはグローバルの window エラーハンドラで処理されます。`fallback` を省略すると、組み込みの
エラー画面（開発モードのスタック詳細付き）が使用されます。

ルート境界はアウトレットの周囲に配置し、永続的なエディタはその外側に維持してください。
新しい `resetKeys` の値が原因で失敗が発生した場合、境界はフォールバックを 1 回だけ表示します。
その後キーが変更されると、すでに表示されているフォールバックがリセットされます。これにより、
同じ更新中に失敗したルートが再試行されるのを防ぎます。

### `<LinearProgress>` / `<CircularProgress>` / `<ProgressBar>` / `<CountdownRing>` {#linearprogress--circularprogress--progressbar--countdownring}

<PrismExample example="progress" hydrate="visible" locale="ja" />

```tsx
import { LinearProgress, CircularProgress, ProgressBar, CountdownRing }
  from '@omnitron-dev/prism';

<>
  <ProgressBar segments={[{ value: 75, color: 'success' }, { value: 25, color: 'info' }]} />
  <LinearProgress />
  <CircularProgress variant="determinate" value={50} />
  <CountdownRing deadline={expiresAt} totalMs={30_000} />
</>
```

リニアおよびサーキュラーバリアント、ならびに確定的（determinate）および不確定的（indeterminate）モードを
備えています。（単一の `<Progress>` エクスポートはないため、具体的なコンポーネントを選択してください。）

`CountdownRing` は期間ではなく**期限**（`Date` または ISO 文字列）に向けてカウントダウンします。
そのため、期間タイマーでは誤動作しやすい再マウントやバックグラウンドタブの状態変化にも耐えられます。
`totalMs` は塗りつぶし割合の分母としてのみ使用され、省略するとリングは満タンの状態から開始します。
残り時間が `warningThresholdMs` を下回ると `warningColor` に切り替わり、期限を過ぎると
`expiredColor` に切り替わります。

## データ表示 {#data-display}

### `<Card>` {#card}

<PrismExample example="card" hydrate="visible" locale="ja" />

```tsx
import { Card, StatCard } from '@omnitron-dev/prism';

<Card title="Active users" subheader="last 30 days">
  <Typography variant="h3">1,234</Typography>
</Card>

<Card
  variant="outlined"
  title="Project Alpha"
  headerAction={<IconButton><MoreIcon /></IconButton>}
  actions={<Button>Open</Button>}
>
  <Typography variant="body2">Last updated 2 hours ago</Typography>
</Card>

{/* Pre-composed stat tile: */}
<StatCard label="Revenue" value="$48,200" change={12.5} />
```

`StatCard` は `label` と `value`（どちらも必須）に加えて、`change`（増減の向きとともに描画されるパーセンテージ）、`icon`、`color`、`subtitle`、`loading` を受け取ります。`Omit<CardProps, 'children'>` を拡張しているため、`Card` から継承された `title` も有効な prop ですが、これは統計値ではなく*カードヘッダー*を表します。`title` と `total` を渡したタイルはヘッダーとその下に空の統計領域を描画するため、誤った組み合わせでも一見すると壊れているように見えません。

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覚的な重み |
| `title` | `ReactNode` | — | カードヘッダーのタイトル |
| `subheader` | `ReactNode` | — | カードヘッダーのサブタイトル |
| `headerAction` | `ReactNode` | — | ヘッダー右上のスロット |
| `actions` | `ReactNode` | — | フッターのアクション行 |
| `disablePadding` | `boolean` | `false` | コンテンツのパディングを無効化 |

`Card` は MUI の `Card` を拡張しているため、MUI の props（`onClick`、`elevation`、`sx` など）がそのまま渡されます。`CardSection` および `StatCard` もエクスポートされています。カードは通常 `<Grid>` 内に配置します — `<Card>` 自体はレイアウトを制御しません。

### `<Avatar>` {#avatar}

<PrismExample example="avatar" hydrate="visible" locale="ja" />

```tsx
import { Avatar, CustomAvatarGroup } from '@omnitron-dev/prism';

<Avatar src={user.avatarUrl} name={user.name} size="md" />
<Avatar name="Alice" online />
<CustomAvatarGroup
  max={3}
  avatars={team.map(u => ({ name: u.name, src: u.avatarUrl }))}
/>
```

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | 画像 URL。失敗時はイニシャルにフォールバック |
| `name` | `string` | — | イニシャルと alt テキストに使用 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | ステータスインジケータードット |
| `badge` | `ReactNode` | — | 角のバッジ（例: カウント） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

フォールバックは**決定的（deterministic）**です — 同じ名前からは常に同じ色とイニシャルが生成されるため、写真がない場合でもユーザーを視覚的に識別できます。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ja" />

`<Badge>` は MUI の Badge をラップしています（`badgeContent` / `variant="dot"` を使用します）。カウントのオーバーレイには `<CountBadge>` ヘルパー（`count` / `max` を指定）の方が扱いやすく、`<StatusDot>` は単体のステータスドットを描画します。

```tsx
import { Badge, CountBadge, StatusDot }
  from '@omnitron-dev/prism';

<Badge badgeContent={5}>
  <NotificationsIcon />
</Badge>

<Badge variant="dot" color="error">
  <Avatar src={src} />
</Badge>

<CountBadge count={150} max={99}>
  <ShoppingCartIcon />
</CountBadge>

<StatusDot status="online" pulse />
```

`max` は表示値の上限を設定し、超えた場合は `+` サフィックスを付けて表示します（`99+`）。`variant="dot"` は数値なしのカラードットを表示します。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ja" />

低レベルのテーブルです。ほとんどのアプリケーションのテーブルには、フィルタリング、ソート、ページネーション、行アクションを備えた [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) または `<AdminDataTable>`（`components/admin-filters` から再エクスポート）の使用を推奨します。

`<Table>` は設定駆動（config-driven）であり、`columns` + `data` を渡して使用します（`<TableRow>` / `<TableCell>` を組み合わせる MUI スタイルではありません）。

```tsx
import { Table } from '@omnitron-dev/prism';

type UserRow = { id: string; name: string; email: string; karma: number };
declare const users: UserRow[];

<Table<UserRow>
  rowKey="id"
  data={users}
  columns={[
    { id: 'name', label: 'Name' },
    { id: 'email', label: 'Email' },
    { id: 'karma', label: 'Karma', align: 'right',
      render: (u) => u.karma },
  ]}
/>
```

Prism 0.4.13 以降では、各レコードを識別する列に `rowHeader: true` を設定してください。その列のセルがネイティブの行ヘッダーになり、スクリーンリーダーが別の列の数値を読み上げる際にもレコードを識別できるようになります。
このコンポーネントは `selectable`、`sortable`、`paginated`、`loading` の各 props もサポートしています（`TableProps` を参照）。`Table` と `AdminDataTable` のどちらも、ローカライズ可能な `scrollLabel` を備え、キーボードフォーカス可能な境界付き `TableViewport` を使用します。
ページネーションはスクロール領域の外側に配置され、コンテナ幅に適応します。また、`maxHeight` で行領域の高さを制限できます。スティッキーヘッダーのセルには不透明なテーマサーフェスが使用されます。
`onRowClick` を持つ行は、行自体にフォーカスがあるときに Enter キーと Space キーを受け付けます。ネストされたコントロールからのキーボードイベントは元の動作を維持します。

列を読みやすくするには `TableColumn.minWidth` またはテーブルの `sx` を使用してください。`AdminDataTable` ではテーブル全体の `minWidth` と個々の列の `ColumnDef.minWidth` を指定できます。MUI テーブルを構成して使用する場合は、同じビューポートを直接再利用できます。

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

ページネーションは `TableViewport` の外側に配置してください。`TableViewport` が提供するのはスクロール領域のみであり、行データ、ソート、または別のページネーション実装を提供するものではありません。

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="ja" />

テーマ対応のデフォルト設定を備えた ApexCharts ラッパーです。

```tsx
import { Chart, useChart } from '@omnitron-dev/prism/components/chart';

function CpuChart({ series }: { series: TimeSeries[] }) {
  const options = useChart({
    chart:   { type: 'area', stacked: true },
    xaxis:   { type: 'datetime' },
    yaxis:   { labels: { formatter: (v) => `${v}%` } },
    legend:  { position: 'top' },
  });

  return <Chart options={options} series={series} type="area" height={320} />;
}
```

`useChart` は指定したオーバーライド設定を Prism テーマのデフォルト値（色、グリッド線、ツールチップ、フォント）にマージします。テーマの一貫性を保つため、生の ApexCharts オプションを直接渡すのではなく、必ず `useChart` を経由してください。

独立した `components/chart` エントリにより、チャートをアプリケーションのメインコンポーネントバレルから分離できます。描画ライブラリは遅延ロードされます。数値で高さを指定すると読み込み中にプロット領域のスペースが確保され、ラッパーは flex/grid ワークスペース内で縮小できます。ツールチップと凡例は、カスタム CSS 変数プレフィックスを含めアクティブなテーマを継承します。`prefers-reduced-motion` が有効な場合は、呼び出し元がアニメーションを有効にしていても無効化されます。

運用用の時系列データでは、直線、明示的な単位、およびローカル/UTC の時刻ラベルを使用してください。`{ x, y: null }` は欠損サンプルを表します。ゼロで代用したり、長い空白区間を線で繋いだりしないでください。アクセシブルな名前（`role="img"`、`aria-label`）を提供し、正確な値が重要な場合は表形式の代替手段を用意してください。選択コントロールは画像の外側にある通常のキーボード操作可能なボタンにしてください。`ChartLegends` は長いラベルを折り返して表示します。

サポートされている `type` の値: `line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（`column` タイプはありません — `bar` を使用してください。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="ja" />

スライドは（`slides` 配列 prop ではなく）**children** として渡します。

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | 型 | デフォルト |
| ---- | ---- | ------- |
| `children` | `ReactNode`（スライド） | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number`（ms） | — |
| `pauseOnHover` | `boolean` | — |
| `loop` | `boolean` | — |
| `dots` | `boolean` | — |
| `arrows` | `boolean` | — |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number`（px） | — |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="ja" />

`useLightbox` で開閉とインデックスの状態を管理し、`getLightboxProps()` を `<Lightbox>`（`slides` 配列を受け取ります）にスプレッドして渡します。`controller` prop はありません。

```tsx
import { Lightbox, useLightbox } from '@omnitron-dev/prism';

function Gallery({ images }: { images: string[] }) {
  const lightbox = useLightbox({ totalSlides: images.length });
  const slides = images.map((src) => ({ src }));
  return (
    <>
      {images.map((src, i) => (
        <img key={src} src={src} onClick={() => lightbox.onOpen(i)} />
      ))}
      <Lightbox slides={slides} {...lightbox.getLightboxProps()} />
    </>
  );
}
```

キーボードナビゲーション（矢印キー、Esc）、ズームコントロール、サムネイル、カウンター、オプションのダウンロード/共有ボタンを備えています。

### マップポイントピッカー {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="ja" />

ローカルの GeoJSON レイヤー上で地点を選択したり、マップをパンしたり、選択をクリアしたりできます。このサンプルはパッケージ化されたマップワーカーと独自データを使用して動作します。

### `<Image>` {#image}

<PrismExample example="image" hydrate="visible" locale="ja" />

```tsx
import { Image } from '@omnitron-dev/prism';

<Image
  src={user.avatarUrl}
  alt={user.name}
  ratio="1/1"
  fallbackSrc="/default-avatar.png"
  placeholder
/>
```

`ratio` によるアスペクト比コンテナ（レイアウトシフトを防止）、エラー時のフォールバック（`fallbackSrc` URL または `fallback` ReactNode）、デフォルトの遅延読み込み（`disableLazy` で無効化可能）、およびオプションの読み込み中 `placeholder` を追加します。（prop 名は `aspectRatio` ではなく `ratio` です。）

### `<TagCloud>` {#tagcloud}

<PrismExample example="tags" hydrate="visible" locale="ja" />

```tsx
import { TagCloud } from '@omnitron-dev/prism';

<TagCloud
  tags={[
    { id: '1', name: 'react',      slug: 'react',      postCount: 142 },
    { id: '2', name: 'typescript', slug: 'typescript', postCount: 98 },
    { id: '3', name: 'rpc',        slug: 'rpc',        postCount: 31 },
  ]}
  variant="cloud"
  onTagClick={(tag) => navigate(`/search?q=${tag.slug}`)}
/>
```

各タグは `{ id, name, slug, postCount, … }` の形式であり、クラウドは `postCount` に比例したサイズでタグを表示します。`variant="list"` を指定すると、代わりにランキング形式のリストとして描画されます。`onTagClick` にはタグオブジェクト全体が渡されます。

## ナビゲーション {#navigation}

### `<Breadcrumbs>` {#breadcrumbs}

<PrismExample example="breadcrumbs" hydrate="visible" locale="ja" />

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism';

<Breadcrumbs
  heading="Alpha"
  links={[
    { name: 'Home',     href: '/' },
    { name: 'Projects', href: '/projects' },
    { name: 'Alpha' },               // current page — no href
  ]}
/>
```

| プロパティ | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | パンくずリストの階層項目 |
| `heading` | `string` | — | パンくずリストの上部に表示するページ見出し |
| `activeLast` | `boolean` | `false` | 最後の項目をクリック可能なままにします |
| `backHref` | `string` | — | 見出しの前に戻る矢印を表示します |
| `action` | `ReactNode` | — | 右側のアクションスロット |
| `linkComponent` | `ElementType` | — | クライアントサイドナビゲーション用のルーター `Link` |

パンくずリストのリンクをクライアントサイドで動作させるには、`linkComponent`（例：react-router の `Link`）を渡してください。上位の階層項目には実際の遷移先を指定し、現在のページには `href` を設定しないでください。現在のページには `aria-current="page"` が付与されます。このサイトには、ハイドレーション前でもアクティブなテーマで両方の階層を読みやすく保つ Prism の補正が含まれています。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ja" />

ドロップダウンメニューです。`<IconButton>` や任意のトリガーと組み合わせて使用します。

`<Menu>` は設定駆動型です。`items`（`MenuItemDef[]`）を渡し、`useMenu` フックで開閉状態とアンカー状態を制御します。`<MenuItem>` や `<MenuDivider>` のような子コンポーネントはありません。

```tsx
import { Menu, useMenu } from '@omnitron-dev/prism';

function UserMenu() {
  const menu = useMenu();
  return (
    <>
      <IconButton onClick={menu.handleOpen}><MoreIcon /></IconButton>
      <Menu
        {...menu.menuProps}
        items={[
          { key: 'profile',  label: 'Profile',  icon: <ProfileIcon />,  onClick: () => navigate('/me') },
          { key: 'settings', label: 'Settings', icon: <SettingsIcon />, onClick: () => navigate('/settings') },
          { type: 'divider', key: 'd1' },
          { key: 'signout',  label: 'Sign out', icon: <LogoutIcon />,   danger: true, onClick: signOut },
        ]}
      />
    </>
  );
}
```

項目の形状は `{ key, label, icon?, onClick?, danger?, shortcut?, type? }` です。
右クリックメニュー用に `<ContextMenu>` バリアントもエクスポートされています。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ja" />

深いナビゲーション構造を持つサイト向けのマルチカラムドロップダウンです。
設定駆動型であり、`data` 配列を渡します（`<MegaMenuColumn>` 子コンポーネントはありません）。`MegaMenu`（自動）または明示的なバリアントである `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` を使用してください。

```tsx
import { MegaMenu } from '@omnitron-dev/prism';

<MegaMenu
  data={[
    {
      title: 'Products',
      path:  '/products',
      children: [
        { subheader: 'Backend',  items: [
          { title: 'Titan',   path: '/titan' },
          { title: 'Modules', path: '/modules' },
        ]},
        { subheader: 'Frontend', items: [
          { title: 'Prism',        path: '/prism' },
          { title: 'netron-react', path: '/netron-react' },
        ]},
      ],
    },
  ]}
/>
```

### `<NavCard>` / `<NavCardGrid>` {#navcard--navcardgrid}

<PrismExample example="nav-card" hydrate="visible" locale="ja" />

ナビゲーションハブ用のコンパクトなカードです。`<NavCard>` は（`href` ではなく）`to` と `linkComponent` を使って遷移し、`icon` は `ReactNode` です。
`<NavCardGrid>` は（固定の `columns` 数ではなく）`minTileWidth` に基づいて自動的に折り返します。

```tsx
import { Link as RouterLink } from 'react-router-dom';

<NavCardGrid minTileWidth={260} gap={3}>
  <NavCard title="Apps"     to="/apps"     linkComponent={RouterLink} icon={<BoxIcon />}  description="Manage applications" />
  <NavCard title="Infra"    to="/infra"    linkComponent={RouterLink} icon={<GridIcon />} description="Containers + services" />
  <NavCard title="Settings" to="/settings" linkComponent={RouterLink} icon={<CogIcon />}  description="Per-user preferences" />
</NavCardGrid>
```

### `<NavSection>` {#navsection}

<PrismExample example="nav-section" hydrate="visible" locale="ja" />

サイドバーナビゲーションビルダーです。`<DashboardLayout>` が内部で使用していますが、単体でも使用できます。

`data` プロパティ（それぞれ任意の `subheader` と `items` 配列を持つセクションの配列）によって駆動され、アクティブ状態はルーターから自動的に導出されます。

```tsx
<NavSection
  data={[
    {
      subheader: 'Main',
      items: [
        { title: 'Dashboard', path: '/', icon: 'home' },
        {
          title: 'Settings',
          path:  '/settings',
          icon:  'cog',
          children: [
            { title: 'Profile',  path: '/settings/profile' },
            { title: 'Security', path: '/settings/security' },
          ],
        },
      ],
    },
  ]}
/>
```

明示的なレイアウトバリアントとして、`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` があります。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="ja" />

ページ上部のローディングバーで、ルート遷移中に表示されます。ルーターから現在の `pathname`（および必要に応じて `search`）を渡すと、それらが変更されたときに完了します。

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（デフォルト 100ms）により、高速な遷移でのちらつきを防ぎます。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="ja" />

`<Stepper>` は設定駆動型です。`steps` 配列を渡してください（個別の `<Step>` コンポーネントはありません）。

```tsx
import { Stepper } from '@omnitron-dev/prism';

const [activeStep, setActiveStep] = useState(0);

<Stepper
  activeStep={activeStep}
  steps={[
    { label: 'Account', description: 'Email + password' },
    { label: 'Profile', description: 'Name + avatar' },
    { label: 'Plan',    description: 'Choose a tier' },
    { label: 'Confirm', description: 'Review & finish', optional: true },
  ]}
/>
```

デフォルトでは水平方向です。サイドステッパーにする場合は `orientation="vertical"` を渡してください。`StepperActions` と `useStepper` で「次へ / 戻る / リセット」の連携を扱えます。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ja" />

個別の `<Tab>` コンポーネントはありません。`{ value, label, content }` の `tabs` 配列を渡すか、`<TabPanel>` 子要素を配置してください。`<Tabs>` は各パネルの `value` / `label` からタブストリップを構築し、アクティブなパネルを描画します。`onChange` は新しい値を直接受け取ります。

```tsx
import { Tabs, TabPanel } from '@omnitron-dev/prism';

const configuredTabs = <Tabs
  defaultValue="overview"
  onChange={(value) => console.log(value)}
  tabs={[
    { value: 'overview', label: 'Overview', content: <Overview /> },
    { value: 'logs',     label: 'Logs',     content: <Logs /> },
    { value: 'metrics',  label: 'Metrics',  content: <Metrics /> },
  ]}
/>

const composedTabs = <Tabs defaultValue="overview">
  <TabPanel value="overview" label="Overview"><Overview /></TabPanel>
  <TabPanel value="logs"     label="Logs"><Logs /></TabPanel>
  <TabPanel value="metrics"  label="Metrics"><Metrics /></TabPanel>
</Tabs>
```

コンポーネントの外部でアクティブ値の管理が必要な場合は、`useTabs` フックが状態を管理してくれます。

非制御タブでは有効な項目が選択されます。すべての項目が無効な場合、アクティブなパネルは存在しません。読み取り専用プレビューやハイドレーション待機中のビューでは、制御された `value` と `onChange` の状態に選択内容を保持してください。`disabled` が入力を防いでいる間も選択されたコンテンツは読み取り可能なまま維持され、その後タブを有効化するとその選択が保持されます。

個別に閉じられるタブにするには、各項目に `closable: true` を設定し、`onClose(value)` を指定します。閉じるアイコンはそのタブの一部であり、タブにフォーカスがあるときに **Delete** キーを押すと閉じるリクエストが発生します。閉じる操作をクリックしても非アクティブなタブは選択されません。`closeDisabled` は選択を可能にしたまま閉じる操作を停止し、`closeLabel` はローカライズされたアクセシブルな名前を提供します。同じオプションは `TabPanel` 子要素でも動作します。閉じる操作はリクエストとして扱われ、確認と削除、さらに制御モードでの選択管理は呼び出し側が担当します。削除後は次に利用可能なタブへフォーカスが移動し、最後のタブを閉じた場合は前のタブへ移動します。すべてのタブが削除された場合、呼び出し側は作成コントロールやその他の論理的な次のアクションへフォーカスを移す必要があります。デフォルトのタブは引き続き閉じられない仕様です。

```tsx
import { Tabs } from '@omnitron-dev/prism/components/tabs';

<Tabs
  value={activeId}
  onChange={setActiveId}
  onClose={setPendingCloseId}
  tabs={sessions.map(session => ({
    value: session.id,
    label: session.label,
    closable: true,
    closeDisabled: saving,
    closeLabel: `Close ${session.label}`,
  }))}
  variant="scrollable"
  aria-label="Sessions"
/>
```

### `<ScrollSpy>` / `<ScrollSpyProvider>` {#scrollspy--scrollspyprovider}

<PrismExample example="scroll-spy" hydrate="visible" locale="ja" />

コンテンツを `<ScrollSpyProvider>` でラップし、追跡対象の各領域を `<ScrollSpySection id="…">` でマークして、`useScrollSpy()` フックから表示中のセクション（`activeId`）を読み取り、独自のナビゲーションを駆動します。一体型の `<ScrollSpy items={…}>` ナビゲーションウィジェットはありません。

```tsx
import { ScrollSpyProvider, ScrollSpySection, useScrollSpy }
  from '@omnitron-dev/prism';

function Toc() {
  const { activeId } = useScrollSpy();
  return (
    <aside>
      {['intro', 'setup', 'api'].map((id) => (
        <a key={id} href={`#${id}`} aria-current={activeId === id}>{id}</a>
      ))}
    </aside>
  );
}

<ScrollSpyProvider>
  <article>
    <ScrollSpySection id="intro">…</ScrollSpySection>
    <ScrollSpySection id="setup">…</ScrollSpySection>
    <ScrollSpySection id="api">…</ScrollSpySection>
  </article>
  <Toc />
</ScrollSpyProvider>
```

`activeId` を通じてどのセクションが表示領域内にあるかを追跡します。ドキュメントページで使用されています。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ja" />

ルートが変更されるたびにウィンドウを先頭までスクロールして戻します。ルーターから現在の `pathname` を渡してください。

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（これはナビゲーション時にスクロールをリセットするものであり、フローティングの「トップへ戻る」ボタンではありません。そちらについては `useBackToTop` フックを参照してください。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="ja" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

ネイティブスクロールのクロスブラウザ向けスタイリングです。高精度ポインター環境では、つまみ（thumb）は待機時に透明になり、コンテナへのホバーまたは内部でのキーボードフォーカス時に表示されます。表示状態が変化してもスクロールポートのサイズは変わりません。タッチ入力および強制カラーモードでは、ネイティブコントロールが見つけやすい状態に保たれます。

`autoHide` のデフォルトは `true` です。つまみを常時表示するには `autoHide={false}` を設定してください。
`hideScrollbar` は、スクロール機能は維持したままスクロールバーを明示的に非表示にします。
共有 CSS ベースラインにより、ネストされたオーバーフロー領域にも同じ挙動が適用されます。

## 入力とフォーム {#input--form}

### `Field`（名前空間: `Field.Text`、`Field.Select`、…） {#field}

<PrismExample example="field" hydrate="visible" locale="ja" />

`Field` は react-hook-form と統合された入力コンポーネントの**名前空間**です。単一のポリモーフィックな `<Field>` 要素ではなく、`<Field.Text>`、`<Field.Select>`、`<Field.Number>` などを使用します。各フィールドは、`name` によって周囲の react-hook-form の `FormProvider` から値を読み取ります。

```tsx
import { Field } from '@omnitron-dev/prism';
import { useForm, FormProvider } from 'react-hook-form';

const methods = useForm();

<FormProvider {...methods}>
  <Field.Text   name="email"    label="Email"    type="email" />
  <Field.Text   name="password" label="Password" type="password" />
  <Field.Text   name="bio"      label="Bio"      multiline rows={4} />
  <Field.Select name="role"     label="Role" options={[
    { value: 'viewer', label: 'Viewer' },
    { value: 'admin',  label: 'Admin' },
  ]} />
</FormProvider>
```

利用可能なメンバーには、`Field.Text`、`Field.Select`、`Field.Checkbox`、`Field.Switch`、`Field.Number`、`Field.Radio`、`Field.Autocomplete`、`Field.MultiSelect`、`Field.Rating`、`Field.Slider`、`Field.DatePicker`、`Field.TimePicker`、`Field.DateTimePicker`、`Field.Code`、`Field.Upload`、`Field.Phone`、`Field.CountrySelect`、`Field.Editor` などがあります。

各テキストフィールドは MUI の `TextField` のプロパティを拡張し、さらに以下を備えています。

| プロパティ | 型 | 備考 |
| ---- | ---- | ----- |
| `name` | `string` | react-hook-form のフィールドにマッピングします（必須） |
| `rules` | `RegisterOptions` | フィールドごとの react-hook-form バリデーションルール |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI の `TextField` から継承されます |

フォームを [`<SchemaProvider>`](./forms.md) でラップすると、Zod スキーマのメッセージがフィールドに反映されます（i18n 対応）。`rules` を指定するとフィールドごとに上書きできます。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ja" />

小さなステータス／カテゴリーチップです（HTML フォームの `<label>` ではありません）。ステータスピルには `color` + `variant` を使用します。`StatusLabel` と `BooleanLabel` がプリセットとして用意されています。

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

独立したエントリーポイントは `@omnitron-dev/prism/components/label` です。バリアントは `soft`（デフォルト）、`filled`、`outlined`、`inverted` があります。色付きのソフトラベルは、テーマの paper サーフェス単体ではなく、その上に半透明の塗りを合成した状態に対してコントラストを測定します。必要に応じて Prism の拡張トーン・スケールを使用し、小さなテキスト向けに 4.5:1 以上のコントラストを持つトーンを選択します。これにより、ダークモードで反転したトーンロールを持つプリセットにも対応します。`inverted` ラベルでは、白いサーフェスを比較対象として使用します。

色は引き続きテーマの CSS 変数とカスタムプレフィックスに紐づきます。適切なトーンを持たない標準的な MUI パレットや、ブラウザーでのみ解決できるブランドカラーは、セマンティックテキストにフォールバックします。`sx` で表示を上書きすることもできますが、サーフェスやテキストの色を変更する場合は結果のコントラストを確認してください。色とあわせて文字による状態表記を残し、拡大・縮小されるビジュアライゼーション内では読みやすいテキストサイズを使用してください。

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="ja" />

クリアボタン付きのデバウンス検索入力です。

```tsx
import { SearchInput } from '@omnitron-dev/prism/components/search-input';

<SearchInput
  value={query}
  onChange={(v) => setQuery(v)}
  debounce={300}
  placeholder="Search projects…"
  aria-label="Search projects"
/>
```

`debounce > 0` の場合、ユーザーが入力を止めてから指定したミリ秒後に `onChange` が発火します（生の文字列を受け取ります）。呼び出し箇所ごとに `useDebounce` を組み込む手間を省けます。クリアボタンが内蔵されており、`aria-label` はプレースホルダーとは独立して入力欄に名前を付け、`clearTooltip` はクリアボタンに名前を付けます。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ja" />

`<DateRangePicker>` は `useDateRangePicker` フックで制御されるダイアログです。フックの戻り値をスプレッド構文で渡してください（日付は Day.js の値です）。

```tsx
import { DateRangePicker, useDateRangePicker }
  from '@omnitron-dev/prism';

function Filter() {
  const range = useDateRangePicker();
  return (
    <>
      <Button onClick={range.onOpen}>{range.label || 'Pick dates'}</Button>
      <DateRangePicker {...range} variant="calendar" />
    </>
  );
}
```

`variant` は `'input'`（デフォルト）または `'calendar'` です。ダイアログをローカライズするには `translations` を渡します。2 フィールドのインラインフォームである `<DateRangeInput>` もエクスポートされています。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ja" />

「どのくらいの期間か」の入力（TTL やタイムアウトなど）向けです。値は**秒単位**の期間です（`null` = 永続／無期限）。

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` は `number | null`（秒）を受け取ります。単位文字列をローカライズするには `labels` を渡します。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ja" />

国旗と検索機能を備えた ISO 3166 の国選択ドロップダウンです。**アセットフリー**であり、利用者側で `options` リスト（および任意で `getFlagSrc` リゾルバー）を提供します。Prism 自体は国データをバンドルしません。

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

値および変更通知は小文字の ISO 3166-1 alpha-2 コードです。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ja" />

TipTap ベースのリッチテキストエディターと読み取り専用レンダラーです。`toolbar` プロパティは単なる配列ではなく、**プリセット**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）または明示的な `{ items: [...] }` 設定を受け取ります。

```tsx
import { Editor } from '@omnitron-dev/prism/components/editor';
import { TipTapRenderer } from '@omnitron-dev/prism';

// Edit mode (onChange receives a string — JSON by default, or HTML
// when format="html"):
<Editor
  value={content}
  onChange={setContent}
  format="json"
  toolbar={{ items: ['bold', 'italic', 'link', 'heading', 'bulletList', 'code'] }}
/>

// Read mode (e.g., displaying a saved post):
<TipTapRenderer content={post.content} />
```

変更はエディターのトランザクション時に同期的に配信されます。負荷の高い永続化処理やプレビューは、正規の下書き側ではなくホスト側でデバウンスしてください。

保存形式は TipTap の JSON ドキュメントです。編集と閲覧の間で可搬性があり、全文検索向けのインデックス作成が可能で、生の HTML よりも安全です。（レンダラーのエクスポート名は `TipTapRenderer` です。大文字の T に注意してください。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ja" />

保存された TipTap ドキュメント、Markdown、または HTML を表示するには、専用のエントリーポイントを使用します。コンテンツにハイライト表示されたコードが含まれる場合は、アプリケーションのエントリーポイントでスタイルシートを 1 回インポートしてください。レンダラーは受け取ったコンテンツに応じてフォーマットを選択します。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

プロパティ: `content`、`compact`、`className`、`sx`、`markdownComponents`、`routerLinkComponent`（内部リンクをクライアント側で遷移させるにはルーター対応の `Link` を渡します）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ja" />

`Cmd+K` スタイルのコマンドパレットです。開閉状態は `triggerKey`（デフォルトは `'k'` + プラットフォームのメタキー）によって自己管理されるため、`actions` を渡すだけで利用できます。

```tsx
import { CommandPalette }
  from '@omnitron-dev/prism';

function App() {
  return (
    <>
      <Outlet />
      <CommandPalette
        actions={[
          { id: 'new-project', title: 'New project', icon: <PlusIcon />,   onSelect: () => navigate('/projects/new') },
          { id: 'sign-out',    title: 'Sign out',    icon: <LogoutIcon />, onSelect: signOut },
        ]}
      />
    </>
  );
}
```

各アクションは `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }` の形式です。タイトルとキーワードで曖昧検索（ファジーマッチ）を行い、矢印キーと Enter で選択、Esc で閉じます。制御モードにする場合は `open` / `onOpenChange` を渡してください。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ja" />

管理テーブル上部に配置するフィルターツールバーです。`search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` のフィルター種別に対応しています。状態は一元化されており、`filters`（`FilterConfig[]`）を宣言し、単一の `values` オブジェクトを保持して、1 つの `onChange` で更新します。

```tsx
import { FilterToolbar } from '@omnitron-dev/prism';

const [values, setValues] = useState({});

<FilterToolbar
  filters={[
    { key: 'status', type: 'multi-select', label: 'Status',
      options: [{ value: 'active', label: 'Active' }, { value: 'archived', label: 'Archived' }] },
    { key: 'tier', type: 'multi-select', label: 'Tier',
      options: [{ value: 'free', label: 'Free' }, { value: 'pro', label: 'Pro' }] },
    { key: 'q', type: 'search', label: 'Search' },
  ]}
  values={values}
  onChange={setValues}
  onReset={() => setValues({})}
  total={results.length}
/>
```

各フィルターは `{ key, type, label, options?, … }` の形式です。このモジュールでは、管理テーブル画面向けに `AdminDataTable`、`StatusChip`、`AmountCell` もエクスポートしています（`<AdminFilters>` というエクスポートや、組み込みのビュー保存機能はありません）。コントロールは利用可能な幅の中で折り返されます。`search` フィルターは余剰スペースを使うように伸長し、select や range コントロールはオーバーフローする前に縮小します。ツールバーごとにデバウンスされた検索フィールドを 1 つ使用してください。

日付範囲は `<key>From` と `<key>To` に、数値範囲は `<key>Min` と `<key>Max` に格納されます。日付範囲を更新すると、他のフィルター値を保持したまま両端の値が 1 回の `onChange` で出力されます。数値のゼロを含め、片側のみが指定された範囲もアクティブとして扱われ、リセット可能です。`onReset` を使うと、ホスト側で独自のデフォルト値を復元できます。

## レイアウトとユーティリティ {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="ja" />

サイドパネル（左・右・上・下）です。

```tsx
import { Drawer } from '@omnitron-dev/prism';

const [open, setOpen] = useState(false);

<Drawer
  open={open}
  onClose={() => setOpen(false)}
  anchor="right"
  width={480}           // px or any CSS width (for left/right anchors)
  title="Edit user"
  footer={<><Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="contained" onClick={save}>Save</Button></>}
>
  <UserForm user={user} />
</Drawer>
```

左右のアンカーには `width`、上下のアンカーには `height` を使用します（プリセットの `size` プロパティはありません）。`variant` プロパティで以下のバリアントを指定できます。
- `temporary`（デフォルト）— オーバーレイ表示になり、バックドロップのクリックで閉じます
- `persistent` — コンテンツを押し出します
- `permanent` — 常に表示されます

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ja" />

縦積み（バーティカルスタック）のコンテンツラッパーです（一貫したセクションの `gap` と、任意の `fill` を備えます）。タイトルやパンくずリストのヘッダーは描画**しません**。上部に `<Breadcrumbs>` と見出しを組み合わせるか、レイアウトを使用してください。パンくずリストにはスタンドアロンの `<Breadcrumbs>` コンポーネント（前述）を使用します。

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ja" />

ページ一覧には `DocSidebar` を、現在のページ内の見出しには `DocSectionNav` を使用します。別タブで開けるように、各ページには安定した ID と `href` を指定してください。現在のページ ID は `activeId` として渡します。トピックをグループ化するだけの章には、`children` を指定して `href` を省略します。

```tsx
import { DocLayout, DocSidebar, DocSectionNav }
  from '@omnitron-dev/prism';

<DocLayout
  sidebar={<DocSidebar items={navItems} />}
  sectionNav={<DocSectionNav headings={headings} />}
>
  <article>{content}</article>
</DocLayout>
```

#### アクティベート前に現在のページを復元する {#sidebar-position}

静的な Lumen レイアウトでは、`DocSidebar` が現在のページ用のイニシャライザーを自動的に登録します。カスタムインデックスでも同じ動作を利用できます。ルート要素はスクロール可能な `nav` または `aside` の**内側**に配置し、サーバーとクライアントで安定したタイトルおよび先頭アイテム ID を使用してください。

```tsx
import { useRef } from 'react';
import {
  useDocSidebarPrepaint, useDocSidebarScroll,
} from '@omnitron-dev/prism/components/doc-layout';

export function HandbookIndex({ activeId }: { activeId: string }) {
  const root = useRef<HTMLUListElement>(null);
  const firstItem = 'overview';
  const pages = [firstItem, 'guides', 'reference'];
  const options = {
    title: 'Handbook', firstItem, activeId, enabled: pages.includes(activeId),
  };
  const prepaint = useDocSidebarPrepaint(options);
  useDocSidebarScroll(root, options);
  return (
    <nav aria-label="Handbook" style={{ overflowY: 'auto', maxHeight: '70vh' }}>
      <ul ref={root} {...prepaint}>
        {pages.map(id => <li key={id}>
          <a href={'/handbook/' + id} aria-current={id === activeId ? 'page' : undefined}>
            {id}
          </a>
        </li>)}
      </ul>
    </nav>
  );
}
```

Lumen はドキュメントごとに 1 つのイニシャライザーを収集します。キーボードフォーカス、サイドバー内のフラグメントターゲット、および読者の手動スクロールを尊重します。収集用のレンダラーがない場合や無効化されている場合、サーバーフックは空のオブジェクトを返します。スクリプトが無効な状態でも、現在のリンクはマークされたまま利用可能です。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ja" />

`<Accordion>` は設定駆動型です。`items` 配列を渡して使用します（`<Accordion.Item>` のような子コンポーネントはありません）。デフォルトでは 1 つのパネルのみ開きますが、`multiple` を渡すと複数のパネルを同時に開けるようになります。

```tsx
import { Accordion } from '@omnitron-dev/prism';

<Accordion
  multiple
  items={[
    { id: 'overview',     title: 'Overview',     content: 'What it does.' },
    { id: 'installation', title: 'Installation', content: 'How to install.' },
  ]}
/>
```

アイテムの形式: `{ id, title, subtitle?, content, icon?, disabled? }`。簡易ラッパーの `<SimpleAccordion>` もエクスポートされています。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ja" />

`animate` モジュールは、アニメーション付きグラデーションボーダーを持つ `Box` である `AnimateBorder` と、framer-motion の機能を遅延ロードするプロバイダーである `MotionLazy` をエクスポートします（汎用的な `<Animate type="fade-up">` のようなエントランス用ラッパーはありません）。

```tsx
import { AnimateBorder, MotionLazy }
  from '@omnitron-dev/prism';

// Animated gradient border around any content:
<AnimateBorder duration={8}>
  <Card>…</Card>
</AnimateBorder>

// Lazy-load framer-motion once near the app root:
<MotionLazy>
  <App />
</MotionLazy>
```

### `<SvgColor>` {#svgcolor}

<PrismExample example="svg" hydrate="visible" locale="ja" />

SVG をインライン化し、CSS マスク経由で色を適用します（デフォルトでは `currentColor` を使用します。`sx` 経由でテーマトークンなど任意の CSS カラーを渡せます）。

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

色ごとのコピーを書き出さずに、アイコンに色味を付けることができます。

### 設定ドロワー — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ja" />

アプリ内設定ドロワー（テーマモード、レイアウト、カラープリセット）です。アプリを `<SettingsProvider>` でラップし、`<SettingsDrawer>` を 1 回マウントして、`useSettingsDrawer` フックから開きます（`open`/`onClose` プロパティを持つ単一の `<Settings>` コンポーネントはありません）。

```tsx
import { SettingsProvider, SettingsDrawer, useSettingsDrawer }
  from '@omnitron-dev/prism';

function Header() {
  const drawer = useSettingsDrawer();
  return <IconButton onClick={drawer.onOpen}><SettingsIcon /></IconButton>;
}

<SettingsProvider>
  <App />
  <SettingsDrawer />
</SettingsProvider>
```

状態は Prism の設定ストア（`@omnitron-dev/prism/state` の `useSettingsStore`）によって管理され、localStorage に永続化されます。

### 変更履歴 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ja" />

変更履歴のフィードを描画します（単一の `<Changelog>` コンポーネントはありません。`<ChangelogTimeline>` の中に `<ChangelogEntry>` を子要素として構成してください）。

```tsx
import { ChangelogTimeline, ChangelogEntry }
  from '@omnitron-dev/prism';

<ChangelogTimeline>
  <ChangelogEntry version="1.4.0" date="2026-05-16">
    New dashboard — added project overview.
  </ChangelogEntry>
  <ChangelogEntry version="1.3.1" date="2026-05-10">
    Fixed logs — resolved tail buffering.
  </ChangelogEntry>
</ChangelogTimeline>
```

## アクセシビリティ — カタログ全体を通して {#accessibility--across-the-catalog}

すべてのインタラクティブコンポーネントは以下を備えています。

- **フォーカス管理** — モーダルやドロワーでは `useFocusTrap`、閉じる際には `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）を使用します。
- **キーボード操作** — メニュー、タブ、ステッパー、コマンドパレット、ライトボックスをフルサポートしています。
- **ARIA ロール** — 適切な `role` / `aria-*` 属性を設定しています。
- **スクリーンリーダー用テキスト** — アイコンのみのボタンや状態インジケーター向けに、`srOnly` スタイルヘルパー、`SkipLink`、および `announceToScreenReader`（`@omnitron-dev/prism/core`）を提供します。
- **モーションの軽減** — アニメーションは `prefers-reduced-motion` を尊重します。

ボタン、入力欄、セレクトは MUI v9 のアクセシビリティ基盤を継承しており、標準で WCAG 2.1 AA に準拠しています。

## Ref（React 19） {#refs-react-19}

すべての Prism コンポーネントは、標準の `ref` プロパティを通じて基盤となる DOM 要素を公開します。React 19 では `ref` が props を通じて直接渡されるため、経由すべき **`forwardRef` ラッパーは存在せず**、利用側の呼び出し箇所でも `React.forwardRef` は不要です。

```tsx
import { useRef, useEffect } from 'react';
import { Card } from '@omnitron-dev/prism';

function ScrollIntoViewExample() {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cardRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  return <Card ref={cardRef}>…</Card>;
}
```

命令型ハンドル（imperative handle）を公開するコンポーネントは、props インターフェースの `ref?: Ref<HandleType>` フィールドにハンドル型を付与します。呼び出し側の記述感はまったく同じで、利用側で `useImperativeHandle` の定型コードを書く必要はありません。

## MUI v9 の slot props {#mui-v9-slot-props}

スロットを持つコンポーネント（`<TextField>`、`<Select>`、`<Autocomplete>` など）では、Prism は MUI v9 の `slotProps` API を再エクスポートしています。従来の `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 形式も後方互換性のために引き続き動作しますが、MUI v9 の開発モードでは非推奨の警告が出力されます。利用箇所を更新する際は、`slotProps={{ input: { … } }}` などの形式へ順次移行してください。

```tsx
// ❌ Legacy (deprecated in MUI v9)
<TextField
  InputProps={{ endAdornment: <PasswordToggle /> }}
  FormHelperTextProps={{ sx: { ml: 0 } }}
/>

// ✅ MUI v9 idiom
<TextField
  slotProps={{
    input: { endAdornment: <PasswordToggle /> },
    formHelperText: { sx: { ml: 0 } },
  }}
/>
```

同様の移行は、Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal/Drawer/Popover（`BackdropProps` → `slotProps.backdrop`）、および Autocomplete（`componentsProps` → `slotProps`）にも適用されます。

## コンポーネントのインポート {#per-component-subpaths}

以下のコントロールにはコンポーネントバレルを使用してください。マップやリサーチエディターなどの大きな機能向けの専用エントリーポイントは、[パッケージインデックス](../../reference/api-index.mdx)に一覧表示されています。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## その他のエクスポート {#also-exported}

以下は `@omnitron-dev/prism/components` からエクスポートされており、これまで記載が漏れていたコンポーネントです。存在を明示するため、架空の例ではなく実際のシグネチャとともに一覧にしています。

### リストとレイアウト {#lists-and-layout}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | `@tanstack/react-virtual` を使用したウィンドウ化リストです。マウント時に行を測定するため、**可変長の高さをサポート**しており、スクロールを崩さずに行を展開できます。`getKey` は並べ替え後も維持される安定した値を返す必要があります。Dialog の内部など、親要素の高さが固定されていない場合は `maxHeight` を指定してください |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 各直接の子要素をグリッドセルでラップします |
| `ContentRoot` | styled `div` | コンテンツレンダラーが描画対象とするタイポグラフィコンテナです |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | オプションのコンパクトレールを備えた[ドキュメントナビゲーション](#doclayout)です |

### コンテンツ {#content}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | コンテンツページで使用される Markdown レンダラーです |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | ピッカーのデータセットを読み込まずに、セットから 1 つの絵文字を表示します |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` で使用される国旗アイコンです |
| `ImageWithDefault` | `(props: ImageProps)` | ソースの読み込みに失敗した場合にアイコンへフォールバックする `<Image>` です |

### フィードバックとオーバーレイ {#feedback-and-overlays}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | ページ端ではなくコンテンツフロー内に配置するアラートです。フォームエラーについては、[フォーム](./forms.md)の方針を参照してください |
| `SimpleSnackbar` | `{ … }` | プロバイダー不要の Snackbar です。上位に `<PrismProvider>` がない画面向けです |
| `CustomPopover` | `{ … }` | `usePopover()` が対象とするポップオーバーです |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 超過件数表示付きの重なり合うアバターグループです |

### チャート {#charts}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | チャート本体から切り離して使用できる凡例行です |
| `ChartLoading` | `{ sx, className, type }` | チャート形状のスケルトンです |

### ナビゲーションの内部コンポーネント {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal`、および `NavSectionMini` はナビゲーション API であり、前述のとおりです。これらを構成するパーツである `Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader` もエクスポートされているため、4 つのプリセットでは対応できないナビゲーション形状をプロジェクト側で構築できます。プリセットにはアクセシビリティの振る舞いが組み込まれているため、これらの内部コンポーネントはプリセットで対応できない場合にのみ使用してください。

### その他のドキュメント {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker`、`MapCoverageLayer` については専用ページの[マップ](./maps.md)を参照してください。`Field.*` 入力コンポーネントは[フォーム](./forms.md)に記載されています。

## リサーチドキュメント {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

`@omnitron-dev/prism/components/research` は、元のソースを保持する Markdown → 型付きドキュメント → React のパイプラインを提供します。`@omnitron-dev/prism/components/research/styles.css` を 1 度インポートしてください。GFM、安定した Unicode 見出しアンカー、アドモニション、タブ、KaTeX、および厳格な Mermaid ダイアグラムをサポートしています。`parseResearchMarkdown(source, documentId)` はドキュメントツリー、見出しアウトライン、および診断情報を返し、ノード属性にはソース上の位置情報が保持されます。

```tsx
import { ResearchDocument, defineResearchWidget } from '@omnitron-dev/prism/components/research';
import '@omnitron-dev/prism/components/research/styles.css';
import { z } from 'zod';

const props = z.object({ value: z.number().finite() }).strict();
const widgets = {
  quantity: defineResearchWidget(1, input => props.parse(input),
    ({ value }) => <output aria-label="Quantity">{value}</output>),
};
<ResearchDocument source={markdown} documentId="paper-overview" widgets={widgets} contents />;
```

数式には `$...$` / `$$...$$`、ダイアグラムには `mermaid` コードフェンス、登録済みウィジェットには `{"type":"quantity","version":1,"props":{"value":3}}` を含む `prism` コードフェンスを使用します。`:::note`、`:::warning`、およびネストされた `:::tab{label="..."}` を伴う `:::tabs` にはディレクティブ構文を使用します。カスタムウィジェットは、明示的でバージョニングされたプロップ検証を備えた、ホスト側が所有する通常の React コンポーネントです。ソース側から JavaScript をインポートしたり、コンポーネントを登録したり、アクセス権限を付与したりすることはできません。レジストリはプロセス全体の状態ではなく、各ドキュメントに属します。`TipTapRenderer` は `nodeRenderers` と `inheritRegisteredNodes` も公開しており、既存のグローバル登録はデフォルトで引き続きサポートされますが、`ResearchDocument` では継承が無効化されています。

生の HTML やサポートされていない構文は実行されず、ソース診断情報とともに不活性のまま保持されます。サポートされていないダイアグラムエンジンはそのソースをそのまま保持し、Pintora が Mermaid として解釈されることはありません。TeX は trust を無効にし、展開・サイズ制限付きで実行されます。Mermaid のソースからレンダラー設定を変更することはできません。レンダリングされた SVG はサニタイズされ、独立した SVG 画像として表示されるため、ドキュメント側で制御された CSS をページに挿入することなくレイアウトスタイルを保持できます。アクティブな要素やリンクは削除され、ブラウザーの画像境界によってスクリプトの実行や外部リソースの読み込みが無効化されます。テーマの変更はシリアライズされて処理されます。ダイアグラムは本来の幅まで中央揃えで表示され、狭い画面では横スクロールが発生する前に 75% まで縮小されます。カスタムレンダラーでは、`@omnitron-dev/prism/components/doc-layout` の `diagramMediaStyle(viewBox, fit)` および `useDiagramFontRevision(fontFamily)` を再利用できます。明示的な `{#id}` 見出しアンカーや名前空間付きフラグメントリンクを使用するコンテンツをレンダリングする場合は、`sourceProfile="docusaurus"` を渡してください。信頼できないメッセージやプライベートメッセージをレンダリングする場合、`@omnitron-dev/prism/components/content-renderer` の `Markdown` は、通常のリンクをクリック可能に保ちつつ画像の説明文のみを表示する `embeddedMedia="text"` をサポートしています。ソース・AST・ブロック・エッジ数の制限は受け入れる入力の上限を定めるものであり、**実行時間を制限するものではありません**（Mermaid はブラウザーのメインスレッドで実行されます）。ホストが所有するウィジェットは、ホスト側のアクセシビリティ、リソース、ネットワーク、および権限ポリシーを独自に遵守する必要があります。このレンダラーは表示機能を提供するものであり、証明検証やドメイン固有の証明セマンティクスを提供するものではありません。イミュータブルなリビジョン ID、ダイジェスト検証、認可、および公開の管理はホスト側が担います。未知のブロックや失敗したブロックは、検証に成功したかのように見せかけるのではなく、元のソースをそのまま保持します。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

Tiptap/ProseMirror を採用し、`ResearchDocument` と同一の Markdown、数式、ダイアグラム、およびウィジェットのコントラクトを使用するブロック指向の科学文書エディターです。

```tsx
import { useRef, useState } from 'react';
import {
  ResearchEditor, type ResearchEditorHandle,
} from '@omnitron-dev/prism/components/research-editor';
import '@omnitron-dev/prism/components/research-editor/styles.css';

function PaperEditor({ edition, source, save }) {
  const editor = useRef<ResearchEditorHandle>(null);
  const [dirty, setDirty] = useState(false);
  return <>
    <ResearchEditor key={edition} ref={editor} initialSource={source}
      maxSourceLength={20000}
      onChange={snapshot => setDirty(snapshot.getSource() !== source)} />
    <button disabled={!dirty} onClick={() => save(editor.current!.getSnapshot().getSource())}>
      Save edition
    </button>
  </>;
}
```

`initialSource` は意図的に初期値専用となっており、キー入力ごとに制御される文字列ではありません。別のエディションを読み込む場合や競合を明示的に解決する場合は、React の `key` を置き換えてください。`onChange` は同期的なイミュータブル `ResearchSnapshot`（`format`、`blocks`、`getSource()`）を受け取るため、保存処理でデバウンスされた更新を待つ必要はありません。永続化する際は、内部の ProseMirror JSON ではなく返された Markdown を保存してください。リビジョン、認可、保存リクエスト、競合解決、およびコラボレーションの管理はホスト側が担います。

| Prop | 目的 |
| ---- | ------- |
| `initialSource` | 初期 Markdown です。変更されていないブロックについては元のソースが保持されます。 |
| `onChange` | トランザクションのスナップショットです。アプリケーション全体の再レンダリングを避けるため、最新のスナップショットは ref に保持してください。 |
| `ref` | `getSnapshot()` および `focus()` を提供します。 |
| `readOnly` | コントロールと編集可能なサーフェスの両方をロックします。 |
| `maxSourceLength` | UTF-16 コード単位でのソース長の上限です。リサーチパーサーのグローバル上限によって制限されます。 |
| `labels`, `previewLabels` | エディターコントロールおよび共通の科学プレビュー用ラベルです。 |
| `widgets` | 明示的かつスコープ化された `ResearchWidgets` レジストリです。 |
| `insertions` | ホストから追加提供される `{ id, label, source, keywords? }` 形式のブロックレシピです。 |
| `blockControls` | コンテキストに応じたブロックガターを 1 つ表示します（デフォルトは `true`）。非表示の場合でもキーボードコマンドは引き続き利用可能です。 |
| `className`, `sx` | テーマ互換の表示カスタマイズです。 |

空の段落で `/` を入力すると、挿入パレットが開きます。見出し、リスト、タスクリスト、コード、インライン数式、および通常の GFM テーブルは編集可能な構造を持ちます。ブロック数式、ダイアグラム、登録済みウィジェット、およびサポートされていない構文は、科学プレビューとソースダイアログを備えたアトミックブロックとしてソースを保持します。コンテキストガターでは、ホバー中または選択中のブロックに対して挿入やブロックメニューが提供されます。並べ替えるにはグリップをドラッグしてください（タッチデバイスではメニューを使用します）。Ctrl/Command + Alt + 上/下矢印キーを使うと、ポインターを使わずに現在のブロックを移動できます。これら 3 つの操作経路はすべて ID ベースの ProseMirror トランザクションを共有し、古い ID を拒否し、移動した段落内のカーソル位置を保持します。個別のブロック操作はそれぞれ独立した取り消し（Undo）ステップとなり、前後の文字入力とは分離されます。`blockMenu` と `dragBlock` のラベルはローカライズ可能です。ドキュメントに対してマウントされるガターは 1 つだけであり、科学コンテンツが別の編集可能な DOM ツリーにコピーされることはありません。ドキュメント全体やブロックソースの編集は明示的な操作として扱われます。`readOnly` に切り替えると、開いている編集ダイアログが閉じられ、トランザクションコマンドがロックされます。サポートされていないテーブル結合（span）や上限を超える操作は、暗黙的に平坦化・切り捨てされるのではなく拒否されます。

編集されていないブロックは、元の改行コードと構文をそのまま保持します。編集されたサポート対象ブロックは、Markdown エスケープを適用してシリアライズされます。これはすべての編集後にバイト単位で完全に一致することを保証するものでは**ありません**（HTML クリップボード経由の貼り付けでは通常の Markdown が正規化される場合があります）。数式アトム、不透明な科学ソース、およびサポートされている書式は保持されます。参照形式のリンク、整列されたテーブル、および未知の構文は、破壊的な近似変換を行うのではなくソースブロックのまま残されます。セッションのブロック ID は安定した公開 ID や引用 ID ではないため、イミュータブルなエディション ID とソースロケーターはアプリケーション側のモデルで管理してください。

科学プレビューはビューポート付近で有効化されます。トランザクションごとに親ドキュメントが React によって再レンダリングされることはなく、変更されていないブロックのシリアライズ結果はイミュータブルな ProseMirror ノード単位でキャッシュされます。ただし、シリアライズと構造検証にはドキュメントサイズに比例したコストがかかり、React ノードビューにもコストが発生します。ブラウザーの入力レイテンシはパースやシリアライズとは切り離して計測してください。定数時間での編集や任意のドキュメントサイズに対する保証は行われません。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

型付きの知識リレーションを扱うための構成可能な React Flow サーフェスです。データモデルは React Flow のノード座標から独立しています。リレーションは、順序付けられた名前付きの入力・出力オカレンスを持つファーストクラスノードであり、無関係なペアワイズエッジへと平坦化されることはありません。

```tsx
import { KnowledgeGraph } from '@omnitron-dev/prism/components/knowledge-graph';
import '@omnitron-dev/prism/components/knowledge-graph/styles.css';

const knowledge = {
  entities: [
    { id: 'premise-a', kind: 'assumption', label: 'A' },
    { id: 'premise-b', kind: 'assumption', label: 'B' },
    { id: 'claim', kind: 'claim', label: 'C' },
  ],
  relations: [{
    id: 'derivation', kind: 'candidate derivation', label: 'Joint premises',
    inputs: [{ entity: 'premise-a', role: 'first' }, { entity: 'premise-b', role: 'second' }],
    outputs: [{ entity: 'claim', role: 'conclusion' }],
  }],
};
<KnowledgeGraph data={knowledge} visibleBudget={300}
  onSelect={selection => inspect(selection)}
  renderDetails={selection => <ObjectDetails selection={selection} />} />;
```

このコンポーネントはリレーションの妥当性を保証しません。それが引用、仮説、導出、あるいはその他の関係のいずれを表すかはホスト側で決定します。異なるロールで重複して登場する参加要素も保持され、循環（サイクル）も許容されます。入力バリデーションでは、重複する ID やダングリング参照が拒否されます。エンティティ ID とリレーション ID は独立した名前空間を持ちます。

| プロパティ | 用途 |
| ---------- | ---- |
| `data` | エンティティとリレーションを含む `KnowledgeGraphData`。 |
| `visibleBudget` | 表示されるエンティティとリレーションのノード数の上限。デフォルトは 300。 |
| `labels` | ローカライズされたコントロール、説明テキスト、および診断メッセージ。 |
| `onSelect` | エンティティまたはリレーションの選択（選択解除を含む）。 |
| `layout` | `KnowledgeProjection` に対してホストから提供される座標。 |
| `onLayoutChange` | ドラッグ後の視覚的な座標変更（意味的なグラフ変更ではありません）。 |
| `renderDetails` | 選択されたオブジェクト用のホスト側インスペクター。 |
| `height` | マップの高さ。デフォルトは 560px。 |
| `edgeLabelGap` | 計測されたロールラベルとノード間のキャンバス空間における最小間隔。デフォルトは 8。 |
| `edgeLabelMaxWidth` | 折り返し前の最大ラベル幅（キャンバス単位）。デフォルトは 240。 |
| `className`, `sx` | スタイリングとテーマ統合。 |

検索可能なインデックスとマップは選択状態を共有します。展開コントロールはアクセシブルなフルスクリーンワークスペースを開き、そのダイアログは選択状態とレイアウトを保持したまま、表示されているグラフタイトル（`aria-labelledby`）からアクセシブル名を取得します。Escape キーまたは折りたたみ操作でダイアログが閉じ、キーボードフォーカスが展開ボタンに戻ります（`labels.title`、`labels.expand`、`labels.collapse` でこれらのコントロールをローカライズできます）。キーボード操作可能なインデックスコントロールとリストビューにより、空間的なナビゲーションの代替手段が提供されます。境界付き近傍では、すべてのエンドポイントが揃っている場合にのみリレーションが組み込まれます。UI は省略されたリレーションを明示的に報告します。大規模なグラフはインデックスから開始し、そこからユーザーが近傍を選択します。そのビュー上にエッジが表示されていなくても、関係が存在しないことを意味するわけではありません。認可されたデータのみを渡してください。この表示バジェットはアクセス制御、ストレージ制限、またはサーバーサイドページネーションの代替ではありません。デフォルトのグリッドは決定論的な初期レイアウトであり、因果的な順序付けではありません。座標を指定する場合は、`entityNodeId` および `relationNodeId` を使用してください。

ロールラベルは単一の計測済み配置レイヤーを共有します。重複して登場する参加要素を含め、すべての順序付きオカレンスは完全なテキストと識別子を保持します。Prism はレンダリングされたラベルボックスを計測し、長いロール名を折り返して、他のラベルやノードと重ならない位置にボックスを配置します。移動されたラベルには、自身のパスの中点へ向かう点線の引き出し線が付きます。配置は計測されたジオメトリに対して決定論的であり、大域的に最小のレイアウトを保証したり、位置によって意味的な優先度を符号化したりするものではありません。

コンポーネントは、パス、テキスト、フォント、またはノードの寸法が変更されると配置を再計算します。パンとズームは同じワールドジオメトリを変換します。フィットコントロールはノード境界外のラベルも含めて表示範囲を調整し、その後の編集でもユーザーのビューポートが保持されます。ビューポートカリングによってロールが暗黙的に破棄されたり配置が変更されたりしないよう、組み込まれたすべてのエッジはマウントされたまま維持されます。なお、`visibleBudget` による組み込み可能な接続射影の制限は引き続き適用されます。線を選択すると、そのリレーションと完全な順序付きポートリストを確認でき、検索可能なインデックスもキーボードによる代替操作手段として利用できます。フォーカスを保持したままネストされた近傍ナビゲーション（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）を管理するには、`@omnitron-dev/prism/components/knowledge-graph` の `useKnowledgeNavigation` を使用してください。

### エンジンの選定とスコープ {#engine-choices-and-scope}

科学ドキュメントエディターは既存の Tiptap/ProseMirror スタックを拡張しており、互換性のない第 2 のドキュメントモデルを導入することを避けています。BlockNote は ProseMirror 上に既製のブロック体験を提供し、Lexical は別のエディター状態とプラグインシステムを提供し、Slate/Plate、Milkdown、Editor.js、Quill はそれぞれ異なる統合コントラクトを提供します。このワークロードに対して自動的に高速になるものはどれにもありません。採用したアプローチでは、ホスト側が所有する Prism の MUI デザイン、Markdown の保持、および科学ドキュメントのレンダリングを単一のコントラクトの下に統合しています。トランザクションの購読と分離された React レンダリングには、Tiptap の[パフォーマンスガイダンス](https://tiptap.dev/docs/guides/performance)が活かされています。

インスペクション可能な対話型リレーション図には React Flow を使用しています。その[パフォーマンスガイダンス](https://reactflow.dev/learn/advanced-use/performance)に基づき、安定したノードコンポーネント、メモ化された射影、および境界付きビューを採用しています。実際の規模を計測したうえで、集約的な全体像を表示するために Cytoscape や Sigma などの Canvas または WebGL レンダラーをホスト側の選択肢として採用することも可能です。現在のコンポーネントは、無制限の 100 万ノード対応キャンバスや意味推論エンジンではありません。どちらのコンポーネントもアプリケーション側が所有するラベル、データ、ポリシー、および拡張レジストリをサポートしており、特定のドメインバックエンドを必要としません。

Prism リサーチエディターは、オープンな Tiptap/ProseMirror コア上に独自実装されたインターフェースです。有料の Tiptap Notion テンプレートは含まれていません。ブロック単位のインタラクションスタイルは、ストレージ形式や証明モデルではありません。リアルタイム共同編集、永続的なブロック識別子、オフライン下書き、ドメイン固有の意味的コマンド、および証明チェックには明示的なホストプロトコルが必要であり、ブロックコントロールによって暗黙的に提供されるものではありません。ブラウザ受け入れテストスイートでは、実際のドラッグ操作、キーボードによる移動、狭いダークレイアウト、アクセシビリティ、および正確なシリアライズ済みソーススナップショットを網羅しています。別途用意された 2000 ブロックの入力サンプルでは、beforeinput からアニメーションフレームまでのタイミングを記録しています。これらはローカル環境での診断用計測値であり、実環境の INP や最速エディターであることを主張するものではありません。

### その他のエクスポート済みコンポーネント {#additional-exported-components}

| コンポーネント / ヘルパー | エントリーポイント | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 検索可能な絵文字セレクター（約 80 kB gz のデータセット。ルート単位にスコープを限定するためサブパスからインポートしてください） |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | フォーカス保持機能を備えたアクセシブルな不透明カーソルページネーションバー（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `<Rail>` | `@omnitron-dev/prism/components` | レスポンシブな `itemWidth` とホバー対応のスクロール矢印を備えた、CSS スクロールスナップ対応の水平アイテムレール |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | `<time>` ツールチップ付きで `later` → `soon` → `urgent` → `overdue` へと遷移するロケール対応カウントダウンステータスチップ |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | レイアウトを保持するローディング状態を備えた、折りたたみ可能な `tile` / `banner` / `compact` 配置スロット |
| `useAccordion` | `@omnitron-dev/prism/components` | 制御／非制御のアコーディオン状態ヘルパー |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令型バウンダリトリガーおよびスタックフレーム解析ヘルパー |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown スポイラープラグインおよび HTML↔Markdown 変換ヘルパー |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | カスタマイズ可能な TipTap ツールバープリミティブおよび拡張機能 |

## オプトインによるコンポーネントのインポート {#opt-in-component-imports}

Console は専用のパッケージエントリーポイントを通じてコンポーネントをインポートします。公開ビルドでは各エントリーに JavaScript と型定義の両方が含まれているため、アプリケーションはマップやリッチテキストエディターを読み込むことなく、ナビゲーション、フィードバック、データテーブルを利用できます。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下のコンポーネントグループは個別にインポート可能です。

`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components/alert`、`@omnitron-dev/prism/components/animate`、`@omnitron-dev/prism/components/breadcrumbs`、`@omnitron-dev/prism/components/card`、`@omnitron-dev/prism/components/chart`、`@omnitron-dev/prism/components/command-palette`、`@omnitron-dev/prism/components/confirm-dialog`、`@omnitron-dev/prism/components/content-renderer`、`@omnitron-dev/prism/components/doc-layout`、`@omnitron-dev/prism/components/editor`、`@omnitron-dev/prism/components/emoji-picker`、`@omnitron-dev/prism/components/empty-content`、`@omnitron-dev/prism/components/error-boundary`、`@omnitron-dev/prism/components/knowledge-graph`、`@omnitron-dev/prism/components/label`、`@omnitron-dev/prism/components/loading-screen`、`@omnitron-dev/prism/components/map`、`@omnitron-dev/prism/components/navigation-progress`、`@omnitron-dev/prism/components/page-content`、`@omnitron-dev/prism/components/popover`、`@omnitron-dev/prism/components/research`、`@omnitron-dev/prism/components/research-editor`、`@omnitron-dev/prism/components/search-input`、`@omnitron-dev/prism/components/scroll-to-top`、`@omnitron-dev/prism/components/skeleton`、`@omnitron-dev/prism/components/snackbar`、`@omnitron-dev/prism/components/stepper`、`@omnitron-dev/prism/components/table`、`@omnitron-dev/prism/components/tabs`（および `chart`、`content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 用の専用 `*/styles.css` スタイルシートサブパス）。

`PrismProvider` およびコアフックには `@omnitron-dev/prism/core`、軽量の MUI v9 プリミティブおよび `PrismDatePicker` には `@omnitron-dev/prism/ui`、レイアウト構成には `@omnitron-dev/prism/layouts`、ストアには `@omnitron-dev/prism/state`、RPC および認証ガードには `@omnitron-dev/prism/netron` を使用してください。ルートバレルも引き続き互換性を保っていますが、オプトインインポートを使用することで利用側は依存関係グラフをより厳密に制御できます。

## 関連項目 {#see-also}

- [ブロック](./blocks.md) — コンポーネントから構築されたページ全体のコンポジット
- [レイアウト](./layouts.md) — シェルコンポーネント
- [フォーム](./forms.md) — `<Field>` + スキーマ駆動フォーム
- [フックカタログ](./hooks-catalog.md) — 全 55 個の React フック
- [テーマ](./theme.md) — カラー、タイポグラフィ、ダークモード
