---
sidebar_position: 3
id: "pl/omnitron/cli"
slug: "/pl/docs/omnitron/cli"
title: "Dokumentacja CLI"
description: "Wyszukuj polecenia według zadania, sprawdzaj zakres autoryzacji przeglądu i znajduj odpowiedni przewodnik operatora."
locale: "pl"
canonicalId: "omnitron/cli"
canonicalSha256: "56c1cffdd8b6b771"
---

# Dokumentacja CLI {#cli-reference}

`omnitron <command>` to pojedynczy plik binarny. Polecenia zarządzające korzystają z Netron RPC
przez gniazdo `~/.omnitron/daemon.sock`. Lokalne polecenia budowania, konfiguracji i migracji
wykonują się w procesie CLI; migracje aplikacji mogą działać bez
uruchomionego demona.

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
| Czy zaktualizowano cały węzeł? | Porównaj pakiet i commit Git w każdym wierszu backendu, właściciela i guardiana. Przekazanie backendu może pozostawić pozostałe role na wcześniejszej kompilacji. |
| Czy obserwacja jest aktualna? | Sprawdź **Owner RPC**, wiek obserwacji oraz epokę właściciela przed interpretacją stanu procesu. |
| Dlaczego działająca aplikacja nie ma PID? | Grupa może zawierać kilka procesów. Rozszerz okno terminala i odczytaj wcięte wiersze procesów, aby zobaczyć ich nazwy, stany i numery PID. Myślnik oznacza, że dla danego wiersza nie podano PID. |
| Czy aplikacja jest gotowa do obsługi żądań? | Użyj `omnitron stack status <project> <stack>`, aby potwierdzić stan zdrowia i wydanie. Proces będący online może nadal oczekiwać na zależność. |

Starsze węzły równorzędne mogą pomijać wersję lub procesy potomne. Traktuj wartość `not reported` jako brakujący dowód. Na potrzeby automatyzacji wywołaj `omnitron --json remote status edge` i sprawdź zwrócone role oraz generacje aplikacji.

## Inspekcja pojedynczego stosu {#inspect-one-stack}

Wybierz pytanie i wpisz nazwy z `omnitron stack list`. Ten
kreator formatuje wyłącznie polecenia tylko do odczytu. Nazwy pozostają w Twojej przeglądarce.
Wygenerowane polecenie uruchom samodzielnie względem docelowego kontrolera.

<StackInspection hydrate="visible" locale="pl" />

Na przykład zacznij od migawki, a następnie poczekaj na dwie poprawne obserwacje
tych samych procesów. Zmień `reports` i `dev` na swój projekt i stos.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Dlaczego czekać dwa razy?** Między obserwacjami może uruchomić się proces zastępczy.
CLI sprawdza generację, PID i liczbę restartów każdego procesu, wraz
z dowodami wydania, uruchomienia i infrastruktury. Zmiana tożsamości
rozpoczyna nową parę obserwacji. Przekroczenie limitu czasu pozostawia stos nienaruszony.

