---
sidebar_position: 2
id: "pl/reference/glossary"
slug: "/pl/docs/reference/glossary"
title: "Słownik pojęć"
description: "Wszystkie pojęcia używane w całym stosie technologicznym wraz z odsyłaczami."
locale: "pl"
canonicalId: "reference/glossary"
canonicalSha256: "a5fc44c09cb1c7a7"
---

# Słownik pojęć {#glossary}

Pojęcia używane w całym stosie technologicznym. Z odsyłaczami; kliknij,
aby przejść do szczegółowej strony.

## A {#a}

**Application** — Główny obiekt Titan tworzony przez
`Application.create(module, options)`. Zarządza kontenerem DI,
transportami Netron oraz hookami cyklu życia.
→ [Aplikacja](../titan/application)

**`@Auth(opts)`** — Dekorator metody z `@omnitron-dev/titan/decorators`,
który zabezpiecza wywołanie RPC Netron według roli, uprawnienia lub polityki.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` udostępnia osobne
dekoratory `@RequireAuth` / `@RequireRole`.)
→ [Uwierzytelnianie Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Przeglądarkowy menedżer stanu uwierzytelniania
(z `@omnitron-dev/netron-browser`): przechowuje tokeny,
automatycznie je odświeża i synchronizuje między kartami.
→ [Uwierzytelnianie netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Wbudowany skaler puli workerów w `titan-pm`.
Dostosowuje wartość `instances` na podstawie użycia CPU, głębokości kolejki lub pamięci.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Wykładnicze opóźnienie między kolejnymi próbami ponowienia.
Wspólnym prymitywem jest `computeBackoff()`.

**`BackendPool`** — Wewnętrzny menedżer puli połączeń używany przez
`MultiBackendClient` (`createMultiBackendClient`) do leniwej inicjalizacji
backendów, zarządzania stanem zdrowia/wygaszania oraz cyklem życia (`MultiBackendClient`
kieruje wywołania do serwerów Netron według wzorca nazwy usługi za pośrednictwem `ServiceRouter`).
→ [Obsługa wielu backendów](../frontend/netron/multi-backend.md)

**Block** — Wysokopoziomowy komponent złożony Prism — `AuthBlock` (`AuthBlock.Login`,
`AuthBlock.Register` itp.), `<DashboardBlock>`, `<DataGridBlock>`.
→ [Bloki Prism](../frontend/prism/blocks.md)

**Bootstrap** — Punkt wejściowy na poziomie aplikacji eksportujący
`defineSystem({...})`. Orkiestrator importuje go, aby poznać
topologię procesów aplikacji.
→ [Konfiguracja](../omnitron/configuration.md)

## C {#c}

**Cache key** — `[service, method, args]` dla `useQuery`.
Argumenty są porównywane pod kątem głębokiej równości.

**`@Cacheable`** — Memoizuje wartość zwracaną przez metodę w `titan-cache`.

**`cuid`** — Odporny na kolizje generator identyfikatorów bezpiecznych w adresach URL.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Wyzwala się po N kolejnych błędach;
przez okres wyciszenia natychmiast zwraca błąd (fail-fast). Przechodzi w stan półotwarty z jedną próbą testową.
→ [Klient przeglądarkowy / Interfejs Fluent HTTP](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Starszy tryb uruchamiania aplikacji (`mode: 'classic'`, `entry.script`),
który forkuje pojedynczy samodzielny skrypt bez `bootstrap` / `defineSystem()`.
Porównaj z **trybem bootstrap** (`mode: 'bootstrap'`, `entry.bootstrap`), który
ładuje `defineSystem()` i nadzoruje poszczególne procesy oraz pule workerów.

**Cluster** — Zbiór demonów Omnitron z elekcją lidera i
replikacją stanu. Różni się od **floty** (brak elekcji).
→ [Klaster + Flota](../omnitron/cluster.md)

**`cnf.fp`** — Deklaracja JWT wiążąca krótkotrwały token dostępowy z
identyfikatorem długotrwałego tokenu odświeżania za pomocą HMAC. Natychmiast unieważnia
token dostępowy w momencie rotacji łańcucha odświeżania.

**Codegen** — Etap translacji między serwerem a klientem (np.
OpenAPI → TS, protobuf → TS). Ten stos używa **zero** codegenu.

**Container** — Rejestr DI; rozwiązuje zależności i buforuje dostawców.
Zbudowany na prymitywie Nexus.

**Container identity check** — Zabezpieczenie czasu uruchamiania gwarantujące, że
klasa `Container` importowana przez moduły aplikacji jest fizycznie
tą samą klasą co klasa demona. Różne wersje powodują
jawny błąd zamiast trudnych do zdiagnozowania awarii.

**Contextual injection** — Ten sam token DI, różni dostawcy
dobierani na podstawie kontekstu żądania (multi-tenant, wiele środowisk).

**Contract** — Interfejs usługi w TypeScript. Kontrakt
między serwerem a klientem.

## D {#d}

**Daemon** — Długodziałający proces nadzorczy Omnitron.
Działa stale; wszystko inne (CLI, aplikacja webowa) ma charakter przejściowy.
→ [Demon](../omnitron/daemon.md)

**Decorator** — Składnia metadanych TypeScript. `@Service`,
`@Public`, `@Inject` itd. Napędza gramatykę DI i Netron.
→ [Katalog dekoratorów](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Funkcja w `omnitron.config.ts`
deklarująca ekosystem (aplikacje, stosy, infrastrukturę,
nadzór).

**`defineSystem(definition)`** — Funkcja w pliku `bootstrap.ts` danej aplikacji
deklarująca topologię procesów (`IProcessEntry[]`).

**DI** — Wstrzykiwanie zależności (Dependency Injection). Kontener rozwiązuje zależności
zadeklarowane w konstruktorze lub przez `@Inject(token)`.

**Discovery** — Prymityw wykrywania usług (`titan-discovery`).
Rejestr oparty na Redisie z sygnałami heartbeat; świadomy wielu podów.

**DLQ** — Kolejka utraconych komunikatów (Dead-letter queue). Nieudane powiadomienia trafiają tutaj
do ręcznej inspekcji.

**DTO** — Obiekt transferu danych (Data Transfer Object). Typowana struktura zwracana przez
metodę RPC.

## E {#e}

**Ecosystem** — Najwyższego poziomu konfiguracja projektu (`omnitron.config.ts`).
Zawiera listę aplikacji, stosów, nadzoru i infrastruktury.

**Edge** — Środowiska uruchomieniowe zaprojektowane dla krótkotrwałych żądań blisko użytkowników
(Cloudflare Workers, Deno Deploy). Nie są obsługiwane przez demona Omnitron
(tylko Node).

**Event-bus** — Międzyusługowa dystrybucja zdarzeń. `titan-events`
dostarcza szynę w ramach procesu; `titan-notifications` dodaje międzyprocesowe
trwałe dostarczanie.

## F {#f}

**Fan-out architecture** — Wzorzec produkcyjny: jedna aplikacja tożsamości
+ N aplikacji specjalistycznych współdzielących JWT oraz rejestr sesji w Redisie.

**`<Field>`** — Przestrzeń nazw pól formularzy Prism powiązana z RHF (`Field.Text`,
`Field.Select`, …), współpracująca z `zodResolver` oraz opcjonalnymi zlokalizowanymi
konstruktorami walidacji `<SchemaProvider>`.

**Fleet** — Inwentarz zdalnych demonów adresowanych po aliasie.
Odrębny od **klastra** (który dodaje elekcję lidera).

**`forFeature(...)`** — Fabryka modułu dodająca dodatkową
konfigurację specyficzną dla funkcji (repozytoria, wskaźniki, nazwani klienci) po
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Najwyższego poziomu fabryka modułu. Konfiguracja synchroniczna vs asynchroniczna.

**`forWorker(...)`** — Fabryka specyficzna dla `titan-notifications`, przeznaczona dla
poda workera (w przeciwieństwie do poda producenta).

## G {#g}

**Gateway** — Odwrotne proxy OpenResty/Lua dostarczane z Omnitron.
Tworzone dla każdego stosu; obsługuje tryb konserwacji w Lua.

**Glossary** — Niniejsza strona.

## H {#h}

**Health probe** — Kontrola Live/Ready zwracająca status
usługi. Zasilana przez wskaźniki `titan-health`.

**Hook** — Wywołanie zwrotne cyklu życia (`beforeStart`, `afterStart`,
`onHealthCheck` itd.) zadeklarowane w `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** — Deklaratywny mechanizm aprowizacji Omnitron
dla Postgres / Redis / S3 / niestandardowych kontenerów.
→ [Infrastruktura](../omnitron/infrastructure.md)

