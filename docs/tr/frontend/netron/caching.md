---
sidebar_position: 6
id: "tr/frontend/netron/caching"
slug: "/tr/docs/frontend/netron/caching"
title: "Önbellekleme"
description: "LRU önbelleği, stale-while-revalidate, etiket tabanlı geçersiz kılma."
locale: "tr"
canonicalId: "frontend/netron/caching"
canonicalSha256: "e41e5fa6d7a7bd78"
---

# Önbellekleme {#caching}

netron-browser, HTTP yanıtlarını **akıcı HTTP arayüzü** (`HttpCacheManager`) üzerinden önbelleğe alır; netron-react ise React uyumlu aboneliklerle bunun üzerine bir sorgu önbelleği katmanı ekler.

## İki önbellek katmanı {#two-cache-layers}

| Katman | Ne zaman kullanılır |
| ------ | ------------------- |
| **netron-browser akıcı önbelleği** (`HttpCacheManager`) | Vanilla JS / web worker'lar / React dışındaki HTTP istemcileri |
| **netron-react QueryCache** | React uygulamaları — `useQuery` tarafından kullanılır |

Her ikisi de aynı TTL / stale-while-revalidate / etiket geçersiz kılma semantiğini paylaşır. Birini seçin — çift önbellekleme yapmayın.

> Akıcı önbellek, `peer.queryFluentInterface(...)` üzerinden alınan bir serviste çağrı başına isteğe bağlıdır (`.cache(...)`). Temel `createClient()` / `HttpClient` yolu önbellekleme **yapmaz** — `http.caching` / `http.cacheTTL` seçenekleri şu anda etkisizdir.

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
| `staleTime` | `0` | Veri N ms boyunca taze kalır; taze olduğu sürece abonelikte yeniden getirme (refetch) yapılmaz |
| `cacheTime` | `5 * 60_000` | Son abonenin bağlantısı kesildikten (unmount) N ms sonra önbellekten düşürülür |
| `refetchOnMount` | `true` | Bu anahtara abone olan bir bileşen mount edildiğinde yeniden getirir |
| `refetchOnWindowFocus` | `false` | Sekme yeniden odaklandığında yeniden getirir |
| `refetchOnReconnect` | `true` | WS / ağ yeniden bağlandığında yeniden getirir |
| `refetchInterval` | `false` | ms cinsinden periyodik yeniden getirme |
| `enabled` | `true` | `false` olduğunda sorguyu atlar |
| `placeholderData` | — | İlk getirme öncesindeki başlangıç değeri |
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

Argümanlar derin eşitlikle (deep-equal) karşılaştırılır — `{a:1, b:2}` ve `{b:2, a:1}` eşleşir.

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

| Yöntem | Bulunduğu yer | Etki |
| ------ | ------------- | ---- |
| `getQueryCache().get(key)` | önbellek | Abone olmadan önbellekteki veriyi okur |
| `getQueryCache().set(key, data)` | önbellek | Doğrudan önbelleğe yazar ve bu anahtar için devam eden okumaların yerini alır |
| `getQueryCache().setError(key, error)` | önbellek | Sorgu girdisi üzerine açık bir hata durumu kaydeder |
| `invalidateQueries(filters)` | istemci | Önbellekteki değerleri görünür tutarken eşleşen normal ve sonsuz (infinite) sorguları bayat (stale) olarak işaretler; aktif aboneler yeniden getirir (sonsuz sorgular tutulan sayfaları sırayla yeniler ve birlikte işler) |
| `removeQueries(filters)` | istemci | Önbellekten kaldırır |
| `cancelQueries(filters)` | istemci | Filtreyle eşleşen devam eden sorguları iptal eder |
| `prefetchQuery(key, fetcher)` | istemci | Render etmeden önbelleği önceden ısıtır |
| `clear()` | istemci | Her şeyi temizler |

Doğrudan yazma işlemleri (`set`) ve geçersiz kılma, devam eden okumaların yerini alır ve iptal sinyali gönderir; böylece önceki bir istekten geç gelen bir yanıt daha yeni durumun üzerine yazamaz. Normal sorgular ve sonsuz sorgular ayrı önbellek girdileri saklarken, istemci filtre yöntemleri (`invalidateQueries`, `removeQueries`, `cancelQueries`) her ikisini de aynı `QueryFilters` ile eşleştirir.

### Hesap ve izin sınırları {#account-and-permission-boundaries}

Mevcut bir aktarım (transport) üzerindeki kimlik doğrulama bilgilerini değiştirmek, `QueryCache` yapısını otomatik olarak bölümlemez. Kullanıcı değiştirildikten veya erişim iptal edildikten sonra bir hesabın ya da rolün önbelleğe alınmış okumalarının görünmesini önlemek için:

- Önbelleğe alınmış görünümler bir kimlik değişikliğinden sonra yaşamaya devam edebiliyorsa, sorgu anahtarına aktif hesabı veya izin kapsamını ekleyin.
- Çalışma alanı veya yetkilendirme sınırları arasında `keepPreviousData` seçeneğini devre dışı bırakın.
- Oturum kapatma veya hesap değiştirme sırasında `client.clear()` çağırın, yeni bir `NetronReactClient` oluşturun ya da `NetronProvider` / `MultiBackendProvider` bileşenini yeni bir React `key` değeriyle yeniden mount edin.

