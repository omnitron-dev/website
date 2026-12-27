---
sidebar_position: 5
id: "pl/omnitron/orchestrator"
slug: "/pl/docs/omnitron/orchestrator"
title: "Orkiestrator"
description: "Potok uruchamiania poszczególnych aplikacji — rozruch, tworzenie procesów potomnych, obserwacja zmian i przekazanie obsługi."
locale: "pl"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "663ff1f555d764bb"
---

# Orkiestrator {#orchestrator}

Orkiestrator to należący do demona potok uruchamiania poszczególnych aplikacji.
Demon decyduje, **kiedy** uruchomić aplikację; orkiestrator odpowiada za to, **jak** to zrobić — odnajduje moduł rozruchowy, w razie potrzeby kompiluje TypeScript, rozwiązuje zależności, uruchamia odpowiednie procesy potomne, konfiguruje DI, podłącza obserwator plików w trybie programistycznym, nadzoruje awarie i przeprowadza czyste zatrzymanie.

Zweryfikowano na podstawie `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — usługa najwyższego poziomu
- `app-handle.ts` — stan nadzorcy dla pojedynczej aplikacji
- `bootstrap-loader.ts` — odnajduje i ładuje bootstrap.{js,ts}
- `bootstrap-process.ts` — punkt wejścia rozruchu dla pojedynczej aplikacji (tryb klasyczny)
- `module-worker-process.ts` — punkt wejścia dla pojedynczego procesu (tryb workerów modułowych)
- `classic-launcher.ts` — uruchamia rozruch w trybie klasycznym
- `ts-compiler.ts` — kompilacja TypeScript w locie (JIT)
- `file-watcher.ts` — przeładowanie na gorąco w trybie programistycznym
- `dependency-resolver.ts` — kolejność uruchamiania na podstawie topologii
- `service-router.ts` — trasowanie wywołań RPC do aplikacji
- `process-janitor.ts` — sprzątanie procesów osieroconych i zombie
- `build-service.ts` — paczka produkcyjna / archiwum tar
:::

## Dwa tryby uruchamiania {#two-launch-modes}

Orkiestrator obsługuje dwa odmienne modele uruchamiania aplikacji.
Tryb jest określany na podstawie struktury `defineSystem(...)` aplikacji oraz eksportów pliku `bootstrap.{js,ts}`.

### Tryb klasyczny {#classic-mode}

Pojedynczy proces potomny wykonuje plik `bootstrap.{js,ts}` aplikacji od początku do końca. Moduł rozruchowy odpowiada za utworzenie każdej instancji `Application`, każdego `@Module` oraz za wszelkie wewnętrzne zarządzanie podprocesami.

| Cecha                          | Zachowanie                                                                               |
| ------------------------------ | ---------------------------------------------------------------------------------------- |
| Procesy potomne (forki)        | 1 na aplikację                                                                           |
| Pamięć                         | Wszystkie moduły Titan w jednym procesie                                                 |
| Czas rozruchu                  | Dłuższy — ładuje wszystko naraz                                                          |
| Zastosowanie                   | Starsze aplikacje, usługi o strukturze monolitycznej                                     |
| Obsługa awarii                 | Dla całej aplikacji; gdy cały rozruch ulegnie awarii, demon uruchamia go ponownie        |

### Tryb workerów modułowych (domyślny dla nowych aplikacji) {#module-worker-mode-default-for-new-apps}

Jeden proces potomny na każdy wpis `IProcessEntry` zadeklarowany w `defineSystem({processes: [...]})`. Każdy proces potomny importuje **wyłącznie** plik modułu danego procesu i bezpośrednio wywołuje `Application.create(module)`.

| Cecha                          | Zachowanie                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------- |
| Procesy potomne (forki)        | N — po jednym na każdy `IProcessEntry` (× `instances`)                                      |
| Pamięć                         | Minimum na proces — tylko to, czego używa dany moduł                                        |
| Czas rozruchu                  | Krótszy na pojedynczy proces; łączny może być zbliżony, lecz z możliwością zrównoleglenia   |
| Zastosowanie                   | Nowoczesne aplikacje wieloprocesowe, pule workerów, wymagania dotyczące izolacji            |
| Obsługa awarii                 | Na poziomie procesu; demon restartuje wyłącznie proces, który uległ awarii                  |

Orkiestrator automatycznie wybiera tryb w zależności od tego, czy moduł rozruchowy eksportuje wynik `defineSystem()` z polem `processes: [...]` (tryb workerów modułowych), czy klasyczny moduł pojedynczej aplikacji (tryb klasyczny).

## Uchwyt aplikacji {#app-handle}

`AppHandle` to przypisany do aplikacji rekord nadzorcy utrzymywany wewnątrz orkiestratora. Przechowuje on:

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

Na każdą aplikację przypada jeden obiekt `AppHandle`. Uchwyt przetrwa restarty; referencja `childProcess` / `supervisor` jest zastępowana przy każdym ponownym uruchomieniu.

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
    Orch->>CL: fork bootstrap-process.js
    CL-->>Child: spawn
    Child->>Child: import(bootstrap)
    Child->>Child: run app
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

Uzgadnianie gotowości (handshake) jest obowiązkowe — demon nie uznaje aplikacji za „działającą”, dopóki co najmniej jeden proces potomny nie zgłosi gotowości.

## Moduł ładowania rozruchu — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Odnajduje i ładuje moduł rozruchowy aplikacji. Kolejność wyszukiwania:

1. Jawna ścieżka z `IEcosystemAppEntry.bootstrap`.
2. `<cwd>/dist/bootstrap.js` (kompilacje produkcyjne).
3. `<cwd>/src/bootstrap.ts` (tryb programistyczny — wymaga kompilatora TS).

Gdy źródłem jest TypeScript, ścieżka przechodzi przez wbudowany kompilator TS. Gdy źródłem jest już skompilowany kod JS, moduł jest importowany bezpośrednio za pomocą `import`.

## Kompilator TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Czytnik deklaracji kompiluje definicje rozruchowe w języku TypeScript za pomocą esbuild, dzięki czemu zwykły Node może zbadać aktualną topologię przed uruchomieniem workerów. Odczyty deklaracji, kompilacje workerów oraz przebudowy w trybie obserwacji współdzielą plik `runtime-package-resolution.ts`:

- Zależności obszaru roboczego w TypeScript są kompilowane wraz z ich importami względnymi, dekoratorami oraz parametrami właściwości w konstruktorach. Eksporty pakietów obsługujących wyłącznie ESM działają prawidłowo.
- Skompilowane pakiety SDK oraz pakiety z rejestru pozostają zewnętrzne, zachowując swoją zainstalowaną tożsamość modułów i DI. Każdy import zachowuje zależność wybraną z oryginalnego pakietu, w tym prywatną wersję zależności danej biblioteki.
- Ścieżki zewnętrzne są względne względem **fizycznego katalogu wyjściowego**. Zarejestrowany projekt może być dowiązaniem symbolicznym do katalogu; Node rozwiązuje takie dowiązanie przy importowaniu wyniku kompilacji. Użycie jego głębokości leksykalnej skutkowałoby błędną ścieżką zależności. Ścieżki ESM zachowują również spacje, znaki `#` i `%` poprzez kodowanie URL.

