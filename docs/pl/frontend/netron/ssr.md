---
sidebar_position: 11
id: "pl/frontend/netron/ssr"
slug: "/pl/docs/frontend/netron/ssr"
title: "Renderowanie po stronie serwera (SSR)"
description: "Renderowanie po stronie serwera — dehydratacja i hydratacja, bezpieczeństwo hydratacji."
locale: "pl"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "d39da7ff6cfb0f07"
---

# Renderowanie po stronie serwera (SSR) {#ssr}

netron-react obsługuje renderowanie po stronie serwera poprzez serializację obiektu
QueryCache na serwerze i ponowną hydratację po stronie klienta.

## Wzorzec — styl Next.js / Remix {#pattern--nextjs--remix-style}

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

Metoda `dehydrate()` po stronie serwera zwraca migawkę pamięci podręcznej w postaci
zwykłego obiektu (synchronicznie — bez `await`). Metoda `hydrate()` po stronie klienta
wypełnia świeżą pamięć podręczną klienta na podstawie tej migawki.

## Semantyka hydratacji {#hydration-semantics}

Po hydratacji:
- Zapytania zapisane w pamięci podręcznej serwera **nie** są ponownie pobierane przy montowaniu komponentu
  (dopóki nie staną się nieaktualne zgodnie z `staleTime`). `DehydratedState` pomija `QueryRead`,
  a `hydrate()` inicjalizuje każdy wpis z `lastReadRevision: 0` oraz
  `isReadConfirmed: false` — zhydratowane migawki SSR nigdy nie potwierdzają odczytu
  po stronie klienta.
- Subskrypcje nie są przenoszone — są one nawiązywane ponownie po stronie
  klienta.
- Stan mutacji nie podlega dehydratacji (jest lokalny dla żądania).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

Funkcja `useHydration()` zwraca `{ isHydrating, markHydrated }` (`HydrationContextValue`),
a nie wartość logiczną. Gdy renderowanie po stronie klienta musi **rozgałęziać się** w zależności od tego,
czy hydratacja została zakończona, zdestrukturyzuj `isHydrating`:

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

Jest to przydatne dla dowolnego interfejsu użytkownika zależnego od stanu dostępnego wyłącznie w przeglądarce (localStorage,
`window.matchMedia` itp.) — zwracaj `null` do momentu zakończenia hydratacji, aby
uniknąć rozbieżności między SSR a klientem.

## Strumieniowe SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

W przypadku strumieniowania preferuj granice `<Suspense>` wokół sekcji powiązanych
z danymi; przekaż `{ suspense: true }` do `useQuery`, a zintegruje się to
bezproblemowo.

## Dehydratacja na poziomie użytkownika {#per-user-dehydration}

Dla uwierzytelnionych danych używaj pamięci podręcznej o zasięgu żądania. W przypadku usługi nadrzędnej,
która akceptuje poświadczenia typu bearer, umieść token w kliencie HTTP wykonującym
wywołanie. Bazowy adres URL usługi nadrzędnej przechowuj w zaufanej konfiguracji serwera.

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

Do strony dołączaj wyłącznie dane, które użytkownik wysyłający żądanie może otrzymać.

## Wykluczanie zapytań z dehydratacji {#excluding-queries-from-dehydration}

Funkcja `dehydrate()` nie przyjmuje żadnych argumentów — automatycznie poddaje dehydratacji
wyłącznie **zakończone powodzeniem** zwykłe zapytania. Zapytania zakończone błędem lub będące w trakcie wykonywania oraz wszystkie
wpisy [`useSensitiveQuery`](./react.md#usesensitivequery) (które podczas SSR pozostają w stanie bezczynności
i znajdują się w prywatnych przestrzeniach nazw pamięci podręcznej) są automatycznie wykluczane,
a stan mutacji jest lokalny dla żądania. Aby pominąć w migawce dodatkowe zwykłe wpisy pamięci podręcznej,
usuń je przed dehydratacją:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Kwestie rozmiaru paczki {#bundle-size-considerations}

Przeglądarka i SSR korzystają z tego samego punktu wejścia pakietu. Wybór
`transport: 'http'` uruchamia ścieżkę HTTP i pozwala uniknąć otwierania gniazda na serwerze.
Rozmiar paczki zależy od importów i wyniku działania bundlera.

## Zastrzeżenia {#caveats}

- **Subskrypcje nie są utrwalane.** Po stronie serwera nie są
  uruchamiane; klient przejmuje ich obsługę.
- **Mutacje optymistyczne** będące w trakcie wykonywania w momencie dehydratacji zostają
  utracone — pozwól im najpierw się zakończyć.
- **Dane zależne od czasu** (zegary, „X minut temu”) wymagają
  atrybutu `suppressHydrationWarning` na elemencie opakowującym lub
  renderowania bramkowanego przez `useHydration`.

## Dobre praktyki {#best-practices}

- **Wstępne pobieranie danych widocznych bez przewijania (above-the-fold).** Nie poddawaj dehydratacji całej
  aplikacji — wybierz zapytania, które wypełniają początkowy widok.
- **Klienci przypisani do użytkownika.** Nie używaj ponownie tego samego klienta po stronie serwera
  między żądaniami.
- **`staleTime > 0` dla zapytań po dehydratacji.** W przeciwnym razie
  klient natychmiast pobierze dane ponownie, niwecząc sens SSR.
- **`useHydration` dla interfejsu dostępnego tylko w przeglądarce.** Przełącznik motywu, geolokalizacja,
  flagi funkcji — bramkuj je.

## Antywzorce {#anti-patterns}

- **Współdzielenie pamięci podręcznej po dehydratacji między użytkownikami.** Powoduje wyciek danych.
- **Strumieniowanie przez WebSocket na serwerze.** WS nie działa
  przed hydratacją; pamięć podręczna przechodzi rehydratację, ale aktywne subskrypcje
  uruchamiają się dopiero po stronie klienta.
- **`client.hydrate()` bez odpowiadającego wstępnego pobrania na serwerze.** Pamięć
  podręczna jest pusta; dodajesz złożoność bez żadnej korzyści.

## Zobacz także {#see-also}

- [Pamięć podręczna](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — semantyka SSR dla `useQuery`
- [Transporty](./transports.md) — HTTP dla środowisk brzegowych
