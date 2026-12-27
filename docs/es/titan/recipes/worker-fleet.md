---
sidebar_position: 3
id: "es/titan/recipes/worker-fleet"
slug: "/es/docs/titan/recipes/worker-fleet"
title: "Flota de workers"
description: "Procesamiento de tareas en segundo plano entre pods — gestor de procesos, bloqueo distribuido, planificador y métricas."
locale: "es"
canonicalId: "titan/recipes/worker-fleet"
canonicalSha256: "dccf9408940b1294"
---

# Flota de workers {#worker-fleet}

Utiliza el despacho del planificador, los arrendamientos (*leases*) en Redis y los workers supervisados para las tareas en segundo plano.
Un arrendamiento coordina una ventana de tiempo; no hace que un efecto de negocio ocurra exactamente
una vez. Persiste la idempotencia y la finalización en el almacén propietario de la operación.

## Estructura {#shape}

- `titan-scheduler` registra e invoca manejadores cron, de intervalo y de tiempo de espera.
- `titan-lock` puede suministrar el arrendamiento de coordinación por ejecución del planificador.
- `titan-pm` crea workers supervisados o pools mediante llamadas explícitas a la API.
- `titan-metrics` registra el trabajo instrumentado explícitamente y consulta el historial confirmado.

Registra los manejadores en cada arranque. El estado serializado del planificador no puede reconstruir
clausuras de funciones arbitrarias. Un reinicio de proceso puede interrumpir una tarea admitida.

## Arquitectura {#architecture}

```mermaid
flowchart TB
  subgraph "Pod A"
    SchedA[titan-scheduler<br/>cron tick]
    SchedA --> WL_A{distributed lock?}
    WL_A -- acquired --> RunA[run job]
    WL_A -- held --> SkipA[skip]
    RunA --> PoolA[titan-pm worker pool]
    PoolA --> WorkerA1[Worker]
    PoolA --> WorkerA2[Worker]
  end

  subgraph "Pod B"
    SchedB[titan-scheduler<br/>cron tick]
    SchedB --> WL_B{distributed lock?}
    WL_B -- held --> SkipB[skip]
  end

  WL_A -.atomic.-> Redis[(Redis)]
  WL_B -.atomic.-> Redis
  RunA --> Metrics[titan-metrics]
  Health[titan-health] -.indicators.-> Redis
```

## `AppModule` {#appmodule}

```typescript
import { Module } from '@omnitron-dev/titan';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanLockModule, LOCK_SERVICE_TOKEN, type IDistributedLockService }
  from '@omnitron-dev/titan-lock';
import { SchedulerModule } from '@omnitron-dev/titan-scheduler';
import { ProcessManagerModule } from '@omnitron-dev/titan-pm';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanRedisModule.forRoot({ config: { url: process.env.REDIS_URL } }),
    TitanLockModule.forRoot({ keyPrefix: 'worker-locks', defaultTtl: 60_000 }),
    SchedulerModule.forRootAsync({
      inject: [LOCK_SERVICE_TOKEN],
      useFactory: (lockProvider: IDistributedLockService) => ({
        enabled: true,
        timezone: 'UTC',
        distributed: { enabled: true, lockTTL: 60_000 },
        lockProvider,
        shutdownTimeout: 30_000,
      }),
    }),
    ProcessManagerModule.forRoot({ isolation: 'worker', handleSignals: false }),
    TitanMetricsModule.forRoot({ appName: 'worker-fleet', storage: { type: 'memory' } }),
  ],
})
export class AppModule {}
```

Agrega tus proveedores de tareas a un módulo de funcionalidad o a `SchedulerModule.forFeature([...])`.
El ejemplo utiliza deliberadamente un historial de métricas volátil: SQL requiere un
adaptador/conexión/esquema explícito. La persistencia del planificador en Redis también requiere un proveedor
construido explícitamente y no convierte a los manejadores en flujos de trabajo durables.

## Una tarea programada coordinada {#a-scheduled-task-exactly-once}

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { Schedulable, Cron, CronExpression } from '@omnitron-dev/titan-scheduler';

