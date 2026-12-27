---
id: "de/reference/protocol"
slug: "/de/docs/reference/protocol"
title: "Protokoll und HTTP-Primitive"
description: "Gemeinsame Wire-Verträge und HTTP-Mechanismen, die von Server- und Browser-Clients genutzt werden."
locale: "de"
canonicalId: "reference/protocol"
canonicalSha256: "f1cf1144d9b74335"
---

# Protokoll und HTTP-Primitive {#protocol-and-http-primitives}

Zwei Pakete enthalten Definitionen, die von Titan und dem Browser-Client gemeinsam genutzt werden. Die meisten Anwendungen verwenden die höherstufigen [Server-](../titan/netron.md) und [Client-](../frontend/netron/browser.md)APIs. Diese Pakete sind relevant, wenn Sie einen Adapter entwickeln, den Wire-Vertrag prüfen oder die Kompatibilität diagnostizieren.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Export-Familie | Zweck |
| --- | --- |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Generierung von Bezeichnern und deren Wire-Limit |
| `Definition`, `Reference` | Dienstdefinitionen und entfernte Referenzen |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Gemeinsame Typen zur Dienstbeschreibung |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Paketerstellung, Operationscodes und Stream-Arten |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA` | Von beiden Endpunkten gemeinsam genutzte Fehlertaxonomie |
| `TitanError`, `AggregateError`, `ErrorPool` | Strukturierte Fehler |
| `createError`, `ensureError`, `isErrorCode` | Fehlererstellung und Type-Narrowing |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Klassifizierung für Aufrufer und Transporte |
| `getErrorName`, `getDefaultMessage` | Stabile Namen und Fallback-Beschreibungen |

Das Paket hat keine Runtime-Abhängigkeiten. Es ist mehr als eine Sammlung numerischer Konstanten: Dienstdefinitionen, Paketstrukturen und die Fehlerhierarchie werden ebenfalls geteilt. Die genauen Exporte im aktuellen Quellbaum finden Sie im [API-Index](./api-index.mdx).

Ein kompatibles Paket stellt weder eine Authentifizierung her noch validiert es eine fachliche Payload. Belassen Sie diese Zuständigkeiten an ihren dokumentierten Grenzen. Weisen Sie einem bestehenden Operationscode keine privaten Bedeutungen zu; beide Kommunikationspartner müssen jeder Protokollerweiterung zustimmen.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Export | Zuständigkeit |
| --- | --- |
| `HttpCacheManager` | Gemeinsame HTTP-Cache-Mechanik |
| `RetryManager` | Wiederholungsversuche und Circuit-Breaker-Verhalten |
| `QueryBuilder` | Query-Konfiguration |
| `ConfigurableProxy` | Fluente Request-Konfiguration um einen Executor |
| `IHttpRequestExecutor` | Adapter-Vertrag zur Ausführung einer konfigurierten Anfrage |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Von Adaptern gemeinsam genutzte Request-Typen |
| `HttpCoreLogger` | Minimaler Logging-Vertrag |

Zu den begleitenden Typen gehören `CacheOptions`, `CacheStats`, `RetryOptions`, `RetryStats`, `CircuitBreakerOptions` und `QueryOptions`. Dieser Einstiegspunkt exportiert keinen `RequestBatcher`.

Bevorzugen Sie die [HTTP-Schnittstelle des Browser-Clients](../frontend/netron/browser.md), sofern Sie keinen eigenen Executor implementieren. Legen Sie die Zuständigkeiten für Cache-Invalidierung, Abbruch (Cancellation) und Freigabe (Disposal) eindeutig fest. Wiederholen Sie eine Anfrage mit Seiteneffekten nur dann, wenn der Idempotenzvertrag der Operation dies zulässt.

## Server und Client gezielt aktualisieren {#upgrade-server-and-client-deliberately}

Fixieren Sie Anwendungsabhängigkeiten und bewahren Sie das Lockfile auf. Kompilieren Sie gegen den vorgesehenen Vertrag und testen Sie anschließend einen echten Aufruf sowie einen Fehler-Roundtrip. Bereits deployte Clients erhalten keinen neuen Vertrag, wenn der Server neu gebaut wird. Siehe [Kompatibilität](./compatibility.md) und [Serialisierung](../titan/netron/serialization.md).
