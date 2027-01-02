---
sidebar_position: 4
id: "de/titan/netron/authentication"
slug: "/de/docs/titan/netron/authentication"
title: "Authentifizierung"
description: "AuthenticationManager, AuthorizationManager, BuiltInPolicies und AuthConfig."
locale: "de"
canonicalId: "titan/netron/authentication"
canonicalSha256: "0c81f0ef39b8f233"
---

# Authentifizierung {#authentication}

:::info
Diese Seite ist die Netron-Schicht-Referenz für `AuthConfig`,
die PolicyEngine und die `BuiltInPolicies`-Bibliothek. Für die
End-to-End-Autorisierungsoberfläche (Berechtigungsgrammatik,
benutzerspezifische Overrides, RLS-Brücke, Audit) beginnen Sie unter
[Authentifizierung & Autorisierung](../../auth/index.md). Informationen zu den
übergeordneten Fassaden-Dekoratoren, die in die unten gezeigte
`@Auth({policies})`-Form kompiliert werden, finden Sie unter [Berechtigungen →
Scopes](../../auth/permissions.md#scopes).
:::

Netron trennt **Authentifizierung** (wer ist der Aufrufer?) von
**Autorisierung** (darf dieser Aufrufer das tun?). Zwei
Manager, eine gemeinsame Policy-Engine, komponierbare Richtlinien.

Import-Pfad:

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## Die beiden Manager {#the-two-managers}

| Manager                  | Aufgabe                                                     |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager`  | Zugangsdaten validieren, einen Auth-Kontext erzeugen        |
| `AuthorizationManager`   | Richtlinien anhand des Auth-Kontexts auswerten              |

```mermaid
flowchart LR
  Req[Incoming RPC call]
  Req --> Authn[AuthenticationManager<br/>validate JWT / token]
  Authn -->|valid| Ctx[AuthContext<br/>userId, roles, scopes]
  Authn -->|invalid| F1[TitanError<br/>UNAUTHORIZED / 401]
  Ctx --> Authz[AuthorizationManager<br/>evaluate policies]
  Authz -->|allowed| Method[Method body]
  Authz -->|denied| F2[TitanError<br/>FORBIDDEN / 403]
```

Übergeben Sie beim Anwendungsstart den Authentifizierungs- und den Autorisierungsmanager an `netron.configureAuth`. Das [Sitzungs-Tutorial](../../tutorial/03-auth.md#wire-the-module) verbindet das Shared-Session-Preset mit PostgreSQL und bindet beide Manager an, bevor der HTTP-Listener startet.

## Eine Aufrufentscheidung über alle Transporte hinweg {#one-invocation-decision-across-transports}

HTTP und die persistenten Netron-Transporte verwenden dieselbe Autorisierungsentscheidung:
registrierte Dienst-ACLs, dann deklarierte Methodenanforderungen, dann optional
`authDefaultDeny`. Ein fehlender Authentifizierungs- oder Autorisierungsmanager deaktiviert
niemals eine explizit geschützte Methode. Konfigurieren Sie die erforderlichen Identitäts- und
Richtlinien-Provider; Anfragen ohne ausreichende Berechtigung werden abgewiesen, bevor die Methode
ausgeführt wird.

Mit `authDefaultDeny: true` benötigt eine veröffentlichte Methode eine ACL oder eine explizite
Autorisierungsdeklaration. Ein bloßes `@Public()` stellt eine Freigabe nach außen dar, keine
Berechtigung. Deklarieren Sie einen beabsichtigten anonymen Zugriff explizit. Eine nicht
verfügbare Dienstinstanz oder fehlende Autorisierungsmetadaten führen zu einem
Service-Unavailable-Fehler, anstatt Prüfungen zu umgehen. Die HTTP-Pipeline benötigt während
der Konfiguration den Peer-Logger, damit fehlgeschlagene Prüfungen den regulären Diagnosepfad
durchlaufen.

Die Dienstauswahl erfolgt vor der Autorisierung. Für die ACL- und Richtlinienauswertung wird
die exakte veröffentlichte Dienstidentität verwendet, einschließlich bei Batch-HTTP-Aufrufen.
Die Auswahl einer Version wertet niemals die Berechtigungen einer anderen Version aus.

## Weiterleitung über ein Gateway {#forwarding-through-a-gateway}

Das Veröffentlichen eines Remote-`Interface` an einem anderen Netron-Endpunkt schafft eine
Delegationsgrenze. Registrieren Sie eine `AuthorizationManager`-ACL für den weitergeleiteten
Dienst oder die Methode an diesem Gateway. Netron prüft vor der Weiterleitung den tatsächlich
eingehenden Aufrufer gegen diese ACL; die Upstream-Zugangsdaten des Gateways gewähren seinen
Clients keinen Zugriff. Fehlende ACLs führen zur Ablehnung der Anfrage, einschließlich anonymer
Anfragen und HTTP-Authentifizierungsausnahmen. Ein ACL-Widerruf gilt auch für nachfolgende
Aufrufe und Property-Operationen auf bestehenden Verbindungen.

Der Upstream-Dienst wendet weiterhin seine eigenen Guards an. Definitionen tragen
Transporteinschränkungen, keine ausführbaren Autorisierungsrichtlinien, sodass das Gateway eine
eigene Delegationsrichtlinie deklarieren muss. Vertrauenswürdige lokale Aufrufe über ein
Interface behalten ihren In-Process-Vertrag. Bevorzugen Sie eng gefasste Methodenfreigaben und
explizite Dienstversionen.

## Auth-Kontext {#auth-context}

Jeder authentifizierte Aufruf trägt einen Auth-Kontext mit:

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  claims?:      Record<string, unknown>; // optional token claims
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

Gegen diesen Kontext werden `AuthConfig`-Richtlinien ausgewertet. (`userId`, `roles`
und `permissions` sind erforderlich; `scopes`, `claims`, `token` und `metadata` sind
optional.)

## `@Auth(config)` – eine Methode konfigurieren {#authconfig--configuring-a-method}

`AuthConfig` (aus `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.49
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.49
}
```

Verwendung:

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })          // explicit anonymous
  async ping() { /* … */ }

  @Public()
  @Auth({ policies: { any: ['policy:admin', 'policy:resource-owner'] } })
  async modifyResource(id: string) { /* … */ }
}
```

