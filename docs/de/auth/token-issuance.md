---
sidebar_position: 8
id: "de/auth/token-issuance"
slug: "/de/docs/auth/token-issuance"
title: "Token-Ausgabe & Transporte"
description: "Wählen Sie aus, wie ein signiertes Token einen Netron-Client erreicht und wie der Server es bei nachfolgenden Anfragen verifiziert."
locale: "de"
canonicalId: "auth/token-issuance"
canonicalSha256: "e2772e10970507c0"
---

# Token-Ausgabe & Transporte {#token-issuance-transports}

Wohin die Token nach einer erfolgreichen Anmeldung gelangen, ist eine
**Transport**-Entscheidung und keine Service-Entscheidung. Derselbe
`signin`-Handler funktioniert unabhängig davon, ob die Token im Response-Body
übertragen werden, damit der Client sie speichert, oder in `HttpOnly`-Cookies,
die der Client niemals sieht.

Der Service-Code legt fest, *was* ausgegeben wird; der konfigurierte
`ITokenTransport` entscheidet, *wie* es den Client erreicht.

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

Für Anwendungs-Setups mit `@omnitron-dev/titan-auth` exportiert das Paket
außerdem `createOmniCookieTransport` und `createOmniCompositeCookieBearer`, die
jeweils `{ transport, csrf, accessCookieName }` zurückgeben (mit Fail-Fast,
falls in der Produktion `secure: false` konfiguriert ist, und automatischer
Anwendung des Präfixes `__Host-` — `__Host-omni_access` /
`__Host-omni_refresh` — im Host-Only-HTTPS-Produktionsmodus). Verwenden Sie
`issueCookie` und `clearCookie` für zusätzliche Nicht-Token-Cookies sowie
`readRequestOrigin`, um den Origin der eingehenden Anfrage innerhalb von
Handlern zu prüfen.

## Ausgabe {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Geben Sie die Token wie oben gezeigt im Body zurück, auch im Cookie-Modus.
**Der Cookie-Modus entfernt sie vor der Serialisierung aus dem Body**; der
Bearer-Modus lässt den Body unverändert. Den Handler einmal für beide Modi zu
schreiben, ist der Sinn der Sache — ein Handler, der sie weglässt, lässt sich
nicht auf Bearer umstellen, und einer, der `issueTokens` weglässt, nicht auf
Cookies.

`issueTokens` ist idempotent: Der letzte Aufruf innerhalb einer Anfrage
gewinnt.

## Löschen {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Der Cookie-Modus gibt `Max-Age=0` für jedes registrierte Cookie aus. Der
Bearer-Modus ist ein No-op — der Client leert seinen eigenen Speicher.

## Ein Cookie wieder auslesen {#reading-a-cookie-back}

`readRequestCookie(name)` liest aus dem **`Cookie`-Header der aktuellen
Anfrage** und gibt `null` zurück, wenn der Header oder das betreffende Cookie
fehlt. Es ist der einzige unterstützte Weg für Service-Code, einen Wert
auszulesen, den der Client nie in den Body geschrieben hat:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Diese Fallback-Reihenfolge ist beabsichtigt. Ein expliziter Body-Wert hat
Vorrang, sodass derselbe Handler einen Bearer-Client bedient; das Cookie
liefert den Wert für einen Cookie-Modus-Client, dessen Body leer ist.

## Wie der Kontext gefunden wird {#how-the-context-is-found}

Beide Hilfsfunktionen nutzen `AsyncLocalStorage`, um auf die Metadaten der
aktuellen Anfrage zuzugreifen, sodass eine `@Public`-Methode **kein**
Framework-Kontextargument entgegennehmen muss. Der HTTP-Transport öffnet diesen
Frame um jeden Handler-Aufruf.

Außerhalb eines solchen Frames — etwa in einem Unit-Test, der die
Hilfsfunktion direkt aufruft, oder in einer Middleware mit eigenem Kontext —
übergeben Sie den Kontext explizit:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Der Aufruf einer der beiden Funktionen ohne umgebenden Frame und ohne
expliziten Kontext **wirft einen Fehler**, der beide Auswege nennt. Es wird
nicht stillschweigend nichts unternommen, was bei einer Abmeldung bedeuten
würde, dass eine Sitzung bestehen bleibt, die der Benutzer für geschlossen hält.

## Die Transporte {#the-transports}

`Netron.tokenTransport` verwendet standardmäßig `BearerTokenTransport`.

| Transport   | `usesCookies` | `extract` liest         | `issue` schreibt                     |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | `Authorization`-Header  | nichts — der Body überträgt die Token |
| `cookie`    | `true`        | den `Cookie`-Header     | `Set-Cookie` und entfernt die Token aus dem Body |
| `composite` | `true` (wenn mindestens ein Mitglied Cookies verwendet) | Cookie oder Bearer pro Anfrage | wählt **einen** Kanal pro Anfrage über `isBrowserRequest(req)`: Browser-Anfragen (`Origin` oder `Sec-Fetch-Site` vorhanden oder `req === undefined`) erhalten ausschließlich Cookie `Set-Cookie` mit bereinigtem Body; Nicht-Browser-Clients (CLI, Mobile, Server-zu-Server) erhalten ausschließlich den Bearer-Body ohne Cookies |