Kwalifikuj środowisko programistyczne przez przypisaną mu ścieżkę rejestracji, uwzględniając ewentualne dowiązania symboliczne, a nie wyłącznie przez fizyczny katalog roboczy. Zweryfikuj pierwsze uruchomienie, edycję biblioteki współdzielonej wyzwalającą przebudowę przez obserwator oraz świeży ręczny restart po wyłączeniu obserwacji. Sprawdza to tę samą politykę kompilacji, z której korzysta rezydujący właściciel wykonania.

> Ten moduł jest oznaczony jako `@deprecated` — został zastąpiony przez `BuildService`, który wstępnie buduje paczki dla każdego punktu wejścia. Jest utrzymywany jako rozwiązanie rezerwowe dla `bootstrap-loader` oraz dla zachowania zgodności z `classic-launcher`.

| Zachowanie                               | Kiedy                                                                                                                               |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Świeża kompilacja                        | Zimny start; brak trafienia w pamięci podręcznej (według `mtime` pliku źródłowego)                                                  |
| Ponowne użycie wyniku z pamięci podręcznej | Czas `mtime` źródła nie uległ zmianie od ostatniej kompilacji                                                                     |
| Błędy kompilacji                         | Rzucane jako wyjątki — przekazywane do wywołującego                                                                                 |
| Mapy źródeł (source maps)                | Nie są emitowane (`sourcemap: false`)                                                                                               |
| Lokalizacja pliku wyjściowego            | Obok pliku źródłowego jako `<name>.omnitron-compiled.mjs` (ignorowane w git), usuwane po imporcie w ścieżce demona — brak globalnego katalogu pamięci podręcznej |

