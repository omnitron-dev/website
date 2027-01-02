---
sidebar_position: 1
id: "es/titan/application/index"
slug: "/es/docs/titan/application"
title: "Aplicación"
description: "El núcleo de aplicación de Titan: qué posee, qué expone y cómo usarlo."
locale: "es"
canonicalId: "titan/application/index"
canonicalSha256: "0525581f3f9ee997"
---

# Aplicación {#application}

El objeto `Application` es el núcleo en tiempo de ejecución. Posee el contenedor,
el ciclo de vida, el registro de módulos y el bus de eventos. Cada proceso de Titan
tiene exactamente uno.

## Superficie pública {#public-surface}

```typescript
import {
  Application,
  createApp,
  createAndStartApp,
  startApp,
  ApplicationToken,
  type IApplication,
  type IApplicationOptions,
} from '@omnitron-dev/titan';
```

| Símbolo                 | Propósito                                                |
| ----------------------- | -------------------------------------------------------- |
| `Application`           | La clase orquestadora                                    |
| `Application.create()`  | Fábrica estática **asíncrona**; registra módulos y módulos principales, devuelve una aplicación configurada (no iniciada) |
| `createApp`             | `new Application(options)` síncrono — envuelve solo el constructor; **no** registra módulos ni módulos principales (estos se ejecutan de forma diferida en `start()`) |
| `createAndStartApp()`   | Arranque en una sola llamada: `createApp` + `app.use(...)` por módulo + `app.start()` |
| `startApp`              | `createApp` síncrono + `await app.start()`               |
| `IApplication`          | Interfaz pública                                         |
| `IApplicationOptions`   | Opciones del constructor                                 |
| `ApplicationToken`      | Token de DI para inyectar la aplicación en un proveedor  |

## La aplicación mínima {#the-minimal-app}

```typescript
import { Application, Module, Injectable, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Injectable()
@Service({ name: 'Calculator' })
class CalculatorService {
  @Public()
  add(a: number, b: number): number {
    return a + b;
  }
}

@Module({
  providers: [CalculatorService],
})
class AppModule {}

const app = await Application.create({ modules: [AppModule] });
await app.start();
```

Ocurren tres cosas, en orden:

1. `Application.create` construye el contenedor, registra `AppModule`,
   y resuelve `CalculatorService` (ámbito singleton, predeterminado).
2. `app.start()` ejecuta las fases del ciclo de vida para cada proveedor.
3. La aplicación está **en ejecución**. Las llamadas a `CalculatorService.add` se
   despachan a través del contenedor.

> **Las redes no están en el núcleo.** El núcleo de Titan no vincula
> transportes HTTP/WebSocket/TCP/Unix por sí mismo. Los transportes de Netron se
> conectan mediante módulos dedicados (o mediante tu propia configuración de proveedores
> que construya `Netron` y registre un transporte). Consulta
> [Netron RPC](../netron.md) para ver los patrones de vinculación de transportes.

## `Application.create` — dos sobrecargas {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions` extiende `IApplicationOptions` con la conexión de módulos:

```typescript
const app = await Application.create({
  // From IApplicationOptions
  name:    'my-api',
  version: '2.3.1',
  container: undefined,
  config:    undefined,
  debug:     false,
  logging:   { level: 'info' },
  gracefulShutdownTimeout: 30_000,
  processHandlers:         true,
  disableGracefulShutdown: false,
  disableCoreModules:      false,

  // Module wiring
  modules:    [AppModule],
  imports:    [],            // module tokens to import without registering classes
  providers:  [],            // [token, providerDef][] tuples for root-level providers

  // Auto-discovery (off by default)
  autoDiscovery: false,
  scanPaths:     ['./src/modules', './dist/modules', './lib/modules'], // default in Application.create(); titan() uses ['./modules', './src/modules']
  excludePaths:  [],
});
```

Todos los campos son opcionales. El framework elige valores predeterminados sensatos: una
llamada sin argumentos devuelve una aplicación utilizable (aunque vacía).

## Módulos principales {#core-modules}

Cuando `disableCoreModules` es `false` (el valor predeterminado), el framework
carga automáticamente tres servicios principales:

- `ConfigModule` — configuración tipada con fuentes de archivo/entorno/objeto/argv.
  Consulta [Configuración](../configuration/overview.md).
- `LoggerModule` — registro estructurado basado en pino. Consulta
  [Registro (Logging)](../logging/overview.md).
- `Netron` (`NETRON_TOKEN`) — una instancia singleton de Netron RPC configurada desde
  `config.netron`. Consulta [Netron RPC](../netron.md).

Pasa `disableCoreModules: true` si proporcionas tus propias vinculaciones de configuración,
logger y Netron.

## La aplicación como participante de DI {#the-application-as-a-di-participant}

La aplicación se registra a sí misma en el contenedor bajo
`ApplicationToken`. Inyéctalo donde necesites acceso a su API
pública:

```typescript
import { ApplicationToken, type IApplication, Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Service({ name: 'AdminService' })
export class AdminService {
  constructor(@Inject(ApplicationToken) private readonly app: IApplication) {}

  @Public()
  state() { return this.app.state; }

  @Public()
  uptime() { return this.app.uptime; }
}
```

La mayoría de los servicios no deberían depender directamente de `IApplication`: depende
del servicio específico que necesites (`LoggerService`, `ConfigService`).
Recurre a `ApplicationToken` solo cuando necesites el núcleo en sí mismo
(control del ciclo de vida, suscripción a eventos, métricas en tiempo de ejecución).

## Qué expone el núcleo {#what-the-kernel-exposes}

Lee la referencia por página para cada capacidad:

| Capacidad               | Página                                                |
| ----------------------- | ----------------------------------------------------- |
| Arranque                | [Arranque](./bootstrap.md)                            |
| Hooks de ciclo de vida  | [Ciclo de vida](./lifecycle.md)                       |
| Apagado elegante        | [Apagado](./shutdown.md)                              |
| Salud                   | [Salud](./health.md)                                  |
| Eventos                 | [Eventos](./events.md)                                |

## Convenciones {#conventions}

- **Una `Application` por proceso.** Un segundo `Application.create()`
  en el mismo proceso es compatible, pero rara vez resulta útil: el
  contenedor, el ciclo de vida y el registro de Netron tienen alcance de proceso.
- **`await` de nivel superior.** `Application.create` y `start` son
  asíncronos. Espéralos siempre con `await` en el nivel superior.
- **No captures todos los errores.** Un fallo en `start()` debe detener
  el proceso. Un supervisor (orquestador de Omnitron, systemd, K8s)
  lo reinicia. Capturar y continuar deja un proceso a medio inicializar
  en ejecución, exactamente el estado que Titan está diseñado para evitar.

→ Referencia: [Aplicación de Omnitron](../../omnitron/overview.md)
