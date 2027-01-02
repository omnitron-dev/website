---
sidebar_position: 2
id: "ja/frontend/prism/components"
slug: "/ja/docs/frontend/prism/components"
title: "コンポーネントカタログ"
description: "Prism に含まれるウィジェットのコンポーネント別リファレンスです。"
locale: "ja"
canonicalId: "frontend/prism/components"
canonicalSha256: "cb4d08c7a2b727eb"
---

# コンポーネントカタログ {#components-catalog}

目的のタスクを選び、サンプルを試したうえで **Source code** を開いて TypeScript を確認できます。
このリファレンスは JavaScript を無効にした状態でも閲覧できます。

| タスク | 参照先 |
| --- | --- |
| エラーの説明や進行状況の表示 | [ステータスとフィードバック](#status--feedback) |
| 下書きを失わずに再読み込みを案内する | [更新通知](#update-notices) |
| レコードの表示 | [データ表示](#data-display) |
| 画面間の移動 | [ナビゲーション](#navigation) |
| 入力の収集 | [フォーム](#input--form) |
| ページの配置 | [レイアウトユーティリティ](#layout--utility) または [ページレイアウト](./layouts.md) |
| ドキュメントワークスペースの組み立て | [ドキュメントレイアウト](#doclayout) または [リサーチワークスペース](./research.md) |

画面セクション全体を構成するには[ブロック](./blocks.md)を使用してください。
コンポーネントを組み込む前に、[インポート](#per-component-subpaths)と[キーボード操作](#accessibility--across-the-catalog)を確認してください。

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
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | アイコンと色を決定します |
| `title` | `ReactNode` | — | 太字の先頭行です |
| `onClose` | `() => void` | — | 閉じるボタンのコールバック（`closable={true}` の場合のみ閉じるボタンを描画します） |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 視覚的な強調度です |
| `icon` | `ReactNode \| false` | （自動決定） | 上書きします（非表示にする場合は `false`） |
| `closable` | `boolean` | `false` | 閉じるボタンを表示します（`onClose` でボタンを描画するために必要です） |

**`<FormAlert>`** は**インライン**のフォームエラーを表示するための標準サーフェスです
（toast/snackbar は一時的なバックグラウンドイベント専用です）。デフォルトは
`severity="error"` で、メッセージは **children** として渡します（`error` prop
はありません）。`react-hook-form` と組み合わせて使用します：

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

新しいビルドが配信されてもエディターをマウントしたまま維持します。アプリケーションごとに
1 つのモニターを作成し、ルーターの上位に通知を描画してください。リーダーは
アプリケーション側で用意します。この例では、サーバーが `/build.json` に
`{ "version": "…" }` を公開し、HTML には対応する `<meta name="build">` が含まれています。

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
ブロッキング応答を有効にする前に、各状態をどのように表示するかを決定してください。

| スナップショット | ユーザーに表示される内容 | 変化するタイミング |
| --- | --- | --- |
| `current` | 通知なし | 最初の読み取り前の初期サーバースナップショットでもあります。 |
| `scheduled` | ノンブロッキングのお知らせ | 任意の `checkAt`（エポックミリ秒）で再度の読み取りを要求します。その時刻に達しても保留は開始されません。 |
| `holding` | 必須の `title` を持つモーダル | 検証済みステータス、または認証されたメンテナンス拒否後の `updates.hold(data)` によって遷移します。 |
| `unconfirmed` | ブロッキング通知が開いたままになる | 保留中に読み取りが失敗したか、接続が失われた場合です。`updates.refresh()` を提供してください。 |
| `available` / `load-error` | 提供したアクション付きのノンブロッキング通知 | 異なるビルドまたは Vite プリロードエラーが発生した場合です。リソースエラー単体では更新を証明できません。 |

`useUpdateMonitor` はコンポーネントのライフサイクルに合わせてオブザーバーを開始および解放します。
デフォルトのポーリング間隔は通常時が 60 秒、ブロック中が 5 秒です。
読み取りは 5 秒でタイムアウトします。非表示またはオフラインのタブはポーリングを停止し、
復帰時に再確認します。読み取りの失敗単体では保留を解除できません。モーダルの背後に
フォームをマウントしたままにしてください。Escape キーや背景クリックではモーダルを
閉じられません。モニターがタブをリロードしたり、ユーザー操作を再試行したりすることはありません。
React や MUI を読み込まずに初期ブートストラップモジュールやサーバー中立のコードで
モニターを初期化するには、`@omnitron-dev/prism/update-monitor` から
`createUpdateMonitor`（およびその型 `UpdateMonitor`、`UpdateMonitorOptions`、
`UpdateObservation`、`UpdateSnapshot`）をインポートしてください。これは
`useUpdateMonitor` と `UpdateNotice` を UI エントリー内に留めたまま、
`@omnitron-dev/prism/components/alert` と完全に同じファクトリをエクスポートします。
[Console で失敗したルートを処理する方法](../../omnitron/console.md#publishing-console-updates)もあわせて参照してください。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` は `<NotificationCenter>` もエクスポートしています。
これは Console や共同リサーチワークスペースで使用される、キーボード操作に対応した
通知ダイアログです。ダイアログを開いても項目が自動的に既読になることはありません。
ホスト側で認可済みかつページネーションされた `items: NotificationCenterItem[]`、
`unreadCount`、`unreadOnly` フィルター状態、`onOpenItem`、`onMarkRead`、および
任意の `onMarkAllRead` コールバックを指定します。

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

一時的なグローバル通知です。`<PrismProvider>` はスナックバーホストを
自動的にマウント**しません**。`useSnackbar()` を呼び出す前に、アプリを
`<SnackbarProvider>`（`@omnitron-dev/prism/components/snackbar` または
`@omnitron-dev/prism` からインポート）でラップしてください：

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

`useSnackbar()` は `success` / `error` / `warning` / `info` / `close` の
ショートカットも公開しています。`<SnackbarProvider>` では `defaultDuration`、
`defaultPosition`、`sx` を設定します（`maxSnackbars` は互換性のために props 型に
宣言されていますが、実行時には無視されます。同時に描画されるスナックバーは最大 1 つで、
`show()` を呼び出すたびに現在のスナックバーが置き換わります）。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ja" />

`<ConfirmDialog>` は制御コンポーネントです。`open` / `onClose` / `onConfirm` を
渡して制御します（`useConfirmDialog` フックはありません）：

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

`onConfirm` は非同期関数でもかまいません。解決されるまでスピナーを表示するには
`loading` を渡してください。内部では `<ConfirmDialog>` が `onConfirm` と
`onClose` の両方を同期的な `acting` ref でガードし、React が disabled 状態を
コミットする前の素早いダブルクリックや再入コールバックを無視します。また、
`DialogActions` 上での `Enter` キー長押しによるリピート（`event.repeat`）を抑制し、
`open && loading` によってフォーカス中のアクションボタンが無効化された場合には
`useLayoutEffect` 内でフォーカスを `[role="dialog"]` へ移動することで、フォーカスが
`document.body` に落ちないようにします（即時リジェクト時でも `Escape` キーを
ダイアログ内にトラップし続けます）。`<DeleteDialog>` プリセットもエクスポートされています。
`<ConfirmDialog>` または `<DeleteDialog>` に `mobileSheet`（デフォルト `false`）を
渡すか、`@omnitron-dev/prism/components/confirm-dialog` からエクスポートされた
`mobileDialogSheetSx` ヘルパーをカスタムの MUI `<Dialog scroll="paper" sx={mobileDialogSheetSx}>`
に適用すると、デスクトップ、`fullScreen`、`scroll="body"` の挙動はそのままに、
`sm` 未満の幅でボトムシート（最大 `90dvh`、セーフエリアと `env(keyboard-inset-height)` 対応、
スクロール可能なコンテンツと折り返し可能なアクション）として描画されます。

証跡をスクロールしながらタイトルと判定ボタンを常に表示し続ける必要がある
長時間の運用レビュー向けに、`@omnitron-dev/prism/components/confirm-dialog` は
`<ReviewDialog>` もエクスポートしています：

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
`useOverlayFocusReturn` を通じてトリガー要素に戻ります。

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

Prism テーマを統合した標準的な MUI ツールチップです。フラグメントではなく
単一の子要素をラップしてください。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="ja" />

ビューポート全体のローディングバーです。典型的な用途は Suspense のフォールバックです：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

ポータル経由で描画するには `portal` を渡し、進行状況インジケーターを
上書きするには `slots.progress` / `slotProps.progress` を使用します。
`SplashScreen`（ブランド表示付きフルスクリーン）および `Spinner`（インライン）も
エクスポートされています。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="ja" />

データの読み込み中に表示するアニメーション付きプレースホルダーです。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` は MUI の Skeleton（`variant`: `text` / `circular` /
`rectangular`）をラップします。複合プレースホルダーには専用の
`<CardSkeleton>` と `<TableSkeleton>` エクスポートを使用してください。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="ja" />

分かりやすい空状態カードです。空になる可能性のあるすべてのリストで使用してください。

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

`illustration` と `icon` はどちらも `ReactNode` を受け取ります（組み込みの
名前付きイラストはありません）。`icon` は円形のカラーラッパー内に描画され、
`illustration` はそのまま描画されます。`SearchEmptyContent` と
`LoadingEmptyContent` はプリセットバリアントです。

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

同期的なレンダーエラーを捕捉します。非同期エラーやイベントハンドラーの
エラーは捕捉しません（これらはグローバルな window エラーハンドラーで処理されます）。
`fallback` を省略すると、組み込みのエラー画面（開発モードではスタック詳細付き）が
使用されます。

ルート境界はアウトレットの周囲に配置し、永続的なエディターはその外側に
保持してください。新しい `resetKeys` 値が原因で失敗が発生した場合、境界は
フォールバックを 1 回表示します。その後キーが変更されると、すでに表示されている
フォールバックがリセットされます。これにより、同じ更新中に失敗したルートが
再試行されるのを防ぎます。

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

リニアおよびサーキュラーのバリアントがあり、確定モード（determinate）と
不確定モード（indeterminate）の両方に対応しています。（単一の `<Progress>`
エクスポートはないため、具体的なコンポーネントを選択してください。）

`CountdownRing` は期間（duration）ではなく**期限**（`Date` または ISO 文字列）
に向けてカウントダウンします。そのため、持続時間タイマーでは正しく扱えない
再マウントやバックグラウンドタブをまたいでも正確に動作します。`totalMs` は
塗りつぶし割合の分母としてのみ使用され、省略するとリングは満タンの状態から
開始します。`warningThresholdMs` を下回ると `warningColor` に、期限を過ぎると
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

`StatCard` は `label` と `value`（どちらも必須）に加えて、`change`（方向付きでレンダリングされるパーセンテージ）、`icon`、`color`、`subtitle`、および `loading` を受け取ります。`Omit<CardProps, 'children'>` を拡張しているため、`title` も（`Card` から継承された）有効な prop ですが、これは統計値ではなく*カードヘッダー*を表します。`title` と `total` を渡したタイルでは、ヘッダーの下に空の統計値が表示されるため、誤った組み合わせであっても一見すると壊れているように見えません。幅の狭いコンテナでは、`StatCard` はインラインコンテナクエリ（`containerType: 'inline-size'`、`icon` が指定されている場合は `containIntrinsicInlineSize: '12rem'`）を使用します。これにより、テキスト列はきれいに折り返され（`minWidth: 0`、`overflowWrap: 'anywhere'`）、読み込みスケルトンは `maxWidth: '100%'` で制限され、装飾用の `icon` ラッパー（`aria-hidden="true"`）は `10rem` 未満で自動的に非表示になります。

| Prop | 型 | デフォルト | 備考 |
| ---- | -- | ---------- | ---- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覚的な重み付け |
| `title` | `ReactNode` | — | カードヘッダーのタイトル |
| `subheader` | `ReactNode` | — | カードヘッダーのサブタイトル |
| `headerAction` | `ReactNode` | — | 右上のヘッダースロット |
| `actions` | `ReactNode` | — | フッターのアクション行 |
| `disablePadding` | `boolean` | `false` | コンテンツのパディングを無効化 |

Card は MUI の `Card` を拡張しているため、MUI の props（`onClick`、`elevation`、`sx` など）がそのまま渡されます。`CardSection` および `StatCard` もエクスポートされています。カードは通常 `<Grid>` 内に配置されます。`<Card>` 自体はレイアウトを処理しません。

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
| ---- | -- | ---------- | ---- |
| `src` | `string` | — | 画像 URL。指定がない場合はイニシャルにフォールバックします |
| `name` | `string` | — | イニシャルと alt テキストに使用されます |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | ステータスインジケータードット |
| `badge` | `ReactNode` | — | コーナーバッジ（例: カウント） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

フォールバックは**決定論的**です。同じ名前からは常に同じ色とイニシャルが生成されるため、写真がなくてもユーザーを視覚的に識別できます。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ja" />

`<Badge>` は MUI の Badge をラップします（`badgeContent` / `variant="dot"` を使用します）。カウントのオーバーレイには `<CountBadge>` ヘルパー（`count` / `max` を指定）の方が扱いやすく、`<StatusDot>` は単独のステータスドットをレンダリングします。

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

`max` は表示値の上限を `+` サフィックス付き（`99+`）で制限し、`variant="dot"` は数値なしでカラーのドットを表示します。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ja" />

低レベルのテーブルです。ほとんどのアプリケーションのテーブルでは、フィルタリング、ソート、ページネーション、行アクションを追加する [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) または `<AdminDataTable>`（`components/admin-filters` から再エクスポート）の使用をおすすめします。

`<Table>` は設定駆動型であり、`columns` と `data` を渡します（`<TableRow>` / `<TableCell>` を組み合わせる MUI スタイルではありません）。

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

Prism 0.4.13 からは、各レコードを識別する列に `rowHeader: true` を設定してください。そのセルはネイティブの行ヘッダーになるため、スクリーンリーダーは別の列の測定値を読み上げる際にもレコードを識別できます。
このコンポーネントは `selectable`、`sortable`、`paginated`、`rowGroup`（`{ key, label, header, collapsed? }` — 現在のページでグループごとにラベル付きの `<tbody>` を 1 つずつレンダリングし、選択不可の `data-group-header` 行は `TableViewport` の矢印キーナビゲーションでスキップされ、行コールバック内の元のページインデックスを保持したままページネーション数から除外されます）、および `loading` の各 props もサポートしています（`TableProps` を参照してください）。`Table` と `AdminDataTable` はどちらも、ローカライズ可能な `scrollLabel` を備えた境界付きでキーボードフォーカス可能な `TableViewport` を使用します。ページネーションはスクロール領域の外側に留まり、コンテナ幅に合わせて調整されます（`onRowsPerPageChange` が省略された場合は 1 ページあたりの行数セレクターを非表示にし、アクティブなページサイズの重複を排除し、再度開いたときにページネーションメニューのロービングフォーカスをリセットします）。`maxHeight` は行の表示高さを制限します。スティッキーヘッダーセルには不透明なテーマサーフェスが使用されます。`onRowClick` を持つ行は、行自体にフォーカスがあるときに非リピートの `Enter` および `Space` を受け付けます（キー長押しの `event.repeat` は無視されます）。ネストされたインタラクティブコントロール（`[role="combobox"]` や `[role="option"]` を含む）からのキーボードイベントは元の動作を維持します。

列を読みやすくするには、`TableColumn.minWidth` またはテーブルの `sx` を使用してください。`AdminDataTable` はテーブル用の `minWidth` と各列用の `ColumnDef.minWidth` を受け付けます。合成された MUI テーブルの場合は、同じビューポートを直接再利用できます。

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

ページネーションは `TableViewport` の外側に配置してください。`TableViewport` が提供するのはスクロール領域であり、行データ、ソート、または 2 つ目のページネーション実装ではありません。

スクリーンリーダーのユーザーと晴眼者の双方が正確な数値を必要とする共有範囲の数値比較向けに、`@omnitron-dev/prism/components/table`（`@omnitron-dev/prism/components` およびルートからも再エクスポート）は `ComparisonScale`（`ComparisonScaleProps` および `ComparisonScaleRow` とともに）をエクスポートしています。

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

`ComparisonScale` は、行ヘッダー、装飾用 SVG ドットプロットトラック（`aria-hidden="true"`）、および `<bdi>` 値を含むネイティブの `<table>` をレンダリングします。各行は 4 種類の明確に区別されたマーカー形状（`'circle' | 'square' | 'diamond' | 'triangle'`）のいずれかを使用します。`0` は範囲の先頭にレンダリングされ、`null` はマーカーなしで `missingLabel`（デフォルト `'—'`）をレンダリングします。無効な境界値、重複した ID、サポートされていない形状、または範囲外の値は `RangeError` をスローします。

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table`（`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components`、および `@omnitron-dev/prism` からも再エクスポート）は、`TableViewport` 上に構築されたサーバーページネーション・ソート・選択対応の管理テーブルを提供します。読み取り状態が明示的に分離されているため、クエリや認可の変更をまたいで古い行や確定前の合計値が漏れることはありません。

| 状態 | Props | レンダリング時の動作 |
| --- | --- | --- |
| 初回読み取りまたはスコープ変更 | `loading={true}`（`refreshing` より優先されます） | テーブルに `aria-busy="true"` を設定し、ビジー状態のテーブルの外側に `role="status"` のラベル（`loadingLabel`、デフォルト `'Loading data…'`）をレンダリングし、`aria-hidden` のスケルトン行を表示して、以前の行、`loadError`、`renderExpanded`、`bulkActions`、および `TablePagination` を非表示にします（確定前の `0–0 of 0` という合計表示を抑制します）。 |
| 同一の認可済みページの再読み込み | 確定済みの `data` を伴う `refreshing={true}`（`loading={false}`） | `aria-busy="true"` を設定し、テーブルの外側で `refreshingLabel`（デフォルト `'Refreshing data…'`、狭いビューポートでもきれいに折り返されます）をアナウンスします。現在の行と範囲を読み取り専用で表示したままにし、ソート、選択、`TableViewport` のキーボードナビゲーション、およびページネーションを無効化します（開いているポータル化された 1 ページあたりの行数メニューは `<TablePagination key={busy ? 'pending' : 'ready'}>` によって即座に閉じられます）。`bulkActions` と部分的な `loadError` を非表示にし、`<tbody>` に `inert` を設定します。キー付きの行または展開されたキー付き詳細行（`rowKey` または `row.id != null` / `data-keyed`、インタラクティブ行を `tabIndex={-1}` に保ち、グループフラグメントキーに `group:` プレフィックスを付与）から `TableViewport`（`[role="region"]`）へキーボードフォーカスを退避させ、クリーンな再読み込み後にその正確な DOM ノードへフォーカスを復元します（ページネーション／ソート変更、ユーザー操作、または行の欠落時には復元をキャンセルします）。また、セルや展開行内の **React ポータル**からのポインター、クリック、変更、送信、およびキーボードによるアクティベーションをブロックします（フォーカス移動と閉じる操作のために `Tab` と `Escape` は有効なままにします）。 |
| 使用可能な行がない状態での再読み込み | `data={[]}` を伴う `refreshing={true}` | `refreshingLabel` ステータスと `aria-hidden` スケルトンのみをレンダリングし、`emptyMessage`、`loadError`、ページネーション、および `Previous page` を非表示にします。 |
| 空と確定したクエリ | `data={[]}`、`total={0}`、`!loading && !refreshing`、`loadError` なし | `<EmptyIcon />` と `emptyMessage`（`role="status"`）をレンダリングし、ページネーション範囲は表示せず、非インタラクティブな通常のソートヘッダーを使用します。 |
| 後続の空ページ | `data={[]}`、`total > 0`、`!loading && !refreshing`、`loadError` なし | `paginationLabels.emptyPage`（デフォルト `'No rows on this page'`）をアナウンスし、`page > 0` の場合は誤解を招く範囲表示を行わずに、フォーカス可能な `Previous page` ボタン（`paginationLabels.previousPage`）をレンダリングします。 |
| 読み取り失敗 | 空でない `loadError`、`!loading && !refreshing` | `data={[]}` の場合：`loadErrorLabels.empty`（`'Could not load this data'`）とエラー詳細を表示し、`emptyMessage` とページネーションを抑制して、`page > 0` の場合は `Previous page` を有効なままにします。`data.length > 0` の場合：既存の行の上に警告バナー（`loadErrorLabels.partial`、`'Some of this data could not be loaded'`）をレンダリングします。 |

`AdminDataTable` は以前のページの内部キャッシュを保持しません。ページネーションコントロールは、`onPageSizeChange` が省略された場合はページサイズセレクターを非表示にし、アクティブな `pageSize` の重複を排除し、再度開いたときにメニューのフォーカスをリセットし、読み取り処理が割り込んだ場合は開いているページサイズメニューを閉じ、`busy`/`loading` 中はキーボード操作で開始されたページネーションのフォーカスを `TableViewport` に退避させ、リクエストされたページが到着したら一致するページネーションボタンへフォーカスを復元します（後続ページが空になった場合は、空ページの **Previous page** ボタンに復元します）。`refreshing` を使用するのは、認証済みユーザー、権限、ワークスペース、フィルター、ソート、およびページがすべて変更されていない場合に**限定**してください。これらのいずれかが変更された場合は常に、以前の `data`、`total`、`selectedKeys`、開いている行メニュー、および `loadError` をクリアし、`loading={true}` を設定して、置き換えられたリクエストからの遅延応答を破棄してください。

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

`useChart` は、指定したオーバーライドを Prism テーマのデフォルト値（色、グリッド線、ツールチップ、フォント）にマージします。生の ApexCharts オプションを直接渡すのではなく、常にこのフックを経由することでテーマの一貫性を維持できます。

スタンドアロンの `components/chart` エントリにより、チャートをアプリケーションのメインコンポーネントバレルから分離できます。描画ライブラリは遅延読み込みされます。高さを数値で指定すると読み込み中もプロットのスペースが確保され、ラッパーは flex や grid のワークスペース内で縮小できます。ツールチップと凡例は、カスタム CSS 変数プレフィックスを含めアクティブなテーマを継承します。`prefers-reduced-motion` が有効な場合は、呼び出し元がアニメーションを有効にしていても無効になります。

運用向けの時系列データでは、直線、明示的な単位、およびローカルまたは UTC の時刻ラベルを使用してください。`ChartSeries` は `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>`、および `Array<{ x: string | number; y: [number, number] | null }>`（`rangeBar` および `rangeArea` の区間用。なお、円グラフ・ドーナツグラフではトップレベルの `number[]` は数値配列のままとなります）を受け付けます。欠損サンプルには `null`（`y: null`）を使用し、0 で代用したり長い空白区間を線でつないだりしないでください。アクセシブルな名前（`role="img"`、`aria-label`）を指定し、正確な値が重要な場合は表形式の代替手段も提供してください。選択コントロールは、画像の外側に配置された通常のキーボード操作可能なボタンにする必要があります。`ChartLegends` は長いラベルを折り返します。

サポートされている `type` の値は、`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap` です。（`column` タイプはありません。代わりに `bar` を使用してください。）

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
| `autoplayInterval` | `number`（ms） | `4000` |
| `pauseOnHover` | `boolean` | `true` |
| `loop` | `boolean` | `false` |
| `dots` | `boolean` | `false` |
| `arrows` | `boolean` | `true` |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number`（px） | `0` |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="ja" />

`useLightbox` で開閉状態とインデックス状態を管理し、`getLightboxProps()` を `<Lightbox>`（`slides` 配列を受け取ります）にスプレッド展開して渡します。`controller` プロパティはありません。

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

キーボード操作（矢印キー、Esc）、ズームコントロール、サムネイル、カウンター、およびオプションのダウンロード・共有ボタンを備えています。

### マップポイントピッカー {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="ja" />

ローカルの GeoJSON レイヤー上で地点を選択したり、地図をパンしたり、選択を解除したりできます。この例は、パッケージ同梱のマップワーカーと独自データを使用して動作します。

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

`ratio` によるアスペクト比コンテナ（レイアウトシフトを防止）、エラー時のフォールバック（`fallbackSrc` URL または `fallback` ReactNode）、`overlay`（`ReactNode | ((loaded: boolean) => ReactNode)`。`fallback` 表示時や `src`/`srcSet` が空の場合でも描画されます）、デフォルトでの遅延読み込み（`disableLazy` で無効化可能）、およびオプションの読み込み中 `placeholder` を備えています。（プロパティ名は `aspectRatio` ではなく `ratio` です。）ソースの更新（`src`、`srcSet`、`sizes`、`crossOrigin`、`referrerPolicy`）を行うと内部のレンダー世代が進み、基盤となる `<img>` が同期的に再マウントされ、置き換えられた古いリクエストからの `onLoad`/`onError` コールバックは無視されるため、高速な `A → B → A` の切り替え時にも古いピクセルがちらつくのを防ぎます。

アバターやバナーのアップロード・変更を行うインタラクティブなサーフェスには、`@omnitron-dev/prism/components/image` から（`Image` および `ImageWithDefault` とともに）`<ImageAction>` をインポートしてください。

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

`ImageAction` は、中央に配置された `CameraIcon` を持つ 1 つのアクセシブルな `ButtonBase` で `<Image>` をラップします（`dimEmpty`、`open`、`dragging`、`disabled`、`fallback`、`aria-controls`/`aria-describedby`/`aria-haspopup` をサポート）。削除アクションは内部にインタラクティブ要素を入れ子にするのではなく、兄弟ボタンとして配置してください。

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

各タグは `{ id, name, slug, postCount, … }` の形式で、タグクラウドでは `postCount` に比例したサイズでタグが表示されます。`variant="list"` を指定すると、代わりにランキング形式のリストとして描画されます。`onTagClick` は完全なタグオブジェクトを受け取ります。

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
| `activeLast` | `boolean` | `false` | 最後の項目をクリック可能にするかどうか |
| `backHref` | `string` | — | 見出しの前に戻る矢印を表示します |
| `action` | `ReactNode` | — | 右側のアクションスロット |
| `linkComponent` | `ElementType` | — | クライアントサイド遷移用のルーター `Link` |

パンくずリストのリンクをクライアントサイド遷移に保つには、`linkComponent`（例: react-router の `Link`）を渡してください。上位の項目には実際の遷移先を指定し、現在のページには `href` を指定しないでください。現在のページは `aria-current="page"` として通知されます。戻るリンク、パンくずリンク、および折りたたまれたオーバーフローリンクでは、少なくとも `24 × 24` px のインタラクティブターゲットサイズが確保されます。このサイトには、ハイドレーション前でもアクティブなテーマで両方のレベルを読みやすく保つ Prism の補正が組み込まれています。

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

項目の形式は `{ key, label, icon?, onClick?, danger?, shortcut?, type? }` です。右クリックメニュー用の `<ContextMenu>` バリアントもエクスポートされています。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ja" />

階層の深いナビゲーションを持つサイト向けのマルチカラムドロップダウンです。設定駆動型であり、`data` 配列を渡します（`<MegaMenuColumn>` のような子コンポーネントはありません）。自動判定の `MegaMenu`、または明示的な `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` バリアントを使用してください。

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

サイドバーナビゲーションビルダーです。`<DashboardLayout>` が内部で使用していますが、単体でも利用できます。

`data` プロパティによって駆動されます。各要素はセクションを表し、任意の `subheader` と `items` 配列を持ちます（アクティブ状態はルーターから自動的に導出されます）。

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

React のアイコン要素を直接渡すか、文字列のアイコンキーとあわせて `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` マップを渡してください（`render.navIcon` がない場合、文字列キーはそのままのテキストとして描画されます）。

明示的なレイアウトバリアントとして `NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` があります。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="ja" />

ページ上部に表示されるローディングバーで、ルート遷移中に表示されます。ルーターから現在の `pathname`（および必要に応じて `search`）を渡すと、それらが変化したときに完了します。

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（デフォルト 100ms）により、高速な遷移時のちらつきを防ぎます。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="ja" />

`<Stepper>` は設定駆動型です。`steps` 配列を渡します（個別の `<Step>` コンポーネントはありません）。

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

デフォルトでは水平方向に配置されます。サイドステッパーにする場合は `orientation="vertical"` を渡してください。`StepperActions` と `useStepper` により、「次へ」「戻る」「リセット」の連携を行えます。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ja" />

個別の `<Tab>` コンポーネントはありません。`{ value, label, content }` の形式からなる `tabs` 配列を渡すか、子要素として `<TabPanel>` を組み合わせてください。`<Tabs>` は各パネルの `value` と `label` からタブストリップを構築し、アクティブなパネルを描画します。`onChange` には新しい値が直接渡されます。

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

コンポーネントの外部でアクティブな値の状態を管理する必要がある場合は、`useTabs` フックを利用できます。Prism の `MuiTab` テーマオーバーライドは、`:focus-visible` / `.Mui-focusVisible` に対して内側のキーボードフォーカスアウトライン（`outlineOffset: -4`）を適用するため、ヒットターゲットを変更することなく、スクロール可能なタブストリップ（`.MuiTabs-scroller`）の両端でもフォーカスリングが途切れずに表示されます。

非制御タブでは有効な項目が選択されます。すべての項目が無効な場合、アクティブなパネルはありません。制御タブで `value` が存在しないか無効な場合も、すべてのインラインパネルが非アクティブのままになります。読み取り専用プレビューやハイドレーション待機中のビューでは、選択状態を制御された `value` と `onChange` で保持しつつ、初期コンテンツを無効化されたタブストリップの外側（または外部の `panelId` 経由）に描画することで、タブが有効になったときにその選択がアクティブになります。`content` を省略した状態でタブを外部パネルにリンクするには `TabItem` に `panelId` を指定します。また、`compactBelow`（`Breakpoint | number`）を設定すると、`ResizeObserver` によって（`action` を除く）タブストリップの flex スロット幅が計測され、しきい値未満になると `NativeSelect` に切り替わります。モード切り替え時にはフォーカスがスムーズに引き継がれ、`onChange` を発火させることなく選択状態が維持され、パネルのロールが `role="region"` に切り替わります（閉じるボタン付きのタブはどの幅でもタブのまま維持されます）。

個別に閉じられるタブにするには、各項目に `closable: true` を設定して `onClose(value)` を指定します。閉じるアイコンはそのタブの一部であり、タブにフォーカスがある状態で **Delete** キーを押すと閉じる操作がリクエストされます。閉じるアイコンをクリックしても、非アクティブなタブは選択されません。`closeDisabled` を指定すると、選択機能は維持したまま閉じる操作を一時的に無効化でき、`closeLabel` でローカライズされたアクセシブルな名前を指定できます。同じオプションは `TabPanel` の子要素でも機能します。閉じる操作はあくまでリクエストであり、確認ダイアログの表示や削除処理、さらに制御モードにおける選択状態の更新は呼び出し元の責務となります。削除後は次に利用可能なタブへフォーカスが移動し、最後のタブを閉じた場合は直前のタブへ移動します。すべてのタブが削除された場合、呼び出し元は新規作成コントロールやその他の論理的な次のアクションへフォーカスを移動する必要があります。デフォルトのタブは閉じることができない設定のままです。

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

コンテンツを `<ScrollSpyProvider>` でラップし、追跡対象の各領域を `<ScrollSpySection id="…">` でマークしたうえで、`useScrollSpy()` フックから表示中のセクション（`activeId`）を読み取って独自のナビゲーションを制御します。`<ScrollSpy items={…}>` のようなオールインワンのナビゲーションウィジェットはありません。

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

`activeId` を通じてどのセクションが表示範囲内にあるかを追跡します。ドキュメントページで使用されています。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ja" />

ルートが変更されるたびにウィンドウを先頭までスクロールして戻します。ルーターから現在の `pathname` を渡してください。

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

ネイティブスクロールに対するクロスブラウザ対応のスタイリングを提供します。精密なポインター環境では、サムは待機時に透明で、コンテナへのホバー時または内部へのキーボードフォーカス時に表示されます。表示・非表示によってスクロールポートのサイズは変化しません。タッチ入力や強制カラーモードでは、ネイティブコントロールを見つけやすい状態に保ちます。

`autoHide` のデフォルトは `true` です。サムを常に表示するには `autoHide={false}` を設定してください。`hideScrollbar` を使用すると、スクロール機能を維持したままスクロールバーを明示的に非表示にできます。共有 CSS ベースラインにより、入れ子になったオーバーフロー領域にも同じ動作が適用されます。

## 入力とフォーム {#input--form}

### `Field`（名前空間: `Field.Text`、`Field.Select`、…） {#field}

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

各テキストフィールドは MUI の `TextField` の props を継承し、以下の props を追加します。

| Prop | 型 | 備考 |
| ---- | -- | ---- |
| `name` | `string` | react-hook-form のフィールドにマッピングされます（必須） |
| `rules` | `RegisterOptions` | フィールドごとの react-hook-form バリデーションルール |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI `TextField` から継承 |

フォームを [`<SchemaProvider>`](./forms.md) でラップすると、Zod スキーマのメッセージがフィールドに反映されます（i18n 対応）。フィールド単位では `rules` によって上書きできます。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ja" />

ステータスやカテゴリを表示する小さなチップです（HTML フォームの `<label>` ではありません）。ステータスピルには `color` + `variant` を使用します。`StatusLabel` と `BooleanLabel` はプリセットです。

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

分離されたエントリポイントは `@omnitron-dev/prism/components/label` です。バリアントは `soft`（デフォルト）、`filled`、`outlined`、`inverted` です。色付きの `soft` ラベルは、テーマの paper サーフェス色単体ではなく、paper サーフェス上に半透明の塗りを合成した背景に対してコントラストを測定します。必要に応じて Prism の拡張トーンスケールを使用し、小さいテキスト向けに少なくとも 4.5:1 のコントラストを持つトーンを選択します。これにより、ダークモードのトーンロールが反転しているプリセットにも対応します。`inverted` ラベルは白いサーフェスを比較対象として使用します。

カラーはテーマの CSS 変数およびカスタムプレフィックスにバインドされたまま維持されます。適切なトーンを持たないプレーンな MUI パレットや、ブラウザでのみ解決可能なブランドカラーの場合は、セマンティックテキストにフォールバックします。`sx` で見た目を上書きできますが、サーフェスやテキストの色を変更する場合は結果のコントラストを確認してください。色だけでなく文字による状態表記を併記し、スケーリングされた可視化の中でも読みやすいテキストサイズを使用してください。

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

`debounce > 0` の場合、ユーザーが入力を止めてから指定ミリ秒後に `onChange` が発火します（生の文字列を受け取ります）— 呼び出し箇所ごとに `useDebounce` を組み込む手間を省けます。クリアボタンも内蔵されています。`aria-label` はプレースホルダーとは独立して入力欄に名前を付け、`clearTooltip` はクリアボタンに名前を付けます。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ja" />

`<DateRangePicker>` は `useDateRangePicker` フックで駆動されるダイアログです — フックの戻り値をそのままスプレッドして渡します（日付は Day.js の値です）。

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

`variant` は `'input'`（デフォルト）または `'calendar'` です。ダイアログをローカライズするには `translations` を渡します（これには、ダイアログを最初に開くときにオンデマンドで読み込まれる `@mui/x-date-pickers` バンドル向けの `loading`、`loadError`、`retry` も含まれます — 読み込み中も Escape と Cancel は有効なままになり、Apply はフィールドが読み込まれて検証されるまで待機し、読み込みに失敗した場合は Retry コントロール付きの `role="alert"` バナーが表示されます）。`<DateRangeInput>`（Enter または Space でダイアログを開き、読み込み中であっても外部の `startDate`/`endDate` の更新を同期する 2 フィールドのインラインフォーム）もエクスポートされています。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ja" />

「どのくらいの期間か」（TTL やタイムアウトなど）の入力用です。値は**秒単位**の期間です（`null` = 永続／無期限）。

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` は `number | null`（秒）を受け取ります。単位文字列をローカライズするには `labels` を渡します。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ja" />

国旗と検索機能を備えた ISO 3166 国別ドロップダウンです。**アセットフリー**であり、利用側が `options` リスト（および任意で `getFlagSrc` リゾルバー）を提供します。Prism には国別データはバンドルされていません。

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

値および変更イベントの値は、小文字の ISO 3166-1 alpha-2 コードです。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ja" />

TipTap ベースのリッチテキストエディタおよび読み取り専用レンダラーです。`toolbar` prop には**プリセット**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）または明示的な `{ items: [...] }` 設定を指定します — 生の配列ではありません。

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

変更はエディタのトランザクション上で同期的に配信されます。コストの高い永続化やプレビューのデバウンスは、正規の下書き側ではなくホスト側で行ってください。無効化されたツールバー項目は `disabled` を `ButtonBase` に直接転送するため、利用できないコマンドは Tab ナビゲーションでスキップされ、アクティブ化できません。`useToolbarState` は `canUndo` と `canRedo` を独立して評価するため、Undo スタックが空であっても Redo が無効化されることはありません。

ルートでシンタックスハイライトや編集が不要な場合にバンドルサイズを小さくするには、次のようにします。

- `@omnitron-dev/prism/components/editor/plain` から `Editor` をインポートすると、lowlight 文法や言語ピッカーをバンドルすることなく、同じツールバープリセットとプレーンな編集可能コードブロック（コードブロックの言語属性は保持されます）を使用できます。
- `@omnitron-dev/prism/components/tiptap-renderer` から `TipTapRenderer` と `registerTipTapNode` をインポートすると、エディタ依存関係を取り込むことなく読み取り専用表示を行えます。

保存形式は TipTap の JSON ドキュメントです — 編集と閲覧の間で移植性が高く、全文検索のインデックス作成が可能で、生の HTML よりも安全です。（レンダラーのエクスポート名は `TipTapRenderer` です — 大文字の T に注意してください。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ja" />

保存された TipTap ドキュメント、Markdown、または HTML を表示するには、専用エントリポイントを使用します。コンテンツにハイライトされたコードが含まれる場合は、アプリケーションのエントリでスタイルシートを一度インポートしてください。レンダラーは受け取ったコンテンツから形式を自動選択します。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`、`compact`、`className`、`sx`、`markdownComponents`、および `routerLinkComponent`（内部リンクをクライアント側で処理するためにルーター対応の `Link` を渡します）。

シンタックスハイライト用文法なしで Markdown やサニタイズ済み HTML をレンダリングする場合は、`@omnitron-dev/prism/components/markdown-view` から `MarkdownView`（および `MarkdownProps`）をインポートします。これは `rehype-highlight` を省きつつ `rehypeRaw` → `rehypeSanitize` → カスタム `rehypePlugins` を実行し、`embeddedMedia="text"` やオプションの `math` をサポートします（`math` は `$...$`、`$$...$$`、`\(...\)`、`\[...\]`、およびフェンス付き `math`/`latex`/`tex` ブロック向けに `@omnitron-dev/prism/components/research/styles.css` とともに KaTeX を遅延読み込みしつつ、`\$5` のような通貨表記を保護し、クリップボードコピー時にはクリーンな TeX をコピーします）。なお、`content-renderer` の `Markdown` は `MarkdownView` をシンタックスハイライトでラップしており、同じ `math` prop を共有します。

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

各アクションは `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }` の形式です。タイトルとキーワードによるあいまい一致、矢印キー + Enter での選択、Esc での閉じる操作に対応しています。制御モードにする場合は `open` / `onOpenChange` を渡します。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ja" />

管理テーブル上部に配置するフィルターツールバーで、`search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` の各フィルター種別を備えています。状態は一元管理されます。`filters`（`FilterConfig[]`）を宣言し、単一の `values` オブジェクトを保持して、1 つの `onChange` で更新します。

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

各フィルターは `{ key, type, label, options?, … }` です。このモジュールは管理テーブル画面向けに `AdminDataTable`、`StatusChip`、`AmountCell` もエクスポートしています（また、フィルターツールバー全体やアイコンバレルをルートチャンクに含めないようにするには、`@omnitron-dev/prism/components/admin-filters/admin-data-table` から `AdminDataTable` のみを、`@omnitron-dev/prism/components/admin-filters/status-chip` から `StatusChip` のみをインポートすることもできます）。`AdminDataTable` に `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）を渡すと、行選択チェックボックスや選択状況のアナウンスをローカライズできます。（`<AdminFilters>` のエクスポートや組み込みのビュー保存機能はありません。）各コントロールは利用可能な幅の中で折り返されます。`search` フィルターは余白を埋めるように伸長し、セレクトや範囲指定のコントロールはオーバーフローする前に縮小します。ツールバーごとにデバウンスされた検索フィールドを 1 つ使用してください。保留中のデバウンス編集はその `searchKey` にバインドされるため、検索フィールドの切り替え、外部からの `values` 更新の受信、またはリセットの呼び出しによって古い保留編集が即座にキャンセルされ、エコーバックされた送信では新しいキー入力がそのまま保持され、発火時には無関係なフィルターの再レンダリングでデバウンスタイマーを再起動することなく最新の非検索フィルター値がマージされます。

日付範囲は `<key>From` と `<key>To` を格納し、数値範囲は `<key>Min` と `<key>Max` を格納します。日付範囲を更新すると、他のフィルター値を保持したまま、1 回の `onChange` で両端の値が送出されます。`<FilterToolbar>` に `dateRangeTranslations` と `dateRangePickerTranslations` を渡すと、`date-range` の入力欄およびカレンダーポップオーバーをローカライズできます。`date-range` エントリにフィルター単位の `placeholder` を指定すると、共通の日付範囲プレースホルダーを上書きします。数値の 0 を含め、片側のみ指定された範囲もアクティブとみなされ、リセットできます。`onReset` を使用すると、ホスト側で独自のデフォルト値を復元できます。

## レイアウトとユーティリティ {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="ja" />

左・右・上・下のサイドパネルです：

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

左右のアンカーには `width` を、上下のアンカーには `height` を指定します（プリセットの `size` prop はありません）。`variant` prop でバリアントを指定できます：
- `temporary`（デフォルト）— オーバーレイ表示になり、バックドロップをクリックすると閉じます
- `persistent` — コンテンツを押し出します
- `permanent` — 常に表示されます

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ja" />

縦方向に積み上げるコンテンツラッパーです（一貫したセクションの `gap` とオプションの `fill` を備えています）。タイトルやパンくずリストのヘッダーは描画**しません**。上部に `<Breadcrumbs>` と見出しを組み合わせて配置するか、レイアウトを使用してください。パンくずリストには、スタンドアロンの `<Breadcrumbs>` コンポーネント（上記参照）を使用します：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ja" />

ページ一覧には `DocSidebar` を、現在のページ内の見出しには `DocSectionNav` を使用します。各ページには別タブで開けるよう安定した ID と `href` を設定してください。現在のページ ID は `activeId` として渡します。トピックをグループ化するだけのチャプターには `children` を指定し、`href` を省略します。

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

静的な Lumen レイアウトでは、`DocSidebar` が現在のページ用の初期化処理を自動的に登録します。カスタムインデックスでも同じ動作を利用できます。ルート要素はスクロール可能な `nav` または `aside` の**内側**に配置し、サーバーとクライアントで安定したタイトルおよび先頭アイテム ID を使用してください。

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

Lumen はドキュメントごとに 1 つの初期化処理を収集します。この処理は、キーボードフォーカス、サイドバー内のフラグメントターゲット、および読者による手動スクロールを尊重します。サーバーフックは、収集用レンダラーがない場合や無効化されている場合には空のオブジェクトを返します。スクリプトが無効な状態でも、現在のリンクはマークされたまま利用可能です。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ja" />

`<Accordion>` は設定駆動型です（`<Accordion.Item>` 子コンポーネントはなく、`items` 配列を渡します）。デフォルトでは単一展開ですが、`multiple` を渡すと複数のパネルを同時に開けます：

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

アイテムの形式：`{ id, title, subtitle?, content, icon?, disabled? }`。利便性のための `<SimpleAccordion>` ラッパーもエクスポートされており、SSR とハイドレーション間で外側のディープリンク用 `id` を維持しつつ、`AccordionSummary` に決定論的な `useId()` ベースの `id` と `aria-controls` を割り当てます。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ja" />

`animate` モジュールからは、アニメーションするグラデーションボーダーを備えた `Box` である `AnimateBorder` と、framer-motion の機能を遅延ロードするプロバイダーである `MotionLazy` がエクスポートされています（汎用的な `<Animate type="fade-up">` のようなエントランスラッパーはありません）：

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

SVG をインライン化し、CSS マスク経由で色を適用します（デフォルトでは `currentColor` を使用します。`sx` 経由でテーマトークンを指定するなど、任意の CSS カラーを渡せます）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

色ごとのコピーをエクスポートせずにアイコンを着色できます。

### 設定ドロワー — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ja" />

アプリ内設定ドロワー（テーマモード、レイアウト、カラープリセット）です。アプリを `<SettingsProvider>` でラップし、`<SettingsDrawer>` を 1 回マウントして、`useSettingsDrawer` フック経由で開きます（`open`/`onClose` props を持つ単一の `<Settings>` コンポーネントはありません）：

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

状態は Prism の設定ストア（`@omnitron-dev/prism/state` の `useSettingsStore`）によって管理され、localStorage に永続化されます。`<SettingsDrawer>` に `labels`（`title`、`reset`、`resetSettings`、`closeSettings`、`close`、`mode`、`colorMode`、`light`、`dark`、`system`）を渡すと、ドロワーの見出し（paper の `aria-labelledby` に紐付けられます）、パネルのコントロール、およびテーマモード名をローカライズできます。

### 変更履歴 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ja" />

変更履歴のフィードを描画します（単一の `<Changelog>` コンポーネントはなく、`<ChangelogTimeline>` 内に `<ChangelogEntry>` 子要素を組み合わせて構成します）：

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

すべてのインタラクティブコンポーネントで以下に対応しています：

- **フォーカス管理** — モーダルやドロワーでは `useFocusTrap` を、閉じる際には `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）を使用します。
- **キーボードナビゲーション** — メニュー、タブ、ステッパー、コマンドパレット、ライトボックスでフル機能の操作が可能です。
- **ARIA ロール** — 適切な `role` / `aria-*` 属性を設定しています。
- **スクリーンリーダー用テキスト** — アイコンのみのボタンや状態インジケーター向けに、`srOnly` スタイルヘルパー、`SkipLink`、および `announceToScreenReader`（`@omnitron-dev/prism/core`）を提供します。
- **モーションの軽減** — アニメーションは `prefers-reduced-motion` を尊重します。

ボタン・入力フィールド・セレクトは MUI v9 のアクセシビリティ基盤を継承しており、標準で WCAG 2.1 AA に準拠しています。

## Refs（React 19） {#refs-react-19}

すべての prism コンポーネントは、標準の `ref` prop を通じて基盤となる DOM 要素を公開します。React 19 では `ref` が props 経由で直接渡されるため、経由すべき **`forwardRef` ラッパーは存在せず**、利用側の呼び出し箇所でも `React.forwardRef` は不要です。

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

命令型ハンドル（imperative handle）を公開するコンポーネントは、props インターフェース上の `ref?: Ref<HandleType>` フィールドにハンドル型を付与します。呼び出し側の記述感は同じであり、利用側で `useImperativeHandle` の定型処理を書く必要はありません。

## MUI v9 の slot props {#mui-v9-slot-props}

スロットを持つコンポーネント（`<TextField>`、`<Select>`、`<Autocomplete>` など）では、prism は MUI v9 の `slotProps` API を再エクスポートしています。従来の `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 形式も後方互換性のために引き続き動作しますが、MUI v9 の開発モードでは非推奨の警告が出力されます。利用箇所を編集する際には、`slotProps={{ input: { … } }}` などへ移行してください。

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

同様の移行は、Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal/Drawer/Popover（`BackdropProps` → `slotProps.backdrop`）、および Autocomplete（`componentsProps` → `slotProps`）にも当てはまります。

## コンポーネントのインポート {#per-component-subpaths}

以下のコントロールにはコンポーネントバレル（component barrel）を使用してください。マップやリサーチエディターなどの大規模機能向けの専用エントリーポイントは、[パッケージインデックス](../../reference/api-index.mdx) に一覧されています。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## その他のエクスポート {#also-exported}

以下は `@omnitron-dev/prism/components` からエクスポートされているものの、ここには個別の項目がなかったコンポーネントです。架空の使用例ではなく実際のシグネチャとともに掲載しています（記載が漏れていたのは存在そのものです）。

### リストとレイアウト {#lists-and-layout}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | `@tanstack/react-virtual` 上に構築されたウィンドウ化（仮想化）リストです。マウント時に各行を計測するため**可変高が機能し**、スクロールを壊すことなく行を展開できます。スクロールや無関係な親の再レンダーを跨いでもキャッシュ済みの行計測が維持されるよう、`getKey` を安定させ、並び替え時には新しい `items` 配列を渡してください。Dialog 内など親に高さの制限がない場合は `maxHeight` を設定します（自動高さのビューポートが表示されたままになるよう `'strict'` ではなく `contain: 'content'` を適用します）。`onEndReached` は実際のスクロール距離を `loadMoreThreshold` と比較して計測し、しきい値への到達ごとに 1 回発火します（末尾に追加された要素が範囲内に留まる場合も再度発火します） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 各直接子要素をグリッドセルでラップします |
| `ContentRoot` | styled `div` | コンテンツレンダラーが描画先とするタイポグラフィコンテナです |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | オプションのコンパクトレールを備えた[ドキュメントナビゲーション](#doclayout)です |

### コンテンツ {#content}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown`（`@omnitron-dev/prism/components` および `content-renderer` に収録）はシンタックスハイライトを追加します。`MarkdownView` は `@omnitron-dev/prism/components/markdown-view` **のみ**からエクスポートされ（`@omnitron-dev/prism/components` には含まれません）、ハイライト用文法なしでサニタイズ済み Markdown + HTML を描画します。どちらも遅延 KaTeX 用の `math` を受け付けます |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | ピッカーのデータセットを読み込まずにセットから 1 つの絵文字を表示します（独立サブパス `@omnitron-dev/prism/components/emoji`、Twemoji SVG の失敗状態は `native` グリフごとに分離されます） |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` で使用されている国旗アイコンです |
| `ImageWithDefault` | `(props: ImageProps)` | ソースの読み込みに失敗した際にアイコンへフォールバックする `<Image>` です |

### フィードバックとオーバーレイ {#feedback-and-overlays}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | ページ端ではなくフロー内に配置するアラートです。フォームエラーに関するポリシーは[フォーム](./forms.md)を参照してください |
| `SimpleSnackbar` | `{ … }` | プロバイダーなしのスナックバーです（上位に `<PrismProvider>` がないサーフェス向け） |
| `CustomPopover` | `{ … }` | `usePopover()` が対象とするポップオーバーです |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | オーバーフロー件数表示付きの重なり合うアバターグループです |

### チャート {#charts}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | チャートとは切り離しても利用できる凡例行です |
| `ChartLoading` | `{ sx, className, type }` | チャート形状のスケルトンです |

### ナビゲーションの内部コンポーネント {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal`、`NavSectionMini` がナビゲーション API であり、上記で解説されています。これらを構成するパーツ（`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`）もエクスポートされており、4 つのプリセットではカバーされないナビゲーション形状をプロジェクト側で構築できるようになっています。これらはそのような場合のみ使用してください。アクセシビリティの挙動はプリセット側に組み込まれています。

### その他のページ {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker`、`MapCoverageLayer` については専用ページの[マップ](./maps.md)を参照してください。`Field.*` 入力コンポーネントは[フォーム](./forms.md)に掲載されています。

## 研究ドキュメント {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

`@omnitron-dev/prism/components/research` は、ソースを保持する Markdown → 型付きドキュメント → React の変換パスを追加します（また、非 Mermaid エンジンをソースブロックとして維持しつつ、Mermaid の読み込み前に厳格なテキストのみのフローチャートを許可するための `embeddedMedia?: 'inline' | 'text'` をサポートするスタンドアロンの `ResearchDiagram` もエクスポートします）。`@omnitron-dev/prism/components/research/styles.css` を 1 度インポートしてください。GFM、安定した Unicode 見出しアンカー、アドモニション、タブ、KaTeX、および厳格な Mermaid 図をサポートしています。`parseResearchMarkdown(source, documentId)` はドキュメントツリー、見出しのアウトライン、および診断情報を返します。ノード属性にはソース位置が保持されます。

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

数式には `$...$` / `$$...$$`、図には `mermaid` フェンス、登録済みウィジェットには `{"type":"quantity","version":1,"props":{"value":3}}` を含む `prism` フェンスを使用します。`:::note`、`:::warning`、およびネストされた `:::tab{label="..."}` を持つ `:::tabs` にはディレクティブ構文を使用します。カスタムウィジェットは、明示的なバージョン付きプロパティ検証を備えた通常のホスト所有 React コンポーネントです。ソースから JavaScript をインポートしたり、コンポーネントを登録したり、アクセス権限を付与したりすることはできません。レジストリはプロセス全体ではなく各ドキュメントに属します。`TipTapRenderer` は `nodeRenderers` と `inheritRegisteredNodes` も公開しており、既存のグローバル登録はデフォルトで引き続きサポートされますが、`ResearchDocument` では継承を無効にしています。

生 HTML やサポートされていない構文は、ソース診断情報とともに不活性のまま維持されます。サポートされていない図表エンジンはソースをそのまま保持します。Pintora は Mermaid として解釈されません。TeX は trust を無効にし、展開・サイズ制限を適用して実行されます。Mermaid ソースからレンダラー設定を変更することはできません。レンダリングされた SVG はサニタイズされ、独立した SVG 画像として表示されるため、ドキュメントによって制御される CSS をページに挿入することなくレイアウトスタイルが維持されます。アクティブな要素やリンクは削除され、ブラウザの画像境界によってスクリプト実行や外部リソースへのアクセスが無効化されます。テーマの変更はシリアライズされます。図は本来の幅まで中央に配置され、狭い画面では水平スクロールする前に 75% まで縮小されます。カスタムレンダラーでは、`@omnitron-dev/prism/components/doc-layout` の `diagramMediaStyle(viewBox, fit)` および `useDiagramFontRevision(fontFamily)` を再利用できます。明示的な `{#id}` 見出しアンカー、名前空間付きフラグメントリンク、および Docusaurus スタイルのコールアウト（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、コロンを追加したネストされたコールアウト、対にならないリテラル開始記号、コード/数式/生 HTML 内のそのままのフェンス、および完結した HTML コメントや単純なペアの `<div>` の直後にあるコールアウト）を使用するコンテンツをレンダリングする場合は、`sourceProfile="docusaurus"` を渡してください。信頼できないメッセージやプライベートメッセージのレンダリングには、`@omnitron-dev/prism/components/content-renderer` の `Markdown` および `@omnitron-dev/prism/components/markdown-view` の `MarkdownView` が `embeddedMedia="text"` をサポートしており、通常のリンクをクリック可能な状態に保ちつつ画像の説明を表示できます。ソース・AST・ブロック・エッジの上限は受け入れられる入力量を制限するものであり、**実行時間を制限するものではありません**（Mermaid はブラウザのメインスレッドで実行されます）。ホスト所有ウィジェットは、ホストのアクセシビリティ、リソース、ネットワーク、および権限ポリシーに独自に従う必要があります。このレンダラーは表示機能を提供するものであり、証明検証やドメイン固有の証明セマンティクスを提供するものではありません。不変のリビジョン ID、ダイジェスト検証、認可、および公開はホストが管理します。不明なブロックや失敗したブロックは、検証に成功したかのように見せかけるのではなく、元のソースを保持します。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

Tiptap/ProseMirror を使用し、`ResearchDocument` と同じ Markdown、数式、図表、およびウィジェットのコントラクトを備えたブロック指向の科学エディターです。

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

`initialSource` は意図的に初期値として扱われ、キー入力ごとに制御される文字列ではありません。別のエディションを読み込む場合や競合を明示的に解決する場合は、React の `key` を差し替えてください。`onChange` は同期的な不変の `ResearchSnapshot`（`format`、`blocks`、`getSource()`）を受け取るため、保存操作でデバウンスされた更新を待つ必要はありません。内部の ProseMirror JSON ではなく、返された Markdown を永続化してください。リビジョン、認可、保存リクエスト、競合、およびコラボレーションはホストが管理します。

| プロパティ | 目的 |
| ---- | ------- |
| `initialSource` | 初期 Markdown。変更されていないブロックについては元のソースが保持されます。 |
| `onChange` | トランザクションのスナップショット。アプリケーション全体の再レンダリングを避けるため、最新のスナップショットを ref に保持してください。 |
| `ref` | `getSnapshot()`、`focus()`、および `getCaretOffset()`（`number \| undefined`）。 |
| `readOnly` | コントロールと編集可能サーフェスの両方をロックします。 |
| `maxSourceLength` | UTF-16 コード単位でのソース長の上限。research パーサーのグローバル上限によって制約されます。 |
| `labels`, `previewLabels` | エディターコントロールおよび共有される科学プレビュー用のラベル。 |
| `widgets` | 明示的でスコープ付きの `ResearchWidgets` レジストリ。 |
| `insertions` | ホストから提供される追加の `{ id, label, source, keywords? }` ブロックレシピ。 |
| `blockControls` | コンテキストブロックガターを 1 つ表示します（デフォルトは `true`）。非表示の場合でもキーボードコマンドは利用できます。 |
| `className`, `sx` | テーマ互換の表示カスタマイズ。 |

空の段落で `/` を入力すると挿入パレットが開きます。見出し、リスト、タスクリスト、コード、インライン数式、およびプレーンな GFM テーブルは編集可能な構造を持ちます。ブロック数式、図表、登録済みウィジェット、およびサポートされていない構文は、科学プレビューとソースダイアログを備えたアトミックブロックとしてソースを保持します。コンテキストガターでは、ホバーまたは選択中のブロックに対して挿入機能とブロックメニューを提供します。グリップをドラッグして並べ替えることができ、タッチデバイスではメニューを使用します。Ctrl/Command + Alt + Up/Down を使うと、ポインターを使わずに現在のブロックを移動できます。これら 3 つの操作パスはすべて ID ベースの ProseMirror トランザクションを共有し、古い ID を拒否して、移動した段落内のカーソル位置を保持します。各ブロック操作は独立したアンドゥステップとなり、隣接する文字入力とは分離されます。`blockMenu` と `dragBlock` のラベルはローカライズ可能です。ドキュメントに対してマウントされるガターは 1 つだけであり、科学コンテンツが別の編集可能な DOM ツリーにコピーされることはありません。ドキュメント全体およびブロックソースの編集は明示的な操作です。`readOnly` に切り替えると、開いている編集ダイアログが閉じられ、トランザクションコマンドがロックされます。サポートされていないテーブルのスパン結合や上限を超える操作は、暗黙的に平坦化または切り捨てられるのではなく拒否されます。ProseMirror フィルターがドキュメント、ブロックソース、またはリンク編集のトランザクションを拒否した場合、エディターは `source_rejected` を発生させ、ユーザーの入力内容を保持したままダイアログを開いた状態にします。

未編集のブロックは元の改行コードと構文を保持します。編集されたサポート対象ブロックは Markdown エスケープを伴ってシリアライズされます。これは、あらゆる編集後に**バイト単位で完全に一致することを保証するものではありません**。たとえば HTML クリップボード転送では通常の Markdown が正規化される場合があります。数式アトム、不透明な科学ソース、およびサポートされている書式設定は保持されます。参照形式のリンク、位置合わせされたテーブル、および未知の構文は、破壊的に近似変換されるのではなくソースブロックのまま維持されます。セッションブロック ID は安定した公開 ID や引用 ID ではないため、不変のエディション ID やソースロケーターはアプリケーション側のモデルで管理してください。

科学プレビューはビューポート付近で有効化されます。トランザクションごとに親ドキュメントを React が再レンダリングすることはなく、変更されていないブロックのシリアライズ結果は不変の ProseMirror ノード単位でキャッシュされます。ただし、シリアライズと構造検証にはドキュメントサイズに応じたコストがかかり、React ノードビューにもコストが伴います。ブラウザの入力遅延はパースやシリアライズとは切り離して計測してください。定数時間での編集や任意のドキュメントサイズに対する保証はありません。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

型付き知識リレーションのための設定可能な React Flow サーフェスです。データモデルは React Flow のノード座標から独立しています。リレーションは順序付けられた名前付きの入力・出力オカレンスを持つファーストクラスのノードであり、無関係なペアごとのエッジに平坦化されることはありません。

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

このコンポーネントはリレーションの正当性を保証しません。引用、仮説、導出、またはその他のどのリレーションを表すかはホストが決定します。異なるロールで同一の参加要素が重複して登場する場合も保持され、循環（サイクル）も許可されます。入力検証により、重複する ID や参照先のないダングリング参照は拒否されます。エンティティ ID とリレーション ID は独立した名前空間を持ちます。

| プロパティ | 目的 |
| ---- | ------- |
| `data` | エンティティとリレーションを含む `KnowledgeGraphData`。 |
| `visibleBudget` | 表示可能なエンティティ + リレーションノードの最大数。デフォルトは 300。 |
| `labels` | ローカライズされたコントロール、操作説明、および診断情報。 |
| `onSelect` | エンティティまたはリレーションの選択（選択解除を含む）。 |
| `layout` | `KnowledgeProjection` に対してホストから提供される座標。 |
| `onLayoutChange` | ドラッグ後の視覚的な座標。意味的なグラフの変更ではありません。 |
| `renderDetails` | 選択されたオブジェクト用のホストインスペクター。 |
| `height` | マップの高さ。デフォルトは 560px。 |
| `edgeLabelGap` | 計測されたロールラベルとノード間の最小キャンバス空間ギャップ。デフォルトは 8。 |
| `edgeLabelMaxWidth` | 折り返し前の最大ラベル幅（キャンバス単位）。デフォルトは 240。 |
| `className`, `sx` | スタイリングとテーマ統合。 |

検索可能なインデックスとマップは選択状態を共有します。展開コントロールを開くと、アクセシブルなフルスクリーンワークスペースが表示され、そのダイアログは選択状態とレイアウトを保持したまま、表示されているグラフタイトルからアクセシブル名（`aria-labelledby`）を取得します。Escape キーまたは折りたたみ操作でダイアログを閉じると、キーボードフォーカスが展開ボタンに戻ります（`labels.title`、`labels.expand`、`labels.collapse` でこれらのコントロールをローカライズできます）。キーボード操作可能なインデックスコントロールとリストビューは、空間ナビゲーションの代替手段を提供します。境界付きネイバーフッドでは、リレーションはそのすべての端点とセットでのみ受け入れられます。除外されたリレーションは UI 上で明示的に報告されます。大規模なグラフはインデックス表示から開始され、そこからユーザーがネイバーフッドを選択します。そのビューでエッジが表示されていなくても、関係が存在しないことを意味するわけではありません。認可されたデータのみを渡してください。この表示バジェットはアクセス制御、ストレージ制限、またはサーバーサイドページネーションの代替ではありません。デフォルトのグリッドは決定論的な初期レイアウトであり、因果順序を表すものではありません。座標を指定する際は `entityNodeId` と `relationNodeId` を使用してください。

ロールラベルは 1 つの計測済み配置レイヤーを共有します。順序付けられたすべてのオカレンスは、重複する参加要素を含め、完全なテキストと ID を保持します。Prism はレンダリングされたラベルボックスを計測し、長いロールを折り返して、他のラベルやノードと重ならない位置にボックスを配置します。ずらして配置されたラベルには、自身のパス中点へ向かう点線の引出線が付きます。この配置は計測されたジオメトリに対して決定論的ですが、大域的に最小のレイアウトを保証したり、位置によって意味的な優先度を表現したりするものではありません。

パス、テキスト、フォント、またはノード寸法が変更されると、コンポーネントは配置を再計算します。パンとズームは同じワールドジオメトリを変換します。フィットコントロールにはノード境界の外側にあるラベルも含まれ、その後の編集でもユーザーのビューポートが維持されます。受け入れられたすべてのエッジはマウントされたままになるため、ビューポートカリングによってロールが暗黙的に破棄されたり配置が変わったりすることはありません。引き続き `visibleBudget` によって受け入れられるインシデンス投影が制限されます。ラインを選択すると、そのリレーションと完全な順序付きポートリストを検査できます。検索可能なインデックスもキーボード向けの代替手段として引き続き利用できます。フォーカスを維持したままネストされたネイバーフッドナビゲーション（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）を管理するには、`@omnitron-dev/prism/components/knowledge-graph` の `useKnowledgeNavigation` を使用してください。

### エンジンの選定とスコープ {#engine-choices-and-scope}

科学向けエディターは既存の Tiptap/ProseMirror スタックを拡張しており、互換性のない第 2 のドキュメントモデルを導入することを回避しています。BlockNote は ProseMirror 上に既製のブロック体験を提供し、Lexical は別のエディター状態とプラグインシステムを提供します。Slate/Plate、Milkdown、Editor.js、Quill もそれぞれ異なる統合コントラクトを提供しています。このワークロードにおいて、自動的に高速になるものはどれ一つありません。選択されたアプローチでは、Prism のホストが所有する MUI デザイン、Markdown の保持、科学向けレンダリングを単一のコントラクトに統合しています。トランザクションの購読と分離された React レンダリングには、Tiptap の[パフォーマンスガイド](https://tiptap.dev/docs/guides/performance)が参考にされています。

検査可能なインタラクティブ関連図には React Flow が使用されています。安定したノードコンポーネント、メモ化された射影、境界付きビューの設計には、React Flow の[パフォーマンスガイド](https://reactflow.dev/learn/advanced-use/performance)が活かされています。Cytoscape や Sigma などの Canvas ベースや WebGL ベースのレンダラーも、実際の規模を計測したうえで集約概要向けにホストレベルで選択可能です。現在のコンポーネントは、無制限の数百万ノードを扱うキャンバスやセマンティック推論エンジンではありません。どちらのコンポーネントもアプリケーション側が所有するラベル、データ、ポリシー、拡張レジストリをサポートしており、特定のドメインバックエンドを必要としません。

Prism の研究向けエディターは、オープンな Tiptap/ProseMirror コア上に独自実装されたインターフェースです。有料の Tiptap Notion テンプレートは含まれていません。ブロックのインタラクションスタイルは、ストレージ形式や証明モデルではありません。リアルタイムの共同編集、永続的なブロック ID、オフラインドラフト、ドメイン固有のセマンティックコマンド、および証明検証には明示的なホストプロトコルが必要であり、ブロックコントロールによって暗黙的に提供されるものではありません。ブラウザ受け入れテストスイートでは、実際のドラッグ操作、キーボードによる移動、狭幅のダークレイアウト、アクセシビリティ、およびシリアライズされたソースの完全なスナップショットを網羅しています。別途用意された 2,000 ブロックの入力サンプルでは beforeinput からアニメーションフレームまでのタイミングを記録していますが、これらはローカルの診断計測値であり、フィールドでの INP や最速のエディターであることを主張するものではありません。

### その他のエクスポートコンポーネント {#additional-exported-components}

| コンポーネント / ヘルパー | エントリーポイント | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 検索可能な絵文字セレクター（約 80 kB gz のデータセット。ルートスコープに留めるためサブパス経由でインポートします） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | ピッカーの検索カタログを含まない単一絵文字グリフレンダラー |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | シンタックスハイライト用文法を含まないサニタイズ済み Markdown + HTML レンダラー（遅延読み込み KaTeX 用の `math` をサポート） |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | アスペクト比対応画像およびアクセシブルなアバター・バナー用アクションボタン（`CameraIcon`、`dimEmpty`、`dragging`） |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | 日付・時刻ピッカーやエディターバンドルを含まない独立したファイルアップロード用フォームフィールド |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | `<Dialog scroll="paper">` 向けの `sm` 未満で再利用可能なモバイルボトムシートスタイル |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | アイコンや削除コントロールを縮小させずにスペースなしの長いラベルを折り返すオプトインのチップスタイルヘルパー |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | `embeddedMedia="text"` テキストフローチャート許可リストを備えたスタンドアロンの Mermaid 図ブロック |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | MapLibre コントロール周辺で優先順位に従って重ならないマップラベルレイアウト |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | エディターの依存関係を含まない読み取り専用の構造化 TipTap 表示 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 識別可能な SVG 形状を備えたアクセシブルな共有レンジ数値比較テーブル |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | フォーカス保持機能を備えたアクセシブルな不透明カーソルページネーションバー（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | サーバー中立で正確な 10 進数・コイン数量フォーマットヘルパー（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | React や MUI に依存しないサーバー中立の更新モニターファクトリ |
| `<Rail>` | `@omnitron-dev/prism/components` | レスポンシブな `itemWidth` とホバー連動スクロール矢印を備えた CSS スクロールスナップ対応の水平アイテムレール |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | `<time>` ツールチップを備え、`later` → `soon` → `urgent` → `overdue` へと遷移するロケール対応カウントダウンステータスチップ |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | レイアウトを保持する読み込み状態を備えた折りたたみ可能な `tile`/`banner`/`compact` 配置スロット |
| `useAccordion` | `@omnitron-dev/prism/components` | 制御・非制御アコーディオン状態ヘルパー |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令的なバウンダリトリガーとスタックフレーム解析ヘルパー |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown スポイラープラグインおよび HTML↔Markdown 変換ヘルパー |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | カスタマイズ可能な TipTap ツールバープリミティブおよび拡張機能 |

## オプトインのコンポーネントインポート {#opt-in-component-imports}

Console は専用のパッケージエントリーポイントを通じてコンポーネントをインポートします。公開ビルドでは各エントリーポイントに JavaScript と型宣言の両方が含まれているため、アプリケーションはマップやリッチテキストエディターを読み込むことなく、ナビゲーション、フィードバック、データテーブルを使用できます。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下のコンポーネントグループは個別にインポート可能です：

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer`（さらに `content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 向けの専用スタイルシートサブパス `*/styles.css` も利用できます）。

`PrismProvider` とそのコアフックには `@omnitron-dev/prism/core`（または `stylis-plugin-rtl` を使用しない固定 LTR アプリ向けの `@omnitron-dev/prism/core/ltr`）、軽量な MUI v9 プリミティブと `PrismDatePicker` には `@omnitron-dev/prism/ui`、レイアウト構成には `@omnitron-dev/prism/layouts`、ストアには `@omnitron-dev/prism/state`、RPC と認証ガードには `@omnitron-dev/prism/netron`、そしてクライアント UI の依存関係を避ける場合はサーバー中立の `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` を使用してください。ルートバレルも互換性を維持していますが、オプトインインポートを利用することで、コンシューマーは依存関係グラフをより厳密に制御できます。

## 関連項目 {#see-also}

- [ブロック](./blocks.md) — コンポーネントから構築されたフルページ複合体
- [レイアウト](./layouts.md) — シェルコンポーネント
- [フォーム](./forms.md) — `<Field>` + スキーマ駆動フォーム
- [フックカタログ](./hooks-catalog.md) — 全 55 個の React フック
- [テーマ](./theme.md) — カラー、タイポグラフィ、ダークモード
