---
sidebar_position: 6
id: "tr/frontend/netron/caching"
slug: "/tr/docs/frontend/netron/caching"
title: "Önbellekleme"
description: "LRU önbelleği, stale-while-revalidate, etiket geçersiz kılma."
locale: "tr"
canonicalId: "frontend/netron/caching"
canonicalSha256: "513a04dacbd1db8d"
---

# Önbellekleme {#caching}

netron-browser, HTTP yanıtlarını **akıcı (fluent) HTTP arayüzü**
(`HttpCacheManager`) üzerinden önbellekler; netron-react ise bunun
üzerine React'e duyarlı aboneliklere sahip bir sorgu önbelleği ekler.

## İki önbellek katmanı {#two-cache-layers}

| Katman | Ne zaman kullanılır |
| ------ | ------------------- |
| **netron-browser akıcı önbelleği** (`HttpCacheManager`) | Vanilla JS / web worker'lar / React dışı HTTP istemcileri |
| **netron-react QueryCache** | React uygulamaları — `useQuery` tarafından kullanılır |

Her ikisi de aynı TTL / stale-while-revalidate / etiket geçersiz kılma
semantiğini paylaşır. Birini seçin — çift önbellekleme yapmayın.

> Akıcı önbellek, `peer.queryFluentInterface(...)` üzerinden alınan bir
> serviste çağrı bazında isteğe bağlıdır (`.cache(...)`). Temel
> `createClient()` / `HttpClient` yolu önbellekleme **yapmaz** — bu yolun
> `http.caching` / `http.cacheTTL` seçenekleri şu anda etkisizdir.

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
| `staleTime` | `0` | Veri N ms boyunca taze kalır; tazeyken abonelikte yeniden getirme yapılmaz |
| `cacheTime` | `5 * 60_000` | Son abone ayrıldıktan (unmount) N ms sonra önbellekten silinir |
| `refetchOnMount` | `true` | Bu anahtara abone olan bir bileşen bağlandığında (mount) yeniden getir |
| `refetchOnWindowFocus` | `true` | Sekme yeniden odaklandığında yeniden getir |
| `refetchOnReconnect` | `true` | WS / ağ yeniden bağlandığında yeniden getir |
| `refetchInterval` | `false` | ms cinsinden periyodik yeniden getirme (gözlemciler arasında `(cache, delay, queryKey)` başına tek bir zamanlayıcı paylaşır; devam eden/kuyruktaki/backoff adımlarını ve geçersiz/`> 2_147_483_647` ms değerlerini atlar) |
| `refetchIntervalInBackground` | `false` | Sekme gizliyken (`document.hidden`) aralıklı yoklamaya devam et |
| `enabled` | `true` | `false` olduğunda sorguyu atla |
| `placeholderData` | — | İlk getirmeden önceki başlangıç değeri |
| `select` | — | Abonelik başına `data` verisini dönüştür |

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

Argümanlar deep-equal ile karşılaştırılır — `{a:1, b:2}` ile `{b:2, a:1}`
eşleşir. Düşük seviyeli anahtar eşleştirme ve toplu güncelleme yardımcıları
(`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`,
`deepEqual`, `calculateRetryDelay`, `createAbortSignal`) doğrudan
`@omnitron-dev/netron-react/cache` içinden de içe aktarılabilir.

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

TanStack tarzı filtre yöntemleri **istemci** üzerinde; düşük seviyeli
okuma/yazma yöntemleri ise **QueryCache** (`client.getQueryCache()`)
üzerinde yer alır:

