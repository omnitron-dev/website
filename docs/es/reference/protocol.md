---
id: "es/reference/protocol"
slug: "/es/docs/reference/protocol"
title: "Primitivas de protocolo y HTTP"
description: "Contratos de transmisión compartidos y maquinaria HTTP utilizados por el servidor y los clientes de navegador."
locale: "es"
canonicalId: "reference/protocol"
canonicalSha256: "037e958a378e5b0c"
---

# Primitivas de protocolo y HTTP {#protocol-and-http-primitives}

Dos paquetes contienen las definiciones compartidas por Titan y el cliente de navegador.
La mayoría de las aplicaciones utilizan las API de alto nivel del
[servidor](../titan/netron.md) y del [cliente](../frontend/netron/browser.md).
Estos paquetes resultan relevantes al construir un adaptador, inspeccionar el contrato de
transmisión o diagnosticar problemas de compatibilidad.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Familia de exportaciones | Propósito |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Contratos de servicio tipados como fuente única de verdad, compartidos entre `@Service(...)`, `netron-browser` y `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Generación de identificadores y su límite en el protocolo de transmisión |
| `Definition`, `Reference` | Definiciones de servicios y referencias remotas |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Tipos compartidos para la descripción de servicios |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Construcción de paquetes, códigos de operación y tipos de flujo |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Taxonomía de errores, decodificación de respuestas de error HTTP y utilidades de retardo `Retry-After` compartidas por ambos extremos |
| `TitanError`, `AggregateError`, `ErrorPool` | Fallos estructurados (`TitanError.responseStatus` conserva el estado de transporte HTTP sin procesar separado del `httpStatus` mapeado, excluido de los sobres RPC de transmisión) |
| `createError`, `ensureError`, `isErrorCode` | Construcción y acotación de errores |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Clasificación para los llamadores y los transportes |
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
constantes numéricas: también se comparten las definiciones de servicios, las formas de
los paquetes y la jerarquía de errores. Consulte el [índice de la API](./api-index.mdx) para
conocer las exportaciones exactas en el árbol de código fuente actual.

Un paquete compatible no establece autenticación ni valida una carga útil
de negocio. Mantenga esas responsabilidades en sus límites documentados.
No asigne significados privados a un código de operación existente; ambos pares
deben acordar cualquier extensión del protocolo.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Exportación | Responsabilidad |
| --- | --- |
| `HttpCacheManager` | Mecánica compartida de caché HTTP: generación `scope` rotada en `clear()`, fusión single-flight coincidente con políticas en `getShared()` con una guarda de actividad `canContinue`, `captureEntry()`, desalojo por orden de escritura `maxEntries` + `maxSizeBytes` (omitiendo entradas individuales que exceden el tamaño) y desvinculación de invalidaciones en curso |
| `RetryManager` | Reintentos y disyuntor de ventana deslizante: requiere `idempotent: true` para HTTP `429` así como para `408`, `5xx`, reinicios y tiempos de espera agotados (respetando `retryDelayFloorMs` hasta `maxDelay` y `2_147_483_647` ms), valida los límites del temporizador con `RangeError`, aísla excepciones de observadores y restringe los sondeos semiabiertos |
| `QueryBuilder` | Configuración fluida de consultas: toma instantáneas de opciones y clona `methodInput` para reintentos o actualizaciones `.background(interval)`, rechaza `.optimistic()` + `.background()`, delimita `.dedupe(intentId)` a transporte/ámbito de caché/servicio/método/intención/optimista (sin deduplicar nunca escrituras optimistas solo por clave de caché) y aplica `.invalidateOn(tags)` en caso de éxito |
| `ConfigurableProxy` | Configuración fluida de solicitudes en torno a un ejecutor |
| `IHttpRequestExecutor` | Contrato de adaptador para ejecutar una solicitud configurada |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Tipos de solicitud compartidos por los adaptadores |
| `HttpCoreLogger` | Contrato mínimo de registro |

Los tipos complementarios incluyen `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` y `QueryOptions`.
Este punto de entrada no exporta ningún `RequestBatcher`.

Prefiera la [interfaz HTTP del cliente de navegador](../frontend/netron/browser.md)
a menos que esté implementando un ejecutor. Defina la propiedad para la invalidación de
caché, la cancelación y la liberación de recursos. Reintente una solicitud con efectos
secundarios únicamente cuando el contrato de idempotencia de la operación lo permita.

## Actualizar el servidor y el cliente de forma deliberada {#upgrade-server-and-client-deliberately}

Fije las dependencias de la aplicación y conserve el archivo de bloqueo. Compile contra
el contrato previsto y luego ejercite una llamada real y un ciclo completo de error.
Los clientes ya desplegados no adquieren un nuevo contrato cuando se recompila el
servidor. Consulte [compatibilidad](./compatibility.md) y
[serialización](../titan/netron/serialization.md).
