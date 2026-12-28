---
sidebar_position: 8
id: "it/auth/token-issuance"
slug: "/it/docs/auth/token-issuance"
title: "Emissione dei token e trasporti"
description: "Scegli come un token firmato raggiunge un client Netron e come il server lo verifica sulle richieste successive."
locale: "it"
canonicalId: "auth/token-issuance"
canonicalSha256: "0ee3ed5b01221e26"
---

# Emissione dei token e trasporti {#token-issuance-transports}

Dove finiscono i token dopo un accesso riuscito è una decisione di **trasporto**, non
di servizio. Lo stesso handler `signin` funziona sia quando i token viaggiano nel
corpo della risposta affinché il client li memorizzi, sia nei cookie `HttpOnly` che
il client non vede mai.

Il codice del servizio indica *cosa* emettere; l'`ITokenTransport` configurato
decide *come* raggiungere il client.

```typescript
import {
  issueTokens,
  clearTokens,
  issueCookie,
  clearCookie,
  readRequestCookie,
  readRequestOrigin,
  createCsrfMiddleware,
  createOriginMiddleware,
} from '@omnitron-dev/titan/netron/auth';
```

Per le configurazioni applicative che utilizzano `@omnitron-dev/titan-auth`, il pacchetto
esporta anche `createOmniCookieTransport` e `createOmniCompositeCookieBearer`
(che falliscono immediatamente se `secure: false` è configurato in produzione e
applicano automaticamente il prefisso `__Host-` — `__Host-omni_access` /
`__Host-omni_refresh` — in modalità di produzione HTTPS host-only). Usa `issueCookie`
e `clearCookie` per i cookie ausiliari non legati ai token, e `readRequestOrigin` per
ispezionare l'origine della richiesta in ingresso all'interno degli handler.

## Emissione {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Restituisci i token nel corpo come indicato sopra, anche in modalità cookie. **La
modalità cookie li rimuove dal corpo prima della serializzazione**; la modalità bearer
lascia il corpo intatto. Scrivere l'handler una sola volta per entrambe le modalità è
proprio l'obiettivo: un handler che li omette non può passare a bearer, e uno che
omette `issueTokens` non può passare ai cookie.

`issueTokens` è idempotente: vince l'ultima chiamata effettuata all'interno di una richiesta.

## Rimozione {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

La modalità cookie emette `Max-Age=0` per ogni cookie registrato. La modalità bearer
è un'operazione nulla (no-op) — è il client a svuotare il proprio storage.

## Lettura di un cookie {#reading-a-cookie-back}

`readRequestCookie(name)` legge dall'**header `Cookie` della richiesta corrente**
e restituisce `null` quando l'header, o quello specifico cookie, è assente. È l'unico
modo supportato affinché il codice di servizio possa leggere un valore che il client
non ha mai inserito nel corpo:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Questo ordine di fallback è intenzionale. Un valore esplicito nel corpo ha la precedenza
affinché lo stesso handler possa servire un client bearer; il cookie risponde per un
client in modalità cookie il cui corpo non trasporta nulla.

## Come viene individuato il contesto {#how-the-context-is-found}

Entrambi gli helper utilizzano `AsyncLocalStorage` per accedere ai metadati della richiesta
corrente, quindi un metodo `@Public` **non** deve accettare un argomento di contesto
del framework. Il trasporto HTTP apre quel contesto attorno a ogni invocazione dell'handler.

Al di fuori di tale contesto — ad esempio in uno unit test che chiama direttamente
l'helper, o in un middleware che gestisce il proprio contesto — passa il contesto
in modo esplicito:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Chiamare uno dei due helper senza un contesto implicito e senza un contesto esplicito
**solleva un'eccezione**, indicando le due soluzioni possibili. Non resta silenziosamente
inattivo, cosa che per un sign-out significherebbe lasciare aperta una sessione che
l'utente crede chiusa.

## I trasporti {#the-transports}

`Netron.tokenTransport` utilizza `BearerTokenTransport` come valore predefinito.

| Trasporto   | `usesCookies` | `extract` legge         | `issue` scrive                       |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | header `Authorization`  | nulla — è il corpo a trasportare i token |
| `cookie`    | `true`        | l'header `Cookie`       | `Set-Cookie`, e rimuove i token dal corpo |
| `composite` | `true` (quando almeno un membro usa i cookie) | cookie o bearer per singola richiesta | seleziona **un** canale per richiesta tramite `isBrowserRequest(req)`: le richieste browser (`Origin` o `Sec-Fetch-Site` presente, oppure `req === undefined`) ricevono solo il cookie `Set-Cookie` con il corpo privato dei token; i client non browser (CLI, mobile, server-to-server) ricevono solo il corpo bearer senza cookie |

