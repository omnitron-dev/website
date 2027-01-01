---
sidebar_position: 8
id: "de/frontend/netron/multi-backend"
slug: "/de/docs/frontend/netron/multi-backend"
title: "Mehrere Backends"
description: "Ein Frontend, viele Netron-Server – Routing, Hooks und Komponenten."
locale: "de"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "bac53ce269ea8dc1"
---

# Mehrere Backends {#multi-backend}

Wenn die Anwendung mit mehreren Netron-Backends kommuniziert – typisch für eine Fan-out-Architektur –, erstellen Sie einen Client für alle Backends und übergeben ihn an `MultiBackendProvider`.

Aus der Struktur dieses Clients ergeben sich zwei Punkte, die Sie vor den Beispielen kennen sollten. Die Backends liegen hinter **einer einzigen `baseUrl` und werden über Pfade getrennt** – also ein Gateway mit `/auth`, `/media`, `/streams` darunter, nicht ein Client pro Hostname. Außerdem erstellt der Provider den Client nicht selbst: Er nimmt einen von Ihnen erstellten Client entgegen, weshalb derselbe Client ohne eine zweite Konfiguration auch außerhalb von React (in einem Worker, einem SSR-Durchlauf oder einem Test) verwendet werden kann.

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

Ein String-Muster gleicht per **Präfix** ab, nicht als Glob – siehe [Routing-Muster](#routing-patterns). Ein Aufruf, auf den nichts zutrifft, geht an `defaultBackend`; es wird kein Fehler ausgelöst.

## Standard-Backend {#default-backend}

`defaultBackend` ist das Ziel für alles, was nicht explizit geroutet wird, und in der Praxis erforderlich – ohne diese Angabe wird das erste Backend in der Konfiguration verwendet, wodurch der Fallback von der Reihenfolge der Schlüssel abhängt.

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

Alles, was keinem Muster entspricht, wird an `defaultBackend` geleitet. Das ist nützlich, wenn die meisten Services auf einem Backend liegen und nur wenige ausgelagert sind.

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

`useBackendService(backend, service)` adressiert ein Backend explizit; das Pattern-Matching des Routers wird dabei umgangen. Wenn `autoConnect: true` an `useBackend` oder `useBackendService` übergeben wird, stoppt der automatische Verbindungsaufbau, falls für dieses Backend bereits ein Verbindungsablehnungsfehler (`backendState?.error`) protokolliert wurde. Das verhindert endlose Wiederverbindungsschleifen; rufen Sie nach einer Ablehnung explizit `connect()` auf, um es erneut zu versuchen.

## Geroutetes `useService` {#routed-useservice}

Wenn Sie die geroutete Form verwenden, ermittelt der Router das Backend anhand des Service-Namens:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Die Router-basierte Form wird empfohlen – Komponenten müssen nicht wissen, auf welchem Backend ein Service läuft; die Routing-Konfiguration bildet den Vertrag.

## Hooks pro Backend {#per-backend-hooks}

| Hook | Zweck |
| ---- | ----- |
| `useBackend(name)` | Den typisierten Backend-Client nach Namen abrufen |
| `useBackendConnectionState(name)` | Verbindungszustand pro Backend |
| `useBackendService(backend, service)` | Typisierter Service von einem bestimmten Backend |
| `useBackendQuery(backend, query)` | Query gegen ein bestimmtes Backend |
| `useBackendMutation(backend, mutation)` | Mutation gegen ein bestimmtes Backend |
| `useAllBackendsConnected()` | True genau dann, wenn alle Backends verbunden sind |
| `useAnyBackendConnected()` | True genau dann, wenn mindestens ein Backend verbunden ist |
| `useMultiBackendContext()` / `useMultiBackend()` | Vollständiger Kontextwert (fortgeschritten; `useMultiBackend` ist ein Alias; sichere nullable Varianten `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` sowie rohe Kontexte `MultiBackendContext` / `MultiBackendConnectionContext` werden ebenfalls exportiert) |
| `useMultiBackendConnectionState()` | Verbindungszustände aller Backends |

(`@omnitron-dev/netron-react/hooks` exportiert außerdem Standardkontext-Hook-Aliase: `useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault` und `useServiceDefault`.)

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

Verwenden Sie `RequireAllBackends` oder `RequireAnyBackend`, um jedes Backend im Provider zu prüfen. Für eine benannte Teilmenge übergeben Sie `backends` und `requireAll` an `MultiBackendConnectionAware`. Dessen Kinder werden gerendert, sobald die gewählte Bedingung erfüllt ist, wenn Sie einen Fallback für den getrennten Zustand angeben.

## Authentifizierung pro Backend {#per-backend-auth}

Das Feld `auth` eines Backends akzeptiert entweder einen bereits erstellten `AuthenticationClient` oder `AuthOptions`, damit der Client selbst einen erstellt:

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

Das Weglassen von `auth` sorgt dafür, dass ein Backend ohne Authentifizierung genutzt wird; es gibt kein `auth: false`.

Teilen Sie einen `AuthenticationClient` nur dann zwischen Backends, wenn diese dieselben Zugangsdaten akzeptieren. Ordnen Sie getrennten Identitäten separate Clients zu. Das Beispiel hält das Token im Arbeitsspeicher. Verwenden Sie einen expliziten `LocalTokenStorage`-Adapter, wenn die Anwendung Browser-Persistenz benötigt.

## Health Checks {#health-checks}

`BackendPool` – die Schicht unter dem Client – kann seine Backends regelmäßig prüfen: `enableHealthChecks` (standardmäßig aus) und `healthCheckInterval` (30s). Was Sie damit erhalten, ist **Observability, keine automatische Umschaltung**.

Nichts innerhalb der Bibliothek liest das resultierende Flag aus: `invoke(backend, service, method)` erhält den Backend-Namen vom Aufrufer, sodass es keine Routing-Entscheidung gibt, die ein Health-Ergebnis ändern könnte. Die einzigen Konsumenten sind die öffentlichen Methoden `getHealthyBackends()` / `getUnhealthyBackends()` – nützlich für eine Statusanzeige und der richtige Ansatzpunkt, um eine eigene Ausfallbehandlung zu implementieren.

Es gibt daher weder eine `failover`-Map noch eine `onUnhealthy`-Richtlinie oder eine Request-Queue. Ein Aufruf an ein ausgefallenes Backend schlägt fehl wie jeder andere Aufruf auch.

### Ein benanntes Backend leeren (Draining) {#draining-a-named-backend}

Um neue RPCs an ein bestimmtes Backend während einer Wartung oder Abschaltung zu pausieren, während laufende Aufrufe noch abgeschlossen werden dürfen, starten Sie es mit `draining: true` oder rufen Sie `client.setBackendDraining('core', true)` auf und prüfen Sie `client.getBackendStatus('core')` (`BackendAdmission`: `{ draining, inFlight }`):

- Neue Aufrufe (auch über zuvor bezogene Service-Proxys) werden sofort mit `TitanError` (`ErrorCode.SERVICE_UNAVAILABLE`, `details: { draining: true }`) abgelehnt, HTTP-Auth-/Netzwerk-Retries stoppen und das Backend wird aus `getHealthyBackends()` sowie `ServiceRouter.isBackendAvailable()` ausgeschlossen.
- Benannte Services werden **niemals** auf ein anderes Backend umgeleitet.
- `removeBackend` und `updateBackend` ziehen den vorherigen Pool-Eintrag sofort zurück, bevor auf `destroy()` gewartet wird, damit gehaltene Proxys nicht auf einem Ersatz-Backend mit demselben Namen wieder geöffnet werden können (`updateBackend` behält `draining` bei, sofern `config.draining` nicht angegeben wird).

### WebSocket-Subscriptions unter `MultiBackendProvider` {#multi-backend-subscriptions}

Wenn Sie [`useSubscription`](./react.md#usesubscription--live-data) innerhalb von `MultiBackendProvider` verwenden, übergeben Sie `backend: '<ws-backend-name>'` mit Verweis auf ein WebSocket-fähiges Backend (erforderlich unter `MultiBackendProvider`, verboten unter einem Single-Backend-`NetronProvider`). Wenn dieses Backend verzögert initialisiert wird, hängt sich die Subscription automatisch beim ersten `connect` an.

:::note{title="Auf dem Server hat dieselbe Option eine andere Bedeutung"}
Das Multi-Backend von `@omnitron-dev/titan` routet tatsächlich anhand des Health-Status – es überspringt als fehlerhaft markierte Backends und verfügt über einen Circuit Breaker. Derselbe Optionsname in zwei Paketen desselben Monorepos, wobei die Browser-Variante keinerlei Routing-Entscheidung trifft.
:::

## Gemeinsamer Cache {#shared-cache}

Die Query-Engine des Providers besitzt einen einzigen `QueryCache`, der über alle Backends hinweg geteilt wird und durch `cacheOptions` (`MultiBackendQueryEngineConfig`, erweitert `QueryLimits` mit Standardwert `16` für `maxConcurrent` und `256` für `maxQueued`) begrenzt ist. Cache-Schlüssel unterscheiden Einträge – kodieren Sie das Backend in den Schlüssel (z. B. `['auth', 'users', 'getUser', 'u_42']`), wenn derselbe Service-Name auf mehr als einem Backend existiert.

`MultiBackendProvider` abonniert `client.onQueryScopeChange` (beobachtet konfigurierte `AuthenticationClient`-Instanzen und Änderungen an der Backend-Konfiguration) und akzeptiert außerdem eine explizite `cacheScope?: string | number`-Prop für Grenzen auf Anwendungsebene (etwa Mandant, Organisation oder Berechtigungsrevision – übergeben Sie niemals Tokens). Sobald sich entweder der Auth-Scope oder `cacheScope` ändert, erstellt der Provider eine frische `MultiBackendQueryEngine`, ohne Transportverbindungen zu trennen oder neu zu öffnen (`pendingConnections` und die Transport-Zuständigkeit bleiben strikt an `client` gebunden).

Backend-übergreifende Invalidierung – der überbrückte Client invalidiert über den gemeinsamen Cache:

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

Für Vanilla-JS / Web-Worker / SSR:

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

Um ein Backend über seinen Namen statt über das Routing zu erreichen, liefert `client.backend('media')` den zugehörigen `BackendClient`. Der Import von `createMultiBackendClient` / `MultiBackendClient` aus `@omnitron-dev/netron-browser/client/multi-backend` (oder `BackendClient` aus `@omnitron-dev/netron-browser/client/backend`) verzögert das Laden des Transports, sodass beim ersten `connect()` / `invoke()` nur das konfigurierte HTTP- oder WebSocket-Client-Modul dynamisch importiert wird; dabei wird gleichzeitige Initialisierung geteilt und ausstehende Importe werden verworfen (`DOMException('Backend disconnected', 'AbortError')`), falls zuvor `disconnect()` oder `destroy()` ausgeführt wird. Die Konstruktor-Identität bleibt über Root, `/client`, `/client/backend` und `/client/multi-backend` hinweg erhalten. `BackendPool` – die Schicht darunter – ist ausschließlich die Registry: `get(name)`, `connect(name)`, `connectAll()`, ohne eigenes Routing.

`MultiBackendProvider` verwendet genau denselben Client – das Routing liegt im Client, der Provider ergänzt lediglich die React-Subscription-Anbindung. Durch diese Trennung funktioniert der obige Client unverändert in einem Worker oder einem SSR-Durchlauf.

## Routing-Muster {#routing-patterns}

Kein Glob. Ein String-Muster gleicht per **Präfix** (oder exakt) ab; für alles Ausdrucksstärkere dient ein `RegExp`. Muster werden in Array-Reihenfolge geprüft und der erste Treffer gewinnt – die Länge spielt keine Rolle.

| Muster | Passt auf | Passt nicht auf |
| ------ | --------- | --------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | exakt diesen Namen und alles, was damit beginnt | — |

`'users.*'`, `'*.public'` und `'**'` sind hier gewöhnliche Strings: `*` hat keine Sonderbedeutung, sodass `'users.*'` nur auf einen Service passt, der buchstäblich `users.*…` heißt. Für „alles andere“ setzen Sie `defaultBackend` – das ist der Fallback, und er greift immer dann, wenn weder eine explizite Zuordnung noch ein Muster gepasst hat.

Auflösungsreihenfolge: `routing.services` (exakt, gewinnt sofort) → `routing.patterns` (der Reihe nach) → `defaultBackend`.

Es gibt keine Funktionsform: `routing` nimmt `services` und `patterns` entgegen, und ein `RegExp`-Muster ist der Ausweg für alles, was ein Präfix nicht ausdrücken kann.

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

Es handelt sich um einen direkten Durchreich-Re-Export mit identischem Verhalten zum `MultiBackendProvider` von `@omnitron-dev/netron-react` – binden Sie `<PrismProvider>` für Prism-Theming und -Einstellungen separat ein.

## Best Practices {#best-practices}

- **Ein `MultiBackendProvider` pro App**, eingebunden an der Wurzel.
- **Die Routing-Konfiguration ist der Vertrag.** Komponenten sollten nicht wissen müssen, welches Backend sie ansprechen.
- **Backend-Grenzen an fachlichen Zuständigkeiten ausrichten.** Teilen Sie nicht willkürlich auf; teilen Sie, wenn sich Skalierung, Zuständigkeit oder Lebenszyklus tatsächlich unterscheiden.
- **Gemeinsamer `AuthenticationClient`** über Backends hinweg in Fan-out-Architekturen.
- **`RequireBackendConnection`** für Routen, die ein bestimmtes aktives Backend voraussetzen – eine Fail-fast-UX ist besser als ein rätselhafter Ladezustand.
- **Behandeln Sie ein ausgefallenes Backend dort, wo Sie darauf reagieren können.** Der Client leitet nicht von einem fehlerhaften Backend weg, daher braucht eine Komponente, die einen Ausfall überstehen muss, ihren eigenen Fallback.

## Anti-Patterns {#anti-patterns}

- **`MultiBackendProvider` pro Route.** Verliert das Teilen von Verbindungen und Cache; baut bei jedem Routenwechsel die Verbindung neu auf.
- **`AuthenticationClient` pro Backend** in einer Fan-out-Architektur. Mehrere Instanzen, nicht übereinstimmende Tokens, und ein Sign-out wird nicht weitergegeben.
- **Ein Catch-all-Muster.** Es gibt keinen Glob, mit dem man eines schreiben könnte, und `defaultBackend` ist bereits der Fallback.
- **Fest einkodierte Backend-Namen in Komponenten.** Nutzen Sie `useService` (geroutet), damit Komponenten transportagnostisch bleiben.

## Siehe auch {#see-also}

- [netron-react](./react.md) — Single-Backend-Entsprechungen
- [Auth-Manager](./auth.md) — gemeinsame Authentifizierung über Backends hinweg
- [Caching](./caching.md) — gemeinsamer Cache über Backends hinweg
- [Transports](./transports.md) — Transport pro Backend
