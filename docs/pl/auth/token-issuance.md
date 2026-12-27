---
sidebar_position: 8
id: "pl/auth/token-issuance"
slug: "/pl/docs/auth/token-issuance"
title: "Wydawanie tokenów i transporty"
description: "Wybierz, w jaki sposób podpisany token dociera do klienta Netron i jak serwer weryfikuje go w kolejnych żądaniach."
locale: "pl"
canonicalId: "auth/token-issuance"
canonicalSha256: "1402fbfac8db168c"
---

# Wydawanie tokenów i transporty {#token-issuance-transports}

To, dokąd trafiają tokeny po udanym logowaniu, jest decyzją warstwy **transportu**, a nie samego serwisu. Ten sam handler `signin` działa zarówno wtedy, gdy tokeny są przesyłane w treści odpowiedzi do zapisania przez klienta, jak i wtedy, gdy trafiają do plików cookie `HttpOnly`, do których klient nigdy nie ma dostępu.

Kod serwisu określa, *co* wydać; skonfigurowany `ITokenTransport` decyduje, *jak* dotrze to do klienta.

```typescript
import { issueTokens, clearTokens, readRequestCookie } from '@omnitron-dev/titan/netron/auth';
```

## Wydawanie {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Zwracaj tokeny w treści odpowiedzi dokładnie tak, jak napisano powyżej, nawet w trybie cookie. **Tryb cookie usuwa je z treści przed serializacją**; tryb bearer pozostawia treść bez zmian. Właśnie po to pisze się handler raz, dla obu wariantów — handler, który pomija tokeny w treści, nie może zostać przełączony na tryb bearer, a taki, który pomija `issueTokens`, nie może zostać przełączony na pliki cookie.

Funkcja `issueTokens` jest idempotentna: decyduje ostatnie wywołanie w ramach żądania.

## Czyszczenie {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Tryb cookie wysyła `Max-Age=0` dla każdego zadeklarowanego pliku cookie. Tryb bearer nic nie robi — klient samodzielnie czyści swoją pamięć.

## Odczyt pliku cookie z powrotem {#reading-a-cookie-back}

`readRequestCookie(name)` odczytuje wartość z **nagłówka `Cookie` bieżącego żądania** i zwraca `null`, gdy brakuje samego nagłówka lub tego konkretnego pliku cookie. Jest to jedyny wspierany sposób, aby kod serwisu mógł odczytać wartość, której klient nie umieścił w treści żądania:

```typescript
const refresh = request.refreshToken ?? readRequestCookie('omni_refresh');
```

Taka kolejność rezerwowa jest zamierzona. Jawna wartość w treści żądania ma pierwszeństwo, dzięki czemu ten sam handler obsługuje klienta bearer; plik cookie odpowiada w przypadku klienta w trybie cookie, którego treść żądania nic nie zawiera.

## Jak odnajdywany jest kontekst {#how-the-context-is-found}

Oba helpery używają `AsyncLocalStorage`, aby uzyskać dostęp do metadanych bieżącego żądania, dzięki czemu metoda `@Public` **nie** musi przyjmować argumentu kontekstu frameworka. Transport HTTP otwiera taką ramkę wokół każdego wywołania handlera.

Poza taką ramką — na przykład w teście jednostkowym wywołującym helper bezpośrednio lub w middleware utrzymującym własny kontekst — przekaż kontekst jawnie:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Wywołanie któregokolwiek z tych helperów bez aktywnej ramki w otoczeniu i bez jawnego kontekstu **rzuca wyjątek**, wskazując oba sposoby rozwiązania problemu. Nie kończy się ono po cichu brakiem działania, co w przypadku wylogowania oznaczałoby sesję, którą użytkownik uważa za zamkniętą.

## Transporty {#the-transports}

`Netron.tokenTransport` domyślnie przyjmuje wartość `BearerTokenTransport`.

| Transport   | `usesCookies` | `extract` odczytuje      | `issue` zapisuje                                |
| ----------- | ------------- | ------------------------ | ----------------------------------------------- |
| `bearer`    | `false`       | nagłówek `Authorization` | nic — tokeny przenosi treść odpowiedzi          |
| `cookie`    | `true`        | nagłówek `Cookie`        | `Set-Cookie` i usuwa tokeny z treści odpowiedzi |
| `composite` | jeśli którykolwiek | oba, po kolei       | deleguje                                        |

