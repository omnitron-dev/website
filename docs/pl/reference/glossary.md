---
sidebar_position: 2
id: "pl/reference/glossary"
slug: "/pl/docs/reference/glossary"
title: "Słownik pojęć"
description: "Wszystkie terminy używane w całym stosie technologicznym wraz z odsyłaczami."
locale: "pl"
canonicalId: "reference/glossary"
canonicalSha256: "ede9d3828a67cfd5"
---

# Słownik pojęć {#glossary}

Terminy używane w całym stosie technologicznym. Z odsyłaczami — kliknij,
aby przejść do bardziej szczegółowej strony.

## A {#a}

**Application** — Główny obiekt Titan tworzony przez
`Application.create(module, options)`. Zarządza kontenerem DI,
transportami Netron oraz hookami cyklu życia.
→ [Application](../titan/application)

**`@Auth(opts)`** — Dekorator metody z `@omnitron-dev/titan/decorators`,
który ogranicza dostęp do wywołania Netron RPC na podstawie roli, uprawnienia lub polityki.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` udostępnia osobne
dekoratory `@RequireAuth` / `@RequireRole`.)
→ [Uwierzytelnianie Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Menedżer stanu uwierzytelniania po stronie przeglądarki
(z `@omnitron-dev/netron-browser`): przechowuje tokeny,
automatycznie je odświeża i synchronizuje między kartami.
→ [Uwierzytelnianie w netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Wbudowany w `titan-pm` mechanizm skalowania puli workerów.
Dostosowuje `instances` na podstawie CPU / głębokości kolejki / pamięci.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Wykładnicze opóźnienie między kolejnymi próbami ponowienia.
`computeBackoff()` jest współdzielonym prymitywem.

**`BackendPool`** — Bazowy menedżer puli połączeń używany przez
`MultiBackendClient` (`createMultiBackendClient`) do leniwej inicjalizacji
backendów, śledzenia stanu zdrowia / opróżniania połączeń (draining) i zarządzania cyklem życia (`MultiBackendClient`
kieruje wywołania do serwerów Netron według wzorca nazwy usługi za pośrednictwem `ServiceRouter`).
→ [Multi-backend](../frontend/netron/multi-backend.md)

**Block** — Wysokopoziomowy komponent złożony Prism — `AuthBlock` (`AuthBlock.Login`,
`AuthBlock.Register` itd.), `<DashboardBlock>`, `<DataGridBlock>`.
→ [Bloki Prism](../frontend/prism/blocks.md)

**Bootstrap** — Punkt wejścia na poziomie aplikacji, który eksportuje
`defineSystem({...})`. Orkiestrator importuje go, aby poznać
topologię procesów aplikacji.
→ [Konfiguracja](../omnitron/configuration.md)

## C {#c}

**Cache key** — Klucz `[service, method, args]` dla `useQuery`.
Argumenty są porównywane przez głębokie sprawdzenie równości (deep-equal).

**`@Cacheable`** — Memoizuje wartość zwracaną przez metodę w `titan-cache`.

**`cuid`** — Odporny na kolizje generator identyfikatorów bezpiecznych dla adresów URL.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Wyzwala się po N kolejnych błędach;
działa w trybie fail-fast przez okres wyciszenia (cooldown). Przechodzi w stan half-open z jedną próbą testową.
→ [Klient przeglądarkowy / Płynny interfejs HTTP](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Starszy tryb uruchamiania pojedynczej aplikacji (`mode: 'classic'`, `entry.script`),
który uruchamia przez `fork` pojedynczy samodzielny skrypt bez `bootstrap` / `defineSystem()`.
Porównaj z **bootstrap mode** (`mode: 'bootstrap'`, `entry.bootstrap`), który
ładuje `defineSystem()` i nadzoruje poszczególne procesy oraz pule workerów.

**Cluster** — Zbiór demonów Omnitron z wyborem lidera +
replikacją stanu. Różni się od **fleet** (brak wyboru lidera).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Deklaracja (claim) JWT wiążąca krótkotrwały token dostępu z
identyfikatorem długotrwałego tokena odświeżania za pomocą HMAC. Natychmiast unieważnia token
dostępu podczas rotacji łańcucha odświeżania.

**Codegen** — Krok translacji między serwerem a klientem (np.
OpenAPI → TS, protobuf → TS). Ten stos wykorzystuje **zero** codegenu.

**Container** — Rejestr DI; rozwiązuje zależności i buforuje providery.
Zbudowany na prymitywie Nexus.

**Container identity check** — Zabezpieczenie w czasie rozruchu zapewniające, że
klasa `Container` importowana przez moduły aplikacji jest fizycznie
tą samą klasą co klasa demona. Różne wersje powodują
jawny błąd zamiast trudnej do wyjaśnienia awarii.

**Contextual injection** — Ten sam token DI, różne providery
wybierane na podstawie kontekstu żądania (multi-tenant, wiele środowisk).

**Contract** — Interfejs usługi w TypeScript. Kontrakt
między serwerem a klientem.

## D {#d}

**Daemon** — Długo działający proces nadzorujący Omnitron.
Zawsze aktywny; wszystko inne (CLI, aplikacja webowa) ma charakter ulotny.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — Składnia metadanych TypeScript. `@Service`,
`@Public`, `@Inject` itd. Napędza gramatykę DI + Netron.
→ [Katalog dekoratorów](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Funkcja w `omnitron.config.ts`,
która deklaruje ekosystem (aplikacje, stosy, infrastrukturę,
nadzór).

**`defineSystem(definition)`** — Funkcja w pliku `bootstrap.ts` danej aplikacji,
która deklaruje topologię procesów (`IProcessEntry[]`).

**DI** — Wstrzykiwanie zależności (Dependency Injection). Kontener rozwiązuje zależności
zadeklarowane przez konstruktor lub `@Inject(token)`.

**Discovery** — Prymityw wykrywania usług (`titan-discovery`).
Rejestr oparty na Redis z sygnałami heartbeat; obsługuje architekturę multi-pod.

**DLQ** — Kolejka martwych listów (Dead-Letter Queue). Trafiają tu nieudane powiadomienia do
ręcznej inspekcji.

**DTO** — Obiekt transferu danych (Data Transfer Object). Typowana struktura zwracana przez
metodę RPC.

## E {#e}

**Ecosystem** — Najwyższego poziomu konfiguracja projektu (`omnitron.config.ts`).
Zawiera listę aplikacji, stosów, reguł nadzoru i infrastruktury.

**Edge** — Środowiska uruchomieniowe zaprojektowane dla krótkotrwałych żądań blisko użytkowników
(Cloudflare Workers, Deno Deploy). Nieobsługiwane przez demona Omnitron
(tylko Node).

**Event-bus** — Dystrybucja zdarzeń między usługami. `titan-events`
dostarcza szynę działającą w obrębie procesu; `titan-notifications` dodaje trwałe dostarczanie między procesami.

## F {#f}

**Fan-out architecture** — Kształt produkcyjny: jedna aplikacja tożsamości
+ N aplikacji wyspecjalizowanych współdzielących JWT + rejestr sesji w Redis.

**`<Field>`** — Przestrzeń nazw pól formularzy Prism powiązanych z RHF (`Field.Text`,
`Field.Select`, …), współpracująca z `zodResolver` oraz opcjonalnym `<SchemaProvider>`
zapewniającym zlokalizowane generatory walidacji.

**Fleet** — Inwentarz zdalnych demonów adresowanych za pomocą aliasów.
Odrębne pojęcie od **cluster** (który dodaje wybór lidera).

**`forFeature(...)`** — Fabryka modułu dodająca dodatkową
konfigurację dla konkretnej funkcji (repozytoria, wskaźniki, nazwani klienci) po
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Fabryka modułu najwyższego poziomu. Konfiguracja synchroniczna vs asynchroniczna.

**`forWorker(...)`** — Fabryka specyficzna dla `titan-notifications`, przeznaczona dla
poda roboczego (w odróżnieniu od poda producenckiego).

## G {#g}

**Gateway** — Odwrotne proxy OpenResty/Lua dostarczane w pakiecie z Omnitron.
Udostępniane osobno dla każdego stosu; obsługuje tryb konserwacji w Lua.

**Glossary** — Ta strona.

## H {#h}

**Health probe** — Sprawdzenie żywotności/gotowości (Live/Ready) zwracające status
usługi. Zasilane przez wskaźniki `titan-health`.

**Hook** — Wywołanie zwrotne cyklu życia (`beforeStart`, `afterStart`,
`onHealthCheck` itd.) deklarowane w `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** — Deklaratywny mechanizm udostępniania (provisioner) w Omnitron dla
kontenerów Postgres / Redis / S3 / własnych kontenerów.
→ [Infrastruktura](../omnitron/infrastructure.md)

