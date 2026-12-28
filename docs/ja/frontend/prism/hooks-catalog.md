---
sidebar_position: 6
id: "ja/frontend/prism/hooks-catalog"
slug: "/ja/docs/frontend/prism/hooks-catalog"
title: "Hooks カタログ"
description: "@omnitron-dev/prism/hooks からエクスポートされている 55 種類の React Hook をまとめています。"
locale: "ja"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "99fae4d7b3473d0f"
---

# Hooks カタログ {#hooks-catalog}

`@omnitron-dev/prism/hooks` には、コンポーネント内部で使用され、利用側のコード向けにも公開されている各種 Hook が含まれています。必要な箇所ではすべて `useIsomorphicLayoutEffect` を使用しており、SSR に対応しています。

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## 状態とデータ {#state--data}

### `useArray<T>` {#usearrayt}

手動で setState を記述せずにリアクティブな配列操作を行えます。

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

現在の配列は `items` ではなく `value` です。戻り値は以下のとおりです。

| メンバー | 効果 |
| ------ | ------ |
| `value` | 現在の配列 |
| `setValue(items)` | 配列全体を置換 |
| `push(item)` | 末尾に追加 |
| `pushMany(items)` | 複数要素を末尾に追加 |
| `remove(itemOrPredicate)` | 最初に一致した値または述語に該当する要素を削除 |
| `removeAt(index)` | 指定インデックスの要素を削除 |
| `removeWhere(pred)` | 述語に一致するすべての要素を削除 |
| `updateAt(index, item)` | 指定インデックスの要素を置換 |
| `updateAtPartial(index, partial)` | 指定インデックスの要素に部分オブジェクトをマージ |
| `updateWhere(pred, update)` | 述語に一致するすべての要素を更新 |
| `insertAt(index, item)` | 指定インデックスに挿入 |
| `move(from, to)` | 並べ替え |
| `swap(a, b)` | 2 つのインデックスの要素を入れ替え |
| `clear()` | `[]` にリセット |
| `reset()` | 初期値にリセット |
| `reverse()` / `sort(cmp?)` | インプレースで並べ替え |

さらに、非破壊のヘルパー（`filter`、`find`、`findIndex`、`includes`）と算出プロパティ（`length`、`isEmpty`、`first`、`last`）も備えています。

### `useAsync<T>` {#useasynct}

ライフサイクルに対して安全な非同期状態管理であり、フェッチ中のアンマウントを適切に処理します。

```tsx
const { data, loading, error, execute, reset } = useAsync(
  async (id: string) => fetchUser(id),
  { immediate: false },
);

useEffect(() => { execute(userId); }, [userId]);

if (loading)        return <Spinner />;
if (error)          return <ErrorCard error={error} />;
return <UserCard user={data!} />;
```

`{ data, loading, error, execute, reset, setData, setError }` を返します。オプションは `{ initialData, immediate, onSuccess, onError }` です。解決前にアンマウントされた場合、状態は一切更新されないため、メモリリークの警告が発生しません。データ追跡を行わない fire-and-forget 形式が必要な場合は、`useAsyncFn`（`{ execute, loading, error }`）を参照してください。

### `useUpdateEffect` {#useupdateeffect}

初回レンダリングをスキップする `useEffect` です。「初期マウント時は実行せず、prop の変更にだけ反応したい」場合に便利です。

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

