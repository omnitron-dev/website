---
sidebar_position: 4
id: "de/titan/netron/authentication"
slug: "/de/docs/titan/netron/authentication"
title: "Authentifizierung"
description: "Referenz zu AuthenticationManager, AuthorizationManager, BuiltInPolicies und AuthConfig."
locale: "de"
canonicalId: "titan/netron/authentication"
canonicalSha256: "afb248ee5b81d2e0"
---

# Authentifizierung {#authentication}

:::info
Diese Seite ist die Referenz auf Netron-Ebene für `AuthConfig`,
PolicyEngine und die `BuiltInPolicies`-Bibliothek. Für die
End-to-End-Autorisierungsoberfläche (Berechtigungsgrammatik,
benutzerspezifische Überschreibungen, RLS-Bridge, Audit) beginnen Sie bei
[Authentifizierung & Autorisierung](../../auth/index.md). Für die
übergeordneten Fassaden-Dekoratoren, die auf die unten gezeigte
Form `@Auth({policies})` kompiliert werden, siehe [Berechtigungen →
Scopes](../../auth/permissions.md#scopes).
:::

Netron trennt **Authentifizierung** (Wer ist der Aufrufer?) von
**Autorisierung** (Darf dieser Aufrufer das tun?). Zwei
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

Übergeben Sie beim Anwendungsstart den Authentifizierungs- und den Autorisierungsmanager an `netron.configureAuth`. Das [Session-Tutorial](../../tutorial/03-auth.md#wire-the-module) verbindet das Shared-Session-Preset mit PostgreSQL und bindet beide Manager ein, bevor der HTTP-Listener startet.

## Eine einheitliche Aufrufentscheidung über alle Transporte hinweg {#one-invocation-decision-across-transports}

HTTP und die persistenten Netron-Transporte verwenden dieselbe Autorisierungsentscheidung:
registrierte Service-ACLs, dann deklarierte Methodenanforderungen, dann optional
`authDefaultDeny`. Ein fehlender Authentifizierungs- oder Autorisierungsmanager
deaktiviert niemals eine explizit geschützte Methode. Konfigurieren Sie die
erforderlichen Identitäts- und Policy-Provider; Anfragen ohne ausreichende
Berechtigung werden abgewiesen, bevor die Methode ausgeführt wird.

Bei `authDefaultDeny: true` benötigt eine veröffentlichte Methode eine ACL oder eine
explizite Autorisierungsdeklaration. Ein reines `@Public()` ist eine Freigabe nach
außen, keine Berechtigung. Deklarieren Sie einen beabsichtigten anonymen Zugriff
explizit. Eine nicht verfügbare Service-Instanz oder fehlende Autorisierungsmetadaten
führen zu einem Service-Unavailable-Fehler, anstatt Prüfungen zu umgehen. Die
HTTP-Pipeline benötigt während der Konfiguration den Peer-Logger, damit
fehlgeschlagene Prüfungen den normalen Diagnosepfad durchlaufen.

Die Service-Auswahl erfolgt vor der Autorisierung. Für die ACL- und Policy-Auswertung
wird die exakte veröffentlichte Service-Identität herangezogen, einschließlich
Batch-HTTP-Aufrufen. Die Auswahl einer Version wertet niemals die Berechtigungen
einer anderen Version aus.

## Weiterleitung über ein Gateway {#forwarding-through-a-gateway}

Das Veröffentlichen eines Remote-`Interface` an einem anderen Netron-Endpunkt schafft
eine Delegationsgrenze. Registrieren Sie an diesem Gateway eine
`AuthorizationManager`-ACL für den weitergeleiteten Service oder die weitergeleitete
Methode. Netron prüft den tatsächlichen eingehenden Aufrufer vor der Weiterleitung
gegen diese ACL; die Upstream-Zugangsdaten des Gateways gewähren seinen Clients keinen
Zugriff. Fehlende ACLs führen zur Ablehnung der Anfrage, einschließlich anonymer
Anfragen und Ausnahmen von der HTTP-Authentifizierung. Ein Widerruf der ACL gilt für
nachfolgende Aufrufe und Property-Operationen auf bestehenden Verbindungen.

Der Upstream-Service wendet weiterhin seine eigenen Guards an. Definitionen tragen
Transporteinschränkungen, keine ausführbaren Autorisierungs-Policies, sodass das
Gateway seine eigene Delegations-Policy deklarieren muss. Vertrauenswürdige lokale
Aufrufe über ein Interface behalten ihren In-Process-Vertrag bei. Bevorzugen Sie eng
gefasste Methodenfreigaben und explizite Service-Versionen.

## Auth-Kontext {#auth-context}

Jeder authentifizierte Aufruf führt einen Auth-Kontext mit:

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

Gegen diese Struktur gleichen `AuthConfig`-Policies ab. (`userId`, `roles`
und `permissions` sind erforderlich; `scopes` ist optional.)

## `@Auth(config)` — Konfigurieren einer Methode {#authconfig--configuring-a-method}

`AuthConfig` (aus `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // inherit class-level policies
  override?:     boolean;      // override class-level policies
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
  // …~18 helpers in the source: requireAnyPermission, requireScope,
  // requireResourceOwner, requireIP, requireRateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Referenzierung über den Namen in `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Der Policy-Name folgt der im Helper gezeigten Konvention
(`role:admin`, `role:any:admin,support` usw.) — die Registrierung
legt den Namen anhand der Logik des Helpers fest.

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
**keinen** DI-Hook am Kontext gibt — schließen Sie die von Ihrer Policy benötigten
Abhängigkeiten per Closure ein. Innerhalb jeder `@Public()`-Service-Methode lesen Sie
die verifizierten Auth- und Request-Metadaten des aktuellen Aufrufs über
`getCurrentInvocationContext()` aus `@omnitron-dev/titan/netron`.

## Audit-Logging, Sessions, Origin-Prüfungen und WebSocket-Authentifizierung {#audit-sessions-origin-and-ws-auth}

Über die Policy-Engine hinaus exportieren `@omnitron-dev/titan/netron/auth` und
`@omnitron-dev/titan/netron/transport/websocket` begleitende Sicherheitsbausteine:

| Export | Einstiegspunkt | Rolle |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Strukturiertes Auth-/RPC-Audit-Logging mit Datei- oder In-Memory-Sinks |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Serverseitige Session-Verfolgung und Widerrufsprüfungen |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Exakte `Origin`-Verifizierung für Cookie-authentifizierte Browser-Anfragen |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Akzeptiert entweder HTTP-only-Cookies oder `Authorization: Bearer`-Tokens |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Upgrade-Handshakes authentifizieren und WS-Zugangsdaten pro Aufruf erneut validieren |

## Klassenebene vs. Methodenebene {#class-level-vs-method-level}

Beides funktioniert; die Methodenebene überschreibt die Klassenebene für diese Methode:

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                     // class-level default
class OrdersService {
  @Public()                                          // inherits class-level
  async list() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })                    // override
  async listPublic() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })                        // override
  async deleteAll() { /* … */ }
}
```

Verwenden Sie die Flags `inherit` / `override` in `AuthConfig`, um die
Kombinationssemantik für feingranulare Fälle zu steuern.

## HTTP-Autorität vor dem Listening installieren {#install-http-authority-before-listening}

Konfigurieren Sie die native Authentifizierung und Cookie-Sicherheit, bevor Sie den
HTTP-Transport starten. Greifen Sie nicht aus einem `afterStart`-Hook in die private
Middleware-Pipeline eines Transports ein: Zu diesem Zeitpunkt kann der Socket bereits
Anfragen annehmen.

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

Der HTTP-Server installiert diese Gates während des Peer-Bindings, vor `listen`,
sowohl für einzelne Aufrufe als auch für Batch-Aufrufe. Eine Konfiguration der
HTTP-Sicherheit nach dem Start des Transports wird zurückgewiesen. Die Ausnahme eines
initialen Logins von Double-Submit-CSRF befreit diesen nicht vom Origin-Gate.

`httpSecurity.authenticateEndpoint` steuert den integrierten Endpunkt
`/netron/authenticate`. Für bestehende Clients ist er standardmäßig auf `'enabled'`
gesetzt. Anwendungen mit eigenem nativen Anmelde-Service sollten ihn auf `'disabled'`
setzen: Die integrierte Route gibt dann 404 zurück, ohne den Credential-Provider
auszuführen oder einen Auth-Kontext zurückzugeben. Wenn er aktiviert ist, erzwingt er
die konfigurierte Origin-Policy auch dann, wenn kein Cookie gesendet wird. Die
RPC-CSRF-Ausnahmeliste befreit diesen Endpunkt nicht von der Origin-Validierung.

Der Node-HTTP-Transport lehnt deklarierte oder gestreamte Request-Bodies oberhalb von
`maxRequestSize` mit HTTP 413 ab, bevor ein Service aufgerufen wird. Die Ablehnung darf
nicht aus dem Node-Request-Callback entweichen oder den Server beenden. Ein
Verbindungsabbruch durch den Client bricht ebenfalls einen ausstehenden Response-Stream
ab, auch wenn die Antwort erst bereitsteht, nachdem die Verbindung bereits geschlossen wurde.

Der Credential-Verifier kann eine opake Session gegen eine Datenbank auflösen; ein JWT
ist nicht erforderlich. Deaktivieren Sie den Authentifizierungs-Token-Cache, wenn ein
Rollen-/Session-Widerruf bereits die unmittelbar nächste Anfrage betreffen muss und kein
explizites Cache-Invalidierungsprotokoll vorhanden ist. Sensitive Zustandsübergänge
sollten die Session-Zugehörigkeit innerhalb derselben Transaktion erneut prüfen, die
die Zugangsdaten ändert.

`issueTokens` und `clearTokens` veröffentlichen Cookies über den nativen Request-Scope.
Akzeptieren Sie niemals Token-Ausstellungs-Metadaten oder `authContext` von einem Client.
Der HTTP-Transport rekonstruiert die Autorität aus den verifizierten Zugangsdaten. Ein
Service, der `withAuthRLSContext` verwendet, kann den aktuellen Server-Scope über
`getCurrentRLSAuthContext()` auslesen; anonyme Aufrufe müssen ihren eigenen leeren
Scope erhalten, anstatt einen umschließenden Akteur zu erben.

## Verifizierungsfehler versus Dienstfehler {#verification-failure-versus-service-failure}

Abgelehnte Zugangsdaten und ein nicht verfügbarer Credential-Verifier haben
unterschiedliche Bedeutungen. Geben Sie das reguläre Ergebnis für ungültige Zugangsdaten
bei einem Token zurück, das der Verifier erfolgreich geprüft und abgelehnt hat. Werfen Sie
`AuthenticationUnavailableError` bei einem Ausfall der Datenbank, des Identity-Providers
oder einer gleichwertigen Verifizierungsinfrastruktur. Das native
Authentifizierungs-Timeout verwendet dasselbe Nicht-Verfügbarkeits-Ergebnis.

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
`authentication_unavailable` zurück; er führt keinen anonymen Handler aus und löscht
keine Cookies. Diese Unterscheidung bleibt bei Einzelanfragen sowie sowohl bei
sequenziellen als auch bei parallelen Batches erhalten. Dadurch kann ein Editor seinen
Entwurf während eines Ausfalls behalten, ohne aus einer zwischengespeicherten
Browser-Identität heraus Berechtigungen zu gewähren. Die öffentliche Antwort lässt den
zugrunde liegenden Datenbank-/Provider-Fehler weg.

## Fehlersemantik {#failure-semantics}

Der Netron-Durchsetzungspfad wirft einen einfachen `TitanError`, der einen
Fehler-**Code** trägt (nicht die Unterklassen `AuthError`/`PermissionError`):

| Fehler                                       | Geworfen                                     | Code / Status                |
| -------------------------------------------- | -------------------------------------------- | ---------------------------- |
| Keine Zugangsdaten                           | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Ungültiges Token                             | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Authentifiziert, aber Policy verweigert      | `TitanError`                                 | `FORBIDDEN` / 403            |

Unterscheiden Sie anhand des **Codes**, nicht anhand der Klasse — z. B.
`err.code === ErrorCode.UNAUTHORIZED` vs. `ErrorCode.FORBIDDEN` (oder anhand des
401/403-HTTP-Status). Die Klassen `AuthError` / `PermissionError` existieren zwar im
Errors-Modul (beide erben von `HttpError`, das von `TitanError` erbt), aber die
Auth-Schicht instanziiert sie nicht, sodass `instanceof AuthError` auf einen
geworfenen Auth-Fehler nicht zutrifft.

## Anti-Patterns {#anti-patterns}

- **Auth-Prüfungen in Methodenrümpfen.** Unterläuft das Policy-Framework.
  Verwenden Sie `@Auth(...)`. Inline-Prüfungen duplizieren die Policy und driften
  vom Rest der Codebasis weg.
- **Einzelner Super-Scope (`'admin'`).** Ein flaches Scope-Modell bricht bei
  Wachstum zusammen. Bevorzugen Sie hierarchische Scopes (`orders:*`,
  `orders:read`, `orders:write`), damit Sie nach dem Prinzip der minimalen
  Rechtevergabe gewähren können.
- **Auth als einzige Prüfung.** Auth sagt, *wer* aufrufen darf. Sie sagt
  nicht, *ob die Eingabe gültig ist* oder *ob sich die Ressource im
  richtigen Zustand befindet*. Kombinieren Sie sie mit `@Validate` und Domänenprüfungen.
