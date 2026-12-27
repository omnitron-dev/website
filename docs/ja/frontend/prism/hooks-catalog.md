---
sidebar_position: 6
id: "ja/frontend/prism/hooks-catalog"
slug: "/ja/docs/frontend/prism/hooks-catalog"
title: "フックカタログ"
description: "@omnitron-dev/prism/hooks からエクスポートされる 48 個の React フックです。"
locale: "ja"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "36c23d1e6d1058b1"
---

# フックカタログ {#hooks-catalog}

`@omnitron-dev/prism/hooks` は、コンポーネント内部で使用され、ユーザーコード向けにも公開されているフックを提供します。必要な箇所では `useIsomorphicLayoutEffect` により、すべて SSR セーフになっています。

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## 状態とデータ {#state--data}

### `useArray<T>` {#usearrayt}

手動の setState を使わないリアクティブな配列操作です。

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

現在の配列は `value`（`items` ではありません）です。返り値は次のとおりです。

| メンバー | 効果 |
| ------ | ------ |
| `value` | 現在の配列 |
| `setValue(items)` | 配列全体を置換 |
| `push(item)` | 末尾に追加 |
| `pushMany(items)` | 複数要素を末尾に追加 |
| `remove(itemOrPredicate)` | 一致する最初の値または述語に一致する要素を削除 |
| `removeAt(index)` | 指定インデックスの要素を削除 |
| `removeWhere(pred)` | 述語に一致するすべての要素を削除 |
| `updateAt(index, item)` | 指定インデックスの要素を置換 |
| `updateAtPartial(index, partial)` | 指定インデックスの要素に部分オブジェクトをマージ |
| `updateWhere(pred, update)` | 述語に一致するすべての要素を更新 |
| `insertAt(index, item)` | 指定インデックスに挿入 |
| `move(from, to)` | 要素を移動して並べ替え |
| `swap(a, b)` | 2 つのインデックスの要素を入れ替え |
| `clear()` | `[]` にリセット |
| `reset()` | 初期値にリセット |
| `reverse()` / `sort(cmp?)` | インプレースで並べ替え |

さらに、非破壊的なヘルパー（`filter`、`find`、`findIndex`、`includes`）や計算済みの読み取りプロパティ（`length`、`isEmpty`、`first`、`last`）も備えています。

### `useAsync<T>` {#useasynct}

ライフサイクルセーフな非同期状態フックです。取得中のアンマウントに対応します。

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

`{ data, loading, error, execute, reset, setData, setError }` を返します。オプションは `{ initialData, immediate, onSuccess, onError }` です。解決前にアンマウントされた場合、状態は更新されません（メモリリーク警告は発生しません）。データを追跡しないファイア・アンド・フォーゲット版については、`useAsyncFn`（`{ execute, loading, error }`）を参照してください。

### `useUpdateEffect` {#useupdateeffect}

初回レンダリングをスキップする `useEffect` です。「初回マウント時は実行せず、props の変更にだけ反応したい」場合に便利です。

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

リアクティブなストレージミラーです。どちらも（`[value, setValue]` タプルではなく）オブジェクトを返します。

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` は `{ state, setState, remove, hasValue }` を返し、タブセッション内のリロードをまたいで状態を保持します。`useCookies(key, initialState, options)` は `{ state, setState, setField, resetState }` を返し、リストではなく単一の Cookie キーを管理します。`useLocalStorage`（`@omnitron-dev/prism/hooks` から再エクスポート）と対になるフックです。

### `useConfigFromQuery` {#useconfigfromquery}

共有可能なデモやプレビューのリンク向けに、**テーマ設定**（preset / mode / primary / direction / density / contrast）を URL クエリパラメーターと同期します。汎用的なスキーマ駆動のクエリ状態フックではありません。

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

ブラウザーの「戻る」および「進む」操作で `configFromUrl` が更新されます。設定パネルで行った編集内容を反映するには、`{ syncToUrl: true, values: currentSettings }` を渡します。マウント時は共有リンクから渡されたパラメーターが優先されます。変更時には他のクエリパラメーター、URL フラグメント、およびルーターの履歴状態が保持されます。

認識されるパラメーターは `preset`、`mode`、`primary`（16 進カラーコード）、`dir`、`density`、`contrast` です（`paramNames` オプションで名前を変更できます）。任意の型付きクエリ状態には、`URLSearchParams` を独自にパースするか、ルーターのローダーを使用してください。

## タイマーとライフサイクル {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` は指定したタイムスタンプまでカウントダウンし、毎秒更新して 2 桁の文字列を返します。`useCountdownSeconds(n)` は手動で開始するカウントダウン（OTP の再送信タイマーなどに最適）であり、`start()` を呼び出すまで `n` のまま維持されます。

### `useThrottle<T>` {#usethrottlet}

高速に変化する値を `ms` ミリ秒あたり最大 1 回の更新にスロットル制御します。

```tsx
const throttled = useThrottle(scrollY, 100);
```

