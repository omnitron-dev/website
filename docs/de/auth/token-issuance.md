---
sidebar_position: 8
id: "de/auth/token-issuance"
slug: "/de/docs/auth/token-issuance"
title: "Token-Ausstellung & Transporte"
description: "Wählen Sie aus, wie ein signiertes Token einen Netron-Client erreicht und wie der Server es bei nachfolgenden Anfragen verifiziert."
locale: "de"
canonicalId: "auth/token-issuance"
canonicalSha256: "1402fbfac8db168c"
---

# Token-Ausstellung & Transporte {#token-issuance-transports}

Wohin die Tokens nach einer erfolgreichen Anmeldung gelangen, ist eine
**Transport**-Entscheidung, keine Service-Entscheidung. Derselbe `signin`-Handler
funktioniert unabhängig davon, ob Tokens im Response-Body zur Speicherung durch
den Client übertragen werden oder in `HttpOnly`-Cookies, die der Client niemals
zu sehen bekommt.

Der Service-Code legt fest, *was* ausgestellt wird; der konfigurierte
`ITokenTransport` entscheidet, *wie* es den Client erreicht.

```typescript
import { issueTokens, clearTokens, readRequestCookie } from '@omnitron-dev/titan/netron/auth';
```

## Ausstellung {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Geben Sie die Tokens wie oben beschrieben im Body zurück, selbst im
Cookie-Modus. **Der Cookie-Modus entfernt sie vor der Serialisierung aus dem
Body**; der Bearer-Modus lässt den Body unverändert. Den Handler einmal für
beide Modi zu schreiben, ist genau der Zweck – ein Handler, der sie weglässt,
kann nicht auf Bearer umgestellt werden, und einer, der `issueTokens` weglässt,
kann nicht auf Cookies umgestellt werden.

`issueTokens` ist idempotent: Der letzte Aufruf innerhalb einer Anfrage gewinnt.

## Löschen {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Der Cookie-Modus sendet `Max-Age=0` für jedes registrierte Cookie. Der
Bearer-Modus ist ein No-Op – der Client löscht seinen eigenen Speicher selbst.

## Ein Cookie wieder auslesen {#reading-a-cookie-back}

`readRequestCookie(name)` liest aus dem **`Cookie`-Header der aktuellen Anfrage**
und gibt `null` zurück, wenn der Header oder das entsprechende Cookie fehlt. Es
ist die einzige unterstützte Möglichkeit für Service-Code, einen Wert zu sehen,
den der Client nicht in den Body geschrieben hat:

```typescript
const refresh = request.refreshToken ?? readRequestCookie('omni_refresh');
```

Diese Fallback-Reihenfolge ist beabsichtigt. Ein expliziter Body-Wert gewinnt,
sodass derselbe Handler einen Bearer-Client bedient; das Cookie antwortet für
einen Client im Cookie-Modus, dessen Body nichts enthält.

## Wie der Kontext gefunden wird {#how-the-context-is-found}

Beide Hilfsfunktionen verwenden `AsyncLocalStorage`, um auf die Metadaten der
aktuellen Anfrage zuzugreifen, sodass eine `@Public`-Methode **kein**
Framework-Kontextargument entgegennehmen muss. Der HTTP-Transport öffnet diesen
Kontext-Frame um jeden Handler-Aufruf herum.

Außerhalb eines solchen Frames – etwa in einem Unit-Test, der die Hilfsfunktion
direkt aufruft, oder in einer Middleware, die ihren eigenen Kontext hält –
übergeben Sie den Kontext explizit:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Der Aufruf einer der beiden Funktionen ohne umgebenden Frame und ohne
expliziten Kontext **wirft einen Fehler**, der beide Auswege nennt. Sie tun
nicht stillschweigend nichts, was bei einer Abmeldung bedeuten würde, dass eine
Sitzung bestehen bleibt, die der Benutzer für geschlossen hält.

## Die Transporte {#the-transports}

`Netron.tokenTransport` verwendet standardmäßig `BearerTokenTransport`.

| Transport   | `usesCookies` | `extract` liest        | `issue` schreibt                       |
| ----------- | ------------- | ---------------------- | -------------------------------------- |
| `bearer`    | `false`       | `Authorization`-Header | nichts – der Body enthält die Tokens   |
| `cookie`    | `true`        | den `Cookie`-Header    | `Set-Cookie` und bereinigt den Body    |
| `composite` | falls einer davon `true` ist | beide, der Reihe nach | delegiert                |

