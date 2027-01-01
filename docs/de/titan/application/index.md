---
sidebar_position: 1
id: "de/titan/application/index"
slug: "/de/docs/titan/application"
title: "Anwendung"
description: "Der Titan-Anwendungskern — was er besitzt, was er bereitstellt und wie Sie ihn verwenden."
locale: "de"
canonicalId: "titan/application/index"
canonicalSha256: "6248245b1035aa24"
---

# Anwendung {#application}

Das `Application`-Objekt ist der Runtime-Kernel. Es besitzt den Container, den Lifecycle, die Modul-Registry und den Event-Bus. Jeder Titan-Prozess verfügt über genau eines davon.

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
| `Application.create()`  | Statische **async**-Factory; registriert Module + Kernmodule, gibt eine konfigurierte (noch nicht gestartete) Anwendung zurück |
| `createApp`             | Synchrones `new Application(options)` — umschließt nur den Konstruktor; registriert **keine** Module oder Kernmodule (diese werden erst bei `start()` verzögert ausgeführt) |
| `createAndStartApp()`   | Bootstrap in einem Aufruf: `createApp` + `app.use(...)` pro Modul + `app.start()` |
| `startApp`              | Synchrones `createApp` + `await app.start()`             |
| `IApplication`          | Öffentliches Interface                                   |
| `IApplicationOptions`   | Konstruktor-Optionen                                     |
| `ApplicationToken`      | DI-Token zum Injizieren der Anwendung in einen Provider  |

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

Dabei geschehen drei Dinge in dieser Reihenfolge:

1. `Application.create` erstellt den Container, registriert `AppModule` und löst `CalculatorService` auf (Singleton-Scope, Standard).
2. `app.start()` führt die Lifecycle-Phasen für jeden Provider aus.
3. Die Anwendung **läuft**. Aufrufe von `CalculatorService.add` werden über den Container weitergeleitet.

> **Netzwerkkommunikation ist nicht Teil des Kernels.** Der Kern von Titan bindet
> selbst keine HTTP-/WebSocket-/TCP-/Unix-Transporte. Netron-Transporte werden
> über dedizierte Module (oder über ein eigenes Provider-Setup, das `Netron`
> instanziiert und einen Transport registriert) eingebunden. Informationen zu den
> Transport-Binding-Mustern finden Sie unter [Netron RPC](../netron.md).

## `Application.create` — zwei Überladungen {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions` erweitert `IApplicationOptions` um die Modulverdrahtung:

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
  scanPaths:     ['./modules', './src/modules'],
  excludePaths:  [],
});
```

Alle Felder sind optional. Das Framework wählt sinnvolle Standardwerte — ein Aufruf ohne Argumente liefert eine einsatzbereite (wenn auch leere) Anwendung zurück.

## Kernmodule {#core-modules}

Wenn `disableCoreModules` auf `false` steht (Standardwert), lädt das Framework automatisch drei Kerndienste:

- `ConfigModule` — typisierte Konfiguration mit Datei-, Env-, Objekt- und Argv-Quellen. Siehe [Konfiguration](../configuration/overview.md).
- `LoggerModule` — strukturiertes, auf Pino basierendes Logging. Siehe [Logging](../logging/overview.md).
- `Netron` (`NETRON_TOKEN`) — eine über `config.netron` konfigurierte Singleton-Netron-RPC-Instanz. Siehe [Netron RPC](../netron.md).

Übergeben Sie `disableCoreModules: true`, wenn Sie eigene Konfigurations-, Logger- und Netron-Bindings bereitstellen.

## Die Anwendung als DI-Teilnehmer {#the-application-as-a-di-participant}

Die Anwendung registriert sich selbst unter `ApplicationToken` im Container. Injizieren Sie dieses Token überall dort, wo Sie Zugriff auf die öffentliche API benötigen:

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

Die meisten Services sollten nicht direkt von `IApplication` abhängen — verwenden Sie stattdessen gezielt den benötigten Service (`LoggerService`, `ConfigService`). Greifen Sie nur dann auf `ApplicationToken` zurück, wenn Sie den Kernel selbst benötigen (Lifecycle-Steuerung, Event-Abonnements, Runtime-Metriken).

## Was der Kernel bereitstellt {#what-the-kernel-exposes}

Lesen Sie die jeweilige Referenzseite für jede Funktion:

| Funktion          | Seite                                                 |
| ----------------- | ----------------------------------------------------- |
| Bootstrap         | [Bootstrap](./bootstrap.md)                           |
| Lifecycle-Hooks   | [Lifecycle](./lifecycle.md)                           |
| Graceful Shutdown | [Shutdown](./shutdown.md)                             |
| Health            | [Health](./health.md)                                 |
| Events            | [Events](./events.md)                                 |

## Konventionen {#conventions}

- **Eine Application pro Prozess.** Ein zweites `Application.create()` im selben Prozess wird zwar unterstützt, ist aber selten sinnvoll — der Container, der Lifecycle und die Netron-Registry gelten jeweils prozessweit.
- **Top-Level-`await`.** `Application.create` und `start` sind asynchron. Warten Sie auf oberster Ebene immer mit `await` auf sie.
- **Fangen Sie nicht jeden Fehler ab.** Ein Fehler in `start()` sollte den Prozess zum Absturz bringen. Ein Supervisor (Omnitron-Orchestrator, systemd, K8s) startet ihn anschließend neu. Das Abfangen und Fortsetzen hinterlässt einen halb initialisierten laufenden Prozess — genau den Zustand, den Titan vermeiden soll.

→ Referenz: [Omnitron-App](../../omnitron/overview.md)
