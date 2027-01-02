---
sidebar_position: 8
id: "it/auth/token-issuance"
slug: "/it/docs/auth/token-issuance"
title: "Emissione dei token e trasporti"
description: "Scegli come un token firmato raggiunge un client Netron e come il server lo verifica nelle richieste successive."
locale: "it"
canonicalId: "auth/token-issuance"
canonicalSha256: "a59c08b76f487a0a"
---

# Emissione dei token e trasporti {#token-issuance-transports}

La destinazione dei token dopo un accesso riuscito è una decisione di **trasporto**,
non di servizio. Lo stesso handler `signin` funziona sia che i token viaggino
nel corpo della risposta affinché il client li memorizzi, sia in cookie `HttpOnly`
che il client non vede mai.

Il codice del servizio stabilisce *cosa* emettere; il `ITokenTransport` configurato
decide *come* raggiunge il client.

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
esporta anche `createOmniCookieTransport` e `createOmniCompositeCookieBearer`, ciascuno
dei quali restituisce `{ transport, csrf, accessCookieName }` (interrompendosi immediatamente se
`secure: false` è configurato in produzione e applicando automaticamente il prefisso
`__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — in modalità di produzione HTTPS
host-only). Usa `issueCookie` e `clearCookie` per cookie ausiliari non-token, e
`readRequestOrigin` per ispezionare l'origine della richiesta in ingresso all'interno
degli handler.

## Emissione {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Restituisci i token nel corpo come scritto sopra, anche in modalità cookie. **La
modalità cookie li rimuove dal corpo prima della serializzazione**; la modalità bearer lascia
il corpo intatto. Scrivere l'handler una sola volta, per entrambe le modalità, è il punto
centrale — un handler che li omette non può passare a bearer, e uno che omette `issueTokens`
non può passare ai cookie.

`issueTokens` è idempotente: vince l'ultima chiamata effettuata in una richiesta.

## Rimozione {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

La modalità cookie emette `Max-Age=0` per ogni cookie registrato. La modalità bearer è un
no-op — il client svuota il proprio storage.

## Lettura di un cookie {#reading-a-cookie-back}

`readRequestCookie(name)` legge dall'**header `Cookie` della richiesta corrente**
e restituisce `null` quando l'header, o quel cookie, è assente. È l'unico modo
supportato affinché il codice di servizio legga un valore che il client non ha mai
inserito nel corpo:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Questo ordine di fallback è intenzionale. Un valore esplicito nel corpo prevale in modo
che lo stesso handler serva un client bearer; il cookie risponde per un client in modalità
cookie il cui corpo non trasporta nulla.

## Come viene individuato il contesto {#how-the-context-is-found}

Entrambi gli helper usano `AsyncLocalStorage` per raggiungere i metadati della richiesta
corrente, quindi un metodo `@Public` **non** deve accettare un argomento di contesto
del framework. Il trasporto HTTP apre quel frame attorno a ogni invocazione di handler.

Al di fuori di tale frame — un unit test che chiama direttamente l'helper, o un middleware
che gestisce un proprio contesto — passa il contesto esplicitamente:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Chiamare uno dei due senza un frame ambientale e senza un contesto esplicito **solleva un'eccezione**,
indicando le due vie d'uscita. Non fallisce silenziosamente senza fare nulla, il che per una
disconnessione comporterebbe una sessione che l'utente crede chiusa.

## I trasporti {#the-transports}

`Netron.tokenTransport` usa `BearerTokenTransport` come valore predefinito.

| Trasporto   | `usesCookies` | `extract` legge         | `issue` scrive                       |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | header `Authorization`  | nulla — il corpo trasporta i token   |
| `cookie`    | `true`        | l'header `Cookie`       | `Set-Cookie`, e rimuove i token dal corpo |
| `composite` | `true` (quando qualsiasi membro usa i cookie) | cookie o bearer per richiesta | seleziona **un** canale per richiesta tramite `isBrowserRequest(req)`: le richieste browser (`Origin` o `Sec-Fetch-Site` presenti, oppure `req === undefined`) ricevono solo `Set-Cookie` con corpo privato dei token; i client non-browser (CLI, mobile, server-to-server) ricevono solo il corpo bearer senza cookie |

`usesCookies` non è decorativo: **due middleware dipendono da esso** —
`createCsrfMiddleware` (controllo CSRF double-submit) e
`createOriginMiddleware` (controllo allowlist dell'origine). Entrambi vengono saltati quando è falso,
partendo dal presupposto che un client bearer non allega nulla automaticamente e quindi
non può essere indotto ad agire da una pagina malevola. Un trasporto che veicola cookie
senza dichiararlo disattiverebbe quindi silenziosamente entrambe le protezioni.

`CompositeTokenTransport` serve a gestire **i browser tramite cookie e i client
non-browser (CLI, mobile, servizi) tramite bearer sullo stesso endpoint** —
non a migrare una pagina browser esistente basata su bearer (le richieste browser prendono sempre
il ramo cookie e hanno i token rimossi dal corpo della risposta). Riporta
`usesCookies: true` ogni volta che almeno un membro usa i cookie, in modo che le protezioni
CSRF e di origine restino attive.

## La protezione CSRF è composta da due parti, entrambe opzionali {#csrf-is-two-pieces-and-both-are-optional}

La modalità cookie non attiva la protezione CSRF da sola. Vanno configurati due elementi,
ed entrambi sono assenti per impostazione predefinita:

1. un gestore `csrf` su `CookieTokenTransport`, che fa sì che `issue()` emetta un
   cookie CSRF (leggibile dal JS lato client, a differenza dei cookie di autenticazione) a ogni
   accesso e rinnovo, e lo cancelli alla disconnessione;
2. `createCsrfMiddleware(...)` installato sul server, che impone il controllo
   double-submit sulle RPC protette.

| `csrf` del trasporto | middleware | risultato |
| --- | --- | --- |
| impostato | installato | protetto |
| impostato | assente | un cookie CSRF che nessuno verifica |
| assente | installato | **ogni richiesta autenticata via cookie viene rifiutata** — nessun cookie viene mai emesso per l'invio, quindi la verifica fallisce sempre |
| assente | assente | **nessuna protezione CSRF**, e nulla lo segnala |

La terza riga fallisce in modo evidente e immediato, che è il caso favorevole. La quarta
è quella a cui prestare attenzione: un deployment in modalità cookie senza alcuno dei due elementi
si comporta perfettamente finché qualcuno non gli punta contro una pagina ostile.

Le decisioni stesse del middleware sono fail-closed, con due dettagli di configurazione
che devi collegare esplicitamente:

1. **Fai corrispondere `accessCookieName` in produzione (sia per il middleware CSRF che per Origin):**
   sia `createCsrfMiddleware` sia `createOriginMiddleware` impostano come valore predefinito di
   `accessCookieName` `'omni_access'`, mentre `createOmniCookieTransport()`
   e `createOmniCompositeCookieBearer()` aggiungono il prefisso al cookie come
   `'__Host-omni_access'` in modalità di produzione HTTPS host-only. Se
   `accessCookieName` non corrisponde al cookie effettivamente impostato dal trasporto,
   entrambi i middleware trattano ogni richiesta come priva di cookie — **aggirando
   silenziosamente sia l'applicazione di CSRF sia quella di Origin**. Destruttura sempre
   `{ transport, csrf, accessCookieName }` dalla factory e inoltra lo stesso
   `accessCookieName` a entrambi i middleware:

   ```typescript
   import { createOmniCookieTransport } from '@omnitron-dev/titan-auth';
   import { createCsrfMiddleware, createOriginMiddleware } from '@omnitron-dev/titan/netron/auth';

   const { transport, csrf, accessCookieName } = createOmniCookieTransport({
     secure: true,
   });

   const csrfMiddleware = createCsrfMiddleware({
     csrf: csrf!,
     accessCookieName,
     exempt: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
   });
   const originMiddleware = createOriginMiddleware({
     allowedOrigins: ['https://app.example.com'],
     accessCookieName,
     exempt: ['auth@1.0.0.signin'],
   });
   ```

   `createOriginMiddleware` accetta `OriginMiddlewareOptions`:
   `allowedOrigins: true | string[]`, `exempt?: string[]`,
   `accessCookieName?: string` (predefinito `'omni_access'`), e
   `alwaysEnforce?: boolean`; fallisce in modalità fail-closed quando `Origin` manca nelle
   richieste browser autenticate tramite cookie.
2. **Dichiara `exempt` esplicitamente:** `exempt` ha valore predefinito `[]` (nessun metodo è
   esente per impostazione predefinita). Elenca esplicitamente i metodi non autenticati che
   emettono cookie (come accesso, rinnovo e disconnessione) se devono accettare richieste
   prima che esista un cookie CSRF.

Con l'impostazione predefinita `alwaysEnforce: false`, una richiesta il cui oggetto `Request`
è mancante riceve un insieme di header vuoto (e quindi nessun cookie di accesso corrispondente),
per cui segue il percorso di bypass non-cookie insieme ai chiamanti bearer e anonimi;
imposta `alwaysEnforce: true` affinché una `Request` mancante fallisca in modalità fail-closed con `FORBIDDEN`
e registri `auth.csrf_violation` (con l'origine e senza byte del token). Quando un
cookie di accesso è presente (o `alwaysEnforce: true`), il fallimento della verifica
solleva `FORBIDDEN` e salta solo i trasporti bearer e i metodi esplicitamente in `exempt`.

## Cosa presuppone ciascuna modalità lato client {#what-each-mode-assumes-of-the-client}

La modalità cookie significa che il browser conserva credenziali che JavaScript non può leggere — nessun
token in `localStorage` da sottrarre, e nessun token che l'app debba allegare manualmente.
In cambio, la richiesta necessita della protezione CSRF, perché il browser ora allega
le credenziali autonomamente.

La modalità bearer è il compromesso opposto: il client è responsabile della memorizzazione e
dell'invio dell'header, e non è richiesto alcun controllo CSRF perché nulla viene allegato
automaticamente.
