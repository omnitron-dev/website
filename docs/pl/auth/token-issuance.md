---
sidebar_position: 8
id: "pl/auth/token-issuance"
slug: "/pl/docs/auth/token-issuance"
title: "Wydawanie tokenów i transporty"
description: "Wybierz sposób dostarczania podpisanego tokenu do klienta Netron oraz jego weryfikacji przez serwer w kolejnych żądaniach."
locale: "pl"
canonicalId: "auth/token-issuance"
canonicalSha256: "e2772e10970507c0"
---

# Wydawanie tokenów i transporty {#token-issuance-transports}

To, dokąd trafiają tokeny po udanym logowaniu, jest decyzją warstwy **transportu**,
a nie usługi. Ten sam handler `signin` działa niezależnie od tego, czy tokeny
wędrują w treści odpowiedzi do zapisania przez klienta, czy w plikach cookie
`HttpOnly`, których klient nigdy nie widzi.

Kod usługi określa, *co* ma zostać wydane; skonfigurowany `ITokenTransport`
decyduje, *jak* trafi to do klienta.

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

W przypadku konfiguracji aplikacji wykorzystujących `@omnitron-dev/titan-auth`
pakiet eksportuje również funkcje `createOmniCookieTransport` oraz
`createOmniCompositeCookieBearer`. Każda z nich zwraca
`{ transport, csrf, accessCookieName }` (od razu kończąc się błędem, jeśli na
produkcji ustawiono `secure: false`, oraz automatycznie dodając prefiks
`__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — w produkcyjnym
trybie HTTPS typu host-only). Do obsługi pomocniczych plików cookie
niezawierających tokenów używaj `issueCookie` i `clearCookie`, a do sprawdzania
pochodzenia (origin) przychodzącego żądania wewnątrz handlerów — funkcji
`readRequestOrigin`.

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
**Tryb cookie usuwa je z treści przed serializacją**; tryb bearer pozostawia
treść bez zmian. Chodzi o to, aby napisać handler raz dla obu trybów — handler,
który pomija tokeny w treści, nie może zostać przełączony na tryb bearer, a taki,
który pomija `issueTokens`, nie może zostać przełączony na pliki cookie.

`issueTokens` działa idempotentnie: wygrywa ostatnie wywołanie w ramach żądania.

## Czyszczenie {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

W trybie cookie wszystkie pliki cookie ujęte w konfiguracji są emitowane z
atrybutem `Max-Age=0`. Tryb bearer nie wykonuje żadnej operacji — klient sam
czyści swój magazyn.

## Odczytywanie pliku cookie {#reading-a-cookie-back}

Funkcja `readRequestCookie(name)` odczytuje wartość z **nagłówka `Cookie`
bieżącego żądania** i zwraca `null`, jeśli brakuje nagłówka lub danego pliku
cookie. Jest to jedyny wspierany sposób, aby kod usługi mógł odczytać wartość,
której klient nigdy nie umieścił w treści żądania:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Taka kolejność wyszukiwania jest celowa. Jawna wartość w treści żądania ma
pierwszeństwo, dzięki czemu ten sam handler obsługuje klienta bearer; plik
cookie odpowiada za klienta w trybie cookie, którego treść żądania jest pusta.

## Jak odnajdywany jest kontekst {#how-the-context-is-found}

Obie funkcje pomocnicze korzystają z `AsyncLocalStorage`, aby uzyskać dostęp do
metadanych bieżącego żądania, dzięki czemu metoda `@Public` **nie** musi
przyjmować argumentu kontekstu frameworka. Transport HTTP otwiera tę ramkę
wokół każdego wywołania handlera.

Poza taką ramką — na przykład w teście jednostkowym wywołującym funkcję
pomocniczą bezpośrednio lub w middleware posiadającym własny kontekst —
przekaż kontekst jawnie:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Wywołanie którejkolwiek z nich bez aktywnej ramki i bez jawnego kontekstu
**rzuca wyjątek**, wskazując oba sposoby rozwiązania problemu. Funkcje nie
kończą się po cichu brakiem działania, co w przypadku wylogowania oznaczałoby
pozostawienie otwartej sesji, którą użytkownik uważa za zamkniętą.

## Transporty {#the-transports}

`Netron.tokenTransport` domyślnie przyjmuje wartość `BearerTokenTransport`.

| Transport   | `usesCookies` | `extract` odczytuje     | `issue` zapisuje                     |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | nagłówek `Authorization` | nic — tokeny przenosi treść odpowiedzi |
| `cookie`    | `true`        | nagłówek `Cookie`       | `Set-Cookie` i usuwa tokeny z treści odpowiedzi |
| `composite` | `true` (gdy dowolny element używa plików cookie) | plik cookie lub bearer zależnie od żądania | wybiera **jeden** kanał na żądanie za pomocą `isBrowserRequest(req)`: żądania z przeglądarki (obecny nagłówek `Origin` lub `Sec-Fetch-Site`, albo `req === undefined`) otrzymują wyłącznie `Set-Cookie` z tokenami usuniętymi z treści; klienci nieprzeglądarkowi (CLI, aplikacje mobilne, server-to-server) otrzymują wyłącznie treść bearer bez plików cookie |

Właściwość `usesCookies` nie jest ozdobą: **dwa middleware uzależniają od niej
swoje działanie** — `createCsrfMiddleware` (weryfikacja CSRF metodą
double-submit) oraz `createOriginMiddleware` (weryfikacja listy dozwolonych
źródeł origin). Oba są pomijane, gdy ma ona wartość fałszywą, z założeniem, że
klient bearer nie dołącza niczego automatycznie, więc złośliwa strona nie może
zmusić go do wykonania akcji. Transport przenoszący pliki cookie bez
zadeklarowania tego faktu wyłączyłby zatem oba zabezpieczenia po cichu.

`CompositeTokenTransport` służy do obsługi **przeglądarek przez pliki cookie
oraz klientów nieprzeglądarkowych (CLI, aplikacji mobilnych, usług) przez
bearer na tym samym endpoincie** — nie służy do migracji istniejącej strony
przeglądarkowej używającej bearer (żądania z przeglądarki zawsze trafiają do
gałęzi cookie i mają tokeny usuwane z treści odpowiedzi). Zwraca
`usesCookies: true` zawsze, gdy dowolny z jego elementów używa plików cookie,
dzięki czemu zabezpieczenia CSRF i origin pozostają aktywne.

## CSRF składa się z dwóch elementów i oba są opcjonalne {#csrf-is-two-pieces-and-both-are-optional}

Tryb cookie sam w sobie nie włącza ochrony przed CSRF. Konieczne jest
skonfigurowanie dwóch elementów, z których oba domyślnie są nieobecne:

1. menedżera `csrf` w `CookieTokenTransport`, który sprawia, że `issue()`
   emituje plik cookie CSRF (czytelny dla JavaScriptu po stronie klienta, w
   przeciwieństwie do plików cookie uwierzytelniania) przy każdym logowaniu i
   odświeżaniu oraz czyści go przy wylogowaniu;
2. middleware `createCsrfMiddleware(...)` zainstalowanego na serwerze, które
   wymusza mechanizm double-submit na chronionych wywołaniach RPC.

| `csrf` w transporcie | middleware | wynik |
| --- | --- | --- |
| ustawiony | zainstalowane | ochrona aktywna |
| ustawiony | brak | plik cookie CSRF, którego nikt nie sprawdza |
| brak | zainstalowane | **każde żądanie uwierzytelniane plikiem cookie jest odrzucane** — żaden plik cookie nie jest wydawany do przesłania, więc weryfikacja zawsze kończy się niepowodzeniem |
| brak | brak | **brak ochrony CSRF**, bez żadnego komunikatu |

Trzeci wiersz zgłasza błąd głośno i natychmiast, co jest dobrą sytuacją. Czwarty
wymaga szczególnej uwagi: wdrożenie w trybie cookie pozbawione obu elementów
działa bez zarzutu do momentu, aż ktoś skieruje na nie złośliwą stronę.

Decyzje samego middleware są domyślnie restrykcyjne (fail-closed) i wymagają
jawnego skonfigurowania dwóch szczegółów:

1. **Dopasuj `accessCookieName` na produkcji (dla middleware CSRF i Origin):**
   zarówno `createCsrfMiddleware`, jak i `createOriginMiddleware` przyjmują
   domyślnie wartość `'omni_access'` dla `accessCookieName`, podczas gdy
   `createOmniCookieTransport()` oraz `createOmniCompositeCookieBearer()`
   dodają do nazwy prefiks, tworząc `'__Host-omni_access'` w produkcyjnym
   trybie HTTPS typu host-only. Jeśli `accessCookieName` nie odpowiada plikowi
   cookie faktycznie ustawianemu przez transport, oba middleware traktują każde
   żądanie jako pozbawione plików cookie — **po cichu omijając zarówno
   sprawdzanie CSRF, jak i Origin**. Zawsze destrukturyzuj
   `{ transport, csrf, accessCookieName }` z fabryki i przekazuj tę samą
   wartość `accessCookieName` do obu middleware:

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

   `createOriginMiddleware` przyjmuje obiekt `OriginMiddlewareOptions`:
   `allowedOrigins: true | string[]`, `exempt?: string[]`,
   `accessCookieName?: string` (domyślnie `'omni_access'`) oraz
   `alwaysEnforce?: boolean`; w przypadku braku nagłówka `Origin` w żądaniach
   z przeglądarki uwierzytelnianych plikiem cookie middleware odrzuca żądanie
   (fail-closed).
2. **Jawnie zadeklaruj `exempt`:** `exempt` domyślnie przyjmuje wartość `[]`
   (żadna metoda nie jest domyślnie wyłączona). Jawnie wymień
   nieuwierzytelnione metody wydające pliki cookie (takie jak logowanie,
   odświeżanie i wylogowanie), jeśli muszą przyjmować żądania, zanim plik
   cookie CSRF zacznie istnieć.

Żądanie bez obiektu `Request` otrzymuje pusty zestaw nagłówków zamiast obejścia
weryfikacji; niepowodzenie weryfikacji rzuca błąd `FORBIDDEN` i zapisuje w logu
zdarzenie `auth.csrf_violation` z wartością origin i bez bajtów tokenu.
Middleware pomija wyłącznie transporty bearer, metody jawnie wymienione w
`exempt` oraz żądania przychodzące bez pasującego pliku cookie dostępu
(wywołania bearer lub anonimowe).

## Co każdy tryb zakłada po stronie klienta {#what-each-mode-assumes-of-the-client}

Tryb cookie oznacza, że przeglądarka przechowuje poświadczenia niedostępne do
odczytu dla JavaScriptu — nie ma tokenu w `localStorage` do wykradzenia ani
tokenu, który aplikacja musiałaby ręcznie dołączać. W zamian żądanie wymaga
ochrony CSRF, ponieważ przeglądarka sama dołącza poświadczenia.

Tryb bearer to odwrotny kompromis: klient odpowiada za przechowywanie tokenu i
wysyłanie nagłówka, a weryfikacja CSRF nie jest wymagana, ponieważ nic nie jest
dołączane automatycznie.