`usesCookies` nie jest ozdobą: **zależą od niego dwa middleware** — weryfikacja CSRF double-submit oraz weryfikacja originu. Oba są pomijane, gdy flaga ma wartość false, zgodnie z założeniem, że klient bearer niczego nie dołącza automatycznie, więc złośliwa strona nie może zmusić go do wykonania akcji. Transport, który przenosi pliki cookie bez zadeklarowania tego faktu, po cichu wyłączyłby więc oba zabezpieczenia.

Transport `composite` istnieje na potrzeby migracji: pozwala akceptować oba mechanizmy podczas przełączania klientów, a następnie odrzucić jeden z nich. Zwraca `true` dla `usesCookies`, jeśli robi to którykolwiek z jego elementów, dzięki czemu kontrola CSRF pozostaje aktywna przez całe okno migracji, a nie tylko dla tej połowy ruchu, która jej wymaga.

## Ochrona CSRF składa się z dwóch części i obie są opcjonalne {#csrf-is-two-pieces-and-both-are-optional}

Tryb cookie sam w sobie nie włącza ochrony CSRF. Trzeba skonfigurować dwie rzeczy, a każda z nich domyślnie jest nieobecna:

1. menedżer `csrf` w `CookieTokenTransport`, który sprawia, że `issue()` przy każdym logowaniu i odświeżaniu wysyła plik cookie CSRF (czytelny dla klienckiego JS, w przeciwieństwie do plików cookie uwierzytelniających) oraz usuwa go przy wylogowaniu;
2. `createCsrfMiddleware(...)` zainstalowane na serwerze, które wymusza mechanizm double-submit na chronionych wywołaniach RPC.

| `csrf` w transporcie | middleware | wynik |
| --- | --- | --- |
| ustawiony | zainstalowane | chronione |
| ustawiony | brak | plik cookie CSRF, którego nikt nie sprawdza |
| brak | zainstalowane | **każde żądanie uwierzytelnione plikiem cookie jest odrzucane** — nigdy nie jest wydawany żaden plik cookie do przesłania, więc weryfikacja zawsze zawodzi |
| brak | brak | **brak ochrony CSRF**, i nic o tym nie informuje |

Trzeci wiersz zawodzi głośno i natychmiast, co jest dobrym przypadkiem. Na czwarty trzeba uważać: wdrożenie w trybie cookie bez żadnego z tych elementów działa bez zarzutu aż do momentu, gdy ktoś skieruje na nie złośliwą stronę.

Wszystkie decyzje samego middleware działają w trybie fail-closed. Żądanie, któremu brakuje obiektu `Request`, otrzymuje pusty zestaw nagłówków zamiast obejścia zabezpieczeń; niepowodzenie weryfikacji rzuca `FORBIDDEN` i loguje `auth.csrf_violation` z originem, ale bez bajtów tokenu. Middleware pomija sprawdzanie tylko tam, gdzie CSRF nie może mieć zastosowania: w transportach bearer, na liście wyłączeń (logowanie, odświeżanie, wylogowanie — wywołania, które nie mają jeszcze pliku cookie) oraz dla żądań przychodzących bez żadnego pliku cookie dostępowego, czyli żądań bearer lub anonimowych.

## Czego każdy tryb oczekuje od klienta {#what-each-mode-assumes-of-the-client}

Tryb cookie oznacza, że przeglądarka przechowuje poświadczenia, których JavaScript nie może odczytać — w `localStorage` nie ma tokenu do wykradzenia, a aplikacja nie musi ręcznie dołączać żadnego tokenu. W zamian żądanie wymaga ochrony CSRF, ponieważ przeglądarka dołącza teraz poświadczenia samodzielnie.

Tryb bearer to odwrotny kompromis: to klient odpowiada za przechowywanie oraz wysyłanie nagłówka, a kontrola CSRF nie jest wymagana, ponieważ nic nie jest dołączane automatycznie.
