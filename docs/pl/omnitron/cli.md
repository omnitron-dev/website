---
sidebar_position: 3
id: "pl/omnitron/cli"
slug: "/pl/docs/omnitron/cli"
title: "Dokumentacja CLI"
description: "Wyszukuj polecenia według zadania, sprawdzaj, na co zezwala przegląd, i znajduj odpowiedni poradnik operatora."
locale: "pl"
canonicalId: "omnitron/cli"
canonicalSha256: "3e88acbe54d411c7"
---

# Dokumentacja CLI {#cli-reference}

`omnitron <command>` to pojedynczy plik binarny. Polecenia administracyjne
korzystają z Netron RPC za pośrednictwem `~/.omnitron/daemon.sock`. Lokalne
polecenia budowania, konfiguracji i migracji są wykonywane w procesie CLI;
migracje aplikacji można uruchamiać bez działającego demona.

Użyj `omnitron <group> <command> --help`, aby sprawdzić opcje dostępne w swojej instalacji. Ta strona odpowiada [rewizji źródłowej w indeksie API](../reference/api-index.mdx). Niektóre polecenia wymagają nowszego kontrolera niż ten zawarty w opublikowanym pakiecie.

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
| Czy cały węzeł został zaktualizowany? | Porównaj pakiet i commit Git w każdym wierszu backendu, właściciela i strażnika. Przekazanie backendu może pozostawić inne role na wcześniejszej kompilacji. |
| Czy obserwacja jest aktualna? | Przed interpretacją stanu procesu sprawdź **Owner RPC**, wiek obserwacji oraz epokę właściciela. |
| Dlaczego działająca aplikacja nie ma PID? | Grupa może mieć kilka procesów. Poszerz terminal i odczytaj wcięte wiersze procesów, aby sprawdzić ich nazwy, stany i wartości PID. Myślnik oznacza, że dla tego wiersza nie podano PID. |
| Czy aplikacja jest gotowa do obsługi żądań? | Użyj `omnitron stack status <project> <stack>`, aby potwierdzić stan zdrowia i wydanie. Proces w stanie online może wciąż czekać na zależność. |

Starsze węzły równorzędne mogą pomijać wersję lub procesy potomne. Traktuj `not reported` jako brak danych potwierdzających. W przypadku automatyzacji wywołaj `omnitron --json remote status edge` i przeanalizuj zwrócone role oraz generacje aplikacji.

## Inspekcja pojedynczego stosu {#inspect-one-stack}

Wybierz pytanie i wpisz nazwy z `omnitron stack list`. Ten
kreator wyłącznie formatuje polecenia tylko do odczytu. Nazwy pozostają w przeglądarce.
Uruchom wygenerowane polecenie samodzielnie na docelowym kontrolerze.

<StackInspection hydrate="visible" locale="pl" />

Na przykład zacznij od migawki, a następnie poczekaj na dwie prawidłowe obserwacje
tych samych procesów. Zastąp `reports` i `dev` nazwami swojego projektu i stosu.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Dlaczego czekać dwa razy?** Nowy proces zastępujący może przejść w stan online między obserwacjami.
CLI sprawdza generację, PID i liczbę restartów każdego procesu wraz z
danymi potwierdzającymi wydanie, uruchomienie oraz infrastrukturę. Zmiana tożsamości
rozpoczyna nową parę obserwacji. Przekroczenie limitu czasu pozostawia stos nienaruszony.

