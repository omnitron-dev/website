---
sidebar_position: 5
id: "pl/omnitron/orchestrator"
slug: "/pl/docs/omnitron/orchestrator"
title: "Orkiestrator"
description: "Potok uruchamiania dla każdej aplikacji — bootstrap, fork, obserwacja zmian i przekazanie sterowania."
locale: "pl"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "e9d493c3a569ace8"
---

# Orkiestrator {#orchestrator}

Orkiestrator to działający w ramach demona potok uruchamiania dla każdej aplikacji. Demon decyduje **kiedy** uruchomić aplikację; orkiestrator odpowiada za to, **jak** to zrobić — odnajduje bootstrap, kompiluje TypeScript w razie potrzeby, rozwiązuje zależności, tworzy odpowiednie procesy potomne, spina wstrzykiwanie zależności (DI), podłącza obserwator plików w trybie dev, nadzoruje awarie i przeprowadza czyste zamknięcie.

Zweryfikowano względem `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — usługa najwyższego poziomu
- `app-handle.ts` — stan nadzorcy dla pojedynczej aplikacji
- `bootstrap-loader.ts` — odnajduje i ładuje bootstrap.{js,ts}
- `bootstrap-process.ts` — punkt wejścia bootstrapu dla aplikacji (tryb klasyczny)
- `module-worker-process.ts` — punkt wejścia dla pojedynczego procesu (tryb worker)
- `classic-launcher.ts` — uruchamia proces potomny bootstrapu w trybie klasycznym
- `ts-compiler.ts` — kompilacja TypeScript JIT
- `file-watcher.ts` — przeładowanie na gorąco w trybie dev
- `dependency-resolver.ts` — kolejność uruchamiania na podstawie topologii
- `service-router.ts` — trasowanie RPC do aplikacji
- `process-janitor.ts` — sprzątanie procesów osieroconych + zombie
- `build-service.ts` — paczka produkcyjna / archiwum tarball
:::

## Dwa tryby uruchamiania {#two-launch-modes}

Orkiestrator obsługuje dwa odmienne modele uruchamiania aplikacji. Tryb jest wybierany ściśle na podstawie deklaracji `IEcosystemAppEntry`: wpisy ustawiające `bootstrap` działają w **trybie bootstrap (module-worker)**, natomiast wpisy ustawiające `script` działają w **trybie klasycznym**.

### Tryb klasyczny {#classic-mode}

Pojedynczy proces potomny wykonuje bezpośrednio plik `script` wpisu w odłączonej grupie procesów. Ten punkt wejścia odpowiada za utworzenie każdej instancji `Application`, każdego modułu `@Module` oraz za wszelkie wewnętrzne zarządzanie podprocesami.

| Cecha | Zachowanie |
| ------------------------------ | -------------------------------------------------- |
| Procesy potomne (forki) | 1 na aplikację |
| Pamięć | Wszystkie moduły Titan w jednym procesie |
| Czas startu | Wyższy — ładuje wszystko |
| Zastosowanie | Starsze aplikacje, usługi o architekturze monolitycznej |
| Semantyka awarii | Obejmuje całą aplikację; cały proces umiera, demon uruchamia go ponownie |

### Tryb module-worker (domyślny dla nowych aplikacji) {#module-worker-mode-default-for-new-apps}

Jeden proces potomny na każdy wpis `IProcessEntry` zadeklarowany w `defineSystem({processes: [...]})`. Każdy proces potomny importuje **wyłącznie** plik modułu przypisany do tego procesu i wywołuje bezpośrednio `Application.create(module)`.

| Cecha | Zachowanie |
| ------------------------------ | --------------------------------------------------------------- |
| Procesy potomne (forki) | N — po jednym na każdy `IProcessEntry` (× `instances`) |
| Pamięć | Minimum dla danego procesu — wyłącznie to, czego używa jego moduł |
| Czas startu | Niższy na pojedynczy proces; łączny może być zbliżony, lecz łatwy do zrównoleglenia |
| Zastosowanie | Nowoczesne aplikacje wieloprocesowe, pule workerów, wymagania izolacji |
| Semantyka awarii | Na poziomie pojedynczego procesu; demon restartuje wyłącznie proces, który uległ awarii |

Ustaw `bootstrap` w `IEcosystemAppEntry` dla trybu module-worker (`defineSystem` z `processes: [...]`) lub `script` dla klasycznego trybu jednoprocesowego.

## Uchwyt aplikacji {#app-handle}

`AppHandle` to rekord nadzorcy dla pojedynczej aplikacji utrzymywany wewnątrz orkiestratora. Przechowuje on:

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

Jeden `AppHandle` przypada na jedną aplikację. Uchwyt przetrwa restarty; referencja `childProcess` / `supervisor` jest podmieniana przy każdym ponownym uruchomieniu.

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

Uzgadnianie gotowości jest obowiązkowe — demon nie uznaje aplikacji za „uruchomioną”, dopóki co najmniej jeden proces potomny nie zgłosi gotowości.

## Mechanizm ładowania bootstrapu — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Ładuje jawną ścieżkę `bootstrapPath` zadeklarowaną w `IEcosystemAppEntry.bootstrap`. W środowisku produkcyjnym, gdy `bootstrapPath` wskazuje na `/src/<rel>.ts` i istnieje odpowiadający wynik kompilacji `/dist/<rel>.js`, `bootstrap-loader.ts` automatycznie mapuje go na ten skompilowany plik (`toCompiledPath()`); nie wykrywa natomiast automatycznie niezadeklarowanych plików `<cwd>/dist/bootstrap.js` ani `<cwd>/src/bootstrap.ts`.

Gdy rozwiązany plik jest plikiem TypeScript, trafia do wbudowanego kompilatora TS. Gdy jest to już skompilowany kod JS, zostaje bezpośrednio zaimportowany przez `import`.

## Kompilator TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Czytnik deklaracji kompiluje definicje bootstrapu w języku TypeScript za pomocą esbuild, aby zwykły Node mógł odczytać aktualną topologię przed uruchomieniem workerów. Odczyty deklaracji, budowanie workerów oraz przebudowy w trybie obserwacji współdzielą `runtime-package-resolution.ts`:

- Zależności TypeScript z przestrzeni roboczej są kompilowane wraz z ich importami względnymi, dekoratorami oraz właściwościami parametrów konstruktora. Eksporty pakietów wyłącznie w standardzie ESM działają poprawnie.
- Skompilowane pakiety SDK oraz rejestru pozostają zewnętrzne, zachowując tożsamość zainstalowanych modułów i mechanizmu DI. Każdy import zachowuje zależność wybraną z jego pierwotnego pakietu, w tym prywatną wersję zależności danej biblioteki.
- Ścieżki zewnętrzne są określane względem **fizycznego katalogu wyjściowego**. Zarejestrowany projekt może być dowiązaniem symbolicznym do katalogu; Node rozwiązuje takie dowiązanie symboliczne podczas importowania wyniku kompilacji. Użycie jego leksykalnej głębokości spowodowałoby wygenerowanie nieprawidłowej ścieżki zależności. Ścieżki ESM zachowują również spacje, znaki `#` i `%` poprzez kodowanie URL.

