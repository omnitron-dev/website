---
id: "de/reference/protocol"
slug: "/de/docs/reference/protocol"
title: "Protokoll- und HTTP-Primitive"
description: "Gemeinsame Wire-Contracts und HTTP-Mechanismen für Server- und Browser-Clients."
locale: "de"
canonicalId: "reference/protocol"
canonicalSha256: "5058269f56c5825e"
---

# Protokoll- und HTTP-Primitive {#protocol-and-http-primitives}

Zwei Pakete enthalten Definitionen, die von Titan und dem Browser-Client gemeinsam genutzt werden. Die meisten Anwendungen verwenden die höherwertigen [Server-](../titan/netron.md) und [Client-APIs](../frontend/netron/browser.md). Diese Pakete sind relevant, wenn Sie einen Adapter entwickeln, den Wire-Contract prüfen oder die Kompatibilität diagnostizieren.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Export-Familie | Zweck |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Typisierte Single-Source-of-Truth-Service-Contracts, die von `@Service(...)`, `netron-browser` und `netron-react` gemeinsam genutzt werden |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Bezeichner-Generierung und deren Wire-Limit |
| `Definition`, `Reference` | Service-Definitionen und Remote-Referenzen |
| `ServiceContract`, `ServiceMetadata`, `ServiceMetadataWithContract`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Gemeinsame Typen zur Service-Beschreibung |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Paketerstellung, Operationscodes und Stream-Arten |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Explizite Wire-Task-Namen, die zwischen Titan- und Browser-Peers geteilt werden, sodass Routing-Namen auch in minifizierten Builds erhalten bleiben |
| `RemoteSubscriptions` | Gemeinsamer Subscription-Koordinator pro Verbindung, genutzt von Titan `RemotePeer` und Browser `WebSocketPeer`: fasst konkurrierende Listener zu einem einzigen Remote-`subscribe` zusammen, bestätigt vor der Annahme eingehende `emit`-Pakete und reiht bis zu `1000` ausstehende Events (`maxQueued`) für eine geordnete Wiedergabe in eine Warteschlange ein, verwirft eingereihte Events bei Ablehnung, leitet Wiedergabefehler an `onReplayError` weiter und bereinigt bzw. weist ausstehende Operationen beim Verbindungsabbruch zurück |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Fehlertaxonomie, Dekodierung von HTTP-Fehlerantworten und `Retry-After`-Verzögerungshelfer für beide Seiten |
| `TitanError`, `AggregateError`, `ErrorPool` | Strukturierte Fehler (`TitanError.responseStatus` behält den unverarbeiteten HTTP-Transportstatus getrennt vom zugeordneten `httpStatus` bei und ist von RPC-Wire-Envelopes ausgeschlossen) |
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

Das Paket hat keine Runtime-Abhängigkeiten. Es ist mehr als nur eine Sammlung numerischer Konstanten: Service-Definitionen, Paketstrukturen und die Fehlerhierarchie werden ebenfalls gemeinsam genutzt. Prüfen Sie den [API-Index](./api-index.mdx) für die genauen Exporte im aktuellen Quellbaum.

Ein kompatibles Paket stellt weder eine Authentifizierung her noch validiert es eine Business-Payload. Belassen Sie diese Zuständigkeiten an ihren dokumentierten Grenzen. Weisen Sie einem bestehenden Operationscode keine privaten Bedeutungen zu; beide Peers müssen sich bei jeder Protokollerweiterung einig sein.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Export | Zuständigkeit |
| --- | --- |
| `HttpCacheManager` | Gemeinsame HTTP-Cache-Mechanik: Generations-`scope`, der bei `clear()` rotiert wird, Policy-abgestimmtes Single-Flight-Coalescing in `getShared()` mit einem `canContinue`-Liveness-Guard, `captureEntry()`, Verdrängung nach Schreibreihenfolge über `maxEntries` + `maxSizeBytes` (wobei einzelne übergroße Einträge umgangen werden) sowie Entkopplung von In-Flight-Invalidierungen |
| `RetryManager` | Wiederholungsversuche (Retries) und Circuit Breaker mit rollierendem Zeitfenster: erfordert `idempotent: true` sowohl für HTTP `429` als auch für `408`, `5xx`, Resets und Timeouts (unter Berücksichtigung von `retryDelayFloorMs` bis zu `maxDelay` und `2_147_483_647` ms), validiert Timer-Grenzen mit `RangeError`, isoliert Observer-Ausnahmen und grenzt Half-Open-Probes ab |
| `QueryBuilder` | Fluente Query-Konfiguration: erstellt Snapshots der Optionen und klont `methodInput` für Retries oder `.background(interval)`-Aktualisierungen, lehnt `.optimistic()` + `.background()` ab, grenzt `.dedupe(intentId)` auf Transport/Cache-Scope/Service/Methode/Intent/Optimistic ein (dedupliziert optimistische Schreibvorgänge niemals allein anhand des Cache-Schlüssels) und wendet `.invalidateOn(tags)` bei Erfolg an |
| `ConfigurableProxy` | Fluente Request-Konfiguration rund um einen Executor |
| `IHttpRequestExecutor` | Adapter-Contract zur Ausführung eines konfigurierten Requests |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Gemeinsam von Adaptern genutzte Request-Typen |
| `HttpCoreLogger` | Minimaler Logging-Contract |

Zu den Begleittypen gehören `CacheOptions`, `CacheStats`, `RetryOptions`, `RetryStats`, `CircuitBreakerOptions` und `QueryOptions` (beachten Sie, dass `QueryOptions.customMiddleware` zwar im Typ deklariert, in `v0.4.46` zur Laufzeit jedoch nicht implementiert ist). Dieser Einstiegspunkt exportiert keinen `RequestBatcher`.

Bevorzugen Sie das [HTTP-Interface des Browser-Clients](../frontend/netron/browser.md), es sei denn, Sie implementieren einen Executor. Definieren Sie klare Zuständigkeiten für Cache-Invalidierung, Abbruch (Cancellation) und Bereinigung (Disposal). Wiederholen Sie einen Request mit Seiteneffekten nur dann, wenn der Idempotenz-Contract der Operation dies zulässt.

## Server und Client gezielt aktualisieren {#upgrade-server-and-client-deliberately}

Fixieren Sie Anwendungsabhängigkeiten und bewahren Sie das Lockfile auf. Kompilieren Sie gegen den vorgesehenen Contract und führen Sie anschließend einen echten Aufruf sowie einen Fehler-Roundtrip durch. Bereits bereitgestellte Clients erhalten keinen neuen Contract, wenn der Server neu gebaut wird. Siehe [Kompatibilität](./compatibility.md) und [Serialisierung](../titan/netron/serialization.md).
