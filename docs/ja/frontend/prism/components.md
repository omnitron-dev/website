---
sidebar_position: 2
id: "ja/frontend/prism/components"
slug: "/ja/docs/frontend/prism/components"
title: "コンポーネントカタログ"
description: "Prism に含まれるウィジェットのコンポーネント別リファレンスです。"
locale: "ja"
canonicalId: "frontend/prism/components"
canonicalSha256: "d2d4a7372837a278"
---

# コンポーネントカタログ {#components-catalog}

タスクを選択し、サンプルを試したうえで **Source code** を開いて TypeScript を確認できます。
このリファレンスは JavaScript が無効な環境でも閲覧できます。

| タスク | 参照先 |
| --- | --- |
| エラーを説明する、または進行状況を表示する | [ステータスとフィードバック](#status--feedback) |
| 下書きを失わずにリロードを案内する | [更新通知](#update-notices) |
| レコードを表示する | [データ表示](#data-display) |
| 画面間を移動する | [ナビゲーション](#navigation) |
| 入力を収集する | [フォーム](#input--form) |
| ページを配置する | [レイアウトユーティリティ](#layout--utility) または [ページレイアウト](./layouts.md) |
| ドキュメントワークスペースを構築する | [ドキュメントレイアウト](#doclayout) または [リサーチワークスペース](./research.md) |

画面セクション全体を組み立てる場合は [blocks](./blocks.md) を使用してください。
コンポーネントを組み込む前に、[インポート](#per-component-subpaths) と [キーボード操作](#accessibility--across-the-catalog) を確認してください。

## ステータスとフィードバック {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

このサンプルは有効な状態から始まります。**Show validation error** を選択して
`FormAlert` を確認してください。表示されるメッセージはこのサンプル専用のものです。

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
| `onClose` | `() => void` | — | 閉じるコールバック（`closable={true}` の場合のみ閉じるボタンを描画します） |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 視覚的な強弱 |
| `icon` | `ReactNode \| false` | (自動導出) | 上書き指定（非表示にする場合は `false`） |
| `closable` | `boolean` | `false` | 閉じるボタンを表示します（`onClose` でボタンを描画するには必須です） |

**`<FormAlert>`** は**インライン**のフォームエラー用の標準サーフェスです。
toast や snackbar は一時的なバックグラウンドイベント専用です。デフォルトは `severity="error"` で、
メッセージは **children** として渡します（`error` prop はありません）。`react-hook-form` と
組み合わせて使用します:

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

新しいビルドが配信された際もエディターをマウントしたまま維持します。アプリケーションごとに
モニターを 1 つ作成し、その通知をルーターの上位に描画してください。リーダーの実装は
アプリケーション側で行います。この例では、サーバーが `/build.json` で `{ "version": "…" }` を公開し、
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

上記のリーダーはビルド ID の比較のみを行います。メンテナンス時は、保留の許可または終了を
明示的に制御する信頼できるステータスエンドポイントを使用してください。ブロッキング応答を有効にする前に、
各状態をどのように表示するか決定しておきます。

| スナップショット | ユーザーに表示される内容 | 状態が変わるタイミング |
| --- | --- | --- |
| `current` | 通知なし | 最初の読み取り前のサーバー初期スナップショットでもあります。 |
| `scheduled` | ノンブロッキングのお知らせ | エポックミリ秒単位のオプション `checkAt` により再読み取りを要求します。この時刻に到達しても保留は開始されません。 |
| `holding` | 必須の `title` を持つモーダル | 検証済みのステータス、または認証されたメンテナンス拒否後の `updates.hold(data)`。 |
| `unconfirmed` | ブロッキング通知が開いたままになる | 保留中に読み取りが失敗したか接続が失われた場合。`updates.refresh()` を提供してください。 |
| `available` / `load-error` | 提供したアクションを含むノンブロッキング通知 | 異なるビルドまたは Vite のプリロードエラー。リソースエラーだけでは更新は証明できません。 |

`useUpdateMonitor` はコンポーネントのライフサイクルに合わせてオブザーバーを開始および解放します。
デフォルトのポーリング間隔は通常時が 60 秒、ブロック中が 5 秒です。
読み取りは 5 秒でタイムアウトします。非表示またはオフラインのタブはポーリングを停止し、
復帰時に再チェックします。読み取り失敗だけでは保留は解除されません。フォームは
モーダルの背後にマウントしたまま維持してください。Escape キーやバックドロップのクリックでは
閉じられません。モニターがタブをリロードしたりユーザー操作を再試行したりすることはありません。
React や MUI を読み込まずに初期ブートストラップモジュールやサーバー非依存コードでモニターを初期化するには、
`@omnitron-dev/prism/update-monitor` から `createUpdateMonitor`（およびその型
`UpdateMonitor`、`UpdateMonitorOptions`、`UpdateObservation`、`UpdateSnapshot`）をインポートしてください。
これは `@omnitron-dev/prism/components/alert` とまったく同じファクトリをエクスポートしつつ、
`useUpdateMonitor` と `UpdateNotice` を UI エントリ内に留めます。
[Console が失敗したルートをどのように処理するか](../../omnitron/console.md#publishing-console-updates) も参照してください。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` は `<NotificationCenter>` もエクスポートしています。これは Console や
共同リサーチワークスペースで使用されるキーボード操作対応の通知ダイアログです。ダイアログを開いても
項目が自動的に既読になることはありません。ホスト側から認可・ページネーション済みの
`items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` フィルター状態、
`onOpenItem`、`onMarkRead`、および任意の `onMarkAllRead` コールバックを渡します。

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

一時的なグローバル通知です。`<PrismProvider>` はスナックバーホストを自動ではマウント**しません**。
`useSnackbar()` を呼び出す前に、アプリを `<SnackbarProvider>`（`@omnitron-dev/prism/components/snackbar` または
`@omnitron-dev/prism` からインポート）でラップしてください:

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
    <SnackbarProvider defaultDuration={4_000}>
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

`useSnackbar()` は `success` / `error` / `warning` / `info` / `close` のショートカットも公開しています。
`<SnackbarProvider>` で `defaultDuration`、`defaultPosition`、および `sx` を設定できます
（`maxSnackbars` は互換性のために props 型で宣言されていますが実行時には無視されます。同時に描画される
スナックバーは最大 1 つであり、`show()` を呼ぶたびに現在のものが置き換えられます）。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ja" />

`<ConfirmDialog>` は制御されたコンポーネントです。`open` / `onClose` / `onConfirm` を渡して使用します
（`useConfirmDialog` フックはありません）:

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

`onConfirm` は非同期関数にできます。解決待ちの間にスピナーを表示するには `loading` を渡してください。
`<ConfirmDialog>` は内部で同期的な `acting` ref を用いて `onConfirm` と `onClose` の両方をガードしており、
React が disabled 状態をコミットする前に素早いダブルクリックや再入コールバックが発生しても無視し、
`loading` が有効な間は非同期アクションをロックしたままにします。`<DeleteDialog>` プリセットもエクスポートされています。
`<ConfirmDialog>` や `<DeleteDialog>` に `mobileSheet`（デフォルト `false`）を渡すか、あるいは
`@omnitron-dev/prism/components/confirm-dialog` からエクスポートされている `mobileDialogSheetSx` ヘルパーを
カスタムの MUI `<Dialog scroll="paper" sx={mobileDialogSheetSx}>` に適用すると、
デスクトップ、`fullScreen`、`scroll="body"` の挙動はそのまま維持しつつ、`sm` 未満の画面幅では
ボトムシート（最大 `90dvh`、セーフエリアと `env(keyboard-inset-height)` に対応、スクロール可能なコンテンツと
折り返し可能なアクションボタン）として描画されます。

長時間の運用レビューなどで、エビデンスをスクロールしている間もタイトルと判断ボタンを常に表示し続けたい場合のために、
`@omnitron-dev/prism/components/confirm-dialog` は `<ReviewDialog>` もエクスポートしています:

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

安全に閉じられないレビュー中は `onClose` を省略してください。終了後は `useOverlayFocusReturn` によって
トリガー要素にフォーカスが戻ります。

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

ビューポート全体のローディングバーです。一般的な用途は Suspense のフォールバックです:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

ポータル経由で描画するには `portal` を渡し、プログレスインジケーターを上書きするには
`slots.progress` / `slotProps.progress` を使用します。`SplashScreen`（ブランドロゴ付きの全画面表示）および
`Spinner`（インライン表示）もエクスポートされています。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="ja" />

データの読み込み中に表示するアニメーション付きプレースホルダーです。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` は MUI の Skeleton（`variant`: `text` / `circular` / `rectangular`）をラップしています。
複合プレースホルダーには専用の `<CardSkeleton>` および `<TableSkeleton>` エクスポートを使用してください。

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

`illustration` と `icon` はどちらも `ReactNode` を受け取ります（組み込みの名前付きイラストはありません）。
`icon` は円形の色付きラッパー内に描画され、`illustration` はそのまま描画されます。
`SearchEmptyContent` と `LoadingEmptyContent` はプリセットバリアントです。

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="ja" />

`fallback` は単一の `FallbackProps` オブジェクト
（`{ error, errorInfo, parsedStack, resetErrorBoundary }`）を受け取ります:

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

同期的なレンダリングエラーを捕捉します。非同期エラーやイベントハンドラー内のエラーは捕捉しません。
それらはグローバルの window エラーハンドラーで処理されます。`fallback` を省略すると、
組み込みのエラー画面（開発モードのスタック詳細付き）が使用されます。

ルート境界はアウトレットの周囲に配置し、永続的なエディターはその外側に維持してください。
新しい `resetKeys` の値が原因でエラーが発生した場合、境界はフォールバックを 1 回だけ表示します。
その後キーが再度変更されると、すでに表示されているフォールバックがリセットされます。これにより、
同じ更新処理中に失敗したルートが再試行されるのを防ぎます。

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

線形および円形のバリアントがあり、確定モード（determinate）と不確定モード（indeterminate）の両方に
対応しています。（単一の `<Progress>` エクスポートはないため、具体的なコンポーネントを選択してください。）

`CountdownRing` は期間（duration）ではなく**期限**（`Date` または ISO 文字列）に向けてカウントダウンします。
そのため、持続時間タイマーでは正しく扱えない再マウントやバックグラウンドタブへの切り替え後も正確に動作します。
`totalMs` は塗りつぶし割合の分母としてのみ使用され、省略するとリングは満タンの状態から始まります。
残り時間が `warningThresholdMs` を下回ると `warningColor` に、期限を過ぎると `expiredColor` に切り替わります。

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

`StatCard` は `label` と `value`（どちらも必須）に加えて、`change`（方向付きでレンダリングされるパーセンテージ）、`icon`、`color`、`subtitle`、および `loading` を受け取ります。`Omit<CardProps, 'children'>` を拡張しているため、`Card` から継承される `title` も有効な prop ですが、これは統計値ではなく *カードヘッダー* です。`title` と `total` を指定したタイルはヘッダーとその下に空の統計領域をレンダリングするため、誤った組み合わせでも一見すると壊れているように見えません。幅の狭いコンテナーでは、`StatCard` はインラインコンテナークエリ（`containerType: 'inline-size'`、`icon` が指定されている場合は `containIntrinsicInlineSize: '12rem'`）を使用します。テキスト列はきれいに折り返され（`minWidth: 0`、`overflowWrap: 'anywhere'`）、読み込みスケルトンは `maxWidth: '100%'` に制限され、装飾用の `icon` ラッパー（`aria-hidden="true"`）は `10rem` 未満になると自動的に非表示になります。

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覚的なスタイル |
| `title` | `ReactNode` | — | カードヘッダーのタイトル |
| `subheader` | `ReactNode` | — | カードヘッダーのサブタイトル |
| `headerAction` | `ReactNode` | — | 右上のヘッダースロット |
| `actions` | `ReactNode` | — | フッターのアクション行 |
| `disablePadding` | `boolean` | `false` | コンテンツのパディングを無効化 |

`Card` は MUI の `Card` を拡張しているため、MUI の props（`onClick`、`elevation`、`sx` など）がそのまま渡されます。`CardSection` と `StatCard` もエクスポートされています。カードは通常 `<Grid>` 内に配置します — `<Card>` 自体はレイアウトを処理しません。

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
| `src` | `string` | — | 画像 URL。指定しない場合はイニシャルにフォールバックします |
| `name` | `string` | — | イニシャルと alt テキストに使用されます |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | ステータスインジケーターのドット |
| `badge` | `ReactNode` | — | 角のバッジ（例：カウント） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

フォールバックは**決定論的（deterministic）**です — 同じ名前であれば常に同じ色とイニシャルが生成されるため、写真がなくてもユーザーを視覚的に識別できます。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ja" />

`<Badge>` は MUI の Badge をラップします（`badgeContent` / `variant="dot"` を使用します）。カウントのオーバーレイには、`count` / `max` を持つ `<CountBadge>` ヘルパーのほうが直感的です。`<StatusDot>` はスタンドアロンのステータスドットをレンダリングします。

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

`max` は表示値の上限を設定し、`+` サフィックスを付けます（`99+`）。`variant="dot"` は数値なしで色付きのドットを表示します。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ja" />

低レベルのテーブルコンポーネントです。ほとんどのアプリケーションのテーブルでは、フィルタリング、ソート、ページネーション、行アクションを追加する [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) または `<AdminDataTable>`（`components/admin-filters` から再エクスポート）の使用を推奨します。

`<Table>` は設定駆動（config-driven）であり、`columns` と `data` を渡します（`<TableRow>` / `<TableCell>` を組み合わせる MUI スタイルのコンポジションではありません）。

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

Prism 0.4.13 以降では、各レコードを識別する列に `rowHeader: true` を設定してください。そのセルはネイティブの行見出しになるため、スクリーンリーダーが別の列の計測値を読み上げている間もレコードを識別できるようになります。
このコンポーネントは、`selectable`、`sortable`、`paginated`、`rowGroup`（`{ key, label, header, collapsed? }` — 現在のページでグループごとにラベル付きの `<tbody>` を 1 つずつレンダリングし、選択不可の `data-group-header` 行は `TableViewport` の矢印キーナビゲーションでスキップされ、行コールバック内の元のページインデックスを保持したままページネーション数から除外されます）、および `loading` props もサポートしています（`TableProps` を参照）。`Table` と `AdminDataTable` はどちらも、ローカライズ可能な `scrollLabel` を備え、境界付けられてキーボードフォーカス可能な `TableViewport` を使用します。
ページネーションはスクロール領域の外側に配置されたままコンテナーの幅に適応します（`onRowsPerPageChange` が省略された場合は 1 ページあたりの行数セレクターを非表示にし、アクティブなページサイズの重複を排除し、再度開いたときにページネーションメニューのロービングフォーカスをリセットします）。`maxHeight` は行の表示高さを制限します。スティッキーヘッダーセルは不透明なテーマサーフェスを使用します。
`onRowClick` が設定された行は、行自体にフォーカスがあるときに Enter キーと Space キーを受け付けます。ネストされたコントロールからのキーボードイベントは元の動作を維持します。

列を読みやすくするには、`TableColumn.minWidth` またはテーブルの `sx` を使用してください。`AdminDataTable` はテーブル全体に対して `minWidth` を、個々の列に対して `ColumnDef.minWidth` を受け取ります。合成した MUI テーブルの場合は、同じビューポートを直接再利用できます。

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

ページネーションは `TableViewport` の外側に配置してください。`TableViewport` が提供するのはスクロール領域のみであり、行データ、ソート、または 2 つ目のページネーション実装ではありません。

スクリーンリーダーのユーザーと視覚的な閲覧者の双方が視覚的マーカーと併せて正確な数値を必要とする共有範囲の数値比較のために、`@omnitron-dev/prism/components/table`（`@omnitron-dev/prism/components` およびルートからも再エクスポート）は `ComparisonScale`（`ComparisonScaleProps` および `ComparisonScaleRow` とともに）をエクスポートしています。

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

`ComparisonScale` は、行見出し、装飾用の SVG ドットプロットトラック（`aria-hidden="true"`）、および `<bdi>` 値を含むネイティブの `<table>` をレンダリングします。各行は 4 つの異なるマーカー形状（`'circle' | 'square' | 'diamond' | 'triangle'`）のいずれかを使用します。`0` は範囲の開始位置にレンダリングされ、`null` はマーカーなしで `missingLabel`（デフォルトは `'—'`）をレンダリングします。また、無効な境界値、重複した ID、サポートされていない形状、または範囲外の値は `RangeError` をスローします。

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table`（`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components`、および `@omnitron-dev/prism` からも再エクスポート）は、`TableViewport` 上に構築されたサーバーページネーション・ソート・選択対応の管理用テーブルを提供します。読み取り状態を明示的に分離しているため、クエリや認可の変更をまたいで古い行や未確定の合計値が漏洩することはありません。

| 状態 | Props | レンダリング時の動作 |
| --- | --- | --- |
| 初回読み込みまたはスコープ変更 | `loading={true}`（`refreshing` より優先） | テーブルに `aria-busy="true"` を設定し、ビジー状態のテーブル外に `role="status"` ラベル（`loadingLabel`、デフォルトは `'Loading data…'`）をレンダリングし、`aria-hidden` のスケルトン行を表示します。また、以前の行、`loadError`、`renderExpanded`、`bulkActions`、および `TablePagination` を非表示にします（未確定の `0–0 of 0` 合計表示を抑制）。 |
| 同一の認可済みページを再読み込み中 | 確定済み `data` がある状態で `refreshing={true}`（`loading={false}`） | `aria-busy="true"` を設定し、テーブル外で `refreshingLabel`（デフォルトは `'Refreshing data…'`）を通知し、現在の行と範囲を読み取り専用で表示したままにします。ソート、選択、`TableViewport` のキーボードナビゲーション、ページネーションを無効化し、`bulkActions` と部分的な `loadError` を非表示にし、`<tbody>` に `inert` を設定します。キー付き行（`rowKey` または `row.id != null` / `data-keyed`、インタラクティブ行は `tabIndex={-1}` に維持）からのキーボードフォーカスを `TableViewport`（`[role="region"]`）に退避し、クリーンな再読み込み後にその正確な DOM ノードへフォーカスを復元します（ページネーションやソートの変更、ユーザー操作、または行の欠落時は復元をキャンセル）。また、セル内または展開された行内の **React ポータル** からのポインター、クリック、変更、送信、およびキーボードによるアクティベーションをブロックします（フォーカス移動と閉じる操作のために `Tab` と `Escape` は有効なままにします）。 |
| 使用可能な行がない状態での再読み込み | `data={[]}` の状態で `refreshing={true}` | `refreshingLabel` ステータスと `aria-hidden` スケルトンのみをレンダリングし、`emptyMessage`、`loadError`、ページネーション、および `Previous page` を非表示にします。 |
| 空のクエリ結果が確定 | `data={[]}`、`total={0}`、`!loading && !refreshing`、`loadError` なし | `<EmptyIcon />` と `emptyMessage`（`role="status"`）をレンダリングし、ページネーション範囲は表示せず、ソートヘッダーは非インタラクティブなプレーン表示になります。 |
| 後続ページが空 | `data={[]}`、`total > 0`、`!loading && !refreshing`、`loadError` なし | `paginationLabels.emptyPage`（デフォルトは `'No rows on this page'`）を通知し、`page > 0` の場合は誤解を招く範囲を表示せずに、フォーカス可能な `Previous page` ボタン（`paginationLabels.previousPage`）をレンダリングします。 |
| 読み取り失敗 | 空でない `loadError`、`!loading && !refreshing` | `data={[]}` の場合：`loadErrorLabels.empty`（`'Could not load this data'`）とエラー詳細を表示し、`emptyMessage` とページネーションを抑制し、`page > 0` のときは `Previous page` を有効のままにします。`data.length > 0` の場合：既存の行の上部に警告バナー（`loadErrorLabels.partial`、`'Some of this data could not be loaded'`）をレンダリングします。 |

`AdminDataTable` は以前のページの内部キャッシュを保持しません。そのページネーションコントロールは、`onPageSizeChange` が省略された場合はページサイズセレクターを非表示にし、アクティブな `pageSize` の重複を排除し、再度開いたときにメニューフォーカスをリセットします。認証済みユーザー、権限、ワークスペース、フィルター、ソート、およびページに変更がない場合に**のみ** `refreshing` を使用してください。これらのいずれかが変更された場合は、以前の `data`、`total`、`selectedKeys`、開いている行メニュー、および `loadError` をクリアし、`loading={true}` を設定して、置き換えられたリクエストからの遅延レスポンスを破棄してください。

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

テーマを認識するデフォルト設定を備えた ApexCharts ラッパーです。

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

`useChart` は、指定したオーバーライドを Prism テーマのデフォルト値（色、グリッド線、ツールチップ、フォント）にマージします。生の ApexCharts オプションを直接渡すのではなく、常にこのフックを経由してください — これによりテーマの一貫性が保たれます。

独立した `components/chart` エントリーにより、チャートをアプリケーションのメインコンポーネントバレルから分離できます。プロットライブラリは遅延読み込みされます。数値で指定された高さは読み込み中にプロット領域を確保し、ラッパーは flex/grid ワークスペース内で縮小できます。ツールチップと凡例は、カスタム CSS 変数プレフィックスを含め、アクティブなテーマを継承します。`prefers-reduced-motion` が有効な場合は、呼び出し元が有効化していてもアニメーションが無効になります。

運用用の時系列データには、直線、明示的な単位、およびローカル/UTC の時刻ラベルを使用してください。`ChartSeries` は `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>`、および `Array<{ x: string | number; y: [number, number] | null }>`（`rangeBar` および `rangeArea` の区間用。なお、円グラフ/ドーナツグラフ用のトップレベル `number[]` は数値配列のまま）を受け付けます。欠損サンプルには `null`（`y: null`）を使用し、ゼロで代替したり長い空白区間を繋いだりしないでください。アクセシブルな名前（`role="img"`、`aria-label`）を提供し、正確な値が重要な場合は表形式の代替手段も用意してください。選択コントロールは、画像の外側にある通常のキーボード操作可能なボタンにする必要があります。`ChartLegends` は長いラベルを折り返します。

サポートされている `type` の値：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（`column` 型はありません — `bar` を使用してください。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" hydrate="visible" locale="ja" />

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
| `autoplayInterval` | `number` (ms) | `4000` |
| `pauseOnHover` | `boolean` | `true` |
| `loop` | `boolean` | `false` |
| `dots` | `boolean` | `false` |
| `arrows` | `boolean` | `true` |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | `0` |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" hydrate="visible" locale="ja" />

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

キーボードナビゲーション（矢印キー、Esc）、ズームコントロール、サムネイル、カウンター、およびオプションのダウンロード/共有ボタンを備えています。

### マップ地点ピッカー {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="ja" />

ローカルの GeoJSON レイヤー上の地点を選択したり、マップをパンしたり、選択を解除したりできます。この例は、パッケージ化されたマップワーカーと独自のデータで動作します。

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

`ratio` によるアスペクト比コンテナ（レイアウトシフトなし）、エラー時のフォールバック（`fallbackSrc` URL または `fallback` ReactNode）、`overlay`（`ReactNode | ((loaded: boolean) => ReactNode)`、`fallback` 表示時や `src` / `srcSet` が空の場合でも描画）、デフォルトでの遅延読み込み（`disableLazy` で無効化可能）、およびオプションの読み込み中 `placeholder` を追加します（プロパティ名は `aspectRatio` ではなく `ratio` です）。ソースの更新（`src`、`srcSet`、`sizes`、`crossOrigin`、`referrerPolicy`）は内部のレンダー世代を進め、基盤となる `<img>` を同期的に再マウントして、置き換えられたリクエストからの古い `onLoad` / `onError` コールバックを無視することで、高速な `A → B → A` 遷移時に古いピクセルがちらつくのを防ぎます。

インタラクティブなアバターやバナーのアップロード／変更サーフェスには、`@omnitron-dev/prism/components/image` から（`Image` および `ImageWithDefault` とともに）`<ImageAction>` をインポートします：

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

`ImageAction` は、中央に `CameraIcon` を配置した 1 つのアクセシブルな `ButtonBase` 内に `<Image>` をラップします（`dimEmpty`、`open`、`dragging`、`disabled`、`fallback`、`aria-controls`/`aria-describedby`/`aria-haspopup` をサポート）。削除アクションを設ける場合は、内部にインタラクティブ要素を入れ子にするのではなく、兄弟要素のボタンとして配置してください。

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

各タグは `{ id, name, slug, postCount, … }` の形式であり、クラウドは `postCount` に比例してタグのサイズを調整します。`variant="list"` を指定すると、代わりにランキング形式のリストを描画します。`onTagClick` には完全なタグオブジェクトが渡されます。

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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | パンくずリストの項目配列 |
| `heading` | `string` | — | パンくずリストの上部に表示するページ見出し |
| `activeLast` | `boolean` | `false` | 最後のパンくず項目をクリック可能のままにする |
| `backHref` | `string` | — | 見出しの前に戻る矢印を表示する |
| `action` | `ReactNode` | — | 右側のアクションスロット |
| `linkComponent` | `ElementType` | — | クライアントサイド遷移用のルーター `Link` |

パンくずリストのリンクをクライアントサイド遷移に保つには、`linkComponent`（例：react-router の `Link`）を渡します。上位階層の項目には実際の遷移先を指定し、現在のページには `href` を設定しないままにしてください。現在のページは `aria-current="page"` で通知されます。戻るリンク、パンくず項目、および折りたたまれたオーバーフローリンクでは、少なくとも `24 × 24` px のインタラクティブターゲットサイズが強制されます。このサイトには、ハイドレーション前でもアクティブなテーマで両方の階層が読みやすく保たれる Prism の補正が含まれています。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ja" />

ドロップダウンメニューです。`<IconButton>` や任意のトリガーと組み合わせて使用します：

`<Menu>` は設定駆動型です。`items`（`MenuItemDef[]`）を渡し、`useMenu` フックで開閉およびアンカーの状態を制御します。`<MenuItem>` や `<MenuDivider>` といった子コンポーネントはありません：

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

項目の形式は `{ key, label, icon?, onClick?, danger?, shortcut?, type? }` です。右クリックメニュー用に `<ContextMenu>` バリアントもエクスポートされています。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ja" />

深い階層のナビゲーションを持つサイト向けの複数列ドロップダウンです。設定駆動型であり、`data` 配列を渡します（`<MegaMenuColumn>` 子コンポーネントはありません）。`MegaMenu`（自動）、または明示的な `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` バリアントを使用してください：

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

ナビゲーションハブ用のコンパクトなカードです。`<NavCard>` は（`href` ではなく）`to` + `linkComponent` で遷移し、`icon` には `ReactNode` を指定します。`<NavCardGrid>` は（固定の `columns` 数ではなく）`minTileWidth` に基づいて自動的に折り返します：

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

サイドバーナビゲーションビルダーです。`<DashboardLayout>` の内部でも使用されていますが、単体でも利用できます：

`data` プロパティによって駆動されます。これは、オプションの `subheader` と `items` 配列をそれぞれ持つセクションの配列です（アクティブ状態はルーターから自動的に導出されます）：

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

React のアイコン要素を直接渡すか、文字列のアイコンキーを `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` マップとともに渡します（`render.navIcon` がない場合、文字列キーはそのままテキストとして描画されます）。

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` は明示的なレイアウトバリアントです。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="ja" />

ページ上部のローディングバーです。ルート遷移中に表示されます。ルーターから現在の `pathname`（およびオプションで `search`）を渡すと、それらが変化したときに完了します：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（デフォルト 100ms）により、高速な遷移時のちらつきを防ぎます。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="ja" />

`<Stepper>` は設定駆動型です。`steps` 配列を渡します（独立した `<Step>` コンポーネントはありません）：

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

デフォルトでは水平方向です。サイドステッパーにする場合は `orientation="vertical"` を渡してください。`StepperActions` と `useStepper` で「次へ／戻る／リセット」の連携を行えます。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ja" />

独立した `<Tab>` コンポーネントはありません。`{ value, label, content }` の `tabs` 配列を渡すか、`<TabPanel>` 子要素を組み合わせてください。`<Tabs>` は各パネルの `value` / `label` からタブストリップを構築し、アクティブなパネルを描画します。`onChange` には新しい値が直接渡されます。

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

コンポーネントの外部でアクティブ値の状態を管理する必要がある場合は、`useTabs` フックを使用できます。

非制御タブでは、有効な項目が選択されます。すべての項目が無効な場合、アクティブなパネルはありません。`value` が欠落しているか無効になっている制御タブでも、すべてのインラインパネルが非アクティブのままになります。読み取り専用のプレビューやハイドレーション待機中のビューでは、選択状態を制御された `value` と `onChange` で保持しつつ、初期コンテンツを無効化されたタブストリップの外部（または外部の `panelId` 経由）に描画し、タブを有効化した時点でその選択がアクティブになるようにします。`content` を省略してタブを外部パネルにリンクするには `TabItem` に `panelId` を渡し、`compactBelow`（`Breakpoint | number`）を設定すると、`ResizeObserver` でタブストリップのフレックススロット（`action` を除く）を計測してしきい値未満で `NativeSelect` に切り替えます。モード切り替え時にはフォーカスがスムーズに移行し、`onChange` を発火させずに選択状態が維持され、パネルのロールは `role="region"` に切り替わります（閉じられるタブはすべての幅でタブのまま維持されます）。

個別に閉じられるタブにするには、各項目に `closable: true` を設定し、`onClose(value)` を指定します。閉じるアイコンはそのタブの一部であり、タブにフォーカスがあるときに **Delete** キーを押すと閉じるリクエストが発生します。閉じるアイコンをクリックしても、非アクティブなタブは選択されません。`closeDisabled` は選択を有効にしたまま閉じる操作を停止し、`closeLabel` はローカライズされたアクセシブル名を提供します。同じオプションは `TabPanel` 子要素でも機能します。閉じる操作はあくまでリクエストであり、確認と削除、および制御モードでの選択更新は呼び出し側が管理します。削除後は次に利用可能なタブへフォーカスが移動し、最後のタブを閉じた場合は前のタブへ移動します。すべてのタブが削除された場合、呼び出し側は作成用コントロールまたは別の論理的な次のアクションにフォーカスを移す必要があります。デフォルトのタブは閉じられないままです。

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

コンテンツを `<ScrollSpyProvider>` でラップし、追跡対象の各領域を `<ScrollSpySection id="…">` でマークして、`useScrollSpy()` フック（`activeId`）から表示領域内のセクションを読み取り、独自のナビゲーションを駆動します。オールインワンの `<ScrollSpy items={…}>` ナビゲーションウィジェットはありません：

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

`activeId` を通じて、どのセクションが表示領域内にあるかを追跡します。ドキュメントページで使用されています。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ja" />

ルートが変更されるたびにウィンドウを先頭までスクロールします。ルーターから現在の `pathname` を渡してください：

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

ネイティブスクロールのクロスブラウザー向けスタイリングです。精密なポインター環境では、つまみ（thumb）は待機中に透明で、コンテナへのホバーまたは内部へのキーボードフォーカス時に表示されます。表示・非表示によってスクロールポートのサイズは変わりません。タッチ入力および強制カラーモードでは、ネイティブコントロールが見つけやすい状態に保たれます。

`autoHide` のデフォルトは `true` です。つまみを常時表示するには `autoHide={false}` を設定してください。`hideScrollbar` を指定すると、スクロール機能を維持したままバーを明示的に非表示にできます。共有 CSS ベースラインにより、入れ子になったオーバーフロー領域にも同じ動作が適用されます。

## 入力とフォーム {#input--form}

### `Field`（名前空間: `Field.Text`、`Field.Select` など） {#field}

<PrismExample example="field" hydrate="visible" locale="ja" />

`Field` は、react-hook-form と統合された入力コンポーネントの**名前空間**です。単一のポリモーフィックな `<Field>` 要素ではなく、`<Field.Text>`、`<Field.Select>`、`<Field.Number>` などを使用します。各フィールドは、周囲の react-hook-form の `FormProvider` から `name` をキーとして状態を読み取ります。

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

各テキストフィールドは、MUI の `TextField` の props を拡張し、さらに以下の props を持ちます。

| Prop | 型 | 備考 |
| ---- | ---- | ----- |
| `name` | `string` | react-hook-form のフィールドにマッピングされます（必須） |
| `rules` | `RegisterOptions` | フィールドごとの react-hook-form バリデーションルール |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI の `TextField` から継承されます |

フォームを [`<SchemaProvider>`](./forms.md) でラップすると、Zod スキーマのメッセージがフィールドに反映されます（i18n 対応）。フィールド単位で上書きする場合は `rules` を使用します。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ja" />

小さなステータス／カテゴリ表示用のチップです（HTML フォームの `<label>` ではありません）。ステータスピルには `color` と `variant` を組み合わせて使用します。`StatusLabel` と `BooleanLabel` はプリセットです。

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

独立したエントリーポイントは `@omnitron-dev/prism/components/label` です。バリアントは `soft`（デフォルト）、`filled`、`outlined`、`inverted` の 4 種類があります。色付きの `soft` ラベルは、テーマの paper サーフェス単体ではなく、paper サーフェス上に半透明の塗りを合成した背景色に対してコントラスト比を測定します。小さいテキスト向けに少なくとも 4.5:1 のコントラスト比を確保できるトーンを選択し、必要に応じて Prism の拡張トーナルスケールを使用します。これにより、ダークモードでトーナルロールが反転するプリセットにも対応できます。`inverted` ラベルは、白いサーフェスを基準にコントラスト比較を行います。

カラーはテーマの CSS 変数およびカスタムプレフィックスに引き続きバインドされます。適切なトーンを持たないプレーンな MUI パレットや、ブラウザ上でのみ解決可能なブランドカラーの場合は、セマンティックテキストカラーにフォールバックします。`sx` で見た目を上書きできますが、サーフェス色やテキスト色を変更する際は結果のコントラスト比を確認してください。色だけでなくテキストでも状態を示し、縮小・拡大されるビジュアライゼーション内でも判読しやすい文字サイズを維持してください。

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="ja" />

クリアボタン付きのデバウンス対応検索入力コンポーネントです。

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

`debounce > 0` を指定すると、ユーザーが入力を止めてから指定したミリ秒後に `onChange` が発火します（引数には生の文字列が渡されます）。呼び出し箇所ごとに `useDebounce` を組み込む手間を省けます。クリアボタンも内蔵されています。`aria-label` はプレースホルダーとは独立して入力欄のアクセシブル名を指定し、`clearTooltip` はクリアボタンのラベルを指定します。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ja" />

`<DateRangePicker>` は、`useDateRangePicker` フックで制御されるダイアログです。フックの戻り値をスプレッド構文でそのまま渡して使用します（日付は Day.js の値です）。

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

`variant` には `'input'`（デフォルト）または `'calendar'` を指定します。ダイアログをローカライズするには `translations` を渡します（これには、ダイアログを初めて開いた際にオンデマンドで読み込まれる `@mui/x-date-pickers` バンドル用の `loading`、`loadError`、`retry` も含まれます。読み込み中も Escape キーと Cancel ボタンは有効なままで、Apply はフィールドの読み込みとバリデーションが完了するまで待機します。読み込みに失敗した場合は、Retry コントロール付きの `role="alert"` バナーが表示されます）。また、`<DateRangeInput>`（2 つのフィールドを持つインラインフォームで、Enter または Space キーでダイアログを開き、読み込み中でも外部からの `startDate`/`endDate` の更新を同期します）もエクスポートされています。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ja" />

期間（「どのくらいの時間か」、TTL やタイムアウトなど）を入力するためのコンポーネントです。値は**秒単位**の期間です（`null` は永続／無期限を表します）。

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` は `number | null`（秒数）を受け取ります。単位の文字列をローカライズするには `labels` を渡してください。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ja" />

国旗アイコンと検索機能を備えた ISO 3166 国選択ドロップダウンです。**アセットフリー**で設計されており、利用側が `options` リスト（および必要に応じて `getFlagSrc` リゾルバー）を提供します。Prism 自体は国データをバンドルしません。

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

値および変更イベントで扱われるのは、小文字の ISO 3166-1 alpha-2 国コードです。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ja" />

TipTap ベースのリッチテキストエディタおよび読み取り専用レンダラーです。`toolbar` prop には**プリセット**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）または明示的な `{ items: [...] }` 設定オブジェクトを指定します（配列を直接渡す形式ではありません）。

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

変更はエディタのトランザクション時に同期的に通知されます。コストの高い永続化処理やプレビュー更新は、正規の下書きデータ側ではなくホスト側でデバウンスしてください。無効化されたツールバー項目は `disabled` を `ButtonBase` へ直接転送するため、利用できないコマンドは Tab ナビゲーションでスキップされ、アクティブ化できなくなります。また、`useToolbarState` は `canUndo` と `canRedo` を独立して評価するため、Undo スタックが空であっても Redo が無効になることはありません。

ルートでシンタックスハイライトや編集機能を必要としない場合にバンドルサイズを小さく保つには、次のようにインポートします。

- lowlight の文法定義や言語ピッカーをバンドルせずに、同じツールバープリセットと編集可能なプレーンコードブロック（コードブロックの language 属性は保持されます）を利用するには、`@omnitron-dev/prism/components/editor/plain` から `Editor` をインポートします。
- エディタの依存関係を取り込まずに読み取り専用の表示を行うには、`@omnitron-dev/prism/components/tiptap-renderer` から `TipTapRenderer` と `registerTipTapNode` をインポートします。

保存形式は TipTap の JSON ドキュメントであり、編集画面と表示画面の間で可搬性が高く、全文検索のインデックス化にも対応でき、生の HTML よりも安全です。（レンダラーのエクスポート名は `TipTapRenderer` です — 大文字の T にご注意ください。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ja" />

保存された TipTap ドキュメント、Markdown、または HTML を表示するには専用のエントリーポイントを使用します。コンテンツにハイライト表示されたコードが含まれる場合は、アプリケーションのエントリーポイントでスタイルシートを 1 回インポートしてください。レンダラーは受け取ったコンテンツに応じてフォーマットを自動的に選択します。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props には `content`、`compact`、`className`、`sx`、`markdownComponents`、および `routerLinkComponent`（内部リンクをクライアントサイド遷移に保つため、ルーター対応の `Link` を渡します）があります。

シンタックスハイライト用の文法定義を含めずに Markdown やサニタイズ済み HTML をレンダリングする場合は、`@omnitron-dev/prism/components/markdown-view` から `MarkdownView`（および `MarkdownProps`）をインポートしてください。これは `rehypeRaw` → `rehypeSanitize` → カスタムの `rehypePlugins` の順で処理を実行し、`rehype-highlight` を省きつつ `embeddedMedia="text"` とオプションの `math` をサポートします（`math` を有効にすると、`@omnitron-dev/prism/components/research/styles.css` とともに KaTeX を遅延読み込みし、`\$5` のような通貨表記を保護しながら `$...$`、`$$...$$`、`\(...\)`、`\[...\]` およびフェンス付き `math`/`latex`/`tex` ブロックを描画し、クリップボードへのコピー時にはクリーンな TeX をコピーします）。なお、`content-renderer` 内の `Markdown` は `MarkdownView` にシンタックスハイライトを加えてラップしたものであり、同じ `math` prop を共有しています。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ja" />

`Cmd+K` スタイルのコマンドパレットです。`triggerKey`（デフォルトは `'k'` とプラットフォームのメタキーの組み合わせ）によって開閉状態を自己管理するため、`actions` を渡すだけで利用できます。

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

各アクションは `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }` の形式です。タイトルとキーワードによるあいまい検索に対応し、矢印キーと Enter で選択、Esc で閉じます。制御コンポーネントとして使う場合は `open` と `onOpenChange` を渡してください。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ja" />

管理テーブルの上部に配置するフィルターツールバーで、`search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` の各フィルター種別に対応しています。状態は一元管理されており、`filters`（`FilterConfig[]`）を宣言し、単一の `values` オブジェクトを保持して、1 つの `onChange` で更新します。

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

各フィルターは `{ key, type, label, options?, … }` の形式です。このモジュールでは、管理テーブル画面向けに `AdminDataTable`、`StatusChip`、`AmountCell` もエクスポートしています（ルートチャンクにフィルターツールバー全体やアイコンバレルを含めないようにするには、`@omnitron-dev/prism/components/admin-filters/admin-data-table` から `AdminDataTable` のみを、`@omnitron-dev/prism/components/admin-filters/status-chip` から `StatusChip` のみを個別にインポートすることもできます）。`AdminDataTable` に `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）を渡すと、行選択チェックボックスや選択件数のアナウンスをローカライズできます。（なお、`<AdminFilters>` というエクスポートや、組み込みのビュー保存機能はありません。）各コントロールは利用可能な幅の中で折り返されます。`search` フィルターは余白を埋めるように伸長し、セレクトや範囲指定のコントロールはオーバーフローする前に縮小します。1 つのツールバーにつきデバウンス付き検索フィールドは 1 つだけ使用してください。

日付範囲は `<key>From` と `<key>To` に、数値範囲は `<key>Min` と `<key>Max` に格納されます。日付範囲を更新すると、他のフィルター値を保持したまま両端の値が 1 回の `onChange` で通知されます。`<FilterToolbar>` に `dateRangeTranslations` と `dateRangePickerTranslations` を渡すと、`date-range` の入力欄とカレンダーポップオーバーをローカライズできます。また、`date-range` エントリーごとに `placeholder` を指定すると、共通の日付範囲プレースホルダーを上書きできます。数値の `0` を含め、片側のみが指定された範囲もアクティブなフィルターとして扱われ、リセット可能です。`onReset` を使用すると、ホスト側で独自のデフォルト値を復元できます。

## レイアウトとユーティリティ {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="ja" />

サイドパネル — left、right、top、bottom に対応します。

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

left/right アンカーには `width` を、top/bottom アンカーには `height` を使用します（プリセットの `size` prop はありません）。`variant` prop でバリエーションを指定します。
- `temporary`（デフォルト） — オーバーレイ表示され、背景クリックで閉じます
- `persistent` — コンテンツを押し出します
- `permanent` — 常に表示されます

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ja" />

縦積み（vertical-stack）のコンテンツラッパーです（一貫したセクション `gap`、オプションの `fill` を備えています）。タイトルやパンくずリストのヘッダーはレンダリング**しません** — 上部に `<Breadcrumbs>` と見出しを組み合わせるか、レイアウトを使用してください。パンくずリストには、上記の独立した `<Breadcrumbs>` コンポーネントを使用します。

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ja" />

ページ一覧には `DocSidebar` を、現在のページ内の見出しには `DocSectionNav` を使用します。各ページには安定した ID と `href` を指定し、別タブで開けるようにしてください。現在のページ ID を `activeId` として渡します。トピックをグループ化するだけの章には `children` を指定し、`href` を省略します。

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

静的な Lumen レイアウトでは、`DocSidebar` が現在のページの初期化処理を自動的に登録します。カスタムのインデックスでも同じ動作を利用できます。ルート要素をスクロール可能な `nav` または `aside` の**内側**に配置し、サーバーとクライアントで安定したタイトルおよび先頭項目 ID を使用してください。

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

Lumen はドキュメントごとに 1 つの初期化処理を収集します。これはキーボードフォーカス、サイドバー内のフラグメントターゲット、および閲覧者の手動スクロールを尊重します。収集用レンダラーが存在しない場合や無効化されている場合、サーバーフックは空のオブジェクトを返します。スクリプトが無効な環境でも、現在のリンクはマークされたまま利用可能な状態を保ちます。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ja" />

`<Accordion>` は設定駆動型です — `items` 配列を渡します（`<Accordion.Item>` のような子コンポーネントはありません）。デフォルトでは 1 つのパネルのみ開きますが、`multiple` を渡すと複数のパネルを同時に開けます。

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

項目の形状は `{ id, title, subtitle?, content, icon?, disabled? }` です。便利なラッパーである `<SimpleAccordion>` もエクスポートされており、SSR とハイドレーションの間で外側のディープリンク用 `id` をそのまま維持しつつ、`AccordionSummary` に決定論的な `useId()` ベースの `id` と `aria-controls` を割り当てます。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ja" />

`animate` モジュールは、アニメーション付きグラデーションボーダーを備えた `Box` である `AnimateBorder` と、framer-motion の機能を遅延読み込みするプロバイダーである `MotionLazy` をエクスポートします（汎用的な `<Animate type="fade-up">` のようなエントランス用ラッパーはありません）。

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

SVG をインライン化し、CSS マスクによって色を適用します（デフォルトでは `currentColor` を使用します — `sx` 経由のテーマトークンなど、任意の CSS カラーを渡せます）。

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

色ごとのコピーを書き出すことなくアイコンに着色できます。

### 設定ドロワー — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ja" />

アプリ内設定ドロワー（テーマモード、レイアウト、カラープリセット）です。アプリを `<SettingsProvider>` でラップし、`<SettingsDrawer>` を 1 度マウントして、`useSettingsDrawer` フック経由で開きます — `open`/`onClose` props を持つ単一の `<Settings>` コンポーネントはありません。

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

状態は Prism 設定ストア（`@omnitron-dev/prism/state` の `useSettingsStore`）によって管理され、localStorage に永続化されます。`<SettingsDrawer>` に `labels`（`title`、`reset`、`resetSettings`、`closeSettings`、`close`、`mode`、`colorMode`、`light`、`dark`、`system`）を渡すことで、ドロワーの見出し（paper の `aria-labelledby` に紐付けられます）、パネルコントロール、およびテーマモード名をローカライズできます。

### 変更履歴 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ja" />

変更履歴のフィードをレンダリングします（単一の `<Changelog>` コンポーネントはありません — `<ChangelogTimeline>` の中に `<ChangelogEntry>` の子要素を組み合わせて構成します）。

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

- **フォーカス管理** — モーダルやドロワーでの `useFocusTrap`、閉じた際の `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **キーボードナビゲーション** — メニュー、タブ、ステッパー、コマンドパレット、ライトボックスにおける完全な対応。
- **ARIA ロール** — 適切な `role` / `aria-*` 属性。
- **スクリーンリーダー用テキスト** — アイコンのみのボタンや状態付きインジケーター向けの `srOnly` スタイルヘルパー、`SkipLink`、および `announceToScreenReader`（`@omnitron-dev/prism/core`）。
- **モーションの軽減** — アニメーションは `prefers-reduced-motion` を尊重します。

ボタン、入力欄、セレクトは MUI v9 のアクセシビリティ基盤を継承しており、標準で WCAG 2.1 AA に準拠しています。

## Ref（React 19） {#refs-react-19}

すべての prism コンポーネントは、標準の `ref` prop を通じて基盤となる DOM 要素を公開します。React 19 では `ref` が props 経由で直接渡されるため、経由すべき **`forwardRef` ラッパーは存在せず**、利用側の呼び出し元でも `React.forwardRef` は不要です。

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

命令型ハンドル（imperative handle）を公開するコンポーネントでは、props インターフェースの `ref?: Ref<HandleType>` フィールドにハンドル型を付与します — 呼び出し側の使い勝手は同じで、利用側で `useImperativeHandle` の定型コードを書く必要はありません。

## MUI v9 の slot props {#mui-v9-slot-props}

スロットを持つコンポーネント（`<TextField>`、`<Select>`、`<Autocomplete>` など）について、prism は MUI v9 の `slotProps` API を再エクスポートしています。従来の `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 形式も後方互換性のために引き続き動作しますが、MUI v9 の開発モードでは非推奨警告が出力されます — 該当する利用箇所を変更する際に、`slotProps={{ input: { … } }}` などへ移行してください。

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

以下のコントロールにはコンポーネントバレルを使用してください。マップやリサーチエディターなど大規模な機能向けの専用エントリーポイントは、[パッケージインデックス](../../reference/api-index.mdx)に記載されています。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## その他のエクスポート {#also-exported}

これらは `@omnitron-dev/prism/components` からエクスポートされていますが、ここには個別項目がなかったものです。架空の例ではなく実際のシグネチャとともに記載しています — これまで不足していたのは、これらが存在することの明記です。

### リストとレイアウト {#lists-and-layout}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | `@tanstack/react-virtual` 上のウィンドウ化リストです。マウント時に行を計測するため、**可変長の高さをそのまま扱え**、行が展開されてもスクロールが崩れません。キャッシュされた行の計測結果がスクロールや無関係な親の再レンダリングをまたいで保持されるよう、`getKey` は安定させ、並び替え時には新しい `items` 配列を渡してください。Dialog 内など親の高さが制限されていない場合は `maxHeight` を設定します（自動高さのビューポートが表示されたままになるよう、`'strict'` ではなく `contain: 'content'` を適用します）。`onEndReached` は `loadMoreThreshold` に対する実際のスクロール距離を計測し、しきい値到達ごとに 1 回発火します（末尾に追加された後も範囲内に留まる場合は再度発火します） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 各直接の子要素をグリッドセルでラップします |
| `ContentRoot` | styled `div` | コンテンツレンダラーが描画先とするタイポグラフィコンテナです |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | オプションのコンパクトレールを備えた[ドキュメントナビゲーション](#doclayout)です |

### コンテンツ {#content}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown`（`@omnitron-dev/prism/components` および `content-renderer` に収録）はシンタックスハイライトを追加します。`MarkdownView` は `@omnitron-dev/prism/components/markdown-view` からの**み**エクスポートされ（`@omnitron-dev/prism/components` には含まれません）、ハイライト用文法なしでサニタイズ済みの Markdown と HTML をレンダリングします。どちらも遅延読み込みされる KaTeX 用の `math` を受け取ります |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | ピッカーのデータセットを読み込まずにセットから 1 つの絵文字を表示します（独立したサブパス `@omnitron-dev/prism/components/emoji`、Twemoji SVG の失敗状態は `native` グリフごとに分離されます） |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` で使用されている国旗アイコンです |
| `ImageWithDefault` | `(props: ImageProps)` | ソースの読み込みに失敗した際にアイコンへフォールバックする `<Image>` です |

### フィードバックとオーバーレイ {#feedback-and-overlays}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | ページ端ではなくフロー内に配置するアラートです。フォームエラーについては[フォーム](./forms.md)の方針を参照してください |
| `SimpleSnackbar` | `{ … }` | プロバイダーなしのスナックバーです — 上位に `<PrismProvider>` が存在しないサーフェス向けです |
| `CustomPopover` | `{ … }` | `usePopover()` の対象として設計されたポップオーバーです |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | オーバーフロー件数表示付きの重なり合うアバター群です |

### チャート {#charts}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | チャートとは別に単体でも使用できる凡例行です |
| `ChartLoading` | `{ sx, className, type }` | チャート形状のスケルトンです |

### ナビゲーションの内部構成 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal`、および `NavSectionMini` がナビゲーション API であり、上記で説明しています。これらを構成するパーツ — `Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader` — もエクスポートされており、4 つのプリセットではカバーされないナビゲーション形状をプロジェクトで構築できるようになっています。これらを使用するのはそのような場合のみにしてください。アクセシビリティの挙動はプリセット側に組み込まれています。

### その他のページ {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker`、および `MapCoverageLayer` には専用ページ [マップ](./maps.md) があります。`Field.*` 入力コンポーネントについては[フォーム](./forms.md)に記載されています。

## リサーチドキュメント {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

`@omnitron-dev/prism/components/research` は、ソースを保持する Markdown → 型付きドキュメント → React の変換パスを追加します（また、スタンドアロンの `ResearchDiagram` もエクスポートしており、`embeddedMedia?: 'inline' | 'text'` をサポートして、Mermaid を読み込む前に厳格なテキストのみのフローチャートを受け入れつつ、Mermaid 以外のエンジンはソースブロックとして保持します）。`@omnitron-dev/prism/components/research/styles.css` を一度インポートしてください。GFM、安定した Unicode 見出しアンカー、アドモニション、タブ、KaTeX、および厳格な Mermaid 図をサポートします。`parseResearchMarkdown(source, documentId)` はドキュメントツリー、見出しアウトライン、診断情報を返し、ノード属性にはソース位置が保持されます。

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

数式には `$...$` / `$$...$$`、図には `mermaid` フェンス、登録済みウィジェットには `{"type":"quantity","version":1,"props":{"value":3}}` を含む `prism` フェンスを使用します。`:::note`、`:::warning`、およびネストされた `:::tab{label="..."}` を伴う `:::tabs` はディレクティブ構文を使用します。カスタムウィジェットは、明示的でバージョニングされた Prop バリデーションを備えた通常のホスト所有 React コンポーネントです。ソースから JavaScript をインポートしたり、コンポーネントを登録したり、アクセス権を付与したりすることはできません。レジストリはプロセス全体の状態ではなく、各ドキュメントに属します。`TipTapRenderer` は `nodeRenderers` と `inheritRegisteredNodes` も公開しています。既存のグローバル登録はデフォルトで引き続きサポートされますが、`ResearchDocument` では継承が無効化されます。

生の HTML や未サポートの構文は、ソース診断情報とともに不活性なまま保持されます。未サポートの図表エンジンはそのソースを保持し、Pintora が Mermaid として解釈されることはありません。TeX は trust を無効にし、展開およびサイズの制限付きで実行されます。Mermaid のソースからレンダラー設定を変更することはできません。レンダリングされた SVG はサニタイズされ、独立した SVG 画像として表示されるため、ドキュメント制御下の CSS をページに挿入することなくレイアウトスタイルを保持できます。アクティブ要素とリンクは除去され、ブラウザの画像境界によってスクリプト実行と外部リソースが遮断されます。テーマ変更は直列化されます。図は本来の幅まで中央揃えになり、狭い画面では横スクロールする前に 75% まで縮小されます。カスタムレンダラーでは、`@omnitron-dev/prism/components/doc-layout` の `diagramMediaStyle(viewBox, fit)` と `useDiagramFontRevision(fontFamily)` を再利用できます。明示的な `{#id}` 見出しアンカー、名前空間付きフラグメントリンク、および Docusaurus スタイルのコールアウト（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、余分なコロンによるネストされたコールアウト、対応する閉じのないリテラル開始行、コード/数式/生 HTML 内のそのままのフェンス、完全な HTML コメントまたは単純な対になった `<div>` の直後のコールアウト）を使用するコンテンツをレンダリングする場合は、`sourceProfile="docusaurus"` を渡してください。信頼できないメッセージやプライベートメッセージのレンダリングでは、`@omnitron-dev/prism/components/content-renderer` の `Markdown` と `@omnitron-dev/prism/components/markdown-view` が `embeddedMedia="text"` をサポートしており、通常のリンクをクリック可能なまま維持しつつ画像の説明を表示できます。ソース / AST / ブロック / エッジの制限は受け入れる入力量を制限するものであり、**実行時間を制限するものではありません**。Mermaid はブラウザのメインスレッド上で動作します。ホスト所有のウィジェットは、ホスト側のアクセシビリティ、リソース、ネットワーク、および権限ポリシーを独自に遵守する必要があります。このレンダラーは表示機能を提供するものであり、証明検証やドメイン固有の証明セマンティクスを提供するものではありません。不変のリビジョン識別子、ダイジェスト検証、認可、および公開はホスト側が所有します。不明なブロックや失敗したブロックは、検証成功を装うのではなく元のソースを保持します。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

Tiptap/ProseMirror を使用し、`ResearchDocument` と同じ Markdown、数式、図表、およびウィジェットのコントラクトに従うブロック指向の科学技術エディターです。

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

`initialSource` は意図的に初期値専用となっており、キーストロークごとに制御される文字列ではありません。別の版を読み込む場合や競合を明示的に解消する場合は、React の `key` を置き換えてください。`onChange` は同期的な不変オブジェクト `ResearchSnapshot`（`format`、`blocks`、`getSource()`）を受け取るため、保存操作はデバウンスされた更新を待ちません。内部の ProseMirror JSON ではなく、返された Markdown を永続化してください。リビジョン、認可、保存リクエスト、競合解決、およびコラボレーションはホスト側が所有します。

| Prop | 用途 |
| ---- | ---- |
| `initialSource` | 初期 Markdown。変更されていないブロックについては元のソースが保持されます。 |
| `onChange` | トランザクションのスナップショット。アプリケーション全体の再レンダリングを避けるため、最新のスナップショットを ref に保持してください。 |
| `ref` | `getSnapshot()`、`focus()`、および `getCaretOffset()`（`number \| undefined`）。 |
| `readOnly` | コントロールと編集領域の両方をロックします。 |
| `maxSourceLength` | UTF-16 コード単位でのソース長の上限。リサーチパーサーのグローバル上限によって制限されます。 |
| `labels`, `previewLabels` | エディターコントロールおよび共有の科学技術プレビュー用ラベル。 |
| `widgets` | 明示的でスコープ付きの `ResearchWidgets` レジストリ。 |
| `insertions` | ホストから供給される追加の `{ id, label, source, keywords? }` ブロックレシピ。 |
| `blockControls` | コンテキストに応じた単一のブロックガターを表示します（デフォルトは `true`）。非表示の場合でもキーボードコマンドは利用可能です。 |
| `className`, `sx` | テーマ互換の表示カスタマイズ。 |

空の段落で `/` を入力すると挿入パレットが開きます。見出し、リスト、タスクリスト、コード、インライン数式、および単純な GFM テーブルは編集可能な構造を持ちます。ブロック数式、図表、登録済みウィジェット、および未サポートの構文は、科学技術プレビューとソースダイアログを備えたアトミックブロックとして元のソースを保持します。コンテキストガターでは、ホバー中または選択中のブロックに対して挿入操作とブロックメニューを提供します。グリップをドラッグして並び替えることができ、タッチデバイスではメニューを使用できます。Ctrl/Command + Alt + Up/Down で、ポインターを使わずに現在のブロックを移動できます。これら 3 つの操作経路はいずれも ID ベースの ProseMirror トランザクションを共有し、古い ID を拒否して、移動した段落内のカーソル位置を保持します。個々の離散的なブロック操作は、前後のタイピングとは切り離された独立した元に戻す（Undo）ステップになります。`blockMenu` と `dragBlock` のラベルはローカライズ可能です。ドキュメントに対してマウントされるガターは 1 つだけであり、科学技術コンテンツが 2 つ目の編集可能な DOM ツリーにコピーされることはありません。ドキュメント全体およびブロックソースの編集は明示的な操作です。`readOnly` に切り替えると、開いている編集ダイアログが閉じられ、トランザクションコマンドがロックされます。未サポートのテーブル結合（span）や上限を超える操作は、暗黙的に平坦化や切り詰めを行うのではなく拒否されます。ProseMirror フィルターがドキュメント、ブロックソース、またはリンク編集のトランザクションを拒否した場合、エディターは `source_rejected` を発生させ、ユーザーの入力内容を保持したままダイアログを開いた状態に保ちます。

変更されていないブロックは元の改行コードと構文を保持します。編集されたサポート対象ブロックは、Markdown エスケープを伴ってシリアライズされます。これはあらゆる編集後の完全なバイト単位での保持を保証するものでは**ありません**。HTML クリップボード経由の貼り付けは通常の Markdown を正規化する場合があります。数式アトム、不透明な科学技術ソース、およびサポートされている書式は保持されます。参照形式のリンク、整列されたテーブル、および不明な構文は、破壊的な近似変換を行うのではなくソースブロックのまま維持されます。セッションブロック ID は安定した公開 ID や引用 ID ではないため、不変の版識別子とソースロケーターはアプリケーション側のモデルで管理してください。

科学技術プレビューはビューポート付近で有効化されます。React はトランザクションごとに親ドキュメントを再レンダリングせず、変更されていないブロックのシリアライズ結果は不変の ProseMirror ノード単位でキャッシュされます。シリアライズと構造検証には依然としてドキュメントサイズに比例したコストがかかり、React ノードビューにもコストが発生します。ブラウザの入力遅延はパースやシリアライズとは切り離して計測してください。定数時間での編集や任意のドキュメントサイズに対する保証は行われません。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

型付きナレッジリレーション向けの構成可能な React Flow サーフェスです。データモデルは React Flow のノード座標から独立しています。リレーションは、順序付けられた名前付きの入出力オカレンス（occurrence）を持つファーストクラスのノードであり、無関係なペアワイズエッジへと平坦化されることはありません。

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

このコンポーネントはリレーションの意味を保証するものではありません。それが引用、仮説、導出、あるいは別のリレーションのどれを表すかはホスト側が決定します。異なる役割で重複して参加するエンティティも保持され、循環（サイクル）も許可されます。入力バリデーションでは重複した ID と未解決参照（dangling references）が拒否されます。エンティティ ID とリレーション ID は独立した名前空間を持ちます。

| Prop | 用途 |
| ---- | ---- |
| `data` | エンティティとリレーションを含む `KnowledgeGraphData`。 |
| `visibleBudget` | 表示可能なエンティティ + リレーションノードの最大数。デフォルトは 300。 |
| `labels` | ローカライズされたコントロール、操作説明、および診断メッセージ。 |
| `onSelect` | エンティティまたはリレーションの選択（選択解除を含む）。 |
| `layout` | `KnowledgeProjection` に対してホストから供給される座標。 |
| `onLayoutChange` | ドラッグ後の視覚的な座標。セマンティックグラフの変更ではありません。 |
| `renderDetails` | 選択されたオブジェクト向けのホスト側インスペクター。 |
| `height` | マップの高さ。デフォルトは 560px。 |
| `edgeLabelGap` | 計測されたロールラベルとノード間のキャンバス空間上の最小間隔。デフォルトは 8。 |
| `edgeLabelMaxWidth` | 折り返し前の最大ラベル幅（キャンバス単位）。デフォルトは 240。 |
| `className`, `sx` | スタイリングおよびテーマ統合。 |

検索可能なインデックスとマップは選択状態を共有します。展開コントロールはアクセシブルな全画面ワークスペースを開き、そのダイアログは選択状態とレイアウトを保持したまま表示中のグラフタイトル（`aria-labelledby`）からアクセシブル名を取得します。Escape キーまたは折りたたみボタンでダイアログを閉じ、展開ボタンにキーボードフォーカスを戻します（`labels.title`、`labels.expand`、および `labels.collapse` でこれらのコントロールをローカライズできます）。キーボードで操作可能なインデックスコントロールとリストビューが、空間ナビゲーションの代替手段を提供します。制限付き近傍（bounded neighbourhood）では、リレーションはそのすべての端点とセットでのみ受け入れられます。省略されたリレーションは UI 上で明示的に報告されます。大規模なグラフはユーザーが近傍を選択するインデックスから開始するため、そのビュー上にエッジが表示されていなくても関係が存在しないことを意味するわけではありません。認可済みのデータのみを渡してください。この表示バジェットはアクセス制御、ストレージ制限、またはサーバーサイドページネーションの代替ではありません。デフォルトのグリッドは決定論的な初期レイアウトであり、因果関係の順序を表すものではありません。座標を供給する際は `entityNodeId` と `relationNodeId` を使用してください。

ロールラベルは単一の計測済み配置レイヤーを共有します。重複して参加するエンティティを含め、順序付けられたすべてのオカレンスは完全なテキストと ID を保持します。Prism はレンダリングされたラベルボックスを計測し、長いロール名を折り返して、他のラベルやノードと重ならない位置にボックスを配置します。位置がずらされたラベルには、自身のパスの中点へ向かう点線の引き出し線が表示されます。この配置は計測されたジオメトリに対して決定論的であり、大域的に最小なレイアウトを保証したり、位置によって意味的な優先度を符号化したりするものではありません。

このコンポーネントは、パス、テキスト、フォント、またはノードの寸法が変更されると配置を再計算します。パンとズームは同じワールドジオメトリを変換します。フィットコントロールはノード境界の外側にあるラベルも含めて表示範囲に収め、その後の編集でもユーザーのビューポートが保持されます。受け入れられたすべてのエッジはマウントされたまま維持されるため、ビューポートカリングによってロールが暗黙的に破棄されたり配置が変化したりすることはありません。なお、`visibleBudget` は受け入れられる接続射影（incidence projection）を引き続き制限します。線を選択すると、そのリレーションと順序付けられた完全なポートリストを確認でき、検索可能なインデックスもキーボード操作の代替手段として引き続き利用できます。フォーカスを保持したままネストされた近傍ナビゲーション（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）を管理するには、`@omnitron-dev/prism/components/knowledge-graph` の `useKnowledgeNavigation` を使用してください。

### エンジンの選定とスコープ {#engine-choices-and-scope}

科学技術向けエディターは既存の Tiptap/ProseMirror スタックを拡張しており、互換性のない第 2 のドキュメントモデルを導入しないようにしています。BlockNote は ProseMirror 上に既製のブロック体験を提供し、Lexical は別のエディター状態およびプラグインシステムを提供し、Slate/Plate、Milkdown、Editor.js、Quill はそれぞれ異なる統合コントラクトを備えています。このワークロードに対して自動的に高速になるものはどれ一つありません。選択したアプローチでは、Prism のホスト主導の MUI デザイン、Markdown の保持、および科学技術レンダリングを単一のコントラクトにまとめています。トランザクションの購読と分離された React レンダリングは、Tiptap の[パフォーマンスガイダンス](https://tiptap.dev/docs/guides/performance)を参考に設計されています。

検査可能なインタラクティブ関係図には React Flow を使用しています。安定したノードコンポーネント、メモ化されたプロジェクション、および境界付きビューは、React Flow の[パフォーマンスガイダンス](https://reactflow.dev/learn/advanced-use/performance)に基づいています。実際のスケールを計測したうえで集約オーバービューを表示する場合は、Cytoscape や Sigma などの Canvas レンダラーや WebGL レンダラーもホストレベルの選択肢として残されています。現在のコンポーネントは、無制限の 100 万ノード対応キャンバスやセマンティック推論エンジンではありません。どちらのコンポーネントも、アプリケーション所有のラベル、データ、ポリシー、拡張レジストリに対応しており、特定のドメインバックエンドを必要としません。

Prism のリサーチエディターは、オープンな Tiptap/ProseMirror コア上に独自実装されたインターフェースであり、有料の Tiptap Notion テンプレートは含まれていません。ブロックの操作スタイルはストレージ形式でも証明モデルでもありません。リアルタイム共同編集、永続的なブロック識別子、オフライン下書き、ドメイン固有のセマンティックコマンド、および証明検証には明示的なホストプロトコルが必要であり、ブロックコントロールによって暗黙的に提供されるものではありません。ブラウザー受け入れテストスイートでは、実際のドラッグ操作、キーボード移動、狭幅のダークレイアウト、アクセシビリティ、および正確なシリアライズ済みソーススナップショットを網羅しています。また、別個の 2,000 ブロック入力サンプルで beforeinput-to-animation-frame のタイミングを記録していますが、これらはローカルの診断計測値であり、実環境（フィールド）の INP や最速のエディターであることを主張するものではありません。

### その他のエクスポートコンポーネント {#additional-exported-components}

| コンポーネント / ヘルパー | エントリーポイント | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 検索可能な絵文字セレクター（約 80 kB gz のデータセット。ルートスコープに限定するためサブパス経由でインポートしてください） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | ピッカーの検索カタログを含まない単一絵文字グリフレンダラー |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | シンタックスハイライト用文法を含まないサニタイズ済み Markdown + HTML レンダラー（遅延読み込み KaTeX 用の `math` をサポート） |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | アスペクト比対応画像およびアクセシブルなアバター／バナー操作ボタン（`CameraIcon`、`dimEmpty`、`dragging`） |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | 日付／時刻ピッカーやエディターバンドルを含まない独立したファイルアップロード用フォームフィールド |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | `<Dialog scroll="paper">` 向けの、`sm` 未満で再利用可能なモバイルボトムシートスタイル |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | アイコンや削除コントロールを縮小させずに、スペースなしの長いラベルを折り返すためのオプトインチップスタイルヘルパー |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | `embeddedMedia="text"` のテキストフローチャート許可リストを備えたスタンドアロン Mermaid 図ブロック |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | MapLibre コントロール周辺での優先順位順・重複回避マップラベル配置 |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | エディター依存関係を含まない読み取り専用の構造化 TipTap 表示 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 識別可能な SVG シェイプを備えたアクセシブルな共通範囲数値比較テーブル |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | フォーカス保持機能を備えたアクセシブルな不透明カーソルページネーションバー（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | サーバー非依存の正確な小数およびコイン金額フォーマットヘルパー（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | React や MUI に依存しないサーバー非依存の更新モニターファクトリー |
| `<Rail>` | `@omnitron-dev/prism/components` | レスポンシブな `itemWidth` とホバー対応スクロール矢印を備えた CSS スクロールスナップ水平アイテムレール |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | `<time>` ツールチップ付きで `later` → `soon` → `urgent` → `overdue` へと遷移するロケール対応カウントダウンステータスチップ |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | レイアウトを保持するローディング状態を備えた折りたたみ可能な `tile`/`banner`/`compact` 配置スロット |
| `useAccordion` | `@omnitron-dev/prism/components` | 制御／非制御アコーディオン状態ヘルパー |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令型バウンダリトリガーおよびスタックフレーム解析ヘルパー |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown スポイラープラグインおよび HTML↔Markdown 変換ヘルパー |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | カスタマイズ可能な TipTap ツールバープリミティブおよび拡張機能 |

## オプトインによるコンポーネントインポート {#opt-in-component-imports}

Console は専用のパッケージエントリーポイントを通じてコンポーネントをインポートします。公開ビルドでは各エントリーに JavaScript と型宣言の両方が含まれているため、アプリケーションはマップやリッチテキストエディターを読み込むことなく、ナビゲーション、フィードバック、データテーブルを使用できます。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下のコンポーネントグループは個別にインポート可能です。

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer`（さらに `content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 向けの専用 `*/styles.css` スタイルシートサブパスもあります）。

`PrismProvider` とそのコアフックには `@omnitron-dev/prism/core`（または `stylis-plugin-rtl` なしの固定 LTR アプリケーション向けには `@omnitron-dev/prism/core/ltr`）、軽量な MUI v9 プリミティブと `PrismDatePicker` には `@omnitron-dev/prism/ui`、レイアウト構成には `@omnitron-dev/prism/layouts`、ストアには `@omnitron-dev/prism/state`、RPC と認証ガードには `@omnitron-dev/prism/netron` を使用し、クライアント UI の依存関係を避ける場合はサーバー非依存の `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` を使用してください。ルートバレルも引き続き互換性を保ちますが、オプトインインポートを使用することで利用側が依存関係グラフをより厳密に制御できます。

## 関連項目 {#see-also}

- [ブロック](./blocks.md) — コンポーネントから構築されたフルページ複合体
- [レイアウト](./layouts.md) — シェルコンポーネント
- [フォーム](./forms.md) — `<Field>` とスキーマ駆動フォーム
- [フックカタログ](./hooks-catalog.md) — 全 55 個の React フック
- [テーマ](./theme.md) — カラー、タイポグラフィ、ダークモード
