---
sidebar_position: 2
id: "pl/reference/glossary"
slug: "/pl/docs/reference/glossary"
title: "Słownik pojęć"
description: "Wszystkie pojęcia używane w całym stosie technologicznym wraz z odsyłaczami."
locale: "pl"
canonicalId: "reference/glossary"
canonicalSha256: "76d4ebdefb9ebd66"
---

# Słownik pojęć {#glossary}

Pojęcia używane w całym stosie technologicznym. Zawierają odsyłacze — kliknij link, aby przejść do szczegółowej strony.

## A {#a}

**Application** — Główny obiekt Titan tworzony przez
`Application.create(module, options)`. Zarządza kontenerem DI,
transportami Netron oraz hookami cyklu życia.
→ [Application](../titan/application)

**`@Auth(opts)`** — Dekorator metody z `@omnitron-dev/titan/decorators`,
który ogranicza dostęp do wywołania Netron RPC według roli, uprawnienia lub polityki.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` udostępnia osobne
dekoratory `@RequireAuth` / `@RequireRole`.)
→ [Uwierzytelnianie Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Menedżer stanu uwierzytelniania po stronie przeglądarki
(z `@omnitron-dev/netron-browser`): przechowuje tokeny,
automatycznie je odświeża i synchronizuje między kartami.
→ [Uwierzytelnianie netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Wbudowany skaler puli workerów w `titan-pm`.
Dostosowuje liczbę `instances` na podstawie użycia CPU, głębokości kolejki lub pamięci.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Wykładnicze opóźnienie między kolejnymi próbami ponowienia.
Wspólnym prymitywem jest `computeBackoff()`.

**`BackendPool`** — Klient RPC obsługujący wiele backendów; kieruje wywołania do
różnych serwerów Netron na podstawie wzorca nazwy usługi.
→ [Obsługa wielu backendów](../frontend/netron/multi-backend.md)

**Block** — Wysokopoziomowy komponent złożony Prism — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Bloki Prism](../frontend/prism/blocks.md)

**Bootstrap** — Punkt wejścia aplikacji eksportujący
`defineSystem({...})`. Orchestrator importuje go, aby poznać
topologię procesów aplikacji.
→ [Konfiguracja](../omnitron/configuration.md)

## C {#c}

**Cache key** — Klucz pamięci podręcznej `[service, method, args]` dla `useQuery`.
Argumenty są porównywane przez głęboką równość (deep-equal).

**`@Cacheable`** — Zapamiętuje (memoizuje) wartość zwracaną przez metodę w `titan-cache`.

**`cuid`** — Odporny na kolizje, bezpieczny w adresach URL generator identyfikatorów.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Wyzwala się po N kolejnych niepowodzeniach;
natychmiast zwraca błąd (fail-fast) przez czas wyciszenia. Przechodzi w stan półotwarty z jednym żądaniem próbnym.
→ [Klient przeglądarkowy / Interfejs Fluent HTTP](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Tryb uruchamiania aplikacji, w którym jeden proces potomny (fork) wykonuje
pełny bootstrap od początku do końca. Porównaj z **module-worker mode**.

**Cluster** — Zbiór daemonów Omnitron z elekcją lidera i
replikacją stanu. Różni się od **fleet** (brak elekcji).
→ [Klaster + Flota](../omnitron/cluster.md)

**`cnf.fp`** — Deklaracja (claim) JWT wiążąca krótkotrwały token dostępu (access token) z
identyfikatorem długotrwałego tokena odświeżania (refresh token) za pomocą HMAC. Natychmiast unieważnia
token dostępu przy rotacji łańcucha odświeżania.

**Codegen** — Etap generowania kodu między serwerem a klientem (np.
OpenAPI → TS, protobuf → TS). Ten stos technologiczny nie używa codegenu (**zero** codegen).

**Container** — Rejestr DI; rozwiązuje zależności i buforuje dostawców (providers).
Zbudowany na bazie prymitywu Nexus.

**Container identity check** — Zabezpieczenie na etapie uruchamiania gwarantujące, że
klasa `Container` importowana przez moduły aplikacji jest fizycznie
tą samą klasą co klasa daemona. Różne wersje powodują
jawny błąd zamiast trudnych do zdiagnozowania awarii.

**Contextual injection** — Ten sam token DI, różni dostawcy
wybierani dla kontekstu żądania (multi-tenant, wiele środowisk).

**Contract** — Interfejs usługi w TypeScript. Kontrakt
między serwerem a klientem.

## D {#d}

**Daemon** — Długo działający proces nadzorujący Omnitron.
Działa stale; wszystko inne (CLI, aplikacja webowa) ma charakter przejściowy.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — Składnia metadanych w TypeScript. `@Service`,
`@Public`, `@Inject` itd. Napędza gramatykę DI i Netron.
→ [Katalog dekoratorów](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Funkcja w `omnitron.config.ts`,
która deklaruje ekosystem (aplikacje, stacki, infrastrukturę,
nadzór).

**`defineSystem(definition)`** — Funkcja w pliku `bootstrap.ts` danej aplikacji,
która deklaruje topologię procesów (`IProcessEntry[]`).

**DI** — Wstrzykiwanie zależności (Dependency Injection). Kontener rozwiązuje zależności
zadeklarowane w konstruktorze lub przez `@Inject(token)`.

**Discovery** — Prymityw odkrywania usług (`titan-discovery`).
Rejestr oparty na Redis z sygnałami heartbeat; świadomy pracy wielopodowej.

**DLQ** — Kolejka niedostarczonych wiadomości (Dead-Letter Queue). Trafiają tu nieudane powiadomienia do
ręcznej inspekcji.

**DTO** — Obiekt transferu danych (Data Transfer Object). Typowana struktura zwracana przez
metodę RPC.

## E {#e}

**Ecosystem** — Konfiguracja projektu najwyższego poziomu (`omnitron.config.ts`).
Wymienia aplikacje, stacki, nadzór i infrastrukturę.

**Edge** — Środowiska uruchomieniowe zaprojektowane dla krótkotrwałych żądań blisko użytkowników
(Cloudflare Workers, Deno Deploy). Nieobsługiwane przez daemona Omnitron
(wyłącznie Node).

**Event-bus** — Szyna zdarzeń do dystrybucji zdarzeń między usługami. `titan-events`
dostarcza szynę wewnątrzprocesową; `titan-notifications` dodaje trwałe dostarczanie
międzyprocesowe.

## F {#f}

**Fan-out architecture** — Architektura produkcyjna: jedna aplikacja tożsamości
+ N wyspecjalizowanych aplikacji współdzielących JWT i rejestr sesji w Redis.

**`<Field>`** — Przestrzeń nazw pól formularza Prism powiązana z RHF (`Field.Text`,
`Field.Select`, …), połączona z `zodResolver` i opcjonalnymi zlokalizowanymi kreatorami walidacji `<SchemaProvider>`.

**Fleet** — Inwentarz zdalnych daemonów adresowanych po aliasie.
Odrębne od **cluster** (który dodaje elekcję lidera).

**`forFeature(...)`** — Fabryka modułu dodająca po `forRoot`
dodatkową konfigurację dla konkretnej funkcji (repozytoria, wskaźniki, nazwani klienci).

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Fabryka modułu najwyższego poziomu. Konfiguracja synchroniczna vs asynchroniczna.

**`forWorker(...)`** — Fabryka specyficzna dla `titan-notifications` przeznaczona dla
poda workera (w odróżnieniu od poda producenta).

## G {#g}

**Gateway** — Odwrotne proxy OpenResty/Lua dołączone do Omnitron.
Prowizjonowane na poziomie stacka; obsługuje tryb konserwacji w Lua.

**Glossary** — Ta strona (słownik pojęć).

## H {#h}

**Health probe** — Sprawdzenie Live/Ready zwracające status
usługi. Napędzane przez wskaźniki `titan-health`.

**Hook** — Wywołanie zwrotne cyklu życia (`beforeStart`, `afterStart`,
`onHealthCheck` itd.) zadeklarowane w `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** — Deklaratywny prowizjoner Omnitron
dla Postgres / Redis / S3 / własnych kontenerów.
→ [Infrastruktura](../omnitron/infrastructure.md)

