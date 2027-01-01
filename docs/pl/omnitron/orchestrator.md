---
sidebar_position: 5
id: "pl/omnitron/orchestrator"
slug: "/pl/docs/omnitron/orchestrator"
title: "Orkiestrator"
description: "Potok uruchamiania pojedynczej aplikacji — bootstrap, forkowanie, obserwacja zmian i przekazanie sterowania."
locale: "pl"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "08c870760fea48af"
---

# Orkiestrator {#orchestrator}

Orkiestrator to działający w ramach demona potok uruchamiania poszczególnych aplikacji.
Demon decyduje, **kiedy** uruchomić aplikację; orkiestrator zajmuje się
tym, **jak** to zrobić — odnajduje plik bootstrap, kompiluje TypeScript w razie potrzeby,
rozwiązuje zależności, forkuje odpowiednie procesy potomne, spina kontener DI,
podłącza obserwator plików w trybie dev, nadzoruje awarie oraz przeprowadza czyste
zamykanie.

Zweryfikowano na podstawie `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — usługa najwyższego poziomu
- `app-handle.ts` — stan nadzorcy pojedynczej aplikacji
- `bootstrap-loader.ts` — wyszukuje i ładuje bootstrap.{js,ts}
- `bootstrap-process.ts` — punkt wejścia bootstrapa dla aplikacji (tryb klasyczny)
- `module-worker-process.ts` — punkt wejścia dla pojedynczego procesu (tryb workera)
- `classic-launcher.ts` — forkuje bootstrap w trybie klasycznym
- `ts-compiler.ts` — kompilacja TypeScript w trybie JIT
- `file-watcher.ts` — przeładowanie na gorąco w trybie dev
- `dependency-resolver.ts` — kolejność uruchamiania według topologii
- `service-router.ts` — routing wywołań RPC do aplikacji
- `process-janitor.ts` — zbieranie procesów osieroconych i zombie
- `build-service.ts` — paczka produkcyjna / archiwum tarball
:::

## Dwa tryby uruchamiania {#two-launch-modes}

Orkiestrator obsługuje dwa odrębne warianty uruchamiania aplikacji. Tryb jest
wybierany ściśle na podstawie deklaracji `IEcosystemAppEntry`: wpisy ustawiające
`bootstrap` działają w **trybie bootstrap (module-worker)**, natomiast wpisy
ustawiające `script` działają w **trybie klasycznym**.

### Tryb klasyczny {#classic-mode}

Pojedynczy proces potomny uruchamia plik `script` z wpisu bezpośrednio w
odłączonej grupie procesów. Ten punkt wejścia odpowiada za utworzenie każdej
instancji `Application`, każdego `@Module` oraz za wszelkie wewnętrzne zarządzanie
podprocesami.

| Cecha                          | Zachowanie                                                                |
| ------------------------------ | ------------------------------------------------------------------------- |
| Liczba forków                  | 1 na aplikację                                                            |
| Pamięć                         | Wszystkie moduły Titan w jednym procesie                                  |
| Czas startu                    | Wyższy — ładuje wszystko                                                  |
| Zastosowanie                   | Starsze aplikacje, usługi w stylu monolitu                                |
| Semantyka awarii               | Obejmuje całą aplikację; cały proces umiera, demon uruchamia go ponownie  |

### Tryb module-worker (domyślny dla nowych aplikacji) {#module-worker-mode-default-for-new-apps}

Jeden proces potomny na każdy wpis `IProcessEntry` zadeklarowany w
`defineSystem({processes: [...]})`. Każdy proces potomny importuje **wyłącznie**
plik modułu tego procesu i bezpośrednio wywołuje `Application.create(module)`.

| Cecha                          | Zachowanie                                                                           |
| ------------------------------ | ------------------------------------------------------------------------------------ |
| Liczba forków                  | N — po jednym na każdy `IProcessEntry` (× `instances`)                               |
| Pamięć                         | Minimum na proces — tylko to, czego używa dany moduł                                 |
| Czas startu                    | Krótszy na pojedynczy proces; łączny może być zbliżony, ale da się go zrównoleglić   |
| Zastosowanie                   | Nowoczesne aplikacje wieloprocesowe, pule workerów, wymagania dotyczące izolacji     |
| Semantyka awarii               | Na poziomie procesu; demon restartuje wyłącznie uszkodzony proces                    |

Ustaw `bootstrap` w `IEcosystemAppEntry`, aby wybrać tryb module-worker (`defineSystem`
z `processes: [...]`), lub `script` dla klasycznego trybu jednoprocesowego.

## Uchwyt aplikacji {#app-handle}

`AppHandle` to rekord nadzorcy pojedynczej aplikacji utrzymywany wewnątrz
orkiestratora. Zawiera:

```typescript
class AppHandle {
  readonly entry:      IEcosystemAppEntry;
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;        // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Timer for classic-mode crash restart backoff (cleared on explicit stop)
  crashRestartTimer:   ReturnType<typeof setTimeout> | null;
  // Restart accounting
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

Jeden `AppHandle` przypada na jedną aplikację. Uchwyt przetrwa restarty;
referencja `childProcess` / `supervisor` jest podmieniana przy każdym
ponownym uruchomieniu.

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

Uzgadnianie gotowości (handshake) jest obowiązkowe — demon nie uznaje
aplikacji za „działającą”, dopóki co najmniej jeden proces potomny nie zgłosi gotowości.

## Loader bootstrapa — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Ładuje jawną ścieżkę `bootstrapPath` zadeklarowaną w `IEcosystemAppEntry.bootstrap`.
Na produkcji, gdy `bootstrapPath` wskazuje na `/src/<rel>.ts` i istnieje
odpowiadający mu wynik budowania `/dist/<rel>.js`, `bootstrap-loader.ts` automatycznie
mapuje ją na ten skompilowany plik (`toCompiledPath()`); nie wyszukuje on jednak
automatycznie niezadeklarowanych plików `<cwd>/dist/bootstrap.js` ani `<cwd>/src/bootstrap.ts`.

Gdy rozwiązany plik jest napisany w TypeScriptcie, przechodzi przez wbudowany
kompilator TS. Gdy jest to już skompilowany kod JS, zostaje zaimportowany bezpośrednio przez `import`.

## Kompilator TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Czytnik deklaracji kompiluje definicje bootstrapa w TypeScriptcie za pomocą esbuild,
dzięki czemu zwykły Node może odczytać świeżą topologię przed uruchomieniem workerów.
Odczyty deklaracji, budowanie workerów i przebudowy wywołane przez obserwator
współdzielą `runtime-package-resolution.ts`:

- Zależności TypeScript z workspace'u są kompilowane wraz z ich importami względnymi,
  dekoratorami oraz właściwościami parametrów konstruktora. Eksporty pakietów
  obsługujących wyłącznie ESM działają poprawnie.
- Skompilowane pakiety SDK oraz pakiety z rejestru pozostają zewnętrzne, zachowując
  swoje zainstalowane moduły i tożsamości DI. Każdy import zachowuje zależność wybraną
  z jego oryginalnego pakietu, w tym prywatną wersję zależności używaną przez bibliotekę.
- Ścieżki zewnętrzne są względne wobec **fizycznego katalogu wyjściowego**. Zarejestrowany
  projekt może być dowiązaniem symbolicznym do katalogu; Node rozwiązuje to dowiązanie
  podczas importowania wyniku kompilacji. Użycie głębokości leksykalnej dałoby
  nieprawidłową ścieżkę zależności. Ścieżki ESM zachowują również spacje, `#` oraz `%`
  dzięki kodowaniu URL.

Kwalifikuj środowisko deweloperskie z użyciem ścieżki, pod którą projekt został
zarejestrowany (w tym ewentualnych dowiązań symbolicznych), a nie wyłącznie na
podstawie fizycznego katalogu roboczego. Zweryfikuj pierwsze uruchomienie, edycję
współdzielonej biblioteki wywołującą przebudowę w trybie watch oraz świeży restart
ręczny po wyłączeniu obserwacji. Sprawdza to tę samą politykę kompilacji, z której
korzysta rezydujący właściciel wykonania.

> Ten moduł jest `@deprecated` — został zastąpiony przez `BuildService`,
> który wstępnie pakuje każdy punkt wejścia. Jest zachowany wyłącznie jako
> rozwiązanie zapasowe dla `bootstrap-loader` oraz dla zgodności z `classic-launcher`.

| Zachowanie                               | Kiedy                                                                                                           |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Świeża kompilacja                        | Zimny start; chybienie pamięci podręcznej (według mtime źródła)                                                 |
| Ponowne użycie wyniku z pamięci podręcznej | Wartość `mtime` źródła nie zmieniła się od ostatniej kompilacji                                               |
| Błędy kompilacji                         | Rzucane — przekazywane do wywołującego                                                                          |
| Mapy źródeł                              | Nie są emitowane (`sourcemap: false`)                                                                           |
| Lokalizacja pliku wyjściowego            | Obok pliku źródłowego jako `<name>.omnitron-compiled.mjs` (ignorowane przez Git), usuwane po zaimportowaniu w ścieżce demona — brak globalnego katalogu pamięci podręcznej |

## Mechanizm rozwiązywania zależności — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Odczytuje graf topologii wynikający z deklaracji `topology`
każdego procesu (`expose` / `access`). Wyznacza kolejność uruchamiania
tak, aby **dostawcy** startowali przed **konsumentami**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Proces deklarujący `topology: { access: ['SomeService'] }`
czeka, aż proces deklarujący `topology: { expose: true }` dla
`SomeService` zgłosi gotowość. Cykle są wykrywane i zgłaszane podczas
rozruchu jako błędy konfiguracji.

## Router usług — `service-router.ts` {#service-router--service-routerts}

Kieruje wywołania RPC pomiędzy orkiestratorem a poszczególnymi procesami
aplikacji. Gdy do demona trafia `exec({name, service, method, args})`, router:

1. Wyszukuje `AppHandle` po nazwie aplikacji.
2. Odnajduje wewnątrz aplikacji proces hostujący żądaną usługę
   (na podstawie odkrytej mapy usług).
3. Przekazuje wywołanie przez transport Netron tego procesu.
4. Zwraca wynik.

W trybie puli (`instances > 1`) router przekazuje żądanie przez
metodę `execute()` puli PM, która równoważy obciążenie między instancjami
zgodnie z polityką wyboru spośród dwóch losowych kandydatów (power-of-two-choices, P2C).

## Obserwator plików — `file-watcher.ts` {#file-watcher--file-watcherts}

W trybie dev (lub gdy dla aplikacji włączone jest `watch`) orkiestrator
uruchamia dla każdej aplikacji instancję `FileWatcher` opartą na natywnym
`fs.watch({ recursive: true })` z Node (a nie na chokidar). Po zmianie pliku:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heurystyki:

- **Aplikacje w trybie bootstrap całkowicie pomijają `fs.watch`.** Ich graf
  importów jest precyzyjnie obserwowany przez `BuildService` (esbuild
  `context.watch`), który dokładnie wie, jakie pliki składają się na
  paczkę — równoległe uruchamianie `fs.watch` na tym samym drzewie katalogów
  powodowało zduplikowane, przesunięte w czasie wyzwalacze restartu (główną przyczynę
  burz restartów w trybie dev).
- **Aplikacje klasyczne / bez bootstrapa** otrzymują obserwator `fs.watch`,
  który po zmianie stosuje debounce, a następnie wywołuje `restartApp`.
- Brakujący katalog do obserwacji jest logowany na poziomie **error** (w przeciwnym
  razie hot reload psuje się po cichu), a nie warn.
- **Kompilacja przed zatrzymaniem i incydenty obserwacji:** przed zatrzymaniem obsługującej
  generacji właściciel wykonania przygotowuje wszystkie paczki procesów (lub kompiluje
  klasyczny TypeScript / wykonuje sprawdzenie składni Node dla klasycznego JavaScriptu).
  Nieudane budowanie pozostawia działający PID obsługujący ruch oraz rejestrację obserwatora
  bez zmian, zapisuje ustrukturyzowany obiekt `SourceWatchReading` (`build.state`, `attempt`,
  `accepted` oraz oczyszczone pole `issue` prezentowane przez `omnitron watch status` i
  Konsolę) oraz usuwa posiadane tymczasowe skompilowane punkty wejścia po zakończeniu procesu potomnego.

Domyślne okno debounce wynosi **300 ms** i można je nadpisać dla danej aplikacji
w konfiguracji `watch`; zapisy w edytorze często generują wiele zdarzeń naraz,
więc obserwator redukuje serię zdarzeń do pojedynczego restartu na okno.

## Klasyczny launcher — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Forkuje `entry.script` bezpośrednio w odłączonej grupie procesów (kompilując `.ts`
za pomocą esbuild z mechanizmem zapasowym `tsx`) i czeka na gotowość. Zarządza:

