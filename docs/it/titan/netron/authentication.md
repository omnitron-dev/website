---
sidebar_position: 4
id: "it/titan/netron/authentication"
slug: "/it/docs/titan/netron/authentication"
title: "Autenticazione"
description: "Riferimento per AuthenticationManager, AuthorizationManager, BuiltInPolicies e AuthConfig."
locale: "it"
canonicalId: "titan/netron/authentication"
canonicalSha256: "ebc5997c5e2a04e5"
---

# Autenticazione {#authentication}

:::info
Questa pagina è il riferimento a livello Netron per `AuthConfig`,
PolicyEngine e la libreria `BuiltInPolicies`. Per la superficie
di autorizzazione end-to-end (grammatica dei permessi, override
per utente, bridge RLS, audit), inizia da
[Autenticazione e autorizzazione](../../auth/index.md). Per i
decoratori façade di livello superiore che vengono compilati nella
forma `@Auth({policies})` descritta di seguito, consulta
[Permessi → Scope](../../auth/permissions.md#scopes).
:::

Netron separa l'**autenticazione** (chi è il chiamante?)
dall'**autorizzazione** (questo chiamante è autorizzato a eseguire
questa operazione?). Due gestori, un unico motore di policy condiviso,
policy componibili.

Percorso di importazione:

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## I due gestori {#the-two-managers}

| Gestore                  | Compito                                                     |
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