デバウンスとは異なり、スロットルは先頭エッジで値を発行し、その後は各ウィンドウ内で最大 1 回のみ更新します。

### `useOnlineStatus` {#useonlinestatus}

リアクティブな `navigator.onLine` です。単なる真偽値ではなくオブジェクトを返します。

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

`online` および `offline` イベントをリッスンします（`useSyncExternalStore` により SSR セーフです）。

## レイアウトとサイズ計測 {#layout--sizing}

### `useClientRect` {#useclientrect}

バウンディング矩形とスクロール寸法を取得します。ref はフックが提供します。

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

各値のデフォルトは `0`（null にはなりません）で、リサイズおよびスクロール時に更新されます。

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

レンダリングの過剰な再実行を防ぐため内部でデバウンスされており（デフォルトは 100 ms）、MUI に準拠したブレークポイントの真偽値も公開します。

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` は（`scrollX` / `scrollY` ではなく）スクロール位置の `x` / `y` に加え、方向と端の到達フラグを返します。`useScrollOffsetTop(defaultValue)` は `{ offsetTop, elementRef }` を返します。固定ピクセル値の代わりに要素のオフセットを追跡するには `elementRef` をアタッチしてください。

### `useBackToTop` {#usebacktotop}

表示状態とトップへスクロールするハンドラーを返します。しきい値は位置引数として指定し、`'NN%'` 形式の文字列（スクロール進捗）またはピクセル数の数値（末尾からの距離）を取ります。デフォルトは `'90%'` です。

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
```

## 可視性とフォーカス {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

このフックはアタッチ用の `ref` コールバックを返します（引数として ref を受け取るわけではありません）。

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

（`hasMore`/`onLoadMore` の設定オブジェクトではなく）ページ取得関数を受け取り、ページング状態自体をフック内で管理します。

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

取得関数は `{ items, pageInfo: { hasNextPage, endCursor } }` を返します。フックは各ページを `items` にフラット化し、`sentinelRef` が交差したタイミングで自動読み込みを行います。ほとんどのアプリケーションでは無限スクロールよりもページネーションのほうが扱いやすいため、使用は控えめにすることをおすすめします。

### `useFocusTrap` {#usefocustrap}

このフックは `{ ref, focusFirst, focusLast }` を返すため、`ref` を分割代入して使用します。有効化オプションは（`active` ではなく）`enabled` です。

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

コンテナー内に Tab キーによるフォーカス移動を閉じ込めます（オプション: `enabled`、`autoFocus`、`restoreFocus`、`focusableSelector`）。モーダル / ドロワー / ダイアログの各コンポーネントが内部でこれを使用しています。

### `useKeyboardShortcut` {#usekeyboardshortcut}

ショートカットには `'cmd+k'` のような文字列や配列ではなく、記述子オブジェクト `{ key, ctrl?, shift?, alt?, meta? }`（1 回の呼び出しにつき 1 つ）を指定します。

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` は Ctrl または Cmd に一致します。input / textarea / contenteditable にフォーカスがある間ショートカットを抑制するには `ignoreInputs: true` を設定します（デフォルトはオフ）。`enabled` はリスナー全体の有効・無効を切り替えます。

## インタラクション {#interaction}

### `useDoubleClick` {#usedoubleclick}

シングルクリックとダブルクリックを判別します（ダブルクリックの判定ウィンドウ経過後にのみシングルクリックが発火するよう遅延が組み込まれています）。オプションは `click`、`doubleClick`、`timeout` で、フックは単一のクリックハンドラーを返します。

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

`{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }` を返します。オプションとして `cacheTime` / `staleTime` / `retry` を指定できます。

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

Prism の `useMutation` は `{ mutate, isLoading, isSuccess, isError, isIdle, data, error, reset }` を返します。楽観的更新は `onMutate` で行い、ロールバックは `onError` で実行してください（独立した `optimistic`/`rollback` オプションはありません）。

RPC ミューテーションには、キャッシュと統合される `@omnitron-dev/netron-react` の `useMutation` の使用を推奨します。Prism 版は非 RPC 操作向けです。

### `usePopoverHover` {#usepopoverhover}

ホバーで管理されるポップオーバーの開閉状態です。トリガーの ref、開閉ハンドラー、およびアンカー要素を返します（`triggerProps` / `popoverProps` のようなバンドルは返しません）。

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

`{ visible, toggle, show, hide, type }`（既製のボタンではなく状態とヘルパー）を返します。`type` と `toggle` を独自のアドーンメントに組み込んで使用してください。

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

クライアントでは `useLayoutEffect`、サーバーでは `useEffect` として動作し、SSR 時の警告を回避します。

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

SSR を行う環境で、レンダリング後の同期実行がエフェクトに必要な場合にいつでも使用してください。

## コンポーネント内部で使用されるフック {#hooks-used-internally-by-components}

以下は公開されていますが、通常は対応するコンポーネント経由で利用されます。

| フック | コンポーネント / 領域 |
| ---- | --------- |
| `useMenu` | `<Menu>`（`@omnitron-dev/prism` から） |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — 開閉状態とインデックスのみ（ズームはコンポーネントが管理） |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>`（`/core` から） |
| `useSettingsStore` | 設定 / テーマモード / 密度（`/state` から） |
| `useLayoutContext` | レイアウト（`/layouts` から） |

