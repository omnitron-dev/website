---
sidebar_position: 11
id: "tr/frontend/netron/ssr"
slug: "/tr/docs/frontend/netron/ssr"
title: "Sunucu Taraflı İşleme (SSR)"
description: "Sunucu taraflı işleme — dehydrate / hydrate, hydration güvenliği."
locale: "tr"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "3682854134d75f40"
---

# Sunucu Taraflı İşleme (SSR) {#ssr}

netron-react, sunucuda QueryCache'i serileştirip istemcide yeniden hydrate
ederek sunucu taraflı işlemeyi (SSR) destekler.

## Örüntü — Next.js / Remix tarzı {#pattern--nextjs--remix-style}

```tsx
// server-side route loader:
export async function loader(req) {
  const client = new NetronReactClient({
    url:       process.env.API_URL,
    transport: 'http',
    ssr:       { enabled: true },
  });
  await client.connect();

  // Prefetch everything the page needs via client.invoke():
  await client.prefetchQuery(['users', 'list', { filter: 'active' }], (signal) =>
    client.invoke('users', 'list', [{ filter: 'active' }], { signal }),
  );
  await client.prefetchQuery(['projects', 'getMine'], (signal) =>
    client.invoke('projects', 'getMine', [], { signal }),
  );

  const dehydratedState = client.dehydrate();

  return { dehydratedState };
}

// client-side root:
function App({ dehydratedState }: { dehydratedState: DehydratedState }) {
  const [client] = useState(() => {
    const c = new NetronReactClient({
      url: new URL('/api', window.location.origin).href,
      transport: 'http',
    });
    c.hydrate(dehydratedState);    // populate cache from server
    return c;
  });

  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

Sunucudaki `dehydrate()` yöntemi önbelleğin düz nesne (plain-object) anlık
görüntüsünü döndürür (senkron olarak — `await` gerekmez). İstemcinin `hydrate()`
yöntemi ise yeni istemcinin önbelleğini bu anlık görüntüden doldurur.

## Hydration semantiği {#hydration-semantics}

Hydration sonrasında:
- Sunucudan gelen önbelleğe alınmış sorgular, bileşen bağlandığında (mount) yeniden
  getirilmez (`staleTime` süresine göre bayatlayana kadar). `DehydratedState`, `QueryRead`
  alanını içermez ve `hydrate()` her girdiyi `lastReadRevision: 0` ve
  `isReadConfirmed: false` değerleriyle başlatır — hydrate edilmiş SSR anlık görüntüleri
  hiçbir zaman istemci taraflı okuma onayı iddiasında bulunmaz.
- Abonelikler aktarılmaz — istemci tarafında yeniden abone olunur.
- Mutasyon durumu dehydrate edilmez (isteğe özeldir).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` bir boolean değil, `{ isHydrating, markHydrated }` (`HydrationContextValue`)
döndürür. İstemci taraflı işlemenin hydration'ın tamamlanıp tamamlanmadığına göre
**dallanması** gerektiğinde `isHydrating` alanını ayrıştırın:

```tsx
import { useHydration } from '@omnitron-dev/netron-react';

function ColorMode() {
  const { isHydrating } = useHydration();

  // Avoid a hydration mismatch by deferring browser-only state while hydrating
  // (or on the server, where `window` does not exist).
  if (isHydrating || typeof window === 'undefined') return null;

  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return <span>{dark ? 'dark' : 'light'}</span>;
}
```

Yalnızca tarayıcıya özgü duruma (localStorage, `window.matchMedia` vb.) bağlı
herhangi bir kullanıcı arayüzü için kullanışlıdır — SSR/istemci uyuşmazlığını
önlemek için hydrate edilene kadar `null` döndürün.

## Akışlı (Streaming) SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Akış (streaming) için veriye bağlı bölümlerin etrafında `<Suspense>` sınırlarını
tercih edin; `useQuery` çağrısına `{ suspense: true }` geçirin, sorunsuz bir şekilde
entegre olacaktır.

## Kullanıcı başına dehydration {#per-user-dehydration}

