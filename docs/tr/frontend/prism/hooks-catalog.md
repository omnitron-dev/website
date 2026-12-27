---
sidebar_position: 6
id: "tr/frontend/prism/hooks-catalog"
slug: "/tr/docs/frontend/prism/hooks-catalog"
title: "Hook kataloğu"
description: "@omnitron-dev/prism/hooks paketinden dışa aktarılan 48 React hook'u."
locale: "tr"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "36c23d1e6d1058b1"
---

# Hook kataloğu {#hooks-catalog}

`@omnitron-dev/prism/hooks`, bileşenler tarafından dahili olarak kullanılan ve kendi kodunuzda da yararlanmanız için dışa aktarılan hook'ları sunar. Gereken tüm yerlerde `useIsomorphicLayoutEffect` aracılığıyla SSR uyumludur.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Durum ve veri {#state--data}

### `useArray<T>` {#usearrayt}

Manuel setState kullanmadan reaktif dizi işlemleri:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

Mevcut dizi (`items` değil) `value` olarak adlandırılır. Dönen değerler:

| Üye | Etki |
| --- | ---- |
| `value` | Mevcut dizi |
| `setValue(items)` | Tüm diziyi değiştirir |
| `push(item)` | Sona eleman ekler |
| `pushMany(items)` | Sona birden fazla eleman ekler |
| `remove(itemOrPredicate)` | Eşleşen ilk değeri veya koşulu sağlayan ilk elemanı kaldırır |
| `removeAt(index)` | Belirtilen indeksteki elemanı kaldırır |
| `removeWhere(pred)` | Koşulu sağlayan tüm elemanları kaldırır |
| `updateAt(index, item)` | Belirtilen indeksteki elemanı değiştirir |
| `updateAtPartial(index, partial)` | Belirtilen indeksteki elemanı kısmi nesneyle birleştirir |
| `updateWhere(pred, update)` | Koşulu sağlayan tüm elemanları günceller |
| `insertAt(index, item)` | Belirtilen indekse eleman ekler |
| `move(from, to)` | Sırasını değiştirir |
| `swap(a, b)` | İki indeksi yer değiştirir |
| `clear()` | `[]` olarak sıfırlar |
| `reset()` | Başlangıç değerine sıfırlar |
| `reverse()` / `sort(cmp?)` | Yerinde yeniden sıralar |

Ayrıca mutasyon yapmayan yardımcı metotlar (`filter`, `find`, `findIndex`, `includes`) ve hesaplanmış okuma değerleri (`length`, `isEmpty`, `first`, `last`) sunar.

### `useAsync<T>` {#useasynct}

Yaşam döngüsü güvenli asenkron durum yönetimi — veri çekme sırasındaki unmount durumlarını yönetir.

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

`{ data, loading, error, execute, reset, setData, setError }` döner.
Seçenekler: `{ initialData, immediate, onSuccess, onError }`. Çözümlenmeden önce unmount gerçekleşirse durum kesinlikle güncellenmez (bellek sızıntısı uyarıları oluşmaz). Veri takibi olmadan çalıştır-ve-unut (fire-and-forget) yaklaşımı için `useAsyncFn` hook'una bakın (`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

