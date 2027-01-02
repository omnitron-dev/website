---
sidebar_position: 2
id: "ja/frontend/prism/components"
slug: "/ja/docs/frontend/prism/components"
title: "コンポーネントカタログ"
description: "Prism の各ウィジェットに関するコンポーネント別リファレンスです。"
locale: "ja"
canonicalId: "frontend/prism/components"
canonicalSha256: "6d5991d519077381"
---

# コンポーネントカタログ {#components-catalog}

タスクを選択してサンプルを試し、**Source code** を開いて TypeScript を確認できます。
このリファレンスは JavaScript を無効にした状態でも閲覧できます。

| タスク | 移動先 |
| --- | --- |
| エラーを説明する、または進行状況を表示する | [ステータスとフィードバック](#status--feedback) |
| 下書きを失わずにリロードを促す | [アップデート通知](#update-notices) |
| レコードを表示する | [データ表示](#data-display) |
| 画面間を移動する | [ナビゲーション](#navigation) |
| 入力を収集する | [フォーム](#input--form) |
| ページを配置する | [レイアウトユーティリティ](#layout--utility)または[ページレイアウト](./layouts.md) |
| ドキュメントワークスペースを構成する | [ドキュメントレイアウト](#doclayout)または[リサーチワークスペース](./research.md) |

画面全体のセクションについては [ブロック](./blocks.md) をご覧ください。
コンポーネントを組み込む前に、[インポート](#per-component-subpaths)および[キーボード操作](#accessibility--across-the-catalog)をご確認ください。

## ステータスとフィードバック {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

このサンプルは有効な状態から開始します。**Show validation error** を選択して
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
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | アイコンと色を制御します |
| `title` | `ReactNode` | — | 太字の先頭行 |
| `onClose` | `() => void` | — | 閉じるコールバック（`closable={true}` の場合のみ閉じるボタンを描画します） |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 視覚的な強調度 |
| `icon` | `ReactNode \| false` | （自動決定） | アイコンの上書き（`false` で非表示） |
| `closable` | `boolean` | `false` | 閉じるボタンを表示します（`onClose` でボタンを描画するために必須） |

**`<FormAlert>`** は**インライン**のフォームエラー表示のための標準的なコンポーネントです。toast や snackbar は一時的なバックグラウンドイベント専用として使い分けます。デフォルトは `severity="error"` で、メッセージは **children** として渡します（`error` prop はありません）。`autoScroll` が有効な場合は、`prefers-reduced-motion: reduce` を尊重します（`'smooth'` ではなく `behavior: 'instant'` を使用します）。`react-hook-form` と組み合わせて次のように使用します。

```tsx
const { formState, register } = useForm();

<form>
  {formState.errors.root && (
    <FormAlert>{formState.errors.root.message}</FormAlert>
  )}
  <input {...register('email')} />
</form>
```

### アップデート通知 {#update-notices}

新しいビルドが到着しても、エディターはマウントしたまま維持します。アプリケーションごとに
モニターを 1 つ作成し、その通知をルーターの上に描画してください。リーダーは
アプリケーション側の責務となります。この例では、サーバーが `/build.json` で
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

上記のリーダーはビルド ID のみを比較します。メンテナンス制御には、保留を明示的に
許可または終了する信頼済みステータスエンドポイントを使用してください。ブロッキング応答を
有効にする前に、各状態をどのように表示するかを決定してください。

| スナップショット | ユーザーに表示される内容 | 変化するタイミング |
| --- | --- | --- |
| `current` | 通知なし | 初回読み取り前の初期サーバースナップショットでもあります。 |
| `scheduled` | 非ブロッキングのお知らせ | エポックミリ秒指定のオプション `checkAt` により再読み取りを要求します。その時刻に達しても保留は開始されません。 |
| `holding` | 必須の `title` を持つモーダル | 検証済みステータス、または認証済みメンテナンス拒否後の `updates.hold(data)`。 |
| `unconfirmed` | ブロッキング通知が開いたまま維持される | 保留中に読み取りが失敗した、または接続が失われた場合。`updates.refresh()` を提供してください。 |
| `available` / `load-error` | 指定したアクションを伴う非ブロッキング通知 | 異なるビルド、または Vite のプリロードエラー。リソースエラーだけではアップデートを証明できません。 |

`useUpdateMonitor` はコンポーネントのライフサイクルに合わせてオブザーバーの開始と解放を行います。
デフォルトの間隔は通常時 60 秒、ブロック中は 5 秒です。読み取りは 5 秒でタイムアウトします。
非表示のタブやオフラインのタブはポーリングを停止し、復帰時に再確認します。読み取りの失敗だけでは
保留は解除されません。モーダルの背後でフォームをマウントしたままにしてください。Escape キーや
背景クリックでモーダルを閉じることはできません。モニターがタブをリロードしたり、ユーザー操作を
再試行したりすることはありません。
React や MUI を読み込まずに初期ブートストラップモジュールやサーバー中立コードでモニターを初期化するには、
`createUpdateMonitor`（およびその型である `UpdateMonitor`、`UpdateMonitorOptions`、
`UpdateObservation`、`UpdateSnapshot`）を `@omnitron-dev/prism/update-monitor` から
インポートしてください。これは `useUpdateMonitor` と `UpdateNotice` を UI エントリー内に保ったまま、
`@omnitron-dev/prism/components/alert` とまったく同じファクトリをエクスポートします。
[Console が失敗したルートをどのように処理するか](../../omnitron/console.md#publishing-console-updates)もあわせてご覧ください。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` は、Console や共同リサーチワークスペースで使用される
キーボード操作対応の通知ダイアログ `<NotificationCenter>` もエクスポートしています。
ダイアログを開いても項目が自動的に既読になることはありません。ホスト側が認可済みかつ
ページネーションされた `items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly`
フィルター状態、および `onOpenItem`、`onMarkRead`、オプションの `onMarkAllRead`
コールバックを提供します。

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

一時的なグローバル通知です。`<PrismProvider>` は snackbar ホストを自動では
マウント**しません**。`useSnackbar()` を呼び出す前に、アプリを `<SnackbarProvider>`
（`@omnitron-dev/prism/components/snackbar` または `@omnitron-dev/prism` からインポート）で
ラップしてください。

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
`defaultPosition`、`sx` を設定できます（`maxSnackbars` は互換性のために props 型で
宣言されていますが実行時には無視されます。同時に描画される snackbar は最大 1 つであり、
`show()` を呼び出すたびに現在のものが置き換えられます）。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ja" />

`<ConfirmDialog>` は制御コンポーネントです。`open` / `onClose` / `onConfirm` を
渡して使用してください（`useConfirmDialog` フックはありません）。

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

`onConfirm` には非同期関数を指定できます。解決を待つ間にスピナーを表示するには `loading` を
渡してください。内部的に `<ConfirmDialog>` は、React が無効状態をコミットする前に
素早いダブルクリックや再入コールバックが無視されるよう同期的な `acting` ref で `onConfirm` と
`onClose` の両方をガードし、`DialogActions` 上で押しっぱなしの `Enter` リピート（`event.repeat`）を
抑制します。さらに、`open && loading` によってフォーカス中のアクションボタンが無効化された場合、
または **Confirm** にフォーカスがある状態で `disabled` によって確定が取り消された場合（**Cancel** に
フォーカスがある場合は **Cancel** のフォーカスを維持）、`useLayoutEffect` 内で `[role="dialog"]` に
フォーカスを移動するため、フォーカスが `document.body` に落ちることがありません（即時の拒否や
レビュー途中の権限変更時でも、`Escape` がダイアログ内に閉じ込められた状態を維持します）。
`<DeleteDialog>` プリセットもエクスポートされています。`<ConfirmDialog>` または `<DeleteDialog>` に
`mobileSheet`（デフォルト `false`）を渡すか、`@omnitron-dev/prism/components/confirm-dialog` から
エクスポートされる `mobileDialogSheetSx` ヘルパーをカスタムの MUI `<Dialog scroll="paper" sx={mobileDialogSheetSx}>` に
適用すると、デスクトップや `fullScreen`、`scroll="body"` の挙動はそのままに、`sm` 未満の画面幅で
ボトムシートとして描画できます（最大 `90dvh`、safe-area および `env(keyboard-inset-height)` 対応、
スクロール可能なコンテンツと折り返し可能なアクションを備えています）。

証跡をスクロールしながらタイトルと決定ボタンを常に表示したままにする必要がある長時間の運用レビュー向けに、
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

レビューを安全に閉じられない間は `onClose` を省略してください。終了後は `useOverlayFocusReturn` によって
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

Prism テーマが統合された標準的な MUI ツールチップです。単一の子要素（Fragment ではないもの）を
ラップしてください。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="ja" />

ビューポート全体を対象とするローディングバーです。主な用途は Suspense のフォールバックです。

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

ポータル経由で描画するには `portal` を渡すか、`slots.progress` / `slotProps.progress` で
プログレスインジケーターを上書きしてください。`SplashScreen`（ブランド表示付きフルスクリーン）と
`Spinner`（インライン）もエクスポートされています。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="ja" />

データの読み込み中に表示するアニメーション付きプレースホルダーです。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` は MUI の Skeleton（`variant`: `text` / `circular` / `rectangular`）を
ラップしています。複合的なプレースホルダーには、専用の `<CardSkeleton>` および
`<TableSkeleton>` エクスポートを使用してください。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="ja" />

親しみやすい空状態（Empty State）カードです。空になり得るすべてのリストで使用してください。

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
イラストはありません）。`icon` は円形の色付きラッパー内に描画され、`illustration` は
そのまま描画されます。プリセットバリアントとして `SearchEmptyContent` と
`LoadingEmptyContent` が用意されています。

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

同期的なレンダリングエラーを捕捉します。非同期エラーやイベントハンドラーのエラーは捕捉しません。
それらはグローバルの window エラーハンドラーで処理されます。`fallback` を省略すると、
組み込みのエラー画面（開発モードではスタック詳細付き）が使用されます。

ルート境界をアウトレットの周囲に配置し、永続的なエディターはその外側に維持してください。
新しい `resetKeys` の値によってエラーが発生した場合、境界はフォールバックを 1 回表示します。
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

線形および円形のバリアントがあり、確定（determinate）モードと不確定（indeterminate）モードに
対応しています（単一の `<Progress>` エクスポートはないため、具体的なコンポーネントを選択してください）。

`CountdownRing` は経過時間（duration）ではなく**期限**（`Date` または ISO 文字列）までの
カウントダウンを行います。そのため、経過時間タイマーでは正しく扱えない再マウントや
バックグラウンドタブへの切り替え後も正確に動作します。`totalMs` は塗りつぶし割合の分母としてのみ
使用され、省略するとリングは満杯の状態から開始します。残り時間が `warningThresholdMs` を下回ると
`warningColor` に、期限を過ぎると `expiredColor` に切り替わります。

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

`StatCard` は `label` と `value`（どちらも必須）に加え、`change`（増減の向き付きで描画されるパーセンテージ）、`icon`、`color`、`subtitle`、`loading` を受け取ります。`Omit<CardProps, 'children'>` を継承しているため、`title` も（`Card` から継承された）有効な prop ですが、これは統計値ではなく*カードヘッダー*を表します。`title` と `total` を渡したタイルはヘッダーの下に空の統計値が描画されるため、誤ったペアを渡しても一見すると壊れているように見えません。幅の狭いコンテナでは、`StatCard` はインラインコンテナクエリ（`containerType: 'inline-size'`、`icon` 指定時は `containIntrinsicInlineSize: '12rem'`）を使用します。テキスト列はきれいに折り返され（`minWidth: 0`、`overflowWrap: 'anywhere'`）、ローディングスケルトンは `maxWidth: '100%'` に制限され、装飾用の `icon` ラッパー（`aria-hidden="true"`）は `10rem` 未満で自動的に非表示になります。

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覚的な強調度 |
| `title` | `ReactNode` | — | カードヘッダーのタイトル |
| `subheader` | `ReactNode` | — | カードヘッダーのサブタイトル |
| `headerAction` | `ReactNode` | — | ヘッダー右上のスロット |
| `actions` | `ReactNode` | — | フッターアクション行 |
| `disablePadding` | `boolean` | `false` | コンテンツのパディングを無効化 |

Card は MUI の `Card` を継承しているため、MUI の props（`onClick`、`elevation`、`sx` など）がそのまま渡されます。`CardSection` および `StatCard` もエクスポートされています。カードは通常 `<Grid>` 内に配置します — `<Card>` 自体はレイアウトを制御しません。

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
| `name` | `string` | — | イニシャルと alt テキストに使用 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | ステータスインジケータードット |
| `badge` | `ReactNode` | — | 角のバッジ（例：件数） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

フォールバックは**決定論的**です — 同じ名前からは常に同じ色とイニシャルが生成されるため、写真がない場合でもユーザーを視覚的に識別できます。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ja" />

`<Badge>` は MUI の Badge をラップしています（`badgeContent` / `variant="dot"` を使用します）。件数オーバーレイには（`count` / `max` を持つ）`<CountBadge>` ヘルパーの方が使いやすく、`<StatusDot>` は単独のステータスドットを描画します。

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

`max` を指定すると表示値が `+` 接尾辞付きで上限設定され（`99+`）、`variant="dot"` を指定すると数値なしのカラードットが表示されます。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ja" />

低レベルのテーブルです。ほとんどのアプリケーションテーブルでは、フィルタリング、ソート、ページネーション、行アクションを追加する [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) または `<AdminDataTable>`（`components/admin-filters` から再エクスポート）の使用をおすすめします。

`<Table>` は設定駆動型です — `columns` + `data` を渡します（`<TableRow>` / `<TableCell>` を組み合わせる MUI スタイルのコンポジションではありません）。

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

Prism 0.4.13 以降では、各レコードを識別する列に `rowHeader: true` を設定できます。そのセルはネイティブの行ヘッダーになり、スクリーンリーダーが別の列の計測値を読み上げる際に対象のレコードを識別できるようになります。
このコンポーネントは `selectable`、`sortable`、`paginated`、`rowGroup`（`{ key, label, header, collapsed? }` — 現在のページでグループごとにラベル付きの `<tbody>` を 1 つ描画し、選択不可の `data-group-header` 行は `TableViewport` の矢印キーナビゲーションでスキップされ、行コールバックで元のページインデックスを保持したままページネーション件数から除外されます）、および `loading` props もサポートしています（`TableProps` を参照）。`Table` と `AdminDataTable` はどちらも、ローカライズ可能な `scrollLabel` を備えた境界付き・キーボードフォーカス可能な `TableViewport` を使用します。ページネーションはスクロール領域の外側に配置されたままコンテナ幅に適応します（`onRowsPerPageChange` が省略された場合は 1 ページあたりの行数セレクターを非表示にし、現在のページサイズを重複排除し、再開時にページネーションメニューのロービングフォーカスをリセットします）。`maxHeight` で表示行数を制限できます。スティッキーヘッダーセルは不透明なテーマサーフェスを使用します。`onRowClick` を持つ行は、行自体にフォーカスがある場合に非リピートの `Enter` と `Space` を受け付けます（キー長押しによる `event.repeat` は無視されます）。ネストされたインタラクティブコントロール（`[role="combobox"]` や `[role="option"]` を含む）からのキーボードイベントは元の動作を維持します。

読みやすい列幅を確保するには、`TableColumn.minWidth` またはテーブルの `sx` を使用してください。`AdminDataTable` はテーブル全体の `minWidth` と個々の列の `ColumnDef.minWidth` を受け付けます。合成された MUI テーブルでは、同じビューポートをそのまま再利用できます。

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

ページネーションは `TableViewport` の外側に配置してください。`TableViewport` はスクロール領域を提供するものであり、行データやソート、あるいは第 2 のページネーション実装を提供するものではありません。

スクリーンリーダーユーザーと視覚的ユーザーの双方が視覚的マーカーと併せて正確な数値を必要とする共有範囲の数値比較向けに、`@omnitron-dev/prism/components/table`（`@omnitron-dev/prism/components` およびルートからも再エクスポート）は `ComparisonScale`（および `ComparisonScaleProps`、`ComparisonScaleRow`）をエクスポートしています。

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

`ComparisonScale` は行ヘッダー、装飾用の SVG ドットプロットトラック（`aria-hidden="true"`）、および `<bdi>` 値を持つネイティブの `<table>` を描画します。各行は 4 種類の異なるマーカー形状（`'circle' | 'square' | 'diamond' | 'triangle'`）のいずれかを使用します。`0` は範囲の開始位置に描画され、`null` はマーカーなしで `missingLabel`（デフォルトは `'—'`）を描画します。無効な範囲、重複した ID、未サポートの形状、または範囲外の値を指定すると `RangeError` がスローされます。

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table`（`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components`、`@omnitron-dev/prism` からも再エクスポート）は、`TableViewport` 上に構築されたサーバーページネーション・ソート・選択対応の管理テーブルを提供します。読み取り状態を明示的に分離しているため、クエリや認可の変更をまたいで古い行や不完全な合計件数が漏れることはありません。

| 状態 | Props | 描画時の挙動 |
| --- | --- | --- |
| 初回読み取りまたはスコープ変更 | `loading={true}`（`refreshing` より優先） | テーブルに `aria-busy="true"` を設定し、ビジー状態のテーブルの外側に `role="status"` ラベル（`loadingLabel`、デフォルトは `'Loading data…'`）を描画し、`aria-hidden` のスケルトン行を表示します。また、以前の行、`loadError`、`renderExpanded`、`bulkActions`、`TablePagination` を非表示にします（不完全な `0–0 of 0` の合計表示を抑制します）。 |
| 同一の認可済みページの再読み込み | 確定済みの `data` を伴う `refreshing={true}`（`loading={false}`） | `aria-busy="true"` を設定し、テーブルの外側で `refreshingLabel`（デフォルトは `'Refreshing data…'`、狭いビューポートでもきれいに折り返されます）を通知し、現在の行と範囲を読み取り専用で表示したままにします。ソート、選択、`TableViewport` のキーボードナビゲーション、ページネーションを無効化し（`<TablePagination key={busy ? 'pending' : 'ready'}>` によって開いているポータル化された 1 ページあたりの行数メニューを即座に閉じます）、`bulkActions` と部分的な `loadError` を非表示にし、`<tbody>` に `inert` を設定します。さらに、キー付き行または展開されたキー付き詳細行（`rowKey` または `row.id != null` / `data-keyed`、インタラクティブ行を `tabIndex={-1}` に維持し、グループフラグメントキーには `group:` をプレフィックス付与）からのキーボードフォーカスを `TableViewport`（`[role="region"]`）に退避させ、クリーンな再読み込み後にその正確な DOM ノードへフォーカスを復元します（ページネーションやソートの変更、ユーザー操作、または行の消失時には復元をキャンセルします）。また、セルや展開行内の **React ポータル** からのポインター、クリック、変更、送信、およびキーボードのアクティベーションをブロックします（`Tab` と `Escape` はフォーカス移動と解除のために有効なままにします）。 |
| 利用可能な行がない再読み込み | `data={[]}` を伴う `refreshing={true}` | `refreshingLabel` のステータスと `aria-hidden` スケルトンのみを描画し、`emptyMessage`、`loadError`、ページネーション、`Previous page` を非表示にします。 |
| 確定済みの空クエリ | `data={[]}`、`total={0}`、`!loading && !refreshing`、`loadError` なし | `<EmptyIcon />` と `emptyMessage`（`role="status"`）を描画し、ページネーション範囲は表示せず、ソートヘッダーは非インタラクティブなプレーン表示になります。 |
| 空の後続ページ | `data={[]}`、`total > 0`、`!loading && !refreshing`、`loadError` なし | `paginationLabels.emptyPage`（デフォルトは `'No rows on this page'`）を通知し、誤解を招く範囲表示を行わずに、`page > 0` の場合はフォーカス可能な `Previous page` ボタン（`paginationLabels.previousPage`）を描画します。 |
| 読み取り失敗 | 空でない `loadError`、`!loading && !refreshing` | `data={[]}` の場合：`loadErrorLabels.empty`（`'Could not load this data'`）とエラー詳細を表示し、`emptyMessage` とページネーションを抑制し、`page > 0` の場合は `Previous page` を有効なまま維持します。`data.length > 0` の場合：既存の行の上に警告バナー（`loadErrorLabels.partial`、`'Some of this data could not be loaded'`）を描画します。 |

`AdminDataTable` は以前のページの内部キャッシュを保持しません。読み込み中・再読み込み中・空・エラーの各状態を通じて永続的な `TableViewport` スクロール領域（ページネーションを除く）を参照するには、`viewportRef`（`Ref<HTMLDivElement>`）を渡してください（たとえば、詳細ドロワーが開いている間に起点となった行がテーブルから消えた場合のオーバーレイの `fallbackFocusRef` として使用します）。水平スクロール可能な `TableViewport` 内では、ボックスまたはフォーカスリングが左右どちらかの端でクリップされている `:focus-visible` コントロール（`button`、`a[href]`、`[role="button"]`）は、ページをスクロールしたり再度フォーカスを移動したりすることなく水平方向にスクロールして表示されます（`behavior: 'instant'`、LTR・RTL 両対応。プログラムによる再読み込みのフォーカス復元時はスキップされます）。一括操作ツールバーは、選択件数に `marginInlineEnd: 'auto'` を指定したフレックス折り返しを使用しており、`320px` 幅および 200% のテキストサイズでも LTR と RTL の両方でフォーカスリングをクリップすることなくきれいに折り返されます。ページネーションコントロールは、`onPageSizeChange` が省略された場合はページサイズセレクターを非表示にし、現在の `pageSize` を重複排除し、再開時にメニューフォーカスをリセットし、読み取り処理によって割り込まれた場合は開いているページサイズメニューを閉じ、`busy`/`loading` の間はキーボード操作で開始されたページネーションのフォーカスを `TableViewport` に退避させ、リクエストされたページが到着したら一致するページネーションボタン（後続ページが空になった場合は空ページの **Previous page** ボタン）にフォーカスを復元します。`refreshing` をオプトインするのは、認証済みユーザー、権限、ワークスペース、フィルター、ソート、ページがすべて変更されていない場合に**限定**してください。これらのいずれかが変更された場合は、以前の `data`、`total`、`selectedKeys`、開いている行メニュー、および `loadError` をクリアし、`loading={true}` を設定して、置き換えられたリクエストからの遅延応答を破棄してください。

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

`useChart` は、Prism テーマに基づくデフォルト設定（色、グリッド線、ツールチップ、フォント）にオーバーライドをマージします。テーマの一貫性を保つため、生の ApexCharts オプションを直接渡すのではなく、常にこのフックを経由してください。

スタンドアロンの `components/chart` エントリーにより、アプリケーションのメインコンポーネントバレルからチャートを分離できます。描画ライブラリは遅延読み込みされます。数値で高さを指定すると読み込み中にプロットの領域が確保され、ラッパーは flex/grid ワークスペース内で縮小できます。ツールチップと凡例は、カスタム CSS 変数プレフィックスを含め、アクティブなテーマを継承します。`prefers-reduced-motion` が有効な場合は、呼び出し側がアニメーションを有効にしていても無効になります。

運用上の時系列データには、直線、明示的な単位、およびローカル/UTC の時刻ラベルを使用してください。`ChartSeries` は `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>`、および `Array<{ x: string | number; y: [number, number] | null }>`（`rangeBar` と `rangeArea` の区間用。一方、トップレベルの `number[]` は円グラフ／ドーナツグラフ向けに数値のまま維持されます）を受け付けます。欠損サンプルには `null`（`y: null`）を使用し、0 で代用したり長い空白区間を線で繋いだりしないでください。正確な値が重要な場合は、アクセシブルな名前（`role="img"`、`aria-label`）と表形式の代替手段を提供してください。選択コントロールは、画像の外側にある通常のキーボード操作可能なボタンにする必要があります。`ChartLegends` は長いラベルを折り返します。

サポートされている `type` の値は、`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap` です。（`column` タイプはありません — 代わりに `bar` を使用してください。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="ja" />

スライドは `slides` 配列プロップではなく **children** として渡します：

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| プロップ | 型 | デフォルト |
| ---- | ---- | ------- |
| `children` | `ReactNode` (スライド) | — |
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

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="ja" />

`useLightbox` で開閉およびインデックスの状態を制御し、`getLightboxProps()` を `<Lightbox>`（`slides` 配列を受け取ります）にスプレッドして渡します。`controller` プロップはありません：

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

### マップ地点ピッカー {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="ja" />

ローカルの GeoJSON レイヤー上で地点を選択したり、マップをパンしたり、選択を解除したりできます。このサンプルはパッケージ化されたマップワーカーと独自データで動作します。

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

次の機能を追加します：`ratio` によるアスペクト比コンテナ（レイアウトシフトなし）、エラー時のフォールバック（`fallbackSrc` URL または `fallback` ReactNode）、`overlay`（`ReactNode | ((loaded: boolean) => ReactNode)`、`fallback` 表示時や `src`/`srcSet` が空のときでも描画されます）、デフォルトでの遅延読み込み（`disableLazy` で無効化可能）、およびオプションの読み込み時 `placeholder`。（プロップ名は `aspectRatio` ではなく `ratio` です。）ソースの更新（`src`、`srcSet`、`sizes`、`crossOrigin`、`referrerPolicy`）を行うと内部のレンダリング世代が進み、配下の `<img>` が同期的に再マウントされ、置き換えられた古いリクエストからの `onLoad`/`onError` コールバックは無視されるため、高速な `A → B → A` 遷移でも古いピクセルがちらつくのを防ぎます。

インタラクティブなアバターやバナーのアップロード／変更サーフェスには、`@omnitron-dev/prism/components/image` から（`Image` および `ImageWithDefault` とともに）`<ImageAction>` をインポートしてください：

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

`ImageAction` は、中央に `CameraIcon` を配置した 1 つのアクセシブルな `ButtonBase` で `<Image>` をラップします（`dimEmpty`、`open`、`dragging`、`disabled`、`fallback`、`aria-controls`/`aria-describedby`/`aria-haspopup`）。削除アクションを配置する場合は、内側にインタラクティブ要素を入れ子にするのではなく、兄弟ボタンとして配置してください。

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

各タグは `{ id, name, slug, postCount, … }` の形式で、クラウドは `postCount` に比例してタグのサイズを決定します。`variant="list"` を指定すると、代わりにランキングリストを描画します。`onTagClick` には完全なタグオブジェクトが渡されます。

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

| プロップ | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | パンくずリストの経路 |
| `heading` | `string` | — | パンくずリストの上に表示するページ見出し |
| `activeLast` | `boolean` | `false` | 最後のパンくず項目をクリック可能のままにする |
| `backHref` | `string` | — | 見出しの前に戻る矢印を表示する |
| `action` | `ReactNode` | — | 右側のアクションスロット |
| `linkComponent` | `ElementType` | — | クライアントサイド遷移用のルーター `Link` |

パンくずリンクをクライアントサイド遷移に保つには、`linkComponent`（例：react-router の `Link`）を渡してください。上位階層の項目には実際の遷移先を指定し、現在のページには `href` を指定しないでおきます。現在のページは `aria-current="page"` で通知されます。戻るリンク、パンくずリンク、および折りたたまれたオーバーフローリンクは、少なくとも `24 × 24` px のインタラクティブターゲットサイズを強制します。このサイトには、ハイドレーション前でもアクティブなテーマで両方の階層を読みやすく保つ Prism の補正が含まれています。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ja" />

ドロップダウンメニューです。`<IconButton>` や任意のトリガーと組み合わせて使用します：

`<Menu>` は設定駆動型です — `items`（`MenuItemDef[]`）を渡し、`useMenu` フックで開閉状態とアンカー状態を制御します。`<MenuItem>` や `<MenuDivider>` のような子コンポーネントはありません：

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

項目の形式：`{ key, label, icon?, onClick?, danger?, shortcut?, type? }`。右クリックメニュー用の `<ContextMenu>` バリアントもエクスポートされています。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ja" />

深いナビゲーション階層を持つサイト向けのマルチカラムドロップダウンです。設定駆動型であり、`data` 配列を渡します（`<MegaMenuColumn>` 子コンポーネントはありません）。`MegaMenu`（自動）、または明示的な `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` バリアントを使用してください：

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

ナビゲーションハブ向けのコンパクトなカードです。`<NavCard>` は `to` + `linkComponent` で遷移します（`href` ではありません）。`icon` は `ReactNode` です。`<NavCardGrid>` は（固定の `columns` 数ではなく）`minTileWidth` に基づいて自動的に折り返します：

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

サイドバーナビゲーションビルダーです。`<DashboardLayout>` が内部でこれを使用していますが、単体でも利用できます：

`data` プロップ（各要素がオプションの `subheader` と `items` 配列を持つセクション配列）によって駆動されます（アクティブ状態はルーターから自動的に導出されます）：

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

React のアイコン要素を直接渡すか、文字列のアイコンキーと `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` マップを組み合わせて渡してください（`render.navIcon` がない場合、文字列キーはそのままのテキストとして描画されます）。

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` は明示的なレイアウトバリアントです。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="ja" />

ページ上部のローディングバーです — ルート遷移中に表示されます。ルーターから現在の `pathname`（および必要に応じて `search`）を渡すと、それらが変化したときに完了します：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（デフォルト 100ms）により、高速な遷移でのちらつきを防ぎます。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="ja" />

`<Stepper>` は設定駆動型です — `steps` 配列を渡します（独立した `<Step>` コンポーネントはありません）：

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

デフォルトは水平方向です。サイドステッパーにするには `orientation="vertical"` を渡してください。`StepperActions` + `useStepper` が「次へ」「戻る」「リセット」の接続をカバーします。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ja" />

独立した `<Tab>` コンポーネントはありません。`{ value, label, content }` の `tabs` 配列を渡すか、`<TabPanel>` 子要素を組み合わせてください — `<Tabs>` は各パネルの `value` / `label` からタブストリップを構築し、アクティブなパネルを描画します。`onChange` は新しい値を直接受け取ります。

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

コンポーネントの外部でアクティブな値の状態を管理する必要がある場合は、`useTabs` フックが役立ちます。Prism の `MuiTab` テーマオーバーライドは、`:focus-visible` / `.Mui-focusVisible` に対して内側のキーボードフォーカスアウトライン（`outlineOffset: -4`）を適用するため、ヒットターゲットを変更することなく、スクロール可能なタブストリップ（`.MuiTabs-scroller`）の両端でフォーカスリングが切り取られずに表示されます。

非制御タブは有効な項目を選択します。すべての項目が無効な場合、アクティブなパネルはありません。`value` が欠落しているか無効になっている制御タブも、すべてのインラインパネルを非アクティブのままにします。読み取り専用プレビューやハイドレーション待ちのビューでは、無効化されたタブストリップの外側（または外部の `panelId` 経由）に初期コンテンツを描画しつつ、制御状態の `value` と `onChange` に選択状態を保持してください。その後タブを有効にすると、その選択がアクティブになります。`content` を省略してタブを外部パネルにリンクするには `TabItem` に `panelId` を渡し、`compactBelow`（`Breakpoint | number`）を設定すると `ResizeObserver` でタブストリップのフレックススロット（`action` を除く）を計測し、しきい値未満で `NativeSelect` に切り替わります — モード切り替え時にフォーカスを適切に引き継ぎ、`onChange` を発火せずに選択状態を維持し、パネルのロールを `role="region"` に切り替えます（閉じられるタブはすべての幅でタブのまま維持されます）。

タブを個別に閉じられるようにするには、各項目に `closable: true` を設定して `onClose(value)` を渡します。閉じるアイコンはそのタブの一部であり、タブにフォーカスがある状態で **Delete** キーを押すと閉じるリクエストが発生します。閉じるボタンをクリックしても、非アクティブなタブは選択されません。`closeDisabled` は選択を可能にしたまま閉じる操作を一時停止します。`closeLabel` はローカライズされたアクセシブル名を提供します。同じオプションが `TabPanel` 子要素でも動作します。閉じる操作はリクエストです：確認と削除、さらに制御モードでの選択管理は呼び出し側が担います。削除後、フォーカスは次の利用可能なタブへ移動します（最後のタブを閉じた場合は前のタブへ移動します）— ただし、フォーカスが閉じたタブまたは `document.body` に残っていた場合に限ります。別の場所へフォーカスを移動した場合（または遅延された閉じる操作をキャンセルした場合）は、保留中のタブフォーカス復元がキャンセルされるため、後からの削除によってフォーカスが奪われることはありません。すべてのタブが削除された場合、呼び出し側は作成コントロールや別の論理的な次のアクションにフォーカスを移す必要があります。デフォルトのタブは閉じられないままです。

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

コンテンツを `<ScrollSpyProvider>` でラップし、追跡対象の各領域を `<ScrollSpySection id="…">` でマークして、`useScrollSpy()` フックから表示中のセクション（`activeId`）を読み取り、独自のナビゲーションを駆動します。オールインワンの `<ScrollSpy items={…}>` ナビゲーションウィジェットはありません：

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

`activeId` を通じてどのセクションが表示領域にあるかを追跡します。ドキュメントページで使用されます。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ja" />

ルートが変更されるたびにウィンドウを先頭までスクロールバックします — ルーターから現在の `pathname` を渡してください：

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

ネイティブスクロールのクロスブラウザースタイリングです。精密ポインター環境では、サムはアイドル時に透明になり、コンテナのホバー時または内部へのキーボードフォーカス時に表示されます。表示・非表示によってスクロールポートのサイズは変化しません。タッチ入力および強制カラーモード（forced-colors mode）では、ネイティブコントロールの発見可能性が維持されます。

`autoHide` のデフォルトは `true` です。常にサムを表示するには `autoHide={false}` を設定してください。`hideScrollbar` はスクロール機能を維持したままバーを明示的に非表示にします。共有 CSS ベースラインにより、入れ子になったオーバーフロー領域にも同じ動作が適用されます。

## 入力とフォーム {#input--form}

### `Field`（名前空間: `Field.Text`、`Field.Select` など） {#field}

<PrismExample example="field" hydrate="visible" locale="ja" />

`Field` は react-hook-form と統合された入力コンポーネントの**名前空間**です。単一のポリモーフィックな `<Field>` 要素ではなく、`<Field.Text>`、`<Field.Select>`、`<Field.Number>` などを使用します。各フィールドは、囲んでいる react-hook-form の `FormProvider` から `name` によって値を読み取ります。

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
| ---- | ---- | ---- |
| `name` | `string` | react-hook-form のフィールドにマッピングされます（必須） |
| `rules` | `RegisterOptions` | フィールドごとの react-hook-form バリデーションルール |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI の `TextField` から継承されます |

フォームを [`<SchemaProvider>`](./forms.md) でラップすると、Zod スキーマのメッセージ（i18n 対応）がフィールドに自動的に反映されます。`rules` を指定するとフィールド単位で上書きできます。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ja" />

小さなステータス／カテゴリチップです（HTML フォームの `<label>` ではありません）。ステータスピルには `color` と `variant` を組み合わせて使用します。`StatusLabel` と `BooleanLabel` はプリセットです。

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

分離エントリは `@omnitron-dev/prism/components/label` です。バリアントは `soft`（デフォルト）、`filled`、`outlined`、`inverted` があります。色付きの soft ラベルは、テーマの paper サーフェスの色単体ではなく、その上に半透明の塗りを合成した色に対してコントラスト比を測定します。必要に応じて Prism の拡張トーナルスケールを使用し、小さなテキスト向けに 4.5:1 以上のコントラスト比を持つトーンを選択します。これにより、ダークモードでトーナルロールが反転するプリセットにも対応します。inverted ラベルは比較対象として白色のサーフェスを使用します。

色は引き続きテーマの CSS 変数とカスタムプレフィックスにバインドされます。適切なトーンを持たないプレーンな MUI パレットや、ブラウザでのみ解決可能なブランドカラーは、セマンティックテキスト色にフォールバックします。`sx` で見た目を上書きすることも可能ですが、サーフェス色やテキスト色を変更する場合は最終的なコントラスト比を確認してください。色だけでなく文字による状態表記も併記し、拡大・縮小される可視化コンポーネント内では読みやすいテキストサイズを保つようにしてください。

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

`debounce > 0` の場合、ユーザーの入力が停止してから指定したミリ秒後に `onChange` が発火し（生の文字列が渡されます）、呼び出し箇所ごとに `useDebounce` を組み込む手間を省けます。クリアボタンも組み込まれています。`aria-label` はプレースホルダーとは独立して入力欄のアクセシブルな名前を設定し、`clearTooltip` はクリアボタンの名前を設定します。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ja" />

`<DateRangePicker>` は `useDateRangePicker` フックによって制御されるダイアログです。フックの戻り値をスプレッド構文でそのまま渡します（日付は Day.js の値です）。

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

`variant` は `'input'`（デフォルト）または `'calendar'` を指定します。ダイアログをローカライズするには `translations` を渡してください（ダイアログの初回オープン時にオンデマンドで読み込まれる `@mui/x-date-pickers` バンドル向けの `loading`、`loadError`、`retry` も含まれます。読み込み中も Escape キーと Cancel ボタンは有効なままで、Apply はフィールドの読み込みとバリデーションが完了するまで待機し、読み込みに失敗した場合は Retry コントロール付きの `role="alert"` バナーが表示されます）。また、2つの入力欄を持つインラインフォームであり、Enter または Space キーでダイアログを開き、読み込み中でも外部からの `startDate`/`endDate` の更新を同期する `<DateRangeInput>` もエクスポートされています。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ja" />

「どのくらいの期間か」（TTL やタイムアウトなど）を入力するためのコンポーネントです。値は**秒単位**の期間です（`null` = 永続／無期限）。

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` は `number | null`（秒数）を受け取ります。カスタム数量には `1..9999` の範囲の整数（`/^\d+$/`）が必要です。空、ゼロ、負数、小数、指数表記、または範囲外の入力ドラフトは無効な状態のままとどまり、`onChange` を発火しません。フォーカスを外したり時間単位を変更したりしても、古い有効値が復活することはありません。無効なドラフトでは `aria-describedby` で関連付けられた可視の `role="alert"` メッセージが表示され、`setCustomValidity` によってネイティブの制約検証エラーが設定され（`Enter` によるフォーム送信をブロック）、`onValidityChange?: (valid: boolean) => void` に同期的に通知されるため、親のフォームやダイアログは `false` の間、確定ボタンを無効化できます。親からのエコーバック更新では、秒数がプリセットと一致する場合でもカスタムモードが編集可能なまま維持されますが、外部からの `value` 変更では、表現できない値を丸めることなくドラフトを置き換えます（たとえば、`1.5` 時間は `1.5` と表示され、修正されるかプリセットで置き換えられるまで `onValidityChange(false)` を報告します）。

単位セレクターには Prism のフォーカスリセット機能付き `Select` を使用しているため、`Escape` でキャンセルして再度開くと、ロービングフォーカスがアクティブなオプションにリセットされます。プリセットグループには `aria-label={labels?.title ?? 'Duration'}` が付与され、`rem` ベースのフレックス折り返しにより、幅 `320px` やテキストサイズ 200% でもコントロールが見切れることなく表示されます。プリセットのキャプション（`presets`）、カスタム単位の文字列（`hours`、`days`、`weeks`、`months`）、フィールドのアクセシブルな名前（`amount`、`unit`）、およびバリデーションメッセージ（`invalidAmount`、デフォルトは `'Enter a whole number from 1 to 9999.'`）をローカライズするには、`labels`（`DurationPickerLabels`）を渡してください。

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

値および変更通知には、小文字の ISO 3166-1 alpha-2 コードが使用されます。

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

変更はエディターのトランザクション時に同期的に配信されます。負荷の高い永続化処理やプレビューは、エディター側の正規ドラフトではなくホスト側でデバウンスしてください。無効化されたツールバー項目は `disabled` を `ButtonBase` に直接転送するため、利用できないコマンドは Tab ナビゲーションでスキップされ、アクティブ化できなくなります。また、`useToolbarState` は `canUndo` と `canRedo` を個別に評価するため、Undo スタックが空であっても Redo が無効化されることはありません。

ルートでシンタックスハイライトや編集機能が不要な場合にバンドルサイズを小さく抑えるには、次のようにします。

- `@omnitron-dev/prism/components/editor/plain` から `Editor` をインポートすると、lowlight の文法定義や言語ピッカーをバンドルせずに、同じツールバープリセットと編集可能なプレーンコードブロック（コードブロックの言語属性は保持されます）を利用できます。
- エディター関連の依存関係を取り込まずに読み取り専用で表示するには、`@omnitron-dev/prism/components/tiptap-renderer` から `TipTapRenderer` と `registerTipTapNode` をインポートします。

保存形式は TipTap の JSON ドキュメントです。編集と表示の間で高い移植性を持ち、全文検索のインデックス作成にも対応でき、生の HTML よりも安全です（レンダラーのエクスポート名は `TipTapRenderer` です。大文字の `T` にご注意ください）。

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ja" />

保存済みの TipTap ドキュメント、Markdown、または HTML を表示するには専用エントリポイントを使用します。コンテンツにハイライトされたコードが含まれる場合は、アプリケーションのエントリポイントでスタイルシートを一度インポートしてください。レンダラーは受け取ったコンテンツに応じて形式を自動選択します。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

主な props は `content`、`compact`、`className`、`sx`、`markdownComponents`、`routerLinkComponent` です（内部リンクをクライアントサイド遷移のままにするには、ルーター対応の `Link` を渡してください）。

シンタックスハイライトの文法定義なしで Markdown とサニタイズ済み HTML をレンダリングする場合は、`@omnitron-dev/prism/components/markdown-view` から `MarkdownView`（および `MarkdownProps`）をインポートしてください。これは `rehype-highlight` を省きつつ `rehypeRaw` → `rehypeSanitize` → カスタム `rehypePlugins` の順で処理し、`embeddedMedia="text"` やオプションの `math` をサポートします（`math` を有効にすると、`@omnitron-dev/prism/components/research/styles.css` とともに KaTeX を遅延読み込みし、`\$5` のような通貨表記を保護しクリップボードコピー時にはクリーンな TeX をコピーしながら、`$...$`, `$$...$$`, `\(...\)`, `\[...\]` およびフェンス付き `math`/`latex`/`tex` ブロックを描画します。なお、`content-renderer` 内の `Markdown` は `MarkdownView` にシンタックスハイライトを加えてラップしたもので、同じ `math` prop を共有します）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ja" />

`Cmd+K` スタイルのコマンドパレットです。`triggerKey`（デフォルトは `'k'` とプラットフォームのメタキーの組み合わせ）を通じて開閉状態を自己管理するため、`actions` を渡すだけで利用できます。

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

各アクションは `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }` の形式です。タイトルとキーワードによるあいまい検索、矢印キーと Enter での選択、Esc でのクローズに対応しています。制御モードで使用する場合は `open` / `onOpenChange` を渡してください。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ja" />

管理テーブルの上部に配置するフィルターツールバーです。`search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` の各フィルタータイプを備えています。状態は一元管理されており、`filters`（`FilterConfig[]`）を宣言し、単一の `values` オブジェクトを保持して、1つの `onChange` で更新します。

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

各フィルターは `{ key, type, label, options?, … }` の形式です。このモジュールは管理テーブル画面向けに `AdminDataTable`、`StatusChip`、`AmountCell` もエクスポートしています（ルートチャンクからフィルターツールバー全体やアイコンバレルを除外したい場合は、`@omnitron-dev/prism/components/admin-filters/admin-data-table` から `AdminDataTable` 単体を、`@omnitron-dev/prism/components/admin-filters/status-chip` から `StatusChip` 単体をインポートできます）。行選択チェックボックスや選択件数のアナウンスをローカライズするには、`AdminDataTable` に `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）を渡してください（なお、`<AdminFilters>` というエクスポートや組み込みの「ビューとして保存」機能はありません）。各コントロールは利用可能な幅の中で折り返されます。`search` フィルターは余白に合わせて伸長し、select や range コントロールはオーバーフローする前に縮小します。ツールバーごとにデバウンス付き検索フィールドは 1 つだけ使用してください。保留中のデバウンス編集は `searchKey` に紐づくため、検索フィールドの切り替え、外部からの `values` 更新、またはリセット呼び出しを行うと古い保留中の編集は即座にキャンセルされ、送信のエコーバック時には新しいキー入力がそのまま保持されます。また、発火時には無関係なフィルターの再レンダリングでデバウンスタイマーを再起動することなく、最新の非検索フィルター値がマージされます。

日付範囲は `<key>From` と `<key>To` に、数値範囲は `<key>Min` と `<key>Max` に格納されます。日付範囲を更新すると、他のフィルター値を保持したまま両端の値が 1 回の `onChange` で通知されます。`date-range` の入力欄やカレンダーポップオーバーをローカライズするには、`<FilterToolbar>` に `dateRangeTranslations` と `dateRangePickerTranslations` を渡してください。`date-range` エントリに個別の `placeholder` を指定すると、共通の日付範囲プレースホルダーを上書きできます。`boolean` トグルチップは `aria-pressed` を公開し、`multilineChipSx`（`minHeight: '2rem'`）によってきれいに折り返されます。一方、`number-range` フィルターは、セマンティックな `<fieldset>`/`<legend>` と `min`/`max` フィールド（`aria-label="<label> min"` / `"<label> max"`）の auto-fit グリッドを描画し、幅 `320px` やテキストサイズ 200% でも読みやすさを維持します。数値のゼロを含め、片側だけの範囲指定もアクティブなフィルターとして扱われ、リセット可能です。また、`onReset` を使ってホスト側独自のデフォルト値を復元できます。

## レイアウトとユーティリティ {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="ja" />

左、右、上、下に配置するサイドパネルです：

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

左・右アンカーには `width` を、上・下アンカーには `height` を使用します（プリセットの `size` prop はありません）。`variant` prop でバリアントを指定できます：
- `temporary`（デフォルト） — オーバーレイ表示し、バックドロップのクリックで閉じます
- `persistent` — コンテンツを押し出します
- `permanent` — 常に表示されます

一時的なドロワーでは、`PaperProps['aria-label']` または `PaperProps['aria-labelledby']` を指定しない限り、表示されている `title` 見出しに対して `aria-labelledby` が自動的に設定されます。`44×44` のヘッダー閉じるボタンをローカライズするには `closeLabel`（デフォルトは `'Close drawer'`）を渡し、`prefers-reduced-motion: reduce` が有効な場合は `transitionDuration={0}` が自動的に適用されます。`returnFocusRef` および `fallbackFocusRef`（単一の ref または `[viewportRef, searchRef]` のような順序付き ref 配列）を渡すと、閉じる際のフォーカス復元を `useOverlayFocusReturn` に委譲できます。`useOverlayFocusReturn` は `visualViewport`、クリッピングするスクロール祖先要素、および重なり合う兄弟要素に対する可視性をチェックしたうえで、最初に表示されているターゲットを選択します。

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ja" />

垂直方向に積み重ねるコンテンツラッパーです（一貫したセクションの `gap`、オプションで `fill` を指定可能）。タイトルやパンくずリストのヘッダーはレンダリング**しません**。上部に `<Breadcrumbs>` と見出しを組み合わせるか、レイアウトを使用してください。パンくずリストには、スタンドアロンの `<Breadcrumbs>` コンポーネント（上記）を使用します：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ja" />

ページ一覧には `DocSidebar` を、現在のページ内の見出しには `DocSectionNav` を使用します。各ページを別のタブで開けるように、安定した ID と `href` を指定してください。現在のページ ID は `activeId` として渡します。トピックをグループ化するだけの章には、`children` を指定して `href` を省略します。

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

静的な Lumen レイアウトでは、`DocSidebar` が現在のページのイニシャライザを自動的に登録します。カスタムインデックスでも同じ動作を使用できます。そのルートをスクロール可能な `nav` または `aside` の**内側**に配置し、サーバーとクライアントで安定したタイトルおよび最初の項目 ID を使用してください。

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

Lumen はドキュメントごとに 1 つのイニシャライザを収集します。これはキーボードフォーカス、サイドバー内のフラグメントターゲット、および読者による手動スクロールを尊重します。収集レンダラーがない場合や無効になっている場合、サーバーフックは空のオブジェクトを返します。スクリプトが無効な場合でも、現在のリンクはマークされたまま利用可能です。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ja" />

`<Accordion>` は設定駆動型です — `items` 配列を渡します（`<Accordion.Item>` 子コンポーネントはありません）。デフォルトでは 1 つのパネルのみ開きますが、複数のパネルを同時に開けるようにするには `multiple` を渡します：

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

各項目の構造：`{ id, title, subtitle?, content, icon?, disabled? }`。便利なラッパーである `<SimpleAccordion>` もエクスポートされており、SSR とハイドレーション間で外側のディープリンク用 `id` をそのまま維持しながら、`AccordionSummary` に決定論的な `useId()` ベースの `id` と `aria-controls` を割り当てます。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ja" />

`animate` モジュールは、アニメーション付きのグラデーションボーダーを備えた `Box` である `AnimateBorder` と、framer-motion の機能を遅延読み込みするプロバイダーである `MotionLazy` をエクスポートします（汎用的な `<Animate type="fade-up">` エントランスラッパーはありません）：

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

SVG をインライン化し、CSS マスク経由で色を適用します（デフォルトでは `currentColor` を使用します。`sx` を通じてテーマトークンなど任意の CSS カラーを渡すことができます）：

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

状態は Prism 設定ストア（`@omnitron-dev/prism/state` の `useSettingsStore`）によって管理され、localStorage に永続化されます。`<SettingsDrawer>` に `labels`（`title`、`reset`、`resetSettings`、`closeSettings`、`close`、`mode`、`colorMode`、`light`、`dark`、`system`）を渡すと、ドロワーの見出し（paper の `aria-labelledby` に紐付けられます）、パネルコントロール、およびテーマモード名をローカライズできます。

### 変更履歴 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ja" />

変更フィードをレンダリングします（単一の `<Changelog>` コンポーネントはありません — `<ChangelogEntry>` を子要素として `<ChangelogTimeline>` を構成してください）：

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

- **フォーカス管理** — モーダルやドロワーでの `useFocusTrap`、閉じる際の `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **キーボードナビゲーション** — メニュー、タブ、ステッパー、コマンドパレット、ライトボックスをフルサポート。
- **ARIA ロール** — 正しい `role` / `aria-*` 属性。
- **スクリーンリーダー用テキスト** — アイコンのみのボタンや状態インジケーター向けの `srOnly` スタイルヘルパー、`SkipLink`、および `announceToScreenReader`（`@omnitron-dev/prism/core`）。
- **モーションの軽減** — アニメーションは `prefers-reduced-motion` を尊重します。

ボタン、入力欄、セレクトは MUI v9 のアクセシビリティ基盤を継承しており、標準で WCAG 2.1 AA に準拠しています。

## Refs（React 19） {#refs-react-19}

すべての Prism コンポーネントは、標準の `ref` prop を通じて基盤となる DOM 要素を公開します。React 19 では `ref` が props を介して直接渡されるため、経由すべき **`forwardRef` ラッパーはなく**、利用側の呼び出し元でも `React.forwardRef` は不要です。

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

命令型ハンドルを公開するコンポーネントは、props インターフェースの `ref?: Ref<HandleType>` フィールドを通じてハンドル型を付与します。呼び出し側の使い心地は同じで、利用側で `useImperativeHandle` の定型処理を書く必要はありません。

## MUI v9 の slot props {#mui-v9-slot-props}

スロットを持つコンポーネント（`<TextField>`、`<Select>`、`<Autocomplete>` など）では、Prism は MUI v9 の `slotProps` API を再エクスポートしています。従来の `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 形式も後方互換性のために引き続き動作しますが、MUI v9 の開発モードでは非推奨の警告が出力されます。各利用箇所を編集するタイミングで、`slotProps={{ input: { … } }}` などへ移行してください。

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

同様の移行は、Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal / Drawer / Popover（`BackdropProps` → `slotProps.backdrop`）、および Autocomplete（`componentsProps` → `slotProps`）にも適用されます。

## コンポーネントのインポート {#per-component-subpaths}

以下のコントロールにはコンポーネントのバレルエクスポートを使用してください。マップやリサーチエディターなどの大規模な機能向けの専用エントリーポイントは、[パッケージインデックス](../../reference/api-index.mdx) に記載されています。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## その他のエクスポート {#also-exported}

以下は `@omnitron-dev/prism/components` からエクスポートされていますが、本ページに個別項目がなかったコンポーネントです。創作の例ではなく、実際のシグネチャとともに一覧表示しています — 抜けていたのは、これらが存在するという事実です。

### リストとレイアウト {#lists-and-layout}

| コンポーネント | シグネチャ | 概要 |
| -------------- | ---------- | ---- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | `@tanstack/react-virtual` をベースとしたウィンドウ化リストです。行はマウント時に計測されるため、**可変の高さが機能し**、スクロールを壊すことなく行を展開できます。スクロールや無関係な親の再レンダリングをまたいでキャッシュされた行の計測結果を維持するため、`getKey` を安定させ、並べ替え時には新しい `items` 配列を渡してください。親の高さが制限されていない場合（例：Dialog 内）は `maxHeight` を設定してください（自動高さのビューポートが表示されたままになるよう、`'strict'` ではなく `contain: 'content'` を適用します）。`onEndReached` は `loadMoreThreshold` に対して実際のスクロール距離を計測し、しきい値への到達ごとに 1 回発火します（また、追加された末尾が範囲内にとどまる場合にも再度発火します） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 各直接の子要素をグリッドセルでラップします |
| `ContentRoot` | styled `div` | コンテンツレンダラーが描画先とするスタイル付き `div` です |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | オプションのコンパクトレールを備えた[ドキュメントナビゲーション](#doclayout)です |

### コンテンツ {#content}

| コンポーネント | シグネチャ | 概要 |
| -------------- | ---------- | ---- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown`（`@omnitron-dev/prism/components` および `content-renderer` に含まれます）はシンタックスハイライトを追加します。`MarkdownView` は `@omnitron-dev/prism/components/markdown-view` からのみエクスポートされ（`@omnitron-dev/prism/components` からはエクスポートされません）、ハイライト用の文法なしでサニタイズされた Markdown と HTML をレンダリングします。どちらも遅延読み込みされる KaTeX 用の `math` を受け付けます |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | ピッカーのデータセットを読み込まずにセットから 1 つの絵文字を表示します（スタンドアロンサブパス `@omnitron-dev/prism/components/emoji`。Twemoji SVG の失敗状態は `native` グリフごとに分離して維持されます） |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` で使用されるような国旗アイコンです |
| `ImageWithDefault` | `(props: ImageProps)` | ソースの読み込みに失敗した場合にアイコンへフォールバックする `<Image>` です |

### フィードバックとオーバーレイ {#feedback-and-overlays}

| コンポーネント | シグネチャ | 概要 |
| -------------- | ---------- | ---- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | ページの端ではなくフロー内に配置されるアラートです。フォームエラーに関するポリシーは [フォーム](./forms.md) を参照してください |
| `SimpleSnackbar` | `{ … }` | プロバイダーなしの Snackbar — 上位に `<PrismProvider>` がないサーフェス向けです |
| `CustomPopover` | `{ … }` | `usePopover()` が想定しているポップオーバーです |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | オーバーフロー件数を表示する重なり合ったアバター群です |

### チャート {#charts}

| コンポーネント | シグネチャ | 概要 |
| -------------- | ---------- | ---- |
| `ChartLegends` | `{ … }` | チャートとは独立して使用できる凡例行です |
| `ChartLoading` | `{ sx, className, type }` | チャート形状のスケルトンです |

### ナビゲーションの内部構成要素 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal`、および `NavSectionMini` がナビゲーション API であり、上記で解説されています。これらを構成するパーツ（`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`）もエクスポートされており、4 つのプリセットでカバーされないナビゲーション形状をプロジェクトで構築できるようになっています。これらを使用するのはその場合のみにしてください。アクセシビリティの挙動はプリセット側に組み込まれています。

### その他のページ {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker`、および `MapCoverageLayer` には専用ページ [マップ](./maps.md) があります。`Field.*` 入力コンポーネントは [フォーム](./forms.md) に記載されています。

## リサーチドキュメント {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

`@omnitron-dev/prism/components/research` は、ソースを保持する Markdown → 型付きドキュメント → React の変換パスを追加します（また、Mermaid を読み込む前に厳格なテキストのみのフローチャートを受け入れつつ、Mermaid 以外のエンジンをソースブロックとして維持するための `embeddedMedia?: 'inline' | 'text'` をサポートするスタンドアロンの `ResearchDiagram` もエクスポートします）。`@omnitron-dev/prism/components/research/styles.css` を 1 度インポートしてください。GFM、安定した Unicode 見出しアンカー、アドモニション、タブ、KaTeX、および厳格な Mermaid 図をサポートしています。`parseResearchMarkdown(source, documentId)` はドキュメントツリー、見出しアウトライン、診断情報を返します。ノード属性にはソース位置が保持されます。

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

数式には `$...$` / `$$...$$` を、図には `mermaid` フェンスを、登録済みウィジェットには `{"type":"quantity","version":1,"props":{"value":3}}` を含む `prism` フェンスを使用します。`:::note`、`:::warning`、および `:::tab{label="..."}` をネストした `:::tabs` はディレクティブ構文を使用します。カスタムウィジェットは、明示的なバージョン付き prop バリデーションを備えた通常のホスト所有 React コンポーネントです。ソースから JavaScript をインポートしたり、コンポーネントを登録したり、アクセス権を付与したりすることはできません。レジストリはプロセス全体の状態ではなく、各ドキュメントに属します。また、`TipTapRenderer` は `nodeRenderers` と `inheritRegisteredNodes` を公開しています。既存のグローバル登録はデフォルトで引き続きサポートされますが、`ResearchDocument` では継承が無効化されます。

生の HTML や未サポートの構文は、ソース診断情報とともに不活性のまま維持されます。未サポートの図表エンジンはそのソースを保持します。Pintora が Mermaid として解釈されることはありません。TeX は trust を無効化し、展開およびサイズの制限付きで実行されます。Mermaid ソースはレンダラー設定を変更できません。レンダリングされた SVG はサニタイズされ、分離された SVG 画像として表示されます。これにより、ドキュメント側で制御された CSS をページに挿入することなくレイアウトスタイルが保持されます。アクティブ要素やリンクは削除され、ブラウザの画像境界によってスクリプト実行と外部リソースが遮断されます。テーマ変更は直列化されます。図は本来の幅を上限として中央揃えになり、狭い画面では横スクロールする前に 75% まで縮小されます。カスタムレンダラーでは、`@omnitron-dev/prism/components/doc-layout` の `diagramMediaStyle(viewBox, fit)` と `useDiagramFontRevision(fontFamily)` を再利用できます。明示的な `{#id}` 見出しアンカー、名前空間付きフラグメントリンク、および Docusaurus スタイルのコールアウト（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、余分なコロンを含むネストされたコールアウト、対にならないリテラルの開始行、コード・数式・生 HTML 内のそのままのフェンス、完全な HTML コメントまたは単純な対になる `<div>` の直後のコールアウト）を使用するコンテンツをレンダリングする場合は、`sourceProfile="docusaurus"` を渡してください。信頼できないメッセージやプライベートメッセージのレンダリングでは、`@omnitron-dev/prism/components/content-renderer` の `Markdown` と `@omnitron-dev/prism/components/markdown-view` が `embeddedMedia="text"` をサポートしており、通常のリンクをクリック可能なままにしながら画像の説明を表示できます。ソース・AST・ブロック・エッジの上限は受け入れる入力を制限するものであり、**実行時間を制限するものではありません**。Mermaid はブラウザのメインスレッド上で実行されます。ホスト所有のウィジェットは、ホストのアクセシビリティ、リソース、ネットワーク、および権限ポリシーに独自に従う必要があります。このレンダラーは表示機能を提供するものであり、証明検証やドメイン固有の証明セマンティクスを提供するものではありません。不変のリビジョン識別子、ダイジェスト検証、認可、および公開はホストが管理します。未知のブロックや失敗したブロックは、検証成功を装うのではなく、ソースのまま保持されます。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

Tiptap/ProseMirror と、`ResearchDocument` と同じ Markdown・数式・図表・ウィジェットの規約を使用したブロック指向の科学ドキュメント用エディターです。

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

`initialSource` は意図的に初期値専用となっており、キー入力ごとに制御される文字列ではありません。別の版を読み込む場合や競合を明示的に調整する場合は、React の `key` を差し替えてください。`onChange` は同期的なイミュータブル `ResearchSnapshot`（`format`、`blocks`、`getSource()`）を受け取るため、保存処理でデバウンス更新を待つ必要はありません。内部の ProseMirror JSON ではなく、返された Markdown を永続化してください。リビジョン、認可、保存リクエスト、競合管理、および共同編集はホストが管理します。

| Prop | 用途 |
| ---- | ---- |
| `initialSource` | 初期 Markdown。変更されていないブロックでは元のソースが保持されます。 |
| `onChange` | トランザクションスナップショット。アプリケーション全体の再レンダリングを避けるため、最新のスナップショットは ref に保持してください。 |
| `ref` | `getSnapshot()`、`focus()`、および `getCaretOffset()`（`number \| undefined`）。 |
| `readOnly` | コントロールと編集可能サーフェスの両方をロックします。 |
| `maxSourceLength` | UTF-16 コード単位でのソース長上限。リサーチパーサーのグローバル上限によって制約されます。 |
| `labels`, `previewLabels` | エディターコントロールおよび共通の科学プレビューラベル。 |
| `widgets` | 明示的にスコープ指定された `ResearchWidgets` レジストリ。 |
| `insertions` | ホストから提供される追加の `{ id, label, source, keywords? }` ブロックレシピ。 |
| `blockControls` | コンテキストブロックガターを 1 つ表示します（デフォルト `true`）。非表示にしてもキーボードコマンドは引き続き利用できます。 |
| `className`, `sx` | テーマ互換の表示カスタマイズ。 |

空の段落で `/` を入力すると挿入パレットが開きます。見出し、リスト、タスクリスト、コード、インライン数式、および通常の GFM テーブルは編集可能な構造を持ちます。ブロック数式、図表、登録済みウィジェット、および未サポートの構文は、科学プレビューとソースダイアログを備えたアトミックブロックとしてソースを保持します。コンテキストガターは、ホバーまたは選択されたブロックで挿入操作とブロックメニューを提供します。グリップをドラッグして並べ替え、タッチデバイスではメニューを使用してください。Ctrl/Command + Alt + Up/Down を使うと、ポインターなしで現在のブロックを移動できます。これら 3 つの操作経路はすべて ID ベースの ProseMirror トランザクションを共有し、古い ID を拒否し、移動された段落内のカーソル位置を維持します。個々のブロック操作は、前後のタイピングとは切り離された独立した取り消し（Undo）ステップになります。`blockMenu` および `dragBlock` ラベルはローカライズ可能です。ドキュメントに対してマウントされるガターは 1 つだけで、科学コンテンツが 2 つ目の編集可能 DOM ツリーにコピーされることはありません。ドキュメント全体およびブロックソースの編集は明示的な操作です。`readOnly` に切り替えると、開いている編集ダイアログが閉じられ、トランザクションコマンドがロックされます。未サポートのテーブルスパンや予算超過の操作は、暗黙的に平坦化または切り捨てられるのではなく拒否されます。ProseMirror フィルターがドキュメント、ブロックソース、またはリンク編集のトランザクションを拒否した場合、エディターは `source_rejected` を発生させ、ユーザーの入力内容を保持したままダイアログを開いた状態にします。

変更されていないブロックは、元の改行コードと構文を保持します。編集されたサポート対象ブロックは、Markdown エスケープを伴ってシリアライズされます。これはあらゆる編集後の厳密なバイト単位の保存を保証するものでは**ありません**。HTML クリップボード転送により通常の Markdown が正規化される場合があります。数式アトム、不透過な科学ソース、およびサポートされている書式は保持されます。参照形式のリンク、整列されたテーブル、および未知の構文は、破壊的に近似されるのではなくソースブロックのまま残ります。セッションブロック ID は安定した公開 ID や引用 ID ではないため、不変の版識別子とソースロケーターはアプリケーションのモデル側で保持してください。

科学プレビューはビューポート付近で有効化されます。React はトランザクションごとに親ドキュメントを再レンダリングせず、変更されていないブロックのシリアライズ結果はイミュータブルな ProseMirror ノードごとにキャッシュされます。シリアライズと構造バリデーションには依然としてドキュメントサイズに比例したコストがかかり、React ノードビューにもコストが伴います。ブラウザの入力レイテンシはパースやシリアライズとは切り離して計測してください。定数時間での編集や任意のドキュメントサイズに対する保証は行われません。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

型付き知識リレーションのための構成可能な React Flow サーフェスです。データモデルは React Flow のノード座標から独立しています。リレーションは、順序付けられ名前が付与された入出力オカレンスを持つファーストクラスのノードであり、無関係な 2 者間エッジに平坦化されることはありません。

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

このコンポーネントはリレーションの妥当性を保証しません。それが引用、仮説、導出、またはその他のリレーションのどれを表すかはホストが決定します。異なるロールで重複して登場する参加要素も保持され、循環も許可されます。入力バリデーションでは重複した ID やダングリング参照が拒否されます。エンティティ ID とリレーション ID は独立した名前空間を持ちます。

| Prop | 用途 |
| ---- | ---- |
| `data` | エンティティとリレーションを含む `KnowledgeGraphData`。 |
| `visibleBudget` | 表示可能なエンティティ＋リレーションノードの最大数。デフォルトは 300。 |
| `labels` | ローカライズされたコントロール、操作説明、および診断情報。 |
| `onSelect` | 選択解除を含む、エンティティまたはリレーションの選択。 |
| `layout` | `KnowledgeProjection` に対してホストが指定する座標。 |
| `onLayoutChange` | ドラッグ後の表示座標。セマンティックグラフの変更ではありません。 |
| `renderDetails` | 選択されたオブジェクト用のホストインスペクター。 |
| `height` | マップの高さ。デフォルトは 560px。 |
| `edgeLabelGap` | 計測されたロールラベルとノード間のキャンバス空間上の最小間隔。デフォルトは 8。 |
| `edgeLabelMaxWidth` | 折り返し前のラベルの最大幅（キャンバス単位）。デフォルトは 240。 |
| `className`, `sx` | スタイリングおよびテーマ統合。 |

検索可能なインデックスとマップは選択状態を共有します。展開コントロールは、選択状態とレイアウトを維持したまま、表示されているグラフタイトル（`aria-labelledby`）からアクセシブルな名前を取得するダイアログを持つアクセシブルなフルスクリーンワークスペースを開きます。Escape キーまたは折りたたみ操作でダイアログを閉じ、展開ボタンにキーボードフォーカスを戻します（これらのコントロールは `labels.title`、`labels.expand`、および `labels.collapse` でローカライズできます）。キーボード操作可能なインデックスコントロールとリストビューにより、空間ナビゲーションの代替手段が提供されます。制限された近傍（neighbourhood）は、すべての端点と揃っている場合にのみリレーションを受け入れます。UI は省略されたリレーションを明示的に報告します。大規模なグラフはユーザーが近傍を選択するためのインデックスから開始されます。そのビュー上にエッジが表示されていなくても、関係性が存在しないことを意味するわけではありません。認可済みのデータのみを渡してください。この表示予算はアクセス制御、ストレージ制限、またはサーバーサイドページネーションの代替ではありません。デフォルトのグリッドは決定論的な初期レイアウトであり、因果順序を示すものではありません。座標を指定する際は `entityNodeId` と `relationNodeId` を使用してください。

ロールラベルは 1 つの計測済み配置レイヤーを共有します。重複する参加要素を含め、順序付けられたすべてのオカレンスが完全なテキストと ID を保持します。Prism はレンダリングされたラベルボックスを計測し、長いロールを折り返し、他のラベルやノードと重ならないようにボックスを配置します。ずらして配置されたラベルには、自身のパス中点に向かう点線の引き出し線が表示されます。この配置は計測されたジオメトリに対して決定論的であり、大域的に最小なレイアウトを保証したり、位置によって意味的な優先度を符号化したりするものではありません。

このコンポーネントは、パス、テキスト、フォント、またはノードの寸法が変更されると配置を再計算します。パンとズームは同じワールドジオメトリを変換します。全体表示（fit）コントロールはノード境界外のラベルも含めて調整し、その後の編集ではユーザーのビューポートが維持されます。受け入れられたすべてのエッジはマウントされたままになるため、ビューポートカリングによってロールが暗黙的に破棄されたり配置が変わったりすることはありません。受け入れられる接続射影（incidence projection）は引き続き `visibleBudget` によって制限されます。線を選択するとそのリレーションと順序付けられた完全なポート一覧を確認でき、検索可能なインデックスもキーボード向けの代替手段として引き続き利用できます。フォーカスを維持したままネストされた近傍ナビゲーション（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）を管理するには、`@omnitron-dev/prism/components/knowledge-graph` の `useKnowledgeNavigation` を使用してください。

### エンジンの選択とスコープ {#engine-choices-and-scope}

科学エディターは既存の Tiptap/ProseMirror スタックを拡張しており、互換性のない 2 つ目のドキュメントモデルを導入することを避けています。BlockNote は ProseMirror 上に既製のブロック操作体験を提供し、Lexical は別のエディター状態とプラグインシステムを提供します。また、Slate/Plate、Milkdown、Editor.js、Quill はそれぞれ異なる統合コントラクトを備えています。このワークロードにおいて、いずれかが自動的に高速になるわけではありません。選択したアプローチでは、Prism のホスト所有の MUI デザイン、Markdown の保持、および科学的レンダリングを単一のコントラクトの下に維持します。トランザクションのサブスクリプションと分離された React レンダリングには、Tiptap の[パフォーマンスガイダンス](https://tiptap.dev/docs/guides/performance)が参考にされています。

検査可能なインタラクティブ関係図には React Flow を使用しています。安定したノードコンポーネント、メモ化されたプロジェクション、境界のあるビューの設計には、React Flow の[パフォーマンスガイダンス](https://reactflow.dev/learn/advanced-use/performance)を取り入れています。実際の規模を測定したうえで、集約された全体像の表示には Cytoscape や Sigma などの Canvas または WebGL レンダラーを引き続きホストレベルの選択肢として採用できます。現在のコンポーネントは、無制限の 100 万ノード対応キャンバスやセマンティック推論エンジンではありません。どちらのコンポーネントもアプリケーションが所有するラベル、データ、ポリシー、拡張レジストリをサポートしており、特定のドメインバックエンドを必要としません。

Prism リサーチエディターは、オープンな Tiptap/ProseMirror コア上に独自実装されたインターフェースです。有料の Tiptap Notion テンプレートは含まれていません。ブロックの操作スタイルは、ストレージ形式や証明モデルではありません。リアルタイム共同編集、永続的なブロック識別子、オフライン下書き、ドメイン固有のセマンティックコマンド、および証明検証には明示的なホストプロトコルが必要であり、ブロックコントロールによって暗黙的に提供されるものではありません。ブラウザ受け入れスイートでは、実際のドラッグ操作、キーボード移動、幅の狭いダークレイアウト、アクセシビリティ、およびシリアライズされたソースの正確なスナップショットをカバーしています。別途用意された 2,000 ブロックのタイピングサンプルでは、beforeinput からアニメーションフレームまでのタイミングを記録していますが、これらはローカルの診断測定値であり、フィールドでの INP や「最速のエディター」であることを主張するものではありません。

### その他のエクスポートコンポーネント {#additional-exported-components}

| コンポーネント / ヘルパー | エントリーポイント | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 検索可能な絵文字セレクター（約 80 kB gz のデータセット。ルート単位のスコープに保つためサブパスからインポートしてください） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | ピッカーの検索カタログを含まない単一絵文字グリフレンダラー |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | シンタックスハイライト用文法を含まないサニタイズ済み Markdown + HTML レンダラー（遅延読み込み KaTeX 用の `math` をサポート） |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | アスペクト比を保持する画像とアクセシブルなアバター・バナー用アクションボタン（`CameraIcon`、`dimEmpty`、`dragging`） |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | 日付・時刻ピッカーやエディターバンドルを含まない独立したファイルアップロード用フォームフィールド |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | `<Dialog scroll="paper">` 向けの `sm` 未満ブレークポイント用再利用可能モバイルボトムシートスタイル |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | アイコンや削除コントロールを縮小せずに、スペースを含まない長いラベルを折り返すためのオプトインチップスタイルヘルパー |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | `embeddedMedia="text"` のテキストフローチャート許可リストを備えたスタンドアロン Mermaid 図ブロック |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | MapLibre コントロール周辺で重ならない優先度順のマップラベルレイアウト |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | エディター依存関係のない読み取り専用の構造化 TipTap 表示 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 識別しやすい SVG 図形を備えたアクセシブルな共有レンジ数値比較テーブル |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | フォーカスを維持するアクセシブルな不透明カーソルページネーションバー（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | サーバー非依存の厳密な 10 進数・コイン数量フォーマットヘルパー（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | React や MUI に依存しないサーバー非依存のアップデートモニターファクトリー |
| `<Rail>` | `@omnitron-dev/prism/components` | レスポンシブな `itemWidth` とホバー連動スクロール矢印を備えた CSS スクロールスナップ対応水平アイテムレール |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | `<time>` ツールチップ付きで `later` → `soon` → `urgent` → `overdue` と遷移するロケール対応カウントダウンステータスチップ |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | レイアウトを維持するローディング状態を備えた折りたたみ可能な `tile`/`banner`/`compact` 配置スロット |
| `useAccordion` | `@omnitron-dev/prism/components` | 制御・非制御アコーディオン状態ヘルパー |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令型エラーバウンダリートリガーおよびスタックフレーム解析ヘルパー |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown スポイラープラグインおよび HTML↔Markdown 変換ヘルパー |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | カスタマイズ可能な TipTap ツールバープリミティブおよび拡張機能 |

## オプトイン形式のコンポーネントインポート {#opt-in-component-imports}

コンソールは専用のパッケージエントリーポイントを通じてコンポーネントをインポートします。公開ビルドには各エントリーの JavaScript と型宣言の両方が含まれているため、アプリケーションはマップやリッチテキストエディターを読み込むことなく、ナビゲーション、フィードバック、データテーブルを使用できます。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下のコンポーネントグループは個別にインポート可能です。

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer`（さらに `content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 用の専用 `*/styles.css` スタイルシートサブパスも用意されています）。

`PrismProvider` とコアフックには `@omnitron-dev/prism/core`（`stylis-plugin-rtl` を使用しない固定 LTR アプリの場合は `@omnitron-dev/prism/core/ltr`）、軽量な MUI v9 プリミティブと `PrismDatePicker` には `@omnitron-dev/prism/ui`、レイアウト構成には `@omnitron-dev/prism/layouts`、ストアには `@omnitron-dev/prism/state`、RPC と認証ガードには `@omnitron-dev/prism/netron` を使用し、クライアント UI の依存関係を避ける場合はサーバー非依存の `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` を使用してください。ルートバレルも互換性を維持していますが、オプトインインポートを使用することで利用側は依存関係グラフをより厳密に制御できます。

## 関連項目 {#see-also}

- [ブロック](./blocks.md) — コンポーネントから構築されたフルページ複合体
- [レイアウト](./layouts.md) — シェルコンポーネント
- [フォーム](./forms.md) — `<Field>` + スキーマ駆動フォーム
- [フックカタログ](./hooks-catalog.md) — 全 55 個の React フック
- [テーマ](./theme.md) — カラー、タイポグラフィ、ダークモード
