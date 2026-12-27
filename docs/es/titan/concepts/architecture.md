---
sidebar_position: 2
id: "es/titan/concepts/architecture"
slug: "/es/docs/titan/concepts/architecture"
title: "Arquitectura"
description: "Subsistemas, límites y qué administra cada componente en tiempo de ejecución."
locale: "es"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "bace854d1d59d58c"
---

# Arquitectura {#architecture}

Titan es un orquestador sobre nueve subsistemas enfocados. Cada subsistema
tiene una responsabilidad, un punto de entrada y un contrato tipado con los
demás. Comprender estos límites hace que sea mucho más fácil razonar sobre
el framework.

## Los nueve subsistemas {#the-nine-subsystems}

```mermaid
flowchart TB
  Client[Client / CLI / Console]

  subgraph App["Application Kernel"]
    direction TB
    Bootstrap["Bootstrap<br/>(create + start)"]
    Lifecycle["Lifecycle State Machine"]
    EventBus["Event Bus"]
    ModuleRegistry["Module Registry"]
    ConfigStore["Config Store"]
    HealthAggregator["Health Aggregator"]
    ShutdownCoord["Shutdown Coordinator"]
    ProcessHost["Process Host<br/>(signals, exit)"]
    ServiceExposer["Service Exposer<br/>(Netron binding)"]
  end

  subgraph DI["Nexus DI Container"]
    Providers[Providers]
    Scopes[Scopes]
    Middleware[DI Middleware]
  end

  subgraph Netron["Netron RPC"]
    Services["@Service classes"]
    Transports[Transports]
    NetMiddleware[RPC Middleware]
  end

  Client --> Transports
  Bootstrap --> ModuleRegistry --> DI
  Lifecycle --> ModuleRegistry
  ServiceExposer --> Netron
  DI --> Services
  Transports --> NetMiddleware --> Services
```

Cada bloque del diagrama es un tipo real con una interfaz pública
documentada. Ninguno conoce a los demás excepto a través de los contratos
declarados en `src/types/`.

## Responsabilidades de los subsistemas {#subsystem-responsibilities}

### Arranque (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

La capa de arranque es el único punto de entrada. Hace tres cosas y nada
más:

1. Construye el **Contenedor** (consulta DI más abajo).
2. Resuelve e instancia el **Registro de módulos** (consulta Módulos más abajo).
3. Cede el control a la máquina de estados del **Ciclo de vida**.

Una vez completado el arranque, el objeto `Application` actúa como una
fachada: mantiene referencias a los demás subsistemas y expone sus
capacidades mediante una superficie pública reducida (`use`, `resolve`,
`on`, `emit`, `config`).

→ Referencia: [Arranque de la aplicación](../application/bootstrap.md)

### Máquina de estados del ciclo de vida {#lifecycle-state-machine}

Controla las transiciones entre estados (`created → starting → started →
stopping → stopped`) y dispara hooks en **orden de dependencias** en cada
transición. Gestiona los tiempos de espera, las reglas de paralelismo y la
garantía de salida forzada.

Estados. La propiedad pública `app.state` informa el enum **`ApplicationState`** —
seis valores que conforman el eje principal por el que transita el núcleo:

| `ApplicationState` | Significado                                                                |
| ------------------ | -------------------------------------------------------------------------- |
| `created`          | Contenedor construido, aún no se han disparado hooks                       |
| `starting`         | Secuencia de inicio en ejecución (hooks `onStart` + inicio de módulos)     |
| `started`          | Inicio completado; las superficies de servicio están activas               |
| `stopping`         | Secuencia de detención en ejecución (en orden inverso de dependencias)      |
| `stopped`          | Detención completada                                                       |
| `failed`           | Una fase lanzó una excepción; la aplicación está en un estado envenenado   |

A través de `getProcessMetrics().state` se expone un enum separado y más
granular, **`LifecycleState`** (`created`, `initializing`, `initialized`,
`starting`, `running`, `stopping`, `stopped`, `shuttingDown`, `error`), para
tareas de diagnóstico. No los confundas: `app.state` es `ApplicationState`.

→ Referencia: [Ciclo de vida](../application/lifecycle.md), [Apagado](../application/shutdown.md)

### Bus de eventos {#event-bus}

Difunde eventos del framework (`module:registered`, `config:changed`,
`lifecycle:phase`, `shutdown:complete`, etc.) a los suscriptores
registrados mediante `app.on(event, handler)`. Los nombres de los eventos
provienen del enum `ApplicationEvent`; consulta [Eventos de la aplicación](../application/events.md)
para ver la lista completa y el payload que transporta cada uno.

→ Referencia: [Eventos de la aplicación](../application/events.md)

### Registro de módulos {#module-registry}

Conoce cada módulo cargado en la aplicación. Calcula el grafo de
dependencias entre módulos. Detecta importaciones circulares. Dirige la
inicialización ordenada.

Un módulo es un descriptor estático o dinámico:

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ Referencia: [Módulos](../modules-system/defining-modules.md), [Módulos dinámicos](../modules-system/dynamic-modules.md)

### Almacén de configuración {#config-store}

Una fuente de configuración tipada, por capas y recargable en caliente.
Múltiples fuentes se combinan mediante semántica de fusión profunda
(deep-merge); la última fuente prevalece para cada clave. Los validadores
se aplican por fuente o de forma global.

→ Referencia: [Configuración](../configuration/overview.md)

### Agregador de salud {#health-aggregator}

