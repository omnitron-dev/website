---
sidebar_position: 2
id: "pl/titan/concepts/architecture"
slug: "/pl/docs/titan/concepts/architecture"
title: "Architektura"
description: "Podsystemy, granice odpowiedzialności oraz podział ról w czasie wykonywania."
locale: "pl"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "69e1df91671c893a"
---

# Architektura {#architecture}

Titan jest orkiestratorem zarządzającym dziewięcioma wyspecjalizowanymi podsystemami. Każdy podsystem ma jedną odpowiedzialność, jeden punkt wejścia oraz typowany kontrakt z pozostałymi. Zrozumienie tych granic sprawia, że analiza działania frameworka staje się znacznie łatwiejsza.

## Dziewięć podsystemów {#the-nine-subsystems}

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

Każdy blok na diagramie reprezentuje rzeczywisty typ z udokumentowanym interfejsem publicznym. Żaden z nich nie wie o istnieniu pozostałych inaczej niż poprzez kontrakty zadeklarowane w `src/types/`.

## Odpowiedzialności podsystemów {#subsystem-responsibilities}

### Rozruch (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

Warstwa rozruchowa jest pojedynczym punktem wejścia. Wykonuje trzy zadania i nic poza tym:

1. Buduje **Kontener** (zob. DI poniżej).
2. Rozwiązuje zależności i tworzy instancje w **Rejestrze modułów** (zob. Moduły poniżej).
3. Przekazuje sterowanie maszynie stanów **Cyklu życia**.

Po zakończeniu rozruchu obiekt `Application` pełni rolę fasady — przechowuje referencje do pozostałych podsystemów i udostępnia ich możliwości poprzez niewielki interfejs publiczny (`use`, `resolve`, `on`, `emit`, `config`).

→ Zobacz: [Rozruch aplikacji](../application/bootstrap.md)

### Maszyna stanów cyklu życia {#lifecycle-state-machine}

Steruje przejściami między stanami (`created → starting → started → stopping → stopped`) i wywołuje hooki w **kolejności zależności** przy każdym przejściu. Odpowiada za limity czasu (timeouty), reguły równoległości oraz gwarancję twardego wyjścia (hard-exit).

Stany. Publiczne pole `app.state` zwraca typ wyliczeniowy **`ApplicationState`** — sześć wartości tworzących główną oś stanów, przez które przechodzi jądro:

| `ApplicationState` | Znaczenie                                                                 |
| ------------------ | ------------------------------------------------------------------------- |
| `created`          | Kontener zbudowany, żadne hooki nie zostały jeszcze uruchomione           |
| `starting`         | Trwa sekwencja uruchamiania (hooki `onStart` + uruchamianie modułów)      |
| `started`          | Uruchamianie zakończone; interfejsy usług są aktywne                      |
| `stopping`         | Trwa sekwencja zatrzymywania (odwrotna kolejność zależności)              |
| `stopped`          | Zatrzymywanie zakończone                                                  |
| `failed`           | Jedna z faz rzuciła wyjątek; aplikacja znajduje się w stanie uszkodzonym  |

Odrębny, bardziej szczegółowy typ wyliczeniowy **`LifecycleState`** (`created`, `initializing`, `initialized`, `starting`, `running`, `stopping`, `stopped`, `shuttingDown`, `error`) jest udostępniany na potrzeby diagnostyki przez `getProcessMetrics().state`. Nie należy ich mylić: `app.state` ma typ `ApplicationState`.

→ Zobacz: [Cykl życia](../application/lifecycle.md), [Zamykanie](../application/shutdown.md)

### Szyna zdarzeń {#event-bus}

Rozsyła zdarzenia frameworka (`module:registered`, `config:changed`, `lifecycle:phase`, `shutdown:complete` itp.) do subskrybentów zarejestrowanych za pomocą `app.on(event, handler)`. Nazwy zdarzeń pochodzą z typu wyliczeniowego `ApplicationEvent`; pełną listę oraz ładunek (payload) przenoszony przez każde z nich znajdziesz w [Zdarzenia aplikacji](../application/events.md).

→ Zobacz: [Zdarzenia aplikacji](../application/events.md)

### Rejestr modułów {#module-registry}

