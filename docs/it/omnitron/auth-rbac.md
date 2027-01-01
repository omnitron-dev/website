---
sidebar_position: 14
id: "it/omnitron/auth-rbac"
slug: "/it/docs/omnitron/auth-rbac"
title: "Autenticazione e RBAC"
description: "Autenticazione, sessioni, JWT, ruoli RBAC, propagazione del contesto RLS."
locale: "it"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "a1beb6a17d7a74a9"
---

# Autenticazione e RBAC {#auth-rbac}

:::info
Questa pagina tratta la superficie di autenticazione **orientata agli operatori**
(CLI, webapp, MCP, service-to-service). Per le primitive di
autorizzazione agnostiche rispetto al framework (grammatica dei permessi,
override per utente, condizioni ABAC, bridge RLS, audit
trail), inizia da [Autenticazione e autorizzazione](../auth/index.md).
:::

Omnitron autentica operatori umani e identità macchina sul control plane. [Accesso alla Console](./access.md) documenta il flusso implementato di gestione degli account condiviso tra webapp e CLI. Gli esempi sull'identità degli utenti finali riportati di seguito sono pattern di integrazione applicativa; non rappresentano metodi di accesso aggiuntivi per la Console.

## Tre superfici di identità {#three-identity-surfaces}

| Superficie | Fonte di attendibilità | Flusso di autenticazione |
| ------- | ------------ | --------- |
| CLI locale | Permessi file a livello di sistema operativo (socket Unix `0o600`) | Admin implicito — nessun JWT necessario |
| Webapp / CLI remota | JWT emesso da `OmnitronAuth.signIn` | Peer basato su token; autorità corrente verificata a ogni invocazione |
| Service-to-service (cluster, fleet, sync) | Segreto di firma specifico del nodo raggiunto tramite la connessione SSH registrata | JWT `service_role` di breve durata su un peer autenticato |

Le app del tuo ecosistema aggiungono una **quarta** superficie — gli utenti finali
che si autenticano su una delle tue app. Il pattern consigliato
(utilizzato dal riferimento di produzione) è:

| La tua superficie | Fonte di attendibilità | Flusso di autenticazione |
| ------------ | ------------ | --------- |
| Chiamate HTTP / WS dell'utente finale | JWT emesso dalla *tua* app di identità | Lo stesso JWT verificato da ogni app nel fan-out |

## Tre ruoli RBAC {#three-rbac-roles}

| Ruolo | Eredita | Cosa può fare |
| ---- | -------- | ---------------- |
| `viewer` | — | Sola lettura: list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + ciclo di vita: start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | Operator + esecuzione arbitraria, SSH, automazione, shutdown / reloadConfig / secrets / setMetricsEnabled |

L'acquisizione della replica e le conferme dell'outbox richiedono l'autorità di amministratore o
di servizio. Gli operatori possono ispezionare la diagnostica ma non possono falsificare prove di persistenza
né rilasciare record in coda.

I metodi dichiarano elenchi espliciti di ruoli tramite `VIEWER_ROLES`, `OPERATOR_ROLES` e `ADMIN_ROLES`. La gerarchia condivisa in `@omnitron-dev/access/roles` supporta anche controlli live sui principal ai confini dell'account e del terminale. I ruoli sconosciuti non ricevono alcuna concessione implicita.

La validazione dei token umani sul master legge il ruolo corrente dell'account da PostgreSQL. Un vecchio claim di ruolo nel JWT non può preservare un ruolo declassato. `OmnitronAccess.describe()` deriva il catalogo UI dai decoratori dei servizi in esecuzione e dalle regole di autorizzazione di Titan. Consulta [comportamento di revoca](./access.md#change-roles-and-revoke-sessions).

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: CONTROL_PLANE_READ_ROLES } }) // ['admin','operator','viewer','service_role']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ Consulta [Daemon / superficie RPC](./daemon.md#rpc-surface--omnitrondaemon-service)
per la mappa completa dei ruoli metodo per metodo.

## JWT condiviso tra app in fan-out {#shared-jwt-across-fan-out-apps}

Un proprietario di identità emette i token utente; ciascun backend ne verifica la firma
e chiede al proprietario la sessione corrente e le concessioni. La sola validità della firma
non stabilisce l'autorità corrente. Mantieni le credenziali umane e di servizio sotto il controllo
esplicito dell'emittente e isola le credenziali di firma per confine di attendibilità.

