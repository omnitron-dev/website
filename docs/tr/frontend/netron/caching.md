---
sidebar_position: 6
id: "tr/frontend/netron/caching"
slug: "/tr/docs/frontend/netron/caching"
title: "Önbellekleme"
description: "LRU önbelleği, stale-while-revalidate, etiket geçersiz kılma."
locale: "tr"
canonicalId: "frontend/netron/caching"
canonicalSha256: "40adc27c19c96b56"
---

# Önbellekleme {#caching}

netron-browser, HTTP yanıtlarını **akıcı (fluent) HTTP arayüzü**
(`HttpCacheManager`) üzerinden önbelleğe alır; netron-react ise bunun üzerine
React duyarlı aboneliklere sahip bir sorgu önbelleği katmanı ekler.

## İki önbellek katmanı {#two-cache-layers}

| Katman | Ne zaman kullanılır |
| ------ | ------------------- |
| **netron-browser akıcı önbelleği** (`HttpCacheManager`) | Vanilla JS / web worker'lar / React dışı HTTP istemcileri |
| **netron-react QueryCache** | React uygulamaları — `useQuery` tarafından kullanılır |

Her ikisi de aynı TTL / stale-while-revalidate / etiket geçersiz kılma
semantiğini paylaşır. Birini seçin — çift önbellekleme yapmayın.

> Akıcı önbellek, `peer.queryFluentInterface(...)` üzerinden edinilen bir
> serviste çağrı başına isteğe bağlıdır (`.cache(...)`). Temel
> `createClient()` / `HttpClient` yolu önbellekleme **yapmaz**
> (`NetronClientOptions.http` önbellekleme seçeneklerine sahip değildir;
> yalnızca çoklu arka uçlu `HttpBackendOptions` işlevsiz eski
> `caching`/`cacheTTL`/`batching` alanlarını korur).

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
| `staleTime` | `0` | Veri N ms boyunca tazedir; tazeyken mount/subscribe sırasında yeniden getirme yapılmaz |
| `cacheTime` | `5 * 60_000` | Son abone unmount olduktan N ms sonra önbellekten silinir |
| `refetchOnWindowFocus` | `true` | Sekme yeniden odak kazandığında yeniden getirir |
| `refetchOnReconnect` | `true` | WS / ağ yeniden bağlandığında yeniden getirir |
| `refetchInterval` | `false` | Milisaniye cinsinden periyodik yeniden getirme (gözlemciler arasında `(cache, delay, queryKey)` başına tek bir zamanlayıcı paylaşır; devam eden/kuyruktaki/backoff tiklerini ve geçersiz/`> 2_147_483_647` ms değerlerini atlar) |
| `refetchIntervalInBackground` | `false` | Sekme gizliyken (`document.hidden`) aralıklı yoklamaya devam eder |
| `enabled` | `true` | `false` olduğunda sorguyu atlar |
| `placeholderData` | — | İlk getirmeden önceki başlangıç değeri |
| `select` | — | Abonelik başına `data` verisini dönüştürür |

### Önbellek anahtarı {#cache-key}