Kwalifikuj środowisko programistyczne z użyciem zarejestrowanej lokalizacji (wraz z ewentualnymi dowiązaniami symbolicznymi), a nie wyłącznie na podstawie fizycznej kopii roboczej. Zweryfikuj pierwsze uruchomienie, edycję współdzielonej biblioteki wyzwalającą przebudowę w trybie obserwacji oraz świeży restart ręczny po wyłączeniu obserwacji. Sprawdza to tę samą politykę kompilacji, z której korzysta rezydujący właściciel.

> Ten moduł ma status `@deprecated` — został zastąpiony przez `BuildService`, który wstępnie buduje paczki dla każdego punktu wejścia. Jest zachowany na potrzeby mechanizmu zapasowego bootstrap-loader oraz zgodności z classic-launcher.

| Zachowanie | Kiedy |
| ---------------------------------- | --------------------------------------------- |
| Świeża kompilacja | Zimny start; brak trafienia w pamięci podręcznej (według mtime źródła) |
| Ponowne użycie wyniku z pamięci podręcznej | Wartość `mtime` źródła nie zmieniła się od ostatniej kompilacji |
| Błędy kompilacji | Zgłaszane wyjątkiem — przekazywane do wywołującego |
| Mapy źródeł | Nie są emitowane (`sourcemap: false`) |
| Lokalizacja wyniku | Obok pliku źródłowego jako `<name>.omnitron-compiled.mjs` (ignorowane przez git), usuwane po zaimportowaniu w ścieżce demona — brak globalnego katalogu pamięci podręcznej |

