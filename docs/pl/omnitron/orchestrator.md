---
sidebar_position: 5
id: "pl/omnitron/orchestrator"
slug: "/pl/docs/omnitron/orchestrator"
title: "Orkiestrator"
description: "Potok uruchamiania dla pojedynczej aplikacji — bootstrap, fork, obserwowanie plików i przekazanie sterowania."
locale: "pl"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "9d558d7902eb47d5"
---

# Orkiestrator {#orchestrator}

Orkiestrator to potok uruchamiania pojedynczej aplikacji w demonie. Demon
decyduje, **kiedy** uruchomić aplikację; orkiestrator odpowiada za to,
**jak** to zrobić — lokalizuje plik bootstrapu, w razie potrzeby kompiluje
TypeScript, rozwiązuje zależności, uruchamia (forkuje) właściwe procesy
potomne, łączy DI, w trybie deweloperskim dołącza obserwator plików,
nadzoruje awarie i przeprowadza czyste zatrzymanie.

Zweryfikowano względem `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — usługa najwyższego poziomu
- `app-handle.ts` — stan nadzorcy dla pojedynczej aplikacji
- `bootstrap-loader.ts` — lokalizuje i ładuje bootstrap.{js,ts}
- `bootstrap-process.ts` — punkt wejścia bootstrapu aplikacji (tryb klasyczny)
- `module-worker-process.ts` — punkt wejścia pojedynczego procesu (tryb workerów)
- `classic-launcher.ts` — uruchamia (forkuje) bootstrap w trybie klasycznym
- `ts-compiler.ts` — kompilacja TypeScript w trybie JIT
- `file-watcher.ts` — przeładowywanie na gorąco w trybie deweloperskim
- `dependency-resolver.ts` — kolejność uruchamiania na podstawie topologii
- `service-router.ts` — routing wywołań RPC do aplikacji
- `process-janitor.ts` — usuwanie procesów osieroconych i zombie
- `build-service.ts` — pakiet produkcyjny / archiwum tarball
:::

## Dwa tryby uruchamiania {#two-launch-modes}

Orkiestrator obsługuje dwa odrębne schematy uruchamiania aplikacji. Tryb jest
wybierany wyłącznie na podstawie deklaracji `IEcosystemAppEntry`: wpisy ustawiające
`bootstrap` działają w **trybie bootstrapu (workerów modułowych)**, natomiast wpisy
ustawiające `script` działają w **trybie klasycznym**.

### Tryb klasyczny {#classic-mode}

Pojedynczy proces potomny uruchamia plik `script` wpisu bezpośrednio w odłączonej
grupie procesów. Ten punkt wejścia odpowiada za utworzenie każdej instancji
`Application`, każdego `@Module` oraz za wszelkie wewnętrzne zarządzanie
podprocesami.

| Cecha                 | Zachowanie                                                             |
| --------------------- | ---------------------------------------------------------------------- |
| Uruchomienia (fork)   | 1 na aplikację                                                         |
| Pamięć                | Wszystkie moduły Titan w jednym procesie                               |
| Czas uruchamiania     | Dłuższy — ładuje wszystko naraz                                        |
| Zastosowanie          | Starsze aplikacje, usługi w stylu monolitu                             |
| Semantyka awarii      | Dla całej aplikacji; cały proces kończy działanie, demon go restartuje |

### Tryb workerów modułowych (domyślny dla nowych aplikacji) {#module-worker-mode-default-for-new-apps}

Jeden proces potomny na każdy wpis `IProcessEntry` zadeklarowany w
`defineSystem({processes: [...]})`. Każdy proces potomny importuje **wyłącznie**
plik modułu tego procesu i bezpośrednio wywołuje `Application.create(module)`.

| Cecha                 | Zachowanie                                                                                |
| --------------------- | ----------------------------------------------------------------------------------------- |
| Uruchomienia (fork)   | N — po jednym na `IProcessEntry` (× `instances`)                                          |
| Pamięć                | Minimalna na proces — tylko to, czego używa dany moduł                                    |
| Czas uruchamiania     | Krótszy dla pojedynczego procesu; łączny może być podobny, lecz podatny na zrównoleglenie |
| Zastosowanie          | Nowoczesne aplikacje wieloprocesowe, pule workerów, wymagania izolacji                    |
| Semantyka awarii      | Dla pojedynczego procesu; demon restartuje wyłącznie proces, który uległ awarii           |

Ustaw `bootstrap` w `IEcosystemAppEntry` dla trybu workerów modułowych
(`defineSystem` z `processes: [...]`) albo `script` dla klasycznego trybu
jednego procesu.

## Uchwyt aplikacji {#app-handle}

`AppHandle` to rekord nadzorcy dla pojedynczej aplikacji przechowywany wewnątrz
orkiestratora. Zawiera on:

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

Na każdą aplikację przypada jeden `AppHandle`. Uchwyt przetrwa restarty;
referencja `childProcess` / `supervisor` jest zastępowana przy każdym ponownym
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

Uzgodnienie gotowości (ready handshake) jest obowiązkowe — demon nie uznaje
aplikacji za „działającą”, dopóki co najmniej jeden proces potomny nie zgłosi
gotowości.

## Loader bootstrapu — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Ładuje jawną ścieżkę `bootstrapPath` zadeklarowaną w `IEcosystemAppEntry.bootstrap`.
W środowisku produkcyjnym, gdy `bootstrapPath` wskazuje na `/src/<rel>.ts` i istnieje
odpowiadający mu skompilowany wynik budowania `/dist/<rel>.js`, `bootstrap-loader.ts`
automatycznie mapuje go na ten skompilowany plik (`toCompiledPath()`); nie wyszukuje
natomiast automatycznie niezadeklarowanych plików `<cwd>/dist/bootstrap.js` ani
`<cwd>/src/bootstrap.ts`.

Gdy rozwiązany plik jest plikiem TypeScript, trafia do wbudowanego kompilatora
TS. Gdy jest to już skompilowany kod JS, loader wykonuje bezpośredni `import`.

## Kompilator TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Czytnik deklaracji kompiluje definicje bootstrapu w TypeScript za pomocą esbuild,
aby czysty Node mógł sprawdzić aktualną topologię przed uruchomieniem workerów.
Odczyty deklaracji, kompilacje workerów oraz przebudowy wywoływane przez
obserwator współdzielą `runtime-package-resolution.ts`:

- Zależności TypeScript z obszaru roboczego są kompilowane wraz ze swoimi
  względnymi importami, dekoratorami i właściwościami parametrów konstruktora.
  Eksporty pakietów wyłącznie w formacie ESM działają poprawnie.
- Skompilowane pakiety SDK i pakiety z rejestru pozostają zewnętrzne, dzięki
  czemu zachowują tożsamość zainstalowanych modułów i DI. Każdy import zachowuje
  zależność wybraną z oryginalnego pakietu, w tym prywatną wersję zależności
  biblioteki.
- Ścieżki zewnętrzne są względne wobec **fizycznego katalogu wyjściowego**.
  Zarejestrowany projekt może być dowiązaniem symbolicznym do katalogu; Node
  rozwiązuje to dowiązanie podczas importowania wyniku kompilacji. Użycie
  leksykalnej głębokości ścieżki dałoby nieprawidłową ścieżkę do zależności.
  Ścieżki ESM zachowują również spacje, `#` oraz `%` dzięki kodowaniu URL.

