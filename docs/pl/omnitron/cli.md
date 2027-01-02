---
sidebar_position: 3
id: "pl/omnitron/cli"
slug: "/pl/docs/omnitron/cli"
title: "Dokumentacja CLI"
description: "Wyszukuj polecenia według zadania, sprawdzaj, na co zezwala przegląd, i znajduj odpowiedni przewodnik operatora."
locale: "pl"
canonicalId: "omnitron/cli"
canonicalSha256: "0751851854fd2d77"
---

# Dokumentacja CLI {#cli-reference}

`omnitron <command>` to pojedynczy plik binarny. Polecenia zarządzające
korzystają z Netron RPC za pośrednictwem `~/.omnitron/daemon.sock`. Lokalne
polecenia budowania, konfiguracji i migracji wykonują się w procesie CLI;
migracje aplikacji można uruchamiać bez działającego demona.

Użyj `omnitron <group> <command> --help`, aby sprawdzić opcje dostępne w swojej instalacji. Ta strona odpowiada [rewizji źródłowej w indeksie API](../reference/api-index.mdx). Niektóre polecenia wymagają nowszego kontrolera niż ten zawarty w opublikowanym pakiecie.

## Sprawdzanie działającego węzła {#check-a-running-node}

Zacznij od sprawdzeń tylko do odczytu. Zastąp `edge` nazwą z listy.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Co chcesz wiedzieć | Gdzie szukać |
| --- | --- |
| Który kod wysłał żądanie? | Wersja CLI należy do maszyny uruchamiającej polecenie, nawet w przypadku żądania zdalnego. |
| Czy cały węzeł został zaktualizowany? | Porównaj pakiet i commit Git w każdym wierszu backendu, właściciela i strażnika (guardian). Przekazanie backendu (handoff) może pozostawić pozostałe role na wcześniejszej kompilacji. |
| Czy obserwacja jest aktualna? | Przed interpretacją stanu procesu sprawdź **Owner RPC**, wiek obserwacji oraz epokę właściciela. |
| Dlaczego działająca aplikacja nie ma PID? | Grupa może zawierać kilka procesów. Poszerz okno terminala i odczytaj wcięte wiersze procesów, aby zobaczyć ich nazwy, stany i identyfikatory PID. Myślnik oznacza, że dla tego wiersza nie podano PID. |
| Czy aplikacja jest gotowa do obsługi żądań? | Użyj `omnitron stack status <project> <stack>`, aby sprawdzić stan działania i potwierdzić wydanie. Proces w stanie online może nadal oczekiwać na zależność. |

Starsze węzły (peers) mogą pomijać wersję lub procesy potomne. Traktuj `not reported` jako brak danych potwierdzających. Na potrzeby automatyzacji wywołaj `omnitron --json remote status edge` i sprawdź zwrócone role oraz generacje aplikacji.

## Inspekcja jednego stosu {#inspect-one-stack}

Wybierz pytanie i wpisz nazwy z polecenia `omnitron stack list`. Ten
kreator jedynie formatuje polecenia tylko do odczytu. Nazwy pozostają w Twojej
przeglądarce. Wynikowe polecenie uruchom samodzielnie względem docelowego
kontrolera.

<StackInspection hydrate="visible" locale="pl" />

Na przykład zacznij od migawki, a następnie poczekaj na dwie poprawne obserwacje
tych samych procesów. Zmień `reports` i `dev` na swój projekt i stos.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Po co czekać dwa razy?** Zastępczy proces może przejść w stan online między
obserwacjami. CLI sprawdza generację, PID i licznik restartów każdego procesu,
wraz z danymi potwierdzającymi wydanie, uruchomienie i infrastrukturę. Zmiana
tożsamości uruchamia nową parę obserwacji. Przekroczenie limitu czasu
pozostawia stos bez zmian.