- przekierowywaniem stdio na potrzeby zbierania logów,
- przekazywaniem sygnałów (`SIGTERM` → proces potomny),
- wykrywaniem awarii poprzez obserwację kodu wyjścia oraz czyszczeniem posiadanych tymczasowych skompilowanych punktów wejścia po zakończeniu procesu potomnego (ignorowanych przez obserwator plików),
- timerem opóźnienia ponownego uruchamiania po awarii (backoff) dla pojedynczej aplikacji.

## Punkt wejścia module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

Generyczna klasa zgodna z `@Process`, której instancję środowisko uruchomieniowe
workerów PM tworzy dla każdego opartego na module wpisu topologii (po jednej na
każdy `IProcessEntry`). Orkiestrator spina je za pośrednictwem `ProcessSupervisor`
z PM zamiast forkować ten plik bezpośrednio. Każdy worker:

1. Odbiera swoje `bootstrapPath` + `processName` poprzez
   `init(bootstrapPath, processName)`.
2. Ładuje definicję bootstrapa, aby odnaleźć pasujący wpis
   `IProcessEntry`.
3. Importuje plik `module` tego procesu.
4. Odnajduje dostawcę oznaczonego dekoratorem `@Service` w metadanych
   modułu.
5. Tworzy instancję `Application` z Titan, przekazując moduł wpisu.
6. Uruchamia cykl życia (`onInit` → `onStart`; gdy zadeklarowano `activation: 'after-ready'`,
   `hooks.prepare(app, signal)` zwraca `PreparedOperation`, a właściciel weryfikuje
   wszystkie workery i sondy przed wywołaniem `claim` oraz ponownie przed `activate`,
   opróżniając przygotowaną pracę przed usunięciem dostawcy).
