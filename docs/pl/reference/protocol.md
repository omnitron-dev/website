---
id: "pl/reference/protocol"
slug: "/pl/docs/reference/protocol"
title: "Protokół i prymitywy HTTP"
description: "Współdzielone kontrakty sieciowe i mechanizmy HTTP używane przez serwer oraz klientów przeglądarkowych."
locale: "pl"
canonicalId: "reference/protocol"
canonicalSha256: "037e958a378e5b0c"
---

# Protokół i prymitywy HTTP {#protocol-and-http-primitives}

Dwa pakiety przechowują definicje współdzielone przez Titan i klienta przeglądarkowego. Większość aplikacji korzysta z wyższopoziomowych interfejsów API [serwera](../titan/netron.md) oraz [klienta](../frontend/netron/browser.md). Pakiety te mają znaczenie podczas budowania adaptera, analizowania kontraktu sieciowego lub diagnozowania zgodności.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Grupa eksportów | Przeznaczenie |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Typowane kontrakty usług będące jedynym źródłem prawdy, współdzielone między `@Service(...)`, `netron-browser` i `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Generowanie identyfikatorów i ich limit w protokole sieciowym |
| `Definition`, `Reference` | Definicje usług i zdalne referencje |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Współdzielone typy opisu usług |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Konstruowanie pakietów, kody operacji oraz rodzaje strumieni |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Taksonomia błędów, dekodowanie odpowiedzi błędów HTTP oraz funkcje pomocnicze opóźnienia `Retry-After` współdzielone przez obie strony |
| `TitanError`, `AggregateError`, `ErrorPool` | Ustrukturyzowane błędy (`TitanError.responseStatus` zachowuje surowy status transportu HTTP oddzielnie od zmapowanego `httpStatus`, z wyłączeniem z kopert sieciowych RPC) |
| `createError`, `ensureError`, `isErrorCode` | Tworzenie i zawężanie typów błędów |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Klasyfikacja dla wywołujących i warstw transportu |
| `getErrorName`, `getDefaultMessage` | Stabilne nazwy i domyślne opisy awaryjne |

```typescript
import {
  ServiceDescriptor,
  Packet,
  createPacket,
  TYPE_CALL,
  decodeHttpError,
} from '@omnitron-dev/netron-protocol';

interface Catalog {
  read(id: string): Promise<string>;
}

export const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');
export const callPacket = createPacket(
  Packet.nextId(),
  1, // PacketImpulse: 1 = request, 0 = response
  TYPE_CALL,
  { service: CatalogDesc.qualifiedName },
);
export const decoded = decodeHttpError(404, { code: 404, message: 'Not found' });
```

Pakiet nie ma żadnych zależności uruchomieniowych. Jest czymś więcej niż zestawem stałych liczbowych: współdzielone są również definicje usług, struktury pakietów oraz hierarchia błędów. Dokładną listę eksportów w bieżącym drzewie źródeł znajdziesz w [indeksie API](./api-index.mdx).

Zgodny pakiet nie zapewnia uwierzytelniania ani nie waliduje ładunku biznesowego. Utrzymuj te aspekty w ich udokumentowanych granicach. Nie przypisuj prywatnych znaczeń istniejącym kodom operacji; obie strony muszą uzgodnić każde rozszerzenie protokołu.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Eksport | Odpowiedzialność |
| --- | --- |
| `HttpCacheManager` | Współdzielony mechanizm pamięci podręcznej HTTP: generacja `scope` rotowana przy `clear()`, łączenie równoległych żądań (single-flight coalescing) w `getShared()` dopasowane do polityki ze strażnikiem żywotności `canContinue`, `captureEntry()`, usuwanie według kolejności zapisu na podstawie `maxEntries` + `maxSizeBytes` (z pominięciem pojedynczych zbyt dużych wpisów) oraz odłączanie unieważniania w trakcie wykonywania |
| `RetryManager` | Ponowne próby i wyłącznik obwodu (circuit breaker) z kroczącym oknem: wymaga `idempotent: true` dla HTTP `429`, a także `408`, `5xx`, resetów i przekroczeń czasu (respektując `retryDelayFloorMs` aż do `maxDelay` i `2_147_483_647` ms), waliduje granice timerów za pomocą `RangeError`, izoluje wyjątki obserwatorów oraz odgradza próby w stanie half-open |
| `QueryBuilder` | Płynna konfiguracja zapytań: tworzy migawki opcji i klonuje `methodInput` na potrzeby ponownych prób lub odświeżeń `.background(interval)`, odrzuca połączenie `.optimistic()` + `.background()`, ogranicza zakres `.dedupe(intentId)` do transport/cache-scope/service/method/intent/optimistic (nigdy nie deduplikując optymistycznych zapisów wyłącznie po kluczu pamięci podręcznej) oraz stosuje `.invalidateOn(tags)` po sukcesie |
| `ConfigurableProxy` | Płynna konfiguracja żądań wokół obiektu wykonawczego |
| `IHttpRequestExecutor` | Kontrakt adaptera do wykonywania skonfigurowanego żądania |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Typy żądań współdzielone przez adaptery |
| `HttpCoreLogger` | Minimalny kontrakt logowania |

Towarzyszące typy obejmują `CacheOptions`, `CacheStats`, `RetryOptions`, `RetryStats`, `CircuitBreakerOptions` oraz `QueryOptions`. Ten punkt wejścia nie eksportuje `RequestBatcher`.

Preferuj [interfejs HTTP klienta przeglądarkowego](../frontend/netron/browser.md), chyba że implementujesz własny obiekt wykonawczy (executor). Określ odpowiedzialność za unieważnianie pamięci podręcznej, anulowanie i zwalnianie zasobów. Ponawiaj żądanie wywołujące efekty uboczne tylko wtedy, gdy pozwala na to kontrakt idempotentności operacji.

## Świadome aktualizowanie serwera i klienta {#upgrade-server-and-client-deliberately}

Przypinaj wersje zależności aplikacji i zachowuj plik blokady (lockfile). Kompiluj względem docelowego kontraktu, a następnie przetestuj rzeczywiste wywołanie oraz pełny obieg błędu. Wdrożeni już klienci nie uzyskują nowego kontraktu w momencie przebudowy serwera. Zobacz [zgodność](./compatibility.md) oraz [serializację](../titan/netron/serialization.md).
