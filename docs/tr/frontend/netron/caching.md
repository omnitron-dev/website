---
sidebar_position: 6
id: "tr/frontend/netron/caching"
slug: "/tr/docs/frontend/netron/caching"
title: "Önbellekleme"
description: "LRU önbelleği, stale-while-revalidate, etiket geçersiz kılma."
locale: "tr"
canonicalId: "frontend/netron/caching"
canonicalSha256: "777b917ac7153d66"
---

# Önbellekleme {#caching}

netron-browser, HTTP yanıtlarını **akıcı HTTP arayüzü** (`HttpCacheManager`) üzerinden önbelleğe alır; netron-react ise bunun üzerine React farkındalığına sahip aboneliklerle bir sorgu önbelleği katmanı ekler.

## İki önbellek katmanı {#two-cache-layers}

| Katman | Ne zaman kullanılır |
| ------ | ------------------- |
| **netron-browser akıcı önbelleği** (`HttpCacheManager`) | Vanilla JS / web worker'lar / React dışı HTTP istemcileri |
| **netron-react QueryCache** | React uygulamaları — `useQuery` tarafından kullanılır |

Her ikisi de aynı TTL / stale-while-revalidate / etiket geçersiz kılma semantiğini paylaşır. Birini seçin — çift önbellekleme yapmayın.