リアクティブなストレージミラーです。いずれも `[value, setValue]` のタプルではなくオブジェクトを返します。

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` は `{ state, setState, remove, hasValue }` を返し、タブセッション内のリロードをまたいで値が保持されます。`useCookies(key, initialState, options)` は `{ state, setState, setField, resetState }` を返し、一覧ではなく単一の Cookie キーを管理します。`useLocalStorage`（`@omnitron-dev/prism/hooks` から再エクスポート）と対になる Hook です。

### `useConfigFromQuery` {#useconfigfromquery}

共有可能なデモ／プレビューリンク向けに、**テーマ設定**（preset / mode / primary / direction / density / contrast）を URL クエリパラメーターと同期します。汎用的なスキーマ駆動のクエリ状態 Hook ではありません。

```tsx
const {
  configFromUrl,   // parsed UrlConfigValues from the current URL
  updateUrl,       // (partial) => void — writes via history.replaceState
  clearUrl,        // () => void — strips all recognised params
  generateUrl,     // (partial, baseUrl?) => string — build a share link
  hasUrlConfig,    // boolean
} = useConfigFromQuery({
  onConfigChange: (cfg) => {
    if (cfg.preset) setPreset(cfg.preset);
    if (cfg.mode)   setMode(cfg.mode);
  },
});

const shareUrl = generateUrl({ preset: 'luxury', mode: 'dark' });
```

ブラウザーの「戻る」「進む」操作によって `configFromUrl` が更新されます。設定パネルで行われた編集を反映するには、`{ syncToUrl: true, values: currentSettings }` を渡してください。共有リンクでアクセスした場合は、マウント時にその値が優先されます。変更時にも、他のクエリパラメーター、URL フラグメント、ルーターの履歴状態は保持されます。

認識されるパラメーターは `preset`、`mode`、`primary`（16 進数）、`dir`、`density`、`contrast` です（`paramNames` オプションで名前を変更できます）。任意の型付きクエリ状態を扱いたい場合は、ご自身で `URLSearchParams` をパースするか、ルーターの loader を使用してください。

## タイマーとライフサイクル {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` は指定したタイムスタンプまでカウントダウンし、1 秒ごとに更新して 2 桁の文字列を返します。`useCountdownSeconds(n)` は手動で開始するカウントダウン（OTP 再送信タイマーなどに最適）で、`start()` を呼び出すまで `n` のまま維持されます。

### `useThrottle<T>` {#usethrottlet}

高速に変化する値を、`ms` ミリ秒あたり最大 1 回の更新にスロットル制御します。

```tsx
const throttled = useThrottle(scrollY, 100);
```

デバウンスとは異なり、スロットルは先頭エッジ（leading edge）を即時出力した後、ウィンドウごとに最大 1 回のみ出力します。

### `useOnlineStatus` {#useonlinestatus}

リアクティブな `navigator.onLine` です。単なる真偽値ではなくオブジェクトを返します。

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

`online` および `offline` イベントをリッスンします（`useSyncExternalStore` により SSR 安全です）。

## レイアウトとサイジング {#layout--sizing}

### `useClientRect` {#useclientrect}

バウンディング矩形とスクロール寸法を取得します。ref はこの Hook 側が提供します。

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

値はデフォルトで `0`（null にはなりません）となり、リサイズ／スクロール時に更新されます。

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

再レンダリングの頻発を防ぐため内部でデバウンス（デフォルト 100 ms）されており、MUI 準拠のブレークポイント真偽値も公開します。

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` はスクロール位置 `x` / `y`（`scrollX` / `scrollY` ではありません）に加え、スクロール方向と端判定フラグを返します。`useScrollOffsetTop(defaultValue)` は `{ offsetTop, elementRef }` を返し、固定のピクセル値ではなく対象要素のオフセットを追跡したい場合に `elementRef` をアタッチして使用します。

### `useBackToTop` {#usebacktotop}

表示状態とトップへスクロールするハンドラーを返します。しきい値は位置引数として指定し、`'NN%'` 文字列（スクロール進捗率）またはピクセル数値（末尾からの距離）を取ります。デフォルトは `'90%'` です。

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
```

## 表示状態とフォーカス {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

この Hook はアタッチ用の `ref` コールバックを返します（ref を引数として受け取るわけではありません）。

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

`{ ref, entry, isIntersecting, disconnect }` を返します。遅延読み込みパターンの基盤として利用できます。

### `useInfiniteScroll` {#useinfinitescroll}