```mermaid
sequenceDiagram
  participant U as User
  participant App as Application backend
  participant Auth as Session authority
  participant DB as Canonical database
  U->>App: Request with access token
  App->>App: Verify signature, issuer and expiry
  App->>Auth: Authenticated session and subject lookup
  Auth->>DB: One consistent session, account and grants snapshot
  DB-->>Auth: Current authority
  Auth-->>App: Live session and permissions
  App->>App: Enforce role, permission and resource policy
  App-->>U: Response
```

## Pattern della factory di autenticazione condivisa {#shared-auth-factory-pattern}

Usa il [preset shared-session](../titan/modules/shared-session.md) fornito
e fornisci un adapter `sessionAuthority(sessionId, userId)` di proprietà dell'applicazione.
Il proprietario legge direttamente il proprio database; gli altri backend chiamano il servizio protetto
`SessionAuthority`. Condividi il cablaggio di bootstrap in un unico pacchetto del workspace,
mantenendo le definizioni delle policy nel livello Access compatibile con il browser.

La modalità di compatibilità del registry supporta `sessionRedis` e `sessionLookup`, ma
non ripristina mai automaticamente le voci della cache. Il ripristino della cache e la revoca
devono condividere un protocollo di serializzazione. Un hit su Redis non dimostra che una revoca
più recente sul database o una modifica dei permessi sia stata propagata.

## Autorità applicativa senza motori di policy duplicati {#application-authority-without-duplicate-policy-engines}

Mantieni separate tre responsabilità:

- **Access** valuta le chiavi di permesso, la gerarchia dei ruoli di sistema e le policy di sessione.
- **Titan / Titan Auth** validano le credenziali, risolvono l'autorità corrente, isolano
  il contesto di invocazione e applicano l'ammissione su trasporto e metodo.
- **L'applicazione** possiede i propri record di account, assegnazione e risorsa. Il suo
  adapter canonico legge uno snapshot coerente del database e usa i predicati
  condivisi; i controlli CLI e browser consumano questa autorità.

Un ruolo di permesso applicativo riutilizzabile dovrebbe fare riferimento a una definizione, non copiare
le sue concessioni in ogni account. Mantieni il rango di sistema separato da tali definizioni:
rinominare un ruolo personalizzato non deve creare un'identità di servizio o un livello amministrativo.
Unisci le concessioni applicabili, ma richiedi **tutte** le policy di sessione applicabili. Le definizioni
assegnate mancanti devono negare l'accesso anziché rimuovere silenziosamente le restrizioni.

Serializza le modifiche sensibili alle assegnazioni con l'attore corrente, il target e le definizioni
dei ruoli. Verifica il limite massimo di delega ed esegui il commit del record di audit nella
stessa [transazione di database Titan](../titan/modules/database.mdx). Un modulo dovrebbe
portare con sé la versione o le assegnazioni che ha modificato, così le modifiche concorrenti restituiscono un
conflitto invece di sovrascrivere il lavoro di un altro amministratore.

Anche la rotazione dei refresh token, l'estensione della sessione e l'emissione dell'access token appartengono
a una sola transazione. Un errore nella firma o nello store dell'autorità deve preservare la
credenziale di refresh presentata. I repository si uniscono al contesto transazionale di Titan,
che delega il comportamento di transazione/savepoint a Kysera; non devono avviare una
transazione indipendente all'interno dell'operazione. Aggiorna le cache di compatibilità dopo il
commit e tienile fuori dalle decisioni di autorizzazione.

Questi sono requisiti di integrazione applicativa. Il preset shared-session non
crea lo schema di assegnazione dei ruoli di un'applicazione, lo store dei refresh token o l'editor.

## Attivare un aggiornamento di autorizzazione {#activate-an-authorization-update}

Tratta il controller, l'execution owner residente e i runtime applicativi come
artefatti separati. Un handoff riuscito del backend aggiorna il controller; non
sostituisce il codice già caricato dall'owner o da un'applicazione. Ispeziona ciascun
artefatto prima di dichiarare completato un rollout di sicurezza. Il riavvio dell'owner
richiede una finestra di manutenzione applicativa; non dedurre un aggiornamento dell'owner senza pause
da `handoffSupported`.