7. Udostępnia metody usługi przez Netron RPC i zgłasza gotowość.

Kluczowy niezmiennik: proces potomny importuje **pojedynczy plik modułu**
zadeklarowany w `IProcessEntry.module` — a nie cały bootstrap —
dzięki czemu aplikacja złożona z 10 procesów ładuje 10 rozłącznych podzbiorów kodu.

## Tożsamość Titan i ścieżki zainstalowanych aplikacji {#titan-identity-and-installed-application-paths}

Aplikacja i jej adapter rozruchowy muszą rozwiązywać tę samą fizyczną instalację Titan. Dwie kopie tej samej wersji eksportują różne klasy `Container`. Jeśli wstrzykiwanie zależności zgłasza niezgodność tożsamości, sprawdź obie ścieżki w diagnostyce uruchamiania i przywróć zamrożoną instalację aplikacji.

Zarówno sprzężone, jak i rezydujące demony rozwiązują adapter z bieżących zależności aplikacji. Świeży czytnik uruchamia się raz na generację aplikacji, więc pojedyncze procesy i workery puli współdzielą wybrany adapter. Uszkodzony adapter lub inna instalacja Titan uniemożliwiają uruchomienie. Gdy zainstalowany jest wyłącznie Titan, aplikacja może użyć adaptera właściciela, który rozwiązuje tę samą instalację Titan.