İlk render'ı atlayan `useEffect` — "ilk mount'ta değil, prop değiştiğinde tepki ver" senaryoları için kullanışlıdır:

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Reaktif depolama yansıtıcıları. Her ikisi de (`[value, setValue]` tuple'ı yerine) bir nesne döner:

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage`, `{ state, setState, remove, hasValue }` döner ve sekme oturumu içindeki sayfa yenilemelerinde veriyi korur. `useCookies(key, initialState, options)` ise `{ state, setState, setField, resetState }` döner — bir listeyi değil, tek bir çerez anahtarını yönetir. `useLocalStorage` ile eşleşir (`@omnitron-dev/prism/hooks` üzerinden yeniden dışa aktarılır).

### `useConfigFromQuery` {#useconfigfromquery}

Paylaşılabilir demo/önizleme bağlantıları için **tema yapılandırmasını** (preset / mode / primary / direction / density / contrast) URL sorgu parametreleriyle senkronize eder. Genel amaçlı, şema güdümlü bir sorgu durumu (query-state) hook'u değildir.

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

Tarayıcının Geri ve İleri tuşları `configFromUrl` değerini günceller. Bir ayarlar panelinde yapılan düzenlemeleri yansıtmak için `{ syncToUrl: true, values: currentSettings }` geçin. Gelen bir paylaşımlı bağlantı mount sırasında öncelik kazanır. Yapılan değişiklikler diğer sorgu parametrelerini, URL parçasını (fragment) ve yönlendiricinin history durumunu korur.

Tanınan parametreler: `preset`, `mode`, `primary` (hex), `dir`, `density`, `contrast` (`paramNames` seçeneği ile yeniden adlandırılabilir). Rastgele tipli sorgu durumları için `URLSearchParams` yapısını kendiniz ayrıştırın veya bir yönlendirici loader'ı kullanın.

## Zamanlayıcılar ve yaşam döngüsü {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` belirli bir zaman damgasına doğru her saniye geri sayar ve iki haneli dizeler döner. `useCountdownSeconds(n)` ise manuel olarak başlatılan bir geri sayımdır (OTP yeniden gönderim zamanlayıcıları için idealdir) — siz `start()` çağırana kadar `n` değerinde kalır.

### `useThrottle<T>` {#usethrottlet}

Hızlı değişen bir değeri `ms` başına en fazla bir güncellemeyle sınırlar (throttle):

```tsx
const throttled = useThrottle(scrollY, 100);
```

Debounce'tan farklıdır — throttle ilk ucu (leading edge) yayar, ardından her pencere başına en fazla bir değer üretir.

### `useOnlineStatus` {#useonlinestatus}

Reaktif `navigator.onLine`. Yalın bir boolean yerine bir nesne döner:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

`online` + `offline` olaylarını dinler (`useSyncExternalStore` aracılığıyla SSR uyumludur).

## Düzen ve boyutlandırma {#layout--sizing}

### `useClientRect` {#useclientrect}

Sınırlayıcı dikdörtgen (bounding rect) + kaydırma boyutları. Hook, ref'i kendisi sağlar:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Değerler varsayılan olarak `0`'dır (asla null değildir) ve yeniden boyutlandırma / kaydırma işlemlerinde güncellenir.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

Render yükünü önlemek için dahili olarak debounce uygulanmıştır (varsayılan 100 ms) ve MUI uyumlu kesme noktası (breakpoint) boolean'larını dışa sunar.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` (`scrollX` / `scrollY` değil) kaydırma `x` / `y` değerlerinin yanı sıra yön + kenar bayraklarını döner. `useScrollOffsetTop(defaultValue)` ise `{ offsetTop, elementRef }` döner — sabit bir piksel değeri yerine bir öğenin ofsetini takip etmek için `elementRef` bağlayın.

### `useBackToTop` {#usebacktotop}

Görünürlük durumu + başa kaydırma (scroll-to-top) işleyicisi döner. Eşik değeri konumsal bir argümandır — bir `'NN%'` dizesi (kaydırma ilerlemesi) veya bir piksel sayısı (alttan mesafe); varsayılan `'90%'`:

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
```

## Görünürlük ve odak {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

Hook, bağlanacak `ref` geri çağırımını kendisi döner (argüman olarak ref almaz):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

`{ ref, entry, isIntersecting, disconnect }` döner. Tembel yükleme (lazy-loading) kalıpları için temel oluşturur.

### `useInfiniteScroll` {#useinfinitescroll}

(`hasMore`/`onLoadMore` yapılandırması yerine) bir sayfa getirme fonksiyonu alır ve sayfalama durumunu kendisi yönetir:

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

Getirme fonksiyonu `{ items, pageInfo: { hasNextPage, endCursor } }` döner; hook sayfaları `items` içine düzleştirir ve `sentinelRef` kesiştiğinde otomatik olarak yükleme yapar. İhtiyatlı kullanın — çoğu uygulama için sayfalama, sonsuz kaydırmadan daha kullanıcı dostudur.

### `useFocusTrap` {#usefocustrap}

Hook `{ ref, focusFirst, focusLast }` döner — `ref` değerini destructure edin. Etkinleştirme seçeneği (`active` değil) `enabled` şeklindedir:

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Kapsayıcı içinde Tab gezinmesini hapseder (seçenekler: `enabled`, `autoFocus`, `restoreFocus`, `focusableSelector`). Modal / drawer / dialog bileşenleri bunu dahili olarak kullanır.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Kısayol, `'cmd+k'` dizesi veya bir dizi değil, (çağrı başına bir tane) `{ key, ctrl?, shift?, alt?, meta? }` tanımlayıcı nesnesidir:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` hem Ctrl hem de Cmd tuşlarıyla eşleşir. Odak bir input / textarea / contenteditable içindeyken kısayolu bastırmak için `ignoreInputs: true` ayarlayın (varsayılan olarak kapalıdır); `enabled` dinleyiciyi tamamen açıp kapatır.

## Etkileşim {#interaction}

### `useDoubleClick` {#usedoubleclick}

Tek ve çift tıklamayı birbirinden ayırır (yerleşik gecikme sayesinde tek tıklamalar yalnızca çift tıklama penceresi dolduktan sonra tetiklenir). Seçenekler `click`, `doubleClick`, `timeout` şeklindedir; hook tek bir tıklama işleyicisi döner:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Mount sırasında değil, isteğe bağlı olarak bir sorgu tetikler. Bir sorgu fonksiyonu geçin; çalıştırmak için `query(variables)` çağırın:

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

İsteğe bağlı `cacheTime` / `staleTime` / `retry` seçenekleriyle `{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }` döner.

### `useMutation` (Prism'e özgü) {#usemutation-prisms}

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

Prism'in `useMutation` hook'u `{ mutate, isLoading, isSuccess, isError, isIdle, data, error, reset }` döner — iyimser (optimistic) güncellemeleri `onMutate` içinde yapın ve geri almayı `onError` içinde gerçekleştirin (ayrı `optimistic`/`rollback` seçenekleri yoktur).

RPC mutasyonları için `@omnitron-dev/netron-react` içindeki `useMutation` hook'unu tercih edin — önbellek ile entegre çalışır. Prism sürümü RPC dışı işlemler içindir.

### `usePopoverHover` {#usepopoverhover}

Üzerine gelme (hover) ile yönetilen popover açılma durumu. Tetikleyici ref + açma/kapama işleyicileri + çapa öğesi (anchor element) döner (`triggerProps` / `popoverProps` paketleri yoktur):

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

`{ visible, toggle, show, hide, type }` döner (hazır bir düğme değil, durum ve yardımcılar). `type` ve `toggle` değerlerini kendi input süslemenize (adornment) bağlayın:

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

## SSR ve izomorfizm {#ssr--isomorphism}

### `useIsomorphicLayoutEffect` {#useisomorphiclayouteffect}

İstemcide `useLayoutEffect`; sunucuda `useEffect` — SSR uyarılarını önler:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Efektiniz render sonrası senkron çalışmaya ihtiyaç duyduğunda ve SSR yaptığınızda kullanın.

## Bileşenler tarafından dahili olarak kullanılan hook'lar {#hooks-used-internally-by-components}

Bunlar dışa aktarılır ancak genellikle eşleşen bileşen üzerinden tüketilir:

| Hook | Bileşen / alan |
| ---- | --------- |
| `useMenu` | `<Menu>` (`@omnitron-dev/prism` paketinden) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — yalnızca açma ve indeks; yakınlaştırmayı bileşen kendi yönetir |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (`/core` altından) |
| `useSettingsStore` | ayarlar / tema modu / yoğunluk (`/state` altından) |
| `useLayoutContext` | düzenler (`/layouts` altından) |

`useCarousel` bu tabloda bilinçli olarak yer almamaktadır. Kendi oluşturduğunuz bir kaydırıcı (slider) için karusel durumunu — indeks, sınırlar, otomatik oynatma — dışa aktarır ve `<Carousel>` bileşenini **yönetmez**: bu bileşen aynı durumun kendi kopyasını tutar ve kontrollü prop almaz; dolayısıyla hook ile yaptığınız hiçbir şey onu hareket ettiremez. İkisinden birini seçip kullanın.

Karanlık mod `useSettingsStore` (`mode`, `setMode`, `toggleMode`) üzerinden yönetilir — bir `useColorMode` hook'u yoktur. `<ConfirmDialog>` ve `<CommandPalette>` yalnızca bileşen olarak sunulur (eşlik eden bir `use*` hook'u yoktur).