Dieselbe Konfiguration wird auch inline über `@Public` akzeptiert:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Wählen Sie pro Projekt einen einheitlichen Stil.

## `BuiltInPolicies` – wiederverwendbare Richtliniendefinitionen {#builtinpolicies--reusable-policy-definitions}

Der Namespace `BuiltInPolicies` erzeugt Richtliniendefinitionen, die Sie
bei der Policy-Engine registrieren können:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.49: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Referenzierung per Namen in `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Der Richtlinienname folgt der im Helper gezeigten Konvention
(`role:admin`, `role:any:admin,support` usw.) – die Registrierung
setzt den Namen basierend auf der Logik des Helpers.

## Benutzerdefinierte Richtlinien {#custom-policies}

Eine Richtlinie ist eine `PolicyDefinition`:

```typescript
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

const IsResourceOwner: PolicyDefinition = {
  name:        'resource:owner',
  description: 'Caller must own the resource referenced by the first argument',
  evaluate: async (context) => {
    const resourceId = context.method?.args?.[0];      // method args live here
    const userId = context.auth?.userId;
    if (!userId || typeof resourceId !== 'string') return { allowed: false, reason: 'Missing identity or resource' };
    const resource = await ordersRepo.findById(resourceId);
    const allowed = resource?.userId === userId;
    return {
      allowed,
      reason: allowed ? 'Owner' : 'Not owner',
    };
  },
};

policyEngine.registerPolicies([IsResourceOwner]);

