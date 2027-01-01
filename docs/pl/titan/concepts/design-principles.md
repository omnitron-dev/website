---
sidebar_position: 1
id: "pl/titan/concepts/design-principles"
slug: "/pl/docs/titan/concepts/design-principles"
title: "Zasady projektowania"
description: "Siedem decyzji inżynierskich, które kształtują każde API w Titan."
locale: "pl"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "c26af7e112795a5f"
---

# Zasady projektowania {#design-principles}

Każdy framework opiera się na kilku fundamentalnych decyzjach. Titan ma ich siedem. W obrębie samego frameworka nie podlegają one negocjacjom — to na nich oparto jego architekturę, z nich wynika kształt jego API i to one określają, co zmienia się podczas budowania aplikacji na jego fundamencie.

## 1. Jawność ponad magię {#1-explicitness-over-magic}

Rejestruj providerów oraz importy aplikacji w sposób jawny:

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

Niektóre API korzystają także z mechanizmów wykrywania oraz konwencji: dekoratory harmonogramu i zdarzeń skanują zarejestrowanych providerów, wykrywanie modułów może ładować skonfigurowane ścieżki, a część dekoratorów metod odczytuje konwencjonalne pola instancji lub kontekst zastępczy z otoczenia. Zamiast zakładać, że wstrzykiwanie przez konstruktor jest jedynym źródłem zależności, sprawdź kontrakt wiązania każdego dekoratora.

## 2. Płacisz tylko za to, czego używasz {#2-pay-only-for-what-you-use}

Moduły Titan są osobnymi pakietami w przestrzeni roboczej, ale sam rdzeń Titan zależy już od Pino, Zod, obsługi WebSocket oraz innych bibliotek uruchomieniowych. Config i Logger są ładowane domyślnie, chyba że moduły rdzeniowe zostaną wyłączone. Nieużywana integracja może uniknąć inicjalizacji bez usuwania swojego pakietu z grafu instalacji.

