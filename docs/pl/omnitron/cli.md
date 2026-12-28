---
sidebar_position: 3
id: "pl/omnitron/cli"
slug: "/pl/docs/omnitron/cli"
title: "Dokumentacja CLI"
description: "Wyszukuj polecenia według zadania, sprawdzaj, na co zezwala przegląd, i znajduj odpowiedni przewodnik operatora."
locale: "pl"
canonicalId: "omnitron/cli"
canonicalSha256: "01331071f3733e12"
---

# Dokumentacja CLI {#cli-reference}

`omnitron <command>` to pojedynczy plik wykonywalny. Polecenia zarządzające używają Netron RPC
przez gniazdo `~/.omnitron/daemon.sock`. Lokalne polecenia budowania, konfiguracji i migracji
wykonują się w procesie CLI; migracje aplikacji można uruchamiać bez
działającego demona.

Użyj `omnitron <group> <command> --help`, aby sprawdzić opcje w swojej instalacji. Ta strona odpowiada [rewizji źródłowej w indeksie API](../reference/api-index.mdx). Niektóre polecenia wymagają nowszego kontrolera niż ten z opublikowanego pakietu.

## Sprawdzanie działającego węzła {#check-a-running-node}

Zacznij od sprawdzeń tylko do odczytu. Zastąp `edge` nazwą z listy.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Co chcesz sprawdzić | Gdzie szukać |
| --- | --- |
| Który kod wysłał żądanie? | Wersja CLI należy do maszyny uruchamiającej polecenie, nawet w przypadku żądania zdalnego. |
| Czy cały węzeł został zaktualizowany? | Porównaj pakiet i commit Git w każdym wierszu backendu, właściciela i strażnika. Przekazanie backendu może pozostawić pozostałe role na wcześniejszej kompilacji. |
| Czy obserwacja jest świeża? | Sprawdź **Owner RPC**, wiek obserwacji oraz epokę właściciela przed interpretowaniem stanu procesów. |
| Dlaczego działająca aplikacja nie ma PID? | Grupa może obejmować kilka procesów. Rozszerz okno terminala i odczytaj wcięte wiersze procesów, aby sprawdzić ich nazwy, stany i PID. Myślnik oznacza, że dla tego wiersza nie podano PID. |
| Czy aplikacja jest gotowa do obsługi żądań? | Użyj `omnitron stack status <project> <stack>`, aby sprawdzić stan zdrowia i potwierdzenie wydania. Proces w stanie online nadal może czekać na zależność. |

Starsze węzły mogą pomijać wersję lub procesy potomne. Traktuj `not reported` jako brakujący dowód. W automatyzacji wywołaj `omnitron --json remote status edge` i sprawdź zwrócone role oraz generacje aplikacji.

## Inspekcja jednego stosu {#inspect-one-stack}

Wybierz pytanie i wpisz nazwy z wyniku `omnitron stack list`. Ten
kreator formatuje wyłącznie polecenia tylko do odczytu. Nazwy pozostają w Twojej przeglądarce.
Uruchom wygenerowane polecenie samodzielnie wobec docelowego kontrolera.

<StackInspection hydrate="visible" locale="pl" />

Na przykład zacznij od migawki, a następnie poczekaj na dwie poprawne obserwacje
tych samych procesów. Zmień `reports` i `dev` na swój projekt oraz stos.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Dlaczego czekać dwa razy?** Pomiędzy obserwacjami może uruchomić się proces zastępczy.
CLI sprawdza generację, PID i licznik restartów każdego procesu wraz
z dowodami dotyczącymi wydania, uruchomienia i infrastruktury. Zmiana tożsamości
rozpoczyna nową parę obserwacji. Przekroczenie limitu czasu pozostawia stos bez zmian.

