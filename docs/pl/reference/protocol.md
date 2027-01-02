---
id: "pl/reference/protocol"
slug: "/pl/docs/reference/protocol"
title: "Protokół i prymitywy HTTP"
description: "Współdzielone kontrakty sieciowe i mechanizmy HTTP używane przez serwer oraz klientów przeglądarkowych."
locale: "pl"
canonicalId: "reference/protocol"
canonicalSha256: "6dfa8bfe430381a2"
---

# Protokół i prymitywy HTTP {#protocol-and-http-primitives}

Dwa pakiety zawierają definicje współdzielone przez serwer Titan oraz klienta przeglądarkowego. Większość aplikacji korzysta z wysokopoziomowych interfejsów API [serwera](../titan/netron.md) i [klienta](../frontend/netron/browser.md). Pakiety te są istotne przy budowaniu adaptera, inspekcji kontraktu sieciowego lub diagnozowaniu problemów z kompatybilnością.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Rodzina eksportów | Przeznaczenie |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Typowane kontrakty usług stanowiące pojedyncze źródło prawdy, współdzielone między `@Service(...)`, `netron-browser` i `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Generowanie identyfikatorów oraz ich limit w warstwie sieciowej |
| `Definition`, `Reference` | Definicje usług i zdalne referencje |
| `ServiceContract`, `ServiceMetadata`, `ServiceMetadataWithContract`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Współdzielone typy opisujące usługi |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Konstrukcja pakietów, kody operacji i rodzaje strumieni |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Jawne nazwy zadań sieciowych współdzielone między węzłami Titan a przeglądarkowymi, dzięki czemu zminifikowane kompilacje zachowują nazwy routingu |
| `RemoteSubscriptions` | Współdzielony koordynator subskrypcji dla pojedynczego połączenia, używany przez `RemotePeer` w Titan oraz `WebSocketPeer` w przeglądarce: łączy współbieżnych odbiorców w jedno zdalne `subscribe`, potwierdza przychodzące pakiety `emit` docierające przed akceptacją i kolejkuje do `1000` oczekujących zdarzeń (`maxQueued`) w celu ich uporządkowanego odtworzenia, odrzuca zakolejkowane zdarzenia w razie odmowy, kieruje błędy odtwarzania do `onReplayError` oraz czyści/odrzuca oczekujące operacje po rozłączeniu |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Taksonomia błędów, dekodowanie odpowiedzi błędów HTTP oraz funkcje pomocnicze opóźnienia `Retry-After` współdzielone przez obie strony |
| `TitanError`, `AggregateError`, `ErrorPool` | Ustrukturyzowane błędy (`TitanError.responseStatus` przechowuje surowy status transportowy HTTP oddzielnie od zmapowanego `httpStatus`, z wyłączeniem kopert sieciowych RPC) |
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

Pakiet nie ma żadnych zależności uruchomieniowych. Jest to coś więcej niż zbiór stałych liczbowych: współdzielone są również definicje usług, struktury pakietów oraz hierarchia błędów. Dokładną listę eksportów w bieżącym drzewie źródeł znajdziesz w [indeksie API](./api-index.mdx).

Zgodny pakiet nie ustanawia uwierzytelnienia ani nie waliduje ładunku biznesowego. Utrzymuj te aspekty w ramach ich udokumentowanych granic. Nie przypisuj prywatnych znaczeń istniejącym kodom operacji; każde rozszerzenie protokołu musi być uzgodnione przez obie strony.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Eksport | Odpowiedzialność |
| --- | --- |
| `HttpCacheManager` | Współdzielone mechanizmy pamięci podręcznej HTTP: generacja `scope` rotowana przy `clear()`, łączenie równoległych żądań (single-flight coalescing) w `getShared()` dopasowane do polityki ze strażnikiem żywotności `canContinue`, `captureEntry()`, eksmisja w kolejności zapisu według `maxEntries` + `maxSizeBytes` (z pominięciem pojedynczych zbyt dużych wpisów) oraz odłączanie unieważnianych żądań w trakcie wykonywania |
| `RetryManager` | Ponowienia i wyłącznik automatyczny (circuit breaker) z oknem kroczącym: wymaga `idempotent: true` zarówno dla HTTP `429`, jak i dla `408`, `5xx`, resetów połączenia oraz przekroczeń czasu (z poszanowaniem `retryDelayFloorMs` do wartości `maxDelay` i `2_147_483_647` ms), waliduje granice timerów za pomocą `RangeError`, izoluje wyjątki obserwatorów oraz zabezpiecza próby w stanie half-open |
| `QueryBuilder` | Płynna konfiguracja zapytań: tworzy migawki opcji i klonuje `methodInput` na potrzeby ponowień lub odświeżeń `.background(interval)`, odrzuca połączenie `.optimistic()` + `.background()`, ogranicza zakres `.dedupe(intentId)` do kombinacji transport/zakres-cache/usługa/metoda/intencja/tryb-optymistyczny (nigdy nie deduplikując zapisów optymistycznych wyłącznie po kluczu pamięci podręcznej) i stosuje `.invalidateOn(tags)` po sukcesie |
| `ConfigurableProxy` | Płynna konfiguracja żądań wokół obiektu wykonawczego (executor) |
| `IHttpRequestExecutor` | Kontrakt adaptera do wykonywania skonfigurowanego żądania |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Typy żądań współdzielone przez adaptery |
| `HttpCoreLogger` | Minimalny kontrakt logowania |

Do typów towarzyszących należą `CacheOptions`, `CacheStats`, `RetryOptions`, `RetryStats`, `CircuitBreakerOptions` oraz `QueryOptions` (zwróć uwagę, że pole `QueryOptions.customMiddleware` jest zadeklarowane w typie, ale nie jest zaimplementowane w środowisku uruchomieniowym w wersji `v0.4.49`). Ten punkt wejścia nie eksportuje `RequestBatcher`.

Jeśli nie implementujesz własnego obiektu wykonawczego, preferuj [interfejs HTTP klienta przeglądarkowego](../frontend/netron/browser.md). Jasno określ odpowiedzialność za unieważnianie pamięci podręcznej, anulowanie i zwalnianie zasobów. Ponawiaj żądania wywołujące efekty uboczne wyłącznie wtedy, gdy pozwala na to kontrakt idempotentności danej operacji.

## Świadoma aktualizacja serwera i klienta {#upgrade-server-and-client-deliberately}

Przypinaj wersje zależności aplikacji i zachowuj plik blokady (lockfile). Kompiluj kod względem docelowego kontraktu, a następnie przetestuj rzeczywiste wywołanie oraz pełny cykl obsługi błędu. Już wdrożeni klienci nie otrzymują nowego kontraktu po przebudowaniu serwera. Zobacz dokumentację dotyczącą [kompatybilności](./compatibility.md) oraz [serializacji](../titan/netron/serialization.md).
