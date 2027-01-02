---
sidebar_position: 8
id: "de/frontend/netron/multi-backend"
slug: "/de/docs/frontend/netron/multi-backend"
title: "Multi-Backend"
description: "Ein Frontend, viele Netron-Server – Routing, Hooks und Komponenten."
locale: "de"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "c4bcf2ed3f196b59"
---

# Multi-Backend {#multi-backend}

Wenn die Anwendung mit mehreren Netron-Backends kommuniziert – typisch für eine
Fan-out-Architektur –, erstellen Sie einen Client für alle Backends und übergeben
ihn an `MultiBackendProvider`.

Aus der Struktur dieses Clients ergeben sich zwei Dinge, die vor den Beispielen
wichtig zu wissen sind. Backends liegen hinter **einer einzigen `baseUrl`, getrennt
nach Pfad** – ein Gateway mit `/auth`, `/media`, `/streams` darunter, nicht ein
Client pro Hostname. Zudem erstellt der Provider den Client nicht selbst: Er
übernimmt einen von Ihnen erstellten Client, weshalb derselbe Client auch außerhalb
von React (in einem Worker, einem SSR-Durchlauf oder einem Test) ohne eine zweite
Konfiguration verwendet werden kann.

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

Ein String-Muster gleicht per **Präfix** ab, nicht als Glob – siehe
[Routing-Muster](#routing-patterns). Ein Aufruf, auf den nichts zutrifft, geht an
`defaultBackend`; es wird kein Fehler ausgelöst.

## Standard-Backend {#default-backend}

Bei `defaultBackend` landet alles, was keinem Routing entspricht, und in der Praxis
ist diese Angabe erforderlich – ohne sie wird das erste Backend in der Konfiguration
verwendet, wodurch der Fallback von der Reihenfolge der Schlüssel abhängt.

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

Alles, was nicht zugeordnet wird, wird an `defaultBackend` geleitet. Das ist
nützlich, wenn die meisten Services auf einem Backend liegen und nur einige wenige
ausgelagert sind.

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

`useBackendService(backend, service)` adressiert ein Backend explizit; der
Musterabgleich des Routers wird dabei umgangen. Wenn `autoConnect: true` an
`useBackend` oder `useBackendService` übergeben wird, stoppt die automatische
Verbindung, sobald dieses Backend bereits einen Verbindungsablehnungsfehler
(`backendState?.error`) verzeichnet hat, um endlose Reconnect-Schleifen zu
verhindern; rufen Sie nach einer Ablehnung explizit `connect()` auf, um es erneut
zu versuchen.

## Geroutetes `useService` {#routed-useservice}

`useService` richtet sich an Single-Backend-Kontexte mit `<NetronProvider>` – ein
Aufruf innerhalb von `<MultiBackendProvider>` schlägt fehl, da
`MultiBackendQueryEngine` kein `invoke()` bereitstellt. Verwenden Sie innerhalb von
`<MultiBackendProvider>` stattdessen `useBackendService(backend, service)` (oder
`useBackendQuery` / `useBackendMutation`), wenn Sie ein bestimmtes Backend
ansprechen, oder holen Sie sich über `useMultiBackend().client.service<T>(name)`
einen vom Router aufgelösten Service-Proxy und übergeben Sie dessen Aufruf an
`useQuery` / `useMutation`:

```tsx
import { useMultiBackend, useQuery } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const { client } = useMultiBackend();
  const users = client.service<UserService>('users');
  const { data } = useQuery({
    queryKey: ['users', 'getUser', userId],
    queryFn: () => users.getUser(userId),
  });
}
```

Das Routing über `client.service<T>()` hält Komponenten von Backend-Namen
entkoppelt – die Routing-Konfiguration bleibt der Vertrag.

## Hooks pro Backend {#per-backend-hooks}

| Hook | Zweck |
| ---- | ----- |
| `useBackend(name)` | Typisierten Backend-Client anhand des Namens abrufen |
| `useBackendConnectionState(name)` | Verbindungsstatus pro Backend |
| `useBackendService(backend, service)` | Typisierter Service von einem bestimmten Backend |
| `useBackendQuery(backend, query)` | Query gegen ein bestimmtes Backend |
| `useBackendMutation(backend, mutation)` | Mutation gegen ein bestimmtes Backend |
| `useAllBackendsConnected()` | True genau dann, wenn alle Backends verbunden sind |
| `useAnyBackendConnected()` | True genau dann, wenn mindestens ein Backend verbunden ist |
| `useMultiBackendContext()` / `useMultiBackend()` | Vollständiger Kontextwert (fortgeschritten; `useMultiBackend` ist ein Alias; die sicheren, nullable Varianten `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` und die Rohkontexte `MultiBackendContext` / `MultiBackendConnectionContext` werden ebenfalls exportiert) |
| `useMultiBackendConnectionState()` | Verbindungsstatus aller Backends |

(`@omnitron-dev/netron-react/hooks` exportiert außerdem
Standardkontext-Hook-Aliase: `useQueryDefault`, `useQueriesDefault`,
`useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault` und
`useServiceDefault`.)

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

Verwenden Sie `RequireAllBackends` oder `RequireAnyBackend`, um jedes Backend im Provider zu prüfen. Für eine benannte Teilmenge übergeben Sie `backends` und `requireAll` an `MultiBackendConnectionAware`. Dessen Kindelemente werden gerendert, sobald die gewählte Bedingung erfüllt ist, wenn Sie einen Fallback für den getrennten Zustand angeben.

## Authentifizierung pro Backend {#per-backend-auth}

Das Feld `auth` eines Backends akzeptiert einen bereits von Ihnen erstellten
`AuthenticationClient` oder `AuthOptions`, damit der Client selbst einen erstellt:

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

Wenn Sie `auth` weglassen, bleibt ein Backend unauthentifiziert; es gibt kein
`auth: false`.

Teilen Sie einen `AuthenticationClient` nur dann zwischen Backends, wenn diese dieselben Zugangsdaten akzeptieren. Weisen Sie getrennten Identitäten separate Clients zu. Das Beispiel hält das Token im Arbeitsspeicher. Verwenden Sie einen expliziten `LocalTokenStorage`-Adapter, wenn die Anwendung Persistenz im Browser erfordert.

## Health Checks {#health-checks}

`BackendPool` – die Schicht unter dem Client – kann seine Backends abfragen:
`enableHealthChecks` (standardmäßig deaktiviert) und `healthCheckInterval` (30s).
Das verschafft Ihnen **Observability, kein Umschalten**.

Nichts innerhalb der Bibliothek liest das resultierende Flag aus:
`invoke(backend, service, method)` erhält den Backend-Namen vom Aufrufer, sodass
es keine Routing-Entscheidung gibt, die ein Health-Ergebnis ändern könnte. Die
einzigen Konsumenten sind die öffentlichen Methoden `getHealthyBackends()` /
`getUnhealthyBackends()` – nützlich für eine Statusanzeige und der richtige
Ansatzpunkt, um eine eigene Ausfallabsicherung zu implementieren.

Es gibt also keine `failover`-Map, keine `onUnhealthy`-Richtlinie und keine
Request-Warteschlange. Ein Aufruf an ein ausgefallenes Backend schlägt fehl wie
jeder andere Aufruf auch.

### Ein benanntes Backend in den Draining-Zustand versetzen {#draining-a-named-backend}

Um neue RPCs an ein bestimmtes Backend während einer Wartung oder
Außerbetriebnahme zu pausieren, während laufende Aufrufe noch abgeschlossen werden
dürfen, starten Sie es mit `draining: true` oder rufen Sie
`client.setBackendDraining('core', true)` auf und prüfen Sie
`client.getBackendStatus('core')` (`BackendAdmission`: `{ draining, inFlight }`):

- Neue Aufrufe (einschließlich über zuvor bezogene Service-Proxys) werden sofort
  mit `TitanError` (`ErrorCode.SERVICE_UNAVAILABLE`, `details: { draining: true }`)
  abgelehnt, HTTP-Auth-/Netzwerk-Wiederholungsversuche werden gestoppt und das
  Backend wird aus `getHealthyBackends()` sowie
  `ServiceRouter.isBackendAvailable()` ausgeschlossen.
- Benannte Services werden **niemals** auf ein anderes Backend umgeleitet.
- `BackendPool.removeBackend` und `BackendPool.updateBackend` ziehen den
  bisherigen Pool-Eintrag sofort vor dem Warten auf `destroy()` zurück, damit
  gehaltene Proxys nicht auf einem Ersatz-Backend mit demselben Namen wieder
  geöffnet werden können (`updateBackend` behält `draining` bei, sofern
  `config.draining` nicht angegeben wird).

### WebSocket-Subscriptions unter `MultiBackendProvider` {#multi-backend-subscriptions}

Wenn Sie [`useSubscription`](./react.md#usesubscription--live-data) innerhalb von
`MultiBackendProvider` verwenden, übergeben Sie `backend: '<ws-backend-name>'`,
das auf ein WebSocket-fähiges Backend verweist (erforderlich unter
`MultiBackendProvider`, verboten unter dem Single-Backend-`NetronProvider`). Wenn
dieses Backend verzögert (lazy) initialisiert wird, wird die Subscription beim
ersten `connect` automatisch angehängt.

:::note{title="Dieselbe Option bedeutet auf dem Server etwas anderes"}
Das Multi-Backend von `@omnitron-dev/titan` routet tatsächlich anhand des
Health-Status – es überspringt als fehlerhaft markierte Backends und verfügt über
einen Circuit Breaker. Ein Optionsname, zwei Pakete im selben Monorepo – und im
Browser-Paket trifft diese Option keinerlei Routing-Entscheidung.
:::

## Gemeinsamer Cache {#shared-cache}

Die Query-Engine des Providers besitzt einen einzigen `QueryCache`, der über alle
Backends hinweg geteilt und durch `cacheOptions` begrenzt wird
(`MultiBackendQueryEngineConfig`, das `QueryLimits` um `maxConcurrent` mit
Standardwert `16` und `maxQueued` mit Standardwert `256` erweitert). Cache-Schlüssel
unterscheiden Einträge – kodieren Sie das Backend in den Schlüssel (z. B.
`['auth', 'users', 'getUser', 'u_42']`), wenn derselbe Service-Name auf mehr als
einem Backend existiert.

`MultiBackendProvider` abonniert `client.onQueryScopeChange` (überwacht
konfigurierte `AuthenticationClient`-Instanzen sowie Änderungen an der
Backend-Konfiguration) und akzeptiert außerdem eine explizite
`cacheScope?: string | number`-Prop für Grenzen auf Anwendungsebene (etwa einen
Mandanten, eine Organisation oder eine Berechtigungsrevision – übergeben Sie niemals
Tokens). Ändert sich entweder der Auth-Scope oder `cacheScope`, erstellt der
Provider eine neue `MultiBackendQueryEngine`, ohne Transportverbindungen zu
trennen oder neu zu öffnen (`pendingConnections` und die Transport-Verantwortlichkeit
bleiben strikt an `client` gebunden).

Backend-übergreifende Invalidierung – der überbrückte Client invalidiert über den
gemeinsamen Cache:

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

Für reines JS / Web Worker / SSR:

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

Um ein Backend direkt über seinen Namen statt über das Routing zu erreichen,
liefert `client.backend('media')` dessen `BackendClient`. Der Import von
`createMultiBackendClient` / `MultiBackendClient` aus
`@omnitron-dev/netron-browser/client/multi-backend` (oder `BackendClient` aus
`@omnitron-dev/netron-browser/client/backend`) verzögert das Laden des Transports,
sodass beim ersten `connect()` / `invoke()` nur das konfigurierte HTTP- oder
WebSocket-Client-Modul dynamisch importiert wird. Gleichzeitige Initialisierungen
werden geteilt und ausstehende Importe verworfen
(`DOMException('Backend disconnected', 'AbortError')`), falls `disconnect()` oder
`destroy()` zuerst ausgeführt wird. Die Konstruktor-Identität bleibt über Root,
`/client`, `/client/backend` und `/client/multi-backend` hinweg erhalten.
`BackendPool` – die Schicht darunter – ist ausschließlich das Register:
`get(name)`, `connect(name)`, `connectAll()`, ohne eigenes Routing.

`MultiBackendProvider` übernimmt denselben Client – das Routing liegt im Client,
der Provider ergänzt die React-Subscription-Anbindung. Genau aufgrund dieser
Trennung funktioniert der obige Client unverändert in einem Worker oder einem
SSR-Durchlauf.

## Routing-Muster {#routing-patterns}

Kein Glob. Ein String-Muster gleicht per **Präfix** (oder exakt) ab; alles
Ausdrucksstärkere ist eine `RegExp`. Muster werden in Array-Reihenfolge geprüft
und der erste Treffer gewinnt – die Länge spielt keine Rolle.

| Muster | Trifft zu auf | Trifft nicht zu auf |
| ------ | ------------- | ------------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | genau diesen Namen und alles, was damit beginnt | — |

`'users.*'`, `'*.public'` und `'**'` sind hier gewöhnliche Strings: `*` hat keine
Sonderbedeutung, sodass `'users.*'` nur auf einen Service passt, der buchstäblich
`users.*…` heißt. Für „alles andere“ setzen Sie `defaultBackend` – das ist der
Fallback und greift immer dann, wenn keine explizite Zuordnung und kein Muster
gegriffen hat.

Auflösungsreihenfolge: `routing.services` (exakt, gewinnt sofort) →
`routing.patterns` (der Reihe nach) → `defaultBackend`.

Es gibt keine Funktionsform: `routing` akzeptiert `services` und `patterns`, und ein
`RegExp`-Muster ist die Lösung für alles, was ein Präfix nicht ausdrücken kann.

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

`@omnitron-dev/prism/netron` re-exportiert `MultiBackendProvider` direkt aus
`@omnitron-dev/netron-react` (zusammen mit `createMultiBackendClient`,
`useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`,
`QueryLimits` und den Netron-Hooks) als einheitliche Import-Oberfläche neben den
UI- und Auth-Guard-Komponenten von Prism:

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

Es handelt sich um einen direkten Re-Export mit identischem Verhalten zum
`MultiBackendProvider` aus `@omnitron-dev/netron-react` – binden Sie
`<PrismProvider>` separat für das Theming und die Einstellungen von Prism ein.

## Best Practices {#best-practices}

- **Ein `MultiBackendProvider` pro Anwendung**, im Root-Element eingebunden.
- **Die Routing-Konfiguration ist der Vertrag.** Komponenten sollten nicht wissen
  müssen, welches Backend sie ansprechen.
- **Backend-Grenzen an fachlichen Zuständigkeiten ausrichten.** Teilen Sie nicht
  willkürlich auf, sondern dann, wenn sich Skalierung, Zuständigkeit oder
  Lebenszyklus tatsächlich unterscheiden.
- **Gemeinsamer `AuthenticationClient`** über Backends hinweg in
  Fan-out-Architekturen.
- **`RequireBackendConnection`** für Routen, die ein bestimmtes aktives Backend
  benötigen – Fail-Fast-UX ist besser als ein unklarer Ladezustand.
- **Behandeln Sie ein ausgefallenes Backend dort, wo Sie darauf reagieren können.**
  Der Client leitet Aufrufe nicht von einem fehlerhaften Backend weg; eine
  Komponente, die den Ausfall eines Backends überstehen muss, benötigt daher einen
  eigenen Fallback.

## Anti-Patterns {#anti-patterns}

- **Ein `MultiBackendProvider` pro Route.** Verliert die gemeinsame
  Verbindungsnutzung sowie den Cache und baut bei jedem Routenwechsel die
  Verbindung neu auf.
- **Ein eigener `AuthenticationClient` pro Backend** in einer Fan-out-Architektur.
  Mehrere Instanzen, nicht übereinstimmende Tokens, und ein Abmelden wird nicht
  weitergegeben.
- **Ein Catch-all-Muster.** Es gibt keine Glob-Syntax, um ein solches Muster zu
  schreiben, und `defaultBackend` ist bereits der Fallback.
- **Aufruf von `useService` innerhalb von `MultiBackendProvider` oder fest einprogrammierte Backend-Namen in Komponenten.** `useService` ist nur für Single-Backend-`<NetronProvider>` gedacht; innerhalb von `<MultiBackendProvider>` routen Sie über `useMultiBackend().client.service<T>(name)` oder zentralisieren Backend-Namen in Domain-Hooks, die `useBackendService` kapseln.

## Siehe auch {#see-also}

- [netron-react](./react.md) — Entsprechungen für ein einzelnes Backend
- [Auth-Manager](./auth.md) — gemeinsame Authentifizierung über Backends hinweg
- [Caching](./caching.md) — gemeinsamer Cache über Backends hinweg
- [Transporte](./transports.md) — Transport pro Backend
