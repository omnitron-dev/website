---
sidebar_position: 3
id: "pl/omnitron/cli"
slug: "/pl/docs/omnitron/cli"
title: "Dokumentacja CLI"
description: "Wyszukuj polecenia według zadań, sprawdzaj zakres autoryzacji przeglądów i znajdź odpowiedni przewodnik operatora."
locale: "pl"
canonicalId: "omnitron/cli"
canonicalSha256: "b20025e1f6757a5e"
---

# Dokumentacja CLI {#cli-reference}

`omnitron <command>` to pojedynczy plik binarny. Polecenia zarządzające korzystają z Netron RPC przez `~/.omnitron/daemon.sock`. Lokalne polecenia budowania, konfiguracji i migracji wykonują się w procesie CLI; migracje aplikacji mogą być uruchamiane bez działającego demona.

Użyj `omnitron <group> <command> --help`, aby sprawdzić opcje dostępne w Twojej instalacji. Ta strona odpowiada [rewizji źródłowej w indeksie API](../reference/api-index.mdx). Niektóre polecenia wymagają nowszego kontrolera niż ten zawarty w opublikowanym pakiecie.

## Sprawdzanie uruchomionego węzła {#check-a-running-node}

Zacznij od sprawdzeń tylko do odczytu. Zastąp `edge` nazwą z listy.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Co chcesz wiedzieć | Gdzie szukać |
| --- | --- |
| Który kod wysłał żądanie? | Wersja CLI należy do maszyny uruchamiającej polecenie, nawet w przypadku żądania zdalnego. |
| Czy cały węzeł został zaktualizowany? | Porównaj pakiet i commit Git w każdym wierszu backendu, ownera i guardiana. Przekazanie backendu może pozostawić pozostałe role na wcześniejszej kompilacji. |
| Czy obserwacja jest aktualna? | Przed interpretacją stanu procesu sprawdź **Owner RPC**, wiek obserwacji oraz epokę ownera. |
| Dlaczego uruchomiona aplikacja nie ma PID? | Grupa może zawierać kilka procesów. Rozszerz terminal i odczytaj wcięte wiersze procesów, aby zobaczyć ich nazwy, stany i numery PID. Myślnik oznacza, że dla danego wiersza nie podano PID. |
| Czy aplikacja jest gotowa do obsługi żądań? | Użyj `omnitron stack status <project> <stack>`, aby potwierdzić stan zdrowia i wydanie. Proces o statusie online może nadal oczekiwać na zależność. |

Starsze peery mogą pomijać wersję lub procesy potomne. Wartość `not reported` traktuj jako brak dowodu. Na potrzeby automatyzacji wywołaj `omnitron --json remote status edge` i sprawdź zwrócone role oraz generacje aplikacji.

## Inspekcja jednego stosu {#inspect-one-stack}

Wybierz pytanie i wpisz nazwy z `omnitron stack list`. Ten kreator formatuje wyłącznie polecenia tylko do odczytu. Nazwy pozostają w Twojej przeglądarce. Uruchom wygenerowane polecenie samodzielnie względem docelowego kontrolera.

<StackInspection hydrate="visible" locale="pl" />

Na przykład zacznij od migawki, a następnie poczekaj na dwie zdrowe obserwacje tych samych procesów. Zmień `reports` i `dev` na swój projekt i stos.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Dlaczego warto czekać dwukrotnie?** Pomiędzy obserwacjami może uruchomić się proces zastępczy. CLI sprawdza generację, PID oraz licznik restartów każdego procesu, wraz z dowodami wydania, uruchomienia i infrastruktury. Zmiana tożsamości rozpoczyna nową parę obserwacji. Przekroczenie limitu czasu pozostawia stos nienaruszony.

