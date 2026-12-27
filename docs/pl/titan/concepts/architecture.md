---
sidebar_position: 2
id: "pl/titan/concepts/architecture"
slug: "/pl/docs/titan/concepts/architecture"
title: "Architektura"
description: "Podsystemy, granice odpowiedzialności oraz podział własności w czasie wykonania."
locale: "pl"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "bace854d1d59d58c"
---

# Architektura {#architecture}

Titan to orkiestrator spinający dziewięć wyspecjalizowanych podsystemów. Każdy podsystem ma jedną odpowiedzialność, jeden punkt wejścia oraz typowany kontrakt z pozostałymi. Zrozumienie tych granic sprawia, że analiza działania frameworka staje się znacznie prostsza.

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

### Bootstrap (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

Warstwa bootstrap stanowi pojedynczy punkt wejścia. Wykonuje trzy zadania i nic więcej:

1. Buduje **kontener** (zobacz DI poniżej).
2. Rozwiązuje i tworzy instancje w **Rejestrze modułów** (zobacz Moduły poniżej).
3. Przekazuje sterowanie do maszyny stanów **cyklu życia**.

Po zakończeniu fazy bootstrap obiekt `Application` pełni rolę fasady — przechowuje referencje do pozostałych podsystemów i udostępnia ich możliwości poprzez niewielką powierzchnię publicznego API (`use`, `resolve`, `on`, `emit`, `config`).

→ Dokumentacja: [Bootstrap aplikacji](../application/bootstrap.md)

### Maszyna stanów cyklu życia {#lifecycle-state-machine}

Steruje przejściami między stanami (`created → starting → started → stopping → stopped`) i wywołuje hooki w **kolejności zależności** przy każdym przejściu. Zarządza limitami czasu, regułami równoległości oraz gwarancją twardego wyjścia.

Stany. Publiczna właściwość `app.state` zwraca typ wyliczeniowy **`ApplicationState`** — sześć wartości tworzących główną oś przejść jądra:

| `ApplicationState` | Znaczenie                                                      |
| ------------------ | -------------------------------------------------------------- |
| `created`          | Kontener został zbudowany, nie wywołano jeszcze żadnych hooków |
| `starting`         | Trwa sekwencja uruchamiania (hooki `onStart` + start modułów)  |
| `started`          | Uruchamianie zakończone; powierzchnie usług są aktywne         |
| `stopping`         | Trwa sekwencja zatrzymywania (odwrotna kolejność zależności)   |
| `stopped`          | Zamykanie zakończone                                           |
| `failed`           | Jedna z faz rzuciła wyjątek; aplikacja jest w stanie uszkodzonym |

Osobny, bardziej szczegółowy typ wyliczeniowy **`LifecycleState`** (`created`, `initializing`, `initialized`, `starting`, `running`, `stopping`, `stopped`, `shuttingDown`, `error`) jest udostępniany poprzez `getProcessMetrics().state` na potrzeby diagnostyki. Nie należy ich mylić: `app.state` ma typ `ApplicationState`.

→ Dokumentacja: [Cykl życia](../application/lifecycle.md), [Zamykanie](../application/shutdown.md)

### Szyna zdarzeń {#event-bus}

Rozsyła zdarzenia frameworka (`module:registered`, `config:changed`, `lifecycle:phase`, `shutdown:complete` itp.) do subskrybentów zarejestrowanych za pomocą `app.on(event, handler)`. Nazwy zdarzeń pochodzą z typu wyliczeniowego `ApplicationEvent`; pełną listę oraz strukturę danych przenoszonych przez każde zdarzenie znajdziesz w [Zdarzeniach aplikacji](../application/events.md).

→ Dokumentacja: [Zdarzenia aplikacji](../application/events.md)

### Rejestr modułów {#module-registry}

Zna każdy moduł załadowany do aplikacji. Wyznacza graf zależności między modułami. Wykrywa cykliczne importy. Steruje uporządkowaną inicjalizacją.

Moduł jest statycznym lub dynamicznym deskryptorem:

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ Dokumentacja: [Moduły](../modules-system/defining-modules.md), [Moduły dynamiczne](../modules-system/dynamic-modules.md)

### Magazyn konfiguracji {#config-store}

Typowane, warstwowe źródło konfiguracji z obsługą przeładowywania na gorąco. Wiele źródeł jest łączonych z semantyką głębokiego scalania (deep-merge); dla każdego klucza wygrywa ostatnie źródło. Walidatory są stosowane dla poszczególnych źródeł lub globalnie.

→ Dokumentacja: [Konfiguracja](../configuration/overview.md)

### Agregator stanu zdrowia {#health-aggregator}

Agreguje sondy stanu zdrowia z zarejestrowanych wskaźników (baza danych, Redis, miejsce na dysku, własne wskaźniki). Udostępnia pojedynczy obiekt `IHealthStatus` (`healthy | degraded | unhealthy`) wraz ze szczegółami dla każdego wskaźnika. Wykorzystywany przez `/healthz`, load balancery oraz orkiestrator Omnitron.

→ Dokumentacja: [Stan zdrowia](../application/health.md)

### Koordynator zamykania {#shutdown-coordinator}

Etapowe, kontrolowane zamykanie aplikacji. Zadania deklarują priorytet, limit czasu oraz flagę krytyczności; priorytet jest przypisywany do jednej z trzech faz (`pre-stop → stop-runtime → dispose`). Koordynator wykonuje każdą fazę do jej ukończenia (lub przekroczenia limitu czasu), po czym przechodzi do kolejnej. Po ostatniej fazie następuje twarde zakończenie procesu.

