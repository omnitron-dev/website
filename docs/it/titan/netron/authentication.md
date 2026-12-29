---
sidebar_position: 4
id: "it/titan/netron/authentication"
slug: "/it/docs/titan/netron/authentication"
title: "Autenticazione"
description: "Riferimento di livello Netron per AuthenticationManager, AuthorizationManager, BuiltInPolicies e AuthConfig."
locale: "it"
canonicalId: "titan/netron/authentication"
canonicalSha256: "3b6208d830934c84"
---

# Autenticazione {#authentication}

:::info
Questa pagina è il riferimento di livello Netron per `AuthConfig`,
PolicyEngine e la libreria `BuiltInPolicies`. Per la superficie
di autorizzazione end-to-end (grammatica dei permessi,
override per utente, bridge RLS, audit), inizia da
[Autenticazione e autorizzazione](../../auth/index.md). Per i decoratori
di facciata di livello superiore che vengono compilati nella forma
`@Auth({policies})` qui sotto, consulta [Permessi → Scope](../../auth/permissions.md#scopes).
:::

Netron separa l'**autenticazione** (chi è il chiamante?)
dall'**autorizzazione** (questo chiamante è autorizzato a farlo?). Due
manager, un motore di policy condiviso, policy componibili.

Percorso di importazione:

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## I due manager {#the-two-managers}

| Manager                  | Ruolo                                                       |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager`  | Convalida le credenziali, produce un contesto di autenticazione |
| `AuthorizationManager`   | Valuta le policy rispetto al contesto di autenticazione     |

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

All'avvio dell'applicazione, passa i manager di autenticazione e autorizzazione a `netron.configureAuth`. Il [tutorial sulle sessioni](../../tutorial/03-auth.md#wire-the-module) collega il preset delle sessioni condivise a PostgreSQL e collega entrambi i manager prima dell'avvio del listener HTTP.

## Una sola decisione di invocazione tra i trasporti {#one-invocation-decision-across-transports}

HTTP e i trasporti Netron persistenti utilizzano la stessa decisione di autorizzazione:
ACL dei servizi registrate, poi requisiti dichiarati dei metodi, quindi l'opzionale
`authDefaultDeny`. L'assenza di un manager di autenticazione o autorizzazione non disabilita mai
un metodo esplicitamente protetto. Configura i provider di identità e di policy richiesti;
le richieste prive di autorità sufficiente vengono rifiutate prima che il metodo venga eseguito.

Con `authDefaultDeny: true`, un metodo pubblicato richiede un'ACL o una dichiarazione
di autorizzazione esplicita. Un semplice `@Public()` indica esposizione, non permesso. Dichiara
esplicitamente l'accesso anonimo intenzionale. Un'istanza di servizio non disponibile o metadati di
autorizzazione mancanti producono un errore di servizio non disponibile anziché aggirare
i controlli. La pipeline HTTP richiede il logger del peer durante la configurazione in modo che i controlli
falliti seguano il normale percorso diagnostico.

La selezione del servizio avviene prima dell'autorizzazione. Per la valutazione di ACL e policy viene
utilizzata l'identità esatta del servizio pubblicato, incluse le chiamate HTTP in batch. La selezione di una versione
non valuta mai i permessi di un'altra versione.

## Inoltro attraverso un gateway {#forwarding-through-a-gateway}

La pubblicazione di una `Interface` remota presso un altro endpoint Netron crea un confine di
delega. Registra un'ACL di `AuthorizationManager` per il servizio o il metodo inoltrato
presso quel gateway. Netron verifica il chiamante effettivo in ingresso rispetto a tale
ACL prima dell'inoltro; le credenziali upstream del gateway non concedono l'accesso
ai suoi client. ACL mancanti comportano il rifiuto della richiesta, incluse le richieste anonime
e le esenzioni di autenticazione HTTP. La revoca di un'ACL si applica alle chiamate successive
e alle operazioni sulle proprietà sulle connessioni esistenti.

Il servizio upstream applica comunque le proprie guardie. Le definizioni trasportano restrizioni
di trasporto, non policy di autorizzazione eseguibili, quindi il gateway deve dichiarare
la propria policy di delega. Le chiamate locali fidate tramite un'interfaccia mantengono il loro
contratto in-process. Preferisci concessioni granulari sui metodi e versioni esplicite dei servizi.

## Contesto di autenticazione {#auth-context}

Ogni chiamata autenticata trasporta un contesto di autenticazione con:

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

È su questo che corrispondono le policy di `AuthConfig`. (`userId`, `roles`
e `permissions` sono obbligatori; `scopes`, `claims`, `token` e `metadata` sono
opzionali.)

## `@Auth(config)` — configurazione di un metodo {#authconfig--configuring-a-method}

`AuthConfig` (da `@omnitron-dev/titan/decorators`):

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

Utilizzo:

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

La stessa configurazione è accettata anche inline tramite `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Scegli uno stile per progetto.

## `BuiltInPolicies` — definizioni di policy riutilizzabili {#builtinpolicies--reusable-policy-definitions}

Il namespace `BuiltInPolicies` produce definizioni di policy che puoi
registrare nel motore di policy:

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

Fai riferimento per nome in `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Il nome della policy segue la convenzione mostrata nell'helper
(`role:admin`, `role:any:admin,support`, ecc.) — la registrazione
imposta il nome in base alla logica dell'helper.

## Policy personalizzate {#custom-policies}

Una policy è una `PolicyDefinition`:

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

Il contesto passato a `evaluate` è un `ExecutionContext`
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Nota che **non** esiste `context.args` (usa `context.method?.args`) e
**non** esiste alcun hook di DI sul contesto — cattura tramite closure le dipendenze di cui la tua
policy ha bisogno. All'interno di qualsiasi metodo di servizio `@Public()`, leggi l'auth verificata e i metadati della richiesta dell'invocazione corrente tramite
`getCurrentInvocationContext()` da `@omnitron-dev/titan/netron`.

## Audit logging, sessioni, controlli di origine e autenticazione WebSocket {#audit-sessions-origin-and-ws-auth}

Oltre al motore di policy, `@omnitron-dev/titan/netron/auth` e
`@omnitron-dev/titan/netron/transport/websocket` esportano componenti di sicurezza
complementari:

| Export | Entry point | Ruolo |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Audit logging strutturato per auth/RPC con sink su file o in memoria |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Tracciamento delle sessioni lato server e controlli di revoca |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Verifica esatta dell'`Origin` per richieste browser autenticate tramite cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Accetta cookie HTTP-only oppure token `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Autentica gli handshake di upgrade e rivalida le credenziali WS per ogni invocazione |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Associa un `AuthContext` ambientale fisso a un trasporto locale fidato (ad esempio, un socket Unix `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | Decoratori di guardia RLS e mapper dal contesto auth al contesto RLS |

## ACL a livello di servizio vs `@Auth` a livello di metodo {#class-level-vs-method-level}

:::warning{title="`@Auth` è solo a livello di metodo in `v0.4.43`"}
**Non** applicare `@Auth(...)` su una dichiarazione di classe `@Service`: `@Auth` è
tipizzato come decoratore di metodo e l'authorizer di Netron ispeziona solo i metadati
`METHOD_AUTH` a livello di metodo (non legge mai `@Auth` a livello di classe né
`AuthConfig.inherit` / `override`).
:::

Per applicare una policy predefinita a ogni metodo di un servizio sovrascrivendo al contempo
singoli metodi, registra un'ACL di servizio su `AuthorizationManager` (usando
`__override: true` su un'ACL di metodo per sostituire il valore predefinito del servizio) e abilita
`authDefaultDeny: true` su `netron.configureAuth(...)`:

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

## Installazione dell'autorità HTTP prima dell'ascolto {#install-http-authority-before-listening}

Configura l'autenticazione nativa e la sicurezza dei cookie prima di avviare il trasporto
HTTP. Non accedere alla pipeline middleware privata di un trasporto da un hook
`afterStart`: a quel punto il socket può già accettare richieste.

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

Il server HTTP installa questi gate durante il binding del peer, prima di `listen`, sia
per le invocazioni singole che per quelle in batch. La configurazione della sicurezza HTTP dopo l'avvio del trasporto
viene rifiutata. Esentare un login iniziale dal double-submit CSRF non
lo esenta dal gate Origin.

`httpSecurity.authenticateEndpoint` controlla l'endpoint integrato `/netron/authenticate`.
Il valore predefinito è `'enabled'` per i client esistenti. Le applicazioni con un proprio
servizio di accesso nativo dovrebbero impostarlo su `'disabled'`: la rotta integrata
restituisce quindi 404 senza eseguire il provider delle credenziali né restituire un contesto di autenticazione.
Quando è abilitato, applica la policy Origin configurata anche quando non viene inviato alcun cookie.
La lista di esenzione CSRF RPC non esenta questo endpoint dalla validazione dell'Origin.

Il trasporto HTTP Node rifiuta i corpi delle richieste dichiarati o in streaming superiori a
`maxRequestSize` con HTTP 413 prima di invocare un servizio. Il rifiuto non deve sfuggire
alla callback della richiesta Node né terminare il server. Anche una disconnessione del client annulla
uno stream di risposta pendente, incluso quando la risposta diventa pronta dopo che la
connessione è già stata chiusa.

Il verificatore delle credenziali può risolvere una sessione opaca su un database; un JWT
non è obbligatorio. Disabilita la cache dei token di autenticazione se la revoca di ruoli/sessioni
deve avere effetto già dalla richiesta immediatamente successiva e non esiste un protocollo esplicito di
invalidazione della cache. Le transizioni di stato sensibili dovrebbero ricontrollare la titolarità della sessione all'interno
della stessa transazione che modifica la credenziale.

`issueTokens` e `clearTokens` pubblicano i cookie attraverso lo scope della richiesta nativa.
Non accettare mai metadati di emissione dei token o `authContext` da un client. Il trasporto HTTP
ricostruisce l'autorità a partire dalla credenziale verificata. Un servizio che utilizza
`withAuthRLSContext` può leggere lo scope server corrente tramite
`getCurrentRLSAuthContext()`; le invocazioni anonime devono ricevere un proprio scope
vuoto anziché ereditare un attore contenitore.

## Fallimento della verifica rispetto al fallimento del servizio {#verification-failure-versus-service-failure}

Una credenziale rifiutata e un verificatore di credenziali non disponibile hanno significati
differenti. Restituisci il normale esito di credenziale non valida per un token che il
verificatore ha controllato con successo e rifiutato. Lancia `AuthenticationUnavailableError`
per un guasto di database, identity provider o infrastruttura di verifica equivalente.
Il timeout dell'autenticazione nativa utilizza lo stesso risultato di non disponibilità.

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

Un verificatore non disponibile restituisce HTTP 503 con il codice di errore stabile
`authentication_unavailable`; non esegue un handler anonimo né cancella
i cookie. Questa distinzione è preservata nelle richieste singole e nei batch sia sequenziali
sia paralleli. Consente a un editor di conservare la propria bozza durante un'interruzione senza
concedere autorità da un'identità browser in cache. La risposta pubblica omette l'errore
sottostante del database o del provider.

## Semantica dei fallimenti {#failure-semantics}

Il percorso di applicazione delle regole di Netron lancia un semplice `TitanError` dotato di un
**codice** di errore (non le sottoclassi `AuthError`/`PermissionError`):

| Fallimento                         | Eccezione lanciata                           | Codice / Stato               |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| Credenziali assenti                | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Token non valido                   | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Autenticato ma negato dalla policy | `TitanError`                                 | `FORBIDDEN` / 403            |

Distingui in base al **codice**, non alla classe — ad esempio
`err.code === ErrorCode.UNAUTHORIZED` vs `ErrorCode.FORBIDDEN` (oppure lo stato
HTTP 401/403). Le classi `AuthError` / `PermissionError` esistono effettivamente
nel modulo degli errori (entrambe estendono `HttpError` che estende
`TitanError`), ma il livello di autenticazione non le istanzia, quindi
`instanceof AuthError` non corrisponderà a un errore di autenticazione lanciato.

## Anti-pattern {#anti-patterns}

- **Controlli di autenticazione nel corpo dei metodi.** Vanifica il framework di policy.
  Usa `@Auth(...)`. I controlli inline duplicano la policy e divergono
  dal resto della codebase.
- **Un unico super-scope (`'admin'`).** Un modello di scope piatto collassa
  man mano che il sistema cresce. Preferisci scope gerarchici (`orders:*`,
  `orders:read`, `orders:write`) per poter concedere il privilegio minimo.
- **L'autenticazione come unico controllo.** L'autenticazione dice *chi* può chiamare. Non
  dice *se l'input è valido* né *se la risorsa si trova nello stato
  corretto*. Combinala con `@Validate` e con controlli di dominio.
