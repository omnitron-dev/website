---
id: "de/reference/protocol"
slug: "/de/docs/reference/protocol"
title: "Protokoll- und HTTP-Primitive"
description: "Gemeinsame Wire-Verträge und HTTP-Mechanismen für Server- und Browser-Clients."
locale: "de"
canonicalId: "reference/protocol"
canonicalSha256: "037e958a378e5b0c"
---

# Protokoll- und HTTP-Primitive {#protocol-and-http-primitives}

Zwei Pakete enthalten Definitionen, die von Titan und dem Browser-Client gemeinsam genutzt werden.
Die meisten Anwendungen verwenden die übergeordneten
[Server](../titan/netron.md)- und [Client](../frontend/netron/browser.md)-APIs.
Diese Pakete sind relevant, wenn Sie einen Adapter entwickeln, den Wire-Vertrag
inspizieren oder Kompatibilitätsprobleme diagnostizieren.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Exportfamilie | Zweck |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Typisierte Service-Verträge als Single Source of Truth, gemeinsam genutzt von `@Service(...)`, `netron-browser` und `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | ID-Generierung und ihr Wire-Limit |
| `Definition`, `Reference` | Service-Definitionen und Remote-Referenzen |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Gemeinsame Typen zur Service-Beschreibung |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Paketkonstruktion, Operationscodes und Stream-Arten |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Fehlertaxonomie, Dekodierung von HTTP-Fehlerantworten und `Retry-After`-Verzögerungshilfsfunktionen für beide Seiten |
| `TitanError`, `AggregateError`, `ErrorPool` | Strukturierte Fehler (`TitanError.responseStatus` speichert den rohen HTTP-Transportstatus getrennt vom abgebildeten `httpStatus` und wird aus RPC-Wire-Envelopes ausgeschlossen) |
| `createError`, `ensureError`, `isErrorCode` | Fehlerkonstruktion und Type-Narrowing |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Klassifizierung für Aufrufer und Transporte |
| `getErrorName`, `getDefaultMessage` | Stabile Namen und Fallback-Beschreibungen |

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

Das Paket hat keine Runtime-Abhängigkeiten. Es ist mehr als eine Sammlung
numerischer Konstanten: Service-Definitionen, Paketstrukturen und die Fehlerhierarchie
werden ebenfalls geteilt. Im [API-Index](./api-index.mdx) finden Sie die exakten Exporte
im aktuellen Quellcode-Baum.

Ein kompatibles Paket stellt weder eine Authentifizierung her noch validiert es eine
fachliche Payload. Halten Sie diese Belange an ihren dokumentierten Grenzen.
Weisen Sie einem vorhandenen Operationscode keine eigenen Bedeutungen zu; beide Kommunikationspartner
müssen sich über jede Protokollerweiterung einig sein.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Export | Zuständigkeit |
| --- | --- |
| `HttpCacheManager` | Gemeinsame HTTP-Cache-Mechanik: bei `clear()` rotierter Generations-`scope`, über Policies abgeglichenes Single-Flight-Coalescing in `getShared()` mit `canContinue`-Liveness-Guard, `captureEntry()`, Verdrängung nach Schreibreihenfolge über `maxEntries` + `maxSizeBytes` (wobei einzelne übergroße Einträge umgangen werden) sowie Entkopplung laufender Anfragen bei Invalidierung |
| `RetryManager` | Retries und Rolling-Window-Circuit-Breaker: erfordert `idempotent: true` für HTTP `429` sowie `408`, `5xx`, Resets und Timeouts (unter Berücksichtigung von `retryDelayFloorMs` bis zu `maxDelay` und `2_147_483_647` ms), validiert Timer-Grenzen mit `RangeError`, isoliert Observer-Exceptions und grenzt Half-Open-Probes ab |
| `QueryBuilder` | Fluente Query-Konfiguration: erstellt Snapshots der Optionen und klont `methodInput` für Retries oder `.background(interval)`-Refreshes, lehnt `.optimistic()` + `.background()` ab, beschränkt `.dedupe(intentId)` auf Transport/Cache-Scope/Service/Methode/Intent/Optimistic (dedupliziert optimistische Schreibvorgänge niemals allein über den Cache-Schlüssel) und wendet `.invalidateOn(tags)` bei Erfolg an |
| `ConfigurableProxy` | Fluente Request-Konfiguration rund um einen Executor |
| `IHttpRequestExecutor` | Adapter-Vertrag zur Ausführung eines konfigurierten Requests |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Gemeinsam von Adaptern genutzte Request-Typen |
| `HttpCoreLogger` | Minimaler Logging-Vertrag |

Zu den begleitenden Typen gehören `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` und `QueryOptions`.
Dieser Einstiegspunkt exportiert keinen `RequestBatcher`.

Bevorzugen Sie die [HTTP-Schnittstelle des Browser-Clients](../frontend/netron/browser.md),
sofern Sie keinen Executor implementieren. Legen Sie die Zuständigkeit für
Cache-Invalidierung, Abbruch und Freigabe fest. Wiederholen Sie einen Request mit Nebeneffekten
nur dann, wenn der Idempotenzvertrag der Operation dies zulässt.

## Server und Client gezielt aktualisieren {#upgrade-server-and-client-deliberately}

Fixieren Sie Anwendungsabhängigkeiten und bewahren Sie das Lockfile auf. Kompilieren Sie gegen
den vorgesehenen Vertrag und führen Sie anschließend einen echten Aufruf sowie einen Fehler-Roundtrip durch.
Bereits deployte Clients übernehmen keinen neuen Vertrag, wenn der Server
neu gebaut wird. Siehe [Kompatibilität](./compatibility.md) und
[Serialisierung](../titan/netron/serialization.md).