Kwalifikuj stos deweloperski, wskazując ścieżkę zapisaną w rejestrze (włącznie
z ewentualnymi dowiązaniami symbolicznymi), a nie wyłącznie fizyczną kopię
roboczą. Zweryfikuj początkowe uruchomienie, edycję współdzielonej biblioteki
wyzwalającą obserwowaną przebudowę oraz czysty ręczny restart po wyłączeniu
obserwatora. Sprawdza to tę samą politykę kompilacji, z której korzysta
rezydujący właściciel.

| Zachowanie         | Kiedy                                                                                                                                                                                                           |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Świeża kompilacja  | Przy każdym wywołaniu `compileBootstrap` (brak pamięci podręcznej mtime ani ponownego użycia między uruchomieniami)                                                                                             |
| Błędy kompilacji   | Zgłaszane jako wyjątek — przekazywane do wywołującego                                                                                                                                                           |
| Mapy źródeł        | Zewnętrzne (`sourcemap: 'external'`), gdy podano `onInputs`; w przeciwnym razie `false`                                                                                                                         |
| Lokalizacja wyniku | Obok pliku źródłowego jako tworzony na wyłączność plik ukryty z uprawnieniami `0o600`: `.${name}.<uuid>.omnitron-compiled.mjs` (ignorowany przez Git), usuwany przy zwolnieniu zasobów / zakończeniu procesu — brak globalnego katalogu cache |