Per una session authority condivisa, applica prima le modifiche additive compatibili allo schema,
poi aggiorna l'autorità, i suoi consumer e la UI di gestione degli account. Configura
esplicitamente l'endpoint dell'autorità. Assegna ai client Netron simultanei identità di routing
univoche; un'etichetta diagnostica condivisa non è un'identità. Prima di avviare
un artefatto, verifica che il suo adapter di bootstrap e l'applicazione risolvano lo stesso
runtime Titan.

Confronta `omnitron access show --json` con **Access** nella Console, ma tieni conto delle
loro identità: il socket locale riservato all'owner concede autorità amministrativa
locale, mentre il browser ha il ruolo dell'account autenticato. Verifica un viewer
e un operator attraverso il trasporto reale dei token, incluse chiamate dirette a
metodi negati. Nascondere una voce di navigazione da solo non è un controllo dei permessi. Cambia
il ruolo dell'account di test mentre è connesso e verifica la revoca della sessione; rimuovi
l'account temporaneo e le sue sessioni dopo il controllo.

Mantieni le colonne additive durante il rollback del codice. Una volta utilizzate nuove assegnazioni di permessi o
restrizioni di sessione, un artefatto precedente che le ignora non è un target di rollback
sicuro anche se riesce a leggere lo schema. Verifica sia la compatibilità dei dati sia
la semantica di autorizzazione prima di ripristinarlo.

## Cache dei token {#token-cache}

Il preset shared-session e il daemon Omnitron disabilitano la memorizzazione nella cache dei risultati
di autenticazione. La verifica della firma può essere memorizzata nella cache indipendentemente. Netron rivalida
i peer persistenti basati su token prima di ogni invocazione, quindi un cambio di ruolo in tempo reale
raggiunge il gate del metodo senza riconnettersi. Anche la scadenza limita i risultati memorizzati nella cache
quando un'altra applicazione abilita esplicitamente il caching.

Gli errori dello store dell'autorità restano 503. Non consentono autorizzazioni obsolete.
Le operazioni in corso mantengono il contesto con cui sono state ammesse; le mutazioni
critiche devono inoltre utilizzare controlli di proprietà e autorità a livello di transazione.

## Binding del token tramite `cnf.fp` {#token-binding-via-cnffp}

L'autenticazione JWT standard ha un punto debole: un token rubato di breve durata
funziona finché non scade. **`cnf.fp` lega il JWT a una catena di
refresh** — se la catena ruota o viene revocata, il JWT diventa
immediatamente non valido anche prima della scadenza.

Come funziona:

1. L'app di identità emette un refresh token e ne registra l'id `rtid`.
2. Quando conia il JWT di accesso, inserisce
   `cnf.fp = HMAC(secret, rtid)` nei claim del JWT.
3. Ogni backend, dopo aver verificato firma + sessione, inoltre:
   a. Cerca l'id del refresh token **attualmente attivo** della sessione
      dallo snapshot dell'autorità canonica.
   b. Calcola `HMAC(secret, currentRtid)`.
   c. Se `cnf.fp` non corrisponde → rifiuta con 401.

