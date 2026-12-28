---
id: "es/reference/protocol"
slug: "/es/docs/reference/protocol"
title: "Primitivas de protocolo y HTTP"
description: "Contratos de transmisión y mecanismos HTTP compartidos utilizados por el servidor y los clientes de navegador."
locale: "es"
canonicalId: "reference/protocol"
canonicalSha256: "7cc203fda4d30f8c"
---

# Primitivas de protocolo y HTTP {#protocol-and-http-primitives}

Dos paquetes contienen definiciones compartidas por Titan y el cliente de navegador.
La mayoría de las aplicaciones utilizan las API de más alto nivel del
[servidor](../titan/netron.md) y del [cliente](../frontend/netron/browser.md).
Estos paquetes resultan relevantes al construir un adaptador, inspeccionar el contrato de transmisión
o diagnosticar problemas de compatibilidad.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Familia de exportaciones | Propósito |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Contratos de servicio tipados como única fuente de verdad compartidos entre `@Service(...)`, `netron-browser` y `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Generación de identificadores y su límite de transmisión |
| `Definition`, `Reference` | Definiciones de servicio y referencias remotas |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Tipos compartidos para la descripción de servicios |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Construcción de paquetes, códigos de operación y tipos de flujo |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError` | Taxonomía de errores y decodificación de respuestas de error HTTP compartidas por ambos extremos |
| `TitanError`, `AggregateError`, `ErrorPool` | Fallos estructurados |
| `createError`, `ensureError`, `isErrorCode` | Construcción y acotamiento de errores |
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

El paquete no tiene dependencias en tiempo de ejecución. Es más que un conjunto de constantes
numéricas: las definiciones de servicio, las formas de los paquetes y la jerarquía de errores
también se comparten. Consulta el [índice de API](./api-index.mdx) para conocer las exportaciones
exactas en el árbol de código fuente actual.

Un paquete compatible no establece autenticación ni valida una carga útil de negocio.
Mantén esas responsabilidades en sus límites documentados.
No asignes significados privados a un código de operación existente; ambos pares
deben acordar cualquier extensión del protocolo.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Exportación | Responsabilidad |
| --- | --- |
| `HttpCacheManager` | Mecánica de caché HTTP compartida |
| `RetryManager` | Comportamiento de reintentos y disyuntor |
| `QueryBuilder` | Configuración de consultas |
| `ConfigurableProxy` | Configuración fluida de solicitudes en torno a un ejecutor |
| `IHttpRequestExecutor` | Contrato de adaptador para ejecutar una solicitud configurada |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Tipos de solicitud compartidos por los adaptadores |
| `HttpCoreLogger` | Contrato mínimo de registro |

Los tipos complementarios incluyen `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` y `QueryOptions`.
Este punto de entrada no exporta un `RequestBatcher`.

Prioriza la [interfaz HTTP del cliente de navegador](../frontend/netron/browser.md)
a menos que estés implementando un ejecutor. Define la responsabilidad de
la invalidación de caché, la cancelación y la liberación de recursos. Reintenta una solicitud con efectos secundarios
únicamente cuando el contrato de idempotencia de la operación lo permita.

## Actualiza servidor y cliente de forma deliberada {#upgrade-server-and-client-deliberately}

Fija las dependencias de la aplicación y conserva el lockfile. Compila contra
el contrato previsto y luego prueba una llamada real y un ciclo completo de error.
Los clientes ya desplegados no adquieren un nuevo contrato cuando se recompila
el servidor. Consulta [compatibilidad](./compatibility.md) y
[serialización](../titan/netron/serialization.md).
