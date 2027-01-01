---
sidebar_position: 6
id: "tr/frontend/prism/hooks-catalog"
slug: "/tr/docs/frontend/prism/hooks-catalog"
title: "Hook kataloğu"
description: "@omnitron-dev/prism/hooks tarafından dışa aktarılan 55 React hook'u."
locale: "tr"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "69121b4e447611d9"
---

# Hook kataloğu {#hooks-catalog}

`@omnitron-dev/prism/hooks`, bileşenler tarafından dahili olarak kullanılan ve
kendi kodunuzda da yararlanmanız için sunulan hook'ları içerir. Gereken yerlerde
`useIsomorphicLayoutEffect` aracılığıyla tümü SSR güvenlidir.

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

Geçerli dizi `value` özelliğindedir (`items` değildir). Döndürdüğü değerler:

| Üye | Etki |
| ------ | ------ |
| `value` | Geçerli dizi |
| `setValue(items)` | Tüm diziyi değiştir |
| `push(item)` | Sona ekle |
| `pushMany(items)` | Birden fazla öğe ekle |
| `remove(itemOrPredicate)` | Eşleşen ilk değeri veya koşul (predicate) sonucunu kaldır |
| `removeAt(index)` | Belirtilen dizindeki öğeyi kaldır |
| `removeWhere(pred)` | Koşula uyan tüm öğeleri kaldır |
| `updateAt(index, item)` | Belirtilen dizindeki öğeyi değiştir |
| `updateAtPartial(index, partial)` | Belirtilen dizindeki öğeye kısmi güncelleme birleştir |
| `updateWhere(pred, update)` | Koşula uyan tüm öğeleri güncelle |
| `insertAt(index, item)` | Belirtilen dizine ekle |
| `move(from, to)` | Sırasını değiştir |
| `swap(a, b)` | İki dizindeki öğeyi takas et |
| `clear()` | `[]` olarak sıfırla |
| `reset()` | Başlangıç değerine sıfırla |
| `reverse()` / `sort(cmp?)` | Yerinde yeniden sırala |

Ayrıca veriyi değiştirmeyen yardımcı metotlar (`filter`, `find`, `findIndex`, `includes`) ve
hesaplanan okuma özellikleri (`length`, `isEmpty`, `first`, `last`) sunar.

### `useAsync<T>` {#useasynct}

Yaşam döngüsü açısından güvenli asenkron durum — veri çekme sırasında bileşenin DOM'dan kaldırılması (unmount) durumunu yönetir.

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

`{ data, loading, error, execute, reset, setData, setError }` nesnesini döndürür.
Seçenekler: `{ initialData, immediate, onSuccess, onError }`. Çözümlenmeden önce
unmount gerçekleşirse durum hiçbir zaman güncellenmez (bellek sızıntısı uyarısı oluşmaz).
Veri takibi yapmayan "tetikle ve unut" (fire-and-forget) çeşidi için `useAsyncFn`
(`{ execute, loading, error }`) hook'una bakın.

### `useUpdateEffect` {#useupdateeffect}

İlk render'ı atlayan `useEffect` — "ilk mount sırasında değil, yalnızca
prop değişikliğine tepki ver" senaryoları için kullanışlıdır:

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Reaktif depolama yansımaları. Her ikisi de bir `[value, setValue]` demeti (tuple)
değil, bir nesne döndürür:

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage`, `{ state, setState, remove, hasValue }` döndürür ve
sekme oturumu içindeki sayfa yenilemelerinde veriyi korur. `useCookies(key, initialState,
options)`, `{ state, setState, setField, resetState }` döndürür — bir liste yerine
tek bir çerez (cookie) anahtarını yönetir. Nesne yerine `[value, setValue, removeValue]`
demeti döndüren `useLocalStorage` (`@omnitron-dev/prism/hooks` üzerinden yeniden
dışa aktarılır) ile birlikte kullanılır.

### `useConfigFromQuery` {#useconfigfromquery}

Paylaşılabilir demo/önizleme bağlantıları için **tema yapılandırmasını**
(preset / mode / primary / direction / density / contrast) URL sorgu
parametreleriyle senkronize eder. Genel amaçlı, şema odaklı bir sorgu durumu hook'u değildir.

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

Tarayıcının Geri ve İleri düğmeleri `configFromUrl` değerini günceller. Bir ayar
panelinde yapılan düzenlemeleri yansıtmak için `{ syncToUrl: true, values: currentSettings }` geçin.
Gelen paylaşılmış bağlantı mount sırasında önceliklidir. Yapılan değişiklikler diğer
sorgu parametrelerini, URL parçasını (fragment) ve yönlendiricinin geçmiş durumunu korur.

Tanınan parametreler: `preset`, `mode`, `primary` (hex), `dir`, `density`,
`contrast` (`paramNames` seçeneğiyle yeniden adlandırılabilir). İsteğe bağlı tiplenmiş
sorgu durumları için `URLSearchParams`'ı kendiniz ayrıştırın veya bir yönlendirici yükleyicisi (router loader) kullanın.

## Zamanlayıcılar ve yaşam döngüsü {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` bir `Date` örneği alır (varsayılan
`placeholder: '- -'`), her saniye güncellenir ve iki basamaklı metinler döndürür.
`useCountdownSeconds(n)` ise manuel olarak başlatılan bir geri sayımdır (OTP
yeniden gönderim zamanlayıcıları için idealdir) — siz `start()` çağrısı yapana kadar `n` değerinde bekler.

