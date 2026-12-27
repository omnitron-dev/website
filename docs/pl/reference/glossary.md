---
sidebar_position: 2
id: "pl/reference/glossary"
slug: "/pl/docs/reference/glossary"
title: "Słownik pojęć"
description: "Wszystkie pojęcia używane w całym stosie technologicznym wraz z odsyłaczami."
locale: "pl"
canonicalId: "reference/glossary"
canonicalSha256: "b07822155016a4fc"
---

# Słownik pojęć {#glossary}

Pojęcia używane w całym stosie technologicznym. Wpis zawiera odsyłacze —
kliknij wybrany link, aby przejść do szczegółowego opisu.

## A {#a}

**Application** — Główny obiekt Titan tworzony przez
`Application.create(module, options)`. Jest właścicielem kontenera DI,
transportów Netron oraz hooków cyklu życia.
→ [Application](../titan/application)

**`@Auth(opts)`** — Dekorator metody z pakietu `titan-auth`, który
ogranicza dostęp do wywołania RPC według roli. `@Auth({roles: ['admin']})`.
→ [Dekoratory uwierzytelniania](../titan/modules/auth.mdx#decorators)

**`AuthenticationClient`** — Przeglądarkowy menedżer stanu uwierzytelniania
(z `@omnitron-dev/netron-browser/auth`): przechowuje tokeny,
automatycznie je odświeża i synchronizuje między kartami.
→ [Uwierzytelnianie w netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Wbudowany skaler puli workerów z pakietu `titan-pm`.
Dostosowuje liczbę `instances` na podstawie użycia CPU, głębokości kolejki i pamięci.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Wykładnicze opóźnienie między kolejnymi próbami ponowienia.
Wspólnym prymitywem jest `computeBackoff()`.

**`BackendPool`** — Klient RPC dla wielu backendów; kieruje wywołania do
różnych serwerów Netron na podstawie wzorca nazwy serwisu.
→ [Wiele backendów](../frontend/netron/multi-backend.md)

**Block** — Wysokopoziomowy komponent złożony biblioteki Prism — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Bloki Prism](../frontend/prism/blocks.md)

**Bootstrap** — Punkt wejściowy aplikacji eksportujący
`defineSystem({...})`. Orkiestrator importuje go, aby poznać
topologię procesów aplikacji.
→ [Konfiguracja](../omnitron/configuration.md)

## C {#c}

**Cache key** (klucz pamięci podręcznej) — `[service, method, args]` dla `useQuery`.
Argumenty są porównywane przez głęboką równość (deep-equal).

**`@Cacheable`** — Memoizuje wartość zwracaną przez metodę w `titan-cache`.

**`cuid`** — Generator identyfikatorów odpornych na kolizje i bezpiecznych w adresach URL.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** (bezpiecznik) — Otwiera się po N kolejnych błędach
i przez czas wyciszenia natychmiast odrzuca wywołania (fail-fast). Przechodzi w stan półotwarty z jednym wywołaniem próbnym.
→ [Klient przeglądarkowy / Płynny interfejs HTTP](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** (tryb klasyczny) — Tryb uruchamiania aplikacji, w którym jeden fork wykonuje
pełny bootstrap od początku do końca. Porównaj z **module-worker mode**.

**Cluster** (klaster) — Zbiór demonów Omnitron z wyborem lidera oraz
replikacją stanu. Różni się od **fleet** (brak wyboru lidera).
→ [Klaster i flota](../omnitron/cluster.md)

**`cnf.fp`** — Deklaracja JWT wiążąca krótkotrwały token dostępowy z
identyfikatorem długotrwałego tokena odświeżającego za pomocą HMAC. Natychmiast unieważnia
token dostępowy przy rotacji łańcucha odświeżania.

**Codegen** (generowanie kodu) — Etap tłumaczenia między serwerem a klientem (np.
OpenAPI → TS, protobuf → TS). Ten stos technologiczny korzysta z **zero** codegenu.

**Container** (kontener) — Rejestr DI; rozwiązuje i buforuje dostawców.
Zbudowany na prymitywie Nexus.

**Container identity check** (sprawdzenie tożsamości kontenera) — Zabezpieczenie przy starcie gwarantujące, że
klasa `Container` zaimportowana przez moduły aplikacji jest fizycznie
tą samą klasą co w demonie. Różne wersje powodują
jawny błąd zamiast trudnej do zdiagnozowania awarii.

**Contextual injection** (wstrzykiwanie kontekstowe) — Ten sam token DI, różni dostawcy
wybierani w zależności od kontekstu żądania (multi-tenancy, wiele środowisk).

**Contract** (kontrakt) — Interfejs serwisu w TypeScript. Kontrakt
między serwerem a klientem.

## D {#d}

**Daemon** (demon) — Długo działający proces nadzorczy Omnitron.
Działa nieprzerwanie; cała reszta (CLI, aplikacja webowa) ma charakter tymczasowy.
→ [Demon](../omnitron/daemon.md)

**Decorator** (dekorator) — Składnia metadanych TypeScript. `@Service`,
`@Public`, `@Inject` itd. Napędza gramatykę DI + Netron.
→ [Katalog dekoratorów](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Funkcja w `omnitron.config.ts`
deklarująca ekosystem (aplikacje, stosy, infrastrukturę,
nadzór).

**`defineSystem(definition)`** — Funkcja w pliku `bootstrap.ts` danej aplikacji
deklarująca topologię procesów (`IProcessEntry[]`).

**DI** — Wstrzykiwanie zależności (Dependency injection). Kontener rozwiązuje zależności
zadeklarowane w konstruktorze lub przez `@Inject(token)`.

**Discovery** — Prymityw wykrywania serwisów (`titan-discovery`).
Rejestr oparty na Redis z sygnałami heartbeat; świadomy wielu podów.

**DLQ** — Kolejka martwych listów (Dead-letter queue). Trafiają tu nieudane powiadomienia
do ręcznej inspekcji.

**DTO** — Obiekt transferu danych (Data Transfer Object). Typowana struktura zwracana przez
metodę RPC.

## E {#e}

**Ecosystem** (ekosystem) — Najwyższego poziomu konfiguracja projektu (`omnitron.config.ts`).
Zawiera listę aplikacji, stosów, nadzoru i infrastruktury.

**Edge** — Środowiska uruchomieniowe zaprojektowane dla krótkotrwałych żądań blisko użytkowników
(Cloudflare Workers, Deno Deploy). Nie są obsługiwane przez demona Omnitron
(tylko Node).

**Event-bus** (magistrala zdarzeń) — Rozsyłanie zdarzeń między serwisami. `titan-events`
dostarcza magistralę wewnątrzprocesową; `titan-notifications` dodaje trwałe dostarczanie
międzyprocesowe.

## F {#f}

**Fan-out architecture** (architektura fan-out) — Wzorzec produkcyjny: jedna aplikacja tożsamościowa
+ N aplikacji wyspecjalizowanych współdzielących JWT oraz rejestr sesji w Redis.

**`@Field`** — Pole formularza Prism świadome schematu. Odczytuje schemat
zod z `<SchemaProvider>`, aby ustalić typ, wymagalność i ograniczenia.

**Fleet** (flota) — Inwentarz zdalnych demonów adresowanych po aliasie.
Odrębne pojęcie od **cluster** (który dodatkowo ma wybór lidera).

**`forFeature(...)`** — Fabryka modułu dodająca dodatkową
konfigurację dla konkretnej funkcji (repozytoria, wskaźniki, nazwani klienci) po
wywołaniu `forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Główna fabryka modułu. Konfiguracja synchroniczna vs asynchroniczna.

**`forWorker(...)`** — Fabryka specyficzna dla `titan-notifications` przeznaczona dla
poda workera (w przeciwieństwie do poda producenta).

## G {#g}

**Gateway** (brama) — Odwrotne proxy OpenResty/Lua dostarczane z Omnitron.
Tworzone dla każdego stosu; obsługuje tryb konserwacji w Lua.

**Glossary** (słownik pojęć) — Ta strona.

## H {#h}

**Health probe** (sonda kondycji) — Kontrola Live/Ready zwracająca status
serwisu. Zasilana przez wskaźniki z `titan-health`.

**Hook** — Wywołanie zwrotne cyklu życia (`beforeStart`, `afterStart`,
`onHealthCheck` itd.) zadeklarowane w `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** (podsystem infrastruktury) — Deklaratywny mechanizm udostępniania w Omnitron
dla Postgresa / Redisa / S3 / własnych kontenerów.
→ [Infrastruktura](../omnitron/infrastructure.md)

**`@Inject(token)`** — Dekorator DI oznaczający parametr lub
właściwość do rozwiązania na podstawie tokena.

**`@Injectable()`** — Dekorator klasy oznaczający klasę jako
możliwą do utworzenia przez kontener DI.

**`IProcessEntry`** — Specyfikacja pojedynczego procesu w `defineSystem`.
Staje się dokładnie jednym forkiem (lub N, jeśli `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Klucze publiczne używane do weryfikacji tokenów
JWT RS256; rotowane pod adresem URL.

**JWT** — JSON Web Token. Domyślne poświadczenie uwierzytelniania.

## K {#k}

**Kb** — Framework bazy wiedzy zasilający `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely wraz z wtyczkami dostarczany w `titan-database` —
RLS, miękkie usuwanie (soft-delete), znaczniki czasu, audyt.

## L {#l}

**L1 / L2 cache** (pamięć podręczna L1 / L2) — Dwupoziomowa pamięć podręczna: L1 w procesie (LRU/LFU),
L2 w Redis (trwała).

**Leader election** (wybór lidera) — Uproszczony wariant algorytmu Raft dla trybu klastra.
Limit czasu wyboru 5–15 s, heartbeat co 2 s.

**Lifecycle** (cykl życia) — `onInit` → `onStart` → `onStop` → `onDestroy`,
wywoływane w kolejności zależności.

**Logger** — Strukturalny logger oparty na pino; moduł wbudowany.

**Lua maintenance flag** (flaga konserwacji Lua) — Przełącznik na poziomie bramy w Redis; jego przełączenie
powoduje zwracanie kodu 503 ze stroną konserwacji bez restartu.

## M {#m}

**MCP** — Model Context Protocol. Standard pozwalający agentom AI
odkrywać i wywoływać narzędzia. Serwer MCP Omnitron udostępnia ~40 narzędzi.
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Binarny format serializacji. Domyślny format przesyłowy
Netron; zachowuje typy Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Podłączany hook dla pojedynczego wywołania. Trzy etapy:
przed żądaniem / po odpowiedzi / błąd.
→ [Middleware](../frontend/netron/middleware.md)

**Module** (moduł) — Jednostka kompozycji. Klasa z `@Module({...})`.
Deklaruje dostawców + importy + eksporty.

**Module-worker mode** (tryb workerów modułowych) — Tryb uruchamiania aplikacji, w którym każdy
`IProcessEntry` jest osobnym forkiem importującym wyłącznie
plik modułu tego procesu. Porównaj z **classic mode**.

## N {#n}

**Nexus** — Autorski kontener DI używany przez Titan. Oparty na tokenach
klas; obsługuje wstrzykiwanie kontekstowe.

**Netron** — Warstwa RPC w Titan. Ten sam `@Service` przez cztery
transporty. → [Netron](../titan/netron)

**Node** — Proces Node.js ALBO węzeł floty (maszyna).
Rozróżniane na podstawie kontekstu.

**`NodeInfo`** — Metadane pojedynczego węzła w Discovery: ID, adres,
serwisy, znacznik czasu.

## O {#o}

**`OmnitronDaemon`** — Główny serwis RPC demona.
26 metod: start/stop/restart/scale/inspect itd.

**Operator** — Człowiek lub agent obsługujący platformę przez CLI /
konsolę / MCP. Także środkowa rola RBAC
(`viewer < operator < admin`).

**Orchestrator** (orkiestrator) — Podsystem wewnątrz demona obsługujący
uruchamianie poszczególnych aplikacji (bootstrap loader, kompilator ts, obserwator plików,
resolver zależności, …).
→ [Orkiestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Równoważenie obciążenia Power-of-two-choices. Losuje 2
workerów i kieruje zadanie do mniej obciążonego. Niemal optymalne rozłożenie obciążenia.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Dekoratory cyklu życia
na metodach.

**`@Process()`** — Oznacza klasę jako proces workera `titan-pm`.

**`@Public()`** — Udostępnia metodę w Netron (core);
znacznik ominięcia uwierzytelniania (titan-auth); znacznik IPC workera (titan-pm).
Trzy dekoratory o różnych efektach — rozróżniane przez import.

**Pillar** (filar) — Warstwa najwyższego poziomu stosu: Titan, Netron,
Prism, Omnitron.

**`<PrismProvider>`** — Główny dostawca dla komponentów Prism;
konfiguruje motyw MUI, snackbar itd.

## Q {#q}

**Query cache** (pamięć podręczna zapytań) — Świadoma Reacta pamięć podręczna pakietu netron-react zbudowana na
QueryCache. Zasila `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Kontrola dostępu oparta na rolach (Role-Based Access Control). Trzy wbudowane role:
viewer, operator, admin.

**Reconciler** — Pętla podsystemu infrastruktury: zadeklarowane
serwisy vs rzeczywiste kontenery; tworzenie / odtwarzanie / restartowanie /
usuwanie.

**RLS** — Zabezpieczenia na poziomie wiersza (Row-Level Security). Funkcja Postgresa;
wtyczka Kysera w `titan-database` wymusza izolację najemców na warstwie SQL.

**Route** (trasa) — W RPC: brak (serwisy posiadają metody, nie adresy URL).
W aplikacji webowej: ścieżka react-router-dom.

## S {#s}

**Sandbox** — Izolowany zakres DI dla pojedynczego kontekstu. Używany do
obsługi żądań wielodostępnych (multi-tenant).

**Schema-aware form** (formularz świadomy schematu) — Wzorzec `<SchemaProvider>` + `<Field>`
w Prism. Schemat określa typ pola wejściowego, wymagalność i ograniczenia.

**Service** (serwis) — Klasa z `@Service('name@version')`. Udostępnia
metody `@Public()` przez Netron.

**Service descriptor** (deskryptor serwisu) — Metadane czasu wykonania dotyczące serwisu:
nazwa, wersja, metody, schematy. Zwracane przez
`getServiceDescriptor`.

**Session** (sesja) — Sesja uwierzytelnienia użytkownika. ID zapisywane w Redis pod kluczem
`omni:session:{sid}`; natychmiastowe unieważnienie przez usunięcie.

**Stack** (stos) — Nazwane środowisko w projekcie (dev / staging /
prod). Każde może mieć własne nadpisania infrastruktury.

**Stale-while-revalidate** — Strategia buforowania: zwróć nieaktualne dane i odśwież je
w tle. Opcje `titan-cache` o tej nazwie są zadeklarowane, ale nie są
wykorzystywane przez obecną implementację.

## T {#t}

**TTL** — Czas życia (Time-to-live). Stosowany dla wpisów pamięci podręcznej,
rekordów sesji i sygnałów heartbeat w discovery.

**`titan-X`** — Osobno instalowalny oficjalny pakiet workspace'u (np.
`titan-auth`, `titan-cache`).

**Topology** (topologia) — Deklaracja `expose` /
`access` dla procesu kontrolująca międzyprocesową siatkę serwisów.

**Transport** — Format przesyłowy. Netron obsługuje cztery: HTTP, WS, TCP,
Unix.

**Tutorial** (samouczek) — 6-etapowe wprowadzenie krok po kroku.
→ [Samouczek](../tutorial)

## U {#u}

**Unix socket** (gniazdo Unixa) — Lokalny mechanizm IPC. Domyślna płaszczyzna zarządzania
demona Omnitron (`~/.omnitron/daemon.sock`).

**Uptime bar** (pasek dostępności) — 90-dniowa wizualizacja w kolorach zielonym/żółtym/czerwonym dla każdego węzła
w aplikacji webowej.

## V {#v}

**`@Validate({ input: schema })`** — Dekorator uruchamiający walidację schematem zod przed
ciałem metody. Błędne dane wejściowe rzucają `Errors.validation`.

**Viewer** — Najniższa rola RBAC. Tylko odczyt: list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Write-Ahead Log. Wykorzystywany przez `titan-telemetry-relay` do
trwałego buforowania.

**Worker pool** (pula workerów) — Grupa procesów o wielu instancjach z równoważeniem obciążenia P2C;
zarządzana przez `titan-pm`.

## Z {#z}

**Zod** — Biblioteka schematów. Używana wszędzie do walidacji,
konfiguracji i typów kontraktów. Reeksportowana z
`@omnitron-dev/titan/validation`.

**Zero codegen** — Znak rozpoznawczy tego stosu: brak
generowanego kodu między serwerem a klientem; jedynym źródłem prawdy
jest kompilator TypeScript.

## Zobacz także {#see-also}

- [Referencja pakietów](./packages.md) — każdy pakiet npm
- [Architektura](../foundations/architecture.md) — co gdzie pasuje
- [Porównanie](../comparison.md) — pojęcia w kontekście alternatyw
