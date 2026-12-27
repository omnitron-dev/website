---
sidebar_position: 1
id: "es/titan/recipes/index"
slug: "/es/docs/titan/recipes"
title: "Recetas"
description: "Composiciones multimódulo de extremo a extremo para backends comunes."
locale: "es"
canonicalId: "titan/recipes/index"
canonicalSha256: "b202da88fce0e083"
---

# Recetas {#recipes}

Las páginas por módulo explican qué hace cada módulo. Esta sección
muestra cómo se **componen** — pilas reales para las arquitecturas
de backend más comunes, con configuraciones completas de `forRoot` y el cableado entre módulos
que hace que funcionen juntos.

Cada receta se lee de arriba abajo: elija la que coincida con su
carga de trabajo, copie el `AppModule`, reemplace los valores de entorno y despliegue.

## Recetas {#recipes-1}

| Receta                                                                       | Caso de uso                                                              |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [Pila de servicio API](./api-service.md)                                     | API pública HTTP / WS: autenticación, base de datos, caché, limitación de tasa, salud, métricas |
| [Flota de workers](./worker-fleet.md)                                        | Trabajos en segundo plano entre pods: gestor de procesos, bloqueo distribuido, planificador, métricas |
| [Pila de observabilidad](./observability-stack.md)                           | Registros / métricas / trazas / salud, enviados a través del relay              |
| [Pipeline de notificaciones](./notifications-pipeline.md)                    | Productor → cola → worker → canales, con límite de tasa + preferencias |
| [SaaS multiinquilino](./multi-tenant-saas.md)                                | Base de datos aislada con RLS, inyección contextual, límites de tasa por inquilino |

## Cómo leer una receta {#how-to-read-a-recipe}

Cada receta tiene la misma estructura:

1. **Forma** — qué tipo de backend es y cuándo recurrir a él.
2. **Diagrama de arquitectura** — los módulos implicados y cómo intercambian datos.
3. **`AppModule`** — el módulo raíz canónico con cada `forRoot`
   que necesita.
4. **Notas de cableado entre módulos** — los detalles no evidentes: qué
   token del módulo A consume el módulo B, qué orden
   importa y qué valores de configuración deben coincidir.
5. **Lista de verificación para producción** — qué comprobar antes de pasar a producción.

## Mapa de dependencias entre módulos {#module-dependency-map}

```mermaid
flowchart LR
  subgraph Foundation
    Redis[titan-redis]
    Logger[LoggerModule built-in]
    Config[ConfigModule built-in]
  end

  subgraph Storage
    DB[titan-database]
    Cache[titan-cache]
  end

  subgraph Coordination
    Lock[titan-lock]
    Discovery[titan-discovery]
    Scheduler[titan-scheduler]
  end

  subgraph Edge
    Auth[titan-auth]
    RateLimit[titan-ratelimit]
  end

  subgraph Workflows
    Events[titan-events]
    Notify[titan-notifications]
    PM[titan-pm]
  end

  subgraph Observability
    Health[titan-health]
    Metrics[titan-metrics]
    Relay[titan-telemetry-relay]
  end

  Cache -.L2.-> Redis
  Lock --> Redis
  Discovery --> Redis
  RateLimit -.optional.-> Redis
  Notify --> Redis
  Notify --> Events
  Scheduler -.distributed.-> Lock
  Health -.indicator.-> DB
  Health -.indicator.-> Redis
  Metrics -.ships via.-> Relay
```

Utilice este mapa para planificar su pila: comience en la carga de trabajo (API /
worker / notificaciones) y siga las dependencias.
