---
id: "pl/reference/protocol"
slug: "/pl/docs/reference/protocol"
title: "Protokół i prymitywy HTTP"
description: "Współdzielone kontrakty komunikacyjne i mechanizmy HTTP używane przez serwer oraz klientów przeglądarkowych."
locale: "pl"
canonicalId: "reference/protocol"
canonicalSha256: "7cc203fda4d30f8c"
---

# Protokół i prymitywy HTTP {#protocol-and-http-primitives}

Dwa pakiety przechowują definicje współdzielone przez Titan i klienta przeglądarkowego.
Większość aplikacji korzysta z wysokopoziomowych API
[serwera](../titan/netron.md) oraz [klienta](../frontend/netron/browser.md).
Pakiety te są istotne podczas tworzenia adaptera, inspekcji kontraktu
przesyłu danych lub diagnozowania kompatybilności.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Rodzina eksportów | Przeznaczenie |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Typowane kontrakty usług stanowiące pojedyncze źródło prawdy, współdzielone między `@Service(...)`, `netron-browser` i `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Generowanie identyfikatorów oraz ich limit przesyłowy |
| `Definition`, `Reference` | Definicje usług i zdalne referencje |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Współdzielone typy opisujące usługi |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Konstrukcja pakietów, kody operacji i rodzaje strumieni |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError` | Taksonomia błędów oraz dekodowanie odpowiedzi błędów HTTP współdzielone przez obie strony |
| `TitanError`, `AggregateError`, `ErrorPool` | Błędy strukturalne |
| `createError`, `ensureError`, `isErrorCode` | Tworzenie błędów i zawężanie typów |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Klasyfikacja dla wywołujących i warstw transportowych |
| `getErrorName`, `getDefaultMessage` | Stabilne nazwy i opisy zapasowe |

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

Pakiet nie ma żadnych zależności uruchomieniowych. Jest czymś więcej niż zestawem stałych
liczbowych: współdzielone są również definicje usług, struktury pakietów oraz hierarchia
błędów. Sprawdź [indeks API](./api-index.mdx), aby zobaczyć dokładne eksporty
w bieżącym drzewie źródeł.

Zgodny pakiet nie ustanawia uwierzytelniania ani nie waliduje ładunku
biznesowego. Zachowaj te kwestie w ich udokumentowanych granicach.
Nie przypisuj prywatnych znaczeń istniejącemu kodowi operacji; obie strony
muszą uzgodnić wszelkie rozszerzenia protokołu.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Eksport | Odpowiedzialność |
| --- | --- |
| `HttpCacheManager` | Współdzielone mechanizmy pamięci podręcznej HTTP |
| `RetryManager` | Ponawianie żądań i działanie wyłącznika obwodu (circuit breaker) |
| `QueryBuilder` | Konfiguracja zapytań |
| `ConfigurableProxy` | Płynna konfiguracja żądań wokół wykonawcy |
| `IHttpRequestExecutor` | Kontrakt adaptera do wykonywania skonfigurowanego żądania |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Typy żądań współdzielone przez adaptery |
| `HttpCoreLogger` | Minimalny kontrakt logowania |

Towarzyszące typy obejmują `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` oraz `QueryOptions`.
Ten punkt wejścia nie eksportuje `RequestBatcher`.

Preferuj [interfejs HTTP klienta przeglądarkowego](../frontend/netron/browser.md),
chyba że implementujesz wykonawcę. Określ odpowiedzialność za unieważnianie
pamięci podręcznej, anulowanie i zwalnianie zasobów. Ponawiaj żądanie wywołujące
efekty uboczne tylko wtedy, gdy zezwala na to kontrakt idempotentności operacji.

## Świadomie aktualizuj serwer i klienta {#upgrade-server-and-client-deliberately}

Przypnij zależności aplikacji i zachowaj plik blokady (lockfile). Kompiluj względem
docelowego kontraktu, a następnie przetestuj rzeczywiste wywołanie oraz pełny obieg
błędu. Już wdrożeni klienci nie uzyskują nowego kontraktu po ponownym
zbudowaniu serwera. Zobacz [kompatybilność](./compatibility.md) oraz
[serializację](../titan/netron/serialization.md).
