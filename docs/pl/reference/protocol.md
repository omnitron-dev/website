---
id: "pl/reference/protocol"
slug: "/pl/docs/reference/protocol"
title: "Protokół i prymitywy HTTP"
description: "Współdzielone kontrakty sieciowe oraz mechanizmy HTTP używane przez serwer i klientów przeglądarkowych."
locale: "pl"
canonicalId: "reference/protocol"
canonicalSha256: "1bb7f4f1c3ab49e9"
---

# Protokół i prymitywy HTTP {#protocol-and-http-primitives}

Dwa pakiety przechowują definicje współdzielone przez Titan i klienta przeglądarkowego.
Większość aplikacji korzysta z wysokopoziomowych interfejsów API
[serwera](../titan/netron.md) i [klienta](../frontend/netron/browser.md).
Pakiety te mają znaczenie przy budowaniu adaptera, inspekcji kontraktu
sieciowego lub diagnozowaniu kompatybilności.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Rodzina eksportów | Przeznaczenie |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Typowane kontrakty usług będące pojedynczym źródłem prawdy, współdzielone między `@Service(...)`, `netron-browser` i `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Generowanie identyfikatorów oraz ich limit przesyłowy |
| `Definition`, `Reference` | Definicje usług i zdalne referencje |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Współdzielone typy opisujące usługi |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Konstrukcja pakietów, kody operacji i rodzaje strumieni |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Jawne nazwy zadań sieciowych współdzielone między węzłami Titan i przeglądarkowymi, dzięki czemu zminifikowane buildy zachowują nazwy routingu |
| `RemoteSubscriptions` | Współdzielony koordynator subskrypcji na poziomie połączenia używany przez `RemotePeer` w Titan i `WebSocketPeer` w przeglądarce: scala współbieżne nasłuchiwacze w jedno zdalne `subscribe`, potwierdza przychodzące pakiety `emit` docierające przed akceptacją i kolejkuje do `1000` oczekujących zdarzeń (`maxQueued`) do uporządkowanego odtworzenia, odrzuca zakolejkowane zdarzenia w razie odmowy, kieruje błędy odtwarzania do `onReplayError` oraz czyści/odrzuca oczekujące operacje przy rozłączeniu |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Taksonomia błędów, dekodowanie odpowiedzi błędów HTTP oraz funkcje pomocnicze opóźnienia `Retry-After` współdzielone przez obie strony |
| `TitanError`, `AggregateError`, `ErrorPool` | Ustrukturyzowane błędy (`TitanError.responseStatus` zachowuje surowy status transportu HTTP oddzielnie od zmapowanego `httpStatus`, z wyłączeniem z kopert sieciowych RPC) |
| `createError`, `ensureError`, `isErrorCode` | Tworzenie i zawężanie typów błędów |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Klasyfikacja dla wywołujących i warstw transportu |
| `getErrorName`, `getDefaultMessage` | Stabilne nazwy i domyślne opisy |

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

Pakiet nie ma żadnych zależności uruchomieniowych. Jest czymś więcej niż zbiorem
stałych liczbowych: współdzielone są również definicje usług, struktury pakietów oraz hierarchia błędów.
Sprawdź [indeks API](./api-index.mdx), aby zobaczyć dokładne eksporty
w bieżącym drzewie kodu źródłowego.

Zgodny pakiet nie ustanawia uwierzytelnienia ani nie waliduje
ładunku biznesowego. Utrzymuj te kwestie w ich udokumentowanych granicach.
Nie nadawaj prywatnych znaczeń istniejącemu kodowi operacji; oba węzły
muszą uzgodnić każde rozszerzenie protokołu.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Eksport | Odpowiedzialność |
| --- | --- |
| `HttpCacheManager` | Współdzielone mechanizmy pamięci podręcznej HTTP: generacyjny `scope` rotowany przy `clear()`, łączenie żądań single-flight w `getShared()` dopasowane do polityki ze strażnikiem żywotności `canContinue`, `captureEntry()`, usuwanie według kolejności zapisu na podstawie `maxEntries` + `maxSizeBytes` (z pominięciem pojedynczych zbyt dużych wpisów) oraz odłączanie unieważniania w trakcie wykonywania |
| `RetryManager` | Ponowienia prób i wyłącznik automatyczny (circuit breaker) z oknem kroczącym: wymaga `idempotent: true` dla HTTP `429`, a także `408`, `5xx`, resetów połączenia i przekroczeń limitu czasu (respektując `retryDelayFloorMs` do `maxDelay` i `2_147_483_647` ms), waliduje granice timerów za pomocą `RangeError`, izoluje wyjątki obserwatorów oraz odgradza próby w stanie half-open |
| `QueryBuilder` | Płynna konfiguracja zapytań: wykonuje migawki opcji i klonuje `methodInput` na potrzeby ponowień lub odświeżeń `.background(interval)`, odrzuca połączenie `.optimistic()` + `.background()`, ogranicza zakres `.dedupe(intentId)` do transport/cache-scope/service/method/intent/optimistic (nigdy nie deduplikując zapisów optymistycznych wyłącznie po kluczu pamięci podręcznej) oraz stosuje `.invalidateOn(tags)` po powodzeniu |
| `ConfigurableProxy` | Płynna konfiguracja żądań opakowująca egzekutor |
| `IHttpRequestExecutor` | Kontrakt adaptera do wykonywania skonfigurowanego żądania |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Typy żądań współdzielone przez adaptery |
| `HttpCoreLogger` | Minimalny kontrakt logowania |

Typy towarzyszące obejmują `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` oraz `QueryOptions`.
Ten punkt wejścia nie eksportuje `RequestBatcher`.

Preferuj [interfejs HTTP klienta przeglądarkowego](../frontend/netron/browser.md),
chyba że implementujesz własny egzekutor. Określ własność dla unieważniania
pamięci podręcznej, anulowania i zwalniania zasobów. Ponawiaj żądanie wywołujące efekty uboczne
tylko wtedy, gdy zezwala na to kontrakt idempotentności operacji.

## Świadomie aktualizuj serwer i klienta {#upgrade-server-and-client-deliberately}

Przypinaj zależności aplikacji i zachowuj plik blokady (lockfile). Kompiluj względem
docelowego kontraktu, a następnie przetestuj rzeczywiste wywołanie oraz pełny obieg błędu.
Wdrożeni już klienci nie uzyskują nowego kontraktu po przebudowaniu
serwera. Zobacz [kompatybilność](./compatibility.md) oraz
[serializację](../titan/netron/serialization.md).