Jeśli brakuje warunku wstępnego, [sprawdź planowane zmiany](#stack-management)
przed podjęciem decyzji o uruchomieniu. W przypadku transferu zdalnego porównaj operację
z [rejestrem wdrożeń](#trace-a-deployment). Możesz również
[sprawdzić ten sam zakres w Console](./console.md#workspace-and-stack-scope).

## Opcje globalne {#global-options}

| Opcja / Zmienna środowiskowa              | Efekt                                                  |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | Format JSON do odczytu maszynowego; wyłącza animacje ładowania i stylowanie |
| `--version`                               | Wyświetla wersję CLI                                   |
| `--help`                                  | Pomoc dla konkretnego polecenia                        |

Polecenia obsługujące `--json` zwracają pojedynczy wynik `{ "ok": true, "data": ... }`
na stdout; błędy używają formatu `{ "ok": false, "error": ... }` na stderr. Wyjście maszynowe
stanowi jawny kontrakt akcji. Nieobsługiwane polecenia odrzucają tę flagę **przed
załadowaniem lub wykonaniem swojej akcji**, kończąc działanie kodem wyjścia `2`, kodem błędu
`JSON_OUTPUT_UNSUPPORTED` i `outcome: "not-started"`; nie wykonują
operacji, by dopiero potem zgłosić problem z formatem wyjścia. Dotyczy to również zmiennej
`OMNITRON_OUTPUT=json`, poleceń zagnieżdżonych oraz aliasów.

Polecenie zadeklarowane jako obsługujące JSON, które kończy pracę bez zwrócenia wyniku, zgłasza
`JSON_OUTPUT_CONTRACT_VIOLATION` oraz `outcome: "unknown"`. Jego operacja mogła się
zakończyć: przed ponowną próbą sprawdź stan. Polecenia skończone walidują swoje wyjście
oraz opróżniają bufory stdout i stderr przed zakończeniem, dzięki czemu duże eksporty logów pozostają kompletne
po przekierowaniu potokiem do innego procesu. Sprawdzaj zarówno wynik JSON, jak i kod wyjścia.

## Indeks poleceń {#command-index}

| Grupa | Polecenia |
| ----- | --------- |
| **Cykl życia demona** | `up`, `down`, `ping`, `kill` |
| **Instalacja i wymiana backendu** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Lokalne aktualizacje środowiska uruchomieniowego** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Nadzór systemu operacyjnego** | `service install`, `service uninstall`, `service status`, `service initialize-system-slave`, `service publish-initial-system-plan`, `service system-pair-initial`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service system-revalidate`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service user-pair-retention`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Kompilacje i wydania kontrolera** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Dopuszczenie wydania** | `stack check-release <project> <stack> <id>` |
| **SDK programistyczne** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projekt** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologia** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stos** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Cykl życia aplikacji i obserwacja zmian** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informacje i system** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitorowanie** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Skalowanie** | `scale` |
| **Diagnostyka i pamięć masowa** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Schemat bazy danych** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Zdalne węzły** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout system-revalidate`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [dostarczanie systemu Linux](./cluster.md#linux-system-delivery), [przygotowanie bramy](./releases.md#prepare-gateway) |
| **Klaster** | `cluster status`, `cluster step-down` |
| **Sekrety** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Wdrożenia** | `deploy [project]`, `deploy build` |
| **Infrastruktura i ruch przychodzący (ingress)** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Potoki (pipelines)** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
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
rozruchowych w prywatnej bazie SQLite bez uruchamiania aplikacji. Wymaga uprawnień administratora,
korzysta z ograniczonych, osobnych procesów odczytujących i zwraca błędy poszczególnych aplikacji,
zachowując ostatnie poprawne metadane. Odczyty grafu pozostają dostępne dla obserwatorów.
Odświeżaj po przebudowaniu aplikacji lub zależności; sprawdzaj czasy źródła/przechwycenia oraz
ostrzeżenia o pokryciu za pomocą `project topology` lub `topology show`.

Użyj `omnitron topology refresh <project> <stack> --release <id>`, aby odczytać
deklaracje przygotowanego kandydata dla niezależnie posiadanego stosu lokalnego.
Administrator może je przechwycić, gdy poprzednie wydanie nadal działa. Zobacz
[przygotowanie wydania lokalnego](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` porównuje zadeklarowaną
politykę `capacity` stosu ze skonfigurowanymi, gotowymi i planowanymi replikami oraz
opcjonalnie przygotowuje kwalifikujące się dodatki w szkicu topologii.

`omnitron topology show <project> <stack>` odczytuje skonfigurowane, docelowe i obserwowane
rozmieszczenie. `export` zapisuje przenośny format JSON; `draft <project> <stack> <file>` zapisuje
szkic chroniony rewizją; `plan` go waliduje; `apply <project> <stack> <plan-id>`
akceptuje ten cel. Akceptacja nie zmienia konfiguracji wykonywalnej ani nie uruchamia
migracji. Zobacz [przegląd topologii, uprawnienia i limity](./topology.md).

## Migracje baz danych {#database-migrations}

`omnitron migrate [status|verify|up|down]` domyślnie używa pliku `omnitron.migrations.ts`.
`--config` wybiera konfigurację; `--daemon` jawnie wybiera
bazę danych demona. `up --dry-run` wyświetla podgląd, `up --to NAME` wybiera prefiks, a
`down --steps N` wycofuje sufiks. `verify` kończy działanie kodem 2, gdy integralność jest
nieznana lub niezgodna. Bezpośrednie wywołania `up` i `down` wymagają samodzielnej instalacji. W przypadku zmiany schematu klastrowego kontrolera użyj objętego przeglądem przepływu pracy schematu backendu. Zobacz [konfigurację i odzyskiwanie migracji](./migrations.md).

## Zastępowanie backendu {#backend-replacement}

`backend status --json` informuje, czy uruchomiony demon obsługuje wykonanie
rezydentne. `backend upgrade <sealed-dist> [--from-check <file>] --check` weryfikuje kandydata oraz
artefakt wycofania (rollback). Bez flagi `--check` zastępuje wyłącznie backend działający w trybie rezydentnym.
`backend abort <checkpoint>` anuluje przygotowanie przed wygaszeniem poprzednika;
`backend recover <checkpoint>` odmawia wywłaszczenia niepowiązanego działającego backendu; może uzgodnić zweryfikowanego następcę, gdy publikacja wyboru startowego została przerwana.
Przekaż `--check` (`omnitron --json backend recover <checkpoint> --check`), aby
przeprowadzić inspekcję tylko do odczytu przerwanej aktywacji, gdy publiczne API backendu jest
niedostępne; `--check` nigdy nie przyznaje kontroli, nie zapisuje pokwitowań ani nie uruchamia backendu.
Wykonanie zweryfikowanego odzyskiwania (`--review <sha256>`) wymaga jawnego trybu:
`--certified-source` (bez punktu kontrolnego; dla zarządzanej instalacji użytkownika w systemie macOS, której
odtworzone przygotowane źródło opublikowało certyfikat gotowości, a następnie zakończyło działanie w stanie wstrzymania
`unconfirmed`), `--current-state` (bez punktu kontrolnego) lub
`--certified-candidate` (który wymaga zarówno pozycyjnego argumentu `<checkpoint>`, jak i
`--check` albo `--review <sha256>`). Przekazanie `--review` z samym pozycyjnym
argumentem `<checkpoint>` bez `--certified-candidate` jest odrzucane, dzięki czemu
inspekcja nie może przypadkowo uruchomić odzyskiwania.

`omnitron backend install <sealed-runtime>` kopiuje zweryfikowane wydanie do pamięci trwałej bez aktywacji (emitując `receiverRetentionProtocol: 1` dla instalacji administracyjnego odbiornika oraz JSON `RuntimeCopyRefused` z `kind: 'runtime-copy-refused'`, gdy sprawdzenia rezerwy przed kopiowaniem odmówią operacji jeszcze przed skopiowaniem). `omnitron backend installation [--recovery] --json` zwraca informację o wybranym wydaniu startowym, niedokończonej aktywacji oraz (z opcją `--recovery`) rekordach odzyskiwania. `omnitron backend select <sha256>` wybiera zainstalowane wydanie wyłącznie wtedy, gdy backend oraz właściciel wykonania są zatrzymani. Działające instalacje używają `backend upgrade`; polecenie to zatwierdza wybór po osiągnięciu gotowości i zachowuje możliwość wycofania. Stabilnym programem uruchamiającym jest `$OMNITRON_HOME/runtime/bin/omnitron`.

Program uruchamiający podąża za wybranym CLI, zachowując jednocześnie osobny rozruch zarządzający na potrzeby odzyskiwania. Jeśli poprzednia aktualizacja pozostawiła program uruchamiający w starszym wydaniu, uruchom `omnitron backend launcher --json` z bieżącym CLI. Weryfikuje to wybrane zainstalowane środowisko uruchomieniowe i atomowo odświeża program uruchamiający pod blokadą instalacji. Nie wybiera innego backendu, nie restartuje usług ani aplikacji i odmawia działania w przypadku niedokończonej aktywacji. Rutynowe wywołania pomocy i wersji odczytują prywatny wybór bez powtarzania pełnego dopuszczenia artefaktów backendu; uruchomienia i przejścia backendu nadal weryfikują kompletne zapieczętowane środowisko uruchomieniowe.

Przed zaplanowaniem restartu właściciela zainstaluj kandydata, a następnie uruchom jego CLI względem danej instancji.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Wynik identyfikuje bieżące i proponowane wydanie oraz zakres migracji;
przekazanie `--check-return <selected-sha256>` (niekompatybilnego z `--schema-plan`)
weryfikuje zarówno docelowe, jak i powrotne środowiska uruchomieniowe, dwukierunkowe migracje oraz podglądy
infrastruktury zimnego startu na żywo w ramach jednej inspekcji tylko do odczytu (`returnCheck`).
Zwracany JSON zawiera również `directPairRestartProtocol: 1`, gdy obsługiwane jest bezpośrednie zimne
zastąpienie A→C, oraz `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) dla aplikacji w usługach użytkownika zarządzanych przez kontroler, które
wymagają ponownego dostarczenia lub sprawdzenia pokwitowania przed przełączeniem właściciela. Sprawdzenie to można uruchomić, gdy aplikacje działają. Wybór powtarza sprawdzenia pod blokadą instalacji po zatrzymaniu backendu i właściciela. Niezależnie nadzorowany worker z wyłączoną koordynacją klastra porównuje swój kompletny rejestr migracji SQLite w obu wydaniach. Kontrolery, włączone workery oraz instalacje bez potwierdzonej roli zarządzanej porównują oba rejestry. Zmienione migracje workera wymagają osobnego przejścia danych. Pomyślne sprawdzenie zimnego wyboru nie potwierdza kompatybilności działającego właściciela. Do podjęcia tej decyzji użyj `backend upgrade --check`.

Przegląd ciepłego przejęcia backendu wymaga `backendHandoffReviewProtocol: 1` po stronie kontrolera
i strażnika (guardian). `backend upgrade <sealed-dist> --check --json` zwraca zweryfikowany
kontroler, skrót konfiguracji oraz dokładne próby kopii zapasowych. Zastosowanie może anulować
wyłącznie te posiadane próby poprzez ich rewizje w dzienniku. Kandydat nadal
weryfikuje zamrożony punkt kontrolny przed wygaszeniem poprzednika; przegląd nie publikuje
certyfikatu odzyskiwania. Nieznane wyniki oraz nowe próby kopii zapasowych blokują przejście.
Samodzielna aktualizacja wykonuje świeżą weryfikację dopuszczeniową w ramach tego samego polecenia; osobne `--check`
jest inspekcją, a nie trwałym zatwierdzeniem. Plany flotowe oraz plany local-sync zachowują swoje
zweryfikowane uprawnienia pomiędzy wywołaniami.

Dla obsługiwanych niezależnych usług polecenie `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` zapisuje prywatny plan przejścia. `omnitron backend guardian apply <plan> [--check]` weryfikuje go lub stosuje/wznawia przy zachowaniu właściciela wykonania oraz procesów aplikacji. Istniejące wydanie backendu jest przywracane pod zaktualizowanym strażnikiem (guardian).

`omnitron backend schema prepare <sealed-runtime>` odczytuje główną bazę danych i zapisuje plan dla jawnie przejrzanych, kompatybilnych rozszerzeń. `omnitron backend schema apply <plan>` stosuje go lub wznawia pod współdzieloną blokadą migracji. Po wycofaniu `prepare <sealed-runtime> --from-plan <applied-plan>` wiąże to samo, już zastosowane rozszerzenie z poprawionym kandydatem, sprawdzając oryginalne środowiska uruchomieniowe oraz dokładną historię bazy danych. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` wymaga dokładnie tego zastosowanego planu przy aktualizacji lub wycofaniu pomiędzy jego dwoma zapieczętowanymi wydaniami. Starsze pomosty (legacy bridges), zmienione definicje, obce bazy danych oraz lokalne przejścia schematów węzłów są odrzucane.

**Od Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` dopuszcza zimny wybór po już zastosowanym rozszerzeniu głównej bazy danych. Sprawdza prywatne opublikowane pokwitowanie, oryginalne zapieczętowane wydania, rzeczywistą bazę danych oraz pełną historię migracji. Późniejszy kandydat musi mieć dokładnie takie samo drzewo migracji głównych i węzłowych jak cel planu. Polecenie wykonuje wyłącznie inspekcję bazy danych; ani nie stosuje migracji, ani nie zatwierdza nowego rozszerzenia. Faktyczny wybór nadal wymaga zatrzymanego backendu i właściciela. `--check` przeprowadza również zwykły przegląd infrastruktury i może odmówić, dopóki inna operacja pozostaje nierozwiązana.

Dla `backend upgrade --check` użyj CLI kandydata. Sprawdza ono zadeklarowane kontrakty cyklu życia właściciela przed opróżnieniem ruchu lub delegowaniem; niekompatybilny właściciel wymaga zaplanowanego przejścia właściciela. `backend status --json` zawiera `execution.ownerCapabilities`, gdy backend je raportuje.

### Odzyskiwanie po awarii właściciela wykonania {#recover-after-an-execution-owner-crash}

Nieczyste zakończenie działania właściciela może pozostawić działające procesy aplikacji. Nowy właściciel nie może
przejąć ich natywnych uchwytów procesów, a zwykłe uruchomienie odmawia akceptacji pokwitowania nieczystego zamknięcia z tego samego rozruchu. Zabezpiecz dowody awarii i przygotuj specyficzny dla węzła plan opróżnienia
oraz wycofania przed zatrzymaniem ocalałych aplikacji.

W systemie macOS z launchd lub Linux z usługami systemowymi systemd polecenie
`omnitron backend owner-reconcile prepare <worker-pids>` pieczętuje prywatny plan
odzyskiwania. Podaj każdy
zapisany sprzed awarii PID aplikacji, workera i procesu potomnego jako listę oddzieloną przecinkami,
włączając procesy niebędące procesami Node. Plan wiąże czasy życia procesów, rozruch
hosta, skonfigurowane usługi, dziennik kontrolera oraz pokwitowanie nieczystego zamknięcia właściciela. Linux
zapisuje ponadto skonfigurowane grupy cgroup; macOS zapisuje domenę launchd, natywną sesję
rozruchu, zaobserwowane procesy potomne oraz ich zachowane grupy procesów. Polecenie
zapisuje wyłącznie prywatne rekordy planu i pieczęci; nie otwiera SQLite, nie zatrzymuje usług ani
nie wysyła sygnałów do aplikacji. Zmienione lub starsze niezapieczętowane plany wymagają ponownego przygotowania.

Po osobno zatwierdzonym opróżnieniu polecenie `omnitron backend owner-reconcile acknowledge
<absolute-plan>` wymaga, aby stare tożsamości właściciela nie żyły, obie skonfigurowane
usługi były zatrzymane, zaobserwowane grupy własności były puste, każdy zapisany czas życia wygasł,
a gniazda wykonania nie istniały w jądrze systemu. Nieznane lub niekompletne obserwacje,
zmieniona konfiguracja, dziennik, sesja rozruchu lub plan powodują odmowę odzyskiwania. Usunąć można wyłącznie udowodnione
nieaktualne gniazdo właściciela. Oryginalne pokwitowanie nieczystego zamknięcia jest archiwizowane; nigdy nie jest
modyfikowane tak, aby udawało czyste zamknięcie.

W systemie macOS ten dowód obejmuje podane tożsamości, zaobserwowane procesy potomne oraz
zachowane grupy procesów. Zwykli użytkownicy launchd nie dysponują izolacją równoważną cgroup:
proces już odłączony i przepięty do innego rodzica, który nigdy nie został zapisany w tej
kohorcie, nie może zostać niezawodnie wykryty. Uwzględnij niezależnie zapisane procesy potomne
i przeprowadź audyt opróżnienia; nie traktuj pustego wyniku wyszukiwania po nazwie procesu jako dowodu.
Wszystkie natywne obserwacje `ps`, `launchctl`, `sysctl` oraz `lsof` muszą zakończyć się powodzeniem.

Bariera rozruchu w systemie macOS używa `kern.bootsessionuuid`, współdzielonego z inspekcją
czasów życia procesów. Historyczny tekst `kern.boottime` może dryfować, podczas gdy to samo jądro nadal
działa; zmieniony znacznik czasu nigdy nie dowodzi ponownego uruchomienia. Brudne starsze pokwitowanie wymaga
jawnego uzgodnienia nawet wtedy, gdy jego treść się różni. Świeży plan wiąże bieżący
UUID, zachowując kompletne oryginalne pokwitowanie oraz jego skrót. Stare plany oparte
na tekście czasu rozruchu muszą zostać przygotowane ponownie. Rzeczywiście czyste starsze pokwitowania zachowują
uprawnienie do normalnego uruchomienia. Starsze lub zniekształcone tożsamości procesu zapisującego logi pozostają
niepotwierdzone, dopóki ich PID żyje; diagnostyka wyjaśnia tę niepewność, a
odzyskiwanie postępuje dopiero po ustaleniu natywnego zakończenia procesu.

Kompatybilny zastępczy właściciel zużywa potwierdzenie jednokrotnie pod blokadą
jądra przed uruchomieniem aplikacji. Linux używa `flock`; macOS używa swojego natywnego
`lockf`. Node zachowuje zablokowany deskryptor pliku po zakończeniu działania programu pomocniczego; śmierć
procesu zwalnia go bez usuwania pliku blokady ani polegania na nieaktualnym PID. Trwały
rekord zużycia zapobiega również ponownemu odtworzeniu, gdy zawiedzie końcowa publikacja potwierdzenia.
Te prywatne rekordy chronią przed przypadkowymi wyścigami oraz przerwanym odzyskiwaniem;
nie stanowią poświadczeń wobec innego procesu o tym samym UID systemu plików.

Nieudane uruchomienie wymaga świeżego planu oraz świeżych natywnych dowodów. Starsze środowisko uruchomieniowe
bez tego kontraktu odzyskiwania może zostać przywrócone dopiero po tym, jak zamiennik
zakończy rzeczywiście czyste zamknięcie. Nie należy obiecywać bezwarunkowego wycofania do starego pliku
binarnego po kolejnej awarii właściciela. Automatyczne przejmowanie procesów osieroconych nie jest
zaimplementowane.

Zobacz [wymagania, pierwsze przejście oraz odzyskiwanie](./backend-handoff.md).

## Lokalne aktualizacje środowiska uruchomieniowego {#local-runtime-updates}

`omnitron runtime` odpowiada za weryfikację natywnych artefaktów. `omnitron runtime update`
zarządza poddanym przeglądowi przejściem lokalnego nadzoru, Console oraz zapisanych stosów.

| Polecenie | Wynik |
| --- | --- |
| `omnitron runtime verify <directory>` | Weryfikuje zapieczętowane pliki, dowiązania, bity wykonywalności oraz zgodność z hostem bez uruchamiania kandydata |
| `omnitron runtime update prepare <runtime>` | Instaluje zweryfikowanego kandydata i zapisuje bieżącą instalację, wybory stosów, infrastrukturę oraz plan odzyskiwania |
| `omnitron runtime update apply <digest>` | Ponownie sprawdza i jednokrotnie stosuje ten dokładny plan SHA-256 |
| `omnitron runtime update status [digest]` | Odczytuje trwałe potwierdzenie w trybie offline. Podanie skrótu sprawdza również zainstalowanego kandydata. |
| `omnitron runtime update reconcile <digest>` | Akceptuje w pełni zaobserwowanego działającego kandydata bez zatrzymywania, uruchamiania ani ponownego odtwarzania operacji |
| `omnitron runtime update recover <digest>` | Zwalnia przerwane dopuszczenie przed zamknięciem lub przywraca i sprawdza poprzednią instalację po przejściu procesu |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Wyświetla podgląd lub wznawia aplikacje odroczone po aktualizacji środowiska uruchomieniowego względem zapisanego skrótu jego planu |
| `omnitron runtime update reserve <directory>` | Wstępnie alokuje kontener Console kandydata bez zatrzymywania działających usług |
| `omnitron runtime update discard <directory>` | Zwalnia nieużywaną rezerwację kontenera Console zapisaną przez tę instancję |

Ustaw `OMNITRON_UPDATE_PROGRESS=1`, aby podczas działania `omnitron --json runtime update`
emitować na stderr zdarzenia postępu rozdzielane znakami nowej linii. Dla niezmienionego zakresu
prac programistycznych w czystej kopii roboczej Omnitron polecenie `pnpm exec xec update local-auto --status`
sprawdza bieżące potwierdzenie, a `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
wyświetla podgląd lub stosuje kolejny zakwalifikowany commit za pośrednictwem `local-sync` (czekając,
aż nieczyste zarejestrowane drzewa robocze konsumentów staną się czyste przed przygotowaniem przypiętego
lokalnego uruchomienia, ponownie wykorzystując zweryfikowane zainstalowane środowisko uruchomieniowe i pasujący
przygotowany plan z poprzedniego `--dry-run`, gdy nic się nie zmieniło, oraz — gdy zaakceptowany
stos `scopedReview` przechodzi do nowego czystego commita — weryfikując niezależnie
zaakceptowane przekazanie `stack-reattest` dla tego dokładnego commita i świeże zatrzymanie/uruchomienie
z zachowaniem stanu przez `omnitron --json sdk status --project-dir <root> --stack <stack>`
przed przygotowaniem oraz ponownie przed aktywacją, przy jednoczesnym blokowaniu niezatwierdzonych
zmian lub niezaaprobowanych restartów). Ustaw
`OMNITRON_DEV_BUILD_ENV`, aby dodać dodatkowe zmienne środowiskowe kompilatora do listy dozwolonych
w wielokrotnie używanych lokalnych kompilacjach.

Aby sprawdzić postęp podczas lokalnej aktualizacji, uruchom `omnitron runtime update status`.
Agenci mogą użyć `omnitron --json runtime update status --journal`,
aby odczytać potwierdzenie nawet wtedy, gdy demon nie działa lub kandydat jest niedostępny.
`receipt.phaseEnteredAt` zapisuje moment pierwszego wejścia mechanizmu aktualizującego w każdą fazę.
Aby uzyskać zweryfikowaną ścieżkę pliku wykonywalnego, wywołaj `omnitron --json runtime update status <digest>`.

Uruchom Xec z czystej kopii roboczej Omnitron, aby przygotować aktualizację.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Przed zastosowaniem sprawdź zwrócony zakres, warunki gotowości i ograniczenia odzyskiwania.
Polecenie `pnpm exec xec update local-sync --review <digest>` wykonuje przejście
i może zrestartować wymienione aplikacje. Po przerwanej odpowiedzi sprawdź stan za pomocą
`pnpm exec xec update local-sync --status`; nie powtarzaj niepewnej operacji.
Jeśli kandydat obsługuje już przejrzany stan, użyj
`pnpm exec xec update local-sync --review <digest> --reconcile`.
Przywracanie wykonuje się przez `pnpm exec xec update local-sync --review <digest> --rollback`.
Katalog pamięci podręcznej musi być prywatny dla bieżącego użytkownika. Xec ponownie wykorzystuje
zweryfikowane środowisko uruchomieniowe dla tego samego commita i natywnego producenta Node; zmodyfikowana kopia robocza
wymaga nowego przygotowania. W kopii roboczej środowiska deweloperskiego wykrywa również ukończoną
lokalną kompilację wydania dla tego dokładnego commita, platformy, architektury i wersji Node.
Bajty są weryfikowane lokalnie przed użyciem, bez ponownego budowania, kopiowania archiwów ani
zapytań do CI. Nieprawidłowy wybrany artefakt powoduje błąd weryfikacji zamiast cichego
powrotu do innej kompilacji. Przygotowanie nie aktywuje środowiska uruchomieniowego.

**Od wersji Omnitron 0.4.13:** przygotowanie hosta zachowuje lokalny dla procesu
dowód systemu plików dla swojego zweryfikowanego obiektu docelowego. Ponowne użycie sprawdza tożsamość,
uprawnienia, właściciela i czas zmiany każdego wpisu bez ponownego odczytywania tej samej zawartości.
Zmieniony plik, dowiązanie lub manifest unieważnia ten dowód; przywrócenie starych bajtów nie może go przywrócić.
Nowy proces lub odrębna kopia wykonuje weryfikację niezależnie. Zserializowana ścieżka i suma
SHA-256 nigdy nie uprawniają do pominięcia weryfikacji.

Pakowanie kopiuje jednocześnie do czterech niezależnych pakietów. Instalacja opróżnia bufory
dla maksymalnie 16 zwykłych plików naraz, a następnie dla katalogów po ich elementach podrzędnych. Każda
faza czeka na zakończenie dopuszczonych operacji wejścia/wyjścia przed zwróceniem błędu, a instalacja
jest publikowana dopiero po pomyślnej weryfikacji i utrwaleniu danych. Te ograniczenia zmniejszają
ilość pracy sekwencyjnej bez zmiany zasad dopuszczania kopii zapasowych, stanu bieżącego i wycofywania zmian.

W kompilacjach repozytorium Omnitron zawierających `1ffcb13c` polecenie `local-stage` zwraca
potwierdzenie instalacji natychmiast po zainstalowaniu zapieczętowanego środowiska uruchomieniowego. `local-sync`
zwraca przygotowany plan do przeglądu. Oddzielny proces zwalnia tymczasowy
katalog kompilacji. Podczas sprawdzania czyszczenia zachowaj tę samą wartość `OMNITRON_DEV_CACHE`.

Uruchom `pnpm exec xec update local-cleanup --status`, aby zobaczyć każdy zarejestrowany
obszar roboczy, ostatnią próbę jego usunięcia, ewentualny błąd oraz status workera czyszczącego
`automatic` po akceptacji z pliku `$OMNITRON_HOME/runtime/accepted-cleanup.json`
(`queued | started | deferred | complete`, udostępniany również jako `cleanup` w
`xec update local-sync --status` i `xec update local-auto --status`;
automatyczne wycofywanie zwalnia przestarzałe referencje ról w
`runtime/local-updates/` wyłącznie w ramach nieprzerwanego łańcucha zaakceptowanych przekazań
właściciela), albo
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`,
aby sprawdzić i wycofać nieużywane zainstalowane środowiska uruchomieniowe w
`$OMNITRON_HOME/runtime/releases/` (z ochroną 5 najnowszych wersji, ostatnio
modyfikowanych drzew oraz aktywnych referencji, referencji wycofania i Dockerowych, raportowaniem
ustrukturyzowanych powodów zatrzymania w `policy` / `reasons` oraz wycofywaniem zastąpionych referencji
Console po weryfikacji). Po przerwaniu uruchom
`pnpm exec xec update local-cleanup`, aby wznowić proces. Czyste lokalne commity ponownie wykorzystują
zweryfikowane zamrożone drzewo `node_modules` chronione przez `.runtime-build.lock` (działając między
niezależnymi kopiami roboczymi `pnpm exec`, aktualizując wersje łatkowe zweryfikowanych
zależności przestrzeni roboczej bez pełnej reinstalacji, raportując czas trwania instalacji
oraz zmienione grupy danych wejściowych pamięci podręcznej oddzielnie od weryfikacji, ponownie wykorzystując
zapieczętowane dowiązania przestrzeni roboczej dla pojedynczego addytywnego eksportu podścieżki w ramach ścisłego
zagnieżdżonego `verifyDepsBeforeRun=error`, szybko kończąc błędem przed odczytem ładunku w przypadku brakujących
dowiązań lub zewnętrznych dowiązań twardych oraz odczytując klony APFS w kolejności zapisu w magazynie na macOS),
a testy wolnego miejsca na kompilację automatycznie wykrywają wolumeny podkładowe obrazów dysków na macOS
(próg 1/64 pojemności, ograniczony do 1–8 GiB, można zwiększyć za pomocą
`OMNITRON_DEV_CACHE_RESERVE_MIB`). Pomocnicze podpolecenia aktualizacji Xec
obejmują również `xec update revalidate`, `xec update reattest`, `xec update deploy`
(obsługujące zarówno polityki Linux systemd, jak i menedżera użytkownika `kind: 'user'`),
`xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(pieczętuje niepotwierdzone bezpośrednie przygotowanie przez niezależnego zweryfikowanego operatora),
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run] [--review <digest>] [--observe]`
(jednokrotnie odnawia zapieczętowany wybór uruchomienia zachowanego stosu przez niezależnego operatora
odnowienia),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(wycofuje przestarzały wpis dziennika `pending: 'prepare'` po zaakceptowanej instalacji bezpośredniej
lub zweryfikowanej historycznej relokacji; nigdy w przypadku niepewnego zastosowania),
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
(oddziela pobieranie archiwów od blokad odczytu i ponownie wykorzystuje prywatny zweryfikowany
plik ZIP z GitHub Actions po nieudanym transferze),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(generuje potok Pipeline tylko do odczytu mierzący przydzielone użycie dysku w systemie Linux; `capacity`
emituje raport pojemności `df` i i-węzłów tylko do odczytu dla `/` i `/home` bez
skanowania drzew plików),
`xec host-operator <commit> ... [--user-pair] [--native-archive <file>]`
(rejestruje zweryfikowane archiwum menedżera użytkownika w `$OMNITRON_HOME/user-pair-operators/<review>`
z opcjonalnym ponownym użyciem lokalnego pliku ZIP; zapisuje postęp pobierania na `stderr`, a wynik JSON
na `stdout`),
`xec publish-initial-runtime <commit> (--previous <commit> --work <dir> | --source <dir> --artifact <sha256>) --reader-artifact <sha256> --linux-fs <tgz>`
(kwalifikuje/wznawia lub importuje zweryfikowaną dystrybucję pierwszej instalacji dla Linux x64 `v24.10.0`
z przypiętym `@xec-sh/linux-fs` `0.13.10` do
`$OMNITRON_HOME/initial-node-catalog/<artifact>` dla opcji **Install Omnitron** w Console)
oraz `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(wznawia przerwane przygotowanie wydania GitHub z ograniczonym pobieraniem zakresów).
Worker sprawdza tożsamość katalogu oraz blokadę kompilacji przed usunięciem. Zainstalowane
środowisko uruchomieniowe i potwierdzenie aktualizacji pozostają dostępne przez cały czas trwania czyszczenia.

Przygotowanie działa wyłącznie w trybie tylko do odczytu względem trwających zadań. Jego plan wymienia
dokładne próby utworzenia kopii zapasowej należące lokalnie, które zastosowanie aktualizacji może anulować.
Operacje przywracania, nieznane wyniki oraz operacje bez potwierdzonej lokalnej własności nadal blokują
dopuszczenie; nigdy nie są traktowane jako udane anulowanie.

Kondycja przygotowanej aplikacji pozostaje minimalnym progiem akceptacji aż do
końcowej weryfikacji. W trybie `apply` gorsza kondycja zostaje odrzucona przed
dopuszczeniem aktualizacji lub zmianami procesów; zweryfikowany plan nie jest
zastępowany słabszym punktem odniesienia. Sama poprawa kondycji zachowuje skrót.
Pozostałe zmiany, w tym generacja aplikacji, konfiguracja, role i infrastruktura,
nadal wymagają dotychczasowych kontroli.
Podglądy infrastruktury przy zimnym starcie weryfikują zachowane generacje bramy
z checkoutu projektu i oznaczają odmowy typowanymi kodami `issue`
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`),
dzięki czemu niesprawna lub niezweryfikowana usługa równorzędna jest zgłaszana
oddzielnie od samej bramy (a status `probe-pending` dla niezmienionej aktywnej
alokacji może się ustabilizować przed upływem terminu obserwacji po uruchomieniu).
Nie sprawia to jednak, że rotacja workera staje się zgodna z wcześniejszym
planem. Zobacz [granice implementacji i aktywacji](./backend-handoff.md#choose-the-update-mechanism).

Prywatna migawka restartu zachowuje pełny skrót integralności. Porównywanie jej
intencji restartu pomija jedynie znaczniki czasu `loadedAt` projektu, więc ponowne
wczytanie identycznych definicji nie unieważnia planu. Konfiguracja, kolejność
uruchamiania, środowisko, wybrane wydania oraz tożsamości właściciela i inwentarza
pozostają powiązane.

Końcowa akceptacja monitoruje role, aplikacje, kondycję, obserwatory źródeł,
zachowane definicje uruchamiania, Console oraz natywne kontenery w ramach jednego
15-minutowego limitu czasu. Jawnie oczekująca obserwacja uruchomienia lub
gotowości może się ustabilizować w ramach tego budżetu czasu. Zmieniona intencja
lub obca własność powodują natychmiastowe odrzucenie. Utracony odczyt lub wygasła
obserwacja zapisują status `recovery-required` bez automatycznego wycofywania
potencjalnie sprawnego kandydata. Sprawdź potwierdzenie i uzgodnij pełny stan
obsługi albo zleć odzyskiwanie; żadna z tych operacji nie powtarza niepewnego
uruchomienia.

CLI zbudowane z `af43c7e3` zgłasza przekroczony limit czasu w polu
`details.timeoutMs`. Jeśli podsystem dostarczył oczekującą obserwację, pole
`details.lastObservation` wskazuje jej etap, przyczynę oraz ewentualny zgłoszony
PID. Ta sama przyczyna pojawia się w `receipt.error` podczas inspekcji
aktualizacji w trybie offline. Obserwacja `console` może wskazywać oczekującą
publikację Console. Obserwacja `applications` może wskazywać nazwę aplikacji
czekającej na nową generację procesu.

Zastosowanie zweryfikowanego skrótu najpierw zapisuje stan `draining`. W
kompilacjach zawierających `d52ccdde` plan z polem `consolePublication` alokuje
nowy kontener nginx w czasie, gdy bieżąca usługa Console i aplikacje nadal
obsługują ruch. Jego natywny identyfikator, port, konfiguracja i zamontowana
kompilacja muszą być zgodne z planem. Potwierdzenie zapisuje moment rozpoczęcia
i zakończenia alokacji w `consoleAllocation.target`. Gdy stara instancja Console
zwolni swój adres, kontroler uruchamia ten sam kontener i odczytuje jego znacznik
kompilacji przez HTTP. Utracona odpowiedź z Dockera jest uzgadniana z zapisanym
identyfikatorem.

Na instancji macOS z kompilacją `d52ccdde` usługa launchd może zakończyć
zatrzymywanie procesu, gdy jej pierwotny kontener nginx nadal zajmuje nazwę
i port Console. W takim przypadku aktualizacja zgłasza błąd
`The canonical Console belongs to another allocation` i wstrzymuje uruchamianie
aplikacji. Ten sam błąd może zablokować odzyskiwanie w tej kompilacji. Przed
zaplanowaniem odzyskiwania wspomaganego przez operatora sprawdź pierwotny
identyfikator w `plan.consolePublication.containerId`, potwierdzenie alokacji
oraz kompilację serwowaną przez HTTP. Zachowaj istniejący kontener i jego
konfigurację do momentu ustalenia obsługującej tożsamości.

Koordynator zbudowany z `d1068168` sprawdza po nadzorowanym wyłączeniu, który
kontener utrzymuje publiczną nazwę. Zwalnia on zweryfikowanego poprzednika po
jego pełnym identyfikatorze Docker przed uruchomieniem wybranego kontrolera.
Jeśli Docker utraci odpowiedź, odzyskiwanie monitoruje ten identyfikator przy
użyciu tego samego potwierdzenia wycofania. Inny kontener pod publiczną nazwą
blokuje operację. Ponowne sprawdzenie gotowej alokacji zachowuje czas, w którym
po raz pierwszy osiągnęła ona gotowość.

Podczas dopuszczania aktualizacji kontroler wstrzymuje nowe kopie zapasowe i może
anulować nieukończone próby wymienione w planie. Próba, która już się
zakończyła, jest obserwowana bez ponownego jej odtwarzania. Następnie kontroler
wymaga świeżego certyfikatu odzyskiwania oraz niezmienionej intencji restartu
przed zatrzymaniem jakiegokolwiek procesu. Nowa próba utworzenia kopii
zapasowej lub zmieniona aktywna rewizja wymagają ponownego przeglądu.
Obsługujący kontroler ogłasza `runtimeRestartAdmissionProtocol: 1` dla tego
kontraktu dopuszczenia.

Wstrzymanie przetrwa wymianę backendu: nowy kontroler odczytuje to samo natywne
potwierdzenie aktualizacji przed przywróceniem harmonogramów i dopuszczeniem
efektów kopii zapasowych. Zapisane harmonogramy zostają wznowione po utrwaleniu
statusu `accepted`, `rolled-back` lub `aborted`, nawet jeśli odpowiedź CLI
została utracona. W czasie wstrzymania pojedynczy obserwator o ograniczonym
zakresie sprawdza potwierdzenie ponownie po jednej sekundzie. Nigdy nie czyści
on nieznanych roszczeń kopii zapasowych ani nie nadpisuje harmonogramów
operatora. Polecenie `omnitron backup schedules` zgłasza wstrzymanie; jego pole
JSON `admission` zawiera skrót i fazę aktualizacji albo przyczynę `unconfirmed`,
jeśli dowód jest brakujący lub nieprawidłowy.

Jeśli dopuszczenie nie powiedzie się przed wyłączeniem, aktualizacja zwalnia
własne wstrzymanie i zapisuje status `aborted`; aplikacje działają dalej bez
restartu wycofującego. Utracone potwierdzenie zwolnienia pozostawia stan
`draining` w potwierdzeniu. Odzyskiwanie tej fazy zwalnia wyłącznie dopuszczenie
dla tego samego planu, bez zatrzymywania ani przywracania aplikacji. Polecenie
`omnitron backend status` nadal raportuje całą aktywność oraz blokady
odzyskiwania.

Backend wycofania musi również obsługiwać zweryfikowane uruchamianie stosu,
chyba że każdy stos ma już dokładnie taki sam zapisany przegląd zachowania
infrastruktury. Instalacja nowego kandydata nie dodaje tej możliwości do
poprzedniego środowiska uruchomieniowego. W przypadku starszej instalacji
najpierw sprawdź przejście obejmujące sam backend za pomocą
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Po przeglądzie i aktywacji tego przejścia ponownie przygotuj `local-sync`.
Krok obejmujący sam backend zachowuje właściciela oraz aplikacje; kolejny plan
lokalny obejmuje ich restart i zachowuje zaktualizowany backend na potrzeby
wycofania właściciela. Zobacz [przekazanie backendu](./backend-handoff.md),
aby poznać jego zakres i kontrakt odzyskiwania.

Programowe weryfikatory importują `verifyRuntimeArtifact`,
`inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`,
`runtimeArtifactDigest` lub `runtimeDigestRecord` z
`@omnitron-dev/omnitron/runtime-artifact`. Funkcja `inspectRuntimeArtifact`
zwraca sprawdzenie `assertUnchanged()` dla zweryfikowanej migawki systemu plików
(`RuntimeArtifact`) i przyjmuje opcjonalne wywołanie zwrotne `readDetails`,
wykonywane między weryfikacją skrótu a końcowym jednoprzebiegowym sprawdzeniem
świeżości. Zmieniona migawka unieważnia dowód; nie stanowi on trwałego
upoważnienia do wykonania ani aktywacji.

## Śledzenie wdrożenia {#trace-a-deployment}

Otwórz **Projects → Deployments** i wybierz docelowy stos. Dopasuj identyfikator wydania oraz odbiorcę do śledzonej operacji. Zakończony transfer potwierdza jedynie dostarczenie. Przed zamknięciem okna sprawdź uruchomienie oraz kondycję każdej generacji.

| Etap | Polecenie i dowód |
| --- | --- |
| Budowanie | `omnitron release plan-build <project> <stack>` zapisuje definicję Pipeline dla wybranego wystawcy oraz przypiętych commitów projektu i frameworka. Przejrzyj plik wyjściowy przed zapisaniem. |
| Inspekcja | `omnitron pipeline show <id>` odczytuje zapisaną definicję wraz z wartościami zmiennych środowiskowych. Traktuj wynik jako poufny. Dla pojedynczego uruchomienia użyj `omnitron pipeline status <runId>`. |
| Weryfikacja kopii odzyskiwania | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` weryfikuje zatrzymaną kopię PostgreSQL i MinIO na węzłach ujętych w rejestrze. |
| Próba migracji | `omnitron stack prepare-rehearsal <project> <stack> <release>` wykorzystuje przebieg weryfikacji fizycznej. Następnie `omnitron stack rehearse-migrations <project> <stack> <release>` uruchamia zweryfikowany rejestr aplikacji na tej prywatnej kopii. |
| Test powrotu po zapisach | `omnitron stack plan-recovery <project> <stack> <release>` tworzy definicję powiązaną z wydaniem powrotnym, commitem sondy oraz węzłem QA. Jej krok QA uruchamia `omnitron pipeline qualify-recovery` z przypiętym weryfikatorem i danymi wejściowymi. |
| Sprawdzenie dopuszczenia | `omnitron stack check-release <project> <stack> <release>` informuje, czy cel akceptuje dane wydanie. Przed zatrzymaniem czegokolwiek przejrzyj zgłoszone blokady. |

### Odzyskiwanie utraconej odpowiedzi {#recover-a-lost-reply}

Najpierw sprawdź pierwotny przebieg za pomocą `omnitron pipeline reconcile <runId>`. Uzgadnianie odczytuje potwierdzenia. Sam brak odpowiedzi nie pozwala stwierdzić, czy odbiorca już podjął działanie.

- Dla wybranego wydania **potwierdź działające generacje** za pomocą `omnitron stack confirm-start <project> <stack>`. Podaj pierwotny parametr `--release`, skrót `--manifest` oraz `--node-id`. Sprawdza to działające aplikacje bez uruchamiania kolejnej kopii.
- W przypadku pełnego zatrzymania **potwierdź pierwotną operację** za pomocą `omnitron stack confirm-stop <project> <stack>`. Dopasuj `--operation`, `--source-node` oraz `--source-host` do zweryfikowanego zatrzymania.
- W przypadku przerwanej aktualizacji lokalnej polecenie `omnitron runtime update resume-apps <digest> <project> <stack>` wyświetla podgląd aplikacji pominiętych po błędzie warunku wstępnego. Zweryfikuj proponowaną listę przed podaniem `--review`.

### Inspekcja przerwanej instalacji {#inspect-an-interrupted-installation}

W przypadku przerwania etapu pasywnego użyj `omnitron fleet rollout inspect-stage-fence <node>` z wykwalifikowanym inspektorem. Odpowiadające mu polecenie administratora systemu Linux to `omnitron service inspect-stage-fence`. Zachowaj obserwację i zweryfikuj dowody z hosta oraz ponownego uruchomienia przed użyciem `omnitron fleet rollout recover-stage-fence` lub jego lokalnego odpowiednika `omnitron service recover-stage-fence`.

Polecenie `omnitron service recover-installation` weryfikuje nieaktywny instalator i jego dzierżawę. Wycofuj wyłącznie zweryfikowaną dzierżawę na przyłączonej instancji. Wewnętrzny krok `omnitron fleet retain-bundles` stanowi element nadzorowanego procesu. Zachowaj jego potwierdzenie razem z przebiegiem.

## Cykl życia daemona {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Uruchamia daemona w tle. Automatycznie wykrywa plik
`omnitron.config.ts` w bieżącym katalogu roboczym lub dowolnym
katalogu nadrzędnym.

| Opcja                        | Działanie                                                                          |
| ---------------------------- | ---------------------------------------------------------------------------------- |
| `-c, --config <path>`        | Jawna ścieżka do pliku `omnitron.config.ts`                                        |
| `-p, --project <name>`       | Początkowa nazwa projektu (domyślnie: wykrywana automatycznie z CWD)               |
| `-f, --foreground`           | Uruchamia daemona podłączonego do terminala lub nadzorcy                           |
| `--no-infra`                 | Pomija aprowizację infrastruktury Docker                                           |
| `--no-watch`                 | Wyłącza obserwowanie plików w całym daemonie                                       |
| `--master`                   | Pierwsze uruchomienie: konfiguruje jako węzeł master w klastrze                    |
| `--slave [host:port]`        | Pierwsze uruchomienie: konfiguruje jako węzeł slave; opcjonalny adres węzła master |
| `--webapp` / `--no-webapp`   | Przełącza automatyczne uruchamianie interfejsu UI konsoli                          |

Uruchomienie na pierwszym planie przekazuje sterowanie do cyklu życia daemona, a nie do procedury zakończenia CLI. Po inicjalizacji proces nadal obsługuje żądania RPC; jego zamykaniem zajmuje się Titan. Jeśli daemon już działa, kolejne wywołanie `up --foreground` zgłasza ten stan i kończy działanie bez uruchamiania drugiego kontrolera.

### `omnitron down` {#omnitron-down}

Zatrzymuje daemona — łagodnie zatrzymuje każdy obsługiwany projekt, stos oraz
kontener infrastruktury należący do tej samodzielnej instalacji. Zwraca wyłącznie
wyjście tekstowe (odrzuca `--json` oraz `OMNITRON_OUTPUT=json` z kodem wyjścia `2`
przed uruchomieniem) i kończy z niezerowym kodem wyjścia, jeśli zatrzymanie się nie powiedzie lub nie można połączyć się z daemonem.

### `omnitron release preflight` {#omnitron-release-preflight}

Sprawdza dostępność narzędzi budujących, skonfigurowaną pojemność buildera, aktywne i zakolejkowane
zadania oraz obsługę publikacji w magazynie współdzielonym. Obsługuje `--json` dla bramek CI lub
potoków.

### `omnitron release builds [project]` {#omnitron-release-builds}

Wyświetla listę zadań budowania kontrolera, opcjonalnie ograniczoną do jednego projektu `[project]` z rejestru.
Obsługuje `--json` dla klientów agentowych lub CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Odczytuje pojedyncze zadanie budowania według identyfikatora, w tym jego bramki, postęp i ostatni błąd.
Przekaż `--follow`, aby obserwować przejścia między fazami do czasu zakończenia zadania; obsługuje
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Anuluje jedno zakolejkowane lub wykonywane zadanie budowania według identyfikatora bez zakłócania slotów zajętych przez
inne projekty. Obsługuje `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Odczytuje decyzję o dopuszczeniu wdrożenia dla lokalnego lub zdalnego stosu, używając tej
samej metody tylko do odczytu co okno dialogowe wdrożenia w Console. Obsługuje `--json` i
kończy działanie z niezerowym kodem wyjścia w przypadku odmowy.

| Opcja | Działanie |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: weryfikuje restart aplikacji na tym samym właścicielu i z zachowanymi kontenerami |
| `--add-application <name>` | Z opcją `--infrastructure preserve` weryfikuje dodanie jednej niezależnej aplikacji (bez zależności uruchomieniowych ani migracji) u odbiorcy obsługującego `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Z opcją `--infrastructure preserve` weryfikuje powrót z rozszerzenia o pojedynczą aplikację (wynikową weryfikację należy przekazać do `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Ponownie sprawdza dokładne przygotowane źródło zastępcze |
| `--recovery-release <id>` | Weryfikuje wydanie powrotne zakwalifikowane do zapisu na zmigrowanym schemacie |
| `--recovery-run <uuid>` | Natywny identyfikator uruchomienia kwalifikacyjnego dla wydania odzyskiwania |
| `--recovery-probe <commit>` | Pełny commit Git zakwalifikowanej sondy odzyskiwania aplikacji |
| `--first-write` | Sprawdza nadzorowane aplikacje i dopuszczenie pierwszego zapisu dla migracji addytywnej |
| `--verify-run <uuid>` | Ponownie odczytuje natywną zamkniętą kopię fizyczną podczas inspekcji pierwszego zapisu |

### `omnitron ping` {#omnitron-ping}

Sprawdza, czy daemon odpowiada na swoim gnieździe. Kod wyjścia `0` oznacza, że jest osiągalny;
kod niezerowy oznacza, że daemon jest wyłączony lub nieosiągalny. Zwraca wyłącznie wyjście tekstowe
(odrzuca `--json` oraz `OMNITRON_OUTPUT=json` z kodem wyjścia `2`; użyj
`omnitron --json status` lub `omnitron --json health` do ustrukturyzowanego sprawdzania
gotowości do pracy).

### `omnitron kill` {#omnitron-kill}

Wymusza zakończenie lokalnego procesu daemona, gdy `omnitron down` nie odpowiada. Nie
przeprowadza łagodnego wygaszania aplikacji; po użyciu należy sprawdzić działające procesy i potwierdzenia
właściciela.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Rejestruje procesy platformy w systemie operacyjnym. W trybie rezydentnym
właściciel (owner) utrzymuje działanie aplikacji, podczas gdy niezależny nadzorca (guardian) nadzoruje
backend. W trybie sprzężonym (coupled) daemon jest także właścicielem procesów aplikacji, więc jego
awaria może je przerwać. Nadzór systemu operacyjnego i nadzór aplikacji mają
oddzielne zakresy odpowiedzialności.

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron service install` | Rejestruje nadzór systemu operacyjnego; tryb rezydentny wymaga zatrzymanego backendu i właściciela |
| `omnitron service install --prepare` | Przygotowuje niezależne definicje usług właściciela/backendu bez zatrzymywania procesów |
| `omnitron service install --prepare --owner-runtime <sha256>` | Przygotowuje zainstalowaną wersję właściciela oddzielnie od wybranego nadzorcy/backendu |
| `omnitron service initialize-system-slave [review] [--check]` | Sprawdza (`--check`) lub inicjalizuje wyłącznie politykę rezydentnego węzła slave (`config.json` z `executionHost.enabled: true`) pustej instalacji systemu Linux, gdy zarówno menedżer systemd systemu, jak i użytkownika zgłaszają brak obu ról |
| `omnitron service publish-initial-system-plan [review] [--check]` | Sprawdza (`--check`) lub publikuje pierwszy prywatny rekord nadzoru rezydentnego (`supervision.json` oraz `execution/`) w pustej instalacji systemu Linux po wykonaniu `service install --scope system --prepare` |
| `omnitron service system-pair-initial <review\|install\|observe> --publication <base64url> [--review <digest>]` | Polecenie operatora root (w czystym środowisku bez `OMNITRON_HOME`, `NODE_OPTIONS` i `NODE_PATH`) do przeglądania, instalowania lub obserwowania pierwszej zatrzymanej pary jednostek `/etc/systemd/system`; kończy z kodem `1` przy stanie `partial` |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Dedykowane konto usługi systemu Linux publikuje swój sprawdzony rekord nadzoru i zachowuje poprzednika. |
| `omnitron service system-pair <action>` | Administrator hosta przegląda, instaluje lub uruchamia dedykowaną parę systemd. Instalacja i uruchomienie wymagają dokładnego przeglądu (review). |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Odczytuje oba zachowane podglądy środowiska uruchomieniowego w ramach dedykowanej tożsamości usługi systemu Linux. |
| `omnitron service system-transition <operation>` | Nadzoruje zweryfikowane przejście pary systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`, `retire`); `--recovery-review` przyjmuje skrót SHA-256 poprzedniego pliku `prepared.json` przy zastępowaniu niekompatybilnego, odrzuconego operatora bezpośredniego, a `--retention <hex>` steruje operacją `retire` w celu usunięcia zastąpionego środowiska uruchomieniowego po potwierdzonej aktualizacji na zimno (ukryte polecenie `omnitron service system-seal` pieczętuje niepotwierdzone przygotowanie bezpośrednie; ukryte `omnitron service system-revalidate` jednokrotnie odnawia lub obserwuje zapieczętowany wybór uruchomienia zachowanego stosu). |
| `omnitron service receiver-completion --request <base64url>` | Dokańcza nierozwiązaną instalację pasywnego odbiornika z zachowanego, zweryfikowanego źródła za pośrednictwem niezależnego inspektora bez ponawiania przesyłania. |
| `omnitron service receiver-retention --request <base64url>` | Wycofuje wyłącznie zweryfikowane duplikaty `source/` oraz `runtime.tgz` z wcześniejszego etapu pasywnego odbiornika po zwykłej instalacji następcy. |
| `omnitron service user-enrollment --request <input>` | Inspekcja rejestracji menedżera użytkownika systemu Linux tylko do odczytu (wymagane `--json`; nie wystawia wyzwania dzierżawy ani nie wprowadza zmian). |
| `omnitron service user-operator <operation> --review <digest>` | Odbiera lub sprawdza zakwalifikowanego, nieaktywnego operatora menedżera użytkownika systemu Linux (`inbox`, `place`, `inspect`) w ramach aktywnej dzierżawy Fleet. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Przygotowuje propozycję menedżera użytkownika systemu Linux w ramach aktywnej dzierżawy Fleet bez wprowadzania jakichkolwiek zmian. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Wiąże zweryfikowanego operatora i plan użytkownika Fleet na przyłączonym hoście (lub sprawdza zachowane zatwierdzenie). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Wykonuje jednokrotnie (`execute`) lub obserwuje (`observe`) dokładnie zatwierdzone polecenie menedżera użytkownika w ramach aktywnej dzierżawy Fleet (ukryte polecenie `omnitron service user-pair-maintenance --selector <hex>` obsługuje zweryfikowane wstrzymania bramy; ukryte `omnitron service user-pair-retention --request <hex>` wycofuje zastąpione środowisko uruchomieniowe w zakresie użytkownika systemu Linux po potwierdzonej aktualizacji na zimno). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Sprawdza lub odzyskuje starszą barierę pasywnego przygotowania (staging fence) podczas przejścia dostarczania systemu Linux |
| `omnitron service recover-installation` | Sprawdza lub odzyskuje przerwaną instalację usługi systemu operacyjnego |
| `omnitron service uninstall` | Zatrzymuje nadzorowanego daemona i usuwa usługę |
| `omnitron service status` | Informuje, czy system operacyjny sprawuje nadzór oraz co raportuje |

Przygotowanie domyślnie przypisuje obie role do wybranego zapieczętowanego środowiska uruchomieniowego. `--owner-runtime`
wybiera innego, już zainstalowanego i zweryfikowanego właściciela według jego pełnego skrótu SHA-256. Jego natywny
plik wykonywalny i zadeklarowane możliwości muszą spełniać wymagania wybranego backendu. Po zweryfikowanym
zatrzymaniu zainstaluj z tym samym skrótem właściciela, wybranym skrótem backendu oraz zakresem usługi.
Powtórz `service install --prepare` przy zatrzymanych usługach, aby zweryfikować różne
zainstalowane role. Zapisany plan musi nadal należeć do tej samej instancji, katalogu
wykonawczego, zakresu i natywnych usług; jego zweryfikowane środowisko prywatne jest zachowywane
dokładnie, w tym sekrety nieobecne w bieżącej powłoce. Nieprawidłowe zapisane rekordy
odrzucają przygotowanie. Instalacja zachowuje ścisłe dopasowanie ról pod blokadą operacji
środowiska uruchomieniowego oraz wymaga zatrzymanych procesów i wyciszonych usług natywnych; sam
brak identyfikatora PID nie wystarcza. Nie zatrzymuje usług, nie wybiera rozwiązania zapasowego ani
nie aktualizuje automatycznie możliwości starego właściciela. Aktualizacje samego backendu używają polecenia `backend upgrade` i zachowują
bieżącego właściciela.

| Platforma | Zakres (`--scope user\|system`) | Co jest zapisywane |
| --------- | ------------------------------- | ------------------ |
| macOS | `user` (domyślnie dla węzła master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` w trybie rezydentnym) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` w trybie rezydentnym) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` w trybie rezydentnym) |
| Linux | `system` (domyślnie dla węzła slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` w trybie rezydentnym) |

**Restarty następują wyłącznie po awarii**, więc `up` i `down` zachowują swoje dotychczasowe
znaczenie. Łagodne `omnitron down` kończy z kodem 0 i pozostawia usługę wyłączoną;
awaria lub sygnał `SIGKILL` kończą proces nieprawidłowo i powodują jego ponowne uruchomienie
(`KeepAlive={SuccessfulExit:false}` w launchd, `Restart=on-failure`
w systemd). Zainstalowanie usługi nie odbiera możliwości użycia `down`.

W trybie sprzężonym nadzorca uruchamia ten sam plik `daemon-entry.js`, który rozwidla `omnitron up`
— jedna ścieżka kodu daemona z dwoma mechanizmami uruchamiania — a ten punkt wejścia
utrzymuje strażnika PID pojedynczej instancji, więc oba procesy nigdy nie mogą związać się
jednocześnie.

## SDK programistyczne {#development-sdk}

Od wersji Omnitron 0.4.9 uruchomienie lub ponowne uruchomienie aplikacji źródłowej odświeża
przed startem jej istniejące konteksty esbuild. Naprawiona instalacja pakietu jest
ponownie rozwiązywana, nawet jeśli pliki źródłowe aplikacji nie uległy zmianie. CLI i RPC
zgłaszają powodzenie wyłącznie dla aplikacji potwierdzonych jako działające online; przed ponowną próbą sprawdź nieudane lub będące w toku uruchomienie.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron sdk init` | Przygotowuje hook pnpm obszaru roboczego konsumenta oraz plik blokady dystrybucji |
| `omnitron sdk dev [checkout]` | Wybiera lokalne SDK i monitoruje jego zmiany; `--stack <name>` włącza odświeżanie monitorowanych aplikacji lokalnych; `--reuse-only <digest>` ponownie wykorzystuje zweryfikowaną kompilację bez ponownego budowania |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Buduje SDK, uruchamia zatrzymane lokalne drzewo robocze na zweryfikowanej infrastrukturze i kontynuuje monitorowanie. Dodaj `--no-watch`, aby wykonać pojedyncze uruchomienie. |
| `omnitron sdk status [--stack <name>] [--explain]` | Weryfikuje importy i wyświetla aktywne źródło. Dla stosu porównuje jego artefakty wyjściowe SDK oraz bieżące generacje właściciela z zapisanymi potwierdzeniami odświeżenia. `--explain` wykonuje diagnostykę offline lokalnych metadanych rejestru, rewizji/drzewa kopii roboczej, pliku blokady/danych wejściowych, rozwiązanych wersji SDK oraz `previous.identity` (`device-changed-without-uuid`; nowe potwierdzenia w systemie macOS wiążą UUID woluminu APFS + inode) bez kontaktowania się z właścicielem (`admission: "not-checked"`). Obsługuje globalną flagę `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Potwierdza jedno nowe uruchomienie `preserve` (lub zmianę ograniczoną do zadeklarowanych `staticCheckoutFiles`) na niezmienionym, zaakceptowanym SDK z rejestru bez ingerencji w inne stosy. Akceptuje pełne identyfikatory commitów konsumenta w formacie SHA-1 (40 znaków szesnastkowych) lub SHA-256 (64 znaki szesnastkowe) pisane małymi literami, zgodne z formatem obiektów repozytorium. |
| `omnitron sdk prepare [checkout] --check` | Sprawdza, czy kolejny wybór deweloperski wymaga migawki odzyskiwania. Pomiń `--check`, aby zachować ją podczas gdy konsumenci obsługują ruch. |
| `omnitron sdk reconcile --stack <name> --check` | Sprawdza zapisane uruchomienie SDK względem właściciela. Pomiń `--check`, aby potwierdzić zaakceptowane uruchomienie. |
| `omnitron sdk adopt --stack <name> --check` | Gdy konsumenci są zatrzymani, weryfikuje bieżące pliki. `--review <digest>` akceptuje zweryfikowany stan i zachowuje wcześniejszą niepewną próbę w historii. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Przywraca lub przygotowuje zweryfikowane przejście na zamrożone SDK z rejestru z jawnymi artefaktami wycofania (weryfikując pełne identyfikatory obiektów konsumenta SHA-1/SHA-256; przy pierwszym przejściu bez wcześniejszego potwierdzenia SDK może zachować jedną dokładną zatwierdzoną łatkę `@omnitron-dev/prism` do wycofania w `plan.before.rollbackPatch`; ustaw `OMNITRON_SDK_INSPECTION_PNPM` na bezwzględną ścieżkę pliku binarnego pnpm podczas inspekcji równorzędnego projektu lokalnego przypinającego inną wersję pnpm) |
| `omnitron sdk vendored` | Przywraca zatwierdzone archiwa SDK i weryfikuje integralność ich pliku blokady, zainstalowanych plików oraz pakietów przechodnich |
| `omnitron sdk recover [--stack <name>]` | Przywraca zachowane bajty SDK i powiązania zależności bez ponownego budowania ani instalowania |

Każde polecenie akceptuje `--project-dir <path>`. Wybór deweloperski ma charakter lokalny dla danej maszyny.
Mechanizm obserwujący działa na pierwszym planie w `sdk dev`; zapisanie wyboru nie
uruchamia obserwatora w tle. Pozostaw to polecenie uruchomione lub wznów je po zakończeniu.

Polecenie `recover` wymaga zachowanego przejścia ze zweryfikowaną własnością plików oraz zatrzymanych
aplikacji źródłowych. Z opcją `--stack` sprawdza również wskazany stos lokalny. Odmawia
nadpisania niepowiązanych zmian lub artefaktów wyjściowych, których własność nie została zapisana
przed przerwanym budowaniem lub instalacją. Odzyskiwanie przywraca bajty i powiązania; nie
uruchamia ponownie aplikacji ani nie poświadcza ich gotowości. Przed wznowieniem pracy sprawdź `sdk status`
oraz zweryfikowany stan stosu.

Od wersji Omnitron 0.4.9 polecenie `sdk status` weryfikuje również bieżące dane wejściowe
kompilacji Turbo, natywnego producenta Node oraz skróty wyjściowe. Zgłasza aktualną kompilację wyłącznie
wtedy, gdy pasują one do zapisanego punktu kontrolnego kompilacji. Zmienione źródła lub zależności,
niekompletna kompilacja lub starszy punkt kontrolny wymagają ponownego zbudowania za pomocą `sdk dev`; inspekcja
nigdy nie instaluje, nie buduje ani nie uruchamia ponownie aplikacji.

W przypadku stosu działającego na potwierdzonej instalacji SDK z rejestru polecenie `sdk status --stack`
weryfikuje również nowe generacje aplikacji utworzone przez łańcuch zaakceptowanych
aktualizacji środowiska uruchomieniowego `local-sync` (wykorzystując punkt bazowy `registrySdk` tylko do odczytu
dołączony przez `runtime update prepare`, gdy dowiązana ścieżka `registeredPath` wskazuje na
jej fizyczny katalog `root`, a obsługujące generacje, identyfikator właściciela, zachowany identyfikator zatrzymania oraz
inwentarz są spójne na etapach prepare, admit, restore i accept). `registrySdk` stanowi
wyłącznie dowód bazowy dla `sdk status --stack` — nigdy nie modyfikuje potwierdzeń instalacji
ani nie autoryzuje wyboru SDK, odzyskiwania, uzgadniania czy migracji, oraz
nie może zostać wystawiony przez przerwany plan, wycofanie, zwykłe zatrzymanie/uruchomienie,
`preservationRenewal` ani zmienioną kopię roboczą. Podczas zachowywania SDK wiersze postępu
raportują ukończone zwykłe pliki, dowiązania symboliczne oraz logiczne MiB nie częściej niż raz
na 2 sekundy (oraz raz na etapie `verify`). Błędy weryfikacji uruchomienia emitują ustrukturyzowaną
diagnostykę `[<code>]` (`native-probe-failed`, `infrastructure.preservation-blocked`,
`infrastructure-review-changed`, `infrastructure-review-unavailable`,
`infrastructure-review-invalid`, `infrastructure-review-required`), a weryfikacja kopii roboczej
wskazuje nazwę objętego `<project>/<stack>`, odróżniając jednocześnie
`SDK consumer` od `SDK rollback checkout (--previous)` oraz niezatwierdzone zmiany
od niedopasowanego commita `scopedReview`.

Obserwacja SDK wykorzystuje Xec Loader do monitorowania systemu plików. Od wersji Omnitron 0.4.9 monitorowane katalogi i pliki współdzielone podążają za grafem zadań Turbo; dane wejściowe Turbo decydują o tym, czy zmiana wymaga kompilacji. Deklaruj dane wejściowe kompilacji w Turbo, w tym generatory i współdzieloną konfigurację. Nieobsługiwane lub nieograniczone katalogi główne obserwacji powodują jawny błąd. Zapisy atomowe są wykrywane, zmiany są scalane, a edycje dokonane w trakcie budowania są przetwarzane po jego zakończeniu. Wygenerowane artefakty wyjściowe i zainstalowane zależności nie wywołują pętli ponownego budowania. Anulowanie zamyka obserwatory i czeka na ustabilizowanie aktywnej kompilacji.
Zobacz [lokalne tworzenie SDK i wdrożenia z rejestru](./releases.md#local-sdk-development-and-registry-deployments).

## Zarządzanie projektami {#project-management}

*Projekt* to jedno repozytorium zawierające wiele nazwanych stosów. Zarejestruj repozytorium
jednokrotnie; konfiguracje w podkatalogach dostarczają stosy do tego właściciela. Zobacz
[projekty i stosy](./projects.md), aby poznać szczegóły kompozycji i bezpiecznej konsolidacji.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron project add <name> <path>` | Rejestruje repozytorium jednokrotnie |
| `omnitron project configuration list <project>` | Wyświetla listę posiadanych źródeł konfiguracji |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importuje każdy stos źródłowy; opcjonalna flaga `--registration` zachowuje starszą przestrzeń nazw |
| `omnitron project configuration detach <project> <name>` | Przywraca zaimportowane źródło jako samodzielną rejestrację bez ponownego uruchamiania aplikacji |
| `omnitron project topology` (opcjonalny projekt, `--stack <name>`) | Skonfigurowane zależności i ostrzeżenia dotyczące pokrycia; obsługuje globalną flagę `--json` |
| `omnitron project list` (alias `proj list`) | Wyświetla listę zarejestrowanych projektów |
| `omnitron project remove <name>` | Wyrejestrowuje projekt (nie usuwa plików) |
| `omnitron project scan` | Skanuje inicjalizacje aplikacji i raportuje ich wymagania dotyczące infrastruktury |

Aliasy: `omnitron proj` działa tak samo jak `omnitron project`.

## Zarządzanie stosami {#stack-management}

*Stos* to nazwane środowisko w ramach projektu (typowe
wartości: `dev`, `staging`, `prod`). Stosy zawężają wdrożenia oraz
infrastrukturę do podzbioru aplikacji projektu.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Wszystkie stosy we wszystkich projektach (filtrowanie za pomocą `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tworzy nowy stos (`-t, --type local\|remote\|cluster`, domyślnie `local`; `-a, --apps` nazwy oddzielone przecinkami lub `all`, domyślnie `all`) |
| `omnitron stack delete <project> <stack>` | Usuwa stos |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status poszczególnych aplikacji w stosie (oraz opcjonalne oczekiwanie na potwierdzenie zdalnego wdrożenia) |
| `omnitron stack progress <project> [stack]` | Najnowsza obserwacja zdalnego transferu dla stosu, węzła i aplikacji, wraz z identyfikatorem operacji oraz ewentualnym identyfikatorem wydania |
| `omnitron stack diagnose <project> <stack>` | Sprawdzenie wymagań wstępnych w trybie tylko do odczytu oraz planowanych zmian przed uruchomieniem |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Podgląd lub potwierdzenie przez administratora [obserwacji zachowanych kontenerów](#revalidate-local) (`--checkout-restart` stanowi pomost dla poprzedniego lokalnego backendu sprzed wprowadzenia odzyskiwania po restarcie bramy dla kopii roboczej). Pozostawia aplikacje zatrzymane lub uruchomione w stanie, w jakim zostały zastane. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Podgląd lub potwierdzenie przez administratora [przeładowania modułu Lua lokalnej bramy](#reload-local-gateway) na działającym lokalnym stosie z drzewa roboczego z zachowanymi kontenerami (`--revalidate` weryfikuje stan po restarcie Dockera). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Przegląd zmiany lokalnej bramy po zimnym starcie bez uruchamiania aplikacji.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Pobiera brakujące wydanie z magazynu określonego w konfiguracji, sprawdza dopuszczenie celu i przygotowuje archiwa na lokalnym lub zdalnym stosie |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Uruchamia stos. Jawnie podane wydanie staje się trwałym wyborem lokalnym, z którego korzystają kolejne uruchomienia. Z opcją `--infrastructure preserve` flagi `--add-application` / `--return-expansion` stosują lub cofają rozszerzenie o pojedynczą aplikację. |
| `omnitron stack start <project> <stack> --working-tree [--infrastructure preserve --review <digest> --wait-healthy <1-3600>]` | Uruchamia zatrzymany stos lokalny ze źródła figurującego w rejestrze i czyści wybór wydania. Stosy obsługujące wyłącznie wydania odrzucają tę opcję. Po potwierdzonym zatrzymaniu z `--keep-infrastructure` przekazanie `--infrastructure preserve --review <digest> --wait-healthy <seconds>` oczekuje na dwie odrębne obserwacje prawidłowej kondycji tych samych potwierdzonych generacji procesów (`stopOperationId` oraz `infrastructureReview` w wyjściu `--json`; niezgodne z `--dry-run`, `--release`, `--prepared`, `--reinstall`, `--allow-dirty` i `--deployment-review`). W razie utraty odpowiedzi lub przekroczenia limitu czasu sprawdź `omnitron stack status <project> <stack> --json` przed podjęciem kolejnego działania. |
| `omnitron stack resume <project> <stack>` | Wznawia zachowane wydanie na węzłach po potwierdzonym zatrzymaniu klastra. Częściowe lub niepotwierdzone wyniki kończą się kodem wyjścia różnym od zera. Sprawdź każdy węzeł w wyjściu `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Sprawdź każdy cel za pomocą `--dry-run`. Domyślne zachowanie zatrzymuje aplikacje i kontenery, zachowując wolumeny. Dodaj `--keep-infrastructure`, aby zatrzymać aplikacje przy jednoczesnym zachowaniu kontenerów i ich własności. Do wykonania użyj tego samego trybu oraz skrótu. |
| `omnitron stack runtime <project> <stack>` | Wyświetla szczegóły środowiska uruchomieniowego (kontenery, porty) |

Konserwacyjne zatrzymanie samych aplikacji wyłącza również automatyczne
wznawianie aplikacji i zachowuje wybrane wydanie. Restart backendu ani
właściciela nie uruchamia go ponownie; należy jawnie użyć `stack start`. Oba
tryby zatrzymania współdzielą te same uprawnienia, przegląd, barierę wykonania
oraz potwierdzenia dla poszczególnych węzłów. Starszy węzeł zdalny, który nie
potrafi potwierdzić zachowania stanu, blokuje przygotowanie zamiast otrzymywać
destrukcyjne rozwiązanie awaryjne. Zobacz
[potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops).

### Po lokalnym restarcie Dockera {#revalidate-local}

Jeśli te same kontenery ponownie działają prawidłowo, ale ich obserwowana
generacja uległa zmianie, administrator może zweryfikować dowody w działającym
backendzie. Wymaga to lokalnego stosu figurującego w rejestrze, który jest
właścicielem swojej infrastruktury, zachowanej alokacji oraz istniejącego
zatwierdzenia uruchomienia w trybie zachowania.

```bash
omnitron --json stack revalidate sample dev
```

Porównaj w podglądzie projekt, stos, identyfikatory kontenerów oraz zmiany.
Sprawdź `data.launch`, zanim zdecydujesz o potwierdzeniu.

| Co się zmieniło? | `data.launch` | Skutek potwierdzenia |
| --- | --- | --- |
| Zatwierdzenie nadal pasuje | `unchanged` | Zapisane zatwierdzenie uruchomienia pozostaje aktualne. |
| Różni się wyłącznie natywna obserwacja | `renew` | Omnitron odnawia zatwierdzenie na podstawie tej obserwacji. |
| Poprzedniego uruchomienia nie można odtworzyć na podstawie nowych dowodów | `separate-review-required` | Monitorowanie otrzymuje nową obserwację. Zapisane uruchomienie pozostaje bez zmian. |

Jeśli uruchomienie wymaga osobnego przeglądu, sprawdź je poleceniem
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Aby potwierdzić, przekaż dokładną wartość `data.digest` do polecenia
`omnitron stack revalidate sample dev --review <digest>`. Powoduje to ponowne
sprawdzenie kontenerów. Zastąpienie kontenera albo zmiana właściciela,
konfiguracji lub powiązania ruchu przychodzącego blokuje potwierdzenie. Żaden
z tych kroków nie uruchamia aplikacji, nie udostępnia kontenerów, nie wybiera
wydania ani nie wykonuje migracji.

### Przeładowanie lokalnego modułu Lua bramy {#reload-local-gateway}

Na działającym, niezależnie posiadanym lokalnym stosie z drzewa roboczego
z zachowanym kontenerem bramy administrator może przejrzeć i przeładować
pojedynczy istniejący plik `lua/*.lua` (tryb `0644`) zmieniony między dwoma
różnymi 40-znakowymi commitami Git bez zatrzymywania aplikacji ani zastępowania
kontenera.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Podgląd odczytuje oba commity z lokalnych obiektów Git, weryfikuje, czy HEAD,
indeks Git oraz aktywne zamontowane pliki są zgodne z `--to`, waliduje cztery
montowania bramy w trybie tylko do odczytu (`nginx.conf`, `docker-entrypoint.sh`,
`maintenance.html`, `lua`) i zwraca `operation: "reload"` (lub `"adopt"`, gdy
wcześniej potwierdzone przeładowanie oczekuje jedynie na uzgodnienie przez
monitor) wraz z 64-znakowym skrótem SHA-256 w polu `digest`. Potwierdź za pomocą
`--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Przeładowanie testuje konfigurację OpenResty, zapisuje prywatne potwierdzenie
intencji w `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, wysyła
jeden sygnał `HUP`, oczekuje na procesy robocze zastępujące poprzednie pod tym
samym procesem głównym i odnawia zapisane zatwierdzenie uruchomienia tylko wtedy,
gdy `launch` ma wartość `renew`. Jeśli podczas potwierdzania potwierdzenie RPC
zostanie utracone, CLI kończy działanie kodem wyjścia różnym od zera
z `outcome: "unknown"` i nie ponawia próby automatycznie; przed podjęciem
kolejnego działania sprawdź stos i ponownie uruchom podgląd.

W przypadku wyłączonego stosu lokalnego użyj `--retained-stop <uuid>` z bieżącym
ukończonym zatrzymaniem `--keep-infrastructure` (zimne zatrzymanie bramy, przy
którym nie działa żaden aktywny monitor infrastruktury, ustawia
`coldGateway: true` w `stack stop --keep-infrastructure --dry-run` i wymaga
niezależnego potwierdzenia inwentarza oraz jawnego `--review <digest>`,
zapisując `retainedGatewaySha256`). Flagi `--revalidate` i `--retained-stop`
wzajemnie się wykluczają, a `--retained-stop` musi być identyfikatorem UUID v4
zapisanym małymi literami. Sprawdź każdy zachowany identyfikator kontenera, czas
uruchomienia i skrót Lua. Dodając `--review <digest>`, zachowaj te same commity
oraz UUID zatrzymania. Podgląd i potwierdzenie zwracają `savedStart: null` oraz
`launch: "separate-review-required"`. Aplikacje pozostają zatrzymane.
Potwierdzenie bramy nie autoryzuje SDK, kopii zapasowej ani migracji bazy danych.

### Ponowne uruchomienie z zachowaną infrastrukturą {#restart-with-preserved-infrastructure}

Gdy wydanie jest zachowane, przed wykonaniem sprawdź uruchomienie w trybie
zachowania:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Po przejrzanym zatrzymaniu użyj zwróconego skrótu dokładnie dla tego uruchomienia:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Uruchomienie w trybie zachowania ponownie sprawdza dopuszczenie wydania oraz
natywne dowody infrastruktury. Pomija udostępnianie, konfigurację początkową,
migracje, przesyłanie plików statycznych i przygotowanie środowiska; niezgodność
odrzuca uruchomienie. Zmiana środowiska uruchomieniowego lub ścieżki instalacji
może unieważnić wcześniejszy skrót, wymagając nowego przeglądu.

Polecenie `stack stop --keep-infrastructure` trwale wybiera politykę zachowania.
Zwykłe uruchomienie lub autostart nie może po cichu zastąpić jej uzgadnianiem.
Jawne `--infrastructure reconcile` jest osobno przeglądaną operacją
udostępniania, konfiguracji i migracji. Zobacz
[własność infrastruktury](./infrastructure.md#infrastructure-ownership), aby
poznać granicę odpowiedzialności.

Przed pierwszym uruchomieniem lub po zmianie środowiska:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Ten sam raport jest widoczny w Console w sekcji **Stacks → Diagnose**. Format JSON
zawiera pola `checkedAt`, `durationMs`, `status`, ustrukturyzowane `checks` oraz
jawny zakres `deferred`. Kod wyjścia `0` oznacza zaliczenie sprawdzeń wymagań
wstępnych, ewentualnie z planowanym utworzeniem lub pobraniem zasobów; `1`
oznacza wykrycie blokerów; `2` oznacza niekompletne dowody lub niepowodzenie
żądania. Pomyślne sprawdzenie wymagań wstępnych nie poświadcza poprawności
migracji bazy danych ani uruchomienia aplikacji. Nie jest wykonywane żadne
udostępnianie ani migracja.

Lokalne sprawdzenia Dockera obejmują zadeklarowaną własność kontenerów, zmiany
specyfikacji, kondycję, dostępność obrazów i nazwanych wolumenów, montowania
typu bind oraz konflikty portów hosta. Sprawdzenia zdalnego hosta docelowego
pozostają jawnie niekompletne; `infra inspect` oraz `node check` dostarczają
uzupełniających dowodów. Konfiguracja projektu to konfiguracja załadowana przez
demona; przeładuj ją po edycji plików konfiguracyjnych projektu.

### Przeniesienie zatrzymanego stosu na zweryfikowany węzeł {#move-a-stopped-stack}

| Polecenie | Co ustala |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Zapisuje przenośne deklaracje wdrożenia na zakwalifikowanej maszynie budującej. |
| `omnitron stack review-host-bindings <project> <stack>` | Odczytuje publiczną konfigurację hosta oraz skróty jednostek dla wydania i odbiorcy. |
| `omnitron host-config attest <profile>` oraz `omnitron host-config receive <ticket>` | Poświadcza zainstalowaną prywatną konfigurację i autoryzuje krótkotrwałą pasywną instalację na odbiorcy z systemem Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instaluje zweryfikowane konfiguracje hosta z użyciem biletu odbiorcy. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Weryfikuje wydane subadresy sieci głównej Monero względem portfela przy użyciu odcisków z solą odczytywanych ze standardowego wejścia. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Weryfikuje wydanie oraz odbiorcę zatrzymanego stosu. Przekazanie zwróconego skrótu do `--review` zapisuje to rozmieszczenie (potwierdzaj uruchomienia za pomocą `stack confirm-start --journal-run <ids...>`). |

Decyzja o rozmieszczeniu wskazuje miejsce docelowe. Po uruchomieniu zweryfikuj kondycję środowiska uruchomieniowego oraz dane aplikacji. [Cykl życia wydania](./releases.md)

## Cykl życia aplikacji {#app-lifecycle}

`omnitron watch` steruje obserwowaniem źródeł dla jednej aplikacji. Użyj `omnitron watch status <app>`, aby sprawdzić jej wpis w rejestrze (wypisuje `Source build <state> · attempt <N> · accepted <N|none>`, jeśli jest obecny), `omnitron watch suspend <app>`, aby wstrzymać obserwację podczas działania procesu, oraz `omnitron watch resume <app> <receipt>`, aby przywrócić ten wpis dla przyszłych zmian.

Polecenia te przyjmują argument `[app]`. Bez podania aplikacji
działają na **wszystkich** nadzorowanych aplikacjach.

`start`, `stop` oraz `restart` generują wyłącznie wyjście tekstowe i odrzucają flagę `--json` oraz
zmienną `OMNITRON_OUTPUT=json` przed rozpoczęciem działania. Użyj `omnitron list --json`,
aby uzyskać ustrukturyzowany odczyt wynikowego stanu aplikacji.

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron start [app]` | Uruchamia wskazaną aplikację za pośrednictwem działającego demona. Uruchomienie całej floty może także uruchomić zatrzymanego demona. |
| `omnitron stop [app] [-f]` | Zatrzymuje wybrane aplikacje. Przekaż `--force`, aby wymusić zatrzymanie. |
| `omnitron restart [app]` | Zatrzymanie + uruchomienie |
| `omnitron reload [app]` | Przeładowuje sekwencyjnie nadzorowane procesy potomne dla wskazanej aplikacji bootstrap, zatrzymując operację przy pierwszym błędzie procesu potomnego, zmianie tożsamości lub 30-sekundowym limicie czasu sprawdzania kondycji. Aplikacje klasyczne wykonują restart. Obecne polecenie zbiorcze wywołuje pełny restart. |

Użyj pełnej nazwy aplikacji, takiej jak `omnitron start project/test/api` lub `omnitron stop project/test/api`, aby ograniczyć żądanie do jednej grupy procesów. Istniejąca aplikacja korzysta ze swojej zapisanej w rejestrze definicji uruchomienia, również po przeładowaniu projektu. Krótka nazwa współdzielona przez dwa stosy wymaga od operatora wskazania pełnej nazwy. Gdy brakuje uchwytu w rejestrze, `start` i `restart` akceptują deklarację z pasującego projektu i stosu. Jeśli uruchomienie wskazanej aplikacji nie może połączyć się z demonem, kończy się błędem. Uruchomienie demona poleceniem `omnitron up` może również uruchomić skonfigurowane stosy. Użyj `omnitron stop all`, aby objąć operacją każdą nadzorowaną aplikację. Operacje te wymagają responsywnego demona. Zawsze potwierdź zaobserwowany stan aplikacji poleceniem `omnitron list --json` po komunikacie o niedostępności demona lub zerwanym połączeniu, zamiast ponawiać próbę na ślepo. Użyj `omnitron down`, aby jawnie wyłączyć demona.

Wskazane polecenie `stop` steruje bieżącą grupą procesów; **nie** utrwala ono
wykluczenia aplikacji w włączonym stosie. Późniejsze uruchomienie stosu lub odtwarzanie po rozruchu
może ponownie uruchomić tę aplikację. Nie traktuj potwierdzenia pomyślnego zatrzymania jako
gwarancji, że port lub tożsamość obciążenia pozostaną dostępne dla procesu zastępczego.
`stack stop` zapisuje trwałą intencję dla **całego stosu**; nie zastępuje to
wykluczenia jednej aplikacji, podczas gdy jej siostrzane aplikacje pozostają aktywne.
[Kontrakt właściciela o ograniczonym zakresie](./backend-handoff.md#owner-compatibility) zapewnia
niskopoziomową barierę izolacyjną, jednak publiczny cykl życia pojedynczej aplikacji nie udostępnia jeszcze
tej gwarancji.

## Informacje {#information}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron list` (alias `ls`) | Jeden wiersz na aplikację, a następnie po jednym na proces z topologii |
| `omnitron status` | Ogólny przegląd demona (aplikacje, czas pracy, lider, infrastruktura) |
| `omnitron config [--json]` | Wypisuje rozwiązaną konfigurację ekosystemu |
| `omnitron init [--force]` | Zapisuje szablon startowy w bieżącym katalogu. Nadpisanie istniejącej konfiguracji wymaga potwierdzenia lub jawnej flagi `--force`. |
| `omnitron init --existing --check` | Wyświetla podgląd deklaracji frameworków i konfiguracji dla istniejącego pakietu lub przestrzeni roboczej. |
| `omnitron init --existing` | Zapisuje pustą konfigurację aplikacji i stosu na potrzeby rejestracji. |

Anulowanie monitu o nadpisanie klawiszami Ctrl+C zachowuje istniejącą konfigurację i kończy działanie z kodem wyjścia `130`. Nieinteraktywne zastąpienie wymaga flagi `--force`. Od wersji Omnitron 0.4.15 flagi `--automation`, `--database` oraz `--service` wybierają niezależne możliwości dla nowego [szablonu startowego projektu](./projects.md#choose-a-project). W przypadku istniejących przestrzeni roboczych postępuj zgodnie z [przewodnikiem rejestracji](./projects.md#bring-an-existing-project).

**Odczytywanie wierszy potomnych w `omnitron list`.** Każdy wcięty wiersz to
jeden wpis topologii procesów aplikacji, a dwie z jego kolumn przekazują
informację, której nie wyraża pojedyncza liczba.

Wpis puli — deklarujący `instances > 1` — uruchamia kilka
procesów, a wiersz wypisuje jeden z ich identyfikatorów PID, więc wyświetla też
bieżącą liczbę aktywnych workerów: `transform (worker) ×2`. Gdy ta liczba
odbiega od wartości zadeklarowanej w topologii, jest pokazywana jako `×1/2` na
żółto; `doctor` zgłasza tę samą rozbieżność jako wykryty problem.

Kolumna `RST` pokazuje `-`, a nie `0`, gdy nic nie zlicza restartów dla danego wiersza.
Nadzorca utrzymuje licznik restartów dla każdego procesu potomnego, a pula nie jest
procesem potomnym nadzorcy, więc dla wiersza puli uczciwą informacją jest to, że nie są one
śledzone. Wartość `0` sprawiłaby, że „nigdy nie zrestartowano” i „niezliczane”
wyglądałyby identycznie.

`UPTIME` to czas działania procesu, którego PID widnieje w wierszu —
a nie całej aplikacji. Proces potomny, który zrestartował się godzinę temu w ramach aplikacji
działającej od tygodnia, wykaże jedną godzinę.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Polecenie korzysta z tych samych ograniczonych kolektorów co widok **System** w Konsoli. Wskazany węzeł jest odpytywany za pośrednictwem uwierzytelnionej sieci mesh. Wyjście JSON zawiera cel, czasy zbierania danych, kompletność oraz pełną migawkę. Sprawdź `snapshot.unanswered` pod kątem błędów poszczególnych kolektorów. Kod wyjścia 1 oznacza odczyt niedostępny, nieaktualny lub częściowy albo zegar hosta wysunięty zbyt daleko w przyszłość. JSON nadal zawiera wszystkie pomyślnie zebrane pomiary.

Uruchomienie stosu również udostępnia swój wynik w formacie JSON. Wartość `outcome: "confirmed"` wymaga działającego stosu, obecności każdej zgłoszonej aplikacji w trybie online oraz braku brakującej infrastruktury lub węzłów. Odpowiedź częściowa zawiera zasoby objęte problemem i ustawia kod wyjścia 1. Przekroczenie limitu czasu warstwy transportowej pozostawia wynik niepotwierdzonym. Przed ponowieniem żądania sprawdź stan stosu oraz historię wdrożeń.

## Monitorowanie {#monitoring}

Tryb rezydentny wykorzystuje niezależne usługi właściciela oraz strażnika backendu. Zobacz [wymianę backendu](./backend-handoff.md#independent-os-supervision), aby poznać szczegóły przygotowania, odzyskiwania po awarii, zakresu systemowego oraz granic awarii właściciela.

### `omnitron logs [app]` {#omnitron-logs-app}

Śledzenie logów na żywo. Pomiń `[app]`, aby odczytać własny dziennik demona.

| Opcja | Działanie |
| ----- | --------- |
| `-f, --follow` | Strumieniuje nowe wpisy |
| `-n, --lines <N>` | Wyświetla ostatnie N wpisów (domyślnie `50`) |
| `-l, --level <lvl>` | Minimalny poziom ważności dla `trace`, `debug`, `info`, `warn`, `error` lub `fatal`. Użyj `unknown` albo poziomu zdefiniowanego przez aplikację, aby uzyskać dokładne dopasowanie. |
| `-g, --grep <pattern>` | Filtruje wiadomości według wyrażenia regularnego |
| `--file` | Odczytuje z plików logów (automatyczny powrót awaryjny, gdy demon jest offline) |
| `--status` | Pokazuje stan lokalnego przechwytywania, trwałej kolejki i zatwierdzania w bazie danych |
| `--node <name-or-id>` | Odczytuje zreplikowane rekordy z jednego zdalnego węzła zapisanego w rejestrze; nigdy nie wraca awaryjnie do plików lokalnych |

Do diagnostyki produkcyjnej użyj pełnego uchwytu aplikacji:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` rozwiązuje nazwę węzła lub unikalny prefiks ID za pośrednictwem rejestru i korzysta
z tego samego kontraktu `OmnitronLogs.streamLogs`, co Konsola. Flagi `--node` oraz `--file`
wzajemnie się wykluczają. Pomiń `--node` dla maszyny lokalnej. Wyjście JSON zapisuje
źródło oraz węzeł; pusty wynik nie dowodzi, że żadne żądanie nie wystąpiło.

### `omnitron monit` {#omnitron-monit}

Interaktywny panel terminalowy pokazujący na żywo stan poszczególnych procesów, użycie CPU, pamięć RSS
oraz liczbę restartów. Naciśnij `q`, aby wyjść; odrzuca flagę `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Złożony raport kondycji demona i aplikacji na podstawie wskaźników `titan-health`.
Pomiń `[app]`, aby uzyskać pełne podsumowanie demona; obsługuje `--json` i kończy się kodem niezerowym,
gdy ogólny stan jest zdegradowany lub niezdrowy.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Migawka bieżącego użycia CPU, pamięci, opóźnień, liczników RPC oraz potwierdzenia zapisu
metryk (`storage.status`). Obsługuje `--json`.

| Opcja | Działanie |
| --- | --- |
| `--local-postgres-waits` | Bada zagregowane oczekiwania, liczniki tabel, rozmiar całej bazy `databaseBytes`, rozmiary relacji (`metrics_samples`, `logs`, `sync_ingested`) oraz rozmiary/skany indeksów `metrics_samples` z użyciem lokalnego profilu PostgreSQL płaszczyzny sterowania |

### `omnitron telemetry reset` {#telemetry-reset}

Administratorzy mogą resetować metryki oraz logi operacyjne osobno w CLI lub w Konsoli.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administratorzy mogą podejrzeć rozmiar wybranej historii za pomocą flagi `--dry-run` (wartość domyślna). `--scope` przyjmuje wartości `metrics`, `logs` lub `both`. Flagi `--review` i `--receipt` wymagają identyfikatora UUID v4 pisanego małymi literami i nie mogą być łączone ze sobą ani z `--dry-run`; zduplikowane flagi `--scope`, `--review` lub `--receipt` oraz nadmiarowe argumenty pozycyjne są odrzucane. Reset trwale usuwa tę historię dla wszystkich aplikacji w bazie PostgreSQL kontrolera (`public.metrics_samples` i/lub `public.logs`), w tym zsynchronizowane kopie. Zapisy audytu, potwierdzenia synchronizacji, pliki logów, kopie zapasowe oraz zdalne bazy danych pozostają nienaruszone. Wpisy zakolejkowane lub nowe mogą pojawić się po resecie.

Potwierdź jednorazowo za pomocą `--review <uuid>` w tej samej sesji i tym samym zakresie w ciągu dwóch minut. Błędy walidacji przed uruchomieniem zgłaszają `outcome: "not-started"`. Jeśli odpowiedź potwierdzająca zostanie utracona, CLI kończy pracę z kodem wyjścia `1` i zwraca `{ scope, outcome: "unknown", receiptCommand }`; sprawdź `--receipt <uuid>` w tym samym zakresie zamiast ponawiać reset.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Sprawdza stan kondycji zgłaszany przez aplikację, zadeklarowaną gotowość oraz dostępność HTTP/TCP.
Działający proces lub odpowiedź HTTP 200 nie mogą przesłonić nieudanego sprawdzenia po stronie aplikacji. Bez podania
nazwy aplikacji obejmuje każdą lokalną aplikację oraz zadeklarowaną infrastrukturę stosu.

Użyj `omnitron --json health-check [app]`, aby uzyskać ten sam ustrukturyzowany raport. Zarówno
tryb tekstowy, jak i tryb JSON kończą pracę z kodem wyjścia 1, gdy dowolne sprawdzenie ma stan zdegradowany lub niezdrowy;
wyjście JSON zachowuje poszczególne sprawdzenia wraz z ich przyczynami.

### `omnitron discover` {#omnitron-discover}

Skanuje lokalne kontenery Docker oraz hosty SSH zapisane w rejestrze za pomocą
`OmnitronDiscovery.scanAll`, aby wykryć procesy i kontenery zarządzane przez Omnitron,
które nie są jeszcze śledzone w rejestrze. Przydatne podczas przejmowania istniejącej floty.

## Skalowanie {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Zmienia rozmiar jednej zadeklarowanej puli procesów w działającej aplikacji bootstrap. Nazwa procesu
jest wymagana; rozmiaru aplikacji klasycznych ani procesów singleton nie można zmieniać.
Liczba instancji musi być dodatnią bezpieczną liczbą całkowitą. Stała pula przyjmuje wartości od 1 do
skonfigurowanej wartości `maxInstances` (lub zadeklarowanego rozmiaru, gdy maksimum nie skonfigurowano).
Pula automatyczna zachowuje zadeklarowany rozmiar początkowy jako minimum i korzysta ze
skonfigurowanego maksimum albo czterokrotności rozmiaru początkowego, jeśli maksimum pominięto.

Zmienia to bieżący skład puli w czasie wykonywania do momentu restartu. Nie nadpisuje konfiguracji
aplikacji; restart przywraca zadeklarowany rozmiar, a skalowanie automatyczne pozostaje
aktywne. Wynik raportuje zaobserwowaną liczbę instancji wybranej puli. Dla agentów
`omnitron --json scale <app> <count> --process <name>` zwraca żądanie,
obserwację oraz `lifetime: "until-restart"`. Jeśli wysłane żądanie przekroczy limit czasu lub
jego wynik jest nieznany, sprawdź stan tej puli przed ponowieniem próby.

Właściciel musi ogłaszać możliwość `processPoolResize@1`. Starszy właściciel odrzuca żądanie
bez zmiany aplikacji. Aktualizacja samego backendu nie dodaje tej
możliwości do działającego właściciela.

## Diagnostyka {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Pojedynczy przebieg po całej instalacji, który raportuje problemy wraz z
dowodami pozwalającymi je zidentyfikować oraz poleceniem, które je rozwiązuje.

Odczytuje bazę danych bezpośrednio, a nie przez demona,
ponieważ demon, któremu brakuje schematu, nadal bez problemu
odpowiada na wywołania RPC.

**Co jest sprawdzane.** Identyfikator `id` każdego znaleziska zaczyna się od obszaru,
z którego pochodzi, więc poniższa tabela odpowiada liście używanej w danych wyjściowych:

| Obszar | Co jest sprawdzane |
| ------ | ------------------ |
| `daemon` | Czy odpowiada, jak szybko, czy niedawno uruchamiał się ponownie oraz czy agreguje metryki |
| `app` | Zarządzane aplikacje i ich podprocesy oraz porty, które deklarują, w porównaniu z portami, na których odpowiadają |
| `disk` | Wolne miejsce w systemie plików instancji oraz kondycja macierzy Linux RAID lub dysków NVMe. [Sprawdź alert pamięci masowej](./diagnostics.md#host-storage-health). |
| `infra` | Kontenery infrastruktury, aktualność ich natywnych sond (`infra.health-probe`), marginesy pojemności pamięci masowej/MinIO i pokrycie polityką zadań (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), ich opublikowane porty oraz kontenery odłączone od stosu |
| `db` | Osiągalność, tabele wymagane przez demona, oczekujące migracje oraz rozmiar i rozdęcie (bloat) tabel `public.logs` i `public.metrics_samples` (w tym wiek najstarszego wiersza oraz wskazówka dotycząca podglądu `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Źródła nowsze niż ich wynik kompilacji, źródła nigdy nieskompilowane oraz demon starszy niż kompilacja, z której korzysta |
| `webapp` | Czy konsola jest serwowana i czy jej serwer proxy dociera do demona |
| `logs` | Pojedynczy komunikat dominujący w błędach z danego dnia; powtórzenia dominujące mimo braku pojedynczego dominującego komunikatu; wiersze zapisane dwukrotnie; operacja ponawiana bez limitu |
| `alerts` | Włączone reguły alertów, których wyrażenie nigdy nie może się aktywować |
| `metrics` | Czy jakiekolwiek odczyty CPU lub pamięci w ogóle docierają |
| `project` | Konfiguracja każdego projektu ujętego w rejestrze, odczytana z pliku zamiast z demona |
| `auth` | Które metody RPC odpowiadają bez poświadczeń oraz czy demon jest osiągalny spoza tego hosta |
| `doctor` | Sprawdzenie, które zakończyło się błędem z własnej przyczyny, dzięki czemu luka nigdy nie pozostaje niezauważona |

| Opcja | Działanie |
| ----- | --------- |
| `--json` | Wyjście w formacie czytelnym maszynowo (zobacz poniżej) |
| `--volumes-only` | Inspekcja zamontowanych wolumenów na żądanie (grupowana według odcisku gniazda, urządzenia i identyfikatora systemu plików, z wykrywaniem `capacityVaries`) |
| `--compare-volumes <file>` | Porównanie bieżących obserwacji zamontowanych wolumenów z zapisaną migawką JSON z `--volumes-only` |
| `--storage-job <file>` | Sprawdzenie lokalnego pliku JSON `StorageJobPolicy` (`<= 128 KiB`, będącego własnością wywołującego, bez dowiązań i praw zapisu dla grupy/świata; wzajemnie wykluczające się z `--compare-volumes`) względem `OmnitronInfra.observeStorage()` bez rezerwowania miejsca ani weryfikacji zapisu (`data.jobCoverage`, `writeVerified: false`, znalezisko `infra.storage-job` przy niepełnym pokryciu) |

Kod wyjścia wynosi `1`, gdy dowolne znalezisko ma poziom ważności `error`, dzięki czemu
polecenie sprawdza się jako bramka CI.

**Co oznacza „nie znaleziono problemów”.** Sprawdzenie, które nie może zostać uruchomione,
jest raportowane oddzielnie od tego, które się wykonało i niczego nie wykryło:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Nieosiągalna baza danych blokuje pięć sprawdzeń, a nieodpowiadający
demon blokuje ich siedem. Bez tej sekcji cicha luka i czysty wynik
wyglądałyby na wydruku identycznie, a wskazują operatorowi
przeciwne kierunki działania.

W trybie `--json` to samo rozróżnienie jest reprezentowane przez dwa pola:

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

`ok` oznacza „niczego nie znaleziono”; `complete` oznacza „sprawdzono
wszystko”. Bramka odczytująca wyłącznie `ok` nie odróżni zdrowej
instalacji od takiej, która nie została przebadana.

Znaleziska mają stabilne `id` — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` itd. Wpis `skipped` podaje
identyfikator, pod którym dane sprawdzenie raportowałoby wynik, lub `prefix.*`,
jeśli sprawdzenie raportuje ich kilka.

O `project.config-unloadable` warto wiedzieć, zanim będzie potrzebne:
demon odmawia uruchomienia z konfiguracją, której nie potrafi załadować,
zamiast startować bez żadnych aplikacji, więc to znalezisko informuje o tym samym,
co nieudane polecenie `omnitron up` w katalogu tego projektu. Sprawdzenie
odczytuje pliki zamiast odpytywać demona, ponieważ demon przechowujący
konfigurację załadowaną wiele godzin temu nie powie, czy plik został
od tego czasu zmodyfikowany.

### `omnitron storage roots` {#omnitron-storage-roots}

Podgląd lub zapis lokalnych dla instancji tożsamości systemów plików (`device` + `inode`) na potrzeby
opcjonalnych rezerwacji wsadowych pamięci masowej kontrolera (z możliwością zainicjowania przez
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` oraz
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Dodaj `--native`, aby skierować polecenie bezpośrednio na natywny host lokalny. Na zarządzanym demonie
głównym ze skonfigurowanymi katalogami wirtualnymi te katalogi główne aktywują także
[ochronę rezerwy metryk kontrolera](./observability.md#virtual-host-reserve-protection).
Zobacz [Katalogi główne pamięci masowej i rezerwacje wsadowe](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Głęboka diagnostyka aplikacji — udostępnione usługi, podział zużycia
pamięci, oczekujące żądania.

| Opcja | Działanie |
| ----- | --------- |
| `--graph` | Wyrenderowanie aktywnego grafu zależności DI zamiast zestawienia pamięci/usług |
| `--format <mermaid|dot|json>` | Format grafu (domyślnie `mermaid`) |
| `--focus <token>` | Ograniczenie grafu do jednego tokena wraz z jego domknięciem |
| `--direction <ancestors|descendants|both>` | Kierunek domknięcia (domyślnie `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Wywołanie metody RPC na zarządzanej aplikacji:

```bash
omnitron exec api users findById u_42
```

Argumenty są parsowane jako JSON, gdy wyglądają jak JSON; w przeciwnym razie
jako ciągi znaków.

### `omnitron env <app>` {#omnitron-env-app}

Wyświetlenie rozwiązanych zmiennych środowiskowych aplikacji (po połączeniu nadpisań projektu,
stosu i poszczególnych aplikacji) z domyślnie ukrytymi wartościami sekretów. Obsługuje
`--json`.

| Opcja | Działanie |
| --- | --- |
| `--reveal` | Wyświetlenie wartości sekretów w postaci jawnej (tylko `admin`; wywołuje `OmnitronDaemon.revealEnv` i zapisuje wpis w dzienniku audytu) |

## Zdalne demony {#remote-daemons}

Dla węzłów lokalnych i zdalnych stosuj te same mechanizmy [sprawdzeń ról i procesów](#check-a-running-node).

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Dodanie zdalnego hosta do rejestru (domyślny port `9700`) |
| `omnitron remote remove <alias>` | Wyrejestrowanie |
| `omnitron remote list` | Wyświetlenie listy hostów zdalnych z rejestru |
| `omnitron remote status <alias\|uuid> [--health]` | Inspekcja uruchomionych ról, obserwacji właścicieli i procesów aplikacji według aliasu lub dokładnego UUID węzła w rejestrze (podaj `--health`, aby uwzględnić bieżącą kondycję demona/aplikacji z ograniczonymi kodami błędów) |

## Operacje na flocie {#fleet-operations}

Agregacja po wszystkich zdalnych hostach (oraz lokalnym demonie).

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron fleet status` | Status w całej flocie |
| `omnitron fleet health` | Kondycja w całej flocie |
| `omnitron fleet metrics` | Zagregowane metryki w całej flocie |
| `omnitron fleet list` | Lista członków floty wraz z aktualnością heartbeat i aktywnymi rewizjami wstrzymania przydziału (placement hold) |
| `omnitron fleet drain <member-id> [--apply]` | Podgląd (domyślnie) lub założenie wstrzymania przydziału dla dokładnego punktu końcowego; działające procesy pozostają uruchomione |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Podgląd lub zdjęcie wstrzymania przydziału, gdy członek ma świeży heartbeat (`<= 30s`) i pasującą rewizję |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Podgląd lub zdjęcie wstrzymania przydziału dla członka w trybie offline oraz oznaczenie go jako offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Weryfikacja wcześniej opublikowanej lokalnej puli zasobów statycznych względem przypiętych bajtów żądania i potwierdzenia |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Obserwacja bezpośredniego przejścia systemu Linux oraz zapisanego podglądu rozruchu wycofania bez zatrzymywania obciążeń |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Sterowanie lub inspekcja przejścia systemu Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` wymaga `--review <sha256>` z zaakceptowanego na hoście skrótu potwierdzenia `runtime update status --journal`, aby uzgodnić niezależnie ukończoną instalację bezpośrednią na niepróbowanym planie schematu 5 |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Zapieczętowanie niepotwierdzonego bezpośredniego przygotowania systemu Linux przez niezależnego operatora po weryfikacji bez uruchamiania podmiany |
| `omnitron fleet rollout system-revalidate <review\|apply\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> --seal-review <sha256> --renewal-inbox <uuid> --renewal-manifest <sha256> --renewal-recipient <sha256> [--revalidation-review <sha256>]` | Przegląd, jednorazowe zastosowanie lub obserwacja jednorazowego odnowienia opatrzonego pieczęcią wyboru uruchomienia zachowanego stosu przez niezależnego operatora odnowienia |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Dokończenie lub inspekcja nierozwiązanej instalacji pasywnego odbiornika przy użyciu niezależnego inspektora (zainstalowana instancja) |
| `omnitron fleet rollout user-enrollment <file>` | Inspekcja tylko do odczytu przypisanego menedżera użytkowników systemu Linux przed utworzeniem `userDeploymentPolicy` |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Umieszczenie lub inspekcja zweryfikowanego archiwum operatora menedżera użytkowników systemu Linux bez aktywacji |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Obserwacja menedżera użytkowników systemu Linux ujętego w rejestrze i zwrócenie planu do osobnego zatwierdzenia |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Dostarczenie zweryfikowanego planu menedżera użytkowników do odbiorcy ujętego w rejestrze bez jego stosowania |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Jednorazowe wykonanie (`execute`) lub obserwacja (`observe`) dokładnie zatwierdzonego polecenia menedżera użytkowników |

W przypadku systemu Linux ujętego w rejestrze postępuj zgodnie z sekcją [dostarczanie i przejście](./cluster.md#linux-system-delivery).
W przypadku zasobów aplikacji zobacz [przygotowanie i publikacja bramy](./releases.md#prepare-gateway).

## Klaster (wybór lidera) {#cluster-leader-election}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron cluster status` | Potwierdzony organ decyzyjny, przyczyna, aktualność dzierżawy, epoka oraz operacje odgrodzone odbiorcą (recipient-fenced). Obsługuje `--json` |
| `omnitron cluster step-down` | Zwolnienie bieżącej dzierżawy jako administrator |

Operacje klastrowe wymagają ustawienia `cluster.enabled: true` w konfiguracji
demona.

## Sekrety (szyfrowane w spoczynku) {#secrets-encrypted-at-rest}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron secret set <key>` | Zapisuje sekret z ukrytego wejścia w terminalu lub ze standardowego wejścia (`stdin`) |
| `omnitron secret set <key> --stdin` | Jawne wejście przez `stdin` na potrzeby automatyzacji |
| `omnitron secret get <key>` | Odczytuje odszyfrowany sekret |
| `omnitron secret list` | Wyświetla wszystkie klucze (wartości są ukryte) |
| `omnitron secret delete <key>` | Usuwa sekret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Atomowo materializuje lub rotuje plik `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` w katalogu `0700`) na podstawie jednego sekretu JSON ze skarbca `{ "user", "password" }` na potrzeby [ograniczonych testów kondycji JSON-RPC](./infrastructure.md#bounded-jsonrpc-probes) |

Polecenie `secret sync-probe-netrc` łączy się z wybranym aktywnym kontrolerem
lokalnym, wykonuje jeden odczyt ze skarbca, waliduje `<name>`
(`^[a-z0-9][a-z0-9_-]{0,62}$`) oraz drukowalne tokeny poświadczeń ASCII
(odrzucając `"`, `#`, `\` i `:` w polu `user`), serializuje współbieżne zapisy
przez katalog roboczy `.{name}.pending` o uprawnieniach `0700`, wywołuje
`fsync` dla pliku i katalogu nadrzędnego oraz atomowo zmienia nazwę na docelowy
`health.netrc`. Odrzuca dowiązania symboliczne, twarde dowiązania, pliki spoza
nadzoru, nieprawidłowe uprawnienia/UID-y lub rozmiar powyżej 4096 bajtów;
przerwany zapis pozostawia katalog `.{name}.pending`, blokując kolejne
synchronizacje do czasu, aż operator zweryfikuje zakończenie procesu i oczyści
katalog roboczy. Zamontuj katalog nadrzędny w kontenerze w trybie tylko do
odczytu zamiast bezpośredniego bindowania samego pliku.

Demon przechowuje zaszyfrowaną kopertę w swoim magazynie stanu SQLite; dawny
plik `~/.omnitron/secrets.enc` służy wyłącznie jako starsze źródło migracji.
Właścicielem zapisów do skarbca jest uruchomiony demon. Odrzucony zapis RPC
nigdy nie przełącza się awarynie na bezpośrednią modyfikację jego plików.

Pomiń wartość, aby wprowadzić ją w terminalu bez wyświetlania znaków, albo
przekaż ją z bezpiecznego źródła na `stdin`. Rozmiar danych wejściowych jest
ograniczony do 64 KiB; jeden końcowy znak LF lub CRLF jest usuwany. Puste
wejście oraz sprzeczne źródła w postaci argumentu pozycyjnego i `--stdin` są
odrzucane. Wartości pozycyjne pozostają wspierane dla zgodności, lecz wywołują
ostrzeżenie, ponieważ historia powłoki i argumenty procesu mogą je ujawnić.
Polecenie `secret get` celowo wypisuje wartość — używaj go wyłącznie wtedy, gdy
takie wyjście jest zamierzone.

Przechowuj referencje w konfiguracji projektu, na przykład
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referencje
ograniczają krąg aplikacji otrzymujących daną wartość. Nie umieszczaj
poświadczeń w plikach źródłowych, pakietach frontendowych ani w argumentach
poleceń. Szyfrowanie w spoczynku nie zwalnia z konieczności ochrony hasła
głównego skarbca, kopii zapasowych stanu oraz konta na hoście.

Zdalne wdrażanie przesyła rozwiązaną konfigurację oraz środowisko migracji przez
kanał `stdin` SSH narzędzia Xec, zamiast osadzać poświadczenia w argumentach
poleceń. Istniejąca dzierżawa wdrożeniowa nadal odgradza te operacje.
Konfiguracja węzła jest materializowana w prywatnych plikach (`0600`), dzięki
czemu aplikacje mogą uruchamiać się ponownie niezależnie od kontrolera;
administrator tego hosta może je odczytać. Wyjście migracji korzysta ze
wspólnego narzędzia do redakcji danych diagnostycznych, lecz aplikacje nadal
muszą same unikać wypisywania wartości sekretów. Nieudane lub przerwane
migracje nie są ponawiane automatycznie: przed podjęciem decyzji o ponownym
uruchomieniu sprawdź ich dziennik.

## Wdrażanie {#deployment}

### Wdrażanie projektu — `omnitron deploy [project]` {#stack-deployment-and-rollback}

Polecenie `omnitron deploy [project]` uruchamia jednostopniowy potok
wdrożeniowy z rejestru (weryfikowany względem `OMNITRON_DEPLOYMENT_TARGET` —
zobacz [Weryfikacja potwierdzenia wdrożenia](./releases.md#deployment-target))
albo natywną, zatwierdzoną w przeglądzie wymianę niezmiennego wydania:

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
`omnitron stack start <project> <stack> --release <id>`. Powrót do
poprzedniego wydania korzysta z tego samego zatwierdzonego przepływu pracy z
podaniem poprzedniego identyfikatora. W przypadku stosu lokalnego zobacz
[Przypinanie lokalnego stosu](./releases.md#pin-a-local-stack).

Polecenia `omnitron deploy app` i `omnitron rollback` zostały zachowane jako
odrzucenia: kończą się niezerowym kodem wyjścia bez modyfikowania aplikacji,
ponieważ ich dawna ścieżka dla pojedynczych aplikacji nie potrafiła ani
zainstalować żądanej wersji, ani przywrócić wcześniejszego artefaktu.
Odpowiadające im mutacje RPC również odrzucają żądanie przed wprowadzeniem
jakichkolwiek zmian w bazie danych lub procesach.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Buduje artefakt aplikacji bez jego wysyłania ani uruchamiania. Aby zbudować
wydanie wraz z commitami źródłowymi, manifestami i bramkami weryfikacyjnymi,
użyj `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Wyświetla adresy `.onion` ukrytych usług Tor dla każdego kontenera Tor na tej
maszynie albo zawęża wynik do pojedynczego `[project]` i `[stack]`. Obsługuje
globalną opcję `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktura {#infrastructure}

Zarządzaj kontenerami infrastruktury (Postgres / Redis / MinIO /
niestandardowymi) udostępnianymi zgodnie z konfiguracją
`omnitronConfig.infrastructure` danej aplikacji.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron infra up` | Udostępnia i uruchamia wszystkie usługi infrastruktury |
| `omnitron infra down` | Usuwa kontenery należące do bieżącej konfiguracji samodzielnej i zachowuje ich wolumeny. Przestarzała opcja `--volumes` jest odrzucana. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspekcja tego hosta albo odnalezienie stosu w rejestrze i wyświetlenie jego lokalnych kontenerów bądź zdalnych obserwacji dla poszczególnych węzłów. [Odczyt inwentarza](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Wyświetla logi jednej lub wszystkich usług infrastruktury |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwiera powłokę PostgreSQL lokalnego stosu lub wykonuje pojedyncze zapytanie SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwiera powłokę Redis lokalnego stosu lub wykonuje polecenie Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Z opcją `--stack` pozwala przejrzeć (`--dry-run`), wykonać (`--review` + `--request-id` po zatrzymaniu aplikacji z `--keep-infrastructure`) lub sprawdzić (`--status`) migracje za pośrednictwem właściciela stosu w rejestrze (`OmnitronProject`); dodaj `--release <id> --ledger <file>` dla przygotowanych lokalnych migracji wydania z oddzielnymi dziennikami dla poszczególnych programów. Bez `--stack` w ekosystemie samodzielnym uruchamia skrypty `pnpm run migrate` przestrzeni roboczej w kolejności zależności. Zobacz [Migracje bazy danych](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Odtwarza własne kontenery przy użyciu ich istniejących wolumenów. |

Bezpośrednie mutacje infrastruktury wymagają instalacji samodzielnej. W przypadku
projektów deklarujących nazwane stosy używaj cyklu życia projektu i stosu do
udostępniania lub usuwania kontenerów. Włączony do klastra węzeł wymaga
przyjęcia zgodnie z protokołem cyklu życia klastra. Bezpośrednie operacje na
kontenerach weryfikują własność i przed usunięciem używają zaobserwowanego
identyfikatora Dockera.

## Potoki (automatyzacja Xec) {#pipelines-xec-automation}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron pipeline check <file>` | Weryfikuje definicję JSON i jej graf zależności w trybie offline |
| `omnitron pipeline list` | Wyświetla listę wszystkich potoków |
| `omnitron pipeline show <id>` | Wyświetla szczegóły jednej definicji oraz jej bieżącej rewizji |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Tworzy definicję JSON lub zastępuje jej zweryfikowaną rewizję bez nadpisywania równoległych zmian |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Zapisuje stabilne, zweryfikowane żądanie bez jego wykonywania |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Przejmuje i jednokrotnie uruchamia przygotowane żądanie |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Wznawia wykonanie od zweryfikowanego punktu kontrolnego bez ponownego uruchamiania ukończonych kroków |
| `omnitron pipeline reconcile <runId>` | Sprawdza zdalne potwierdzenia uruchomienia bez zlecania nowych prac |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Odczytuje bieżącą rewizję i przekazuje ją do wykonania |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Sprawdza kroki, próby, status, wynik dla poszczególnych kroków `· remote command <unconfirmed\|completed>`, ostrzeżenia dotyczące zdalnych prac dla uruchomień w stanie `cancelling`/`cancelled`/`interrupted`, zachowane wyjście oraz opcjonalną weryfikację potwierdzenia powłoki |
| `omnitron pipeline cancel <runId>` | Żąda anulowania i oczekuje na posiadane wykonanie (ostrzega o konieczności weryfikacji prac zdalnych przed ponowieniem; wypisuje `status` i ostrzega o krokach `unconfirmed`; w przypadku utraconej lub nieudanej odpowiedzi RPC odczytuje `getRunStatus` i zwraca `{ runId, outcome: 'unconfirmed', observedStatus }` z kodem wyjścia `1`) |

Wszystkie metody RPC dla potoków wymagają roli `admin`. Parametry są traktowane
jako dane, a nie podstawienia w kodzie źródłowym. Nieudane, anulowane oraz
przerwane uruchomienia powodują zwrócenie niezerowego kodu wyjścia przez
polecenie `status`. Zobacz [Automatyzacja Xec](./automation.md), aby zapoznać się
z definicjami, limitami i zachowaniem podczas odzyskiwania.

## Kopie zapasowe {#backups}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron backup create [database]` | Tworzy kopię zapasową jednej bazy danych lub każdej lokalnie utworzonej bazy danych stosu w przypadku braku argumentu |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Zapisuje bieżącą zawartość obiektową jednego zasobnika |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Zapisuje tożsamość onion jednego stosu |
| `omnitron backup full` | Odwiedza bazy danych stosów, zadeklarowane zasobniki MinIO, klucze Tor oraz stan demona na tym hoście |
| `omnitron backup list` | Wyświetla listę kopii zapasowych wraz z ich identyfikatorem, stosem, celem i zasobnikiem |
| `omnitron backup restore <id>` | Przywraca kopię do zapisanego źródła |
| `omnitron backup schedule <target> <cron>` | Planuje harmonogram dla jednej bazy danych, wszystkich baz (`all`) lub pełnego przebiegu (`full`) |
| `omnitron backup schedules` | Wyświetla skonfigurowane harmonogramy, ich ostatni wynik oraz następne uruchomienie |
| `omnitron backup unschedule <target>` | Usuwa harmonogram |

Aby pominąć jedną lokalną bazę danych w cyklicznym przebiegu `all` lub `full`, skonfiguruj
[wykluczenie bazy danych z harmonogramu](./configuration.md#scheduled-database-exclusions)
na demonie będącym właścicielem jej harmonogramu. Polecenie `omnitron backup schedules` wskazuje
bazy danych dostępne wyłącznie do ręcznego tworzenia kopii zapasowych. Jego wyjście JSON zawiera załadowane
`scheduledDatabaseExclusions` oraz `excludedDatabases` dla każdego przebiegu. Ręczne wywołanie
`omnitron backup create catalog/dev/cache` nadal wykonuje kopię wybranej bazy danych.

W przypadku kopii zapasowych zasobów podaj jawnie projekt i stos. Infrastruktura zachowana
na czas zatrzymania procesów zapisujących aplikacji pozostaje adresowalna. Demon weryfikuje
własność kontenera i używa jego niezmiennego identyfikatora. Indeks archiwów zapisuje
projekt, stos oraz zasobnik; przywracanie odrzuca niedostępne źródło zamiast
wybierać inny stos. Starsze archiwa bez metadanych pochodzenia wymagają dokładnie
jednego kwalifikującego się celu lokalnego. Starsze archiwa obiektowe odnoszą się do zasobnika `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Tworzenie oraz przywracanie kopii wymaga uprawnień administratora. Klienci CLI i Console współdzielą
kontrakt Netron `OmnitronBackups`; `createArtifactBackup` akceptuje
`{ project, stack, kind: 'storage-objects', bucket }` lub
`{ project, stack, kind: 'tor-keys' }`.

Przebieg `full` raportuje każdy cel niezależnie, włącznie z niezadeklarowanymi inwentarzami
zasobników i błędami. Obejmuje udostępnione zasoby na demonie odbierającym;
nie kontaktuje się automatycznie ze zdalnymi demonami. Inwentarz zasobników MinIO pochodzi
z zadeklarowanych `buckets` stosu. Jawne zapisanie artefaktu może wskazać inny
zasobnik w tej samej udostępnionej usłudze.

Zawartość obiektów jest przesyłana strumieniowo przez współdzielony potok kopii zapasowych z ograniczoną współbieżnością.
Każda operacja posiada prywatny katalog poświadczeń; poświadczenia nie pojawiają się w
argumentach poleceń na hoście. Migawka jest publikowana dopiero po transferze i walidacji
archiwum. Zmiany inwentarza podczas kopiowania, nieobsługiwane nazwy obiektów oraz nazwy
kolidujące na przenośnym systemie plików powodują jawny błąd.

Te archiwa obiektowe zachowują bieżące bajty, a nie historię wersji S3, polityki,
metadane obiektów czy tagi. Pełny przebieg nie jest atomową migawką obejmującą wszystkie usługi.
Wstrzymaj procesy zapisujące, gdy wymagana jest spójność na poziomie aplikacji. Przywracanie nadpisuje
zarchiwizowane klucze, pozostawia pozostałe klucze nienaruszone i wymaga istniejącego zasobnika. Jeśli przywracanie
zostanie przerwane, uzgodnij stan miejsca docelowego przed wznowieniem procesów zapisujących.

Zrzuty baz danych korzystają z prywatnego pliku przejściowego oraz jednego limitu czasu dla procesu lokalnego,
kompresji, zapisu plików i publikacji. Domyślny budżet czasu transferu bazy danych wynosi
30 minut na zrzut lub przywrócenie. Skonfiguruj go na każdym demonie zgodnie z opisem w sekcji
[polityka kopii zapasowych baz danych](./configuration.md#database-backup-policy). Plik docelowy
jest tworzony na wyłączność; istniejący plik nigdy nie zostaje nadpisany. Zawartość pliku oraz
katalog nadrzędny są synchronizowane przed potwierdzeniem pomyślnej publikacji. Jeśli publikacji
lub indeksowania nie można potwierdzić, kompletny plik docelowy jest zachowywany, a komunikat błędu
wskazuje ten plik oraz niepewny status. Sprawdź tę ścieżkę i indeks kopii zapasowych przed
powtórzeniem operacji.

Historyczne rekordy `.meta.json` są usuwane dopiero wtedy, gdy indeks SQLite trwale
potwierdzi tę samą tożsamość i metadane. Błąd bazy danych, konfliktujący rekord lub
niepowodzenie usunięcia pliku zachowują źródło do późniejszej ponownej próby. Chroni to indeks;
nie weryfikuje jednak, czy archiwum pozwala odtworzyć dane aplikacji.

Nieudane żądania, częściowe wykonanie kopii oraz pusty przebieg zwracają niezerowy kod
wyjścia CLI. Operacje przywracania oraz modyfikacji harmonogramów wymagają pozytywnego potwierdzenia.
Polecenia odczytu odróżniają brak danych diagnostycznych od pustego indeksu i nadal
pokazują nieobjęte stosy, gdy nie istnieją żadne kopie zapasowe ani harmonogramy. Poprzednio nieudany
zaplanowany przebieg pozostaje ostrzeżeniem w skądinąd pomyślnym zapytaniu o status.

`omnitron backup schedules` raportuje efektywny budżet czasu transferu bazy danych oraz
`databaseFreshness` (`source: 'postgres-index'`, dzieląc zinwentaryzowane lokalne
bazy danych PostgreSQL na `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, a także `unreachableStacks` i `inventoryIncomplete`,
dołączane również w `omnitron backup list`) obok
harmonogramów i ich ostatnich wyników; flaga `--json` zwraca te same dane diagnostyczne.
Przekroczony budżet oznacza nieudaną operację, nigdy udaną kopię częściową.
Przywracanie PostgreSQL ignoruje osobiste pliki startowe `psql` i zatrzymuje się na pierwszym błędzie
SQL. Ani błąd SQL, ani przekroczenie limitu czasu nie wycofuje instrukcji już zastosowanych w
celu: przywracanie nie jest pojedynczą transakcją. Pozostaw procesy zapisujące zatrzymane i
sprawdź bazę docelową przed podjęciem decyzji o ponownym przywracaniu lub odzyskaniu danych
w inny sposób.

Zakończenie działania lokalnego klienta Docker nie dowodzi, że jego polecenie wewnątrz kontenera
zostało zatrzymane. Potok raportuje nierozstrzygnięte czyszczenie zamiast deklarować zakończenie.
Budżet bazy danych dotyczy każdego zrzutu lub przywracania PostgreSQL na tym demonie;
transfery S3 i archiwa Tor mają osobne limity. Nadpisania dla poszczególnych baz danych oraz
weryfikowane zatrzymanie procesów `exec` wewnątrz kontenera nie są zaimplementowane.

### Inspekcja i uzgadnianie jednej operacji {#backup-operation-recovery}

**Dostępne od Omnitron 0.4.13.** Polecenia te udostępniają istniejący kontrakt
operacji `OmnitronBackups`. Wykorzystują te same potwierdzenia co kontroler;
nie ma osobnego rejestru zadań CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` wyświetla listę niedokończonych prób wykonania i przywrócenia kopii zapasowej. Z pełnym UUID
odczytuje daną próbę wraz z jej historią końcową. Inspekcja jest wyłącznie do odczytu.
Anulowanie i uzgadnianie wymagają uprawnień administratora oraz dokładnej rewizji,
która została sprawdzona. Nieaktualna rewizja kończy się błędem bez pobierania nowszej i
powtarzania akcji.

`reconcile` obserwuje to samo wykonanie; nigdy nie powtarza zrzutu ani przywracania.
`cancel` prosi właściciela o zatrzymanie danej próby i oczekuje na ograniczone czasowo potwierdzenie.
Pomyślne uzgodnienie może zwrócić **nieudaną** kopię zapasową: oznacza to, że potwierdzono
zatrzymanie jej wykonania, a nie utworzenie archiwum. Niedokończony lub nieznany
wynik zwraca niezerowy kod wyjścia oraz `BACKUP_OUTCOME_UNCONFIRMED`, z pełnym
potwierdzeniem w błędzie JSON. Nieprzejrzana próba zachowuje swoją blokadę zasobu. Żadne z tych poleceń nie promuje
niekompletnego archiwum ani nie wymyśla identyfikatora kontenera, gdy jego utworzenie nie zostało potwierdzone.

W backendzie zbudowanym z `982499fb` wygasły transfer bazy danych otrzymuje
kod `BACKUP_DEADLINE_EXCEEDED`. Przed podjęciem działania odczytaj jego `state`. Potwierdzenie
`failed` oznacza, że wykonanie się zakończyło. Potwierdzenie `unknown` oznacza, że limit czasu
upłynął, a wykonanie nadal wymaga uzgodnienia. Identyfikator UUID operacji łączy
potwierdzenie z diagnostyką demona zawierającą fazę transferu i liczbę bajtów
archiwum. W starszych kompilacjach sprawdź pasujący zaplanowany przebieg lub błąd demona,
gdy potwierdzenie zgłasza jedynie `BACKUP_FAILED`.

### Przegląd nieznanej kopii zapasowej {#backup-unknown-review}

**Dostępne od Omnitron 0.4.13.** Gdy uzgodnienie przez egzekutor nie może ustalić
wyniku kopii zapasowej bazy danych, administrator może użyć `omnitron backup acknowledge`,
aby zezwolić na nową kopię zapasową bez deklarowania, że poprzednia zakończyła się powodzeniem, niepowodzeniem lub zatrzymaniem:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Polecenie zapisuje uwierzytelnionego aktora, powód, znacznik czasu oraz przeglądaną
rewizję w oryginalnym potwierdzeniu. Jego stan pozostaje `unknown`; brak jest
dowodu ukończenia lub certyfikowanego archiwum. Istniejące archiwa i nierozstrzygnięte pliki
przejściowe pozostają nienaruszone. Stary identyfikator operacji nie może zostać uruchomiony ponownie. **Nowy** identyfikator kopii zapasowej może
zająć bazę danych, podczas gdy przywracanie i inne działania na tym zasobie pozostają zablokowane,
dopóki natywne uzgodnienie nie potwierdzi, że stare wykonanie zostało zatrzymane lub nie istnieje.
Kontroler odmawia przeglądu, dopóki nadal jest właścicielem próby lub przygotowuje
przekazanie środowiska uruchomieniowego. `backup operations` nadal wyświetla przejrzane nieznane próby.

Zerowy kod wyjścia potwierdza jedynie, że przegląd został zatwierdzony. Po przerwanej
odpowiedzi sprawdź oryginalne potwierdzenie zamiast powtarzać decyzję z
nowszą rewizją. Anulowanie i uzgadnianie zachowują własne sprawdzenia wyników.

W przypadku kontrolera sprzed tego RPC flaga `--offline` korzysta z tego samego dziennika operacji.
Wymaga zatrzymania wszystkich usług zarządzanych w ramach normalnego cyklu życia,
czystego zamknięcia dotychczasowego właściciela oraz dowodów z procesów natywnych, a także wybranego środowiska uruchomieniowego
obsługującego przegląd kopii zapasowych. Polecenie **nie** zatrzymuje usług samoistnie. Przygotuj
okno serwisowe oraz plan wycofania przed użyciem tej ścieżki; standardowe polecenie online
nie wymaga zatrzymywania usług na kompatybilnym kontrolerze.

Po zapisaniu przeglądu wybór środowiska uruchomieniowego, wymiana backendu oraz odzyskiwanie
odrzucają kontroler, który nie potrafi zachować jego historii i ograniczenia przywracania.
Wycofanie zmian musi zachować kompatybilny backend, nawet jeśli wydania aplikacji lub
właściciel wykonania wrócą do swoich poprzednich wersji. Jest to decyzja dopuszczająca,
a nie naprawa brakującego potwierdzenia wykonania.

Harmonogramy są trwałe między restartami demona; nie uruchamiają się, gdy demon jest wyłączony.
Aktywne tworzenie kopii, przywracanie oraz zaplanowana retencja blokują przekazanie backendu. Przygotowanie
wstrzymuje przyjmowanie harmonogramów, a przerwane przekazanie ponownie uzbraja utrwalone harmonogramy.

Omnitron 0.4.9 zabezpiecza również jawne operacje `OmnitronBackups.deleteBackup`.
Usuwanie archiwów jest asynchroniczne, dzięki czemu kasowanie dużych plików nie zatrzymuje
RPC ani sygnałów heartbeat. Przywracanie i usuwanie jednego archiwum są serializowane; niezależne
archiwa pozostają niezależne. Usunięcie jest potwierdzane dopiero po usunięciu plików i
wpisu w indeksie. W razie niepowodzenia sprawdź zgłoszony identyfikator przed ponowieniem:
pliki mogą być już nieobecne, podczas gdy indeks przechowuje niedokończone czyszczenie.
Wyświetlanie listy nigdy nie kończy takiego usuwania niejawnie.

## Kubernetes {#kubernetes}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Wyświetla listę podów Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Skaluje deployment |

## Węzły (maszyny infrastruktury) {#nodes-infrastructure-machines}

Rejestruj maszyny fizyczne lub wirtualne na potrzeby operacji na flocie oraz
zdalnych wdrożeń. W odróżnieniu od `remote daemons` — węzły to cele SSH,
na których demon może, ale nie musi być uruchomiony.

| Polecenie | Efekt |
| --------- | ----- |
| `omnitron node list` (alias `ls`) | Zarejestrowane węzły oraz ostatnio zaobserwowana łączność. `--json` zwraca pełne identyfikatory w `data.nodes`. |
| `omnitron node add ...` | Rejestruje węzeł (zobacz flagi poniżej) |
| `omnitron node update <id> ...` | Aktualizuje węzeł |
| `omnitron node remove <id>` (alias `rm`) | Usuwa węzeł |
| `omnitron node check [id]` | Sprawdzenie łączności (wszystkie węzły w przypadku pominięcia) |
| `omnitron node ssh-keys` | Wyświetla listę dostępnych kluczy SSH z `~/.ssh/` |
| `omnitron node reconcile <node>` | Przegląda historyczne niezweryfikowane metryki; tylko dla administratora |
| `omnitron node alert-drill <node> [--reconnect]` | Kolejkuje i weryfikuje [oznaczony incydent testowy](./observability.md#alert-drill) z jednego włączonego workera. Wymaga uprawnień administratora. |

Użyj `omnitron --json node list` do automatyzacji floty. Każdy węzeł zawiera swój pełny identyfikator, punkty końcowe, środowisko uruchomieniowe, tagi oraz najnowszy status. Status `null` oznacza, że kontroler nie ma jeszcze żadnej obserwacji. To samo polecenie działa również ze starszymi kontrolerami.

Narzędzia przeglądarkowe i CLI interpretujące surowe wyniki sprawdzania węzłów (node-check) mogą importować
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` oraz typy `OmnitronCheck` /
`OmnitronFinding` z `@omnitron-dev/omnitron/node-check`. Klasyfikuje to
każdą obserwację jako `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
dzięki czemu przekroczenia czasu SSH lub zniekształcone wyjście nigdy nie są błędnie odczytywane jako `not-installed` ani
`not-running`.

W przypadku uwierzytelniania kluczem SSH rejestr węzłów przechowuje odwołanie do pliku lub zaszyfrowany klucz prywatny. Odczyt lub edycja węzła wyświetla **Keep stored key** dla klucza osadzonego bezpośrednio. Zmiana hosta, portu lub konta SSH węzła wymaga jawnego wyboru danych uwierzytelniających. Istniejące klucze osadzone są przenoszone do sejfu podczas uruchamiania. Jeśli sejf jest niedostępny, oryginalne dane uwierzytelniające są zachowywane na potrzeby odzyskiwania, a kontroler zgłasza oczekującą migrację.

Polecenie `node reconcile` działa w trybie tylko do odczytu, chyba że podano `--restore`. Porównuje ono zachowane
próbki źródłowe z bazą PostgreSQL przy użyciu oryginalnego znacznika czasu, wartości i znormalizowanych
etykiet. Pasujące próbki są ponownie wykorzystywane; brakujące próbki są przywracane za pomocą
trwałej transakcji pamięci masowej Titan. Źródło akceptuje dowód dopiero po tym zatwierdzeniu.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` przyjmuje domyślnie wartość `1` i akceptuje zakres `1..2000`; strona zawiera co najwyżej 256 wpisów
oraz 2 MiB. Wyjście JSON obejmuje liczby, nierozwiązane wiersze źródłowe i obiekt `continuation`.
Wznów jego pola `after`, `through` oraz `epoch` za pomocą `--after`, `--through` i
`--epoch`. Po nieudanym potwierdzeniu ponów próbę z tym samym kursorem. Powtórzenie
zakończonej naprawy nie tworzy żadnych nowych próbek.

Źródło musi obsługiwać protokół uzgadniania. Starszy węzeł bez
niezweryfikowanych wpisów odpowiada operacją pustą (no-op). Dla starszego węzła z lukami przygotuj
zgodną aktualizację lub zweryfikowanego workera utrzymaniowego; polecenie nie wykonuje po cichu
kodu przez SSH. Zobacz [uzgadnianie historyczne](./cluster.md#reconcile-historical-metric-receipts).

### Flagi `omnitron node add` {#omnitron-node-add-flags}

| Flaga | Wymagana | Wartość domyślna |
| ----- | -------- | ---------------- |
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
zatwierdza hasło lub hasło klucza, a **Ctrl+C** anuluje operację bez zmiany węzła.
Potok jest czytany do napotkania EOF; jeden końcowy znak LF/CRLF jest usuwany, natomiast spacje są zachowywane.
Rozmiar wejścia jest ograniczony do 64 KiB. Sekrety nigdy nie są przekazywane jako argumenty wiersza poleceń.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

W przypadku `node update` sekret należy do metody uwierzytelniania przypisanej do węzła, chyba że
`--ssh-auth` jawnie ją zmienia. Dzięki temu istniejący węzeł uwierzytelniany kluczem otrzymuje hasło
klucza bez konieczności powtarzania `--ssh-auth key`.

## Webapp (interfejs konsoli) {#webapp-console-ui}

| Polecenie | Efekt |
| --------- | ----- |
| `omnitron webapp build` | Buduje pakiet React + Vite |
| `omnitron webapp start [-f]` | Uruchamia Console i włącza autostart; `-f, --force` jawnie zastępuje kontener należący do tej instancji |
| `omnitron webapp stop` | Zatrzymuje Console tej instancji i wyłącza autostart |
| `omnitron webapp status` | Odczytuje stan kontenera i opublikowany adres |
| `omnitron webapp open` | Otwiera Console, uruchamiając go tymczasowo w razie potrzeby bez zmiany autostartu |

Omnitron 0.4.13 zapewnia jeden cykl życia Console dla CLI i demona. Uruchomienie korzysta
z lokalnego gniazda administratora obsługującego demona oraz jego skonfigurowanych portów i
polityki publikacji. Polecenia statusu i zatrzymania sprawdzają Docker niezależnie, więc awaria
backendu nie uniemożliwia zatrzymania powiązanego Console. Aktywna, zweryfikowana aktualizacja środowiska uruchomieniowego
blokuje zmiany w Console do czasu osiągnięcia stanu końcowego przez jej potwierdzenie.
Te lokalne operacje cyklu życia używają natywnego blokowania w systemach macOS/Linux.

Wszystkie pięć poleceń obsługuje globalną flagę `--json`. Wyjście budowania zawiera `distPath` oraz
`durationMs`; wyjście podprocesu narzędzia budującego jest przechwytywane. Uruchomienie raportuje zaobserwowane pola
`running`, `healthy`, `port`, `url` i `autoStart`; zatrzymanie raportuje `stopped` i
`autoStart`. Wartość `null` dla `autoStart` oznacza, że nie istniała zapisana konfiguracja demona do
zaktualizowania. Otwarcie czeka na systemowe narzędzie uruchamiania przeglądarki i raportuje `browserOpened`
oraz to, czy najpierw uruchomiło Console.

Błędy cyklu życia rozróżniają `outcome: "not-started"` (na przykład gdy demon
jest nieobecny), `"unknown"` (operacja kontenera nie powiodła się i mogła wprowadzić częściowe
zmiany) oraz `"applied"` (akcja Console została ukończona, ale kolejny krok,
taki jak otwarcie przeglądarki systemowej, nie powiódł się). Wynik zastosowany
nie oznacza wycofania zmian. Przed ponowieniem próby sprawdź wynik `omnitron --json webapp status`.


## Baza wiedzy (MCP) {#knowledge-base-mcp}

| Polecenie | Efekt |
| --------- | ----- |
| `omnitron kb mcp` | Uruchamia serwer MCP stdio dla asystentów AI |
| `omnitron kb index [--full]` | Ponownie indeksuje bazę wiedzy (`--watch` jest akceptowane przez parser w `v0.4.51`, ale wykonuje jednorazową reindeksację i kończy działanie) |
| `omnitron kb status` | Stan zdrowia i statystyki indeksu bazy wiedzy |
| `omnitron kb query <question>` | Testuje zapytanie względem bazy wiedzy |

## Kody wyjścia {#exit-codes}

| Kod | Znaczenie |
| --- | --------- |
| `0` | Sukces |
| `1` | Błąd ogólny (demon nieosiągalny, błąd autoryzacji/RPC, błąd konfiguracji, niezaliczona bramka lub element blokujący) |
| `2` | `JSON_OUTPUT_UNSUPPORTED`, niezgodność sumy kontrolnej `migrate verify`, niedostępny `OmnitronCluster` w `cluster status` lub niekompletne dowody `stack diagnose` / `release status` |
| `130` | Przerwano przez `Ctrl+C` (`SIGINT`) |

W połączeniu z wyjściem `--json` wystarcza to do sterowania dowolnym potokiem CI lub
agenta.

## Wskazówki {#tips}

- **`omnitron --json status | jq ...`** — przekieruj do jq, aby wykonać dowolne
  skryptowalne sprawdzenie.
- **`omnitron logs my-app -f --grep error`** — zawęź śledzenie logów do
  częstego wzorca.
- **`omnitron exec my-app users findById '"u_42"'`** — zwróć uwagę na
  ujęty w cudzysłów ciąg JSON dla argumentu.
- **`omnitron status` przed `up`** — sprawdzenie, co już
  działa, zapobiega przypadkowemu podwójnemu uruchomieniu.
- **`omnitron --json`** w przepływach pracy agentów — nigdy nie parsuj
  stylowanego wyjścia; nie jest ono stabilne.

## Wydania {#releases}

Polecenie `omnitron release` buduje i weryfikuje artefakty na podstawie commitów projektu oraz środowiska
uruchomieniowego. Podczas wywoływania `omnitron release build <project> --issuer <node> --run-id <id>`
flaga `--run-id` jest walidowana przed ustaleniem punktów odniesienia testów (nieprawidłowe lub puste identyfikatory
kończą działanie natychmiast z `outcome: 'not-started'` i kodem wyjścia `1`). Zobacz
[Wydania i weryfikacja](./releases.md), aby poznać polecenia budowania, atestacji,
przesyłania do magazynu artefaktów oraz retencji.

Użyj `omnitron release status <project>`, aby zobaczyć bieżące stany stosów, osiągalność
węzłów oraz liczbę aplikacji obok ich ostatnio odnotowanych wdrożeń.
`--json` zawiera te same dowody. Kod wyjścia `2` sygnalizuje niekompletną odpowiedź,
w tym niezgłoszoną bieżącą tożsamość wydania; nie wolno tego traktować jako
„nic nie wdrożono”. `release list` oraz `show` opisują artefakty kontrolera
i historię audytu, a nie twierdzenie, że te artefakty są obecnie uruchomione.

`omnitron release status <project> --inspect-installed` dodaje jawną inspekcję tylko do odczytu
zachowanych archiwów, skryptu startowego (bootstrap) i zgłoszonej kompilacji frameworka każdego stosu.
Nie powoduje to restartu aplikacji ani nie zmienia ich dowodów uruchomienia. Suma SHA-256
archiwum oraz liczba bajtów identyfikują każde pasujące wydanie katalogu; modyfikacje,
niejednoznaczne dopasowania i niedostępne backendy węzłów pozostają widoczne. JSON przechowuje te
wyniki w `installed`, oddzielnie od zweryfikowanych potwierdzeń uruchomienia i historii audytu.
Pasujący bootstrap jest sprawdzeniem częściowym, a nie dowodem całego zainstalowanego lub załadowanego kodu.
Operacja jest dostępna dla przeglądających i ograniczona limitami węzła, archiwum oraz czasu.

## Dodatkowe polecenia operacyjne {#additional-operational-commands}

| Polecenie | Zachowanie i ważne opcje |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uruchamia narzędzie kont projektu na zdalnym stosie. `--username` tworzy konto i zapisuje wygenerowane hasło w skarbcu; `--show` oraz `--census` służą do inspekcji. `--remove` wymaga podania identyfikatora konta. Projekt dostarcza własny model ról i implementację narzędzia. |
| `omnitron stack maintenance <project> <stack> [action]` | Domyślnie odpytuje bezpośrednio blokadę konserwacyjną bramki (rozróżniając błędy transportu, kanału danych, poleceń oraz JSON bez odczytywania zmiennych środowiskowych kontenera). `on --minutes 15` ustawia blokadę ograniczoną czasowo, a `off` ją zwalnia (odróżniając zatrzymane bramki od nieudanych inspekcji kontenera). Przekaż `--user-hold <hex>` z `--json` (co wyklucza `--minutes`, ściśle powiązane z wybranym zdalnym wydaniem stosu i przypisanym odbiorcą) dla zweryfikowanych akcji konserwacyjnych pary użytkowników `review`, `hold`, `verify` oraz `release`. |
| `omnitron remote restart <alias> <app>` | Restartuje wskazaną aplikację na zdalnym demonie zapisanym w ewidencji. |
| `omnitron fleet rollout import <runtimes...>` | Przyjmuje zapieczętowane kompilacje dla systemu Linux na koncie kontrolera. Identyczne importy ponownie wykorzystują niezmienny wpis w katalogu. |
| `omnitron fleet rollout builds` | Wyświetla listę commitów w katalogu, architektur, wersji Node oraz skrótów (digest). Obsługuje `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Zapisuje partię i rozpoczyna kwalifikację. `--stage` dystrybuuje pasujące kompilacje z katalogu. `--apply` wysyła plan do wykonania po zakwalifikowaniu wszystkich węzłów. `--wait` śledzi postęp kwalifikacji lub aktywacji. Użyj `--request-id <uuid>` do idempotentnego przesłania żądania. |
| `omnitron fleet rollout apply <id>` | Rozpoczyna zweryfikowaną aktualizację nadzorowanego backendu w zaplanowanej kolejności. |
| `omnitron fleet rollout status [id]` | Odczytuje zapisany plan (w tym `Selection revision at preflight <N>` / `preflightSelectionRevision`) oraz wynik dla każdego serwera. Użyj `--wait`, aby śledzić postęp. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Weryfikuje niepewny wynik na podstawie bieżących dowodów z węzła (użyj `--superseded-by` podczas uzgadniania względem nowszego zapieczętowanego commita). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|system-revalidate\|inspect-stage-fence\|recover-stage-fence` | Polecenia włączonej dostawy systemowej Linux, przyjmowania i kończenia odbiornika, pieczętowania przygotowania, jednorazowej ponownej walidacji wyboru uruchomienia oraz pasywnego odzyskiwania bariery etapowej (stage-fence). Zobacz [Dostawa systemowa Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Polecenia menedżera użytkowników Linux do włączenia tylko do odczytu, dostarczania par, wiązania planu oraz jednorazowego przekazania rezydentnego. Zobacz [Dostawa systemowa Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Zachowuje niezmienne pule zasobów statycznych pomiędzy wydaniami na zdalnym węźle lub lokalnie (`--local`). Zobacz [Niezmienne pule zasobów statycznych](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokalny przepływ pracy kustosza przez gniazdo Unix do dwustronnego zatwierdzania starszych powiązań infrastruktury za pomocą Ed25519 + X25519. Zobacz [Zachowane powiązania infrastruktury](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Sprawdza lokalnie zainstalowane narzędzia CLI dostawców Agent Studio oraz gotowość adapterów. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Łączy lokalny adapter subskrypcji z obszarem roboczym projektu lub pokojem planowania. Zobacz [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Buduje i instaluje Omnitron na węzłach zapisanych w ewidencji. Zacznij od `--dry-run`; `--keep` określa liczbę zachowywanych wersji. Nieczyste drzewo robocze wymaga opcji `--allow-dirty`. |
| `omnitron secret generate <key>` | Generuje sekret w skarbcu bez wypisywania jego wartości. `--bytes` przyjmuje wartości 16–1024, domyślnie 32; `--encoding` przyjmuje base64, base64url lub hex. |
| `omnitron secret copy <from> <to>` | Kopiuje wartość pomiędzy kluczami w skarbcu bez jej wypisywania. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generuje sparowane hasło RPC oraz wartość uwierzytelniania bitcoind. Wymaga `--user-key` oraz `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Sprawdza usługi na zdalnym hoście bez ich modyfikowania. Opcjonalne powtarzalne selektory: `--unit`, `--path`, `--snap`, `--config`. Klucze konfiguracyjne poświadczeń są odrzucane. |
| `omnitron audit` | Wyświetla zmiany w płaszczyźnie sterowania, od najnowszych. Filtruj za pomocą `--action`, `--resource`, `--actor` oraz `--before`. Przejdź do kolejnej strony za pomocą `--before-id <entry-id>`; nie łącz obu opcji kursora. `--limit` przyjmuje wartości 1–500, domyślnie 50. |

Tryby czyszczenia kont należą do narzędzia projektu: `--leftovers` wykonuje
inwentaryzację, `--leftovers rehearse` podgląda usunięcie w wycofanych transakcjach,
a `--leftovers apply` zleca zatwierdzone usunięcie. Przed zastosowaniem czyszczenia
sprawdź wyniki inwentaryzacji i politykę projektu.

Potwierdzenia planów floty udostępniają `backupOperations` dla każdego celu. CLI oraz Console
pokazują ich identyfikatory, rewizje i zasoby przed zastosowaniem planu. Ukończone
archiwa pozostają dostępne. Zakończona próba nie wymaga anulowania; zmienione lub
nowe aktywne próby wymagają ponownego przeglądu. Automatyczne wycofanie nie ma uprawnień
do anulowania kopii zapasowych rozpoczętych po zaplanowaniu.

## Odzyskiwanie floty i ingress hosta {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` prosi wybrany węzeł o odzyskanie
aktywacji pakietu na podstawie jego potwierdzenia. Użyj potwierdzenia wygenerowanego przez
odpowiednią operację; odzyskiwanie nie jest nowym wydaniem ani poleceniem do wdrażania dowolnych plików.

`omnitron infra ingress` obsługuje ingress należący do hosta niezależnie od stosów
aplikacji. Operacje sterowane manifestami używają `expectedGeneration` do sprawdzeń
compare-and-swap, dzięki czemu nieaktualny plan nie nadpisze nowszego stanu właściciela:

- `omnitron --json infra ingress configure <host.json>` — jednorazowa konfiguracja niezmiennego proxy hosta
- `omnitron --json infra ingress status` — odczyt skonfigurowanych i obserwowanych generacji, `ownerRevisions` oraz `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — weryfikacja przyjęcia tylko do odczytu (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — niezmienne przygotowanie (staging) + rzeczywiste `nginx -t` (`nativeConfigValidated: true`, zwraca `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — atomowa publikacja dowiązania symbolicznego + potwierdzenie przez loopback (obsługuje `preparedOwnerRevision` oraz początkowe starsze `takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — usunięcie jednego właściciela `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — wycofanie jednego właściciela z użyciem `fromGeneration`, `expectedGeneration` oraz `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — wycofanie początkowego przekazania starszego źródła o sekwencji 1 przed dołączeniem kolejnego dzierżawcy
- `omnitron --json infra ingress recover` — uzgodnienie przerwanej publikacji lub dziennika przejęcia

Zobacz [Publiczny ingress należący do hosta](./infrastructure.md#host-owned-public-ingress), aby poznać schematy manifestów i wymagania wstępne przejęcia.

Na potrzeby kontrolowanego okna konserwacyjnego zachowaj domeny właściciela, TLS oraz
zarezerwowane porty i użyj `[{ "path": "/", "deny": 503 }]` dla lokalizacji każdej trasy.
Zwaliduj i zastosuj zmiany przed modyfikacją usług lub montowań statycznych. HTTPS zwraca
`503`, `Retry-After: 60` oraz `Cache-Control: no-store`; pozostali właściciele zachowują swoje
trasy. Zachowaj poprzednią generację oraz konserwacyjną rewizję właściciela dla
`infra ingress restore`. Otwórz ruch dopiero po pomyślnym przejściu prywatnych testów gotowości.
Przywrócenie ingressu zmienia routing, a nie procesy aplikacji czy dane. Tryb konserwacji
utrzymuje się pomiędzy restartami demona aż do jawnej publikacji lub przywrócenia.

## Dostęp do Console i interaktywny SSH {#console-access-and-interactive-ssh}

`omnitron access` oraz `omnitron terminal` korzystają z tych samych usług i polityk co Console.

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

Zobacz [Dostęp do Console](./access.md), aby dowiedzieć się o wprowadzaniu haseł, paginacji kont i atomowych zmianach ról. Zobacz [Obszar roboczy SSH](./terminal.md), aby poznać niezależnie weryfikowane przypięcia hostów, własność sesji i rozłączanie skrótem `Ctrl+]`.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Podpisuje zweryfikowane włączenie na odłączonym od sieci hoście uruchomieniowym. Podaj `--key-file` oraz `--output`, aby zapisać publiczne podpisane włączenie. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Efektywne uprawnienia RPC z działającego demona |
| `omnitron access users` | Bezpieczny katalog kont z kursorem kontynuacji |
| `omnitron access create` | Tworzy konto z hasłem odczytanym z ukrytego monitu lub ze standardowego wejścia (stdin) |
| `omnitron access role` | Zmiana roli metodą compare-and-swap oraz unieważnienie sesji |
| `omnitron access revoke` | Unieważnia sesje konta |
| `omnitron node ssh-key` | Sprawdza lub jawnie dodaje do zaufanych odcisk palca hosta |
| `omnitron node ssh` | Interaktywna powłoka przez Xec |
| `omnitron terminal list` | Wyświetla sesje należące do bieżącego wywołującego |
| `omnitron terminal close` | Zamyka posiadany terminal |

## Obszar roboczy plików {#file-workspace}

`omnitron files` współdzieli audytowaną usługę plików Console. Polecenia obejmują `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` oraz `upload-abort`. Wszystkie obsługują `--json`; sprawdzane mutacje wykorzystują zaobserwowaną wartość `--version`. Dla pojedynczego katalogu `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` jawnie wybiera plik archiwum lub przywrócony folder; `archive-formats --node <source> --to-node <destination>` sonduje parę węzłów. Zobacz [Obszar roboczy plików](./files.md), aby poznać flagi, przykłady, własność, limity oraz odzyskiwanie.

JSON dla operacji zatrzymania i statusu stosu zawiera trwałe pole `stopOperation` z potwierdzeniem dla każdego węzła.
Utracona odpowiedź pozostaje niepotwierdzona, a CLI kończy działanie błędem, dopóki każdy wymagany węzeł
nie potwierdzi zatrzymania. Zobacz [potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops),
aby poznać zasady ponawiania, istniejące powiązania alokacji oraz wymagania wstępne aktualizacji.

## Zobacz też {#see-also}

- [Architektura](./architecture.md) — co robi każdy komponent
- [Demon](./daemon.md) — co faktycznie robią `up` / `down`
- [Dokumentacja usług](./services-reference.md) — warstwa RPC, do której
  odwołuje się każde polecenie CLI
- [Console](./console.md) — odpowiednik graficzny (GUI)
