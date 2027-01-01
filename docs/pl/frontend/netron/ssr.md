---
sidebar_position: 11
id: "pl/frontend/netron/ssr"
slug: "/pl/docs/frontend/netron/ssr"
title: "Renderowanie po stronie serwera (SSR)"
description: "Renderowanie po stronie serwera — dehydratacja / hydratacja, bezpieczeństwo hydratacji."
locale: "pl"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "3682854134d75f40"
---

# Renderowanie po stronie serwera (SSR) {#ssr}

netron-react obsługuje renderowanie po stronie serwera poprzez serializację
QueryCache na serwerze oraz rehydratację po stronie klienta.

## Wzorzec — w stylu Next.js / Remix {#pattern--nextjs--remix-style}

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

Serwerowa metoda `dehydrate()` zwraca migawkę pamięci podręcznej w postaci
zwykłego obiektu (synchronicznie — bez `await`). Metoda `hydrate()` po stronie
klienta wypełnia świeżą pamięć podręczną klienta na podstawie tej migawki.

## Semantyka hydratacji {#hydration-semantics}

Po hydratacji:
- Zapisane w pamięci podręcznej zapytania z serwera **nie są** ponownie pobierane
  przy montowaniu (dopóki nie staną się nieaktualne zgodnie ze `staleTime`). `DehydratedState`
  pomija `QueryRead`, a `hydrate()` inicjalizuje każdy wpis wartościami `lastReadRevision: 0`
  oraz `isReadConfirmed: false` — zhydratowane migawki SSR nigdy nie potwierdzają
  odczytu po stronie klienta.
- Subskrypcje nie są przenoszone — są subskrybowane ponownie po stronie
  klienta.
- Stan mutacji nie podlega dehydratacji (ma charakter lokalny dla żądania).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` zwraca `{ isHydrating, markHydrated }` (`HydrationContextValue`),
a nie wartość logiczną. Gdy renderowanie po stronie klienta musi **rozgałęzić się**
w zależności od tego, czy hydratacja została zakończona, zdestrukturyzuj `isHydrating`:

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

Jest to przydatne dla każdego interfejsu użytkownika zależnego od stanu dostępnego
wyłącznie w przeglądarce (localStorage, `window.matchMedia` itp.) — renderuj `null`
do czasu zakończenia hydratacji, aby uniknąć rozbieżności między SSR a klientem.

## Strumieniowe SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

W przypadku strumieniowania preferuj granice `<Suspense>` wokół sekcji
powiązanych z danymi; przekaż `{ suspense: true }` do `useQuery`, aby zapewnić
płynną integrację.

## Dehydratacja w kontekście użytkownika {#per-user-dehydration}

W przypadku danych wymagających uwierzytelnienia używaj pamięci podręcznej o zasięgu
pojedynczego żądania. Jeśli usługa nadrzędna akceptuje uwierzytelnianie typu bearer,
umieść token w kliencie HTTP wykonującym wywołanie. Bazowy adres URL usługi
nadrzędnej przechowuj w zaufanej konfiguracji serwera.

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

Dołączaj do strony wyłącznie dane, które użytkownik wysyłający żądanie ma prawo otrzymać.

## Wykluczanie zapytań z dehydratacji {#excluding-queries-from-dehydration}

`dehydrate()` nie przyjmuje argumentów — automatycznie poddaje dehydratacji
wyłącznie **zakończone powodzeniem** zwykłe zapytania. Zapytania zakończone błędem
lub będące w trakcie realizacji oraz wszystkie wpisy [`useSensitiveQuery`](./react.md#usesensitivequery)
(które podczas SSR zwracają stan bezczynności i znajdują się w prywatnych przestrzeniach
nazw pamięci podręcznej) są automatycznie wykluczane, a stan mutacji jest lokalny dla żądania.
Aby pominąć w migawce dodatkowe zwykłe wpisy z pamięci podręcznej, usuń je przed dehydratacją:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Kwestie związane z rozmiarem paczki {#bundle-size-considerations}

Przeglądarka i SSR korzystają z tego samego punktu wejściowego pakietu. Wybór
`transport: 'http'` uruchamia ścieżkę HTTP i pozwala uniknąć otwierania gniazda
na serwerze. Rozmiar paczki zależy od importów oraz wyniku działania bundlera.

## Zastrzeżenia {#caveats}

- **Subskrypcje nie są utrzymywane.** Po stronie serwera nie są
  inicjowane; przejmuje je klient.
- **Optymistyczne mutacje** będące w toku w momencie dehydratacji zostają
  utracone — pozwól im najpierw się zakończyć.
- **Dane zależne od czasu** (zegary, „X minut temu”) wymagają
  atrybutu `suppressHydrationWarning` na elemencie opakowującym lub
  renderowania bramkowanego przez `useHydration`.

## Dobre praktyki {#best-practices}

- **Wstępnie pobieraj dane widoczne bez przewijania (above-the-fold).** Nie poddawaj
  dehydratacji całej aplikacji — wybierz zapytania potrzebne do pierwszego renderowania.
- **Osobni klienci na użytkownika.** Nie używaj ponownie tego samego klienta po stronie
  serwera między żądaniami.
- **`staleTime > 0` dla zapytań poddawanych dehydratacji.** W przeciwnym razie
  klient natychmiast pobierze dane ponownie, niwecząc sens SSR.
- **`useHydration` dla interfejsu dostępnego tylko w przeglądarce.** Przełącznik motywu,
  geolokalizacja, flagi funkcji — bramkuj je.

## Antywzorce {#anti-patterns}

- **Współdzielenie zdehydratowanej pamięci podręcznej między użytkownikami.** Prowadzi do wycieku danych.
- **Strumieniowanie przez WebSocket na serwerze.** WebSocket nie działa
  przed hydratacją; pamięć podręczna ulega rehydratacji, ale subskrypcje na żywo
  uruchamiają się dopiero po stronie klienta.
- **`client.hydrate()` bez odpowiadającego mu wstępnego pobrania na serwerze.** Pamięć
  podręczna jest pusta; dodano jedynie zbędną złożoność.

## Zobacz też {#see-also}

- [Pamięć podręczna](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — semantyka SSR dla `useQuery`
- [Transporty](./transports.md) — HTTP dla środowisk uruchomieniowych edge