## Resolver zależności — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Odczytuje graf topologii wynikający z deklaracji `topology` każdego procesu (`expose` / `access`). Wylicza kolejność uruchamiania tak, aby **dostawcy** uruchamiali się przed **konsumentami**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Proces deklarujący `topology: { access: ['SomeService'] }` czeka, aż proces deklarujący `topology: { expose: true }` dla `SomeService` zgłosi gotowość. Cykle są wykrywane i zgłaszane jako błędy konfiguracji podczas startu.

## Router usług — `service-router.ts` {#service-router--service-routerts}

Trasuje wywołania RPC pomiędzy orkiestratorem a poszczególnymi procesami aplikacji. Gdy od demona nadejdzie wywołanie `exec({name, service, method, args})`, router:

1. Wyszukuje `AppHandle` po nazwie aplikacji.
2. Odnajduje w ramach aplikacji proces udostępniający żądaną usługę (za pomocą wykrytej mapy usług).
3. Przekazuje wywołanie dalej przez transport Netron tego procesu.
4. Zwraca wynik.

W trybie puli (`instances > 1`) router kieruje wywołania przez metodę `execute()` puli PM, która równoważy obciążenie pomiędzy instancjami z użyciem polityki power-of-two-choices (P2C).

## Obserwator plików — `file-watcher.ts` {#file-watcher--file-watcherts}

W trybie dev (lub gdy dla aplikacji włączona jest opcja `watch`) orkiestrator uruchamia dla każdej aplikacji obiekt `FileWatcher` oparty na natywnym `fs.watch({ recursive: true })` z Node (a nie na chokidar). Po zmianie pliku:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heurystyki:

- **Aplikacje w trybie bootstrap całkowicie pomijają `fs.watch`.** Ich graf importów jest precyzyjnie obserwowany przez `BuildService` (`context.watch` z esbuild), który dokładnie wie, które pliki wchodzą w skład paczki — jednoczesne uruchamianie `fs.watch` na tym samym drzewie katalogów powodowało zduplikowane, rozłożone w czasie wyzwalacze restartu (główna przyczyna lawin restartów w trybie dev).
- **Aplikacje klasyczne / inne niż bootstrap** otrzymują obserwator `fs.watch`, który po zmianie stosuje debounce, a następnie wywołuje `restartApp`.
- Brakujący katalog do obserwacji jest logowany na poziomie **error** (w przeciwnym razie przeładowanie na gorąco przestaje działać po cichu), a nie warn.

Domyślny czas debounce wynosi **300 ms** i można go nadpisać dla danej aplikacji w konfiguracji `watch`; zapisy z edytora często generują wiele zdarzeń naraz, więc obserwator scala całą serię w pojedynczy restart na okno czasowe.

## Klasyczny mechanizm uruchamiania — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Uruchamia `entry.script` bezpośrednio w odłączonej grupie procesów (kompilując pliki `.ts` za pomocą esbuild z rezerwowym użyciem `tsx`) i oczekuje na gotowość. Zarządza:

- przekierowaniem strumieni stdio na potrzeby zbierania logów,
- przekazywaniem sygnałów (`SIGTERM` → proces potomny),
- wykrywaniem awarii poprzez obserwację kodu wyjścia,
- licznikiem backoff ponownego uruchamiania po awarii dla danej aplikacji.

## Punkt wejścia module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

Ogólna klasa kompatybilna z `@Process`, której instancję tworzy środowisko uruchomieniowe workerów PM dla każdego wpisu topologii opartego na module (po jednym na `IProcessEntry`). Orkiestrator łączy je za pośrednictwem `ProcessSupervisor` z PM, zamiast bezpośrednio uruchamiać ten plik przez fork. Każdy worker:

