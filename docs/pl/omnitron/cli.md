---
sidebar_position: 3
id: "pl/omnitron/cli"
slug: "/pl/docs/omnitron/cli"
title: "Dokumentacja CLI"
description: "Wyszukaj polecenia według zadania, sprawdź zakres autoryzacji przeglądu i znajdź odpowiedni przewodnik operatora."
locale: "pl"
canonicalId: "omnitron/cli"
canonicalSha256: "d7475a74676f2bf3"
---

# Dokumentacja CLI {#cli-reference}

`omnitron <command>` to pojedynczy plik binarny. Polecenia zarządzające korzystają
z Netron RPC przez gniazdo `~/.omnitron/daemon.sock`. Lokalne polecenia budowania,
konfiguracji i migracji są wykonywane w procesie CLI; migracje aplikacji mogą
działać bez uruchomionego demona.

Użyj `omnitron <group> <command> --help`, aby sprawdzić opcje dostępne w swojej instalacji. Ta strona odpowiada [rewizji źródłowej w indeksie API](../reference/api-index.mdx). Niektóre polecenia wymagają nowszego kontrolera niż ten zawarty w opublikowanym pakiecie.

## Sprawdzanie działającego węzła {#check-a-running-node}

Zacznij od operacji wyłącznie do odczytu. Zastąp `edge` nazwą z listy.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Co chcesz sprawdzić | Gdzie szukać |
| --- | --- |
| Jaki kod wysłał żądanie? | Wersja CLI należy do maszyny uruchamiającej polecenie, nawet w przypadku żądania zdalnego. |
| Czy zaktualizowano cały węzeł? | Porównaj pakiet i commit Git w każdym wierszu backendu, właściciela i strażnika. Przekazanie backendu może pozostawić pozostałe role na wcześniejszej kompilacji. |
| Czy obserwacja jest aktualna? | Przed zinterpretowaniem stanu procesu sprawdź **Owner RPC**, wiek obserwacji oraz epokę właściciela. |
| Dlaczego działająca aplikacja nie ma numeru PID? | Grupa może zawierać kilka procesów. Rozszerz terminal i sprawdź wcięte wiersze procesów, aby odczytać ich nazwy, stany i numery PID. Myślnik oznacza, że dla danego wiersza nie podano numeru PID. |
| Czy aplikacja jest gotowa do obsługi żądań? | Użyj `omnitron stack status <project> <stack>`, aby potwierdzić stan zdrowia i wydanie. Działający proces może nadal czekać na zależność. |

Starsze węzły równorzędne mogą pomijać wersję lub procesy potomne. Wartość `not reported` należy traktować jako brak danych potwierdzających. W celach automatyzacji wywołaj `omnitron --json remote status edge` i przeanalizuj zwrócone role oraz generacje aplikacji.

## Inspekcja jednego stosu {#inspect-one-stack}

Wybierz pytanie i wpisz nazwy z polecenia `omnitron stack list`. Ten
kreator formatuje wyłącznie polecenia do odczytu. Nazwy pozostają w Twojej przeglądarce.
Uruchom wygenerowane polecenie samodzielnie na docelowym kontrolerze.

<StackInspection hydrate="visible" locale="pl" />

Na przykład zacznij od migawki, a następnie poczekaj na dwie pomyślne obserwacje
tych samych procesów. Zmień `reports` i `dev` na swój projekt i stos.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Dlaczego czekać dwukrotnie?** Pomiędzy obserwacjami może uruchomić się proces zastępczy.
CLI sprawdza generację, PID i liczbę restartów każdego procesu wraz z danymi
dotyczącymi wydania, uruchomienia i infrastruktury. Zmiana tożsamości
rozpoczyna nową parę obserwacji. Przekroczenie limitu czasu pozostawia stos nietknięty.