## Resolver zależności — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Odczytuje graf topologii wynikający z deklaracji `topology` każdego procesu
(`expose` / `access`). Wyznacza kolejność uruchamiania w taki sposób, aby
**dostawcy** startowali przed **konsumentami**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Proces deklarujący `topology: { access: ['SomeService'] }` czeka, aż proces
deklarujący `topology: { expose: true }` dla `SomeService` zgłosi gotowość.
Cykle są wykrywane i zgłaszane jako błędy konfiguracji podczas rozruchu.

## Router usług — `service-router.ts` {#service-router--service-routerts}

Kieruje wywołania RPC między orkiestratorem a poszczególnymi procesami
aplikacji. Gdy nadejdzie wywołanie demona `exec({name, service, method,
args})`, router:

1. Wyszukuje `AppHandle` po nazwie aplikacji.
2. Znajduje w aplikacji proces hostujący żądaną usługę (na podstawie odkrytej
   mapy usług).
3. Przekazuje wywołanie przez transport Netron tego procesu.
4. Zwraca wynik.

W trybie puli (`instances > 1`) router wysyła wywołania przez metodę `execute()`
puli PM, która równoważy obciążenie między instancjami zgodnie z polityką wyboru
dwóch losowych instancji (power-of-two-choices, P2C).

## Obserwator plików — `file-watcher.ts` {#file-watcher--file-watcherts}

W trybie deweloperskim (lub gdy dla aplikacji włączono `watch`) orkiestrator
uruchamia dla każdej aplikacji obserwator `FileWatcher` oparty na natywnym
`fs.watch({ recursive: true })` środowiska Node (a nie na bibliotece chokidar).
Po zmianie pliku:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heurystyki:

- **Aplikacje w trybie bootstrapu całkowicie pomijają `fs.watch`.** Ich graf
  importów jest precyzyjnie obserwowany przez `BuildService` (esbuild
  `context.watch`), który dokładnie wie, które pliki wchodzą w skład pakietu —
  dodatkowe uruchamianie `fs.watch` na tym samym drzewie katalogów powodowało
  zduplikowane, rozłożone w czasie restarty (główna przyczyna lawinowych restartów
  w trybie deweloperskim).
- **Aplikacje klasyczne / bez bootstrapu** otrzymują obserwator `fs.watch`,
  który po wykryciu zmiany stosuje debounce, a następnie wywołuje `restartApp`.
- Brak obserwowanego katalogu jest logowany na poziomie **error** (w przeciwnym
  razie przeładowywanie na gorąco przestałoby działać po cichu), a nie warn.