この表に `useCarousel` が含まれていないのは意図的です。このフックは独自にレンダリングするスライダー向けにカルーセルの状態（インデックス、境界、自動再生）をエクスポートするものであり、`<Carousel>` を駆動するものでは**ありません**。`<Carousel>` コンポーネントは同じ状態の独自コピーを保持しており、制御用 props を受け取らないため、このフックで何をしても操作できません。どちらか一方を使用してください。

ダークモードは `useSettingsStore`（`mode`、`setMode`、`toggleMode`）を通じて制御します（`useColorMode` フックはありません）。`<ConfirmDialog>` と `<CommandPalette>` はコンポーネントのみでの提供となります（対になる `use*` フックはありません）。

## コンポジションパターン {#composition-patterns}

フックは自由に組み合わせることができます。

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

さらに 21 個のフックが `@omnitron-dev/prism/hooks` からエクスポートされていますが、ここには個別エントリがありませんでした。架空の使用例を作るのではなく、実際のシグネチャとともに一覧にまとめています。このセクションの目的は、これらのフックが存在し見つけられる状態にすること（それこそが不足していた情報）にあります。

### 状態管理 {#state}

| フック | シグネチャ | 機能 |
| ---- | --------- | ------------ |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | `setTrue` / `setFalse` / `toggle` を備えた真偽値で、あらゆるダイアログで必要となる開閉状態用です |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | クラスコンポーネントのような部分更新を行う `setState` です |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | 複数選択の状態管理（選択、選択解除、トグル、全選択）を行います |
| `usePrevious` | `<T>(value: T): T \| undefined` | 前回のレンダー時の値を保持します |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | 自動でリセットされる `copied` フラグ付きのコピー機能です |

### タイマーとライフサイクル {#timers-and-lifecycle}

| フック | シグネチャ | 機能 |
| ---- | --------- | ------------ |
| `useCountdown` | `(options: UseCountdownOptions)` | 指定期間からのカウントダウンを行います。上記の `useCountdownDate` / `useCountdownSeconds` も参照してください |
| `useTimeout` | `(callback: () => void, delay: number)` | コールバックの変化に対応し、アンマウント時に自動クリアされる `setTimeout` です |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | 値をデバウンスする `useDebounce` に対し、こちらは呼び出しをデバウンスします |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | `useThrottle` のコールバック版です |
| `useInterval` | `(callback: () => void, delay: number \| null)` | コールバックの変化に対応する `setInterval` です。条件付きフックを使う代わりに **`null` を渡すことで一時停止できます** |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | イベント名で型付けされたリスナーを追加し、アンマウント時に削除します |
| `useIsClient` | `(): UseIsClientReturn` | SSR 中および初回レンダー時は false、その後 true を返すハイドレーションガードです |
| `useMounted` | `(): UseMountedReturn` | コンポーネントがまだマウントされているかを判定し、非同期処理の完了時のガードに使用します |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | 初回レンダーをスキップする `useLayoutEffect` です |

### レイアウトとサイズ計測 {#layout-and-sizing}

| フック | シグネチャ | 機能 |
| ---- | --------- | ------------ |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | 現在のブレークポイントを単一の値として返します |
| `useBreakpoints` | `(): UseBreakpointsReturn` | すべてのブレークポイントの状態を一度に返します。コンポーネントが複数のブレークポイントで分岐する場合に使用します |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | 同様に、分岐用の真偽値セットとして返します |
| `useMediaQuery` | `(query: string): boolean` | 単一のメディアクエリを評価します |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | 一致状態を取り出したメディアクエリフックです |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | body のスクロールをロックします（モーダルに必要な機能です） |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` 関数と、ボタンを表示すべきかどうかの状態を返します |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | 複数の画像のサイズを一度に取得します |

### ポインターとキーボード {#pointer-and-keyboard}

| フック | シグネチャ | 機能 |
| ---- | --------- | ------------ |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | 返された ref の外側がクリックされたときに発火します |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | コンポーネントなしで使える、ポップオーバー用のアンカーと開閉状態です |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` 上で Enter キーを扱います |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` 上で Escape キーを扱います |

他のページで言及されているフック（`useSnackbar`、`useLightbox`、`useCarousel`、`useChart`、`useMenu`、`usePrismContext`、`useLayoutContext`、`useSettingsStore`）は、`/hooks` ではなく `/components`、`/core`、`/layouts`、`/state` からエクスポートされているため、この一覧には含まれていません。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — これらのフックと組み合わせて使うコンポーネント
- [フォーム](./forms.md) — フォームパターンで使用されるフック
- [netron-react フック](../netron/react.md) — RPC 固有のフック（Titan バックエンドからのデータ取得には、本ページのものではなくこちらを使用してください）