1. Otrzymuje swoje `bootstrapPath` + `processName` poprzez `init(bootstrapPath, processName)`.
2. Ładuje definicję bootstrapu, aby odnaleźć pasujący `IProcessEntry`.
3. Importuje plik `module` danego procesu.
4. Odnajduje w metadanych modułu dostawcę opatrzonego dekoratorem `@Service`.
5. Tworzy obiekt `Application` z Titan, przekazując moduł z tego wpisu.
6. Uruchamia cykl życia (`onInit` → `onStart`).
7. Udostępnia metody usługi poprzez Netron RPC i zgłasza gotowość.

Kluczowy niezmiennik: proces potomny importuje **pojedynczy plik modułu** zadeklarowany w `IProcessEntry.module` — a nie cały bootstrap — dzięki czemu aplikacja z 10 procesami ładuje 10 rozłącznych podzbiorów kodu.

## Tożsamość Titan i ścieżki zainstalowanych aplikacji {#titan-identity-and-installed-application-paths}

Aplikacja i jej adapter rozruchowy muszą wskazywać na tę samą fizyczną instalację Titan. Dwie kopie tej samej wersji eksportują różne klasy `Container`. Jeśli wstrzykiwanie zależności zgłosi niezgodność tożsamości, sprawdź obie ścieżki w diagnostyce uruchamiania i przywróć zamrożoną instalację aplikacji.

Zarówno demony sprzężone, jak i rezydujące rozwiązują adapter na podstawie bieżących zależności aplikacji. Świeży czytnik uruchamia się raz na generację aplikacji, dzięki czemu pojedyncze procesy i workerzy w puli współdzielą wybrany adapter. Uszkodzony adapter lub inna instalacja Titan uniemożliwiają uruchomienie. Gdy zainstalowany jest wyłącznie Titan, aplikacja może użyć adaptera właściciela, który rozwiązuje tę samą instalację Titan.

Tryb sprzężony akceptuje również zwykły skrypt rozruchowy bez zainstalowanego ani zadeklarowanego żadnego pakietu frameworka. W takim przypadku demon dostarcza własny adapter.

To zachowanie jest ogłaszane jako możliwość właściciela `applicationRuntimeResolution: 1`, raportowana w `execution.ownerCapabilities` przez `omnitron status --json` oraz współdzielone API statusu demona. Starsi właściciele mogą zachowywać rozwiązania pakietów Node pomiędzy restartami aplikacji. Zastąpienie `node_modules` pod tą samą bezwzględną ścieżką rozruchową może wtedy uruchomić poprzedni adapter z nową aplikacją. Aktualizacja samego backendu nie aktualizuje mechanizmu rozwiązywania właściciela. Przywróć poprzednie spójne SDK aplikacji lub przygotuj kwalifikowane przejście właściciela wraz z wstrzymaniem aplikacji i wycofaniem zmian.

W przypadku aktualizacji SDK w środowisku roboczym wstrzymaj wyłącznie obserwatory kodu źródłowego i aplikacje objęte zmianą, wykonaj standardową zamrożoną instalację zależności, a następnie zrestartuj te aplikacje przez Omnitron, aby przebudować ich punkty wejścia. Zachowaj ustawienia obserwatorów innych projektów. Zweryfikuj gotowość przed przywróceniem pierwotnego wyboru. Kwalifikacja musi przetestować aktualizację i wycofanie zmian pod jednym rezydującym właścicielem; udany import ze świeżej powłoki nie obejmuje jego buforowanej historii rozwiązywania zależności.

W przypadku zainstalowanej aplikacji przechowuj każdą rewizję kodu wraz z jej zależnościami w osobnym fizycznym katalogu. Zachowaj lokalizacje rejestracji i stanu projektu. Zweryfikuj nowe uruchomienie przez istniejącego właściciela, powtórz standardowy start aplikacji oraz przetestuj powrót do poprzedniej instalacji. Sprawdź osobno polecenia zadań, gdy zaplanowane zadanie uruchamia własny interpreter. Standardowy lokalny stos programistyczny działa bezpośrednio na swoim drzewie roboczym.

## Zarządca porządkowy procesów — `process-janitor.ts` {#process-janitor--process-janitorts}

Cykl sprzątający w tle, który usuwa:

- **Osierocone procesy** — procesy potomne, których `AppHandle` już nie
  istnieje (np. demon został zabity w trakcie uruchamiania procesu).
- **Procesy zombie** — zakończone procesy potomne, których kod wyjścia nie został
  jeszcze odebrany.