`usesCookies` ist keine Dekoration: **Zwei Middlewares hängen davon ab** —
`createCsrfMiddleware` (CSRF-Double-Submit-Prüfung) und
`createOriginMiddleware` (Origin-Allowlist-Prüfung). Beide überspringen die
Prüfung, wenn der Wert `false` ist, mit der Begründung, dass ein Bearer-Client
nichts automatisch anhängt und daher nicht durch eine bösartige Seite zu
Aktionen verleitet werden kann. Ein Transport, der Cookies überträgt, ohne dies
zu deklarieren, würde daher beide Schutzmechanismen stillschweigend
deaktivieren.

`CompositeTokenTransport` dient dazu, **Browser über Cookies und
Nicht-Browser-Clients (CLI, Mobile, Services) über Bearer auf demselben Endpunkt
zu bedienen** — nicht zur Migration einer bestehenden Browser-Bearer-Seite
(Browser-Anfragen nehmen immer den Cookie-Zweig und bekommen die Token aus dem
Response-Body entfernt). Er meldet `usesCookies: true`, sobald ein Mitglied
Cookies verwendet, sodass CSRF- und Origin-Schutz aktiv bleiben.

## CSRF besteht aus zwei Teilen, und beide sind optional {#csrf-is-two-pieces-and-both-are-optional}

Der Cookie-Modus aktiviert den CSRF-Schutz nicht von selbst. Zwei Dinge müssen
konfiguriert werden, und beide sind standardmäßig nicht vorhanden:

1. ein `csrf`-Manager auf `CookieTokenTransport`, der dafür sorgt, dass
   `issue()` bei jeder Anmeldung und Aktualisierung ein CSRF-Cookie ausgibt
   (im Gegensatz zu den Auth-Cookies für Client-JS lesbar) und es bei der
   Abmeldung löscht;
2. `createCsrfMiddleware(...)`, installiert auf dem Server, was das
   Double-Submit-Verfahren bei geschützten RPCs erzwingt.

| Transport `csrf` | Middleware | Ergebnis |
| --- | --- | --- |
| gesetzt | installiert | geschützt |
| gesetzt | nicht vorhanden | ein CSRF-Cookie, das niemand prüft |
| nicht vorhanden | installiert | **jede per Cookie authentifizierte Anfrage wird abgelehnt** — es wird nie ein Cookie zum Mitsenden ausgegeben, sodass die Verifizierung immer fehlschlägt |
| nicht vorhanden | nicht vorhanden | **kein CSRF-Schutz**, und nichts weist darauf hin |

Die dritte Zeile schlägt laut und sofort fehl, was der gute Fall ist. Die vierte
ist der kritische Fall: Ein Deployment im Cookie-Modus ohne beide Teile verhält
sich völlig unauffällig, bis jemand eine bösartige Seite darauf richtet.

Die eigenen Entscheidungen der Middleware sind Fail-Closed, wobei zwei
Konfigurationsdetails explizit verdrahtet werden müssen:

1. **`accessCookieName` in der Produktion abgleichen (sowohl für CSRF- als auch für Origin-Middleware):**
   Sowohl `createCsrfMiddleware` als auch `createOriginMiddleware` setzen
   `accessCookieName` standardmäßig auf `'omni_access'`, während
   `createOmniCookieTransport()` und `createOmniCompositeCookieBearer()` im
   HTTPS-Host-Only-Produktionsmodus das Präfix `'__Host-omni_access'` verwenden.
   Wenn `accessCookieName` nicht mit dem Cookie übereinstimmt, das Ihr
   Transport tatsächlich setzt, behandeln beide Middlewares jede Anfrage als
   cookie-los — **und umgehen damit stillschweigend sowohl die CSRF- als auch
   die Origin-Prüfung**. Destrukturieren Sie immer
   `{ transport, csrf, accessCookieName }` aus der Factory und übergeben Sie
   denselben `accessCookieName` an beide Middlewares:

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
   `accessCookieName?: string` (Standard `'omni_access'`) sowie
   `alwaysEnforce?: boolean`; es reagiert Fail-Closed, wenn `Origin` bei per
   Cookie authentifizierten Browser-Anfragen fehlt.
2. **`exempt` explizit deklarieren:** `exempt` ist standardmäßig `[]`
   (standardmäßig sind keine Methoden ausgenommen). Führen Sie nicht
   authentifizierte, Cookie-ausgebende Methoden (wie Anmeldung, Aktualisierung
   und Abmeldung) explizit auf, wenn diese Anfragen annehmen müssen, bevor ein
   CSRF-Cookie existiert.

Eine Anfrage, deren `Request`-Objekt fehlt, erhält ein leeres Header-Set statt
einer Umgehung; ein Fehlschlag der Verifizierung wirft `FORBIDDEN` und
protokolliert `auth.csrf_violation` mit dem Origin und ohne Token-Bytes.
Übersprungen werden nur Bearer-Transporte, explizit als `exempt` markierte
Methoden sowie Anfragen, die ohne passendes Access-Cookie eintreffen (Bearer-
oder anonyme Aufrufer).

## Was jeder Modus vom Client voraussetzt {#what-each-mode-assumes-of-the-client}

Der Cookie-Modus bedeutet, dass der Browser Zugangsdaten hält, die JavaScript
nicht lesen kann — kein Token im `localStorage`, das gestohlen werden könnte,
und kein Token, das die App manuell anhängen müsste. Im Gegenzug benötigt die
Anfrage CSRF-Schutz, da der Browser die Zugangsdaten nun selbstständig anhängt.

Der Bearer-Modus ist der umgekehrte Kompromiss: Der Client ist für die
Speicherung und das Senden des Headers verantwortlich, und es ist keine
CSRF-Prüfung erforderlich, da nichts automatisch angehängt wird.
