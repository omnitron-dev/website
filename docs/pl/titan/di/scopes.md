---
sidebar_position: 3
id: "pl/titan/di/scopes"
slug: "/pl/docs/titan/di/scopes"
title: "Zakresy"
description: "Transient, Singleton, Scoped, Request — jak Nexus decyduje, kiedy ponownie użyć instancji."
locale: "pl"
canonicalId: "titan/di/scopes"
canonicalSha256: "262ad769fe9bf46b"
---

# Zakresy {#scopes}

Zakres (scope) to odpowiedź kontenera na pytanie: „kiedy utworzyć nową instancję?”.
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

| Zakres        | Nowa instancja na…                                 | Zastosowanie                                                |
| ------------- | -------------------------------------------------- | ----------------------------------------------------------- |
| `Singleton`   | Kontener (jedna na całą aplikację)                 | Bezstanowe serwisy, infrastruktura (logger, pula DB)        |
| `Transient`   | Wywołanie `resolve()` (za każdym razem)            | Lekkie obiekty wartości, budownicze (buildery)              |
| `Scoped`      | Zakres kontenera potomnego                         | Stan dla danej funkcji, fabryki świadome żądania            |
| `Request`     | Zakres żądania                                     | Dane na żądanie — bieżący użytkownik, identyfikator żądania |

Domyślnym zakresem jest `Singleton`.

## Singleton {#singleton}

Jedna instancja przez cały czas życia kontenera. Kontener zapisuje
w pamięci podręcznej wynik pierwszego wywołania `resolve()` i zwraca go
przy każdym kolejnym wywołaniu.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Zastosowanie**: bezstanowe serwisy, serwisy przechowujące współdzieloną
infrastrukturę (pula połączeń, klient, rejestr), serwisy o kosztownej
konstrukcji.

**Unikaj przy**: serwisach przechowujących stan przypisany do żądania
(bieżący użytkownik, uchwyt transakcji). Zamiast tego użyj `Request`.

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

**Zastosowanie**: lekkie obiekty wartości (budownicze, formatery,
krótkożyciowe kalkulatory), w przypadku których tworzenie instancji jest tanie.

**Unikaj przy**: serwisach alokujących zasoby (uchwyty plików,
gniazda sieciowe, duże pamięci podręczne). Każda instancja wycieka,
jeśli nie zostanie jawnie zwolniona.

## Scoped {#scoped}

Jedna instancja na zakres kontenera potomnego. Służy do izolowania stanu
dla określonej funkcji lub procedury obsługi żądania.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

W codziennym kodzie Titan zakres `Scoped` pokrywa się z enkapsulacją
na poziomie modułu; zazwyczaj można uzyskać taką samą izolację,
deklarując dostawcę w module będącym właścicielem zakresu i nie
eksportując go.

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
- Przechowywanie bieżącego użytkownika (ustawianego przez middleware uwierzytelniania, odczytywanego przez logikę biznesową).
- Przekazywanie kontekstu śledzenia (trace context) między procedurami obsługi w ramach jednego żądania.
- Uchwyty transakcji na żądanie w modułach bazodanowych.

**Unikaj przy**: współdzielonej infrastrukturze. Pula bazodanowa
w zakresie `Request` tworzyłaby nowe połączenie dla każdego żądania —
dokładnie temu, czemu pula ma zapobiegać.

## Mieszanie zakresów — reguła „węższy do szerszego” {#mixing-scopes--the-narrower-into-wider-rule}

Dostawca o szerszym zakresie **nie może** zależeć od dostawcy o węższym
zakresie. Powoduje to błąd `ScopeMismatchError`:

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — invalid
}
```

Dlaczego: singleton żyje przez cały czas działania aplikacji. Jeśli
przechwyci obiekt z zakresu żądania, obiekt ten przeżyje swój zakres.
Kolejne żądania będą widzieć nieaktualne dane.

Rozwiązanie: wstrzyknij *fabrykę*, która rozwiązuje węższy zakres na
żądanie, lub użyj `Lazy` (zobacz [Tokeny](./tokens.md)).

## Czas życia według zakresu {#lifetime-by-scope}

| Zakres        | Utworzenie                      | Zwalnianie                            |
| ------------- | ------------------------------- | ------------------------------------- |
| `Singleton`   | Pierwsze rozwiązanie            | `container.dispose()`                 |
| `Transient`   | Każde rozwiązanie               | Nigdy (odpowiedzialność wywołującego) |
| `Scoped`      | Pierwsze rozwiązanie w zakresie | Zniszczenie zakresu potomnego         |
| `Request`     | Pierwsze rozwiązanie w żądaniu  | Koniec żądania                        |

Instancje `Transient` nie są śledzone przez kontener. Jeśli
przechowują zasoby, wywołujący musi je zwolnić.

## Antywzorce {#anti-patterns}

- **`Singleton` dla stanu przypisanego do żądania.** Częsty błąd; zazwyczaj
  naprawiany przez opakowanie stanu w serwis, który wstrzykuje kontekst
  w zakresie `Request`.
- **`Transient` dla serwisów przechowujących zasoby.** Każda instancja
  wycieka. Użyj zakresu `Singleton` lub jawnego pulowania.
- **`Request` dla bezstanowych kalkulatorów.** Marnotrawstwo — nowa
  instancja dla każdego żądania, bez żadnych korzyści.
