---
sidebar_position: 2
id: "es/titan/recipes/api-service"
slug: "/es/docs/titan/recipes/api-service"
title: "Stack de servicio de API"
description: "Compone infraestructura de API con límites explícitos de autenticación, caché, estado de salud e instrumentación."
locale: "es"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "c99eacfb70c5a8b5"
---

# Stack de servicio de API {#api-service-stack}

Esta receta compone proveedores para una aplicación de API. Importar los módulos
no expone un servidor HTTP, no autoriza solicitudes ni instrumenta cada método.
La aplicación debe conectar esos proveedores con sus rutas de servicio y transporte.

## Estructura {#shape}

| Requisito | Límite de implementación |
| --- | --- |
| Autenticación | Configura la autenticación de Netron y la autorización de la aplicación; `titan-auth` proporciona primitivas de verificación |
| Base de datos | Proporciona una conexión, un esquema y una política de repositorio |
| Caché | Comienza con una caché local; una L2 compartida requiere un `IL2CacheAdapter` |
| Límites de tasa | Verifica una clave derivada de la identidad verificada del llamador; el almacenamiento compartido debe estar realmente conectado |
| Salud | Registra indicadores de dependencias y expón explícitamente cualquier ruta de sonda HTTP |
| Métricas | Registra observaciones de la aplicación y elige el almacenamiento del historial; la salida de texto opcional va por separado |

## Arquitectura {#architecture}

```mermaid
flowchart LR
  Client[Client] --> Boundary[Configured Netron authentication]
  Boundary --> API[Application authorization and service methods]
  API --> Limit[RateLimitService]
  API --> Cache[Local cache]
  API --> DB[DatabaseManager and repositories]
  API --> Metrics[MetricsService]
  Limit --> Redis[(Configured Redis client)]
  DB --> PG[(PostgreSQL)]
  Metrics --> History[(Selected metric history store)]
  Probe[Application HTTP probe route] --> Health[HealthService indicators]
```

La aplicación implementa las flechas que van desde el manejo de solicitudes hacia la
limitación de tasa, la caché y las métricas. Configura indicadores de salud para las
dependencias que requiera la política de preparación; las importaciones de módulos no
registran cada dependencia automáticamente.

## `AppModule` {#appmodule}