**`@Inject(token)`** — Dekorator DI oznaczający parametr lub
właściwość do rozwiązania na podstawie tokenu.

**`@Injectable()`** — Dekorator klasy oznaczający klasę jako
możliwą do utworzenia przez kontener DI.

**`IProcessEntry`** — Specyfikacja pojedynczego procesu w `defineSystem`.
Staje się dokładnie jednym forkiem (lub N, jeśli `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Klucze publiczne używane do weryfikacji tokenów
JWT RS256; rotowane przez adres URL.

**JWT** — JSON Web Token. Domyślne poświadczenie uwierzytelniania.

## K {#k}

**Kb** — Framework bazy wiedzy zasilający `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + wtyczki dostarczane w `titan-database` —
RLS, miękkie usuwanie, znaczniki czasu, audyt.

## L {#l}

**L1 / L2 cache** — Dwupoziomowa pamięć podręczna: L1 w ramach procesu (LRU/LFU),
L2 w Redisie (trwała).

**Leader election** — Koordynacja oparta na dzierżawie w PostgreSQL dla trybu klastra
(`discovery: 'postgres'`, `leaseTtlMs` domyślnie 15 s, `heartbeatInterval`
domyślnie 2 s).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` na dostawcach; `onStart`/`onStop` na klasach `@Module` i hookach `Application`).

**Logger** — Ustrukturyzowany logger oparty na pino; wbudowany moduł.

**Lua maintenance flag** — Przełącznik na poziomie bramy w Redisie; przełącz
go, aby zwracać 503 ze stroną konserwacji bez restartu.

**Lumen** — Kompilator dokumentów i system publikacji (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Przegląd Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Standard pozwalający agentom AI
wykrywać i wywoływać narzędzia. Serwer MCP w Omnitron udostępnia 62 typowane narzędzia
(51 narzędzi demona + 11 narzędzi KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Binarny format serializacji. Domyślny format przesyłowy Netron;
zachowuje typy Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Podpinany hook wywoływany dla każdego żądania. Trzy etapy:
przed żądaniem / po odpowiedzi / błąd.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Jednostka kompozycji. Klasa z `@Module({...})`.
Deklaruje dostawców + importy + eksporty.

**Module-worker mode** — Tryb uruchamiania na poziomie aplikacji, w którym każdy
`IProcessEntry` jest osobnym forkiem importującym wyłącznie
plik modułu tego procesu. Porównaj z **trybem classic**.

## N {#n}

**Nexus** — Autorski kontener DI używany przez Titan. Oparty na
tokenach klas; obsługuje wstrzykiwanie kontekstowe.

**Netron** — Warstwa RPC w Titan. Ten sam `@Service` przez cztery
transporty. → [Netron](../titan/netron)

**Node** — Proces Node.js LUB węzeł floty (maszyna).
Rozróżniane na podstawie kontekstu.

**`NodeInfo`** — Metadane pojedynczego węzła w Discovery: ID, adres,
usługi, znacznik czasu.

## O {#o}

**`OmnitronDaemon`** — Główna usługa RPC demona.
32 metody: start/stop/restart/scale/inspect/watch itp.
→ [Dokumentacja usług](../omnitron/services-reference.md)

**Operator** — Człowiek / agent obsługujący platformę przez CLI /
konsolę / MCP. Również: środkowa rola RBAC
(`viewer < operator < admin`).

**Orchestrator** — Podsystem wewnątrz demona obsługujący
uruchamianie aplikacji (loader bootstrapu, kompilator ts, obserwator plików,
resolver zależności, …).
→ [Orkiestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Równoważenie obciążenia Power-of-two-choices. Wybierz 2 losowych
workerów; wyślij do mniej obciążonego. Bliskie optymalnemu rozłożenie ruchu.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Dekoratory cyklu życia
na metodach.

**`@Process()`** — Oznacza klasę jako proces roboczy `titan-pm`.

**`@Public()`** — Udostępnia metodę w Netron (rdzeń);
znacznik pominięcia uwierzytelniania (titan-auth); znacznik IPC workera (titan-pm).
Trzy dekoratory o różnych efektach — rozróżniane przez import.

**Pillar** — Najwyższego poziomu warstwa stosu: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Główny dostawca dla komponentów Prism;
konfiguruje motyw MUI, snackbar itp.

## Q {#q}

**Query cache** — Świadoma Reacta pamięć podręczna `netron-react` zbudowana na
QueryCache. Zasila `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Kontrola dostępu oparta na rolach (Role-Based Access Control). Trzy wbudowane role:
viewer, operator, admin.

**Reconciler** — Pętla podsystemu infrastruktury: zadeklarowane
usługi vs rzeczywiste kontenery; tworzenie / odtwarzanie / restart /
usuwanie.

**RLS** — Zabezpieczenia na poziomie wiersza (Row-Level Security). Funkcja Postgresa; wtyczka Kysera w `titan-database`
wymusza izolację najemców w warstwie SQL.

**Route** — W RPC: nic (usługi posiadają metody, nie adresy URL).
W aplikacji webowej: ścieżka react-router-dom.

## S {#s}

**Sandbox** — Izolowany zakres DI dla danego kontekstu. Używany do
obsługi żądań wielonajemcowych.

**Schema-aware form** — Wzorzec `<SchemaProvider>` + `<Field>`
w Prism. Schemat steruje typem pola, wymagalnością i ograniczeniami.

**Service** — Klasa z `@Service('name@version')`. Udostępnia
metody `@Public()` przez Netron.

**Service descriptor** — Metadane czasu wykonania dotyczące usługi:
nazwa, wersja, metody, schematy. Zwracane przez
`getServiceDescriptor`.

**Session** — Sesja uwierzytelniania użytkownika. W aplikacjach Titan korzystających z `@omnitron-dev/titan-auth/preset/shared-session`
identyfikatory sesji są przechowywane w Redisie pod kluczem `omni:session:{sid}` z natychmiastowym
unieważnianiem poprzez usunięcie; sesje użytkowników w Konsoli/demonie Omnitron są przechowywane w
PostgreSQL (`omnitron_sessions`).

**Stack** — Nazwane środowisko w projekcie (dev / staging /
prod). Każde może mieć własne nadpisania infrastruktury.

**Stale-while-revalidate** — Strategia buforowania: zwracaj nieaktualne dane i odświeżaj
w tle. Opcje `titan-cache` o tej nazwie są zadeklarowane, lecz nie
są używane przez obecną implementację.

## T {#t}

**TTL** — Czas życia (Time-to-live). Używany dla wpisów pamięci podręcznej, rekordów
sesji i sygnałów heartbeat w Discovery.

**`titan-X`** — Instalowany osobno oficjalny pakiet workspace'u (np.
`titan-auth`, `titan-cache`).

