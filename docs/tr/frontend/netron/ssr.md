---
sidebar_position: 11
id: "tr/frontend/netron/ssr"
slug: "/tr/docs/frontend/netron/ssr"
title: "Sunucu Taraflı İşleme (SSR)"
description: "Sunucu taraflı işleme — dehydrate / hydrate, hidrasyon güvenliği."
locale: "tr"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "d39da7ff6cfb0f07"
---

# Sunucu Taraflı İşleme (SSR) {#ssr}

netron-react, QueryCache'i sunucuda serileştirip istemcide yeniden hidrate ederek sunucu taraflı işlemeyi (SSR) destekler.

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

  // Prefetch everything the page needs:
  const users    = client.service<UserService>('users');
  const projects = client.service<ProjectService>('projects');
  await client.prefetchQuery(['users', 'list', { filter: 'active' }], () => users.list.call({ filter: 'active' }));
  await client.prefetchQuery(['projects', 'getMine'], () => projects.getMine.call());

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

Sunucudaki `dehydrate()`, önbelleğin düz nesne (plain-object) biçiminde bir anlık görüntüsünü döndürür (senkron olarak — `await` gerekmez). İstemcideki `hydrate()` metodu, yeni istemcinin önbelleğini bu anlık görüntüden doldurur.

## Hidrasyon semantiği {#hydration-semantics}

Hidrasyondan sonra:
- Sunucudan önbelleğe alınan sorgular, bileşen bağlandığında (mount) yeniden getirilmez
  (`staleTime` süresine göre bayatlayana kadar). `DehydratedState`, `QueryRead` alanını
  dışarıda bırakır ve `hydrate()` her girdiyi `lastReadRevision: 0` ile
  `isReadConfirmed: false` olarak başlatır — hidrate edilmiş SSR anlık görüntüleri
  hiçbir zaman istemci tarafı okuma onayı iddiasında bulunmaz.
- Abonelikler taşınmaz — istemci tarafında yeniden abone olunur.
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

`useHydration()`, bir boolean değil `{ isHydrating, markHydrated }` (`HydrationContextValue`)
döndürür. İstemci taraflı işlemenin, hidrasyonun tamamlanıp tamamlanmadığına göre **dallanması**
gerektiğinde `isHydrating` değerini ayrıştırın:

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

Yalnızca tarayıcıya özgü duruma (localStorage, `window.matchMedia` vb.) bağlı olan
tüm kullanıcı arayüzleri için kullanışlıdır — SSR/istemci uyuşmazlığını önlemek amacıyla
hidrasyon tamamlanana kadar `null` döndürün.

## Akışlı SSR (Streaming SSR) {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Akış (streaming) için veriye bağlı bölümlerin etrafında `<Suspense>` sınırları
tercih edin; `useQuery` çağrısına `{ suspense: true }` geçin, sorunsuz şekilde
entegre olacaktır.

## Kullanıcı bazlı dehydrate işlemi {#per-user-dehydration}

Kimlik doğrulaması gerektiren veriler için istek kapsamlı (request-scoped) bir önbellek kullanın.
Bearer kimlik bilgilerini kabul eden bir yukarı akış (upstream) servisi için, token'ı çağrıyı
yapan HTTP istemcisine yerleştirin. Yukarı akış temel URL'sini güvenilir sunucu yapılandırmasında tutun.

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

## Sorguları dehydrate işleminden hariç tutma {#excluding-queries-from-dehydration}

`dehydrate()` argüman almaz — otomatik olarak yalnızca **başarılı** normal sorguları
dehydrate eder. Hatalı / devam eden sorgular ile tüm
[`useSensitiveQuery`](./react.md#usesensitivequery) girdileri (SSR sırasında boşta/idle
dönerler ve özel önbellek ad alanlarında yaşarlar) otomatik olarak hariç tutulur ve mutasyon
durumu isteğe özeldir. Ek sıradan önbellek girdilerini anlık görüntünün dışında tutmak için
dehydrate etmeden önce bunları kaldırın:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Paket boyutu değerlendirmeleri {#bundle-size-considerations}

Tarayıcı ve SSR aynı paket giriş noktasını kullanır. `transport: 'http'` seçeneğini
kullanmak HTTP yolunu çalıştırır ve sunucuda bir soket açmaktan kaçınır.
Paket boyutu, içe aktarmalara (imports) ve paketleyici (bundler) çıktısına bağlıdır.

## Dikkat edilmesi gerekenler {#caveats}

- **Abonelikler kalıcı değildir.** Sunucu tarafında başlatılmazlar;
  devralma işlemini istemci yapar.
- Dehydrate anında devam etmekte olan **iyimser mutasyonlar** (optimistic mutations)
  kaybolur — önce tamamlanmalarına izin verin.
- **Zamana duyarlı veriler** (saatler, "X dakika önce") için sarmalayıcı öğede
  `suppressHydrationWarning` kullanılması veya `useHydration` ile koşullandırılmış
  işleme (rendering) yapılması gerekir.

## En iyi uygulamalar {#best-practices}

- **İlk görünüm (above-the-fold) verilerini önceden getirin.** Tüm uygulamayı
  dehydrate etmeyin — yalnızca ilk işlemeyi dolduran sorguları seçin.
- **Kullanıcı bazlı istemciler kullanın.** Sunucu taraflı bir istemciyi istekler
  arasında yeniden kullanmayın.
- **Dehydrate edilmiş sorgular için `staleTime > 0` ayarlayın.** Aksi takdirde
  istemci veriyi hemen yeniden getirerek SSR'ın amacını boşa çıkarır.
- **Yalnızca tarayıcıya özgü arayüzler için `useHydration` kullanın.** Tema değiştirici,
  coğrafi konum, özellik bayrakları (feature flags) — bunları koşullandırın.

## Anti-örüntüler {#anti-patterns}

- **Dehydrate edilmiş bir önbelleği kullanıcılar arasında paylaşmak.** Veri sızıntısına yol açar.
- **Sunucuda WebSocket akışı başlatmak.** WS, hidrasyon öncesinde çalışmaz;
  önbellek yeniden hidrate edilir, ancak canlı abonelikler istemcide başlar.
- **Eşleşen bir sunucu ön getirmesi (prefetch) olmadan `client.hydrate()` çağırmak.**
  Önbellek boştur; boşuna karmaşıklık eklemiş olursunuz.

## Ayrıca bakınız {#see-also}

- [Önbellekleme](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` SSR semantiği
- [Aktarımlar](./transports.md) — Edge çalışma zamanları için HTTP
