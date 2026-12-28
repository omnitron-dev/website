---
sidebar_position: 6
id: "tr/frontend/netron/caching"
slug: "/tr/docs/frontend/netron/caching"
title: "Önbellekleme"
description: "LRU önbellek, bayatken yeniden doğrulama (stale-while-revalidate), etiket tabanlı geçersiz kılma."
locale: "tr"
canonicalId: "frontend/netron/caching"
canonicalSha256: "301ea4e9f384857b"
---

# Önbellekleme {#caching}

netron-browser, HTTP yanıtlarını **akıcı HTTP arayüzü** (`HttpCacheManager`) üzerinden önbelleğe alır; netron-react ise bunun üzerine React uyumlu aboneliklerle bir sorgu önbelleği katmanı ekler.

## İki önbellek katmanı {#two-cache-layers}

| Katman | Ne zaman kullanılır |
| ------ | ------------------- |
| **netron-browser akıcı önbellek** (`HttpCacheManager`) | Vanilla JS / web worker'lar / React dışı HTTP istemcileri |
| **netron-react QueryCache** | React uygulamaları — `useQuery` tarafından kullanılır |

Her ikisi de aynı TTL / bayatken yeniden doğrulama (stale-while-revalidate) / etiket geçersiz kılma semantiğini paylaşır. Birini seçin — çift önbellekleme yapmayın.

> Akıcı önbellek, `peer.queryFluentInterface(...)` aracılığıyla alınan bir servis üzerinde çağrı bazında isteğe bağlıdır (`.cache(...)`). Temel `createClient()` / `HttpClient` yolu önbellekleme **yapmaz** — `http.caching` / `http.cacheTTL` seçenekleri şu anda işlevsizdir.

## netron-react QueryCache {#netron-react-querycache}

Her `useQuery` / `useService(...).x.useQuery` tarafından otomatik olarak kullanılır:

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| Seçenek | Varsayılan | Anlamı |
| ------- | ---------- | ------ |
| `staleTime` | `0` | Veri N ms boyunca taze kalır; tazeyken abonelikte yeniden getirme (refetch) yapılmaz |
| `cacheTime` | `5 * 60_000` | Son abone ayrıldıktan (unmount) N ms sonra önbellekten düşürülür |
| `refetchOnMount` | `true` | Bu anahtara abone olan bir bileşen bağlandığında (mount) yeniden getir |
| `refetchOnWindowFocus` | `true` | Sekme yeniden odaklandığında yeniden getir |
| `refetchOnReconnect` | `true` | WS / ağ yeniden bağlandığında yeniden getir |
| `refetchInterval` | `false` | ms cinsinden periyodik yeniden getirme (işlemdeki anahtarları ve geçersiz/`> 2_147_483_647` ms değerlerini atlar) |
| `refetchIntervalInBackground` | `false` | Sekme gizliyken (`document.hidden`) aralıklı yoklamaya devam et |
| `enabled` | `true` | `false` olduğunda sorguyu atla |
| `placeholderData` | — | İlk getirme öncesindeki başlangıç değeri |
| `select` | — | Abonelik başına `data` değerini dönüştür |

### Önbellek anahtarı {#cache-key}