（`hasMore`/`onLoadMore` のような設定オブジェクトではなく）ページ取得関数を受け取り、ページング状態自体を内部で管理します。

```tsx
const { items, isFetchingMore, hasNextPage, fetchNextPage, sentinelRef } =
  useInfiniteScroll<Row>(
    async ({ cursor, pageSize }) => {
      const res = await api.list({ cursor, limit: pageSize });
      return { items: res.rows, pageInfo: { hasNextPage: res.hasMore, endCursor: res.next } };
    },
    { pageSize: 20 },
  );

<>
  {items.map(i => <Row key={i.id} {...i} />)}
  <div ref={sentinelRef}>{isFetchingMore && <Spinner />}</div>
</>
```

取得関数は `{ items, pageInfo: { hasNextPage, endCursor } }` を返します。Hook は各ページを `items` にフラット化し、`sentinelRef` が交差した際に自動読み込みを実行します。ほとんどのアプリケーションでは無限スクロールよりページネーションの方が扱いやすいため、使用は控えめにすることをおすすめします。

### `useFocusTrap` {#usefocustrap}

この Hook は `{ ref, focusFirst, focusLast }` を返すため、`ref` を分割代入で取り出してください。有効化オプションは（`active` ではなく）`enabled` です。

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

コンテナ内に Tab キーによるフォーカス移動を閉じ込めます（オプション：`enabled`、`autoFocus`、`restoreFocus`、`focusableSelector`）。Modal / Drawer / Dialog コンポーネントは内部でこれを使用しています。

### `useKeyboardShortcut` {#usekeyboardshortcut}

ショートカットは `'cmd+k'` のような文字列や配列ではなく、記述子オブジェクト `{ key, ctrl?, shift?, alt?, meta? }`（1 回の呼び出しにつき 1 つ）で指定します。

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` は Ctrl または Cmd に一致します。input / textarea / contenteditable にフォーカスがある間はショートカットを抑制したい場合は、`ignoreInputs: true` を設定してください（デフォルトはオフ）。`enabled` でリスナー全体の有効／無効を切り替えられます。

## インタラクション {#interaction}

### `useDoubleClick` {#usedoubleclick}

シングルクリックとダブルクリックを区別します（ダブルクリック判定ウィンドウの経過後にのみシングルクリックを発火させるための遅延が組み込まれています）。オプションは `click`、`doubleClick`、`timeout` で、Hook は単一のクリックハンドラーを返します。

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

マウント時ではなく、オンデマンドでクエリを実行します。クエリ関数を渡し、`query(variables)` を呼び出して実行します。

```tsx
const { query, data, isLoading, isSuccess } = useLazyQuery(
  (q: string) => searchApi(q),
  { cacheTime: 60_000 },
);

<>
  <SearchInput value={q} onChange={setQ} debounce={300} />
  <Button onClick={() => query(q)}>Search</Button>
  {isSuccess && <Results items={data!.items} />}
</>
```

`{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }` を返し、オプションで `cacheTime` / `staleTime` / `retry` を指定できます。

### `useMutation`（Prism 版） {#usemutation-prisms}

```tsx
// useMutation(mutationFn, options) — mutationFn is the first positional arg.
const save = useMutation(
  (data) => api.save(data),
  {
    onMutate:  (data) => { setLocal(data); toast.info('Saving…'); },      // optimistic update
    onSuccess: () => toast.success('Saved'),
    onError:   (e) => { setLocal(previous); toast.error(`Save failed: ${e.message}`); }, // rollback
  },
);

<Button onClick={() => save.mutate(values)} disabled={save.isLoading}>
  Save
