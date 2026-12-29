---
sidebar_position: 11
id: "tr/frontend/netron/ssr"
slug: "/tr/docs/frontend/netron/ssr"
title: "Sunucu Taraflı Oluşturma (SSR)"
description: "Sunucu taraflı oluşturma — dehydrate / hydrate, hidrasyon güvenliği."
locale: "tr"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "05d05fa15bc76ea4"
---

# Sunucu Taraflı Oluşturma (SSR) {#ssr}

netron-react, sunucu tarafında QueryCache'i serileştirip istemci tarafında yeniden hidrate ederek sunucu taraflı oluşturmayı destekler.

## Desen — Next.js / Remix tarzı {#pattern--nextjs--remix-style}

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

Sunucunun `dehydrate()` yöntemi, önbelleğin düz nesne (plain-object) anlık görüntüsünü (senkron olarak — `await` olmadan) döndürür. İstemcinin `hydrate()` yöntemi ise yeni istemcinin önbelleğini bu anlık görüntüden doldurur.

## Hidrasyon semantiği {#hydration-semantics}

Hidrasyon sonrasında:
- Sunucudan gelen önbelleğe alınmış sorgular, bileşen bağlandığında (mount) yeniden çekilmez (`staleTime` süresine göre bayatlayana kadar).
- Abonelikler taşınmaz — istemci tarafında yeniden abone olunur.
- Mutasyon durumu dehidrate edilmez (isteğe özeldir).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()`, bir boolean yerine `{ isHydrating, markHydrated }` (`HydrationContextValue`) döndürür. İstemci taraflı oluşturmanın hidrasyonun tamamlanıp tamamlanmadığına göre **dallanması** gerektiğinde `isHydrating` alanını ayrıştırın:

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

Yalnızca tarayıcıya özgü duruma (localStorage, `window.matchMedia` vb.) bağlı olan tüm kullanıcı arayüzü bileşenleri için kullanışlıdır — SSR ile istemci arasındaki uyumsuzluğu önlemek için hidrasyon tamamlanana kadar `null` döndürün.

## Akışlı SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Akışlı oluşturma için veriye bağlı bölümlerin etrafında `<Suspense>` sınırları kullanmayı tercih edin; `useQuery` çağrısına `{ suspense: true }` geçirdiğinizde sorunsuz biçimde entegre olur.

## Kullanıcı bazlı dehidrasyon {#per-user-dehydration}

Kimlik doğrulaması gerektiren veriler için istek kapsamlı bir önbellek kullanın. Bearer kimlik bilgilerini kabul eden bir yukarı akış (upstream) servisi için belirteci, çağrıyı yapan HTTP istemcisine ekleyin. Yukarı akış temel URL'sini güvenilir sunucu yapılandırmasında tutun.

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

## Sorguları dehidrasyon dışında bırakma {#excluding-queries-from-dehydration}

`dehydrate()` hiçbir argüman almaz — yalnızca **başarılı** normal sorguları otomatik olarak dehidrate eder. Hata almış / devam eden sorgular ve tüm [`useSensitiveQuery`](./react.md#usesensitivequery) girdileri (SSR sırasında boşta/idle dönerler ve özel önbellek ad alanlarında yaşarlar) otomatik olarak hariç tutulur; mutasyon durumu ise isteğe özeldir. Ek sıradan önbellek girdilerini anlık görüntünün dışında tutmak için dehidrasyondan önce bunları kaldırın:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Paket boyutu değerlendirmeleri {#bundle-size-considerations}

Tarayıcı ve SSR aynı paket giriş noktasını kullanır. `transport: 'http'` seçimi HTTP yolunu çalıştırır ve sunucuda bir soket açılmasını önler. Paket boyutu, içe aktarmalara ve paketleyici (bundler) çıktısına bağlıdır.

## Önemli noktalar {#caveats}

- **Abonelikler kalıcı değildir.** Sunucu tarafında başlatılmazlar; istemci tarafı devralır.
- Dehidrasyon anında devam eden **iyimser mutasyonlar** kaybolur — önce tamamlanmalarını bekleyin.
- **Zamana duyarlı veriler** (saatler, "X dakika önce" ifadeleri) için kapsayıcı öğede `suppressHydrationWarning` veya `useHydration` ile korunan koşullu oluşturma gerekir.

## En iyi uygulamalar {#best-practices}

- **İlk ekranda görünen (above-the-fold) verileri önceden çekin.** Tüm uygulamayı dehidrate etmeyin — başlangıç görünümünü dolduran sorguları seçin.
- **Kullanıcı bazlı istemciler kullanın.** Sunucu taraflı bir istemciyi istekler arasında yeniden kullanmayın.
- **Dehidrate edilen sorgular için `staleTime > 0` ayarlayın.** Aksi halde istemci veriyi hemen yeniden çeker ve SSR'nin amacını boşa çıkarır.
- **Yalnızca tarayıcıya özgü arayüzler için `useHydration` kullanın.** Tema değiştirici, coğrafi konum, özellik bayrakları — bunları hidrasyon kontrolüne bağlayın.

## Kaçınılması gereken desenler {#anti-patterns}

- **Dehidrate edilmiş bir önbelleği kullanıcılar arasında paylaşmak.** Veri sızıntısına yol açar.
- **Sunucuda WebSocket akışı başlatmak.** WebSocket, hidrasyon öncesinde çalışmaz; önbellek yeniden hidrate edilir ancak canlı abonelikler istemcide başlar.
- **Eşleşen bir sunucu ön çekimi olmadan `client.hydrate()` çağırmak.** Önbellek boştur; boşuna karmaşıklık eklemiş olursunuz.

## Ayrıca bakınız {#see-also}

- [Önbellekleme](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` SSR semantiği
- [Aktarım Katmanları](./transports.md) — uç çalışma zamanları (edge runtimes) için HTTP