**`@Inject(token)`** — Dekorator DI oznaczający parametr lub
właściwość do rozwiązania na podstawie tokena.

**`@Injectable()`** — Dekorator klasy oznaczający klasę jako
możliwą do utworzenia przez kontener DI.

**`IProcessEntry`** — Specyfikacja procesu w `defineSystem`.
Staje się dokładnie jednym procesem potomnym (fork) lub N procesami, jeśli `instances > 1`.

## J {#j}

**JWKS** — JSON Web Key Set. Klucze publiczne służące do weryfikacji tokenów JWT
RS256; rotowane przez adres URL.

**JWT** — JSON Web Token. Domyślne poświadczenie uwierzytelniania.

## K {#k}

**Kb** — Framework bazy wiedzy napędzający `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely wraz z wtyczkami dostarczany w `titan-database` —
RLS, miękkie usuwanie (soft-delete), znaczniki czasu, audyt.

## L {#l}

**L1 / L2 cache** — Dwupoziomowa pamięć podręczna: L1 w pamięci procesu (LRU/LFU),
L2 w Redis (trwała).

**Leader election** — Koordynacja oparta na dzierżawach (lease) w PostgreSQL dla trybu klastra
(`discovery: 'postgres'`, `leaseTtlMs` domyślnie 15 s, `heartbeatInterval`
domyślnie 2 s).

**Lifecycle** — Cykl życia: `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` na dostawcach; `onStart`/`onStop` na klasach `@Module` oraz hookach `Application`).

**Logger** — Strukturalny logger oparty na pino; wbudowany moduł.

**Lua maintenance flag** — Przełącznik na poziomie bramy (gateway) w Redis; przełączenie
zwraca kod 503 ze stroną konserwacji bez restartu.

**Lumen** — Kompilator dokumentów i system publikacji (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Przegląd Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Standard umożliwiający agentom AI
odkrywanie i wywoływanie narzędzi. Serwer MCP w Omnitron udostępnia 60 typowanych narzędzi
(49 narzędzi daemona + 11 narzędzi KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Binarny format serializacji. Domyślny format przesyłania danych w Netron;
zachowuje typy Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Podłączany hook wykonywany dla każdego wywołania. Trzy etapy:
przed żądaniem (pre-request) / po odpowiedzi (post-response) / błąd (error).
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Jednostka kompozycji. Klasa z `@Module({...})`.
Deklaruje dostawców (providers), importy i eksporty.

**Module-worker mode** — Tryb uruchamiania aplikacji, w którym każdy wpis
`IProcessEntry` jest osobnym procesem potomnym (fork) importującym wyłącznie
plik modułu tego procesu. Porównaj z **classic mode**.

## N {#n}

**Nexus** — Własny kontener DI używany przez Titan. Oparty na tokenach klasowych;
obsługuje wstrzykiwanie kontekstowe.

**Netron** — Warstwa RPC w Titan. Ten sam `@Service` dostępny przez cztery
transporty. → [Netron](../titan/netron)

**Node** — Proces Node.js ALBO węzeł floty (maszyna).
Rozróżniane na podstawie kontekstu.

**`NodeInfo`** — Metadane węzła w systemie odkrywania usług (Discovery): ID, adres,
usługi, znacznik czasu.

## O {#o}

**`OmnitronDaemon`** — Główna usługa RPC daemona.
32 metody: start/stop/restart/scale/inspect/watch itp.
→ [Dokumentacja usług](../omnitron/services-reference.md)

**Operator** — Człowiek lub agent obsługujący platformę przez CLI /
konsolę / MCP. Również: środkowa rola RBAC
(`viewer < operator < admin`).

**Orchestrator** — Podsystem wewnątrz daemona obsługujący
uruchamianie poszczególnych aplikacji (bootstrap loader, ts-compiler, file-watcher,
dependency-resolver, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Równoważenie obciążenia metodą Power-of-Two-Choices. Wybiera 2 losowych
workerów i kieruje żądanie do mniej obciążonego. Zapewnia niemal optymalny rozkład.

**PaaS** — Platforma jako usługa (Platform-as-a-Service). Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Dekoratory cyklu życia
stosowane na metodach.

**`@Process()`** — Oznacza klasę jako proces roboczy (worker)
`titan-pm`.

**`@Public()`** — Udostępnia metodę w Netron (core);
znacznik pominięcia uwierzytelniania (titan-auth); znacznik IPC workera (titan-pm).
Trzy dekoratory o różnym działaniu — rozróżniane po imporcie.

**Pillar** — Najwyższa warstwa stosu technologicznego: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Główny dostawca (provider) dla komponentów Prism;
konfiguruje motyw MUI, snackbar itp.

## Q {#q}

**Query cache** — Świadoma Reacta pamięć podręczna pakietu netron-react zbudowana na bazie
QueryCache. Napędza `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Kontrola dostępu oparta na rolach (Role-Based Access Control). Trzy wbudowane role:
viewer, operator, admin.

