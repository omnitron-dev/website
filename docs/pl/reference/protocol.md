---
id: "pl/reference/protocol"
slug: "/pl/docs/reference/protocol"
title: "Protokół i prymitywy HTTP"
description: "Współdzielone kontrakty sieciowe i mechanizmy HTTP używane przez serwer oraz klientów przeglądarkowych."
locale: "pl"
canonicalId: "reference/protocol"
canonicalSha256: "f1cf1144d9b74335"
---

# Protokół i prymitywy HTTP {#protocol-and-http-primitives}

Dwa pakiety zawierają definicje współdzielone przez framework Titan i klienta przeglądarkowego.
Większość aplikacji korzysta z wysokopoziomowych interfejsów API
[serwera](../titan/netron.md) oraz [klienta](../frontend/netron/browser.md).
Pakiety te są istotne przy budowaniu adaptera, inspekcji kontraktu
sieciowego lub diagnozowaniu kompatybilności.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Rodzina eksportów | Przeznaczenie |
| --- | --- |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Generowanie identyfikatorów i ich limit w protokole sieciowym |
| `Definition`, `Reference` | Definicje usług i zdalne referencje |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Współdzielone typy opisu usług |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Konstrukcja pakietów, kody operacji i rodzaje strumieni |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA` | Taksonomia błędów współdzielona przez obie strony |
| `TitanError`, `AggregateError`, `ErrorPool` | Ustrukturyzowane błędy |
| `createError`, `ensureError`, `isErrorCode` | Tworzenie i zawężanie typów błędów |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Klasyfikacja dla wywołujących i warstw transportowych |
| `getErrorName`, `getDefaultMessage` | Stabilne nazwy i domyślne opisy |

Pakiet nie ma żadnych zależności uruchomieniowych. To coś więcej niż zestaw
stałych liczbowych: współdzielone są również definicje usług, struktury
pakietów oraz hierarchia błędów. Dokładne eksporty w bieżącym drzewie
źródeł sprawdzisz w [indeksie API](./api-index.mdx).

Zgodny pakiet nie ustanawia uwierzytelniania ani nie waliduje ładunku
biznesowego. Utrzymuj te odpowiedzialności w ich udokumentowanych granicach.
Nie przypisuj prywatnych znaczeń istniejącym kodom operacji; obie strony
muszą uzgodnić każde rozszerzenie protokołu.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Eksport | Odpowiedzialność |
| --- | --- |
| `HttpCacheManager` | Współdzielone mechanizmy pamięci podręcznej HTTP |
| `RetryManager` | Ponowne próby i zachowanie wyłącznika automatycznego (circuit breaker) |
| `QueryBuilder` | Konfiguracja zapytań |
| `ConfigurableProxy` | Płynna konfiguracja żądań wokół wykonawcy |
| `IHttpRequestExecutor` | Kontrakt adaptera do wykonywania skonfigurowanego żądania |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Typy żądań współdzielone przez adaptery |
| `HttpCoreLogger` | Minimalny kontrakt logowania |

Towarzyszące typy obejmują `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` oraz `QueryOptions`.
Ten punkt wejścia nie eksportuje `RequestBatcher`.

Preferuj [interfejs HTTP klienta przeglądarkowego](../frontend/netron/browser.md),
chyba że implementujesz własnego wykonawcę. Określ odpowiedzialność za
unieważnianie pamięci podręcznej, anulowanie i zwalnianie zasobów. Ponawiaj
żądanie wywołujące efekty uboczne tylko wtedy, gdy zezwala na to kontrakt
idempotentności danej operacji.

## Aktualizuj serwer i klienta w sposób przemyślany {#upgrade-server-and-client-deliberately}

Przypnij zależności aplikacji i zachowaj plik blokady (`lockfile`). Kompiluj
względem zamierzonego kontraktu, a następnie przetestuj rzeczywiste wywołanie
oraz pełną obsługę błędu w obie strony. Wdrożeni już klienci nie otrzymują
nowego kontraktu po przebudowaniu serwera. Zobacz [kompatybilność](./compatibility.md)
oraz [serializację](../titan/netron/serialization.md).
