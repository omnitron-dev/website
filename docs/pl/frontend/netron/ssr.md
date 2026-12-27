---
sidebar_position: 11
id: "pl/frontend/netron/ssr"
slug: "/pl/docs/frontend/netron/ssr"
title: "Renderowanie po stronie serwera (SSR)"
description: "Renderowanie po stronie serwera — dehydracja i hydracja (dehydrate / hydrate), bezpieczeństwo hydracji."
locale: "pl"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "01184e44694e36b9"
---

# Renderowanie po stronie serwera (SSR) {#ssr}

netron-react obsługuje renderowanie po stronie serwera poprzez serializację QueryCache na serwerze i ponowną hydrację po stronie klienta.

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

Metoda `dehydrate()` na serwerze zwraca migawkę pamięci podręcznej w postaci zwykłego obiektu (synchronicznie — bez `await`). Metoda `hydrate()` po stronie klienta wypełnia pamięć podręczną nowego klienta na podstawie tej migawki.

## Semantyka hydracji {#hydration-semantics}

Po hydracji:
- Zapytania z pamięci podręcznej serwera **nie** są ponownie pobierane przy montowaniu komponentu
  (dopóki nie staną się nieaktualne zgodnie z `staleTime`).
- Subskrypcje nie są przenoszone — są subskrybowane ponownie po stronie
  klienta.
- Stan mutacji nie podlega dehydracji (jest lokalny dla pojedynczego żądania).

```tsx
useQuery(['users','list', { filter: 'active' }], {
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

Gdy renderowanie po stronie klienta musi **rozgałęziać się** w zależności od tego, czy hydracja została zakończona:

```tsx
import { useHydration } from '@omnitron-dev/netron-react';

function ColorMode() {
  const isHydrated = useHydration();

  // Avoid a hydration mismatch by deferring browser-only state entirely.
  // Reading it above this line would run it on the server too, where
  // `window` does not exist.
  if (!isHydrated) return null;

  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return <Icon name={dark ? 'sun' : 'moon'} />;
}
```

Przydatne w przypadku każdego interfejsu użytkownika zależnego od stanu dostępnego wyłącznie w przeglądarce (localStorage, `window.matchMedia` itp.) — renderuj `null` do momentu zakończenia hydracji, aby uniknąć rozbieżności między SSR a klientem.

## Strumieniowe SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

W przypadku strumieniowania zaleca się umieszczanie granic `<Suspense>` wokół sekcji powiązanych z danymi; przekazanie `{ suspense: true }` do `useQuery` zapewnia płynną integrację.

## Dehydracja per użytkownik {#per-user-dehydration}

Dla uwierzytelnionych danych używaj pamięci podręcznej o zakresie ograniczonym do żądania. W przypadku usługi nadrzędnej (upstream) akceptującej poświadczenia bearer przekaż token do klienta HTTP wykonującego wywołanie. Bazowy adres URL usługi nadrzędnej przechowuj w zaufanej konfiguracji serwera.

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

Na stronie umieszczaj wyłącznie dane, które użytkownik wysyłający żądanie ma prawo otrzymać.

## Wykluczanie zapytań z dehydracji {#excluding-queries-from-dehydration}

Metoda `dehydrate()` nie przyjmuje żadnych argumentów — automatycznie wykonuje dehydrację wyłącznie **zakończonych powodzeniem** zapytań. Zapytania zakończone błędem lub będące w trakcie realizacji są pomijane, dzięki czemu klient ponawia je od nowa, a stan mutacji pozostaje lokalny dla żądania. Aby wrażliwe wpisy nie trafiły do migawki, usuń je z pamięci podręcznej przed wykonaniem dehydracji:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Kwestie rozmiaru paczki (bundle size) {#bundle-size-considerations}

Przeglądarka i SSR korzystają z tego samego punktu wejścia pakietu. Wybranie `transport: 'http'` uruchamia ścieżkę HTTP i zapobiega otwieraniu gniazda (socket) na serwerze. Rozmiar wynikowej paczki zależy od importów oraz konfiguracji bundlera.

## Zastrzeżenia {#caveats}

- **Subskrypcje nie są utrzymywane.** Po stronie serwera nie są one inicjowane; przejmuje je klient.
- **Optymistyczne mutacje** będące w trakcie realizacji w momencie dehydracji zostaną utracone — pozwól im najpierw się zakończyć.
- **Dane wrażliwe na czas** (zegary, komunikaty typu „X minut temu”) wymagają atrybutu `suppressHydrationWarning` na elemencie opakowującym lub renderowania bramkowanego przez `useHydration`.

## Dobre praktyki {#best-practices}

- **Wstępnie pobieraj (prefetch) dane widoczne od razu (above-the-fold).** Nie wykonuj dehydracji całej aplikacji — wybierz zapytania, które wypełniają początkowy widok.
- **Osobny klient dla każdego użytkownika.** Nie używaj ponownie tego samego klienta serwerowego między żądaniami.
- **`staleTime > 0` dla zapytań poddawanych dehydracji.** W przeciwnym razie klient natychmiast pobierze dane ponownie, co zaprzepaści korzyści z SSR.
- **`useHydration` dla interfejsu dostępnego wyłącznie w przeglądarce.** Przełącznik motywu, geolokalizacja, flagi funkcji — uzależnij ich renderowanie od zakończenia hydracji.

## Antywzorce {#anti-patterns}

- **Współdzielenie pamięci podręcznej po dehydracji między użytkownikami.** Prowadzi do wycieku danych.
- **Strumieniowanie WebSocket na serwerze.** WS nie działa przed hydracją; pamięć podręczna zostaje ponownie zhydratowana, ale subskrypcje na żywo uruchamiają się dopiero po stronie klienta.
- **`client.hydrate()` bez odpowiadającego wstępnego pobrania (prefetch) na serwerze.** Pamięć podręczna jest pusta, co oznacza dodanie złożoności bez żadnych korzyści.

## Zobacz także {#see-also}

- [Pamięć podręczna](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — semantyka SSR dla `useQuery`
- [Transporty](./transports.md) — HTTP dla środowisk brzegowych (edge runtimes)
