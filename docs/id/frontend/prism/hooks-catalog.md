---
sidebar_position: 6
id: "id/frontend/prism/hooks-catalog"
slug: "/id/docs/frontend/prism/hooks-catalog"
title: "Katalog hook"
description: "55 React hook yang diekspor dari @omnitron-dev/prism/hooks."
locale: "id"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "99fae4d7b3473d0f"
---

# Katalog hook {#hooks-catalog}

`@omnitron-dev/prism/hooks` menyediakan hook yang digunakan secara internal oleh
komponen dan diekspos untuk kode Anda. Semuanya aman untuk SSR melalui
`useIsomorphicLayoutEffect` jika diperlukan.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## State & data {#state--data}

### `useArray<T>` {#usearrayt}

Operasi array reaktif tanpa setState manual:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

Array saat ini adalah `value` (bukan `items`). Mengembalikan:

| Anggota | Efek |
| ------- | ---- |
| `value` | Array saat ini |
| `setValue(items)` | Mengganti seluruh array |
| `push(item)` | Menambahkan di akhir |
| `pushMany(items)` | Menambahkan banyak item di akhir |
| `remove(itemOrPredicate)` | Menghapus nilai atau predikat pertama yang cocok |
| `removeAt(index)` | Menghapus pada indeks tertentu |
| `removeWhere(pred)` | Menghapus semua yang cocok dengan predikat |
| `updateAt(index, item)` | Mengganti pada indeks tertentu |
| `updateAtPartial(index, partial)` | Menggabungkan sebagian properti pada indeks tertentu |
| `updateWhere(pred, update)` | Memperbarui semua yang cocok dengan predikat |
| `insertAt(index, item)` | Menyisipkan pada indeks tertentu |
| `move(from, to)` | Mengubah urutan |
| `swap(a, b)` | Menukar dua indeks |
| `clear()` | Mengatur ulang ke `[]` |
| `reset()` | Mengatur ulang ke nilai awal |
| `reverse()` / `sort(cmp?)` | Mengubah urutan di tempat |