Tryb sprzężony akceptuje również zwykły skrypt rozruchowy bez zainstalowanego ani zadeklarowanego pakietu frameworka. W takim przypadku demon dostarcza własny adapter.

To zachowanie jest ogłaszane jako zdolność właściciela `applicationRuntimeResolution: 1`, raportowana w `execution.ownerCapabilities` przez `omnitron status --json` oraz współdzielone API statusu demona. Starsi właściciele mogą zachowywać rozwiązania pakietów Node pomiędzy restartami aplikacji. Zastąpienie `node_modules` pod tą samą bezwzględną ścieżką rozruchową może wtedy uruchomić poprzedni adapter z nową aplikacją. Aktualizacja samego backendu nie aktualizuje mechanizmu rozwiązywania pakietów właściciela. Przywróć poprzednie spójne SDK aplikacji lub przygotuj kwalifikowane przejście właściciela z wstrzymaniem aplikacji i wycofaniem zmian.

W przypadku aktualizacji SDK w środowisku programistycznym wstrzymaj tylko powiązane obserwatory źródeł i aplikacje, przeprowadź standardową zamrożoną instalację zależności, a następnie zrestartuj te aplikacje przez Omnitron, aby przebudować ich punkty wejścia. Zachowaj ustawienia obserwatorów innych projektów. Zweryfikuj gotowość przed przywróceniem pierwotnych ustawień. Kwalifikacja musi przetestować aktualizację i wycofanie zmian pod jednym rezydującym właścicielem; pomyślny import ze świeżej powłoki nie obejmuje jego buforowanej historii rozwiązywania zależności.

