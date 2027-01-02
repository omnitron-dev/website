---
sidebar_position: 3
id: "pl/omnitron/cli"
slug: "/pl/docs/omnitron/cli"
title: "Dokumentacja CLI"
description: "Wyszukaj polecenia według zadania, sprawdź, na co zezwala przegląd, i znajdź odpowiedni przewodnik operatora."
locale: "pl"
canonicalId: "omnitron/cli"
canonicalSha256: "2dc8f639fefc6903"
---

# Dokumentacja CLI {#cli-reference}

`omnitron <command>` to pojedynczy plik binarny. Polecenia zarządzające korzystają z Netron RPC za pośrednictwem `~/.omnitron/daemon.sock`. Lokalne polecenia budowania, konfiguracji i migracji wykonują się w procesie CLI; migracje aplikacji mogą być uruchamiane bez działającego demona.

Użyj `omnitron <group> <command> --help`, aby sprawdzić opcje dostępne w Twojej instalacji. Ta strona odpowiada [wersji źródłowej w indeksie API](../reference/api-index.mdx). Niektóre polecenia wymagają nowszego kontrolera niż ten zawarty w opublikowanym pakiecie.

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
| Czy zaktualizował się cały węzeł? | Porównaj pakiet i commit Git w każdym wierszu backendu, właściciela i strażnika. Przekazanie backendu może pozostawić pozostałe role na wcześniejszej kompilacji. |
| Czy obserwacja jest aktualna? | Sprawdź **Owner RPC**, wiek obserwacji oraz epokę właściciela przed interpretacją stanu procesu. |
| Dlaczego działająca aplikacja nie ma PID? | Grupa może zawierać kilka procesów. Rozszerz okno terminala i odczytaj wcięte wiersze procesów, aby zobaczyć ich nazwy, stany i identyfikatory PID. Myślnik oznacza, że dla danego wiersza nie podano PID. |
| Czy aplikacja jest gotowa do obsługi żądań? | Użyj `omnitron stack status <project> <stack>`, aby potwierdzić kondycję i wydanie. Proces będący online może nadal oczekiwać na zależność. |

Starsze węzły mogą pomijać wersję lub procesy potomne. Traktuj `not reported` jako brak danych. Na potrzeby automatyzacji wywołaj `omnitron --json remote status edge` i sprawdź zwrócone role oraz generacje aplikacji.

## Inspekcja jednego stosu {#inspect-one-stack}

Wybierz pytanie i podaj nazwy z `omnitron stack list`. Ten kreator formatuje wyłącznie polecenia tylko do odczytu. Nazwy pozostają w Twojej przeglądarce. Wygenerowane polecenie uruchom samodzielnie wobec docelowego kontrolera.

<StackInspection hydrate="visible" locale="pl" />

Na przykład zacznij od migawki, a następnie poczekaj na dwie zdrowe obserwacje tych samych procesów. Zmień `reports` i `dev` na swój projekt i stos.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Dlaczego czekać dwa razy?** Pomiędzy obserwacjami może uruchomić się proces zastępczy. CLI sprawdza generację, PID oraz liczbę restartów każdego procesu wraz z informacjami o wydaniu, uruchomieniu i infrastrukturze. Zmiana tożsamości rozpoczyna nową parę obserwacji. Przekroczenie limitu czasu pozostawia stos nienaruszony.