### `useThrottle<T>` {#usethrottlet}

Hızlı değişen bir değeri `ms` başına en fazla bir güncellemeyle sınırlandırır
(isteğe bağlı 3. argüman `{ leading?: boolean; trailing?: boolean }`; her ikisi de varsayılan olarak `true`):

```tsx
const throttled = useThrottle(scrollY, 100);
```

Debounce'tan farklıdır — throttle başlangıç kenarını (leading edge) yayar,
ardından zaman penceresi başına en fazla bir değer yayar.

### `useOnlineStatus` {#useonlinestatus}

Reaktif `navigator.onLine`. Yalın bir boolean değil, bir nesne döndürür:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

`online` + `offline` olaylarını dinler (`useSyncExternalStore` aracılığıyla
SSR güvenlidir).

## Yerleşim ve boyutlandırma {#layout--sizing}

### `useClientRect` {#useclientrect}

Sınırlayıcı dikdörtgen (bounding rect) + kaydırma boyutları. Ref'i hook'un kendisi sağlar:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Değerler varsayılan olarak `0`'dır (hiçbir zaman null olmaz) ve yeniden boyutlandırma / kaydırma sırasında güncellenir.
Ayrıca isteğe bağlı `(inputRef?, eventType?)` argümanlarını kabul eder ve `scrollWidth`,
`scrollHeight` ile `update` döndürür.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

Tutarlı SSR/hydration anlık görüntüleri için `useSyncExternalStore` ile desteklenir
(varsayılan `initialWidth` `1200`, varsayılan `initialHeight` `800`); gereksiz render yükünü
önlemek için dahili olarak debounce uygulanır (varsayılan `100` ms). İsteğe bağlı
`{ breakpoints?, debounce?, initialWidth?, initialHeight? }` seçeneğini kabul eder ve
MUI uyumlu kırılım noktası (breakpoint) boolean'larını sunar (`isTablet: 600–899px`, `isDesktop: >= 900px`,
`isLargeDesktop: >= 1200px`).

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition`, kaydırma konumu `x` / `y` değerlerinin (`scrollX` / `scrollY` değil)
yanı sıra yön ve kenar bayraklarını döndürür. `useScrollOffsetTop(defaultValue)` ise
`{ offsetTop, elementRef }` döndürür — sabit bir piksel değeri yerine bir öğenin
kaydırma mesafesini (offset) izlemek için `elementRef`'i bağlayın.

### `useBackToTop` {#usebacktotop}

Görünürlük durumunu ve başa kaydırma işleyicisini (`{ isVisible, onBackToTop,
setIsVisible, value, type }`) döndürür. Eşik değeri konumsal bir argümandır — bir `'NN%'`
metni (kaydırma ilerlemesi) veya piksel cinsinden bir sayı (alttan uzaklık); varsayılan
`'90%'` olup isteğe bağlı 2. argüman olarak `debounce` (varsayılan `false`) alır:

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

## Görünürlük ve odak {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

Bu hook, öğeye bağlanacak `ref` geri çağırımını (callback) döndürür (parametre olarak ref almaz):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

`{ ref, entry, isIntersecting, disconnect }` döndürür. Tembel yükleme (lazy-loading)
kalıpları için temel oluşturur.

### `useInfiniteScroll` {#useinfinitescroll}

Bir sayfa getirme fonksiyonu alır (`hasMore`/`onLoadMore` yapılandırması değil) ve
sayfalama durumunu kendisi yönetir:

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

Getirme fonksiyonu `{ items, pageInfo: { hasNextPage, endCursor } }` döndürür;
hook sayfaları `items` içinde düzleştirir (ayrıca `pages`, `error`,
`isLoading`, `isEmpty`, `totalCount`, `refresh`, `reset`, `prependItems`,
`appendItems`, `removeItem` ve `updateItem` değerlerini de döndürür) ve `sentinelRef`
kesiştiğinde otomatik yükleme yapar. Ölçülü kullanın — çoğu uygulama için klasik sayfalama (pagination),
sonsuz kaydırmadan daha kullanıcı dostudur.

### `useFocusTrap` {#usefocustrap}

Hook `{ ref, focusFirst, focusLast }` döndürür — `ref`'i ayrıştırarak (destructure) alın.
Etkinleştirme seçeneği `enabled` şeklindedir (`active` değil):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Tab gezinmesini kapsayıcı içinde hapseder (seçenekler: `enabled`,
`autoFocus`, `restoreFocus`, `focusableSelector`). Modal, drawer ve
dialog bileşenleri bunu dahili olarak kullanır.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Kısayol, bir `'cmd+k'` metni veya dizi değil, bir tanımlayıcı nesne `{ key, ctrl?, shift?, alt?, meta? }`
(çağrı başına bir tane) şeklindedir:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true`, Ctrl veya Cmd tuşlarıyla eşleşir. Odak bir input / textarea / contenteditable
öğesindeyken kısayolu bastırmak için `ignoreInputs: true` ayarlayın
(varsayılan olarak kapalıdır); `enabled` dinleyiciyi tamamen açıp kapatır.

