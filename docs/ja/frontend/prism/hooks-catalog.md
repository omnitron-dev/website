---
sidebar_position: 6
id: "ja/frontend/prism/hooks-catalog"
slug: "/ja/docs/frontend/prism/hooks-catalog"
title: "フックカタログ"
description: "@omnitron-dev/prism/hooks からエクスポートされる 55 個の React フックです。"
locale: "ja"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "2b823334b95f4cc8"
---

# フックカタログ {#hooks-catalog}

`@omnitron-dev/prism/hooks` には、コンポーネント内部で使用され、アプリケーションコード向けにも公開されているフックが含まれています。必要に応じて `useIsomorphicLayoutEffect` を使うことで、すべて SSR セーフになっています。

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## 状態とデータ {#state--data}

### `useArray<T>` {#usearrayt}

手動の setState なしでリアクティブな配列操作を行えます：

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

現在の配列は `value`（`items` ではありません）です。戻り値は以下のとおりです：

| メンバー | 効果 |
| ------ | ------ |
| `value` | 現在の配列 |
| `setValue(items)` | 配列全体を置き換える |
| `push(item)` | 末尾に追加する |
| `pushMany(items)` | 複数要素を末尾に追加する |
| `remove(itemOrPredicate)` | 最初に一致した値または述語に合う要素を削除する |
| `removeAt(index)` | 指定インデックスの要素を削除する |
| `removeWhere(pred)` | 述語に一致するすべての要素を削除する |
| `updateAt(index, item)` | 指定インデックスの要素を置き換える |
| `updateAtPartial(index, partial)` | 指定インデックスの要素に部分オブジェクトをマージする |
| `updateWhere(pred, update)` | 述語に一致するすべての要素を更新する |
| `insertAt(index, item)` | 指定インデックスに挿入する |
| `move(from, to)` | 順序を移動する |
| `swap(a, b)` | 2 つのインデックスの要素を入れ替える |
| `clear()` | `[]` にリセットする |
| `reset()` | 初期値にリセットする |
| `reverse()` / `sort(cmp?)` | インプレースで並べ替える |

さらに、元の配列を変更しないヘルパー（`filter`、`find`、`findIndex`、`includes`）や算出プロパティ（`length`、`isEmpty`、`first`、`last`）も備えています。

### `useAsync<T>` {#useasynct}

ライフサイクルに対応した非同期ステートで、フェッチ中のアンマウントを安全に処理します。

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

`{ data, loading, error, execute, reset, setData, setError }` を返します。オプションは `{ initialData, immediate, onSuccess, onError }` です。解決前にアンマウントされた場合、状態は一切更新されません（リーク警告は発生しません）。データの追跡を行わないファイア・アンド・フォーゲット型については、`useAsyncFn`（`{ execute, loading, error }`）を参照してください。

### `useUpdateEffect` {#useupdateeffect}

初回レンダーをスキップする `useEffect` です。「初回マウント時ではなく、プロップの変更にのみ反応する」処理に便利です：

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

リアクティブなストレージミラーです。どちらも（`[value, setValue]` のタプルではなく）オブジェクトを返します：

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` は `{ state, setState, remove, hasValue }` を返し、タブのセッション内のリロードをまたいで値が保持されます。`useCookies(key, initialState, options)` は `{ state, setState, setField, resetState }` を返し、リストではなく単一の Cookie キーを管理します。また、オブジェクトではなく `[value, setValue, removeValue]` タプルを返す `useLocalStorage`（`@omnitron-dev/prism/hooks` から再エクスポート）と対になっています。

### `useConfigFromQuery` {#useconfigfromquery}

共有可能なデモ／プレビューリンク向けに、**テーマ設定**（preset / mode / primary / direction / density / contrast）を URL クエリパラメータと同期します。汎用的なスキーマ駆動のクエリステートフックではありません。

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

ブラウザの「戻る」および「進む」操作で `configFromUrl` が更新されます。設定パネルで行われた編集を反映するには、`{ syncToUrl: true, values: currentSettings }` を渡してください。共有リンクからのアクセス時はマウント時にそちらが優先されます。変更時には、他のクエリパラメータ、URL フラグメント、およびルーターの履歴状態が保持されます。

認識されるパラメータは `preset`、`mode`、`primary`（16 進数カラー）、`dir`、`density`、`contrast` です（`paramNames` オプションで名前変更可能）。任意の型付きクエリステートを扱う場合は、ご自身で `URLSearchParams` をパースするか、ルーターのローダーを使用してください。

## タイマーとライフサイクル {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` は `Date` インスタンス（デフォルト `placeholder: '- -'`）を受け取り、毎秒カウントして 2 桁の文字列を返します。`useCountdownSeconds(n)` は手動で開始するカウントダウン（OTP の再送信タイマーなどに最適）で、`start()` を呼び出すまで `n` のまま維持されます。

