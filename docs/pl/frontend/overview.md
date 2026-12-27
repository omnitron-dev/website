---
sidebar_position: 1
id: "pl/frontend/overview"
slug: "/pl/docs/frontend/overview"
title: "Przegląd frontendu"
description: "Trzy pakiety obejmujące wszystko po stronie przeglądarki w aplikacji Titan."
locale: "pl"
canonicalId: "frontend/overview"
canonicalSha256: "f49bd8d3d3386e72"
---

# Przegląd frontendu {#frontend-overview}

> **Serwerowa część** Netron działa wewnątrz samego pakietu Titan
> (`@omnitron-dev/titan/netron`, wraz ze wszystkimi czterema
> transportami). Ta sekcja opisuje **stronę przeglądarkową**.

Pakiety po stronie przeglądarki:

| Pakiet | Rola | Framework | Rozmiar |
| ------- | ---- | --------- | ---- |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | Transport RPC (HTTP + WebSocket), middleware, uwierzytelnianie, pula wielu backendów | **Niezależny od frameworka** — czysty JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | Hooki Reacta, cache zapytań i mutacji, strażnicy uwierzytelniania, devtools | **Tylko React** — opcjonalna warstwa nad netron-browser | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | Design system: komponenty MUI v9, bloki, układy, formularze, hooki | **Tylko React** (MUI v9 jest dla Reacta) — opcjonalny | Zależy od wybranych komponentów i zależności peer; nieużywane moduły są odrzucane |

`netron-browser` działa wszędzie. Dodaj `netron-react` + `prism`
**tylko** w aplikacjach Reactowych. W przypadku Vue / Svelte / Solid / Angular / Lit
użyj bezpośrednio `netron-browser` i owiń wywołania w prymitywy reaktywności
swojego frameworka.

## Jak łączą się ze sobą {#how-they-compose}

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

Trzy pakiety, jeden ekran, bez generowania kodu.

## Typy end-to-end {#end-to-end-types}

Nie ma tu żadnego pliku schematu, kroku generowania kodu ani ręcznej synchronizacji.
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

Zmiana sygnatury metody na serwerze powoduje błąd kompilacji
w każdym miejscu wywołania podczas tego samego przebiegu `tsc`.

## Składanie aplikacji od podstaw {#wiring-an-app-from-scratch}

```tsx
import { NetronReactClient, NetronProvider }   from '@omnitron-dev/netron-react';
import { AuthProvider }                        from '@omnitron-dev/netron-react/auth';
import { PrismProvider, ProviderStack }        from '@omnitron-dev/prism/core';
import { RouterProvider }                      from 'react-router-dom';

const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL,
  transport: 'http',
});

// signIn calls the project's authentication service and returns an AuthResult.
function App() {
  return (
    <ProviderStack
      providers={[
        [NetronProvider, { client }],
        [AuthProvider, { config: { storage: 'memory' }, onLogin: signIn }],
        [PrismProvider, { defaultSettings: { mode: 'dark' } }],
      ]}
    >
      <RouterProvider router={router} />
    </ProviderStack>
  );
}
```

Router renderuje wybraną stronę wewnątrz providerów sieci, uwierzytelniania i motywu. `useService` wywołuje usługi udostępniane przez podłączony backend. API uwierzytelniania to `login` / `logout`
(z `useAuth()`) wraz ze strażnikami tras `<AuthGuard>` / `<GuestGuard>` /
`<RoleGuard>` / `<PermissionGuard>` — pełny opis interfejsu znajdziesz w
[netron-react / Uwierzytelnianie](./netron/auth.md).

## Obsługa wielu backendów w standardzie {#multi-backend-out-of-the-box}

Komunikujesz się z kilkoma serwerami Netron? Zamień `NetronProvider` na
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
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'reports.', backend: 'analytics' },
    ],
  },
});

<MultiBackendProvider client={client}>
  <Outlet />