## Bileşim kalıpları {#composition-patterns}

Hook'lar serbestçe birleştirilebilir:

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

## Ayrıca dışa aktarılanlar {#also-exported}

`@omnitron-dev/prism/hooks` altından dışa aktarılan ve burada ayrı bir başlığı bulunmayan
yirmi bir hook daha vardır. Bunlar uydurma örneklerle anlatılmak yerine gerçek
imzalarıyla listelenmiştir — bu bölümün amacı, eksik olan kısım olan varlıklarının
bilinmesini ve kolayca bulunabilmelerini sağlamaktır.

### Durum {#state}

| Hook | İmza | Ne yapar |
| ---- | --------- | ------------ |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Her diyaloğun ihtiyaç duyduğu açma-kapama durumu için `setTrue` / `setFalse` / `toggle` işlevlerine sahip bir boolean değer |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | Sınıf bileşenlerindeki gibi kısmi güncellemeleri destekleyen `setState` |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Çoklu seçim durumu — seçme, seçimi kaldırma, değiştirme, tümünü seçme |
| `usePrevious` | `<T>(value: T): T \| undefined` | Önceki render'daki değer |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Kendiliğinden sıfırlanan `copied` bayrağıyla kopyalama |

### Zamanlayıcılar ve yaşam döngüsü {#timers-and-lifecycle}

