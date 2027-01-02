---
sidebar_position: 1
id: "pl/titan/application/index"
slug: "/pl/docs/titan/application"
title: "Aplikacja"
description: "Jądro aplikacji Titan — za co odpowiada, co udostępnia i jak z niego korzystać."
locale: "pl"
canonicalId: "titan/application/index"
canonicalSha256: "0525581f3f9ee997"
---

# Aplikacja {#application}

Obiekt `Application` to jądro uruchomieniowe (runtime kernel). Zarządza
kontenerem, cyklem życia, rejestrem modułów oraz szyną zdarzeń. Każdy
proces Titan posiada dokładnie jedną jego instancję.

## Powierzchnia publiczna {#public-surface}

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
| `Application.create()`  | Statyczna **asynchroniczna** fabryka; rejestruje moduły i moduły rdzeniowe, zwraca skonfigurowaną (jeszcze nieuruchomioną) aplikację |
| `createApp`             | Synchroniczne `new Application(options)` — opakowuje wyłącznie konstruktor; **nie** rejestruje modułów ani modułów rdzeniowych (są one ładowane leniwie podczas `start()`) |
| `createAndStartApp()`   | Jednowywołaniowy bootstrap: `createApp` + `app.use(...)` dla każdego modułu + `app.start()` |
| `startApp`              | Synchroniczne `createApp` + `await app.start()`          |
| `IApplication`          | Interfejs publiczny                                      |
| `IApplicationOptions`   | Opcje konstruktora                                       |
| `ApplicationToken`      | Token DI umożliwiający wstrzyknięcie aplikacji do providera |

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

Kolejno dzieją się trzy rzeczy:

1. `Application.create` buduje kontener, rejestruje `AppModule`
   oraz rozwiązuje `CalculatorService` (domyślnie w zakresie singletona).
2. `app.start()` wykonuje fazy cyklu życia dla każdego providera.
3. Aplikacja jest **uruchomiona**. Wywołania `CalculatorService.add` są
   kierowane przez kontener.

> **Obsługa sieci nie znajduje się w jądrze.** Rdzeń Titan sam z siebie nie
> wiąże transportów HTTP/WebSocket/TCP/Unix. Transporty Netron są
> podłączane przez dedykowane moduły (albo poprzez własną konfigurację
> providerów, która tworzy instancję `Netron` i rejestruje transport).
> Zobacz [Netron RPC](../netron.md), aby poznać wzorce wiązania transportów.

## `Application.create` — dwa przeciążenia {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions` rozszerza `IApplicationOptions` o podłączanie modułów:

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

Wszystkie pola są opcjonalne. Framework dobiera rozsądne wartości domyślne —
wywołanie bez argumentów zwraca działającą (choć pustą) aplikację.

## Moduły rdzeniowe {#core-modules}

Gdy `disableCoreModules` ma wartość `false` (domyślnie), framework
automatycznie ładuje trzy usługi rdzeniowe:

- `ConfigModule` — typowana konfiguracja ze źródeł plikowych/env/obiektowych/argv.
  Zobacz [Konfiguracja](../configuration/overview.md).
- `LoggerModule` — strukturalne logowanie oparte na pino. Zobacz
  [Logowanie](../logging/overview.md).
- `Netron` (`NETRON_TOKEN`) — singletonowa instancja Netron RPC skonfigurowana
  na podstawie `config.netron`. Zobacz [Netron RPC](../netron.md).

Przekaż `disableCoreModules: true`, jeśli dostarczasz własne powiązania
konfiguracji, loggera oraz Netron.

## Aplikacja jako uczestnik DI {#the-application-as-a-di-participant}

Aplikacja rejestruje samą siebie w kontenerze pod tokenem
`ApplicationToken`. Wstrzyknij go tam, gdzie potrzebujesz dostępu do jej
publicznego API:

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

Większość usług nie powinna zależeć bezpośrednio od `IApplication` — zamiast
tego deklaruj zależność od konkretnej potrzebnej usługi (`LoggerService`,
`ConfigService`). Po `ApplicationToken` sięgaj tylko wtedy, gdy potrzebujesz
samego jądra (sterowania cyklem życia, subskrypcji zdarzeń, metryk środowiska
uruchomieniowego).

## Co udostępnia jądro {#what-the-kernel-exposes}

Szczegółową dokumentację każdej funkcji znajdziesz na dedykowanych stronach:

| Możliwość               | Strona                                                |
| ----------------------- | ----------------------------------------------------- |
| Bootstrap               | [Bootstrap](./bootstrap.md)                           |
| Hooki cyklu życia       | [Cykl życia](./lifecycle.md)                          |
| Łagodne zamykanie       | [Zamykanie](./shutdown.md)                            |
| Kontrola stanu          | [Stan zdrowia](./health.md)                           |
| Zdarzenia               | [Zdarzenia](./events.md)                              |

## Konwencje {#conventions}

- **Jedna instancja Application na proces.** Drugie wywołanie
  `Application.create()` w tym samym procesie jest wspierane, ale rzadko
  przydatne — kontener, cykl życia i rejestr Netron mają zasięg procesu.
- **`await` na najwyższym poziomie.** `Application.create` i `start` są
  asynchroniczne. Zawsze używaj wobec nich `await` na najwyższym poziomie.
- **Nie przechwytuj każdego błędu.** Błąd w `start()` powinien zakończyć
  proces awarią. Nadzorca (orkiestrator Omnitron, systemd, K8s) uruchomi go
  ponownie. Przechwycenie błędu i kontynuowanie działania pozostawia
  częściowo zainicjalizowany proces — dokładnie taki stan, jakiego Titan
  ma pomagać unikać.

→ Dokumentacja powiązana: [Omnitron App](../../omnitron/overview.md)