| Yöntem | Bulunduğu yer | Etkisi |
| ------ | ------------- | ------ |
| `getQueryCache().get(key)` | önbellek | Abone olmadan önbellekteki veriyi oku |
| `getQueryCache().set(key, data)` | önbellek | Doğrudan önbelleğe yaz ve o anahtar için devam eden okumaları geçersiz kıl |
| `getQueryCache().setError(key, error)` | önbellek | Sorgu girdisine açık bir hata durumu kaydet |
| `getQueryCache().getReadStats()` | önbellek | Toplu okuma kabul sayaçları (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — anahtar, kullanıcı veya yük içermez |
| `invalidateQueries(filters)` | istemci | Önbellekteki değerleri görünür tutarak eşleşen normal ve infinite sorguları bayat (stale) olarak işaretle; aktif aboneler yeniden getirir (infinite sorgular korunan sayfaları sırayla yeniler ve birlikte işler) |
| `removeQueries(filters)` | istemci | Önbellekten sil |
| `cancelQueries(filters)` | istemci | Filtreyle eşleşen devam eden sorguları iptal et |
| `prefetchQuery(key, (signal) => ..., opts?)` | istemci | Render etmeden önbelleği ısıt; kuyruk dolu olsa bile halihazırda bekleyen bir okumaya katılır, aksi halde kapasite dolduğunda önbellek durumu ayırmadan atlar |
| `resetQueryScope()` | istemci | Sorgu kapsamı revizyonunu (`getQueryScopeRevision()`) artır, sorgu + mutasyon önbelleklerini temizle ve sağlayıcılara (provider) bildir |
| `clear()` | istemci | Her şeyi temizle |

Doğrudan yazma işlemleri (`set`) ve geçersiz kılma, devam eden okumaları
hükümsüz kılar ve iptal sinyali gönderir; böylece önceki bir isteğin gecikmiş
yanıtı daha yeni durumun üzerine yazamaz. Normal sorgular ve infinite sorgular
ayrı önbellek girdileri saklarken, istemci filtre yöntemleri
(`invalidateQueries`, `removeQueries`, `cancelQueries`) her ikisini de aynı
`QueryFilters` ile eşleştirir.

### Hesap ve izin sınırları {#account-and-permission-boundaries}

Aktarım katmanı (transport) herhangi bir belirteç (token) yenilemesini
tamamladıktan sonra kesinleşen bir `401` veya `403`, tam olarak o sorgu
anahtarına ait hem normal hem de infinite girdileri (korunan sayfalar ve
imleçler dahil) temizler ve `keepPreviousData` ile gösterilen tüm kopyaları
düşürür. Geçici bir kesinti son başarılı yanıtı görünür bırakabilirken,
erişim bir kez reddedildiğinde sonraki bir kesinti sonucu boş tutar.

Sunucu bir sonraki okumadan önce erişim iptali olayı gönderdiğinde,
etkilenen anahtarı hemen işaretleyin:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError`, o anahtar için bekleyen okumaları iptal eder; böylece gecikmiş bir
yanıt anahtarı yeniden dolduramaz ve ret durumu önbellekte tutulduğu sürece
gözlemciler bir sonraki başarılı okuma veya açık yazma işlemine kadar
`initialData` ve `placeholderData` değerlerini yok sayar.

Omnitron 0.4.42 sürümünden itibaren `NetronReactClient`, yapılandırılmış
`AuthenticationClient` örneğini `watchAuthScope` üzerinden otomatik olarak
izler (istemcinin bellekte tutulmaması için `WeakRef` kullanır) ve kimliği
doğrulanmış kapsam değiştiğinde (kullanıcı kimliği, oturum kimliği, roller,
izinler, kapsamlar, token türü/düzenleyicisi/hedef kitlesi, opak token'lar
veya boş olmayan bağlam üstverisi) sorgu ve mutasyon önbelleklerini sıfırlar.
Aynı doğrulanmış kapsamı koruyan olağan token yenilemeleri önbelleği bozmadan
saklar.

Uygulamanız yetkilendirme sınırını auth token'ın kendisi dışında
değiştirdiğinde (örneğin aktif bir çalışma alanı, kiracı veya kuruluş),
aktarım bağlantılarını kesmeden önbellek kapsamını açıkça sıfırlayın:

- Tek arka uçlu (single-backend) bir `NetronReactClient` üzerinde
  `client.resetQueryScope()` çağırın (`<NetronProvider>` bağlam alt ağacını
  `getQueryScopeRevision()` ile anahtarlar; böylece aktarım sahipliği
  anahtarlanan sınırın dışında kalırken gözlemciler temiz bir şekilde yeniden
  bağlanır).
- `<MultiBackendProvider cacheScope={scopeRevision}>` bileşenine opak bir
  `cacheScope` prop'u (kiracı/kuruluş/izin revizyonu; asla bir token değil)
  geçin.
- Aktif çalışma alanını veya kiracıyı sorgu anahtarına dahil edin ve
  yetkilendirme sınırlarını aşarken `keepPreviousData` seçeneğini devre dışı
  bırakın.
- `pagehide`, gizli sekme veya pencere odağının kaybolması durumunda eşzamanlı
  olarak geri çekilmesi gereken görünümler için
  [`useSensitiveQuery`](./react.md#usesensitivequery) kullanın. Hassas
  varyantlar, sıradan `useQuery` girdilerinden yalıtılmış (ve `dehydrate()`
  dışında tutulan) özel önbellek ad alanlarında yaşar, son gözlemci
  ayrıldığında hemen sona erer ve yine de genel `remove(queryKey)`,
  `invalidate(queryKey)`, `cancelAll` ve 401/403 erişim retleri tarafından
  iptal edilir.

### Sınırlı paylaşımlı okumalar ve iptal {#bounded-shared-reads-and-cancellation}

Her `QueryCache`, sorgu anahtarı birleştirmesinden sonra ve RPC gönderiminden
önce önbellek başına bir `QueryScheduler` uygular. Sınırları
`NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) veya
`<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` üzerinden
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

