---
id: "it/titan/modules/shared-session"
slug: "/it/docs/titan/modules/shared-session"
title: "Autenticazione a sessione condivisa"
description: "Autorità di sessione live, revoca e concessioni coerenti tra backend."
locale: "it"
canonicalId: "titan/modules/shared-session"
canonicalSha256: "6b51b71515d38799"
---

# Autenticazione a sessione condivisa {#shared-session-authentication}

`createSharedSessionAuthManager` verifica i JWT tramite `IJWTService` e associa
le credenziali umane a una sessione attiva. L'applicazione gestisce il sign-in, la persistenza,
il vocabolario dei ruoli e la creazione della sessione. Titan gestisce la validazione dei claim e l'applicazione
a livello di trasporto. [Access](../../auth/access-policy.md) fornisce le regole di policy pure.

## Autorità canonica {#canonical-authority}

Usa questa modalità quando la richiesta successiva deve riflettere le modifiche confermate alle sessioni,
agli account o ai permessi dei ruoli. Restituisci la sessione e le concessioni da un unico snapshot
coerente; non ricostruire l'autorità da un array di permessi JWT memorizzato nella cache.

```ts
import { createSharedSessionAuthManager, type SessionAuthorityLookup }
  from '@omnitron-dev/titan-auth/preset/shared-session';

// Application adapter: one database snapshot, including account status,
// current role grants and any session-specific conditions.
declare const lookup: SessionAuthorityLookup;

const auth = createSharedSessionAuthManager({
  logger,
  jwtService,
  expectedIssuer: 'my-platform',
  sessionAuthority: lookup,
  roleExpander: applicationRoles.expandRoleSet,
});
app.netron.configureAuth(auth);
```

`sessionAuthority(sessionId, userId)` restituisce `undefined` per un principal assente o
revocato, oppure un record con `userId`, `expiresAt`, `isRevoked`, `roles`
e `permissions`. Può includere `activeRefreshTokenId`. La sospensione dell'account,
la prova MFA e le condizioni del ruolo appartengono a questa lookup gestita dall'applicazione. Il
preset valida la risposta e rifiuta una discrepanza tra soggetto e proprietario.
I ruoli e i permessi correnti sostituiscono i corrispondenti claim del JWT.

Un errore del database o dell'RPC restituisce 503; non diventa mai una richiesta autenticata
né una falsa asserzione che l'utente abbia effettuato il sign-out. Le sessioni mancanti, scadute o revocate
vengono rifiutate con 401. Tieni i token e il materiale di firma fuori dai log.

## Backend cooperanti {#cooperating-backends}

`SessionAuthorityService` di
`@omnitron-dev/titan-auth/preset/session-authority` adatta la lookup a Netron:

```ts
await app.netron.peer.exposeService(new SessionAuthorityService(lookup));
```

`SessionAuthority.resolve({ sessionId, userId })` richiede **sia**
`service_role` che `sessions.resolve`. Restituisce uno snapshot minimo di autorità,
senza credenziali bearer. Un consumer fornisce una callback `sessionAuthority`
che invoca questo servizio tramite il proprio client Netron autenticato. Configura
scadenze limitate e rilascia quel client insieme all'applicazione. Non ripiegare
su concessioni obsolete quando il proprietario non è disponibile.

Esegui il deploy dell'endpoint proprietario prima dei consumer. Per l'alta disponibilità, fornisci
istanze proprietarie ridondanti e un'appropriata policy di failover del database. La
lookup è di sola lettura; i tentativi di retry devono rimanere limitati. Questo contratto evita una
seconda copia dello schema degli account o del motore dei permessi in ogni backend.

## Modalità di compatibilità del registro {#registry-compatibility-mode}

In alternativa fornisci `sessionRedis`, con `get(key)` e un `sessionLookup(sessionId)` opzionale
per un miss o un'interruzione del registro. La lookup restituisce
`userId`, `expiresAt`, `isRevoked` e facoltativamente `activeRefreshTokenId`.
Un hit sano sul registro non consulta il fallback.

Il preset **non scrive mai su Redis**. Una scrittura incondizionata in cache dopo una lookup
può far risorgere una sessione revocata contemporaneamente. Ripristina le voci solo tramite un
adapter serializzato con la revoca. La modalità registro è aggiornata solo quanto quel
protocollo di aggiornamento; usa la modalità canonica per l'applicazione immediata dello stato confermato.

## Credenziali e scadenza {#credentials-and-expiry}

I token umani richiedono claim stringa `sub` e `sid` limitati e un intero `exp` finito
e non scaduto. Una sessione umana che rivendica `service_role` viene rifiutata.
I token di servizio omettono `sid` e devono essere emessi tramite un flusso di credenziali
di servizio controllato separatamente. L'ereditarietà dei ruoli non può promuovere un umano a quel livello.

Netron rivalida i peer persistenti basati su token prima delle chiamate, dell'accesso alle proprietà
e dei task core. Il contesto verificato è vincolato all'invocazione, inclusi
i getter e i setter delle proprietà. La scadenza del token limita le voci della cache di autenticazione.
Un'invocazione già ammessa mantiene il proprio snapshot; le scritture sensibili dovrebbero
inoltre far rispettare la titolarità e l'autorità corrente sotto i lock della propria transazione.

| Opzione | Significato |
| --- | --- |
| `expectedIssuer` | Predefinito a `omnitron`; `null` disabilita esplicitamente la verifica dell'issuer |
| `sessionAuthority` | Sessione live e concessioni a ogni validazione; aggira la modalità registro |
| `sessionKeyPrefix` | Namespace del registro; predefinito a `omni:session:` |
| `cacheTtl` | Deprecato; questo preset non memorizza mai nella cache i risultati dell'autenticazione |
| `cnfHmacSecret` | Verifica la conferma di un token di accesso rispetto all'ID del refresh token attivo |
| `roleExpander` | Gerarchia dei ruoli applicativa opzionale |

La verifica della firma può essere memorizzata nella cache da `IJWTService`; l'autorità live è una
decisione separata. Quando `cnf.fp` è presente in modalità canonica con un secret
configurato, un ID del refresh token attivo mancante o modificato rifiuta la credenziale.
I valori legacy del registro senza ID del refresh token non possono fornire tale garanzia.
Issuer e verificatore devono concordare sul secret di binding e sul protocollo di rotazione.

## Condizioni della sessione {#session-conditions}

`evaluateSessionPolicy` di `@omnitron-dev/access/session-policy` fornisce un
valutatore puro per `requireMfa`, `maxSessionDuration` assoluto in minuti e
`timeWindows` con fusi orari IANA. Fornisci l'ora originale di creazione della sessione e
la prova persistita dell'MFA completato. La sola registrazione non è sufficiente. Valuta su
ogni richiesta protetta e rinnovo; il rinnovo di un token non deve azzerare l'età della sessione.
Le condizioni sconosciute o malformate falliscono in modalità fail-closed.

Consulta [la configurazione JWT](./auth.mdx), [l'autenticazione RPC](../netron/authentication.md)
e [l'emissione dei token](../../auth/token-issuance.md) per il ciclo di vita circostante.