Działa okresowo; nigdy nie jest na tyle agresywny, by zakończyć prawidłowo działające
procesy potomne. Obecność tego mechanizmu oznacza, że restart demona nie
pozostawia wycieku osieroconych identyfikatorów PID.

## Usługa budowania — `build-service.ts` {#build-service--build-servicets}

Wstępnie pakuje każdy punkt wejścia procesu (za pomocą esbuild) do katalogu
`.omnitron-build/` aplikacji, dzięki czemu demon importuje pojedynczy
skompilowany plik `bootstrap.js` zamiast rekompilować kod źródłowy przy każdym uruchomieniu.
Jest to ścieżka pakowania czasu wykonania; napędza ona również obserwator grafu importów
esbuild używany do przeładowywania na gorąco w trybie bootstrap.

> Wdrożeniowe **archiwum tar** dla `omnitron deploy build <app>` stanowi
> osobną ścieżkę: przechodzi przez `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), który uruchamia w aplikacji
> `pnpm build`, rozwiązuje zależności przestrzeni roboczej i zapisuje
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`.
> CLI raportuje ścieżkę artefaktu, wersję, rozmiar oraz sumę kontrolną.

## Semantyka przeładowania {#reload-semantics}

`omnitron reload <app>` uruchamia przeładowanie kroczące tam, gdzie jest ono obsługiwane:

- W **trybie module-worker**: `ProcessSupervisor.restartChild()` restartuje sekwencyjnie
  każdy zadeklarowany proces potomny. Pule wieloinstancyjne (`instances > 1`)
  opróżniają workerów podczas przygotowywania zastępników; procesy jednoinstancyjne zatrzymują się
  i uruchamiają ponownie z krótką przerwą.
- W **trybie klasycznym** (lub dla dowolnej aplikacji bez nadzorcy): przechodzi bezpośrednio do
  `restartApp(name)` (zatrzymanie, a następnie uruchomienie — bez równoległego forka).

(Pominięcie `<app>` w `omnitron reload` wywołuje `restartAll()`.)

## Sterowanie obserwowaniem zmian (API operatora) {#watch-control-operator-api}

Usługa `OmnitronDaemon` udostępnia:

| Metoda                                    | Efekt                                                 |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Rozpoczyna obserwowanie wymienionych aplikacji (wszystkich, jeśli pominięto) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Zatrzymuje wszystkie obserwatory plików               |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }`, gdzie każdy wpis zawiera `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Sprawdza, wstrzymuje lub wznawia obserwowanie kodu źródłowego dla poszczególnych aplikacji wraz z potwierdzeniami |

CLI udostępnia je pośrednio poprzez flagę `--no-watch`
w `omnitron up` — w czasie działania możesz je przełączać bez restartu.

## Obserwowalność na poziomie aplikacji {#per-app-observability}

Każda uruchomiona aplikacja raportuje:

- **Logi stdio** → zbierane przez usługę kolektora logów demona.
- **Metryki procesów** są próbkowane przez demona. Próbki workerów trafiają do kontrolera przez uwierzytelnioną kolejkę wychodzącą replikacji.
- **Sondy zdrowia** → pobierane przez harmonogram kontroli stanu demona.
- **Gotowość / zamknięcie** → uzgadnianie IPC na kanale forka.

Orkiestrator instrumentuje każdy fork, więc sygnały te działają
automatycznie — aplikacje nie muszą jawnie podpinać niczego poza
załadowaniem modułów `titan-health` / `titan-metrics`.

## Odzyskiwanie po awarii {#failure-recovery}

| Objaw                              | Reakcja orkiestratora                                          |
| ---------------------------------- | -------------------------------------------------------------- |
| Proces potomny kończy się kodem niezerowym | Zastosuj politykę restartów; opóźnienie wykładnicze (backoff); utrwal `restarts++` |
| Przekroczenie limitu czasu procesu potomnego przy uzgadnianiu gotowości | Potraktuj jako błąd uruchomienia; backoff; ponawiaj do `maxRestarts` |
| Niezgodność tożsamości kontenera (`Container`) | Zgłoś błąd; oznacz aplikację jako `crashed`; brak automatycznego ponawiania |
| Błąd kompilacji TS                 | Zgłoś błąd; w trybie dev obserwator ponowi próbę przy kolejnym zapisie |
| Nie znaleziono modułu bootstrap    | Oznacz jako `crashed`; zgłoś błąd z loadera                    |
| Zarządca porządkowy znajduje osierocony proces | Wyślij `SIGKILL` do osieroconego procesu; zaloguj              |