**`@Inject(token)`** — Dekorator DI oznaczający parametr lub
właściwość do rozwiązania na podstawie tokena.

**`@Injectable()`** — Dekorator klasy oznaczający klasę jako
możliwą do utworzenia przez kontener DI.

**`IProcessEntry`** — Specyfikacja pojedynczego procesu w `defineSystem`.
Staje się dokładnie jednym procesem potomnym (fork) — lub N procesami, jeśli `instances > 1`.

## J {#j}

**JWKS** — JSON Web Key Set. Klucze publiczne używane do weryfikacji tokenów RS256
JWT; rotowane za pośrednictwem adresu URL.

**JWT** — JSON Web Token. Domyślne poświadczenie uwierzytelniania.

## K {#k}

**Kb** — Framework bazy wiedzy zasilający `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + wtyczki dostarczane w `titan-database` —
RLS, miękkie usuwanie (soft-delete), znaczniki czasu, audyt.

## L {#l}

**L1 / L2 cache** — Dwupoziomowa pamięć podręczna: L1 w pamięci procesu (LRU/LFU),
L2 w Redis (trwała).

**Leader election** — Koordynacja oparta na dzierżawach PostgreSQL dla trybu klastra
(`discovery: 'postgres'`, `leaseTtlMs` domyślnie 15 s, `heartbeatInterval`
domyślnie 2 s).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` na providerach; `onStart`/`onStop` na klasach `@Module` oraz hookach `Application`).

