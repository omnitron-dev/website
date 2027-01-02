---
sidebar_position: 2
id: "ja/frontend/prism/components"
slug: "/ja/docs/frontend/prism/components"
title: "コンポーネントカタログ"
description: "Prism のウィジェットに関するコンポーネント別リファレンスです。"
locale: "ja"
canonicalId: "frontend/prism/components"
canonicalSha256: "5b82015ce77cad4e"
---

# コンポーネントカタログ {#components-catalog}

タスクを選択してサンプルを試し、**Source code** を開いて TypeScript を確認してください。
このリファレンスは JavaScript が無効な環境でも利用できます。

| タスク | 移動先 |
| --- | --- |
| エラーを説明する、または進行状況を表示する | [ステータスとフィードバック](#status--feedback) |
| 下書きを失わずにリロードを案内する | [更新通知](#update-notices) |
| レコードを表示する | [データ表示](#data-display) |
| 画面間を移動する | [ナビゲーション](#navigation) |
| 入力を収集する | [フォーム](#input--form) |
| ページを構成する | [レイアウトユーティリティ](#layout--utility) または [ページレイアウト](./layouts.md) |
| ドキュメントワークスペースを組み立てる | [ドキュメントレイアウト](#doclayout) または [リサーチワークスペース](./research.md) |

画面セクション全体には[ブロック](./blocks.md)をご利用ください。
コンポーネントを統合する前に、[インポート](#per-component-subpaths)および[キーボード操作](#accessibility--across-the-catalog)をご確認ください。

## ステータスとフィードバック {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

このサンプルは有効な状態から開始します。`FormAlert` を確認するには **Show validation error** を選択してください。メッセージはこのサンプル固有のものです。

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
| ---- | -- | ---------- | ---- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | アイコンと配色を決定します |
| `title` | `ReactNode` | — | 太字の先頭行 |
| `onClose` | `() => void` | — | 閉じるコールバック（`closable={true}` の場合のみ閉じるボタンを描画します） |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 視覚的な強弱 |
| `icon` | `ReactNode \| false` | (自動導出) | 上書き（非表示にする場合は `false`） |
| `closable` | `boolean` | `false` | 閉じるボタンを表示します（`onClose` でボタンを描画するために必要です） |

**`<FormAlert>`** は**インライン**のフォームエラー用の標準サーフェスです（toast/snackbar は一時的なバックグラウンドイベント用として予約されています）。デフォルトは `severity="error"` で、メッセージは **children** として渡します（`error` prop はありません）。`autoScroll` が有効な場合は `prefers-reduced-motion: reduce` を尊重します（`'smooth'` ではなく `behavior: 'instant'` を使用します）。`react-hook-form` と組み合わせて次のように使用します。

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

新しいビルドが到着してもエディターはマウントしたまま維持してください。アプリケーションごとにモニターを 1 つ作成し、その通知をルーターの上位にレンダリングします。リーダーはアプリケーション側が所有します。この例では、サーバーが `/build.json` で `{ "version": "…" }` を公開しており、HTML には対応する `<meta name="build">` が含まれています。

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

上記のリーダーはビルド ID のみを比較します。メンテナンスには、保留（hold）を明示的に許可または終了する信頼されたステータスエンドポイントを使用してください。ブロッキング応答を有効にする前に、各状態の表示方法を決定してください。

| スナップショット | ユーザーに表示される内容 | 変化するタイミング |
| --- | --- | --- |
| `current` | 通知なし | 最初の読み取り前の初期サーバースナップショットでもあります。 |
| `scheduled` | 非ブロッキングのお知らせ | エポックミリ秒単位の任意の `checkAt` により再読み取りを要求します。その時刻に達しても保留は開始されません。 |
| `holding` | 必須の `title` を持つモーダル | 検証済みのステータス、または認証済みメンテナンス拒否後の `updates.hold(data)`。 |
| `unconfirmed` | ブロッキング通知が開いたままになる | 保留中に読み取りが失敗した、または接続が失われました。`updates.refresh()` を提示してください。 |
| `available` / `load-error` | 提供したアクション付きの非ブロッキング通知 | 異なるビルドまたは Vite のプリロードエラー。リソースエラーだけでは更新を証明できません。 |

`useUpdateMonitor` はコンポーネントとともにオブザーバーを開始および解放します。
デフォルトのポーリング間隔は通常時が 60 秒、ブロック中が 5 秒です。
読み取りは 5 秒でタイムアウトします。非表示またはオフラインのタブではポーリングを停止し、復帰時に再確認します。読み取り失敗だけでは保留を解除できません。フォームはモーダルの背後にマウントしたまま維持してください。Escape キーや背景クリックでモーダルを閉じることはできません。モニターがタブをリロードしたり、ユーザー操作を再試行したりすることはありません。
React や MUI を読み込まずに初期ブートストラップモジュールやサーバー中立コードでモニターを初期化するには、`@omnitron-dev/prism/update-monitor` から `createUpdateMonitor`（およびその型 `UpdateMonitor`、`UpdateMonitorOptions`、`UpdateObservation`、`UpdateSnapshot`）をインポートしてください。これは `useUpdateMonitor` と `UpdateNotice` を UI エントリー内に保ったまま、`@omnitron-dev/prism/components/alert` とまったく同じファクトリーをエクスポートします。
[Console でルート失敗を処理する方法](../../omnitron/console.md#publishing-console-updates)も参照してください。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` は `<NotificationCenter>` もエクスポートしています。これは Console および共同リサーチワークスペースで使用されるキーボード操作対応の通知ダイアログです。ダイアログを開いても項目が自動的に既読になることはありません。ホスト側が認可・ページネーション済みの `items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` フィルター状態、`onOpenItem`、`onMarkRead`、および任意の `onMarkAllRead` コールバックを提供します。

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

一時的なグローバル通知です。`<PrismProvider>` はスナックバーホストを自動的にはマウント**しません**。`useSnackbar()` を呼び出す前に、アプリを `<SnackbarProvider>`（`@omnitron-dev/prism/components/snackbar` または `@omnitron-dev/prism` からインポート）でラップしてください。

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
| ---- | -- | ---------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` は `success` / `error` / `warning` / `info` / `close` のショートカットも公開しています。`<SnackbarProvider>` で `defaultDuration`、`defaultPosition`、`sx` を設定します（`maxSnackbars` は互換性のために props 型に宣言されていますが、実行時には無視されます。同時に描画されるスナックバーは最大 1 つで、`show()` を呼ぶたびに現在のものが置き換わります）。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ja" />

`<ConfirmDialog>` は制御コンポーネントです。`open` / `onClose` / `onConfirm` を渡してください（`useConfirmDialog` フックはありません）。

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

`onConfirm` には非同期関数を指定できます。解決中にスピナーを表示するには `loading` を渡してください。内部では `<ConfirmDialog>` が同期的な `acting` ref を用いて `onConfirm` と `onClose` の両方をガードし、React が disabled 状態をコミットする前の素早いダブルクリックや再入コールバックを無視します。また、`DialogActions` 上で長押しされた `Enter` のリピート（`event.repeat`）を抑制し、`open && loading` によってフォーカス中のアクションボタンが無効化された場合、または **Confirm** にフォーカスがある状態で `disabled` により確認が取り消された場合（**Cancel** にフォーカスがあった場合は **Cancel** にフォーカスを維持）には、`useLayoutEffect` 内で `[role="dialog"]` へフォーカスを移動します。これにより、フォーカスが `document.body` に落ちることがなく、即座の拒否やレビュー途中の権限変更が発生しても `Escape` がダイアログ内に閉じ込められたままになります。プリセットとして `<DeleteDialog>` もエクスポートされています。`<ConfirmDialog>` または `<DeleteDialog>` に `mobileSheet`（デフォルト `false`）を渡すか、`@omnitron-dev/prism/components/confirm-dialog` からエクスポートされる `mobileDialogSheetSx` ヘルパーをカスタム MUI `<Dialog scroll="paper" sx={mobileDialogSheetSx}>` に適用すると、デスクトップ、`fullScreen`、`scroll="body"` の挙動はそのままに、`sm` 未満の画面幅でボトムシート（最大 `90dvh`、セーフエリアおよび `env(keyboard-inset-height)` 対応、スクロール可能なコンテンツと折り返し可能なアクション）としてレンダリングできます。

証跡をスクロールしながらタイトルと決定ボタンを常に表示し続ける必要がある長時間の運用レビュー向けに、`@omnitron-dev/prism/components/confirm-dialog` は `<ReviewDialog>` もエクスポートしています。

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

レビューを安全に閉じられない状態では `onClose` を省略してください。閉じた後は `useOverlayFocusReturn` を介してトリガー要素にフォーカスが戻ります。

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

Prism のテーマが統合された標準的な MUI ツールチップです。単一の子要素（フラグメントではない要素）をラップしてください。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="ja" />

ビューポート全体のローディングバーです。典型的な用途は Suspense のフォールバックです。

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

ポータル経由でレンダリングする場合は `portal` を渡し、プログレスインジケーターを上書きする場合は `slots.progress` / `slotProps.progress` を指定してください。
`SplashScreen`（ブランドロゴ入り全画面表示）および `Spinner`（インライン表示）もエクスポートされています。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="ja" />

データの読み込み中に表示するアニメーション付きプレースホルダーです。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` は MUI の Skeleton（`variant`: `text` / `circular` / `rectangular`）をラップしています。複合プレースホルダーには、専用の `<CardSkeleton>` および `<TableSkeleton>` エクスポートを使用してください。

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

`illustration` と `icon` はどちらも `ReactNode` を受け取ります（組み込みの名前付きイラストはありません）。`icon` は円形のカラーラッパー内に描画され、`illustration` はそのまま描画されます。
プリセットバリアントとして `SearchEmptyContent` と `LoadingEmptyContent` が用意されています。

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="ja" />

`fallback` は単一の `FallbackProps` オブジェクト（`{ error, errorInfo, parsedStack, resetErrorBoundary }`）を受け取ります。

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

同期的なレンダーエラーを捕捉します。非同期エラーやイベントハンドラーのエラーは捕捉しません（それらはグローバルな window エラーハンドラーに渡されます）。
`fallback` を省略すると、組み込みのエラー画面（開発モードではスタック詳細付き）が使用されます。

ルートバウンダリーをアウトレットの周囲に配置し、永続的なエディターはその外側に維持してください。新しい `resetKeys` の値が失敗を引き起こした場合、バウンダリーはフォールバックを 1 回表示します。その後キーが変更されると、すでに表示されているフォールバックがリセットされます。これにより、同じ更新中に失敗したルートが再試行されるのを防ぎます。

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

リニア（直線）およびサーキュラー（円形）のバリアントがあり、確定（determinate）モードと不確定（indeterminate）モードの両方に対応しています。（単一の `<Progress>` エクスポートはありません。用途に応じた特定のコンポーネントを選択してください。）

`CountdownRing` は経過時間（duration）ではなく**期限**（`Date` または ISO 文字列）に向けてカウントダウンします。そのため、再マウントやバックグラウンド化されたタブをまたいでも正しく動作します（経過時間タイマーではこれらがずれてしまいます）。
`totalMs` は塗りつぶし割合の分母としてのみ使用され、省略した場合はリングが満タンの状態から開始します。`warningThresholdMs` を下回ると `warningColor` に切り替わり、期限を過ぎると `expiredColor` に切り替わります。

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

`StatCard` は `label` と `value`（どちらも必須）に加え、`change`（増減の向き付きで描画されるパーセンテージ）、`icon`、`color`、`subtitle`、`loading` を受け取ります。`Omit<CardProps, 'children'>` を拡張しているため、`Card` から継承された `title` も有効なプロップですが、これは統計値ではなく*カードヘッダー*を表します。`title` と `total` を渡したタイルは、ヘッダーの下に空の統計欄を描画するため、誤った組み合わせでも一見すると壊れているように見えません。幅の狭いコンテナでは、`StatCard` はインラインコンテナクエリ（`containerType: 'inline-size'`、`icon` 指定時は `containIntrinsicInlineSize: '12rem'`）を使用します。これにより、テキスト列はきれいに折り返され（`minWidth: 0`、`overflowWrap: 'anywhere'`）、ローディングスケルトンは `maxWidth: '100%'` に制限され、装飾用の `icon` ラッパー（`aria-hidden="true"`）は `10rem` 未満で自動的に非表示になります。

| プロップ | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覚的な強調度 |
| `title` | `ReactNode` | — | カードヘッダーのタイトル |
| `subheader` | `ReactNode` | — | カードヘッダーのサブタイトル |
| `headerAction` | `ReactNode` | — | ヘッダー右上のスロット |
| `actions` | `ReactNode` | — | フッターのアクション行 |
| `disablePadding` | `boolean` | `false` | コンテンツのパディングを無効化 |

`Card` は MUI の `Card` を拡張しているため、MUI のプロップ（`onClick`、`elevation`、`sx` など）がそのまま渡されます。`CardSection` と `StatCard` もエクスポートされています。カードは通常 `<Grid>` 内に配置されます。`<Card>` 自体はレイアウトを制御しません。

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

| プロップ | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | 画像 URL。指定がない場合はイニシャルにフォールバックします |
| `name` | `string` | — | イニシャルと alt テキストに使用されます |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | ステータスインジケーターのドット |
| `badge` | `ReactNode` | — | コーナーバッジ（例: 件数） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

フォールバックは**決定的**であり、同じ名前からは常に同じ色とイニシャルが生成されるため、写真がない場合でもユーザーを視覚的に識別できます。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ja" />

`<Badge>` は MUI の Badge をラップしています（`badgeContent` / `variant="dot"` を使用します）。件数オーバーレイには（`count` / `max` を備えた）`<CountBadge>` ヘルパーのほうが使いやすく、`<StatusDot>` は独立したステータスドットを描画します。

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

`max` は `+` 接尾辞付きで表示値の上限を設定します（`99+`）。`variant="dot"` は数値なしのカラードットを表示します。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ja" />

低レベルのテーブルです。ほとんどのアプリケーションのテーブルでは、フィルタリング、ソート、ページネーション、行アクションを追加した [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) または `<AdminDataTable>`（`components/admin-filters` から再エクスポート）の使用をおすすめします。

`<Table>` は設定駆動型であり、`columns` と `data` を渡して使用します（`<TableRow>` / `<TableCell>` を組み合わせる MUI スタイルではありません）。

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

Prism 0.4.13 以降では、各レコードを識別する列に `rowHeader: true` を設定してください。その列のセルがネイティブの行ヘッダーになるため、スクリーンリーダーが別の列の計測値を読み上げている間もレコードを識別できます。このコンポーネントは `selectable`、`sortable`、`paginated`、`rowGroup`（`{ key, label, header, collapsed? }` — 現在のページ上のグループごとにラベル付きの `<tbody>` を 1 つ描画し、選択不可の `data-group-header` 行は `TableViewport` の矢印キー操作でスキップされ、行コールバック内の元のページインデックスを保持したままページネーション件数から除外されます）、および `loading` プロップ（`TableProps` を参照）もサポートしています。`Table` と `AdminDataTable` のどちらも、ローカライズ可能な `scrollLabel` を備えた、サイズ制約付きでキーボードフォーカス可能な `TableViewport` を使用します。ページネーションはスクロール領域の外側に配置され、コンテナ幅に応じて調整されます（`onRowsPerPageChange` が省略された場合は 1 ページあたりの行数セレクターを非表示にし、現在のページサイズを重複排除し、再度開いたときにページネーションメニューのロービングフォーカスをリセットします）。`maxHeight` は行の表示高さを制限します。スティッキーヘッダーセルには不透明なテーマサーフェスが使用されます。`onRowClick` を持つ行は、行自体にフォーカスがある場合にリピートなしの `Enter` および `Space` を受け付けます（キー長押しによる `event.repeat` は無視します）。ネストされたインタラクティブコントロール（`[role="combobox"]` や `[role="option"]` を含む）からのキーボードイベントは、元の動作を維持します。

読みやすい列幅を確保するには、`TableColumn.minWidth` またはテーブルの `sx` を使用してください。`AdminDataTable` はテーブル用の `minWidth` と個々の列用の `ColumnDef.minWidth` を受け付けます。合成型の MUI テーブルでは、同じビューポートを直接再利用してください。

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

ページネーションは `TableViewport` の外側に配置してください。`TableViewport` が提供するのはスクロール領域のみであり、行データ、ソート、あるいは第 2 のページネーション実装ではありません。

スクリーンリーダーユーザーと視覚的ユーザーの双方が、視覚マーカーとあわせて正確な値を必要とする共有レンジの数値比較向けに、`@omnitron-dev/prism/components/table`（`@omnitron-dev/prism/components` およびルートからも再エクスポート）は `ComparisonScale`（`ComparisonScaleProps` および `ComparisonScaleRow` とともに）をエクスポートしています。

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

`ComparisonScale` は行ヘッダー、装飾用の SVG ドットプロットトラック（`aria-hidden="true"`）、および `<bdi>` 値を含むネイティブ `<table>` を描画します。各行には 4 種類の異なるマーカー形状（`'circle' | 'square' | 'diamond' | 'triangle'`）のいずれかを使用し、`0` はレンジの先頭に描画され、`null` はマーカーなしで `missingLabel`（デフォルトは `'—'`）を描画します。無効な境界値、重複した ID、サポートされていない形状、または範囲外の値を指定すると `RangeError` がスローされます。

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table`（`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components`、`@omnitron-dev/prism` からも再エクスポート）は、`TableViewport` 上に構築された、サーバーページネーション・ソート・選択対応の管理用テーブルを提供します。読み取り状態が明示的に分離されているため、クエリや認可の変更をまたいで古い行や不完全な合計値が漏れることはありません。

| 状態 | プロップ | 描画時の動作 |
| --- | --- | --- |
| 初回読み取りまたはスコープ変更 | `loading={true}`（`refreshing` より優先） | テーブルに `aria-busy="true"` を設定し、ビジー状態のテーブルの外側に `role="status"` ラベル（`loadingLabel`、デフォルト `'Loading data…'`）を描画し、`aria-hidden` のスケルトン行を表示して、以前の行、`loadError`、`renderExpanded`、`bulkActions`、`TablePagination` を非表示にします（`0–0 of 0` のような不完全な合計表示を抑制します）。 |
| 同一の認可済みページを再読み込み中 | 確定済み `data` を伴う `refreshing={true}`（`loading={false}`） | `aria-busy="true"` を設定し、テーブルの外側で `refreshingLabel`（デフォルト `'Refreshing data…'`、狭いビューポートでもきれいに折り返されます）を通知し、現在の行とレンジを読み取り専用で表示したまま、ソート、選択、`TableViewport` のキーボード操作、ページネーションを無効化します（開いているポータル化された 1 ページあたりの行数メニューは `<TablePagination key={busy ? 'pending' : 'ready'}>` によって即座に閉じられます）。また、`bulkActions` と部分的な `loadError` を非表示にし、`<tbody>` に `inert` を設定し、展開された詳細行をフラットな兄弟要素 `<TableRow key="detail:...">` として描画します（行の展開・折りたたみ・ソート時にメイン行を再マウントせず、フォーカスされたコントロールや未保存の編集内容を保持するため）。さらに、キー付き行、展開されたキー付き詳細行（`rowKey` または `row.id != null` / `data-keyed`、インタラクティブ行は `tabIndex={-1}` を維持）、無効化されたヘッダーコントロール（`<StyledTableHead>`）、または消える一括アクションから `TableViewport`（`[role="region"]`）へキーボードフォーカスを退避させ（一括アクションから開かれたポータル化ダイアログへのフォーカス復元はそのまま維持）、クリーンな再読み込み後にその正確な DOM ノードへフォーカスを復元します（ページネーションやソートの変更、ユーザー操作、行の欠落時は復元をキャンセルします）。そして、セル内または展開行内の **React ポータル** からのポインター、クリック、変更、送信、キーボード起動をブロックします（フォーカス移動と閉じる操作のため `Tab` と `Escape` は有効のままにします）。 |
| 使用可能な行がない状態での再読み込み | `refreshing={true}` かつ `data={[]}` | `refreshingLabel` ステータスと `aria-hidden` スケルトンのみを描画し、`emptyMessage`、`loadError`、ページネーション、`Previous page` を非表示にします。 |
| 確定済みの空クエリ | `data={[]}`、`total={0}`、`!loading && !refreshing`、`loadError` なし | `<EmptyIcon />` と `emptyMessage`（`role="status"`）を描画し、ページネーションのレンジは表示せず、インタラクティブでない通常のソートヘッダーを使用します。 |
| 空の後続ページ | `data={[]}`、`total > 0`、`!loading && !refreshing`、`loadError` なし | `paginationLabels.emptyPage`（デフォルト `'No rows on this page'`）を通知し、`page > 0` の場合は誤解を招くレンジを表示せずにフォーカス可能な `Previous page` ボタン（`paginationLabels.previousPage`）を描画します。 |
| 読み取り失敗 | 空でない `loadError`、`!loading && !refreshing` | `data={[]}` の場合: `loadErrorLabels.empty`（`'Could not load this data'`）とエラー詳細を表示し、`emptyMessage` とページネーションを抑制して、`page > 0` の場合は `Previous page` を有効のままにします。`data.length > 0` の場合: 既存の行の上部に警告バナー（`loadErrorLabels.partial`、`'Some of this data could not be loaded'`）を描画します。 |

`AdminDataTable` は以前のページを内部キャッシュに保持しません。ローディング、再読み込み、空、エラーの各状態をまたいで永続的な `TableViewport` スクロール領域（ページネーションを除く）を参照するには、`viewportRef`（`Ref<HTMLDivElement>`）を渡してください（たとえば、詳細ドロワーが開いている間に呼び出し元の行がテーブルから消えた場合のオーバーレイの `fallbackFocusRef` として使用できます）。水平スクロール可能な `TableViewport` 内部では、ボックスまたはフォーカスリングが左右どちらかの端でクリップされている `:focus-visible` コントロール（`button`、`a[href]`、`[role="button"]`）は、ページをスクロールしたりフォーカスを再度移動したりすることなく、水平方向に表示領域内へスクロールされます（LTR・RTL の両方で `behavior: 'instant'`。プログラムによる再読み込み時のフォーカス復元中はスキップされます）。一括アクションツールバーは、選択件数に `marginInlineEnd: 'auto'` を、一括アクションバーとページネーションコントロールに `scrollMarginBlock: '6px'` を指定したフレックス折り返しを使用しているため、`320px` 幅や 200% テキストサイズにおける LTR および RTL の環境でもフォーカスリングをクリップすることなく一括アクションがきれいに折り返されます。また、選択解除、全行削除、再読み込みを行うと、フォーカスが別の場所へ移動していない限り、削除された一括ボタンから `TableViewport` へフォーカスが戻ります。ページネーションコントロールは、`onPageSizeChange` が省略された場合にページサイズセレクターを非表示にし、現在の `pageSize` を重複排除し、再度開いたときにメニューフォーカスをリセットし、読み取り処理によって中断された場合に開いているページサイズメニューを閉じ、`busy`/`loading` 中はキーボード操作によるページネーションのフォーカスを `TableViewport` に退避させ、要求されたページが到着すると対応するページネーションボタンへ（後続ページが空になった場合は空ページの **Previous page** ボタンへ）フォーカスを復元します。`refreshing` を有効にするのは、認証済みユーザー、権限、ワークスペース、フィルター、ソート、およびページがすべて変更されていない場合に**限ってください**。これらのいずれかが変更された場合は、以前の `data`、`total`、`selectedKeys`、開いている行メニュー、および `loadError` をクリアし、`loading={true}` を設定して、置き換えられたリクエストからの遅延応答を破棄してください。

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

`useChart` は、指定したオーバーライド設定を Prism テーマのデフォルト値（色、グリッド線、ツールチップ、フォント）にマージします。テーマの一貫性を保つため、生の ApexCharts オプションを直接渡すのではなく、必ずこのフックを使用してください。

独立した `components/chart` エントリーポイントにより、チャート機能をアプリケーションのメインコンポーネントバレルから分離できます。描画ライブラリは遅延読み込みされます。数値で高さを指定すると、読み込み中に描画領域が確保されます。また、ラッパーは flex や grid のワークスペース内で縮小できます。ツールチップと凡例は、カスタム CSS 変数プレフィックスを含め、アクティブなテーマを継承します。`prefers-reduced-motion` が有効な場合は、呼び出し元がアニメーションを有効にしていても無効化されます。

運用上の時系列データには、直線、明示的な単位、およびローカル時刻または UTC 時刻のラベルを使用してください。`ChartSeries` は `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>`、および `Array<{ x: string | number; y: [number, number] | null }>`（`rangeBar` と `rangeArea` の区間用。円グラフ／ドーナツグラフ用のトップレベル `number[]` は数値のまま）を受け付けます。欠損サンプルには `null`（`y: null`）を使用し、0 で代用したり、長い空白期間を線で繋いだりしないでください。正確な値が重要な場合は、アクセシブルな名前（`role="img"`、`aria-label`）と表形式の代替手段を提供してください。選択コントロールは、画像の外側にある通常のキーボード操作可能なボタンにする必要があります。`ChartLegends` は長いラベルを折り返します。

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

`useLightbox` で開閉状態とインデックス状態を制御し、`getLightboxProps()` を `<Lightbox>`（`slides` 配列を受け取ります）にスプレッドして渡します。`controller` プロパティはありません。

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

ローカルの GeoJSON レイヤー上で地点を選択したり、マップをパンしたり、選択を解除したりできます。この例は、パッケージに同梱されているマップワーカーと独自データを使用して動作します。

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

次の機能を追加します：`ratio` によるアスペクト比コンテナ（レイアウトシフトを防止）、エラー時のフォールバック（`fallbackSrc` URL または `fallback` ReactNode）、`overlay`（`ReactNode | ((loaded: boolean) => ReactNode)`。`fallback` 表示中や `src`/`srcSet` が空の場合でも描画されます）、デフォルトでの遅延読み込み（`disableLazy` で無効化可能）、およびオプションの読み込み時 `placeholder`。（プロパティ名は `aspectRatio` ではなく `ratio` です。）ソースの更新（`src`、`srcSet`、`sizes`、`crossOrigin`、`referrerPolicy`）を行うと内部のレンダー世代が進み、内部の `<img>` が同期的に再マウントされ、置き換えられた古いリクエストからの `onLoad`/`onError` コールバックが無視されるため、高速な `A → B → A` 遷移時の古いピクセルのちらつきを防止できます。

インタラクティブなアバターやバナーのアップロード／変更領域には、`@omnitron-dev/prism/components/image` から（`Image` や `ImageWithDefault` とともに）`<ImageAction>` をインポートしてください。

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

`ImageAction` は、中央に `CameraIcon` を配置した 1 つのアクセシブルな `ButtonBase` 内で `<Image>` をラップします（`dimEmpty`、`open`、`dragging`、`disabled`、`fallback`、`aria-controls`/`aria-describedby`/`aria-haspopup`）。削除アクションを設ける場合は、その内部にインタラクティブ要素をネストせず、兄弟ボタンとして配置してください。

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

各タグは `{ id, name, slug, postCount, … }` の形式であり、クラウドは `postCount` に比例したサイズでタグを表示します。`variant="list"` を指定すると、代わりにランク付けされたリストを描画します。`onTagClick` は完全なタグオブジェクトを受け取ります。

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
| `heading` | `string` | — | パンくずリストの上にあるページ見出し |
| `activeLast` | `boolean` | `false` | 最後のパンくずをクリック可能のままにする |
| `backHref` | `string` | — | 見出しの前に戻る矢印を表示する |
| `action` | `ReactNode` | — | 右側のアクションスロット |
| `linkComponent` | `ElementType` | — | クライアントサイド遷移用のルーター `Link` |

パンくずリンクをクライアントサイド遷移に保つには、`linkComponent`（例：react-router の `Link`）を渡します。上位階層の項目には実際の遷移先を指定し、現在のページには `href` を設定しないでください。現在のページは `aria-current="page"` で通知されます。戻るリンク、パンくずリンク、および折りたたまれたオーバーフローリンクでは、少なくとも `24 × 24` px のインタラクティブターゲットサイズが強制されます。このサイトには、ハイドレーション前でもアクティブなテーマで両方の階層を読みやすく保つ Prism の補正が含まれています。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ja" />

ドロップダウンメニューです。`<IconButton>` または任意のトリガーと組み合わせて使用します。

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

アイテムの形式は `{ key, label, icon?, onClick?, danger?, shortcut?, type? }` です。右クリックメニュー用に `<ContextMenu>` バリアントもエクスポートされています。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ja" />

深いナビゲーションを持つサイト向けのマルチカラムドロップダウンです。設定駆動型であり、`data` 配列を渡します（`<MegaMenuColumn>` 子コンポーネントはありません）。`MegaMenu`（自動）、または明示的な `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` バリアントを使用してください。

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

ナビゲーションハブ用のコンパクトなカードです。`<NavCard>` は（`href` ではなく）`to` + `linkComponent` を使って遷移し、`icon` は `ReactNode` です。`<NavCardGrid>` は（固定の `columns` 数ではなく）`minTileWidth` に基づいて自動的に折り返します。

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

サイドバーナビゲーションビルダーです。`<DashboardLayout>` は内部でこれを使用していますが、単体でも利用できます。

`data` プロパティによって駆動されます。これは、オプションの `subheader` と `items` 配列を持つセクションの配列です（アクティブ状態はルーターから自動的に導出されます）。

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

React アイコン要素を直接渡すか、文字列のアイコンキーとともに `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` マップを渡します（`render.navIcon` を指定しない場合、文字列キーはリテラルテキストとして描画されます）。

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` は明示的なレイアウトバリアントです。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="ja" />

ページ上部のローディングバーで、ルート遷移中に表示されます。ルーターから現在の `pathname`（およびオプションで `search`）を渡すと、それらが変化したときに完了します。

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

デフォルトは水平方向です。サイドステッパーにする場合は `orientation="vertical"` を渡してください。`StepperActions` + `useStepper` で「次へ」「戻る」「リセット」の連携を行えます。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ja" />

個別の `<Tab>` コンポーネントはありません。`{ value, label, content }` の `tabs` 配列を渡すか、`<TabPanel>` 子要素を組み合わせて構成します。`<Tabs>` は各パネルの `value` / `label` からタブストリップを構築し、アクティブなパネルを描画します。`onChange` は新しい値を直接受け取ります。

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

コンポーネントの外部でアクティブ値の state を管理する必要がある場合は、`useTabs` フックが役立ちます。Prism の `MuiTab` テーマオーバーライドは、`:focus-visible` / `.Mui-focusVisible` に対して内向きのキーボードフォーカスアウトライン（`outlineOffset: -4`）を適用するため、ヒットターゲットを変更せずに、スクロール可能なタブストリップ（`.MuiTabs-scroller`）の両端でもフォーカスリングが切り取られずに表示されます。

非制御タブは有効な項目を自動的に選択します。すべての項目が無効な場合、アクティブなパネルはありません。`value` が存在しないか無効になっている制御タブでも、すべてのインラインパネルは非アクティブのままになります。読み取り専用プレビューやハイドレーション待機中のビューでは、制御された `value` と `onChange` state に選択状態を保持したまま、無効化されたタブストリップの外部（または外部の `panelId` 経由）に初期コンテンツを描画し、その後タブを有効化することでその選択をアクティブにできます。`content` を省略してタブを外部パネルにリンクするには、`TabItem` に `panelId` を渡します。また、`compactBelow`（`Breakpoint | number`）を設定すると、`ResizeObserver` を介してタブストリップのフレックススロット（`action` を除く）を計測し、しきい値未満では `NativeSelect` に切り替わります。このモード切り替え時にはフォーカスをクリーンに引き継ぎ、`onChange` を発火せずに選択を維持し、パネルのロールを `role="region"` に切り替えます（閉じられるタブはすべての幅でタブのまま維持されます）。

個別に閉じられるタブにするには、各項目に `closable: true` を設定し、`onClose(value)` を指定します。閉じるアイコンはそのタブの一部であり、タブにフォーカスがある状態で **Delete** キーを押すと閉じるリクエストが発生します。閉じるアイコンをクリックしても、非アクティブなタブは選択されません。`closeDisabled` は選択機能を残したまま閉じる操作を一時停止します。`closeLabel` はローカライズされたアクセシブルな名前を提供します。同じオプションは `TabPanel` 子要素でも動作します。閉じる動作はリクエストとして扱われ、確認や削除、さらに制御モードでの選択状態の管理は呼び出し元が担います。削除後、フォーカスは次の利用可能なタブへ移動し、最後のタブを閉じた場合は前のタブへ移動します（ただし、フォーカスが閉じたタブまたは `document.body` に留まっていた場合のみ）。フォーカスを別の場所へ移動する（または遅延された閉じる操作をキャンセルする）と、保留中のタブフォーカス復元はキャンセルされるため、後からの削除によってフォーカスが奪われることはありません。すべてのタブが削除された場合、呼び出し元は作成コントロールまたは別の論理的な次のアクションにフォーカスを移動する必要があります。デフォルトのタブは閉じられない設定のままです。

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

コンテンツを `<ScrollSpyProvider>` でラップし、追跡対象の各領域を `<ScrollSpySection id="…">` でマークしたうえで、`useScrollSpy()` フック（`activeId`）から表示中のセクションを読み取り、独自のナビゲーションを駆動します。オールインワンの `<ScrollSpy items={…}>` ナビゲーションウィジェットはありません。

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

`activeId` を介してどのセクションが表示されているかを追跡します。ドキュメントページで使用されます。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ja" />

ルートが変更されるたびにウィンドウを先頭までスクロールバックします。ルーターから現在の `pathname` を渡してください。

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

ネイティブスクロールのクロスブラウザースタイリングです。精密ポインタ（fine pointer）環境では、スクロールバーのつまみはアイドル時に透明になり、コンテナへのホバー時または内部へのキーボードフォーカス時に表示されます。表示状態が変化してもスクロールポートのサイズは変わりません。タッチ入力や強制カラーモード（forced-colors）では、ネイティブコントロールを常に認識可能な状態に保ちます。

`autoHide` のデフォルトは `true` です。常につまみを表示するには `autoHide={false}` を設定してください。`hideScrollbar` はスクロール機能は維持したままバーを明示的に非表示にします。共有 CSS ベースラインにより、ネストされたオーバーフロー領域にも同じ動作が適用されます。

## 入力・フォーム {#input--form}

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

各テキストフィールドは MUI の `TextField` の Props を拡張しており、さらに以下を備えています。

| Prop | 型 | 備考 |
| ---- | ---- | ----- |
| `name` | `string` | react-hook-form のフィールドにマッピング（必須） |
| `rules` | `RegisterOptions` | フィールド単位の react-hook-form バリデーションルール |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI `TextField` から継承 |

フォームを [`<SchemaProvider>`](./forms.md) でラップすると、Zod スキーマのメッセージがフィールドに伝播します（i18n 対応）。`rules` を指定するとフィールド単位で上書きできます。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ja" />

小さなステータス／カテゴリチップです（HTML フォームの `<label>` ではありません）。ステータスピルには `color` と `variant` を組み合わせて使用します。プリセットとして `StatusLabel` と `BooleanLabel` があります。

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

個別エントリーポイントは `@omnitron-dev/prism/components/label` です。バリアントは `soft`（デフォルト）、`filled`、`outlined`、`inverted` があります。色付きのソフトラベルでは、paper カラー単体ではなく、テーマの paper サーフェス上に半透明の塗りを合成した色に対してコントラストを計測します。必要に応じて Prism の拡張トーン・スケールを使用し、小さなテキスト向けに 4.5:1 以上のコントラスト比を持つトーンを選択します。これにより、ダークモードでトーンの役割が反転するプリセットにも対応しています。`inverted` ラベルは、比較対象として白いサーフェスを使用します。

カラーはテーマの CSS 変数とカスタムプレフィックスにバインドされたまま維持されます。適切なトーンを持たないプレーンな MUI パレットや、ブラウザ上でのみ解決できるブランドカラーは、セマンティックテキストカラーにフォールバックします。`sx` で表示を上書きできますが、サーフェスカラーやテキストカラーを変更する際は、結果のコントラストを確認してください。色だけでなく文字による状態表記も併記し、縮小・拡大されるビジュアライゼーション内でも判読可能なテキストサイズを使用してください。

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

`debounce > 0` の場合、ユーザーが入力を止めてから指定したミリ秒後に `onChange` が発火します（生の文字列を受け取ります）。呼び出し箇所ごとに `useDebounce` を組み込む手間を省けます。クリアボタンも内蔵されています。`aria-label` はプレースホルダーとは独立して入力欄に名前を付け、`clearTooltip` はクリアボタンに名前を付けます。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ja" />

`<DateRangePicker>` は `useDateRangePicker` フックによって制御されるダイアログです。フックの戻り値をスプレッドして渡します（日付は Day.js の値です）。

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

`variant` は `'input'`（デフォルト）または `'calendar'` です。ダイアログをローカライズするには `translations` を渡します（ダイアログを初めて開いたときにオンデマンドで読み込まれる `@mui/x-date-pickers` バンドル用の `loading`、`loadError`、`retry` も含まれます。読み込み中も Escape キーとキャンセルは有効なままで、適用はフィールドの読み込みとバリデーションが完了するまで待機し、読み込みに失敗した場合はリトライコントロール付きの `role="alert"` バナーが表示されます）。また、`<DateRangeInput>`（2 フィールドのインラインフォームで、Enter または Space でダイアログを開き、読み込み中でも外部の `startDate`/`endDate` 更新を同期します）もエクスポートされています。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ja" />

「どれくらいの期間か」（TTL やタイムアウトなど）の入力用コンポーネントです。値は**秒単位**の期間です（`null` = 恒久／無期限）。

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` は `number | null`（秒）を受け取ります。カスタム数量には `1..9999` の整数（`/^\d+$/`）が必要で、空、0、負数、小数、指数表記、または範囲外の下書き値は無効のまま `onChange` を発火しません。フォーカスを外したり時間単位を変更したりしても、以前の有効な値が復活することはありません。無効な下書き値は `aria-describedby` で関連付けられた可視の `role="alert"` メッセージを表示し、`setCustomValidity` でネイティブの制約バリデーションを設定して（`Enter` によるフォーム送信をブロック）、`onValidityChange?: (valid: boolean) => void` を同期的に通知するため、親のフォームやダイアログは `false` の間確定操作を無効化できます。親からエコーバックされた更新では、秒数がプリセットと一致してもカスタムモードの編集状態が維持されますが、外部からの `value` 変更では、表現できない値を丸めることなく下書き値を置き換えます（たとえば `1.5` 時間は `1.5` と表示され、修正されるかプリセットで置き換えられるまで `onValidityChange(false)` を報告します）。

単位セレクターには Prism のフォーカスリセット付き `Select` が使用されており（`Escape` でキャンセルして再度開くと、ロービングフォーカスがアクティブな選択肢にリセットされます）、レスポンシブな `min(...)` サイジングと `whiteSpace: 'normal'` / `overflowWrap: 'anywhere'` を備えているため、長い翻訳済み単位ラベルや `role="alert"` バリデーションメッセージも `320px` 幅かつテキストサイズ 200% で水平オーバーフローせずにきれいに折り返されます。プリセットグループは `aria-label={labels?.title ?? 'Duration'}` を持ち、`rem` ベースのフレックス折り返しによってコントロールが見切れないようになっています。プリセット見出し（`presets`）、カスタム単位文字列（`hours`、`days`、`weeks`、`months`）、フィールドのアクセシブル名（`amount`、`unit`）、およびバリデーションメッセージ（`invalidAmount`、デフォルトは `'Enter a whole number from 1 to 9999.'`）をローカライズするには、`labels`（`DurationPickerLabels`）を渡します。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ja" />

国旗と検索機能を備えた ISO 3166 国選択ドロップダウンです。**アセットフリー**であり、利用者側が `options` リスト（および任意で `getFlagSrc` リゾルバー）を提供します。Prism 自体は国データをバンドルしません。

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

値および変更イベントは小文字の ISO 3166-1 alpha-2 コードです（クリアするには `null` を渡し、グローバル選択肢用には任意の `worldwideValue` / `worldwideLabel` を渡します）。ピッカー内では、各国名はフィールドの値と表示される選択肢テキストから**1 回だけ**読み上げられ（国旗と地球アイコンのラッパーには `aria-hidden="true"` と `alt=""` が付きます）、選択肢ラベルは `320px` 幅かつテキストサイズ 200% でもきれいに折り返され（`overflowWrap: 'anywhere'`）、ISO コードのキャプションには `text.secondary` のコントラストが使用されます。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ja" />

TipTap ベースのリッチテキストエディターおよび読み取り専用レンダラーです。`toolbar` Prop には、**プリセット**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）または明示的な `{ items: [...] }` 設定を指定します（素の配列ではありません）。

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

変更はエディターのトランザクション時に同期的に通知されます。高コストな永続化やプレビューのデバウンスは、元のドラフトではなくホスト側で行ってください。無効化されたツールバー項目は `disabled` を直接 `ButtonBase` に転送するため、利用できないコマンドは Tab ナビゲーションでスキップされ、実行できなくなります。また、`useToolbarState` は `canUndo` と `canRedo` を独立して評価するため、元に戻す履歴が空であってもやり直しが無効化されることはありません。

ルートでシンタックスハイライトや編集機能が不要な場合にバンドルサイズを抑えるには、次のようにします。

- `@omnitron-dev/prism/components/editor/plain` から `Editor` をインポートすると、lowlight の文法定義や言語ピッカーをバンドルせずに、同じツールバープリセットと編集可能なプレーンなコードブロック（コードブロックの言語属性は保持されます）を利用できます。
- `@omnitron-dev/prism/components/tiptap-renderer` から `TipTapRenderer` と `registerTipTapNode` をインポートすると、エディターの依存関係を取り込むことなく読み取り専用表示を行えます。

保存形式は TipTap の JSON ドキュメントです。編集と閲覧の間で移植性が高く、全文検索のインデックス作成にも対応しており、生の HTML より安全です。（レンダラーのエクスポート名は `TipTapRenderer` で、2 番目の T も大文字である点にご注意ください。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ja" />

保存された TipTap ドキュメント、Markdown、または HTML を表示するには、専用のエントリーポイントを使用します。コンテンツにハイライトされたコードが含まれる場合は、アプリケーションのエントリーでスタイルシートを 1 回インポートしてください。レンダラーは受け取ったコンテンツから形式を自動判別します。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props は `content`、`compact`、`className`、`sx`、`markdownComponents`、`routerLinkComponent`（内部リンクをクライアントサイド遷移に保つため、ルーター対応の `Link` を渡します）です。

シンタックスハイライトの文法定義なしで Markdown とサニタイズ済み HTML をレンダリングする場合は、`@omnitron-dev/prism/components/markdown-view` から `MarkdownView`（および `MarkdownProps`）をインポートしてください。これは `rehypeRaw` → `rehypeSanitize` → カスタム `rehypePlugins` の順に処理を実行し、`rehype-highlight` を省きつつ `embeddedMedia="text"` および任意の `math`（`\$5` のような通貨表記を保護しながら、`$...$`、`$$...$$`、`\(...\)`、`\[...\]`、およびフェンス付き `math`/`latex`/`tex` ブロック向けに KaTeX と `@omnitron-dev/prism/components/research/styles.css` を遅延読み込みし、クリップボードコピー時にはクリーンな TeX をコピーします）をサポートします（`content-renderer` 内の `Markdown` は `MarkdownView` をシンタックスハイライト付きでラップしており、同じ `math` Prop を共有します）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ja" />

`Cmd+K` スタイルのコマンドパレットです。`triggerKey`（デフォルトはプラットフォームのメタキー + `'k'`）によって開閉状態を自己管理するため、`actions` を渡すだけで利用できます。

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

各アクションは `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }` の形式です。タイトルとキーワードによるあいまい検索に対応し、矢印キーと Enter で選択、Esc で閉じます。制御モードにする場合は `open` / `onOpenChange` を渡します。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ja" />

管理テーブルの上部に配置するフィルターツールバーです。`search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` の各フィルター種別に対応しています。状態は一元管理されており、`filters`（`FilterConfig[]`）を宣言し、単一の `values` オブジェクトを保持して、1 つの `onChange` で更新します。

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

各フィルターは `{ key, type, label, options?, … }` の形式です。このモジュールは管理テーブル画面向けに `AdminDataTable`、`StatusChip`、`AmountCell` もエクスポートしています（ルートチャンクにフィルターツールバー全体やアイコンバレルを含めないようにするには、`@omnitron-dev/prism/components/admin-filters/admin-data-table` から `AdminDataTable` のみを、`@omnitron-dev/prism/components/admin-filters/status-chip` から `StatusChip` のみをインポートしてください）。行選択チェックボックスや選択状態の読み上げをローカライズするには、`AdminDataTable` に `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）を渡します。（`<AdminFilters>` というエクスポートや、組み込みのビュー保存機能はありません。）各コントロールは利用可能な幅の中で折り返されます。`search` フィルターは余剰スペースを使って伸長し、セレクトや範囲指定コントロールはオーバーフローする前に縮小します。1 つのツールバーにつきデバウンス検索フィールドは 1 つだけ使用してください。保留中のデバウンス編集は `searchKey` に紐づけられているため、検索フィールドを切り替えたり、外部から `values` の更新を受け取ったり、リセットを呼び出したりすると古い保留中の編集は即座にキャンセルされます。また、エコーバックされた送信ではそれより新しいキー入力がそのまま保持され、発火時には検索以外のフィルターの最新値がマージされるため、無関係なフィルターの再レンダリングによってデバウンスタイマーが再開されることはありません。

日付範囲は `<key>From` と `<key>To` に、数値範囲は `<key>Min` と `<key>Max` に格納されます。日付範囲を更新すると、他のフィルター値を保持したまま両端の値が 1 回の `onChange` で通知されます。`date-range` の入力欄やカレンダーポップオーバーをローカライズするには、`<FilterToolbar>` に `dateRangeTranslations` と `dateRangePickerTranslations` を渡します。`date-range` エントリー個別の `placeholder` は、共通の日付範囲プレースホルダーを上書きします。`boolean` トグルチップは `aria-pressed` を公開し、`multilineChipSx`（`minHeight: '2rem'`）によってきれいに折り返されます。一方、`number-range` フィルターはセマンティックな `<fieldset>`/`<legend>` と自動フィットグリッドの `min`/`max` フィールド（`aria-label="<label> min"` / `"<label> max"`）を描画し、`320px` 幅かつテキストサイズ 200% でも判読性を維持します。数値の 0 を含め、片側のみ指定された範囲もアクティブとして扱われ、リセット可能です。`onReset` を使用すると、ホスト側で独自のデフォルト値を復元できます。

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

左右のアンカーには `width` を、上下のアンカーには `height` を使用します（プリセットの `size` prop はありません）。`variant` prop でバリアントを指定できます：
- `temporary`（デフォルト） — オーバーレイ表示になり、バックドロップのクリックで閉じます
- `persistent` — コンテンツを押し出して表示します
- `permanent` — 常に表示されます

一時ドロワー（temporary drawer）では、`PaperProps['aria-label']` または `PaperProps['aria-labelledby']` を指定しない限り、表示されている `title` 見出しへ `aria-labelledby` が自動的に設定されます。`44×44` のヘッダーにある閉じるボタンをローカライズするには `closeLabel`（デフォルトは `'Close drawer'`）を渡します。また、`prefers-reduced-motion: reduce` が有効な場合は `transitionDuration={0}` が自動的に適用されます。閉じる際のフォーカス復帰を `useOverlayFocusReturn` に委譲するには、`returnFocusRef` と `fallbackFocusRef`（単一の ref または `[viewportRef, searchRef]` のような順序付き ref 配列）を渡してください。`useOverlayFocusReturn` は `visualViewport`、クリッピングするスクロール祖先要素、および重なり合う兄弟要素に対して可視性を確認し、最初に可視となるターゲットを選択します。

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ja" />

垂直スタック型のコンテンツラッパーです（一貫したセクション `gap` と、任意の `fill` を持ちます）。タイトルやパンくずリストのヘッダーはレンダリング**しません**。その上に `<Breadcrumbs>` と見出しを組み合わせるか、レイアウトを使用してください。パンくずリストには、上記のスタンドアロン `<Breadcrumbs>` コンポーネントを使用します：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ja" />

ページには `DocSidebar` を、現在のページ内の見出しには `DocSectionNav` を使用します。各ページに安定した ID と `href` を付与して、別のタブでも開けるようにしてください。現在のページ ID は `activeId` として渡します。トピックをグループ化するだけの章には、`children` を指定して `href` を省略します。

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

静的な Lumen レイアウトでは、`DocSidebar` が現在のページ用のイニシャライザーを自動的に登録します。カスタムインデックスでも同じ動作を使用できます。そのルートをスクロール可能な `nav` または `aside` の**内側**に配置し、サーバーとクライアントで安定したタイトルおよび最初の項目 ID を使用してください。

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

Lumen はドキュメントごとに 1 つのイニシャライザーを収集します。キーボードフォーカス、サイドバー内のフラグメントターゲット、および読者の手動スクロールを尊重します。収集レンダラーがない場合や無効化されている場合、サーバーフックは空のオブジェクトを返します。スクリプトが無効な場合でも、現在のリンクはマークされたまま利用可能です。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ja" />

`<Accordion>` は設定駆動型（config-driven）です。`items` 配列を渡します（`<Accordion.Item>` 子コンポーネントはありません）。デフォルトでは 1 つのパネルのみ開きますが、複数のパネルを同時に開けるようにするには `multiple` を渡します：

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

項目の形状：`{ id, title, subtitle?, content, icon?, disabled? }`。利便性のためのラッパーとして `<SimpleAccordion>` もエクスポートされています。これは外側のディープリンク用 `id` を SSR とハイドレーションの間で維持したまま、`AccordionSummary` に決定的な `useId()` ベースの `id` と `aria-controls` を割り当てます。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ja" />

`animate` モジュールは、アニメーション付きのグラデーションボーダーを持つ `Box` である `AnimateBorder` と、framer-motion の機能を遅延読み込みするプロバイダーである `MotionLazy` をエクスポートします（汎用的な `<Animate type="fade-up">` のようなエントランスラッパーはありません）：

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

SVG をインライン化し、CSS マスク経由で色を適用します（デフォルトでは `currentColor` を使用します。`sx` を介したテーマトークンなど、任意の CSS カラーを渡せます）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

色ごとに別のコピーを書き出すことなく、アイコンに着色できます。

### 設定ドロワー — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ja" />

アプリ内の設定ドロワーです（テーマモード、レイアウト、カラープリセット）。アプリを `<SettingsProvider>` でラップし、`<SettingsDrawer>` を 1 回マウントして、`useSettingsDrawer` フック経由で開きます。`open` / `onClose` props を持つ単一の `<Settings>` コンポーネントはありません：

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

状態は Prism の設定ストア（`@omnitron-dev/prism/state` の `useSettingsStore`）によって管理され、localStorage に永続化されます。ドロワーの見出し（paper の `aria-labelledby` に紐付けられます）、パネルのコントロール、およびテーマモード名をローカライズするには、`<SettingsDrawer>` に `labels`（`title`、`reset`、`resetSettings`、`closeSettings`、`close`、`mode`、`colorMode`、`light`、`dark`、`system`）を渡します。

### 変更履歴 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ja" />

変更履歴のフィードをレンダリングします（単一の `<Changelog>` コンポーネントはありません。`<ChangelogEntry>` の子要素で `<ChangelogTimeline>` を構成します）：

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

すべてのインタラクティブコンポーネントは以下を備えています：

- **フォーカス管理** — モーダルやドロワーでは `useFocusTrap`、閉じる際には `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）を使用します。
- **キーボードナビゲーション** — メニュー、タブ、ステッパー、コマンドパレット、ライトボックスでフル機能の操作が可能です。
- **ARIA ロール** — 正しい `role` / `aria-*` 属性を設定します。
- **スクリーンリーダー用テキスト** — アイコンのみのボタンや状態インジケーター向けに、`srOnly` スタイルヘルパー、`SkipLink`、および `announceToScreenReader`（`@omnitron-dev/prism/core`）を提供します。
- **モーションの軽減** — アニメーションは `prefers-reduced-motion` を尊重します。

ボタン / 入力フィールド / セレクトは MUI v9 のアクセシビリティ基盤を継承しており、標準で WCAG 2.1 AA に準拠しています。

## Refs (React 19) {#refs-react-19}

すべての prism コンポーネントは、標準の `ref` prop を通じて基盤となる DOM 要素を公開します。React 19 では `ref` が props を通じて直接ルーティングされるため、間に挟む **`forwardRef` ラッパーは不要**であり、利用側の呼び出し箇所でも `React.forwardRef` は必要ありません。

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

命令的ハンドル（imperative handle）を公開するコンポーネントは、props インターフェースの `ref?: Ref<HandleType>` フィールドを介してハンドル型を付与します。呼び出し側の記述方法は同じであり、利用側で `useImperativeHandle` の定型コードを書く必要はありません。

## MUI v9 のスロット props {#mui-v9-slot-props}

スロットを持つコンポーネント（`<TextField>`、`<Select>`、`<Autocomplete>` など）では、prism は MUI v9 の `slotProps` API を再エクスポートしています。従来の `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 形式も後方互換性のために動作しますが、MUI v9 の開発モードでは非推奨の警告が出力されます。各利用箇所を編集するタイミングで `slotProps={{ input: { … } }}` などへ移行してください。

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

以下のコントロールにはコンポーネントバレルを使用してください。マップやリサーチエディターなどの大規模機能向けの専用エントリーポイントについては、[パッケージインデックス](../../reference/api-index.mdx)に記載されています。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## その他のエクスポート {#also-exported}

以下は `@omnitron-dev/prism/components` からエクスポートされていますが、ここまでに個別項目がなかったものです。架空の例ではなく実際のシグネチャとともに掲載しています（不足していたのはこれらが存在することの記載です）。

### リストとレイアウト {#lists-and-layout}

| コンポーネント | シグネチャ | 概要 |
| -------------- | ---------- | ---- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | `@tanstack/react-virtual` 上に構築されたウィンドウ化リストです。マウント時に行の高さを計測するため**可変高さに対応**しており、行が展開してもスクロールが崩れません。スクロールや無関係な親の再レンダリングを跨いでもキャッシュされた行の計測値が維持されるよう、`getKey` を安定させ、並び替え時には新しい `items` 配列を渡してください。Dialog 内など親の高さが制限されていない場合は `maxHeight` を設定します（自動高さのビューポートが表示されたままになるよう、`'strict'` ではなく `contain: 'content'` を適用します）。`onEndReached` は `loadMoreThreshold` に対する実際のスクロール距離を計測し、しきい値に到達するたびに 1 回発火します（末尾に追加された項目が引き続き範囲内にある場合も再発火します） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 各直接子要素をグリッドセルでラップします |
| `ContentRoot` | styled `div` | コンテンツレンダラーが描画先とするタイポグラフィコンテナです |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | オプションのコンパクトレールを備えた[ドキュメントナビゲーション](#doclayout)です |

### コンテンツ {#content}

| コンポーネント | シグネチャ | 概要 |
| -------------- | ---------- | ---- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown`（`@omnitron-dev/prism/components` および `content-renderer` に収録）はシンタックスハイライトを追加します。`MarkdownView` は `@omnitron-dev/prism/components/markdown-view` からのみエクスポートされ（`@omnitron-dev/prism/components` からはエクスポートされません）、ハイライト用の文法なしでサニタイズ済みの Markdown + HTML をレンダリングします。どちらも遅延読み込みされる KaTeX 用の `math` を受け付けます |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | ピッカーのデータセット全体を読み込むことなく、セットから 1 つの絵文字を表示します（スタンドアロンサブパス `@omnitron-dev/prism/components/emoji`、Twemoji SVG の読み込み失敗状態は `native` グリフごとに分離されます） |
| `FlagIcon` | `{ code?, src?, alt?, … }` | `CountrySelect` / `Field.CountrySelect` で使用される国旗アイコンです。単体で使用する場合はローカライズされた `alt` を設定してください（省略すると大文字の `code` にフォールバックし、明示的に `alt=""` を指定すると `code` があっても装飾用アイコンとして扱われます）。`src` がない場合や読み込みに失敗した場合、名前付きの国旗はフォールバックの `<span>`（内部に `aria-hidden="true" focusable="false"` の地球儀 SVG を配置）上で `role="img"` と `aria-label` を維持し、`src` を変更するとエラー状態がリセットされます |
| `ImageWithDefault` | `(props: ImageProps)` | ソースの読み込みに失敗した際にアイコンへフォールバックする `<Image>` です |

### フィードバックとオーバーレイ {#feedback-and-overlays}

| コンポーネント | シグネチャ | 概要 |
| -------------- | ---------- | ---- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | ページ端ではなくコンテンツフロー内に表示するアラートです。フォームエラーについては[フォーム](./forms.md)の方針を参照してください |
| `SimpleSnackbar` | `{ … }` | プロバイダーなしのスナックバーです。上位に `<PrismProvider>` がないサーフェス向けです |
| `CustomPopover` | `{ … }` | `usePopover()` が対象とするポップオーバーです |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | オーバーフロー件数を表示する重ね合わせアバターグループです |

### チャート {#charts}

| コンポーネント | シグネチャ | 概要 |
| -------------- | ---------- | ---- |
| `ChartLegends` | `{ … }` | チャートとは独立して使用できる凡例行です |
| `ChartLoading` | `{ sx, className, type }` | チャート形状のスケルトンです |

### ナビゲーション内部要素 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal`、および `NavSectionMini` はナビゲーション API であり、上記で説明しています。これらを構成するパーツ（`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`）も、4 つのプリセットではカバーされないナビゲーション形状をプロジェクト側で構築できるようエクスポートされています。これらの利用はそのような場合にのみ留めてください。アクセシビリティの振る舞いはプリセット側が担っています。

### その他 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker`、および `MapCoverageLayer` には専用のページがあります：[マップ](./maps.md)。`Field.*` 入力コンポーネントは[フォーム](./forms.md)に記載されています。

## 研究ドキュメント {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

`@omnitron-dev/prism/components/research` は、ソースを保持する Markdown → 型付きドキュメント → React のパスを追加します（また、非 Mermaid エンジンをソースブロックとして維持したまま、Mermaid を読み込む前に厳格なテキストのみのフローチャートを受け入れるために `embeddedMedia?: 'inline' | 'text'` をサポートするスタンドアロンの `ResearchDiagram` もエクスポートします）。`@omnitron-dev/prism/components/research/styles.css` を一度だけインポートしてください。GFM、安定した Unicode 見出しアンカー、アドモニション、タブ、KaTeX、および厳格な Mermaid 図表をサポートしています。`parseResearchMarkdown(source, documentId)` はドキュメントツリー、見出しアウトライン、および診断情報を返します。ノード属性にはソース位置が保持されます。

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

数式には `$...$` / `$$...$$`、図表には `mermaid` フェンス、登録済みウィジェットには `{"type":"quantity","version":1,"props":{"value":3}}` を含む `prism` フェンスを使用します。`:::note`、`:::warning`、およびネストされた `:::tab{label="..."}` を持つ `:::tabs` ではディレクティブ構文を使用します。カスタムウィジェットは、明示的なバージョン付き props バリデーションを備えた通常のホスト所有 React コンポーネントです。ソースから JavaScript をインポートしたり、コンポーネントを登録したり、アクセス権を付与したりすることはできません。レジストリはプロセス全体の状態ではなく、各ドキュメントに属します。`TipTapRenderer` は `nodeRenderers` と `inheritRegisteredNodes` も公開しています。既存のグローバル登録はデフォルトで引き続きサポートされますが、`ResearchDocument` では継承が無効化されます。

生 HTML および未サポートの構文は、ソース診断情報を伴って不活性のまま維持されます。未サポートの図表エンジンはそのソースを保持します。Pintora が Mermaid として解釈されることはありません。TeX は信頼（trust）を無効化し、展開およびサイズの制限付きで実行されます。Mermaid ソースはレンダラー設定を変更できません。レンダリングされた SVG はサニタイズされ、独立した SVG 画像として表示されるため、ドキュメント側が制御する CSS をページに挿入することなくレイアウトスタイルが維持されます。アクティブな要素とリンクは除去され、ブラウザの画像境界によってスクリプト実行と外部リソースが無効化されます。テーマ変更は直列化されます。図表は本来の幅まで中央揃えで表示され、狭い画面では水平スクロールが発生する前に 75% まで縮小されます。カスタムレンダラーは `@omnitron-dev/prism/components/doc-layout` の `diagramMediaStyle(viewBox, fit)` と `useDiagramFontRevision(fontFamily)` を再利用できます。明示的な `{#id}` 見出しアンカー、名前空間付きフラグメントリンク、および Docusaurus スタイルのコールアウト（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、余分なコロンを含むネストされたコールアウト、対応する閉じタグのないリテラルの開始行、コード/数式/生 HTML 内のそのままのフェンス、完全な HTML コメントまたは単純な対になる `<div>` の直後のコールアウト）を使用するコンテンツをレンダリングする場合は、`sourceProfile="docusaurus"` を渡してください。信頼できないメッセージやプライベートメッセージをレンダリングする場合、`@omnitron-dev/prism/components/content-renderer` の `Markdown` と `@omnitron-dev/prism/components/markdown-view` は、通常のリンクをクリック可能なままにしつつ画像の説明を表示する `embeddedMedia="text"` をサポートしています。ソース/AST/ブロック/エッジの上限は受け入れられる入力を制限するものであり、**実行時間を制限するものではありません**。Mermaid はブラウザのメインスレッド上で動作します。ホスト所有のウィジェットは、ホストのアクセシビリティ、リソース、ネットワーク、および権限ポリシーを独立して遵守する必要があります。このレンダラーは表示機能を提供するものであり、証明検証やドメイン固有の証明セマンティクスを提供するものではありません。不変のリビジョン ID、ダイジェスト検証、認可、および公開はホスト側が管理します。未知のブロックや失敗したブロックは、検証成功を装うのではなくソースをそのまま保持します。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

Tiptap/ProseMirror を使用し、`ResearchDocument` と同じ Markdown、数式、図表、およびウィジェットのコントラクトに従うブロック指向の科学技術エディタです。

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

`initialSource` は意図的に初期値として扱われ、キー入力ごとに制御される文字列ではありません。別の版を読み込む場合や競合を明示的に調停する場合は、React の `key` を置き換えてください。`onChange` は同期的な不変の `ResearchSnapshot`（`format`、`blocks`、`getSource()`）を受け取ります。保存処理はデバウンスされた更新を待機しません。内部の ProseMirror JSON ではなく、返された Markdown を永続化してください。リビジョン、認可、保存リクエスト、競合、および共同編集はホスト側が管理します。

| Prop | 用途 |
| ---- | ------- |
| `initialSource` | 初期 Markdown。変更されていないブロックについては元のソースが保持されます。 |
| `onChange` | トランザクションスナップショット。アプリケーション全体の再レンダリングを避けるため、最新のスナップショットを ref に保持してください。 |
| `ref` | `getSnapshot()`、`focus()`、および `getCaretOffset()`（`number \| undefined`）。 |
| `readOnly` | コントロールと編集可能サーフェスの両方をロックします。 |
| `maxSourceLength` | UTF-16 コード単位でのソース長上限。研究パーサーのグローバル上限によって制約されます。 |
| `labels`, `previewLabels` | エディタのコントロールおよび共有の科学技術プレビュー用ラベル。 |
| `widgets` | 明示的でスコープ付きの `ResearchWidgets` レジストリ。 |
| `insertions` | ホストから供給される追加の `{ id, label, source, keywords? }` ブロックレシピ。 |
| `blockControls` | コンテキストブロックガターを 1 つ表示します（デフォルト `true`）。非表示時でもキーボードコマンドは利用可能です。 |
| `className`, `sx` | テーマ互換の表示カスタマイズ。 |

空の段落で `/` を入力すると挿入パレットが開きます。見出し、リスト、タスクリスト、コード、インライン数式、および通常の GFM テーブルは編集可能な構造を持ちます。ブロック数式、図表、登録済みウィジェット、および未サポート構文は、科学技術プレビューとソースダイアログを備えたアトミックブロックとしてソースを保持します。コンテキストガターは、ホバーまたは選択されたブロックの位置で挿入操作とブロックメニューを提供します。グリップをドラッグして並べ替え、タッチデバイスではメニューを使用してください。Ctrl/Command + Alt + Up/Down を押すと、ポインタを使わずに現在のブロックを移動できます。これら 3 つの操作パスはいずれも ID ベースの ProseMirror トランザクションを共有し、古い ID を拒否し、移動された段落内のカーソル位置を保持します。個別のブロック操作はそれぞれ独立した元に戻す（Undo）ステップとなり、前後の文字入力とは分離されます。`blockMenu` と `dragBlock` のラベルはローカライズ可能です。ドキュメントに対してマウントされるガターは 1 つだけであり、科学技術コンテンツが別の編集可能な DOM ツリーに複製されることはありません。ドキュメント全体およびブロックソースの編集は明示的な操作です。`readOnly` に切り替えると、開いている編集ダイアログが閉じられ、トランザクションコマンドがロックされます。サポートされていないテーブル結合（span）や上限超過の操作は、暗黙的に平坦化または切り捨てられることなく拒否されます。ProseMirror フィルターがドキュメント、ブロックソース、またはリンク編集のトランザクションを拒否した場合、エディタは `source_rejected` を送出し、ユーザーの入力を保持したままダイアログを開いた状態にします。

未変更のブロックは元の改行コードと構文を保持します。編集されたサポート対象ブロックは、Markdown エスケープを伴ってシリアライズされます。ただし、これはあらゆる編集後にバイト単位で完全に保持されることを主張するものでは**ありません**。HTML クリップボード転送では通常の Markdown が正規化される場合があります。数式アトム、不透明な科学技術ソース、およびサポートされている書式設定は保持されます。参照スタイルリンク、整列されたテーブル、および未知の構文は、破壊的な近似変換を行わずにソースブロックのまま残ります。セッションブロック ID は安定した公開 ID や引用 ID ではないため、不変の版 ID とソースロケータはアプリケーションのモデル側で保持してください。

科学技術プレビューはビューポート付近で有効化されます。React はトランザクションごとに親ドキュメントを再レンダリングせず、変更されていないブロックのシリアライズは不変の ProseMirror ノードごとにキャッシュされます。シリアライズと構造検証には依然としてドキュメントサイズに比例するコストがかかり、React ノードビューにもコストが発生します。ブラウザの入力レイテンシはパースやシリアライズとは切り離して計測してください。定数時間での編集や任意のドキュメントサイズに対する保証は行われません。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

型付き知識関係のための設定可能な React Flow サーフェスです。データモデルは React Flow のノード座標から独立しています。関係（relation）は、順序付きの名前付き入力オカレンスおよび出力オカレンスを持つファーストクラスのノードであり、無関係なペアワイズエッジへと平坦化されることはありません。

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

このコンポーネントは関係の正当性を保証するものではありません。それが引用、仮説、導出、またはその他の関係を表すかはホスト側が決定します。異なる役割で重複して登場する関与者も保持され、循環も許可されます。入力バリデーションは重複する ID やダングリング参照を拒否します。エンティティ ID と関係 ID は独立した名前空間を持ちます。

| Prop | 用途 |
| ---- | ------- |
| `data` | エンティティと関係を含む `KnowledgeGraphData`。 |
| `visibleBudget` | 表示可能なエンティティノード + 関係ノードの最大数（デフォルト 300）。 |
| `labels` | ローカライズされたコントロール、操作説明、および診断情報。 |
| `onSelect` | クリアを含むエンティティまたは関係の選択イベント。 |
| `layout` | `KnowledgeProjection` 用にホストから供給される座標。 |
| `onLayoutChange` | ドラッグ後の視覚的座標。セマンティックなグラフの変更ではありません。 |
| `renderDetails` | 選択されたオブジェクト用のホストインスペクタ。 |
| `height` | マップの高さ（デフォルト 560px）。 |
| `edgeLabelGap` | 計測された役割ラベルとノード間のキャンバス空間上の最小間隔（デフォルト 8）。 |
| `edgeLabelMaxWidth` | 折り返し前の最大ラベル幅（キャンバス単位、デフォルト 240）。 |
| `className`, `sx` | スタイリングおよびテーマ統合。 |

検索可能なインデックスとマップは選択状態を共有します。展開コントロールはアクセシブルなフルスクリーンワークスペースを開き、そのダイアログは選択状態とレイアウトを維持したまま表示中のグラフタイトル（`aria-labelledby`）からアクセシブル名を取得します。Escape キーまたは折りたたみ操作でダイアログを閉じ、キーボードフォーカスを展開ボタンに戻します（`labels.title`、`labels.expand`、`labels.collapse` でこれらのコントロールをローカライズします）。キーボード操作可能なインデックスコントロールとリストビューにより、空間ナビゲーションの代替手段が提供されます。境界付き近傍（bounded neighbourhood）は、すべての端点と一緒である場合にのみ関係を受け入れます。UI は省略された関係を明示的に報告します。大規模なグラフはインデックスから始まり、ユーザーはそこから近傍を選択します。そのビュー上にエッジが表示されていなくても、関係が存在しないことを意味するわけではありません。認可されたデータのみを渡してください。この表示バジェットはアクセス制御、ストレージ制限、またはサーバーサイドページネーションの代替ではありません。デフォルトのグリッドは決定論的な初期レイアウトであり、因果順序を表すものではありません。座標を供給する場合は `entityNodeId` と `relationNodeId` を使用してください。

役割ラベルは 1 つの計測済み配置レイヤーを共有します。順序付きのすべてのオカレンスは、重複する関与者を含め、完全なテキストと ID を保持します。Prism はレンダリングされたラベルボックスを計測し、長い役割名を折り返し、他のラベルやノードと重ならない位置にボックスを配置します。ずらして配置されたラベルには、自身のパス中点へ向かう点線の引き出し線が付きます。配置は計測されたジオメトリに対して決定論的であり、大域的に最小のレイアウトを保証したり、位置によって意味的な優先度を符号化したりするものではありません。

コンポーネントは、パス、テキスト、フォント、またはノードの寸法が変更されると配置を再計算します。パンおよびズームは同じワールドジオメトリを変換します。全体表示（fit）コントロールにはノード境界外のラベルも含まれ、その後の編集でもユーザーのビューポートが保持されます。受け入れられたすべてのエッジはマウントされたままになるため、ビューポートカリングによって役割が暗黙的に破棄されたり配置が変わったりすることはありません。受け入れられる接続射影（incidence projection）は引き続き `visibleBudget` によって制限されます。線を選択するとその関係と完全な順序付きポートリストを確認でき、検索可能なインデックスもキーボードによる代替手段として利用できます。フォーカスを保持しながらネストされた近傍ナビゲーション（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）を管理するには、`@omnitron-dev/prism/components/knowledge-graph` の `useKnowledgeNavigation` を使用してください。

### エンジンの選定とスコープ {#engine-choices-and-scope}

この科学技術エディターは既存の Tiptap/ProseMirror スタックを拡張しており、互換性のない第 2 のドキュメントモデルを持ち込むことを避けています。BlockNote は ProseMirror 上に既製のブロック体験を提供し、Lexical は別のエディター状態とプラグインシステムを提供し、Slate/Plate、Milkdown、Editor.js、Quill はそれぞれ異なる統合コントラクトを提供します。このワークロードに対して、どれかが自動的に高速になるわけではありません。選択したアプローチでは、Prism のホスト側が管理する MUI デザイン、Markdown の保持、および科学技術レンダリングを単一のコントラクトの下に維持できます。トランザクションのサブスクリプションや分離された React レンダリングの設計には、Tiptap の[パフォーマンスガイド](https://tiptap.dev/docs/guides/performance)を参考にしています。

検査可能なインタラクティブ関係図には React Flow を使用しています。その[パフォーマンスガイド](https://reactflow.dev/learn/advanced-use/performance)に基づき、安定したノードコンポーネント、メモ化されたプロジェクション、および境界付きビューを採用しています。実際の規模を測定した上で、集約された全体図に対して Cytoscape や Sigma などの Canvas または WebGL レンダラーをホストレベルで選択することも引き続き可能です。現在のコンポーネントは、無制限に 100 万ノードを扱えるキャンバスやセマンティック推論エンジンではありません。どちらのコンポーネントもアプリケーション側が管理するラベル、データ、ポリシー、拡張レジストリをサポートしており、特定のドメインバックエンドを必要としません。

Prism リサーチエディターは、オープンな Tiptap/ProseMirror コア上に独自実装されたインターフェースです。有償の Tiptap Notion テンプレートは含まれていません。ブロック操作のスタイルは、ストレージ形式や証明モデルではありません。リアルタイムコラボレーション、永続的なブロック ID、オフライン下書き、ドメイン固有のセマンティックコマンド、および証明検証には明示的なホストプロトコルが必要であり、ブロックコントロールによって暗黙的に提供されるものではありません。ブラウザ受け入れテストスイートでは、実際のドラッグ操作、キーボード移動、狭幅のダークレイアウト、アクセシビリティ、および正確なシリアライズ済みソースのスナップショットを検証しています。別途用意した 2000 ブロックの入力サンプルでは beforeinput からアニメーションフレームまでの所要時間を記録していますが、これらはローカルでの診断用計測値であり、実環境での INP や「最速のエディター」であることを主張するものではありません。

### その他のエクスポート済みコンポーネント {#additional-exported-components}

| コンポーネント / ヘルパー | エントリーポイント | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 検索可能な絵文字セレクター（約 80 kB gz のデータセット。ルート単位にスコープを限定するため、このサブパス経由でインポートしてください） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | ピッカーの検索カタログを含まない単一絵文字グリフのレンダラー |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | シンタックスハイライト用の文法データを含まないサニタイズ済み Markdown + HTML レンダラー（遅延読み込み KaTeX 用の `math` をサポート） |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | アスペクト比対応画像およびアクセシブルなアバター / バナー操作ボタン（`CameraIcon`、`dimEmpty`、`dragging`） |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | 日付 / 時刻ピッカーやエディターバンドルを含まない独立したファイルアップロード用フォームフィールド |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | `<Dialog scroll="paper">` 向けの `sm` 未満で再利用可能なモバイル用ボトムシートスタイル |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | アイコンや削除コントロールを縮小させずに、スペースを含まない長いラベルを折り返すためのオプトイン形式チップスタイルヘルパー |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | `embeddedMedia="text"` のテキストフローチャート許可リストを備えたスタンドアロンの Mermaid ダイアグラムブロック |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | MapLibre コントロールの周囲に優先度順で重複なく配置するマップラベルレイアウト |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | エディター依存関係を含まない読み取り専用の構造化 TipTap 表示コンポーネント |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 識別可能な SVG シェイプを備えた、共有レンジのアクセシブルな数値比較テーブル |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | フォーカス保持機能を備えた、不透明カーソル方式のアクセシブルなページネーションバー（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | サーバー非依存の厳密な十進数およびコイン数量フォーマットヘルパー（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | React や MUI に依存しないサーバー非依存のアップデートモニターファクトリ |
| `<Rail>` | `@omnitron-dev/prism/components` | レスポンシブな `itemWidth` とホバー連動スクロール矢印を備えた CSS スクロールスナップ対応の水平アイテムレール |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | `<time>` ツールチップを備え、`later` → `soon` → `urgent` → `overdue` へと遷移するロケール対応のカウントダウンステータスチップ |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | レイアウトを保持したローディング状態を持つ、折りたたみ可能な `tile`/`banner`/`compact` 配置スロット |
| `useAccordion` | `@omnitron-dev/prism/components` | 制御 / 非制御対応のアコーディオン状態ヘルパー |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令型エラーバウンダリトリガーおよびスタックフレーム解析ヘルパー |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown スポイラープラグインおよび HTML↔Markdown 変換ヘルパー |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | カスタマイズ可能な TipTap ツールバープリミティブおよび拡張機能 |

## オプトイン形式のコンポーネントインポート {#opt-in-component-imports}

Console は専用のパッケージエントリーポイントを通じてコンポーネントをインポートします。公開ビルドには各エントリーの JavaScript と型宣言の両方が含まれているため、アプリケーションはマップやリッチテキストエディターを読み込むことなく、ナビゲーション、フィードバック、データテーブルを使用できます。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下のコンポーネントグループは個別にインポート可能です。

`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components/admin-filters/admin-data-table`、`@omnitron-dev/prism/components/admin-filters/status-chip`、`@omnitron-dev/prism/components/alert`、`@omnitron-dev/prism/components/animate`、`@omnitron-dev/prism/components/breadcrumbs`、`@omnitron-dev/prism/components/card`、`@omnitron-dev/prism/components/chart`、`@omnitron-dev/prism/components/command-palette`、`@omnitron-dev/prism/components/confirm-dialog`、`@omnitron-dev/prism/components/content-renderer`、`@omnitron-dev/prism/components/doc-layout`、`@omnitron-dev/prism/components/editor`、`@omnitron-dev/prism/components/editor/plain`、`@omnitron-dev/prism/components/emoji`、`@omnitron-dev/prism/components/emoji-picker`、`@omnitron-dev/prism/components/empty-content`、`@omnitron-dev/prism/components/error-boundary`、`@omnitron-dev/prism/components/field/upload`、`@omnitron-dev/prism/components/image`、`@omnitron-dev/prism/components/knowledge-graph`、`@omnitron-dev/prism/components/label`、`@omnitron-dev/prism/components/loading-screen`、`@omnitron-dev/prism/components/map`、`@omnitron-dev/prism/components/markdown-view`、`@omnitron-dev/prism/components/navigation-progress`、`@omnitron-dev/prism/components/page-content`、`@omnitron-dev/prism/components/popover`、`@omnitron-dev/prism/components/research`、`@omnitron-dev/prism/components/research-editor`、`@omnitron-dev/prism/components/search-input`、`@omnitron-dev/prism/components/scroll-to-top`、`@omnitron-dev/prism/components/skeleton`、`@omnitron-dev/prism/components/snackbar`、`@omnitron-dev/prism/components/stepper`、`@omnitron-dev/prism/components/table`、`@omnitron-dev/prism/components/tabs`、`@omnitron-dev/prism/components/tiptap-renderer`（さらに、`content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` には専用の `*/styles.css` スタイルシートサブパスも用意されています）。

`PrismProvider` とそのコアフックには `@omnitron-dev/prism/core`（`stylis-plugin-rtl` を使用しない固定 LTR アプリの場合は `@omnitron-dev/prism/core/ltr`）を、軽量な MUI v9 プリミティブと `PrismDatePicker` には `@omnitron-dev/prism/ui` を、レイアウト構成には `@omnitron-dev/prism/layouts` を、ストアには `@omnitron-dev/prism/state` を、RPC と認証ガードには `@omnitron-dev/prism/netron` を使用し、クライアント UI の依存関係を避ける場合はサーバー非依存の `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` を使用してください。ルートバレルも引き続き互換性がありますが、オプトイン形式のインポートを使用することで、利用側は依存関係グラフをより厳密に制御できます。

## 関連項目 {#see-also}

- [ブロック](./blocks.md) — コンポーネントから構築されたフルページコンポジット
- [レイアウト](./layouts.md) — シェルコンポーネント
- [フォーム](./forms.md) — `<Field>` + スキーマ駆動フォーム
- [フックカタログ](./hooks-catalog.md) — 全 55 種類の React フック
- [テーマ](./theme.md) — カラー、タイポグラフィ、ダークモード
