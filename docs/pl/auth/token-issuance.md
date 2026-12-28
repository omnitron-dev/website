---
sidebar_position: 8
id: "pl/auth/token-issuance"
slug: "/pl/docs/auth/token-issuance"
title: "Wydawanie tokenów i transporty"
description: "Wybierz, w jaki sposób podpisany token trafia do klienta Netron i jak serwer weryfikuje go w kolejnych żądaniach."
locale: "pl"
canonicalId: "auth/token-issuance"
canonicalSha256: "0ee3ed5b01221e26"
---

# Wydawanie tokenów i transporty {#token-issuance-transports}

To, gdzie trafiają tokeny po udanym logowaniu, jest decyzją **transportu**, a nie warstwy serwisowej. Ten sam handler `signin` działa niezależnie od tego, czy tokeny są przesyłane w treści odpowiedzi do zapisania przez klienta, czy w ciasteczkach `HttpOnly`, których klient nigdy nie widzi.

Kod serwisu określa, *co* należy wydać; skonfigurowany `ITokenTransport` decyduje o tym, *w jaki sposób* trafi to do klienta.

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

W przypadku aplikacji korzystających z `@omnitron-dev/titan-auth` pakiet eksportuje również `createOmniCookieTransport` oraz `createOmniCompositeCookieBearer` (które kończą działanie błędem natychmiastowo, jeśli w środowisku produkcyjnym skonfigurowano `secure: false`, i automatycznie dodają prefiks `__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — w produkcyjnym trybie HTTPS ograniczonym do jednego hosta). Użyj `issueCookie` i `clearCookie` dla pomocniczych ciasteczek niezawierających tokenów oraz `readRequestOrigin`, aby odczytać nagłówek origin przychodzącego żądania wewnątrz handlerów.

## Wydawanie {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Zwróć tokeny w treści odpowiedzi tak jak powyżej, nawet w trybie cookie. **Tryb cookie usuwa je z treści przed serializacją**; tryb bearer pozostawia treść bez zmian. Chodzi o to, aby napisać handler raz dla obu trybów — handler pomijający tokeny w treści nie może zostać przełączony na tryb bearer, a handler pomijający `issueTokens` nie może zostać przełączony na tryb cookie.

Funkcja `issueTokens` jest idempotentna: decyduje ostatnie wywołanie w ramach żądania.

## Czyszczenie {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

W trybie cookie dla wszystkich zarejestrowanych ciasteczek wysyłany jest atrybut `Max-Age=0`. Tryb bearer nie wykonuje żadnej operacji — klient sam czyści własny magazyn danych.

## Odczytywanie ciasteczka {#reading-a-cookie-back}

Funkcja `readRequestCookie(name)` czyta z **nagłówka `Cookie` bieżącego żądania** i zwraca `null`, gdy brakuje tego nagłówka lub danego ciasteczka. Jest to jedyny wspierany sposób, aby kod serwisu mógł odczytać wartość, której klient nigdy nie umieścił w treści żądania:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Ta kolejność awaryjna jest zamierzona. Jawna wartość w treści ma pierwszeństwo, dzięki czemu ten sam handler obsługuje klienta bearer; ciasteczko odpowiada w przypadku klienta w trybie cookie, którego treść żądania niczego nie zawiera.

## Jak odnajdywany jest kontekst {#how-the-context-is-found}

Oba helpery używają `AsyncLocalStorage`, aby uzyskać dostęp do metadanych bieżącego żądania, dzięki czemu metoda `@Public` **nie** musi przyjmować argumentu kontekstu frameworka. Transport HTTP otwiera tę ramkę wokół każdego wywołania handlera.

Poza taką ramką — na przykład w teście jednostkowym wywołującym helper bezpośrednio lub w middleware posiadającym własny kontekst — przekaż kontekst jawnie:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Wywołanie któregokolwiek z nich bez aktywnej ramki i bez jawnego kontekstu **rzuca wyjątek**, wskazując dwa sposoby rozwiązania problemu. Nie kończy się to po cichu brakiem działania, co w przypadku wylogowania oznaczałoby pozostawienie otwartej sesji, którą użytkownik uważa za zamkniętą.

## Transporty {#the-transports}

Właściwość `Netron.tokenTransport` domyślnie przyjmuje wartość `BearerTokenTransport`.

| Transport   | `usesCookies` | `extract` czyta         | `issue` zapisuje                       |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | nagłówek `Authorization`  | nic — tokeny są przenoszone w treści odpowiedzi |
| `cookie`    | `true`        | nagłówek `Cookie`     | `Set-Cookie` i usuwa tokeny z treści odpowiedzi     |
| `composite` | `true` (gdy którykolwiek element używa ciasteczek) | ciasteczko lub token bearer na żądanie | wybiera **jeden** kanał na żądanie za pomocą `isBrowserRequest(req)`: żądania z przeglądarki (obecny nagłówek `Origin` lub `Sec-Fetch-Site`, albo `req === undefined`) otrzymują wyłącznie `Set-Cookie` z usuniętą treścią; klienci nieprzeglądarkowi (CLI, aplikacje mobilne, komunikacja serwer-serwer) otrzymują wyłącznie treść bearer bez ciasteczek |

Właściwość `usesCookies` nie jest jedynie informacją: **dwa mechanizmy middleware uzależniają od niej swoje działanie** — `createCsrfMiddleware` (weryfikacja CSRF typu double-submit) oraz `createOriginMiddleware` (sprawdzanie listy dozwolonych źródeł origin). Oba pomijają sprawdzanie, gdy ma ona wartość `false`, wychodząc z założenia, że klient bearer nie dołącza niczego automatycznie, więc wroga strona nie może go zmusić do wykonania działania. Transport przenoszący ciasteczka bez zadeklarowania tego po cichu wyłączyłby oba zabezpieczenia.

Transport `CompositeTokenTransport` służy do obsługiwania **przeglądarek przez ciasteczka oraz klientów nieprzeglądarkowych (CLI, aplikacje mobilne, usługi) przez tokeny bearer na tym samym punkcie końcowym** — nie służy natomiast do migrowania istniejącej strony przeglądarkowej używającej bearer (żądania z przeglądarki zawsze wybierają gałąź cookie i mają tokeny usuwane z treści odpowiedzi). Zwraca `usesCookies: true`, gdy którykolwiek z jego elementów używa ciasteczek, dzięki czemu ochrona CSRF i weryfikacja origin pozostają aktywne.

## Ochrona CSRF składa się z dwóch elementów i oba są opcjonalne {#csrf-is-two-pieces-and-both-are-optional}

Tryb cookie sam z siebie nie włącza ochrony CSRF. Należy skonfigurować dwa elementy, z których każdy jest domyślnie wyłączony:

1. menedżer `csrf` w `CookieTokenTransport`, który sprawia, że `issue()` wystawia ciasteczko CSRF (odczytywalne przez JavaScript po stronie klienta, w przeciwieństwie do ciasteczek uwierzytelniających) przy każdym logowaniu i odświeżaniu, oraz usuwa je przy wylogowaniu;
2. `createCsrfMiddleware(...)` zainstalowane na serwerze, które wymusza mechanizm double-submit dla chronionych wywołań RPC.

| `csrf` w transporcie | middleware | wynik |
| --- | --- | --- |
| ustawiony | zainstalowane | chronione |
| ustawiony | brak | ciasteczko CSRF, którego nikt nie sprawdza |
| brak | zainstalowane | **każde żądanie uwierzytelnione ciasteczkiem jest odrzucane** — żadne ciasteczko nie jest nigdy wydawane do wysłania, więc weryfikacja zawsze kończy się błędem |
| brak | brak | **brak ochrony CSRF**, i nic o tym nie informuje |

Trzeci wiersz kończy się głośnym i natychmiastowym błędem, co jest pożądanym zachowaniem. Na czwarty należy uważać: wdrożenie w trybie cookie pozbawione obu elementów działa bez zarzutu do momentu, aż ktoś skieruje na nie wrogą stronę.

Własne decyzje middleware działają w trybie bezpiecznej blokady (fail-closed), przy czym dwa szczegóły konfiguracji trzeba podłączyć jawnie:

1. **Dopasuj `accessCookieName` w produkcji:** `createCsrfMiddleware` domyślnie ustawia `accessCookieName` na `'omni_access'`, podczas gdy `createOmniCookieTransport()` dodaje prefiks `'__Host-omni_access'` w produkcyjnym trybie HTTPS ograniczonym do jednego hosta. Jeśli `accessCookieName` nie odpowiada ciasteczku faktycznie ustawianemu przez transport, `hasAccessCookie` przyjmuje wartość `false`, a middleware traktuje każde żądanie jako pozbawione ciasteczek — **po cichu omijając ochronę CSRF dla każdego żądania**. Zawsze przekazuj dokładną nazwę ciasteczka dostępowego z transportu do `createCsrfMiddleware({ accessCookieName, ... })`.
2. **Zadeklaruj `exempt` jawnie:** `exempt` ma domyślną wartość `[]` (żadne metody nie są domyślnie wyłączone). Wymień jawnie nieuwierzytelnione metody wydające ciasteczka (takie jak logowanie, odświeżanie i wylogowanie), jeśli muszą akceptować żądania zanim powstanie ciasteczko CSRF.

Żądanie pozbawione obiektu `Request` otrzymuje pusty zestaw nagłówków zamiast obejścia zabezpieczeń; niepowodzenie weryfikacji rzuca błąd `FORBIDDEN` i loguje zdarzenie `auth.csrf_violation` wraz z wartością origin, bez żadnych bajtów tokena. Mechanizm pomija wyłącznie transporty bearer, metody wskazane jawnie w `exempt` oraz żądania przychodzące bez pasującego ciasteczka dostępowego (klienci bearer lub anonimowi).

## Czego każdy tryb wymaga od klienta {#what-each-mode-assumes-of-the-client}

Tryb cookie oznacza, że przeglądarka przechowuje poświadczenia niedostępne dla kodu JavaScript — nie ma tokena w `localStorage`, który można by wykraść, ani tokena, który aplikacja musiałaby ręcznie dołączać. W zamian żądanie wymaga ochrony CSRF, ponieważ przeglądarka sama dołącza poświadczenia.

Tryb bearer to odwrotny kompromis: klient odpowiada za przechowywanie oraz wysyłanie nagłówka, a weryfikacja CSRF nie jest wymagana, ponieważ nic nie jest dołączane automatycznie.
