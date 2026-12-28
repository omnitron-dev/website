---
sidebar_position: 8
id: "de/frontend/netron/multi-backend"
slug: "/de/docs/frontend/netron/multi-backend"
title: "Mehrere Backends"
description: "Ein Frontend, viele Netron-Server – Routing, Hooks, Komponenten."
locale: "de"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "d56c856310254e5c"
---

# Mehrere Backends {#multi-backend}

Wenn Ihre Anwendung mit mehreren Netron-Backends kommuniziert – typisch
für eine Fan-out-Architektur –, erstellen Sie einen gemeinsamen Client
für alle Backends und übergeben diesen an `MultiBackendProvider`.

Aus der Struktur dieses Clients ergeben sich zwei Aspekte, die Sie vor
den Beispielen kennen sollten: Die Backends liegen hinter **einer
gemeinsamen `baseUrl`, getrennt nach Pfad** – also ein Gateway mit
`/auth`, `/media` und `/streams` darunter, nicht ein Client pro
Hostname. Zudem erstellt der Provider den Client nicht selbst, sondern
übernimmt eine von Ihnen erstellte Instanz. Deshalb lässt sich derselbe
Client auch außerhalb von React (in einem Worker, einem SSR-Durchlauf
oder einem Test) ohne eine zweite Konfiguration verwenden.

## Einrichtung {#setup}

