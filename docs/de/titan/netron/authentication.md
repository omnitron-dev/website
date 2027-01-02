---
sidebar_position: 4
id: "de/titan/netron/authentication"
slug: "/de/docs/titan/netron/authentication"
title: "Authentifizierung"
description: "AuthenticationManager, AuthorizationManager, BuiltInPolicies und AuthConfig."
locale: "de"
canonicalId: "titan/netron/authentication"
canonicalSha256: "840d9a8e0764ad0e"
---

# Authentifizierung {#authentication}

:::info
Diese Seite ist die Netron-Layer-Referenz für `AuthConfig`,
PolicyEngine und die `BuiltInPolicies`-Bibliothek. Für die
End-to-End-Autorisierungsoberfläche (Berechtigungsgrammatik,
benutzerspezifische Overrides, RLS-Bridge, Audit) beginnen Sie unter
[Authentifizierung & Autorisierung](../../auth/index.md). Für
die übergeordneten Fassaden-Decorators, die zu der unten gezeigten
`@Auth({policies})`-Form kompiliert werden, siehe [Berechtigungen →
Scopes](../../auth/permissions.md#scopes).
:::

Netron trennt **Authentifizierung** (wer ist der Aufrufer?) von
**Autorisierung** (darf dieser Aufrufer das tun?). Zwei
Manager, eine gemeinsame Policy-Engine, zusammensetzbare Policies.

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

| Manager                  | Aufgabe                                                        |
| ------------------------ | -------------------------------------------------------------- |
| `AuthenticationManager`  | Zugangsdaten validieren, einen Auth-Kontext erzeugen           |
| `AuthorizationManager`   | Policies gegen den Auth-Kontext auswerten                      |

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

Beim Anwendungsstart übergeben Sie die Authentifizierungs- und Autorisierungsmanager an `netron.configureAuth`. Das [Session-Tutorial](../../tutorial/03-auth.md#wire-the-module) verbindet das Shared-Session-Preset mit PostgreSQL und bindet beide Manager ein, bevor der HTTP-Listener startet.

## Eine Aufrufentscheidung über alle Transporte hinweg {#one-invocation-decision-across-transports}

HTTP und die persistenten Netron-Transporte verwenden dieselbe Autorisierungsentscheidung:
registrierte Service-ACLs, dann deklarierte Methodenanforderungen, dann optional
`authDefaultDeny`. Ein fehlender Authentifizierungs- oder Autorisierungsmanager deaktiviert niemals
eine explizit geschützte Methode. Konfigurieren Sie die erforderlichen Identitäts- und Policy-Provider;
Anfragen ohne ausreichende Berechtigung werden abgewiesen, bevor die Methode ausgeführt wird.

Bei `authDefaultDeny: true` benötigt eine veröffentlichte Methode eine ACL oder eine explizite
Autorisierungsdeklaration. Ein bloßes `@Public()` ist eine Freigabe nach außen, keine Berechtigung. Deklarieren Sie
beabsichtigten anonymen Zugriff explizit. Eine nicht verfügbare Service-Instanz oder fehlende
Autorisierungsmetadaten führen zu einem Service-Unavailable-Fehler, anstatt Prüfungen
zu umgehen. Die HTTP-Pipeline benötigt während der Konfiguration den Peer-Logger, damit fehlgeschlagene
Prüfungen über den normalen Diagnosepfad laufen.

Die Service-Auswahl erfolgt vor der Autorisierung. Für die ACL- und Policy-Auswertung wird die exakte
veröffentlichte Service-Identität verwendet, einschließlich Batch-HTTP-Aufrufen. Die Auswahl einer Version
wertet niemals die Berechtigungen einer anderen Version aus.

## Weiterleitung über ein Gateway {#forwarding-through-a-gateway}

Die Veröffentlichung eines Remote-`Interface` an einem anderen Netron-Endpunkt schafft eine
Delegationsgrenze. Registrieren Sie eine `AuthorizationManager`-ACL für den weitergeleiteten Service oder
die Methode an diesem Gateway. Netron prüft den tatsächlichen eingehenden Aufrufer gegen diese
ACL, bevor weitergeleitet wird; die Upstream-Zugangsdaten des Gateways gewähren seinen Clients
keinen Zugriff. Fehlende ACLs lehnen die Anfrage ab, einschließlich anonymer Anfragen
und HTTP-Authentifizierungsausnahmen. Der Widerruf einer ACL gilt für nachfolgende Aufrufe
und Property-Operationen auf bestehenden Verbindungen.

Der Upstream-Service wendet weiterhin seine eigenen Guards an. Definitionen tragen Transporteinschränkungen,
keine ausführbaren Autorisierungs-Policies, daher muss das Gateway eine
eigene Delegations-Policy deklarieren. Vertrauenswürdige lokale Aufrufe über ein Interface behalten ihren
In-Process-Vertrag bei. Bevorzugen Sie eng gefasste Methodenfreigaben und explizite Service-Versionen.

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

Gegen diese Struktur prüfen `AuthConfig`-Policies. (`userId`, `roles`
und `permissions` sind erforderlich; `scopes`, `claims`, `token` und `metadata` sind
optional.)

## `@Auth(config)` — eine Methode konfigurieren {#authconfig--configuring-a-method}

`AuthConfig` (aus `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.47
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.47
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

Wählen Sie einen Stil pro Projekt.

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
  // 21 built-in helpers in v0.4.47: requireAuth, requireAnyPermission,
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
**keinen** DI-Hook auf dem Kontext gibt — schließen Sie die von Ihrer
Policy benötigten Abhängigkeiten per Closure ein. Innerhalb jeder `@Public()`-Service-Methode lesen Sie die verifizierten Auth- und Request-Metadaten des aktuellen
Aufrufs über
`getCurrentInvocationContext()` aus `@omnitron-dev/titan/netron`.

## Audit-Logging, Sessions, Origin-Prüfungen und WebSocket-Auth {#audit-sessions-origin-and-ws-auth}

Über die Policy-Engine hinaus exportieren `@omnitron-dev/titan/netron/auth` und
`@omnitron-dev/titan/netron/transport/websocket` begleitende
Sicherheitsbausteine:

| Export | Einstiegspunkt | Rolle |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Strukturiertes Auth-/RPC-Audit-Logging mit Datei- oder In-Memory-Sinks |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Serverseitiges Session-Tracking und Widerrufsprüfungen |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Exakte `Origin`-Verifizierung für Cookie-authentifizierte Browser-Anfragen |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Entweder HTTP-only-Cookies oder `Authorization: Bearer`-Tokens akzeptieren |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Upgrade-Handshakes authentifizieren und WS-Zugangsdaten pro Aufruf erneut validieren |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Einen festen Ambient-`AuthContext` an einen vertrauenswürdigen lokalen Transport binden (zum Beispiel einen `0600`-Unix-Socket) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | RLS-Guard-Decorators und Auth-zu-RLS-Kontext-Mapper |

## Service-ACLs vs. methodenbezogenes `@Auth` {#class-level-vs-method-level}

:::warning{title="`@Auth` ist in `v0.4.47` nur auf Methodenebene verfügbar"}
Platzieren Sie `@Auth(...)` **nicht** auf einer `@Service`-Klassendeklaration: `@Auth` ist
als Methoden-Decorator typisiert, und der Authorizer von Netron prüft ausschließlich methodenbezogene
`METHOD_AUTH`-Metadaten (er liest niemals klassenbezogenes `@Auth` oder
`AuthConfig.inherit` / `override`).
:::

Um eine Standard-Policy über jede Methode eines Service durchzusetzen und gleichzeitig
einzelne Methoden zu überschreiben, registrieren Sie eine Service-ACL am `AuthorizationManager` (mit
`__override: true` auf einer Methoden-ACL, um den Service-Standard zu ersetzen) und aktivieren Sie
`authDefaultDeny: true` in `NetronOptions` — über
`new Netron(logger, { authDefaultDeny: true })` oder
`Application.create({ config: { netron: { authDefaultDeny: true } } })`
(Hinweis: `netron.configureAuth(...)` akzeptiert nur
`{ tokenTransport?, allowedOrigins?, httpSecurity? }` und kein
`authDefaultDeny`). Für eigenständige ACL-Prüfungen außerhalb von `Netron` übergeben Sie
`{ authDefaultDeny: true }` direkt an
`new AuthorizationManager(logger, { authDefaultDeny: true })` (erfordert eine
passende ACL vor dem Super-Admin-Bypass; der eigenständige `AuthorizationManager`
wertet keine Methoden-Decorators aus):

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

## HTTP-Autorität vor dem Listening installieren {#install-http-authority-before-listening}

Konfigurieren Sie native Authentifizierung und Cookie-Sicherheit, bevor Sie den HTTP-Transport
starten. Greifen Sie nicht aus einem `afterStart`-Hook in die private Middleware-Pipeline eines Transports
ein: Der Socket kann zu diesem Zeitpunkt bereits Anfragen annehmen.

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

Der HTTP-Server installiert diese Gates während der Peer-Bindung vor `listen`, sowohl
für Einzel- als auch für Batch-Aufrufe. Das Konfigurieren von HTTP-Sicherheit nach dem Transport-Start
wird abgelehnt. Die Ausnahme eines initialen Logins von Double-Submit-CSRF nimmt ihn nicht
vom Origin-Gate aus.

`httpSecurity.authenticateEndpoint` steuert den integrierten `/netron/authenticate`-Endpunkt.
Standardmäßig ist er für bestehende Clients auf `'enabled'` gesetzt. Anwendungen mit einem eigenen
nativen Anmelde-Service sollten ihn auf `'disabled'` setzen: Die integrierte Route liefert dann
404 zurück, ohne den Credential-Provider auszuführen oder einen Auth-Kontext zurückzugeben.
Wenn er aktiviert ist, erzwingt er die konfigurierte Origin-Policy selbst dann, wenn kein Cookie gesendet wird.
Die RPC-CSRF-Ausnahmeliste nimmt diesen Endpunkt nicht von der Origin-Validierung aus.

Der Node-HTTP-Transport lehnt deklarierte oder gestreamte Request-Bodys oberhalb von
`maxRequestSize` mit HTTP 413 ab, bevor ein Service aufgerufen wird. Die Ablehnung darf nicht aus
dem Node-Request-Callback entweichen oder den Server beenden. Ein Client-Disconnect bricht außerdem
einen ausstehenden Response-Stream ab, einschließlich des Falls, dass die Antwort erst bereitsteht, nachdem die
Verbindung bereits geschlossen wurde.

Der Credential-Verifier kann eine opake Session gegen eine Datenbank auflösen; ein JWT
ist nicht erforderlich. `AuthenticationManager` cached verifizierte Tokens standardmäßig
(`60_000` ms TTL, `10_000` Einträge), klont `AuthContext` pro Zulassung flach
(`bindToken`), sodass zwei Tokens oder Geräte, die denselben Principal teilen, in
`contextTokens` unabhängig bleiben, übergibt serverseitig aufgelöstes `{ transport, serviceName, methodName }`
an `validateToken(token, target)` für methodenbezogene Service-Tokens und gibt
`AuthenticationUnavailableError` (HTTP `503`) zurück, wenn eine Cache-Invalidierung mit
einer laufenden Prüfung kollidiert. Nach dem Widerruf einer Session an ihrer Quelle invalidieren Sie den lokalen
Cache auf **jeder** bedienenden Instanz (`netron.revokeToken` /
`netron.revokeUserSessions`, wobei die Änderung an der Quelle vor der Invalidierung festgeschrieben wird) —
oder deaktivieren Sie den Authentifizierungs-Token-Cache, falls ein Widerruf bereits beim
allernächsten HTTP- oder laufenden WebSocket-Aufruf ohne instanzübergreifende Invalidierung wirksam werden muss.
Sensible Zustandsübergänge sollten die Session-Eigentümerschaft innerhalb
derselben Transaktion erneut prüfen, die auch die Zugangsdaten ändert.

`issueTokens` und `clearTokens` veröffentlichen Cookies über den nativen Request-Scope.
Akzeptieren Sie niemals Token-Ausgabe-Metadaten oder `authContext` von einem Client. Der HTTP-Transport
rekonstruiert die Autorität aus den verifizierten Zugangsdaten. Ein Service, der
`withAuthRLSContext` verwendet, kann den aktuellen Server-Scope über
`getCurrentRLSAuthContext()` auslesen; anonyme Aufrufe müssen ihren eigenen leeren
Scope erhalten, statt einen umschließenden Akteur zu erben.

## Verifizierungsfehler versus Service-Fehler {#verification-failure-versus-service-failure}

Abgelehnte Zugangsdaten und ein nicht verfügbarer Credential-Verifier haben unterschiedliche
Bedeutungen. Geben Sie das reguläre Ergebnis für ungültige Zugangsdaten zurück, wenn ein Token vom
Verifier erfolgreich geprüft und abgewiesen wurde. Werfen Sie `AuthenticationUnavailableError`
bei einem Ausfall einer Datenbank, eines Identity-Providers oder einer gleichwertigen Verifizierungsinfrastruktur.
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
`authentication_unavailable` zurück; er führt weder einen anonymen Handler aus noch löscht er
Cookies. Diese Unterscheidung bleibt sowohl bei Einzelanfragen als auch bei sequentiellen
und parallelen Batches erhalten. Sie ermöglicht es einem Editor, während eines Ausfalls seinen Entwurf zu behalten, ohne
Autorität aus einer zwischengespeicherten Browser-Identität zu gewähren. Die öffentliche Antwort lässt den
zugrunde liegenden Datenbank-/Provider-Fehler weg.

## Fehlersemantik {#failure-semantics}

Der Durchsetzungspfad von Netron wirft einen einfachen `TitanError` mit einem
Fehler-**Code** (nicht die Unterklassen `AuthError`/`PermissionError`):

| Fehlerfall                               | Geworfen     | Code / Status        |
| ---------------------------------------- | ------------ | -------------------- |
| Keine Zugangsdaten                       | `TitanError` | `UNAUTHORIZED` / 401 |
| Ungültiges Token                         | `TitanError` | `UNAUTHORIZED` / 401 |
| Authentifiziert, aber Policy abgelehnt   | `TitanError` | `FORBIDDEN` / 403    |

Unterscheiden Sie anhand des **Codes**, nicht anhand der Klasse — z. B.
`err.code === ErrorCode.UNAUTHORIZED` gegenüber `ErrorCode.FORBIDDEN` (oder dem
HTTP-Status 401/403). Die Klassen `AuthError` / `PermissionError` existieren
zwar im Errors-Modul (beide erben von `HttpError`, das wiederum von
`TitanError` erbt), werden aber von der Auth-Schicht nicht instanziiert, sodass
`instanceof AuthError` bei einem geworfenen Auth-Fehler nicht zutrifft.

## Anti-Patterns {#anti-patterns}

- **Auth-Prüfungen in Methodenrümpfen.** Unterläuft das Policy-Framework.
  Verwenden Sie `@Auth(...)`. Inline-Prüfungen duplizieren die Policy und driften
  vom Rest der Codebasis weg.
- **Einzelner Super-Scope (`'admin'`).** Ein flaches Scope-Modell bricht
  bei Wachstum zusammen. Bevorzugen Sie hierarchische Scopes (`orders:*`,
  `orders:read`, `orders:write`), sodass Sie Berechtigungen nach dem Prinzip der minimalen Rechtevergabe gewähren können.
- **Auth als einzige Prüfung.** Auth besagt, *wer* aufrufen darf. Es sagt
  nicht aus, *ob die Eingabe gültig ist* oder *ob sich die Ressource im
  richtigen Zustand befindet*. Kombinieren Sie dies mit `@Validate` und fachlichen Prüfungen.
