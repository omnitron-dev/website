---
sidebar_position: 1
id: "de/titan/application/index"
slug: "/de/docs/titan/application"
title: "Anwendung"
description: "Der Titan-Anwendungskernel – was er verwaltet, was er bereitstellt und wie Sie ihn einsetzen."
locale: "de"
canonicalId: "titan/application/index"
canonicalSha256: "a12eb4fe4d0be7f3"
---

# Anwendung {#application}

Das `Application`-Objekt ist der Runtime-Kernel. Es verwaltet den Container,
den Lifecycle, die Modul-Registry und den Event-Bus. Jeder Titan-Prozess
besitzt genau eines davon.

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
| `Application.create()`  | Statische **asynchrone** Factory; registriert Module und Kernmodule und gibt eine konfigurierte (noch nicht gestartete) Anwendung zurück |
| `createApp`             | Synchrones `new Application(options)` – umschließt nur den Konstruktor; registriert **keine** Module oder Kernmodule (diese werden erst bei `start()` verzögert ausgeführt) |
| `createAndStartApp()`   | Bootstrap in einem einzigen Aufruf: `createApp` + `app.use(...)` pro Modul + `app.start()` |
| `startApp`              | Synchrones `createApp` + `await app.start()`             |
| `IApplication`          | Öffentliches Interface                                   |
| `IApplicationOptions`   | Konstruktoroptionen                                      |
| `ApplicationToken`      | DI-Token zur Injektion der Anwendung in einen Provider   |

## Die minimale App {#the-minimal-app}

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

Es geschehen drei Dinge nacheinander:

1. `Application.create` erstellt den Container, registriert `AppModule`
   und löst `CalculatorService` auf (Singleton-Scope, Standard).
2. `app.start()` durchläuft die Lifecycle-Phasen für jeden Provider.
3. Die Anwendung **läuft**. Aufrufe an `CalculatorService.add` werden
   über den Container weitergeleitet.

> **Netzwerkkommunikation ist nicht Teil des Kernels.** Der Core von Titan bindet
> von sich aus keine HTTP-/WebSocket-/TCP-/Unix-Transporte. Netron-Transporte
> werden über dedizierte Module eingebunden (oder über ein eigenes Provider-Setup,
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

Alle Felder sind optional. Das Framework wählt sinnvolle Standardwerte – ein
Aufruf ohne Argumente liefert eine funktionsfähige (wenn auch leere) Anwendung.

## Kernmodule {#core-modules}

Wenn `disableCoreModules` auf `false` steht (Standard), lädt das Framework
automatisch zwei Module:

- `ConfigModule` – typisierte Konfiguration aus Datei-, Env-, Objekt- und
  argv-Quellen. Siehe [Konfiguration](../configuration/overview.md).
- `LoggerModule` – strukturiertes Logging auf Basis von Pino. Siehe
  [Logging](../logging/overview.md).

Übergeben Sie `disableCoreModules: true`, wenn Sie eigene Konfigurations- und
Logger-Quellen bereitstellen.

## Die Anwendung als DI-Teilnehmer {#the-application-as-a-di-participant}

Die Anwendung registriert sich selbst im Container unter
`ApplicationToken`. Injizieren Sie es dort, wo Sie Zugriff auf ihre
öffentliche API benötigen:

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

Die meisten Services sollten nicht direkt von `IApplication` abhängen – nutzen
Sie stattdessen den jeweils benötigten Service (`LoggerService`, `ConfigService`).
Greifen Sie nur dann zu `ApplicationToken`, wenn Sie den Kernel selbst
benötigen (Lifecycle-Steuerung, Event-Abonnements, Runtime-Metriken).

## Was der Kernel bereitstellt {#what-the-kernel-exposes}

Lesen Sie die jeweilige Referenzseite für jede Funktion:

| Funktion          | Seite                                                 |
| ----------------- | ----------------------------------------------------- |
| Bootstrap         | [Bootstrap](./bootstrap.md)                           |
| Lifecycle-Hooks   | [Lifecycle](./lifecycle.md)                           |
| Geordneter Shutdown | [Shutdown](./shutdown.md)                           |
| Health            | [Health](./health.md)                                 |
| Events            | [Events](./events.md)                                 |

## Konventionen {#conventions}

- **Eine Application pro Prozess.** Ein zweites `Application.create()`
  im selben Prozess wird zwar unterstützt, ist aber selten sinnvoll –
  Container, Lifecycle und Netron-Registry sind alle prozessweit angelegt.
- **Top-Level-`await`.** `Application.create` und `start` sind
  asynchron. Warten Sie auf oberster Ebene stets mit `await` auf sie.
- **Fangen Sie nicht jeden Fehler ab.** Ein Fehler in `start()` sollte den
  Prozess zum Absturz bringen. Ein Supervisor (Omnitron-Orchestrator, systemd, K8s)
  startet ihn neu. Fehler abzufangen und fortzufahren lässt einen halb initialisierten
  Prozess weiterlaufen – genau der Zustand, den Titan vermeiden soll.

→ Referenz: [Omnitron App](../../omnitron/overview.md)