Jeśli brakuje warunku wstępnego, [sprawdź planowane zmiany](#stack-management)
przed podjęciem decyzji o uruchomieniu. W przypadku transferu zdalnego porównaj operację
z [rejestrem wdrożeń](#trace-a-deployment). Możesz także
[sprawdzić ten sam zakres w Console](./console.md#workspace-and-stack-scope).

## Opcje globalne {#global-options}

| Opcja / Zmienna środowiskowa              | Działanie                                                             |
| ----------------------------------------- | --------------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | Dane JSON do odczytu maszynowego; wyłącza animacje postępu i stylowanie |
| `--version`                               | Wyświetla wersję CLI                                                  |
| `--help`                                  | Pomoc dla konkretnego polecenia                                       |

Polecenia obsługujące flagę `--json` zwracają pojedynczy wynik `{ "ok": true, "data": ... }`
na stdout; błędy są zwracane w formacie `{ "ok": false, "error": ... }` na stderr.
Wyjście maszynowe stanowi jawny kontrakt działania. Nieobsługiwane polecenia odrzucają
tę flagę **przed załadowaniem lub wykonaniem swojej akcji**, kończąc działanie kodem wyjścia `2`,
kodem `JSON_OUTPUT_UNSUPPORTED` i wartością `outcome: "not-started"`; nie wykonują
operacji przed zgłoszeniem błędu formatu wyjścia. Dotyczy to również
zmiennej `OMNITRON_OUTPUT=json`, poleceń zagnieżdżonych oraz aliasów.

Polecenie zadeklarowane jako obsługujące JSON, które kończy pracę bez zwrócenia wyniku,
zgłasza `JSON_OUTPUT_CONTRACT_VIOLATION` i `outcome: "unknown"`. Jego operacja mogła
zostać ukończona — przed ponowną próbą sprawdź stan systemu. Polecenia o skończonym czasie
działania walidują swoje wyjście i opróżniają bufory stdout oraz stderr przed zakończeniem,
dzięki czemu duże eksporty logów pozostają kompletne przy przekierowaniu potokiem do innego
procesu. Sprawdzaj zarówno wynik JSON, jak i kod wyjścia.

## Indeks poleceń {#command-index}

| Grupa | Polecenia |
| ----- | --------- |
| **Cykl życia demona** | `up`, `down`, `ping`, `kill` |
| **Instalacja i wymiana backendu** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Lokalne aktualizacje środowiska uruchomieniowego** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Nadzór systemu operacyjnego** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition` |
| **Kompilacje i wydania kontrolera** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Dopuszczenie wydania** | `stack check-release <project> <stack> <id>` |
| **SDK deweloperskie** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projekt** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologia** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stos** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Cykl życia aplikacji i obserwowanie zmian** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informacje i system** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitorowanie** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Skalowanie** | `scale` |
| **Diagnostyka i pamięć masowa** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Schemat bazy danych** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Zdalne węzły** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [dostarczanie systemu Linux](./cluster.md#linux-system-delivery), [przygotowanie bramy](./releases.md#prepare-gateway) |
| **Klaster** | `cluster status`, `cluster step-down` |
| **Sekrety** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Wdrożenia** | `deploy [project]`, `deploy build` |
| **Infrastruktura i ruch przychodzący** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Potoki** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Kopie zapasowe** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Węzły** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Dostęp i pliki** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH i Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Aplikacja webowa** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Baza wiedzy** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Przestrzeń robocza topologii {#topology-workspace}

`omnitron topology refresh <project> [stack]` jawnie przechwytuje deklaracje zależności
rozruchowych w prywatnej bazie SQLite bez uruchamiania aplikacji. Wymaga uprawnień
administratora, używa ograniczonych osobnych procesów odczytujących i zwraca błędy
dla poszczególnych aplikacji, zachowując ostatnie poprawne metadane. Odczyty grafu
pozostają dostępne dla przeglądających. Odświeżaj topologię po przebudowaniu aplikacji
lub zależności; czasy źródła/przechwycenia oraz ostrzeżenia o pokryciu sprawdzaj
za pomocą `project topology` lub `topology show`.

Użyj `omnitron topology refresh <project> <stack> --release <id>`, aby odczytać
deklaracje przygotowanego kandydata dla niezależnie zarządzanego stosu lokalnego.
Administrator może je przechwycić w trakcie działania poprzedniego wydania. Zobacz
[przygotowanie lokalnego wydania](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` porównuje zadeklarowaną
politykę `capacity` stosu ze skonfigurowanymi, gotowymi i planowanymi replikami oraz
opcjonalnie umieszcza kwalifikujące się dodatki w szkicu topologii.

`omnitron topology show <project> <stack>` odczytuje skonfigurowane, docelowe
i obserwowane rozmieszczenie. `export` zapisuje przenośny format JSON;
`draft <project> <stack> <file>` zapisuje szkic chroniony numerem rewizji;
`plan` go waliduje; `apply <project> <stack> <plan-id>` zatwierdza ten cel.
Zatwierdzenie nie zmienia konfiguracji wykonywalnej ani nie uruchamia migracji.
Zobacz [przegląd topologii, uprawnienia i limity](./topology.md).

## Migracje bazy danych {#database-migrations}

`omnitron migrate [status|verify|up|down]` domyślnie korzysta z pliku
`omnitron.migrations.ts`. Flaga `--config` wskazuje konfigurację; `--daemon`
jawnie wybiera bazę danych demona. `up --dry-run` wyświetla podgląd, `up --to NAME`
wybiera prefiks migracji, a `down --steps N` wycofuje sufiks. `verify` kończy
działanie z kodem 2, gdy spójność jest nieznana lub niezgodna. Bezpośrednie
użycie `up` oraz `down` wymaga instalacji autonomicznej. W przypadku zmiany schematu
klastrowego kontrolera użyj recenzowanego przepływu pracy schematu backendu. Zobacz
[konfiguracja i odzyskiwanie migracji](./migrations.md).

## Wymiana backendu {#backend-replacement}

Polecenie `backend status --json` informuje, czy uruchomiony demon obsługuje
wykonywanie rezydentne. `backend upgrade <sealed-dist> --check` weryfikuje kandydata
oraz artefakt wycofania. Bez flagi `--check` wymienia wyłącznie backend działający w trybie rezydentnym.
`backend abort <checkpoint>` anuluje przygotowanie przed wycofaniem starszej wersji;
`backend recover <checkpoint>` odmawia wywłaszczenia niepowiązanego działającego backendu, ale może uzgodnić zweryfikowanego następcę, gdy publikacja wyboru startowego została przerwana.
Przekaż `--check` (`omnitron --json backend recover <checkpoint> --check`), aby przeprowadzić
inspekcję tylko do odczytu przerwanej aktywacji, gdy publiczne API backendu jest
niedostępne; `--check` nigdy nie przekazuje sterowania, nie zapisuje potwierdzeń ani nie uruchamia backendu.
W przypadku zarządzanej instalacji użytkownika w systemie macOS, której przywrócone przygotowane źródło opublikowało
certyfikat gotowości, a następnie zakończyło działanie ze wstrzymaniem `unconfirmed`, uruchom
`omnitron --json backend recover --certified-source --check`, aby sprawdzić
certyfikowany rekord, oraz `omnitron --json backend recover --certified-source --review <sha256>`,
aby autoryzować kontynuację w ramach tego samego wydania, nie łącząc tej operacji z argumentem
punktu kontrolnego ani innymi flagami odzyskiwania. Przekazanie `--review` wraz z pozycyjnym punktem kontrolnym
zostaje odrzucone, aby inspekcja nie mogła przypadkowo uruchomić odzyskiwania.

`omnitron backend install <sealed-runtime>` kopiuje zweryfikowane wydanie do pamięci trwałej bez aktywacji. `omnitron backend installation --json` zwraca informacje o jego wyborze startowym oraz niedokończonej aktywacji. `omnitron backend select <sha256>` wybiera zainstalowane wydanie wyłącznie wtedy, gdy backend oraz właściciel wykonania są zatrzymani. Działające instalacje korzystają z `backend upgrade`; polecenie to zatwierdza wybór po osiągnięciu gotowości i zachowuje wersję do wycofania. Stabilny program uruchamiający znajduje się pod ścieżką `$OMNITRON_HOME/runtime/bin/omnitron`.

Program uruchamiający podąża za wybranym CLI, zachowując jednocześnie osobny bootstrap zarządzania na potrzeby odzyskiwania. Jeśli poprzednia aktualizacja pozostawiła program uruchamiający w starszym wydaniu, uruchom `omnitron backend launcher --json` przy użyciu bieżącego CLI. Powoduje to weryfikację wybranego zainstalowanego środowiska uruchomieniowego oraz atomowe odświeżenie programu uruchamiającego pod blokadą instalacji. Polecenie nie wybiera innego backendu, nie restartuje usług ani aplikacji oraz odrzuca operację w przypadku niedokończonej aktywacji. Zwykłe wywołania pomocy i wersji odczytują prywatny wybór bez powtarzania pełnego dopuszczenia artefaktu backendu; uruchomienia i przejścia backendu nadal weryfikują kompletne zapieczętowane środowisko uruchomieniowe.

Przed zaplanowaniem restartu właściciela wykonania zainstaluj kandydata, a następnie uruchom jego CLI względem danej instancji.

```sh
omnitron --json backend select <installed-sha256> --check
```

Wynik określa bieżące i proponowane wydanie oraz zakres migracji;
jego format JSON zgłasza również `directPairRestartProtocol: 1`, gdy obsługiwana jest
bezpośrednia wymiana na zimno A→C, oraz `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) dla aplikacji zarządzanych przez kontroler jako usługi użytkownika,
które wymagają ponownego dostarczenia lub sprawdzenia potwierdzenia przed przełączeniem właściciela wykonania. To sprawdzenie można uruchomić, gdy aplikacje działają. Wybór wydania powtarza sprawdzenia pod blokadą instalacji po zatrzymaniu backendu i właściciela wykonania. Niezależnie nadzorowany worker z wyłączoną koordynacją klastra porównuje w obu wydaniach swój kompletny rejestr migracji SQLite. Kontrolery, przyłączone workery oraz instalacje bez potwierdzonej roli zarządzanej porównują oba rejestry. Zmienione migracje workera wymagają osobnej migracji danych. Pomyślne sprawdzenie wyboru na zimno nie potwierdza zgodności działającego właściciela wykonania. W tym celu należy użyć `backend upgrade --check`.

Przegląd wymiany backendu na ciepło wymaga obsługi `backendHandoffReviewProtocol: 1` po stronie kontrolera
oraz guardiana. Polecenie `backend upgrade <sealed-dist> --check --json` zwraca zweryfikowany
kontroler, skrót konfiguracji oraz dokładne próby kopii zapasowych. Zastosowanie aktualizacji może anulować
wyłącznie te własne próby poprzez ich rewizje w dzienniku. Kandydat nadal
weryfikuje zamrożony punkt kontrolny przed wycofaniem starszego backendu; przegląd nie publikuje
certyfikatu odzyskiwania. Nieznane wyniki oraz nowe próby kopii zapasowych blokują przejście.
Samodzielna aktualizacja uzyskuje świeże dopuszczenie bezpośrednio w ramach tego polecenia; osobne wywołanie `--check`
stanowi inspekcję, a nie trwałe zatwierdzenie. Plany floty i local-sync zachowują swoją
zweryfikowaną autoryzację pomiędzy wywołaniami.

W przypadku obsługiwanych niezależnych usług polecenie `omnitron backend guardian prepare <sealed-runtime>` zapisuje prywatny plan przejścia. `omnitron backend guardian apply <plan>` stosuje go lub wznawia, zachowując procesy właściciela wykonania oraz aplikacji. Istniejące wydanie backendu zostaje przywrócone pod zaktualizowanym guardianem.

`omnitron backend schema prepare <sealed-runtime>` odczytuje główną bazę danych i zapisuje plan dla jawnie zweryfikowanych, zgodnych rozszerzeń schematu. `omnitron backend schema apply <plan>` stosuje go lub wznawia pod wspólną blokadą migracji. Po wycofaniu aktualizacji `prepare <sealed-runtime> --from-plan <applied-plan>` wiąże to samo, już zastosowane rozszerzenie z poprawionym kandydatem, sprawdzając oryginalne środowiska uruchomieniowe oraz dokładną historię bazy danych. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` wymaga dokładnie tego zastosowanego planu do aktualizacji lub wycofania pomiędzy dwoma zapieczętowanymi wydaniami tego planu. Starsze mostki, zmienione definicje, obce bazy danych oraz lokalne przejścia schematu węzła są odrzucane.

**Od wersji Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` dopuszcza wybór na zimno po już zastosowanym rozszerzeniu głównej bazy. Polecenie sprawdza prywatne opublikowane potwierdzenie, oryginalne zapieczętowane wydania, rzeczywistą bazę danych oraz pełną historię migracji. Późniejszy kandydat musi mieć dokładnie takie samo drzewo migracji bazy głównej i węzła jak wersja docelowa planu. Polecenie wyłącznie sprawdza bazę danych; nie stosuje migracji ani nie zatwierdza nowego rozszerzenia. Faktyczny wybór nadal wymaga zatrzymanego backendu i właściciela wykonania. Flaga `--check` wykonuje również standardowy przegląd infrastruktury i może odrzucić operację, gdy inna operacja pozostaje nierozstrzygnięta.

Do polecenia `backend upgrade --check` użyj CLI kandydata. Sprawdza ono zadeklarowane kontrakty cyklu życia właściciela wykonania przed opróżnieniem kolejki lub delegowaniem; niezgodny właściciel wykonania wymaga zaplanowanego przejścia właściciela. `backend status --json` zawiera pole `execution.ownerCapabilities`, gdy backend je raportuje.

### Odzyskiwanie po awarii właściciela wykonania {#recover-after-an-execution-owner-crash}

Nieczyste zakończenie działania właściciela wykonania może pozostawić działające procesy aplikacji. Nowy właściciel wykonania nie może
przejąć ich natywnych uchwytów procesów, a zwykłe uruchomienie odrzuca nieczyste potwierdzenie z tego samego rozruchu systemu.
Zachowaj dowody awarii i przygotuj specyficzny dla węzła plan wygaszenia
oraz wycofania przed zatrzymaniem ocalałych aplikacji.

W systemie macOS z launchd lub Linux z usługami systemowymi systemd polecenie
`omnitron backend owner-reconcile prepare <worker-pids>` pieczętuje prywatny plan odzyskiwania.
Podaj w postaci listy rozdzielonej przecinkami każdy
odnotowany przed awarią PID aplikacji, workera i procesu potomnego,
wliczając procesy niebędące procesami Node. Plan wiąże czasy życia procesów, rozruch
hosta, skonfigurowane usługi, dziennik kontrolera oraz nieczyste potwierdzenie właściciela wykonania. System Linux
zapisuje również skonfigurowane grupy cgroup; macOS zapisuje domenę launchd, natywną sesję
rozruchu, zaobserwowane procesy potomne oraz ich zachowane grupy procesów. Polecenie
zapisuje wyłącznie prywatne rekordy planu i pieczęci; nie otwiera bazy SQLite, nie zatrzymuje usług ani nie
wysyła sygnałów do aplikacji. Zmienione lub starsze niezapieczętowane plany wymagają ponownego przygotowania.

Po osobno zatwierdzonym wygaszeniu polecenie `omnitron backend owner-reconcile acknowledge <absolute-plan>`
wymaga, aby stare tożsamości właściciela wykonania były martwe, obie skonfigurowane
usługi zatrzymane, zaobserwowane grupy własności puste, każdy odnotowany czas życia procesu zakończony,
a gniazda wykonywania nieobecne w jądrze systemu. Nieznane lub niepełne obserwacje,
zmieniona konfiguracja, dziennik, sesja rozruchu albo plan uniemożliwiają odzyskiwanie. Usunąć można wyłącznie
potwierdzone nieaktualne gniazdo właściciela wykonania. Oryginalne nieczyste potwierdzenie zostaje zarchiwizowane; nigdy nie jest
modyfikowane tak, aby sugerowało czyste zamknięcie.

W systemie macOS dowód ten obejmuje przekazane tożsamości, zaobserwowane procesy potomne oraz
zachowane grupy procesów. Zwykli użytkownicy launchd nie dysponują izolacją równoważną
cgroup: już odłączony i przejęty przez inny proces nadrzędny proces, który nigdy nie został odnotowany w tej
grupie, nie może zostać niezawodnie wykryty. Uwzględnij niezależnie odnotowane procesy potomne
i zweryfikuj wygaszenie; nie traktuj pustego wyniku wyszukiwania po nazwie procesu jako dowodu.
Wszystkie natywne obserwacje za pomocą `ps`, `launchctl`, `sysctl` i `lsof` muszą zakończyć się powodzeniem.

Bariera rozruchu w systemie macOS korzysta z `kern.bootsessionuuid`, współdzielonego z inspekcją
czasu życia procesów. Historyczny tekst `kern.boottime` może dryfować podczas dalszego działania tego samego jądra;
zmieniony znacznik czasu nigdy nie dowodzi ponownego uruchomienia systemu. Starsze nieczyste potwierdzenie wymaga
jawnego uzgodnienia nawet wtedy, gdy jego tekst się różni. Świeży plan wiąże bieżący
identyfikator UUID, zachowując jednocześnie pełne oryginalne potwierdzenie oraz jego skrót. Stare plany oparte
na tekście czasu rozruchu muszą zostać przygotowane ponownie. Rzeczywiście czyste starsze potwierdzenia nadal
kwalifikują się do zwykłego uruchomienia. Starsze lub zniekształcone tożsamości programu zapisującego logi pozostają
niepotwierdzone, dopóki ich PID żyje; diagnostyka wyjaśnia tę niepewność, a
odzyskiwanie jest kontynuowane dopiero po natywnym potwierdzeniu zakończenia procesu.

Zgodny zastępczy właściciel wykonania zużywa potwierdzenie jednorazowo pod blokadą jądra
przed uruchomieniem aplikacji. System Linux używa `flock`; macOS używa natywnego
`lockf`. Node zachowuje zablokowany deskryptor pliku po zakończeniu działania procesu pomocniczego; śmierć
procesu zwalnia go bez usuwania pliku blokady ani polegania na nieaktualnym PID. Trwały
rekord zużycia zapobiega również ponownemu odtworzeniu, gdy końcowa publikacja potwierdzenia zawiedzie.
Te prywatne rekordy chronią przed przypadkowymi wyścigami oraz przerwanym odzyskiwaniem;
nie stanowią one poświadczeń chroniących przed innym procesem o tym samym UID systemu plików.

Nieudane uruchomienie wymaga świeżego planu oraz świeżych natywnych dowodów. Starsze środowisko uruchomieniowe
bez tego kontraktu odzyskiwania może zostać przywrócone dopiero po tym, jak zamiennik
zakończy faktycznie czyste zamknięcie. Nie należy zakładać bezwarunkowego wycofania do starej binarki
po kolejnej awarii właściciela wykonania. Automatyczne przejmowanie osieroconych procesów nie jest
zaimplementowane.

Zobacz [wymagania, pierwsze przejście i odzyskiwanie](./backend-handoff.md).

## Lokalne aktualizacje środowiska uruchomieniowego {#local-runtime-updates}

`omnitron runtime` odpowiada za weryfikację natywnych artefaktów. `omnitron runtime update`
odpowiada za poddane przeglądowi przejście lokalnego nadzoru, Console oraz zapisanych stosów.

| Polecenie | Wynik |
| --- | --- |
| `omnitron runtime verify <directory>` | Weryfikuje zapieczętowane pliki, dowiązania, bity wykonywalności oraz zgodność z hostem bez uruchamiania kandydata |
| `omnitron runtime update prepare <runtime>` | Instaluje zweryfikowanego kandydata i zapisuje bieżącą instalację, wybory stosów, infrastrukturę oraz plan odzyskiwania |
| `omnitron runtime update apply <digest>` | Ponownie sprawdza i jednokrotnie stosuje dokładnie ten plan SHA-256 |
| `omnitron runtime update status [digest]` | Odczytuje trwałe potwierdzenie w trybie offline. Podanie skrótu powoduje także sprawdzenie zainstalowanego kandydata. |
| `omnitron runtime update reconcile <digest>` | Akceptuje w pełni zaobserwowanego kandydata obsługującego ruch bez zatrzymywania, uruchamiania ani ponownego odtwarzania operacji |
| `omnitron runtime update recover <digest>` | Zwalnia przerwane dopuszczenie przed zamknięciem lub przywraca i sprawdza poprzednią instalację po przejściu procesu |
| `omnitron runtime update reserve <directory>` | Rejestruje tymczasowy obszar roboczy budowania pod lokalną blokadą czyszczenia przed rozpoczęciem budowania |
| `omnitron runtime update discard <directory>` | Zwalnia i usuwa zarejestrowany tymczasowy obszar roboczy budowania, gdy nie jest już potrzebny |

Ustaw `OMNITRON_UPDATE_PROGRESS=1`, aby emitować zdarzenia postępu rozdzielone znakiem nowego wiersza na
stderr podczas wykonywania `omnitron --json runtime update`. Dla niezmienionego zakresu
deweloperskiego w czystej kopii roboczej Omnitron polecenie `pnpm exec xec update local-auto --status`
sprawdza bieżące potwierdzenie, a `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
wyświetla podgląd lub stosuje kolejny zakwalifikowany commit poprzez `local-sync`.

Aby sprawdzić postęp podczas lokalnej aktualizacji, uruchom `omnitron runtime update status`.
Agenci mogą użyć `omnitron --json runtime update status --journal`,
aby odczytać potwierdzenie nawet wtedy, gdy demon nie działa lub kandydat jest niedostępny.
Pole `receipt.phaseEnteredAt` rejestruje czas pierwszego wejścia narzędzia aktualizującego w każdą fazę.
Aby uzyskać zweryfikowaną ścieżkę pliku wykonywalnego, wywołaj `omnitron --json runtime update status <digest>`.

Uruchom Xec z czystej kopii roboczej Omnitron, aby przygotować aktualizację.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Przed zastosowaniem przejrzyj zwrócony zakres, warunki gotowości oraz ograniczenia
odzyskiwania. Polecenie `pnpm exec xec update local-sync --review <digest>` wykonuje
przejście i może ponownie uruchomić wymienione aplikacje. Sprawdź
`pnpm exec xec update local-sync --status` po przerwanej odpowiedzi; nie
powtarzaj niepewnej operacji. Jeśli kandydat już obsługuje przejrzany
stan, użyj `pnpm exec xec update local-sync --review <digest> --reconcile`.
Przywracanie wykorzystuje `pnpm exec xec update local-sync --review <digest> --rollback`.
Katalog pamięci podręcznej musi być prywatny dla bieżącego użytkownika. Xec ponownie wykorzystuje zweryfikowane
środowisko uruchomieniowe dla tego samego commita i natywnego producenta Node; zmieniona kopia robocza wymaga
nowego przygotowania. W kopii deweloperskiej odnajduje ono również ukończoną
lokalną kompilację wydania dla dokładnie tego commita, platformy, architektury i wersji Node.
Bajty są weryfikowane lokalnie przed użyciem, bez kolejnego budowania, kopiowania archiwum ani
żądania do CI. Nieprawidłowy wybrany artefakt nie przechodzi weryfikacji zamiast po cichu
wycofywać się do innej kompilacji. Przygotowanie nie aktywuje środowiska uruchomieniowego.

**Od wersji Omnitron 0.4.13:** przygotowanie hosta zachowuje lokalny dla procesu dowód
systemu plików zweryfikowanego celu. Ponowne użycie sprawdza tożsamość, uprawnienia,
własność oraz czas zmiany każdego wpisu bez ponownego odczytywania tej samej zawartości. Zmieniony plik,
dowiązanie lub manifest unieważnia ten dowód; przywrócenie starych bajtów nie może go wskrzesić.
Nowy proces lub osobna kopia weryfikują niezależnie. Zserializowana ścieżka i
SHA-256 nigdy nie uprawniają do pominięcia weryfikacji.

Pakowanie kopiuje razem do czterech niezależnych pakietów. Instalacja opróżnia bufory (flush)
do 16 zwykłych plików jednocześnie, a następnie katalogów po ich elementach podrzędnych. Każda
faza czeka na swoje dopuszczone operacje I/O przed zwróceniem błędu, a instalacja
publikuje wynik dopiero po pomyślnym zakończeniu weryfikacji i utrwalenia. Te limity ograniczają
pracę sekwencyjną bez zmiany dopuszczania kopii zapasowych, stanu bieżącego ani wycofywania zmian.

W kompilacjach repozytorium Omnitron zawierających `1ffcb13c` polecenie `local-stage` zwraca
potwierdzenie instalacji natychmiast po zainstalowaniu zapieczętowanego środowiska uruchomieniowego. `local-sync`
zwraca przygotowany plan do przeglądu. Osobny proces odzyskuje tymczasowy
katalog budowania. Zachowaj tę samą wartość `OMNITRON_DEV_CACHE` podczas sprawdzania czyszczenia.

Uruchom `pnpm exec xec update local-cleanup --status`, aby zobaczyć każdy zarejestrowany
obszar roboczy, jego ostatnią próbę usunięcia oraz ewentualny błąd, lub
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`,
aby sprawdzić i wycofać nieużywane zainstalowane środowiska uruchomieniowe w
`$OMNITRON_HOME/runtime/releases/` (z ochroną 5 najnowszych wersji, ostatnio
modyfikowanych drzew oraz odwołań aktywnych, wycofywania i Docker). Po przerwaniu uruchom
`pnpm exec xec update local-cleanup`, aby wznowić pracę. Czyste lokalne commity ponownie wykorzystują
zweryfikowane zamrożone drzewo `node_modules` pod blokadą `.runtime-build.lock`, a sprawdzanie miejsca
na budowanie automatycznie wykrywa woluminy bazowe obrazów dysków macOS (podnieś dolny limit
1/64 pojemności, ograniczony do 1–8 GiB, za pomocą `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Pomocnicze podpolecenia aktualizacji Xec obejmują również `xec update revalidate`,
`xec update reattest`, `xec update deploy` i `xec update host-auto`. Worker sprawdza tożsamość
katalogu oraz blokadę budowania przed usunięciem. Zainstalowane środowisko uruchomieniowe i potwierdzenie
aktualizacji pozostają dostępne przez cały czas czyszczenia.

Przygotowanie jest operacją tylko do odczytu względem działających zadań. Jego plan wskazuje dokładne
próby tworzenia kopii zapasowych będące własnością lokalną, które zastosowanie aktualizacji może anulować. Operacje przywracania,
nieznane wyniki oraz operacje bez potwierdzonej własności lokalnej nadal blokują
dopuszczenie; nigdy nie są traktowane jako pomyślne anulowanie.

Stan zdrowia przygotowanej aplikacji pozostaje progiem akceptacji aż do końcowej
weryfikacji. Podczas `apply` gorszy stan zdrowia jest odrzucany przed dopuszczeniem lub zmianami
procesów; przejrzany plan nie jest zastępowany słabszym punktem odniesienia. Sama poprawa
zachowuje skrót. Pozostałe zmiany, w tym generacja aplikacji,
konfiguracja, role i infrastruktura, nadal wymagają dotychczasowych sprawdzeń.
Podglądy infrastruktury przy zimnym starcie walidują zachowane generacje bramek
z kopii roboczych projektów i oznaczają odmowy typowanymi kodami `issue`
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), dzięki czemu niesprawna lub niezweryfikowana usługa partnerska
jest raportowana odrębnie od samej bramki.
Nie czyni to jednak rotacji workera zgodnej z wcześniejszym planem. Zobacz
[granice implementacji i aktywacji](./backend-handoff.md#choose-the-update-mechanism).

Prywatna migawka restartu zachowuje swój pełny skrót integralności. Porównanie jej
intencji restartu wyklucza jedynie znaczniki czasu `loadedAt` projektu, więc ponowne załadowanie identycznych
definicji nie unieważnia planu. Konfiguracja, kolejność uruchamiania, środowisko,
wybory wydań oraz tożsamości właściciela i inwentarza pozostają powiązane.

Końcowa akceptacja obserwuje role, aplikacje, stan zdrowia, obserwatory źródeł, zachowane
definicje uruchamiania, Console oraz natywne kontenery w ramach jednego 15-minutowego limitu czasu.
Jawnie oczekujące uruchomienie lub obserwacja gotowości może ustabilizować się w tym
limicie. Zmieniona intencja lub obca własność powodują natychmiastową odmowę. Utracony odczyt lub
wygasła obserwacja zapisują stan `recovery-required` bez automatycznego wycofywania
potencjalnie sprawnego kandydata. Sprawdź potwierdzenie i uzgodnij kompletny
stan obsługi albo zażądaj odzyskiwania; żadna z tych operacji nie powtarza niepewnego uruchomienia.

CLI zbudowane z `af43c7e3` raportuje wygasły limit czasu w `details.timeoutMs`.
Gdy podsystem dostarczył oczekującą obserwację, `details.lastObservation`
identyfikuje jej etap, powód oraz każdy zgłoszony PID. Ten sam powód pojawia się w
`receipt.error` podczas sprawdzania aktualizacji w trybie offline. Obserwacja `console`
może wskazywać oczekującą publikację Console. Obserwacja `applications` może
wskazywać nazwę aplikacji czekającej na nową generację procesu.

Zastosowanie przejrzanego skrótu najpierw zapisuje stan `draining`. W kompilacjach zawierających
`d52ccdde` plan z `consolePublication` alokuje nowy kontener nginx,
podczas gdy bieżąca instancja Console i aplikacje obsługują ruch. Jego natywne ID, port,
konfiguracja i zamontowana kompilacja muszą być zgodne z planem. Potwierdzenie rejestruje czas
rozpoczęcia i zakończenia alokacji w `consoleAllocation.target`. Gdy stara instancja
Console zwolni swój adres, kontroler uruchamia ten sam kontener i odczytuje
jego znacznik kompilacji po HTTP. Utracona odpowiedź z Docker jest uzgadniana z zapisanym ID.

Na instancji macOS uruchamiającej `d52ccdde` demon launchd może zakończyć zatrzymywanie usługi,
podczas gdy jej oryginalny kontener nginx nadal posiada nazwę i port Console. W
takim przypadku aktualizacja zgłasza `The canonical Console belongs to another
allocation` i wstrzymuje uruchamianie aplikacji. Ten sam błąd może zablokować odzyskiwanie
w tej kompilacji. Sprawdź oryginalne ID w `plan.consolePublication.containerId`,
potwierdzenie alokacji oraz kompilację serwowaną po HTTP przed zaplanowaniem
odzyskiwania wspomaganego przez operatora. Zachowaj istniejący kontener i jego konfigurację
do czasu ustalenia tożsamości obsługującej.

Koordynator zbudowany z `d1068168` sprawdza, który kontener zajmuje
nazwę publiczną po nadzorowanym zamknięciu. Zwalnia on przejrzanego poprzednika
po jego pełnym ID Docker przed uruchomieniem wybranego kontrolera. Jeśli Docker utraci
odpowiedź, odzyskiwanie obserwuje to ID przy użyciu tego samego potwierdzenia wycofania. Inny
kontener pod nazwą publiczną blokuje operację. Ponowne sprawdzenie gotowej
alokacji zachowuje czas, w którym stała się ona gotowa po raz pierwszy.

Przy dopuszczeniu kontroler wstrzymuje nowe kopie zapasowe i może anulować nieukończone
próby wymienione w planie. Próba, która już się zakończyła, jest obserwowana bez
ponownego jej odtwarzania. Kontroler
wymaga następnie świeżego certyfikatu odzyskiwania oraz niezmienionej intencji restartu
przed zatrzymaniem jakiegokolwiek procesu. Nowa próba kopii zapasowej lub zmieniona aktywna rewizja
wymaga nowego przeglądu. Kontroler obsługujący rozgłasza
`runtimeRestartAdmissionProtocol: 1` dla tego kontraktu dopuszczenia.

Wstrzymanie przetrwa wymianę backendu: nowy kontroler odczytuje to samo natywne
potwierdzenie aktualizacji przed przywróceniem harmonogramów i dopuszczeniem efektów kopii zapasowych. Zapisane
harmonogramy są wznawiane po utrwaleniu stanu `accepted`, `rolled-back` lub `aborted`, nawet
jeśli odpowiedź CLI została utracona. W trakcie wstrzymania pojedynczy obserwator o ograniczonym zakresie ponownie sprawdza
potwierdzenie po upływie jednej sekundy. Nigdy nie czyści nieznanych roszczeń kopii zapasowych ani nie przepisuje
harmonogramów operatora. Polecenie `omnitron backup schedules` raportuje wstrzymanie; jego pole JSON
`admission` zawiera skrót/fazę aktualizacji lub powód `unconfirmed`, jeśli
dowód jest brakujący lub nieprawidłowy.

Jeśli dopuszczenie nie powiedzie się przed zamknięciem, aktualizacja zwalnia własne wstrzymanie i zapisuje
`aborted`; aplikacje działają dalej bez restartu wycofującego. Utracone potwierdzenie
zwolnienia pozostawia `draining` w potwierdzeniu. Odzyskiwanie tej fazy jedynie
zwalnia dopuszczenie tego samego planu, bez zatrzymywania ani przywracania aplikacji.
`omnitron backend status` nadal raportuje całą aktywność i blokady odzyskiwania.

Backend wycofywania musi również obsługiwać poddany przeglądowi rozruch stosów, chyba że każdy stos
ma już dokładnie ten sam zapisany przegląd zachowania infrastruktury. Zainstalowanie nowego
kandydata nie dodaje tej możliwości do poprzedniego środowiska uruchomieniowego. W przypadku starszej
instalacji najpierw sprawdź przejście wyłącznie backendu za pomocą
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Po przeglądzie i aktywacji tego przejścia przygotuj `local-sync` ponownie.
Krok obejmujący sam backend zachowuje właściciela i aplikacje; kolejny lokalny
plan obejmuje ich restart i zachowuje zaktualizowany backend na potrzeby wycofania właściciela.
Zobacz [przekazanie backendu](./backend-handoff.md), aby poznać jego zakres i kontrakt odzyskiwania.

Programowe weryfikatory importują `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` lub
`runtimeDigestRecord` z `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` zwraca funkcję sprawdzającą `assertUnchanged()` dla zweryfikowanej
migawki systemu plików (`RuntimeArtifact`). Zmieniona migawka unieważnia
dowód; nie stanowi ona trwałego upoważnienia do wykonania ani aktywacji.

## Śledzenie wdrożenia {#trace-a-deployment}

Otwórz **Projects → Deployments** i wybierz docelowy stos. Dopasuj identyfikator wydania oraz odbiorcę do śledzonej operacji. Zakończony transfer potwierdza jedynie dostarczenie. Przed zamknięciem okna sprawdź uruchomienie oraz kondycję każdej generacji.

| Etap | Polecenie i potwierdzenie |
| --- | --- |
| Budowanie | `omnitron release plan-build <project> <stack>` zapisuje definicję Pipeline dla wybranego wystawcy oraz przypiętych commitów projektu i frameworka. Przejrzyj wygenerowany plik wyjściowy przed zapisaniem. |
| Inspekcja | `omnitron pipeline show <id>` odczytuje zapisaną definicję wraz z wartościami zmiennych środowiskowych. Zachowaj te dane jako poufne. Dla pojedynczego wykonania użyj `omnitron pipeline status <runId>`. |
| Weryfikacja kopii odzyskiwania | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` weryfikuje zatrzymaną kopię PostgreSQL i MinIO na skonfigurowanych węzłach. |
| Próba migracji | `omnitron stack prepare-rehearsal <project> <stack> <release>` korzysta z przebiegu weryfikacji fizycznej. Następnie `omnitron stack rehearse-migrations <project> <stack> <release>` uruchamia zweryfikowany spis aplikacji na tej prywatnej kopii. |
| Test powrotu po zapisach | `omnitron stack plan-recovery <project> <stack> <release>` tworzy definicję powiązaną z wydaniem powrotnym, commitem sondy oraz węzłem QA. Jej krok QA uruchamia `omnitron pipeline qualify-recovery` z przypiętym weryfikatorem i danymi wejściowymi. |
| Sprawdzenie dopuszczenia | `omnitron stack check-release <project> <stack> <release>` informuje, czy cel akceptuje to wydanie. Przejrzyj blokery przed zatrzymaniem jakichkolwiek usług. |

### Odzyskiwanie utraconej odpowiedzi {#recover-a-lost-reply}

Najpierw sprawdź pierwotne uruchomienie za pomocą `omnitron pipeline reconcile <runId>`. Uzgadnianie odczytuje potwierdzenia odbioru. Sam brak odpowiedzi nie mówi, czy odbiorca zdążył już podjąć działanie.

- Dla wybranego wydania **potwierdź działające generacje** za pomocą `omnitron stack confirm-start <project> <stack>`. Podaj pierwotne `--release`, skrót `--manifest` oraz `--node-id`. Sprawdza to działające aplikacje bez uruchamiania kolejnej kopii.
- W przypadku pełnego zatrzymania **potwierdź pierwotną operację** za pomocą `omnitron stack confirm-stop <project> <stack>`. Dopasuj `--operation`, `--source-node` oraz `--source-host` do zatwierdzonego zatrzymania.
- W przypadku przerwanej aktualizacji lokalnej polecenie `omnitron runtime update resume-apps <digest> <project> <stack>` wyświetla podgląd aplikacji pominiętych po niepowodzeniu warunku wstępnego. Zweryfikuj proponowaną listę przed podaniem `--review`.

### Inspekcja przerwanej instalacji {#inspect-an-interrupted-installation}

W przypadku przerwanego etapu pasywnego użyj `omnitron fleet rollout inspect-stage-fence <node>` z kwalifikowanym inspektorem. Odpowiadające temu polecenie administratora systemu Linux to `omnitron service inspect-stage-fence`. Zachowaj wynik obserwacji oraz zweryfikuj hosta i ślady ponownego uruchomienia przed użyciem `omnitron fleet rollout recover-stage-fence` lub jego lokalnego odpowiednika `omnitron service recover-stage-fence`.

`omnitron service recover-installation` analizuje martwy instalator oraz jego dzierżawę. Wycofaj wyłącznie zweryfikowaną dzierżawę na włączonej instancji. Wewnętrzny krok `omnitron fleet retain-bundles` jest częścią kontrolowanego procesu wdrożenia. Zachowaj jego potwierdzenie wraz z uruchomieniem.

## Cykl życia demona {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Uruchamia demona w tle. Automatycznie wykrywa plik `omnitron.config.ts` w bieżącym katalogu roboczym lub dowolnym katalogu nadrzędnym.

| Opcja | Działanie |
| --- | --- |
| `-c, --config <path>` | Jawna ścieżka do `omnitron.config.ts` |
| `-p, --project <name>` | Początkowa nazwa projektu (domyślnie: wykrywana automatycznie z CWD) |
| `-f, --foreground` | Uruchamia demona podpiętego do terminala lub nadzorcy |
| `--no-infra` | Pomija tworzenie infrastruktury Docker |
| `--no-watch` | Wyłącza obserwowanie plików w całym demonie |
| `--master` | Pierwsze uruchomienie: konfiguruje jako węzeł master w klastrze |
| `--slave [host:port]` | Pierwsze uruchomienie: konfiguruje jako węzeł slave; opcjonalny adres mastera |
| `--webapp` / `--no-webapp` | Przełącza automatyczne uruchamianie interfejsu konsoli |

Uruchomienie na pierwszym planie przekazuje sterowanie do cyklu życia demona, a nie do procedury zakończenia CLI. Po inicjalizacji proces nadal obsługuje żądania RPC; Titan zarządza jego zamykaniem. Jeśli demon już działa, kolejne wywołanie `up --foreground` zgłasza ten stan i kończy działanie bez uruchamiania drugiego kontrolera.

### `omnitron down` {#omnitron-down}

Zatrzymuje demona — łagodnie zatrzymuje każdy zarządzany projekt, stos oraz kontener infrastruktury należący do tej samodzielnej instalacji. Obsługuje globalną flagę `--json` i kończy działanie kodem niezerowym, jeśli zatrzymanie się nie powiedzie lub nie można połączyć się z demonem.

### `omnitron release preflight` {#omnitron-release-preflight}

Sprawdza dostępność narzędzi budowania, skonfigurowaną pojemność builderów, aktywne i zakolejkowane zadania oraz obsługę publikacji we wspólnym magazynie. Obsługuje `--json` na potrzeby bramek CI lub potoków.

### `omnitron release builds [project]` {#omnitron-release-builds}

Wyświetla listę zadań budowania kontrolera, opcjonalnie ograniczoną do pojedynczego skonfigurowanego `[project]`. Obsługuje `--json` dla klientów agentowych lub CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Odczytuje pojedyncze zadanie budowania po identyfikatorze, w tym jego bramki, postęp i ostatni błąd. Przekaż `--follow`, aby obserwować przejścia między fazami aż do zakończenia zadania; obsługuje `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Anuluje jedno zakolejkowane lub wykonywane zadanie budowania po identyfikatorze, nie naruszając slotów zajętych przez inne projekty. Obsługuje `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Odczytuje decyzję o dopuszczeniu wdrożenia dla stosu lokalnego lub zdalnego przy użyciu tej samej metody tylko do odczytu co okno wdrożenia w Console. Obsługuje `--json` i kończy kodem niezerowym w razie odmowy.

| Opcja | Działanie |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: analizuje restart aplikacji przy zachowaniu tego samego właściciela (owner) i dotychczasowych kontenerów |
| `--add-application <name>` | W połączeniu z `--infrastructure preserve` analizuje dodanie jednej niezależnej aplikacji (bez zależności startowych ani migracji) u odbiorcy obsługującego `stoppedStackReconciliation` |
| `--return-expansion <digest>` | W połączeniu z `--infrastructure preserve` oraz `--deployment-review` analizuje wycofanie się z rozszerzenia o pojedynczą aplikację |
| `--prepared <digest>` | Ponownie sprawdza dokładne przygotowane źródło zastępcze |
| `--recovery-release <id>` | Analizuje wydanie powrotne zakwalifikowane do zapisów na zmigrowanym schemacie |
| `--recovery-run <uuid>` | Natywny identyfikator uruchomienia kwalifikacyjnego dla wydania odzyskiwania |
| `--recovery-probe <commit>` | Pełny commit Git zakwalifikowanej sondy odzyskiwania aplikacji |
| `--first-write` | Sprawdza nadzorowane aplikacje oraz dopuszczenie pierwszego zapisu dla migracji addytywnej |
| `--verify-run <uuid>` | Ponownie odczytuje natywną zamkniętą kopię fizyczną podczas inspekcji pierwszego zapisu |

### `omnitron ping` {#omnitron-ping}

Sprawdza, czy demon odpowiada na swoim gnieździe. Kod wyjścia `0` oznacza, że jest osiągalny; kod niezerowy oznacza, że demon jest wyłączony lub nieosiągalny. Obsługuje `--json`.

### `omnitron kill` {#omnitron-kill}

Wymusza zabicie lokalnego procesu demona, gdy `omnitron down` nie odpowiada. Nie wykonuje łagodnego wygaszania aplikacji; po użyciu sprawdź działające procesy i potwierdzenia właściciela (owner).

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Dodaje procesy platformy pod nadzór systemu operacyjnego. W trybie rezydentnym właściciel (owner) utrzymuje działanie aplikacji, podczas gdy niezależny guardian nadzoruje backend. W trybie sprzężonym demon jest także właścicielem procesów aplikacji, więc jego awaria może je przerwać. Nadzór systemu operacyjnego oraz nadzór aplikacji mają rozdzielone zakresy odpowiedzialności.

| Polecenie | Działanie |
| --- | --- |
| `omnitron service install` | Konfiguruje nadzór systemu operacyjnego; tryb rezydentny wymaga zatrzymanego backendu i właściciela |
| `omnitron service install --prepare` | Przygotowuje niezależne definicje usług owner/backend bez zatrzymywania procesów |
| `omnitron service install --prepare --owner-runtime <sha256>` | Przygotowuje zainstalowaną wersję owner oddzielnie od wybranego komponentu guardian/backend |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Dedykowane konto usługi Linux publikuje zweryfikowany rekord nadzoru i zachowuje poprzednika. |
| `omnitron service system-pair <action>` | Administrator hosta przegląda, instaluje lub uruchamia dedykowaną parę systemd. Instalacja i uruchomienie wymagają dokładnego zatwierdzenia przeglądu. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Odczytuje oba zachowane podglądy środowiska wykonawczego w ramach dedykowanej tożsamości usługi Linux. |
| `omnitron service system-transition <operation>` | Nadzoruje zatwierdzoną zmianę stanu pary systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`); `--recovery-review` przyjmuje również skrót SHA-256 poprzedniego pliku `prepared.json` podczas zastępowania niezgodnego, odrzuconego operatora bezpośredniego. |
| `omnitron service uninstall` | Zatrzymuje nadzorowanego demona i usuwa usługę |
| `omnitron service status` | Informuje, czy system operacyjny sprawuje nadzór i jaki stan raportuje |

Domyślnie przygotowanie przypisuje obie role do wybranego zaplombowanego środowiska wykonawczego. Opcja `--owner-runtime` wybiera inny, już zainstalowany i zweryfikowany komponent owner na podstawie pełnego skrótu SHA-256. Jego natywny plik wykonywalny oraz zadeklarowane możliwości muszą spełniać wymagania wybranego backendu. Instalację przeprowadza się po zatwierdzonym zatrzymaniu, z użyciem tego samego skrótu owner, skrótu wybranego backendu oraz zakresu usługi. Powtórz `service install --prepare` po zatrzymaniu usług, aby sprawdzić inne zainstalowane role. Zapisany plan musi nadal należeć do tej samej instancji, katalogu uruchomieniowego, zakresu i usług natywnych; jego zwalidowane prywatne środowisko zostaje zachowane dokładnie, włącznie z sekretami nieobecnymi w bieżącej powłoce. Nieprawidłowe zapisane rekordy powodują odrzucenie przygotowania. Instalacja egzekwuje ścisłe dopasowanie ról pod blokadą operacji środowiska wykonawczego oraz wymaga zatrzymanych procesów i wygaszonych usług natywnych; sam brak pliku PID nie wystarcza. Polecenie nie zatrzymuje usług, nie wybiera wersji zapasowej ani nie aktualizuje automatycznie możliwości starszego komponentu owner. Aktualizacje samego backendu korzystają z `backend upgrade` i zachowują bieżącego właściciela.

| Platforma | Zakres (`--scope user\|system`) | Zapisywane pliki |
| --- | --- | --- |
| macOS | `user` (domyślnie dla master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` w trybie rezydentnym) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` w trybie rezydentnym) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` w trybie rezydentnym) |
| Linux | `system` (domyślnie dla slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` w trybie rezydentnym) |

**Restart następuje wyłącznie po awarii**, dzięki czemu `up` i `down` zachowują swoje dotychczasowe znaczenie. Łagodne `omnitron down` kończy pracę kodem 0 i pozostawia usługę zatrzymaną; awaria lub `SIGKILL` powoduje nieprawidłowe zakończenie i ponowne uruchomienie (`KeepAlive={SuccessfulExit:false}` w launchd, `Restart=on-failure` w systemd). Instalacja usługi nie odbiera możliwości używania `down`.

W trybie sprzężonym nadzorca uruchamia ten sam plik `daemon-entry.js`, który rozwidla (forkuje) `omnitron up` — jedna ścieżka kodu demona z dwoma mechanizmami uruchamiającymi — a ten punkt wejścia utrzymuje strażnika PID pojedynczej instancji, dzięki czemu oba nigdy nie zwiążą się równocześnie.

## SDK deweloperskie {#development-sdk}

Od wersji Omnitron 0.4.9 uruchomienie lub ponowne uruchomienie aplikacji źródłowej
odświeża przed startem jej istniejące konteksty esbuild. Naprawiona instalacja pakietu
jest rozwiązywana ponownie, nawet jeśli pliki źródłowe aplikacji nie uległy zmianie.
CLI oraz RPC zgłaszają powodzenie wyłącznie dla aplikacji potwierdzonych jako działające
online; przed ponowną próbą sprawdź nieudane lub trwające uruchomienie.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron sdk init` | Przygotowuje hook pnpm przestrzeni roboczej konsumenta oraz plik blokady dystrybucji |
| `omnitron sdk dev [checkout]` | Wybiera lokalne SDK i obserwuje je; `--stack <name>` włącza odświeżanie obserwowanych aplikacji lokalnych; `--reuse-only <digest>` ponownie wykorzystuje zweryfikowaną kompilację bez przebudowywania |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Buduje SDK, uruchamia zatrzymane lokalne drzewo robocze na zweryfikowanej infrastrukturze i kontynuuje obserwację. Dodaj `--no-watch`, aby wykonać pojedyncze uruchomienie. |
| `omnitron sdk status [--stack <name>] [--explain]` | Weryfikuje importy i wyświetla aktywne źródło. Dla stosu porównuje jego artefakty wyjściowe SDK oraz bieżące generacje właściciela z zapisanymi potwierdzeniami odświeżenia. `--explain` uruchamia diagnostykę offline lokalnych metadanych rejestru, rewizji/drzewa kopii roboczej, pliku blokady i danych wejściowych, rozwiązanych wersji SDK oraz `previous.identity` (`device-changed-without-uuid`; nowe potwierdzenia w systemie macOS wiążą UUID woluminu APFS + i-węzeł) bez kontaktowania się z właścicielem (`admission: "not-checked"`). Obsługuje globalną flagę `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Potwierdza jedno świeże uruchomienie `preserve` (lub zmianę ograniczoną do zadeklarowanych plików `staticCheckoutFiles`) na niezmienionym, zaakceptowanym SDK z rejestru bez naruszania pozostałych stosów. Akceptuje pełne identyfikatory commitów konsumenta pisane małymi literami w formacie SHA-1 (40 znaków szesnastkowych) lub SHA-256 (64 znaki szesnastkowe), zgodne z formatem obiektów repozytorium. |
| `omnitron sdk prepare [checkout] --check` | Sprawdza, czy kolejny wybór deweloperski wymaga migawki odzyskiwania. Pomiń `--check`, aby zachować ją podczas gdy konsumenci obsługują ruch. |
| `omnitron sdk reconcile --stack <name> --check` | Sprawdza zapisane uruchomienie SDK względem właściciela. Pomiń `--check`, aby potwierdzić zaakceptowane uruchomienie. |
| `omnitron sdk adopt --stack <name> --check` | Przy zatrzymanych konsumentach dokonuje przeglądu bieżących plików. `--review <digest>` akceptuje sprawdzony stan i zachowuje wcześniejszą niepewną próbę w historii. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Przywraca lub przygotowuje sprawdzone przejście zamrożonego SDK z rejestru z jawnymi artefaktami wycofania (weryfikując pełne identyfikatory obiektów konsumenta SHA-1/SHA-256; przy pierwszym przejściu bez wcześniejszego potwierdzenia SDK może zachować dokładnie jedną zatwierdzoną łatkę `@omnitron-dev/prism` do wycofania pod `plan.before.rollbackPatch`; ustaw `OMNITRON_SDK_INSPECTION_PNPM` na bezwzględną ścieżkę pliku binarnego pnpm podczas inspekcji równorzędnego projektu lokalnego przypinającego inną wersję pnpm) |
| `omnitron sdk vendored` | Przywraca zatwierdzone archiwa SDK oraz weryfikuje integralność ich pliku blokady, zainstalowane pliki i pakiety przechodnie |
| `omnitron sdk recover [--stack <name>]` | Przywraca zachowane bajty SDK oraz powiązania zależności bez ponownego budowania ani instalowania |

Każde polecenie akceptuje flagę `--project-dir <path>`. Wybór deweloperski ma charakter
lokalny dla danej maszyny. Proces obserwujący działa na pierwszym planie w ramach `sdk dev`;
zapisanie wyboru nie tworzy obserwatora w tle. Pozostaw to polecenie uruchomione lub wznów
je po zakończeniu.

`recover` wymaga zachowanego przejścia ze zweryfikowaną własnością plików oraz zatrzymanych
aplikacji źródłowych. Z flagą `--stack` sprawdza również wskazany stos lokalny. Polecenie
odmawia nadpisania niepowiązanych zmian ani artefaktów wyjściowych, których własność nie
została zapisana przed przerwanym budowaniem lub instalacją. Odzyskiwanie przywraca bajty
oraz powiązania; nie uruchamia ponownie aplikacji ani nie poświadcza ich gotowości. Przed
wznowieniem pracy sprawdź `sdk status` oraz zweryfikowany stan stosu.

Od wersji Omnitron 0.4.9 polecenie `sdk status` weryfikuje również bieżące dane wejściowe
kompilacji Turbo, natywnego producenta Node oraz skróty wyjściowe. Zgłasza aktualną
kompilację wyłącznie wtedy, gdy pasują one do zapisanego punktu kontrolnego kompilacji.
Zmienione źródła lub zależności, niekompletna kompilacja albo starszy punkt kontrolny
wymagają przebudowania za pomocą `sdk dev`; inspekcja nigdy nie instaluje, nie buduje
ani nie uruchamia ponownie aplikacji.

W przypadku stosu działającego na potwierdzonej instalacji SDK z rejestru polecenie
`sdk status --stack` weryfikuje także nowe generacje aplikacji utworzone przez łańcuch
zaakceptowanych aktualizacji środowiska wykonawczego `local-sync` (z użyciem linii bazowej
tylko do odczytu `registrySdk`, dołączanej przez `runtime update prepare`, gdy dowiązana
ścieżka `registeredPath` wskazuje fizyczny katalog `root`, a obsługujące generacje,
identyfikator właściciela, zachowany identyfikator zatrzymania oraz inwentarz są spójne
na etapach przygotowania, dopuszczenia, przywrócenia i akceptacji). `registrySdk` stanowi
wyłącznie dowód bazowy dla `sdk status --stack` — nigdy nie modyfikuje potwierdzeń instalacji
ani nie autoryzuje wyboru SDK, odzyskiwania, uzgadniania czy migracji, a także nie może
zostać wystawiony przez przerwany plan, wycofanie, zwykłe zatrzymanie/uruchomienie,
`preservationRenewal` ani zmienioną kopię roboczą. Podczas zachowywania SDK wiersze postępu
raportują ukończone zwykłe pliki, dowiązania symboliczne oraz logiczne MiB co najwyżej raz
na 2 sekundy (oraz jednokrotnie na etapie `verify`).

Obserwowanie SDK wykorzystuje Xec Loader do monitorowania systemu plików. Od wersji Omnitron 0.4.9 obserwowane katalogi i pliki współdzielone podążają za grafem zadań Turbo; dane wejściowe Turbo decydują o tym, czy zmiana wymaga kompilacji. Deklaruj dane wejściowe kompilacji w Turbo, w tym generatory i współdzieloną konfigurację. Nieobsługiwane lub nieograniczone katalogi główne obserwacji powodują jawny błąd. Zapisy atomowe są wykrywane, zmiany są scalane, a edycje dokonane w trakcie kompilacji są przetwarzane po jej zakończeniu. Wygenerowane artefakty wyjściowe oraz zainstalowane zależności nie wywołują pętli ponownego budowania. Anulowanie zamyka obserwatory i czeka na zakończenie aktywnej kompilacji.
Zobacz [lokalne programowanie SDK i wdrożenia z rejestru](./releases.md#local-sdk-development-and-registry-deployments).

## Zarządzanie projektami {#project-management}

*Projekt* to jedno repozytorium z wieloma nazwanymi stosami. Dodaj repozytorium do rejestru
jednokrotnie; konfiguracje w podkatalogach dostarczają stosy do tego właściciela. Zobacz
[projekty i stosy](./projects.md), aby poznać zasady kompozycji i bezpiecznej konsolidacji.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron project add <name> <path>` | Dodaje repozytorium do rejestru jednokrotnie |
| `omnitron project configuration list <project>` | Wyświetla listę posiadanych źródeł konfiguracji |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importuje każdy stos źródłowy; opcjonalna flaga `--registration` zachowuje starszą przestrzeń nazw |
| `omnitron project configuration detach <project> <name>` | Przywraca zaimportowane źródło jako samodzielny wpis w rejestrze bez ponownego uruchamiania aplikacji |
| `omnitron project topology` (opcjonalny projekt, `--stack <name>`) | Skonfigurowane zależności i ostrzeżenia o pokryciu; obsługuje globalną flagę `--json` |
| `omnitron project list` (alias `proj list`) | Wyświetla listę projektów w rejestrze |
| `omnitron project remove <name>` | Usuwa projekt z rejestru (nie usuwa plików) |
| `omnitron project scan` | Skanuje punkty startowe aplikacji i raportuje ich wymagania infrastrukturalne |

Aliasy: `omnitron proj` działa tak samo jak `omnitron project`.

## Obsługa stosów {#stack-management}

*Stos* (*stack*) to nazwane środowisko w ramach projektu (typowe
wartości: `dev`, `staging`, `prod`). Stosy zawężają wdrożenia oraz
infrastrukturę do wybranego podzbioru aplikacji projektu.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Wszystkie stosy we wszystkich projektach (filtrowanie za pomocą `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tworzy nowy stos (`-t, --type local\|remote\|cluster`, domyślnie `local`; `-a, --apps` — nazwy rozdzielone przecinkami lub `all`, domyślnie `all`) |
| `omnitron stack delete <project> <stack>` | Usuwa stos |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status poszczególnych aplikacji w ramach stosu (oraz opcjonalne oczekiwanie na potwierdzenie zdalnego wdrożenia) |
| `omnitron stack progress <project> [stack]` | Najnowsza obserwacja zdalnego transferu w podziale na stos, węzeł i aplikację, wraz z identyfikatorem operacji oraz ewentualnym identyfikatorem wydania |
| `omnitron stack diagnose <project> <stack>` | Weryfikacja wymagań wstępnych w trybie tylko do odczytu oraz planowane zmiany przed uruchomieniem |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Podgląd administratora lub potwierdzenie [obserwacji zachowanych kontenerów](#revalidate-local) (`--checkout-restart` stanowi pomost dla wcześniejszego lokalnego backendu sprzed obsługi odzyskiwania po restarcie bramy z katalogu roboczego). Pozostawia aplikacje zatrzymane lub uruchomione w zastanym stanie. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Podgląd administratora lub potwierdzenie [przeładowania modułu Lua lokalnej bramy](#reload-local-gateway) na działającym lokalnym stosie z drzewa roboczego z zachowanymi kontenerami (`--revalidate` wykonuje sprawdzenie po restarcie Dockera). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Przegląd zmiany lokalnej bramy po zimnym starcie bez uruchamiania aplikacji.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Pobiera brakujące wydanie ze skonfigurowanego magazynu, sprawdza warunki dopuszczenia celu i przygotowuje archiwa na stosie lokalnym lub zdalnym |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Uruchamia stos. Jawnie wskazane wydanie staje się trwałym wyborem lokalnym i jest ponownie używane przy kolejnych uruchomieniach. Z opcją `--infrastructure preserve` flagi `--add-application` / `--return-expansion` stosują lub cofają rozszerzenie o pojedynczą aplikację. |
| `omnitron stack start <project> <stack> --working-tree` | Uruchamia zatrzymany stos lokalny z jego przypisanego kodu źródłowego i czyści wybór wydania. Stosy obsługujące wyłącznie wydania odrzucają tę opcję. |
| `omnitron stack resume <project> <stack>` | Wznawia zachowane wydanie na węzłach po potwierdzonym zatrzymaniu klastra. Wyniki częściowe i niepotwierdzone kończą się niezerowym kodem wyjścia. Poszczególne węzły można sprawdzić w wyjściu `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Sprawdza każdy cel za pomocą `--dry-run`. Domyślnie zatrzymuje aplikacje i kontenery, zachowując wolumeny. Dodanie `--keep-infrastructure` zatrzymuje aplikacje przy jednoczesnym zachowaniu kontenerów i ich własności. Do wykonania należy użyć tego samego trybu i skrótu. |
| `omnitron stack runtime <project> <stack>` | Wyświetla szczegóły środowiska uruchomieniowego (kontenery, porty) |

Zatrzymanie serwisowe samych aplikacji wyłącza również automatyczne wznawianie aplikacji
oraz zachowuje wybrane wydanie. Restart backendu lub procesu nadrzędnego nie uruchamia ich
ponownie — wymagane jest jawne polecenie `stack start`. Oba tryby zatrzymania współdzielą
te same uprawnienia, weryfikację, barierę wykonania oraz potwierdzenia dla poszczególnych węzłów.
Starszy węzeł zdalny, który nie potrafi potwierdzić zachowania stanu, blokuje etap przygotowania
zamiast otrzymywać destrukcyjną operację awaryjną.
Zobacz [potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops).

### Po lokalnym restarcie Dockera {#revalidate-local}

Jeśli te same kontenery znów są w dobrej kondycji, ale zmieniła się ich
zaobserwowana generacja, administrator może zweryfikować dowody na działającym
backendzie. Wymaga to zapisanego stosu lokalnego, który jest właścicielem swojej
infrastruktury, zachowanej alokacji oraz istniejącego zatwierdzenia uruchomienia
w trybie zachowania infrastruktury.

```bash
omnitron --json stack revalidate sample dev
```

Porównaj projekt, stos, identyfikatory kontenerów oraz zmiany widoczne w podglądzie.
Sprawdź `data.launch` przed podjęciem decyzji o potwierdzeniu.

| Co się zmieniło? | `data.launch` | Skutek potwierdzenia |
| --- | --- | --- |
| Zatwierdzenie nadal pasuje | `unchanged` | Zapisane zatwierdzenie uruchomienia pozostaje aktualne. |
| Różni się wyłącznie obserwacja natywna | `renew` | Omnitron odnawia zatwierdzenie na podstawie tej obserwacji. |
| Poprzedniego uruchomienia nie można odtworzyć z nowych dowodów | `separate-review-required` | Monitoring otrzymuje nową obserwację. Zapisane uruchomienie pozostaje bez zmian. |

Jeśli uruchomienie wymaga osobnego przeglądu, sprawdź je poleceniem
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Aby potwierdzić, przekaż dokładny skrót `data.digest` do polecenia
`omnitron stack revalidate sample dev --review <digest>`. Sprawdza ono
kontenery ponownie. Kontener zastępczy albo zmieniony właściciel, konfiguracja
lub powiązanie ruchu przychodzącego blokują potwierdzenie. Żaden z tych kroków
nie uruchamia aplikacji, nie aprowizuje kontenerów, nie wybiera wydania ani nie
uruchamia migracji.

### Przeładowanie modułu Lua lokalnej bramy {#reload-local-gateway}

Na działającym, niezależnie posiadanym lokalnym stosie z drzewa roboczego z zachowanym
kontenerem bramy administrator może przejrzeć i przeładować pojedynczy istniejący
plik `lua/*.lua` (tryb `0644`) zmieniony między dwoma różnymi 40-znakowymi
commitami Git, bez zatrzymywania aplikacji i bez zastępowania kontenera.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Podgląd odczytuje oba commity z lokalnych obiektów Git, weryfikuje, czy HEAD,
indeks Git oraz bieżące zamontowane pliki są zgodne z `--to`, sprawdza cztery
montowania bramy w trybie tylko do odczytu (`nginx.conf`, `docker-entrypoint.sh`,
`maintenance.html`, `lua`) i zwraca `operation: "reload"` (lub `"adopt"`, gdy
wcześniej potwierdzone przeładowanie oczekuje jedynie na uzgodnienie przez monitor)
wraz z 64-znakowym skrótem SHA-256 `digest`. Potwierdź za pomocą `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Przeładowanie testuje konfigurację OpenResty, zapisuje prywatne potwierdzenie intencji w
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, wysyła jeden sygnał `HUP`,
czeka na uruchomienie zastępczych procesów roboczych w ramach tego samego procesu głównego
oraz odnawia zapisane zatwierdzenie uruchomienia tylko wtedy, gdy `launch` ma wartość `renew`.
Jeśli potwierdzenie RPC zostanie utracone podczas zatwierdzania, CLI kończy działanie
niezerowym kodem z `outcome: "unknown"` i nie ponawia próby automatycznie; przed podjęciem
kolejnej akcji sprawdź stan stosu i wygeneruj podgląd ponownie.

W przypadku wyłączonego stosu lokalnego użyj `--retained-stop <uuid>` z bieżącym ukończonym zatrzymaniem `--keep-infrastructure` (zimne zatrzymanie bramy, w którym nie działa żaden aktywny monitor infrastruktury, ustawia `coldGateway: true` w `stack stop --keep-infrastructure --dry-run` i wymaga niezależnego potwierdzenia inwentarza oraz jawnego `--review <digest>`, zapisując `retainedGatewaySha256`). Opcje `--revalidate` oraz `--retained-stop` wzajemnie się wykluczają, a `--retained-stop` musi być identyfikatorem UUID v4 zapisanym małymi literami. Sprawdź każdy zachowany identyfikator kontenera, czas uruchomienia oraz skrót Lua. Podczas dodawania `--review <digest>` zachowaj te same commity i UUID zatrzymania. Podgląd i potwierdzenie raportują `savedStart: null` oraz `launch: "separate-review-required"`. Aplikacje pozostają zatrzymane. Potwierdzenie bramy nie autoryzuje SDK, kopii zapasowej ani migracji bazy danych.

### Ponowne uruchomienie z zachowaną infrastrukturą {#restart-with-preserved-infrastructure}

W przypadku zachowanego wydania sprawdź uruchomienie z zachowaniem infrastruktury przed wykonaniem:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Po zweryfikowanym zatrzymaniu użyj zwróconego skrótu dla tego konkretnego uruchomienia:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Uruchomienie z zachowaniem infrastruktury ponownie weryfikuje dopuszczenie wydania oraz natywne dowody infrastruktury.
Pomija aprowizację, konfigurację początkową, migracje, wysyłanie plików statycznych oraz aprowizację
środowiska; jakakolwiek niezgodność powoduje odrzucenie uruchomienia. Zmiana środowiska uruchomieniowego
lub ścieżki instalacji może unieważnić wcześniejszy skrót, wymagając ponownego przeglądu.

Polecenie `stack stop --keep-infrastructure` trwale wybiera politykę zachowania infrastruktury. Zwykłe
uruchomienie ani autostart nie mogą po cichu zastąpić jej uzgadnianiem. Jawna opcja
`--infrastructure reconcile` stanowi odrębnie weryfikowaną operację aprowizacji, konfiguracji oraz
migracji. Granicę odpowiedzialności opisano w sekcji [własność infrastruktury](./infrastructure.md#infrastructure-ownership).

Przed pierwszym uruchomieniem lub po zmianie środowiska:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Ten sam raport jest widoczny w Console w sekcji **Stacks → Diagnose**. Dane JSON zawierają pola
`checkedAt`, `durationMs`, `status`, ustrukturyzowane `checks` oraz jawne pokrycie `deferred`.
Kod wyjścia `0` oznacza, że wymagania wstępne zostały spełnione, ewentualnie z planowanym
utworzeniem lub pobraniem zasobów; `1` oznacza wykrycie blokad; `2` oznacza niekompletne dowody
lub niepowodzenie żądania. Pomyślne sprawdzenie wymagań wstępnych nie potwierdza poprawności
migracji bazy danych ani uruchomienia aplikacji. Nie są wykonywane żadne operacje aprowizacji ani migracji.

Lokalne sprawdzenia Dockera obejmują zadeklarowaną własność kontenerów, zmiany specyfikacji,
stan kondycji, dostępność obrazów i nazwanych wolumenów, montowania powiązań oraz konflikty portów hosta.
Sprawdzenia zdalnych hostów docelowych pozostają jawnie niekompletne; uzupełniających dowodów dostarczają
polecenia `infra inspect` oraz `node check`. Konfiguracja projektu odpowiada konfiguracji załadowanej
przez demona — po edycji plików konfiguracyjnych projektu należy ją przeładować.

### Przenoszenie zatrzymanego stosu na zweryfikowany węzeł {#move-a-stopped-stack}

| Polecenie | Co ustala |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Przechwytuje przenośne deklaracje wdrożenia na zakwalifikowanej maszynie budującej. |
| `omnitron stack review-host-bindings <project> <stack>` | Odczytuje publiczną konfigurację hosta oraz skróty jednostek dla wydania i odbiorcy. |
| `omnitron host-config attest <profile>` i `omnitron host-config receive <ticket>` | Poświadcza zainstalowaną konfigurację prywatną i autoryzuje krótkotrwałą pasywną instalację na odbiorcy z systemem Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instaluje zweryfikowane konfiguracje hosta przy użyciu biletu odbiorcy. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Sprawdza wydane subadresy sieci głównej Monero względem portfela przy użyciu solonych odcisków odczytywanych ze standardowego wejścia. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Weryfikuje wydanie i odbiorcę zatrzymanego stosu. Przekazanie zwróconego skrótu do `--review` zapisuje to rozmieszczenie (uruchomienia należy potwierdzić za pomocą `stack confirm-start --journal-run <ids...>`). |

Decyzja o rozmieszczeniu wskazuje docelowe miejsce uruchomienia. Po starcie zweryfikuj kondycję środowiska uruchomieniowego oraz dane aplikacji. [Cykl życia wydania](./releases.md)

## Cykl życia aplikacji {#app-lifecycle}

Polecenie `omnitron watch` steruje obserwowaniem źródeł jednej aplikacji. Użyj `omnitron watch status <app>`, aby sprawdzić stan jej rejestracji (wyświetla `Source build <state> · attempt <N> · accepted <N|none>`, jeśli jest obecna), `omnitron watch suspend <app>`, aby wstrzymać obserwowanie na czas działania procesu, oraz `omnitron watch resume <app> <receipt>`, aby przywrócić rejestrację dla przyszłych zmian.

Polecenia te przyjmują argument `[app]`. Bez podania aplikacji działają
na **wszystkich** zarządzanych aplikacjach.

Polecenia `start`, `stop` i `restart` generują wyłącznie wyjście tekstowe i odrzucają flagę `--json` oraz zmienną `OMNITRON_OUTPUT=json` przed rozpoczęciem akcji. Użyj `omnitron list --json`, aby uzyskać ustrukturyzowany obraz wynikowego stanu aplikacji.

| Polecenie | Efekt |
| --------- | ----- |
| `omnitron start [app]` | Uruchamia wskazaną aplikację za pośrednictwem działającego demona. Uruchomienie całej floty może także wystartować zatrzymanego demona. |
| `omnitron stop [app] [-f]` | Zatrzymuje wybrane aplikacje. Przekaż `--force`, aby zażądać wymuszonego zatrzymania. |
| `omnitron restart [app]` | Zatrzymanie + uruchomienie |
| `omnitron reload [app]` | Przeładowuje nadzorowane procesy potomne sekwencyjnie dla wskazanej aplikacji bootstrapowej, zatrzymując się przy pierwszym błędzie procesu potomnego, zmianie tożsamości lub 30-sekundowym przekroczeniu limitu czasu kontroli kondycji. Aplikacje klasyczne są restartowane. Bieżące polecenie zbiorcze wywołuje pełny restart. |

Użyj pełnej nazwy aplikacji, takiej jak `omnitron start project/test/api` lub `omnitron stop project/test/api`, aby ograniczyć żądanie do jednej grupy procesów. Istniejąca aplikacja korzysta ze swojej definicji uruchomienia zapisanej w rejestrze, również po przeładowaniu projektu. Krótka nazwa współdzielona przez dwa stosy wymaga od operatora wskazania pełnej nazwy. Gdy brakuje uchwytu w rejestrze, `start` i `restart` akceptują deklarację z pasującego projektu i stosu. Jeśli uruchomienie wskazanej aplikacji nie może połączyć się z demonem, kończy się błędem. Uruchomienie demona za pomocą `omnitron up` może również uruchomić skonfigurowane dla niego stosy. Użyj `omnitron stop all`, aby zaadresować każdą zarządzaną aplikację. Operacje te wymagają responsywnego demona. Po komunikacie o niedostępności demona lub zerwaniu połączenia zawsze potwierdź obserwowany stan aplikacji za pomocą `omnitron list --json`, zamiast ponawiać próbę na ślepo. Użyj `omnitron down`, aby jawnie zamknąć demona.

Polecenie `stop` dla konkretnej nazwy steruje bieżącą grupą procesów; **nie** utrwala ono wykluczenia aplikacji we włączonym stosie. Późniejsze uruchomienie stosu lub odzyskiwanie po rozruchu może ponownie uruchomić tę aplikację. Nie traktuj potwierdzenia udanego zatrzymania jako gwarancji, że port lub tożsamość obciążenia pozostaną dostępne dla zamiennika. `stack stop` zapisuje trwałą intencję dla **całego stosu**; nie zastępuje ono wykluczenia jednej aplikacji przy jednoczesnym utrzymaniu aktywności jej aplikacji siostrzanych. [Kontrakt właściciela o ograniczonym zakresie](./backend-handoff.md#owner-compatibility) zapewnia barierę niższego poziomu, ale publiczny cykl życia poszczególnych aplikacji nie udostępnia jeszcze tej gwarancji.

## Informacje {#information}

| Polecenie | Efekt |
| --------- | ----- |
| `omnitron list` (alias `ls`) | Jeden wiersz na aplikację, a następnie po jednym na każdy proces topologii |
| `omnitron status` | Przegląd całego demona (aplikacje, czas działania, lider, infrastruktura) |
| `omnitron config [--json]` | Wypisuje rozwiązaną konfigurację ekosystemu |
| `omnitron init [--force]` | Zapisuje projekt startowy w bieżącym katalogu. Nadpisanie istniejącej konfiguracji wymaga potwierdzenia lub jawnego podania `--force`. |
| `omnitron init --existing --check` | Wyświetla podgląd deklaracji frameworków i konfiguracji dla istniejącego pakietu lub przestrzeni roboczej. |
| `omnitron init --existing` | Zapisuje pustą konfigurację aplikacji i stosu na potrzeby rejestracji. |

Anulowanie monitu o nadpisanie za pomocą Ctrl+C zachowuje istniejącą konfigurację i kończy działanie z kodem wyjścia `130`. Nieinteraktywne zastąpienie wymaga flagi `--force`. Od wersji Omnitron 0.4.15 flagi `--automation`, `--database` i `--service` pozwalają wybrać niezależne możliwości dla nowego [projektu startowego](./projects.md#choose-a-project). W przypadku istniejących przestrzeni roboczych postępuj zgodnie z [przewodnikiem rejestracji](./projects.md#bring-an-existing-project).

**Odczytywanie wierszy potomnych w `omnitron list`.** Każdy wcięty wiersz odpowiada jednemu wpisowi w topologii procesów aplikacji, a dwie z jego kolumn przekazują informację, której nie da się wyrazić pojedynczą liczbą.

Wpis puli — czyli taki, który deklaruje `instances > 1` — uruchamia kilka procesów, a wiersz wyświetla jeden z ich identyfikatorów PID, dlatego podaje również bieżącą liczbę aktywnych workerów: `transform (worker) ×2`. Gdy liczba ta odbiega od zadeklarowanej w topologii, jest wyświetlana na żółto jako `×1/2`; polecenie `doctor` zgłasza to samo odchylenie jako wykryty problem.

Kolumna `RST` wyświetla `-`, a nie `0`, gdy nic nie zlicza restartów dla danego wiersza. Nadzorca prowadzi licznik restartów dla każdego procesu potomnego, a pula nie jest procesem potomnym nadzorcy, więc w wierszu puli rzetelną informacją jest to, że restarty nie są śledzone. Wartość `0` sprawiłaby, że „nigdy nie restartowany” i „niezliczany” wyglądałyby identycznie.

Kolumna `UPTIME` oznacza czas działania procesu, którego PID jest wyświetlany w wierszu — a nie całej aplikacji. Proces potomny zrestartowany godzinę temu w ramach aplikacji działającej od tygodnia będzie miał wartość jednej godziny.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Polecenie korzysta z tych samych ograniczonych kolektorów co widok **System** w Console. Wskazany węzeł jest odpytywany przez uwierzytelnioną sieć mesh. Wyjście JSON zawiera cel, czasy zbierania danych, kompletność oraz pełną migawkę. Sprawdź `snapshot.unanswered` pod kątem błędów poszczególnych kolektorów. Kod wyjścia 1 oznacza niedostępny, nieaktualny lub częściowy odczyt albo zegar hosta wysunięty zbyt daleko w przyszłość. JSON nadal zawiera wszystkie pomyślnie zebrane pomiary.

Uruchomienie stosu również udostępnia swój wynik w formacie JSON. Wartość `outcome: "confirmed"` wymaga działającego stosu, wszystkich zgłoszonych aplikacji w trybie online oraz braku brakującej infrastruktury lub węzłów. Odpowiedź częściowa zawiera zasoby objęte problemem i ustawia kod wyjścia 1. Przekroczenie limitu czasu transportu pozostawia wynik niepotwierdzony. Przed ponowieniem żądania sprawdź historię stosu i wdrożeń.

## Monitorowanie {#monitoring}

Tryb rezydentny korzysta z niezależnych usług właściciela oraz strażnika backendu. Zobacz [wymianę backendu](./backend-handoff.md#independent-os-supervision), aby poznać szczegóły przygotowania, odzyskiwania po awarii, zakresu systemowego i granic awarii właściciela.

### `omnitron logs [app]` {#omnitron-logs-app}

Śledzi logi. Pomiń `[app]`, aby odczytać własny log demona.

| Opcja | Efekt |
| ----- | ----- |
| `-f, --follow` | Strumieniuje nowe wpisy |
| `-n, --lines <N>` | Wyświetla ostatnie N wpisów (domyślnie `50`) |
| `-l, --level <lvl>` | Minimalny poziom ważności dla `trace`, `debug`, `info`, `warn`, `error` lub `fatal`. Użyj `unknown` albo poziomu zdefiniowanego przez aplikację, aby uzyskać dokładne dopasowanie. |
| `-g, --grep <pattern>` | Filtruje według wyrażenia regularnego komunikatu |
| `--file` | Odczytuje z plików logów (automatyczny powrót awaryjny, gdy demon jest offline) |
| `--node <name-or-id>` | Odczytuje zreplikowane rekordy z jednego zdalnego węzła w rejestrze; nigdy nie przełącza się awaryjnie na pliki lokalne |

Do diagnostyki produkcyjnej używaj pełnego uchwytu aplikacji:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

Flaga `--node` rozwiązuje nazwę węzła lub unikalny prefiks identyfikatora poprzez rejestr i korzysta z tego samego kontraktu `OmnitronLogs.streamLogs` co Console. Flagi `--node` i `--file` wzajemnie się wykluczają. Pomiń `--node`, aby odpytać maszynę lokalną. Wyjście JSON rejestruje źródło i węzeł; pusty wynik nie dowodzi, że nie doszło do żadnego żądania.

### `omnitron monit` {#omnitron-monit}

Interaktywny panel terminalowy wyświetlający na żywo status poszczególnych procesów, użycie CPU, pamięć RSS oraz liczbę restartów. Naciśnij `q`, aby wyjść; odrzuca flagę `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Zbiorczy raport kondycji demona i aplikacji na podstawie wskaźników `titan-health`.
Pomiń `[app]`, aby uzyskać pełne podsumowanie demona; obsługuje `--json` i kończy działanie z niezerowym kodem wyjścia, gdy ogólny stan jest zdegradowany lub niezdrowy.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Migawka bieżącego użycia CPU, pamięci, opóźnień, liczników RPC oraz potwierdzenia magazynu metryk (`storage.status`). Obsługuje `--json`.

| Opcja | Efekt |
| --- | --- |
| `--local-postgres-waits` | Inspekcja zagregowanych oczekiwań, liczników tabel, rozmiaru całej bazy `databaseBytes`, rozmiarów relacji (`metrics_samples`, `logs`, `sync_ingested`) oraz rozmiarów/skanów indeksów `metrics_samples` przy użyciu lokalnego profilu PostgreSQL płaszczyzny sterowania |

### `omnitron telemetry reset` {#telemetry-reset}

Administratorzy mogą resetować metryki i logi operacyjne osobno w CLI lub Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administratorzy mogą podejrzeć rozmiar wybranej historii za pomocą `--dry-run` (domyślnie). Flaga `--scope` przyjmuje wartości `metrics`, `logs` lub `both`. Flagi `--review` i `--receipt` wymagają identyfikatora UUID v4 pisanego małymi literami i nie mogą być łączone ze sobą ani z `--dry-run`; zduplikowane flagi `--scope`, `--review` lub `--receipt` oraz nadmiarowe argumenty pozycyjne są odrzucane. Reset trwale usuwa tę historię dla wszystkich aplikacji w bazie danych PostgreSQL kontrolera (`public.metrics_samples` i/lub `public.logs`), w tym zsynchronizowane kopie. Zapisy audytu, potwierdzenia synchronizacji, pliki logów, kopie zapasowe oraz zdalne bazy danych pozostają nienaruszone. Po resecie mogą pojawić się wpisy oczekujące w kolejce lub nowe wpisy.

Potwierdź jednokrotnie za pomocą `--review <uuid>` w tej samej sesji i zakresie w ciągu dwóch minut. Błędy walidacji przed uruchomieniem zgłaszają `outcome: "not-started"`. Jeśli odpowiedź potwierdzająca zostanie utracona, CLI kończy działanie z kodem wyjścia `1` i zwraca `{ scope, outcome: "unknown", receiptCommand }`; sprawdź `--receipt <uuid>` w tym samym zakresie, zamiast ponawiać reset.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Sprawdza kondycję zgłaszaną przez aplikację, zadeklarowaną gotowość oraz dostępność HTTP/TCP. Działający proces ani odpowiedź HTTP 200 nie mogą nadpisać nieudanego sprawdzenia aplikacji. Bez nazwy aplikacji obejmuje każdą lokalną aplikację oraz zadeklarowaną infrastrukturę stosu.

Użyj `omnitron --json health-check [app]`, aby uzyskać ten sam raport w ustrukturyzowanej postaci. Zarówno tryb tekstowy, jak i JSON kończą się kodem wyjścia 1, gdy dowolny test ma status zdegradowany lub niezdrowy; wyjście JSON zachowuje poszczególne testy oraz ich przyczyny.

### `omnitron discover` {#omnitron-discover}

Skanuje lokalne kontenery Docker oraz hosty SSH zapisane w rejestrze za pomocą `OmnitronDiscovery.scanAll`, aby wykryć procesy i kontenery zarządzane przez Omnitron, które nie są jeszcze śledzone w rejestrze. Przydatne podczas przejmowania istniejącej floty.

## Skalowanie {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Zmienia rozmiar jednej zadeklarowanej puli procesów w działającej aplikacji bootstrapowej. Nazwa procesu jest wymagana; aplikacji klasycznych oraz procesów typu singleton nie można skalować w ten sposób. Liczba musi być dodatnią bezpieczną liczbą całkowitą. Stała pula przyjmuje wartości od 1 do skonfigurowanego `maxInstances` (lub do zadeklarowanego rozmiaru, jeśli maksimum nie zostało skonfigurowane). Pula automatyczna zachowuje swój zadeklarowany rozmiar początkowy jako minimum i korzysta ze skonfigurowanego maksimum albo z czterokrotności rozmiaru początkowego, jeśli maksimum pominięto.

Operacja zmienia skład puli w czasie wykonywania do momentu restartu. Nie modyfikuje konfiguracji aplikacji; restart przywraca zadeklarowany rozmiar, a skalowanie automatyczne pozostaje aktywne. Wynik zwraca obserwowaną liczbę instancji wybranej puli. Dla agentów polecenie `omnitron --json scale <app> <count> --process <name>` zwraca żądanie, obserwację oraz `lifetime: "until-restart"`. Jeśli wysłane żądanie przekroczy limit czasu lub jego wynik jest nieznany, sprawdź tę pulę przed ponowieniem próby.

Właściciel musi ogłaszać możliwość `processPoolResize@1`. Starszy właściciel odrzuca żądanie bez wprowadzania zmian w aplikacji. Aktualizacja samego backendu nie dodaje tej możliwości do działającego właściciela.

## Diagnostyka {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Jedno przejście po całej instalacji, raportujące problemy wraz z dowodami, które je identyfikują, oraz poleceniem, które je naprawia.

Odczytuje bazę danych bezpośrednio, a nie za pośrednictwem demona, ponieważ demon, którego schemat zniknął, nadal bez problemu odpowiada na wywołania RPC.

**Co sprawdza.** Pole `id` każdego wykrycia zaczyna się od obszaru, z którego pochodzi, więc poniższa tabela odpowiada liście używanej w danych wyjściowych:

| Obszar | Co jest sprawdzane |
| ------ | ------------------ |
| `daemon` | Czy odpowiada, jak szybko, czy został niedawno zrestartowany oraz czy agreguje metryki |
| `app` | Zarządzane aplikacje i ich podprocesy oraz deklarowane porty względem portów, na których faktycznie odpowiadają |
| `disk` | Wolne miejsce w systemie plików instancji oraz stan macierzy Linux RAID lub dysków NVMe. [Sprawdź alert pamięci masowej](./diagnostics.md#host-storage-health). |
| `infra` | Kontenery infrastruktury, aktualność ich natywnych sond (`infra.health-probe`), zapasy pojemności pamięci masowej/MinIO (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), ich opublikowane porty oraz kontenery odłączone od stosu |
| `db` | Osiągalność, tabele wymagane przez demona, oczekujące migracje oraz rozmiar i rozrost tabel `public.logs` i `public.metrics_samples` (w tym wiek najstarszego wiersza oraz wskazówka dotycząca podglądu polecenia `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Źródła nowsze niż wynik ich kompilacji, źródła nigdy niebudowane oraz demon starszy niż uruchomiona przez niego kompilacja |
| `webapp` | Czy konsola jest serwowana i czy jej proxy dociera do demona |
| `logs` | Pojedynczy komunikat dominujący w błędach z danego dnia; dominujące powtórzenia, gdy żaden pojedynczy komunikat nie dominuje; dwukrotnie zapisane linie; operacja ponawiana bez limitu |
| `alerts` | Włączone reguły alertów, których wyrażenie nigdy nie może zostać wyzwolone |
| `metrics` | Czy w ogóle docierają jakiekolwiek odczyty CPU lub pamięci |
| `project` | Konfiguracja wszystkich zarejestrowanych projektów, odczytywana z pliku zamiast z demona |
| `auth` | Które metody RPC odpowiadają bez poświadczeń oraz czy demon jest osiągalny spoza tego hosta |
| `doctor` | Sprawdzenie, które samo zakończyło się błędem, dzięki czemu żadna luka nie pozostaje niezauważona |

| Opcja | Działanie |
| ----- | --------- |
| `--json` | Wyjście czytelne dla maszyn (zobacz poniżej) |
| `--volumes-only` | Inspekcja zamontowanych wolumenów na żądanie (grupowana według odcisku gniazda, urządzenia i identyfikatora systemu plików, z wykrywaniem `capacityVaries`) |
| `--compare-volumes <file>` | Porównanie bieżących obserwacji zamontowanych wolumenów z zapisanym zrzutem JSON z `--volumes-only` |

Kod wyjścia wynosi `1`, gdy dowolne wykrycie ma poziom ważności `error`, dzięki czemu polecenie sprawdza się jako bramka CI.

**Co oznacza „brak wykrytych problemów”.** Sprawdzenie, którego nie można uruchomić, jest raportowane oddzielnie od sprawdzenia, które zostało wykonane i niczego nie wykryło:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Nieosiągalna baza danych unieruchamia pięć powiązanych sprawdzeń, a nieodpowiadający demon — siedem. Bez tej sekcji cicha luka w diagnostyce i czysty wynik wyglądałyby identycznie, mimo że prowadzą operatora w przeciwnych kierunkach.

W trybie `--json` to samo rozróżnienie reprezentują dwa pola:

```json
{
  "ok": false,
  "complete": false,
  "worst": "error",
  "findings": [ { "id": "db.unreachable", "severity": "error", "title": "…",
                  "evidence": ["…"], "remedy": "…" } ],
  "skipped":  [ { "id": "logs.*", "reason": "not checked: … — the database stopped answering" } ]
}
```

`ok` oznacza „niczego nie znaleziono”; `complete` oznacza „wszystko zostało sprawdzone”. Bramka odczytująca wyłącznie `ok` nie potrafi odróżnić zdrowej instalacji od nieprzebadanej.

Wykrycia mają stabilny identyfikator `id` — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` itd. Wpis `skipped` podaje `id`, pod którym dane sprawdzenie zgłosiłoby wynik, lub `prefix.*`, jeśli sprawdzenie raportuje kilka identyfikatorów.

Warto znać `project.config-unloadable`, zanim będzie potrzebne: demon odmawia uruchomienia przy konfiguracji, której nie potrafi załadować, zamiast startować bez żadnych aplikacji, więc to wykrycie odpowiada komunikatowi, jaki zwróciłoby nieudane polecenie `omnitron up` w katalogu tego projektu. Sprawdzenie odczytuje pliki bezpośrednio, zamiast odpytywać demona, ponieważ demon utrzymujący konfigurację załadowaną kilka godzin temu nie wie, czy plik był w międzyczasie edytowany.

### `omnitron storage roots` {#omnitron-storage-roots}

Podgląd lub zapis lokalnych dla instancji identyfikatorów systemu plików (`device` + `inode`) na potrzeby opcjonalnych rezerwacji wsadowych pamięci masowej kontrolera (z możliwością wstępnego ustawienia przez `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` i `OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Dodaj `--native`, aby wskazać bezpośrednio natywny host lokalny. Na zarządzanym demonie głównym ze skonfigurowanymi katalogami głównymi wirtualnymi (`virtual roots`) te katalogi główne aktywują również [ochronę rezerwy metryk kontrolera](./observability.md#virtual-host-reserve-protection). Zobacz [Katalogi główne pamięci masowej i rezerwacje wsadowe](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Szczegółowa diagnostyka aplikacji — udostępniane usługi, podział zużycia pamięci, oczekujące żądania.

| Opcja | Działanie |
| ----- | --------- |
| `--graph` | Wygeneruj bieżący graf zależności DI zamiast podsumowania pamięci i usług |
| `--format <mermaid|dot|json>` | Format grafu (domyślnie `mermaid`) |
| `--focus <token>` | Ogranicz graf do jednego tokena oraz jego domknięcia |
| `--direction <ancestors|descendants|both>` | Kierunek domknięcia (domyślnie `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Wywołaj metodę RPC w zarządzanej aplikacji:

```bash
omnitron exec api users findById u_42
```

Argumenty są parsowane jako JSON, jeśli przypominają format JSON; w przeciwnym razie są traktowane jako łańcuchy znaków.

### `omnitron env <app>` {#omnitron-env-app}

Wyświetla rozwiązane zmienne środowiskowe aplikacji (po połączeniu nadpisań projektu, stosu i samej aplikacji), domyślnie z ukrytymi wartościami sekretów. Obsługuje `--json`.

| Opcja | Działanie |
| ----- | --------- |
| `--reveal` | Pokaż wartości sekretów jawnym tekstem (tylko `admin`; wywołuje `OmnitronDaemon.revealEnv` i zapisuje wpis w dzienniku audytu) |

## Zdalne demony {#remote-daemons}

Użyj tych samych [sprawdzeń ról i procesów](#check-a-running-node) dla węzłów lokalnych i zdalnych.

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Zarejestruj węzeł zdalny (domyślny port `9700`) |
| `omnitron remote remove <alias>` | Wyrejestruj |
| `omnitron remote list` | Wyświetl listę zarejestrowanych węzłów zdalnych |
| `omnitron remote status <alias\|uuid> [--health]` | Sprawdź działające role, obserwacje właściciela i procesy aplikacji według aliasu lub dokładnego UUID zarejestrowanego węzła (przekaż `--health`, aby uwzględnić bieżący stan zdrowia demona i aplikacji z ograniczonymi kodami błędów) |

## Operacje na flocie {#fleet-operations}

Agregacja wszystkich węzłów zdalnych (oraz lokalnego demona).

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron fleet status` | Status całej floty |
| `omnitron fleet health` | Stan zdrowia całej floty |
| `omnitron fleet metrics` | Zagregowane metryki całej floty |
| `omnitron fleet list` | Wyświetl członków floty wraz ze świeżością sygnału heartbeat i aktywnymi rewizjami wstrzymania rozmieszczania (`placement-hold`) |
| `omnitron fleet drain <member-id> [--apply]` | Podgląd (domyślnie) lub nałożenie wstrzymania rozmieszczania dla dokładnego punktu końcowego; działające procesy pozostają uruchomione |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Podgląd lub zdjęcie wstrzymania rozmieszczania, gdy członek ma świeży sygnał heartbeat (`<= 30s`) i zgodną rewizję |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Podgląd lub zdjęcie wstrzymania rozmieszczania na członku offline oraz oznaczenie go jako offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Zweryfikuj wcześniej opublikowaną lokalną pulę zasobów statycznych względem przypiętych bajtów żądania i potwierdzenia |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Obserwuj bezpośrednie przejście systemu Linux bez zatrzymywania obciążeń |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Steruj przejściem systemu Linux lub je obserwuj (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `status`) |

Dla zarejestrowanego systemu Linux postępuj zgodnie z [dostarczaniem i przejściem](./cluster.md#linux-system-delivery). Informacje o zasobach aplikacji znajdziesz w [przygotowaniu i publikacji bramy](./releases.md#prepare-gateway).

## Klaster (wybór lidera) {#cluster-leader-election}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron cluster status` | Potwierdzony autorytet, powód, świeżość dzierżawy, epoka oraz operacje odgrodzone dla odbiorców (`recipient-fenced`). Obsługuje `--json` |
| `omnitron cluster step-down` | Zwolnij bieżącą dzierżawę jako administrator |

Operacje klastrowe wymagają ustawienia `cluster.enabled: true` w konfiguracji demona.

## Sekrety (szyfrowane w spoczynku) {#secrets-encrypted-at-rest}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron secret set <key>` | Zapisz sekret przy użyciu ukrytego wejścia terminala lub stdin |
| `omnitron secret set <key> --stdin` | Jawne wejście ze stdin na potrzeby automatyzacji |
| `omnitron secret get <key>` | Odczytaj odszyfrowany sekret |
| `omnitron secret list` | Wyświetl wszystkie klucze (wartości ukryte) |
| `omnitron secret delete <key>` | Usuń sekret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Atomowo zmaterializuj lub zrotuj `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` wewnątrz `0700`) z jednego sekretu JSON w skarbcu `{ "user", "password" }` na potrzeby [ograniczonych sprawdzeń stanu JSON-RPC](./infrastructure.md#bounded-jsonrpc-probes) |

Polecenie `secret sync-probe-netrc` łączy się z wybranym aktywnym kontrolerem lokalnym, wykonuje jeden odczyt ze skarbca, waliduje `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) oraz drukowalne tokeny poświadczeń ASCII (odrzucając `"`, `#`, `\` oraz `:` w `user`), serializuje współbieżne zapisy poprzez katalog przejściowy `.{name}.pending` o uprawnieniach `0700`, wykonuje `fsync` na pliku i katalogu nadrzędnym oraz atomowo zmienia nazwę na docelowy plik `health.netrc`. Odrzuca dowiązania symboliczne, dowiązania twarde, niezarządzane pliki, nieprawidłowe uprawnienia/UID oraz rozmiar > 4096 bajtów; przerwany zapis pozostawia katalog `.{name}.pending`, blokując kolejne synchronizacje do czasu, aż operator zweryfikuje zakończenie procesu i wyczyści katalog przejściowy. Zamontuj katalog nadrzędny w kontenerze w trybie tylko do odczytu zamiast dowiązywać sam plik bezpośrednio.

Demon przechowuje zaszyfrowaną kopertę w swoim magazynie stanu SQLite; dawny plik `~/.omnitron/secrets.enc` jest starszym źródłem migracji. Działający demon jest właścicielem zapisów do skarbca. Odrzucony zapis RPC nigdy nie przełącza się awaryjnie na bezpośrednią modyfikację jego plików.

Pomiń wartość, aby wpisać ją w terminalu bez echa, lub podaj ją z bezpiecznego źródła na standardowe wejście (stdin). Wejście jest ograniczone do 64 KiB; jeden końcowy znak LF lub CRLF jest usuwany. Puste wejście oraz sprzeczne źródła pozycyjne i `--stdin` są odrzucane. Wartości pozycyjne pozostają obsługiwane, ale generują ostrzeżenie, ponieważ historia powłoki i argumenty procesu mogą je ujawnić. `secret get` celowo wypisuje wartość; używaj tego polecenia tylko wtedy, gdy taki wynik jest zamierzony.

Przechowuj referencje w konfiguracji projektu, na przykład `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referencje ograniczają, która aplikacja otrzymuje wartość. Nie umieszczaj poświadczeń w plikach źródłowych, pakietach frontendowych ani argumentach poleceń. Szyfrowanie w spoczynku nie zwalnia z konieczności ochrony hasła skarbca, kopii zapasowych stanu i konta na hoście.

Zdalne wdrożenie przesyła rozwiązaną konfigurację oraz środowisko migracji przez kanał stdin SSH narzędzia Xec, zamiast osadzać poświadczenia w argumentach poleceń. Istniejąca dzierżawa wdrożeniowa nadal odgradza te operacje. Konfiguracja węzła jest materializowana w prywatnych plikach (0600), dzięki czemu aplikacje mogą uruchamiać się ponownie niezależnie od kontrolera; administrator tego hosta może ją odczytać. Wyjście migracji korzysta ze wspólnego mechanizmu redakcji diagnostycznej, ale aplikacje nadal muszą unikać samodzielnego wypisywania wartości sekretów. Nieudane lub przerwane migracje nie są automatycznie ponawiane: sprawdź ich rejestr przed podjęciem decyzji o ponownym uruchomieniu.

## Wdrażanie {#deployment}

### Wdrażanie projektu — `omnitron deploy [project]` {#stack-deployment-and-rollback}

Polecenie `omnitron deploy [project]` uruchamia albo zapisany w rejestrze jednoetapowy potok
wdrożeniowy (weryfikowany względem `OMNITRON_DEPLOYMENT_TARGET` — zobacz
[Weryfikacja potwierdzenia wdrożenia](./releases.md#deployment-target)), albo natywną,
przejrzaną podmianę niezmiennego wydania:

```bash
# Preview or run a registered project deployment workflow
omnitron deploy sample --stack prod --dry-run
omnitron deploy sample --stack prod --prepare --run-id <uuid>
omnitron deploy sample --stack prod --review <digest> --logs

# Prepare an issuer-built release for remote staging
omnitron deploy sample --stack prod --prepare \
  --build-run <id> --source <path> --release-root <path> [--file-transfer <id>]

# Native reviewed immutable release replacement (with optional additive-migration recovery pins)
omnitron deploy sample --stack prod --release <id> --dry-run
omnitron deploy sample --stack prod --release <id> --review <digest> \
  --wait-healthy 120 \
  [--recovery-release <id> --recovery-run <run-id> --recovery-probe <sha>]
```

Zbudowane wydanie możesz też wdrożyć lub wycofać bezpośrednio za pomocą
`omnitron stack start <project> <stack> --release <id>`. Powrót do poprzedniego
wydania wykorzystuje tę samą procedurę z przeglądem oraz poprzedni identyfikator. W przypadku stosu lokalnego
zobacz [Przypinanie stosu lokalnego](./releases.md#pin-a-local-stack).

Polecenia `omnitron deploy app` oraz `omnitron rollback` są zachowanymi odmowami: kończą działanie
niezerowym kodem wyjścia bez modyfikowania aplikacji, ponieważ ich dawna ścieżka na poziomie pojedynczej aplikacji
nie potrafiła ani zainstalować żądanej wersji, ani przywrócić wcześniejszego artefaktu. Odpowiadające im
mutacje RPC również odmawiają wykonania jeszcze przed zmianami w bazie danych lub procesach.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Buduje artefakt aplikacji bez jego dostarczania ani uruchamiania. Aby zbudować wydanie
wraz z commitami źródłowymi, manifestami i bramkami, użyj `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Wyświetla adresy onion usług ukrytych Tor dla każdego kontenera Tor na tej maszynie
lub zawęża wynik do pojedynczego `[project]` i `[stack]`. Obsługuje globalną flagę `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktura {#infrastructure}

Obsługuj kontenery infrastruktury (Postgres / Redis / MinIO /
niestandardowe) udostępniane zgodnie z polem `omnitronConfig.infrastructure` danej aplikacji.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron infra up` | Udostępnia i uruchamia wszystkie usługi infrastruktury |
| `omnitron infra down` | Usuwa kontenery należące do bieżącej konfiguracji autonomicznej i zachowuje ich wolumeny. Przestarzała opcja `--volumes` jest odrzucana. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Sprawdza ten host albo rozwiązuje stos zapisany w rejestrze i wyświetla jego lokalne kontenery lub zdalne obserwacje dla poszczególnych węzłów. [Odczyt inwentarza](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Wyświetla logi jednej lub wszystkich usług infrastruktury |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwiera powłokę PostgreSQL lokalnego stosu lub jednorazowo wykonuje zapytanie SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwiera powłokę Redis lokalnego stosu lub wykonuje polecenie Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Z flagą `--stack` umożliwia przegląd (`--dry-run`), wykonanie (`--review` + `--request-id` po zatrzymaniu aplikacji z `--keep-infrastructure`) lub sprawdzenie (`--status`) migracji za pośrednictwem wpisanego do rejestru właściciela stosu (`OmnitronProject`); dodaj `--release <id> --ledger <file>` dla przygotowanych lokalnych migracji wydania z rejestrami na poziomie programu. Bez `--stack` w autonomicznym ekosystemie uruchamia skrypty `pnpm run migrate` przestrzeni roboczej w kolejności zależności. Zobacz [Migracje baz danych](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Odtwarza posiadane kontenery z użyciem ich istniejących wolumenów. |

Bezpośrednie mutacje infrastruktury wymagają instalacji autonomicznej. W przypadku projektów deklarujących nazwane stosy do udostępniania lub usuwania kontenerów używaj cyklu życia projektu i stosu. Dołączony węzeł wymaga przyjęcia za pośrednictwem protokołu cyklu życia klastra. Bezpośrednie operacje na kontenerach weryfikują własność i przed usunięciem korzystają z zaobserwowanego identyfikatora Docker.

## Potoki (automatyzacja Xec) {#pipelines-xec-automation}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron pipeline check <file>` | Waliduje definicję JSON i jej graf zależności w trybie offline |
| `omnitron pipeline list` | Wyświetla listę wszystkich potoków |
| `omnitron pipeline show <id>` | Sprawdza jedną definicję oraz jej bieżącą rewizję |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Tworzy definicję JSON albo zastępuje jej przejrzaną rewizję bez nadpisywania równoległych zmian |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Zapisuje stabilne, przejrzane żądanie bez jego wykonywania |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Przejmuje i jednorazowo uruchamia przygotowane żądanie |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Wznawia przejrzany punkt kontrolny bez ponownego odtwarzania ukończonej pracy |
| `omnitron pipeline reconcile <runId>` | Sprawdza zdalne potwierdzenia uruchomienia bez zlecania nowej pracy |
| `omnitron pipeline run <id> [--params-file <file>]` | Odczytuje bieżącą rewizję i przekazuje ją do wykonania |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Sprawdza kroki, próby, status, zachowane wyjście oraz opcjonalną weryfikację potwierdzenia powłoki |
| `omnitron pipeline cancel <runId>` | Zgłasza anulowanie i oczekuje na zakończenie posiadanego wykonania |

Wszystkie metody RPC potoków wymagają uprawnienia `admin`. Parametry są danymi, a nie podstawieniami kodu źródłowego. Nieudane, anulowane i przerwane uruchomienia zwracają niezerowy kod wyjścia polecenia statusu. Zobacz [Automatyzacja Xec](./automation.md), aby poznać definicje, limity oraz zachowanie przy odzyskiwaniu.

## Kopie zapasowe {#backups}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron backup create [database]` | Utworzenie kopii zapasowej jednej bazy danych lub wszystkich lokalnie aprowizowanych baz danych stosu bez podania argumentu |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Przechwycenie bieżącej zawartości obiektów jednego zasobnika |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Przechwycenie tożsamości onion jednego stosu |
| `omnitron backup full` | Przetworzenie baz danych stosów, zadeklarowanych zasobników MinIO, kluczy Tor oraz stanu demona na tym hoście |
| `omnitron backup list` | Wyświetlenie listy kopii zapasowych wraz z ich identyfikatorem, stosem, celem i zasobnikiem |
| `omnitron backup restore <id>` | Przywrócenie do zapisanego źródła pochodzenia |
| `omnitron backup schedule <target> <cron>` | Zaplanowanie kopii jednej bazy danych, wszystkich baz (`all`) lub pełnego przebiegu (`full`) |
| `omnitron backup schedules` | Wyświetlenie skonfigurowanych harmonogramów, ich ostatniego wyniku oraz następnego uruchomienia |
| `omnitron backup unschedule <target>` | Usunięcie harmonogramu |

Aby pominąć jedną lokalną bazę danych w cyklicznym przebiegu `all` lub `full`, skonfiguruj
[wykluczenie bazy danych z harmonogramu](./configuration.md#scheduled-database-exclusions)
na demonie będącym właścicielem jej harmonogramu. Polecenie `omnitron backup schedules` wskazuje
bazy danych dostępne wyłącznie do ręcznego tworzenia kopii zapasowych. Jego wyjście JSON zawiera załadowane
`scheduledDatabaseExclusions` oraz `excludedDatabases` dla każdego przebiegu. Ręczne wywołanie
`omnitron backup create catalog/dev/cache` nadal przechwytuje wybraną bazę danych.

W przypadku kopii zapasowych zasobów jawnie podaj projekt i stos. Infrastruktura zachowana
na czas zatrzymania procesów zapisujących aplikacji pozostaje adresowalna. Demon weryfikuje
własność kontenera i używa jego niezmiennego identyfikatora. Indeks archiwów zapisuje
projekt, stos oraz zasobnik; przywracanie odrzuca niedostępne źródło pochodzenia zamiast
wybierać inny stos. Starsze archiwa bez metadanych pochodzenia wymagają dokładnie
jednego kwalifikującego się celu lokalnego. Starsze archiwa obiektów odnoszą się do zasobnika `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Tworzenie oraz przywracanie kopii wymaga uprawnień administratora. Klienci CLI i Console współdzielą
kontrakt Netron `OmnitronBackups`; metoda `createArtifactBackup` przyjmuje
`{ project, stack, kind: 'storage-objects', bucket }` lub
`{ project, stack, kind: 'tor-keys' }`.

Przebieg `full` raportuje każdy cel niezależnie, włącznie z niezadeklarowanymi inwentarzami zasobników
oraz błędami. Obejmuje on zasoby aprowizowane na odbierającym demonie;
nie kontaktuje się automatycznie ze zdalnymi demonami. Inwentarz zasobników MinIO pochodzi
z zadeklarowanych `buckets` stosu. Jawne przechwycenie artefaktu może wskazać inny
zasobnik w tej samej aprowizowanej usłudze.

Zawartość obiektów jest przesyłana strumieniowo przez współdzielony potok kopii zapasowych z ograniczoną współbieżnością.
Każda operacja posiada prywatny katalog poświadczeń; poświadczenia nie pojawiają się w
argumentach poleceń na hoście. Migawka jest publikowana dopiero po transferze i walidacji
archiwum. Zmiany inwentarza w trakcie kopiowania, nieobsługiwane nazwy obiektów oraz nazwy
kolidujące na przenośnym systemie plików powodują jawny błąd.

Te archiwa obiektów zachowują bieżące bajty, a nie historię wersji S3, polityki,
metadane obiektów czy tagi. Pełny przebieg nie jest atomową migawką obejmującą wszystkie usługi.
Wycisz procesy zapisujące, gdy wymagana jest spójność na poziomie aplikacji. Przywracanie nadpisuje
zarchiwizowane klucze, pozostawia pozostałe klucze nienaruszone i wymaga istniejącego zasobnika. Jeśli przywracanie
zostanie przerwane, uzgodnij stan miejsca docelowego przed wznowieniem procesów zapisujących.

Zrzuty baz danych korzystają z prywatnego pliku przejściowego oraz jednego limitu czasu dla lokalnego procesu,
kompresji, zapisu pliku i publikacji. Domyślny budżet transferu bazy danych wynosi
30 minut na jeden zrzut lub przywrócenie. Skonfiguruj go na każdym demonie zgodnie z opisem w
[polityce kopii zapasowych baz danych](./configuration.md#database-backup-policy). Plik docelowy
jest tworzony na wyłączność; istniejący plik nigdy nie jest nadpisywany. Zawartość pliku oraz
katalog nadrzędny są synchronizowane przed potwierdzeniem pomyślnej publikacji. Jeśli publikacji
lub indeksowania nie można potwierdzić, kompletny plik docelowy zostaje zachowany, a błąd
wskazuje ten plik oraz rodzaj niepewności. Sprawdź tę ścieżkę oraz indeks kopii zapasowych przed
powtórzeniem operacji.

Historyczne rekordy `.meta.json` są usuwane dopiero wtedy, gdy indeks SQLite trwale
potwierdzi tę samą tożsamość i metadane. Błąd bazy danych, konfliktujący rekord lub
nieudane usunięcie pliku zachowują źródło do późniejszej ponownej próby. Chroni to indeks;
nie weryfikuje natomiast, czy archiwum pozwala przywrócić dane swojej aplikacji.

Nieudane żądania, częściowe przechwycenie oraz pusty przebieg przechwytywania zwracają niezerowy kod
wyjścia CLI. Mutacje przywracania i harmonogramów wymagają pozytywnego potwierdzenia.
Polecenia odczytu odróżniają brakujące dane diagnostyczne od pustego indeksu i nadal
pokazują nieobjęte stosy, gdy nie ma żadnych kopii zapasowych ani harmonogramów. Poprzedni nieudany
przebieg harmonogramu pozostaje ostrzeżeniem w skądinąd udanym zapytaniu o status.

Polecenie `omnitron backup schedules` raportuje efektywny budżet transferu baz danych oraz
`databaseFreshness` (`source: 'postgres-index'`, dzielące zinwentaryzowane lokalne
bazy PostgreSQL na `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, a także `unreachableStacks` i `inventoryIncomplete`,
uwzględniane również w `omnitron backup list`) obok
harmonogramów i ich ostatnich wyników; opcja `--json` zwraca te same dane diagnostyczne.
Przekroczony budżet oznacza nieudaną operację, nigdy udaną częściową kopię zapasową.
Przywracanie PostgreSQL ignoruje osobiste pliki startowe `psql` i zatrzymuje się na pierwszym błędzie
SQL. Ani błąd SQL, ani przekroczenie limitu czasu nie wycofują instrukcji już zastosowanych w
bazie docelowej: przywracanie nie stanowi pojedynczej transakcji. Utrzymuj procesy zapisujące zatrzymane i
sprawdź bazę docelową przed podjęciem decyzji o ponownym przywróceniu lub odzyskaniu danych
w inny sposób.

Zakończenie działania lokalnego klienta Docker nie dowodzi, że jego polecenie wewnątrz kontenera zostało
zatrzymane. Potok zgłasza nierozstrzygnięte czyszczenie zamiast deklarować zakończenie procesu.
Budżet bazy danych dotyczy każdego zrzutu lub przywrócenia PostgreSQL na tym demonie;
transfery S3 i archiwa Tor mają osobne limity. Nadpisania dla pojedynczych baz danych oraz
zweryfikowane kończenie procesów exec wewnątrz kontenera nie są zaimplementowane.

### Inspekcja i uzgadnianie pojedynczej operacji {#backup-operation-recovery}

**Dostępne od Omnitron 0.4.13.** Polecenia te udostępniają istniejący kontrakt operacji
`OmnitronBackups`. Korzystają one z tych samych pokwitowań co kontroler;
nie ma osobnego rejestru zadań CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` wyświetla niezakończone próby kopii zapasowych i przywracania. Z pełnym identyfikatorem UUID
odczytuje tę próbę wraz z jej historią końcową. Inspekcja jest wyłącznie do odczytu.
Anulowanie i uzgadnianie wymagają uprawnień administratora oraz dokładnej rewizji,
która została poddana inspekcji. Nieaktualna rewizja kończy się błędem bez pobierania nowszej i
powtarzania działania.

`reconcile` obserwuje to samo wykonanie; nigdy nie powtarza zrzutu ani przywracania.
`cancel` prosi właściciela o zatrzymanie tej próby i oczekuje na ograniczone czasowo potwierdzenie.
Pomyślne uzgodnienie może zwrócić **nieudaną** kopię zapasową: oznacza to, że zatrzymanie jej
wykonania zostało potwierdzone, a nie że utworzono archiwum. Niezakończony lub nieznany
wynik zwraca niezerowy kod wyjścia oraz `BACKUP_OUTCOME_UNCONFIRMED` z pełnym
pokwitowaniem w błędzie JSON. Niezweryfikowana próba zachowuje swoją blokadę zasobu. Żadne z tych poleceń nie promuje
niekompletnego archiwum ani nie wymyśla identyfikatora kontenera, gdy jego utworzenie nie zostało potwierdzone.

W backendzie zbudowanym z `982499fb` wygasły transfer bazy danych zawiera
kod `BACKUP_DEADLINE_EXCEEDED`. Odczytaj jego `state` przed podjęciem działania. Pokwitowanie `failed`
potwierdza, że wykonanie się zakończyło. Pokwitowanie `unknown` oznacza, że limit czasu
upłynął, a wykonanie nadal wymaga uzgodnienia. Identyfikator UUID operacji łączy
pokwitowanie z diagnostyką demona zawierającą fazę transferu oraz rozmiar archiwum
w bajtach. We wcześniejszych kompilacjach sprawdź pasujący przebieg harmonogramu lub błąd demona,
gdy pokwitowanie zgłasza jedynie `BACKUP_FAILED`.

### Przegląd nieznanej kopii zapasowej {#backup-unknown-review}

**Dostępne od Omnitron 0.4.13.** Gdy uzgadnianie wykonawcy nie jest w stanie ustalić
wyniku kopii zapasowej bazy danych, administrator może użyć `omnitron backup acknowledge`,
aby zezwolić na nową kopię zapasową bez deklarowania, że stara powiodła się, nie powiodła się ani została zatrzymana:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Polecenie zapisuje uwierzytelnionego aktora, powód, znacznik czasu oraz sprawdzoną
rewizję w oryginalnym pokwitowaniu. Jego stan pozostaje `unknown`; nie ma
dowodu ukończenia ani poświadczonego archiwum. Istniejące archiwa oraz nierozstrzygnięte pliki
przejściowe pozostają nienaruszone. Stary identyfikator operacji nie może zostać uruchomiony ponownie. **Nowy** identyfikator kopii zapasowej może
zająć bazę danych, podczas gdy przywracanie i inne operacje na tym zasobie pozostają zablokowane
do czasu, aż natywne uzgodnienie potwierdzi, że stare wykonanie zostało zatrzymane lub nie istnieje.
Kontroler odmawia przeglądu, dopóki nadal jest właścicielem próby lub przygotowuje
przekazanie środowiska uruchomieniowego. `backup operations` nadal wyświetla sprawdzone nieznane próby.

Zerowy kod wyjścia potwierdza wyłącznie zatwierdzenie przeglądu. Po przerwanej
odpowiedzi sprawdź oryginalne pokwitowanie zamiast powtarzać decyzję z
nowszą rewizją. Anulowanie i uzgadnianie zachowują własne mechanizmy sprawdzania wyników.

Dla kontrolera sprzed tego RPC flaga `--offline` korzysta z tego samego dziennika operacji.
Wymaga zatrzymania wszystkich usług zarządzanych w ramach standardowego cyklu życia,
czystego zamknięcia zapisanego właściciela wraz z natywnym dowodem procesu oraz wybranego środowiska uruchomieniowego,
które obsługuje przegląd kopii zapasowych. Polecenie **nie** zatrzymuje usług samodzielnie. Przygotuj
okno serwisowe oraz plan wycofania przed użyciem tej ścieżki; standardowe polecenie online
nie wymaga zatrzymywania na kontrolerze wyposażonym w tę funkcję.

Po zapisaniu przeglądu wybór środowiska uruchomieniowego, wymiana backendu oraz odzyskiwanie
odrzucają kontroler, który nie potrafi zachować jego historii ani ograniczenia przywracania.
Wycofanie musi zachować zgodny backend, nawet jeśli wydania aplikacji lub
właściciel wykonania powrócą do swoich poprzednich wersji. Jest to decyzja dopuszczenia,
a nie naprawa brakującego pokwitowania wykonania.

Harmonogramy są zachowywane pomiędzy restartami demona; nie uruchamiają się, gdy demon jest wyłączony.
Aktywne przechwytywanie, przywracanie oraz zaplanowana retencja blokują przekazanie backendu. Przygotowanie
wstrzymuje przyjmowanie harmonogramów, a przerwane przekazanie ponownie uzbraja utrwalone harmonogramy.

Omnitron 0.4.9 odgradza również jawne operacje `OmnitronBackups.deleteBackup`.
Usuwanie archiwów jest asynchroniczne, dzięki czemu kasowanie dużych plików nie zatrzymuje
RPC ani sygnałów heartbeat. Przywracanie i usuwanie jednego archiwum są szeregowane; niezależne
archiwa pozostają niezależne. Usunięcie jest potwierdzane dopiero po usunięciu jego plików oraz
wpisu w indeksie. W razie błędu sprawdź zgłoszony identyfikator przed ponowną próbą:
pliki mogą być już nieobecne, podczas gdy indeks zachowuje niedokończone czyszczenie.
Wyświetlanie listy nigdy nie kończy takiego usuwania niejawnie.

## Kubernetes {#kubernetes}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Wyświetlenie listy podów Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Skalowanie wdrożenia (deployment) |

## Węzły (maszyny infrastruktury) {#nodes-infrastructure-machines}

Rejestruj maszyny fizyczne lub wirtualne na potrzeby operacji na flocie oraz
zdalnych wdrożeń. W odróżnieniu od `remote daemons` — węzły to cele SSH,
na których demon może działać, ale nie musi.

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron node list` (alias `ls`) | Zarejestrowane węzły i ostatnio zaobserwowany stan połączenia. `--json` zwraca pełne identyfikatory w `data.nodes`. |
| `omnitron node add ...` | Rejestruje węzeł (zobacz flagi poniżej) |
| `omnitron node update <id> ...` | Aktualizuje węzeł |
| `omnitron node remove <id>` (alias `rm`) | Usuwa węzeł |
| `omnitron node check [id]` | Sprawdzenie łączności (wszystkie węzły, jeśli pominięto) |
| `omnitron node ssh-keys` | Wyświetla dostępne klucze SSH z `~/.ssh/` |
| `omnitron node reconcile <node>` | Przegląda historyczne niezweryfikowane metryki; tylko dla administratora |
| `omnitron node alert-drill <node> [--reconnect]` | Kolejkuje i weryfikuje [oznaczony incydent testowy](./observability.md#alert-drill) z jednego przyłączonego workera. Wymaga uprawnień administratora. |

Użyj `omnitron --json node list` do automatyzacji zarządzania flotą. Każdy węzeł zawiera pełny identyfikator, punkty końcowe, środowisko uruchomieniowe, tagi oraz najnowszy status. Status o wartości null oznacza, że kontroler nie ma jeszcze żadnej obserwacji. To samo polecenie działa ze starszymi kontrolerami.

Narzędzia przeglądarkowe i CLI interpretujące surowe wyniki sprawdzenia węzła mogą importować
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` oraz typy `OmnitronCheck` /
`OmnitronFinding` z `@omnitron-dev/omnitron/node-check`. Klasyfikuje to
każdą obserwację do `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
dzięki czemu przekroczenia limitu czasu SSH lub zniekształcone dane wyjściowe nigdy nie są błędnie interpretowane jako `not-installed` ani
`not-running`.

W przypadku uwierzytelniania kluczem SSH rejestr węzłów przechowuje odwołanie do pliku lub zaszyfrowany klucz prywatny. Podczas odczytu lub edycji węzła dla klucza osadzonego wyświetlana jest opcja **Keep stored key** (zachowaj zapisany klucz). Zmiana hosta, portu lub konta SSH węzła wymaga jawnego wyboru danych uwierzytelniających. Istniejące klucze osadzone są przenoszone do sejfu podczas uruchamiania. Jeśli sejf jest niedostępny, oryginalne dane uwierzytelniające są zachowywane na potrzeby odzyskiwania, a kontroler zgłasza oczekującą migrację.

`node reconcile` działa w trybie tylko do odczytu, chyba że podano `--restore`. Porównuje ono zachowane
próbki źródłowe z bazą PostgreSQL przy użyciu oryginalnego znacznika czasu, wartości oraz znormalizowanych
etykiet. Pasujące próbki są ponownie wykorzystywane; brakujące próbki są przywracane w ramach trwałej
transakcji zapisu Titan. Źródło akceptuje dowód dopiero po zatwierdzeniu tej transakcji.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

Flaga `--pages` przyjmuje domyślnie `1` i akceptuje wartości z zakresu `1..2000`; strona zawiera co najwyżej 256 wpisów
oraz 2 MiB danych. Wyjście JSON zawiera liczniki, nierozwiązane wiersze źródłowe oraz obiekt `continuation`.
Wznów jego parametry `after`, `through` oraz `epoch`, używając `--after`, `--through` i
`--epoch`. Po nieudanym potwierdzeniu ponów próbę z tym samym kursorem. Powtórzenie
ukończonej naprawy nie tworzy nowych próbek.

Źródło musi obsługiwać protokół uzgadniania. Starszy węzeł bez
niezweryfikowanych wpisów odpowiada jako operacja pusta (no-op). W przypadku starszego węzła z lukami przygotuj
zgodną aktualizację lub zweryfikowanego workera konserwacyjnego; polecenie nie wykonuje po cichu
kodu przez SSH. Zobacz [uzgadnianie historyczne](./cluster.md#reconcile-historical-metric-receipts).

### Flagi `omnitron node add` {#omnitron-node-add-flags}

| Flaga | Wymagana | Domyślnie |
| ----- | -------- | --------- |
| `--name <name>` | tak | — |
| `--host <host>` | tak | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (lub `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Ukryty monit terminala lub odczyt z potoku |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Z flagą `--ssh-secret-stdin` interaktywny terminal wyświetla zamaskowany monit: **Enter**
zatwierdza hasło lub frazę dostępową klucza, a **Ctrl+C** anuluje operację bez zmiany węzła.
Potok jest odczytywany aż do EOF; jeden końcowy znak LF/CRLF jest usuwany, natomiast spacje są zachowywane.
Rozmiar danych wejściowych jest ograniczony do 64 KiB. Sekrety nigdy nie są przekazywane jako argumenty wiersza poleceń.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

W przypadku `node update` sekret należy do przypisanej węzłowi metody uwierzytelniania, chyba że
flaga `--ssh-auth` jawnie ją zmienia. W ten sposób istniejący węzeł uwierzytelniany kluczem otrzymuje frazę dostępową
klucza bez konieczności powtarzania `--ssh-auth key`.

## Webapp (interfejs konsoli) {#webapp-console-ui}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron webapp build` | Buduje pakiet React + Vite |
| `omnitron webapp start [-f]` | Uruchamia konsolę Console i włącza autostart; `-f, --force` jawnie zastępuje kontener należący do tej instancji |
| `omnitron webapp stop` | Zatrzymuje konsolę Console tej instancji i wyłącza autostart |
| `omnitron webapp status` | Odczytuje stan kontenera i opublikowany adres |
| `omnitron webapp open` | Otwiera konsolę Console, w razie potrzeby uruchamiając ją tymczasowo bez zmiany ustawień autostartu |

Omnitron 0.4.13 zapewnia jeden cykl życia konsoli Console dla CLI i demona. Uruchamianie korzysta
z lokalnego gniazda administratora obsługującego demona oraz jego skonfigurowanych portów i
polityki publikacji. Polecenia status i stop sprawdzają Dockera niezależnie, dzięki czemu awaria
backendu nie uniemożliwia zatrzymania powiązanej z nim konsoli Console. Aktywna, zweryfikowana aktualizacja środowiska uruchomieniowego
blokuje zmiany w Console do czasu, aż jej potwierdzenie osiągnie stan końcowy.
Te lokalne operacje cyklu życia wykorzystują natywne mechanizmy blokad systemów macOS i Linux.

Wszystkie pięć poleceń obsługuje globalną flagę `--json`. Wynik budowania zawiera `distPath` oraz
`durationMs`; wyjście podprocesu budującego jest przechwytywane. Uruchomienie raportuje zaobserwowane pola
`running`, `healthy`, `port`, `url` oraz `autoStart`; zatrzymanie raportuje `stopped` i
`autoStart`. Wartość null dla `autoStart` oznacza, że nie istniała zapisana konfiguracja demona do
zaktualizowania. Otwarcie czeka na program uruchamiający przeglądarkę systemową i raportuje `browserOpened`
oraz informację, czy najpierw uruchomiło konsolę Console.

Błędy cyklu życia rozróżniają `outcome: "not-started"` (na przykład gdy demon
jest nieobecny), `"unknown"` (operacja na kontenerze nie powiodła się i mogła wprowadzić częściowe
zmiany) oraz `"applied"` (akcja na Console została ukończona, ale kolejny krok,
taki jak otwarcie przeglądarki systemowej, nie powiódł się). Wynik `"applied"`
nie oznacza wycofania zmian. Przed ponowną próbą sprawdź stan za pomocą `omnitron --json webapp status`.


## Baza wiedzy (MCP) {#knowledge-base-mcp}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron kb mcp` | Uruchamia serwer MCP stdio dla asystentów AI |
| `omnitron kb index [--full] [--watch]` | Ponownie indeksuje bazę wiedzy |
| `omnitron kb status` | Stan zdrowia i statystyki indeksu bazy wiedzy |
| `omnitron kb query <question>` | Testuje zapytanie do bazy wiedzy |

## Kody wyjścia {#exit-codes}

| Kod | Znaczenie |
| --- | --------- |
| `0`  | Sukces |
| `1`  | Ogólny błąd (błąd RPC, błąd konfiguracji, niespełniona bramka lub blokada) |
| `2`  | Demon nieosiągalny, `JSON_OUTPUT_UNSUPPORTED`, niezgodność sumy kontrolnej `migrate verify` albo niepełne dowody z `stack diagnose` / `release status` |
| `3`  | Błąd autoryzacji |
| `130` | Przerwane przez `Ctrl+C` (`SIGINT`) |

W połączeniu z wyjściem `--json` wystarcza to do sterowania dowolnym potokiem CI lub
przepływem agenta.

## Wskazówki {#tips}

- **`omnitron --json status | jq ...`** — przekieruj wyjście do jq, aby wykonać dowolne
  sprawdzenie w skrypcie.
- **`omnitron logs my-app -f --grep error`** — zawęź śledzenie logów na bieżąco do
  szukanego wzorca.
- **`omnitron exec my-app users findById '"u_42"'`** — zwróć uwagę na
  zacytowany w apostrofach ciąg JSON jako argument.
- **`omnitron status` przed `up`** — sprawdzenie, co jest już
  uruchomione, zapobiega przypadkowemu podwójnemu uruchomieniu.
- **`omnitron --json`** w przepływach agentów — nigdy nie parsuj
  formatowanego wyjścia; nie jest ono stabilne.

## Wydania {#releases}

Polecenie `omnitron release` buduje i weryfikuje artefakty z commitów projektu i środowiska
uruchomieniowego. Zobacz [Wydania i weryfikacja](./releases.md), aby poznać polecenia budowania, atestacji,
transferu w magazynie artefaktów oraz retencji.

Użyj `omnitron release status <project>`, aby zobaczyć bieżące stany stosów, osiągalność
węzłów oraz liczbę aplikacji obok ich ostatnio odnotowanych wdrożeń.
`--json` zawiera te same dowody. Kod wyjścia `2` sygnalizuje niepełną odpowiedź,
w tym niezgłoszoną tożsamość bieżącego wydania; nie wolno tego traktować jako
„nic nie jest wdrożone”. Polecenia `release list` i `show` opisują artefakty kontrolera
oraz historię audytu, a nie potwierdzenie, że te artefakty są obecnie uruchomione.

Polecenie `omnitron release status <project> --inspect-installed` dodaje jawną inspekcję tylko do odczytu
zachowanych archiwów każdego stosu, modułu rozruchowego oraz zgłaszanej kompilacji
frameworka. Nie restartuje ono aplikacji ani nie zmienia ich dowodów uruchomienia. Suma SHA-256 archiwum
oraz liczba bajtów identyfikują każde pasujące wydanie z katalogu; modyfikacje,
niejednoznaczne dopasowania i niedostępne backendy węzłów pozostają widoczne. Wyjście JSON przechowuje te
wyniki w polu `installed`, oddzielnie od zweryfikowanych potwierdzeń uruchomienia i historii audytu.
Pasujący moduł rozruchowy jest jedynie częściowym sprawdzeniem, a nie dowodem całego zainstalowanego lub załadowanego kodu.
Operacja jest dostępna dla obserwatorów i podlega limitom węzłów, archiwów oraz czasu.

## Dodatkowe polecenia operacyjne {#additional-operational-commands}

| Polecenie | Zachowanie i ważne opcje |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uruchamia narzędzie kont projektu na zdalnym stosie. `--username` tworzy konto i zapisuje wygenerowane hasło w skarbcu; `--show` i `--census` służą do inspekcji. `--remove` wymaga identyfikatora konta. Model ról oraz implementację narzędzia dostarcza projekt. |
| `omnitron stack maintenance <project> <stack> [action]` | Domyślnie odczytuje blokadę konserwacji bramy. `on --minutes 15` ustawia blokadę ograniczoną czasowo; `off` ją zwalnia. |
| `omnitron remote restart <alias> <app>` | Restartuje wskazaną aplikację na zarejestrowanym zdalnym daemonie. |
| `omnitron fleet rollout import <runtimes...>` | Przyjmuje zapieczętowane kompilacje dla systemu Linux w ramach konta kontrolera. Identyczne importy ponownie wykorzystują niezmienny wpis w katalogu. |
| `omnitron fleet rollout builds` | Wyświetla commity z katalogu, architektury, wersje Node i skróty. Obsługuje `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Zapisuje partię i rozpoczyna kwalifikację. `--stage` dystrybuuje pasujące kompilacje z katalogu. `--apply` przesyła plan po zakwalifikowaniu każdego węzła. `--wait` śledzi kwalifikację lub aktywację. Użyj `--request-id <uuid>`, aby wysłać żądanie idempotentnie. |
| `omnitron fleet rollout apply <id>` | Uruchamia przejrzaną zarządzaną aktualizację backendu w zaplanowanej kolejności. |
| `omnitron fleet rollout status [id]` | Odczytuje zapisany plan oraz wynik każdego serwera. Użyj `--wait`, aby go śledzić. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Weryfikuje niepewny wynik na podstawie bieżących dowodów z węzła (użyj `--superseded-by` przy uzgadnianiu względem nowszego zapieczętowanego commita). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Zachowuje niezmienne pule zasobów statycznych pomiędzy wydaniami na zdalnym węźle lub lokalnie (`--local`). Zobacz [Niezmienne pule zasobów statycznych](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokalny przepływ pracy opiekuna po gnieździe Unix do dwustronnego zatwierdzania Ed25519 + X25519 starszych powiązań infrastruktury. Zobacz [Zachowane powiązania infrastruktury](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Sprawdź lokalnie zainstalowane narzędzia CLI dostawców Agent Studio oraz gotowość adapterów. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Połącz lokalny adapter subskrypcji z przestrzenią roboczą projektu lub pokojem planowania. Zobacz [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Buduje i instaluje Omnitron na zarejestrowanych węzłach. Zacznij od `--dry-run`; `--keep` kontroluje liczbę zachowanych wersji. Brudne drzewo robocze wymaga `--allow-dirty`. |
| `omnitron secret generate <key>` | Generuje sekret w skarbcu bez wypisywania jego wartości. `--bytes` przyjmuje 16–1024, domyślnie 32; `--encoding` przyjmuje base64, base64url lub hex. |
| `omnitron secret copy <from> <to>` | Kopiuje wartość między kluczami skarbca bez jej wypisywania. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generuje sparowane hasło RPC oraz wartość uwierzytelniania bitcoind. Wymaga `--user-key` i `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Sprawdza usługi zdalnego hosta bez ich modyfikowania. Opcjonalne powtarzalne selektory: `--unit`, `--path`, `--snap`, `--config`. Klucze konfiguracyjne poświadczeń są odrzucane. |
| `omnitron audit` | Wyświetla zmiany płaszczyzny sterowania, od najnowszych. Filtruj za pomocą `--action`, `--resource`, `--actor` i `--before`. Kontynuuj stronę przez `--before-id <entry-id>`; nie łącz obu opcji kursora. `--limit` przyjmuje 1–500, domyślnie 50. |

Tryby czyszczenia kont należą do narzędzia projektu: `--leftovers` wykonuje
spis, `--leftovers rehearse` podgląda usuwanie w wycofanych transakcjach,
a `--leftovers apply` zleca zatwierdzone usunięcie. Przed zastosowaniem
czyszczenia sprawdź spis oraz politykę projektu.

Potwierdzenia planów floty udostępniają `backupOperations` dla każdego celu. CLI i Console
pokazują ich identyfikatory, rewizje i zasoby przed zastosowaniem planu. Ukończone
archiwa pozostają dostępne. Zakończona próba nie wymaga anulowania; zmienione lub
nowe aktywne próby wymagają ponownego przeglądu. Automatyczne wycofanie nie ma uprawnień
do anulowania kopii zapasowych rozpoczętych po zaplanowaniu.

## Odzyskiwanie floty i ingress hosta {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` prosi wybrany węzeł o odzyskanie
aktywacji pakietu na podstawie jego potwierdzenia. Użyj potwierdzenia wygenerowanego przez odpowiednią
operację; odzyskiwanie nie jest nowym wydaniem ani poleceniem do wdrażania dowolnych plików.

`omnitron infra ingress` zarządza ruchem przychodzącym (ingress) należącym do hosta niezależnie od stosów
aplikacji. Operacje sterowane manifestem używają `expectedGeneration` do sprawdzeń typu
compare-and-swap, dzięki czemu nieaktualny plan nie może nadpisać nowszego stanu właściciela:

- `omnitron --json infra ingress configure <host.json>` — jednorazowa niezmienna konfiguracja proxy hosta
- `omnitron --json infra ingress status` — odczyt skonfigurowanych i zaobserwowanych generacji, `ownerRevisions` oraz `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — sprawdzenie dopuszczenia tylko do odczytu (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — niezmienny staging + prawdziwe `nginx -t` (`nativeConfigValidated: true`, zwraca `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — atomowa publikacja dowiązania symbolicznego + potwierdzenie loopback (obsługuje `preparedOwnerRevision` oraz początkowe przejęcie legacy `takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — usunięcie jednego właściciela `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — wycofanie jednego właściciela przy użyciu `fromGeneration`, `expectedGeneration` i `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — wycofanie początkowego przekazania źródła legacy o sekwencji 1, zanim dołączy kolejny najemca
- `omnitron --json infra ingress recover` — uzgodnienie przerwanego dziennika publikacji lub przejęcia

Zobacz [Publiczny ingress należący do hosta](./infrastructure.md#host-owned-public-ingress), aby poznać schematy manifestów i wymagania wstępne przejęcia.

Na potrzeby kontrolowanego okna serwisowego zachowaj domeny właściciela, TLS i
zarezerwowane porty oraz użyj `[{ "path": "/", "deny": 503 }]` dla lokalizacji każdej trasy.
Przeprowadź walidację i zastosowanie przed zmianą jego usług lub montowań statycznych. HTTPS zwraca
`503`, `Retry-After: 60` i `Cache-Control: no-store`; inni właściciele zachowują swoje
trasy. Zachowaj poprzednią generację i rewizję właściciela dla konserwacji na potrzeby
`infra ingress restore`. Otwórz ruch dopiero po przejściu prywatnych testów gotowości.
Przywrócenie ingressu zmienia routing, a nie procesy lub dane aplikacji. Tryb konserwacji
utrzymuje się pomiędzy restartami daemona aż do jawnej publikacji lub przywrócenia.

## Dostęp do Console i interaktywne SSH {#console-access-and-interactive-ssh}

`omnitron access` i `omnitron terminal` korzystają z tych samych usług i polityki co Console.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access role <id> operator --expect viewer
omnitron access revoke <id>
omnitron node ssh-key edge-1
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <id>
```

Zobacz [Dostęp do Console](./access.md), aby dowiedzieć się więcej o wprowadzaniu haseł, stronicowaniu kont i atomowych zmianach ról. Zobacz [Przestrzeń robocza SSH](./terminal.md), aby uzyskać informacje o niezależnie weryfikowanych przypięciach hostów, własności sesji i rozłączaniu przez `Ctrl+]`.

| Polecenie | Wynik |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Podpisz przejrzaną rejestrację na hoście uruchomieniowym offline. Podaj `--key-file` oraz `--output`, aby zapisać publiczną podpisaną rejestrację. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Efektywne uprawnienia RPC z działającego daemona |
| `omnitron access users` | Bezpieczny katalog kont z kursorem kontynuacji |
| `omnitron access create` | Utwórz konto z hasłem wczytanym z ukrytego monitu lub stdin |
| `omnitron access role` | Zmiana roli metodą compare-and-swap i unieważnienie sesji |
| `omnitron access revoke` | Unieważnij sesje konta |
| `omnitron node ssh-key` | Sprawdź lub jawnie zaufaj odciskowi klucza hosta |
| `omnitron node ssh` | Interaktywna powłoka przez Xec |
| `omnitron terminal list` | Wyświetl sesje należące do tego wywołującego |
| `omnitron terminal close` | Zamknij posiadany terminal |

## Przestrzeń robocza plików {#file-workspace}

`omnitron files` współdzieli audytowaną usługę plików Console. Polecenia obejmują `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` i `upload-abort`. Wszystkie obsługują `--json`; sprawdzane mutacje używają zaobserwowanej opcji `--version`. Dla pojedynczego katalogu `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` jawnie wybiera plik archiwum lub przywrócony folder; `archive-formats --node <source> --to-node <destination>` sonduje parę węzłów. Zobacz [Przestrzeń robocza plików](./files.md), aby poznać flagi, przykłady, własność, limity i odzyskiwanie.

JSON polecenia stop/status stosu zawiera trwałe pole `stopOperation` z potwierdzeniem dla każdego węzła.
Utracona odpowiedź jest niepotwierdzona, a CLI kończy działanie błędem, dopóki każdy wymagany węzeł
nie potwierdzi zatrzymania. Zobacz [potwierdzone zatrzymania stosu](./projects.md#confirmed-stack-stops),
aby dowiedzieć się o ponownych próbach, istniejących powiązaniach alokacji i wymaganiach wstępnych aktualizacji.

## Zobacz także {#see-also}

- [Architektura](./architecture.md) — za co odpowiada każdy komponent
- [Daemon](./daemon.md) — co faktycznie robią `up` / `down`
- [Dokumentacja usług](./services-reference.md) — powierzchnia RPC, do której odwołuje się
  każde polecenie CLI
- [Console](./console.md) — odpowiednik w GUI