Wie o każdym module załadowanym do aplikacji. Wyznacza graf zależności między modułami. Wykrywa cykliczne importy. Steruje uporządkowaną inicjalizacją.

Moduł jest statycznym lub dynamicznym deskryptorem:

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ Zobacz: [Moduły](../modules-system/defining-modules.md), [Moduły dynamiczne](../modules-system/dynamic-modules.md)

### Magazyn konfiguracji {#config-store}

Typowane, warstwowe źródło konfiguracji z obsługą przeładowywania w locie (hot-reload). Wiele źródeł jest łączonych z semantyką głębokiego scalania (deep-merge); dla każdego klucza wygrywa ostatnie źródło. Walidatory są stosowane dla poszczególnych źródeł lub globalnie.

→ Zobacz: [Konfiguracja](../configuration/overview.md)

### Agregator stanu zdrowia {#health-aggregator}

Agreguje sondy stanu zdrowia z zarejestrowanych wskaźników (baza danych, Redis, miejsce na dysku, własne wskaźniki). Udostępnia pojedynczy obiekt `IHealthStatus` (`healthy | degraded | unhealthy`) wraz ze szczegółami dla każdego wskaźnika. Wykorzystywany przez `/healthz`, load balancery oraz orkiestrator Omnitron.

→ Zobacz: [Stan zdrowia](../application/health.md)

### Koordynator zamykania {#shutdown-coordinator}

Wielofazowe łagodne zamykanie (graceful shutdown). Zadania deklarują priorytet, limit czasu (timeout) oraz flagę krytyczności; priorytet jest przypisywany do jednej z trzech faz (`pre-stop → stop-runtime → dispose`). Jeśli upłynie termin ważności dowolnej fazy lub zadania, `LifecycleController` natychmiast przerywa zamykanie błędem `LifecycleTimeoutError`, zamiast przechodzić do kolejnych faz, natomiast globalny watchdog wymusza twarde zakończenie procesu.

→ Zobacz: [Zamykanie](../application/shutdown.md)

### Host procesu {#process-host}

Wiąże sygnały systemu operacyjnego (`SIGTERM`, `SIGINT`, `SIGHUP`), konfiguruje obsługę nieprzechwyconych wyjątków oraz nieobsłużonych odrzuceń obietnic, a także udostępnia metryki środowiska uruchomieniowego (`uptime`, `memoryUsage`, `cpuUsage`, `pid`). Wyłącz wiązanie sygnałów systemu operacyjnego i błędów krytycznych za pomocą `processHandlers: false`, jeśli osadzasz framework Titan w większym procesie lub środowisku testowym (`disableGracefulShutdown: true` jest osobną opcją i pomija jedynie rejestrację domyślnych zadań zamykania).

### Ekspozytor usług {#service-exposer}

Most między kontenerem DI a warstwą Netron. Gdy dostawca (provider) oznaczony dekoratorem `@Service` jest rozwiązywany, Ekspozytor usług rejestruje go w działającej instancji `LocalPeer` warstwy Netron, dzięki czemu jego metody `@Public` stają się wywoływalne przez sieć.

→ Zobacz: [Usługi Netron](../netron/services.md)

## Dwie warstwy RPC {#the-two-rpc-layers}

Netron posiada dwie warstwy middleware, które łatwo ze sobą pomylić:

- **Middleware DI** — opakowuje **rozwiązywanie zależności w kontenerze**. Działa w momencie tworzenia instancji. Służy do przekrojowych zadań na poziomie grafu obiektów (logowanie tworzenia instancji, ponawianie przy błędzie konstruktora, buforowanie rozwiązanych instancji).
- **Middleware RPC** — opakowuje **wywołania Netron**. Działa dla każdego wywołania z osobna. Służy do przekrojowych zadań sieciowych (uwierzytelnianie, ograniczanie przepustowości, śledzenie, korekty serializacji).

Są od siebie niezależne. Typowa aplikacja nie używa żadnej z nich, używa jednej lub obu — w zależności od swoich potrzeb.

→ Zobacz: [Middleware DI](../di/middleware.md), [Middleware RPC](../netron/middleware.md)

## Co gdzie się znajduje {#what-lives-where}