**Reconciler** — Pętla podsystemu infrastruktury: porównuje zadeklarowane
usługi z rzeczywistymi kontenerami; tworzy / odtwarza / restartuje /
usuwa.

**RLS** — Zabezpieczenia na poziomie wierszy (Row-Level Security). Funkcja Postgresa; wtyczka Kysera
z `titan-database` wymusza izolację najemców (tenantów) w warstwie SQL.

**Route** — W RPC: nie występuje (usługi udostępniają metody, a nie adresy URL).
W aplikacji webowej: ścieżka react-router-dom.

## S {#s}

**Sandbox** — Izolowany zakres DI dla danego kontekstu. Używany do
obsługi żądań w środowisku multi-tenant.

**Schema-aware form** — Wzorzec `<SchemaProvider>` + `<Field>`
w Prism. Schemat steruje typem pola, wymagalnością i ograniczeniami.

**Service** — Klasa z dekoratorem `@Service('name@version')`. Udostępnia
metody `@Public()` przez Netron.

**Service descriptor** — Metadane czasu wykonania dotyczące usługi:
nazwa, wersja, metody, schematy. Zwracane przez
`getServiceDescriptor`.

**Session** — Sesja uwierzytelniania użytkownika. Identyfikator przechowywany w Redis pod kluczem
`omni:session:{sid}`; natychmiastowe unieważnienie przez usunięcie.

