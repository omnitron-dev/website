---
sidebar_position: 8
id: "pl/titan/recipes/oauth-callback"
slug: "/pl/docs/titan/recipes/oauth-callback"
title: "Wywołanie zwrotne OAuth"
description: "Zarządzane przez aplikację granice stanu OAuth i sesji wokół prymitywów uwierzytelniania Titan."
locale: "pl"
canonicalId: "titan/recipes/oauth-callback"
canonicalSha256: "c2f59dd45203e8f3"
---

# Wywołanie zwrotne OAuth {#oauth-callback}

Titan dostarcza elementy składowe do weryfikacji JWT, podpisywania tokenów zasobów, ograniczania liczby żądań (rate limiting) oraz przechowywania danych. Nie implementuje jednak kompletnego klienta OAuth ani jednorazowego magazynu stanu OAuth. Na tej stronie opisano granice odpowiedzialności aplikacji wymagane wokół tych prymitywów; samo zaimportowanie modułów nie zapewnia działającego ani odpornego na ataki powtórzeniowe (replay) przepływu logowania.

## Struktura przepływu {#shape}

- Wygeneruj losowy parametr state oraz weryfikator PKCE; w żądaniu autoryzacji wyślij wyłącznie wyzwanie (challenge).
- Powiąż stan z inicjującą przeglądarką lub sesją i skonsumuj go atomowo wraz ze sprawdzeniem czasu wygaśnięcia.
- Wymień kod u skonfigurowanego dostawcy; zweryfikuj token tożsamości względem kluczy i oświadczeń (claims) tego dostawcy.
- Utwórz lokalną sesję za pośrednictwem mechanizmu zarządzania sesjami aplikacji oraz wybranej polityki plików cookie.

`titan-cache` nie udostępnia atomowego API typu compare-and-consume. Osobne wywołania `get` i `delete` są podatne na wyścigi (race conditions) i nie wiążą żądania z przeglądarką. Podpisany token zasobu ma czas wygaśnięcia oraz unikalny identyfikator, ale nie posiada wbudowanego magazynu jednorazowej konsumpcji.

## Architektura {#architecture}

```mermaid
sequenceDiagram
  participant Browser
  participant App
  participant State as Application state store
  participant IDP as Identity provider
  Browser->>App: start login
  App->>State: save state + browser binding + verifier + expiry
  App-->>Browser: provider redirect with state and challenge
  Browser->>IDP: authenticate
  IDP-->>Browser: authorization callback
  Browser->>App: code, state and browser session
  App->>State: atomically validate binding/expiry and consume
  State-->>App: verifier or rejected state
  App->>IDP: exchange code with verifier
  IDP-->>App: provider tokens
  App->>App: verify identity and create local session
  App-->>Browser: session cookie and redirect
```

## Konfiguracja {#setup}

Skonfiguruj weryfikator JWT dla rzeczywistego algorytmu, adresu URL JWKS, wystawcy (issuer) oraz odbiorcy (audience) dostawcy. Symetryczny klucz tajny lokalnej sesji nie jest kluczem weryfikacyjnym zewnętrznego dostawcy. Nie używaj ponownie jednej konfiguracji weryfikatora dla niepowiązanych wystawców ani odbiorców.

Aplikacja dostarcza również autorytatywny magazyn stanu z atomową konsumpcją, trasy HTTP i pliki cookie, konfigurację dostawcy, wymianę tokenów oraz tworzenie lokalnej sesji. Zapisuj stan we współdzielonym magazynie, jeśli wywołania zwrotne mogą trafić do innej repliki. Pamięć podręczna LRU może usunąć stan (eviction) i nie daje gwarancji konsumpcji między replikami.

Zastosuj limity żądań (rate limits) do rzeczywistych handlerów HTTP/RPC. Sama rejestracja `TitanRateLimitModule` nie chroni nieoprzyrządowanego punktu końcowego.

## Implementacja {#implementation}

Generowanie PKCE to kod aplikacji wykorzystujący prymitywy kryptograficzne Node:

