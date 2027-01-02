---
sidebar_position: 8
id: "pl/auth/token-issuance"
slug: "/pl/docs/auth/token-issuance"
title: "Wydawanie tokenów i transporty"
description: "Wybierz, w jaki sposób podpisany token trafia do klienta Netron oraz jak serwer weryfikuje go przy kolejnych żądaniach."
locale: "pl"
canonicalId: "auth/token-issuance"
canonicalSha256: "a59c08b76f487a0a"
---

# Wydawanie tokenów i transporty {#token-issuance-transports}

To, dokąd trafiają tokeny po udanym logowaniu, jest decyzją warstwy **transportu**,
a nie serwisu. Ten sam handler `signin` działa niezależnie od tego, czy tokeny
przesyłane są w treści odpowiedzi do zapisania po stronie klienta, czy w
ciasteczkach `HttpOnly`, których klient nigdy nie widzi.

Kod serwisu określa, *co* należy wydać; skonfigurowany `ITokenTransport` decyduje,
*w jaki sposób* dotrze to do klienta.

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

W konfiguracjach aplikacji korzystających z `@omnitron-dev/titan-auth` pakiet
eksportuje również funkcje `createOmniCookieTransport` i
`createOmniCompositeCookieBearer`. Zwracają one obiekt
`{ transport, csrf, accessCookieName }` (przerywając działanie od razu, jeśli
w środowisku produkcyjnym ustawiono `secure: false`, oraz automatycznie dodając
prefiks `__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — w
produkcyjnym trybie HTTPS ograniczonym wyłącznie do hosta). Do obsługi
pomocniczych ciasteczek niezawierających tokenów użyj `issueCookie` i
`clearCookie`, a do sprawdzenia pochodzenia (origin) przychodzącego żądania
wewnątrz handlerów — `readRequestOrigin`.

## Wydawanie {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Zwracaj tokeny w treści odpowiedzi tak jak powyżej, nawet w trybie cookie.
**Tryb cookie usuwa je z treści przed serializacją**, natomiast tryb bearer
pozostawia treść bez zmian. Chodzi o to, by napisać handler raz dla obu trybów —
handler, który pomija tokeny w odpowiedzi, nie zadziała po przełączeniu na
bearer, a ten, który pomija `issueTokens`, nie zadziała po przełączeniu na
ciasteczka.

Funkcja `issueTokens` jest idempotentna: wygrywa ostatnie wywołanie w ramach
żądania.

## Czyszczenie {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

W trybie cookie wszystkie skonfigurowane ciasteczka są wysyłane z atrybutem
`Max-Age=0`. Tryb bearer nie wykonuje żadnej operacji — klient samodzielnie
czyści swój magazyn.

## Odczyt ciasteczka {#reading-a-cookie-back}

`readRequestCookie(name)` odczytuje wartość z **nagłówka `Cookie` bieżącego
żądania** i zwraca `null`, gdy brakuje tego nagłówka lub wskazanego ciasteczka.
Jest to jedyny obsługiwany sposób, w jaki kod serwisu może uzyskać wartość,
której klient nie umieścił w treści żądania:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Ta kolejność odczytu jest zamierzona. Jawna wartość w treści żądania ma
pierwszeństwo, dzięki czemu ten sam handler obsługuje klienta bearer; ciasteczko
dostarcza wartość dla klienta w trybie cookie, którego treść żądania nie
zawiera tej wartości.

## Sposób odnajdywania kontekstu {#how-the-context-is-found}

Obie funkcje pomocnicze wykorzystują `AsyncLocalStorage`, aby uzyskać dostęp do
metadanych bieżącego żądania, dzięki czemu metoda `@Public` **nie** musi
przyjmować argumentu kontekstu frameworka. Transport HTTP otwiera taką ramkę
wokół każdego wywołania handlera.

Poza taką ramką — na przykład w teście jednostkowym wywołującym funkcję
pomocniczą bezpośrednio albo w middleware dysponującym własnym kontekstem —
przekaż kontekst jawnie:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Wywołanie którejkolwiek z tych funkcji bez bieżącej ramki i bez jawnego
kontekstu **rzuca wyjątek**, wskazując oba sposoby rozwiązania problemu. Nie
kończy się to po cichu bez żadnego efektu, a w przypadku wylogowania oznaczałoby
to sesję, o której użytkownik sądzi, że została zamknięta.

## Transporty {#the-transports}

`Netron.tokenTransport` domyślnie przyjmuje wartość `BearerTokenTransport`.

| Transport | `usesCookies` | `extract` odczytuje | `issue` zapisuje |
| --- | --- | --- | --- |
| `bearer` | `false` | nagłówek `Authorization` | nic — tokeny znajdują się w treści odpowiedzi |
| `cookie` | `true` | nagłówek `Cookie` | `Set-Cookie` i usuwa tokeny z treści odpowiedzi |
| `composite` | `true` (gdy którykolwiek element korzysta z ciasteczek) | ciasteczko lub bearer w zależności od żądania | wybiera **jeden** kanał na żądanie przez `isBrowserRequest(req)`: żądania z przeglądarek (obecny nagłówek `Origin` lub `Sec-Fetch-Site`, albo `req === undefined`) otrzymują wyłącznie `Set-Cookie` z wyczyszczoną treścią; klienci nieprzeglądarkowi (CLI, aplikacje mobilne, komunikacja server-to-server) otrzymują wyłącznie tokeny bearer w treści, bez ciasteczek |

Flaga `usesCookies` nie jest ozdobnikiem: **zależą od niej dwa middleware** —
`createCsrfMiddleware` (weryfikacja CSRF metodą double-submit) oraz
`createOriginMiddleware` (sprawdzanie listy dozwolonych origin). Oba są pomijane,
gdy flaga ma wartość false, z założenia, że klient bearer nie dołącza niczego
automatycznie, więc złośliwa strona nie może zmusić go do wykonania akcji.
Transport przenoszący ciasteczka bez zadeklarowania tej flagi po cichu
wyłączyłby zatem oba zabezpieczenia.

`CompositeTokenTransport` służy do obsługi **przeglądarek przez ciasteczka oraz
klientów nieprzeglądarkowych (CLI, aplikacji mobilnych, serwisów) przez bearer
na tym samym endpoincie** — nie do migracji istniejącej strony przeglądarkowej
używającej bearer (żądania z przeglądarek zawsze trafiają na ścieżkę cookie i
mają tokeny usuwane z treści odpowiedzi). Zwraca `usesCookies: true`, ilekroć
dowolny z jego elementów używa ciasteczek, dzięki czemu ochrona CSRF i
weryfikacja origin pozostają aktywne.

## CSRF składa się z dwóch elementów i oba są opcjonalne {#csrf-is-two-pieces-and-both-are-optional}

Sam tryb cookie nie włącza ochrony CSRF. Trzeba skonfigurować dwa elementy, z
których oba są domyślnie wyłączone:

1. menedżer `csrf` w `CookieTokenTransport`, który sprawia, że `issue()` przy
   każdym logowaniu i odświeżeniu tokenu wysyła ciasteczko CSRF (odczytywalne
   przez kod JS po stronie klienta, w przeciwieństwie do ciasteczek
   uwierzytelniających), a przy wylogowaniu je usuwa;
2. `createCsrfMiddleware(...)` zainstalowany na serwerze, który wymusza
   mechanizm double-submit na chronionych wywołaniach RPC.

| `csrf` w transporcie | middleware | wynik |
| --- | --- | --- |
| ustawiony | zainstalowany | chronione |
| ustawiony | brak | ciasteczko CSRF, którego nikt nie sprawdza |
| brak | zainstalowany | **każde żądanie uwierzytelniane ciasteczkiem jest odrzucane** — żadne ciasteczko nie jest wydawane do odesłania, więc weryfikacja zawsze kończy się błędem |
| brak | brak | **brak ochrony CSRF**, bez żadnego ostrzeżenia |

Trzeci wiersz powoduje natychmiastowy i głośny błąd, co jest dobrą sytuacją.
Czwarty wymaga szczególnej uwagi: wdrożenie w trybie cookie pozbawione obu
elementów działa bez zarzutu aż do momentu, gdy ktoś skieruje na nie złośliwą
stronę.

Decyzje samego middleware są bezpieczne przy błędzie (fail-closed), przy czym dwa
szczegóły konfiguracji należy połączyć jawnie:

1. **Dopasuj `accessCookieName` na produkcji (zarówno dla middleware CSRF, jak i Origin):**
   zarówno `createCsrfMiddleware`, jak i `createOriginMiddleware` przyjmują
   domyślną wartość `accessCookieName` równą `'omni_access'`, podczas gdy
   `createOmniCookieTransport()` oraz `createOmniCompositeCookieBearer()`
   dodają prefiks i ustawiają ciasteczko `'__Host-omni_access'` w produkcyjnym
   trybie HTTPS host-only. Jeśli `accessCookieName` nie odpowiada ciasteczku
   rzeczywiście ustawianemu przez transport, oba middleware traktują każde
   żądanie jako pozbawione ciasteczka — **po cichu pomijając wymuszanie zarówno
   ochrony CSRF, jak i weryfikacji Origin**. Zawsze wykonuj destrukturyzację
   `{ transport, csrf, accessCookieName }` z funkcji fabrykującej i przekazuj
   to samo `accessCookieName` do obu middleware:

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

   `createOriginMiddleware` przyjmuje opcje `OriginMiddlewareOptions`:
   `allowedOrigins: true | string[]`, `exempt?: string[]`,
   `accessCookieName?: string` (domyślnie `'omni_access'`) oraz
   `alwaysEnforce?: boolean`; działa w trybie fail-closed, gdy brakuje nagłówka
   `Origin` w żądaniach z przeglądarek uwierzytelnianych ciasteczkiem.
2. **Jawnie zadeklaruj `exempt`:** parametr `exempt` ma domyślną wartość `[]`
   (domyślnie żadna metoda nie jest wyłączona spod kontroli). Wymień jawnie
   nieuwierzytelniane metody wydające ciasteczka (takie jak logowanie,
   odświeżanie i wylogowanie), jeśli muszą przyjmować żądania przed utworzeniem
   ciasteczka CSRF.

Przy domyślnej wartości `alwaysEnforce: false` żądanie bez obiektu `Request`
otrzymuje pusty zestaw nagłówków (a zatem brak pasującego ciasteczka dostępu),
więc przechodzi ścieżką z pominięciem kontroli ciasteczek, podobnie jak
wywołania bearer i anonimowe. Ustaw `alwaysEnforce: true`, aby brak obiektu
`Request` kończył się w trybie fail-closed błędem `FORBIDDEN` i zapisywał w logu
`auth.csrf_violation` (z wartością origin i bez bajtów tokenu). Gdy ciasteczko
dostępu jest obecne (lub gdy ustawiono `alwaysEnforce: true`), niepowodzenie
weryfikacji rzuca `FORBIDDEN`, a pomijane są wyłącznie transporty bearer oraz
metody jawnie wskazane w `exempt`.

## Co każdy tryb zakłada po stronie klienta {#what-each-mode-assumes-of-the-client}

Tryb cookie oznacza, że przeglądarka przechowuje poświadczenia niedostępne do
odczytu dla kodu JavaScript — nie ma tokenu w `localStorage` do wykradzenia ani
tokenu, który aplikacja musiałaby ręcznie dołączać. W zamian żądanie wymaga
ochrony CSRF, ponieważ przeglądarka sama dołącza poświadczenia.

Tryb bearer to odwrotny kompromis: klient odpowiada za przechowywanie tokenu i
wysyłanie nagłówka, a weryfikacja CSRF nie jest potrzebna, ponieważ nic nie
jest dołączane automatycznie.