**Stack** — Nazwane środowisko w projekcie (dev / staging /
prod). Każde może mieć własne nadpisania konfiguracji infrastruktury.

**Stale-while-revalidate** — Strategia pamięci podręcznej: serwuje nieaktualne dane i odświeża je
w tle. Opcje w `titan-cache` o tej nazwie są zadeklarowane, lecz nie są jeszcze
wykorzystywane przez obecną implementację.

## T {#t}

**TTL** — Czas życia (Time-to-live). Stosowany dla wpisów pamięci podręcznej, rekordów
sesji oraz sygnałów heartbeat w systemie odkrywania usług.

**`titan-X`** — Osobno instalowalny oficjalny pakiet przestrzeni roboczej (np.
`titan-auth`, `titan-cache`).

**Topology** — Deklaracja `expose` /
`access` na poziomie procesu kontrolująca międzyprocesową siatkę usług (service mesh).

**Transport** — Protokół / format transmisji. Netron obsługuje cztery: HTTP, WS, TCP,
Unix.

**Tutorial** — 6-etapowy przewodnik krok po kroku.
→ [Samouczek](../tutorial)

## U {#u}

**Unix socket** — Lokalny mechanizm komunikacji międzyprocesowej (IPC). Domyślna płaszczyzna
zarządzania daemona Omnitron (`~/.omnitron/daemon.sock`).

**Uptime bar** — 90-dniowa wizualizacja dostępności (zielony/żółty/czerwony) dla każdego węzła
w aplikacji webowej.

## V {#v}

**`@Validate({ input: schema })`** — Dekorator uruchamiający schemat zod przed
ciałem metody. Nieprawidłowe dane wejściowe rzucają `Errors.validation`.

**Viewer** — Najniższa rola RBAC. Tylko do odczytu: list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Write-Ahead Log (dziennik z wyprzedzającym zapisem). Używany przez `titan-telemetry-relay` do trwałego buforowania.

**Worker pool** — Pula workerów: wieloinstancyjna grupa procesów z równoważeniem obciążenia P2C; zarządzana przez `titan-pm`.

## Z {#z}

**Zod** — Biblioteka schematów. Używana w całym stosie do walidacji, konfiguracji i typów kontraktów. Reeksportowana z `@omnitron-dev/titan/validation`.

**Zero codegen** — Charakterystyczna cecha stosu: brak generowanego kodu między serwerem a klientem; jedynym źródłem prawdy jest kompilator TypeScript.

## Zobacz też {#see-also}

- [Dokumentacja pakietów](./packages.md) — każdy pakiet npm
- [Architektura](../foundations/architecture.md) — co gdzie pasuje
- [Porównanie](../comparison.md) — pojęcia w kontekście alternatyw