`usesCookies` non è decorativo: **due middleware dipendono da esso** —
`createCsrfMiddleware` (verifica CSRF double-submit) e
`createOriginMiddleware` (verifica della allowlist delle origini). Entrambi vengono
saltati quando è falso, partendo dal presupposto che un client bearer non allega
nulla automaticamente e quindi non può essere indotto ad agire da una pagina ostile.
Un trasporto che veicola cookie senza dichiararlo disattiverebbe quindi entrambe le
protezioni in silenzio.

`CompositeTokenTransport` serve a gestire **browser tramite cookie e client non
browser (CLI, mobile, servizi) tramite bearer sullo stesso endpoint** — non a migrare
una pagina browser già basata su bearer (le richieste browser prendono sempre il ramo
cookie e i token vengono rimossi dal corpo della risposta). Segnala `usesCookies: true`
ogni volta che almeno un membro utilizza i cookie, così che le protezioni CSRF e di
origine restino attive.

## La protezione CSRF è composta da due parti, entrambe opzionali {#csrf-is-two-pieces-and-both-are-optional}

La modalità cookie non attiva da sola la protezione CSRF. Occorre configurare due
elementi, ciascuno dei quali è assente per impostazione predefinita:

1. un manager `csrf` su `CookieTokenTransport`, che fa sì che `issue()` emetta un
   cookie CSRF (leggibile dal JS lato client, a differenza dei cookie di autenticazione)
   ad ogni accesso e refresh, e lo rimuova al sign-out;
2. `createCsrfMiddleware(...)` installato sul server, che impone la verifica
   double-submit sulle RPC protette.

| `csrf` del trasporto | middleware | risultato |
| --- | --- | --- |
| impostato | installato | protetto |
| impostato | assente | un cookie CSRF che nessuno verifica |
| assente | installato | **ogni richiesta autenticata via cookie viene rifiutata** — non viene mai emesso alcun cookie da inviare, quindi la verifica fallisce sempre |
| assente | assente | **nessuna protezione CSRF**, e nulla lo segnala |

La terza riga fallisce in modo evidente e immediato, ed è il caso positivo. La quarta
è quella a cui prestare attenzione: un deployment in modalità cookie privo di entrambi
gli elementi si comporta perfettamente finché qualcuno non vi indirizza una pagina ostile.

Le decisioni del middleware stesso sono fail-closed, con due dettagli di configurazione
da collegare esplicitamente:

1. **Fai corrispondere `accessCookieName` in produzione:** `createCsrfMiddleware` imposta
   `accessCookieName` su `'omni_access'` per impostazione predefinita, mentre `createOmniCookieTransport()`
   antepone il prefisso `'__Host-omni_access'` al cookie nella modalità di produzione HTTPS
   host-only. Se `accessCookieName` non corrisponde al cookie effettivamente impostato
   dal trasporto, `hasAccessCookie` risulta `false` e il middleware tratta ogni richiesta
   come priva di cookie — **aggirando silenziosamente la protezione CSRF su ogni
   richiesta**. Passa sempre il nome esatto del cookie di accesso del trasporto a
   `createCsrfMiddleware({ accessCookieName, ... })`.
2. **Dichiara `exempt` esplicitamente:** `exempt` è predefinito a `[]` (nessun metodo è
   esente per impostazione predefinita). Elenca esplicitamente i metodi non autenticati
   che emettono cookie (come sign-in, refresh e sign-out) se devono accettare richieste
   prima che esista un cookie CSRF.

Una richiesta priva dell'oggetto `Request` riceve un set di header vuoto anziché un
bypass; il fallimento della verifica solleva `FORBIDDEN` e registra
`auth.csrf_violation` con l'origine e senza byte del token. Salta soltanto i trasporti
bearer, i metodi dichiarati esplicitamente `exempt` e le richieste in arrivo senza un
cookie di accesso corrispondente (chiamanti bearer o anonimi).

## Cosa presuppone ciascuna modalità dal client {#what-each-mode-assumes-of-the-client}

La modalità cookie implica che il browser conservi credenziali che il codice JavaScript
non può leggere — nessun token in `localStorage` da sottrarre e nessun token che
l'applicazione debba allegare manualmente. In cambio, la richiesta necessita di
protezione CSRF, perché il browser ora allega le credenziali autonomamente.

La modalità bearer rappresenta il compromesso opposto: il client è responsabile
dell'archiviazione e dell'invio dell'header, e non è necessaria alcuna verifica CSRF
perché nulla viene allegato automaticamente.