Jeśli brakuje wymagania wstępnego, [sprawdź planowane zmiany](#stack-management)
przed podjęciem decyzji o uruchomieniu. W przypadku transferu zdalnego porównaj
operację z [zapisem wdrożenia](#trace-a-deployment). Możesz również
[sprawdzić ten sam zakres w Console](./console.md#workspace-and-stack-scope).

## Opcje globalne {#global-options}

| Opcja / zmienna środowiskowa              | Działanie                                                       |
| ----------------------------------------- | --------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON czytelny dla maszyn; wyłącza wskaźniki postępu i stylizację |
| `--version`                               | Wypisuje wersję CLI                                             |
| `--help`                                  | Pomoc dla konkretnego polecenia                                 |

Polecenia obsługujące `--json` zwracają jeden wynik `{ "ok": true, "data": ... }`
na stdout; błędy mają postać `{ "ok": false, "error": ... }` na stderr. Wyjście
maszynowe jest jawnym kontraktem akcji. Nieobsługiwane polecenia odrzucają flagę
**przed załadowaniem lub wykonaniem swojej akcji**, z kodem wyjścia `2`, kodem
`JSON_OUTPUT_UNSUPPORTED` oraz `outcome: "not-started"`; nie wykonują operacji,
aby dopiero potem zgłosić problem z formatem wyjścia. Dotyczy to również
zmiennej `OMNITRON_OUTPUT=json`, zagnieżdżonych poleceń i aliasów.

Zadeklarowane polecenie JSON, które kończy działanie bez zwrócenia wyniku,
zgłasza `JSON_OUTPUT_CONTRACT_VIOLATION` oraz `outcome: "unknown"`. Jego
operacja mogła się zakończyć: przed ponowną próbą sprawdź stan. Polecenia
skończone weryfikują swoje wyjście oraz opróżniają bufory stdout i stderr przed
zakończeniem, dzięki czemu duże eksporty logów pozostają kompletne przy
przekierowaniu potokiem do innego procesu. Sprawdzaj zarówno wynik JSON, jak i
kod wyjścia.

## Indeks poleceń {#command-index}

| Grupa | Polecenia |
| ----- | --------- |
| **Cykl życia demona** | `up`, `down`, `ping`, `kill` |
| **Instalacja i wymiana backendu** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Lokalne aktualizacje środowiska uruchomieniowego** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Nadzór systemu operacyjnego** | `service install`, `service uninstall`, `service status`, `service initialize-system-slave`, `service publish-initial-system-plan`, `service system-pair-initial`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service system-revalidate`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service user-pair-retention`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Kompilacje i wydania kontrolera** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Dopuszczanie wydań** | `stack check-release <project> <stack> <id>` |
| **SDK deweloperskie** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projekt** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologia** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stos** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Cykl życia aplikacji i obserwacja zmian** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informacje i system** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitorowanie** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Skalowanie** | `scale` |
| **Diagnostyka i magazyn danych** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Schemat bazy danych** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Połączenia zdalne** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout system-revalidate`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [dostarczanie systemowe Linux](./cluster.md#linux-system-delivery), [przygotowanie bramy (staging)](./releases.md#prepare-gateway) |
| **Klaster** | `cluster status`, `cluster step-down` |
| **Sekrety** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Wdrażanie** | `deploy [project]`, `deploy build` |
| **Infrastruktura i ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Potoki** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Kopie zapasowe** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Węzły** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Dostęp i pliki** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH i Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Aplikacja webowa** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Baza wiedzy** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Obszar roboczy topologii {#topology-workspace}

`omnitron topology refresh <project> [stack]` jawnie przechwytuje deklaracje
zależności rozruchowych w prywatnej bazie SQLite bez uruchamiania aplikacji.
Wymaga uprawnień administratora, wykorzystuje ograniczone oddzielne procesy
odczytu i zwraca błędy dla poszczególnych aplikacji, zachowując ostatnie
pomyślnie pobrane metadane. Odczyt grafu pozostaje dostępny dla ról z dostępem
do odczytu (viewer). Odświeżaj po przebudowie aplikacji lub zależności;
sprawdzaj czasy źródła i przechwycenia oraz ostrzeżenia o pokryciu za pomocą
`project topology` lub `topology show`.

Użyj `omnitron topology refresh <project> <stack> --release <id>`, aby odczytać
deklaracje przygotowanego kandydata dla stosu lokalnego z niezależnym
właścicielem. Administrator może je przechwycić, gdy działa poprzednie wydanie.
Zobacz [przygotowanie wydania lokalnego](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` porównuje zadeklarowaną
w stosie politykę `capacity` ze skonfigurowanymi, gotowymi i planowanymi
replikami oraz opcjonalnie umieszcza kwalifikujące się dodatkowe repliki w
szkicu topologii.

`omnitron topology show <project> <stack>` odczytuje skonfigurowane, pożądane i
zaobserwowane rozmieszczenie. `export` zapisuje przenośny JSON;
`draft <project> <stack> <file>` zapisuje szkic chroniony rewizją; `plan` go
waliduje; `apply <project> <stack> <plan-id>` akceptuje ten cel. Akceptacja nie
zmienia konfiguracji wykonywalnej ani nie uruchamia migracji. Zobacz
[przegląd topologii, uprawnienia i ograniczenia](./topology.md).

## Migracje bazy danych {#database-migrations}

`omnitron migrate [status|verify|up|down]` domyślnie korzysta z pliku
`omnitron.migrations.ts`. Flaga `--config` wybiera konfigurację; `--daemon`
jawnie wybiera bazę danych demona. `up --dry-run` wyświetla podgląd,
`up --to NAME` wybiera prefiks, a `down --steps N` wycofuje sufiks. `verify`
kończy się kodem wyjścia 2, gdy integralność jest nieznana lub niezgodna.
Bezpośrednie `up` i `down` wymagają samodzielnej instalacji. W przypadku zmiany
schematu kontrolera klastrowego użyj objętego przeglądem przepływu pracy
schematu backendu. Zobacz [konfigurację i odzyskiwanie migracji](./migrations.md).

## Wymiana backendu {#backend-replacement}

Polecenie `backend status --json` raportuje, czy działający daemon obsługuje wykonanie rezydentne. Polecenie `backend upgrade <sealed-dist> [--from-check <file>] --check` weryfikuje kandydata oraz artefakt wycofania (rollback). Bez flagi `--check` zastępuje wyłącznie backend działający w trybie rezydentnym. Polecenie `backend abort <checkpoint>` anuluje przygotowanie przed wycofaniem poprzedniej wersji; `backend recover <checkpoint>` odmawia przejęcia kontroli nad niepowiązanym, działającym backendem, lecz może uzgodnić zweryfikowanego następcę, gdy publikacja wyboru startowego została przerwana. Przekaż flagę `--check` (`omnitron --json backend recover <checkpoint> --check`), aby wykonać inspekcję wyłącznie do odczytu przerwanej aktywacji, gdy publiczne API backendu jest niedostępne; flaga `--check` nigdy nie przyznaje kontroli, nie zapisuje potwierdzeń (receipts) ani nie uruchamia backendu. Wykonanie przejrzanego odzyskiwania (`--review <sha256>`) wymaga jawnego trybu: `--certified-source` (bez punktu kontrolnego; dla zarządzanej instalacji użytkownika w systemie macOS, w której przywrócone, przygotowane źródło opublikowało certyfikat gotowości, a następnie zakończyło działanie w stanie wstrzymania `unconfirmed`), `--current-state` (bez punktu kontrolnego) albo `--certified-candidate` (wymaga zarówno pozycyjnego argumentu `<checkpoint>`, jak i flagi `--check` lub `--review <sha256>`). Przekazanie `--review` wraz z samym pozycyjnym argumentem `<checkpoint>` bez flagi `--certified-candidate` zostaje odrzucone, aby inspekcja nie mogła przypadkowo uruchomić odzyskiwania.

Polecenie `omnitron backend install <sealed-runtime>` kopiuje zweryfikowane wydanie do trwałego magazynu bez jego aktywacji (emitując `receiverRetentionProtocol: 1` dla administracyjnych instalacji odbiorcy oraz obiekt JSON `RuntimeCopyRefused` z polem `kind: 'runtime-copy-refused'`, gdy kontrole rezerwy przed kopiowaniem odrzucą operację jeszcze przed rozpoczęciem kopiowania). Polecenie `omnitron backend installation [--recovery] --json` raportuje wybór startowy, nieukończoną aktywację oraz (z flagą `--recovery`) rekordy odzyskiwania. Polecenie `omnitron backend select <sha256>` wybiera zainstalowane wydanie wyłącznie wtedy, gdy backend oraz właściciel wykonania są zatrzymani. Działające instalacje używają polecenia `backend upgrade`; zatwierdza ono wybór po osiągnięciu gotowości i zachowuje możliwość wycofania. Stabilny program uruchamiający znajduje się w `$OMNITRON_HOME/runtime/bin/omnitron`.

Program uruchamiający podąża za wybranym CLI, zachowując jednocześnie oddzielny bootstrap zarządzania na potrzeby odzyskiwania. Jeśli poprzednia aktualizacja pozostawiła program uruchamiający na starszym wydaniu, uruchom `omnitron backend launcher --json` za pomocą bieżącego CLI. Polecenie to weryfikuje wybrane zainstalowane środowisko uruchomieniowe i atomowo odświeża program uruchamiający pod blokadą instalacji. Nie wybiera ono innego backendu ani nie uruchamia ponownie usług czy aplikacji, a także odmawia działania w przypadku nieukończonej aktywacji. Rutynowe wywołania pomocy i wersji odczytują prywatny wybór bez powtarzania pełnego dopuszczenia artefaktów backendu; uruchamianie backendu i przejścia między wersjami nadal weryfikują kompletne zapieczętowane środowisko uruchomieniowe.

Przed zaplanowaniem restartu właściciela wykonania zainstaluj kandydata, a następnie uruchom jego CLI względem danej instancji.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Wynik identyfikuje bieżące i proponowane wydanie oraz zakres migracji;
przekazanie flagi `--check-return <selected-sha256>` (niekompatybilnej z `--schema-plan`)
weryfikuje zarówno docelowe, jak i powrotne środowisko uruchomieniowe, dwukierunkowe migracje oraz bieżące
podglądy infrastruktury dla zimnego startu w ramach jednej inspekcji wyłącznie do odczytu (`returnCheck`).
Zwracany JSON raportuje również `directPairRestartProtocol: 1`, gdy obsługiwana jest bezpośrednia zimna
wymiana A→C, oraz `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) dla aplikacji zarządzanych przez kontroler jako usługi użytkownika, które
wymagają ponownego dostarczenia lub sprawdzenia potwierdzenia przed przełączeniem właściciela. Tę kontrolę można uruchomić, gdy aplikacje działają w trybie online. Wybór powtarza kontrole pod blokadą instalacji po zatrzymaniu backendu i właściciela. Niezależnie nadzorowany worker z wyłączoną koordynacją klastra porównuje swój kompletny rejestr migracji SQLite w obu wydaniach. Kontrolery, przyłączone workery oraz instalacje bez udowodnionej zarządzanej roli porównują oba rejestry. Zmienione migracje workera wymagają oddzielnego przejścia danych. Pomyślny wynik kontroli zimnego wyboru nie potwierdza kompatybilności z działającym właścicielem. Do podjęcia tej decyzji użyj `backend upgrade --check`.

Przegląd ciepłej wymiany backendu wymaga `backendHandoffReviewProtocol: 1` po stronie kontrolera
oraz guardiana. Polecenie `backend upgrade <sealed-dist> --check --json` raportuje przejrzany
kontroler, skrót konfiguracji oraz dokładne próby kopii zapasowych. Zastosowanie zmiany może anulować
wyłącznie te własne próby poprzez ich rewizje w dzienniku. Kandydat nadal
weryfikuje zamrożony punkt kontrolny przed wycofaniem poprzedniej wersji; przegląd nie publikuje
certyfikatu odzyskiwania. Nieznane wyniki oraz nowe próby kopii zapasowych blokują przejście.
Samodzielna aktualizacja pobiera w ramach tego polecenia świeże dopuszczenie; oddzielne wywołanie `--check`
stanowi inspekcję, a nie trwałe zatwierdzenie. Plany floty i local-sync zachowują swoje
przejrzane uprawnienia między wywołaniami.

Dla obsługiwanych niezależnych usług polecenie `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` zapisuje prywatny plan przejścia. Polecenie `omnitron backend guardian apply <plan> [--check]` weryfikuje go albo stosuje/wznawia, zachowując przy tym właściciela wykonania oraz procesy aplikacji. Istniejące wydanie backendu jest przywracane pod zaktualizowanym guardianem.

Polecenie `omnitron backend schema prepare <sealed-runtime>` odczytuje główną bazę danych i zapisuje plan dla jawnie przejrzanych, kompatybilnych rozszerzeń. Polecenie `omnitron backend schema apply <plan>` stosuje go lub wznawia pod współdzieloną blokadą migracji. Po wycofaniu polecenie `prepare <sealed-runtime> --from-plan <applied-plan>` wiąże to samo, już zastosowane rozszerzenie z poprawionym kandydatem, sprawdzając oryginalne środowiska uruchomieniowe oraz dokładną historię bazy danych. Polecenie `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` wymaga dokładnie tego zastosowanego planu na potrzeby aktualizacji lub wycofania między jego dwoma zapieczętowanymi wydaniami. Starsze mostki (legacy bridges), zmienione definicje, obce bazy danych oraz lokalne przejścia schematu węzła są odrzucane.

**Od Omnitron 0.4.13:** polecenie `backend select <installed-sha256> --schema-plan <applied-plan>` dopuszcza zimny wybór po już zastosowanym rozszerzeniu głównej bazy danych. Sprawdza prywatne opublikowane potwierdzenie, oryginalne zapieczętowane wydania, rzeczywistą bazę danych oraz kompletną historię migracji. Późniejszy kandydat musi posiadać dokładnie takie samo drzewo migracji głównej bazy i węzła, jak cel planu. Polecenie wyłącznie sprawdza bazę danych; nie stosuje migracji ani nie zatwierdza nowego rozszerzenia. Rzeczywisty wybór nadal wymaga zatrzymanego backendu oraz właściciela. Flaga `--check` wykonuje także zwykły przegląd infrastruktury i może odrzucić operację, gdy inna operacja pozostaje nierozstrzygnięta.

Do wywołania `backend upgrade --check` użyj CLI kandydata. Sprawdza ono zadeklarowane kontrakty cyklu życia właściciela przed opróżnieniem (drain) lub delegowaniem; niekompatybilny właściciel wymaga zaplanowanego przejścia właściciela. Polecenie `backend status --json` zawiera pole `execution.ownerCapabilities`, gdy backend je raportuje.

### Odzyskiwanie po awarii właściciela wykonania {#recover-after-an-execution-owner-crash}

Nieczyste zakończenie działania właściciela może pozostawić procesy aplikacji aktywne. Nowy właściciel nie może
przejąć ich natywnych uchwytów procesów, a zwykłe uruchomienie odrzuca nieczyste potwierdzenie z tego samego
rozruchu systemu. Zachowaj dowody awarii i przygotuj specyficzną dla węzła procedurę opróżniania
oraz wycofania przed zatrzymaniem działających nadal aplikacji.

W systemie macOS z launchd albo w systemie Linux z usługami systemowymi systemd polecenie
`omnitron backend owner-reconcile prepare <worker-pids>` pieczętuje prywatny plan
odzyskiwania. Podaj każdy
zapisany sprzed awarii identyfikator PID aplikacji, workera i procesu potomnego jako listę rozdzieloną przecinkami,
włączając procesy spoza środowiska Node. Plan wiąże czasy życia procesów, rozruch
hosta, skonfigurowane usługi, dziennik kontrolera oraz nieczyste potwierdzenie właściciela. System Linux
zapisuje także skonfigurowane grupy cgroup; macOS zapisuje domenę launchd, natywną sesję
rozruchu, zaobserwowane procesy potomne i ich zachowane grupy procesów. Polecenie
zapisuje wyłącznie prywatne rekordy planu i pieczęci; nie otwiera bazy SQLite, nie zatrzymuje usług ani nie
wysyła sygnałów do aplikacji. Zmienione lub starsze niezapieczętowane plany wymagają ponownego przygotowania.

Po oddzielnie zatwierdzonym opróżnieniu polecenie `omnitron backend owner-reconcile acknowledge <absolute-plan>` wymaga, aby stare tożsamości właściciela były zakończone, obie skonfigurowane
usługi zatrzymane, obserwowane grupy własności puste, każdy zapisany czas życia zakończony,
a gniazda wykonania nieobecne w jądrze systemu. Nieznane lub niekompletne obserwacje,
zmieniona konfiguracja, dziennik, sesja rozruchu lub plan uniemożliwiają odzyskiwanie. Usunąć wolno wyłącznie udowodnione,
nieaktualne gniazdo właściciela. Oryginalne nieczyste potwierdzenie jest archiwizowane; nigdy nie jest
modyfikowane tak, aby deklarowało czyste zamknięcie.

W systemie macOS dowód ten obejmuje podane tożsamości, zaobserwowane procesy potomne oraz
zachowane grupy procesów. Zwykli użytkownicy launchd nie dysponują izolacją odpowiadającą grupom cgroup:
już odłączonego procesu przejętego przez innego rodzica, który nigdy nie został zapisany w tej
kohorcie, nie można niezawodnie wykryć. Dołącz niezależnie zapisane procesy potomne
i przeprowadź audyt opróżniania; nie traktuj pustego wyniku wyszukiwania po nazwie procesu jako dowodu.
Wszystkie natywne obserwacje za pomocą `ps`, `launchctl`, `sysctl` oraz `lsof` muszą zakończyć się powodzeniem.

Bariera rozruchu w systemie macOS wykorzystuje `kern.bootsessionuuid`, współdzielony z inspekcją
czasu życia procesów. Historyczny tekst `kern.boottime` może dryfować podczas ciągłego działania
tego samego jądra; zmieniony znacznik czasu nigdy nie dowodzi ponownego uruchomienia. Nieczyste starsze potwierdzenie wymaga
jawnego uzgodnienia nawet wtedy, gdy jego tekst się różni. Świeży plan wiąże bieżący
UUID, zachowując jednocześnie pełne oryginalne potwierdzenie i jego skrót. Stare plany oparte
na tekście czasu rozruchu muszą zostać przygotowane ponownie. Faktycznie czyste starsze potwierdzenia pozostają
uprawnione do normalnego uruchomienia. Starsze lub zniekształcone tożsamości modułu zapisującego logi pozostają
niepotwierdzone, dopóki ich PID żyje; diagnostyka wyjaśnia tę niepewność, a
odzyskiwanie postępuje dopiero po natywnym potwierdzeniu zakończenia procesu.

Kompatybilny właściciel zastępczy konsumuje potwierdzenie jednorazowo pod blokadą
jądra przed uruchomieniem aplikacji. System Linux wykorzystuje `flock`; macOS wykorzystuje natywne
`lockf`. Node zachowuje zablokowany deskryptor pliku po zakończeniu pracy procesu pomocniczego; zakończenie
procesu zwalnia go bez usuwania pliku blokady ani polegania na nieaktualnym PID. Trwały
rekord konsumpcji zapobiega również ponownemu odtworzeniu operacji, gdy końcowa publikacja potwierdzenia zakończy się niepowodzeniem.
Te prywatne rekordy chronią przed przypadkowymi wyścigami oraz przerwanym odzyskiwaniem;
nie stanowią poświadczeń przed innym procesem działającym z tym samym UID w systemie plików.

Nieudane uruchomienie wymaga świeżego planu oraz świeżych natywnych dowodów. Starsze środowisko uruchomieniowe
bez tego kontraktu odzyskiwania można przywrócić dopiero po tym, jak wersja zastępcza
zakończy faktycznie czyste zamknięcie. Nie obiecuj bezwarunkowego wycofania do starszego pliku binarnego
po kolejnej awarii właściciela. Automatyczne przejmowanie osieroconych procesów nie jest
zaimplementowane.

Zobacz [wymagania, pierwsze przejście i odzyskiwanie](./backend-handoff.md).

## Lokalne aktualizacje środowiska uruchomieniowego {#local-runtime-updates}

Polecenie `omnitron runtime` odpowiada za weryfikację natywnych artefaktów.
Polecenie `omnitron runtime update` odpowiada za zatwierdzone przejście lokalnego
nadzoru, Console oraz zapisanych stosów.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron runtime verify <directory>` | Weryfikuje zapieczętowane pliki, dowiązania, uprawnienia do wykonywania oraz zgodność z hostem bez uruchamiania kandydata |
| `omnitron runtime update prepare <runtime>` | Instaluje zweryfikowanego kandydata i zapisuje bieżącą instalację, wybory stosów, infrastrukturę oraz plan odzyskiwania |
| `omnitron runtime update apply <digest>` | Ponownie sprawdza i jednokrotnie stosuje dokładnie ten plan SHA-256 |
| `omnitron runtime update status [digest]` | Odczytuje trwałe potwierdzenie w trybie offline. Podanie skrótu sprawdza również zainstalowanego kandydata. |
| `omnitron runtime update reconcile <digest>` | Akceptuje w pełni zaobserwowanego, obsługującego ruch kandydata bez zatrzymywania, uruchamiania ani ponawiania operacji |
| `omnitron runtime update recover <digest>` | Zwalnia przerwane dopuszczenie przed wyłączeniem albo przywraca i sprawdza poprzednią instalację po przejściu procesów |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Wyświetla podgląd lub wznawia aplikacje odroczone po aktualizacji środowiska uruchomieniowego względem zapisanego skrótu planu |
| `omnitron runtime update reserve <directory>` | Wstępnie alokuje kontener Console dla kandydata bez zatrzymywania działających usług |
| `omnitron runtime update discard <directory>` | Zwalnia nieużywaną rezerwację kontenera Console zapisaną przez tę instancję |

Ustaw `OMNITRON_UPDATE_PROGRESS=1`, aby podczas działania
`omnitron --json runtime update` emitować na stderr zdarzenia postępu
rozdzielone znakami nowej linii. Jeśli zakres deweloperski w czystej kopii
roboczej Omnitron nie uległ zmianie, polecenie
`pnpm exec xec update local-auto --status` sprawdza bieżące potwierdzenie, a
`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` wyświetla podgląd
lub stosuje kolejny zakwalifikowany commit za pośrednictwem `local-sync`
(czekając, aż zmodyfikowane zarejestrowane drzewa robocze konsumentów staną się
czyste przed przygotowaniem przypiętego uruchomienia lokalnego, oraz ponownie
wykorzystując zweryfikowane zainstalowane środowisko uruchomieniowe i pasujący
przygotowany plan z poprzedniego wywołania `--dry-run`, gdy nic się nie
zmieniło). Ustaw `OMNITRON_DEV_BUILD_ENV`, aby dodać do listy dozwolonych
dodatkowe zmienne środowiskowe kompilatora w ponownie wykorzystywanych
lokalnych kompilacjach.

Aby sprawdzić postęp lokalnej aktualizacji, uruchom
`omnitron runtime update status`. Agenci mogą użyć
`omnitron --json runtime update status --journal`, aby odczytać potwierdzenie
nawet wtedy, gdy demon nie działa lub kandydat jest niedostępny. Pole
`receipt.phaseEnteredAt` zapisuje moment pierwszego wejścia aktualizatora w
każdą fazę. Aby uzyskać zweryfikowaną ścieżkę pliku wykonywalnego, wywołaj
`omnitron --json runtime update status <digest>`.

Uruchom Xec w czystej kopii roboczej Omnitron, aby przygotować aktualizację.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Przed zastosowaniem aktualizacji przejrzyj zwrócony zakres, warunki gotowości
oraz ograniczenia odzyskiwania. Polecenie
`pnpm exec xec update local-sync --review <digest>` wykonuje przejście i może
zrestartować wymienione aplikacje. Po przerwaniu odpowiedzi sprawdź
`pnpm exec xec update local-sync --status`; nie powtarzaj niepewnej operacji.
Jeśli kandydat już obsługuje przejrzany stan, użyj
`pnpm exec xec update local-sync --review <digest> --reconcile`. Przywracanie
odbywa się przez
`pnpm exec xec update local-sync --review <digest> --rollback`. Katalog pamięci
podręcznej musi być prywatny dla bieżącego użytkownika. Xec ponownie wykorzystuje
zweryfikowane środowisko uruchomieniowe dla tego samego commita i natywnego
producenta Node; zmieniona kopia robocza wymaga ponownego przygotowania. W kopii
deweloperskiej wyszukuje także ukończoną lokalną kompilację wydaniową dla
dokładnie tego commita, platformy, architektury i wersji Node. Bajty są
weryfikowane lokalnie przed użyciem, bez kolejnej kompilacji, kopiowania archiwum
ani żądania do CI. Nieprawidłowy wybrany artefakt nie przechodzi weryfikacji
zamiast po cichu przełączać się na inną kompilację. Przygotowanie nie aktywuje
środowiska uruchomieniowego.

**Od wersji Omnitron 0.4.13:** przygotowanie hosta zachowuje lokalny dla
procesu dowód systemu plików dla zweryfikowanego celu. Ponowne użycie sprawdza
tożsamość, uprawnienia, właściciela i czas zmiany każdego wpisu bez ponownego
odczytywania tej samej zawartości. Zmieniony plik, dowiązanie lub manifest
unieważnia ten dowód; przywrócenie starych bajtów nie odnawia tego dowodu. Nowy
proces lub osobna kopia przechodzą niezależną weryfikację. Zserializowana ścieżka
i skrót SHA-256 nigdy nie uprawniają do pominięcia weryfikacji.

Pakowanie kopiuje równolegle do czterech niezależnych pakietów. Instalacja
wymusza równolegle zapis (flush) do 16 zwykłych plików, a następnie katalogów po
ich elementach podrzędnych. Każda faza czeka na zakończenie dopuszczonych
operacji I/O przed zwróceniem błędu, a instalacja publikuje wynik dopiero po
pomyślnej weryfikacji i zapewnieniu trwałości zapisu. Te limity ograniczają
pracę sekwencyjną bez zmiany reguł dopuszczenia dla kopii zapasowych, stanu na
żywo ani wycofywania zmian.

W kompilacjach repozytorium Omnitron zawierających commit `1ffcb13c` polecenie
`local-stage` zwraca potwierdzenie instalacji natychmiast po zainstalowaniu
zapieczętowanego środowiska uruchomieniowego. Polecenie `local-sync` zwraca
przygotowany plan do przejrzenia. Oddzielny proces zwalnia tymczasowy katalog
kompilacji. Podczas sprawdzania czyszczenia zachowaj tę samą wartość
`OMNITRON_DEV_CACHE`.

Uruchom `pnpm exec xec update local-cleanup --status`, aby zobaczyć każdy
zarejestrowany obszar roboczy, ostatnią próbę usunięcia, ewentualny błąd oraz
status `automatic` procesu roboczego czyszczenia po akceptacji z pliku
`$OMNITRON_HOME/runtime/accepted-cleanup.json`
(`queued | started | deferred | complete`, udostępniany również jako `cleanup` w
`xec update local-sync --status` i `xec update local-auto --status`;
automatyczne wycofywanie zwalnia nieaktualne odniesienia do ról w
`runtime/local-updates/` wyłącznie wzdłuż nieprzerwanego łańcucha
zaakceptowanych przekazań właściciela), albo
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`,
aby sprawdzić i wycofać zainstalowane środowiska uruchomieniowe bez odniesień w
`$OMNITRON_HOME/runtime/releases/` (z ochroną 5 najnowszych wersji, niedawno
używanych drzew oraz odniesień aktywnych, do wycofania i Docker, raportując
ustrukturyzowane powody zachowania w polach `policy` / `reasons` oraz wycofując
zastąpione odniesienia do Console po weryfikacji). Po przerwaniu uruchom
`pnpm exec xec update local-cleanup`, aby wznowić pracę. Czyste lokalne commity
ponownie wykorzystują zweryfikowane, zamrożone drzewo `node_modules` chronione
blokadą `.runtime-build.lock` (działając w ramach niezależnych kopii roboczych
`pnpm exec`, odświeżając wersje poprawkowe zweryfikowanych zależności obszaru
roboczego bez pełnej reinstalacji, raportując czas trwania instalacji i
zmienione grupy danych wejściowych pamięci podręcznej oddzielnie od weryfikacji,
ponownie wykorzystując zapieczętowane dowiązania obszaru roboczego dla
pojedynczego addytywnego eksportu podścieżki przy ścisłym zagnieżdżonym
ustawieniu `verifyDepsBeforeRun=error`, szybko kończąc błędem przed odczytem
zawartości w razie brakujących dowiązań lub zewnętrznych dowiązań twardych oraz
odczytując klony APFS w kolejności zapisu do magazynu w systemie macOS), a
kontrole wolnego miejsca na kompilację automatycznie wykrywają wolumeny bazowe
obrazów dysków macOS (minimalny próg 1/64 pojemności, ograniczony do 1–8 GiB,
można zwiększyć za pomocą `OMNITRON_DEV_CACHE_RESERVE_MIB`). Do pomocniczych
podpoleceń aktualizacji Xec należą także `xec update revalidate`,
`xec update reattest`, `xec update deploy` (obsługuje zarówno polityki systemd
w systemie Linux, jak i polityki menedżera użytkownika `kind: 'user'`),
`xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(pieczętuje niepotwierdzone bezpośrednie przygotowanie przy użyciu niezależnego
i zweryfikowanego operatora),
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run] [--review <digest>] [--observe]`
(jednokrotnie odnawia zapieczętowany wybór uruchomienia zachowanego stosu za
pośrednictwem niezależnego operatora odnowienia),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(wycofuje nieaktualny wpis dziennika `pending: 'prepare'` po zaakceptowanej
bezpośredniej instalacji lub zweryfikowanej historycznej relokacji; nigdy
niepewnej operacji zastosowania),
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
(oddziela pobieranie archiwów od blokad odczytu i ponownie wykorzystuje prywatne
zweryfikowane archiwum ZIP z GitHub Actions po nieudanym transferze),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(generuje obiekt Pipeline tylko do odczytu mierzący zaalokowane miejsce na dysku
w systemie Linux; `capacity` zwraca raport tylko do odczytu z `df` dotyczący
pojemności i i-węzłów dla `/` oraz `/home` bez skanowania drzew plików),
`xec host-operator <commit> ... [--user-pair] [--native-archive <file>]`
(rejestruje zweryfikowane archiwum menedżera użytkownika w
`$OMNITRON_HOME/user-pair-operators/<review>` z opcjonalnym ponownym użyciem
lokalnego pliku ZIP) oraz
`xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(wznawia przerwane przygotowanie wydania GitHub z ograniczonymi pobraniami
zakresowymi). Proces roboczy sprawdza tożsamość katalogu i blokadę kompilacji
przed usunięciem. Zainstalowane środowisko uruchomieniowe oraz potwierdzenie
aktualizacji pozostają dostępne przez cały czas czyszczenia.

Przygotowanie działa w trybie tylko do odczytu względem trwającej pracy. Plan
wymienia dokładne, lokalnie posiadane próby kopii zapasowej, które zastosowanie
aktualizacji może anulować. Operacje przywracania, nieznane wyniki oraz operacje
bez potwierdzonej lokalnej własności nadal blokują dopuszczenie; nigdy nie są
traktowane jako pomyślne anulowanie.

Stan zdrowia przygotowanej aplikacji pozostaje progiem akceptacji aż do
końcowej weryfikacji. Podczas `apply` gorszy stan zdrowia zostaje odrzucony
przed dopuszczeniem lub zmianami procesów; przejrzany plan nie jest zastępowany
słabszym punktem odniesienia. Sama poprawa zachowuje skrót. Pozostałe zmiany, w
tym generacja aplikacji, konfiguracja, role i infrastruktura, nadal wymagają
dotychczasowych kontroli. Podglądy infrastruktury dla zimnego startu walidują
zachowane generacje bramy z kopii roboczej projektu i oznaczają odmowy
typowanymi kodami `issue` (`inspection-unavailable`, `ownership-unverified`,
`unhealthy`, `probe-unverified`, `probe-pending`, `peer-unverified`,
`peer-unhealthy`), dzięki czemu niezdrowa lub niezweryfikowana usługa
równorzędna jest raportowana odrębnie od samej bramy (a `probe-pending` w
niezmienionej aktywnej alokacji może się rozstrzygnąć w ramach terminu
obserwacji po uruchomieniu). Nie sprawia to, że rotacja procesu roboczego staje
się zgodna z wcześniejszym planem. Zobacz
[granice implementacji i aktywacji](./backend-handoff.md#choose-the-update-mechanism).

Prywatna migawka restartu zachowuje swój pełny skrót integralności. Porównywanie jej intencji restartu pomija wyłącznie znaczniki czasu `loadedAt` projektu, dzięki czemu ponowne załadowanie identycznych definicji nie unieważnia planu. Konfiguracja, kolejność uruchamiania, środowisko, wybrane wydania oraz tożsamości właściciela i inwentarza pozostają powiązane.

Końcowa akceptacja obserwuje role, aplikacje, stan zdrowia, monitorowanie źródeł, zachowane definicje uruchamiania, Console oraz natywne kontenery w ramach jednego 15-minutowego limitu czasu. Jawnie oczekująca obserwacja uruchomienia lub gotowości może się ustabilizować w ramach tego budżetu czasu. Zmiana intencji lub obca własność powodują natychmiastowe odrzucenie. Utracony odczyt lub wygasła obserwacja zapisuje `recovery-required` bez automatycznego wycofywania potencjalnie sprawnego kandydata. Sprawdź potwierdzenie i uzgodnij pełny stan obsługi albo zażądaj odzyskiwania; żadna z tych operacji nie powtarza niepewnego uruchomienia.

Interfejs CLI zbudowany z commitem `af43c7e3` raportuje przekroczony budżet czasu w polu `details.timeoutMs`. Gdy podsystem dostarczył oczekującą obserwację, `details.lastObservation` wskazuje jej etap, przyczynę oraz ewentualny zgłoszony PID. Ta sama przyczyna pojawia się w `receipt.error` podczas sprawdzania aktualizacji offline. Obserwacja `console` może wskazywać oczekującą publikację Console. Obserwacja `applications` może podawać nazwę aplikacji oczekującej na nową generację procesu.

Zastosowanie przejrzanego skrótu najpierw zapisuje stan `draining`. W kompilacjach zawierających `d52ccdde` plan z polem `consolePublication` alokuje nowy kontener nginx w czasie, gdy bieżące Console i aplikacje wciąż obsługują ruch. Jego natywny identyfikator, port, konfiguracja i zamontowana kompilacja muszą być zgodne z planem. Potwierdzenie zapisuje moment rozpoczęcia i zakończenia alokacji w `consoleAllocation.target`. Gdy stare Console zwolni swój adres, kontroler uruchamia ten sam kontener i odczytuje jego znacznik kompilacji przez HTTP. Utracona odpowiedź Dockera jest uzgadniana względem zapisanego identyfikatora.

Na instancji macOS uruchamiającej `d52ccdde` usługa launchd może zakończyć zatrzymywanie serwisu, podczas gdy jej pierwotny kontener nginx nadal zajmuje nazwę i port Console. W takim przypadku aktualizacja zgłasza `The canonical Console belongs to another allocation` i wstrzymuje uruchamianie aplikacji. Ten sam błąd może zablokować odzyskiwanie w tej kompilacji. Przed zaplanowaniem odzyskiwania z udziałem operatora sprawdź pierwotny identyfikator w `plan.consolePublication.containerId`, potwierdzenie alokacji oraz kompilację obsługiwaną przez HTTP. Zachowaj istniejący kontener i jego konfigurację do momentu ustalenia tożsamości obsługującej instancji.

Koordynator zbudowany z commitem `d1068168` sprawdza, który kontener zajmuje publiczną nazwę po nadzorowanym zamknięciu. Zwalnia on przejrzanego poprzednika na podstawie jego pełnego identyfikatora Dockera przed uruchomieniem wybranego kontrolera. Jeśli Docker utraci odpowiedź, odzyskiwanie obserwuje ten identyfikator przy użyciu tego samego potwierdzenia wycofania. Inny kontener pod publiczną nazwą blokuje operację. Ponowne sprawdzenie gotowej alokacji zachowuje czas, w którym po raz pierwszy osiągnęła ona gotowość.

W momencie dopuszczenia kontroler wstrzymuje nowe kopie zapasowe i może anulować niedokończone próby wymienione w planie. Próba, która już się zakończyła, jest obserwowana bez jej ponownego odtwarzania. Następnie kontroler wymaga świeżego certyfikatu odzyskiwania oraz niezmienionej intencji restartu przed zatrzymaniem jakiegokolwiek procesu. Nowa próba wykonania kopii zapasowej lub zmieniona aktywna rewizja wymaga ponownego przeglądu. Obsługujący kontroler ogłasza `runtimeRestartAdmissionProtocol: 1` dla tego kontraktu dopuszczenia.

Wstrzymanie przetrwa wymianę backendu: nowy kontroler odczytuje to samo natywne potwierdzenie aktualizacji przed przywróceniem harmonogramów i dopuszczeniem operacji kopii zapasowych. Zapisane harmonogramy zostają wznowione po utrwaleniu stanu `accepted`, `rolled-back` lub `aborted`, nawet jeśli odpowiedź CLI została utracona. Podczas wstrzymania pojedynczy obserwator o ograniczonym zakresie ponownie sprawdza potwierdzenie po upływie jednej sekundy. Nigdy nie czyści on nieznanych zgłoszeń kopii zapasowych ani nie nadpisuje harmonogramów operatora. Polecenie `omnitron backup schedules` raportuje wstrzymanie; jego pole JSON `admission` zawiera skrót/fazę aktualizacji albo przyczynę `unconfirmed`, jeśli brakuje dowodów lub są one nieprawidłowe.

Jeśli dopuszczenie nie powiedzie się przed zamknięciem, aktualizacja zwalnia własne wstrzymanie i zapisuje `aborted`; aplikacje działają dalej bez restartu wycofującego. Utracone poświadczenie zwolnienia pozostawia `draining` w potwierdzeniu. Odzyskiwanie tej fazy zwalnia jedynie dopuszczenie tego samego planu, bez zatrzymywania ani przywracania aplikacji. Polecenie `omnitron backend status` nadal raportuje całą aktywność oraz blokery odzyskiwania.

Backend wycofania musi również obsługiwać przejrzane uruchamianie stosów, chyba że każdy stos ma już dokładny zapisany przegląd zachowania infrastruktury. Instalacja nowego kandydata nie dodaje tej możliwości do poprzedniego środowiska uruchomieniowego. W przypadku starszej instalacji najpierw sprawdź przejście obejmujące wyłącznie backend za pomocą `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`. Po przejrzeniu i aktywowaniu tego przejścia ponownie przygotuj `local-sync`. Krok dotyczący wyłącznie backendu zachowuje właściciela i aplikacje; kolejny lokalny plan obejmuje ich restart i zachowuje zaktualizowany backend na potrzeby wycofania właściciela. Zobacz [przekazanie backendu](./backend-handoff.md), aby poznać jego zakres i kontrakt odzyskiwania.

Weryfikatory programowe importują `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` lub `runtimeDigestRecord` z `@omnitron-dev/omnitron/runtime-artifact`. Funkcja `inspectRuntimeArtifact` zwraca sprawdzenie `assertUnchanged()` dla zweryfikowanej migawki systemu plików (`RuntimeArtifact`) i przyjmuje opcjonalną funkcję zwrotną `readDetails` wykonywaną między weryfikacją skrótu a końcowym jednoprzebiegowym sprawdzeniem aktualności. Zmieniona migawka unieważnia dowód; nie stanowi on trwałego upoważnienia do wykonania ani aktywacji.

## Śledzenie wdrożenia {#trace-a-deployment}

Otwórz **Projekty → Wdrożenia** i wybierz docelowy stos. Dopasuj identyfikator wydania i odbiorcę do śledzonej operacji. Zakończony transfer potwierdza jedynie dostarczenie. Przed zamknięciem okna sprawdź uruchomienie oraz stan zdrowia każdej generacji.

| Etap | Polecenie i dowody |
| --- | --- |
| Kompilacja | `omnitron release plan-build <project> <stack>` zapisuje definicję Pipeline dla wybranego wystawcy oraz przypiętych commitów projektu i frameworka. Przejrzyj plik wyjściowy przed zapisaniem. |
| Inspekcja | `omnitron pipeline show <id>` odczytuje zapisaną definicję, w tym wartości zmiennych środowiskowych. Zachowaj dane wyjściowe jako prywatne. Do sprawdzenia wykonania użyj `omnitron pipeline status <runId>`. |
| Weryfikacja kopii odzyskiwania | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` weryfikuje zatrzymaną kopię PostgreSQL i MinIO na zarejestrowanych węzłach. |
| Próba migracji | `omnitron stack prepare-rehearsal <project> <stack> <release>` wykorzystuje przebieg weryfikacji fizycznej. Następnie `omnitron stack rehearse-migrations <project> <stack> <release>` uruchamia przejrzany rejestr aplikacji na tej prywatnej kopii. |
| Test powrotu po zapisach | `omnitron stack plan-recovery <project> <stack> <release>` tworzy definicję powiązaną z wydaniem powrotnym, commitem sondy i węzłem QA. Jej krok QA uruchamia `omnitron pipeline qualify-recovery` z przypiętym weryfikatorem i danymi wejściowymi. |
| Sprawdzenie dopuszczenia | `omnitron stack check-release <project> <stack> <release>` raportuje, czy cel akceptuje to wydanie. Przejrzyj jego blokery przed zatrzymaniem czegokolwiek. |

### Odzyskiwanie utraconej odpowiedzi {#recover-a-lost-reply}

Najpierw sprawdź pierwotne uruchomienie za pomocą `omnitron pipeline reconcile <runId>`. Uzgadnianie odczytuje potwierdzenia. Sam brak odpowiedzi nie pozwala stwierdzić, czy odbiorca już podjął działanie.

- Dla wybranego wydania **potwierdź działające generacje** za pomocą `omnitron stack confirm-start <project> <stack>`. Podaj pierwotne wartości `--release`, skrótu `--manifest` oraz `--node-id`. Sprawdza to działające aplikacje bez uruchamiania kolejnej kopii.
- Dla pełnego zatrzymania **potwierdź oryginalną operację** za pomocą `omnitron stack confirm-stop <project> <stack>`. Dopasuj `--operation`, `--source-node` i `--source-host` do przejrzanego zatrzymania.
- W przypadku przerwanej lokalnej aktualizacji polecenie `omnitron runtime update resume-apps <digest> <project> <stack>` wyświetla podgląd aplikacji pominiętych po niepowodzeniu wymagania wstępnego. Zweryfikuj proponowaną listę przed podaniem `--review`.

### Sprawdzanie przerwanej instalacji {#inspect-an-interrupted-installation}

W przypadku przerwanego etapu pasywnego użyj `omnitron fleet rollout inspect-stage-fence <node>` z wykwalifikowanym inspektorem. Odpowiednikiem tego polecenia dla administratora systemu Linux jest `omnitron service inspect-stage-fence`. Zachowaj obserwację i zweryfikuj dowody hosta oraz ponownego uruchomienia przed użyciem `omnitron fleet rollout recover-stage-fence` lub jego lokalnego odpowiednika `omnitron service recover-stage-fence`.

Polecenie `omnitron service recover-installation` sprawdza nieaktywny instalator i jego dzierżawę. Wycofuj wyłącznie przejrzaną dzierżawę na zarejestrowanej instancji. Wewnętrzny krok `omnitron fleet retain-bundles` stanowi część nadzorowanego przepływu pracy. Zachowaj jego potwierdzenie wraz z uruchomieniem.

## Cykl życia demona {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Uruchamia demona w tle. Automatycznie wykrywa plik `omnitron.config.ts`
w bieżącym katalogu roboczym lub dowolnym katalogu nadrzędnym.

| Opcja                        | Działanie                                                                        |
| ---------------------------- | -------------------------------------------------------------------------------- |
| `-c, --config <path>`        | Jawna ścieżka do pliku `omnitron.config.ts`                                      |
| `-p, --project <name>`       | Początkowa nazwa projektu (domyślnie: wykrywana automatycznie z CWD)             |
| `-f, --foreground`           | Uruchomienie demona podłączonego do terminala lub nadzorcy                       |
| `--no-infra`                 | Pominięcie przygotowywania infrastruktury Docker                                 |
| `--no-watch`                 | Wyłączenie obserwowania zmian w plikach dla całego demona                        |
| `--master`                   | Pierwsze uruchomienie: konfiguracja jako węzeł master w klastrze                 |
| `--slave [host:port]`        | Pierwsze uruchomienie: konfiguracja jako węzeł slave; opcjonalny adres master    |
| `--webapp` / `--no-webapp`   | Przełączenie automatycznego uruchamiania interfejsu Console                      |

Uruchomienie na pierwszym planie przekazuje sterowanie do cyklu życia demona, a nie do procedury zakończenia CLI. Po inicjalizacji proces nadal obsługuje żądania RPC; jego zamykaniem zajmuje się Titan. Jeśli demon już działa, kolejne wywołanie `up --foreground` zgłasza ten stan i kończy działanie bez uruchamiania drugiego kontrolera.

### `omnitron down` {#omnitron-down}

Zatrzymuje demona — w kontrolowany sposób zatrzymuje każdy zarządzany projekt,
stos i kontener infrastruktury należący do tej samodzielnej instalacji. Wypisuje
wyłącznie wyjście tekstowe (odrzuca `--json` oraz `OMNITRON_OUTPUT=json` z kodem
wyjścia `2` przed uruchomieniem) i kończy się kodem niezerowym, jeśli
zatrzymanie się nie powiedzie lub nie można połączyć się z demonem.

### `omnitron release preflight` {#omnitron-release-preflight}

Sprawdza dostępność narzędzi do budowania, skonfigurowaną pojemność buildera,
aktywne i kolejkowane zadania oraz obsługę publikacji do współdzielonego magazynu.
Obsługuje `--json` na potrzeby bramek w CI i potokach.

### `omnitron release builds [project]` {#omnitron-release-builds}

Wyświetla listę zadań budowania kontrolera, opcjonalnie zawężoną do jednego
projektu `[project]` wpisanego do rejestru. Obsługuje `--json` dla agentów i
klientów CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Odczytuje pojedyncze zadanie budowania po identyfikatorze, wraz z bramkami,
postępem i ostatnim błędem. Przekazanie `--follow` pozwala śledzić przejścia
między fazami do osiągnięcia stanu końcowego przez zadanie; obsługuje `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Anuluje jedno kolejkowane lub wykonywane zadanie budowania po identyfikatorze,
nie naruszając slotów zajmowanych przez inne projekty. Obsługuje `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Odczytuje decyzję dopuszczenia wdrożenia dla lokalnego lub zdalnego stosu,
korzystając z tej samej metody tylko do odczytu co okno dialogowe wdrażania w
Console. Obsługuje `--json` i w przypadku odmowy kończy się kodem niezerowym.

| Opcja | Działanie |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: przegląd restartu aplikacji u tego samego właściciela z zachowaniem kontenerów |
| `--add-application <name>` | Z opcją `--infrastructure preserve`: przegląd dodania jednej niezależnej aplikacji (bez zależności startowych ani migracji) u odbiorcy obsługującego `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Z opcją `--infrastructure preserve`: przegląd wycofania się z rozszerzenia o jedną aplikację (przekaż wynikowy przegląd do `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Ponowne sprawdzenie źródła zastępczego przygotowanego w dokładnie tej postaci |
| `--recovery-release <id>` | Przegląd wydania powrotnego zakwalifikowanego do zapisów na zmigrowanym schemacie |
| `--recovery-run <uuid>` | Identyfikator natywnego uruchomienia kwalifikacyjnego dla wydania powrotnego |
| `--recovery-probe <commit>` | Pełny commit Git zakwalifikowanej sondy odzyskiwania aplikacji |
| `--first-write` | Inspekcja nadzorowanych aplikacji i dopuszczenia pierwszego zapisu dla migracji addytywnej |
| `--verify-run <uuid>` | Ponowny odczyt natywnej, zamkniętej kopii fizycznej podczas inspekcji pierwszego zapisu |

### `omnitron ping` {#omnitron-ping}

Sprawdza, czy demon odpowiada na swoim gnieździe. Kod wyjścia `0` oznacza
osiągalność; kod niezerowy oznacza, że demon jest zatrzymany lub nieosiągalny.
Wypisuje wyłącznie wyjście tekstowe (odrzuca `--json` oraz `OMNITRON_OUTPUT=json`
z kodem wyjścia `2`; do ustrukturyzowanego sprawdzania żywotności użyj
`omnitron --json status` lub `omnitron --json health`).

### `omnitron kill` {#omnitron-kill}

Wymusza zakończenie lokalnego procesu demona, gdy `omnitron down` nie odpowiada.
Nie wykonuje kontrolowanego wygaszania aplikacji; po użyciu należy sprawdzić
działające procesy oraz potwierdzenia właściciela.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Rejestruje procesy platformy w systemie operacyjnym. W trybie rezydentnym
właściciel utrzymuje działanie aplikacji, podczas gdy niezależny guardian
nadzoruje backend. W trybie sprzężonym demon jest również właścicielem procesów
aplikacji, więc awaria demona może je przerwać. Nadzór systemu operacyjnego i
nadzór aplikacji mają odrębne zakresy odpowiedzialności.

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron service install` | Rejestruje nadzór systemu operacyjnego; tryb rezydentny wymaga zatrzymanego backendu i właściciela |
| `omnitron service install --prepare` | Przygotowuje niezależne definicje usług właściciela i backendu bez zatrzymywania procesów |
| `omnitron service install --prepare --owner-runtime <sha256>` | Przygotowuje zainstalowaną wersję właściciela oddzielnie od wybranego guardiana/backendu |
| `omnitron service initialize-system-slave [review] [--check]` | Sprawdza (`--check`) lub inicjalizuje wyłącznie rezydentną politykę węzła slave (`config.json` z `executionHost.enabled: true`) dla pustej instalacji Linux, gdy zarówno systemowy menedżer systemd, jak i menedżer systemd użytkownika zgłaszają brak obu ról |
| `omnitron service publish-initial-system-plan [review] [--check]` | Sprawdza (`--check`) lub publikuje pierwszy prywatny rekord nadzoru rezydentnego (`supervision.json` oraz `execution/`) na pustej instalacji Linux po wykonaniu `service install --scope system --prepare` |
| `omnitron service system-pair-initial <review\|install\|observe> --publication <base64url> [--review <digest>]` | Polecenie operatora root (w czystym środowisku bez `OMNITRON_HOME`, `NODE_OPTIONS` ani `NODE_PATH`) do przeglądu, instalacji lub obserwacji pierwszej zatrzymanej pary jednostek `/etc/systemd/system`; kończy się kodem `1` dla stanu `partial` |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Dedykowane konto usługi Linux publikuje sprawdzony rekord nadzoru i zachowuje poprzednika. |
| `omnitron service system-pair <action>` | Administrator hosta przegląda, instaluje lub uruchamia dedykowaną parę systemd. Instalacja i uruchomienie wymagają dokładnego przeglądu. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Odczytuje oba zachowane podglądy środowiska uruchomieniowego z wykorzystaniem dedykowanej tożsamości usługi Linux. |
| `omnitron service system-transition <operation>` | Nadzoruje przejrzane przejście pary systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`, `retire`); `--recovery-review` przyjmuje skrót SHA-256 poprzedniego pliku `prepared.json` przy zastępowaniu niezgodnego, odrzuconego operatora bezpośredniego, a `--retention <hex>` steruje operacją `retire` w celu usunięcia zastąpionego środowiska uruchomieniowego po potwierdzonej aktualizacji na zimno (ukryte polecenie `omnitron service system-seal` pieczętuje niepotwierdzone przygotowanie bezpośrednie; ukryte polecenie `omnitron service system-revalidate` jednokrotnie odnawia lub obserwuje zapieczętowany wybór uruchamiania dla zachowanego stosu). |
| `omnitron service receiver-completion --request <base64url>` | Kończy nierozstrzygniętą instalację pasywnego odbiornika na podstawie zachowanego, zweryfikowanego wcześniej źródła za pośrednictwem niezależnego inspektora, bez ponownego przesyłania danych. |
| `omnitron service receiver-retention --request <base64url>` | Usuwa wyłącznie zweryfikowane duplikaty `source/` oraz `runtime.tgz` z wcześniejszego etapu pasywnego odbiornika po zwykłej instalacji kolejnej wersji. |
| `omnitron service user-enrollment --request <input>` | Inspekcja tylko do odczytu dotycząca rejestracji w menedżerze użytkownika Linux (wymaga `--json`; nie generuje wyzwania dzierżawy ani żadnych mutacji). |
| `omnitron service user-operator <operation> --review <digest>` | Odbiera lub sprawdza zakwalifikowanego, nieaktywnego operatora menedżera użytkownika Linux (`inbox`, `place`, `inspect`) w ramach aktywnej dzierżawy Fleet. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Przygotowuje propozycję dla menedżera użytkownika Linux w ramach aktywnej dzierżawy Fleet bez wykonywania jakichkolwiek mutacji. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Wiąże zweryfikowanego operatora z planem użytkownika Fleet na hoście objętym rejestracją (lub sprawdza zachowane zatwierdzenie). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Wykonuje jednokrotnie (`execute`) lub obserwuje (`observe`) dokładnie zatwierdzone polecenie menedżera użytkownika w ramach aktywnej dzierżawy Fleet (ukryte polecenie `omnitron service user-pair-maintenance --selector <hex>` obsługuje przejrzane wstrzymania bramy; ukryte polecenie `omnitron service user-pair-retention --request <hex>` usuwa zastąpione środowisko uruchomieniowe w zakresie użytkownika Linux po potwierdzonej aktualizacji na zimno). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Sprawdza lub odzyskuje starszą barierę pasywnego stagingu podczas przejścia dostarczania systemowego w systemie Linux |
| `omnitron service recover-installation` | Sprawdza lub odzyskuje przerwaną instalację usługi systemu operacyjnego |
| `omnitron service uninstall` | Zatrzymuje nadzorowanego demona i usuwa usługę |
| `omnitron service status` | Informuje, czy system operacyjny sprawuje nadzór i jaki stan zgłasza |

Przygotowanie domyślnie przypisuje obie role do wybranego zapieczętowanego
środowiska uruchomieniowego. Opcja `--owner-runtime` wybiera innego, już
zainstalowanego i zweryfikowanego właściciela na podstawie pełnego skrótu SHA-256.
Natywny plik wykonywalny właściciela oraz zadeklarowane możliwości muszą spełniać
wymagania wybranego backendu. Po przejrzanym zatrzymaniu wykonaj instalację z tym
samym skrótem właściciela, wybranym skrótem backendu oraz zakresem usługi. Aby
przejrzeć inne zainstalowane role, powtórz `service install --prepare` przy
zatrzymanych usługach. Zapisany plan musi nadal należeć do tej samej instancji,
katalogu wykonawczego, zakresu i natywnych usług; zwalidowane prywatne środowisko
tego planu jest zachowywane dokładnie w tej samej postaci, włącznie z sekretami
nieobecnymi w bieżącej powłoce. Nieprawidłowe zapisane rekordy powodują odrzucenie
przygotowania. Instalacja utrzymuje ścisłe dopasowanie ról pod blokadą operacji
środowiska uruchomieniowego i wymaga zatrzymanych procesów oraz wyciszonych
natywnych usług; sam brak PID nie wystarcza. Nie zatrzymuje usług, nie wybiera
wariantu zapasowego ani nie aktualizuje automatycznie możliwości starego
właściciela. Aktualizacje samego backendu korzystają z `backend upgrade` i
zachowują bieżącego właściciela.

| Platforma | Zakres (`--scope user\|system`) | Zapisywane pliki |
| --------- | ------------------------------- | ---------------- |
| macOS | `user` (domyślnie dla master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` w trybie rezydentnym) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` w trybie rezydentnym) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` w trybie rezydentnym) |
| Linux | `system` (domyślnie dla slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` w trybie rezydentnym) |

**Restarty następują wyłącznie po awarii**, dzięki czemu `up` i `down`
zachowują swoje dotychczasowe znaczenie. Kontrolowane `omnitron down` kończy
się kodem 0 i demon pozostaje zatrzymany; awaria lub sygnał `SIGKILL` powoduje
nieprawidłowe zakończenie i ponowne uruchomienie
(`KeepAlive={SuccessfulExit:false}` w launchd, `Restart=on-failure` w systemd).
Zainstalowanie usługi nie odbiera możliwości używania `down`.

W trybie sprzężonym nadzorca uruchamia ten sam plik `daemon-entry.js`, który
`omnitron up` uruchamia przez fork — jedna ścieżka kodu demona obsługiwana
przez dwa mechanizmy uruchamiania — a ten punkt wejścia utrzymuje strażnika PID
wymuszającego pojedynczą instancję, dzięki czemu obie instancje nigdy nie zajmą
gniazda jednocześnie.

## SDK deweloperskie {#development-sdk}

Począwszy od wersji Omnitron 0.4.9, uruchomienie lub ponowne uruchomienie
aplikacji źródłowej odświeża przed startem jej istniejące konteksty esbuild.
Naprawiona instalacja pakietów jest rozwiązywana ponownie, nawet gdy pliki
źródłowe aplikacji nie uległy zmianie. CLI i RPC zgłaszają powodzenie tylko
w przypadku aplikacji potwierdzonych jako działające (online); przed ponowną
próbą sprawdź nieudane lub trwające uruchamianie.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron sdk init` | Przygotuj hook pnpm i plik blokady (lockfile) dystrybucji w obszarze roboczym konsumenta |
| `omnitron sdk dev [checkout]` | Wybierz lokalny pakiet SDK i obserwuj go; `--stack <name>` włącza odświeżanie obserwowanych aplikacji lokalnych; `--reuse-only <digest>` ponownie wykorzystuje zweryfikowaną kompilację bez ponownego budowania |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Zbuduj SDK, uruchom zatrzymane lokalne drzewo robocze na zweryfikowanej infrastrukturze i kontynuuj obserwowanie. Dodaj `--no-watch`, aby wykonać pojedynczy przebieg. |
| `omnitron sdk status [--stack <name>] [--explain]` | Zweryfikuj importy i pokaż aktywne źródło. Dla stosu porównaj wyjścia SDK oraz bieżące generacje właściciela z zapisanymi potwierdzeniami odświeżenia. `--explain` uruchamia diagnostykę offline lokalnych metadanych rejestru, rewizji/drzewa kopii roboczej (checkout), pliku lockfile/danych wejściowych, rozwiązanych wersji SDK oraz `previous.identity` (`device-changed-without-uuid`; nowe potwierdzenia na macOS wiążą UUID woluminu APFS + inode) bez kontaktowania się z właścicielem (`admission: "not-checked"`). Obsługuje globalną opcję `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Potwierdź jedno świeże uruchomienie `preserve` (lub zmianę ograniczoną do zadeklarowanych `staticCheckoutFiles`) na niezmienionym, zaakceptowanym SDK z rejestru bez ingerowania w inne stosy. Akceptuje pełne identyfikatory commitów konsumenta pisane małymi literami w formacie SHA-1 (40 znaków szesnastkowych) lub SHA-256 (64 znaki szesnastkowe) zgodne z formatem obiektów repozytorium. |
| `omnitron sdk prepare [checkout] --check` | Sprawdź, czy kolejny wybór deweloperski wymaga migawki odzyskiwania. Pomiń `--check`, aby zapisać ją w trakcie obsługi żądań przez konsumentów. |
| `omnitron sdk reconcile --stack <name> --check` | Sprawdź zapisane uruchomienie SDK względem właściciela. Pomiń `--check`, aby potwierdzić przyjęte uruchomienie. |
| `omnitron sdk adopt --stack <name> --check` | Przy zatrzymanych konsumentach przejrzyj bieżące pliki. `--review <digest>` akceptuje przejrzany stan i zachowuje wcześniejszą niepewną próbę w historii. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Przywróć lub przygotuj przejrzane przejście na zamrożone SDK z rejestru z jawnymi artefaktami wycofania (z weryfikacją pełnych identyfikatorów obiektów SHA-1/SHA-256 konsumenta; przy pierwszym przejściu bez wcześniejszego potwierdzenia SDK może zachować dokładnie jedną zatwierdzoną poprawkę `@omnitron-dev/prism` na potrzeby wycofania w `plan.before.rollbackPatch`; ustaw `OMNITRON_SDK_INSPECTION_PNPM` na bezwzględną ścieżkę do pliku binarnego pnpm podczas inspekcji równoległego projektu działającego lokalnie, przypinającego inną wersję pnpm) |
| `omnitron sdk vendored` | Przywróć zatwierdzone w repozytorium archiwa SDK i zweryfikuj integralność ich pliku lockfile, zainstalowane pliki oraz pakiety przechodnie |
| `omnitron sdk recover [--stack <name>]` | Przywróć zachowane bajty SDK i powiązania zależności bez ponownego budowania ani instalacji |

Każde polecenie akceptuje opcję `--project-dir <path>`. Wybór deweloperski jest
lokalny dla danej maszyny. Obserwator działa na pierwszym planie w `sdk dev`;
zapisanie wyboru nie tworzy obserwatora w tle. Pozostaw to polecenie uruchomione
lub wznów je po zakończeniu.

Polecenie `recover` wymaga zachowanego przejścia ze zweryfikowaną własnością
plików oraz zatrzymanych aplikacji źródłowych. Z opcją `--stack` sprawdza także
wskazany stos lokalny. Odmawia nadpisania niepowiązanych zmian ani plików
wyjściowych, których własność nie została zapisana przed przerwanym budowaniem
lub instalacją. Odzyskiwanie przywraca bajty oraz powiązania; nie uruchamia
ponownie aplikacji ani nie potwierdza ich gotowości. Przed wznowieniem pracy
sprawdź `sdk status` oraz przejrzany stan stosu.

Począwszy od wersji Omnitron 0.4.9, `sdk status` weryfikuje również bieżące
dane wejściowe kompilacji Turbo, natywnego producenta Node oraz skróty (digesty)
wyjść. Zgłasza aktualną kompilację wyłącznie wtedy, gdy zgadzają się one z
zapisanym punktem kontrolnym kompilacji. Zmienione źródła lub zależności,
niekompletna kompilacja albo starszy punkt kontrolny wymagają ponownego
zbudowania przez `sdk dev`; inspekcja nigdy nie instaluje, nie buduje ani nie
uruchamia ponownie aplikacji.

Dla stosu działającego na potwierdzonej instalacji SDK z rejestru polecenie
`sdk status --stack` weryfikuje również nowe generacje aplikacji wytworzone
przez łańcuch zaakceptowanych aktualizacji środowiska uruchomieniowego
`local-sync` (z użyciem punktu odniesienia `registrySdk` tylko do odczytu,
dołączanego przez `runtime update prepare`, gdy powiązana ścieżka
`registeredPath` rozwiązuje się do fizycznego katalogu `root`, a obsługujące
generacje, identyfikator właściciela, zachowany identyfikator zatrzymania oraz
inwentarz zgadzają się na etapach przygotowania, dopuszczenia, przywrócenia i
akceptacji). `registrySdk` służy wyłącznie jako dowód punktu odniesienia dla
`sdk status --stack` — nigdy nie modyfikuje potwierdzeń instalacji ani nie
autoryzuje wyboru SDK, odzyskiwania, uzgadniania czy migracji i nie może zostać
wystawiony przez przerwany plan, wycofanie, zwykłe zatrzymanie/uruchomienie,
`preservationRenewal` ani zmienioną kopię roboczą (checkout). Podczas
zachowywania danych SDK komunikaty postępu raportują ukończone zwykłe pliki,
dowiązania symboliczne oraz logiczne MiB co najwyżej raz na 2 sekundy (i raz na
etapie `verify`).

Obserwowanie SDK wykorzystuje Xec Loader do monitorowania systemu plików.
Począwszy od wersji Omnitron 0.4.9, obserwowane katalogi i współdzielone pliki
wynikają z grafu zadań Turbo; to dane wejściowe Turbo decydują, czy zmiana
wymaga kompilacji. Deklaruj dane wejściowe kompilacji w Turbo, w tym generatory
i współdzieloną konfigurację. Nieobsługiwane lub nieograniczone katalogi główne
obserwowania skutkują jawnym błędem. Atomowe zapisy są wykrywane, zmiany są
łączone (coalesced), a edycje wykonane w trakcie kompilacji są przetwarzane po
jej zakończeniu. Wygenerowane wyjścia i zainstalowane zależności nie wywołują
pętli przebudowywania. Anulowanie zamyka obserwatory i czeka na zakończenie
bieżącej kompilacji.
Zobacz [lokalne tworzenie SDK i wdrożenia z rejestru](./releases.md#local-sdk-development-and-registry-deployments).

## Zarządzanie projektami {#project-management}

*Projekt* to jedno repozytorium z wieloma nazwanymi stosami. Zarejestruj
repozytorium raz; konfiguracje w podkatalogach dodają stosy do tego właściciela.
Zobacz [projekty i stosy](./projects.md), aby poznać zasady kompozycji i
bezpiecznej konsolidacji.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron project add <name> <path>` | Zarejestruj repozytorium raz |
| `omnitron project configuration list <project>` | Wyświetl listę zarządzanych źródeł konfiguracji |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Zaimportuj każdy stos źródłowy; opcjonalna flaga `--registration` zachowuje starszą przestrzeń nazw |
| `omnitron project configuration detach <project> <name>` | Przywróć zaimportowane źródło jako samodzielną rejestrację bez ponownego uruchamiania aplikacji |
| `omnitron project topology` (opcjonalnie projekt, `--stack <name>`) | Skonfigurowane zależności i ostrzeżenia dotyczące pokrycia; obsługuje globalną opcję `--json` |
| `omnitron project list` (alias `proj list`) | Wyświetl listę zarejestrowanych projektów |
| `omnitron project remove <name>` | Wyrejestruj (nie usuwa plików) |
| `omnitron project scan` | Przeskanuj procedury startowe (bootstrap) aplikacji i zaraportuj ich wymagania infrastrukturalne |

Aliasy: `omnitron proj` działa tak samo jak `omnitron project`.

## Zarządzanie stosami {#stack-management}

*Stos* (*stack*) to nazwane środowisko w ramach projektu (typowe
wartości: `dev`, `staging`, `prod`). Stosy ograniczają zakres wdrożeń
i infrastruktury do wybranego podzbioru aplikacji projektu.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Wszystkie stosy we wszystkich projektach (filtrowanie przez `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tworzy nowy stos (`-t, --type local\|remote\|cluster`, domyślnie `local`; `-a, --apps` — nazwy rozdzielone przecinkami lub `all`, domyślnie `all`) |
| `omnitron stack delete <project> <stack>` | Usuwa stos |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status poszczególnych aplikacji w stosie (oraz opcjonalne oczekiwanie na potwierdzenie zdalnego wdrożenia) |
| `omnitron stack progress <project> [stack]` | Najnowsza obserwacja zdalnego transferu dla każdego stosu, węzła i aplikacji, wraz z identyfikatorem operacji oraz ewentualnym identyfikatorem wydania |
| `omnitron stack diagnose <project> <stack>` | Kontrole wymagań wstępnych w trybie tylko do odczytu oraz planowane zmiany przed uruchomieniem |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Podgląd lub potwierdzenie przez administratora [zachowanych obserwacji kontenerów](#revalidate-local) (`--checkout-restart` zapewnia zgodność z poprzednim lokalnym backendem sprzed odzyskiwania bramy po restarcie drzewa roboczego). Pozostawia aplikacje w zastanym stanie (zatrzymane lub uruchomione). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Podgląd lub potwierdzenie przez administratora [przeładowania lokalnego modułu Lua bramy](#reload-local-gateway) na działającym lokalnym stosie opartym na drzewie roboczym z zachowanymi kontenerami (`--revalidate` wykonuje sprawdzenie po restarcie Dockera). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Przegląd lokalnej zmiany bramy po zimnym starcie bez uruchamiania aplikacji.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Pobiera brakujące wydanie ze skonfigurowanego magazynu, sprawdza dopuszczenie celu i przygotowuje archiwa na stosie lokalnym lub zdalnym |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Uruchamia stos. Jawnie wskazane wydanie staje się trwałym lokalnym wyborem i jest używane przy kolejnych uruchomieniach. Z opcją `--infrastructure preserve` flagi `--add-application` / `--return-expansion` stosują lub cofają rozszerzenie o pojedynczą aplikację. |
| `omnitron stack start <project> <stack> --working-tree` | Uruchamia zatrzymany lokalny stos na podstawie źródła z rejestru i czyści wybór wydania. Stosy korzystające wyłącznie z wydań odrzucają tę opcję. |
| `omnitron stack resume <project> <stack>` | Wznawia zachowane wydanie na węzłach objętych potwierdzonym zatrzymaniem klastra. Wyniki częściowe i niepotwierdzone kończą się niezerowym kodem wyjścia. Sprawdź każdy węzeł w danych wyjściowych `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Sprawdza każdy cel za pomocą `--dry-run`. Domyślne działanie zatrzymuje aplikacje i kontenery, zachowując wolumeny. Dodaj `--keep-infrastructure`, aby zatrzymać same aplikacje przy zachowaniu kontenerów i ich własności. Do wykonania użyj tego samego trybu i skrótu. |
| `omnitron stack runtime <project> <stack>` | Wyświetla szczegóły środowiska uruchomieniowego (kontenery, porty) |

Zatrzymanie serwisowe obejmujące wyłącznie aplikacje wyłącza również ich
automatyczne wznawianie i zachowuje wybrane wydanie. Restart backendu ani procesu
właściciela nie uruchamia aplikacji ponownie; wymagane jest jawne wywołanie
`stack start`. Oba tryby zatrzymywania współdzielą te same uprawnienia, proces
przeglądu, barierę wykonania oraz potwierdzenia dla poszczególnych węzłów.
Starszy węzeł zdalny, który nie może potwierdzić zachowania zasobów, blokuje
przygotowanie zamiast uruchamiać destrukcyjne rozwiązanie awaryjne. Zobacz
[potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops).

### Po lokalnym restarcie Dockera {#revalidate-local}

Jeśli te same kontenery ponownie są sprawne, lecz zmieniła się ich
zaobserwowana generacja, administrator może zweryfikować zebrane dowody
w działającym backendzie. Wymaga to lokalnego stosu wpisanego do rejestru,
który zarządza własną infrastrukturą, zachowanej alokacji oraz istniejącego
zatwierdzenia uruchomienia w trybie zachowania infrastruktury.

```bash
omnitron --json stack revalidate sample dev
```

Porównaj w podglądzie projekt, stos, identyfikatory kontenerów i wykryte
zmiany. Przed podjęciem decyzji o potwierdzeniu sprawdź wartość `data.launch`.

| Co się zmieniło? | `data.launch` | Skutek potwierdzenia |
| --- | --- | --- |
| Zatwierdzenie nadal pasuje | `unchanged` | Zapisane zatwierdzenie uruchomienia pozostaje aktualne. |
| Różni się wyłącznie natywna obserwacja | `renew` | Omnitron odnawia zatwierdzenie na podstawie tej obserwacji. |
| Poprzedniego uruchomienia nie da się odtworzyć na podstawie nowych dowodów | `separate-review-required` | Monitoring otrzymuje nową obserwację. Zapisane uruchomienie pozostaje bez zmian. |

Jeśli uruchomienie wymaga osobnego przeglądu, sprawdź je poleceniem
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Aby potwierdzić, przekaż dokładną wartość `data.digest` do polecenia
`omnitron stack revalidate sample dev --review <digest>`. Sprawdza ono
kontenery ponownie. Podmiana kontenera albo zmiana właściciela, konfiguracji
lub powiązania ingress blokuje potwierdzenie. Żaden z tych kroków nie uruchamia
aplikacji, nie tworzy kontenerów, nie wybiera wydania ani nie uruchamia migracji.

### Przeładowanie lokalnego modułu Lua bramy {#reload-local-gateway}

Na działającym, niezależnie zarządzanym lokalnym stosie opartym na drzewie
roboczym z zachowanym kontenerem bramy administrator może przejrzeć i przeładować
pojedynczy istniejący plik `lua/*.lua` (tryb `0644`), który zmienił się między
dwoma różnymi 40-znakowymi commitami Git, bez zatrzymywania aplikacji ani
podmiany kontenera.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Podgląd odczytuje oba commity z lokalnych obiektów Git, weryfikuje, że HEAD,
indeks Git oraz aktywnie zamontowane pliki odpowiadają `--to`, sprawdza
poprawność czterech punktów montowania bramy w trybie tylko do odczytu
(`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`) oraz zwraca
`operation: "reload"` (lub `"adopt"`, gdy wcześniej potwierdzone przeładowanie
oczekuje już wyłącznie na uzgodnienie przez monitor) wraz z 64-znakowym
skrótem SHA-256 w polu `digest`. Potwierdź za pomocą `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Przeładowanie testuje konfigurację OpenResty, zapisuje prywatne potwierdzenie
zamiaru w `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, wysyła
jeden sygnał `HUP`, czeka na uruchomienie nowych procesów roboczych pod tym
samym procesem głównym i odnawia zapisane zatwierdzenie uruchomienia tylko
wtedy, gdy `launch` ma wartość `renew`. Jeśli podczas zatwierdzania zostanie
utracone potwierdzenie RPC, CLI kończy działanie niezerowym kodem wyjścia z
`outcome: "unknown"` i nie ponawia próby automatycznie; przed podjęciem kolejnej
akcji sprawdź stos i ponownie wyświetl podgląd.

W przypadku wyłączonego lokalnego stosu użyj `--retained-stop <uuid>` z bieżącym
zakończonym zatrzymaniem `--keep-infrastructure` (zimne zatrzymanie bramy,
przy którym nie działa żaden aktywny monitor infrastruktury, ustawia
`coldGateway: true` w `stack stop --keep-infrastructure --dry-run` i wymaga
niezależnego potwierdzenia inwentaryzacji oraz jawnego `--review <digest>`,
zapisując `retainedGatewaySha256`). Opcje `--revalidate` i `--retained-stop`
wzajemnie się wykluczają, a `--retained-stop` musi być identyfikatorem UUID v4
pisanym małymi literami. Sprawdź każdy zachowany identyfikator kontenera, czas
uruchomienia oraz skrót Lua. Przy dodawaniu `--review <digest>` zachowaj te same
commity i UUID zatrzymania. Zarówno podgląd, jak i potwierdzenie zgłaszają
`savedStart: null` oraz `launch: "separate-review-required"`. Aplikacje
pozostają zatrzymane. Potwierdzenie bramy nie autoryzuje użycia SDK, kopii
zapasowej ani migracji bazy danych.

### Ponowne uruchomienie z zachowaną infrastrukturą {#restart-with-preserved-infrastructure}

W przypadku zachowanego wydania sprawdź uruchomienie w trybie zachowania przed
jego wykonaniem:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Po zatwierdzonym w przeglądzie zatrzymaniu użyj zwróconego skrótu dokładnie dla
tego uruchomienia:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Uruchomienie w trybie zachowania ponownie weryfikuje dopuszczenie wydania oraz
natywne dowody dotyczące infrastruktury. Pomija aprowizację, konfigurację
początkową, migracje, przesyłanie plików statycznych i przygotowanie środowiska;
niezgodność powoduje odrzucenie uruchomienia. Zmiana środowiska uruchomieniowego
lub ścieżki instalacji może unieważnić wcześniejszy skrót i wymagać nowego
przeglądu.

Polecenie `stack stop --keep-infrastructure` trwale wybiera politykę
zachowania infrastruktury. Zwykłe uruchomienie lub autostart nie mogą jej po
cichu zastąpić uzgodnieniem. Jawna opcja `--infrastructure reconcile` jest
osobno weryfikowaną operacją aprowizacji, konfiguracji i migracji. Granicę
odpowiedzialności opisano w sekcji
[własność infrastruktury](./infrastructure.md#infrastructure-ownership).

Przed pierwszym uruchomieniem lub po zmianie środowiska:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Ten sam raport jest dostępny w Console w sekcji **Stacks → Diagnose**. Dane JSON
zawierają pola `checkedAt`, `durationMs`, `status`, ustrukturyzowane `checks`
oraz jawne pokrycie `deferred`. Kod wyjścia `0` oznacza zaliczenie kontroli
wymagań wstępnych (z ewentualnym planowanym tworzeniem lub pobieraniem zasobów);
`1` oznacza wykrycie blokad; `2` oznacza niekompletne dowody lub niepowodzenie
żądania. Pomyślny wynik kontroli wymagań wstępnych nie potwierdza poprawności
migracji bazy danych ani uruchomienia aplikacji. Nie jest wykonywana żadna
aprowizacja ani migracja.

Lokalne kontrole Dockera obejmują zadeklarowaną własność kontenerów, zmiany
specyfikacji, stan zdrowia, dostępność obrazów i nazwanych wolumenów, punkty
montowania typu bind oraz konflikty portów na hoście. Kontrole zdalnych hostów
docelowych pozostają jawnie niekompletne; uzupełniających dowodów dostarczają
`infra inspect` oraz `node check`. Konfiguracja projektu to konfiguracja
załadowana przez demona; po edycji plików konfiguracyjnych projektu należy ją
przeładować.

### Przeniesienie zatrzymanego stosu na zweryfikowany węzeł {#move-a-stopped-stack}

| Polecenie | Co ustala |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Zapisuje przenośne deklaracje wdrożeniowe na kwalifikowanej maszynie budującej. |
| `omnitron stack review-host-bindings <project> <stack>` | Odczytuje publiczną konfigurację hosta oraz skróty jednostek dla wydania i odbiorcy. |
| `omnitron host-config attest <profile>` oraz `omnitron host-config receive <ticket>` | Poświadcza zainstalowaną prywatną konfigurację i autoryzuje krótkotrwałą pasywną instalację na docelowym hoście z systemem Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instaluje zweryfikowane konfiguracje hosta przy użyciu biletu odbiorcy. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Weryfikuje wydane subadresy sieci głównej Monero względem portfela na podstawie odcisków palców z solą odczytanych ze standardowego wejścia. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Przeprowadza przegląd wydania i odbiorcy dla zatrzymanego stosu. Przekazanie zwróconego skrótu do `--review` zapisuje to rozmieszczenie (uruchomienia potwierdza się za pomocą `stack confirm-start --journal-run <ids...>`). |

Decyzja o rozmieszczeniu wskazuje maszynę docelową. Po uruchomieniu zweryfikuj stan środowiska uruchomieniowego i dane aplikacji. [Cykl życia wydania](./releases.md)

## Cykl życia aplikacji {#app-lifecycle}

`omnitron watch` steruje obserwacją źródeł dla jednej aplikacji. Użyj `omnitron watch status <app>`, aby sprawdzić wpis rejestracji (wypisując `Source build <state> · attempt <N> · accepted <N|none>`, gdy jest obecny), `omnitron watch suspend <app>`, aby wstrzymać obserwację na czas działania procesu, oraz `omnitron watch resume <app> <receipt>`, aby przywrócić tę rejestrację dla przyszłych zmian.

Te polecenia przyjmują argument `[app]`. Bez podania aplikacji
działają na **wszystkich** zarządzanych aplikacjach.

Polecenia `start`, `stop` i `restart` zwracają wyłącznie wyjście tekstowe oraz odrzucają flagę `--json` i zmienną
`OMNITRON_OUTPUT=json` jeszcze przed rozpoczęciem działania. Użyj `omnitron list --json`,
aby uzyskać ustrukturyzowany podgląd wynikowego stanu aplikacji.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron start [app]` | Uruchamia wskazaną aplikację za pośrednictwem działającego demona. Uruchomienie całej floty może także wystartować zatrzymanego demona. |
| `omnitron stop [app] [-f]` | Zatrzymuje wybrane aplikacje. Przekaż `--force`, aby zażądać wymuszonego zatrzymania. |
| `omnitron restart [app]` | Zatrzymanie i ponowne uruchomienie |
| `omnitron reload [app]` | Przeładowuje nadzorowane procesy potomne sekwencyjnie dla wskazanej aplikacji bootstrap, zatrzymując się przy pierwszym błędzie procesu potomnego, zmianie tożsamości lub przekroczeniu 30-sekundowego limitu czasu kontroli stanu. Klasyczne aplikacje są restartowane. Obecne polecenie zbiorcze wywołuje pełny restart. |

Użyj pełnej nazwy aplikacji, takiej jak `omnitron start project/test/api` lub `omnitron stop project/test/api`, aby ograniczyć żądanie do jednej grupy procesów. Istniejąca aplikacja korzysta z definicji uruchamiania zapisanej w rejestrze, również po przeładowaniu projektu. Krótka nazwa współdzielona przez dwa stosy wymaga od operatora wskazania pełnej nazwy. Gdy brakuje wpisu uchwytu w rejestrze, start i restart akceptują deklarację z pasującego projektu i stosu. Jeśli uruchomienie wskazanej aplikacji nie może połączyć się z demonem, polecenie kończy się błędem. Start demona za pomocą `omnitron up` może również uruchomić skonfigurowane stosy. Użyj `omnitron stop all`, aby objąć każdą zarządzaną aplikację. Operacje te wymagają odpowiadającego demona. Po komunikacie o niedostępności demona lub zerwanym połączeniu zawsze potwierdź zaobserwowany stan aplikacji poleceniem `omnitron list --json`, zamiast ponawiać żądanie w ciemno. Do jawnego wyłączenia demona służy `omnitron down`.

Polecenie `stop` dla wskazanej aplikacji steruje bieżącą grupą procesów; **nie** utrwala
wykluczenia aplikacji we włączonym stosie. Późniejsze uruchomienie stosu lub odzyskiwanie podczas startu systemu
może ponownie uruchomić tę aplikację. Nie traktuj potwierdzenia udanego zatrzymania jako
gwarancji, że port lub tożsamość obciążenia pozostaną wolne dla procesu zastępczego.
`stack stop` zapisuje trwałą intencję dla **całego stosu**; nie zastępuje to
wykluczenia jednej aplikacji, podczas gdy pozostałe aplikacje w stosie pozostają aktywne.
[Kontrakt właściciela o ograniczonym zakresie](./backend-handoff.md#owner-compatibility) zapewnia
blokadę niższego poziomu, ale publiczny cykl życia pojedynczej aplikacji nie udostępnia jeszcze
tej gwarancji.

## Informacje {#information}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Jeden wiersz na aplikację, następnie po jednym na każdy proces w topologii |
| `omnitron status` | Przegląd całego demona (aplikacje, czas działania, lider, infrastruktura) |
| `omnitron config [--json]` | Wypisuje wynikową konfigurację ekosystemu |
| `omnitron init [--force]` | Zapisuje szablon startowy w bieżącym katalogu. Nadpisanie istniejącej konfiguracji wymaga potwierdzenia lub jawnego podania `--force`. |
| `omnitron init --existing --check` | Podgląd deklaracji frameworków i konfiguracji dla istniejącego pakietu lub przestrzeni roboczej. |
| `omnitron init --existing` | Zapisuje pustą konfigurację aplikacji i stosu do rejestracji. |

Anulowanie monitu o nadpisanie klawiszami Ctrl+C zachowuje istniejącą konfigurację i kończy działanie kodem `130`. Zastąpienie konfiguracji w trybie nieinteraktywnym wymaga flagi `--force`. Od wersji Omnitron 0.4.15 flagi `--automation`, `--database` i `--service` wybierają niezależne możliwości dla nowego [szablonu startowego projektu](./projects.md#choose-a-project). W przypadku istniejących przestrzeni roboczych postępuj zgodnie z [przewodnikiem rejestracji](./projects.md#bring-an-existing-project).

**Odczytywanie wierszy potomnych w `omnitron list`.** Każdy wcięty wiersz odpowiada
jednemu wpisowi w topologii procesów aplikacji, a dwie kolumny przekazują
informację, której nie da się wyrazić pojedynczą liczbą.

Wpis puli — deklarujący `instances > 1` — uruchamia kilka
procesów, a wiersz wypisuje identyfikator PID jednego z nich, dlatego pokazuje też
bieżącą liczbę aktywnych workerów: `transform (worker) ×2`. Gdy ta liczba
odbiega od wartości zadeklarowanej w topologii, jest wyświetlana na żółto jako
`×1/2`; `doctor` zgłasza tę samą rozbieżność jako wynik diagnostyki.

Kolumna `RST` wyświetla `-`, a nie `0`, gdy nic nie zlicza restartów dla danego wiersza.
Nadzorca prowadzi licznik restartów dla każdego procesu potomnego, a pula nie jest
procesem potomnym nadzorcy, więc w przypadku wiersza puli rzetelną odpowiedzią jest brak
śledzenia. Wartość `0` sprawiłaby, że sytuacje „nigdy nie restartowano” oraz „niezliczane”
wyglądałyby tak samo.

Kolumna `UPTIME` pokazuje czas działania procesu, którego PID widnieje w wierszu —
nie całej aplikacji. Proces potomny zrestartowany godzinę temu w aplikacji działającej
od tygodnia wskaże jedną godzinę.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Polecenie korzysta z tych samych ograniczonych kolektorów co widok **System** w Console. Wskazany węzeł jest odpytywany za pośrednictwem uwierzytelnionej sieci mesh. Wyjście JSON zawiera cel, czas zbierania danych, kompletność oraz pełną migawkę. W polu `snapshot.unanswered` można sprawdzić błędy poszczególnych kolektorów. Kod wyjścia 1 oznacza odczyt niedostępny, nieaktualny lub częściowy albo zegar hosta przesunięty zbyt daleko w przyszłość. JSON nadal zawiera każdy poprawnie zebrany pomiar.

Uruchomienie stosu również udostępnia swój wynik w formacie JSON. Wartość `outcome: "confirmed"` wymaga działającego stosu, statusu online dla każdej zgłoszonej aplikacji oraz braku brakującej infrastruktury i węzłów. Częściowa odpowiedź zawiera zasoby, których dotyczy problem, i ustawia kod wyjścia 1. Przekroczenie limitu czasu transportu pozostawia wynik niepotwierdzony. Przed ponowieniem żądania sprawdź stos oraz historię wdrożeń.

## Monitorowanie {#monitoring}

Tryb rezydentny wykorzystuje niezależne usługi właściciela oraz strażnika backendu. Informacje o przygotowaniu, odzyskiwaniu po awarii, zakresie systemowym oraz granicach awarii właściciela znajdziesz w sekcji o [zastępowaniu backendu](./backend-handoff.md#independent-os-supervision).

### `omnitron logs [app]` {#omnitron-logs-app}

Śledzi logi. Pomiń argument `[app]`, aby odczytać własny log demona.

| Opcja | Działanie |
| ------ | ------ |
| `-f, --follow` | Przesyła strumieniowo nowe wpisy |
| `-n, --lines <N>` | Pokazuje ostatnie N wpisów (domyślnie `50`) |
| `-l, --level <lvl>` | Minimalny poziom ważności dla `trace`, `debug`, `info`, `warn`, `error` lub `fatal`. Użyj `unknown` albo poziomu zdefiniowanego przez aplikację, aby uzyskać dokładne dopasowanie. |
| `-g, --grep <pattern>` | Filtruje wiadomości według wyrażenia regularnego |
| `--file` | Odczytuje z plików logów (automatyczne przełączenie awaryjne, gdy demon jest offline) |
| `--status` | Wyświetla stan lokalnego przechwytywania, trwałej kolejki i zatwierdzania w bazie danych |
| `--node <name-or-id>` | Odczytuje zreplikowane rekordy z jednego zdalnego węzła wpisanego do rejestru; nigdy nie przełącza się na pliki lokalne |

W diagnostyce produkcyjnej używaj pełnego uchwytu aplikacji:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

Flaga `--node` rozpoznaje nazwę węzła lub unikalny prefiks identyfikatora w rejestrze i korzysta
z tego samego kontraktu `OmnitronLogs.streamLogs` co Console. Opcje `--node` i `--file`
wzajemnie się wykluczają. Pomiń `--node`, aby odczytać logi z maszyny lokalnej. Wyjście JSON
zapisuje źródło i węzeł; pusty wynik nie dowodzi, że żadne żądanie nie zostało wysłane.

### `omnitron monit` {#omnitron-monit}

Interaktywny panel terminalowy prezentujący na żywo stan poszczególnych procesów, użycie CPU,
pamięć RSS oraz liczbę restartów. Naciśnij `q`, aby wyjść; odrzuca `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Złożony raport stanu demona i aplikacji na podstawie wskaźników `titan-health`.
Pomiń `[app]`, aby uzyskać pełne podsumowanie demona; obsługuje `--json` i kończy się
niezerowym kodem wyjścia, gdy ogólny stan jest zdegradowany lub nieprawidłowy.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Migawka bieżącego użycia CPU, pamięci, opóźnień, liczników RPC oraz potwierdzenia
zapisu metryk (`storage.status`). Obsługuje `--json`.

| Opcja | Działanie |
| --- | --- |
| `--local-postgres-waits` | Sprawdza zbiorcze oczekiwania, liczniki tabel, rozmiar całej bazy `databaseBytes`, rozmiary relacji (`metrics_samples`, `logs`, `sync_ingested`) oraz rozmiary i skany indeksów `metrics_samples`, używając lokalnego profilu PostgreSQL płaszczyzny sterowania |

### `omnitron telemetry reset` {#telemetry-reset}

Administratorzy mogą niezależnie resetować metryki oraz logi operacyjne w CLI lub Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administratorzy mogą wyświetlić podgląd rozmiaru wybranej historii za pomocą opcji `--dry-run` (wartość domyślna). Flaga `--scope` przyjmuje wartości `metrics`, `logs` lub `both`. Opcje `--review` oraz `--receipt` wymagają identyfikatora UUID v4 pisanego małymi literami i nie mogą być łączone ze sobą ani z `--dry-run`; zduplikowane flagi `--scope`, `--review` lub `--receipt` oraz nadmiarowe argumenty pozycyjne są odrzucane. Reset trwale usuwa tę historię dla wszystkich aplikacji w bazie danych PostgreSQL kontrolera (`public.metrics_samples` i/lub `public.logs`), wliczając zsynchronizowane kopie. Zapisy audytu, potwierdzenia synchronizacji, pliki logów, kopie zapasowe oraz zdalne bazy danych pozostają nienaruszone. Po resecie mogą pojawić się wpisy z kolejki lub nowe wpisy.

Potwierdź operację jednorazowo za pomocą `--review <uuid>` w tej samej sesji i dla tego samego zakresu w ciągu dwóch minut. Błędy walidacji przed uruchomieniem zgłaszają `outcome: "not-started"`. Jeśli odpowiedź potwierdzająca zostanie utracona, CLI kończy działanie kodem `1` i zwraca `{ scope, outcome: "unknown", receiptCommand }`; zamiast powtarzać reset, sprawdź status przez `--receipt <uuid>` z tym samym zakresem.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Sprawdza stan zgłaszany przez aplikację, zadeklarowaną gotowość oraz dostępność HTTP/TCP.
Działający proces ani odpowiedź HTTP 200 nie mogą przesłonić nieudanego sprawdzenia po stronie aplikacji.
Bez nazwy aplikacji obejmuje każdą lokalną aplikację oraz zadeklarowaną infrastrukturę stosu.

Użyj `omnitron --json health-check [app]`, aby otrzymać ten sam raport w formie ustrukturyzowanej.
Zarówno tryb tekstowy, jak i JSON kończą się kodem wyjścia 1, gdy dowolne sprawdzenie ma stan
zdegradowany lub nieprawidłowy; wyjście JSON zachowuje poszczególne sprawdzenia wraz z ich przyczynami.

### `omnitron discover` {#omnitron-discover}

Skanuje lokalne kontenery Docker oraz hosty SSH dodane do rejestru za pośrednictwem
`OmnitronDiscovery.scanAll`, aby wykryć procesy i kontenery zarządzane przez Omnitron,
które nie są jeszcze śledzone w rejestrze. Przydatne podczas przejmowania istniejącej floty.

## Skalowanie {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Zmienia rozmiar jednej zadeklarowanej puli procesów w działającej aplikacji bootstrap. Nazwa procesu
jest wymagana; w przypadku klasycznych aplikacji i procesów typu singleton nie można zmieniać ich rozmiaru.
Liczba musi być dodatnią bezpieczną liczbą całkowitą. Stała pula akceptuje wartości od 1 do
skonfigurowanego `maxInstances` (albo do zadeklarowanego rozmiaru, gdy maksimum nie zostało ustawione).
Pula automatyczna zachowuje zadeklarowany rozmiar początkowy jako minimum i korzysta ze
skonfigurowanego maksimum albo czterokrotności rozmiaru początkowego, jeśli maksimum pominięto.

Operacja zmienia skład puli w czasie działania do momentu restartu. Nie nadpisuje konfiguracji
aplikacji; restart przywraca zadeklarowany rozmiar, a skalowanie automatyczne pozostaje
aktywne. Wynik zwraca zaobserwowaną liczbę procesów w wybranej puli. Dla agentów polecenie
`omnitron --json scale <app> <count> --process <name>` zwraca żądanie,
obserwację oraz `lifetime: "until-restart"`. Jeśli wysłane żądanie przekroczy limit czasu albo
wynik nie jest znany, przed ponowieniem sprawdź stan tej puli.

Właściciel musi ogłaszać możliwość `processPoolResize@1`. Starszy właściciel odrzuca żądanie
bez wprowadzania zmian w aplikacji. Aktualizacja samego backendu nie dodaje tej
możliwości do działającego właściciela.

## Diagnostyka {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Jedno przejście po całej instalacji z raportem problemów, dowodami
pozwalającymi je zidentyfikować oraz poleceniem, które je naprawia.

Odczytuje bazę danych bezpośrednio, a nie przez demona,
ponieważ demon, którego schemat zniknął, wciąż bez problemu odpowiada
na wywołania RPC.

**Co sprawdza.** Identyfikator `id` każdego wyniku zaczyna się od obszaru,
z którego pochodzi, dlatego ta tabela odpowiada liście używanej w wyjściu:

| Obszar | Co sprawdza |
| ---- | ---------------- |
| `daemon` | Czy odpowiada, jak szybko, czy ostatnio został uruchomiony ponownie oraz czy agreguje metryki |
| `app` | Zarządzane aplikacje i ich podprocesy oraz porównanie portów, które deklarują, z portami, na których faktycznie odpowiadają |
| `disk` | Wolne miejsce w systemie plików instancji oraz stan macierzy RAID lub dysków NVMe w systemie Linux. [Sprawdź alert pamięci masowej](./diagnostics.md#host-storage-health). |
| `infra` | Kontenery infrastruktury, świeżość ich natywnych sond stanu (`infra.health-probe`), zapas pojemności pamięci masowej/MinIO i pokrycie polityk zadań (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), opublikowane porty oraz kontenery odłączone od stosu |
| `db` | Osiągalność, tabele wymagane przez demona, oczekujące migracje oraz rozmiar i rozrost tabel `public.logs` i `public.metrics_samples` (w tym wiek najstarszego wiersza i wskazówkę dotyczącą podglądu polecenia `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Pliki źródłowe nowsze niż wynik ich kompilacji, źródła nigdy nieskompilowane oraz demon starszy niż uruchomiona przez niego kompilacja |
| `webapp` | Czy konsola jest serwowana i czy jej proxy dociera do demona |
| `logs` | Pojedynczy komunikat dominujący w błędach z danego dnia; powtarzalność dominująca mimo braku jednego przeważającego komunikatu; linie zapisywane dwukrotnie; operacja ponawiana bez limitu |
| `alerts` | Włączone reguły alertów, których wyrażenie nigdy nie może się aktywować |
| `metrics` | Czy jakiekolwiek odczyty CPU lub pamięci w ogóle docierają |
| `project` | Konfiguracja wszystkich dodanych projektów, odczytywana z pliku zamiast z demona |
| `auth` | Które metody RPC odpowiadają bez poświadczeń oraz czy demon jest osiągalny spoza tego hosta |
| `doctor` | Sprawdzenie, które samo zakończyło się błędem, aby żaden brak nie pozostał niewidoczny |

| Opcja | Efekt |
| ------ | ------ |
| `--json` | Wyjście czytelne maszynowo (zob. niżej) |
| `--volumes-only` | Inspekcja zamontowanych wolumenów na żądanie (grupowanych według odcisku gniazda, urządzenia i identyfikatora systemu plików, z wykrywaniem `capacityVaries`) |
| `--compare-volumes <file>` | Porównanie bieżących obserwacji zamontowanych wolumenów z zapisaną migawką JSON z opcji `--volumes-only` |
| `--storage-job <file>` | Sprawdzenie lokalnego pliku JSON `StorageJobPolicy` (`<= 128 KiB`, należącego do wywołującego, bez dowiązań i praw zapisu dla grupy/innych; wzajemnie wykluczające się z `--compare-volumes`) względem `OmnitronInfra.observeStorage()` bez rezerwowania miejsca ani weryfikacji zapisu (`data.jobCoverage`, `writeVerified: false`, wynik `infra.storage-job` przy niepełnym pokryciu) |

Kod wyjścia wynosi `1`, gdy dowolny wynik ma poziom ważności `error`, dzięki czemu
polecenie działa jako bramka CI.

**Co oznacza komunikat „no problems found”.** Sprawdzenie, które nie mogło się wykonać,
jest raportowane oddzielnie od sprawdzenia, które się uruchomiło i niczego nie wykryło:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Nieosiągalna baza danych unieruchamia pięć sprawdzeń, a demon,
który nie odpowiada — siedem. Bez tej sekcji cicha luka
i czysty wynik wyglądałyby identycznie, choć kierują
operatora w przeciwne strony.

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

`ok` oznacza „niczego nie znaleziono”, natomiast `complete` oznacza „sprawdzono
wszystko”. Bramka sprawdzająca wyłącznie `ok` nie odróżni zdrowej
instalacji od instalacji niesprawdzonej.

Wyniki mają stabilne identyfikatory `id` — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` itd. Wpis w `skipped` podaje
identyfikator, pod którym dane sprawdzenie raportowałoby wynik, lub `prefix.*`, gdy sprawdzenie
zgłasza kilka identyfikatorów.

Warto znać `project.config-unloadable`, zanim będzie potrzebny:
demon odmawia uruchomienia z konfiguracją, której nie potrafi wczytać,
zamiast startować bez żadnych aplikacji, dlatego ten wynik mówi to samo,
co nieudane uruchomienie `omnitron up` w katalogu tego projektu.
Sprawdzenie odczytuje pliki zamiast pytać demona, ponieważ demon
trzymający konfigurację wczytaną kilka godzin wcześniej nie powie,
że plik został od tamtej pory zmieniony.

### `omnitron storage roots` {#omnitron-storage-roots}

Podgląd lub zapis lokalnych dla instancji tożsamości systemów plików (`device` + `inode`)
na potrzeby opcjonalnych wsadowych rezerwacji pamięci masowej kontrolera (można je wstępnie ustawić przez
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` oraz
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Dodaj `--native`, aby skierować polecenie bezpośrednio na natywnego hosta lokalnego.
Na zarządzanym głównym demonie ze skonfigurowanymi wirtualnymi katalogami głównymi aktywują one również
[ochronę rezerwy metryk kontrolera](./observability.md#virtual-host-reserve-protection).
Zobacz [Katalogi główne pamięci masowej i rezerwacje wsadowe](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Głęboka diagnostyka aplikacji — udostępniane usługi, szczegółowy podział
zużycia pamięci oraz oczekujące żądania.

| Opcja | Efekt |
| ------ | ------ |
| `--graph` | Wyrenderuj działający graf zależności DI zamiast danych o pamięci i usługach |
| `--format <mermaid|dot|json>` | Format grafu (domyślnie `mermaid`) |
| `--focus <token>` | Ogranicz graf do jednego tokenu i jego domknięcia |
| `--direction <ancestors|descendants|both>` | Kierunek domknięcia (domyślnie `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Wywołaj metodę RPC na zarządzanej aplikacji:

```bash
omnitron exec api users findById u_42
```

Argumenty są parsowane jako JSON, jeśli przypominają JSON; w przeciwnym razie
jako ciągi znaków.

### `omnitron env <app>` {#omnitron-env-app}

Wyświetl wyliczone zmienne środowiskowe aplikacji (po scaleniu nadpisań
projektu, stosu i pojedynczej aplikacji) z domyślnie zamaskowanymi wartościami sekretów.
Obsługuje `--json`.

| Opcja | Efekt |
| --- | --- |
| `--reveal` | Wyświetl wartości sekretów jawnym tekstem (tylko `admin`; wywołuje `OmnitronDaemon.revealEnv` i zapisuje wpis w dzienniku audytu) |

## Zdalne demony {#remote-daemons}

Stosuj te same [sprawdzenia ról i procesów](#check-a-running-node) dla węzłów lokalnych i zdalnych.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Zarejestruj zdalnego demona (domyślny port `9700`) |
| `omnitron remote remove <alias>` | Usuń z rejestru |
| `omnitron remote list` | Wyświetl listę zarejestrowanych demonów zdalnych |
| `omnitron remote status <alias\|uuid> [--health]` | Sprawdź działające role, obserwacje właściciela i procesy aplikacji według aliasu lub dokładnego UUID węzła ujętego w rejestrze (przekaż `--health`, aby dołączyć bieżący stan zdrowia demona i aplikacji z ograniczonymi kodami błędów) |

## Operacje na flocie {#fleet-operations}

Agregacja danych ze wszystkich demonów zdalnych (oraz demona lokalnego).

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron fleet status` | Status w całej flocie |
| `omnitron fleet health` | Stan zdrowia w całej flocie |
| `omnitron fleet metrics` | Zagregowane metryki z całej floty |
| `omnitron fleet list` | Lista członków floty wraz ze świeżością sygnału żywotności i aktywnymi wersjami blokad przydziału |
| `omnitron fleet drain <member-id> [--apply]` | Podgląd (domyślnie) lub nałożenie blokady przydziału na dokładny punkt końcowy; działające procesy pozostają uruchomione |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Podgląd lub zdjęcie blokady przydziału, gdy członek ma świeży sygnał żywotności (`<= 30s`) i pasującą wersję (`revision`) |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Podgląd lub zdjęcie blokady przydziału z członka w trybie offline oraz oznaczenie go jako offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Zweryfikuj wcześniej opublikowaną lokalną pulę zasobów statycznych względem przypiętych bajtów żądania i potwierdzenia |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Obserwuj bezpośrednie przejście systemu Linux oraz zapisany podgląd rozruchu przy wycofaniu bez zatrzymywania obciążeń |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Wykonuj lub sprawdzaj przejście systemu Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` wymaga `--review <sha256>` ze skrótu zaakceptowanego na hoście potwierdzenia `runtime update status --journal`, aby uzgodnić niezależnie zakończoną bezpośrednią instalację na niepodjętym jeszcze planie schematu 5 |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Opieczętuj niepotwierdzone bezpośrednie przygotowanie systemu Linux za pośrednictwem niezależnego zweryfikowanego operatora bez uruchamiania instancji zastępczej |
| `omnitron fleet rollout system-revalidate <review\|apply\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> --seal-review <sha256> --renewal-inbox <uuid> --renewal-manifest <sha256> --renewal-recipient <sha256> [--revalidation-review <sha256>]` | Przejrzyj, zastosuj jednorazowo lub obserwuj jednorazowe odnowienie opieczętowanego wyboru uruchomienia zachowanego stosu za pośrednictwem niezależnego operatora odnowienia |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Dokończ lub sprawdź nierozstrzygniętą instalację pasywnego odbiornika przy użyciu niezależnego zainstalowanego inspektora |
| `omnitron fleet rollout user-enrollment <file>` | Przejrzyj w trybie tylko do odczytu zarejestrowanego menedżera użytkownika Linux przed utworzeniem polityki `userDeploymentPolicy` |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Umieść lub sprawdź przejrzane archiwum operatora menedżera użytkownika Linux bez aktywacji |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Obserwuj menedżera użytkownika Linux ujętego w rejestrze i zwróć plan do oddzielnego zatwierdzenia |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Dostarcz przejrzany plan menedżera użytkownika do przypisanego w rejestrze odbiorcy bez jego stosowania |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Wykonaj jednorazowo (`execute`) lub obserwuj (`observe`) dokładnie to zatwierdzone polecenie menedżera użytkownika |

W przypadku systemu Linux ujętego w rejestrze postępuj zgodnie z opisem [dostarczania i przejścia](./cluster.md#linux-system-delivery).
W przypadku zasobów aplikacji zobacz [przygotowanie i publikację bramy](./releases.md#prepare-gateway).

## Klaster (wybór lidera) {#cluster-leader-election}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron cluster status` | Potwierdzony autorytet, przyczyna, świeżość dzierżawy, epoka oraz operacje izolowane po stronie odbiorcy. Obsługuje `--json` |
| `omnitron cluster step-down` | Zwolnij bieżącą dzierżawę jako administrator |

Operacje klastrowe wymagają ustawienia `cluster.enabled: true` w konfiguracji
demona.

## Sekrety (szyfrowane w spoczynku) {#secrets-encrypted-at-rest}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron secret set <key>` | Zapisuje sekret za pomocą ukrytego wprowadzania w terminalu lub ze stdin |
| `omnitron secret set <key> --stdin` | Jawne wprowadzanie ze stdin na potrzeby automatyzacji |
| `omnitron secret get <key>` | Odczytuje odszyfrowany sekret |
| `omnitron secret list` | Wyświetla listę wszystkich kluczy (wartości są ukryte) |
| `omnitron secret delete <key>` | Usuwa sekret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Atomowo materializuje lub rotuje plik `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` w katalogu `0700`) na podstawie pojedynczego sekretu JSON ze skarbca `{ "user", "password" }` na potrzeby [ograniczonych kontroli kondycji JSON-RPC](./infrastructure.md#bounded-jsonrpc-probes) |

Polecenie `secret sync-probe-netrc` łączy się z wybranym aktywnym kontrolerem lokalnym,
wykonuje pojedynczy odczyt ze skarbca, waliduje parametr `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) oraz
drukowalne tokeny poświadczeń ASCII (odrzucając znaki `"`, `#`, `\` oraz `:` w polu `user`),
serializuje równoległe operacje zapisu przez katalog przejściowy `.{name}.pending` o uprawnieniach `0700`,
wywołuje `fsync` na pliku i katalogu nadrzędnym, a następnie atomowo zmienia nazwę na `health.netrc`,
umieszczając plik we właściwym miejscu. Polecenie odrzuca dowiązania symboliczne, dowiązania twarde, pliki niezarządzane, nieprawidłowe uprawnienia/UID oraz
rozmiar > 4096 bajtów; przerwany zapis pozostawia katalog `.{name}.pending`, blokując kolejne
synchronizacje do czasu, aż operator potwierdzi zakończenie procesu i wyczyści katalog przejściowy. Zamontuj katalog
nadrzędny w kontenerze w trybie tylko do odczytu zamiast montować bezpośrednio sam plik.

Demon przechowuje zaszyfrowaną kopertę w swoim magazynie stanu SQLite; dawny plik
`~/.omnitron/secrets.enc` stanowi starsze źródło migracji. Działający demon odpowiada za
zapisy do skarbca. Odrzucony zapis RPC nigdy nie przechodzi awaryjnie do modyfikacji plików demona.

Pomiń wartość, aby wprowadzić ją w terminalu bez echa, lub przekaż ją z bezpiecznego
źródła na stdin. Rozmiar danych wejściowych jest ograniczony do 64 KiB; pojedynczy końcowy znak LF lub CRLF jest usuwany.
Puste dane wejściowe oraz sprzeczne źródła (argument pozycyjny i `--stdin`) są odrzucane. Wartości
pozycyjne pozostają obsługiwane dla zachowania zgodności, ale generują ostrzeżenie, ponieważ historia powłoki i argumenty
procesu mogą je ujawnić. Polecenie `secret get` celowo wypisuje wartość; używaj go
wyłącznie wtedy, gdy takie wyjście jest zamierzone.

Przechowuj odwołania w konfiguracji projektu, na przykład
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Odwołania ograniczają
to, która aplikacja otrzymuje daną wartość. Nie umieszczaj poświadczeń w plikach źródłowych,
pakietach frontendowych ani argumentach poleceń. Szyfrowanie w spoczynku nie eliminuje
potrzeby ochrony hasła skarbca, kopii zapasowych stanu i konta na hoście.

Zdalne wdrażanie przesyła rozwiązaną konfigurację i środowisko migracji przez
kanał SSH stdin w Xec, zamiast osadzać poświadczenia w argumentach poleceń.
Istniejąca dzierżawa wdrożeniowa nadal izoluje te operacje. Konfiguracja węzła
jest materializowana w prywatnych plikach (0600), aby aplikacje mogły uruchamiać się ponownie niezależnie
od kontrolera; administrator danego hosta może ją odczytać. Wyjście migracji
korzysta ze wspólnego mechanizmu maskowania danych diagnostycznych, ale aplikacje nadal muszą samodzielnie unikać wypisywania
wartości sekretów. Nieudane lub przerwane migracje nie są automatycznie
ponawiane: sprawdź ich rejestr przed podjęciem decyzji o ponownym uruchomieniu.

## Wdrażanie {#deployment}

### Wdrażanie projektu — `omnitron deploy [project]` {#stack-deployment-and-rollback}

Polecenie `omnitron deploy [project]` uruchamia dodany wcześniej jednoetapowy potok
wdrożeniowy (weryfikowany względem `OMNITRON_DEPLOYMENT_TARGET` — zob.
[Zweryfikuj potwierdzenie wdrożenia](./releases.md#deployment-target)) lub natywną,
objętą przeglądem podmianę niezmiennego wydania:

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

Możesz również wdrożyć lub wycofać zbudowane wydanie bezpośrednio za pomocą
`omnitron stack start <project> <stack> --release <id>`. Powrót do poprzedniego
wydania korzysta z tego samego objętego przeglądem przepływu pracy z poprzednim identyfikatorem. W przypadku lokalnego stosu
zob. [Przypnij lokalny stos](./releases.md#pin-a-local-stack).

Polecenia `omnitron deploy app` i `omnitron rollback` są zachowanymi odmowami: kończą działanie
kodem niezerowym bez modyfikowania aplikacji, ponieważ ich dawna ścieżka dla pojedynczej aplikacji nie potrafiła
ani zainstalować żądanej wersji, ani przywrócić wcześniejszego artefaktu.
Odpowiadające im mutacje RPC również odrzucają żądanie przed wprowadzeniem zmian w bazie danych lub procesach.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Buduje artefakt aplikacji bez jego wysyłania ani uruchamiania. Aby zbudować wydanie
wraz z commitami źródłowymi, manifestami i bramkami, użyj `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Wyświetla adresy onion ukrytych usług Tor dla każdego kontenera Tor na tej maszynie
lub zawęża wynik do pojedynczego `[project]` i `[stack]`. Obsługuje globalną flagę `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktura {#infrastructure}

Zarządza kontenerami infrastruktury (Postgres / Redis / MinIO /
niestandardowe) udostępnianymi zgodnie z konfiguracją `omnitronConfig.infrastructure` danej aplikacji.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron infra up` | Udostępnia i uruchamia wszystkie usługi infrastrukturalne |
| `omnitron infra down` | Usuwa kontenery należące do bieżącej konfiguracji autonomicznej (standalone) i zachowuje ich wolumeny. Starsza opcja `--volumes` jest odrzucana. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Sprawdza ten host albo rozpoznaje zarejestrowany stos i wyświetla lokalne kontenery tego stosu lub zdalne obserwacje dla poszczególnych węzłów. [Odczytywanie inwentarza](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Wyświetla logi jednej lub wszystkich usług infrastrukturalnych |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwiera powłokę PostgreSQL lokalnego stosu lub jednokrotnie wykonuje zapytanie SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwiera powłokę Redis lokalnego stosu lub wykonuje polecenie Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Z opcją `--stack` pozwala przejrzeć (`--dry-run`), wykonać (`--review` + `--request-id` po zatrzymaniu aplikacji z flagą `--keep-infrastructure`) lub sprawdzić (`--status`) migracje za pośrednictwem właściciela zarejestrowanego stosu (`OmnitronProject`); dodaj `--release <id> --ledger <file>`, aby uruchomić przygotowane migracje lokalnego wydania z rejestrami dla poszczególnych programów. Bez `--stack` w ekosystemie autonomicznym uruchamia skrypty `pnpm run migrate` przestrzeni roboczej w kolejności zależności. Zob. [Migracje baz danych](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Odtwarza własne kontenery przy użyciu ich istniejących wolumenów. |

Bezpośrednie mutacje infrastruktury wymagają instalacji autonomicznej (standalone). W przypadku projektów deklarujących nazwane stosy używaj cyklu życia projektu i stosu do udostępniania lub usuwania kontenerów. Przyłączony węzeł wymaga dopuszczenia w ramach protokołu cyklu życia klastra. Bezpośrednie operacje na kontenerach weryfikują własność i przed usunięciem korzystają z zaobserwowanego identyfikatora Docker.

## Potoki (automatyzacja Xec) {#pipelines-xec-automation}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron pipeline check <file>` | Waliduje definicję JSON i jej graf zależności w trybie offline |
| `omnitron pipeline list` | Wyświetla listę wszystkich potoków |
| `omnitron pipeline show <id>` | Wyświetla jedną definicję i jej bieżącą rewizję |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Tworzy definicję JSON lub zastępuje jej objętą przeglądem rewizję bez nadpisywania równoległych zmian |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Utrwala stabilne, objęte przeglądem żądanie, nie wykonując go |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Przejmuje i jednokrotnie uruchamia przygotowane żądanie |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Wznawia wykonanie od objętego przeglądem punktu kontrolnego bez ponawiania ukończonej pracy |
| `omnitron pipeline reconcile <runId>` | Sprawdza potwierdzenia zdalnego uruchomienia bez wysyłania nowej pracy |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Odczytuje bieżącą rewizję i przekazuje ją do wykonania |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Wyświetla kroki, próby, status, wynik każdego kroku `· remote command <unconfirmed\|completed>`, ostrzeżenia dotyczące zdalnej pracy dla uruchomień w stanie `cancelling`/`cancelled`/`interrupted`, zachowane wyjście oraz opcjonalną weryfikację potwierdzenia powłoki |
| `omnitron pipeline cancel <runId>` | Żąda anulowania i czeka na przypisane wykonanie (ostrzega o konieczności sprawdzenia zdalnej pracy przed ponowieniem; wypisuje `status` i ostrzega o krokach `unconfirmed`; w przypadku utraconej lub nieudanej odpowiedzi RPC odczytuje `getRunStatus` i emituje `{ runId, outcome: 'unconfirmed', observedStatus }` z kodem wyjścia `1`) |

Wszystkie metody RPC dla potoków wymagają uprawnień `admin`. Parametry są danymi, a nie podstawieniami w kodzie źródłowym. Nieudane, anulowane i przerwane uruchomienia powodują niezerowy kod wyjścia polecenia statusu. Zob. [Automatyzacja Xec](./automation.md), aby poznać definicje, limity i sposób odzyskiwania.

## Kopie zapasowe {#backups}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron backup create [database]` | Utwórz kopię zapasową jednej bazy danych albo, bez argumentu, wszystkich lokalnie utworzonych baz danych stosu |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Zapisz bieżącą zawartość obiektów jednego bucketu |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Zapisz tożsamość onion jednego stosu |
| `omnitron backup full` | Obejmij bazy danych stosu, zadeklarowane buckety MinIO, klucze Tor i stan demona na tym hoście |
| `omnitron backup list` | Wyświetl kopie zapasowe wraz z ich identyfikatorem, stosem, celem i bucketem |
| `omnitron backup restore <id>` | Przywróć do zapisanego miejsca pochodzenia |
| `omnitron backup schedule <target> <cron>` | Zaplanuj jedną bazę danych, wszystkie bazy danych (`all`) albo przebieg `full` |
| `omnitron backup schedules` | Pokaż skonfigurowane harmonogramy, ich ostatni wynik i następne uruchomienie |
| `omnitron backup unschedule <target>` | Usuń harmonogram |

Aby pominąć jedną lokalną bazę danych w cyklicznym przebiegu `all` lub `full`,
skonfiguruj
[wykluczenie zaplanowanej bazy danych](./configuration.md#scheduled-database-exclusions)
na demonie zarządzającym tym harmonogramem. `omnitron backup schedules` wskazuje
bazy danych dostępne wyłącznie do ręcznego tworzenia kopii zapasowych. Wyjście JSON
tego polecenia zawiera załadowaną listę `scheduledDatabaseExclusions` oraz pole
`excludedDatabases` dla każdego przebiegu. Ręczne wywołanie
`omnitron backup create catalog/dev/cache` nadal tworzy kopię wybranej bazy danych.

W przypadku kopii zapasowych zasobów podawaj jawnie projekt i stos. Infrastruktura
zachowana podczas zatrzymania procesów zapisujących aplikacji pozostaje
adresowalna. Demon weryfikuje właściciela kontenera i korzysta z niezmiennego
identyfikatora kontenera. Indeks archiwów zapisuje projekt, stos i bucket;
przywracanie odrzuca niedostępne miejsce pochodzenia zamiast wybierać inny stos.
Starsze archiwa bez metadanych pochodzenia wymagają dokładnie jednego
kwalifikującego się lokalnego celu. Starsze archiwa obiektów odnoszą się do
bucketu `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Tworzenie i przywracanie kopii wymaga uprawnień administratora. Klienci CLI i
Console współdzielą kontrakt Netron `OmnitronBackups`; `createArtifactBackup`
przyjmuje `{ project, stack, kind: 'storage-objects', bucket }` lub
`{ project, stack, kind: 'tor-keys' }`.

Przebieg `full` raportuje każdy cel niezależnie, w tym inwentarze
niezadeklarowanych bucketów oraz błędy. Obejmuje utworzone zasoby na demonie
odbierającym żądanie; nie łączy się automatycznie ze zdalnymi demonami. Inwentarz
bucketów MinIO pochodzi z zadeklarowanej listy `buckets` w stosie. Jawne tworzenie
kopii artefaktu może wskazać inny bucket w tej samej utworzonej usłudze.

Zawartość obiektów jest przesyłana strumieniowo przez współdzielony potok kopii
zapasowych z ograniczoną współbieżnością. Każda operacja ma własny prywatny katalog
poświadczeń; poświadczenia nie pojawiają się w argumentach poleceń na hoście.
Migawka jest publikowana dopiero po zakończeniu transferu i walidacji archiwum.
Zmiany w inwentarzu podczas kopiowania, nieobsługiwane nazwy obiektów oraz nazwy
kolidujące w przenośnym systemie plików powodują jawny błąd.

Takie archiwa obiektów zachowują bieżące bajty, bez historii wersji S3, polityk,
metadanych obiektów ani tagów. Pełny przebieg nie jest atomową migawką obejmującą
wiele usług. Gdy wymagana jest spójność aplikacji, wycisz procesy zapisujące przed
wykonaniem kopii. Przywracanie nadpisuje klucze obecne w archiwum, pozostawia
pozostałe klucze nienaruszone i wymaga istniejącego bucketu. Jeśli przywracanie
zostanie przerwane, uzgodnij stan docelowy przed wznowieniem procesów zapisujących.

Zrzuty baz danych korzystają z prywatnego pliku przejściowego (staging) i jednego
terminu końcowego obejmującego lokalny proces, kompresję, zapisy do plików oraz
publikację. Domyślny budżet transferu bazy danych wynosi 30 minut na zrzut lub
przywracanie. Konfiguruje się go na każdym demonie zgodnie z opisem w
[polityce kopii zapasowych baz danych](./configuration.md#database-backup-policy).
Plik docelowy jest tworzony na wyłączność; istniejący plik nigdy nie jest
nadpisywany. Zawartość pliku i katalog nadrzędny są synchronizowane przed
potwierdzeniem udanej publikacji. Jeśli nie można potwierdzić publikacji ani
indeksowania, ukończony plik docelowy zostaje zachowany, a błąd wskazuje ten plik
i niepewność stanu. Przed powtórzeniem operacji sprawdź tę ścieżkę oraz indeks
kopii zapasowych.

Historyczne wpisy `.meta.json` są usuwane dopiero wtedy, gdy indeks SQLite trwale
potwierdzi tę samą tożsamość i metadane. Błąd bazy danych, sprzeczny wpis lub
nieudane usunięcie pliku zachowują plik oryginalny do późniejszego ponowienia.
Chroni to indeks; nie weryfikuje jednak, czy archiwum pozwala przywrócić dane
swojej aplikacji.

Nieudane żądania, częściowe utworzenie kopii oraz pusty przebieg zwracają
niezerowy kod wyjścia CLI. Operacje przywracania i modyfikacji harmonogramów
wymagają pozytywnego potwierdzenia. Polecenia odczytu odróżniają brak danych
diagnostycznych od pustego indeksu i nadal pokazują nieobjęte stosy, gdy nie ma
żadnych kopii zapasowych ani harmonogramów. Wcześniejszy nieudany zaplanowany
przebieg pozostaje ostrzeżeniem w skądinąd udanym zapytaniu o status.

`omnitron backup schedules` raportuje efektywny budżet transferu baz danych oraz
`databaseFreshness` (`source: 'postgres-index'`, dzieląc zinwentaryzowane lokalne
bazy danych PostgreSQL na `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, a także `unreachableStacks` i `inventoryIncomplete`,
uwzględniane również w `omnitron backup list`) obok harmonogramów i ich ostatnich
wyników; `--json` zwraca te same dane diagnostyczne. Przekroczenie budżetu oznacza
nieudaną operację, nigdy udaną częściową kopię zapasową. Przywracanie baz
PostgreSQL ignoruje osobiste pliki startowe `psql` i zatrzymuje się na pierwszym
błędzie SQL. Ani błąd SQL, ani przekroczenie limitu czasu nie wycofuje instrukcji
już zastosowanych na celu: przywracanie nie jest jedną transakcją. Pozostaw
procesy zapisujące zatrzymane i sprawdź cel przed podjęciem decyzji o ponownym
przywróceniu albo innym sposobie odzyskiwania.

Zakończenie działania lokalnego klienta Docker nie dowodzi, że polecenie
uruchomione w kontenerze zostało zatrzymane. Potok zgłasza nierozwiązane
czyszczenie zamiast twierdzić, że proces został zakończony. Budżet bazy danych
dotyczy każdego zrzutu i przywracania PostgreSQL na tym demonie; transfery S3 i
archiwa Tor mają osobne limity. Nadpisania dla pojedynczych baz danych oraz
weryfikowane kończenie poleceń exec w kontenerze nie są zaimplementowane.

### Inspekcja i uzgadnianie pojedynczej operacji {#backup-operation-recovery}

**Dostępne od Omnitron 0.4.13.** Te polecenia udostępniają istniejący kontrakt
operacji `OmnitronBackups`. Korzystają z tych samych potwierdzeń (receipts) co
kontroler; nie istnieje osobny rejestr zadań CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` wyświetla nieukończone próby tworzenia i przywracania
kopii zapasowych. Z pełnym identyfikatorem UUID odczytuje daną próbę wraz z jej
historią końcową. Inspekcja działa wyłącznie w trybie do odczytu. Anulowanie i
uzgodnienie wymagają uprawnień administratora oraz podania dokładnej rewizji, która
została sprawdzona. Nieaktualna rewizja kończy się błędem bez pobierania nowszej
i powtarzania akcji.

`reconcile` obserwuje to samo wykonanie; nigdy nie powtarza zrzutu ani
przywracania. `cancel` prosi właściciela o zatrzymanie danej próby i czeka na
ograniczone czasowo potwierdzenie. Udane uzgodnienie może zwrócić **nieudaną**
kopię zapasową: oznacza to potwierdzenie zatrzymania wykonania, a nie utworzenie
archiwum. Nieukończony lub nieznany wynik zwraca niezerowy kod wyjścia oraz
`BACKUP_OUTCOME_UNCONFIRMED` z pełnym potwierdzeniem w błędzie JSON. Nieprzejrzana
próba zachowuje zajęcie zasobu. Żadne z tych poleceń nie promuje niekompletnego
archiwum ani nie wymyśla identyfikatora kontenera, gdy utworzenie kontenera nie
zostało potwierdzone.

W backendzie zbudowanym z rewizji `982499fb` wygasły transfer bazy danych zwraca
kod `BACKUP_DEADLINE_EXCEEDED`. Przed podjęciem działania odczytaj pole `state`.
Potwierdzenie ze stanem `failed` oznacza, że wykonanie się zakończyło.
Potwierdzenie ze stanem `unknown` oznacza, że termin upłynął i wykonanie nadal
wymaga uzgodnienia. Identyfikator UUID operacji wiąże potwierdzenie z
diagnostyką demona zawierającą fazę transferu oraz rozmiar archiwum w bajtach. We
wcześniejszych kompilacjach sprawdź pasujący zaplanowany przebieg albo błąd
demona, gdy potwierdzenie zgłasza jedynie `BACKUP_FAILED`.

### Przegląd nieznanej kopii zapasowej {#backup-unknown-review}

**Dostępne od Omnitron 0.4.13.** Gdy uzgodnienie przez wykonawcę nie może ustalić
wyniku kopii zapasowej bazy danych, administrator może użyć
`omnitron backup acknowledge`, aby zezwolić na nową kopię bez twierdzenia, że
stara się powiodła, nie powiodła albo została zatrzymana:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Polecenie zapisuje uwierzytelnionego aktora, powód, znacznik czasu oraz
przejrzaną rewizję w oryginalnym potwierdzeniu. Stan operacji pozostaje `unknown`;
nie ma dowodu ukończenia ani certyfikowanego archiwum. Istniejące archiwa i
nierozwiązane pliki przejściowe pozostają nienaruszone. Stary identyfikator
operacji nie może zostać uruchomiony ponownie. **Nowy** identyfikator kopii może
zająć bazę danych, podczas gdy przywracanie i inne operacje oddziałujące na ten
zasób pozostają zablokowane, dopóki natywne uzgodnienie nie potwierdzi, że stare
wykonanie zostało zatrzymane lub nie istnieje. Kontroler odmawia przeglądu, gdy
nadal posiada daną próbę albo przygotowuje przekazanie środowiska uruchomieniowego.
`backup operations` nadal wyświetla przejrzane próby o stanie nieznanym.

Zerowy kod wyjścia potwierdza wyłącznie, że przegląd został zatwierdzony. Po
przerwanej odpowiedzi sprawdź oryginalne potwierdzenie zamiast powtarzać decyzję
z nowszą rewizją. Anulowanie i uzgodnienie zachowują własne mechanizmy sprawdzania
wyniku.

W przypadku kontrolera starszego niż to RPC flaga `--offline` korzysta z tego
samego dziennika operacji. Wymaga zatrzymania wszystkich zarządzanych usług w
ramach zwykłego cyklu życia, czystego zamknięcia zapisanego właściciela i
natywnych dowodów dotyczących procesu oraz wybranego środowiska uruchomieniowego
obsługującego przegląd kopii zapasowych. Polecenie **nie** zatrzymuje usług
samodzielnie. Przed użyciem tej ścieżki przygotuj okno serwisowe i plan wycofania;
zwykłe polecenie online nie wymaga zatrzymywania usług na obsługującym je
kontrolerze.

Po zapisaniu przeglądu wybór środowiska uruchomieniowego, wymiana backendu i
odzyskiwanie odrzucają kontroler, który nie potrafi zachować tej historii oraz
ograniczenia przywracania. Wycofanie musi zachować zgodny backend, nawet jeśli
wydania aplikacji albo właściciel wykonania powrócą do poprzednich wersji. Jest to
decyzja o dopuszczeniu (admission decision), a nie naprawa brakującego
potwierdzenia wykonania.

Harmonogramy są trwałe między restartami demona; nie uruchamiają się, gdy demon
nie działa. Aktywne tworzenie kopii, przywracanie oraz zaplanowana retencja
blokują przekazanie backendu. Faza przygotowania wstrzymuje przyjmowanie
harmonogramów, a przerwane przekazanie ponownie uzbraja utrwalone harmonogramy.

Omnitron 0.4.9 odgradza (fencing) również jawne operacje
`OmnitronBackups.deleteBackup`. Usuwanie archiwum jest asynchroniczne, więc
kasowanie dużych plików nie zatrzymuje wywołań RPC ani sygnałów heartbeat.
Przywracanie i usuwanie jednego archiwum są serializowane; niezależne archiwa
pozostają niezależne. Usunięcie jest potwierdzane dopiero po usunięciu plików i
wpisu w indeksie. W razie błędu sprawdź zgłoszony identyfikator przed ponowieniem:
pliki mogą już nie istnieć, podczas gdy indeks zachowuje nieukończone czyszczenie.
Wyświetlanie listy nigdy nie kończy takiego usuwania niejawnie.

## Kubernetes {#kubernetes}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Wyświetl pody Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Przeskaluj wdrożenie (deployment) |

## Węzły (maszyny infrastruktury) {#nodes-infrastructure-machines}

Rejestruj maszyny fizyczne i wirtualne na potrzeby operacji na flocie oraz
zdalnych wdrożeń. W odróżnieniu od `remote daemons` węzły są hostami docelowymi
SSH, na których demon może, ale nie musi działać.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Węzły wpisane do rejestru i ostatnio zaobserwowany stan łączności. Flaga `--json` zwraca pełne identyfikatory w polu `data.nodes`. |
| `omnitron node add ...` | Rejestracja węzła (zobacz flagi poniżej) |
| `omnitron node update <id> ...` | Aktualizacja węzła |
| `omnitron node remove <id>` (alias `rm`) | Usunięcie węzła |
| `omnitron node check [id]` | Sprawdzenie łączności (dla wszystkich węzłów, jeśli nie podano identyfikatora) |
| `omnitron node ssh-keys` | Lista dostępnych kluczy SSH z katalogu `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspekcja historycznych niezweryfikowanych metryk; tylko dla administratora |
| `omnitron node alert-drill <node> [--reconnect]` | Kolejkowanie i weryfikacja [oznaczonego incydentu testowego](./observability.md#alert-drill) z jednego dołączonego workera. Wymaga uprawnień administratora. |

Do automatyzacji operacji na flocie używaj polecenia `omnitron --json node list`. Każdy wpis węzła zawiera pełny identyfikator, punkty końcowe, środowisko uruchomieniowe, tagi oraz najnowszy status. Status o wartości null oznacza, że kontroler nie odnotował jeszcze żadnej obserwacji. To samo polecenie działa również ze starszymi kontrolerami.

Narzędzia przeglądarkowe i CLI interpretujące surowe wyniki sprawdzania węzłów
mogą importować `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` oraz typy
`OmnitronCheck` / `OmnitronFinding` z pakietu `@omnitron-dev/omnitron/node-check`.
Moduł ten klasyfikuje każdą obserwację jako `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
dzięki czemu przekroczenia limitu czasu SSH lub zniekształcone wyjście nigdy nie
są błędnie interpretowane jako `not-installed` ani `not-running`.

W przypadku uwierzytelniania kluczem SSH rejestr węzłów przechowuje odwołanie do pliku albo zaszyfrowany klucz prywatny. Podczas odczytu lub edycji węzła z kluczem osadzonym wyświetlana jest opcja **Keep stored key** (zachowaj zapisany klucz). Zmiana hosta, portu lub konta SSH węzła wymaga jawnego wskazania poświadczeń. Istniejące klucze osadzone są przenoszone do sejfu podczas uruchamiania. Jeśli sejf jest niedostępny, pierwotne poświadczenie jest zachowywane na potrzeby odzyskiwania, a kontroler zgłasza oczekującą migrację.

Polecenie `node reconcile` działa w trybie tylko do odczytu, chyba że zostanie
podana flaga `--restore`. Porównuje zachowane próbki źródłowe z rekordami w bazie
PostgreSQL na podstawie oryginalnego znacznika czasu, wartości i znormalizowanych
etykiet. Pasujące próbki są wykorzystywane ponownie, a brakujące odtwarzane w
ramach trwałej transakcji zapisu Titan. Strona źródłowa akceptuje potwierdzenie
dopiero po zatwierdzeniu tej transakcji.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

Flaga `--pages` przyjmuje domyślnie wartość `1` i obsługuje zakres `1..2000`;
jedna strona zawiera maksymalnie 256 wpisów i 2 MiB danych. Wyjście JSON zawiera
liczniki, nierozwiązane wiersze źródłowe oraz obiekt `continuation`. Wznawiaj
przetwarzanie za pomocą pól `after`, `through` i `epoch`, przekazując je przez
flagi `--after`, `--through` i `--epoch`. Po nieudanym potwierdzeniu ponów
operację dla tego samego kursora. Powtórzenie zakończonej naprawy nie tworzy
nowych próbek.

Węzeł źródłowy musi obsługiwać protokół uzgadniania. Starszy węzeł bez
niezweryfikowanych wpisów zwraca pustą operację (no-op). Dla starszego węzła z
lukami przygotuj zgodną aktualizację albo zweryfikowanego workera serwisowego;
polecenie nie wykonuje po cichu kodu przez SSH. Zobacz sekcję
[uzgadnianie danych historycznych](./cluster.md#reconcile-historical-metric-receipts).

### Flagi polecenia `omnitron node add` {#omnitron-node-add-flags}

| Flaga | Wymagana | Domyślnie |
| ---- | -------- | ------- |
| `--name <name>` | tak | — |
| `--host <host>` | tak | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (lub `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Ukryty monit w terminalu albo odczyt z potoku |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Z flagą `--ssh-secret-stdin` interaktywny terminal wyświetla zamaskowany monit:
**Enter** zatwierdza hasło lub hasło zabezpieczające klucz, a **Ctrl+C** anuluje
operację bez modyfikacji węzła. Potok jest odczytywany aż do znaku EOF;
pojedynczy końcowy znak LF/CRLF zostaje usunięty, natomiast spacje są zachowywane.
Limit wejścia wynosi 64 KiB. Sekrety nigdy nie są przekazywane jako argumenty
wiersza poleceń.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

W przypadku polecenia `node update` sekret dotyczy metody uwierzytelniania
zapisanej w rejestrze dla danego węzła, chyba że flaga `--ssh-auth` jawnie ją
zmienia. Dzięki temu węzeł korzystający z uwierzytelniania kluczem otrzymuje
hasło do klucza bez konieczności powtarzania `--ssh-auth key`.

## Aplikacja webowa (interfejs konsoli) {#webapp-console-ui}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron webapp build` | Zbudowanie paczki React + Vite |
| `omnitron webapp start [-f]` | Uruchomienie Console i włączenie autostartu; flaga `-f, --force` jawnie zastępuje kontener należący do tej instancji |
| `omnitron webapp stop` | Zatrzymanie Console tej instancji i wyłączenie autostartu |
| `omnitron webapp status` | Odczyt stanu kontenera i opublikowanego adresu |
| `omnitron webapp open` | Otwarcie Console, w razie potrzeby z tymczasowym uruchomieniem bez zmiany autostartu |

Omnitron 0.4.13 udostępnia jeden wspólny cykl życia Console dla CLI i demona.
Polecenie start korzysta z lokalnego gniazda administratora działającego demona
oraz skonfigurowanych portów i polityki publikacji. Polecenia status i stop
sprawdzają Docker niezależnie, więc awaria backendu nie uniemożliwia zatrzymania
powiązanej instancji Console. Aktywna, zweryfikowana aktualizacja środowiska
uruchomieniowego rezerwuje możliwość zmian w Console do czasu, aż potwierdzenie
aktualizacji osiągnie stan końcowy. Te lokalne operacje cyklu życia
wykorzystują natywne blokady systemów macOS/Linux.

Wszystkie pięć poleceń obsługuje globalną flagę `--json`. Wyjście polecenia
build zawiera pola `distPath` i `durationMs`, a strumień wyjściowy podprocesu
budowania jest przechwytywany. Polecenie start zwraca zaobserwowane wartości
`running`, `healthy`, `port`, `url` i `autoStart`, natomiast stop raportuje
`stopped` i `autoStart`. Wartość null w polu `autoStart` oznacza, że nie
istniała zapisana konfiguracja demona do zaktualizowania. Polecenie open czeka
na program uruchamiający przeglądarkę systemową i zwraca `browserOpened` oraz
informację, czy najpierw uruchomiło Console.

Błędy cyklu życia rozróżniają `outcome: "not-started"` (na przykład gdy demon
jest nieobecny), `"unknown"` (operacja na kontenerze nie powiodła się i mogła
wprowadzić częściowe zmiany) oraz `"applied"` (operacja na Console zakończyła
się, ale kolejny krok, taki jak otwarcie przeglądarki systemowej, nie powiódł
się). Wynik `"applied"` nie oznacza wycofania zmian. Przed ponowieniem próby
sprawdź stan poleceniem `omnitron --json webapp status`.


## Baza wiedzy (MCP) {#knowledge-base-mcp}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron kb mcp` | Uruchomienie serwera MCP stdio dla asystentów AI |
| `omnitron kb index [--full]` | Ponowne indeksowanie bazy wiedzy (flaga `--watch` jest akceptowana przez parser w wersji `v0.4.49`, ale wykonuje jednorazowe indeksowanie i kończy działanie) |
| `omnitron kb status` | Stan zdrowia i statystyki indeksu bazy wiedzy |
| `omnitron kb query <question>` | Przetestowanie zapytania względem bazy wiedzy |

## Kody wyjścia {#exit-codes}

| Kod | Znaczenie |
| ---- | ------- |
| `0`  | Sukces |
| `1`  | Ogólny błąd (niedostępny demon, błąd autoryzacji/RPC, błąd konfiguracji, niezaliczona kontrola lub blokada) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, niezgodność sumy kontrolnej w `migrate verify`, niedostępny zasób `OmnitronCluster` przy `cluster status` albo niekompletne dane z `stack diagnose` / `release status` |
| `130` | Przerwano kombinacją `Ctrl+C` (`SIGINT`) |

W połączeniu z wyjściem `--json` wystarcza to do sterowania dowolnym potokiem
CI lub procesem agentowym.

## Wskazówki {#tips}

- **`omnitron --json status | jq ...`** — przekazuj wynik do jq na potrzeby
  dowolnego skryptowego sprawdzenia.
- **`omnitron logs my-app -f --grep error`** — zawężone śledzenie logów dla
  często występującego wzorca.
- **`omnitron exec my-app users findById '"u_42"'`** — zwróć uwagę na ciąg
  JSON ujęty w cudzysłów jako argument.
- **`omnitron status` przed `up`** — sprawdzenie, co już działa, zapobiega
  przypadkowemu podwójnemu uruchomieniu.
- **`omnitron --json`** w przepływach agentowych — nigdy nie parsuj
  stylizowanego wyjścia; nie jest ono stabilne.

## Wydania {#releases}

Polecenie `omnitron release` buduje i weryfikuje artefakty z commitów projektu
oraz środowiska uruchomieniowego. Podczas wywoływania
`omnitron release build <project> --issuer <node> --run-id <id>` wartość
`--run-id` jest walidowana przed ustaleniem punktów odniesienia dla testów
(nieprawidłowe lub puste identyfikatory od razu kończą się błędem z
`outcome: 'not-started'` i kodem wyjścia `1`). Polecenia budowania, atestacji,
transferu do magazynu artefaktów oraz retencji opisano w dokumencie
[Wydania i weryfikacja](./releases.md).

Użyj `omnitron release status <project>`, aby wyświetlić bieżące stany stosów,
osiągalność węzłów oraz liczbę aplikacji obok ich ostatnio odnotowanych wdrożeń.
Flaga `--json` zwraca te same dowody. Kod wyjścia `2` sygnalizuje niekompletną
odpowiedź, w tym niezgłoszoną tożsamość bieżącego wydania; nie należy tego
traktować jako „nic nie zostało wdrożone”. Polecenia `release list` i `show`
opisują artefakty kontrolera oraz historię audytu, a nie potwierdzenie, że te
artefakty aktualnie działają.

Polecenie `omnitron release status <project> --inspect-installed` dodaje jawną
inspekcję tylko do odczytu zachowanych archiwów każdego stosu, modułu bootstrap
oraz zgłaszanej kompilacji frameworka. Nie uruchamia ponownie aplikacji ani nie
zmienia dowodów uruchomienia. Suma SHA-256 i liczba bajtów archiwum identyfikują
każde pasujące wydanie z katalogu; modyfikacje, niejednoznaczne dopasowania oraz
niedostępne backendy węzłów pozostają widoczne. Wyjście JSON umieszcza te wyniki
w polu `installed`, oddzielnie od zweryfikowanych potwierdzeń uruchomienia i
historii audytu. Zgodny bootstrap stanowi jedynie częściową kontrolę, a nie
dowód spójności całości zainstalowanego lub załadowanego kodu. Operacja jest
dostępna dla roli obserwatora i podlega limitom liczby węzłów, archiwów oraz
czasu.

## Dodatkowe polecenia operacyjne {#additional-operational-commands}

| Polecenie | Zachowanie i najważniejsze opcje |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uruchamia narzędzie kont projektu na zdalnym stosie. `--username` tworzy konto i zapisuje wygenerowane hasło w skarbcu; `--show` oraz `--census` służą do inspekcji. `--remove` wymaga identyfikatora konta. Model ról i implementację narzędzia dostarcza projekt. |
| `omnitron stack maintenance <project> <stack> [action]` | Domyślnie odpytuje bezpośrednio blokadę konserwacyjną bramy (rozróżniając błędy transportu, kanału danych, polecenia i formatu JSON bez odczytu zmiennych środowiskowych kontenera). `on --minutes 15` ustawia blokadę na określony czas, a `off` ją zwalnia (oddzielając zatrzymane bramy od nieudanych inspekcji kontenera). Przekaż `--user-hold <hex>` razem z `--json` (z zakazem użycia `--minutes`, przy ścisłym przypięciu do wybranego zdalnego wydania stosu oraz zapisanego odbiorcy) dla zatwierdzonych akcji konserwacyjnych pary użytkowników: `review`, `hold`, `verify` i `release`. |
| `omnitron remote restart <alias> <app>` | Restartuje wskazaną aplikację w zdalnym demonie wpisanym do rejestru. |
| `omnitron fleet rollout import <runtimes...>` | Przyjmuje zapieczętowane kompilacje Linux na koncie kontrolera. Identyczne importy ponownie wykorzystują niezmienny wpis w katalogu. |
| `omnitron fleet rollout builds` | Wyświetla commity z katalogu, architektury, wersje Node i sumy kontrolne. Obsługuje `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Zapisuje partię i uruchamia kwalifikację. `--stage` dystrybuuje pasujące kompilacje z katalogu. `--apply` wysyła plan po zakwalifikowaniu każdego węzła. `--wait` śledzi przebieg kwalifikacji lub aktywacji. Użyj `--request-id <uuid>`, aby zapewnić idempotentność zgłoszenia. |
| `omnitron fleet rollout apply <id>` | Uruchamia zatwierdzoną zarządzaną aktualizację backendu w zaplanowanej kolejności. |
| `omnitron fleet rollout status [id]` | Odczytuje zapisany plan (w tym `Selection revision at preflight <N>` / `preflightSelectionRevision`) oraz wynik dla każdego serwera. Użyj `--wait`, aby śledzić postęp. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Weryfikuje niepewny wynik na podstawie bieżących dowodów z węzła (użyj `--superseded-by` podczas uzgadniania z nowszym zapieczętowanym commitem). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|system-revalidate\|inspect-stage-fence\|recover-stage-fence` | Polecenia dostarczania systemowego Linux dla zapisanych węzłów, przyjmowania i finalizacji odbiornika, pieczętowania przygotowania, jednorazowej rewalidacji wyboru uruchomieniowego oraz pasywnego odzyskiwania bariery etapu. Zobacz [Dostarczanie systemowe Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Polecenia rejestracji tylko do odczytu dla menedżera użytkownika Linux, dostarczania par, powiązania z planem oraz jednorazowego przekazania procesu rezydentnego. Zobacz [Dostarczanie systemowe Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Zachowuje niezmienne pule zasobów statycznych między wydaniami na zdalnym węźle lub lokalnie (`--local`). Zobacz [Niezmienne pule zasobów statycznych](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokalny przepływ pracy opiekuna przez gniazdo Unix służący do dwustronnego zatwierdzania starszych powiązań infrastruktury za pomocą Ed25519 + X25519. Zobacz [Zachowane powiązania infrastruktury](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Sprawdza lokalnie zainstalowane narzędzia CLI dostawców Agent Studio oraz gotowość adapterów. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Łączy lokalny adapter subskrypcji z obszarem roboczym projektu lub pokojem planowania. Zobacz [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Buduje i instaluje Omnitron na węzłach dodanych do rejestru. Zacznij od `--dry-run`; `--keep` steruje liczbą zachowanych wersji. Zmodyfikowane drzewo robocze wymaga `--allow-dirty`. |
| `omnitron secret generate <key>` | Generuje sekret w skarbcu bez wypisywania wartości. `--bytes` przyjmuje 16–1024 (domyślnie 32); `--encoding` przyjmuje base64, base64url lub hex. |
| `omnitron secret copy <from> <to>` | Kopiuje wartość między kluczami skarbca bez wypisywania jej na wyjście. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generuje parę: hasło RPC oraz wartość uwierzytelniania dla bitcoind. Wymaga `--user-key` i `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Sprawdza usługi zdalnego hosta bez ich modyfikowania. Opcjonalne powtarzalne selektory: `--unit`, `--path`, `--snap`, `--config`. Klucze konfiguracyjne z poświadczeniami są odrzucane. |
| `omnitron audit` | Wyświetla zmiany w płaszczyźnie sterowania, od najnowszych. Filtruj za pomocą `--action`, `--resource`, `--actor` i `--before`. Kolejną stronę pobieraj przez `--before-id <entry-id>`; nie łącz obu opcji kursora. `--limit` przyjmuje 1–500 (domyślnie 50). |

Tryby czyszczenia kont należą do narzędzia projektu: `--leftovers` wykonuje
inwentaryzację, `--leftovers rehearse` podgląda usuwanie w wycofywanych transakcjach,
a `--leftovers apply` zleca trwałe usunięcie. Przed zastosowaniem czyszczenia sprawdź
wynik inwentaryzacji oraz politykę projektu.

Potwierdzenia planów floty udostępniają pole `backupOperations` dla każdego celu.
CLI i Console pokazują ich identyfikatory, rewizje oraz zasoby przed zastosowaniem
planu. Ukończone archiwa pozostają dostępne. Zakończona próba nie wymaga anulowania;
zmienione lub nowe aktywne próby wymagają ponownego przeglądu. Automatyczne wycofanie
nie ma uprawnień do anulowania kopii zapasowych uruchomionych po zaplanowaniu.

## Odzyskiwanie floty i ingress hosta {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` zleca wybranemu węzłowi odzyskanie
aktywacji pakietu na podstawie potwierdzenia. Używaj potwierdzenia wygenerowanego
przez odpowiednią operację; odzyskiwanie nie jest nowym wydaniem ani poleceniem
wdrażania dowolnych plików.

`omnitron infra ingress` zarządza warstwą ingress należącą do hosta niezależnie od stosów
aplikacji. Operacje sterowane manifestem wykorzystują `expectedGeneration` do kontroli
compare-and-swap, dzięki czemu nieaktualny plan nie może nadpisać nowszego stanu
właściciela:

- `omnitron --json infra ingress configure <host.json>` — jednorazowa niezmienna konfiguracja proxy hosta
- `omnitron --json infra ingress status` — odczyt skonfigurowanej i zaobserwowanej generacji, `ownerRevisions` oraz `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — kontrola dopuszczenia tylko do odczytu (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — niezmienne przygotowanie w katalogu pośrednim i faktyczne uruchomienie `nginx -t` (`nativeConfigValidated: true`, zwraca `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — atomowa publikacja dowiązania symbolicznego i potwierdzenie przez loopback (obsługuje `preparedOwnerRevision` oraz początkowe przejęcie starszej konfiguracji `takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — usunięcie jednego właściciela `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — wycofanie jednego właściciela przy użyciu `fromGeneration`, `expectedGeneration` oraz `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — wycofanie początkowego przekazania starszego serwera źródłowego (sekwencja 1) przed dołączeniem kolejnego najemcy
- `omnitron --json infra ingress recover` — uzgodnienie przerwanego dziennika publikacji lub przejęcia

Schematy manifestów i wymagania wstępne dla przejęcia opisano w sekcji [Publiczny ingress należący do hosta](./infrastructure.md#host-owned-public-ingress).

Na czas kontrolowanego okna konserwacyjnego zachowaj domeny, TLS oraz zarezerwowane
porty właściciela i użyj `[{ "path": "/", "deny": 503 }]` dla lokalizacji każdej trasy.
Przed zmianą usług lub montowań statycznych przeprowadź walidację i zastosowanie
manifestu. HTTPS zwróci `503`, `Retry-After: 60` oraz `Cache-Control: no-store`;
pozostali właściciele zachowają swoje trasy. Zachowaj poprzednią generację oraz
rewizję właściciela dla trybu konserwacji na potrzeby `infra ingress restore`.
Otwórz ruch dopiero po pomyślnym przejściu prywatnych testów gotowości. Przywrócenie
konfiguracji ingress zmienia routing, a nie procesy czy dane aplikacji. Tryb
konserwacji utrzymuje się mimo restartów demona aż do jawnej publikacji lub
przywrócenia poprzedniego stanu.

## Dostęp do Console i interaktywne SSH {#console-access-and-interactive-ssh}

`omnitron access` i `omnitron terminal` korzystają z tych samych usług oraz polityki co Console.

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

Informacje o wprowadzaniu haseł, stronicowaniu kont i atomowych zmianach ról znajdziesz w rozdziale [Dostęp do Console](./access.md). Niezależnie weryfikowane przypięcia hostów, własność sesji i rozłączanie przez `Ctrl+]` opisano w rozdziale [Obszar roboczy SSH](./terminal.md).

| Polecenie | Rezultat |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Podpisuje zatwierdzony wpis rejestracyjny na hoście uruchomieniowym offline. Podaj `--key-file` i `--output`, aby zapisać publiczny podpisany wpis rejestracyjny. [Odzyskiwanie konta właściciela](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Efektywne uprawnienia RPC z działającego demona |
| `omnitron access users` | Bezpieczny katalog kont z kursorem kontynuacji |
| `omnitron access create` | Tworzy konto z hasłem odczytanym z ukrytego monitu lub ze stdin |
| `omnitron access role` | Zmiana roli metodą compare-and-swap oraz unieważnienie sesji |
| `omnitron access revoke` | Unieważnia sesje danego konta |
| `omnitron node ssh-key` | Inspekcja lub jawne zaufanie odciskowi palca hosta |
| `omnitron node ssh` | Interaktywna powłoka przez Xec |
| `omnitron terminal list` | Lista sesji należących do bieżącego wywołującego |
| `omnitron terminal close` | Zamyka posiadany terminal |

## Obszar roboczy plików {#file-workspace}

`omnitron files` współdzieli audytowaną usługę plików Console. Dostępne polecenia to: `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` i `upload-abort`. Wszystkie obsługują `--json`; kontrolowane mutacje wykorzystują zaobserwowaną wartość `--version`. W przypadku pojedynczego katalogu `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` jawnie wybiera plik archiwum lub odtworzony folder; `archive-formats --node <source> --to-node <destination>` sprawdza parę węzłów. Flagi, przykłady, własność, limity i odzyskiwanie opisano w rozdziale [Obszar roboczy plików](./files.md).

Format JSON poleceń zatrzymywania i statusu stosu zawiera trwałe pole `stopOperation`
z potwierdzeniem dla każdego węzła. Utracona odpowiedź oznacza brak potwierdzenia,
a CLI kończy działanie błędem, dopóki każdy wymagany węzeł nie potwierdzi zatrzymania.
Informacje o ponowieniach, istniejących powiązaniach alokacji i wymaganiach wstępnych
aktualizacji znajdziesz w sekcji [Potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops).

## Zobacz także {#see-also}

- [Architektura](./architecture.md) — za co odpowiada każdy komponent
- [Demon](./daemon.md) — co faktycznie robią `up` / `down`
- [Dokumentacja usług](./services-reference.md) — powierzchnia RPC, do której
  odwołuje się każde polecenie CLI
- [Console](./console.md) — odpowiednik w interfejsie GUI