Jeśli brakuje wymagania wstępnego, [sprawdź planowane zmiany](#stack-management),
zanim zdecydujesz się na uruchomienie. W przypadku transferu zdalnego porównaj operację
z [zapisem wdrożenia](#trace-a-deployment). Możesz także
[sprawdzić ten sam zakres w Console](./console.md#workspace-and-stack-scope).

## Opcje globalne {#global-options}

| Opcja / zmienna środowiskowa              | Efekt                                                        |
| ----------------------------------------- | ------------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON czytelny maszynowo; wyłącza animacje ładowania i style  |
| `--version`                               | Wyświetla wersję CLI                                         |
| `--help`                                  | Pomoc dla konkretnego polecenia                              |

Polecenia obsługujące `--json` zwracają pojedynczy wynik `{ "ok": true, "data": ... }`
na stdout; błędy używają formatu `{ "ok": false, "error": ... }` na stderr. Wynik maszynowy
jest jawnym kontraktem akcji. Nieobsługiwane polecenia odrzucają tę flagę **przed
załadowaniem lub wykonaniem swojej akcji**, zwracając kod wyjścia `2`, kod błędu
`JSON_OUTPUT_UNSUPPORTED` oraz `outcome: "not-started"`; nie wykonują
operacji, aby dopiero potem zgłosić problem z formatem wyjścia. Dotyczy to również
`OMNITRON_OUTPUT=json`, poleceń zagnieżdżonych i aliasów.

Polecenie zadeklarowane jako obsługujące JSON, które kończy działanie bez wyniku, zgłasza
`JSON_OUTPUT_CONTRACT_VIOLATION` i `outcome: "unknown"`. Jego operacja mogła się już
zakończyć: sprawdź stan przed ponowieniem próby. Polecenia o skończonym czasie działania weryfikują swoje wyjście
i opróżniają bufory stdout oraz stderr przed zakończeniem, dzięki czemu duże eksporty logów pozostają kompletne
po przekierowaniu potokiem do innego procesu. Sprawdzaj tak wynik JSON, jak i kod wyjścia.

## Indeks poleceń {#command-index}

| Grupa | Polecenia |
| ----- | --------- |
| **Cykl życia demona** | `up`, `down`, `ping`, `kill` |
| **Instalacja i wymiana backendu** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Kompilacje kontrolera** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Dopuszczanie wydań** | `stack check-release <project> <stack> <id>` |
| **SDK deweloperskie** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projekt** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topologia** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stos** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **Cykl życia aplikacji** | `start`, `stop`, `restart`, `reload` |
| **Informacje** | `list` (alias `ls`), `status`, `config`, `init` |
| **Monitorowanie** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Skalowanie** | `scale` |
| **Diagnostyka** | `doctor`, `inspect`, `exec`, `env` |
| **Schemat bazy danych** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Zdalne** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, [dostawa systemowa Linux](./cluster.md#linux-system-delivery), [przygotowanie bramy](./releases.md#prepare-gateway) |
| **Klaster** | `cluster status`, `cluster step-down` |
| **Sekrety** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **Wdrożenie** | `deploy app`, `deploy build`, `rollback` |
| **Infrastruktura** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **Potoki** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **Kopie zapasowe** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Węzły** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Dostęp** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Aplikacja webowa** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Baza wiedzy** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Przestrzeń robocza topologii {#topology-workspace}

`omnitron topology refresh <project> [stack]` jawnie przechwytuje deklaracje zależności
startowych w prywatnej bazie SQLite bez uruchamiania aplikacji. Wymaga uprawnień administratora,
używa oddzielnych, ograniczonych procesów odczytu i zwraca błędy dla poszczególnych aplikacji,
zachowując ostatnie poprawnie pobrane metadane. Odczyt grafu pozostaje dostępny dla przeglądających.
Odświeżaj dane po przebudowaniu aplikacji lub zależności; sprawdzaj czasy źródła i przechwycenia oraz
ostrzeżenia dotyczące pokrycia za pomocą `project topology` lub `topology show`.

Użyj `omnitron topology refresh <project> <stack> --release <id>`, aby odczytać
deklaracje przygotowanego kandydata dla lokalnego stosu z niezależnym właścicielem.
Administrator może je przechwycić w trakcie działania poprzedniego wydania. Zobacz
[przygotowanie wydania lokalnego](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` odczytuje skonfigurowane, pożądane oraz zaobserwowane
rozmieszczenie. `export` zapisuje przenośny JSON; `draft <project> <stack> <file>` zapisuje
szkic chroniony rewizją; `plan` go waliduje; `apply <project> <stack> <plan-id>`
akceptuje ten cel. Akceptacja nie zmienia konfiguracji wykonywalnej ani nie uruchamia
migracji. Zobacz [przegląd topologii, uprawnienia i ograniczenia](./topology.md).

## Migracje bazy danych {#database-migrations}

`omnitron migrate [status|verify|up|down]` domyślnie używa pliku `omnitron.migrations.ts`.
`--config` wybiera konfigurację; `--daemon` jawnie wybiera bazę danych demona.
`up --dry-run` wyświetla podgląd, `up --to NAME` wybiera prefiks, a
`down --steps N` wycofuje sufiks. `verify` kończy działanie kodem 2, gdy integralność jest
nieznana lub niezgodna. Bezpośrednie wywołania `up` i `down` wymagają samodzielnej instalacji. W przypadku zmiany schematu w klastrowym kontrolerze użyj poddanej przeglądowi procedury schematu backendu. Zobacz [konfigurację migracji i odzyskiwanie](./migrations.md).

## Wymiana backendu {#backend-replacement}

Polecenie `backend status --json` informuje, czy działający demon obsługuje wykonanie rezydentne. Polecenie `backend upgrade <sealed-dist> --check` sprawdza poprawność kandydata i artefaktu wycofania. Bez flagi `--check` wymienia ono wyłącznie backend działający w trybie rezydentnym. Polecenie `backend abort <checkpoint>` anuluje przygotowania przed wycofaniem dotychczasowego procesu; polecenie `backend recover <checkpoint>` odmawia wyparcia niepowiązanego, działającego backendu, ale może uzgodnić zweryfikowanego następcę, gdy publikacja wyboru startowego została przerwana. Przekaż flagę `--check` (`omnitron --json backend recover <checkpoint> --check`), aby przeprowadzić inspekcję przerwanej aktywacji w trybie tylko do odczytu, gdy publiczne API backendu jest niedostępne; flaga `--check` nigdy nie przyznaje uprawnień sterowania, nie zapisuje potwierdzeń ani nie uruchamia backendu. W przypadku nadzorowanej instalacji użytkownika w systemie macOS, której przywrócone przygotowane źródło opublikowało certyfikat gotowości, a następnie zakończyło działanie w stanie wstrzymania `unconfirmed`, uruchom `omnitron --json backend recover --certified-source --check`, aby zbadać certyfikowany rekord, oraz `omnitron --json backend recover --certified-source --review <sha256>`, aby autoryzować kontynuację tego samego wydania bez równoczesnego podawania punktu kontrolnego ani innych flag odzyskiwania. Przekazanie `--review` razem z pozycyjnym punktem kontrolnym jest odrzucane, dzięki czemu inspekcja nie może przypadkowo wykonać odzyskiwania.

Polecenie `omnitron backend install <sealed-runtime>` kopiuje zweryfikowane wydanie do trwałego magazynu bez jego aktywacji. Polecenie `omnitron backend installation --json` raportuje wybór startowy oraz niedokończoną aktywację. Polecenie `omnitron backend select <sha256>` wybiera zainstalowane wydanie wyłącznie wtedy, gdy backend oraz właściciel wykonania są zatrzymani. Działające instalacje używają polecenia `backend upgrade`; zatwierdza ono wybór po osiągnięciu gotowości i zachowuje możliwość wycofania. Stabilnym programem uruchamiającym jest `$OMNITRON_HOME/runtime/bin/omnitron`.

Program uruchamiający podąża za wybranym CLI, zachowując jednocześnie oddzielny bootstrap administracyjny na potrzeby odzyskiwania. Jeśli poprzednia aktualizacja pozostawiła program uruchamiający w starszym wydaniu, uruchom `omnitron backend launcher --json` przy użyciu bieżącego CLI. Sprawdza to wybrane zainstalowane środowisko uruchomieniowe i atomowo odświeża program uruchamiający pod blokadą instalacji. Polecenie nie wybiera innego backendu, nie restartuje usług ani aplikacji oraz odmawia działania w przypadku niedokończonej aktywacji. Rutynowe wywołania pomocy i wersji odczytują prywatny wybór bez powtarzania pełnej procedury dopuszczenia artefaktu backendu; uruchomienia backendu oraz przejścia między wersjami nadal weryfikują kompletne zapieczętowane środowisko uruchomieniowe.

Przed zaplanowaniem restartu właściciela wykonania zainstaluj kandydata, a następnie uruchom jego CLI względem danej instancji.

```sh
omnitron --json backend select <installed-sha256> --check
```

Wynik wskazuje bieżące oraz proponowane wydanie i zakres migracji. To sprawdzenie można uruchomić, gdy aplikacje działają w trybie online. Sam wybór powtarza te kontrole pod blokadą instalacji po zatrzymaniu backendu oraz właściciela wykonania. Niezależnie nadzorowany worker z wyłączoną koordynacją klastra porównuje swój kompletny rejestr migracji SQLite w obu wydaniach. Kontrolery, przyłączone workery oraz instalacje bez udowodnionej nadzorowanej roli porównują oba rejestry. Zmienione migracje workera wymagają osobnego etapu migracji danych. Pomyślny wynik sprawdzenia wyboru na zimno nie potwierdza zgodności z aktywnym właścicielem wykonania. Do podjęcia tej decyzji użyj `backend upgrade --check`.

Przegląd aktualizacji backendu na ciepło wymaga ustawienia `backendHandoffReviewProtocol: 1` na kontrolerze oraz w procesie guardian. Polecenie `backend upgrade <sealed-dist> --check --json` raportuje zweryfikowany kontroler, skrót konfiguracji oraz dokładne próby wykonania kopii zapasowej. Zastosowanie aktualizacji może anulować wyłącznie te własne próby za pośrednictwem ich rewizji w dzienniku. Kandydat nadal weryfikuje zamrożony punkt kontrolny przed wycofaniem dotychczasowego procesu; przegląd nie publikuje certyfikatu odzyskiwania. Nieznane wyniki oraz nowe próby wykonania kopii zapasowej blokują przejście. Samodzielna aktualizacja przeprowadza nową weryfikację dopuszczającą w ramach tego samego polecenia; osobne wywołanie `--check` jest inspekcją, a nie trwałym zatwierdzeniem. Plany dla floty oraz local-sync zachowują swoje zweryfikowane uprawnienia pomiędzy wywołaniami.

W przypadku obsługiwanych niezależnych usług polecenie `omnitron backend guardian prepare <sealed-runtime>` zapisuje prywatny plan przejścia. Polecenie `omnitron backend guardian apply <plan>` stosuje go lub wznawia, zachowując przy tym właściciela wykonania oraz procesy aplikacji. Istniejące wydanie backendu jest przywracane pod zaktualizowanym procesem guardian.

Polecenie `omnitron backend schema prepare <sealed-runtime>` odczytuje główną bazę danych i zapisuje plan dla jawnie przejrzanych, zgodnych rozszerzeń. Polecenie `omnitron backend schema apply <plan>` stosuje go lub wznawia pod współdzieloną blokadą migracji. Po wycofaniu polecenie `prepare <sealed-runtime> --from-plan <applied-plan>` wiąże to samo, już zastosowane rozszerzenie z poprawionym kandydatem, sprawdzając oryginalne środowiska uruchomieniowe oraz dokładną historię bazy danych. Polecenie `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` wymaga dokładnie tego zastosowanego planu przy aktualizacji lub wycofaniu pomiędzy dwoma zapieczętowanymi wydaniami, których dotyczy. Starsze mostki, zmienione definicje, obce bazy danych oraz lokalne przejścia schematu węzła są odrzucane.

**Od wersji Omnitron 0.4.13:** polecenie `backend select <installed-sha256> --schema-plan <applied-plan>` dopuszcza wybór na zimno po już zastosowanym rozszerzeniu głównej bazy danych. Sprawdza ono prywatne opublikowane potwierdzenie, oryginalne zapieczętowane wydania, rzeczywistą bazę danych oraz pełną historię migracji. Późniejszy kandydat musi mieć dokładnie takie samo drzewo migracji głównej bazy danych i węzła jak wersja docelowa planu. Polecenie wyłącznie bada bazę danych; nie stosuje migracji ani nie zatwierdza nowego rozszerzenia. Faktyczny wybór nadal wymaga zatrzymanego backendu i właściciela wykonania. Flaga `--check` wykonuje również standardowy przegląd infrastruktury i może odmówić działania, dopóki inna operacja pozostaje nierozwiązana.

Do wywołania `backend upgrade --check` użyj CLI kandydata. Sprawdza ono zadeklarowane kontrakty cyklu życia właściciela wykonania przed drenowaniem lub delegowaniem; niezgodny właściciel wymaga zaplanowanego przejścia właściciela wykonania. Polecenie `backend status --json` zawiera pole `execution.ownerCapabilities`, gdy backend je raportuje.

### Odzyskiwanie po awarii właściciela wykonania {#recover-after-an-execution-owner-crash}

Nieczyste zakończenie pracy właściciela wykonania może pozostawić działające procesy aplikacji. Nowy właściciel nie może przejąć ich natywnych uchwytów procesów, a standardowe uruchomienie odrzuca potwierdzenie nieczystego zamknięcia pochodzące z tego samego rozruchu systemu. Zachowaj dowody awarii i przygotuj specyficzny dla węzła plan drenowania oraz wycofania, zanim zatrzymasz pozostałe działające aplikacje.

W systemie macOS z launchd lub w systemie Linux z usługami systemowymi systemd polecenie `omnitron backend owner-reconcile prepare <worker-pids>` pieczętuje prywatny plan odzyskiwania. Podaj jako listę rozdzielaną przecinkami każdy identyfikator PID aplikacji, workera oraz procesu potomnego zapisany przed awarią, włącznie z procesami innymi niż Node. Plan wiąże czasy życia procesów, rozruch hosta, skonfigurowane usługi, dziennik kontrolera oraz potwierdzenie nieczystego zamknięcia właściciela. Linux zapisuje również skonfigurowane grupy cgroup; macOS zapisuje domenę launchd, natywną sesję rozruchu, zaobserwowane procesy potomne oraz ich zachowane grupy procesów. Polecenie zapisuje wyłącznie prywatne rekordy planu i pieczęci; nie otwiera bazy SQLite, nie zatrzymuje usług ani nie wysyła sygnałów do aplikacji. Zmienione lub starsze niezapieczętowane plany wymagają ponownego przygotowania.

Po osobno zatwierdzonym drenowaniu polecenie `omnitron backend owner-reconcile acknowledge <absolute-plan>` wymaga, aby stare tożsamości właściciela nie były już aktywne, obie skonfigurowane usługi były zatrzymane, zaobserwowane grupy własności były puste, każdy zapisany czas życia procesu się zakończył, a gniazda wykonania nie występowały w jądrze systemu. Nieznane lub niekompletne obserwacje, a także zmieniona konfiguracja, dziennik, sesja rozruchu lub plan powodują odrzucenie odzyskiwania. Usunąć można wyłącznie gniazdo właściciela, którego nieaktualność została udowodniona. Oryginalne potwierdzenie nieczystego zamknięcia jest archiwizowane; nigdy nie jest modyfikowane tak, aby wskazywało na czyste zamknięcie.

W systemie macOS ten dowód obejmuje podane tożsamości, zaobserwowane procesy potomne oraz zachowane grupy procesów. Zwykli użytkownicy launchd nie dysponują izolacją równoważną grupom cgroup: procesu, który jest już odłączony i przejęty przez innego rodzica oraz nigdy nie został zapisany w tej kohorcie, nie da się niezawodnie wykryć. Uwzględnij niezależnie zapisane procesy potomne i poddaj drenowanie audytowi; nie traktuj pustego wyniku wyszukiwania po nazwie procesu jako dowodu. Wszystkie natywne obserwacje narzędzi `ps`, `launchctl`, `sysctl` oraz `lsof` muszą zakończyć się powodzeniem.

Bariera rozruchu w systemie macOS wykorzystuje wartość `kern.bootsessionuuid`, współdzieloną z inspekcją czasu życia procesów. Historyczny tekst `kern.boottime` może dryfować, podczas gdy to samo jądro nadal działa; zmieniony znacznik czasu nigdy nie dowodzi ponownego uruchomienia systemu. Nieczyste starsze potwierdzenie wymaga jawnego uzgodnienia, nawet jeśli jego tekst się różni. Nowy plan wiąże bieżący identyfikator UUID, zachowując kompletne oryginalne potwierdzenie oraz jego skrót. Stare plany oparte na tekście czasu rozruchu należy przygotować ponownie. Rzeczywiście czyste starsze potwierdzenia nadal kwalifikują się do standardowego uruchomienia. Starsze lub nieprawidłowo sformułowane tożsamości procesów zapisujących logi pozostają niepotwierdzone, dopóki ich PID jest aktywny; diagnostyka wyjaśnia tę niepewność, a odzyskiwanie postępuje dopiero po natywnym potwierdzeniu zakończenia procesu.

Zgodny właściciel zastępczy zużywa potwierdzenie jednokrotnie pod blokadą jądra systemu przed uruchomieniem aplikacji. Linux używa funkcji `flock`; macOS używa natywnej funkcji `lockf`. Node zachowuje zablokowany deskryptor pliku po zakończeniu pracy procesu pomocniczego; zakończenie procesu zwalnia go bez usuwania pliku blokady ani polegania na nieaktualnym identyfikatorze PID. Trwały rekord zużycia zapobiega również ponownemu wykonaniu, gdy końcowa publikacja potwierdzenia zakończy się niepowodzeniem. Te prywatne rekordy chronią przed przypadkowymi wyścigami oraz przerwanym odzyskiwaniem; nie stanowią one poświadczeń zabezpieczających przed innym procesem o tym samym identyfikatorze UID systemu plików.

Nieudane uruchomienie wymaga nowego planu oraz świeżych natywnych dowodów. Starsze środowisko uruchomieniowe bez tego kontraktu odzyskiwania można przywrócić dopiero po tym, jak wersja zastępcza przeprowadzi rzeczywiście czyste zamknięcie. Nie obiecuj bezwarunkowego wycofania do starszego pliku binarnego po kolejnej awarii właściciela wykonania. Automatyczne przejmowanie procesów osieroconych nie jest zaimplementowane.

Zobacz [wymagania, pierwsze przejście oraz odzyskiwanie](./backend-handoff.md).

## Lokalne aktualizacje środowiska uruchomieniowego {#local-runtime-updates}

`omnitron runtime` odpowiada za weryfikację natywnych artefaktów. `omnitron runtime update`
odpowiada za objęte przeglądem przejście lokalnego nadzoru, Console oraz zapisanych stosów.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron runtime verify <directory>` | Weryfikuje zapieczętowane pliki, dowiązania, bity wykonywalności oraz zgodność z hostem bez uruchamiania kandydata |
| `omnitron runtime update prepare <runtime>` | Instaluje zweryfikowanego kandydata i zapisuje bieżącą instalację, wybory stosów, infrastrukturę oraz plan odzyskiwania |
| `omnitron runtime update apply <digest>` | Ponownie sprawdza i jednorazowo stosuje dokładnie ten plan SHA-256 |
| `omnitron runtime update status [digest]` | Odczytuje trwałe potwierdzenie w trybie offline. Podanie skrótu sprawdza również zainstalowanego kandydata. |
| `omnitron runtime update reconcile <digest>` | Akceptuje w pełni zaobserwowanego obsługującego kandydata bez zatrzymywania, uruchamiania ani ponownego odtwarzania operacji |
| `omnitron runtime update recover <digest>` | Zwalnia przerwane dopuszczenie przed wyłączeniem albo przywraca i sprawdza poprzednią instalację po przejściu procesu |

Aby śledzić postęp lokalnej aktualizacji, uruchom `omnitron runtime update status`.
Agenci mogą użyć `omnitron --json runtime update status --journal`,
aby odczytać potwierdzenie nawet wtedy, gdy demon nie działa lub kandydat jest niedostępny.
`receipt.phaseEnteredAt` zapisuje moment pierwszego wejścia aktualizatora w każdą fazę.
Aby uzyskać zweryfikowaną ścieżkę pliku wykonywalnego, wywołaj `omnitron --json runtime update status <digest>`.

Uruchom Xec z czystej kopii roboczej Omnitron, aby przygotować aktualizację.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Przejrzyj zwrócony zakres, warunki gotowości oraz ograniczenia odzyskiwania przed
zastosowaniem aktualizacji. `pnpm exec xec update local-sync --review <digest>` wykonuje
przejście i może zrestartować wymienione aplikacje. Sprawdź
`pnpm exec xec update local-sync --status` po przerwanej odpowiedzi; nie
powtarzaj niepewnej operacji. Jeśli kandydat już obsługuje przejrzany
stan, użyj `pnpm exec xec update local-sync --review <digest> --reconcile`.
Przywracanie realizuje `pnpm exec xec update local-sync --review <digest> --rollback`.
Katalog pamięci podręcznej musi być prywatny dla bieżącego użytkownika. Xec ponownie wykorzystuje zweryfikowane
środowisko uruchomieniowe dla tego samego commita i natywnego producenta Node; zmodyfikowana kopia robocza wymaga
nowego przygotowania. W deweloperskiej kopii roboczej wykrywa również ukończoną
lokalną kompilację wydania dla dokładnie tego commita, platformy, architektury i wersji Node.
Bajty są weryfikowane lokalnie przed użyciem, bez kolejnej kompilacji, kopiowania archiwum ani
żądania do CI. Nieprawidłowy wybrany artefakt nie przechodzi weryfikacji zamiast po cichu
przełączać się na inną kompilację. Przygotowanie nie aktywuje środowiska uruchomieniowego.

**Od wersji Omnitron 0.4.13:** przygotowanie hosta zachowuje lokalny dla procesu
dowód systemu plików dla zweryfikowanego celu. Ponowne użycie sprawdza tożsamość, uprawnienia,
własność oraz czas zmiany każdego wpisu bez ponownego odczytu tej samej zawartości. Zmieniony plik,
dowiązanie lub manifest unieważnia ten dowód; przywrócenie starych bajtów nie może go wskrzesić.
Nowy proces lub odrębna kopia przeprowadza weryfikację niezależnie. Zserializowana ścieżka i
SHA-256 nigdy nie uprawniają do pominięcia weryfikacji.

Pakowanie kopiuje jednocześnie do czterech niezależnych pakietów. Instalacja opróżnia
bufory maksymalnie 16 zwykłych plików jednocześnie, a następnie katalogów po ich elementach potomnych. Każda
faza czeka na dopuszczone operacje I/O przed zwróceniem błędu, a instalacja
publikuje wyniki dopiero po pomyślnej weryfikacji i utrwaleniu. Te limity zmniejszają
ilość pracy sekwencyjnej bez zmiany reguł dopuszczenia kopii zapasowej, stanu bieżącego ani wycofania.

W kompilacjach repozytorium Omnitron zawierających `1ffcb13c` polecenie `local-stage` zwraca
potwierdzenie instalacji, gdy tylko zapieczętowane środowisko uruchomieniowe zostanie zainstalowane. `local-sync`
zwraca przygotowany plan do przeglądu. Oddzielny proces odzyskuje tymczasowy
katalog kompilacji. Podczas sprawdzania sprzątania zachowaj tę samą wartość `OMNITRON_DEV_CACHE`.

Uruchom `pnpm exec xec update local-cleanup --status`, aby zobaczyć każdy obszar roboczy
widniejący w rejestrze, jego ostatnią próbę usunięcia oraz ewentualny błąd. Po przerwaniu uruchom
`pnpm exec xec update local-cleanup`, aby wznowić operację. Proces roboczy sprawdza tożsamość
katalogu oraz blokadę kompilacji przed usunięciem. Zainstalowane środowisko uruchomieniowe i potwierdzenie
aktualizacji pozostają dostępne przez cały czas sprzątania.

Przygotowanie jest operacją tylko do odczytu względem uruchomionych zadań. Jego plan wymienia dokładnie
te lokalnie posiadane próby utworzenia kopii zapasowej, które zastosowanie aktualizacji może anulować. Operacje przywracania,
nieznane wyniki oraz operacje bez potwierdzonej lokalnej własności nadal blokują
dopuszczenie; nigdy nie są traktowane jako pomyślne anulowanie.

Stan zdrowia przygotowanej aplikacji pozostaje minimalnym progiem akceptacji aż do końcowej
weryfikacji. Podczas `apply` gorszy stan zdrowia jest odrzucany przed dopuszczeniem lub zmianami
procesów; przejrzany plan nie jest zastępowany słabszym punktem odniesienia. Sama poprawa
zachowuje skrót. Inne zmiany, w tym generacja aplikacji,
konfiguracja, role oraz infrastruktura, nadal wymagają dotychczasowych sprawdzeń.
Nie czyni to rotacji procesu roboczego zgodną z wcześniejszym planem. Zobacz
[granice implementacji i aktywacji](./backend-handoff.md#choose-the-update-mechanism).

Prywatna migawka restartu zachowuje pełny skrót integralności. Porównywanie jej
intencji restartu wyklucza wyłącznie znaczniki czasu `loadedAt` projektu, dzięki czemu ponowne załadowanie identycznych
definicji nie unieważnia planu. Konfiguracja, kolejność uruchamiania, środowisko,
wybory wydań oraz tożsamości właściciela i inwentarza pozostają powiązane.

Końcowa akceptacja obserwuje role, aplikacje, stan zdrowia, obserwatory źródeł, zachowane
definicje uruchamiania, Console oraz natywne kontenery w ramach jednego 15-minutowego terminu.
Jawnie oczekujące uruchomienie lub obserwacja gotowości mogą się ustabilizować w tym
limicie czasu. Zmieniona intencja lub obca własność powodują natychmiastową odmowę. Utracony odczyt lub
wygasła obserwacja zapisują `recovery-required` bez automatycznego wycofywania
potencjalnie zdrowego kandydata. Sprawdź potwierdzenie i uzgodnij kompletny
stan obsługi albo zleć odzyskiwanie; żadna z tych operacji nie powtarza niepewnego uruchomienia.

CLI zbudowane z `af43c7e3` zgłasza przekroczony limit czasu w `details.timeoutMs`.
Gdy podsystem dostarczył oczekującą obserwację, `details.lastObservation`
określa jej etap, przyczynę oraz ewentualny zgłoszony PID. Ta sama przyczyna pojawia się w
`receipt.error` podczas sprawdzania aktualizacji w trybie offline. Obserwacja `console`
może wskazywać oczekującą publikację Console. Obserwacja `applications` może
wymieniać aplikację oczekującą na nową generację procesu.

Zastosowanie przejrzanego skrótu najpierw zapisuje `draining`. W kompilacjach zawierających
`d52ccdde` plan z `consolePublication` alokuje nowy kontener nginx,
podczas gdy bieżące Console i aplikacje obsługują ruch. Jego natywne ID, port,
konfiguracja oraz zamontowana kompilacja muszą odpowiadać planowi. Potwierdzenie zapisuje moment
rozpoczęcia i zakończenia alokacji w `consoleAllocation.target`. Gdy stare
Console zwolni swój adres, kontroler uruchamia dokładnie ten sam kontener i odczytuje
jego znacznik kompilacji przez HTTP. Utracona odpowiedź z Dockera jest uzgadniana względem zapisanego ID.

Na instancji macOS z uruchomionym `d52ccdde` proces launchd może zakończyć zatrzymywanie usługi,
podczas gdy jej oryginalny kontener nginx wciąż zajmuje nazwę i port Console. W
takim przypadku aktualizacja zgłasza `The canonical Console belongs to another allocation`
i wstrzymuje uruchamianie aplikacji. Ten sam błąd może zablokować odzyskiwanie
w tej kompilacji. Sprawdź oryginalne ID w `plan.consolePublication.containerId`,
potwierdzenie alokacji oraz kompilację serwowaną przez HTTP przed zaplanowaniem
odzyskiwania z udziałem operatora. Zachowaj istniejący kontener i jego konfigurację,
dopóki nie zostanie ustalona tożsamość obsługującej instancji.

Koordynator zbudowany z `d1068168` weryfikuje, który kontener zajmuje
publiczną nazwę po nadzorowanym wyłączeniu. Zwalnia przejrzanego poprzednika
po jego pełnym ID Dockera przed uruchomieniem wybranego kontrolera. Jeśli Docker utraci
odpowiedź, odzyskiwanie obserwuje to ID z użyciem tego samego potwierdzenia wycofania.
Inny kontener pod publiczną nazwą blokuje operację. Ponowne sprawdzenie gotowej
alokacji zachowuje czas, w którym po raz pierwszy osiągnęła gotowość.

W momencie dopuszczenia kontroler wstrzymuje nowe kopie zapasowe i może anulować nieukończone
próby wymienione w planie. Próba, która już się zakończyła, jest obserwowana bez
jej ponownego odtwarzania. Następnie kontroler
wymaga świeżego certyfikatu odzyskiwania oraz niezmienionej intencji restartu
przed zatrzymaniem jakiegokolwiek procesu. Nowa próba utworzenia kopii zapasowej lub zmieniona aktywna rewizja
wymaga nowego przeglądu. Obsługujący kontroler ogłasza
`runtimeRestartAdmissionProtocol: 1` dla tego kontraktu dopuszczenia.

Wstrzymanie przetrwa wymianę backendu: nowy kontroler odczytuje to samo natywne
potwierdzenie aktualizacji przed przywróceniem harmonogramów i dopuszczeniem efektów kopii zapasowych. Zapisane
harmonogramy są wznawiane po utrwaleniu statusu `accepted`, `rolled-back` lub `aborted`, nawet
jeśli odpowiedź CLI została utracona. Podczas wstrzymania pojedynczy obserwator o ograniczonym zakresie ponownie sprawdza
potwierdzenie po jednej sekundzie. Nigdy nie usuwa nieznanych rezerwacji kopii zapasowych ani nie nadpisuje
harmonogramów operatora. `omnitron backup schedules` zgłasza wstrzymanie; jego pole JSON
`admission` zawiera skrót i fazę aktualizacji albo przyczynę `unconfirmed`, jeśli
brakuje dowodów lub są one nieprawidłowe.

Jeśli dopuszczenie zakończy się niepowodzeniem przed wyłączeniem, aktualizacja zwalnia własne wstrzymanie i zapisuje
`aborted`; aplikacje działają dalej bez restartu wycofującego. Utracona odpowiedź potwierdzająca
zwolnienie pozostawia w potwierdzeniu stan `draining`. Odzyskiwanie tej fazy zwalnia wyłącznie
dopuszczenie tego samego planu, bez zatrzymywania ani przywracania aplikacji.
`omnitron backend status` nadal zgłasza całą aktywność i blokady odzyskiwania.

Backend wycofania musi również obsługiwać objęte przeglądem uruchamianie stosów, chyba że każdy stos
ma już dokładnie ten zapisany przegląd zachowania infrastruktury. Instalacja nowego
kandydata nie dodaje tej możliwości do poprzedniego środowiska uruchomieniowego. W przypadku starszej
instalacji najpierw sprawdź przejście wyłącznie dla backendu za pomocą
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Po przejrzeniu i aktywowaniu tego przejścia ponownie przygotuj `local-sync`.
Krok obejmujący wyłącznie backend zachowuje właściciela oraz aplikacje; kolejny lokalny
plan obejmuje ich restart i zachowuje zaktualizowany backend na potrzeby wycofania właściciela.
Zobacz [przekazanie backendu](./backend-handoff.md), aby poznać jego zakres i kontrakt odzyskiwania.

Programowe weryfikatory importują `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` lub
`runtimeDigestRecord` z `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` zwraca sprawdzenie `assertUnchanged()` dla zweryfikowanej
migawki systemu plików (`RuntimeArtifact`). Zmieniona migawka unieważnia
dowód; nie jest to trwałe upoważnienie do wykonania ani aktywacji.

## Śledzenie wdrożenia {#trace-a-deployment}

Otwórz **Projects → Deployments** i wybierz docelowy stos. Dopasuj identyfikator wydania i odbiorcę do śledzonej operacji. Zakończony transfer potwierdza jedynie dostarczenie. Przed zamknięciem okna sprawdź uruchomienie oraz kondycję każdej generacji.

| Etap | Polecenie i dowód |
| --- | --- |
| Budowanie | `omnitron release plan-build <project> <stack>` zapisuje definicję Pipeline dla wybranego wystawcy oraz przypiętych commitów projektu i frameworka. Przed zapisaniem przejrzyj jego plik wyjściowy. |
| Inspekcja | `omnitron pipeline show <id>` odczytuje zapisaną definicję wraz z wartościami zmiennych środowiskowych. Traktuj wynik jako poufny. Aby sprawdzić wykonanie, użyj `omnitron pipeline status <runId>`. |
| Weryfikacja kopii odtworzeniowej | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` weryfikuje zatrzymaną kopię PostgreSQL i MinIO na węzłach zapisanych w rejestrze. |
| Próba migracji | `omnitron stack prepare-rehearsal <project> <stack> <release>` wykorzystuje przebieg weryfikacji fizycznej. Następnie `omnitron stack rehearse-migrations <project> <stack> <release>` uruchamia przejrzany rejestr aplikacji na tej prywatnej kopii. |
| Test powrotu po zapisach | `omnitron stack plan-recovery <project> <stack> <release>` tworzy definicję powiązaną z wydaniem powrotnym, commitem sondy i węzłem QA. Jej krok QA uruchamia `omnitron pipeline qualify-recovery` z przypiętym weryfikatorem i danymi wejściowymi. |
| Sprawdzenie dopuszczenia | `omnitron stack check-release <project> <stack> <release>` informuje, czy cel akceptuje to wydanie. Przed zatrzymaniem czegokolwiek przejrzyj zgłoszone blokady. |

### Odzyskiwanie utraconej odpowiedzi {#recover-a-lost-reply}

Najpierw sprawdź pierwotny przebieg poleceniem `omnitron pipeline reconcile <runId>`. Uzgadnianie odczytuje potwierdzenia odbioru. Sam brak odpowiedzi nie pozwala stwierdzić, czy odbiorca zdążył już wykonać operację.

- Dla wybranego wydania **potwierdź działające generacje** za pomocą `omnitron stack confirm-start <project> <stack>`. Podaj oryginalne `--release`, skrót `--manifest` oraz `--node-id`. Sprawdza to działające aplikacje bez uruchamiania kolejnej kopii.
- Przy pełnym zatrzymaniu **potwierdź pierwotną operację** za pomocą `omnitron stack confirm-stop <project> <stack>`. Dopasuj `--operation`, `--source-node` i `--source-host` do przejrzanego zatrzymania.
- W przypadku przerwanej aktualizacji lokalnej polecenie `omnitron runtime update resume-apps <digest> <project> <stack>` wyświetla podgląd aplikacji pominiętych po niepowodzeniu wymagania wstępnego. Zweryfikuj proponowaną listę przed podaniem `--review`.

### Inspekcja przerwanej instalacji {#inspect-an-interrupted-installation}

W przypadku przerwanego etapu pasywnego użyj `omnitron fleet rollout inspect-stage-fence <node>` z zakwalifikowanym inspektorem. Odpowiednikiem dla administratora systemu Linux jest `omnitron service inspect-stage-fence`. Zachowaj wynik obserwacji i zweryfikuj dowody dotyczące hosta oraz ponownego uruchomienia przed użyciem `omnitron fleet rollout recover-stage-fence` lub jego lokalnego odpowiednika `omnitron service recover-stage-fence`.

Polecenie `omnitron service recover-installation` analizuje martwy instalator oraz jego dzierżawę. Wycofuj wyłącznie przejrzaną dzierżawę na przyłączonej instancji. Wewnętrzny krok `omnitron fleet retain-bundles` należy do nadzorowanego przepływu pracy. Zachowaj jego potwierdzenie razem z przebiegiem.

## Cykl życia demona {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Uruchamia demona w tle. Automatycznie wykrywa plik `omnitron.config.ts` w bieżącym katalogu roboczym lub dowolnym katalogu nadrzędnym.

| Opcja | Efekt |
| --- | --- |
| `-c, --config <path>` | Jawna ścieżka do pliku `omnitron.config.ts` |
| `-p, --project <name>` | Początkowa nazwa projektu (domyślnie: automatyczne wykrywanie z bieżącego katalogu roboczego) |
| `-f, --foreground` | Uruchamia demona podłączonego do terminala lub procesu nadzorującego |
| `--no-infra` | Pomija przygotowanie infrastruktury Docker |
| `--no-watch` | Wyłącza obserwowanie plików w całym demonie |
| `--master` | Pierwsze uruchomienie: konfiguruje węzeł jako master w klastrze |
| `--slave [host:port]` | Pierwsze uruchomienie: konfiguruje węzeł jako slave; opcjonalny adres węzła master |
| `--webapp` / `--no-webapp` | Przełącza automatyczne uruchamianie interfejsu konsoli |

Uruchomienie na pierwszym planie przekazuje sterowanie cyklowi życia demona, a nie procedurze zakończenia CLI. Po inicjalizacji proces dalej obsługuje wywołania RPC; jego wyłączaniem zajmuje się Titan. Jeśli demon już działa, kolejne wywołanie `up --foreground` zgłasza ten stan i kończy działanie bez uruchamiania drugiego kontrolera.

### `omnitron down` {#omnitron-down}

Zatrzymuje demona — łagodnie zatrzymuje każdy nadzorowany projekt, stos i kontener infrastruktury należący do tej samodzielnej instalacji. Obsługuje globalną opcję `--json` i kończy się niezerowym kodem wyjścia, jeśli zatrzymanie nie powiedzie się lub nie można połączyć się z demonem.

### `omnitron release preflight` {#omnitron-release-preflight}

Sprawdza dostępność narzędzi budowania, skonfigurowaną pojemność builderów, aktywne i kolejkowane zadania oraz obsługę publikacji we wspólnym magazynie. Obsługuje `--json` dla bramek CI lub potoków.

### `omnitron release builds [project]` {#omnitron-release-builds}

Wyświetla zadania budowania kontrolera, opcjonalnie ograniczone do jednego projektu `[project]` widniejącego w rejestrze. Obsługuje `--json` dla klientów agentowych i CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Odczytuje pojedyncze zadanie budowania po identyfikatorze, wraz z jego bramkami, postępem i ostatnim błędem. Przekaż `--follow`, aby śledzić przejścia faz aż do zakończenia zadania; obsługuje `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Anuluje po identyfikatorze jedno zadanie budowania z kolejki lub w trakcie wykonywania bez zakłócania slotów zajmowanych przez inne projekty. Obsługuje `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Odczytuje decyzję o dopuszczeniu wdrożenia dla lokalnego lub zdalnego stosu, korzystając z tej samej metody tylko do odczytu co okno dialogowe wdrożenia w konsoli. Obsługuje `--json` i w przypadku odmowy kończy się niezerowym kodem wyjścia.

| Opcja | Efekt |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: przegląd restartu aplikacji przy tym samym właścicielu i zachowanych kontenerach |
| `--prepared <digest>` | Ponowne sprawdzenie konkretnego przygotowanego źródła zastępczego |
| `--recovery-release <id>` | Przegląd wydania powrotnego zakwalifikowanego do zapisów na zmigrowanym schemacie |
| `--recovery-run <uuid>` | Identyfikator natywnego przebiegu kwalifikacyjnego dla wydania powrotnego |
| `--recovery-probe <commit>` | Pełny commit Git zakwalifikowanej sondy odtwarzania aplikacji |
| `--first-write` | Inspekcja nadzorowanych aplikacji i dopuszczenia pierwszego zapisu dla migracji addytywnej |
| `--verify-run <uuid>` | Ponowny odczyt natywnej zamkniętej kopii fizycznej podczas inspekcji pierwszego zapisu |

### `omnitron ping` {#omnitron-ping}

Sprawdza, czy demon odpowiada na swoim gnieździe. Kod wyjścia `0` oznacza osiągalność; wartość niezerowa oznacza, że demon jest wyłączony lub nieosiągalny. Obsługuje `--json`.

### `omnitron kill` {#omnitron-kill}

Wymusza zabicie lokalnego procesu demona, gdy `omnitron down` nie odpowiada. Nie wykonuje łagodnego wygaszania aplikacji; po użyciu sprawdź działające procesy oraz potwierdzenia właściciela.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Rejestruje procesy platformy w systemie operacyjnym. W trybie rezydentnym właściciel utrzymuje działanie aplikacji, podczas gdy niezależny guardian nadzoruje backend. W trybie sprzężonym demon jest również właścicielem procesów aplikacji, więc jego awaria może je przerwać. Nadzór systemu operacyjnego i nadzór aplikacji pełnią odrębne role.

| Polecenie | Efekt |
| --- | --- |
| `omnitron service install` | Rejestruje nadzór w systemie operacyjnym; tryb rezydentny wymaga zatrzymanego backendu i właściciela |
| `omnitron service install --prepare` | Przygotowuje niezależne definicje usług właściciela i backendu bez zatrzymywania procesów |
| `omnitron service install --prepare --owner-runtime <sha256>` | Przygotowuje zainstalowaną wersję właściciela niezależnie od wybranego guardiana/backendu |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Dedykowane konto usługowe systemu Linux publikuje sprawdzony rekord nadzoru i zachowuje poprzedni rekord. |
| `omnitron service system-pair <action>` | Administrator hosta przegląda, instaluje lub uruchamia dedykowaną parę systemd. Instalacja i uruchomienie wymagają dokładnego przeglądu. |
| `omnitron service uninstall` | Zatrzymuje nadzorowanego demona i usuwa usługę |
| `omnitron service status` | Pokazuje, czy system operacyjny sprawuje nadzór oraz jaki stan raportuje |

Domyślnie przygotowanie przypisuje obie role do wybranego zapieczętowanego środowiska uruchomieniowego. Opcja `--owner-runtime` wybiera innego, już zainstalowanego i zweryfikowanego właściciela po jego pełnym skrócie SHA-256. Jego natywny plik wykonywalny oraz deklarowane możliwości muszą spełniać wymagania wybranego backendu. Po przejrzanym zatrzymaniu zainstaluj usługi z tym samym skrótem właściciela, skrótem wybranego backendu i zakresem usługi. Aby przejrzeć inne zainstalowane role, powtórz `service install --prepare` przy zatrzymanych procesach. Zapisany plan musi nadal należeć do tej samej instancji, katalogu wykonania, zakresu i usług natywnych; jego zwalidowane środowisko prywatne jest zachowywane dokładnie, w tym sekrety nieobecne w bieżącej powłoce. Nieprawidłowe zapisane rekordy uniemożliwiają przygotowanie. Instalacja zachowuje ścisłe dopasowanie ról pod blokadą operacji środowiska uruchomieniowego i wymaga zatrzymanych procesów oraz wyciszonych usług natywnych; sam brak identyfikatora PID nie wystarcza. Nie zatrzymuje usług, nie wybiera wariantu zastępczego ani nie aktualizuje automatycznie możliwości starego właściciela. Aktualizacje obejmujące wyłącznie backend korzystają z `backend upgrade` i zachowują bieżącego właściciela.

| Platforma | Zapisywany plik |
| --- | --- |
| macOS | LaunchAgent w `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | Jednostka użytkownika systemd w `~/.config/systemd/user/omnitron-daemon.service` |

**Restarty następują wyłącznie po awarii**, dzięki czemu `up` i `down` zachowują dotychczasowe znaczenie. Łagodne wykonanie `omnitron down` kończy się kodem 0 i demon pozostaje wyłączony; awaria lub sygnał `SIGKILL` kończą proces nieprawidłowo i powodują jego ponowne uruchomienie (`KeepAlive={SuccessfulExit:false}` w launchd, `Restart=on-failure` w systemd). Instalacja usługi nie odbiera możliwości użycia `down`.

W trybie sprzężonym nadzorca uruchamia ten sam plik `daemon-entry.js`, który rozwidla `omnitron up` — jedna ścieżka kodu demona z dwoma sposobami uruchamiania — a ten punkt wejścia utrzymuje strażnika PID pojedynczej instancji, więc oba nigdy nie powiążą się jednocześnie.

## SDK deweloperskie {#development-sdk}

Od wersji Omnitron 0.4.9 uruchamianie lub ponowne uruchamianie aplikacji
źródłowej odświeża jej istniejące konteksty esbuild przed startem. Naprawiona
instalacja pakietów jest ponownie rozwiązywana nawet wtedy, gdy pliki źródłowe
aplikacji nie uległy zmianie. CLI i RPC zgłaszają powodzenie wyłącznie dla
aplikacji z potwierdzonym działaniem online; przed ponowną próbą sprawdź
nieudane lub trwające uruchomienie.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron sdk init` | Przygotuj hook pnpm w przestrzeni roboczej konsumenta oraz plik blokady dystrybucji |
| `omnitron sdk dev [checkout]` | Wybierz lokalne SDK i obserwuj jego zmiany; `--stack <name>` włącza odświeżanie obserwowanych aplikacji lokalnych |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Zbuduj SDK, uruchom zatrzymane lokalne drzewo robocze na przejrzanej infrastrukturze i kontynuuj obserwację. Dodaj `--no-watch` dla pojedynczego uruchomienia. |
| `omnitron sdk status [--stack <name>]` | Zweryfikuj importy i pokaż aktywne źródło. Dla stosu porównaj jego artefakty wyjściowe SDK oraz bieżące generacje właściciela z zapisanymi potwierdzeniami odświeżenia. Obsługuje globalną flagę `--json`. |
| `omnitron sdk prepare [checkout] --check` | Sprawdź, czy kolejny wybór wersji deweloperskiej wymaga migawki odzyskiwania. Pomiń `--check`, aby zachować ją, gdy konsumenci obsługują ruch. |
| `omnitron sdk reconcile --stack <name> --check` | Sprawdź zapisane uruchomienie SDK względem właściciela. Pomiń `--check`, aby potwierdzić przyjęte uruchomienie. |
| `omnitron sdk adopt --stack <name> --check` | Przy zatrzymanych konsumentach przejrzyj bieżące pliki. `--review <digest>` akceptuje przejrzany stan i zachowuje wcześniejszą niepewną próbę w historii. |
| `omnitron sdk registry` | Przywróć zamrożoną instalację z rejestru |
| `omnitron sdk vendored` | Przywróć zatwierdzone w repozytorium archiwa SDK i zweryfikuj integralność ich pliku blokady, zainstalowane pliki oraz pakiety przechodnie |
| `omnitron sdk recover [--stack <name>]` | Przywróć zachowane bajty SDK oraz powiązania zależności bez ponownego budowania lub instalowania |

Każde polecenie przyjmuje flagę `--project-dir <path>`. Wybór deweloperski ma
zakres lokalny dla danej maszyny. Obserwator działa na pierwszym planie w ramach
`sdk dev`; zapisanie wyboru nie tworzy obserwatora w tle. Pozostaw to
polecenie uruchomione lub wznów je po zakończeniu.

Polecenie `recover` wymaga zachowanego przejścia ze zweryfikowaną własnością
plików oraz zatrzymanych aplikacji źródłowych. Z flagą `--stack` sprawdza
również wskazany stos lokalny. Odmawia nadpisania niepowiązanych zmian lub
artefaktów wyjściowych, których własność nie została zapisana przed przerwanym
budowaniem lub instalacją. Odzyskiwanie przywraca bajty oraz powiązania; nie
uruchamia ponownie aplikacji ani nie poświadcza ich gotowości. Przed wznowieniem
pracy sprawdź wynik `sdk status` oraz przejrzany stan stosu.

Od wersji Omnitron 0.4.9 polecenie `sdk status` weryfikuje również bieżące
dane wejściowe budowania Turbo, natywnego producenta Node oraz skróty
artefaktów wyjściowych. Zgłasza aktualny build wyłącznie wtedy, gdy zgadzają
się one z zapisanym punktem kontrolnym budowania. Zmienione źródła lub
zależności, niekompletny build albo starszy punkt kontrolny wymagają ponownego
zbudowania przez `sdk dev`; inspekcja nigdy nie instaluje, nie buduje ani nie
uruchamia ponownie aplikacji.

Obserwowanie SDK wykorzystuje Xec Loader do monitorowania systemu plików. Od
wersji Omnitron 0.4.9 obserwowane katalogi i współdzielone pliki odzwierciedlają
graf zadań Turbo; dane wejściowe Turbo decydują o tym, czy zmiana wymaga
budowania. Deklaruj dane wejściowe budowania w Turbo, w tym generatory oraz
współdzieloną konfigurację. Nieobsługiwane lub nieograniczone katalogi główne
obserwacji powodują jawny błąd. Zapisy atomowe są wykrywane, zmiany są scalane,
a edycje wykonane w trakcie budowania są przetwarzane po jego zakończeniu.
Wygenerowane artefakty wyjściowe oraz zainstalowane zależności nie wywołują
pętli ponownego budowania. Anulowanie zamyka obserwatory i czeka na zakończenie
bieżącego budowania.
Zobacz [lokalny rozwój SDK i wdrożenia z rejestru](./releases.md#local-sdk-development-and-registry-deployments).

## Administrowanie projektami {#project-management}

*Projekt* to jedno repozytorium z wieloma nazwanymi stosami. Dodaj repozytorium
do rejestru jednokrotnie; konfiguracje w podkatalogach dostarczają stosy temu
właścicielowi. Zobacz [projekty i stosy](./projects.md), aby poznać zasady
komponowania i bezpiecznej konsolidacji.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron project add <name> <path>` | Dodaj repozytorium do rejestru jednokrotnie |
| `omnitron project configuration list <project>` | Wyświetl źródła konfiguracji należące do projektu |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Zaimportuj każdy stos źródłowy; opcjonalna flaga `--registration` zachowuje starszą przestrzeń nazw |
| `omnitron project configuration detach <project> <name>` | Przywróć zaimportowane źródło jako samodzielny wpis w rejestrze bez ponownego uruchamiania aplikacji |
| `omnitron project topology` (opcjonalnie projekt, `--stack <name>`) | Skonfigurowane zależności i ostrzeżenia dotyczące pokrycia; obsługuje globalną flagę `--json` |
| `omnitron project list` (alias `proj list`) | Wyświetl projekty widniejące w rejestrze |
| `omnitron project remove <name>` | Usuń z rejestru (nie usuwa plików) |
| `omnitron project scan` | Przeskanuj procedury startowe (bootstrap) aplikacji i zgłoś ich wymagania infrastrukturalne |

Aliasy: `omnitron proj` działa tak samo jak `omnitron project`.

## Obsługa stosów {#stack-management}

*Stos* (*stack*) to nazwane środowisko w obrębie projektu (typowe
wartości: `dev`, `staging`, `prod`). Stosy ograniczają wdrożenia i
infrastrukturę do podzbioru aplikacji projektu.

| Polecenie | Efekt |
| --------- | ----- |
| `omnitron stack list [-p project]` (alias `stacks list`) | Wszystkie stosy we wszystkich projektach (filtrowanie przez `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Utworzenie nowego stosu (`-t, --type local\|remote\|cluster`, domyślnie `local`; `-a, --apps` nazwy rozdzielone przecinkami lub `all`, domyślnie `all`) |
| `omnitron stack delete <project> <stack>` | Usunięcie stosu |
| `omnitron stack status <project> <stack>` | Status poszczególnych aplikacji w ramach stosu |
| `omnitron stack progress <project> [stack]` | Najnowsza obserwacja transferu zdalnego dla każdego stosu, węzła i aplikacji, wraz z identyfikatorem operacji oraz ewentualnym identyfikatorem wydania |
| `omnitron stack diagnose <project> <stack>` | Kontrole wymagań wstępnych tylko do odczytu oraz planowane zmiany przed uruchomieniem |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Podgląd administratora lub potwierdzenie [zachowanych obserwacji kontenerów](#revalidate-local). Pozostawia aplikacje zatrzymane lub uruchomione w zastanym stanie. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | Podgląd administratora lub potwierdzenie [lokalnego przeładowania modułu Lua bramy](#reload-local-gateway) na działającym lokalnym stosie z drzewa roboczego z zachowanymi kontenerami. |
| `omnitron stack prepare-release <project> <stack> <release>` | Pobranie brakującego wydania ze skonfigurowanego magazynu, sprawdzenie dopuszczenia celu i przygotowanie archiwów na stosie lokalnym |
| `omnitron stack start <project> <stack> [--release <id>]` | Uruchomienie stosu. Jawnie wskazane wydanie staje się trwałym lokalnym wyborem. Kolejne uruchomienia ponownie go używają. |
| `omnitron stack start <project> <stack> --working-tree` | Uruchomienie zatrzymanego stosu lokalnego z jego zapisanego źródła i wyczyszczenie wyboru wydania. Stosy działające wyłącznie na wydaniach odrzucają tę opcję. |
| `omnitron stack resume <project> <stack>` | Wznowienie zachowanego wydania na węzłach po potwierdzonym zatrzymaniu klastra. Wyniki częściowe i niepotwierdzone kończą się niezerowym kodem wyjścia. Sprawdź każdy węzeł w wyjściu `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Inspekcja każdego celu za pomocą `--dry-run`. Domyślny tryb zatrzymuje aplikacje i kontenery, zachowując wolumeny. Dodaj `--keep-infrastructure`, aby zatrzymać aplikacje przy zachowaniu kontenerów oraz ich przypisania własności. Podczas wykonania użyj tego samego trybu i skrótu. |
| `omnitron stack runtime <project> <stack>` | Wyświetlenie szczegółów środowiska uruchomieniowego (kontenery, porty) |

Zatrzymanie serwisowe obejmujące wyłącznie aplikacje wyłącza też ich automatyczne wznawianie
i zachowuje wybrane wydanie. Restart backendu lub właściciela nie uruchomi ich
ponownie; użyj jawnego polecenia `stack start`. Oba tryby zatrzymania współdzielą te same uprawnienia,
przegląd, barierę wykonania oraz potwierdzenia dla poszczególnych węzłów. Starszy węzeł zdalny, który nie potrafi
potwierdzić zachowania zasobów, blokuje przygotowanie zamiast uruchamiać destrukcyjny mechanizm awaryjny.
Zobacz [potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops).

### Po lokalnym restarcie Dockera {#revalidate-local}

Jeśli te same kontenery są ponownie sprawne, ale ich zaobserwowana generacja
uległa zmianie, administrator może przejrzeć dowody na działającym backendzie.
Wymaga to zapisanego stosu lokalnego będącego właścicielem swojej infrastruktury,
zachowanej alokacji oraz istniejącego zatwierdzenia uruchomienia w trybie preserve.

```bash
omnitron --json stack revalidate sample dev
```

Porównaj projekt, stos, identyfikatory kontenerów oraz zmiany na podglądzie.
Przed podjęciem decyzji o potwierdzeniu sprawdź `data.launch`.

| Co się zmieniło? | `data.launch` | Efekt potwierdzenia |
| --- | --- | --- |
| Zatwierdzenie nadal pasuje | `unchanged` | Zapisane zatwierdzenie uruchomienia pozostaje aktualne. |
| Różni się tylko natywna obserwacja | `renew` | Omnitron odnawia zatwierdzenie na podstawie tej obserwacji. |
| Poprzedniego uruchomienia nie można odtworzyć na podstawie nowych dowodów | `separate-review-required` | Monitorowanie otrzymuje nową obserwację. Zapisane zatwierdzenie uruchomienia pozostaje bez zmian. |

Jeśli uruchomienie wymaga osobnego przeglądu, sprawdź je poleceniem
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Aby potwierdzić, przekaż dokładną wartość `data.digest` do polecenia
`omnitron stack revalidate sample dev --review <digest>`. Powoduje to ponowną inspekcję
kontenerów. Zastąpienie kontenera albo zmiana właściciela, konfiguracji
lub powiązania ingress blokuje potwierdzenie. Żaden z tych kroków nie uruchamia aplikacji,
nie aprowizuje kontenerów, nie wybiera wydania ani nie wykonuje migracji.

### Przeładowanie lokalnego modułu Lua bramy {#reload-local-gateway}

Na działającym lokalnym stosie z drzewa roboczego o niezależnym przypisaniu własności, z zachowanym
kontenerem bramy, administrator może przejrzeć i przeładować pojedynczy istniejący
plik `lua/*.lua` (tryb `0644`) zmieniony między dwoma różnymi 40-znakowymi commitami
Gita, bez zatrzymywania aplikacji ani zastępowania kontenera.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Podgląd odczytuje oba commity z lokalnych obiektów Gita, sprawdza zgodność HEAD,
indeksu Gita i aktywnie zamontowanych plików z `--to`, weryfikuje cztery montowania bramy
tylko do odczytu (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`)
i zwraca `operation: "reload"` (lub `"adopt"`, gdy wcześniej potwierdzone
przeładowanie czeka już tylko na uzgodnienie z monitorem) wraz z 64-znakowym skrótem SHA-256
w polu `digest`. Potwierdź za pomocą `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Przeładowanie testuje konfigurację OpenResty, zapisuje prywatne potwierdzenie intencji w
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, wysyła jeden sygnał
`HUP`, czeka na procesy robocze uruchomione w zastępstwie pod tym samym procesem głównym i odnawia zapisane
zatwierdzenie uruchomienia tylko wtedy, gdy `launch` ma wartość `renew`. Jeśli potwierdzenie RPC zostanie utracone
podczas zatwierdzania, CLI kończy działanie niezerowym kodem wyjścia z `outcome: "unknown"` i nie
ponawia operacji automatycznie; przed podjęciem kolejnego działania sprawdź stos i ponownie wykonaj podgląd.

### Restart z zachowaną infrastrukturą {#restart-with-preserved-infrastructure}

Dla zachowanego wydania sprawdź przed wykonaniem uruchomienie w trybie zachowania infrastruktury:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Po przejrzanym zatrzymaniu użyj zwróconego skrótu dla dokładnie tego uruchomienia:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Uruchomienie w trybie zachowania ponownie sprawdza dopuszczenie wydania i natywne dowody infrastruktury.
Pomija aprowizację, konfigurację wstępną, migracje, przesyłanie zasobów statycznych oraz aprowizację
środowiska; niezgodność blokuje uruchomienie. Zmiana środowiska uruchomieniowego lub zainstalowanej ścieżki
może unieważnić wcześniejszy skrót, wymagając ponownego przeglądu.

Polecenie `stack stop --keep-infrastructure` trwale wybiera politykę zachowania. Zwykłe
uruchomienie lub autostart nie może po cichu zastąpić jej uzgodnieniem. Jawne
`--infrastructure reconcile` jest osobno przeglądaną operacją aprowizacji, konfiguracji wstępnej i
migracji. Granicę odpowiedzialności opisuje rozdział [własność infrastruktury](./infrastructure.md#infrastructure-ownership).

Przed pierwszym uruchomieniem lub po zmianie środowiska:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Ten sam raport pojawia się w sekcji **Stacks → Diagnose** w Console. JSON zawiera
`checkedAt`, `durationMs`, `status`, ustrukturyzowane `checks` oraz jawnie wskazany zakres `deferred`.
Kod wyjścia `0` oznacza, że kontrole wymagań wstępnych zakończyły się pomyślnie, być może z planowanym
tworzeniem lub pobieraniem zasobów; `1` oznacza znalezienie blokerów; `2` oznacza niekompletne dowody
lub niepowodzenie żądania. Pomyślna kontrola wymagań wstępnych nie potwierdza poprawności migracji
bazy danych ani uruchomienia aplikacji. Nie jest wykonywana żadna aprowizacja ani migracja.

Lokalne kontrole Dockera obejmują zadeklarowaną własność kontenerów, zmiany specyfikacji,
stan zdrowia, dostępność obrazów i nazwanych wolumenów, montowania typu bind oraz konflikty portów hosta.
Zdalne kontrole hosta docelowego pozostają jawnie niekompletne; uzupełniających dowodów dostarczają
`infra inspect` oraz `node check`. Konfiguracja projektu to konfiguracja załadowana przez
demona; przeładuj ją po edycji plików konfiguracyjnych projektu.

### Przeniesienie zatrzymanego stosu na przejrzany węzeł {#move-a-stopped-stack}

| Polecenie | Co ustala |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Utrwala przenośne deklaracje wdrożenia na zakwalifikowanej maszynie budującej. |
| `omnitron stack review-host-bindings <project> <stack>` | Odczytuje publiczną konfigurację hosta oraz skróty jednostek dla wydania i odbiorcy. |
| `omnitron host-config attest <profile>` oraz `omnitron host-config receive <ticket>` | Poświadcza zainstalowaną prywatną konfigurację i autoryzuje krótkotrwałą pasywną instalację na odbiorcy z systemem Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instaluje przejrzane konfiguracje hosta przy użyciu biletu odbiorcy. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Sprawdza wystawione podadresy sieci głównej Monero względem portfela za pomocą odcisków z solą odczytywanych ze standardowego wejścia. |
| `omnitron stack select-placement <project> <stack>` | Przeprowadza przegląd wydania i odbiorcy dla zatrzymanego stosu. Przekazanie zwróconego skrótu do `--review` zapisuje to rozmieszczenie. |

Decyzja o rozmieszczeniu wskazuje miejsce docelowe. Po uruchomieniu sprawdź stan środowiska uruchomieniowego i dane aplikacji. [Cykl życia wydań](./releases.md)

## Cykl życia aplikacji {#app-lifecycle}

`omnitron watch` kontroluje obserwację źródeł dla jednej aplikacji. Użyj `omnitron watch status <app>`, aby sprawdzić jej wpis w rejestrze, `omnitron watch suspend <app>`, aby wstrzymać ją podczas działania procesu, oraz `omnitron watch resume <app> <receipt>`, aby przywrócić ten wpis na potrzeby przyszłych zmian.

Te polecenia przyjmują argument `[app]`. Bez wskazania aplikacji
działają na **wszystkich** nadzorowanych aplikacjach.

Polecenia `start`, `stop` oraz `restart` używają w wersji 0.4.9 wyjścia tekstowego. Odrzucają `--json` i
`OMNITRON_OUTPUT=json` przed rozpoczęciem działania. Użyj `omnitron list --json`,
aby uzyskać ustrukturyzowaną obserwację wynikowego stanu aplikacji.

| Polecenie | Efekt |
| --------- | ----- |
| `omnitron start [app]` | Uruchomienie nazwanej aplikacji przez działającego demona. Uruchomienie dla całej floty może również uruchomić zatrzymanego demona. |
| `omnitron stop [app] [-f]` | Zatrzymanie wybranych aplikacji. Przekaż `--force`, aby wymusić zatrzymanie. |
| `omnitron restart [app]` | Zatrzymanie i ponowne uruchomienie |
| `omnitron reload [app]` | Przeładowanie nazwanej nadzorowanej aplikacji po jednym procesie potomnym naraz. Aplikacje klasyczne są restartowane. Obecne polecenie zbiorcze wywołuje pełny restart. |

Użyj pełnej nazwy aplikacji, takiej jak `omnitron start project/test/api` lub `omnitron stop project/test/api`, aby ograniczyć żądanie do jednej grupy procesów. Istniejąca aplikacja korzysta z zapisanej definicji uruchomienia, również po przeładowaniu projektu. Krótka nazwa współdzielona przez dwa stosy wymaga od operatora wskazania pełnej nazwy. Gdy brakuje zapisanego uchwytu, polecenia start i restart akceptują deklarację z odpowiadającego jej projektu i stosu. Jeśli nazwane uruchomienie nie może połączyć się z demonem, kończy się błędem. Uruchomienie demona za pomocą `omnitron up` może również uruchomić jego skonfigurowane stosy. Użyj `omnitron stop all`, aby objąć każdą nadzorowaną aplikację. Operacje te wymagają responsywnego demona. Polecenia start i stop sygnalizują błąd połączenia niezerowym kodem wyjścia. W wersji 0.4.9 polecenie restart może zwrócić kod wyjścia 0 po zgłoszeniu niedostępności demona; potwierdź zaobserwowany stan aplikacji zamiast polegać wyłącznie na tym kodzie wyjścia. Jeśli połączenie zostanie przerwane po wysłaniu żądania, sprawdź `omnitron list` przed ponowną próbą. Użyj `omnitron down`, aby jawnie wyłączyć demona.

Nazwane polecenie `stop` kontroluje bieżącą grupę procesów; **nie** utrwala
wykluczenia aplikacji we włączonym stosie. Późniejsze uruchomienie stosu lub odtworzenie przy starcie systemu
może uruchomić tę aplikację ponownie. Nie traktuj pomyślnego potwierdzenia zatrzymania jako
gwarancji, że port lub tożsamość obciążenia pozostaną dostępne dla zamiennika.
`stack stop` zapisuje trwałą intencję dla **całego stosu**; nie zastępuje
wykluczenia jednej aplikacji, gdy pozostałe aplikacje w stosie pozostają aktywne.
[Kontrakt ograniczonego właściciela](./backend-handoff.md#owner-compatibility) zapewnia
barierę niższego poziomu, ale publiczny cykl życia pojedynczej aplikacji nie udostępnia jeszcze
tej gwarancji.

## Informacje {#information}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Jeden wiersz na aplikację, a następnie po jednym na każdy proces w topologii |
| `omnitron status` | Przegląd stanu całego demona (aplikacje, czas działania, lider, infrastruktura) |
| `omnitron config [--json]` | Wyświetlenie wynikowej konfiguracji ekosystemu |
| `omnitron init [--force]` | Zapisanie projektu startowego w bieżącym katalogu. Nadpisanie istniejącej konfiguracji wymaga potwierdzenia lub jawnego podania `--force`. |
| `omnitron init --existing --check` | Podgląd deklaracji frameworków i konfiguracji dla istniejącego pakietu lub obszaru roboczego. |
| `omnitron init --existing` | Zapisanie pustej konfiguracji aplikacji i stosu do późniejszej rejestracji. |

Anulowanie monitu o nadpisanie klawiszami Ctrl+C zachowuje istniejącą konfigurację i kończy działanie z kodem wyjścia `130`. Nieinteraktywne zastąpienie pliku wymaga opcji `--force`. Od wersji Omnitron 0.4.15 flagi `--automation`, `--database` oraz `--service` wybierają niezależne możliwości dla nowego [projektu startowego](./projects.md#choose-a-project). W przypadku istniejących obszarów roboczych skorzystaj z [przewodnika rejestracji](./projects.md#bring-an-existing-project).

**Odczytywanie wierszy podrzędnych w `omnitron list`.** Każdy wcięty wiersz odpowiada jednemu wpisowi w topologii procesów aplikacji, a dwie jego kolumny przekazują informacje, których nie odda pojedyncza liczba.

Wpis puli — czyli taki, który deklaruje `instances > 1` — uruchamia kilka procesów, a wiersz wypisuje PID jednego z nich, dlatego podaje również aktualną liczbę działających workerów: `transform (worker) ×2`. Gdy ta liczba odbiega od wartości zadeklarowanej w topologii, jest wyświetlana na żółto jako `×1/2`; polecenie `doctor` zgłasza tę samą rozbieżność jako wynik diagnostyki.

Kolumna `RST` pokazuje `-`, a nie `0`, gdy nic nie zlicza restartów danego wiersza. Nadzorca prowadzi licznik restartów dla każdego procesu podrzędnego, natomiast pula nie jest procesem podrzędnym nadzorcy, więc w przypadku wiersza puli rzetelną informacją jest brak śledzenia. Wartość `0` sprawiłaby, że stany „nigdy nierestartowany” i „niezliczany” wyglądałyby identycznie.

Kolumna `UPTIME` oznacza czas działania procesu o identyfikatorze PID pokazanym w danym wierszu — nie całej aplikacji. Proces podrzędny zrestartowany godzinę temu w aplikacji działającej od tygodnia wskaże jedną godzinę.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Polecenie korzysta z tych samych ograniczonych kolektorów co widok **System** w Console. Nazwany węzeł jest odpytywany przez uwierzytelnioną sieć mesh. Dane JSON zawierają cel, czasy zbierania danych, kompletność oraz pełną migawkę. Błędy poszczególnych kolektorów sprawdzisz w polu `snapshot.unanswered`. Kod wyjścia 1 oznacza niedostępny, nieaktualny albo częściowy odczyt bądź zegar hosta zbyt mocno wybiegający do przodu. Obiekt JSON nadal zawiera wszystkie udane pomiary.

Uruchomienie stosu również udostępnia swój wynik w formacie JSON. Wartość `outcome: "confirmed"` wymaga działającego stosu, stanu online każdej zgłoszonej aplikacji oraz tego, aby nie brakowało żadnej infrastruktury ani węzłów. Częściowa odpowiedź zawiera zasoby, których dotyczy problem, i ustawia kod wyjścia 1. Przekroczenie limitu czasu transportu pozostawia wynik niepotwierdzony. Przed powtórzeniem żądania sprawdź stan stosu oraz historię wdrożeń.

## Monitorowanie {#monitoring}

Tryb rezydentny wykorzystuje niezależne usługi opiekuna (owner) i nadzorcy backendu (guardian). Informacje o przygotowaniu, odzyskiwaniu po awarii, zakresie systemowym oraz granicach obsługi awarii usługi owner znajdziesz w sekcji [podmiana backendu](./backend-handoff.md#independent-os-supervision).

### `omnitron logs [app]` {#omnitron-logs-app}

Śledzenie logów. Pomiń `[app]`, aby odczytać własny log demona.

| Opcja | Działanie |
| ------ | ------ |
| `-f, --follow` | Strumieniowanie nowych wpisów |
| `-n, --lines <N>` | Wyświetlenie ostatnich N wpisów (domyślnie `50`) |
| `-l, --level <lvl>` | Minimalny poziom ważności dla `trace`, `debug`, `info`, `warn`, `error` lub `fatal`. Użyj `unknown` albo poziomu zdefiniowanego przez aplikację, aby uzyskać dokładne dopasowanie. |
| `-g, --grep <pattern>` | Filtrowanie komunikatu wyrażeniem regularnym |
| `--file` | Odczyt z plików logów (automatyczny powrót do plików, gdy demon nie działa) |
| `--node <name-or-id>` | Odczyt zreplikowanych rekordów z jednego zdalnego węzła widniejącego w rejestrze; nigdy nie przełącza się na pliki lokalne |

Do diagnostyki produkcyjnej używaj pełnego identyfikatora aplikacji:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

Opcja `--node` rozwiązuje nazwę węzła lub unikalny prefiks identyfikatora w rejestrze i korzysta z tego samego kontraktu `OmnitronLogs.streamLogs` co Console. Flagi `--node` i `--file` wzajemnie się wykluczają. Pomiń `--node` dla maszyny lokalnej. Wyjście JSON zapisuje źródło oraz węzeł; pusty wynik nie dowodzi, że nie doszło do żadnego żądania.

### `omnitron monit` {#omnitron-monit}

Interaktywny panel terminalowy pokazujący na żywo stan poszczególnych procesów, zużycie CPU, pamięć RSS oraz liczbę restartów. Naciśnij `q`, aby wyjść; opcja `--json` jest odrzucana.

### `omnitron health [app]` {#omnitron-health-app}

Złożony raport stanu demona i aplikacji zbudowany na podstawie wskaźników `titan-health`. Pomiń `[app]`, aby uzyskać pełne podsumowanie demona; polecenie obsługuje `--json` i kończy działanie niezerowym kodem wyjścia, gdy ogólny stan jest obniżony (degraded) lub nieprawidłowy (unhealthy).

### `omnitron metrics [app]` {#omnitron-metrics-app}

Migawka bieżącego zużycia CPU, pamięci, opóźnień, liczników RPC oraz potwierdzenia zapisu metryk (`storage.status`). Obsługuje `--json`.

| Opcja | Działanie |
| --- | --- |
| `--local-postgres-waits` | Przegląd zagregowanych oczekiwań i liczników tabel przy użyciu lokalnego profilu PostgreSQL płaszczyzny sterowania |

### `omnitron health-check [app]` {#omnitron-health-check-app}

Sprawdza stan zgłaszany przez aplikację, zadeklarowaną gotowość oraz dostępność HTTP/TCP. Działający proces ani odpowiedź HTTP 200 nie unieważniają nieudanego testu aplikacji. Bez nazwy aplikacji obejmuje każdą lokalną aplikację oraz zadeklarowaną infrastrukturę stosu.

Użyj `omnitron --json health-check [app]`, aby uzyskać ten sam ustrukturyzowany raport. Tak tryb czytelny dla człowieka, jak i tryb JSON kończą się kodem wyjścia 1, gdy dowolny test ma stan degraded lub unhealthy; wyjście JSON zachowuje poszczególne testy oraz ich przyczyny.

### `omnitron discover` {#omnitron-discover}

Skanuje lokalne kontenery Docker oraz hosty SSH widniejące w rejestrze za pośrednictwem `OmnitronDiscovery.scanAll`, aby wykryć obsługiwane przez Omnitron procesy i kontenery, które nie są jeszcze śledzone w rejestrze. Przydatne podczas przejmowania istniejącej floty.

## Skalowanie {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Zmienia rozmiar jednej zadeklarowanej puli procesów w działającej aplikacji bootstrap. Nazwa procesu jest wymagana; aplikacji klasycznych ani procesów singleton nie można skalować w ten sposób. Liczba musi być dodatnią bezpieczną liczbą całkowitą. Pula o stałym rozmiarze akceptuje wartości od 1 do skonfigurowanego `maxInstances` (lub do zadeklarowanego rozmiaru, gdy maksimum nie zostało ustawione). Pula automatyczna zachowuje zadeklarowany rozmiar początkowy jako minimum i korzysta ze skonfigurowanego maksimum albo czterokrotności rozmiaru początkowego, jeśli go nie podano.

Operacja zmienia skład działającej puli do czasu restartu. Nie nadpisuje konfiguracji aplikacji; restart przywraca zadeklarowany rozmiar, a skalowanie automatyczne pozostaje aktywne. Wynik zwraca zaobserwowaną liczność wybranej puli. Dla agentów `omnitron --json scale <app> <count> --process <name>` zwraca żądanie, obserwację oraz `lifetime: "until-restart"`. Jeśli wysłane żądanie przekroczy limit czasu lub jego wynik jest nieznany, sprawdź stan tej puli przed ponowieniem próby.

Usługa owner musi ogłaszać możliwość `processPoolResize@1`. Starszy owner odrzuca żądanie bez wprowadzania zmian w aplikacji. Zaktualizowanie samego backendu nie dodaje tej możliwości do już działającego procesu owner.

## Diagnostyka {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Pojedyncze przejście przez całą instalację, zgłaszające problemy wraz z dowodami pozwalającymi je zidentyfikować oraz poleceniem, które je usuwa.

Polecenie odczytuje bazę danych bezpośrednio, a nie przez demona, ponieważ demon z brakującym schematem nadal bez problemu odpowiada na wywołania RPC.

**Co jest sprawdzane.** Pole `id` każdego wyniku zaczyna się od nazwy obszaru, z którego pochodzi, więc poniższa tabela odpowiada dokładnie liście używanej na wyjściu:

| Obszar | Zakres kontroli |
| ---- | ---------------- |
| `daemon` | Czy odpowiada, jak szybko, czy niedawno się restartował oraz czy agreguje metryki |
| `app` | Obsługiwane aplikacje i ich podprocesy oraz zestawienie portów, które deklarują, z portami, na których faktycznie odpowiadają |
| `disk` | Wolne miejsce w systemie plików instancji oraz stan macierzy Linux RAID lub dysków NVMe. [Sprawdź alert przestrzeni dyskowej](./diagnostics.md#host-storage-health). |
| `infra` | Kontenery infrastruktury, ich stan, opublikowane porty oraz kontenery odłączone od stosu |
| `db` | Osiągalność, tabele wymagane przez demona, oczekujące migracje oraz tabele rozdęte (bloated), a nie jedynie duże |
| `build` | Źródła nowsze niż ich artefakty budowania, nigdy niezbudowane źródła oraz demon starszy niż uruchomiony w nim build |
| `webapp` | Czy konsola jest serwowana i czy jej proxy dociera do demona |
| `logs` | Pojedynczy komunikat dominujący wśród błędów z danego dnia; powtarzalność dominująca mimo braku jednego wyróżniającego się komunikatu; linie zapisane dwukrotnie; operacje ponawiane bez limitu |
| `alerts` | Włączone reguły alertów, których wyrażenie nigdy nie może się wyzwolić |
| `metrics` | Czy w ogóle napływają jakiekolwiek odczyty CPU lub pamięci |
| `project` | Konfiguracja każdego projektu ujętego w rejestrze, czytana z pliku zamiast z demona |
| `auth` | Które metody RPC odpowiadają bez poświadczeń oraz czy demon jest osiągalny spoza tego hosta |
| `doctor` | Test, który sam zakończył się błędem, aby żadna luka w kontroli nie pozostała przemilczana |

| Opcja | Działanie |
| ------ | ------ |
| `--json` | Wyjście do odczytu maszynowego (patrz niżej) |

Kod wyjścia wynosi `1`, gdy dowolny wynik ma poziom ważności `error`, dzięki czemu polecenie sprawdza się jako bramka CI.

**Co oznacza „nie znaleziono problemów”.** Test, którego nie można uruchomić, jest raportowany oddzielnie od testu, który się wykonał i nic nie znalazł:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Nieosiągalna baza danych unieruchamia pięć testów, a nieodpowiadający demon — siedem. Bez tej sekcji cicha luka w kontroli i czysty wynik wyglądałyby na wyjściu identycznie, kierując operatora w przeciwne strony.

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

`ok` oznacza „niczego nie znaleziono”, natomiast `complete` — „sprawdzono wszystko”. Bramka odczytująca wyłącznie `ok` nie odróżni zdrowej instalacji od niesprawdzonej.

Wyniki mają stabilny identyfikator `id` — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` itd. Wpis `skipped` podaje identyfikator, pod którym test zgłosiłby wynik, albo `prefix.*`, jeśli dany test zwraca kilka identyfikatorów.

Identyfikator `project.config-unloadable` warto znać zawczasu: demon odmawia uruchomienia z konfiguracją, której nie potrafi wczytać, zamiast startować bez żadnych aplikacji, więc ten wynik odpowiada komunikatowi, jaki zwróciłoby nieudane `omnitron up` w katalogu projektu. Test odczytuje pliki bezpośrednio, zamiast odpytywać demona, ponieważ demon przechowujący konfigurację wczytaną wiele godzin wcześniej nie wie, że plik został w międzyczasie zmieniony.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Szczegółowa diagnostyka aplikacji — udostępniane usługi, podział zużycia pamięci oraz oczekujące żądania.

| Opcja | Działanie |
| ------ | ------ |
| `--graph` | Wyrenderowanie bieżącego grafu zależności DI zamiast zestawienia pamięci i usług |
| `--format <mermaid|dot|json>` | Format grafu (domyślnie `mermaid`) |
| `--focus <token>` | Ograniczenie grafu do jednego tokenu i jego domknięcia |
| `--direction <ancestors|descendants|both>` | Kierunek domknięcia (domyślnie `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Wywołanie metody RPC na nadzorowanej aplikacji:

```bash
omnitron exec api users findById u_42
```

Argumenty są parsowane jako JSON, jeśli mają postać JSON-a, a w przeciwnym razie jako ciągi znaków.

### `omnitron env <app>` {#omnitron-env-app}

Wyświetla wynikowe zmienne środowiskowe aplikacji (po scaleniu nadpisań z poziomu projektu, stosu i samej aplikacji), domyślnie maskując wartości sekretów. Obsługuje `--json`.

| Opcja | Działanie |
| --- | --- |
| `--reveal` | Wyświetlenie wartości sekretów jawnym tekstem (tylko rola `admin`; wywołuje `OmnitronDaemon.revealEnv` i zapisuje wpis w dzienniku audytu) |

## Zdalne demony {#remote-daemons}

Dla węzłów lokalnych i zdalnych stosuj te same [testy ról i procesów](#check-a-running-node).

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Dodanie zdalnego demona do rejestru (domyślny port `9700`) |
| `omnitron remote remove <alias>` | Usunięcie z rejestru |
| `omnitron remote list` | Lista zdalnych demonów widniejących w rejestrze |
| `omnitron remote status <alias>` | Sprawdzenie działających ról, obserwacji usługi owner oraz procesów aplikacji |

## Operacje na flocie {#fleet-operations}

Agregacja danych ze wszystkich hostów zdalnych (oraz lokalnego demona).

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron fleet status` | Stan całej floty |
| `omnitron fleet health` | Kondycja całej floty |
| `omnitron fleet metrics` | Zagregowane metryki dla całej floty |

W przypadku zapisanego w rejestrze systemu Linux postępuj zgodnie z opisem [dostarczania i przełączania](./cluster.md#linux-system-delivery).
W przypadku zasobów aplikacji zobacz [przygotowanie i publikację bramy](./releases.md#prepare-gateway).

## Klaster (wybór lidera) {#cluster-leader-election}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron cluster status` | Potwierdzone uprawnienia, powód, aktualność dzierżawy, epoka oraz operacje objęte fencingiem odbiorcy. Obsługuje `--json` |
| `omnitron cluster step-down` | Zwolnienie bieżącej dzierżawy jako administrator |

Operacje klastrowe wymagają ustawienia `cluster.enabled: true` w konfiguracji
demona.

## Sekrety (szyfrowane w spoczynku) {#secrets-encrypted-at-rest}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron secret set <key>` | Zapis sekretu przez ukryte wprowadzanie w terminalu lub stdin |
| `omnitron secret set <key> --stdin` | Jawne wejście stdin na potrzeby automatyzacji |
| `omnitron secret get <key>` | Odczyt odszyfrowanego sekretu |
| `omnitron secret list` | Lista wszystkich kluczy (wartości pozostają ukryte) |
| `omnitron secret delete <key>` | Usunięcie sekretu |

Demon przechowuje zaszyfrowaną kopertę w swoim magazynie stanu SQLite; dawny plik
`~/.omnitron/secrets.enc` stanowi jedynie źródło migracji ze starszych wersji.
Wyłączne prawo zapisu do sejfu ma działający demon. Odrzucony zapis RPC nigdy nie
przechodzi awaryjnie na bezpośrednią modyfikację jego plików.

Pomiń wartość, aby wprowadzić ją w terminalu bez wyświetlania znaków, albo
przekaż ją z bezpiecznego źródła na stdin. Limit wejścia wynosi 64 KiB; pojedynczy
końcowy LF lub CRLF jest usuwany. Puste wejście oraz sprzeczne źródła —
argument pozycyjny i `--stdin` — są odrzucane. Wartości pozycyjne pozostają
obsługiwane dla zgodności, lecz generują ostrzeżenie, ponieważ historia powłoki
i argumenty procesu mogą je ujawnić. Polecenie `secret get` celowo wypisuje
wartość; używaj go wyłącznie wtedy, gdy takie wyjście jest zamierzone.

W konfiguracji projektu umieszczaj referencje, na przykład
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referencje
ograniczają, która aplikacja otrzyma daną wartość. Nie umieszczaj danych
uwierzytelniających w plikach źródłowych, pakietach frontendowych ani argumentach
poleceń. Szyfrowanie w spoczynku nie zwalnia z konieczności ochrony hasła sejfu,
kopii zapasowych stanu oraz konta hosta.

Zdalne wdrażanie przesyła rozwiązaną konfigurację oraz środowisko migracji przez
kanał SSH stdin w Xec zamiast osadzania danych uwierzytelniających w argumentach
poleceń. Istniejąca dzierżawa wdrożeniowa nadal izoluje te operacje (fencing).
Konfiguracja węzła jest materializowana w prywatnych plikach (0600), dzięki czemu
aplikacje mogą uruchamiać się ponownie niezależnie od kontrolera; administrator
danego hosta może je odczytać. Wyjście migracji przechodzi przez wspólny
mechanizm maskowania danych diagnostycznych, ale same aplikacje nadal muszą unikać
wypisywania wartości sekretów. Nieudane lub przerwane migracje nie są
automatycznie ponawiane: sprawdź ich rejestr operacji (ledger), zanim zdecydujesz
o ponownym uruchomieniu.

## Wdrażanie {#deployment}

### Wdrażanie i wycofywanie stosu {#stack-deployment-and-rollback}

Zbudowane wydanie wdrażaj poleceniem `omnitron stack start <project> <stack> --release <id>`.
Powrót do poprzedniego wydania wykorzystuje ten sam przepływ pracy ze
sprawdzonym wcześniejszym identyfikatorem. Nadal obowiązują dopuszczenie
(admission), właściwe kontrole transferu oraz sprawdzanie gotowości. W przypadku
stosu lokalnego zobacz [Przypnij stos lokalny](./releases.md#pin-a-local-stack),
gdzie opisano przygotowanie, kontrolowane przełączanie i wycofywanie.

Polecenia `omnitron deploy app` oraz `omnitron rollback` są zachowane wyłącznie
jako jawne odmowy: kończą się niezerowym kodem wyjścia bez wprowadzania zmian w
aplikacjach. Ich dawna ścieżka dla pojedynczej aplikacji potrafiła zrestartować
bieżący kod, ale nie mogła zainstalować wskazanej wersji ani przywrócić
wcześniejszego artefaktu. Odpowiadające im mutacje RPC również odmawiają
wykonania przed jakimikolwiek zmianami w bazie danych lub procesach. Akceptacja
etykiety strategii w rekordzie historycznym nie oznacza obsługi wdrożeń typu
rolling, blue-green ani canary.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Zbuduj artefakt aplikacji bez jego wysyłania ani uruchamiania. Aby zbudować
wydanie z commitami źródłowymi, manifestami i bramkami weryfikacji, użyj
`omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Wyświetla adresy onion usług ukrytych Tor dla każdego kontenera Tor na tym
komputerze albo zawęża wynik do pojedynczego `[project]` i `[stack]`. Obsługuje
globalną flagę `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktura {#infrastructure}

Obsługa kontenerów infrastruktury (Postgres / Redis / MinIO / niestandardowych)
udostępnianych na podstawie `omnitronConfig.infrastructure` danej aplikacji.

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron infra up` | Udostępnienie i uruchomienie wszystkich usług infrastruktury |
| `omnitron infra down` | Usunięcie kontenerów należących do bieżącej samodzielnej konfiguracji z zachowaniem ich wolumenów. Przestarzała opcja `--volumes` jest odrzucana. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspekcja tego hosta albo rozwiązanie stosu zapisanego w rejestrze i wyświetlenie jego lokalnych kontenerów lub zdalnych obserwacji dla poszczególnych węzłów. [Odczytywanie inwentarza](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Podgląd logów jednej lub wszystkich usług infrastruktury |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwarcie powłoki PostgreSQL lokalnego stosu lub jednorazowe wykonanie zapytania SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwarcie powłoki Redis lokalnego stosu lub wykonanie polecenia Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Z opcją `--stack`: przegląd (`--dry-run`), wykonanie (`--review` + `--request-id` po zatrzymaniu aplikacji z `--keep-infrastructure`) albo sprawdzenie stanu (`--status`) migracji przez zapisanego w rejestrze właściciela stosu (`OmnitronProject`). Bez `--stack` w samodzielnym ekosystemie uruchamia skrypty `pnpm run migrate` obszaru roboczego w kolejności zależności. Zobacz [Migracje baz danych](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Ponowne utworzenie własnych kontenerów z wykorzystaniem ich istniejących wolumenów. |

Bezpośrednie mutacje infrastruktury wymagają instalacji samodzielnej. W przypadku
projektów deklarujących nazwane stosy używaj cyklu życia projektu i stosu do
udostępniania lub usuwania kontenerów. Przyłączony węzeł wymaga dopuszczenia za
pośrednictwem protokołu cyklu życia klastra. Bezpośrednie operacje na kontenerach
weryfikują własność i przed usunięciem używają zaobserwowanego identyfikatora
Docker.

## Potoki (automatyzacja Xec) {#pipelines-xec-automation}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron pipeline check <file>` | Walidacja definicji JSON i jej grafu zależności w trybie offline. |
| `omnitron pipeline list` | Lista wszystkich potoków |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Utworzenie definicji JSON albo zastąpienie sprawdzonej rewizji bez nadpisywania równoległych zmian |
| `omnitron pipeline run <id> [--params-file <file>]` | Odczyt bieżącej rewizji i zgłoszenie jej do wykonania |
| `omnitron pipeline status <runId> [--json] [--output]` | Inspekcja kroków, prób, stanu oraz opcjonalnie zachowanego wyjścia |
| `omnitron pipeline cancel <runId>` | Żądanie anulowania i oczekiwanie na obsługiwane wykonanie |

Wszystkie metody RPC potoków wymagają uprawnień `admin`. Parametry są danymi, a
nie podstawieniami w kodzie źródłowym. Nieudane, anulowane i przerwane
uruchomienia powodują zwrócenie niezerowego kodu wyjścia przez polecenie statusu.
Definicje, limity oraz sposób odzyskiwania opisano w sekcji
[Automatyzacja Xec](./automation.md).

## Kopie zapasowe {#backups}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron backup create [database]` | Tworzy kopię zapasową jednej bazy danych albo, bez argumentu, każdej lokalnie udostępnionej bazy danych stosu |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Zapisuje bieżącą zawartość obiektową jednego zasobnika |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Zapisuje tożsamość onion jednego stosu |
| `omnitron backup full` | Przechodzi przez bazy danych stosów, zadeklarowane zasobniki MinIO, klucze Tor oraz stan demona na tym hoście |
| `omnitron backup list` | Wyświetla listę kopii zapasowych wraz z ich identyfikatorem, stosem, celem i zasobnikiem |
| `omnitron backup restore <id>` | Przywraca kopię do zapisanego źródła |
| `omnitron backup schedule <target> <cron>` | Planuje harmonogram dla jednej bazy danych, wszystkich baz (`all`) albo pełnego przebiegu (`full`) |
| `omnitron backup schedules` | Wyświetla skonfigurowane harmonogramy, ich ostatni wynik i następne uruchomienie |
| `omnitron backup unschedule <target>` | Usuwa harmonogram |

Aby pominąć jedną lokalną bazę danych w cyklicznym przebiegu `all` lub `full`, skonfiguruj
[wykluczenie bazy danych z harmonogramu](./configuration.md#scheduled-database-exclusions)
na demonie, który jest właścicielem jej harmonogramu. Polecenie `omnitron backup schedules` wskazuje
bazy danych dostępne wyłącznie do ręcznego tworzenia kopii zapasowych. Jego wyjście JSON zawiera załadowane
pole `scheduledDatabaseExclusions` oraz `excludedDatabases` dla każdego przebiegu. Ręczne wykonanie
`omnitron backup create catalog/dev/cache` nadal zapisuje wybraną bazę danych.

Dla kopii zapasowych zasobów podawaj jawnie projekt i stos. Infrastruktura zachowana
na czas zatrzymania procesów zapisujących aplikacji pozostaje adresowalna. Demon weryfikuje
własność kontenera i używa jego niezmiennego identyfikatora. Indeks archiwów zapisuje
projekt, stos oraz zasobnik; operacja przywracania odrzuca niedostępne źródło zamiast
wybierać inny stos. Starsze archiwa bez metadanych pochodzenia wymagają dokładnie
jednego kwalifikującego się lokalnego celu. Starsze archiwa obiektowe odnoszą się do zasobnika `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Tworzenie i przywracanie kopii wymaga uprawnień administratora. Klienci CLI oraz Console współdzielą
kontrakt Netron `OmnitronBackups`; metoda `createArtifactBackup` przyjmuje
`{ project, stack, kind: 'storage-objects', bucket }` albo
`{ project, stack, kind: 'tor-keys' }`.

Przebieg `full` raportuje każdy cel niezależnie, w tym spisy niezadeklarowanych zasobników
oraz błędy. Obejmuje udostępnione zasoby na demonie odbierającym żądanie;
nie komunikuje się automatycznie ze zdalnymi demonami. Spis zasobników MinIO pochodzi
z zadeklarowanej w stosie listy `buckets`. Jawne utworzenie kopii artefaktu może wskazać inny
zasobnik w tej samej udostępnionej usłudze.

Zawartość obiektów jest przesyłana strumieniowo przez współdzielony potok kopii zapasowych z ograniczoną współbieżnością.
Każda operacja posiada prywatny katalog poświadczeń; poświadczenia nie pojawiają się w
argumentach poleceń na hoście. Migawka jest publikowana dopiero po zakończeniu transferu oraz walidacji
archiwum. Zmiany spisu obiektów w trakcie kopiowania, nieobsługiwane nazwy obiektów oraz nazwy
kolidujące w przenośnym systemie plików powodują jawny błąd.

Te archiwa obiektowe zachowują bieżące bajty, a nie historię wersji S3, polityki,
metadane obiektów ani tagi. Pełny przebieg nie stanowi atomowej migawki obejmującej wiele usług.
Wycisz procesy zapisujące, gdy wymagana jest spójność na poziomie aplikacji. Przywracanie nadpisuje
zarchiwizowane klucze, pozostawia inne klucze nienaruszone i wymaga istniejącego zasobnika. Jeśli przywracanie
zostanie przerwane, uzgodnij stan miejsca docelowego przed wznowieniem procesów zapisujących.

Zrzuty baz danych korzystają z prywatnego pliku roboczego oraz jednego terminu granicznego dla lokalnego procesu,
kompresji, zapisu plików i publikacji. Domyślny limit czasu transferu bazy danych wynosi
30 minut na zrzut lub przywracanie. Konfiguruje się go na każdym demonie zgodnie z opisem w sekcji
[polityka kopii zapasowych baz danych](./configuration.md#database-backup-policy). Plik docelowy
jest tworzony na wyłączność; istniejący plik nigdy nie jest nadpisywany. Zawartość pliku oraz
zawierający go katalog są synchronizowane przed potwierdzeniem pomyślnej publikacji. Jeśli publikacji
lub indeksowania nie można potwierdzić, kompletny plik docelowy zostaje zachowany, a błąd
wskazuje ten plik oraz niepewność co do stanu operacji. Sprawdź tę ścieżkę i indeks kopii zapasowych przed
powtórzeniem operacji.

Historyczne rekordy `.meta.json` są usuwane dopiero wtedy, gdy indeks SQLite trwale
potwierdzi tę samą tożsamość i metadane. Błąd bazy danych, sprzeczny rekord albo
nieudane usunięcie pliku powodują zachowanie źródła na potrzeby późniejszej próby. Chroni to indeks;
nie weryfikuje natomiast, czy archiwum pozwoli przywrócić dane aplikacji.

Nieudane żądania, częściowe utworzenie kopii oraz pusty przebieg zwracają niezerowy
kod wyjścia CLI. Przywracanie oraz modyfikacje harmonogramów wymagają pozytywnego potwierdzenia.
Polecenia odczytu odróżniają brak danych diagnostycznych od pustego indeksu i nadal
pokazują nieobjęte kopiami stosy, gdy nie istnieją żadne kopie zapasowe ani harmonogramy. Wcześniejszy nieudany
przebieg z harmonogramu pozostaje ostrzeżeniem w skądinąd udanym zapytaniu o status.

Polecenie `omnitron backup schedules` raportuje obowiązujący limit czasu transferu bazy danych obok
harmonogramów i ich ostatnich wyników; opcja `--json` zwraca te same dane diagnostyczne.
Przekroczenie limitu czasu oznacza niepowodzenie operacji, nigdy udaną częściową kopię zapasową.
Przywracanie baz PostgreSQL ignoruje osobiste pliki startowe `psql` i zatrzymuje się na pierwszym błędzie
SQL. Ani błąd SQL, ani przekroczenie czasu nie wycofują poleceń już zastosowanych w
bazie docelowej: przywracanie nie jest jedną transakcją. Pozostaw procesy zapisujące zatrzymane i
sprawdź miejsce docelowe przed podjęciem decyzji, czy przywracać ponownie, czy odzyskać dane
w inny sposób.

Zakończenie pracy lokalnego klienta Docker nie dowodzi, że jego polecenie działające wewnątrz kontenera się
zatrzymało. Potok zgłasza nierozstrzygnięte czyszczenie zamiast twierdzić, że proces został zakończony.
Limit czasu bazy danych dotyczy każdego zrzutu lub przywracania PostgreSQL na tym demonie;
transfery S3 oraz archiwa Tor mają osobne limity. Nadpisania dla pojedynczych baz danych oraz
weryfikowane kończenie poleceń exec wewnątrz kontenera nie są zaimplementowane.

### Sprawdzanie i uzgadnianie pojedynczej operacji {#backup-operation-recovery}

**Dostępne od wersji Omnitron 0.4.13.** Polecenia te udostępniają istniejący
kontrakt operacji `OmnitronBackups`. Korzystają z tych samych potwierdzeń co kontroler;
nie ma osobnego rejestru zadań CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

Polecenie `omnitron backup operations` wyświetla niezakończone próby tworzenia i przywracania kopii zapasowych. Z pełnym identyfikatorem UUID
odczytuje daną próbę wraz z jej historią stanów końcowych. Inspekcja jest operacją tylko do odczytu.
Anulowanie i uzgadnianie wymagają uprawnień administratora oraz podania dokładnej sprawdzonej
rewizji. Nieaktualna rewizja kończy się błędem bez pobierania nowszej wersji i
powtarzania akcji.

Polecenie `reconcile` obserwuje to samo wykonanie; nigdy nie powtarza zrzutu ani przywracania.
Polecenie `cancel` prosi właściciela o zatrzymanie tej próby i oczekuje na ograniczone czasowo potwierdzenie.
Pomyślne uzgodnienie może zwrócić **nieudaną** kopię zapasową: oznacza to potwierdzenie zatrzymania
jej wykonania, a nie utworzenie archiwum. Niezakończony lub nieznany
wynik zwraca niezerowy kod wyjścia oraz kod `BACKUP_OUTCOME_UNCONFIRMED` wraz z pełnym
potwierdzeniem w błędzie JSON. Próba niepoddana przeglądowi zachowuje swoją rezerwację zasobu. Żadne z tych poleceń nie promuje
niekompletnego archiwum ani nie wymyśla identyfikatora kontenera, gdy jego utworzenie nie zostało potwierdzone.

W backendzie zbudowanym z rewizji `982499fb` transfer bazy danych, który przekroczył limit czasu, nosi
kod `BACKUP_DEADLINE_EXCEEDED`. Przed podjęciem działań sprawdź pole `state`. Potwierdzenie o stanie `failed`
oznacza, że wykonanie zostało zakończone. Potwierdzenie o stanie `unknown` oznacza, że termin upłynął
i wykonanie nadal wymaga uzgodnienia. Identyfikator UUID operacji wiąże
potwierdzenie z diagnostyką demona zawierającą fazę transferu oraz rozmiar archiwum
w bajtach. We wcześniejszych kompilacjach sprawdź pasujący przebieg z harmonogramu lub błąd demona,
gdy potwierdzenie raportuje jedynie `BACKUP_FAILED`.

### Przegląd kopii zapasowej o nieznanym stanie {#backup-unknown-review}

**Dostępne od wersji Omnitron 0.4.13.** Gdy uzgadnianie przez wykonawcę nie może ustalić
wyniku kopii zapasowej bazy danych, administrator może użyć polecenia `omnitron backup acknowledge`,
aby zezwolić na wykonanie nowej kopii bez twierdzenia, że poprzednia zakończyła się powodzeniem, niepowodzeniem lub zatrzymaniem:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Polecenie zapisuje uwierzytelniony podmiot, powód, znacznik czasu oraz rewizję poddaną przeglądowi
w pierwotnym potwierdzeniu. Jego stan pozostaje `unknown`; nie ma dowodu
zakończenia ani certyfikowanego archiwum. Istniejące archiwa oraz nierozstrzygnięte pliki robocze
pozostają nienaruszone. Stary identyfikator operacji nie może zostać uruchomiony ponownie. **Nowy** identyfikator kopii zapasowej może
zarezerwować bazę danych, podczas gdy przywracanie i inne działania na tym zasobie pozostają zablokowane,
dopóki natywne uzgodnienie nie potwierdzi, że stare wykonanie się zatrzymało lub nie istnieje.
Kontroler odmawia wykonania przeglądu, dopóki nadal jest właścicielem próby albo przygotowuje
przekazanie środowiska uruchomieniowego. Polecenie `backup operations` nadal wyświetla próby o nieznanym stanie poddane przeglądowi.

Zerowy kod wyjścia potwierdza jedynie zatwierdzenie przeglądu. Po przerwanej
odpowiedzi sprawdź pierwotne potwierdzenie zamiast powtarzać decyzję z
nowszą rewizją. Anulowanie oraz uzgadnianie zachowują własne kontrole wyniku.

W przypadku kontrolera starszego niż ten mechanizm RPC flaga `--offline` korzysta z tego samego dziennika operacji.
Wymaga zatrzymania wszystkich nadzorowanych usług w ramach normalnego cyklu życia,
czystego wyłączenia zapisanego właściciela i natywnego dowodu stanu procesów oraz wybranego środowiska uruchomieniowego
obsługującego przegląd kopii zapasowych. Polecenie **nie** zatrzymuje usług samodzielnie. Przygotuj
okno serwisowe oraz plan wycofania przed użyciem tej ścieżki; standardowe polecenie w trybie online
nie wymaga wyłączania na kontrolerze obsługującym tę funkcję.

Po zapisaniu przeglądu wybór środowiska uruchomieniowego, wymiana backendu oraz odzyskiwanie
odrzucają kontroler, który nie potrafi zachować jego historii i ograniczenia przywracania.
Wycofanie musi zachować zgodny backend, nawet jeśli wydania aplikacji albo
właściciel wykonania wrócą do poprzednich wersji. Jest to decyzja o dopuszczeniu,
a nie naprawa brakującego potwierdzenia wykonania.

Harmonogramy są zachowywane między restartami demona; nie uruchamiają się jednak, gdy demon nie działa.
Aktywne tworzenie kopii, przywracanie oraz zaplanowana retencja blokują przekazanie backendu. Przygotowanie
wstrzymuje przyjmowanie harmonogramów, a przerwane przekazanie ponownie aktywuje zapisane harmonogramy.

Omnitron 0.4.9 zabezpiecza także jawne operacje `OmnitronBackups.deleteBackup` mechanizmem fencing.
Usuwanie archiwów odbywa się asynchronicznie, dzięki czemu kasowanie dużych plików nie zatrzymuje
RPC ani sygnałów heartbeat. Przywracanie oraz usuwanie pojedynczego archiwum są wykonywane sekwencyjnie; niezależne
archiwa pozostają niezależne. Usunięcie jest potwierdzane dopiero po usunięciu plików oraz
wpisu w indeksie. W razie błędu sprawdź zgłoszony identyfikator przed ponowieniem próby:
pliki mogą już nie istnieć, podczas gdy indeks zachowuje informację o niedokończonym czyszczeniu.
Wyświetlanie listy nigdy nie kończy takiego usuwania w sposób niejawny.

## Kubernetes {#kubernetes}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron k8s pods [namespace]` | Wyświetla listę podów Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Skaluje deployment |

## Węzły (maszyny infrastrukturalne) {#nodes-infrastructure-machines}

Dodawaj maszyny fizyczne lub wirtualne do operacji na flocie i zdalnych
wdrożeń. W przeciwieństwie do `remote daemons`, węzły są celami SSH, na
których demon może działać, ale nie musi.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Zapisane węzły i ostatnio zaobserwowana łączność. `--json` zwraca pełne identyfikatory w `data.nodes`. |
| `omnitron node add ...` | Dodaje węzeł (zobacz flagi poniżej) |
| `omnitron node update <id> ...` | Aktualizuje węzeł |
| `omnitron node remove <id>` (alias `rm`) | Usuwa węzeł |
| `omnitron node check [id]` | Sprawdza łączność (dla wszystkich węzłów, jeśli pominięto argument) |
| `omnitron node ssh-keys` | Wyświetla dostępne klucze SSH z `~/.ssh/` |
| `omnitron node reconcile <node>` | Sprawdza historyczne niezweryfikowane metryki; tylko dla administratora |
| `omnitron node alert-drill <node> [--reconnect]` | Kolejkuje i weryfikuje [oznaczony incydent testowy](./observability.md#alert-drill) z jednego przyłączonego workera. Wymaga uprawnień administratora. |

W automatyzacji floty używaj `omnitron --json node list`. Każdy węzeł zawiera pełny identyfikator, punkty końcowe, środowisko uruchomieniowe, tagi oraz najnowszy status. Wartość null w polu statusu oznacza, że kontroler nie ma jeszcze żadnej obserwacji. To samo polecenie działa także ze starszymi kontrolerami.

Narzędzia przeglądarkowe i CLI interpretujące surowe wyniki sprawdzania węzłów
mogą importować `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` oraz typy
`OmnitronCheck` / `OmnitronFinding` z pakietu `@omnitron-dev/omnitron/node-check`.
Mechanizm ten klasyfikuje każdą obserwację jako
`'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
dzięki czemu przekroczenia czasu SSH lub zniekształcone dane wyjściowe nigdy nie
są błędnie odczytywane jako `not-installed` ani `not-running`.

W przypadku uwierzytelniania kluczem SSH rejestr węzłów przechowuje odwołanie do pliku albo zaszyfrowany klucz prywatny. Podczas odczytu lub edycji węzła dla klucza osadzonego wyświetlana jest opcja **Keep stored key** (zachowaj zapisany klucz). Zmiana hosta, portu lub konta SSH węzła wymaga jawnego wyboru poświadczenia. Istniejące klucze osadzone są przenoszone do sejfu podczas uruchamiania. Jeśli sejf jest niedostępny, oryginalne poświadczenie jest zachowywane na potrzeby odzyskiwania, a kontroler zgłasza oczekującą migrację.

Polecenie `node reconcile` działa w trybie tylko do odczytu, chyba że podano flagę
`--restore`. Porównuje zachowane próbki źródłowe z bazą PostgreSQL na podstawie
oryginalnego znacznika czasu, wartości i znormalizowanych etykiet. Pasujące próbki
są wykorzystywane ponownie, a brakujące odtwarzane w ramach trwałej transakcji
zapisu Titan. Źródło akceptuje dowód dopiero po zatwierdzeniu tej transakcji.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

Flaga `--pages` ma domyślną wartość `1` i przyjmuje zakres `1..2000`; strona zawiera
co najwyżej 256 wpisów i 2 MiB danych. Wyjście JSON zawiera liczniki, nierozwiązane
wiersze źródłowe oraz obiekt `continuation`. Wznawiaj jego wartości `after`,
`through` i `epoch` za pomocą flag `--after`, `--through` oraz `--epoch`. Po
nieudanym potwierdzeniu odbioru ponów próbę z tym samym kursorem. Powtórzenie
zakończonej naprawy nie tworzy nowych próbek.

Źródło musi obsługiwać protokół uzgadniania. Starszy węzeł bez niezweryfikowanych
wpisów odpowiada jako operacja pusta (no-op). W przypadku starszego węzła z lukami
przygotuj zgodną aktualizację albo zatwierdzonego workera serwisowego — polecenie
nie wykonuje po cichu kodu przez SSH. Zobacz [uzgadnianie danych historycznych](./cluster.md#reconcile-historical-metric-receipts).

### Flagi `omnitron node add` {#omnitron-node-add-flags}

| Flaga | Wymagana | Wartość domyślna |
| ----- | -------- | ---------------- |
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

Z flagą `--ssh-secret-stdin` interaktywny terminal wyświetla zamaskowany monit:
**Enter** zatwierdza hasło lub hasło do klucza, a **Ctrl+C** anuluje operację bez
modyfikacji węzła. Potok jest odczytywany aż do EOF; jeden końcowy znak LF/CRLF
jest usuwany, natomiast spacje są zachowywane. Rozmiar danych wejściowych jest
ograniczony do 64 KiB. Sekrety nigdy nie są przekazywane jako argumenty wiersza poleceń.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

W przypadku `node update` sekret dotyczy zapisanej dla węzła metody uwierzytelniania,
chyba że flaga `--ssh-auth` jawnie ją zmienia. Dzięki temu istniejący węzeł
uwierzytelniany kluczem przyjmuje hasło do klucza bez potrzeby powtarzania
`--ssh-auth key`.

## Webapp (interfejs konsoli) {#webapp-console-ui}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron webapp build` | Buduje pakiet React + Vite |
| `omnitron webapp start [-f]` | Uruchamia aplikację Console i włącza autostart; `-f, --force` jawnie zastępuje kontener należący do tej instancji |
| `omnitron webapp stop` | Zatrzymuje aplikację Console tej instancji i wyłącza autostart |
| `omnitron webapp status` | Odczytuje stan kontenera i opublikowany adres |
| `omnitron webapp open` | Otwiera aplikację Console, w razie potrzeby uruchamiając ją tymczasowo bez zmiany autostartu |

Omnitron 0.4.13 udostępnia jeden cykl życia Console dla CLI i demona. Uruchamianie
korzysta z lokalnego gniazda administratora aktywnego demona oraz z jego
skonfigurowanych portów i polityki publikacji. Polecenia `status` i `stop` sprawdzają
Docker niezależnie, więc awaria backendu nie uniemożliwia zatrzymania jego instancji
Console. Aktywna, zatwierdzona aktualizacja środowiska uruchomieniowego blokuje zmiany
w Console do czasu, aż jej potwierdzenie osiągnie stan końcowy.
Te lokalne operacje cyklu życia wykorzystują natywne blokowanie systemów macOS/Linux.

Wszystkie pięć poleceń obsługuje globalną flagę `--json`. Wyjście polecenia `build`
zawiera `distPath` i `durationMs`; wyjście podprocesu budującego jest przechwytywane.
Polecenie `start` zwraca zaobserwowane wartości `running`, `healthy`, `port`, `url`
i `autoStart`, a `stop` — `stopped` i `autoStart`. Wartość null w polu `autoStart`
oznacza, że nie było zapisanej konfiguracji demona do zaktualizowania. Polecenie
`open` czeka na systemowy mechanizm uruchamiania przeglądarki i zwraca `browserOpened`
oraz informację, czy najpierw uruchomiło aplikację Console.

Błędy cyklu życia rozróżniają wartości `outcome: "not-started"` (na przykład gdy
brakuje demona), `"unknown"` (operacja na kontenerze nie powiodła się i mogła
wprowadzić częściowe zmiany) oraz `"applied"` (działanie na Console zakończyło się
powodzeniem, ale kolejny krok, np. otwarcie przeglądarki systemowej, nie powiódł się).
Wynik `applied` nie oznacza wycofania zmian. Przed ponowieniem próby sprawdź
`omnitron --json webapp status`.


## Baza wiedzy (MCP) {#knowledge-base-mcp}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron kb mcp` | Uruchamia serwer MCP stdio dla asystentów AI |
| `omnitron kb index [--full] [--watch]` | Ponownie indeksuje bazę wiedzy |
| `omnitron kb status` | Stan zdrowia i statystyki indeksu bazy wiedzy |
| `omnitron kb query <question>` | Testuje zapytanie wobec bazy wiedzy |

## Kody wyjścia {#exit-codes}

| Kod | Znaczenie |
| --- | --------- |
| `0` | Sukces |
| `1` | Błąd ogólny (błąd RPC, błąd konfiguracji itp.) |
| `2` | Demon nieosiągalny |
| `3` | Autoryzacja nie powiodła się |

W połączeniu z wyjściem `--json` wystarcza to do obsługi dowolnego potoku CI
lub agenta.

## Wskazówki {#tips}

- **`omnitron --json status | jq ...`** — przekieruj wyjście do jq, aby wykonać
  dowolną kontrolę w skrypcie.
- **`omnitron logs my-app -f --grep error`** — zawężone śledzenie logów pod kątem
  częstego wzorca.
- **`omnitron exec my-app users findById '"u_42"'`** — zwróć uwagę na ciąg JSON
  w cudzysłowie użyty jako argument.
- **`omnitron status` przed `up`** — sprawdzenie, co już działa, zapobiega
  przypadkowemu podwójnemu uruchomieniu.
- **`omnitron --json`** w przepływach pracy agentów — nigdy nie parsuj stylowanego
  wyjścia; jego format nie jest stabilny.

## Wydania {#releases}

Polecenie `omnitron release` buduje i weryfikuje artefakty na podstawie commitów
projektu i środowiska uruchomieniowego. Zobacz [Wydania i weryfikacja](./releases.md),
aby poznać polecenia budowania, atestacji, transferu do magazynu artefaktów i retencji.

Użyj `omnitron release status <project>`, aby zobaczyć bieżące stany stosów,
dostępność węzłów oraz liczbę aplikacji obok ich ostatnio zapisanych wdrożeń.
Flaga `--json` zawiera te same dane. Kod wyjścia `2` sygnalizuje niepełną
odpowiedź, w tym niezgłoszoną tożsamość bieżącego wydania — nie wolno traktować
go jako „nic nie zostało wdrożone”. Polecenia `release list` i `show` opisują
artefakty kontrolera oraz historię audytu, a nie stanowią potwierdzenia, że te
artefakty aktualnie działają.

Polecenie `omnitron release status <project> --inspect-installed` dodaje jawną
inspekcję tylko do odczytu dla zachowanych archiwów, bootstrapu i zgłoszonej
kompilacji frameworka każdego stosu. Nie restartuje aplikacji ani nie zmienia ich
danych potwierdzających uruchomienie. Suma SHA-256 archiwum i liczba bajtów
identyfikują każde pasujące wydanie w katalogu; modyfikacje, niejednoznaczne
dopasowania i niedostępne backendy węzłów pozostają widoczne. Wyjście JSON
przechowuje te wyniki w polu `installed`, oddzielnie od zweryfikowanych potwierdzeń
uruchomienia i historii audytu. Pasujący bootstrap to jedynie kontrola częściowa,
a nie dowód na poprawność całego zainstalowanego lub załadowanego kodu. Operacja
jest dostępna dla użytkowników z rolą obserwatora (viewer) i ograniczona limitami
węzłów, archiwów oraz czasu.

## Dodatkowe polecenia operacyjne {#additional-operational-commands}

| Polecenie | Zachowanie i ważne opcje |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uruchamia narzędzie kont projektu na zdalnym stosie. Flaga `--username` tworzy konto i zapisuje wygenerowane hasło w sejfie; `--show` oraz `--census` służą do podglądu. Flaga `--remove` wymaga identyfikatora konta. Projekt dostarcza swój model ról i implementację narzędzia. |
| `omnitron stack maintenance <project> <stack> [action]` | Domyślnie odczytuje blokadę serwisową bramy. `on --minutes 15` ustawia blokadę na określony czas; `off` ją zwalnia. |
| `omnitron remote restart <alias> <app>` | Restartuje wskazaną aplikację na zapisanym zdalnym demonie. |
| `omnitron fleet rollout import <runtimes...>` | Przyjmuje zapieczętowane kompilacje dla systemu Linux w ramach konta kontrolera. Identyczne importy ponownie wykorzystują niezmienny wpis w katalogu. |
| `omnitron fleet rollout builds` | Wyświetla commity, architektury, wersje Node i sumy kontrolne z katalogu. Obsługuje `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Zapisuje partię i uruchamia kwalifikację. Flaga `--stage` dystrybuuje pasujące kompilacje z katalogu. `--apply` zgłasza plan po zakwalifikowaniu każdego węzła. `--wait` śledzi kwalifikację lub aktywację. Użyj `--request-id <uuid>`, aby zapewnić idempotentność zgłoszenia. |
| `omnitron fleet rollout apply <id>` | Uruchamia zatwierdzoną, nadzorowaną aktualizację backendu w zaplanowanej kolejności. |
| `omnitron fleet rollout status [id]` | Odczytuje zapisany plan i wynik każdego serwera. Użyj `--wait`, aby go śledzić. |
| `omnitron fleet rollout reconcile <id>` | Sprawdza niepewny wynik na podstawie bieżących danych z węzła. |
| `omnitron fleet upgrade [nodes...]` | Buduje i instaluje Omnitron na zapisanych węzłach. Zacznij od `--dry-run`; flaga `--keep` określa liczbę zachowywanych wersji. Brudne drzewo robocze wymaga `--allow-dirty`. |
| `omnitron secret generate <key>` | Generuje sekret w sejfie bez wypisywania jego wartości. Flaga `--bytes` przyjmuje wartości 16–1024 (domyślnie 32), a `--encoding` przyjmuje base64, base64url lub hex. |
| `omnitron secret copy <from> <to>` | Kopiuje wartość między kluczami w sejfie bez jej wypisywania. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generuje parę: hasło RPC i wartość uwierzytelniającą bitcoind. Wymaga flag `--user-key` i `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Sprawdza usługi zdalnego hosta bez ich modyfikacji. Opcjonalne powtarzalne selektory: `--unit`, `--path`, `--snap`, `--config`. Klucze konfiguracyjne zawierające poświadczenia są odrzucane. |
| `omnitron audit` | Wyświetla zmiany w płaszczyźnie sterowania od najnowszych. Filtruj za pomocą `--action`, `--resource`, `--actor` i `--before`. Kolejną stronę wczytasz przez `--before-id <entry-id>`; nie łącz obu opcji kursora. Flaga `--limit` przyjmuje wartości 1–500 (domyślnie 50). |

Tryby czyszczenia kont należą do narzędzia projektu: `--leftovers` wykonuje
inwentaryzację, `--leftovers rehearse` pokazuje podgląd usuwania w wycofywanych
transakcjach, a `--leftovers apply` żąda trwałego usunięcia (z zatwierdzeniem
transakcji). Przed uruchomieniem czyszczenia zapoznaj się z wynikami inwentaryzacji
i polityką projektu.

Potwierdzenia planów floty udostępniają pole `backupOperations` dla każdego celu.
CLI i Console pokazują ich identyfikatory, rewizje oraz zasoby przed zastosowaniem
planu. Ukończone archiwa pozostają dostępne. Zakończona próba nie wymaga anulowania;
zmienione lub nowe aktywne próby wymagają ponownego przeglądu. Automatyczne wycofanie
nie ma uprawnień do anulowania kopii zapasowych rozpoczętych po zaplanowaniu operacji.

## Odzyskiwanie floty i ingress hosta {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` zleca wybranemu węzłowi odzyskanie
aktywacji pakietu na podstawie jej potwierdzenia. Użyj potwierdzenia wygenerowanego
przez odpowiednią operację; odzyskiwanie nie jest nowym wydaniem ani poleceniem
do wdrażania dowolnych plików.

`omnitron infra ingress` obsługuje ingress należący do hosta niezależnie od
stosów aplikacji. `status` odczytuje skonfigurowaną i obserwowaną generację;
`recover` odzyskuje przerwaną publikację. Operacje sterowane manifestem
wykorzystują oczekiwaną generację do sprawdzeń compare-and-swap, dzięki czemu
nieaktualny plan nie może nadpisać nowszego stanu właściciela. Sprawdź
`omnitron infra ingress --help`, aby poznać dostępne operacje, i przekaż manifest
JSON należący do docelowego hosta oraz właściciela.

Na czas kontrolowanego okna serwisowego zachowaj domeny właściciela, konfigurację
TLS oraz zarezerwowane porty i użyj `[{ "path": "/", "deny": 503 }]` dla
lokalizacji każdej trasy. Zweryfikuj i zastosuj konfigurację przed modyfikacją
usług lub statycznych punktów montowania tego właściciela. HTTPS zwraca `503`,
`Retry-After: 60` oraz `Cache-Control: no-store`; pozostali właściciele zachowują
swoje trasy. Zachowaj poprzednią generację oraz rewizję właściciela z trybu
serwisowego na potrzeby `infra ingress restore`. Otwórz ruch dopiero po pomyślnym
przejściu prywatnych sprawdzeń gotowości. Przywrócenie ingressu zmienia routing,
a nie procesy aplikacji czy dane. Tryb serwisowy utrzymuje się mimo restartów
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

Zobacz [Dostęp do Console](./access.md), aby dowiedzieć się więcej o wprowadzaniu hasła, stronicowaniu kont oraz atomowych zmianach ról. Zobacz [Przestrzeń robocza SSH](./terminal.md), aby poznać niezależnie weryfikowane przypięcia hostów, własność sesji oraz rozłączanie za pomocą `Ctrl+]`.

| Polecenie | Wynik |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Podpisz zweryfikowane zgłoszenie na hoście uruchomieniowym w trybie offline. Podaj `--key-file` oraz `--output`, aby zapisać publiczne podpisane zgłoszenie. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Efektywne uprawnienia RPC z działającego demona |
| `omnitron access users` | Bezpieczny katalog kont z kursorem kontynuacji |
| `omnitron access create` | Utwórz konto z hasłem odczytanym z ukrytego monitu lub ze stdin |
| `omnitron access role` | Zmiana roli metodą compare-and-swap oraz unieważnienie sesji |
| `omnitron access revoke` | Unieważnij sesje konta |
| `omnitron node ssh-key` | Sprawdź odcisk palca hosta lub jawnie mu zaufaj |
| `omnitron node ssh` | Interaktywna powłoka za pośrednictwem Xec |
| `omnitron terminal list` | Wyświetl listę sesji należących do bieżącego wywołującego |
| `omnitron terminal close` | Zamknij posiadany terminal |

## Przestrzeń robocza plików {#file-workspace}

`omnitron files` współdzieli audytowaną usługę plików Console. Dostępne polecenia obejmują `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` oraz `upload-abort`. Wszystkie obsługują `--json`; sprawdzane mutacje wykorzystują zaobserwowaną wartość `--version`. W przypadku pojedynczego katalogu polecenie `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` jawnie wybiera plik archiwum lub odtworzony folder; `archive-formats --node <source> --to-node <destination>` bada parę węzłów. Zobacz [Przestrzeń robocza plików](./files.md), aby poznać flagi, przykłady, zasady własności, limity i odzyskiwanie.

Format JSON poleceń zatrzymywania i statusu stosu zawiera trwałe pole `stopOperation`
z potwierdzeniem dla każdego węzła. Utracona odpowiedź jest niepotwierdzona,
a interfejs CLI kończy działanie niepowodzeniem, dopóki każdy wymagany węzeł nie
potwierdzi zatrzymania. Zobacz [potwierdzone zatrzymania stosu](./projects.md#confirmed-stack-stops),
aby dowiedzieć się więcej o ponawianiu prób, istniejących powiązaniach alokacji
oraz wymaganiach wstępnych aktualizacji.

## Zobacz także {#see-also}

- [Architektura](./architecture.md) — za co odpowiada każdy komponent
- [Demon](./daemon.md) — co faktycznie robią `up` / `down`
- [Dokumentacja usług](./services-reference.md) — interfejs RPC, do którego
  odwołuje się każde polecenie CLI
- [Console](./console.md) — odpowiednik GUI
