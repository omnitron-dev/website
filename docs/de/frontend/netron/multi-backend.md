---
sidebar_position: 8
id: "de/frontend/netron/multi-backend"
slug: "/de/docs/frontend/netron/multi-backend"
title: "Mehrere Backends"
description: "Ein Frontend, viele Netron-Server – Routing, Hooks und Komponenten."
locale: "de"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "57ad42965d2df352"
---

# Mehrere Backends {#multi-backend}

Wenn Ihre Anwendung mit mehreren Netron-Backends kommuniziert – wie es in einer Fan-out-Architektur typisch ist –, erstellen Sie einen gemeinsamen Client für alle Backends und übergeben diesen an `MultiBackendProvider`.

Aus dem Aufbau dieses Clients ergeben sich zwei wichtige Eigenschaften, die Sie vor den Beispielen kennen sollten. Die Backends liegen hinter **einer gemeinsamen `baseUrl`, getrennt nach Pfad** – also einem Gateway mit `/auth`, `/media` und `/streams` darunter, statt eines eigenen Clients pro Hostname. Außerdem erstellt der Provider den Client nicht selbst, sondern übernimmt eine von Ihnen erzeugte Instanz. Deshalb lässt sich derselbe Client ohne eine zweite Konfiguration auch außerhalb von React verwenden (etwa in einem Worker, beim SSR-Durchlauf oder in Tests).

## Einrichtung {#setup}

```tsx
import {
  createMultiBackendClient,
  type MultiBackendClientEvent,
} from '@omnitron-dev/netron-browser/client/multi-backend';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
    reports: { path: '/reports', transport: 'http' },
  },
  defaultBackend: 'auth',
  routing: {
    services: { objects: 'media', transforms: 'media' },
    patterns: [
      { pattern: 'users',    backend: 'auth' },
      { pattern: 'sessions', backend: 'auth' },
      { pattern: /^events\./, backend: 'streams' },
    ],
  },
});

function App({ workspaceRevision }: { workspaceRevision: string }) {
  return (
    <MultiBackendProvider
      client={client}
      autoConnect
      cacheScope={workspaceRevision}
      cacheOptions={{ maxConcurrent: 16, maxQueued: 256 }}
    >
      <Outlet />
    </MultiBackendProvider>
  );
}
```