## Moduł rozwiązywania zależności — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Odczytuje graf topologii wynikający z deklaracji `topology` każdego procesu (`expose` / `access`). Wyznacza kolejność uruchamiania tak, aby **dostawcy** startowali przed **odbiorcami**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Proces deklarujący `topology: { access: ['SomeService'] }` czeka, aż proces deklarujący `topology: { expose: true }` dla `SomeService` zgłosi gotowość. Cykle są wykrywane i zgłaszane jako błędy konfiguracji podczas rozruchu.

## Router usług — `service-router.ts` {#service-router--service-routerts}

Trasuje wywołania RPC między orkiestratorem a poszczególnymi procesami aplikacji. Gdy od demona nadejdzie wywołanie `exec({name, service, method, args})`, router:

1. Wyszukuje obiekt `AppHandle` po nazwie aplikacji.
2. Odnajduje proces w obrębie aplikacji, który hostuje żądaną usługę (za pomocą wykrytej mapy usług).
3. Przekazuje wywołanie przez warstwę transportową Netron tego procesu.
4. Zwraca wynik.

W trybie puli (`instances > 1`) router wysyła żądanie przez metodę `execute()` puli PM, która równoważy obciążenie między instancjami przy użyciu strategii power-of-two-choices (P2C).

## Obserwator plików — `file-watcher.ts` {#file-watcher--file-watcherts}

W trybie programistycznym (lub gdy dla aplikacji włączono opcję `watch`) orkiestrator uruchamia przypisany do aplikacji `FileWatcher` oparty na natywnym `fs.watch({ recursive: true })` w Node (a nie na chokidar). Po zmianie pliku:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heurystyki:

- **Aplikacje w trybie rozruchu bootstrap całkowicie pomijają `fs.watch`.** Ich graf importów jest precyzyjnie obserwowany przez `BuildService` (`context.watch` z esbuild), który dokładnie wie, które pliki wchodzą w skład paczki — jednoczesne uruchamianie `fs.watch` na tym samym drzewie katalogów generowało zduplikowane, przesunięte w czasie wyzwalacze restartu (główna przyczyna lawin restartów w trybie programistycznym).
- **Aplikacje klasyczne / inne niż bootstrap** otrzymują obserwator `fs.watch`, który po zmianie stosuje opóźnienie (debounce), a następnie wywołuje `restartApp`.
- Brakujący katalog do obserwacji jest logowany na poziomie **error** (w przeciwnym razie przeładowanie na gorąco przestaje działać po cichu), a nie warn.

Domyślne opóźnienie (debounce) wynosi **300 ms** i można je nadpisać dla każdej aplikacji w konfiguracji `watch`; zapisy w edytorach często generują wiele zdarzeń naraz, więc obserwator scala całą serię w pojedynczy restart w obrębie okna czasowego.

## Klasyczny moduł uruchamiający — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Rozwidla `bootstrap-process.js` (cienką warstwę opakowującą) i oczekuje na uzgodnienie gotowości. Zarządza:

- przekierowaniem strumieni stdio na potrzeby zbierania logów,
- przekazywaniem sygnałów (`SIGTERM` → proces potomny),
- wykrywaniem awarii poprzez obserwację kodu wyjścia,
- licznikiem opóźnienia (backoff) przy restarcie po awarii dla pojedynczej aplikacji.

## Punkt wejścia workera modułowego — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

Generyczna klasa zgodna z `@Process`, którą środowisko wykonawcze workerów PM instancjonuje dla każdego wpisu topologii opartego na module (po jednym na `IProcessEntry`). Orkiestrator spina je za pośrednictwem `ProcessSupervisor` w PM zamiast bezpośredniego uruchamiania tego pliku jako procesu potomnego. Każdy worker:

