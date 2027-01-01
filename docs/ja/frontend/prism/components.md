---
sidebar_position: 2
id: "ja/frontend/prism/components"
slug: "/ja/docs/frontend/prism/components"
title: "コンポーネントカタログ"
description: "Prism ウィジェットのコンポーネント別リファレンスです。"
locale: "ja"
canonicalId: "frontend/prism/components"
canonicalSha256: "1ef8e0e6ee99cab7"
---

# コンポーネントカタログ {#components-catalog}

タスクを選択し、サンプルを試して **Source code** を開くと TypeScript を確認できます。
JavaScript が無効な場合でも、このリファレンスは引き続き閲覧できます。

| タスク | 参照先 |
| --- | --- |
| エラーを説明する、または進行状況を表示する | [ステータスとフィードバック](#status--feedback) |
| 下書きを失わずに再読み込みを案内する | [更新通知](#update-notices) |
| レコードを表示する | [データ表示](#data-display) |
| 画面間を移動する | [ナビゲーション](#navigation) |
| 入力を収集する | [フォーム](#input--form) |
| ページを配置する | [レイアウトユーティリティ](#layout--utility) または [ページレイアウト](./layouts.md) |
| ドキュメントワークスペースを組み立てる | [ドキュメントレイアウト](#doclayout) または [リサーチワークスペース](./research.md) |

画面セクション全体を構築するには [ブロック](./blocks.md) を使用してください。
コンポーネントを組み込む前に、[インポート](#per-component-subpaths) と [キーボード操作](#accessibility--across-the-catalog) を確認してください。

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
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | アイコンと色を切り替えます |
| `title` | `ReactNode` | — | 太字の先頭行 |
| `onClose` | `() => void` | — | 閉じるボタンを表示します |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 視覚的な強弱 |
| `icon` | `ReactNode \| false` | (自動導出) | 上書き（非表示にする場合は `false`） |
| `closable` | `boolean` | `false` | 閉じるボタンを表示します |

**`<FormAlert>`** は **インライン** のフォームエラーを表示するための標準的なサーフェスです。
toast や snackbar は一時的なバックグラウンドイベント専用です。
デフォルトは `severity="error"` で、メッセージは **children** として渡します
（`error` prop はありません）。`react-hook-form` と組み合わせて次のように使用します。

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

新しいビルドが配信されたときもエディタをマウントしたまま維持してください。アプリケーションごとにモニターを 1 つ作成し、
ルーターの上位に通知をレンダリングします。リーダーはアプリケーション側で用意します。
この例では、サーバーが `/build.json` に `{ "version": "…" }` を公開し、
HTML には対応する `<meta name="build">` が含まれています。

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

上記のリーダーはビルド ID を比較するだけです。メンテナンス対応には、
保留を明示的に許可または終了する信頼できるステータスエンドポイントを使用してください。
ブロッキング応答を有効にする前に、各状態をどのように表示するかを決めておきます。

| スナップショット | ユーザーに表示される内容 | 状態が変わる条件 |
| --- | --- | --- |
| `current` | 通知なし | 初回読み取り前の初期サーバースナップショットも同様です。 |
| `scheduled` | ノンブロッキングのお知らせ | 任意指定の `checkAt`（エポックミリ秒）により再読み取りを要求します。その時刻に達しても保留は開始されません。 |
| `holding` | 必須の `title` を持つモーダル | 検証済みのステータス、または認証済みメンテナンス拒否後の `updates.hold(data)` によるものです。 |
| `unconfirmed` | ブロッキング通知が開いたままになる | 保留中に読み取りが失敗したか接続が失われました。`updates.refresh()` を提供してください。 |
| `available` / `load-error` | 提供したアクション付きのノンブロッキング通知 | 異なるビルドまたは Vite のプリロードエラーです。リソースエラー単体では更新を証明できません。 |

`useUpdateMonitor` はコンポーネントのライフサイクルに合わせてオブザーバーを開始および解放します。
デフォルトのポーリング間隔は通常時が 60 秒、ブロック中が 5 秒です。
読み取りは 5 秒でタイムアウトします。非表示またはオフラインのタブはポーリングを停止し、
復帰時に再確認します。読み取り失敗だけでは保留は解除されません。
モーダルの背後にフォームをマウントしたままにしてください。Escape キーや背景クリックでは
閉じられません。モニターがタブを再読み込みしたり、ユーザー操作を再試行したりすることはありません。
React や MUI を読み込まずに初期ブートストラップモジュールやサーバー中立なコードでモニターを初期化するには、
`@omnitron-dev/prism/update-monitor` から `createUpdateMonitor`（およびその型
`UpdateMonitor`、`UpdateMonitorOptions`、`UpdateObservation`、`UpdateSnapshot`）をインポートしてください。
これは `@omnitron-dev/prism/components/alert` とまったく同じファクトリをエクスポートしつつ、
`useUpdateMonitor` と `UpdateNotice` を UI エントリ内に留めます。
詳しくは [Console が失敗したルートを処理する方法](../../omnitron/console.md#publishing-console-updates) をご覧ください。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` は `<NotificationCenter>` もエクスポートしています。
これは Console や共同リサーチワークスペースで使用される、キーボード操作対応の通知ダイアログです。
ダイアログを開いても項目が自動的に既読になることはありません。ホスト側は認可済みでページネーションされた
`items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` フィルター状態、`onOpenItem`、`onMarkRead`、
および任意の `onMarkAllRead` コールバックを提供します。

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

一時的なグローバル通知です。`<PrismProvider>` はスナックバーのホストを自動的にはマウント**しません**。
`useSnackbar()` を呼び出す前に、アプリを `<SnackbarProvider>`（`@omnitron-dev/prism/components/snackbar`
または `@omnitron-dev/prism` からインポート）でラップしてください。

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

`useSnackbar()` は `success` / `error` / `warning` /
`info` / `close` のショートカットも公開しています。`defaultDuration`、`defaultPosition`、
`maxSnackbars`、`sx` は `<SnackbarProvider>` で設定してください。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ja" />

`<ConfirmDialog>` は制御コンポーネントです。`open` / `onClose` / `onConfirm` を渡してください
（`useConfirmDialog` フックはありません）。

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

`onConfirm` は非同期関数にでき、解決中にスピナーを表示するには `loading` を渡します。
`<DeleteDialog>` プリセットもエクスポートされています。`<ConfirmDialog>` または `<DeleteDialog>` に
`mobileSheet`（デフォルト `false`）を渡すか、`@omnitron-dev/prism/components/confirm-dialog` から
エクスポートされている `mobileDialogSheetSx` ヘルパーをカスタム MUI `<Dialog scroll="paper" sx={mobileDialogSheetSx}>` に
適用すると、デスクトップや `fullScreen`、`scroll="body"` の動作を変えずに `sm` 未満の画面でボトムシート
（最大 `90dvh`、セーフエリアと `env(keyboard-inset-height)` 対応、スクロール可能なコンテンツと折り返し可能なアクション）としてレンダリングできます。

エビデンスをスクロールしている間もタイトルと判断ボタンを常に表示しておきたい長文の運用レビュー向けに、
`@omnitron-dev/prism/components/confirm-dialog` は `<ReviewDialog>` もエクスポートしています。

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

レビューを安全に閉じられない間は `onClose` を省略してください。終了後は `useOverlayFocusReturn` によってトリガーへフォーカスが戻ります。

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

Prism テーマと統合された標準の MUI ツールチップです。単一の子要素（フラグメントではない要素）をラップしてください。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="ja" />

ビューポート全体のローディングバーです。典型的な用途は Suspense のフォールバックです。

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

ポータル経由でレンダリングするには `portal` を渡し、プログレスインジケーターを上書きするには
`slots.progress` / `slotProps.progress` を使用してください。
`SplashScreen`（ブランドロゴ入り全画面）と `Spinner`（インライン）もエクスポートされています。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="ja" />

データの読み込み中に表示するアニメーション付きプレースホルダーです。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` は MUI の Skeleton（`variant`: `text` / `circular` / `rectangular`）をラップします。
複合的なプレースホルダーには、専用の `<CardSkeleton>` および `<TableSkeleton>` エクスポートを使用してください。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="ja" />

空の状態をわかりやすく伝えるカードです。空になる可能性のあるすべてのリストで使用してください。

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
`icon` は円形の色付きラッパー内にレンダリングされ、`illustration` はそのままレンダリングされます。
`SearchEmptyContent` と `LoadingEmptyContent` はプリセットバリアントです。

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="ja" />

`fallback` は単一の `FallbackProps` オブジェクト
（`{ error, errorInfo, parsedStack, resetErrorBoundary }`）を受け取ります。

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

同期的なレンダリングエラーを捕捉します。非同期エラーやイベントハンドラのエラーは捕捉しません
（それらはグローバルの window エラーハンドラで処理されます）。
`fallback` を省略すると、組み込みのエラー画面（開発モードではスタック詳細付き）が使用されます。

アウトレットの周囲にルート境界を配置し、永続的なエディタはその外側に保持してください。
新しい `resetKeys` の値によって失敗が発生した場合、境界はフォールバックを 1 回表示します。
その後キーが変更されると、すでに表示されているフォールバックがリセットされます。
これにより、同じ更新中に失敗したルートが再試行されるのを防ぎます。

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

リニア型とサーキュラー型のバリアントがあり、確定的（determinate）モードと不確定的（indeterminate）モードの両方に対応しています
（単一の `<Progress>` エクスポートはないため、具体的なコンポーネントを選択してください）。

`CountdownRing` は経過時間ではなく **期限**（`Date` または ISO 文字列）に向けてカウントダウンします。
そのため、時間指定タイマーでは正しく動作しない再マウントやバックグラウンドタブの状態にも対応できます。
`totalMs` は塗りつぶし割合の分母としてのみ使用され、省略するとリングは満タンの状態から開始します。
`warningThresholdMs` を下回ると `warningColor` に、期限を過ぎると `expiredColor` に切り替わります。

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

`StatCard` は `label` と `value`（どちらも必須）に加えて、`change`（方向付きで表示されるパーセンテージ）、
`icon`、`color`、`subtitle`、`loading` を受け取ります。これは `Omit<CardProps, 'children'>` を拡張しているため、
`Card` から継承された `title` も有効な prop ですが、これは統計値ではなく *カードヘッダー* を表します。
`title` と `total` を指定したタイルはヘッダーの下に空の統計値がレンダリングされるため、誤った組み合わせでも一見すると壊れているように見えません。
幅の狭いコンテナでは、`StatCard` はインラインコンテナクエリ（`containerType: 'inline-size'`、`icon` が指定された場合は `containIntrinsicInlineSize: '12rem'`）を使用します。
テキスト列は適切に折り返され（`minWidth: 0`、`overflowWrap: 'anywhere'`）、読み込み中のスケルトンは `maxWidth: '100%'` に制限され、
装飾用の `icon` ラッパー（`aria-hidden="true"`）は `10rem` 未満で自動的に非表示になります。

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覚的な強弱 |
| `title` | `ReactNode` | — | カードヘッダーのタイトル |
| `subheader` | `ReactNode` | — | カードヘッダーのサブタイトル |
| `headerAction` | `ReactNode` | — | 右上のヘッダースロット |
| `actions` | `ReactNode` | — | フッターのアクション行 |
| `disablePadding` | `boolean` | `false` | コンテンツのパディングを無効化します |

`Card` は MUI の `Card` を拡張しているため、MUI の props（`onClick`、`elevation`、`sx` など）はそのまま渡されます。
`CardSection` と `StatCard` もエクスポートされています。カードは通常 `<Grid>` 内に配置します（`<Card>` 自体はレイアウトを制御しません）。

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
| `src` | `string` | — | 画像 URL。指定がない場合はイニシャルにフォールバックします |
| `name` | `string` | — | イニシャルと alt テキストに使用されます |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | ステータスインジケーターのドット |
| `badge` | `ReactNode` | — | コーナーバッジ（例: カウント） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

フォールバックは **決定的** であり、同じ名前からは常に同じ色とイニシャルが生成されるため、写真がなくてもユーザーを視覚的に識別できます。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ja" />

`<Badge>` は MUI の Badge をラップします（`badgeContent` / `variant="dot"` を使用してください）。
カウントのオーバーレイには `<CountBadge>` ヘルパー（`count` / `max` を指定）の方が扱いやすく、`<StatusDot>` は独立したステータスドットをレンダリングします。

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

`max` は表示値の上限を設定して `+` 接尾辞を付けます（`99+`）。`variant="dot"` は数字なしの色のドットを表示します。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ja" />

低レベルなテーブルコンポーネントです。ほとんどのアプリケーションのテーブルでは、フィルタリング、ソート、ページネーション、行アクションを備えた [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) または `<AdminDataTable>`（`components/admin-filters` から再エクスポート）の使用をおすすめします。

`<Table>` は設定駆動（config-driven）であり、`columns` と `data` を渡して使用します（`<TableRow>` / `<TableCell>` を組み合わせる MUI スタイルの構成ではありません）。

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

Prism 0.4.13 以降では、各レコードを識別する列に `rowHeader: true` を設定してください。そのセルがネイティブの行ヘッダーとなり、スクリーンリーダーが別の列の計測値を読み上げる際にもレコードを識別できるようになります。
このコンポーネントはさらに `selectable`、`sortable`、`paginated`、`rowGroup`（`{ key, label, header, collapsed? }` — 現在のページ上でグループごとにラベル付き `<tbody>` を 1 つずつレンダリングし、選択不可の `data-group-header` 行は `TableViewport` の矢印キーナビゲーションでスキップされ、ページネーションのカウントからも除外されますが、行コールバック内の元のページインデックスは保持されます）、および `loading` プロパティをサポートしています（`TableProps` を参照）。`Table` と `AdminDataTable` はどちらも、ローカライズ可能な `scrollLabel` を備えた境界付き・キーボードフォーカス可能な `TableViewport` を使用します。ページネーションはスクロール領域の外側に配置され、コンテナ幅に適応します。また、`maxHeight` で行の最大高さを制限できます。スティッキーヘッダーのセルには不透明なテーマサーフェスが使用されます。`onRowClick` を持つ行は、行自体にフォーカスがあるときに Enter キーと Space キーを受け付けます。ネストされたコントロールからのキーボードイベントは元の動作を維持します。

列を読みやすい幅に保つには、`TableColumn.minWidth` またはテーブルの `sx` を使用してください。`AdminDataTable` では、テーブル全体に対して `minWidth`、個別の列に対して `ColumnDef.minWidth` を指定できます。MUI テーブルを組み合わせて構成する場合は、同じビューポートを直接再利用してください。

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

ページネーションは `TableViewport` の外側に配置してください。`TableViewport` が提供するのはスクロール領域のみであり、行データ、ソート、あるいは別のページネーション実装ではありません。

スクリーンリーダー利用者と視覚的な閲覧者の双方に対して、視覚的マーカーと併せて正確な値も提示する必要がある共通範囲の数値比較向けに、`@omnitron-dev/prism/components/table`（`@omnitron-dev/prism/components` およびルートからも再エクスポート）は `ComparisonScale`（`ComparisonScaleProps` および `ComparisonScaleRow` とともに）をエクスポートしています。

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

`ComparisonScale` は、行ヘッダー、装飾用の SVG ドットプロットトラック（`aria-hidden="true"`）、および `<bdi>` 値を含むネイティブの `<table>` をレンダリングします。各行には 4 種類の異なるマーカー形状（`'circle' | 'square' | 'diamond' | 'triangle'`）のいずれかが使用されます。`0` は範囲の先頭にレンダリングされ、`null` はマーカーなしで `missingLabel`（デフォルトは `'—'`）をレンダリングします。また、無効な境界値、重複した ID、サポートされていない形状、または範囲外の値を指定すると `RangeError` がスローされます。

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table`（`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components`、および `@omnitron-dev/prism` からも再エクスポート）は、`TableViewport` 上に構築された、サーバーページネーション・ソート・選択対応の管理用テーブルです。読み取り状態（read-state）を明示的に分離しているため、クエリや認可の変更をまたいで古い行や不完全な合計件数が漏れることはありません。

| 状態 | Props | レンダリング時の動作 |
| --- | --- | --- |
| 初回読み取りまたはスコープ変更 | `loading={true}`（`refreshing` より優先） | テーブルに `aria-busy="true"` を設定し、ビジー状態のテーブルの外側に `role="status"` のラベル（`loadingLabel`、デフォルトは `'Loading data…'`）をレンダリングして、`aria-hidden` のスケルトン行を表示します。また、以前の行、`loadError`、`renderExpanded`、`bulkActions`、および `TablePagination` を非表示にします（不完全な `0–0 of 0` 合計表示を抑制します）。 |
| 同一の認可済みページのリフレッシュ中 | 確定済み `data` を伴う `refreshing={true}`（`loading={false}`） | `aria-busy="true"` を設定し、テーブルの外側で `refreshingLabel`（デフォルトは `'Refreshing data…'`）をアナウンスします。現在の行と範囲を読み取り専用で表示したまま維持し、ソート、選択、`TableViewport` のキーボードナビゲーション、およびページネーションを無効化します。さらに、`bulkActions` と部分的な `loadError` を非表示にし、`<tbody>` に `inert` を設定して、セルまたは展開行内の **React ポータル** からのポインター、クリック、変更、送信、およびキーボードによるアクティベーションをブロックします（フォーカス移動と解除のために `Tab` と `Escape` は有効なままにします）。 |
| 使用可能な行がない状態でのリフレッシュ | `data={[]}` を伴う `refreshing={true}` | `refreshingLabel` のステータスと `aria-hidden` のスケルトンのみをレンダリングし、`emptyMessage`、`loadError`、ページネーション、および `Previous page` を非表示にします。 |
| 確定済みの空クエリ | `data={[]}`、`total={0}`、`!loading && !refreshing`、`loadError` なし | `<EmptyIcon />` と `emptyMessage`（`role="status"`）をレンダリングし、ページネーション範囲は表示せず、ソートヘッダーは非インタラクティブなプレーン表示になります。 |
| 空の後続ページ | `data={[]}`、`total > 0`、`!loading && !refreshing`、`loadError` なし | `paginationLabels.emptyPage`（デフォルトは `'No rows on this page'`）をアナウンスし、`page > 0` の場合は誤解を招く範囲表示なしでフォーカス可能な `Previous page` ボタン（`paginationLabels.previousPage`）をレンダリングします。 |
| 読み取り失敗 | 空でない `loadError`、`!loading && !refreshing` | `data={[]}` の場合: `loadErrorLabels.empty`（`'Could not load this data'`）とエラー詳細を表示し、`emptyMessage` とページネーションを非表示にして、`page > 0` の場合は `Previous page` を有効のままにします。`data.length > 0` の場合: 既存の行の上部に警告バナー（`loadErrorLabels.partial`、`'Some of this data could not be loaded'`）をレンダリングします。 |

`AdminDataTable` は以前のページの内部キャッシュを保持しません。`refreshing` を有効にするのは、認証済みユーザー、権限、ワークスペース、フィルター、ソート、およびページがすべて変更されていない場合に**限って**ください。これらのいずれかが変更された場合は、以前の `data`、`total`、`selectedKeys`、開いている行メニュー、および `loadError` をクリアし、`loading={true}` を設定して、上書きされた古いリクエストからの遅延レスポンスを破棄してください。

```tsx
import { useState } from 'react';
import {
  AdminDataTable,
  type ColumnDef,
} from '@omnitron-dev/prism/components/admin-filters/admin-data-table';

interface OrderRow {
  id: string;
  number: string;
  status: string;
}

const columns: ColumnDef<OrderRow>[] = [
  { key: 'number', header: 'Order', sortable: true, render: (row) => row.number },
  { key: 'status', header: 'Status', render: (row) => row.status },
];

export function OrdersTable({
  rows,
  total,
  page,
  isScopeChange,
  isSameQueryRefresh,
  loadError,
  onPageChange,
}: {
  rows: OrderRow[];
  total: number;
  page: number;
  isScopeChange: boolean;
  isSameQueryRefresh: boolean;
  loadError: string | null;
  onPageChange: (nextPage: number) => void;
}) {
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());

  const handlePageChange = (nextPage: number) => {
    setSelectedKeys(new Set());
    onPageChange(nextPage);
  };

  return (
    <AdminDataTable<OrderRow>
      columns={columns}
      data={rows}
      total={total}
      page={page}
      pageSize={25}
      onPageChange={handlePageChange}
      rowKey={(row) => row.id}
      loading={isScopeChange}
      refreshing={isSameQueryRefresh}
      loadingLabel="Loading orders…"
      refreshingLabel="Refreshing orders…"
      emptyMessage="No orders found"
      loadError={loadError}
      loadErrorLabels={{
        empty: 'Could not load orders',
        partial: 'Some orders could not be loaded',
      }}
      paginationLabels={{
        emptyPage: 'No orders on this page',
        previousPage: 'Previous page',
      }}
      selectable
      selectedKeys={selectedKeys}
      onSelectionChange={setSelectedKeys}
    />
  );
}
```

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

`useChart` は、指定したオーバーライドを Prism テーマのデフォルト値（色、グリッド線、ツールチップ、フォント）にマージします。テーマの一貫性を保つため、生の ApexCharts オプションを直接渡すのではなく、必ず `useChart` を経由してください。

独立した `components/chart` エントリポイントにより、チャートをアプリケーションのメインコンポーネントバレルから分離できます。描画ライブラリは遅延読み込みされます。数値で高さを指定すると読み込み中にプロットの領域が確保され、ラッパーは flex/grid ワークスペース内で縮小可能です。ツールチップと凡例は、カスタム CSS 変数プレフィックスを含め、アクティブなテーマを継承します。`prefers-reduced-motion` が有効な場合、呼び出し元がアニメーションを有効にしていてもアニメーションは無効化されます。

運用上の時系列データには、直線、明示的な単位、およびローカル時刻 / UTC 時刻ラベルを使用してください。`ChartSeries` は `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>`、および `Array<{ x: string | number; y: [number, number] | null }>`（`rangeBar` および `rangeArea` の区間用。なお、トップレベルの `number[]` は円グラフ / ドーナツグラフ用の数値配列として維持されます）を受け取ります。欠損サンプルにはゼロを代入したり長い空白区間を線で結んだりせず、`null`（`y: null`）を使用してください。正確な値が重要な場合は、アクセシブルな名前（`role="img"`、`aria-label`）と表形式の代替手段を提供してください。選択コントロールは、画像の外側に配置された通常のキーボード操作可能なボタンにする必要があります。`ChartLegends` は長いラベルを折り返して表示します。

サポートされている `type` 値: `line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（`column` タイプはありません — 代わりに `bar` を使用してください。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="ja" />

スライドは（`slides` 配列プロパティではなく）**children** として渡します。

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

`useLightbox` で開閉状態とインデックスを管理し、`getLightboxProps()` を `<Lightbox>`（`slides` 配列を受け取ります）にスプレッドして渡します。`controller` プロパティはありません。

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

ローカルの GeoJSON レイヤー上でポイントを選択したり、マップをパンしたり、選択を解除したりできます。このサンプルはパッケージ化されたマップワーカーと独自データを使用して動作します。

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

追加機能として、`ratio` によるアスペクト比固定コンテナ（レイアウトシフト防止）、エラー時のフォールバック（`fallbackSrc` URL または `fallback` ReactNode）、`overlay`（`ReactNode | ((loaded: boolean) => ReactNode)`。`fallback` 表示時や `src`/`srcSet` が空の場合でもレンダリングされます）、デフォルトでの遅延読み込み（`disableLazy` で無効化可能）、およびオプションの読み込み中 `placeholder` を備えています（プロパティ名は `aspectRatio` ではなく `ratio` です）。ソース関連プロパティ（`src`、`srcSet`、`sizes`、`crossOrigin`、`referrerPolicy`）が更新されると、内部のレンダー世代が進み、配下の `<img>` を同期的に再マウントして上書きされたリクエストからの古い `onLoad`/`onError` コールバックを無視するため、高速な `A → B → A` 遷移時に古いピクセルが一瞬表示される現象を防ぎます。

インタラクティブなアバターやバナーのアップロード / 変更用サーフェスには、`@omnitron-dev/prism/components/image` から（`Image` および `ImageWithDefault` とともに）`<ImageAction>` をインポートしてください。

```tsx
import { ImageAction } from '@omnitron-dev/prism/components/image';

<ImageAction
  variant="avatar" // 'avatar' | 'banner'
  src={user.avatarUrl}
  alt={user.name}
  label="Change avatar"
  onClick={openAvatarPicker}
/>
```

`ImageAction` は、中央に配置された `CameraIcon` を備えた単一のアクセシブルな `ButtonBase` で `<Image>` をラップします（`dimEmpty`、`open`、`dragging`、`disabled`、`fallback`、`aria-controls`/`aria-describedby`/`aria-haspopup` に対応）。削除アクションを設ける場合は、内部にインタラクティブ要素をネストせず、兄弟ボタンとして配置してください。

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

各タグは `{ id, name, slug, postCount, … }` の形式で、タグクラウドは `postCount` に比例してタグのサイズを調整します。`variant="list"` を指定すると、代わりにランキング形式のリストとしてレンダリングされます。`onTagClick` はタグオブジェクト全体を受け取ります。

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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | パンくずの経路 |
| `heading` | `string` | — | パンくずの上に表示するページ見出し |
| `activeLast` | `boolean` | `false` | 最後のパンくずをクリック可能なままにする |
| `backHref` | `string` | — | 見出しの前に戻る矢印を表示する |
| `action` | `ReactNode` | — | 右側のアクションスロット |
| `linkComponent` | `ElementType` | — | クライアントサイドナビゲーション用のルーター `Link` |

パンくずリンクをクライアントサイドで動作させるには `linkComponent`（例: react-router の `Link`）を渡します。上位の項目には実際の遷移先を指定し、現在のページには `href` を設定しないでください。現在のページは `aria-current="page"` で通知されます。戻るリンク、パンくずリンク、および折りたたまれたオーバーフローリンクは、少なくとも `24 × 24` px のインタラクティブターゲットサイズを確保します。このサイトには、ハイドレーション前でもアクティブなテーマで両方のレベルを読みやすく保つ Prism の補正が含まれています。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ja" />

ドロップダウンメニューです。`<IconButton>` または任意のトリガーと組み合わせて使用します。

`<Menu>` は設定駆動型です。`items`（`MenuItemDef[]`）を渡し、`useMenu` フックで開閉状態とアンカー状態を制御します。`<MenuItem>` や `<MenuDivider>` といった子コンポーネントはありません。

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

項目の形式: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`。
右クリックメニュー用の `<ContextMenu>` バリアントもエクスポートされています。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ja" />

階層が深いナビゲーションを持つサイト向けの複数列ドロップダウンです。設定駆動型であり、`data` 配列を渡して使用します（`<MegaMenuColumn>` 子コンポーネントはありません）。`MegaMenu`（自動）、または明示的な `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` バリアントを使用してください。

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

ナビゲーションハブ向けのコンパクトなカードです。`<NavCard>` は（`href` ではなく）`to` + `linkComponent` を使って遷移し、`icon` には `ReactNode` を指定します。`<NavCardGrid>` は（固定の `columns` 数ではなく）`minTileWidth` に基づいて自動的に折り返します。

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

サイドバーナビゲーションビルダーです。`<DashboardLayout>` が内部的にこれを使用していますが、単体でも利用できます。

`data` プロパティによって駆動されます。各セクションにオプションの `subheader` と `items` 配列を持つセクションの配列を渡します（アクティブ状態はルーターから自動的に導出されます）。

```tsx
import { MenuIcon, FilterIcon } from '@omnitron-dev/prism/icons';

<NavSection
  data={[
    {
      subheader: 'Main',
      items: [
        { title: 'Dashboard', path: '/', icon: <MenuIcon /> },
        {
          title: 'Settings',
          path:  '/settings',
          icon:  <FilterIcon />,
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

React アイコン要素を直接渡すか、文字列のアイコンキーを `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` マップと一緒に渡します（`render.navIcon` がない場合、文字列キーはそのままテキストとしてレンダリングされます）。

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` が明示的なレイアウトバリアントです。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="ja" />

ページ上部のローディングバーです。ルート遷移中に表示されます。ルーターから現在の `pathname`（および任意で `search`）を渡すと、それらが変更されたときに完了します。

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（デフォルト 100ms）により、高速な遷移時のちらつきを防ぎます。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="ja" />

`<Stepper>` は設定駆動型です。`steps` 配列を渡して使用します（個別の `<Step>` コンポーネントはありません）。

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

デフォルトは水平方向です。サイドステッパーにする場合は `orientation="vertical"` を渡します。`StepperActions` と `useStepper` が「次へ」「戻る」「リセット」の連携をカバーします。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ja" />

個別の `<Tab>` コンポーネントはありません。`{ value, label, content }` の `tabs` 配列を渡すか、`<TabPanel>` 子要素を組み合わせてください。`<Tabs>` は各パネルの `value` / `label` からタブストリップを構築し、アクティブなパネルをレンダリングします。`onChange` は新しい値を直接受け取ります。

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

コンポーネントの外部で状態が必要な場合は、`useTabs` フックがアクティブな値の状態を管理します。

非制御タブは有効な項目を自動的に選択します。すべての項目が無効化されている場合、アクティブなパネルは存在しません。`value` が欠落しているか無効化されている制御タブも、すべてのインラインパネルを非アクティブのままにします。読み取り専用プレビューやハイドレーション待ちのビューでは、無効化されたタブストリップの外側（または外部の `panelId` 経由）に初期コンテンツをレンダリングしながら、選択状態を制御された `value` と `onChange` の状態に保持しておくと、タブを有効化した際にその選択がアクティブになります。`content` を省略した場合にタブを外部パネルにリンクするには `TabItem` に `panelId` を渡し、`compactBelow`（`Breakpoint | number`）を設定すると `ResizeObserver` で（`action` を除く）タブストリップの flex スロットを計測し、しきい値未満では `NativeSelect` に切り替わります。モード切り替え時にはフォーカスをクリーンに移行し、`onChange` を発火させずに選択を保持し、パネルのロールを `role="region"` に切り替えます（閉じられるタブはすべての幅でタブのまま維持されます）。

個別に閉じられるタブにするには、各項目に `closable: true` を設定して `onClose(value)` を指定します。閉じるアイコンはそのタブの一部であり、タブにフォーカスがあるときに **Delete** キーを押すと閉じるリクエストが発生します。閉じるアイコンをクリックしても、非アクティブなタブは選択されません。`closeDisabled` は選択を可能にしたまま閉じる操作を一時停止し、`closeLabel` はローカライズされたアクセシブル名を提供します。同じオプションは `TabPanel` 子要素でも動作します。閉じる操作はあくまでリクエストであり、確認と削除、および制御モードでの選択管理は呼び出し側の責任となります。削除後、フォーカスは次の利用可能なタブへ移動し、最後のタブを閉じた場合は前のタブへ移動します。すべてのタブが削除された場合、呼び出し側は作成コントロールまたは別の論理的な次のアクションにフォーカスを移す必要があります。デフォルトのタブは閉じられないままです。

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

コンテンツを `<ScrollSpyProvider>` でラップし、追跡対象の各領域を `<ScrollSpySection id="…">` でマークして、`useScrollSpy()` フックから表示中のセクション（`activeId`）を読み取って独自のナビゲーションを駆動します。オールインワンの `<ScrollSpy items={…}>` ナビゲーションウィジェットはありません。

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

`activeId` を使って、どのセクションが表示中かを追跡します。ドキュメントページで使用されています。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ja" />

ルートが変更されるたびにウィンドウを先頭までスクロールして戻します。ルーターから現在の `pathname` を渡してください。

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（これはナビゲーション時にスクロールをリセットするものであり、フローティングの「トップへ戻る」ボタンではありません。その用途については `useBackToTop` フックを参照してください。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="ja" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

ネイティブスクロールのクロスブラウザ対応スタイリングです。精密ポインター（マウスなど）では、サムはアイドル時に透明になり、コンテナへのホバーまたは内部のキーボードフォーカス時に表示されます。表示・非表示によってスクロールポートのサイズは変わりません。タッチ入力および forced-colors モードでは、ネイティブコントロールが視認可能なまま維持されます。

`autoHide` のデフォルトは `true` です。サムを常に表示する場合は `autoHide={false}` を設定してください。`hideScrollbar` はスクロールを維持したままスクロールバーを明示的に非表示にします。共有の CSS ベースラインにより、ネストされたオーバーフロー領域にも同じ動作が適用されます。

## 入力・フォーム {#input--form}

### `Field`（名前空間: `Field.Text`、`Field.Select`、…） {#field}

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
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI の `TextField` から継承 |

フォームを [`<SchemaProvider>`](./forms.md) でラップすると、Zod スキーマのメッセージがフィールドに反映されます（i18n 対応）。`rules` を指定するとフィールド単位で上書きできます。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ja" />

小さなステータス／カテゴリ用チップです（HTML フォームの `<label>` ではありません）。ステータスピルには `color` + `variant` を使用します。`StatusLabel` と `BooleanLabel` はプリセットです。

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

独立したエントリーポイントは `@omnitron-dev/prism/components/label` です。バリアントは `soft`（デフォルト）、`filled`、`outlined`、`inverted` があります。色付きの soft ラベルは、paper の色単体ではなく、テーマの paper サーフェス上に半透明の塗りを合成した背景に対してコントラストを測定します。小さいテキスト向けに 4.5:1 以上のコントラストを確保するトーンを選択し、必要に応じて Prism の拡張トーナルスケールを使用します。これにより、ダークモードでトーナルロールが反転するプリセットにも対応しています。`inverted` ラベルでは白いサーフェスを比較基準として使用します。

カラーはテーマの CSS 変数とカスタムプレフィックスに紐づいたまま維持されます。適切なトーンを持たない通常の MUI パレットや、ブラウザでのみ解決可能なブランドカラーの場合は、セマンティックテキストにフォールバックします。`sx` で見た目を上書きできますが、サーフェスやテキストカラーを変更する際は、変更後のコントラストを確認してください。色だけでなくテキストでも状態を明示し、スケーリングされたビジュアライゼーション内では読みやすいテキストサイズを使用してください。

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

`debounce > 0` の場合、ユーザーが入力を止めてから指定したミリ秒後に `onChange` が発火します（生の文字列を受け取ります）。呼び出し箇所ごとに `useDebounce` を組み込む手間を省けます。クリアボタンは組み込み済みです。`aria-label` はプレースホルダーとは独立して入力欄のラベルを指定し、`clearTooltip` はクリアボタンのラベルを指定します。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ja" />

`<DateRangePicker>` は `useDateRangePicker` フックで制御されるダイアログです。フックの戻り値をスプレッド構文で渡して使用します（日付は Day.js の値です）。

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

`variant` には `'input'`（デフォルト）または `'calendar'` を指定できます。`translations` を渡すとダイアログをローカライズできます（ダイアログの初回オープン時にオンデマンドで読み込まれる `@mui/x-date-pickers` バンドル向けの `loading`、`loadError`、`retry` も含みます。読み込み中も Escape とキャンセルは有効なまま維持され、適用はフィールドの読み込みとバリデーションが完了するまで待機し、読み込みに失敗した場合は再試行コントロール付きの `role="alert"` バナーが表示されます）。また、`<DateRangeInput>`（Enter または Space キーでダイアログを開き、読み込み中でも外部からの `startDate`/`endDate` の更新を同期する 2 フィールドのインラインフォーム）もエクスポートされています。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ja" />

期間（TTL、タイムアウトなど）の入力用コンポーネントです。値は**秒単位**の期間です（`null` = 永続／無期限）。

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` は `number | null`（秒）を受け取ります。単位文字列をローカライズするには `labels` を渡してください。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ja" />

国旗と検索機能を備えた ISO 3166 国選択ドロップダウンです。**アセットフリー**で設計されており、利用側が `options` リスト（および任意で `getFlagSrc` リゾルバー）を提供します。Prism 自体は国データをバンドルしません。

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

値と変更イベントの引数は、小文字の ISO 3166-1 alpha-2 コードです。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ja" />

TipTap ベースのリッチテキストエディターおよび読み取り専用レンダラーです。`toolbar` prop には**プリセット**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）または明示的な `{ items: [...] }` 設定オブジェクトを指定します（配列単体ではありません）。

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

変更はエディターのトランザクション時に同期的に通知されます。コストの高い永続化やプレビュー処理は、正規の下書き側ではなくホスト側でデバウンスしてください。無効化されたツールバー項目は `disabled` を `ButtonBase` に直接転送するため、利用できないコマンドは Tab ナビゲーションでスキップされ、アクティブ化できません。`useToolbarState` は `canUndo` と `canRedo` を独立して評価するため、Undo スタックが空でも Redo が無効化されることはありません。

ルートでシンタックスハイライトや編集機能が不要な場合にバンドルサイズを小さく抑えるには、次のエントリーポイントを使用します。

- `@omnitron-dev/prism/components/editor/plain` から `Editor` をインポートすると、lowlight の文法定義や言語ピッカーをバンドルせずに、同じツールバープリセットとプレーンな編集可能コードブロック（コードブロックの言語属性は保持）を利用できます。
- `@omnitron-dev/prism/components/tiptap-renderer` から `TipTapRenderer` と `registerTipTapNode` をインポートすると、エディターの依存関係を取り込まずに読み取り専用表示を行えます。

保存形式は TipTap の JSON ドキュメントです。編集と閲覧の間で可搬性が高く、全文検索向けのインデックス作成が可能で、生の HTML よりも安全です（レンダラーのエクスポート名は `TipTapRenderer` です。大文字の T にご注意ください）。

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ja" />

保存された TipTap ドキュメント、Markdown、または HTML を表示するには、専用のエントリーポイントを使用します。ハイライト表示されたコードを含む場合は、アプリケーションのエントリーポイントでスタイルシートを一度インポートしてください。レンダラーは受け取ったコンテンツに応じてフォーマットを自動選択します。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`、`compact`、`className`、`sx`、`markdownComponents`、および `routerLinkComponent`（内部リンクをクライアントサイド遷移に保つには、ルーター対応の `Link` を渡してください）。

シンタックスハイライトの文法定義なしで Markdown とサニタイズ済み HTML をレンダリングする場合は、`@omnitron-dev/prism/components/markdown-view` から `MarkdownView`（および `MarkdownProps`）をインポートしてください。`rehypeRaw` → `rehypeSanitize` → カスタム `rehypePlugins` の順で処理を実行し、`embeddedMedia="text"` やオプションの `math`（`\$5` のような通貨表記を誤変換しないよう保護し、クリップボードへのコピー時にはクリーンな TeX をコピーしつつ、`$...$`、`$$...$$`、`\(...\)`、`\[...\]` および `math`/`latex`/`tex` のコードフェンスブロック向けに `@omnitron-dev/prism/components/research/styles.css` とあわせて KaTeX を遅延読み込みします）をサポートする一方で、`rehype-highlight` を省いています（`content-renderer` 内の `Markdown` は `MarkdownView` をシンタックスハイライト付きでラップしており、同じ `math` prop を共有します）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ja" />

`Cmd+K` スタイルのコマンドパレットです。開閉状態は `triggerKey`（デフォルトは `'k'` + プラットフォームのメタキー）によって自動管理されるため、`actions` を渡すだけで利用できます。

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

各アクションは `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }` の形式です。タイトルとキーワードでファジー検索を行い、矢印キーと Enter で選択、Esc で閉じます。制御コンポーネントとして使う場合は `open` / `onOpenChange` を渡してください。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ja" />

管理テーブル上部に配置するフィルターツールバーです。`search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` のフィルタータイプに対応しています。状態は一元管理されており、`filters`（`FilterConfig[]`）を宣言し、単一の `values` オブジェクトを保持して、1 つの `onChange` で更新します。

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

各フィルターは `{ key, type, label, options?, … }` の形式です。このモジュールは管理テーブル画面向けに `AdminDataTable`、`StatusChip`、`AmountCell` もエクスポートしています（ルートチャンクにフィルターツールバー全体やアイコンバレルを含めないようにするには、`@omnitron-dev/prism/components/admin-filters/admin-data-table` から `AdminDataTable` のみを、`@omnitron-dev/prism/components/admin-filters/status-chip` から `StatusChip` のみをインポートすることもできます）。行選択チェックボックスや選択件数のアナウンスをローカライズするには、`AdminDataTable` に `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）を渡してください（なお、`<AdminFilters>` というエクスポートや組み込みの「ビューとして保存」機能はありません）。各コントロールは利用可能な幅の中で折り返されます。`search` フィルターは余白スペースを埋めるように伸長し、セレクトや範囲指定のコントロールはオーバーフローする前に縮小します。ツールバーごとにデバウンス検索フィールドを 1 つ使用してください。

日付範囲は `<key>From` と `<key>To` に、数値範囲は `<key>Min` と `<key>Max` に格納されます。日付範囲を更新すると、他のフィルター値を保持したまま両端の値が 1 回の `onChange` で通知されます。`date-range` 入力とカレンダーポップオーバーをローカライズするには、`<FilterToolbar>` に `dateRangeTranslations` と `dateRangePickerTranslations` を渡してください。`date-range` エントリーごとに `placeholder` を指定すると、共通の日付範囲プレースホルダーを上書きできます。数値の 0 を含む部分的な範囲指定もアクティブとみなされ、リセット可能です。`onReset` を使用すると、ホスト側で独自のデフォルト値を復元できます。

## レイアウトとユーティリティ {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="ja" />

サイドパネル（左、右、上、下）です。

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

左または右のアンカーには `width` を、上または下のアンカーには `height` を使用します（プリセットの `size` prop はありません）。`variant` prop で次のバリエーションを指定できます。
- `temporary`（デフォルト）— オーバーレイ表示になり、バックドロップのクリックで閉じます
- `persistent` — コンテンツを押し出します
- `permanent` — 常に表示されます

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ja" />

縦積み（vertical-stack）のコンテンツラッパーです（一貫したセクションの `gap` と、オプションの `fill` を持ちます）。タイトルやパンくずヘッダーは描画**しない**ため、上部に `<Breadcrumbs>` と見出しを組み合わせるか、レイアウトを使用してください。パンくずリストには、上記のスタンドアロン `<Breadcrumbs>` コンポーネントを使用します。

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

#### アクティベーション前に現在のページを復元する {#sidebar-position}

静的な Lumen レイアウトでは、`DocSidebar` が現在のページ用のイニシャライザを自動的に登録します。カスタムの目次でも同じ動作を利用できます。ルート要素をスクロール可能な `nav` または `aside` の**内側**に配置し、サーバーとクライアントで安定したタイトルおよび最初の項目 ID を使用してください。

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

Lumen はドキュメントごとに 1 つのイニシャライザを収集します。キーボードフォーカス、サイドバー内のフラグメントターゲット、および読者の手動スクロールを尊重します。収集するレンダラーがない場合や無効化されている場合、サーバーフックは空のオブジェクトを返します。スクリプトが無効な状態でも、現在のリンクはマークされたまま利用可能です。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ja" />

`<Accordion>` は設定駆動（config-driven）であり、`items` 配列を渡して使用します（`<Accordion.Item>` 子コンポーネントはありません）。デフォルトでは 1 つのパネルのみ開けますが、`multiple` を渡すと複数のパネルを同時に開けるようになります。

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

項目の型は `{ id, title, subtitle?, content, icon?, disabled? }` です。便利なラッパーとして `<SimpleAccordion>` もエクスポートされており、SSR とハイドレーション間で外側のディープリンク用 `id` をそのまま維持しつつ、`AccordionSummary` に `useId()` ベースの決定的な `id` と `aria-controls` を割り当てます。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ja" />

`animate` モジュールは、アニメーション付きグラデーションボーダーを持つ `Box` である `AnimateBorder` と、framer-motion の機能を遅延読み込みするプロバイダーである `MotionLazy` をエクスポートします（汎用的な `<Animate type="fade-up">` エントランスラッパーはありません）。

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

SVG をインライン化し、CSS マスクを使って色を適用します（デフォルトでは `currentColor` を使用し、`sx` 経由でテーマトークンなど任意の CSS カラーを指定できます）。

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

色ごとのコピーを書き出さずにアイコンへ着色できます。

### 設定ドロワー — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ja" />

アプリ内設定ドロワー（テーマモード、レイアウト、カラープリセット）です。アプリを `<SettingsProvider>` でラップし、`<SettingsDrawer>` を 1 度マウントして、`useSettingsDrawer` フックから開きます（`open`/`onClose` props を持つ単一の `<Settings>` コンポーネントはありません）。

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

状態は Prism の設定ストア（`@omnitron-dev/prism/state` の `useSettingsStore`）で管理され、localStorage に永続化されます。`<SettingsDrawer>` に `labels`（`title`、`reset`、`resetSettings`、`closeSettings`、`close`、`mode`、`colorMode`、`light`、`dark`、`system`）を渡すと、ドロワーの見出し（paper の `aria-labelledby` に紐付けられます）、パネルコントロール、およびテーマモード名をローカライズできます。

### 変更履歴 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ja" />

変更履歴のフィードを描画します（単一の `<Changelog>` コンポーネントはなく、`<ChangelogTimeline>` の子として `<ChangelogEntry>` を構成します）。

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

すべてのインタラクティブコンポーネントは、以下に対応しています。

- **フォーカス管理** — モーダル/ドロワーでの `useFocusTrap`、閉じる際の `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **キーボードナビゲーション** — メニュー、タブ、ステッパー、コマンドパレット、ライトボックスでのフル機能対応。
- **ARIA ロール** — 適切な `role` / `aria-*` 属性。
- **スクリーンリーダー用テキスト** — アイコンのみのボタンや状態インジケーター向けの `srOnly` スタイルヘルパー、`SkipLink`、および `announceToScreenReader`（`@omnitron-dev/prism/core`）。
- **モーションの軽減** — アニメーションは `prefers-reduced-motion` を尊重します。

ボタン / 入力 / セレクトは MUI v9 のアクセシビリティ基盤を継承しており、標準で WCAG 2.1 AA に準拠しています。

## Refs（React 19） {#refs-react-19}

すべての Prism コンポーネントは、標準の `ref` prop を通じて基盤となる DOM 要素を公開します。React 19 は `ref` を props 経由で直接渡すため、間に挟む **`forwardRef` ラッパーはなく**、呼び出し側のコードでも `React.forwardRef` は不要です。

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

命令的ハンドル（imperative handle）を公開するコンポーネントは、props インターフェースの `ref?: Ref<HandleType>` フィールドを通じてハンドル型を付与します。呼び出し側の使い勝手は同じで、利用側で `useImperativeHandle` の定型処理を書く必要はありません。

## MUI v9 slot props {#mui-v9-slot-props}

スロットを持つコンポーネント（`<TextField>`、`<Select>`、`<Autocomplete>` など）では、Prism は MUI v9 の `slotProps` API を再エクスポートしています。従来の `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 形式も後方互換性のために動作しますが、MUI v9 の開発モードでは非推奨警告が出力されます。利用箇所を変更するタイミングで `slotProps={{ input: { … } }}` などへ移行してください。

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

同様の移行は Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal/Drawer/Popover（`BackdropProps` → `slotProps.backdrop`）、および Autocomplete（`componentsProps` → `slotProps`）にも適用されます。

## コンポーネントのインポート {#per-component-subpaths}

以下のコントロールにはコンポーネントバレル（component barrel）を使用してください。マップやリサーチエディターなどの大規模機能向けの専用エントリーポイントは、[パッケージインデックス](../../reference/api-index.mdx)に記載されています。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## その他のエクスポート {#also-exported}

これらは `@omnitron-dev/prism/components` からエクスポートされていますが、本ページに個別項目がなかったものです。架空の例ではなく実際のシグネチャとともに一覧表示しています（欠けていたのは「これらが存在する」という情報です）。

### リストとレイアウト {#lists-and-layout}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | `@tanstack/react-virtual` 上のウィンドウ化リスト（windowed list）です。マウント時に各行を計測するため、**可変長の高さを扱え**、スクロールを壊さずに各行を展開できます。並び替え時にもキャッシュされた行の計測結果がスクロールや無関係な親の再レンダリングで失われないよう、`getKey` を安定させ、新しい `items` 配列を渡してください。Dialog 内など親の高さが制限されていない場合は `maxHeight` を設定してください（自動高さのビューポートが表示されるよう `'strict'` ではなく `contain: 'content'` を適用します）。`onEndReached` は実際のスクロール距離を `loadMoreThreshold` と比較して計測し、しきい値に到達するたびに 1 回発火します（末尾に追加された要素が範囲内に留まる場合は再度発火します） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 直接の子要素をそれぞれグリッドセルでラップします |
| `ContentRoot` | styled `div` | コンテンツレンダラーが描画先とするタイポグラフィコンテナです |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | オプションのコンパクトレールを備えた[ドキュメントナビゲーション](#doclayout)です |

### コンテンツ {#content}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown`（`content-renderer` 内）はシンタックスハイライトを追加します。`MarkdownView`（`@omnitron-dev/prism/components/markdown-view`）はハイライト用の文法なしでサニタイズ済み Markdown + HTML を描画します。どちらも遅延 KaTeX 用の `math` を受け取ります |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | ピッカーのデータセットを読み込まずにセットから 1 つの絵文字を表示します（スタンドアロンサブパス `@omnitron-dev/prism/components/emoji`、Twemoji SVG の失敗状態は `native` グリフごとに分離されます） |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` で使用される国旗アイコンです |
| `ImageWithDefault` | `(props: ImageProps)` | ソースの読み込みに失敗した場合にアイコンへフォールバックする `<Image>` です |

### フィードバックとオーバーレイ {#feedback-and-overlays}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | ページの端ではなくフロー内に配置するアラートです。フォームエラーについては[フォーム](./forms.md)のポリシーを参照してください |
| `SimpleSnackbar` | `{ … }` | プロバイダーなしのスナックバーです（上位に `<PrismProvider>` がないサーフェス向け） |
| `CustomPopover` | `{ … }` | `usePopover()` が前提とするポップオーバーです |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | オーバーフロー件数付きの重なり合うアバターグループです |

### チャート {#charts}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | チャートとは別に単体で利用できる凡例行です |
| `ChartLoading` | `{ sx, className, type }` | チャート形状のスケルトンです |

### ナビゲーションの内部コンポーネント {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal`、`NavSectionMini` はナビゲーション API であり、上記で説明しています。これらを構成するパーツ（`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`）は、4 つのプリセットでカバーできないナビゲーション形状をプロジェクトで構築できるようエクスポートされています。アクセシビリティの振る舞いはプリセット側が担っているため、これらのパーツはプリセットで対応できない場合にのみ使用してください。

### その他のページ {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker`、`MapCoverageLayer` には専用ページ [マップ](./maps.md) があります。`Field.*` 入力コンポーネントについては [フォーム](./forms.md) に記載しています。

## 研究ドキュメント {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

`@omnitron-dev/prism/components/research` は、ソースを保持する Markdown → 型付きドキュメント → React の変換パスを追加します（また、非 Mermaid エンジンをソースブロックとして維持したまま、Mermaid を読み込む前に厳格なテキストのみのフローチャートを受け入れる `embeddedMedia?: 'inline' | 'text'` をサポートするスタンドアロンの `ResearchDiagram` もエクスポートします）。`@omnitron-dev/prism/components/research/styles.css` を 1 回インポートしてください。GFM、安定した Unicode 見出しアンカー、アドモニション、タブ、KaTeX、および厳格な Mermaid ダイアグラムをサポートしています。`parseResearchMarkdown(source, documentId)` はドキュメントツリー、見出しアウトライン、および診断情報を返します。ノード属性にはソース位置が保持されます。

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

数式には `$...$` / `$$...$$`、ダイアグラムには `mermaid` フェンス、登録済みウィジェットには `{"type":"quantity","version":1,"props":{"value":3}}` を含む `prism` フェンスを使用します。`:::note`、`:::warning`、およびネストされた `:::tab{label="..."}` を伴う `:::tabs` にはディレクティブ構文を使用します。カスタムウィジェットは、明示的でバージョン管理された prop バリデーションを備えた通常のホスト所有の React コンポーネントです。ソースから JavaScript をインポートしたり、コンポーネントを登録したり、アクセス権限を付与したりすることはできません。レジストリはプロセス全体の状態ではなく、各ドキュメントに属します。`TipTapRenderer` は `nodeRenderers` と `inheritRegisteredNodes` も公開しています。既存のグローバル登録はデフォルトで引き続きサポートされますが、`ResearchDocument` では継承が無効になります。

生の HTML やサポートされていない構文は、ソース診断情報とともに不活性のまま維持されます。サポートされていないダイアグラムエンジンはそのソースを保持し、Pintora が Mermaid として解釈されることはありません。TeX は trust を無効化し、展開およびサイズの制限付きで実行されます。Mermaid のソースからレンダラー設定を変更することはできません。レンダリングされた SVG はサニタイズされ、独立した SVG 画像として表示されるため、ドキュメント側で制御された CSS をページに挿入することなくレイアウトスタイルを保持できます。アクティブな要素やリンクは削除され、ブラウザーの画像境界によってスクリプトの実行や外部リソースの読み込みが無効化されます。テーマの変更はシリアライズされます。ダイアグラムは自然幅まで中央に配置され、狭い画面では水平スクロールする前に 75% まで縮小されます。カスタムレンダラーでは、`@omnitron-dev/prism/components/doc-layout` の `diagramMediaStyle(viewBox, fit)` と `useDiagramFontRevision(fontFamily)` を再利用できます。明示的な `{#id}` 見出しアンカー、名前空間付きフラグメントリンク、および Docusaurus スタイルのコールアウト（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、余分なコロンを含むネストされたコールアウト、対にならないリテラルの開始記法、コード/数式/生 HTML 内のそのままのフェンス、完全な HTML コメントまたは単純なペアの `<div>` の直後のコールアウト）を使用するコンテンツをレンダリングする場合は、`sourceProfile="docusaurus"` を渡してください。信頼できないメッセージやプライベートメッセージのレンダリングでは、`@omnitron-dev/prism/components/content-renderer` の `Markdown` および `@omnitron-dev/prism/components/markdown-view` が `embeddedMedia="text"` をサポートしており、通常のリンクをクリック可能なまま維持しつつ画像の説明を表示できます。ソース/AST/ブロック/エッジの上限は受け入れられる入力量を制限するものであり、**実行時間を制限するものではありません**（Mermaid はブラウザーのメインスレッドで実行されます）。ホスト所有のウィジェットは、ホストのアクセシビリティ、リソース、ネットワーク、および権限ポリシーを独立して遵守する必要があります。このレンダラーは表示機能を提供するものであり、証明検証やドメイン固有の証明セマンティクスを提供するものではありません。不変のリビジョン ID、ダイジェスト検証、認可、および公開はホストが所有します。不明なブロックや失敗したブロックは、検証に成功したかのように見せかけるのではなく、ソースをそのまま保持します。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

Tiptap/ProseMirror と、`ResearchDocument` と同じ Markdown、数式、ダイアグラム、およびウィジェットのコントラクトを使用したブロック指向の科学エディターです。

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

`initialSource` は意図的に初期値として扱われており、キー入力ごとに制御される文字列ではありません。別のエディションを読み込む場合や競合を明示的に解消する場合は、React の `key` を置き換えてください。`onChange` は同期的な不変の `ResearchSnapshot`（`format`、`blocks`、`getSource()`）を受け取るため、保存処理でデバウンスされた更新を待つ必要はありません。内部の ProseMirror JSON ではなく、返された Markdown を永続化してください。リビジョン、認可、保存リクエスト、競合、および共同編集はホストが所有します。

| Prop | 用途 |
| ---- | ------- |
| `initialSource` | 初期 Markdown。変更されていないブロックでは元のソースが保持されます。 |
| `onChange` | トランザクションスナップショット。アプリケーション全体の再レンダリングを避けるため、最新のスナップショットは ref に保持してください。 |
| `ref` | `getSnapshot()` と `focus()`。 |
| `readOnly` | コントロールと編集可能なサーフェスの両方をロックします。 |
| `maxSourceLength` | UTF-16 コード単位でのソース長上限。research パーサーのグローバル上限によって制約されます。 |
| `labels`, `previewLabels` | エディターのコントロールおよび共有される科学プレビューのラベル。 |
| `widgets` | 明示的でスコープ付きの `ResearchWidgets` レジストリ。 |
| `insertions` | ホストから提供される追加の `{ id, label, source, keywords? }` ブロックレシピ。 |
| `blockControls` | コンテキストブロックガターを 1 つ表示します（デフォルトは `true`）。非表示の場合でもキーボードコマンドは引き続き利用可能です。 |
| `className`, `sx` | テーマ互換の表示カスタマイズ。 |

空の段落で `/` を入力すると挿入パレットが開きます。見出し、リスト、タスクリスト、コード、インライン数式、および単純な GFM テーブルは編集可能な構造を持ちます。ブロック数式、ダイアグラム、登録済みウィジェット、およびサポートされていない構文は、科学プレビューとソースダイアログを備えたアトミックブロックとしてソースを保持します。コンテキストガターでは、ホバーまたは選択中のブロックに対する挿入操作とブロックメニューを利用できます。並び替えるにはグリップをドラッグし、タッチデバイスではメニューを使用してください。Ctrl/Command + Alt + Up/Down を使うと、ポインターなしで現在のブロックを移動できます。これら 3 つの操作経路はすべて ID ベースの ProseMirror トランザクションを共有し、古い ID を拒否し、移動された段落内のカーソル位置を保持します。各独立したブロック操作は独立した Undo ステップとなり、前後の文字入力とは分離されます。`blockMenu` および `dragBlock` のラベルはローカライズ可能です。ドキュメントに対してマウントされるガターは 1 つだけであり、科学コンテンツが 2 つ目の編集可能な DOM ツリーにコピーされることはありません。ドキュメント全体およびブロックソースの編集は明示的な操作です。`readOnly` に切り替えると、開いている編集ダイアログが閉じ、トランザクションコマンドがロックされます。サポートされていないテーブルのスパンや上限を超える操作は、暗黙的に平坦化や切り詰めを行わずに拒否されます。ProseMirror フィルターがドキュメント編集、ブロックソース編集、またはリンク編集のトランザクションを拒否した場合、エディターは `source_rejected` を発生させ、ユーザーの入力をそのまま保持した状態でダイアログを開いたままにします。

変更されていないブロックは元の改行コードと構文を保持します。編集されたサポート対象ブロックは Markdown エスケープ付きでシリアライズされます。ただし、すべての編集後にバイト単位で完全に同一であることを保証するものでは**ありません**（HTML クリップボード転送により通常の Markdown が正規化される場合があります）。数式アトム、不透明な科学ソース、およびサポートされる書式設定は保持されます。参照形式リンク、整列されたテーブル、および不明な構文は、破壊的に近似変換されるのではなく、ソースブロックのまま維持されます。セッションブロック ID は安定した公開 ID や引用 ID ではないため、不変のエディション ID とソースロケーターはアプリケーション側のモデルで管理してください。

科学プレビューはビューポートの近くで有効化されます。トランザクションごとに React が親ドキュメントを再レンダリングすることはなく、変更されていないブロックのシリアライズは不変の ProseMirror ノード単位でキャッシュされます。それでも、シリアライズと構造検証にはドキュメントサイズに比例したコストがかかり、React ノードビューにもコストが発生します。ブラウザーの入力レイテンシはパースやシリアライズとは切り離して計測してください。定数時間での編集や任意のドキュメントサイズに対する保証は行われません。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

型付き知識リレーションのための設定可能な React Flow サーフェスです。データモデルは React Flow のノード座標から独立しています。リレーションは、順序付けられた名前付きの入力オカレンスおよび出力オカレンスを持つファーストクラスのノードであり、無関係な 2 者間のペアワイズエッジに平坦化されることはありません。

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

このコンポーネントはリレーションの妥当性を保証するものではありません。それが引用、仮説、導出、またはその他のリレーションのどれを表すかはホストが決定します。異なるロールで重複して登場する参加者も保持され、循環（サイクル）も許可されます。入力バリデーションでは、重複した ID と未解決の参照（ダングリング参照）が拒否されます。エンティティ ID とリレーション ID は独立した名前空間を持ちます。

| Prop | 用途 |
| ---- | ------- |
| `data` | エンティティとリレーションを含む `KnowledgeGraphData`。 |
| `visibleBudget` | 表示可能なエンティティ + リレーションノードの最大数。デフォルトは 300。 |
| `labels` | ローカライズされたコントロール、説明、および診断情報。 |
| `onSelect` | エンティティまたはリレーションの選択（選択解除を含む）。 |
| `layout` | `KnowledgeProjection` に対してホストから提供される座標。 |
| `onLayoutChange` | ドラッグ後の視覚的な座標。セマンティックなグラフの変更ではありません。 |
| `renderDetails` | 選択されたオブジェクトに対するホスト側のインスペクター。 |
| `height` | マップの高さ。デフォルトは 560px。 |
| `edgeLabelGap` | 計測されたロールラベルとノード間のキャンバス空間における最小間隔。デフォルトは 8。 |
| `edgeLabelMaxWidth` | 折り返し前のラベルの最大幅（キャンバス単位）。デフォルトは 240。 |
| `className`, `sx` | スタイリングおよびテーマ統合。 |

検索可能なインデックスとマップは選択状態を共有します。展開コントロールは、選択状態とレイアウトを保持したまま、表示されているグラフタイトルからアクセシブルな名前（`aria-labelledby`）を取得するアクセシブルな全画面ワークスペースを開きます。Escape キーまたは折りたたみ操作でダイアログを閉じ、展開ボタンにキーボードフォーカスを戻します（これらのコントロールは `labels.title`、`labels.expand`、`labels.collapse` でローカライズできます）。キーボードで操作可能なインデックスコントロールとリストビューが、空間ナビゲーションの代替手段を提供します。境界付き近傍（bounded neighbourhood）は、すべての端点と一緒の場合にのみリレーションを受け入れます。UI は省略されたリレーションを明示的に報告します。大規模なグラフでは、ユーザーが近傍を選択するためのインデックスから開始します。そのビュー上にエッジが表示されていなくても、関係が存在しないことを意味するわけではありません。認可されたデータのみを渡してください。この表示バジェットはアクセス制御、ストレージ制限、またはサーバーサイドページネーションの代替ではありません。デフォルトのグリッドは決定論的な初期レイアウトであり、因果順序を表すものではありません。座標を指定する際は `entityNodeId` と `relationNodeId` を使用してください。

ロールラベルは 1 つの計測済み配置レイヤーを共有します。重複する参加者を含め、すべての順序付きオカレンスは完全なテキストと ID を保持します。Prism はレンダリングされたラベルボックスを計測し、長いロールを折り返して、他のラベルやノードと重ならない位置にボックスを配置します。移動されたラベルには、自身のパス中点に向かう点線の引き出し線が付きます。配置は計測されたジオメトリに対して決定論的であり、大域的に最小のレイアウトを主張したり、位置によって意味的な優先度を表現したりするものではありません。

このコンポーネントは、パス、テキスト、フォント、またはノードの寸法が変更されると配置を再計算します。パンとズームは同じワールドジオメトリを変換します。フィットコントロールはノード境界外のラベルも含めて調整し、その後の編集でもユーザーのビューポートが保持されます。受け入れられたすべてのエッジはマウントされたままになるため、ビューポートカリングによってロールが暗黙的に破棄されたり配置が変わったりすることはありません。受け入れられる接続射影（incidence projection）は引き続き `visibleBudget` によって制限されます。線を選択するとそのリレーションと完全な順序付きポートリストを確認でき、検索可能なインデックスは引き続きキーボードでの代替手段として機能します。フォーカスを保持しながらネストされた近傍ナビゲーション（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）を管理するには、`@omnitron-dev/prism/components/knowledge-graph` の `useKnowledgeNavigation` を使用してください。

### エンジンの選択とスコープ {#engine-choices-and-scope}

科学エディタは既存の Tiptap/ProseMirror スタックを拡張しており、互換性のない第 2 のドキュメントモデルを避けています。BlockNote は ProseMirror 上に既製のブロック体験を提供し、Lexical は別のエディタ状態とプラグインシステムを提供し、Slate/Plate、Milkdown、Editor.js、Quill はそれぞれ異なる統合コントラクトを提供します。このワークロードにおいて、いずれかが自動的に高速になるわけではありません。選択されたアプローチでは、Prism のホスト所有の MUI デザイン、Markdown の保持、および科学レンダリングを 1 つのコントラクトの下に維持します。Tiptap の[パフォーマンスガイダンス](https://tiptap.dev/docs/guides/performance)を参考に、トランザクションサブスクリプションと分離された React レンダリングを設計しています。

インスペクト可能なインタラクティブ関係図には React Flow を使用しています。その[パフォーマンスガイダンス](https://reactflow.dev/learn/advanced-use/performance)を参考に、安定したノードコンポーネント、メモ化された射影、および境界付きビューを採用しています。実際の規模を測定した後の集計オーバービューについては、Cytoscape や Sigma などの Canvas または WebGL レンダラーもホストレベルの選択肢として残されています。現在のコンポーネントは、無制限の 100 万ノードキャンバスやセマンティック推論エンジンではありません。どちらのコンポーネントも、アプリケーション所有のラベル、データ、ポリシー、および拡張レジストリをサポートしており、特定のドメインバックエンドを必要としません。

Prism リサーチエディタは、オープンな Tiptap/ProseMirror コア上に独自実装されたインターフェースです。有償の Tiptap Notion テンプレートは含まれていません。ブロックの操作スタイルは、ストレージ形式や証明モデルではありません。リアルタイムコラボレーション、永続的なブロック ID、オフラインドラフト、ドメイン固有のセマンティックコマンド、および証明チェックには明示的なホストプロトコルが必要であり、ブロックコントロールによって暗黙的に提供されるものではありません。ブラウザ受け入れスイートでは、実際のドラッグ操作、キーボード移動、狭いダークレイアウト、アクセシビリティ、および正確なシリアライズ済みソーススナップショットを網羅しています。別途用意された 2000 ブロックの入力サンプルでは `beforeinput` からアニメーションフレームまでのタイミングを記録していますが、これらはローカルの診断測定値であり、フィールド INP や最速エディタであることを主張するものではありません。

### その他のエクスポートコンポーネント {#additional-exported-components}

| コンポーネント / ヘルパー | エントリーポイント | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 検索可能な絵文字セレクタ（約 80 kB gz のデータセット。ルート単位にスコープを限定するため、このサブパスからインポートしてください） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | ピッカーの検索カタログを含まない単一絵文字グリフレンダラー |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | シンタックスハイライト用の文法を含まないサニタイズ済み Markdown + HTML レンダラー（遅延読み込み KaTeX 用の `math` をサポート） |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | アスペクト比対応画像およびアクセシブルなアバター / バナーアクションボタン（`CameraIcon`、`dimEmpty`、`dragging`） |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | 日付 / 時刻ピッカーやエディタバンドルを含まない独立したファイルアップロードフォームフィールド |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | `<Dialog scroll="paper">` 向けの `sm` 未満で再利用可能なモバイルボトムシートスタイル |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | アイコンや削除コントロールを縮小させずに、空白を含まない長いラベルを折り返すためのオプトインチップスタイルヘルパー |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | `embeddedMedia="text"` のテキストフローチャート許可リストを備えたスタンドアロン Mermaid 図ブロック |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | MapLibre コントロール周辺での優先順位付き非重複マップラベルレイアウト |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | エディタ依存関係のない読み取り専用の構造化 TipTap 表示 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 識別しやすい SVG シェイプを備えたアクセシブルな共有範囲数値比較テーブル |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | フォーカス保持機能を備えたアクセシブルな不透明カーソルページネーションバー（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | サーバー中立の正確な 10 進数およびコイン数量フォーマットヘルパー（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | React や MUI に依存しないサーバー中立のアップデートモニターファクトリ |
| `<Rail>` | `@omnitron-dev/prism/components` | レスポンシブな `itemWidth` とホバー対応スクロール矢印を備えた CSS スクロールスナップ水平アイテムレール |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | `<time>` ツールチップ付きで `later` → `soon` → `urgent` → `overdue` へと遷移するロケール対応カウントダウンステータスチップ |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | レイアウトを維持するローディング状態を備えた折りたたみ可能な `tile` / `banner` / `compact` 配置スロット |
| `useAccordion` | `@omnitron-dev/prism/components` | 制御 / 非制御アコーディオン状態ヘルパー |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令的バウンダリトリガーおよびスタックフレーム解析ヘルパー |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown スポイラープラグインおよび HTML↔Markdown 変換ヘルパー |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | カスタマイズ可能な TipTap ツールバープリミティブおよび拡張機能 |

## オプトインコンポーネントインポート {#opt-in-component-imports}

Console は専用のパッケージエントリーポイントを通じてコンポーネントをインポートします。各エントリーには公開ビルド内に JavaScript と型宣言の両方が含まれているため、アプリケーションはマップやリッチテキストエディタを読み込むことなく、ナビゲーション、フィードバック、データテーブルを利用できます。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下のコンポーネントグループは個別にインポート可能です:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer`（さらに `content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` には専用の `*/styles.css` スタイルシートサブパスがあります）。

`PrismProvider` とそのコアフックには `@omnitron-dev/prism/core`（または `stylis-plugin-rtl` を含まない固定 LTR アプリ向けには `@omnitron-dev/prism/core/ltr`）を、軽量な MUI v9 プリミティブと `PrismDatePicker` には `@omnitron-dev/prism/ui` を、レイアウト構成には `@omnitron-dev/prism/layouts` を、ストアには `@omnitron-dev/prism/state` を、RPC と認証ガードには `@omnitron-dev/prism/netron` を使用してください。また、クライアント UI 依存関係を避けたい場合は、サーバー中立の `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` を使用してください。ルートバレルも引き続き互換性を保ちますが、オプトインインポートを使用することで、コンシューマー側で依存関係グラフをより厳密に制御できます。

## 関連項目 {#see-also}

- [ブロック](./blocks.md) — コンポーネントから構築されるフルページ複合 UI
- [レイアウト](./layouts.md) — シェルコンポーネント
- [フォーム](./forms.md) — `<Field>` とスキーマ駆動フォーム
- [フックカタログ](./hooks-catalog.md) — 全 55 種類の React フック
- [テーマ](./theme.md) — カラー、タイポグラフィ、ダークモード
