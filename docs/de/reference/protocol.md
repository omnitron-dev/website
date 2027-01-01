---
id: "de/reference/protocol"
slug: "/de/docs/reference/protocol"
title: "Protokoll- und HTTP-Primitive"
description: "Gemeinsam genutzte Wire-Verträge und HTTP-Mechanismen für Server- und Browser-Clients."
locale: "de"
canonicalId: "reference/protocol"
canonicalSha256: "1bb7f4f1c3ab49e9"
---

# Protokoll- und HTTP-Primitive {#protocol-and-http-primitives}

Zwei Pakete enthalten Definitionen, die von Titan und dem Browser-Client gemeinsam genutzt werden. Die meisten Anwendungen verwenden die höherstufigen [Server-](../titan/netron.md) und [Client-APIs](../frontend/netron/browser.md). Diese Pakete sind relevant, wenn Sie einen Adapter entwickeln, den Wire-Vertrag prüfen oder Kompatibilitätsprobleme diagnostizieren.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Export-Familie | Zweck |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Typisierte Service-Verträge aus einer zentralen Quelle (Single Source of Truth), gemeinsam genutzt von `@Service(...)`, `netron-browser` und `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Bezeichner-Generierung und deren Wire-Limit |
| `Definition`, `Reference` | Service-Definitionen und Remote-Referenzen |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Gemeinsam genutzte Typen zur Service-Beschreibung |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Paketkonstruktion, Operationscodes und Stream-Arten |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Explizite Wire-Task-Namen, die zwischen Titan- und Browser-Peers geteilt werden, damit Routing-Namen auch in minifizierten Builds erhalten bleiben |
| `RemoteSubscriptions` | Gemeinsam genutzter Subscription-Koordinator pro Verbindung für Titan `RemotePeer` und Browser `WebSocketPeer`: fasst gleichzeitige Listener auf ein einzelnes Remote-`subscribe` zusammen, bestätigt eingehende `emit`-Pakete vor der Annahme und stellt bis zu `1000` ausstehende Events (`maxQueued`) für eine geordnete Wiedergabe in die Warteschlange, verwirft gepufferte Events bei Ablehnung, leitet Wiedergabefehler an `onReplayError` weiter und bereinigt bzw. verwirft ausstehende Operationen bei Verbindungsabbruch |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Fehlertaxonomie, Dekodierung von HTTP-Fehlerantworten und `Retry-After`-Verzögerungshelfer für beide Seiten |
| `TitanError`, `AggregateError`, `ErrorPool` | Strukturierte Fehler (`TitanError.responseStatus` behält den rohen HTTP-Transportstatus getrennt vom abgebildeten `httpStatus` bei und wird aus RPC-Wire-Envelopes ausgeschlossen) |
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

Das Paket hat keine Runtime-Abhängigkeiten. Es umfasst mehr als eine Sammlung numerischer Konstanten: Service-Definitionen, Paketstrukturen und die Fehlerhierarchie werden ebenfalls geteilt. Die genauen Exporte im aktuellen Quellbaum finden Sie im [API-Index](./api-index.mdx).

Ein kompatibles Paket begründet weder eine Authentifizierung noch validiert es eine Business-Payload. Belassen Sie diese Zuständigkeiten an ihren dokumentierten Grenzen. Weisen Sie einem bestehenden Operationscode keine eigene private Bedeutung zu; beide Peers müssen jeder Protokollerweiterung zustimmen.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Export | Zuständigkeit |
| --- | --- |
| `HttpCacheManager` | Gemeinsam genutzte HTTP-Cache-Mechanik: Generations-`scope`, der bei `clear()` rotiert wird, Policy-abgeglichenes Single-Flight-Coalescing in `getShared()` mit `canContinue`-Liveness-Guard, `captureEntry()`, Verdrängung in Schreibreihenfolge über `maxEntries` + `maxSizeBytes` (wobei einzelne zu große Einträge umgangen werden) sowie Entkopplung bei Invalidation während laufender Requests |
| `RetryManager` | Retries und Circuit Breaker mit gleitendem Zeitfenster: erfordert `idempotent: true` für HTTP `429` sowie `408`, `5xx`, Resets und Timeouts (unter Einhaltung von `retryDelayFloorMs` bis zu `maxDelay` und `2_147_483_647` ms), validiert Timer-Grenzen mit `RangeError`, isoliert Observer-Ausnahmen und grenzt Half-Open-Probes ab |
| `QueryBuilder` | Fluente Query-Konfiguration: erstellt Snapshots der Optionen und klont `methodInput` für Retries oder `.background(interval)`-Refreshes, lehnt `.optimistic()` + `.background()` ab, grenzt `.dedupe(intentId)` auf Transport/Cache-Scope/Service/Methode/Intent/Optimistic ein (dedupliziert optimistische Schreibvorgänge niemals allein über den Cache-Key) und wendet `.invalidateOn(tags)` bei Erfolg an |
| `ConfigurableProxy` | Fluente Request-Konfiguration rund um einen Executor |
| `IHttpRequestExecutor` | Adapter-Vertrag zur Ausführung eines konfigurierten Requests |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Von Adaptern gemeinsam genutzte Request-Typen |
| `HttpCoreLogger` | Minimaler Logging-Vertrag |

Zu den Begleittypen gehören `CacheOptions`, `CacheStats`, `RetryOptions`, `RetryStats`, `CircuitBreakerOptions` und `QueryOptions`. Dieser Einstiegspunkt exportiert keinen `RequestBatcher`.

Bevorzugen Sie die [HTTP-Schnittstelle des Browser-Clients](../frontend/netron/browser.md), sofern Sie keinen eigenen Executor implementieren. Definieren Sie klare Zuständigkeiten für Cache-Invalidierung, Abbruch und Freigabe (Disposal). Wiederholen Sie einen Request mit Seiteneffekten nur dann, wenn der Idempotenzvertrag der Operation dies zulässt.

## Server und Client gezielt aktualisieren {#upgrade-server-and-client-deliberately}

Pinnen Sie Anwendungsabhängigkeiten und bewahren Sie das Lockfile auf. Kompilieren Sie gegen den vorgesehenen Vertrag und führen Sie anschließend einen realen Aufruf sowie einen Fehler-Roundtrip aus. Bereits deployte Clients erhalten keinen neuen Vertrag, wenn der Server neu gebaut wird. Siehe [Kompatibilität](./compatibility.md) und [Serialisierung](../titan/netron/serialization.md).