All'avvio dell'applicazione, passa i gestori di autenticazione e autorizzazione a `netron.configureAuth`. Il [tutorial sulle sessioni](../../tutorial/03-auth.md#wire-the-module) collega il preset di sessione condivisa a PostgreSQL e associa entrambi i gestori prima dell'avvio del listener HTTP.

## Una decisione di invocazione uniforme tra i trasporti {#one-invocation-decision-across-transports}

HTTP e i trasporti persistenti di Netron utilizzano la stessa decisione di autorizzazione:
prima le ACL registrate per il servizio, poi i requisiti dichiarati sul metodo e infine
l'opzione `authDefaultDeny`. L'assenza di un gestore di autenticazione o autorizzazione
non disabilita mai un metodo protetto esplicitamente. Configura i provider di identità
e di policy richiesti; le richieste prive di autorità sufficiente vengono rifiutate
prima che il metodo venga eseguito.

Con `authDefaultDeny: true`, un metodo pubblicato richiede una ACL o una dichiarazione
esplicita di autorizzazione. Un semplice `@Public()` indica l'esposizione, non il permesso.
Dichiara esplicitamente l'accesso anonimo intenzionale. Un'istanza di servizio non
disponibile o metadati di autorizzazione mancanti producono un errore di servizio non
disponibile anziché aggirare i controlli. La pipeline HTTP richiede il logger del peer
durante la configurazione affinché i controlli falliti dispongano del normale percorso
diagnostico.

La selezione del servizio avviene prima dell'autorizzazione. Per la valutazione di ACL e
policy viene utilizzata l'identità esatta del servizio pubblicato, incluse le chiamate
HTTP in batch. La selezione di una versione non valuta mai i permessi di un'altra versione.

## Inoltro tramite un gateway {#forwarding-through-a-gateway}

La pubblicazione di una `Interface` remota su un altro endpoint Netron crea un confine
di delega. Registra una ACL di `AuthorizationManager` per il servizio o il metodo inoltrato
su quel gateway. Netron verifica il chiamante effettivo in ingresso rispetto a tale ACL
prima di eseguire l'inoltro; le credenziali upstream del gateway non concedono l'accesso ai
suoi client. Le ACL mancanti rifiutano la richiesta, incluse le richieste anonime e le
esenzioni dall'autenticazione HTTP. La revoca di una ACL si applica alle chiamate
successive e alle operazioni sulle proprietà nelle connessioni esistenti.

Il servizio upstream applica comunque le proprie guardie. Le definizioni trasportano
restrizioni di trasporto, non policy di autorizzazione eseguibili, quindi il gateway deve
dichiarare la propria policy di delega. Le chiamate locali attendibili tramite
un'interfaccia mantengono il proprio contratto in-process. Preferisci concessioni
ristrette sui metodi e versioni esplicite dei servizi.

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

Questo è ciò rispetto a cui vengono verificate le policy di `AuthConfig`. (`userId`,
`roles` e `permissions` sono obbligatori; `scopes`, `claims`, `token` e `metadata` sono
facoltativi.)

## `@Auth(config)` — configurare un metodo {#authconfig--configuring-a-method}

`AuthConfig` (da `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.51
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.51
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

Scegli un solo stile per progetto.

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
  // 21 built-in helpers in v0.4.51: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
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
(`role:admin`, `role:any:admin,support`, ecc.): la registrazione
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
**non** esiste alcun hook di DI sul contesto: acquisisci tramite closure le dipendenze
di cui la tua policy ha bisogno. All'interno di qualsiasi metodo di servizio `@Public()`,
leggi i metadati verificati di autenticazione e richiesta dell'invocazione corrente tramite
`getCurrentInvocationContext()` da `@omnitron-dev/titan/netron`.

## Audit logging, sessioni, controlli sull'origine e autenticazione WebSocket {#audit-sessions-origin-and-ws-auth}

Oltre al motore di policy, `@omnitron-dev/titan/netron/auth` e
`@omnitron-dev/titan/netron/transport/websocket` esportano componenti di sicurezza
complementari:

| Export | Entry point | Ruolo |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Audit logging strutturato per auth/RPC con sink su file o in memoria |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Tracciamento delle sessioni lato server e controlli di revoca |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Verifica esatta dell'`Origin` per richieste browser autenticate tramite cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Accettazione di cookie HTTP-only o token `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Autenticazione degli handshake di upgrade e rivalidazione delle credenziali WS per singola invocazione |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Associazione di un `AuthContext` ambiente fisso a un trasporto locale attendibile (ad esempio, un socket Unix `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | Decoratori guard RLS e mapper tra contesto auth e contesto RLS |

## ACL a livello di servizio e `@Auth` a livello di metodo {#class-level-vs-method-level}

:::warning{title="`@Auth` è supportato solo a livello di metodo in `v0.4.51`"}
**Non** applicare `@Auth(...)` alla dichiarazione di una classe `@Service`: `@Auth` è
tipizzato come decoratore di metodo e l'autorizzatore di Netron ispeziona esclusivamente
i metadati `METHOD_AUTH` a livello di metodo (non legge mai `@Auth` a livello di classe né
`AuthConfig.inherit` / `override`).
:::

Per applicare una policy predefinita a ogni metodo di un servizio mantenendo la
possibilità di sovrascrivere singoli metodi, registra una ACL di servizio su
`AuthorizationManager` (usando `__override: true` su una ACL di metodo per sostituire
il valore predefinito del servizio) e abilita `authDefaultDeny: true` in `NetronOptions` —
tramite `new Netron(logger, { authDefaultDeny: true })` oppure
`Application.create({ config: { netron: { authDefaultDeny: true } } })`
(nota: `netron.configureAuth(...)` accetta solo
`{ tokenTransport?, allowedOrigins?, httpSecurity? }` e non accetta
`authDefaultDeny`). Per controlli ACL standalone al di fuori di `Netron`, passa
`{ authDefaultDeny: true }` direttamente a
`new AuthorizationManager(logger, { authDefaultDeny: true })` (richiedendo una ACL
corrispondente prima del bypass super-admin; `AuthorizationManager` standalone non
ispeziona i decoratori dei metodi):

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

## Installare l'autorità HTTP prima dell'ascolto {#install-http-authority-before-listening}

Configura l'autenticazione nativa e la sicurezza dei cookie prima di avviare il
trasporto HTTP. Non accedere alla pipeline middleware privata di un trasporto da un
hook `afterStart`: a quel punto il socket può già accettare richieste.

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

Il server HTTP installa questi controlli durante il binding del peer, prima di `listen`,
sia per le invocazioni singole sia per quelle in batch. La configurazione della sicurezza
HTTP dopo l'avvio del trasporto viene rifiutata. Esentare un login iniziale dal controllo
CSRF double-submit non lo esenta dal controllo sull'Origin.

`httpSecurity.authenticateEndpoint` controlla l'endpoint integrato `/netron/authenticate`.
Per impostazione predefinita è `'enabled'` per i client esistenti. Le applicazioni che
dispongono di un proprio servizio di accesso nativo dovrebbero impostarlo su `'disabled'`:
la route integrata restituisce quindi 404 senza eseguire il provider delle credenziali né
restituire un contesto di autenticazione. Quando è abilitato, applica la policy Origin
configurata anche quando non viene inviato alcun cookie. L'elenco delle esenzioni CSRF RPC
non esenta questo endpoint dalla validazione dell'Origin.

Il trasporto HTTP Node rifiuta i body delle richieste dichiarati o trasmessi in streaming
che superano `maxRequestSize` con HTTP 413 prima di invocare un servizio. Il rifiuto
non deve propagarsi al di fuori della callback della richiesta Node né terminare il server.
Inoltre, la disconnessione di un client annulla uno stream di risposta in sospeso, anche
quando la risposta diventa pronta dopo che la connessione è già stata chiusa.

Il verificatore delle credenziali può risolvere una sessione opaca su un database; un JWT
non è obbligatorio. `AuthenticationManager` memorizza nella cache i token verificati per
impostazione predefinita (`60_000` ms di TTL, `10_000` voci), esegue una copia superficiale
di `AuthContext` per ogni ammissione (`bindToken`) in modo che due token o dispositivi che
condividono lo stesso principal restino indipendenti in `contextTokens`, invoca
`validateToken(token)` con la stringa grezza del token e restituisce
`AuthenticationUnavailableError` (HTTP `503`) se un'invalidazione della cache entra in
race condition con una verifica in corso. Dopo aver revocato una sessione alla fonte,
invalida la cache locale su **ogni** istanza attiva (`netron.revokeToken` /
`netron.revokeUserSessions`, eseguendo il commit della modifica alla fonte prima
dell'invalidazione) — oppure disabilita la cache dei token di autenticazione se la revoca
deve avere effetto immediatamente alla successiva invocazione HTTP o WebSocket attiva senza
invalidazione tra istanze. Le transizioni di stato sensibili dovrebbero riverificare la
titolarità della sessione all'interno della stessa transazione che modifica la credenziale.

`issueTokens` e `clearTokens` pubblicano cookie tramite lo scope nativo della richiesta.
Non accettare mai metadati di emissione dei token o `authContext` da un client. Il
trasporto HTTP ricostruisce l'autorità a partire dalla credenziale verificata. Un servizio
che utilizza `withAuthRLSContext` può leggere lo scope corrente del server tramite
`getCurrentRLSAuthContext()`; le invocazioni anonime devono ricevere un proprio scope
vuoto anziché ereditare un attore contenitore.

## Errore di verifica contro errore del servizio {#verification-failure-versus-service-failure}

Una credenziale rifiutata e un verificatore di credenziali non disponibile hanno
significati diversi. Restituisci il normale esito di credenziale non valida per un token
che il verificatore ha controllato con successo e rifiutato. Lancia
`AuthenticationUnavailableError` per un errore del database, dell'identity provider o di
un'infrastruttura di verifica equivalente. Il timeout nativo di autenticazione utilizza lo
stesso risultato di indisponibilità.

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

Un verificatore non disponibile restituisce HTTP 503 con codice di errore stabile
`authentication_unavailable`; non esegue un handler anonimo né cancella i cookie. Questa
distinzione viene preservata nelle richieste singole e nei batch sia sequenziali sia
paralleli. Ciò consente a un editor di mantenere la propria bozza durante un disservizio
senza concedere autorità a partire da un'identità memorizzata nella cache del browser. La
risposta pubblica omette l'errore sottostante del database o del provider.

## Semantica degli errori {#failure-semantics}

Il percorso di enforcement di Netron lancia un semplice `TitanError` con un
**codice** di errore (non le sottoclassi `AuthError`/`PermissionError`):

| Errore                             | Eccezione lanciata                           | Codice / Stato               |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| Credenziali mancanti               | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Token non valido                   | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Autenticato ma policy negata       | `TitanError`                                 | `FORBIDDEN` / 403            |

Distingui in base al **codice**, non alla classe — ad es.
`err.code === ErrorCode.UNAUTHORIZED` rispetto a `ErrorCode.FORBIDDEN` (o allo
stato HTTP 401/403). Le classi `AuthError` / `PermissionError` esistono
effettivamente nel modulo degli errori (entrambe estendono `HttpError`, che a sua volta estende
`TitanError`), ma il layer di autenticazione non le istanzia, quindi
`instanceof AuthError` non corrisponderà a un errore di autenticazione lanciato.

## Anti-pattern {#anti-patterns}

- **Controlli di autenticazione nel corpo dei metodi.** Vanifica il framework delle policy.
  Usa `@Auth(...)`. I controlli inline duplicano la policy e divergono
  dal resto della codebase.
- **Un singolo super-scope (`'admin'`).** Un modello di scope piatto collassa
  al crescere del sistema. Preferisci scope gerarchici (`orders:*`,
  `orders:read`, `orders:write`) in modo da poter applicare il principio del privilegio minimo.
- **Autenticazione come unico controllo.** L'autenticazione stabilisce *chi* può effettuare la chiamata. Non
  stabilisce *se l'input è valido* né *se la risorsa si trova nello
  stato corretto*. Combinala con `@Validate` e con controlli di dominio.
