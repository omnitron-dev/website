---
sidebar_position: 2
id: "ja/frontend/prism/components"
slug: "/ja/docs/frontend/prism/components"
title: "コンポーネントカタログ"
description: "Prism に含まれるウィジェットのコンポーネント別リファレンスです。"
locale: "ja"
canonicalId: "frontend/prism/components"
canonicalSha256: "88dd242d3d87f241"
---

# コンポーネントカタログ {#components-catalog}

タスクを選択してサンプルを試し、**Source code** を開いて TypeScript を確認してください。
このリファレンスは JavaScript を無効にした状態でも閲覧できます。

| タスク | 参照先 |
| --- | --- |
| エラーの説明や進行状況の表示 | [ステータスとフィードバック](#status--feedback) |
| 下書きを失わずにリロードを案内する | [更新通知](#update-notices) |
| レコードを表示する | [データ表示](#data-display) |
| 画面間を移動する | [ナビゲーション](#navigation) |
| 入力を収集する | [フォーム](#input--form) |
| ページを配置する | [レイアウトユーティリティ](#layout--utility) または [ページレイアウト](./layouts.md) |
| ドキュメントワークスペースを構築する | [ドキュメントレイアウト](#doclayout) または [リサーチワークスペース](./research.md) |

画面セクション全体には [ブロック](./blocks.md) を使用してください。
コンポーネントを組み込む前に、[インポート方法](#per-component-subpaths) と [キーボード操作](#accessibility--across-the-catalog) を確認してください。

## ステータスとフィードバック {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

このサンプルは有効な状態から始まります。**Show validation error** を選択して `FormAlert` を確認してください。表示されるメッセージはこのサンプル用のものです。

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
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | アイコンと色を決定します |
| `title` | `ReactNode` | — | 太字の先頭行 |
| `onClose` | `() => void` | — | 閉じるボタンを描画します |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | 視覚的な強調度 |
| `icon` | `ReactNode \| false` | （自動決定） | 上書き（非表示にする場合は `false`） |
| `closable` | `boolean` | `false` | 閉じるボタンを表示します |

**`<FormAlert>`** は、**インライン**のフォームエラーを表示するための標準サーフェスです。toast や snackbar は一時的なバックグラウンドイベント専用です。デフォルトは `severity="error"` であり、メッセージは **children** として渡します（`error` prop はありません）。`react-hook-form` と組み合わせて使用します：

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

新しいビルドが到着しても、エディターはマウントしたままにします。アプリケーションごとにモニターを 1 つ作成し、その通知をルーターより上位に描画してください。リーダーはアプリケーション側で実装します。この例では、サーバーが `/build.json` で `{ "version": "…" }` を公開し、HTML に一致する `<meta name="build">` が含まれています。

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

上記のリーダーはビルド ID のみを比較します。メンテナンス用途には、ホールドを明示的に認可または終了する信頼されたステータスエンドポイントを使用してください。ブロッキング応答を有効にする前に、各状態をどのように表示するか決めておく必要があります。

| スナップショット | ユーザーに表示される内容 | 状態が変化するタイミング |
| --- | --- | --- |
| `current` | 通知なし | 初回読み取り前の、サーバー側の初期スナップショットでもあります。 |
| `scheduled` | ブロッキングしないお知らせ | オプションの `checkAt`（エポックミリ秒）で再読み取りを要求します。その時刻に達しただけではホールドは開始されません。 |
| `holding` | 必須の `title` を持つモーダル | 検証済みのステータス、または認証済みメンテナンス拒否後の `updates.hold(data)` によるものです。 |
| `unconfirmed` | ブロッキング通知が開いたままになる | ホールド中に読み取りが失敗したか接続が失われた場合です。`updates.refresh()` を提示してください。 |
| `available` / `load-error` | 指定したアクションを含むブロッキングしない通知 | 異なるビルド、または Vite のプリロードエラーが発生した場合です。リソースエラーだけでは更新は証明されません。 |

`useUpdateMonitor` はコンポーネントのライフサイクルに合わせてオブザーバーを開始および解放します。デフォルトの間隔は通常時が 60 秒、ブロック中が 5 秒です。読み取りは 5 秒でタイムアウトします。非表示またはオフラインのタブではポーリングを停止し、復帰時に再チェックします。読み取りの失敗だけではホールドは解除されません。モーダルの背後にあるフォームはマウントしたままにしてください。Escape キーや背景クリックでは閉じることができません。また、モニターがタブをリロードしたりユーザー操作を再試行したりすることはありません。
[Console が失敗したルートをどのように処理するか](../../omnitron/console.md#publishing-console-updates) も参照してください。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` は `<NotificationCenter>` もエクスポートしています。これは Console や共同リサーチワークスペースで使用される、キーボード操作対応の通知ダイアログです。ダイアログを開いても項目が自動的に既読になることはありません。ホスト側で認可済み・ページネーション済みの `items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` フィルター状態、`onOpenItem`、`onMarkRead`、および任意の `onMarkAllRead` コールバックを提供します。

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

一時的なグローバル通知です。`<PrismProvider>` によって一度だけマウントされ、どこからでも呼び出せます：

```tsx
import { useSnackbar } from '@omnitron-dev/prism';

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
```

| Prop | 型 | デフォルト |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` では、`success` / `error` / `warning` / `info` / `close` のショートカットも公開されています。最大スタック数はプロバイダーレベル（`maxSnackbars`）で設定します。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ja" />

`<ConfirmDialog>` は制御コンポーネントです。`open` / `onClose` / `onConfirm` を渡して制御してください（`useConfirmDialog` フックはありません）：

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

`onConfirm` は非同期にできます。解決されるまでの間スピナーを表示するには `loading` を渡してください。`<DeleteDialog>` プリセットもエクスポートされています。

エビデンスをスクロールしている間もタイトルと判断ボタンを常に表示させておきたい長時間の運用レビュー向けに、`@omnitron-dev/prism/components/confirm-dialog` は `<ReviewDialog>` もエクスポートしています：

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

安全に閉じられないレビューの最中は `onClose` を省略してください。終了後は `useOverlayFocusReturn` によってトリガー要素へフォーカスが戻ります。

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

Prism テーマと統合された標準的な MUI ツールチップです。単一の子要素（フラグメントではない要素）をラップしてください。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="ja" />

ビューポート全体のローディングバーです。一般的な用途は Suspense のフォールバックです：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

ポータル経由で描画するには `portal` を渡し、プログレスインジケーターを上書きするには `slots.progress` / `slotProps.progress` を指定します。`SplashScreen`（ブランド表示付きフルスクリーン）および `Spinner`（インライン）もエクスポートされています。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="ja" />

データ読み込み中に表示するアニメーション付きプレースホルダーです。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` は MUI の Skeleton（`variant`: `text` / `circular` / `rectangular`）をラップしています。複合的なプレースホルダーには、専用の `<CardSkeleton>` および `<TableSkeleton>` エクスポートを使用してください。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="ja" />

親しみやすい空状態カードです。空になる可能性のあるすべてのリストで使用してください。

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

`illustration` と `icon` はいずれも `ReactNode` を受け取ります（組み込みの名前付きイラストはありません）。`icon` は円形のカラーラッパー内に描画され、`illustration` はそのまま描画されます。プリセットバリアントとして `SearchEmptyContent` と `LoadingEmptyContent` があります。

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="ja" />

`fallback` は単一の `FallbackProps` オブジェクト（`{ error, errorInfo, parsedStack, resetErrorBoundary }`）を受け取ります：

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

同期的なレンダーエラーを捕捉します。非同期エラーやイベントハンドラーのエラーは捕捉しません（それらはグローバルな window エラーハンドラーで処理されます）。`fallback` を省略すると、組み込みのエラー画面（開発モードのスタック詳細付き）が使用されます。

ルートバウンダリーをアウトレットの周囲に配置し、永続的なエディターはその外側に保ってください。新しい `resetKeys` 値によって失敗が発生した場合、バウンダリーはフォールバックを一度表示します。その後キーが変更されると、すでに表示されているフォールバックがリセットされます。これにより、同じ更新中に失敗したルートが再試行されるのを防ぎます。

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

線形および円形のバリアントと、確定的（determinate）および不確定的（indeterminate）モードを備えています。（単一の `<Progress>` エクスポートはないため、具体的なコンポーネントを選択してください。）

`CountdownRing` は期間（duration）ではなく**期限**（`Date` または ISO 文字列）に向けてカウントダウンします。そのため、期間タイマーでは誤動作しやすい再マウントやバックグラウンドタブをまたいでも正確に動作します。`totalMs` は塗りつぶし割合の分母としてのみ使用され、省略するとリングは満タンから開始します。残り時間が `warningThresholdMs` を下回ると `warningColor` に切り替わり、期限を過ぎると `expiredColor` に切り替わります。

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

`StatCard` は `label` と `value`（どちらも必須）に加えて、`change`（増減の向き付きで描画されるパーセンテージ）、`icon`、`color`、`subtitle`、`loading` を受け取ります。`Omit<CardProps, 'children'>` を継承しているため、`title` も `Card` から引き継いだ有効な prop ですが、これは統計値ではなく*カードヘッダー*を表します。`title` と `total` を渡したタイルは、ヘッダーの下に空の統計欄が描画されるため、誤ったペアを渡しても一見すると壊れているように見えません。

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覚的な強調度合い |
| `title` | `ReactNode` | — | カードヘッダーのタイトル |
| `subheader` | `ReactNode` | — | カードヘッダーのサブタイトル |
| `headerAction` | `ReactNode` | — | ヘッダー右上のスロット |
| `actions` | `ReactNode` | — | フッターのアクション行 |
| `disablePadding` | `boolean` | `false` | コンテンツのパディングを無効化 |

`Card` は MUI の `Card` を拡張しているため、MUI の props（`onClick`、`elevation`、`sx` など）がそのまま渡されます。`CardSection` および `StatCard` もエクスポートされています。カードは通常 `<Grid>` 内に配置して使用します。`<Card>` 自体はレイアウトを制御しません。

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
| `src` | `string` | — | 画像 URL。指定がない場合はイニシャルにフォールバック |
| `name` | `string` | — | イニシャル生成と alt テキストに使用 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | ステータスインジケーターのドット |
| `badge` | `ReactNode` | — | 角に表示するバッジ（例: 件数） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

フォールバックは**決定的**です。同じ名前からは常に同じ色とイニシャルが生成されるため、写真がなくてもユーザーを視覚的に識別できます。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ja" />

`<Badge>` は MUI の Badge をラップしたコンポーネントです（`badgeContent` や `variant="dot"` を使用します）。件数オーバーレイを表示する場合は、`count` / `max` を持つ `<CountBadge>` ヘルパーの方が扱いやすく、`<StatusDot>` は独立したステータスドットを描画します。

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

`max` は `+` 接尾辞付きで表示値の上限を指定します（`99+`）。`variant="dot"` は数値を表示せず、色付きのドットのみを表示します。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ja" />

低レベルのテーブルコンポーネントです。通常のアプリケーションテーブルでは、フィルタリング、ソート、ページネーション、行アクションを備えた [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) または `<AdminDataTable>`（`components/admin-filters` から再エクスポート）の使用をおすすめします。

`<Table>` は設定駆動（config-driven）で、`columns` と `data` を渡して使用します（`<TableRow>` / `<TableCell>` を組み合わせる MUI スタイルではありません）。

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

Prism 0.4.13 以降では、各レコードを識別する列に `rowHeader: true` を設定してください。その列のセルがネイティブの行ヘッダー（row header）となり、スクリーンリーダーが別の列の計測値を読み上げる際にもレコードを識別できるようになります。このコンポーネントは `selectable`、`sortable`、`paginated`、`loading` の各 props もサポートしています（`TableProps` を参照）。`Table` と `AdminDataTable` はどちらも、ローカライズ可能な `scrollLabel` を備えた境界付きでキーボードフォーカス可能な `TableViewport` を使用します。ページネーションはスクロール領域の外側に配置され、コンテナ幅に合わせて調整されます。`maxHeight` は行の表示領域の高さを制限します。スティッキーヘッダーのセルには不透明なテーマサーフェスが使用されます。`onRowClick` を持つ行は、行自体にフォーカスがあるときに Enter キーと Space キーを受け付けますが、ネストされたコントロールからのキーボードイベントは元の動作を維持します。

列の可読性を確保するには、`TableColumn.minWidth` またはテーブルの `sx` を使用してください。`AdminDataTable` はテーブル全体の `minWidth` と個々の列の `ColumnDef.minWidth` を受け付けます。独自に構成した MUI テーブルでは、同じビューポートを直接再利用できます。

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

ページネーションは `TableViewport` の外側に配置してください。`TableViewport` はスクロール領域のみを提供するものであり、行データ、ソート、あるいは別のページネーション実装を提供するものではありません。

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="ja" />

テーマに対応したデフォルト設定を持つ ApexCharts ラッパーです。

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

`useChart` は、指定したオーバーライド設定を Prism のテーマに沿ったデフォルト値（色、グリッド線、ツールチップ、フォント）にマージします。テーマの一貫性を保つため、生の ApexCharts オプションを直接渡すのではなく、必ず `useChart` を経由してください。

独立した `components/chart` エントリーポイントにより、アプリケーションのメインコンポーネントバレルにチャートが含まれないように分離されています。描画ライブラリは遅延読み込みされます。数値で高さを指定すると読み込み中もプロットの領域が確保され、ラッパーは flex や grid のワークスペース内で縮小できます。ツールチップと凡例は、カスタム CSS 変数プレフィックスを含め、アクティブなテーマを継承します。`prefers-reduced-motion` が有効な場合は、呼び出し元がアニメーションを有効にしていても無効化されます。

運用系の時系列データには、直線、明示的な単位、およびローカル時刻 / UTC 時刻のラベルを使用してください。欠損サンプルは `{ x, y: null }` で表現し、ゼロで代用したり長い空白区間を線で繋いだりしないでください。アクセシブルな名前（`role="img"`、`aria-label`）を提供し、正確な値が重要な場合は表形式の代替手段も用意してください。選択コントロールは画像の外側に配置された、通常のキーボード操作可能なボタンにする必要があります。`ChartLegends` は長いラベルを折り返します。

サポートされている `type` の値は以下のとおりです: `line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（`column` タイプはありません。代わりに `bar` を使用してください。）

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

`useLightbox` で開閉状態とインデックスを管理し、`getLightboxProps()` を `<Lightbox>`（`slides` 配列を受け取ります）にスプレッドして渡します。`controller` prop はありません。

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

キーボードナビゲーション（矢印キー、Esc）、ズームコントロール、サムネイル、カウンター、およびオプションのダウンロード / 共有ボタンを備えています。

### マップポイントピッカー {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="ja" />

ローカルの GeoJSON レイヤー上でポイントを選択したり、マップをパンしたり、選択を解除したりできます。このサンプルはパッケージ同梱のマップワーカーと独自データを使用して動作します。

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

主な機能: `ratio` によるアスペクト比コンテナ（レイアウトシフトを防止）、エラー時のフォールバック（`fallbackSrc` URL または `fallback` ReactNode）、デフォルトの遅延読み込み（`disableLazy` で無効化可能）、およびオプションの読み込み中 `placeholder`。（prop 名は `aspectRatio` ではなく `ratio` です。）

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

各タグは `{ id, name, slug, postCount, … }` の形式で、タグクラウドでは `postCount` に比例したサイズで表示されます。`variant="list"` を指定すると、代わりにランキング形式のリストとして描画されます。`onTagClick` は完全なタグオブジェクトを受け取ります。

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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | パンくずリストの項目 |
| `heading` | `string` | — | パンくずリストの上に表示するページ見出し |
| `activeLast` | `boolean` | `false` | 最後の項目もクリック可能にする |
| `backHref` | `string` | — | 見出しの前に戻る矢印を表示 |
| `action` | `ReactNode` | — | 右側のアクションスロット |
| `linkComponent` | `ElementType` | — | クライアントサイドナビゲーション用のルーター `Link` |

パンくずリストのリンクをクライアントサイドで動作させるには、`linkComponent`（例: react-router の `Link`）を渡してください。上位の項目には実際の遷移先を指定し、現在のページには `href` を設定しないでください。現在のページは `aria-current="page"` として読み上げられます。このサイトには、ハイドレーション前でもアクティブなテーマで両方の階層が判読可能に保たれる Prism の補正が含まれています。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ja" />

ドロップダウンメニューです。`<IconButton>` や任意のトリガーと組み合わせて使用します：

`<Menu>` は設定駆動型です。`items`（`MenuItemDef[]`）を渡し、`useMenu` フックで開閉状態とアンカー状態を制御します。`<MenuItem>` や `<MenuDivider>` のような子コンポーネントはありません：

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

項目の形式は `{ key, label, icon?, onClick?, danger?, shortcut?, type? }` です。
右クリックメニュー用の `<ContextMenu>` バリアントもエクスポートされています。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ja" />

階層が深いサイト向けの複数列ドロップダウンです。設定駆動型であり、`data` 配列を渡して使用します（`<MegaMenuColumn>` 子コンポーネントはありません）。`MegaMenu`（自動切替）、または明示的な `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` バリアントを使用してください：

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

ナビゲーションハブ向けのコンパクトなカードです。`<NavCard>` は `href` ではなく `to` と `linkComponent` を使用して遷移します。`icon` には `ReactNode` を指定します。`<NavCardGrid>` は固定の `columns` 数ではなく `minTileWidth` に基づいて自動的に折り返します：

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

サイドバーナビゲーションビルダーです。`<DashboardLayout>` が内部で使用しており、単体でも利用できます。

`data` プロパティによって駆動します。これはセクションの配列であり、各セクションは任意の `subheader` と `items` 配列を持ちます（アクティブ状態はルーターから自動的に導出されます）：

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` は明示的なレイアウトバリアントです。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="ja" />

ページ上部のローディングバーで、ルート遷移中に表示されます。ルーターから現在の `pathname`（および必要に応じて `search`）を渡すと、それらの変更時に完了します：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（デフォルト 100ms）により、高速な遷移時のちらつきを防ぎます。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="ja" />

`<Stepper>` は設定駆動型です。`steps` 配列を渡してください（個別の `<Step>` コンポーネントはありません）：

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

デフォルトは水平方向です。サイドステッパーにする場合は `orientation="vertical"` を渡してください。`StepperActions` と `useStepper` により、「次へ」「戻る」「リセット」の連携を行えます。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ja" />

個別の `<Tab>` コンポーネントはありません。`{ value, label, content }` の `tabs` 配列を渡すか、子要素として `<TabPanel>` を構成してください。`<Tabs>` は各パネルの `value` / `label` からタブストリップを構築し、アクティブなパネルをレンダリングします。`onChange` には新しい値が直接渡されます。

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

コンポーネントの外部でアクティブな値の状態を管理する必要がある場合は、`useTabs` フックを使用してください。

非制御モードのタブは有効な項目を選択します。すべての項目が無効な場合、アクティブなパネルはありません。読み取り専用のプレビューやハイドレーション待ちのビューでは、選択状態を制御された `value` および `onChange` のステートで保持してください。`disabled` によって入力が抑止されている間も選択中のコンテンツは閲覧可能であり、タブを有効化するとその選択状態が維持されます。

個別に閉じられるタブにするには、各項目に `closable: true` を設定し、`onClose(value)` を指定します。閉じるアイコンはそのタブの一部であり、タブにフォーカスがある状態で **Delete** キーを押すと閉じる操作がリクエストされます。閉じるアイコンをクリックしても、非アクティブなタブは選択されません。`closeDisabled` は選択機能を維持したまま閉じる操作を一時的に無効化し、`closeLabel` はローカライズされたアクセシブルネームを提供します。`TabPanel` の子要素でも同じオプションが利用できます。閉じる操作はあくまでリクエストであり、確認や削除、および制御モードにおける選択状態の管理は呼び出し元が担います。削除後は次の利用可能なタブにフォーカスが移動し、最後のタブを閉じた場合は前のタブにフォーカスが移ります。すべてのタブが削除された場合、呼び出し元はタブ作成コントロールや他の論理的な次のアクションにフォーカスを移す必要があります。デフォルトではタブは閉じられない仕様のままです。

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

コンテンツを `<ScrollSpyProvider>` で囲み、追跡対象の各領域を `<ScrollSpySection id="…">` でマークしたうえで、`useScrollSpy()` フックから表示中のセクション（`activeId`）を読み取って独自のナビゲーションを駆動します。オールインワンの `<ScrollSpy items={…}>` ナビゲーションウィジェットはありません：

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

`activeId` を通じてどのセクションが表示中かを追跡します。ドキュメントページで使用されています。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ja" />

ルートが変更されるたびにウィンドウを先頭までスクロールします。ルーターから現在の `pathname` を渡してください：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（これはナビゲーション時にスクロール位置をリセットするものであり、フローティングの「トップへ戻る」ボタンではありません。そちらについては `useBackToTop` フックを参照してください。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="ja" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

ネイティブスクロールのクロスブラウザ向けスタイリングを提供します。高精度ポインター（マウスなど）では、アイドル状態のつまみ（サム）は透明になり、コンテナへのホバー時または内部へのキーボードフォーカス時に表示されます。表示・非表示によってスクロールポートのサイズは変わりません。タッチ入力や強制カラー（forced-colors）モードでは、ネイティブコントロールを判別しやすい状態に保ちます。

`autoHide` のデフォルトは `true` です。つまみを常時表示するには `autoHide={false}` を設定してください。`hideScrollbar` を指定すると、スクロール機能を維持したままスクロールバーを明示的に非表示にできます。共有 CSS ベースラインにより、ネストされたオーバーフロー領域にも同じ動作が適用されます。

## 入力・フォーム {#input--form}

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

各テキストフィールドは MUI の `TextField` の props を継承し、以下の props を追加します。

| Prop | 型 | 備考 |
| ---- | ---- | ---- |
| `name` | `string` | react-hook-form のフィールドにマッピングされます（必須） |
| `rules` | `RegisterOptions` | フィールド単位の react-hook-form バリデーションルール |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI の `TextField` から継承 |

フォームを [`<SchemaProvider>`](./forms.md) でラップすると、Zod スキーマのメッセージが各フィールドに流れ込みます（i18n 対応）。`rules` を指定するとフィールド単位で上書きされます。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ja" />

小さなステータスやカテゴリのチップです（HTML フォームの `<label>` ではありません）。ステータス表示のピルには `color` + `variant` を使用します。`StatusLabel` および `BooleanLabel` はプリセットです。

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

独立したエントリーポイントは `@omnitron-dev/prism/components/label` です。バリアントは `soft`（デフォルト）、`filled`、`outlined`、`inverted` があります。色付きの `soft` ラベルは、テーマの paper サーフェス単体ではなく、paper サーフェス上に合成された半透明の塗りつぶし背景に対してコントラストを測定します。小さいテキストで少なくとも 4.5:1 のコントラストを確保できるトーンを選択し、必要に応じて Prism の拡張トーナルスケールを使用します。これにより、ダークモードで反転したトーナルロールを持つプリセットにも対応します。`inverted` ラベルは、比較対象として白いサーフェスを使用します。

色は引き続きテーマの CSS 変数とカスタムプレフィックスにバインドされます。適切なトーンを持たないプレーンな MUI パレットや、ブラウザでのみ解決可能なブランドカラーは、セマンティックテキストにフォールバックします。`sx` で見た目を上書きできますが、サーフェスやテキストの色を変更する際は、結果として得られるコントラストを確認してください。色と併せてテキストによる状態表記を維持し、スケーリングされたビジュアライゼーション内でも判読可能なテキストサイズを使用してください。

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="ja" />

クリアボタン付きのデバウンス検索入力コンポーネントです。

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

`debounce > 0` の場合、ユーザーが入力を止めてから指定したミリ秒後に `onChange` が発火します（生の文字列を受け取ります）。呼び出し元ごとに `useDebouncedValue` を組み込む手間を省けます。クリアボタンは組み込まれています。`aria-label` はプレースホルダーとは独立して入力欄に名前を付け、`clearTooltip` はクリアボタンに名前を付けます。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ja" />

`<DateRangePicker>` は `useDateRangePicker` フックで制御されるダイアログです。フックの戻り値をスプレッドして渡します（日付は Day.js の値です）。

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

`variant` は `'input'`（デフォルト）または `'calendar'` です。ダイアログをローカライズするには `translations` を渡します。インラインの 2 フィールドフォームである `<DateRangeInput>` もエクスポートされています。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ja" />

期間（「どれくらいの時間か」）の入力用です（TTL やタイムアウトなど）。値は**秒単位**の期間です（`null` = 永続／無期限）。

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` は `number | null`（秒）を受け取ります。単位の文字列をローカライズするには `labels` を渡します。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ja" />

国旗と検索機能を備えた ISO 3166 国選択ドロップダウンです。**アセットフリー**であり、利用側が `options` リスト（および必要に応じて `getFlagSrc` リゾルバー）を提供します。Prism は国データをバンドルしません。

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

値および変更時の値は、小文字の ISO 3166-1 alpha-2 コードです。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ja" />

TipTap ベースのリッチテキストエディタおよび読み取り専用レンダラーです。`toolbar` prop には**プリセット**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）または明示的な `{ items: [...] }` 設定を指定します（単なる配列ではありません）。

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

変更はエディタのトランザクション時に同期的に通知されます。コストの高い永続化やプレビュー処理は、権威あるドラフト側ではなくホスト側でデバウンスしてください。

保存形式は TipTap の JSON ドキュメントであり、編集と表示の間でポータブルで、全文検索のインデックス作成が可能で、生の HTML よりも安全です。（レンダラーのエクスポート名は `TipTapRenderer` です。大文字の T に注意してください。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ja" />

保存済みの TipTap ドキュメント、Markdown、または HTML を表示するには、専用のエントリーポイントを使用します。コンテンツにハイライト表示されたコードが含まれる場合は、アプリケーションのエントリーポイントでスタイルシートを一度だけインポートしてください。レンダラーは受け取ったコンテンツに応じてフォーマットを選択します。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`、`compact`、`className`、`sx`、`markdownComponents`、および `routerLinkComponent`（内部リンクをクライアントサイド遷移に保つ場合は、ルーター対応の `Link` を渡します）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ja" />

`Cmd+K` スタイルのコマンドパレットです。`triggerKey`（デフォルトは `'k'` + プラットフォームのメタキー）を通じて開閉状態を自己管理するため、`actions` を渡すだけで動作します。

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

各アクションは `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }` の形式です。タイトルとキーワードによるあいまい検索、矢印キー + Enter での選択、Esc での閉じる操作に対応しています。制御モードで使用する場合は `open` / `onOpenChange` を渡してください。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ja" />

管理テーブルの上に配置するフィルターツールバーで、`search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` のフィルタータイプに対応しています。状態は一元管理されており、`filters`（`FilterConfig[]`）を宣言し、単一の `values` オブジェクトを保持して、1 回の `onChange` で更新します。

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

各フィルターは `{ key, type, label, options?, … }` の形式です。このモジュールからは管理テーブル画面向けに `AdminDataTable`、`StatusChip`、`AmountCell` もエクスポートされています。（`<AdminFilters>` エクスポートや組み込みの「ビューとして保存」機能はありません。）コントロールは利用可能な幅の中で折り返されます。`search` フィルターは余白スペースを埋めるように伸長し、セレクトや範囲指定のコントロールはオーバーフローする前に縮小します。ツールバーごとにデバウンスされた検索フィールドを 1 つ使用してください。

日付範囲は `<key>From` と `<key>To` に、数値範囲は `<key>Min` と `<key>Max` に格納されます。日付範囲を更新すると、他のフィルター値を保持したまま両端の値が 1 回の `onChange` で発行されます。数値のゼロを含む部分的な範囲指定もアクティブとみなされ、リセット可能です。`onReset` を使うと、ホスト側で独自のデフォルト値を復元できます。

## レイアウト・ユーティリティ {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="ja" />

左・右・上・下のサイドパネルです。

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

左右のアンカーには `width`、上下のアンカーには `height` を使用します（プリセットの `size` prop はありません）。`variant` prop で以下のバリアントを指定できます。
- `temporary`（デフォルト） — オーバーレイ表示され、背景クリックで閉じます
- `persistent` — コンテンツを押し出して表示します
- `permanent` — 常に表示されます

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ja" />

縦積み（vertical-stack）のコンテンツラッパーです（一貫したセクションの `gap` と、任意の `fill` を備えています）。タイトルやパンくずリストのヘッダーは**レンダリングしません**。上部に `<Breadcrumbs>` と見出しを組み合わせるか、レイアウトを使用してください。パンくずリストには独立した `<Breadcrumbs>` コンポーネント（上述）を使用してください。

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ja" />

ページ一覧には `DocSidebar` を、現在のページ内の見出し一覧には `DocSectionNav` を使用します。各ページに安定した ID と `href` を付与して、別タブで開けるようにしてください。現在のページ ID を `activeId` として渡します。トピックをグループ化するだけのチャプターには `children` を指定し、`href` を省略します。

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

#### アクティベーション前に現在のページを復元する {#sidebar-position}

静的 Lumen レイアウトでは、`DocSidebar` が現在のページのイニシャライザーを自動的に登録します。カスタムの目次でも同じ動作を使用できます。ルート要素をスクロール可能な `nav` または `aside` の**内側**に配置してください。サーバーとクライアントで安定したタイトルおよび最初の項目 ID を使用してください。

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

Lumen はドキュメントごとに 1 つのイニシャライザーを収集します。キーボードフォーカス、サイドバー内のフラグメントターゲット、および読者の手動スクロールを尊重します。収集用レンダラーがない場合や無効化されている場合、サーバーフックは空のオブジェクトを返します。スクリプトが無効な状態でも、現在のリンクはマークされたまま利用可能です。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ja" />

`<Accordion>` は設定駆動型（config-driven）であり、`items` 配列を渡します（子要素としての `<Accordion.Item>` はありません）。デフォルトでは単一展開のみですが、`multiple` を渡すと複数のパネルを同時に開けます。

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

各アイテムの形式は `{ id, title, subtitle?, content, icon?, disabled? }` です。利便性のためのラッパーである `<SimpleAccordion>` もエクスポートされています。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ja" />

`animate` モジュールは、アニメーション付きグラデーションボーダーを持つ `Box` である `AnimateBorder` と、framer-motion の機能を遅延ロードするプロバイダーである `MotionLazy` をエクスポートします（`<Animate type="fade-up">` のような汎用的な登場アニメーションラッパーはありません）。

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

SVG をインライン化し、CSS マスクによって色を適用します（デフォルトでは `currentColor` を使用し、`sx` を介したテーマトークンなど任意の CSS カラーを渡せます）。

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

色ごとに別々の画像を書き出さずにアイコンを着色できます。

### 設定ドロワー — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ja" />

アプリ内設定ドロワー（テーマモード、レイアウト、カラープリセット）です。アプリを `<SettingsProvider>` でラップし、`<SettingsDrawer>` を一度マウントして、`useSettingsDrawer` フック経由で開きます（`open`/`onClose` props を持つ単一の `<Settings>` コンポーネントはありません）。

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

状態は Prism の設定ストア（`@omnitron-dev/prism/state` の `useSettingsStore`）によって管理され、`localStorage` に永続化されます。

### 変更履歴 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ja" />

変更履歴のフィードをレンダリングします（単一の `<Changelog>` コンポーネントはなく、`<ChangelogTimeline>` の子要素として `<ChangelogEntry>` を組み合わせて構成します）。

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

## カタログ全体におけるアクセシビリティ {#accessibility--across-the-catalog}

すべてのインタラクティブコンポーネントは以下を備えています。

- **フォーカス管理** — モーダルやドロワーでの `useFocusTrap`、閉じた際の `useReturnFocus`。
- **キーボードナビゲーション** — メニュー、タブ、ステッパー、コマンドパレット、ライトボックスでのフル機能サポート。
- **ARIA ロール** — 適切な `role` / `aria-*` 属性。
- **スクリーンリーダー用テキスト** — アイコンのみのボタンや状態インジケーター向けの `<VisuallyHidden>`。
- **モーションの軽減** — アニメーションは `prefers-reduced-motion` を尊重します。

ボタン、入力欄、セレクトボックスは MUI v9 のアクセシビリティ基盤を継承しており、標準で WCAG 2.1 AA に準拠しています。

## Ref（React 19） {#refs-react-19}

すべての Prism コンポーネントは、標準の `ref` prop を通じて基盤となる DOM 要素を公開します。React 19 では `ref` が props 経由で直接渡されるため、中間に挟む **`forwardRef` ラッパーは不要**であり、利用側の呼び出し箇所でも `React.forwardRef` は必要ありません。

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

命令型ハンドル（imperative handle）を公開するコンポーネントは、props インターフェースに `ref?: Ref<HandleType>` フィールドとしてハンドル型を付与します。呼び出し側の記述方法は同一であり、利用側で `useImperativeHandle` の定型コードを書く必要はありません。

## MUI v9 の slot props {#mui-v9-slot-props}

スロットを持つコンポーネント（`<TextField>`、`<Select>`、`<Autocomplete>` など）では、Prism は MUI v9 の `slotProps` API を再エクスポートしています。従来の `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 形式も後方互換性のために引き続き動作しますが、MUI v9 の開発モードでは非推奨の警告が出力されます。各利用箇所を編集する際に、順次 `slotProps={{ input: { … } }}` などに移行してください。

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

同じ移行が Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal/Drawer/Popover（`BackdropProps` → `slotProps.backdrop`）、および Autocomplete（`componentsProps` → `slotProps`）にも適用されます。

## コンポーネントのインポート {#per-component-subpaths}

以下のコントロールにはコンポーネントバレルを使用してください。マップや研究エディターなどの大規模な機能専用のエントリーポイントについては、[パッケージインデックス](../../reference/api-index.mdx)に記載されています。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## その他のエクスポート {#also-exported}

以下は `@omnitron-dev/prism/components` からエクスポートされていますが、これまで本ページに記載がなかったものです。架空の例ではなく実際のシグネチャとあわせて掲載しています（存在していることが記載から漏れていました）。

### リストとレイアウト {#lists-and-layout}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | `@tanstack/react-virtual` をベースにしたウィンドウ化リストです。マウント時に行の高さを計測するため**可変の高さに対応**しており、行を展開してもスクロールが崩れません。`getKey` は並べ替え後も維持される安定した値である必要があります。Dialog の内部など親要素の高さが固定されていない場合は `maxHeight` を設定してください |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 各直接の子要素をグリッドセルでラップします |
| `ContentRoot` | styled `div` | コンテンツレンダラーが描画対象とするタイポグラフィ用コンテナです |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | オプションのコンパクトレールを備えた[ドキュメントナビゲーション](#doclayout)です |

### コンテンツ {#content}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | コンテンツページで使用される Markdown レンダラーです |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | ピッカーのデータセットを読み込まずに、セットから 1 つの絵文字を表示します |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` で使用されている国旗アイコンです |
| `ImageWithDefault` | `(props: ImageProps)` | ソースの読み込みに失敗した場合にアイコンへフォールバックする `<Image>` です |

### フィードバックとオーバーレイ {#feedback-and-overlays}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | ページ端ではなくフロー内に表示するアラートです。フォームエラーについては[フォーム](./forms.md)のポリシーを参照してください |
| `SimpleSnackbar` | `{ … }` | プロバイダー不要の Snackbar です。上位に `<PrismProvider>` がないサーフェス向けです |
| `CustomPopover` | `{ … }` | `usePopover()` が対象とするポップオーバーです |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 超過件数表示付きの重ね合わせアバターです |

### チャート {#charts}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | チャートとは独立して利用できる凡例行です |
| `ChartLoading` | `{ sx, className, type }` | チャート形状のスケルトンです |

### ナビゲーションの内部コンポーネント {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal`、および `NavSectionMini` はナビゲーション API であり、上記のセクションで説明しています。これらを構成するパーツ（`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`）は、4 つのプリセットではカバーされないナビゲーション形状をプロジェクト側で構築できるようにエクスポートされています。プリセットにはアクセシビリティの振る舞いが組み込まれているため、これらの内部コンポーネントはプリセットで対応できない場合にのみ使用してください。

### その他の機能 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker`、および `MapCoverageLayer` には専用ページとして[マップ](./maps.md)があります。`Field.*` 入力コンポーネントについては[フォーム](./forms.md)に記載されています。

## 研究ドキュメント {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

`@omnitron-dev/prism/components/research` は、ソースを保持したまま Markdown → 型付きドキュメント → React へ変換するパスを追加します。`@omnitron-dev/prism/components/research/styles.css` を 1 度インポートしてください。GFM、安定した Unicode 見出しアンカー、アドモニション、タブ、KaTeX、および厳格な Mermaid ダイアグラムをサポートしています。`parseResearchMarkdown(source, documentId)` はドキュメントツリー、見出しアウトライン、および診断情報を返し、ノード属性にはソース位置が保持されます。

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

数式には `$...$` / `$$...$$`、ダイアグラムには `mermaid` フェンス、登録済みウィジェットには `{"type":"quantity","version":1,"props":{"value":3}}` を含む `prism` フェンスを使用します。`:::note`、`:::warning`、およびネストされた `:::tab{label="..."}` を含む `:::tabs` にはディレクティブ構文を使用します。カスタムウィジェットは、明示的なバージョン付き prop バリデーションを備えた、ホスト側が所有する通常の React コンポーネントです。ソースから JavaScript をインポートしたり、コンポーネントを登録したり、アクセス権限を付与したりすることはできません。レジストリはプロセス全体の状態ではなく各ドキュメントに属します。`TipTapRenderer` は `nodeRenderers` と `inheritRegisteredNodes` も公開しており、既存のグローバル登録はデフォルトで引き続きサポートされますが、`ResearchDocument` では継承が無効化されます。

生の HTML やサポートされていない構文は、ソース診断情報を伴ったまま非アクティブとして保持されます。サポートされていないダイアグラムエンジンもソースを保持し、Pintora が Mermaid として解釈されることはありません。TeX は trust を無効化し、展開およびサイズ制限付きで実行されます。Mermaid ソースからレンダラー設定を変更することはできません。レンダリングされた SVG はサニタイズされ、独立した SVG 画像として表示されるため、ドキュメント側で制御された CSS をページに挿入することなくレイアウトスタイルを保持できます。アクティブな要素やリンクは削除され、ブラウザーの image 境界によってスクリプトや外部リソースは無効化されます。テーマの変更はシリアライズされます。ダイアグラムは本来の幅まで中央揃えで表示され、狭い画面では水平スクロールする前に 75% まで縮小します。カスタムレンダラーでは `@omnitron-dev/prism/components/doc-layout` の `diagramMediaStyle(viewBox, fit)` および `useDiagramFontRevision(fontFamily)` を再利用できます。明示的な `{#id}` 見出しアンカーや名前空間付きフラグメントリンクを含むコンテンツをレンダリングする場合は、`sourceProfile="docusaurus"` を渡してください。信頼できないメッセージやプライベートメッセージのレンダリングでは、`@omnitron-dev/prism/components/content-renderer` の `Markdown` が `embeddedMedia="text"` をサポートしており、通常のリンクをクリック可能なまま維持しつつ画像の説明を表示できます。ソース / AST / ブロック / エッジの各制限は受け入れる入力量を制限するものであり、**実行時間を制限するものではありません**。Mermaid はブラウザーのメインスレッド上で実行されます。ホスト側が所有するウィジェットは、ホストのアクセシビリティ、リソース、ネットワーク、および権限ポリシーに独立して従う必要があります。このレンダラーは表示機能を提供するものであり、証明検証やドメイン固有の証明セマンティクスを提供するものではありません。不変のリビジョン ID、ダイジェスト検証、認可、および公開はホスト側が所有します。不明なブロックや失敗したブロックは、検証成功を装うのではなく元のソースを保持します。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

Tiptap/ProseMirror を使用し、`ResearchDocument` と同じ Markdown、数式、ダイアグラム、およびウィジェットのコントラクトに従うブロック指向の科学ドキュメントエディターです。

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

`initialSource` は意図的に初期値として扱われており、キー入力ごとに制御される制御済み文字列ではありません。別の版を読み込む場合や競合を明示的に解消する場合は、React の `key` を置き換えてください。`onChange` は同期的な不変の `ResearchSnapshot`（`format`、`blocks`、`getSource()`）を受け取るため、保存処理でデバウンスされた更新を待つ必要はありません。永続化には内部の ProseMirror JSON ではなく、返された Markdown を使用してください。リビジョン、認可、保存リクエスト、競合、および共同編集はホスト側が管理します。

| Prop | 用途 |
| ---- | ------- |
| `initialSource` | 初期 Markdown です。変更されていないブロックでは元のソースが保持されます。 |
| `onChange` | トランザクションスナップショットです。アプリケーション全体の再レンダリングを避けるため、最新のスナップショットは ref に保持してください。 |
| `ref` | `getSnapshot()` と `focus()` を提供します。 |
| `readOnly` | コントロールと編集可能なサーフェスの両方をロックします。 |
| `maxSourceLength` | UTF-16 コード単位でのソース長の上限です。研究パーサーのグローバル上限によって制限されます。 |
| `labels`, `previewLabels` | エディターコントロールおよび共通の科学プレビュー用ラベルです。 |
| `widgets` | 明示的にスコープ設定された `ResearchWidgets` レジストリです。 |
| `insertions` | ホストから追加で供給される `{ id, label, source, keywords? }` ブロックレシピです。 |
| `blockControls` | コンテキストブロックガターを 1 つ表示します（デフォルトは `true`）。非表示の場合でもキーボードコマンドは引き続き利用可能です。 |
| `className`, `sx` | テーマ互換の表示カスタマイズです。 |

空の段落で `/` を入力すると挿入パレットが開きます。見出し、リスト、タスクリスト、コード、インライン数式、および通常の GFM テーブルは編集可能な構造を持ちます。ブロック数式、ダイアグラム、登録済みウィジェット、およびサポートされていない構文は、科学プレビューとソースダイアログを備えたアトミックブロックとしてソースを保持します。コンテキストガターは、ホバー中または選択中のブロックに対して挿入機能とブロックメニューを提供します。グリップをドラッグして順序を変更できます（タッチデバイスではメニューを使用してください）。Ctrl/Command + Alt + Up/Down を押すと、ポインターを使わずに現在のブロックを移動できます。これら 3 つの操作パスはいずれも ID ベースの ProseMirror トランザクションを共有し、古い ID を拒否して、移動された段落内のカーソル位置を保持します。個別の各ブロック操作は独立した Undo ステップとなり、隣接する文字入力とは分離されます。`blockMenu` と `dragBlock` のラベルはローカライズ可能です。ドキュメントに対してマウントされるガターは 1 つだけであり、科学コンテンツが別の編集可能な DOM ツリーにコピーされることはありません。ドキュメント全体およびブロック単位のソース編集は明示的な操作として扱われます。`readOnly` に切り替えると、開いている編集ダイアログが閉じられ、トランザクションコマンドがロックされます。サポートされていないテーブルのスパン結合や予算上限を超える操作は、暗黙的に平坦化または切り捨てられることなく拒否されます。

変更されていないブロックは、元の改行コードと構文をそのまま保持します。編集されたサポート対象ブロックは、Markdown エスケープを適用してシリアライズされます。ただし、これはあらゆる編集後に**バイト単位で厳密に保持されることを保証するものではありません**。HTML クリップボード転送によって通常の Markdown が正規化される場合があります。数式アトム、不透明な科学ソース、およびサポートされている書式は保持されます。参照形式リンク、整列されたテーブル、および未知の構文は、破壊的に近似変換されるのではなくソースブロックとして保持されます。セッションブロック ID は安定した公開 ID や引用 ID ではないため、不変の版 ID とソースロケーターはアプリケーション側のモデルで保持してください。

科学プレビューはビューポート付近で有効化されます。トランザクションごとに親ドキュメントを React が再レンダリングすることはなく、変更されていないブロックのシリアライズ結果は不変の ProseMirror ノード単位でキャッシュされます。ただし、シリアライズと構造バリデーションにはドキュメント規模に比例したコストがかかり、React ノードビューにもコストが伴います。ブラウザーの入力レイテンシはパースやシリアライズとは切り離して計測してください。定数時間での編集や任意のドキュメントサイズに対する保証はありません。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

型付きナレッジリレーションのための設定可能な React Flow サーフェスです。データモデルは React Flow のノード座標から独立しています。リレーションは順序付きかつ名前付きの入力・出力オカレンスを持つファーストクラスノードであり、無関係なペアワイズエッジへと平坦化されることはありません。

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

このコンポーネントはリレーションの妥当性を保証しません。引用、仮説、導出、あるいはその他のどのリレーションを表すかはホストが決定します。異なるロールで重複して登場する参加エンティティも保持され、循環も許可されます。入力バリデーションでは重複した ID やダングリング参照を拒否します。エンティティ ID とリレーション ID は独立した名前空間を持ちます。

| Prop | 用途 |
| ---- | ------- |
| `data` | エンティティとリレーションを含む `KnowledgeGraphData` です。 |
| `visibleBudget` | 表示可能なエンティティノードとリレーションノードの合計上限数です。デフォルトは 300 です。 |
| `labels` | ローカライズされたコントロール、説明テキスト、および診断メッセージです。 |
| `onSelect` | エンティティまたはリレーションの選択（選択解除を含む）時のコールバックです。 |
| `layout` | ホストから提供される `KnowledgeProjection` 用の座標です。 |
| `onLayoutChange` | ドラッグ後の視覚的な座標変更通知です（意味的なグラフ変更ではありません）。 |
| `renderDetails` | 選択されたオブジェクトに対するホスト側のインスペクターです。 |
| `height` | マップの高さです。デフォルトは 560px です。 |
| `edgeLabelGap` | 計測されたロールラベルとノード間のキャンバス空間上の最小間隔です。デフォルトは 8 です。 |
| `edgeLabelMaxWidth` | 折り返し前のラベルの最大幅（キャンバス単位）です。デフォルトは 240 です。 |
| `className`, `sx` | スタイリングおよびテーマ統合用プロパティです。 |

検索可能なインデックスとマップは選択状態を共有します。展開コントロールを開くとアクセシブルなフルスクリーンワークスペースが開き、選択状態とレイアウトを保持したまま、ダイアログのアクセシブル名は表示されているグラフタイトル（`aria-labelledby`）から取得されます。Escape キーまたは折りたたみボタンでダイアログを閉じ、キーボードフォーカスを展開ボタンに戻します（これらのコントロールは `labels.title`、`labels.expand`、`labels.collapse` でローカライズできます）。キーボード操作可能なインデックスコントロールとリストビューにより、空間ナビゲーションの代替手段を提供します。境界付き近傍では、リレーションはそのすべての端点とセットでのみ受け入れられます。省略されたリレーションは UI 上で明示的に報告されます。大規模なグラフはユーザーが近傍を選択するためのインデックスから開始されますが、そのビュー上でエッジが表示されていないことは関係が存在しないことを意味するものではありません。認可済みのデータのみを渡してください。この表示バジェットはアクセス制御やストレージ制限ではなく、サーバーサイドページネーションの代替でもありません。デフォルトのグリッドは決定論的な初期レイアウトであり、因果順序を示すものではありません。座標を指定する際は `entityNodeId` および `relationNodeId` を使用してください。

ロールラベルは単一の計測済み配置レイヤーを共有します。重複する参加者を含め、すべての順序付きオカレンスは完全なテキストと ID を保持します。Prism はレンダリングされたラベルボックスを計測し、長いロール名を折り返して、他のラベルやノードと重ならない位置にボックスを配置します。位置がずらされたラベルには、自身のパスの中点へ向かう点線の引き出し線が表示されます。配置は計測されたジオメトリに対して決定論的であり、大域的に最小化されたレイアウトを保証したり、位置によって意味的な優先度を表現したりするものではありません。

パス、テキスト、フォント、またはノード寸法が変更されると、コンポーネントは配置を再計算します。パンとズームは同じワールドジオメトリを変換します。全体表示（fit）コントロールはノード境界外のラベルも含めて収め、その後の編集ではユーザーのビューポートが保持されます。受け入れられたすべてのエッジはマウントされたままになるため、ビューポートカリングによってロールが暗黙的に破棄されたり配置が変更されたりすることはありません。ただし `visibleBudget` は引き続き受け入れられる接続射影の上限を制限します。線を選択すると、そのリレーションと順序付きの完全なポートリストを検査できます。検索可能なインデックスは引き続きキーボードでの代替手段として機能します。フォーカスを保持したままネストされた近傍ナビゲーション（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）を管理するには、`@omnitron-dev/prism/components/knowledge-graph` の `useKnowledgeNavigation` を使用してください。

### エンジンの選定とスコープ {#engine-choices-and-scope}

科学エディターは既存の Tiptap/ProseMirror スタックを拡張しており、互換性のない第 2 のドキュメントモデルの導入を回避しています。BlockNote は ProseMirror 上で既製のブロック体験を提供し、Lexical は別のエディター状態およびプラグインシステムを備え、Slate/Plate、Milkdown、Editor.js、Quill はそれぞれ異なる統合コントラクトを提供します。このワークロードにおいて、いずれかが自動的に高速になるわけではありません。選択したアプローチにより、Prism のホスト主導の MUI デザイン、Markdown の保持、科学コンテンツのレンダリングを単一のコントラクトの下に維持できます。トランザクション購読と分離された React レンダリングの設計には、Tiptap の[パフォーマンスガイダンス](https://tiptap.dev/docs/guides/performance)を参考にしています。

検査可能なインタラクティブリレーション図には React Flow を使用しています。安定したノードコンポーネント、メモ化された射影、境界付きビューの設計は、React Flow の[パフォーマンスガイダンス](https://reactflow.dev/learn/advanced-use/performance)に基づいています。実際のスケールを計測した上で、集約的な全体俯瞰表示のために Cytoscape や Sigma などの Canvas または WebGL レンダラーをホスト側の選択肢として採用することも可能です。現在のコンポーネントは、無制限の 100 万ノード対応キャンバスや意味推論エンジンではありません。いずれのコンポーネントもアプリケーション側が所有するラベル、データ、ポリシー、拡張レジストリをサポートしており、特定のドメインバックエンドを必要としません。

Prism のリサーチエディターは、オープンな Tiptap/ProseMirror コア上に独自実装されたインターフェースです。有料の Tiptap Notion テンプレートは含まれていません。ブロックの操作スタイルは、ストレージ形式や証明モデルではありません。リアルタイム共同編集、永続的なブロック ID、オフライン下書き、ドメイン固有の意味的コマンド、証明チェックには明示的なホストプロトコルが必要であり、ブロックコントロールによって暗黙的に提供されるものではありません。ブラウザー受け入れスイートでは、実際のドラッグ操作、キーボード移動、狭い幅のダークレイアウト、アクセシビリティ、および厳密なシリアライズ済みソースのスナップショットを網羅しています。別途用意された 2000 ブロックのタイピングサンプルでは、beforeinput からアニメーションフレームまでのタイミングを記録していますが、これらはローカルでの診断計測値であり、フィールド INP や最速のエディターであることを主張するものではありません。

## オプトインのコンポーネントインポート {#opt-in-component-imports}

Console は専用のパッケージエントリーポイントを通じてコンポーネントをインポートします。公開ビルドには各エントリーポイントの JavaScript と型定義の両方が含まれているため、アプリケーションはマップやリッチテキストエディターを読み込むことなく、ナビゲーション、フィードバック、データテーブルを利用できます。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下のコンポーネントグループは個別にインポート可能です。

`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components/alert`、`@omnitron-dev/prism/components/animate`、`@omnitron-dev/prism/components/breadcrumbs`、`@omnitron-dev/prism/components/card`、`@omnitron-dev/prism/components/chart`、`@omnitron-dev/prism/components/command-palette`、`@omnitron-dev/prism/components/confirm-dialog`、`@omnitron-dev/prism/components/empty-content`、`@omnitron-dev/prism/components/error-boundary`、`@omnitron-dev/prism/components/label`、`@omnitron-dev/prism/components/loading-screen`、`@omnitron-dev/prism/components/navigation-progress`、`@omnitron-dev/prism/components/page-content`、`@omnitron-dev/prism/components/popover`、`@omnitron-dev/prism/components/search-input`、`@omnitron-dev/prism/components/scroll-to-top`、`@omnitron-dev/prism/components/skeleton`、`@omnitron-dev/prism/components/snackbar`、`@omnitron-dev/prism/components/stepper`、`@omnitron-dev/prism/components/table`、`@omnitron-dev/prism/components/tabs`。

`PrismProvider` とそのコアフックには `@omnitron-dev/prism/core`、レイアウト構成には `@omnitron-dev/prism/layouts`、ストアには `@omnitron-dev/prism/state`、ガードには `@omnitron-dev/prism/auth` を使用してください。マップとエディターは既存の明示的なサブパスを維持しており、それらを必要とするルートでのみ読み込むことができます。ルートバレルも引き続き互換性を保っていますが、オプトインインポートを使用することで、利用側は依存関係グラフをより厳密に制御できます。

## 関連項目 {#see-also}

- [ブロック](./blocks.md) — コンポーネントから構築されるページ全体のコンポジット
- [レイアウト](./layouts.md) — シェルコンポーネント
- [フォーム](./forms.md) — `<Field>` + スキーマ駆動フォーム
- [フックカタログ](./hooks-catalog.md) — 25 以上の React フック
- [テーマ](./theme.md) — カラー、タイポグラフィ、ダークモード
