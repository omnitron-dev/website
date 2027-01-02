---
sidebar_position: 1
id: "de/titan/application/index"
slug: "/de/docs/titan/application"
title: "Anwendung"
description: "Der Titan-Anwendungskernel – was er verwaltet, was er bereitstellt und wie Sie ihn verwenden."
locale: "de"
canonicalId: "titan/application/index"
canonicalSha256: "0525581f3f9ee997"
---

# Anwendung {#application}

Das `Application`-Objekt ist der Runtime-Kernel. Es verwaltet den Container,
den Lebenszyklus, die Modul-Registry und den Event-Bus. Jeder Titan-Prozess
besitzt genau eine Instanz.

## Öffentliche Schnittstelle {#public-surface}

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

| Symbol                  | Zweck                                                    |
| ----------------------- | -------------------------------------------------------- |
| `Application`           | Die Orchestrator-Klasse                                  |
| `Application.create()`  | Statische **asynchrone** Factory-Methode; registriert Module + Kernmodule und gibt eine konfigurierte (noch nicht gestartete) Anwendung zurück |
| `createApp`             | Synchrones `new Application(options)` – umschließt lediglich den Konstruktor; registriert **keine** Module oder Kernmodule (diese werden verzögert bei `start()` ausgeführt) |
| `createAndStartApp()`   | Bootstrap in einem Aufruf: `createApp` + `app.use(...)` pro Modul + `app.start()` |
| `startApp`              | Synchrones `createApp` + `await app.start()`             |
| `IApplication`          | Öffentliches Interface                                   |
| `IApplicationOptions`   | Konstruktor-Optionen                                     |
| `ApplicationToken`      | DI-Token zur Injektion der Anwendung in einen Provider   |

## Die minimale Anwendung {#the-minimal-app}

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

Dabei geschehen drei Dinge in fester Reihenfolge:

1. `Application.create` erstellt den Container, registriert `AppModule`
   und löst `CalculatorService` auf (Standard-Scope: Singleton).
2. `app.start()` führt die Lebenszyklusphasen für jeden Provider aus.
3. Die Anwendung **läuft**. Aufrufe von `CalculatorService.add` werden
   über den Container weitergeleitet.

> **Netzwerkfunktionen liegen nicht im Kernel.** Der Kern von Titan bindet
> von sich aus keine HTTP-, WebSocket-, TCP- oder Unix-Transports. Netron-Transports
> werden über dedizierte Module verdrahtet (oder über Ihr eigenes Provider-Setup,
> das `Netron` instanziiert und einen Transport registriert). Siehe
> [Netron RPC](../netron.md) für die Muster zur Transport-Bindung.

## `Application.create` – zwei Überladungen {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions` erweitert `IApplicationOptions` um die Modul-Verdrahtung:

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

Alle Felder sind optional. Das Framework wählt sinnvolle Standardwerte –
ein Aufruf ohne Argumente gibt eine funktionsfähige (wenn auch leere) Anwendung zurück.

## Kernmodule {#core-modules}

Wenn `disableCoreModules` auf `false` steht (Standardwert), lädt das Framework
automatisch drei Kerndienste:

- `ConfigModule` – typisierte Konfiguration mit Datei-, Umgebungs-, Objekt- und
  `argv`-Quellen. Siehe [Konfiguration](../configuration/overview.md).
- `LoggerModule` – strukturiertes Logging auf Pino-Basis. Siehe
  [Logging](../logging/overview.md).
- `Netron` (`NETRON_TOKEN`) – eine Singleton-Instanz von Netron RPC, konfiguriert über
  `config.netron`. Siehe [Netron RPC](../netron.md).

Übergeben Sie `disableCoreModules: true`, wenn Sie eigene Bindings für Konfiguration,
Logger und Netron bereitstellen.

## Die Anwendung als DI-Teilnehmer {#the-application-as-a-di-participant}

Die Anwendung registriert sich selbst im Container unter
`ApplicationToken`. Injizieren Sie dieses Token dort, wo Sie Zugriff auf die öffentliche
API benötigen:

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

Die meisten Services sollten nicht direkt von `IApplication` abhängen – nutzen Sie
stattdessen den konkret benötigten Service (`LoggerService`, `ConfigService`).
Greifen Sie nur dann auf `ApplicationToken` zurück, wenn Sie den Kernel selbst
benötigen (Lebenszyklussteuerung, Event-Abonnements, Runtime-Metriken).

## Was der Kernel bereitstellt {#what-the-kernel-exposes}

Lesen Sie die jeweilige Referenzseite für die einzelnen Funktionen:

| Funktion                  | Seite                                                 |
| ------------------------- | ----------------------------------------------------- |
| Bootstrap                 | [Bootstrap](./bootstrap.md)                           |
| Lebenszyklus-Hooks        | [Lebenszyklus](./lifecycle.md)                        |
| Geordnetes Herunterfahren | [Shutdown](./shutdown.md)                             |
| Health-Checks             | [Health](./health.md)                                 |
| Events                    | [Events](./events.md)                                 |

## Konventionen {#conventions}

- **Eine Application pro Prozess.** Ein zweites `Application.create()`
  im selben Prozess wird zwar unterstützt, ist aber selten sinnvoll – Container,
  Lebenszyklus und Netron-Registry sind allesamt prozessweit gültig.
- **Top-Level-`await`.** `Application.create` und `start` sind
  asynchron. Warten Sie auf der obersten Ebene immer mit `await` auf sie.
- **Fangen Sie nicht jeden Fehler ab.** Ein Fehler in `start()` sollte den
  Prozess zum Absturz bringen. Ein Supervisor (Omnitron-Orchestrator, systemd, K8s)
  startet ihn neu. Ein Abfangen und Fortsetzen lässt einen halb initialisierten
  Prozess weiterlaufen – genau den Zustand, den Titan vermeiden soll.

→ Referenz: [Omnitron App](../../omnitron/overview.md)