Ein String-Muster vergleicht anhand des **Präfixes**, nicht als Glob – siehe [Routing-Muster](#routing-patterns). Ein Aufruf, auf den kein Muster zutrifft, geht an `defaultBackend` und löst keinen Fehler aus.

## Standard-Backend {#default-backend}

In `defaultBackend` landet alles, wofür keine explizite Routing-Regel greift, und in der Praxis ist diese Angabe erforderlich – ohne sie wird das erste Backend in der Konfiguration verwendet, wodurch der Fallback von der Reihenfolge der Schlüssel abhängt.

```tsx
const client = createMultiBackendClient({
  baseUrl: '/api',
  backends: {
    main:  { path: '/main' },
    media: { path: '/media' },
  },
  defaultBackend: 'main',
  routing: { services: { objects: 'media' } },
});
```

Alles, was keinem Muster entspricht, wird an `defaultBackend` geleitet. Das ist besonders nützlich, wenn die meisten Services auf einem Haupt-Backend liegen und nur einzelne ausgelagert wurden.

## Service-Hooks pro Backend {#per-backend-service-hooks}

```tsx
import { useBackendService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([userId]);
  return data ? <div>{data.email}</div> : null;
}

function MediaPreview({ id }: { id: string }) {
  const media = useBackendService<MediaService>('media', 'objects');
  const { data } = media.getMetadata.useQuery([id]);
  return data ? <img src={data.thumbnailUrl} /> : null;
}
```

`useBackendService(backend, service)` spricht ein Backend explizit an; der Musterabgleich des Routers wird dabei umgangen. Wenn `autoConnect: true` an `useBackend` oder `useBackendService` übergeben wird, stoppt der automatische Verbindungsaufbau, sobald für dieses Backend bereits ein Verbindungsablehnungsfehler (`backendState?.error`) vorliegt. Das verhindert endlose Wiederverbindungsschleifen; rufen Sie nach einer Ablehnung explizit `connect()` auf, um es erneut zu versuchen.

## Geroutetes `useService` {#routed-useservice}

Wenn Sie die geroutete Variante verwenden, ermittelt der Router das zuständige Backend anhand des Service-Namens:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Die routerbasierte Variante wird empfohlen – Komponenten müssen so nicht wissen, auf welchem Backend ein Service läuft; die Routing-Konfiguration bildet den Vertrag.

## Hooks pro Backend {#per-backend-hooks}

| Hook | Zweck |
| ---- | ----- |
| `useBackend(name)` | Typisierten Backend-Client anhand seines Namens abrufen |
| `useBackendConnectionState(name)` | Verbindungsstatus eines einzelnen Backends |
| `useBackendService(backend, service)` | Typisierter Service eines bestimmten Backends |
| `useBackendQuery(backend, query)` | Query gegen ein bestimmtes Backend ausführen |
| `useBackendMutation(backend, mutation)` | Mutation gegen ein bestimmtes Backend ausführen |
| `useAllBackendsConnected()` | Genau dann `true`, wenn alle Backends verbunden sind |
| `useAnyBackendConnected()` | Genau dann `true`, wenn mindestens ein Backend verbunden ist |
| `useMultiBackendContext()` / `useMultiBackend()` | Vollständiger Kontextwert (für fortgeschrittene Anwendungsfälle; `useMultiBackend` ist ein Alias; die sicheren nullable Varianten `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` sowie die Rohkontexte `MultiBackendContext` / `MultiBackendConnectionContext` werden ebenfalls exportiert) |
| `useMultiBackendConnectionState()` | Verbindungsstatus aller Backends |

(`@omnitron-dev/netron-react/hooks` exportiert außerdem die Standardkontext-Hook-Aliase
`useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`,
`useMutationDefault`, `useSubscriptionDefault` und `useServiceDefault`.)

## Verbindungsabhängiges Rendering {#connection-aware-rendering}

```tsx
import {
  BackendConnectionAware, BackendStatus, MultiBackendConnectionAware, RequireBackendConnection,
} from '@omnitron-dev/netron-react';

function Operations() {
  return (
    <>
      <RequireBackendConnection backend="media" fallback={<MediaOffline />}>
        <UploadForm />
      </RequireBackendConnection>
      <BackendConnectionAware backend="reports" connecting={<Spinner />}
        disconnected={<OfflineBanner />} error={(cause, retry) => <ErrorCard error={cause} onRetry={retry} />}>
        <Reports />
      </BackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth', 'media']} requireAll disconnected={<OfflineBanner />}>
        <Dashboard />
      </MultiBackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth-primary', 'auth-backup']} requireAll={false} disconnected={<OfflineBanner />}>
        <SignInButton />
      </MultiBackendConnectionAware>
      <BackendStatus backend="streams" showError />
    </>
  );
}
```

Verwenden Sie `RequireAllBackends` oder `RequireAnyBackend`, um alle Backends im Provider zu prüfen. Für eine benannte Teilmenge übergeben Sie `backends` und `requireAll` an `MultiBackendConnectionAware`. Die Kindkomponenten werden gerendert, sobald die gewählte Bedingung erfüllt ist, wenn Sie einen Fallback für den getrennten Zustand angeben.

## Authentifizierung pro Backend {#per-backend-auth}

Die Option `auth` eines Backends akzeptiert entweder einen bereits erstellten `AuthenticationClient` oder `AuthOptions`, damit der Client selbst eine Instanz erzeugt:

```tsx
import { AuthenticationClient, createMultiBackendClient } from '@omnitron-dev/netron-browser';

const jwtAuth = new AuthenticationClient();

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:   { path: '/auth',   auth: jwtAuth },
    public: { path: '/public' },          // omit `auth` — no credentials sent
  },
  defaultBackend: 'auth',
});
```

Um ein Backend ohne Authentifizierung zu betreiben, lassen Sie `auth` einfach weg; eine Option `auth: false` existiert nicht.

Teilen Sie einen `AuthenticationClient` nur dann zwischen Backends, wenn diese dieselben Zugangsdaten akzeptieren. Weisen Sie unterschiedlichen Identitäten separate Clients zu. Das Beispiel hält das Token im Arbeitsspeicher. Nutzen Sie einen expliziten `LocalTokenStorage`-Adapter, wenn Ihre Anwendung Persistenz im Browser benötigt.

## Health-Checks {#health-checks}

`BackendPool` – die Schicht unterhalb des Clients – kann den Zustand seiner Backends regelmäßig abfragen: über `enableHealthChecks` (standardmäßig deaktiviert) und `healthCheckInterval` (30 s). Dadurch erhalten Sie **Beobachtbarkeit, keine automatische Umschaltung**.

Nichts innerhalb der Bibliothek wertet das resultierende Flag aus:
`invoke(backend, service, method)` erhält den Backend-Namen direkt vom Aufrufer, sodass ein Health-Ergebnis keine Routing-Entscheidung beeinflussen kann. Abgerufen wird der Status ausschließlich über die öffentlichen Methoden `getHealthyBackends()` / `getUnhealthyBackends()` – praktisch für eine Statusanzeige und als Ausgangspunkt, falls Sie eine eigene Ausweichstrategie implementieren möchten.

Entsprechend existiert keine `failover`-Zuordnung, keine `onUnhealthy`-Richtlinie und keine Anfrage-Warteschlange. Ein Aufruf an ein ausgefallenes Backend schlägt genauso fehl wie jeder andere Aufruf.

:::note{title="Dieselbe Option bedeutet auf dem Server etwas anderes"}
Die Multi-Backend-Implementierung von `@omnitron-dev/titan` routet tatsächlich anhand des Gesundheitszustands – sie überspringt als fehlerhaft markierte Backends und verfügt über einen Circuit Breaker. Derselbe Optionsname, zwei Pakete im selben Monorepo, wobei die Browser-Variante keinerlei Routing-Entscheidung trifft.
:::

## Gemeinsamer Cache {#shared-cache}

Die Query-Engine des Providers verwaltet einen einzigen `QueryCache`, der von allen Backends gemeinsam genutzt und durch `cacheOptions` begrenzt wird (`MultiBackendQueryEngineConfig`, welches `QueryLimits` um `maxConcurrent` mit Standardwert `16` und `maxQueued` mit Standardwert `256` erweitert). Cache-Schlüssel unterscheiden die Einträge – nehmen Sie das Backend in den Schlüssel auf (z. B. `['auth', 'users', 'getUser', 'u_42']`), wenn derselbe Service-Name auf mehr als einem Backend existiert.

`MultiBackendProvider` abonniert `client.onQueryScopeChange` (wobei konfigurierte `AuthenticationClient`-Instanzen sowie Änderungen an der Backend-Konfiguration überwacht werden) und akzeptiert zusätzlich eine explizite Prop `cacheScope?: string | number` für anwendungsseitige Abgrenzungen (wie Mandant, Organisation oder Berechtigungsrevision – übergeben Sie hier niemals Tokens). Ändert sich entweder der Auth-Scope oder `cacheScope`, erstellt der Provider eine neue `MultiBackendQueryEngine`, ohne Transportverbindungen zu trennen oder neu aufzubauen (`pendingConnections` und die Transport-Zuständigkeit bleiben strikt an `client` gebunden).

Backend-übergreifende Invalidierung – der verknüpfte Client invalidiert über den gemeinsamen Cache:

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  return (
    <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
      Refresh users everywhere
    </Button>
  );
}
```

## Backend-Pool (ohne React) {#backend-pool-no-react}

Für Vanilla-JS, Web-Worker oder SSR:

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// One gateway, several backends behind it — the model is a shared origin
// with a path per backend, not a client per host. That is what makes one
// auth client, one middleware chain and one set of shared options apply
// across all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  defaultBackend: 'auth',
  routing: {
    // Explicit mappings win over patterns.
    services: { objects: 'media' },
    // A string pattern is a PREFIX, not a glob — 'users' matches
    // `users`, `users.admin`, `usersLegacy`. Use a RegExp when you need
    // more than that.
    patterns: [
      { pattern: 'users',        backend: 'auth' },
      { pattern: /^events\./,    backend: 'streams' },
    ],
  },
});

const users = client.service<UserService>('users');
const user = await users.getUser('u_42');   // routed to 'auth'
```