</Button>
```

Prism の `useMutation` は `{ mutate, isLoading, isSuccess, isError, isIdle, data, error, reset }` を返します。楽観的更新は `onMutate` で行い、ロールバックは `onError` で行ってください（独立した `optimistic` / `rollback` オプションはありません）。

RPC ミューテーションには、`@omnitron-dev/netron-react` の `useMutation` の使用を推奨します（キャッシュと統合されています）。Prism 版は RPC 以外の操作向けです。

### `usePopoverHover` {#usepopoverhover}

ホバーで開閉状態を管理するポップオーバー用 Hook です。トリガー用 ref、開く／閉じるハンドラー、アンカー要素を返します（`triggerProps` / `popoverProps` のようなバンドルオブジェクトは返しません）。

```tsx
const { open, anchorEl, onOpen, onClose, elementRef } =
  usePopoverHover<HTMLDivElement>();

<Box ref={elementRef} onMouseEnter={onOpen} onMouseLeave={onClose}>
  <Avatar />
</Box>
<Popover open={open} anchorEl={anchorEl} onClose={onClose}>
  <UserCard />
</Popover>
```

### `usePasswordVisibility` {#usepasswordvisibility}

（構築済みボタンではなく、状態とヘルパーである）`{ visible, toggle, show, hide, type }` を返します。ご自身の入力装飾（adornment）に `type` と `toggle` を接続して使用してください。

```tsx
const { type, visible, toggle } = usePasswordVisibility();

<TextField
  type={type}
  slotProps={{
    input: {
      endAdornment: (
        <IconButton onClick={toggle} aria-label="Toggle password visibility">
          {visible ? <VisibilityOff /> : <Visibility />}
        </IconButton>
      ),
    },
  }}
/>
```

## SSR とアイソモーフィズム {#ssr--isomorphism}

### `useIsomorphicLayoutEffect` {#useisomorphiclayouteffect}

クライアント側では `useLayoutEffect`、サーバー側では `useEffect` として動作し、SSR 時の警告を回避します。

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

SSR 環境で、レンダリング直後に同期的に実行する必要があるエフェクトにいつでも使用してください。

## コンポーネント内部で使用される Hook {#hooks-used-internally-by-components}

これらは公開されていますが、通常は対応するコンポーネント経由で利用されます。

| Hook | コンポーネント / 領域 |
| ---- | --------- |
| `useMenu` | `<Menu>`（`@omnitron-dev/prism` より） |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — 開閉状態とインデックスのみ。ズームはコンポーネント側が管理 |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>`（`/core` より） |
| `useSettingsStore` | 設定 / テーマモード / 密度（`/state` より） |
| `useLayoutContext` | レイアウト（`/layouts` より） |

`useCarousel` は意図的に上記の表から除外しています。これはご自身で描画するスライダー向けにカルーセルの状態（インデックス、境界、自動再生）を公開するものであり、`<Carousel>` を**駆動するものではありません**。`<Carousel>` コンポーネントは同じ状態のコピーを独自に保持しており制御用 prop を受け取らないため、この Hook を操作しても `<Carousel>` を動かすことはできません。どちらか一方のみを使用してください。

ダークモードは `useSettingsStore`（`mode`、`setMode`、`toggleMode`）を通じて制御され、`useColorMode` Hook は存在しません。`<ConfirmDialog>` と `<CommandPalette>` はコンポーネント専用です（対になる `use*` Hook はありません）。

## 組み合わせパターン {#composition-patterns}

Hook は自由に組み合わせて使用できます。

```tsx
function ProductGrid({ filters }: { filters: ProductFilters }) {
  const { items, isFetchingMore, fetchNextPage, sentinelRef } =
    useInfiniteScroll<Product>(
      async ({ cursor, pageSize }) => {
        const res = await api.list({ ...filters, cursor, limit: pageSize });
        return { items: res.items, pageInfo: { hasNextPage: res.hasMore, endCursor: res.nextCursor } };
      },
      { pageSize: 24 },
    );

  return (
    <Stack>
      <Grid>
        {items.map(p => <ProductCard key={p.id} {...p} />)}
      </Grid>
      <div ref={sentinelRef}>
        {isFetchingMore && <Spinner />}
      </div>
    </Stack>
  );
}
```

## その他のエクスポート {#also-exported}