- **Kompilacja przed zatrzymaniem i incydenty obserwatora:** przed zatrzymaniem
  aktywnej generacji właściciel wykonania przygotowuje wszystkie pakiety
  procesów (lub kompiluje klasyczny TypeScript / wykonuje sprawdzenie składni
  Node dla klasycznego JavaScriptu). Nieudana kompilacja pozostawia działający
  PID i rejestrację obserwatora bez zmian, zapisuje ustrukturyzowany odczyt
  `SourceWatchReading` (`build.state`, `attempt`, `accepted` oraz oczyszczone
  pole `issue`, prezentowane przez `omnitron watch status` i Console) oraz usuwa
  własne tymczasowe skompilowane punkty wejścia po zakończeniu procesu potomnego.

Domyślne opóźnienie debounce wynosi **300 ms** i można je nadpisać dla każdej
aplikacji w konfiguracji `watch`; zapisy w edytorze często generują wiele zdarzeń,
więc obserwator łączy całą serię w jeden restart w danym oknie czasowym.

## Klasyczny launcher — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Uruchamia (forkuje) `entry.script` bezpośrednio w odłączonej grupie procesów
(kompilując `.ts` za pomocą esbuild z mechanizmem awaryjnym `tsx`) i czeka na
gotowość. Zarządza:

- przekierowaniem stdio w celu zbierania logów,
- przekazywaniem sygnałów (`SIGTERM` → proces potomny),
- wykrywaniem awarii na podstawie kodu wyjścia oraz czyszczeniem własnych
  tymczasowych skompilowanych punktów wejścia po zakończeniu procesu potomnego
  (ignorowanych przez obserwator plików; timery okresu wyciszenia (cooldown/backoff)
  po awarii w trybie klasycznym są zarządzane przez
  `OrchestratorService.coolDownTimers`).

## Punkt wejścia workera modułowego — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

Ogólna klasa zgodna z `@Process`, instancjonowana przez środowisko wykonawcze
workerów PM dla każdego wpisu topologii opartego na modułach (po jednym na
`IProcessEntry`). Orkiestrator łączy je przez `ProcessSupervisor` z PM, zamiast
forkować ten plik bezpośrednio. Każdy worker:

1. Otrzymuje `bootstrapPath` oraz `processName` przez
   `init(bootstrapPath, processName)`.
2. Ładuje definicję bootstrapu, aby odnaleźć pasujący wpis `IProcessEntry`.
3. Importuje plik `module` danego procesu.
4. Odkrywa w metadanych modułu dostawcę opatrzonego dekoratorem `@Service`.
5. Tworzy instancję `Application` frameworka Titan z modułem z wpisu.
6. Wykonuje cykl życia (`onInit` → `onStart`; gdy zadeklarowano
   `activation: 'after-ready'`, metoda `hooks.prepare(app, signal)` zwraca
   `PreparedOperation`, a właściciel weryfikuje wszystkie workery i sondy przed
   wywołaniem `claim` oraz ponownie przed `activate`, wygaszając przygotowaną
   pracę (drain) przed zwolnieniem dostawców).
7. Udostępnia metody usługi przez Netron RPC i zgłasza gotowość.

Kluczowy niezmiennik: proces potomny importuje **pojedynczy plik modułu**
zadeklarowany w `IProcessEntry.module` — a nie cały plik bootstrapu — dzięki
czemu aplikacja z 10 procesami ładuje 10 rozłącznych podzbiorów kodu.

## Tożsamość Titan i ścieżki zainstalowanych aplikacji {#titan-identity-and-installed-application-paths}

Aplikacja i jej adapter rozruchowy (bootstrap) muszą wskazywać tę samą fizyczną instalację Titan. Dwie kopie tej samej wersji eksportują różne klasy `Container`. Jeśli mechanizm wstrzykiwania zależności zgłosi niezgodność tożsamości, sprawdź obie ścieżki w diagnostyce uruchamiania i przywróć zamrożoną instalację aplikacji.