## Etkileşim {#interaction}

### `useDoubleClick` {#usedoubleclick}

Tek tıklamayı çift tıklamadan ayırt eder (tek tıklamaların yalnızca çift tıklama
penceresi geçtikten sonra tetiklenmesi için yerleşik gecikmeye sahiptir). Seçenekler `click`,
`doubleClick` ve `timeout` şeklindedir; hook tek bir tıklama işleyicisi döndürür:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Bir sorguyu mount anında değil, isteğe bağlı olarak tetikler. Bir sorgu fonksiyonu geçin;
çalıştırmak için `query(variables)` çağrısı yapın:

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

İsteğe bağlı `cacheTime` / `staleTime` / `retry` seçenekleriyle birlikte
`{ data, error, isLoading, isSuccess, isError, isCalled,
isFetching, isRefetching, query, refetch, reset, setData }` döndürür.

### `useMutation` (Prism sürümü) {#usemutation-prisms}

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

Prism'in `useMutation` hook'u `{ mutate, mutateAsync, status, isLoading,
isSuccess, isError, isIdle, data, error, reset }` döndürür ve `onMutate`,
`onSuccess`, `onError`, `onSettled`, `retry` ile `retryDelay` seçeneklerini kabul eder — iyimser (optimistic)
güncellemeleri `onMutate` içinde yapın ve `onError` içinde geri alın (ayrı
`optimistic`/`rollback` seçenekleri yoktur).

RPC mutasyonları için `@omnitron-dev/netron-react` içindeki `useMutation` hook'unu
tercih edin — önbellek ile entegre çalışır.
Prism sürümü RPC dışındaki işlemler içindir.

### `usePopoverHover` {#usepopoverhover}

Üzerine gelme (hover) ile yönetilen popover açık durumu. Tetikleyici ref'ini, açma/kapama
işleyicilerini ve çapa (anchor) öğesini döndürür (`triggerProps` / `popoverProps` paketleri yoktur):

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

`{ visible, toggle, show, hide, type }` döndürür (hazır bir düğme değil,
durum ve yardımcılardır). `type` ve `toggle` değerlerini kendi girdi süsleme (adornment) bileşeninize bağlayın:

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

İstemcide `useLayoutEffect`, sunucuda `useEffect` çalıştırır —
SSR uyarılarını önler:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Efektinizin render sonrası senkron çalışması gerektiğinde
ve SSR kullandığınızda bundan yararlanın.

## Bileşenler tarafından dahili olarak kullanılan hook'lar {#hooks-used-internally-by-components}

Bunlar dışa aktarılmıştır ancak genellikle karşılık gelen
bileşen aracılığıyla tüketilir:

| Hook | Bileşen / alan |
| ---- | --------- |
| `useMenu` | `<Menu>` (`@omnitron-dev/prism` paketinden) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — yalnızca açılma ve dizin; yakınlaştırmayı bileşen kendi yönetir |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (`/core` alt yolundan) |
| `useSettingsStore` | ayarlar / tema modu / yoğunluk (`/state` alt yolundan) |
| `useLayoutContext` | yerleşimler (`/layouts` alt yolundan) |

`useCarousel` bu tabloda bilinçli olarak yer almamaktadır. Kendi render ettiğiniz
bir kaydırıcı (slider) için carousel durumunu — dizin, sınırlar, otomatik oynatma —
dışa aktarır ve `<Carousel>` bileşenini **yönetmez**: bu bileşen aynı durumun kendi
kopyasını tutar ve kontrollü prop almaz; dolayısıyla hook ile yaptığınız hiçbir şey
onu hareket ettiremez. İkisinden yalnızca birini kullanın.