Ditambah helper non-mutasi (`filter`, `find`, `findIndex`, `includes`) dan
pembacaan terkomputasi (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

State asinkron yang aman terhadap siklus hidup — menangani unmount saat pengambilan data berlangsung.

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

Mengembalikan `{ data, loading, error, execute, reset, setData, setError }`.
Opsi: `{ initialData, immediate, onSuccess, onError }`. Unmount
sebelum resolve → state tidak pernah diperbarui (tanpa peringatan kebocoran memori). Untuk
varian fire-and-forget tanpa pelacakan data, lihat `useAsyncFn`
(`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect` yang melewati render pertama — berguna untuk "bereaksi terhadap
perubahan prop tetapi bukan mount awal":

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Cerminan penyimpanan reaktif. Keduanya mengembalikan objek (bukan tuple
`[value, setValue]`):

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` mengembalikan `{ state, setState, remove, hasValue }` dan
bertahan saat reload dalam sesi tab. `useCookies(key, initialState,
options)` mengembalikan `{ state, setState, setField, resetState }` — hook ini mengelola
satu kunci cookie, bukan daftar. Berpasangan dengan `useLocalStorage` (diekspor ulang
dari `@omnitron-dev/prism/hooks`).

### `useConfigFromQuery` {#useconfigfromquery}

Menyelaraskan **konfigurasi tema** (preset / mode / primary / direction /
density / contrast) dengan parameter kueri URL — untuk tautan demo/pratinjau
yang dapat dibagikan. Hook ini bukan hook query-state berbasis skema generik.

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

Tombol Back dan Forward browser memperbarui `configFromUrl`. Untuk mencerminkan suntingan yang dibuat oleh
panel pengaturan, teruskan `{ syncToUrl: true, values: currentSettings }`. Tautan
berbagi yang masuk diutamakan saat mount. Perubahan mempertahankan parameter
kueri lainnya, fragmen URL, dan state riwayat router.

Parameter yang dikenali: `preset`, `mode`, `primary` (hex), `dir`, `density`,
`contrast` (ubah nama melalui opsi `paramNames`). Untuk query-state bertipe
arbitrer, urai `URLSearchParams` sendiri atau gunakan loader router.

## Timer & siklus hidup {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` menghitung mundur ke stempel waktu
tertentu, berdetak setiap detik, dan mengembalikan string dua digit.
`useCountdownSeconds(n)` adalah hitungan mundur yang dimulai secara manual (ideal untuk timer
kirim ulang OTP) — nilainya tetap di `n` sampai Anda memanggil `start()`.

### `useThrottle<T>` {#usethrottlet}

Membatasi nilai yang berubah cepat agar paling banyak satu pembaruan per `ms`:

```tsx
const throttled = useThrottle(scrollY, 100);
```

Berbeda dari debounce — throttle memancarkan tepi awal (leading edge) lalu paling
banyak satu kali per jendela waktu.

### `useOnlineStatus` {#useonlinestatus}

`navigator.onLine` yang reaktif. Mengembalikan objek, bukan boolean mentah:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Mendengarkan event `online` + `offline` (aman untuk SSR melalui
`useSyncExternalStore`).

## Tata letak & ukuran {#layout--sizing}

### `useClientRect` {#useclientrect}

Bounding rect + dimensi gulir. Hook ini menyediakan ref:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Nilai bawaannya adalah `0` (tidak pernah null) dan diperbarui saat resize / scroll.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

Di-debounce secara internal (bawaan 100 ms) untuk menghindari render berlebih, dan
mengekspos boolean breakpoint yang selaras dengan MUI.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` mengembalikan posisi gulir `x` / `y` (bukan `scrollX` / `scrollY`)
ditambah arah + flag tepi. `useScrollOffsetTop(defaultValue)` mengembalikan
`{ offsetTop, elementRef }` — pasang `elementRef` untuk melacak offset
elemen alih-alih nilai piksel tetap.

### `useBackToTop` {#usebacktotop}

Mengembalikan state visibilitas + handler gulir ke atas. Ambang batasnya adalah
argumen posisional — string `'NN%'` (progres gulir) atau angka piksel
(jarak dari bawah); bawaan `'90%'`:

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
```

## Visibilitas & fokus {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

Hook ini mengembalikan callback `ref` untuk dipasang (tidak menerima argumen ref):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

Mengembalikan `{ ref, entry, isIntersecting, disconnect }`. Fondasi untuk
pola lazy-loading.

### `useInfiniteScroll` {#useinfinitescroll}

Menerima fungsi pengambilan halaman (bukan konfigurasi `hasMore`/`onLoadMore`) dan
mengelola sendiri state penomoran halamannya:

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

Fungsi fetch mengembalikan `{ items, pageInfo: { hasNextPage, endCursor } }`;
hook ini meratakan halaman menjadi `items` dan memuat otomatis saat `sentinelRef`
beririsan. Gunakan secukupnya — paginasi lebih ramah daripada infinite
scroll untuk sebagian besar aplikasi.

### `useFocusTrap` {#usefocustrap}

Hook ini mengembalikan `{ ref, focusFirst, focusLast }` — destrukturkan `ref`.
Opsi aktivasinya adalah `enabled` (bukan `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Menjebak navigasi Tab di dalam kontainer (opsi: `enabled`,
`autoFocus`, `restoreFocus`, `focusableSelector`). Komponen modal / drawer /
dialog menggunakan ini secara internal.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Pintasan berupa objek deskriptor `{ key, ctrl?, shift?, alt?, meta? }`
(satu per pemanggilan), bukan string `'cmd+k'` atau array:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` cocok dengan Ctrl atau Cmd. Atur `ignoreInputs: true` untuk menekan
pintasan saat fokus berada di dalam input / textarea / contenteditable
(nonaktif secara bawaan); `enabled` mengaktifkan/menonaktifkan listener sepenuhnya.

## Interaksi {#interaction}

### `useDoubleClick` {#usedoubleclick}

Membedakan klik tunggal dari klik ganda (penundaan bawaan sehingga klik
tunggal hanya dipicu setelah jendela klik ganda). Opsinya adalah `click`,
`doubleClick`, `timeout`; hook ini mengembalikan satu handler klik:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Memicu kueri sesuai permintaan alih-alih saat mount. Teruskan fungsi kueri;
panggil `query(variables)` untuk menjalankannya:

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

Mengembalikan `{ data, error, isLoading, isSuccess, isError, isCalled,
isFetching, isRefetching, query, refetch, reset, setData }` dengan opsi
`cacheTime` / `staleTime` / `retry`.

### `useMutation` (milik Prism) {#usemutation-prisms}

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

`useMutation` milik Prism mengembalikan `{ mutate, isLoading, isSuccess, isError,
isIdle, data, error, reset }` — lakukan pembaruan optimistik di `onMutate` dan kembalikan
perubahan di `onError` (tidak ada opsi `optimistic`/`rollback` terpisah).

Untuk mutasi RPC, utamakan `useMutation` dari
`@omnitron-dev/netron-react` — hook tersebut terintegrasi dengan cache.
Versi Prism ditujukan untuk operasi non-RPC.

### `usePopoverHover` {#usepopoverhover}

State buka popover yang dikelola oleh hover. Mengembalikan ref pemicu + handler
buka/tutup + elemen jangkar (tanpa bundel `triggerProps` / `popoverProps`):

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

Mengembalikan `{ visible, toggle, show, hide, type }` (state + helper, bukan
tombol siap pakai). Sambungkan `type` dan `toggle` ke adornment Anda sendiri:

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

## SSR & isomorfisme {#ssr--isomorphism}

### `useIsomorphicLayoutEffect` {#useisomorphiclayouteffect}

`useLayoutEffect` di klien; `useEffect` di server — menghindari
peringatan SSR:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Gunakan kapan pun efek Anda memerlukan eksekusi sinkron pasca-render
dan Anda menggunakan SSR.

## Hook yang digunakan secara internal oleh komponen {#hooks-used-internally-by-components}

Hook-hook ini diekspos tetapi biasanya dikonsumsi melalui komponen
yang sesuai:

| Hook | Komponen / area |
| ---- | --------------- |
| `useMenu` | `<Menu>` (dari `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — hanya buka dan indeks; komponen mengelola zoom-nya sendiri |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (dari `/core`) |
| `useSettingsStore` | pengaturan / mode tema / kepadatan (dari `/state`) |
| `useLayoutContext` | tata letak (dari `/layouts`) |

`useCarousel` sengaja tidak ada dalam tabel tersebut. Hook ini mengekspor
state carousel — indeks, batas, putar otomatis — untuk slider yang Anda render
sendiri, dan **tidak** menggerakkan `<Carousel>`: komponen tersebut menyimpan
salinan state yang sama miliknya sendiri dan tidak menerima prop terkontrol, sehingga apa pun
yang Anda lakukan dengan hook tidak dapat menggerakkannya. Gunakan salah satu saja.

Mode gelap digerakkan melalui `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) — tidak ada hook `useColorMode`. `<ConfirmDialog>` dan
`<CommandPalette>` hanya berupa komponen (tidak ada hook `use*` pendamping).

## Pola komposisi {#composition-patterns}

Hook dapat dikomposisikan secara bebas:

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

## Juga diekspor {#also-exported}

Hook lainnya yang diekspor dari `@omnitron-dev/prism/hooks` tercantum di bawah ini beserta
tanda tangannya sehingga setiap hook yang diekspor dapat ditemukan secara langsung.

### State {#state}

| Hook | Tanda tangan | Fungsi |
| ---- | ------------ | ------ |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Boolean dengan `setTrue` / `setFalse` / `toggle`, untuk state buka-tutup yang dibutuhkan setiap dialog |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` dengan pembaruan parsial, seperti pada komponen kelas |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | State multi-pilihan — pilih, batal pilih, toggle, pilih semua |
| `usePrevious` | `<T>(value: T): T \| undefined` | Nilai dari render sebelumnya |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Salin dengan flag `copied` yang mereset dirinya sendiri |

### Timer dan siklus hidup {#timers-and-lifecycle}

| Hook | Tanda tangan | Fungsi |
| ---- | ------------ | ------ |
| `useCountdown` | `(options: UseCountdownOptions)` | Hitung mundur dari suatu durasi; lihat juga `useCountdownDate` / `useCountdownSeconds` di atas |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout` yang tetap bertahan saat callback berubah dan dibersihkan saat unmount |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Melakukan debounce pada nilai reaktif dan hanya memancarkan nilai setelah jeda hening selama `delay` ms |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Melakukan debounce pada pemanggilan fungsi, sedangkan `useDebounce` melakukan debounce pada nilai |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | Padanan callback dari `useThrottle` |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval` yang tetap bertahan saat callback berubah; **`null` menjedanya** alih-alih memerlukan hook kondisional |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Menambahkan listener dan menghapusnya saat unmount, diketikkan berdasarkan nama event |
| `useIsClient` | `(): UseIsClientReturn` | Bernilai false selama SSR dan render pertama, lalu true setelahnya — penjaga hidrasi |
| `useMounted` | `(): UseMountedReturn` | Apakah komponen masih terpasang (mounted) — untuk menjaga penyelesaian asinkron |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect` yang melewati render pertama |

### Tata letak dan ukuran {#layout-and-sizing}

| Hook | Tanda tangan | Fungsi |
| ---- | ------------ | ------ |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Breakpoint saat ini sebagai satu nilai |
| `useBreakpoints` | `(): UseBreakpointsReturn` | State setiap breakpoint sekaligus — gunakan ini saat komponen bercabang pada beberapa breakpoint |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Sama seperti di atas, sebagai sekumpulan boolean untuk percabangan |
| `useMediaQuery` | `(query: string): boolean` | Satu kueri media |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | Kueri media dengan state kecocokannya yang dipecah |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Mengunci pengguliran (scroll) body — hal yang dibutuhkan modal |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` ditambah apakah tombol harus ditampilkan |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Dimensi dari beberapa gambar sekaligus |

### Pointer dan keyboard {#pointer-and-keyboard}

| Hook | Tanda tangan | Fungsi |
| ---- | ------------ | ------ |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | Terpicu saat klik mendarat di luar ref yang dikembalikan |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Anchor + state terbuka untuk popover, tanpa komponen |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Tombol Enter, di atas `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Tombol Escape, di atas `useKeyboardShortcut` |

Hook yang disebutkan di halaman lain — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore` — diekspor dari `/components`,
`/core`, `/layouts`, dan `/state` alih-alih dari `/hooks`, itulah sebabnya
semuanya tidak ada dalam daftar ini.

## Lihat juga {#see-also}

- [Katalog komponen](./components.md) — komponen yang dipasangkan
  dengan hook ini
- [Formulir](./forms.md) — hook yang digunakan dalam pola formulir
- [Hook netron-react](../netron/react.md) — hook khusus RPC
  (gunakan itu, bukan hook ini, untuk pengambilan data dari backend Titan)