Esta configuración de proveedores asume que PostgreSQL y Redis están disponibles. Utiliza
una caché e historial de métricas en memoria para que su ciclo de vida sea explícito.

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanCacheModule } from '@omnitron-dev/titan-cache';
import { TitanRateLimitModule } from '@omnitron-dev/titan-ratelimit';
import { TitanHealthModule } from '@omnitron-dev/titan-health';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanRedisModule.forRoot({
      config: { host: 'localhost', port: 6379, db: 0 },
    }),
    TitanDatabaseModule.forRoot({
      connection: {
        dialect: 'postgres',
        connection: process.env.DATABASE_URL!,
      },
    }),
    TitanCacheModule.forRoot({ maxSize: 5_000, defaultTtl: 60, evictionPolicy: 'lru' }),
    TitanRateLimitModule.forRoot({
      storageType: 'redis',
      strategy: 'sliding-window',
      defaultLimit: 100,
      defaultWindowMs: 60_000,
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
    }),
    TitanMetricsModule.forRoot({
      appName: 'my-api',
      collection: { process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
    }),
  ],
})
export class AppModule {}
```

Valida la configuración requerida antes del arranque. Registra los proveedores de
servicios de la aplicación y configura su [autenticación de Netron](../netron/authentication.md)
antes de exponer un listener. Consulta [auth](../modules/auth.mdx) para ver la configuración
de verificación; importar ese módulo por sí solo no autentica las llamadas de Netron.

La fábrica de límites de tasa utiliza el servicio de Redis predeterminado. Si no puede
obtener un cliente, su fábrica puede recurrir a memoria como respaldo, así que verifica el
almacenamiento seleccionado en la aplicación en ejecución. Los nombres de Redis no asignan
clientes implícitamente a otros módulos. Agrega persistencia de métricas en SQL usando el
[contrato del adaptador de almacenamiento](../modules/metrics.mdx#storage-and-commit-boundaries).

## Un `@Service` típico {#a-typical-service}

Un servicio puede crear este lector una sola vez y llamarlo después de la autorización y
la limitación de tasa. Quien realiza la llamada proporciona la caché, el proveedor de métricas
y la consulta al repositorio; este auxiliar es código de la aplicación, no una exportación de Titan.

```typescript
import { createCacheGetOrSet, type ICache } from '@omnitron-dev/titan-cache';
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export function createCachedReader<T>(
  cache: ICache<T>,
  metrics: IMetricsService,
  load: (id: string) => Promise<T>,
) {
  const getOrSet = createCacheGetOrSet(cache);
  return async (id: string): Promise<T> => {
    const started = performance.now();
    const labels = { app: 'my-api', operation: 'read' };
    try {
      return await getOrSet(`record:${id}`, () => load(id), { ttl: 60 });
    } finally {
      metrics.recordTyped('histogram', 'api_read_duration_seconds', labels,
        (performance.now() - started) / 1000);
    }
  };
}
```

Para resultados dependientes del tenant, incluye el tenant verificado en la clave y aplica
la política de acceso del repositorio antes de devolver datos. No almacenes en caché un
resultado bajo una clave compartida por llamadores con distinta visibilidad. Invalida las
claves afectadas después de una escritura exitosa. El auxiliar fusiona cargas concurrentes
únicamente dentro de esa instancia del auxiliar; no es una transacción distribuida ni un
registro de idempotencia.

`recordTyped` actualiza el registro y pone en cola una muestra de historial. En cambio,
`@Metrics` requiere `attachMetricsService(instance, service)` y actualiza únicamente el
registro. Ninguna de las dos rutas es instalada automáticamente por `collection.rpc`.

## Notas de conexión entre módulos {#cross-module-wiring-notes}

| Aspecto | Conexión requerida |
| --- | --- |
| Caché compartida | Implementa o proporciona `IL2CacheAdapter`; un cliente `ioredis` sin envolver no cumple el contrato del adaptador de caché |
| Salud de la base de datos | Proporciona `execute`, `raw` o `query` mediante un adaptador; no se puede pasar un objeto Kysely directamente |
| Salud de Redis | Pasa explícitamente el cliente seleccionado al indicador |
| Revocación de JWT | La expiración de la caché de verificación no equivale a la revocación del token; implementa por separado la política de revocación/sesión requerida |
| Decorador de autenticación de método | `@RequireAuth` necesita `__authMiddleware__` y un argumento similar a una solicitud con encabezados; los argumentos RPC arbitrarios no proporcionan ese contexto |
| Decorador de límite de tasa | Resuelve `__rateLimitService__` o el servicio configurado en el entorno; un servicio ausente permite la llamada. Usa la identidad verificada para la clave |
| Endpoints de salud | `HealthService` proporciona resultados; las rutas de la aplicación eligen el estado HTTP, el acceso y la política de liveness/readiness |
| Limpieza | Detén los productores y espera la persistencia; invoca explícitamente la limpieza requerida por el [contrato del ciclo de vida](../modules/lifecycle-reference.mdx) |

## Lista de verificación para producción {#production-checklist}

- Verifica la ruta del cliente autenticado y el rechazo de operaciones no autorizadas.
- Ejercita los fallos de caché, las escrituras, la invalidación y la separación de tenants a través del servicio.
- Verifica los límites de tasa entre instancias de la aplicación usando el backend compartido real.
- Registra y prueba los indicadores de salud de las dependencias; no marques el estado de preparación únicamente a partir de comprobaciones en memoria.
- Registra, vacía y consulta una métrica conocida; el historial en memoria desaparece al reiniciar.
- Prueba el apagado y la recuperación usando el almacenamiento seleccionado y los propietarios de conexiones.

No existe un listener HTTP integrado para `/metrics`, `/healthz` ni `/readyz` en estos
módulos. Expón y protege las rutas que el despliegue realmente necesite.

## Consulta también {#see-also}

- [Flota de workers](./worker-fleet.md) — cuando la carga de trabajo son
  tareas asíncronas, no manejadores de solicitudes
- [Stack de observabilidad](./observability-stack.md) — más allá de las métricas:
  trazas + telemetry-relay para envío entre pods
- [SaaS multi-tenant](./multi-tenant-saas.md) — extiende este stack
  con aislamiento de tenants basado en RLS