Önbelleğe alınmış bir değeri fonksiyonel olarak yamamak için önce okuyun, ardından yazın:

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

Fonksiyonel `predicate` biçimi; yaşa, duruma veya herhangi bir özel koşula göre geçersiz kılma yapmanıza olanak tanır.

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

`isStale` sonuç nesnesinde sunulur — bileşenler, stale-while-revalidate çalışırken hafif bir "yenileniyor" göstergesi gösterebilir.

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
1. **İptal et** — devam eden getirme işlemleriyle yarış durumunu (race condition) önlemek için.
2. **Anlık görüntü al** — geri alma (rollback) için.
3. **İyimser yazma** — anında kullanıcı arayüzü geri bildirimi için.
4. **Hata durumunda geri al** — anlık görüntüyü geri yükle.
5. **Tamamlandığında geçersiz kıl** — sunucu gerçeğiyle yeniden senkronize et.

## Etiket tabanlı geçersiz kılma {#tag-based-invalidation}

React dışındaki HTTP istemcileri için peer'a bir `HttpCacheManager` ekleyin ve çağrıları akıcı `.cache({ tags })` üzerinden etiketleyin:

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

Etiketler serbest biçimli dizelerdir — tipik kalıplar:

- `user:<id>` — tek bir kullanıcının sorgularını geçersiz kıl
- `tenant:<id>` — tek bir kiracının (tenant) sorgularını geçersiz kıl
- `entity:<type>` — tek bir koleksiyonu geçersiz kıl
- `feature:<flag>` — bir bayrak (flag) değiştiğinde geçersiz kıl

Tek bir önbellek girdisi birden fazla etiket taşıyabilir; bunlardan herhangi birini geçersiz kılmak girdiyi düşürür. `cache.invalidate()`, kalıp tabanlı geçersiz kılma için bir anahtar `RegExp` ifadesini veya `'prefix*'` dizesini de kabul eder.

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
          () => projects.getProject.call(id),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Kullanıcı bir bağlantının üzerine geldiğinde hedefin verisini önceden getirin; böylece hedef sayfa anında render edilir.

## Önbellek istatistikleri {#cache-stats}

Akıcı `HttpCacheManager`, isabet/ıska (hit/miss) istatistiklerini sunar:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Geliştirici araçlarında veya bir metrik panosunda görüntüleyin.

## React Query uyumluluğu {#react-query-parity}

netron-react'in QueryCache API'si üst düzeyde kasıtlı olarak TanStack Query ile uyumludur — daha önce React Query kullandıysanız zihinsel model doğrudan taşınır. Farklılıklar şunlardır:

- Önbellek anahtarı serbest biçimli değil, `[service, method, args]` şeklindedir.
- Ham fetch yerine netron-browser tarafından desteklenir.
- `useService` / `useQuery` hook'ları aracılığıyla abone olur; aynı yapıdadır.

## En iyi uygulamalar {#best-practices}

- Çoğu okuma sorgusu için **`staleTime` ≥ 30 sn** — gereksiz yeniden getirmeleri önler.
- Panolar ve yönetim ekranları için **`refetchOnWindowFocus: true`** — bir sekmeye geri dönüldüğünde veriyi taze tutar.
- Hızlı geri bildirimli mutasyonlar için **iyimser güncellemeler** — ancak sunucu gerçeğiyle yakınsamak için işlem tamamlandığında (settled) her zaman geçersiz kılın.
- Mutasyonlardan sonra **mantıklı en geniş anahtarla geçersiz kılın** — bir kullanıcı oluşturduktan sonra `['users']` anahtarını geçersiz kılmak `list` + `count` + `getUser` çağrılarını da kapsar.
- React dışındaki istemciler için **etiketleri kullanın** — anahtar kalıplarına göre akıl yürütmesi daha kolaydır.
- **Mutasyon çağrılarını önbelleğe almayın.** `delete` / `update` hiçbir zaman önbellekten okumamalıdır.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Her yerde `staleTime: 0` kullanmak.** Önbelleklemenin amacını ortadan kaldırır; her mount işleminde yeniden getirir.
- **`cacheTime: Infinity`.** Önbellek sınırsız büyür; sayfa yenilendikten sonraki ilk çağrı zaten soğuktur.
- **Birden fazla bileşenden manuel önbellek yazmaları yapmak.** Geçersiz kılma kullanın; manuel yazmalar tutarsızlığa yol açar.
- **Sayfalanmış listeleri sayfa bilgisi içeren anahtarlar olmadan önbelleğe almak.** `[users, list, {page: 1}]` ve `[users, list, {page: 2}]` ayrı anahtarlar olmalıdır.
- **Her tuş vuruşundan sonra geçersiz kılmak.** Debounce uygulayın veya `onBlur` olayına taşıyın.

## Ayrıca bakınız {#see-also}

- [Tarayıcı istemcisi](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — akıcı `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Çoklu arka uç](./multi-backend.md) — arka uçlar arasında paylaşılan önbellek
