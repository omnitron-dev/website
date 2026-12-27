---
sidebar_position: 4
id: "de/titan/netron/authentication"
slug: "/de/docs/titan/netron/authentication"
title: "Authentifizierung"
description: "Referenz zu AuthenticationManager, AuthorizationManager, BuiltInPolicies und AuthConfig."
locale: "de"
canonicalId: "titan/netron/authentication"
canonicalSha256: "c2b89a9f809f6372"
---

# Authentifizierung {#authentication}

:::info
Diese Seite ist die Netron-Layer-Referenz für `AuthConfig`,
PolicyEngine und die Bibliothek `BuiltInPolicies`. Für die
durchgängige Autorisierungsoberfläche (Berechtigungsgrammatik,
benutzerspezifische Überschreibungen, RLS-Bridge, Audit) beginnen Sie unter
[Authentifizierung & Autorisierung](../../auth/index.md). Die
übergeordneten Fassaden-Dekoratoren, die in die unten gezeigte
Form `@Auth({policies})` kompiliert werden, finden Sie unter [Berechtigungen →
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

Beim Anwendungsstart übergeben Sie den Authentication- und den Authorization-Manager an `netron.configureAuth`. Das [Session-Tutorial](../../tutorial/03-auth.md#wire-the-module) verbindet das Shared-Session-Preset mit PostgreSQL und hängt beide Manager ein, bevor der HTTP-Listener startet.

## Eine einheitliche Aufrufentscheidung über alle Transporte hinweg {#one-invocation-decision-across-transports}

HTTP und die persistenten Netron-Transporte verwenden dieselbe Autorisierungsentscheidung:
registrierte Service-ACLs, dann deklarierte Methodenanforderungen, danach optional
`authDefaultDeny`. Ein fehlender Authentication- oder Authorization-Manager deaktiviert niemals
eine explizit geschützte Methode. Konfigurieren Sie die erforderlichen Identitäts- und Policy-Provider;
Anfragen ohne ausreichende Berechtigung werden abgewiesen, bevor die Methode ausgeführt wird.

Bei `authDefaultDeny: true` benötigt eine veröffentlichte Methode eine ACL oder eine explizite
Autorisierungsdeklaration. Ein bloßes `@Public()` ist eine Freigabe nach außen, keine Berechtigung. Deklarieren Sie
beabsichtigten anonymen Zugriff explizit. Eine nicht verfügbare Service-Instanz oder fehlende
Autorisierungsmetadaten erzeugen einen Service-Unavailable-Fehler, anstatt Prüfungen
zu umgehen. Die HTTP-Pipeline benötigt während der Konfiguration den Peer-Logger, damit fehlgeschlagene
Prüfungen den normalen Diagnosepfad nutzen können.

Die Service-Auswahl erfolgt vor der Autorisierung. Für die ACL- und Policy-Auswertung wird
die exakte veröffentlichte Service-Identität verwendet, einschließlich bei HTTP-Batch-Aufrufen. Die Auswahl einer Version
wertet niemals die Berechtigungen einer anderen Version aus.

## Weiterleitung über ein Gateway {#forwarding-through-a-gateway}

Das Veröffentlichen eines Remote-`Interface` an einem anderen Netron-Endpunkt schafft eine
Delegationsgrenze. Registrieren Sie an diesem Gateway eine `AuthorizationManager`-ACL für den weitergeleiteten Service oder
die Methode. Netron prüft vor der Weiterleitung den tatsächlich eingehenden Aufrufer gegen diese
ACL; die Upstream-Zugangsdaten des Gateways gewähren dessen Clients keinen
Zugriff. Fehlende ACLs führen zur Ablehnung der Anfrage, einschließlich anonymer Anfragen
und Ausnahmen von der HTTP-Authentifizierung. Ein Widerruf einer ACL gilt für nachfolgende Aufrufe
und Property-Operationen auf bestehenden Verbindungen.

Der Upstream-Service wendet weiterhin seine eigenen Guards an. Definitionen tragen Transportbeschränkungen,
keine ausführbaren Autorisierungs-Policies, sodass das Gateway eine eigene
Delegations-Policy deklarieren muss. Vertrauenswürdige lokale Aufrufe über ein Interface behalten ihren
In-Process-Vertrag bei. Bevorzugen Sie eng gefasste Methodenfreigaben und explizite Service-Versionen.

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

Dies ist die Struktur, gegen welche die `AuthConfig`-Policies abgleichen. (`userId`, `roles`
und `permissions` sind erforderlich; `scopes` ist optional.)

## `@Auth(config)` — Methode konfigurieren {#authconfig--configuring-a-method}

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

Wählen Sie pro Projekt einen einheitlichen Stil.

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
Policy benötigten Abhängigkeiten per Closure ein. Die genauen Typdefinitionen befinden sich in `netron/auth/policy-engine.ts`
und `netron/auth/types.ts`.

## Klassenebene vs. Methodenebene {#class-level-vs-method-level}

Beides funktioniert; die Methodenebene überschreibt für diese Methode die Klassenebene:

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

Konfigurieren Sie die native Authentifizierung und Cookie-Sicherheit, bevor Sie den HTTP-Transport
starten. Greifen Sie nicht aus einem `afterStart`-Hook in die private Middleware-Pipeline eines Transports ein:
Der Socket kann zu diesem Zeitpunkt bereits Anfragen annehmen.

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

Der HTTP-Server installiert diese Gates während des Peer-Bindings, vor `listen`, sowohl
für einzelne als auch für Batch-Aufrufe. Das Konfigurieren der HTTP-Sicherheit nach dem Start des Transports
wird zurückgewiesen. Die Ausnahme eines initialen Logins von Double-Submit-CSRF
befreit dieses nicht vom Origin-Gate.

`httpSecurity.authenticateEndpoint` steuert den integrierten Endpunkt `/netron/authenticate`.
Für bestehende Clients ist dieser standardmäßig auf `'enabled'` gesetzt. Anwendungen mit einem eigenen
nativen Anmeldedienst sollten ihn auf `'disabled'` setzen: Die integrierte Route
liefert dann 404 zurück, ohne den Credential-Provider auszuführen oder einen Auth-Kontext zurückzugeben.
Wenn er aktiviert ist, erzwingt er die konfigurierte Origin-Policy auch dann, wenn kein Cookie gesendet wird.
Die RPC-CSRF-Ausnahmeliste nimmt diesen Endpunkt nicht von der Origin-Validierung aus.

Der Node-HTTP-Transport weist deklarierte oder gestreamte Request-Bodies oberhalb von
`maxRequestSize` mit HTTP 413 zurück, bevor ein Service aufgerufen wird. Die Zurückweisung darf nicht
aus dem Node-Request-Callback entweichen oder den Server beenden. Ein Verbindungsabbruch durch den Client bricht ebenfalls
einen ausstehenden Response-Stream ab, auch wenn die Antwort erst bereitsteht, nachdem die
Verbindung bereits geschlossen wurde.

Der Credential-Verifier kann eine opake Session gegen eine Datenbank auflösen; ein JWT
ist nicht erforderlich. Deaktivieren Sie den Authentifizierungs-Token-Cache, wenn ein Rollen- oder Session-Widerruf
bereits bei der unmittelbar nächsten Anfrage greifen muss und kein explizites Cache-Invalidierungsprotokoll
existiert. Sensible Zustandsübergänge sollten die Session-Inhaberschaft innerhalb
derselben Transaktion erneut prüfen, die auch die Zugangsdaten ändert.

`issueTokens` und `clearTokens` setzen Cookies über den nativen Request-Scope.
Akzeptieren Sie niemals Token-Ausstellungs-Metadaten oder `authContext` von einem Client. Der HTTP-Transport
rekonstruiert die Autorität aus den verifizierten Zugangsdaten. Ein Service, der
`withAuthRLSContext` verwendet, kann den aktuellen Server-Scope über
`getCurrentRLSAuthContext()` auslesen; anonyme Aufrufe müssen einen eigenen leeren
Scope erhalten, statt einen umschließenden Akteur zu erben.

## Verifizierungsfehler vs. Dienstausfall {#verification-failure-versus-service-failure}

Abgelehnte Zugangsdaten und ein nicht verfügbarer Credential-Verifier haben unterschiedliche
Bedeutungen. Geben Sie für ein Token, das der Verifier erfolgreich geprüft und abgelehnt hat,
das reguläre Ergebnis für ungültige Zugangsdaten zurück. Werfen Sie `AuthenticationUnavailableError`
bei einem Ausfall der Datenbank, des Identity-Providers oder einer vergleichbaren Verifizierungsinfrastruktur.
Das Timeout der nativen Authentifizierung nutzt dasselbe Nicht-Verfügbarkeits-Ergebnis.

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

Ein nicht verfügbarer Verifier liefert HTTP 503 mit dem stabilen Fehlercode
`authentication_unavailable`; er führt keinen anonymen Handler aus und löscht keine
Cookies. Diese Unterscheidung bleibt bei Einzelanfragen sowie bei sequenziellen
und parallelen Batches erhalten. So kann ein Editor während eines Ausfalls seinen Entwurf behalten, ohne
über eine zwischengespeicherte Browser-Identität Berechtigungen zu gewähren. Die öffentliche Antwort lässt den
zugrunde liegenden Datenbank- oder Provider-Fehler weg.

## Fehlersemantik {#failure-semantics}

Der Netron-Durchsetzungspfad wirft einen einfachen `TitanError` mit einem
Fehler-**Code** (nicht die Unterklassen `AuthError`/`PermissionError`):

| Fehlerfall                               | Geworfen                                     | Code / Status                |
| ---------------------------------------- | -------------------------------------------- | ---------------------------- |
| Keine Zugangsdaten                       | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Ungültiges Token                         | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Authentifiziert, aber Policy verweigert  | `TitanError`                                 | `FORBIDDEN` / 403            |

Unterscheiden Sie anhand des **Codes**, nicht anhand der Klasse — z. B.
`err.code === ErrorCode.UNAUTHORIZED` vs. `ErrorCode.FORBIDDEN` (oder dem
HTTP-Status 401/403). Die Klassen `AuthError` / `PermissionError` existieren
zwar im Errors-Modul (beide erweitern `HttpError`, die wiederum
`TitanError` erweitert), aber der Auth-Layer instanziiert sie nicht, sodass
`instanceof AuthError` bei einem geworfenen Auth-Fehler nicht zutrifft.

## Anti-Patterns {#anti-patterns}

- **Auth-Prüfungen in Methodenrümpfen.** Unterläuft das Policy-Framework.
  Verwenden Sie `@Auth(...)`. Inline-Prüfungen duplizieren die Policy und driften
  vom Rest der Codebasis weg.
- **Einzelner Super-Scope (`'admin'`).** Ein flaches Scope-Modell bricht
  bei Wachstum zusammen. Bevorzugen Sie hierarchische Scopes (`orders:*`,
  `orders:read`, `orders:write`), damit Sie nach dem Prinzip der minimalen Rechtevergabe berechtigen können.
- **Auth als einzige Prüfung.** Auth sagt, *wer* aufrufen darf. Es sagt
  nicht, *ob die Eingabe gültig ist* oder *ob sich die Ressource
  im richtigen Zustand befindet*. Kombinieren Sie dies mit `@Validate` und Domänenprüfungen.
