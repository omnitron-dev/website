---
sidebar_position: 8
id: "de/auth/token-issuance"
slug: "/de/docs/auth/token-issuance"
title: "Token-Ausstellung & Transporte"
description: "Wählen Sie, wie ein signiertes Token einen Netron-Client erreicht und wie der Server es bei nachfolgenden Anfragen verifiziert."
locale: "de"
canonicalId: "auth/token-issuance"
canonicalSha256: "a59c08b76f487a0a"
---

# Token-Ausstellung & Transporte {#token-issuance-transports}

Wohin die Tokens nach einer erfolgreichen Anmeldung gelangen, ist eine **Transport**-Entscheidung, keine Service-Entscheidung. Derselbe `signin`-Handler funktioniert unabhängig davon, ob Tokens im Response-Body übertragen werden, damit der Client sie speichert, oder in `HttpOnly`-Cookies, die der Client niemals zu Gesicht bekommt.

Der Service-Code legt fest, *was* ausgestellt wird; der konfigurierte `ITokenTransport` entscheidet, *wie* es den Client erreicht.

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

Für Anwendungs-Setups mit `@omnitron-dev/titan-auth` exportiert das Paket außerdem `createOmniCookieTransport` und `createOmniCompositeCookieBearer`, die jeweils `{ transport, csrf, accessCookieName }` zurückgeben (sie brechen mit einem Fail-Fast-Fehler ab, wenn in der Produktion `secure: false` konfiguriert ist, und wenden im reinen Host-HTTPS-Produktionsmodus automatisch das Präfix `__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — an). Verwenden Sie `issueCookie` und `clearCookie` für zusätzliche Cookies ohne Token-Bezug und `readRequestOrigin`, um den Origin der eingehenden Anfrage innerhalb von Handlern zu prüfen.

## Ausstellen {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Geben Sie die Tokens wie oben beschrieben auch im Cookie-Modus im Body zurück. **Der Cookie-Modus entfernt sie vor der Serialisierung aus dem Body**; der Bearer-Modus lässt den Body unverändert. Genau darin liegt der Sinn, den Handler nur einmal für beide Modi zu schreiben — ein Handler, der sie weglässt, kann nicht auf Bearer umgestellt werden, und einer, der `issueTokens` weglässt, kann nicht auf Cookies umgestellt werden.

`issueTokens` ist idempotent: Der letzte Aufruf innerhalb einer Anfrage gewinnt.

## Löschen {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Der Cookie-Modus sendet `Max-Age=0` für jedes registrierte Cookie. Der Bearer-Modus ist ein No-op — der Client leert seinen eigenen Speicher.

## Ein Cookie wieder auslesen {#reading-a-cookie-back}

`readRequestCookie(name)` liest aus dem **`Cookie`-Header der aktuellen Anfrage** und gibt `null` zurück, wenn der Header oder das betreffende Cookie nicht vorhanden ist. Dies ist der einzige unterstützte Weg für Service-Code, einen Wert zu sehen, den der Client nicht in den Body geschrieben hat:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Diese Fallback-Reihenfolge ist beabsichtigt. Ein expliziter Wert im Body hat Vorrang, sodass derselbe Handler einen Bearer-Client bedienen kann; das Cookie liefert den Wert für einen Client im Cookie-Modus, dessen Body nichts enthält.

## Wie der Kontext gefunden wird {#how-the-context-is-found}

Beide Hilfsfunktionen nutzen `AsyncLocalStorage`, um auf die Metadaten der aktuellen Anfrage zuzugreifen, sodass eine `@Public`-Methode **kein** Framework-Kontextargument entgegennehmen muss. Der HTTP-Transport öffnet diesen Rahmen um jeden Handler-Aufruf.

Außerhalb eines solchen Rahmens — etwa in einem Unit-Test, der die Hilfsfunktion direkt aufruft, oder in einer Middleware mit eigenem Kontext — übergeben Sie den Kontext explizit:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Der Aufruf einer der beiden Funktionen ohne umgebenden Rahmen und ohne expliziten Kontext **wirft einen Fehler** und nennt die beiden Auswege. Es wird nicht stillschweigend nichts unternommen, was bei einer Abmeldung bedeuten würde, dass eine Sitzung bestehen bleibt, obwohl der Benutzer sie für geschlossen hält.

## Die Transporte {#the-transports}

`Netron.tokenTransport` verwendet standardmäßig `BearerTokenTransport`.

| Transport   | `usesCookies` | `extract` liest         | `issue` schreibt                       |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | `Authorization`-Header  | nichts — der Body trägt die Tokens |
| `cookie`    | `true`        | den `Cookie`-Header     | `Set-Cookie` und entfernt die Tokens aus dem Body |
| `composite` | `true` (wenn ein Mitglied Cookies verwendet) | Cookie oder Bearer pro Anfrage | wählt **einen** Kanal pro Anfrage über `isBrowserRequest(req)`: Browser-Anfragen (`Origin` oder `Sec-Fetch-Site` vorhanden, oder `req === undefined`) erhalten nur Cookie `Set-Cookie` mit bereinigtem Body; Nicht-Browser-Clients (CLI, Mobile, Server-zu-Server) erhalten nur den Bearer-Body ohne Cookies |

`usesCookies` ist keine bloße Zierde: **Zwei Middlewares hängen davon ab** — `createCsrfMiddleware` (CSRF-Double-Submit-Prüfung) und `createOriginMiddleware` (Origin-Allowlist-Prüfung). Beide überspringen ihre Prüfung, wenn der Wert `false` ist, mit der Begründung, dass ein Bearer-Client nichts automatisch anhängt und daher von einer bösartigen Seite nicht zu einer Aktion verleitet werden kann. Ein Transport, der Cookies überträgt, ohne dies zu deklarieren, würde somit beide Schutzmechanismen stillschweigend abschalten.

`CompositeTokenTransport` dient dazu, **Browser über Cookies und Nicht-Browser-Clients (CLI, Mobile, Services) über Bearer am selben Endpunkt zu bedienen** — nicht zur Migration einer bestehenden Browser-Bearer-Seite (Browser-Anfragen nehmen immer den Cookie-Zweig und die Tokens werden aus dem Response-Body entfernt). Er meldet `usesCookies: true`, sobald irgendein Mitglied Cookies verwendet, sodass der CSRF- und Origin-Schutz aktiv bleibt.

## CSRF besteht aus zwei Teilen, und beide sind optional {#csrf-is-two-pieces-and-both-are-optional}

Der Cookie-Modus aktiviert den CSRF-Schutz nicht von selbst. Es müssen zwei Dinge konfiguriert werden, und beide sind standardmäßig nicht vorhanden:

1. ein `csrf`-Manager auf `CookieTokenTransport`, der dafür sorgt, dass `issue()` bei jeder Anmeldung und jedem Refresh ein CSRF-Cookie ausgibt (im Gegensatz zu den Auth-Cookies für Client-JS lesbar) und es bei der Abmeldung löscht;
2. `createCsrfMiddleware(...)`, installiert auf dem Server, was Double-Submit bei geschützten RPCs erzwingt.

| Transport `csrf` | Middleware | Ergebnis |
| --- | --- | --- |
| gesetzt | installiert | geschützt |
| gesetzt | nicht vorhanden | ein CSRF-Cookie, das niemand prüft |
| nicht vorhanden | installiert | **jede Cookie-authentifizierte Anfrage wird abgelehnt** — es wird nie ein Cookie zum Mitsenden ausgestellt, sodass die Verifizierung immer fehlschlägt |
| nicht vorhanden | nicht vorhanden | **kein CSRF-Schutz**, und nichts weist darauf hin |

Die dritte Zeile schlägt laut und sofort fehl, was der gute Fall ist. Die vierte Zeile erfordert Aufmerksamkeit: Ein Deployment im Cookie-Modus ohne beide Teile verhält sich vollkommen unauffällig, bis jemand eine bösartige Seite darauf richtet.

Die eigenen Entscheidungen der Middleware sind Fail-Closed, mit zwei Konfigurationsdetails, die Sie explizit verdrahten müssen:

1. **`accessCookieName` in der Produktion abgleichen (sowohl für CSRF- als auch für Origin-Middleware):**
   Sowohl `createCsrfMiddleware` als auch `createOriginMiddleware` setzen
   `accessCookieName` standardmäßig auf `'omni_access'`, während
   `createOmniCookieTransport()` und `createOmniCompositeCookieBearer()` das
   Cookie im reinen Host-HTTPS-Produktionsmodus mit `'__Host-omni_access'`
   präfixieren. Wenn `accessCookieName` nicht mit dem Cookie übereinstimmt,
   das Ihr Transport tatsächlich setzt, behandeln beide Middlewares jede
   Anfrage als Cookie-los — **und umgehen damit stillschweigend sowohl die
   CSRF- als auch die Origin-Durchsetzung**. Destrukturieren Sie immer
   `{ transport, csrf, accessCookieName }` aus der Factory und leiten Sie
   denselben `accessCookieName` an beide Middlewares weiter:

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

   `createOriginMiddleware` akzeptiert `OriginMiddlewareOptions`:
   `allowedOrigins: true | string[]`, `exempt?: string[]`,
   `accessCookieName?: string` (Standard `'omni_access'`) und
   `alwaysEnforce?: boolean`; bei Cookie-authentifizierten Browser-Anfragen
   ohne `Origin` schlägt sie im Fail-Closed-Verfahren fehl.
2. **`exempt` explizit deklarieren:** `exempt` ist standardmäßig `[]`
   (standardmäßig ist keine Methode ausgenommen). Listen Sie nicht
   authentifizierte Methoden, die Cookies ausstellen (wie Anmeldung, Refresh
   und Abmeldung), explizit auf, falls sie Anfragen akzeptieren müssen, bevor
   ein CSRF-Cookie existiert.

Bei der Standardeinstellung `alwaysEnforce: false` erhält eine Anfrage ohne `Request`-Objekt einen leeren Header-Satz (und somit kein passendes Access-Cookie), sodass sie zusammen mit Bearer- und anonymen Aufrufern den Bypass-Pfad ohne Cookies nimmt; setzen Sie `alwaysEnforce: true`, damit ein fehlendes `Request`-Objekt im Fail-Closed-Verfahren mit `FORBIDDEN` fehlschlägt und `auth.csrf_violation` (mit dem Origin und ohne Token-Bytes) protokolliert. Wenn ein Access-Cookie vorhanden ist (oder `alwaysEnforce: true`), wirft ein Verifizierungsfehler `FORBIDDEN` und überspringt nur Bearer-Transporte sowie explizit in `exempt` aufgeführte Methoden.

## Was jeder Modus vom Client erwartet {#what-each-mode-assumes-of-the-client}

Der Cookie-Modus bedeutet, dass der Browser Zugangsdaten speichert, die JavaScript nicht lesen kann — kein Token im `localStorage`, das gestohlen werden könnte, und kein Token, das die App manuell anhängen müsste. Im Gegenzug benötigt die Anfrage einen CSRF-Schutz, da der Browser die Zugangsdaten nun selbstständig anhängt.

Der Bearer-Modus ist der umgekehrte Kompromiss: Der Client ist für die Speicherung und das Senden des Headers verantwortlich, und es ist keine CSRF-Prüfung erforderlich, da nichts automatisch angehängt wird.