Zarówno sprzężone, jak i rezydujące demony rozwiązują adapter z bieżących zależności aplikacji. Nowy czytnik uruchamia się raz na generację aplikacji, dzięki czemu pojedyncze procesy oraz workery puli współdzielą wybrany adapter. Uszkodzony adapter lub inna instalacja Titan uniemożliwia uruchomienie. Gdy zainstalowany jest wyłącznie Titan, aplikacja może skorzystać z adaptera właściciela wskazującego tę samą instalację Titan.

Tryb sprzężony akceptuje również zwykły skrypt rozruchowy bez zainstalowanego ani zadeklarowanego żadnego pakietu frameworka. W takim przypadku demon dostarcza własny adapter.

To zachowanie jest ogłaszane jako możliwość właściciela `applicationRuntimeResolution: 1`, zgłaszana w polu `execution.ownerCapabilities` przez polecenie `omnitron status --json` oraz współdzielone API statusu demona. Starsi właściciele mogą zachowywać w pamięci podręcznej wyniki rozwiązywania pakietów Node pomiędzy restartami aplikacji. Podmiana `node_modules` pod tą samą bezwzględną lokalizacją bootstrapu może wtedy uruchomić poprzedni adapter z nową aplikacją. Aktualizacja samego backendu nie aktualizuje resolvera właściciela. Przywróć poprzednie spójne SDK aplikacji albo przygotuj kwalifikowaną migrację właściciela z wstrzymaniem aplikacji i planem wycofania zmian (rollback).

W przypadku aktualizacji deweloperskiego SDK wstrzymaj wyłącznie powiązane mechanizmy obserwowania źródeł i aplikacje, wykonaj standardową zamrożoną instalację zależności, a następnie zrestartuj te aplikacje przez Omnitron, aby przebudować ich punkty wejścia. Nie zmieniaj ustawień obserwatorów dla pozostałych projektów. Zweryfikuj gotowość przed przywróceniem pierwotnego wyboru. Kwalifikacja musi przećwiczyć aktualizację oraz wycofanie zmian pod jednym rezydującym właścicielem — udany import z nowej powłoki nie obejmuje zapisanej w pamięci historii rozwiązywania pakietów.

Dla zainstalowanej aplikacji przechowuj każdą rewizję kodu wraz z jej zależnościami w osobnym fizycznym katalogu. Zachowaj lokalizacje rejestracji i stanu projektu. Zweryfikuj nowe uruchomienie przez istniejącego właściciela, powtórz zwykły start aplikacji i przetestuj powrót do poprzedniej instalacji. Polecenia zadań sprawdzaj osobno, jeśli zaplanowane zadanie uruchamia własny interpreter. Standardowy lokalny stos deweloperski działa bezpośrednio na swoim drzewie roboczym.

## Sprzątacz procesów — `process-janitor.ts` {#process-janitor--process-janitorts}

Cykliczny proces w tle zbierający:

- **Sieroty (orphans)** — procesy potomne, których `AppHandle` już nie
  istnieje (np. demon został zakończony w trakcie tworzenia procesu).
- **Zombie** — zakończone procesy potomne, których kod wyjścia nie został
  jeszcze odebrany.

Działa okresowo i nigdy nie jest na tyle agresywny, by zabić uprawnione
procesy potomne. Dzięki niemu restart demona nie pozostawia wycieku
osieroconych identyfikatorów PID.

## Usługa budowania — `build-service.ts` {#build-service--build-servicets}

Wstępnie pakuje (przez esbuild) każdy punkt wejścia procesu do
katalogu `.omnitron-build/` aplikacji, dzięki czemu demon importuje
pojedynczy skompilowany plik `bootstrap.js` zamiast rekompilować kod
źródłowy przy każdym uruchomieniu. To ścieżka pakowania czasu wykonania;
napędza ona również obserwator grafu importów esbuild służący do
przeładowania na gorąco (hot reload) w trybie bootstrap.