</MultiBackendProvider>

// In components:
const users = useBackendService<UserService>('auth', 'users');
```

→ [netron-react / Obsługa wielu backendów](./netron/react.md#multi-backend-support).

## Co gdzie się znajduje {#what-lives-where}

| Potrzebujesz… | Sięgnij po |
| --------- | --------- |
| Motyw, kolory, typografia | `@omnitron-dev/prism/theme` |
| Szkielet panelu / uwierzytelniania / siatki danych | `@omnitron-dev/prism/blocks` |
| Układ z paskiem bocznym i górnym | `@omnitron-dev/prism/layouts` |
| Card / Table / Drawer / Pole formularza | `@omnitron-dev/prism` lub `@omnitron-dev/prism/components` |
| Formularze świadome schematu | `@omnitron-dev/prism/forms` |
| Utrwalany stan UI (otwarty pasek boczny, tryb ciemny) | `@omnitron-dev/prism/state` |
| Zwykłe hooki Reacta (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Typowane wywołanie RPC wewnątrz komponentu | `useService` z `@omnitron-dev/netron-react` |
| Dane na żywo przez WebSocket | `useSubscription` z `@omnitron-dev/netron-react` |
| Przepływ logowania + strażnicy tras | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Konfiguracja wielu backendów | `MultiBackendProvider` z `@omnitron-dev/netron-react` |
| Surowy klient RPC (bez Reacta) | `createClient` z `@omnitron-dev/netron-browser` |
| Synchronizacja uwierzytelniania między kartami | `AuthenticationClient` z `@omnitron-dev/netron-browser` |
| Cache, ponawianie prób, circuit breaker | `@omnitron-dev/netron-browser/middleware` |

## Strategia bundlowania {#bundle-strategy}

| Etap | Cel bundla |
| ----- | ----------- |
| Pierwsze renderowanie (ekran logowania) | Załaduj ekran logowania i jego providery |
| Powłoka po uwierzytelnieniu | Dodaj układ panelu i wspólną nawigację po uwierzytelnieniu |
| Strona dla konkretnej trasy | Ładuj leniwie przez `React.lazy()` i mierz wyemitowane chunki tras |
| Wykresy / edytor / mapy | Ładuj silniki i style wraz z trasami, które z nich korzystają |

Nazwane importy z głównego punktu wejścia oraz `@omnitron-dev/prism/components` odrzucają nieużywane
moduły. Publiczne podścieżki, takie jak `components/card`, `components/chart`,
`components/map`, `components/editor` i `components/emoji-picker`, są również
dostępne do jawnego komponowania i leniwego ładowania. Publiczne są wyłącznie zadeklarowane
eksporty; nie ma ogólnego mapowania z każdego katalogu źródłowego.

Importuj udokumentowany plik CSS każdego komponentu, gdy jest to wymagane. CSS pozostaje w
wyniku produkcyjnym. Weryfikacja archiwum pakietu sprawdza, że prosty odbiorca komponentu `Card`
nie zachowuje opcjonalnych silników oraz że wybrane zależności kalendarza, map i
arkuszy stylów pozostają na miejscu. Nie stanowi to gwarancji rozmiaru dla całej aplikacji:
mierz początkowe żądania, chunki tras i współdzielone zależności peer w docelowym
buildzie produkcyjnym.

## Wdrożenie referencyjne {#production-reference}

Omnitron Console (`apps/omnitron/webapp/`) jest zbudowana w całości
z tych trzech pakietów. ~20 stron, obsługa wielu backendów, pełny RBAC,
subskrypcje w czasie rzeczywistym, devtools — zobacz mapę tras w
[Console](../omnitron/console.md).

## Czytaj dalej {#read-on}

- [Prism](./prism/index.md) — szczegółowy opis design systemu
- [netron-browser](./netron/browser.md) — klient transportowy
- [netron-react](./netron/react.md) — hooki Reacta