W przypadku zainstalowanej aplikacji przechowuj każdą rewizję kodu wraz z jej zależnościami w osobnym fizycznym katalogu. Zachowaj ścieżki rejestracji i stanu projektu. Zweryfikuj nowe uruchomienie przez istniejącego właściciela, powtórz zwykły start aplikacji i przetestuj powrót do poprzedniej instalacji. Sprawdź polecenia zadań osobno, gdy zaplanowane zadanie uruchamia własny interpreter. Zwykły lokalny stos programistyczny działa bezpośrednio z drzewa roboczego.

## Proces sprzątający — `process-janitor.ts` {#process-janitor--process-janitorts}

Cykl działający w tle, który usuwa:

- **Osierocone procesy (orphans)** — procesy potomne, których `AppHandle` już nie
  istnieje (np. demon został zabity w trakcie tworzenia procesu).
- **Procesy zombie** — zakończone procesy potomne, których kod wyjścia nie został
  jeszcze odebrany.

Działa okresowo; nigdy nie jest na tyle agresywny, by zabić prawidłowo działające
procesy potomne. Istnienie procesu sprzątającego gwarantuje, że restart demona
nie pozostawia wycieku osieroconych identyfikatorów PID procesów potomnych.

## Usługa budowania — `build-service.ts` {#build-service--build-servicets}

Wstępnie buduje pakiety dla każdego punktu wejścia procesu (za pomocą esbuild) do
katalogu `.omnitron-build/` aplikacji, dzięki czemu demon importuje pojedynczy
skompilowany plik `bootstrap.js` zamiast ponownej kompilacji kodu źródłowego przy każdym uruchomieniu.
Jest to ścieżka budowania w czasie wykonania; napędza ona również obserwator
grafu importów esbuild używany do przeładowywania na gorąco w trybie bootstrap.