Skorzystaj z [wykazu zależności modułów](../modules/module-map.mdx#install-footprint) oraz manifestów pakietów, aby poznać koszt instalacji. Sam podział na osobne pakiety nie gwarantuje mniejszego narzutu w czasie wykonywania ani niezależnej kompatybilności wersji.

## 3. Te same prymitywy napędzają cały system {#3-the-same-primitives-operate-the-system}

Omnitron opiera się na cyklu życia i DI z Titan oraz na Netron RPC. Narzędzie CLI i Console korzystają z publikowanych usług demona. Samodzielne usługi Titan nadal wymagają własnego okablowania zależności, uwierzytelniania oraz instrumentacji — samo zaimportowanie modułu nie daje im dostępu do serwera metryk HTTP demona ani do mostków orkiestratora.

Health RPC i sondy HTTP to różne punkty wejścia. Prześledź rzeczywistą trasę lub metodę usługi używaną przez operatora, zanim przypiszesz jej zachowanie konkretnemu modułowi.

## 4. Kontrakt jest typem TypeScript {#4-the-contract-is-a-typescript-type}

Kontraktem komunikacyjnym między serwerem a dowolnym klientem — przeglądarką, aplikacją mobilną, inną usługą czy CLI — jest **sam interfejs usługi w TypeScript**. Nie ma etapu generowania kodu. Nie ma specyfikacji OpenAPI, którą trzeba utrzymywać w synchronizacji. Nie ma kompilacji protobuf.

```typescript
// Server — the contract is the class.
@Service('users@1.0.0')
export class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { … }
}

// Client — the same type, imported from a shared package.
const users = await client.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
//    ^? User | null   — the *server's* return type
```

Zmiana sygnatury po stronie serwera powoduje błąd budowania u każdego wywołującego już w tym samym uruchomieniu `tsc`. Rozbieżność kontraktów staje się błędem kompilacji, a nie nocnym alarmem produkcyjnym o 3 nad ranem.

## 5. Błędy są wartościami {#5-errors-are-values}

Metody usług, które mogą zakończyć się niepowodzeniem, rzucają typowane błędy (`TitanError` oraz jego podklasy), z których każdy przenosi status w stylu HTTP, ustrukturyzowane dane `details` oraz stabilny `code`. Klient otrzymuje ten sam typowany błąd wraz z tym samym ładunkiem danych.

```typescript
// Server — typed failure.
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

class Users {
  @Public()
  async findById(id: string): Promise<User> {
    const user = await usersRepo.findById(id);
    if (!user) throw Errors.notFound('user', id);
    return user;
  }
}

// Client — discriminate by code (or by class for AuthError /
// PermissionError / RateLimitError subclasses).
try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    /* handle */
  }
}
```

W transporcie **HTTP** natywne instancje `Error` wydostające się z Twojego kodu są konwertowane przez `toTitanError` na `ErrorCode.INTERNAL_ERROR` (status `500`) i logowane po stronie serwera. W **binarnych transportach Netron** (WebSocket, TCP, Unix) standardowe podklasy `Error` są serializowane przez msgpack ext `126` z zachowaniem tożsamości klasy i komunikatu (ślady stosu są domyślnie pomijane). Dla błędów przeznaczonych dla klienta rzucaj jawne instancje `TitanError` z przemyślanymi komunikatami, zamiast pozwalać, by surowe komunikaty `Error` trafiały do sieci.

## 6. Cykl życia jest obserwowalny {#6-lifecycle-is-observable}

Providerzy deklarują `onInit` oraz `onDestroy` (lub `@PostConstruct` / `@PreDestroy`), natomiast klasy `@Module` deklarują `onStart(app)` i `onStop(app)`. Titan wykonuje uruchamianie i zatrzymywanie modułów w kolejności zależności / odwrotnej kolejności zależności oraz zwalnia instancje providerów DI przed zakończeniem pracy modułów. Błąd podczas uruchamiania przerywa przejście i wycofuje uruchomione moduły, dzięki czemu nie powstaje stan „częściowo zainicjalizowanej” działającej aplikacji.

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnDestroy {
  async onInit() { await this.cache.warm(); }
  async onDestroy() { await this.queue.flush(); }
}
```

Zamykanie aplikacji uruchamia hooki cyklu życia w odwrotnej kolejności z globalnym mechanizmem nadzorczym `gracefulShutdownTimeout`. Twarde zakończenie gwarantuje brak procesów zombie.

## 7. Kontener jest jedynym źródłem prawdy {#7-the-container-is-the-single-source-of-truth}

Każdy obiekt zarządzany przez Titan należy do kontenera Nexus. Kontener rozwiązuje zależności, zarządza zakresami, nakłada middleware i wywołuje hooki cyklu życia. Wynikają z tego trzy konsekwencje:

- **Brak zmiennych globalnych.** „Usługa globalna” to provider w zakresie singletona wewnątrz kontenera.
- **Brak wycieków instancji.** Testy tworzą osobny, świeży kontener dla każdego testu; nic nie przenosi się między nimi.
- **Jedno miejsce do sprawdzenia.** Gdy pytasz „co zawiera ta aplikacja?”, odpowiedź brzmi: „wszystko, co przechowuje kontener, w topologii zadeklarowanej przez moduły”.

## Kształt wynikający z tych decyzji {#the-shape-these-decisions-produce}

Aplikacja Titan widziana z zewnątrz to:

- Pojedynczy obiekt `Application`, który jest właścicielem wszystkiego.
- Drzewo modułów z zadeklarowanymi importami / eksportami / providerami.
- Zestaw usług udostępnionych przez Netron.
- Zestaw opcjonalnych modułów ekosystemowych (config, logger, db, cache itd.).
- Zero niejawnego stanu z otoczenia.

Aplikacja Titan widziana z wnętrza metody usługi to:

- `this` jest instancją usługi ze wstrzykniętymi przez konstruktor zależnościami.
- Argumenty wejściowe są automatycznie walidowane, gdy na poziomie klasy powyżej `@Service` zadeklarowano `@Contract` (lub poprzez pełną walidację wejścia/wyjścia za pomocą `ValidationMiddleware`).
- Po podpięciu w middleware wejściowym (`extractTraceparent` + `withTrace`) kontekst śledzenia W3C pozostaje powiązany z bieżącym zakresem asynchronicznym za pośrednictwem `@omnitron-dev/titan/tracing`.
- Strukturalne logowanie jest wstrzykiwane przez `LOGGER_TOKEN` (`ILogger`) lub `@Logger()`.
- Rzucone błędy stają się ustrukturyzowanymi odpowiedziami w sieci (`TitanError` we wszystkich transportach; HTTP opakowuje zwykły `Error` jako `500 INTERNAL_ERROR`).

To cały framework. Czytaj dalej, aby poznać jego mechanikę.