### `useThrottle<T>` {#usethrottlet}

高速に変化する値を `ms` ごとに最大 1 回の更新へスロットルします（省略可能な第 3 引数は `{ leading?: boolean; trailing?: boolean }` で、どちらもデフォルトは `true` です）：

```tsx
const throttled = useThrottle(scrollY, 100);
```

デバウンスとは異なり、スロットルは先頭エッジ（leading edge）を発火させた後、各ウィンドウ内で最大 1 回のみ値を出力します。

### `useOnlineStatus` {#useonlinestatus}

リアクティブな `navigator.onLine` です。単なる真偽値ではなくオブジェクトを返します：

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

`online` および `offline` イベントを購読します（`useSyncExternalStore` により SSR セーフです）。

## レイアウトとサイズ計測 {#layout--sizing}

### `useClientRect` {#useclientrect}

バウンディング矩形とスクロール寸法を取得します。フックが ref を提供します：

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

値のデフォルトは `0`（null にはなりません）で、リサイズおよびスクロール時に更新されます。省略可能な引数 `(inputRef?, eventType?)` も受け取り、`scrollWidth`、`scrollHeight`、`update` も返します。

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

一貫した SSR／ハイドレーションのスナップショットのため `useSyncExternalStore` をベースにしており（`initialWidth` のデフォルトは `1200`、`initialHeight` のデフォルトは `800`）、レンダーの負荷を避けるため内部でデバウンス（デフォルト `100` ms）されます。省略可能な `{ breakpoints?, debounce?, initialWidth?, initialHeight? }` を受け取り、MUI に準拠したブレークポイントの真偽値（`isTablet: 600–899px`、`isDesktop: >= 900px`、`isLargeDesktop: >= 1200px`）を公開します。

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` はスクロールの `x` / `y`（`scrollX` / `scrollY` ではありません）に加え、スクロール方向および端のフラグを返します。`useScrollOffsetTop(defaultValue)` は `{ offsetTop, elementRef }` を返します。固定のピクセル値の代わりに要素のオフセットを追跡したい場合は、`elementRef` をアタッチしてください。

### `useBackToTop` {#usebacktotop}

表示状態とトップへスクロールするハンドラー（`{ isVisible, onBackToTop, setIsVisible }`）を返します。しきい値は位置引数で、`'NN%'` 形式の文字列（スクロール進捗率）またはピクセル数値（末尾からの距離）を指定します（デフォルトは `'90%'`）。省略可能な第 2 引数として `debounce`（デフォルト `false`）を指定できます：

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error, retry } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
// optional 2nd arg: { crossOrigin?, timeout?, immediate? }
```

## 可視性とフォーカス {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

このフックはアタッチ用の `ref` コールバックを返します（ref を引数としては受け取りません）：

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

`{ ref, entry, isIntersecting, disconnect }` を返します。遅延読み込みパターンの基盤となります。

### `useInfiniteScroll` {#useinfinitescroll}

（`hasMore`/`onLoadMore` 設定ではなく）ページ取得関数を受け取り、ページング状態を自身で管理します：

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

取得関数は `{ items, pageInfo: { hasNextPage, endCursor } }` を返します。フックはページを `items` にフラット化し（`pages`、`error`、`isLoading`、`isEmpty`、`totalCount`、`refresh`、`reset`、`prependItems`、`appendItems`、`removeItem`、`updateItem` も返します）、`sentinelRef` が交差したときに自動読み込みを行います。ほとんどのアプリケーションでは無限スクロールよりページネーションの方が使いやすいため、使用は控えめにしてください。

### `useFocusTrap` {#usefocustrap}

このフックは `{ ref, focusFirst, focusLast }` を返します — `ref` を分割代入して使用してください。有効化オプションは（`active` ではなく）`enabled` です：

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

