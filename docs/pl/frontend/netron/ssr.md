---
sidebar_position: 11
id: "pl/frontend/netron/ssr"
slug: "/pl/docs/frontend/netron/ssr"
title: "Renderowanie po stronie serwera (SSR)"
description: "Renderowanie po stronie serwera — dehydratacja i hydratacja, bezpieczeństwo hydratacji."
locale: "pl"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "f460542f8c553049"
---

# Renderowanie po stronie serwera (SSR) {#ssr}

netron-react obsługuje renderowanie po stronie serwera (SSR), serializując obiekt QueryCache na serwerze i wykonując jego rehydratację po stronie klienta.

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
    const baseUrl =
      typeof window !== 'undefined'
        ? new URL('/api', window.location.origin).href
        : process.env.API_URL!;
    const c = new NetronReactClient({
      url: baseUrl,
      transport: 'http',
    });
    c.hydrate(dehydratedState);    // populate cache immediately for first render
    return c;
  });

  return (
    <NetronProvider client={client} dehydratedState={dehydratedState}>
      <Outlet />
    </NetronProvider>
  );
}
```

Metoda `dehydrate()` na serwerze zwraca migawkę pamięci podręcznej w postaci zwykłego obiektu (synchronicznie — bez `await`). Wywołanie `client.hydrate(dehydratedState)` wypełnia pamięć podręczną przed pierwszym renderowaniem, natomiast przekazanie `dehydratedState` do `<NetronProvider>` steruje wartością `useHydration().isHydrating` i chroni hydratację przed resetowaniem zakresu zapytań (bez tego propsa `useHydration().isHydrating` pozostaje równe `false`).

## Semantyka hydratacji {#hydration-semantics}

Po hydratacji:
- Zapytania w pamięci podręcznej pochodzące z serwera **nie** są pobierane ponownie przy montowaniu komponentu (dopóki nie staną się nieaktualne zgodnie z `staleTime`). Typ `DehydratedState` pomija `QueryRead`, a `hydrate()` inicjalizuje każdy wpis wartościami `lastReadRevision: 0` oraz `isReadConfirmed: false` — shydratowane migawki SSR nigdy nie deklarują potwierdzenia odczytu po stronie klienta.
- Subskrypcje nie są przenoszone — są one nawiązywane ponownie po stronie klienta.
- Stan mutacji nie podlega dehydratacji (ma charakter lokalny dla danego żądania).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

Hook `useHydration()` zwraca obiekt `{ isHydrating, markHydrated }` (`HydrationContextValue`), a nie wartość logiczną. Gdy renderowanie po stronie klienta musi **rozgałęziać się** w zależności od tego, czy hydratacja została zakończona, zdestrukturyzuj właściwość `isHydrating`:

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

Jest to przydatne dla każdego interfejsu użytkownika zależnego od stanu dostępnego wyłącznie w przeglądarce (localStorage, `window.matchMedia` itp.) — renderuj `null` do momentu zakończenia hydratacji, aby uniknąć rozbieżności między SSR a klientem.

## Strumieniowe SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

W przypadku strumieniowania najlepiej otaczać sekcje powiązane z danymi granicami `<Suspense>`; przekazanie `{ suspense: true }` do `useQuery` zapewnia płynną integrację.

## Dehydratacja na poziomie użytkownika {#per-user-dehydration}

Dla danych wymagających uwierzytelnienia używaj pamięci podręcznej o zasięgu pojedynczego żądania. W przypadku usługi nadrzędnej (upstream), która akceptuje uwierzytelnianie bearer, umieść token w kliencie HTTP wykonującym wywołanie. Bazowy adres URL usługi nadrzędnej przechowuj w zaufanej konfiguracji serwera.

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

Na stronie umieszczaj wyłącznie dane, do których otrzymania użytkownik wysyłający żądanie jest uprawniony.

## Wykluczanie zapytań z dehydratacji {#excluding-queries-from-dehydration}

Funkcja `dehydrate()` nie przyjmuje żadnych argumentów — automatycznie poddaje dehydratacji wyłącznie **zakończone powodzeniem** zwykłe zapytania. Zapytania zakończone błędem, będące w trakcie realizacji oraz wszystkie wpisy [`useSensitiveQuery`](./react.md#usesensitivequery) (które podczas SSR zwracają stan bezczynności i znajdują się w prywatnych przestrzeniach nazw pamięci podręcznej) są automatycznie wykluczane, a stan mutacji jest lokalny dla żądania. Aby pominąć w migawce dodatkowe standardowe wpisy pamięci podręcznej, usuń je przed wykonaniem dehydratacji:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Kwestie rozmiaru paczki {#bundle-size-considerations}

Przeglądarka i środowisko SSR korzystają z tego samego punktu wejścia pakietu. Wybór `transport: 'http'` uruchamia ścieżkę HTTP i pozwala uniknąć otwierania gniazda (socket) na serwerze. Rozmiar paczki (bundle) zależy od użytych importów oraz wyniku pracy bundlera.

## Zastrzeżenia {#caveats}

- **Subskrypcje nie są utrzymywane.** Po stronie serwera nie są w ogóle inicjowane; przejmuje je klient.
- **Optymistyczne mutacje** będące w toku w momencie dehydratacji zostają utracone — pozwól im się najpierw zakończyć.
- **Dane wrażliwe na czas** (zegary, komunikaty typu „X minut temu”) wymagają atrybutu `suppressHydrationWarning` na elemencie opakowującym lub renderowania warunkowanego przez `useHydration`.

## Dobre praktyki {#best-practices}

- **Wstępnie pobieraj dane widoczne od razu (above-the-fold).** Nie poddawaj dehydratacji całej aplikacji — wybierz zapytania wypełniające pierwsze renderowanie.
- **Osobny klient na użytkownika.** Nie współdziel instancji klienta serwerowego pomiędzy różnymi żądaniami.
- **`staleTime > 0` dla zapytań poddawanych dehydratacji.** W przeciwnym razie klient natychmiast pobierze dane ponownie, co zaprzepaści sens SSR.
- **`useHydration` dla interfejsu dostępnego tylko w przeglądarce.** Przełącznik motywu, geolokalizacja, flagi funkcji — uzależniaj ich renderowanie od stanu hydratacji.

## Antywzorce {#anti-patterns}

- **Współdzielenie shydratowanej pamięci podręcznej między użytkownikami.** Prowadzi do wycieku danych.
- **Strumieniowanie przez WebSocket na serwerze.** WS nie działa przed hydratacją; pamięć podręczna ulega rehydratacji, ale aktywne subskrypcje startują dopiero po stronie klienta.
- **`client.hydrate()` bez odpowiadającego wstępnego pobrania po stronie serwera.** Pamięć podręczna jest pusta; jedynym efektem jest zbędna złożoność.

## Zobacz także {#see-also}

- [Pamięć podręczna](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — semantyka SSR dla `useQuery`
- [Transporty](./transports.md) — HTTP dla środowisk brzegowych (edge)