> Paczka wdrożeniowa (**tarball**) dla `omnitron deploy build <app>` to
> osobny potok: przechodzi przez `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), który uruchamia w aplikacji
> `pnpm build`, rozwiązuje zależności workspace i zapisuje plik
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. CLI
> wypisuje ścieżkę artefaktu, wersję, rozmiar oraz sumę kontrolną.

## Semantyka przeładowania {#reload-semantics}

`omnitron reload <app>` uruchamia przeładowanie kroczące (rolling reload), tam gdzie jest ono wspierane:

- W **trybie module-worker**: `ProcessSupervisor.restartChild()` restartuje
  sekwencyjnie każdy zadeklarowany proces potomny, **zatrzymując się po
  pierwszej awarii potomka, zmianie tożsamości lub 30-sekundowym przekroczeniu
  czasu sprawdzania stanu zdrowia**, zamiast przechodzić do kolejnych procesów.
  Pule wieloinstancyjne (`instances > 1`) wygaszają obecne workery po
  doprowadzeniu zamienników do gotowości; procesy jednoinstancyjne
  zatrzymują się i uruchamiają ponownie z krótką przerwą.
- W **trybie klasycznym** (lub dla dowolnej aplikacji bez nadzorcy): następuje
  bezpośredni powrót do `restartApp(name)` (zatrzymanie, a następnie start — bez
  równoległego uruchomienia procesu zastępczego).

(Pominięcie `<app>` w poleceniu `omnitron reload` wywołuje `restartAll()`.)

## Sterowanie obserwowaniem zmian (API operatora) {#watch-control-operator-api}

Usługa `OmnitronDaemon` udostępnia:

| Metoda                                    | Działanie                                             |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Rozpoczyna obserwowanie wskazanych aplikacji (wszystkich, jeśli pominięto argument) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Zatrzymuje wszystkie obserwatory plików               |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }`, gdzie każdy wpis zawiera `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Sprawdza, wstrzymuje lub wznawia obserwowanie źródeł pojedynczej aplikacji wraz z potwierdzeniami (receipts) |

CLI udostępnia te funkcje pośrednio przez flagę `--no-watch`
w poleceniu `omnitron up` — w trakcie działania można przełączać je bez restartu.

## Obserwowalność na poziomie aplikacji {#per-app-observability}

Każda uruchomiona aplikacja raportuje:

- **Logi stdio** → zbierane przez usługę gromadzenia logów demona.
- **Metryki procesu** są próbkowane przez demona. Próbki z workerów trafiają do kontrolera przez uwierzytelnioną skrzynkę wychodzącą replikacji (outbox).
- **Sondy zdrowia (health probes)** → odpytywane przez harmonogram sprawdzania zdrowia demona.
- **Gotowość / zamknięcie (ready / shutdown)** → uzgodnienie IPC na kanale procesu potomnego (fork).

Orkiestrator instrumentuje każdy utworzony proces potomny, dzięki czemu sygnały te
są automatyczne — aplikacje nie muszą niczego ręcznie podłączać poza
załadowaniem modułów `titan-health` / `titan-metrics`.

## Odzyskiwanie po awariach {#failure-recovery}

| Objaw                              | Reakcja orkiestratora                                          |
| ---------------------------------- | -------------------------------------------------------------- |
| Proces potomny kończy się niezerowym kodem | Zastosowanie polityki restartu; backoff; zapis `restarts++` |
| Przekroczenie czasu uzgodnienia gotowości potomka | Potraktowanie jako błąd startu; backoff; ponawianie do `maxRestarts` |
| Niezgodność tożsamości Container   | Zgłoszenie błędu; oznaczenie aplikacji jako `crashed`; brak automatycznej ponownej próby |
| Błąd kompilacji TS                 | Zgłoszenie błędu; w trybie dev obserwator ponowi próbę przy kolejnym zapisie |
| Nie znaleziono modułu bootstrap    | Oznaczenie jako `crashed`; zgłoszenie błędu z loadera          |
| Sprzątacz znajduje sierotę         | Wysłanie `SIGKILL` do sieroty; zapis w logu                    |

## Antywzorce {#anti-patterns}

- **Pojedynczy ogromny bootstrap z wieloma `@Module` w trybie klasycznym.**
  Ładuje wszystko do jednego procesu. Lepiej używać trybu module-worker
  z jednym procesem na każdy obszar odpowiedzialności.
- **Ręczne modyfikowanie bazy stanu demona w celu usunięcia aplikacji po awarii.**
  Użyj `omnitron stop project/stack/app`, aby obsłużyć konkretną aplikację.
- **Obserwator plików na produkcji.** Marnuje CPU i niesie ryzyko
  przypadkowego przeładowania na gorąco środowiska produkcyjnego przy
  wypchnięciu konfiguracji. Produkcja powinna mieć ustawione `watch: false`
  we wpisie stosu lub aplikacji (albo demon uruchamiany z
  `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Cykliczne deklaracje topologii.** Resolver zależności wykrywa cykle
  i odmawia uruchomienia. Zrefaktoryzuj kod, aby przerwać cykl
  (często wystarczy wydzielić wspólny moduł interfejsów importowany przez
  obie strony).
