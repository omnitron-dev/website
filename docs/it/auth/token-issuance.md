---
sidebar_position: 8
id: "it/auth/token-issuance"
slug: "/it/docs/auth/token-issuance"
title: "Emissione dei token e trasporti"
description: "Scegli come un token firmato raggiunge un client Netron e come il server lo verifica sulle richieste successive."
locale: "it"
canonicalId: "auth/token-issuance"
canonicalSha256: "e2772e10970507c0"
---

# Emissione dei token e trasporti {#token-issuance-transports}

La destinazione dei token dopo un accesso riuscito è una decisione di **trasporto**, non
di servizio. Lo stesso handler `signin` funziona sia che i token viaggino nel
corpo della risposta affinché il client li memorizzi, sia in cookie `HttpOnly` che il client
non vede mai.

Il codice di servizio dice *cosa* emettere; il `ITokenTransport` configurato decide
*come* raggiunge il client.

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
esporta anche `createOmniCookieTransport` e `createOmniCompositeCookieBearer`, ciascuno dei quali
restituisce `{ transport, csrf, accessCookieName }` (fallendo rapidamente se
`secure: false` è configurato in produzione e applicando automaticamente il
prefisso `__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — in modalità produzione
HTTPS solo host). Usa `issueCookie` e `clearCookie` per i cookie ausiliari
non-token, e `readRequestOrigin` per ispezionare l'origin della richiesta
in ingresso all'interno degli handler.

## Emissione {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Restituisci i token nel corpo come mostrato sopra, anche in modalità cookie. **La modalità
cookie li rimuove dal corpo prima della serializzazione**; la modalità bearer lascia il
corpo intatto. Scrivere l'handler una sola volta, per entrambe le modalità, è proprio il punto: un handler
che li omette non può passare a bearer, e uno che omette `issueTokens`
non può passare ai cookie.

`issueTokens` è idempotente: l'ultima chiamata in una richiesta prevale.

## Cancellazione {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

La modalità cookie emette `Max-Age=0` per ogni cookie registrato. La modalità bearer è una
no-op: è il client a svuotare il proprio storage.

## Lettura di un cookie {#reading-a-cookie-back}

`readRequestCookie(name)` legge dall'**header `Cookie` della richiesta corrente**
e restituisce `null` quando l'header, o quel cookie, è assente. È l'unico
modo supportato dal codice di servizio per leggere un valore che il client non ha mai inserito nel corpo:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Quest'ordine di fallback è intenzionale. Un valore esplicito nel corpo prevale in modo che lo stesso
handler serva un client bearer; il cookie risponde per un client in modalità cookie
il cui corpo non trasporta nulla.

## Come viene trovato il contesto {#how-the-context-is-found}

Entrambi gli helper utilizzano `AsyncLocalStorage` per raggiungere i metadati della richiesta corrente,
quindi un metodo `@Public` **non** deve accettare un argomento di contesto del framework.
Il trasporto HTTP apre quel frame attorno a ogni invocazione dell'handler.

Al di fuori di tale frame — un test unitario che chiama direttamente l'helper, o un middleware
che detiene il proprio contesto — passa il contesto esplicitamente:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Chiamare uno dei due senza un frame ambientale e senza un contesto esplicito **solleva un'eccezione**, indicando
le due soluzioni possibili. Non resta silenziosamente inattivo, il che per una disconnessione significherebbe
lasciare aperta una sessione che l'utente crede chiusa.

## I trasporti {#the-transports}

`Netron.tokenTransport` utilizza per impostazione predefinita `BearerTokenTransport`.

| Trasporto   | `usesCookies` | `extract` legge         | `issue` scrive                       |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | header `Authorization`  | nulla — il corpo trasporta i token |
| `cookie`    | `true`        | l'header `Cookie`       | `Set-Cookie`, e rimuove i token dal corpo |
| `composite` | `true` (quando almeno un membro usa i cookie) | cookie o bearer per richiesta | seleziona **un** solo canale per richiesta tramite `isBrowserRequest(req)`: le richieste browser (`Origin` o `Sec-Fetch-Site` presente, oppure `req === undefined`) ricevono solo `Set-Cookie` con corpo privato dei token; i client non-browser (CLI, mobile, server-to-server) ricevono solo il corpo bearer senza cookie |

`usesCookies` non è decorativo: **due middleware dipendono da esso** —
`createCsrfMiddleware` (controllo CSRF double-submit) e
`createOriginMiddleware` (controllo della allowlist delle origin). Entrambi vengono saltati quando è falso,
partendo dal presupposto che un client bearer non allega nulla automaticamente e quindi
non può essere indotto ad agire da una pagina ostile. Un trasporto che trasporta cookie
senza dichiararlo disattiverebbe quindi silenziosamente entrambe le protezioni.

`CompositeTokenTransport` serve per gestire **browser tramite cookie e
client non-browser (CLI, mobile, servizi) tramite bearer sullo stesso endpoint** —
non per migrare una pagina browser bearer esistente (le richieste browser prendono sempre
il ramo cookie e vedono i token rimossi dal corpo della risposta). Segnala
`usesCookies: true` ogniqualvolta qualsiasi membro utilizza i cookie, così che le protezioni CSRF e di origin
rimangano attive.

## CSRF è composto da due parti, entrambe opzionali {#csrf-is-two-pieces-and-both-are-optional}

La modalità cookie non attiva di per sé la protezione CSRF. Devono essere
configurati due elementi, e ciascuno è assente per impostazione predefinita:

1. un gestore `csrf` su `CookieTokenTransport`, che fa sì che `issue()` emetta un
   cookie CSRF (leggibile dal JS client, a differenza dei cookie di autenticazione) ad ogni
   accesso e rinnovo, e lo cancelli alla disconnessione;
2. `createCsrfMiddleware(...)` installato sul server, che applica il
   controllo double-submit sulle RPC protette.

| `csrf` del trasporto | middleware | risultato |
| --- | --- | --- |
| impostato | installato | protetto |
| impostato | assente | un cookie CSRF che nessuno controlla |
| assente | installato | **ogni richiesta autenticata via cookie viene rifiutata** — nessun cookie viene mai emesso per l'invio, quindi la verifica fallisce sempre |
| assente | assente | **nessuna protezione CSRF**, e nulla lo segnala |

La terza riga fallisce in modo rumoroso e immediato, che è il caso favorevole. La quarta
è quella da tenere d'occhio: un deployment in modalità cookie privo di entrambi gli elementi si comporta
perfettamente finché qualcuno non vi punta contro una pagina ostile.

Le decisioni proprie del middleware sono fail-closed, con due dettagli di configurazione
che devi collegare esplicitamente:

1. **Fai corrispondere `accessCookieName` in produzione (sia per il middleware CSRF che per quello Origin):**
   sia `createCsrfMiddleware` che `createOriginMiddleware` impostano per default
   `accessCookieName` su `'omni_access'`, mentre `createOmniCookieTransport()`
   e `createOmniCompositeCookieBearer()` antepongono il prefisso al cookie come
   `'__Host-omni_access'` in modalità produzione HTTPS solo host. Se
   `accessCookieName` non corrisponde al cookie effettivamente impostato dal tuo trasporto,
   entrambi i middleware trattano ogni richiesta come priva di cookie — **aggirando silenziosamente
   sia il controllo CSRF che quello Origin**. Destruttura sempre
   `{ transport, csrf, accessCookieName }` dalla factory e inoltra lo
   stesso `accessCookieName` a entrambi i middleware:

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
   `accessCookieName?: string` (default `'omni_access'`) e
   `alwaysEnforce?: boolean`; applica fail-closed quando `Origin` manca nelle
   richieste browser autenticate tramite cookie.
2. **Dichiara `exempt` esplicitamente:** `exempt` ha come valore predefinito `[]` (nessun metodo è
   esente per impostazione predefinita). Elenca esplicitamente i metodi non autenticati che emettono cookie (come
   accesso, rinnovo e disconnessione) se devono accettare richieste
   prima che esista un cookie CSRF.

Una richiesta il cui oggetto `Request` è mancante riceve un insieme vuoto di header anziché
un bypass; il fallimento della verifica solleva `FORBIDDEN` e registra
`auth.csrf_violation` con l'origin e senza byte del token. Salta soltanto i trasporti bearer,
i metodi esplicitamente in `exempt` e le richieste che arrivano senza un cookie di accesso
corrispondente (chiamanti bearer o anonimi).

## Cosa presuppone ciascuna modalità dal client {#what-each-mode-assumes-of-the-client}

La modalità cookie implica che il browser custodisca credenziali che JavaScript non può leggere — nessun
token in `localStorage` da rubare e nessun token che l'app debba allegare manualmente.
In cambio, la richiesta necessita della protezione CSRF, perché ora il browser allega
le credenziali autonomamente.

La modalità bearer è il compromesso inverso: il client è responsabile della memorizzazione e
dell'invio dell'header, e non è richiesto alcun controllo CSRF perché nulla viene allegato
automaticamente.