→ Dokumentacja: [Zamykanie](../application/shutdown.md)

### Host procesu {#process-host}

Wiąże sygnały systemu operacyjnego (`SIGTERM`, `SIGINT`, `SIGHUP`), konfiguruje procedury obsługi nieprzechwyconych wyjątków oraz nieobsłużonych odrzuceń obietnic, a także udostępnia metryki środowiska uruchomieniowego (`uptime`, `memoryUsage`, `cpuUsage`, `pid`). Możesz to wyłączyć za pomocą `disableGracefulShutdown: true`, jeśli osadzasz framework Titan w większym procesie.

### Ekspozytor usług {#service-exposer}

Most pomiędzy kontenerem DI a warstwą Netron. Gdy rozwiązywany jest provider oznaczony dekoratorem `@Service`, Ekspozytor usług rejestruje go w działającej instancji `LocalPeer` systemu Netron, dzięki czemu jego metody oznaczone `@Public` stają się wywoływalne zdalnie przez sieć.

→ Dokumentacja: [Usługi Netron](../netron/services.md)

## Dwie warstwy RPC {#the-two-rpc-layers}

Netron ma dwie warstwy middleware, które łatwo ze sobą pomylić:

- **Middleware DI** — opakowuje **rozwiązywanie zależności w kontenerze**. Działa w czasie tworzenia instancji. Służy do obsługi aspektów przekrojowych w grafie obiektów (logowanie tworzenia instancji, ponawianie prób przy błędzie konstrukcji, buforowanie rozwiązanych instancji).
- **Middleware RPC** — opakowuje **wywołania Netron**. Działa przy każdym wywołaniu. Służy do obsługi aspektów przekrojowych w warstwie sieciowej (uwierzytelnianie, ograniczanie przepustowości, śledzenie, modyfikacje serializacji).

Są one od siebie niezależne. Typowa aplikacja korzysta z żadnej, jednej lub obu warstw w zależności od potrzeb.

→ Dokumentacja: [Middleware DI](../di/middleware.md), [Middleware RPC](../netron/middleware.md)

## Co gdzie się znajduje {#what-lives-where}

| Obszar                                   | Podścieżka                                     |
| ---------------------------------------- | ---------------------------------------------- |
| Aplikacja + cykl życia                   | `@omnitron-dev/titan/application`              |
| Interfejsy cyklu życia                   | `@omnitron-dev/titan/lifecycle`                |
| Kontener DI (Nexus)                      | `@omnitron-dev/titan/nexus`                    |
| Dekoratory                               | `@omnitron-dev/titan/decorators`               |
| Walidacja                                | `@omnitron-dev/titan/validation`               |
| Błędy                                    | `@omnitron-dev/titan/errors`                   |
| Netron RPC                               | `@omnitron-dev/titan/netron`                   |
| Transporty (podścieżki pod netron)       | `…/netron/transport/{http,websocket,tcp,unix}` |
| Uwierzytelnianie (podścieżka pod netron) | `…/netron/auth`                                |
| Wiele backendów                          | `…/netron/multi-backend`                       |
| Moduł konfiguracji                       | `@omnitron-dev/titan/module/config`            |
| Moduł loggera                            | `@omnitron-dev/titan/module/logger`            |
| Śledzenie (Tracing)                      | `@omnitron-dev/titan/tracing`                  |
| Narzędzia odporności (Resilience)        | `@omnitron-dev/titan/utils`                    |

Te podścieżki są stabilne. Główny punkt wejścia (bez podścieżki) celowo reeksportuje niewielki wycinek API — dekoratory DI, `Application`, `startApp`/`createApp`, tokeny — i **nie** zawiera całej reszty. `@Public`, `@Validate`, `@Timeout`, `@RateLimit` oraz `@Cache` należą do osiemnastu dekoratorów dostępnych wyłącznie z `@omnitron-dev/titan/decorators`; `OnStart`/`OnStop` pochodzą z `@omnitron-dev/titan/application`. W pierwszej kolejności sięgaj po konkretną podścieżkę: to tam faktycznie znajduje się dany symbol i dzięki temu wynikowa paczka jest mniejsza.

## Granice między podsystemami {#boundaries-between-subsystems}

Te granice to nie tylko diagramy architektoniczne — to konkretne reguły egzekwowane przez framework:

- **Jądro Application nigdy nie jest właścicielem stanu biznesowego.** Zarządza metadanymi dotyczącymi modułów, providerów i cyklu życia. Stan biznesowy żyje w Twoich usługach, których właścicielem jest kontener.
- **Kontener nigdy nie wie o istnieniu Netron.** Usługi oznaczone jako `@Service` są dodatkowo rejestrowane w Netron, ale kontener traktuje je jak zwykłe providery.
- **Netron nigdy nie wie o Twojej logice biznesowej.** Przekazuje wywołania do metod. Same metody są napisane w zwykłym TypeScripcie i nie są świadome, że są wywoływane przez sieć.
- **Moduły nigdy nie wywołują się nawzajem bezpośrednio.** Moduły importują i eksportują *providery*. To providery podlegają wstrzykiwaniu. Instancja modułu jest pasywnym deskryptorem, a nie obiektem, do którego można się odwoływać.

Właśnie te granice sprawiają, że Titan testuje się tak czysto: możesz wymienić dowolny podsystem w izolacji. Możesz zamockować kontener. Możesz uruchomić aplikację bez Netron. Możesz podpiąć fałszywy transport do testów end-to-end bez użycia gniazd sieciowych.
