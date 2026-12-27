---
sidebar_position: 3
id: "pl/omnitron/cli"
slug: "/pl/docs/omnitron/cli"
title: "Dokumentacja CLI"
description: "Wyszukuj polecenia według zadania, sprawdzaj, na co zezwala przegląd, i znajdź odpowiedni przewodnik operatora."
locale: "pl"
canonicalId: "omnitron/cli"
canonicalSha256: "4b96cc98377b8b22"
---

# Dokumentacja CLI {#cli-reference}

`omnitron <command>` to pojedynczy plik binarny. Polecenia zarządzające korzystają
z Netron RPC za pośrednictwem gniazda `~/.omnitron/daemon.sock`. Lokalne polecenia
budowania, konfiguracji i migracji wykonywane są w procesie CLI; migracje aplikacji
mogą działać bez uruchomionego demona.

Użyj `omnitron <group> <command> --help`, aby sprawdzić opcje dostępne w swojej instalacji. Ta strona odpowiada [rewizji źródłowej w indeksie API](../reference/api-index.mdx). Niektóre polecenia wymagają nowszego kontrolera niż ten dostępny w opublikowanym pakiecie.

## Sprawdzanie działającego węzła {#check-a-running-node}

Zacznij od sprawdzeń w trybie tylko do odczytu. Zastąp `edge` nazwą z listy.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Co chcesz sprawdzić | Gdzie szukać |
| --- | --- |
| Który kod wysłał żądanie? | Wersja CLI pochodzi z maszyny uruchamiającej polecenie, nawet w przypadku żądania zdalnego. |
| Czy cały węzeł się zaktualizował? | Porównaj pakiet i commit Git w wierszach backendu, właściciela (owner) i strażnika (guardian). Przekazanie backendu może pozostawić pozostałe role na wcześniejszej kompilacji. |
| Czy obserwacja jest aktualna? | Przed interpretacją stanu procesów sprawdź **Owner RPC**, wiek obserwacji oraz epokę właściciela. |
| Dlaczego działająca aplikacja nie ma PID? | Grupa może zawierać kilka procesów. Poszerz okno terminala i sprawdź wcięte wiersze procesów, aby odczytać ich nazwy, stany i identyfikatory PID. Myślnik oznacza, że dla danego wiersza nie podano PID. |
| Czy aplikacja jest gotowa do obsługi żądań? | Użyj `omnitron stack status <project> <stack>`, aby potwierdzić stan zdrowia i wydanie. Proces o statusie online może nadal czekać na zależność. |

Starsze węzły równorzędne (peers) mogą pomijać wersję lub procesy potomne. Traktuj wartość `not reported` jako brak potwierdzenia. Na potrzeby automatyzacji uruchom `omnitron --json remote status edge` i przeanalizuj zwrócone role oraz generacje aplikacji.

## Inspekcja jednego stosu {#inspect-one-stack}

Wybierz pytanie i wpisz nazwy z wyniku polecenia `omnitron stack list`. Ten
kreator formatuje wyłącznie polecenia tylko do odczytu. Nazwy pozostają w Twojej
przeglądarce. Wynikowe polecenie uruchom samodzielnie wobec docelowego kontrolera.

<StackInspection hydrate="visible" locale="pl" />

Na przykład zacznij od migawki, a następnie poczekaj na dwie obserwacje
potwierdzające poprawny stan tych samych procesów. Zmień `reports` i `dev`
na nazwę swojego projektu i stosu.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Dlaczego czekać dwa razy?** Pomiędzy obserwacjami może uruchomić się proces
zastępczy. CLI sprawdza generację, PID i liczbę restartów każdego procesu wraz
z danymi potwierdzającymi wydanie, uruchomienie oraz stan infrastruktury. Zmiana
tożsamości rozpoczyna nową parę obserwacji. Przekroczenie limitu czasu pozostawia
stos bez zmian.