Risultato: se la catena di refresh ruota (l'utente ha effettuato l'accesso altrove)
o viene revocata (l'utente ha cambiato password), il JWT smette immediatamente di
funzionare senza attendere `exp`.

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

Il segreto HMAC è convenzionalmente lo stesso della chiave di firma
JWT — un'unica superficie di rotazione gestita dal meccanismo `kid`.

## Rotazione dei refresh token {#refresh-token-rotation}

```mermaid
sequenceDiagram
  participant Client
  participant Auth as identity app

  Client->>Auth: POST /sign-in
  Auth-->>Client: { access: JWT(short), refresh: rtid_1 }
  Note over Client: rtid_1 stored in HttpOnly cookie

  loop access expires
    Client->>Auth: POST /refresh (rtid_1)
    Auth->>Auth: mark rtid_1 used<br/>create rtid_2
    Auth-->>Client: { access: JWT(cnf.fp = HMAC(rtid_2)), refresh: rtid_2 }
    Note over Client: rtid_1 now used<br/>only rtid_2 is presentable
  end

  Note over Client: token stolen and used after refresh
  Note over Auth: stolen JWT carries cnf.fp(rtid_1)<br/>session's<br/>currently-active is rtid_2 → mismatch → 401
```

I refresh token sono **monouso** — l'uso di `rtid_N` lo invalida
e produce `rtid_N+1`. Il riutilizzo di un vecchio refresh token è un
forte segnale di furto del token.

## Verifica JWT multi-chiave (rotazione senza downtime) {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
JwtModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

In fase di emissione, imposta `kid: 'k2025-04'` nell'header JWT. I verificatori
selezionano la chiave corrispondente tramite `kid`. Esegui la rotazione così:

1. Aggiungi una nuova chiave sotto un nuovo `kid`.
2. Inizia a firmare con il nuovo `kid` (ovunque — deploy coordinato).
3. Attendi che tutti i token della vecchia chiave scadano (`exp`).
4. Rimuovi la vecchia chiave da `verificationKeys`.

Zero downtime, nessuna disconnessione forzata.

## Propagazione del contesto RLS {#rls-context-propagation}

Il manager di autenticazione Netron popola `authContext` nei metadati
di invocazione; il **wrapper di invocazione** lo mappa in uno scope RLS
di kysera affinché le policy Postgres vedano le variabili di sessione corrette.

```typescript
// Shared wrapper:
import { mapAuthToRLSContext } from '@omnitron-dev/titan/netron/auth';
import { rlsContext }          from '@omnitron-dev/titan-database/rls';

export function createRlsInvocationWrapper() {
  return async (metadata: Map<string, unknown>, fn: () => Promise<unknown>) => {
    const authCtx = metadata.get('authContext') as AuthContext | undefined;
    if (authCtx) {
      const rlsCtx = mapAuthToRLSContext(authCtx);
      return rlsContext.runAsync(rlsCtx, fn);
    }
    return fn();
  };
}

// Supply this object as the auth option in the application's Netron configuration.
const auth = {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
};
```

Un'invocazione autenticata installa il proprio contesto RLS per la durata della chiamata. I repository configurati con il plugin RLS di Kysera leggono quel contesto. Questo wrapper lascia passare le chiamate senza un contesto di autenticazione verso i metodi pubblici dell'applicazione e le policy del database.

:::note{title="Un wrapper, due punti che lo applicano"}
`transport/http/server.ts` lo applica per richiesta. Ogni trasporto su
socket — WebSocket, TCP, Unix — effettua il dispatch tramite
`remote-peer.ts`, che lo applica per invocazione sul ramo `CALL`
e costruisce una mappa di metadati della stessa forma, così un wrapper
scritto per HTTP funziona senza modifiche.

Fino a poco tempo fa esisteva solo la metà HTTP, e una chiamata in arrivo
su WebSocket veniva eseguita **senza contesto RLS**. Questo falliva in modalità fail-closed
anziché fail-open — kysera assegna a `SELECT` un predicato impossibile
e fa sì che `UPDATE` / `DELETE` non tocchino alcuna riga — quindi si manifestava come una
pagina realtime semplicemente vuota, motivo per cui il problema è durato: la
risposta sbagliata sembrava assenza di dati anziché un errore.
:::

## Pattern di gerarchia dei ruoli per RBAC degli utenti finali {#role-hierarchy-patterns-for-end-user-rbac}

Per il sistema di ruoli della tua applicazione (separato dai
ruoli operatore sopra), dichiara una gerarchia e lascia che le funzioni della libreria
gestiscano la precedenza:

```typescript
// packages/auth-utils/src/role-hierarchy.ts
export const ROLE_PRIORITY = {
  guest:     0,
  user:      10,
  contributor: 20,
  moderator: 50,
  admin:     100,
} as const;

export type RoleName = keyof typeof ROLE_PRIORITY;

export function effectiveLevel(roles: readonly RoleName[]): number {
  return Math.max(0, ...roles.map(r => ROLE_PRIORITY[r] ?? 0));
}

export function canModerateUserWithRole(
  actor: readonly RoleName[],
  target: readonly RoleName[],
): boolean {
  return effectiveLevel(actor) > effectiveLevel(target);
}

export function visibleRolesFor(viewerRoles: readonly RoleName[]): RoleName[] {
  const cap = effectiveLevel(viewerRoles);
  return (Object.keys(ROLE_PRIORITY) as RoleName[]).filter(r => ROLE_PRIORITY[r] <= cap);
}
```

Gerarchia centralizzata = nessun controllo ad hoc per funzionalità. Visibilità
a livelli (risultati di ricerca, viste del profilo) e moderazione a livelli
(chi può bannare chi) si compongono da queste primitive.

## Endpoint anonimi e service-to-service {#anonymous-and-service-to-service-endpoints}

Tre modalità di autenticazione per metodo:

```typescript
// 1. Public — anyone with socket access
@Public({ auth: { allowAnonymous: true } })
async ping() { /* ... */ }

// 2. Authenticated user — any logged-in user
@Public({ auth: { roles: ['user', 'admin'] } })
async getProfile() { /* ... */ }

// 3. Recipient protocol — authenticated machine only
@Public({ auth: { roles: ['service_role'] } })
async prepareNodeStackStop(data: NodeStackStopRequest) { /* ... */ }
```

Il percorso master-to-node è implementato in `cluster/mesh-link.ts` e `cluster/slave-connector.ts`. Utilizza la connessione SSH registrata del nodo per ottenere il relativo segreto di firma, emette un JWT HS256 con issuer `omnitron` e ruolo `service_role` (durata predefinita di cinque minuti), quindi autentica il peer persistente. Ogni RPC deve autorizzare esplicitamente tale identità. `CONTROL_PLANE_ROLES` e `CONTROL_PLANE_READ_ROLES` rendono questa distinzione riutilizzabile.

L'identità macchina è al di fuori della gerarchia dei ruoli umani. Non concede l'amministrazione degli account né l'accesso SSH interattivo. Non creare un account umano con `service_role`, non riutilizzare una sessione Console come credenziale macchina e non dedurre l'accesso macchina dal rango di un ruolo.

## Pattern per API key (per integrazioni headless) {#api-key-pattern-for-headless-integrations}

Per agenti CI, integrazioni partner o client basati su script che non devono passare attraverso l'accesso interattivo:

```typescript
// In your identity app:
async createApiKey(userId: string, scopes: string[], expiresAt?: Date) {
  const apiKey = `pk_${crypto.randomBytes(32).toString('base64url')}`;
  const hash   = await argon2.hash(apiKey);
  await db.insertInto('api_keys').values({ userId, hash, scopes, expiresAt }).execute();
  return apiKey;     // returned ONCE; not stored in plaintext anywhere
}

async verifyApiKey(presented: string): Promise<AuthContext | null> {
  // Look up by prefix (first 8 chars) for fast filter
  const candidates = await db.selectFrom('api_keys')
    .where('hashPrefix', '=', presented.slice(3, 11))
    .selectAll().execute();
  for (const row of candidates) {
    if (await argon2.verify(row.hash, presented)) {
      return buildAuthContext(row.userId, row.scopes);
    }
  }
  return null;
}
```

Quindi, nel proprio auth manager, accettare sia JWT che API key:

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

Le API key trasportano la propria lista di scope — più ristretta rispetto ai ruoli JWT — in modo che una chiave compromessa apra solo le porte espressamente autorizzate.

## Secondo fattore TOTP / WebAuthn {#totp--webauthn-second-factor}

Per gli utenti umani (in particolare gli amministratori), richiedere un secondo fattore all'accesso:

```typescript
async signIn({ email, password, totpCode }) {
  const user = await this.users.verifyPassword(email, password);
  if (!user) throw Errors.unauthorized('invalid credentials');

  if (user.totpEnabled) {
    if (!totpCode) return { requires2fa: true };
    const ok = await verifyTotp(user.totpSecret, totpCode, /* window */ 1);
    if (!ok) throw Errors.unauthorized('invalid 2FA code');
  }

  return this.createSession(user);
}
```

WebAuthn / le passkey offrono maggiore sicurezza; la struttura del flusso rimane identica.

Attualmente Console non dispone di alcun flusso di registrazione o verifica MFA. I campi salvati `totpEnabled` / `pgpEnabled` non ne implementano uno. `requiresMfa` non è un'opzione RPC Titan applicata. Un futuro controllo del secondo fattore dovrà verificare la prova lato server, vincolarla alla sessione corrente e applicarla nel percorso di autorizzazione condiviso prima che un'interfaccia utente possa esporlo.

## Recupero di un account associato come proprietario dell'installazione {#installation-owner-recovery}

*Protocollo v1 (Omnitron 0.4.17+).* Un proprietario dell'installazione preregistrato può sostituire la password di un account associato in un'applicazione partecipante dopo aver perso l'accesso all'applicazione. A differenza dei normali cambi password, un ruolo del daemon o un socket Unix locale da soli non possono stabilire questa identità.

### Commissioning di un'installazione {#commissioning-owner-recovery}

1. **Creare la passkey del proprietario:** aprire `/auth/owner-recovery/enroll` sull'origine HTTPS di Console per creare una passkey ES256 con verifica utente ed esportare `id`, `publicKey` (SPKI PEM) e `userHandle`. Conservare la chiave di commissioning Ed25519 offline sull'host di provisioning.
2. **Firmare il manifest offline:** impostare gli ID immutabili di installazione/proprietario/soggetto, generazioni positive, origini HTTPS esatte, chiavi pubbliche di controller e destinatario, il descrittore della passkey esportato e `enrollmentTokenHash` (SHA-256 in minuscolo di un token di registrazione base64url casuale da 32 byte consegnato privatamente al proprietario):

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **Predisporre due archivi indipendenti:** creare due file regolari vuoti con permessi `0600` di proprietà del daemon (`databasePath` e `continuityPath`) in directory `0700` separate con criteri di backup/ripristino indipendenti. SQLite utilizza un super-journal di rollback su entrambi i file per rilevare il rollback di uno snapshot su un singolo archivio.
4. **Configurare il controller:** scrivere un file JSON di authority con permessi `0600` di proprietà del daemon contenente `commissioningPublicKey`, `signingPrivateKey` (PKCS#8 PEM), `databasePath`, `continuityPath` e `commission` (il manifest firmato), e impostare `ownerRecovery.authorityFile` in `~/.omnitron/config.json` del master. Gli slave non espongono mai il servizio di authority.
5. **Associare mentre si è ancora autenticati:** il proprietario avvia l'associazione dalla propria sessione applicativa attiva, invia il token di registrazione su Console e verifica la passkey. `OmnitronOwnerRecovery.enroll` restituisce una sola volta **8 codici di recupero offline monouso a 128 bit** — conservarli separatamente dall'autenticatore. L'authority limita le revisioni in sospeso a `64` e i tentativi con codice offline a `8` ogni 5 minuti.

### Protocollo di recupero runtime in cinque passaggi {#owner-recovery-runtime-protocol}

1. **Begin:** il backend dell'applicazione chiama `OmnitronOwnerRecovery@1.0.0.begin` su Netron autenticato, vincolando un digest dell'intento e una scadenza di 5 minuti a una sessione browser privata con scadenza.
2. **Approve:** sull'origine HTTPS registrata del controller (`/auth/owner-recovery`), il proprietario verifica l'asserzione WebAuthn e invia un codice offline a `approve`, consumando atomicamente il codice e acquisendo il lock sul soggetto.
3. **Return:** il controller rilascia una continuazione monouso a breve durata esclusivamente al browser che ha superato la verifica, il quale invia una richiesta POST al callback HTTPS registrato dell'applicazione con il relativo controllo di sessione dello stesso browser.
4. **Claim & apply:** il proprietario inserisce la nuova password sull'origine dell'applicazione; l'applicazione chiama `claim` per ottenere una concessione separata per dominio ed esegue `ApplicationOwnerRecovery@1.replaceOwnPassword`, aggiornando il verificatore della password, avanzando l'epoca di revoca della sessione e scrivendo una ricevuta firmata in un'unica transazione.
5. **Acknowledge / reconcile:** l'applicazione consegna la ricevuta firmata a `OmnitronOwnerRecovery.acknowledge`. Se una risposta va persa dopo `claim`, `OmnitronOwnerRecovery.status` e `cancel` restituiscono autorizzazioni firmate `receipt-query` / `fence` che l'applicazione esegue sul proprio servizio `ApplicationOwnerRecovery@1` (`cancel` chiude solo le operazioni non ancora reclamate; un nuovo tentativo non può riemettere l'autorizzazione a partire dal solo ID operazione).

[Integrazione dell'applicazione](../titan/modules/auth.mdx#owner-recovery-protocol) · [Protocollo di commissioning e recupero](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## Autenticazione nei WebSocket {#auth-in-websockets}

L'autenticazione WS viene verificata esclusivamente sulla **richiesta di upgrade**:

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Dopo l'upgrade, Netron conserva privatamente la credenziale e ne rivalida l'autorizzazione prima di ogni invocazione. I ruoli modificati raggiungono il controllo del metodo; le credenziali revocate o scadute vengono rifiutate. Le credenziali di autenticazione non vengono mai esposte nel contesto serializzato.

Per la rotazione dei token mentre un socket è aperto: il client riceve una notifica push `token.expiring-soon`, aggiorna il token via HTTP e riconnette il WebSocket. L'applicazione può anche utilizzare un task di autenticazione esplicitamente abilitato; le applicazioni basate esclusivamente su cookie HTTP devono mantenere il proprio flusso di aggiornamento consolidato.

## Archiviazione privata a runtime {#private-runtime-storage}

Sui sistemi POSIX, le directory di runtime vengono sigillate a `0700` e i file di stato, backup e journal a `0600`. La sigillatura apre la destinazione senza seguire un symlink foglia, ne verifica il tipo e il proprietario, modifica i permessi su quel file aperto e verifica il risultato. I file con hard link condivisi e i proprietari incompatibili vengono rifiutati. Un cambio di permessi non riuscito costituisce un fallimento dell'operazione, non un backup riuscito in modo insicuro.

Il file principale deve esistere. L'assenza dei file accessori opzionali SQLite `-wal`/`-shm` è consentita; gli altri errori di accesso vengono propagati. Non utilizzare symlink come sostituti dei file di runtime privati. Questi controlli sono specifici per POSIX; i deployment Windows richiedono una policy ACL equivalente riservata al solo proprietario. Essi non trasformano una directory padre scrivibile in una sandbox contro un processo locale privilegiato.

## Registrazione di audit {#audit-logging}

Il daemon memorizza gli eventi del control plane tramite `AuditService`. I campi wire attuali sono `action`, `resourceType`, `resourceId` e `details`; l'identità dell'attore proviene dal contesto della richiesta. È possibile leggere gli eventi tramite la pagina **Audit** di Console oppure con `omnitron audit`.

La creazione di account, le modifiche ai ruoli e la revoca delle sessioni scrivono le rispettive righe di audit nella stessa transazione PostgreSQL della mutazione. Un fallimento dell'audit ne provoca il rollback. L'SSH interattivo richiede una scrittura di audit riuscita prima di modificare il trust dell'host o aprire la sessione; il completamento del ciclo di vita è best-effort. Molti percorsi operativi meno recenti utilizzano ancora un audit best-effort per preservare la disponibilità. Queste garanzie differiscono e non devono essere presentate come una policy universale di audit fail-closed.

Token, password, chiavi SSH, comandi e trascrizioni del terminale sono esclusi dai nuovi dettagli di audit di account/terminale. La traccia nel database non è un archivio esterno a prova di manomissione; i deployment che richiedono tale proprietà necessitano di un sink di audit controllato separatamente.

## Anti-pattern {#anti-patterns}

- **Controlli di autenticazione nelle route HTTP personalizzate più deboli rispetto alla superficie RPC.** Chiamare sempre lo stesso predicato di accesso (`assertAccess`, `requireRole`) da entrambi i percorsi.
- **Token negli URL.** Compaiono nei log dei proxy, nella cronologia del browser e negli header referer. Utilizzare sempre `Authorization: Bearer`.
- **Assenza di `cnf.fp` sulle operazioni ad alto valore.** Un JWT da 15 minuti va bene per le API di lettura; per le azioni distruttive, preferire il token-binding in modo che la rotazione invalidi immediatamente il token.
- **Omettere la RLS per i servizi "interni".** I chiamanti interni trasportano il proprio AuthContext; anche le query stesse dell'app di identità traggono vantaggio dalla RLS come difesa in profondità.
- **API key prive di scope.** Una API key senza scope è una credenziale con pieni poteri sotto mentite spoglie. Richiedere sempre una lista di scope.
- **Una sola chiave per tutto.** Separare le chiavi per ciascuna integrazione in modo che rotazione e revoca siano granulari.
- **Registrazione dei token nei log.** Anche a livello debug, i JWT nei log consentono a chiunque abbia accesso ai log di impersonare gli utenti. Registrare `kid` + `code` in caso di errore, mai il token completo.
- **`allowAnonymous: true` su un endpoint che modifica lo stato.** Essere espliciti; l'auto-discovery in sola lettura va bene, ma tutto ciò che scrive stato dovrebbe richiedere autenticazione.

## Vedi anche {#see-also}

- [Daemon / Flusso di autenticazione](./daemon.md#auth-flow) — l'autenticazione propria del daemon
- [Accesso a Console](./access.md) — gestione degli account e permessi effettivi
- [Workspace SSH](./terminal.md) — terminali fissati e proprietà
- [Riferimento ai servizi](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` e metodi del terminale
- [Best practice / Autenticazione condivisa](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — riferimento al modulo JWT
- [`titan-database`](../titan/modules/database.mdx) — plugin RLS