Jeśli brakuje warunku wstępnego, [sprawdź planowane zmiany](#stack-management) przed podjęciem decyzji o uruchomieniu. W przypadku zdalnego transferu porównaj operację z [zapisem wdrożenia](#trace-a-deployment). Możesz także [sprawdzić ten sam zakres w Console](./console.md#workspace-and-stack-scope).

## Opcje globalne {#global-options}

| Opcja / Zmienna środowiskowa              | Działanie                                              |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | Dane JSON do odczytu maszynowego; wyłącza animacje postępu i stylizację |
| `--version`                               | Wyświetla wersję CLI                                   |
| `--help`                                  | Pomoc dla konkretnego polecenia                        |

Polecenia obsługujące `--json` zwracają jeden wynik `{ "ok": true, "data": ... }` na stdout; błędy używają formatu `{ "ok": false, "error": ... }` na stderr. Wyjście maszynowe stanowi jawny kontrakt akcji. Nieobsługiwane polecenia odrzucają tę flagę **przed załadowaniem lub wykonaniem akcji**, kończąc działanie z kodem wyjścia `2`, kodem `JSON_OUTPUT_UNSUPPORTED` i `outcome: "not-started"`; nie wykonują operacji, by dopiero potem zgłosić problem z formatem wyjścia. Dotyczy to również `OMNITRON_OUTPUT=json`, poleceń zagnieżdżonych oraz aliasów.

Zadeklarowane polecenie JSON, które zakończy się bez zwrócenia wyniku, zgłasza `JSON_OUTPUT_CONTRACT_VIOLATION` oraz `outcome: "unknown"`. Jego operacja mogła zostać ukończona: przed ponowną próbą sprawdź stan. Polecenia o skończonym czasie wykonania walidują swoje wyjście oraz opróżniają bufory stdout i stderr przed zakończeniem, dzięki czemu duże eksporty logów pozostają kompletne przy przekierowaniu potokiem do innego procesu. Sprawdzaj zarówno wynik JSON, jak i kod wyjścia.

## Indeks poleceń {#command-index}

| Grupa | Polecenia |
| ----- | --------- |
| **Cykl życia demona** | `up`, `down`, `ping`, `kill` |
| **Instalacja i wymiana backendu** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Lokalne aktualizacje środowiska uruchomieniowego** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Nadzór systemu operacyjnego** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Kompilacje i wydania kontrolera** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Dopuszczenie wydania** | `stack check-release <project> <stack> <id>` |
| **SDK programistyczne** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projekt** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologia** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stos** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Cykl życia aplikacji i obserwowanie** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informacje i system** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitorowanie** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Skalowanie** | `scale` |
| **Diagnostyka i pamięć masowa** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Schemat bazy danych** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Zdalne** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [dostarczanie systemu Linux](./cluster.md#linux-system-delivery), [przygotowanie bramy](./releases.md#prepare-gateway) |
| **Klaster** | `cluster status`, `cluster step-down` |
| **Sekrety** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Wdrożenie** | `deploy [project]`, `deploy build` |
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

## Obszar roboczy topologii {#topology-workspace}

`omnitron topology refresh <project> [stack]` jawnie przechwytuje deklaracje zależności rozruchowych w prywatnej bazie SQLite bez uruchamiania aplikacji. Wymaga uprawnień administratora, korzysta z ograniczonych osobnych procesów odczytujących i zwraca błędy dla poszczególnych aplikacji, zachowując jednocześnie ostatnie poprawne metadane. Odczyty grafu pozostają dostępne dla osób z rolą przeglądającego. Odświeżaj po przebudowaniu aplikacji lub zależności; sprawdzaj czasy źródła i przechwycenia oraz ostrzeżenia o pokryciu za pomocą `project topology` lub `topology show`.

Użyj `omnitron topology refresh <project> <stack> --release <id>`, aby odczytać deklaracje przygotowanego kandydata dla lokalnego stosu o niezależnym właścicielu. Administrator może je przechwycić, gdy poprzednie wydanie nadal działa. Zobacz [lokalne przygotowanie wydania](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` porównuje zadeklarowaną politykę `capacity` stosu ze skonfigurowanymi, gotowymi i planowanymi replikami oraz opcjonalnie przygotowuje kwalifikujące się uzupełnienia w szkicu topologii.

`omnitron topology show <project> <stack>` odczytuje skonfigurowane, pożądane i zaobserwowane rozmieszczenie. `export` zapisuje przenośny format JSON; `draft <project> <stack> <file>` zapisuje szkic chroniony wersją; `plan` go waliduje; `apply <project> <stack> <plan-id>` akceptuje ten cel. Akceptacja nie zmienia konfiguracji wykonywalnej ani nie uruchamia migracji. Zobacz [przegląd topologii, uprawnienia i limity](./topology.md).

## Migracje bazy danych {#database-migrations}

`omnitron migrate [status|verify|up|down]` domyślnie używa pliku `omnitron.migrations.ts`. Flaga `--config` wybiera konfigurację; `--daemon` jawnie wskazuje bazę danych demona. `up --dry-run` wyświetla podgląd, `up --to NAME` wybiera prefiks, a `down --steps N` cofa sufiks. `verify` kończy działanie kodem 2, gdy spójność jest nieznana lub niezgodna. Bezpośrednie `up` i `down` wymagają instalacji autonomicznej. W przypadku zmiany schematu kontrolera klastrowego użyj nadzorowanego przepływu pracy schematu backendu. Zobacz [konfiguracja migracji i odzyskiwanie](./migrations.md).

## Wymiana backendu {#backend-replacement}

`backend status --json` informuje, czy uruchomiony demon obsługuje wykonywanie rezydentne. `backend upgrade <sealed-dist> [--from-check <file>] --check` weryfikuje kandydata oraz artefakt wycofania. Bez opcji `--check` zastępuje wyłącznie backend działający w trybie rezydentnym. `backend abort <checkpoint>` anuluje przygotowanie przed wycofaniem starej wersji; `backend recover <checkpoint>` odmawia wywłaszczenia niepowiązanego aktywnego backendu; może jednak uzgodnić zweryfikowanego następcę, gdy publikacja wyboru startowego została przerwana. Przekaż `--check` (`omnitron --json backend recover <checkpoint> --check`), aby wykonać inspekcję przerwanej aktywacji w trybie tylko do odczytu, gdy publiczne API backendu jest niedostępne; `--check` nigdy nie przekazuje sterowania, nie zapisuje potwierdzeń ani nie uruchamia backendu. Wykonanie zatwierdzonego odzyskiwania (`--review <sha256>`) wymaga jawnego trybu: `--certified-source` (bez punktu kontrolnego; dla zarządzanej instalacji użytkownika w systemie macOS, której przywrócone przygotowane źródło opublikowało certyfikat gotowości, a następnie zakończyło działanie z blokadą `unconfirmed`), `--current-state` (bez punktu kontrolnego) lub `--certified-candidate` (który wymaga zarówno pozycyjnego argumentu `<checkpoint>`, jak i opcji `--check` albo `--review <sha256>`). Przekazanie `--review` z samym pozycyjnym argumentem `<checkpoint>` bez `--certified-candidate` jest odrzucane, dzięki czemu inspekcja nie może przypadkowo uruchomić odzyskiwania.

`omnitron backend install <sealed-runtime>` kopiuje zweryfikowane wydanie do pamięci trwałej bez aktywacji (emitując `receiverRetentionProtocol: 1` dla administracyjnych instalacji odbiornika oraz JSON `RuntimeCopyRefused` z polem `kind: 'runtime-copy-refused'`, gdy wstępne sprawdzenia rezerwy odmówią przed rozpoczęciem kopiowania). `omnitron backend installation [--recovery] --json` raportuje swój wybór startowy, niedokończoną aktywację oraz (z opcją `--recovery`) rekordy odzyskiwania. `omnitron backend select <sha256>` wybiera zainstalowane wydanie wyłącznie wtedy, gdy backend i właściciel wykonania są zatrzymani. Działające instalacje używają `backend upgrade`; zatwierdza ono wybór po osiągnięciu gotowości i zachowuje możliwość wycofania. Stabilnym programem uruchamiającym jest `$OMNITRON_HOME/runtime/bin/omnitron`.

Program uruchamiający podąża za wybranym CLI, zachowując jednocześnie odrębny bootstrap zarządzania na potrzeby odzyskiwania. Jeśli poprzednia aktualizacja pozostawiła program uruchamiający w starszym wydaniu, uruchom `omnitron backend launcher --json` za pomocą bieżącego CLI. Weryfikuje to wybrane zainstalowane środowisko uruchomieniowe i atomowo odświeża program uruchamiający pod blokadą instalacji. Polecenie to nie wybiera innego backendu, nie restartuje usług ani aplikacji i odmawia działania w przypadku niedokończonej aktywacji. Rutynowe wywołania pomocy i wersji odczytują prywatny wybór bez powtarzania pełnego dopuszczenia artefaktu backendu; uruchomienia i przejścia backendu nadal weryfikują kompletne zapieczętowane środowisko uruchomieniowe.

Przed zaplanowaniem restartu właściciela wykonania zainstaluj kandydata, a następnie uruchom jego CLI względem tej instancji.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Wynik identyfikuje bieżące i proponowane wydanie oraz zakres migracji; przekazanie `--check-return <selected-sha256>` (niekompatybilne z `--schema-plan`) weryfikuje docelowe i powrotne środowiska uruchomieniowe, dwukierunkowe migracje oraz podglądy infrastruktury dla zimnego startu na żywo w jednej inspekcji tylko do odczytu (`returnCheck`). Zwracany JSON zawiera również `directPairRestartProtocol: 1`, gdy obsługiwana jest bezpośrednia podmiana na zimno A→C, oraz `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) dla aplikacji zarządzanych przez kontroler usług użytkownika, które przed przełączeniem właściciela wymagają ponownego dostarczenia lub sprawdzenia potwierdzenia. To sprawdzenie możesz uruchomić, gdy aplikacje działają online. Wybór wydania powtarza te sprawdzenia pod blokadą instalacji po zatrzymaniu backendu i właściciela wykonania. Niezależnie nadzorowany worker z wyłączoną koordynacją klastra porównuje swój kompletny rejestr migracji SQLite w obu wydaniach. Kontrolery, dołączone workery oraz instalacje bez potwierdzonej roli zarządzanej porównują oba rejestry. Zmienione migracje workera wymagają osobnej migracji danych. Pomyślne sprawdzenie wyboru na zimno nie potwierdza zgodności z aktywnym właścicielem wykonania. Do tej oceny użyj `backend upgrade --check`.

Przegląd ciepłego przekazania backendu wymaga `backendHandoffReviewProtocol: 1` po stronie kontrolera i guardiana. `backend upgrade <sealed-dist> --check --json` raportuje zweryfikowany kontroler, skrót konfiguracji oraz dokładne próby kopii zapasowych. Zastosowanie aktualizacji może anulować wyłącznie te własne próby poprzez ich rewizje w dzienniku. Kandydat nadal waliduje zamrożony punkt kontrolny przed wycofaniem starej wersji; przegląd nie publikuje certyfikatu odzyskiwania. Nieznane wyniki oraz nowe próby kopii zapasowych blokują przejście. Samodzielna aktualizacja przeprowadza świeże dopuszczenie w ramach tego samego polecenia; osobne wywołanie `--check` jest jedynie inspekcją, a nie trwałym zatwierdzeniem. Plany fleet oraz local-sync zachowują swoje zatwierdzone uprawnienia pomiędzy wywołaniami.

W przypadku obsługiwanych niezależnych usług polecenie `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` zapisuje prywatny plan przejścia. `omnitron backend guardian apply <plan> [--check]` waliduje go lub stosuje/wznawia, zachowując przy tym procesy właściciela wykonania i aplikacji. Istniejące wydanie backendu zostaje przywrócone pod kontrolą zaktualizowanego guardiana.

`omnitron backend schema prepare <sealed-runtime>` odczytuje główną bazę danych i zapisuje plan dla jawnie przejrzanych, zgodnych rozszerzeń. `omnitron backend schema apply <plan>` stosuje go lub wznawia pod współdzieloną blokadą migracji. Po wycofaniu zmian `prepare <sealed-runtime> --from-plan <applied-plan>` wiąże to samo, już zastosowane rozszerzenie z poprawionym kandydatem, sprawdzając oryginalne środowiska uruchomieniowe oraz dokładną historię bazy danych. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` wymaga dokładnie tego zastosowanego planu do aktualizacji lub wycofania pomiędzy jego dwoma zapieczętowanymi wydaniami. Starsze pomosty migracyjne, zmienione definicje, obce bazy danych oraz lokalne przejścia schematu węzła są odrzucane.

**Od wersji Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` dopuszcza wybór na zimno po już zastosowanym rozszerzeniu głównej bazy danych. Sprawdza ono prywatne opublikowane potwierdzenie, oryginalne zapieczętowane wydania, faktyczną bazę danych oraz pełną historię migracji. Późniejszy kandydat musi mieć dokładnie takie samo drzewo migracji głównych i węzłowych jak docelowa wersja planu. Polecenie to jedynie sprawdza bazę danych; nie stosuje migracji ani nie zatwierdza nowego rozszerzenia. Faktyczny wybór nadal wymaga zatrzymanego backendu i właściciela wykonania. Opcja `--check` wykonuje również standardowy przegląd infrastruktury i może odmówić wykonania, gdy inna operacja pozostaje nierozstrzygnięta.

Do wywołania `backend upgrade --check` użyj CLI kandydata. Sprawdza ono zadeklarowane kontrakty cyklu życia właściciela wykonania przed opróżnieniem kolejki lub delegacją; niezgodny właściciel wymaga zaplanowanego przejścia właściciela. `backend status --json` zawiera pole `execution.ownerCapabilities`, gdy backend je raportuje.

### Odzyskiwanie po awarii właściciela wykonania {#recover-after-an-execution-owner-crash}

Nieczyste zakończenie działania właściciela wykonania może pozostawić uruchomione procesy aplikacji. Nowy właściciel nie może przejąć ich natywnych uchwytów procesów, a zwykłe uruchomienie odmawia akceptacji nieczystego potwierdzenia z tego samego rozruchu systemu. Zachowaj dowody awarii i przygotuj specyficzny dla węzła plan wygaszenia i wycofania przed zatrzymaniem ocalałych aplikacji.

W systemie macOS z launchd lub Linux z usługami systemowymi systemd polecenie `omnitron backend owner-reconcile prepare <worker-pids>` pieczętuje prywatny plan odzyskiwania. Podaj w postaci listy rozdzielonej przecinkami każdy odnotowany przed awarią PID aplikacji, workera oraz procesu potomnego, wliczając procesy inne niż Node. Plan wiąże czasy życia procesów, rozruch hosta, skonfigurowane usługi, dziennik kontrolera oraz nieczyste potwierdzenie właściciela. System Linux zapisuje również skonfigurowane grupy cgroup; macOS rejestruje domenę launchd, natywną sesję rozruchu, zaobserwowane procesy potomne i ich zachowane grupy procesów. Polecenie zapisuje wyłącznie prywatne rekordy planu i pieczęci; nie otwiera bazy SQLite, nie zatrzymuje usług ani nie wysyła sygnałów do aplikacji. Zmienione lub starsze niezapieczętowane plany wymagają ponownego przygotowania.

Po oddzielnie zatwierdzonym wygaszeniu polecenie `omnitron backend owner-reconcile acknowledge <absolute-plan>` wymaga, aby stare tożsamości właściciela nie żyły, obie skonfigurowane usługi były zatrzymane, zaobserwowane grupy własności były puste, każdy odnotowany czas życia wygasł, a gniazda wykonania były nieobecne w jądrze systemu. Nieznane lub niekompletne obserwacje, zmieniona konfiguracja, dziennik, sesja rozruchu lub plan powodują odmowę odzyskiwania. Usunąć można wyłącznie udowodnione nieaktualne gniazdo właściciela. Oryginalne nieczyste potwierdzenie zostaje zarchiwizowane; nigdy nie jest modyfikowane tak, by udawało czyste zamknięcie.

W systemie macOS dowód ten obejmuje dostarczone tożsamości, zaobserwowane procesy potomne oraz zachowane grupy procesów. Zwykli użytkownicy launchd nie dysponują izolacją równoważną cgroups: już odłączony i przejęty przez inny proces nadrzędny proces, który nigdy nie został odnotowany w tej grupie, nie może zostać niezawodnie wykryty. Uwzględnij niezależnie odnotowane procesy potomne i przeprowadź audyt wygaszenia; nie traktuj pustego wyniku wyszukiwania po nazwie procesu jako dowodu. Natywne obserwacje za pomocą `ps`, `launchctl`, `sysctl` i `lsof` muszą wszystkie zakończyć się powodzeniem.

Bariera rozruchu w systemie macOS wykorzystuje `kern.bootsessionuuid`, współdzielone z inspekcją czasu życia procesów. Historyczny tekst `kern.boottime` może dryfować, podczas gdy to samo jądro nadal działa; zmieniony znacznik czasu nigdy nie dowodzi ponownego uruchomienia systemu. Nieczyste starsze potwierdzenie wymaga jawnego uzgodnienia nawet wtedy, gdy jego tekst się różni. Świeży plan wiąże bieżący UUID, zachowując jednocześnie pełne oryginalne potwierdzenie i jego skrót. Stare plany oparte na tekście czasu rozruchu muszą zostać przygotowane ponownie. Rzeczywiście czyste starsze potwierdzenia nadal kwalifikują się do normalnego uruchomienia. Starsze lub zniekształcone tożsamości procesu zapisującego logi pozostają niepotwierdzone, dopóki ich PID żyje; diagnostyka wyjaśnia tę niepewność, a odzyskiwanie jest kontynuowane dopiero po stwierdzeniu natywnego zakończenia procesu.

Zgodny właściciel zastępczy konsumuje to potwierdzenie jednorazowo pod blokadą jądra przed uruchomieniem aplikacji. System Linux używa `flock`; macOS używa natywnego `lockf`. Node zachowuje zablokowany deskryptor pliku po zakończeniu działania programu pomocniczego; śmierć procesu zwalnia go bez usuwania pliku blokady ani polegania na nieaktualnym PID. Trwały rekord konsumpcji zapobiega również ponownemu odtworzeniu w przypadku niepowodzenia końcowej publikacji potwierdzenia. Te prywatne rekordy chronią przed przypadkowymi wyścigami i przerwanym odzyskiwaniem; nie stanowią one poświadczeń wobec innego procesu o tym samym UID w systemie plików.

Nieudane uruchomienie wymaga świeżego planu oraz świeżych natywnych dowodów. Starsze środowisko uruchomieniowe bez tego kontraktu odzyskiwania może zostać przywrócone dopiero po tym, jak wersja zastępcza zakończy rzeczywiście czyste zamknięcie. Nie obiecuj bezwarunkowego wycofania do starszego pliku binarnego po kolejnej awarii właściciela wykonania. Automatyczne przejmowanie osieroconych procesów nie jest zaimplementowane.

Zobacz [wymagania, pierwsze przejście i odzyskiwanie](./backend-handoff.md).

## Lokalne aktualizacje środowiska uruchomieniowego {#local-runtime-updates}

`omnitron runtime` odpowiada za weryfikację natywnych artefaktów. `omnitron runtime update`
odpowiada za objęte przeglądem przejście lokalnego nadzoru, Console i zapisanych stosów.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron runtime verify <directory>` | Weryfikuje zapieczętowane pliki, dowiązania, bity wykonywalności i zgodność z hostem bez uruchamiania kandydata |
| `omnitron runtime update prepare <runtime>` | Instaluje zweryfikowanego kandydata oraz zapisuje bieżącą instalację, wybory stosów, infrastrukturę i plan przywracania |
| `omnitron runtime update apply <digest>` | Ponownie sprawdza i jednokrotnie stosuje dokładnie ten plan SHA-256 |
| `omnitron runtime update status [digest]` | Odczytuje trwałe potwierdzenie w trybie offline. Podanie skrótu sprawdza również zainstalowanego kandydata. |
| `omnitron runtime update reconcile <digest>` | Akceptuje w pełni zaobserwowanego kandydata obsługującego ruch bez zatrzymywania, uruchamiania ani ponawiania operacji |
| `omnitron runtime update recover <digest>` | Zwalnia przerwane dopuszczenie przed wyłączeniem albo przywraca i sprawdza poprzednią instalację po zmianie procesu |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Wyświetla podgląd lub wznawia aplikacje odroczone po aktualizacji środowiska uruchomieniowego względem zapisanego skrótu planu |
| `omnitron runtime update reserve <directory>` | Wstępnie alokuje kontener Console kandydata bez zatrzymywania działających usług |
| `omnitron runtime update discard <directory>` | Zwalnia nieużywaną rezerwację kontenera Console zapisaną przez tę instancję |

Ustaw `OMNITRON_UPDATE_PROGRESS=1`, aby emitować na stderr zdarzenia postępu rozdzielane
znakami nowej linii podczas działania `omnitron --json runtime update`. W przypadku niezmienionego zakresu
deweloperskiego w czystej kopii roboczej Omnitron polecenie `pnpm exec xec update local-auto --status`
sprawdza bieżące potwierdzenie, a `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
wyświetla podgląd lub wdraża kolejny zakwalifikowany commit przez `local-sync` (ponownie wykorzystując
zweryfikowane zainstalowane środowisko uruchomieniowe oraz pasujący przygotowany plan z poprzedniego
`--dry-run`, jeśli nic się nie zmieniło). Ustaw `OMNITRON_DEV_BUILD_ENV`, aby dodać do listy dozwolonych
dodatkowe zmienne środowiskowe kompilatora w lokalnych kompilacjach wielokrotnego użytku.

Aby sprawdzić postęp lokalnej aktualizacji, uruchom `omnitron runtime update status`.
Agenci mogą użyć `omnitron --json runtime update status --journal`,
aby odczytać potwierdzenie nawet wtedy, gdy demon nie działa lub kandydat jest niedostępny.
Pole `receipt.phaseEnteredAt` rejestruje czas pierwszego wejścia narzędzia aktualizującego w każdą fazę.
Aby uzyskać zweryfikowaną ścieżkę pliku wykonywalnego, wywołaj `omnitron --json runtime update status <digest>`.

Uruchom Xec z czystej kopii roboczej Omnitron, aby przygotować aktualizację.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Przed zastosowaniem przejrzyj zwrócony zakres, warunki gotowości oraz ograniczenia przywracania.
Polecenie `pnpm exec xec update local-sync --review <digest>` wykonuje przejście
i może zrestartować wymienione aplikacje. Po przerwanej odpowiedzi sprawdź
`pnpm exec xec update local-sync --status`; nie powtarzaj niepewnej operacji.
Jeśli kandydat już obsługuje stan poddany przeglądowi, użyj
`pnpm exec xec update local-sync --review <digest> --reconcile`.
Przywracanie wykorzystuje `pnpm exec xec update local-sync --review <digest> --rollback`.
Katalog pamięci podręcznej musi być prywatny dla bieżącego użytkownika. Xec ponownie wykorzystuje zweryfikowane
środowisko uruchomieniowe dla tego samego commita i natywnego producenta Node; zmieniona kopia robocza wymaga
nowego przygotowania. W deweloperskiej kopii roboczej wykrywa również ukończoną
lokalną kompilację wydania dla dokładnie tego commita, platformy, architektury i wersji Node.
Bajty są weryfikowane lokalnie przed użyciem, bez kolejnej kompilacji, kopiowania archiwum ani
żądania do CI. Nieprawidłowy wybrany artefakt kończy weryfikację błędem zamiast po cichu
przełączać się na inną kompilację. Przygotowanie nie aktywuje środowiska uruchomieniowego.

**Od wersji Omnitron 0.4.13:** przygotowanie hosta zachowuje lokalny dla procesu
dowód systemu plików dla swojego zweryfikowanego celu. Ponowne użycie sprawdza tożsamość każdego wpisu,
uprawnienia, własność oraz czas zmiany bez ponownego odczytywania tej samej zawartości. Zmieniony plik,
dowiązanie lub manifest unieważnia ten dowód; przywrócenie starych bajtów nie może przywrócić jego ważności.
Nowy proces lub odrębna kopia przechodzi weryfikację niezależnie. Zserializowana ścieżka i
skrót SHA-256 nigdy nie uprawniają do pominięcia weryfikacji.

Pakowanie kopiuje jednocześnie do czterech niezależnych pakietów. Instalacja opróżnia bufory
maksymalnie 16 zwykłych plików jednocześnie, a następnie katalogów po ich elementach potomnych. Każda
faza czeka na dopuszczone operacje I/O przed zwróceniem błędu, a instalacja publikuje wyniki
dopiero po pomyślnej weryfikacji i zapewnieniu trwałości. Ograniczenia te zmniejszają
pracę sekwencyjną bez zmiany reguł dopuszczania kopii zapasowych, stanu na żywo czy wycofywania zmian.

W kompilacjach repozytorium Omnitron zawierających `1ffcb13c` polecenie `local-stage` zwraca
potwierdzenie instalacji, gdy tylko zapieczętowane środowisko uruchomieniowe zostanie zainstalowane. `local-sync`
zwraca przygotowany plan do przeglądu. Osobny proces odzyskuje tymczasowy
katalog kompilacji. Podczas sprawdzania czyszczenia zachowaj tę samą wartość `OMNITRON_DEV_CACHE`.

Uruchom `pnpm exec xec update local-cleanup --status`, aby zobaczyć każdy ujęty w rejestrze
obszar roboczy, jego ostatnią próbę usunięcia, ewentualny błąd oraz status workera `automatic`
czyszczącego po akceptacji z pliku `$OMNITRON_HOME/runtime/accepted-cleanup.json`
(`queued | started | deferred | complete`, uwidaczniany również jako `cleanup` w
`xec update local-sync --status` i `xec update local-auto --status`;
automatyczne wycofywanie zwalnia przestarzałe odniesienia do ról w
`runtime/local-updates/` wyłącznie w ramach nieprzerwanego łańcucha zaakceptowanych przekazań właściciela) albo
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`,
aby sprawdzić i wycofać nieużywane zainstalowane środowiska uruchomieniowe w
`$OMNITRON_HOME/runtime/releases/` (z ochroną 5 najnowszych wersji, ostatnio
modyfikowanych drzew oraz odniesień aktywnych, wycofania i Dockera). Po przerwaniu uruchom
`pnpm exec xec update local-cleanup`, aby wznowić. Czyste lokalne commity ponownie wykorzystują
zweryfikowane zamrożone drzewo `node_modules` pod blokadą `.runtime-build.lock` (działając między
niezależnymi kopiami roboczymi `pnpm exec`, ponownie wykorzystując zapieczętowane dowiązania obszaru roboczego dla pojedynczego
addytywnego eksportu podścieżki przy ścisłym zagnieżdżonym ustawieniu `verifyDepsBeforeRun=error`, szybko kończąc błędem
przed odczytem ładunku w razie brakujących dowiązań lub zewnętrznych dowiązań twardych oraz odczytując
klony APFS w kolejności zapisu do magazynu w systemie macOS), a kontrola miejsca na kompilację
automatycznie wykrywa woluminy bazowe obrazów dysków macOS (podnieś dolny próg 1/64
pojemności, ograniczony do 1–8 GiB, za pomocą `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Pomocnicze podpolecenia aktualizacji Xec obejmują także `xec update revalidate`,
`xec update reattest`, `xec update deploy` (obsługujące zarówno systemowy `systemd` w systemie Linux, jak i
polityki menedżera użytkownika `kind: 'user'`), `xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(pieczętujące niepotwierdzone bezpośrednie przygotowanie za pośrednictwem niezależnego zweryfikowanego operatora),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(wycofujące nieaktualny wpis dziennika `pending: 'prepare'` po zaakceptowanej instalacji bezpośredniej
lub zweryfikowanej historycznej relokacji; nigdy niepewnego zastosowania),
`xec update fetch <commit> ... --baseline-catalog <file>`
(oddzielające pobieranie archiwów od blokad odczytu),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(generujące potok tylko do odczytu mierzący przydzielone użycie dysku w systemie Linux),
`xec host-operator <commit> ... --user-pair`
(zapisujące w rejestrze zweryfikowane archiwum menedżera użytkownika w `$OMNITRON_HOME/user-pair-operators/<review>`)
oraz `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(wznawiające przerwane przygotowanie wydania GitHub z ograniczonym pobieraniem zakresowym).
Worker sprawdza tożsamość katalogu oraz blokadę kompilacji przed usunięciem. Zainstalowane środowisko uruchomieniowe
oraz potwierdzenie aktualizacji pozostają dostępne przez cały czas czyszczenia.

Przygotowanie jest operacją tylko do odczytu względem trwających zadań. Jego plan wymienia dokładnie te
lokalnie posiadane próby kopii zapasowych, które zastosowanie aktualizacji może anulować. Operacje przywracania,
nieznane wyniki oraz operacje bez potwierdzonej lokalnej własności nadal blokują
dopuszczenie; nigdy nie są traktowane jako udane anulowanie.

Kondycja przygotowanej aplikacji pozostaje minimalnym progiem akceptacji aż do końcowej
weryfikacji. Przy `apply` gorsza kondycja jest odrzucana przed dopuszczeniem lub zmianami procesów;
plan poddany przeglądowi nie jest zastępowany słabszym poziomem odniesienia. Sama poprawa
zachowuje skrót. Inne zmiany, w tym generacja aplikacji,
konfiguracja, role i infrastruktura, nadal wymagają dotychczasowych kontroli.
Podglądy infrastruktury przy zimnym starcie walidują zachowane generacje bramek z kopii roboczych
projektów i oznaczają odmowy typowanymi kodami `issue`
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), dzięki czemu niesprawna
lub niezweryfikowana usługa równorzędna jest raportowana oddzielnie od samej bramki
(a stan `probe-pending` w niezmienionej aktywnej alokacji może ustabilizować się
przed upływem terminu obserwacji po starcie).
Nie czyni to jednak rotacji workera zgodną z wcześniejszym planem. Zobacz
[granice implementacji i aktywacji](./backend-handoff.md#choose-the-update-mechanism).

Prywatna migawka restartu zachowuje pełny skrót integralności. Porównywanie jej
intencji restartu pomija wyłącznie znaczniki czasu `loadedAt` projektu, więc ponowne wczytanie identycznych
definicji nie unieważnia planu. Konfiguracja, kolejność uruchamiania, środowisko,
wybory wydań oraz tożsamości właściciela i inwentarza pozostają powiązane.

Końcowa akceptacja obserwuje role, aplikacje, kondycję, obserwatory źródeł, zachowane
definicje uruchamiania, Console oraz natywne kontenery w ramach jednego 15-minutowego limitu czasu.
Jawnie oczekujące uruchomienie lub obserwacja gotowości mogą ustabilizować się w tym budżecie czasu.
Zmieniona intencja lub obca własność powodują natychmiastową odmowę. Utracony odczyt lub
wygasła obserwacja zapisują stan `recovery-required` bez automatycznego wycofywania
potencjalnie sprawnego kandydata. Sprawdź potwierdzenie i uzgodnij pełny
stan obsługi ruchu albo zażądaj przywracania; żadna z tych operacji nie powtarza niepewnego uruchomienia.

CLI zbudowane w wersji `af43c7e3` raportuje przekroczony limit czasu w polu `details.timeoutMs`.
Gdy podsystem dostarczył oczekującą obserwację, pole `details.lastObservation`
określa jej etap, przyczynę oraz zgłoszony PID. Ta sama przyczyna pojawia się w
`receipt.error` podczas inspekcji aktualizacji w trybie offline. Obserwacja `console`
może wskazywać oczekującą publikację Console. Obserwacja `applications` może
wskazywać aplikację oczekującą na nową generację procesu.

Zastosowanie zweryfikowanego skrótu najpierw zapisuje stan `draining`. W kompilacjach zawierających
`d52ccdde` plan z polem `consolePublication` alokuje nowy kontener nginx,
podczas gdy bieżący Console i aplikacje nadal obsługują ruch. Jego natywny identyfikator, port,
konfiguracja i zamontowana kompilacja muszą być zgodne z planem. Potwierdzenie zapisuje czas
rozpoczęcia i zakończenia alokacji w `consoleAllocation.target`. Gdy stary
Console zwolni swój adres, kontroler uruchamia ten sam kontener i odczytuje
jego znacznik kompilacji przez HTTP. Utracona odpowiedź Dockera jest uzgadniana z zapisanym identyfikatorem.

Na instancji macOS z kompilacją `d52ccdde` demon launchd może zakończyć zatrzymywanie usługi,
podczas gdy oryginalny kontener nginx nadal zajmuje nazwę i port Console. W takim
przypadku aktualizacja zgłasza błąd `The canonical Console belongs to another
allocation` i wstrzymuje uruchamianie aplikacji. Ten sam błąd może zablokować odzyskiwanie
w tej kompilacji. Przed zaplanowaniem odzyskiwania wspomaganego przez operatora sprawdź
oryginalny identyfikator w `plan.consolePublication.containerId`, potwierdzenie alokacji
oraz kompilację serwowaną przez HTTP. Zachowaj istniejący kontener i jego konfigurację
do czasu ustalenia tożsamości obsługującej instancji.

Koordynator zbudowany w wersji `d1068168` sprawdza, który kontener zajmuje
publiczną nazwę po nadzorowanym zamknięciu. Zwalnia on zweryfikowanego poprzednika
po jego pełnym identyfikatorze Dockera przed uruchomieniem wybranego kontrolera. Jeśli Docker utraci
odpowiedź, mechanizm odzyskiwania obserwuje ten identyfikator przy użyciu tego samego potwierdzenia wycofania.
Inny kontener pod publiczną nazwą blokuje operację. Ponowne sprawdzenie gotowej
alokacji zachowuje czas, w którym po raz pierwszy osiągnęła gotowość.

Podczas dopuszczenia kontroler wstrzymuje nowe kopie zapasowe i może anulować nieukończone
próby wymienione w planie. Próba, która została już zakończona, jest obserwowana bez
jej ponawiania. Następnie kontroler
wymaga świeżego certyfikatu odzyskiwania oraz niezmienionej intencji restartu
przed zatrzymaniem jakiegokolwiek procesu. Nowa próba wykonania kopii zapasowej lub zmiana aktywnej rewizji
wymaga nowej weryfikacji. Obsługujący kontroler ogłasza
`runtimeRestartAdmissionProtocol: 1` dla tego kontraktu dopuszczenia.

Wstrzymanie przetrwa wymianę backendu: nowy kontroler odczytuje to samo natywne
potwierdzenie aktualizacji przed przywróceniem harmonogramów i dopuszczeniem efektów kopii zapasowych. Zapisane
harmonogramy wznawiają działanie po utrwaleniu stanu `accepted`, `rolled-back` lub `aborted`, nawet
jeśli odpowiedź CLI została utracona. Podczas wstrzymania pojedynczy obserwator o ograniczonym zakresie ponownie sprawdza
potwierdzenie po jednej sekundzie. Nigdy nie czyści on nieznanych roszczeń kopii zapasowych ani nie nadpisuje
harmonogramów operatora. Polecenie `omnitron backup schedules` raportuje wstrzymanie; jego pole
JSON `admission` zawiera skrót/fazę aktualizacji lub przyczynę `unconfirmed`, jeśli
dowód jest nieobecny lub nieprawidłowy.

Jeśli dopuszczenie nie powiedzie się przed zamknięciem, aktualizacja zwalnia własne wstrzymanie i zapisuje
stan `aborted`; aplikacje działają dalej bez restartu wycofującego. Utracone potwierdzenie
zwolnienia pozostawia w potwierdzeniu stan `draining`. Odzyskiwanie tej fazy jedynie
zwalnia dopuszczenie tego samego planu, bez zatrzymywania ani przywracania aplikacji.
Polecenie `omnitron backend status` nadal raportuje całą aktywność oraz blokady odzyskiwania.

Backend wycofujący musi również obsługiwać zweryfikowany rozruch stosu, chyba że każdy stos
ma już dokładnie taką samą zapisaną weryfikację zachowania infrastruktury. Instalacja nowego
kandydata nie dodaje tej możliwości do poprzedniego środowiska uruchomieniowego. W przypadku starszej
instalacji najpierw sprawdź przejście obejmujące wyłącznie backend za pomocą
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Po zweryfikowaniu i aktywowaniu tego przejścia przygotuj ponownie `local-sync`.
Krok dotyczący wyłącznie backendu zachowuje właściciela i aplikacje; kolejny plan
lokalny obejmuje ich restart i zachowuje zaktualizowany backend na potrzeby wycofania właściciela.
Zobacz [przekazanie backendu](./backend-handoff.md), aby poznać zakres oraz kontrakt odzyskiwania.

Programowe weryfikatory importują `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` lub
`runtimeDigestRecord` z `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` zwraca funkcję sprawdzającą `assertUnchanged()` dla zweryfikowanej
migawki systemu plików (`RuntimeArtifact`) i przyjmuje opcjonalne wywołanie zwrotne `readDetails`
wykonywane pomiędzy weryfikacją skrótu a końcowym jednoprzebiegowym
sprawdzeniem aktualności. Zmiana migawki unieważnia
dowód; nie stanowi on trwałego upoważnienia do wykonania ani aktywacji.

## Śledzenie wdrożenia {#trace-a-deployment}

Otwórz **Projects → Deployments** i wybierz docelowy stos. Dopasuj identyfikator wydania oraz odbiorcę do śledzonej operacji. Zakończony transfer potwierdza jedynie dostarczenie. Sprawdź uruchomienie oraz kondycję każdej generacji przed zamknięciem okna.

| Etap | Polecenie i dowód |
| --- | --- |
| Budowanie | `omnitron release plan-build <project> <stack>` zapisuje definicję Pipeline dla wybranego wystawcy oraz przypiętych commitów projektu i frameworka. Przejrzyj plik wyjściowy przed zapisaniem. |
| Inspekcja | `omnitron pipeline show <id>` odczytuje zapisaną definicję wraz z wartościami środowiskowymi. Zachowaj wynik w poufności. Użyj `omnitron pipeline status <runId>` dla uruchomienia. |
| Weryfikacja kopii odzyskiwania | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` weryfikuje zatrzymaną kopię PostgreSQL oraz MinIO na węzłach w rejestrze. |
| Próba migracji | `omnitron stack prepare-rehearsal <project> <stack> <release>` korzysta z uruchomienia weryfikacji fizycznej. Następnie `omnitron stack rehearse-migrations <project> <stack> <release>` uruchamia zweryfikowany rejestr aplikacji na tej prywatnej kopii. |
| Test powrotu po zapisach | `omnitron stack plan-recovery <project> <stack> <release>` tworzy definicję powiązaną z wydaniem powrotnym, commitem sondy oraz węzłem QA. Jej krok QA uruchamia `omnitron pipeline qualify-recovery` z przypiętym weryfikatorem i danymi wejściowymi. |
| Sprawdzenie dopuszczenia | `omnitron stack check-release <project> <stack> <release>` raportuje, czy cel akceptuje to wydanie. Przejrzyj blokady przed zatrzymaniem czegokolwiek. |

### Odzyskiwanie utraconej odpowiedzi {#recover-a-lost-reply}

Najpierw sprawdź pierwotne uruchomienie za pomocą `omnitron pipeline reconcile <runId>`. Uzgadnianie odczytuje potwierdzenia. Sam brak odpowiedzi nie pozwala stwierdzić, czy odbiorca zdążył już podjąć działanie.

- Dla wybranego wydania **potwierdź działające generacje** za pomocą `omnitron stack confirm-start <project> <stack>`. Podaj pierwotne `--release`, skrót `--manifest` oraz `--node-id`. Sprawdza to działające aplikacje bez uruchamiania kolejnej kopii.
- Dla pełnego zatrzymania **potwierdź pierwotną operację** za pomocą `omnitron stack confirm-stop <project> <stack>`. Dopasuj `--operation`, `--source-node` oraz `--source-host` do zweryfikowanego zatrzymania.
- Dla przerwanej aktualizacji lokalnej polecenie `omnitron runtime update resume-apps <digest> <project> <stack>` wyświetla podgląd aplikacji pominiętych po niepowodzeniu warunku wstępnego. Zweryfikuj proponowaną listę przed podaniem `--review`.

### Inspekcja przerwanej instalacji {#inspect-an-interrupted-installation}

W przypadku przerwanego etapu pasywnego użyj `omnitron fleet rollout inspect-stage-fence <node>` z kwalifikowanym inspektorem. Odpowiadającym mu poleceniem administratora systemu Linux jest `omnitron service inspect-stage-fence`. Zachowaj obserwację i zweryfikuj dowody z hosta oraz restartu przed użyciem `omnitron fleet rollout recover-stage-fence` lub jego lokalnego odpowiednika `omnitron service recover-stage-fence`.

Polecenie `omnitron service recover-installation` weryfikuje nieaktywny instalator oraz jego dzierżawę. Wycofaj wyłącznie zweryfikowaną dzierżawę na przyłączonej instancji. Wewnętrzny etap `omnitron fleet retain-bundles` wchodzi w skład nadzorowanego procesu. Zachowaj jego potwierdzenie wraz z uruchomieniem.

## Cykl życia demona {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Uruchamia demona w tle. Automatycznie wykrywa plik `omnitron.config.ts` w bieżącym katalogu roboczym lub dowolnym katalogu nadrzędnym.

| Opcja                        | Działanie                                                             |
| ---------------------------- | --------------------------------------------------------------------- |
| `-c, --config <path>`        | Jawna ścieżka do pliku `omnitron.config.ts`                           |
| `-p, --project <name>`       | Początkowa nazwa projektu (domyślnie: wykrywana automatycznie z CWD)  |
| `-f, --foreground`           | Uruchamia demona podpiętego do terminala lub nadzorcy                 |
| `--no-infra`                 | Pomija aprowizację infrastruktury Docker                              |
| `--no-watch`                 | Wyłącza obserwowanie plików w całym demonie                           |
| `--master`                   | Pierwsze uruchomienie: konfiguruje węzeł jako master w klastrze       |
| `--slave [host:port]`        | Pierwsze uruchomienie: konfiguruje węzeł jako slave; opcjonalny adres węzła master |
| `--webapp` / `--no-webapp`   | Przełącza automatyczne uruchamianie interfejsu Console                |

Uruchomienie na pierwszym planie przekazuje sterowanie do cyklu życia demona, a nie do procedury zakończenia CLI. Po inicjalizacji proces nadal obsługuje żądania RPC; jego wyłączaniem zarządza Titan. Jeśli demon jest już uruchomiony, kolejne wywołanie `up --foreground` zgłasza ten stan i kończy działanie bez uruchamiania drugiego kontrolera.

### `omnitron down` {#omnitron-down}

Zatrzymuje demona — bezpiecznie zatrzymuje każdy nadzorowany projekt, stos oraz kontener infrastruktury należący do tej samodzielnej instalacji. Zwraca wyłącznie wyjście tekstowe (odrzuca `--json` oraz `OMNITRON_OUTPUT=json` z kodem wyjścia `2` jeszcze przed rozpoczęciem) i kończy z kodem niezerowym, jeśli zatrzymanie nie powiedzie się lub nie można połączyć się z demonem.

### `omnitron release preflight` {#omnitron-release-preflight}

Sprawdza dostępność narzędzi budowania, skonfigurowaną przepustowość buildera, aktywne i oczekujące w kolejce zadania oraz obsługę publikacji we współdzielonym magazynie. Obsługuje `--json` na potrzeby bramek w CI lub potokach.

### `omnitron release builds [project]` {#omnitron-release-builds}

Wyświetla listę zadań budowania kontrolera, opcjonalnie zawężoną do jednego `[project]` z rejestru. Obsługuje `--json` dla agentów oraz klientów CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Odczytuje pojedyncze zadanie budowania po identyfikatorze, wraz z jego bramkami, postępem i ostatnim błędem. Przekaż `--follow`, aby obserwować przejścia między fazami aż do zakończenia zadania; obsługuje `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Anuluje po identyfikatorze jedno zadanie budowania z kolejki lub w trakcie wykonywania bez zakłócania slotów zajmowanych przez inne projekty. Obsługuje `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Odczytuje decyzję dopuszczenia wdrożenia dla lokalnego lub zdalnego stosu przy użyciu tej samej metody tylko do odczytu, z której korzysta okno dialogowe wdrażania Console. Obsługuje `--json` i kończy z kodem niezerowym w przypadku odmowy.

| Opcja | Działanie |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: weryfikuje restart aplikacji u tego samego procesu owner i z zachowanymi kontenerami |
| `--add-application <name>` | W połączeniu z `--infrastructure preserve` weryfikuje dodanie jednej niezależnej aplikacji (bez zależności startowych ani migracji) u odbiorcy obsługującego `stoppedStackReconciliation` |
| `--return-expansion <digest>` | W połączeniu z `--infrastructure preserve` weryfikuje powrót z rozszerzenia o pojedynczą aplikację (wynikowy przegląd przekaż do `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Ponownie sprawdza dokładne przygotowane źródło zastępcze |
| `--recovery-release <id>` | Weryfikuje wydanie powrotne zakwalifikowane do zapisu na zmigrowanym schemacie |
| `--recovery-run <uuid>` | Natywny identyfikator uruchomienia kwalifikacyjnego dla wydania odzyskiwania |
| `--recovery-probe <commit>` | Pełny hash commita Git zakwalifikowanej sondy odzyskiwania aplikacji |
| `--first-write` | Sprawdza nadzorowane aplikacje oraz dopuszczenie pierwszego zapisu dla migracji addytywnej |
| `--verify-run <uuid>` | Ponownie odczytuje natywną zamkniętą kopię fizyczną podczas inspekcji pierwszego zapisu |

### `omnitron ping` {#omnitron-ping}

Sprawdza, czy demon odpowiada na swoim gnieździe. Kod wyjścia `0` oznacza dostępność; wartość niezerowa oznacza, że demon jest zatrzymany lub nieosiągalny. Zwraca wyłącznie wyjście tekstowe (odrzuca `--json` oraz `OMNITRON_OUTPUT=json` z kodem wyjścia `2`; użyj `omnitron --json status` lub `omnitron --json health` do ustrukturyzowanych testów aktywności).

### `omnitron kill` {#omnitron-kill}

Wymusza zakończenie lokalnego procesu demona, gdy `omnitron down` nie odpowiada. Nie wykonuje bezpiecznego wygaszania aplikacji; po użyciu sprawdź działające procesy oraz potwierdzenia procesu owner.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Rejestruje procesy platformy w systemie operacyjnym. W trybie rezydentnym proces właściciela (owner) utrzymuje działanie aplikacji, podczas gdy niezależny guardian nadzoruje backend. W trybie sprzężonym demon jest również właścicielem procesów aplikacji, więc jego awaria może przerwać ich działanie. Nadzór systemu operacyjnego i nadzór aplikacji mają rozdzielone zakresy odpowiedzialności.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron service install` | Rejestruje nadzór systemu operacyjnego; tryb rezydentny wymaga zatrzymanego backendu i procesu owner |
| `omnitron service install --prepare` | Przygotowuje niezależne definicje usług owner/backend bez zatrzymywania procesów |
| `omnitron service install --prepare --owner-runtime <sha256>` | Przygotowuje zainstalowaną wersję procesu owner niezależnie od wybranego guardiana/backendu |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Dedykowane linuksowe konto usługi publikuje swój sprawdzony rekord nadzoru i zachowuje poprzednika. |
| `omnitron service system-pair <action>` | Administrator hosta weryfikuje, instaluje lub uruchamia dedykowaną parę systemd. Instalacja i uruchomienie wymagają dokładnego przeglądu. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Odczytuje oba zachowane podglądy środowiska uruchomieniowego w ramach dedykowanej linuksowej tożsamości usługi. |
| `omnitron service system-transition <operation>` | Nadzoruje zweryfikowane przejście pary systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` akceptuje również skrót SHA-256 poprzedniego pliku `prepared.json` podczas zastępowania niezgodnego, odrzuconego operatora bezpośredniego (ukryte polecenie `omnitron service system-seal` pieczętuje niepotwierdzone przygotowanie bezpośrednie). |
| `omnitron service receiver-completion --request <base64url>` | Kończy nierozstrzygniętą instalację pasywnego odbiornika na podstawie zachowanego, zweryfikowanego źródła przez niezależnego inspektora bez ponownego przesyłania danych. |
| `omnitron service receiver-retention --request <base64url>` | Wycofuje wyłącznie zweryfikowane duplikaty `source/` oraz `runtime.tgz` z wcześniejszego etapu pasywnego odbiornika po zwykłej instalacji kolejnej wersji. |
| `omnitron service user-enrollment --request <input>` | Inspekcja rejestracji linuksowego menedżera użytkownika w trybie tylko do odczytu (wymaga `--json`; nie wystawia wyzwania dzierżawy ani nie wykonuje mutacji). |
| `omnitron service user-operator <operation> --review <digest>` | Odbiera lub sprawdza zakwalifikowanego, nieaktywnego operatora linuksowego menedżera użytkownika (`inbox`, `place`, `inspect`) w ramach aktywnej dzierżawy Fleet. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Przygotowuje propozycję dla linuksowego menedżera użytkownika w ramach aktywnej dzierżawy Fleet bez wykonywania mutacji. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Wiąże zweryfikowanego operatora oraz plan użytkownika Fleet na przyłączonym hoście (lub sprawdza zachowane zatwierdzenie). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Wykonuje jednorazowo (`execute`) lub obserwuje (`observe`) dokładnie zatwierdzone polecenie menedżera użytkownika w ramach aktywnej dzierżawy Fleet (ukryty worker `omnitron service user-pair-maintenance --selector <hex>` obsługuje zweryfikowane wstrzymania bramki). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Sprawdza lub odzyskuje starszą barierę pasywnego etapu przejściowego podczas linuksowego przejścia dostarczania systemu |
| `omnitron service recover-installation` | Sprawdza lub odzyskuje przerwaną instalację usługi systemu operacyjnego |
| `omnitron service uninstall` | Zatrzymuje nadzorowanego demona i usuwa usługę |
| `omnitron service status` | Informuje, czy system operacyjny sprawuje nadzór i jaki stan raportuje |

Przygotowanie domyślnie przypisuje obie role do wybranego zapieczętowanego środowiska uruchomieniowego. Flaga `--owner-runtime` wskazuje inny, już zainstalowany i zweryfikowany proces owner na podstawie pełnego skrótu SHA-256. Jego natywny plik wykonywalny oraz zadeklarowane możliwości muszą spełniać wymagania wybranego backendu. Po zweryfikowanym zatrzymaniu przeprowadź instalację z tym samym skrótem procesu owner, skrótem wybranego backendu i zakresem usługi. Powtórz `service install --prepare` po zatrzymaniu usług, aby zweryfikować inne zainstalowane role. Zapisany plan musi nadal należeć do tej samej instancji, katalogu wykonawczego, zakresu i natywnych usług; jego zwalidowane środowisko prywatne jest zachowywane dokładnie w niezmienionej postaci, włącznie z sekretami nieobecnymi w bieżącej powłoce. Nieprawidłowe zapisane rekordy powodują odrzucenie przygotowania. Instalacja egzekwuje ścisłe dopasowanie ról pod blokadą operacji środowiska uruchomieniowego i wymaga zatrzymanych procesów oraz wygaszonych usług natywnych; sam brak pliku PID jest niewystarczający. Nie zatrzymuje ona usług, nie wybiera wersji zapasowej ani nie aktualizuje automatycznie możliwości starszego procesu owner. Aktualizacje samego backendu używają `backend upgrade` i zachowują obecny proces owner.

| Platforma | Zakres (`--scope user\|system`) | Co jest zapisywane |
| --------- | ------------------------------- | ------------------ |
| macOS | `user` (domyślny dla master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` w trybie rezydentnym) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` w trybie rezydentnym) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` w trybie rezydentnym) |
| Linux | `system` (domyślny dla slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` w trybie rezydentnym) |

**Restarty następują wyłącznie po awarii**, więc `up` i `down` zachowują swoje dotychczasowe znaczenie. Bezpieczne zatrzymanie przez `omnitron down` kończy proces z kodem 0 i nie powoduje ponownego uruchomienia; awaria lub sygnał `SIGKILL` kończą proces nieprawidłowo i skutkują jego wznowieniem (`KeepAlive={SuccessfulExit:false}` w launchd, `Restart=on-failure` w systemd). Instalacja usługi nie odbiera możliwości użycia `down`.

W trybie sprzężonym nadzorca uruchamia ten sam plik `daemon-entry.js`, który rozwidla `omnitron up` — jest to jedna ścieżka kodu demona z dwoma mechanizmami uruchamiania — a ten punkt wejścia utrzymuje strażnika PID pojedynczej instancji, dzięki czemu oba nigdy nie mogą związać gniazda jednocześnie.

## SDK deweloperskie {#development-sdk}

Począwszy od wersji Omnitron 0.4.9 uruchomienie lub ponowne uruchomienie aplikacji źródłowej
odświeża przed startem jej istniejące konteksty esbuild. Naprawiona instalacja pakietu jest
ponownie rozwiązywana nawet wtedy, gdy pliki źródłowe aplikacji nie uległy zmianie. Interfejs CLI i RPC
zgłaszają powodzenie wyłącznie dla potwierdzonych aplikacji działających online; przed ponowną próbą sprawdź nieudane lub
trwające uruchomienie.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron sdk init` | Przygotowuje hook pnpm oraz plik blokady dystrybucji w przestrzeni roboczej konsumenta |
| `omnitron sdk dev [checkout]` | Wybiera lokalne SDK i obserwuje je; `--stack <name>` włącza odświeżanie obserwowanych aplikacji lokalnych; `--reuse-only <digest>` ponownie wykorzystuje zweryfikowaną kompilację bez ponownego budowania |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Buduje SDK, uruchamia zatrzymane lokalne drzewo robocze na zweryfikowanej infrastrukturze i kontynuuje obserwowanie. Dodaj `--no-watch`, aby wykonać pojedyncze uruchomienie. |
| `omnitron sdk status [--stack <name>] [--explain]` | Weryfikuje importy i wyświetla aktywne źródło. W przypadku stosu porównuje jego artefakty wyjściowe SDK oraz bieżące generacje właściciela z zapisanymi potwierdzeniami odświeżenia. Flaga `--explain` uruchamia diagnostykę offline lokalnych metadanych rejestru, rewizji/drzewa checkoutu, pliku blokady/danych wejściowych, rozwiązanych wersji SDK oraz `previous.identity` (`device-changed-without-uuid`; nowe potwierdzenia systemu macOS wiążą UUID woluminu APFS + i-węzeł) bez kontaktowania się z właścicielem (`admission: "not-checked"`). Obsługuje globalną flagę `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Potwierdza jedno świeże uruchomienie `preserve` (lub zmianę ograniczoną do zadeklarowanych `staticCheckoutFiles`) na niezmienionym, zaakceptowanym SDK z rejestru bez ingerencji w inne stosy. Akceptuje pełne identyfikatory commitów konsumenta zapisane małymi literami w formacie SHA-1 (40 znaków szesnastkowych) lub SHA-256 (64 znaki szesnastkowe) zgodne z formatem obiektów repozytorium. |
| `omnitron sdk prepare [checkout] --check` | Sprawdza, czy kolejny wybór deweloperski wymaga migawki odzyskiwania. Pomiń `--check`, aby zachować ją w trakcie obsługi żądań przez konsumentów. |
| `omnitron sdk reconcile --stack <name> --check` | Weryfikuje zapisane uruchomienie SDK względem właściciela. Pomiń `--check`, aby potwierdzić przyjęte uruchomienie. |
| `omnitron sdk adopt --stack <name> --check` | Przy zatrzymanych konsumentach dokonuje przeglądu bieżących plików. `--review <digest>` akceptuje zweryfikowany stan i zachowuje wcześniejszą niepewną próbę w historii. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Przywraca lub przygotowuje zweryfikowane przejście zamrożonego SDK z rejestru z jawnymi artefaktami wycofania zmian (weryfikując pełne identyfikatory obiektów konsumenta SHA-1/SHA-256; przy pierwszym przejściu bez wcześniejszego potwierdzenia SDK może zachować jedną dokładną zatwierdzoną łatkę `@omnitron-dev/prism` na potrzeby wycofania pod `plan.before.rollbackPatch`; ustaw `OMNITRON_SDK_INSPECTION_PNPM` na bezwzględną ścieżkę pliku binarnego pnpm podczas inspekcji równorzędnego projektu lokalnego przypinającego inną wersję pnpm) |
| `omnitron sdk vendored` | Przywraca zatwierdzone archiwa SDK oraz weryfikuje integralność ich pliku blokady, zainstalowane pliki i pakiety przechodnie |
| `omnitron sdk recover [--stack <name>]` | Przywraca zachowane bajty SDK oraz powiązania zależności bez ponownego budowania lub instalowania |

Każde polecenie akceptuje `--project-dir <path>`. Wybór deweloperski ma charakter lokalny dla danej maszyny.
Obserwator działa na pierwszym planie w ramach `sdk dev`; zapisanie wyboru nie
tworzy obserwatora w tle. Pozostaw to polecenie uruchomione lub wznów je po zakończeniu.

`recover` wymaga zachowanego przejścia ze zweryfikowaną własnością plików oraz zatrzymanych
aplikacji źródłowych. Z opcją `--stack` sprawdza również wskazany stos lokalny. Odmawia
nadpisania niepowiązanych zmian lub artefaktów wyjściowych, których własność nie została zapisana
przed przerwaniem kompilacji lub instalacji. Odzyskiwanie przywraca bajty oraz powiązania;
nie uruchamia ponownie aplikacji ani nie poświadcza ich gotowości. Przed wznowieniem pracy sprawdź `sdk status`
oraz zweryfikowany stan stosu.

Począwszy od wersji Omnitron 0.4.9, `sdk status` weryfikuje również bieżące dane wejściowe
kompilacji Turbo, natywnego producenta Node oraz skróty wyjściowe. Zgłasza aktualną kompilację wyłącznie wtedy,
gdy są one zgodne z zapisanym punktem kontrolnym kompilacji. Zmienione źródła lub zależności,
niekompletna kompilacja bądź starszy punkt kontrolny wymagają ponownego zbudowania za pomocą `sdk dev`; inspekcja
nigdy nie instaluje, nie buduje ani nie uruchamia ponownie aplikacji.

Dla stosu działającego na potwierdzonej instalacji SDK z rejestru polecenie `sdk status --stack`
weryfikuje także nowe generacje aplikacji wytworzone przez łańcuch zaakceptowanych
aktualizacji środowiska uruchomieniowego `local-sync` (z użyciem punktu odniesienia `registrySdk` tylko do odczytu
dołączanego przez `runtime update prepare`, gdy dowiązana ścieżka `registeredPath` rozwiązuje się do
swojego fizycznego katalogu `root`, a generacje obsługujące, identyfikator właściciela, zachowany identyfikator zatrzymania oraz
inwentarz są zgodne na etapach prepare, admit, restore i accept). `registrySdk` stanowi
wyłącznie dowód odniesienia dla `sdk status --stack` — nigdy nie modyfikuje potwierdzeń instalacji
ani nie autoryzuje wyboru SDK, odzyskiwania, uzgadniania czy migracji, oraz
nie może zostać wystawione przez przerwany plan, wycofanie zmian, zwykłe zatrzymanie/uruchomienie,
`preservationRenewal` ani zmieniony checkout. Podczas zachowywania SDK wiersze postępu
raportują ukończone zwykłe pliki, dowiązania symboliczne oraz logiczne MiB co najwyżej raz
na 2 sekundy (oraz raz na etapie `verify`).

Obserwowanie SDK wykorzystuje Xec Loader do monitorowania systemu plików. Od wersji Omnitron 0.4.9 obserwowane katalogi i współdzielone pliki podążają za grafem zadań Turbo; dane wejściowe Turbo decydują o tym, czy zmiana wymaga kompilacji. Deklaruj dane wejściowe kompilacji w Turbo, w tym generatory i współdzieloną konfigurację. Nieobsługiwane lub nieograniczone katalogi główne obserwacji powodują jawny błąd. Zapisy atomowe są wykrywane, zmiany są scalane, a edycje wprowadzone w trakcie kompilacji są przetwarzane po jej zakończeniu. Wygenerowane artefakty wyjściowe oraz zainstalowane zależności nie wywołują pętli ponownego budowania. Anulowanie zamyka obserwatory i czeka na zakończenie aktywnej kompilacji.
Zobacz [lokalny rozwój SDK i wdrożenia z rejestru](./releases.md#local-sdk-development-and-registry-deployments).

## Zarządzanie projektami {#project-management}

*Projekt* to jedno repozytorium zawierające wiele nazwanych stosów. Zarejestruj repozytorium
raz; konfiguracje w podkatalogach wnoszą stosy do tego właściciela. Zobacz
[projekty i stosy](./projects.md), aby zapoznać się z kompozycją i bezpieczną konsolidacją.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron project add <name> <path>` | Rejestruje repozytorium jednorazowo |
| `omnitron project configuration list <project>` | Wyświetla listę posiadanych źródeł konfiguracji |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importuje każdy stos źródłowy; opcjonalna flaga `--registration` zachowuje starszą przestrzeń nazw |
| `omnitron project configuration detach <project> <name>` | Przywraca zaimportowane źródło jako samodzielną rejestrację bez ponownego uruchamiania aplikacji |
| `omnitron project topology` (opcjonalnie projekt, `--stack <name>`) | Skonfigurowane zależności i ostrzeżenia dotyczące pokrycia; obsługuje globalną flagę `--json` |
| `omnitron project list` (alias `proj list`) | Wyświetla listę zarejestrowanych projektów |
| `omnitron project remove <name>` | Wyrejestrowuje projekt (nie usuwa plików) |
| `omnitron project scan` | Skanuje inicjalizatory aplikacji i raportuje ich wymagania dotyczące infrastruktury |

Aliasy: `omnitron proj` działa tak samo jak `omnitron project`.

## Zarządzanie stosami {#stack-management}

*Stos* (*stack*) to nazwane środowisko w obrębie projektu (typowe
wartości: `dev`, `staging`, `prod`). Stosy zawężają zakres wdrożeń oraz
infrastruktury do podzbioru aplikacji projektu.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Wszystkie stosy we wszystkich projektach (filtrowanie za pomocą `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tworzy nowy stos (`-t, --type local\|remote\|cluster`, domyślnie `local`; `-a, --apps` nazwy rozdzielone przecinkami lub `all`, domyślnie `all`) |
| `omnitron stack delete <project> <stack>` | Usuwa stos |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status poszczególnych aplikacji w stosie (oraz opcjonalne oczekiwanie na potwierdzenie zdalnego wdrożenia) |
| `omnitron stack progress <project> [stack]` | Najnowsza obserwacja zdalnego transferu dla stosu, węzła i aplikacji, wraz z identyfikatorem operacji oraz ewentualnym identyfikatorem wydania |
| `omnitron stack diagnose <project> <stack>` | Weryfikacja wymagań wstępnych (tylko do odczytu) oraz planowanych zmian przed uruchomieniem |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Podgląd lub potwierdzenie przez administratora [obserwacji zachowanych kontenerów](#revalidate-local) (`--checkout-restart` stanowi pomost dla wcześniejszego lokalnego backendu sprzed wprowadzenia odzyskiwania bramy checkoutu po restarcie). Pozostawia aplikacje zatrzymane lub uruchomione w zastanym stanie. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Podgląd lub potwierdzenie przez administratora [przeładowania modułu Lua lokalnej bramy](#reload-local-gateway) na działającym lokalnym stosie z drzewa roboczego z zachowanymi kontenerami (`--revalidate` przeprowadza weryfikację po restarcie Dockera). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Przegląd zmiany lokalnej bramy po zimnym starcie bez uruchamiania aplikacji.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Pobiera brakujące wydanie ze skonfigurowanego magazynu, sprawdza dopuszczenie celu (admission) i przygotowuje archiwa na stosie lokalnym lub zdalnym |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Uruchamia stos. Jawnie wskazane wydanie staje się trwałym wyborem lokalnym, z którego korzystają kolejne uruchomienia. Z opcją `--infrastructure preserve`, flagi `--add-application` / `--return-expansion` stosują lub cofają rozszerzenie o pojedynczą aplikację. |
| `omnitron stack start <project> <stack> --working-tree` | Uruchamia zatrzymany stos lokalny ze źródła wskazanego w rejestrze i czyści wybór wydania. Stosy obsługujące wyłącznie wydania odrzucają tę opcję. |
| `omnitron stack resume <project> <stack>` | Wznawia zachowane wydanie na węzłach po potwierdzonym zatrzymaniu klastra. Wyniki częściowe i niepotwierdzone kończą się niezerowym kodem wyjścia. Poszczególne węzły należy sprawdzić w danych wyjściowych `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Weryfikuje każdy cel za pomocą `--dry-run`. Domyślny tryb zatrzymuje aplikacje i kontenery, zachowując woluminy. Dodanie `--keep-infrastructure` zatrzymuje aplikacje przy zachowaniu kontenerów i ich własności. Do wykonania operacji należy użyć tego samego trybu i skrótu (digest). |
| `omnitron stack runtime <project> <stack>` | Wyświetla szczegóły środowiska uruchomieniowego (kontenery, porty) |

Zatrzymanie konserwacyjne samych aplikacji wyłącza również ich automatyczne
wznawianie oraz zachowuje wybrane wydanie. Restart backendu lub procesu właściciela
nie uruchomi ich ponownie — wymagane jest jawne wywołanie `stack start`. Oba tryby
zatrzymania współdzielą te same uprawnienia, mechanizm przeglądu, barierę wykonania
(execution fence) oraz potwierdzenia na poziomie poszczególnych węzłów. Starszy
węzeł zdalny, który nie potrafi potwierdzić zachowania zasobów, blokuje etap
przygotowania zamiast wykonywać destrukcyjny tryb awaryjny.
Zobacz [potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops).

### Po lokalnym restarcie Dockera {#revalidate-local}

Jeśli te same kontenery ponownie osiągnęły stan healthy, lecz ich
obserwowana generacja uległa zmianie, administrator może zweryfikować zebrane
dowody na działającym backendzie. Wymagany jest wpisany do rejestru stos
lokalny będący właścicielem swojej infrastruktury, z zachowaną alokacją oraz
istniejącym zatwierdzeniem uruchomienia z zachowaniem infrastruktury.

```bash
omnitron --json stack revalidate sample dev
```

Porównaj projekt, stos, identyfikatory kontenerów oraz zmiany widoczne w podglądzie.
Przed podjęciem decyzji o potwierdzeniu sprawdź pole `data.launch`.

| Co się zmieniło? | `data.launch` | Skutek potwierdzenia |
| --- | --- | --- |
| Zatwierdzenie nadal jest zgodne | `unchanged` | Zapisane zatwierdzenie uruchomienia pozostaje aktualne. |
| Różni się wyłącznie natywna obserwacja | `renew` | Omnitron odnawia zatwierdzenie na podstawie tej obserwacji. |
| Poprzedniego uruchomienia nie da się odtworzyć z nowych dowodów | `separate-review-required` | Monitorowanie otrzymuje nową obserwację. Zapisane uruchomienie pozostaje bez zmian. |

Jeśli uruchomienie wymaga osobnego przeglądu, sprawdź je poleceniem
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Aby potwierdzić, przekaż dokładną wartość `data.digest` do polecenia
`omnitron stack revalidate sample dev --review <digest>`. Spowoduje to ponowną
inspekcję kontenerów. Zastąpiony kontener lub zmiana właściciela, konfiguracji
bądź powiązania ruchu przychodzącego (ingress binding) blokuje potwierdzenie.
Żaden z tych kroków nie uruchamia aplikacji, nie tworzy kontenerów, nie wybiera
wydania ani nie wykonuje migracji.

### Przeładowanie lokalnego modułu Lua bramy {#reload-local-gateway}

Na działającym, niezależnie posiadanym lokalnym stosie z drzewa roboczego
z zachowanym kontenerem bramy, administrator może przejrzeć i przeładować
pojedynczy istniejący plik `lua/*.lua` (uprawnienia `0644`) zmieniony pomiędzy
dwoma różnymi 40-znakowymi commitami Git, bez zatrzymywania aplikacji ani
zastępowania kontenera.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Podgląd odczytuje oba commity z lokalnych obiektów Git, weryfikuje, czy HEAD,
indeks Git oraz aktywne zamontowane pliki są zgodne z `--to`, sprawdza cztery
montowania bramy tylko do odczytu (`nginx.conf`, `docker-entrypoint.sh`,
`maintenance.html`, `lua`) i zwraca `operation: "reload"` (lub `"adopt"`, gdy
wcześniej potwierdzone przeładowanie oczekuje już jedynie na uzgodnienie przez
monitor) wraz z 64-znakowym skrótem SHA-256 `digest`. Potwierdź operację za
pomocą `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Przeładowanie testuje konfigurację OpenResty, zapisuje prywatne potwierdzenie
intencji w `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, wysyła
pojedynczy sygnał `HUP`, oczekuje na zastępcze procesy robocze pod tym samym
procesem nadrzędnym (master) i odnawia zapisane zatwierdzenie uruchomienia tylko
wtedy, gdy `launch` ma wartość `renew`. Jeśli potwierdzenie RPC zostanie utracone
podczas zatwierdzania, CLI zakończy pracę z niezerowym kodem wyjścia oraz
`outcome: "unknown"` i nie ponowi próby automatycznie; przed podjęciem kolejnego
działania sprawdź stos i uruchom podgląd ponownie.

Dla wyłączonego stosu lokalnego użyj `--retained-stop <uuid>` z bieżącym, zakończonym zatrzymaniem `--keep-infrastructure` (zimne zatrzymanie bramy, przy którym nie działa żaden aktywny monitor infrastruktury, ustawia `coldGateway: true` w `stack stop --keep-infrastructure --dry-run` i wymaga niezależnego potwierdzenia inwentarza oraz jawnego `--review <digest>`, zapisując `retainedGatewaySha256`). Flagi `--revalidate` i `--retained-stop` wzajemnie się wykluczają, a `--retained-stop` musi być identyfikatorem UUID v4 zapisanym małymi literami. Sprawdź każdy zachowany identyfikator kontenera, czas uruchomienia oraz hash Lua. Podczas dodawania `--review <digest>` zachowaj te same commity oraz UUID zatrzymania. Zarówno podgląd, jak i potwierdzenie raportują `savedStart: null` oraz `launch: "separate-review-required"`. Aplikacje pozostają zatrzymane. Potwierdzenie bramy nie autoryzuje SDK, kopii zapasowej ani migracji bazy danych.

### Ponowne uruchomienie z zachowaną infrastrukturą {#restart-with-preserved-infrastructure}

Dla zachowanego wydania przed wykonaniem operacji sprawdź uruchomienie w trybie zachowania infrastruktury:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Po przejrzanym zatrzymaniu użyj zwróconego skrótu (digest) dokładnie dla tego uruchomienia:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Uruchomienie z zachowaniem infrastruktury ponownie weryfikuje dopuszczenie
wydania oraz natywne dowody infrastruktury. Pomija etap aprowizacji,
konfiguracji wstępnej, migracji, wysyłania zasobów statycznych oraz
przygotowania środowiska; jakakolwiek niezgodność blokuje start. Zmiana
środowiska uruchomieniowego lub ścieżki instalacji może unieważnić wcześniejszy
skrót, wymagając ponownego przeglądu.

`stack stop --keep-infrastructure` trwale wybiera politykę zachowania infrastruktury.
Zwykłe uruchomienie ani autostart nie mogą po cichu zastąpić jej uzgadnianiem
(reconciliation). Jawne `--infrastructure reconcile` jest osobno przeglądaną
operacją aprowizacji, konfiguracji i migracji. Granicę odpowiedzialności opisano
w sekcji [własność infrastruktury](./infrastructure.md#infrastructure-ownership).

Przed pierwszym uruchomieniem lub po zmianie środowiska:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Ten sam raport jest dostępny w sekcji **Stacks → Diagnose** w Console. Dane JSON
zawierają pola `checkedAt`, `durationMs`, `status`, ustrukturyzowaną listę
`checks` oraz jawny zakres `deferred`. Kod wyjścia `0` oznacza pomyślną
weryfikację wymagań wstępnych, ewentualnie z planowanym utworzeniem zasobów lub
pobraniami; `1` oznacza wykrycie blokerów; `2` oznacza niekompletne dowody lub
błąd żądania. Pomyślne sprawdzenie wymagań wstępnych nie gwarantuje powodzenia
migracji bazy danych ani uruchomienia aplikacji. Na tym etapie nie jest
wykonywana żadna aprowizacja ani migracja.

Lokalne testy Dockera obejmują zadeklarowaną własność kontenerów, zmiany
specyfikacji, stan zdrowia (health), dostępność obrazów i nazwanych woluminów,
montowania powiązane (bind mounts) oraz konflikty portów hosta. Weryfikacje
zdalnego hosta docelowego pozostają jawnie niekompletne; uzupełniających dowodów
dostarczają `infra inspect` oraz `node check`. Konfiguracją projektu jest
konfiguracja załadowana przez demona — należy ją przeładować po edycji plików
konfiguracyjnych projektu.

### Przeniesienie zatrzymanego stosu na przejrzany węzeł {#move-a-stopped-stack}

| Polecenie | Co ustala |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Zapisuje przenośne deklaracje wdrożenia na zakwalifikowanej maszynie budującej. |
| `omnitron stack review-host-bindings <project> <stack>` | Odczytuje publiczną konfigurację hosta oraz skróty jednostek dla wydania i odbiorcy. |
| `omnitron host-config attest <profile>` oraz `omnitron host-config receive <ticket>` | Poświadcza zainstalowaną konfigurację prywatną i autoryzuje krótkotrwałą pasywną instalację na odbiorcy z systemem Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instaluje przejrzane konfiguracje hosta z użyciem biletu (ticket) odbiorcy. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Sprawdza wydane subadresy sieci głównej Monero względem portfela przy użyciu solonych odcisków (salted fingerprints) odczytywanych ze standardowego wejścia. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Weryfikuje wydanie oraz odbiorcę zatrzymanego stosu. Przekazanie zwróconego skrótu do `--review` zapisuje takie rozmieszczenie (uruchomienia potwierdza się przez `stack confirm-start --journal-run <ids...>`). |

Decyzja o rozmieszczeniu określa miejsce docelowe. Po uruchomieniu zweryfikuj stan środowiska uruchomieniowego oraz dane aplikacji. [Cykl życia wydania](./releases.md)

## Cykl życia aplikacji {#app-lifecycle}

`omnitron watch` steruje obserwacją źródeł dla jednej aplikacji. Użyj `omnitron watch status <app>`, aby sprawdzić jej wpis w rejestrze (wypisuje `Source build <state> · attempt <N> · accepted <N|none>`, gdy jest obecny), `omnitron watch suspend <app>`, aby wstrzymać obserwację na czas działania procesu, oraz `omnitron watch resume <app> <receipt>`, aby przywrócić ten wpis na potrzeby przyszłych zmian.

Polecenia te przyjmują argument `[app]`. Bez podania aplikacji działają na **wszystkich** nadzorowanych aplikacjach.

`start`, `stop` i `restart` generują wyłącznie wyjście tekstowe i odrzucają flagę `--json` oraz `OMNITRON_OUTPUT=json` przed rozpoczęciem działania. Użyj `omnitron list --json`, aby uzyskać ustrukturyzowany odczyt wynikowego stanu aplikacji.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron start [app]` | Uruchamia wskazaną aplikację przez działającego demona. Uruchomienie dla całej floty może także wystartować zatrzymanego demona. |
| `omnitron stop [app] [-f]` | Zatrzymuje wybrane aplikacje. Przekaż `--force`, aby zażądać wymuszonego zatrzymania. |
| `omnitron restart [app]` | Zatrzymanie + uruchomienie |
| `omnitron reload [app]` | Przeładowuje sekwencyjnie nadzorowane procesy potomne dla wskazanej aplikacji typu bootstrap, przerywając przy pierwszym błędzie procesu potomnego, zmianie tożsamości lub 30-sekundowym przekroczeniu limitu czasu kontroli stanu. Klasyczne aplikacje są restartowane. Bieżące polecenie zbiorcze wywołuje pełny restart. |

Użyj pełnej nazwy aplikacji, na przykład `omnitron start project/test/api` lub `omnitron stop project/test/api`, aby ograniczyć żądanie do jednej grupy procesów. Istniejąca aplikacja korzysta ze swojej zapisanej w rejestrze definicji uruchamiania, także po przeładowaniu projektu. Krótka nazwa współdzielona przez dwa stosy wymaga od operatora wskazania pełnej nazwy. Gdy brakuje uchwytu w rejestrze, polecenia `start` i `restart` przyjmują deklarację z pasującego projektu i stosu. Jeśli uruchomienie wskazanej aplikacji nie może nawiązać połączenia z demonem, kończy się błędem. Uruchomienie demona za pomocą `omnitron up` może również uruchomić jego skonfigurowane stosy. Użyj `omnitron stop all`, aby objąć operacją każdą nadzorowaną aplikację. Operacje te wymagają responsywnego demona. Po komunikacie o niedostępności demona lub zerwaniu połączenia zawsze potwierdzaj obserwowany stan aplikacji za pomocą `omnitron list --json`, zamiast ponawiać próby na ślepo. Użyj `omnitron down`, aby jawnie wyłączyć demona.

Nazwane `stop` steruje bieżącą grupą procesów; **nie** utrwala ono wykluczenia aplikacji we włączonym stosie. Późniejsze uruchomienie stosu lub odtwarzanie po rozruchu może ponownie wystartować tę aplikację. Nie traktuj potwierdzenia udanego zatrzymania jako gwarancji, że port lub tożsamość obciążenia pozostaną wolne dla zamiennika. `stack stop` zapisuje trwałą intencję dla **całego stosu**; nie zastępuje ono wykluczenia jednej aplikacji, podczas gdy siostrzane aplikacje pozostają aktywne. [Kontrakt właściciela o określonym zakresie](./backend-handoff.md#owner-compatibility) zapewnia barierę niższego poziomu, ale publiczny cykl życia poszczególnych aplikacji nie udostępnia jeszcze tej gwarancji.

## Informacje {#information}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Jeden wiersz na aplikację, a następnie po jednym na każdy proces topologii |
| `omnitron status` | Przegląd całego demona (aplikacje, czas działania, lider, infrastruktura) |
| `omnitron config [--json]` | Wypisuje rozwiązaną konfigurację ekosystemu |
| `omnitron init [--force]` | Zapisuje projekt startowy w bieżącym katalogu. Nadpisanie istniejącej konfiguracji wymaga potwierdzenia lub jawnego podania `--force`. |
| `omnitron init --existing --check` | Podgląd deklaracji frameworków i konfiguracji dla istniejącego pakietu lub przestrzeni roboczej. |
| `omnitron init --existing` | Zapisuje pustą konfigurację aplikacji i stosu do rejestracji. |

Anulowanie monitu o nadpisanie skrótem Ctrl+C zachowuje istniejącą konfigurację i kończy działanie z kodem wyjścia `130`. Zastąpienie w trybie nieinteraktywnym wymaga `--force`. Od wersji Omnitron 0.4.15 flagi `--automation`, `--database` i `--service` wybierają niezależne możliwości dla nowego [projektu startowego](./projects.md#choose-a-project). W przypadku istniejących przestrzeni roboczych postępuj zgodnie z [przewodnikiem rejestracji](./projects.md#bring-an-existing-project).

**Odczytywanie wierszy potomnych w `omnitron list`.** Każdy wcięty wiersz odpowiada jednemu wpisowi w topologii procesów aplikacji, a dwie z jego kolumn przekazują informację, której nie da się wyrazić pojedynczą liczbą.

Wpis puli — taki, który deklaruje `instances > 1` — uruchamia kilka procesów, a wiersz wypisuje jeden z ich identyfikatorów PID, dlatego podaje również bieżącą liczbę działających procesów roboczych: `transform (worker) ×2`. Gdy ta liczba odbiega od wartości zadeklarowanej w topologii, jest wyświetlana na żółto jako `×1/2`; `doctor` zgłasza tę samą rozbieżność jako wynik diagnostyki.

`RST` wyświetla `-`, a nie `0`, gdy nic nie zlicza restartów dla danego wiersza. Nadzorca prowadzi licznik restartów dla każdego procesu potomnego, a pula nie jest procesem potomnym nadzorcy, więc w przypadku wiersza puli rzetelną informacją jest to, że restarty nie są śledzone. Wartość `0` sprawiłaby, że „nigdy nie restartowano” i „nie zliczano” wyglądałyby identycznie.

`UPTIME` to czas działania procesu, którego PID jest wypisany w danym wierszu — nie całej aplikacji. Proces potomny zrestartowany godzinę temu w aplikacji działającej od tygodnia wykaże jedną godzinę.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Polecenie korzysta z tych samych ograniczonych kolektorów co widok **System** w Console. Wskazany węzeł jest odpytywany przez uwierzytelnioną sieć mesh. Format JSON zawiera cel, czasy zbierania danych, kompletność oraz pełną migawkę. Sprawdź `snapshot.unanswered`, aby zobaczyć błędy poszczególnych kolektorów. Kod wyjścia 1 oznacza niedostępny, nieaktualny lub częściowy odczyt albo zegar hosta wysunięty zbyt daleko naprzód. Wyjście JSON nadal zawiera wszystkie pomyślnie zebrane pomiary.

Uruchomienie stosu również udostępnia swój wynik w formacie JSON. `outcome: "confirmed"` wymaga działającego stosu, obecności każdej zgłoszonej aplikacji w stanie online oraz braku brakującej infrastruktury lub węzłów. Częściowa odpowiedź zawiera zasoby objęte problemem i ustawia kod wyjścia 1. Przekroczenie limitu czasu transportu pozostawia wynik niepotwierdzony. Przed ponowieniem żądania sprawdź historię stosu i wdrożeń.

## Monitorowanie {#monitoring}

Tryb rezydentny wykorzystuje niezależne usługi właściciela oraz strażnika backendu. Zobacz [wymianę backendu](./backend-handoff.md#independent-os-supervision), aby poznać szczegóły przygotowania, odzyskiwania po awarii, zakresu systemowego i granic błędów właściciela.

### `omnitron logs [app]` {#omnitron-logs-app}

Śledzenie logów. Pomiń `[app]`, aby odczytać własny log demona.

| Opcja | Efekt |
| ------ | ------ |
| `-f, --follow` | Strumieniuje nowe wpisy |
| `-n, --lines <N>` | Wyświetla ostatnie N wpisów (domyślnie `50`) |
| `-l, --level <lvl>` | Minimalny poziom ważności dla `trace`, `debug`, `info`, `warn`, `error` lub `fatal`. Użyj `unknown` lub poziomu zdefiniowanego przez aplikację w celu dokładnego dopasowania. |
| `-g, --grep <pattern>` | Filtruje komunikaty wyrażeniem regularnym |
| `--file` | Odczytuje z plików logów (automatyczny tryb awaryjny, gdy demon jest offline) |
| `--status` | Pokazuje stan lokalnego przechwytywania, trwałej kolejki i zatwierdzania w bazie danych |
| `--node <name-or-id>` | Odczytuje zreplikowane rekordy z jednego zdalnego węzła wpisanego do rejestru; nigdy nie przełącza się awaryjnie na pliki lokalne |

W diagnostyce produkcyjnej używaj pełnego uchwytu aplikacji:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` rozwiązuje nazwę węzła lub unikalny prefiks identyfikatora w rejestrze i korzysta z tego samego kontraktu `OmnitronLogs.streamLogs` co Console. Flagi `--node` i `--file` wykluczają się wzajemnie. Pomiń `--node`, aby odpytać maszynę lokalną. Wyjście JSON zapisuje źródło i węzeł; pusty wynik nie dowodzi, że nie wysłano żadnego żądania.

### `omnitron monit` {#omnitron-monit}

Interaktywny panel terminalowy prezentujący na żywo stan poszczególnych procesów, użycie CPU, pamięć RSS oraz liczbę restartów. Naciśnij `q`, aby wyjść; odrzuca `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Złożony raport kondycji demona i aplikacji na podstawie wskaźników `titan-health`. Pomiń `[app]`, aby uzyskać pełne podsumowanie demona; obsługuje `--json` i zwraca niezerowy kod wyjścia, gdy ogólny stan jest obniżony lub nieprawidłowy.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Migawka bieżącego użycia CPU, pamięci, opóźnień, liczników RPC oraz potwierdzenia zapisu metryk (`storage.status`). Obsługuje `--json`.

| Opcja | Efekt |
| --- | --- |
| `--local-postgres-waits` | Analizuje zagregowane oczekiwania, liczniki tabel, rozmiar całej bazy danych `databaseBytes`, rozmiary relacji (`metrics_samples`, `logs`, `sync_ingested`) oraz rozmiary i skanowania indeksów `metrics_samples` przy użyciu lokalnego profilu PostgreSQL płaszczyzny sterowania |

### `omnitron telemetry reset` {#telemetry-reset}

Administratorzy mogą osobno resetować metryki i logi operacyjne w CLI lub w Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administratorzy mogą podejrzeć rozmiar wybranej historii za pomocą `--dry-run` (ustawienie domyślne). `--scope` przyjmuje wartości `metrics`, `logs` lub `both`. Flagi `--review` i `--receipt` wymagają identyfikatora UUID v4 pisanego małymi literami i nie można ich łączyć ze sobą ani z `--dry-run`; zduplikowane flagi `--scope`, `--review` lub `--receipt` oraz nadmiarowe argumenty pozycyjne są odrzucane. Reset trwale usuwa tę historię dla wszystkich aplikacji w bazie danych PostgreSQL kontrolera (`public.metrics_samples` i/lub `public.logs`), włącznie ze zsynchronizowanymi kopiami. Zapisy audytu, potwierdzenia synchronizacji, pliki logów, kopie zapasowe oraz zdalne bazy danych pozostają nienaruszone. Po resecie mogą pojawić się wpisy zakolejkowane lub nowe.

Potwierdź jednorazowo za pomocą `--review <uuid>` w tej samej sesji i dla tego samego zakresu w ciągu dwóch minut. Błędy walidacji przed uruchomieniem zgłaszają `outcome: "not-started"`. Jeśli odpowiedź potwierdzająca zostanie utracona, CLI kończy działanie z kodem `1` i zwraca `{ scope, outcome: "unknown", receiptCommand }`; zamiast ponawiać reset, sprawdź `--receipt <uuid>` z tym samym zakresem.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Sprawdza stan zgłaszany przez aplikację, zadeklarowaną gotowość oraz dostępność HTTP/TCP. Działający proces ani kod HTTP 200 nie mogą unieważnić nieudanego testu aplikacji. Bez nazwy aplikacji obejmuje każdą lokalną aplikację oraz zadeklarowaną infrastrukturę stosu.

Użyj `omnitron --json health-check [app]`, aby uzyskać ten sam raport w formie ustrukturyzowanej. Oba tryby — tekstowy oraz JSON — kończą działanie z kodem `1`, gdy dowolna kontrola ma status obniżony lub nieprawidłowy; wyjście JSON zachowuje poszczególne kontrole i ich przyczyny.

### `omnitron discover` {#omnitron-discover}

Skanuje lokalne kontenery Docker oraz hosty SSH dodane do rejestru za pośrednictwem `OmnitronDiscovery.scanAll`, aby wykryć procesy i kontenery nadzorowane przez Omnitron, które nie są jeszcze śledzone w rejestrze. Przydatne podczas przejmowania istniejącej floty.

## Skalowanie {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Zmienia rozmiar jednej zadeklarowanej puli procesów w działającej aplikacji typu bootstrap. Nazwa procesu jest wymagana; rozmiar klasycznych aplikacji i procesów pojedynczych (singleton) nie może być zmieniany. Liczba musi być dodatnią bezpieczną liczbą całkowitą. Pula stała akceptuje wartości od 1 do skonfigurowanego `maxInstances` (albo zadeklarowany rozmiar, gdy maksimum nie jest skonfigurowane). Pula automatyczna zachowuje swój zadeklarowany rozmiar początkowy jako minimum i używa skonfigurowanego maksimum albo czterokrotności rozmiaru początkowego w przypadku jego pominięcia.

Zmienia to skład w czasie wykonywania do momentu restartu. Nie nadpisuje konfiguracji aplikacji; restart przywraca zadeklarowany rozmiar, a automatyczne skalowanie pozostaje aktywne. Wynik raportuje zaobserwowaną liczbę dla wybranej puli. Na potrzeby agentów `omnitron --json scale <app> <count> --process <name>` zwraca żądanie, obserwację oraz `lifetime: "until-restart"`. Jeśli wysłane żądanie przekroczy limit czasu lub jego wynik jest nieznany, sprawdź tę pulę przed ponowieniem próby.

Właściciel musi rozgłaszać `processPoolResize@1`. Starszy właściciel odrzuci żądanie bez modyfikowania aplikacji. Aktualizacja samego backendu nie dodaje tej możliwości do działającego właściciela.

## Diagnostyka {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Jedno przejście przez całą instalację, zgłaszające problemy wraz z dowodami pozwalającymi je zidentyfikować oraz poleceniem, które je naprawia.

Narzędzie odczytuje bazę danych bezpośrednio zamiast przez demona, ponieważ demon, któremu brakuje schematu, nadal bez problemu odpowiada na wywołania RPC.

**Co sprawdza.** Identyfikator `id` każdego wykrycia zaczyna się od obszaru, z którego pochodzi, więc poniższa tabela odpowiada liście używanej w danych wyjściowych:

| Obszar | Zakres kontroli |
| ------ | --------------- |
| `daemon` | Czy demon odpowiada, jak szybko, czy niedawno został zrestartowany oraz czy agreguje metryki |
| `app` | Zarządzane aplikacje i ich podprocesy oraz porównanie deklarowanych portów z portami, na których faktycznie odpowiadają |
| `disk` | Wolne miejsce w systemie plików instancji oraz stan macierzy Linux RAID lub dysków NVMe. [Sprawdź alert pamięci masowej](./diagnostics.md#host-storage-health). |
| `infra` | Kontenery infrastruktury, aktualność ich natywnych sond (`infra.health-probe`), zapasy pojemności pamięci masowej/MinIO i pokrycie polityką zadań (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), opublikowane porty oraz kontenery odłączone od stosu |
| `db` | Osiągalność, tabele wymagane przez demona, oczekujące migracje oraz rozmiar/rozdęcie tabel `public.logs` i `public.metrics_samples` (w tym wiek najstarszego wiersza i wskazówka podglądu za pomocą `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Kod źródłowy nowszy niż wyniki budowania, źródła nigdy niebudowane oraz demon starszy niż uruchomiona przez niego kompilacja |
| `webapp` | Czy konsola jest serwowana oraz czy jej serwer proxy dociera do demona |
| `logs` | Jeden komunikat dominujący wśród błędów z danego dnia; dominujące powtórzenia bez jednego dominującego komunikatu; wiersze zapisywane podwójnie; operacja ponawiana bez ograniczeń |
| `alerts` | Włączone reguły alertów, których wyrażenie nigdy nie może się aktywować |
| `metrics` | Czy w ogóle napływają jakiekolwiek odczyty użycia CPU lub pamięci |
| `project` | Konfiguracja każdego projektu ujętego w rejestrze, odczytywana bezpośrednio z pliku zamiast z demona |
| `auth` | Które metody RPC odpowiadają bez poświadczeń oraz czy demon jest osiągalny spoza tego hosta |
| `doctor` | Kontrola, która sama zakończyła się błędem, dzięki czemu luka w diagnostyce nigdy nie pozostaje niezauważona |

| Opcja | Działanie |
| ----- | --------- |
| `--json` | Wyjście w formacie czytelnym maszynowo (zobacz poniżej) |
| `--volumes-only` | Inspekcja zamontowanych woluminów na żądanie (grupowana według odcisku gniazda, urządzenia i identyfikatora systemu plików, z wykrywaniem `capacityVaries`) |
| `--compare-volumes <file>` | Porównuje bieżące obserwacje zamontowanych woluminów z zapisaną migawką JSON z `--volumes-only` |
| `--storage-job <file>` | Sprawdza lokalny plik JSON `StorageJobPolicy` (`<= 128 KiB`, należący do wywołującego, bez dowiązań i praw zapisu dla grupy/wszystkich; wzajemnie wyklucza się z `--compare-volumes`) względem `OmnitronInfra.observeStorage()` bez rezerwacji miejsca ani weryfikacji zapisu (`data.jobCoverage`, `writeVerified: false`, wykrycie `infra.storage-job` przy niepełnym pokryciu) |

Kod wyjścia wynosi `1`, gdy dowolne wykrycie ma poziom ważności `error`, dzięki czemu polecenie sprawdza się jako bramka CI.

**Co oznacza „nie znaleziono problemów”.** Kontrola, która nie mogła zostać uruchomiona, jest zgłaszana oddzielnie od takiej, która się wykonała i niczego nie wykryła:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Nieosiągalna baza danych unieruchamia pięć kontroli, a nieodpowiadający demon — siedem. Bez tej sekcji cicha luka i czysty wynik wyglądałyby na wydruku identycznie, mimo że kierują operatora w przeciwne strony.

W trybie `--json` to samo rozróżnienie stanowią dwa pola:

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

`ok` oznacza „niczego nie znaleziono”; `complete` oznacza „wszystko zostało sprawdzone”. Bramka odczytująca wyłącznie `ok` nie odróżni zdrowej instalacji od niesprawdzonej.

Wykrycia mają stabilne `id` — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` itd. Wpis w `skipped` wskazuje identyfikator, pod którym dana kontrola zgłosiłaby wynik, lub `prefix.*`, gdy jedna kontrola zgłasza kilka identyfikatorów.

Warto znać `project.config-unloadable`, zanim zajdzie potrzeba jego użycia: demon odmawia uruchomienia z konfiguracją, której nie może wczytać, zamiast startować bez żadnych aplikacji, więc to wykrycie odpowiada komunikatowi, jaki zwróciłoby nieudane `omnitron up` w katalogu tego projektu. Kontrola odczytuje pliki zamiast odpytywać demona, ponieważ demon przechowujący konfigurację wczytaną wiele godzin temu nie poinformuje, że plik został w międzyczasie zmodyfikowany.

### `omnitron storage roots` {#omnitron-storage-roots}

Podgląd lub zapis lokalnych dla instancji identyfikatorów systemu plików (`device` + `inode`) na potrzeby opcjonalnych rezerwacji wsadowych pamięci masowej kontrolera (możliwych do zainicjowania przez `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` oraz `OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Dodaj `--native`, aby bezpośrednio wskazać natywny host lokalny. Na zarządzanym głównym demonie ze skonfigurowanymi katalogami głównymi wirtualizacji te lokalizacje aktywują również [ochronę rezerwy metryk kontrolera](./observability.md#virtual-host-reserve-protection). Zobacz [Katalogi główne pamięci masowej i rezerwacje wsadowe](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Szczegółowa diagnostyka aplikacji — udostępniane usługi, podział zużycia pamięci, oczekujące żądania.

| Opcja | Działanie |
| ----- | --------- |
| `--graph` | Renderuje na żywo graf zależności DI zamiast podsumowania pamięci i usług |
| `--format <mermaid\|dot\|json>` | Format grafu (domyślnie `mermaid`) |
| `--focus <token>` | Ogranicza graf do jednego tokenu wraz z jego domknięciem |
| `--direction <ancestors\|descendants\|both>` | Kierunek domknięcia (domyślnie `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Wywołuje metodę RPC w zarządzanej aplikacji:

```bash
omnitron exec api users findById u_42
```

Argumenty są parsowane jako JSON, jeśli wyglądają na JSON, a w przeciwnym razie traktowane jako ciągi znaków.

### `omnitron env <app>` {#omnitron-env-app}

Wyświetla rozwiązane zmienne środowiskowe aplikacji (po scaleniu nadpisań projektu, stosu i samej aplikacji), domyślnie maskując wartości sekretów. Obsługuje `--json`.

| Opcja | Działanie |
| ----- | --------- |
| `--reveal` | Pokazuje wartości sekretów w postaci jawnej (tylko `admin`; wywołuje `OmnitronDaemon.revealEnv` i zapisuje wpis w dzienniku audytu) |

## Zdalne demony {#remote-daemons}

Stosuj te same [kontrole ról i procesów](#check-a-running-node) dla węzłów lokalnych i zdalnych.

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Rejestruje zdalny węzeł (domyślny port `9700`) |
| `omnitron remote remove <alias>` | Usuwa węzeł z rejestru |
| `omnitron remote list` | Wyświetla listę węzłów zdalnych ujętych w rejestrze |
| `omnitron remote status <alias\|uuid> [--health]` | Sprawdza uruchomione role, obserwacje właściciela i procesy aplikacji według aliasu lub dokładnego identyfikatora UUID węzła w rejestrze (podaj `--health`, aby uwzględnić bieżący stan demona/aplikacji wraz z ograniczonymi kodami błędów) |

## Operacje na flocie {#fleet-operations}

Agregują dane ze wszystkich węzłów zdalnych (oraz lokalnego demona).

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron fleet status` | Status całej floty |
| `omnitron fleet health` | Stan zdrowia całej floty |
| `omnitron fleet metrics` | Zagregowane metryki z całej floty |
| `omnitron fleet list` | Wyświetla członków floty wraz ze świeżością sygnału heartbeat i aktywnymi rewizjami wstrzymania rozmieszczania |
| `omnitron fleet drain <member-id> [--apply]` | Podgląd (domyślnie) lub nałożenie wstrzymania rozmieszczania na konkretny punkt końcowy; działające procesy pozostają uruchomione |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Podgląd lub usunięcie wstrzymania rozmieszczania, gdy członek floty ma świeży sygnał heartbeat (`<= 30s`) i pasującą rewizję |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Podgląd lub usunięcie wstrzymania rozmieszczania dla członka w trybie offline oraz oznaczenie go jako offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Weryfikuje wcześniej opublikowaną lokalną pulę zasobów statycznych względem przypiętych bajtów żądania i potwierdzenia |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Obserwuje bezpośrednie przejście systemu Linux i zapisany podgląd rozruchu wycofania bez zatrzymywania obciążeń |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Steruje lub sprawdza przejście systemu Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` wymaga `--review <sha256>` z zaakceptowanego skrótu potwierdzenia `runtime update status --journal` na hoście w celu uzgodnienia niezależnie zakończonej instalacji bezpośredniej na nieuruchomionym dotąd planie w schemacie 5 |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Pieczętuje niepotwierdzone bezpośrednie przygotowanie systemu Linux przez niezależnego zweryfikowanego operatora bez uruchamiania podmiany |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Kończy lub sprawdza nierozstrzygniętą instalację pasywnego odbiornika przy użyciu niezależnego zainstalowanego inspektora |
| `omnitron fleet rollout user-enrollment <file>` | Przeprowadza inspekcję tylko do odczytu dołączonego menedżera użytkownika systemu Linux przed utworzeniem `userDeploymentPolicy` |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Umieszcza lub sprawdza zweryfikowane archiwum operatora menedżera użytkownika systemu Linux bez jego aktywacji |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Obserwuje menedżer użytkownika systemu Linux ujęty w rejestrze i zwraca plan do oddzielnego zatwierdzenia |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Dostarcza zweryfikowany plan menedżera użytkownika właściwemu odbiorcy w rejestrze bez jego stosowania |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Wykonuje jednorazowo (`execute`) lub obserwuje (`observe`) dokładnie zatwierdzone polecenie menedżera użytkownika |

Dla systemu Linux ujętego w rejestrze postępuj zgodnie z sekcją [dostarczanie i przejście](./cluster.md#linux-system-delivery).
Dla zasobów aplikacji zobacz [przygotowanie i publikację bramy](./releases.md#prepare-gateway).

## Klaster (wybór lidera) {#cluster-leader-election}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron cluster status` | Potwierdzony organ, powód, świeżość dzierżawy, epoka oraz operacje odgrodzone dla odbiorcy. Obsługuje `--json` |
| `omnitron cluster step-down` | Zwalnia bieżącą dzierżawę jako administrator |

Operacje klastrowe wymagają ustawienia `cluster.enabled: true` w konfiguracji demona.

## Sekrety (szyfrowane w spoczynku) {#secrets-encrypted-at-rest}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron secret set <key>` | Zapisz sekret przy użyciu ukrytego wejścia terminala lub stdin |
| `omnitron secret set <key> --stdin` | Jawne wejście stdin na potrzeby automatyzacji |
| `omnitron secret get <key>` | Odczytaj odszyfrowany sekret |
| `omnitron secret list` | Wyświetl listę wszystkich kluczy (wartości pozostają ukryte) |
| `omnitron secret delete <key>` | Usuń sekret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Atomowo zmaterializuj lub zrotuj plik `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` wewnątrz katalogu `0700`) na podstawie jednego sekretu JSON ze skarbca `{ "user", "password" }` dla [ograniczonych testów kondycji JSON-RPC](./infrastructure.md#bounded-jsonrpc-probes) |

Polecenie `secret sync-probe-netrc` łączy się z wybranym aktywnym kontrolerem
lokalnym, wykonuje pojedynczy odczyt ze skarbca, waliduje parametr `<name>`
(`^[a-z0-9][a-z0-9_-]{0,62}$`) oraz drukowalne tokeny danych uwierzytelniających
ASCII (odrzucając znaki `"`, `#`, `\` oraz `:` w polu `user`), serializuje
współbieżnych zapisujących za pomocą katalogu roboczego `.{name}.pending` o
uprawnieniach `0700`, wywołuje `fsync` na pliku i katalogu nadrzędnym, a
następnie atomowo zmienia nazwę na docelowy plik `health.netrc`. Odrzuca
dowiązania symboliczne, dowiązania twarde, niezarządzane pliki, nieprawidłowe
uprawnienia/UID-y lub rozmiar przekraczający 4096 bajtów; przerwany zapis
pozostawia katalog `.{name}.pending`, blokując kolejne synchronizacje, dopóki
operator nie zweryfikuje zakończenia procesu i nie wyczyści katalogu roboczego.
Zamontuj katalog nadrzędny w kontenerze w trybie tylko do odczytu zamiast
bezpośredniego bindowania samego pliku.

Demon przechowuje zaszyfrowaną kopertę w swoim magazynie stanu SQLite;
dotychczasowy plik `~/.omnitron/secrets.enc` pełni rolę starszego źródła
migracji. Działający demon jest wyłącznym właścicielem zapisów do skarbca.
Odrzucony zapis RPC nigdy nie przechodzi awaryjnie do modyfikacji jego plików.

Pomiń wartość, aby wprowadzić ją w terminalu bez wyświetlania znaków, albo
przekaż ją z bezpiecznego źródła przez stdin. Dane wejściowe są ograniczone do
64 KiB; jeden końcowy znak LF lub CRLF jest usuwany. Puste wejście oraz
konfliktujące źródła pozycyjne/`--stdin` są odrzucane. Wartości podawane
pozycyjnie zachowują zgodność, ale emitują ostrzeżenie, ponieważ historia
powłoki oraz argumenty procesu mogą je ujawnić. Polecenie `secret get` celowo
wypisuje wartość; używaj go wyłącznie wtedy, gdy takie wyjście jest zamierzone.

Przechowuj referencje w konfiguracji projektu, na przykład
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referencje
ograniczają to, która aplikacja otrzyma daną wartość. Nie umieszczaj danych
uwierzytelniających w plikach źródłowych, paczkach frontendowych ani argumentach
poleceń. Szyfrowanie w spoczynku nie zwalnia z konieczności ochrony hasła
skarbca, kopii zapasowych stanu oraz konta na hoście.

Zdalne wdrożenie przesyła rozwiązaną konfigurację oraz środowisko migracji przez
kanał SSH stdin narzędzia Xec zamiast osadzania danych uwierzytelniających w
argumentach poleceń. Istniejąca dzierżawa wdrożeniowa nadal odgradza te
operacje. Konfiguracja węzła jest materializowana w prywatnych plikach (0600),
dzięki czemu aplikacje mogą uruchamiać się ponownie niezależnie od kontrolera;
administrator tego hosta może ją odczytać. Wyjście migracji korzysta ze
wspólnego redaktora diagnostycznego, jednak aplikacje nadal muszą unikać
samodzielnego wypisywania wartości sekretów. Nieudane lub przerwane migracje nie
są automatycznie ponawiane: sprawdź ich rejestr przed podjęciem decyzji o
ponownym uruchomieniu.

## Wdrażanie {#deployment}

### Wdrażanie projektu — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` wykonuje albo zgłoszony jednoetapowy potok
wdrożeniowy (weryfikowany względem `OMNITRON_DEPLOYMENT_TARGET` — zobacz
[Weryfikacja potwierdzenia wdrożenia](./releases.md#deployment-target)), albo
natywną, zrecenzowaną podmianę niezmiennego wydania:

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

Możesz także wdrożyć lub cofnąć zbudowane wydanie bezpośrednio za pomocą
`omnitron stack start <project> <stack> --release <id>`. Powrót do poprzedniego
wydania korzysta z tego samego zrecenzowanego przepływu pracy z poprzednim
identyfikatorem. W przypadku stosu lokalnego zobacz
[Przypinanie stosu lokalnego](./releases.md#pin-a-local-stack).

`omnitron deploy app` oraz `omnitron rollback` to zachowane odmowy wykonania:
kończą działanie niezerowym kodem wyjścia bez wprowadzania zmian w aplikacjach,
ponieważ ich dawna ścieżka dla pojedynczej aplikacji nie potrafiła ani
zainstalować żądanej wersji, ani przywrócić wcześniejszego artefaktu.
Odpowiadające im mutacje RPC również odmawiają wykonania przed zmianami w bazie
danych lub procesach.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Zbuduj artefakt aplikacji bez jego wysyłania ani uruchamiania. Aby zbudować
wydanie z commitami źródłowymi, manifestami i bramkami, użyj polecenia
`omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Wyświetl adresy onion usług ukrytych sieci Tor dla każdego kontenera Tor na tej
maszynie albo zawęź wynik do pojedynczego `[project]` i `[stack]`. Obsługuje
globalną flagę `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktura {#infrastructure}

Zarządzaj kontenerami infrastruktury (Postgres / Redis / MinIO / własnymi)
udostępnianymi zgodnie z konfiguracją `omnitronConfig.infrastructure` każdej
aplikacji.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron infra up` | Udostępnij i uruchom wszystkie usługi infrastrukturalne |
| `omnitron infra down` | Usuń kontenery należące do bieżącej konfiguracji samodzielnej i zachowaj ich wolumeny. Starsza opcja `--volumes` jest odrzucana. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Sprawdź bieżący host albo odnajdź stos w rejestrze i wyświetl jego lokalne kontenery lub zdalne obserwacje dla poszczególnych węzłów. [Odczytywanie inwentarza](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Wyświetl logi dla jednej lub wszystkich usług infrastrukturalnych |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwórz powłokę PostgreSQL stosu lokalnego lub wykonaj jednorazowo zapytanie SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwórz powłokę Redis stosu lokalnego lub wykonaj polecenie Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Z flagą `--stack`: przejrzyj (`--dry-run`), wykonaj (`--review` + `--request-id` po zatrzymaniu aplikacji z opcją `--keep-infrastructure`) lub sprawdź (`--status`) migracje za pośrednictwem właściciela stosu w rejestrze (`OmnitronProject`); dodaj `--release <id> --ledger <file>` dla przygotowanych lokalnych migracji wydania z oddzielnymi rejestrami dla każdego programu. Bez `--stack` w samodzielnym ekosystemie uruchom skrypty `pnpm run migrate` przestrzeni roboczej w kolejności zależności. Zobacz [Migracje baz danych](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Odtwórz posiadane kontenery z użyciem ich istniejących wolumenów. |

Bezpośrednie mutacje infrastruktury wymagają instalacji samodzielnej. W przypadku projektów deklarujących nazwane stosy użyj cyklu życia projektu i stosu do udostępniania lub usuwania kontenerów. Dołączony węzeł wymaga przyjęcia za pośrednictwem protokołu cyklu życia klastra. Bezpośrednie operacje na kontenerach weryfikują własność i przed usunięciem używają zaobserwowanego identyfikatora Docker ID.

## Potoki (automatyzacja Xec) {#pipelines-xec-automation}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron pipeline check <file>` | Zweryfikuj definicję JSON oraz jej graf zależności w trybie offline |
| `omnitron pipeline list` | Wyświetl listę wszystkich potoków |
| `omnitron pipeline show <id>` | Sprawdź jedną definicję oraz jej bieżącą rewizję |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Utwórz definicję JSON albo zastąp jej zrecenzowaną rewizję bez nadpisywania współbieżnych zmian |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Utrwal stabilne zrecenzowane żądanie bez jego wykonywania |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Przejmij i uruchom przygotowane żądanie jednokrotnie |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Kontynuuj od zrecenzowanego punktu kontrolnego bez ponownego odtwarzania ukończonej pracy |
| `omnitron pipeline reconcile <runId>` | Sprawdź zdalne potwierdzenia uruchomienia bez zlecania nowej pracy |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Odczytaj bieżącą rewizję i prześlij ją do wykonania |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Sprawdź kroki, próby, status, zachowane wyjście oraz opcjonalną weryfikację potwierdzenia powłoki |
| `omnitron pipeline cancel <runId>` | Zażądaj anulowania i poczekaj na posiadane wykonanie |

Wszystkie metody RPC potoków wymagają roli `admin`. Parametry są danymi, a nie podstawieniami kodu źródłowego. Nieudane, anulowane i przerwane uruchomienia zwracają niezerowy kod wyjścia polecenia statusu. Zobacz [Automatyzacja Xec](./automation.md), aby poznać definicje, limity oraz sposób odzyskiwania po awarii.

## Kopie zapasowe {#backups}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron backup create [database]` | Wykonuje kopię zapasową jednej bazy danych albo, bez argumentu, każdej lokalnie aprowizowanej bazy danych stosu |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Zapisuje bieżącą zawartość obiektów jednego zasobnika |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Zapisuje tożsamość onion jednego stosu |
| `omnitron backup full` | Przetwarza bazy danych stosów, zadeklarowane zasobniki MinIO, klucze Tor oraz stan demona na tym hoście |
| `omnitron backup list` | Wyświetla listę kopii zapasowych wraz z ich identyfikatorem, stosem, celem i zasobnikiem |
| `omnitron backup restore <id>` | Przywraca kopię do zapisanego źródła |
| `omnitron backup schedule <target> <cron>` | Planuje harmonogram dla jednej bazy danych, `all` baz danych lub pełnego przebiegu (`full`) |
| `omnitron backup schedules` | Wyświetla skonfigurowane harmonogramy, ich ostatni wynik oraz następne uruchomienie |
| `omnitron backup unschedule <target>` | Usuwa harmonogram |

Aby pominąć jedną lokalną bazę danych w cyklicznym przebiegu `all` lub `full`, skonfiguruj
[wykluczenie bazy danych z harmonogramu](./configuration.md#scheduled-database-exclusions)
na demonie, do którego należy jej harmonogram. Polecenie `omnitron backup schedules` wskazuje
bazy danych dostępne wyłącznie do ręcznego tworzenia kopii zapasowych. Jego wyjście JSON zawiera wczytane
ustawienie `scheduledDatabaseExclusions` oraz pole `excludedDatabases` dla każdego przebiegu. Ręczne wywołanie
`omnitron backup create catalog/dev/cache` nadal wykonuje kopię wybranej bazy danych.

W przypadku kopii zapasowych zasobów należy jawnie podać projekt i stos. Infrastruktura utrzymywana
podczas gdy procesy zapisujące aplikacji są zatrzymane pozostaje adresowalna. Demon weryfikuje
własność kontenera i używa jego niezmiennego identyfikatora. Indeks archiwów zapisuje
projekt, stos oraz zasobnik; operacja przywracania odrzuca niedostępne źródło zamiast
wybierać inny stos. Starsze archiwa bez metadanych pochodzenia wymagają dokładnie
jednego kwalifikującego się lokalnego celu. Starsze archiwa obiektów odwołują się do zasobnika `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Tworzenie oraz przywracanie kopii wymaga uprawnień administratora. Klienci CLI i Console współdzielą
kontrakt Netron `OmnitronBackups`; funkcja `createArtifactBackup` przyjmuje
`{ project, stack, kind: 'storage-objects', bucket }` lub
`{ project, stack, kind: 'tor-keys' }`.

Przebieg `full` raportuje każdy cel niezależnie, w tym wykazy niezadeklarowanych zasobników
oraz błędy. Obejmuje on zasoby aprowizowane na odbierającym demonie;
nie łączy się automatycznie ze zdalnymi demonami. Wykaz zasobników MinIO pochodzi
z zadeklarowanej listy `buckets` danego stosu. Jawne przechwytywanie artefaktu może wskazać inny
zasobnik w tej samej aprowizowanej usłudze.

Zawartość obiektów jest przesyłana strumieniowo przez współdzielony potok kopii zapasowych z ograniczoną współbieżnością.
Każda operacja posiada prywatny katalog poświadczeń; poświadczenia nie pojawiają się w
argumentach poleceń na hoście. Migawka jest publikowana dopiero po zakończeniu transferu i walidacji
archiwum. Zmiany wykazu w trakcie kopiowania, nieobsługiwane nazwy obiektów oraz nazwy
kolidujące na przenośnym systemie plików powodują jawny błąd.

Te archiwa obiektów zachowują bieżące bajty, a nie historię wersji S3, polityki,
metadane obiektów czy tagi. Pełny przebieg nie jest atomową migawką obejmującą wszystkie usługi.
Gdy wymagana jest spójność na poziomie aplikacji, wstrzymaj procesy zapisujące. Przywracanie nadpisuje
zarchiwizowane klucze, pozostawia pozostałe klucze nienaruszone i wymaga istniejącego zasobnika. Jeśli przywracanie
zostanie przerwane, uzgodnij stan miejsca docelowego przed wznowieniem procesów zapisujących.

Zrzuty baz danych korzystają z prywatnego pliku przejściowego oraz jednego limitu czasu dla procesu lokalnego,
kompresji, zapisów do pliku i publikacji. Domyślny budżet czasowy transferu bazy danych wynosi
30 minut na zrzut lub przywracanie. Konfiguruje się go na każdym demonie zgodnie z opisem w sekcji
[polityka kopii zapasowych baz danych](./configuration.md#database-backup-policy). Plik docelowy
jest tworzony na wyłączność; istniejący plik nigdy nie jest nadpisywany. Zawartość pliku oraz
katalog nadrzędny są synchronizowane przed potwierdzeniem pomyślnej publikacji. Jeśli publikacja
lub indeksowanie nie może zostać potwierdzone, kompletny plik docelowy zostaje zachowany, a komunikat błędu
wskazuje ten plik oraz niepewny stan operacji. Sprawdź tę ścieżkę oraz indeks kopii zapasowych przed
powtórzeniem operacji.

Historyczne rekordy `.meta.json` są usuwane dopiero wtedy, gdy indeks SQLite trwale
potwierdzi tę samą tożsamość i metadane. Błąd bazy danych, konfliktujący rekord lub
niepowodzenie usunięcia pliku zachowują plik źródłowy do późniejszej ponownej próby. Chroni to indeks,
ale nie weryfikuje, czy dane archiwum pozwoli przywrócić dane aplikacji.

Nieudane żądania, częściowe przechwycenie oraz pusty przebieg przechwytywania zwracają niezerowy
kod wyjścia CLI. Operacje przywracania oraz modyfikacje harmonogramów wymagają jawnego potwierdzenia.
Polecenia odczytu odróżniają brak danych diagnostycznych od pustego indeksu i nadal
pokazują nieobjęte stosy, gdy nie istnieją żadne kopie zapasowe ani harmonogramy. Poprzednio nieudany
przebieg z harmonogramu pozostaje ostrzeżeniem w zapytaniu o status, które poza tym kończy się powodzeniem.

Polecenie `omnitron backup schedules` raportuje efektywny budżet transferu bazy danych oraz
`databaseFreshness` (`source: 'postgres-index'`, dzieląc zinwentaryzowane lokalne
bazy danych PostgreSQL na `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, a także `unreachableStacks` i `inventoryIncomplete`,
zawarte również w `omnitron backup list`) obok
harmonogramów i ich ostatnich wyników; opcja `--json` zwraca te same dane diagnostyczne.
Przekroczenie budżetu czasowego oznacza nieudaną operację, nigdy udaną częściową kopię zapasową.
Przywracanie PostgreSQL ignoruje osobiste pliki startowe `psql` i zatrzymuje się na pierwszym błędzie
SQL. Ani błąd SQL, ani przekroczenie limitu czasu nie wycofują instrukcji już zastosowanych w
bazie docelowej: przywracanie nie jest pojedynczą transakcją. Pozostaw procesy zapisujące zatrzymane i
sprawdź bazę docelową przed podjęciem decyzji o ponownym przywracaniu lub odzyskaniu danych w
inny sposób.

Zakończenie działania lokalnego klienta Docker nie dowodzi, że jego polecenie wewnątrz kontenera
przestało działać. Potok zgłasza nierozstrzygnięte sprzątanie zamiast deklarować zakończenie procesu.
Budżet bazy danych ma zastosowanie do każdego zrzutu lub przywracania PostgreSQL na tym demonie;
transfery S3 oraz archiwa Tor mają osobne limity. Nadpisania dla poszczególnych baz danych ani
zweryfikowane kończenie poleceń exec wewnątrz kontenera nie są zaimplementowane.

### Inspekcja i uzgadnianie jednej operacji {#backup-operation-recovery}

**Dostępne od wersji Omnitron 0.4.13.** Polecenia te udostępniają istniejący
kontrakt operacji `OmnitronBackups`. Korzystają one z tych samych potwierdzeń co kontroler;
nie istnieje osobny rejestr zadań CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

Polecenie `omnitron backup operations` wyświetla niezakończone próby tworzenia i przywracania kopii zapasowych. Z pełnym identyfikatorem UUID
odczytuje daną próbę wraz z jej końcową historią. Inspekcja jest operacją tylko do odczytu.
Anulowanie i uzgodnienie wymagają uprawnień administratora oraz dokładnej rewizji,
która została sprawdzona. Nieaktualna rewizja kończy się błędem bez pobierania nowszej i
ponawiania akcji.

`reconcile` obserwuje to samo wykonanie; nigdy nie powtarza zrzutu ani przywracania.
`cancel` zwraca się do właściciela o zatrzymanie tej próby i oczekuje na ograniczone czasowo potwierdzenie.
Pomyślne uzgodnienie może zwrócić kopię zapasową ze statusem **failed**: oznacza to potwierdzenie zatrzymania
jej wykonania, a nie utworzenie archiwum. Niezakończony lub nieznany
wynik zwraca niezerowy kod wyjścia oraz `BACKUP_OUTCOME_UNCONFIRMED`, z pełnym
potwierdzeniem w błędzie JSON. Niezweryfikowana próba zachowuje swoją blokadę zasobu. Żadne z tych poleceń nie promuje
niekompletnego archiwum ani nie wymyśla identyfikatora kontenera, gdy jego utworzenie nie zostało potwierdzone.

W backendzie zbudowanym z rewizją `982499fb` wygasły transfer bazy danych otrzymuje
kod `BACKUP_DEADLINE_EXCEEDED`. Przed podjęciem działań odczytaj jego pole `state`. Potwierdzenie `failed`
oznacza, że wykonanie się zakończyło. Potwierdzenie `unknown` oznacza, że upłynął termin
i wykonanie nadal wymaga uzgodnienia. Identyfikator UUID operacji łączy
potwierdzenie z diagnostyką demona zawierającą fazę transferu oraz rozmiar archiwum w
bajtach. We wcześniejszych kompilacjach sprawdź pasujący przebieg harmonogramu lub błąd demona,
gdy potwierdzenie zgłasza jedynie `BACKUP_FAILED`.

### Przegląd nieznanej kopii zapasowej {#backup-unknown-review}

**Dostępne od wersji Omnitron 0.4.13.** Gdy uzgodnienie po stronie wykonawcy nie może ustalić
wyniku kopii zapasowej bazy danych, administrator może użyć polecenia `omnitron backup acknowledge`,
aby zezwolić na nową kopię zapasową bez deklarowania, że poprzednia zakończyła się powodzeniem, niepowodzeniem lub została zatrzymana:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Polecenie zapisuje uwierzytelnionego aktora, powód, znacznik czasu oraz przeglądaną
rewizję w pierwotnym potwierdzeniu. Jego stan pozostaje `unknown`; brak jest
dowodu ukończenia lub zweryfikowanego archiwum. Istniejące archiwa oraz nierozstrzygnięte pliki przejściowe
pozostają nienaruszone. Stary identyfikator operacji nie może zostać uruchomiony ponownie. **Nowy** identyfikator kopii zapasowej może
zająć bazę danych, podczas gdy przywracanie i inne działania na tym zasobie pozostają zablokowane,
dopóki natywne uzgodnienie nie potwierdzi, że stare wykonanie zostało zatrzymane lub nie istnieje.
Kontroler odmawia przeglądu, dopóki nadal jest właścicielem próby lub przygotowuje
przekazanie środowiska uruchomieniowego. Polecenie `backup operations` nadal wyświetla przejrzane próby o stanie unknown.

Zerowy kod wyjścia potwierdza jedynie zatwierdzenie przeglądu. Po przerwanej
odpowiedzi sprawdź pierwotne potwierdzenie zamiast powtarzać decyzję z
nowszą rewizją. Anulowanie i uzgadnianie zachowują własne mechanizmy weryfikacji wyniku.

W przypadku kontrolera sprzed wprowadzenia tego RPC opcja `--offline` korzysta z tego samego dziennika operacji.
Wymaga ona zatrzymania wszystkich zarządzanych usług w ramach standardowego cyklu życia,
czystego wyłączenia zapisanego właściciela i natywnych dowodów stanu procesów oraz wybranego środowiska uruchomieniowego,
które obsługuje przegląd kopii zapasowych. Polecenie **nie** zatrzymuje usług samodzielnie. Przed użyciem tej ścieżki
przygotuj okno serwisowe oraz plan wycofania zmian; standardowe polecenie online
nie wymaga wyłączania usług na obsługującym je kontrolerze.

Po zapisaniu przeglądu wybór środowiska uruchomieniowego, wymiana backendu oraz odzyskiwanie
odrzucają kontroler, który nie potrafi zachować jego historii ani ograniczenia przywracania.
Wycofanie zmian musi zachować kompatybilny backend, nawet jeśli wydania aplikacji lub
właściciel wykonania powrócą do swoich poprzednich wersji. Jest to decyzja dopuszczenia,
a nie naprawa brakującego potwierdzenia wykonania.

Harmonogramy są trwałe pomiędzy restartami demona; nie uruchamiają się, gdy demon jest wyłączony.
Aktywne przechwytywanie, przywracanie oraz zaplanowana retencja blokują przekazanie backendu. Przygotowanie
wstrzymuje przyjmowanie harmonogramów, a przerwane przekazanie ponownie uzbraja utrwalone harmonogramy.

Omnitron 0.4.9 izoluje również jawne operacje `OmnitronBackups.deleteBackup`.
Usuwanie archiwum jest asynchroniczne, dzięki czemu kasowanie dużych plików nie zatrzymuje
wywołań RPC ani sygnałów heartbeat. Przywracanie i usuwanie jednego archiwum są serializowane; niezależne
archiwa pozostają niezależne. Usunięcie jest potwierdzane dopiero po skasowaniu jego plików oraz
wpisu w indeksie. W razie błędu sprawdź zgłoszony identyfikator przed ponowną próbą:
pliki mogą być już usunięte, podczas gdy indeks zachowuje informację o niedokończonym sprzątaniu.
Wyświetlanie listy nigdy nie kończy takiego usuwania niejawnie.

## Kubernetes {#kubernetes}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Wyświetla listę podów Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Skaluje wdrożenie (deployment) |

## Węzły (maszyny infrastruktury) {#nodes-infrastructure-machines}

Rejestruj maszyny fizyczne lub wirtualne do operacji na flocie oraz
zdalnych wdrożeń. W odróżnieniu od `remote daemons` — węzły są celami SSH,
na których demon może działać lub nie.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Zarejestrowane węzły i ostatnio zaobserwowana łączność. Flaga `--json` zwraca pełne identyfikatory w `data.nodes`. |
| `omnitron node add ...` | Zarejestruj węzeł (zobacz flagi poniżej) |
| `omnitron node update <id> ...` | Zaktualizuj węzeł |
| `omnitron node remove <id>` (alias `rm`) | Usuń węzeł |
| `omnitron node check [id]` | Sprawdzenie łączności (wszystkie węzły w przypadku pominięcia) |
| `omnitron node ssh-keys` | Wyświetl dostępne klucze SSH z `~/.ssh/` |
| `omnitron node reconcile <node>` | Sprawdź historyczne niezweryfikowane metryki; tylko dla administratora |
| `omnitron node alert-drill <node> [--reconnect]` | Dodaj do kolejki i zweryfikuj [oznaczony incydent testowy](./observability.md#alert-drill) z jednego przyłączonego workera. Wymaga uprawnień administratora. |

Użyj `omnitron --json node list` do automatyzacji floty. Każdy węzeł zawiera pełny identyfikator, punkty końcowe, środowisko uruchomieniowe, tagi oraz najnowszy status. Status równy null oznacza, że kontroler nie ma jeszcze żadnej obserwacji. To samo polecenie działa również ze starszymi kontrolerami.

Narzędzia przeglądarkowe i CLI interpretujące surowe wyniki sprawdzania węzłów mogą
importować `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` oraz typy
`OmnitronCheck` / `OmnitronFinding` z `@omnitron-dev/omnitron/node-check`. Klasyfikuje to
każdą obserwację jako `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
dzięki czemu przekroczenia czasu SSH lub zniekształcone wyjście nigdy nie są błędnie odczytywane jako `not-installed` ani
`not-running`.

Na potrzeby uwierzytelniania kluczem SSH rejestr węzłów przechowuje referencję do pliku lub zaszyfrowany klucz prywatny. Odczyt lub edycja węzła wyświetla **Keep stored key** dla klucza osadzonego bezpośrednio. Zmiana hosta, portu lub konta SSH węzła wymaga jawnego wyboru poświadczeń. Istniejące klucze osadzone są przenoszone do sejfu podczas uruchamiania. Jeśli sejf jest niedostępny, oryginalne poświadczenie jest zachowywane na potrzeby odzyskiwania, a kontroler zgłasza oczekującą migrację.

`node reconcile` działa w trybie tylko do odczytu, chyba że podano flagę `--restore`. Porównuje zachowane
próbki źródłowe z bazą PostgreSQL na podstawie oryginalnego znacznika czasu, wartości i znormalizowanych
etykiet. Pasujące próbki są wykorzystywane ponownie, a brakujące próbki są przywracane w ramach trwałej
transakcji zapisu Titan. Źródło akceptuje potwierdzenie dopiero po zatwierdzeniu tej transakcji.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` przyjmuje domyślnie `1` i akceptuje zakres `1..2000`; strona zawiera maksymalnie 256 wpisów
i 2 MiB danych. Wyjście JSON zawiera liczniki, nierozwiązane wiersze źródłowe oraz obiekt `continuation`.
Wznawiaj jego pola `after`, `through` i `epoch` za pomocą `--after`, `--through` oraz
`--epoch`. Po nieudanym potwierdzeniu ponów próbę z tym samym kursorem. Powtórzenie
zakończonej naprawy nie tworzy nowych próbek.

Źródło musi obsługiwać protokół uzgadniania. Starszy węzeł bez
niezweryfikowanych wpisów odpowiada operacją bez efektu (no-op). Dla starszego węzła z lukami przygotuj
zgodną aktualizację lub zweryfikowanego workera konserwacyjnego; polecenie nie wykonuje
po cichu kodu przez SSH. Zobacz [uzgadnianie historyczne](./cluster.md#reconcile-historical-metric-receipts).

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

Z flagą `--ssh-secret-stdin` interaktywny terminal wyświetla maskowany monit: **Enter**
zatwierdza hasło lub hasło do klucza, a **Ctrl+C** anuluje operację bez modyfikacji węzła.
Potok jest czytany do EOF; jeden końcowy znak LF/CRLF jest usuwany, natomiast spacje są zachowywane.
Rozmiar wejścia jest ograniczony do 64 KiB. Sekrety nigdy nie są przekazywane jako argumenty wiersza poleceń.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

W `node update` sekret dotyczy przypisanej węzłowi metody uwierzytelniania, chyba że
`--ssh-auth` jawnie ją zmienia. Dzięki temu istniejący węzeł uwierzytelniany kluczem otrzymuje
hasło do klucza bez konieczności powtarzania `--ssh-auth key`.

## Webapp (interfejs Console) {#webapp-console-ui}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron webapp build` | Zbuduj pakiet React + Vite |
| `omnitron webapp start [-f]` | Uruchom Console i włącz autostart; `-f, --force` jawnie zastępuje kontener należący do tej instancji |
| `omnitron webapp stop` | Zatrzymaj Console tej instancji i wyłącz autostart |
| `omnitron webapp status` | Odczytaj stan kontenera i opublikowany adres |
| `omnitron webapp open` | Otwórz Console, uruchamiając go tymczasowo w razie potrzeby bez zmiany ustawienia autostartu |

Omnitron 0.4.13 zapewnia jeden cykl życia Console dla CLI i demona. Polecenie start korzysta
z lokalnego gniazda administratora obsługującego demona oraz jego skonfigurowanych portów i
polityki publikacji. Polecenia status i stop sprawdzają Dockera niezależnie, więc awaria
backendu nie uniemożliwia zatrzymania jego Console. Aktywna, zweryfikowana aktualizacja środowiska uruchomieniowego
rezerwuje zmiany w Console, dopóki jej potwierdzenie nie osiągnie stanu końcowego.
Te lokalne operacje cyklu życia wykorzystują natywne blokady systemu macOS/Linux.

Wszystkie pięć poleceń obsługuje globalną flagę `--json`. Wyjście budowania zawiera `distPath` i
`durationMs`; wyjście podprocesu budującego jest przechwytywane. Polecenie start raportuje zaobserwowane
`running`, `healthy`, `port`, `url` oraz `autoStart`; stop raportuje `stopped` i
`autoStart`. Wartość null dla `autoStart` oznacza, że nie istniała zapisana konfiguracja demona do
zaktualizowania. Polecenie open oczekuje na program uruchamiający przeglądarkę systemową i raportuje `browserOpened`
oraz informację, czy najpierw uruchomiło Console.

Błędy cyklu życia rozróżniają `outcome: "not-started"` (na przykład gdy brakuje
demona), `"unknown"` (operacja na kontenerze nie powiodła się i mogła wprowadzić częściowe
zmiany) oraz `"applied"` (akcja Console zakończyła się pomyślnie, ale kolejny krok,
taki jak otwarcie przeglądarki systemowej, nie powiódł się). Wynik applied
nie oznacza wycofania zmian. Przed ponowną próbą sprawdź `omnitron --json webapp status`.


## Baza wiedzy (MCP) {#knowledge-base-mcp}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron kb mcp` | Uruchom serwer stdio MCP dla asystentów AI |
| `omnitron kb index [--full]` | Przeindeksuj bazę wiedzy (`--watch` jest akceptowane przez parser w `v0.4.48`, ale wykonuje jednorazową reindeksację i kończy działanie) |
| `omnitron kb status` | Kondycja i statystyki indeksu bazy wiedzy |
| `omnitron kb query <question>` | Przetestuj zapytanie w bazie wiedzy |

## Kody wyjścia {#exit-codes}

| Kod | Znaczenie |
| ---- | ------- |
| `0`  | Powodzenie |
| `1`  | Błąd ogólny (demon nieosiągalny, błąd autoryzacji/RPC, błąd konfiguracji, niespełniona bramka lub bloker) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, niezgodność sumy kontrolnej w `migrate verify`, niedostępny `OmnitronCluster` w `cluster status` lub niekompletne dane w `stack diagnose` / `release status` |
| `130` | Przerwano kombinacją `Ctrl+C` (`SIGINT`) |

W połączeniu z wyjściem `--json` wystarcza to do sterowania dowolnym potokiem CI lub
agenta.

## Wskazówki {#tips}

- **`omnitron --json status | jq ...`** — przekieruj wyjście do jq, aby przeprowadzać dowolne
  sprawdzenia w skryptach.
- **`omnitron logs my-app -f --grep error`** — zawęź śledzenie logów na żywo do
  konkretnego wzorca.
- **`omnitron exec my-app users findById '"u_42"'`** — zwróć uwagę na
  ciąg znaków JSON w cudzysłowie jako argument.
- **`omnitron status` przed `up`** — sprawdzenie, co już działa,
  zapobiega przypadkowemu podwójnemu uruchomieniu.
- **`omnitron --json`** w przepływach pracy agentów — nigdy nie parsuj
  stylizowanego wyjścia; nie jest ono stabilne.

## Wydania {#releases}

`omnitron release` buduje i weryfikuje artefakty z commitów projektu oraz środowiska
uruchomieniowego. Zobacz [Wydania i weryfikacja](./releases.md), aby poznać polecenia budowania, atestacji,
transferu w magazynie artefaktów oraz retencji.

Użyj `omnitron release status <project>`, aby zobaczyć bieżące stany stosów, osiągalność
węzłów i liczby aplikacji obok ich ostatnich zapisanych wdrożeń.
Flaga `--json` zawiera te same dowody. Kod wyjścia `2` sygnalizuje niekompletną odpowiedź,
w tym niezgłoszoną tożsamość bieżącego wydania; nie wolno go traktować jako
„nic nie jest wdrożone”. `release list` i `show` opisują artefakty kontrolera
oraz historię audytu, a nie stanowią potwierdzenia, że te artefakty aktualnie działają.

`omnitron release status <project> --inspect-installed` dodaje jawną inspekcję tylko do odczytu
zachowanych archiwów każdego stosu, modułu startowego (bootstrap) oraz zgłoszonej kompilacji
frameworka. Nie powoduje restartu aplikacji ani nie zmienia ich dowodów uruchomienia. Skrót
SHA-256 archiwum i liczba bajtów identyfikują każde pasujące wydanie z katalogu; modyfikacje,
niejednoznaczne dopasowania oraz niedostępne backendy węzłów pozostają widoczne. JSON przechowuje te
wyniki w `installed`, oddzielnie od zweryfikowanych potwierdzeń uruchomienia i historii audytu.
Pasujący bootstrap jest sprawdzeniem częściowym, a nie dowodem na całość zainstalowanego lub załadowanego kodu.
Operacja jest dostępna dla ról z dostępem do podglądu i podlega limitom węzłów, archiwów oraz czasu.

## Dodatkowe polecenia operacyjne {#additional-operational-commands}

| Polecenie | Zachowanie i ważne opcje |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uruchamia narzędzie kont projektu na zdalnym stosie. `--username` tworzy konto i zapisuje wygenerowane dla niego hasło w skarbcu; `--show` i `--census` służą do jego inspekcji. `--remove` wymaga identyfikatora konta. Projekt dostarcza swój model ról oraz implementację narzędzia. |
| `omnitron stack maintenance <project> <stack> [action]` | Domyślnie odpytuje bezpośrednio blokadę konserwacyjną bramy (rozróżniając błędy transportu, kanału danych, poleceń oraz JSON bez odczytywania zmiennych środowiskowych kontenera). `on --minutes 15` ustawia blokadę ograniczoną czasowo, a `off` ją zwalnia (oddzielając zatrzymane bramy od nieudanych inspekcji kontenerów). Przekaż `--user-hold <hex>` wraz z `--json` (zabraniając użycia `--minutes`, przypisane ściśle do wybranego zdalnego wydania stosu oraz zapisanego odbiorcy) dla zweryfikowanych akcji konserwacji par użytkowników: `review`, `hold`, `verify` i `release`. |
| `omnitron remote restart <alias> <app>` | Restartuje wskazaną aplikację na zdalnym demonie dodanym do rejestru. |
| `omnitron fleet rollout import <runtimes...>` | Przyjmuje zapieczętowane kompilacje dla systemu Linux na koncie kontrolera. Identyczne importy ponownie wykorzystują niezmienny wpis w katalogu. |
| `omnitron fleet rollout builds` | Wyświetla listę commitów w katalogu, architektur, wersji Node oraz skrótów (digest). Obsługuje `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Zapisuje partię i rozpoczyna kwalifikację. `--stage` dystrybuuje pasujące kompilacje z katalogu. `--apply` wysyła plan po zakwalifikowaniu wszystkich węzłów. `--wait` śledzi kwalifikację lub aktywację. Użyj `--request-id <uuid>`, aby wysłać żądanie idempotentnie. |
| `omnitron fleet rollout apply <id>` | Rozpoczyna zweryfikowaną, nadzorowaną aktualizację backendu w zaplanowanej kolejności. |
| `omnitron fleet rollout status [id]` | Odczytuje zapisany plan (w tym `Selection revision at preflight <N>` / `preflightSelectionRevision`) oraz wynik dla każdego serwera. Użyj `--wait`, aby śledzić postęp. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Weryfikuje niepewny wynik względem bieżących dowodów z węzła (użyj `--superseded-by` podczas uzgadniania z nowszym zapieczętowanym commitem). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | Polecenia dostarczania systemu Linux dla zapisanych węzłów, przyjmowania i kończenia pracy odbiornika, pieczętowania przygotowania oraz pasywnego odzyskiwania po barierze etapu (stage-fence). Zobacz [Dostarczanie systemu Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Polecenia menedżera użytkowników Linux do zapisywania tylko do odczytu, dostarczania par, powiązania z planem oraz jednorazowego przekazania rezydenta. Zobacz [Dostarczanie systemu Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Zachowuje niezmienne pule zasobów statycznych między wydaniami na zdalnym węźle lub lokalnie (`--local`). Zobacz [Niezmienne pule zasobów statycznych](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokalny przepływ pracy kustosza przez gniazdo Unix do dwustronnego zatwierdzania Ed25519 + X25519 starszych powiązań infrastruktury. Zobacz [Zachowane powiązania infrastruktury](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Sprawdza lokalnie zainstalowane narzędzia CLI dostawców Agent Studio oraz gotowość adapterów. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Łączy lokalny adapter subskrypcji z przestrzenią roboczą projektu lub pokojem planowania. Zobacz [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Buduje i instaluje Omnitron na węzłach dodanych do rejestru. Zacznij od `--dry-run`; `--keep` określa liczbę zachowywanych wersji. Nieczyste drzewo robocze wymaga `--allow-dirty`. |
| `omnitron secret generate <key>` | Generuje sekret w skarbcu bez wypisywania jego wartości. `--bytes` przyjmuje wartości 16–1024 (domyślnie 32); `--encoding` akceptuje base64, base64url lub hex. |
| `omnitron secret copy <from> <to>` | Kopiuje wartość między kluczami w skarbcu bez jej wypisywania. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generuje powiązane hasło RPC oraz wartość uwierzytelniania bitcoind. Wymaga `--user-key` oraz `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Sprawdza usługi zdalnego hosta bez ich modyfikowania. Opcjonalne powtarzalne selektory: `--unit`, `--path`, `--snap`, `--config`. Klucze konfiguracyjne zawierające poświadczenia są odrzucane. |
| `omnitron audit` | Wyświetla zmiany w płaszczyźnie sterowania, od najnowszych. Filtruj za pomocą `--action`, `--resource`, `--actor` i `--before`. Kontynuuj stronicowanie za pomocą `--before-id <entry-id>`; nie łącz obu opcji kursora. `--limit` przyjmuje wartości 1–500 (domyślnie 50). |

Tryby czyszczenia kont należą do narzędzia projektu: `--leftovers` wykonuje
inwentaryzację, `--leftovers rehearse` symuluje usunięcie w wycofywanych transakcjach,
a `--leftovers apply` zleca trwałe usunięcie. Sprawdź wynik inwentaryzacji oraz
politykę projektu przed zastosowaniem czyszczenia.

Potwierdzenia planów floty ujawniają pole `backupOperations` każdego celu. CLI i Console
pokazują ich identyfikatory, rewizje oraz zasoby przed zastosowaniem planu. Ukończone
archiwa pozostają dostępne. Zakończona próba nie wymaga anulowania; zmienione lub
nowe aktywne próby wymagają ponownej weryfikacji. Automatyczne wycofanie nie ma uprawnień
do anulowania kopii zapasowych rozpoczętych po zaplanowaniu.

## Odzyskiwanie floty i ruch przychodzący hosta {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` prosi wybrany węzeł o odzyskanie
aktywacji pakietu na podstawie jej potwierdzenia. Użyj potwierdzenia wygenerowanego przez odpowiednią
operację; odzyskiwanie nie jest nowym wydaniem ani poleceniem do wdrażania dowolnych plików.

`omnitron infra ingress` zarządza ruchem przychodzącym należącym do hosta niezależnie od stosów
aplikacji. Operacje sterowane manifestem wykorzystują `expectedGeneration` do weryfikacji
compare-and-swap, dzięki czemu nieaktualny plan nie może nadpisać nowszego stanu właściciela:

- `omnitron --json infra ingress configure <host.json>` — jednorazowa niezmienna konfiguracja proxy hosta
- `omnitron --json infra ingress status` — odczyt skonfigurowanych i zaobserwowanych generacji, `ownerRevisions` oraz `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — kontrola dopuszczenia tylko do odczytu (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — niezmienne przygotowanie (staging) + rzeczywiste uruchomienie `nginx -t` (`nativeConfigValidated: true`, zwraca `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — atomowa publikacja dowiązania symbolicznego + potwierdzenie przez loopback (obsługuje `preparedOwnerRevision` oraz początkowe przejęcie starszego systemu `takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — usunięcie jednego właściciela `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — wycofanie jednego właściciela z użyciem `fromGeneration`, `expectedGeneration` i `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — wycofanie początkowego przekazania starszego źródła o sekwencji 1 przed dołączeniem kolejnego najemcy
- `omnitron --json infra ingress recover` — uzgodnienie przerwanej publikacji lub dziennika przejęcia

Zobacz [Publiczny ruch przychodzący należący do hosta](./infrastructure.md#host-owned-public-ingress), aby poznać schematy manifestów oraz wymagania wstępne przejęcia.

Na potrzeby kontrolowanego okna konserwacyjnego zachowaj domeny, TLS oraz
zarezerwowane porty właściciela i użyj `[{ "path": "/", "deny": 503 }]` dla lokalizacji każdej trasy.
Zweryfikuj i zastosuj zmiany przed modyfikacją usług lub montowań statycznych. HTTPS zwraca
`503`, `Retry-After: 60` i `Cache-Control: no-store`; pozostali właściciele zachowują swoje
trasy. Zachowaj poprzednią generację oraz rewizję właściciela z okna konserwacyjnego na potrzeby
`infra ingress restore`. Otwórz ruch dopiero po pomyślnym przejściu prywatnych testów gotowości.
Przywrócenie ruchu przychodzącego zmienia routing, a nie procesy czy dane aplikacji. Tryb konserwacji
utrzymuje się pomiędzy restartami demona aż do jawnej publikacji lub przywrócenia.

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

Zobacz [Dostęp do Console](./access.md), aby dowiedzieć się więcej o wprowadzaniu haseł, stronicowaniu kont i atomowych zmianach ról. Zobacz [Przestrzeń robocza SSH](./terminal.md), aby poznać szczegóły dotyczące niezależnie weryfikowanych odcisków hostów, własności sesji oraz rozłączania za pomocą `Ctrl+]`.

| Polecenie | Wynik |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Podpisuje zweryfikowane zgłoszenie na hoście uruchomieniowym offline. Podaj `--key-file` i `--output`, aby zapisać publiczne podpisane zgłoszenie. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Efektywne uprawnienia RPC z działającego demona |
| `omnitron access users` | Bezpieczny katalog kont z kursorem kontynuacji |
| `omnitron access create` | Tworzy konto z hasłem odczytanym z ukrytego wiersza poleceń lub ze standardowego wejścia (stdin) |
| `omnitron access role` | Zmiana roli metodą compare-and-swap oraz unieważnienie sesji |
| `omnitron access revoke` | Unieważnia sesje konta |
| `omnitron node ssh-key` | Sprawdza lub jawnie ufa odciskowi klucza hosta |
| `omnitron node ssh` | Interaktywna powłoka za pośrednictwem Xec |
| `omnitron terminal list` | Wyświetla listę sesji należących do wywołującego |
| `omnitron terminal close` | Zamyka własny terminal |

## Przestrzeń robocza plików {#file-workspace}

`omnitron files` współdzieli audytowaną usługę plików z Console. Dostępne polecenia to `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` oraz `upload-abort`. Wszystkie obsługują `--json`; sprawdzane mutacje wykorzystują zaobserwowaną wartość `--version`. Dla pojedynczego katalogu polecenie `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` jawnie wybiera plik archiwum lub odtwarzany folder; `archive-formats --node <source> --to-node <destination>` bada parę węzłów. Zobacz [Przestrzeń robocza plików](./files.md), aby poznać flagi, przykłady, kwestie własności, limity i odzyskiwanie.

JSON dla zatrzymania/statusu stosu zawiera trwałe pole `stopOperation` z potwierdzeniem dla każdego węzła.
Utracona odpowiedź pozostaje niepotwierdzona, a CLI kończy działanie z błędem, dopóki każdy wymagany węzeł
nie potwierdzi zatrzymania. Zobacz [potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops),
aby poznać szczegóły dotyczące ponownych prób, istniejących powiązań alokacji oraz wymagań wstępnych aktualizacji.

## Zobacz też {#see-also}

- [Architecture](./architecture.md) — co robi każdy komponent
- [Daemon](./daemon.md) — co właściwie robią `up` / `down`
- [Services reference](./services-reference.md) — interfejs RPC, do którego kieruje
  każde polecenie CLI
- [Console](./console.md) — odpowiednik w postaci interfejsu graficznego (GUI)