`usesCookies` ist keine reine Dekoration: **Zwei Middlewares hängen davon ab**
– die CSRF-Double-Submit-Prüfung und die Origin-Prüfung. Beide werden
übersprungen, wenn der Wert `false` ist, mit der Begründung, dass ein
Bearer-Client nichts automatisch anhängt und daher von einer feindseligen Seite
nicht zum Handeln verleitet werden kann. Ein Transport, der Cookies überträgt,
ohne dies zu deklarieren, würde daher beide Schutzmechanismen stillschweigend
abschalten.

`composite` existiert für eine Migration: Akzeptieren Sie während des Wechsels
der Clients beide Varianten und entfernen Sie anschließend eine davon. Er
meldet `usesCookies` als `true`, sobald mindestens ein Mitglied dies tut, sodass
die CSRF-Prüfung für das gesamte Migrationsfenster aktiv bleibt und nicht nur
für die Hälfte, die sie benötigt.

## CSRF besteht aus zwei Teilen, und beide sind optional {#csrf-is-two-pieces-and-both-are-optional}

Der Cookie-Modus aktiviert den CSRF-Schutz nicht von selbst. Zwei Dinge müssen
konfiguriert werden, und beide fehlen standardmäßig:

1. ein `csrf`-Manager auf `CookieTokenTransport`, der dafür sorgt, dass `issue()`
   bei jeder Anmeldung und Aktualisierung ein CSRF-Cookie (anders als die
   Auth-Cookies für Client-JS lesbar) ausgibt und es bei der Abmeldung löscht;
2. `createCsrfMiddleware(...)`, installiert auf dem Server, welche die
   Double-Submit-Prüfung bei geschützten RPCs erzwingt.

| Transport `csrf` | Middleware | Ergebnis |
| --- | --- | --- |
| gesetzt | installiert | geschützt |
| gesetzt | nicht vorhanden | ein CSRF-Cookie, das niemand prüft |
| nicht vorhanden | installiert | **jede Cookie-authentifizierte Anfrage wird abgelehnt** – es wird nie ein Cookie zur Übermittlung ausgestellt, sodass die Verifizierung immer fehlschlägt |
| nicht vorhanden | nicht vorhanden | **kein CSRF-Schutz**, und nichts weist darauf hin |

Die dritte Zeile schlägt laut und sofort fehl, was der günstige Fall ist. Die
vierte ist diejenige, auf die Sie achten sollten: Ein Deployment im Cookie-Modus
ohne eine der beiden Komponenten verhält sich scheinbar einwandfrei, bis jemand
eine feindselige Seite darauf richtet.

Die Entscheidungen der Middleware selbst sind durchweg Fail-Closed. Eine Anfrage,
deren `Request`-Objekt fehlt, erhält ein leeres Header-Set statt einer Umgehung;
ein Verifizierungsfehler wirft `FORBIDDEN` und protokolliert `auth.csrf_violation`
mit der Origin, aber ohne Token-Bytes. Sie überspringt die Prüfung nur dort, wo
CSRF nicht greifen kann: bei Bearer-Transporten, bei der Ausnahmeliste
(Anmeldung, Aktualisierung, Abmeldung – die Aufrufe, die noch kein Cookie haben)
und bei Anfragen, die ganz ohne Access-Cookie eintreffen, also Bearer- oder
anonyme Anfragen sind.

## Was jeder Modus vom Client voraussetzt {#what-each-mode-assumes-of-the-client}

Der Cookie-Modus bedeutet, dass der Browser Anmeldeinformationen hält, die das
JavaScript nicht lesen kann – kein Token in `localStorage`, das gestohlen
werden könnte, und kein Token, das die App von Hand anhängen müsste. Im
Gegenzug benötigt die Anfrage einen CSRF-Schutz, da der Browser die
Anmeldeinformationen nun selbstständig anhängt.

Der Bearer-Modus ist der umgekehrte Kompromiss: Der Client ist für die
Speicherung und das Senden des Headers verantwortlich, und es ist keine
CSRF-Prüfung erforderlich, da nichts automatisch angehängt wird.