@Injectable()
@Schedulable()
class CleanupTasks {
  @Cron(CronExpression.EVERY_HOUR, { name: 'cleanup:hourly', timezone: 'UTC' })
  async hourlyCleanup() {
    await deleteExpiredRecords(); // application operation with idempotent effects
  }
}
```

Con `distributed.enabled` y `lockProvider` configurados arriba, las ejecuciones programadas
compiten por una clave derivada de la tarea y de la ventana de tiempo. El planificador mantiene ese
arrendamiento hasta que vence el TTL en lugar de liberarlo tras un manejador rápido. Un
`@WithDistributedLock` simple se libera al retornar, por lo que otro pod posterior puede adquirirlo y ejecutarse
de nuevo en la misma hora. Ninguno de los dos enfoques garantiza una ejecución exactamente única: las pausas,
el vencimiento del TTL, los efectos secundarios fallidos y la caída del ganador siguen requiriendo lógica de recuperación.
El uso manual de `triggerJob` omite la coordinación de ejecuciones programadas.

## Un pool de workers limitado por CPU {#a-cpu-bound-worker-pool}

Crea un pool una sola vez y reutilízalo entre solicitudes. El propio pool es el proxy
del servicio; invoca sobre él el método público del worker:

```typescript
import { Process, Public, ProcessManager } from '@omnitron-dev/titan-pm';

@Process({ name: 'calculation-worker' })
export class CalculationWorker {
  @Public()
  sumSquares(limit: number): number {
    if (!Number.isInteger(limit) || limit < 0 || limit > 100_000) {
      throw new RangeError('limit must be an integer from 0 to 100000');
    }
    let total = 0;
    for (let i = 0; i < limit; i++) total += i * i;
    return total;
  }
}

export async function createCalculationPool(pm: ProcessManager) {
  return pm.pool(CalculationWorker, { size: 2 });
}
```

Mantén las clases de worker en módulos importables siguiendo los [requisitos de punto
de entrada de PM](../modules/pm.mdx). El host detiene la admisión y espera a
`pm.shutdown()` mientras las dependencias siguen disponibles. `ProcessManagerModule`
no instala ese puente de apagado; `handleSignals: true` es una opción adicional independiente.
No crees un nuevo pool para cada solicitud.

## Notas de integración entre módulos {#cross-module-wiring-notes}

| Aspecto | Comportamiento requerido |
| --- | --- |
| Coordinación del planificador | Proporciona un proveedor de bloqueo y habilita el modo distribuido; una conexión a Redis por sí sola es insuficiente |
| Recuperación de manejadores | Registra los manejadores invocables en cada arranque; la persistencia no puede restaurar clausuras |
| Efectos de negocio | Almacena la idempotencia/finalización de forma transaccional; la titularidad del arrendamiento no es un comprobante de finalización |
| Apagado de PM | El host espera a `shutdown`; los manejadores de señales son opcionales |
| Límites de recursos | Verifica la aplicación de límites del spawner elegido; `resources.maxCpu` no es una implementación de cuota de CPU |
| Métricas | Proporciona etiquetas `app` personalizadas e instrumentación explícita; configura un adaptador SQL para la persistencia |

## Lista de verificación para producción {#production-checklist}

- Ejercita la ruta de ejecución programada en nodos competidores, incluido un titular de arrendamiento bloqueado.
- Verifica la recuperación tras reinicios y la idempotencia de la operación de negocio en sí.
- Vuelve a registrar los manejadores en el arranque y comprueba que se descubrieron las tareas esperadas.
- Reutiliza los pools, detén la admisión, espera el apagado de PM y luego cierra las conexiones compartidas.
- Verifica el historial de métricas mediante registro, volcado y consulta; comprueba errores o pérdidas de almacenamiento.
- Configura límites de recursos en el host o contenedor donde se requiera una cuota del sistema operativo.

## Véase también {#see-also}

- [`titan-scheduler`](../modules/scheduler.mdx) — referencia completa del planificador
- [`titan-lock`](../modules/lock.mdx) — semántica de bloqueo distribuido
- [`titan-pm`](../modules/pm.mdx) — referencia completa del gestor de procesos
- [Resiliencia / Reintentos](../resilience/retry.md) — combínalo con reintentos para fallos transitorios
