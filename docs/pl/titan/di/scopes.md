---
sidebar_position: 3
id: "pl/titan/di/scopes"
slug: "/pl/docs/titan/di/scopes"
title: "Zakresy"
description: "Transient, Singleton, Scoped, Request — jak Nexus decyduje, kiedy ponownie użyć instancji."
locale: "pl"
canonicalId: "titan/di/scopes"
canonicalSha256: "605aed8b6f093a03"
---

# Zakresy {#scopes}

Zakres to odpowiedź kontenera na pytanie: „kiedy utworzyć nową instancję?”.
Nexus oferuje cztery zakresy:

```typescript
import { Scope } from '@omnitron-dev/titan/nexus';

Scope.Transient   // 'transient'
Scope.Singleton   // 'singleton'  (default)
Scope.Scoped      // 'scoped'
Scope.Request     // 'request'
```

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> CheckScope{Scope?}
  CheckScope -->|Singleton| GlobalCache[(Global instance cache)]
  CheckScope -->|Transient| New[Construct fresh]
  CheckScope -->|Scoped| ChildCache[(Child-container cache)]
  CheckScope -->|Request| ReqCache[(Per-request cache)]
  GlobalCache --> Return
  New --> Return
  ChildCache --> Return
  ReqCache --> Return
```

| Zakres        | Nowa instancja na …                                | Zastosowanie                                             |
| ------------- | -------------------------------------------------- | -------------------------------------------------------- |
| `Singleton`   | Kontener (jedna dla całej aplikacji)               | Serwisy bezstanowe, infrastruktura (logger, pula DB)     |
| `Transient`   | Wywołanie `resolve()` (za każdym razem)            | Lekkie obiekty wartości (value objects), buildery        |
| `Scoped`      | Zakres kontenera potomnego                         | Stan w ramach funkcji (feature), fabryki świadome żądań  |
| `Request`     | Zakres żądania                                     | Dane na żądanie — bieżący użytkownik, identyfikator żądania |

Domyślnym zakresem jest `Singleton`. Kolejność pierwszeństwa zakresów to: jawnie podane `scope` dostawcy >
metadane dekoratora klasy > opcje rejestracji (`useValue` zawsze zwraca
przekazaną wartość). Współbieżne asynchroniczne rozwiązywanie zależności partycjonuje oczekujące obietnice (promises) według
`(scopeId, registration)`, dzięki czemu różne zakresy nigdy nie współdzielą oczekujących obietnic.

## Singleton {#singleton}

Jedna instancja przez cały czas życia kontenera. Kontener zapisuje w pamięci podręcznej
wynik pierwszego wywołania `resolve()` i zwraca go przy każdym
kolejnym wywołaniu.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Kiedy używać**: serwisy bezstanowe, serwisy utrzymujące współdzieloną
infrastrukturę (pula, klient, rejestr), serwisy o kosztownej
konstrukcji.

**Kiedy unikać**: serwisy przechowujące stan konkretnego żądania (bieżący użytkownik,
uchwyt transakcji). Zamiast tego użyj zakresu `Request`.

## Transient {#transient}

Nowa instancja za każdym razem, gdy kontener rozwiązuje dany token.

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**Kiedy używać**: lekkie obiekty wartości (buildery, formatery,
krótkożyjące kalkulatory), których tworzenie jest tanie.

**Kiedy unikać**: serwisy alokujące zasoby (uchwyty plików,
gniazda sieciowe, duże pamięci podręczne). Każda instancja powoduje wyciek zasobów, o ile nie zostanie jawnie
zwolniona.

## Scoped {#scoped}

Jedna instancja na zakres kontenera potomnego. Służy do izolacji stanu dla
konkretnej funkcji (feature) lub procedury obsługi żądania.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

W codziennym kodzie Titan zakres `Scoped` pokrywa się z enkapsulacją na poziomie
modułu; zazwyczaj tę samą izolację można osiągnąć,
deklarując dostawcę w module będącym właścicielem zakresu i nie
eksportując go.

## Request {#request}

Jedna instancja na zakres żądania. Kontener tworzy zakres potomny
dla każdego żądania (zwykle dla każdego wywołania Netron); dostawcy w zakresie `Request`
żyją dokładnie tak długo, jak ten zakres.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**Kiedy używać**:
- Przechowywanie bieżącego użytkownika (ustawianego przez middleware uwierzytelniające, odczytywanego przez
  logikę biznesową).
- Przekazywanie kontekstu śledzenia (trace context) między procedurami obsługi w ramach jednego żądania.
- Uchwyty transakcji na poziomie żądania w modułach bazodanowych.

**Kiedy unikać**: współdzielona infrastruktura. Pula połączeń z bazą danych o zakresie `Request`
tworzyłaby nowe połączenie dla każdego żądania — czyli dokładnie to, czemu
pula ma zapobiegać.

## Mieszanie zakresów — zasada „węższy do szerszego” {#mixing-scopes--the-narrower-into-wider-rule}

Dostawca o szerszym zakresie **nie powinien** zależeć od dostawcy o węższym zakresie
(na przykład singleton wstrzykujący obiekt o zakresie żądania):

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

Dlaczego: singleton żyje przez cały czas działania aplikacji. Jeśli przechwyci
obiekt o zakresie żądania, ten obiekt przeżyje swój zakres, a kolejne
żądania zobaczą nieaktualne dane.

> **Uwaga dotycząca egzekwowania:** Chociaż `ScopeMismatchError` jest eksportowany z
> `@omnitron-dev/titan/nexus`, kontener obecnie **nie** wykrywa ani nie
> rzuca go w czasie wykonywania, gdy singleton zależy od dostawcy o zakresie żądania.
> Egzekwuj tę granicę podczas przeglądów kodu (code review) i testów.

Rozwiązanie: wstrzyknij *fabrykę*, która rozwiązuje węższy zakres na
żądanie, lub użyj `@Lazy` (zobacz [Tokeny](./tokens.md)).

## Czas życia według zakresu {#lifetime-by-scope}

| Zakres        | Tworzenie                     | Zwalnianie                                          |
| ------------- | ----------------------------- | --------------------------------------------------- |
| `Singleton`   | Pierwsze rozwiązanie          | `container.dispose()`                               |
| `Transient`   | Każde rozwiązanie             | Nigdy (odpowiedzialność wywołującego)               |
| `Scoped`      | Pierwsze rozwiązanie w zakresie | Zwalnianie zakresu potomnego                      |
| `Request`     | Pierwsze rozwiązanie w żądaniu | Koniec żądania                                     |

Instancje `Transient` nie są śledzone przez kontener. Jeśli
utrzymują zasoby, wywołujący musi je samodzielnie zwolnić.

## Antywzorce {#anti-patterns}

- **`Singleton` dla stanu żądania.** Łatwy do popełnienia błąd; zwykle
  rozwiązuje się go, opakowując stan w serwis wstrzykujący
  kontekst o zakresie `Request`.
- **`Transient` dla serwisów utrzymujących zasoby.** Każda instancja
  powoduje wyciek. Użyj `Singleton` lub jawnej puli zasobów.
- **`Request` dla bezstanowych kalkulatorów.** Marnotrawstwo — nowa
  instancja przy każdym żądaniu, bez żadnych korzyści.