`[service, method, args]` öğelerinden oluşturulur:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Argümanlar derin eşitlik (deep-equal) ile karşılaştırılır — `{a:1, b:2}` ve `{b:2, a:1}` eşleşir. Düşük seviyeli anahtar eşleştirme ve toplu güncelleme yardımcıları (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`) doğrudan `@omnitron-dev/netron-react/cache` üzerinden de içe aktarılabilir.

### Programatik önbellek erişimi {#programmatic-cache-access}

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  const cache  = client.getQueryCache();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh all users queries
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users', 'getUser', 'u_42'] })}>
        Drop one specific
      </Button>
      <Button onClick={() => cache.set(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

TanStack tarzı filtre yöntemleri **istemci (client)** üzerinde; düşük seviyeli okuma/yazma yöntemleri ise **QueryCache** (`client.getQueryCache()`) üzerinde yer alır:

| Yöntem | Bulunduğu yer | Etkisi |
| ------ | ------------- | ------ |
| `getQueryCache().get(key)` | önbellek | Abone olmadan önbellekteki veriyi oku |
| `getQueryCache().set(key, data)` | önbellek | Doğrudan önbelleğe yaz ve bu anahtar için işlemdeki okumaları geçersiz kıl |
| `getQueryCache().setError(key, error)` | önbellek | Sorgu girdisi üzerinde açık bir hata durumu kaydet |
| `getQueryCache().getReadStats()` | önbellek | Toplu okuma kabul sayaçları (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — anahtar, kullanıcı veya yük (payload) içermez |
| `invalidateQueries(filters)` | istemci | Önbellekteki değerleri görünür tutarak eşleşen normal ve sonsuz (infinite) sorguları bayat olarak işaretle; aktif aboneler yeniden getirir (sonsuz sorgular tutulan sayfaları sırayla yeniler ve birlikte işler) |
| `removeQueries(filters)` | istemci | Önbellekten kaldır |
| `cancelQueries(filters)` | istemci | Filtreyle eşleşen işlemdeki sorguları iptal et |
| `prefetchQuery(key, (signal) => ..., opts?)` | istemci | Render etmeden önbelleği ısıt; kuyruk dolu olsa bile halihazırda bekleyen bir okumaya katılır, aksi takdirde kapasite dolduğunda önbellek durumu ayırmadan atlar |
| `resetQueryScope()` | istemci | Sorgu kapsamı revizyonunu (`getQueryScopeRevision()`) artır, sorgu + mutasyon önbelleklerini temizle ve sağlayıcıları (provider) bilgilendir |
| `clear()` | istemci | Her şeyi temizle |

Doğrudan yazma (`set`) ve geçersiz kılma işlemleri, işlemdeki okumaların yerine geçer ve iptal sinyali gönderir; böylece önceki bir istekten geç gelen bir yanıt daha yeni durumun üzerine yazamaz. Normal sorgular ve sonsuz sorgular ayrı önbellek girdileri saklarken, istemci filtre yöntemleri (`invalidateQueries`, `removeQueries`, `cancelQueries`) her ikisini de aynı `QueryFilters` ile eşleştirir.

### Hesap ve izin sınırları {#account-and-permission-boundaries}

Aktarım katmanı (transport) herhangi bir belirteç yenilemesini tamamladıktan sonra gelen nihai bir `401` veya `403` yanıtı, o tam sorgu anahtarı için hem normal hem de sonsuz girdileri (tutulan sayfalar ve imleçler dahil) temizler ve `keepPreviousData` ile gösterilen herhangi bir kopyayı kaldırır. Geçici bir kesinti son başarılı yanıtı görünür bırakabilirken, erişim reddedildikten sonra meydana gelen bir kesinti sonucu boş tutar.

Sunucu bir sonraki okumadan önce erişim iptali olayı gönderdiğinde, etkilenen anahtarı hemen işaretleyin:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError`, o anahtar için bekleyen okumaları iptal eder; böylece geç gelen bir yanıt anahtarı yeniden dolduramaz ve gözlemciler, sonraki başarılı bir okumaya veya açık bir yazma işlemine kadar ret önbellekte tutulurken `initialData` ve `placeholderData` değerlerini yok sayar.

Omnitron 0.4.42'den itibaren `NetronReactClient`, yapılandırılmış `AuthenticationClient` örneğini `watchAuthScope` üzerinden otomatik olarak izler (istemcinin bellekte tutulmaması için `WeakRef` kullanarak) ve kimliği doğrulanmış kapsam (kullanıcı kimliği, oturum kimliği, roller, izinler, kapsamlar, belirteç türü/veren/hedef kitle, opak belirteçler veya boş olmayan bağlam meta verileri) her değiştiğinde sorgu ve mutasyon önbelleklerini sıfırlar. Aynı doğrulanmış kapsamı koruyan olağan belirteç yenilemeleri önbelleği bozulmadan korur.

Uygulamanız kimlik doğrulama belirtecinin dışında bir yetkilendirme sınırını değiştirdiğinde (örneğin aktif bir çalışma alanı, kiracı veya organizasyon), aktarım bağlantılarını koparmadan önbellek kapsamını açıkça sıfırlayın:

- Tek arka uçlu (single-backend) bir `NetronReactClient` üzerinde `client.resetQueryScope()` çağırın (`<NetronProvider>`, bağlam alt ağacını `getQueryScopeRevision()` ile anahtarlar; böylece aktarım sahipliği anahtarlı sınırın dışında kalırken gözlemciler temiz bir şekilde yeniden bağlanır).
- `<MultiBackendProvider cacheScope={scopeRevision}>` bileşenine opak bir `cacheScope` prop'u (bir kiracı/organizasyon/izin revizyonu; asla bir belirteç değil) geçirin.
- Yetkilendirme sınırlarını aşarken sorgu anahtarına aktif çalışma alanını veya kiracıyı dahil edin ve `keepPreviousData` seçeneğini devre dışı bırakın.

### Sınırlandırılmış paylaşımlı okumalar ve iptal {#bounded-shared-reads-and-cancellation}

Her `QueryCache`, sorgu anahtarı birleştirmeden (coalescing) sonra ve RPC gönderiminden önce önbellek başına bir `QueryScheduler` uygular. Sınırları `NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) veya `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` üzerinden yapılandırın:

```typescript
import {
  NetronReactClient,
  QueryCapacityError,
  type QueryLimits,
} from '@omnitron-dev/netron-react';

const limits: QueryLimits = {
  maxConcurrent: 16, // default 16 (safe integer >= 1)
  maxQueued: 256,    // default 256 (safe integer >= 0; 0 rejects immediately when busy)
};

const client = new NetronReactClient({
  url: 'https://api.example.com',
  transport: 'http',
  cache: limits,
});

try {
  // Inspect aggregate admission counters without exposing keys or user data:
  const stats = client.getQueryCache().getReadStats();
  console.log(stats.active, stats.queued, stats.joined, stats.rejected);
} catch (error) {
  if (error instanceof QueryCapacityError) {
    // `retryable === false` — distinct reads exceeded maxConcurrent + maxQueued
  }
}
```

Geçersiz sınırlar `RangeError` fırlatır. FIFO kuyruğunun ötesindeki ayrı okumalar `QueryCapacityError` (`retryable === false`) ile reddedilirken, yeniden denemeler aynı kabul yuvasını korur. `QueryCache` ayrıca aktif etkin okuyucuları pasif dinleyicilerden ayrı olarak takip eder: son etkin gözlemci ayrıldığında (unmount) veya devre dışı kaldığında, tutulmayan bir arka plan okuması bir mikro görev (microtask) sonrasında iptal edilir (React StrictMode ve kardeş yeniden abonelikleri koruyarak). Açık `refetch()`, `prefetchQuery()` ve `suspense: true` getirmeleri ayrılma (unmount) boyunca tutulmaya devam eder.

Önbellekteki bir değeri işlevsel olarak yamamak için okuyup yazın (read-then-set):

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Filtre kalıpları {#filter-patterns}

İstemcinin filtre yöntemleri bir `QueryFilters` nesnesi alır — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. `queryKey` varsayılan olarak önek (prefix) eşleştirmesi yapar; tam eşleşme için `exact: true` ekleyin.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

İşlevsel `predicate` biçimi; yaşa, duruma veya herhangi bir özel koşula göre geçersiz kılmanıza olanak tanır.

## Bayatken yeniden doğrulama (Stale-while-revalidate) {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Bileşen bağlandığındaki (mount) akış:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` sonuç içinde dışa aktarılır — bileşenler, bayatken yeniden doğrulama çalışırken zarif bir "yenileniyor" göstergesi gösterebilir.

## İyimser güncellemeler (Optimistic updates) {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get(['users', 'getUser', userId]);

    // 3. Optimistically update
    cache.set(['users', 'getUser', userId], {
      ...previous,
      ...newProfile,
    });

    // 4. Return context for rollback
    return { previous };
  },
  onError: (err, _newProfile, context) => {
    // Rollback to snapshot
    if (context?.previous) {
      cache.set(['users', 'getUser', userId], context.previous);
    }
  },
  onSettled: () => {
    // Always re-fetch authoritative state
    client.invalidateQueries({ queryKey: ['users', 'getUser', userId] });
  },
});
```

Kalıp:
1. İşlemdeki getirmelerle yarış durumunu önlemek için **iptal edin (Cancel)**.
2. Geri alma için **anlık görüntü alın (Snapshot)**.
3. Anında arayüz geri bildirimi için **iyimser yazma (Optimistic write)** yapın.
4. **Hata durumunda geri alın (Rollback on error)** — anlık görüntüyü geri yükleyin.
5. **Tamamlandığında geçersiz kılın (Invalidate on settled)** — sunucu gerçekliğiyle yeniden senkronize edin.

## Etiket tabanlı geçersiz kılma {#tag-based-invalidation}

React dışı HTTP istemcileri için peer'a bir `HttpCacheManager` bağlayın ve çağrıları akıcı `.cache({ tags })` üzerinden etiketleyin:

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Tag a cached call with arbitrary labels:
await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .api.getUser('u_42');

// Later, when user u_42 changes — invalidate by tag.
// (The array form of invalidate() matches tags; a bare string
// matches cache keys, so pass tags as an array.)
cache.invalidate(['user:u_42']);

// Or all pro-tier cached data:
cache.invalidate(['tier:pro']);
```

