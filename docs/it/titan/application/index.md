---
sidebar_position: 1
id: "it/titan/application/index"
slug: "/it/docs/titan/application"
title: "Applicazione"
description: "Il kernel applicativo di Titan — cosa possiede, cosa espone e come usarlo."
locale: "it"
canonicalId: "titan/application/index"
canonicalSha256: "a12eb4fe4d0be7f3"
---

# Applicazione {#application}

L'oggetto `Application` è il kernel di runtime. Gestisce il container,
il ciclo di vita, il registro dei moduli e l'event bus. Ogni processo
Titan ne possiede esattamente uno.

## Superficie pubblica {#public-surface}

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

| Simbolo                 | Scopo                                                    |
| ----------------------- | -------------------------------------------------------- |
| `Application`           | La classe orchestratrice                                 |
| `Application.create()`  | Factory **asincrona** statica; registra moduli + moduli core, restituisce un'app configurata (non avviata) |
| `createApp`             | `new Application(options)` sincrona — avvolge solo il costruttore; **non** registra moduli né moduli core (vengono eseguiti in modo lazy su `start()`) |
| `createAndStartApp()`   | Bootstrap in un'unica chiamata: `createApp` + `app.use(...)` per modulo + `app.start()` |
| `startApp`              | `createApp` sincrona + `await app.start()`               |
| `IApplication`          | Interfaccia pubblica                                     |
| `IApplicationOptions`   | Opzioni del costruttore                                  |
| `ApplicationToken`      | Token DI per iniettare l'applicazione in un provider     |

## L'app minimale {#the-minimal-app}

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

Avvengono tre passaggi, in ordine:

1. `Application.create` costruisce il container, registra `AppModule`
   e risolve `CalculatorService` (scope singleton, predefinito).
2. `app.start()` esegue le fasi del ciclo di vita per ogni provider.
3. L'app è **in esecuzione**. Le chiamate a `CalculatorService.add`
   vengono instradate attraverso il container.

> **Il networking non risiede nel kernel.** Il core di Titan non effettua
> il bind di trasporti HTTP/WebSocket/TCP/Unix autonomamente. I trasporti
> Netron vengono collegati tramite moduli dedicati (oppure mediante una
> configurazione personalizzata dei provider che istanzia `Netron` e
> registra un trasporto). Consulta [Netron RPC](../netron.md) per i
> pattern di binding dei trasporti.

## `Application.create` — due overload {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions` estende `IApplicationOptions` con il cablaggio dei moduli:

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

Tutti i campi sono opzionali. Il framework adotta valori predefiniti
sensati: una chiamata senza argomenti restituisce un'applicazione
utilizzabile (seppur vuota).

## Moduli core {#core-modules}

Quando `disableCoreModules` è `false` (impostazione predefinita), il
framework carica automaticamente due moduli:

- `ConfigModule` — configurazione tipizzata con sorgenti file/env/object/argv.
  Consulta [Configurazione](../configuration/overview.md).
- `LoggerModule` — logging strutturato basato su pino. Consulta
  [Logging](../logging/overview.md).

Passa `disableCoreModules: true` se fornisci le tue sorgenti di
configurazione e di logging.

## L'applicazione come partecipante alla DI {#the-application-as-a-di-participant}

L'applicazione si registra nel container sotto `ApplicationToken`.
Iniettala dove hai bisogno di accedere alla sua API pubblica:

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

La maggior parte dei servizi non dovrebbe dipendere direttamente da
`IApplication` — dipendi invece dal servizio specifico di cui hai
bisogno (`LoggerService`, `ConfigService`). Ricorri a `ApplicationToken`
solo quando ti serve il kernel stesso (controllo del ciclo di vita,
sottoscrizione agli eventi, metriche di runtime).

## Cosa espone il kernel {#what-the-kernel-exposes}

Consulta la documentazione specifica per ciascuna funzionalità:

| Funzionalità           | Pagina                                                |
| ---------------------- | ----------------------------------------------------- |
| Bootstrap              | [Bootstrap](./bootstrap.md)                           |
| Hook del ciclo di vita | [Ciclo di vita](./lifecycle.md)                       |
| Arresto controllato    | [Shutdown](./shutdown.md)                             |
| Salute                 | [Health](./health.md)                                 |
| Eventi                 | [Eventi](./events.md)                                 |

## Convenzioni {#conventions}

- **Una sola Application per processo.** Una seconda chiamata a
  `Application.create()` nello stesso processo è supportata ma raramente
  utile: il container, il ciclo di vita e il registro Netron hanno tutti
  scope di processo.
- **`await` al top-level.** `Application.create` e `start` sono
  asincrone. Attendi sempre il loro completamento al top-level con `await`.
- **Non intercettare ogni errore.** Un errore in `start()` dovrebbe
  terminare il processo. Un supervisore (orchestratore Omnitron,
  systemd, K8s) lo riavvierà. Catturare l'eccezione e proseguire lascia
  in esecuzione un processo inizializzato a metà: esattamente lo stato
  che Titan è progettato per evitare.

→ Riferimento: [Omnitron App](../../omnitron/overview.md)
