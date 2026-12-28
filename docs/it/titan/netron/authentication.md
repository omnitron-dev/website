---
sidebar_position: 4
id: "it/titan/netron/authentication"
slug: "/it/docs/titan/netron/authentication"
title: "Autenticazione"
description: "Riferimento per AuthenticationManager, AuthorizationManager, BuiltInPolicies e AuthConfig."
locale: "it"
canonicalId: "titan/netron/authentication"
canonicalSha256: "afb248ee5b81d2e0"
---

# Autenticazione {#authentication}

:::info
Questa pagina è il riferimento a livello Netron per `AuthConfig`,
PolicyEngine e la libreria `BuiltInPolicies`. Per la panoramica
completa sull'autorizzazione end-to-end (grammatica dei permessi,
override per utente, bridge RLS, audit), inizia da
[Autenticazione e autorizzazione](../../auth/index.md). Per i
decoratori façade di livello superiore che compilano nella forma
`@Auth({policies})` illustrata di seguito, consulta [Permessi →
Scope](../../auth/permissions.md#scopes).
:::

Netron separa l'**autenticazione** (chi è il chiamante?)
dall'**autorizzazione** (questo chiamante è autorizzato a farlo?). Due
manager, un unico policy engine condiviso, policy componibili.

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

| Manager                  | Compito                                                     |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager`  | Validare le credenziali, produrre un contesto di autenticazione |
| `AuthorizationManager`   | Valutare le policy rispetto al contesto di autenticazione   |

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

All'avvio dell'applicazione, passa i manager di autenticazione e autorizzazione a `netron.configureAuth`. Il [tutorial sulle sessioni](../../tutorial/03-auth.md#wire-the-module) collega il preset shared-session a PostgreSQL e associa entrambi i manager prima dell'avvio del listener HTTP.

## Una sola decisione di invocazione tra i trasporti {#one-invocation-decision-across-transports}

HTTP e i trasporti persistenti di Netron utilizzano la stessa decisione di
autorizzazione: ACL del servizio registrato, poi requisiti dichiarati del
metodo, infine `authDefaultDeny` opzionale. Un manager di autenticazione o
autorizzazione mancante non disabilita mai un metodo protetto esplicitamente.
Configura i provider di identità e policy richiesti; le richieste prive di
autorità sufficiente vengono rifiutate prima dell'esecuzione del metodo.

Con `authDefaultDeny: true`, un metodo pubblicato richiede un'ACL o una
dichiarazione di autorizzazione esplicita. Un semplice `@Public()` indica
esposizione, non permesso. Dichiara esplicitamente l'accesso anonimo
intenzionale. Un'istanza di servizio non disponibile o metadati di
autorizzazione mancanti producono un errore di servizio non disponibile
anziché aggirare i controlli. La pipeline HTTP richiede il logger del peer
durante la configurazione affinché i controlli falliti dispongano del
normale percorso diagnostico.

La selezione del servizio avviene prima dell'autorizzazione. Per la
valutazione di ACL e policy viene utilizzata l'esatta identità del servizio
pubblicato, incluse le chiamate HTTP batch. La selezione di una versione
non valuta mai i permessi di un'altra versione.

## Inoltro tramite un gateway {#forwarding-through-a-gateway}

Pubblicare un `Interface` remoto su un altro endpoint Netron crea un
confine di delega. Registra un'ACL `AuthorizationManager` per il servizio o
metodo inoltrato su quel gateway. Netron verifica il chiamante reale in
ingresso rispetto a tale ACL prima di inoltrare; le credenziali upstream del
gateway non concedono l'accesso ai suoi client. ACL mancanti rifiutano la
richiesta, incluse le richieste anonime e le esenzioni di autenticazione HTTP.
La revoca di un'ACL si applica alle chiamate successive e alle operazioni
sulle proprietà delle connessioni esistenti.

Il servizio upstream continua ad applicare le proprie guardie. Le definizioni
trasportano restrizioni di trasporto, non policy di autorizzazione eseguibili,
quindi il gateway deve dichiarare la propria policy di delega. Le chiamate
locali attendibili tramite un'interfaccia mantengono il proprio contratto
in-process. Preferisci grant ristretti sui metodi e versioni di servizio esplicite.

## Contesto di autenticazione {#auth-context}

Ogni chiamata autenticata trasporta un contesto di autenticazione con:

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

È su questo oggetto che le policy di `AuthConfig` effettuano il matching.
(`userId`, `roles` e `permissions` sono obbligatori; `scopes` è opzionale.)

## `@Auth(config)` — configurazione di un metodo {#authconfig--configuring-a-method}

`AuthConfig` (da `@omnitron-dev/titan/decorators`):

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
registrare nel policy engine:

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

Riferisciti ad esse per nome in `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Il nome della policy segue la convenzione mostrata nell'helper
(`role:admin`, `role:any:admin,support`, ecc.) — la registrazione imposta
il nome in base alla logica dell'helper.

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
**non** esiste alcun hook DI sul contesto — cattura tramite closure le
dipendenze di cui la tua policy ha bisogno. All'interno di qualsiasi metodo
di servizio `@Public()`, leggi l'autenticazione verificata e i metadati
della richiesta dell'invocazione corrente tramite
`getCurrentInvocationContext()` da `@omnitron-dev/titan/netron`.

## Audit logging, sessioni, controlli Origin e autenticazione WebSocket {#audit-sessions-origin-and-ws-auth}

Oltre al policy engine, `@omnitron-dev/titan/netron/auth` e
`@omnitron-dev/titan/netron/transport/websocket` esportano componenti
complementari per la sicurezza:

| Export | Entry point | Ruolo |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Audit logging strutturato auth/RPC con sink su file o in memoria |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Tracciamento delle sessioni lato server e controlli di revoca |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Verifica esatta di `Origin` per richieste browser autenticate tramite cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Accetta sia cookie HTTP-only sia token `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Autentica gli handshake di upgrade e rivalida le credenziali WS per ogni invocazione |

## Livello di classe vs livello di metodo {#class-level-vs-method-level}

Entrambi funzionano; il livello di metodo sovrascrive il livello di classe
per quello specifico metodo:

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

Usa i flag `inherit` / `override` in `AuthConfig` per controllare la
semantica di combinazione nei casi più granulari.

## Installazione dell'autorità HTTP prima dell'ascolto {#install-http-authority-before-listening}

Configura l'autenticazione nativa e la sicurezza dei cookie prima di avviare
il trasporto HTTP. Non accedere alla pipeline di middleware privata di un
trasporto da un hook `afterStart`: a quel punto il socket può già accettare
richieste.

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

Il server HTTP installa questi gate durante il binding del peer, prima di
`listen`, sia per le invocazioni singole che per quelle batch. La
configurazione della sicurezza HTTP dopo l'avvio del trasporto viene
rifiutata. Esentare un login iniziale dal CSRF double-submit non lo esenta
dal gate Origin.

`httpSecurity.authenticateEndpoint` controlla l'endpoint integrato
`/netron/authenticate`. Il valore predefinito è `'enabled'` per i client
esistenti. Le applicazioni con un proprio servizio di accesso nativo
dovrebbero impostarlo su `'disabled'`: in tal caso la route integrata
restituisce 404 senza eseguire il credential provider né restituire un
contesto di autenticazione. Quando è abilitato, applica la policy Origin
configurata anche quando non viene inviato alcun cookie. La lista di
esenzione CSRF RPC non esenta questo endpoint dalla validazione di Origin.

Il trasporto HTTP Node rifiuta i corpi di richiesta dichiarati o in streaming
oltre `maxRequestSize` con HTTP 413 prima di invocare un servizio. Il
rifiuto non deve sfuggire alla callback della richiesta Node né terminare il
server. Anche la disconnessione di un client annulla uno stream di risposta
in sospeso, incluso quando la risposta diventa pronta dopo che la connessione
è già stata chiusa.

Il verificatore delle credenziali può risolvere una sessione opaca su un
database; non è richiesto un JWT. Disabilita la cache dei token di
autenticazione se la revoca di ruoli/sessioni deve avere effetto già sulla
richiesta immediatamente successiva e non esiste un protocollo esplicito di
invalidazione della cache. Le transizioni di stato sensibili dovrebbero
riverificare la titolarità della sessione all'interno della stessa
transazione che modifica la credenziale.

`issueTokens` e `clearTokens` pubblicano i cookie attraverso lo scope nativo
della richiesta. Non accettare mai metadati di emissione token o
`authContext` da un client. Il trasporto HTTP ricostruisce l'autorità dalla
credenziale verificata. Un servizio che usa `withAuthRLSContext` può leggere
lo scope server corrente tramite `getCurrentRLSAuthContext()`; le
invocazioni anonime devono ricevere il proprio scope vuoto anziché
ereditare un attore contenitore.

## Errore di verifica rispetto a errore del servizio {#verification-failure-versus-service-failure}

Una credenziale rifiutata e un verificatore di credenziali non disponibile
hanno significati diversi. Restituisci il normale esito di credenziale non
valida per un token che il verificatore ha controllato e rifiutato con
successo. Lancia `AuthenticationUnavailableError` in caso di guasto del
database, dell'identity provider o di un'infrastruttura di verifica
equivalente. Il timeout dell'autenticazione nativa utilizza lo stesso
risultato di non disponibilità.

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

Un verificatore non disponibile restituisce HTTP 503 con il codice errore
stabile `authentication_unavailable`; non esegue un handler anonimo né
cancella i cookie. Questa distinzione viene preservata nelle richieste
singole e nei batch sia sequenziali che paralleli. Consente a un editor di
conservare la propria bozza durante un'interruzione senza concedere autorità
da un'identità browser in cache. La risposta pubblica omette l'errore
sottostante del database o del provider.

## Semantica degli errori {#failure-semantics}

Il percorso di enforcement di Netron lancia un semplice `TitanError` con un
**codice** di errore (non le sottoclassi `AuthError`/`PermissionError`):

| Errore                             | Eccezione lanciata                           | Codice / Stato               |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| Nessuna credenziale                | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Token non valido                   | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Autenticato ma policy negata       | `TitanError`                                 | `FORBIDDEN` / 403            |

Distingui in base al **codice**, non alla classe — ad es.
`err.code === ErrorCode.UNAUTHORIZED` vs `ErrorCode.FORBIDDEN` (o lo stato
HTTP 401/403). Le classi `AuthError` / `PermissionError` esistono nel modulo
degli errori (entrambe estendono `HttpError` che estende `TitanError`), ma
il layer di autenticazione non le istanzia, quindi `instanceof AuthError`
non corrisponderà a un errore di autenticazione lanciato.

## Anti-pattern {#anti-patterns}

- **Controlli di autenticazione nel corpo dei metodi.** Vanifica il
  framework delle policy. Usa `@Auth(...)`. I controlli inline duplicano
  la policy e divergono dal resto del codice.
- **Unico super-scope (`'admin'`).** Un modello di scope piatto collassa
  con la crescita. Preferisci scope gerarchici (`orders:*`, `orders:read`,
  `orders:write`) per poter concedere il privilegio minimo.
- **L'autenticazione come unico controllo.** L'autenticazione stabilisce
  *chi* può chiamare. Non stabilisce *se l'input è valido* o *se la risorsa
  si trova nello stato corretto*. Combinala con `@Validate` e i controlli
  di dominio.