Um ein Backend direkt über seinen Namen statt über das Routing anzusprechen, liefert `client.backend('media')` den zugehörigen `BackendClient`. Der Import von `createMultiBackendClient` / `MultiBackendClient` aus `@omnitron-dev/netron-browser/client/multi-backend` (oder von `BackendClient` aus `@omnitron-dev/netron-browser/client/backend`) verzögert das Laden des Transports, sodass erst beim ersten `connect()` / `invoke()` ausschließlich das konfigurierte HTTP- oder WebSocket-Client-Modul dynamisch importiert wird. Gleichzeitige Initialisierungen werden dabei geteilt und ausstehende Importe verworfen (`DOMException('Backend disconnected', 'AbortError')`), falls zuvor `disconnect()` oder `destroy()` ausgeführt wird. Die Konstruktor-Identität bleibt über den Root-Export sowie `/client`, `/client/backend` und `/client/multi-backend` hinweg erhalten. `BackendPool` – die darunterliegende Schicht – dient ausschließlich als Registry: `get(name)`, `connect(name)`, `connectAll()`, ohne eigenes Routing.

`MultiBackendProvider` übernimmt genau denselben Client – das Routing steckt im Client, während der Provider die Anbindung an React-Subscriptions ergänzt. Dank dieser Trennung funktioniert der obige Client unverändert in einem Worker oder bei einem SSR-Durchlauf.