Koyu mod `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) üzerinden yönetilir — `useColorMode` diye bir hook yoktur. `<ConfirmDialog>` ve
`<CommandPalette>` yalnızca bileşen olarak sunulur (eşlik eden bir `use*` hook'u yoktur).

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

`@omnitron-dev/prism/hooks` içinden dışa aktarılan diğer hook'lar,
dışa aktarılan her hook'un doğrudan bulunabilmesi için imzalarıyla birlikte aşağıda listelenmiştir.

### Durum {#state}

| Hook | İmza | Ne yapar |
| ---- | ---- | -------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Açık/kapalı durumu için `{ value, onTrue, onFalse, onToggle, setValue }` döndürür |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | Sınıf bileşenlerindeki gibi kısmi güncellemelerle `setState` |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Çoklu seçim durumu — seç, seçimi kaldır, değiştir, tümünü seç |
| `usePrevious` | `<T>(value: T): T \| undefined` | Önceki render'dan gelen değer |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }` döndürür; `state`, `resetTimeout` sonrasında `'idle'` durumuna sıfırlanır |

### Zamanlayıcılar ve yaşam döngüsü {#timers-and-lifecycle}

| Hook | İmza | Ne yapar |
| ---- | ---- | -------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Bir süreden geriye sayım; yukarıdaki `useCountdownDate` / `useCountdownSeconds` hook'larına da bakın |
| `useTimeout` | `(callback: () => void, delay: number)` | Değişen callback'i koruyan, unmount sırasında temizlenen ve `{ reset, clear, isActive }` döndüren `setTimeout` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Reaktif bir değeri debounce eder ve yalnızca `delay` ms sessizlikten sonra yayınlar |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay: 500)` | `{ debouncedCallback, cancel, flush }` döndürür |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | Throttle uygulanmış bir callback fonksiyonu döndürür (`options`: `{ leading?, trailing? }`) |
| `useInterval` | `(callback: () => void, delay: number \| null)` | Değişen callback'i koruyan `setInterval`; koşullu bir hook gerektirmek yerine **`null` ile duraklatılır** |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Olay adına göre tiplenmiş şekilde bir dinleyici ekler ve unmount sırasında kaldırır |
| `useIsClient` | `(): UseIsClientReturn` | SSR ve ilk render sırasında `false`, sonrasında `true` — hidrasyon koruması |
| `useMounted` | `(): { isMounted: () => boolean }` | Asenkron tamamlanmaları korumak için (yalın bir boolean yerine) `{ isMounted }` callback'i döndürür |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | İlk render'ı atlayan `useLayoutEffect` |

### Yerleşim ve boyutlandırma {#layout-and-sizing}

| Hook | İmza | Ne yapar |
| ---- | ---- | -------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Tek bir değer olarak geçerli breakpoint |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Tüm breakpoint'lerin durumu tek seferde — bir bileşen birden fazla breakpoint'e göre dallanıyorsa bunu kullanın |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Aynısı, dallanma için bir boolean kümesi olarak |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | MUI media query hook'u |
| `useResponsiveQuery` | `(query: string): boolean` | `useSyncExternalStore` ile desteklenir (SSR sırasında `false`), MUI tema bağlamı gerektirmeden `window.matchMedia(query)` üzerinden yalın bir `boolean` döndürür |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Body kaydırmasını kilitler — bir modal'ın ihtiyaç duyduğu şey |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` ve düğmenin gösterilip gösterilmeyeceği bilgisi |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Birden fazla görselin boyutlarını tek seferde alır |

### İşaretçi ve klavye {#pointer-and-keyboard}

| Hook | İmza | Ne yapar |
| ---- | ---- | -------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | Döndürülen (veya `providedRef`) öğenin dışına tıklandığında tetiklenir |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Bir bileşen olmadan popover için çapa (anchor) + açık durumu |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` üzerinde Enter |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` üzerinde Escape |

Diğer sayfalarda adı geçen hook'lar — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore` — `/hooks` yerine `/components`,
`/core`, `/layouts` ve `/state` altından dışa aktarıldıkları için
bu listede yer almamaktadır.

## Ayrıca bakınız {#see-also}

- [Bileşen kataloğu](./components.md) — bu hook'larla eşleştirilen
  bileşenler
- [Formlar](./forms.md) — form örüntülerinde kullanılan hook'lar
- [netron-react hook'ları](../netron/react.md) — RPC'ye özgü hook'lar
  (bir Titan arka ucundan veri çekmek için bunları değil, onları kullanın)
