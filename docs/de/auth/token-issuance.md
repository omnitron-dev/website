---
sidebar_position: 8
id: "de/auth/token-issuance"
slug: "/de/docs/auth/token-issuance"
title: "Token-Ausstellung & Transporte"
description: "Legen Sie fest, wie ein signiertes Token einen Netron-Client erreicht und wie der Server es bei nachfolgenden Anfragen verifiziert."
locale: "de"
canonicalId: "auth/token-issuance"
canonicalSha256: "0ee3ed5b01221e26"
---

# Token-Ausstellung & Transporte {#token-issuance-transports}

Wohin die Tokens nach einer erfolgreichen Anmeldung gelangen, ist eine **Transport**-Entscheidung und keine des Services. Derselbe `signin`-Handler funktioniert unabhängig davon, ob Tokens im Response-Body übertragen werden, damit der Client sie speichert, oder in `HttpOnly`-Cookies, die der Client niemals sieht.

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

Für Anwendungs-Setups, die `@omnitron-dev/titan-auth` verwenden, exportiert das Paket außerdem `createOmniCookieTransport` und `createOmniCompositeCookieBearer` (die sofort fehlschlagen, wenn in der Produktion `secure: false` konfiguriert ist, und im reinen Host-HTTPS-Produktionsmodus automatisch das Präfix `__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — anwenden). Verwenden Sie `issueCookie` und `clearCookie` für ergänzende Nicht-Token-Cookies sowie `readRequestOrigin`, um den eingehenden Request-Origin innerhalb von Handlern zu prüfen.

## Ausstellung {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Geben Sie die Tokens wie oben beschrieben im Body zurück, auch im Cookie-Modus. **Der Cookie-Modus entfernt sie vor der Serialisierung aus dem Body**; der Bearer-Modus lässt den Body unangetastet. Der Sinn liegt darin, den Handler einmal für beide Modi zu schreiben — ein Handler, der sie weglässt, kann nicht auf Bearer umgestellt werden, und einer, der `issueTokens` weglässt, kann nicht auf Cookies umgestellt werden.

`issueTokens` ist idempotent: Der letzte Aufruf innerhalb einer Anfrage gewinnt.

## Löschen {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Der Cookie-Modus gibt `Max-Age=0` für jedes registrierte Cookie aus. Der Bearer-Modus ist ein No-op — der Client leert seinen eigenen Speicher selbst.

## Ein Cookie wieder auslesen {#reading-a-cookie-back}

`readRequestCookie(name)` liest aus dem **`Cookie`-Header der aktuellen Anfrage** und gibt `null` zurück, wenn der Header oder dieses Cookie nicht vorhanden ist. Es ist die einzige unterstützte Möglichkeit für Service-Code, einen Wert auszulesen, den der Client nie in den Body geschrieben hat:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Diese Fallback-Reihenfolge ist bewusst gewählt. Ein expliziter Wert im Body hat Vorrang, sodass derselbe Handler einen Bearer-Client bedienen kann; das Cookie liefert den Wert für einen Client im Cookie-Modus, dessen Body nichts enthält.

## Wie der Kontext gefunden wird {#how-the-context-is-found}

Beide Helfer verwenden `AsyncLocalStorage`, um auf die Metadaten der aktuellen Anfrage zuzugreifen, sodass eine `@Public`-Methode **kein** Framework-Kontextargument entgegennehmen muss. Der HTTP-Transport öffnet diesen Rahmen um jeden Handler-Aufruf.

Außerhalb eines solchen Rahmens — etwa in einem Unit-Test, der den Helfer direkt aufruft, oder in einer Middleware, die ihren eigenen Kontext hält — übergeben Sie den Kontext explizit:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Der Aufruf einer der beiden Funktionen ohne umgebenden Rahmen und ohne expliziten Kontext **wirft einen Fehler** und nennt die beiden Auswege. Es wird nicht stillschweigend nichts unternommen, was bei einer Abmeldung bedeuten würde, dass eine Sitzung bestehen bleibt, obwohl der Benutzer sie für beendet hält.

## Die Transporte {#the-transports}

`Netron.tokenTransport` verwendet standardmäßig `BearerTokenTransport`.

| Transport   | `usesCookies` | `extract` liest         | `issue` schreibt                       |
| ----------- | ------------- | ----------------------- | -------------------------------------- |
| `bearer`    | `false`       | `Authorization`-Header  | nichts — der Body enthält die Tokens   |
| `cookie`    | `true`        | den `Cookie`-Header     | `Set-Cookie` und entfernt die Tokens aus dem Body |
| `composite` | `true` (wenn ein Mitglied Cookies verwendet) | Cookie oder Bearer pro Anfrage | wählt **einen** Kanal pro Anfrage über `isBrowserRequest(req)`: Browser-Anfragen (`Origin` oder `Sec-Fetch-Site` vorhanden oder `req === undefined`) erhalten nur `Set-Cookie` mit bereinigtem Body; Nicht-Browser-Clients (CLI, Mobile, Server-to-Server) erhalten nur den Bearer-Body ohne Cookies |

`usesCookies` ist keine reine Dekoration: **Zwei Middlewares hängen davon ab** — `createCsrfMiddleware` (CSRF-Double-Submit-Prüfung) und `createOriginMiddleware` (Origin-Allowlist-Prüfung). Beide überspringen die Prüfung, wenn der Wert `false` ist, mit der Begründung, dass ein Bearer-Client nichts automatisch anhängt und daher nicht von einer feindlichen Seite zu einer Aktion verleitet werden kann. Ein Transport, der Cookies überträgt, ohne dies zu deklarieren, würde daher beide Schutzmechanismen stillschweigend deaktivieren.

`CompositeTokenTransport` ist dafür gedacht, **Browser über Cookies und Nicht-Browser-Clients (CLI, Mobile, Services) über Bearer am selben Endpunkt zu bedienen** — nicht für die Migration einer bestehenden Browser-Bearer-Seite (Browser-Anfragen nehmen immer den Cookie-Zweig, und die Tokens werden aus dem Response-Body entfernt). Es meldet `usesCookies: true`, sobald ein Mitglied Cookies verwendet, sodass der CSRF- und Origin-Schutz aktiv bleibt.

## CSRF besteht aus zwei Teilen, und beide sind optional {#csrf-is-two-pieces-and-both-are-optional}

Der Cookie-Modus aktiviert den CSRF-Schutz nicht von selbst. Zwei Dinge müssen konfiguriert werden, und beide sind standardmäßig nicht vorhanden:

1. ein `csrf`-Manager auf `CookieTokenTransport`, der dafür sorgt, dass `issue()` bei jeder Anmeldung und Aktualisierung ein CSRF-Cookie ausgibt (im Gegensatz zu den Auth-Cookies für Client-JS lesbar) und es bei der Abmeldung löscht;
2. `createCsrfMiddleware(...)`, das auf dem Server installiert ist und Double-Submit bei geschützten RPCs erzwingt.

| Transport-`csrf` | Middleware | Ergebnis |
| --- | --- | --- |
| gesetzt | installiert | geschützt |
| gesetzt | nicht vorhanden | ein CSRF-Cookie, das niemand prüft |
| nicht vorhanden | installiert | **jede Cookie-authentifizierte Anfrage wird abgelehnt** — es wird nie ein Cookie zum Mitsenden ausgestellt, sodass die Verifizierung immer fehlschlägt |
| nicht vorhanden | nicht vorhanden | **kein CSRF-Schutz**, und nichts weist darauf hin |

Die dritte Zeile schlägt laut und sofort fehl, was der gute Fall ist. Die vierte Zeile ist die gefährliche: Ein Deployment im Cookie-Modus ohne beide Teile verhält sich vollkommen unauffällig, bis jemand eine feindliche Seite darauf richtet.

Die eigenen Entscheidungen der Middleware sind fail-closed, mit zwei Konfigurationsdetails, die Sie explizit verdrahten müssen:

1. **`accessCookieName` in der Produktion abgleichen:** `createCsrfMiddleware` setzt `accessCookieName` standardmäßig auf `'omni_access'`, während `createOmniCookieTransport()` dem Cookie im reinen Host-HTTPS-Produktionsmodus das Präfix `'__Host-omni_access'` voranstellt. Wenn `accessCookieName` nicht mit dem Cookie übereinstimmt, das Ihr Transport tatsächlich setzt, wird `hasAccessCookie` zu `false` ausgewertet und die Middleware behandelt jede Anfrage als Cookie-los — **wodurch CSRF bei jeder Anfrage stillschweigend umgangen wird**. Übergeben Sie daher immer den exakten Access-Cookie-Namen des Transports an `createCsrfMiddleware({ accessCookieName, ... })`.
2. **`exempt` explizit deklarieren:** `exempt` ist standardmäßig `[]` (standardmäßig sind keine Methoden ausgenommen). Führen Sie nicht authentifizierte Methoden, die Cookies ausstellen (wie Anmeldung, Aktualisierung und Abmeldung), explizit auf, wenn sie Anfragen annehmen müssen, bevor ein CSRF-Cookie existiert.

Eine Anfrage, deren `Request`-Objekt fehlt, erhält ein leeres Header-Set statt einer Umgehung; eine fehlgeschlagene Verifizierung wirft `FORBIDDEN` und protokolliert `auth.csrf_violation` mit dem Origin und ohne Token-Bytes. Übersprungen werden nur Bearer-Transporte, explizit über `exempt` ausgenommene Methoden sowie Anfragen, die ohne passendes Access-Cookie eintreffen (Bearer- oder anonyme Aufrufer).

## Was jeder Modus vom Client voraussetzt {#what-each-mode-assumes-of-the-client}

Der Cookie-Modus bedeutet, dass der Browser Zugangsdaten hält, die JavaScript nicht lesen kann — kein Token im `localStorage`, das gestohlen werden könnte, und kein Token, das die App von Hand anhängen müsste. Im Gegenzug benötigt die Anfrage einen CSRF-Schutz, da der Browser die Zugangsdaten nun selbstständig mitsendet.

Der Bearer-Modus ist der umgekehrte Kompromiss: Der Client ist für die Speicherung und das Senden des Headers verantwortlich, und es ist keine CSRF-Prüfung erforderlich, da nichts automatisch angehängt wird.
