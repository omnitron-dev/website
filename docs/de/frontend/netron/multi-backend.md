---
sidebar_position: 8
id: "de/frontend/netron/multi-backend"
slug: "/de/docs/frontend/netron/multi-backend"
title: "Mehrere Backends"
description: "Ein Frontend, viele Netron-Server – Routing, Hooks, Komponenten."
locale: "de"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "afb47bc04ce00130"
---

# Mehrere Backends {#multi-backend}

Wenn die Anwendung mit mehreren Netron-Backends kommuniziert – typisch
in einer Fan-out-Architektur –, erstellen Sie einen Client für alle
Backends und übergeben ihn an `MultiBackendProvider`.

Aus der Struktur dieses Clients ergeben sich zwei Punkte, die Sie vor
den Beispielen kennen sollten. Die Backends liegen hinter **einer
einzigen `baseUrl`, getrennt durch Pfade** – ein Gateway mit `/auth`,
`/media`, `/streams` darunter, nicht ein Client pro Hostname. Und der
Provider erstellt den Client nicht selbst: Er übernimmt einen von Ihnen
erstellten Client, weshalb derselbe Client ohne eine zweite
Konfiguration auch außerhalb von React (in einem Worker, einem
SSR-Durchlauf oder einem Test) verwendet werden kann.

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

