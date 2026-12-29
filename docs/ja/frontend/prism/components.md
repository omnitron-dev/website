---
sidebar_position: 2
id: "ja/frontend/prism/components"
slug: "/ja/docs/frontend/prism/components"
title: "コンポーネントカタログ"
description: "Prism におけるウィジェットのコンポーネント別リファレンスです。"
locale: "ja"
canonicalId: "frontend/prism/components"
canonicalSha256: "7872f54437ee52d5"
---

# コンポーネントカタログ {#components-catalog}

タスクを選択してサンプルを試し、**Source code** を開いて TypeScript のコードを確認できます。
このリファレンスは JavaScript を無効にした状態でも閲覧できます。

| タスク | 参照先 |
| --- | --- |
| エラーを説明する、または進行状況を表示する | [ステータスとフィードバック](#status--feedback) |
| 下書きを失わずに再読み込みを提案する | [更新通知](#update-notices) |
| レコードを表示する | [データ表示](#data-display) |
| 画面間を移動する | [ナビゲーション](#navigation) |
| 入力を収集する | [フォーム](#input--form) |
| ページを配置する | [レイアウトユーティリティ](#layout--utility) または [ページレイアウト](./layouts.md) |
| ドキュメントワークスペースを構成する | [ドキュメントレイアウト](#doclayout) または [リサーチワークスペース](./research.md) |

画面全体のセクションには [ブロック](./blocks.md) を使用してください。
コンポーネントを組み込む前に、[インポート](#per-component-subpaths) と [キーボード操作](#accessibility--across-the-catalog) を確認してください。

## ステータスとフィードバック {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

このサンプルは有効な状態から開始します。**Show validation error** を選択すると `FormAlert` を確認できます。表示されるメッセージはこのサンプル固有のものです。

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
| `title` | `ReactNode` | — | 先頭の太字行 |
| `onClose` | `() => void` | — | 閉じるボタンを描画します |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 視覚的な強調度 |
| `icon` | `ReactNode \| false` | (自動導出) | 上書き（非表示にする場合は `false`） |
| `closable` | `boolean` | `false` | 閉じるボタンを表示します |

**`<FormAlert>`** は、**インライン**のフォームエラーを表示するための標準サーフェスです（トースト／スナックバーは一時的なバックグラウンドイベント専用です）。デフォルトは `severity="error"` です。メッセージは **children** として渡してください（`error` prop はありません）。`react-hook-form` と組み合わせて使用します：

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

新しいビルドが到着してもエディタをマウントしたまま維持できます。アプリケーションごとに 1 つのモニターを作成し、ルーターの上位に通知をレンダリングしてください。リーダーはアプリケーション側で実装します。この例では、サーバーが `/build.json` で `{ "version": "…" }` を公開し、HTML には対応する `<meta name="build">` が含まれています。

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

上記のリーダーはビルド ID を比較するだけです。メンテナンスの場合は、保留を明示的に許可または終了する信頼済みステータスエンドポイントを使用してください。ブロッキング応答を有効にする前に、各状態をどのように表示するか決定しておいてください。

| スナップショット | ユーザーに表示される内容 | 変化するタイミング |
| --- | --- | --- |
| `current` | 通知なし | 初回読み取り前のサーバー側の初期スナップショットでもあります。 |
| `scheduled` | 非ブロッキングのお知らせ | オプションの `checkAt`（エポックミリ秒）で再読み取りを要求します。この時刻に到達しても保留は開始されません。 |
| `holding` | 必須の `title` を持つモーダル | 検証済みステータス、または認証済みメンテナンス拒否後の `updates.hold(data)`。 |
| `unconfirmed` | ブロッキング通知が開いたままになる | 保留中に読み取りが失敗したか接続が失われました。`updates.refresh()` を提示してください。 |
| `available` / `load-error` | 指定したアクションを含む非ブロッキング通知 | 異なるビルドまたは Vite プリロードエラー。リソースエラーだけでは更新を証明できません。 |

`useUpdateMonitor` はコンポーネントのライフサイクルに合わせてオブザーバーを開始・解放します。デフォルトのポーリング間隔は通常時 60 秒、ブロック中は 5 秒です。読み取りは 5 秒でタイムアウトします。非表示タブやオフライン時はポーリングを停止し、復帰時に再チェックします。読み取り失敗だけでは保留は解除されません。モーダルの背後でフォームをマウントしたままにしてください。Escape キーや背景クリックでは閉じることができません。モニターがタブをリロードしたりユーザー操作を再試行したりすることはありません。
React や MUI を読み込まずに、初期ブートストラップモジュールやサーバー中立コードでモニターを初期化するには、`@omnitron-dev/prism/update-monitor` から `createUpdateMonitor`（および型 `UpdateMonitor`、`UpdateMonitorOptions`、`UpdateObservation`、`UpdateSnapshot`）をインポートしてください。`useUpdateMonitor` と `UpdateNotice` を UI エントリ内に留めたまま、`@omnitron-dev/prism/components/alert` とまったく同じファクトリーをエクスポートしています。
[Console が失敗したルートを処理する方法](../../omnitron/console.md#publishing-console-updates) も参照してください。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` は `<NotificationCenter>` もエクスポートしています。これは Console や共同リサーチワークスペースで使用される、キーボード操作対応の通知ダイアログです。ダイアログを開いても項目が自動的に既読になることはありません。ホスト側で認可済み・ページネーション済みの `items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` フィルター状態、`onOpenItem`、`onMarkRead`、およびオプションの `onMarkAllRead` コールバックを提供します。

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

一時的なグローバル通知です。`<PrismProvider>` はスナックバーホストを**自動的にマウントしません**。`useSnackbar()` を呼び出す前に、アプリを `<SnackbarProvider>`（`@omnitron-dev/prism/components/snackbar` または `@omnitron-dev/prism` からインポート）でラップしてください：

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

`useSnackbar()` は `success` / `error` / `warning` / `info` / `close` のショートカットも公開しています。`<SnackbarProvider>` で `defaultDuration`、`defaultPosition`、`maxSnackbars`、`sx` を設定できます。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ja" />

`<ConfirmDialog>` は制御コンポーネントです。`open` / `onClose` / `onConfirm` を渡してください（`useConfirmDialog` フックはありません）：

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

`onConfirm` は非同期関数にできます。解決するまでスピナーを表示するには `loading` を渡してください。`<DeleteDialog>` プリセットもエクスポートされています。

根拠資料をスクロールしている間もタイトルと判断ボタンを常に表示しておきたい長時間の運用レビュー向けに、`@omnitron-dev/prism/components/confirm-dialog` は `<ReviewDialog>` もエクスポートしています：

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

レビューを安全に閉じられない間は `onClose` を省略してください。終了後は `useOverlayFocusReturn` によってトリガー要素にフォーカスが戻ります。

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

Prism テーマが統合された標準の MUI ツールチップです。単一の子要素（フラグメントではない）をラップしてください。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="ja" />

ビューポート全体のローディングバーです。主な用途は Suspense のフォールバックです：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

ポータル経由でレンダリングする場合は `portal` を渡し、プログレスインジケーターを上書きする場合は `slots.progress` / `slotProps.progress` を指定してください。
`SplashScreen`（ブランド表示付きフルスクリーン）および `Spinner`（インライン）もエクスポートされています。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="ja" />

データ読み込み中に表示するアニメーション付きプレースホルダーです。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` は MUI の Skeleton（`variant`: `text` / `circular` / `rectangular`）をラップしています。複合プレースホルダーには専用の `<CardSkeleton>` および `<TableSkeleton>` エクスポートを使用してください。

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

`illustration` と `icon` はどちらも `ReactNode` を受け取ります（組み込みの名前付きイラストはありません）。`icon` は円形の色付きラッパー内にレンダリングされ、`illustration` はそのままレンダリングされます。`SearchEmptyContent` と `LoadingEmptyContent` がプリセットバリアントとして用意されています。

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

同期的なレンダリングエラーを捕捉します。非同期エラーやイベントハンドラー内のエラーは捕捉しません（これらはグローバルな window エラーハンドラーを経由します）。`fallback` を省略すると、組み込みのエラー画面（開発モードのスタック詳細付き）が使用されます。

アウトレットの周囲にルート境界を配置し、永続的なエディタはその外側に維持してください。新しい `resetKeys` 値によってエラーが発生した場合、境界はフォールバックを 1 回表示します。その後キーが変更されると、すでに表示されているフォールバックがリセットされます。これにより、同じ更新中に失敗したルートが再試行されるのを防ぎます。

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

リニア（直線）およびサーキュラー（円形）のバリアント、確定的（determinate）および不確定（indeterminate）モードに対応しています。（単一の `<Progress>` エクスポートはないため、具体的なコンポーネントを選択してください。）

`CountdownRing` は期間（duration）ではなく**期限（deadline）**（`Date` または ISO 文字列）に向けてカウントダウンします。そのため、持続時間タイマーでは正しく扱えない再マウントやバックグラウンドタブへの切り替え後も正確に動作します。
`totalMs` は塗りつぶし割合の分母としてのみ使用され、省略するとリングは満タンから開始します。残り時間が `warningThresholdMs` を下回ると `warningColor` に切り替わり、期限を過ぎると `expiredColor` に切り替わります。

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

`StatCard` は `label` と `value`（どちらも必須）に加えて、`change`（方向付きでレンダリングされるパーセンテージ）、`icon`、`color`、`subtitle`、および `loading` を受け取ります。`Omit<CardProps, 'children'>` を継承しているため、`title` も有効な prop（`Card` から継承）ですが、これは統計値ではなく*カードヘッダー*を表します。`title` と `total` を渡したタイルはヘッダーの下に空の統計値をレンダリングするため、誤った組み合わせを指定しても一見しただけでは壊れているように見えません。狭いコンテナーでは、`StatCard` はインラインコンテナーークエリ（`containerType: 'inline-size'`、`icon` が指定されている場合は `containIntrinsicInlineSize: '12rem'`）を使用します。これにより、テキスト列はきれいに折り返され（`minWidth: 0`、`overflowWrap: 'anywhere'`）、ローディングスケルトンは `maxWidth: '100%'` に制限され、装飾用の `icon` ラッパー（`aria-hidden="true"`）は `10rem` 未満で自動的に非表示になります。

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覚的なスタイル |
| `title` | `ReactNode` | — | カードヘッダーのタイトル |
| `subheader` | `ReactNode` | — | カードヘッダーのサブタイトル |
| `headerAction` | `ReactNode` | — | 右上のヘッダースロット |
| `actions` | `ReactNode` | — | フッターのアクション行 |
| `disablePadding` | `boolean` | `false` | コンテンツのパディングを無効化 |

`Card` は MUI の `Card` を継承しているため、MUI の props（`onClick`、`elevation`、`sx` など）がそのまま透過して渡されます。`CardSection` と `StatCard` もエクスポートされています。カードは通常 `<Grid>` 内に配置します — `<Card>` 自体はレイアウトを管理しません。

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
| `src` | `string` | — | 画像 URL。読み込み不可時はイニシャルにフォールバック |
| `name` | `string` | — | イニシャルと `alt` テキストに使用 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | ステータスインジケータードット |
| `badge` | `ReactNode` | — | 角のバッジ（例：カウント表示） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

フォールバックは**決定的（deterministic）**です — 同じ名前からは常に同じ色とイニシャルが生成されるため、写真がない場合でもユーザーを視覚的に識別できます。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ja" />

`<Badge>` は MUI の Badge をラップします（`badgeContent` / `variant="dot"` を使用します）。数値オーバーレイには `<CountBadge>` ヘルパー（`count` / `max` を指定）の方が扱いやすく、`<StatusDot>` は単体のステータスドットをレンダリングします。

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

`max` は表示値の上限を設定し、超えた場合は `+` 接尾辞付き（`99+`）で表示します。`variant="dot"` は数値なしで色付きのドットのみを表示します。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ja" />

低レベルのテーブルコンポーネントです。ほとんどのアプリケーションテーブルでは、フィルタリング、ソート、ページネーション、行アクションを備えた [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) または `<AdminDataTable>`（`components/admin-filters` から再エクスポート）の使用をおすすめします。

`<Table>` は設定駆動（config-driven）であり、`columns` と `data` を渡して使用します（MUI スタイルの `<TableRow>` / `<TableCell>` による合成ではありません）。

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

Prism 0.4.13 以降では、各レコードを識別する列に `rowHeader: true` を設定してください。その列のセルがネイティブの行見出しになるため、スクリーンリーダーが別の列の計測値を読み上げる際にもレコードを識別できるようになります。
このコンポーネントは `selectable`、`sortable`、`paginated`、および `loading` props もサポートしています（`TableProps` を参照してください）。`Table` と `AdminDataTable` はどちらも、ローカライズ可能な `scrollLabel` を持つ境界付きでキーボードフォーカス可能な `TableViewport` を使用します。
ページネーションはスクロール領域の外側に配置され、コンテナー幅に応じて適応します。`maxHeight` によって行の高さが制限されます。スティッキーヘッダーセルには不透明なテーマサーフェスが使用されます。
`onRowClick` を持つ行は、行自体にフォーカスがあるときに Enter キーと Space キーを受け付けます。ネストされたコントロールからのキーボードイベントは元の動作を維持します。

列を読みやすくするには、`TableColumn.minWidth` またはテーブルの `sx` を使用してください。`AdminDataTable` はテーブル全体の `minWidth` と、個別の列に対する `ColumnDef.minWidth` を受け付けます。合成型の MUI テーブルでは、同じビューポートを直接再利用できます。

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

ページネーションは `TableViewport` の外側に配置してください。`TableViewport` はスクロール領域を提供するものであり、行データやソート機能、あるいは 2 つ目のページネーション実装を提供するものではありません。

スクリーンリーダーユーザーと晴眼者の双方が視覚的なマーカーと併せて正確な数値を確認する必要がある共通範囲の数値比較のために、`@omnitron-dev/prism/components/table`（`@omnitron-dev/prism/components` およびルートからも再エクスポート）は `ComparisonScale`（`ComparisonScaleProps` および `ComparisonScaleRow` とともに）をエクスポートしています。

```tsx
import {
  ComparisonScale,
  type ComparisonScaleProps,
  type ComparisonScaleRow,
} from '@omnitron-dev/prism/components/table';

const rows: readonly ComparisonScaleRow[] = [
  { id: 'p50', label: 'Median', value: 42, shape: 'circle' },
  { id: 'p95', label: 'p95', value: 118, shape: 'diamond' },
  { id: 'p99', label: 'p99', value: null, shape: 'triangle' },
];

const scaleProps: ComparisonScaleProps = {
  caption: 'Request latency by percentile',
  min: 0,
  max: 150,
  unit: 'ms',
  rows,
  formatValue: (v) => `${v} ms`,
  missingLabel: 'N/A',
};

<ComparisonScale {...scaleProps} />;
```

`ComparisonScale` は、行見出し、装飾用 SVG ドットプロットトラック（`aria-hidden="true"`）、および `<bdi>` 値を含むネイティブの `<table>` をレンダリングします。各行は 4 種類の異なるマーカー形状（`'circle' | 'square' | 'diamond' | 'triangle'`）のいずれかを使用します。`0` は範囲の先頭にレンダリングされ、`null` はマーカーなしで `missingLabel`（デフォルトは `'—'`）をレンダリングします。また、無効な境界値、重複した ID、未サポートの形状、または範囲外の値は `RangeError` をスローします。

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

`useChart` は、指定したオーバーライド設定を Prism テーマのデフォルト値（色、グリッド線、ツールチップ、フォント）にマージします。テーマの一貫性を保つため、生の ApexCharts オプションを直接渡すのではなく、必ず `useChart` を経由してください。

スタンドアロンの `components/chart` エントリーポイントにより、チャートをアプリケーションのメインコンポーネントバレルから分離できます。プロット用ライブラリは遅延読み込みされます。数値を指定した高さ（height）は読み込み中にプロット領域のスペースを確保し、ラッパーは flex/grid ワークスペース内で縮小できます。ツールチップと凡例は、カスタム CSS 変数プレフィックスを含め、アクティブなテーマを継承します。`prefers-reduced-motion` が有効な場合、呼び出し元がアニメーションを有効にしていてもアニメーションは無効化されます。

運用用の時系列データでは、直線、明示的な単位、およびローカル/UTC 時刻ラベルを使用してください。`ChartSeries` は `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>`、および `Array<{ x: string | number; y: [number, number] | null }>`（`rangeBar` や `rangeArea` の区間用。一方、円グラフ・ドーナツグラフではトップレベルの `number[]` が数値のまま維持されます）を受け付けます。欠損サンプルにはゼロを代入したり長い空白区間を線で結んだりせず、`null`（`y: null`）を使用してください。正確な値が重要な場合は、アクセシブルな名前（`role="img"`、`aria-label`）と表形式の代替表示を提供してください。選択コントロールは画像の外側に配置した通常のキーボード操作可能なボタンにする必要があります。`ChartLegends` は長いラベルを折り返します。

サポートされている `type` の値：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（`column` タイプはありません — 代わりに `bar` を使用してください。）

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

`useLightbox` で開閉状態とインデックス状態を制御し、`getLightboxProps()` を `<Lightbox>`（`slides` 配列を受け取ります）にスプレッドして渡します。`controller` prop はありません。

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

キーボードナビゲーション（矢印キー、Esc）、ズームコントロール、サムネイル、カウンター、およびオプションのダウンロード・共有ボタンを備えています。

### マップポイントピッカー {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="ja" />

ローカルの GeoJSON レイヤー上のポイントを選択したり、地図をパンしたり、選択をクリアしたりできます。この例は、パッケージ化されたマップワーカーと独自のデータを使用して動作します。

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

以下の機能を追加します：`ratio` によるアスペクト比コンテナー（レイアウトシフトなし）、エラー時のフォールバック（`fallbackSrc` URL または `fallback` ReactNode）、デフォルトでの遅延読み込み（`disableLazy` で無効化可能）、およびオプションの読み込み中 `placeholder`（prop 名は `aspectRatio` ではなく `ratio` です）。ソースの更新（`src`、`srcSet`、`sizes`、`crossOrigin`、`referrerPolicy`）を行うと内部のレンダリング世代が進み、基盤となる `<img>` を同期的に再マウントして、置き換えられたリクエストからの古い `onLoad`/`onError` コールバックを無視するため、高速な `A → B → A` 遷移時の古いピクセルのちらつきを防ぎます。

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

各タグは `{ id, name, slug, postCount, … }` という構造になっており、クラウドは `postCount` に比例したサイズでタグを表示します。`variant="list"` を指定すると、代わりにランキング形式のリストとしてレンダリングされます。`onTagClick` は完全なタグオブジェクトを受け取ります。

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

| Prop | 型 | デフォルト | 備考 |
| ---- | -- | ---------- | ---- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | パンくずリストの項目配列 |
| `heading` | `string` | — | パンくずリストの上に表示するページ見出し |
| `activeLast` | `boolean` | `false` | 最後の項目をクリック可能なままにする |
| `backHref` | `string` | — | 見出しの前に戻る矢印を表示する |
| `action` | `ReactNode` | — | 右側のアクションスロット |
| `linkComponent` | `ElementType` | — | クライアントサイドナビゲーション用のルーター `Link` |

パンくずリンクをクライアントサイドで遷移させるには、`linkComponent`（react-router の `Link` など）を渡してください。上位階層の項目には実際の遷移先を指定し、現在のページには `href` を設定しないでください。現在のページは `aria-current="page"` で通知されます。戻るリンク、パンくずリンク、折りたたまれたオーバーフローリンクでは、少なくとも `24 × 24` px のインタラクティブターゲットサイズが確保されます。このサイトには、ハイドレーション前でもアクティブなテーマで両方の階層を読みやすく保つ Prism の補正が含まれています。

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

項目の構造は `{ key, label, icon?, onClick?, danger?, shortcut?, type? }` です。
右クリックメニュー用の `<ContextMenu>` バリアントもエクスポートされています。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ja" />

深いナビゲーション構造を持つサイト向けのマルチカラムドロップダウンです。設定駆動型であり、`data` 配列を渡して使用します（`<MegaMenuColumn>` 子コンポーネントはありません）。`MegaMenu`（自動切り替え）、または明示的な `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` バリアントを使用してください。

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

ナビゲーションハブ向けのコンパクトなカードです。`<NavCard>` は `href` ではなく `to` と `linkComponent` を使用して遷移します。`icon` は `ReactNode` です。`<NavCardGrid>` は固定の `columns` 数ではなく、`minTileWidth` に基づいて自動的に折り返します。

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

サイドバーナビゲーションを構築するコンポーネントです。`<DashboardLayout>` の内部で使用されていますが、単体でも利用できます。

`data` prop（省略可能な `subheader` と `items` 配列を持つセクションの配列）によって駆動されます（アクティブ状態はルーターから自動的に導出されます）。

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

ルート遷移中にページ上部に表示されるローディングバーです。ルーターから現在の `pathname`（および任意で `search`）を渡すと、それらが変更されたときに完了します。

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（デフォルト 100ms）により、高速な遷移時のちらつきを防ぎます。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="ja" />

`<Stepper>` は設定駆動型です。`steps` 配列を渡して使用します（独立した `<Step>` コンポーネントはありません）。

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

デフォルトでは水平方向に表示されます。縦方向のサイドステッパーにする場合は `orientation="vertical"` を渡してください。`StepperActions` と `useStepper` で「次へ」「戻る」「リセット」の連携を行えます。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ja" />

独立した `<Tab>` コンポーネントはありません。`{ value, label, content }` の配列を `tabs` として渡すか、`<TabPanel>` を子要素として組み合わせます。`<Tabs>` は各パネルの `value` / `label` からタブストリップを構築し、アクティブなパネルをレンダリングします。`onChange` には新しい値が直接渡されます。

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

コンポーネントの外部でアクティブな値の状態を管理する必要がある場合は、`useTabs` フックを利用できます。

非制御モードのタブでは、有効な項目が選択されます。すべての項目が無効な場合、アクティブなパネルはありません。読み取り専用のプレビューやハイドレーション待ちのビューでは、選択状態を制御された `value` と `onChange` で保持してください。`disabled` が入力を無効化している間も選択されたコンテンツは読み取り可能なまま維持され、タブを有効化するとその選択状態が引き継がれます。

個別に閉じられるタブにする場合は、各項目に `closable: true` を設定し、`onClose(value)` を渡します。閉じるアイコンはそのタブの一部であり、タブにフォーカスがあるときに **Delete** キーを押すと閉じるリクエストが発行されます。閉じるボタンをクリックしても、非アクティブなタブは選択されません。`closeDisabled` を指定すると、タブの選択は可能なまま閉じる操作のみを一時停止できます。`closeLabel` ではローカライズされたアクセシブル名を指定できます。`TabPanel` の子要素でも同じオプションを使用できます。閉じる操作はあくまでリクエストであり、確認や削除、および制御モードでの選択状態の管理は呼び出し側の責任となります。削除後、フォーカスは次の利用可能なタブへ移動します。最後のタブを閉じた場合は前のタブへ移動します。すべてのタブが削除された場合、呼び出し側は作成コントロールやその他論理的な次のアクションへフォーカスを移す必要があります。デフォルトのタブは閉じられない設定のままです。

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

コンテンツを `<ScrollSpyProvider>` でラップし、追跡対象の各領域を `<ScrollSpySection id="…">` でマークします。そして `useScrollSpy()` フックから表示中のセクション（`activeId`）を読み取って独自のナビゲーションを駆動します。オールインワンの `<ScrollSpy items={…}>` ナビゲーションウィジェットはありません。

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

`activeId` を通じて表示中のセクションを追跡します。ドキュメントページで使用されています。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ja" />

ルートが変更されるたびにウィンドウを先頭までスクロールします。ルーターから現在の `pathname` を渡してください。

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（これはナビゲーション時にスクロール位置をリセットするものであり、フローティングの「トップへ戻る」ボタンではありません。そちらが必要な場合は `useBackToTop` フックを参照してください。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="ja" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

ネイティブスクロールのクロスブラウザ対応スタイリングを提供します。高精度ポインター環境では、つまみ（thumb）は待機時に透明で、コンテナへのホバー時や内部へのキーボードフォーカス時に表示されます。表示・非表示によってスクロールポートのサイズは変化しません。タッチ入力や強制カラーモード（forced-colors mode）では、ネイティブコントロールを見つけやすい状態に保ちます。

`autoHide` のデフォルトは `true` です。つまみを常時表示するには `autoHide={false}` を設定してください。`hideScrollbar` はスクロール機能を維持したままバーを明示的に非表示にします。共有 CSS ベースラインにより、ネストされたオーバーフロー領域にも同じ動作が適用されます。

## 入力とフォーム {#input--form}

### `Field`（名前空間: `Field.Text`、`Field.Select` など） {#field}

<PrismExample example="field" hydrate="visible" locale="ja" />

`Field` は react-hook-form と統合された入力コンポーネントの**名前空間**です。単一のポリモーフィックな `<Field>` 要素ではなく、`<Field.Text>`、`<Field.Select>`、`<Field.Number>` などを使用します。各フィールドは周囲の react-hook-form の `FormProvider` から `name` をキーとして値を読み取ります：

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

各テキストフィールドは MUI の `TextField` の props を継承し、さらに以下をサポートします：

| Prop | 型 | 備考 |
| ---- | ---- | ----- |
| `name` | `string` | react-hook-form のフィールドにマッピングされます（必須） |
| `rules` | `RegisterOptions` | フィールドごとの react-hook-form バリデーションルール |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI の `TextField` から継承 |

フォームを [`<SchemaProvider>`](./forms.md) でラップすると、Zod スキーマのメッセージがフィールドに反映されます（i18n 対応）。`rules` を指定するとフィールド単位で上書きできます。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ja" />

小さなステータス・カテゴリ用チップです（HTML フォームの `<label>` ではありません）。ステータスピルには `color` + `variant` を使用します。`StatusLabel` と `BooleanLabel` はプリセットです：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

独立したエントリポイントは `@omnitron-dev/prism/components/label` です。バリアントは `soft`（デフォルト）、`filled`、`outlined`、および `inverted` です。色付きの `soft` ラベルは、テーマの paper サーフェス単体ではなく、paper サーフェス上に合成された半透明の塗りつぶし背景に対してコントラストを測定します。小さいテキストに対して 4.5:1 以上のコントラストを確保するトーンを選択し、必要に応じて Prism の拡張トーンスケールを使用します。これにより、ダークモードでトーンの役割が反転するプリセットも適切に処理されます。`inverted` ラベルは、比較に白色のサーフェスを使用します。

カラーはテーマの CSS 変数およびカスタムプレフィックスにバインドされたまま維持されます。適切なトーンを持たない素の MUI パレットや、ブラウザでのみ解決可能なブランドカラーの場合は、セマンティックテキスト色にフォールバックします。`sx` で表示を上書きすることも可能ですが、サーフェス色やテキスト色を変更する際は結果のコントラストを確認してください。色だけに頼らず文字による状態表記を併記し、縮小・拡大されるビジュアライゼーション内では読みやすいテキストサイズを維持してください。

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="ja" />

クリアボタン付きのデバウンス対応検索入力です：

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

`debounce > 0` の場合、ユーザーが入力を止めてから指定ミリ秒後に `onChange` が発火します（生の文字列を受け取ります）。呼び出し箇所ごとに `useDebounce` を組み込む手間が省けます。クリアボタンが組み込まれています。`aria-label` はプレースホルダーとは独立して入力欄に名前を付け、`clearTooltip` はクリアボタンの名称を指定します。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ja" />

`<DateRangePicker>` は `useDateRangePicker` フックによって駆動されるダイアログです。フックの戻り値をスプレッドして渡します（日付は Day.js の値です）：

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

`variant` は `'input'`（デフォルト）または `'calendar'` です。ダイアログをローカライズするには `translations` を渡します（ダイアログを初めて開く際にオンデマンドで読み込まれる `@mui/x-date-pickers` バンドル用の `loading`、`loadError`、`retry` も含まれます。読み込み中も Escape キーとキャンセルは有効なままで、適用はフィールドの読み込みと検証が完了するまで待機し、読み込みに失敗した場合はリトライ操作付きの `role="alert"` バナーが表示されます）。`<DateRangeInput>`（Enter または Space キーでダイアログを開き、読み込み中でも外部からの `startDate`/`endDate` の更新を同期する 2 フィールドのインラインフォーム）もエクスポートされています。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ja" />

期間（TTL、タイムアウトなど）を入力するためのコンポーネントです。値は**秒単位**の期間です（`null` = 永続／無期限）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` は `number | null`（秒）を受け取ります。単位の文字列をローカライズするには `labels` を渡します。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ja" />

国旗と検索機能を備えた ISO 3166 国選択ドロップダウンです。**アセットフリー**であり、利用側が `options` リスト（および必要に応じて `getFlagSrc` リゾルバー）を提供します。Prism 自体は国データをバンドルしません：

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

値および変更イベントの値は、小文字の ISO 3166-1 alpha-2 国コードです。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ja" />

TipTap ベースのリッチテキストエディタおよび読み取り専用レンダラーです。`toolbar` prop には**プリセット**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）または明示的な `{ items: [...] }` 設定オブジェクトを指定します（生の配列ではありません）：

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

変更はエディタのトランザクション時に同期的に通知されます。コストの高い永続化やプレビュー処理は、正規の下書き側ではなくホスト側でデバウンスしてください。無効化されたツールバー項目は `disabled` を `ButtonBase` に直接フォワードするため、利用できないコマンドは Tab ナビゲーションでスキップされ、アクティブ化できません。また、`useToolbarState` は `canUndo` と `canRedo` を独立して評価するため、Undo スタックが空であっても Redo が無効になることはありません。

ルートでシンタックスハイライトや編集機能が不要な場合にバンドルサイズを小さく抑えるには、次のようにします：

- `@omnitron-dev/prism/components/editor/plain` から `Editor` をインポートすると、lowlight の文法定義や言語ピッカーをバンドルせずに、同じツールバープリセットと編集可能なプレーンコードブロック（コードブロックの言語属性は保持されます）を利用できます。
- `@omnitron-dev/prism/components/tiptap-renderer` から `TipTapRenderer` と `registerTipTapNode` をインポートすると、エディタ関連の依存関係を取り込まずに読み取り専用の表示を行えます。

保存形式は TipTap の JSON ドキュメントです。編集・表示間で可搬性があり、全文検索のインデックス化が可能で、生の HTML よりも安全です。（レンダラーのエクスポート名は `TipTapRenderer` です。大文字の `T` に注意してください。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ja" />

保存された TipTap ドキュメント、Markdown、または HTML を表示するには専用エントリポイントを使用します。コンテンツにハイライト表示されたコードが含まれる場合は、アプリケーションのエントリでスタイルシートを一度インポートしてください。レンダラーは受け取ったコンテンツに応じてフォーマットを自動選択します。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`、`compact`、`className`、`sx`、`markdownComponents`、および `routerLinkComponent`（内部リンクをクライアント側で遷移させるにはルーター対応の `Link` を渡します）。

シンタックスハイライト用の文法定義なしで Markdown およびサニタイズ済み HTML をレンダリングする場合は、`@omnitron-dev/prism/components/markdown-view` から `MarkdownView`（および `MarkdownProps`）をインポートします。これは `rehypeRaw` → `rehypeSanitize` → カスタム `rehypePlugins` の順に処理を実行し、`rehype-highlight` を省きつつ `embeddedMedia="text"` をサポートします（`content-renderer` 内の `Markdown` は、シンタックスハイライト付きで `MarkdownView` をラップしたものです）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ja" />

`Cmd+K` スタイルのコマンドパレットです。開閉状態は `triggerKey`（デフォルトは `'k'` + プラットフォームのメタキー）を通じて自己管理されるため、`actions` を渡すだけで利用できます：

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

各アクションは `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }` の形式です。タイトルとキーワードによるあいまい検索に対応し、矢印キーと Enter で選択、Esc で閉じます。制御モードで使用する場合は `open` / `onOpenChange` を渡してください。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ja" />

管理テーブルの上部に配置するフィルターツールバーです。`search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` の各フィルタータイプに対応しています。状態は一元管理されており、`filters`（`FilterConfig[]`）を宣言し、単一の `values` オブジェクトを保持して、1 つの `onChange` で更新します：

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

各フィルターは `{ key, type, label, options?, … }` の形式です。このモジュールは管理テーブル向けに `AdminDataTable`、`StatusChip`、`AmountCell` もエクスポートしています（ルートチャンクにフィルターツールバー全体やアイコンのバレルファイルを含めないようにするには、`@omnitron-dev/prism/components/admin-filters/admin-data-table` から `AdminDataTable` 単体を、`@omnitron-dev/prism/components/admin-filters/status-chip` から `StatusChip` 単体をインポートできます）。行選択チェックボックスや選択状況のアナウンスをローカライズするには、`AdminDataTable` に `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）を渡します。（`<AdminFilters>` というエクスポートや組み込みのビュー保存機能はありません。）各コントロールは利用可能な幅の中で折り返されます。`search` フィルターは余白に合わせて伸長し、select や range コントロールはオーバーフローする前に縮小します。ツールバーごとにデバウンス対応の検索フィールドを 1 つ使用してください。

日付範囲は `<key>From` と `<key>To` を格納し、数値範囲は `<key>Min` と `<key>Max` を格納します。日付範囲を更新すると、他のフィルター値を保持したまま、開始と終了の両端が 1 回の `onChange` で出力されます。`date-range` 入力とカレンダーポップオーバーをローカライズするには、`<FilterToolbar>` に `dateRangeTranslations` と `dateRangePickerTranslations` を渡します。`date-range` エントリに個別の `placeholder` を指定すると、共通の日付範囲プレースホルダーが上書きされます。数値の `0` を含め、片側のみ指定された範囲もアクティブとして扱われ、リセット可能です。`onReset` を使用すると、ホスト側で独自のデフォルト値を復元できます。

## レイアウトとユーティリティ {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="ja" />

サイドパネル（左、右、上、下）です：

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

左右のアンカーには `width`、上下のアンカーには `height` を使用します（プリセットの `size` prop はありません）。`variant` prop でバリアントを指定できます：
- `temporary`（デフォルト） — オーバーレイ表示になり、背景クリックで閉じます
- `persistent` — コンテンツを押し出して表示します
- `permanent` — 常に表示されます

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ja" />

縦方向に積み重ねるコンテンツラッパーです（一貫したセクションの `gap` と、オプションの `fill` を備えています）。タイトルやパンくずリストのヘッダーはレンダリング**しません** — `<Breadcrumbs>` と見出しを上に組み合わせて配置するか、レイアウトを使用してください。パンくずリストには（前述の）スタンドアロンの `<Breadcrumbs>` コンポーネントを使用します：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ja" />

ページ一覧には `DocSidebar`、現在のページ内の見出し一覧には `DocSectionNav` を使用します。各ページには安定した ID と、別タブで開けるように `href` を指定してください。現在のページ ID は `activeId` として渡します。トピックをグループ化するだけのチャプターの場合は、`children` を指定し `href` を省略してください。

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

静的な Lumen レイアウトでは、`DocSidebar` が現在のページ用の初期化処理を自動的に登録します。カスタムインデックスでも同じ動作を利用できます。そのルートをスクロール可能な `nav` または `aside` の**内側**に配置し、サーバーとクライアントで安定したタイトルおよび最初の項目 ID を使用してください。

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

Lumen はドキュメントごとに 1 つの初期化処理を収集します。キーボードフォーカス、サイドバー内のフラグメントターゲット、および読者の手動スクロールを尊重します。サーバーフックは、収集用のレンダラーがない場合や無効化されている場合に空のオブジェクトを返します。スクリプトが無効な場合でも、現在のリンクはマークされたまま利用可能です。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ja" />

`<Accordion>` は設定駆動型です — `items` 配列を渡してください（子コンポーネント `<Accordion.Item>` はありません）。デフォルトでは単一展開モードですが、`multiple` を渡すと複数のパネルを同時に開くことができます：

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

項目の形式：`{ id, title, subtitle?, content, icon?, disabled? }`。
便利なラッパーである `<SimpleAccordion>` もエクスポートされています。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ja" />

`animate` モジュールは、アニメーション付きグラデーションボーダーを備えた `Box` である `AnimateBorder` と、framer-motion の機能を遅延ロードするプロバイダーである `MotionLazy` をエクスポートしています（汎用的な `<Animate type="fade-up">` のような入場ラッパーはありません）：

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

SVG をインライン化し、CSS マスク経由で色を適用します（デフォルトでは `currentColor` を使用します — `sx` 経由でテーマトークンなど、任意の CSS カラーを指定できます）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

色ごとにコピーを書き出すことなく、アイコンを着色できます。

### 設定ドロワー — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ja" />

アプリ内設定ドロワー（テーマモード、レイアウト、カラープリセット）です。アプリを `<SettingsProvider>` でラップし、`<SettingsDrawer>` を 1 回マウントして、`useSettingsDrawer` フック経由で開きます — `open` / `onClose` prop を持つ単一の `<Settings>` コンポーネントはありません：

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

状態は Prism 設定ストア（`@omnitron-dev/prism/state` の `useSettingsStore`）によって管理され、localStorage に永続化されます。

### 変更履歴 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ja" />

変更のフィードをレンダリングします（単一の `<Changelog>` コンポーネントはありません — `<ChangelogTimeline>` の子として `<ChangelogEntry>` を組み合わせて構成します）：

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

すべてのインタラクティブコンポーネントは以下を備えています：

- **フォーカス管理** — モーダル・ドロワー内の `useFocusTrap`、閉じた際の `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **キーボードナビゲーション** — メニュー、タブ、ステッパー、コマンドパレット、ライトボックスに完全対応。
- **ARIA ロール** — 適切な `role` / `aria-*` 属性。
- **スクリーンリーダー用テキスト** — アイコンのみのボタンや状態インジケーター向けの `srOnly` スタイルヘルパー、`SkipLink`、および `announceToScreenReader`（`@omnitron-dev/prism/core`）。
- **モーション軽減** — アニメーションは `prefers-reduced-motion` を尊重します。

Button / Input / Select は MUI v9 のアクセシビリティ基盤を継承しており、初期状態で WCAG 2.1 AA に準拠しています。

## Ref（React 19） {#refs-react-19}

すべての Prism コンポーネントは、標準の `ref` prop を通じて基盤となる DOM 要素を公開します。React 19 は props を通じて直接 `ref` をルーティングするため、間を仲介する **`forwardRef` ラッパーは不要**であり、利用側の呼び出し箇所でも `React.forwardRef` は必要ありません。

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

命令型ハンドル（imperative handle）を公開するコンポーネントは、props インターフェースの `ref?: Ref<HandleType>` フィールドを通じてハンドルの型を付与します — 呼び出し側の使い勝手は同じで、利用側で `useImperativeHandle` の定型コードを書く必要はありません。

## MUI v9 の slotProps {#mui-v9-slot-props}

スロットを持つコンポーネント（`<TextField>`、`<Select>`、`<Autocomplete>` など）では、Prism は MUI v9 の `slotProps` API を再エクスポートしています。従来の `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 形式も後方互換性のために引き続き動作しますが、MUI v9 の開発モードでは非推奨警告が出力されます — 利用箇所を変更するタイミングで `slotProps={{ input: { … } }}` などへ移行してください。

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

以下のコントロールにはコンポーネントバレル（component barrel）を使用してください。マップやリサーチエディターなどの大規模な機能向けの専用エントリーポイントについては、[パッケージインデックス](../../reference/api-index.mdx)に記載されています。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## その他のエクスポート {#also-exported}

これらは `@omnitron-dev/prism/components` からエクスポートされていますが、ここには個別のエントリがなかったコンポーネントです。架空の例ではなく実際のシグネチャとともに記載しています — 記載が漏れていただけで、これらは存在します。

### リストとレイアウト {#lists-and-layout}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | `@tanstack/react-virtual` 上に構築されたウィンドウ化リストです。マウント時に行を測定するため**可変高が機能**し、スクロールを壊すことなく行を展開できます。キャッシュされた行測定値がスクロールや無関係な親の再レンダリング後も維持されるよう、`getKey` を安定させ、並び替え時には新しい `items` 配列を渡してください。Dialog 内など親の高さが制限されていない場合は `maxHeight` を設定してください（自動高さのビューポートが表示されたままになるよう、`'strict'` ではなく `contain: 'content'` を適用します）。`onEndReached` は実際のスクロール距離を `loadMoreThreshold` に対して測定し、しきい値到達ごとに 1 回発火します（末尾への追加後も範囲内に留まる場合は再度発火します） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 各直接の子要素をグリッドセルでラップします |
| `ContentRoot` | styled `div` | コンテンツレンダラーが描画先とするタイポグラフィコンテナです |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | オプションのコンパクトレールを備えた[ドキュメントナビゲーション](#doclayout)です |

### コンテンツ {#content}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, … }` | `Markdown`（`content-renderer` 内）はシンタックスハイライトを追加します。`MarkdownView`（`@omnitron-dev/prism/components/markdown-view`）はハイライト文法なしでサニタイズされた Markdown + HTML をレンダリングします |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | ピッカーのデータセットを読み込まずにセットから 1 つの絵文字を表示します（スタンドアロンサブパス `@omnitron-dev/prism/components/emoji`。Twemoji SVG の失敗状態は `native` グリフごとに分離されます） |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` で使用される国旗アイコンです |
| `ImageWithDefault` | `(props: ImageProps)` | ソースの読み込みに失敗したときにアイコンにフォールバックする `<Image>` です |

### フィードバックとオーバーレイ {#feedback-and-overlays}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | ページ端ではなくフロー内に配置するアラートです。フォームエラーについては[フォーム](./forms.md)のポリシーを参照してください |
| `SimpleSnackbar` | `{ … }` | プロバイダーなしのスナックバーです — 上位に `<PrismProvider>` がないサーフェス向けです |
| `CustomPopover` | `{ … }` | `usePopover()` が対象としているポップオーバーです |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | オーバーフロー件数表示付きでアバターを重ねて表示します |

### チャート {#charts}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | チャートとは切り離して使用できる凡例行です |
| `ChartLoading` | `{ sx, className, type }` | チャート形状のスケルトンです |

### ナビゲーションの内部パーツ {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal`、および `NavSectionMini` はナビゲーション API であり、上記で解説しています。これらを構成するパーツ — `Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader` — は、4 つのプリセットでカバーされないナビゲーション形状をプロジェクトで構築できるようにエクスポートされています。それらが必要になった場合にのみ使用してください。プリセット側にはアクセシビリティ動作が組み込まれています。

### その他のドキュメント {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker`、および `MapCoverageLayer` には専用のページがあります：[マップ](./maps.md)。`Field.*` 入力コンポーネントは[フォーム](./forms.md)に記載されています。

## リサーチドキュメント {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

`@omnitron-dev/prism/components/research` は、ソースを保持する Markdown → 型付きドキュメント → React の経路を追加します。`@omnitron-dev/prism/components/research/styles.css` を一度インポートしてください。GFM、安定した Unicode 見出しアンカー、アドモニション、タブ、KaTeX、および厳格な Mermaid ダイアグラムをサポートしています。`parseResearchMarkdown(source, documentId)` はドキュメントツリー、見出しアウトライン、および診断情報を返します。ノード属性にはソース位置が保持されます。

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

数式には `$...$` / `$$...$$`、ダイアグラムには `mermaid` フェンス、登録済みウィジェットには `{"type":"quantity","version":1,"props":{"value":3}}` を含む `prism` フェンスを使用します。`:::note`、`:::warning`、および `:::tab{label="..."}` をネストした `:::tabs` にはディレクティブ構文を使用します。カスタムウィジェットは、明示的なバージョン付きプロパティ検証を備えた通常のホスト所有の React コンポーネントです。ソースから JavaScript をインポートしたり、コンポーネントを登録したり、アクセス権を付与したりすることはできません。レジストリはプロセス全体の状態ではなく、各ドキュメントに属します。`TipTapRenderer` は `nodeRenderers` と `inheritRegisteredNodes` も公開しています。既存のグローバル登録はデフォルトで引き続きサポートされますが、`ResearchDocument` は継承を無効にします。

生の HTML や未サポートの構文は、ソース診断情報とともに不活性なまま保持されます。未サポートのダイアグラムエンジンは元のソースを保持します。Pintora が Mermaid として解釈されることはありません。TeX は trust を無効にし、展開およびサイズ制限を設けて実行されます。Mermaid ソースからレンダラー設定を変更することはできません。レンダリングされた SVG はサニタイズされ、独立した SVG 画像として表示されるため、ドキュメント制御の CSS をページに挿入することなくレイアウトスタイルが保持されます。アクティブ要素やリンクは削除され、ブラウザの画像境界によってスクリプティングと外部リソースが無効化されます。テーマ変更はシリアライズされます。ダイアグラムは本来の幅まで中央揃えで表示され、狭い画面では横スクロールする前に 75% まで縮小されます。カスタムレンダラーは `@omnitron-dev/prism/components/doc-layout` の `diagramMediaStyle(viewBox, fit)` と `useDiagramFontRevision(fontFamily)` を再利用できます。明示的な `{#id}` 見出しアンカー、名前空間付きフラグメントリンク、および Docusaurus スタイルのコールアウト（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、余分なコロンを持つネストされたコールアウト、対応する閉じ記号のないリテラルな開始記号、コード・数式・生の HTML 内のそのままのフェンス、完全な HTML コメントまたは単純なペアの `<div>` の直後にあるコールアウト）を使用するコンテンツをレンダリングする場合は、`sourceProfile="docusaurus"` を渡してください。信頼できないメッセージやプライベートメッセージのレンダリングでは、`@omnitron-dev/prism/components/content-renderer` の `Markdown` と `@omnitron-dev/prism/components/markdown-view` が `embeddedMedia="text"` をサポートしており、通常のリンクをクリック可能に保ったまま画像の説明を表示できます。ソース、AST、ブロック、エッジの上限は受け入れられる入力を制限するものであり、**実行時間を制限するものではありません**。Mermaid はブラウザのメインスレッド上で実行されます。ホスト所有のウィジェットは、ホストのアクセシビリティ、リソース、ネットワーク、および権限ポリシーに独自に従う必要があります。このレンダラーは表示機能を提供するものであり、証明検証やドメイン固有の証明セマンティクスを提供するものではありません。不変のリビジョン ID、ダイジェスト検証、認可、および公開はホストが管理します。未知のブロックや失敗したブロックは、検証に成功したかのように見せかけるのではなく、元のソースを保持します。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

Tiptap/ProseMirror を使用し、`ResearchDocument` と同じ Markdown、数式、ダイアグラム、およびウィジェットのコントラクトに従うブロック指向の科学技術向けエディターです。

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

`initialSource` は意図的に初期値として扱われ、キー入力ごとに制御される文字列ではありません。別の版を読み込む場合や競合を明示的に調整する場合は、React の `key` を置き換えてください。`onChange` は同期的な不変オブジェクトである `ResearchSnapshot`（`format`、`blocks`、`getSource()`）を受け取るため、保存操作でデバウンス更新を待つ必要はありません。内部の ProseMirror JSON ではなく、返された Markdown を永続化してください。リビジョン、認可、保存リクエスト、競合、およびコラボレーションはホストが管理します。

| Prop | 用途 |
| ---- | ------- |
| `initialSource` | 初期 Markdown。変更されていないブロックについては元のソースが保持されます。 |
| `onChange` | トランザクションスナップショット。アプリケーション全体の再レンダリングを避けるため、最新のスナップショットは ref に保持してください。 |
| `ref` | `getSnapshot()` および `focus()`。 |
| `readOnly` | コントロールと編集可能領域の両方をロックします。 |
| `maxSourceLength` | UTF-16 コード単位でのソース長の上限。リサーチパーサーのグローバル上限によって制限されます。 |
| `labels`, `previewLabels` | エディターコントロールおよび共有の科学プレビューラベル。 |
| `widgets` | 明示的でスコープ付きの `ResearchWidgets` レジストリ。 |
| `insertions` | ホストから供給される追加の `{ id, label, source, keywords? }` ブロックレシピ。 |
| `blockControls` | コンテキストに応じた単一のブロックガターを表示します（デフォルトは `true`）。非表示にしてもキーボードコマンドは引き続き利用できます。 |
| `className`, `sx` | テーマ互換の表示カスタマイズ。 |

空の段落で `/` を入力すると、挿入パレットが開きます。見出し、リスト、タスクリスト、コード、インライン数式、および通常の GFM テーブルは編集可能な構造を持ちます。ブロック数式、ダイアグラム、登録済みウィジェット、および未サポートの構文は、科学プレビューとソースダイアログを備えたアトミックブロックとしてソースを保持します。コンテキストガターは、ホバー中または選択中のブロックに対して挿入機能とブロックメニューを提供します。グリップをドラッグして並べ替えることができ、タッチデバイスではメニューを使用できます。Ctrl/Command + Alt + 上下矢印キーで、ポインターを使わずに現在のブロックを移動できます。これら 3 つの操作経路はすべて ID ベースの ProseMirror トランザクションを共有し、古い ID を拒否し、移動した段落内のカーソル位置を保持します。個別のブロック操作はそれぞれ独立したアンドゥステップとなり、前後の文字入力とは分離されます。`blockMenu` と `dragBlock` のラベルはローカライズ可能です。ドキュメント全体に対してマウントされるガターは 1 つだけであり、科学コンテンツが別の編集可能な DOM ツリーに複製されることはありません。ドキュメント全体およびブロックソースの編集は明示的な操作として扱われます。`readOnly` に切り替えると、開いている編集ダイアログが閉じられ、トランザクションコマンドがロックされます。未サポートのテーブル結合や上限を超える操作は、暗黙的に平坦化または切り捨てられるのではなく拒否されます。ProseMirror フィルターがドキュメント、ブロックソース、またはリンク編集のトランザクションを拒否した場合、エディターは `source_rejected` を発生させ、ユーザーの入力をそのまま維持した状態でダイアログを開いたままにします。

変更されていないブロックは、元の改行コードと構文を保持します。編集されたサポート対象ブロックは、Markdown エスケープを伴ってシリアライズされます。ただし、あらゆる編集後にバイト単位での完全な一致を保証するものでは**ありません**。たとえば HTML クリップボード転送により通常の Markdown が正規化される場合があります。数式アトム、不透明な科学ソース、およびサポートされている書式は保持されます。参照形式のリンク、整列されたテーブル、および未知の構文は、破壊的な近似変換を行うのではなくソースブロックのまま維持されます。セッションブロック ID は安定した公開 ID や引用 ID ではないため、不変の版 ID とソースロケーターはアプリケーション側のモデルで保持してください。

科学プレビューはビューポート付近で有効化されます。React はトランザクションごとに親ドキュメントを再レンダリングしません。変更されていないブロックのシリアライズ結果は、不変の ProseMirror ノードごとにキャッシュされます。シリアライズと構造検証には依然としてドキュメントサイズに比例するコストがかかり、React ノードビューにもコストが発生します。ブラウザの入力レイテンシはパースやシリアライズとは分けて計測してください。定数時間での編集や任意のドキュメントサイズに対する保証はありません。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

型付きナレッジリレーション用の設定可能な React Flow サーフェスです。データモデルは React Flow のノード座標から独立しています。リレーションは順序付けられた名前付きの入出力オカレンスを持つファーストクラスノードであり、無関係なペアワイズエッジへと平坦化されることはありません。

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

このコンポーネントはリレーションの妥当性を保証しません。それが引用、仮説、導出、あるいはその他のどのリレーションを表すかはホストが決定します。異なるロールで重複して登場する参加者はそのまま保持され、循環も許可されます。入力検証では、重複した ID と未解決の参照が拒否されます。エンティティ ID とリレーション ID は独立した名前空間を持ちます。

| Prop | 用途 |
| ---- | ------- |
| `data` | エンティティとリレーションを含む `KnowledgeGraphData`。 |
| `visibleBudget` | 表示可能なエンティティノードとリレーションノードの合計上限。デフォルトは 300 です。 |
| `labels` | ローカライズされたコントロール、操作説明、および診断メッセージ。 |
| `onSelect` | エンティティまたはリレーションの選択（選択解除を含む）。 |
| `layout` | `KnowledgeProjection` に対してホストが供給する座標。 |
| `onLayoutChange` | ドラッグ後の視覚的な座標。意味的なグラフ変更ではありません。 |
| `renderDetails` | 選択されたオブジェクト用のホストインスペクター。 |
| `height` | マップの高さ。デフォルトは 560px です。 |
| `edgeLabelGap` | 計測されたロールラベルとノード間の最小キャンバス空間ギャップ。デフォルトは 8 です。 |
| `edgeLabelMaxWidth` | 折り返し前の最大ラベル幅（キャンバス単位）。デフォルトは 240 です。 |
| `className`, `sx` | スタイリングおよびテーマ統合。 |

検索可能なインデックスとマップは選択状態を共有します。展開コントロールはアクセシブルなフルスクリーンワークスペースを開き、そのダイアログは選択状態とレイアウトを維持したまま、表示されているグラフタイトル（`aria-labelledby`）からアクセシブル名を取得します。Escape キーまたは縮小操作でダイアログを閉じ、キーボードフォーカスを展開ボタンに戻します（これらのコントロールは `labels.title`、`labels.expand`、および `labels.collapse` でローカライズします）。キーボード操作可能なインデックスコントロールとリストビューにより、空間ナビゲーションの代替手段が提供されます。制限付き近傍表示では、リレーションはそのすべての端点と揃っている場合にのみ表示対象として受け入れられます。省略されたリレーションは UI 上で明示的に報告されます。大規模なグラフはユーザーが近傍を選択するためのインデックスから開始するため、そのビュー上にエッジが表示されていなくても関係が存在しないことを意味するわけではありません。認可されたデータのみを渡してください。この表示バジェットはアクセス制御、ストレージ制限、またはサーバー側ページネーションの代替ではありません。デフォルトのグリッドは決定論的な初期レイアウトであり、因果順序を示すものではありません。座標を供給する際は `entityNodeId` および `relationNodeId` を使用してください。

ロールラベルは単一の計測済み配置レイヤーを共有します。重複する参加者を含め、すべての順序付きオカレンスはその完全なテキストと ID を保持します。Prism はレンダリングされたラベルボックスを計測し、長いロールを折り返して、他のラベルやノードと重ならないようにボックスを配置します。位置をずらしたラベルには、自身のパス中点へ向かう点線の引き出し線が付きます。この配置は計測されたジオメトリに対して決定論的であり、大域的に最小のレイアウトを主張するものでも、位置によって意味的な優先度を符号化するものでもありません。

このコンポーネントは、パス、テキスト、フォント、またはノード寸法が変更されると配置を再計算します。パンとズームは同じワールドジオメトリを変換します。フィットコントロールはノード境界外のラベルも含めて画面に収め、その後の編集ではユーザーのビューポートが維持されます。受け入れられたすべてのエッジはマウントされたままになるため、ビューポートカリングによってロールが暗黙的に破棄されたり配置が変わったりすることはありません。ただし、`visibleBudget` は引き続き受け入れられる接続射影の数を制限します。ラインを選択すると、そのリレーションと完全な順序付きポート一覧を確認できます。検索可能なインデックスは引き続きキーボードでの代替手段として機能します。フォーカスを維持したままネストされた近傍ナビゲーション（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）を管理するには、`@omnitron-dev/prism/components/knowledge-graph` の `useKnowledgeNavigation` を使用してください。

### エンジンの選択とスコープ {#engine-choices-and-scope}

科学エディタは既存の Tiptap/ProseMirror スタックを拡張しており、互換性のない第 2 のドキュメントモデルを避けています。BlockNote は ProseMirror 上に既製のブロック体験を提供し、Lexical は別のエディタ状態とプラグインシステムを提供し、Slate/Plate、Milkdown、Editor.js、Quill はそれぞれ異なる統合コントラクトを提供します。このワークロードに対して自動的に高速になるものはどれにもありません。採用したアプローチでは、Prism のホストが所有する MUI デザイン、Markdown の保持、および科学表記レンダリングを単一のコントラクトにまとめています。トランザクションの購読と分離された React レンダリングには、Tiptap の[パフォーマンスガイダンス](https://tiptap.dev/docs/guides/performance)を参考にしています。

インスペクト可能なインタラクティブ関係図には React Flow を使用しています。その[パフォーマンスガイダンス](https://reactflow.dev/learn/advanced-use/performance)を参考に、安定したノードコンポーネント、メモ化されたプロジェクション、および範囲制限されたビューを設計しています。実際のスケールを測定した上で、集約的なオーバービュー向けに Cytoscape や Sigma といった Canvas または WebGL レンダラーをホストレベルで選択することも引き続き可能です。現在のコンポーネントは、無制限の 100 万ノードキャンバスやセマンティック推論エンジンではありません。どちらのコンポーネントもアプリケーション側が所有するラベル、データ、ポリシー、および拡張レジストリをサポートしており、特定のドメインバックエンドを必要としません。

Prism リサーチエディタは、オープンな Tiptap/ProseMirror コア上に独自実装されたインターフェースです。有料の Tiptap Notion テンプレートは含まれていません。ブロックの操作スタイルは、ストレージ形式でも証明モデルでもありません。リアルタイムの共同編集、永続的なブロック ID、オフラインドラフト、ドメイン固有のセマンティックコマンド、および証明チェックには明示的なホストプロトコルが必要であり、ブロックコントロールによって暗黙的に提供されるものではありません。ブラウザ受け入れテストスイートは、実際のドラッグ操作、キーボード移動、幅の狭いダークレイアウト、アクセシビリティ、および正確なシリアライズ済みソーススナップショットを網羅しています。別の 2000 ブロック入力サンプルでは、beforeinput からアニメーションフレームまでのタイミングを記録していますが、これらはローカルの診断測定値であり、フィールド上の INP や最速エディタの主張ではありません。

### その他のエクスポートコンポーネント {#additional-exported-components}

| コンポーネント / ヘルパー | エントリーポイント | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 検索可能な絵文字セレクター（約 80 kB gz のデータセット。ルート単位にスコープを限定するためサブパス経由でインポートしてください） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | ピッカーの検索カタログを含まない単一絵文字グリフレンダラー |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | シンタックスハイライト用文法を含まないサニタイズ済み Markdown + HTML レンダラー |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | エディタ依存関係を含まない読み取り専用の構造化 TipTap 表示 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 識別しやすい SVG シェイプを備えたアクセシブルな共有レンジ数値比較テーブル |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | フォーカス保持機能付きのアクセシブルな不透明カーソルページネーションバー（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | サーバー中立の正確な 10 進数・コイン数量フォーマットヘルパー（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | React および MUI に依存しないサーバー中立の更新モニターファクトリー |
| `<Rail>` | `@omnitron-dev/prism/components` | レスポンシブな `itemWidth` とホバー対応スクロール矢印を備えた CSS スクロールスナップ水平アイテムレール |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | `<time>` ツールチップを備え、`later` → `soon` → `urgent` → `overdue` と遷移するロケール対応カウントダウンステータスチップ |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | レイアウトを維持するローディング状態を備えた折りたたみ可能な `tile`/`banner`/`compact` 配置スロット |
| `useAccordion` | `@omnitron-dev/prism/components` | 制御／非制御アコーディオン状態ヘルパー |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令型バウンダリトリガーおよびスタックフレーム解析ヘルパー |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown スポイラープラグインおよび HTML↔Markdown 変換ヘルパー |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | カスタマイズ可能な TipTap ツールバープリミティブおよび拡張機能 |

## オプトインによるコンポーネントインポート {#opt-in-component-imports}

Console は専用のパッケージエントリーポイント経由でコンポーネントをインポートします。各エントリーには公開ビルド内に JavaScript と型宣言の両方が含まれているため、アプリケーションはマップやリッチテキストエディタを読み込むことなく、ナビゲーション、フィードバック、データテーブルを使用できます。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

次のコンポーネントグループは個別にインポート可能です。

`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components/admin-filters/admin-data-table`、`@omnitron-dev/prism/components/admin-filters/status-chip`、`@omnitron-dev/prism/components/alert`、`@omnitron-dev/prism/components/animate`、`@omnitron-dev/prism/components/breadcrumbs`、`@omnitron-dev/prism/components/card`、`@omnitron-dev/prism/components/chart`、`@omnitron-dev/prism/components/command-palette`、`@omnitron-dev/prism/components/confirm-dialog`、`@omnitron-dev/prism/components/content-renderer`、`@omnitron-dev/prism/components/doc-layout`、`@omnitron-dev/prism/components/editor`、`@omnitron-dev/prism/components/editor/plain`、`@omnitron-dev/prism/components/emoji`、`@omnitron-dev/prism/components/emoji-picker`、`@omnitron-dev/prism/components/empty-content`、`@omnitron-dev/prism/components/error-boundary`、`@omnitron-dev/prism/components/knowledge-graph`、`@omnitron-dev/prism/components/label`、`@omnitron-dev/prism/components/loading-screen`、`@omnitron-dev/prism/components/map`、`@omnitron-dev/prism/components/markdown-view`、`@omnitron-dev/prism/components/navigation-progress`、`@omnitron-dev/prism/components/page-content`、`@omnitron-dev/prism/components/popover`、`@omnitron-dev/prism/components/research`、`@omnitron-dev/prism/components/research-editor`、`@omnitron-dev/prism/components/search-input`、`@omnitron-dev/prism/components/scroll-to-top`、`@omnitron-dev/prism/components/skeleton`、`@omnitron-dev/prism/components/snackbar`、`@omnitron-dev/prism/components/stepper`、`@omnitron-dev/prism/components/table`、`@omnitron-dev/prism/components/tabs`、`@omnitron-dev/prism/components/tiptap-renderer`（加えて、`content-renderer`、`knowledge-graph`、`map`、`research`、および `research-editor` 向けの専用 `*/styles.css` スタイルシートサブパスもあります）。

`PrismProvider` とそのコアフックには `@omnitron-dev/prism/core`（`stylis-plugin-rtl` を使用しない固定 LTR アプリの場合は `@omnitron-dev/prism/core/ltr`）を、軽量な MUI v9 プリミティブと `PrismDatePicker` には `@omnitron-dev/prism/ui` を、レイアウト構成には `@omnitron-dev/prism/layouts` を、ストアには `@omnitron-dev/prism/state` を、RPC および認証ガードには `@omnitron-dev/prism/netron` を使用してください。また、クライアント UI 依存関係を避ける場合は、サーバー中立の `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` を使用してください。ルートバレルも引き続き互換性がありますが、オプトインインポートを使用することで利用側は依存関係グラフをより厳密に制御できます。

## 関連項目 {#see-also}

- [ブロック](./blocks.md) — コンポーネントから構築されたフルページコンポジット
- [レイアウト](./layouts.md) — シェルコンポーネント
- [フォーム](./forms.md) — `<Field>` + スキーマ駆動フォーム
- [フックカタログ](./hooks-catalog.md) — 全 55 個の React フック
- [テーマ](./theme.md) — カラー、タイポグラフィ、ダークモード