コンテナ内の Tab ナビゲーションをトラップします（オプション：`enabled`、`autoFocus`、`restoreFocus`、`focusableSelector`）。モーダル／ドロワー／ダイアログの各コンポーネントは内部でこれを使用しています。

### `useKeyboardShortcut` {#usekeyboardshortcut}

ショートカットは（`'cmd+k'` のような文字列や配列ではなく）記述子オブジェクト `{ key, ctrl?, shift?, alt?, meta? }`（1 回の呼び出しにつき 1 つ）で指定します：

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` は Ctrl または Cmd に一致します。input / textarea / contenteditable にフォーカスがある間はショートカットを無効にする場合は `ignoreInputs: true` を設定してください（デフォルトではオフです）。`enabled` でリスナー全体の有効・無効を切り替えられます。

## インタラクション {#interaction}

### `useDoubleClick` {#usedoubleclick}

シングルクリックとダブルクリックを区別します（ダブルクリック判定ウィンドウの経過後にのみシングルクリックが発火するよう遅延が組み込まれています）。オプションは `click`、`doubleClick`、`timeout` で、フックは単一のクリックハンドラーを返します：

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

マウント時ではなく、オンデマンドでクエリを実行します。クエリ関数を渡し、`query(variables)` を呼び出して実行します：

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

`{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }` を返し、省略可能な `cacheTime` / `staleTime` / `retry` オプションを指定できます。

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

Prism の `useMutation` は `{ mutate, mutateAsync, status, isLoading, isSuccess, isError, isIdle, data, error, reset }` を返し、`onMutate`、`onSuccess`、`onError`、`onSettled`、`retry`、`retryDelay` を受け取ります。楽観的更新は `onMutate` で行い、ロールバックは `onError` で行ってください（独立した `optimistic`/`rollback` オプションはありません）。

RPC ミューテーションには、キャッシュと統合されている `@omnitron-dev/netron-react` の `useMutation` の使用を推奨します。Prism 版は非 RPC 操作向けです。

### `usePopoverHover` {#usepopoverhover}

ホバーで開閉を管理するポップオーバーの状態です。トリガーの ref、開閉ハンドラー、およびアンカー要素を返します（`triggerProps` / `popoverProps` のようなバンドルはありません）：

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

`{ visible, toggle, show, hide, type }` を返します（ビルド済みボタンではなく、状態とヘルパーのみです）。独自の装飾要素（adornment）に `type` と `toggle` を組み込んで使用してください：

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

クライアントでは `useLayoutEffect`、サーバーでは `useEffect` として動作し、SSR 時の警告を回避します：

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

SSR を行う環境で、レンダー後の同期的な実行がエフェクトに必要な場合に使用してください。

## コンポーネント内部で使用されるフック {#hooks-used-internally-by-components}

これらは公開されていますが、通常は対応するコンポーネント経由で利用されます：

| フック | コンポーネント / 領域 |
| ---- | --------- |
| `useMenu` | `<Menu>`（`@omnitron-dev/prism` から） |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — open と index のみ。ズームはコンポーネント側が管理します |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>`（`/core` から） |
| `useSettingsStore` | 設定 / テーマモード / 密度（`/state` から） |
| `useLayoutContext` | レイアウト（`/layouts` から） |

`useCarousel` は意図的にこの表から除外されています。これはご自身でレンダーするスライダー向けにカルーセルの状態（インデックス、境界、自動再生）をエクスポートするものであり、`<Carousel>` を駆動するものでは**ありません**。`<Carousel>` コンポーネントは同じ状態の独自のコピーを保持しており、制御用プロップを受け取らないため、このフックで何を操作してもコンポーネント側は動きません。どちらか一方のみを使用してください。

ダークモードは `useSettingsStore`（`mode`、`setMode`、`toggleMode`）を通じて制御します。`useColorMode` フックはありません。`<ConfirmDialog>` および `<CommandPalette>` はコンポーネント専用です（対になる `use*` フックはありません）。

## 合成パターン {#composition-patterns}

フックは自由に組み合わせることができます：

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

`@omnitron-dev/prism/hooks` からエクスポートされているその他のフックとそのシグネチャを以下に示します。エクスポートされているすべてのフックを直接見つけることができます。

### 状態 {#state}