**Logger** — Strukturalny logger oparty na pino; moduł wbudowany.

**Lua maintenance flag** — Przełącznik na poziomie Gateway w Redis; zmiana jego stanu
powoduje zwracanie kodu 503 ze stroną konserwacji bez konieczności restartu.

**Lumen** — Kompilator dokumentów i system publikacji (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Przegląd Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Standard pozwalający agentom AI
odkrywać i wywoływać narzędzia. Serwer MCP w Omnitron udostępnia 62 typowane narzędzia
(51 narzędzi demona + 11 narzędzi KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Binarny format serializacji. Domyślny format przesyłowy Netron;
zachowuje typy Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Podłączany hook wykonywany dla każdego wywołania. Trzy etapy:
pre-request / post-response / error.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Jednostka kompozycji. Klasa z `@Module({...})`.
Deklaruje providery + importy + eksporty.

**Module-worker mode** — Tryb uruchamiania na poziomie aplikacji, w którym każdy wpis
`IProcessEntry` stanowi osobny proces potomny (fork) importujący wyłącznie plik modułu
tego procesu. Porównaj z **classic mode**.

## N {#n}

**Nexus** — Autorski kontener DI używany przez Titan. Oparty na
tokenach klas; obsługuje wstrzykiwanie kontekstowe.

**Netron** — Płaszczyzna RPC systemu Titan. Ten sam `@Service` przez cztery
transporty. → [Netron](../titan/netron)

**Node** — Proces Node.js ALBO węzeł floty (maszyna).
Rozróżniane na podstawie kontekstu.

**`NodeInfo`** — Metadane pojedynczego węzła w warstwie Discovery: ID, adres,
usługi, znacznik czasu.

## O {#o}

**`OmnitronDaemon`** — Główna usługa RPC demona.
32 metody: start/stop/restart/scale/inspect/watch itp.
→ [Dokumentacja usług](../omnitron/services-reference.md)

**Operator** — Człowiek / agent obsługujący platformę przez CLI /
konsolę / MCP. Również: środkowa rola RBAC
(`viewer < operator < admin`).

**Orchestrator** — Podsystem wewnątrz demona obsługujący
uruchamianie poszczególnych aplikacji (bootstrap loader, ts-compiler, file-watcher,
dependency-resolver, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Równoważenie obciążenia Power-of-two-choices. Wybiera losowo 2
workery i kieruje ruch do mniej obciążonego. Zapewnia niemal optymalny balans.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Dekoratory cyklu życia
na metodach.

**`@Process()`** — Oznacza klasę jako proces roboczy (worker)
`titan-pm`.

**`@Public()`** — Wystawia metodę w Netron (rdzeń);
znacznik pomijania uwierzytelniania (titan-auth); znacznik IPC workera (titan-pm).
Trzy dekoratory o różnych efektach — rozróżniane po imporcie.

**Pillar** — Warstwa najwyższego poziomu w stosie: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Główny provider dla komponentów Prism;
konfiguruje motyw MUI, snackbar itp.

## Q {#q}

**Query cache** — Świadoma Reacta pamięć podręczna pakietu netron-react zbudowana na
QueryCache. Zasila `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Kontrola dostępu oparta na rolach (Role-Based Access Control). Trzy wbudowane role:
viewer, operator, admin.

**Reconciler** — Pętla podsystemu infrastruktury: zadeklarowane
usługi vs rzeczywiste kontenery; tworzy / odtwarza / restartuje /
usuwa.

**RLS** — Zabezpieczenia na poziomie wiersza (Row-Level Security). Funkcja Postgresa;
wtyczka Kysera w `titan-database` wymusza izolację najemców (tenantów) na warstwie SQL.

**Route** — W RPC: nic (usługi są właścicielami metod, a nie adresów URL).
W aplikacji webowej: ścieżka react-router-dom.

## S {#s}

**Sandbox** — Izolowany zakres DI dla konkretnego kontekstu. Używany do
obsługi żądań w środowisku multi-tenant.

**Schema-aware form** — Wzorzec `<SchemaProvider>` + `<Field>` w Prism.
Schemat steruje typem pola wejściowego, wymagalnością i ograniczeniami.

**Service** — Klasa z `@Service('name@version')`. Wystawia
metody `@Public()` przez Netron.

**Service descriptor** — Metadane czasu wykonania dotyczące usługi:
nazwa, wersja, metody, schematy. Zwracane przez
`getServiceDescriptor`.

**Session** — Sesja uwierzytelniania użytkownika. W aplikacjach Titan używających `@omnitron-dev/titan-auth/preset/shared-session`
identyfikatory sesji są przechowywane w Redis pod kluczem `omni:session:{sid}` z natychmiastowym
unieważnianiem przez usunięcie; sesje użytkowników Omnitron Console/demona są przechowywane w
PostgreSQL (`omnitron_sessions`).

**Stack** — Nazwane środowisko w projekcie (dev / staging /
prod). Każde może mieć własne nadpisania konfiguracji infrastruktury.

**Stale-while-revalidate** — Strategia cache: zwraca nieaktualne dane i odświeża je
w tle. Opcje o tej nazwie w `titan-cache` są zadeklarowane, lecz nie są
używane przez jego obecną implementację.

## T {#t}

**TTL** — Czas życia (Time-to-live). Używany dla wpisów cache, rekordów
sesji oraz sygnałów heartbeat w warstwie discovery.

**`titan-X`** — Osobno instalowalny oficjalny pakiet przestrzeni roboczej (np.
`titan-auth`, `titan-cache`).

**Topology** — Deklaracja `expose` / `access` na poziomie procesu
sterująca siatką usług międzyprocesowych (service mesh).

**Transport** — Format przesyłowy (wire format). Netron obsługuje cztery: HTTP, WS, TCP,
Unix.

**Tutorial** — 6-etapowy przewodnik wprowadzający.
→ [Samouczek](../tutorial)

## U {#u}

**Unix socket** — Lokalny mechanizm IPC. Domyślna płaszczyzna zarządzania
demona Omnitron (`~/.omnitron/daemon.sock`).

**Uptime bar** — 90-dniowa zielono-żółto-czerwona wizualizacja dla każdego węzła
w aplikacji webowej.

## V {#v}

**`@Validate({ input: schema })`** — Dekorator metody dołączający metadane walidacji
Zod używane przez `ValidationMiddleware` (który rzuca `ValidationError`
z `@omnitron-dev/titan/validation`). Automatyczna walidacja na warstwie przesyłu Netron
używa dekoratora klasy `@Contract(...)` i rzuca `TitanError` (`ErrorCode.INVALID_ARGUMENT`).

**Viewer** — Najniższa rola RBAC. Tylko do odczytu: lista / inspekcja /
status / metryki / stan zdrowia / logi.

## W {#w}

**WAL** — Write-Ahead Log (dziennik z wyprzedzeniem zapisu). Używany przez `titan-telemetry-relay`
do trwałego buforowania.

**Worker pool** — Wieloegzemplarzowa grupa procesów z równoważeniem obciążenia P2C;
zarządzana przez `titan-pm`.

## Z {#z}

**Zod** — Biblioteka schematów. Używana w całym stosie do walidacji,
konfiguracji i typów kontraktów. Reeksportowana z
`@omnitron-dev/titan/validation`.

**Zero codegen** — Charakterystyczna cecha stosu: brak
generowanego kodu między serwerem a klientem; jedynym źródłem prawdy
jest kompilator TypeScript.

## Zobacz też {#see-also}

- [Dokumentacja pakietów](./packages.md) — każdy pakiet npm
- [Architektura](../foundations/architecture.md) — co i gdzie pasuje
- [Porównanie](../comparison.md) — pojęcia w kontekście rozwiązań alternatywnych
