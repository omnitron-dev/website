---
sidebar_position: 4
id: "de/titan/netron/authentication"
slug: "/de/docs/titan/netron/authentication"
title: "Authentifizierung"
description: "Referenz zu AuthenticationManager, AuthorizationManager, BuiltInPolicies und AuthConfig."
locale: "de"
canonicalId: "titan/netron/authentication"
canonicalSha256: "3b6208d830934c84"
---

# Authentifizierung {#authentication}

:::info
Diese Seite ist die Netron-Layer-Referenz für `AuthConfig`,
die PolicyEngine und die `BuiltInPolicies`-Bibliothek. Für den
durchgängigen Autorisierungsbereich (Berechtigungsgrammatik,
benutzerspezifische Overrides, RLS-Bridge, Audit) beginnen Sie unter
[Authentifizierung & Autorisierung](../../auth/index.md). Für die
übergeordneten Fassaden-Dekoratoren, die auf die unten stehende Form
`@Auth({policies})` kompiliert werden, siehe [Berechtigungen →
Scopes](../../auth/permissions.md#scopes).
:::

Netron trennt **Authentifizierung** (wer ist der Aufrufer?) von
**Autorisierung** (darf dieser Aufrufer das tun?). Zwei
Manager, eine gemeinsame Policy-Engine, komponierbare Policies.

Importpfad:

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
| `AuthorizationManager`   | Policies gegen den Auth-Kontext auswerten                   |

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

Beim Anwendungsstart übergeben Sie den Authentication- und den Authorization-Manager an `netron.configureAuth`. Das [Session-Tutorial](../../tutorial/03-auth.md#wire-the-module) verbindet das Shared-Session-Preset mit PostgreSQL und bindet beide Manager ein, bevor der HTTP-Listener startet.

## Eine einheitliche Aufrufentscheidung über alle Transporte hinweg {#one-invocation-decision-across-transports}

HTTP und die persistenten Netron-Transporte verwenden dieselbe Autorisierungsentscheidung:
registrierte Service-ACLs, dann deklarierte Methodenanforderungen, dann optional
`authDefaultDeny`. Ein fehlender Authentication- oder Authorization-Manager deaktiviert niemals
eine explizit geschützte Methode. Konfigurieren Sie die erforderlichen Identitäts- und Policy-Provider;
Anfragen ohne ausreichende Berechtigung werden vor Ausführung der Methode abgewiesen.

Bei `authDefaultDeny: true` benötigt eine veröffentlichte Methode eine ACL oder eine explizite
Autorisierungsdeklaration. Ein bloßes `@Public()` ist eine Freigabe nach außen, keine Berechtigung. Deklarieren Sie
beabsichtigten anonymen Zugriff explizit. Eine nicht verfügbare Service-Instanz oder fehlende
Autorisierungsmetadaten führen zu einem Service-Unavailable-Fehler, anstatt Prüfungen
zu umgehen. Die HTTP-Pipeline benötigt während der Konfiguration den Peer-Logger, damit fehlgeschlagene
Prüfungen über den regulären Diagnosepfad laufen.

Die Service-Auswahl erfolgt vor der Autorisierung. Für die ACL- und Policy-Auswertung wird die exakte
veröffentlichte Service-Identität verwendet, einschließlich bei Batch-HTTP-Aufrufen. Die Auswahl einer Version
wertet niemals die Berechtigungen einer anderen Version aus.

## Weiterleitung über ein Gateway {#forwarding-through-a-gateway}

Das Veröffentlichen eines Remote-`Interface` an einem anderen Netron-Endpunkt schafft eine
Delegationsgrenze. Registrieren Sie an diesem Gateway eine `AuthorizationManager`-ACL für den
weitergeleiteten Service oder die weitergeleitete Methode. Netron prüft den tatsächlichen eingehenden
Aufrufer vor der Weiterleitung gegen diese ACL; die Upstream-Zugangsdaten des Gateways gewähren
seinen Clients keinen Zugriff. Fehlende ACLs weisen die Anfrage ab, einschließlich anonymer Anfragen
und Ausnahmen bei der HTTP-Authentifizierung. Ein Widerruf von ACLs gilt für nachfolgende Aufrufe
und Property-Operationen auf bestehenden Verbindungen.

Der Upstream-Service wendet weiterhin seine eigenen Guards an. Definitionen enthalten
Transportbeschränkungen, jedoch keine ausführbaren Autorisierungs-Policies, sodass das Gateway
seine eigene Delegations-Policy deklarieren muss. Vertrauenswürdige lokale Aufrufe über ein Interface
behalten ihren In-Process-Vertrag. Bevorzugen Sie eng gefasste Methodenfreigaben und explizite Service-Versionen.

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

Dies ist die Grundlage, gegen die `AuthConfig`-Policies abgeglichen werden. (`userId`, `roles`
und `permissions` sind erforderlich; `scopes`, `claims`, `token` und `metadata` sind
optional.)

## `@Auth(config)` — Konfigurieren einer Methode {#authconfig--configuring-a-method}

`AuthConfig` (aus `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.43
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.43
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

Wählen Sie pro Projekt einen Stil.

## `BuiltInPolicies` — wiederverwendbare Policy-Definitionen {#builtinpolicies--reusable-policy-definitions}

Der Namespace `BuiltInPolicies` erzeugt Policy-Definitionen, die Sie
bei der Policy-Engine registrieren können:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.43: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Referenzierung per Name in `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Der Policy-Name folgt der im Helper gezeigten Konvention
(`role:admin`, `role:any:admin,support` usw.) — die Registrierung
setzt den Namen basierend auf der Logik des Helpers.

## Benutzerdefinierte Policies {#custom-policies}

Eine Policy ist eine `PolicyDefinition`:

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
**keinen** DI-Hook am Kontext gibt — schließen Sie die Abhängigkeiten, die Ihre
Policy benötigt, per Closure ein. Innerhalb jeder `@Public()`-Service-Methode lesen Sie die
verifizierten Auth- und Request-Metadaten des aktuellen Aufrufs über
`getCurrentInvocationContext()` aus `@omnitron-dev/titan/netron`.

## Audit-Logging, Sessions, Origin-Prüfungen und WebSocket-Auth {#audit-sessions-origin-and-ws-auth}

Über die Policy-Engine hinaus exportieren `@omnitron-dev/titan/netron/auth` und
`@omnitron-dev/titan/netron/transport/websocket` ergänzende Sicherheitsbausteine:

| Export | Einstiegspunkt | Rolle |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Strukturiertes Auth-/RPC-Audit-Logging mit Datei- oder In-Memory-Sinks |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Serverseitiges Session-Tracking und Widerrufsprüfungen |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Exakte `Origin`-Verifizierung für Cookie-authentifizierte Browser-Anfragen |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Akzeptiert entweder HTTP-only-Cookies oder `Authorization: Bearer`-Tokens |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Authentifiziert Upgrade-Handshakes und revalidiert WS-Zugangsdaten pro Aufruf |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Bindet einen festen ambienten `AuthContext` an einen vertrauenswürdigen lokalen Transport (zum Beispiel einen `0600`-Unix-Socket) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | RLS-Guard-Dekoratoren und Auth-zu-RLS-Kontext-Mapper |

## Service-ACLs vs. `@Auth` auf Methodenebene {#class-level-vs-method-level}

:::warning{title="`@Auth` gilt in `v0.4.43` nur auf Methodenebene"}
Platzieren Sie `@Auth(...)` **nicht** auf einer `@Service`-Klassendeklaration: `@Auth` ist
als Methodendekorator typisiert, und der Authorizer von Netron prüft ausschließlich
`METHOD_AUTH`-Metadaten auf Methodenebene (er liest niemals klassenweites `@Auth` oder
`AuthConfig.inherit` / `override`).
:::

Um eine Standard-Policy für jede Methode eines Service durchzusetzen und dabei
einzelne Methoden zu überschreiben, registrieren Sie eine Service-ACL am `AuthorizationManager` (mit
`__override: true` in einer Methoden-ACL, um den Service-Standard zu ersetzen) und aktivieren Sie
`authDefaultDeny: true` in `netron.configureAuth(...)`:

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

## HTTP-Autorität vor dem Listening einrichten {#install-http-authority-before-listening}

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
Einzel- als auch für Batch-Aufrufe. Das Konfigurieren der HTTP-Sicherheit nach dem Transportstart
wird zurückgewiesen. Das Ausnehmen eines initialen Logins von Double-Submit-CSRF nimmt ihn nicht
vom Origin-Gate aus.

`httpSecurity.authenticateEndpoint` steuert den integrierten Endpunkt `/netron/authenticate`.
Er ist für bestehende Clients standardmäßig auf `'enabled'` gesetzt. Anwendungen mit eigenem
nativen Anmelde-Service sollten ihn auf `'disabled'` setzen: Die integrierte Route liefert dann
404 zurück, ohne den Credential-Provider auszuführen oder einen Auth-Kontext zurückzugeben.
Wenn er aktiviert ist, erzwingt er die konfigurierte Origin-Policy auch dann, wenn kein Cookie gesendet wird.
Die RPC-CSRF-Ausnahmeliste nimmt diesen Endpunkt nicht von der Origin-Validierung aus.

Der Node-HTTP-Transport weist deklarierte oder gestreamte Request-Bodies oberhalb von
`maxRequestSize` mit HTTP 413 ab, bevor ein Service aufgerufen wird. Eine Abweisung darf nicht aus
dem Node-Request-Callback entkommen oder den Server beenden. Ein Verbindungsabbruch durch den Client
bricht außerdem einen ausstehenden Response-Stream ab, einschließlich des Falls, dass die Antwort bereitsteht,
nachdem die Verbindung bereits geschlossen wurde.

Der Credential-Verifier kann eine opake Session gegen eine Datenbank auflösen; ein JWT
ist nicht erforderlich. Deaktivieren Sie den Authentication-Token-Cache, wenn ein Rollen-/Session-Widerruf
bereits bei der allernächsten Anfrage greifen muss und es kein explizites Cache-Invalidierungsprotokoll
gibt. Sensible Zustandsübergänge sollten die Session-Zugehörigkeit innerhalb derselben
Transaktion erneut prüfen, die die Zugangsdaten ändert.

`issueTokens` und `clearTokens` veröffentlichen Cookies über den nativen Request-Scope.
Akzeptieren Sie niemals Metadaten zur Token-Ausstellung oder `authContext` von einem Client. Der HTTP-Transport
rekonstruiert die Autorität aus den verifizierten Zugangsdaten. Ein Service, der
`withAuthRLSContext` verwendet, kann den aktuellen Server-Scope über
`getCurrentRLSAuthContext()` lesen; anonyme Aufrufe müssen ihren eigenen leeren
Scope erhalten, anstatt einen umschließenden Akteur zu erben.

## Verifizierungsfehler vs. Service-Ausfall {#verification-failure-versus-service-failure}

Abgelehnte Zugangsdaten und ein nicht verfügbarer Credential-Verifier haben unterschiedliche
Bedeutungen. Geben Sie das reguläre Ergebnis für ungültige Zugangsdaten bei einem Token zurück, das der
Verifier erfolgreich geprüft und abgelehnt hat. Werfen Sie `AuthenticationUnavailableError`
bei einem Ausfall der Datenbank, des Identity-Providers oder einer gleichwertigen Verifizierungsinfrastruktur.
Das native Authentifizierungs-Timeout verwendet dasselbe Unavailable-Ergebnis.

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
Cookies. Diese Unterscheidung bleibt bei Einzelanfragen sowie sowohl bei sequentiellen als auch bei
parallelen Batches erhalten. So kann ein Editor während eines Ausfalls seinen Entwurf behalten, ohne
Autorität aus einer zwischengespeicherten Browser-Identität zu gewähren. Die öffentliche Antwort lässt
den zugrunde liegenden Datenbank-/Provider-Fehler weg.

## Fehlersemantik {#failure-semantics}

Der Netron-Durchsetzungspfad wirft einen einfachen `TitanError`, der einen
Fehler-**Code** trägt (nicht die Unterklassen `AuthError`/`PermissionError`):

| Fehler                                  | Geworfen                                     | Code / Status                |
| --------------------------------------- | -------------------------------------------- | ---------------------------- |
| Keine Zugangsdaten                      | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Ungültiges Token                        | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Authentifiziert, aber Policy verweigert | `TitanError`                                 | `FORBIDDEN` / 403            |

Unterscheiden Sie anhand des **Codes**, nicht anhand der Klasse — z. B.
`err.code === ErrorCode.UNAUTHORIZED` vs. `ErrorCode.FORBIDDEN` (oder dem
401/403-HTTP-Status). Die Klassen `AuthError` / `PermissionError` existieren zwar
im Errors-Modul (beide erben von `HttpError`, das von `TitanError` erbt),
aber der Auth-Layer instanziiert sie nicht, sodass
`instanceof AuthError` auf einen geworfenen Auth-Fehler nicht zutrifft.

## Anti-Patterns {#anti-patterns}

- **Auth-Prüfungen in Methodenrümpfen.** Unterläuft das Policy-Framework.
  Verwenden Sie `@Auth(...)`. Inline-Prüfungen duplizieren die Policy und driften
  vom Rest der Codebasis weg.
- **Einzelner Super-Scope (`'admin'`).** Ein flaches Scope-Modell bricht
  bei Wachstum zusammen. Bevorzugen Sie hierarchische Scopes (`orders:*`,
  `orders:read`, `orders:write`), sodass Sie nach dem Prinzip der minimalen Rechte gewähren können.
- **Auth als einzige Prüfung.** Auth besagt, *wer* aufrufen darf. Es besagt
  nicht, *ob die Eingabe gültig ist* oder *ob sich die Ressource im
  richtigen Zustand befindet*. Kombinieren Sie dies mit `@Validate` und Domänenprüfungen.