`@omnitron-dev/prism/hooks` からエクスポートされているその他のフックを、シグネチャとともに以下に一覧表示します。これにより、エクスポートされているすべてのフックを直接見つけることができます。

### 状態 {#state}

| フック | シグネチャ | 機能 |
| ---- | --------- | ------------ |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | `setTrue` / `setFalse` / `toggle` を備えた真偽値。どのダイアログにも必要な開閉状態に使用します |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | クラスコンポーネントのように部分的な更新ができる `setState` です |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | 複数選択の状態管理（選択、選択解除、切り替え、全選択）です |
| `usePrevious` | `<T>(value: T): T \| undefined` | 前回のレンダー時の値です |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | 自動的にリセットされる `copied` フラグ付きのコピー機能です |

### タイマーとライフサイクル {#timers-and-lifecycle}

| フック | シグネチャ | 機能 |
| ---- | --------- | ------------ |
| `useCountdown` | `(options: UseCountdownOptions)` | 指定期間からのカウントダウンです。上記の `useCountdownDate` / `useCountdownSeconds` も参照してください |
| `useTimeout` | `(callback: () => void, delay: number)` | コールバックの変更を維持し、アンマウント時にクリアされる `setTimeout` です |
| `useDebounce` | `<T>(value: T, delay = 500): T` | リアクティブな値をデバウンスし、`delay` ミリ秒間変化がない場合にのみ出力します |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | 値をデバウンスする `useDebounce` に対し、こちらは呼び出しをデバウンスします |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | `useThrottle` のコールバック版です |
| `useInterval` | `(callback: () => void, delay: number \| null)` | コールバックの変更を維持する `setInterval` です。条件付きフックを必要とする代わりに、**`null` を指定して一時停止**できます |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | イベント名で型付けされ、アンマウント時に削除されるリスナーを追加します |
| `useIsClient` | `(): UseIsClientReturn` | SSR 時および初回レンダー時は false、それ以降は true を返すハイドレーションガードです |
| `useMounted` | `(): UseMountedReturn` | コンポーネントがマウントされたままかどうか（非同期処理完了時のガード用）です |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | 初回レンダーをスキップする `useLayoutEffect` です |

### レイアウトとサイジング {#layout-and-sizing}

| フック | シグネチャ | 機能 |
| ---- | --------- | ------------ |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | 現在のブレークポイントを単一の値として返します |
| `useBreakpoints` | `(): UseBreakpointsReturn` | すべてのブレークポイントの状態をまとめて返します。コンポーネントが複数のブレークポイントで分岐する場合に使用します |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | 同様の情報を、分岐用の真偽値のセットとして返します |
| `useMediaQuery` | `(query: string): boolean` | 単一のメディアクエリを評価します |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | 一致状態が展開されたメディアクエリです |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | body のスクロールをロックします（モーダルで必要になる機能です） |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` 関数に加え、ボタンを表示すべきかどうかを返します |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | 複数の画像のサイズを一度に取得します |

### ポインターとキーボード {#pointer-and-keyboard}

| フック | シグネチャ | 機能 |
| ---- | --------- | ------------ |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | 返された ref の外側でクリックが発生したときに発火します |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | コンポーネントなしで使えるポップオーバー用のアンカーと開閉状態です |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` ベースの Enter キーハンドラーです |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` ベースの Escape キーハンドラーです |

他のページで言及されているフック（`useSnackbar`、`useLightbox`、`useCarousel`、`useChart`、`useMenu`、`usePrismContext`、`useOverlayFocusReturn`、`useLayoutContext`、`useSettingsStore`）は、`/hooks` ではなく `/components`、`/core`、`/layouts`、および `/state` からエクスポートされているため、この一覧には含まれていません。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — これらのフックと組み合わせて使用するコンポーネント
- [フォーム](./forms.md) — フォームパターンで使用されるフック
- [netron-react フック](../netron/react.md) — RPC 固有のフック（Titan バックエンドからのデータ取得には、これらではなくそちらを使用してください）
