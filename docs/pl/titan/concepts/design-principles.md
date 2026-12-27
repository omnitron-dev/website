---
sidebar_position: 1
id: "pl/titan/concepts/design-principles"
slug: "/pl/docs/titan/concepts/design-principles"
title: "Zasady projektowe"
description: "Siedem decyzji inżynierskich, które kształtują każde API w Titan."
locale: "pl"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "f03494cb9d62041c"
---

# Zasady projektowe {#design-principles}

Każdy framework opiera się na kilku fundamentalnych decyzjach architektonicznych. Titan ma ich siedem. Wewnątrz frameworka nie podlegają one negocjacjom — to na nich oparto jego projekt, to one decydują o tym, jak wyglądają interfejsy API i co się zmienia, gdy budujesz na jego bazie.

## 1. Jawność ponad magię {#1-explicitness-over-magic}

Rejestruj providery i importy aplikacji w sposób jawny:

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

Niektóre interfejsy API wykorzystują także mechanizmy wykrywania (discovery) oraz konwencje: dekoratory harmonogramu i zdarzeń skanują zarejestrowanych providerów, wykrywanie modułów może ładować skonfigurowane ścieżki, a określone dekoratory metod odczytują konwencjonalne pola instancji lub kontekstowy fallback. Zamiast zakładać, że wstrzykiwanie przez konstruktor jest jedynym źródłem zależności, sprawdzaj kontrakt powiązań każdego dekoratora.

## 2. Płać tylko za to, czego używasz {#2-pay-only-for-what-you-use}

Moduły Titan są osobnymi pakietami w przestrzeni roboczej, ale rdzeń Titan już sam w sobie zależy od Pino, Zod, obsługi WebSocket oraz innych bibliotek uruchomieniowych. Moduły Config i Logger są ładowane domyślnie, chyba że moduły rdzeniowe zostaną wyłączone. Nieużywana integracja może uniknąć inicjalizacji bez usuwania jej pakietu z grafu instalacji.

Skorzystaj z [zestawienia zależności modułów](../modules/module-map.mdx#install-footprint) oraz manifestów pakietów, aby poznać koszt instalacji. Sam podział na pakiety nie gwarantuje mniejszego narzutu w czasie wykonywania ani niezależnej kompatybilności wersji.

## 3. Te same prymitywy obsługują cały system {#3-the-same-primitives-operate-the-system}

Omnitron opiera się na cyklu życia i wstrzykiwaniu zależności (DI) Titan oraz na Netron RPC. CLI i Console korzystają z publikowanych usług demona. Samodzielne usługi Titan nadal wymagają własnego okablowania, uwierzytelniania i instrumentacji; samo zaimportowanie modułu nie daje im serwera metryk HTTP demona ani mostków orkiestratora.

Usługa Health RPC i sondy HTTP to dwa różne punkty wejścia. Zanim przypiszesz określone zachowanie konkretnemu modułowi, prześledź rzeczywistą ścieżkę lub metodę usługi wywoływaną przez operatora.

## 4. Kontrakt to typ TypeScript {#4-the-contract-is-a-typescript-type}

Kontraktem sieciowym między serwerem a dowolnym wywołującym — przeglądarką, aplikacją mobilną, inną usługą czy CLI — jest **sam interfejs usługi w TypeScript**. Nie ma etapu generowania kodu, specyfikacji OpenAPI wymagającej ciągłej synchronizacji ani kompilacji protobuf.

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

Zmiana sygnatury po stronie serwera powoduje błąd kompilacji u każdego wywołującego w ramach tego samego wywołania `tsc`. Rozjazd kontraktu kończy się błędem kompilacji, a nie alarmem produkcyjnym o 3 nad ranem.

## 5. Błędy są wartościami {#5-errors-are-values}

Metody usług, które mogą zakończyć się niepowodzeniem, rzucają typowane błędy (`TitanError` i jego podklasy), z których każdy niesie status w stylu HTTP, ustrukturyzowany ładunek `details` oraz stabilny `code`. Klient otrzymuje ten sam typowany błąd z tym samym ładunkiem.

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

Natywne instancje `Error` wydostające się z Twojego kodu są opakowywane w `ErrorCode.INTERNAL_ERROR` (status 500) i logowane na serwerze z oryginalnym śladem stosu. Klient nigdy nie zobaczy nieprzejrzystego błędu 500 bez struktury.

## 6. Cykl życia jest obserwowalny {#6-lifecycle-is-observable}

Każda usługa może zadeklarować `onInit`, `onStart`, `onStop`, `onDestroy`. Kontener wywołuje je w **kolejności zależności** — usługi mające więcej zależności inicjalizują się po swoich zależnościach i zamykają przed nimi. Błąd w dowolnej fazie przerywa odpowiednie przejście typowanym błędem. Nie istnieje stan „częściowej inicjalizacji”, w którym część usług jest gotowa, a część nie.

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnStop {
  async onInit() { await this.cache.warm(); }
  async onStop() { await this.queue.flush(); }
}
```

Zamykanie uruchamia hooki cyklu życia w odwrotnej kolejności z globalnym mechanizmem watchdog `gracefulShutdownTimeout`. Twarde zakończenie gwarantuje brak procesów zombie.

## 7. Kontener jest jedynym źródłem prawdy {#7-the-container-is-the-single-source-of-truth}

Każdy obiekt zarządzany przez Titan należy do kontenera Nexus. Kontener rozwiązuje zależności, zarządza zakresami (scopes), aplikuje middleware i wywołuje hooki cyklu życia. Wynikają z tego trzy wnioski:

- **Brak zmiennych globalnych.** „Usługa globalna” to provider o zakresie singletona w kontenerze.
- **Brak wycieków instancji.** Testy tworzą osobny, świeży kontener dla każdego testu; nic nie przenosi się między nimi.
- **Jedno miejsce do sprawdzenia.** Gdy pytasz „co zawiera ta aplikacja?”, odpowiedź brzmi: „wszystko, co przechowuje kontener, w topologii zadeklarowanej przez moduły”.

## Kształt, jaki nadają te decyzje {#the-shape-these-decisions-produce}

Aplikacja Titan widziana z zewnątrz to:

- Pojedynczy obiekt `Application`, który jest właścicielem wszystkiego.
- Drzewo modułów z zadeklarowanymi importami / eksportami / providerami.
- Zestaw usług udostępnionych przez Netron.
- Zestaw opcjonalnych modułów ekosystemu (config, logger, db, cache itd.).
- Zero niejawnego stanu globalnego (ambient state).

Aplikacja Titan widziana z wnętrza metody usługi to:

- `this` to instancja usługi ze wstrzykniętymi przez konstruktor zależnościami.
- Parametry metody są walidowane względem zadeklarowanego przez Ciebie schematu.
- Kontekst śledzenia (trace context) jest podpięty do bieżącego zakresu asynchronicznego.
- Logger dostępny przez `this.logger` jest powiązany z nazwą usługi.
- Rzucone błędy stają się typowanymi odpowiedziami w sieci.

To już cały framework. Czytaj dalej, aby poznać szczegóły jego działania.