> Wdrożeniowy **pakiet tarball** dla `omnitron deploy build <app>` korzysta
> z osobnej ścieżki: przechodzi przez `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), który uruchamia `pnpm build`
> aplikacji, rozwiązuje zależności workspace i zapisuje plik
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`.
> CLI raportuje ścieżkę artefaktu, wersję, rozmiar oraz sumę kontrolną.

## Semantyka przeładowania {#reload-semantics}

Polecenie `omnitron reload <app>` uruchamia przeładowanie kroczące tam, gdzie jest ono obsługiwane:

- W **trybie module-worker**: `ProcessSupervisor.restartChild()` restartuje kolejno każdy
  zadeklarowany proces potomny, **zatrzymując się przy pierwszym błędzie procesu potomnego,
  zmianie tożsamości lub 30-sekundowym przekroczeniu czasu oczekiwania na stan zdrowia**, zamiast przechodzić do kolejnych
  procesów potomnych. Pule wieloinstancyjne (`instances > 1`)
  opróżniają workery w trakcie przygotowywania zastępników; procesy jednoinstancyjne zatrzymują się
  i uruchamiają ponownie z krótką przerwą.
- W **trybie classic** (lub dowolnej aplikacji bez nadzorcy): przechodzi bezpośrednio do
  `restartApp(name)` (zatrzymanie, a następnie uruchomienie — bez równoległego rozwidlenia).

(Pominięcie `<app>` w `omnitron reload` wywołuje `restartAll()`.)

## Sterowanie obserwowaniem (API operatora) {#watch-control-operator-api}

Usługa `OmnitronDaemon` udostępnia:

| Metoda                                    | Efekt                                                 |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Rozpoczyna obserwowanie wymienionych aplikacji (wszystkich, jeśli pominięto) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Zatrzymuje wszystkie obserwatory plików               |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }`, gdzie każdy wpis zawiera `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Inspekcja, wstrzymywanie lub wznawianie obserwowania źródeł dla poszczególnych aplikacji wraz z potwierdzeniami |

CLI udostępnia te mechanizmy pośrednio przez flagę `--no-watch`
w poleceniu `omnitron up` — w czasie działania można je przełączać bez restartu.

## Obserwowalność poszczególnych aplikacji {#per-app-observability}

Każda uruchomiona aplikacja raportuje:

- **Logi stdio** → pobierane przez usługę zbierania logów demona.
- **Metryki procesów** są próbkowane przez demona. Próbki workerów trafiają do kontrolera przez uwierzytelnioną skrzynkę nadawczą replikacji.
- **Sondy stanu zdrowia** → odpytywane przez harmonogram sprawdzania stanu zdrowia demona.
- **Gotowość / zamknięcie** → uzgadnianie IPC na kanale fork.

Orkiestrator oprzyrządowuje każdy proces potomny (fork), dzięki czemu sygnały te są
przesyłane automatycznie — aplikacje nie muszą ręcznie konfigurować niczego poza
załadowaniem modułów `titan-health` / `titan-metrics`.

## Odzyskiwanie po awarii {#failure-recovery}

| Objaw                                                         | Reakcja orkiestratora                                                                 |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Proces potomny kończy działanie z kodem różnym od zera        | Zastosuj politykę restartów; opóźnienie wykładnicze (backoff); zapisz `restarts++`    |
| Przekroczenie limitu czasu uzgadniania gotowości procesu potomnego | Traktuj jako błąd uruchomienia; opóźnienie (backoff); ponawiaj do limitu `maxRestarts` |
| Niezgodność tożsamości kontenera                              | Zgłoś błąd; oznacz aplikację jako `crashed`; brak automatycznych ponowień             |
| Błąd kompilacji TS                                            | Zgłoś błąd; w trybie programistycznym obserwator ponowi próbę przy kolejnym zapisie   |
| Nie znaleziono modułu rozruchowego                            | Oznacz jako `crashed`; zgłoś błąd z loadera                                           |
| Proces sprzątający znajduje proces osierocony                 | Wyślij `SIGKILL` do osieroconego procesu; zapisz w logach                             |

## Antywzorce {#anti-patterns}