class Orders {
  @Public()
  @Auth({ policies: ['resource:owner'] })
  async getOrder(orderId: string) { return ordersRepo.findById(orderId); }
}
```

Der an `evaluate` übergebene Kontext ist ein `ExecutionContext`
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Beachten Sie, dass es **kein** `context.args` (verwenden Sie `context.method?.args`) und
**keinen** DI-Hook am Kontext gibt – binden Sie die von Ihrer Richtlinie benötigten
Abhängigkeiten über eine Closure ein. Innerhalb jeder `@Public()`-Dienstmethode lesen Sie die
verifizierten Auth- und Request-Metadaten des aktuellen Aufrufs über
`getCurrentInvocationContext()` aus `@omnitron-dev/titan/netron`.

## Audit-Logging, Sitzungen, Origin-Prüfungen und WebSocket-Auth {#audit-sessions-origin-and-ws-auth}

Über die Policy-Engine hinaus exportieren `@omnitron-dev/titan/netron/auth` und
`@omnitron-dev/titan/netron/transport/websocket` begleitende
Sicherheitsbausteine:

| Export | Einstiegspunkt | Aufgabe |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Strukturiertes Auth-/RPC-Audit-Logging mit Datei- oder In-Memory-Zielen |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Serverseitige Sitzungsverfolgung und Widerrufsprüfungen |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Exakte `Origin`-Verifizierung für Cookie-authentifizierte Browser-Anfragen |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Akzeptiert wahlweise HTTP-only-Cookies oder `Authorization: Bearer`-Tokens |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Authentifiziert Upgrade-Handshakes und revalidiert WS-Zugangsdaten pro Aufruf |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Bindet einen festen ambienten `AuthContext` an einen vertrauenswürdigen lokalen Transport (zum Beispiel einen `0600`-Unix-Socket) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | RLS-Guard-Dekoratoren und Mapper vom Auth- zum RLS-Kontext |

## Dienstweite ACLs vs. `@Auth` auf Methodenebene {#class-level-vs-method-level}

:::warning{title="`@Auth` gilt in `v0.4.49` nur auf Methodenebene"}
Platzieren Sie `@Auth(...)` **nicht** auf einer `@Service`-Klassendeklaration: `@Auth` ist
als Methodendekorator typisiert, und der Authorizer von Netron prüft ausschließlich
`METHOD_AUTH`-Metadaten auf Methodenebene (er liest niemals `@Auth` auf Klassenebene oder
`AuthConfig.inherit` / `override`).
:::

Um eine Standardrichtlinie für jede Methode eines Dienstes durchzusetzen und gleichzeitig
einzelne Methoden zu überschreiben, registrieren Sie eine Dienst-ACL im `AuthorizationManager`
(mit `__override: true` auf einer Methoden-ACL, um den Dienststandard zu ersetzen) und
aktivieren Sie `authDefaultDeny: true` in `NetronOptions` – über
`new Netron(logger, { authDefaultDeny: true })` oder
`Application.create({ config: { netron: { authDefaultDeny: true } } })`
(Hinweis: `netron.configureAuth(...)` akzeptiert nur
`{ tokenTransport?, allowedOrigins?, httpSecurity? }` und akzeptiert kein
`authDefaultDeny`). Für eigenständige ACL-Prüfungen außerhalb von `Netron` übergeben Sie
`{ authDefaultDeny: true }` direkt an
`new AuthorizationManager(logger, { authDefaultDeny: true })` (dies erfordert eine
passende ACL vor dem Super-Admin-Bypass; ein eigenständiger `AuthorizationManager` prüft
keine Methodendekoratoren):

```typescript
authorizationManager.registerServiceACL('orders@1.0.0', {
  scopes: ['orders:*'],
  methods: {
    listPublic: { allowAnonymous: true, __override: true },
    deleteAll:  { roles: ['admin'],     __override: true },
  },
});

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  async list() { /* covered by service ACL */ }

  @Public()
  @Auth({ allowAnonymous: true })
  async listPublic() { /* explicit anonymous */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* requires admin role */ }
}
```

## HTTP-Autorisierung vor dem Listening einrichten {#install-http-authority-before-listening}

Konfigurieren Sie native Authentifizierung und Cookie-Sicherheit, bevor Sie den HTTP-Transport
starten. Greifen Sie nicht aus einem `afterStart`-Hook in die private Middleware-Pipeline eines
Transports ein: Zu diesem Zeitpunkt kann der Socket bereits Anfragen annehmen.

```typescript
import { CookieTokenTransport, CsrfManager } from '@omnitron-dev/titan/netron/auth';