Kimliği doğrulanmış veriler için istek kapsamlı bir önbellek kullanın. Bearer kimlik
bilgilerini kabul eden bir yukarı akış (upstream) servisi için belirteci (token)
çağrıyı yapan HTTP istemcisine yerleştirin. Yukarı akış temel URL'sini güvenilir
sunucu yapılandırmasında tutun.

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { NetronReactClient } from '@omnitron-dev/netron-react';

async function prefetchWorkspace(apiUrl: string, accessToken: string) {
  const rpc = new HttpClient({
    url: apiUrl,
    redirect: 'error',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const client = new NetronReactClient({ url: apiUrl, transport: 'http' });
  await rpc.connect();
  try {
    await client.prefetchQuery(['workspace', 'current'], () =>
      rpc.invoke('Workspace', 'current', []),
    );
    return client.dehydrate();
  } finally {
    await rpc.disconnect();
  }
}
```

Sayfaya yalnızca isteği yapan kullanıcının almaya yetkili olduğu verileri dahil edin.

## Sorguları dehydration dışında bırakma {#excluding-queries-from-dehydration}

`dehydrate()` hiçbir argüman almaz — yalnızca **başarılı** normal sorguları
otomatik olarak dehydrate eder. Hata almış veya devam eden sorgular ile tüm
[`useSensitiveQuery`](./react.md#usesensitivequery) girdileri (SSR sırasında boşta
döner ve özel önbellek ad alanlarında yaşar) otomatik olarak hariç tutulur ve
mutasyon durumu isteğe özeldir. Ek sıradan önbellek girdilerini anlık görüntünün
dışında tutmak için dehydrate etmeden önce bunları kaldırın:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Paket boyutu değerlendirmeleri {#bundle-size-considerations}

Tarayıcı ve SSR aynı paket giriş noktasını kullanır. `transport: 'http'` seçeneğini
belirlemek HTTP yolunu çalıştırır ve sunucuda soket açılmasını önler. Paket boyutu
içe aktarmalara ve paketleyici (bundler) çıktısına bağlıdır.

## Dikkat edilecek noktalar {#caveats}

- **Abonelikler kalıcı değildir.** Sunucu tarafında başlatılmazlar; devralma işlemini
  istemci yapar.
- Dehydration sırasında devam etmekte olan **iyimser (optimistic) mutasyonlar**
  kaybolur — önce tamamlanmalarını bekleyin.
- **Zamana duyarlı veriler** (saatler, "X dakika önce") kapsayıcı öğede
  `suppressHydrationWarning` veya `useHydration` ile korunan işleme gerektirir.

## En iyi uygulamalar {#best-practices}

- **İlk ekranda görünen (above-the-fold) verileri önceden getirin (prefetch).** Tüm
  uygulamayı dehydrate etmeyin — ilk işlemeyi dolduran sorguları seçin.
- **Kullanıcı başına istemciler kullanın.** Sunucu taraflı bir istemciyi istekler
  arasında yeniden kullanmayın.
- **Dehydrate edilmiş sorgular için `staleTime > 0` ayarlayın.** Aksi takdirde
  istemci hemen yeniden getirme yapar ve SSR'nin amacını boşa çıkarır.
- **Yalnızca tarayıcıya özgü arayüzler için `useHydration` kullanın.** Tema değiştirici,
  coğrafi konum, özellik bayrakları — bunları koruma altına alın.

## Kaçınılması gereken örüntüler {#anti-patterns}

- **Dehydrate edilmiş bir önbelleği kullanıcılar arasında paylaşmak.** Veri sızıntısına yol açar.
- **Sunucuda WebSocket akışı başlatmak.** WS hydration öncesinde çalışmaz; önbellek
  yeniden hydrate edilir ancak canlı abonelikler istemcide başlar.
- **Eşleşen bir sunucu prefetch'i olmadan `client.hydrate()` çağırmak.** Önbellek
  boştur; boşuna karmaşıklık eklemiş olursunuz.

## Ayrıca bakınız {#see-also}

- [Önbellekleme](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` SSR semantiği
- [Aktarım Katmanları](./transports.md) — Edge çalışma zamanları için HTTP