function App() {
  return (
    <MultiBackendProvider client={client} autoConnect>
      <Outlet />
    </MultiBackendProvider>
  );
}
```

Ein String-Muster vergleicht nach **Präfix**, nicht als Glob – siehe
[Routing-Muster](#routing-patterns). Ein Aufruf, auf den kein Muster
zutrifft, geht an `defaultBackend`; es wird kein Fehler ausgelöst.

## Standard-Backend {#default-backend}

`defaultBackend` ist das Ziel für alles, was nicht explizit geroutet
wird, und in der Praxis erforderlich – ohne diese Angabe wird das erste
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

Alles, was nicht zugeordnet wird, wird an `defaultBackend` geroutet.
Das ist nützlich, wenn die meisten Services auf einem Backend laufen
und nur einige wenige ausgelagert sind.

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

`useBackendService(backend, service)` adressiert ein Backend explizit;
das Pattern-Matching des Routers wird dabei umgangen.

## Geroutetes `useService` {#routed-useservice}

Wenn Sie die geroutete Form verwenden, ermittelt der Router das Backend
anhand des Service-Namens:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Die routerbasierte Form wird empfohlen – Komponenten müssen nicht wissen,
auf welchem Backend ein Service läuft; die Routing-Konfiguration bildet
den Vertrag.

## Backend-spezifische Hooks {#per-backend-hooks}

| Hook | Zweck |
| ---- | ----- |
| `useBackend(name)` | Typisierten Backend-Client anhand des Namens abrufen |
| `useBackendConnectionState(name)` | Verbindungsstatus pro Backend |
| `useBackendService(backend, service)` | Typisierter Service eines bestimmten Backends |
| `useBackendQuery(backend, query)` | Query gegen ein bestimmtes Backend |
| `useBackendMutation(backend, mutation)` | Mutation gegen ein bestimmtes Backend |
| `useAllBackendsConnected()` | True genau dann, wenn alle Backends verbunden sind |
| `useAnyBackendConnected()` | True genau dann, wenn mindestens eines verbunden ist |
| `useMultiBackendContext()` | Vollständiger Context-Wert (fortgeschritten) |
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

Verwenden Sie `RequireAllBackends` oder `RequireAnyBackend`, um jedes
Backend im Provider zu prüfen. Für eine benannte Teilmenge übergeben
Sie `backends` und `requireAll` an `MultiBackendConnectionAware`. Dessen
Children werden gerendert, sobald die gewählte Bedingung erfüllt ist,
wenn Sie einen Fallback für den getrennten Zustand angeben.

## Authentifizierung pro Backend {#per-backend-auth}

Die Option `auth` eines Backends akzeptiert entweder einen bereits von
Ihnen erstellten `AuthenticationClient` oder `AuthOptions`, damit der
Client selbst einen erstellt:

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

Durch Weglassen von `auth` bleibt ein Backend unauthentifiziert; es gibt
kein `auth: false`.

Teilen Sie einen `AuthenticationClient` nur dann zwischen Backends, wenn
diese dieselben Zugangsdaten akzeptieren. Weisen Sie getrennten
Identitäten separate Clients zu. Das Beispiel hält das Token im
Arbeitsspeicher. Verwenden Sie einen expliziten `LocalTokenStorage`-Adapter,
wenn die Anwendung eine Persistierung im Browser benötigt.

## Health Checks {#health-checks}

`BackendPool` – die Schicht unter dem Client – kann seine Backends
abfragen: `enableHealthChecks` (standardmäßig deaktiviert) und
`healthCheckInterval` (30s). Was Sie dadurch erhalten, ist
**Observability, keine Umschaltung**.

Nichts innerhalb der Bibliothek wertet das resultierende Flag aus:
`invoke(backend, service, method)` übernimmt den Backend-Namen vom
Aufrufer, sodass es keine Routing-Entscheidung gibt, die ein
Health-Check-Ergebnis ändern könnte. Die einzigen Konsumenten sind die
öffentlichen Methoden `getHealthyBackends()` / `getUnhealthyBackends()` –
nützlich für eine Statusanzeige und der geeignete Ansatzpunkt, um bei
Bedarf eine eigene Umschaltlogik aufzubauen.

Es gibt daher keine `failover`-Map, keine `onUnhealthy`-Richtlinie und
keine Request-Warteschlange. Ein Aufruf an ein nicht erreichbares Backend
schlägt wie jeder andere Aufruf fehl.

:::note{title="Dieselbe Option bedeutet auf dem Server etwas anderes"}
Das Multi-Backend von `@omnitron-dev/titan` routet tatsächlich anhand
des Health-Status – es überspringt als fehlerhaft markierte Backends
und verfügt über einen Circuit Breaker. Ein Optionsname, zwei Pakete im
selben Monorepo, und die Browser-Variante ist diejenige, bei der diese
Option nichts entscheidet.
:::

## Gemeinsamer Cache {#shared-cache}

Die Query-Engine des Providers besitzt einen einzelnen QueryCache, der
über alle Backends hinweg geteilt wird. Cache-Schlüssel unterscheiden
die Einträge – kodieren Sie das Backend in den Schlüssel (z. B.
`['auth', 'users', 'getUser', 'u_42']`), wenn derselbe Service-Name auf
mehr als einem Backend existiert.

Backend-übergreifende Invalidierung – der überbrückte Client invalidiert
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

Um ein Backend statt über Routing direkt über seinen Namen zu erreichen,
gibt `client.backend('media')` dessen `BackendClient` zurück.
`BackendPool` – die Schicht darunter – ist lediglich die Registry:
`get(name)`, `connect(name)`, `connectAll()`, ohne eigenes Routing.

`MultiBackendProvider` übernimmt genau diesen Client – das Routing lebt
im Client, der Provider ergänzt lediglich die React-Subscription-Anbindung.
Durch diese Trennung funktioniert der obige Client unverändert in einem
Worker oder einem SSR-Durchlauf.

## Routing-Muster {#routing-patterns}

Kein Glob. Ein String-Muster vergleicht nach **Präfix** (oder exakt);
alles Ausdrucksstärkere ist eine `RegExp`. Muster werden in der
Array-Reihenfolge geprüft und der erste Treffer gewinnt – die Länge
spielt keine Rolle.

| Muster | Passt auf | Passt nicht auf |
| ------ | --------- | --------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | exakt diesen Namen und alles, was damit beginnt | — |

`'users.*'`, `'*.public'` und `'**'` sind hier gewöhnliche Strings: `*`
hat keine besondere Bedeutung, sodass `'users.*'` nur auf einen Service
passt, der buchstäblich `users.*…` heißt. Für „alles andere“ setzen Sie
`defaultBackend` – das ist der Fallback, und er greift immer dann, wenn
keine explizite Zuordnung und kein Muster gegriffen hat.

Auflösungsreihenfolge: `routing.services` (exakt, gewinnt sofort) →
`routing.patterns` (der Reihe nach) → `defaultBackend`.

Es gibt keine Funktionsform: `routing` akzeptiert `services` und
`patterns`, und ein `RegExp`-Muster ist der Ausweg für alles, was ein
Präfix nicht ausdrücken kann.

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

Prism re-exportiert `MultiBackendProvider` mit zusätzlichen
Standardfunktionen (Theming, Settings-Store-Hooks, Snackbar-Host):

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

Bevorzugen Sie die Prism-Variante für Apps, die Prism bereits einsetzen
– sie bindet sich in den Prism-Context ein.

## Best Practices {#best-practices}

- **Ein `MultiBackendProvider` pro App**, gemountet an der Wurzel.
- **Die Routing-Konfiguration ist der Vertrag.** Komponenten sollten
  nicht wissen, welches Backend sie ansprechen.
- **Backend-Grenzen an logischen Zuständigkeiten ausrichten.** Teilen
  Sie nicht willkürlich auf; teilen Sie auf, wenn sich Skalierung,
  Zuständigkeit oder Lebenszyklus tatsächlich unterscheiden.
- **Gemeinsamer `AuthenticationClient`** über Backends hinweg in
  Fan-out-Architekturen.
- **`RequireBackendConnection`** für Routen, die ein bestimmtes
  verfügbares Backend benötigen – Fail-Fast-UX ist besser als ein
  rätselhafter Ladezustand.
- **Behandeln Sie ein ausgefallenes Backend dort, wo Sie darauf
  reagieren können.** Der Client routet nicht von einem fehlerhaften
  Backend weg, daher benötigt eine Komponente, die dessen Ausfall
  überstehen muss, einen eigenen Fallback.

## Anti-Patterns {#anti-patterns}

- **`MultiBackendProvider` pro Route.** Verliert Verbindungs-Sharing und
  Cache; verbindet sich bei jedem Routenwechsel neu.
- **`AuthenticationClient` pro Backend** in einer Fan-out-Architektur.
  Mehrere Instanzen, nicht zusammenpassende Tokens, Abmeldungen werden
  nicht propagiert.
- **Ein Catch-all-Muster.** Es gibt keinen Glob, mit dem sich eines
  schreiben ließe, und `defaultBackend` ist bereits der Fallback.
- **Fest codierte Backend-Namen in Komponenten.** Verwenden Sie
  `useService` (geroutet), damit Komponenten transportunabhängig
  bleiben.

## Siehe auch {#see-also}

- [netron-react](./react.md) – Entsprechungen für ein einzelnes Backend
- [Auth-Manager](./auth.md) – Gemeinsame Authentifizierung über Backends hinweg
- [Caching](./caching.md) – Gemeinsamer Cache über Backends hinweg
- [Transports](./transports.md) – Transport pro Backend