1. Otrzymuje `bootstrapPath` + `processName` przez `init(bootstrapPath, processName)`.
2. Ładuje definicję rozruchową, aby odnaleźć pasujący wpis `IProcessEntry`.
3. Importuje plik `module` danego procesu.
4. Odnajduje w metadanych modułu dostawcę opatrzonego dekoratorem `@Service`.
5. Tworzy instancję `Application` frameworka Titan z modułem tego wpisu.
6. Wykonuje cykl życia (`onInit` → `onStart`).
7. Udostępnia metody usługi przez Netron RPC i zgłasza gotowość.

Kluczowy niezmiennik: proces potomny importuje **pojedynczy plik modułu** zadeklarowany w `IProcessEntry.module` — a nie cały moduł rozruchowy — dzięki czemu aplikacja z 10 procesami ładuje 10 rozłącznych podzbiorów kodu.

## Tożsamość Titan i ścieżki zainstalowanych aplikacji {#titan-identity-and-installed-application-paths}

Aplikacja i jej adapter rozruchowy muszą wskazywać na tę samą fizyczną instalację frameworka Titan. Dwie kopie tej samej wersji eksportują różne klasy `Container`. Jeśli wstrzykiwanie zależności zgłosi niezgodność tożsamości, sprawdź obie ścieżki w diagnostyce startowej i przywróć zamrożoną instalację aplikacji.

Zarówno demony sprzężone (coupled), jak i rezydujące (resident) rozwiązują adapter na podstawie bieżących zależności aplikacji. Świeży czytnik uruchamia się raz na generację aplikacji, dzięki czemu pojedyncze procesy i workery w puli współdzielą wybrany adapter. Uszkodzony adapter lub inna instalacja Titan uniemożliwiają uruchomienie. Gdy zainstalowany jest wyłącznie Titan, aplikacja może skorzystać z adaptera właściciela wskazującego na ten sam Titan.

Tryb sprzężony akceptuje również zwykły moduł rozruchowy bez zainstalowanego ani zadeklarowanego pakietu frameworka. W takim przypadku demon dostarcza własny adapter.

Takie zachowanie jest ogłaszane jako możliwość właściciela `applicationRuntimeResolution: 1`, raportowana w `execution.ownerCapabilities` przez `omnitron status --json` oraz współdzielone API statusu demona. Starsi właściciele mogą zachowywać rozstrzygnięcia pakietów Node pomiędzy restartami aplikacji. Zastąpienie `node_modules` pod tą samą bezwzględną ścieżką rozruchową może wówczas uruchomić poprzedni adapter względem nowej aplikacji. Aktualizacja samego backendu nie aktualizuje mechanizmu rozwiązywania modułów po stronie właściciela. Przywróć poprzednie spójne SDK aplikacji lub przygotuj kwalifikowane przejście właściciela z zatrzymaniem aplikacji i możliwością wycofania zmian.

W przypadku aktualizacji programistycznego SDK wstrzymaj wyłącznie powiązane obserwatory źródeł i aplikacje, przeprowadź standardową instalację zamrożonych zależności, a następnie zrestartuj te aplikacje za pomocą Omnitron, aby przebudować ich punkty wejścia. Zachowaj ustawienia obserwatorów innych projektów. Zweryfikuj gotowość przed przywróceniem pierwotnych ustawień. Kwalifikacja musi przetestować aktualizację i wycofanie zmian w ramach jednego rezydującego właściciela; udany import ze świeżej powłoki nie obejmuje historii zbuforowanych rozstrzygnięć ścieżek.

W przypadku zainstalowanej aplikacji przechowuj każdą rewizję kodu oraz jej zależności w osobnym katalogu fizycznym. Zachowaj ścieżki rejestracji i stanu projektu. Zweryfikuj nowe uruchomienie przez istniejącego właściciela, powtórz zwykłe uruchomienie aplikacji i przetestuj powrót do poprzedniej instalacji. Sprawdzaj polecenia zadań osobno, gdy zaplanowane zadanie uruchamia własny interpreter. Zwykły lokalny stos roboczy korzysta ze swojego drzewa roboczego.

## Proces sprzątający — `process-janitor.ts` {#process-janitor--process-janitorts}

Zadanie działające w tle, które sprząta:

- **Procesy osierocone (orphans)** — procesy potomne, których `AppHandle` już nie istnieje (np. demon został zakończony w trakcie uruchamiania procesu).
- **Procesy zombie** — zakończone procesy potomne, których kod wyjścia nie został jeszcze odebrany.

Działa okresowo; nigdy nie jest na tyle agresywne, by zakończyć prawidłowe procesy potomne. Istnienie tego mechanizmu sprawia, że restart demona nie pozostawia wycieku osieroconych identyfikatorów PID.

## Usługa budowania — `build-service.ts` {#build-service--build-servicets}

Wstępnie pakuje każdy punkt wejścia procesu (za pomocą esbuild) do katalogu `.omnitron-build/` aplikacji, dzięki czemu demon importuje pojedynczy skompilowany plik `bootstrap.js` zamiast rekompilować kod źródłowy przy każdym uruchomieniu. Jest to ścieżka budowania używana w czasie wykonywania; obsługuje ona również obserwator grafu importów esbuild wykorzystywany do przeładowywania na gorąco (hot reload) w trybie bootstrap.

> Wdrożeniowe **archiwum tar** dla `omnitron deploy build <app>` to osobna ścieżka: przechodzi przez `ArtifactBuilder` (`src/project/artifact-builder.ts`), który uruchamia `pnpm build` aplikacji, rozwiązuje zależności przestrzeni roboczej i zapisuje `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. CLI raportuje ścieżkę artefaktu, wersję, rozmiar oraz sumę kontrolną.

## Semantyka przeładowania {#reload-semantics}

Polecenie `omnitron reload <app>` wywołuje **łagodny** restart:

- W **trybie module-worker**: workery są zastępowane kolejno jeden po drugim; rozmiar puli jest utrzymywany przez cały czas; brak utraty żądań.
- W **trybie classic**: nowy proces bootstrap jest uruchamiany równolegle przez fork; stary otrzymuje sygnał wygaszania (`SIGTERM`), a nowy przejmuje ruch po zgłoszeniu gotowości.

Przeładowanie różni się od restartu: restart najpierw zatrzymuje wszystko, powodując okno przestoju; przeładowanie utrzymuje dostępność zasobów przez cały czas trwania operacji.

## Kontrola obserwatora plików (API operatora) {#watch-control-operator-api}

Usługa `OmnitronDaemon` udostępnia:

| Metoda                                    | Działanie                                                                |
| ----------------------------------------- | ------------------------------------------------------------------------ |
| `enableWatch({apps?})`                    | Rozpoczyna obserwację wskazanych aplikacji (wszystkich, jeśli pominięto) |
| `disableWatch()`                          | Zatrzymuje wszystkie obserwatory plików                                  |
| `getWatchStatus()`                        | `{ enabled, apps: [{name, directory}] }`                                 |

CLI udostępnia je niejawnie poprzez flagę `--no-watch` w poleceniu `omnitron up` — w czasie wykonywania można je przełączać bez konieczności restartu.

## Obserwowalność na poziomie aplikacji {#per-app-observability}

Każda uruchomiona aplikacja raportuje:

- **Logi stdio** → odbierane przez usługę zbierania logów demona.
- **Metryki procesu** są próbkowane przez demona. Próbki z workerów trafiają do kontrolera przez uwierzytelnioną kolejkę wychodzącą replikacji.
- **Sondy kondycji** → pobierane przez harmonogram sprawdzania kondycji demona.
- **Gotowość / zamknięcie** → uzgodnienie IPC na kanale fork.

Orkiestrator instrumentuje każdy proces potomny, dzięki czemu sygnały te działają automatycznie — aplikacje nie muszą niczego jawnie podpinać poza załadowaniem modułów `titan-health` / `titan-metrics`.

## Odzyskiwanie po awariach {#failure-recovery}

| Objaw                                        | Reakcja orkiestratora                                                              |
| -------------------------------------------- | ---------------------------------------------------------------------------------- |
| Proces potomny kończy się niezerowym kodem   | Zastosuj politykę restartu; zastosuj backoff; utrwal `restarts++`                   |
| Przekroczenie czasu uzgodnienia gotowości    | Potraktuj jako błąd startu; zastosuj backoff; ponów próbę do limitu `maxRestarts` |
| Niezgodność tożsamości kontenera             | Zgłoś błąd; oznacz aplikację jako `crashed`; brak automatycznego ponowienia        |
| Błąd kompilacji TS                           | Zgłoś błąd; w trybie dev obserwator ponowi próbę przy kolejnym zapisie             |
| Nie znaleziono modułu bootstrap              | Oznacz jako `crashed`; przekaż błąd z loadera                                      |
| Proces sprzątający wykrywa proces osierocony | Wyślij `SIGKILL` do osieroconego procesu; zapisz w logu                            |

## Antywzorce {#anti-patterns}

- **Pojedynczy ogromny bootstrap z wieloma `@Module` w trybie classic.**
  Ładuje wszystko w jednym procesie. Lepiej wybrać tryb module-worker z jednym procesem na każdy obszar odpowiedzialności.
- **Ręczne modyfikowanie bazy stanu demona w celu usunięcia aplikacji w stanie awarii.** Użyj `omnitron stop project/stack/app`, aby obsłużyć problematyczną aplikację.
- **Obserwator plików na produkcji.** Marnuje czas procesora i grozi przypadkowym przeładowaniem środowiska produkcyjnego na gorąco przy wdrożeniu konfiguracji. Ekosystemy produkcyjne powinny ustawiać `watch.enabled: false`.
- **Cykliczne deklaracje topologii.** Mechanizm rozwiązywania zależności wykrywa cykle i odmawia uruchomienia. Zrefaktoryzuj kod, aby przerwać cykl (często wystarczy wprowadzić wspólny moduł interfejsów importowany przez obie strony).
- **Mieszanie trybu classic i worker w jednej aplikacji.** Wybierz jeden z nich. Orkiestrator może uruchamiać oba tryby równolegle, ale wyłącznie pomiędzy różnymi aplikacjami — w obrębie jednej aplikacji tryb jest globalny.

## Potwierdzenia zatrzymania {#stop-acknowledgements}

Aplikacja jest oznaczana jako `stopped` dopiero po tym, jak jej nadzorca, grupa procesów classic oraz pule topologii potwierdzą zakończenie działania. Pule, w których wystąpił błąd, zachowują swoje uchwyty na potrzeby odzyskiwania. Program uruchamiający trybu classic korzysta z funkcji pomocniczej Titan do kończenia procesów; wysłany sygnał ani przekroczony czas oczekiwania nie mogą zostać uznane za pomyślne zatrzymanie.

Zamykanie infrastruktury raportuje kontenery, których nie udało się usunąć, oraz zachowuje własność stosu i rezerwacje portów do momentu pomyślnego usunięcia. Adapter Xec dla Dockera rozwiązuje nazwę do niezmiennego identyfikatora kontenera i weryfikuje jego brak po usunięciu. Zastąpiona nazwa, niedostępny demon lub odrzucone żądanie stanowią jawny błąd.

Adapter Xec dla Dockera zachowuje żądany okres karencji na zatrzymanie i uwzględnia czas na potwierdzenie ze strony warstwy transportowej. Jeśli upłynie limit czasu, wynik operacji jest nieznany. Przed ponowieniem próby lub eskalacją należy sprawdzić kontener według jego pierwotnego identyfikatora.

Wycofanie usługi RPC stanowi część potwierdzenia. Nieudane wycofanie zachowuje swój router do ponownej próby, podczas gdy kończenie procesów nadal trwa. Zniszczone pule odrzucają spóźnione uruchomienia w tle; zniszczenie jest nieodwracalne.

Właściciel przechowuje barierę SQLite o trwałości `FULL` dla każdego projektu/stosu. Wiąże ona zatrzymanie z konkretnymi generacjami uchwytów oraz tożsamością operacji. Automatyczne wznawianie nie może usunąć celowego zatrzymania. Zobacz [potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops), aby poznać szczegóły dotyczące potwierdzeń kontrolera/węzła, wymagań wstępnych wdrożenia oraz pozostałych limitów alokacji.

## Zobacz także {#see-also}

- [Demon](./daemon.md) — co wywołuje orkiestratora
- [Architektura](./architecture.md) — gdzie w systemie znajduje się orkiestrator
- [titan-pm](../titan/modules/pm.mdx) — menedżer procesów, na którym opiera się orkiestrator
- [Dokumentacja usług](./services-reference.md) — `OmnitronDaemon.exec` kieruje wywołania przez router usług
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