## Routing-Muster {#routing-patterns}

Kein Glob. Ein String-Muster greift per **Präfix** (oder exakt); für ausdrucksstärkere Regeln kommt ein `RegExp` zum Einsatz. Die Muster werden in der Reihenfolge des Arrays geprüft und der erste Treffer gewinnt – die Länge des Musters spielt keine Rolle.

| Muster | Passt auf | Passt nicht auf |
| ------ | --------- | --------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | exakt diesen Namen sowie alles, was damit beginnt | — |

`'users.*'`, `'*.public'` und `'**'` sind hier gewöhnliche Strings: `*` hat keine Sonderbedeutung, sodass `'users.*'` ausschließlich auf einen Service passt, der buchstäblich mit `users.*` beginnt. Für „alles Übrige“ setzen Sie `defaultBackend` – das ist der Fallback und greift immer dann, wenn weder eine explizite Zuordnung noch ein Muster gepasst hat.

Auflösungsreihenfolge: `routing.services` (exakter Treffer, gewinnt sofort) → `routing.patterns` (der Reihe nach) → `defaultBackend`.

Eine Funktionsform gibt es nicht: `routing` akzeptiert `services` und `patterns`, und ein `RegExp`-Muster dient als Ausweg für alles, was sich nicht über ein Präfix ausdrücken lässt.

```typescript
routing: {
  patterns: [
    { pattern: /^Auth/,  backend: 'auth' },
    { pattern: /^Media/, backend: 'media' },
  ],
},
defaultBackend: 'default',
```

## Prism-Integration {#prism-integration}

`@omnitron-dev/prism/netron` re-exportiert `MultiBackendProvider` direkt aus `@omnitron-dev/netron-react` (zusammen mit `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` und den Netron-Hooks) als einheitliche Import-Oberfläche neben den UI- und Auth-Guard-Komponenten von Prism:

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl:        '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

Dabei handelt es sich um einen direkten Re-Export mit identischem Verhalten zum `MultiBackendProvider` aus `@omnitron-dev/netron-react` – binden Sie `<PrismProvider>` für Prism-Theming und -Einstellungen separat ein.

## Bewährte Praktiken {#best-practices}

- **Ein `MultiBackendProvider` pro App**, eingebunden an der Wurzel der Anwendung.
- **Die Routing-Konfiguration ist der Vertrag.** Komponenten sollten nicht wissen müssen, welches Backend sie ansprechen.
- **Backend-Grenzen an fachlichen Bereichen ausrichten.** Teilen Sie Backends nicht willkürlich auf, sondern nur dort, wo sich Skalierung, Zuständigkeit oder Lebenszyklus tatsächlich unterscheiden.
- **Gemeinsamer `AuthenticationClient`** über alle Backends hinweg in Fan-out-Architekturen.
- **`RequireBackendConnection`** für Routen, die ein bestimmtes aktives Backend voraussetzen – eine schnelle Fehlererkennung in der UX ist besser als unklare Ladezustände.
- **Ausfälle eines Backends dort behandeln, wo Sie darauf reagieren können.** Der Client routet nicht automatisch von einem fehlerhaften Backend weg; eine Komponente, die einen solchen Ausfall überstehen muss, benötigt daher einen eigenen Fallback.

## Anti-Patterns {#anti-patterns}

- **Eigener `MultiBackendProvider` pro Route.** Dadurch gehen gemeinsame Verbindungen und der Cache verloren; bei jedem Routenwechsel erfolgt ein erneuter Verbindungsaufbau.
- **Separater `AuthenticationClient` pro Backend** in einer Fan-out-Architektur. Dies führt zu mehreren Instanzen, inkonsistenten Tokens und dazu, dass sich eine Abmeldung nicht auf alle Backends auswirkt.
- **Ein Catch-all-Muster.** Es gibt keine Glob-Syntax, mit der sich ein solches schreiben ließe, und `defaultBackend` übernimmt bereits die Rolle des Fallbacks.
- **Hartcodierte Backend-Namen in Komponenten.** Verwenden Sie `useService` (geroutet), damit Komponenten unabhängig vom konkreten Transport bleiben.

## Siehe auch {#see-also}

- [netron-react](./react.md) – Entsprechungen für einzelne Backends
- [Auth-Manager](./auth.md) – gemeinsame Authentifizierung über Backends hinweg
- [Caching](./caching.md) – gemeinsamer Cache über Backends hinweg
- [Transporte](./transports.md) – Transport pro Backend
