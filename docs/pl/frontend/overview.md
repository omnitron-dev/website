---
sidebar_position: 1
id: "pl/frontend/overview"
slug: "/pl/docs/frontend/overview"
title: "Przegląd frontendu"
description: "Trzy pakiety obejmujące wszystko po stronie przeglądarki w aplikacji Titan."
locale: "pl"
canonicalId: "frontend/overview"
canonicalSha256: "7be3ba5e6bfd9848"
---

# Przegląd frontendu {#frontend-overview}

> **Serwerowy** Netron działa wewnątrz samego Titan
> (`@omnitron-dev/titan/netron`, w tym wszystkie cztery
> transporty). Ta sekcja dotyczy **strony przeglądarki**.

Pakiety po stronie przeglądarki:

| Pakiet | Rola | Framework | Rozmiar |
| ------- | ---- | --------- | ---- |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | Transport RPC (HTTP + WebSocket), middleware, uwierzytelnianie, pula wielu backendów | **Niezależny od frameworka** — czysty JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | Hooki Reacta, pamięć podręczna zapytań/mutacji, strażnicy uwierzytelniania, devtools | **Tylko React** — opcjonalna warstwa na bazie netron-browser | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | System projektowy: komponenty MUI v9, bloki, układy, formularze, hooki | **Tylko React** (MUI v9 wymaga Reacta) — opcjonalny | Zależy od wybranych komponentów i zależności peer; nieużywane moduły są odrzucane |

`netron-browser` działa wszędzie. Pakiety `netron-react` + `prism` dodaj
**wyłącznie** w aplikacjach React. W przypadku Vue / Svelte / Solid / Angular / Lit
korzystaj bezpośrednio z `netron-browser` i opakowuj wywołania w prymitywy
reaktywności swojego frameworka.

## Jak współpracują {#how-they-compose}

```mermaid
flowchart LR
  Comp["React component<br/>built with Prism"]
  Hook["netron-react hook<br/>(useQuery / useService)"]
  Client["netron-browser<br/>NetronClient"]
  Wire["HTTP / WebSocket"]
  Server["Titan @Service / @Public"]

  Comp --> Hook --> Client --> Wire --> Server
```

Typowy ekran:

```tsx
import { DataGridBlock } from '@omnitron-dev/prism/blocks';
import { useService } from '@omnitron-dev/netron-react';

type User = { id: string; email: string; role: string };
interface UserService {
  list(): Promise<User[]>;
}

function UsersPage() {
  const users = useService<UserService>('users');
  const { data, isLoading, error } = users.list.useQuery([]);
  if (error) return <p role="alert">{error.message}</p>;
  return (
    <DataGridBlock<User>
      rows={data ?? []}
      loading={isLoading}
      columns={[
        { field: 'email', headerName: 'Email', flex: 1 },
        { field: 'role', headerName: 'Role' },
      ]}
    />
  );
}
```

Trzy pakiety, jeden ekran, zero generowania kodu.

## Typowanie end-to-end {#end-to-end-types}

Nie ma pliku schematu, etapu generowania kodu ani ręcznej synchronizacji.
Źródłem prawdy jest kompilator TypeScript:

```typescript
// Shared package — the contract:
export interface UsersService {
  findById(id: string): Promise<User | null>;
}

// Browser — type flows through:
const users = useService<UsersService>('users');
const { data } = users.findById.useQuery([id]);
//      ^? User | null | undefined
```

Zmiana sygnatury metody po stronie serwera powoduje błąd kompilacji
we wszystkich miejscach wywołania w tym samym przebiegu `tsc`.

## Konfiguracja aplikacji od zera {#wiring-an-app-from-scratch}

```tsx
import { NetronReactClient, NetronProvider }       from '@omnitron-dev/netron-react';
import { AuthenticationClient, MemoryTokenStorage } from '@omnitron-dev/netron-browser';
import { AuthProvider }                             from '@omnitron-dev/netron-react/auth';
import { PrismProvider, ProviderStack }             from '@omnitron-dev/prism/core';
import { RouterProvider }                           from 'react-router-dom';

const auth = new AuthenticationClient({ storage: new MemoryTokenStorage() });
const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL,
  transport: 'http',
  auth:      { client: auth },
});

// signIn calls the project's authentication service and returns an AuthResult.
function App() {
  return (
    <ProviderStack
      providers={[
        [NetronProvider, { client }],
        [AuthProvider, { client: auth, onLogin: signIn }],
        [PrismProvider, { defaultSettings: { mode: 'dark' } }],
      ]}
    >
      <RouterProvider router={router} />
    </ProviderStack>
  );
}
```