const csrf = new CsrfManager({
  headerName: 'X-CSRF-Token',
  cookie: { name: 'app_csrf', path: '/', secure: true, sameSite: 'Lax' },
});
netron.configureAuth(authenticationManager, authorizationManager, {
  tokenTransport: new CookieTokenTransport({
    accessCookie: { name: 'app_session', path: '/', httpOnly: true, secure: true, sameSite: 'Lax' },
    csrf,
  }),
  httpSecurity: {
    authenticateEndpoint: 'disabled', // Auth.login owns the application's sign-in flow
    origin: { allowedOrigins: ['https://app.example'], alwaysEnforce: true },
    csrf: { csrf, accessCookieName: 'app_session', exempt: ['Auth.login'] },
  },
});
```

Der HTTP-Server installiert diese Gates während des Peer-Bindings, vor `listen`, sowohl für
Einzel- als auch für Batch-Aufrufe. Eine Konfiguration der HTTP-Sicherheit nach dem
Transportstart wird abgewiesen. Wenn ein initialer Login vom Double-Submit-CSRF-Schutz
ausgenommen wird, befreit ihn das nicht vom Origin-Gate.

`httpSecurity.authenticateEndpoint` steuert den integrierten `/netron/authenticate`-Endpunkt.
Standardmäßig steht er für bestehende Clients auf `'enabled'`. Anwendungen mit eigenem nativem
Anmeldedienst sollten ihn auf `'disabled'` setzen: Die integrierte Route liefert dann 404
zurück, ohne den Credential-Provider auszuführen oder einen Auth-Kontext zurückzugeben.
Ist er aktiviert, erzwingt er die konfigurierte Origin-Richtlinie auch dann, wenn kein Cookie
gesendet wird. Die RPC-CSRF-Ausnahmeliste befreit diesen Endpunkt nicht von der
Origin-Validierung.

Der Node-HTTP-Transport weist deklarierte oder gestreamte Request-Bodies oberhalb von
`maxRequestSize` mit HTTP 413 ab, bevor ein Dienst aufgerufen wird. Eine Abweisung darf nicht aus
dem Node-Request-Callback entweichen oder den Server beenden. Ein Verbindungsabbruch durch den
Client bricht außerdem einen ausstehenden Response-Stream ab, einschließlich des Falls, dass die
Antwort erst bereitsteht, nachdem die Verbindung bereits geschlossen wurde.

Der Credential-Verifier kann eine opake Sitzung gegen eine Datenbank auflösen; ein JWT ist
nicht erforderlich. `AuthenticationManager` cacht verifizierte Tokens standardmäßig
(`60_000` ms TTL, `10_000` Einträge), erstellt pro Zulassung einen Shallow-Clone von
`AuthContext` (`bindToken`), damit zwei Tokens oder Geräte desselben Principals in
`contextTokens` unabhängig bleiben, ruft `validateToken(token)` mit dem rohen Token-String auf
und gibt `AuthenticationUnavailableError` (HTTP `503`) zurück, wenn eine Cache-Invalidierung
mit einer laufenden Prüfung kollidiert. Nach dem Widerruf einer Sitzung an ihrer Quelle
invalidieren Sie den lokalen Cache auf **jeder** bedienenden Instanz (`netron.revokeToken` /
`netron.revokeUserSessions`, wobei die Quellenänderung vor der Invalidierung committet wird) –
oder deaktivieren Sie den Authentifizierungs-Token-Cache, falls ein Widerruf bereits beim
aller­nächsten HTTP- oder laufenden WebSocket-Aufruf ohne instanzübergreifende Invalidierung
greifen muss. Sensitive Zustandsübergänge sollten den Sitzungsbesitz innerhalb derselben
Transaktion erneut prüfen, die das Credential ändert.

`issueTokens` und `clearTokens` veröffentlichen Cookies über den nativen Request-Scope.
Akzeptieren Sie niemals Token-Ausstellungs-Metadaten oder `authContext` von einem Client. Der
HTTP-Transport rekonstruiert die Autorität aus dem verifizierten Credential. Ein Dienst, der
`withAuthRLSContext` verwendet, kann den aktuellen Server-Scope über
`getCurrentRLSAuthContext()` lesen; anonyme Aufrufe müssen ihren eigenen leeren Scope erhalten,
statt den eines umschließenden Akteurs zu erben.

## Verifizierungsfehler vs. Dienstfehler {#verification-failure-versus-service-failure}

Ein abgelehntes Credential und ein nicht verfügbarer Credential-Verifier haben unterschiedliche
Bedeutungen. Geben Sie bei einem Token, das der Verifier erfolgreich geprüft und abgelehnt hat,
das reguläre Ergebnis für ungültige Zugangsdaten zurück. Werfen Sie
`AuthenticationUnavailableError` bei einem Ausfall der Datenbank, des Identity-Providers oder
einer vergleichbaren Verifizierungsinfrastruktur. Das native Authentifizierungs-Timeout
verwendet dasselbe Nicht-Verfügbarkeits-Ergebnis.

```typescript
import { AuthenticationUnavailableError } from '@omnitron-dev/titan/netron/auth';

