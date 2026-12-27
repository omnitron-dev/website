---
sidebar_position: 1
id: "pl/titan/application/index"
slug: "/pl/docs/titan/application"
title: "Aplikacja"
description: "Jądro aplikacji Titan — za co odpowiada, co udostępnia i jak z niego korzystać."
locale: "pl"
canonicalId: "titan/application/index"
canonicalSha256: "a12eb4fe4d0be7f3"
---

# Aplikacja {#application}

Obiekt `Application` jest jądrem wykonawczym, które obejmuje kontener,
cykl życia, rejestr modułów oraz szynę zdarzeń. Każdy proces Titan
posiada dokładnie jeden taki obiekt.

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
| `Application.create()`  | Statyczna fabryka **asynchroniczna**; rejestruje moduły oraz moduły bazowe i zwraca skonfigurowaną (jeszcze nieuruchomioną) aplikację |
| `createApp`             | Synchroniczne `new Application(options)` — opakowuje wyłącznie konstruktor; **nie** rejestruje modułów ani modułów bazowych (uruchamiają się one leniwie przy wywołaniu `start()`) |
| `createAndStartApp()`   | Rozruch jednym wywołaniem: `createApp` + `app.use(...)` dla każdego modułu + `app.start()` |
| `startApp`              | Synchroniczne `createApp` + `await app.start()`          |
| `IApplication`          | Interfejs publiczny                                      |
| `IApplicationOptions`   | Opcje konstruktora                                       |
| `ApplicationToken`      | Token DI umożliwiający wstrzyknięcie aplikacji do dostawcy |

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

Po kolei dzieją się trzy rzeczy:

1. `Application.create` buduje kontener, rejestruje `AppModule`
   oraz rozwiązuje `CalculatorService` (domyślnie w zakresie singletona).
2. `app.start()` uruchamia fazy cyklu życia dla każdego dostawcy.
3. Aplikacja **działa**. Wywołania `CalculatorService.add` są
   przekierowywane przez kontener.

> **Sieć nie znajduje się w jądrze.** Rdzeń Titan sam z siebie nie wiąże
> transportów HTTP, WebSocket, TCP ani Unix. Transporty Netron są
> podłączane za pomocą dedykowanych modułów (lub poprzez własną konfigurację
> dostawcy, która tworzy obiekt `Netron` i rejestruje transport). Wzorce
> wiązania transportów opisano w sekcji [Netron RPC](../netron.md).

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

## Moduły bazowe {#core-modules}

Gdy `disableCoreModules` ma wartość `false` (domyślnie), framework
automatycznie ładuje dwa moduły:

- `ConfigModule` — typowana konfiguracja ze źródeł plikowych, zmiennych
  środowiskowych, obiektów oraz argumentów wiersza poleceń. Zobacz
  [Konfiguracja](../configuration/overview.md).
- `LoggerModule` — strukturalne logowanie oparte na bibliotece pino. Zobacz
  [Logowanie](../logging/overview.md).

Przekaż `disableCoreModules: true`, jeśli dostarczasz własne źródła
konfiguracji oraz loggera.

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

Większość serwisów nie powinna zależeć bezpośrednio od `IApplication` —
zadeklaruj zależność od konkretnego serwisu, którego potrzebujesz
(`LoggerService`, `ConfigService`). Po `ApplicationToken` sięgaj tylko wtedy,
gdy potrzebujesz samego jądra (sterowania cyklem życia, subskrypcji zdarzeń,
metryk czasu wykonania).

## Co udostępnia jądro {#what-the-kernel-exposes}

Szczegółową dokumentację każdej funkcji znajdziesz na poświęconej jej stronie:

| Możliwość              | Strona                                                |
| ---------------------- | ----------------------------------------------------- |
| Rozruch                | [Rozruch](./bootstrap.md)                             |
| Haki cyklu życia       | [Cykl życia](./lifecycle.md)                          |
| Kontrolowane zamykanie | [Zamykanie](./shutdown.md)                            |
| Stan zdrowia           | [Stan zdrowia](./health.md)                           |
| Zdarzenia              | [Zdarzenia](./events.md)                              |

## Konwencje {#conventions}

- **Jedna instancja Application na proces.** Drugie wywołanie `Application.create()`
  w tym samym procesie jest wspierane, lecz rzadko przydatne — kontener,
  cykl życia oraz rejestr Netron mają zasięg procesu.
- **`await` na najwyższym poziomie.** `Application.create` oraz `start` są
  asynchroniczne. Zawsze oczekuj na nie za pomocą `await` na najwyższym poziomie.
- **Nie przechwytuj każdego błędu.** Niepowodzenie w `start()` powinno
  zakończyć proces awarią. Nadzorca (orkiestrator Omnitron, systemd, K8s)
  zrestartuje go. Przechwycenie błędu i kontynuowanie działania pozostawia
  proces w stanie częściowej inicjalizacji — dokładnie takim, jakiemu
  Titan ma zapobiegać.

→ Dokumentacja powiązana: [Aplikacja Omnitron](../../omnitron/overview.md)
