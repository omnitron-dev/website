---
sidebar_position: 3
id: "pl/omnitron/cli"
slug: "/pl/docs/omnitron/cli"
title: "Dokumentacja CLI"
description: "Wyszukuj polecenia według zadań, sprawdzaj zakres autoryzacji przeglądów i znajduj odpowiednie przewodniki operatora."
locale: "pl"
canonicalId: "omnitron/cli"
canonicalSha256: "c270553b3796797a"
---

# Dokumentacja CLI {#cli-reference}

`omnitron <command>` to pojedynczy plik binarny. Polecenia zarządzające korzystają z Netron RPC
za pośrednictwem `~/.omnitron/daemon.sock`. Lokalne polecenia budowania, konfiguracji i migracji
wykonują się w procesie CLI; migracje aplikacji mogą być uruchamiane bez
działającego demona.

Użyj `omnitron <group> <command> --help`, aby sprawdzić opcje dostępne w Twojej instalacji. Ta strona odpowiada [rewizji źródłowej w indeksie API](../reference/api-index.mdx). Niektóre polecenia wymagają nowszego kontrolera niż ten zawarty w opublikowanym pakiecie.

## Sprawdzanie działającego węzła {#check-a-running-node}

Zacznij od sprawdzeń tylko do odczytu. Zastąp `edge` nazwą z listy.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Co chcesz wiedzieć | Gdzie szukać |
| --- | --- |
| Jaki kod wysłał żądanie? | Wersja CLI należy do maszyny uruchamiającej polecenie, nawet w przypadku żądania zdalnego. |
| Czy cały węzeł został zaktualizowany? | Porównaj pakiet i commit Git w każdym wierszu roli backend, owner i guardian. Przekazanie backendu może pozostawić pozostałe role na wcześniejszej kompilacji. |
| Czy obserwacja jest aktualna? | Sprawdź **Owner RPC**, wiek obserwacji oraz epokę właściciela przed interpretacją stanu procesu. |
| Dlaczego działająca aplikacja nie ma PID? | Grupa może zawierać kilka procesów. Rozszerz terminal i sprawdź wcięte wiersze procesów, aby odczytać ich nazwy, stany i numery PID. Myślnik oznacza, że dla danego wiersza nie podano PID. |
| Czy aplikacja jest gotowa do obsługi żądań? | Użyj `omnitron stack status <project> <stack>`, aby potwierdzić stan zdrowia i wydanie. Proces działający online może wciąż oczekiwać na zależność. |

Starsze węzły równorzędne mogą pomijać wersję lub procesy potomne. Traktuj wartość `not reported` jako brakujący dowód. Na potrzeby automatyzacji wywołaj `omnitron --json remote status edge` i sprawdź zwrócone role oraz generacje aplikacji.

## Inspekcja pojedynczego stosu {#inspect-one-stack}

Wybierz pytanie i wpisz nazwy z `omnitron stack list`. Ten
kreator formatuje wyłącznie polecenia tylko do odczytu. Nazwy pozostają w Twojej przeglądarce.
Uruchom wygenerowane polecenie samodzielnie względem docelowego kontrolera.

<StackInspection hydrate="visible" locale="pl" />

Na przykład zacznij od migawki, a następnie poczekaj na dwie zdrowe obserwacje
tych samych procesów. Zmień `reports` i `dev` na nazwę swojego projektu i stosu.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Dlaczego czekać dwukrotnie?** Między obserwacjami może uruchomić się proces zastępczy.
CLI sprawdza generację, PID oraz licznik restartów każdego procesu, a także
dowody wydania, uruchomienia i infrastruktury. Zmiana tożsamości
rozpoczyna nową parę obserwacji. Przekroczenie limitu czasu pozostawia stos nietknięty.