Geçersiz sınırlar `RangeError` fırlatır. FIFO kuyruğunu aşan farklı okumalar
`QueryCapacityError` (`retryable === false`) ile reddedilirken, yeniden
denemeler aynı kabul yuvasını korur. `QueryCache` ayrıca aktif ve etkin
okuyucuları pasif dinleyicilerden ayrı takip eder: son etkin gözlemci
ayrıldığında veya devre dışı bırakıldığında, alıkonulmamış (non-retained) bir
arka plan okuması bir microtask sonrasında iptal edilir (React StrictMode ve
kardeş yeniden abonelikleri korunur). Açık `refetch()`, `prefetchQuery()` ve
`suspense: true` getirmeleri ayrılma (unmount) sonrasında da korunur.

Önbellekteki bir değeri işlevsel olarak yamamak için okuyup ardından yazın:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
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

İşlevsel `predicate` biçimi yaşa, duruma veya herhangi bir özel koşula göre
geçersiz kılma yapmanızı sağlar.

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

`isStale` sonuç nesnesinde dışa aktarılır — bileşenler stale-while-revalidate
çalışırken göze batmayan bir "yenileniyor" göstergesi gösterebilir.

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

Kalıp:
1. Devam eden getirmelerle yarış durumunu önlemek için **İptal et**.
2. Geri alma (rollback) için **Anlık görüntü (snapshot) al**.
3. Anında kullanıcı arayüzü geri bildirimi için **İyimser yazma yap**.
4. **Hata durumunda geri al** — anlık görüntüyü geri yükle.
5. **Tamamlandığında (settled) geçersiz kıl** — sunucudaki gerçek durumla yeniden eşitle.

## Etiket tabanlı geçersiz kılma {#tag-based-invalidation}

React dışı HTTP istemcileri için eşe (peer) bir `HttpCacheManager` ekleyin
ve çağrıları akıcı `.cache({ tags })` üzerinden etiketleyin:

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

Tek bir önbellek girdisi birden fazla etiket taşıyabilir; bunlardan herhangi
birini geçersiz kılmak girdiyi düşürür ve eşleşen devam eden bekleyen
okumaları ayırır. `cache.invalidate()` ayrıca kalıp tabanlı geçersiz kılma
için anahtar `RegExp` veya `'prefix*'` dizesi de kabul eder.