Agrega sondas de salud de los indicadores registrados (base de datos,
redis, espacio en disco, personalizados). Expone un único `IHealthStatus`
(`healthy | degraded | unhealthy`) además del detalle por indicador. Lo
utilizan `/healthz`, los balanceadores de carga y el orquestador Omnitron.

→ Referencia: [Estado de salud](../application/health.md)

### Coordinador de apagado {#shutdown-coordinator}

Apagado elegante por fases. Las tareas declaran una prioridad, un tiempo de
espera y un indicador de criticidad; la prioridad se agrupa en una de tres
fases (`pre-stop → stop-runtime → dispose`). El coordinador ejecuta cada
fase hasta su finalización (o tiempo de espera agotado) y luego pasa a la
siguiente. Se produce una salida forzada después de la última fase.

→ Referencia: [Apagado](../application/shutdown.md)

### Host de proceso {#process-host}

Vincula señales del sistema operativo (`SIGTERM`, `SIGINT`, `SIGHUP`),
configura manejadores para excepciones no capturadas y promesas rechazadas
sin manejar, y expone métricas del entorno de ejecución (`uptime`,
`memoryUsage`, `cpuUsage`, `pid`). Desactívalo con
`disableGracefulShutdown: true` si integras Titan dentro de un proceso
más grande.

### Expositor de servicios {#service-exposer}

El puente entre el contenedor de DI y Netron. Cuando se resuelve un
proveedor marcado con `@Service`, el Expositor de servicios lo registra en
el `LocalPeer` de Netron en ejecución para que sus métodos `@Public`
puedan invocarse a través de la red.

→ Referencia: [Servicios de Netron](../netron/services.md)

## Las dos capas de RPC {#the-two-rpc-layers}

Netron tiene dos capas de middleware que son fáciles de confundir:

- **Middleware de DI**: envuelve la **resolución del contenedor**. Se
  ejecuta en tiempo de construcción. Se utiliza para preocupaciones
  transversales del grafo de objetos (registro de instanciación,
  reintentos ante fallos de construcción, almacenamiento en caché de
  instancias resueltas).
- **Middleware de RPC**: envuelve las **llamadas de Netron**. Se ejecuta
  en cada llamada. Se utiliza para preocupaciones transversales de red
  (autenticación, limitación de tasa, trazabilidad, ajustes de
  serialización).

Son independientes. Una aplicación típica no usa ninguna, usa una o usa
ambas según lo que necesite.

→ Referencia: [Middleware de DI](../di/middleware.md), [Middleware de RPC](../netron/middleware.md)

## Qué vive en cada lugar {#what-lives-where}

| Área                                  | Subruta                                        |
| ------------------------------------- | ---------------------------------------------- |
| Aplicación + ciclo de vida            | `@omnitron-dev/titan/application`              |
| Interfaces del ciclo de vida          | `@omnitron-dev/titan/lifecycle`                |
| Contenedor de DI (Nexus)              | `@omnitron-dev/titan/nexus`                    |
| Decoradores                           | `@omnitron-dev/titan/decorators`               |
| Validación                            | `@omnitron-dev/titan/validation`               |
| Errores                               | `@omnitron-dev/titan/errors`                   |
| Netron RPC                            | `@omnitron-dev/titan/netron`                   |
| Transportes (subrutas bajo netron)    | `…/netron/transport/{http,websocket,tcp,unix}` |
| Autenticación (subruta bajo netron)   | `…/netron/auth`                                |
| Multi-backend                         | `…/netron/multi-backend`                       |
| Módulo de configuración               | `@omnitron-dev/titan/module/config`            |
| Módulo de registro (logger)           | `@omnitron-dev/titan/module/logger`            |
| Trazabilidad                          | `@omnitron-dev/titan/tracing`                  |
| Utilidades de resiliencia             | `@omnitron-dev/titan/utils`                    |

Estas subrutas son estables. La raíz (sin subruta) reexporta una
superficie deliberadamente pequeña —los decoradores de DI, `Application`,
`startApp`/`createApp`, los tokens— y **no** el resto. `@Public`,
`@Validate`, `@Timeout`, `@RateLimit` y `@Cache` están entre los dieciocho
decoradores disponibles únicamente desde `@omnitron-dev/titan/decorators`;
`OnStart`/`OnStop` provienen de `@omnitron-dev/titan/application`. Acude
primero a la subruta: es donde vive realmente el símbolo y mantiene el
paquete resultante más ligero.

## Límites entre subsistemas {#boundaries-between-subsystems}

Los límites no son solo diagramas arquitectónicos: son reglas concretas
que el framework hace cumplir:

- **El núcleo de `Application` nunca posee estado de negocio.** Posee
  metadatos sobre módulos, proveedores y ciclo de vida. El estado de
  negocio vive en tus servicios, bajo la propiedad del contenedor.
- **El contenedor nunca sabe nada sobre Netron.** Los servicios marcados
  con `@Service` también se registran en Netron, pero el contenedor los
  trata como proveedores ordinarios.
- **Netron nunca sabe nada sobre tu lógica de negocio.** Despacha llamadas
  a métodos. Los métodos están escritos en TypeScript simple; no son
  conscientes de que se les invoca a través de la red.
- **Los módulos nunca se llaman directamente entre sí.** Los módulos
  importan y exportan *proveedores*. Los proveedores son lo que se
  inyecta. Una instancia de módulo es un descriptor pasivo, no un objeto
  direccionable.

Estos límites son la razón por la que Titan se prueba con tanta limpieza:
puedes reemplazar cualquier subsistema de forma aislada. Puedes simular
el contenedor. Puedes arrancar sin Netron. Puedes vincular un transporte
ficticio para pruebas de extremo a extremo sin sockets.