```tsx
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';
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

Ein String-Pattern prüft auf **Präfix-Übereinstimmung**, nicht als Glob –
siehe [Routing-Patterns](#routing-patterns). Ein Aufruf, auf den nichts
zutrifft, geht an `defaultBackend`; es wird kein Fehler ausgelöst.

## Standard-Backend {#default-backend}

In `defaultBackend` landet alles, was nicht explizit geroutet wurde, und
die Angabe ist in der Praxis erforderlich – ohne sie wird das erste
Backend in der Konfiguration verwendet, wodurch der Fallback von der
Reihenfolge der Schlüssel abhängt.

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

Alles, was nicht übereinstimmt, wird an `defaultBackend` geleitet. Das
ist praktisch, wenn die meisten Services auf einem Backend laufen und
nur einige wenige ausgelagert sind.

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

`useBackendService(backend, service)` adressiert ein Backend explizit;
das Pattern-Matching des Routers wird dabei umgangen. Wenn
`autoConnect: true` an `useBackend` oder `useBackendService` übergeben
wird, stoppt die automatische Verbindung, sobald dieses Backend bereits
einen Fehler wegen Verbindungsablehnung (`backendState?.error`)
verzeichnet hat. Dadurch werden endlose Reconnect-Schleifen verhindert;
rufen Sie explizit `connect()` auf, um nach einer Ablehnung einen neuen
Versuch zu starten.

## Geroutetes `useService` {#routed-useservice}

Wenn Sie die geroutete Variante verwenden, ermittelt der Router das
passende Backend anhand des Service-Namens:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Die routerbasierte Variante wird empfohlen – Komponenten müssen so nicht
wissen, auf welchem Backend ein Service liegt; die Routing-Konfiguration
bildet den Vertrag.

## Hooks pro Backend {#per-backend-hooks}

| Hook | Zweck |
| ---- | ----- |
| `useBackend(name)` | Typisierten Backend-Client über den Namen abrufen |
| `useBackendConnectionState(name)` | Verbindungszustand für ein einzelnes Backend |
| `useBackendService(backend, service)` | Typisierter Service von einem bestimmten Backend |
| `useBackendQuery(backend, query)` | Query gegen ein bestimmtes Backend |
| `useBackendMutation(backend, mutation)` | Mutation gegen ein bestimmtes Backend |
| `useAllBackendsConnected()` | True genau dann, wenn alle Backends verbunden sind |
| `useAnyBackendConnected()` | True genau dann, wenn mindestens ein Backend verbunden ist |
| `useMultiBackendContext()` | Vollständiger Context-Wert (fortgeschritten) |
| `useMultiBackendConnectionState()` | Verbindungszustände aller Backends |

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

Verwenden Sie `RequireAllBackends` oder `RequireAnyBackend`, um jedes Backend im Provider zu prüfen. Für eine benannte Teilmenge übergeben Sie `backends` und `requireAll` an `MultiBackendConnectionAware`. Wenn Sie ein Fallback für den getrennten Zustand angeben, werden die Kindkomponenten gerendert, sobald die gewählte Bedingung erfüllt ist.

## Authentifizierung pro Backend {#per-backend-auth}

Die Option `auth` eines Backends akzeptiert entweder einen bereits
erstellten `AuthenticationClient` oder `AuthOptions`, damit der Client
selbst eine Instanz erstellt:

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

Um ein Backend ohne Authentifizierung zu betreiben, lassen Sie `auth`
einfach weg; eine Option `auth: false` existiert nicht.

Teilen Sie einen `AuthenticationClient` nur dann zwischen Backends, wenn diese dieselben Zugangsdaten akzeptieren. Weisen Sie unterschiedlichen Identitäten separate Clients zu. Das Beispiel hält das Token im Arbeitsspeicher. Verwenden Sie einen expliziten `LocalTokenStorage`-Adapter, wenn Ihre Anwendung eine Persistierung im Browser benötigt.

## Health-Checks {#health-checks}

`BackendPool` – die Schicht unter dem Client – kann seine Backends
regelmäßig abfragen: `enableHealthChecks` (standardmäßig deaktiviert)
und `healthCheckInterval` (30 s). Das liefert **Beobachtbarkeit, keine
Umschaltung**.

Nichts innerhalb der Bibliothek wertet das resultierende Flag aus:
`invoke(backend, service, method)` erhält den Backend-Namen vom
Aufrufer, sodass es keine Routing-Entscheidung gibt, die ein
Health-Ergebnis ändern könnte. Die einzigen Abnehmer sind die
öffentlichen Methoden `getHealthyBackends()` und
`getUnhealthyBackends()` – nützlich für eine Statusanzeige und der
richtige Ort, um bei Bedarf eine eigene Ausweichlogik zu implementieren.

Daher gibt es weder eine `failover`-Zuordnung noch eine
`onUnhealthy`-Richtlinie oder eine Request-Warteschlange. Ein Aufruf an
ein nicht erreichbares Backend schlägt wie jeder andere Aufruf fehl.

:::note{title="Dieselbe Option bedeutet auf dem Server etwas anderes"}
Das Multi-Backend von `@omnitron-dev/titan` routet tatsächlich anhand
des Health-Status – es überspringt als fehlerhaft markierte Backends und
verfügt über einen Circuit Breaker. Ein Optionsname, zwei Pakete im
selben Monorepo – und in der Browser-Variante entscheidet die Option
nichts.
:::

## Gemeinsamer Cache {#shared-cache}

Die Query-Engine des Providers besitzt einen einzelnen `QueryCache`, der
über alle Backends hinweg geteilt wird und durch `cacheOptions` begrenzt
ist (`MultiBackendQueryEngineConfig`, das `QueryLimits` um
`maxConcurrent` mit Standardwert `16` und `maxQueued` mit Standardwert
`256` erweitert). Cache-Keys unterscheiden die Einträge – codieren Sie
das Backend in den Key (z. B. `['auth', 'users', 'getUser', 'u_42']`),
wenn derselbe Service-Name auf mehr als einem Backend existiert.

`MultiBackendProvider` abonniert `client.onQueryScopeChange` (was
konfigurierte `AuthenticationClient`-Instanzen und Änderungen an der
Backend-Konfiguration überwacht) und akzeptiert zusätzlich eine explizite
Prop `cacheScope?: string | number` für anwendungsseitige Grenzen (wie
einen Mandanten, eine Organisation oder eine Berechtigungsrevision –
übergeben Sie niemals Tokens). Ändert sich entweder der Auth-Scope oder
`cacheScope`, erstellt der Provider eine neue `MultiBackendQueryEngine`,
ohne Transportverbindungen zu trennen oder neu aufzubauen
(`pendingConnections` und die Transport-Zuständigkeit bleiben strikt an
`client` gebunden).

Backend-übergreifende Invalidierung – der angebundene Client invalidiert
über den gemeinsamen Cache:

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

Um ein Backend direkt über seinen Namen statt über das Routing
anzusprechen, liefert `client.backend('media')` dessen `BackendClient`.
`BackendPool` – die Schicht darunter – ist reine Registry: `get(name)`,
`connect(name)`, `connectAll()`, ohne eigenes Routing.

`MultiBackendProvider` übernimmt denselben Client – das Routing steckt im
Client, der Provider ergänzt die React-Anbindung für Subscriptions.
Durch diese Trennung funktioniert der obige Client unverändert in einem
Worker oder einem SSR-Durchlauf.

## Routing-Patterns {#routing-patterns}

Kein Glob. Ein String-Pattern prüft auf **Präfix-Übereinstimmung** (oder
exakte Übereinstimmung); für alles Ausdrucksstärkere dient ein `RegExp`.
Patterns werden in der Reihenfolge des Arrays geprüft und der erste
Treffer gewinnt – die Länge spielt keine Rolle.

| Pattern | Trifft zu auf | Trifft nicht zu auf |
| ------- | ------------- | ------------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | genau diesen Namen sowie alles, was damit beginnt | — |

`'users.*'`, `'*.public'` und `'**'` sind hier gewöhnliche Strings: `*`
hat keine Sonderbedeutung, sodass `'users.*'` nur auf einen Service
passt, der buchstäblich `users.*…` heißt. Für „alles andere“ setzen Sie
`defaultBackend` – das ist der Fallback und greift immer dann, wenn
weder eine explizite Zuordnung noch ein Pattern gegriffen hat.

Auflösungsreihenfolge: `routing.services` (exakt, gewinnt direkt) →
`routing.patterns` (der Reihe nach) → `defaultBackend`.

Eine Funktionsform gibt es nicht: `routing` akzeptiert `services` und
`patterns`, und ein `RegExp`-Pattern ist der Ausweg für alles, was ein
Präfix nicht abbilden kann.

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

`@omnitron-dev/prism/netron` re-exportiert `MultiBackendProvider` direkt
aus `@omnitron-dev/netron-react` (zusammen mit `createMultiBackendClient`,
`QueryCapacityError`, `QueryLimits` und den Netron-Hooks) als
einheitliche Import-Schnittstelle neben den UI- und Auth-Guard-Komponenten
von Prism:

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

Es handelt sich um einen direkten Re-Export mit identischem Verhalten wie
`MultiBackendProvider` aus `@omnitron-dev/netron-react` – binden Sie
`<PrismProvider>` für Prism-Theming und -Einstellungen separat ein.

## Bewährte Praktiken {#best-practices}

- **Ein `MultiBackendProvider` pro App**, eingebunden an der Wurzel.
- **Die Routing-Konfiguration ist der Vertrag.** Komponenten sollten
  nicht wissen müssen, welches Backend sie ansprechen.
- **Backend-Grenzen an logischen Zuständigkeiten ausrichten.** Teilen
  Sie nicht willkürlich auf, sondern nur dann, wenn sich Skalierung,
  Zuständigkeit oder Lebenszyklus tatsächlich unterscheiden.
- **Gemeinsamer `AuthenticationClient`** über Backends hinweg in
  Fan-out-Architekturen.
- **`RequireBackendConnection`** für Routen, die ein bestimmtes aktives
  Backend voraussetzen – eine Fail-fast-UX ist besser als ein
  rätselhafter Ladezustand.
- **Reagieren Sie auf einen Backend-Ausfall dort, wo Sie handeln
  können.** Der Client leitet bei einem fehlerhaften Backend nicht
  automatisch um; eine Komponente, die einen Ausfall überstehen muss,
  benötigt daher einen eigenen Fallback.

## Anti-Patterns {#anti-patterns}

- **`MultiBackendProvider` pro Route.** Verliert Verbindungs-Sharing und
  Cache; baut bei jedem Routenwechsel die Verbindung neu auf.
- **Eigener `AuthenticationClient` pro Backend** in einer
  Fan-out-Architektur. Mehrere Instanzen, nicht übereinstimmende
  Tokens, und ein Sign-out wird nicht weitergegeben.
- **Ein Catch-all-Pattern.** Es gibt keine Glob-Syntax dafür, und
  `defaultBackend` ist bereits der Fallback.
- **Fest einprogrammierte Backend-Namen in Komponenten.** Verwenden Sie
  `useService` (geroutet), damit Komponenten transportagnostisch
  bleiben.

## Siehe auch {#see-also}

- [netron-react](./react.md) – Entsprechungen für ein einzelnes Backend
- [Auth-Manager](./auth.md) – gemeinsame Authentifizierung über Backends hinweg
- [Caching](./caching.md) – gemeinsamer Cache über Backends hinweg
- [Transporte](./transports.md) – Transport pro Backend
