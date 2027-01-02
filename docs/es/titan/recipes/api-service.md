---
sidebar_position: 2
id: "es/titan/recipes/api-service"
slug: "/es/docs/titan/recipes/api-service"
title: "Pila de servicios de API"
description: "Componga la infraestructura de la API con límites explícitos de autenticación, almacenamiento en caché, estado de salud e instrumentación."
locale: "es"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "b357f04172e32e06"
---

# Pila de servicios de API {#api-service-stack}

Esta receta compone proveedores para una aplicación de API. Importar los módulos
no expone un servidor HTTP, no autoriza solicitudes ni instrumenta cada método.
La aplicación debe conectar esos proveedores a sus rutas de servicio y transporte.

## Estructura {#shape}

| Requisito | Límite de implementación |
| --- | --- |
| Autenticación | Configure la autenticación de Netron y la autorización de la aplicación; `titan-auth` proporciona las primitivas de verificación |
| Base de datos | Proporcione una conexión, un esquema y una política de repositorio |
| Caché | Comience con una caché local; una L2 compartida requiere un `IL2CacheAdapter` |
| Límites de tasa | Verifique una clave derivada de la identidad verificada del llamador; el almacenamiento compartido debe estar realmente conectado |
| Estado de salud | Registre indicadores de dependencias y exponga explícitamente cualquier ruta de sonda HTTP |
| Métricas | Registre las observaciones de la aplicación y elija el almacenamiento del historial; la salida de texto opcional es independiente |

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

La aplicación implementa las flechas desde el manejo de solicitudes hacia la limitación de tasa,
la caché y las métricas. Configure indicadores de estado de salud para las dependencias que la política
de disponibilidad necesita; las importaciones de módulos no registran cada dependencia automáticamente.

## `AppModule` {#appmodule}

Esta configuración de proveedores asume que PostgreSQL y Redis están disponibles. Utiliza
una caché en memoria y un historial de métricas para que su ciclo de vida sea explícito.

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

Valide la configuración requerida antes del arranque. Registre los proveedores de servicio
de la aplicación y configure su [autenticación de Netron](../netron/authentication.md)
antes de exponer un listener. Consulte [auth](../modules/auth.mdx) para la configuración
de verificación; importar ese módulo por sí solo no autentica las llamadas de Netron.

La fábrica de límites de tasa utiliza el servicio Redis predeterminado cuando se configura
`storageType: 'redis'`. Si no hay ningún cliente Redis de Titan predeterminado registrado, la fábrica lanza
una excepción (**no** recurre a la memoria), por lo que debe registrar `TitanRedisModule` antes
de usar la limitación de tasa respaldada por Redis. Los nombres de Redis no asignan clientes
implícitamente a otros módulos. Agregue persistencia de métricas en SQL utilizando el [contrato del adaptador de almacenamiento](../modules/metrics.mdx#storage-and-commit-boundaries).

## Un `@Service` típico {#a-typical-service}

Un servicio puede crear este lector una vez y llamarlo después de la autorización y la limitación
de tasa. El llamador proporciona la caché, el proveedor de métricas y la búsqueda en el repositorio;
este asistente es código de la aplicación, no una exportación de Titan.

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

Para resultados dependientes del inquilino, incluya el inquilino verificado en la clave y aplique
la política de acceso del repositorio antes de devolver datos. No almacene en caché un resultado bajo
una clave compartida por llamadores con distinta visibilidad. Invalide las claves afectadas después
de una escritura exitosa. El asistente fusiona cargas concurrentes únicamente dentro de esa instancia
del asistente; no es una transacción distribuida ni un registro de idempotencia.

`recordTyped` actualiza el registro y pone en cola una muestra de historial. En cambio, `@Metrics`
requiere `attachMetricsService(instance, service)` y actualiza únicamente el registro.
Ninguna de las dos rutas es instalada automáticamente por `collection.rpc`.

## Notas de conexión entre módulos {#cross-module-wiring-notes}

| Aspecto | Conexión requerida |
| --- | --- |
| Caché compartida | Implemente o proporcione `IL2CacheAdapter`; un cliente `ioredis` sin procesar no cumple con el contrato del adaptador de caché |
| Estado de salud de la base de datos | Proporcione `execute`, `raw` o `query` a través de un adaptador; no se puede pasar directamente un objeto de Kysely |
| Estado de salud de Redis | Pase explícitamente el cliente seleccionado al indicador |
| Revocación de JWT | La expiración de la caché de verificación no equivale a la revocación del token; implemente por separado la política de revocación o sesión requerida |
| Decorador de autenticación de método | `@RequireAuth` necesita `__authMiddleware__` y un argumento similar a una solicitud con encabezados; los argumentos RPC arbitrarios no proporcionan ese contexto |
| Decorador de límite de tasa | Resuelve `__rateLimitService__` o el servicio configurado en el entorno; si no hay servicio, se permite la llamada. Use la identidad verificada para la clave |
| Endpoints de estado de salud | `HealthService` proporciona los resultados; las rutas de la aplicación eligen el estado HTTP, el acceso y la política de actividad y disponibilidad |
| Limpieza | Detenga los productores y espere la persistencia; invoque explícitamente la limpieza requerida por el [contrato del ciclo de vida](../modules/lifecycle-reference.mdx) |

## Lista de verificación para producción {#production-checklist}

- Verifique la ruta del cliente autenticado y el rechazo de operaciones no autorizadas.
- Pruebe los fallos de caché, escrituras, invalidaciones y separación por inquilino a través del servicio.
- Verifique los límites de tasa entre instancias de la aplicación utilizando el backend compartido real.
- Registre y pruebe los indicadores de estado de salud de las dependencias; no determine la disponibilidad únicamente a partir de comprobaciones de memoria.
- Registre, vuelque y consulte una métrica conocida; el historial en memoria desaparece al reiniciar.
- Pruebe el apagado y la recuperación utilizando el almacenamiento y los propietarios de conexión seleccionados.

Estos módulos no incluyen un listener HTTP integrado para `/metrics`, `/healthz` ni `/readyz`.
Exponga y proteja las rutas que el despliegue realmente necesite.

## Véase también {#see-also}

- [Flota de workers](./worker-fleet.md) — cuando la carga de trabajo son trabajos
  asíncronos y no manejadores de solicitudes
- [Pila de observabilidad](./observability-stack.md) — más allá de las métricas:
  trazas + telemetry-relay para envío entre pods
- [SaaS multiinquilino](./multi-tenant-saas.md) — amplía esta pila
  con aislamiento de inquilinos impulsado por RLS