| Obszar                                                                                                                         | Podścieżka                                    |
| ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| Aplikacja + hooki cyklu życia (`OnInit`, `OnStart`, `OnStop`, `OnDestroy`)                                                     | `@omnitron-dev/titan/application`             |
| Wielofazowe zamykanie i bramkowanie przygotowanej pracy (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `PreparedWork`) | `@omnitron-dev/titan/lifecycle`               |
| Współdzielone interfejsy rdzenia (`ILifecycle`, `IApplication`, `IApplicationOptions`)                                         | `@omnitron-dev/titan/types`                   |
| Kontener DI (Nexus)                                                                                                            | `@omnitron-dev/titan/nexus`                   |
| Dekoratory                                                                                                                     | `@omnitron-dev/titan/decorators`              |
| Walidacja                                                                                                                      | `@omnitron-dev/titan/validation`              |
| Błędy                                                                                                                          | `@omnitron-dev/titan/errors`                  |
| Netron RPC                                                                                                                     | `@omnitron-dev/titan/netron`                  |
| Transporty (podścieżki w ramach netron)                                                                                        | `…/netron/transport/{http,websocket,tcp,unix}` |
| Uwierzytelnianie (podścieżka w ramach netron)                                                                                  | `…/netron/auth`                               |
| Obsługa wielu backendów                                                                                                        | `…/netron/multi-backend`                      |
| Moduł konfiguracji                                                                                                             | `@omnitron-dev/titan/module/config`           |
| Moduł logowania                                                                                                                | `@omnitron-dev/titan/module/logger`           |
| Moduł RLS i strażnicy (guards)                                                                                                 | `@omnitron-dev/titan/module/rls`              |
| Diagnostyka                                                                                                                    | `@omnitron-dev/titan/diagnostics`             |
| Śledzenie (tracing)                                                                                                            | `@omnitron-dev/titan/tracing`                 |
| Narzędzia odporności (resilience) i czasu wykonywania                                                                          | `@omnitron-dev/titan/utils`                   |

Te podścieżki są stabilne. Główny punkt wejścia (bez podścieżki) reeksportuje celowo ograniczony interfejs — dekoratory DI, `Application`, `startApp`/`createApp`, tokeny — i **nic** więcej. `@Public`, `@Validate`, `@Timeout`, `@RateLimit` oraz `@Cache` należą do osiemnastu dekoratorów dostępnych wyłącznie z `@omnitron-dev/titan/decorators`; `OnStart`/`OnStop` pochodzą z `@omnitron-dev/titan/application`. W pierwszej kolejności sięgaj po podścieżkę: to tam faktycznie znajduje się dany symbol, co dodatkowo pozwala zmniejszyć rozmiar paczki (bundle).

## Granice między podsystemami {#boundaries-between-subsystems}

Granice te to nie tylko diagramy architektoniczne — to konkretne reguły egzekwowane przez framework:

- **Jądro Application nigdy nie jest właścicielem stanu biznesowego.** Zarządza metadanymi dotyczącymi modułów, dostawców i cyklu życia. Stan biznesowy znajduje się w Twoich usługach, których właścicielem jest kontener.
- **Kontener nigdy nie wie o istnieniu Netron.** Usługi oznaczone dekoratorem `@Service` są również rejestrowane w Netron, ale kontener traktuje je jak zwykłych dostawców.
- **Netron nigdy nie wie o Twojej logice biznesowej.** Przekazuje wywołania do metod. Metody te są napisane w zwykłym TypeScript i nie mają świadomości, że są wywoływane przez sieć.
- **Moduły nigdy nie wywołują się nawzajem bezpośrednio.** Moduły importują i eksportują *dostawców*. To dostawcy są wstrzykiwani. Instancja modułu jest pasywnym deskryptorem, a nie obiektem, do którego można się bezpośrednio odwoływać.

Te granice są powodem, dla którego Titan tak dobrze poddaje się testowaniu: możesz podmienić dowolny podsystem w izolacji. Możesz zamockować kontener. Możesz uruchomić aplikację bez Netron. Możesz podpiąć fałszywy transport na potrzeby testów end-to-end bez użycia gniazd sieciowych.