`HttpCacheManager` ayrıca `clear()` çağrısında döndürülen bir `scope` nesnesi
(devam eden doldurmaları iptal eder ve tekilleştirme kapsamını sıfırlar),
eşleşen önbellek politikasını ve sıralanmış etiketleri paylaşan eşzamanlı
önbellek ıskalarını birleştirmek için
`getShared(key, fetcher, options, onEntry?, signal?)` ve birleşik
`maxEntries` + `maxSizeBytes` yazma sırası çıkarma (eviction) mekanizması
sunar (aşırı büyük girdiler depolamayı atlar ve ilgisiz girdileri çıkarmadan
o anahtardaki daha eski değerleri temizler). `QueryBuilder` içinde
`.dedupe(intentId)`, devam eden tekilleştirmeyi
`(transport, cacheManager.scope, service, method, intent, optimistic)` ile
kapsamlandırır (iyimser bir yazma yalnızca açık bir `.dedupe(intentId)` ile
tekilleştirilir), `.optimistic()` ve `.background()` birlikte kullanılamaz ve
`.invalidateOn(tags)` başarı durumunda kaynak `cacheManager.scope` içinde
etiketleri bir kez geçersiz kılar.

## Önceden getirme {#prefetching}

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

Kullanıcı bir bağlantının üzerine geldiğinde hedefin anında render edilmesi
için verisini önceden getirin. `fetcher` bir `AbortSignal` alır;
`prefetchQuery`, okuma kuyruğu dolu olsa bile aynı anahtar için halihazırda
bekleyen bir okumaya katılır ve kapasite dolduğunda önbellek durumu ayırmadan
(`getReadStats().rejected` değerini artırarak) atlar.

## Önbellek istatistikleri {#cache-stats}

Akıcı `HttpCacheManager`, isabet/ıska (hit/miss) istatistiklerini dışa aktarır:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Geliştirici araçlarında veya bir metrik panosunda görüntüleyin.

## React Query uyumluluğu {#react-query-parity}

netron-react'in QueryCache API'si üst düzeyde kasıtlı olarak TanStack
Query ile uyumludur — daha önce React Query kullandıysanız zihinsel model
doğrudan aktarılır. Farklar şunlardır:

- Önbellek anahtarı serbest biçimli değil, `[service, method, args]` şeklindedir.
- Ham `fetch` yerine netron-browser tarafından desteklenir.
- `useService` / `useQuery` kancaları (hook) üzerinden abone olunur; biçim aynıdır.

## En iyi uygulamalar {#best-practices}

- Çoğu okuma sorgusu için **`staleTime` ≥ 30 sn** kullanın — gereksiz
  yeniden getirmeleri önler.
- Panolar ve yönetim yüzeyleri için **`refetchOnWindowFocus: true`** kullanın —
  bir sekmeye geri dönüldüğünde veriyi taze tutar.
- Hızlı geri bildirim veren mutasyonlar için **İyimser güncellemeler**
  kullanın — ancak sunucudaki gerçek durumla birleşmek için tamamlandığında
  mutlaka geçersiz kılın.
- Mutasyonlardan sonra **mümkün olan en geniş anlamlı anahtarla geçersiz kılın** —
  bir kullanıcı oluşturduktan sonra `['users']` anahtarını geçersiz kılmak
  `list` + `count` + `getUser` çağrılarını da kapsar.
- **React dışı istemciler için etiketleri kullanın** — anahtar kalıplarına
  göre akıl yürütmesi daha kolaydır.
- **Mutasyon çağrılarını önbelleklemeyin.** `delete` / `update` asla
  önbellekten okumamalıdır.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Her yerde `staleTime: 0` kullanmak.** Önbelleklemeyi anlamsızlaştırır;
  her bağlanmada (mount) yeniden getirme yapılır.
- **`cacheTime: Infinity` kullanmak.** Önbellek sınırsız büyür; sayfa
  yenilendikten sonraki ilk çağrı zaten soğuktur.
- **Birden fazla bileşenden manuel önbellek yazımı yapmak.** Geçersiz kılma
  kullanın; manuel yazımlar zamanla tutarsızlaşır.
- **Sayfalanmış listeleri sayfaya duyarlı anahtarlar olmadan önbelleklemek.**
  `[users, list, {page: 1}]` ve `[users, list, {page: 2}]` ayrı anahtarlar
  olmalıdır.
- **Her tuş vuruşundan sonra geçersiz kılmak.** Debounce uygulayın veya
  `onBlur` olayına taşıyın.

## Ayrıca bkz. {#see-also}

- [Tarayıcı istemcisi](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — akıcı `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Çoklu arka uç](./multi-backend.md) — arka uçlar arasında paylaşılan önbellek
