---
sidebar_position: 8
id: "de/frontend/netron/multi-backend"
slug: "/de/docs/frontend/netron/multi-backend"
title: "Mehrere Backends"
description: "Ein Frontend, viele Netron-Server – Routing, Hooks und Komponenten."
locale: "de"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "654edd3a933c7fb5"
---

# Mehrere Backends {#multi-backend}

Wenn Ihre Anwendung mit mehreren Netron-Backends kommuniziert – typisch für eine Fan-out-Architektur –, erstellen Sie einen Client für alle Backends gemeinsam und übergeben ihn an `MultiBackendProvider`.

Aus der Struktur dieses Clients ergeben sich zwei wichtige Punkte, die Sie vor den Beispielen kennen sollten. Die Backends liegen hinter **einer gemeinsamen `baseUrl`, getrennt durch Pfade** – also ein Gateway mit `/auth`, `/media` und `/streams` darunter, und nicht ein eigener Client pro Hostname. Zudem erstellt der Provider den Client nicht selbst, sondern übernimmt eine von Ihnen erzeugte Instanz. Deshalb lässt sich derselbe Client auch außerhalb von React (in einem Worker, einem SSR-Durchlauf oder einem Test) ohne zweite Konfiguration verwenden.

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

Ein String-Muster vergleicht per **Präfix**, nicht als Glob – siehe [Routing-Muster](#routing-patterns). Ein Aufruf, auf den kein Muster zutrifft, geht an `defaultBackend`; es wird kein Fehler geworfen.

## Standard-Backend {#default-backend}

`defaultBackend` ist das Ziel für alle nicht gerouteten Aufrufe und in der Praxis erforderlich – ohne diese Angabe wird das erste Backend aus der Konfiguration verwendet, wodurch der Fallback von der Reihenfolge der Schlüssel abhängt.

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

Alles, was nicht zugeordnet wird, landet bei `defaultBackend`. Das ist praktisch, wenn die meisten Services auf einem Haupt-Backend laufen und nur wenige ausgelagert sind.

## Backend-spezifische Service-Hooks {#per-backend-service-hooks}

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

`useBackendService(backend, service)` spricht ein Backend explizit an; das Pattern-Matching des Routers wird dabei umgangen. Wenn `autoConnect: true` an `useBackend` oder `useBackendService` übergeben wird, stoppt die automatische Verbindung, sobald dieses Backend bereits einen Verbindungsablehnungsfehler (`backendState?.error`) verzeichnet hat, um endlose Reconnect-Schleifen zu verhindern. Rufen Sie explizit `connect()` auf, um nach einer Ablehnung einen erneuten Versuch zu starten.

## Geroutetes `useService` {#routed-useservice}

Wenn Sie die geroutete Variante nutzen, ermittelt der Router das Backend anhand des Service-Namens:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Die routerbasierte Variante wird empfohlen – Komponenten müssen nicht wissen, auf welchem Backend ein Service liegt; die Routing-Konfiguration bildet den Vertrag.

## Backend-spezifische Hooks {#per-backend-hooks}

| Hook | Zweck |
| ---- | ----- |
| `useBackend(name)` | Typisierten Backend-Client anhand des Namens abrufen |
| `useBackendConnectionState(name)` | Verbindungsstatus eines bestimmten Backends |
| `useBackendService(backend, service)` | Typisierten Service von einem bestimmten Backend abrufen |
| `useBackendQuery(backend, query)` | Query gegen ein bestimmtes Backend ausführen |
| `useBackendMutation(backend, mutation)` | Mutation gegen ein bestimmtes Backend ausführen |
| `useAllBackendsConnected()` | `true`, genau dann wenn alle Backends verbunden sind |
| `useAnyBackendConnected()` | `true`, genau dann wenn mindestens ein Backend verbunden ist |
| `useMultiBackendContext()` | Vollständiger Context-Wert (für fortgeschrittene Anwendungsfälle) |
| `useMultiBackendConnectionState()` | Verbindungsstatus aller Backends |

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

Verwenden Sie `RequireAllBackends` oder `RequireAnyBackend`, um jedes Backend im Provider zu prüfen. Für eine benannte Teilmenge übergeben Sie `backends` und `requireAll` an `MultiBackendConnectionAware`. Wenn Sie einen Fallback für den getrennten Zustand angeben, werden die Kindkomponenten gerendert, sobald die gewählte Bedingung erfüllt ist.

## Authentifizierung pro Backend {#per-backend-auth}

Die Option `auth` eines Backends akzeptiert entweder einen bereits von Ihnen erstellten `AuthenticationClient` oder `AuthOptions`, damit der Client einen erzeugt:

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

Ein Backend bleibt unauthentifiziert, indem `auth` weggelassen wird; eine Option `auth: false` existiert nicht.

Teilen Sie einen `AuthenticationClient` nur dann zwischen Backends, wenn diese dieselben Zugangsdaten akzeptieren. Weisen Sie getrennten Identitäten separate Clients zu. Im Beispiel wird das Token im Speicher gehalten. Verwenden Sie einen expliziten `LocalTokenStorage`-Adapter, wenn die Anwendung Persistenz im Browser benötigt.

## Health-Checks {#health-checks}

`BackendPool` – die Schicht unterhalb des Clients – kann seine Backends regelmäßig abfragen: `enableHealthChecks` (standardmäßig deaktiviert) und `healthCheckInterval` (30 s). Das liefert **Observability, jedoch keine Umschaltung**.

Kein Teil innerhalb der Bibliothek wertet das resultierende Flag aus: `invoke(backend, service, method)` erhält den Backend-Namen vom Aufrufer, sodass es keine Routing-Entscheidung gibt, die ein Health-Ergebnis beeinflussen könnte. Die einzigen Konsumenten sind die öffentlichen Methoden `getHealthyBackends()` und `getUnhealthyBackends()` – nützlich für eine Statusanzeige und als Ansatzpunkt für eine eigene Failover-Logik.

Dementsprechend gibt es weder eine `failover`-Map noch eine `onUnhealthy`-Richtlinie oder eine Request-Warteschlange. Ein Aufruf an ein ausgefallenes Backend schlägt wie jeder andere Aufruf fehl.

:::note{title="Dieselbe Option bedeutet auf dem Server etwas anderes"}
Das Multi-Backend von `@omnitron-dev/titan` routet tatsächlich anhand des Health-Status – es überspringt als fehlerhaft markierte Backends und verfügt über einen Circuit Breaker. Ein Optionsname, zwei Pakete im selben Monorepo – und in der Browser-Variante steuert er keinerlei Routing-Entscheidungen.
:::

## Gemeinsamer Cache {#shared-cache}

Die Query-Engine des Providers verwaltet einen einzigen `QueryCache`, der von allen Backends gemeinsam genutzt wird und durch `cacheOptions` begrenzt ist (`MultiBackendQueryEngineConfig`, erweitert `QueryLimits` mit den Standardwerten `maxConcurrent` = `16` und `maxQueued` = `256`). Cache-Schlüssel unterscheiden die Einträge – kodieren Sie das Backend in den Schlüssel (z. B. `['auth', 'users', 'getUser', 'u_42']`), wenn derselbe Service-Name auf mehr als einem Backend existiert.

`MultiBackendProvider` abonniert `client.onQueryScopeChange` (überwacht konfigurierte `AuthenticationClient`-Instanzen sowie Änderungen an der Backend-Konfiguration) und akzeptiert zusätzlich eine explizite Prop `cacheScope?: string | number` für anwendungsseitige Grenzen (etwa Mandant, Organisation oder Berechtigungsrevision – übergeben Sie niemals Tokens). Ändert sich entweder der Auth-Scope oder `cacheScope`, erstellt der Provider eine neue `MultiBackendQueryEngine`, ohne Transportverbindungen zu trennen oder neu aufzubauen (`pendingConnections` und die Transport-Verwaltung bleiben strikt an `client` gebunden).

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

Für Vanilla JS / Web Worker / SSR:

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

Um ein Backend über seinen Namen statt über das Routing anzusprechen, gibt `client.backend('media')` den zugehörigen `BackendClient` zurück. Der Import von `createMultiBackendClient` / `MultiBackendClient` aus `@omnitron-dev/netron-browser/client/multi-backend` (oder `BackendClient` aus `@omnitron-dev/netron-browser/client/backend`) verzögert das Laden des Transports, sodass erst beim ersten `connect()` / `invoke()` ausschließlich das konfigurierte HTTP- oder WebSocket-Client-Modul dynamisch importiert wird. Gleichzeitige Initialisierungen werden dabei geteilt und ausstehende Importe verworfen (`DOMException('Backend disconnected', 'AbortError')`), falls zuvor `disconnect()` oder `destroy()` ausgeführt wird. Die Konstruktor-Identität bleibt über den Root-Import sowie `/client`, `/client/backend` und `/client/multi-backend` hinweg erhalten. `BackendPool` – die darunterliegende Schicht – dient ausschließlich als Registry: `get(name)`, `connect(name)`, `connectAll()`, ohne eigenes Routing.

`MultiBackendProvider` verwendet genau diesen Client – das Routing steckt im Client, der Provider ergänzt lediglich die React-Anbindung für Subscriptions. Dank dieser Trennung funktioniert der obige Client unverändert auch in einem Worker oder einem SSR-Durchlauf.

## Routing-Muster {#routing-patterns}

Kein Glob. Ein String-Muster prüft per **Präfix** (oder exakt); für alles Ausdrucksstärkere dient ein `RegExp`. Muster werden in Array-Reihenfolge geprüft und der erste Treffer gewinnt – die Länge spielt keine Rolle.

| Muster | Passt auf | Passt nicht auf |
| ------ | --------- | --------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | exakt diesen Namen und alles, was damit beginnt | — |

`'users.*'`, `'*.public'` und `'**'` sind hier gewöhnliche Strings: `*` hat keine Sonderbedeutung, daher trifft `'users.*'` nur auf einen Service zu, der buchstäblich `users.*…` heißt. Für „alles andere“ setzen Sie `defaultBackend` – das ist der Fallback und greift immer dann, wenn weder eine explizite Zuordnung noch ein Muster gegriffen hat.

Auflösungsreihenfolge: `routing.services` (exakt, gewinnt sofort) → `routing.patterns` (der Reihe nach) → `defaultBackend`.

Eine Funktionsform gibt es nicht: `routing` akzeptiert `services` und `patterns`, und ein `RegExp`-Muster ist der Ausweg für alles, was ein Präfix nicht ausdrücken kann.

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

Es handelt sich um einen direkten Re-Export mit identischem Verhalten zum `MultiBackendProvider` aus `@omnitron-dev/netron-react` – binden Sie `<PrismProvider>` für Prism-Theming und -Einstellungen separat ein.

## Best Practices {#best-practices}

- **Ein `MultiBackendProvider` pro App**, eingebunden an der Wurzel der Anwendung.
- **Die Routing-Konfiguration ist der Vertrag.** Komponenten sollten nicht wissen müssen, welches Backend sie ansprechen.
- **Backend-Grenzen an fachlichen Bereichen ausrichten.** Teilen Sie nicht willkürlich auf, sondern nur dort, wo sich Skalierung, Zuständigkeit oder Lebenszyklus tatsächlich unterscheiden.
- **Gemeinsamer `AuthenticationClient`** über alle Backends hinweg in Fan-out-Architekturen.
- **`RequireBackendConnection`** für Routen, die ein bestimmtes aktives Backend voraussetzen – eine schnelle Fehleranzeige in der UX ist besser als ein rätselhafter Ladezustand.
- **Einen Backend-Ausfall dort abfangen, wo Sie darauf reagieren können.** Der Client leitet Aufrufe nicht automatisch von einem fehlerhaften Backend weg; eine Komponente, die den Ausfall überstehen muss, benötigt daher einen eigenen Fallback.

## Anti-Patterns {#anti-patterns}

- **`MultiBackendProvider` pro Route.** Verliert das Teilen von Verbindungen und Cache; baut bei jedem Routenwechsel neue Verbindungen auf.
- **`AuthenticationClient` pro Backend** in einer Fan-out-Architektur. Führt zu mehreren Instanzen, inkonsistenten Tokens und dazu, dass ein Logout nicht propagiert wird.
- **Ein Catch-all-Muster.** Es gibt keine Glob-Syntax dafür, und `defaultBackend` ist bereits der vorgesehene Fallback.
- **Fest codierte Backend-Namen in Komponenten.** Verwenden Sie `useService` (geroutet), damit Komponenten transportagnostisch bleiben.

## Siehe auch {#see-also}

- [netron-react](./react.md) – Single-Backend-Entsprechungen
- [Auth-Manager](./auth.md) – gemeinsame Authentifizierung über Backends hinweg
- [Caching](./caching.md) – gemeinsamer Cache über Backends hinweg
- [Transports](./transports.md) – Transport pro Backend