Jeśli brakuje warunku wstępnego, [sprawdź planowane zmiany](#stack-management)
przed podjęciem decyzji o uruchomieniu. W przypadku transferu zdalnego porównaj operację
z [zapisem wdrożenia](#trace-a-deployment). Możesz również
[sprawdzić ten sam zakres w Console](./console.md#workspace-and-stack-scope).

## Opcje globalne {#global-options}

| Opcja / zmienna środowiskowa              | Efekt                                                  |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | Format JSON do odczytu maszynowego; wyłącza wskaźniki postępu i stylowanie |
| `--version`                               | Wyświetla wersję CLI                                   |
| `--help`                                  | Pomoc dla konkretnego polecenia                        |

Polecenia obsługujące `--json` zwracają jeden wynik `{ "ok": true, "data": ... }`
na stdout; błędy używają `{ "ok": false, "error": ... }` na stderr. Wyjście maszynowe
stanowi jawny kontrakt akcji. Nieobsługiwane polecenia odrzucają tę flagę **przed
załadowaniem lub wykonaniem swojej akcji**, z kodem wyjścia `2`, kodem błędu
`JSON_OUTPUT_UNSUPPORTED` i `outcome: "not-started"`; nie wykonują operacji,
by dopiero potem zgłosić błąd jej wyjścia. Dotyczy to również zmiennej
`OMNITRON_OUTPUT=json`, poleceń zagnieżdżonych oraz aliasów.

Zadeklarowane polecenie JSON, które kończy działanie bez zwrócenia wyniku, zgłasza
`JSON_OUTPUT_CONTRACT_VIOLATION` oraz `outcome: "unknown"`. Jego operacja mogła się
zakończyć: sprawdź stan przed ponowną próbą. Polecenia o skończonym czasie działania
walidują swoje wyjście oraz opróżniają stdout i stderr przed zakończeniem, dzięki czemu
duże eksporty logów pozostają kompletne po przekierowaniu potokiem do innego procesu.
Sprawdzaj zarówno wynik JSON, jak i kod wyjścia.

## Indeks poleceń {#command-index}

| Grupa | Polecenia |
| ----- | --------- |
| **Cykl życia demona** | `up`, `down`, `ping`, `kill` |
| **Instalacja i wymiana backendu** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Lokalne aktualizacje środowiska uruchomieniowego** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Nadzór systemu operacyjnego** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **Kompilacje i wydania kontrolera** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Dopuszczanie wydań** | `stack check-release <project> <stack> <id>` |
| **SDK deweloperskie** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projekt** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologia** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stos** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Cykl życia aplikacji i obserwowanie** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informacje i system** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitorowanie** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Skalowanie** | `scale` |
| **Diagnostyka** | `doctor`, `inspect`, `exec`, `env` |
| **Schemat bazy danych** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Zdalne** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [dostarczanie systemu Linux](./cluster.md#linux-system-delivery), [przygotowanie bramy](./releases.md#prepare-gateway) |
| **Klaster** | `cluster status`, `cluster step-down` |
| **Sekrety** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth` |
| **Wdrożenie** | `deploy [project]`, `deploy build` |
| **Infrastruktura i ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Potoki** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Kopie zapasowe** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Węzły** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Dostęp i pliki** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH i Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Aplikacja webowa** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Baza wiedzy** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Obszar roboczy topologii {#topology-workspace}

`omnitron topology refresh <project> [stack]` jawnie zapisuje deklaracje zależności
startowych w prywatnej bazie SQLite bez uruchamiania aplikacji. Wymaga uprawnień administratora,
wykorzystuje ograniczone, oddzielne procesy odczytujące i zwraca błędy dla poszczególnych aplikacji,
zachowując ostatnie poprawnie pobrane metadane. Odczyt grafu pozostaje dostępny dla przeglądających.
Odśwież dane po przebudowaniu aplikacji lub zależności; sprawdzaj czasy źródła/przechwycenia i
ostrzeżenia o pokryciu za pomocą `project topology` lub `topology show`.

Użyj `omnitron topology refresh <project> <stack> --release <id>`, aby odczytać
deklaracje przygotowanego kandydata dla lokalnego stosu z niezależnym właścicielem.
Administrator może je pobrać podczas działania poprzedniego wydania. Zobacz
[lokalne przygotowanie wydania](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` odczytuje skonfigurowane, docelowe i obserwowane
rozmieszczenie. `export` zapisuje przenośny format JSON; `draft <project> <stack> <file>` zapisuje
szkic chroniony rewizją; `plan` go waliduje; `apply <project> <stack> <plan-id>`
akceptuje ten cel. Akceptacja nie zmienia konfiguracji wykonywalnej ani nie uruchamia
migracji. Zobacz [przegląd topologii, uprawnienia i limity](./topology.md).

## Migracje bazy danych {#database-migrations}

`omnitron migrate [status|verify|up|down]` domyślnie używa pliku `omnitron.migrations.ts`.
Flaga `--config` wybiera konfigurację, a `--daemon` jawnie wskazuje
bazę danych demona. `up --dry-run` wyświetla podgląd, `up --to NAME` wybiera prefiks, a
`down --steps N` wycofuje sufiks. `verify` kończy się kodem wyjścia 2, gdy integralność jest
nieznana lub niezgodna. Bezpośrednie uruchomienie `up` i `down` wymaga instalacji samodzielnej (standalone). W przypadku zmiany schematu kontrolera działającego w klastrze użyj przeglądanego przepływu pracy schematu backendu. Zobacz [konfiguracja i odzyskiwanie migracji](./migrations.md).

## Zastępowanie backendu {#backend-replacement}

`backend status --json` informuje, czy działający demon obsługuje wykonywanie
rezydentne. `backend upgrade <sealed-dist> --check` weryfikuje kandydata oraz
artefakt wycofania. Bez flagi `--check` zastępuje wyłącznie backend w trybie
rezydentnym. `backend abort <checkpoint>` anuluje przygotowanie przed wycofaniem;
`backend recover <checkpoint>` odmawia wywłaszczenia niepowiązanego działającego
backendu; może uzgodnić zweryfikowanego następcę, gdy publikacja wyboru
startowego została przerwana. Przekaż `--check`
(`omnitron --json backend recover <checkpoint> --check`), aby wykonać inspekcję
tylko do odczytu przerwanej aktywacji, gdy publiczne API backendu jest
niedostępne; `--check` nigdy nie przekazuje kontroli, nie zapisuje potwierdzeń
ani nie uruchamia backendu. W przypadku zarządzanej instalacji użytkownika w
systemie macOS, której przywrócone przygotowane źródło opublikowało certyfikat
gotowości, a następnie zakończyło działanie ze wstrzymaniem `unconfirmed`,
uruchom `omnitron --json backend recover --certified-source --check`, aby
sprawdzić certyfikowany rekord, oraz
`omnitron --json backend recover --certified-source --review <sha256>`, aby
autoryzować kontynuację tego samego wydania, nie łącząc tej komendy z
argumentem punktu kontrolnego ani innymi flagami odzyskiwania. Przekazanie
`--review` wraz z pozycyjnym punktem kontrolnym jest odrzucane, dzięki czemu
inspekcja nie może przypadkowo uruchomić odzyskiwania.

`omnitron backend install <sealed-runtime>` kopiuje zweryfikowane wydanie do trwałego magazynu bez jego aktywacji. `omnitron backend installation --json` zwraca informacje o wyborze startowym i niedokończonej aktywacji. `omnitron backend select <sha256>` wybiera zainstalowane wydanie wyłącznie wtedy, gdy backend oraz właściciel wykonania są zatrzymani. Działające instalacje używają polecenia `backend upgrade`, które zatwierdza wybór po osiągnięciu gotowości i zachowuje możliwość wycofania. Stabilny launcher znajduje się w `$OMNITRON_HOME/runtime/bin/omnitron`.

Launcher korzysta z wybranego CLI, zachowując osobny bootstrap zarządzający na potrzeby odzyskiwania. Jeśli poprzednia aktualizacja pozostawiła launcher na starszym wydaniu, uruchom `omnitron backend launcher --json` za pomocą bieżącego CLI. Polecenie to weryfikuje wybrane zainstalowane środowisko uruchomieniowe i atomowo odświeża launcher pod blokadą instalacji. Nie wybiera innego backendu, nie restartuje usług ani aplikacji i odmawia działania przy niedokończonej aktywacji. Rutynowe wywołania pomocy i wersji odczytują prywatny wybór bez powtarzania pełnego dopuszczenia artefaktu backendu; uruchomienia backendu i przejścia nadal weryfikują kompletne zapieczętowane środowisko uruchomieniowe.

Przed zaplanowaniem restartu właściciela zainstaluj kandydata, a następnie uruchom jego CLI względem danej instancji.

```sh
omnitron --json backend select <installed-sha256> --check
```

Wynik wskazuje bieżące i proponowane wydanie oraz zakres migracji. Sprawdzenie to można uruchomić, gdy aplikacje działają w trybie online. Wybór powtarza te sprawdzenia pod blokadą instalacji po zatrzymaniu backendu i właściciela. Niezależnie nadzorowany worker z wyłączoną koordynacją klastra porównuje swój kompletny rejestr migracji SQLite w obu wydaniach. Kontrolery, workery dołączone do klastra oraz instalacje bez potwierdzonej roli zarządzanej porównują oba rejestry. Zmienione migracje workera wymagają oddzielnego przejścia danych. Pomyślne sprawdzenie wyboru na zimno nie potwierdza kompatybilności z działającym właścicielem. Do podjęcia tej decyzji użyj `backend upgrade --check`.

Przegląd przełączenia backendu na ciepło wymaga `backendHandoffReviewProtocol: 1`
na kontrolerze i guardianie. `backend upgrade <sealed-dist> --check --json`
zwraca informacje o objętym przeglądem kontrolerze, skrócie konfiguracji oraz
dokładnych próbach kopii zapasowej. Zastosowanie zmiany może anulować wyłącznie
te należące do niego próby za pośrednictwem ich rewizji w dzienniku. Kandydat
nadal weryfikuje zamrożony punkt kontrolny przed wycofaniem; przegląd nie
publikuje certyfikatu odzyskiwania. Nieznane wyniki oraz nowe próby kopii
zapasowej blokują przejście. Samodzielna aktualizacja przeprowadza świeżą
kontrolę dopuszczenia w ramach tego samego polecenia; osobne wywołanie
`--check` stanowi inspekcję, a nie trwałe zatwierdzenie. Plany fleet i
local-sync zachowują swoje zatwierdzone w przeglądzie uprawnienia pomiędzy
wywołaniami.

Dla obsługiwanych niezależnych usług polecenie `omnitron backend guardian prepare <sealed-runtime>` zapisuje prywatny plan przejścia. `omnitron backend guardian apply <plan>` stosuje go lub wznawia, zachowując właściciela wykonania oraz procesy aplikacji. Dotychczasowe wydanie backendu zostaje przywrócone pod zaktualizowanym guardianem.

`omnitron backend schema prepare <sealed-runtime>` odczytuje główną bazę danych i zapisuje plan dla jawnie zweryfikowanych, kompatybilnych rozszerzeń. `omnitron backend schema apply <plan>` stosuje go lub wznawia pod współdzieloną blokadą migracji. Po wycofaniu polecenie `prepare <sealed-runtime> --from-plan <applied-plan>` wiąże to samo już zastosowane rozszerzenie z poprawionym kandydatem, sprawdzając oryginalne środowiska uruchomieniowe oraz dokładną historię bazy danych. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` wymaga dokładnie tego zastosowanego planu do aktualizacji lub wycofania pomiędzy jego dwoma zapieczętowanymi wydaniami. Starsze mostki kompatybilności, zmienione definicje, obce bazy danych oraz lokalne przejścia schematu węzła są odrzucane.

**Od wersji Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` dopuszcza wybór na zimno po już zastosowanym rozszerzeniu głównej bazy danych. Sprawdza prywatne opublikowane potwierdzenie, oryginalne zapieczętowane wydania, rzeczywistą bazę danych oraz kompletną historię migracji. Późniejszy kandydat musi mieć dokładnie takie samo drzewo migracji głównej bazy danych i węzła jak docelowe wydanie planu. Polecenie wyłącznie sprawdza bazę danych; nie stosuje migracji ani nie zatwierdza nowego rozszerzenia. Faktyczny wybór nadal wymaga zatrzymanego backendu i właściciela. `--check` wykonuje również zwykły przegląd infrastruktury i może odmówić działania, dopóki inna operacja pozostaje nierozwiązana.

Do wykonania `backend upgrade --check` użyj CLI kandydata. Sprawdza ono zadeklarowane przez właściciela kontrakty cyklu życia przed opróżnieniem (drain) lub delegowaniem; niekompatybilny właściciel wymaga zaplanowanego przejścia właściciela. `backend status --json` zawiera pole `execution.ownerCapabilities`, gdy backend je zwraca.

### Odzyskiwanie po awarii właściciela wykonania {#recover-after-an-execution-owner-crash}

Nieczyste zakończenie pracy właściciela może pozostawić działające procesy
aplikacji. Nowy właściciel nie może przejąć ich natywnych uchwytów procesów, a
zwykłe uruchomienie odrzuca potwierdzenie nieczystego zamknięcia pochodzące z
tego samego uruchomienia systemu. Zachowaj dowody awarii i przygotuj specyficzne
dla węzła opróżnienie (drain) oraz wycofanie przed zatrzymaniem pozostałych
działających aplikacji.

W systemie macOS z launchd lub Linux z usługami systemowymi systemd polecenie
`omnitron backend owner-reconcile prepare <worker-pids>` pieczętuje prywatny
plan odzyskiwania. Podaj w postaci listy rozdzielonej przecinkami wszystkie
zapisane sprzed awarii identyfikatory PID aplikacji, workerów i procesów
potomnych, w tym procesów innych niż Node. Plan wiąże czasy życia procesów,
uruchomienie hosta, skonfigurowane usługi, dziennik kontrolera oraz
potwierdzenie nieczystego zamknięcia właściciela. Linux zapisuje również
skonfigurowane grupy cgroup; macOS zapisuje domenę launchd, natywną sesję
uruchomienia, zaobserwowane procesy potomne i ich zachowane grupy procesów.
Polecenie zapisuje wyłącznie prywatne rekordy planu i pieczęci; nie otwiera
bazy SQLite, nie zatrzymuje usług ani nie wysyła sygnałów do aplikacji.
Zmienione lub starsze niezapieczętowane plany wymagają przygotowania od nowa.

Po osobno zatwierdzonym opróżnieniu (drain) polecenie
`omnitron backend owner-reconcile acknowledge <absolute-plan>` wymaga, aby stare
tożsamości właściciela były zakończone, obie skonfigurowane usługi zatrzymane,
zaobserwowane grupy własności puste, wszystkie zapisane czasy życia procesów
już nie istniały, a gniazda wykonania były nieobecne w jądrze systemu. Nieznane
lub niekompletne obserwacje albo zmieniona konfiguracja, dziennik, sesja
uruchomienia lub plan powodują odmowę odzyskiwania. Usunąć można wyłącznie
gniazdo właściciela o udowodnionej nieaktualności. Oryginalne potwierdzenie
nieczystego zamknięcia jest archiwizowane; nigdy nie jest modyfikowane, aby
sugerować czyste zamknięcie.

W systemie macOS ten dowód obejmuje przekazane tożsamości, zaobserwowane procesy
potomne oraz zachowane grupy procesów. Zwykli użytkownicy launchd nie dysponują
izolacją równoważną grupom cgroup: już odłączonego procesu o zmienionym procesie
nadrzędnym (reparented), którego nigdy nie zapisano w tej grupie, nie da się
wiarygodnie wykryć. Dołącz niezależnie zapisane procesy potomne i przeprowadź
audyt opróżnienia; nie traktuj pustego wyniku wyszukiwania po nazwie procesu
jako dowodu. Wszystkie natywne obserwacje narzędzi `ps`, `launchctl`, `sysctl`
oraz `lsof` muszą zakończyć się powodzeniem.

Bariera uruchomienia (boot fence) w systemie macOS używa
`kern.bootsessionuuid`, współdzielonego z inspekcją czasu życia procesów.
Historyczny tekst `kern.boottime` może ulegać dryfowi, podczas gdy to samo
jądro systemu nadal działa; zmieniony znacznik czasu nigdy nie dowodzi
ponownego uruchomienia. Nieczyste starsze potwierdzenie wymaga jawnego
uzgodnienia, nawet jeśli jego tekst się różni. Nowy plan wiąże bieżący UUID,
zachowując kompletne oryginalne potwierdzenie oraz jego skrót. Stare plany oparte
na tekście czasu uruchomienia muszą zostać przygotowane ponownie. Rzeczywiście
czyste starsze potwierdzenia nadal kwalifikują się do zwykłego uruchomienia.
Starsze lub zniekształcone tożsamości procesów zapisujących logi pozostają
niepotwierdzone, dopóki ich PID działa; diagnostyka wyjaśnia tę niepewność, a
odzyskiwanie postępuje dopiero po natywnym potwierdzeniu zakończenia procesu.

Kompatybilny zastępczy właściciel zużywa potwierdzenie odbioru jednokrotnie pod
blokadą jądra przed uruchomieniem aplikacji. Linux używa `flock`; macOS używa
natywnego `lockf`. Node zachowuje zablokowany deskryptor pliku po zakończeniu
działania procesu pomocniczego; zakończenie procesu zwalnia go bez usuwania
pliku blokady ani polegania na nieaktualnym identyfikatorze PID. Trwały rekord
wykorzystania zapobiega również ponownemu użyciu, gdy końcowa publikacja
potwierdzenia odbioru się nie powiedzie. Te prywatne rekordy chronią przed
przypadkowymi warunkami wyścigu i przerwanym odzyskiwaniem; nie stanowią
poświadczeń przeciwko innemu procesowi działającemu z tym samym identyfikatorem
UID systemu plików.

Nieudane uruchomienie wymaga nowego planu oraz świeżych natywnych dowodów.
Starsze środowisko uruchomieniowe bez tego kontraktu odzyskiwania może zostać
przywrócone dopiero po tym, jak zastępcze środowisko wykona rzeczywiście czyste
zamknięcie. Nie należy obiecywać bezwarunkowego wycofania do starego pliku
binarnego po kolejnej awarii właściciela. Automatyczne przejmowanie
osieroconych procesów nie jest zaimplementowane.

Zobacz [wymagania, pierwsze przejście i odzyskiwanie](./backend-handoff.md).

## Lokalne aktualizacje środowiska uruchomieniowego {#local-runtime-updates}

`omnitron runtime` odpowiada za weryfikację natywnych artefaktów. `omnitron runtime update`
odpowiada za poddane przeglądowi przejście lokalnego nadzoru, Console oraz zapisanych stosów.

| Polecenie | Wynik |
| --- | --- |
| `omnitron runtime verify <directory>` | Zweryfikuj zapieczętowane pliki, dowiązania, bity wykonywalności i zgodność z hostem bez uruchamiania kandydata |
| `omnitron runtime update prepare <runtime>` | Zainstaluj zweryfikowanego kandydata i zapisz bieżącą instalację, wybrane stosy, infrastrukturę oraz plan odzyskiwania |
| `omnitron runtime update apply <digest>` | Ponownie sprawdź i jednokrotnie zastosuj dokładnie ten plan o podanym skrócie SHA-256 |
| `omnitron runtime update status [digest]` | Odczytaj trwałe potwierdzenie w trybie offline. Podanie skrótu sprawdza również zainstalowanego kandydata. |
| `omnitron runtime update reconcile <digest>` | Zaakceptuj w pełni zaobserwowanego kandydata obsługującego ruch bez zatrzymywania, uruchamiania ani ponawiania operacji |
| `omnitron runtime update recover <digest>` | Zwolnij przerwane dopuszczenie przed zatrzymaniem albo przywróć i sprawdź poprzednią instalację po przejściu procesów |
| `omnitron runtime update reserve <directory>` | Zgłoś tymczasowy obszar roboczy kompilacji pod lokalną blokadą czyszczenia przed rozpoczęciem kompilacji |
| `omnitron runtime update discard <directory>` | Zwolnij i usuń zgłoszony tymczasowy obszar roboczy kompilacji, gdy przestanie być potrzebny |

Ustaw `OMNITRON_UPDATE_PROGRESS=1`, aby emitować zdarzenia postępu rozdzielane znakiem nowej linii na
stderr podczas wykonywania `omnitron --json runtime update`. W przypadku niezmienionego zakresu
deweloperskiego w czystej kopii roboczej Omnitron polecenie `pnpm exec xec update local-auto --status`
sprawdza bieżące potwierdzenie, a `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
wyświetla podgląd lub stosuje następny zakwalifikowany commit przez `local-sync`.

Aby śledzić postęp lokalnej aktualizacji, uruchom `omnitron runtime update status`.
Agenci mogą użyć `omnitron --json runtime update status --journal`,
aby odczytać potwierdzenie nawet wtedy, gdy demon nie działa lub kandydat jest niedostępny.
Pole `receipt.phaseEnteredAt` zapisuje pierwszy moment wejścia mechanizmu aktualizacji w każdą fazę.
Aby uzyskać zweryfikowaną ścieżkę pliku wykonywalnego, wywołaj `omnitron --json runtime update status <digest>`.

Uruchom Xec z czystej kopii roboczej Omnitron, aby przygotować aktualizację.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Przed zastosowaniem aktualizacji przejrzyj zwrócony zakres, warunki gotowości oraz ograniczenia odzyskiwania.
Polecenie `pnpm exec xec update local-sync --review <digest>` wykonuje przejście
i może zrestartować wymienione aplikacje. Po przerwanej odpowiedzi sprawdź
`pnpm exec xec update local-sync --status`; nie powtarzaj niepewnej operacji.
Jeśli kandydat już obsługuje stan poddany przeglądowi, użyj
`pnpm exec xec update local-sync --review <digest> --reconcile`.
Przywracanie odbywa się za pomocą `pnpm exec xec update local-sync --review <digest> --rollback`.
Katalog pamięci podręcznej musi być prywatny dla bieżącego użytkownika. Xec ponownie wykorzystuje
zweryfikowane środowisko uruchomieniowe dla tego samego commita i natywnego producenta Node;
zmieniona kopia robocza wymaga ponownego przygotowania. W deweloperskiej kopii roboczej wykrywa również
ukończoną lokalną kompilację wydania dla dokładnie tego commita, platformy, architektury i wersji Node.
Bajty są weryfikowane lokalnie przed użyciem, bez kolejnej kompilacji, kopiowania archiwum czy żądania do CI.
Nieprawidłowy wybrany artefakt nie przechodzi weryfikacji zamiast po cichu wracać do innej kompilacji.
Przygotowanie nie aktywuje środowiska uruchomieniowego.

**Od wersji Omnitron 0.4.13:** przygotowanie na hoście zachowuje lokalny dla procesu
dowód systemu plików dla zweryfikowanego celu. Ponowne użycie sprawdza tożsamość, uprawnienia,
właściciela i czas zmiany każdego wpisu bez ponownego odczytywania tej samej zawartości. Zmieniony plik,
dowiązanie lub manifest unieważniają ten dowód; przywrócenie poprzednich bajtów nie przywraca jego ważności.
Nowy proces lub osobna kopia przeprowadzają weryfikację niezależnie. Zserializowana ścieżka i skrót
SHA-256 nigdy nie uprawniają do pominięcia weryfikacji.

Pakowanie kopiuje jednocześnie do czterech niezależnych pakietów. Instalacja zapisuje (flush)
jednocześnie do 16 zwykłych plików, a następnie katalogi po ich elementach podrzędnych. Każda
faza czeka na dopuszczone operacje I/O przed zwróceniem błędu, a instalacja publikuje wyniki
dopiero po pomyślnej weryfikacji i zapewnieniu trwałości zapisu. Ograniczenia te zmniejszają
zakres pracy sekwencyjnej bez zmiany reguł dopuszczania dla kopii zapasowych, stanu na żywo czy wycofywania zmian.

W kompilacjach repozytorium Omnitron zawierających `1ffcb13c` polecenie `local-stage` zwraca
potwierdzenie instalacji natychmiast po zainstalowaniu zapieczętowanego środowiska uruchomieniowego.
Polecenie `local-sync` zwraca przygotowany plan do przeglądu. Oddzielny proces odzyskuje tymczasowy
katalog kompilacji. Podczas sprawdzania czyszczenia zachowaj tę samą wartość `OMNITRON_DEV_CACHE`.

Uruchom `pnpm exec xec update local-cleanup --status`, aby zobaczyć każdy zgłoszony
obszar roboczy, ostatnią próbę jego usunięcia oraz ewentualny błąd. Po przerwaniu uruchom
`pnpm exec xec update local-cleanup`, aby wznowić pracę. Przed usunięciem proces roboczy sprawdza
tożsamość katalogu oraz blokadę kompilacji. Zainstalowane środowisko uruchomieniowe oraz potwierdzenie
aktualizacji pozostają dostępne przez cały czas czyszczenia.

Przygotowanie działa w trybie tylko do odczytu względem działających zadań. Jego plan wskazuje dokładne,
lokalnie posiadane próby utworzenia kopii zapasowej, które zastosowanie aktualizacji może anulować.
Operacje przywracania, nieznane wyniki oraz operacje bez potwierdzonej lokalnej własności nadal blokują
dopuszczenie; nigdy nie są traktowane jako pomyślne anulowanie.

Stan zdrowia przygotowanej aplikacji pozostaje minimalnym progiem akceptacji aż do końcowej
weryfikacji. Podczas `apply` gorszy stan zdrowia jest odrzucany przed dopuszczeniem lub zmianami
procesów; plan poddany przeglądowi nie jest zastępowany słabszym punktem odniesienia. Sama poprawa
zachowuje skrót. Pozostałe zmiany, w tym generacja aplikacji, konfiguracja, role i infrastruktura,
nadal wymagają dotychczasowych sprawdzeń. Nie czyni to rotacji procesu roboczego zgodną z wcześniejszym planem.
Zobacz [granice implementacji i aktywacji](./backend-handoff.md#choose-the-update-mechanism).

Prywatna migawka restartu zachowuje pełny skrót integralności. Porównywanie jej intencji
restartu pomija wyłącznie znaczniki czasu `loadedAt` projektów, dzięki czemu ponowne załadowanie
identycznych definicji nie unieważnia planu. Konfiguracja, kolejność uruchamiania, środowisko,
wybrane wydania oraz tożsamości właściciela i inwentarza pozostają powiązane.

Końcowa akceptacja obserwuje role, aplikacje, stan zdrowia, obserwatory źródeł, zachowane
definicje uruchamiania, Console oraz natywne kontenery w ramach jednego 15-minutowego limitu czasu.
Jawnie oczekująca obserwacja uruchomienia lub gotowości może się ustabilizować w ramach tego
budżetu. Zmieniona intencja lub obca własność powodują natychmiastowe odrzucenie. Utracony odczyt lub
wygasła obserwacja zapisują stan `recovery-required` bez automatycznego wycofywania potencjalnie
zdrowego kandydata. Sprawdź potwierdzenie i uzgodnij kompletny stan obsługujący ruch albo
zleć odzyskiwanie; żadna z tych operacji nie powtarza niepewnego uruchomienia.

CLI zbudowane z `af43c7e3` raportuje wygasły budżet w polu `details.timeoutMs`.
Gdy podsystem przekazał oczekującą obserwację, `details.lastObservation`
wskazuje jej etap, powód oraz ewentualny zgłoszony identyfikator PID. Ten sam powód pojawia się w
polu `receipt.error` podczas sprawdzania aktualizacji w trybie offline. Obserwacja `console`
może wskazywać oczekującą publikację Console. Obserwacja `applications` może
wymieniać aplikację oczekującą na nową generację procesu.

Zastosowanie skrótu poddanego przeglądowi najpierw zapisuje stan `draining`. W kompilacjach zawierających
`d52ccdde` plan z polem `consolePublication` przydziela nowy kontener nginx w czasie, gdy
bieżące Console i aplikacje obsługują ruch. Jego natywny identyfikator, port,
konfiguracja oraz zamontowana kompilacja muszą być zgodne z planem. Potwierdzenie zapisuje czas
rozpoczęcia i zakończenia przydzielania w `consoleAllocation.target`. Gdy stare
Console zwolni swój adres, kontroler uruchamia dokładnie ten sam kontener i odczytuje jego
znacznik kompilacji przez HTTP. Utracona odpowiedź z Dockera jest uzgadniana względem zapisanego identyfikatora.

Na instancji macOS z kompilacją `d52ccdde` launchd może zakończyć zatrzymywanie usługi,
podczas gdy jej pierwotny kontener nginx nadal posiada nazwę i port Console. W takim
przypadku aktualizacja zgłasza błąd `The canonical Console belongs to another allocation`
i wstrzymuje uruchamianie aplikacji. Ten sam błąd może zablokować odzyskiwanie
w tej kompilacji. Sprawdź pierwotny identyfikator w `plan.consolePublication.containerId`,
potwierdzenie przydziału oraz kompilację serwowaną przez HTTP przed zaplanowaniem
odzyskiwania z udziałem operatora. Zachowaj istniejący kontener i jego konfigurację,
dopóki nie zostanie ustalona tożsamość obsługującej instancji.

Koordynator zbudowany z `d1068168` weryfikuje po nadzorowanym zatrzymaniu, który kontener zajmuje
publiczną nazwę. Zwalnia on poprzednika poddanego przeglądowi na podstawie jego pełnego
identyfikatora Docker przed uruchomieniem wybranego kontrolera. Jeśli Docker utraci odpowiedź,
odzyskiwanie obserwuje ten identyfikator przy użyciu tego samego potwierdzenia wycofania. Inny
kontener pod publiczną nazwą blokuje operację. Ponowne sprawdzenie gotowego przydziału
zachowuje czas, w którym po raz pierwszy osiągnął gotowość.

W chwili dopuszczenia kontroler wstrzymuje nowe kopie zapasowe i może anulować nieukończone
próby wymienione w planie. Próba, która już się zakończyła, jest obserwowana bez jej ponawiania.
Następnie kontroler wymaga świeżego certyfikatu odzyskiwania oraz niezmienionej intencji restartu
przed zatrzymaniem jakiegokolwiek procesu. Nowa próba utworzenia kopii zapasowej lub zmieniona
aktywna rewizja wymagają ponownego przeglądu. Kontroler obsługujący ruch ogłasza
`runtimeRestartAdmissionProtocol: 1` dla tego kontraktu dopuszczania.

Wstrzymanie przetrwa wymianę backendu: nowy kontroler odczytuje to samo natywne potwierdzenie
aktualizacji przed przywróceniem harmonogramów i dopuszczeniem efektów kopii zapasowych. Zapisane
harmonogramy zostają wznowione po trwałym zapisaniu stanu `accepted`, `rolled-back` lub `aborted`, nawet
jeśli odpowiedź CLI została utracona. Podczas wstrzymania pojedynczy obserwator o ograniczonym zakresie
ponownie sprawdza potwierdzenie po upływie jednej sekundy. Nigdy nie czyści on nieznanych roszczeń
kopii zapasowych ani nie nadpisuje harmonogramów operatora. Polecenie `omnitron backup schedules`
raportuje wstrzymanie; jego pole JSON `admission` zawiera skrót i fazę aktualizacji lub powód
`unconfirmed`, jeśli brakuje dowodów lub są one nieprawidłowe.

Jeśli dopuszczenie nie powiedzie się przed zatrzymaniem, aktualizacja zwalnia własne wstrzymanie i zapisuje stan
`aborted`; aplikacje działają dalej bez restartu wycofującego. Utracone potwierdzenie zwolnienia
pozostawia stan `draining` w potwierdzeniu. Odzyskiwanie tej fazy wyłącznie zwalnia dopuszczenie
tego samego planu, bez zatrzymywania ani przywracania aplikacji. Polecenie
`omnitron backend status` nadal raportuje całą aktywność oraz blokady odzyskiwania.

Backend wycofujący musi również obsługiwać uruchamianie stosów poddane przeglądowi, chyba że każdy stos
ma już dokładnie taki sam zapisany przegląd zachowania infrastruktury. Instalacja nowego
kandydata nie dodaje tej możliwości do poprzedniego środowiska uruchomieniowego. W przypadku starszej
instalacji najpierw sprawdź przejście samego backendu poleceniem
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Po przeglądzie i aktywacji tego przejścia przygotuj `local-sync` ponownie.
Krok dotyczący samego backendu zachowuje właściciela i aplikacje; kolejny plan lokalny
obejmuje ich restart oraz zachowuje zaktualizowany backend na potrzeby wycofania właściciela.
Zobacz [przekazanie backendu](./backend-handoff.md), aby poznać jego zakres i kontrakt odzyskiwania.

Programowe weryfikatory importują `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` lub
`runtimeDigestRecord` z `@omnitron-dev/omnitron/runtime-artifact`.
Funkcja `inspectRuntimeArtifact` zwraca sprawdzenie `assertUnchanged()` dla zweryfikowanej
migawki systemu plików (`RuntimeArtifact`). Zmieniona migawka unieważnia dowód; nie stanowi on
trwałego upoważnienia do wykonania ani aktywacji.

## Śledzenie wdrożenia {#trace-a-deployment}

Otwórz **Projekty → Wdrożenia** i wybierz docelowy stos. Dopasuj identyfikator wydania i odbiorcę do śledzonej operacji. Zakończony transfer potwierdza jedynie dostarczenie. Przed zamknięciem okna sprawdź uruchomienie i stan każdej generacji.

| Etap | Polecenie i dowody |
| --- | --- |
| Budowanie | `omnitron release plan-build <project> <stack>` zapisuje definicję Pipeline dla wybranego wystawcy oraz przypiętych commitów projektu i frameworka. Przejrzyj plik wyjściowy przed jego zapisaniem. |
| Inspekcja | `omnitron pipeline show <id>` odczytuje zapisaną definicję wraz z wartościami zmiennych środowiskowych. Traktuj te dane wyjściowe jako poufne. Do sprawdzenia wykonania użyj `omnitron pipeline status <runId>`. |
| Weryfikacja kopii odtworzeniowej | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` weryfikuje zatrzymaną kopię PostgreSQL i MinIO na przypisanych węzłach. |
| Próba migracji | `omnitron stack prepare-rehearsal <project> <stack> <release>` korzysta z przebiegu weryfikacji fizycznej. Następnie `omnitron stack rehearse-migrations <project> <stack> <release>` uruchamia przejrzany wykaz aplikacji na tej prywatnej kopii. |
| Test powrotu po zapisach | `omnitron stack plan-recovery <project> <stack> <release>` tworzy definicję powiązaną z wydaniem powrotnym, commitem sondy i węzłem QA. Jej krok QA uruchamia `omnitron pipeline qualify-recovery` z przypiętym weryfikatorem i danymi wejściowymi. |
| Sprawdzenie dopuszczenia | `omnitron stack check-release <project> <stack> <release>` informuje, czy cel akceptuje to wydanie. Przejrzyj zgłoszone blokady, zanim cokolwiek zatrzymasz. |

### Odzyskiwanie utraconej odpowiedzi {#recover-a-lost-reply}

Najpierw zbadaj pierwotny przebieg poleceniem `omnitron pipeline reconcile <runId>`. Uzgadnianie odczytuje potwierdzenia. Sam brak odpowiedzi nie pozwala stwierdzić, czy odbiorca zdążył już podjąć działanie.

- Dla wybranego wydania **potwierdź działające generacje** poleceniem `omnitron stack confirm-start <project> <stack>`. Podaj pierwotne `--release`, skrót `--manifest` oraz `--node-id`. Sprawdza to działające aplikacje bez uruchamiania kolejnej kopii.
- Przy pełnym zatrzymaniu **potwierdź pierwotną operację** poleceniem `omnitron stack confirm-stop <project> <stack>`. Dopasuj `--operation`, `--source-node` oraz `--source-host` do przejrzanego zatrzymania.
- W przypadku przerwanej lokalnej aktualizacji polecenie `omnitron runtime update resume-apps <digest> <project> <stack>` pokazuje podgląd aplikacji pominiętych po niepowodzeniu wymagania wstępnego. Zweryfikuj proponowaną listę przed przekazaniem flagi `--review`.

### Inspekcja przerwanej instalacji {#inspect-an-interrupted-installation}

W przypadku przerwanego etapu pasywnego uruchom `omnitron fleet rollout inspect-stage-fence <node>` z użyciem kwalifikowanego inspektora. Odpowiadającym mu poleceniem administratora systemu Linux jest `omnitron service inspect-stage-fence`. Zachowaj wynik obserwacji oraz zweryfikuj dowody dotyczące hosta i ponownego uruchomienia przed użyciem `omnitron fleet rollout recover-stage-fence` lub jego lokalnego odpowiednika `omnitron service recover-stage-fence`.

Polecenie `omnitron service recover-installation` sprawdza martwy instalator i jego dzierżawę. Wycofaj wyłącznie przejrzaną dzierżawę na dołączonej instancji. Wewnętrzny krok `omnitron fleet retain-bundles` stanowi część nadzorowanego przepływu pracy. Zachowaj jego potwierdzenie wraz z przebiegiem.

## Cykl życia demona {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Uruchamia demona w tle. Automatycznie wykrywa
plik `omnitron.config.ts` w bieżącym katalogu roboczym lub dowolnym
katalogu nadrzędnym.

| Opcja | Efekt |
| --- | --- |
| `-c, --config <path>` | Jawna ścieżka do pliku `omnitron.config.ts` |
| `-p, --project <name>` | Początkowa nazwa projektu (domyślnie: wykrywana automatycznie z CWD) |
| `-f, --foreground` | Uruchomienie demona podłączonego do terminala lub nadzorcy |
| `--no-infra` | Pominięcie przygotowania infrastruktury Docker |
| `--no-watch` | Wyłączenie obserwowania plików w całym demonie |
| `--master` | Pierwsze uruchomienie: konfiguracja jako master w klastrze |
| `--slave [host:port]` | Pierwsze uruchomienie: konfiguracja jako slave; opcjonalny adres mastera |
| `--webapp` / `--no-webapp` | Przełączanie automatycznego uruchamiania interfejsu konsoli |

Uruchomienie na pierwszym planie przekazuje sterowanie cyklowi życia demona, a nie procedurze zamykania CLI. Po inicjalizacji proces dalej obsługuje wywołania RPC; jego wyłączaniem zajmuje się Titan. Jeśli demon już działa, kolejne wywołanie `up --foreground` zgłasza ten stan i kończy działanie bez uruchamiania drugiego kontrolera.

### `omnitron down` {#omnitron-down}

Zatrzymuje demona — łagodnie zatrzymuje każdy zarządzany projekt, stos oraz
kontener infrastruktury należący do tej samodzielnej instalacji. Obsługuje globalną
flagę `--json` i kończy działanie kodem różnym od zera, jeśli zatrzymywanie się nie powiedzie lub nie można połączyć się z demonem.

### `omnitron release preflight` {#omnitron-release-preflight}

Sprawdza dostępność narzędzi budowania, określoną w konfiguracji pojemność buildera, aktywne i kolejkowane
zadania oraz obsługę publikacji do współdzielonego magazynu. Obsługuje `--json` na potrzeby bramek CI lub
potoków.

### `omnitron release builds [project]` {#omnitron-release-builds}

Wyświetla listę zadań budowania kontrolera, opcjonalnie ograniczoną do jednego zgłoszonego projektu `[project]`.
Obsługuje `--json` dla agentów i klientów CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Odczytuje pojedyncze zadanie budowania po identyfikatorze, wraz z jego bramkami, postępem i ostatnim błędem.
Przekaż flagę `--follow`, aby obserwować przejścia między fazami, aż zadanie osiągnie stan końcowy; obsługuje
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Anuluje jedno kolejkowane lub wykonywane zadanie budowania po identyfikatorze, nie naruszając slotów zajętych przez
inne projekty. Obsługuje `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Odczytuje decyzję o dopuszczeniu wdrożenia dla lokalnego lub zdalnego stosu, korzystając z tej
samej metody tylko do odczytu co okno dialogowe wdrożenia w Console. Obsługuje `--json` i
kończy działanie kodem różnym od zera w przypadku odmowy.

| Opcja | Efekt |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: ocena ponownego uruchomienia aplikacji na tym samym właścicielu i zachowanych kontenerach |
| `--prepared <digest>` | Ponowne sprawdzenie dokładnego przygotowanego źródła zastępczego |
| `--recovery-release <id>` | Ocena wydania powrotnego zakwalifikowanego do zapisów w schemacie po migracji |
| `--recovery-run <uuid>` | Identyfikator natywnego przebiegu kwalifikacyjnego dla wydania powrotnego |
| `--recovery-probe <commit>` | Pełny commit Git zakwalifikowanej sondy odtwarzania aplikacji |
| `--first-write` | Inspekcja aplikacji objętych nadzorem oraz dopuszczenia pierwszego zapisu dla migracji addytywnej |
| `--verify-run <uuid>` | Ponowny odczyt natywnej zamkniętej kopii fizycznej podczas inspekcji pierwszego zapisu |

### `omnitron ping` {#omnitron-ping}

Sprawdza, czy demon odpowiada na swoim gnieździe. Kod wyjścia `0` oznacza, że jest osiągalny;
kod różny od zera oznacza, że demon jest zatrzymany lub nieosiągalny. Obsługuje `--json`.

### `omnitron kill` {#omnitron-kill}

Wymusza natychmiastowe zakończenie lokalnego procesu demona, gdy `omnitron down` nie odpowiada. Nie
wykonuje łagodnego wygaszania aplikacji; po użyciu sprawdź działające procesy oraz potwierdzenia
właściciela.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Dodaje procesy platformy do nadzoru w systemie operacyjnym. W trybie rezydentnym
właściciel utrzymuje działanie aplikacji, podczas gdy niezależny guardian nadzoruje
backend. W trybie sprzężonym demon jest również właścicielem procesów aplikacji, więc jego
awaria może przerwać ich działanie. Nadzór systemu operacyjnego i nadzór aplikacji pełnią
odrębne role.

| Polecenie | Efekt |
| --- | --- |
| `omnitron service install` | Ustanawia nadzór systemu operacyjnego; tryb rezydentny wymaga zatrzymanego backendu i właściciela |
| `omnitron service install --prepare` | Przygotowuje niezależne definicje usług właściciela i backendu bez zatrzymywania procesów |
| `omnitron service install --prepare --owner-runtime <sha256>` | Przygotowuje zainstalowaną wersję właściciela niezależnie od wybranego guardiana/backendu |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Dedykowane konto usługowe Linux publikuje swój sprawdzony zapis nadzoru i zachowuje poprzedni. |
| `omnitron service system-pair <action>` | Administrator hosta przegląda, instaluje lub uruchamia dedykowaną parę systemd. Instalacja i uruchomienie wymagają dokładnego przeglądu. |
| `omnitron service uninstall` | Zatrzymuje demon objęty nadzorem i usuwa usługę |
| `omnitron service status` | Informuje, czy system operacyjny sprawuje nadzór oraz co zgłasza |

Przygotowanie domyślnie przypisuje obie role do wybranego zapieczętowanego środowiska uruchomieniowego. Flaga `--owner-runtime`
wybiera innego, już zainstalowanego i zweryfikowanego właściciela na podstawie pełnego skrótu SHA-256. Jego natywny
plik wykonywalny oraz określone w deklaracji możliwości muszą spełniać wymagania wybranego backendu. Instalację przeprowadź
z tym samym skrótem właściciela, skrótem wybranego backendu i zakresem usługi po przejrzanym
zatrzymaniu. Powtórz `service install --prepare` w stanie zatrzymania, aby przejrzeć inne
zainstalowane role. Zapisany plan musi nadal należeć do tej samej instancji, katalogu
wykonawczego, zakresu i natywnych usług; jego zweryfikowane prywatne środowisko jest zachowywane
w niezmienionej postaci, w tym sekrety nieobecne w bieżącej powłoce. Nieprawidłowe zapisane rekordy
uniemożliwiają przygotowanie. Instalacja utrzymuje ścisłe dopasowanie ról pod blokadą operacji środowiska
uruchomieniowego oraz wymaga zatrzymanych procesów i wyciszonych usług natywnych; sam
brak PID nie wystarcza. Nie zatrzymuje usług, nie wybiera rozwiązania zapasowego ani nie
podnosi automatycznie możliwości starszego właściciela. Aktualizacje samego backendu korzystają z `backend upgrade` i zachowują
bieżącego właściciela.

| Platforma | Zakres (`--scope user\|system`) | Co jest zapisywane |
| --- | --- | --- |
| macOS | `user` (domyślnie dla master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` w trybie rezydentnym) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` w trybie rezydentnym) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` w trybie rezydentnym) |
| Linux | `system` (domyślnie dla slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` w trybie rezydentnym) |

**Ponowne uruchomienia następują wyłącznie po awarii**, więc `up` i `down` zachowują swoje dotychczasowe
znaczenie. Łagodne wykonanie `omnitron down` kończy się kodem 0 i pozostawia usługę zatrzymaną;
awaria lub sygnał `SIGKILL` kończą się nieprawidłowym kodem i powodują ponowne uruchomienie procesu
(`KeepAlive={SuccessfulExit:false}` w launchd, `Restart=on-failure`
w systemd). Instalacja usługi nie pozbawia Cię polecenia
`down`.

W trybie sprzężonym nadzorca uruchamia ten sam plik `daemon-entry.js`, który polecenie `omnitron up`
uruchamia jako proces potomny — jedna ścieżka kodu demona z dwoma sposobami uruchamiania — a ten punkt
wejścia utrzymuje strażnika PID pojedynczej instancji, dzięki czemu oba procesy nigdy nie mogą jednocześnie się
powiązać.

## SDK deweloperskie {#development-sdk}

Od wersji Omnitron 0.4.9 uruchomienie lub ponowne uruchomienie aplikacji źródłowej
odświeża przed startem jej istniejące konteksty esbuild. Naprawiona instalacja pakietu
jest rozwiązywana ponownie nawet wtedy, gdy pliki źródłowe aplikacji nie uległy zmianie.
CLI i RPC zgłaszają powodzenie wyłącznie dla aplikacji z potwierdzonym statusem online;
przed ponowną próbą sprawdź stan nieudanego lub trwającego uruchamiania.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron sdk init` | Przygotowuje hook pnpm oraz plik blokady dystrybucji w obszarze roboczym konsumenta |
| `omnitron sdk dev [checkout]` | Wybiera lokalne SDK i obserwuje jego zmiany; `--stack <name>` włącza odświeżanie obserwowanych aplikacji lokalnych; `--reuse-only <digest>` wykorzystuje zweryfikowaną kompilację bez ponownego budowania |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Buduje SDK, uruchamia zatrzymane lokalne drzewo robocze na przejrzanej infrastrukturze i kontynuuje obserwację. Dodaj `--no-watch`, aby wykonać pojedynczy przebieg. |
| `omnitron sdk status [--stack <name>]` | Weryfikuje importy i pokazuje aktywne źródło. Dla stosu porównuje jego artefakty wyjściowe SDK i bieżące generacje właściciela z zapisanymi potwierdzeniami odświeżenia. Obsługuje globalną flagę `--json`. |
| `omnitron sdk prepare [checkout] --check` | Sprawdza, czy kolejny wybór deweloperski wymaga migawki odzyskiwania. Pomiń `--check`, aby ją zachować, gdy konsumenci obsługują ruch. |
| `omnitron sdk reconcile --stack <name> --check` | Porównuje zapisane uruchomienie SDK ze stanem właściciela. Pomiń `--check`, aby potwierdzić przyjęte uruchomienie. |
| `omnitron sdk adopt --stack <name> --check` | Przy zatrzymanych konsumentach analizuje bieżące pliki. Flaga `--review <digest>` zatwierdza przejrzany stan i zachowuje wcześniejszą niepewną próbę w historii. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Przywraca lub przygotowuje przejrzane przejście na zamrożone SDK z rejestru z jawnymi artefaktami wycofania |
| `omnitron sdk vendored` | Przywraca zatwierdzone w repozytorium archiwa SDK oraz weryfikuje integralność ich pliku blokady, a także zainstalowane pliki i pakiety przechodnie |
| `omnitron sdk recover [--stack <name>]` | Przywraca zachowane bajty SDK i powiązania zależności bez ponownego budowania ani instalacji |

Każde polecenie akceptuje flagę `--project-dir <path>`. Wybór deweloperski ma charakter lokalny dla maszyny.
Obserwator działa na pierwszym planie polecenia `sdk dev`; zapisanie wyboru nie
uruchamia obserwatora w tle. Pozostaw to polecenie uruchomione lub wznów je po zakończeniu.

Polecenie `recover` wymaga zachowanego przejścia ze zweryfikowaną własnością plików oraz zatrzymanych
aplikacji źródłowych. Z flagą `--stack` sprawdza również wskazany stos lokalny.
Odmawia nadpisania niepowiązanych zmian ani artefaktów wyjściowych, których własność nie została zapisana
przed przerwanym budowaniem lub instalacją. Odzyskiwanie przywraca bajty i powiązania;
nie uruchamia ponownie aplikacji ani nie poświadcza ich gotowości. Przed wznowieniem pracy sprawdź wynik `sdk status`
oraz przejrzany stan stosu.

Od wersji Omnitron 0.4.9 polecenie `sdk status` weryfikuje również bieżące wejścia budowania Turbo,
natywnego producenta Node oraz skróty wyjściowe. Zgłasza aktualną kompilację wyłącznie
wtedy, gdy zgadzają się one z zapisanym punktem kontrolnym budowania. Zmienione źródła lub zależności,
niepełna kompilacja albo starszy punkt kontrolny wymagają ponownego zbudowania za pomocą `sdk dev`; inspekcja
nigdy nie instaluje, nie buduje ani nie uruchamia ponownie aplikacji.

Obserwowanie zmian SDK wykorzystuje Xec Loader do monitorowania systemu plików. Od wersji Omnitron 0.4.9 obserwowane katalogi i współdzielone pliki wynikają z grafu zadań Turbo; to wejścia Turbo decydują, czy zmiana wymaga budowania. Deklaruj wejścia budowania w Turbo, w tym generatory i współdzieloną konfigurację. Nieobsługiwane lub nieograniczone katalogi główne obserwacji powodują jawny błąd. Zapisy atomowe są wykrywane, zmiany są scalane, a edycje wykonane w trakcie budowania są przetwarzane po jego zakończeniu. Wygenerowane artefakty wyjściowe i zainstalowane zależności nie wywołują pętli ponownego budowania. Anulowanie zamyka obserwatory i czeka na zakończenie aktywnego budowania.
Zobacz [lokalny rozwój SDK i wdrożenia z rejestru](./releases.md#local-sdk-development-and-registry-deployments).

## Zarządzanie projektami {#project-management}

*Projekt* to jedno repozytorium z wieloma nazwanymi stosami. Dodaj repozytorium
jednorazowo; konfiguracje w podkatalogach wnoszą stosy do tego właściciela. Zobacz
[projekty i stosy](./projects.md), aby poznać zasady komponowania i bezpiecznej konsolidacji.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron project add <name> <path>` | Jednorazowo dodaje repozytorium do wykazu |
| `omnitron project configuration list <project>` | Wyświetla źródła konfiguracji należące do projektu |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importuje każdy stos źródłowy; opcjonalna flaga `--registration` zachowuje starszą przestrzeń nazw |
| `omnitron project configuration detach <project> <name>` | Przywraca zaimportowane źródło jako samodzielny wpis bez ponownego uruchamiania aplikacji |
| `omnitron project topology` (opcjonalnie projekt, `--stack <name>`) | Skonfigurowane zależności i ostrzeżenia o pokryciu; obsługuje globalną flagę `--json` |
| `omnitron project list` (alias `proj list`) | Wyświetla listę projektów zapisanych w wykazie |
| `omnitron project remove <name>` | Usuwa projekt z wykazu (nie usuwa plików) |
| `omnitron project scan` | Skanuje procedury startowe aplikacji i raportuje ich wymagania infrastrukturalne |

Aliasy: `omnitron proj` działa tak samo jak `omnitron project`.

## Zarządzanie stosami {#stack-management}

*Stos* to nazwane środowisko w ramach projektu (typowe
wartości: `dev`, `staging`, `prod`). Stosy ograniczają zakres wdrożeń
i infrastruktury do podzbioru aplikacji projektu.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Wszystkie stosy we wszystkich projektach (filtrowanie za pomocą `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Utwórz nowy stos (`-t, --type local\|remote\|cluster`, domyślnie `local`; `-a, --apps` nazwy oddzielone przecinkami lub `all`, domyślnie `all`) |
| `omnitron stack delete <project> <stack>` | Usuń stos |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Stan poszczególnych aplikacji w stosie (oraz opcjonalne oczekiwanie na potwierdzenie zdalnego wdrożenia) |
| `omnitron stack progress <project> [stack]` | Najnowsza obserwacja zdalnego transferu dla każdego stosu, węzła i aplikacji, wraz z identyfikatorem operacji i ewentualnym identyfikatorem wydania |
| `omnitron stack diagnose <project> <stack>` | Kontrole wymagań wstępnych tylko do odczytu oraz planowane zmiany przed uruchomieniem |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Podgląd lub potwierdzenie przez administratora [zachowanych obserwacji kontenerów](#revalidate-local). Pozostawia aplikacje zatrzymane lub uruchomione w zastanym stanie. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Podgląd lub potwierdzenie przez administratora [przeładowania modułu Lua lokalnej bramy](#reload-local-gateway) na działającym lokalnym stosie z drzewem roboczym i zachowanymi kontenerami (`--revalidate` wykonuje sprawdzenie po restarcie Dockera). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Przejrzyj zmianę lokalnej bramy po zimnym starcie bez uruchamiania aplikacji.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Pobierz brakujące wydanie ze skonfigurowanego magazynu, sprawdź dopuszczenie na docelowym hoście i przygotuj archiwa na stosie lokalnym lub zdalnym |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Uruchom stos. Jawnie wskazane wydanie staje się trwałym lokalnym wyborem. Kolejne uruchomienia używają go ponownie. |
| `omnitron stack start <project> <stack> --working-tree` | Uruchom zatrzymany stos lokalny z jego zapisanego źródła i wyczyść wybór wydania. Stosy obsługujące wyłącznie wydania odrzucają tę opcję. |
| `omnitron stack resume <project> <stack>` | Wznów zachowane wydanie na węzłach objętych potwierdzonym zatrzymaniem klastra. Wyniki częściowe i niepotwierdzone kończą się niezerowym kodem wyjścia. Sprawdź każdy węzeł w wyjściu `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Sprawdź każdy cel za pomocą `--dry-run`. Domyślny tryb zatrzymuje aplikacje i kontenery, zachowując wolumeny. Dodaj `--keep-infrastructure`, aby zatrzymać aplikacje przy zachowaniu kontenerów i własności. Do wykonania użyj tego samego trybu i skrótu digest. |
| `omnitron stack runtime <project> <stack>` | Wyświetl szczegóły środowiska uruchomieniowego (kontenery, porty) |

Zatrzymanie konserwacyjne obejmujące wyłącznie aplikacje wyłącza także
automatyczne wznawianie aplikacji i zachowuje wybrane wydanie. Restart backendu
lub właściciela nie uruchomi ich ponownie; użyj jawnego polecenia
`stack start`. Oba tryby zatrzymania współdzielą te same uprawnienia, przegląd,
barierę wykonania (execution fence) oraz potwierdzenia dla poszczególnych
węzłów. Starszy węzeł zdalny, który nie potrafi potwierdzić zachowania stanu,
blokuje przygotowanie zamiast otrzymywać destrukcyjne działanie awaryjne.
Zobacz [potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops).

### Po lokalnym restarcie Dockera {#revalidate-local}

Jeśli te same kontenery są ponownie sprawne, ale zmieniła się ich obserwowana
generacja, administrator może przejrzeć dowody na działającym backendzie.
Wymaga to stosu lokalnego wpisanego do wykazu, który posiada własną
infrastrukturę, zachowanej alokacji oraz istniejącego zatwierdzenia
uruchomienia w trybie preserve.

```bash
omnitron --json stack revalidate sample dev
```

Porównaj projekt, stos, identyfikatory kontenerów oraz zmiany w podglądzie.
Przed podjęciem decyzji o potwierdzeniu sprawdź `data.launch`.

| Co się zmieniło? | `data.launch` | Skutek potwierdzenia |
| --- | --- | --- |
| Zatwierdzenie nadal pasuje | `unchanged` | Zapisane zatwierdzenie uruchomienia pozostaje aktualne. |
| Różni się wyłącznie natywna obserwacja | `renew` | Omnitron odnawia zatwierdzenie przy użyciu tej obserwacji. |
| Poprzedniego uruchomienia nie da się odtworzyć na podstawie nowych dowodów | `separate-review-required` | Monitorowanie otrzymuje nową obserwację. Zapisane uruchomienie pozostaje bez zmian. |

Jeśli uruchomienie wymaga osobnego przeglądu, sprawdź je za pomocą
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Aby potwierdzić, przekaż dokładną wartość `data.digest` do polecenia
`omnitron stack revalidate sample dev --review <digest>`. Sprawdza ono
kontenery ponownie. Kontener zastępczy albo zmieniony właściciel, konfiguracja
lub powiązanie ruchu przychodzącego (ingress binding) blokują potwierdzenie.
Żaden z tych kroków nie uruchamia aplikacji, nie aprowizuje kontenerów,
nie wybiera wydania ani nie wykonuje migracji.

### Przeładowanie modułu Lua lokalnej bramy {#reload-local-gateway}

Na działającym lokalnym stosie z drzewem roboczym i niezależnym właścicielem
oraz zachowanym kontenerem bramy administrator może przejrzeć i przeładować
pojedynczy istniejący plik `lua/*.lua` (uprawnienia `0644`) zmieniony między
dwoma różnymi 40-znakowymi commitami Git bez zatrzymywania aplikacji ani
zastępowania kontenera.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Podgląd odczytuje oba commity z lokalnych obiektów Git, weryfikuje, czy HEAD,
indeks Git oraz aktywnie zamontowane pliki odpowiadają `--to`, sprawdza cztery
montowania bramy tylko do odczytu (`nginx.conf`, `docker-entrypoint.sh`,
`maintenance.html`, `lua`) i zwraca `operation: "reload"` (lub `"adopt"`, gdy
wcześniej potwierdzone przeładowanie oczekuje wyłącznie na uzgodnienie z
monitorowaniem) wraz z 64-znakowym skrótem SHA-256 `digest`. Potwierdź za
pomocą `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Przeładowanie testuje konfigurację OpenResty, zapisuje prywatne potwierdzenie
zamiaru w pliku `~/.omnitron/gateway-reloads/<container-id>/checkout.json`,
wysyła jeden sygnał `HUP`, czeka na procesy robocze (workery) zastępujące
poprzednie w ramach tego samego procesu głównego (master) i odnawia zapisane
zatwierdzenie uruchomienia tylko wtedy, gdy `launch` ma wartość `renew`. Jeśli
potwierdzenie RPC zostanie utracone podczas zatwierdzania, CLI kończy działanie
niezerowym kodem wyjścia z `outcome: "unknown"` i nie ponawia próby
automatycznie; przed podjęciem kolejnego działania sprawdź stos i ponownie
wywołaj podgląd.

W przypadku wyłączonego stosu lokalnego użyj `--retained-stop <uuid>` z bieżącym zakończonym zatrzymaniem `--keep-infrastructure` (zimne zatrzymanie bramy, przy którym nie działa żaden aktywny monitor infrastruktury, ustawia `coldGateway: true` w `stack stop --keep-infrastructure --dry-run` i wymaga niezależnego potwierdzenia inwentaryzacji oraz jawnego `--review <digest>`, zapisując `retainedGatewaySha256`). Opcje `--revalidate` i `--retained-stop` wzajemnie się wykluczają, a `--retained-stop` musi być identyfikatorem UUID v4 pisanym małymi literami. Sprawdź każdy zachowany identyfikator kontenera, czas uruchomienia i skrót pliku Lua. Zachowaj te same commity i UUID zatrzymania podczas dodawania `--review <digest>`. Podgląd i potwierdzenie zwracają `savedStart: null` oraz `launch: "separate-review-required"`. Aplikacje pozostają zatrzymane. Potwierdzenie bramy nie autoryzuje SDK, kopii zapasowej ani migracji bazy danych.

### Ponowne uruchomienie z zachowaną infrastrukturą {#restart-with-preserved-infrastructure}

W przypadku zachowanego wydania przed wykonaniem sprawdź uruchomienie w trybie zachowania infrastruktury:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Po przejrzanym zatrzymaniu użyj zwróconego skrótu dla tego dokładnie określonego uruchomienia:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Uruchomienie w trybie zachowania infrastruktury ponownie sprawdza dopuszczenie
wydania oraz natywne dowody dotyczące infrastruktury. Pomija aprowizację,
konfigurację wstępną, migracje, przesyłanie plików statycznych oraz
aprowizację środowiska; niezgodność powoduje odmowę uruchomienia. Zmiana
środowiska uruchomieniowego lub ścieżki instalacji może unieważnić wcześniejszy
skrót i wymagać ponownego przeglądu.

Polecenie `stack stop --keep-infrastructure` trwale wybiera politykę zachowania
infrastruktury. Zwykłe uruchomienie lub autostart nie mogą po cichu zastąpić
jej uzgadnianiem (reconciliation). Jawna opcja `--infrastructure reconcile` to
osobno przeglądana operacja aprowizacji, konfiguracji wstępnej i migracji.
Granice odpowiedzialności opisano w sekcji
[własność infrastruktury](./infrastructure.md#infrastructure-ownership).

Przed pierwszym uruchomieniem lub po zmianie środowiska:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Ten sam raport pojawia się w Console w sekcji **Stacks → Diagnose**. Format
JSON zawiera pola `checkedAt`, `durationMs`, `status`, ustrukturyzowane `checks`
oraz jawny zakres `deferred`. Kod wyjścia `0` oznacza, że kontrole wymagań
wstępnych zakończyły się powodzeniem, z ewentualnym planowanym tworzeniem lub
pobieraniem zasobów; `1` oznacza wykrycie blokad; `2` oznacza niekompletne
dowody lub niepowodzenie żądania. Pomyślna kontrola wymagań wstępnych nie
gwarantuje poprawności migracji bazy danych ani uruchomienia aplikacji. Nie jest
wykonywana żadna aprowizacja ani migracja.

Lokalne kontrole Dockera obejmują zadeklarowaną własność kontenerów, zmiany
specyfikacji, stan zdrowia, dostępność obrazów i nazwanych wolumenów,
montowania powiązane (bind mounts) oraz konflikty portów hosta. Kontrole
zdalnych hostów docelowych pozostają jawnie niekompletne; uzupełniających
dowodów dostarczają polecenia `infra inspect` i `node check`. Konfiguracja
projektu to konfiguracja załadowana przez demona; przeładuj ją po edycji
plików konfiguracyjnych projektu.

### Przeniesienie zatrzymanego stosu na przejrzany węzeł {#move-a-stopped-stack}

| Polecenie | Co ustala |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Przechwytuje przenośne deklaracje wdrożeniowe na zakwalifikowanej maszynie budującej. |
| `omnitron stack review-host-bindings <project> <stack>` | Odczytuje publiczną konfigurację hosta oraz skróty jednostek dla wydania i odbiorcy. |
| `omnitron host-config attest <profile>` oraz `omnitron host-config receive <ticket>` | Poświadcza zainstalowaną prywatną konfigurację i autoryzuje krótkotrwałą, pasywną instalację na odbiorcy z systemem Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instaluje przejrzane konfiguracje hosta przy użyciu biletu odbiorcy. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Sprawdza wydane podadresy sieci głównej Monero względem portfela przy użyciu solonych odcisków (salted fingerprints) odczytanych ze standardowego wejścia. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Przegląda wydanie i odbiorcę zatrzymanego stosu. Przekazanie zwróconego skrótu do `--review` zapisuje to rozmieszczenie (uruchomienia potwierdza się za pomocą `stack confirm-start --journal-run <ids...>`). |

Decyzja o rozmieszczeniu wskazuje miejsce docelowe. Po uruchomieniu zweryfikuj stan środowiska uruchomieniowego oraz dane aplikacji. [Cykl życia wydania](./releases.md)

## Cykl życia aplikacji {#app-lifecycle}

Polecenie `omnitron watch` steruje obserwacją źródeł dla jednej aplikacji. Użyj `omnitron watch status <app>`, aby sprawdzić jej rejestrację, `omnitron watch suspend <app>`, aby wstrzymać ją podczas działania procesu, oraz `omnitron watch resume <app> <receipt>`, aby przywrócić tę rejestrację dla przyszłych zmian.

Polecenia te przyjmują argument `[app]`. Bez podania aplikacji
działają na **wszystkich** zarządzanych aplikacjach.

Polecenia `start`, `stop` i `restart` wypisują wyłącznie tekst oraz odrzucają
`--json` i `OMNITRON_OUTPUT=json` przed rozpoczęciem działania. Użyj
`omnitron list --json`, aby uzyskać ustrukturyzowany podgląd wynikowego stanu
aplikacji.

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron start [app]` | Uruchamia wskazaną aplikację przez działającego demona. Uruchomienie całej floty może również uruchomić zatrzymanego demona. |
| `omnitron stop [app] [-f]` | Zatrzymuje wybrane aplikacje. Użyj `--force`, aby zażądać wymuszonego zatrzymania. |
| `omnitron restart [app]` | Zatrzymanie i uruchomienie |
| `omnitron reload [app]` | Przeładowuje wskazaną aplikację nadzorowaną po jednym procesie potomnym. Aplikacje klasyczne są restartowane. Obecne polecenie zbiorcze wywołuje pełny restart. |

Użyj pełnej nazwy aplikacji, takiej jak `omnitron start project/test/api` lub `omnitron stop project/test/api`, aby ograniczyć żądanie do jednej grupy procesów. Istniejąca aplikacja korzysta ze swojej definicji uruchamiania zapisanej w rejestrze, także po przeładowaniu projektu. Krótka nazwa współdzielona przez dwa stosy wymaga wskazania pełnej nazwy przez operatora. Gdy brakuje uchwytu zapisanego w rejestrze, polecenia start i restart akceptują deklarację z odpowiadającego jej projektu i stosu. Jeśli uruchomienie wskazanej aplikacji nie może połączyć się z demonem, kończy się błędem. Uruchomienie demona przez `omnitron up` może również uruchomić jego skonfigurowane stosy. Użyj `omnitron stop all`, aby objąć każdą zarządzaną aplikację. Operacje te wymagają odpowiadającego demona. Po komunikacie o niedostępności demona lub zerwaniu połączenia zawsze potwierdź zaobserwowany stan aplikacji za pomocą `omnitron list --json`, zamiast powtarzać polecenie w ciemno. Do jawnego zatrzymania demona użyj `omnitron down`.

Polecenie `stop` dla konkretnej aplikacji steruje bieżącą grupą procesów; **nie**
utrwala wykluczenia aplikacji we włączonym stosie. Późniejsze uruchomienie stosu
lub odtwarzanie po rozruchu może uruchomić tę aplikację ponownie. Nie traktuj
pomyślnego potwierdzenia zatrzymania jako gwarancji, że port lub tożsamość
obciążenia pozostaną wolne dla zamiennika.
`stack stop` zapisuje trwałą intencję dla **całego stosu**; nie zastępuje
wykluczenia jednej aplikacji, podczas gdy sąsiednie aplikacje pozostają aktywne.
[Kontrakt właściciela o ograniczonym zakresie](./backend-handoff.md#owner-compatibility)
zapewnia zabezpieczenie niższego poziomu, ale publiczny cykl życia pojedynczej
aplikacji nie udostępnia jeszcze tej gwarancji.

## Informacje {#information}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron list` (alias `ls`) | Jeden wiersz na aplikację, następnie po jednym na każdy proces topologii |
| `omnitron status` | Przegląd całego demona (aplikacje, czas działania, lider, infrastruktura) |
| `omnitron config [--json]` | Wypisuje wynikową konfigurację ekosystemu |
| `omnitron init [--force]` | Zapisuje szablon startowy w bieżącym katalogu. Nadpisanie istniejącej konfiguracji wymaga potwierdzenia lub jawnego `--force`. |
| `omnitron init --existing --check` | Wyświetla podgląd deklaracji frameworków i konfiguracji dla istniejącego pakietu lub przestrzeni roboczej. |
| `omnitron init --existing` | Zapisuje pustą konfigurację aplikacji i stosu gotową do rejestracji. |

Anulowanie monitu o nadpisanie za pomocą Ctrl+C zachowuje istniejącą konfigurację i kończy działanie z kodem `130`. Zastąpienie w trybie nieinteraktywnym wymaga `--force`. Od wersji Omnitron 0.4.15 flagi `--automation`, `--database` i `--service` wybierają niezależne możliwości dla nowego [szablonu startowego projektu](./projects.md#choose-a-project). W przypadku istniejących przestrzeni roboczych skorzystaj z [przewodnika rejestracji](./projects.md#bring-an-existing-project).

**Odczytywanie wierszy potomnych `omnitron list`.** Każdy wcięty wiersz to
jeden wpis topologii procesów aplikacji, a dwie z jego kolumn przekazują
informację, której nie odda pojedyncza liczba.

Wpis puli — taki, który deklaruje `instances > 1` — uruchamia kilka
procesów, a wiersz wypisuje PID jednego z nich, dlatego wypisuje również
liczbę aktywnych workerów: `transform (worker) ×2`. Gdy ta liczba odbiega
od deklaracji w topologii, jest wyświetlana na żółto jako `×1/2`;
`doctor` zgłasza tę samą rozbieżność jako wynik diagnostyki.

Kolumna `RST` wyświetla `-`, a nie `0`, gdy nic nie zlicza restartów danego
wiersza. Nadzorca prowadzi licznik restartów dla każdego procesu potomnego,
a pula nie jest procesem potomnym nadzorcy, więc dla wiersza puli rzetelną
odpowiedzią jest to, że restarty nie są śledzone. Wartość `0` sprawiłaby, że
„nigdy nie restartowano” i „nie zliczono” wyglądałyby identycznie.

Kolumna `UPTIME` oznacza czas działania procesu, którego PID wypisano w danym
wierszu — nie całej aplikacji. Proces potomny zrestartowany godzinę temu w
aplikacji działającej od tygodnia pokaże jedną godzinę.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Polecenie korzysta z tych samych ograniczonych kolektorów co widok **System** w Console. Wskazany węzeł jest odpytywany przez uwierzytelnioną sieć mesh. Dane JSON zawierają cel, czas zbierania, kompletność oraz pełną migawkę. Sprawdź `snapshot.unanswered` pod kątem błędów poszczególnych kolektorów. Kod wyjścia 1 oznacza odczyt niedostępny, nieaktualny lub częściowy albo zegar hosta przesunięty zbyt daleko do przodu. Dane JSON nadal zawierają każdy udany pomiar.

Uruchomienie stosu również udostępnia swój wynik w formacie JSON. `outcome: "confirmed"` wymaga działającego stosu, wszystkich zgłoszonych aplikacji w stanie online oraz braku brakującej infrastruktury lub węzłów. Częściowa odpowiedź zawiera zasoby, których dotyczy problem, i ustawia kod wyjścia 1. Przekroczenie limitu czasu transportu pozostawia wynik niepotwierdzony. Przed powtórzeniem żądania sprawdź stos oraz historię wdrożeń.

## Monitorowanie {#monitoring}

Tryb rezydentny wykorzystuje niezależne usługi nadzorujące (guardian) dla właściciela i backendu. Zobacz [wymianę backendu](./backend-handoff.md#independent-os-supervision), aby poznać zasady przygotowania, odtwarzania po awarii, zakresu systemowego oraz granice obsługi awarii właściciela.

### `omnitron logs [app]` {#omnitron-logs-app}

Śledzenie logów. Pomiń `[app]`, aby odczytać własny log demona.

| Opcja | Działanie |
| ----- | --------- |
| `-f, --follow` | Przesyła strumieniowo nowe wpisy |
| `-n, --lines <N>` | Wyświetla ostatnie N wpisów (domyślnie `50`) |
| `-l, --level <lvl>` | Minimalny poziom ważności dla `trace`, `debug`, `info`, `warn`, `error` lub `fatal`. Użyj `unknown` albo poziomu zdefiniowanego przez aplikację, aby dopasować dokładnie. |
| `-g, --grep <pattern>` | Filtruje według wyrażenia regularnego treści komunikatu |
| `--file` | Odczytuje z plików logów (automatyczne przełączenie, gdy demon jest offline) |
| `--node <name-or-id>` | Odczytuje zreplikowane rekordy z jednego zdalnego węzła zapisanego w rejestrze; nigdy nie przełącza się na lokalne pliki |

Do diagnostyki produkcyjnej używaj pełnego uchwytu aplikacji:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

Opcja `--node` rozwiązuje nazwę węzła lub unikalny prefiks identyfikatora w
rejestrze i korzysta z tego samego kontraktu `OmnitronLogs.streamLogs` co
Console. Opcje `--node` i `--file` wzajemnie się wykluczają. Pomiń `--node`,
aby odczytać dane z maszyny lokalnej. Dane wyjściowe JSON zapisują źródło i
węzeł; pusty wynik nie dowodzi, że żadne żądanie nie wystąpiło.

### `omnitron monit` {#omnitron-monit}

Interaktywny panel terminalowy wyświetlający na żywo stan każdego procesu,
użycie CPU, pamięć RSS i liczniki restartów. Naciśnij `q`, aby wyjść;
odrzuca `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Złożony raport stanu zdrowia demona i aplikacji na podstawie wskaźników
`titan-health`. Pomiń `[app]`, aby uzyskać pełne podsumowanie demona;
obsługuje `--json` i kończy działanie z niezerowym kodem, gdy ogólny stan jest
pogorszony (degraded) lub nieprawidłowy (unhealthy).

### `omnitron metrics [app]` {#omnitron-metrics-app}

Migawka bieżącego użycia CPU, pamięci, opóźnień, liczników RPC oraz
potwierdzenia zapisu metryk (`storage.status`). Obsługuje `--json`.

| Opcja | Działanie |
| --- | --- |
| `--local-postgres-waits` | Sprawdza zagregowane oczekiwania i liczniki tabel przy użyciu lokalnego profilu PostgreSQL płaszczyzny sterowania |

### `omnitron telemetry reset` {#telemetry-reset}

Administratorzy mogą resetować metryki i logi operacyjne osobno w CLI lub w Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administratorzy mogą podejrzeć rozmiar wybranej historii za pomocą `--dry-run` (opcja domyślna). `--scope` przyjmuje wartości `metrics`, `logs` lub `both`. Flagi `--review` i `--receipt` wymagają identyfikatora UUID v4 zapisanego małymi literami i nie mogą być łączone ze sobą ani z `--dry-run`; zduplikowane flagi `--scope`, `--review` lub `--receipt` oraz nadmiarowe argumenty pozycyjne są odrzucane. Reset trwale usuwa tę historię dla wszystkich aplikacji w bazie danych PostgreSQL kontrolera (`public.metrics_samples` i/lub `public.logs`), w tym kopie zsynchronizowane. Rekordy audytu, potwierdzenia synchronizacji, pliki logów, kopie zapasowe i zdalne bazy danych pozostają nienaruszone. Po resecie mogą pojawić się wpisy z kolejki lub nowe wpisy.

Potwierdź jednorazowo za pomocą `--review <uuid>` w tej samej sesji i zakresie w ciągu dwóch minut. Błędy walidacji przed uruchomieniem zgłaszają `outcome: "not-started"`. Jeśli odpowiedź potwierdzenia zostanie utracona, CLI kończy działanie z kodem `1` i zwraca `{ scope, outcome: "unknown", receiptCommand }`; sprawdź `--receipt <uuid>` z tym samym zakresem, zamiast powtarzać reset.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Sprawdza stan zdrowia zgłaszany przez aplikację, zadeklarowaną gotowość oraz
dostępność HTTP/TCP. Działający proces lub odpowiedź HTTP 200 nie może przesłonić
nieudanego sprawdzenia aplikacji. Bez nazwy aplikacji obejmuje każdą lokalną
aplikację i zadeklarowaną infrastrukturę stosów.

Użyj `omnitron --json health-check [app]`, aby uzyskać ten sam ustrukturyzowany
raport. Zarówno tryb tekstowy, jak i JSON kończą działanie z kodem 1, gdy
dowolne sprawdzenie ma stan pogorszony (degraded) lub nieprawidłowy (unhealthy);
wyjście JSON zachowuje poszczególne sprawdzenia i ich przyczyny.

### `omnitron discover` {#omnitron-discover}

Skanuje lokalne kontenery Docker i hosty SSH zapisane w rejestrze przez
`OmnitronDiscovery.scanAll`, aby wykryć zarządzane przez Omnitron procesy i
kontenery, które nie są jeszcze śledzone w rejestrze. Przydatne przy
przejmowaniu istniejącej floty.

## Skalowanie {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Zmienia rozmiar jednej zadeklarowanej puli procesów w działającej aplikacji
bootstrapowej. Nazwa procesu jest wymagana; aplikacji klasycznych i procesów
typu singleton nie można skalować. Liczba musi być dodatnią bezpieczną liczbą
całkowitą. Stała pula przyjmuje wartość od 1 do skonfigurowanego
`maxInstances` (lub do zadeklarowanego rozmiaru, gdy nie skonfigurowano
maksimum). Pula automatyczna zachowuje zadeklarowany rozmiar początkowy jako
minimum i używa skonfigurowanego maksimum albo czterokrotności rozmiaru
początkowego, gdy go pominięto.

Zmienia to skład puli w czasie działania do momentu restartu. Nie przepisuje
konfiguracji aplikacji; restart przywraca zadeklarowany rozmiar, a skalowanie
automatyczne pozostaje aktywne. Wynik raportuje zaobserwowaną liczebność
wybranej puli. Dla agentów polecenie
`omnitron --json scale <app> <count> --process <name>` zwraca żądanie,
obserwację oraz `lifetime: "until-restart"`. Jeśli wysłane żądanie przekroczy
limit czasu lub jego wynik jest nieznany, sprawdź tę pulę przed ponowną próbą.

Właściciel musi ogłaszać `processPoolResize@1`. Starszy właściciel odrzuca
żądanie bez zmiany aplikacji. Aktualizacja samego backendu nie dodaje tej
możliwości do działającego właściciela.

## Diagnostyka {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Jeden przebieg po całej instalacji zgłaszający problemy wraz z
dowodami, które je identyfikują, oraz poleceniem naprawczym.

Polecenie odczytuje bazę danych bezpośrednio, zamiast przez demona,
ponieważ demon, któremu zniknął schemat, wciąż bez problemu odpowiada
na żądania RPC.

**Co sprawdza.** Pole `id` każdego wyniku zaczyna się od obszaru, z
którego pochodzi, więc poniższa tabela zawiera tę samą listę, którą
stosuje wyjście polecenia:

| Obszar | Zakres kontroli |
| ------ | --------------- |
| `daemon` | Czy odpowiada, jak szybko, czy niedawno uruchomił się ponownie, czy agreguje metryki |
| `app` | Zarządzane aplikacje i ich procesy podrzędne oraz porównanie portów, które deklarują, z portami, na których odpowiadają |
| `disk` | Wolne miejsce w systemie plików instancji oraz kondycja Linux RAID lub NVMe. [Sprawdź alert dotyczący pamięci masowej](./diagnostics.md#host-storage-health). |
| `infra` | Kontenery infrastruktury, ich kondycja, publikowane porty oraz kontenery odłączone od stosu |
| `db` | Osiągalność, tabele wymagane przez demona, oczekujące migracje oraz rozmiar i rozdęcie tabel `public.logs` i `public.metrics_samples` (w tym wiek najstarszego wiersza oraz wskazówka, aby wyświetlić podgląd poleceniem `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Pliki źródłowe nowsze niż wynik kompilacji, źródła nigdy niekompilowane oraz demon starszy niż uruchomiona kompilacja |
| `webapp` | Czy konsola jest serwowana i czy jej proxy dociera do demona |
| `logs` | Jeden komunikat dominujący wśród błędów dnia; dominacja powtórzeń, choć żaden pojedynczy komunikat nie przeważa; dwukrotnie zapisywane wiersze; operacja ponawiana bez limitu |
| `alerts` | Włączone reguły alertów, których wyrażenie nigdy nie może wyzwolić alertu |
| `metrics` | Czy w ogóle napływają jakiekolwiek odczyty CPU lub pamięci |
| `project` | Konfiguracja każdego zapisanego projektu, odczytywana z pliku zamiast z demona |
| `auth` | Które metody RPC odpowiadają bez poświadczeń i czy demon jest osiągalny spoza tego hosta |
| `doctor` | Sprawdzenie, które samo zakończyło się błędem, aby żadna luka nie pozostała niewidoczna |

| Opcja | Działanie |
| ----- | --------- |
| `--json` | Wyjście w formacie czytelnym maszynowo (patrz niżej) |

Kod wyjścia wynosi `1`, gdy dowolny wynik ma poziom ważności `error`,
dzięki czemu polecenie może działać jako bramka CI.

**Co oznacza „nie znaleziono problemów”.** Sprawdzenie, którego nie
można uruchomić, jest zgłaszane osobno względem sprawdzenia, które
się wykonało i niczego nie znalazło:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Nieosiągalna baza danych unieruchamia pięć sprawdzeń, a nieodpowiadający
demon — siedem. Bez tej sekcji cicha luka i czysty wynik wyglądają
identycznie, choć kierują operatora w przeciwne strony.

W trybie `--json` to samo rozróżnienie wyrażają dwa pola:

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

`ok` oznacza „niczego nie znaleziono”, a `complete` — „wszystko
zostało sprawdzone”. Bramka odczytująca wyłącznie `ok` nie odróżni
zdrowej instalacji od niesprawdzonej.

Wyniki mają stabilne pole `id` — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` itd. Wpis `skipped` podaje identyfikator,
pod którym dane sprawdzenie zgłosiłoby wynik, albo `prefix.*`, gdy
jedno sprawdzenie zgłasza kilka identyfikatorów.

Warto znać `project.config-unloadable`, zanim będzie potrzebne: demon
odmawia uruchomienia z konfiguracją, której nie może wczytać, zamiast
startować bez aplikacji, więc ten wynik odpowiada temu, co pokazałoby
nieudane polecenie `omnitron up` w katalogu tego projektu. Sprawdzenie
odczytuje pliki zamiast odpytywać demona, ponieważ demon trzymający
konfigurację wczytaną wiele godzin wcześniej nie wykryje późniejszej
edycji pliku.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Szczegółowa diagnostyka aplikacji — udostępniane usługi, podział
zużycia pamięci i oczekujące żądania.

| Opcja | Działanie |
| ----- | --------- |
| `--graph` | Renderuj aktywny graf zależności DI zamiast informacji o pamięci i usługach |
| `--format <mermaid|dot|json>` | Format grafu (domyślnie `mermaid`) |
| `--focus <token>` | Ogranicz graf do jednego tokenu i jego domknięcia |
| `--direction <ancestors|descendants|both>` | Kierunek domknięcia (domyślnie `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Wywołaj metodę RPC na zarządzanej aplikacji:

```bash
omnitron exec api users findById u_42
```

Argumenty są parsowane jako JSON, jeśli przypominają JSON, a w
przeciwnym razie jako ciągi tekstowe.

### `omnitron env <app>` {#omnitron-env-app}

Wyświetl wynikowe zmienne środowiskowe aplikacji (po połączeniu nadpisań
projektu, stosu i samej aplikacji) z domyślnie zamaskowanymi wartościami
sekretów. Obsługuje flagę `--json`.

| Opcja | Działanie |
| ----- | --------- |
| `--reveal` | Pokaż wartości sekretów jawnym tekstem (tylko `admin`; wywołuje `OmnitronDaemon.revealEnv` i zapisuje wpis w dzienniku audytu) |

## Zdalne demony {#remote-daemons}

Stosuj te same [sprawdzenia ról i procesów](#check-a-running-node) dla węzłów lokalnych i zdalnych.

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Dodaj zdalny węzeł (domyślny port `9700`) |
| `omnitron remote remove <alias>` | Usuń zdalny węzeł z listy |
| `omnitron remote list` | Wyświetl listę zapisanych zdalnych węzłów |
| `omnitron remote status <alias>` | Sprawdź działające role, obserwacje właściciela i procesy aplikacji |

## Operacje na flocie {#fleet-operations}

Agreguj dane ze wszystkich zdalnych węzłów (oraz lokalnego demona).

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron fleet status` | Status całej floty |
| `omnitron fleet health` | Kondycja całej floty |
| `omnitron fleet metrics` | Zagregowane metryki dla całej floty |

W przypadku zapisanego systemu Linux postępuj zgodnie z opisem [dostarczania i przełączania](./cluster.md#linux-system-delivery).
W sprawie zasobów aplikacji zobacz [przygotowanie i publikację bramy](./releases.md#prepare-gateway).

## Klaster (wybór lidera) {#cluster-leader-election}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron cluster status` | Potwierdzone uprawnienie (authority), przyczyna, aktualność dzierżawy, epoka oraz operacje z barierą odbiorcy. Obsługuje `--json` |
| `omnitron cluster step-down` | Zwolnij bieżącą dzierżawę jako administrator |

Operacje klastrowe wymagają ustawienia `cluster.enabled: true` w
konfiguracji demona.

## Sekrety (szyfrowane w spoczynku) {#secrets-encrypted-at-rest}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron secret set <key>` | Zapisz sekret przy użyciu ukrytego wprowadzania w terminalu lub przez stdin |
| `omnitron secret set <key> --stdin` | Jawne wejście ze stdin na potrzeby automatyzacji |
| `omnitron secret get <key>` | Odczytaj odszyfrowany sekret |
| `omnitron secret list` | Wyświetl listę wszystkich kluczy (wartości pozostają ukryte) |
| `omnitron secret delete <key>` | Usuń sekret |

Demon przechowuje zaszyfrowaną kopertę w swoim magazynie stanu SQLite; dawny
plik `~/.omnitron/secrets.enc` pełni rolę starszego źródła migracji. Działający
demon jest jedynym właścicielem zapisów do sejfu. Odrzucony zapis RPC nigdy nie
wywołuje awaryjnej zmiany jego plików.

Pomiń wartość, aby wprowadzić ją bez echa w terminalu, albo przekaż ją z
bezpiecznego źródła na stdin. Dane wejściowe są ograniczone do 64 KiB; jedno
końcowe zakończenie linii LF lub CRLF jest usuwane. Puste dane wejściowe oraz
sprzeczne źródła (argument pozycyjny i `--stdin`) są odrzucane. Wartości
pozycyjne pozostają obsługiwane, lecz emitują ostrzeżenie, ponieważ historia
powłoki i argumenty procesu mogą je ujawnić. Polecenie `secret get` celowo
wypisuje wartość; używaj go tylko wtedy, gdy takie wyjście jest zamierzone.

Przechowuj referencje w konfiguracji projektu, na przykład
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referencje
ograniczają, która aplikacja otrzyma daną wartość. Nie umieszczaj poświadczeń
w plikach źródłowych, pakietach frontendowych ani argumentach poleceń.
Szyfrowanie w spoczynku nie znosi potrzeby ochrony hasła do sejfu, kopii
zapasowych stanu oraz konta hosta.

Zdalne wdrażanie przesyła wynikową konfigurację oraz środowisko migracji przez
kanał SSH stdin narzędzia Xec zamiast osadzać poświadczenia w argumentach
poleceń. Istniejąca dzierżawa wdrożeniowa wciąż zabezpiecza te operacje.
Konfiguracja węzła jest materializowana w prywatnych plikach (0600), dzięki
czemu aplikacje mogą uruchamiać się ponownie niezależnie od kontrolera;
administrator danego hosta może ją odczytać. Wyjście migracji przechodzi przez
wspólny mechanizm maskowania diagnostycznego, ale aplikacje nadal muszą unikać
wypisywania samych wartości sekretów. Nieudane lub przerwane migracje nie są
automatycznie ponawiane: sprawdź ich dziennik przed podjęciem decyzji o
ponownym uruchomieniu.

## Wdrażanie {#deployment}

### Wdrażanie projektu — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` wykonuje albo zdefiniowany jednoetapowy potok
wdrażania (weryfikowany względem `OMNITRON_DEPLOYMENT_TARGET` — zobacz
[Zweryfikuj potwierdzenie wdrożenia](./releases.md#deployment-target)), albo
natywną, zatwierdzoną podmianę niezmiennego wydania:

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

Zbudowane wydanie można też wdrożyć lub cofnąć bezpośrednio poleceniem
`omnitron stack start <project> <stack> --release <id>`. Powrót do poprzedniego
wydania korzysta z tego samego zatwierdzonego przepływu z wcześniejszym
identyfikatorem. W przypadku stosu lokalnego zobacz
[Przypnij lokalny stos](./releases.md#pin-a-local-stack).

Polecenia `omnitron deploy app` i `omnitron rollback` zachowano wyłącznie jako
odmowy wykonania: kończą się niezerowym kodem wyjścia bez modyfikowania
aplikacji, ponieważ ich dawna ścieżka dla pojedynczej aplikacji nie potrafiła
ani zainstalować żądanej wersji, ani przywrócić wcześniejszego artefaktu.
Odpowiadające im mutacje RPC również odrzucają żądanie przed wprowadzeniem
zmian w bazie danych lub procesach.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Zbuduj artefakt aplikacji bez jego wysyłania ani uruchamiania. Aby zbudować
wydanie wraz z commitami źródłowymi, manifestami i bramkami, użyj polecenia
`omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Wyświetl adresy onion usług ukrytych Tor dla każdego kontenera Tor na tej
maszynie albo zawęź wynik do jednego `[project]` i `[stack]`. Obsługuje
globalną flagę `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktura {#infrastructure}

Zarządzaj kontenerami infrastruktury (Postgres / Redis / MinIO /
własne) tworzonymi na podstawie pola `omnitronConfig.infrastructure`
każdej aplikacji.

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron infra up` | Przygotuj i uruchom wszystkie usługi infrastruktury |
| `omnitron infra down` | Usuń kontenery należące do bieżącej konfiguracji samodzielnej i zachowaj ich wolumeny. Starsza opcja `--volumes` jest odrzucana. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Sprawdź ten host albo odszukaj zapisany stos i wyświetl jego lokalne kontenery lub zdalne obserwacje z poszczególnych węzłów. [Odczyt inwentarza](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Wyświetl logi jednej lub wszystkich usług infrastruktury |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwórz powłokę PostgreSQL lokalnego stosu albo uruchom pojedyncze zapytanie SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwórz powłokę Redis lokalnego stosu albo wykonaj polecenie Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Z flagą `--stack` przejrzyj (`--dry-run`), wykonaj (`--review` + `--request-id` po zatrzymaniu aplikacji z `--keep-infrastructure`) albo sprawdź (`--status`) migracje za pośrednictwem przypisanego właściciela stosu (`OmnitronProject`). Bez `--stack` w samodzielnym ekosystemie uruchom skrypty `pnpm run migrate` w przestrzeni roboczej w kolejności zależności. Zobacz [Migracje bazy danych](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Odtwórz należące do konfiguracji kontenery z użyciem ich istniejących wolumenów. |

Bezpośrednie mutacje infrastruktury wymagają instalacji samodzielnej. W przypadku projektów deklarujących nazwane stosy korzystaj z cyklu życia projektu i stosu do tworzenia lub usuwania kontenerów. Przyłączony węzeł wymaga dopuszczenia przez protokół cyklu życia klastra. Bezpośrednie operacje na kontenerach weryfikują własność i przed usunięciem używają zaobserwowanego identyfikatora Docker ID.

## Potoki (automatyzacja Xec) {#pipelines-xec-automation}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron pipeline check <file>` | Waliduj definicję JSON i jej graf zależności w trybie offline |
| `omnitron pipeline list` | Wyświetl listę wszystkich potoków |
| `omnitron pipeline show <id>` | Sprawdź jedną definicję i jej bieżącą rewizję |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Utwórz definicję JSON albo zastąp jej przejrzaną rewizję bez nadpisywania współbieżnych zmian |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Zapisz trwale stabilne, przejrzane żądanie bez jego wykonywania |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Przejmij i uruchom przygotowane żądanie jednorazowo |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Kontynuuj przejrzany punkt kontrolny bez ponownego wykonywania ukończonej pracy |
| `omnitron pipeline reconcile <runId>` | Sprawdź zdalne potwierdzenia uruchomienia bez zlecania nowych prac |
| `omnitron pipeline run <id> [--params-file <file>]` | Odczytaj bieżącą rewizję i przekaż ją do wykonania |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Sprawdź kroki, próby, status, zachowane dane wyjściowe oraz opcjonalną weryfikację potwierdzenia powłoki |
| `omnitron pipeline cancel <runId>` | Zażądaj anulowania i zaczekaj na zakończenie nadzorowanego wykonania |

Wszystkie metody RPC potoków wymagają uprawnienia `admin`. Parametry są danymi, a nie podstawieniami w kodzie źródłowym. Nieudane, anulowane i przerwane uruchomienia zwracają niezerowy kod wyjścia polecenia statusu. Zobacz [Automatyzacja Xec](./automation.md), aby poznać definicje, limity i zachowanie podczas odzyskiwania.

## Kopie zapasowe {#backups}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron backup create [database]` | Utwórz kopię zapasową jednej bazy danych albo, bez argumentu, każdej lokalnie udostępnionej bazy danych stosu |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Zarchiwizuj bieżącą zawartość obiektów z jednego bucketu |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Zarchiwizuj tożsamość onion jednego stosu |
| `omnitron backup full` | Przejdź przez bazy danych stosów, zadeklarowane buckety MinIO, klucze Tor oraz stan demona na tym hoście |
| `omnitron backup list` | Wyświetl kopie zapasowe wraz z ich ID, stosem, celem i bucketem |
| `omnitron backup restore <id>` | Przywróć do zapisanego źródła |
| `omnitron backup schedule <target> <cron>` | Zaplanuj jedną bazę danych, wszystkie bazy (`all`) albo przebieg `full` |
| `omnitron backup schedules` | Pokaż skonfigurowane harmonogramy, ich ostatni wynik i następne uruchomienie |
| `omnitron backup unschedule <target>` | Usuń harmonogram |

Aby pominąć jedną lokalną bazę danych w cyklicznym przebiegu `all` lub `full`, skonfiguruj
[wykluczenie zaplanowanej bazy danych](./configuration.md#scheduled-database-exclusions)
na demonie, który jest właścicielem jej harmonogramu. Polecenie `omnitron backup schedules` wskazuje
bazy danych dostępne wyłącznie do ręcznego tworzenia kopii zapasowych. Jego wyjście JSON zawiera załadowaną listę
`scheduledDatabaseExclusions` oraz pole `excludedDatabases` dla każdego przebiegu. Ręczne wykonanie
`omnitron backup create catalog/dev/cache` nadal tworzy kopię wybranej bazy danych.

Dla kopii zapasowych zasobów podawaj jawnie projekt i stos. Infrastruktura zachowana
na czas zatrzymania procesów zapisujących aplikacji pozostaje osiągalna. Demon weryfikuje
własność kontenera i używa jego niezmiennego ID. Indeks archiwów zapisuje
projekt, stos i bucket; przywracanie odrzuca niedostępne źródło zamiast
wybierać inny stos. Starsze archiwa bez metadanych źródła wymagają dokładnie
jednego kwalifikującego się lokalnego celu. Starsze archiwa obiektów odnoszą się do bucketu `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Tworzenie i przywracanie wymagają uprawnień administratora. Klienci CLI i Console współdzielą
kontrakt Netron `OmnitronBackups`; metoda `createArtifactBackup` przyjmuje
`{ project, stack, kind: 'storage-objects', bucket }` albo
`{ project, stack, kind: 'tor-keys' }`.

Przebieg `full` raportuje każdy cel niezależnie, w tym wykazy niezadeklarowanych bucketów
oraz błędy. Obejmuje on zasoby udostępnione na demonie odbierającym żądanie;
nie kontaktuje się automatycznie ze zdalnymi demonami. Wykaz bucketów MinIO pochodzi
z zadeklarowanej listy `buckets` stosu. Jawna archiwizacja artefaktu może wskazać inny
bucket w tej samej udostępnionej usłudze.

Zawartość obiektów jest przesyłana strumieniowo przez współdzielony potok kopii zapasowych z ograniczoną współbieżnością.
Każda operacja posiada własny, prywatny katalog poświadczeń; poświadczenia nie pojawiają się w
argumentach poleceń na hoście. Migawka jest publikowana dopiero po zakończeniu transferu i walidacji
archiwum. Zmiany wykazu obiektów w trakcie kopiowania, nieobsługiwane nazwy obiektów oraz nazwy
kolidujące w przenośnym systemie plików powodują jawny błąd.

Te archiwa obiektów zachowują bieżące bajty, bez historii wersji S3, polityk,
metadanych obiektów ani tagów. Pełny przebieg nie jest atomową migawką w skali wielu usług.
Gdy wymagana jest spójność aplikacji, zatrzymaj procesy zapisujące. Przywracanie nadpisuje
zarchiwizowane klucze, pozostawia pozostałe klucze nienaruszone i wymaga istniejącego bucketu. Jeśli przywracanie
zostanie przerwane, uzgodnij stan miejsca docelowego przed wznowieniem zapisów.

Zrzuty baz danych korzystają z prywatnego pliku tymczasowego i jednego limitu czasu dla lokalnego procesu,
kompresji, zapisów do pliku oraz publikacji. Domyślny limit czasu transferu bazy danych wynosi
30 minut na zrzut lub przywracanie. Konfiguruje się go na każdym demonie, zgodnie z opisem w sekcji
[Polityka kopii zapasowych baz danych](./configuration.md#database-backup-policy). Plik docelowy
jest tworzony na wyłączność; istniejący plik nigdy nie jest nadpisywany. Zawartość pliku oraz
katalog nadrzędny są synchronizowane przed potwierdzeniem udanej publikacji. Jeśli publikacji
lub indeksowania nie można potwierdzić, gotowy plik docelowy zostaje zachowany, a błąd
podaje nazwę pliku i opisuje niepewność. Sprawdź tę ścieżkę oraz indeks kopii zapasowych przed
powtórzeniem operacji.

Historyczne wpisy `.meta.json` są usuwane dopiero wtedy, gdy indeks SQLite trwale
potwierdzi tę samą tożsamość i metadane. Błąd bazy danych, kolidujący wpis lub
nieudane usunięcie pliku powodują zachowanie źródła do późniejszej ponownej próby. Chroni to indeks;
nie weryfikuje natomiast, czy archiwum pozwala przywrócić dane swojej aplikacji.

Nieudane żądania, częściowe archiwizacje oraz pusty przebieg archiwizacji zwracają niezerowy
kod wyjścia CLI. Operacje przywracania i zmiany harmonogramów wymagają pozytywnego potwierdzenia.
Polecenia odczytu odróżniają brak danych diagnostycznych od pustego indeksu i nadal
pokazują nieobjęte stosy, gdy nie istnieją żadne kopie zapasowe ani harmonogramy. Poprzednio nieudany
zaplanowany przebieg pozostaje ostrzeżeniem w skądinąd udanym zapytaniu o status.

Polecenie `omnitron backup schedules` raportuje efektywny limit czasu transferu bazy danych obok
harmonogramów i ich ostatnich wyników; opcja `--json` zwraca te same dane diagnostyczne.
Przekroczony limit czasu oznacza nieudaną operację, nigdy udaną częściową kopię zapasową.
Przywracanie PostgreSQL ignoruje osobiste pliki startowe `psql` i zatrzymuje się na pierwszym błędzie
SQL. Ani błąd SQL, ani przekroczenie czasu nie wycofuje instrukcji już zastosowanych w
celu: przywracanie nie jest jedną transakcją. Pozostaw procesy zapisujące zatrzymane i
sprawdź miejsce docelowe przed podjęciem decyzji o ponownym przywracaniu lub odzyskiwaniu
w inny sposób.

Zakończenie działania lokalnego klienta Docker nie dowodzi, że jego polecenie wewnątrz kontenera się
zatrzymało. Potok raportuje nierozstrzygnięte czyszczenie zamiast twierdzić, że proces się zakończył.
Limit czasu bazy danych dotyczy każdego zrzutu lub przywracania PostgreSQL na tym demonie;
transfery S3 i archiwa Tor mają osobne limity. Nadpisywanie limitów dla poszczególnych baz danych oraz
zweryfikowane kończenie poleceń exec wewnątrz kontenera nie zostały zaimplementowane.

### Inspekcja i uzgadnianie jednej operacji {#backup-operation-recovery}

**Dostępne od wersji Omnitron 0.4.13.** Te polecenia udostępniają istniejący
kontrakt operacji `OmnitronBackups`. Korzystają z tych samych potwierdzeń co kontroler;
nie istnieje oddzielny wykaz zadań CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

Polecenie `omnitron backup operations` wyświetla nieukończone próby tworzenia i przywracania kopii zapasowych. Z pełnym identyfikatorem UUID
odczytuje tę próbę, w tym jej historię stanów końcowych. Inspekcja jest operacją tylko do odczytu.
Anulowanie i uzgadnianie wymagają uprawnień administratora oraz dokładnej rewizji,
która została sprawdzona. Nieaktualna rewizja kończy się błędem bez pobierania nowszej i
ponawiania akcji.

Operacja `reconcile` obserwuje to samo wykonanie; nigdy nie powtarza zrzutu ani przywracania.
Operacja `cancel` prosi właściciela o zatrzymanie tej próby i oczekuje na ograniczone czasowo potwierdzenie.
Udane uzgodnienie może zwrócić **nieudaną** kopię zapasową: oznacza to potwierdzenie zatrzymania
jej wykonania, a nie utworzenie archiwum. Nieukończony lub nieznany
wynik zwraca niezerowy kod wyjścia oraz kod `BACKUP_OUTCOME_UNCONFIRMED` wraz z pełnym
potwierdzeniem w błędzie JSON. Nieprzejrzana próba zachowuje swoją rezerwację zasobu. Żadne z tych poleceń nie promuje
niekompletnego archiwum ani nie wymyśla identyfikatora kontenera, gdy jego utworzenie nie zostało potwierdzone.

W backendzie zbudowanym z rewizją `982499fb` transfer bazy danych po przekroczeniu limitu czasu zwraca
kod `BACKUP_DEADLINE_EXCEEDED`. Przed podjęciem działań odczytaj jego pole `state`. Potwierdzenie ze stanem `failed`
dowodzi zakończenia wykonania. Potwierdzenie ze stanem `unknown` oznacza, że limit czasu
upłynął, a wykonanie nadal wymaga uzgodnienia. Identyfikator UUID operacji łączy
potwierdzenie z komunikatem diagnostycznym demona zawierającym fazę transferu i rozmiar archiwum w
bajtach. We wcześniejszych kompilacjach sprawdź pasujący zaplanowany przebieg lub błąd demona,
gdy potwierdzenie zgłasza jedynie `BACKUP_FAILED`.

### Przegląd nieznanej kopii zapasowej {#backup-unknown-review}

**Dostępne od wersji Omnitron 0.4.13.** Gdy uzgodnienie przez wykonawcę nie może ustalić
wyniku kopii zapasowej bazy danych, administrator może użyć polecenia `omnitron backup acknowledge`,
aby zezwolić na wykonanie nowej kopii bez twierdzenia, że poprzednia zakończyła się sukcesem, błędem albo została zatrzymana:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Polecenie zapisuje uwierzytelnionego aktora, powód, znacznik czasu i przejrzaną
rewizję w oryginalnym potwierdzeniu. Jego stan pozostaje `unknown`; nie ma
dowodu ukończenia ani poświadczonego archiwum. Istniejące archiwa oraz nierozstrzygnięte pliki
tymczasowe pozostają nienaruszone. Stary identyfikator operacji nie może zostać uruchomiony ponownie. **Nowy** identyfikator kopii zapasowej może
przejąć bazę danych, podczas gdy przywracanie i inne operacje wpływające na ten zasób pozostają zablokowane,
dopóki natywne uzgodnienie nie potwierdzi, że stare wykonanie zostało zatrzymane albo nie istnieje.
Kontroler odmawia przeglądu, dopóki nadal jest właścicielem próby lub przygotowuje
przekazanie środowiska uruchomieniowego. Polecenie `backup operations` nadal wyświetla przejrzane nieznane próby.

Zerowy kod wyjścia potwierdza jedynie, że przegląd został zatwierdzony. Po przerwanej
odpowiedzi sprawdź oryginalne potwierdzenie zamiast powtarzać decyzję z
nowszą rewizją. Anulowanie i uzgadnianie zachowują własne mechanizmy sprawdzania wyniku.

W przypadku kontrolera starszego niż to RPC opcja `--offline` korzysta z tego samego dziennika operacji.
Wymaga zatrzymania wszystkich zarządzanych usług w zwykłym cyklu życia, czystego
zamknięcia zapisanego właściciela oraz natywnych dowodów dotyczących procesów, a także wybranego środowiska uruchomieniowego
obsługującego przegląd kopii zapasowych. Polecenie **nie** zatrzymuje usług samodzielnie. Przygotuj
okno serwisowe i plan wycofania przed użyciem tej ścieżki; standardowe polecenie online
nie wymaga zatrzymywania na kontrolerze obsługującym tę funkcję.

Po zapisaniu przeglądu wybór środowiska uruchomieniowego, wymiana backendu i odzyskiwanie
odrzucają kontroler, który nie potrafi zachować jego historii oraz ograniczenia przywracania.
Wycofanie musi zachować zgodny backend, nawet jeśli wydania aplikacji albo
właściciel wykonania wrócą do swoich poprzednich wersji. Jest to decyzja o dopuszczeniu,
a nie naprawa brakującego potwierdzenia wykonania.

Harmonogramy przetrwają restart demona; nie uruchamiają się jednak, gdy demon jest wyłączony.
Aktywna archiwizacja, przywracanie oraz zaplanowana retencja blokują przekazanie backendu. Przygotowanie
wstrzymuje przyjmowanie zadań z harmonogramu, a przerwane przekazanie ponownie uzbraja zapisane harmonogramy.

Omnitron 0.4.9 stosuje mechanizm fencing również dla jawnych operacji `OmnitronBackups.deleteBackup`.
Usuwanie archiwów jest asynchroniczne, dzięki czemu kasowanie dużych plików nie zatrzymuje
RPC ani sygnałów żywotności. Przywracanie i usuwanie jednego archiwum są wykonywane sekwencyjnie; niezależne
archiwa pozostają niezależne. Usunięcie jest potwierdzane dopiero po usunięciu jego plików oraz
wpisu w indeksie. W razie błędu sprawdź zgłoszone ID przed ponowną próbą:
plików może już nie być, podczas gdy indeks zachowuje nieukończone czyszczenie.
Wyświetlanie listy nigdy nie kończy tego usuwania niejawnie.

## Kubernetes {#kubernetes}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Wyświetl pody Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Przeskaluj deployment |

## Węzły (maszyny infrastrukturalne) {#nodes-infrastructure-machines}

Dodawaj maszyny fizyczne lub wirtualne do operacji na flocie oraz
zdalnych wdrożeń. W przeciwieństwie do `remote daemons` węzły są celami SSH,
na których demon może działać, ale nie musi.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Zapisane węzły i ostatnio zaobserwowany stan łączności. `--json` zwraca pełne identyfikatory w `data.nodes`. |
| `omnitron node add ...` | Dodaj węzeł (zob. flagi poniżej) |
| `omnitron node update <id> ...` | Zaktualizuj węzeł |
| `omnitron node remove <id>` (alias `rm`) | Usuń węzeł |
| `omnitron node check [id]` | Sprawdzenie łączności (wszystkie węzły, jeśli pominięto) |
| `omnitron node ssh-keys` | Lista dostępnych kluczy SSH z `~/.ssh/` |
| `omnitron node reconcile <node>` | Sprawdź historyczne niezweryfikowane metryki; tylko dla administratora |
| `omnitron node alert-drill <node> [--reconnect]` | Zakolejkuj i zweryfikuj [oznaczony incydent testowy](./observability.md#alert-drill) z jednego dołączonego workera. Wymaga uprawnień administratora. |

Do automatyzacji floty użyj polecenia `omnitron --json node list`. Każdy węzeł zawiera pełny identyfikator, endpointy, środowisko uruchomieniowe, tagi oraz najnowszy status. Wartość null oznacza, że kontroler nie ma jeszcze żadnej obserwacji. To samo polecenie działa również ze starszymi kontrolerami.

Narzędzia przeglądarkowe i CLI interpretujące surowe wyniki sprawdzania węzłów mogą
importować `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` oraz typy `OmnitronCheck` /
`OmnitronFinding` z `@omnitron-dev/omnitron/node-check`. Moduł ten klasyfikuje
każdą obserwację jako `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
dzięki czemu przekroczenia czasu oczekiwania SSH lub niepoprawnie sformatowane wyjście nigdy nie są błędnie odczytywane jako `not-installed` ani
`not-running`.

W przypadku uwierzytelniania kluczem SSH baza węzłów przechowuje odwołanie do pliku lub zaszyfrowany klucz prywatny. Podczas odczytu lub edycji węzła dla klucza osadzonego wyświetlana jest opcja **Keep stored key** (zachowaj zapisany klucz). Zmiana hosta, portu lub konta SSH węzła wymaga jawnego wyboru poświadczeń. Istniejące klucze osadzone są przenoszone do sejfu podczas uruchamiania. Jeśli sejf jest niedostępny, oryginalne poświadczenie jest zachowywane na potrzeby odzyskiwania, a kontroler zgłasza oczekującą migrację.

Polecenie `node reconcile` działa w trybie tylko do odczytu, chyba że podano flagę `--restore`. Porównuje ono zachowane
próbki źródłowe z danymi w PostgreSQL na podstawie oryginalnego znacznika czasu, wartości i znormalizowanych
etykiet. Pasujące próbki są ponownie wykorzystywane; brakujące próbki są odtwarzane w ramach trwałej transakcji
zapisu Titan. Źródło akceptuje dowód dopiero po zatwierdzeniu tej transakcji.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

Flaga `--pages` ma wartość domyślną `1` i przyjmuje zakres `1..2000`; jedna strona zawiera maksymalnie 256 wpisów
i 2 MiB. Wyjście JSON zawiera liczniki, nierozwiązane wiersze źródłowe oraz obiekt `continuation`.
Wznów przetwarzanie dla jego pól `after`, `through` i `epoch`, używając flag `--after`, `--through` i
`--epoch`. Po nieudanym potwierdzeniu ponów próbę z tym samym kursorem. Powtórzenie
ukończonej naprawy nie tworzy nowych próbek.

Źródło musi obsługiwać protokół uzgadniania. Starszy węzeł bez
niezweryfikowanych wpisów odpowiada operacją bez efektu (no-op). Dla starszego węzła z brakami przygotuj
kompatybilną aktualizację lub zrecenzowany worker serwisowy; polecenie nie uruchamia po cichu
kodu przez SSH. Zobacz [uzgadnianie historyczne](./cluster.md#reconcile-historical-metric-receipts).

### Flagi `omnitron node add` {#omnitron-node-add-flags}

| Flaga | Wymagana | Domyślnie |
| ---- | -------- | ------- |
| `--name <name>` | tak | — |
| `--host <host>` | tak | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (lub `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Ukryty monit w terminalu lub odczyt z potoku |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Przy użyciu `--ssh-secret-stdin` interaktywny terminal wyświetla zamaskowany monit: **Enter**
zatwierdza hasło lub frazę hasła klucza, a **Ctrl+C** anuluje operację bez modyfikacji węzła.
Potok jest odczytywany do EOF; jeden końcowy znak końca linii (LF/CRLF) jest usuwany, a spacje zostają zachowane.
Dane wejściowe są ograniczone do 64 KiB. Sekrety nigdy nie są przekazywane jako argumenty wiersza poleceń.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

W poleceniu `node update` sekret dotyczy skonfigurowanej metody uwierzytelniania węzła, chyba że
flaga `--ssh-auth` jawnie ją zmienia. Dzięki temu istniejący węzeł uwierzytelniany kluczem otrzymuje frazę hasła
klucza bez konieczności powtarzania `--ssh-auth key`.

## Aplikacja webowa (interfejs Console) {#webapp-console-ui}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron webapp build` | Zbuduj pakiet React + Vite |
| `omnitron webapp start [-f]` | Uruchom Console i włącz autostart; `-f, --force` jawnie zastępuje kontener należący do tej instancji |
| `omnitron webapp stop` | Zatrzymaj Console tej instancji i wyłącz autostart |
| `omnitron webapp status` | Odczytaj stan kontenera i opublikowany adres |
| `omnitron webapp open` | Otwórz Console, w razie potrzeby uruchamiając ją tymczasowo bez zmiany autostartu |

Omnitron 0.4.13 zapewnia jeden cykl życia Console dla CLI i demona. Polecenie start korzysta
z lokalnego gniazda administratora demona obsługującego instancję oraz jego skonfigurowanych portów i
polityki publikacji. Polecenia status i stop sprawdzają Docker niezależnie, więc awaria
backendu nie uniemożliwia zatrzymania jego Console. Aktywna zrecenzowana aktualizacja środowiska uruchomieniowego
rezerwuje zmiany w Console, dopóki jej potwierdzenie nie osiągnie stanu końcowego.
Te lokalne operacje cyklu życia wykorzystują natywne blokady macOS/Linux.

Wszystkie pięć poleceń obsługuje globalną flagę `--json`. Wyjście budowania zawiera `distPath` i
`durationMs`; wyjście podprocesu budującego jest przechwytywane. Start zwraca zaobserwowane
pola `running`, `healthy`, `port`, `url` i `autoStart`; stop zwraca `stopped` i
`autoStart`. Wartość null w polu `autoStart` oznacza, że nie istniała zapisana konfiguracja demona do
zaktualizowania. Open czeka na uruchomienie przeglądarki systemowej i zwraca `browserOpened`
oraz informację, czy wcześniej uruchomiło Console.

Błędy cyklu życia rozróżniają `outcome: "not-started"` (na przykład gdy brakuje
demona), `"unknown"` (operacja na kontenerze nie powiodła się i mogła wprowadzić częściowe
zmiany) oraz `"applied"` (akcja na Console zakończyła się powodzeniem, ale kolejny krok,
taki jak otwarcie przeglądarki systemowej, nie powiódł się). Wynik applied
nie jest wycofaniem (rollback). Przed ponowną próbą sprawdź `omnitron --json webapp status`.


## Baza wiedzy (MCP) {#knowledge-base-mcp}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron kb mcp` | Uruchom serwer MCP stdio dla asystentów AI |
| `omnitron kb index [--full] [--watch]` | Przeindeksuj bazę wiedzy |
| `omnitron kb status` | Stan zdrowia i statystyki indeksu bazy wiedzy |
| `omnitron kb query <question>` | Przetestuj zapytanie w bazie wiedzy |

## Kody wyjścia {#exit-codes}

| Kod | Znaczenie |
| ---- | ------- |
| `0`  | Sukces |
| `1`  | Ogólny błąd (błąd RPC, błąd konfiguracji, nieudana bramka lub bloker) |
| `2`  | Demon nieosiągalny, `JSON_OUTPUT_UNSUPPORTED`, niezgodność sumy kontrolnej `migrate verify` lub niekompletne dane dowodowe z `stack diagnose` / `release status` |
| `3`  | Niepowodzenie autoryzacji |
| `130` | Przerwano przez `Ctrl+C` (`SIGINT`) |

W połączeniu z wyjściem `--json` wystarcza to do sterowania dowolnym potokiem CI lub
agenta.

## Wskazówki {#tips}

- **`omnitron --json status | jq ...`** — przekieruj do jq, aby wykonać dowolne
  sprawdzenie w skrypcie.
- **`omnitron logs my-app -f --grep error`** — zawężone śledzenie logów dla
  szukanego wzorca.
- **`omnitron exec my-app users findById '"u_42"'`** — zwróć uwagę na
  argument w postaci ciągu JSON ujętego w cudzysłów.
- **`omnitron status` przed `up`** — sprawdzenie, co już
  działa, zapobiega przypadkowemu podwójnemu uruchomieniu.
- **`omnitron --json`** w przepływach agentowych — nigdy nie parsuj
  stylowanego wyjścia; nie jest ono stabilne.

## Wydania {#releases}

Polecenie `omnitron release` buduje i weryfikuje artefakty z commitów projektu i środowiska
uruchomieniowego. Zobacz [Wydania i weryfikacja](./releases.md), aby poznać polecenia budowania, atestacji,
transferu w magazynie artefaktów oraz retencji.

Użyj `omnitron release status <project>`, aby zobaczyć bieżące stany stosów, osiągalność
węzłów oraz liczbę aplikacji obok ich ostatnio zapisanych wdrożeń.
Flaga `--json` zawiera te same dane dowodowe. Kod wyjścia `2` sygnalizuje niekompletną odpowiedź,
w tym niezgłoszoną tożsamość bieżącego wydania; nie wolno tego traktować jako
„nic nie jest wdrożone”. Polecenia `release list` i `show` opisują artefakty kontrolera
oraz historię audytu, a nie twierdzenie, że te artefakty aktualnie działają.

Polecenie `omnitron release status <project> --inspect-installed` dodaje jawną inspekcję w trybie
tylko do odczytu zachowanych archiwów, bootstrapa oraz zgłoszonej kompilacji frameworka
każdego stosu. Nie restartuje ono aplikacji ani nie zmienia ich dowodów uruchomienia. Suma
SHA-256 archiwum i liczba bajtów identyfikują każde pasujące wydanie z katalogu; modyfikacje,
niejednoznaczne dopasowania i niedostępne backendy węzłów pozostają widoczne. Wyjście JSON przechowuje te
wyniki w polu `installed`, oddzielnie od zweryfikowanych potwierdzeń uruchomienia i historii audytu.
Pasujący bootstrap to sprawdzenie częściowe, a nie dowód całego zainstalowanego lub załadowanego kodu.
Operacja jest dostępna dla użytkowników z rolą obserwatora i ograniczona limitami węzłów, archiwów i czasu.

## Dodatkowe polecenia operacyjne {#additional-operational-commands}

| Polecenie | Zachowanie i ważne opcje |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uruchamia narzędzie kont projektu na zdalnym stosie. `--username` tworzy konto i zapisuje wygenerowane hasło w skarbcu; `--show` i `--census` służą do jego inspekcji. `--remove` wymaga identyfikatora konta. Projekt dostarcza swój model ról oraz implementację narzędzia. |
| `omnitron stack maintenance <project> <stack> [action]` | Domyślnie odczytuje blokadę serwisową bramy. `on --minutes 15` ustawia blokadę ograniczoną czasowo; `off` ją zwalnia. |
| `omnitron remote restart <alias> <app>` | Restartuje wskazaną aplikację na skonfigurowanym zdalnym demonie. |
| `omnitron fleet rollout import <runtimes...>` | Przyjmuje zapieczętowane kompilacje dla systemu Linux na koncie kontrolera. Identyczne importy ponownie wykorzystują niezmienny wpis w katalogu. |
| `omnitron fleet rollout builds` | Wyświetla listę commitów w katalogu, architektur, wersji Node oraz skrótów (digest). Obsługuje `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Zapisuje partię i uruchamia kwalifikację. `--stage` dystrybuuje pasujące kompilacje z katalogu. `--apply` zgłasza plan po zakwalifikowaniu każdego węzła. `--wait` śledzi kwalifikację lub aktywację. Użyj `--request-id <uuid>`, aby zgłoszenie było idempotentne. |
| `omnitron fleet rollout apply <id>` | Uruchamia zweryfikowaną, zarządzaną aktualizację backendu w zaplanowanej kolejności. |
| `omnitron fleet rollout status [id]` | Odczytuje zapisany plan oraz wynik dla każdego serwera. Użyj `--wait`, aby śledzić postęp. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Sprawdza niepewny wynik na podstawie bieżących danych z węzła (użyj `--superseded-by` podczas uzgadniania względem nowszego zapieczętowanego commita). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Zachowuje niezmienne pule zasobów statycznych między wydaniami na zdalnym węźle lub lokalnie (`--local`). Zobacz [Niezmienne pule zasobów statycznych](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokalny przepływ pracy kustosza przez gniazdo Uniksa służący do dwustronnego zatwierdzania starszych powiązań infrastruktury przy użyciu Ed25519 + X25519. Zobacz [Zachowane powiązania infrastruktury](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Sprawdza lokalnie zainstalowane narzędzia CLI dostawców Agent Studio oraz gotowość adapterów. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Łączy lokalny adapter subskrypcji z przestrzenią roboczą projektu lub pokojem planowania. Zobacz [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Kompiluje i instaluje Omnitron na skonfigurowanych węzłach. Zacznij od `--dry-run`; `--keep` kontroluje liczbę zachowanych wersji. Nieczyste drzewo robocze wymaga `--allow-dirty`. |
| `omnitron secret generate <key>` | Generuje sekret w skarbcu bez wyświetlania jego wartości. `--bytes` przyjmuje 16–1024, domyślnie 32; `--encoding` przyjmuje base64, base64url lub hex. |
| `omnitron secret copy <from> <to>` | Kopiuje wartość między kluczami w skarbcu bez jej wyświetlania. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generuje powiązane hasło RPC i wartość uwierzytelniania dla bitcoind. Wymaga `--user-key` oraz `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Sprawdza usługi na zdalnym hoście bez ich modyfikowania. Opcjonalne powtarzalne selektory: `--unit`, `--path`, `--snap`, `--config`. Klucze konfiguracyjne poświadczeń są odrzucane. |
| `omnitron audit` | Wyświetla zmiany w płaszczyźnie sterowania, od najnowszych. Filtruj za pomocą `--action`, `--resource`, `--actor` i `--before`. Kolejną stronę pobieraj za pomocą `--before-id <entry-id>`; nie łącz tych dwóch opcji kursora. `--limit` przyjmuje 1–500, domyślnie 50. |

Tryby czyszczenia kont należą do narzędzia projektu: `--leftovers` wykonuje
inwentaryzację, `--leftovers rehearse` wyświetla podgląd usuwania w wycofywanych
transakcjach, a `--leftovers apply` zleca zatwierdzone usunięcie. Przed
zastosowaniem czyszczenia sprawdź wyniki inwentaryzacji i politykę projektu.

Potwierdzenia planów floty udostępniają pole `backupOperations` każdego celu. CLI
i Console wyświetlają ich identyfikatory, rewizje i zasoby przed zastosowaniem
planu. Ukończone archiwa pozostają dostępne. Zakończona próba nie wymaga
anulowania; zmienione lub nowe aktywne próby wymagają ponownego przeglądu.
Automatyczne wycofanie nie ma uprawnień do anulowania kopii zapasowych
rozpoczętych po utworzeniu planu.

## Odzyskiwanie floty i ingress hosta {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` zleca wybranemu węzłowi odzyskanie
aktywacji pakietu na podstawie jej potwierdzenia. Użyj potwierdzenia
wygenerowanego przez odpowiednią operację; odzyskiwanie nie jest nowym wydaniem
ani poleceniem do wdrażania dowolnych plików.

`omnitron infra ingress` zarządza ingressem należącym do hosta niezależnie od
stosów aplikacji. Operacje sterowane manifestem używają `expectedGeneration` do
sprawdzania typu compare-and-swap, dzięki czemu nieaktualny plan nie może
nadpisać nowszego stanu właściciela:

- `omnitron --json infra ingress configure <host.json>` — jednorazowa, niezmienna konfiguracja proxy hosta
- `omnitron --json infra ingress status` — odczyt skonfigurowanych i zaobserwowanych generacji, `ownerRevisions` oraz `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — sprawdzenie dopuszczenia tylko do odczytu (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — niezmienne przygotowanie (staging) i rzeczywiste sprawdzenie `nginx -t` (`nativeConfigValidated: true`, zwraca `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — atomowa publikacja dowiązania symbolicznego oraz potwierdzenie loopback (obsługuje `preparedOwnerRevision` i początkowe przejęcie starszej konfiguracji `takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — usunięcie jednego właściciela `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — przywrócenie jednego właściciela z użyciem `fromGeneration`, `expectedGeneration` i `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — wycofanie początkowego przekazania starszego źródła o sekwencji 1, zanim dołączy kolejny najemca
- `omnitron --json infra ingress recover` — uzgodnienie przerwanego dziennika publikacji lub przejęcia

Zobacz [Publiczny ingress należący do hosta](./infrastructure.md#host-owned-public-ingress), aby poznać schematy manifestów i wymagania wstępne dla przejęcia.

Aby przeprowadzić kontrolowane okno serwisowe, zachowaj domeny właściciela, TLS
oraz zarezerwowane porty i użyj `[{ "path": "/", "deny": 503 }]` dla lokalizacji
każdej trasy. Zwaliduj i zastosuj zmianę przed modyfikacją jego usług lub
montowań statycznych. HTTPS zwraca `503`, `Retry-After: 60` oraz
`Cache-Control: no-store`; pozostali właściciele zachowują swoje trasy.
Zachowaj poprzednią generację i rewizję właściciela z okna serwisowego na
potrzeby `infra ingress restore`. Otwórz ruch dopiero po pomyślnym przejściu
prywatnych testów gotowości. Przywrócenie ingressu zmienia routing, a nie procesy
lub dane aplikacji. Tryb serwisowy utrzymuje się między restartami demona aż do
jawnej publikacji lub przywrócenia.

## Dostęp do Console i interaktywne SSH {#console-access-and-interactive-ssh}

`omnitron access` i `omnitron terminal` korzystają z tych samych usług i polityk co Console.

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

Zobacz [Dostęp do Console](./access.md), aby dowiedzieć się więcej o wprowadzaniu haseł, stronicowaniu kont i atomowych zmianach ról. Zobacz [Przestrzeń robocza SSH](./terminal.md), aby poznać niezależnie weryfikowane przypięcia hostów (host pins), własność sesji i rozłączanie za pomocą `Ctrl+]`.

| Polecenie | Wynik |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Podpisuje zweryfikowane zgłoszenie na hoście uruchomieniowym offline. Podaj `--key-file` i `--output`, aby zapisać publiczne podpisane zgłoszenie. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Efektywne uprawnienia RPC z uruchomionego demona |
| `omnitron access users` | Bezpieczny katalog kont z kursorem kontynuacji |
| `omnitron access create` | Tworzy konto z hasłem odczytanym z ukrytego monitu lub stdin |
| `omnitron access role` | Zmiana roli typu compare-and-swap oraz unieważnienie sesji |
| `omnitron access revoke` | Unieważnia sesje konta |
| `omnitron node ssh-key` | Sprawdza odcisk palca hosta lub jawnie mu ufa |
| `omnitron node ssh` | Interaktywna powłoka przez Xec |
| `omnitron terminal list` | Wyświetla listę sesji należących do wywołującego |
| `omnitron terminal close` | Zamyka posiadany terminal |

## Przestrzeń robocza plików {#file-workspace}

`omnitron files` współdzieli audytowaną usługę plików Console. Dostępne polecenia to `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` i `upload-abort`. Wszystkie obsługują `--json`; sprawdzane modyfikacje używają zaobserwowanej wartości `--version`. Dla pojedynczego katalogu polecenie `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` jawnie wybiera plik archiwum lub odtworzony folder; `archive-formats --node <source> --to-node <destination>` bada parę węzłów. Zobacz [Przestrzeń robocza plików](./files.md), aby poznać flagi, przykłady, zasady własności, limity i odzyskiwanie.

Dane JSON zatrzymywania i statusu stosu zawierają trwałe pole `stopOperation` z
potwierdzeniem dla każdego węzła. Utracona odpowiedź oznacza brak potwierdzenia,
a CLI kończy działanie błędem, dopóki każdy wymagany węzeł nie potwierdzi
zatrzymania. Zobacz [potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops),
aby poznać zasady ponowień, istniejące powiązania alokacji oraz wymagania wstępne
aktualizacji.

## Zobacz też {#see-also}

- [Architektura](./architecture.md) — za co odpowiada każdy komponent
- [Demon](./daemon.md) — co faktycznie robią `up` / `down`
- [Dokumentacja usług](./services-reference.md) — interfejs RPC, do którego
  odwołuje się każde polecenie CLI
- [Console](./console.md) — odpowiednik w interfejsie graficznym (GUI)