`[service, method, args]` dizisinden üretilir:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Argümanlar deep-equal ile karşılaştırılır — `{a:1, b:2}` ve `{b:2, a:1}`
eşleşir. Düşük seviyeli anahtar eşleştirme ve toplu işleme yardımcıları
(`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`,
`deepEqual`, `calculateRetryDelay`, `createAbortSignal`) doğrudan
`@omnitron-dev/netron-react/cache` üzerinden de içe aktarılabilir.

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
      <Button onClick={() => client.setQueryData(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

TanStack tarzı filtre yöntemleri **client** üzerinde; düşük seviyeli
okuma/yazma yöntemleri ise **QueryCache** (`client.getQueryCache()`) üzerinde
yer alır:

| Yöntem | Bulunduğu yer | Etkisi |
| ------ | ------------- | ------ |
| `getQueryCache().get(key)` | önbellek | Abone olmadan önbelleğe alınmış veriyi okur |
| `getQueryCache().set(key, data)` | önbellek | Doğrudan önbelleğe yazar ve o anahtar için devam eden okumaları geçersiz kılar (supersede) |
| `getQueryCache().setError(key, error)` | önbellek | Sorgu kaydına açık bir hata durumu kaydeder |
| `getQueryCache().getReadStats()` | önbellek | Toplam okuma kabul sayaçlarını döndürür (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — anahtar, kullanıcı veya yük içermez |
| `invalidateQueries(filters)` | istemci | Eşleşen normal ve sonsuz sorguları önbellekteki değerleri görünür tutarak bayat (stale) olarak işaretler; aktif aboneler yeniden getirir (sonsuz sorgular tutulan sayfaları sırayla yeniler ve birlikte işler) |
| `removeQueries(filters)` | istemci | Önbellekten siler |
| `cancelQueries(filters)` | istemci | Filtreyle eşleşen devam eden sorguları iptal eder |
| `prefetchQuery(key, (signal) => ..., opts?)` | istemci | Render etmeden önbelleği ısıtır; kuyruk doluyken bile halihazırda bekleyen bir okumaya katılır, aksi halde doygunluk durumunda önbellek durumu ayırmadan atlar |
| `resetQueryScope()` | istemci | Sorgu kapsam revizyonunu (`getQueryScopeRevision()`) artırır, sorgu + mutasyon önbelleklerini temizler ve sağlayıcıları bilgilendirir |
| `clear()` | istemci | Her şeyi siler |

Doğrudan yazmalar (`set`) ve geçersiz kılma işlemleri, devam eden okumaları
hükümsüz kılar ve iptal sinyali gönderir; böylece daha önceki bir istekten geç
gelen bir yanıt daha yeni durumu ezemez. Her sorgu anlık görüntüsü `QueryRead`
bilgisini (`lastReadRevision: number` ve `isReadConfirmed: boolean`) izler:
`lastReadRevision` gözlemciler arasında kabul edilen her önbellek okuması için
bir kez tekdüze olarak ilerlerken; yerel yazmalar (`set`/`update`), `invalidate`,
`setError`, yeniden deneme backoff'u (`onBackoff`) ve SSR hidrasyonu,
`lastReadRevision` değerini geri almadan `isReadConfirmed` değerini `false`
olarak temizler. Tutulan veri ve kaydedilmiş bir hata ile yeniden mount etme
durumunda, başarısız arka plan okumasını gizlemek yerine `'error'` durumunu
yüzeye çıkarır. Normal sorgular ve sonsuz sorgular ayrı önbellek kayıtları
saklarken, istemci filtre yöntemleri (`invalidateQueries`, `removeQueries`,
`cancelQueries`) her ikisini de aynı `QueryFilters` ile eşleştirir.

### Hesap ve izin sınırları {#account-and-permission-boundaries}

Aktarım katmanı herhangi bir belirteç (token) yenilemesini tamamladıktan sonra,
nihai bir `401` veya `403` yanıtı o tam sorgu anahtarı için hem normal hem de
sonsuz kayıtları (tutulan sayfalar ve imleçler dahil) temizler ve
`keepPreviousData` aracılığıyla gösterilen tüm kopyaları düşürür. Geçici bir
kesinti son başarılı yanıtı görünür bırakabilirken, erişim bir kez
reddedildikten sonra sonraki bir kesinti sonucu boş tutar.

Sunucu bir sonraki okumadan önce erişimin iptal edildiğine dair bir olay
ittiğinde, etkilenen anahtarı hemen işaretleyin:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError`, o anahtar için bekleyen okumaları iptal eder; böylece geç gelen bir
yanıt anahtarı yeniden dolduramaz ve ret durumu önbellekte tutulduğu sürece
gözlemciler sonraki başarılı bir okumaya veya açık bir yazmaya kadar
`initialData` ve `placeholderData` değerlerini yok sayar.

Omnitron 0.4.42 sürümünden itibaren `NetronReactClient`, yapılandırılmış
`AuthenticationClient` örneğini `watchAuthScope` üzerinden otomatik olarak
izler (istemcinin bellekte tutulmaması için `WeakRef` kullanır) ve kimliği
doğrulanmış kapsam (kullanıcı kimliği, oturum kimliği, roller, izinler,
kapsamlar, belirteç türü/düzenleyicisi/hedef kitlesi, opak belirteçler veya boş
olmayan bağlam üst verileri) her değiştiğinde sorgu ve mutasyon önbelleklerini
sıfırlar. Aynı doğrulanmış kapsamı koruyan sıradan belirteç yenilemeleri
önbelleği bozulmadan korur.

Uygulamanız kimlik doğrulama belirtecinin dışındaki bir yetkilendirme sınırını
değiştirdiğinde (örneğin aktif çalışma alanı, kiracı veya organizasyon),
aktarım bağlantılarını düşürmeden önbellek kapsamını açıkça sıfırlayın:

- Tek arka uçlu bir `NetronReactClient` üzerinde `client.resetQueryScope()`
  çağrısı yapın (`<NetronProvider>`, bağlam alt ağacını `getQueryScopeRevision()`
  ile anahtarlar; böylece aktarım sahipliği anahtarlı sınırın dışında kalırken
  gözlemciler temiz bir şekilde yeniden mount edilir).
- `<MultiBackendProvider cacheScope={scopeRevision}>` bileşenine opak bir
  `cacheScope` prop'u (bir kiracı/organizasyon/izin revizyonu, asla bir belirteç
  değil) geçin.
- Yetkilendirme sınırlarını geçerken aktif çalışma alanını veya kiracıyı sorgu
  anahtarına dahil edin ve `keepPreviousData` seçeneğini devre dışı bırakın.
- `pagehide`, gizli sekme veya pencere odak kaybında senkron olarak geri
  çekilmesi gereken görünümler için
  [`useSensitiveQuery`](./react.md#usesensitivequery) kullanın. Hassas
  varyantlar sıradan `useQuery` kayıtlarından izole edilmiş özel önbellek ad
  alanlarında yaşar (ve `dehydrate()` dışındadır), son gözlemci unmount
  olduğunda hemen süresi dolar ve genel `remove(queryKey)`,
  `invalidate(queryKey)`, `cancelAll` ve 401/403 erişim retleri tarafından
  yine de iptal edilir.

### Sınırlı paylaşılan okumalar ve iptal {#bounded-shared-reads-and-cancellation}

Her `QueryCache`, sorgu anahtarı birleştirmeden sonra ve RPC dağıtımından önce
önbellek başına bir `QueryScheduler` uygular. Sınırları `NetronReactClient`
üzerindeki `QueryLimits` (`cache: { maxConcurrent, maxQueued }`) veya
`<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` aracılığıyla
yapılandırın:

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

Geçersiz sınırlar `RangeError` fırlatır. FIFO kuyruğunun ötesindeki farklı
okumalar `QueryCapacityError` (`retryable === false`) ile reddedilirken,
yeniden denemeler aynı kabul yuvasını tutar. `QueryCache` ayrıca aktif etkin
okuyucuları pasif dinleyicilerden ayrı izler: son etkin gözlemci unmount
olduğunda veya devre dışı bırakıldığında, tutulmayan bir arka plan okuması bir
mikro görevden (microtask) sonra iptal edilir (React StrictMode ve kardeş
yeniden abonelikleri korunur). Açık `refetch()`, `prefetchQuery()` ve
`suspense: true` getirmeleri unmount boyunca tutulmaya devam eder.

Önbelleğe alınmış bir değeri doğrudan okumak veya işlevsel olarak yamalamak
için `client.getQueryData(queryKey)` ve `client.setQueryData(queryKey, updater)`
kullanın (bu yöntem aktif gözlemcilere `'queryUpdated'` olayı yayar):

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### Filtre kalıpları {#filter-patterns}

İstemcinin filtre yöntemleri bir `QueryFilters` nesnesi alır —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
`queryKey` varsayılan olarak önek (prefix) eşleşmesi yapar; tam eşleşme için
`exact: true` ekleyin.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

İşlevsel `predicate` biçimi, yaşa, duruma veya herhangi bir özel koşula göre
geçersiz kılma yapmanıza olanak tanır.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Bileşen mount edildiğindeki akış:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

Sonuçta `isStale` dışa aktarılır — bileşenler stale-while-revalidate çalışırken
hafif bir "yenileniyor" göstergesi gösterebilir.

## İyimser güncellemeler {#optimistic-updates}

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

Desen:
1. Devam eden getirmelerle yarış durumunu önlemek için **iptal edin (Cancel)**.
2. Geri alma için **anlık görüntü (Snapshot)** alın.
3. Anında arayüz geri bildirimi için **iyimser yazma (Optimistic write)** yapın.
4. **Hata durumunda geri alın (Rollback)** — anlık görüntüyü geri yükleyin.
5. Sunucu gerçeğiyle yeniden senkronize olmak için **tamamlandığında geçersiz kılın (Invalidate on settled)**.

## Etiket tabanlı geçersiz kılma {#tag-based-invalidation}

React dışı HTTP istemcileri için eşe (peer) bir `HttpCacheManager` bağlayın ve
çağrıları akıcı `.cache({ tags })` aracılığıyla etiketleyin:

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

- `user:<id>` — bir kullanıcının sorgularını geçersiz kılar
- `tenant:<id>` — bir kiracının sorgularını geçersiz kılar
- `entity:<type>` — bir koleksiyonu geçersiz kılar
- `feature:<flag>` — bir bayrak değiştiğinde geçersiz kılar

Tek bir önbellek kaydı birden fazla etiket taşıyabilir; bunlardan herhangi
birini geçersiz kılmak kaydı siler ve eşleşen devam eden bekleyen okumaları
ayırır. `cache.invalidate()` ayrıca kalıp tabanlı geçersiz kılma için bir
anahtar `RegExp` ifadesi veya `'prefix*'` dizesi de kabul eder.

`HttpCacheManager` ayrıca `clear()` çağrısında döndürülen bir `scope` nesnesi
(devam eden doldurmaları iptal eder ve tekilleştirme kapsamını sıfırlar),
eşleşen önbellek politikasını ve sıralanmış etiketleri paylaşan eşzamanlı
iskaları birleştirmek için `getShared(key, fetcher, options, onEntry?, signal?)`
yöntemini ve birleşik `maxEntries` + `maxSizeBytes` yazma sırası tahliyesini
dışa aktarır (aşırı büyük kayıtlar depolamayı atlar ve ilgisiz kayıtları
tahliye etmeden o anahtardaki daha eski değeri temizler). `QueryBuilder` içinde
`.dedupe(intentId)` devam eden tekilleştirmeyi
`(transport, cacheManager.scope, service, method, intent, optimistic)` ile
kapsamlandırır (iyimser bir yazma yalnızca açık bir `.dedupe(intentId)` ile
tekilleştirilir), `.optimistic()` ve `.background()` birleştirilemez ve
`.invalidateOn(tags)` kaynak `cacheManager.scope` içinde başarı durumunda
etiketleri bir kez geçersiz kılar.

## Önden getirme (Prefetching) {#prefetching}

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

Kullanıcı bir bağlantının üzerine geldiğinde hedefin verilerini önden getirin,
böylece hedef anında render edilir. `fetcher` bir `AbortSignal` alır;
`prefetchQuery` okuma kuyruğu dolu olsa bile aynı anahtar için halihazırda
bekleyen bir okumaya katılır ve kapasite dolduğunda önbellek durumu ayırmadan
atlar (`getReadStats().rejected` sayacını artırarak).

## Önbellek istatistikleri {#cache-stats}

Akıcı `HttpCacheManager`, isabet/ıska (hit/miss) istatistiklerini dışa aktarır:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Geliştirici araçlarında veya bir metrik panosunda görüntüleyin.

## React Query uyumluluğu {#react-query-parity}

netron-react'in QueryCache API'si üst düzeyde kasıtlı olarak TanStack Query ile
uyumludur — React Query kullandıysanız zihinsel model doğrudan taşınır. Farklar:

- Önbellek anahtarı serbest biçimli değil, `[service, method, args]` şeklindedir.
- Ham fetch ile değil, netron-browser ile desteklenir.
- `useService` / `useQuery` hook'ları aracılığıyla abone olunur; aynı yapıdadır.

## En iyi uygulamalar {#best-practices}

- Çoğu okuma sorgusu için **`staleTime` ≥ 30 sn** kullanın — gereksiz yeniden
  getirmelerden tasarruf sağlar.
- Panolar ve yönetim yüzeyleri için **`refetchOnWindowFocus: true`** kullanın —
  sekmeye geri dönüldüğünde veriyi taze tutar.
- Hızlı geri bildirim sağlayan mutasyonlar için **iyimser güncellemeler**
  kullanın — ancak sunucu gerçeğiyle yakınsamak için tamamlandığında her zaman
  geçersiz kılın.
- Mutasyonlardan sonra **en geniş anlamlı anahtara göre geçersiz kılın** — bir
  kullanıcı oluşturduktan sonra `['users']` anahtarını geçersiz kılmak `list` +
  `count` + `getUser` çağrılarını yakalar.
- **React dışı istemciler için etiketler kullanın** — anahtar kalıplarına göre
  akıl yürütmesi daha kolaydır.
- **Mutasyon çağrılarını önbelleğe almayın.** `delete` / `update` çağrıları
  asla önbellekten okumamalıdır.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Her yerde `staleTime: 0` kullanmak.** Önbelleklemenin amacını ortadan kaldırır; her mount işleminde veriyi yeniden çeker.
- **`cacheTime: Infinity`.** Önbellek sınırsız büyür; sayfa yenilendikten sonraki ilk çağrı zaten soğuk başlar.
- **Birden fazla bileşenden önbelleğe manuel yazma yapmak.** Bunun yerine geçersiz kılma (invalidation) kullanın; manuel yazımlar zamanla tutarsızlaşır.
- **Sayfalandırılmış listeleri sayfa bilgisi içeren anahtarlar olmadan önbelleklemek.** `[users, list, {page: 1}]` ve `[users, list, {page: 2}]` ayrı anahtarlar olmalıdır.
- **Her tuş vuruşundan sonra geçersiz kılma yapmak.** Debounce uygulayın veya işlemi `onBlur` olayına taşıyın.

## Ayrıca bakın {#see-also}

- [Tarayıcı istemcisi](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — akıcı `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Çoklu backend](./multi-backend.md) — backend'ler arasında paylaşılan önbellek
