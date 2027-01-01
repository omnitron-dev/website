---
sidebar_position: 2
id: "pl/reference/glossary"
slug: "/pl/docs/reference/glossary"
title: "Słownik pojęć"
description: "Wszystkie pojęcia używane w całym stosie wraz z odsyłaczami."
locale: "pl"
canonicalId: "reference/glossary"
canonicalSha256: "1e1b60c60f53123b"
---

# Słownik pojęć {#glossary}

Pojęcia używane w całym stosie wraz z odsyłaczami; kliknij, aby
przejść do szczegółowej strony.

## A {#a}

**Application** — Główny obiekt Titan tworzony przez
`Application.create(module, options)`. Zarządza kontenerem DI,
transportami Netron oraz hookami cyklu życia.
→ [Application](../titan/application)

**`@Auth(opts)`** — Dekorator metody z `@omnitron-dev/titan/decorators`,
który ogranicza dostęp do wywołania RPC Netron na podstawie roli,
uprawnień lub polityki: `@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth`
udostępnia osobne dekoratory `@RequireAuth` / `@RequireRole`.)
→ [Uwierzytelnianie Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Menedżer stanu uwierzytelniania po stronie
przeglądarki (z `@omnitron-dev/netron-browser`): przechowuje tokeny,
automatycznie je odświeża i synchronizuje między kartami.
→ [Uwierzytelnianie w netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Wbudowany skaler puli workerów w `titan-pm`.
Dostosowuje `instances` na podstawie obciążenia CPU, głębokości
kolejki lub zużycia pamięci.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Wykładnicze opóźnienie między kolejnymi próbami ponowienia.
Wspólnym prymitywem jest `computeBackoff()`.

**`BackendPool`** — Wielobackendowy klient RPC; kieruje wywołania do
różnych serwerów Netron na podstawie wzorca nazwy usługi.
→ [Obsługa wielu backendów](../frontend/netron/multi-backend.md)

**Block** (blok) — Wysokopoziomowy komponent złożony w Prism —
`<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`.
→ [Bloki Prism](../frontend/prism/blocks.md)

**Bootstrap** — Punkt wejściowy dla konkretnej aplikacji eksportujący
`defineSystem({...})`. Orkiestrator importuje go, aby poznać
topologię procesów aplikacji.
→ [Konfiguracja](../omnitron/configuration.md)

## C {#c}

**Cache key** (klucz pamięci podręcznej) — `[service, method, args]` dla `useQuery`.
Argumenty są porównywane za pomocą głębokiej równości (deep-equal).

**`@Cacheable`** — Zapamiętuje (memoizuje) wartość zwracaną przez metodę w `titan-cache`.

**`cuid`** — Odporny na kolizje generator identyfikatorów bezpiecznych w adresach URL.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** (wyłącznik automatyczny) — Zadziała po N kolejnych błędach;
przez okres wyciszenia (cooldown) odrzuca żądania natychmiast (fail-fast).
Przechodzi w stan półotwarty (half-open) z jednym żądaniem próbnym.
→ [Klient przeglądarkowy / Płynny interfejs HTTP](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** (tryb klasyczny) — Tryb uruchamiania aplikacji, w którym
jeden fork wykonuje cały bootstrap od początku do końca. Porównaj z **trybem module-worker**.

**Cluster** (klaster) — Zestaw demonów Omnitron z wyborem lidera i
replikacją stanu. Różni się od **floty** (brak wyboru lidera).
→ [Klaster i flota](../omnitron/cluster.md)

**`cnf.fp`** — Claim JWT wiążący krótkotrwały token dostępowy z
identyfikatorem długotrwałego tokena odświeżania za pomocą HMAC.
Natychmiast unieważnia token dostępowy przy rotacji łańcucha odświeżania.

**Codegen** (generowanie kodu) — Krok translacji między serwerem a klientem
(np. OpenAPI → TS, protobuf → TS). Ten stos stosuje **zero** codegenu.

**Container** (kontener) — Rejestr DI; rozwiązuje i buforuje dostawców.
Zbudowany na prymitywie Nexus.

**Container identity check** (weryfikacja tożsamości kontenera) — Mechanizm
ochronny przy starcie zapewniający, że klasa `Container` importowana przez
moduły aplikacji jest fizycznie tą samą klasą co klasa demona. Różne wersje
powodują jawny błąd zamiast niejasnej awarii.

**Contextual injection** (wstrzykiwanie kontekstowe) — Ten sam token DI,
różni dostawcy dobierani na podstawie kontekstu żądania (multi-tenant,
wiele środowisk).

**Contract** (kontrakt) — Interfejs usługi w TypeScript. Kontrakt
między serwerem a klientem.

## D {#d}

**Daemon** (demon) — Długo działający proces nadzorujący Omnitron.
Działa stale; wszystko inne (CLI, aplikacja webowa) jest ulotne.
→ [Demon](../omnitron/daemon.md)

**Decorator** (dekorator) — Składnia metadanych w TypeScript. `@Service`,
`@Public`, `@Inject` itd. Napędza gramatykę DI i Netron.
→ [Katalog dekoratorów](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Funkcja w `omnitron.config.ts`
deklarująca ekosystem (aplikacje, stosy, infrastrukturę, nadzór).

**`defineSystem(definition)`** — Funkcja w `bootstrap.ts` danej aplikacji
deklarująca topologię procesów (`IProcessEntry[]`).

**DI** — Wstrzykiwanie zależności (Dependency Injection). Kontener rozwiązuje
zależności zadeklarowane w konstruktorze lub przez `@Inject(token)`.

**Discovery** (wykrywanie usług) — Prymityw wykrywania usług (`titan-discovery`).
Rejestr oparty na Redis z sygnałami heartbeat; świadomy wielu podów.

**DLQ** — Kolejka martwych listów (Dead-letter queue). Trafiają tu
nieudane powiadomienia do ręcznej inspekcji.

**DTO** — Data Transfer Object. Typowany kształt danych zwracany przez
metodę RPC.

## E {#e}

**Ecosystem** (ekosystem) — Najwyższego poziomu konfiguracja projektu (`omnitron.config.ts`).
Zawiera listę aplikacji, stosów, nadzoru i infrastruktury.

**Edge** — Środowiska uruchomieniowe zaprojektowane dla krótkotrwałych żądań
blisko użytkowników (Cloudflare Workers, Deno Deploy). Nieobsługiwane przez
demona Omnitron (tylko Node).

**Event-bus** (magistrala zdarzeń) — Dystrybucja zdarzeń między usługami.
`titan-events` dostarcza magistralę wewnątrzprocesową; `titan-notifications`
dodaje trwałe dostarczanie międzyprocesowe.

## F {#f}

**Fan-out architecture** (architektura fan-out) — Układ produkcyjny: jedna
aplikacja tożsamościowa + N wyspecjalizowanych aplikacji współdzielących JWT
i rejestr sesji w Redis.

**`<Field>`** — Przestrzeń nazw pól formularzy Prism powiązana z RHF (`Field.Text`,
`Field.Select`, …), współpracująca z `zodResolver` oraz opcjonalnymi
zlokalizowanymi konstruktorami walidacji `<SchemaProvider>`.

**Fleet** (flota) — Inwentarz zdalnych demonów adresowanych po aliasie.
Odrębne od **klastra** (który dodaje wybór lidera).

**`forFeature(...)`** — Fabryka modułu dodająca kolejną konfigurację dla
danej funkcji (repozytoria, wskaźniki, nazwani klienci) po `forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Najwyższego poziomu fabryka modułu. Konfiguracja synchroniczna vs asynchroniczna.

**`forWorker(...)`** — Fabryka specyficzna dla `titan-notifications`
przeznaczona dla poda workera (w odróżnieniu od poda producenta).

## G {#g}

**Gateway** (bramka) — Odwrotne proxy oparte na OpenResty/Lua dołączone do Omnitron.
Udostępniane dla każdego stosu; obsługuje tryb konserwacji w Lua.

**Glossary** (słownik pojęć) — Ta strona.

## H {#h}

**Health probe** (sonda kondycji) — Sprawdzenie Live/Ready zwracające status
usługi. Napędzane wskaźnikami z `titan-health`.

**Hook** — Wywołanie zwrotne cyklu życia (`beforeStart`, `afterStart`,
`onHealthCheck` itd.) deklarowane w `IAppDefinition` / `IProcessEntry`.

## I {#i}

**Infrastructure subsystem** (podsystem infrastruktury) — Deklaratywny
provisioner w Omnitron dla Postgres / Redis / S3 / niestandardowych kontenerów.
→ [Infrastruktura](../omnitron/infrastructure.md)

**`@Inject(token)`** — Dekorator DI oznaczający parametr lub właściwość
do rozwiązania na podstawie tokena.

**`@Injectable()`** — Dekorator klasy oznaczający klasę jako możliwą do
utworzenia przez DI.

**`IProcessEntry`** — Specyfikacja pojedynczego procesu w `defineSystem`.
Staje się dokładnie jednym forkiem (lub N, jeśli `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Klucze publiczne używane do weryfikacji tokenów
JWT RS256; rotowane przez adres URL.

**JWT** — JSON Web Token. Domyślne poświadczenie uwierzytelniania.

## K {#k}

**Kb** — Framework bazy wiedzy napędzający `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + wtyczki dostarczane w `titan-database` —
RLS, miękkie usuwanie (soft-delete), znaczniki czasu, audyt.

## L {#l}

**L1 / L2 cache** (pamięć podręczna L1 / L2) — Dwupoziomowy cache: L1
wewnątrzprocesowy (LRU/LFU), L2 w Redis (trwały).

**Leader election** (wybór lidera) — Koordynacja oparta na dzierżawach PostgreSQL
dla trybu klastrowego (`discovery: 'postgres'`, `leaseTtlMs` domyślnie 15 s,
`heartbeatInterval` domyślnie 2 s).

**Lifecycle** (cykl życia) — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` na dostawcach; `onStart`/`onStop` na klasach `@Module` oraz hookach `Application`).

**Logger** — Strukturalny logger oparty na pino; wbudowany moduł.

**Lua maintenance flag** (flaga konserwacji Lua) — Przełącznik na poziomie
bramki w Redis; przestawienie powoduje zwracanie kodu 503 ze stroną konserwacji
bez restartu.

**Lumen** — Kompilator dokumentów i system publikacji (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Przegląd Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Standard umożliwiający agentom AI
odkrywanie i wywoływanie narzędzi. Serwer MCP w Omnitron udostępnia 62 typowane
narzędzia (51 narzędzi demona + 11 narzędzi KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Binarny format serializacji. Domyślny format przesyłu
w Netron; zachowuje Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Podłączany hook wykonywany dla każdego wywołania. Trzy etapy:
przed żądaniem / po odpowiedzi / błąd.
→ [Middleware](../frontend/netron/middleware.md)

**Module** (moduł) — Jednostka kompozycji. Klasa z `@Module({...})`.
Deklaruje dostawców + importy + eksporty.

**Module-worker mode** (tryb module-worker) — Tryb uruchamiania aplikacji, w którym
każdy `IProcessEntry` jest osobnym forkiem importującym wyłącznie plik modułu
tego procesu. Porównaj z **trybem klasycznym**.

## N {#n}

**Nexus** — Niestandardowy kontener DI używany przez Titan. Oparty na
tokenach klasowych; obsługuje wstrzykiwanie kontekstowe.

**Netron** — Płaszczyzna RPC w Titan. Ten sam `@Service` przez cztery
transporty. → [Netron](../titan/netron)

**Node** (węzeł) — Proces Node.js ALBO węzeł floty (maszyna).
Rozróżniane na podstawie kontekstu.

**`NodeInfo`** — Metadane pojedynczego węzła z Discovery: ID, adres,
usługi, znacznik czasu.

## O {#o}

**`OmnitronDaemon`** — Główna usługa RPC demona.
32 metody: start/stop/restart/scale/inspect/watch itd.
→ [Dokumentacja usług](../omnitron/services-reference.md)

**Operator** — Człowiek / agent sterujący platformą przez CLI /
konsolę / MCP. Także: środkowa rola RBAC
(`viewer < operator < admin`).

**Orchestrator** (orkiestrator) — Podsystem wewnątrz demona obsługujący
uruchamianie poszczególnych aplikacji (bootstrap loader, ts-compiler, file-watcher,
dependency-resolver, …).
→ [Orkiestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Równoważenie obciążenia Power-of-two-choices. Wybiera 2 losowe
workery; kieruje żądanie do mniej obciążonego. Bliskie optymalnemu zrównoważeniu.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Dekoratory cyklu życia
na metodach.

**`@Process()`** — Oznacza klasę jako proces roboczy `titan-pm`.

**`@Public()`** — Udostępnia metodę w Netron (core);
znacznik ominięcia uwierzytelniania (titan-auth); znacznik IPC workera (titan-pm).
Trzy dekoratory o różnych efektach — rozróżniane po imporcie.

**Pillar** (filar) — Warstwa najwyższego poziomu stosu: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Główny dostawca dla komponentów Prism;
konfiguruje motyw MUI, snackbar itd.

## Q {#q}

**Query cache** (pamięć podręczna zapytań) — Świadomy Reacta cache z netron-react
zbudowany na QueryCache. Napędza `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Kontrola dostępu oparta na rolach (Role-Based Access Control).
Trzy wbudowane role: viewer, operator, admin.

**Reconciler** — Pętla podsystemu infrastruktury: zadeklarowane usługi vs
rzeczywiste kontenery; tworzenie / odtwarzanie / restart / usuwanie.

**RLS** — Row-Level Security. Funkcja Postgresa; wtyczka Kysera z
`titan-database` wymusza izolację najemców na warstwie SQL.

**Route** (trasa) — W RPC: nic (usługi są właścicielami metod, nie adresów URL).
W aplikacji webowej: ścieżka react-router-dom.

## S {#s}

**Sandbox** (piaskownica) — Izolowany zakres DI dla pojedynczego kontekstu.
Używany do obsługi żądań w architekturze multi-tenant.

**Schema-aware form** (formularz oparty na schemacie) — Wzorzec `<SchemaProvider>` + `<Field>`
w Prism. Schemat steruje typem pola wejściowego, wymagalnością i ograniczeniami.

**Service** (usługa) — Klasa z `@Service('name@version')`. Udostępnia
metody `@Public()` przez Netron.

**Service descriptor** (deskryptor usługi) — Metadane czasu wykonania dotyczące
usługi: nazwa, wersja, metody, schematy. Zwracany przez
`getServiceDescriptor`.

**Session** (sesja) — Sesja uwierzytelniania użytkownika. ID przechowywane w Redis
pod kluczem `omni:session:{sid}`; natychmiastowe unieważnienie przez usunięcie.

**Stack** (stos) — Nazwane środowisko w projekcie (dev / staging /
prod). Każde może mieć własne nadpisania infrastruktury.

**Stale-while-revalidate** — Strategia cache'owania: serwowanie nieaktualnych
danych i odświeżanie w tle. Opcje `titan-cache` o tej nazwie są zadeklarowane,
ale nie są wykorzystywane przez obecną implementację.

## T {#t}

**TTL** — Time-to-live. Używane dla wpisów cache, rekordów sesji
i sygnałów heartbeat w discovery.

**`titan-X`** — Osobno instalowany oficjalny pakiet workspace (np.
`titan-auth`, `titan-cache`).

**Topology** (topologia) — Deklaracja `expose` / `access` dla pojedynczego
procesu kontrolująca międzyprocesową siatkę usług.

**Transport** — Format przesyłu. Netron obsługuje cztery: HTTP, WS, TCP,
Unix.

**Tutorial** (samouczek) — 6-krokowy przewodnik wprowadzający.
→ [Samouczek](../tutorial)

## U {#u}

**Unix socket** (gniazdo Uniksa) — Lokalny mechanizm IPC. Domyślna płaszczyzna
zarządzania demona Omnitron (`~/.omnitron/daemon.sock`).

**Uptime bar** (pasek dostępności) — 90-dniowa wizualizacja zielono/żółto/czerwona
dla każdego węzła w aplikacji webowej.

## V {#v}

**`@Validate({ input: schema })`** — Dekorator uruchamiający schemat zod przed
ciałem metody. Niepoprawne dane wejściowe rzucają `Errors.validation`.

**Viewer** — Najniższa rola RBAC. Tylko do odczytu: list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — dziennik z wyprzedzeniem zapisu (Write-Ahead Log). Używany przez `titan-telemetry-relay` do
trwałego buforowania.

**Worker pool** — wieloinstancyjna grupa procesów z równoważeniem obciążenia
P2C; zarządzana przez `titan-pm`.

## Z {#z}

**Zod** — biblioteka schematów. Używana w całym systemie do walidacji,
konfiguracji oraz typów kontraktów. Reeksportowana z
`@omnitron-dev/titan/validation`.

**Zero codegen** — charakterystyczna cecha stosu: brak
generowanego kodu między serwerem a klientem; jedynym źródłem prawdy
jest kompilator TypeScript.

## Zobacz także {#see-also}

- [Dokumentacja pakietów](./packages.md) — każdy pakiet npm
- [Architektura](../foundations/architecture.md) — co gdzie pasuje
- [Porównanie](../comparison.md) — pojęcia w kontekście rozwiązań alternatywnych