async function validateToken(token: string) {
  let session;
  try { session = await sessions.resolve(token); }
  catch (cause) {
    throw new AuthenticationUnavailableError(cause instanceof Error ? cause : undefined);
  }
  if (!session) throw new Error('invalid_session');
  return session.authContext;
}
```

Ein nicht verfügbarer Verifier gibt HTTP 503 mit dem stabilen Fehlercode
`authentication_unavailable` zurück; er führt keinen anonymen Handler aus und löscht keine
Cookies. Diese Unterscheidung bleibt bei Einzelanfragen sowie bei sequenziellen und parallelen
Batches erhalten. Dadurch kann ein Editor seinen Entwurf während eines Ausfalls behalten, ohne
Berechtigungen aus einer zwischengespeicherten Browser-Identität abzuleiten. Die öffentliche
Antwort lässt den zugrunde liegenden Datenbank-/Provider-Fehler weg.

## Fehlersemantik {#failure-semantics}

Der Netron-Durchsetzungspfad wirft einen einfachen `TitanError` mit einem
Fehler-**Code** (nicht die Unterklassen `AuthError`/`PermissionError`):

| Fehler                             | Geworfen                                     | Code / Status                |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| Keine Zugangsdaten                 | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Ungültiges Token                   | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Authentifiziert, aber Policy abgelehnt | `TitanError`                             | `FORBIDDEN` / 403            |

Unterscheiden Sie anhand des **Codes**, nicht anhand der Klasse – z. B.
`err.code === ErrorCode.UNAUTHORIZED` vs. `ErrorCode.FORBIDDEN` (oder anhand des
HTTP-Status 401/403). Die Klassen `AuthError` / `PermissionError` existieren zwar
im Fehlermodul (beide erweitern `HttpError`, was wiederum `TitanError` erweitert),
aber der Auth-Layer instanziiert sie nicht, sodass `instanceof AuthError` bei
einem geworfenen Auth-Fehler nicht zutrifft.

## Anti-Patterns {#anti-patterns}

- **Auth-Prüfungen in Methodenrümpfen.** Unterläuft das Policy-Framework.
  Verwenden Sie `@Auth(...)`. Inline-Prüfungen duplizieren die Policy und driften
  vom Rest der Codebasis weg.
- **Einzelner Super-Scope (`'admin'`).** Ein flaches Scope-Modell bricht bei
  Wachstum zusammen. Bevorzugen Sie hierarchische Scopes (`orders:*`,
  `orders:read`, `orders:write`), damit Sie Berechtigungen nach dem Prinzip der minimalen Rechtevergabe (Least Privilege) erteilen können.
- **Auth als einzige Prüfung.** Auth legt fest, *wer* aufrufen darf. Es sagt
  nicht aus, *ob die Eingabe gültig ist* oder *ob sich die Ressource im
  richtigen Zustand befindet*. Kombinieren Sie dies mit `@Validate` und Domänenprüfungen.
