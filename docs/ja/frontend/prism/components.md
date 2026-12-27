---
sidebar_position: 2
id: "ja/frontend/prism/components"
slug: "/ja/docs/frontend/prism/components"
title: "コンポーネントカタログ"
description: "Prism に含まれるウィジェットのコンポーネント別リファレンスです。"
locale: "ja"
canonicalId: "frontend/prism/components"
canonicalSha256: "978d64acbedfcd66"
---

# コンポーネントカタログ {#components-catalog}

タスクを選択し、サンプルを試したうえで **Source code** を開いて TypeScript を確認してください。
このリファレンスは JavaScript が無効な環境でも利用できます。

| タスク | 参照先 |
| --- | --- |
| エラーを説明する、または進行状況を表示する | [ステータスとフィードバック](#status--feedback) |
| 下書きを失わずにリロードを案内する | [更新通知](#update-notices) |
| レコードを表示する | [データ表示](#data-display) |
| 画面間を移動する | [ナビゲーション](#navigation) |
| 入力を収集する | [フォーム](#input--form) |
| ページを配置する | [レイアウトユーティリティ](#layout--utility) または [ページレイアウト](./layouts.md) |
| ドキュメントワークスペースを構築する | [ドキュメントレイアウト](#doclayout) または [リサーチワークスペース](./research.md) |

画面全体のセクションには [ブロック](./blocks.md) を使用してください。
コンポーネントを組み込む前に、[インポート](#per-component-subpaths) および [キーボード操作](#accessibility--across-the-catalog) を確認してください。

## ステータスとフィードバック {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

このサンプルは有効な状態から開始します。**Show validation error** を選択して
`FormAlert` を確認してください。表示されるメッセージはこのサンプル固有のものです。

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
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | アイコンと色を制御します |
| `title` | `ReactNode` | — | 太字の先頭行 |
| `onClose` | `() => void` | — | 閉じるボタンを描画します |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | 視覚的な強調度 |
| `icon` | `ReactNode \| false` | (自動導出) | アイコンの上書き（非表示にする場合は `false`） |
| `closable` | `boolean` | `false` | 閉じるボタンを表示します |

**`<FormAlert>`** は**インライン**のフォームエラー表示における標準的なサーフェスです。
toast や snackbar は一時的なバックグラウンドイベント専用として予約されています。デフォルトは `severity="error"` であり、メッセージは
**children** として渡します（`error` prop はありません）。次のように
`react-hook-form` と組み合わせて使用します：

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

新しいビルドが到着してもエディターのマウント状態は維持してください。アプリケーションごとにモニターを 1 つ作成し、
その通知をルーターの上位に描画します。リーダー（reader）はアプリケーション側の実装に属します。
この例では、サーバーが `/build.json` で `{ "version": "…" }` を公開しており、HTML には対応する `<meta name="build">` が含まれています。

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

上記のリーダーはビルド ID のみを比較します。メンテナンス用途には、
ホールド（一時停止）を明示的に許可または終了する信頼されたステータスエンドポイントを使用してください。ブロッキング応答を有効にする前に、各状態をどのように表示するか決定してください。

| スナップショット | ユーザーに表示される内容 | 変化するタイミング |
| --- | --- | --- |
| `current` | 通知なし | 初回読み取り前の初期サーバースナップショットもこれに該当します。 |
| `scheduled` | 非ブロッキングのお知らせ | エポックミリ秒での任意指定 `checkAt` により再読み取りを要求します。この時刻に到達してもホールドは開始されません。 |
| `holding` | 必須の `title` を持つモーダル | 検証済みのステータス、または認証済みメンテナンス拒否後の `updates.hold(data)` による遷移です。 |
| `unconfirmed` | ブロッキング通知が開いたまま維持される | ホールド中に読み取りが失敗した、または接続が失われました。`updates.refresh()` を案内してください。 |
| `available` / `load-error` | 指定したアクションを伴う非ブロッキング通知 | 異なるビルドまたは Vite のプリロードエラーです。リソースエラー単独では更新を証明できません。 |

`useUpdateMonitor` はコンポーネントのライフサイクルに合わせてオブザーバーを開始および解放します。
デフォルトのポーリング間隔は通常時が 60 秒、ブロック中が 5 秒です。
読み取りは 5 秒でタイムアウトします。非表示またはオフラインのタブはポーリングを停止し、
復帰時に再確認を行います。読み取りの失敗だけではホールドは解除されません。モーダルの背後ではフォームをマウントしたままにしてください。Escape キーや背景クリックではモーダルを閉じられません。このモニターがタブをリロードしたり、ユーザーの操作をリトライしたりすることはありません。
[Console が失敗したルートをどのように処理するか](../../omnitron/console.md#publishing-console-updates) も参照してください。

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="ja" />

一時的なグローバル通知です。`<PrismProvider>` によって一度だけマウントされ、
どこからでも呼び出せます：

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

`useSnackbar()` では、`success` / `error` / `warning` /
`info` / `close` のショートカットも公開されています。最大スタック数は
プロバイダーレベル（`maxSnackbars`）で設定します。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ja" />

`<ConfirmDialog>` は制御コンポーネント（controlled component）です。`open` /
`onClose` / `onConfirm` を引き回してください（`useConfirmDialog` フックはありません）：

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

`onConfirm` には非同期関数を指定でき、解決されるまでスピナーを表示するために `loading` を渡すことができます。
プリセットとして `<DeleteDialog>` もエクスポートされています。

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

Prism のテーマが統合された標準的な MUI ツールチップです。
単一の子要素（フラグメントではない要素）をラップしてください。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="ja" />

ビューポート全体を対象としたローディングバーです。一般的な用途は Suspense のフォールバックです：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

ポータル経由で描画するには `portal` を渡し、プログレスインジケーターを上書きするには `slots.progress` / `slotProps.progress` を指定します。
`SplashScreen`（ブランドロゴ付きの全画面表示）および `Spinner`（インライン表示）も
エクスポートされています。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="ja" />

データ読み込み中に表示するアニメーション付きプレースホルダーです。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` は MUI の Skeleton（`variant`: `text` /
`circular` / `rectangular`）をラップしています。複合プレースホルダーには、
専用の `<CardSkeleton>` および `<TableSkeleton>` エクスポートを使用してください。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="ja" />

親しみやすい空状態（empty-state）カードです。空になる可能性のあるすべてのリストで使用してください。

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

`illustration` と `icon` はどちらも `ReactNode` を受け取ります（組み込みの名前付きイラストはありません）。
`icon` は円形の色付きラッパー内に描画され、`illustration` はそのまま描画されます。
プリセットバリアントとして `SearchEmptyContent` と `LoadingEmptyContent` があります。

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

同期的なレンダリングエラーを捕捉します。非同期処理やイベントハンドラーのエラーは捕捉しません。それらはグローバルな window エラーハンドラーを経由します。
`fallback` を省略すると、組み込みのエラー画面（開発モードではスタック詳細付き）が使用されます。

ルートバウンダリはアウトレットの周囲に配置し、永続的なエディターはその外側に保ってください。
新しい `resetKeys` の値が失敗を引き起こした場合、バウンダリはフォールバックを一度だけ表示します。
その後キーが変更されると、すでに表示されているフォールバックがリセットされます。これにより、同じ更新中に失敗したルートが再試行されるのを防ぎます。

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

リニア（直線）バリアントとサーキュラー（円形）バリアントがあり、determinate（確定）モードと indeterminate（不確定）モードの両方に対応しています。（単一の `<Progress>` エクスポートはありません。用途に応じた特定のコンポーネントを選択してください。）

`CountdownRing` は経過時間（duration）ではなく**期限**（`Date` または ISO 文字列）に向けてカウントダウンします。そのため、持続時間タイマーでは誤動作しやすい再マウントやバックグラウンド化されたタブをまたいでも正確に動作します。
`totalMs` は塗りつぶし割合の分母としてのみ使用され、省略するとリングは満タンの状態から開始します。残り時間が `warningThresholdMs` を下回ると `warningColor` に切り替わり、期限を過ぎると `expiredColor` に切り替わります。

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

`StatCard` は `label` と `value`（どちらも必須）に加えて、`change`（増減の向き付きで描画されるパーセンテージ）、`icon`、`color`、`subtitle`、`loading` を受け取ります。`Omit<CardProps, 'children'>` を拡張しているため、`Card` から継承された `title` も有効なプロパティですが、これは統計値ではなく*カードヘッダー*を表します。`title` と `total` を渡したタイルでは、ヘッダーの下に空の統計欄が描画されるため、誤ったペアを指定しても一見すると壊れているように見えません。

| プロパティ | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覚的な強弱 |
| `title` | `ReactNode` | — | カードヘッダーのタイトル |
| `subheader` | `ReactNode` | — | カードヘッダーのサブタイトル |
| `headerAction` | `ReactNode` | — | ヘッダー右上のスロット |
| `actions` | `ReactNode` | — | フッターのアクション行 |
| `disablePadding` | `boolean` | `false` | コンテンツのパディングを無効化 |

`Card` は MUI の `Card` を拡張しているため、MUI のプロパティ（`onClick`、`elevation`、`sx` など）はそのまま透過します。`CardSection` と `StatCard` もエクスポートされています。カードは通常 `<Grid>` 内に配置して使用します（`<Card>` 自体はレイアウトを制御しません）。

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

| プロパティ | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | 画像 URL。指定しない場合はイニシャルにフォールバック |
| `name` | `string` | — | イニシャルと `alt` テキストに使用 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | ステータスインジケータードット |
| `badge` | `ReactNode` | — | 角に配置するバッジ（例: カウント数） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

フォールバックは**決定的（deterministic）**です。同じ名前からは常に同じ色とイニシャルが生成されるため、写真がない場合でもユーザーを視覚的に識別できます。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ja" />

`<Badge>` は MUI の Badge をラップしています（`badgeContent` / `variant="dot"` を使用します）。カウント数のオーバーレイには（`count` / `max` を持つ）`<CountBadge>` ヘルパーのほうが扱いやすく、`<StatusDot>` は単独のステータスドットを描画します。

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

`max` は表示値の上限を設定し、`+` サフィックス付きで表示します（`99+`）。`variant="dot"` は数値なしのカラードットを表示します。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ja" />

低レベルのテーブルコンポーネントです。ほとんどのアプリケーションテーブルでは、フィルタリング、ソート、ページネーション、行アクションを備えた [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) または `<AdminDataTable>`（`components/admin-filters` から再エクスポート）の使用を推奨します。

`<Table>` は設定駆動型（config-driven）であり、`columns` と `data` を渡して構成します（MUI のような `<TableRow>` / `<TableCell>` の合成スタイルではありません）。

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

Prism 0.4.13 以降では、各レコードを識別する列に `rowHeader: true` を設定してください。そのセルがネイティブの行見出し（row header）になるため、スクリーンリーダーが別の列の計測値を読み上げる際にもレコードを識別できるようになります。また、このコンポーネントは `selectable`、`sortable`、`paginated`、`loading` プロパティもサポートしています（`TableProps` を参照）。`Table` と `AdminDataTable` はいずれも、ローカライズ可能な `scrollLabel` を備え、キーボードフォーカス可能な境界付き `TableViewport` を使用します。ページネーションはスクロール領域の外側に配置され、コンテナ幅に適応します。また、`maxHeight` で行表示領域の高さを制限できます。固定ヘッダーセル（Sticky header）は不透明なテーマサーフェスを使用します。`onRowClick` が設定された行は、行自体にフォーカスがあるときに Enter キーと Space キーを受け付けますが、ネストされたコントロールからのキーボードイベントは元の動作を保持します。

読みやすい列幅を確保するには、`TableColumn.minWidth` またはテーブルの `sx` を使用してください。`AdminDataTable` はテーブル全体用の `minWidth` と、個別の列用の `ColumnDef.minWidth` を受け付けます。MUI テーブルを直接組み合わせて構築する場合は、同じビューポートをそのまま再利用できます。

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

ページネーションは `TableViewport` の外側に配置してください。`TableViewport` が提供するのはスクロール領域のみであり、行データ、ソート、または別のページネーション実装は提供しません。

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

`useChart` は、指定されたオーバーライド設定を Prism テーマのデフォルト値（色、グリッド線、ツールチップ、フォント）にマージします。テーマの一貫性を保つため、生の ApexCharts オプションを直接渡すのではなく、必ず `useChart` を経由してください。

独立した `components/chart` エントリーポイントにより、アプリケーションのメインコンポーネントバレルにチャートが含まれないように分離されています。描画ライブラリは遅延読み込みされます。数値で高さを指定すると読み込み中も描画領域が確保され、ラッパーは flex/grid ワークスペース内で縮小可能です。ツールチップと凡例は、カスタム CSS 変数プレフィックスを含めアクティブなテーマを継承します。`prefers-reduced-motion` が有効な場合は、呼び出し元がアニメーションを有効にしていてもアニメーションが無効化されます。

運用時系列データには、直線、明示的な単位、およびローカルまたは UTC の時刻ラベルを使用してください。欠損サンプルには `{ x, y: null }` を使用し、ゼロで代用したり長い空白区間を線で結んだりしないでください。アクセシブルな名前（`role="img"`、`aria-label`）を指定し、正確な値が重要な場合は表形式の代替手段を提供してください。選択コントロールは画像の外側に配置された、キーボード操作可能な通常のボタンにしてください。`ChartLegends` は長いラベルを折り返します。

サポートされている `type` の値: `line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`（`column` タイプはありません。代わりに `bar` を使用してください）。

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="ja" />

スライドは（`slides` 配列プロパティではなく）**children** として渡します。

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| プロパティ | 型 | デフォルト |
| ---- | ---- | ------- |
| `children` | `ReactNode`（スライド） | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number` (ms) | — |
| `pauseOnHover` | `boolean` | — |
| `loop` | `boolean` | — |
| `dots` | `boolean` | — |
| `arrows` | `boolean` | — |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | — |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="ja" />

`useLightbox` で開閉状態およびインデックス状態を制御し、`getLightboxProps()` を `<Lightbox>`（`slides` 配列を受け取ります）にスプレッド展開します。`controller` プロパティはありません。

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

キーボードナビゲーション（矢印キー、Esc キー）、ズームコントロール、サムネイル、カウンター、およびオプションのダウンロード／共有ボタンを備えています。

### マップポイントピッカー {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="ja" />

ローカルの GeoJSON レイヤー上で地点を選択したり、マップをパンしたり、選択を解除したりできます。このサンプルはパッケージ化されたマップワーカーと独自データを使用して動作します。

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

`ratio` によるアスペクト比コンテナ（レイアウトシフトを防止）、エラー時のフォールバック（`fallbackSrc` URL または `fallback` ReactNode）、デフォルトの遅延読み込み（`disableLazy` で無効化可能）、およびオプションの読み込み中 `placeholder` を追加します（プロパティ名は `aspectRatio` ではなく `ratio` です）。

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

各タグは `{ id, name, slug, postCount, … }` の形式で、タグクラウドは `postCount` に比例したサイズでタグを表示します。`variant="list"` を指定すると、代わりにランキング形式のリストを描画します。`onTagClick` はタグオブジェクト全体を受け取ります。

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
| ---------- | -- | ---------- | ---- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | パンくずリストの項目 |
| `heading` | `string` | — | パンくずリストの上部に表示するページ見出し |
| `activeLast` | `boolean` | `false` | 最後の項目もクリック可能なままにする |
| `backHref` | `string` | — | 見出しの前に戻る矢印を表示する |
| `action` | `ReactNode` | — | 右側のアクションスロット |
| `linkComponent` | `ElementType` | — | クライアントサイドナビゲーション用のルーター `Link` |

パンくずリストのリンクをクライアントサイドで動作させるには、`linkComponent`（例: react-router の `Link`）を渡してください。上位階層の項目には実際の遷移先を指定し、現在のページには `href` を設定しないでください。現在のページは `aria-current="page"` として通知されます。このサイトには、ハイドレーション前でもアクティブなテーマで両方の階層を読みやすく保つ Prism の補正が含まれています。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ja" />

ドロップダウンメニューです。`<IconButton>` や任意のトリガーと組み合わせて使用します。

`<Menu>` は設定駆動型です。`items`（`MenuItemDef[]`）を渡し、`useMenu` フックで開閉およびアンカーの状態を制御します。`<MenuItem>` や `<MenuDivider>` のような子コンポーネントはありません。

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

項目の形式は `{ key, label, icon?, onClick?, danger?, shortcut?, type? }` です。右クリックメニュー用の `<ContextMenu>` バリアントもエクスポートされています。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ja" />

深い階層構造を持つサイト向けの複数列ドロップダウンです。設定駆動型であり、`data` 配列を渡して使用します（`<MegaMenuColumn>` 子コンポーネントはありません）。自動選択の `MegaMenu`、または明示的な `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` バリアントを使用してください。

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

ナビゲーションハブ向けのコンパクトなカードです。`<NavCard>` は（`href` ではなく）`to` と `linkComponent` を使用して遷移し、`icon` には `ReactNode` を指定します。`<NavCardGrid>` は（固定の `columns` 数ではなく）`minTileWidth` に基づいて自動的に折り返します。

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

サイドバーナビゲーションのビルダーです。`<DashboardLayout>` の内部で使用されていますが、単体でも利用できます。

`data` プロパティによって駆動されます。`data` はセクションの配列であり、各セクションは任意の `subheader` と `items` 配列を持ちます（アクティブ状態はルーターから自動的に導出されます）。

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` が明示的なレイアウトバリアントです。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="ja" />

ページ上部のローディングバーで、ルート遷移中に表示されます。ルーターから現在の `pathname`（および必要に応じて `search`）を渡すと、それらが変更されたときに完了状態になります。

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（デフォルトは 100ms）により、高速な遷移時のちらつきを防ぎます。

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

デフォルトでは水平方向です。サイドステッパーにする場合は `orientation="vertical"` を渡してください。`StepperActions` と `useStepper` で「次へ」「戻る」「リセット」の連携をカバーできます。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ja" />

個別の `<Tab>` コンポーネントはありません。`{ value, label, content }` の `tabs` 配列を渡すか、`<TabPanel>` を子要素として組み合わせます。`<Tabs>` は各パネルの `value` / `label` からタブストリップを構築し、アクティブなパネルをレンダリングします。`onChange` は新しい値を直接受け取ります。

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

コンポーネントの外部でアクティブな値の状態を管理する必要がある場合は、`useTabs` フックが役立ちます。

非制御（uncontrolled）タブでは、有効な項目が選択されます。すべての項目が無効な場合、アクティブなパネルはありません。読み取り専用のプレビューやハイドレーション待ちのビューでは、選択状態を制御された（controlled）`value` と `onChange` のステートで保持してください。`disabled` により入力を防ぎつつ、選択されたコンテンツは読み取り可能なまま維持され、タブを有効化するとその選択状態が保持されます。

個別に閉じられるタブにするには、各項目に `closable: true` を設定し、`onClose(value)` を指定します。閉じるアイコンはそのタブの一部であり、タブにフォーカスがあるときに **Delete** キーを押すと閉じる操作がリクエストされます。閉じるボタンをクリックしても、非アクティブなタブは選択されません。`closeDisabled` は選択を有効なまま閉じる操作を一時停止し、`closeLabel` はローカライズされたアクセシビリティ上の名前を指定します。同じオプションが `TabPanel` の子要素でも機能します。閉じる操作はあくまでリクエストであり、確認や削除、および制御モードにおける選択状態の管理は呼び出し側が担います。削除後、フォーカスは次の利用可能なタブに移動し、最後のタブを閉じた場合は前のタブに移動します。すべてのタブが削除された場合、呼び出し側は作成コントロールまたは次の論理的なアクションにフォーカスを移す必要があります。デフォルトのタブは引き続き閉じられない設定になっています。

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

コンテンツを `<ScrollSpyProvider>` でラップし、追跡対象の各領域を `<ScrollSpySection id="…">` でマークして、`useScrollSpy()` フックから表示中のセクション（`activeId`）を読み取ることで、独自のナビゲーションを駆動できます。オールインワンの `<ScrollSpy items={…}>` ナビゲーションウィジェットはありません。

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

`activeId` を通じて表示中のセクションを追跡します。ドキュメントページなどで使用されています。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ja" />

ルートが変更されるたびにウィンドウを先頭までスクロールします。ルーターから現在の `pathname` を渡してください。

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

ネイティブスクロールのクロスブラウザ向けスタイリングです。高精度ポインター（マウスなど）では、サム（つまみ）は待機中は透明になり、コンテナへのホバー時や内部へのキーボードフォーカス時に表示されます。表示状態が変わってもスクロール領域のサイズは変化しません。タッチ入力および強制カラーモードでは、ネイティブコントロールが視認しやすい状態で維持されます。

`autoHide` のデフォルトは `true` です。サムを常時表示するには `autoHide={false}` を設定してください。`hideScrollbar` を指定すると、スクロール機能を維持したままバーを明示的に非表示にできます。共有の CSS ベースラインにより、ネストされたオーバーフロー領域にも同じ動作が適用されます。

## 入力とフォーム {#input--form}

### `Field`（名前空間: `Field.Text`, `Field.Select`, …） {#field}

<PrismExample example="field" hydrate="visible" locale="ja" />

`Field` は react-hook-form と統合された入力コンポーネントの**名前空間**です。単一のポリモーフィックな `<Field>` 要素ではなく、`<Field.Text>`、`<Field.Select>`、`<Field.Number>` などを使用します。各フィールドは、周囲の react-hook-form の `FormProvider` から `name` によって値を読み取ります。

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

各テキストフィールドは MUI の `TextField` の props に加えて以下を拡張します。

| Prop | 型 | 備考 |
| ---- | ---- | ----- |
| `name` | `string` | react-hook-form のフィールドにマッピングされます（必須） |
| `rules` | `RegisterOptions` | フィールド単位の react-hook-form バリデーションルール |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI の `TextField` から継承されます |

フォームを [`<SchemaProvider>`](./forms.md) でラップすると、Zod スキーマのメッセージがフィールドに伝播します（i18n 対応）。`rules` を指定するとフィールド単位で上書きされます。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ja" />

小さなステータス／カテゴリ用チップです（HTML フォームの `<label>` ではありません）。ステータス表示のピルには `color` + `variant` を使用します。プリセットとして `StatusLabel` と `BooleanLabel` が用意されています。

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

独立したエントリーポイントは `@omnitron-dev/prism/components/label` です。バリアントは `soft`（デフォルト）、`filled`、`outlined`、`inverted` があります。色付きの `soft` ラベルは、テーマの paper サーフェス単体ではなく、paper サーフェス上に合成された半透明の塗りつぶし背景に対してコントラストを測定します。必要に応じて Prism の拡張トーナルスケールを使用し、小さいテキスト向けに 4.5:1 以上のコントラストを持つトーンを選択します。これにより、ダークモードで反転したトーナルロールを持つプリセットにも対応します。`inverted` ラベルは比較に白いサーフェスを使用します。

カラーは引き続きテーマの CSS 変数およびカスタムプレフィックスにバインドされます。適切なトーンを持たないプレーンな MUI パレットや、ブラウザでのみ解決できるブランドカラーの場合は、セマンティックテキストにフォールバックします。`sx` で表示を上書きできますが、サーフェス色やテキスト色を変更する場合は、結果のコントラストを確認してください。色と併せて文字による状態表記を維持し、縮小された可視化表示内でも判読可能なテキストサイズを使用してください。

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

`debounce > 0` の場合、ユーザーが入力を止めてから指定ミリ秒後に `onChange` が発火します（生の文字列を受け取ります）。呼び出し箇所ごとに `useDebouncedValue` を組み込む手間を省けます。クリアボタンも内蔵されています。`aria-label` はプレースホルダーとは独立して入力欄のラベルを指定し、`clearTooltip` はクリアボタンのツールチップを指定します。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ja" />

`<DateRangePicker>` は `useDateRangePicker` フックで駆動されるダイアログです。フックの戻り値をスプレッドして渡してください（日付は Day.js の値です）。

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

`variant` は `'input'`（デフォルト）または `'calendar'` です。ダイアログをローカライズするには `translations` を渡します。インラインの 2 フィールド形式である `<DateRangeInput>` もエクスポートされています。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ja" />

TTL やタイムアウトなどの「期間」入力用コンポーネントです。値は**秒単位**の期間です（`null` は永続／無期限を意味します）。

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` は `number | null`（秒）を受け取ります。単位の文字列をローカライズするには `labels` を渡します。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ja" />

国旗表示と検索機能を備えた ISO 3166 国選択ドロップダウンです。**アセットフリー**であり、利用側が `options` リスト（および任意で `getFlagSrc` リゾルバ）を提供します。Prism には国データはバンドルされていません。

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

TipTap ベースのリッチテキストエディタおよび読み取り専用レンダラーです。`toolbar` prop には**プリセット**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）または明示的な `{ items: [...] }` 設定オブジェクトを指定します（単なる配列ではありません）。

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

変更はエディタのトランザクション時に同期的に通知されます。コストの高い永続化処理やプレビューは、信頼できる下書き（authoritative draft）側ではなくホスト側でデバウンスしてください。

保存形式は TipTap の JSON ドキュメントです。編集と表示の双方でポータブルであり、全文検索向けにインデックス化でき、生の HTML よりも安全です（レンダラーのエクスポート名は `TipTapRenderer` で、T が大文字である点にご注意ください）。

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ja" />

保存された TipTap ドキュメント、Markdown、または HTML を表示するには専用のエントリーポイントを使用してください。コンテンツにシンタックスハイライトされたコードが含まれる場合は、アプリケーションのエントリーポイントでスタイルシートを一度インポートしてください。レンダラーは受け取ったコンテンツに応じてフォーマットを自動選択します。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`、`compact`、`className`、`sx`、`markdownComponents`、および `routerLinkComponent`（内部リンクをクライアントサイド遷移のままにするには、ルーター対応の `Link` を渡します）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ja" />

`Cmd+K` スタイルのコマンドパレットです。`triggerKey`（デフォルトは `'k'` + プラットフォームのメタキー）によって開閉状態を自己管理するため、`actions` を渡すだけで利用できます。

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

各アクションは `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }` の形式です。タイトルとキーワードによるあいまい検索（Fuzzy match）に対応し、矢印キーと Enter で選択、Esc で閉じます。制御モード（controlled mode）にする場合は `open` / `onOpenChange` を渡してください。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ja" />

管理テーブル上部に配置するフィルターツールバーです。`search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` の各フィルタータイプに対応しています。状態は一元管理され、`filters`（`FilterConfig[]`）を宣言し、単一の `values` オブジェクトを保持して、1 つの `onChange` で更新します。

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

各フィルターは `{ key, type, label, options?, … }` の形式です。このモジュールからは管理テーブル画面向けに `AdminDataTable`、`StatusChip`、`AmountCell` もエクスポートされています（`<AdminFilters>` のエクスポートや組み込みのビュー保存機能はありません）。コントロールは利用可能な幅の中で折り返されます。`search` フィルターは余白スペースを使うように伸縮し、セレクトおよび範囲コントロールはオーバーフローする前に縮小します。ツールバーごとにデバウンスされた検索フィールドを 1 つ使用してください。

日付範囲は `<key>From` と `<key>To` に格納され、数値範囲は `<key>Min` と `<key>Max` に格納されます。日付範囲を更新すると、他のフィルター値を保持したまま両端の値が 1 回の `onChange` で出力されます。数値のゼロを含む部分的な範囲指定もアクティブとして扱われ、リセット可能です。`onReset` を使用すると、ホスト側で独自のデフォルト値を復元できます。

## レイアウトとユーティリティ {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="ja" />

左・右・上・下に配置できるサイドパネルです。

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
- `temporary`（デフォルト）— オーバーレイ表示され、バックドロップのクリックで閉じます
- `persistent` — コンテンツを押し出して表示します
- `permanent` — 常に表示されます

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ja" />

垂直スタックのコンテンツラッパーです（一貫したセクションの `gap` と任意の `fill` を備えています）。タイトルやパンくずリストのヘッダーは描画**しない**ため、上部に `<Breadcrumbs>` と見出しを組み合わせるか、レイアウトコンポーネントを使用してください。パンくずリストには上記のスタンドアロン `<Breadcrumbs>` コンポーネントを使用します。

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ja" />

ページ一覧には `DocSidebar`、現在のページ内の見出しナビゲーションには `DocSectionNav` を使用します。別のタブで開けるように、各ページには安定した ID と `href` を設定してください。現在のページ ID は `activeId` として渡します。トピックをグループ化するだけのチャプターには `children` を指定し、`href` は省略します。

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

静的な Lumen レイアウトでは、`DocSidebar` が現在のページ用の初期化処理を自動的に登録します。カスタムインデックスでも同じ動作を利用できます。ルート要素をスクロール可能な `nav` または `aside` の**内側**に配置し、サーバーとクライアントで安定したタイトルおよび最初の項目 ID を使用してください。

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

Lumen はドキュメントごとに 1 つの初期化処理を収集します。キーボードフォーカス、サイドバー内のフラグメントターゲット、および読者の手動スクロールを尊重します。収集用レンダラーがない場合や無効化されている場合、サーバーフックは空のオブジェクトを返します。スクリプトが無効な状態でも、現在のリンクはマークされたまま利用可能です。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ja" />

`<Accordion>` は設定駆動型（config-driven）であり、`items` 配列を渡します（`<Accordion.Item>` 子コンポーネントはありません）。デフォルトでは単一パネルのみ開きますが、複数パネルを同時に開けるようにするには `multiple` を渡してください。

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

項目の形状は `{ id, title, subtitle?, content, icon?, disabled? }` です。利便性ラッパーの `<SimpleAccordion>` もエクスポートされています。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ja" />

`animate` モジュールは、アニメーション付きグラデーションボーダーを持つ `Box` である `AnimateBorder` と、framer-motion 機能を遅延ロードするプロバイダーである `MotionLazy` をエクスポートします（汎用的な `<Animate type="fade-up">` のようなエントランス用ラッパーはありません）。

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

SVG をインライン化し、CSS マスクを介して色を適用します（デフォルトでは `currentColor` を使用します。`sx` を通じたテーマトークンなど、任意の CSS カラーを渡せます）。

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

色ごとのコピーを書き出すことなくアイコンに着色できます。

### 設定ドロワー — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ja" />

アプリ内設定ドロワー（テーマモード、レイアウト、カラープリセット）です。アプリを `<SettingsProvider>` でラップし、`<SettingsDrawer>` を 1 度マウントして、`useSettingsDrawer` フック経由で開きます（`open` / `onClose` props を持つ単一の `<Settings>` コンポーネントはありません）。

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

変更のフィードを描画します（単一の `<Changelog>` コンポーネントはなく、`<ChangelogTimeline>` の中に `<ChangelogEntry>` 子要素を組み合わせて構成します）。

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

## アクセシビリティ — カタログ全体での対応 {#accessibility--across-the-catalog}

すべてのインタラクティブコンポーネントは以下を備えています。

- **フォーカス管理** — モーダル／ドロワーでの `useFocusTrap`、閉じる際の `useReturnFocus`。
- **キーボードナビゲーション** — メニュー、タブ、ステッパー、コマンドパレット、ライトボックスでの完全なキーボード操作。
- **ARIA ロール** — 適切な `role` / `aria-*` 属性。
- **スクリーンリーダー用テキスト** — アイコンのみのボタンや状態インジケーター向けの `<VisuallyHidden>`。
- **モーションの軽減** — アニメーションは `prefers-reduced-motion` を尊重します。

ボタン／入力／セレクトは MUI v9 のアクセシビリティ基盤を継承しており、標準で WCAG 2.1 AA に準拠しています。

## Ref（React 19） {#refs-react-19}

すべての Prism コンポーネントは、標準の `ref` prop を通じて基盤となる DOM 要素を公開します。React 19 では `ref` が props 経由で直接渡されるため、経由すべき **`forwardRef` ラッパーは存在せず**、利用側の呼び出し箇所でも `React.forwardRef` は不要です。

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

インペラティブハンドル（imperative handle）を公開するコンポーネントは、props インターフェースの `ref?: Ref<HandleType>` フィールドにハンドル型を付与します。呼び出し側の記述方法は同一であり、利用側で `useImperativeHandle` の定型処理を書く必要はありません。

## MUI v9 の slot props {#mui-v9-slot-props}

スロットを持つコンポーネント（`<TextField>`、`<Select>`、`<Autocomplete>` など）について、prism は MUI v9 の `slotProps` API を再エクスポートしています。従来の `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 形式も後方互換性のために引き続き動作しますが、MUI v9 の開発モードでは非推奨の警告が出力されます。利用箇所を編集するタイミングで、`slotProps={{ input: { … } }}` などへ移行してください。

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

同じ移行は Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal/Drawer/Popover（`BackdropProps` → `slotProps.backdrop`）、および Autocomplete（`componentsProps` → `slotProps`）にも適用されます。

## コンポーネントのインポート {#per-component-subpaths}

以下のコントロールにはコンポーネントバレルを使用してください。マップやリサーチエディターなどの大きな機能向けの専用エントリーポイントは、[パッケージインデックス](../../reference/api-index.mdx) に一覧表示されています。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## その他のエクスポート {#also-exported}

これらは `@omnitron-dev/prism/components` からエクスポートされているものの、このページに項目がなかったものです。架空の使用例ではなく実際のシグネチャとともに掲載しています（不足していたのは存在自体の記載です）。

### リストとレイアウト {#lists-and-layout}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | `@tanstack/react-virtual` ベースのウィンドウ化リストです。マウント時に各行の高さを計測するため、**可変長の高さを扱うことができ**、行が展開してもスクロールが崩れません。`getKey` は安定している必要があります（並び替え後も維持される値）。ダイアログ内など親要素の高さが制限されていない場合は `maxHeight` を設定してください |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 各直接の子要素をグリッドセルでラップします |
| `ContentRoot` | styled `div` | コンテンツレンダラーが描画先とするタイポグラフィ用コンテナです |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | オプションのコンパクトレールを備えた[ドキュメントナビゲーション](#doclayout)です |

### コンテンツ {#content}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | コンテンツページで使用される Markdown レンダラーです |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | ピッカーのデータセットを読み込まずに、セットから 1 つの絵文字を表示します |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` で使用される国旗アイコンです |
| `ImageWithDefault` | `(props: ImageProps)` | ソースの読み込みに失敗した際にアイコンへフォールバックする `<Image>` です |

### フィードバックとオーバーレイ {#feedback-and-overlays}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | ページの端ではなくフロー内に配置するアラートです。フォームエラーについては[フォーム](./forms.md)の方針を参照してください |
| `SimpleSnackbar` | `{ … }` | プロバイダーなしで使用できるスナックバーです（上位に `<PrismProvider>` がないサーフェス向け） |
| `CustomPopover` | `{ … }` | `usePopover()` が対象とするポップオーバーです |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 超過数の表示付きで重ねて表示するアバターグループです |

### チャート {#charts}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | チャートとは独立して使用できる凡例行です |
| `ChartLoading` | `{ sx, className, type }` | チャート形状のスケルトンローダーです |

### ナビゲーションの内部構成要素 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal`、および `NavSectionMini` がナビゲーション API であり、前述のとおりです。これらを構成するパーツ（`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`）もエクスポートされており、4 つのプリセットでカバーできないナビゲーション形状をプロジェクト側で構築できるようになっています。これらを使用するのはそのような場合に限ってください。アクセシビリティの振る舞いはプリセット側に組み込まれています。

### その他のドキュメント {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker`、および `MapCoverageLayer` については専用のページ（[マップ](./maps.md)）があります。`Field.*` 入力コンポーネントについては[フォーム](./forms.md)を参照してください。

## 研究ドキュメント {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

`@omnitron-dev/prism/components/research` は、ソースを保持する Markdown → 型付きドキュメント → React の経路を追加します。`@omnitron-dev/prism/components/research/styles.css` を 1 回インポートしてください。GFM、安定した Unicode 見出しアンカー、アドモニション、タブ、KaTeX、および厳格な Mermaid ダイアグラムをサポートしています。`parseResearchMarkdown(source, documentId)` はドキュメントツリー、見出しアウトライン、および診断情報を返します。ノード属性はソース位置を保持します。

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

数式には `$...$` / `$$...$$`、ダイアグラムには `mermaid` フェンス、登録済みウィジェットには `{"type":"quantity","version":1,"props":{"value":3}}` を含む `prism` フェンスを使用します。`:::note`、`:::warning`、およびネストされた `:::tab{label="..."}` を持つ `:::tabs` ではディレクティブ構文を使用します。カスタムウィジェットは、明示的なバージョン付き prop バリデーションを備えた通常のホスト所有の React コンポーネントです。ソースは JavaScript のインポート、コンポーネントの登録、またはアクセス権の付与を行うことはできません。レジストリはプロセス全体の状態ではなく、各ドキュメントに属します。`TipTapRenderer` は `nodeRenderers` と `inheritRegisteredNodes` も公開しており、既存のグローバル登録はデフォルトで引き続きサポートされますが、`ResearchDocument` は継承を無効にします。

生の HTML および未サポートの構文は、ソース診断情報付きで不活性のまま維持されます。未サポートのダイアグラムエンジンはソースをそのまま保持し、Pintora が Mermaid として解釈されることはありません。TeX は信頼モード（trust）を無効化し、展開およびサイズの制限付きで実行されます。Mermaid ソースからレンダラー設定を変更することはできません。レンダリングされた SVG はサニタイズされ、分離された SVG 画像として表示されるため、ドキュメント側で制御される CSS をページに挿入することなくレイアウトスタイルが保持されます。アクティブ要素およびリンクは削除され、ブラウザの画像境界によってスクリプト実行と外部リソースが遮断されます。テーマ変更は直列化されます。ダイアグラムは本来の幅まで中央揃えで表示され、狭い画面では水平スクロールが発生する前に 75% まで縮小されます。カスタムレンダラーでは、`@omnitron-dev/prism/components/doc-layout` の `diagramMediaStyle(viewBox, fit)` および `useDiagramFontRevision(fontFamily)` を再利用できます。明示的な `{#id}` 見出しアンカーや名前空間付きフラグメントリンクを使用するコンテンツをレンダリングする場合は、`sourceProfile="docusaurus"` を渡してください。信頼できないメッセージやプライベートメッセージのレンダリングでは、`@omnitron-dev/prism/components/content-renderer` の `Markdown` が `embeddedMedia="text"` をサポートしており、通常のリンクをクリック可能なまま画像の説明文を表示できます。ソース、AST、ブロック、エッジの上限は受け入れられる入力サイズを制限するものであり、**実行時間を制限するものではありません**。Mermaid はブラウザのメインスレッド上で実行されます。ホスト所有のウィジェットは、ホストのアクセシビリティ、リソース、ネットワーク、および権限ポリシーに独自に従う必要があります。このレンダラーは表示機能を提供するものであり、証明検証やドメイン固有の証明セマンティクスを提供するものではありません。不変のリビジョン識別子、ダイジェスト検証、認可、および公開はホスト側が所有します。不明なブロックや失敗したブロックは、検証成功を装うのではなく、元のソースをそのまま保持します。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

Tiptap/ProseMirror を使用し、`ResearchDocument` と同じ Markdown、数式、ダイアグラム、およびウィジェットの契約に基づくブロック指向の科学ドキュメントエディターです。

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

`initialSource` は意図的に初期値専用となっており、キー入力ごとに制御される文字列（controlled string）ではありません。別のエディションを読み込む場合や、競合を明示的に調整する場合は、React の `key` を置き換えてください。`onChange` は同期的な不変の `ResearchSnapshot`（`format`、`blocks`、`getSource()`）を受け取るため、保存操作でデバウンスされた更新を待つ必要はありません。内部の ProseMirror JSON ではなく、返された Markdown を永続化してください。リビジョン、認可、保存リクエスト、競合、および共同編集はホスト側が所有します。

| プロパティ | 用途 |
| ---- | ------- |
| `initialSource` | 初期 Markdown です。変更されていないブロックについては元のソースが保持されます。 |
| `onChange` | トランザクションスナップショットです。アプリケーション全体の再レンダリングを避けるため、最新のスナップショットは ref に保持してください。 |
| `ref` | `getSnapshot()` および `focus()` を提供します。 |
| `readOnly` | コントロールと編集可能領域の両方をロックします。 |
| `maxSourceLength` | UTF-16 コード単位でのソース長上限です。研究パーサーのグローバル上限によって制約されます。 |
| `labels`, `previewLabels` | エディターコントロールおよび共有の科学プレビューラベルです。 |
| `widgets` | 明示的でスコープ付きの `ResearchWidgets` レジストリです。 |
| `insertions` | ホストが提供する追加の `{ id, label, source, keywords? }` ブロックレシピです。 |
| `blockControls` | コンテキストブロックガターを 1 つ表示します（デフォルトは `true`）。非表示時でもキーボードコマンドは引き続き利用可能です。 |
| `className`, `sx` | テーマ互換の表示カスタマイズです。 |

空の段落で `/` を入力すると挿入パレットが開きます。見出し、リスト、タスクリスト、コード、インライン数式、および通常の GFM テーブルは編集可能な構造を持ちます。ブロック数式、ダイアグラム、登録済みウィジェット、および未サポートの構文は、科学プレビューとソースダイアログを備えたアトミックブロックとしてソースを保持します。コンテキストガターは、ホバーまたは選択されたブロックに対して挿入機能とブロックメニューを提供します。グリップをドラッグして並べ替えるか、タッチデバイスではメニューを使用してください。ポインターを使わずに現在のブロックを移動するには、Ctrl/Command + Alt + Up/Down を使用します。これら 3 つの操作経路はすべて ID ベースの ProseMirror トランザクションを共有し、古い ID を拒否し、移動した段落内のカーソル位置を保持します。各離散ブロック操作は独立したアンドゥステップとなり、前後の文字入力とは分離されます。`blockMenu` および `dragBlock` のラベルはローカライズ可能です。ドキュメントに対してマウントされるガターは 1 つだけであり、科学コンテンツが 2 つ目の編集可能な DOM ツリーにコピーされることはありません。ドキュメント全体およびブロックソースの編集は明示的な操作です。`readOnly` に切り替えると、開いている編集ダイアログが閉じられ、トランザクションコマンドがロックされます。未サポートのテーブル結合（span）や予算超過の操作は、暗黙的に平坦化または切り捨てられるのではなく拒否されます。

変更されていないブロックでは、元の改行コードと構文が保持されます。編集されたサポート対象ブロックは Markdown エスケープ付きでシリアライズされます。ただし、これはあらゆる編集後にバイト単位で完全に一致することを保証するものでは**ありません**。HTML クリップボード転送により、通常の Markdown が正規化される場合があります。数式アトム、不透明な科学ソース、およびサポートされている書式は保持されます。参照形式のリンク、整列指定付きテーブル、および不明な構文は、破壊的な近似変換を行わずソースブロックのまま維持されます。セッションブロック ID は安定した公開 ID や引用 ID ではないため、不変のエディション識別子とソースロケーターはアプリケーション側のモデルで管理してください。

科学プレビューはビューポート付近で有効化されます。トランザクションごとに親ドキュメントが React で再レンダリングされることはなく、変更されていないブロックのシリアライズ結果は不変の ProseMirror ノードごとにキャッシュされます。それでも、シリアライズと構造検証にはドキュメントサイズに比例するコストがかかり、React ノードビューにもコストが伴います。ブラウザの入力レイテンシはパースやシリアライズとは切り離して計測してください。定数時間での編集や任意のドキュメントサイズに対する保証はありません。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

型付きの知識関係を扱うための設定可能な React Flow サーフェスです。データモデルは React Flow のノード座標から独立しています。リレーションは、順序付けられた名前付きの入出力オカレンスを持つファーストクラスのノードであり、無関係なペアごとのエッジへと平坦化されることはありません。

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

このコンポーネントはリレーションの妥当性を保証しません。それが引用、仮説、導出、あるいはその他のどの関係を表すかはホスト側が決定します。異なるロールで重複して参加する要素は保持され、循環（サイクル）も許容されます。入力バリデーションでは重複する ID やダングリング参照が拒否されます。エンティティ ID とリレーション ID は独立した名前空間を持ちます。

| プロパティ | 用途 |
| ---- | ------- |
| `data` | エンティティとリレーションを含む `KnowledgeGraphData` です。 |
| `visibleBudget` | 表示可能なエンティティおよびリレーションノードの最大数です。デフォルトは 300 です。 |
| `labels` | ローカライズされたコントロール、操作説明、および診断メッセージです。 |
| `onSelect` | 選択解除を含む、エンティティまたはリレーションの選択コールバックです。 |
| `layout` | `KnowledgeProjection` に対してホストが指定する座標です。 |
| `onLayoutChange` | ドラッグ後の視覚的な座標です。意味的なグラフの変更ではありません。 |
| `renderDetails` | 選択されたオブジェクト用のホスト側インスペクターです。 |
| `height` | マップの高さです。デフォルトは 560px です。 |
| `edgeLabelGap` | 計測されたロールラベルとノード間の最小キャンバス空間ギャップです。デフォルトは 8 です。 |
| `edgeLabelMaxWidth` | 折り返し前の最大ラベル幅（キャンバス単位）です。デフォルトは 240 です。 |
| `className`, `sx` | スタイリングおよびテーマ統合です。 |

検索可能なインデックスとマップは選択状態を共有します。展開コントロールを開くとアクセシブルなフルスクリーンワークスペースが開き、そのダイアログは選択状態とレイアウトを保持したまま、表示されているグラフタイトル（`aria-labelledby`）からアクセシブルな名前を取得します。Escape キーまたは折りたたみ操作でダイアログを閉じると、キーボードフォーカスが展開ボタンに戻ります（`labels.title`、`labels.expand`、および `labels.collapse` でこれらのコントロールをローカライズできます）。キーボード操作可能なインデックスコントロールとリストビューにより、空間ナビゲーションの代替手段が提供されます。有界近傍（bounded neighbourhood）では、すべての端点と揃ったリレーションのみが受け入れられます。省略されたリレーションは UI 上で明示的に報告されます。大規模なグラフはユーザーが近傍を選択するためのインデックスから開始されるため、そのビューにエッジが表示されていないことは関係が存在しないことを意味しません。認可されたデータのみを渡してください。この表示バジェットはアクセス制御やストレージ制限ではなく、サーバー側ページネーションの代替でもありません。デフォルトのグリッドは決定論的な初期レイアウトであり、因果順序を表すものではありません。座標を指定する場合は、`entityNodeId` と `relationNodeId` を使用してください。

ロールラベルは単一の計測済み配置レイヤーを共有します。重複する参加者を含め、順序付けられたすべてのオカレンスは完全なテキストと ID を保持します。Prism はレンダリングされたラベルボックスを計測し、長いロールを折り返し、他のラベルやノードと重ならない位置にボックスを配置します。位置をずらしたラベルには、自身のパスの中点へ向かう点線の引き出し線（リーダー）が表示されます。配置は計測されたジオメトリに対して決定論的であり、大域的に最小のレイアウトであることを主張したり、位置によって意味的な優先度を符号化したりするものではありません。

コンポーネントは、パス、テキスト、フォント、またはノード寸法が変更されると配置を再計算します。パンおよびズームは同じワールドジオメトリを変換します。フィットコントロールにはノード境界外のラベルも含まれ、その後の編集でもユーザーのビューポートが維持されます。受け入れられたすべてのエッジはマウントされたまま維持されるため、ビューポートカリングによってロールが暗黙的に破棄されたり配置が変更されたりすることはありません。ただし、`visibleBudget` による受け入れ可能な接続射影（incidence projection）の上限は引き続き適用されます。ラインを選択すると、そのリレーションと順序付けられた完全なポート一覧を確認できます。検索可能なインデックスは引き続きキーボード操作の代替手段として機能します。

### エンジン選定と適用範囲 {#engine-choices-and-scope}

科学ドキュメントエディターは既存の Tiptap/ProseMirror スタックを拡張しており、互換性のない第 2 のドキュメントモデルを持ち込むことを避けています。BlockNote は ProseMirror 上に既製のブロック体験を提供し、Lexical は別のエディター状態とプラグインシステムを提供し、Slate/Plate、Milkdown、Editor.js、および Quill はそれぞれ異なる統合契約を備えています。このワークロードにおいて、いずれかが自動的に高速になるわけではありません。選択したアプローチでは、Prism のホスト所有の MUI デザイン、Markdown 保持、および科学レンダリングを単一の契約下に統合しています。トランザクションの購読と分離された React レンダリングには、Tiptap の[パフォーマンスガイド](https://tiptap.dev/docs/guides/performance)を参考にしています。

検査可能でインタラクティブなリレーションダイアグラムには React Flow を使用しています。その[パフォーマンスガイド](https://reactflow.dev/learn/advanced-use/performance)に基づき、安定したノードコンポーネント、メモ化された射影（projection）、および有界ビューを実装しています。実規模を計測した上で、集約的な全体概要表示のために Cytoscape や Sigma のような Canvas または WebGL レンダラーを選択することは、ホスト側の選択肢として依然として可能です。現在のコンポーネントは、無制限の 100 万ノード対応キャンバスや意味推論エンジンではありません。どちらのコンポーネントもアプリケーション所有のラベル、データ、ポリシー、および拡張レジストリをサポートしており、特定のドメインバックエンドを必要としません。

Prism の研究エディターは、オープンな Tiptap/ProseMirror コア上に独自に実装されたインターフェースです。有料の Tiptap Notion テンプレートは含まれていません。ブロックの操作スタイルは、ストレージ形式でも証明モデルでもありません。リアルタイムの共同編集、永続的なブロック ID、オフライン下書き、ドメイン固有の意味的コマンド、および証明検証には明示的なホストプロトコルが必要であり、ブロックコントロールによって暗黙的に提供されるものではありません。ブラウザ受け入れテストスイートは、実際のドラッグ操作、キーボード移動、狭いダークレイアウト、アクセシビリティ、および正確なシリアライズ済みソーススナップショットをカバーしています。別途用意された 2000 ブロックのタイピングサンプルでは、beforeinput からアニメーションフレームまでのタイミングを記録していますが、これらはローカルの診断計測値であり、実環境の INP や「最速のエディター」であることを主張するものではありません。

## オプトインのコンポーネントインポート {#opt-in-component-imports}

Console は専用のパッケージエントリポイントを通じてコンポーネントをインポートします。各エントリには公開ビルド内に JavaScript と型宣言の両方が含まれているため、アプリケーションはマップやリッチテキストエディタを読み込むことなく、ナビゲーション、フィードバック、データテーブルを使用できます。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下のコンポーネントグループは個別にインポート可能です。

`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components/alert`、`@omnitron-dev/prism/components/animate`、`@omnitron-dev/prism/components/breadcrumbs`、`@omnitron-dev/prism/components/card`、`@omnitron-dev/prism/components/chart`、`@omnitron-dev/prism/components/command-palette`、`@omnitron-dev/prism/components/confirm-dialog`、`@omnitron-dev/prism/components/empty-content`、`@omnitron-dev/prism/components/error-boundary`、`@omnitron-dev/prism/components/label`、`@omnitron-dev/prism/components/loading-screen`、`@omnitron-dev/prism/components/navigation-progress`、`@omnitron-dev/prism/components/page-content`、`@omnitron-dev/prism/components/popover`、`@omnitron-dev/prism/components/search-input`、`@omnitron-dev/prism/components/scroll-to-top`、`@omnitron-dev/prism/components/skeleton`、`@omnitron-dev/prism/components/snackbar`、`@omnitron-dev/prism/components/stepper`、`@omnitron-dev/prism/components/table`、`@omnitron-dev/prism/components/tabs`。

`PrismProvider` とそのコアフックには `@omnitron-dev/prism/core`、レイアウト構成には `@omnitron-dev/prism/layouts`、ストアには `@omnitron-dev/prism/state`、ガードには `@omnitron-dev/prism/auth` を使用します。マップとエディタは既存の明示的なサブパスを維持しており、それらを必要とするルートでのみ読み込むことができます。ルートバレルとの互換性は維持されていますが、オプトインインポートを利用することで、コンシューマーは依存関係グラフをより厳密に制御できます。

## 関連項目 {#see-also}

- [ブロック](./blocks.md) — コンポーネントから構築されるフルページコンポジット
- [レイアウト](./layouts.md) — シェルコンポーネント
- [フォーム](./forms.md) — `<Field>` とスキーマ駆動フォーム
- [フックカタログ](./hooks-catalog.md) — 25 種類以上の React フック
- [テーマ](./theme.md) — カラー、タイポグラフィ、ダークモード