```typescript
import { createHash, randomBytes } from 'node:crypto';

export function createAuthorizationAttempt() {
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { state, verifier, challenge };
}
```

Poniższy fragment stanowi **kontrakt po stronie aplikacji**, a nie eksport z Titan:

```typescript
interface OAuthStateStore {
  save(attempt: {
    state: string;
    browserBinding: string;
    verifier: string;
    expiresAt: number;
  }): Promise<void>;
  // One storage operation: verify browser binding and expiry, then consume.
  // Exactly one competing caller may receive a verifier.
  consume(state: string, browserBinding: string): Promise<string | null>;
}
```

Zaimplementuj i przetestuj tę atomową operację w wybranej bazie danych lub skrypcie Redis. Wywołanie zwrotne odrzuca brakujący wynik jeszcze przed wymianą tokenu. Ani wywołanie `get`, po którym następuje `delete`, ani `createSignedToken` nie realizuje tego kontraktu.

Po wymianie zweryfikuj token tożsamości dostawcy oraz oświadczenia specyficzne dla aplikacji przed wystawieniem lokalnej sesji. `JWTService.createSignedToken` podpisuje ładunek zasobu (`resourceId`, `resourcePath`, `operation`, opcjonalnie `transform`); nie jest to ogólne API do logowania ani wydawania sesji. Jeśli aplikacja korzysta z linku startowego (bootstrap link), musi dodatkowo przechowywać i atomowo konsumować jego jednorazowe uprawnienie (grant). Sam krótki czas wygaśnięcia nie zapobiega ponownemu użyciu.

## Uwagi dotyczące łączenia modułów {#cross-module-wiring-notes}

| Zagadnienie | Granica odpowiedzialności |
| --- | --- |
| Stan i PKCE | Generowanie po stronie aplikacji, powiązanie z przeglądarką, wspólny czas wygaśnięcia i atomowa konsumpcja |
| JWT dostawcy | `JWTService.verify` z kluczami, wystawcą i odbiorcą właściwymi dla dostawcy; pełne zachowanie klienta OAuth pozostaje w kodzie aplikacji |
| Buforowanie stanu | Czas TTL w cache oraz operacje `get`/`delete` nie zapewniają jednorazowego użycia |
| Podpisany token zasobu | Podpis i czas wygaśnięcia, bez tworzenia sesji ani ochrony przed ponownym odtworzeniem (replay) |
| Ograniczanie liczby żądań | Zastosuj do rzeczywistych handlerów rozpoczęcia logowania i wywołania zwrotnego |
| Sesja | Autorytatywny mechanizm aplikacji weryfikuje tożsamość oraz tworzy/unieważnia własną sesję |
| Tokeny odświeżania | Przechowuj w chronionym magazynie po stronie serwera aplikacji |

## Lista kontrolna przed produkcją {#production-checklist}

- Przetestuj współbieżne wywołania zwrotne: tylko jedno z nich może skonsumować ten sam stan powiązany z przeglądarką.
- Odrzucaj wygasły stan oraz wywołanie zwrotne z innej inicjującej przeglądarki lub sesji.
- Zweryfikuj token tożsamości wybranego dostawcy przed utworzeniem lokalnej sesji.
- Przechowuj adres URI przekierowania oraz punkty końcowe dostawcy w zaufanej konfiguracji aplikacji.
- Zweryfikuj trasowanie wywołań zwrotnych i przechowywanie stanu między replikami oraz restartami.
- Jeśli używasz jednorazowych grantów startowych (bootstrap grants), przetestuj atomową konsumpcję i odrzucanie powtórzeń niezależnie od weryfikacji podpisu.

## Zobacz także {#see-also}

- [`titan-auth`](../modules/auth.mdx) — JWT i podpisane adresy URL
- [`titan-cache`](../modules/cache.mdx) — przechowywanie stanu
- [`titan-ratelimit`](../modules/ratelimit.mdx) — ochrona obu punktów końcowych
- [Stos usługi API](./api-service.md) — co działa po uwierzytelnieniu użytkownika