**Topology** — Deklaracja `expose` /
`access` na poziomie procesu kontrolująca międzyprocesową siatkę usług.

**Transport** — Format przesyłu. Netron obsługuje cztery: HTTP, WS, TCP,
Unix.

**Tutorial** — 6-etapowe wprowadzenie krok po kroku.
→ [Samouczek](../tutorial)

## U {#u}

**Unix socket** — Lokalny mechanizm IPC. Domyślna
płaszczyzna zarządzania demona Omnitron (`~/.omnitron/daemon.sock`).

**Uptime bar (Pasek dostępności)** — 90-dniowa zielono-żółto-czerwona wizualizacja dla każdego węzła
w aplikacji webowej.

## V {#v}

**`@Validate({ input: schema })`** — Dekorator uruchamiający schemat Zod przed
wykonaniem ciała metody. Nieprawidłowe dane wejściowe rzucają `Errors.validation`.

**Viewer** — Najniższa rola RBAC. Wyłącznie do odczytu: wyświetlanie listy / inspekcja /
status / metryki / stan zdrowia / logi.

## W {#w}

**WAL** — Write-Ahead Log (dziennik z wyprzedzającym zapisem). Wykorzystywany przez `titan-telemetry-relay` do
trwałego buforowania.

**Worker pool (Pula workerów)** — Wieloinstancyjna grupa procesów z równoważeniem obciążenia P2C;
zarządzana przez `titan-pm`.

## Z {#z}

**Zod** — Biblioteka schematów. Wykorzystywana w całym projekcie do walidacji,
konfiguracji i typów kontraktowych. Reeksportowana z
`@omnitron-dev/titan/validation`.

**Zero codegen** — Znak rozpoznawczy tego stosu: brak
generowanego kodu między serwerem a klientem; jedynym źródłem prawdy
jest kompilator TypeScript.

## Zobacz też {#see-also}

- [Dokumentacja pakietów](./packages.md) — każdy pakiet npm
- [Architektura](../foundations/architecture.md) — co i gdzie pasuje
- [Porównanie](../comparison.md) — pojęcia w kontekście alternatyw