Jeśli brakuje wymagania wstępnego, [sprawdź planowane zmiany](#stack-management)
przed podjęciem decyzji o uruchomieniu. W przypadku transferu zdalnego porównaj
operację z [zapisem wdrożenia](#trace-a-deployment). Możesz również
[sprawdzić ten sam zakres w interfejsie Console](./console.md#workspace-and-stack-scope).

## Opcje globalne {#global-options}

| Opcja / zmienna środowiskowa              | Efekt                                                                  |
| ----------------------------------------- | ---------------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON do odczytu maszynowego; wyłącza wskaźniki ładowania i formatowanie |
| `--version`                               | Wyświetla wersję CLI                                                   |
| `--help`                                  | Pomoc dla konkretnego polecenia                                        |

Polecenia obsługujące `--json` zwracają jeden wynik `{ "ok": true, "data": ... }`
na stdout; błędy zwracają `{ "ok": false, "error": ... }` na stderr. Wyjście
maszynowe jest jawnym kontraktem akcji. Nieobsługiwane polecenia odrzucają tę
flagę **przed załadowaniem lub wykonaniem swojej akcji**, kończąc się kodem
wyjścia `2`, kodem błędu `JSON_OUTPUT_UNSUPPORTED` oraz `outcome: "not-started"`;
nie wykonują operacji, by dopiero potem zgłosić problem z formatem wyjścia.
Dotyczy to również zmiennej `OMNITRON_OUTPUT=json`, poleceń zagnieżdżonych
i aliasów.

Polecenie zadeklarowane jako JSON, które kończy działanie bez zwrócenia wyniku,
zgłasza `JSON_OUTPUT_CONTRACT_VIOLATION` oraz `outcome: "unknown"`. Jego operacja
mogła się już zakończyć: przed ponowieniem sprawdź stan systemu. Polecenia
o skończonym działaniu weryfikują swoje wyjście i opróżniają bufory stdout oraz
stderr przed zakończeniem, dzięki czemu duże eksporty logów pozostają kompletne
przy przekierowaniu potokiem do innego procesu. Sprawdzaj zarówno wynik JSON,
jak i kod wyjścia.

## Spis poleceń {#command-index}

| Grupa | Polecenia |
| ----- | --------- |
| **Cykl życia demona** | `up`, `down`, `ping`, `kill` |
| **Instalacja i wymiana backendu** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Kompilacje kontrolera** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Dopuszczenie wydania** | `stack check-release <project> <stack> <id>` |
| **SDK deweloperskie** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projekt** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topologia** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stos** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **Cykl życia aplikacji** | `start`, `stop`, `restart`, `reload` |
| **Informacje** | `list` (alias `ls`), `status`, `config`, `init` |
| **Monitoring** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Skalowanie** | `scale` |
| **Diagnostyka** | `doctor`, `inspect`, `exec`, `env` |
| **Schemat bazy danych** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Połączenia zdalne** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, [dostarczanie systemowe dla Linuksa](./cluster.md#linux-system-delivery), [przygotowanie bramy (staging)](./releases.md#prepare-gateway) |
| **Klaster** | `cluster status`, `cluster step-down` |
| **Sekrety** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **Wdrożenia** | `deploy app`, `deploy build`, `rollback` |
| **Infrastruktura** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **Potoki (pipelines)** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **Kopie zapasowe** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Węzły** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Dostęp** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Aplikacja webowa** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Baza wiedzy** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Przestrzeń robocza topologii {#topology-workspace}

Polecenie `omnitron topology refresh <project> [stack]` jawnie zapisuje deklaracje
zależności startowych w prywatnej bazie SQLite bez uruchamiania aplikacji. Wymaga
uprawnień administratora, korzysta z ograniczonych, oddzielnych procesów
odczytujących i zwraca błędy dla poszczególnych aplikacji, zachowując jednocześnie
ostatnie poprawnie zebrane metadane. Odczyt grafu pozostaje dostępny dla osób
z uprawnieniami do przeglądania (viewer). Odśwież dane po przebudowaniu aplikacji
lub zależności; sprawdzaj czasy źródła i przechwycenia oraz ostrzeżenia o pokryciu
za pomocą `project topology` lub `topology show`.

Użyj `omnitron topology refresh <project> <stack> --release <id>`, aby odczytać
deklaracje przygotowanego kandydata dla lokalnego stosu o niezależnym właścicielu.
Administrator może je przechwycić, gdy poprzednie wydanie nadal działa. Zobacz
[przygotowanie lokalnego wydania](./releases.md#pin-a-local-stack).

Polecenie `omnitron topology show <project> <stack>` odczytuje skonfigurowane,
docelowe i zaobserwowane rozmieszczenie. `export` zapisuje przenośny format JSON;
`draft <project> <stack> <file>` zapisuje szkic chroniony rewizją; `plan` go
waliduje; `apply <project> <stack> <plan-id>` akceptuje ten stan docelowy.
Akceptacja nie zmienia konfiguracji wykonywalnej ani nie uruchamia migracji.
Zobacz [przegląd topologii, uprawnienia i limity](./topology.md).

## Migracje bazy danych {#database-migrations}

Polecenie `omnitron migrate [status|verify|up|down]` domyślnie używa pliku
`omnitron.migrations.ts`. Flaga `--config` wybiera konfigurację; `--daemon`
jawnie wskazuje bazę danych demona. `up --dry-run` wyświetla podgląd zmian,
`up --to NAME` wybiera prefiks, a `down --steps N` wycofuje sufiks. `verify`
kończy się kodem 2, gdy integralność jest nieznana lub niezgodna. Bezpośrednie
`up` i `down` wymagają instalacji samodzielnej (standalone). W przypadku zmiany
schematu klastrowanego kontrolera użyj objętego przeglądem przepływu pracy
schematu backendu. Zobacz [konfiguracja migracji i odzyskiwanie](./migrations.md).

## Zastępowanie backendu {#backend-replacement}

`backend status --json` informuje, czy uruchomiony demon obsługuje wykonanie rezydentne. `backend upgrade <sealed-dist> --check` weryfikuje kandydata oraz artefakt wycofania. Bez flagi `--check` zastępuje wyłącznie backend działający w trybie rezydentnym. `backend abort <checkpoint>` anuluje przygotowanie przed wycofaniem dotychczasowej instancji; `backend recover <checkpoint>` odmawia przerwania działania niepowiązanego, działającego backendu, ale może uzgodnić zweryfikowanego następcę, jeśli publikacja wyboru startowego została przerwana. Przekaż `--check` (`omnitron --json backend recover <checkpoint> --check`), aby przeprowadzić inspekcję przerwanej aktywacji w trybie tylko do odczytu, gdy publiczne API backendu jest niedostępne; flaga `--check` nigdy nie przejmuje kontroli, nie zapisuje potwierdzeń ani nie uruchamia backendu. W przypadku zarządzanej instalacji użytkownika w systemie macOS, w której przywrócone, przygotowane źródło opublikowało certyfikat gotowości, a następnie zakończyło działanie pod blokadą `unconfirmed`, uruchom `omnitron --json backend recover --certified-source --check`, aby sprawdzić poświadczony rekord, oraz `omnitron --json backend recover --certified-source --review <sha256>`, aby autoryzować kontynuację w ramach tego samego wydania bez łączenia tej opcji z argumentem punktu kontrolnego ani innymi flagami odzyskiwania. Przekazanie `--review` razem z pozycyjnym punktem kontrolnym jest odrzucane, dzięki czemu inspekcja nie może przypadkowo uruchomić odzyskiwania.

`omnitron backend install <sealed-runtime>` kopiuje zweryfikowane wydanie do trwałego magazynu bez jego aktywacji. `omnitron backend installation --json` zwraca informacje o wyborze startowym i niedokończonej aktywacji. `omnitron backend select <sha256>` wybiera zainstalowane wydanie wyłącznie wtedy, gdy backend oraz właściciel wykonania są zatrzymani. Działające instalacje używają polecenia `backend upgrade`; zatwierdza ono wybór po osiągnięciu gotowości i zachowuje możliwość wycofania. Stabilny program uruchamiający znajduje się pod ścieżką `$OMNITRON_HOME/runtime/bin/omnitron`.

Program uruchamiający podąża za wybranym CLI, zachowując jednocześnie osobny bootstrap zarządzający na potrzeby odzyskiwania. Jeśli poprzednia aktualizacja pozostawiła program uruchamiający na starszym wydaniu, uruchom `omnitron backend launcher --json` za pomocą aktualnego CLI. Weryfikuje to wybrane zainstalowane środowisko uruchomieniowe i atomowo odświeża program uruchamiający pod blokadą instalacji. Operacja nie zmienia wybranego backendu ani nie restartuje usług czy aplikacji, a także odrzuca niedokończoną aktywację. Rutynowe wywołania pomocy i wersji odczytują prywatny wybór bez powtarzania pełnej procedury dopuszczenia artefaktów backendu; uruchamianie backendu i przejścia między wydaniami nadal weryfikują kompletne zapieczętowane środowisko uruchomieniowe.

Przed zaplanowaniem restartu właściciela zainstaluj kandydata, a następnie uruchom jego CLI względem tej instancji.

```sh
omnitron --json backend select <installed-sha256> --check
```

Wynik wskazuje bieżące oraz proponowane wydanie, a także zakres migracji. To sprawdzenie można uruchomić, gdy aplikacje działają. Operacja wyboru powtarza te kontrole pod blokadą instalacji po zatrzymaniu backendu i właściciela. Niezależnie nadzorowany worker z wyłączoną koordynacją klastra porównuje w obu wydaniach swój kompletny rejestr migracji SQLite. Kontrolery, przyłączone workery oraz instalacje bez potwierdzonej roli zarządzanej porównują oba rejestry. Zmienione migracje workera wymagają osobnego przejścia danych. Pomyślny wynik sprawdzenia wyboru na zimno nie potwierdza zgodności z działającym właścicielem. Aby podjąć tę decyzję, użyj polecenia `backend upgrade --check`.

Przegląd aktualizacji backendu na ciepło wymaga protokołu `backendHandoffReviewProtocol: 1` na kontrolerze i guardianie. `backend upgrade <sealed-dist> --check --json` zwraca przeglądany kontroler, skrót konfiguracji oraz dokładne próby kopii zapasowych. Zastosowanie zmiany może anulować wyłącznie te własne próby za pośrednictwem ich rewizji w dzienniku. Kandydat nadal weryfikuje zamrożony punkt kontrolny przed wycofaniem poprzedniego backendu; przegląd nie publikuje certyfikatu odzyskiwania. Nieznane wyniki oraz nowe próby kopii zapasowych blokują przejście. Samodzielna aktualizacja przeprowadza świeżą kontrolę dopuszczenia w ramach tego samego polecenia; osobne wywołanie `--check` jest jedynie inspekcją, a nie trwałym zatwierdzeniem. Plany floty oraz local-sync zachowują swoje zweryfikowane upoważnienie między wywołaniami.

Dla obsługiwanych niezależnych usług polecenie `omnitron backend guardian prepare <sealed-runtime>` zapisuje prywatny plan przejścia. `omnitron backend guardian apply <plan>` stosuje go lub wznawia, zachowując proces właściciela wykonania oraz procesy aplikacji. Istniejące wydanie backendu zostaje przywrócone pod kontrolą zaktualizowanego guardiana.

`omnitron backend schema prepare <sealed-runtime>` odczytuje główną bazę danych i zapisuje plan dla jawnie zweryfikowanych, zgodnych rozszerzeń. `omnitron backend schema apply <plan>` stosuje go lub wznawia pod współdzieloną blokadą migracji. Po wycofaniu zmian `prepare <sealed-runtime> --from-plan <applied-plan>` wiąże to samo, już zastosowane rozszerzenie z poprawionym kandydatem, sprawdzając oryginalne środowiska uruchomieniowe oraz dokładną historię bazy danych. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` wymaga dokładnie tego zastosowanego planu do aktualizacji lub wycofania między jego dwoma zapieczętowanymi wydaniami. Starsze mostki, zmienione definicje, obce bazy danych oraz lokalne przejścia schematu węzła są odrzucane.

**Od wersji Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` dopuszcza wybór na zimno po już zastosowanym rozszerzeniu głównej bazy danych. Sprawdza prywatne opublikowane potwierdzenie, oryginalne zapieczętowane wydania, faktyczną bazę danych oraz pełną historię migracji. Późniejszy kandydat musi mieć dokładnie takie samo drzewo migracji głównej bazy i węzła jak wydanie docelowe planu. Polecenie wyłącznie sprawdza bazę danych — ani nie stosuje migracji, ani nie zatwierdza nowego rozszerzenia. Faktyczny wybór nadal wymaga zatrzymanego backendu i właściciela. Flaga `--check` wykonuje również standardowy przegląd infrastruktury i może odrzucić operację, dopóki inne zadanie pozostaje nierozstrzygnięte.

Do wywołania `backend upgrade --check` użyj CLI kandydata. Sprawdza ono zadeklarowane kontrakty cyklu życia właściciela przed drenażem lub delegowaniem; niezgodny właściciel wymaga zaplanowanego przejścia właściciela. `backend status --json` zawiera pole `execution.ownerCapabilities`, gdy backend je raportuje.

### Odzyskiwanie po awarii właściciela wykonania {#recover-after-an-execution-owner-crash}

Nieczyste zakończenie działania właściciela może pozostawić działające procesy aplikacji. Nowy właściciel nie może przejąć ich natywnych uchwytów procesów, a zwykłe uruchomienie odrzuca zapis o nieczystym zakończeniu z tego samego rozruchu systemu. Zachowaj dowody awarii i przygotuj specyficzny dla węzła plan drenażu oraz wycofania zmian, zanim zatrzymasz pozostałe działające aplikacje.

W systemie macOS z usługą launchd lub Linux z usługami systemowymi systemd polecenie `omnitron backend owner-reconcile prepare <worker-pids>` pieczętuje prywatny plan odzyskiwania. Podaj jako listę oddzieloną przecinkami każdy zapisany sprzed awarii identyfikator PID aplikacji, workera oraz procesu potomnego, w tym procesów innych niż Node. Plan wiąże cykle życia procesów, rozruch hosta, skonfigurowane usługi, dziennik kontrolera oraz zapis o nieczystym zakończeniu właściciela. Linux zapisuje również skonfigurowane grupy cgroup; macOS zapisuje domenę launchd, natywną sesję rozruchu, zaobserwowane procesy potomne oraz ich zachowane grupy procesów. Polecenie zapisuje wyłącznie prywatne rekordy planu i pieczęci; nie otwiera bazy SQLite, nie zatrzymuje usług ani nie wysyła sygnałów do aplikacji. Zmienione lub starsze niezapieczętowane plany wymagają ponownego przygotowania.

Po osobno zatwierdzonym drenażu polecenie `omnitron backend owner-reconcile acknowledge <absolute-plan>` wymaga, aby stare tożsamości właściciela były zakończone, obie skonfigurowane usługi były zatrzymane, obserwowane grupy własności były puste, wszystkie zapisane cykle życia procesów nie były już aktywne, a gniazda wykonania nie występowały w jądrze systemu. Nieznane lub niekompletne obserwacje albo zmieniona konfiguracja, dziennik, sesja rozruchu lub plan powodują odrzucenie odzyskiwania. Usunąć można wyłącznie gniazdo właściciela, którego nieaktualność została potwierdzona. Oryginalny zapis o nieczystym zakończeniu jest archiwizowany; nigdy nie jest modyfikowany tak, aby sugerował czyste zamknięcie.

W systemie macOS dowód ten obejmuje podane tożsamości, zaobserwowane procesy potomne oraz zachowane grupy procesów. Zwykli użytkownicy launchd nie dysponują mechanizmem izolacji równoważnym z cgroup: już odłączony proces przejęty przez innego rodzica (reparented), który nie został wcześniej odnotowany w tej grupie, nie może zostać niezawodnie wykryty. Uwzględnij niezależnie odnotowane procesy potomne i przeprowadź audyt drenażu; nie traktuj pustego wyniku wyszukiwania po nazwie procesu jako dowodu. Wszystkie natywne obserwacje z narzędzi `ps`, `launchctl`, `sysctl` oraz `lsof` muszą zakończyć się powodzeniem.

Bariera rozruchu w systemie macOS korzysta z wartości `kern.bootsessionuuid`, współdzielonej z inspekcją cyklu życia procesów. Historyczny tekst `kern.boottime` może ulegać dryfowi podczas nieprzerwanego działania tego samego jądra; zmieniony znacznik czasu nigdy nie dowodzi ponownego uruchomienia systemu. Starszy zapis o nieczystym zakończeniu wymaga jawnego uzgodnienia nawet wtedy, gdy jego tekst się różni. Nowy plan wiąże bieżący UUID, zachowując przy tym pełny oryginalny zapis oraz jego skrót (hash). Stare plany oparte na tekście czasu rozruchu należy przygotować ponownie. Faktycznie czyste starsze zapisy pozostają uprawnione do zwykłego uruchomienia. Starsze lub niepoprawnie sformułowane tożsamości procesów zapisujących logi pozostają niepotwierdzone, dopóki ich PID jest aktywny; diagnostyka wyjaśnia przyczynę niepewności, a odzyskiwanie przebiega dalej dopiero po potwierdzeniu zakończenia procesu na poziomie natywnym.

Zgodny właściciel zastępczy konsumuje potwierdzenie jednokrotnie pod blokadą jądra systemu przed uruchomieniem aplikacji. Linux korzysta z `flock`; macOS używa natywnego `lockf`. Node utrzymuje zablokowany deskryptor pliku po zakończeniu działania procesu pomocniczego; zakończenie procesu zwalnia blokadę bez usuwania pliku blokady ani polegania na nieaktualnym PID. Trwały rekord zużycia zapobiega również ponownemu użyciu potwierdzenia w razie niepowodzenia końcowej publikacji potwierdzenia. Te prywatne rekordy chronią przed przypadkowymi wyścigami i przerwanym odzyskiwaniem; nie stanowią poświadczeń zabezpieczających przed innym procesem działającym z tym samym identyfikatorem UID systemu plików.

Nieudane uruchomienie wymaga nowego planu oraz świeżych natywnych dowodów. Starsze środowisko uruchomieniowe bez tego kontraktu odzyskiwania można przywrócić dopiero wtedy, gdy wersja zastępcza zakończy faktycznie czyste zamknięcie. Nie gwarantuj bezwarunkowego wycofania do starszego pliku binarnego po kolejnej awarii właściciela. Automatyczne przejmowanie osieroconych procesów nie jest zaimplementowane.

Zobacz [wymagania, pierwsze przejście oraz odzyskiwanie](./backend-handoff.md).

## Lokalne aktualizacje środowiska uruchomieniowego {#local-runtime-updates}

`omnitron runtime` odpowiada za weryfikację natywnych artefaktów. `omnitron runtime update`
odpowiada za przejrzane przejście lokalnego nadzoru, Console oraz zapisanych stosów.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron runtime verify <directory>` | Weryfikuje zapieczętowane pliki, dowiązania, bity wykonywalności oraz zgodność z hostem bez uruchamiania kandydata |
| `omnitron runtime update prepare <runtime>` | Instaluje zweryfikowanego kandydata i zapisuje bieżącą instalację, wybory stosów, infrastrukturę oraz plan odzyskiwania |
| `omnitron runtime update apply <digest>` | Ponownie sprawdza i jednokrotnie stosuje dokładnie ten plan o skrócie SHA-256 |
| `omnitron runtime update status [digest]` | Odczytuje trwałe potwierdzenie w trybie offline. Podanie skrótu dodatkowo sprawdza zainstalowanego kandydata. |
| `omnitron runtime update reconcile <digest>` | Akceptuje w pełni zaobserwowanego, obsługującego kandydata bez zatrzymywania, uruchamiania ani ponawiania operacji |
| `omnitron runtime update recover <digest>` | Zwalnia przerwane dopuszczenie przed zamknięciem lub przywraca i sprawdza poprzednią instalację po przejściu procesów |

Aby sprawdzić postęp lokalnej aktualizacji, uruchom `omnitron runtime update status`.
Agenty mogą użyć `omnitron --json runtime update status --journal`,
aby odczytać potwierdzenie nawet wtedy, gdy demon nie działa lub kandydat pozostaje niedostępny.
Pole `receipt.phaseEnteredAt` zapisuje czas pierwszego wejścia mechanizmu aktualizacji do każdej fazy.
Aby uzyskać zweryfikowaną ścieżkę pliku wykonywalnego, wywołaj `omnitron --json runtime update status <digest>`.

Uruchom Xec w czystej kopii roboczej Omnitron, aby przygotować aktualizację.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Przed jej zastosowaniem przejrzyj zwrócony zakres, warunki gotowości oraz ograniczenia odzyskiwania.
Polecenie `pnpm exec xec update local-sync --review <digest>` wykonuje
przejście i może zrestartować wymienione aplikacje. Po przerwanej odpowiedzi sprawdź
`pnpm exec xec update local-sync --status`; nie powtarzaj niepewnej operacji.
Jeśli kandydat obsługuje już przejrzany stan, użyj
`pnpm exec xec update local-sync --review <digest> --reconcile`.
Przywracanie wykonuje się poleceniem `pnpm exec xec update local-sync --review <digest> --rollback`.
Katalog pamięci podręcznej musi być prywatny dla bieżącego użytkownika. Xec ponownie wykorzystuje zweryfikowane
środowisko uruchomieniowe dla tego samego commitu i natywnego producenta Node; zmieniona kopia robocza wymaga
ponownego przygotowania. W deweloperskiej kopii roboczej wykrywa również ukończoną
lokalną kompilację wydania dla dokładnie tego samego commitu, platformy, architektury i wersji Node.
Bajty są weryfikowane lokalnie przed użyciem, bez kolejnej kompilacji, kopiowania archiwum ani
żądania CI. Nieprawidłowy wybrany artefakt nie przechodzi weryfikacji zamiast po cichu
wracać do innej kompilacji. Przygotowanie nie aktywuje środowiska uruchomieniowego.

**Od Omnitron 0.4.13:** przygotowanie hosta zachowuje lokalny dla procesu
dowód systemu plików dotyczący zweryfikowanego celu. Ponowne użycie sprawdza tożsamość, uprawnienia,
własność oraz czas zmiany każdego wpisu bez ponownego odczytu tej samej zawartości. Zmieniony plik,
dowiązanie lub manifest unieważnia ten dowód; przywrócenie starych bajtów nie może przywrócić jego ważności.
Nowy proces lub odrębna kopia wykonuje weryfikację niezależnie. Zserializowana ścieżka i
skrót SHA-256 nigdy nie upoważniają do pominięcia weryfikacji.

Pakowanie kopiuje jednocześnie do czterech niezależnych pakietów. Instalacja utrwala
(flush) jednocześnie do 16 zwykłych plików, a następnie katalogi po ich elementach potomnych. Każda
faza czeka na zakończenie dopuszczonych operacji I/O przed zwróceniem błędu, a instalacja
publikuje wynik dopiero po pomyślnej weryfikacji i zapewnieniu trwałości. Te limity ograniczają
pracę sekwencyjną bez zmiany dopuszczenia dla kopii zapasowych, stanu na żywo ani wycofania (rollback).

W kompilacjach repozytorium Omnitron zawierających `1ffcb13c` polecenie `local-stage` zwraca
potwierdzenie instalacji natychmiast po zainstalowaniu zapieczętowanego środowiska uruchomieniowego. `local-sync`
zwraca przygotowany plan do przeglądu. Oddzielny proces odzyskuje tymczasowy
katalog kompilacji. Podczas sprawdzania czyszczenia zachowaj tę samą wartość `OMNITRON_DEV_CACHE`.

Uruchom `pnpm exec xec update local-cleanup --status`, aby zobaczyć każdy zgłoszony
obszar roboczy, jego ostatnią próbę usunięcia oraz ewentualne błędy. Po przerwaniu uruchom
`pnpm exec xec update local-cleanup`, aby wznowić operację. Proces roboczy sprawdza tożsamość
katalogu oraz blokadę kompilacji przed usunięciem. Zainstalowane środowisko uruchomieniowe i potwierdzenie
aktualizacji pozostają dostępne przez cały czas czyszczenia.

Przygotowanie ma charakter wyłącznie do odczytu względem trwającej pracy. Jego plan wymienia dokładnie
te lokalnie posiadane próby wykonania kopii zapasowej, które zastosowanie aktualizacji może anulować. Operacje przywracania,
nieznane wyniki oraz operacje bez potwierdzonej lokalnej własności nadal blokują
dopuszczenie; nigdy nie są traktowane jako pomyślne anulowanie.

Stan zdrowia przygotowanej aplikacji stanowi minimalny próg akceptacji aż do końcowej
weryfikacji. Przy wywołaniu `apply` gorszy stan zdrowia zostaje odrzucony przed dopuszczeniem lub zmianami
procesów; przejrzany plan nie zostaje zastąpiony słabszym poziomem bazowym. Sama poprawa
zachowuje skrót. Pozostałe zmiany, w tym generacja aplikacji,
konfiguracja, role i infrastruktura, nadal wymagają dotychczasowych kontroli.
Nie czyni to rotacji procesu roboczego zgodną z wcześniejszym planem. Zobacz
[granice implementacji i aktywacji](./backend-handoff.md#choose-the-update-mechanism).

Prywatna migawka restartu zachowuje swój pełny skrót integralności. Porównywanie jej
intencji restartu pomija wyłącznie znaczniki czasu `loadedAt` projektów, dzięki czemu ponowne wczytanie identycznych
definicji nie unieważnia planu. Konfiguracja, kolejność uruchamiania, środowisko,
wybory wydań oraz tożsamości właściciela i inwentarza pozostają powiązane.

Końcowa akceptacja obserwuje role, aplikacje, stan zdrowia, obserwatory źródeł, zachowane
definicje uruchamiania, Console oraz natywne kontenery w ramach jednego 15-minutowego terminu.
Jawnie oczekująca obserwacja uruchomienia lub gotowości może się ustabilizować w tym
budżecie czasowym. Zmieniona intencja lub obca własność powoduje natychmiastową odmowę. Utracony odczyt lub
wygasła obserwacja zapisuje stan `recovery-required` bez automatycznego wycofywania
potencjalnie sprawnego kandydata. Sprawdź potwierdzenie i uzgodnij pełny
stan działającego środowiska albo zleć odzyskiwanie; żadna z tych operacji nie powtarza niepewnego uruchomienia.

CLI zbudowane z `af43c7e3` raportuje wygasły budżet czasowy w polu `details.timeoutMs`.
Gdy podsystem dostarczył oczekującą obserwację, `details.lastObservation`
wskazuje jej etap, powód oraz ewentualny zgłoszony identyfikator PID. Ten sam powód pojawia się w
`receipt.error` podczas sprawdzania aktualizacji offline. Obserwacja `console`
może wskazywać oczekującą publikację Console. Obserwacja `applications` może
wskazywać aplikację oczekującą na nową generację procesu.

Zastosowanie przejrzanego skrótu najpierw zapisuje stan `draining`. W kompilacjach zawierających
`d52ccdde` plan z polem `consolePublication` alokuje nowy kontener nginx
w czasie, gdy bieżące Console i aplikacje obsługują ruch. Jego natywny identyfikator, port,
konfiguracja oraz zamontowana kompilacja muszą zgadzać się z planem. Potwierdzenie zapisuje czas
rozpoczęcia i zakończenia alokacji w polu `consoleAllocation.target`. Gdy stare
Console zwolni swój adres, kontroler uruchamia dokładnie ten sam kontener i odczytuje
jego znacznik kompilacji po HTTP. Utracona odpowiedź usługi Docker jest uzgadniana względem zapisanego identyfikatora.

Na instancji macOS uruchamiającej `d52ccdde` launchd może zakończyć zatrzymywanie usługi,
podczas gdy pierwotny kontener nginx nadal zajmuje nazwę i port Console. W
takim przypadku aktualizacja zgłasza błąd `The canonical Console belongs to another allocation`
i wstrzymuje uruchamianie aplikacji. Ten sam błąd może zablokować odzyskiwanie
w tej kompilacji. Sprawdź pierwotny identyfikator w `plan.consolePublication.containerId`,
potwierdzenie alokacji oraz kompilację serwowaną po HTTP przed zaplanowaniem
odzyskiwania wspomaganego przez operatora. Zachowaj istniejący kontener i jego konfigurację
do czasu ustalenia tożsamości obsługującej instancji.

Koordynator zbudowany z `d1068168` weryfikuje, który kontener zajmuje
publiczną nazwę po nadzorowanym zamknięciu. Zwalnia przejrzanego poprzednika
po jego pełnym identyfikatorze Docker przed uruchomieniem wybranego kontrolera. Jeśli Docker utraci
odpowiedź, odzyskiwanie obserwuje ten identyfikator przy użyciu tego samego potwierdzenia wycofania.
Inny kontener pod publiczną nazwą blokuje operację. Ponowne sprawdzenie gotowej
alokacji zachowuje czas, w którym po raz pierwszy osiągnęła gotowość.

Po dopuszczeniu kontroler wstrzymuje nowe kopie zapasowe i może anulować nieukończone
próby wymienione w planie. Próba, która już się zakończyła, zostaje zaobserwowana bez
jej ponawiania. Następnie kontroler
wymaga świeżego certyfikatu odzyskiwania oraz niezmienionej intencji restartu
przed zatrzymaniem dowolnego procesu. Nowa próba kopii zapasowej lub zmieniona aktywna rewizja
wymaga nowego przeglądu. Obsługujący kontroler ogłasza
`runtimeRestartAdmissionProtocol: 1` dla tego kontraktu dopuszczenia.

Wstrzymanie przetrwa wymianę backendu: nowy kontroler odczytuje to samo natywne
potwierdzenie aktualizacji przed przywróceniem harmonogramów i dopuszczeniem efektów kopii zapasowych. Zapisane
harmonogramy są wznawiane po utrwaleniu stanu `accepted`, `rolled-back` lub `aborted`, nawet
jeśli odpowiedź CLI została utracona. W czasie wstrzymania pojedynczy obserwator o ograniczonym zakresie ponownie sprawdza
potwierdzenie po jednej sekundzie. Nigdy nie czyści nieznanych roszczeń dotyczących kopii zapasowych ani nie nadpisuje
harmonogramów operatora. Polecenie `omnitron backup schedules` raportuje wstrzymanie; jego pole
JSON `admission` zawiera skrót i fazę aktualizacji lub powód `unconfirmed`, jeśli
brakuje dowodów lub są one nieprawidłowe.

Jeśli dopuszczenie zakończy się niepowodzeniem przed zamknięciem, aktualizacja zwalnia własne wstrzymanie i zapisuje
`aborted`; aplikacje działają dalej bez restartu wycofującego. Utracona odpowiedź potwierdzająca zwolnienie
pozostawia stan `draining` w potwierdzeniu. Odzyskiwanie tej fazy wyłącznie
zwalnia dopuszczenie tego samego planu, bez zatrzymywania ani przywracania aplikacji.
Polecenie `omnitron backend status` nadal raportuje całą aktywność i blokady odzyskiwania.

Backend wycofania również musi obsługiwać przejrzane uruchamianie stosów, chyba że każdy stos
ma już dokładnie zapisany przegląd zachowania infrastruktury. Instalacja nowego
kandydata nie dodaje tej możliwości do poprzedniego środowiska uruchomieniowego. W przypadku starszej
instalacji najpierw sprawdź przejście samego backendu poleceniem
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Po przejrzeniu i aktywowaniu tego przejścia ponownie przygotuj `local-sync`.
Krok dotyczący samego backendu zachowuje właściciela i aplikacje; kolejny lokalny
plan obejmuje ich restart i zachowuje zaktualizowany backend na potrzeby wycofania właściciela.
Zakres i kontrakt odzyskiwania opisuje sekcja [przekazanie backendu](./backend-handoff.md).

Programowe weryfikatory importują `verifyRuntimeArtifact` lub `inspectRuntimeArtifact`
z `@omnitron-dev/omnitron/runtime-artifact`. Ta druga funkcja zwraca
sprawdzenie `assertUnchanged()` dla zweryfikowanej migawki systemu plików. Zmieniona migawka
unieważnia dowód; nie stanowi on trwałego upoważnienia do uruchomienia ani aktywacji.

## Śledzenie wdrożenia {#trace-a-deployment}

Otwórz **Projects → Deployments** i wybierz docelowy stos. Dopasuj identyfikator wydania (release ID) i odbiorcę do śledzonej operacji. Zakończony transfer potwierdza jedynie dostarczenie. Przed zamknięciem okna sprawdź uruchomienie oraz stan działania każdej generacji.

| Etap | Polecenie i dowód |
| --- | --- |
| Budowanie | `omnitron release plan-build <project> <stack>` zapisuje definicję Pipeline dla wybranego wystawcy (issuer) oraz przypiętych commitów projektu i frameworka. Przejrzyj plik wyjściowy przed zapisaniem. |
| Inspekcja | `omnitron pipeline show <id>` odczytuje zapisaną definicję, włącznie z wartościami zmiennych środowiskowych. Zachowaj wynik jako poufny. Dla konkretnego uruchomienia użyj `omnitron pipeline status <runId>`. |
| Weryfikacja kopii odzyskiwania | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` weryfikuje zatrzymaną kopię PostgreSQL i MinIO na zgłoszonych węzłach. |
| Próba migracji | `omnitron stack prepare-rehearsal <project> <stack> <release>` wykorzystuje przebieg fizycznej weryfikacji. Następnie `omnitron stack rehearse-migrations <project> <stack> <release>` uruchamia zweryfikowany wykaz aplikacji na tej prywatnej kopii. |
| Test powrotu po zapisach | `omnitron stack plan-recovery <project> <stack> <release>` generuje definicję powiązaną z wydaniem powrotnym, commitem sondy (probe commit) oraz węzłem QA. Jej krok QA uruchamia `omnitron pipeline qualify-recovery` z przypiętym weryfikatorem i danymi wejściowymi. |
| Sprawdzenie dopuszczenia | `omnitron stack check-release <project> <stack> <release>` raportuje, czy cel akceptuje to wydanie. Przed zatrzymaniem czegokolwiek przejrzyj blokady. |

### Odzyskiwanie utraconej odpowiedzi {#recover-a-lost-reply}

Najpierw zbadaj pierwotny przebieg poleceniem `omnitron pipeline reconcile <runId>`. Uzgadnianie odczytuje potwierdzenia wykonania (receipts). Sam brak odpowiedzi nie pozwala stwierdzić, czy odbiorca już podjął działanie.

- Dla wybranego wydania **potwierdź działające generacje** poleceniem `omnitron stack confirm-start <project> <stack>`. Podaj oryginalne `--release`, skrót (digest) `--manifest` oraz `--node-id`. Sprawdza to działające aplikacje bez uruchamiania kolejnej kopii.
- Dla pełnego zatrzymania **potwierdź pierwotną operację** poleceniem `omnitron stack confirm-stop <project> <stack>`. Dopasuj `--operation`, `--source-node` oraz `--source-host` do zweryfikowanego zatrzymania.
- Dla przerwanej lokalnej aktualizacji polecenie `omnitron runtime update resume-apps <digest> <project> <stack>` wyświetla podgląd aplikacji pominiętych po niepowodzeniu wymagania wstępnego. Zweryfikuj proponowaną listę przed podaniem `--review`.

### Inspekcja przerwanej instalacji {#inspect-an-interrupted-installation}

W przypadku przerwanego etapu pasywnego użyj polecenia `omnitron fleet rollout inspect-stage-fence <node>` z kwalifikowanym inspektorem. Odpowiednikiem administratora systemu Linux jest `omnitron service inspect-stage-fence`. Zachowaj wynik obserwacji oraz zweryfikuj dowody dotyczące hosta i ponownego uruchomienia przed użyciem `omnitron fleet rollout recover-stage-fence` albo jego lokalnego odpowiednika `omnitron service recover-stage-fence`.

Polecenie `omnitron service recover-installation` analizuje martwy instalator i jego dzierżawę (lease). Wycofaj wyłącznie zweryfikowaną dzierżawę na przyłączonej instancji. Wewnętrzny krok `omnitron fleet retain-bundles` należy do nadzorowanego przepływu pracy (workflow). Zachowaj jego potwierdzenie razem z przebiegiem.

## Cykl życia demona {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Uruchamia demona w tle. Automatycznie wykrywa plik `omnitron.config.ts` w bieżącym katalogu roboczym lub w dowolnym katalogu nadrzędnym.

| Opcja | Efekt |
| --- | --- |
| `-c, --config <path>` | Jawna ścieżka do pliku `omnitron.config.ts` |
| `-p, --project <name>` | Początkowa nazwa projektu (domyślnie: automatyczne wykrywanie na podstawie CWD) |
| `-f, --foreground` | Uruchomienie demona podpiętego do terminala lub nadzorcy (supervisor) |
| `--no-infra` | Pominięcie przygotowania infrastruktury Docker |
| `--no-watch` | Wyłączenie obserwowania zmian w plikach w obrębie całego demona |
| `--master` | Pierwsze uruchomienie: ustawienie jako master w klastrze |
| `--slave [host:port]` | Pierwsze uruchomienie: ustawienie jako slave; opcjonalny adres mastera |
| `--webapp` / `--no-webapp` | Przełączenie automatycznego uruchamiania interfejsu konsoli |

Uruchomienie na pierwszym planie przekazuje sterowanie do cyklu życia demona, a nie do procedury zakończenia CLI. Po inicjalizacji proces dalej obsługuje wywołania RPC; jego zamykaniem zajmuje się Titan. Jeśli demon już działa, kolejne wywołanie `up --foreground` zgłasza ten stan i kończy działanie bez uruchamiania drugiego kontrolera.

### `omnitron down` {#omnitron-down}

Zatrzymuje demona — bezpiecznie zatrzymuje każdy projekt, stos i kontener infrastruktury.

### `omnitron release preflight` {#omnitron-release-preflight}

Sprawdza dostępność narzędzi, ustawioną pojemność buildera, aktywne i zakolejkowane zadania oraz obsługę publikacji we wspólnym magazynie (shared store). W potoku (pipeline) użyj `--json`.

### `omnitron release builds` {#omnitron-release-builds}

Wyświetla listę zadań kontrolera, opcjonalnie ograniczoną do jednego projektu. W agencie lub kliencie CI użyj `--json`.

### `omnitron release job` {#omnitron-release-job}

Odczytuje pojedyncze zadanie na podstawie ID. Użyj `--follow`, aby obserwować fazy aż do osiągnięcia stanu końcowego.

### `omnitron release stop-build` {#omnitron-release-stop-build}

Anuluje wskazane zadanie oczekujące w kolejce lub właśnie wykonywane. Pozostałe projekty zachowują swoje sloty.

### `omnitron stack check-release` {#omnitron-stack-check-release}

Sprawdza dopuszczenie dla wskazanego projektu, stosu i identyfikatora wydania. Korzysta z tej samej metody tylko do odczytu co okno dialogowe wdrożenia w Console. W przypadku odmowy kod wyjścia jest niezerowy.

### `omnitron ping` {#omnitron-ping}

Sprawdza, czy demon działa. Kod wyjścia `0` = działa, niezerowy = nie działa.

### `omnitron kill` {#omnitron-kill}

Wymusza zabicie procesu demona. Używaj wyłącznie wtedy, gdy `down` nie odpowiada.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Zgłasza procesy platformy do systemu operacyjnego. W trybie rezydentnym właściciel (owner) utrzymuje działanie aplikacji, podczas gdy niezależny strażnik (guardian) nadzoruje backend. W trybie sprzężonym (coupled) demon jest również właścicielem procesów aplikacji, więc jego awaria może je przerwać. Nadzór systemu operacyjnego i nadzór aplikacji mają rozdzielone odpowiedzialności.

| Polecenie | Efekt |
| --- | --- |
| `omnitron service install` | Dodaje nadzór w systemie operacyjnym; tryb rezydentny wymaga zatrzymanego backendu i właściciela |
| `omnitron service install --prepare` | Przygotowuje niezależne definicje usług właściciela i backendu bez zatrzymywania procesów |
| `omnitron service install --prepare --owner-runtime <sha256>` | Przygotowuje zainstalowaną wersję właściciela niezależnie od wybranego strażnika i backendu |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Dedykowane konto usługowe systemu Linux publikuje sprawdzony rekord nadzoru i zachowuje poprzednika. |
| `omnitron service system-pair <action>` | Administrator hosta przegląda, instaluje lub uruchamia dedykowaną parę systemd. Instalacja i uruchomienie wymagają dokładnie tego przeglądu. |
| `omnitron service uninstall` | Zatrzymuje nadzorowanego demona i usuwa usługę |
| `omnitron service status` | Informuje, czy system operacyjny sprawuje nadzór i jaki stan raportuje |

Podczas przygotowania obie role domyślnie wskazują wybrane, zapieczętowane środowisko uruchomieniowe (sealed runtime). `--owner-runtime` wybiera innego, już zainstalowanego i zweryfikowanego właściciela na podstawie jego pełnego skrótu SHA-256. Jego natywny plik wykonywalny oraz zadeklarowane możliwości (capabilities) muszą spełniać wymagania wybranego backendu. Po zweryfikowanym zamknięciu zainstaluj usługę z tym samym skrótem właściciela, skrótem wybranego backendu oraz zakresem usługi (service scope). Powtórz `service install --prepare` przy zatrzymanych procesach, aby przejrzeć inne zainstalowane role. Zapisany plan musi nadal należeć do tej samej instancji, katalogu wykonawczego, zakresu i usług natywnych; jego zwalidowane środowisko prywatne jest zachowywane dokładnie w niezmienionej postaci, łącznie z sekretami nieobecnymi w bieżącej powłoce. Nieprawidłowe zapisane rekordy powodują odrzucenie przygotowania. Instalacja utrzymuje ścisłe dopasowanie ról w ramach blokady operacji środowiska uruchomieniowego oraz wymaga zatrzymanych procesów i wygaszonych usług natywnych; sam brak PID nie wystarcza. Nie zatrzymuje usług, nie wybiera rozwiązania zapasowego ani nie aktualizuje automatycznie możliwości starego właściciela. Aktualizacje samego backendu korzystają z `backend upgrade` i zachowują bieżącego właściciela.

| Platforma | Co jest zapisywane |
| --- | --- |
| macOS | LaunchAgent w `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | Jednostka użytkownika systemd w `~/.config/systemd/user/omnitron-daemon.service` |

**Ponowne uruchomienia odbywają się wyłącznie po awarii**, dzięki czemu `up` i `down` zachowują swoje dotychczasowe znaczenie. Bezpieczne `omnitron down` kończy się kodem 0 i pozostawia demona wyłączonego; awaria lub `SIGKILL` powoduje nieprawidłowe zakończenie i automatyczne ponowne uruchomienie (`KeepAlive={SuccessfulExit:false}` w launchd, `Restart=on-failure` w systemd). Instalacja usługi nie odbiera możliwości używania `down`.

W trybie sprzężonym nadzorca uruchamia ten sam plik `daemon-entry.js`, który rozwidla (forkuje) `omnitron up` — jedna ścieżka kodu demona z dwoma sposobami uruchamiania — a ten punkt wejścia utrzymuje strażnika PID pojedynczej instancji, dzięki czemu oba nigdy nie mogą się jednocześnie powiązać (bind).

## SDK deweloperskie {#development-sdk}

Od wersji Omnitron 0.4.9 uruchamianie lub restartowanie aplikacji źródłowej
odświeża jej istniejące konteksty esbuild przed uruchomieniem. Naprawiona instalacja
pakietów jest ponownie rozwiązywana nawet wtedy, gdy pliki źródłowe aplikacji
nie uległy zmianie. CLI i RPC zgłaszają powodzenie wyłącznie dla aplikacji
potwierdzonych jako online; przed ponowieniem próby sprawdź nieudane lub
trwające uruchomienie.

| Polecenie | Wynik |
| --- | --- |
| `omnitron sdk init` | Przygotowuje hook pnpm oraz plik blokady dystrybucji w obszarze roboczym konsumenta |
| `omnitron sdk dev [checkout]` | Wybiera lokalne SDK i obserwuje jego zmiany; `--stack <name>` włącza odświeżanie obserwowanych aplikacji lokalnych |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Buduje SDK, uruchamia zatrzymane lokalne drzewo robocze na przejrzanej infrastrukturze i kontynuuje obserwowanie zmian. Dodaj `--no-watch`, aby wykonać pojedyncze uruchomienie. |
| `omnitron sdk status [--stack <name>]` | Weryfikuje importy i pokazuje aktywne źródło. Dla stosu porównuje jego artefakty wyjściowe SDK i bieżące generacje właściciela z zapisanymi potwierdzeniami odświeżenia. Obsługuje globalną flagę `--json`. |
| `omnitron sdk prepare [checkout] --check` | Sprawdza, czy następny wybór trybu deweloperskiego wymaga migawki odzyskiwania. Pomiń `--check`, aby ją zachować, gdy konsumenci obsługują żądania. |
| `omnitron sdk reconcile --stack <name> --check` | Sprawdza zapisane uruchomienie SDK względem właściciela. Pomiń `--check`, aby potwierdzić przyjęte uruchomienie. |
| `omnitron sdk adopt --stack <name> --check` | Przy zatrzymanych konsumentach pozwala przejrzeć bieżące pliki. `--review <digest>` akceptuje przejrzany stan i zachowuje wcześniejszą niepewną próbę w historii. |
| `omnitron sdk registry` | Przywraca zamrożoną instalację z rejestru |
| `omnitron sdk vendored` | Przywraca zatwierdzone archiwa SDK i weryfikuje integralność ich pliku blokady, zainstalowane pliki oraz pakiety przechodnie |
| `omnitron sdk recover [--stack <name>]` | Przywraca zachowane bajty SDK oraz powiązania zależności bez ponownego budowania i instalowania |

Każde polecenie przyjmuje flagę `--project-dir <path>`. Wybór deweloperski ma
zasięg lokalny dla maszyny. Obserwator działa na pierwszym planie polecenia
`sdk dev`; zapisanie wyboru nie uruchamia obserwatora w tle. Pozostaw to
polecenie uruchomione lub wznów je po jego zakończeniu.

Polecenie `recover` wymaga zachowanej operacji przejścia ze zweryfikowaną
własnością plików oraz zatrzymanych aplikacji źródłowych. Z flagą `--stack`
sprawdza również wskazany stos lokalny. Odmawia nadpisania niepowiązanych
modyfikacji lub artefaktów wyjściowych, których własność nie została zapisana
przed przerwanym budowaniem lub instalacją. Odzyskiwanie przywraca bajty
i powiązania; nie restartuje aplikacji ani nie poświadcza ich gotowości.
Przed wznowieniem pracy sprawdź `sdk status` oraz przejrzany stan stosu.

Od wersji Omnitron 0.4.9 polecenie `sdk status` weryfikuje również bieżące
dane wejściowe budowania Turbo, natywnego producenta Node oraz skróty artefaktów
wyjściowych. Zgłasza aktualną kompilację tylko wtedy, gdy pasują one do
zapisanego punktu kontrolnego budowania. Zmienione źródła lub zależności,
niepełne budowanie albo starszy punkt kontrolny wymagają ponownego zbudowania
poleceniem `sdk dev`; inspekcja nigdy nie instaluje, nie buduje ani nie
restartuje aplikacji.

Obserwowanie SDK wykorzystuje Xec Loader do monitorowania systemu plików. Od
wersji Omnitron 0.4.9 obserwowane katalogi i współdzielone pliki wynikają
z grafu zadań Turbo; dane wejściowe Turbo decydują, czy zmiana wymaga
budowania. Deklaruj dane wejściowe budowania w Turbo, w tym generatory
i współdzieloną konfigurację. Nieobsługiwane lub nieograniczone katalogi główne
obserwacji powodują jawny błąd. Zapisy atomowe są wykrywane, zmiany są łączone,
a modyfikacje wprowadzone podczas budowania są przetwarzane po jego zakończeniu.
Wygenerowane artefakty wyjściowe i zainstalowane zależności nie wywołują pętli
ponownego budowania. Anulowanie zamyka obserwatory i czeka na ustabilizowanie
się aktywnego budowania.
Zobacz [lokalny rozwój SDK i wdrożenia z rejestru](./releases.md#local-sdk-development-and-registry-deployments).

## Zarządzanie projektami {#project-management}

*Projekt* to jedno repozytorium z wieloma nazwanymi stosami. Dodaj repozytorium
jednorazowo; konfiguracje z podkatalogów dostarczają stosy do tego właściciela.
Zobacz [projekty i stosy](./projects.md), aby zapoznać się z zasadami
komponowania i bezpiecznej konsolidacji.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron project add <name> <path>` | Dodaje repozytorium jednorazowo |
| `omnitron project configuration list <project>` | Wyświetla źródła konfiguracji należące do projektu |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importuje każdy stos źródłowy; opcjonalna flaga `--registration` zachowuje starszą przestrzeń nazw |
| `omnitron project configuration detach <project> <name>` | Przywraca zaimportowane źródło jako samodzielny wpis bez restartowania aplikacji |
| `omnitron project topology` (opcjonalny projekt, `--stack <name>`) | Skonfigurowane zależności i ostrzeżenia o pokryciu; obsługuje globalną flagę `--json` |
| `omnitron project list` (alias `proj list`) | Wyświetla listę dodanych projektów |
| `omnitron project remove <name>` | Usuwa wpis projektu (nie usuwa plików) |
| `omnitron project scan` | Skanuje procedury rozruchowe aplikacji i raportuje ich wymagania infrastrukturalne |

Aliasy: `omnitron proj` działa tak samo jak `omnitron project`.

## Zarządzanie stosami {#stack-management}

*Stos* to nazwane środowisko w ramach projektu (typowe wartości: `dev`,
`staging`, `prod`). Stosy ograniczają wdrożenia i infrastrukturę do podzbioru
aplikacji projektu.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Wszystkie stosy we wszystkich projektach (filtrowanie za pomocą `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Utworzenie nowego stosu (`-t, --type local\|remote\|cluster`, domyślnie `local`; `-a, --apps` nazwy oddzielone przecinkami lub `all`, domyślnie `all`) |
| `omnitron stack delete <project> <stack>` | Usunięcie stosu |
| `omnitron stack status <project> <stack>` | Stan poszczególnych aplikacji w ramach stosu |
| `omnitron stack progress <project> [stack]` | Najnowsza obserwacja transferu zdalnego dla każdego stosu, węzła i aplikacji, wraz z identyfikatorem operacji oraz ewentualnym identyfikatorem wydania |
| `omnitron stack diagnose <project> <stack>` | Kontrole wymagań wstępnych (tylko do odczytu) oraz planowane zmiany przed uruchomieniem |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Podgląd lub potwierdzenie przez administratora [zachowanych obserwacji kontenerów](#revalidate-local). Pozostawia aplikacje zatrzymane lub uruchomione bez zmian. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | Podgląd lub potwierdzenie przez administratora [przeładowania lokalnego modułu Lua bramy](#reload-local-gateway) na działającym lokalnym stosie z drzewa roboczego z zachowanymi kontenerami. |
| `omnitron stack prepare-release <project> <stack> <release>` | Pobranie brakującego wydania ze skonfigurowanego magazynu, sprawdzenie dopuszczenia celu i przygotowanie archiwów na lokalnym stosie |
| `omnitron stack start <project> <stack> [--release <id>]` | Uruchomienie stosu. Jawnie wskazane wydanie staje się trwałym lokalnym wyborem. Kolejne uruchomienia ponownie go używają. |
| `omnitron stack start <project> <stack> --working-tree` | Uruchomienie zatrzymanego lokalnego stosu z przypisanego źródła i wyczyszczenie wyboru wydania. Stosy oparte wyłącznie na wydaniach odrzucają tę opcję. |
| `omnitron stack resume <project> <stack>` | Wznowienie zachowanego wydania na węzłach objętych potwierdzonym zatrzymaniem klastra. Wyniki częściowe i niepotwierdzone kończą się niezerowym kodem wyjścia. Sprawdź każdy węzeł w danych wyjściowych `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Inspekcja każdego celu za pomocą `--dry-run`. Tryb domyślny zatrzymuje aplikacje i kontenery z zachowaniem wolumenów. Dodaj `--keep-infrastructure`, aby zatrzymać aplikacje przy jednoczesnym zachowaniu kontenerów i własności. Do wykonania użyj tego samego trybu i skrótu. |
| `omnitron stack runtime <project> <stack>` | Wyświetlenie szczegółów środowiska uruchomieniowego (kontenery, porty) |

Zatrzymanie serwisowe samych aplikacji wyłącza również ich automatyczne
wznawianie i zachowuje wybrane wydanie. Restart backendu lub właściciela nie
uruchamia aplikacji ponownie; należy użyć jawnego polecenia `stack start`. Oba
tryby zatrzymania współdzielą te same uprawnienia, procedurę przeglądu, barierę
wykonania oraz potwierdzenia dla poszczególnych węzłów. Starszy węzeł zdalny,
który nie może potwierdzić zachowania stanu, blokuje przygotowanie zamiast
uruchamiać destrukcyjny mechanizm awaryjny. Zobacz sekcję dotyczącą
[potwierdzonych zatrzymań stosu](./projects.md#confirmed-stack-stops).

### Po lokalnym restarcie Dockera {#revalidate-local}

Jeśli te same kontenery ponownie działają poprawnie, ale ich zaobserwowana
generacja uległa zmianie, administrator może zweryfikować zebrane dane na
działającym backendzie. Wymaga to zapisanego w systemie lokalnego stosu
będącego właścicielem swojej infrastruktury, zachowanej alokacji oraz
istniejącego zatwierdzenia uruchomienia w trybie zachowania (preserve).

```bash
omnitron --json stack revalidate sample dev
```

Porównaj projekt, stos, identyfikatory kontenerów oraz zmiany widoczne w
podglądzie. Przed podjęciem decyzji o potwierdzeniu sprawdź pole `data.launch`.

| Co się zmieniło? | `data.launch` | Efekt potwierdzenia |
| --- | --- | --- |
| Zatwierdzenie nadal pasuje | `unchanged` | Zapisane zatwierdzenie uruchomienia pozostaje aktualne. |
| Różni się wyłącznie natywna obserwacja | `renew` | Omnitron odnawia zatwierdzenie na podstawie tej obserwacji. |
| Poprzedniego uruchomienia nie da się odtworzyć na podstawie nowych danych | `separate-review-required` | Monitorowanie otrzymuje nową obserwację. Zapisane uruchomienie pozostaje bez zmian. |

Jeśli uruchomienie wymaga osobnego przeglądu, sprawdź je poleceniem
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Aby potwierdzić, przekaż dokładną wartość `data.digest` do polecenia
`omnitron stack revalidate sample dev --review <digest>`. Spowoduje to
ponowną inspekcję kontenerów. Zastąpienie kontenera albo zmiana właściciela,
konfiguracji lub powiązania ingress blokuje potwierdzenie. Żaden z tych kroków
nie uruchamia aplikacji, nie udostępnia kontenerów, nie wybiera wydania ani nie
uruchamia migracji.

### Przeładowanie lokalnego modułu Lua bramy {#reload-local-gateway}

Na działającym lokalnym stosie z drzewa roboczego o niezależnej własności i
zachowanym kontenerze bramy administrator może przejrzeć i przeładować
pojedynczy istniejący plik `lua/*.lua` (uprawnienia `0644`) zmieniony między
dwoma różnymi 40-znakowymi commitami Git, bez zatrzymywania aplikacji ani
zastępowania kontenera.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Podgląd odczytuje oba commity z lokalnych obiektów Git, weryfikuje, że HEAD,
indeks Git oraz aktualnie zamontowane pliki są zgodne z `--to`, sprawdza
cztery montowania bramy tylko do odczytu (`nginx.conf`, `docker-entrypoint.sh`,
`maintenance.html`, `lua`) i zwraca `operation: "reload"` (lub `"adopt"`, gdy
wcześniej potwierdzone przeładowanie oczekuje wyłącznie na uzgodnienie z
monitorem) wraz z 64-znakowym skrótem SHA-256 w polu `digest`. Potwierdź za
pomocą `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Przeładowanie testuje konfigurację OpenResty, zapisuje prywatne potwierdzenie
intencji w `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, wysyła
jeden sygnał `HUP`, czeka na nowe procesy robocze pod tym samym procesem
głównym i odnawia zapisane zatwierdzenie uruchomienia tylko wtedy, gdy `launch`
ma wartość `renew`. Jeśli potwierdzenie RPC zostanie utracone w trakcie
zatwierdzania, CLI zakończy działanie niezerowym kodem wyjścia z
`outcome: "unknown"` i nie ponowi operacji automatycznie; przed podjęciem
kolejnego działania sprawdź stos i ponownie uruchom podgląd.

### Restart z zachowaną infrastrukturą {#restart-with-preserved-infrastructure}

W przypadku zachowanego wydania sprawdź uruchomienie w trybie zachowania
infrastruktury przed jego wykonaniem:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Po zweryfikowanym zatrzymaniu użyj zwróconego skrótu dokładnie dla tego
uruchomienia:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Uruchomienie w trybie zachowania ponownie sprawdza dopuszczenie wydania oraz
natywne dane infrastruktury. Pomija udostępnianie zasobów, konfigurację
wstępną, migracje, przesyłanie plików statycznych i przygotowanie środowiska;
niezgodność powoduje odrzucenie uruchomienia. Zmiana środowiska uruchomieniowego
lub ścieżki instalacji może unieważnić wcześniejszy skrót i wymagać nowego
przeglądu.

Polecenie `stack stop --keep-infrastructure` trwale wybiera politykę zachowania.
Zwykłe uruchomienie lub autostart nie może jej po cichu zastąpić uzgadnianiem.
Jawne użycie `--infrastructure reconcile` jest osobno weryfikowaną operacją
udostępniania zasobów, konfiguracji wstępnej i migracji. Zobacz sekcję
[własność infrastruktury](./infrastructure.md#infrastructure-ownership), aby
poznać podział odpowiedzialności.

Przed pierwszym uruchomieniem lub po zmianie środowiska:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Ten sam raport pojawia się w Console w sekcji **Stosy → Diagnostyka**. Dane JSON
zawierają pola `checkedAt`, `durationMs`, `status`, ustrukturyzowane `checks`
oraz jawny zakres `deferred`. Kod wyjścia `0` oznacza, że kontrole wymagań
wstępnych zakończyły się pomyślnie (ewentualnie z planowanym utworzeniem lub
pobraniem zasobów); `1` oznacza wykrycie blokad; `2` oznacza niekompletne dane
lub błąd żądania. Pomyślne sprawdzenie wymagań wstępnych nie potwierdza
poprawności migracji bazy danych ani uruchomienia aplikacji. Nie są wykonywane
żadne operacje udostępniania zasobów ani migracje.

Lokalne kontrole Dockera obejmują zadeklarowaną własność kontenerów, zmiany w
specyfikacji, stan zdrowia, dostępność obrazów i nazwanych wolumenów,
montowania powiązań oraz konflikty portów hosta. Kontrole zdalnych hostów
docelowych pozostają jawnie niekompletne; uzupełniające dane zapewniają
`infra inspect` oraz `node check`. Konfiguracja projektu to konfiguracja
załadowana przez daemona; przeładuj ją po edycji plików konfiguracyjnych
projektu.

### Przeniesienie zatrzymanego stosu do zweryfikowanego węzła {#move-a-stopped-stack}

| Polecenie | Co ustala |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Zapisuje przenośne deklaracje wdrożenia na kwalifikowanej maszynie budującej. |
| `omnitron stack review-host-bindings <project> <stack>` | Odczytuje publiczną konfigurację hosta i skróty jednostek dla wydania oraz odbiorcy. |
| `omnitron host-config attest <profile>` i `omnitron host-config receive <ticket>` | Poświadcza zainstalowaną prywatną konfigurację i autoryzuje krótkotrwałą, pasywną instalację na odbiorcy z systemem Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instaluje zweryfikowane konfiguracje hosta przy użyciu biletu odbiorcy. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Sprawdza wydane podadresy sieci głównej Monero względem portfela przy użyciu odcisków z solą odczytanych ze standardowego wejścia. |
| `omnitron stack select-placement <project> <stack>` | Weryfikuje wydanie i odbiorcę zatrzymanego stosu. Przekazanie zwróconego skrótu do `--review` zapisuje to umiejscowienie. |

Decyzja o umiejscowieniu wskazuje miejsce docelowe. Po uruchomieniu zweryfikuj
stan środowiska uruchomieniowego i dane aplikacji. [Cykl życia wydań](./releases.md)

## Cykl życia aplikacji {#app-lifecycle}

Polecenie `omnitron watch` steruje obserwacją źródeł dla jednej aplikacji.
Użyj `omnitron watch status <app>`, aby sprawdzić jej wpis obserwacji,
`omnitron watch suspend <app>`, aby wstrzymać go podczas działania procesu,
oraz `omnitron watch resume <app> <receipt>`, aby przywrócić ten wpis dla
przyszłych zmian.

Te polecenia przyjmują argument `[app]`. Bez podania aplikacji działają na
**wszystkich** zarządzanych aplikacjach.

Polecenia `start`, `stop` i `restart` w wersji 0.4.9 używają wyjścia
tekstowego. Odrzucają flagę `--json` oraz `OMNITRON_OUTPUT=json` jeszcze przed
rozpoczęciem działania. Aby uzyskać ustrukturyzowany obraz wynikowego stanu
aplikacji, użyj `omnitron list --json`.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron start [app]` | Uruchamia wskazaną aplikację przez działającego daemona. Uruchomienie całej floty może także uruchomić zatrzymanego daemona. |
| `omnitron stop [app] [-f]` | Zatrzymuje wybrane aplikacje. Przekaż `--force`, aby wymusić zatrzymanie. |
| `omnitron restart [app]` | Zatrzymanie + uruchomienie |
| `omnitron reload [app]` | Przeładowuje wskazaną nadzorowaną aplikację po jednym procesie potomnym. Aplikacje klasyczne są restartowane. Obecne polecenie zbiorcze wywołuje pełny restart. |

Użyj pełnej nazwy aplikacji, takiej jak `omnitron start project/test/api` lub
`omnitron stop project/test/api`, aby ograniczyć żądanie do jednej grupy
procesów. Istniejąca aplikacja korzysta ze swojej zapisanej definicji
uruchamiania, także po przeładowaniu projektu. Krótka nazwa współdzielona przez
dwa stosy wymaga od operatora wskazania pełnej nazwy. Gdy brakuje zapisanego
uchwytu, polecenia start i restart akceptują deklarację z pasującego projektu i
stosu. Jeśli uruchomienie wskazanej aplikacji nie może połączyć się z daemonem,
kończy się błędem. Uruchomienie daemona poleceniem `omnitron up` może również
uruchomić skonfigurowane w nim stosy. Użyj `omnitron stop all`, aby objąć
działaniem każdą zarządzaną aplikację. Operacje te wymagają odpowiadającego
daemona. Polecenia start i stop zgłaszają błąd połączenia niezerowym kodem
wyjścia. W wersji 0.4.9 polecenie restart może zwrócić kod wyjścia 0 po
zgłoszeniu niedostępności daemona; potwierdź faktyczny stan aplikacji zamiast
polegać wyłącznie na tym kodzie wyjścia. Jeśli połączenie zostanie przerwane po
wysłaniu żądania, sprawdź `omnitron list` przed ponowieniem próby. Do jawnego
zatrzymania daemona użyj `omnitron down`.

Polecenie `stop` dla wskazanej aplikacji steruje bieżącą grupą procesów;
**nie** zapisuje trwale wykluczenia aplikacji we włączonym stosie. Późniejsze
uruchomienie stosu lub przywrócenie po rozruchu systemu może uruchomić tę
aplikację ponownie. Nie traktuj pomyślnego potwierdzenia zatrzymania jako
gwarancji, że port lub tożsamość obciążenia pozostaną wolne dla zamiennika.
`stack stop` zapisuje trwałą intencję dla **całego stosu**; nie zastępuje to
wykluczenia jednej aplikacji, podczas gdy sąsiednie pozostają aktywne.
[Kontrakt właściciela o ograniczonym zakresie](./backend-handoff.md#owner-compatibility)
zapewnia barierę niższego poziomu, ale publiczny cykl życia pojedynczej
aplikacji nie udostępnia jeszcze tej gwarancji.

## Informacje {#information}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron list` (alias `ls`) | Jeden wiersz na aplikację, następnie po jednym na każdy proces topologii |
| `omnitron status` | Przegląd całego demona (aplikacje, czas działania, lider, infrastruktura) |
| `omnitron config [--json]` | Wypisanie rozwiązanej konfiguracji ekosystemu |
| `omnitron init [--force]` | Zapisanie projektu startowego w bieżącym katalogu. Nadpisanie istniejącej konfiguracji wymaga potwierdzenia lub jawnego użycia `--force`. |
| `omnitron init --existing --check` | Podgląd deklaracji frameworków i konfiguracji dla istniejącego pakietu lub przestrzeni roboczej. |
| `omnitron init --existing` | Zapisanie pustej konfiguracji aplikacji i stosu na potrzeby rejestracji. |

Anulowanie monitu o nadpisanie za pomocą Ctrl+C zachowuje istniejącą konfigurację i kończy działanie z kodem wyjścia `130`. Nieinteraktywne nadpisanie wymaga flagi `--force`. Od wersji Omnitron 0.4.15 flagi `--automation`, `--database` i `--service` wybierają niezależne możliwości dla nowego [szablonu startowego projektu](./projects.md#choose-a-project). W przypadku istniejących przestrzeni roboczych postępuj zgodnie z [przewodnikiem rejestracji](./projects.md#bring-an-existing-project).

**Interpretacja wierszy podrzędnych `omnitron list`.** Każdy wcięty wiersz to jeden wpis w topologii procesów aplikacji, a dwie z jego kolumn przekazują informacje, których nie oddaje pojedyncza liczba.

Wpis puli — deklarujący `instances > 1` — uruchamia kilka procesów i wyświetla w wierszu identyfikator PID jednego z nich, dlatego pokazuje też bieżącą liczbę działających workerów: `transform (worker) ×2`. Gdy ta liczba odbiega od deklaracji w topologii, wyświetla się na żółto jako `×1/2`; `doctor` zgłasza tę samą rozbieżność jako wynik diagnostyki.

`RST` wyświetla `-`, a nie `0`, gdy nic nie zlicza restartów danego wiersza. Nadzorca prowadzi licznik restartów dla każdego procesu potomnego, a pula nie jest procesem potomnym nadzorcy, więc w przypadku wiersza puli rzetelną odpowiedzią jest brak śledzenia. Wartość `0` sprawiłaby, że sytuacje „nigdy nie zrestartowano” i „nie jest zliczane” wyglądałyby identycznie.

`UPTIME` oznacza czas działania procesu, którego PID jest wyświetlany w wierszu — nie całej aplikacji. Proces potomny zrestartowany godzinę temu w aplikacji działającej od tygodnia pokaże jedną godzinę.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Polecenie korzysta z tych samych ograniczonych kolektorów co widok **System** w Console. Wskazany z nazwy węzeł jest odpytywany przez uwierzytelnioną sieć mesh. Wyjście JSON zawiera cel, czas zbierania danych, kompletność oraz pełną migawkę. Sprawdź `snapshot.unanswered`, aby zobaczyć błędy poszczególnych kolektorów. Kod wyjścia 1 oznacza odczyt niedostępny, nieaktualny lub częściowy albo zegar hosta przesunięty za daleko do przodu. JSON nadal zawiera wszystkie udane pomiary.

Uruchomienie stosu również udostępnia swój wynik w formacie JSON. Wartość `outcome: "confirmed"` wymaga działającego stosu, statusu online każdej zgłoszonej aplikacji oraz tego, by nie brakowało żadnej infrastruktury ani węzłów. Częściowa odpowiedź zawiera zasoby objęte problemem i ustawia kod wyjścia 1. Przekroczenie limitu czasu transportu pozostawia wynik niepotwierdzony. Przed ponowieniem żądania sprawdź stan stosu i historię wdrożeń.

## Monitorowanie {#monitoring}

Tryb rezydentny korzysta z niezależnych usług nadzorczych (guardian) dla właściciela i backendu. Zobacz [podmianę backendu](./backend-handoff.md#independent-os-supervision), aby poznać przygotowanie, odzyskiwanie po awarii, zakres systemowy oraz granice awarii właściciela.

### `omnitron logs [app]` {#omnitron-logs-app}

Śledzenie logów. Pomiń `[app]`, aby odczytać własny log demona.

| Opcja | Działanie |
| ----- | --------- |
| `-f, --follow` | Strumieniowanie nowych wpisów |
| `-n, --lines <N>` | Wyświetlenie ostatnich N wpisów (domyślnie `50`) |
| `-l, --level <lvl>` | Minimalny poziom ważności dla `trace`, `debug`, `info`, `warn`, `error` lub `fatal`. Użyj `unknown` albo poziomu zdefiniowanego przez aplikację, aby dopasować dokładnie. |
| `-g, --grep <pattern>` | Filtrowanie komunikatu wyrażeniem regularnym |
| `--file` | Odczyt z plików logów (automatyczne przełączenie, gdy demon jest offline) |
| `--node <name-or-id>` | Odczyt zreplikowanych rekordów z jednego węzła zdalnego zapisanego w rejestrze; nigdy nie przełącza się na pliki lokalne |

Do diagnostyki produkcyjnej używaj pełnego uchwytu aplikacji:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

Opcja `--node` rozwiązuje nazwę węzła lub unikalny prefiks identyfikatora w rejestrze i korzysta z tego samego kontraktu `OmnitronLogs.streamLogs` co Console. Flagi `--node` i `--file` wzajemnie się wykluczają. Pomiń `--node`, aby odpytać maszynę lokalną. Wyjście JSON zapisuje źródło i węzeł; pusty wynik nie dowodzi, że żadne żądanie nie wystąpiło.

### `omnitron monit` {#omnitron-monit}

Interaktywny panel TUI — aplikacja terminalowa wyświetlająca na żywo zużycie CPU, pamięć RSS oraz liczbę restartów dla każdego procesu. Wyjście klawiszem `q`.

### `omnitron health [app]` {#omnitron-health-app}

Zbiorczy raport kondycji na podstawie wskaźników `titan-health`.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Migawka bieżących liczników CPU, pamięci, opóźnień i RPC.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Sprawdza kondycję zgłaszaną przez aplikację, zadeklarowaną gotowość oraz dostępność HTTP/TCP. Działający proces ani odpowiedź HTTP 200 nie mogą nadpisać nieudanego sprawdzenia po stronie aplikacji. Bez podanej nazwy aplikacji obejmuje każdą lokalną aplikację oraz zadeklarowaną infrastrukturę stosu.

Użyj `omnitron --json health-check [app]`, aby uzyskać ten sam raport w formacie strukturalnym. Zarówno tryb czytelny dla człowieka, jak i tryb JSON kończą się kodem wyjścia 1, gdy dowolne sprawdzenie ma stan zdegradowany lub niezdrowy; wyjście JSON zachowuje poszczególne sprawdzenia i ich przyczyny.

### `omnitron discover` {#omnitron-discover}

Skanuje Docker i SSH na znanych hostach w poszukiwaniu procesów zarządzanych przez Omnitron, których nie ma jeszcze w rejestrze. Przydatne podczas migracji istniejącej floty.

## Skalowanie {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Zmiana rozmiaru jednej zadeklarowanej puli procesów w działającej aplikacji bootstrap. Nazwa procesu jest wymagana; rozmiaru klasycznych aplikacji i procesów singleton nie można zmieniać. Liczba instancji musi być dodatnią bezpieczną liczbą całkowitą. Stała pula przyjmuje wartości od 1 do skonfigurowanej wartości `maxInstances` (lub zadeklarowanego rozmiaru, gdy maksimum nie jest ustawione). Pula automatyczna zachowuje zadeklarowany rozmiar początkowy jako minimum i korzysta ze skonfigurowanego maksimum albo czterokrotności rozmiaru początkowego, jeśli maksimum pominięto.

Operacja zmienia liczebność w czasie działania do czasu restartu. Nie modyfikuje konfiguracji aplikacji; restart przywraca zadeklarowany rozmiar, a skalowanie automatyczne pozostaje aktywne. Wynik raportuje zaobserwowaną liczbę instancji wybranej puli. Dla agentów polecenie `omnitron --json scale <app> <count> --process <name>` zwraca żądanie, obserwację oraz `lifetime: "until-restart"`. Jeśli wysłane żądanie przekroczy limit czasu lub jego wynik jest nieznany, sprawdź tę pulę przed ponowieniem próby.

Właściciel musi ogłaszać obsługę `processPoolResize@1`. Starszy właściciel odrzuca żądanie bez modyfikowania aplikacji. Aktualizacja samego backendu nie dodaje tej możliwości do działającego właściciela.

## Diagnostyka {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Pojedynczy przebieg po całej instalacji, zgłaszający problemy wraz z dowodami, które je identyfikują, oraz poleceniem naprawczym.

Narzędzie odczytuje bazę danych bezpośrednio, a nie przez demona, ponieważ demon, któremu brakuje schematu bazy, wciąż bez problemu odpowiada na wywołania RPC.

**Co jest sprawdzane.** Identyfikator `id` każdego wyniku zaczyna się od nazwy obszaru, z którego pochodzi, więc poniższa tabela pokrywa się z listą używaną w wyjściu:

| Obszar | Zakres kontroli |
| ------ | --------------- |
| `daemon` | Czy odpowiada, jak szybko, czy ostatnio się restartował, czy agreguje metryki |
| `app` | Zarządzane aplikacje i ich podprocesy oraz zgodność deklarowanych portów z portami, na których odpowiadają |
| `disk` | Wolne miejsce w systemie plików instancji oraz kondycja macierzy Linux RAID lub dysków NVMe. [Diagnozowanie alertu pamięci masowej](./diagnostics.md#host-storage-health). |
| `infra` | Kontenery infrastruktury, ich kondycja, opublikowane porty oraz kontenery odłączone od stosu |
| `db` | Osiągalność, tabele wymagane przez demona, oczekujące migracje oraz tabele rozdęte, a nie jedynie duże |
| `build` | Źródła nowsze niż wynik kompilacji, źródła nigdy niekompilowane oraz demon starszy niż uruchamiana przez niego kompilacja |
| `webapp` | Czy konsola jest serwowana i czy jej proxy dociera do demona |
| `logs` | Jeden komunikat dominujący wśród dziennych błędów; powtarzalność dominująca bez jednego wiodącego komunikatu; dwukrotnie zapisane linie; operacja ponawiana bez limitu |
| `alerts` | Włączone reguły alertów, których wyrażenie nigdy nie może się wyzwolić |
| `metrics` | Czy w ogóle napływają jakiekolwiek odczyty CPU lub pamięci |
| `project` | Konfiguracja każdego projektu zapisanego w rejestrze, odczytywana z pliku zamiast z demona |
| `auth` | Które metody RPC odpowiadają bez poświadczeń i czy demon jest dostępny spoza tego hosta |
| `doctor` | Sprawdzenie, które samo zakończyło się błędem, aby żadna luka nie pozostała przemilczana |

| Opcja | Działanie |
| ----- | --------- |
| `--json` | Wyjście do odczytu maszynowego (zobacz niżej) |

Kod wyjścia wynosi `1`, gdy dowolny wynik ma poziom ważności `error`, dzięki czemu polecenie sprawdza się jako bramka CI.

**Co oznacza „nie znaleziono problemów”.** Sprawdzenie, którego nie można uruchomić, jest zgłaszane oddzielnie od sprawdzenia, które się wykonało i nic nie wykryło:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Nieosiągalna baza danych unieruchamia pięć sprawdzeń, a nieodpowiadający demon — siedem. Bez tej sekcji przemilczana luka i czysty wynik wyglądają identycznie, mimo że kierują operatora w przeciwne strony.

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

Pole `ok` oznacza „nic nie znaleziono”, a `complete` oznacza „wszystko zostało sprawdzone”. Bramka odczytująca wyłącznie `ok` nie odróżni zdrowej instalacji od niesprawdzonej.

Wyniki mają stabilny identyfikator `id` — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` i podobne. Wpis `skipped` podaje identyfikator, pod którym dane sprawdzenie zgłosiłoby wynik, albo `prefix.*`, gdy sprawdzenie zgłasza ich kilka.

Warto znać `project.config-unloadable`, zanim będzie potrzebny: demon odmawia uruchomienia z konfiguracją, której nie potrafi wczytać, zamiast startować bez żadnych aplikacji — ten wynik odpowiada więc temu, co zakomunikowałoby nieudane `omnitron up` w katalogu danego projektu. Sprawdzenie odczytuje pliki zamiast pytać demona, ponieważ demon przechowujący konfigurację wczytaną przed godzinami nie może wiedzieć, że plik został w międzyczasie zmieniony.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Szczegółowa diagnostyka aplikacji — udostępniane usługi, podział zużycia pamięci, oczekujące żądania.

| Opcja | Działanie |
| ----- | --------- |
| `--graph` | Renderowanie bieżącego grafu zależności DI zamiast informacji o pamięci i usługach |
| `--format <mermaid|dot|json>` | Format grafu (domyślnie `mermaid`) |
| `--focus <token>` | Ograniczenie grafu do jednego tokena i jego domknięcia |
| `--direction <ancestors|descendants|both>` | Kierunek domknięcia (domyślnie `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Wywołanie metody RPC na zarządzanej aplikacji:

```bash
omnitron exec api users findById u_42
```

Argumenty są parsowane jako JSON, jeśli wyglądają na JSON, a w przeciwnym razie jako ciągi tekstowe.

### `omnitron env <app>` {#omnitron-env-app}

Wyświetlenie rozwiązanych zmiennych środowiskowych aplikacji (po scaleniu nadpisań na poziomie projektu, stosu i pojedynczej aplikacji).

## Zdalne demony {#remote-daemons}

Dla węzłów lokalnych i zdalnych stosuj te same [sprawdzenia ról i procesów](#check-a-running-node).

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Dodanie zdalnego węzła do rejestru (domyślny port `9700`) |
| `omnitron remote remove <alias>` | Usunięcie z rejestru |
| `omnitron remote list` | Wyświetlenie listy zdalnych węzłów z rejestru |
| `omnitron remote status <alias>` | Inspekcja działających ról, obserwacji właściciela i procesów aplikacji |

## Operacje na flocie {#fleet-operations}

Agregacja danych ze wszystkich zdalnych węzłów (oraz lokalnego demona).

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron fleet status` | Status całej floty |
| `omnitron fleet health` | Kondycja całej floty |
| `omnitron fleet metrics` | Zagregowane metryki dla całej floty |

W przypadku systemu Linux wpisanego do rejestru postępuj zgodnie z opisem [dostarczania i przełączania](./cluster.md#linux-system-delivery).
W przypadku zasobów aplikacji zobacz [przygotowywanie i publikację bramy](./releases.md#prepare-gateway).

## Klaster (wybór lidera) {#cluster-leader-election}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron cluster status` | Potwierdzona rola decyzyjna, powód, aktualność dzierżawy, epoka oraz operacje izolowane po stronie odbiorcy (recipient-fenced). Obsługuje `--json` |
| `omnitron cluster step-down` | Zwolnienie bieżącej dzierżawy jako administrator |

Operacje klastrowe wymagają ustawienia `cluster.enabled: true` w konfiguracji demona.

## Sekrety (szyfrowane w spoczynku) {#secrets-encrypted-at-rest}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron secret set <key>` | Zapisuje sekret przez ukryte wprowadzanie w terminalu lub stdin |
| `omnitron secret set <key> --stdin` | Jawne wejście ze stdin na potrzeby automatyzacji |
| `omnitron secret get <key>` | Odczytuje odszyfrowany sekret |
| `omnitron secret list` | Wyświetla wszystkie klucze (wartości są ukryte) |
| `omnitron secret delete <key>` | Usuwa sekret |

Demon przechowuje zaszyfrowaną kopertę w swoim magazynie stanu SQLite; wcześniejszy
plik `~/.omnitron/secrets.enc` jest starszym źródłem migracji. Działający demon jest
właścicielem zapisów do sejfu. Odrzucony zapis RPC nigdy nie przełącza się awaryjnie
na zmianę jego plików.

Pomiń wartość, aby wprowadzić ją bez echa w terminalu lub przekazać z bezpiecznego
źródła przez stdin. Wejście jest ograniczone do 64 KiB; jeden końcowy znak LF lub CRLF
jest usuwany. Puste wejście oraz sprzeczne źródła (argument pozycyjny i `--stdin`) są
odrzucane. Wartości pozycyjne pozostają zgodne, lecz emitują ostrzeżenie, ponieważ
historia powłoki i argumenty procesu mogą je ujawnić. `secret get` celowo wypisuje
wartość; używaj tego polecenia wyłącznie wtedy, gdy takie wyjście jest zamierzone.

Przechowuj referencje w konfiguracji projektu, na przykład
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referencje ograniczają,
która aplikacja otrzymuje daną wartość. Nie umieszczaj danych uwierzytelniających w
plikach źródłowych, pakietach frontendowych ani argumentach poleceń. Szyfrowanie w
spoczynku nie zwalnia z konieczności ochrony frazy hasłowej sejfu, kopii zapasowych
stanu oraz konta na hoście.

Zdalne wdrożenie przesyła rozwiązaną konfigurację oraz środowisko migracji przez
kanał SSH stdin narzędzia Xec, zamiast osadzać dane uwierzytelniające w argumentach
poleceń. Istniejąca dzierżawa wdrożenia nadal zabezpiecza wyłączność tych operacji.
Konfiguracja węzła jest materializowana w prywatnych plikach (0600), dzięki czemu
aplikacje mogą uruchamiać się ponownie niezależnie od kontrolera; administrator tego
hosta może ją odczytać. Wyjście migracji korzysta ze wspólnego redaktora
diagnostycznego, ale aplikacje nadal muszą unikać samodzielnego wypisywania wartości
sekretów. Nieudane lub przerwane migracje nie są automatycznie ponawiane: sprawdź ich
dziennik, zanim zdecydujesz o ponownym uruchomieniu.

## Wdrażanie {#deployment}

### Wdrażanie i wycofywanie stosu {#stack-deployment-and-rollback}

Wdróż zbudowane wydanie poleceniem `omnitron stack start <project> <stack> --release <id>`.
Powrót do poprzedniego wydania korzysta z tego samego przepływu pracy z przejrzanym
poprzednim identyfikatorem. Dopuszczenie, odpowiednie kontrole transferu oraz gotowość
nadal obowiązują. W przypadku lokalnego stosu zobacz [Przypinanie lokalnego stosu](./releases.md#pin-a-local-stack), aby poznać sposób przygotowania, kontrolowanego przełączania i wycofywania zmian.

`omnitron deploy app` oraz `omnitron rollback` to zachowane polecenia odrzucające:
kończą działanie niezerowym kodem wyjścia bez wprowadzania zmian w aplikacjach. Ich
dawna ścieżka dla pojedynczych aplikacji potrafiła uruchomić ponownie bieżący kod, ale
nie mogła zainstalować wskazanej wersji ani przywrócić wcześniejszego artefaktu.
Odpowiadające im mutacje RPC również odrzucają żądanie przed zmianami w bazie danych
lub procesach. Akceptacja etykiety strategii w historycznym rekordzie nie oznacza
wdrożenia kroczącego (rolling), blue-green ani canary.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Buduje artefakt aplikacji bez wysyłania go ani uruchamiania. Aby zbudować wydanie z
commitami źródłowymi, manifestami i bramkami, użyj `omnitron release build`.

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

Wyświetla adresy onion ukrytych usług Tor dla działającego
stosu. Polecenie najwyższego poziomu; bez flag.

## Infrastruktura {#infrastructure}

Zarządzaj kontenerami infrastruktury (Postgres / Redis / MinIO /
niestandardowymi) przygotowywanymi na podstawie pola `omnitronConfig.infrastructure`
każdej aplikacji.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron infra up` | Przygotowuje i uruchamia wszystkie usługi infrastruktury |
| `omnitron infra down` | Usuwa kontenery należące do bieżącej konfiguracji samodzielnej i zachowuje ich wolumeny. Starsza opcja `--volumes` jest odrzucana. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Sprawdza ten host albo rozwiązuje zapisany stos i pokazuje jego lokalne kontenery lub zdalne obserwacje z poszczególnych węzłów. [Odczytywanie inwentarza](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Wyświetla logi jednej lub wszystkich usług infrastruktury |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwiera powłokę PostgreSQL lokalnego stosu lub uruchamia jednorazowo zapytanie SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwiera powłokę Redis lokalnego stosu lub wykonuje polecenie Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--dry-run]` | W ekosystemie samodzielnym rozwiązuje wybrane aplikacje do skryptów migracji pakietów i uruchamia każdy pakiet raz w kolejności zależności. Podgląd pakietów jest dostępny przez `--dry-run`. Skrypt kończący się błędem zatrzymuje sekwencję i wskazuje swoją aplikację. |
| `omnitron infra reset --yes` | Odtwarza posiadane kontenery przy użyciu ich istniejących wolumenów. |

Bezpośrednie mutacje infrastruktury wymagają instalacji samodzielnej. W przypadku
projektów deklarujących nazwane stosy korzystaj z cyklu życia projektu i stosu do
przygotowywania lub usuwania kontenerów. Przyłączony węzeł wymaga dopuszczenia przez
protokół cyklu życia klastra. Bezpośrednie operacje na kontenerach weryfikują własność
i przed usunięciem używają zaobserwowanego identyfikatora Docker.

## Potoki (automatyzacja Xec) {#pipelines-xec-automation}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron pipeline check <file>` | Sprawdza poprawność definicji JSON i jej grafu zależności w trybie offline. |
| `omnitron pipeline list` | Wyświetla wszystkie potoki |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Tworzy definicję JSON lub zastępuje jej przejrzaną rewizję bez nadpisywania równoległych zmian |
| `omnitron pipeline run <id> [--params-file <file>]` | Odczytuje bieżącą rewizję i przekazuje ją do wykonania |
| `omnitron pipeline status <runId> [--json] [--output]` | Wyświetla kroki, próby, stan oraz opcjonalnie zachowane wyjście |
| `omnitron pipeline cancel <runId>` | Wysyła żądanie anulowania i czeka na zakończenie posiadanego wykonania |

Wszystkie metody RPC potoków wymagają roli `admin`. Parametry są danymi, a nie
podstawieniami źródłowymi. Nieudane, anulowane i przerwane uruchomienia zwracają
niezerowy kod wyjścia polecenia statusu. Zobacz [Automatyzacja Xec](./automation.md),
aby poznać definicje, limity i sposób odzyskiwania po błędach.

## Kopie zapasowe {#backups}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron backup create [database]` | Tworzy kopię zapasową jednej bazy danych albo — bez argumentu — każdej lokalnie udostępnionej bazy danych stosu |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Utrwala bieżącą zawartość obiektów z jednego bucketu |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Utrwala tożsamość onion jednego stosu |
| `omnitron backup full` | Obejmuje bazy danych stosów, zadeklarowane buckety MinIO, klucze Tor oraz stan demona na tym hoście |
| `omnitron backup list` | Wyświetla kopie zapasowe wraz z ich identyfikatorem, stosem, celem i bucketem |
| `omnitron backup restore <id>` | Przywraca kopię do zapisanego źródła |
| `omnitron backup schedule <target> <cron>` | Planuje kopię jednej bazy danych, wszystkich baz (`all`) albo przebiegu `full` |
| `omnitron backup schedules` | Pokazuje skonfigurowane harmonogramy, ich ostatni wynik oraz następne uruchomienie |
| `omnitron backup unschedule <target>` | Usuwa harmonogram |

Aby pominąć jedną lokalną bazę danych w cyklicznym przebiegu `all` lub `full`, skonfiguruj
[wykluczenie bazy danych z harmonogramu](./configuration.md#scheduled-database-exclusions)
w demonie będącym właścicielem jej harmonogramu. Polecenie `omnitron backup schedules` wskazuje
bazy danych dostępne wyłącznie do ręcznego tworzenia kopii zapasowych. Jego wyjście JSON zawiera wczytane
`scheduledDatabaseExclusions` oraz pole `excludedDatabases` każdego przebiegu. Ręczne wykonanie
`omnitron backup create catalog/dev/cache` nadal tworzy kopię wybranej bazy danych.

Przy tworzeniu kopii zapasowych zasobów podawaj jawnie projekt i stos. Infrastruktura zachowana
na czas zatrzymania procesów zapisujących aplikacji pozostaje adresowalna. Demon weryfikuje
własność kontenera i używa jego niezmiennego identyfikatora. Indeks archiwów zapisuje
projekt, stos oraz bucket; operacja przywracania odrzuca niedostępne źródło zamiast
wybierać inny stos. Starsze archiwa bez metadanych źródła wymagają dokładnie
jednego kwalifikującego się celu lokalnego. Starsze archiwa obiektów odnoszą się do bucketu `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Tworzenie i przywracanie kopii wymagają uprawnień administratora. Klienci CLI oraz Console współdzielą
kontrakt Netron `OmnitronBackups`; metoda `createArtifactBackup` przyjmuje
`{ project, stack, kind: 'storage-objects', bucket }` albo
`{ project, stack, kind: 'tor-keys' }`.

Przebieg `full` raportuje każdy cel niezależnie, w tym niezadeklarowane wykazy bucketów
oraz niepowodzenia. Obejmuje udostępnione zasoby w demonie odbierającym żądanie;
nie łączy się automatycznie z demonami zdalnymi. Wykaz bucketów MinIO pochodzi
z zadeklarowanego pola `buckets` stosu. Jawne utrwalenie artefaktu może wskazać inny
bucket w tej samej udostępnionej usłudze.

Zawartość obiektów jest przesyłana strumieniowo przez współdzielony potok kopii zapasowych z ograniczoną współbieżnością.
Każda operacja posiada własny, prywatny katalog poświadczeń; poświadczenia nie pojawiają się w
argumentach poleceń na hoście. Migawka jest publikowana dopiero po zakończeniu transferu oraz walidacji
archiwum. Zmiany wykazu obiektów w trakcie kopiowania, nieobsługiwane nazwy obiektów oraz nazwy
kolidujące w przenośnym systemie plików powodują jawne niepowodzenie.

Archiwa obiektów zachowują bieżące bajty, a nie historię wersji S3, polityki,
metadane obiektów czy tagi. Pełny przebieg nie jest atomową migawką obejmującą wszystkie usługi.
Gdy wymagana jest spójność aplikacji, wycisz procesy zapisujące. Przywracanie nadpisuje
zarchiwizowane klucze, pozostawia pozostałe klucze nienaruszone i wymaga istniejącego bucketu. Jeśli przywracanie
zostanie przerwane, uzgodnij stan celu przed wznowieniem procesów zapisujących.

Zrzuty baz danych korzystają z prywatnego pliku przejściowego oraz jednego wspólnego terminu dla lokalnego procesu,
kompresji, zapisu plików i publikacji. Domyślny budżet czasowy transferu bazy danych wynosi
30 minut na zrzut lub przywrócenie. Skonfiguruj go w każdym demonie zgodnie z opisem w sekcji
[polityka kopii zapasowych baz danych](./configuration.md#database-backup-policy). Plik docelowy
jest tworzony na wyłączność; istniejący plik nigdy nie jest nadpisywany. Zawartość pliku oraz
katalog nadrzędny są synchronizowane przed potwierdzeniem udanej publikacji. Jeśli publikacji
lub indeksowania nie można potwierdzić, kompletny plik docelowy zostaje zachowany, a błąd
wskazuje nazwę pliku i charakter niepewności. Sprawdź tę ścieżkę oraz indeks kopii zapasowych przed
powtórzeniem operacji.

Historyczne rekordy `.meta.json` są usuwane dopiero wtedy, gdy indeks SQLite trwale
potwierdzi tę samą tożsamość i metadane. Błąd bazy danych, konfliktujący rekord lub
nieudane usunięcie pliku powodują zachowanie źródła do późniejszej ponownej próby. Chroni to indeks;
nie weryfikuje jednak, czy archiwum pozwoli przywrócić dane aplikacji.

Nieudane żądania, częściowe utrwalenie danych oraz pusty przebieg zwracają niezerowy kod
wyjścia CLI. Przywracanie i modyfikacje harmonogramu wymagają pozytywnego potwierdzenia.
Polecenia odczytu odróżniają brak danych diagnostycznych od pustego indeksu i nadal
pokazują nieobjęte stosy, gdy nie istnieją żadne kopie zapasowe ani harmonogramy. Wcześniejsze niepowodzenie
zaplanowanego przebiegu pozostaje ostrzeżeniem w skądinąd pomyślnym zapytaniu o status.

Polecenie `omnitron backup schedules` raportuje efektywny budżet czasowy transferu bazy danych obok
harmonogramów i ich ostatnich wyników; opcja `--json` zwraca te same dane diagnostyczne.
Przekroczony budżet oznacza nieudaną operację, a nigdy udaną częściową kopię zapasową.
Przywracanie PostgreSQL ignoruje prywatne pliki startowe `psql` i zatrzymuje się na pierwszym błędzie
SQL. Ani błąd SQL, ani przekroczenie limitu czasu nie wycofuje instrukcji już zastosowanych w
celu: przywracanie nie jest pojedynczą transakcją. Utrzymuj procesy zapisujące zatrzymane i
sprawdź stan celu przed podjęciem decyzji o ponownym przywróceniu lub odzyskaniu danych
inną metodą.

Zakończenie działania lokalnego klienta Docker nie dowodzi, że jego polecenie wewnątrz kontenera
zostało zatrzymane. Potok zgłasza niezakończone porządkowanie zasobów zamiast deklarować zakończenie.
Budżet bazy danych dotyczy każdego zrzutu lub przywracania PostgreSQL w tym demonie;
transfery S3 oraz archiwa Tor mają oddzielne limity. Indywidualne nadpisania dla baz danych oraz
zweryfikowane zakończenie poleceń exec wewnątrz kontenera nie są zaimplementowane.

### Inspekcja i uzgadnianie pojedynczej operacji {#backup-operation-recovery}

**Dostępne od wersji Omnitron 0.4.13.** Te polecenia udostępniają istniejący
kontrakt operacji `OmnitronBackups`. Korzystają z tych samych potwierdzeń co kontroler;
nie ma osobnego wykazu zadań CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

Polecenie `omnitron backup operations` wyświetla niezakończone próby tworzenia i przywracania kopii zapasowych. Z podanym pełnym UUID
odczytuje tę próbę wraz z jej historią końcową. Inspekcja działa wyłącznie w trybie odczytu.
Anulowanie oraz uzgodnienie wymagają uprawnień administratora i dokładnie tej rewizji,
która została sprawdzona. Nieaktualna rewizja kończy się błędem bez pobierania nowszej i
bez powtarzania operacji.

Operacja `reconcile` obserwuje to samo wykonanie; nigdy nie powtarza zrzutu ani przywracania.
Operacja `cancel` prosi właściciela o zatrzymanie tej próby i oczekuje na jego ograniczone czasowo potwierdzenie.
Pomyślne uzgodnienie może zwrócić kopię zapasową o statusie **nieudanym**: oznacza to potwierdzenie zatrzymania
jej wykonania, a nie utworzenie archiwum. Niezakończony lub nieznany
wynik zwraca niezerowy kod wyjścia oraz `BACKUP_OUTCOME_UNCONFIRMED` wraz z pełnym
potwierdzeniem w błędzie JSON. Nieprzejrzana próba utrzymuje rezerwację swojego zasobu. Żadne z tych poleceń nie zatwierdza
niekompletnego archiwum ani nie zmyśla identyfikatora kontenera, gdy jego utworzenie nie zostało potwierdzone.

W backendzie zbudowanym z commitu `982499fb` przekroczenie terminu transferu bazy danych ma
kod `BACKUP_DEADLINE_EXCEEDED`. Przed podjęciem działania sprawdź pole `state`. Potwierdzenie w stanie `failed`
oznacza, że wykonanie się zakończyło. Potwierdzenie w stanie `unknown` oznacza, że termin
upłynął, a wykonanie nadal wymaga uzgodnienia. Identyfikator UUID operacji łączy
potwierdzenie z diagnostyką demona zawierającą fazę transferu oraz rozmiar archiwum w
bajtach. We wcześniejszych kompilacjach sprawdź pasujący zaplanowany przebieg lub błąd demona,
gdy potwierdzenie zwraca jedynie `BACKUP_FAILED`.

### Przegląd kopii zapasowej o nieznanym wyniku {#backup-unknown-review}

**Dostępne od wersji Omnitron 0.4.13.** Gdy uzgodnienie po stronie wykonawcy nie może ustalić
wyniku kopii zapasowej bazy danych, administrator może użyć polecenia `omnitron backup acknowledge`,
aby zezwolić na utworzenie nowej kopii bez twierdzenia, że poprzednia zakończyła się powodzeniem, niepowodzeniem lub została zatrzymana:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Polecenie zapisuje uwierzytelniony podmiot, powód, znacznik czasu oraz sprawdzoną
rewizję w pierwotnym potwierdzeniu. Jego stan pozostaje równy `unknown`; brak jest
dowodu ukończenia lub certyfikowanego archiwum. Istniejące archiwa oraz nierozwiązane pliki
przejściowe pozostają nienaruszone. Stary identyfikator operacji nie może zostać uruchomiony ponownie. **Nowy** identyfikator kopii zapasowej może
zarezerwować bazę danych, podczas gdy przywracanie i inne działania na tym zasobie pozostają zablokowane
do momentu, aż natywne uzgodnienie potwierdzi, że stare wykonanie zostało zatrzymane lub nie istnieje.
Kontroler odmawia przeglądu, dopóki nadal posiada własność próby lub przygotowuje
przekazanie środowiska uruchomieniowego. Polecenie `backup operations` nadal pokazuje sprawdzone próby o nieznanym stanie.

Zerowy kod wyjścia potwierdza jedynie, że przegląd został zatwierdzony. Po przerwanej
odpowiedzi sprawdź pierwotne potwierdzenie zamiast powtarzać decyzję z
nowszą rewizją. Anulowanie oraz uzgodnienie zachowują własne kontrole wyniku.

W przypadku kontrolera starszego niż to RPC opcja `--offline` korzysta z tego samego dziennika operacji.
Wymaga zatrzymania wszystkich zarządzanych usług w ramach normalnego cyklu życia, czystego
zamknięcia zapisanego właściciela wraz z natywnym dowodem zakończenia procesu oraz wybranego środowiska uruchomieniowego
obsługującego przegląd kopii zapasowych. Polecenie **nie** zatrzymuje usług samodzielnie. Przed użyciem tej ścieżki przygotuj
okno serwisowe oraz plan wycofania; standardowe polecenie online
nie wymaga zatrzymywania usług w kontrolerze, który je obsługuje.

Po zapisaniu przeglądu wybór środowiska uruchomieniowego, wymiana backendu oraz odzyskiwanie
odrzucają kontroler, który nie potrafi zachować jego historii i ograniczenia przywracania.
Wycofanie musi zachować zgodny backend, nawet jeśli wydania aplikacji lub
właściciel wykonania powrócą do swoich poprzednich wersji. Jest to decyzja dopuszczenia,
a nie naprawa brakującego potwierdzenia wykonania.

Harmonogramy są trwałe między restartami demona; nie uruchamiają się, gdy demon jest wyłączony.
Aktywne tworzenie kopii, przywracanie oraz zaplanowana retencja blokują przekazanie backendu. Faza przygotowania
wstrzymuje przyjmowanie harmonogramów, a przerwane przekazanie ponownie aktywuje zapisane harmonogramy.

Omnitron 0.4.9 zabezpiecza również jawne operacje `OmnitronBackups.deleteBackup`.
Usuwanie archiwum odbywa się asynchronicznie, dzięki czemu kasowanie dużych plików nie blokuje
RPC ani sygnałów heartbeat. Przywracanie oraz usuwanie jednego archiwum są szeregowane; niezależne
archiwa pozostają niezależne. Usunięcie jest potwierdzane dopiero po usunięciu plików oraz
wpisu w indeksie. W razie błędu sprawdź zgłoszony identyfikator przed ponowieniem próby:
pliki mogą już nie istnieć, podczas gdy indeks nadal zachowuje stan niedokończonego porządkowania.
Wyświetlenie listy nigdy nie kończy takiego usuwania w sposób niejawny.

## Kubernetes {#kubernetes}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron k8s pods [namespace]` | Wyświetla listę podów Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Skaluje wdrożenie |

## Węzły (maszyny infrastrukturalne) {#nodes-infrastructure-machines}

Dodawaj maszyny fizyczne i wirtualne do operacji na flocie oraz zdalnych wdrożeń.
W odróżnieniu od `remote daemons` węzły to cele SSH, na których demon może
działać, ale nie musi.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Dodane węzły i ostatnio zaobserwowana łączność. `--json` zwraca pełne identyfikatory w `data.nodes`. |
| `omnitron node add ...` | Dodaj węzeł (zobacz flagi poniżej) |
| `omnitron node update <id> ...` | Zaktualizuj węzeł |
| `omnitron node remove <id>` (alias `rm`) | Usuń węzeł |
| `omnitron node check [id]` | Sprawdzenie łączności (wszystkie węzły, jeśli pominięto) |
| `omnitron node ssh-keys` | Wyświetl dostępne klucze SSH z `~/.ssh/` |
| `omnitron node reconcile <node>` | Sprawdź historyczne niezweryfikowane metryki; tylko dla administratora |
| `omnitron node alert-drill <node> [--reconnect]` | Zakolejkuj i zweryfikuj [oznaczony incydent testowy](./observability.md#alert-drill) z jednego przyłączonego workera. Wymaga uprawnień administratora. |

Do automatyzacji floty użyj `omnitron --json node list`. Każdy węzeł zawiera pełny identyfikator, punkty końcowe, środowisko uruchomieniowe, tagi oraz najnowszy status. Status o wartości null oznacza, że kontroler nie ma jeszcze żadnej obserwacji. To samo polecenie działa ze starszymi kontrolerami.

W przypadku uwierzytelniania kluczem SSH katalog węzłów przechowuje odwołanie do pliku lub zaszyfrowany klucz prywatny. Podczas odczytu lub edycji węzła dla klucza osadzonego (inline) wyświetlana jest opcja **Zachowaj zapisany klucz**. Zmiana hosta, portu lub konta SSH węzła wymaga jawnego wyboru poświadczeń. Istniejące klucze osadzone są przenoszone do sejfu podczas uruchamiania. Jeśli sejf jest niedostępny, pierwotne poświadczenie jest zachowywane na potrzeby odzyskiwania, a kontroler zgłasza oczekującą migrację.

Polecenie `node reconcile` działa w trybie tylko do odczytu, chyba że podano
`--restore`. Porównuje zachowane próbki źródłowe z bazą PostgreSQL na podstawie
oryginalnego znacznika czasu, wartości i znormalizowanych etykiet. Pasujące
próbki są wykorzystywane ponownie; brakujące próbki są przywracane w ramach
trwałej transakcji warstwy składowania Titan. Źródło akceptuje dowód dopiero po
zatwierdzeniu tej transakcji.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

Flaga `--pages` przyjmuje domyślnie `1` i akceptuje wartości z zakresu `1..2000`;
strona zawiera co najwyżej 256 wpisów i 2 MiB. Dane wyjściowe JSON zawierają
liczniki, nierozwiązane wiersze źródłowe oraz obiekt `continuation`. Aby wznowić,
przekaż jego pola `after`, `through` i `epoch` za pomocą `--after`, `--through`
oraz `--epoch`. Po nieudanym potwierdzeniu ponów próbę z tym samym kursorem.
Powtórzenie zakończonej naprawy nie tworzy nowych próbek.

Źródło musi obsługiwać protokół uzgadniania. Starszy węzeł bez
niezweryfikowanych wpisów odpowiada jako operacja bez skutku (no-op). Dla
starszego węzła z lukami przygotuj zgodną aktualizację lub poddany przeglądowi
worker konserwacyjny; polecenie nie wykonuje po cichu kodu przez SSH. Zobacz
[uzgadnianie historyczne](./cluster.md#reconcile-historical-metric-receipts).

### Flagi `omnitron node add` {#omnitron-node-add-flags}

| Flaga | Wymagana | Wartość domyślna |
| ---- | -------- | ------- |
| `--name <name>` | tak | — |
| `--host <host>` | tak | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (lub `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Ukryte zapytanie w terminalu lub odczyt z potoku |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Z flagą `--ssh-secret-stdin` interaktywny terminal wyświetla maskowane zapytanie:
**Enter** wysyła hasło lub hasło do klucza (passphrase), a **Ctrl+C** anuluje
operację bez zmiany węzła. Potok jest odczytywany aż do EOF; pojedynczy końcowy
znak LF/CRLF jest usuwany, natomiast spacje pozostają zachowane. Wejście jest
ograniczone do 64 KiB. Sekrety nigdy nie są przekazywane jako argumenty wiersza
poleceń.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

W poleceniu `node update` sekret dotyczy zapisanej metody uwierzytelniania węzła,
chyba że flaga `--ssh-auth` jawnie ją zmienia. Dzięki temu istniejący węzeł
uwierzytelniany kluczem otrzymuje hasło do klucza bez konieczności powtarzania
`--ssh-auth key`.

## Webapp (interfejs konsoli) {#webapp-console-ui}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron webapp build` | Zbuduj pakiet React + Vite |
| `omnitron webapp start [-f]` | Uruchom Console i włącz autostart; `-f, --force` jawnie zastępuje kontener należący do tej instancji |
| `omnitron webapp stop` | Zatrzymaj Console tej instancji i wyłącz autostart |
| `omnitron webapp status` | Odczytaj stan kontenera i opublikowany adres |
| `omnitron webapp open` | Otwórz Console, uruchamiając ją tymczasowo w razie potrzeby bez zmiany autostartu |

Omnitron 0.4.13 zapewnia jeden cykl życia Console dla CLI i demona.
Uruchamianie korzysta z lokalnego gniazda administratora działającego demona oraz
jego skonfigurowanych portów i polityki publikowania. Sprawdzanie statusu i
zatrzymywanie sprawdzają Docker niezależnie, więc awaria backendu nie
uniemożliwia zatrzymania powiązanej Console. Aktywna, poddana przeglądowi
aktualizacja środowiska uruchomieniowego blokuje zmiany w Console do czasu, aż
jej potwierdzenie osiągnie stan końcowy. Te lokalne operacje cyklu życia
wykorzystują natywne blokady macOS/Linux.

Wszystkie pięć poleceń obsługuje globalną flagę `--json`. Dane wyjściowe
budowania zawierają `distPath` i `durationMs`; wyjście podprocesu narzędzia
budującego jest przechwytywane. Polecenie start raportuje zaobserwowane `running`,
`healthy`, `port`, `url` i `autoStart`; polecenie stop raportuje `stopped` i
`autoStart`. Wartość null w polu `autoStart` oznacza, że nie istniała zapisana
konfiguracja demona do zaktualizowania. Polecenie open czeka na program
uruchamiający przeglądarkę systemową i raportuje `browserOpened` oraz informację,
czy wcześniej uruchomiono Console.

Błędy cyklu życia rozróżniają `outcome: "not-started"` (na przykład brak
demona), `"unknown"` (operacja na kontenerze nie powiodła się i mogła
wprowadzić częściowe zmiany) oraz `"applied"` (działanie na Console zostało
zakończone, ale kolejny krok, na przykład otwarcie przeglądarki systemowej, nie
powiódł się). Wynik „applied” nie oznacza wycofania zmian. Przed ponowieniem
sprawdź `omnitron --json webapp status`.


## Baza wiedzy (MCP) {#knowledge-base-mcp}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron kb mcp` | Uruchom serwer stdio MCP dla asystentów AI |
| `omnitron kb index [--full] [--watch]` | Przeindeksuj bazę wiedzy |
| `omnitron kb status` | Stan i statystyki indeksu bazy wiedzy |
| `omnitron kb query <question>` | Przetestuj zapytanie do bazy wiedzy |

## Kody wyjścia {#exit-codes}

| Kod | Znaczenie |
| ---- | ------- |
| `0`  | Sukces |
| `1`  | Ogólny błąd (błąd RPC, błąd konfiguracji itp.) |
| `2`  | Demon nieosiągalny |
| `3`  | Błąd autoryzacji |

W połączeniu z wyjściem `--json` wystarcza to do sterowania dowolnym potokiem CI
lub agenta.

## Wskazówki {#tips}

- **`omnitron --json status | jq ...`** — przekieruj potokiem do jq przy
  dowolnym sprawdzaniu w skryptach.
- **`omnitron logs my-app -f --grep error`** — zawęź śledzenie logów do
  często występującego wzorca.
- **`omnitron exec my-app users findById '"u_42"'`** — zwróć uwagę na ciąg
  JSON w cudzysłowie jako argument.
- **`omnitron status` przed `up`** — sprawdzenie, co już działa, zapobiega
  przypadkowemu podwójnemu uruchomieniu.
- **`omnitron --json`** w przepływach pracy agentów — nigdy nie parsuj
  formatowanego wyjścia; nie jest ono stabilne.

## Wydania {#releases}

Polecenie `omnitron release` buduje i weryfikuje artefakty na podstawie commitów
projektu i środowiska uruchomieniowego. Zobacz [Wydania i weryfikacja](./releases.md),
aby poznać polecenia budowania, atestacji, transferu w magazynie artefaktów oraz
retencji.

Użyj `omnitron release status <project>`, aby zobaczyć bieżące stany stosów,
osiągalność węzłów i liczbę aplikacji obok ich ostatnio odnotowanych wdrożeń.
Flaga `--json` zawiera te same dane dowodowe. Kod wyjścia `2` sygnalizuje
niepełną odpowiedź, w tym niezgłoszoną tożsamość bieżącego wydania; nie należy
go traktować jako informacji „nic nie wdrożono”. Polecenia `release list` oraz
`show` opisują artefakty kontrolera i historię audytu, a nie potwierdzenie, że
te artefakty aktualnie działają.

Opcja `omnitron release status <project> --inspect-installed` dodaje jawną
inspekcję tylko do odczytu zachowanych archiwów każdego stosu, bootstrapu i
zgłaszanej kompilacji frameworka. Nie restartuje aplikacji ani nie zmienia ich
dowodów uruchomienia. Suma SHA-256 archiwum i liczba bajtów identyfikują każde
pasujące wydanie w katalogu; modyfikacje, niejednoznaczne dopasowania i
niedostępne backendy węzłów pozostają widoczne. Wyjście JSON przechowuje te
wyniki w polu `installed`, oddzielnie od zweryfikowanych potwierdzeń
uruchomienia i historii audytu. Zgodny bootstrap jest sprawdzeniem częściowym,
a nie dowodem na cały zainstalowany lub załadowany kod. Operacja jest dostępna
dla użytkowników z rolą obserwatora (viewer) i ograniczona limitami węzłów,
archiwów oraz czasu.

## Dodatkowe polecenia operacyjne {#additional-operational-commands}

| Polecenie | Zachowanie i ważne opcje |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uruchamia narzędzie kont projektu na zdalnym stosie. `--username` tworzy konto i zapisuje wygenerowane hasło w sejfie; `--show` i `--census` służą do jego inspekcji. `--remove` wymaga identyfikatora konta. Projekt dostarcza własny model ról oraz implementację narzędzia. |
| `omnitron stack maintenance <project> <stack> [action]` | Domyślnie odczytuje blokadę konserwacyjną bramy. `on --minutes 15` ustawia blokadę czasową; `off` ją zwalnia. |
| `omnitron remote restart <alias> <app>` | Restartuje wskazaną aplikację na dodanym zdalnym demonie. |
| `omnitron fleet rollout import <runtimes...>` | Przyjmuje zapieczętowane kompilacje Linux na koncie kontrolera. Identyczne importy ponownie wykorzystują niezmienny wpis katalogu. |
| `omnitron fleet rollout builds` | Wyświetla listę commitów, architektur, wersji Node i skrótów w katalogu. Obsługuje `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Zapisuje partię i uruchamia kwalifikację. `--stage` rozprowadza pasujące kompilacje z katalogu. `--apply` przekazuje plan do realizacji po zakwalifikowaniu każdego węzła. `--wait` śledzi kwalifikację lub aktywację. Użyj `--request-id <uuid>`, aby wysłać żądanie idempotentnie. |
| `omnitron fleet rollout apply <id>` | Uruchamia poddaną przeglądowi, zarządzaną aktualizację backendu w zaplanowanej kolejności. |
| `omnitron fleet rollout status [id]` | Odczytuje zapisany plan i wynik każdego serwera. Użyj `--wait`, aby śledzić postęp. |
| `omnitron fleet rollout reconcile <id>` | Weryfikuje niepewny wynik na podstawie aktualnych dowodów z węzła. |
| `omnitron fleet upgrade [nodes...]` | Buduje i instaluje Omnitron na dodanych węzłach. Zacznij od `--dry-run`; `--keep` steruje liczbą zachowywanych wersji. Nieczyste drzewo robocze wymaga `--allow-dirty`. |
| `omnitron secret generate <key>` | Generuje sekret w sejfie bez wypisywania jego wartości. `--bytes` akceptuje 16–1024, domyślnie 32; `--encoding` akceptuje base64, base64url lub hex. |
| `omnitron secret copy <from> <to>` | Kopiuje wartość między kluczami w sejfie bez jej wypisywania. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generuje powiązaną parę hasła RPC i wartości uwierzytelniającej bitcoind. Wymaga `--user-key` i `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Sprawdza usługi zdalnego hosta bez wprowadzania zmian. Opcjonalne, powtarzalne selektory: `--unit`, `--path`, `--snap`, `--config`. Klucze konfiguracyjne z poświadczeniami są odrzucane. |
| `omnitron audit` | Wyświetla zmiany płaszczyzny sterowania od najnowszych. Filtruj za pomocą `--action`, `--resource`, `--actor` i `--before`. Przejdź do kolejnej strony za pomocą `--before-id <entry-id>`; nie łącz obu opcji kursora. `--limit` akceptuje 1–500, domyślnie 50. |

Tryby czyszczenia kont należą do narzędzia projektu: `--leftovers` wykonuje
inwentaryzację, `--leftovers rehearse` prezentuje podgląd usuwania w
transakcjach wycofywanych (rollback), a `--leftovers apply` zleca trwałe
usunięcie. Przed zastosowaniem czyszczenia sprawdź wynik inwentaryzacji oraz
politykę projektu.

Potwierdzenia planów floty udostępniają pole `backupOperations` dla każdego
celu. CLI i Console wyświetlają ich identyfikatory, rewizje i zasoby przed
zastosowaniem planu. Zakończone archiwa pozostają dostępne. Ukończona próba nie
wymaga anulowania; zmienione lub nowe aktywne próby wymagają ponownego
przeglądu. Automatyczne wycofanie nie ma uprawnień do anulowania kopii
zapasowych rozpoczętych po zaplanowaniu.

## Odzyskiwanie floty i ingress hosta {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` prosi wskazany węzeł o odzyskanie
aktywacji pakietu na podstawie jego potwierdzenia. Użyj potwierdzenia
wygenerowanego przez odpowiednią operację; odzyskiwanie nie jest nowym wydaniem
ani poleceniem do wdrażania dowolnych plików.

`omnitron infra ingress` zarządza ingressem należącym do hosta niezależnie od
stosów aplikacji. `status` odczytuje skonfigurowaną i zaobserwowaną generację;
`recover` odzyskuje przerwaną publikację. Operacje oparte na manifeście
wykorzystują oczekiwaną generację do sprawdzeń compare-and-swap, dzięki czemu
nieaktualny plan nie może nadpisać nowszego stanu właściciela. Sprawdź
`omnitron infra ingress --help`, aby poznać dostępne operacje, i przekaż
manifest JSON należący do docelowego hosta oraz właściciela.

W przypadku kontrolowanego okna serwisowego zachowaj domeny właściciela, TLS
oraz zastrzeżone porty i użyj `[{ "path": "/", "deny": 503 }]` dla lokalizacji
każdej trasy. Zwaliduj i zastosuj konfigurację przed zmianą jego usług lub
statycznych punktów montowania. HTTPS zwraca `503`, `Retry-After: 60` oraz
`Cache-Control: no-store`; pozostali właściciele zachowują swoje trasy.
Zachowaj poprzednią generację i rewizję właściciela w trybie serwisowym na
potrzeby `infra ingress restore`. Otwórz ruch dopiero po pomyślnym przejściu
prywatnych kontroli gotowości. Przywrócenie ingressu zmienia routing, a nie
procesy aplikacji ani dane. Tryb serwisowy utrzymuje się między restartami
demona aż do jawnej publikacji lub przywrócenia.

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

Zobacz [Dostęp do Console](./access.md), aby dowiedzieć się więcej o wprowadzaniu hasła, stronicowaniu kont i atomowych zmianach ról. Zobacz [Obszar roboczy SSH](./terminal.md), aby poznać niezależnie weryfikowane przypięcia hostów, własność sesji i rozłączanie za pomocą `Ctrl+]`.

| Polecenie | Wynik |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Podpisz przejrzane zgłoszenie na hoście uruchomieniowym offline. Podaj `--key-file` i `--output`, aby zapisać publiczne podpisane zgłoszenie. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Efektywne uprawnienia RPC z działającego demona |
| `omnitron access users` | Bezpieczny katalog kont z kursorem kontynuacji |
| `omnitron access create` | Utwórz konto z hasłem odczytanym z ukrytego monitu lub ze stdin |
| `omnitron access role` | Zmiana roli metodą compare-and-swap i unieważnienie sesji |
| `omnitron access revoke` | Unieważnij sesje konta |
| `omnitron node ssh-key` | Sprawdź odcisk palca hosta lub jawnie mu zaufaj |
| `omnitron node ssh` | Interaktywna powłoka przez Xec |
| `omnitron terminal list` | Wyświetl listę sesji należących do bieżącego wywołującego |
| `omnitron terminal close` | Zamknij posiadany terminal |

## Obszar roboczy plików {#file-workspace}

`omnitron files` współdzieli audytowaną usługę plików Console. Dostępne polecenia to `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` oraz `upload-abort`. Wszystkie obsługują `--json`; sprawdzane mutacje wykorzystują zaobserwowaną wartość `--version`. Dla pojedynczego katalogu `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` jawnie wybiera plik archiwum lub przywrócony folder; `archive-formats --node <source> --to-node <destination>` bada parę węzłów. Zobacz [Obszar roboczy plików](./files.md), aby zapoznać się z flagami, przykładami, własnością, limitami i odzyskiwaniem.

Format JSON dla operacji zatrzymania i statusu stosu zawiera trwałe pole
`stopOperation` z potwierdzeniem dla każdego węzła. Utracona odpowiedź pozostaje
niepotwierdzona, a CLI kończy działanie błędem, dopóki każdy wymagany węzeł nie
potwierdzi zatrzymania. Zobacz [potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops),
aby poznać zasady ponawiania prób, istniejące powiązania alokacji i wymagania
wstępne aktualizacji.

## Zobacz też {#see-also}

- [Architektura](./architecture.md) — za co odpowiada każdy komponent
- [Demon](./daemon.md) — co faktycznie robią `up` / `down`
- [Dokumentacja usług](./services-reference.md) — interfejs RPC, do którego
  odwołuje się każde polecenie CLI
- [Console](./console.md) — odpowiednik GUI