Jeśli brakuje warunku wstępnego, [sprawdź planowane zmiany](#stack-management)
przed podjęciem decyzji o uruchomieniu. W przypadku transferu zdalnego porównaj operację
z [rejestrem wdrożenia](#trace-a-deployment). Możesz także
[sprawdzić ten sam zakres w Console](./console.md#workspace-and-stack-scope).

## Opcje globalne {#global-options}

| Opcja / Zmienna środowiskowa              | Działanie                                                        |
| ----------------------------------------- | ---------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON czytelny maszynowo; wyłącza animacje ładowania i stylowanie |
| `--version`                               | Wyświetla wersję CLI                                             |
| `--help`                                  | Pomoc dla konkretnego polecenia                                  |

Polecenia obsługujące `--json` zwracają pojedynczy wynik `{ "ok": true, "data": ... }`
na stdout; błędy używają `{ "ok": false, "error": ... }` na stderr. Wyjście maszynowe
stanowi jawny kontrakt akcji. Nieobsługiwane polecenia odrzucają tę flagę **przed
załadowaniem lub wykonaniem swojej akcji**, z kodem wyjścia `2`, kodem błędu
`JSON_OUTPUT_UNSUPPORTED` oraz `outcome: "not-started"`; nie wykonują
operacji, by dopiero potem zgłosić błąd wyjścia. Dotyczy to również
`OMNITRON_OUTPUT=json`, poleceń zagnieżdżonych oraz aliasów.

Zadeklarowane polecenie JSON, które kończy działanie bez wyniku, zgłasza
`JSON_OUTPUT_CONTRACT_VIOLATION` oraz `outcome: "unknown"`. Jego operacja mogła się
zakończyć: sprawdź stan przed ponowieniem próby. Polecenia skończone walidują swoje wyjście
i opróżniają bufory stdout oraz stderr przed zakończeniem, dzięki czemu duże eksporty logów pozostają kompletne
podczas przekierowania potokiem do innego procesu. Sprawdzaj zarówno wynik JSON, jak i kod wyjścia.

## Indeks poleceń {#command-index}

| Grupa | Polecenia |
| ----- | --------- |
| **Cykl życia demona** | `up`, `down`, `ping`, `kill` |
| **Instalacja i wymiana backendu** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Lokalne aktualizacje środowiska uruchomieniowego** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Nadzór systemu operacyjnego** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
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
| **Zdalne** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [dostarczanie systemu Linux](./cluster.md#linux-system-delivery), [przygotowanie bramki](./releases.md#prepare-gateway) |
| **Klaster** | `cluster status`, `cluster step-down` |
| **Sekrety** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Wdrażanie** | `deploy [project]`, `deploy build` |
| **Infrastruktura i ruch przychodzący** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Potoki** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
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
startowych w prywatnym SQLite bez uruchamiania aplikacji. Wymaga uprawnień administratora,
korzysta z ograniczonych, oddzielnych procesów odczytujących i zwraca błędy dla poszczególnych aplikacji,
zachowując ostatnie poprawne metadane. Odczyty grafu pozostają dostępne dla obserwatorów.
Odświeżaj po przebudowaniu aplikacji lub zależności; sprawdzaj czasy źródła/przechwycenia oraz
ostrzeżenia o pokryciu za pomocą `project topology` lub `topology show`.

Użyj `omnitron topology refresh <project> <stack> --release <id>`, aby odczytać
deklaracje przygotowanego kandydata dla lokalnego stosu o niezależnym właścicielu.
Administrator może je przechwycić, gdy poprzednie wydanie nadal działa. Zobacz
[przygotowanie lokalnego wydania](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` porównuje zadeklarowaną
politykę `capacity` stosu ze skonfigurowanymi, gotowymi i planowanymi replikami oraz
opcjonalnie umieszcza kwalifikujące się dodania w szkicu topologii.

`omnitron topology show <project> <stack>` odczytuje skonfigurowane, pożądane i obserwowane
rozmieszczenie. `export` zapisuje przenośny JSON; `draft <project> <stack> <file>` zapisuje
szkic chroniony rewizją; `plan` go waliduje; `apply <project> <stack> <plan-id>`
akceptuje ten cel. Akceptacja nie zmienia wykonywalnej konfiguracji ani nie uruchamia
migracji. Zobacz [przegląd topologii, uprawnienia i limity](./topology.md).

## Migracje bazy danych {#database-migrations}

`omnitron migrate [status|verify|up|down]` domyślnie używa pliku `omnitron.migrations.ts`.
`--config` wybiera konfigurację; `--daemon` jawnie wskazuje bazę danych
demona. `up --dry-run` wyświetla podgląd, `up --to NAME` wybiera prefiks, a
`down --steps N` wycofuje sufiks. `verify` kończy działanie kodem 2, gdy integralność jest
nieznana lub niezgodna. Bezpośrednie `up` i `down` wymagają samodzielnej instalacji. W przypadku zmiany schematu kontrolera klastrowego użyj weryfikowanego przepływu pracy schematu backendu. Zobacz [konfiguracja i odzyskiwanie migracji](./migrations.md).

## Zastępowanie backendu {#backend-replacement}

`backend status --json` informuje, czy uruchomiony demon obsługuje wykonywanie
rezydentne. `backend upgrade <sealed-dist> [--from-check <file>] --check` waliduje kandydata oraz
artefakt wycofania. Bez `--check` zastępuje wyłącznie backend działający w trybie rezydentnym.
`backend abort <checkpoint>` anuluje przygotowanie przed wycofaniem poprzednika;
`backend recover <checkpoint>` odmawia wywłaszczenia niepowiązanego działającego backendu; może uzgodnić zweryfikowanego następcę, gdy publikacja wyboru startowego została przerwana.
Przekaż `--check` (`omnitron --json backend recover <checkpoint> --check`), aby wykonać
inspekcję przerwanej aktywacji w trybie tylko do odczytu, gdy publiczne API backendu jest
niedostępne; `--check` nigdy nie przyznaje sterowania, nie zapisuje potwierdzeń ani nie uruchamia backendu.
Wykonanie zweryfikowanego odzyskiwania (`--review <sha256>`) wymaga jawnego trybu:
`--certified-source` (bez punktu kontrolnego; dla zarządzanej instalacji użytkownika w systemie macOS, której
przywrócone przygotowane źródło opublikowało certyfikat gotowości, a następnie zakończyło działanie w stanie
wstrzymania `unconfirmed`), `--current-state` (bez punktu kontrolnego) lub
`--certified-candidate` (który wymaga zarówno argumentu pozycyjnego `<checkpoint>`, jak i
opcji `--check` albo `--review <sha256>`). Przekazanie `--review` z samym
argumentem pozycyjnym `<checkpoint>` bez `--certified-candidate` jest odrzucane, aby
inspekcja nie mogła przypadkowo uruchomić odzyskiwania.

`omnitron backend install <sealed-runtime>` kopiuje zweryfikowane wydanie do pamięci trwałej bez aktywacji. `omnitron backend installation [--recovery] --json` raportuje jego wybór startowy, nieukończoną aktywację oraz (z flagą `--recovery`) rekordy odzyskiwania. `omnitron backend select <sha256>` wybiera zainstalowane wydanie tylko wtedy, gdy backend i właściciel wykonywania są zatrzymani. Działające instalacje używają `backend upgrade`; zatwierdza ono wybór po osiągnięciu gotowości i zachowuje możliwość wycofania. Stabilnym programem uruchamiającym jest `$OMNITRON_HOME/runtime/bin/omnitron`.

Program uruchamiający podąża za wybranym CLI, zachowując jednocześnie oddzielny mechanizm rozruchowy zarządzania na potrzeby odzyskiwania. Jeśli poprzednia aktualizacja pozostawiła program uruchamiający w starszym wydaniu, uruchom `omnitron backend launcher --json` za pomocą bieżącego CLI. Weryfikuje to wybrane zainstalowane środowisko uruchomieniowe i atomowo odświeża program uruchamiający pod blokadą instalacji. Nie wybiera to innego backendu ani nie restartuje usług czy aplikacji, a także odrzuca nieukończoną aktywację. Rutynowe wywołania pomocy i wersji odczytują prywatny wybór bez powtarzania pełnego dopuszczenia artefaktu backendu; uruchomienia i przejścia backendu nadal weryfikują kompletne zapieczętowane środowisko uruchomieniowe.

Przed zaplanowaniem restartu właściciela zainstaluj kandydata, a następnie uruchom jego CLI względem instancji.

```sh
omnitron --json backend select <installed-sha256> --check
```

Wynik identyfikuje bieżące i proponowane wydanie oraz zakres migracji;
jego JSON zgłasza również `directPairRestartProtocol: 1`, gdy bezpośrednie zastąpienie na zimno A→C
jest obsługiwane, oraz `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) dla aplikacji usług użytkownika zarządzanych przez kontroler, które
wymagają świeżego dostarczenia lub sprawdzenia potwierdzenia przed przełączeniem właściciela. Możesz uruchomić to sprawdzenie, gdy aplikacje są w trybie online. Wybór powtarza sprawdzenia pod blokadą instalacji po zatrzymaniu backendu i właściciela. Niezależnie nadzorowany worker z wyłączoną koordynacją klastra porównuje swój kompletny rejestr migracji SQLite w obu wydaniach. Kontrolery, dołączone workery i instalacje bez potwierdzonej roli zarządzanej porównują oba rejestry. Zmienione migracje workera wymagają oddzielnego przejścia danych. Pomyślne sprawdzenie wyboru na zimno nie potwierdza zgodności działającego właściciela. W tym celu użyj `backend upgrade --check`.

Przegląd backendu na ciepło wymaga `backendHandoffReviewProtocol: 1` na kontrolerze
i strażniku. `backend upgrade <sealed-dist> --check --json` raportuje zweryfikowany
kontroler, skrót konfiguracji oraz dokładne próby kopii zapasowych. Zastosowanie może anulować
wyłącznie te własne próby poprzez ich rewizje dziennika. Kandydat nadal
waliduje zamrożony punkt kontrolny przed wycofaniem poprzednika; przegląd nie publikuje
certyfikatu odzyskiwania. Nieznane wyniki i nowe próby kopii zapasowych blokują przejście.
Samodzielna aktualizacja uzyskuje świeże dopuszczenie w tym poleceniu; oddzielne `--check`
jest inspekcją, a nie trwałym zatwierdzeniem. Plany floty i local-sync zachowują swoje
zweryfikowane uprawnienia między wywołaniami.

Dla obsługiwanych niezależnych usług `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` zapisuje prywatny plan przejścia. `omnitron backend guardian apply <plan> [--check]` waliduje go lub stosuje/wznawia, zachowując właściciela wykonywania oraz procesy aplikacji. Istniejące wydanie backendu zostaje przywrócone pod zaktualizowanym strażnikiem.

`omnitron backend schema prepare <sealed-runtime>` odczytuje główną bazę danych i zapisuje plan dla jawnie zweryfikowanych, zgodnych rozszerzeń. `omnitron backend schema apply <plan>` stosuje go lub wznawia pod współdzieloną blokadą migracji. Po wycofaniu `prepare <sealed-runtime> --from-plan <applied-plan>` wiąże to samo już zastosowane rozszerzenie z poprawionym kandydatem, sprawdzając oryginalne środowiska uruchomieniowe i dokładną historię bazy danych. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` wymaga dokładnie tego zastosowanego planu do aktualizacji lub wycofania między jego dwoma zapieczętowanymi wydaniami. Starsze pomosty, zmienione definicje, obce bazy danych oraz lokalne przejścia schematu węzła są odrzucane.

**Od wersji Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` dopuszcza wybór na zimno po już zastosowanym rozszerzeniu głównej bazy danych. Sprawdza ono prywatne opublikowane potwierdzenie, oryginalne zapieczętowane wydania, rzeczywistą bazę danych oraz pełną historię migracji. Późniejszy kandydat musi mieć dokładnie takie samo drzewo migracji bazy głównej i węzła jak cel planu. Polecenie jedynie sprawdza bazę danych; ani nie stosuje migracji, ani nie zatwierdza nowego rozszerzenia. Rzeczywisty wybór nadal wymaga zatrzymanego backendu i właściciela. `--check` wykonuje również standardowy przegląd infrastruktury i może odmówić, jeśli inna operacja pozostaje nierozwiązana.

Użyj CLI kandydata dla `backend upgrade --check`. Sprawdza ono zadeklarowane kontrakty cyklu życia właściciela przed opróżnieniem lub delegowaniem; niezgodny właściciel wymaga zaplanowanego przejścia właściciela. `backend status --json` zawiera `execution.ownerCapabilities`, gdy backend je raportuje.

### Odzyskiwanie po awarii właściciela wykonywania {#recover-after-an-execution-owner-crash}

Nieczyste zakończenie działania właściciela może pozostawić działające procesy aplikacji. Nowy właściciel nie może
przejąć ich natywnych uchwytów procesów, a zwykłe uruchomienie odmawia akceptacji nieczystego potwierdzenia z tego samego
rozruchu. Zachowaj dowody awarii i przygotuj specyficzne dla węzła opróżnianie
oraz wycofanie przed zatrzymaniem pozostałych przy życiu aplikacji.

W systemie macOS z launchd lub Linux z usługami systemowymi systemd polecenie
`omnitron backend owner-reconcile prepare <worker-pids>` pieczętuje prywatny plan
odzyskiwania. Podaj każdy
odnotowany przed awarią PID aplikacji, workera i procesu potomnego jako listę rozdzieloną przecinkami,
włączając procesy inne niż Node. Plan wiąże czasy życia procesów, rozruch
hosta, skonfigurowane usługi, dziennik kontrolera oraz nieczyste potwierdzenie właściciela. System Linux
zapisuje również skonfigurowane grupy cgroup; macOS zapisuje domenę launchd, natywną sesję
rozruchu, zaobserwowane procesy potomne oraz ich zachowane grupy procesów. Polecenie
zapisuje wyłącznie prywatne rekordy planu/pieczęci; nie otwiera bazy SQLite, nie zatrzymuje usług ani nie
wysyła sygnałów do aplikacji. Zmienione lub starsze niezapieczętowane plany wymagają ponownego przygotowania.

Po oddzielnie zatwierdzonym opróżnieniu polecenie `omnitron backend owner-reconcile acknowledge
<absolute-plan>` wymaga, aby stare tożsamości właściciela były martwe, obie skonfigurowane
usługi zatrzymane, zaobserwowane grupy własności puste, każdy odnotowany czas życia zakończony,
a gniazda wykonywania nieobecne w jądrze systemu. Nieznane lub niekompletne obserwacje,
zmieniona konfiguracja, dziennik, sesja rozruchu lub plan uniemożliwiają odzyskiwanie. Usunąć można wyłącznie udowodnione
nieaktualne gniazdo właściciela. Oryginalne nieczyste potwierdzenie jest archiwizowane; nigdy nie jest
zmieniane tak, aby twierdzić, że nastąpiło czyste zamknięcie.

W systemie macOS dowód ten obejmuje dostarczone tożsamości, zaobserwowane procesy potomne oraz
zachowane grupy procesów. Zwykli użytkownicy launchd nie mają izolacji równoważnej cgroup:
już odłączony i przepięty do innego rodzica proces, nigdy nieodnotowany w tej
grupie, nie może zostać niezawodnie wykryty. Uwzględnij niezależnie odnotowane procesy potomne
i przeprowadź audyt opróżniania; nie traktuj pustego wyniku wyszukiwania po nazwie procesu jako dowodu.
Wszystkie natywne obserwacje `ps`, `launchctl`, `sysctl` i `lsof` muszą zakończyć się powodzeniem.

Bariera rozruchu w systemie macOS używa `kern.bootsessionuuid`, współdzielonego z inspekcją
czasu życia procesów. Historyczny tekst `kern.boottime` może ulegać dryfowi podczas ciągłej pracy
tego samego jądra; zmieniony znacznik czasu nigdy nie dowodzi ponownego uruchomienia. Brudne starsze potwierdzenie wymaga
jawnego uzgodnienia nawet wtedy, gdy jego tekst się różni. Świeży plan wiąże bieżący
UUID, zachowując kompletne oryginalne potwierdzenie i jego skrót. Stare plany oparte
na tekście czasu rozruchu muszą zostać przygotowane ponownie. Rzeczywiście czyste starsze potwierdzenia pozostają
uprawnione do normalnego uruchomienia. Starsze lub zniekształcone tożsamości modułu zapisu dziennika pozostają
niepotwierdzone, dopóki ich PID żyje; diagnostyka wyjaśnia niepewność, a
odzyskiwanie postępuje dopiero po ustaleniu natywnego zakończenia procesu.

Zgodny właściciel zastępczy konsumuje potwierdzenie jednorazowo pod blokadą jądra
przed uruchomieniem aplikacji. System Linux używa `flock`; macOS używa natywnego
`lockf`. Node zachowuje zablokowany deskryptor pliku po zakończeniu działania programu pomocniczego; śmierć
procesu zwalnia go bez usuwania pliku blokady lub polegania na nieaktualnym PID. Trwały
rekord zużycia zapobiega również ponownemu odtworzeniu, gdy końcowa publikacja potwierdzenia zawiedzie.
Te prywatne rekordy chronią przed przypadkowymi wyścigami i przerwanym odzyskiwaniem;
nie stanowią one poświadczeń wobec innego procesu o tym samym UID systemu plików.

Nieudane uruchomienie wymaga świeżego planu i świeżych dowodów natywnych. Starsze środowisko uruchomieniowe
bez tego kontraktu odzyskiwania może zostać przywrócone dopiero po tym, jak następca
zakończy rzeczywiście czyste zamknięcie. Nie obiecuj bezwarunkowego wycofania do starej binarki
po kolejnej awarii właściciela. Automatyczne przejmowanie osieroconych procesów nie jest
zaimplementowane.

Zobacz [wymagania, pierwsze przejście i odzyskiwanie](./backend-handoff.md).

## Lokalne aktualizacje środowiska uruchomieniowego {#local-runtime-updates}

`omnitron runtime` odpowiada za weryfikację artefaktów natywnych. `omnitron runtime update`
odpowiada za poddane przeglądowi przejście lokalnego nadzoru, Console oraz zapisanych stosów.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron runtime verify <directory>` | Weryfikuje zapieczętowane pliki, dowiązania, bity wykonywalności oraz zgodność z hostem bez uruchamiania kandydata |
| `omnitron runtime update prepare <runtime>` | Instaluje zweryfikowanego kandydata i zapisuje bieżącą instalację, wybrane stosy, infrastrukturę oraz plan odzyskiwania |
| `omnitron runtime update apply <digest>` | Ponownie sprawdza i jednokrotnie stosuje dokładnie ten plan o podanym skrócie SHA-256 |
| `omnitron runtime update status [digest]` | Odczytuje trwałe potwierdzenie w trybie offline. Podanie skrótu sprawdza również zainstalowanego kandydata. |
| `omnitron runtime update reconcile <digest>` | Akceptuje w pełni zaobserwowanego kandydata obsługującego ruch bez zatrzymywania, uruchamiania ani ponawiania operacji |
| `omnitron runtime update recover <digest>` | Zwalnia przerwane dopuszczenie przed zamknięciem albo przywraca i sprawdza poprzednią instalację po przejściu procesu |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Wyświetla podgląd lub wznawia aplikacje odroczone po aktualizacji środowiska uruchomieniowego względem zapisanego skrótu planu |
| `omnitron runtime update reserve` | Wstępnie alokuje docelowy kontener Console bez zatrzymywania działających usług |
| `omnitron runtime update discard` | Zwalnia nieużywaną rezerwację kontenera Console zapisaną przez tę instancję |

Ustaw `OMNITRON_UPDATE_PROGRESS=1`, aby emitować zdarzenia postępu rozdzielone znakami nowej linii na
stderr podczas wykonywania `omnitron --json runtime update`. Dla niezmienionego zakresu
deweloperskiego w czystej kopii roboczej Omnitron polecenie `pnpm exec xec update local-auto --status`
sprawdza bieżące potwierdzenie, a `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
wyświetla podgląd lub stosuje kolejny zakwalifikowany commit za pośrednictwem `local-sync` (ponownie wykorzystując
zweryfikowane zainstalowane środowisko uruchomieniowe oraz pasujący przygotowany plan z poprzedniego
uruchomienia `--dry-run`, jeśli nic się nie zmieniło). Ustaw `OMNITRON_DEV_BUILD_ENV`, aby dodać do listy dozwolonych
dodatkowe zmienne środowiskowe kompilatora w lokalnych kompilacjach wielokrotnego użytku.

Aby sprawdzić postęp podczas lokalnej aktualizacji, uruchom `omnitron runtime update status`.
Agenci mogą użyć `omnitron --json runtime update status --journal`,
aby odczytać potwierdzenie nawet wtedy, gdy demon nie działa lub kandydat jest niedostępny.
Pole `receipt.phaseEnteredAt` zapisuje moment pierwszego wejścia mechanizmu aktualizującego w każdą fazę.
Aby uzyskać zweryfikowaną ścieżkę pliku wykonywalnego, wywołaj `omnitron --json runtime update status <digest>`.

Uruchom Xec z czystej kopii roboczej Omnitron, aby przygotować aktualizację.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Przejrzyj zwrócony zakres, warunki gotowości oraz ograniczenia odzyskiwania przed
zastosowaniem planu. Polecenie `pnpm exec xec update local-sync --review <digest>` wykonuje
przejście i może zrestartować wymienione aplikacje. Sprawdź
`pnpm exec xec update local-sync --status` po przerwanej odpowiedzi; nie
powtarzaj niepewnej operacji. Jeśli kandydat już obsługuje stan poddany przeglądowi,
użyj `pnpm exec xec update local-sync --review <digest> --reconcile`.
Przywracanie wykorzystuje `pnpm exec xec update local-sync --review <digest> --rollback`.
Katalog pamięci podręcznej musi być prywatny dla bieżącego użytkownika. Xec ponownie wykorzystuje zweryfikowane
środowisko uruchomieniowe dla tego samego commita i natywnego producenta Node; zmieniona kopia robocza wymaga
nowego przygotowania. W deweloperskiej kopii roboczej odnajduje również ukończoną
lokalną kompilację wydania dla dokładnie tego samego commita, platformy, architektury oraz wersji Node.
Bajty są weryfikowane lokalnie przed użyciem, bez kolejnego budowania, kopiowania archiwów ani
żądania CI. Nieprawidłowy wybrany artefakt nie przechodzi weryfikacji zamiast po cichu
wycofywać się do innej kompilacji. Przygotowanie nie aktywuje środowiska uruchomieniowego.

**Od wersji Omnitron 0.4.13:** przygotowanie hosta zachowuje lokalny dla procesu dowód systemu plików
dla zweryfikowanego celu. Ponowne użycie sprawdza tożsamość, uprawnienia,
własność i czas zmiany każdego wpisu bez ponownego odczytywania tej samej zawartości. Zmieniony plik,
dowiązanie lub manifest unieważnia ten dowód; przywrócenie starych bajtów nie może go wskrzesić.
Nowy proces lub odrębna kopia przeprowadza weryfikację niezależnie. Zserializowana ścieżka i
skrót SHA-256 nigdy nie upoważniają do pominięcia weryfikacji.

Pakowanie kopiuje jednocześnie do czterech niezależnych pakietów. Instalacja opróżnia bufory
maksymalnie 16 zwykłych plików jednocześnie, a następnie katalogów po ich elementach potomnych. Każda
faza czeka na dopuszczone operacje wejścia/wyjścia przed zwróceniem błędu, a instalacja
publikuje wynik dopiero po pomyślnym zakończeniu weryfikacji i utrwaleniu danych. Te ograniczenia zmniejszają
pracę sekwencyjną bez zmiany dopuszczania kopii zapasowych, stanu bieżącego ani wycofywania zmian.

W kompilacjach repozytorium Omnitron zawierających `1ffcb13c` polecenie `local-stage` zwraca
potwierdzenie instalacji, gdy tylko zapieczętowane środowisko uruchomieniowe zostanie zainstalowane. `local-sync`
zwraca przygotowany plan do przeglądu. Osobny proces odzyskuje tymczasowy
katalog kompilacji. Zachowaj tę samą wartość `OMNITRON_DEV_CACHE` podczas sprawdzania czyszczenia.

Uruchom `pnpm exec xec update local-cleanup --status`, aby zobaczyć każdy zarejestrowany
obszar roboczy, jego ostatnią próbę usunięcia oraz ewentualne błędy, albo
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`,
aby sprawdzić i wycofać nieużywane zainstalowane środowiska uruchomieniowe w katalogu
`$OMNITRON_HOME/runtime/releases/` (z ochroną 5 najnowszych wersji, niedawno
modyfikowanych drzew oraz odwołań aktywnych, wycofania i Dockera). Po przerwaniu uruchom
`pnpm exec xec update local-cleanup`, aby wznowić proces. Czyste lokalne commity ponownie wykorzystują
zweryfikowane zamrożone drzewo `node_modules` pod blokadą `.runtime-build.lock`, a kontrola miejsca na kompilację
automatycznie wykrywa wolumeny podkładowe obrazów dysków macOS (podnieś dolny próg 1/64
pojemności, ograniczony do 1–8 GiB, za pomocą `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Pomocnicze podpolecenia aktualizacji Xec obejmują także `xec update revalidate`,
`xec update reattest`, `xec update deploy` (obsługujące zarówno systemd w systemie Linux, jak i
polityki menedżera użytkownika `kind: 'user'`), `xec update host-auto`,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--dry-run] [--review <digest>]`
(wycofuje nieaktualny wpis dziennika `pending: 'prepare'` po zaakceptowanej instalacji
bezpośredniej; nigdy niepewnego zastosowania), `xec update fetch <commit> ... --baseline-catalog <file>`
(oddziela pobieranie archiwów od blokad odczytu) oraz `xec host-operator <commit> ... --user-pair`
(rejestruje zweryfikowane archiwum menedżera użytkownika w `$OMNITRON_HOME/user-pair-operators/<review>`).
Worker sprawdza tożsamość
katalogu oraz blokadę kompilacji przed usunięciem. Zainstalowane środowisko uruchomieniowe i potwierdzenie
aktualizacji pozostają dostępne przez cały czas trwania czyszczenia.

Przygotowanie jest operacją tylko do odczytu względem działających zadań. Jego plan wymienia dokładnie
te lokalnie posiadane próby kopii zapasowych, które zastosowanie aktualizacji może anulować. Operacje przywracania,
nieznane wyniki oraz operacje bez potwierdzonej własności lokalnej nadal blokują
dopuszczenie; nigdy nie są traktowane jako pomyślne anulowanie.

Stan zdrowia przygotowanej aplikacji pozostaje progiem akceptacji aż do końcowej
weryfikacji. Podczas `apply` gorszy stan zdrowia zostaje odrzucony przed dopuszczeniem lub zmianami
procesów; przeglądany plan nie jest zastępowany słabszą linią bazową. Sama poprawa
zachowuje skrót planu. Pozostałe zmiany, w tym generacja aplikacji,
konfiguracja, role oraz infrastruktura, nadal wymagają dotychczasowych sprawdzeń.
Podglądy infrastruktury przy zimnym starcie walidują zachowane generacje bramek z kopii roboczych projektów
i oznaczają odrzucenia typowanymi kodami `issue`
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), dzięki czemu niesprawna lub niezweryfikowana usługa równorzędna
jest zgłaszana odrębnie od samej bramki.
Nie czyni to rotacji workera zgodnej z wcześniejszym planem. Zobacz
[granice implementacji i aktywacji](./backend-handoff.md#choose-the-update-mechanism).

Prywatna migawka restartu zachowuje pełny skrót integralności. Porównywanie jej
intencji restartu wyklucza jedynie znaczniki czasu `loadedAt` projektów, dzięki czemu ponowne wczytanie identycznych
definicji nie unieważnia planu. Konfiguracja, kolejność uruchamiania, środowisko,
wybory wydań oraz tożsamości właściciela i zasobów pozostają powiązane.

Końcowa akceptacja obserwuje role, aplikacje, stan zdrowia, obserwatory źródeł, zachowane
definicje uruchamiania, Console oraz kontenery natywne w ramach jednego 15-minutowego limitu czasu.
Jawnie oczekujące uruchomienie lub obserwacja gotowości może ustabilizować się w tym
limicie. Zmieniona intencja lub obca własność powoduje natychmiastowe odrzucenie. Utracony odczyt lub
wygasła obserwacja zapisuje stan `recovery-required` bez automatycznego wycofywania
potencjalnie sprawnego kandydata. Sprawdź potwierdzenie i uzgodnij pełny
stan obsługujący ruch albo zażądaj odzyskiwania; żadna z tych operacji nie powtarza niepewnego uruchomienia.

Interfejs CLI zbudowany z rewizją `af43c7e3` zgłasza przekroczony limit czasu w `details.timeoutMs`.
Gdy podsystem dostarczył oczekującą obserwację, `details.lastObservation`
określa jej etap, powód oraz ewentualnie zgłoszony identyfikator PID. Ten sam powód pojawia się w
`receipt.error` podczas sprawdzania aktualizacji w trybie offline. Obserwacja `console`
może wskazywać oczekującą publikację Console. Obserwacja `applications` może
wskazywać nazwę aplikacji oczekującej na nową generację procesu.

Zastosowanie przejrzanego skrótu najpierw zapisuje stan `draining`. W kompilacjach zawierających
`d52ccdde` plan z `consolePublication` alokuje nowy kontener nginx,
podczas gdy bieżąca usługa Console i aplikacje nadal obsługują ruch. Jego natywny identyfikator, port,
konfiguracja oraz zamontowana kompilacja muszą być zgodne z planem. Potwierdzenie zapisuje moment
rozpoczęcia i zakończenia alokacji w `consoleAllocation.target`. Gdy stara instancja
Console zwolni swój adres, kontroler uruchamia ten sam kontener i odczytuje
jego sygnaturę kompilacji przez HTTP. Utracona odpowiedź Dockera jest uzgadniana względem zapisanego identyfikatora.

Na instancji macOS z kompilacją `d52ccdde` daemon launchd może zakończyć zatrzymywanie usługi,
podczas gdy jej pierwotny kontener nginx nadal zajmuje nazwę i port Console. W
takim przypadku aktualizacja zgłasza błąd `The canonical Console belongs to another
allocation` i wstrzymuje uruchamianie aplikacji. Ten sam błąd może zablokować odzyskiwanie
w tej kompilacji. Sprawdź pierwotny identyfikator w `plan.consolePublication.containerId`,
potwierdzenie alokacji oraz kompilację serwowaną przez HTTP przed zaplanowaniem
odzyskiwania wspomaganego przez operatora. Zachowaj istniejący kontener i jego konfigurację
do czasu ustalenia tożsamości instancji obsługującej ruch.

Koordynator zbudowany z `d1068168` weryfikuje po nadzorowanym zamknięciu, który kontener zajmuje nazwę publiczną. Przed uruchomieniem wybranego kontrolera zwalnia on zweryfikowanego poprzednika według jego pełnego identyfikatora Docker ID. Jeśli Docker utraci odpowiedź, odzyskiwanie obserwuje ten identyfikator na podstawie tego samego pokwitowania wycofania. Inny kontener pod nazwą publiczną blokuje operację. Ponowne sprawdzenie gotowej alokacji zachowuje czas, w którym po raz pierwszy osiągnęła ona gotowość.

Podczas dopuszczenia kontroler wstrzymuje nowe kopie zapasowe i może anulować nieukończone próby wymienione w planie. Próba, która już się zakończyła, jest odnotowywana bez ponownego jej odtwarzania. Następnie, przed zatrzymaniem jakiegokolwiek procesu, kontroler wymaga aktualnego certyfikatu odzyskiwania oraz niezmienionej intencji restartu. Nowa próba utworzenia kopii zapasowej lub zmiana aktywnej rewizji wymaga nowego przeglądu. Obsługujący kontroler ogłasza `runtimeRestartAdmissionProtocol: 1` dla tego kontraktu dopuszczenia.

Wstrzymanie przetrwa wymianę backendu: nowy kontroler odczytuje to samo natywne pokwitowanie aktualizacji przed przywróceniem harmonogramów i dopuszczeniem efektów kopii zapasowych. Zapisane harmonogramy zostają wznowione po trwałym zapisaniu statusu `accepted`, `rolled-back` lub `aborted`, nawet jeśli odpowiedź CLI została utracona. W czasie blokady pojedynczy obserwator o ograniczonym zakresie ponownie sprawdza pokwitowanie po upływie jednej sekundy. Nigdy nie usuwa on nieznanych roszczeń dotyczących kopii zapasowych ani nie nadpisuje harmonogramów operatora. Polecenie `omnitron backup schedules` raportuje to wstrzymanie; jego pole JSON `admission` zawiera skrót i fazę aktualizacji albo powód `unconfirmed`, jeśli brakuje dowodu lub jest on nieprawidłowy.

Jeśli dopuszczenie nie powiedzie się przed zamknięciem, aktualizacja zwalnia własne wstrzymanie i zapisuje status `aborted`; aplikacje działają dalej bez restartu wycofującego. Utracone potwierdzenie zwolnienia pozostawia w pokwitowaniu fazę `draining`. Odzyskanie tej fazy zwalnia wyłącznie dopuszczenie tego samego planu, bez zatrzymywania ani przywracania aplikacji. Polecenie `omnitron backend status` nadal raportuje całą aktywność i blokery odzyskiwania.

Backend wycofania musi również obsługiwać zweryfikowane uruchamianie stosu, chyba że każdy stos ma już dokładnie ten sam zapisany przegląd zachowania infrastruktury. Instalacja nowego kandydata nie dodaje tej możliwości do poprzedniego środowiska uruchomieniowego. W przypadku starszej instalacji najpierw sprawdź przejście obejmujące wyłącznie backend za pomocą `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`. Po przeglądzie i aktywacji tego przejścia przygotuj `local-sync` ponownie. Krok dotyczący samego backendu zachowuje właściciela i aplikacje; kolejny plan lokalny obejmuje ich restart i zatrzymuje zaktualizowany backend na potrzeby wycofania właściciela. Zobacz [przekazanie backendu](./backend-handoff.md), aby poznać jego zakres i kontrakt odzyskiwania.

Weryfikatory programowe importują `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` lub `runtimeDigestRecord` z `@omnitron-dev/omnitron/runtime-artifact`. Funkcja `inspectRuntimeArtifact` zwraca sprawdzenie `assertUnchanged()` dla zweryfikowanej migawki systemu plików (`RuntimeArtifact`). Zmieniona migawka unieważnia dowód; nie stanowi on trwałego upoważnienia do wykonania ani aktywacji.

## Śledzenie wdrożenia {#trace-a-deployment}

Otwórz **Projects → Deployments** i wybierz docelowy stos. Dopasuj identyfikator wydania i odbiorcę do śledzonej operacji. Zakończony transfer potwierdza jedynie dostarczenie. Przed zamknięciem okna sprawdź uruchomienie oraz kondycję każdej generacji.

| Etap | Polecenie i dowód |
| --- | --- |
| Budowanie | `omnitron release plan-build <project> <stack>` zapisuje definicję Pipeline dla wybranego wystawcy oraz przypiętych commitów projektu i frameworka. Przejrzyj plik wyjściowy przed zapisaniem. |
| Inspekcja | `omnitron pipeline show <id>` odczytuje zapisaną definicję, w tym wartości środowiskowe. Zachowaj dane wyjściowe jako poufne. Do sprawdzenia wykonania użyj `omnitron pipeline status <runId>`. |
| Weryfikacja kopii odzyskiwania | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` weryfikuje zatrzymaną kopię PostgreSQL i MinIO na węzłach objętych rejestrem. |
| Próba migracji | `omnitron stack prepare-rehearsal <project> <stack> <release>` korzysta z uruchomienia weryfikacji fizycznej. Następnie `omnitron stack rehearse-migrations <project> <stack> <release>` uruchamia zweryfikowany rejestr aplikacji na tej prywatnej kopii. |
| Test powrotu po zapisach | `omnitron stack plan-recovery <project> <stack> <release>` tworzy definicję powiązaną z wydaniem powrotnym, commitem sondy i węzłem QA. Jej krok QA uruchamia `omnitron pipeline qualify-recovery` z przypiętym weryfikatorem i danymi wejściowymi. |
| Sprawdzenie dopuszczenia | `omnitron stack check-release <project> <stack> <release>` informuje, czy cel akceptuje to wydanie. Przejrzyj blokery przed zatrzymaniem czegokolwiek. |

### Odzyskiwanie utraconej odpowiedzi {#recover-a-lost-reply}

Najpierw sprawdź pierwotne uruchomienie za pomocą `omnitron pipeline reconcile <runId>`. Uzgadnianie odczytuje pokwitowania. Sam brak odpowiedzi nie pozwala stwierdzić, czy odbiorca już wykonał akcję.

- Dla wybranego wydania **potwierdź działające generacje** za pomocą `omnitron stack confirm-start <project> <stack>`. Podaj pierwotne `--release`, skrót `--manifest` oraz `--node-id`. Sprawdza to działające aplikacje bez uruchamiania kolejnej kopii.
- W przypadku pełnego zatrzymania **potwierdź pierwotną operację** za pomocą `omnitron stack confirm-stop <project> <stack>`. Dopasuj `--operation`, `--source-node` i `--source-host` do zweryfikowanego zatrzymania.
- W przypadku przerwanej aktualizacji lokalnej polecenie `omnitron runtime update resume-apps <digest> <project> <stack>` wyświetla podgląd aplikacji pominiętych po niepowodzeniu warunku wstępnego. Zweryfikuj proponowaną listę przed podaniem `--review`.

### Inspekcja przerwanej instalacji {#inspect-an-interrupted-installation}

W przypadku przerwanego etapu pasywnego użyj `omnitron fleet rollout inspect-stage-fence <node>` z wykwalifikowanym inspektorem. Odpowiadającym poleceniem administratora systemu Linux jest `omnitron service inspect-stage-fence`. Zachowaj obserwację i zweryfikuj dowody hosta oraz restartu systemu przed użyciem `omnitron fleet rollout recover-stage-fence` lub jego lokalnego odpowiednika `omnitron service recover-stage-fence`.

Polecenie `omnitron service recover-installation` analizuje martwy instalator i jego dzierżawę. Wycofaj wyłącznie zweryfikowaną dzierżawę na przyłączonej instancji. Wewnętrzny krok `omnitron fleet retain-bundles` jest częścią nadzorowanego procesu pracy. Zachowaj jego pokwitowanie wraz z uruchomieniem.

## Cykl życia demona {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Uruchamia demona w tle. Automatycznie wykrywa plik `omnitron.config.ts` w bieżącym katalogu roboczym lub dowolnym katalogu nadrzędnym.

| Opcja                        | Działanie                                                             |
| ---------------------------- | --------------------------------------------------------------------- |
| `-c, --config <path>`        | Jawna ścieżka do pliku `omnitron.config.ts`                           |
| `-p, --project <name>`       | Początkowa nazwa projektu (domyślnie: wykrywana automatycznie z CWD)  |
| `-f, --foreground`           | Uruchamia demona podpiętego do terminala lub nadzorcy                 |
| `--no-infra`                 | Pomija udostępnianie infrastruktury Docker                            |
| `--no-watch`                 | Wyłącza obserwowanie plików w całym demonie                           |
| `--master`                   | Pierwsze uruchomienie: konfiguruje jako węzeł master w klastrze       |
| `--slave [host:port]`        | Pierwsze uruchomienie: konfiguruje jako węzeł slave; opcjonalny adres mastera |
| `--webapp` / `--no-webapp`   | Przełącza automatyczne uruchamianie interfejsu konsoli                |

Uruchomienie na pierwszym planie przekazuje sterowanie do cyklu życia demona, a nie do procedury zakończenia CLI. Po inicjalizacji proces kontynuuje obsługę RPC, a jego zamykaniem zajmuje się Titan. Jeśli demon już działa, kolejne wywołanie `up --foreground` zgłasza ten stan i kończy działanie bez uruchamiania drugiego kontrolera.

### `omnitron down` {#omnitron-down}

Zatrzymuje demona — bezpiecznie zatrzymuje każdy obsługiwany projekt, stos oraz kontener infrastruktury należący do tej samodzielnej instalacji. Obsługuje globalną flagę `--json` i kończy działanie kodem niezerowym, jeśli zatrzymanie się nie powiedzie lub nie można połączyć się z demonem.

### `omnitron release preflight` {#omnitron-release-preflight}

Sprawdza dostępność narzędzi budowania, skonfigurowaną pojemność buildera, aktywne i kolejkowane zadania oraz obsługę publikacji we współdzielonym magazynie. Obsługuje `--json` na potrzeby bramek CI lub potoków.

### `omnitron release builds [project]` {#omnitron-release-builds}

Wyświetla listę zadań budowania kontrolera, opcjonalnie zawężoną do jednego [project] z rejestru. Obsługuje `--json` dla agentów lub klientów CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Odczytuje pojedyncze zadanie budowania po identyfikatorze, wraz z jego bramkami, postępem i ostatnim błędem. Przekazanie `--follow` pozwala obserwować przejścia między fazami aż do zakończenia zadania; obsługuje `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Anuluje jedno kolejkowane lub wykonywane zadanie budowania po identyfikatorze bez naruszania slotów zajętych przez inne projekty. Obsługuje `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Odczytuje decyzję o dopuszczeniu wdrożenia dla lokalnego lub zdalnego stosu, korzystając z tej samej metody tylko do odczytu co okno wdrażania w Console. Obsługuje `--json` i kończy działanie kodem niezerowym w razie odmowy.

| Opcja | Działanie |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: weryfikuje restart aplikacji na tym samym właścicielu i zachowanych kontenerach |
| `--add-application <name>` | Z flagą `--infrastructure preserve` weryfikuje dodanie jednej niezależnej aplikacji (bez zależności uruchomieniowych ani migracji) po stronie odbiorcy obsługującego `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Z flagą `--infrastructure preserve` weryfikuje powrót z rozszerzenia o jedną aplikację (wynikową weryfikację należy przekazać do `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Ponownie sprawdza dokładnie wskazane przygotowane źródło zastępcze |
| `--recovery-release <id>` | Weryfikuje wydanie powrotne zakwalifikowane do zapisu na zmigrowanym schemacie |
| `--recovery-run <uuid>` | Natywny identyfikator uruchomienia kwalifikacyjnego dla wydania odzyskiwania |
| `--recovery-probe <commit>` | Pełny commit Git zakwalifikowanej sondy odzyskiwania aplikacji |
| `--first-write` | Sprawdza nadzorowane aplikacje i dopuszczenie pierwszego zapisu dla migracji addytywnej |
| `--verify-run <uuid>` | Ponownie odczytuje natywną zamkniętą kopię fizyczną podczas inspekcji pierwszego zapisu |

### `omnitron ping` {#omnitron-ping}

Sprawdza, czy demon odpowiada na swoim gnieździe. Kod wyjścia `0` oznacza dostępność, a niezerowy oznacza, że demon nie działa lub jest nieosiągalny. Obsługuje `--json`.

### `omnitron kill` {#omnitron-kill}

Wymusza zakończenie procesu lokalnego demona, gdy polecenie `omnitron down` nie odpowiada. Nie wykonuje bezpiecznego wygaszania aplikacji; po użyciu należy sprawdzić działające procesy oraz potwierdzenia właściciela.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Rejestruje procesy platformy w systemie operacyjnym. W trybie rezydentnym właściciel utrzymuje działanie aplikacji, podczas gdy niezależny guardian nadzoruje backend. W trybie sprzężonym demon jest także właścicielem procesów aplikacji, więc jego awaria może je przerwać. Nadzór systemu operacyjnego i nadzór aplikacji mają rozdzielone zakresy odpowiedzialności.

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron service install` | Rejestruje nadzór systemu operacyjnego; tryb rezydentny wymaga zatrzymanego backendu i właściciela |
| `omnitron service install --prepare` | Przygotowuje niezależne definicje usług właściciela/backendu bez zatrzymywania procesów |
| `omnitron service install --prepare --owner-runtime <sha256>` | Przygotowuje zainstalowaną wersję właściciela niezależnie od wybranej pary guardian/backend |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Dedykowane linuksowe konto usługi publikuje swój sprawdzony rekord nadzoru i zachowuje poprzednika. |
| `omnitron service system-pair <action>` | Administrator hosta przegląda, instaluje lub uruchamia dedykowaną parę systemd. Instalacja i uruchomienie wymagają dokładnie tej weryfikacji. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Odczytuje oba zachowane podglądy środowiska uruchomieniowego w ramach dedykowanej tożsamości usługi Linux. |
| `omnitron service system-transition <operation>` | Nadzoruje zweryfikowane przejście pary systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` akceptuje również sumę SHA-256 poprzedniego pliku `prepared.json` przy zastępowaniu niezgodnego, odrzuconego operatora bezpośredniego. |
| `omnitron service user-operator <operation> --review <digest>` | Odbiera lub sprawdza zakwalifikowanego, nieaktywnego operatora menedżera użytkownika Linux (`inbox`, `place`, `inspect`) w ramach aktywnej dzierżawy Fleet. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Przygotowuje propozycję dla menedżera użytkownika Linux w ramach aktywnej dzierżawy Fleet bez wprowadzania jakichkolwiek mutacji. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Wiąże sprawdzonego operatora oraz plan użytkownika Fleet na włączonym do Fleet hoście (lub sprawdza zachowane zatwierdzenie). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Wykonuje jednorazowo (`execute`) lub obserwuje (`observe`) dokładnie zatwierdzone polecenie menedżera użytkownika w ramach aktywnej dzierżawy Fleet (ukryty worker `omnitron service user-pair-maintenance --selector <hex>` obsługuje zweryfikowane wstrzymania bramki). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Sprawdza lub odzyskuje starszą pasywną barierę etapowania podczas przejścia dostarczania systemowego w systemie Linux |
| `omnitron service recover-installation` | Sprawdza lub odzyskuje przerwaną instalację usługi systemu operacyjnego |
| `omnitron service uninstall` | Zatrzymuje nadzorowanego demona i usuwa usługę |
| `omnitron service status` | Informuje, czy system operacyjny sprawuje nadzór i jaki stan zgłasza |

Przygotowanie domyślnie przypisuje obie role do wybranego zapieczętowanego środowiska uruchomieniowego. Flaga `--owner-runtime` wskazuje inną, już zainstalowaną i zweryfikowaną wersję właściciela za pomocą jej pełnej sumy SHA-256. Jej natywny plik wykonywalny oraz zadeklarowane możliwości muszą spełniać wymagania wybranego backendu. Po zweryfikowanym zatrzymaniu instalację należy wykonać z tym samym hashem właściciela, hashem wybranego backendu oraz zakresem usługi. Aby zweryfikować inne zainstalowane role, należy powtórzyć `service install --prepare` przy zatrzymanych procesach. Zapisany plan nadal musi należeć do tej samej instancji, katalogu wykonywania, zakresu i usług natywnych; jego zwalidowane środowisko prywatne jest zachowywane dokładnie w niezmienionej postaci, łącznie z sekretami nieobecnymi w bieżącej powłoce. Nieprawidłowe zapisane rekordy powodują odmowę przygotowania. Instalacja egzekwuje ścisłe dopasowanie ról pod blokadą operacji środowiska uruchomieniowego oraz wymaga zatrzymanych procesów i wyciszonych usług natywnych; sam brak pliku PID nie jest wystarczający. Nie zatrzymuje ona usług, nie wybiera rozwiązania zapasowego ani nie aktualizuje automatycznie możliwości starego właściciela. Aktualizacje samego backendu korzystają z `backend upgrade` i zachowują bieżącego właściciela.

| Platforma | Zakres (`--scope user\|system`) | Zapisywane pliki |
| --------- | ------------------------------- | ---------------- |
| macOS | `user` (domyślny dla węzła master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` w trybie rezydentnym) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` w trybie rezydentnym) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` w trybie rezydentnym) |
| Linux | `system` (domyślny dla węzła slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` w trybie rezydentnym) |

**Restarty następują wyłącznie po awarii**, więc `up` i `down` zachowują swoje dotychczasowe znaczenie. Łagodne `omnitron down` kończy działanie kodem 0 i pozostawia demona zatrzymanego; awaria lub sygnał `SIGKILL` powoduje nieprawidłowe zakończenie i ponowne uruchomienie (`KeepAlive={SuccessfulExit:false}` w launchd, `Restart=on-failure` w systemd). Zainstalowanie usługi nie odbiera możliwości używania `down`.

W trybie sprzężonym nadzorca uruchamia ten sam plik `daemon-entry.js`, który rozwidla `omnitron up` — jedna ścieżka kodu demona z dwoma mechanizmami uruchamiania — a ten punkt wejścia utrzymuje strażnika PID pojedynczej instancji, dzięki czemu oba nigdy nie mogą zbindować się jednocześnie.

## SDK deweloperskie {#development-sdk}

Od wersji Omnitron 0.4.9 uruchomienie lub ponowne uruchomienie aplikacji źródłowej
odświeża jej istniejące konteksty esbuild przed startem. Naprawiona instalacja
pakietu jest rozwiązywana ponownie, nawet jeśli pliki źródłowe aplikacji nie
uległy zmianie. CLI i RPC zgłaszają sukces wyłącznie dla potwierdzonych
aplikacji działających online; przed ponowną próbą sprawdź nieudane lub trwające
uruchomienie.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron sdk init` | Przygotowuje hook pnpm w przestrzeni roboczej konsumenta oraz plik blokady dystrybucji |
| `omnitron sdk dev [checkout]` | Wybiera lokalne SDK i monitoruje je; `--stack <name>` włącza odświeżanie monitorowanych aplikacji lokalnych; `--reuse-only <digest>` ponownie wykorzystuje zweryfikowaną kompilację bez ponownego budowania |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Buduje SDK, uruchamia zatrzymane lokalne drzewo robocze na zweryfikowanej infrastrukturze i kontynuuje monitorowanie. Dodaj `--no-watch`, aby wykonać pojedyncze uruchomienie. |
| `omnitron sdk status [--stack <name>] [--explain]` | Weryfikuje importy i pokazuje aktywne źródło. Dla stosu porównuje jego artefakty wyjściowe SDK oraz bieżące generacje właściciela z zapisanymi potwierdzeniami odświeżenia. `--explain` uruchamia diagnostykę offline lokalnych metadanych rejestru, rewizji/drzewa checkoutu, pliku blokady/danych wejściowych, rozwiązanych wersji SDK oraz `previous.identity` (`device-changed-without-uuid`; nowe potwierdzenia w systemie macOS wiążą UUID woluminu APFS + i-węzeł) bez kontaktowania się z właścicielem (`admission: "not-checked"`). Obsługuje globalną flagę `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Potwierdza jedno świeże uruchomienie `preserve` (lub zmianę ograniczoną do zadeklarowanych `staticCheckoutFiles`) na niezmienionym, zaakceptowanym SDK z rejestru bez naruszania innych stosów. Akceptuje pełne identyfikatory commitów konsumenta pisane małymi literami w formacie SHA-1 (40 znaków hex) lub SHA-256 (64 znaki hex), zgodne z formatem obiektów repozytorium. |
| `omnitron sdk prepare [checkout] --check` | Sprawdza, czy kolejny wybór deweloperski wymaga migawki odzyskiwania. Pomiń `--check`, aby zachować ją podczas gdy konsumenci obsługują ruch. |
| `omnitron sdk reconcile --stack <name> --check` | Sprawdza zapisane uruchomienie SDK względem właściciela. Pomiń `--check`, aby potwierdzić przyjęte uruchomienie. |
| `omnitron sdk adopt --stack <name> --check` | Przy zatrzymanych konsumentach dokonuje przeglądu bieżących plików. `--review <digest>` akceptuje przejrzany stan i zachowuje wcześniejszą niepewną próbę w historii. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Przywraca lub przygotowuje zweryfikowane przejście zamrożonego SDK z rejestru z jawnymi artefaktami wycofania (weryfikując pełne identyfikatory obiektów konsumenta SHA-1/SHA-256; przy pierwszym przejściu bez wcześniejszego potwierdzenia SDK może zachować dokładnie jedną zatwierdzoną łatkę `@omnitron-dev/prism` do wycofania pod `plan.before.rollbackPatch`; ustaw `OMNITRON_SDK_INSPECTION_PNPM` na bezwzględną ścieżkę pliku binarnego pnpm podczas inspekcji równorzędnego projektu lokalnego przypinającego inną wersję pnpm) |
| `omnitron sdk vendored` | Przywraca zatwierdzone archiwa SDK oraz weryfikuje integralność ich pliku blokady, zainstalowane pliki i pakiety przechodnie |
| `omnitron sdk recover [--stack <name>]` | Przywraca zachowane bajty SDK i powiązania zależności bez ponownego budowania ani instalowania |

Każde polecenie akceptuje `--project-dir <path>`. Wybór deweloperski ma zakres
lokalny dla danej maszyny. Obserwator działa na pierwszym planie w ramach
`sdk dev`; zapisanie wyboru nie tworzy obserwatora w tle. Utrzymuj to polecenie
uruchomione lub wznów je po zakończeniu.

Polecenie `recover` wymaga przejścia z zachowanym stanem oraz zweryfikowaną
własnością plików i zatrzymanych aplikacji źródłowych. Z opcją `--stack`
sprawdza również wskazany stos lokalny. Odmawia nadpisania niepowiązanych zmian
ani artefaktów wyjściowych, których własność nie została zapisana przed przerwaną
kompilacją lub instalacją. Odzyskiwanie przywraca bajty i powiązania; nie
uruchamia ponownie aplikacji ani nie poświadcza ich gotowości. Przed wznowieniem
pracy sprawdź `sdk status` oraz przejrzany stan stosu.

Od wersji Omnitron 0.4.9 `sdk status` weryfikuje również bieżące dane wejściowe
kompilacji Turbo, natywnego producenta Node oraz skróty danych wyjściowych.
Zgłasza aktualną kompilację tylko wtedy, gdy odpowiadają zapisanemu punktowi
kontrolnemu kompilacji. Zmienione źródła lub zależności, niekompletna kompilacja
albo starszy punkt kontrolny wymagają ponownego zbudowania za pomocą `sdk dev`;
inspekcja nigdy nie instaluje, nie buduje ani nie uruchamia ponownie aplikacji.

Dla stosu uruchamiającego potwierdzoną instalację SDK z rejestru
`sdk status --stack` weryfikuje także nowe generacje aplikacji wyprodukowane
przez łańcuch zaakceptowanych aktualizacji środowiska uruchomieniowego `local-sync`
(z wykorzystaniem punktu odniesienia `registrySdk` tylko do odczytu,
dołączonego przez `runtime update prepare`, gdy dowiązane `registeredPath`
rozwiązuje się do swojego fizycznego `root`, a obsługujące generacje,
identyfikator właściciela, zachowany identyfikator zatrzymania i inwentarz
zgadzają się na etapach prepare, admit, restore i accept). `registrySdk` stanowi
wyłącznie dowód odniesienia dla `sdk status --stack` — nigdy nie modyfikuje
potwierdzeń instalacji ani nie autoryzuje wyboru SDK, odzyskiwania, uzgadniania
czy migracji, oraz nie może zostać wydany przez przerwany plan, wycofanie,
zwykłe zatrzymanie/uruchomienie, `preservationRenewal` ani zmieniony checkout.
Podczas zachowywania SDK wiersze postępu raportują ukończone zwykłe pliki,
dowiązania symboliczne oraz logiczne MiB co najwyżej raz na 2 sekundy (oraz raz
na etapie `verify`).

Monitorowanie SDK wykorzystuje Xec Loader do obserwacji systemu plików. Od wersji Omnitron 0.4.9 obserwowane katalogi i współdzielone pliki podążają za grafem zadań Turbo; dane wejściowe Turbo decydują o tym, czy zmiana wymaga kompilacji. Deklaruj dane wejściowe kompilacji w Turbo, w tym generatory i współdzieloną konfigurację. Nieobsługiwane lub nieograniczone katalogi główne obserwacji powodują jawny błąd. Zapisy atomowe są wykrywane, zmiany są scalane, a edycje wykonane podczas kompilacji są przetwarzane po jej zakończeniu. Wygenerowane dane wyjściowe oraz zainstalowane zależności nie wywołują pętli ponownego budowania. Anulowanie zamyka obserwatory i czeka na ustabilizowanie aktywnej kompilacji.
Zobacz [lokalny rozwój SDK i wdrożenia z rejestru](./releases.md#local-sdk-development-and-registry-deployments).

## Zarządzanie projektami {#project-management}

*Projekt* to jedno repozytorium z wieloma nazwanymi stosami. Zarejestruj
repozytorium raz; konfiguracje w podkatalogach dostarczają stosy do tego
właściciela. Zobacz [projekty i stosy](./projects.md), aby poznać zasady
komponowania i bezpiecznej konsolidacji.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron project add <name> <path>` | Rejestruje repozytorium raz |
| `omnitron project configuration list <project>` | Wyświetla listę posiadanych źródeł konfiguracji |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importuje każdy stos źródłowy; opcjonalna flaga `--registration` zachowuje starszą przestrzeń nazw |
| `omnitron project configuration detach <project> <name>` | Przywraca zaimportowane źródło jako samodzielną rejestrację bez ponownego uruchamiania aplikacji |
| `omnitron project topology` (opcjonalny projekt, `--stack <name>`) | Skonfigurowane zależności i ostrzeżenia dotyczące pokrycia; obsługuje globalną flagę `--json` |
| `omnitron project list` (alias `proj list`) | Wyświetla listę zarejestrowanych projektów |
| `omnitron project remove <name>` | Wyrejestrowuje projekt (nie usuwa plików) |
| `omnitron project scan` | Skanuje procedury startowe aplikacji i raportuje ich wymagania infrastrukturalne |

Aliasy: `omnitron proj` działa tak samo jak `omnitron project`.

## Zarządzanie stosami {#stack-management}

*Stos* to nazwane środowisko w obrębie projektu (typowe wartości:
`dev`, `staging`, `prod`). Stosy zawężają wdrożenia i infrastrukturę
do wybranego podzbioru aplikacji projektu.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Wszystkie stosy we wszystkich projektach (filtrowanie za pomocą `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tworzy nowy stos (`-t, --type local\|remote\|cluster`, domyślnie `local`; `-a, --apps` nazwy rozdzielone przecinkami lub `all`, domyślnie `all`) |
| `omnitron stack delete <project> <stack>` | Usuwa stos |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status poszczególnych aplikacji w ramach stosu (oraz opcjonalne oczekiwanie na potwierdzenie zdalnego wdrożenia) |
| `omnitron stack progress <project> [stack]` | Najnowsza obserwacja zdalnego transferu dla każdego stosu, węzła i aplikacji, wraz z identyfikatorem operacji oraz ewentualnym identyfikatorem wydania |
| `omnitron stack diagnose <project> <stack>` | Sprawdzenie wymagań wstępnych w trybie tylko do odczytu oraz planowanych zmian przed uruchomieniem |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Podgląd lub potwierdzenie przez administratora [zachowanych obserwacji kontenerów](#revalidate-local) (`--checkout-restart` zapewnia zgodność z wcześniejszym lokalnym backendem sprzed obsługi odzyskiwania bramy po restarcie checkoutu). Pozostawia aplikacje w zastanym stanie — zatrzymane lub uruchomione. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Podgląd lub potwierdzenie przez administratora [lokalnego przeładowania modułu Lua bramy](#reload-local-gateway) na działającym lokalnym stosie z drzewa roboczego z zachowanymi kontenerami (`--revalidate` wykonuje weryfikację po restarcie Dockera). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Przegląd zmiany lokalnej bramy po zimnym starcie bez uruchamiania aplikacji.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Pobiera brakujące wydanie ze skonfigurowanego magazynu, sprawdza dopuszczenie docelowe i przygotowuje archiwa na stosie lokalnym lub zdalnym |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Uruchamia stos. Jawnie wskazane wydanie staje się trwałym wyborem lokalnym, z którego korzystają kolejne uruchomienia. Z flagą `--infrastructure preserve`, opcje `--add-application` / `--return-expansion` stosują lub cofają rozszerzenie o pojedynczą aplikację. |
| `omnitron stack start <project> <stack> --working-tree` | Uruchamia zatrzymany stos lokalny na podstawie źródła przypisanego w rejestrze i czyści wybór wydania. Stosy obsługujące wyłącznie wydania odrzucają tę opcję. |
| `omnitron stack resume <project> <stack>` | Wznawia zachowane wydanie na węzłach po potwierdzonym zatrzymaniu klastra. Wyniki częściowe lub niepotwierdzone kończą się kodem wyjścia różnym od zera. Poszczególne węzły można sprawdzić w wyjściu `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Sprawdza każdy cel za pomocą `--dry-run`. Domyślnie zatrzymuje aplikacje i kontenery, zachowując wolumeny. Dodaj `--keep-infrastructure`, aby zatrzymać same aplikacje przy zachowaniu kontenerów i własności. Podczas wykonania użyj tego samego trybu i skrótu digest. |
| `omnitron stack runtime <project> <stack>` | Wyświetla szczegóły środowiska uruchomieniowego (kontenery, porty) |

Zatrzymanie serwisowe samych aplikacji wyłącza również automatyczne wznawianie
aplikacji i zachowuje wybrane wydanie. Restart backendu lub właściciela nie
uruchamia ich ponownie — należy jawnie wywołać `stack start`. Oba tryby
zatrzymania współdzielą te same uprawnienia, mechanizm przeglądu, barierę
wykonania oraz potwierdzenia dla poszczególnych węzłów. Starszy węzeł zdalny,
który nie potrafi potwierdzić zachowania stanu, blokuje etap przygotowania
zamiast wykonywać destrukcyjną operację awaryjną.
Zobacz [potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops).

### Po lokalnym restarcie Dockera {#revalidate-local}

Jeśli te same kontenery ponownie działają prawidłowo, ale zmieniła się ich
obserwowana generacja, administrator może zweryfikować zebrane dowody na
działającym backendzie. Wymaga to obecnego w rejestrze stosu lokalnego będącego
właścicielem własnej infrastruktury, zachowanej alokacji oraz istniejącego
zatwierdzenia uruchomienia w trybie zachowania infrastruktury.

```bash
omnitron --json stack revalidate sample dev
```

Porównaj w podglądzie projekt, stos, identyfikatory kontenerów oraz wykryte zmiany.
Przed podjęciem decyzji o potwierdzeniu sprawdź pole `data.launch`.

| Co się zmieniło? | `data.launch` | Skutek potwierdzenia |
| --- | --- | --- |
| Zatwierdzenie nadal pasuje | `unchanged` | Zapisane zatwierdzenie uruchomienia pozostaje aktualne. |
| Różni się wyłącznie natywna obserwacja | `renew` | Omnitron odnawia zatwierdzenie na podstawie tej obserwacji. |
| Poprzedniego uruchomienia nie da się odtworzyć z nowych dowodów | `separate-review-required` | Monitorowanie otrzymuje nową obserwację. Zapisane uruchomienie pozostaje bez zmian. |

Jeśli samo uruchomienie wymaga osobnego przeglądu, sprawdź je poleceniem
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Aby potwierdzić, przekaż dokładną wartość `data.digest` do polecenia
`omnitron stack revalidate sample dev --review <digest>`. Powoduje to ponowne
sprawdzenie kontenerów. Zastąpiony kontener albo zmiana właściciela, konfiguracji
lub powiązania ruchu przychodzącego blokuje potwierdzenie. Żaden z tych kroków
nie uruchamia aplikacji, nie aprowizuje kontenerów, nie wybiera wydania ani
nie wykonuje migracji.

### Przeładowanie lokalnego modułu Lua bramy {#reload-local-gateway}

Na działającym, niezależnie posiadanym lokalnym stosie z drzewa roboczego
z zachowanym kontenerem bramy administrator może przejrzeć i przeładować
pojedynczy istniejący plik `lua/*.lua` (tryb `0644`) zmieniony między dwoma
różnymi 40-znakowymi commitami Git, bez zatrzymywania aplikacji ani zastępowania
kontenera.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Podgląd odczytuje oba commity z lokalnych obiektów Git, weryfikuje, czy HEAD,
indeks Git oraz bieżące zamontowane pliki są zgodne z `--to`, waliduje cztery
montowania bramy w trybie tylko do odczytu (`nginx.conf`, `docker-entrypoint.sh`,
`maintenance.html`, `lua`) i zwraca `operation: "reload"` (lub `"adopt"`, gdy
wcześniej potwierdzone przeładowanie oczekuje już tylko na uzgodnienie przez
monitor) wraz z 64-znakowym skrótem SHA-256 `digest`. Potwierdź za pomocą
`--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Przeładowanie testuje konfigurację OpenResty, zapisuje prywatne potwierdzenie
intencji w pliku `~/.omnitron/gateway-reloads/<container-id>/checkout.json`,
wysyła pojedynczy sygnał `HUP`, oczekuje na zastąpienie procesów roboczych pod
tym samym procesem głównym i odnawia zapisane zatwierdzenie uruchomienia tylko
wtedy, gdy `launch` ma wartość `renew`. Jeśli podczas potwierdzania utracone
zostanie potwierdzenie RPC, CLI kończy pracę kodem różnym od zera ze stanem
`outcome: "unknown"` i nie ponawia próby automatycznie; przed podjęciem
kolejnego działania sprawdź stos i uruchom podgląd ponownie.

Dla wyłączonego stosu lokalnego użyj `--retained-stop <uuid>` z bieżącym zakończonym zatrzymaniem `--keep-infrastructure` (zimne zatrzymanie bramy, przy którym nie działa żaden aktywny monitor infrastruktury, ustawia `coldGateway: true` w `stack stop --keep-infrastructure --dry-run` i wymaga niezależnego potwierdzenia inwentarza oraz jawnego `--review <digest>`, zapisując `retainedGatewaySha256`). Opcje `--revalidate` i `--retained-stop` wzajemnie się wykluczają, a `--retained-stop` musi być identyfikatorem UUID v4 pisanym małymi literami. Sprawdź każdy zachowany identyfikator kontenera, czas uruchomienia oraz skrót Lua. Zachowaj te same commity i identyfikator UUID zatrzymania podczas dodawania `--review <digest>`. Podgląd i potwierdzenie raportują `savedStart: null` oraz `launch: "separate-review-required"`. Aplikacje pozostają zatrzymane. Potwierdzenie bramy nie autoryzuje SDK, kopii zapasowej ani migracji bazy danych.

### Ponowne uruchomienie z zachowaną infrastrukturą {#restart-with-preserved-infrastructure}

W przypadku zachowanego wydania sprawdź przed wykonaniem uruchomienie z zachowaniem infrastruktury:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Po przejrzanym zatrzymaniu użyj zwróconego skrótu digest dla tego dokładnie uruchomienia:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Uruchomienie z zachowaniem infrastruktury ponownie weryfikuje dopuszczenie wydania
oraz natywne dowody infrastruktury. Pomija aprowizację, konfigurację początkową,
migracje, przesyłanie zasobów statycznych oraz aprowizację środowiska; niezgodność
powoduje odrzucenie uruchomienia. Zmiana środowiska uruchomieniowego lub ścieżki
instalacji może unieważnić wcześniejszy skrót digest, co wymaga ponownego przeglądu.

`stack stop --keep-infrastructure` trwale wybiera politykę zachowania infrastruktury.
Zwykłe uruchomienie lub autostart nie mogą po cichu zastąpić jej uzgadnianiem.
Jawna opcja `--infrastructure reconcile` stanowi odrębnie przeglądany proces
aprowizacji, konfiguracji i migracji. Zobacz [własność infrastruktury](./infrastructure.md#infrastructure-ownership),
aby poznać granicę odpowiedzialności.

Przed pierwszym uruchomieniem lub po zmianie środowiska:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Ten sam raport pojawia się w Console w sekcji **Stacks → Diagnose**. Wyjście
JSON zawiera pola `checkedAt`, `durationMs`, `status`, ustrukturyzowaną listę
`checks` oraz jawne pokrycie `deferred`. Kod wyjścia `0` oznacza, że sprawdzenie
wymagań wstępnych zakończyło się pomyślnie, potencjalnie z planowanym utworzeniem
lub pobraniem zasobów; `1` oznacza wykrycie blokerów; `2` oznacza niekompletne
dowody lub niepowodzenie żądania. Pomyślne sprawdzenie wymagań wstępnych nie
gwarantuje poprawności migracji bazy danych ani uruchomienia aplikacji. Nie jest
wykonywana żadna aprowizacja ani migracja.

Lokalne kontrole Dockera obejmują zadeklarowaną własność kontenerów, zmiany
specyfikacji, stan zdrowia, dostępność obrazów i nazwanych wolumenów, montowania
typu bind oraz konflikty portów na hoście. Kontrole na zdalnych hostach docelowych
pozostają jawnie niekompletne; uzupełniające dowody dostarczają polecenia
`infra inspect` oraz `node check`. Konfiguracja projektu to konfiguracja załadowana
przez demona — przeładuj ją po edycji plików konfiguracyjnych projektu.

### Przenoszenie zatrzymanego stosu na zweryfikowany węzeł {#move-a-stopped-stack}

| Polecenie | Co ustala |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Przechwytuje przenośne deklaracje wdrożeniowe na zakwalifikowanej maszynie budującej. |
| `omnitron stack review-host-bindings <project> <stack>` | Odczytuje publiczną konfigurację hosta oraz skróty digest jednostek dla wydania i odbiorcy. |
| `omnitron host-config attest <profile>` oraz `omnitron host-config receive <ticket>` | Poświadcza zainstalowaną konfigurację prywatną i autoryzuje krótkotrwałą pasywną instalację na odbiorcy z systemem Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instaluje zweryfikowane konfiguracje hosta przy użyciu biletu odbiorcy. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Sprawdza wydane subadresy sieci głównej Monero względem portfela przy użyciu solonych odcisków odczytywanych ze standardowego wejścia. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Weryfikuje wydanie oraz odbiorcę zatrzymanego stosu. Przekazanie zwróconego skrótu digest do `--review` zapisuje to rozmieszczenie (potwierdzenie uruchamia je za pomocą `stack confirm-start --journal-run <ids...>`). |

Decyzja o rozmieszczeniu wskazuje miejsce docelowe. Po uruchomieniu zweryfikuj stan działania środowiska uruchomieniowego oraz dane aplikacji. [Cykl życia wydania](./releases.md)

## Cykl życia aplikacji {#app-lifecycle}

Polecenie `omnitron watch` steruje obserwowaniem źródeł dla jednej aplikacji. Użyj `omnitron watch status <app>`, aby sprawdzić jej rejestrację (wypisuje `Source build <state> · attempt <N> · accepted <N|none>`, jeśli jest obecna), `omnitron watch suspend <app>`, aby ją wstrzymać na czas działania procesu, oraz `omnitron watch resume <app> <receipt>`, aby przywrócić tę rejestrację na potrzeby przyszłych zmian.

Polecenia te przyjmują argument `[app]`. Bez podania aplikacji działają na **wszystkich** zarządzanych aplikacjach.

Polecenia `start`, `stop` i `restart` generują wyłącznie wyjście tekstowe oraz odrzucają `--json` i `OMNITRON_OUTPUT=json` przed rozpoczęciem działania. Użyj `omnitron list --json`, aby uzyskać ustrukturyzowany obraz wynikowego stanu aplikacji.

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron start [app]` | Uruchamia wskazaną aplikację za pośrednictwem działającego demona. Uruchomienie obejmujące całą flotę może również uruchomić zatrzymanego demona. |
| `omnitron stop [app] [-f]` | Zatrzymuje wybrane aplikacje. Przekaż `--force`, aby zażądać wymuszonego zatrzymania. |
| `omnitron restart [app]` | Zatrzymanie + uruchomienie |
| `omnitron reload [app]` | Przeładowuje nadzorowane procesy potomne sekwencyjnie dla wskazanej aplikacji bootstrap, przerywając przy pierwszym błędzie procesu potomnego, zmianie tożsamości lub 30-sekundowym przekroczeniu limitu czasu kontroli zdrowia. Klasyczne aplikacje są restartowane. Bieżące polecenie zbiorcze wywołuje pełny restart. |

Użyj pełnej nazwy aplikacji, takiej jak `omnitron start project/test/api` lub `omnitron stop project/test/api`, aby ograniczyć żądanie do jednej grupy procesów. Istniejąca aplikacja korzysta ze swojej zarejestrowanej definicji uruchomienia, również po przeładowaniu projektu. Krótka nazwa współdzielona przez dwa stosy wymaga od operatora wskazania pełnej nazwy. Gdy brakuje uchwytu w rejestrze, `start` i `restart` akceptują deklarację z pasującego projektu i stosu. Jeśli uruchomienie wskazanej aplikacji nie może połączyć się z demonem, kończy się błędem. Uruchomienie demona za pomocą `omnitron up` może również uruchomić skonfigurowane dla niego stosy. Użyj `omnitron stop all`, aby zaadresować każdą zarządzaną aplikację. Operacje te wymagają responsywnego demona. Po komunikacie o niedostępności demona lub zerwanym połączeniu zawsze potwierdź obserwowany stan aplikacji za pomocą `omnitron list --json`, zamiast ponawiać próbę na ślepo. Użyj `omnitron down` do jawnego wyłączenia demona.

Wskazane polecenie `stop` steruje bieżącą grupą procesów; **nie** zapisuje trwale wykluczenia aplikacji we włączonym stosie. Późniejsze uruchomienie stosu lub odtworzenie przy rozruchu może ponownie uruchomić tę aplikację. Nie traktuj potwierdzenia udanego zatrzymania jako gwarancji, że port lub tożsamość obciążenia pozostaną wolne dla zamiennika. Polecenie `stack stop` zapisuje trwałą intencję dla **całego stosu**; nie zastępuje ono wykluczenia jednej aplikacji przy jednoczesnym utrzymaniu aktywności jej aplikacji siostrzanych. [Kontrakt właściciela o ograniczonym zakresie](./backend-handoff.md#owner-compatibility) zapewnia barierę niższego poziomu, ale publiczny cykl życia dla pojedynczej aplikacji nie udostępnia jeszcze takiej gwarancji.

## Informacje {#information}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron list` (alias `ls`) | Jeden wiersz na aplikację, następnie po jednym na każdy proces topologii |
| `omnitron status` | Przegląd całego demona (aplikacje, czas pracy, lider, infrastruktura) |
| `omnitron config [--json]` | Wypisuje rozwiązaną konfigurację ekosystemu |
| `omnitron init [--force]` | Zapisuje projekt startowy w bieżącym katalogu. Nadpisanie istniejącej konfiguracji wymaga potwierdzenia lub jawnego podania `--force`. |
| `omnitron init --existing --check` | Podgląd deklaracji frameworka i konfiguracji dla istniejącego pakietu lub przestrzeni roboczej. |
| `omnitron init --existing` | Zapisuje pustą konfigurację aplikacji i stosu do rejestracji. |

Anulowanie monitu o nadpisanie skrótem Ctrl+C zachowuje istniejącą konfigurację i kończy działanie z kodem wyjścia `130`. Nieinteraktywne zastąpienie wymaga flagi `--force`. Od wersji Omnitron 0.4.15 flagi `--automation`, `--database` i `--service` wybierają niezależne możliwości dla nowego [projektu startowego](./projects.md#choose-a-project). W przypadku istniejących przestrzeni roboczych postępuj zgodnie z [przewodnikiem rejestracji](./projects.md#bring-an-existing-project).

**Odczytywanie wierszy potomnych w `omnitron list`.** Każdy wcięty wiersz odpowiada jednemu wpisowi w topologii procesów aplikacji, a dwie jego kolumny przekazują informacje, których nie odda pojedyncza liczba.

Wpis puli — czyli taki, który deklaruje `instances > 1` — uruchamia kilka procesów, a wiersz wypisuje jeden z ich identyfikatorów PID, dlatego podaje również bieżącą liczbę aktywnych workerów: `transform (worker) ×2`. Gdy ta liczba odbiega od wartości zadeklarowanej w topologii, jest wyświetlana jako `×1/2` na żółto; `doctor` zgłasza tę samą rozbieżność jako wynik diagnostyczny.

Kolumna `RST` pokazuje `-`, a nie `0`, gdy nic nie zlicza restartów tego wiersza. Nadzorca prowadzi licznik restartów dla każdego procesu potomnego, a pula nie jest procesem potomnym nadzorcy, więc dla wiersza puli rzetelną informacją jest to, że nie podlega ona śledzeniu. Wartość `0` sprawiłaby, że „nigdy nie restartowano” i „nie zliczano” wyglądałyby identycznie.

`UPTIME` oznacza czas pracy procesu, którego PID jest wyświetlany w danym wierszu — nie całej aplikacji. Proces potomny zrestartowany godzinę temu w ramach aplikacji działającej od tygodnia wskaże jedną godzinę.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Polecenie wykorzystuje te same ograniczone kolektory co widok **System** w Console. Wskazany węzeł jest odpytywany przez uwierzytelnioną sieć mesh. Wyjście JSON zawiera cel, czasy zbierania danych, kompletność oraz pełną migawkę. Sprawdź `snapshot.unanswered`, aby zobaczyć błędy poszczególnych kolektorów. Kod wyjścia 1 oznacza odczyt niedostępny, nieaktualny lub częściowy albo zegar hosta zbyt mocno wysunięty do przodu. Format JSON nadal zawiera każdy pomyślny pomiar.

Uruchomienie stosu również udostępnia swój wynik w formacie JSON. Wartość `outcome: "confirmed"` wymaga działającego stosu, obecności online każdej zgłoszonej aplikacji oraz braku brakującej infrastruktury lub węzłów. Odpowiedź częściowa zawiera zasoby, których dotyczy problem, i ustawia kod wyjścia 1. Przekroczenie limitu czasu warstwy transportowej pozostawia wynik niepotwierdzony. Przed powtórzeniem żądania sprawdź stos oraz historię wdrożeń.

## Monitorowanie {#monitoring}

Tryb rezydentny wykorzystuje niezależne usługi właściciela oraz strażnika backendu. Zobacz [wymianę backendu](./backend-handoff.md#independent-os-supervision), aby poznać szczegóły dotyczące przygotowania, odzyskiwania po awarii, zakresu systemowego i granic awarii właściciela.

### `omnitron logs [app]` {#omnitron-logs-app}

Śledzenie końcówki logów. Pomiń `[app]`, aby odczytać własny log demona.

| Opcja | Działanie |
| ----- | --------- |
| `-f, --follow` | Strumieniuje nowe wpisy |
| `-n, --lines <N>` | Pokazuje ostatnie N wpisów (domyślnie `50`) |
| `-l, --level <lvl>` | Minimalny poziom ważności dla `trace`, `debug`, `info`, `warn`, `error` lub `fatal`. Użyj `unknown` albo poziomu zdefiniowanego przez aplikację w celu dokładnego dopasowania. |
| `-g, --grep <pattern>` | Filtruje według wyrażenia regularnego komunikatu |
| `--file` | Odczytuje z plików logów (automatyczny tryb awaryjny, gdy demon jest offline) |
| `--status` | Pokazuje stan lokalnego przechwytywania, trwałej kolejki i zatwierdzania w bazie danych |
| `--node <name-or-id>` | Odczytuje zreplikowane rekordy z jednego z zarejestrowanych zdalnych węzłów; nigdy nie przechodzi awaryjnie na pliki lokalne |

Do diagnostyki produkcyjnej używaj pełnego uchwytu aplikacji:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

Flaga `--node` rozwiązuje nazwę węzła lub unikalny prefiks identyfikatora poprzez rejestr i używa tego samego kontraktu `OmnitronLogs.streamLogs` co Console. Flagi `--node` i `--file` wzajemnie się wykluczają. Pomiń `--node` dla maszyny lokalnej. Wyjście JSON rejestruje źródło i węzeł; pusty wynik nie dowodzi, że żadne żądanie nie wystąpiło.

### `omnitron monit` {#omnitron-monit}

Interaktywny panel terminalowy wyświetlający na żywo stan poszczególnych procesów, użycie CPU, pamięć RSS oraz liczbę restartów. Naciśnij `q`, aby wyjść; odrzuca `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Złożony raport zdrowia demona i aplikacji na podstawie wskaźników `titan-health`. Pomiń `[app]`, aby uzyskać pełne podsumowanie demona; obsługuje `--json` i kończy się niezerowym kodem wyjścia, gdy ogólny stan to `degraded` lub `unhealthy`.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Migawka bieżącego użycia CPU, pamięci, opóźnień, liczników RPC oraz potwierdzenia zapisu metryk (`storage.status`). Obsługuje `--json`.

| Opcja | Działanie |
| ----- | --------- |
| `--local-postgres-waits` | Sprawdza zagregowane oczekiwania, liczniki tabel, rozmiar całej bazy danych `databaseBytes`, rozmiary relacji (`metrics_samples`, `logs`, `sync_ingested`) oraz rozmiary i skanowania indeksów `metrics_samples` przy użyciu lokalnego profilu PostgreSQL płaszczyzny sterowania |

### `omnitron telemetry reset` {#telemetry-reset}

Administratorzy mogą resetować metryki i logi operacyjne oddzielnie z poziomu CLI lub Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administratorzy mogą podejrzeć rozmiar wybranej historii za pomocą `--dry-run` (domyślnie). `--scope` akceptuje wartości `metrics`, `logs` lub `both`. Flagi `--review` i `--receipt` wymagają identyfikatora UUID v4 pisanego małymi literami i nie mogą być łączone ze sobą ani z `--dry-run`; zduplikowane flagi `--scope`, `--review` lub `--receipt` oraz nadmiarowe argumenty pozycyjne są odrzucane. Reset trwale usuwa tę historię dla wszystkich aplikacji w bazie danych PostgreSQL kontrolera (`public.metrics_samples` i/lub `public.logs`), w tym zsynchronizowane kopie. Zapisy audytu, potwierdzenia synchronizacji, pliki logów, kopie zapasowe i zdalne bazy danych pozostają nienaruszone. Po resecie mogą pojawić się wpisy zakolejkowane lub nowe.

Potwierdź jednorazowo za pomocą `--review <uuid>` w tej samej sesji i zakresie w ciągu dwóch minut. Błędy walidacji przed uruchomieniem zgłaszają `outcome: "not-started"`. Jeśli odpowiedź potwierdzająca zostanie utracona, CLI kończy pracę z kodem wyjścia `1` i zwraca `{ scope, outcome: "unknown", receiptCommand }`; zamiast powtarzać reset, sprawdź `--receipt <uuid>` w tym samym zakresie.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Sprawdza stan zdrowia zgłaszany przez aplikację, zadeklarowaną gotowość oraz dostępność HTTP/TCP. Działający proces ani odpowiedź HTTP 200 nie mogą unieważnić niepowodzenia testu aplikacji. Bez podania nazwy aplikacji obejmuje każdą lokalną aplikację i zadeklarowaną infrastrukturę stosu.

Użyj `omnitron --json health-check [app]`, aby uzyskać ten sam ustrukturyzowany raport. Zarówno tryb tekstowy dla człowieka, jak i tryb JSON kończą pracę z kodem wyjścia 1, gdy dowolna kontrola ma stan `degraded` lub `unhealthy`; wyjście JSON zachowuje poszczególne kontrole oraz ich przyczyny.

### `omnitron discover` {#omnitron-discover}

Skanuje lokalne kontenery Docker oraz zarejestrowane hosty SSH za pomocą `OmnitronDiscovery.scanAll`, aby ujawnić procesy i kontenery zarządzane przez Omnitron, które nie są jeszcze śledzone w rejestrze. Przydatne przy przejmowaniu istniejącej floty.

## Skalowanie {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Zmienia rozmiar jednej zadeklarowanej puli procesów w działającej aplikacji bootstrap. Nazwa procesu jest wymagana; klasyczne aplikacje i procesy typu singleton nie mogą mieć zmienianego rozmiaru. Liczba musi być dodatnią bezpieczną liczbą całkowitą. Stała pula akceptuje wartości od 1 do skonfigurowanego `maxInstances` (zadeklarowany rozmiar, gdy nie skonfigurowano maksimum). Pula automatyczna zachowuje zadeklarowany rozmiar początkowy jako minimum i używa skonfigurowanego maksimum albo czterokrotności rozmiaru początkowego, jeśli go pominięto.

Zmienia to skład w czasie wykonywania do momentu restartu. Nie nadpisuje konfiguracji aplikacji; restart przywraca zadeklarowany rozmiar, a automatyczne skalowanie pozostaje aktywne. Wynik raportuje zaobserwowaną liczbę dla wybranej puli. Dla agentów polecenie `omnitron --json scale <app> <count> --process <name>` zwraca żądanie, obserwację oraz `lifetime: "until-restart"`. Jeśli wysłane żądanie przekroczy limit czasu lub jego wynik jest nieznany, sprawdź tę pulę przed ponowieniem próby.

Właściciel musi ogłaszać możliwość `processPoolResize@1`. Starszy właściciel odrzuca żądanie bez wprowadzania zmian w aplikacji. Zaktualizowanie samego backendu nie dodaje tej możliwości do działającego właściciela.

## Diagnostyka {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Jedno przejście po całej instalacji, raportujące problemy wraz z
dowodami, które je identyfikują, oraz poleceniem, które je naprawia.

Polecenie odczytuje bazę danych bezpośrednio, a nie przez demona,
ponieważ demon, którego schemat zniknął, nadal bez problemu odpowiada
na wywołania RPC.

**Co jest sprawdzane.** Pole `id` każdego wyniku zaczyna się od nazwy
obszaru, z którego pochodzi, więc poniższa tabela pokrywa się z listą
stosowaną w danych wyjściowych:

| Obszar | Co jest analizowane |
| ---- | ---------------- |
| `daemon` | Czy odpowiada, jak szybko, czy został niedawno uruchomiony ponownie oraz czy agreguje metryki |
| `app` | Nadzorowane aplikacje i ich podprocesy oraz deklarowane przez nie porty w porównaniu z portami, na których odpowiadają |
| `disk` | Wolne miejsce w systemie plików instancji oraz kondycja macierzy RAID w systemie Linux lub dysków NVMe. [Sprawdź alert pamięci masowej](./diagnostics.md#host-storage-health). |
| `infra` | Kontenery infrastruktury, aktualność ich natywnych sond (`infra.health-probe`), zapasy pojemności pamięci masowej/MinIO (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), opublikowane porty oraz kontenery odłączone od stosu |
| `db` | Osiągalność, tabele wymagane przez demona, oczekujące migracje oraz rozmiar/rozdęcie tabel `public.logs` i `public.metrics_samples` (w tym wiek najstarszego wiersza i wskazówka podglądu za pomocą `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Źródła nowsze niż ich artefakty budowania, źródła nigdy niebudowane oraz demon starszy niż uruchomiona przez niego kompilacja |
| `webapp` | Czy konsola jest serwowana i czy jej serwer proxy dociera do demona |
| `logs` | Jeden komunikat dominujący wśród błędów z danego dnia; dominujące powtórzenia, gdy żaden pojedynczy komunikat nie przeważa; wiersze zapisywane podwójnie; operacja ponawiana bez limitu |
| `alerts` | Włączone reguły alertów, których wyrażenie nigdy nie może się aktywować |
| `metrics` | Czy jakiekolwiek odczyty CPU lub pamięci w ogóle docierają |
| `project` | Konfiguracja każdego dodanego projektu, odczytywana z pliku zamiast z demona |
| `auth` | Które metody RPC odpowiadają bez poświadczeń i czy demon jest osiągalny spoza tego hosta |
| `doctor` | Sprawdzenie, które zakończyło się niepowodzeniem z własnego powodu, dzięki czemu luka nigdy nie pozostaje niezauważona |

| Opcja | Działanie |
| ------ | ------ |
| `--json` | Wyjście czytelne dla maszyn (zobacz poniżej) |
| `--volumes-only` | Sprawdź zamontowane wolumeny na żądanie (pogrupowane według odcisku gniazda, urządzenia i identyfikatora systemu plików, z wykrywaniem `capacityVaries`) |
| `--compare-volumes <file>` | Porównaj bieżące obserwacje zamontowanych wolumenów z zapisaną migawką JSON z opcji `--volumes-only` |

Kod wyjścia wynosi `1`, gdy dowolny wynik ma poziom ważności `error`, dzięki czemu
polecenie działa jako bramka CI.

**Co oznacza komunikat „nie znaleziono problemów”.** Sprawdzenie, którego
nie można uruchomić, jest raportowane oddzielnie od sprawdzenia, które
się wykonało i nic nie wykryło:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Nieosiągalna baza danych blokuje pięć powiązanych sprawdzeń, a nieodpowiadający
demon — siedem. Bez tej sekcji pominięte sprawdzenia i czysty wynik wyglądałyby
identycznie na wyjściu, mimo że prowadzą operatora w przeciwnych kierunkach.

W formacie `--json` to samo rozróżnienie reprezentują dwa pola:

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

Pole `ok` oznacza „niczego nie znaleziono”, a `complete` — „sprawdzono wszystko”.
Bramka sprawdzająca wyłącznie `ok` nie odróżni zdrowej instalacji od nieprzebadanej.

Wyniki mają stabilny identyfikator `id` — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` itd. Wpis w `skipped` wskazuje identyfikator, pod
którym dane sprawdzenie zgłosiłoby wynik, lub `prefix.*`, gdy jedno sprawdzenie
raportuje kilka identyfikatorów.

Warto znać identyfikator `project.config-unloadable`, zanim będzie potrzebny:
demon odmawia uruchomienia przy konfiguracji, której nie może wczytać, zamiast
startować bez aplikacji, więc ten wynik odpowiada temu, co zakomunikowałoby
nieudane polecenie `omnitron up` w katalogu tego projektu. Sprawdzenie odczytuje
pliki bezpośrednio, zamiast odpytywać demona, ponieważ demon przechowujący
konfigurację wczytaną przed godzinami nie wie, że plik został od tego czasu
zmodyfikowany.

### `omnitron storage roots` {#omnitron-storage-roots}

Podgląd lub zapis lokalnych dla instancji identyfikatorów systemu plików
(`device` + `inode`) na potrzeby opcjonalnych rezerwacji wsadowych pamięci
masowej kontrolera (konfigurowalnych przez zmienne `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` oraz `OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Dodaj `--native`, aby wskazać bezpośrednio natywny host lokalny. Na nadzorowanym
demonie głównym ze skonfigurowanymi katalogami wirtualnymi te katalogi główne
aktywują również [ochronę rezerwy metryk kontrolera](./observability.md#virtual-host-reserve-protection).
Zobacz [Katalogi główne pamięci masowej i rezerwacje wsadowe](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Szczegółowa diagnostyka aplikacji — udostępniane usługi, szczegółowe zużycie
pamięci, oczekujące żądania.

| Opcja | Działanie |
| ------ | ------ |
| `--graph` | Wygeneruj graf zależności DI na żywo zamiast informacji o pamięci i usługach |
| `--format <mermaid|dot|json>` | Format grafu (domyślnie `mermaid`) |
| `--focus <token>` | Ogranicz graf do jednego tokenu i jego domknięcia |
| `--direction <ancestors|descendants|both>` | Kierunek domknięcia (domyślnie `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Wywołaj metodę RPC w nadzorowanej aplikacji:

```bash
omnitron exec api users findById u_42
```

Argumenty są parsowane jako JSON, jeśli wyglądają jak JSON; w przeciwnym razie
są traktowane jako ciągi znaków.

### `omnitron env <app>` {#omnitron-env-app}

Wyświetl rozwiązane zmienne środowiskowe aplikacji (po scaleniu nadpisań
projektu, stosu i samej aplikacji), domyślnie z zanonimizowanymi wartościami
sekretów. Obsługuje flagę `--json`.

| Opcja | Działanie |
| --- | --- |
| `--reveal` | Pokaż wartości sekretów jawnym tekstem (tylko `admin`; wywołuje `OmnitronDaemon.revealEnv` i zapisuje wpis w dzienniku audytu) |

## Zdalne demony {#remote-daemons}

Używaj tych samych [sprawdzeń ról i procesów](#check-a-running-node) dla węzłów lokalnych i zdalnych.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Dodaj węzeł zdalny (domyślny port `9700`) |
| `omnitron remote remove <alias>` | Usuń wpis węzła zdalnego |
| `omnitron remote list` | Wyświetl dodane węzły zdalne |
| `omnitron remote status <alias\|uuid> [--health]` | Sprawdź uruchomione role, obserwacje właściciela i procesy aplikacji według aliasu lub dokładnego zapisanego identyfikatora UUID węzła (przekaż `--health`, aby uwzględnić bieżącą kondycję demona/aplikacji z ograniczonymi kodami błędów) |

## Operacje na flocie {#fleet-operations}

Agregacja obejmująca wszystkie węzły zdalne (oraz demona lokalnego).

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron fleet status` | Status całej floty |
| `omnitron fleet health` | Kondycja całej floty |
| `omnitron fleet metrics` | Zagregowane metryki całej floty |
| `omnitron fleet list` | Wyświetl członków floty wraz ze świeżością sygnału heartbeat i aktywnymi rewizjami wstrzymania przydziału |
| `omnitron fleet drain <member-id> [--apply]` | Podgląd (domyślnie) lub nałożenie wstrzymania przydziału dla dokładnego punktu końcowego; działające procesy pozostają uruchomione |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Podgląd lub zdjęcie wstrzymania przydziału, gdy członek ma świeży sygnał heartbeat (`<= 30s`) i zgodną rewizję |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Podgląd lub zdjęcie wstrzymania przydziału dla członka w trybie offline oraz oznaczenie go jako offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Zweryfikuj wcześniej opublikowaną lokalną pulę zasobów statycznych względem przypiętych bajtów żądania i potwierdzenia |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Obserwuj bezpośrednie przejście systemu Linux bez zatrzymywania obciążeń |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Steruj przejściem systemu Linux lub je sprawdzaj (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); operacja `observe-external` wymaga podania `--review <sha256>` z zaakceptowanego na hoście skrótu potwierdzenia `runtime update status --journal`, aby uzgodnić niezależnie ukończoną instalację bezpośrednią dla niepodjętego planu w schemacie 5 |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Umieść lub sprawdź zweryfikowane archiwum operatora menedżera użytkownika systemu Linux bez jego aktywacji |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Obserwuj przypisany menedżer użytkownika systemu Linux i zwróć plan do oddzielnego zatwierdzenia |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Dostarcz zweryfikowany plan menedżera użytkownika do jego przypisanego odbiorcy bez wdrażania |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Wykonaj jednokrotnie (`execute`) lub obserwuj (`observe`) dokładne zatwierdzone polecenie menedżera użytkownika |

W przypadku przypisanego systemu Linux postępuj zgodnie z instrukcją [dostarczania i przejścia](./cluster.md#linux-system-delivery).
W przypadku zasobów aplikacji zobacz [przygotowanie i publikację bramy](./releases.md#prepare-gateway).

## Klaster (wybór lidera) {#cluster-leader-election}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron cluster status` | Potwierdzony organ, przyczyna, aktualność dzierżawy, epoka oraz operacje odgrodzone dla odbiorcy. Obsługuje `--json` |
| `omnitron cluster step-down` | Zwolnij bieżącą dzierżawę jako administrator |

Operacje klastrowe wymagają ustawienia `cluster.enabled: true` w konfiguracji
demona.

## Sekrety (szyfrowane w spoczynku) {#secrets-encrypted-at-rest}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron secret set <key>` | Zapisz sekret za pomocą ukrytego wprowadzania w terminalu lub ze standardowego wejścia |
| `omnitron secret set <key> --stdin` | Jawne odczytywanie ze standardowego wejścia na potrzeby automatyzacji |
| `omnitron secret get <key>` | Odczytaj odszyfrowany sekret |
| `omnitron secret list` | Wyświetl wszystkie klucze (wartości są ukryte) |
| `omnitron secret delete <key>` | Usuń sekret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Atomowo zmaterializuj lub obróć plik `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` wewnątrz `0700`) z jednego sekretu JSON w skarbcu `{ "user", "password" }` na potrzeby [ograniczonych sprawdzeń kondycji JSON-RPC](./infrastructure.md#bounded-jsonrpc-probes) |

Polecenie `secret sync-probe-netrc` łączy się z wybranym aktywnym lokalnym
kontrolerem, wykonuje jeden odczyt ze skarbca, waliduje `<name>`
(`^[a-z0-9][a-z0-9_-]{0,62}$`) oraz drukowalne tokeny poświadczeń ASCII
(odrzucając znaki `"`, `#`, `\` oraz `:` w polu `user`), serializuje
współbieżne zapisy poprzez katalog roboczy `.{name}.pending` o uprawnieniach
`0700`, wywołuje `fsync` na pliku i katalogu nadrzędnym, a następnie atomowo
zmienia nazwę na docelowy plik `health.netrc`. Odrzuca dowiązania symboliczne,
dowiązania twarde, pliki spoza nadzoru, nieprawidłowe uprawnienia/UID lub
rozmiar > 4096 bajtów; przerwany zapis pozostawia katalog `.{name}.pending`,
blokując kolejne synchronizacje do czasu, aż operator zweryfikuje zakończenie
procesu i wyczyści katalog roboczy. Zamontuj katalog nadrzędny w kontenerze
w trybie tylko do odczytu zamiast bindować plik bezpośrednio.

Demon przechowuje zaszyfrowaną kopertę w swoim magazynie stanu SQLite; dawny
plik `~/.omnitron/secrets.enc` stanowi starsze źródło migracji. Właścicielem
zapisów do skarbca jest działający demon. Odrzucony zapis RPC nigdy nie powoduje
awaryjnej modyfikacji plików bezpośrednio.

Pomiń wartość, aby wprowadzić ją w terminalu bez wyświetlania znaków, lub podaj ją
z bezpiecznego źródła na standardowe wejście. Dane wejściowe są ograniczone do
64 KiB; jeden końcowy znak LF lub CRLF jest usuwany. Puste wejście oraz
sprzeczne źródła pozycyjne/`--stdin` są odrzucane. Wartości pozycyjne nadal są
obsługiwane, ale generują ostrzeżenie, ponieważ historia powłoki i argumenty
procesu mogą je ujawnić. Polecenie `secret get` celowo wypisuje wartość; używaj go
tylko wtedy, gdy takie wyjście jest zamierzone.

Przechowuj referencje w konfiguracji projektu, na przykład
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referencje
ograniczają, która aplikacja otrzymuje daną wartość. Nie umieszczaj poświadczeń
w plikach źródłowych, pakietach frontendowych ani w argumentach poleceń.
Szyfrowanie w spoczynku nie zwalnia z konieczności ochrony hasła do skarbca,
kopii zapasowych stanu oraz konta hosta.

Zdalne wdrożenie przesyła rozwiązaną konfigurację oraz środowisko migracji przez
kanał SSH stdin w Xec, zamiast osadzać poświadczenia w argumentach poleceń.
Istniejąca dzierżawa wdrożenia nadal odgradza te operacje. Konfiguracja węzła
jest materializowana w prywatnych plikach (0600), aby aplikacje mogły uruchamiać
się ponownie niezależnie od kontrolera; administrator tego hosta może je odczytać.
Wyjście migracji korzysta ze wspólnego redaktora diagnostycznego, jednak aplikacje
nadal muszą same unikać wypisywania wartości sekretów. Nieudane lub przerwane
migracje nie są automatycznie ponawiane: przed podjęciem decyzji o ponownym
uruchomieniu należy sprawdzić ich rejestr.

## Wdrażanie {#deployment}

### Wdrażanie projektu — `omnitron deploy [project]` {#stack-deployment-and-rollback}

Polecenie `omnitron deploy [project]` uruchamia jednoetapowy potok wdrożeniowy
zdefiniowany w rejestrze (weryfikowany względem `OMNITRON_DEPLOYMENT_TARGET` — zobacz
[Weryfikacja potwierdzenia wdrożenia](./releases.md#deployment-target)) albo natywną,
zweryfikowaną podmianę niezmiennego wydania:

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
wydania wykorzystuje ten sam zweryfikowany przepływ pracy z poprzednim identyfikatorem.
W przypadku stosu lokalnego zobacz [Przypinanie stosu lokalnego](./releases.md#pin-a-local-stack).

Polecenia `omnitron deploy app` oraz `omnitron rollback` zostały celowo zachowane jako
odmowy: kończą działanie niezerowym kodem wyjścia bez modyfikowania aplikacji, ponieważ ich
dawna ścieżka dla pojedynczych aplikacji nie potrafiła ani zainstalować żądanej wersji,
ani przywrócić wcześniejszego artefaktu. Odpowiadające im mutacje RPC również odrzucają
żądanie przed wprowadzeniem jakichkolwiek zmian w bazie danych lub procesach.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Buduje artefakt aplikacji bez jego wysyłania ani uruchamiania. Aby zbudować wydanie
wraz z commitami źródłowymi, manifestami i bramkami jakości, użyj `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Wyświetla adresy onion usług ukrytych sieci Tor dla każdego kontenera Tor na tej maszynie
lub zawęża wynik do pojedynczego `[project]` i `[stack]`. Obsługuje globalną flagę `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktura {#infrastructure}

Zarządzanie kontenerami infrastruktury (Postgres / Redis / MinIO /
niestandardowe) udostępnianymi zgodnie z `omnitronConfig.infrastructure` każdej aplikacji.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron infra up` | Udostępnia i uruchamia wszystkie usługi infrastruktury |
| `omnitron infra down` | Usuwa kontenery należące do bieżącej konfiguracji samodzielnej (standalone), zachowując ich wolumeny. Przestarzała opcja `--volumes` jest odrzucana. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Sprawdza bieżący host albo odnajduje stos w rejestrze i wyświetla jego lokalne kontenery lub zdalne obserwacje z poszczególnych węzłów. [Odczyt inwentarza](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Wyświetla logi jednej lub wszystkich usług infrastruktury |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwiera powłokę PostgreSQL lokalnego stosu lub wykonuje pojedyncze zapytanie SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwiera powłokę Redis lokalnego stosu lub wykonuje polecenie Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Z opcją `--stack` pozwala przejrzeć (`--dry-run`), wykonać (`--review` + `--request-id` po zatrzymaniu aplikacji z `--keep-infrastructure`) lub sprawdzić (`--status`) migracje za pośrednictwem przypisanego w rejestrze właściciela stosu (`OmnitronProject`); dodaj `--release <id> --ledger <file>` dla przygotowanych lokalnych migracji wydania z rejestrami per program. Bez `--stack` w samodzielnym ekosystemie uruchamia skrypty `pnpm run migrate` przestrzeni roboczej w kolejności zależności. Zobacz [Migracje baz danych](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Odtwarza własne kontenery przy użyciu ich istniejących wolumenów. |

Bezpośrednie mutacje infrastruktury wymagają instalacji samodzielnej (standalone). W przypadku projektów deklarujących nazwane stosy do tworzenia lub usuwania kontenerów należy używać cyklu życia projektu i stosu. Dołączony węzeł wymaga przyjęcia za pośrednictwem protokołu cyklu życia klastra. Bezpośrednie operacje na kontenerach weryfikują własność i przed usunięciem używają zaobserwowanego identyfikatora Docker ID.

## Potoki (automatyzacja Xec) {#pipelines-xec-automation}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron pipeline check <file>` | Waliduje definicję JSON i jej graf zależności w trybie offline |
| `omnitron pipeline list` | Wyświetla listę wszystkich potoków |
| `omnitron pipeline show <id>` | Sprawdza pojedynczą definicję i jej bieżącą rewizję |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Tworzy definicję JSON lub zastępuje jej zweryfikowaną rewizję bez nadpisywania równoległych zmian |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Zapisuje trwałe, zweryfikowane żądanie bez jego wykonywania |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Przejmuje i uruchamia jednorazowo przygotowane żądanie |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Wznawia wykonanie od zweryfikowanego punktu kontrolnego bez ponownego odtwarzania ukończonej pracy |
| `omnitron pipeline reconcile <runId>` | Sprawdza zdalne potwierdzenia uruchomienia bez zlecania nowych zadań |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Odczytuje bieżącą rewizję i przekazuje ją do wykonania |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Sprawdza kroki, próby, status, zachowane dane wyjściowe oraz opcjonalną weryfikację potwierdzenia powłoki |
| `omnitron pipeline cancel <runId>` | Wysyła żądanie anulowania i oczekuje na zakończenie własnego wykonania |

Wszystkie metody RPC potoków wymagają uprawnień `admin`. Parametry są traktowane jako dane, a nie podstawienia kodu źródłowego. Nieudane, anulowane i przerwane uruchomienia powodują zwrócenie niezerowego kodu wyjścia przez polecenie statusu. Definicje, limity oraz mechanizm odzyskiwania opisano w sekcji [Automatyzacja Xec](./automation.md).

## Kopie zapasowe {#backups}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron backup create [database]` | Tworzy kopię zapasową jednej bazy danych lub, bez argumentu, każdej lokalnie udostępnionej bazy danych stosu |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Przechwytuje bieżącą zawartość obiektów jednego zasobnika |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Przechwytuje tożsamość onion jednego stosu |
| `omnitron backup full` | Odwiedza bazy danych stosu, zadeklarowane zasobniki MinIO, klucze Tor oraz stan demona na tym hoście |
| `omnitron backup list` | Wyświetla listę kopii zapasowych wraz z ich identyfikatorem, stosem, celem i zasobnikiem |
| `omnitron backup restore <id>` | Przywraca kopię do zapisanego źródła |
| `omnitron backup schedule <target> <cron>` | Planuje harmonogram dla jednej bazy danych, `all` baz danych lub przebiegu `full` |
| `omnitron backup schedules` | Pokazuje skonfigurowane harmonogramy, ich ostatni wynik i następne uruchomienie |
| `omnitron backup unschedule <target>` | Usuwa harmonogram |

Aby pominąć jedną lokalną bazę danych w cyklicznym przebiegu `all` lub `full`, skonfiguruj
[wykluczenie bazy danych z harmonogramu](./configuration.md#scheduled-database-exclusions)
na demonie będącym właścicielem jej harmonogramu. Polecenie `omnitron backup schedules` wskazuje
bazy danych dostępne wyłącznie do ręcznego tworzenia kopii zapasowych. Jego wyjście JSON zawiera załadowane
`scheduledDatabaseExclusions` oraz `excludedDatabases` dla każdego przebiegu. Ręczne wykonanie
`omnitron backup create catalog/dev/cache` nadal przechwytuje wybraną bazę danych.

W przypadku kopii zapasowych zasobów podaj jawnie projekt i stos. Infrastruktura zachowana
na czas zatrzymania procesów zapisujących aplikacji pozostaje adresowalna. Demon weryfikuje
własność kontenera i używa jego niezmiennego identyfikatora. Indeks archiwów zapisuje
projekt, stos oraz zasobnik; przywracanie odrzuca niedostępne źródło zamiast
wybierać inny stos. Starsze archiwa bez metadanych pochodzenia wymagają dokładnie
jednego kwalifikującego się lokalnego celu. Starsze archiwa obiektów odwołują się do zasobnika `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Tworzenie i przywracanie kopii wymaga uprawnień administratora. Klienci CLI oraz Console współdzielą
kontrakt Netron `OmnitronBackups`; `createArtifactBackup` akceptuje
`{ project, stack, kind: 'storage-objects', bucket }` lub
`{ project, stack, kind: 'tor-keys' }`.

Przebieg `full` raportuje każdy cel niezależnie, w tym wykazy niezadeklarowanych zasobników
oraz niepowodzenia. Obejmuje on udostępnione zasoby na odbierającym demonie;
nie kontaktuje się automatycznie ze zdalnymi demonami. Wykaz zasobników MinIO pochodzi
z zadeklarowanych `buckets` stosu. Jawne przechwytywanie artefaktów może wskazać inny
zasobnik w tej samej udostępnionej usłudze.

Zawartość obiektów jest przesyłana strumieniowo przez współdzielony potok kopii zapasowych z ograniczoną współbieżnością.
Każda operacja posiada własny prywatny katalog poświadczeń; poświadczenia nie pojawiają się w
argumentach poleceń na hoście. Migawka jest publikowana dopiero po zakończeniu transferu i walidacji
archiwum. Zmiany wykazu podczas kopiowania, nieobsługiwane nazwy obiektów oraz nazwy
kolidujące w przenośnym systemie plików powodują jawne niepowodzenie.

Te archiwa obiektów zachowują bieżące bajty, a nie historię wersji S3, polityki,
metadane obiektów czy tagi. Pełny przebieg nie jest atomową migawką obejmującą wszystkie usługi.
Wstrzymaj zapisy, gdy wymagana jest spójność na poziomie aplikacji. Przywracanie nadpisuje
zarchiwizowane klucze, pozostawia pozostałe klucze nienaruszone i wymaga istniejącego zasobnika. Jeśli przywracanie
zostanie przerwane, uzgodnij stan miejsca docelowego przed wznowieniem procesów zapisujących.

Zrzuty baz danych korzystają z prywatnego pliku przejściowego i jednego limitu czasu dla procesu lokalnego,
kompresji, zapisu plików oraz publikacji. Domyślny budżet czasowy transferu bazy danych wynosi
30 minut na zrzut lub przywrócenie. Skonfiguruj go na każdym demonie zgodnie z opisem w
[polityce kopii zapasowych baz danych](./configuration.md#database-backup-policy). Plik docelowy
jest tworzony na wyłączność; istniejący plik nigdy nie zostaje nadpisany. Zawartość pliku oraz
katalog nadrzędny są synchronizowane przed potwierdzeniem pomyślnej publikacji. Jeśli publikacji
lub indeksowania nie można potwierdzić, kompletny plik docelowy jest zachowywany, a błąd
wskazuje ten plik oraz niepewny stan operacji. Sprawdź tę ścieżkę oraz indeks kopii zapasowych przed
powtórzeniem operacji.

Historyczne rekordy `.meta.json` są usuwane dopiero po trwałym potwierdzeniu przez indeks SQLite
tej samej tożsamości i metadanych. Błąd bazy danych, konfliktujący rekord lub
niepowodzenie usunięcia pliku powodują zachowanie pliku źródłowego do późniejszej ponownej próby. Chroni to indeks;
nie weryfikuje jednak, czy archiwum pozwala przywrócić dane swojej aplikacji.

Nieudane żądania, częściowe przechwycenie oraz pusty przebieg przechwytywania zwracają niezerowy kod
wyjścia CLI. Operacje przywracania i modyfikacje harmonogramów wymagają pozytywnego potwierdzenia.
Polecenia odczytu odróżniają brakujące dane diagnostyczne od pustego indeksu i nadal
pokazują nieobjęte ochroną stosy, gdy nie istnieją żadne kopie zapasowe ani harmonogramy. Wcześniejszy nieudany
przebieg harmonogramowy pozostaje ostrzeżeniem w zapytaniu o status, które poza tym zakończyło się powodzeniem.

Polecenie `omnitron backup schedules` raportuje efektywny budżet transferu bazy danych oraz
`databaseFreshness` (`source: 'postgres-index'`, dzielące zinwentaryzowane lokalne
bazy danych PostgreSQL na `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, a także `unreachableStacks` i `inventoryIncomplete`,
uwzględniane również w `omnitron backup list`) obok
harmonogramów i ich ostatnich wyników; flaga `--json` zwraca te same dane diagnostyczne.
Przekroczony budżet oznacza nieudaną operację, nigdy częściową udaną kopię zapasową.
Przywracanie PostgreSQL ignoruje osobiste pliki startowe `psql` i zatrzymuje się na pierwszym błędzie
SQL. Ani błąd SQL, ani przekroczenie limitu czasu nie wycofuje instrukcji już zastosowanych w
celu: przywracanie nie jest pojedynczą transakcją. Utrzymuj procesy zapisujące zatrzymane i
zbadaj środowisko docelowe przed podjęciem decyzji, czy przywrócić ponownie, czy odzyskać dane
w inny sposób.

Zakończenie działania lokalnego klienta Docker nie dowodzi, że polecenie wewnątrz kontenera
przestało działać. Potok raportuje nierozstrzygnięte czyszczenie zamiast deklarować zakończenie.
Budżet bazy danych dotyczy każdego zrzutu lub przywracania PostgreSQL na tym demonie;
transfery S3 oraz archiwa Tor mają osobne limity. Nadpisania dla poszczególnych baz danych ani
zweryfikowane kończenie procesów exec wewnątrz kontenerów nie są zaimplementowane.

### Inspekcja i uzgadnianie pojedynczej operacji {#backup-operation-recovery}

**Dostępne od wersji Omnitron 0.4.13.** Polecenia te udostępniają istniejący
kontrakt operacji `OmnitronBackups`. Korzystają one z tych samych pokwitowań co kontroler;
nie istnieje osobny rejestr zadań CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

Polecenie `omnitron backup operations` wyświetla niezakończone próby tworzenia i przywracania kopii zapasowych. Z pełnym identyfikatorem UUID
odczytuje daną próbę wraz z jej historią końcową. Inspekcja jest operacją tylko do odczytu.
Anulowanie oraz uzgodnienie wymagają uprawnień administratora oraz dokładnej rewizji,
która została sprawdzona. Nieaktualna rewizja kończy się niepowodzeniem bez pobierania nowszej i
powtarzania działania.

`reconcile` obserwuje to samo wykonanie; nigdy nie powtarza zrzutu ani przywracania.
`cancel` zwraca się do właściciela o zatrzymanie tej próby i oczekuje na ograniczone czasowo potwierdzenie.
Pomyślne uzgodnienie może zwrócić **nieudaną** kopię zapasową: oznacza to, że zatrzymanie jej
wykonania zostało potwierdzone, a nie że utworzono archiwum. Niezakończony lub nieznany
wynik zwraca niezerowy kod wyjścia oraz `BACKUP_OUTCOME_UNCONFIRMED` wraz z pełnym
pokwitowaniem w błędzie JSON. Niezweryfikowana próba zachowuje swoją blokadę zasobu. Żadne z tych poleceń nie promuje
niekompletnego archiwum ani nie wymyśla identyfikatora kontenera, gdy jego utworzenie nie zostało potwierdzone.

W backendzie zbudowanym z `982499fb` przeterminowany transfer bazy danych ma przypisany
kod `BACKUP_DEADLINE_EXCEEDED`. Odczytaj jego `state` przed podjęciem działania. Pokwitowanie `failed`
potwierdza, że wykonanie się zakończyło. Pokwitowanie `unknown` oznacza, że limit czasu
upłynął, a wykonanie nadal wymaga uzgodnienia. Identyfikator UUID operacji łączy
pokwitowanie z diagnostyką demona zawierającą fazę transferu oraz rozmiar archiwum w bajtach.
We wcześniejszych kompilacjach sprawdź pasujący przebieg harmonogramu lub błąd demona,
gdy pokwitowanie raportuje wyłącznie `BACKUP_FAILED`.

### Przegląd nieznanej kopii zapasowej {#backup-unknown-review}

**Dostępne od wersji Omnitron 0.4.13.** Gdy uzgadnianie wykonawcy nie jest w stanie ustalić
wyniku kopii zapasowej bazy danych, administrator może użyć `omnitron backup acknowledge`,
aby zezwolić na wykonanie nowej kopii zapasowej bez twierdzenia, że poprzednia powiodła się, nie powiodła lub została zatrzymana:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Polecenie zapisuje uwierzytelnionego aktora, powód, znacznik czasu oraz przeglądaną
rewizję w pierwotnym pokwitowaniu. Jego stan pozostaje jako `unknown`; brak jest
dowodu ukończenia lub certyfikowanego archiwum. Istniejące archiwa oraz nierozstrzygnięte pliki
przejściowe pozostają nienaruszone. Stary identyfikator operacji nie może zostać uruchomiony ponownie. **Nowy** identyfikator kopii zapasowej może
zająć bazę danych, podczas gdy przywracanie i inne działania na tym zasobie pozostają zablokowane
do czasu, aż natywne uzgodnienie potwierdzi, że stare wykonanie zostało zatrzymane lub nie istnieje.
Kontroler odmawia przeglądu, dopóki nadal jest właścicielem próby lub przygotowuje
przekazanie środowiska uruchomieniowego. Polecenie `backup operations` nadal wyświetla przejrzane nieznane próby.

Zerowy kod wyjścia potwierdza jedynie, że przegląd został zatwierdzony. Po przerwanej
odpowiedzi sprawdź pierwotne pokwitowanie zamiast powtarzać decyzję z
nowszą rewizją. Anulowanie i uzgadnianie zachowują własne mechanizmy sprawdzania wyników.

W przypadku kontrolera starszego niż ten RPC flaga `--offline` korzysta z tego samego dziennika operacji.
Wymaga ona zatrzymania wszystkich usług zarządzanych w ramach normalnego cyklu życia,
czystego zamknięcia zapisanego właściciela i dowodów z natywnych procesów oraz wybranego środowiska uruchomieniowego
obsługującego przegląd kopii zapasowych. Polecenie **nie** zatrzymuje usług samodzielnie. Przygotuj
okno serwisowe oraz plan wycofania przed użyciem tej ścieżki; zwykłe polecenie online
nie wymaga zatrzymywania usług na kontrolerze obsługującym tę funkcję.

Po zapisaniu przeglądu wybór środowiska uruchomieniowego, podmiana backendu oraz odzyskiwanie
odrzucają kontroler, który nie potrafi zachować jego historii i ograniczenia przywracania.
Wycofanie zmian musi zachować kompatybilny backend, nawet jeśli wydania aplikacji lub
właściciel wykonania wrócą do swoich poprzednich wersji. Jest to decyzja dopuszczająca,
a nie naprawa brakującego pokwitowania wykonania.

Harmonogramy przetrwają restarty demona; nie uruchamiają się, gdy demon jest wyłączony.
Aktywne przechwytywanie, przywracanie oraz zaplanowane retencje blokują przekazanie backendu. Przygotowanie
wstrzymuje przyjmowanie harmonogramów, a przerwane przekazanie ponownie uzbraja zapisane harmonogramy.

Omnitron 0.4.9 zabezpiecza również jawne operacje `OmnitronBackups.deleteBackup`.
Usuwanie archiwów jest asynchroniczne, dzięki czemu kasowanie dużych plików nie zatrzymuje
wywołań RPC ani sygnałów heartbeat. Przywracanie i usuwanie jednego archiwum są wykonywane sekwencyjnie; niezależne
archiwa pozostają niezależne. Usunięcie jest potwierdzane dopiero po usunięciu plików oraz
wpisu w indeksie. W razie niepowodzenia sprawdź zgłoszony identyfikator przed ponowieniem próby:
pliki mogą być już nieobecne, podczas gdy indeks przechowuje informację o niedokończonym czyszczeniu.
Listowanie nigdy nie kończy takiego usuwania niejawnie.

## Kubernetes {#kubernetes}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Wyświetla listę podów Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Skaluje wdrożenie |

## Węzły (maszyny infrastruktury) {#nodes-infrastructure-machines}

Rejestruj maszyny fizyczne i wirtualne na potrzeby operacji na flocie oraz
zdalnych wdrożeń. W odróżnieniu od `remote daemons`, węzły to cele SSH,
na których demon może działać, ale nie musi.

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron node list` (alias `ls`) | Zarejestrowane węzły i ostatnio zaobserwowany stan łączności. Flaga `--json` zwraca pełne identyfikatory w `data.nodes`. |
| `omnitron node add ...` | Rejestruje węzeł (zobacz flagi poniżej) |
| `omnitron node update <id> ...` | Aktualizuje węzeł |
| `omnitron node remove <id>` (alias `rm`) | Usuwa węzeł |
| `omnitron node check [id]` | Sprawdza łączność (dla wszystkich węzłów, jeśli pominięto identyfikator) |
| `omnitron node ssh-keys` | Wyświetla listę dostępnych kluczy SSH z `~/.ssh/` |
| `omnitron node reconcile <node>` | Sprawdza historyczne niezweryfikowane metryki; tylko dla administratora |
| `omnitron node alert-drill <node> [--reconnect]` | Kolejkuje i weryfikuje [oznaczony incydent testowy](./observability.md#alert-drill) z jednego przyłączonego workera. Wymaga uprawnień administratora. |

Użyj `omnitron --json node list` do automatyzacji operacji na flocie. Każdy węzeł zawiera pełny identyfikator, punkty końcowe, środowisko uruchomieniowe, tagi oraz najnowszy status. Wartość `null` oznacza, że kontroler nie ma jeszcze żadnej obserwacji. To samo polecenie działa również ze starszymi kontrolerami.

Narzędzia przeglądarkowe i CLI interpretujące surowe wyniki sprawdzania węzłów mogą
importować `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` oraz typy `OmnitronCheck` /
`OmnitronFinding` z `@omnitron-dev/omnitron/node-check`. Klasyfikują one
każdą obserwację jako `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
dzięki czemu przekroczenia czasu SSH lub zniekształcone dane wyjściowe nigdy nie są błędnie odczytywane jako `not-installed` ani `not-running`.

W przypadku uwierzytelniania kluczem SSH rejestr węzłów przechowuje odwołanie do pliku lub zaszyfrowany klucz prywatny. Podczas odczytu lub edycji węzła dla klucza osadzonego wyświetlana jest opcja **Keep stored key**. Zmiana hosta, portu lub konta SSH węzła wymaga jawnego wyboru poświadczeń. Istniejące klucze osadzone są przenoszone do sejfu podczas uruchamiania. Jeśli sejf jest niedostępny, oryginalne poświadczenie jest zachowywane na potrzeby odzyskiwania, a kontroler zgłasza oczekującą migrację.

Polecenie `node reconcile` działa w trybie tylko do odczytu, chyba że podano `--restore`. Porównuje ono zachowane
próbki źródłowe z bazą PostgreSQL przy użyciu oryginalnego znacznika czasu, wartości i znormalizowanych
etykiet. Pasujące próbki są wykorzystywane ponownie; brakujące próbki są przywracane w ramach trwałej
transakcji zapisu Titan. Źródło akceptuje dowód dopiero po zatwierdzeniu tej transakcji.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

Parametr `--pages` ma domyślną wartość `1` i przyjmuje zakres `1..2000`; pojedyncza strona zawiera maksymalnie 256 wpisów
i 2 MiB. Wyjście JSON zawiera liczniki, nierozwiązane wiersze źródłowe oraz obiekt `continuation`.
Jego pola `after`, `through` i `epoch` można wznowić za pomocą flag `--after`, `--through` oraz
`--epoch`. Po nieudanym potwierdzeniu należy ponowić próbę z tym samym kursorem. Powtórzenie
zakończonej naprawy nie tworzy nowych próbek.

Źródło musi obsługiwać protokół uzgadniania. Starszy węzeł bez
niezweryfikowanych wpisów odpowiada jako operacja pusta (no-op). W przypadku starszego węzła z lukami należy przygotować
kompatybilną aktualizację lub zweryfikowanego workera konserwacyjnego; polecenie nie wykonuje po cichu
kodu przez SSH. Zobacz [uzgadnianie historyczne](./cluster.md#reconcile-historical-metric-receipts).

### Flagi polecenia `omnitron node add` {#omnitron-node-add-flags}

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

Z flagą `--ssh-secret-stdin` interaktywny terminal wyświetla zamaskowany monit: klawisz **Enter**
zatwierdza hasło lub frazę dostępową klucza, a **Ctrl+C** anuluje operację bez zmiany węzła.
Potok jest odczytywany do znaku EOF; pojedynczy końcowy znak LF/CRLF jest usuwany, natomiast spacje są zachowywane.
Dane wejściowe są ograniczone do 64 KiB. Sekrety nigdy nie są przekazywane jako argumenty wiersza poleceń.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

W przypadku `node update` sekret dotyczy metody uwierzytelniania zapisanej w rejestrze dla tego węzła, chyba że
flaga `--ssh-auth` jawnie ją zmienia. Dzięki temu istniejący węzeł uwierzytelniany kluczem otrzymuje frazę
dostępową klucza bez konieczności powtarzania `--ssh-auth key`.

## Webapp (interfejs konsoli) {#webapp-console-ui}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron webapp build` | Buduje paczkę React + Vite |
| `omnitron webapp start [-f]` | Uruchamia Console i włącza autostart; `-f, --force` jawnie zastępuje kontener należący do tej instancji |
| `omnitron webapp stop` | Zatrzymuje Console tej instancji i wyłącza autostart |
| `omnitron webapp status` | Odczytuje stan kontenera i opublikowany adres |
| `omnitron webapp open` | Otwiera Console, uruchamiając ją w razie potrzeby tymczasowo bez zmiany ustawień autostartu |

Omnitron 0.4.13 zapewnia jeden cykl życia Console dla CLI i demona. Uruchomienie korzysta
z lokalnego gniazda administratora obsługującego demona oraz jego skonfigurowanych portów i
polityki publikacji. Polecenia status i stop sprawdzają Dockera niezależnie, dzięki czemu awaria
backendu nie uniemożliwia zatrzymania jego Console. Aktywna, zweryfikowana aktualizacja środowiska uruchomieniowego
rezerwuje zmiany w Console do czasu, aż jej potwierdzenie osiągnie stan końcowy.
Te lokalne operacje cyklu życia wykorzystują natywne blokady systemów macOS/Linux.

Wszystkie pięć poleceń obsługuje globalną flagę `--json`. Wynik budowania zawiera pola `distPath` i
`durationMs`; wyjście podprocesu budującego jest przechwytywane. Polecenie start raportuje zaobserwowane
pola `running`, `healthy`, `port`, `url` oraz `autoStart`; stop raportuje `stopped` i
`autoStart`. Wartość `null` dla `autoStart` oznacza, że nie istniała żadna zapisana konfiguracja demona do
zaktualizowania. Polecenie open czeka na program uruchamiający przeglądarkę systemową i raportuje `browserOpened`
oraz informację, czy najpierw uruchomiło Console.

Błędy cyklu życia rozróżniają `outcome: "not-started"` (na przykład gdy demon
jest nieobecny), `"unknown"` (operacja na kontenerze nie powiodła się i mogła wprowadzić częściowe
zmiany) oraz `"applied"` (akcja Console zakończyła się powodzeniem, ale kolejny krok,
taki jak otwarcie przeglądarki systemowej, nie powiódł się). Wynik `applied`
nie oznacza wycofania zmian. Przed ponowieniem próby sprawdź stan za pomocą `omnitron --json webapp status`.


## Baza wiedzy (MCP) {#knowledge-base-mcp}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron kb mcp` | Uruchamia serwer MCP stdio dla asystentów AI |
| `omnitron kb index [--full] [--watch]` | Ponownie indeksuje bazę wiedzy |
| `omnitron kb status` | Kondycja i statystyki indeksu bazy wiedzy |
| `omnitron kb query <question>` | Testuje zapytanie względem bazy wiedzy |

## Kody wyjścia {#exit-codes}

| Kod | Znaczenie |
| --- | --------- |
| `0` | Sukces |
| `1` | Błąd ogólny (demon nieosiągalny, błąd autoryzacji/RPC, błąd konfiguracji, niespełniona bramka lub blokada) |
| `2` | `JSON_OUTPUT_UNSUPPORTED`, niezgodność sumy kontrolnej `migrate verify`, niedostępny `OmnitronCluster` przy `cluster status` lub niekompletne dane diagnostyczne `stack diagnose` / `release status` |
| `130` | Przerwano przez `Ctrl+C` (`SIGINT`) |

W połączeniu z wyjściem `--json` w zupełności wystarcza to do sterowania dowolnym potokiem CI lub
agenta.

## Wskazówki {#tips}

- **`omnitron --json status | jq ...`** — przekieruj wyjście do jq, aby wykonać dowolne
  sprawdzenie w skrypcie.
- **`omnitron logs my-app -f --grep error`** — zawęź śledzenie logów do
  kluczowego wzorca.
- **`omnitron exec my-app users findById '"u_42"'`** — zwróć uwagę na
  ujęty w cudzysłów ciąg JSON dla argumentu.
- **`omnitron status` przed `up`** — sprawdzenie, co już
  działa, zapobiega przypadkowemu podwójnemu uruchomieniu.
- **`omnitron --json`** w przepływach pracy agentów — nigdy nie parsuj
  stylowanego wyjścia; nie jest ono stabilne.

## Wydania {#releases}

`omnitron release` buduje i weryfikuje artefakty z commitów projektu oraz środowiska
uruchomieniowego. Zobacz [Wydania i weryfikacja](./releases.md), aby poznać polecenia budowania, atestacji,
transferu w magazynie artefaktów oraz retencji.

Użyj `omnitron release status <project>`, aby zobaczyć bieżące stany stosów, osiągalność
węzłów oraz liczbę aplikacji obok ich ostatnich zapisanych wdrożeń.
Flaga `--json` zawiera te same dowody. Kod wyjścia `2` sygnalizuje niepełną odpowiedź,
w tym niezgłoszoną bieżącą tożsamość wydania; nie należy go traktować jako
„nic nie wdrożono”. Polecenia `release list` i `show` opisują artefakty kontrolera
oraz historię audytu, a nie potwierdzenie, że te artefakty są obecnie uruchomione.

`omnitron release status <project> --inspect-installed` dodaje jawną inspekcję tylko do odczytu
zachowanych archiwów każdego stosu, modułu rozruchowego (bootstrap) oraz zgłaszanej kompilacji
frameworka. Operacja ta nie restartuje aplikacji ani nie zmienia ich dowodów uruchomienia. Suma SHA-256
archiwum i liczba bajtów identyfikują każde pasujące wydanie z katalogu; modyfikacje,
niejednoznaczne dopasowania oraz niedostępne backendy węzłów pozostają widoczne. Wyjście JSON przechowuje te
wyniki w polu `installed`, oddzielnie od zweryfikowanych potwierdzeń uruchomienia i historii audytu.
Pasujący moduł rozruchowy (bootstrap) to sprawdzenie częściowe, a nie dowód na całość zainstalowanego lub załadowanego kodu.
Operacja jest dostępna dla użytkowników z rolą viewer i podlega limitom węzłów, archiwów oraz czasu.

## Dodatkowe polecenia operacyjne {#additional-operational-commands}

| Polecenie | Zachowanie i ważne opcje |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uruchamia narzędzie kont projektu na zdalnym stosie. `--username` tworzy konto i zapisuje wygenerowane hasło w skarbcu; `--show` i `--census` służą do jego inspekcji. `--remove` wymaga podania identyfikatora konta. Model ról oraz implementację narzędzia dostarcza projekt. |
| `omnitron stack maintenance <project> <stack> [action]` | Domyślnie odczytuje blokadę prac serwisowych bramy. `on --minutes 15` ustawia blokadę ograniczoną czasowo; `off` ją zwalnia. Przekaż `--user-hold <hex>` wraz z `--json` (bez `--minutes`) dla zweryfikowanych akcji serwisowych pary użytkowników: `review`, `hold`, `verify` oraz `release`. |
| `omnitron remote restart <alias> <app>` | Restartuje wskazaną aplikację na zarejestrowanym zdalnym demonie. |
| `omnitron fleet rollout import <runtimes...>` | Dopuszcza zapieczętowane kompilacje dla systemu Linux w ramach konta kontrolera. Identyczne operacje importu ponownie wykorzystują niezmienny wpis katalogu. |
| `omnitron fleet rollout builds` | Wyświetla listę commitów w katalogu, architektur, wersji Node oraz skrótów. Obsługuje `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Zapisuje partię i rozpoczyna kwalifikację. `--stage` dystrybuuje pasujące kompilacje z katalogu. `--apply` przesyła plan po zakwalifikowaniu każdego węzła. `--wait` śledzi kwalifikację lub aktywację. Użyj `--request-id <uuid>` dla idempotentnego przesłania. |
| `omnitron fleet rollout apply <id>` | Uruchamia zweryfikowaną, zarządzaną aktualizację backendu w zaplanowanej kolejności. |
| `omnitron fleet rollout status [id]` | Odczytuje zapisany plan (w tym `Selection revision at preflight <N>` / `preflightSelectionRevision`) oraz wynik każdego serwera. Użyj `--wait`, aby śledzić postęp. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Weryfikuje niepewny wynik na podstawie bieżących dowodów z węzła (użyj `--superseded-by`, gdy uzgadniasz stan względem nowszego zapieczętowanego commita). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | Polecenia dostarczania systemowego Linux dla zarejestrowanych węzłów, dopuszczania odbiorców oraz pasywnego odzyskiwania stage-fence. Zobacz [Dostarczanie systemowe Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Polecenia dostarczania pary menedżera użytkowników Linux, wiązania planu oraz jednorazowego przekazania rezydentnego. Zobacz [Dostarczanie systemowe Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Zachowuje niezmienne pule zasobów statycznych między wydaniami na zdalnym węźle lub lokalnie (`--local`). Zobacz [Niezmienne pule zasobów statycznych](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokalny przepływ pracy kustosza przez gniazdo Unix do dwustronnego zatwierdzania starszych powiązań infrastruktury za pomocą Ed25519 + X25519. Zobacz [Zachowane powiązania infrastruktury](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Sprawdza lokalnie zainstalowane interfejsy CLI dostawców Agent Studio oraz gotowość adapterów. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Łączy lokalny adapter subskrypcji z obszarem roboczym projektu lub pokojem planowania. Zobacz [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Buduje i instaluje Omnitron na zarejestrowanych węzłach. Rozpocznij od `--dry-run`; `--keep` steruje liczbą zachowanych wersji. Nieczyste drzewo robocze wymaga `--allow-dirty`. |
| `omnitron secret generate <key>` | Generuje sekret w skarbcu bez wypisywania jego wartości. `--bytes` akceptuje 16–1024 (domyślnie 32); `--encoding` akceptuje base64, base64url lub hex. |
| `omnitron secret copy <from> <to>` | Kopiuje wartość między kluczami w skarbcu bez jej wypisywania. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generuje powiązane hasło RPC i wartość uwierzytelniania bitcoind. Wymaga `--user-key` oraz `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspekcjonuje usługi na zdalnym hoście bez ich modyfikowania. Opcjonalne powtarzalne selektory: `--unit`, `--path`, `--snap`, `--config`. Klucze konfiguracyjne poświadczeń są odrzucane. |
| `omnitron audit` | Wyświetla zmiany w płaszczyźnie sterowania, od najnowszych. Filtruj za pomocą `--action`, `--resource`, `--actor` i `--before`. Kontynuuj stronicowanie za pomocą `--before-id <entry-id>`; nie łącz obu opcji kursora. `--limit` akceptuje 1–500, domyślnie 50. |

Tryby czyszczenia kont należą do narzędzia projektu: `--leftovers` wykonuje
spis, `--leftovers rehearse` podgląda usunięcie w wycofywanych transakcjach,
a `--leftovers apply` zleca zatwierdzone usunięcie. Przed zastosowaniem czyszczenia
sprawdź spis i politykę projektu.

Potwierdzenia planu floty udostępniają `backupOperations` każdego celu. CLI oraz Console
pokazują ich identyfikatory, rewizje i zasoby przed zastosowaniem planu. Ukończone
archiwa pozostają dostępne. Zakończona próba nie wymaga anulowania; zmienione lub
nowe aktywne próby wymagają ponownej weryfikacji. Automatyczne wycofanie nie ma uprawnień
do anulowania kopii zapasowych rozpoczętych po zaplanowaniu.

## Odzyskiwanie floty i ingress hosta {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` zleca wybranemu węzłowi odzyskanie
aktywacji pakietu na podstawie jego potwierdzenia. Użyj potwierdzenia wygenerowanego przez odpowiednią
operację; odzyskiwanie nie jest nowym wydaniem ani poleceniem do wdrażania dowolnych plików.

`omnitron infra ingress` zarządza ingresem należącym do hosta niezależnie od stosów
aplikacji. Operacje sterowane manifestem używają `expectedGeneration` do sprawdzeń
typu compare-and-swap, dzięki czemu nieaktualny plan nie może nadpisać nowszego stanu właściciela:

- `omnitron --json infra ingress configure <host.json>` — jednorazowa, niezmienna konfiguracja proxy hosta
- `omnitron --json infra ingress status` — odczyt skonfigurowanych i zaobserwowanych generacji, `ownerRevisions` oraz `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — kontrola dopuszczenia tylko do odczytu (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — niezmienna inscenizacja + rzeczywiste `nginx -t` (`nativeConfigValidated: true`, zwraca `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — atomowa publikacja dowiązania symbolicznego + potwierdzenie loopback (obsługuje `preparedOwnerRevision` oraz początkowe przejęcie `takeover` ze starszej konfiguracji)
- `omnitron --json infra ingress remove <manifest.json>` — usunięcie jednego właściciela `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — wycofanie jednego właściciela przy użyciu `fromGeneration`, `expectedGeneration` oraz `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — wycofanie początkowego przekazania źródła starszego typu sekwencji 1 przed dołączeniem kolejnego najemcy
- `omnitron --json infra ingress recover` — uzgodnienie przerwanej publikacji lub dziennika przejęcia

Zobacz [Publiczny ingress należący do hosta](./infrastructure.md#host-owned-public-ingress), aby poznać schematy manifestów i wymagania wstępne przejęcia.

W przypadku kontrolowanego okna serwisowego zachowaj domeny właściciela, TLS oraz
zarezerwowane porty i użyj `[{ "path": "/", "deny": 503 }]` dla lokalizacji każdej trasy.
Przeprowadź walidację i zastosowanie przed zmianą usług lub montowań statycznych. HTTPS zwraca
`503`, `Retry-After: 60` oraz `Cache-Control: no-store`; pozostali właściciele zachowują swoje
trasy. Zachowaj poprzednią generację oraz rewizję właściciela z okna serwisowego dla
`infra ingress restore`. Otwórz ruch dopiero po pomyślnym przejściu prywatnych testów gotowości.
Przywrócenie ingressu zmienia trasowanie, a nie procesy czy dane aplikacji. Tryb serwisowy
utrzymuje się po restartach demona aż do jawnej publikacji lub przywrócenia.

## Dostęp do Console i interaktywny SSH {#console-access-and-interactive-ssh}

`omnitron access` oraz `omnitron terminal` korzystają z tych samych usług i polityki co Console.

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

Zobacz [Dostęp do Console](./access.md), aby uzyskać informacje o wprowadzaniu haseł, stronicowaniu kont i atomowych zmianach ról. Zobacz [Obszar roboczy SSH](./terminal.md), aby poznać szczegóły dotyczące niezależnie weryfikowanych przypięć hosta, własności sesji i rozłączania kombinacją `Ctrl+]`.

| Polecenie | Wynik |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Podpisz zweryfikowaną rejestrację na hoście uruchomieniowym offline. Podaj `--key-file` i `--output`, aby zapisać publiczną podpisaną rejestrację. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Efektywne uprawnienia RPC z działającego demona |
| `omnitron access users` | Bezpieczny katalog kont z kursorem kontynuacji |
| `omnitron access create` | Utwórz konto z hasłem odczytanym z ukrytego monitu lub ze standardowego wejścia |
| `omnitron access role` | Zmiana roli typu compare-and-swap i unieważnienie sesji |
| `omnitron access revoke` | Unieważnij sesje konta |
| `omnitron node ssh-key` | Sprawdź lub jawnie zaufaj odciskowi klucza hosta |
| `omnitron node ssh` | Interaktywna powłoka przez Xec |
| `omnitron terminal list` | Wyświetl sesje należące do tego wywołującego |
| `omnitron terminal close` | Zamknij własny terminal |

## Obszar roboczy plików {#file-workspace}

`omnitron files` współdzieli audytowaną usługę plików Console. Polecenia obejmują `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` oraz `upload-abort`. Wszystkie obsługują `--json`; sprawdzane mutacje wykorzystują zaobserwowaną wartość `--version`. Dla jednego katalogu `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` jawnie wybiera plik archiwum lub odtworzony folder; `archive-formats --node <source> --to-node <destination>` sonduje parę węzłów. Zobacz [Obszar roboczy plików](./files.md), aby zapoznać się z flagami, przykładami, własnością, limitami i odzyskiwaniem.

JSON zatrzymania/statusu stosu zawiera trwałe pole `stopOperation` z potwierdzeniem dla każdego węzła.
Utracona odpowiedź jest niepotwierdzona, a CLI kończy działanie błędem, dopóki każdy wymagany węzeł
nie potwierdzi zatrzymania. Zobacz [potwierdzone zatrzymania stosu](./projects.md#confirmed-stack-stops),
aby poznać szczegóły dotyczące ponownych prób, istniejących powiązań alokacji oraz wymagań wstępnych aktualizacji.

## Zobacz także {#see-also}

- [Architektura](./architecture.md) — za co odpowiada każdy komponent
- [Demon](./daemon.md) — co faktycznie robią `up` / `down`
- [Dokumentacja usług](./services-reference.md) — powierzchnia RPC, do której odwołuje się każde polecenie CLI
- [Console](./console.md) — odpowiednik w postaci GUI