Router renderuje wybraną stronę wewnątrz providerów sieciowych, uwierzytelniania oraz motywu. `useService` wywołuje usługi udostępniane przez podłączony backend. API uwierzytelniania to `login` / `logout`
(z `useAuth()`) wraz ze strażnikami tras `<AuthGuard>` / `<GuestGuard>` /
`<RoleGuard>` / `<PermissionGuard>` — pełny opis interfejsu znajdziesz w
[netron-react / Uwierzytelnianie](./netron/auth.md).

## Obsługa wielu backendów od ręki {#multi-backend-out-of-the-box}

Komunikujesz się z wieloma serwerami Netron? Zamień `NetronProvider` na
`MultiBackendProvider`:

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

<MultiBackendProvider client={client}>
  <Outlet />
</MultiBackendProvider>

// In components:
const users = useBackendService<UserService>('auth', 'users');
```

→ [netron-react / Wiele backendów](./netron/react.md#multi-backend-support).

## Co gdzie się znajduje {#what-lives-where}

| Czego potrzebujesz… | Po co sięgnąć |
| --------- | --------- |
| Motyw, kolory, typografia | `@omnitron-dev/prism/theme` |
| Szkielet dashboardu / uwierzytelniania / tabeli danych | `@omnitron-dev/prism/blocks` |
| Układ z paskiem bocznym i górnym | `@omnitron-dev/prism/layouts` |
| Card / Table / Drawer / pole formularza | `@omnitron-dev/prism` lub `@omnitron-dev/prism/components` |
| Formularze oparte na schemacie | `@omnitron-dev/prism/forms` |
| Trwały stan UI (otwarty pasek boczny, tryb ciemny) | `@omnitron-dev/prism/state` |
| Zwykłe hooki Reacta (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Bezpieczne typowo wywołanie RPC wewnątrz komponentu | `useService` z `@omnitron-dev/netron-react` |
| Dane na żywo przez WebSocket | `useSubscription` z `@omnitron-dev/netron-react` |
| Przepływ logowania + strażnicy tras | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Konfiguracja wielu backendów | `MultiBackendProvider` z `@omnitron-dev/netron-react` |
| Surowy klient RPC (bez Reacta) | `createClient` z `@omnitron-dev/netron-browser` |
| Synchronizacja uwierzytelniania między kartami | `AuthenticationClient` z `@omnitron-dev/netron-browser` |
| Pamięć podręczna, ponawianie prób, wyłącznik (circuit breaker) | `@omnitron-dev/netron-browser` (płynny interfejs HTTP) / `@omnitron-dev/netron-http-core` |

## Strategia paczkowania (bundle) {#bundle-strategy}

| Etap | Cel paczki (bundle) |
| ----- | ----------- |
| Pierwsze renderowanie (ekran logowania) | Załadowanie ekranu logowania i jego providerów |
| Szkielet po uwierzytelnieniu | Dodanie układu dashboardu i współdzielonej nawigacji po zalogowaniu |
| Strona dla konkretnej trasy | Leniwe ładowanie przez `React.lazy()` i pomiar wygenerowanych chunków tras |
| Wykresy / edytor / mapy | Ładowanie silników i stylów razem z trasami, które z nich korzystają |

Nazwane importy z głównego punktu wejścia oraz `@omnitron-dev/prism/components`
odrzucają nieużywane moduły. Publiczne podścieżki takie jak `components/card`,
`components/chart`, `components/map`, `components/editor` oraz
`components/emoji-picker` są również dostępne do jawnego komponowania i leniwego
ładowania. Publiczne są wyłącznie zadeklarowane eksporty; nie ma mapowania
wieloznacznego (wildcard) dla każdego katalogu źródłowego.

W razie potrzeby zaimportuj udokumentowany plik wejściowy CSS każdego komponentu.
CSS pozostaje w wynikowej paczce produkcyjnej. Kontrola archiwum pakietu weryfikuje,
że prosty odbiorca komponentu `Card` nie zatrzymuje opcjonalnych silników oraz że
wybrane zależności kalendarza, mapy i arkuszy stylów pozostają na miejscu. Nie
stanowi to gwarancji rozmiaru dla całej aplikacji: mierz żądania początkowe,
chunki tras i współdzielone zależności peer w rzeczywistym buildzie produkcyjnym.

## Przykład produkcyjny {#production-reference}

Konsola Omnitron (`apps/omnitron/webapp/`) jest w całości zbudowana
z tych trzech pakietów. Około 20 stron, obsługa wielu backendów, pełne RBAC,
subskrypcje w czasie rzeczywistym, devtools — zobacz mapę tras w
[Konsola](../omnitron/console.md).

## Czytaj dalej {#read-on}

- [Prism](./prism/index.md) — szczegółowy opis systemu projektowego
- [netron-browser](./netron/browser.md) — klient transportowy
- [netron-react](./netron/react.md) — hooki Reacta
