---
sidebar_position: 2
id: "ja/frontend/prism/components"
slug: "/ja/docs/frontend/prism/components"
title: "コンポーネントカタログ"
description: "Prism に含まれるウィジェットのコンポーネント別リファレンスです。"
locale: "ja"
canonicalId: "frontend/prism/components"
canonicalSha256: "ad7d30b82411651b"
---

# コンポーネントカタログ {#components-catalog}

タスクを選択し、サンプルを試してから **Source code** を開いて TypeScript を確認してください。
JavaScript が無効な環境でもリファレンスは閲覧できます。

| タスク | 参照先 |
| --- | --- |
| エラーを説明する、または進行状況を表示する | [ステータスとフィードバック](#status--feedback) |
| 下書きを失わずに再読み込みを提案する | [更新通知](#update-notices) |
| レコードを表示する | [データ表示](#data-display) |
| 画面間を移動する | [ナビゲーション](#navigation) |
| 入力を収集する | [フォーム](#input--form) |
| ページを配置する | [レイアウトユーティリティ](#layout--utility) または [ページレイアウト](./layouts.md) |
| ドキュメントワークスペースを組み立てる | [ドキュメントレイアウト](#doclayout) または [リサーチワークスペース](./research.md) |

画面セクション全体には [ブロック](./blocks.md) を使用してください。
コンポーネントを組み込む前に、[インポート](#per-component-subpaths) と [キーボード操作](#accessibility--across-the-catalog) を確認してください。

## ステータスとフィードバック {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

このサンプルは有効な状態で開始します。**Show validation error** を選択して
`FormAlert` を確認できます。表示されるメッセージはこのサンプル固有のものです。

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
| `icon` | `ReactNode \| false` | (自動導出) | 上書き（非表示にする場合は `false`） |
| `closable` | `boolean` | `false` | 閉じるボタンを表示します |

**`<FormAlert>`** は**インライン**のフォームエラー表示における標準コンポーネントです。
toast や snackbar は一時的なバックグラウンドイベント専用です。デフォルトは `severity="error"` で、メッセージは
**children** として渡します（`error` prop はありません）。`react-hook-form` と組み合わせて使用します：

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

新しいビルドが配信されたときもエディターをマウントしたままにします。アプリケーションごとに
1 つのモニターを作成し、ルーターの上位にその通知を描画してください。リーダーはアプリケーション側に属します。
この例では、サーバーが `/build.json` で `{ "version": "…" }` を公開し、
HTML に一致する `<meta name="build">` が含まれています。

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

上記のリーダーはビルド ID を比較するだけです。メンテナンス時は、保留の開始または終了を明示的に許可する
信頼されたステータスエンドポイントを使用してください。ブロッキング応答を有効にする前に、
各状態をどのように表示するか決定してください。

| スナップショット | ユーザーに表示される内容 | 変化するタイミング |
| --- | --- | --- |
| `current` | 通知なし | 初回読み取り前の、初期サーバースナップショットでもあります。 |
| `scheduled` | 非ブロッキングのお知らせ | エポックミリ秒単位のオプション `checkAt` により再読み取りを要求します。到達しても保留は開始されません。 |
| `holding` | 必須の `title` を持つモーダル | 検証済みステータス、または認証されたメンテナンス拒否後の `updates.hold(data)`。 |
| `unconfirmed` | ブロッキング通知が開いたまま維持されます | 保留中に読み取りが失敗したか接続が失われました。`updates.refresh()` を提示してください。 |
| `available` / `load-error` | 指定したアクションを含む非ブロッキング通知 | 異なるビルド、または Vite のプリロードエラー。リソースエラーだけでは更新を証明できません。 |

`useUpdateMonitor` はコンポーネントのライフサイクルに合わせてオブザーバーを開始および解放します。
デフォルトのポーリング間隔は通常時 60 秒、ブロック中は 5 秒です。
読み取りは 5 秒でタイムアウトします。非表示またはオフラインのタブはポーリングを停止し、
復帰時に再チェックします。読み取り失敗だけでは保留を解除できません。モーダルの背後に
フォームをマウントしたままにしてください。Escape キーやバックドロップのクリックでは閉じられません。
モニターがタブを自動的にリロードしたりユーザー操作を再試行したりすることはありません。
[Console が失敗したルートを処理する方法](../../omnitron/console.md#publishing-console-updates) も参照してください。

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

`useSnackbar()` は `success` / `error` / `warning` /
`info` / `close` のショートカットも公開しています。最大スタック数は
プロバイダーレベル（`maxSnackbars`）で設定します。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ja" />

`<ConfirmDialog>` は制御コンポーネントです。`open` /
`onClose` / `onConfirm` を渡して制御します（`useConfirmDialog` フックはありません）：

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

`onConfirm` は非同期にできます。解決するまでスピナーを表示するには `loading` を渡してください。
プリセットの `<DeleteDialog>` もエクスポートされています。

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

Prism テーマと統合された標準的な MUI ツールチップです。
単一の子要素をラップしてください（フラグメントは不可）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="ja" />

ビューポート全体に表示されるローディングバーです。典型的な用途は Suspense のフォールバックです：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

ポータル経由で描画するには `portal` を渡し、プログレスインジケーターを上書きするには
`slots.progress` / `slotProps.progress` を使用してください。
`SplashScreen`（ブランドロゴ付きフルスクリーン）および `Spinner`（インライン）も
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
`circular` / `rectangular`）をラップしています。複合プレースホルダーには、専用の
`<CardSkeleton>` および `<TableSkeleton>` エクスポートを使用してください。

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

`illustration` と `icon` はどちらも `ReactNode` を受け取ります（組み込みの名前付き
イラストはありません）。`icon` は色付きの円形ラッパー内に描画され、`illustration` はそのまま描画されます。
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

同期的なレンダリングエラーを捕捉します。非同期エラーやイベントハンドラーのエラーは捕捉しません（それらは
グローバルの window エラーハンドラーに渡されます）。組み込みのエラー画面（開発モードでは
スタック詳細付き）を使用するには `fallback` を省略してください。

ルートのアウトレットの周囲に境界を配置し、永続的なエディターはその外側に維持してください。
新しい `resetKeys` の値が失敗を引き起こした場合、境界はフォールバックを一度表示します。
その後キーが変更されると、すでに表示されているフォールバックがリセットされます。これにより、同じ更新中に
失敗したルートを再試行し続けるのを防ぎます。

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

リニア（直線）とサーキュラー（円形）のバリアント、および確定（determinate）と不確定（indeterminate）
モードを備えています。（単一の `<Progress>` エクスポートはありません。特定のコンポーネントを
選択してください。）

`CountdownRing` は**期間**ではなく**期限**（`Date` または ISO 文字列）に向けてカウントダウンします。
これにより、継続時間タイマーでは正しく処理できない再マウントやバックグラウンドタブへの切り替え後も正確に動作します。
`totalMs` は塗りつぶし割合を計算するための分母にすぎません。省略するとリングは満杯から開始します。
残り時間が `warningThresholdMs` を下回ると `warningColor` に切り替わり、期限を過ぎると `expiredColor` に切り替わります。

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

`StatCard` は `label` と `value`（どちらも必須）に加えて、`change`（増減方向付きでレンダリングされるパーセンテージ）、`icon`、`color`、`subtitle`、`loading` を受け取ります。`Omit<CardProps, 'children'>` を拡張しているため、`Card` から継承された `title` も有効な prop ですが、これは統計値ではなく*カードヘッダー*を表します。`title` と `total` を指定したタイルは、ヘッダーの下に空の統計値が表示されるため、誤った組み合わせであっても一見して壊れているようには見えません。

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覚的なスタイル |
| `title` | `ReactNode` | — | カードヘッダーのタイトル |
| `subheader` | `ReactNode` | — | カードヘッダーのサブタイトル |
| `headerAction` | `ReactNode` | — | ヘッダー右上のスロット |
| `actions` | `ReactNode` | — | フッターのアクション行 |
| `disablePadding` | `boolean` | `false` | コンテンツのパディングを無効化 |

Card は MUI の `Card` を拡張しているため、MUI の props（`onClick`、`elevation`、`sx` など）はそのまま渡されます。`CardSection` と `StatCard` もエクスポートされています。カードは通常 `<Grid>` 内に配置して使用します。`<Card>` 自体はレイアウトを制御しません。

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
| `src` | `string` | — | 画像 URL。利用できない場合はイニシャルにフォールバック |
| `name` | `string` | — | イニシャルと代替テキストに使用 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | ステータスインジケーターのドット |
| `badge` | `ReactNode` | — | 角のバッジ（例: 件数） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

フォールバックは**決定的（deterministic）**であり、同じ名前からは常に同じ色とイニシャルが生成されるため、写真がない場合でもユーザーを視覚的に識別できます。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ja" />

`<Badge>` は MUI の Badge をラップしています（`badgeContent` / `variant="dot"` を使用します）。件数のオーバーレイ表示には（`count` / `max` を持つ）`<CountBadge>` ヘルパーのほうが扱いやすく、`<StatusDot>` は単独のステータスドットをレンダリングします。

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

`max` は表示値の上限を設定し、`+` 接尾辞を付けます（`99+`）。`variant="dot"` は数値なしのカラー付きドットを表示します。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ja" />

低レベルのテーブルです。ほとんどのアプリケーションテーブルでは、フィルタリング、ソート、ページネーション、行アクションを備えた [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) または `<AdminDataTable>`（`components/admin-filters` から再エクスポート）の使用をおすすめします。

`<Table>` は設定駆動型（config-driven）であり、`columns` と `data` を渡します（`<TableRow>` / `<TableCell>` を組み合わせる MUI スタイルの構成ではありません）。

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

Prism 0.4.13 以降では、各レコードを識別する列に `rowHeader: true` を設定してください。その列のセルがネイティブの行ヘッダーとなり、スクリーンリーダーが別の列の数値を読み上げる際にもレコードを識別できるようになります。
このコンポーネントは `selectable`、`sortable`、`paginated`、`loading` の各 props もサポートしています（`TableProps` を参照）。`Table` と `AdminDataTable` のどちらも、ローカライズ可能な `scrollLabel` を備えた境界付きでキーボードフォーカス可能な `TableViewport` を使用します。ページネーションはスクロール領域の外側に配置されてコンテナ幅に適応し、`maxHeight` で行の表示領域の高さを制限します。スティッキーヘッダーセルには不透明なテーマサーフェスが使用されます。`onRowClick` が設定された行は、行自体にフォーカスがあるときに Enter キーと Space キーを受け付けます。ネストされたコントロールからのキーボードイベントは元の動作を維持します。

列を読みやすい幅に保つには、`TableColumn.minWidth` またはテーブルの `sx` を使用してください。`AdminDataTable` はテーブル全体に `minWidth` を、個々の列に `ColumnDef.minWidth` を受け付けます。独自に構成した MUI テーブルでも、同じビューポートを直接再利用できます。

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

ページネーションは `TableViewport` の外側に配置してください。`TableViewport` が提供するのはスクロール領域であり、行データやソート機能、別のページネーション実装ではありません。

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="ja" />

テーマに対応したデフォルト設定を備えた ApexCharts ラッパーです。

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

`useChart` は指定された上書き設定を Prism テーマのデフォルト値（色、グリッド線、ツールチップ、フォント）にマージします。テーマの一貫性を保つため、生の ApexCharts オプションを直接渡すのではなく、常に `useChart` を経由してください。

独立した `components/chart` エントリポイントにより、アプリケーションのメインコンポーネントバレルからチャートを分離できます。描画ライブラリは遅延ロードされます。数値を指定した高さ（`height`）はロード中もプロット領域のスペースを確保し、ラッパーは flex や grid のワークスペース内で縮小可能です。ツールチップと凡例は、カスタム CSS 変数プレフィックスを含め、アクティブなテーマを継承します。`prefers-reduced-motion` が有効な場合、呼び出し側がアニメーションを有効にしていてもアニメーションは無効になります。

運用上の時系列データには、直線、明示的な単位、およびローカル時刻／UTC 時刻のラベルを使用してください。欠損サンプルは `{ x, y: null }` で表し、ゼロで代替したり長い空白区間を線で結んだりしないでください。正確な値が重要な場合は、アクセシブルな名前（`role="img"`、`aria-label`）と表形式の代替表示を提供してください。選択コントロールは画像の外側に配置し、キーボードで操作可能な通常のボタンにしてください。`ChartLegends` は長いラベルを折り返します。

サポートされている `type` の値は `line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap` です。（`column` タイプはありません。代わりに `bar` を使用してください。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="ja" />

スライドは（`slides` 配列の prop ではなく）**children** として渡します。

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

`useLightbox` で開閉状態とインデックスを管理し、`getLightboxProps()` を（`slides` 配列を受け取る）`<Lightbox>` にスプレッド展開します。`controller` prop はありません。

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

キーボードナビゲーション（矢印キー、Esc）、ズームコントロール、サムネイル、カウンター、およびオプションのダウンロード／共有ボタンを備えています。

### マップポイントピッカー {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="ja" />

ローカルの GeoJSON レイヤー上で地点を選択したり、マップをパンしたり、選択を解除したりできます。この例はパッケージ化されたマップワーカーと独自データを使用して動作します。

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

`ratio` によるアスペクト比コンテナ（レイアウトシフトを防止）、エラー時のフォールバック（`fallbackSrc` URL または `fallback` ReactNode）、デフォルトの遅延読み込み（`disableLazy` で無効化可能）、およびオプションのローディング用 `placeholder` を追加します。（prop 名は `aspectRatio` ではなく `ratio` です。）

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

各タグは `{ id, name, slug, postCount, … }` の形式であり、クラウドは `postCount` に比例してタグのサイズを決定します。`variant="list"` を指定すると、代わりにランキング形式のリストとしてレンダリングされます。`onTagClick` には完全なタグオブジェクトが渡されます。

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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | パンくずのリンク一覧 |
| `heading` | `string` | — | パンくずリストの上に表示されるページ見出し |
| `activeLast` | `boolean` | `false` | 最後の項目もクリック可能にするかどうか |
| `backHref` | `string` | — | 見出しの前に戻る矢印を表示します |
| `action` | `ReactNode` | — | 右側のアクションスロット |
| `linkComponent` | `ElementType` | — | クライアントサイド遷移用のルーターの `Link` |

パンくずリストのリンクをクライアントサイド遷移のままにするには、`linkComponent`（例: react-router の `Link`）を渡してください。上位の項目には実際の遷移先を指定し、現在のページには `href` を指定しないようにします。現在のページは `aria-current="page"` として通知されます。このサイトには、ハイドレーション前でもアクティブなテーマで両方の階層が読みやすく保たれる Prism の補正が含まれています。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ja" />

ドロップダウンメニューです。`<IconButton>` や任意のトリガーと組み合わせて使用します。

`<Menu>` は設定駆動です。`items`（`MenuItemDef[]`）を渡し、`useMenu` フックで開閉状態とアンカー状態を制御します。`<MenuItem>` や `<MenuDivider>` のような子コンポーネントはありません。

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

階層が深いナビゲーションを持つサイト向けのマルチカラムドロップダウンです。設定駆動のため `data` 配列を渡します（`<MegaMenuColumn>` のような子コンポーネントはありません）。自動判定の `MegaMenu`、または明示的な `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` バリアントを使用してください。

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

ナビゲーションハブ向けのコンパクトなカードです。`<NavCard>` は `href` ではなく `to` と `linkComponent` を使って遷移し、`icon` には `ReactNode` を渡します。`<NavCardGrid>` は固定の `columns` 数ではなく `minTileWidth` に基づいて自動的に折り返します。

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

サイドバーナビゲーションビルダーです。`<DashboardLayout>` が内部で使用していますが、単体でも利用できます。

省略可能な `subheader` と `items` 配列を持つセクションの配列である `data` プロパティによって駆動します（アクティブ状態はルーターから自動的に判定されます）。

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

ページ上部に表示されるローディングバーで、ルート遷移中に表示されます。ルーターから現在の `pathname`（および任意で `search`）を渡すと、それらが変化したタイミングで完了状態になります。

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（デフォルトは 100ms）により、高速な遷移時のちらつきを防ぎます。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="ja" />

`<Stepper>` は設定駆動です。`steps` 配列を渡してください（独立した `<Step>` コンポーネントはありません）。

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

デフォルトでは水平方向に配置されます。サイドステッパーにする場合は `orientation="vertical"` を渡してください。`StepperActions` と `useStepper` によって「次へ」「戻る」「リセット」の連携が行えます。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ja" />

独立した `<Tab>` コンポーネントはありません。`{ value, label, content }` の `tabs` 配列を渡すか、子要素として `<TabPanel>` を組み合わせて構成します。`<Tabs>` は各パネルの `value` と `label` からタブ一覧を構築し、アクティブなパネルをレンダリングします。`onChange` には新しい値が直接渡されます。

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

コンポーネントの外部でアクティブな値の状態を管理する必要がある場合は、`useTabs` フックを使用できます。

非制御タブでは、有効な項目が選択されます。すべての項目が無効化されている場合、アクティブなパネルはありません。読み取り専用のプレビューやハイドレーション待ちのビューでは、選択状態を制御された `value` と `onChange` で保持してください。`disabled` が入力を無効化している間も選択中のコンテンツは読み取り可能なままとなり、タブを有効化するとその選択状態が維持されます。

個別に閉じられるタブにするには、各項目に `closable: true` を設定し、`onClose(value)` を指定します。閉じるアイコンはそのタブの一部であり、タブにフォーカスがある状態で **Delete** キーを押すと閉じるリクエストが発生します。閉じるアイコンをクリックしても、非アクティブなタブが選択されることはありません。`closeDisabled` は選択を可能にしたまま閉じる操作のみを一時停止し、`closeLabel` はローカライズされたアクセシブルネームを提供します。`TabPanel` の子要素でも同じオプションが利用できます。閉じる操作はあくまでリクエストであり、確認や削除、および制御モードにおける選択状態の更新は呼び出し側が管理します。削除後は次に利用可能なタブへフォーカスが移動し、最後のタブを閉じた場合は直前のタブへ移動します。すべてのタブが削除された場合、呼び出し側は作成用コントロールなど論理的に次となる操作へフォーカスを移す必要があります。デフォルトでは、タブは閉じられない設定になっています。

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

コンテンツを `<ScrollSpyProvider>` でラップし、追跡対象の各領域に `<ScrollSpySection id="…">` をマークして、`useScrollSpy()` フックから表示中のセクション（`activeId`）を読み取り、独自のナビゲーションを駆動します。一体型の `<ScrollSpy items={…}>` ナビゲーションウィジェットはありません。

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

`activeId` を通じてどのセクションが表示領域にあるかを追跡します。ドキュメントページなどで使用されます。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ja" />

ルートが変更されるたびにウィンドウを先頭までスクロールします。ルーターから現在の `pathname` を渡してください。

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（これはナビゲーション時にスクロール位置をリセットするものであり、画面に浮かぶ「トップへ戻る」ボタンではありません。そちらについては `useBackToTop` フックを参照してください。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="ja" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

ネイティブスクロールのクロスブラウザ対応スタイリングを提供します。高精度ポインターでは、サムは待機時に透明になり、コンテナへのホバーまたは内部へのキーボードフォーカス時に表示されます。表示・非表示によってスクロールポートのサイズは変化しません。タッチ入力および強制カラーモードでは、ネイティブの操作コントロールが見つけやすい状態に保たれます。

`autoHide` のデフォルトは `true` です。サムを常に表示するには `autoHide={false}` を設定してください。`hideScrollbar` を指定すると、スクロール機能を維持したままバーを明示的に非表示にできます。共有の CSS ベースラインにより、ネストされたオーバーフロー領域にも同じ動作が適用されます。

## 入力・フォーム {#input--form}

### `Field`（名前空間: `Field.Text`、`Field.Select` など） {#field}

<PrismExample example="field" hydrate="visible" locale="ja" />

`Field` は react-hook-form と統合された入力コンポーネントの**名前空間**です。単一のポリモーフィックな `<Field>` 要素ではなく、`<Field.Text>`、`<Field.Select>`、`<Field.Number>` などを使用します。各フィールドは、周囲の react-hook-form `FormProvider` から `name` によって値を読み取ります。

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

各テキストフィールドは MUI の `TextField` の props を継承し、さらに以下を追加します。

| Prop | 型 | 備考 |
| ---- | ---- | ----- |
| `name` | `string` | react-hook-form のフィールドにマッピングします（必須） |
| `rules` | `RegisterOptions` | フィールドごとの react-hook-form バリデーションルール |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI `TextField` から継承 |

フォームを [`<SchemaProvider>`](./forms.md) でラップすると、Zod スキーマのメッセージがフィールドに反映されます（i18n 対応）。`rules` を指定すると、フィールドごとに上書きされます。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ja" />

小さなステータス・カテゴリチップです（HTML フォームの `<label>` ではありません）。ステータスピルには `color` + `variant` を使用します。`StatusLabel` と `BooleanLabel` はプリセットです。

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

独立したエントリーポイントは `@omnitron-dev/prism/components/label` です。バリアントは `soft`（デフォルト）、`filled`、`outlined`、`inverted` があります。カラー付きの soft ラベルは、paper 色単体ではなく、テーマの paper サーフェス上に合成された半透明の塗りを基準にコントラストを測定します。必要に応じて Prism の拡張トーン階調を使用し、小さいテキストに対して少なくとも 4.5:1 のコントラスト比を確保するトーンを選択します。これは、ダークモードで反転したトーンロールを持つプリセットにも対応します。inverted ラベルは比較対象として白色のサーフェスを使用します。

カラーはテーマの CSS 変数とカスタムプレフィックスに紐づいたまま維持されます。適切なトーンを持たない通常の MUI パレットや、ブラウザーによってのみ解決できるブランドカラーは、セマンティックテキストにフォールバックします。`sx` で表示を上書きできます。サーフェス色やテキスト色を変更する場合は、結果のコントラスト比を確認してください。色とあわせて文字による状態表記を保ち、拡大縮小される可視化要素内では判読しやすいテキストサイズを使用してください。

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

`debounce > 0` の場合、ユーザーが入力を止めてから指定したミリ秒数後に `onChange` が発火します（生の文字列を受け取ります）。これにより、呼び出し箇所ごとに `useDebouncedValue` を組み込む手間を省けます。クリアボタンは組み込み済みです。`aria-label` はプレースホルダーとは独立して入力に名前を付け、`clearTooltip` はクリアボタンに名前を付けます。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ja" />

`<DateRangePicker>` は `useDateRangePicker` フックによって駆動されるダイアログです。フックの戻り値をスプレッドして渡します（日付は Day.js の値です）。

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

「どれくらいの期間か」（TTL、タイムアウトなど）を入力するためのコンポーネントです。値は**秒単位**の期間です（`null` = 無期限）。

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` は `number | null`（秒）を受け取ります。単位文字列をローカライズするには `labels` を渡します。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ja" />

国旗と検索機能を備えた ISO 3166 国選択ドロップダウンです。**アセットフリー**であり、利用側が `options` リスト（および任意で `getFlagSrc` リゾルバー）を提供します。Prism には国データはバンドルされていません。

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

値と変更イベントは小文字の ISO 3166-1 alpha-2 コードです。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ja" />

TipTap ベースのリッチテキストエディターおよび読み取り専用レンダラーです。`toolbar` prop には**プリセット**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）または明示的な `{ items: [...] }` 設定を指定します（単なる配列ではありません）。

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

変更はエディターのトランザクション時に同期的に配信されます。負荷の高い永続化処理やプレビューは、信頼できる下書き（authoritative draft）側ではなくホスト側でデバウンスしてください。

保存形式は TipTap の JSON ドキュメントです。編集と表示の間でポータブルであり、全文検索用にインデックス化でき、生の HTML よりも安全です（レンダラーのエクスポート名は `TipTapRenderer` で、T が大文字である点に注意してください）。

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ja" />

保存された TipTap ドキュメント、Markdown、または HTML を表示するには専用のエントリーポイントを使用します。コンテンツにハイライトされたコードが含まれる場合は、アプリケーションのエントリーポイントでスタイルシートを一度インポートしてください。レンダラーは受け取ったコンテンツに応じてフォーマットを選択します。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`、`compact`、`className`、`sx`、`markdownComponents`、および `routerLinkComponent`（内部リンクをクライアントサイド遷移に保つ場合はルーター対応の `Link` を渡します）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ja" />

`Cmd+K` スタイルのコマンドパレットです。`triggerKey`（デフォルトは `'k'` + プラットフォームのメタキー）を通じて開閉状態を自己管理するため、`actions` を渡すだけで使用できます。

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

各アクションは `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }` です。タイトルとキーワードによるあいまい検索、矢印キー + Enter による選択、Esc による閉じ操作に対応しています。制御モードにする場合は `open` / `onOpenChange` を渡します。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ja" />

管理テーブル上部に配置するフィルターツールバーです。`search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` の各フィルタータイプを備えています。状態は一元化されており、`filters`（`FilterConfig[]`）を宣言し、単一の `values` オブジェクトを保持して、1 つの `onChange` で更新します。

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

各フィルターは `{ key, type, label, options?, … }` です。このモジュールでは、管理テーブルサーフェス向けの `AdminDataTable`、`StatusChip`、`AmountCell` もエクスポートしています（`<AdminFilters>` のエクスポートや組み込みの「ビューとして保存」機能はありません）。コントロールは利用可能な幅の中で折り返されます。`search` フィルターは余白スペースを埋めるように伸長し、select や range のコントロールはオーバーフローする前に縮小します。ツールバーごとにデバウンスされた search フィールドを 1 つ使用してください。

日付範囲は `<key>From` と `<key>To` を格納し、数値範囲は `<key>Min` と `<key>Max` を格納します。日付範囲を更新すると、他のフィルター値を保持したまま、1 回の `onChange` で両端の値が出力されます。数値のゼロを含む部分的な範囲もアクティブとして扱われ、リセット可能です。`onReset` を使用すると、ホスト側で独自のデフォルト値を復元できます。

## レイアウト・ユーティリティ {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="ja" />

左、右、上、下に配置できるサイドパネルです。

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

左右のアンカーには `width`、上下のアンカーには `height` を使用します（プリセットの `size` prop はありません）。`variant` prop によるバリアントは以下のとおりです。
- `temporary`（デフォルト）— オーバーレイ表示になり、バックドロップのクリックで閉じます
- `persistent` — コンテンツを押し出します
- `permanent` — 常に表示されます

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ja" />

垂直スタックのコンテンツラッパーです（一貫したセクション `gap`、オプションの `fill`）。タイトルやパンくずリストのヘッダーはレンダリング**しません**。上部に `<Breadcrumbs>` と見出しを組み合わせるか、レイアウトを使用してください。パンくずリストには、スタンドアロンの `<Breadcrumbs>` コンポーネント（前述）を使用します。

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ja" />

ページ一覧には `DocSidebar`、現在のページ内の見出し一覧には `DocSectionNav` を使用します。各ページには安定した ID と `href` を付与し、別タブで開けるようにしてください。現在のページ ID は `activeId` として渡します。トピックをグループ化するだけの章には、`children` を指定して `href` を省略します。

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

静的な Lumen レイアウトでは、`DocSidebar` が現在のページ用の初期化処理を自動的に登録します。カスタムインデックスでも同じ動作を利用できます。ルート要素をスクロール可能な `nav` または `aside` の**内側**に配置し、サーバーとクライアントで安定したタイトルおよび先頭アイテム ID を使用してください。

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

`<Accordion>` は設定駆動型です。`items` 配列を渡します（子要素としての `<Accordion.Item>` はありません）。デフォルトでは 1 つだけ開く動作で、複数のパネルを同時に開けるようにするには `multiple` を渡します。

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

アイテムの形状は `{ id, title, subtitle?, content, icon?, disabled? }` です。利便性のためのラッパー `<SimpleAccordion>` もエクスポートされています。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ja" />

`animate` モジュールは、アニメーションするグラデーションボーダーを備えた `Box` である `AnimateBorder` と、framer-motion の機能を遅延読み込みするプロバイダーである `MotionLazy` をエクスポートします（汎用的な `<Animate type="fade-up">` のようなエントランスラッパーはありません）。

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

SVG をインライン化し、CSS マスクを介してカラーを適用します（デフォルトでは `currentColor` を使用し、`sx` 経由でテーマトークンなど任意の CSS カラーを渡せます）。

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

色ごとのコピーを書き出すことなく、アイコンを着色できます。

### 設定ドロワー — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ja" />

アプリ内設定ドロワー（テーマモード、レイアウト、カラープリセット）です。アプリを `<SettingsProvider>` でラップし、`<SettingsDrawer>` を 1 度マウントして、`useSettingsDrawer` フック経由で開きます（`open`/`onClose` props を持つ単一の `<Settings>` コンポーネントはありません）。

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

変更のフィードをレンダリングします（単一の `<Changelog>` コンポーネントはありません。`<ChangelogTimeline>` 内に `<ChangelogEntry>` の子要素を構成します）。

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

## アクセシビリティ — カタログ全体 {#accessibility--across-the-catalog}

すべてのインタラクティブコンポーネントは以下を備えています。

- **フォーカス管理** — モーダルやドロワーでは `useFocusTrap`、閉じた際には `useReturnFocus` を使用します。
- **キーボードナビゲーション** — メニュー、タブ、ステッパー、コマンドパレット、ライトボックスで完全に対応しています。
- **ARIA ロール** — 適切な `role` / `aria-*` 属性を設定します。
- **スクリーンリーダー用テキスト** — アイコンのみのボタンや状態インジケーターには `<VisuallyHidden>` を使用します。
- **モーションの軽減** — アニメーションは `prefers-reduced-motion` を尊重します。

ボタン / 入力 / セレクトは MUI v9 のアクセシビリティ基盤を継承しており、標準で WCAG 2.1 AA に準拠しています。

## Ref（React 19） {#refs-react-19}

すべての Prism コンポーネントは、標準の `ref` prop を通じて基盤となる DOM 要素を公開します。React 19 では `ref` が props を通じて直接渡されるため、**`forwardRef` ラッパー**を介する必要がなく、呼び出し側でも `React.forwardRef` は不要です。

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

命令型ハンドル（imperative handle）を公開するコンポーネントは、props インターフェースの `ref?: Ref<HandleType>` フィールドにハンドル型を付与します。呼び出し側のエルゴノミクスは同一であり、利用側での `useImperativeHandle` の定型コードは不要です。

## MUI v9 の slot props {#mui-v9-slot-props}

スロットを持つコンポーネント（`<TextField>`、`<Select>`、`<Autocomplete>` など）について、Prism は MUI v9 の `slotProps` API を再エクスポートしています。従来の `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` の形式も後方互換性のために引き続き動作しますが、MUI v9 の開発モードでは非推奨の警告が出力されます。利用箇所を変更するタイミングで、`slotProps={{ input: { … } }}` などの形式へ移行してください。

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

以下のコントロールにはコンポーネントバレル（barrel）を使用してください。マップやリサーチエディターなどの大規模な機能向けの専用エントリーポイントについては、[パッケージインデックス](../../reference/api-index.mdx)に記載されています。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## その他のエクスポート {#also-exported}

以下は `@omnitron-dev/prism/components` からエクスポートされているものの、これまで解説がなかったコンポーネントです。架空の使用例ではなく実際のシグネチャとともに記載しています。これらの存在を確認する用途で参照してください。

### リストとレイアウト {#lists-and-layout}

| コンポーネント | シグネチャ | 概要 |
| -------------- | ---------- | ---- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | `@tanstack/react-virtual` 上に構築されたウィンドウ化（仮想スクロール）リストです。マウント時に行のサイズを計測するため、**可変長の高さをサポート**しており、行が展開されてもスクロール位置が崩れません。`getKey` は安定している必要があり、並び替え後も維持されるキーを返します。Dialog 内など、親要素の高さが制限されていない場合は `maxHeight` を指定してください |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 各直接の子要素をグリッドセルでラップします |
| `ContentRoot` | styled `div` | コンテンツレンダラーが描画先として使用するタイポグラフィ用コンテナです |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | オプションのコンパクトレールを備えた[ドキュメントナビゲーション](#doclayout)です |

### コンテンツ {#content}

| コンポーネント | シグネチャ | 概要 |
| -------------- | ---------- | ---- |
| `Markdown` | `{ children, className, … }` | コンテンツページで使用される Markdown レンダラーです |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | ピッカーのデータセットを読み込まずに、セットから 1 つの絵文字を表示します |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` などで使用される国旗アイコンです |
| `ImageWithDefault` | `(props: ImageProps)` | ソースの読み込みに失敗した場合にアイコンへフォールバックする `<Image>` です |

### フィードバックとオーバーレイ {#feedback-and-overlays}

| コンポーネント | シグネチャ | 概要 |
| -------------- | ---------- | ---- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | ページの端ではなくコンテンツの流れの中に配置するアラートです。フォームのエラーについては[フォーム](./forms.md)のポリシーを参照してください |
| `SimpleSnackbar` | `{ … }` | プロバイダー不要のスナックバーです。上位に `<PrismProvider>` が存在しないサーフェス向けです |
| `CustomPopover` | `{ … }` | `usePopover()` と組み合わせて使うために作られたポップオーバーです |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 超過件数表示付きの重なり合うアバターグループです |

### チャート {#charts}

| コンポーネント | シグネチャ | 概要 |
| -------------- | ---------- | ---- |
| `ChartLegends` | `{ … }` | チャートとは切り離して単体でも使用できる凡例行です |
| `ChartLoading` | `{ sx, className, type }` | チャート形状のスケルトンローダーです |

### ナビゲーションの内部パーツ {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal`、および `NavSectionMini` はナビゲーション API であり、上記のセクションで解説されています。これらを構成するパーツである `Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader` もエクスポートされているため、4 つのプリセットでは対応できないナビゲーション形状をプロジェクト側で構築できます。ただし、アクセシビリティに関する挙動はプリセット側に組み込まれているため、これらのパーツはプリセットで対応できない場合にのみ使用してください。

### その他 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker`、`MapCoverageLayer` については専用のページ（[マップ](./maps.md)）があります。`Field.*` 入力コンポーネントについては[フォーム](./forms.md)を参照してください。

## 研究ドキュメント {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

`@omnitron-dev/prism/components/research` は、ソースを保持する Markdown → 型付きドキュメント → React の変換パスを追加します。`@omnitron-dev/prism/components/research/styles.css` を 1 回インポートしてください。GFM、安定した Unicode 見出しアンカー、アドモニション（注釈ブロック）、タブ、KaTeX、および厳格な Mermaid 図をサポートしています。`parseResearchMarkdown(source, documentId)` はドキュメントツリー、見出しアウトライン、診断情報を返します。ノード属性にはソース位置が保持されます。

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

数式には `$...$` / `$$...$$`、図には `mermaid` フェンス、登録済みウィジェットには `{"type":"quantity","version":1,"props":{"value":3}}` を含む `prism` フェンスを使用します。`:::note`、`:::warning`、およびネストされた `:::tab{label="..."}` を持つ `:::tabs` はディレクティブ構文を使用します。カスタムウィジェットは、明示的でバージョン管理されたプロパティ検証を備えた通常のホスト所有 React コンポーネントです。ソースから JavaScript のインポート、コンポーネントの登録、またはアクセス権の付与を行うことはできません。レジストリはプロセス全体の状態ではなく、各ドキュメントに属します。`TipTapRenderer` は `nodeRenderers` と `inheritRegisteredNodes` も公開しています。既存のグローバル登録はデフォルトで引き続きサポートされますが、`ResearchDocument` では継承が無効になっています。

生の HTML およびサポートされていない構文は、ソース診断情報とともに不活性なまま保持されます。サポートされていない図表エンジンはそのソースを保持し、Pintora が Mermaid として解釈されることはありません。TeX は trust を無効にし、展開およびサイズの制限付きで実行されます。Mermaid ソースからレンダラー設定を変更することはできません。レンダリングされた SVG はサニタイズされ、分離された SVG 画像として表示されるため、ドキュメント側で制御された CSS をページに挿入することなくレイアウトスタイルが維持されます。アクティブな要素やリンクは削除され、ブラウザーの画像境界によってスクリプトの実行や外部リソースの読み込みが無効化されます。テーマの変更は直列化されます。ソース・AST・ブロック・エッジ数の制限は受け入れられる入力を制限するものであり、**実行時間を制限するものではありません**。Mermaid はブラウザーのメインスレッド上で実行されます。ホスト所有のウィジェットは、ホストのアクセシビリティ、リソース、ネットワーク、および権限ポリシーを独立して遵守する必要があります。このレンダラーは表示機能を提供するものであり、証明検証や Noesis セマンティクスを提供するものではありません。不変のリビジョン ID、ダイジェスト検証、認可、および公開はホスト側が所有します。未知のブロックや失敗したブロックは、検証成功を装うのではなく、元のソースをそのまま保持します。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

Tiptap/ProseMirror と、`ResearchDocument` と同じ Markdown・数式・図表・ウィジェットのコントラクトを使用したブロック指向の科学ドキュメントエディターです。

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

`initialSource` は意図的に初期値専用となっており、キーストロークごとに制御される文字列ではありません。別の版を読み込む場合や競合を明示的に調整する場合は、React の `key` を置き換えてください。`onChange` は同期的な不変の `ResearchSnapshot`（`format`、`blocks`、`getSource()`）を受け取るため、保存操作がデバウンスされた更新を待つ必要はありません。永続化するのは内部の ProseMirror JSON ではなく、返された Markdown です。リビジョン、認可、保存リクエスト、競合、および共同編集はホスト側が管理します。

| Prop | 用途 |
| ---- | ---- |
| `initialSource` | 初期 Markdown。変更されていないブロックについては元のソースが保持されます。 |
| `onChange` | トランザクションスナップショット。アプリケーション全体の再レンダリングを避けるため、最新のスナップショットを ref に保持してください。 |
| `ref` | `getSnapshot()` および `focus()`。 |
| `readOnly` | コントロールと編集可能サーフェスの両方をロックします。 |
| `maxSourceLength` | UTF-16 コード単位でのソース長の上限。リサーチパーサーのグローバル上限によって制約されます。 |
| `labels`, `previewLabels` | エディターコントロールおよび共通の科学プレビュー用ラベル。 |
| `widgets` | 明示的でスコープ付きの `ResearchWidgets` レジストリ。 |
| `insertions` | ホストから提供される追加の `{ id, label, source, keywords? }` ブロックレシピ。 |
| `blockControls` | コンテキストブロックガターを 1 つ表示します（デフォルトは `true`）。非表示の場合でもキーボードコマンドは引き続き利用可能です。 |
| `className`, `sx` | テーマと互換性のある表示のカスタマイズ。 |

空の段落で `/` を入力すると挿入パレットが開きます。見出し、リスト、タスクリスト、コード、インライン数式、および標準の GFM テーブルは編集可能な構造を持ちます。ブロック数式、図表、登録済みウィジェット、およびサポートされていない構文は、科学プレビューとソースダイアログを備えたアトミックブロックとしてソースを保持します。コンテキストガターでは、ホバーまたは選択中のブロックに対して挿入機能とブロックメニューが提供されます。グリップをドラッグして並べ替えることができ、タッチデバイスではメニューを使用できます。Ctrl/Command + Alt + Up/Down を押すと、ポインターを使わずに現在のブロックを移動できます。これら 3 つの操作パスはいずれも ID ベースの ProseMirror トランザクションを共有し、古い ID を拒否し、移動した段落内のカーソル位置を保持します。各独立したブロック操作は、前後のタイピングとは切り離された独立の元に戻す（undo）ステップになります。`blockMenu` および `dragBlock` ラベルはローカライズ可能です。ドキュメントに対してマウントされるガターは 1 つだけであり、科学コンテンツが 2 つ目の編集可能な DOM ツリーにコピーされることはありません。ドキュメント全体およびブロックソースの編集は明示的な操作として扱われます。`readOnly` に切り替えると、開いている編集ダイアログが閉じられ、トランザクションコマンドがロックされます。サポートされていないテーブルの結合（span）や予算上限を超える操作は、暗黙的に平坦化や切り捨てが行われるのではなく、拒否されます。

編集されていないブロックは元の改行コードと構文を保持します。編集されたサポート対象ブロックは Markdown エスケープ付きでシリアライズされます。ただし、これはすべての編集後にバイト単位で完全に同一であることを保証するものでは**ありません**。HTML クリップボード転送によって通常の Markdown が正規化される場合があります。数式アトム、不透明な科学ソース、およびサポートされている書式は保持されます。参照形式のリンク、整列されたテーブル、および未知の構文は、破壊的に近似変換されるのではなく、ソースブロックのまま維持されます。セッションブロック ID は安定した公開 ID や引用 ID ではないため、不変の版 ID とソースロケーターはアプリケーション側のモデルで保持してください。

科学プレビューはビューポートの近くでアクティブ化されます。React はトランザクションごとに親ドキュメントを再レンダリングせず、変更されていないブロックのシリアライズ結果は不変の ProseMirror ノードごとにキャッシュされます。それでも、シリアライズと構造検証にはドキュメントサイズに比例したコストがかかり、React ノードビューにも一定のコストが発生します。ブラウザーの入力レイテンシはパースやシリアライズとは切り離して計測してください。定数時間での編集や任意のドキュメントサイズに対する保証はありません。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

型付きナレッジリレーション用の構成可能な React Flow サーフェスです。データモデルは React Flow のノード座標から独立しています。リレーションは順序付けられた名前付きの入出力オカレンスを持つファーストクラスのノードであり、関連性のないペアごとのエッジに平坦化されることはありません。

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

このコンポーネントはリレーションの妥当性を保証するものではありません。それが引用、仮説、導出、またはその他の関係を表すかはホスト側が決定します。異なるロールで重複して登場する参加エンティティも保持され、循環（サイクル）も許可されます。入力検証では重複 ID とダングリング参照が拒否されます。エンティティ ID とリレーション ID は独立した名前空間を持ちます。

| Prop | 用途 |
| ---- | ---- |
| `data` | エンティティとリレーションを含む `KnowledgeGraphData`。 |
| `visibleBudget` | 表示可能なエンティティ＋リレーションノードの最大数。デフォルトは 300。 |
| `labels` | ローカライズされたコントロール、説明、および診断情報。 |
| `onSelect` | クリア操作を含む、エンティティまたはリレーションの選択。 |
| `layout` | `KnowledgeProjection` 用にホストから提供される座標。 |
| `onLayoutChange` | ドラッグ後の視覚的な座標。セマンティックグラフの変更ではありません。 |
| `renderDetails` | 選択されたオブジェクト用のホストインスペクター。 |
| `height` | マップの高さ。デフォルトは 560px。 |
| `edgeLabelGap` | 計測されたロールラベルとノード間の最小キャンバス空間ギャップ。デフォルトは 8。 |
| `edgeLabelMaxWidth` | 折り返し前の最大ラベル幅（キャンバス単位）。デフォルトは 240。 |
| `className`, `sx` | スタイリングおよびテーマ統合。 |

検索可能なインデックスとマップは選択状態を共有します。展開コントロールは選択状態とレイアウトを保持したままアクセシブルなフルスクリーンワークスペースを開き、Escape キーで閉じることができます。キーボードで操作可能なインデックスコントロールとリストビューにより、空間ナビゲーションの代替手段が提供されます。境界付き近傍（bounded neighbourhood）では、すべての端点と揃っている場合にのみリレーションが受け入れられ、省略されたリレーションは UI 上で明示的に報告されます。大規模なグラフはインデックス表示から始まり、そこからユーザーが近傍を選択します。そのビュー上にエッジが表示されていなくても、関係が存在しないことを意味するわけではありません。認可されたデータのみを渡してください。この表示予算（presentation budget）はアクセス制御、ストレージ制限、またはサーバーサイドページネーションの代替ではありません。デフォルトのグリッドは決定論的な初期レイアウトであり、因果順序を表すものではありません。座標を指定する場合は `entityNodeId` と `relationNodeId` を使用してください。

ロールラベルは 1 つの計測済み配置レイヤーを共有します。重複して登場する参加エンティティを含め、順序付けられたすべてのオカレンスが完全なテキストと ID を保持します。Prism はレンダリングされたラベルボックスのサイズを計測し、長いロール名を折り返して、他のラベルやノードと重ならない位置にボックスを配置します。位置をずらされたラベルには、自身のパスの中点へ向かう点線の引き出し線が表示されます。この配置は計測されたジオメトリに対して決定論的であり、大域的に最小のレイアウトを保証したり、位置によって意味的な優先度を符号化したりするものではありません。

パス、テキスト、フォント、またはノードの寸法が変更されると、コンポーネントは配置を再計算します。パンとズームは同一のワールドジオメトリを変換します。フィットコントロールはノード境界外のラベルも含めて表示範囲に収め、その後の編集操作でもユーザーのビューポートが維持されます。受け入れられたすべてのエッジはマウントされたままになるため、ビューポートカリングによってロールが暗黙的に破棄されたり配置が変わったりすることはありません。ただし、`visibleBudget` によって受け入れられる接続射影（incidence projection）の数は引き続き制限されます。ラインを選択するとそのリレーションと順序付けられた完全なポートリストを確認でき、検索可能なインデックスは引き続きキーボード操作の代替手段として機能します。

### エンジンの選択とスコープ {#engine-choices-and-scope}

科学ドキュメントエディターは既存の Tiptap/ProseMirror スタックを拡張しており、互換性のない第 2 のドキュメントモデルを導入することを避けています。BlockNote は ProseMirror ベースの既製ブロック体験を提供し、Lexical は別のエディター状態およびプラグインシステムを提供し、Slate/Plate、Milkdown、Editor.js、Quill はそれぞれ異なる統合コントラクトを備えていますが、このワークロードに対して自動的に高速になるものは一つもありません。選択されたアプローチでは、Prism のホスト所有の MUI デザイン、Markdown 保持機能、および科学レンダリングを単一のコントラクトの下に統合しています。トランザクションの購読と分離された React レンダリングには、Tiptap の[パフォーマンスガイダンス](https://tiptap.dev/docs/guides/performance)を参考にしています。

インスペクト可能でインタラクティブなリレーション図には React Flow を使用しています。安定したノードコンポーネント、メモ化された射影、および境界付きビューの設計には、React Flow の[パフォーマンスガイダンス](https://reactflow.dev/learn/advanced-use/performance)を参考にしています。実際の規模を計測した上で、集約的な全体像を表示する目的で Cytoscape や Sigma などの Canvas / WebGL レンダラーをホストレベルで選択する余地は残されています。現在のコンポーネントは、無制限の 100 万ノード対応キャンバスや意味推論エンジンではありません。両コンポーネントともアプリケーション所有のラベル、データ、ポリシー、および拡張レジストリをサポートしており、特定のドメインバックエンドを必要としません。

Prism リサーチエディターは、オープンな Tiptap/ProseMirror コア上に独自実装されたインターフェースであり、有料の Tiptap Notion テンプレートは含まれていません。ブロック単位のインタラクション形式は、ストレージフォーマットや証明モデルではありません。リアルタイム共同編集、永続的なブロック ID、オフラインドラフト、Noesis セマンティックコマンド、および証明検証には明示的なホストプロトコルが必要であり、ブロックコントロールによって暗黙的に提供されるものではありません。ブラウザー受け入れテストスイートでは、実際のドラッグ操作、キーボード移動、狭幅のダークレイアウト、アクセシビリティ、および正確なシリアライズ済みソーススナップショットを網羅しています。別途用意された 2000 ブロックのタイピングサンプルでは beforeinput からアニメーションフレームまでのタイミングを記録していますが、これらはローカルでの診断用計測値であり、実環境での INP や「最速のエディター」であることを主張するものではありません。

## オプトインによるコンポーネントのインポート {#opt-in-component-imports}

Console は専用のパッケージエントリーポイントを通じてコンポーネントをインポートします。公開ビルドでは各エントリーに JavaScript と型宣言の両方が含まれているため、アプリケーションはマップやリッチテキストエディターを読み込むことなく、ナビゲーション、フィードバック、データテーブルを使用できます。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下のコンポーネントグループは個別にインポート可能です。

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

`PrismProvider` とコアフックには `@omnitron-dev/prism/core` を、レイアウト構成には `@omnitron-dev/prism/layouts` を、ストアには `@omnitron-dev/prism/state` を、ガードには `@omnitron-dev/prism/auth` をそれぞれ使用してください。マップとエディターは既存の明示的なサブパスを維持しており、それらを必要とするルートでのみ読み込むことができます。ルートバレルとの互換性は引き続き維持されていますが、オプトインインポートを使用することで、コンシューマーは依存関係グラフをより厳密に制御できます。

## 関連項目 {#see-also}

- [ブロック](./blocks.md) — コンポーネントから構築されたフルページコンポジット
- [レイアウト](./layouts.md) — シェルコンポーネント
- [フォーム](./forms.md) — `<Field>` とスキーマ駆動フォーム
- [フックカタログ](./hooks-catalog.md) — 25 種類以上の React フック
- [テーマ](./theme.md) — カラー、タイポグラフィ、ダークモード
