---
id: "de/reference/protocol"
slug: "/de/docs/reference/protocol"
title: "Protokoll- und HTTP-Primitive"
description: "Gemeinsam genutzte Wire-Verträge und HTTP-Mechanismen für Server- und Browser-Clients."
locale: "de"
canonicalId: "reference/protocol"
canonicalSha256: "7cc203fda4d30f8c"
---

# Protokoll- und HTTP-Primitive {#protocol-and-http-primitives}

Zwei Pakete enthalten Definitionen, die von Titan und dem Browser-Client gemeinsam genutzt werden. Die meisten Anwendungen verwenden die höherstufigen [Server](../titan/netron.md)- und [Client](../frontend/netron/browser.md)-APIs. Diese Pakete sind relevant, wenn Sie einen Adapter entwickeln, den Wire-Vertrag prüfen oder Kompatibilitätsprobleme diagnostizieren.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Exportfamilie | Zweck |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Typisierte Service-Verträge als Single Source of Truth, gemeinsam genutzt von `@Service(...)`, `netron-browser` und `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Generierung von Bezeichnern und deren Wire-Limit |
| `Definition`, `Reference` | Service-Definitionen und Remote-Referenzen |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Gemeinsame Typen zur Service-Beschreibung |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Paketerstellung, Operationscodes und Stream-Arten |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError` | Fehlertaxonomie und Dekodierung von HTTP-Fehlerantworten auf beiden Seiten |
| `TitanError`, `AggregateError`, `ErrorPool` | Strukturierte Fehler |
| `createError`, `ensureError`, `isErrorCode` | Fehlererstellung und Type Narrowing |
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

Das Paket hat keine Runtime-Abhängigkeiten. Es ist mehr als eine Sammlung numerischer Konstanten: Auch Service-Definitionen, Paketstrukturen und die Fehlerhierarchie werden gemeinsam genutzt. Prüfen Sie den [API-Index](./api-index.mdx) für die genauen Exporte im aktuellen Quellbaum.

Ein kompatibles Paket begründet weder eine Authentifizierung noch validiert es eine geschäftliche Payload. Belassen Sie diese Zuständigkeiten an ihren dokumentierten Grenzen. Weisen Sie einem bestehenden Operationscode keine privaten Bedeutungen zu; beide Kommunikationspartner müssen sich auf jede Protokollerweiterung einigen.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Export | Zuständigkeit |
| --- | --- |
| `HttpCacheManager` | Gemeinsame HTTP-Cache-Mechanismen |
| `RetryManager` | Wiederholungsversuche und Circuit-Breaker-Verhalten |
| `QueryBuilder` | Query-Konfiguration |
| `ConfigurableProxy` | Fluente Request-Konfiguration rund um einen Executor |
| `IHttpRequestExecutor` | Adapter-Vertrag zur Ausführung eines konfigurierten Requests |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Gemeinsam von Adaptern genutzte Request-Typen |
| `HttpCoreLogger` | Minimaler Logging-Vertrag |

Zu den Begleittypen gehören `CacheOptions`, `CacheStats`, `RetryOptions`, `RetryStats`, `CircuitBreakerOptions` und `QueryOptions`. Dieser Einstiegspunkt exportiert keinen `RequestBatcher`.

Bevorzugen Sie die [HTTP-Schnittstelle des Browser-Clients](../frontend/netron/browser.md), sofern Sie keinen eigenen Executor implementieren. Legen Sie die Zuständigkeit für Cache-Invalidierung, Abbruch und Freigabe (Disposal) fest. Wiederholen Sie einen Request mit Seiteneffekten nur dann, wenn der Idempotenzvertrag der Operation dies zulässt.

## Server und Client gezielt aktualisieren {#upgrade-server-and-client-deliberately}

Fixieren Sie Anwendungsabhängigkeiten und behalten Sie das Lockfile bei. Kompilieren Sie gegen den vorgesehenen Vertrag und testen Sie anschließend einen echten Aufruf sowie einen Fehler-Roundtrip. Bereits bereitgestellte Clients erhalten beim Neu-Build des Servers keinen neuen Vertrag. Siehe [Kompatibilität](./compatibility.md) und [Serialisierung](../titan/netron/serialization.md).
