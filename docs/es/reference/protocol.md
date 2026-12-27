---
id: "es/reference/protocol"
slug: "/es/docs/reference/protocol"
title: "Protocolo y primitivas HTTP"
description: "Contratos de transmisión compartidos y maquinaria HTTP utilizados por el servidor y los clientes del navegador."
locale: "es"
canonicalId: "reference/protocol"
canonicalSha256: "f1cf1144d9b74335"
---

# Protocolo y primitivas HTTP {#protocol-and-http-primitives}

Dos paquetes contienen definiciones compartidas por Titan y el cliente de navegador.
La mayoría de las aplicaciones usan las API de nivel superior del
[servidor](../titan/netron.md) y del [cliente](../frontend/netron/browser.md).
Estos paquetes son importantes cuando se construye un adaptador, se inspecciona el contrato
de transmisión o se diagnostica la compatibilidad.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Familia de exportaciones | Propósito |
| --- | --- |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Generación de identificadores y su límite de transmisión |
| `Definition`, `Reference` | Definiciones de servicios y referencias remotas |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Tipos compartidos de descripción de servicios |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Construcción de paquetes, códigos de operación y tipos de flujo |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA` | Taxonomía de errores compartida por ambos extremos |
| `TitanError`, `AggregateError`, `ErrorPool` | Fallos estructurados |
| `createError`, `ensureError`, `isErrorCode` | Construcción y acotación de errores |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Clasificación para llamadores y transportes |
| `getErrorName`, `getDefaultMessage` | Nombres estables y descripciones de respaldo |

El paquete no tiene dependencias en tiempo de ejecución. Es más que un conjunto de
constantes numéricas: las definiciones de servicios, las formas de los paquetes y la jerarquía de errores
también se comparten. Consulte el [índice de API](./api-index.mdx) para ver las exportaciones exactas
en el árbol de código fuente actual.

Un paquete compatible no establece autenticación ni valida una
carga útil de negocio. Mantenga esas responsabilidades en sus límites documentados.
No asigne significados privados a un código de operación existente; ambos extremos
deben acordar cualquier extensión del protocolo.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Exportación | Responsabilidad |
| --- | --- |
| `HttpCacheManager` | Mecánica compartida de caché HTTP |
| `RetryManager` | Comportamiento de reintentos y disyuntor |
| `QueryBuilder` | Configuración de consultas |
| `ConfigurableProxy` | Configuración fluida de solicitudes en torno a un ejecutor |
| `IHttpRequestExecutor` | Contrato de adaptador para ejecutar una solicitud configurada |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Tipos de solicitud compartidos por los adaptadores |
| `HttpCoreLogger` | Contrato mínimo de registro |

Los tipos complementarios incluyen `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` y `QueryOptions`.
Este punto de entrada no exporta un `RequestBatcher`.

Prefiera la [interfaz HTTP del cliente de navegador](../frontend/netron/browser.md)
a menos que esté implementando un ejecutor. Defina la propiedad para la invalidación
de caché, la cancelación y la eliminación. Reintente una solicitud con efectos secundarios
únicamente cuando el contrato de idempotencia de la operación lo permita.

## Actualice el servidor y el cliente de forma deliberada {#upgrade-server-and-client-deliberately}

Fije las dependencias de la aplicación y conserve el archivo de bloqueo. Compile contra
el contrato previsto y luego ejercite una llamada real y un recorrido completo de error.
Los clientes ya desplegados no adquieren un nuevo contrato cuando se reconstruye
el servidor. Consulte [compatibilidad](./compatibility.md) y
[serialización](../titan/netron/serialization.md).
