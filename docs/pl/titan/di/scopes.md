---
sidebar_position: 3
id: "pl/titan/di/scopes"
slug: "/pl/docs/titan/di/scopes"
title: "Zakresy"
description: "Transient, Singleton, Scoped, Request — jak Nexus decyduje, kiedy ponownie użyć instancji."
locale: "pl"
canonicalId: "titan/di/scopes"
canonicalSha256: "988d770355a2a23a"
---

# Zakresy {#scopes}

Zakres (scope) to odpowiedź kontenera na pytanie „kiedy utworzyć nową instancję?”.
Nexus udostępnia cztery:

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
| `Singleton`   | Kontener (jedna na całą aplikację)                 | Bezstanowe serwisy, infrastruktura (logger, pula DB)     |
| `Transient`   | Wywołanie `resolve()` (za każdym razem)            | Lekkie obiekty wartości (value objects), buildery        |
| `Scoped`      | Zakres kontenera potomnego                         | Stan per funkcja (feature), fabryki świadome żądania     |
| `Request`     | Zakres żądania                                     | Dane per żądanie — bieżący użytkownik, ID żądania        |

Domyślnym zakresem jest `Singleton`.

## Singleton {#singleton}

Jedna instancja przez cały czas życia kontenera. Kontener buforuje
wynik pierwszego wywołania `resolve()` i zwraca go przy każdym
kolejnym wywołaniu.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Zastosowanie**: serwisy bezstanowe, serwisy utrzymujące współdzieloną
infrastrukturę (pula połączeń, klient, rejestr), serwisy o kosztownym
tworzeniu.

**Unikaj w przypadku**: serwisów przechowujących stan per żądanie (bieżący
użytkownik, uchwyt transakcji). Zamiast tego użyj `Request`.

## Transient {#transient}

Nowa instancja za każdym razem, gdy kontener rozwiązuje token.

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**Zastosowanie**: lekkie obiekty wartości (buildery, formatery,
krótkotrwałe kalkulatory), których tworzenie jest tanie.

**Unikaj w przypadku**: serwisów alokujących zasoby (uchwyty plików,
gniazda sieciowe, duże pamięci podręczne). Każda instancja powoduje
wyciek zasobów, jeśli nie zostanie jawnie zwolniona.

## Scoped {#scoped}

Jedna instancja na zakres kontenera potomnego. Służy do izolacji stanu
dla danej funkcji (feature) lub procedury obsługi żądania.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

W codziennym kodzie Titan zakres `Scoped` pokrywa się z enkapsulacją
na poziomie modułu; zazwyczaj taką samą izolację można osiągnąć,
deklarując dostawcę (provider) w module będącym właścicielem zakresu
i nie eksportując go.

## Request {#request}

Jedna instancja na zakres żądania. Kontener tworzy zakres potomny
dla każdego żądania (zazwyczaj na wywołanie Netron); dostawcy w zakresie
`Request` żyją dokładnie tak długo, jak ten zakres.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**Zastosowanie**:
- Przechowywanie bieżącego użytkownika (ustawianego przez middleware
  uwierzytelniania, odczytywanego przez logikę biznesową).
- Przekazywanie kontekstu śledzenia (trace context) między handlerami
  w obrębie jednego żądania.
- Uchwyty transakcji per żądanie w modułach bazodanowych.

**Unikaj w przypadku**: współdzielonej infrastruktury. Pula połączeń
bazodanowych w zakresie `Request` tworzyłaby nowe połączenie dla każdego
żądania — dokładnie temu pula ma zapobiegać.

## Mieszanie zakresów — zasada „węższy w szerszym” {#mixing-scopes--the-narrower-into-wider-rule}

Dostawca o szerszym zakresie **nie powinien** zależeć od dostawcy
o węższym zakresie (na przykład singleton wstrzykujący obiekt
o zakresie żądania):

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

Dlaczego: singleton żyje przez cały czas działania aplikacji. Jeśli
przechwyci obiekt o zakresie żądania, ten obiekt przeżyje swój zakres,
a kolejne żądania zobaczą nieaktualne dane.

> **Uwaga dotycząca egzekwowania:** Mimo że `ScopeMismatchError` jest
> eksportowany z `@omnitron-dev/titan/nexus`, kontener **nie** wykrywa ani
> nie rzuca tego błędu w czasie wykonania, gdy singleton zależy od
> dostawcy o zakresie żądania. Egzekwuj tę granicę podczas przeglądów
> kodu i w testach.

Rozwiązanie: wstrzyknij *fabrykę*, która rozwiązuje węższy zakres na
żądanie, lub użyj `@Lazy` (zob. [Tokeny](./tokens.md)).

## Czas życia według zakresu {#lifetime-by-scope}

| Zakres        | Tworzenie                         | Zwalnianie                                          |
| ------------- | --------------------------------- | --------------------------------------------------- |
| `Singleton`   | Pierwsze rozwiązanie              | `container.dispose()`                               |
| `Transient`   | Każde rozwiązanie                 | Nigdy (odpowiedzialność wywołującego)               |
| `Scoped`      | Pierwsze rozwiązanie w zakresie   | Zwolnienie zakresu potomnego                        |
| `Request`     | Pierwsze rozwiązanie w żądaniu    | Koniec żądania                                      |

Instancje `Transient` nie są śledzone przez kontener. Jeśli
przechowują zasoby, za ich zwolnienie odpowiada wywołujący.

## Antywzorce {#anti-patterns}

- **`Singleton` dla stanu per żądanie.** Łatwy do popełnienia błąd;
  zazwyczaj rozwiązuje się go przez opakowanie stanu w serwis
  wstrzykujący kontekst o zakresie `Request`.
- **`Transient` dla serwisów utrzymujących zasoby.** Każda instancja
  powoduje wyciek. Użyj `Singleton` lub jawnej puli zasobów.
- **`Request` dla bezstanowych kalkulatorów.** Marnotrawstwo — nowa
  instancja dla każdego żądania, bez żadnych korzyści.
