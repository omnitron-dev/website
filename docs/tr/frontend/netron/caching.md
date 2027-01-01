---
sidebar_position: 6
id: "tr/frontend/netron/caching"
slug: "/tr/docs/frontend/netron/caching"
title: "Önbellekleme"
description: "LRU önbelleği, stale-while-revalidate ve etiket geçersiz kılma."
locale: "tr"
canonicalId: "frontend/netron/caching"
canonicalSha256: "120690cbb5026590"
---

# Önbellekleme {#caching}

netron-browser, HTTP yanıtlarını **akıcı HTTP arayüzü** (`HttpCacheManager`)
üzerinden önbelleğe alır; netron-react ise bunun üzerine React uyumlu
aboneliklerle bir sorgu önbelleği katmanı ekler.

## İki önbellek katmanı {#two-cache-layers}

| Katman | Ne zaman kullanılmalı |
| ------ | --------------------- |
| **netron-browser akıcı önbelleği** (`HttpCacheManager`) | Vanilla JS / web worker'lar / React olmayan HTTP istemcileri |
| **netron-react QueryCache** | React uygulamaları — `useQuery` tarafından kullanılır |

Her ikisi de aynı TTL / stale-while-revalidate / etiket geçersiz
kılma semantiğini paylaşır. Birini seçin — çift önbellekleme yapmayın.

> Akıcı önbellek, `peer.queryFluentInterface(...)` ile alınan bir
> servis üzerinde çağrı bazında isteğe bağlıdır (`.cache(...)`).
> Temel `createClient()` / `HttpClient` yolu önbellekleme **yapmaz** —
> `http.caching` / `http.cacheTTL` seçenekleri şu anda etkisizdir.

## netron-react QueryCache {#netron-react-querycache}

Her `useQuery` / `useService(...).x.useQuery` çağrısı tarafından otomatik olarak kullanılır:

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
| `staleTime` | `0` | Verinin N ms boyunca taze kalma süresi; taze olduğu sürece abonelikte yeniden getirme yapılmaz |
| `cacheTime` | `5 * 60_000` | Son abone ayrıldıktan (unmount) N ms sonra önbellekten düşürülür |
| `refetchOnMount` | `true` | Bu anahtara abone olan bir bileşen bağlandığında (mount) yeniden getir |
| `refetchOnWindowFocus` | `true` | Sekme yeniden odak kazandığında yeniden getir |
| `refetchOnReconnect` | `true` | WS / ağ yeniden bağlandığında yeniden getir |
| `refetchInterval` | `false` | Milisaniye cinsinden periyodik yeniden getirme (gözlemciler arasında `(cache, delay, queryKey)` başına tek bir zamanlayıcı paylaşır; devam eden/kuyruktaki/geri çekilme (backoff) tetiklemelerini ve geçersiz/`> 2_147_483_647` ms değerlerini atlar) |
| `refetchIntervalInBackground` | `false` | Sekme gizliyken (`document.hidden`) aralıklı yoklamaya devam et |
| `enabled` | `true` | `false` olduğunda sorguyu atla |
| `placeholderData` | — | İlk getirme öncesindeki başlangıç değeri |
| `select` | — | Abonelik başına `data` değerini dönüştür |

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

Argümanlar derin eşitlikle (deep-equal) karşılaştırılır — `{a:1, b:2}` ve `{b:2, a:1}`
eşleşir. Düşük seviyeli anahtar eşleştirme ve toplu güncelleme yardımcıları (`hashQueryKey`,
`matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`,
`calculateRetryDelay`, `createAbortSignal`) doğrudan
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

TanStack tarzı filtre yöntemleri **istemci** üzerinde;
düşük seviyeli okuma/yazma yöntemleri ise **QueryCache**
(`client.getQueryCache()`) üzerinde yer alır:

