---
sidebar_position: 8
id: "it/auth/token-issuance"
slug: "/it/docs/auth/token-issuance"
title: "Emissione dei token e trasporti"
description: "Scegli come un token firmato raggiunge un client Netron e come il server lo verifica sulle richieste successive."
locale: "it"
canonicalId: "auth/token-issuance"
canonicalSha256: "1402fbfac8db168c"
---

# Emissione dei token e trasporti {#token-issuance-transports}

La destinazione dei token dopo un'autenticazione riuscita è una decisione di **trasporto**, non
di servizio. Lo stesso handler `signin` funziona sia che i token viaggino nel
corpo della risposta affinché il client li memorizzi, sia in cookie `HttpOnly` che il client
non vede mai.

Il codice di servizio stabilisce *cosa* emettere; il `ITokenTransport` configurato decide
*come* farlo arrivare al client.

```typescript
import { issueTokens, clearTokens, readRequestCookie } from '@omnitron-dev/titan/netron/auth';
```

## Emissione {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Restituisci i token nel corpo come indicato sopra, anche in modalità cookie. **La modalità
cookie li rimuove dal corpo prima della serializzazione**; la modalità bearer lascia il
corpo intatto. Scrivere l'handler una sola volta per entrambe le modalità è proprio l'obiettivo — un handler
che li omette non può passare a bearer, e uno che omette `issueTokens`
non può passare ai cookie.

`issueTokens` è idempotente: vince l'ultima chiamata effettuata all'interno di una richiesta.

## Rimozione {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

La modalità cookie emette `Max-Age=0` per ogni cookie registrato. La modalità bearer è un'operazione
nulla — il client svuota autonomamente il proprio archivio.

## Lettura di un cookie dalla richiesta {#reading-a-cookie-back}

`readRequestCookie(name)` legge dall'**header `Cookie` della richiesta corrente**
e restituisce `null` quando l'header, o quello specifico cookie, è assente. È l'unico
modo supportato per consentire al codice di servizio di leggere un valore che il client non ha mai inserito nel corpo:

```typescript
const refresh = request.refreshToken ?? readRequestCookie('omni_refresh');
```

Questo ordine di fallback è intenzionale. Un valore esplicito nel corpo ha la precedenza affinché lo stesso
handler possa servire un client bearer; il cookie risponde per un client in modalità cookie
il cui corpo non trasporta nulla.

## Come viene individuato il contesto {#how-the-context-is-found}

Entrambi gli helper utilizzano `AsyncLocalStorage` per accedere ai metadati della richiesta corrente,
quindi un metodo `@Public` **non** deve accettare un argomento di contesto del framework.
Il trasporto HTTP apre quel contesto attorno a ogni invocazione dell'handler.

Al di fuori di tale contesto — ad esempio uno unit test che richiama direttamente l'helper, o un middleware
che mantiene il proprio contesto — passa il contesto esplicitamente:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Chiamare uno dei due helper senza un contesto implicito né un contesto esplicito **solleva un'eccezione**, indicando
le due soluzioni possibili. Non resta silenziosamente inattivo, il che per un sign-out
significherebbe lasciare aperta una sessione che l'utente crede chiusa.

## I trasporti {#the-transports}

`Netron.tokenTransport` usa per impostazione predefinita `BearerTokenTransport`.

| Trasporto   | `usesCookies` | `extract` legge         | `issue` scrive                                    |
| ----------- | ------------- | ----------------------- | ------------------------------------------------- |
| `bearer`    | `false`       | header `Authorization`  | nulla — i token sono trasportati dal corpo        |
| `cookie`    | `true`        | l'header `Cookie`       | `Set-Cookie`, e rimuove i token dal corpo         |
| `composite` | se almeno uno | entrambi, in ordine     | delega                                            |

`usesCookies` non è decorativo: **due middleware dipendono da questo flag** — il controllo CSRF
double-submit e il controllo dell'origine. Entrambi vengono saltati quando è falso, partendo
dal presupposto che un client bearer non allega nulla automaticamente e quindi non può essere
indotto ad agire da una pagina ostile. Un trasporto che trasporta cookie senza
dichiararlo disattiverebbe quindi silenziosamente entrambe le protezioni.

`composite` esiste per gestire una migrazione: accettare entrambi durante il passaggio dei client, poi eliminarne
uno. Restituisce `usesCookies` impostato a true se almeno un membro lo è, così il controllo CSRF resta
attivo per l'intera finestra di transizione anziché solo per la metà che lo richiede.

## Il CSRF è composto da due parti, entrambe opzionali {#csrf-is-two-pieces-and-both-are-optional}

La modalità cookie non attiva da sola la protezione CSRF. Vanno configurati
due elementi, ed entrambi sono assenti per impostazione predefinita:

1. un gestore `csrf` su `CookieTokenTransport`, che fa sì che `issue()` emetta un
   cookie CSRF (leggibile dal JS lato client, a differenza dei cookie di autenticazione) a ogni
   sign-in e refresh, e lo rimuova al sign-out;
2. `createCsrfMiddleware(...)` installato sul server, che applica la verifica
   double-submit sulle RPC protette.

| `csrf` del trasporto | middleware | risultato |
| --- | --- | --- |
| impostato | installato | protetto |
| impostato | assente | un cookie CSRF che nessuno verifica |
| assente | installato | **ogni richiesta autenticata via cookie viene rifiutata** — non viene mai emesso alcun cookie da inviare, quindi la verifica fallisce sempre |
| assente | assente | **nessuna protezione CSRF**, e nulla lo segnala |

La terza riga fallisce subito e in modo evidente, che è il caso favorevole. La quarta
è quella a cui prestare attenzione: un deployment in modalità cookie privo di entrambi i componenti si comporta
in modo impeccabile finché qualcuno non vi punta contro una pagina ostile.

Tutte le decisioni del middleware seguono un approccio fail-closed. Una richiesta priva dell'oggetto `Request`
riceve un set di header vuoto anziché un bypass; il fallimento della verifica
solleva `FORBIDDEN` e registra `auth.csrf_violation` con l'origine ma
senza alcun byte del token. Viene saltato solo dove il CSRF non può applicarsi: trasporti bearer,
la lista di esenzione (sign-in, refresh, sign-out — le chiamate che non possiedono ancora un cookie)
e le richieste che arrivano senza alcun cookie di accesso, che sono bearer o
anonime.

## Cosa presuppone ciascuna modalità lato client {#what-each-mode-assumes-of-the-client}

La modalità cookie implica che il browser conservi credenziali non leggibili da JavaScript — nessun
token in `localStorage` da poter sottrarre e nessun token che l'app debba allegare manualmente.
In cambio la richiesta necessita della protezione CSRF, perché ora è il browser ad allegare autonomamente le credenziali.

La modalità bearer rappresenta il compromesso opposto: il client è responsabile della memorizzazione e
dell'invio dell'header, e non è richiesto alcun controllo CSRF perché nulla viene allegato
automaticamente.