- **Pojedynczy ogromny punkt rozruchowy z wieloma `@Module` w trybie classic.**
  Ładuje wszystko w jednym procesie. Preferuj tryb module-worker z
  jednym procesem na obszar odpowiedzialności.
- **Ręczne modyfikowanie bazy stanu demona w celu usunięcia aplikacji, która uległa awarii.** Użyj
  `omnitron stop project/stack/app`, aby obsłużyć dotkniętą aplikację.
- **Obserwator plików na produkcji.** Marnuje zasoby CPU i stwarza ryzyko
  przypadkowego przeładowania na gorąco środowiska produkcyjnego przy wgraniu konfiguracji. Ekosystemy
  produkcyjne powinny ustawiać `watch: false` na wpisie stosu lub aplikacji
  (albo uruchamiać demona z `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Cykliczne deklaracje topologii.** Mechanizm rozwiązywania zależności
  wykrywa cykle i odmawia uruchomienia. Przeprowadź refaktoryzację, aby przerwać
  cykl (często wystarczy wprowadzić wspólny moduł interfejsów importowany przez
  obie strony).
- **Mieszanie trybów classic i worker w jednej aplikacji.** Wybierz jeden z nich.
  Orkiestrator może uruchamiać oba tryby równolegle, ale wyłącznie pomiędzy różnymi
  aplikacjami — w ramach jednej aplikacji tryb jest globalny.

## Potwierdzenia zatrzymania {#stop-acknowledgements}

Aplikacja jest oznaczana jako `stopped` dopiero po potwierdzeniu zakończenia działania przez jej nadzorcę, grupę procesów trybu classic
oraz pule topologii. Pule, w których wystąpił błąd, zachowują swoje uchwyty do celów
odzyskiwania. Klasyczny moduł uruchamiający korzysta z funkcji pomocniczej Titan do kończenia procesów; wysłany
sygnał lub wygaśnięcie czasu oczekiwania nie mogą zostać uznane za pomyślne zatrzymanie.

Zamykanie infrastruktury raportuje kontenery, których nie udało się zatrzymać, i zachowuje własność stosu oraz
rezerwacje portów aż do pomyślnego usunięcia. Adapter Docker narzędzia Xec rozwiązuje nazwę
do niezmiennego identyfikatora kontenera i weryfikuje jego brak po usunięciu. Zastąpiona nazwa,
niedostępny demon lub odrzucone żądanie stanowią jawny błąd.

Adapter Docker narzędzia Xec zachowuje żądany okres karencji przy zatrzymywaniu i uwzględnia
czas na potwierdzenie transportowe. Jeśli termin wygaśnie, wynik jest
nieznany. Sprawdź kontener po jego pierwotnym identyfikatorze przed ponowieniem próby lub
eskalacją.

Wycofanie usługi RPC stanowi część potwierdzenia. Nieudane wycofanie zachowuje
swój router do ponownej próby, podczas gdy kończenie procesów nadal trwa. Zniszczone pule odrzucają
spóźnione uruchomienia w tle; zniszczenie jest nieodwracalne.

Właściciel zapisuje barierę SQLite o trwałości FULL dla każdego projektu/stosu. Wiąże ona zatrzymanie
z dokładnymi generacjami uchwytów oraz tożsamością operacji. Automatyczne wznawianie nie może
wyczyścić celowego zatrzymania. Zobacz [potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops),
aby poznać potwierdzenia kontrolera/węzła, wymagania wstępne wdrożenia oraz pozostałe limity alokacji.

## Zobacz także {#see-also}

- [Demon](./daemon.md) — co wywołuje orkiestratora
- [Architektura](./architecture.md) — miejsce orkiestratora w systemie
- [titan-pm](../titan/modules/pm.mdx) — menedżer procesów, na którym
  opiera się orkiestrator
- [Dokumentacja usług](./services-reference.md) — `OmnitronDaemon.exec`
  kieruje wywołania przez router usług
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