Etiketler isteğe bağlı dizelerdir — tipik kalıplar:

- `user:<id>` — tek bir kullanıcının sorgularını geçersiz kıl
- `tenant:<id>` — tek bir kiracının sorgularını geçersiz kıl
- `entity:<type>` — tek bir koleksiyonu geçersiz kıl
- `feature:<flag>` — bir özellik bayrağı değiştiğinde geçersiz kıl

Tek bir önbellek girdisi birden fazla etiket taşıyabilir; herhangi birinin geçersiz kılınması girdiyi düşürür. `cache.invalidate()`, kalıp tabanlı geçersiz kılma için bir anahtar `RegExp` ifadesi veya `'prefix*'` dizesi de kabul eder.

## Önceden getirme (Prefetching) {#prefetching}

```tsx
import { useNetronClient, useService } from '@omnitron-dev/netron-react';

function ProjectLink({ id }: { id: string }) {
  const client   = useNetronClient();
  const projects = useService<ProjectService>('projects');
  return (
    <Link
      to={`/projects/${id}`}
      onMouseEnter={() => {
        client.prefetchQuery(
          ['projects', 'getProject', id],
          (signal) => client.invoke('projects', 'getProject', [id], { signal }),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Kullanıcı bir bağlantının üzerine geldiğinde hedefin verisini önceden getirin; böylece gidilen sayfa anında render edilir. `fetcher` bir `AbortSignal` alır; `prefetchQuery`, okuma kuyruğu dolu olsa bile aynı anahtar için halihazırda bekleyen bir okumaya katılır ve kapasite dolduğunda önbellek durumu ayırmadan atlar (`getReadStats().rejected` değerini artırarak).

## Önbellek istatistikleri {#cache-stats}

Akıcı `HttpCacheManager` isabet/ıskalama (hit/miss) istatistiklerini dışa aktarır:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Geliştirici araçlarında (devtools) veya bir metrik panosunda sergileyin.

## React Query uyumluluğu {#react-query-parity}

netron-react'ın QueryCache API'si yüksek seviyede kasıtlı olarak TanStack Query ile uyumludur — React Query kullandıysanız zihinsel model doğrudan taşınır. Farklılıklar:

- Önbellek anahtarı serbest biçimli değil `[service, method, args]` şeklindedir.
- Ham `fetch` yerine netron-browser ile desteklenir.
- `useService` / `useQuery` hook'ları üzerinden abone olunur; aynı yapıdadır.

## En iyi pratikler {#best-practices}

- Çoğu okuma sorgusu için **`staleTime` ≥ 30 s** — gereksiz yeniden getirmeleri önler.
- Panolar ve yönetici yüzeyleri için **`refetchOnWindowFocus: true`** — sekmeye geri dönüldüğünde verileri güncel tutar.
- Hızlı geri bildirim veren mutasyonlar için **iyimser güncellemeler** — ancak sunucu gerçekliğiyle birleşmek için tamamlandığında her zaman geçersiz kılın.
- Mutasyonlardan sonra **mümkün olan en geniş anlamlı anahtarla geçersiz kılın** — bir kullanıcı oluşturduktan sonra `['users']` anahtarını geçersiz kılmak `list` + `count` + `getUser` çağrılarını kapsar.
- **React dışı istemciler için etiketleri kullanın** — anahtar kalıplarına göre akıl yürütmesi daha kolaydır.
- **Mutasyon çağrılarını önbelleğe almayın.** `delete` / `update` asla önbellekten okumamalıdır.

## Kaçınılması gereken pratikler {#anti-patterns}

- **Her yerde `staleTime: 0`.** Önbelleklemenin amacını boşa çıkarır; her bağlanmada (mount) yeniden getirir.
- **`cacheTime: Infinity`.** Önbellek sınırsız büyür; sayfa yenilendikten sonraki ilk çağrı zaten soğuktur.
- **Birden fazla bileşenden manuel önbellek yazmaları.** Geçersiz kılmayı kullanın; manuel yazmalar zamanla tutarsızlaşır.
- **Sayfaya duyarlı anahtarlar olmadan sayfalanmış listeleri önbelleğe alma.** `[users, list, {page: 1}]` ve `[users, list, {page: 2}]` ayrı anahtarlar olmalıdır.
- **Her tuş vuruşundan sonra geçersiz kılma.** Debounce uygulayın veya `onBlur` olayına taşıyın.

## Ayrıca bakınız {#see-also}

- [Tarayıcı istemcisi](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — akıcı `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Çoklu arka uç](./multi-backend.md) — arka uçlar arasında paylaşılan önbellek