| フック | シグネチャ | 概要 |
| ---- | --------- | ------------ |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | 開閉状態向けに `{ value, onTrue, onFalse, onToggle, setValue }` を返します |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | クラスコンポーネントのような部分更新を行う `setState` です |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | 複数選択の状態管理（選択、選択解除、切り替え、すべて選択） |
| `usePrevious` | `<T>(value: T): T \| undefined` | 前回のレンダー時の値 |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }` を返します。`state` は `resetTimeout` 経過後に `'idle'` にリセットされます |

### タイマーとライフサイクル {#timers-and-lifecycle}

| フック | シグネチャ | 概要 |
| ---- | --------- | ------------ |
| `useCountdown` | `(options: UseCountdownOptions)` | 指定時間からのカウントダウンです。上記の `useCountdownDate` / `useCountdownSeconds` も参照してください |
| `useTimeout` | `(callback: () => void, delay: number)` | 変化するコールバックに対応し、アンマウント時にクリアされ、`{ reset, clear, isActive }` を返す `setTimeout` です |
| `useDebounce` | `<T>(value: T, delay = 500): T` | リアクティブな値をデバウンスし、`delay` ミリ秒間変化がない場合にのみ値を出力します |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | `{ debouncedCallback, cancel, flush }` を返します |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | スロットリングされたコールバック関数を返します（`options`: `{ leading?, trailing? }`） |
| `useInterval` | `(callback: () => void, delay: number \| null)` | 変化するコールバックに対応する `setInterval` です。条件付きフックを必要とせず、**`null` で一時停止します** |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | イベント名で型付けされたリスナーを追加し、アンマウント時に削除します |
| `useIsClient` | `(): UseIsClientReturn` | SSR 中および初回レンダー時は false、それ以降は true を返すハイドレーションガードです |
| `useMounted` | `(): { isMounted: () => boolean }` | 非同期処理の完了をガードするための `{ isMounted }` コールバックを返します（単なる boolean 値ではありません） |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | 初回レンダーをスキップする `useLayoutEffect` です |

### レイアウトとサイジング {#layout-and-sizing}

| フック | シグネチャ | 概要 |
| ---- | --------- | ------------ |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | 現在のブレークポイントを単一の値として返します |
| `useBreakpoints` | `(): UseBreakpointsReturn` | すべてのブレークポイントの状態を一度に返します。コンポーネントが複数のブレークポイントで分岐する場合に使用します |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | 同様に、分岐用の boolean 値のセットとして返します |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | MUI のメディアクエリフックです |
| `useResponsiveQuery` | `(query: string): boolean` | `useSyncExternalStore`（SSR 中は `false`）をベースにしており、MUI テーマコンテキストを必要とせずに `window.matchMedia(query)` 経由で素の `boolean` を返します |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | body のスクロールをロックします（モーダルに必要な機能です） |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` に加え、ボタンを表示すべきかどうかを返します |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | 複数画像のサイズをまとめて取得します |

### ポインターとキーボード {#pointer-and-keyboard}

| フック | シグネチャ | 概要 |
| ---- | --------- | ------------ |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | 返された要素（または `providedRef`）の外側でクリックが発生したときに発火します |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | コンポーネントなしで使えるポップオーバー用のアンカーと開閉状態です |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` に基づく Enter キー用フックです |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` に基づく Escape キー用フックです |

他のページで言及されているフック（`useSnackbar`、`useLightbox`、`useCarousel`、`useChart`、`useMenu`、`usePrismContext`、`useOverlayFocusReturn`（単一の `fallbackFocusRef` または順序付きの ref リストを受け取り、`visualViewport`、クリッピングを行うスクロール祖先要素、および sticky 要素の重なりに対して可視性を検証します。[`<Drawer>`](./components.md#drawer) と[アクセシビリティ](./accessibility.md#compose-accessible-screens)を参照）、`useLayoutContext`、`useSettingsStore`）は、`/hooks` ではなく `/components`、`/core`、`/layouts`、`/state` からエクスポートされているため、この一覧には含まれていません。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — これらのフックと組み合わせて使用するコンポーネント
- [フォーム](./forms.md) — フォームパターンで使用されるフック
- [netron-react フック](../netron/react.md) — RPC 固有のフック（Titan バックエンドからのデータ取得には、ここにあるフックではなくそちらを使用してください）