| Yöntem | Bulunduğu yer | Etkisi |
| ------ | ------------- | ------ |
| `getQueryCache().get(key)` | önbellek | Abone olmadan önbellekteki veriyi oku |
| `getQueryCache().set(key, data)` | önbellek | Doğrudan önbelleğe yaz ve o anahtar için devam eden okumaları geçersiz kıl (supersede) |
| `getQueryCache().setError(key, error)` | önbellek | Sorgu kaydında açık bir hata durumu kaydet |
| `getQueryCache().getReadStats()` | önbellek | Toplam okuma kabul sayaçları (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — anahtar, kullanıcı veya yük içermez |
| `invalidateQueries(filters)` | istemci | Eşleşen normal ve sonsuz (infinite) sorguları önbellekteki değerleri görünür tutarak bayat (stale) olarak işaretle; aktif aboneler yeniden getirir (sonsuz sorgular tutulan sayfaları sırayla yeniler ve birlikte işler) |
| `removeQueries(filters)` | istemci | Önbellekten sil |
| `cancelQueries(filters)` | istemci | Filtreyle eşleşen devam eden sorguları iptal et |
| `prefetchQuery(key, (signal) => ..., opts?)` | istemci | Render etmeden önbelleği ısıt; kuyruk dolu olduğunda bile halihazırda bekleyen bir okumaya katılır, aksi halde doygunluk durumunda önbellek durumu ayırmadan atlar |
| `resetQueryScope()` | istemci | Sorgu kapsamı revizyonunu (`getQueryScopeRevision()`) artır, sorgu + mutasyon önbelleklerini temizle ve sağlayıcıları bilgilendir |
| `clear()` | istemci | Her şeyi temizle |

Doğrudan yazma işlemleri (`set`) ve geçersiz kılma, devam eden okumaları hükümsüz kılar ve iptal
sinyali gönderir; böylece önceki bir istekten gelen gecikmiş bir yanıt daha yeni durumun üzerine
yazamaz. Her sorgu anlık görüntüsü `QueryRead` bilgisini izler (`lastReadRevision: number` ve
`isReadConfirmed: boolean`): `lastReadRevision`, gözlemciler genelinde kabul edilen her
önbellek okuması için bir kez monoton olarak ilerler; yerel yazmalar (`set`/`update`),
`invalidate`, `setError`, yeniden deneme geri çekilmesi (`onBackoff`) ve SSR hidrasyonu ise
`lastReadRevision` değerini geri almadan `isReadConfirmed` değerini `false` yapar. Tutulan veri
ve kayıtlı bir hatayla yeniden bağlanma (remount), başarısız arka plan okumasını gizlemek yerine
`'error'` durumunu ortaya çıkarır. Normal sorgular ve sonsuz sorgular ayrı önbellek kayıtları saklarken,
istemci filtre yöntemleri (`invalidateQueries`, `removeQueries`, `cancelQueries`)
her ikisini de aynı `QueryFilters` ile eşleştirir.

### Hesap ve izin sınırları {#account-and-permission-boundaries}

Aktarım (transport) herhangi bir belirteç (token) yenilemesini tamamladıktan sonra gelen nihai bir `401` veya `403` yanıtı,
o tam sorgu anahtarı için hem normal hem de sonsuz kayıtları (tutulan sayfalar ve imleçler dahil) temizler
ve `keepPreviousData` aracılığıyla gösterilen tüm kopyaları düşürür. Geçici bir kesinti
son başarılı yanıtı görünür bırakabilirken, erişim bir kez reddedildikten sonra yaşanan sonraki bir kesinti
sonucu boş bırakır.

Sunucu bir sonraki okumadan önce erişim iptali olayı gönderdiğinde, etkilenen
anahtarı hemen işaretleyin:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError`, geç bir yanıtın anahtarı yeniden dolduramaması için o anahtara ait bekleyen okumaları iptal eder
ve gözlemciler, sonraki bir başarılı okuma veya açık yazma gerçekleşene kadar ret durumu önbellekteyken
`initialData` ve `placeholderData` değerlerini yoksayar.

Omnitron 0.4.42 sürümünden itibaren `NetronReactClient`, yapılandırılmış
`AuthenticationClient` örneğini `watchAuthScope` üzerinden otomatik olarak izler (istemcinin
bellekte tutulmaması için `WeakRef` kullanarak) ve kimliği doğrulanmış kapsam
(kullanıcı kimliği, oturum kimliği, roller, izinler, kapsamlar, belirteç türü/veren/hedef kitle,
opak belirteçler veya boş olmayan bağlam meta verileri) her değiştiğinde sorgu ve mutasyon
önbelleklerini sıfırlar. Aynı doğrulanmış kapsamı koruyan sıradan belirteç yenilemeleri
önbelleği korur.

Uygulamanız kimlik doğrulama belirtecinin kendisi dışında bir yetkilendirme sınırını değiştirdiğinde
(örneğin etkin bir çalışma alanı, kiracı veya kuruluş), aktarım bağlantılarını düşürmeden
önbellek kapsamını açıkça sıfırlayın:

- Tek arka uçlu bir `NetronReactClient` üzerinde `client.resetQueryScope()` çağırın
  (`<NetronProvider>`, bağlam alt ağacını `getQueryScopeRevision()` ile anahtarlar; böylece
  aktarım sahipliği anahtarlanmış sınırın dışında kalırken gözlemciler temiz bir şekilde
  yeniden bağlanır).
- `<MultiBackendProvider cacheScope={scopeRevision}>` bileşenine opak bir `cacheScope` prop'u
  (bir kiracı/kuruluş/izin revizyonu, asla bir belirteç değil) geçirin.
- Etkin çalışma alanını veya kiracıyı sorgu anahtarına dahil edin ve yetkilendirme
  sınırlarını geçerken `keepPreviousData` seçeneğini devre dışı bırakın.
- `pagehide`, gizli sekme veya pencere odak kaybında senkron olarak geri çekilmesi gereken
  görünümler için [`useSensitiveQuery`](./react.md#usesensitivequery) kullanın. Hassas (sensitive)
  varyantlar, sıradan `useQuery` kayıtlarından izole edilmiş özel önbellek ad alanlarında yaşar
  (ve `dehydrate()` çıktısından hariç tutulur), son gözlemci ayrıldığında hemen sona erer
  ve genel `remove(queryKey)`, `invalidate(queryKey)`, `cancelAll` ile 401/403 erişim retleri
  tarafından yine de iptal edilir.

### Sınırlı paylaşımlı okumalar ve iptal {#bounded-shared-reads-and-cancellation}

Her `QueryCache`, sorgu anahtarı birleştirmesinden (coalescing) sonra ve RPC gönderiminden önce
önbellek başına bir `QueryScheduler` uygular. Sınırları `NetronReactClient`
(`cache: { maxConcurrent, maxQueued }`) veya
`<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` üzerindeki `QueryLimits` aracılığıyla yapılandırın:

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

Geçersiz sınırlar `RangeError` fırlatır. FIFO kuyruğunu aşan farklı okumalar
`QueryCapacityError` (`retryable === false`) ile reddedilirken, yeniden denemeler aynı
kabul yuvasını korur. `QueryCache` ayrıca etkin (enabled) aktif okuyucuları pasif
dinleyicilerden ayrı olarak izler: etkin son gözlemci ayrıldığında veya devre dışı bırakıldığında,
tutulmayan bir arka plan okuması bir mikrogörev (microtask) sonrasında iptal edilir (React
StrictMode ve kardeş yeniden abonelikleri korunur). Açık `refetch()`,
`prefetchQuery()` ve `suspense: true` getirmeleri ayrılma (unmount) boyunca tutulmaya devam eder.

Önbellekteki bir değeri işlevsel olarak yamamak için önce okuyup sonra ayarlayın:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Filtre desenleri {#filter-patterns}

İstemcinin filtre yöntemleri bir `QueryFilters` nesnesi alır —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
`queryKey` varsayılan olarak önek (prefix) eşleşmesidir; tam eşleşme için
`exact: true` ekleyin.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

İşlevsel `predicate` biçimi yaşa, duruma veya
herhangi bir özel koşula göre geçersiz kılma yapmanızı sağlar.

## Stale-while-revalidate {#stale-while-revalidate}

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

Sonuçta `isStale` açığa çıkarılır — bileşenler, stale-while-revalidate
çalışırken zarif bir "yenileniyor" göstergesi gösterebilir.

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
1. **İptal et**: Devam eden getirmelerle yarış durumunu önlemek için.
2. **Anlık görüntü al**: Geri alma (rollback) için.
3. **İyimser yazma**: Anında kullanıcı arayüzü geri bildirimi için.
4. **Hata durumunda geri al**: Anlık görüntüyü geri yükle.
5. **Tamamlandığında geçersiz kıl**: Sunucudaki gerçek durumla yeniden eşitle.

## Etiket tabanlı geçersiz kılma {#tag-based-invalidation}

React olmayan HTTP istemcileri için eşe (peer) bir `HttpCacheManager`
bağlayın ve çağrıları akıcı `.cache({ tags })` aracılığıyla etiketleyin:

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

Etiketler keyfi dizelerdir — tipik desenler:

- `user:<id>` — bir kullanıcının sorgularını geçersiz kılar
- `tenant:<id>` — bir kiracının sorgularını geçersiz kılar
- `entity:<type>` — bir koleksiyonu geçersiz kılar
- `feature:<flag>` — bir bayrak değiştiğinde geçersiz kılar

Tek bir önbellek kaydı birden fazla etiket taşıyabilir; bunlardan herhangi birinin
geçersiz kılınması kaydı düşürür ve eşleşen devam eden bekleyen okumaları ayırır.
`cache.invalidate()` ayrıca desen tabanlı geçersiz kılma için bir anahtar `RegExp` veya
`'prefix*'` dizesi de kabul eder.

`HttpCacheManager` ayrıca `clear()` sırasında döndürülen (devam eden doldurma işlemlerini
iptal eden ve tekilleştirme kapsamını sıfırlayan) bir `scope` nesnesi, eşleşen önbellek
ilkesini ve sıralı etiketleri paylaşan eşzamanlı önbellek ıskalamalarını (miss) birleştirmek
için `getShared(key, fetcher, options, onEntry?, signal?)` ve birleşik `maxEntries` + `maxSizeBytes`
yazma sırasına göre çıkarma (eviction) sunar (aşırı büyük kayıtlar depolamayı atlar ve ilgisiz
kayıtları çıkarmadan o anahtardaki eski değerleri temizler). `QueryBuilder` içinde `.dedupe(intentId)`,
devam eden tekilleştirmeyi `(transport, cacheManager.scope, service, method, intent, optimistic)`
kapsamına alır (iyimser bir yazma yalnızca açık bir `.dedupe(intentId)` ile tekilleştirilir),
`.optimistic()` ve `.background()` birlikte kullanılamaz ve `.invalidateOn(tags)`
başarı durumunda etiketleri kaynak `cacheManager.scope` içinde bir kez geçersiz kılar.

## Ön getirme (Prefetching) {#prefetching}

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

Kullanıcı bir bağlantının üzerine geldiğinde hedefin verisini önceden getirin ki
hedef anında render edilsin. `fetcher` bir `AbortSignal` alır;
`prefetchQuery`, okuma kuyruğu dolu olsa bile aynı anahtar için halihazırda bekleyen bir
okumaya katılır ve kapasite doygunluğa ulaştığında önbellek durumu ayırmadan
(`getReadStats().rejected` sayacını artırarak) atlar.

## Önbellek istatistikleri {#cache-stats}

Akıcı `HttpCacheManager` isabet/ıskalama istatistiklerini sunar:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Geliştirici araçlarında veya bir metrik panosunda gösterin.

## React Query denkliği {#react-query-parity}

netron-react'in QueryCache API'si üst düzeyde bilinçli olarak TanStack
Query ile uyumludur — React Query kullandıysanız zihinsel model
doğrudan taşınır. Farklar şunlardır:

- Önbellek anahtarı serbest biçimli değil, `[service, method, args]` şeklindedir.
- Ham fetch ile değil, netron-browser tarafından desteklenir.
- `useService` / `useQuery` hook'ları üzerinden abone olunur; şekli aynıdır.

## En iyi uygulamalar {#best-practices}

- **Çoğu okuma sorgusu için `staleTime` ≥ 30 sn** — gereksiz
  yeniden getirmelerden tasarruf sağlar.
- **Panolar ve yönetici yüzeyleri için `refetchOnWindowFocus: true`** —
  bir sekmeye geri dönüldüğünde veriyi taze tutar.
- **Hızlı geri bildirimli mutasyonlar için iyimser güncellemeler** — ancak
  sunucudaki gerçek durumla yakınsamak için tamamlandığında (settled) her zaman geçersiz kılın.
- **Mutasyonlardan sonra mümkün olan en geniş anlamlı anahtarla geçersiz kılın** —
  bir kullanıcı oluşturduktan sonra `['users']` anahtarını geçersiz kılmak `list`
  + `count` + `getUser` çağıranlarını kapsar.
- **React olmayan istemciler için etiketleri kullanın** — anahtar desenlerine göre
  akıl yürütmek daha kolaydır.
- **Mutasyon yapan çağrıları önbelleğe almayın.** `delete` / `update` hiçbir zaman
  önbellekten okumamalıdır.

## Anti-pattern'ler {#anti-patterns}

- **Her yerde `staleTime: 0` kullanmak.** Önbelleklemenin amacını ortadan kaldırır; her bileşen bağlamasında (mount) yeniden veri çekilir.
- **`cacheTime: Infinity`.** Önbellek sınırsız şekilde büyür; sayfa yenilendikten sonraki ilk çağrı zaten soğuk (cold) olacaktır.
- **Birden fazla bileşenden önbelleğe manuel yazma yapmak.** Geçersiz kılma (invalidation) kullanın; manuel yazmalar zamanla tutarsızlığa yol açar.
- **Sayfalanmış listeleri sayfa duyarlı anahtarlar olmadan önbelleğe almak.**
  `[users, list, {page: 1}]` ve `[users, list, {page: 2}]`
  ayrı anahtarlar olmalıdır.
- **Her tuş vuruşundan sonra önbelleği geçersiz kılmak.** Debounce uygulayın veya `onBlur` olayına taşıyın.

## Ayrıca bakın {#see-also}

- [Tarayıcı istemcisi](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — akıcı `HttpCacheManager` / `.cache()` arayüzü
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Çoklu arka uç](./multi-backend.md) — arka uçlar arasında paylaşılan önbellek