## Antywzorce {#anti-patterns}

- **Pojedynczy ogromny plik bootstrap z wieloma `@Module` w trybie klasycznym.**
  Ładuje wszystko w jednym procesie. Preferuj tryb module-worker z
  jednym procesem na dany obszar odpowiedzialności.
- **Ręczne modyfikowanie bazy stanu demona w celu usunięcia aplikacji w stanie awarii.** Użyj
  `omnitron stop project/stack/app`, aby obsłużyć wskazaną aplikację.
- **Obserwator plików na produkcji.** Marnuje zasoby CPU i stwarza ryzyko
  przypadkowego przeładowania na gorąco środowiska produkcyjnego po wypchnięciu konfiguracji. Ekosystemy
  produkcyjne powinny ustawić `watch: false` we wpisie stosu lub aplikacji
  (albo uruchamiać demona z `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Cykliczne deklaracje topologii.** Mechanizm rozwiązywania zależności
  wykrywa cykle i odmawia uruchomienia. Przeprowadź refaktoryzację, aby przerwać
  cykl (często: wprowadź współdzielony moduł interfejsów, który importują obie
  strony).
- **Mieszanie trybu klasycznego i trybu workera w jednej aplikacji.** Wybierz jeden z nich.
  Orkiestrator może uruchamiać oba tryby równolegle, ale wyłącznie pomiędzy różnymi
  aplikacjami — w obrębie jednej aplikacji tryb jest globalny.

## Potwierdzenia zatrzymania {#stop-acknowledgements}

Aplikacja jest oznaczana jako `stopped` dopiero wtedy, gdy jej nadzorca, klasyczna grupa procesów
oraz pule topologii potwierdzą zakończenie działania. Pule, w których wystąpił błąd, zachowują swoje uchwyty do celów
odzyskiwania. Klasyczny program uruchamiający korzysta z pomocnika kończenia procesów Titan; samo wysłanie
sygnału lub upływ czasu oczekiwania nie mogą zostać uznane za pomyślne zatrzymanie.

Demontaż infrastruktury raportuje kontenery z błędem oraz zachowuje własność stosu i
rezerwacje portów do czasu pomyślnego usunięcia. Adapter Xec Docker rozwiązuje nazwę
do niezmiennego identyfikatora kontenera i weryfikuje jego brak po usunięciu. Podmieniona nazwa,
niedostępny demon lub odrzucone żądanie stanowią jawny błąd.

Adapter Xec Docker zachowuje żądany okres karencji zatrzymania i uwzględnia
czas na potwierdzenie transportowe. Jeśli termin upłynie, wynik
jest nieznany. Sprawdź kontener po jego oryginalnym identyfikatorze przed ponowieniem próby lub
eskalacją.

Wycofanie usługi RPC jest częścią potwierdzenia. Nieudane wycofanie zachowuje
swój router do ponowienia próby, podczas gdy kończenie procesów nadal trwa. Zniszczone pule odrzucają
spóźnione uruchomienia w tle; zniszczenie jest nieodwracalne.

Właściciel zapisuje barierę SQLite o trwałości FULL dla każdego projektu/stosu. Wiąże ona zatrzymanie
z dokładnymi generacjami uchwytów oraz tożsamością operacji. Automatyczne wznowienie nie może
wyczyścić celowego zatrzymania. Zobacz [potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops),
aby poznać potwierdzenia kontrolera/węzła, wymagania wstępne wdrożenia oraz pozostałe limity alokacji.

## Zobacz także {#see-also}

- [Demon](./daemon.md) — co wywołuje orkiestrator
- [Architektura](./architecture.md) — gdzie wpasowuje się orkiestrator
- [titan-pm](../titan/modules/pm.mdx) — menedżer procesów, na którym
  opiera się orkiestrator
- [Dokumentacja referencyjna usług](./services-reference.md) — `OmnitronDaemon.exec`
  kieruje wywołania przez router usług
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
