---
sidebar_position: 8
id: "it/titan/recipes/oauth-callback"
slug: "/it/docs/titan/recipes/oauth-callback"
title: "Callback OAuth"
description: "Stato OAuth e confini di sessione gestiti dall'applicazione attorno alle primitive di autenticazione di Titan."
locale: "it"
canonicalId: "titan/recipes/oauth-callback"
canonicalSha256: "c2f59dd45203e8f3"
---

# Callback OAuth {#oauth-callback}

Titan fornisce la verifica JWT, i token di risorsa firmati, il rate limiting e i
componenti di base per lo storage. Non implementa un client OAuth completo né uno
store monouso per lo stato OAuth. Questa pagina descrive i confini applicativi
necessari attorno a tali primitive; la sola importazione dei moduli non stabilisce
un flusso di login funzionante o protetto da replay.

## Struttura {#shape}

- Genera uno stato casuale e un verifier PKCE; invia soltanto il challenge nella richiesta di autorizzazione.
- Associa lo stato al browser/sessione che avvia il flusso e consumalo atomicamente con un controllo di scadenza.
- Scambia il codice presso il provider configurato; valida il token di identità rispetto alle chiavi e ai claim di quel provider.
- Crea la sessione locale tramite l'autorità di sessione dell'applicazione e la policy dei cookie scelta.

`titan-cache` non dispone di un'API atomica compare-and-consume. Chiamate separate
a `get` e `delete` possono generare race condition e non associano la richiesta a un
browser. Un token di risorsa firmato ha una scadenza e un ID univoco, ma nessuno store
integrato per il consumo monouso.

## Architettura {#architecture}

```mermaid
sequenceDiagram
  participant Browser
  participant App
  participant State as Application state store
  participant IDP as Identity provider
  Browser->>App: start login
  App->>State: save state + browser binding + verifier + expiry
  App-->>Browser: provider redirect with state and challenge
  Browser->>IDP: authenticate
  IDP-->>Browser: authorization callback
  Browser->>App: code, state and browser session
  App->>State: atomically validate binding/expiry and consume
  State-->>App: verifier or rejected state
  App->>IDP: exchange code with verifier
  IDP-->>App: provider tokens
  App->>App: verify identity and create local session
  App-->>Browser: session cookie and redirect
```

## Configurazione {#setup}

Configura un verificatore JWT per l'algoritmo effettivo, l'URL JWKS, l'issuer e
l'audience del provider. Un segreto simmetrico per la sessione locale non è la chiave
di verifica del provider esterno. Non riutilizzare un'unica configurazione del
verificatore per issuer o audience non correlati.

L'applicazione fornisce inoltre uno state store autorevole con consumo atomico,
rotte/cookie HTTP, configurazione del provider, scambio del token e creazione della
sessione locale. Rendi persistente lo stato in uno storage condiviso quando i callback
possono raggiungere un'altra replica. Una cache LRU può rimuovere lo stato e non
offre alcuna garanzia di consumo tra repliche diverse.

Applica i limiti di frequenza agli effettivi handler HTTP/RPC. La sola registrazione di
`TitanRateLimitModule` non protegge un endpoint non strumentato.

## Implementazione {#implementation}

La generazione PKCE è codice applicativo che utilizza le primitive crittografiche di Node:

```typescript
import { createHash, randomBytes } from 'node:crypto';

export function createAuthorizationAttempt() {
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { state, verifier, challenge };
}
```

Il seguente è un **contratto gestito dall'applicazione**, non un export di Titan:

```typescript
interface OAuthStateStore {
  save(attempt: {
    state: string;
    browserBinding: string;
    verifier: string;
    expiresAt: number;
  }): Promise<void>;
  // One storage operation: verify browser binding and expiry, then consume.
  // Exactly one competing caller may receive a verifier.
  consume(state: string, browserBinding: string): Promise<string | null>;
}
```

Implementa e testa tale operazione atomica nel database scelto o in uno script Redis.
Il callback rifiuta un risultato mancante prima dello scambio del token. Né `get` seguito
da `delete` né `createSignedToken` implementano questo contratto.

Dopo lo scambio, verifica il token di identità del provider e i claim specifici
dell'applicazione prima di emettere una sessione locale. `JWTService.createSignedToken`
firma un payload di risorsa (`resourceId`, `resourcePath`, `operation`, `transform`
opzionale); non è un'API generica per l'emissione di login/sessioni. Se un'applicazione
sceglie un link di bootstrap, deve inoltre memorizzare e consumare atomicamente il proprio
grant monouso. Una scadenza breve da sola non impedisce il riutilizzo.

## Note sul collegamento tra moduli {#cross-module-wiring-notes}

| Aspetto | Confine |
| --- | --- |
| Stato e PKCE | Generazione applicativa, associazione al browser, scadenza condivisa e consumo atomico |
| JWT del provider | `JWTService.verify` con chiavi/issuer/audience specifici del provider; il comportamento completo del client OAuth resta codice applicativo |
| Caching dello stato | Il TTL della cache e `get`/`delete` non garantiscono l'utilizzo singolo |
| Token di risorsa firmato | Firma e scadenza, non creazione della sessione o prevenzione del replay |
| Rate limiting | Applicare agli effettivi handler di avvio e di callback |
| Sessione | L'autorità dell'applicazione valida l'identità e crea/revoca la propria sessione |
| Token di refresh | Conservare nello store lato server protetto dell'applicazione |

## Checklist di produzione {#production-checklist}

- Testa i callback concorrenti: solo uno può consumare lo stesso stato associato al browser.
- Rifiuta lo stato scaduto e un callback proveniente da un browser/sessione iniziale diverso.
- Verifica il token di identità del provider scelto prima di creare la sessione locale.
- Mantieni l'URI di reindirizzamento e gli endpoint del provider in una configurazione applicativa attendibile.
- Verifica il routing dei callback e lo storage dello stato tra repliche e riavvii.
- Se utilizzi grant di bootstrap, testa il consumo atomico e il rifiuto del replay separatamente dalla verifica della firma.

## Vedi anche {#see-also}

- [`titan-auth`](../modules/auth.mdx) — JWT + URL firmati
- [`titan-cache`](../modules/cache.mdx) — storage dello stato
- [`titan-ratelimit`](../modules/ratelimit.mdx) — protezione di entrambi gli endpoint
- [Stack del servizio API](./api-service.md) — cosa viene eseguito dopo l'autenticazione dell'utente
