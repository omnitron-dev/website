---
sidebar_position: 1
id: "pl/titan/application/index"
slug: "/pl/docs/titan/application"
title: "Aplikacja"
description: "Jądro aplikacji Titan — czym zarządza, co udostępnia i jak z niego korzystać."
locale: "pl"
canonicalId: "titan/application/index"
canonicalSha256: "6248245b1035aa24"
---

# Aplikacja {#application}

Obiekt `Application` to jądro środowiska uruchomieniowego. Jest właścicielem kontenera,
cyklu życia, rejestru modułów oraz magistrali zdarzeń. Każdy proces Titan
ma dokładnie jeden taki obiekt.

## Interfejs publiczny {#public-surface}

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

| Symbol                  | Przeznaczenie                                            |
| ----------------------- | -------------------------------------------------------- |
| `Application`           | Klasa orkiestratora                                      |
| `Application.create()`  | Statyczna **asynchroniczna** fabryka; rejestruje moduły oraz moduły rdzeniowe, zwraca skonfigurowaną (nieuruchomioną) aplikację |
| `createApp`             | Synchroniczne `new Application(options)` — opakowuje wyłącznie konstruktor; **nie** rejestruje modułów ani modułów rdzeniowych (uruchamiają się leniwie przy `start()`) |
| `createAndStartApp()`   | Uruchomienie jednym wywołaniem: `createApp` + `app.use(...)` dla każdego modułu + `app.start()` |
| `startApp`              | Synchroniczne `createApp` + `await app.start()`          |
| `IApplication`          | Publiczny interfejs                                      |
| `IApplicationOptions`   | Opcje konstruktora                                       |
| `ApplicationToken`      | Token DI do wstrzyknięcia aplikacji do providera         |

## Minimalna aplikacja {#the-minimal-app}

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

Dzieją się kolejno trzy rzeczy:

1. `Application.create` buduje kontener, rejestruje `AppModule`
   i rozwiązuje zależność `CalculatorService` (domyślnie w zakresie singletona).
2. `app.start()` wykonuje fazy cyklu życia dla każdego providera.
3. Aplikacja **działa**. Wywołania `CalculatorService.add` są
   przekazywane przez kontener.

> **Obsługa sieci nie znajduje się w jądrze.** Rdzeń Titan sam z siebie
> nie wiąże transportów HTTP/WebSocket/TCP/Unix. Transporty Netron są
> podłączane przez dedykowane moduły (lub przez własną konfigurację providera,
> która tworzy instancję `Netron` i rejestruje transport). Wzorce wiązania
> transportów opisano w sekcji [Netron RPC](../netron.md).

## `Application.create` — dwa przeciążenia {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions` rozszerza `IApplicationOptions` o konfigurację modułów:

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

Wszystkie pola są opcjonalne. Framework dobiera rozsądne wartości domyślne —
wywołanie bez argumentów zwraca działającą (choć pustą) aplikację.

## Moduły rdzeniowe {#core-modules}

Gdy `disableCoreModules` ma wartość `false` (domyślnie), framework
automatycznie ładuje trzy usługi rdzeniowe:

- `ConfigModule` — typowana konfiguracja ze źródeł plikowych/env/obiektów/argv.
  Zobacz [Konfiguracja](../configuration/overview.md).
- `LoggerModule` — strukturalne logowanie oparte na pino. Zobacz
  [Logowanie](../logging/overview.md).
- `Netron` (`NETRON_TOKEN`) — instancja RPC Netron typu singleton skonfigurowana
  na podstawie `config.netron`. Zobacz [Netron RPC](../netron.md).

Przekaż `disableCoreModules: true`, jeśli dostarczasz własne powiązania
konfiguracji, loggera oraz Netron.

## Aplikacja jako uczestnik DI {#the-application-as-a-di-participant}

Aplikacja rejestruje samą siebie w kontenerze pod tokenem
`ApplicationToken`. Wstrzyknij go tam, gdzie potrzebujesz dostępu
do jej publicznego API:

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

Większość usług nie powinna zależeć bezpośrednio od `IApplication` — polegaj
na konkretnej usłudze, której potrzebujesz (`LoggerService`, `ConfigService`).
Po `ApplicationToken` sięgaj tylko wtedy, gdy potrzebujesz samego jądra
(sterowanie cyklem życia, subskrypcja zdarzeń, metryki środowiska uruchomieniowego).

## Co udostępnia jądro {#what-the-kernel-exposes}

Przeczytaj dokumentację referencyjną poszczególnych możliwości:

| Możliwość               | Strona                                                |
| ----------------------- | ----------------------------------------------------- |
| Bootstrap               | [Bootstrap](./bootstrap.md)                           |
| Haki cyklu życia        | [Cykl życia](./lifecycle.md)                          |
| Bezpieczne zamykanie    | [Zamykanie](./shutdown.md)                            |
| Stan zdrowia            | [Stan zdrowia](./health.md)                           |
| Zdarzenia               | [Zdarzenia](./events.md)                              |

## Konwencje {#conventions}

- **Jedna instancja Application na proces.** Drugie wywołanie `Application.create()`
  w tym samym procesie jest wspierane, ale rzadko użyteczne —
  kontener, cykl życia oraz rejestr Netron mają zasięg procesu.
- **`await` na najwyższym poziomie.** `Application.create` i `start` są
  asynchroniczne. Zawsze używaj wobec nich `await` na najwyższym poziomie.
- **Nie przechwytuj każdego błędu.** Błąd w `start()` powinien zakończyć
  proces awarią. Nadzorca (orkiestrator Omnitron, systemd, K8s)
  uruchomi go ponownie. Przechwytywanie błędu i kontynuacja pozostawia na wpół
  zainicjalizowany proces — dokładnie taki stan, któremu Titan ma zapobiegać.

→ Dokumentacja: [Aplikacja Omnitron](../../omnitron/overview.md)