> Akıcı önbellek, `peer.queryFluentInterface(...)` üzerinden edinilen bir serviste çağrı başına isteğe bağlıdır (`.cache(...)`). Temel `createClient()` / `HttpClient` yolu önbellekleme **yapmaz** (`NetronClientOptions.http` hiçbir önbellekleme seçeneği içermez; yalnızca çoklu arka uç `HttpBackendOptions` işlevsiz eski `caching`/`cacheTTL`/`batching` alanlarını korur).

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
| `staleTime` | `0` | Veri N ms boyunca taze kalır; tazeyken mount/abonelik sırasında yeniden getirilmez |
| `cacheTime` | `5 * 60_000` | Son abone ayrıldıktan N ms sonra önbellekten silinir |
| `refetchOnWindowFocus` | `true` | Sekme yeniden odaklandığında yeniden getir |
| `refetchOnReconnect` | `true` | WS / ağ yeniden bağlandığında yeniden getir |
| `refetchInterval` | `false` | ms cinsinden periyodik yeniden getirme (gözlemciler arasında `(cache, delay, queryKey)` başına tek bir zamanlayıcı paylaşır; devam eden/kuyruktaki/backoff tick'lerini ve geçersiz/`> 2_147_483_647` ms değerlerini atlar) |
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

Argümanlar derin eşitlik (deep-equal) ile karşılaştırılır — `{a:1, b:2}` ve `{b:2, a:1}` eşleşir. Düşük seviyeli anahtar eşleştirme ve toplu işleme yardımcıları (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`) ayrıca doğrudan `@omnitron-dev/netron-react/cache` üzerinden içe aktarılabilir.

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

TanStack tarzı filtre metotları **client** üzerinde; düşük seviyeli okuma/yazma metotları ise **QueryCache** (`client.getQueryCache()`) üzerinde yer alır:

| Metot | Bulunduğu yer | Etkisi |
| ----- | ------------- | ------ |
| `getQueryCache().get(key)` | cache | Abone olmadan önbellekteki veriyi oku |
| `getQueryCache().set(key, data)` | cache | Doğrudan önbelleğe yaz ve o anahtar için devam eden okumaların önüne geç |
| `getQueryCache().setError(key, error)` | cache | Sorgu girdisi üzerine açık bir hata durumu kaydet |
| `getQueryCache().getReadStats()` | cache | Toplu okuma kabul sayaçları (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — anahtar, kullanıcı veya yük içermez |
| `invalidateQueries(filters)` | client | Önbellekteki değerleri görünür tutarak eşleşen normal ve sonsuz sorguları bayat olarak işaretle; aktif aboneler yeniden getirir (sonsuz sorgular tutulan sayfaları sırayla yeniler ve birlikte işler) |
| `removeQueries(filters)` | client | Önbellekten sil |
| `cancelQueries(filters)` | client | Filtreyle eşleşen devam eden sorguları iptal et |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | Render etmeden önbelleği ısıt; kuyruk dolu olsa bile halihazırda bekleyen bir okumaya katılır, aksi halde doygunluk durumunda önbellek durumu ayırmadan atlar |
| `resetQueryScope()` | client | Sorgu kapsam revizyonunu (`getQueryScopeRevision()`) artır, sorgu + mutasyon önbelleklerini temizle ve sağlayıcıları bilgilendir |
| `clear()` | client | Her şeyi sil |

Doğrudan yazmalar (`set`) ve geçersiz kılma işlemleri, devam eden okumaların önüne geçer ve iptal sinyali gönderir; böylece daha önceki bir istekten geç gelen bir yanıt daha yeni durumu ezemez. Her sorgu anlık görüntüsü `QueryRead` (`lastReadRevision: number` ve `isReadConfirmed: boolean`) bilgisini takip eder: `lastReadRevision` gözlemciler arasında kabul edilen her önbellek okumasında tek yönlü olarak bir kez ilerler; yerel yazmalar (`set`/`update`), `invalidate`, `setError`, yeniden deneme beklemesi (`onBackoff`) ve SSR hidrasyonu ise `lastReadRevision` değerini geri almadan `isReadConfirmed` bayrağını `false` olarak temizler. Tutulan veri ve kayıtlı bir hatayla yeniden mount edildiğinde başarısız arka plan okumasını gizlemek yerine `'error'` durumunu yüzeye çıkarır. Normal sorgular ve sonsuz sorgular ayrı önbellek girdileri saklarken, istemci filtre metotları (`invalidateQueries`, `removeQueries`, `cancelQueries`) her ikisini de aynı `QueryFilters` ile eşleştirir.

### Hesap ve izin sınırları {#account-and-permission-boundaries}

Taşıma katmanı tüm token yenilemelerini tamamladıktan sonra, nihai bir `401` veya `403` yanıtı o tam sorgu anahtarı için hem normal hem de sonsuz girdileri (tutulan sayfalar ve imleçler dahil) temizler ve `keepPreviousData` aracılığıyla gösterilen kopyaları kaldırır. Geçici bir kesinti son başarılı yanıtı görünür bırakabilir; ancak erişim bir kez reddedildiğinde sonraki bir kesinti sonucu boş tutar.

Sunucu bir sonraki okumadan önce erişim iptali olayı gönderdiğinde, etkilenen anahtarı hemen işaretleyin:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError`, o anahtar için bekleyen okumaları iptal eder; böylece geç gelen bir yanıt önbelleği yeniden dolduramaz ve ret durumu önbellekte tutulduğu sürece gözlemciler sonraki başarılı bir okumaya veya açık bir yazmaya kadar `initialData` ve `placeholderData` değerlerini yok sayar.

Omnitron 0.4.42'den itibaren `NetronReactClient`, yapılandırılmış `AuthenticationClient` örneğini `watchAuthScope` üzerinden otomatik olarak izler (istemcinin bellekte tutulmaması için `WeakRef` kullanarak) ve kimliği doğrulanmış kapsam değiştiğinde (kullanıcı kimliği, oturum kimliği, roller, izinler, kapsamlar, token türü/düzenleyicisi/hedef kitlesi, opak tokenlar veya boş olmayan bağlam üstverisi) sorgu ve mutasyon önbelleklerini sıfırlar. Aynı doğrulanmış kapsamı koruyan olağan token yenilemeleri önbelleği bozulmadan tutar.

Uygulamanız auth token'ının kendisi dışında bir yetkilendirme sınırını (örneğin aktif bir çalışma alanı, kiracı veya organizasyon) değiştirdiğinde, taşıma bağlantılarını düşürmeden önbellek kapsamını açıkça sıfırlayın:

- Tek arka uçlu bir `NetronReactClient` üzerinde `client.resetQueryScope()` çağırın (`<NetronProvider>` bağlam alt ağacını `getQueryScopeRevision()` ile anahtarlar; böylece taşıma sahipliği anahtarlı sınırın dışında kalırken gözlemciler temiz biçimde yeniden mount olur).
- `<MultiBackendProvider cacheScope={scopeRevision}>` bileşenine opak bir `cacheScope` prop'u (bir kiracı/organizasyon/izin revizyonu, asla bir token değil) geçin.
- Aktif çalışma alanını veya kiracıyı sorgu anahtarına dahil edin ve yetkilendirme sınırlarını geçerken `keepPreviousData` seçeneğini devre dışı bırakın.
- `pagehide`, gizli sekme veya pencere odak kaybında senkron olarak geri çekilmesi gereken görünümler için [`useSensitiveQuery`](./react.md#usesensitivequery) kullanın. Hassas varyantlar, sıradan `useQuery` girdilerinden yalıtılmış (ve `dehydrate()` dışında bırakılmış) özel önbellek ad alanlarında yaşar, son gözlemci unmount olduğunda hemen sona erer ve yine de genel `remove(queryKey)`, `invalidate(queryKey)`, `cancelAll` ve 401/403 erişim retleri tarafından iptal edilir.

### Sınırlandırılmış paylaşımlı okumalar ve iptal {#bounded-shared-reads-and-cancellation}

Her `QueryCache`, sorgu anahtarı birleştirmeden sonra ve RPC dağıtımından önce önbellek başına bir `QueryScheduler` uygular. Sınırları `NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) veya `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` üzerinden yapılandırın:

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

Geçersiz sınırlar `RangeError` fırlatır. FIFO kuyruğunun ötesindeki farklı okumalar `QueryCapacityError` (`retryable === false`) ile reddedilirken, yeniden denemeler aynı kabul yuvasını korur. `QueryCache` ayrıca aktif etkin okuyucuları pasif dinleyicilerden ayrı olarak izler: son etkin gözlemci unmount olduğunda veya devre dışı kaldığında, elde tutulmayan (non-retained) bir arka plan okuması bir mikro görev (microtask) sonrasında iptal edilir (React StrictMode ve kardeş yeniden abonelikleri korunur). Açık `refetch()`, `prefetchQuery()` ve `suspense: true` getirmeleri unmount boyunca korunur.

Önbelleğe alınmış bir değeri doğrudan okumak veya işlevsel olarak yamalamak için `client.getQueryData(queryKey)` ve `client.setQueryData(queryKey, updater)` kullanın (bu işlem aktif gözlemcilere `'queryUpdated'` olayı yayar):

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### Filtre desenleri {#filter-patterns}

İstemcinin filtre metotları bir `QueryFilters` nesnesi alır — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. `queryKey` varsayılan olarak ön ek eşleşmesidir; tam eşleşme için `exact: true` ekleyin.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

İşlevsel `predicate` biçimi, yaşa, duruma veya herhangi bir özel koşula göre geçersiz kılma yapmanızı sağlar.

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

Sonuçta `isStale` dışa aktarılır — bileşenler stale-while-revalidate çalışırken ince bir "yenileniyor" göstergesi gösterebilir.

## İyimser güncellemeler {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async ([newProfile]) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get<User>(['users', 'getUser', userId]);

    // 3. Optimistically update
    if (previous) {
      cache.set(['users', 'getUser', userId], {
        ...previous,
        ...newProfile,
      });
    }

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
2. Geri alma için **anlık görüntü alın (Snapshot)**.
3. Anında kullanıcı arayüzü geri bildirimi için **iyimser yazma (Optimistic write)** yapın.
4. **Hata durumunda geri alın (Rollback on error)** — anlık görüntüyü geri yükleyin.
5. **Tamamlandığında geçersiz kılın (Invalidate on settled)** — sunucudaki gerçek durumla yeniden eşitleyin.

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
  .getUser('u_42');

// Later, when user u_42 changes — invalidate by tag.
// (The array form of invalidate() matches tags; a bare string
// matches cache keys, so pass tags as an array.)
cache.invalidate(['user:u_42']);

// Or all pro-tier cached data:
cache.invalidate(['tier:pro']);
```

Etiketler isteğe bağlı dizelerdir — tipik desenler:

- `user:<id>` — tek bir kullanıcının sorgularını geçersiz kıl
- `tenant:<id>` — tek bir kiracının sorgularını geçersiz kıl
- `entity:<type>` — tek bir koleksiyonu geçersiz kıl
- `feature:<flag>` — bir bayrak değiştiğinde geçersiz kıl

Tek bir önbellek girdisi birden fazla etiket taşıyabilir; bunlardan herhangi birinin geçersiz kılınması girdiyi siler ve eşleşen devam eden bekleyen okumaları ayırır. `cache.invalidate()` ayrıca desen tabanlı geçersiz kılma için bir anahtar `RegExp` ifadesini veya `'prefix*'` dizesini de kabul eder.

`HttpCacheManager` ayrıca `clear()` çağrısında döndürülen bir `scope` nesnesi (devam eden doldurmaları iptal eder ve tekilleştirme kapsamını sıfırlar), eşleşen önbellek politikasını ve sıralanmış etiketleri paylaşan eşzamanlı ıskalamaları (miss) birleştirmek için `getShared(key, fetcher, options, onEntry?, signal?)` metodu ve birleşik `maxEntries` + `maxSizeBytes` yazma sırası tahliyesi (boyut sınırını aşan girdiler depolamayı atlar ve ilgisiz girdileri tahliye etmeden o anahtardaki eski değeri temizler) sunar. `QueryBuilder` içinde `.dedupe(intentId)` devam eden tekilleştirmeyi `(transport, cacheManager.scope, service, method, intent, optimistic)` ile kapsamlar (iyimser bir yazma yalnızca açık bir `.dedupe(intentId)` ile tekilleştirilir), `.optimistic()` ve `.background()` birlikte kullanılamaz ve `.invalidateOn(tags)` kaynak `cacheManager.scope` içinde başarı durumunda etiketleri bir kez geçersiz kılar.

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

Kullanıcı bir bağlantının üzerine geldiğinde hedefin verisini önceden getirin; böylece hedef sayfa anında render edilir. `fetcher` bir `AbortSignal` alır; `prefetchQuery`, okuma kuyruğu dolu olsa bile aynı anahtar için halihazırda bekleyen bir okumaya katılır ve kapasite doyduğunda önbellek durumu ayırmadan (`getReadStats().rejected` sayacını artırarak) atlar.

## Önbellek istatistikleri {#cache-stats}

Akıcı `HttpCacheManager`, isabet/ıskalama (hit/miss) istatistiklerini dışa aktarır:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Geliştirici araçlarında veya bir metrik panosunda görüntüleyin.

## React Query uyumluluğu {#react-query-parity}

netron-react'in QueryCache API'si üst düzeyde bilinçli olarak TanStack Query uyumludur — React Query kullandıysanız zihinsel model doğrudan taşınır. Farklılıklar:

- Önbellek anahtarı serbest biçimli değil, `[service, method, args]` şeklindedir.
- Ham fetch yerine netron-browser tarafından desteklenir.
- `useService` / `useQuery` hook'ları aracılığıyla abone olur; aynı yapıya sahiptir.

## En iyi uygulamalar {#best-practices}

- Çoğu okuma sorgusu için **`staleTime` ≥ 30 sn** — gereksiz yeniden getirmelerden tasarruf sağlar.
- Gösterge panelleri ve yönetici arayüzleri için **`refetchOnWindowFocus: true`** — bir sekmeye geri dönüldüğünde veriyi taze tutar.
- Hızlı geri bildirim veren mutasyonlar için **iyimser güncellemeler** — ancak sunucu gerçeğiyle yakınsamak için tamamlandığında her zaman geçersiz kılın.
- Mutasyonlardan sonra **mümkün olan en geniş anlamlı anahtarla geçersiz kılın** — bir kullanıcı oluşturduktan sonra `['users']` anahtarını geçersiz kılmak `list` + `count` + `getUser` çağrılarını da kapsar.
- **React dışı istemciler için etiketleri kullanın** — anahtar desenlerine göre akıl yürütmesi daha kolaydır.
- **Mutasyon yapan çağrıları önbelleğe almayın.** `delete` / `update` hiçbir zaman önbellekten okumamalıdır.

## Anti-pattern'ler {#anti-patterns}

- **Her yerde `staleTime: 0` kullanımı.** Önbelleklemenin amacını boşa çıkarır; her mount işleminde veriyi yeniden çeker.
- **`cacheTime: Infinity`.** Önbellek sınırsız biçimde büyür; sayfa yenilendikten sonraki ilk çağrı zaten soğuk (cold) gerçekleşir.
- **Birden fazla bileşenden önbelleğe manuel yazma.** Geçersiz kılma (invalidation) kullanın; manuel yazımlar zamanla tutarsızlaşır.
- **Sayfaya duyarlı anahtarlar olmadan sayfalanmış listeleri önbellekleme.** `[users, list, {page: 1}]` ve `[users, list, {page: 2}]` ayrı anahtarlar olmalıdır.
- **Her tuş vuruşundan sonra önbelleği geçersiz kılma.** Debounce uygulayın veya işlemi `onBlur` olayına taşıyın.

## Ayrıca bakınız {#see-also}

- [Tarayıcı istemcisi](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — akıcı `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Çoklu backend](./multi-backend.md) — backend'ler arası paylaşılan önbellek