- **Mieszanie trybu klasycznego i trybu worker w jednej aplikacji.** Wybierz jeden.
  Orkiestrator może uruchamiać oba tryby równolegle, ale wyłącznie pomiędzy
  różnymi aplikacjami — w obrębie jednej aplikacji tryb jest globalny.

## Potwierdzenia zatrzymania {#stop-acknowledgements}

Aplikacja otrzymuje status `stopped` dopiero wtedy, gdy jej nadzorca,
klasyczna grupa procesów oraz pule topologii potwierdzą zakończenie działania.
Pule, dla których operacja się nie powiodła, zachowują swoje uchwyty na
potrzeby odzyskiwania. Klasyczny launcher korzysta z funkcji pomocniczej
Titan do kończenia procesów — samo wysłanie sygnału albo upłynięcie czasu
oczekiwania nie może zostać uznane za udane zatrzymanie.

Wyłączanie infrastruktury zgłasza kontenery, których nie udało się usunąć,
oraz zachowuje własność stosu i rezerwacje portów aż do pomyślnego usunięcia.
Adapter Docker w Xec rozwiązuje nazwę do niezmiennego identyfikatora kontenera
i po usunięciu weryfikuje jego nieobecność. Podmieniona nazwa, niedostępny
demon lub odrzucone żądanie stanowią jawny błąd.

Adapter Docker w Xec zachowuje żądany okres karencji zatrzymania (grace period)
i pozostawia czas na potwierdzenie ze strony transportu. Jeśli termin upłynie,
wynik jest nieznany. Sprawdź kontener według pierwotnego identyfikatora przed
ponowieniem próby lub eskalacją.

Wycofanie usługi RPC stanowi część potwierdzenia. Nieudane wycofanie zachowuje
router do ponownej próby, podczas gdy kończenie procesów nadal się wykonuje.
Zniszczone pule odrzucają spóźnione uruchomienia w tle; zniszczenie jest
nieodwracalne.

Właściciel zapisuje w SQLite blokadę (fence) o trwałości FULL dla każdej
pary projekt/stos. Wiąże ona zatrzymanie z dokładnymi generacjami uchwytów
oraz tożsamością operacji. Automatyczne wznawianie nie może usunąć celowego
zatrzymania. Zobacz [potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops),
aby poznać szczegóły potwierdzeń kontrolera/węzła, wymagań wstępnych wdrożenia
oraz pozostałych ograniczeń alokacji.

## Zobacz też {#see-also}

- [Demon](./daemon.md) — co wywołuje orkiestrator
- [Architektura](./architecture.md) — miejsce orkiestratora w systemie
- [titan-pm](../titan/modules/pm.mdx) — menedżer procesów, na którym
  opiera się orkiestrator
- [Dokumentacja usług](./services-reference.md) — `OmnitronDaemon.exec`
  kieruje wywołania przez router usług
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