| Hook | İmza | Ne yapar |
| ---- | --------- | ------------ |
| `useCountdown` | `(options: UseCountdownOptions)` | Belirli bir süreden geri sayım; ayrıca yukarıdaki `useCountdownDate` / `useCountdownSeconds` hook'larına da bakabilirsiniz |
| `useTimeout` | `(callback: () => void, delay: number)` | Değişen bir geri çağırma işlevini koruyan ve bileşen DOM'dan kaldırıldığında temizlenen `setTimeout` |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | `useDebounce` değeri geciktirirken (debounce), bu hook çağrıyı geciktirir |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | `useThrottle` hook'unun geri çağırma (callback) karşılığı |
| `useInterval` | `(callback: () => void, delay: number \| null)` | Değişen bir geri çağırma işlevini koruyan `setInterval`; koşullu bir hook gerektirmek yerine **`null` değeriyle duraklatılır** |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Olay adına göre tiplendirilmiş olarak bir dinleyici ekler ve bileşen kaldırıldığında temizler |
| `useIsClient` | `(): UseIsClientReturn` | SSR sırasında ve ilk render'da false, sonrasında true döner — hidrasyon (hydration) koruması |
| `useMounted` | `(): UseMountedReturn` | Bileşenin hâlâ DOM'da (mounted) olup olmadığı — asenkron işlemlerin tamamlanmasını güvenli kılmak için |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | İlk render'ı atlayan `useLayoutEffect` |

### Yerleşim ve boyutlandırma {#layout-and-sizing}

| Hook | İmza | Ne yapar |
| ---- | --------- | ------------ |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Tek bir değer olarak geçerli kırılma noktası (breakpoint) |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Tüm kırılma noktalarının durumunu tek seferde verir — bir bileşen birden fazla kırılma noktasına göre dallandığında bunu kullanın |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Aynı işlevsellik, dallanma için bir boolean değerler kümesi olarak |
| `useMediaQuery` | `(query: string): boolean` | Tek bir medya sorgusu |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | Eşleşme durumu ayrıştırılmış bir medya sorgusu |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Gövde (body) kaydırmasını kilitler — bir modalın ihtiyaç duyduğu işlev |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` işlevi ve düğmenin gösterilip gösterilmeyeceği bilgisi |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Birden fazla görselin boyutlarını tek seferde alır |

### İşaretçi ve klavye {#pointer-and-keyboard}

| Hook | İmza | Ne yapar |
| ---- | --------- | ------------ |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | Döndürülen ref'in dışına tıklandığında tetiklenir |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Bileşen olmadan bir açılır pencere (popover) için çapa (anchor) + açık durumu |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` üzerinde Enter tuşu kısayolu |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` üzerinde Escape tuşu kısayolu |

Diğer sayfalarda adı geçen hook'lar — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useLayoutContext`,
`useSettingsStore` — `/hooks` yerine `/components`, `/core`, `/layouts` ve
`/state` altından dışa aktarılır; bu nedenle bu listede yer almazlar.

## Ayrıca bkz. {#see-also}

- [Bileşen kataloğu](./components.md) — bu hook'larla eşleşen
  bileşenler
- [Formlar](./forms.md) — form örüntülerinde kullanılan hook'lar
- [netron-react hook'ları](../netron/react.md) — RPC'ye özgü hook'lar
  (bir Titan arka ucundan veri çekmek için bunları değil, onları kullanın)