Jeśli brakuje warunku wstępnego, [sprawdź planowane zmiany](#stack-management) przed podjęciem decyzji o uruchomieniu. W przypadku transferu zdalnego porównaj operację z [rekordem wdrożenia](#trace-a-deployment). Możesz również [sprawdzić ten sam zakres w Console](./console.md#workspace-and-stack-scope).

## Opcje globalne {#global-options}

| Opcja / Zmienna środowiskowa              | Efekt                                                                      |
| ----------------------------------------- | -------------------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | Format JSON do odczytu maszynowego; wyłącza wskaźniki postępu i stylowanie |
| `--version`                               | Wyświetla wersję CLI                                                       |
| `--help`                                  | Pomoc dla konkretnego polecenia                                            |

Polecenia obsługujące `--json` zwracają jeden wynik `{ "ok": true, "data": ... }` na stdout; błędy używają formatu `{ "ok": false, "error": ... }` na stderr. Wyjście maszynowe stanowi jawny kontrakt akcji. Nieobsługiwane polecenia odrzucają tę flagę **przed załadowaniem lub wykonaniem swojej akcji**, zwracając kod wyjścia `2`, kod `JSON_OUTPUT_UNSUPPORTED` oraz `outcome: "not-started"`; nie wykonują operacji, aby dopiero potem zgłosić błąd formatu wyjścia. Dotyczy to również zmiennej `OMNITRON_OUTPUT=json`, poleceń zagnieżdżonych oraz aliasów.

Zadeklarowane polecenie JSON, które kończy działanie bez wyniku, zgłasza `JSON_OUTPUT_CONTRACT_VIOLATION` oraz `outcome: "unknown"`. Jego operacja mogła się zakończyć: przed ponowieniem próby sprawdź stan systemu. Polecenia skończone walidują swoje wyjście i opróżniają bufory stdout oraz stderr przed zakończeniem, dzięki czemu duże eksporty logów pozostają kompletne przy przekierowaniu potokiem do innego procesu. Sprawdzaj zarówno wynik JSON, jak i status wyjścia.

## Indeks poleceń {#command-index}

| Grupa | Polecenia |
| ----- | --------- |
| **Cykl życia demona** | `up`, `down`, `ping`, `kill` |
| **Instalacja i wymiana backendu** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Lokalne aktualizacje środowiska uruchomieniowego** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Nadzór systemu operacyjnego** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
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
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [dostarczanie systemu Linux](./cluster.md#linux-system-delivery), [przygotowanie gateway](./releases.md#prepare-gateway) |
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

`omnitron topology refresh <project> [stack]` jawnie przechwytuje deklaracje zależności rozruchowych w prywatnej bazie SQLite bez uruchamiania aplikacji. Wymaga uprawnień administratora, korzysta z ograniczonych osobnych procesów odczytujących i zwraca błędy dla poszczególnych aplikacji, zachowując ostatnie poprawne metadane. Odczyty grafu pozostają dostępne dla osób z rolą przeglądającego (viewer). Odświeżaj topologię po przebudowaniu aplikacji lub zależności; sprawdzaj czasy źródeł i przechwycenia oraz ostrzeżenia o pokryciu za pomocą `project topology` lub `topology show`.

Użyj `omnitron topology refresh <project> <stack> --release <id>`, aby odczytać deklaracje przygotowanego kandydata dla niezależnie zarządzanego stosu lokalnego. Administrator może je przechwycić, gdy działa poprzednie wydanie. Zobacz [przygotowywanie lokalnych wydań](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` porównuje zadeklarowaną politykę `capacity` stosu ze skonfigurowanymi, gotowymi i planowanymi replikami oraz opcjonalnie przygotowuje kwalifikujące się dodania w szkicu topologii.

`omnitron topology show <project> <stack>` odczytuje skonfigurowane, docelowe i obserwowane rozmieszczenie. `export` zapisuje przenośny format JSON; `draft <project> <stack> <file>` zapisuje szkic chroniony rewizją; `plan` go waliduje; `apply <project> <stack> <plan-id>` akceptuje ten cel. Akceptacja nie zmienia konfiguracji wykonywalnej ani nie uruchamia migracji. Zobacz [przegląd topologii, uprawnienia i limity](./topology.md).

## Migracje baz danych {#database-migrations}

`omnitron migrate [status|verify|up|down]` domyślnie używa pliku `omnitron.migrations.ts`. `--config` wybiera konfigurację; `--daemon` jawnie wskazuje bazę danych demona. `up --dry-run` wyświetla podgląd, `up --to NAME` wybiera prefiks, a `down --steps N` wycofuje sufiks. `verify` kończy działanie z kodem 2, gdy integralność jest nieznana lub niezgodna. Bezpośrednie `up` i `down` wymagają instalacji autonomicznej (standalone). W przypadku zmiany schematu klastrowego kontrolera użyj recenzowanego przepływu pracy schematu backendu. Zobacz [konfigurację migracji i odzyskiwanie](./migrations.md).

## Podmiana backendu {#backend-replacement}

Polecenie `backend status --json` informuje, czy uruchomiony demon obsługuje wykonywanie w trybie rezydentnym. Polecenie `backend upgrade <sealed-dist> [--from-check <file>] --check` waliduje kandydata oraz artefakt wycofania. Bez flagi `--check` zastępuje wyłącznie backend działający w trybie rezydentnym. Polecenie `backend abort <checkpoint>` anuluje przygotowanie przed wycofaniem starszej wersji; `backend recover <checkpoint>` odmawia wywłaszczenia niepowiązanego działającego backendu, ale może uzgodnić zweryfikowanego następcę, gdy publikacja wyboru startowego została przerwana. Przekaż `--check` (`omnitron --json backend recover <checkpoint> --check`), aby przeprowadzić inspekcję tylko do odczytu przerwanej aktywacji, gdy publiczne API backendu jest niedostępne; `--check` nigdy nie nadaje uprawnień sterujących, nie zapisuje potwierdzeń ani nie uruchamia backendu. Wykonanie zweryfikowanego odzyskiwania (`--review <sha256>`) wymaga jawnego trybu: `--certified-source` (bez punktu kontrolnego; dla zarządzanej instalacji użytkownika macOS, której przywrócone przygotowane źródło opublikowało certyfikat gotowości, a następnie zakończyło działanie w stanie wstrzymania `unconfirmed`), `--current-state` (bez punktu kontrolnego) lub `--certified-candidate` (które wymaga zarówno pozycyjnego argumentu `<checkpoint>`, jak i flagi `--check` albo `--review <sha256>`). Przekazanie `--review` z samym pozycyjnym argumentem `<checkpoint>` bez `--certified-candidate` jest odrzucane, aby inspekcja nie mogła przypadkowo uruchomić odzyskiwania.

Polecenie `omnitron backend install <sealed-runtime>` kopiuje zweryfikowane wydanie do pamięci trwałej bez jego aktywacji. Polecenie `omnitron backend installation [--recovery] --json` raportuje wybór startowy, nieukończoną aktywację oraz (z flagą `--recovery`) rekordy odzyskiwania. Polecenie `omnitron backend select <sha256>` wybiera zainstalowane wydanie wyłącznie wtedy, gdy backend oraz właściciel wykonania są zatrzymani. Działające instalacje korzystają z `backend upgrade`; zatwierdza ono wybór po osiągnięciu gotowości i zachowuje możliwość wycofania. Stabilny program uruchamiający znajduje się pod ścieżką `$OMNITRON_HOME/runtime/bin/omnitron`.

Program uruchamiający podąża za wybranym CLI, zachowując jednocześnie osobny rozruch zarządzający na potrzeby odzyskiwania. Jeśli poprzednia aktualizacja pozostawiła program uruchamiający na starszym wydaniu, uruchom `omnitron backend launcher --json` za pomocą bieżącego CLI. Powoduje to weryfikację wybranego zainstalowanego środowiska uruchomieniowego i atomowe odświeżenie programu uruchamiającego pod blokadą instalacji. Nie wybiera ono innego backendu ani nie restartuje usług czy aplikacji, a w przypadku nieukończonej aktywacji zwraca odmowę. Rutynowe wywołania pomocy i wersji odczytują prywatny wybór bez powtarzania pełnego dopuszczenia artefaktu backendu; uruchomienia i przejścia backendu nadal weryfikują pełne zapieczętowane środowisko uruchomieniowe.

Przed zaplanowaniem restartu właściciela zainstaluj kandydata, a następnie uruchom jego CLI względem danej instancji.

```sh
omnitron --json backend select <installed-sha256> --check
```

Wynik wskazuje bieżące oraz proponowane wydanie i zakres migracji; jego JSON zwraca również `directPairRestartProtocol: 1`, gdy obsługiwane jest bezpośrednie zastąpienie na zimno A→C, oraz `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) dla aplikacji zarządzanych przez kontroler usługi użytkownika, które wymagają ponownego dostarczenia lub sprawdzenia potwierdzenia przed przełączeniem właściciela. Możesz uruchomić to sprawdzenie, gdy aplikacje działają w trybie online. Wybór powtarza sprawdzenia pod blokadą instalacji po zatrzymaniu backendu i właściciela. Niezależnie nadzorowany worker z wyłączoną koordynacją klastra porównuje swój pełny rejestr migracji SQLite w obu wydaniach. Kontrolery, zarejestrowane workery oraz instalacje bez udowodnionej roli zarządzanej porównują oba rejestry. Zmienione migracje workera wymagają osobnego przejścia danych. Pomyślne sprawdzenie wyboru na zimno nie potwierdza kompatybilności działającego właściciela. Do tej decyzji użyj `backend upgrade --check`.

Weryfikacja backendu na ciepło wymaga `backendHandoffReviewProtocol: 1` w kontrolerze i strażniku. Polecenie `backend upgrade <sealed-dist> --check --json` raportuje zweryfikowany kontroler, skrót konfiguracji oraz dokładne próby kopii zapasowych. Zastosowanie może anulować wyłącznie te posiadane próby poprzez rewizje ich dziennika. Kandydat nadal waliduje zamrożony punkt kontrolny przed wycofaniem poprzedniej wersji; weryfikacja nie publikuje certyfikatu odzyskiwania. Nieznane wyniki oraz nowe próby kopii zapasowych blokują przejście. Samodzielna aktualizacja pobiera świeże dopuszczenie w ramach tego samego polecenia; osobne `--check` jest inspekcją, a nie trwałym zatwierdzeniem. Plany floty oraz local-sync zachowują swoje zweryfikowane uprawnienia pomiędzy wywołaniami.

W przypadku obsługiwanych usług niezależnych polecenie `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` zapisuje prywatny plan przejścia. Polecenie `omnitron backend guardian apply <plan> [--check]` waliduje go albo stosuje/wznawia z zachowaniem właściciela wykonania i procesów aplikacji. Istniejące wydanie backendu zostaje przywrócone pod zaktualizowanym strażnikiem.

Polecenie `omnitron backend schema prepare <sealed-runtime>` odczytuje główną bazę danych i zapisuje plan dla jawnie zweryfikowanych kompatybilnych rozszerzeń. Polecenie `omnitron backend schema apply <plan>` stosuje go lub wznawia pod wspólną blokadą migracji. Po wycofaniu zmian `prepare <sealed-runtime> --from-plan <applied-plan>` wiąże to samo już zastosowane rozszerzenie z poprawionym kandydatem, sprawdzając oryginalne środowiska uruchomieniowe oraz dokładną historię bazy danych. Polecenie `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` wymaga dokładnie tego zastosowanego planu do aktualizacji lub wycofania pomiędzy swoimi dwoma zapieczętowanymi wydaniami. Starsze pomosty, zmienione definicje, obce bazy danych oraz lokalne przejścia schematu węzła są odrzucane.

**Od wersji Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` dopuszcza wybór na zimno po już zastosowanym głównym rozszerzeniu. Sprawdza ono prywatne opublikowane potwierdzenie, oryginalne zapieczętowane wydania, faktyczną bazę danych oraz pełną historię migracji. Późniejszy kandydat musi mieć dokładnie takie samo drzewo migracji głównej i węzła jak cel planu. Polecenie wyłącznie sprawdza bazę danych; nie stosuje migracji ani nie zatwierdza nowego rozszerzenia. Faktyczny wybór nadal wymaga zatrzymanego backendu i właściciela. Flaga `--check` wykonuje również standardową weryfikację infrastruktury i może odmówić, dopóki inna operacja pozostaje nierozstrzygnięta.

Użyj CLI kandydata dla `backend upgrade --check`. Sprawdza ono zadeklarowane kontrakty cyklu życia właściciela przed opróżnieniem lub delegacją; niekompatybilny właściciel wymaga zaplanowanego przejścia właściciela. Polecenie `backend status --json` zawiera `execution.ownerCapabilities`, gdy backend je raportuje.

### Odzyskiwanie po awarii właściciela wykonania {#recover-after-an-execution-owner-crash}

Nieczyste zakończenie pracy właściciela może pozostawić procesy aplikacji aktywne. Nowy właściciel nie może przejąć ich natywnych uchwytów procesów, a zwykłe uruchomienie odmawia przy nieczystym potwierdzeniu z tego samego rozruchu. Zachowaj dowody awarii i przygotuj specyficzne dla węzła opróżnienie oraz wycofanie przed zatrzymaniem działających jeszcze aplikacji.

W systemie macOS z launchd lub w systemie Linux z usługami systemowymi systemd polecenie `omnitron backend owner-reconcile prepare <worker-pids>` pieczętuje prywatny plan odzyskiwania. Podaj każdy zarejestrowany sprzed awarii PID aplikacji, workera i potomka jako listę rozdzieloną przecinkami, wliczając procesy inne niż Node. Plan wiąże czasy życia procesów, rozruch hosta, skonfigurowane usługi, dziennik kontrolera oraz nieczyste potwierdzenie właściciela. Linux zapisuje ponadto skonfigurowane grupy cgroup; macOS zapisuje domenę launchd, natywną sesję rozruchu, zaobserwowanych potomków oraz ich zachowane grupy procesów. Polecenie zapisuje wyłącznie prywatne rekordy planu i pieczęci; nie otwiera bazy SQLite, nie zatrzymuje usług ani nie wysyła sygnałów do aplikacji. Zmienione lub starsze niezapieczętowane plany wymagają świeżego przygotowania.

Po osobno zatwierdzonym opróżnieniu polecenie `omnitron backend owner-reconcile acknowledge
<absolute-plan>` wymaga, aby stare tożsamości właściciela były martwe, obie skonfigurowane usługi zatrzymane, zaobserwowane grupy własności puste, każdy zarejestrowany czas życia zakończony, a gniazda wykonania nieobecne w jądrze systemu. Nieznane lub niekompletne obserwacje, zmieniona konfiguracja, dziennik, sesja rozruchu lub plan powodują odmowę odzyskiwania. Usunąć można wyłącznie gniazdo starego właściciela o udowodnionej nieaktualności. Oryginalne nieczyste potwierdzenie jest archiwizowane; nigdy nie jest zmieniane tak, aby deklarować czyste zamknięcie.

W systemie macOS dowód ten obejmuje przekazane tożsamości, zaobserwowanych potomków oraz zachowane grupy procesów. Zwykli użytkownicy launchd nie mają mechanizmu izolacji równoważnego grupom cgroup: już odłączony i przepięty do innego rodzica proces, który nigdy nie został zarejestrowany w tej kohorcie, nie może zostać niezawodnie wykryty. Uwzględnij niezależnie zarejestrowanych potomków i przeprowadź audyt opróżnienia; nie traktuj pustego wyniku wyszukiwania po nazwie procesu jako dowodu. Natywne obserwacje `ps`, `launchctl`, `sysctl` oraz `lsof` muszą wszystkie zakończyć się powodzeniem.

Bariera rozruchu systemu macOS wykorzystuje `kern.bootsessionuuid`, współdzielone z inspekcją czasu życia procesów. Historyczny tekst `kern.boottime` może dryfować, podczas gdy to samo jądro nadal działa; zmieniony znacznik czasu nigdy nie dowodzi ponownego uruchomienia. Brudne starsze potwierdzenie wymaga jawnego uzgodnienia nawet wtedy, gdy jego tekst się różni. Świeży plan wiąże bieżący UUID, zachowując jednocześnie kompletne oryginalne potwierdzenie i jego skrót. Stare plany oparte na tekście czasu rozruchu muszą zostać przygotowane ponownie. Autentycznie czyste starsze potwierdzenia nadal kwalifikują się do normalnego uruchomienia. Starsze lub zniekształcone tożsamości pisarzy logów pozostają niepotwierdzone, dopóki ich PID żyje; diagnostyka wyjaśnia tę niepewność, a odzyskiwanie postępuje dopiero po ustaleniu natywnego zakończenia procesu.

Kompatybilny właściciel zastępujący zużywa potwierdzenie jednorazowo pod blokadą jądra przed uruchomieniem aplikacji. Linux używa `flock`; macOS używa swojego natywnego `lockf`. Node zachowuje zablokowany deskryptor pliku po zakończeniu programu pomocniczego; śmierć procesu zwalnia go bez usuwania pliku blokady ani polegania na nieaktualnym PID. Trwały rekord zużycia zapobiega również ponownemu odtworzeniu, gdy publikacja końcowego potwierdzenia zakończy się niepowodzeniem. Te prywatne rekordy chronią przed przypadkowymi wyścigami oraz przerwanym odzyskiwaniem; nie stanowią atestacji przeciwko innemu procesowi z tym samym UID systemu plików.

Nieudane uruchomienie wymaga świeżego planu i świeżych natywnych dowodów. Starsze środowisko uruchomieniowe bez tego kontraktu odzyskiwania może zostać przywrócone dopiero po tym, jak zamiennik ukończy autentycznie czyste zamknięcie. Nie obiecuj bezwarunkowego wycofania do starego pliku binarnego po kolejnej awarii właściciela. Automatyczne przejmowanie osieroconych procesów nie jest zaimplementowane.

Zobacz [wymagania, pierwsze przejście i odzyskiwanie](./backend-handoff.md).

## Lokalne aktualizacje środowiska uruchomieniowego {#local-runtime-updates}

`omnitron runtime` odpowiada za weryfikację natywnych artefaktów. `omnitron runtime update`
odpowiada za przejrzane przejście lokalnego nadzoru, Console oraz zapisanych stosów.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron runtime verify <directory>` | Zweryfikuj zapieczętowane pliki, dowiązania, bity wykonywalności i zgodność z hostem bez uruchamiania kandydata |
| `omnitron runtime update prepare <runtime>` | Zainstaluj zweryfikowanego kandydata oraz zapisz bieżącą instalację, wybory stosów, infrastrukturę i plan odzyskiwania |
| `omnitron runtime update apply <digest>` | Sprawdź ponownie i zastosuj jednorazowo dokładnie ten plan SHA-256 |
| `omnitron runtime update status [digest]` | Odczytaj trwałe potwierdzenie w trybie offline. Podanie skrótu sprawdza również zainstalowanego kandydata. |
| `omnitron runtime update reconcile <digest>` | Zaakceptuj w pełni zaobserwowanego obsługującego kandydata bez zatrzymywania, uruchamiania ani ponownego odtwarzania operacji |
| `omnitron runtime update recover <digest>` | Zwolnij przerwane dopuszczenie przed zamknięciem lub przywróć i sprawdź poprzednią instalację po przejściu procesu |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Podejrzyj lub wznów aplikacje odroczone po aktualizacji środowiska uruchomieniowego względem zapisanego skrótu jego planu |
| `omnitron runtime update reserve` | Przydziel wstępnie kontener Console kandydata bez zatrzymywania uruchomionych usług |
| `omnitron runtime update discard` | Zwolnij nieużywaną rezerwację kontenera Console zapisaną przez tę instancję |

Ustaw `OMNITRON_UPDATE_PROGRESS=1`, aby emitować rozdzielane znakami nowej linii zdarzenia postępu na
stderr podczas wykonywania `omnitron --json runtime update`. Dla niezmienionego zakresu
rozwojowego w czystym repozytorium Omnitron polecenie `pnpm exec xec update local-auto --status`
sprawdza bieżące potwierdzenie, a `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
prezentuje podgląd lub stosuje kolejny zakwalifikowany commit za pośrednictwem `local-sync`.

Aby sprawdzić postęp podczas lokalnej aktualizacji, uruchom `omnitron runtime update status`.
Agenci mogą użyć `omnitron --json runtime update status --journal`,
aby odczytać potwierdzenie nawet wtedy, gdy demon nie działa lub kandydat jest niedostępny.
Pole `receipt.phaseEnteredAt` rejestruje czas pierwszego wejścia aktualizatora w każdą z faz.
Aby uzyskać zweryfikowaną ścieżkę pliku wykonywalnego, wywołaj `omnitron --json runtime update status <digest>`.

Uruchom Xec z czystego repozytorium Omnitron, aby przygotować aktualizację.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Przed zastosowaniem przejrzyj zwrócony zakres, warunki gotowości oraz ograniczenia odzyskiwania.
Polecenie `pnpm exec xec update local-sync --review <digest>` przeprowadza
przejście i może zrestartować wymienione aplikacje. Po przerwanej odpowiedzi sprawdź
`pnpm exec xec update local-sync --status`; nie
powtarzaj niepewnej operacji. Jeśli kandydat obsługuje już przejrzany
stan, użyj `pnpm exec xec update local-sync --review <digest> --reconcile`.
Przywracanie wykorzystuje `pnpm exec xec update local-sync --review <digest> --rollback`.
Katalog pamięci podręcznej musi być prywatny dla bieżącego użytkownika. Xec ponownie wykorzystuje zweryfikowane
środowisko uruchomieniowe dla tego samego commita i natywnego producenta Node; zmienione repozytorium wymaga
nowego przygotowania. W repozytorium deweloperskim wykrywa również ukończoną
lokalną kompilację wydania dla dokładnie tego samego commita, platformy, architektury i wersji Node.
Bajty są weryfikowane lokalnie przed użyciem, bez kolejnej kompilacji, kopiowania archiwum ani
żądania CI. Nieprawidłowy wybrany artefakt nie przechodzi weryfikacji zamiast po cichu
przełączać się na inną kompilację. Przygotowanie nie aktywuje środowiska uruchomieniowego.

**Od wersji Omnitron 0.4.13:** przygotowanie hosta zachowuje lokalny dla procesu
dowód systemu plików zweryfikowanego celu. Ponowne użycie sprawdza tożsamość, uprawnienia,
własność oraz czas zmiany każdego wpisu bez ponownego odczytu tej samej zawartości. Zmieniony plik,
dowiązanie lub manifest unieważniają ten dowód; przywrócenie starych bajtów nie może go przywrócić.
Nowy proces lub odrębna kopia weryfikują się niezależnie. Zserializowana ścieżka i
SHA-256 nigdy nie uprawniają do pominięcia weryfikacji.

Pakowanie kopiuje razem do czterech niezależnych pakietów. Instalacja opróżnia bufory
maksymalnie 16 zwykłych plików naraz, a następnie katalogów po ich elementach podrzędnych. Każda
faza oczekuje na dopuszczone operacje I/O przed zwróceniem błędu, a instalacja
publikuje wynik dopiero po pomyślnym zakończeniu weryfikacji i zapewnieniu trwałości. Te ograniczenia redukują
pracę sekwencyjną bez zmiany reguł dopuszczenia dla kopii zapasowych, stanu bieżącego lub wycofania.

W kompilacjach repozytorium Omnitron zawierających `1ffcb13c` polecenie `local-stage` zwraca
potwierdzenie instalacji natychmiast po zainstalowaniu zapieczętowanego środowiska uruchomieniowego. `local-sync`
zwraca przygotowany plan do przejrzenia. Osobny proces odzyskuje tymczasowy
katalog budowania. Podczas inspekcji czyszczenia zachowaj tę samą wartość `OMNITRON_DEV_CACHE`.

Uruchom `pnpm exec xec update local-cleanup --status`, aby zobaczyć każdy zarejestrowany
obszar roboczy, jego ostatnią próbę usunięcia oraz ewentualny błąd, lub
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`,
aby sprawdzić i wycofać nieużywane zainstalowane środowiska uruchomieniowe w
`$OMNITRON_HOME/runtime/releases/` (z ochroną 5 najnowszych wersji, ostatnio
modyfikowanych drzew oraz aktywnych/zapasowych/Dockerowych odniesień). Po przerwaniu uruchom
`pnpm exec xec update local-cleanup`, aby wznowić. Czyste lokalne commity ponownie wykorzystują
zweryfikowane zamrożone drzewo `node_modules` pod blokadą `.runtime-build.lock`, a sprawdzanie
miejsca na kompilację automatycznie wykrywa woluminy oparte na obrazach dysków macOS (zwiększ dolny próg
1/64 pojemności, ograniczony do 1–8 GiB, za pomocą `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Pomocnicze podpolecenia aktualizacji Xec obejmują również `xec update revalidate`,
`xec update reattest`, `xec update deploy` oraz `xec update host-auto`. Proces roboczy sprawdza
tożsamość katalogu oraz blokadę budowania przed usunięciem. Zainstalowane środowisko uruchomieniowe i potwierdzenie
aktualizacji pozostają dostępne przez cały czas trwania czyszczenia.

Przygotowanie jest operacją tylko do odczytu względem działających zadań. Jego plan wymienia dokładne
lokalnie posiadane próby utworzenia kopii zapasowej, które zastosowanie aktualizacji może anulować. Przywracania,
nieznane wyniki oraz operacje bez potwierdzonej lokalnej własności nadal blokują
dopuszczenie; nigdy nie są traktowane jako pomyślne anulowanie.

Stan zdrowia przygotowanej aplikacji pozostaje progiem akceptacji aż do końcowej
weryfikacji. Podczas `apply` gorszy stan zdrowia jest odrzucany przed dopuszczeniem lub zmianami
procesów; przejrzany plan nie jest zastępowany słabszym punktem odniesienia. Sama poprawa
zachowuje skrót. Inne zmiany, w tym generacja aplikacji,
konfiguracja, role i infrastruktura, nadal wymagają istniejących sprawdzeń.
Podglądy infrastruktury przy zimnym starcie walidują zachowane generacje bramek z repozytorium projektu
i oznaczają odmowy typowanymi kodami `issue`
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), dzięki czemu niezdrowa lub niezweryfikowana usługa równorzędna
jest zgłaszana odrębnie od samej bramki.
Nie sprawia to, że rotacja procesu roboczego staje się zgodna z wcześniejszym planem. Zobacz
[granice implementacji i aktywacji](./backend-handoff.md#choose-the-update-mechanism).

Prywatna migawka restartu zachowuje pełny skrót integralności. Porównywanie jej
intencji restartu wyklucza wyłącznie znaczniki czasu `loadedAt` projektu, więc ponowne załadowanie identycznych
definicji nie unieważnia planu. Konfiguracja, kolejność uruchamiania, środowisko,
wybory wydań oraz tożsamości właściciela/inwentarza pozostają powiązane.

Końcowa akceptacja obserwuje role, aplikacje, stan zdrowia, obserwatory źródeł, zachowane
definicje uruchamiania, Console oraz kontenery natywne w ramach jednego 15-minutowego limitu czasu.
Jawnie oczekujące uruchomienie lub obserwacja gotowości mogą ustabilizować się w ramach tego
budżetu. Zmieniona intencja lub obca własność powodują natychmiastową odmowę. Utracony odczyt lub
wygasła obserwacja zapisują `recovery-required` bez automatycznego wycofywania
potencjalnie zdrowego kandydata. Sprawdź potwierdzenie i uzgodnij kompletny
stan obsługi lub zażądaj odzyskiwania; żadna z tych operacji nie powtarza niepewnego uruchomienia.

CLI zbudowane z `af43c7e3` zgłasza przekroczony budżet czasu w `details.timeoutMs`.
Gdy podsystem dostarczył oczekującą obserwację, `details.lastObservation`
identyfikuje jej etap, przyczynę oraz ewentualny zgłoszony PID. Ta sama przyczyna pojawia się w
`receipt.error`, gdy sprawdzasz aktualizację w trybie offline. Obserwacja `console`
może wskazywać oczekującą publikację Console. Obserwacja `applications` może
wskazywać aplikację oczekującą na nową generację procesu.

Zastosowanie przejrzanego skrótu najpierw zapisuje stan `draining`. W kompilacjach zawierających
`d52ccdde` plan z `consolePublication` przydziela nowy kontener nginx,
podczas gdy bieżąca Console i aplikacje obsługują ruch. Jego natywne ID, port,
konfiguracja i zamontowana kompilacja muszą zgadzać się z planem. Potwierdzenie zapisuje moment rozpoczęcia i zakończenia
alokacji w `consoleAllocation.target`. Gdy stara
Console zwolni swój adres, kontroler uruchamia ten sam kontener i odczytuje
jego znacznik kompilacji przez HTTP. Utracona odpowiedź Dockera jest uzgadniana względem zapisanego ID.

Na instancji macOS uruchamiającej `d52ccdde` launchd może zakończyć zatrzymywanie usługi,
podczas gdy jej oryginalny kontener nginx nadal zajmuje nazwę i port Console. W
takim przypadku aktualizacja zgłasza `The canonical Console belongs to another allocation`
i wstrzymuje uruchamianie aplikacji. Ten sam błąd może zablokować odzyskiwanie
w tej kompilacji. Sprawdź oryginalne ID w `plan.consolePublication.containerId`,
potwierdzenie alokacji oraz kompilację serwowaną przez HTTP przed zaplanowaniem
odzyskiwania wspomaganego przez operatora. Zachowaj istniejący kontener oraz jego konfigurację
do czasu ustalenia obsługującej tożsamości.

Koordynator zbudowany z `d1068168` weryfikuje, który kontener utrzymuje
nazwę publiczną po nadzorowanym zamknięciu. Zwalnia przejrzanego poprzednika
według jego pełnego ID Dockera przed uruchomieniem wybranego kontrolera. Jeśli Docker utraci
odpowiedź, odzyskiwanie obserwuje to ID przy użyciu tego samego potwierdzenia wycofania. Inny
kontener pod nazwą publiczną blokuje operację. Ponowne sprawdzenie gotowej
alokacji zachowuje czas, w którym po raz pierwszy stała się gotowa.

Po dopuszczeniu kontroler wstrzymuje nowe kopie zapasowe i może anulować nieukończone
próby wymienione w planie. Próba, która już się zakończyła, jest obserwowana bez
jej ponownego odtwarzania. Kontroler
wymaga następnie świeżego certyfikatu odzyskiwania oraz niezmienionej intencji restartu
przed zatrzymaniem jakiegokolwiek procesu. Nowa próba kopii zapasowej lub zmieniona aktywna rewizja
wymagają nowego przeglądu. Obsługujący kontroler ogłasza
`runtimeRestartAdmissionProtocol: 1` dla tego kontraktu dopuszczenia.

Wstrzymanie przetrwa wymianę backendu: nowy kontroler odczytuje to samo natywne
potwierdzenie aktualizacji przed przywróceniem harmonogramów i dopuszczeniem efektów kopii zapasowych. Zapisane
harmonogramy wznawiają działanie po utrwaleniu stanu `accepted`, `rolled-back` lub `aborted`, nawet
jeśli odpowiedź CLI została utracona. Podczas wstrzymania pojedynczy obserwator o ograniczonym zakresie ponownie sprawdza
potwierdzenie po upływie jednej sekundy. Nigdy nie usuwa nieznanych roszczeń kopii zapasowych ani nie nadpisuje
harmonogramów operatora. `omnitron backup schedules` raportuje wstrzymanie; jego pole JSON
`admission` zawiera skrót/fazę aktualizacji lub przyczynę `unconfirmed`, jeśli
dowody brakują lub są nieprawidłowe.

Jeśli dopuszczenie nie powiedzie się przed zamknięciem, aktualizacja zwalnia własne wstrzymanie i zapisuje
`aborted`; aplikacje działają dalej bez restartu wycofującego. Utracone potwierdzenie zwolnienia
pozostawia `draining` w potwierdzeniu. Odzyskiwanie tej fazy zwalnia jedynie
dopuszczenie tego samego planu, bez zatrzymywania ani przywracania aplikacji.
`omnitron backend status` nadal raportuje całą aktywność i blokery odzyskiwania.

Backend wycofania musi również obsługiwać przejrzane uruchamianie stosów, chyba że każdy stos
posiada już dokładny zapisany przegląd zachowania infrastruktury. Zainstalowanie nowego
kandydata nie dodaje tej możliwości do poprzedniego środowiska uruchomieniowego. W przypadku starszej
instalacji najpierw sprawdź przejście obejmujące wyłącznie backend za pomocą
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Po przejrzeniu i aktywacji tego przejścia przygotuj `local-sync` ponownie.
Krok obejmujący wyłącznie backend zachowuje właściciela i aplikacje; kolejny lokalny
plan obejmuje ich restart oraz zachowuje zaktualizowany backend na potrzeby wycofania właściciela.
Zobacz [przekazanie backendu](./backend-handoff.md), aby zapoznać się z jego zakresem i kontraktem odzyskiwania.

Programistyczni weryfikatorzy importują `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` lub
`runtimeDigestRecord` z `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` zwraca sprawdzenie `assertUnchanged()` dla zweryfikowanej
migawki systemu plików (`RuntimeArtifact`). Zmieniona migawka unieważnia
dowód; nie stanowi ona trwałego upoważnienia do wykonania ani aktywacji.

## Śledzenie wdrożenia {#trace-a-deployment}

Otwórz **Projects → Deployments** i wybierz docelowy stos. Dopasuj identyfikator wydania i odbiorcę do śledzonej operacji. Zakończony transfer potwierdza jedynie dostarczenie. Przed zamknięciem okna sprawdź uruchomienie oraz kondycję każdej generacji.

| Etap | Polecenie i dowód |
| --- | --- |
| Budowanie | `omnitron release plan-build <project> <stack>` zapisuje definicję Pipeline dla wybranego wystawcy oraz przypiętych commitów projektu i frameworka. Przejrzyj plik wyjściowy przed zapisaniem. |
| Inspekcja | `omnitron pipeline show <id>` odczytuje zapisaną definicję, w tym wartości zmiennych środowiskowych. Zachowaj wynik w poufności. Do sprawdzenia wykonania użyj `omnitron pipeline status <runId>`. |
| Weryfikacja kopii odtworzeniowej | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` weryfikuje zatrzymaną kopię PostgreSQL i MinIO na zarejestrowanych węzłach. |
| Próba migracji | `omnitron stack prepare-rehearsal <project> <stack> <release>` wykorzystuje przebieg weryfikacji fizycznej. Następnie `omnitron stack rehearse-migrations <project> <stack> <release>` uruchamia przejrzany rejestr aplikacji na tej prywatnej kopii. |
| Test powrotu po zapisach | `omnitron stack plan-recovery <project> <stack> <release>` tworzy definicję powiązaną z wydaniem powrotnym, commitem sondy oraz węzłem QA. Jej krok QA uruchamia `omnitron pipeline qualify-recovery` z przypiętym weryfikatorem i danymi wejściowymi. |
| Sprawdzenie dopuszczenia | `omnitron stack check-release <project> <stack> <release>` informuje, czy cel akceptuje to wydanie. Przed zatrzymaniem czegokolwiek przejrzyj zgłoszone blokery. |

### Odzyskiwanie utraconej odpowiedzi {#recover-a-lost-reply}

Najpierw sprawdź oryginalne uruchomienie za pomocą `omnitron pipeline reconcile <runId>`. Uzgadnianie odczytuje potwierdzenia odbioru. Sam brak odpowiedzi nie pozwala stwierdzić, czy odbiorca podjął już działanie.

- Dla wybranego wydania **potwierdź uruchomione generacje** poleceniem `omnitron stack confirm-start <project> <stack>`. Podaj oryginalne `--release`, skrót `--manifest` oraz `--node-id`. Sprawdza to działające aplikacje bez uruchamiania kolejnej kopii.
- W przypadku pełnego zatrzymania **potwierdź oryginalną operację** poleceniem `omnitron stack confirm-stop <project> <stack>`. Dopasuj `--operation`, `--source-node` i `--source-host` do przejrzanego zatrzymania.
- W przypadku przerwanej aktualizacji lokalnej polecenie `omnitron runtime update resume-apps <digest> <project> <stack>` wyświetla podgląd aplikacji pominiętych po niepowodzeniu warunku wstępnego. Zweryfikuj proponowaną listę przed podaniem `--review`.

### Inspekcja przerwanej instalacji {#inspect-an-interrupted-installation}

W przypadku przerwanego etapu pasywnego użyj `omnitron fleet rollout inspect-stage-fence <node>` z uprawnionym inspektorem. Odpowiadającym poleceniem administratora systemu Linux jest `omnitron service inspect-stage-fence`. Zachowaj wynik obserwacji oraz zweryfikuj dowody z hosta i restartu przed użyciem `omnitron fleet rollout recover-stage-fence` lub jego lokalnego odpowiednika `omnitron service recover-stage-fence`.

`omnitron service recover-installation` analizuje martwy instalator i jego dzierżawę. Wycofaj wyłącznie przejrzaną dzierżawę na zarejestrowanej instancji. Wewnętrzny krok `omnitron fleet retain-bundles` należy do nadzorowanego przepływu pracy. Zachowaj jego potwierdzenie wraz z przebiegiem.

## Cykl życia demona {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Uruchamia demona w tle. Automatycznie wykrywa plik
`omnitron.config.ts` w bieżącym katalogu roboczym lub dowolnym
katalogu nadrzędnym.

| Opcja                        | Efekt                                                                                       |
| ---------------------------- | ------------------------------------------------------------------------------------------- |
| `-c, --config <path>`        | Jawna ścieżka do `omnitron.config.ts`                                                       |
| `-p, --project <name>`       | Początkowa nazwa projektu (domyślnie: wykrywana automatycznie z CWD)                        |
| `-f, --foreground`           | Uruchamia demona podpiętego do terminala lub nadzorcy                                       |
| `--no-infra`                 | Pomija udostępnianie infrastruktury Docker                                                  |
| `--no-watch`                 | Wyłącza obserwowanie plików w całym demonie                                                 |
| `--master`                   | Pierwsze uruchomienie: konfiguruje jako węzeł master w klastrze                             |
| `--slave [host:port]`        | Pierwsze uruchomienie: konfiguruje jako węzeł slave; opcjonalny adres węzła master          |
| `--webapp` / `--no-webapp`   | Przełącza automatyczne uruchamianie interfejsu Console                                      |

Uruchomienie na pierwszym planie przekazuje sterowanie do cyklu życia demona, a nie do procedury zakończenia CLI. Po inicjalizacji proces nadal obsługuje wywołania RPC; Titan odpowiada za jego zamknięcie. Jeśli demon już działa, kolejne wywołanie `up --foreground` zgłasza ten stan i kończy pracę bez uruchamiania drugiego kontrolera.

### `omnitron down` {#omnitron-down}

Zatrzymuje demona — bezpiecznie zatrzymuje każdy zarządzany projekt, stos oraz
kontener infrastruktury należący do tej samodzielnej instalacji. Obsługuje globalną
flagę `--json` i kończy się kodem niezerowym, jeśli zatrzymanie nie powiedzie się lub nie można połączyć się z demonem.

### `omnitron release preflight` {#omnitron-release-preflight}

Sprawdza dostępność narzędzi budowania, skonfigurowaną pojemność builderów, aktywne i kolejkowane
zadania oraz obsługę publikacji we wspólnym magazynie. Obsługuje `--json` dla bramek CI lub
potoków.

### `omnitron release builds [project]` {#omnitron-release-builds}

Wyświetla listę zadań budowania kontrolera, opcjonalnie ograniczoną do pojedynczego projektu w rejestrze `[project]`.
Obsługuje `--json` dla klientów agentowych lub CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Odczytuje pojedyncze zadanie budowania według identyfikatora, w tym jego bramki, postęp i ostatni błąd.
Przekaż `--follow`, aby obserwować przejścia faz aż do ustabilizowania się zadania; obsługuje
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Anuluje jedno kolejkowane lub wykonywane zadanie budowania według identyfikatora bez zakłócania slotów zajmowanych przez
inne projekty. Obsługuje `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Odczytuje decyzję o dopuszczeniu wdrożenia dla stosu lokalnego lub zdalnego przy użyciu
tej samej metody tylko do odczytu co okno dialogowe wdrażania w Console. Obsługuje `--json` i
kończy się kodem niezerowym w przypadku odmowy.

| Opcja | Efekt |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: weryfikuje restart aplikacji na tym samym właścicielu i z zachowanymi kontenerami |
| `--add-application <name>` | Z opcją `--infrastructure preserve` weryfikuje dodanie jednej niezależnej aplikacji (bez zależności startowych ani migracji) u odbiorcy obsługującego `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Z opcją `--infrastructure preserve` weryfikuje powrót z rozszerzenia o pojedynczą aplikację (przekaż wynikowy przegląd do `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Ponownie sprawdza dokładnie przygotowane źródło zamiany |
| `--recovery-release <id>` | Weryfikuje wydanie powrotne zakwalifikowane do zapisów na zmigrowanym schemacie |
| `--recovery-run <uuid>` | Natywny identyfikator przebiegu kwalifikacji dla wydania odtworzeniowego |
| `--recovery-probe <commit>` | Pełny commit Git zakwalifikowanej sondy odtwarzania aplikacji |
| `--first-write` | Sprawdza nadzorowane aplikacje i dopuszczenie pierwszego zapisu dla migracji addytywnej |
| `--verify-run <uuid>` | Ponownie odczytuje natywną zamkniętą kopię fizyczną podczas inspekcji pierwszego zapisu |

### `omnitron ping` {#omnitron-ping}

Sprawdza, czy demon odpowiada na swoim gnieździe. Kod wyjścia `0` oznacza dostępność;
kod niezerowy oznacza, że demon jest wyłączony lub nieosiągalny. Obsługuje `--json`.

### `omnitron kill` {#omnitron-kill}

Wymusza zabicie lokalnego procesu demona, gdy `omnitron down` nie odpowiada. Nie
wykonuje bezpiecznego drenowania aplikacji; po użyciu sprawdź uruchomione procesy i potwierdzenia
właściciela.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Rejestruje procesy platformy w systemie operacyjnym. W trybie rezydentnym
właściciel utrzymuje działanie aplikacji, podczas gdy niezależny guardian nadzoruje
backend. W trybie sprzężonym demon jest również właścicielem procesów aplikacji, więc jego
awaria może przerwać ich działanie. Nadzór systemu operacyjnego i nadzór aplikacji mają
oddzielne zakresy odpowiedzialności.

| Polecenie | Efekt |
| --------- | ----- |
| `omnitron service install` | Rejestruje nadzór systemu operacyjnego; tryb rezydentny wymaga zatrzymanego backendu i właściciela |
| `omnitron service install --prepare` | Przygotowuje niezależne definicje usług właściciela/backendu bez zatrzymywania procesów |
| `omnitron service install --prepare --owner-runtime <sha256>` | Przygotowuje zainstalowaną wersję właściciela oddzielnie od wybranego guardiana/backendu |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Dedykowane konto usługi Linux publikuje swój sprawdzony rekord nadzoru i zachowuje poprzednika. |
| `omnitron service system-pair <action>` | Administrator hosta przegląda, instaluje lub uruchamia dedykowaną parę systemd. Instalacja i uruchomienie wymagają dokładnego przeglądu. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Odczytuje oba zachowane podglądy środowiska uruchomieniowego w ramach dedykowanej tożsamości usługi Linux. |
| `omnitron service system-transition <operation>` | Nadzoruje przejrzane przejście pary systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` akceptuje również SHA-256 poprzedniego pliku `prepared.json` przy zastępowaniu niezgodnego, odrzuconego operatora bezpośredniego. |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Sprawdza lub odzyskuje starszą barierę etapu pasywnego podczas przejścia dostarczania systemu Linux |
| `omnitron service recover-installation` | Sprawdza lub odzyskuje przerwaną instalację usługi systemu operacyjnego |
| `omnitron service uninstall` | Zatrzymuje nadzorowanego demona i usuwa usługę |
| `omnitron service status` | Informuje, czy system operacyjny sprawuje nadzór i jaki stan zgłasza |

Przygotowanie domyślnie przypisuje obie role do wybranego zapieczętowanego środowiska uruchomieniowego. `--owner-runtime`
wybiera innego, już zainstalowanego i zweryfikowanego właściciela według jego pełnego skrótu SHA-256. Jego natywny
plik wykonywalny oraz zadeklarowane możliwości muszą spełniać wymagania wybranego backendu. Po przejrzanym
zamknięciu zainstaluj z tym samym skrótem właściciela, wybranym skrótem backendu oraz zakresem usługi.
Powtarzaj `service install --prepare` przy zatrzymanych usługach, aby przejrzeć różne
zainstalowane role. Zapisany plan musi nadal należeć do tej samej instancji, katalogu
wykonywania, zakresu i usług natywnych; jego zwalidowane środowisko prywatne jest zachowywane
dokładnie, w tym sekrety nieobecne w bieżącej powłoce. Nieprawidłowe zapisane rekordy
powodują odrzucenie przygotowania. Instalacja zachowuje ścisłe dopasowanie ról pod blokadą
operacji środowiska uruchomieniowego oraz wymaga zatrzymanych procesów i wyciszonych usług natywnych;
sam brak pliku PID nie wystarcza. Nie zatrzymuje usług, nie wybiera rozwiązania zapasowego ani nie
aktualizuje automatycznie możliwości starszego właściciela. Aktualizacje samego backendu wykorzystują `backend upgrade` i zachowują
bieżącego właściciela.

| Platforma | Zakres (`--scope user\|system`) | Co jest zapisywane |
| --------- | ------------------------------- | ------------------ |
| macOS | `user` (domyślnie dla master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` w trybie rezydentnym) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` w trybie rezydentnym) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` w trybie rezydentnym) |
| Linux | `system` (domyślnie dla slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` w trybie rezydentnym) |

**Restarty następują wyłącznie po awarii**, więc `up` i `down` zachowują swoje
dotychczasowe znaczenie. Bezpieczne `omnitron down` kończy się kodem 0 i pozostaje wyłączone;
awaria lub `SIGKILL` kończą się nieprawidłowo i powodują ponowne uruchomienie
(`KeepAlive={SuccessfulExit:false}` w launchd, `Restart=on-failure`
w systemd). Zainstalowanie usługi nie odbiera możliwości użycia `down`.

W trybie sprzężonym nadzorca uruchamia ten sam plik `daemon-entry.js`, który rozwidla `omnitron up`
— jedna ścieżka kodu demona z dwoma programami uruchamiającymi — a ten punkt
wejścia utrzymuje strażnika PID pojedynczej instancji, dzięki czemu oba nigdy nie zwiążą się
jednocześnie.

## SDK deweloperskie {#development-sdk}

Od wersji Omnitron 0.4.9 uruchomienie lub ponowne uruchomienie aplikacji źródłowej
odświeża przed startem jej istniejące konteksty esbuild. Naprawiona instalacja pakietu
jest rozwiązywana ponownie, nawet jeśli pliki źródłowe aplikacji nie uległy zmianie. CLI i RPC
zgłaszają sukces tylko dla aplikacji potwierdzonych jako działające; przed ponowną próbą
sprawdź nieudane lub trwające uruchomienie.

| Polecenie | Wynik |
| --- | --- |
| `omnitron sdk init` | Przygotowuje hook pnpm przestrzeni roboczej konsumenta oraz plik blokady dystrybucji |
| `omnitron sdk dev [checkout]` | Wybiera lokalne SDK i obserwuje je; `--stack <name>` włącza odświeżanie obserwowanych aplikacji lokalnych; `--reuse-only <digest>` ponownie wykorzystuje zweryfikowaną kompilację bez ponownego budowania |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Buduje SDK, uruchamia zatrzymane lokalne drzewo robocze na zweryfikowanej infrastrukturze i kontynuuje obserwowanie. Dodaj `--no-watch`, aby wykonać pojedyncze uruchomienie. |
| `omnitron sdk status [--stack <name>] [--explain]` | Weryfikuje importy i pokazuje aktywne źródło. W przypadku stosu porównuje jego artefakty wyjściowe SDK oraz bieżące generacje właściciela z zapisanymi potwierdzeniami odświeżenia. `--explain` uruchamia diagnostykę offline lokalnych metadanych rejestru, rewizji/drzewa checkoutu, pliku blokady/danych wejściowych, rozwiązanych wersji SDK oraz `previous.identity` (`device-changed-without-uuid`; nowe potwierdzenia macOS wiążą UUID woluminu APFS + inode) bez kontaktowania się z właścicielem (`admission: "not-checked"`). Obsługuje globalną flagę `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Potwierdza jedno świeże uruchomienie `preserve` (lub zmianę ograniczoną do zadeklarowanych `staticCheckoutFiles`) na niezmienionym, zaakceptowanym SDK z rejestru bez naruszania innych stosów. Akceptuje pełne identyfikatory commitów konsumenta w formacie małych liter SHA-1 (40 znaków hex) lub SHA-256 (64 znaki hex) zgodne z formatem obiektów repozytorium. |
| `omnitron sdk prepare [checkout] --check` | Sprawdza, czy kolejny wybór deweloperski wymaga migawki odzyskiwania. Pomiń `--check`, aby ją zachować w czasie, gdy konsumenci obsługują ruch. |
| `omnitron sdk reconcile --stack <name> --check` | Sprawdza zapisane uruchomienie SDK względem właściciela. Pomiń `--check`, aby potwierdzić przyjęte uruchomienie. |
| `omnitron sdk adopt --stack <name> --check` | Przy zatrzymanych konsumentach dokonuje przeglądu bieżących plików. `--review <digest>` akceptuje zweryfikowany stan i zachowuje wcześniejszą niepewną próbę w historii. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Przywraca lub przygotowuje zweryfikowane przejście zamrożonego SDK z rejestru z jawnymi artefaktami wycofania (weryfikując pełne identyfikatory obiektów konsumenta SHA-1/SHA-256; przy pierwszym przejściu bez wcześniejszego potwierdzenia SDK może zachować jedną dokładnie zakomitowaną łatkę `@omnitron-dev/prism` do wycofania w `plan.before.rollbackPatch`; ustaw `OMNITRON_SDK_INSPECTION_PNPM` na bezwzględną ścieżkę pliku binarnego pnpm podczas inspekcji sąsiedniego projektu lokalnego przypinającego inną wersję pnpm) |
| `omnitron sdk vendored` | Przywraca zakomitowane archiwa SDK oraz weryfikuje integralność ich pliku blokady, zainstalowanych plików i pakietów przechodnich |
| `omnitron sdk recover [--stack <name>]` | Przywraca zachowane bajty SDK oraz powiązania zależności bez ponownego budowania ani instalowania |

Każde polecenie akceptuje `--project-dir <path>`. Wybór deweloperski jest lokalny dla maszyny.
Obserwator działa na pierwszym planie w ramach `sdk dev`; zapisanie wyboru nie
tworzy obserwatora działającego w tle. Pozostaw to polecenie uruchomione lub wznów je po zakończeniu.

`recover` wymaga zachowanego przejścia ze zweryfikowaną własnością plików oraz zatrzymanych
aplikacji źródłowych. Z flagą `--stack` sprawdza również wskazany stos lokalny. Polecenie
odmawia nadpisania niepowiązanych zmian lub artefaktów wyjściowych, których własność nie została zapisana
przed przerwaną kompilacją lub instalacją. Odzyskiwanie przywraca bajty i powiązania; nie
uruchamia ponownie aplikacji ani nie potwierdza ich gotowości. Przed wznowieniem pracy sprawdź `sdk status`
oraz zweryfikowany stan stosu.

Od wersji Omnitron 0.4.9 `sdk status` weryfikuje również bieżące dane wejściowe
kompilacji Turbo, natywnego producenta Node oraz skróty danych wyjściowych. Zgłasza aktualną kompilację tylko
wtedy, gdy zgadzają się one z zapisanym punktem kontrolnym kompilacji. Zmienione źródła lub zależności,
niekompletna kompilacja albo starszy punkt kontrolny wymagają ponownego zbudowania za pomocą `sdk dev`; inspekcja
nigdy nie instaluje, nie buduje ani nie uruchamia ponownie aplikacji.

W przypadku stosu działającego na potwierdzonej instalacji SDK z rejestru `sdk status --stack`
weryfikuje również nowe generacje aplikacji utworzone przez łańcuch zaakceptowanych
aktualizacji środowiska uruchomieniowego `local-sync` (wykorzystując punkt odniesienia `registrySdk` tylko do odczytu
dołączony przez `runtime update prepare`, gdy dowiązana ścieżka `registeredPath` wskazuje na
jej fizyczny `root`, a obsługujące generacje, identyfikator właściciela, zachowany identyfikator zatrzymania oraz
inwentarz zgadzają się na etapach prepare, admit, restore i accept). `registrySdk` stanowi
wyłącznie bazowy dowód dla `sdk status --stack` — nigdy nie modyfikuje potwierdzeń
instalacji ani nie autoryzuje wyboru SDK, odzyskiwania, uzgadniania czy migracji, oraz
nie może zostać wystawiony przez przerwany plan, wycofanie, zwykłe zatrzymanie/uruchomienie,
`preservationRenewal` ani zmieniony checkout. Podczas zachowywania SDK wiersze postępu
raportują ukończone zwykłe pliki, dowiązania symboliczne oraz logiczne MiB najwyżej raz
na 2 sekundy (oraz raz na etapie `verify`).

Obserwowanie SDK wykorzystuje Xec Loader do monitorowania systemu plików. Od wersji Omnitron 0.4.9 obserwowane katalogi oraz współdzielone pliki podążają za grafem zadań Turbo; dane wejściowe Turbo decydują o tym, czy zmiana wymaga kompilacji. Deklaruj dane wejściowe kompilacji w Turbo, w tym generatory i współdzieloną konfigurację. Nieobsługiwane lub nieograniczone katalogi główne obserwacji powodują jawny błąd. Atomowe zapisy są wykrywane, zmiany są scalane, a edycje wykonane w trakcie kompilacji są przetwarzane po jej zakończeniu. Wygenerowane artefakty wyjściowe oraz zainstalowane zależności nie wywołują pętli ponownego budowania. Anulowanie zamyka obserwatory i czeka na zakończenie aktywnej kompilacji.
Zobacz [lokalny rozwój SDK i wdrożenia z rejestru](./releases.md#local-sdk-development-and-registry-deployments).

## Zarządzanie projektami {#project-management}

*Projekt* to jedno repozytorium z wieloma nazwanymi stosami. Zarejestruj repozytorium
raz; konfiguracje z podkatalogów dostarczają stosy do tego właściciela. Zobacz
[projekty i stosy](./projects.md), aby poznać zasady komponowania i bezpiecznej konsolidacji.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron project add <name> <path>` | Rejestruje repozytorium jednorazowo |
| `omnitron project configuration list <project>` | Wyświetla listę posiadanych źródeł konfiguracji |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importuje każdy stos źródłowy; opcjonalna flaga `--registration` zachowuje starszą przestrzeń nazw |
| `omnitron project configuration detach <project> <name>` | Przywraca zaimportowane źródło jako samodzielną rejestrację bez ponownego uruchamiania aplikacji |
| `omnitron project topology` (opcjonalnie projekt, `--stack <name>`) | Skonfigurowane zależności i ostrzeżenia dotyczące pokrycia; obsługuje globalną flagę `--json` |
| `omnitron project list` (alias `proj list`) | Wyświetla listę zarejestrowanych projektów |
| `omnitron project remove <name>` | Wyrejestrowuje projekt (nie usuwa plików) |
| `omnitron project scan` | Skanuje inicjalizatory aplikacji i raportuje ich wymagania infrastrukturalne |

Aliasy: `omnitron proj` działa tak samo jak `omnitron project`.

## Zarządzanie stosami {#stack-management}

*Stos* (*stack*) to nazwane środowisko w ramach projektu (typowe wartości: `dev`, `staging`, `prod`). Stosy zawężają wdrożenia i infrastrukturę do podzbioru aplikacji projektu.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Wszystkie stosy we wszystkich projektach (filtrowanie za pomocą `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Utworzenie nowego stosu (`-t, --type local\|remote\|cluster`, domyślnie `local`; `-a, --apps` rozdzielone przecinkami nazwy lub `all`, domyślnie `all`) |
| `omnitron stack delete <project> <stack>` | Usunięcie stosu |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status poszczególnych aplikacji w stosie (oraz opcjonalne oczekiwanie na potwierdzenie zdalnego wdrożenia) |
| `omnitron stack progress <project> [stack]` | Najnowsza obserwacja zdalnego transferu dla każdego stosu, węzła i aplikacji, wraz z identyfikatorem operacji oraz ewentualnym identyfikatorem wydania |
| `omnitron stack diagnose <project> <stack>` | Sprawdzenie tylko do odczytu wymagań wstępnych i planowanych zmian przed uruchomieniem |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Podgląd lub potwierdzenie przez administratora [zachowanych obserwacji kontenerów](#revalidate-local) (`--checkout-restart` stanowi pomost dla starszego lokalnego backendu sprzed obsługi odzyskiwania po restarcie bramki checkoutu). Pozostawia aplikacje zatrzymane lub uruchomione w zastanym stanie. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Podgląd lub potwierdzenie przez administratora [lokalnego przeładowania modułu Lua bramki](#reload-local-gateway) na działającym lokalnym stosie z drzewa roboczego z zachowanymi kontenerami (`--revalidate` wykonuje sprawdzenie po restarcie Dockera). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Przegląd lokalnej zmiany bramki po zimnym starcie bez uruchamiania aplikacji.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Pobranie brakującego wydania ze skonfigurowanego magazynu, weryfikacja dopuszczenia na docelowym hoście oraz przygotowanie archiwów na stosie lokalnym lub zdalnym |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Uruchomienie stosu. Jawnie wskazane wydanie staje się trwałym lokalnym wyborem. Kolejne uruchomienia używają go ponownie. Z opcją `--infrastructure preserve` flagi `--add-application` / `--return-expansion` stosują lub cofają rozszerzenie o pojedynczą aplikację. |
| `omnitron stack start <project> <stack> --working-tree` | Uruchomienie zatrzymanego stosu lokalnego z przypisanego mu źródła i wyczyszczenie wybranego wydania. Stosy oparte wyłącznie na wydaniach odrzucają tę opcję. |
| `omnitron stack resume <project> <stack>` | Wznowienie zachowanego wydania na węzłach po potwierdzonym zatrzymaniu klastra. Wyniki częściowe i niepotwierdzone kończą się niezerowym kodem wyjścia. Poszczególne węzły można sprawdzić w wyjściu `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Sprawdzenie każdego celu za pomocą `--dry-run`. Domyślnie zatrzymuje aplikacje i kontenery, zachowując wolumeny. Dodaj `--keep-infrastructure`, aby zatrzymać aplikacje przy jednoczesnym zachowaniu kontenerów i ich własności. Do wykonania użyj tego samego trybu i skrótu digest. |
| `omnitron stack runtime <project> <stack>` | Wyświetlenie szczegółów środowiska uruchomieniowego (kontenery, porty) |

Zatrzymanie serwisowe dotyczące wyłącznie aplikacji wyłącza również automatyczne wznawianie aplikacji i zachowuje wybrane wydanie. Restart backendu lub właściciela nie uruchamia go ponownie; należy użyć jawnego polecenia `stack start`. Oba tryby zatrzymania współdzielą te same uprawnienia, przegląd, barierę wykonania oraz potwierdzenia dla poszczególnych węzłów. Starszy węzeł zdalny, który nie potrafi potwierdzić zachowania stanu, blokuje przygotowanie zamiast otrzymywać destrukcyjny tryb awaryjny. Zobacz [potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops).

### Po lokalnym restarcie Dockera {#revalidate-local}

Jeśli te same kontenery są ponownie zdrowe, ale ich obserwowana generacja uległa zmianie, administrator może zweryfikować zebrane dowody na działającym backendzie. Wymagany jest zarejestrowany stos lokalny będący właścicielem swojej infrastruktury, zachowana alokacja oraz istniejące zatwierdzenie uruchomienia w trybie preserve.

```bash
omnitron --json stack revalidate sample dev
```

Porównaj projekt, stos, identyfikatory kontenerów i zmiany w podglądzie. Przed podjęciem decyzji o potwierdzeniu sprawdź `data.launch`.

| Co się zmieniło? | `data.launch` | Skutek potwierdzenia |
| --- | --- | --- |
| Zatwierdzenie nadal pasuje | `unchanged` | Zapisane zatwierdzenie uruchomienia pozostaje aktualne. |
| Różni się wyłącznie natywna obserwacja | `renew` | Omnitron odnawia zatwierdzenie na podstawie tej obserwacji. |
| Poprzedniego uruchomienia nie można odtworzyć z nowych dowodów | `separate-review-required` | System monitorowania otrzymuje nową obserwację. Zapisane uruchomienie pozostaje bez zmian. |

Jeśli uruchomienie wymaga osobnego przeglądu, sprawdź je za pomocą `omnitron stack start sample dev --infrastructure preserve --dry-run`.

Aby potwierdzić, przekaż dokładny skrót `data.digest` do polecenia `omnitron stack revalidate sample dev --review <digest>`. Spowoduje to ponowną inspekcję kontenerów. Zastąpienie kontenera albo zmiana właściciela, konfiguracji lub powiązania ingressu blokuje potwierdzenie. Żaden z tych kroków nie uruchamia aplikacji, nie aprowizuje kontenerów, nie wybiera wydania ani nie wykonuje migracji.

### Przeładowanie lokalnego modułu Lua bramki {#reload-local-gateway}

Na działającym, niezależnie posiadanym lokalnym stosie z drzewa roboczego z zachowanym kontenerem bramki administrator może przejrzeć i przeładować pojedynczy istniejący plik `lua/*.lua` (uprawnienia `0644`) zmieniony między dwoma różnymi 40-znakowymi commitami Git bez zatrzymywania aplikacji i zastępowania kontenera.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Podgląd odczytuje oba commity z lokalnych obiektów Git, weryfikuje, czy HEAD, indeks Git oraz zamontowane na żywo pliki są zgodne z `--to`, waliduje cztery montowania bramki tylko do odczytu (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`) i zwraca `operation: "reload"` (lub `"adopt"`, gdy wcześniej potwierdzone przeładowanie oczekuje już tylko na uzgodnienie przez monitor) wraz z 64-znakowym skrótem SHA-256 `digest`. Potwierdź za pomocą `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Przeładowanie testuje konfigurację OpenResty, zapisuje prywatne potwierdzenie intencji w pliku `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, wysyła jeden sygnał `HUP`, oczekuje na zastępcze procesy robocze pod tym samym procesem nadrzędnym i odnawia zapisane zatwierdzenie uruchomienia tylko wtedy, gdy `launch` ma wartość `renew`. Jeśli potwierdzenie RPC zostanie utracone podczas zatwierdzania, CLI kończy działanie z niezerowym kodem wyjścia i `outcome: "unknown"` oraz nie ponawia próby automatycznie; przed podjęciem kolejnego działania sprawdź ponownie stos i podgląd.

W przypadku wyłączonego stosu lokalnego użyj `--retained-stop <uuid>` z bieżącym zakończonym zatrzymaniem `--keep-infrastructure` (zimne zatrzymanie bramki, podczas którego nie działa żaden aktywny monitor infrastruktury, ustawia `coldGateway: true` w `stack stop --keep-infrastructure --dry-run` i wymaga niezależnego potwierdzenia inwentarza oraz jawnego `--review <digest>`, zapisując `retainedGatewaySha256`). Flagi `--revalidate` i `--retained-stop` wzajemnie się wykluczają, a `--retained-stop` musi być identyfikatorem UUID v4 zapisanym małymi literami. Sprawdź identyfikator każdego zachowanego kontenera, czas uruchomienia i skrót Lua. Podczas dodawania `--review <digest>` zachowaj te same commity i UUID zatrzymania. Podgląd i potwierdzenie raportują `savedStart: null` oraz `launch: "separate-review-required"`. Aplikacje pozostają zatrzymane. Potwierdzenie bramki nie autoryzuje SDK, kopii zapasowej ani migracji bazy danych.

### Ponowne uruchomienie z zachowaną infrastrukturą {#restart-with-preserved-infrastructure}

W przypadku zachowanego wydania przed wykonaniem sprawdź uruchomienie z zachowaniem infrastruktury:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Po przejrzanym zatrzymaniu użyj zwróconego skrótu digest dokładnie dla tego uruchomienia:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Uruchomienie z zachowaniem infrastruktury ponownie weryfikuje dopuszczenie wydania oraz natywne dowody infrastruktury. Pomija aprowizację, konfigurację, migracje, przesyłanie zasobów statycznych oraz aprowizację środowiska; niezgodność powoduje odrzucenie uruchomienia. Zmiana środowiska uruchomieniowego lub ścieżki instalacji może unieważnić wcześniejszy skrót digest, wymagając świeżego przeglądu.

Polecenie `stack stop --keep-infrastructure` trwale wybiera politykę zachowania infrastruktury. Zwykłe uruchomienie lub autostart nie mogą po cichu zastąpić jej uzgadnianiem. Jawne `--infrastructure reconcile` to osobno przeglądana operacja aprowizacji, konfiguracji i migracji. Granicę odpowiedzialności opisano w sekcji [własność infrastruktury](./infrastructure.md#infrastructure-ownership).

Przed pierwszym uruchomieniem lub po zmianie środowiska:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Ten sam raport pojawia się w Console w sekcji **Stosy → Diagnoza**. Wyjście JSON zawiera pola `checkedAt`, `durationMs`, `status`, ustrukturyzowane `checks` oraz jawne pokrycie `deferred`. Kod wyjścia `0` oznacza, że sprawdzenia wymagań wstępnych zakończyły się pomyślnie, ewentualnie z planowanym utworzeniem zasobów lub pobraniami; `1` oznacza wykrycie blokad; `2` oznacza niekompletne dowody lub niepowodzenie żądania. Pomyślne sprawdzenie wymagań wstępnych nie potwierdza poprawności migracji bazy danych ani uruchomienia aplikacji. Nie jest wykonywana żadna aprowizacja ani migracja.

Lokalne sprawdzenia Dockera obejmują zadeklarowaną własność kontenerów, zmiany specyfikacji, stan zdrowia, dostępność obrazów i nazwanych wolumenów, montowania bind oraz konflikty portów na hoście. Zdalne sprawdzenia hosta docelowego pozostają jawnie niekompletne; uzupełniających dowodów dostarczają polecenia `infra inspect` oraz `node check`. Konfiguracja projektu to konfiguracja załadowana przez demona; przeładuj ją po edycji plików konfiguracyjnych projektu.

### Przenoszenie zatrzymanego stosu na zweryfikowany węzeł {#move-a-stopped-stack}

| Polecenie | Co ustala |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Przechwytuje przenośne deklaracje wdrożeniowe na zakwalifikowanej maszynie budującej. |
| `omnitron stack review-host-bindings <project> <stack>` | Odczytuje publiczną konfigurację hosta i skróty digest jednostek dla wydania i odbiorcy. |
| `omnitron host-config attest <profile>` i `omnitron host-config receive <ticket>` | Poświadcza zainstalowaną konfigurację prywatną i autoryzuje krótkotrwałą pasywną instalację na linuksowym odbiorcy. |
| `omnitron stack install-host-configs <project> <stack>` | Instaluje zweryfikowane konfiguracje hosta przy użyciu biletu odbiorcy. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Weryfikuje wydane subadresy sieci głównej Monero względem portfela, używając solonych odcisków odczytywanych ze standardowego wejścia. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Przegląda wydanie i odbiorcę zatrzymanego stosu. Przekazanie zwróconego skrótu digest do `--review` zapisuje to rozmieszczenie (potwierdzenie uruchamia stos za pomocą `stack confirm-start --journal-run <ids...>`). |

Decyzja o rozmieszczeniu identyfikuje miejsce docelowe. Po uruchomieniu zweryfikuj stan środowiska uruchomieniowego i dane aplikacji. [Cykl życia wydania](./releases.md)

## Cykl życia aplikacji {#app-lifecycle}

Polecenie `omnitron watch` kontroluje obserwację źródeł dla jednej aplikacji. Użyj `omnitron watch status <app>`, aby sprawdzić jej rejestrację (wypisując `Source build <state> · attempt <N> · accepted <N|none>`, gdy jest obecna), `omnitron watch suspend <app>`, aby ją wstrzymać podczas działania procesu, oraz `omnitron watch resume <app> <receipt>`, aby przywrócić tę rejestrację dla przyszłych zmian.

Polecenia te przyjmują argument `[app]`. Bez podania aplikacji działają
na **wszystkich** zarządzanych aplikacjach.

`start`, `stop` i `restart` emitują wyłącznie wyjście tekstowe i odrzucają `--json` oraz
`OMNITRON_OUTPUT=json` przed rozpoczęciem akcji. Użyj `omnitron list --json`,
aby uzyskać ustrukturyzowany podgląd wynikowego stanu aplikacji.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron start [app]` | Uruchamia wskazaną aplikację przez działającego demona. Uruchomienie dla całej floty może również uruchomić zatrzymanego demona. |
| `omnitron stop [app] [-f]` | Zatrzymuje wybrane aplikacje. Przekaż `--force`, aby wymusić zatrzymanie. |
| `omnitron restart [app]` | Zatrzymanie + uruchomienie |
| `omnitron reload [app]` | Sekwencyjnie przeładowuje nadzorowane procesy potomne dla wskazanej aplikacji bootstrapowej, zatrzymując się przy pierwszym błędzie procesu potomnego, zmianie tożsamości lub 30-sekundowym limicie czasu kontroli kondycji. Aplikacje klasyczne są restartowane. Bieżące polecenie zbiorcze wywołuje pełny restart. |

Użyj pełnej nazwy aplikacji, takiej jak `omnitron start project/test/api` lub `omnitron stop project/test/api`, aby ograniczyć żądanie do jednej grupy procesów. Istniejąca aplikacja korzysta ze swojej zarejestrowanej definicji uruchomienia, również po przeładowaniu projektu. Krótka nazwa współdzielona przez dwa stosy wymaga od operatora wybrania pełnej nazwy. Gdy brakuje zarejestrowanego uchwytu, start i restart przyjmują deklarację z pasującego projektu i stosu. Jeśli nazwane uruchomienie nie może połączyć się z demonem, kończy działanie z błędem. Uruchomienie demona za pomocą `omnitron up` może również uruchomić jego skonfigurowane stosy. Użyj `omnitron stop all`, aby odnieść się do każdej zarządzanej aplikacji. Operacje te wymagają responsywnego demona. Zawsze potwierdzaj obserwowany stan aplikacji za pomocą `omnitron list --json` po komunikacie o niedostępności demona lub zerwanym połączeniu zamiast ponawiać próby na ślepo. Użyj `omnitron down` do jawnego zatrzymania demona.

Nazwane `stop` steruje bieżącą grupą procesów; **nie** utrwala
wykluczenia aplikacji we włączonym stosie. Późniejsze uruchomienie stosu lub odzyskiwanie podczas startu systemu
może ponownie uruchomić tę aplikację. Nie traktuj pomyślnego potwierdzenia zatrzymania jako
gwarancji, że port lub tożsamość obciążenia pozostaną dostępne dla zamiennika.
`stack stop` zapisuje trwałą intencję dla **całego stosu**; nie zastępuje
wykluczenia jednej aplikacji przy jednoczesnym utrzymaniu aktywności jej aplikacji równorzędnych. [Kontrakt
właściciela o ograniczonym zakresie](./backend-handoff.md#owner-compatibility) zapewnia
barierę niższego poziomu, ale publiczny cykl życia poszczególnych aplikacji nie udostępnia jeszcze
tej gwarancji.

## Informacje {#information}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Jeden wiersz na aplikację, następnie po jednym na proces topologii |
| `omnitron status` | Przegląd całego demona (aplikacje, czas działania, lider, infrastruktura) |
| `omnitron config [--json]` | Wypisuje rozwiązaną konfigurację ekosystemu |
| `omnitron init [--force]` | Zapisuje konfigurację startową w bieżącym katalogu. Nadpisanie istniejącej konfiguracji wymaga potwierdzenia lub jawnego `--force`. |
| `omnitron init --existing --check` | Podgląd deklaracji frameworka i konfiguracji dla istniejącego pakietu lub przestrzeni roboczej. |
| `omnitron init --existing` | Zapisuje pustą konfigurację aplikacji i stosu na potrzeby rejestracji. |

Anulowanie monitu o nadpisanie za pomocą Ctrl+C zachowuje istniejącą konfigurację i kończy działanie ze statusem `130`. Nieinteraktywne zastąpienie wymaga `--force`. Od wersji Omnitron 0.4.15 flagi `--automation`, `--database` i `--service` wybierają niezależne możliwości dla nowego [szablonu startowego projektu](./projects.md#choose-a-project). W przypadku istniejących przestrzeni roboczych postępuj zgodnie z [przewodnikiem rejestracji](./projects.md#bring-an-existing-project).

**Odczytywanie wierszy podrzędnych `omnitron list`.** Każdy wcięty wiersz stanowi
jeden wpis topologii procesów aplikacji, a dwie z jego kolumn przekazują
informację, której nie odda pojedyncza liczba.

Wpis puli — deklarujący `instances > 1` — uruchamia kilka
procesów, a wiersz wypisuje jeden z ich identyfikatorów PID, więc wyświetla też
aktualną liczbę działających workerów: `transform (worker) ×2`. Gdy ta liczba
odbiega od zadeklarowanej w topologii, jest wyświetlana jako `×1/2` na
żółto; `doctor` zgłasza tę samą rozbieżność jako wynik diagnostyczny.

`RST` wyświetla `-`, a nie `0`, gdy nic nie zlicza restartów tego wiersza.
Nadzorca przechowuje licznik restartów dla każdego procesu potomnego, a pula nie jest
procesem potomnym nadzorcy, więc dla wiersza puli uczciwą odpowiedzią jest to, że nie jest
śledzona. `0` sprawiłoby, że „nigdy nie restartowano” i „niezliczane”
wyglądałyby identycznie.

`UPTIME` to czas działania procesu, którego PID wyświetla wiersz —
a nie całej aplikacji. Proces potomny zrestartowany godzinę temu w aplikacji działającej
od tygodnia pokazuje jedną godzinę.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Polecenie korzysta z tych samych ograniczonych kolektorów co widok **System** w Console. Nazwany węzeł jest odpytywany przez uwierzytelnioną sieć mesh. Wyjście JSON zawiera cel, czasy zbierania, kompletność oraz pełną migawkę. Sprawdź `snapshot.unanswered`, aby zobaczyć błędy poszczególnych kolektorów. Kod wyjścia 1 oznacza niedostępny, nieaktualny lub częściowy odczyt albo zegar hosta zbyt daleko wysunięty do przodu. Wyjście JSON nadal zawiera każdy udany pomiar.

Uruchomienie stosu również ujawnia swój wynik w JSON. `outcome: "confirmed"` wymaga działającego stosu, obecności każdej zgłoszonej aplikacji w stanie online oraz braku brakującej infrastruktury lub węzłów. Częściowa odpowiedź zawiera zasoby, których dotyczy problem, i ustawia kod wyjścia 1. Przekroczenie limitu czasu transportu pozostawia wynik niepotwierdzony. Przed ponowieniem żądania sprawdź stan stosu i historię wdrożeń.

## Monitorowanie {#monitoring}

Tryb rezydentny korzysta z niezależnych usług właściciela oraz guardiana backendu. Zobacz [zastępowanie backendu](./backend-handoff.md#independent-os-supervision), aby poznać szczegóły przygotowania, odzyskiwania po awarii, zakresu systemowego i granic awarii właściciela.

### `omnitron logs [app]` {#omnitron-logs-app}

Śledzi logi. Pomiń `[app]`, aby odczytać własny log demona.

| Opcja | Efekt |
| ------ | ------ |
| `-f, --follow` | Przesyła strumieniowo nowe wpisy |
| `-n, --lines <N>` | Pokazuje ostatnie N wpisów (domyślnie `50`) |
| `-l, --level <lvl>` | Minimalny poziom ważności dla `trace`, `debug`, `info`, `warn`, `error` lub `fatal`. Użyj `unknown` lub poziomu zdefiniowanego przez aplikację, aby uzyskać dokładne dopasowanie. |
| `-g, --grep <pattern>` | Filtruje według wyrażenia regularnego komunikatu |
| `--file` | Odczytuje z plików logów (automatyczny fallback, gdy demon jest offline) |
| `--status` | Pokazuje status lokalnego przechwytywania, trwałej kolejki i zatwierdzania w bazie danych |
| `--node <name-or-id>` | Odczytuje zreplikowane rekordy z wybranego zdalnego węzła w rejestrze; nigdy nie przełącza się awaryjnie na pliki lokalne |

Użyj pełnego uchwytu aplikacji do diagnostyki produkcyjnej:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` rozwiązuje nazwę węzła lub unikalny prefiks ID przez rejestr i korzysta
z tego samego kontraktu `OmnitronLogs.streamLogs` co Console. `--node` i `--file`
wzajemnie się wykluczają. Pomiń `--node` dla maszyny lokalnej. Wyjście JSON rejestruje
źródło i węzeł; pusty wynik nie dowodzi, że nie wystąpiło żadne żądanie.

### `omnitron monit` {#omnitron-monit}

Interaktywny pulpit terminalowy pokazujący na żywo stan poszczególnych procesów, użycie CPU, pamięć RSS
oraz liczniki restartów. Naciśnij `q`, aby wyjść; odrzuca `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Złożony raport kondycji demona i aplikacji ze wskaźników `titan-health`.
Pomiń `[app]`, aby uzyskać pełne podsumowanie demona; obsługuje `--json` i kończy działanie niezerowym kodem wyjścia,
gdy ogólny stan jest zdegradowany lub niezdrowy.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Migawka bieżącego użycia CPU, pamięci, opóźnień, liczników RPC oraz potwierdzenia zapisu
metryk (`storage.status`). Obsługuje `--json`.

| Opcja | Efekt |
| --- | --- |
| `--local-postgres-waits` | Sprawdza zagregowane oczekiwania, liczniki tabel, rozmiar całej bazy danych `databaseBytes`, rozmiary relacji (`metrics_samples`, `logs`, `sync_ingested`) oraz rozmiary i skany indeksów `metrics_samples` przy użyciu lokalnego profilu PostgreSQL płaszczyzny sterowania |

### `omnitron telemetry reset` {#telemetry-reset}

Administratorzy mogą resetować metryki i logi operacyjne oddzielnie w CLI lub w Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administratorzy mogą podejrzeć rozmiar wybranej historii za pomocą `--dry-run` (domyślnie). `--scope` przyjmuje wartości `metrics`, `logs` lub `both`. `--review` i `--receipt` wymagają małych liter w identyfikatorze UUID v4 i nie można ich łączyć ze sobą ani z `--dry-run`; zduplikowane flagi `--scope`, `--review` lub `--receipt` oraz nadmiarowe argumenty pozycyjne są odrzucane. Reset trwale usuwa tę historię dla wszystkich aplikacji w bazie danych PostgreSQL kontrolera (`public.metrics_samples` i/lub `public.logs`), w tym zsynchronizowane kopie. Rekordy audytu, potwierdzenia synchronizacji, pliki logów, kopie zapasowe oraz zdalne bazy danych pozostają nienaruszone. Zakolejkowane lub nowe wpisy mogą pojawić się po resecie.

Potwierdź jednorazowo za pomocą `--review <uuid>` w tej samej sesji i zakresie w ciągu dwóch minut. Błędy walidacji przed uruchomieniem zgłaszają `outcome: "not-started"`. Jeśli odpowiedź potwierdzająca zostanie utracona, CLI kończy działanie ze statusem `1` i zwraca `{ scope, outcome: "unknown", receiptCommand }`; sprawdź `--receipt <uuid>` z tym samym zakresem zamiast powtarzać reset.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Sprawdza kondycję zgłaszaną przez aplikację, zadeklarowaną gotowość oraz dostępność HTTP/TCP.
Działający proces lub kod HTTP 200 nie może nadpisać nieudanej kontroli aplikacji. Bez
nazwy aplikacji obejmuje każdą lokalną aplikację oraz zadeklarowaną infrastrukturę stosu.

Użyj `omnitron --json health-check [app]`, aby uzyskać ten sam ustrukturyzowany raport. Zarówno
tryb tekstowy, jak i JSON kończą działanie ze statusem 1, gdy dowolna kontrola jest zdegradowana lub niezdrowa;
wyjście JSON zachowuje poszczególne kontrole oraz ich przyczyny.

### `omnitron discover` {#omnitron-discover}

Skanuje lokalne kontenery Docker oraz zarejestrowane hosty SSH przez
`OmnitronDiscovery.scanAll`, aby wykryć procesy i kontenery zarządzane przez Omnitron,
które nie są jeszcze śledzone w rejestrze. Przydatne przy przejmowaniu istniejącej floty.

## Skalowanie {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Zmienia rozmiar jednej zadeklarowanej puli procesów w działającej aplikacji bootstrapowej. Nazwa
procesu jest wymagana; aplikacje klasyczne oraz procesy typu singleton nie mogą mieć zmienianego rozmiaru.
Liczba musi być dodatnią bezpieczną liczbą całkowitą. Stała pula akceptuje wartości od 1 do skonfigurowanego
`maxInstances` (zadeklarowanego rozmiaru, gdy maksimum nie jest skonfigurowane).
Pula automatyczna zachowuje swój zadeklarowany rozmiar początkowy jako minimum i używa skonfigurowanego
maksimum albo czterokrotności rozmiaru początkowego, gdy je pominięto.

Zmienia to przynależność w czasie wykonywania do momentu restartu. Nie przepisuje konfiguracji
aplikacji; restart przywraca zadeklarowany rozmiar, a automatyczne skalowanie pozostaje
aktywne. Wynik zwraca obserwowaną liczbę dla wybranej puli. W przypadku agentów
`omnitron --json scale <app> <count> --process <name>` zwraca żądanie,
obserwację oraz `lifetime: "until-restart"`. Jeśli wysłane żądanie przekroczy limit czasu lub
jego wynik jest nieznany, sprawdź tę pulę przed ponowną próbą.

Właściciel musi rozgłaszać `processPoolResize@1`. Starszy właściciel odrzuca żądanie
bez zmiany aplikacji. Aktualizacja samego backendu nie dodaje tej
możliwości do działającego właściciela.

## Diagnostyka {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Jeden przebieg po całej instalacji, raportujący problemy wraz z
dowodami, które je identyfikują, oraz poleceniem, które je naprawia.

Odczytuje bazę danych bezpośrednio, a nie przez daemona,
ponieważ daemon, któremu brakuje schematu, nadal doskonale
odpowiada na wywołania RPC.

**Co analizuje.** Identyfikator `id` każdego wyniku zaczyna się od obszaru,
z którego pochodzi, więc ta tabela jest tą samą listą, której używa wyjście:

| Obszar | Co sprawdza |
| ---- | ---------------- |
| `daemon` | Czy odpowiada, jak szybko, czy niedawno uruchamiał się ponownie oraz czy agreguje metryki |
| `app` | Zarządzane aplikacje i ich podprocesy oraz deklarowane porty w zestawieniu z portami, na których faktycznie odpowiadają |
| `disk` | Wolne miejsce w systemie plików instancji oraz kondycja Linux RAID lub NVMe. [Sprawdź alert przestrzeni dyskowej](./diagnostics.md#host-storage-health). |
| `infra` | Kontenery infrastruktury, aktualność ich natywnych sond (`infra.health-probe`), zapas pojemności pamięci masowej/MinIO (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), ich opublikowane porty oraz kontenery odłączone od stosu |
| `db` | Osiągalność, tabele wymagane przez daemona, oczekujące migracje oraz rozmiar i fragmentacja tabel `public.logs` oraz `public.metrics_samples` (w tym wiek najstarszego wiersza i wskazówka podglądu `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Źródła nowsze niż wynik ich kompilacji, źródła nigdy niekompilowane oraz daemon starszy niż kompilacja, na której działa |
| `webapp` | Czy konsola jest serwowana i czy jej proxy dociera do daemona |
| `logs` | Jeden komunikat dominujący w błędach z danego dnia; dominujące powtórzenia, gdy żaden pojedynczy komunikat nie przeważa; wiersze zapisane dwukrotnie; operacja ponawiana bez limitu |
| `alerts` | Włączone reguły alertów, których wyrażenie nigdy nie może się uruchomić |
| `metrics` | Czy w ogóle docierają jakiekolwiek odczyty CPU lub pamięci |
| `project` | Konfiguracja każdego projektu w rejestrze, odczytywana z pliku zamiast z daemona |
| `auth` | Które metody RPC odpowiadają bez poświadczeń oraz czy daemon jest osiągalny spoza tego hosta |
| `doctor` | Sprawdzenie, które zawiodło z własnej winy, aby luka nigdy nie pozostała niezauważona |

| Opcja | Działanie |
| ------ | ------ |
| `--json` | Wyjście czytelne maszynowo (zobacz poniżej) |
| `--volumes-only` | Kontrola zamontowanych woluminów na żądanie (grupowana po odcisku gniazda, identyfikatorze urządzenia i systemu plików, z wykrywaniem `capacityVaries`) |
| `--compare-volumes <file>` | Porównanie bieżących obserwacji zamontowanych woluminów z zapisaną migawką JSON z `--volumes-only` |

Kod wyjścia wynosi `1`, gdy dowolny wynik ma poziom ważności `error`, dzięki czemu
sprawdza się jako bramka CI.

**Co oznacza „nie znaleziono problemów”.** Sprawdzenie, które nie może zostać uruchomione, jest
raportowane osobno od takiego, które się wykonało i nic nie znalazło:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Nieosiągalna baza danych unieruchamia pięć kolejnych sprawdzeń, a
nieodpowiadający daemon — siedem. Bez tej sekcji
cicha luka i czysty wynik wyglądają na wyjściu identycznie, mimo że kierują
operatora w przeciwne strony.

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

`ok` oznacza „nic nie znaleziono”; `complete` oznacza „sprawdzono
wszystko”. Bramka odczytująca wyłącznie `ok` nie odróżni zdrowej
instalacji od niezbadanej.

Wyniki mają stabilny `id` — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` itd. Wpis `skipped` podaje
identyfikator, pod którym raportowałoby dane sprawdzenie, lub `prefix.*`, gdy sprawdzenie
raportuje kilka identyfikatorów.

`project.config-unloadable` warto znać, zanim będzie potrzebny:
daemon odmawia uruchomienia przy konfiguracji, której nie potrafi załadować,
zamiast startować bez aplikacji, więc ten wynik odpowiada temu, co zakomunikowałoby nieudane
`omnitron up` w katalogu tego projektu. Sprawdzenie
odczytuje pliki zamiast pytać daemona, ponieważ daemon
trzymający konfigurację załadowaną godziny temu nie wie, że
plik został od tamtej pory zmodyfikowany.

### `omnitron storage roots` {#omnitron-storage-roots}

Podgląd lub zapis lokalnych dla instancji identyfikatorów systemu plików (`device` + `inode`) na potrzeby
opcjonalnych wsadowych rezerwacji pamięci masowej kontrolera (można je wstępnie ustawić przez
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` oraz
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Dodaj `--native`, aby wskazać bezpośrednio natywny host lokalny. W zarządzanym głównym
daemonie ze skonfigurowanymi katalogami wirtualnymi te katalogi główne aktywują także
[ochronę rezerwy metryk kontrolera](./observability.md#virtual-host-reserve-protection).
Zobacz [Katalogi główne pamięci masowej i rezerwacje wsadowe](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Szczegółowa diagnostyka aplikacji — udostępnione usługi, rozkład
zużycia pamięci, oczekujące żądania.

| Opcja | Działanie |
| ------ | ------ |
| `--graph` | Wygeneruj bieżący graf zależności DI zamiast podsumowania pamięci/usług |
| `--format <mermaid|dot|json>` | Format grafu (domyślnie `mermaid`) |
| `--focus <token>` | Ogranicz graf do jednego tokenu oraz jego domknięcia |
| `--direction <ancestors|descendants|both>` | Kierunek domknięcia (domyślnie `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Wywołaj metodę RPC na zarządzanej aplikacji:

```bash
omnitron exec api users findById u_42
```

Argumenty są parsowane jako JSON, gdy wyglądają jak JSON, w przeciwnym razie
jako ciągi znaków.

### `omnitron env <app>` {#omnitron-env-app}

Pokaż rozwiązane zmienne środowiskowe aplikacji (po połączeniu nadpisań projektu,
stosu oraz konkretnej aplikacji), domyślnie z ukrytymi wartościami sekretów. Obsługuje
`--json`.

| Opcja | Działanie |
| --- | --- |
| `--reveal` | Pokaż wartości sekretów jawnym tekstem (tylko `admin`; wywołuje `OmnitronDaemon.revealEnv` i zapisuje wpis w dzienniku audytu) |

## Zdalne daemony {#remote-daemons}

Do węzłów lokalnych i zdalnych stosuj te same [sprawdzenia ról i procesów](#check-a-running-node).

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Zarejestruj węzeł zdalny (domyślny port `9700`) |
| `omnitron remote remove <alias>` | Wyrejestruj |
| `omnitron remote list` | Wyświetl listę zarejestrowanych węzłów zdalnych |
| `omnitron remote status <alias\|uuid> [--health]` | Sprawdź działające role, obserwacje właściciela i procesy aplikacji po aliasie lub dokładnym UUID zarejestrowanego węzła (przekaż `--health`, aby uwzględnić bieżącą kondycję daemona/aplikacji z ograniczonymi kodami błędów) |

## Operacje na flocie {#fleet-operations}

Agregacja po wszystkich węzłach zdalnych (oraz lokalnym daemonie).

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron fleet status` | Status w całej flocie |
| `omnitron fleet health` | Kondycja w całej flocie |
| `omnitron fleet metrics` | Zagregowane metryki w całej flocie |
| `omnitron fleet list` | Lista członków floty z aktualnością sygnału heartbeat oraz aktywnymi rewizjami blokady rozmieszczania |
| `omnitron fleet drain <member-id> [--apply]` | Podgląd (domyślnie) lub założenie blokady rozmieszczania na dokładny punkt końcowy; działające procesy pozostają uruchomione |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Podgląd lub zdjęcie blokady rozmieszczania, gdy członek ma aktualny sygnał heartbeat (`<= 30s`) i pasującą rewizję |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Podgląd lub zdjęcie blokady rozmieszczania na członku offline i oznaczenie go jako offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Zweryfikuj wcześniej opublikowaną lokalną pulę zasobów statycznych względem przypiętych bajtów żądania i potwierdzenia |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Obserwuj bezpośrednie przejście systemu Linux bez zatrzymywania obciążeń |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Przeprowadź lub sprawdź przejście systemu Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `status`) |

Dla zarejestrowanego systemu Linux postępuj zgodnie z opisem [dostarczania i przejścia](./cluster.md#linux-system-delivery).
W przypadku zasobów aplikacji zobacz [przygotowanie i publikację bramki](./releases.md#prepare-gateway).

## Klaster (wybór lidera) {#cluster-leader-election}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron cluster status` | Potwierdzony autorytet, powód, aktualność dzierżawy, epoka oraz operacje odgrodzone odbiorcą. Obsługuje `--json` |
| `omnitron cluster step-down` | Zwolnij bieżącą dzierżawę jako administrator |

Operacje klastrowe wymagają `cluster.enabled: true` w
konfiguracji daemona.

## Sekrety (szyfrowane w spoczynku) {#secrets-encrypted-at-rest}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron secret set <key>` | Zapisz sekret przy użyciu ukrytego wejścia terminala lub stdin |
| `omnitron secret set <key> --stdin` | Jawne wejście stdin na potrzeby automatyzacji |
| `omnitron secret get <key>` | Odczytaj odszyfrowany sekret |
| `omnitron secret list` | Wyświetl listę wszystkich kluczy (wartości ukryte) |
| `omnitron secret delete <key>` | Usuń sekret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Atomowo zmaterializuj lub zrotuj `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` wewnątrz `0700`) z jednego sekretu JSON ze skarbca `{ "user", "password" }` na potrzeby [ograniczonych kontroli kondycji JSON-RPC](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` łączy się z wybranym aktywnym lokalnym kontrolerem,
wykonuje jeden odczyt ze skarbca, waliduje `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) oraz
drukowalne tokeny poświadczeń ASCII (odrzucając `"`, `#`, `\` i `:` w `user`),
serializuje współbieżnych pisarzy przez katalog przejściowy `0700` `.{name}.pending`,
wykonuje `fsync` na pliku i katalogu nadrzędnym oraz atomowo zmienia nazwę `health.netrc`
na docelową. Odrzuca dowiązania symboliczne, twarde dowiązania, niezarządzane pliki, błędne uprawnienia/UID-y lub
rozmiar > 4096 bajtów; przerwany zapis pozostawia `.{name}.pending`, blokując nowe
synchronizacje, dopóki operator nie zweryfikuje zakończenia i nie wyczyści katalogu przejściowego. Zamontuj katalog
nadrzędny w kontenerze tylko do odczytu zamiast bindować bezpośrednio sam plik.

Daemon przechowuje zaszyfrowaną kopertę w swoim magazynie stanu SQLite; dawny
`~/.omnitron/secrets.enc` jest starszym źródłem migracji. Działający daemon jest właścicielem
zapisów do skarbca. Odrzucony zapis RPC nigdy nie przechodzi awaryjnie do zmiany jego plików.

Pomiń wartość, aby wprowadzić ją bez echa w terminalu, lub przekaż ją z bezpiecznego
źródła na stdin. Wejście jest ograniczone do 64 KiB; pojedynczy końcowy znak LF lub CRLF jest usuwany.
Puste wejście oraz kolidujące źródła pozycyjne/`--stdin` są odrzucane. Wartości pozycyjne
pozostają obsługiwane, ale emitują ostrzeżenie, ponieważ historia powłoki i argumenty
procesu mogą je ujawnić. `secret get` celowo wypisuje wartość; używaj go
tylko wtedy, gdy takie wyjście jest zamierzone.

Przechowuj referencje w konfiguracji projektu, na przykład
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referencje ograniczają,
która aplikacja otrzymuje wartość. Nie umieszczaj poświadczeń w plikach źródłowych,
paczkach frontendowych ani argumentach poleceń. Szyfrowanie w spoczynku nie znosi
konieczności ochrony hasła skarbca, kopii zapasowych stanu i konta na hoście.

Zdalne wdrażanie przesyła rozwiązaną konfigurację i środowisko migracji przez
kanał stdin SSH narzędzia Xec, zamiast osadzać poświadczenia w argumentach poleceń.
Istniejąca dzierżawa wdrożeniowa nadal odgradza te operacje. Konfiguracja węzła
jest materializowana w prywatnych plikach (0600), aby aplikacje mogły restartować się niezależnie
od kontrolera; administrator tego hosta może ją odczytać. Wyjście migracji
korzysta ze wspólnego redaktora diagnostycznego, jednak aplikacje nadal muszą unikać samodzielnego
wypisywania wartości sekretów. Nieudane lub przerwane migracje nie są automatycznie
ponawiane: sprawdź ich dziennik przed podjęciem decyzji o ponownym uruchomieniu.

## Wdrażanie {#deployment}

### Wdrażanie projektu — `omnitron deploy [project]` {#stack-deployment-and-rollback}

Polecenie `omnitron deploy [project]` uruchamia zarejestrowany jednoetapowy potok
wdrożeniowy (sprawdzany względem zmiennej `OMNITRON_DEPLOYMENT_TARGET` — zobacz
[Zweryfikuj potwierdzenie wdrożenia](./releases.md#deployment-target)) albo natywną,
zrecenzowaną podmianę niezmiennego wydania:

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

Zbudowane wydanie można też wdrożyć lub wycofać bezpośrednio za pomocą
`omnitron stack start <project> <stack> --release <id>`. Powrót do poprzedniego
wydania wykorzystuje ten sam zrecenzowany przepływ pracy z podaniem poprzedniego identyfikatora. W przypadku stosu lokalnego
zobacz [Przypnij lokalny stos](./releases.md#pin-a-local-stack).

Polecenia `omnitron deploy app` oraz `omnitron rollback` są zachowanymi odmowami: kończą działanie
z niezerowym kodem wyjścia bez wprowadzania zmian w aplikacjach, ponieważ ich dawna ścieżka dla pojedynczej aplikacji nie potrafiła
ani zainstalować żądanej wersji, ani przywrócić wcześniejszego artefaktu. Odpowiadające im
mutacje RPC również odmawiają wykonania przed dokonaniem jakichkolwiek zmian w bazie danych lub procesach.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Zbuduj artefakt aplikacji bez jego dostarczania ani uruchamiania. Aby zbudować wydanie
wraz z commitami źródłowymi, manifestami i bramkami, użyj `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Wyświetl adresy onion usług ukrytych Tor dla każdego kontenera Tor na tej maszynie
lub zawęź wynik do pojedynczego `[project]` i `[stack]`. Obsługuje globalną flagę `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktura {#infrastructure}

Zarządzaj kontenerami infrastrukturalnymi (Postgres / Redis / MinIO /
niestandardowe) udostępnianymi zgodnie z konfiguracją `omnitronConfig.infrastructure` danej aplikacji.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron infra up` | Utwórz i uruchom wszystkie usługi infrastrukturalne |
| `omnitron infra down` | Usuń kontenery należące do bieżącej konfiguracji samodzielnej i zachowaj ich wolumeny. Starsza opcja `--volumes` jest odrzucana. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Sprawdź ten host lub rozwiąż zarejestrowany stos i pokaż jego lokalne kontenery albo zdalne obserwacje dla poszczególnych węzłów. [Odczytywanie inwentarza](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Wyświetl logi jednej lub wszystkich usług infrastrukturalnych |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwórz powłokę PostgreSQL lokalnego stosu lub jednorazowo uruchom zapytanie SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwórz powłokę Redis lokalnego stosu lub wykonaj polecenie Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Z opcją `--stack` przejrzyj (`--dry-run`), wykonaj (`--review` + `--request-id` po zatrzymaniu aplikacji z opcją `--keep-infrastructure`) lub sprawdź (`--status`) migracje za pośrednictwem zarejestrowanego właściciela stosu (`OmnitronProject`); dodaj `--release <id> --ledger <file>` dla przygotowanych lokalnych migracji wydania z rejestrami per program. Bez opcji `--stack` w samodzielnym ekosystemie uruchom skrypty `pnpm run migrate` w przestrzeni roboczej w kolejności zależności. Zobacz [Migracje bazy danych](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Odtwórz posiadane kontenery z użyciem ich istniejących wolumenów. |

Bezpośrednie mutacje infrastruktury wymagają instalacji samodzielnej. W przypadku projektów deklarujących nazwane stosy użyj cyklu życia projektu i stosu do tworzenia lub usuwania kontenerów. Zarejestrowany węzeł wymaga przyjęcia za pośrednictwem protokołu cyklu życia klastra. Bezpośrednie operacje na kontenerach weryfikują własność i przed usunięciem używają zaobserwowanego identyfikatora Docker ID.

## Potoki (automatyzacja Xec) {#pipelines-xec-automation}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron pipeline check <file>` | Zweryfikuj definicję JSON oraz jej graf zależności w trybie offline |
| `omnitron pipeline list` | Wyświetl listę wszystkich potoków |
| `omnitron pipeline show <id>` | Sprawdź jedną definicję oraz jej bieżącą rewizję |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Utwórz definicję JSON lub zastąp jej zrecenzowaną rewizję bez nadpisywania współbieżnych edycji |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Zapisz stabilne, zrecenzowane żądanie bez jego wykonywania |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Przejmij i uruchom przygotowane żądanie jednokrotnie |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Kontynuuj od zrecenzowanego punktu kontrolnego bez ponownego odtwarzania ukończonej pracy |
| `omnitron pipeline reconcile <runId>` | Sprawdź zdalne potwierdzenia uruchomienia bez zlecania nowej pracy |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Odczytaj bieżącą rewizję i prześlij ją do wykonania |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Sprawdź kroki, próby, status, zachowane wyjście oraz opcjonalną weryfikację potwierdzenia powłoki |
| `omnitron pipeline cancel <runId>` | Zażądaj anulowania i poczekaj na posiadane wykonanie |

Wszystkie metody RPC potoków wymagają roli `admin`. Parametry są danymi, a nie podstawieniami kodu źródłowego. Nieudane, anulowane oraz przerwane uruchomienia zwracają niezerowy kod wyjścia polecenia statusu. Zobacz [Automatyzacja Xec](./automation.md), aby zapoznać się z definicjami, limitami i zachowaniem odzyskiwania.

## Kopie zapasowe {#backups}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron backup create [database]` | Tworzy kopię zapasową jednej bazy danych lub wszystkich lokalnie aprowizowanych baz danych stosu bez podania argumentu |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Przechwytuje bieżącą zawartość obiektową jednego zasobnika |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Przechwytuje tożsamość onion jednego stosu |
| `omnitron backup full` | Odwiedza bazy danych stosów, zadeklarowane zasobniki MinIO, klucze Tor oraz stan demona na tym hoście |
| `omnitron backup list` | Wyświetla listę kopii zapasowych wraz z ich identyfikatorem, stosem, celem i zasobnikiem |
| `omnitron backup restore <id>` | Przywraca kopię do zapisanego źródła |
| `omnitron backup schedule <target> <cron>` | Planuje harmonogram dla jednej bazy danych, wszystkich baz (`all`) lub pełnego przebiegu (`full`) |
| `omnitron backup schedules` | Wyświetla skonfigurowane harmonogramy, ich ostatni wynik oraz następne uruchomienie |
| `omnitron backup unschedule <target>` | Usuwa harmonogram |

Aby pominąć jedną lokalną bazę danych w cyklicznym przebiegu `all` lub `full`, skonfiguruj
[wykluczenie zaplanowanej bazy danych](./configuration.md#scheduled-database-exclusions)
na demonie, który jest właścicielem jej harmonogramu. Polecenie `omnitron backup schedules` wskazuje
bazy danych dostępne wyłącznie do ręcznego tworzenia kopii zapasowych. Jego wyjście JSON zawiera wczytane
`scheduledDatabaseExclusions` oraz `excludedDatabases` dla każdego przebiegu. Ręczne wywołanie
`omnitron backup create catalog/dev/cache` nadal przechwytuje wybraną bazę danych.

W przypadku kopii zapasowych zasobów należy jawnie podać projekt i stos. Infrastruktura zachowana
podczas zatrzymania procesów zapisujących aplikacji pozostaje adresowalna. Demon weryfikuje
własność kontenera i korzysta z jego niezmiennego identyfikatora. Indeks archiwów zapisuje
projekt, stos oraz zasobnik; przywracanie odrzuca niedostępne źródło zamiast
wybierać inny stos. Starsze archiwa bez metadanych pochodzenia wymagają dokładnie
jednego kwalifikującego się celu lokalnego. Starsze archiwa obiektowe odnoszą się do zasobnika `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Tworzenie i przywracanie wymagają uprawnień administratora. Klienci CLI oraz Console współdzielą
kontrakt Netron `OmnitronBackups`; `createArtifactBackup` przyjmuje
`{ project, stack, kind: 'storage-objects', bucket }` lub
`{ project, stack, kind: 'tor-keys' }`.

Przebieg `full` raportuje każdy cel niezależnie, w tym niezadeklarowane inwentarze zasobników
oraz błędy. Obejmuje on aprowizowane zasoby na demonie odbierającym;
nie kontaktuje się automatycznie ze zdalnymi demonami. Inwentarz zasobników MinIO pochodzi
z zadeklarowanych w stosie `buckets`. Jawne przechwytywanie artefaktów może wskazać inny
zasobnik w tej samej aprowizowanej usłudze.

Zawartość obiektów jest przesyłana strumieniowo przez współdzielony potok kopii zapasowych z ograniczoną współbieżnością.
Każda operacja posiada własny, prywatny katalog poświadczeń; poświadczenia nie pojawiają się w
argumentach poleceń hosta. Migawka jest publikowana dopiero po zakończeniu transferu oraz walidacji
archiwum. Zmiany inwentarza podczas kopiowania, nieobsługiwane nazwy obiektów oraz nazwy
kolidujące w przenośnym systemie plików powodują jawny błąd.

Te archiwa obiektowe zachowują bieżące bajty, a nie historię wersji S3, polityki,
metadane obiektów czy tagi. Pełny przebieg nie jest atomową migawką obejmującą wszystkie usługi.
Gdy wymagana jest spójność na poziomie aplikacji, należy wstrzymać procesy zapisujące. Przywracanie nadpisuje
zarchiwizowane klucze, pozostawia pozostałe klucze nienaruszone i wymaga istnienia zasobnika. Jeśli przywracanie
zostanie przerwane, przed wznowieniem procesów zapisujących należy uzgodnić stan miejsca docelowego.

Zrzuty baz danych wykorzystują prywatny plik roboczy oraz jeden termin końcowy dla procesu lokalnego,
kompresji, zapisu plików i publikacji. Domyślny budżet czasowy transferu bazy danych wynosi
30 minut na zrzut lub przywrócenie. Skonfiguruj go na każdym demonie zgodnie z opisem w
[polityce kopii zapasowych baz danych](./configuration.md#database-backup-policy). Plik docelowy
jest tworzony na wyłączność; istniejący plik nigdy nie zostaje nadpisany. Zawartość pliku oraz
katalog nadrzędny są synchronizowane przed potwierdzeniem pomyślnej publikacji. Jeśli publikacji
lub indeksowania nie można potwierdzić, kompletny plik docelowy zostaje zachowany, a błąd
wskazuje ścieżkę pliku oraz niepewność operacji. Przed powtórzeniem operacji sprawdź tę ścieżkę oraz indeks kopii zapasowych.

Historyczne rekordy `.meta.json` są usuwane dopiero po tym, jak indeks SQLite trwale
potwierdzi tę samą tożsamość i metadane. Błąd bazy danych, konfliktujący rekord lub
nieudane usunięcie pliku powodują zachowanie źródła do późniejszej próby. Chroni to indeks;
nie weryfikuje natomiast, czy archiwum może przywrócić dane swojej aplikacji.

Nieudane żądania, częściowe przechwycenie oraz pusty przebieg przechwytywania zwracają niezerowy kod
wyjścia CLI. Operacje przywracania i modyfikacji harmonogramów wymagają pozytywnego potwierdzenia.
Polecenia odczytu odróżniają brak danych diagnostycznych od pustego indeksu i nadal
pokazują nieobjęte stosy, gdy nie istnieją żadne kopie zapasowe ani harmonogramy. Wcześniejszy nieudany
zaplanowany przebieg pozostaje ostrzeżeniem w skądinąd pomyślnym zapytaniu o status.

`omnitron backup schedules` raportuje efektywny budżet transferu bazy danych oraz
`databaseFreshness` (`source: 'postgres-index'`, dzieląc zinwentaryzowane lokalne
bazy PostgreSQL na `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, a także `unreachableStacks` i `inventoryIncomplete`,
uwzględniane również w `omnitron backup list`) obok
harmonogramów i ich ostatnich wyników; `--json` zwraca te same dane diagnostyczne.
Przekroczony budżet oznacza nieudaną operację, nigdy udaną kopię częściową.
Przywracanie PostgreSQL ignoruje osobiste pliki startowe `psql` i zatrzymuje się na pierwszym błędzie SQL.
Ani błąd SQL, ani przekroczenie limitu czasu nie wycofuje instrukcji już zastosowanych w
celu: przywracanie nie jest pojedynczą transakcją. Utrzymuj procesy zapisujące zatrzymane i
sprawdź miejsce docelowe przed podjęciem decyzji o ponownym przywracaniu lub odzyskiwaniu
w inny sposób.

Zakończenie działania lokalnego klienta Docker nie dowodzi, że jego polecenie wewnątrz kontenera zostało
zatrzymane. Potok raportuje nierozwiązane czyszczenie zamiast deklarować zakończenie.
Budżet bazy danych dotyczy każdego zrzutu lub przywrócenia PostgreSQL na tym demonie;
transfery S3 oraz archiwa Tor mają osobne limity. Nadpisania dla poszczególnych baz danych oraz
zweryfikowane terminowanie procesów `exec` wewnątrz kontenera nie są zaimplementowane.

### Inspekcja i uzgadnianie pojedynczej operacji {#backup-operation-recovery}

**Dostępne od wersji Omnitron 0.4.13.** Polecenia te udostępniają istniejący
kontrakt operacyjny `OmnitronBackups`. Korzystają one z tych samych potwierdzeń co kontroler;
nie istnieje osobny rejestr zadań CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` wyświetla listę nieukończonych prób tworzenia i przywracania kopii zapasowych. Z pełnym identyfikatorem UUID
odczytuje tę próbę, włącznie z jej historią końcową. Inspekcja jest wyłącznie do odczytu.
Anulowanie i uzgadnianie wymagają uprawnień administratora oraz dokładnej wersji rewizji,
która została sprawdzona. Nieaktualna rewizja kończy się błędem bez pobierania nowszej i
powtarzania akcji.

`reconcile` obserwuje to samo wykonanie; nigdy nie powtarza zrzutu ani przywracania.
`cancel` prosi właściciela o zatrzymanie tej próby i oczekuje na jego ograniczone czasowo potwierdzenie.
Pomyślne uzgodnienie może zwrócić **nieudaną** kopię zapasową: oznacza to, że jej zatrzymane
wykonanie zostało potwierdzone, a nie że utworzono archiwum. Nieukończony lub nieznany
wynik zwraca niezerowy kod wyjścia oraz `BACKUP_OUTCOME_UNCONFIRMED`, z pełnym
potwierdzeniem w błędzie JSON. Nieprzejrzana próba zachowuje swoją blokadę zasobu. Żadne z poleceń nie promuje
niekompletnego archiwum ani nie wymyśla identyfikatora kontenera, gdy jego utworzenie nie zostało potwierdzone.

W backendzie zbudowanym z `982499fb` wygasły transfer bazy danych otrzymuje
kod `BACKUP_DEADLINE_EXCEEDED`. Przed podjęciem działania odczytaj jego `state`. Potwierdzenie `failed`
oznacza, że wykonanie się zakończyło. Potwierdzenie `unknown` oznacza, że termin
upłynął, a wykonanie nadal wymaga uzgodnienia. Identyfikator UUID operacji łączy
potwierdzenie z diagnostyką demona zawierającą fazę transferu i liczbę bajtów
archiwum. We wcześniejszych kompilacjach sprawdź pasujący zaplanowany przebieg lub błąd demona,
gdy potwierdzenie zgłasza jedynie `BACKUP_FAILED`.

### Przegląd kopii zapasowej o nieznanym stanie {#backup-unknown-review}

**Dostępne od wersji Omnitron 0.4.13.** Gdy uzgadnianie po stronie wykonawcy nie może ustalić
wyniku kopii zapasowej bazy danych, administrator może użyć `omnitron backup acknowledge`,
aby zezwolić na nową kopię zapasową bez deklarowania, że poprzednia zakończyła się powodzeniem, niepowodzeniem lub została zatrzymana:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Polecenie zapisuje uwierzytelnionego aktora, powód, znacznik czasu oraz przejrzaną
rewizję w oryginalnym potwierdzeniu. Jego stan pozostaje `unknown`; nie ma
dowodu ukończenia ani certyfikowanego archiwum. Istniejące archiwa oraz nierozwiązane pliki
robocze pozostają nienaruszone. Stary identyfikator operacji nie może zostać uruchomiony ponownie. **Nowe** ID kopii zapasowej może
zająć bazę danych, podczas gdy przywracanie i inne operacje na tym zasobie pozostają zablokowane
do czasu, aż natywne uzgodnienie potwierdzi, że stare wykonanie zostało zatrzymane lub nie istnieje.
Kontroler odmawia przeglądu, dopóki nadal jest właścicielem próby lub przygotowuje
przekazanie środowiska uruchomieniowego. `backup operations` nadal wyświetla przejrzane próby o nieznanym stanie.

Zerowy kod wyjścia potwierdza jedynie, że przegląd został zatwierdzony. Po przerwanej
odpowiedzi sprawdź oryginalne potwierdzenie zamiast powtarzać decyzję z
nowszą rewizją. Anulowanie oraz uzgadnianie zachowują własne kontrole wyników.

W przypadku kontrolera starszego niż to RPC, `--offline` korzysta z tego samego dziennika operacji.
Wymaga zatrzymania wszystkich zarządzanych usług w ramach standardowego cyklu życia,
czystego zamknięcia zapisanego właściciela wraz z natywnym dowodem procesu oraz wybranego środowiska uruchomieniowego
obsługującego przegląd kopii zapasowych. Polecenie **nie** zatrzymuje usług samo. Przed użyciem tej ścieżki przygotuj
okno serwisowe oraz plan wycofania; standardowe polecenie online
nie wymaga zatrzymania usług na obsługującym je kontrolerze.

Po zapisaniu przeglądu wybór środowiska uruchomieniowego, wymiana backendu oraz odzyskiwanie
odrzucają kontroler, który nie potrafi zachować jego historii oraz ograniczenia przywracania.
Wycofanie zmian musi zachować kompatybilny backend, nawet jeśli wydania aplikacji lub
właściciel wykonania wrócą do swoich poprzednich wersji. Jest to decyzja dopuszczenia,
a nie naprawa brakującego potwierdzenia wykonania.

Harmonogramy utrzymują się pomiędzy restartami demona; nie działają, gdy demon jest wyłączony.
Aktywne przechwytywanie, przywracanie oraz zaplanowana retencja blokują przekazanie backendu. Przygotowanie
wstrzymuje dopuszczanie harmonogramów, a przerwane przekazanie ponownie uzbraja utrwalone harmonogramy.

Omnitron 0.4.9 zabezpiecza również jawne operacje `OmnitronBackups.deleteBackup`.
Usuwanie archiwów jest asynchroniczne, więc usuwanie dużych plików nie zatrzymuje
RPC ani sygnałów heartbeat. Przywracanie i usuwanie jednego archiwum są serializowane; niezależne
archiwa pozostają niezależne. Usunięcie jest potwierdzane dopiero po usunięciu jego plików oraz
wpisu w indeksie. W razie błędu sprawdź zgłoszony identyfikator przed ponowną próbą:
pliki mogą już nie istnieć, podczas gdy indeks zachowuje nieukończone czyszczenie.
Wyświetlanie listy nigdy nie kończy takiego usuwania niejawnie.

## Kubernetes {#kubernetes}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Wyświetla pody Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Skaluje wdrożenie |

## Węzły (maszyny infrastruktury) {#nodes-infrastructure-machines}

Rejestruj maszyny fizyczne / wirtualne na potrzeby operacji na flocie i
zdalnych wdrożeń. W odróżnieniu od `remote daemons` — węzły to cele SSH,
na których demon może być uruchomiony lub nie.

| Polecenie | Efekt |
| --------- | ----- |
| `omnitron node list` (alias `ls`) | Zarejestrowane węzły i ostatnio zaobserwowana łączność. `--json` zwraca pełne identyfikatory w `data.nodes`. |
| `omnitron node add ...` | Rejestruje węzeł (zobacz flagi poniżej) |
| `omnitron node update <id> ...` | Aktualizuje węzeł |
| `omnitron node remove <id>` (alias `rm`) | Usuwa węzeł |
| `omnitron node check [id]` | Sprawdzenie łączności (wszystkie węzły, jeśli pominięto) |
| `omnitron node ssh-keys` | Wyświetla dostępne klucze SSH z `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspekcja historycznych niezweryfikowanych metryk; tylko dla administratora |
| `omnitron node alert-drill <node> [--reconnect]` | Kolejkuje i weryfikuje [oznaczony incydent testowy](./observability.md#alert-drill) z jednego workera w rejestrze. Wymaga uprawnień administratora. |

Użyj `omnitron --json node list` do automatyzacji floty. Każdy węzeł zawiera swój pełny identyfikator, punkty końcowe, środowisko uruchomieniowe, tagi oraz najnowszy status. Status null oznacza, że kontroler nie ma jeszcze żadnej obserwacji. To samo polecenie działa także ze starszymi kontrolerami.

Narzędzia przeglądarkowe i CLI interpretujące surowe wyniki sprawdzania węzłów mogą importować
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` oraz typy `OmnitronCheck` /
`OmnitronFinding` z `@omnitron-dev/omnitron/node-check`. Klasyfikują one
każdą obserwację jako `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
dzięki czemu przekroczenia czasu SSH lub zniekształcone wyjście nigdy nie są błędnie interpretowane jako `not-installed` lub
`not-running`.

W przypadku uwierzytelniania kluczem SSH rejestr węzłów przechowuje odwołanie do pliku lub zaszyfrowany klucz prywatny. Odczyt lub edycja węzła wyświetla **Zachowaj zapisany klucz** dla klucza osadzonego. Zmiana hosta, portu lub konta SSH węzła wymaga jawnego wyboru poświadczeń. Istniejące klucze osadzone są przenoszone do sejfu podczas uruchamiania. Jeśli sejf jest niedostępny, oryginalne poświadczenie jest zachowywane na potrzeby odzyskiwania, a kontroler zgłasza oczekującą migrację.

`node reconcile` działa w trybie tylko do odczytu, chyba że podano `--restore`. Porównuje zachowane
próbki źródłowe z bazą PostgreSQL przy użyciu oryginalnego znacznika czasu, wartości oraz znormalizowanych
etykiet. Pasujące próbki są ponownie wykorzystywane; brakujące próbki są przywracane w ramach trwałej
transakcji pamięci masowej Titan. Źródło akceptuje dowód dopiero po zatwierdzeniu tej transakcji.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

Flaga `--pages` ma domyślną wartość `1` i akceptuje zakres `1..2000`; jedna strona zawiera co najwyżej 256 wpisów
i 2 MiB. Wyjście JSON zawiera liczniki, nierozwiązane wiersze źródłowe oraz obiekt
`continuation`. Wznów jego `after`, `through` i `epoch` za pomocą `--after`, `--through` oraz
`--epoch`. Po nieudanym potwierdzeniu ponów próbę z tym samym kursorem. Powtórzenie
zakończonej naprawy nie tworzy nowych próbek.

Źródło musi obsługiwać protokół uzgadniania. Starszy węzeł bez
niezweryfikowanych wpisów odpowiada operacją pustą (no-op). Dla starszego węzła z lukami przygotuj
kompatybilną aktualizację lub zweryfikowanego workera konserwacyjnego; polecenie nie wykonuje po cichu
kodu SSH. Zobacz [uzgadnianie historycznych potwierdzeń metryk](./cluster.md#reconcile-historical-metric-receipts).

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
Potok jest czytany do znaku EOF; jeden końcowy znak LF/CRLF jest usuwany, natomiast spacje są zachowywane.
Dane wejściowe są ograniczone do 64 KiB. Sekrety nigdy nie są przekazywane jako argumenty wiersza poleceń.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

W przypadku `node update` sekret dotyczy zarejestrowanej metody uwierzytelniania węzła, chyba że
`--ssh-auth` jawnie ją zmienia. Dzięki temu istniejący węzeł uwierzytelniany kluczem otrzymuje hasło
do klucza bez konieczności powtarzania `--ssh-auth key`.

## Webapp (interfejs Console) {#webapp-console-ui}

| Polecenie | Efekt |
| --------- | ----- |
| `omnitron webapp build` | Buduje pakiet React + Vite |
| `omnitron webapp start [-f]` | Uruchamia Console i włącza autostart; `-f, --force` jawnie zastępuje kontener należący do tej instancji |
| `omnitron webapp stop` | Zatrzymuje Console tej instancji i wyłącza autostart |
| `omnitron webapp status` | Odczytuje stan kontenera i opublikowany adres |
| `omnitron webapp open` | Otwiera Console, uruchamiając ją tymczasowo w razie potrzeby bez zmiany autostartu |

Omnitron 0.4.13 zapewnia jeden cykl życia Console dla CLI i demona. Polecenie start używa
lokalnego gniazda administratora obsługującego demona oraz jego skonfigurowanych portów i
polityki publikacji. Polecenia status i stop sprawdzają Dockera niezależnie, więc awaria
backendu nie uniemożliwia zatrzymania powiązanej z nim Console. Aktywna, zweryfikowana aktualizacja środowiska uruchomieniowego
rezerwuje zmiany w Console do czasu, aż jej potwierdzenie osiągnie stan końcowy.
Te lokalne operacje cyklu życia używają natywnego blokowania macOS/Linux.

Wszystkie pięć poleceń obsługuje globalną flagę `--json`. Wyjście budowania zawiera `distPath` oraz
`durationMs`; wyjście podprocesu budującego jest przechwytywane. Start raportuje zaobserwowane
`running`, `healthy`, `port`, `url` i `autoStart`; stop raportuje `stopped` oraz
`autoStart`. Wartość null dla `autoStart` oznacza, że nie istniała żadna zapisana konfiguracja demona do
zaktualizowania. Open czeka na systemowy program uruchamiający przeglądarkę i raportuje `browserOpened`
oraz informację, czy najpierw uruchomiono Console.

Błędy cyklu życia rozróżniają `outcome: "not-started"` (na przykład gdy demon
jest nieobecny), `"unknown"` (operacja na kontenerze nie powiodła się i mogła wprowadzić częściowe
zmiany) oraz `"applied"` (akcja Console zakończyła się pomyślnie, ale kolejny krok,
taki jak otwarcie przeglądarki systemowej, nie powiódł się). Wynik applied
nie oznacza wycofania zmian. Sprawdź `omnitron --json webapp status` przed ponowną próbą.


## Baza wiedzy (MCP) {#knowledge-base-mcp}

| Polecenie | Efekt |
| --------- | ----- |
| `omnitron kb mcp` | Uruchamia serwer MCP stdio dla asystentów AI |
| `omnitron kb index [--full] [--watch]` | Ponownie indeksuje bazę wiedzy |
| `omnitron kb status` | Stan zdrowia i statystyki indeksu KB |
| `omnitron kb query <question>` | Testuje zapytanie względem bazy wiedzy (KB) |

## Kody zakończenia {#exit-codes}

| Kod | Znaczenie |
| --- | --------- |
| `0`  | Sukces |
| `1`  | Ogólny błąd (demon nieosiągalny, błąd autoryzacji/RPC, błąd konfiguracji, niespełniona bramka lub bloker) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, niezgodność sumy kontrolnej `migrate verify`, niedostępny `OmnitronCluster` w `cluster status` lub niekompletne dowody `stack diagnose` / `release status` |
| `130` | Przerwano przez `Ctrl+C` (`SIGINT`) |

W połączeniu z wyjściem `--json` wystarcza to do sterowania dowolnym potokiem CI lub
agenta.

## Wskazówki {#tips}

- **`omnitron --json status | jq ...`** — przekieruj potokiem do jq na potrzeby dowolnego
  skryptowalnego sprawdzenia.
- **`omnitron logs my-app -f --grep error`** — zawęź śledzenie na bieżąco do
  częstego wzorca.
- **`omnitron exec my-app users findById '"u_42"'`** — zwróć uwagę na
  ujęty w cudzysłowy ciąg JSON dla argumentu.
- **`omnitron status` przed `up`** — sprawdzenie, co już
  działa, zapobiega przypadkowemu podwójnemu uruchomieniu.
- **`omnitron --json`** w przepływach pracy agentów — nigdy nie parsuj
  stylowanego wyjścia; nie jest ono stabilne.

## Wydania {#releases}

`omnitron release` buduje i weryfikuje artefakty z commitów projektu oraz środowiska
uruchomieniowego. Zobacz [Wydania i weryfikacja](./releases.md), aby poznać polecenia budowania, atestacji,
transferu do magazynu artefaktów oraz retencji.

Użyj `omnitron release status <project>`, aby zobaczyć bieżące stany stosów, osiągalność
węzłów oraz liczbę aplikacji obok ich ostatnich zarejestrowanych wdrożeń.
`--json` przenosi te same dowody. Kod wyjścia `2` sygnalizuje niekompletną odpowiedź,
w tym niezgłoszoną tożsamość bieżącego wydania; nie wolno tego traktować jako
„nic nie wdrożono”. `release list` i `show` opisują artefakty kontrolera
oraz historię audytu, a nie deklarację, że te artefakty aktualnie działają.

`omnitron release status <project> --inspect-installed` dodaje jawną inspekcję
tylko do odczytu zachowanych archiwów każdego stosu, bootstrapu oraz zgłoszonej kompilacji
frameworka. Nie restartuje aplikacji ani nie zmienia ich dowodów uruchomienia. Suma SHA-256
archiwum i liczba bajtów identyfikują każde pasujące wydanie w katalogu; modyfikacje,
niejednoznaczne dopasowania oraz niedostępne backendy węzłów pozostają widoczne. JSON przechowuje te
wyniki w `installed`, oddzielnie od zweryfikowanych potwierdzeń uruchomienia i historii audytu.
Pasujący bootstrap jest sprawdzeniem częściowym, a nie dowodem całego zainstalowanego lub załadowanego kodu.
Operacja jest dostępna dla obserwatorów i ograniczona limitami węzłów, archiwów oraz czasu.

## Dodatkowe polecenia operacyjne {#additional-operational-commands}

| Polecenie | Zachowanie i ważne opcje |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uruchamia narzędzie kont projektu na zdalnym stosie. `--username` tworzy konto i zapisuje wygenerowane hasło w skarbcu; `--show` oraz `--census` służą do jego inspekcji. `--remove` wymaga identyfikatora konta. Projekt dostarcza swój model ról oraz implementację narzędzia. |
| `omnitron stack maintenance <project> <stack> [action]` | Domyślnie odczytuje blokadę serwisową bramy. `on --minutes 15` ustawia blokadę ograniczoną czasowo; `off` ją zwalnia. |
| `omnitron remote restart <alias> <app>` | Restartuje wskazaną aplikację na zarejestrowanym zdalnym demonie. |
| `omnitron fleet rollout import <runtimes...>` | Dopisuje zapieczętowane kompilacje dla systemu Linux na koncie kontrolera. Identyczne importy ponownie wykorzystują niezmienny wpis w katalogu. |
| `omnitron fleet rollout builds` | Wyświetla commity z katalogu, architektury, wersje Node oraz skróty (digesty). Obsługuje `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Zapisuje partię i rozpoczyna kwalifikację. `--stage` dystrybuuje pasujące kompilacje z katalogu. `--apply` zatwierdza plan po zakwalifikowaniu wszystkich węzłów. `--wait` śledzi kwalifikację lub aktywację. Użyj `--request-id <uuid>` do idempotentnego zgłoszenia. |
| `omnitron fleet rollout apply <id>` | Rozpoczyna zweryfikowaną aktualizację zarządzanego backendu w zaplanowanej kolejności. |
| `omnitron fleet rollout status [id]` | Odczytuje zapisany plan oraz wynik każdego serwera. Użyj `--wait`, aby go śledzić. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Weryfikuje niepewny wynik na podstawie bieżących dowodów z węzła (użyj `--superseded-by` przy uzgadnianiu względem nowszego zapieczętowanego commita). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | Polecenia dostarczania systemu Linux dla zarejestrowanych maszyn, dopuszczania odbiorników oraz pasywnego odzyskiwania blokady etapu (stage-fence). Zobacz [Dostarczanie systemu Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Zachowuje niezmienne pule zasobów statycznych między wydaniami na zdalnym węźle lub lokalnie (`--local`). Zobacz [Niezmienne pule zasobów statycznych](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokalny przepływ pracy opiekuna przez gniazdo Unix do dwustronnego zatwierdzania starszych powiązań infrastruktury za pomocą Ed25519 + X25519. Zobacz [Zachowane powiązania infrastruktury](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Sprawdza lokalnie zainstalowane interfejsy CLI dostawców Agent Studio oraz gotowość adapterów. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Łączy lokalny adapter subskrypcji z obszarem roboczym projektu lub pokojem planowania. Zobacz [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Buduje i instaluje Omnitron na zarejestrowanych węzłach. Zacznij od `--dry-run`; `--keep` kontroluje liczbę zachowanych wersji. Brudne drzewo robocze wymaga `--allow-dirty`. |
| `omnitron secret generate <key>` | Generuje sekret w skarbcu bez wypisywania jego wartości. `--bytes` przyjmuje 16–1024, domyślnie 32; `--encoding` przyjmuje base64, base64url lub hex. |
| `omnitron secret copy <from> <to>` | Kopiuje wartość między kluczami w skarbcu bez jej wypisywania. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generuje sparowane hasło RPC oraz wartość uwierzytelniania bitcoind. Wymaga `--user-key` i `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Sprawdza usługi na zdalnym hoście bez ich modyfikowania. Opcjonalne powtarzalne selektory: `--unit`, `--path`, `--snap`, `--config`. Klucze konfiguracji zawierające poświadczenia są odrzucane. |
| `omnitron audit` | Wyświetla zmiany płaszczyzny sterowania od najnowszych. Filtruj za pomocą `--action`, `--resource`, `--actor` i `--before`. Kontynuuj stronę przez `--before-id <entry-id>`; nie łącz obu opcji kursora. `--limit` przyjmuje 1–500, domyślnie 50. |

Tryby czyszczenia kont należą do narzędzia projektu: `--leftovers` wykonuje
spis, `--leftovers rehearse` wyświetla podgląd usunięcia w wycofywanych transakcjach,
a `--leftovers apply` zleca zatwierdzone usunięcie. Sprawdź spis oraz
politykę projektu przed zastosowaniem czyszczenia.

Potwierdzenia planów floty udostępniają `backupOperations` każdego celu. CLI i Console
pokazują ich identyfikatory, rewizje oraz zasoby przed zastosowaniem planu. Ukończone
archiwa pozostają dostępne. Zakończona próba nie wymaga anulowania; zmienione lub
nowe aktywne próby wymagają ponownego przeglądu. Automatyczne wycofanie nie ma uprawnień
do anulowania kopii zapasowych uruchomionych po zaplanowaniu.

## Odzyskiwanie floty i ingress hosta {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` prosi wybrany węzeł o odzyskanie
aktywacji pakietu na podstawie jego potwierdzenia. Użyj potwierdzenia wygenerowanego przez odpowiednią
operację; odzyskiwanie nie jest nowym wydaniem ani poleceniem do wdrażania dowolnych plików.

`omnitron infra ingress` zarządza ingresem będącym własnością hosta niezależnie od stosów
aplikacji. Operacje sterowane manifestem wykorzystują `expectedGeneration` do sprawdzeń compare-and-swap,
dzięki czemu nieaktualny plan nie może nadpisać nowszego stanu właściciela:

- `omnitron --json infra ingress configure <host.json>` — jednorazowa, niezmienna konfiguracja proxy hosta
- `omnitron --json infra ingress status` — odczyt skonfigurowanych i zaobserwowanych generacji, `ownerRevisions` oraz `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — kontrola dopuszczenia tylko do odczytu (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — niezmienne przygotowanie (staging) + rzeczywiste `nginx -t` (`nativeConfigValidated: true`, zwraca `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — atomowa publikacja dowiązania symbolicznego + potwierdzenie loopback (obsługuje `preparedOwnerRevision` oraz początkowe przejęcie starszej konfiguracji `takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — usunięcie jednego właściciela `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — wycofanie jednego właściciela za pomocą `fromGeneration`, `expectedGeneration` i `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — wycofanie początkowego przekazania starszego originu o sekwencji 1 przed dołączeniem kolejnego najemcy
- `omnitron --json infra ingress recover` — uzgodnienie przerwanego dziennika publikacji lub przejęcia

Zobacz [Publiczny ingress zarządzany przez hosta](./infrastructure.md#host-owned-public-ingress), aby zapoznać się ze schematami manifestów i wymaganiami wstępnymi przejęcia.

Na potrzeby kontrolowanego okna serwisowego zachowaj domeny, TLS oraz
zarezerwowane porty właściciela i użyj `[{ "path": "/", "deny": 503 }]` dla lokalizacji każdej trasy.
Zwaliduj i zastosuj zmiany przed modyfikacją jego usług lub montowań statycznych. HTTPS zwraca
`503`, `Retry-After: 60` oraz `Cache-Control: no-store`; inni właściciele zachowują swoje
trasy. Zachowaj poprzednią generację i rewizję właściciela dla trybu serwisowego na potrzeby
`infra ingress restore`. Otwórz ruch dopiero po przejściu prywatnych testów gotowości.
Przywrócenie ingressu zmienia trasowanie, a nie procesy aplikacji czy dane. Tryb serwisowy
utrzymuje się po restartach demona aż do jawnej publikacji lub przywrócenia.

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

Zobacz [Dostęp do Console](./access.md), aby dowiedzieć się więcej o wprowadzaniu hasła, stronicowaniu kont i atomowych zmianach ról. Zobacz [Obszar roboczy SSH](./terminal.md), aby poznać niezależnie weryfikowane przypięcia hostów (host pins), własność sesji i rozłączanie przez `Ctrl+]`.

| Polecenie | Wynik |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Podpisz zweryfikowaną rejestrację na hoście uruchomieniowym offline. Podaj `--key-file` i `--output`, aby zapisać publiczną podpisaną rejestrację. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Efektywne uprawnienia RPC z uruchomionego demona |
| `omnitron access users` | Bezpieczny katalog kont z kursorem kontynuacji |
| `omnitron access create` | Utwórz konto z hasłem odczytanym z ukrytego wiersza poleceń lub stdin |
| `omnitron access role` | Zmiana roli w trybie compare-and-swap oraz unieważnienie sesji |
| `omnitron access revoke` | Unieważnij sesje konta |
| `omnitron node ssh-key` | Sprawdź lub jawnie zaufaj odciskowi klucza hosta |
| `omnitron node ssh` | Interaktywna powłoka przez Xec |
| `omnitron terminal list` | Wyświetl sesje należące do bieżącego wywołującego |
| `omnitron terminal close` | Zamknij posiadany terminal |

## Obszar roboczy plików {#file-workspace}

`omnitron files` współdzieli audytowaną usługę plików Console. Polecenia obejmują `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` oraz `upload-abort`. Wszystkie obsługują `--json`; weryfikowane mutacje używają zaobserwowanej opcji `--version`. Dla pojedynczego katalogu `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` jawnie wybiera plik archiwum lub przywrócony folder; `archive-formats --node <source> --to-node <destination>` sonduje parę węzłów. Zobacz [Obszar roboczy plików](./files.md), aby zapoznać się z flagami, przykładami, własnością, limitami i odzyskiwaniem.

JSON zatrzymania/statusu stosu zawiera trwałe pole `stopOperation` z potwierdzeniem dla każdego węzła.
Utracona odpowiedź jest niepotwierdzona, a CLI kończy działanie błędem, dopóki każdy wymagany węzeł
nie potwierdzi zatrzymania. Zobacz [potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops),
aby poznać zasady ponawiania prób, istniejące powiązania alokacji i wymagania wstępne aktualizacji.

## Zobacz też {#see-also}

- [Architektura](./architecture.md) — za co odpowiada każdy komponent
- [Demon](./daemon.md) — co faktycznie robią `up` / `down`
- [Dokumentacja usług](./services-reference.md) — warstwa RPC, do której
  kieruje każde polecenie CLI
- [Console](./console.md) — odpowiednik GUI
