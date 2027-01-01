---
id: "es/reference/protocol"
slug: "/es/docs/reference/protocol"
title: "Primitivas de protocolo y HTTP"
description: "Contratos de transmisión compartidos y maquinaria HTTP utilizados por el servidor y los clientes de navegador."
locale: "es"
canonicalId: "reference/protocol"
canonicalSha256: "1bb7f4f1c3ab49e9"
---

# Primitivas de protocolo y HTTP {#protocol-and-http-primitives}

Dos paquetes contienen definiciones compartidas por Titan y el cliente de navegador.
La mayoría de las aplicaciones utilizan las API de más alto nivel del
[servidor](../titan/netron.md) y del [cliente](../frontend/netron/browser.md).
Estos paquetes son relevantes al construir un adaptador, inspeccionar el contrato
de transmisión o diagnosticar problemas de compatibilidad.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Familia de exportaciones | Propósito |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Contratos de servicio tipados como fuente única de verdad compartidos entre `@Service(...)`, `netron-browser` y `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Generación de identificadores y su límite en la transmisión |
| `Definition`, `Reference` | Definiciones de servicio y referencias remotas |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Tipos compartidos de descripción de servicios |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Construcción de paquetes, códigos de operación y tipos de flujo |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Nombres explícitos de tareas de transmisión compartidos entre Titan y los pares del navegador para que las compilaciones minificadas conserven los nombres de enrutamiento |
| `RemoteSubscriptions` | Coordinador compartido de suscripciones por conexión utilizado por `RemotePeer` de Titan y `WebSocketPeer` del navegador: agrupa escuchas concurrentes en un único `subscribe` remoto, confirma los paquetes `emit` entrantes que llegan antes de la aceptación y encola hasta `1000` eventos pendientes (`maxQueued`) para su reproducción ordenada, descarta eventos encolados ante un rechazo, dirige los errores de reproducción a `onReplayError` y limpia o rechaza las operaciones pendientes al desconectarse |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Taxonomía de errores, decodificación de respuestas de error HTTP y utilidades de retardo `Retry-After` compartidas por ambos extremos |
| `TitanError`, `AggregateError`, `ErrorPool` | Fallos estructurados (`TitanError.responseStatus` conserva el estado de transporte HTTP sin procesar separado del `httpStatus` mapeado, excluido de los sobres de transmisión RPC) |
| `createError`, `ensureError`, `isErrorCode` | Construcción y acotación de errores |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Clasificación para invocadores y transportes |
| `getErrorName`, `getDefaultMessage` | Nombres estables y descripciones de respaldo |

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

El paquete no tiene dependencias en tiempo de ejecución. Es más que un conjunto de
constantes numéricas: también se comparten las definiciones de servicios, las
estructuras de paquetes y la jerarquía de errores. Consulta el [índice de API](./api-index.mdx)
para ver las exportaciones exactas en el árbol de código fuente actual.

Un paquete compatible no establece autenticación ni valida una carga útil
de negocio. Mantén esas responsabilidades en sus límites documentados.
No asignes significados privados a un código de operación existente; ambos pares
deben acordar cualquier extensión del protocolo.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Exportación | Responsabilidad |
| --- | --- |
| `HttpCacheManager` | Mecánica compartida de caché HTTP: `scope` de generación rotado al invocar `clear()`, coalescencia *single-flight* coincidente por política en `getShared()` con una guarda de vigencia `canContinue`, `captureEntry()`, expulsión por orden de escritura según `maxEntries` + `maxSizeBytes` (omitiendo entradas individuales que excedan el tamaño) y desvinculación de invalidaciones en curso |
| `RetryManager` | Reintentos y disyuntor de ventana móvil: requiere `idempotent: true` tanto para HTTP `429` como para `408`, `5xx`, reinicios y tiempos de espera agotados (respetando `retryDelayFloorMs` hasta `maxDelay` y `2_147_483_647` ms), valida límites de temporizadores con `RangeError`, aísla excepciones de observadores y delimita las sondas de estado semiabierto |
| `QueryBuilder` | Configuración fluida de consultas: toma instantáneas de las opciones y clona `methodInput` para reintentos o actualizaciones con `.background(interval)`, rechaza `.optimistic()` + `.background()`, acota `.dedupe(intentId)` a transporte/ámbito de caché/servicio/método/intención/optimista (sin deduplicar nunca escrituras optimistas solo por clave de caché) y aplica `.invalidateOn(tags)` en caso de éxito |
| `ConfigurableProxy` | Configuración fluida de solicitudes en torno a un ejecutor |
| `IHttpRequestExecutor` | Contrato de adaptador para ejecutar una solicitud configurada |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Tipos de solicitud compartidos por los adaptadores |
| `HttpCoreLogger` | Contrato mínimo de registro |

Los tipos complementarios incluyen `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` y `QueryOptions`.
Este punto de entrada no exporta un `RequestBatcher`.

Usa preferentemente la [interfaz HTTP del cliente de navegador](../frontend/netron/browser.md)
a menos que estés implementando un ejecutor. Define la titularidad de la invalidación
de caché, la cancelación y la liberación de recursos. Reintenta una solicitud con efectos
secundarios solo cuando el contrato de idempotencia de la operación lo permita.

## Actualiza servidor y cliente de forma deliberada {#upgrade-server-and-client-deliberately}

Fija las dependencias de la aplicación y conserva el archivo de bloqueo. Compila contra
el contrato previsto y luego prueba una llamada real y un ciclo completo de error.
Los clientes ya desplegados no adquieren un nuevo contrato cuando se reconstruye el servidor.
Consulta [compatibilidad](./compatibility.md) y
[serialización](../titan/netron/serialization.md).
