---
sidebar_position: 1
id: "es/titan/application/index"
slug: "/es/docs/titan/application"
title: "Aplicación"
description: "El núcleo de aplicación de Titan: qué posee, qué expone y cómo utilizarlo."
locale: "es"
canonicalId: "titan/application/index"
canonicalSha256: "a12eb4fe4d0be7f3"
---

# Aplicación {#application}

El objeto `Application` es el núcleo en tiempo de ejecución. Posee el contenedor,
el ciclo de vida, el registro de módulos y el bus de eventos. Cada proceso de
Titan tiene exactamente uno.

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
| `Application.create()`  | Fábrica estática **asíncrona**; registra los módulos y los módulos principales, y devuelve una aplicación configurada (no iniciada) |
| `createApp`             | `new Application(options)` síncrono — envuelve únicamente al constructor; **no** registra módulos ni módulos principales (estos se ejecutan de forma diferida en `start()`) |
| `createAndStartApp()`   | Arranque en una sola llamada: `createApp` + `app.use(...)` por cada módulo + `app.start()` |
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

Suceden tres cosas, en orden:

1. `Application.create` construye el contenedor, registra `AppModule` y
   resuelve `CalculatorService` (ámbito singleton, predeterminado).
2. `app.start()` ejecuta las fases del ciclo de vida para cada proveedor.
3. La aplicación está **en ejecución**. Las llamadas a
   `CalculatorService.add` se despachan a través del contenedor.

> **La capa de red no forma parte del núcleo.** El núcleo de Titan no
> vincula transportes HTTP/WebSocket/TCP/Unix por sí mismo. Los
> transportes de Netron se conectan mediante módulos dedicados (o
> mediante su propia configuración de proveedores que construye `Netron`
> y registra un transporte). Consulte [Netron RPC](../netron.md) para
> conocer los patrones de vinculación de transportes.

## `Application.create` — dos sobrecargas {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions` extiende `IApplicationOptions` con el cableado de módulos:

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
  disableGracefulShutdown: false,
  disableCoreModules:      false,

  // Module wiring
  modules:    [AppModule],
  imports:    [],            // module tokens to import without registering classes
  providers:  [],            // [token, providerDef][] tuples for root-level providers

  // Auto-discovery (off by default)
  autoDiscovery: false,
  scanPaths:     ['./modules', './src/modules'],
  excludePaths:  [],
});
```

Todos los campos son opcionales. El framework elige valores predeterminados
sensatos: una llamada sin argumentos devuelve una aplicación utilizable
(aunque vacía).

## Módulos principales {#core-modules}

Cuando `disableCoreModules` es `false` (el valor predeterminado), el
framework carga automáticamente dos módulos:

- `ConfigModule` — configuración tipada con orígenes de
  archivo/env/objeto/argv. Consulte
  [Configuración](../configuration/overview.md).
- `LoggerModule` — registro estructurado basado en pino. Consulte
  [Registro](../logging/overview.md).

Pase `disableCoreModules: true` si proporciona sus propios orígenes de
configuración y registro.

## La aplicación como participante de DI {#the-application-as-a-di-participant}

La aplicación se registra a sí misma en el contenedor bajo
`ApplicationToken`. Inyéctelo donde necesite acceso a su API pública:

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

La mayoría de los servicios no deberían depender directamente de
`IApplication`: dependa del servicio específico que necesite
(`LoggerService`, `ConfigService`). Recurra a `ApplicationToken`
únicamente cuando necesite el núcleo mismo (control del ciclo de vida,
suscripción a eventos, métricas en tiempo de ejecución).

## Qué expone el núcleo {#what-the-kernel-exposes}

Lea la referencia de cada página para conocer cada capacidad:

| Capacidad              | Página                                                  |
| ---------------------- | ------------------------------------------------------- |
| Arranque               | [Arranque](./bootstrap.md)                              |
| Hooks de ciclo de vida | [Ciclo de vida](./lifecycle.md)                         |
| Apagado ordenado       | [Apagado](./shutdown.md)                                |
| Estado de salud        | [Salud](./health.md)                                    |
| Eventos                | [Eventos](./events.md)                                  |

## Convenciones {#conventions}

- **Una Application por proceso.** Se admite una segunda llamada a
  `Application.create()` en el mismo proceso, pero rara vez resulta
  útil: el contenedor, el ciclo de vida y el registro de Netron tienen
  alcance de proceso.
- **`await` de nivel superior.** `Application.create` y `start` son
  asíncronos. Espérelos siempre con `await` en el nivel superior.
- **No capture todos los errores.** Un fallo en `start()` debe detener
  abruptamente el proceso. Un supervisor (orquestador de Omnitron,
  systemd, K8s) lo reiniciará. Capturar el error y continuar deja en
  ejecución un proceso inicializado a medias, exactamente el estado que
  Titan está diseñado para evitar.

→ Referencia: [Aplicación Omnitron](../../omnitron/overview.md)
