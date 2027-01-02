---
sidebar_position: 5
id: "pl/omnitron/orchestrator"
slug: "/pl/docs/omnitron/orchestrator"
title: "Orkiestrator"
description: "Potok uruchamiania dla pojedynczej aplikacji — bootstrap, tworzenie procesów potomnych, obserwacja zmian i przekazanie sterowania."
locale: "pl"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "616b8d8d033c30ca"
---

# Orkiestrator {#orchestrator}

Orkiestrator to działający w ramach demona potok uruchamiania dla pojedynczej
aplikacji. Demon decyduje, **kiedy** uruchomić aplikację; orkiestrator odpowiada
za to, **jak** to zrobić — odnajduje plik startowy (bootstrap), kompiluje
TypeScript w razie potrzeby, rozwiązuje zależności, uruchamia odpowiednie
procesy potomne (fork), spina wstrzykiwanie zależności (DI), podpina obserwator
plików w trybie deweloperskim, nadzoruje awarie i przeprowadza czyste zatrzymanie.

Zweryfikowano względem `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — usługa najwyższego poziomu
- `app-handle.ts` — stan nadzorcy dla pojedynczej aplikacji
- `bootstrap-loader.ts` — odnajduje i ładuje bootstrap.{js,ts}
- `bootstrap-process.ts` — punkt wejścia bootstrapu dla pojedynczej aplikacji (tryb klasyczny)
- `module-worker-process.ts` — punkt wejścia dla pojedynczego procesu (tryb worker)
- `classic-launcher.ts` — uruchamianie (fork) bootstrapu w trybie klasycznym
- `ts-compiler.ts` — kompilacja TypeScript JIT
- `file-watcher.ts` — przeładowywanie na gorąco (hot reload) w trybie deweloperskim
- `dependency-resolver.ts` — kolejność uruchamiania na podstawie topologii
- `service-router.ts` — routing RPC do aplikacji
- `process-janitor.ts` — zbieranie procesów osieroconych i zombie
- `build-service.ts` — produkcyjny pakiet / archiwum tarball
:::

## Dwa tryby uruchamiania {#two-launch-modes}

Orkiestrator obsługuje dwa odmienne modele uruchamiania aplikacji. Tryb
wybierany jest ściśle na podstawie deklaracji `IEcosystemAppEntry`: wpisy
ustawiające `bootstrap` działają w **trybie bootstrap (module-worker)**,
natomiast wpisy ustawiające `script` działają w **trybie klasycznym**.

### Tryb klasyczny {#classic-mode}

Pojedynczy proces potomny uruchamia bezpośrednio plik `script` z wpisu w
odłączonej grupie procesów. Ten punkt wejścia odpowiada za utworzenie każdej
instancji `Application`, każdego modułu `@Module` oraz za wszelkie wewnętrzne
zarządzanie podprocesami.

| Cecha                          | Zachowanie                                                                    |
| ------------------------------ | ----------------------------------------------------------------------------- |
| Procesy potomne                | 1 na aplikację                                                                |
| Pamięć                         | Wszystkie moduły Titan w jednym procesie                                      |
| Czas startu                    | Dłuższy — ładuje wszystko naraz                                               |
| Przypadek użycia               | Starsze aplikacje, usługi o architekturze monolitycznej                       |
| Semantyka awarii               | Obejmuje całą aplikację; cały proces kończy działanie, demon uruchamia go ponownie |

### Tryb module-worker (domyślny dla nowych aplikacji) {#module-worker-mode-default-for-new-apps}

Jeden proces potomny na każdy wpis `IProcessEntry` zadeklarowany w
`defineSystem({processes: [...]})`. Każdy proces potomny importuje **wyłącznie**
plik modułu przypisanego do tego procesu i wywołuje bezpośrednio
`Application.create(module)`.

| Cecha                          | Zachowanie                                                                    |
| ------------------------------ | ----------------------------------------------------------------------------- |
| Procesy potomne                | N — po jednym na każdy `IProcessEntry` (× `instances`)                        |
| Pamięć                         | Minimum na proces — tylko to, czego używa dany moduł                          |
| Czas startu                    | Krótszy dla pojedynczego procesu; łączny może być zbliżony, lecz da się go zrównoleglić |
| Przypadek użycia               | Nowoczesne aplikacje wieloprocesowe, pule workerów, wymagania izolacji        |
| Semantyka awarii               | Na poziomie pojedynczego procesu; demon restartuje wyłącznie proces, który uległ awarii |

Ustaw `bootstrap` w `IEcosystemAppEntry`, aby skorzystać z trybu module-worker
(`defineSystem` z `processes: [...]`), lub `script` dla klasycznego trybu
jednoprocesowego.

## Uchwyt aplikacji {#app-handle}

`AppHandle` to utrzymywany wewnątrz orkiestratora rekord nadzorcy dla
pojedynczej aplikacji. Przechowuje on:

```typescript
class AppHandle {
  get entry():         IEcosystemAppEntry; // updated via redefine()
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;             // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Restart accounting (classic crash-restart cooldown timers live on OrchestratorService.coolDownTimers)
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

Na jedną aplikację przypada jeden obiekt `AppHandle`. Uchwyt przetrwa restarty;
referencja `childProcess` / `supervisor` jest podmieniana przy każdym ponownym
uruchomieniu.

## Potok uruchamiania {#launch-pipeline}

```mermaid
sequenceDiagram
  participant D as Daemon
  participant Orch as Orchestrator
  participant BL as BootstrapLoader
  participant TSC as TS compiler
  participant DR as DepResolver
  participant CL as Launcher
  participant Child as Child process

  D->>Orch: launch(name)
  Orch->>BL: locate bootstrap path
  alt bootstrap is TypeScript (dev)
    BL->>TSC: compile to ESM
    TSC-->>BL: compiled artefact path
  end
  BL->>BL: import(bootstrap)
  BL-->>Orch: { mode, definition }
  alt mode = bootstrap (module-worker)
    Orch->>DR: resolve startup order
    DR-->>Orch: ordered processes
    loop per process
      Orch->>CL: fork module-worker-process.js
      CL-->>Child: spawn
      Child->>Child: init({bootstrapPath, processName})
      Child->>Child: Application.create(module)
      Child->>Child: onInit → onStart
      Child-->>Orch: ready handshake
    end
  else mode = classic
    Orch->>CL: fork entry.script (detached group)
    CL-->>Child: spawn
    Child->>Child: run script
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

Uzgodnienie gotowości (handshake) jest obowiązkowe — demon nie uznaje aplikacji
za „uruchomioną”, dopóki co najmniej jeden proces potomny nie zgłosi gotowości.

## Moduł ładujący bootstrap — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Ładuje jawną ścieżkę `bootstrapPath` zadeklarowaną w `IEcosystemAppEntry.bootstrap`.
Na produkcji, gdy `bootstrapPath` wskazuje na `/src/<rel>.ts` i istnieje
odpowiadający mu wynik kompilacji `/dist/<rel>.js`, `bootstrap-loader.ts`
automatycznie mapuje odwołanie do tego skompilowanego pliku (`toCompiledPath()`);
nie wykrywa natomiast automatycznie niezadeklarowanych plików
`<cwd>/dist/bootstrap.js` ani `<cwd>/src/bootstrap.ts`.

Gdy docelowy plik jest napisany w TypeScript, trafia do wbudowanego
kompilatora TS. Jeśli jest to już skompilowany kod JS, zostaje bezpośrednio
zaimportowany przez `import`.

## Kompilator TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Czytnik deklaracji kompiluje definicje bootstrapu w TypeScript za pomocą esbuild,
aby zwykłe środowisko Node mogło odczytać świeżą topologię przed uruchomieniem
workerów. Odczyty deklaracji, kompilacje workerów oraz przebudowy wyzwalane
przez obserwator plików współdzielą `runtime-package-resolution.ts`:

- Zależności TypeScript z przestrzeni roboczej są kompilowane wraz z ich
  importami względnymi, dekoratorami oraz właściwościami parametrów konstruktora.
  Działają również eksporty pakietów w formacie wyłącznie ESM.
- Skompilowane pakiety SDK oraz pakiety z rejestru pozostają zewnętrzne, co
  zachowuje tożsamość zainstalowanych modułów i powiązań DI. Każdy import
  zachowuje zależność wybraną ze swojego pierwotnego pakietu, w tym prywatną
  wersję zależności danej biblioteki.
- Ścieżki zewnętrzne są wyznaczane względem **fizycznego katalogu wyjściowego**.
  Zarejestrowany projekt może być dowiązaniem symbolicznym do katalogu; Node
  rozwiązuje to dowiązanie podczas importowania wyniku kompilacji. Użycie
  głębokości leksykalnej dałoby nieprawidłową ścieżkę zależności. Ścieżki ESM
  zachowują również spacje oraz znaki `#` i `%` poprzez kodowanie URL.

Zweryfikuj stos roboczy z wykorzystaniem przypisanej mu lokalizacji,
uwzględniając ewentualne dowiązania symboliczne, a nie wyłącznie w fizycznym
katalogu roboczym. Sprawdź początkowe uruchomienie, edycję biblioteki
współdzielonej wyzwalającą przebudowę w trybie obserwacji oraz czysty restart
ręczny po wyłączeniu obserwacji. Pozwala to przetestować tę samą politykę
kompilacji, z której korzysta rezydujący właściciel wykonania.

| Zachowanie                     | Kiedy                                                                         |
| ------------------------------ | ----------------------------------------------------------------------------- |
| Świeża kompilacja              | Każde wywołanie `compileBootstrap` (brak pamięci podręcznej mtime ani ponownego użycia między uruchomieniami) |
| Błędy kompilacji               | Rzucane jako wyjątki — przekazywane do wywołującego                           |
| Mapy źródeł                    | Zewnętrzne (`sourcemap: 'external'`), gdy przekazano `onInputs`; w przeciwnym razie `false` |
| Lokalizacja pliku wyjściowego  | Obok źródła jako plik ukryty z wyłącznymi uprawnieniami `0o600` o nazwie `.${name}.<uuid>.omnitron-compiled.mjs` (ignorowany przez Git), usuwany przy zwolnieniu zasobu / zakończeniu procesu — brak globalnego katalogu cache |

## Resolver zależności — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Odczytuje graf topologii wynikający z deklaracji `topology` każdego procesu
(`expose` / `access`). Wylicza kolejność uruchamiania w taki sposób, aby
**dostawcy** startowali przed **konsumentami**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Proces deklarujący `topology: { access: ['SomeService'] }` czeka na zgłoszenie
gotowości przez proces deklarujący `topology: { expose: true }` dla `SomeService`.
Cykle są wykrywane i zgłaszane podczas rozruchu jako błędy konfiguracji.

## Router usług — `service-router.ts` {#service-router--service-routerts}

Kieruje wywołania RPC pomiędzy orkiestratorem a poszczególnymi procesami
aplikacji. Gdy od demona nadchodzi żądanie `exec({name, service, method, args})`,
router:

1. Wyszukuje obiekt `AppHandle` po nazwie aplikacji.
2. Odnajduje w obrębie aplikacji proces udostępniający żądaną usługę (za
   pomocą wykrytej mapy usług).
3. Przekazuje wywołanie przez warstwę transportową Netron tego procesu.
4. Zwraca wynik.

W trybie puli (`instances > 1`) router przekazuje wywołanie przez metodę
`execute()` puli PM, która równoważy obciążenie między instancjami zgodnie
z polityką wyboru spośród dwóch losowych instancji (power-of-two-choices, P2C).

## Obserwator plików — `file-watcher.ts` {#file-watcher--file-watcherts}

W trybie deweloperskim (lub gdy dla aplikacji włączona jest opcja `watch`)
orkiestrator uruchamia przypisany do aplikacji obiekt `FileWatcher` oparty
na natywnym `fs.watch({ recursive: true })` z Node (a nie na bibliotece chokidar).
Po zmianie pliku:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heurystyki:

- **Aplikacje w trybie bootstrap całkowicie pomijają `fs.watch`.** Ich graf
  importów jest precyzyjnie obserwowany przez `BuildService` (`context.watch`
  w esbuild), który dokładnie wie, jakie pliki wchodzą w skład pakietu —
  dodatkowe uruchomienie `fs.watch` na tym samym drzewie katalogów generowało
  zduplikowane, rozłożone w czasie wyzwalacze restartów (co było główną
  przyczyną lawinowych restartów w trybie deweloperskim).
- **Aplikacje klasyczne / inne niż bootstrap** otrzymują obserwator `fs.watch`,
  który po wykryciu zmiany stosuje opóźnienie (debounce), a następnie wywołuje
  `restartApp`.
- Brakujący katalog do obserwacji jest logowany na poziomie **error** (w
  przeciwnym razie przeładowanie na gorąco przestaje działać bez wyraźnego
  śladu), a nie warn.
- **Kompilacja przed zatrzymaniem i incydenty obserwacji:** przed zatrzymaniem
  obsługującej ruch generacji właściciel wykonania przygotowuje wszystkie
  pakiety procesów (lub kompiluje klasyczny TypeScript / wykonuje sprawdzenie
  składni Node dla klasycznego JavaScriptu). Nieudana kompilacja pozostawia
  obsługujący proces (PID) oraz rejestrację obserwatora w stanie nienaruszonym,
  rejestruje ustrukturyzowany odczyt `SourceWatchReading` (`build.state`,
  `attempt`, `accepted` oraz oczyszczony `issue` prezentowany przez
  `omnitron watch status` i w Console), a także usuwa własne tymczasowe punkty
  wejścia po zakończeniu procesu potomnego.

Domyślne opóźnienie (debounce) wynosi **300 ms** i można je nadpisać dla
pojedynczej aplikacji w konfiguracji `watch`; zapisy w edytorach często
generują serię zdarzeń, więc obserwator scala całą falę zdarzeń w pojedynczy
restart w danym oknie czasowym.

## Klasyczny program uruchamiający — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Uruchamia (fork) `entry.script` bezpośrednio w odłączonej grupie procesów
(kompilując pliki `.ts` za pomocą esbuild z rezerwowym mechanizmem `tsx`)
i oczekuje na gotowość. Zarządza:

- przekierowywaniem strumieni stdio w celu zbierania logów.
- przekazywaniem sygnałów (`SIGTERM` → proces potomny).
- wykrywaniem awarii poprzez obserwację kodu wyjścia oraz czyszczeniem własnych
  tymczasowych skompilowanych punktów wejścia po zakończeniu procesu potomnego
  (ignorowanych przez obserwator plików; zegary wyciszenia i wydłużania przerw
  po awarii w trybie klasycznym są zarządzane przez
  `OrchestratorService.coolDownTimers`).

## Punkt wejścia module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

Ogólna klasa zgodna z `@Process`, której instancję środowisko uruchomieniowe
workerów PM tworzy dla każdego opartego na module wpisu topologii (po jednej
na każdy `IProcessEntry`). Orkiestrator łączy je za pośrednictwem
`ProcessSupervisor` z PM, zamiast bezpośrednio uruchamiać ten plik przez fork.
Każdy worker:

1. Otrzymuje swoje `bootstrapPath` oraz `processName` poprzez
   `init(bootstrapPath, processName)`.
2. Ładuje definicję bootstrapu, aby odnaleźć pasujący wpis `IProcessEntry`.
3. Importuje plik `module` tego procesu.
4. Odnajduje w metadanych modułu dostawcę udekorowanego za pomocą `@Service`.
5. Tworzy instancję `Application` z platformy Titan dla modułu z tego wpisu.
6. Wykonuje cykl życia (`onInit` → `onStart`; gdy zadeklarowano
   `activation: 'after-ready'`, metoda `hooks.prepare(app, signal)` zwraca
   obiekt `PreparedOperation`, a właściciel weryfikuje wszystkie workery i sondy
   przed wywołaniem `claim` oraz ponownie przed `activate`, opróżniając
   przygotowaną pracę przed usunięciem dostawcy).
7. Wystawia metody usługi poprzez Netron RPC i zgłasza gotowość.

Kluczowy niezmiennik: proces potomny importuje **pojedynczy plik modułu**
zadeklarowany w `IProcessEntry.module` — a nie cały bootstrap — dzięki czemu
aplikacja złożona z 10 procesów ładuje 10 rozłącznych podzbiorów kodu.

## Obserwacja wewnętrznych grup usług {#internal-service-group-observation}

Gdy zainstalowana aplikacja startowa zależy od
[odizolowanej wewnętrznej grupy usług](./infrastructure.md#isolated-internal-service-groups)
(`docker.network: { name, internal: true }`), kontroler propaguje
`managedServiceGroups` do alokacji węzła, a właściciel wykonania
dołącza wygenerowane przez siebie pole `internalServices` (`InternalServicePlan`) przed
uruchomieniem workerów (zostaje ono odrzucone, jeśli zadeklarowano je bezpośrednio w danych wejściowych projektu):

- **Przypinanie i wymuszona krytyczność:** Przed uruchomieniem workerów właściciel przypina
  kontenery każdej grupy wewnętrznej, wolumeny rootless, polecenie sondy oraz
  punkty końcowe loopback, a także wymusza dla każdego nadzorowanego procesu w tej aplikacji
  wartość `critical: true`. To samo przypięcie jest ponownie sprawdzane przed operacjami
  `claim` i `activate` dla `activation: 'after-ready'`.
- **IPC workera w zakresie właściciela (`RUNTIME_CONTEXT.observeInternalGroup`):**
  Zweryfikowane zainstalowane workery otrzymują metodę
  `observeInternalGroup(group): Promise<RuntimeInternalGroupObservation>` w
  `InstalledRuntimeContext` (`@omnitron-dev/omnitron/runtime`), opartą na
  zarezerwowanym kanale IPC rodzic-potomek (`omnitron:observe-internal-services`, pojedyncze
  żądanie w trakcie realizacji na workera, limit czasu 12 sekund, przerywane przy zamykaniu, ograniczone
  ściśle do własnego forka).
- **Potwierdzona gotowość równorzędnych procesów (`workersReady`):** `workersReady` ma wartość `true` wyłącznie
  wtedy, gdy żądający worker, wszystkie równorzędne workery we wszystkich pulach procesów
  oraz ich zweryfikowane wydanie startowe są potwierdzone jako działające zarówno przed, jak i po
  inspekcji grupy wewnętrznej, co pozwala workerom wstrzymać zadania w tle do momentu, aż
  cała generacja będzie aktywna. Właściciele obsługujący ten kontrakt ogłaszają
  `internalServiceObservation: 1` w `execution.ownerCapabilities`.

## Tożsamość Titan i ścieżki zainstalowanych aplikacji {#titan-identity-and-installed-application-paths}

Aplikacja oraz jej adapter startowy muszą wskazywać na tę samą fizyczną instalację Titan. Dwie kopie tej samej wersji eksportują różne klasy `Container`. Jeśli wstrzykiwanie zależności zgłosi niezgodność tożsamości, sprawdź obie ścieżki w diagnostyce startowej i przywróć zamrożoną instalację aplikacji.

Zarówno demony sprzężone, jak i rezydujące rozwiązują adapter na podstawie bieżących zależności aplikacji. Świeży czytnik uruchamia się raz na generację aplikacji, dzięki czemu pojedyncze procesy oraz workery puli współdzielą wybrany adapter. Uszkodzony adapter lub inna instalacja Titan uniemożliwiają uruchomienie. Gdy zainstalowany jest wyłącznie Titan, aplikacja może użyć adaptera właściciela, który rozwiązuje tę samą instalację Titan.

Tryb sprzężony akceptuje również zwykły plik startowy bez zainstalowanego ani zadeklarowanego żadnego pakietu frameworka. W takim przypadku demon dostarcza własny adapter.

Takie zachowanie jest ogłaszane jako zdolność właściciela `applicationRuntimeResolution: 1`, raportowana w `execution.ownerCapabilities` przez `omnitron status --json` oraz współdzielone API statusu demona. Starsi właściciele mogą zachowywać rozwiązania pakietów Node między restartami aplikacji. Zastąpienie `node_modules` pod tą samą bezwzględną ścieżką startową może wówczas uruchomić poprzedni adapter z nową aplikacją. Aktualizacja samego backendu nie aktualizuje mechanizmu rozwiązywania właściciela. Przywróć poprzednie spójne SDK aplikacji albo przygotuj kwalifikowane przejście właściciela z zatrzymaniem aplikacji i wycofaniem zmian.

W przypadku aktualizacji SDK w środowisku programistycznym wstrzymaj wyłącznie powiązane obserwatory źródeł oraz aplikacje, wykonaj standardową instalację zamrożonych zależności, a następnie zrestartuj te aplikacje przez Omnitron, aby przebudować ich punkty wejścia. Zachowaj wybrane ustawienia obserwatorów innych projektów. Zweryfikuj gotowość przed przywróceniem pierwotnego wyboru. Kwalifikacja musi przetestować aktualizację oraz wycofanie zmian w ramach jednego rezydującego właściciela; pomyślny import ze świeżej powłoki nie obejmuje historii zbuforowanych rozwiązań.

W przypadku zainstalowanej aplikacji przechowuj każdą rewizję kodu oraz jej zależności w osobnym fizycznym katalogu. Zachowaj ścieżki rejestracji oraz stanu projektu. Zweryfikuj nowe uruchomienie przez istniejącego właściciela, powtórz zwykłe uruchomienie aplikacji i przetestuj powrót do poprzedniej instalacji. Sprawdź osobno polecenia zadań, gdy zaplanowane zadanie uruchamia własny interpreter. Zwykły lokalny stos programistyczny uruchamia swoje drzewo robocze.

## Zarządca osieroconych procesów — `process-janitor.ts` {#process-janitor--process-janitorts}

Cykl działający w tle, który zbiera:

- **Sieroty** — procesy potomne, których `AppHandle` już nie
  istnieje (np. gdy demon został zabity w trakcie uruchamiania).
- **Zombie** — zakończone procesy potomne, których kod wyjścia nie został
  odebrany.

Uruchamia się okresowo; nigdy nie jest na tyle agresywny, by zabić prawidłowo
działające procesy potomne. Obecność zarządcy oznacza, że restart demona nie
pozostawia wycieku osieroconych identyfikatorów PID procesów potomnych.

## Usługa budowania — `build-service.ts` {#build-service--build-servicets}

Wstępnie pakuje każdy punkt wejścia procesu (za pomocą esbuild) do katalogu
`.omnitron-build/` aplikacji, dzięki czemu demon importuje pojedynczy
skompilowany plik `bootstrap.js` zamiast rekompilować kod źródłowy przy każdym uruchomieniu.
Jest to ścieżka pakowania czasu wykonania; napędza ona również obserwator
grafu importów esbuild używany do przeładowywania na gorąco w trybie startowym.

> **Tarball** wdrożeniowy dla `omnitron deploy build <app>` to
> osobna ścieżka: przechodzi przez `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), który uruchamia w aplikacji
> `pnpm build`, rozwiązuje zależności przestrzeni roboczej i zapisuje
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`.
> CLI raportuje ścieżkę artefaktu, wersję, rozmiar oraz sumę kontrolną.

## Semantyka przeładowania {#reload-semantics}

`omnitron reload <app>` wyzwala przeładowanie kroczące, tam gdzie jest ono obsługiwane:

- W **trybie module-worker**: `ProcessSupervisor.restartChild()` restartuje każdy
  zadeklarowany proces potomny sekwencyjnie, **zatrzymując się przy pierwszym błędzie procesu potomnego,
  zmianie tożsamości lub przekroczeniu 30-sekundowego limitu czasu kontroli stanu** zamiast kontynuować z kolejnymi
  procesami potomnymi. Pule wieloinstancyjne (`instances > 1`)
  opróżniają działające workery, jednocześnie przygotowując zamienniki do gotowości; procesy pojedyncze zatrzymują się
  i uruchamiają ponownie z krótką przerwą.
- W **trybie klasycznym** (lub dla dowolnej aplikacji bez nadzorcy): przechodzi bezpośrednio do
  `restartApp(name)` (zatrzymanie, a następnie uruchomienie — bez równoległego forka).

(Pominięcie `<app>` w `omnitron reload` wywołuje `restartAll()`.)

## Sterowanie obserwowaniem (API operatora) {#watch-control-operator-api}

Usługa `OmnitronDaemon` udostępnia:

| Metoda                                    | Efekt                                                 |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Rozpoczyna obserwowanie wymienionych aplikacji (wszystkich, jeśli pominięto) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Zatrzymuje wszystkie obserwatory plików               |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }`, gdzie każdy wpis zawiera `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Inspekcja, wstrzymanie lub wznowienie obserwowania źródeł dla pojedynczej aplikacji wraz z potwierdzeniami |

CLI udostępnia te funkcje niejawnie przez flagę `--no-watch`
w `omnitron up` — w czasie działania można je przełączać bez restartu.

## Obserwowalność na poziomie aplikacji {#per-app-observability}

Każda uruchomiona aplikacja raportuje:

- **Logi stdio** → pobierane przez usługę zbierania logów demona.
- **Metryki procesów** są próbkowane przez demona. Próbki workerów trafiają do kontrolera przez uwierzytelnioną skrzynkę nadawczą replikacji.
- **Sondy stanu** → odpytywane przez harmonogram kontroli stanu demona.
- **Gotowość / zamknięcie** → uzgadnianie IPC na kanale forka.

Orkiestrator instrumentuje każdego forka, więc sygnały te są
automatyczne — aplikacje nie muszą jawnie podpinać niczego poza
załadowaniem modułów `titan-health` / `titan-metrics`.

## Odzyskiwanie po awarii {#failure-recovery}

| Objaw                              | Reakcja orkiestratora                                          |
| ---------------------------------- | -------------------------------------------------------------- |
| Proces potomny kończy z kodem niezerowym | Zastosuj politykę restartu; backoff; utrwal `restarts++` |
| Przekroczenie czasu uzgadniania gotowości procesu potomnego | Traktuj jako błąd uruchomienia; backoff; ponawiaj do `maxRestarts` |
| Niezgodność tożsamości kontenera   | Zgłoś błąd; oznacz aplikację jako `crashed`; brak automatycznego ponowienia |
| Błąd kompilacji TS                 | Zgłoś błąd; w trybie dev obserwator ponowi próbę przy kolejnym zapisie |
| Nie znaleziono modułu startowego   | Oznacz `crashed`; zgłoś błąd z loadera                         |
| Zarządca znajduje sierotę          | Wyślij `SIGKILL` do sieroty; zaloguj                           |

## Antywzorce {#anti-patterns}

- **Pojedynczy ogromny plik startowy z wieloma `@Module` w trybie klasycznym.**
  Ładuje wszystko w jednym procesie. Preferuj tryb module-worker z
  jednym procesem na dany obszar odpowiedzialności.
- **Grzebanie w bazie stanu demona w celu usunięcia aplikacji w stanie `crashed`.** Użyj
  `omnitron stop project/stack/app`, aby obsłużyć dotkniętą aplikację.
- **Obserwator plików na produkcji.** Marnuje CPU i grozi
  przypadkowym przeładowaniem na gorąco produkcji przy wypchnięciu konfiguracji. Ekosystemy produkcyjne
  powinny ustawić `watch: false` we wpisie stosu lub aplikacji
  (albo uruchamiać demona z `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Cykliczne deklaracje topologii.** Mechanizm rozwiązywania zależności
  wykrywa cykle i odmawia uruchomienia. Przeprowadź refaktoryzację, aby przerwać
  cykl (często: wprowadź współdzielony moduł interfejsów, który importują obie
  strony).
- **Mieszanie trybu klasycznego i trybu workera w jednej aplikacji.** Wybierz jeden.
  Orkiestrator może uruchamiać oba tryby równolegle, ale wyłącznie pomiędzy różnymi
  aplikacjami — w obrębie jednej aplikacji tryb jest globalny.

## Potwierdzenia zatrzymania {#stop-acknowledgements}

Aplikacja jest oznaczana jako `stopped` dopiero wtedy, gdy jej nadzorca, klasyczna grupa procesów
oraz pule topologii potwierdzą zakończenie. Pule, które zawiodły, zachowują swoje uchwyty w celu
odzyskania. Klasyczny launcher używa pomocniczej funkcji kończenia procesów z Titan; wysłany
sygnał lub wygasłe oczekiwanie nie mogą zostać uznane za pomyślne zatrzymanie.

Rozbiórka infrastruktury raportuje kontenery, których nie udało się usunąć, oraz zachowuje własność stosu i
rezerwacje portów do momentu pomyślnego usunięcia. Adapter Xec Docker rozwiązuje nazwę
do niezmiennego identyfikatora kontenera i weryfikuje jego brak po usunięciu. Podmieniona nazwa,
niedostępny demon lub odrzucone żądanie stanowią jawny błąd.

Adapter Xec Docker zachowuje żądany okres karencji zatrzymania i pozostawia
czas na potwierdzenie transportowe. Jeśli termin upłynie, wynik
jest nieznany. Przeprowadź inspekcję kontenera po jego pierwotnym ID przed ponowieniem próby lub
eskalacją.

Wycofanie usługi RPC jest częścią potwierdzenia. Nieudane wycofanie zachowuje
swój router na potrzeby ponowienia, podczas gdy kończenie procesów nadal trwa. Zniszczone pule odrzucają
spóźnione uruchomienia w tle; zniszczenie jest nieodwracalne.

Właściciel przechowuje barierę SQLite o trwałości FULL na projekt/stos. Wiąże ona zatrzymanie
z dokładnymi generacjami uchwytów oraz tożsamością operacji. Automatyczne wznowienie nie może
wyczyścić celowego zatrzymania. Zobacz [potwierdzone zatrzymania stosu](./projects.md#confirmed-stack-stops),
aby poznać potwierdzenia kontrolera/węzła, wymagania wstępne wdrożenia oraz pozostałe limity alokacji.

## Zobacz także {#see-also}

- [Demon](./daemon.md) — co wywołuje orkiestratora
- [Architektura](./architecture.md) — gdzie pasuje orkiestrator
- [titan-pm](../titan/modules/pm.mdx) — menedżer procesów, na którym
  buduje orkiestrator
- [Dokumentacja usług](./services-reference.md) — `OmnitronDaemon.exec`
  kieruje wywołania przez router usług
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
