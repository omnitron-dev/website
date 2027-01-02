---
sidebar_position: 3
id: "pl/omnitron/cli"
slug: "/pl/docs/omnitron/cli"
title: "Dokumentacja CLI"
description: "Wyszukuj polecenia według zadania, sprawdzaj zakres autoryzacji przeglądu i znajduj odpowiedni przewodnik operatora."
locale: "pl"
canonicalId: "omnitron/cli"
canonicalSha256: "fcd251b3df3a9498"
---

# Dokumentacja CLI {#cli-reference}

`omnitron <command>` jest pojedynczym plikiem binarnym. Polecenia zarządzające korzystają z Netron RPC
przez `~/.omnitron/daemon.sock`. Lokalne polecenia budowania, konfiguracji i migracji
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
| Która wersja kodu wysłała żądanie? | Wersja CLI należy do maszyny uruchamiającej polecenie, nawet w przypadku żądania zdalnego. |
| Czy cały węzeł został zaktualizowany? | Porównaj pakiet i commit Git w każdym wierszu backendu, właściciela (owner) i strażnika (guardian). Przekazanie backendu może pozostawić pozostałe role na wcześniejszej kompilacji. |
| Czy obserwacja jest aktualna? | Przed interpretacją stanu procesu sprawdź **Owner RPC**, wiek obserwacji oraz epokę właściciela. |
| Dlaczego działająca aplikacja nie ma PID? | Grupa może zawierać kilka procesów. Rozszerz okno terminala i odczytaj wcięte wiersze procesów, aby zobaczyć ich nazwy, stany i numery PID. Myślnik oznacza, że dla danego wiersza nie podano PID. |
| Czy aplikacja jest gotowa do obsługi żądań? | Użyj `omnitron stack status <project> <stack>`, aby potwierdzić stan zdrowia i wydanie. Proces będący online może nadal oczekiwać na zależność. |

Starsze węzły równorzędne mogą pomijać wersję lub procesy potomne. Traktuj wartość `not reported` jako brakujący dowód. Na potrzeby automatyzacji wywołaj `omnitron --json remote status edge` i przeanalizuj zwrócone role oraz generacje aplikacji.

## Inspekcja pojedynczego stosu {#inspect-one-stack}

Wybierz pytanie i wpisz nazwy z polecenia `omnitron stack list`. Ten
kreator formatuje wyłącznie polecenia tylko do odczytu. Nazwy pozostają w Twojej przeglądarce.
Uruchom wygenerowane polecenie samodzielnie względem docelowego kontrolera.

<StackInspection hydrate="visible" locale="pl" />

Na przykład zacznij od migawki, a następnie poczekaj na dwie zdrowe obserwacje
tych samych procesów. Zmień `reports` oraz `dev` na swój projekt i stos.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Dlaczego czekać dwukrotnie?** Między obserwacjami może przejść w tryb online proces zastępujący.
CLI sprawdza generację, PID i licznik restartów każdego procesu wraz
z dowodami wydania, uruchomienia i infrastruktury. Zmiana tożsamości
rozpoczyna nową parę obserwacji. Przekroczenie limitu czasu pozostawia stos nietknięty.

Jeśli brakuje warunku wstępnego, [sprawdź planowane zmiany](#stack-management)
przed podjęciem decyzji o uruchomieniu. W przypadku zdalnego transferu porównaj operację
z [rejestrem wdrożenia](#trace-a-deployment). Możesz także
[sprawdzić ten sam zakres w Console](./console.md#workspace-and-stack-scope).

## Opcje globalne {#global-options}

| Opcja / Zmienna środowiskowa | Działanie |
| ---------------------------- | --------- |
| `--json` / `OMNITRON_OUTPUT=json` | JSON do odczytu maszynowego; wyłącza animacje ładowania i stylowanie |
| `--version` | Wyświetla wersję CLI |
| `--help` | Pomoc dla konkretnego polecenia |

Polecenia obsługujące `--json` zwracają pojedynczy wynik `{ "ok": true, "data": ... }`
na stdout; błędy używają formatu `{ "ok": false, "error": ... }` na stderr. Wyjście maszynowe
jest jawnym kontraktem akcji. Nieobsługiwane polecenia odrzucają tę flagę **przed
załadowaniem lub wykonaniem swojej akcji**, zwracając kod wyjścia `2`, kod błędu
`JSON_OUTPUT_UNSUPPORTED` oraz `outcome: "not-started"`; nie wykonują one
operacji, by dopiero potem zgłosić problem z formatem wyjścia. Dotyczy to również zmiennej
`OMNITRON_OUTPUT=json`, poleceń zagnieżdżonych oraz aliasów.

Zadeklarowane polecenie JSON, które zakończy działanie bez zwrócenia wyniku, zgłasza
`JSON_OUTPUT_CONTRACT_VIOLATION` oraz `outcome: "unknown"`. Jego operacja mogła się
zakończyć: przed ponowieniem próby sprawdź stan systemu. Polecenia skończone walidują swoje wyjście
i opróżniają bufory stdout oraz stderr przed zakończeniem, dzięki czemu duże eksporty logów pozostają kompletne
podczas przekierowania potokiem do innego procesu. Sprawdzaj zarówno wynik JSON, jak i kod wyjścia.

## Indeks poleceń {#command-index}

| Grupa | Polecenia |
| ----- | --------- |
| **Cykl życia demona** | `up`, `down`, `ping`, `kill` |
| **Instalacja i podmiana backendu** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Lokalne aktualizacje środowiska uruchomieniowego** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Nadzór systemu operacyjnego** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Kompilacje i wydania kontrolera** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Dopuszczenie wydania** | `stack check-release <project> <stack> <id>` |
| **SDK deweloperskie** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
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
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [dostarczanie systemu Linux](./cluster.md#linux-system-delivery), [przygotowanie bramki](./releases.md#prepare-gateway) |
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

Polecenie `omnitron topology refresh <project> [stack]` jawnie przechwytuje deklaracje
zależności startowych (bootstrap) w prywatnej bazie SQLite bez uruchamiania aplikacji. Wymaga uprawnień administratora,
korzysta z ograniczonych, oddzielnych procesów odczytujących i zwraca błędy dla poszczególnych aplikacji,
zachowując ostatnie poprawne metadane. Odczyty grafu pozostają dostępne dla ról przeglądających (viewer).
Odświeżaj po przebudowaniu aplikacji lub zależności; sprawdzaj czasy źródła/przechwycenia oraz
ostrzeżenia o pokryciu za pomocą `project topology` lub `topology show`.

Użyj `omnitron topology refresh <project> <stack> --release <id>`, aby odczytać
deklaracje przygotowanego kandydata dla niezależnie posiadanego lokalnego stosu.
Administrator może je przechwycić podczas działania poprzedniego wydania. Zobacz
[lokalne przygotowanie wydania](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` porównuje zadeklarowaną politykę
`capacity` stosu ze skonfigurowanymi, gotowymi i zaplanowanymi replikami oraz
opcjonalnie umieszcza kwalifikujące się dodania w szkicu topologii.

`omnitron topology show <project> <stack>` odczytuje skonfigurowane, docelowe oraz zaobserwowane
rozmieszczenie. `export` zapisuje przenośny format JSON; `draft <project> <stack> <file>` zapisuje
szkic chroniony wersjonowaniem; `plan` go waliduje; `apply <project> <stack> <plan-id>`
akceptuje ten cel. Akceptacja nie zmienia konfiguracji wykonywalnej ani nie uruchamia
migracji. Zobacz [przegląd topologii, uprawnienia i limity](./topology.md).

## Migracje baz danych {#database-migrations}

`omnitron migrate [status|verify|up|down]` domyślnie korzysta z pliku
`omnitron.migrations.ts`. Flaga `--config` wybiera konfigurację; `--daemon` jawnie wskazuje
bazę danych demona. `up --dry-run` wyświetla podgląd, `up --to NAME` wybiera prefiks, a
`down --steps N` wycofuje sufiks. `verify` kończy działanie z kodem 2, gdy integralność jest
nieznana lub niezgodna. Bezpośrednie `up` oraz `down` wymagają samodzielnej instalacji (standalone). W przypadku zmiany schematu w kontrolerze klastrowym użyj przeglądanego przepływu pracy schematu backendu. Zobacz [konfigurację migracji i odzyskiwanie](./migrations.md).

## Wymiana backendu {#backend-replacement}

Polecenie `backend status --json` informuje, czy uruchomiony demon obsługuje wykonywanie rezydentne. Polecenie `backend upgrade <sealed-dist> [--from-check <file>] --check` weryfikuje kandydata oraz artefakt wycofania zmian. Bez flagi `--check` wymienia ono wyłącznie backend działający w trybie rezydentnym. Polecenie `backend abort <checkpoint>` anuluje przygotowanie przed wycofaniem starej wersji; `backend recover <checkpoint>` odmawia wywłaszczenia niepowiązanego działającego backendu — może jednak uzgodnić zweryfikowanego następcę, gdy publikacja wyboru startowego została przerwana. Przekaż flagę `--check` (`omnitron --json backend recover <checkpoint> --check`), aby przeprowadzić inspekcję przerwanej aktywacji w trybie tylko do odczytu, gdy publiczne API backendu jest niedostępne; `--check` nigdy nie nadaje uprawnień kontrolnych, nie zapisuje potwierdzeń ani nie uruchamia backendu. Wykonanie zweryfikowanego odzyskiwania (`--review <sha256>`) wymaga podania jawnego trybu: `--certified-source` (bez punktu kontrolnego; dla zarządzanej instalacji użytkownika w systemie macOS, której przywrócone przygotowane źródło opublikowało certyfikat gotowości, a następnie zakończyło działanie pod blokadą `unconfirmed`), `--current-state` (bez punktu kontrolnego) lub `--certified-candidate` (wymaga zarówno pozycyjnego argumentu `<checkpoint>`, jak i flagi `--check` albo `--review <sha256>`). Przekazanie flagi `--review` z samym pozycyjnym argumentem `<checkpoint>` bez `--certified-candidate` jest odrzucane, dzięki czemu inspekcja nie może przypadkowo uruchomić odzyskiwania.

Polecenie `omnitron backend install <sealed-runtime>` kopiuje zweryfikowane wydanie do pamięci trwałej bez aktywacji (emitując `receiverRetentionProtocol: 1` w przypadku administracyjnych instalacji odbiorcy oraz obiekt JSON `RuntimeCopyRefused` z polem `kind: 'runtime-copy-refused'`, gdy wstępne sprawdzenia rezerwy miejsca odmówią wykonania operacji przed kopiowaniem). Polecenie `omnitron backend installation [--recovery] --json` raportuje wybrany wariant startowy, niedokończoną aktywację oraz (z flagą `--recovery`) rekordy odzyskiwania. Polecenie `omnitron backend select <sha256>` wybiera zainstalowane wydanie wyłącznie wtedy, gdy backend oraz właściciel wykonania są zatrzymani. Działające instalacje używają polecenia `backend upgrade`, które zatwierdza wybór po osiągnięciu gotowości i zachowuje możliwość wycofania zmian. Stabilnym programem uruchamiającym jest `$OMNITRON_HOME/runtime/bin/omnitron`.

Program uruchamiający podąża za wybranym interfejsem CLI, zachowując przy tym osobny mechanizm rozruchowy do odzyskiwania. Jeśli poprzednia aktualizacja pozostawiła program uruchamiający na starszym wydaniu, uruchom `omnitron backend launcher --json` za pomocą bieżącego CLI. Weryfikuje to wybrane zainstalowane środowisko uruchomieniowe i atomowo odświeża program uruchamiający pod blokadą instalacji. Polecenie to nie wybiera innego backendu ani nie restartuje usług czy aplikacji, a także odmawia wykonania przy niedokończonej aktywacji. Rutynowe wywołania pomocy i wersji odczytują prywatny wybór bez powtarzania pełnego dopuszczenia artefaktów backendu; uruchomienia backendu oraz przejścia między wersjami nadal weryfikują kompletne zapieczętowane środowisko uruchomieniowe.

Przed zaplanowaniem restartu właściciela wykonania zainstaluj kandydata, a następnie uruchom jego CLI względem danej instancji.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Wynik wskazuje bieżące i proponowane wydanie oraz zakres migracji; przekazanie flagi `--check-return <selected-sha256>` (niezgodnej z `--schema-plan`) weryfikuje zarówno docelowe, jak i powrotne środowisko uruchomieniowe, dwukierunkowe migracje oraz bieżące podglądy infrastruktury zimnego startu w ramach jednej inspekcji tylko do odczytu (`returnCheck`). Zwracany obiekt JSON zgłasza również `directPairRestartProtocol: 1`, gdy obsługiwana jest bezpośrednia zimna wymiana A→C, oraz `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) dla aplikacji zarządzanych przez kontroler jako usługi użytkownika, które wymagają ponownego dostarczenia lub sprawdzenia potwierdzenia przed przełączeniem właściciela. To sprawdzenie można wykonać, gdy aplikacje działają. Operacja wyboru powtarza kontrole pod blokadą instalacji po zatrzymaniu backendu i właściciela. Niezależnie nadzorowany worker z wyłączoną koordynacją klastra porównuje w obu wydaniach swój kompletny rejestr migracji SQLite. Kontrolery, dołączone workery oraz instalacje bez potwierdzonej roli zarządzanej porównują oba rejestry. Zmienione migracje workera wymagają osobnej tranzycji danych. Pomyślne sprawdzenie zimnego wyboru nie potwierdza zgodności działającego właściciela — do tej decyzji użyj `backend upgrade --check`.

Przegląd wymiany backendu na gorąco wymaga obecności `backendHandoffReviewProtocol: 1` po stronie kontrolera oraz guardiana. Polecenie `backend upgrade <sealed-dist> --check --json` raportuje zweryfikowany kontroler, skrót konfiguracji oraz dokładne próby kopii zapasowych. Zastosowanie zmiany może anulować wyłącznie te własne próby poprzez odpowiadające im rewizje dziennika. Kandydat nadal waliduje zamrożony punkt kontrolny przed wycofaniem poprzedniej wersji; przegląd nie publikuje certyfikatu odzyskiwania. Nieznane wyniki oraz nowe próby kopii zapasowych blokują przejście. Samodzielna aktualizacja uzyskuje świeże dopuszczenie w tym samym poleceniu; osobne `--check` służy wyłącznie inspekcji i nie stanowi trwałego zatwierdzenia. Plany floty oraz local-sync zachowują swoją zweryfikowaną autoryzację pomiędzy wywołaniami.

W przypadku obsługiwanych niezależnych usług polecenie `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` zapisuje prywatny plan przejścia. Polecenie `omnitron backend guardian apply <plan> [--check]` weryfikuje go albo stosuje/wznawia z zachowaniem właściciela wykonania i procesów aplikacji. Istniejące wydanie backendu zostaje przywrócone pod kontrolą zaktualizowanego guardiana.

Polecenie `omnitron backend schema prepare <sealed-runtime>` odczytuje główną bazę danych i zapisuje plan dla jawnie zweryfikowanych, zgodnych rozszerzeń. Polecenie `omnitron backend schema apply <plan>` stosuje go lub wznawia pod współdzieloną blokadą migracji. Po wycofaniu zmian `prepare <sealed-runtime> --from-plan <applied-plan>` wiąże to samo już zastosowane rozszerzenie z poprawionym kandydatem, sprawdzając pierwotne środowiska uruchomieniowe oraz dokładną historię bazy danych. Polecenie `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` wymaga dokładnie tego zastosowanego planu do aktualizacji lub wycofania zmian pomiędzy jego dwoma zapieczętowanymi wydaniami. Starsze pomosty, zmienione definicje, obce bazy danych oraz lokalne zmiany schematu węzła są odrzucane.

**Od wersji Omnitron 0.4.13:** polecenie `backend select <installed-sha256> --schema-plan <applied-plan>` dopuszcza zimny wybór po już zastosowanym rozszerzeniu głównej bazy. Sprawdza ono prywatne opublikowane potwierdzenie, pierwotne zapieczętowane wydania, faktyczną bazę danych oraz pełną historię migracji. Późniejszy kandydat musi mieć dokładnie takie samo drzewo migracji bazy głównej i węzła, jak cel planu. Polecenie wyłącznie inspekcjonuje bazę danych — nie wykonuje migracji ani nie zatwierdza nowego rozszerzenia. Faktyczny wybór nadal wymaga zatrzymanego backendu i właściciela. Flaga `--check` przeprowadza również standardowy przegląd infrastruktury i może odmówić wykonania, gdy inna operacja pozostaje nierozstrzygnięta.

Do polecenia `backend upgrade --check` użyj CLI kandydata. Sprawdza ono zadeklarowane kontrakty cyklu życia właściciela przed drenowaniem lub delegacją; niezgodny właściciel wymaga zaplanowanej wymiany właściciela. Polecenie `backend status --json` zawiera pole `execution.ownerCapabilities`, gdy backend je raportuje.

### Odzyskiwanie po awarii właściciela wykonania {#recover-after-an-execution-owner-crash}

Nieczyste zakończenie pracy właściciela wykonania może pozostawić działające procesy aplikacji. Nowy właściciel nie jest w stanie przejąć ich natywnych uchwytów procesów, a zwykłe uruchomienie odmawia przyjęcia potwierdzenia nieczystego zakończenia z tego samego rozruchu systemu. Zachowaj dowody awarii i przygotuj specyficzne dla węzła drenowanie oraz plan wycofania przed zatrzymaniem ocalałych aplikacji.

W systemie macOS z launchd lub w systemie Linux z usługami systemowymi systemd polecenie `omnitron backend owner-reconcile prepare <worker-pids>` pieczętuje prywatny plan odzyskiwania. Podaj jako listę rozdzieloną przecinkami każdy zapisany sprzed awarii PID aplikacji, workera oraz procesu potomnego, wliczając procesy inne niż Node. Plan wiąże czasy życia procesów, rozruch hosta, skonfigurowane usługi, dziennik kontrolera oraz potwierdzenie nieczystego zakończenia właściciela. Linux zapisuje również skonfigurowane grupy cgroup; macOS zapisuje domenę launchd, natywną sesję rozruchu, zaobserwowane procesy potomne oraz zachowane przez nie grupy procesów. Polecenie zapisuje wyłącznie prywatne rekordy planu i pieczęci; nie otwiera bazy SQLite, nie zatrzymuje usług ani nie wysyła sygnałów do aplikacji. Zmienione lub starsze niezapieczętowane plany wymagają ponownego przygotowania.

Po osobno zatwierdzonym drenowaniu polecenie `omnitron backend owner-reconcile acknowledge <absolute-plan>` wymaga, aby dawne tożsamości właściciela nie żyły, obie skonfigurowane usługi były zatrzymane, obserwowane grupy własności były puste, każdy zapisany czas życia procesu wygasł, a gniazda wykonania nie istniały w jądrze systemu. Nieznane lub niekompletne obserwacje, zmieniona konfiguracja, dziennik, sesja rozruchu lub plan powodują odmowę odzyskiwania. Usunąć wolno wyłącznie udowodnione nieaktualne gniazdo właściciela. Oryginalne potwierdzenie nieczystego zakończenia zostaje zarchiwizowane; nigdy nie jest modyfikowane tak, by wskazywało czyste zamknięcie.

W systemie macOS dowód ten obejmuje dostarczone tożsamości, zaobserwowane procesy potomne oraz zachowane grupy procesów. Zwykli użytkownicy launchd nie dysponują izolacją równoważną grupom cgroup: już odłączonego i przepiętego do innego rodzica procesu, który nigdy nie został odnotowany w tej grupie, nie da się wiarygodnie wykryć. Dołącz niezależnie zapisane procesy potomne i przeprowadź audyt drenowania; nie traktuj pustego wyniku wyszukiwania po nazwie procesu jako dowodu. Wszystkie natywne obserwacje za pomocą `ps`, `launchctl`, `sysctl` i `lsof` muszą zakończyć się powodzeniem.

Bariera rozruchu w systemie macOS wykorzystuje wartość `kern.bootsessionuuid`, współdzieloną z inspekcją czasu życia procesów. Historyczny tekst `kern.boottime` może dryfować podczas ciągłego działania tego samego jądra; zmieniony znacznik czasu nigdy nie dowodzi ponownego uruchomienia systemu. Brudne starsze potwierdzenie wymaga jawnego uzgodnienia nawet wtedy, gdy jego treść się różni. Świeży plan wiąże bieżący identyfikator UUID, zachowując jednocześnie kompletne oryginalne potwierdzenie i jego skrót. Stare plany oparte na tekście czasu rozruchu muszą zostać przygotowane ponownie. Rzeczywiście czyste starsze potwierdzenia nadal kwalifikują się do zwykłego uruchomienia. Starsze lub zniekształcone tożsamości procesu zapisującego logi pozostają niepotwierdzone, dopóki ich PID żyje; diagnostyka wyjaśnia źródło niepewności, a odzyskiwanie postępuje dopiero po stwierdzeniu natywnego zakończenia procesu.

Zgodny zastępczy właściciel konsumuje potwierdzenie jednorazowo pod blokadą jądra przed uruchomieniem aplikacji. Linux korzysta z `flock`, natomiast macOS z natywnego `lockf`. Node zachowuje zablokowany deskryptor pliku po zakończeniu działania procesu pomocniczego; śmierć procesu zwalnia blokadę bez usuwania pliku blokady ani polegania na nieaktualnym PID. Trwały zapis konsumpcji zapobiega także ponownemu odtworzeniu w przypadku niepowodzenia końcowej publikacji potwierdzenia. Te prywatne rekordy chronią przed przypadkowymi wyścigami i przerwanym odzyskiwaniem; nie stanowią poświadczeń chroniących przed innym procesem działającym z tym samym UID systemu plików.

Nieudane uruchomienie wymaga świeżego planu i świeżych natywnych dowodów. Starsze środowisko uruchomieniowe bez tego kontraktu odzyskiwania można przywrócić dopiero po tym, jak wersja zastępcza wykona rzeczywiście czyste zamknięcie. Nie obiecuj bezwarunkowego wycofania do starej binarki po kolejnej awarii właściciela. Automatyczne przejmowanie osieroconych procesów nie jest zaimplementowane.

Zobacz [wymagania, pierwszą zmianę wersji i odzyskiwanie](./backend-handoff.md).

## Lokalne aktualizacje środowiska uruchomieniowego {#local-runtime-updates}

`omnitron runtime` odpowiada za weryfikację natywnych artefaktów. `omnitron runtime update`
odpowiada za poddane przeglądowi przejście lokalnego nadzoru, Console oraz zapisanych stosów.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron runtime verify <directory>` | Weryfikuje zapieczętowane pliki, dowiązania, bity wykonywalności oraz zgodność z hostem bez uruchamiania kandydata |
| `omnitron runtime update prepare <runtime>` | Instaluje zweryfikowanego kandydata i zapisuje bieżącą instalację, wybrane stosy, infrastrukturę oraz plan odzyskiwania |
| `omnitron runtime update apply <digest>` | Ponownie sprawdza i jednokrotnie stosuje dokładnie ten plan SHA-256 |
| `omnitron runtime update status [digest]` | Odczytuje trwałe potwierdzenie w trybie offline. Podanie skrótu sprawdza również zainstalowanego kandydata. |
| `omnitron runtime update reconcile <digest>` | Akceptuje w pełni zaobserwowanego kandydata obsługującego ruch bez zatrzymywania, uruchamiania ani ponawiania operacji |
| `omnitron runtime update recover <digest>` | Zwalnia przerwane dopuszczenie przed wyłączeniem albo przywraca i sprawdza poprzednią instalację po przejściu procesu |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Wyświetla podgląd lub wznawia aplikacje odroczone po aktualizacji środowiska uruchomieniowego względem zapisanego skrótu planu |
| `omnitron runtime update reserve` | Wstępnie alokuje kandydujący kontener Console bez zatrzymywania działających usług |
| `omnitron runtime update discard` | Zwalnia nieużywaną rezerwację kontenera Console zapisaną przez tę instancję |

Ustaw `OMNITRON_UPDATE_PROGRESS=1`, aby podczas działania `omnitron --json runtime update`
emitować na stderr zdarzenia postępu rozdzielane znakami nowej linii. W przypadku niezmienionego
zakresu prac rozwojowych w czystej kopii roboczej Omnitron polecenie `pnpm exec xec update local-auto --status`
sprawdza bieżące potwierdzenie, a `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
wyświetla podgląd lub stosuje kolejny zakwalifikowany commit za pośrednictwem `local-sync` (ponownie wykorzystując
zweryfikowane, zainstalowane środowisko uruchomieniowe oraz pasujący przygotowany plan z poprzedniego wywołania
`--dry-run`, jeśli nic się nie zmieniło). Ustaw `OMNITRON_DEV_BUILD_ENV`, aby dodać do listy dozwolonych
dodatkowe zmienne środowiskowe kompilatora w lokalnych kompilacjach przeznaczonych do ponownego użycia.

Aby sprawdzić postęp podczas lokalnej aktualizacji, uruchom `omnitron runtime update status`.
Agenci mogą użyć `omnitron --json runtime update status --journal`,
aby odczytać potwierdzenie nawet wtedy, gdy demon nie działa lub kandydat jest niedostępny.
Pole `receipt.phaseEnteredAt` rejestruje czas pierwszego wejścia mechanizmu aktualizującego w każdą z faz.
Aby uzyskać zweryfikowaną ścieżkę pliku wykonywalnego, wywołaj `omnitron --json runtime update status <digest>`.

Uruchom Xec z czystej kopii roboczej Omnitron, aby przygotować aktualizację.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Przed zastosowaniem sprawdź zwrócony zakres, warunki gotowości oraz ograniczenia odzyskiwania.
Polecenie `pnpm exec xec update local-sync --review <digest>` wykonuje przejście
i może ponownie uruchomić wymienione aplikacje. Po przerwanej odpowiedzi sprawdź stan za pomocą
`pnpm exec xec update local-sync --status`; nie powtarzaj niepewnej operacji.
Jeśli kandydat obsługuje już przejrzany stan, użyj
`pnpm exec xec update local-sync --review <digest> --reconcile`.
Przywracanie odbywa się przez `pnpm exec xec update local-sync --review <digest> --rollback`.
Katalog pamięci podręcznej musi być prywatny dla bieżącego użytkownika. Xec ponownie wykorzystuje
zweryfikowane środowisko uruchomieniowe dla tego samego commitu i natywnego producenta Node; zmieniona kopia robocza
wymaga nowego przygotowania. W deweloperskiej kopii roboczej wykrywa ono również ukończoną
lokalną kompilację wydania dla dokładnie tego commitu, platformy, architektury i wersji Node.
Bajty są weryfikowane lokalnie przed użyciem, bez kolejnego budowania, kopiowania archiwów czy
żądań CI. Nieprawidłowy wybrany artefakt nie przechodzi weryfikacji zamiast po cichu
przełączać się na inną kompilację. Przygotowanie nie aktywuje środowiska uruchomieniowego.

**Od wersji Omnitron 0.4.13:** przygotowanie hosta zachowuje lokalny dla procesu dowód
systemu plików dla zweryfikowanego celu. Ponowne użycie sprawdza tożsamość, uprawnienia,
własność i czas zmiany każdego wpisu bez ponownego odczytywania tej samej zawartości. Zmieniony plik,
dowiązanie lub manifest unieważnia ten dowód; przywrócenie starych bajtów nie przywraca jego ważności.
Nowy proces lub odrębna kopia weryfikują się niezależnie. Zserializowana ścieżka i suma
SHA-256 nigdy nie uprawniają do pominięcia weryfikacji.

Pakowanie kopiuje jednocześnie do czterech niezależnych pakietów. Instalacja opróżnia
bufory dla maksymalnie 16 zwykłych plików naraz, a następnie dla katalogów po ich elementach podrzędnych.
Każda faza czeka na dopuszczone operacje I/O przed zwróceniem błędu, a instalacja
publikuje wynik dopiero po pomyślnej weryfikacji i zapewnieniu trwałości zapisu. Te ograniczenia
zmniejszają ilość pracy sekwencyjnej bez zmiany reguł dopuszczania kopii zapasowych, stanu bieżącego ani wycofywania zmian.

W kompilacjach repozytorium Omnitron zawierających `1ffcb13c` polecenie `local-stage` zwraca
potwierdzenie instalacji natychmiast po zainstalowaniu zapieczętowanego środowiska uruchomieniowego. `local-sync`
zwraca przygotowany plan do przeglądu. Osobny proces odzyskuje tymczasowy
katalog kompilacji. Podczas sprawdzania czyszczenia zachowaj tę samą wartość `OMNITRON_DEV_CACHE`.

Uruchom `pnpm exec xec update local-cleanup --status`, aby zobaczyć każdy obszar roboczy
ujęty w rejestrze, ostatnią próbę jego usunięcia, ewentualny błąd oraz status workera czyszczącego
`automatic` po akceptacji z pliku `$OMNITRON_HOME/runtime/accepted-cleanup.json`
(`queued | started | deferred | complete`, udostępniany również jako `cleanup` w
`xec update local-sync --status` oraz `xec update local-auto --status`;
automatyczne wycofywanie zwalnia przestarzałe referencje ról w
`runtime/local-updates/` wyłącznie wzdłuż nieprzerwanego łańcucha zaakceptowanych przekazań
właściciela), lub
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`,
aby sprawdzić i wycofać nieużywane przez żadne referencje zainstalowane środowiska uruchomieniowe w
`$OMNITRON_HOME/runtime/releases/` (z ochroną 5 najnowszych wersji, niedawno
modyfikowanych drzew oraz aktywnych referencji, referencji wycofywania i Dockera). Po przerwaniu uruchom
`pnpm exec xec update local-cleanup`, aby wznowić. Czyste lokalne commity ponownie wykorzystują
zweryfikowane zamrożone drzewo `node_modules` pod blokadą `.runtime-build.lock` (działając między
niezależnymi kopiami roboczymi `pnpm exec`, ponownie wykorzystując zapieczętowane dowiązania przestrzeni roboczej dla pojedynczego
addytywnego eksportu podścieżki przy ścisłym zagnieżdżonym `verifyDepsBeforeRun=error`, szybko kończąc
błędem przed odczytem ładunku w razie brakujących dowiązań lub zewnętrznych dowiązań twardych oraz odczytując
klony APFS w kolejności zapisu magazynu na macOS), a kontrole miejsca na kompilację
automatycznie wykrywają woluminy bazowe obrazów dysków na macOS (podnieś dolny próg 1/64
pojemności, ograniczony do przedziału 1–8 GiB, za pomocą `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Pomocnicze podpolecenia aktualizacji Xec obejmują również `xec update revalidate`,
`xec update reattest`, `xec update deploy` (obsługujące zarówno linuksowy systemd, jak i
polityki menedżera użytkownika `kind: 'user'`), `xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(pieczętuje niepotwierdzone bezpośrednie przygotowanie za pośrednictwem niezależnego zweryfikowanego operatora),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(wycofuje przestarzały wpis dziennika `pending: 'prepare'` po zaakceptowanej instalacji bezpośredniej
lub zweryfikowanej historycznej relokacji; nigdy po niepewnym zastosowaniu),
`xec update fetch <commit> ... --baseline-catalog <file>`
(oddziela pobieranie archiwów od blokad odczytu),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(generuje potok tylko do odczytu mierzący zaalokowane użycie dysku w systemie Linux),
`xec host-operator <commit> ... --user-pair`
(rejestruje zweryfikowane archiwum menedżera użytkownika w `$OMNITRON_HOME/user-pair-operators/<review>`),
oraz `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(wznawia przerwane przygotowanie wydania GitHub z ograniczonym pobieraniem zakresowym).
Worker sprawdza tożsamość katalogu
oraz blokadę kompilacji przed usunięciem. Zainstalowane środowisko uruchomieniowe oraz potwierdzenie
aktualizacji pozostają dostępne przez cały czas czyszczenia.

Przygotowanie działa w trybie tylko do odczytu względem trwających zadań. Jego plan wskazuje dokładne
próby tworzenia kopii zapasowych będące własnością lokalną, które zastosowanie aktualizacji może anulować. Operacje przywracania,
nieznane wyniki oraz operacje bez potwierdzonej własności lokalnej nadal blokują
dopuszczenie; nigdy nie są traktowane jako udane anulowanie.

Stan zdrowia przygotowanej aplikacji pozostaje minimalnym progiem akceptacji aż do końcowej
weryfikacji. Podczas `apply` gorszy stan zdrowia jest odrzucany przed dopuszczeniem lub zmianami
procesów; przejrzany plan nie jest zastępowany słabszym punktem odniesienia. Sama poprawa
stanu zachowuje skrót. Pozostałe zmiany, w tym generacja aplikacji,
konfiguracja, role oraz infrastruktura, nadal wymagają dotychczasowych sprawdzeń.
Podglądy infrastruktury uruchamianej na zimno walidują zachowane generacje bramek w kopii roboczej projektu
i oznaczają odmowy typowanymi kodami `issue`
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), dzięki czemu usługa równorzędna
w złym stanie zdrowia lub niezweryfikowana jest raportowana odrębnie od samej bramki
(a `probe-pending` dla niezmienionej aktywnej alokacji może ustabilizować się w
terminie obserwacji po uruchomieniu).
Nie czyni to jednak rotacji workera zgodną z wcześniejszym planem. Zobacz
[granice implementacji i aktywacji](./backend-handoff.md#choose-the-update-mechanism).

Prywatna migawka restartu zachowuje swój pełny skrót integralności. Porównanie jej
intencji restartu wyklucza wyłącznie znaczniki czasu `loadedAt` projektu, więc ponowne wczytanie identycznych
definicji nie unieważnia planu. Konfiguracja, kolejność uruchamiania, środowisko,
wybrane wydania oraz tożsamości właściciela i inwentarza pozostają powiązane.

Końcowa akceptacja obserwuje role, aplikacje, stan zdrowia, obserwatory źródeł, zachowane
definicje uruchamiania, Console oraz natywne kontenery w ramach jednego 15-minutowego terminu.
Jawnie oczekujące uruchomienie lub obserwacja gotowości może ustabilizować się w ramach tego
limitu czasu. Zmieniona intencja lub obca własność powodują natychmiastową odmowę. Utracony odczyt lub
wygasła obserwacja zapisuje stan `recovery-required` bez automatycznego wycofywania
potencjalnie zdrowego kandydata. Sprawdź potwierdzenie i uzgodnij pełny
stan obsługi ruchu albo zażądaj odzyskiwania; żadna z tych operacji nie powtarza niepewnego uruchomienia.

Interfejs CLI zbudowany z `af43c7e3` raportuje przekroczony limit czasu w polu `details.timeoutMs`. Gdy podsystem dostarczył oczekującą obserwację, pole `details.lastObservation` wskazuje jej etap, przyczynę oraz ewentualny zgłoszony identyfikator PID. Ta sama przyczyna pojawia się w `receipt.error` podczas inspekcji aktualizacji w trybie offline. Obserwacja `console` może wskazywać oczekującą publikację Console. Obserwacja `applications` może wskazywać nazwę aplikacji czekającej na nową generację procesów.

Zastosowanie zweryfikowanego skrótu najpierw zapisuje stan `draining`. W kompilacjach zawierających `d52ccdde` plan z `consolePublication` przydziela nowy kontener nginx w czasie, gdy bieżąca usługa Console i aplikacje nadal obsługują ruch. Jego natywny identyfikator, port, konfiguracja oraz zamontowana kompilacja muszą być zgodne z planem. Potwierdzenie zapisuje czas rozpoczęcia i zakończenia przydzielania w polu `consoleAllocation.target`. Gdy poprzednia instancja Console zwolni swój adres, kontroler uruchamia ten sam kontener i odczytuje jego znacznik kompilacji przez HTTP. Utracona odpowiedź z Dockera jest uzgadniana z zapisanym identyfikatorem.

Na instancji macOS działającej w oparciu o `d52ccdde` demon launchd może zakończyć zatrzymywanie usługi w momencie, gdy pierwotny kontener nginx nadal zajmuje nazwę i port Console. W takiej sytuacji aktualizacja zgłasza błąd `The canonical Console belongs to another allocation` i wstrzymuje uruchamianie aplikacji. Ten sam błąd może zablokować odzyskiwanie w tej kompilacji. Przed zaplanowaniem odzyskiwania z udziałem operatora sprawdź pierwotny identyfikator w `plan.consolePublication.containerId`, potwierdzenie przydziału oraz kompilację serwowaną przez HTTP. Zachowaj istniejący kontener i jego konfigurację do czasu ustalenia tożsamości serwującej instancji.

Koordynator zbudowany z `d1068168` weryfikuje po nadzorowanym zamknięciu, który kontener zajmuje nazwę publiczną. Przed uruchomieniem wybranego kontrolera zwalnia on zweryfikowanego poprzednika po jego pełnym identyfikatorze Docker ID. Jeśli Docker utraci odpowiedź, proces odzyskiwania obserwuje ten identyfikator przy użyciu tego samego potwierdzenia wycofania. Inny kontener pod nazwą publiczną blokuje operację. Ponowne sprawdzenie gotowego przydziału zachowuje czas, w którym po raz pierwszy osiągnął on gotowość.

Podczas przyjmowania aktualizacji kontroler wstrzymuje nowe kopie zapasowe i może anulować niedokończone próby wymienione w planie. Próba, która zdążyła się już zakończyć, jest jedynie rejestrowana bez ponownego odtwarzania. Następnie kontroler wymaga świeżego certyfikatu odzyskiwania oraz niezmienionej intencji restartu przed zatrzymaniem jakiegokolwiek procesu. Nowa próba wykonania kopii zapasowej lub zmiana aktywnej rewizji wymaga ponownego przeglądu. Serwujący kontroler ogłasza `runtimeRestartAdmissionProtocol: 1` dla tego kontraktu dopuszczenia.

Wstrzymanie przetrwa wymianę backendu: nowy kontroler odczytuje to samo natywne potwierdzenie aktualizacji przed przywróceniem harmonogramów i dopuszczeniem efektów kopii zapasowych. Zapisane harmonogramy zostają wznowione po utrwaleniu statusu `accepted`, `rolled-back` lub `aborted`, nawet jeśli odpowiedź CLI została utracona. W czasie blokady pojedynczy obserwator o ograniczonym zakresie ponownie sprawdza potwierdzenie po jednej sekundzie. Nigdy nie czyści on nieznanych roszczeń kopii zapasowych ani nie nadpisuje harmonogramów operatora. Polecenie `omnitron backup schedules` raportuje to wstrzymanie; jego pole JSON `admission` zawiera skrót/fazę aktualizacji lub przyczynę `unconfirmed`, jeśli dowód jest nieobecny lub nieprawidłowy.

Jeśli dopuszczenie nie powiedzie się przed zatrzymaniem, aktualizacja zwalnia własne wstrzymanie i zapisuje status `aborted`; aplikacje działają dalej bez restartu wycofującego. Utracone potwierdzenie zwolnienia pozostawia stan `draining` w potwierdzeniu. Odzyskanie tej fazy zwalnia wyłącznie dopuszczenie tego samego planu, bez zatrzymywania ani przywracania aplikacji. Polecenie `omnitron backend status` nadal raportuje całą aktywność oraz blokady odzyskiwania.

Backend wycofania musi również obsługiwać zweryfikowane uruchamianie stosu, chyba że każdy stos posiada już dokładny zapisany przegląd zachowania infrastruktury. Instalacja nowego kandydata nie dodaje tej funkcji do poprzedniego środowiska uruchomieniowego. W przypadku starszej instalacji najpierw sprawdź przejście samego backendu za pomocą `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`. Po przeglądzie i aktywacji tego przejścia przygotuj `local-sync` ponownie. Krok dotyczący samego backendu zachowuje właściciela i aplikacje; kolejny plan lokalny obejmuje ich restart oraz utrzymuje zaktualizowany backend na potrzeby wycofania właściciela. Zobacz [przekazanie backendu](./backend-handoff.md), aby poznać jego zakres i kontrakt odzyskiwania.

Programowe weryfikatory importują `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` lub `runtimeDigestRecord` z `@omnitron-dev/omnitron/runtime-artifact`. Funkcja `inspectRuntimeArtifact` zwraca sprawdzenie `assertUnchanged()` dla zweryfikowanej migawki systemu plików (`RuntimeArtifact`) i przyjmuje opcjonalne wywołanie zwrotne `readDetails` wykonywane pomiędzy weryfikacją skrótu a końcowym jednoprzebiegowym sprawdzeniem świeżości. Zmieniona migawka unieważnia dowód; nie stanowi on trwałego upoważnienia do wykonania ani aktywacji.

## Śledzenie wdrożenia {#trace-a-deployment}

Otwórz **Projects → Deployments** i wybierz docelowy stos. Dopasuj identyfikator wydania i odbiorcę do śledzonej operacji. Zakończony transfer potwierdza wyłącznie dostarczenie. Przed zamknięciem okna sprawdź uruchomienie oraz kondycję każdej generacji.

| Etap | Polecenie i dowód |
| --- | --- |
| Budowanie | `omnitron release plan-build <project> <stack>` zapisuje definicję Pipeline dla wybranego wystawcy oraz przypiętych commitów projektu i frameworka. Przejrzyj wyjściowy plik przed zapisaniem. |
| Inspekcja | `omnitron pipeline show <id>` odczytuje zapisaną definicję wraz z wartościami środowiskowymi. Zachowaj wynik w poufności. Dla uruchomienia użyj `omnitron pipeline status <runId>`. |
| Weryfikacja kopii odzyskiwania | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` weryfikuje zatrzymaną kopię PostgreSQL i MinIO na węzłach ujętych w rejestrze. |
| Próba migracji | `omnitron stack prepare-rehearsal <project> <stack> <release>` wykorzystuje przebieg weryfikacji fizycznej. Następnie `omnitron stack rehearse-migrations <project> <stack> <release>` uruchamia zweryfikowany rejestr aplikacji na tej prywatnej kopii. |
| Test powrotu po zapisach | `omnitron stack plan-recovery <project> <stack> <release>` tworzy definicję powiązaną z wydaniem powrotnym, commitem sondy oraz węzłem QA. Jego krok QA uruchamia `omnitron pipeline qualify-recovery` z przypiętym weryfikatorem i danymi wejściowymi. |
| Sprawdzenie dopuszczenia | `omnitron stack check-release <project> <stack> <release>` raportuje, czy cel akceptuje to wydanie. Przejrzyj jego blokady przed zatrzymaniem czegokolwiek. |

### Odzyskiwanie utraconej odpowiedzi {#recover-a-lost-reply}

Najpierw zbadaj pierwotne uruchomienie za pomocą `omnitron pipeline reconcile <runId>`. Uzgadnianie odczytuje potwierdzenia. Sam brak odpowiedzi nie mówi jeszcze, czy odbiorca zdążył już podjąć działanie.

- Dla wybranego wydania **potwierdź działające generacje** za pomocą `omnitron stack confirm-start <project> <stack>`. Podaj pierwotną flagę `--release`, skrót `--manifest` oraz `--node-id`. Pozwala to sprawdzić działające aplikacje bez uruchamiania kolejnej kopii.
- Dla pełnego zatrzymania **potwierdź pierwotną operację** za pomocą `omnitron stack confirm-stop <project> <stack>`. Dopasuj `--operation`, `--source-node` i `--source-host` do zweryfikowanego zatrzymania.
- Dla przerwanej aktualizacji lokalnej `omnitron runtime update resume-apps <digest> <project> <stack>` wyświetla podgląd aplikacji pominiętych po niepowodzeniu warunku wstępnego. Zweryfikuj proponowaną listę przed podaniem `--review`.

### Inspekcja przerwanej instalacji {#inspect-an-interrupted-installation}

W przypadku przerwanego etapu pasywnego użyj `omnitron fleet rollout inspect-stage-fence <node>` wraz z wykwalifikowanym inspektorem. Odpowiadające polecenie administratora systemu Linux to `omnitron service inspect-stage-fence`. Zachowaj obserwację i zweryfikuj dowody dotyczące hosta oraz ponownego uruchomienia przed użyciem `omnitron fleet rollout recover-stage-fence` lub jego lokalnego odpowiednika `omnitron service recover-stage-fence`.

Polecenie `omnitron service recover-installation` analizuje nieaktywny instalator i jego dzierżawę. Wycofaj wyłącznie zweryfikowaną dzierżawę na dołączonej instancji. Wewnętrzny krok `omnitron fleet retain-bundles` wchodzi w skład nadzorowanego przepływu pracy. Zachowaj jego potwierdzenie wraz z uruchomieniem.

## Cykl życia demona {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Uruchamia demona w tle. Automatycznie wykrywa plik `omnitron.config.ts` w bieżącym katalogu roboczym lub dowolnym katalogu nadrzędnym.

| Opcja                        | Działanie                                                               |
| ---------------------------- | ----------------------------------------------------------------------- |
| `-c, --config <path>`        | Jawna ścieżka do `omnitron.config.ts`                                   |
| `-p, --project <name>`       | Początkowa nazwa projektu (domyślnie: wykrywana automatycznie z CWD)    |
| `-f, --foreground`           | Uruchomienie demona podpiętego do terminala lub nadzorcy procesów       |
| `--no-infra`                 | Pominięcie przygotowywania infrastruktury Docker                        |
| `--no-watch`                 | Wyłączenie obserwowania plików w całym demonie                          |
| `--master`                   | Pierwsze uruchomienie: konfiguracja jako master w klastrze              |
| `--slave [host:port]`        | Pierwsze uruchomienie: konfiguracja jako slave; opcjonalny adres mastera |
| `--webapp` / `--no-webapp`   | Przełączenie automatycznego uruchamiania interfejsu konsoli             |

Uruchomienie na pierwszym planie przekazuje sterowanie do cyklu życia demona, a nie do procedury zakończenia CLI. Po inicjalizacji proces kontynuuje obsługę RPC; za jego zatrzymanie odpowiada Titan. Jeśli demon jest już uruchomiony, kolejne wywołanie `up --foreground` raportuje ten stan i kończy działanie bez uruchamiania drugiego kontrolera.

### `omnitron down` {#omnitron-down}

Zatrzymuje demona — bezpiecznie zatrzymuje każdy obsługiwany projekt, stos i kontener infrastruktury należący do tej samodzielnej instalacji. Obsługuje globalną flagę `--json` i kończy działanie kodem niezerowym, jeśli zatrzymanie się nie powiedzie lub nie można połączyć się z demonem.

### `omnitron release preflight` {#omnitron-release-preflight}

Sprawdza dostępność narzędzi budowania, skonfigurowaną przepustowość buildera, aktywne i zakolejkowane zadania oraz obsługę publikacji w magazynie współdzielonym. Obsługuje `--json` na potrzeby bramek CI lub potoków.

### `omnitron release builds [project]` {#omnitron-release-builds}

Wyświetla listę zadań budowania kontrolera, opcjonalnie ograniczoną do jednego ujętego w rejestrze `[project]`. Obsługuje `--json` dla agentów lub klientów CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Odczytuje pojedyncze zadanie budowania po jego identyfikatorze, wraz z bramkami, postępem i ostatnim błędem. Przekazanie `--follow` pozwala obserwować przejścia między fazami aż do zakończenia zadania; obsługuje `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Anuluje po identyfikatorze jedno zakolejkowane lub wykonywane zadanie budowania bez naruszania slotów zajętych przez inne projekty. Obsługuje `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Odczytuje decyzję o dopuszczeniu wdrożenia dla lokalnego lub zdalnego stosu, korzystając z tej samej metody tylko do odczytu co okno wdrażania w Console. Obsługuje `--json` i kończy działanie kodem niezerowym w przypadku odmowy.

| Opcja | Działanie |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: ocena ponownego uruchomienia aplikacji na tym samym właścicielu i zachowanych kontenerach |
| `--add-application <name>` | Z opcją `--infrastructure preserve`: ocena dodania jednej niezależnej aplikacji (bez zależności startowych ani migracji) po stronie odbiorcy obsługującego `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Z opcją `--infrastructure preserve`: ocena powrotu z rozszerzenia o pojedynczą aplikację (wynikową ocenę przekazuje się do `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Ponowne sprawdzenie dokładnego przygotowanego źródła zastępczego |
| `--recovery-release <id>` | Ocena wydania powrotnego zakwalifikowanego do zapisu na zmigrowanym schemacie |
| `--recovery-run <uuid>` | Natywny identyfikator przebiegu kwalifikacji dla wydania odtworzeniowego |
| `--recovery-probe <commit>` | Pełny commit Git zakwalifikowanej sondy odtworzeniowej aplikacji |
| `--first-write` | Inspekcja nadzorowanych aplikacji oraz dopuszczenia pierwszego zapisu dla migracji addytywnej |
| `--verify-run <uuid>` | Ponowny odczyt natywnej zamkniętej kopii fizycznej podczas inspekcji pierwszego zapisu |

### `omnitron ping` {#omnitron-ping}

Sprawdza, czy demon odpowiada na swoim gnieździe. Kod wyjścia `0` oznacza dostępność; kod niezerowy oznacza, że demon jest zatrzymany lub nieosiągalny. Obsługuje `--json`.

### `omnitron kill` {#omnitron-kill}

Wymusza zakończenie lokalnego procesu demona, gdy `omnitron down` nie odpowiada. Nie wykonuje bezpiecznego wygaszania aplikacji; po użyciu należy sprawdzić działające procesy oraz potwierdzenia właściciela.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Rejestruje procesy platformy w systemie operacyjnym. W trybie rezydentnym właściciel utrzymuje działanie aplikacji, podczas gdy niezależny opiekun nadzoruje backend. W trybie sprzężonym demon jest również właścicielem procesów aplikacji, więc jego awaria może przerwać ich działanie. Nadzór systemu operacyjnego i nadzór aplikacji mają rozdzielone zakresy odpowiedzialności.

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron service install` | Rejestruje nadzór systemu operacyjnego; tryb rezydentny wymaga zatrzymanego backendu i właściciela |
| `omnitron service install --prepare` | Przygotowuje niezależne definicje usług właściciela i backendu bez zatrzymywania procesów |
| `omnitron service install --prepare --owner-runtime <sha256>` | Przygotowuje zainstalowaną wersję właściciela oddzielnie od wybranego opiekuna i backendu |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Dedykowane konto usługi Linux publikuje swój sprawdzony rekord nadzoru i zachowuje poprzednika. |
| `omnitron service system-pair <action>` | Administrator hosta przegląda, instaluje lub uruchamia dedykowaną parę systemd. Instalacja i uruchomienie wymagają dokładnej oceny. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Odczytuje oba zachowane podglądy środowiska uruchomieniowego w kontekście dedykowanej tożsamości usługi Linux. |
| `omnitron service system-transition <operation>` | Nadzoruje ocenione przejście pary systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` akceptuje także skrót SHA-256 poprzedniego pliku `prepared.json` podczas zastępowania niezgodnego, odrzuconego operatora bezpośredniego (ukryte polecenie `omnitron service system-seal` pieczętuje niepotwierdzone przygotowanie bezpośrednie). |
| `omnitron service receiver-completion --request <base64url>` | Kończy nierozstrzygniętą instalację odbiorcy pasywnego z jego zachowanego, zweryfikowanego źródła za pośrednictwem niezależnego inspektora bez ponownego przesyłania. |
| `omnitron service receiver-retention --request <base64url>` | Wycofuje wyłącznie zweryfikowane duplikaty `source/` i `runtime.tgz` z wcześniejszego etapu odbiorcy pasywnego po zwykłej instalacji kolejnej wersji. |
| `omnitron service user-enrollment --request <input>` | Inspekcja rejestracji menedżera użytkownika systemu Linux tylko do odczytu (wymagane `--json`; nie wystawia wyzwania dzierżawy ani nie wprowadza zmian). |
| `omnitron service user-operator <operation> --review <digest>` | Odbiera lub bada zakwalifikowany, nieaktywny operator menedżera użytkownika systemu Linux (`inbox`, `place`, `inspect`) w ramach aktywnej dzierżawy Fleet. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Przygotowuje propozycję menedżera użytkownika systemu Linux w ramach aktywnej dzierżawy Fleet bez wprowadzania żadnych zmian. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Wiąże zweryfikowany operator i plan użytkownika Fleet na zgłoszonym hoście (lub bada zachowane zatwierdzenie). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Wykonuje jednokrotnie (`execute`) lub obserwuje (`observe`) dokładnie zatwierdzone polecenie menedżera użytkownika w ramach aktywnej dzierżawy Fleet (ukryty worker `omnitron service user-pair-maintenance --selector <hex>` obsługuje ocenione wstrzymania bramy). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Bada lub odtwarza starszą barierę pasywnego przygotowania podczas przejścia dostarczania systemowego w systemie Linux |
| `omnitron service recover-installation` | Bada lub odtwarza przerwaną instalację usługi systemu operacyjnego |
| `omnitron service uninstall` | Zatrzymuje nadzorowanego demona i usuwa usługę |
| `omnitron service status` | Informuje, czy system operacyjny prowadzi nadzór i jaki stan raportuje |

Przygotowanie domyślnie przypisuje obu rolom wybrane zapieczętowane środowisko uruchomieniowe. `--owner-runtime` wybiera innego, już zainstalowanego i zweryfikowanego właściciela na podstawie pełnego skrótu SHA-256. Jego natywny plik wykonywalny i zadeklarowane możliwości muszą spełniać wymagania wybranego backendu. Po ocenionym zatrzymaniu należy zainstalować usługę z tym samym skrótem właściciela, skrótem wybranego backendu i zakresem usługi. Gdy procesy są zatrzymane, można powtórzyć `service install --prepare`, aby ocenić inne zainstalowane role. Zapisany plan musi nadal należeć do tej samej instancji, katalogu wykonawczego, zakresu i usług natywnych; jego zwalidowane środowisko prywatne jest zachowywane dokładnie, w tym sekrety nieobecne w bieżącej powłoce. Nieprawidłowe zapisane rekordy powodują odrzucenie przygotowania. Instalacja zachowuje ścisłe dopasowanie ról pod blokadą operacji środowiska uruchomieniowego i wymaga zatrzymanych procesów oraz wyciszonych usług natywnych; sam brak pliku PID jest niewystarczający. Polecenie nie zatrzymuje usług, nie wybiera wersji awaryjnej ani nie aktualizuje automatycznie możliwości starszego właściciela. Aktualizacje samego backendu korzystają z `backend upgrade` i zachowują obecnego właściciela.

| Platforma | Zakres (`--scope user\|system`) | Co jest zapisywane |
| --------- | ------------------------------- | ------------------ |
| macOS | `user` (domyślny dla mastera) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` w trybie rezydentnym) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` w trybie rezydentnym) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` w trybie rezydentnym) |
| Linux | `system` (domyślny dla slave'a) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` w trybie rezydentnym) |

**Restartowanie dotyczy wyłącznie awarii**, więc `up` i `down` zachowują swoje dotychczasowe znaczenie. Poprawne `omnitron down` kończy się kodem 0 i pozostawia demona zatrzymanego; awaria lub `SIGKILL` kończą się nieprawidłowo i powodują ponowne uruchomienie (`KeepAlive={SuccessfulExit:false}` w launchd, `Restart=on-failure` w systemd). Zainstalowanie usługi nie odbiera możliwości użycia `down`.

W trybie sprzężonym nadzorca uruchamia ten sam plik `daemon-entry.js`, który rozwidla `omnitron up` — jedną ścieżkę kodu demona z dwoma mechanizmami uruchamiającymi — a ten punkt wejścia utrzymuje strażnika PID pojedynczej instancji, dzięki czemu oba nigdy nie mogą związać tego samego gniazda jednocześnie.

## SDK deweloperskie {#development-sdk}

Od wersji Omnitron 0.4.9 uruchomienie lub ponowne uruchomienie aplikacji źródłowej
odświeża przed startem jej istniejące konteksty esbuild. Naprawiona instalacja
pakietu jest rozwiązywana ponownie nawet wtedy, gdy pliki źródłowe aplikacji nie
uległy zmianie. CLI i RPC zgłaszają powodzenie wyłącznie dla aplikacji
potwierdzonych jako działające (online); przed ponowieniem próby sprawdź nieudane
lub trwające uruchomienie.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron sdk init` | Przygotuj hook pnpm przestrzeni roboczej konsumenta oraz plik blokady dystrybucji |
| `omnitron sdk dev [checkout]` | Wybierz lokalne SDK i obserwuj je; `--stack <name>` włącza odświeżanie obserwowanych aplikacji lokalnych; `--reuse-only <digest>` ponownie wykorzystuje zweryfikowaną kompilację bez ponownego budowania |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Zbuduj SDK, uruchom zatrzymane lokalne drzewo robocze na zweryfikowanej infrastrukturze i kontynuuj obserwowanie. Dodaj `--no-watch`, aby wykonać pojedyncze uruchomienie. |
| `omnitron sdk status [--stack <name>] [--explain]` | Zweryfikuj importy i wyświetl aktywne źródło. Dla stosu porównaj jego dane wyjściowe SDK i bieżące generacje właściciela z zapisanymi potwierdzeniami odświeżenia. Flaga `--explain` uruchamia diagnostykę offline lokalnych metadanych rejestru, rewizji/drzewa kopii roboczej (checkout), pliku blokady/danych wejściowych, rozwiązanych wersji SDK oraz `previous.identity` (`device-changed-without-uuid`; nowe potwierdzenia w systemie macOS wiążą UUID woluminu APFS + i-węzeł) bez kontaktowania się z właścicielem (`admission: "not-checked"`). Obsługuje globalną flagę `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Potwierdź jedno świeże uruchomienie `preserve` (lub zmianę ograniczoną do zadeklarowanych `staticCheckoutFiles`) na niezmienionym, zaakceptowanym SDK z rejestru bez naruszania innych stosów. Akceptuje pełne identyfikatory commitów konsumenta w zapisie SHA-1 (40 znaków szesnastkowych) lub SHA-256 (64 znaki szesnastkowe) małymi literami, zgodne z formatem obiektów repozytorium. |
| `omnitron sdk prepare [checkout] --check` | Sprawdź, czy kolejny wybór deweloperski wymaga migawki odzyskiwania. Pomiń `--check`, aby zachować ją podczas gdy konsumenci obsługują ruch. |
| `omnitron sdk reconcile --stack <name> --check` | Sprawdź zapisane uruchomienie SDK względem właściciela. Pomiń `--check`, aby potwierdzić przyjęte do wiadomości uruchomienie. |
| `omnitron sdk adopt --stack <name> --check` | Przy zatrzymanych konsumentach przejrzyj bieżące pliki. Flaga `--review <digest>` akceptuje przejrzany stan i zachowuje wcześniejszą niepewną próbę w historii. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Przywróć lub przygotuj zweryfikowane przejście zamrożonego SDK z rejestru z jawnymi artefaktami wycofania (weryfikując pełne identyfikatory obiektów konsumenta SHA-1/SHA-256; przy pierwszym przejściu bez wcześniejszego potwierdzenia SDK może zachować jedną dokładną zatwierdzoną w repozytorium łatkę `@omnitron-dev/prism` do wycofania pod `plan.before.rollbackPatch`; ustaw `OMNITRON_SDK_INSPECTION_PNPM` na bezwzględną ścieżkę pliku binarnego pnpm podczas inspekcji równorzędnego projektu lokalnego przypinającego inną wersję pnpm) |
| `omnitron sdk vendored` | Przywróć zatwierdzone archiwa SDK i zweryfikuj spójność ich pliku blokady, zainstalowane pliki oraz pakiety przechodnie |
| `omnitron sdk recover [--stack <name>]` | Przywróć zachowane bajty SDK i powiązania zależności bez ponownego budowania ani instalowania |

Każde polecenie przyjmuje `--project-dir <path>`. Wybór deweloperski jest
lokalny dla danej maszyny. Proces obserwujący działa na pierwszym planie w
`sdk dev`; zapisanie wyboru nie tworzy procesu obserwującego w tle. Pozostaw to
polecenie uruchomione lub wznów je po zakończeniu.

Polecenie `recover` wymaga zachowanego przejścia ze zweryfikowaną własnością
plików oraz zatrzymanych aplikacji źródłowych. Z flagą `--stack` sprawdza
również wskazany stos lokalny. Odmawia nadpisania niepowiązanych zmian ani
danych wyjściowych, których własność nie została zapisana przed przerwaną
kompilacją lub instalacją. Odzyskiwanie przywraca bajty i powiązania; nie
uruchamia ponownie aplikacji ani nie poświadcza ich gotowości. Przed wznowieniem
pracy sprawdź `sdk status` oraz przejrzany stan stosu.

Od wersji Omnitron 0.4.9 polecenie `sdk status` weryfikuje również bieżące dane
wejściowe kompilacji Turbo, natywnego producenta Node oraz skróty danych
wyjściowych. Zgłasza aktualną kompilację wyłącznie wtedy, gdy zgadzają się one z
zapisanym punktem kontrolnym kompilacji. Zmienione źródła lub zależności,
niepełna kompilacja albo starszy punkt kontrolny wymagają ponownego zbudowania
za pomocą `sdk dev`; inspekcja nigdy nie instaluje, nie buduje ani nie
uruchamia ponownie aplikacji.

W przypadku stosu działającego na potwierdzonej instalacji SDK z rejestru
polecenie `sdk status --stack` weryfikuje również nowe generacje aplikacji
wytworzone przez łańcuch zaakceptowanych aktualizacji środowiska uruchomieniowego
`local-sync` (wykorzystując punkt odniesienia `registrySdk` tylko do odczytu
dołączony przez `runtime update prepare`, gdy powiązana ścieżka
`registeredPath` wskazuje na fizyczny katalog `root`, a obsługujące generacje,
identyfikator właściciela, zachowany identyfikator zatrzymania oraz inwentarz są
zgodne na etapach prepare, admit, restore i accept). Wartość `registrySdk`
stanowi wyłącznie dowód odniesienia dla `sdk status --stack` — nigdy nie
modyfikuje potwierdzeń instalacji ani nie autoryzuje wyboru SDK, odzyskiwania,
uzgadniania czy migracji, i nie może zostać wystawiona przez przerwany plan,
wycofanie, zwykłe zatrzymanie/uruchomienie, `preservationRenewal` ani zmienioną
kopię roboczą (checkout). Podczas zachowywania SDK wiersze postępu raportują
ukończone zwykłe pliki, dowiązania symboliczne oraz logiczne MiB co najwyżej raz
na 2 sekundy (oraz raz na etapie `verify`).

Obserwowanie SDK wykorzystuje Xec Loader do monitorowania systemu plików. Od
wersji Omnitron 0.4.9 obserwowane katalogi i pliki współdzielone podążają za
grafem zadań Turbo; dane wejściowe Turbo decydują o tym, czy zmiana wymaga
kompilacji. Zadeklaruj dane wejściowe kompilacji w Turbo, w tym generatory i
współdzieloną konfigurację. Nieobsługiwane lub nieograniczone katalogi główne
obserwacji powodują jawny błąd. Zapisy atomowe są wykrywane, zmiany są łączone,
a modyfikacje wprowadzone w trakcie kompilacji są przetwarzane po jej
zakończeniu. Wygenerowane dane wyjściowe i zainstalowane zależności nie wywołują
pętli ponownego budowania. Anulowanie zamyka procesy obserwujące i oczekuje na
ustabilizowanie aktywnej kompilacji.
Zobacz [lokalne tworzenie SDK i wdrożenia z rejestru](./releases.md#local-sdk-development-and-registry-deployments).

## Zarządzanie projektami {#project-management}

*Projekt* to jedno repozytorium z wieloma nazwanymi stosami. Zarejestruj
repozytorium raz; konfiguracje w podkatalogach dodają stosy do tego
właściciela. Zobacz [projekty i stosy](./projects.md), aby zapoznać się z
kompozycją i bezpieczną konsolidacją.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron project add <name> <path>` | Zarejestruj repozytorium jednorazowo |
| `omnitron project configuration list <project>` | Wyświetl listę posiadanych źródeł konfiguracji |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Zaimportuj każdy stos źródłowy; opcjonalna flaga `--registration` zachowuje starszą przestrzeń nazw |
| `omnitron project configuration detach <project> <name>` | Przywróć zaimportowane źródło jako samodzielną rejestrację bez ponownego uruchamiania aplikacji |
| `omnitron project topology` (opcjonalny projekt, `--stack <name>`) | Skonfigurowane zależności i ostrzeżenia o pokryciu; obsługuje globalną flagę `--json` |
| `omnitron project list` (alias `proj list`) | Wyświetl listę projektów dodanych do rejestru |
| `omnitron project remove <name>` | Usuń z rejestru (nie usuwa plików) |
| `omnitron project scan` | Przeskanuj procedury startowe aplikacji i zaraportuj ich wymagania infrastrukturalne |

Aliasy: `omnitron proj` działa tak samo jak `omnitron project`.

## Zarządzanie stosami {#stack-management}

*Stos* (*stack*) to nazwane środowisko w obrębie projektu (typowe
wartości: `dev`, `staging`, `prod`). Stosy zawężają zakres wdrożeń oraz
infrastruktury do wybranego podzbioru aplikacji projektu.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Wszystkie stosy ze wszystkich projektów (filtrowanie za pomocą `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tworzy nowy stos (`-t, --type local\|remote\|cluster`, domyślnie `local`; `-a, --apps` nazwy rozdzielone przecinkami lub `all`, domyślnie `all`) |
| `omnitron stack delete <project> <stack>` | Usuwa stos |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status poszczególnych aplikacji w ramach stosu (oraz opcjonalne oczekiwanie na potwierdzenie zdalnego wdrożenia) |
| `omnitron stack progress <project> [stack]` | Najnowsza obserwacja zdalnego transferu dla stosu, węzła i aplikacji, wraz z identyfikatorem operacji oraz ewentualnym identyfikatorem wydania |
| `omnitron stack diagnose <project> <stack>` | Kontrola wymagań wstępnych w trybie tylko do odczytu oraz planowanych zmian przed uruchomieniem |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Podgląd lub potwierdzenie przez administratora [obserwacji zachowanych kontenerów](#revalidate-local) (`--checkout-restart` zapewnia zgodność z wcześniejszym lokalnym backendem sprzed wprowadzenia odzyskiwania po restarcie bramy checkout). Pozostawia aplikacje zatrzymane lub uruchomione w stanie, w jakim je zastano. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Podgląd lub potwierdzenie przez administratora [przeładowania modułu Lua lokalnej bramy](#reload-local-gateway) na działającym lokalnym stosie z drzewa roboczego z zachowanymi kontenerami (`--revalidate` wykonuje sprawdzenie po restarcie Dockera). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Przegląd zmiany lokalnej bramy po zimnym starcie bez uruchamiania aplikacji.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Pobiera brakujące wydanie ze skonfigurowanego magazynu, weryfikuje dopuszczenie celu i przygotowuje archiwa na lokalnym lub zdalnym stosie |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Uruchamia stos. Jawnie wskazane wydanie staje się trwałym wyborem lokalnym, a kolejne uruchomienia wykorzystują je ponownie. Z flagą `--infrastructure preserve`, opcje `--add-application` / `--return-expansion` stosują lub cofają rozszerzenie o pojedynczą aplikację. |
| `omnitron stack start <project> <stack> --working-tree` | Uruchamia zatrzymany lokalny stos ze wskazanego w konfiguracji źródła i czyści wybór wydania. Stosy obsługujące wyłącznie wydania odrzucają tę opcję. |
| `omnitron stack resume <project> <stack>` | Wznawia zachowane wydanie na węzłach po potwierdzonym zatrzymaniu klastra. Wyniki częściowe i niepotwierdzone kończą się kodem wyjścia różnym od zera. Szczegóły każdego węzła można sprawdzić w danych wyjściowych `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Sprawdza każdy cel za pomocą `--dry-run`. Domyślnie zatrzymuje aplikacje i kontenery, zachowując wolumeny. Dodanie `--keep-infrastructure` zatrzymuje aplikacje z zachowaniem kontenerów i ich własności. Do wykonania operacji należy użyć tego samego trybu i skrótu. |
| `omnitron stack runtime <project> <stack>` | Wyświetla szczegóły środowiska uruchomieniowego (kontenery, porty) |

Zatrzymanie serwisowe obejmujące wyłącznie aplikacje wyłącza również automatyczne
wznawianie aplikacji i zachowuje wybrane wydanie. Restart backendu lub właściciela
nie uruchamia go ponownie — należy użyć jawnego polecenia `stack start`. Oba tryby
zatrzymania współdzielą te same uprawnienia, mechanizm przeglądu, barierę wykonania
oraz potwierdzenia dla poszczególnych węzłów. Starszy węzeł zdalny, który nie potrafi
potwierdzić zachowania stanu, blokuje przygotowanie zamiast stosowania destrukcyjnego
rozwiązania awaryjnego. Zobacz [potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops).

### Po lokalnym restarcie Dockera {#revalidate-local}

Jeśli te same kontenery ponownie są w dobrej kondycji, ale zmieniła się ich
obserwowana generacja, administrator może zweryfikować dowody w działającym
backendzie. Warunkiem jest obecny w rejestrze stos lokalny będący właścicielem
swojej infrastruktury, zachowana alokacja oraz istniejące zatwierdzenie
uruchomienia w trybie zachowania.

```bash
omnitron --json stack revalidate sample dev
```

Porównaj projekt, stos, identyfikatory kontenerów oraz zmiany w podglądzie.
Przed podjęciem decyzji o potwierdzeniu sprawdź wartość `data.launch`.

| Co uległo zmianie? | `data.launch` | Skutek potwierdzenia |
| --- | --- | --- |
| Zatwierdzenie nadal pasuje | `unchanged` | Zapisane zatwierdzenie uruchomienia pozostaje aktualne. |
| Różni się wyłącznie natywna obserwacja | `renew` | Omnitron odnawia zatwierdzenie na podstawie tej obserwacji. |
| Poprzedniego uruchomienia nie można odtworzyć z nowych dowodów | `separate-review-required` | Monitorowanie otrzymuje nową obserwację. Zapisane uruchomienie pozostaje bez zmian. |

Jeśli uruchomienie wymaga osobnego przeglądu, sprawdź je za pomocą
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Aby potwierdzić, przekaż dokładną wartość `data.digest` do polecenia
`omnitron stack revalidate sample dev --review <digest>`. Spowoduje to
ponowną inspekcję kontenerów. Zastąpiony kontener lub zmieniony właściciel,
konfiguracja albo powiązanie ingress blokują potwierdzenie. Żaden z tych
kroków nie uruchamia aplikacji, nie tworzy kontenerów, nie wybiera wydania
ani nie wykonuje migracji.

### Przeładowanie modułu Lua lokalnej bramy {#reload-local-gateway}

Na działającym, niezależnie zarządzanym lokalnym stosie z drzewa roboczego
z zachowanym kontenerem bramy administrator może przejrzeć i przeładować pojedynczy
istniejący plik `lua/*.lua` (uprawnienia `0644`) zmieniony między dwoma różnymi
40-znakowymi commitami Git bez zatrzymywania aplikacji ani zastępowania kontenera.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Podgląd odczytuje oba commity z lokalnych obiektów Git, weryfikuje, czy HEAD,
indeks Git oraz bieżące zamontowane pliki są zgodne z `--to`, sprawdza cztery
montowania bramy tylko do odczytu (`nginx.conf`, `docker-entrypoint.sh`,
`maintenance.html`, `lua`) i zwraca `operation: "reload"` (lub `"adopt"`, gdy
wcześniej potwierdzone przeładowanie oczekuje już tylko na uzgodnienie przez
monitor) wraz z 64-znakowym skrótem SHA-256 w polu `digest`. Potwierdź za pomocą
`--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Przeładowanie testuje konfigurację OpenResty, zapisuje prywatne potwierdzenie
zamiaru w `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, wysyła
pojedynczy sygnał `HUP`, oczekuje na zastępcze procesy robocze pod tym samym
procesem głównym i odnawia zapisane zatwierdzenie uruchomienia tylko wtedy, gdy
`launch` ma wartość `renew`. Jeśli podczas potwierdzania zostanie utracone
potwierdzenie RPC, CLI kończy działanie z kodem różnym od zera oraz `outcome: "unknown"`
i nie ponawia próby automatycznie; przed podjęciem kolejnego działania należy
ponownie sprawdzić stos oraz podgląd.

W przypadku wyłączonego stosu lokalnego użyj `--retained-stop <uuid>` z bieżącym
ukończonym zatrzymaniem `--keep-infrastructure` (zimne zatrzymanie bramy, w którym
nie działa żaden aktywny monitor infrastruktury, ustawia `coldGateway: true` w
`stack stop --keep-infrastructure --dry-run` i wymaga niezależnego potwierdzenia
inwentarza oraz jawnego `--review <digest>`, zapisując `retainedGatewaySha256`).
Opcje `--revalidate` i `--retained-stop` wzajemnie się wykluczają, a `--retained-stop`
musi być identyfikatorem UUID v4 zapisanym małymi literami. Sprawdź każdy zachowany
identyfikator kontenera, czas uruchomienia oraz skrót Lua. Zachowaj te same commity
i UUID zatrzymania podczas dodawania `--review <digest>`. Podgląd i potwierdzenie
raportują `savedStart: null` oraz `launch: "separate-review-required"`. Aplikacje
pozostają zatrzymane. Potwierdzenie bramy nie autoryzuje SDK, kopii zapasowej ani
migracji bazy danych.

### Ponowne uruchomienie z zachowaną infrastrukturą {#restart-with-preserved-infrastructure}

W przypadku zachowanego wydania sprawdź uruchomienie w trybie zachowania przed jego wykonaniem:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Po przejrzanym zatrzymaniu użyj zwróconego skrótu do tego konkretnego uruchomienia:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Uruchomienie w trybie zachowania ponownie weryfikuje dopuszczenie wydania oraz
natywne dowody infrastruktury. Pomija udostępnianie zasobów, konfigurację wstępną,
migracje, wysyłanie plików statycznych oraz przygotowanie środowiska; każda
niezgodność powoduje odrzucenie uruchomienia. Zmiana środowiska uruchomieniowego
lub ścieżki instalacji może unieważnić wcześniejszy skrót, wymagając nowego przeglądu.

Polecenie `stack stop --keep-infrastructure` trwale wybiera politykę zachowania.
Zwykłe uruchomienie ani automatyczny start nie mogą po cichu zastąpić jej
uzgadnianiem. Jawne `--infrastructure reconcile` jest osobno przeglądaną operacją
udostępniania zasobów, konfiguracji wstępnej i migracji. Zobacz [własność infrastruktury](./infrastructure.md#infrastructure-ownership),
aby poznać granice odpowiedzialności.

Przed pierwszym uruchomieniem lub po zmianie środowiska:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Ten sam raport pojawia się w sekcji **Stacks → Diagnose** w Console. Dane JSON
zawierają pola `checkedAt`, `durationMs`, `status`, ustrukturyzowane `checks` oraz
jawny zakres `deferred`. Kod wyjścia `0` oznacza pomyślne przejście kontroli wymagań
wstępnych (ewentualnie z planowanym utworzeniem lub pobraniem zasobów); `1` oznacza
wykrycie blokad; `2` oznacza niekompletne dowody lub niepowodzenie żądania. Pomyślna
kontrola wymagań wstępnych nie poświadcza poprawności migracji bazy danych ani
uruchomienia aplikacji. Nie jest wykonywane żadne udostępnianie zasobów ani migracja.

Lokalne kontrole Dockera obejmują zadeklarowaną własność kontenerów, zmiany
specyfikacji, stan zdrowia, dostępność obrazów i nazwanych wolumenów, montowania
typu bind oraz konflikty portów hosta. Kontrole zdalnych hostów docelowych pozostają
jawnie niekompletne; polecenia `infra inspect` oraz `node check` dostarczają
uzupełniających dowodów. Konfiguracja projektu to konfiguracja załadowana przez
demona — przeładuj ją po edycji plików konfiguracyjnych projektu.

### Przenoszenie zatrzymanego stosu na zweryfikowany węzeł {#move-a-stopped-stack}

| Polecenie | Co ustala |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Zapisuje przenośne deklaracje wdrożenia na zakwalifikowanej maszynie budującej. |
| `omnitron stack review-host-bindings <project> <stack>` | Odczytuje publiczną konfigurację hosta oraz skróty jednostek dla wydania i docelowego węzła. |
| `omnitron host-config attest <profile>` i `omnitron host-config receive <ticket>` | Poświadcza zainstalowaną konfigurację prywatną i autoryzuje krótkotrwałą pasywną instalację na docelowym hoście Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instaluje zweryfikowane konfiguracje hosta przy użyciu biletu odbiorcy. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Sprawdza wydane subadresy sieci głównej Monero względem portfela przy użyciu solonych odcisków odczytywanych ze standardowego wejścia. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Weryfikuje wydanie oraz docelowy węzeł zatrzymanego stosu. Przekazanie zwróconego skrótu do `--review` zapisuje to rozmieszczenie (uruchomienia należy potwierdzać za pomocą `stack confirm-start --journal-run <ids...>`). |

Decyzja o rozmieszczeniu wskazuje węzeł docelowy. Po uruchomieniu zweryfikuj stan środowiska uruchomieniowego oraz dane aplikacji. [Cykl życia wydania](./releases.md)

## Cykl życia aplikacji {#app-lifecycle}

`omnitron watch` steruje obserwacją źródeł dla pojedynczej aplikacji. Użyj `omnitron watch status <app>`, aby sprawdzić jej rejestrację (wypisuje `Source build <state> · attempt <N> · accepted <N|none>`, jeśli jest dostępna), `omnitron watch suspend <app>`, aby wstrzymać ją na czas działania procesu, oraz `omnitron watch resume <app> <receipt>`, aby przywrócić tę rejestrację dla przyszłych zmian.

Polecenia te przyjmują argument `[app]`. Bez podania aplikacji działają na **wszystkich** zarządzanych aplikacjach.

`start`, `stop` oraz `restart` generują wyłącznie wyjście tekstowe i odrzucają flagę `--json` oraz zmienną `OMNITRON_OUTPUT=json` jeszcze przed rozpoczęciem działania. Użyj `omnitron list --json`, aby uzyskać ustrukturyzowany odczyt wynikowego stanu aplikacji.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron start [app]` | Uruchamia wskazaną aplikację za pośrednictwem działającego demona. Uruchomienie obejmujące całą flotę może również uruchomić demona, który został zatrzymany. |
| `omnitron stop [app] [-f]` | Zatrzymuje wybrane aplikacje. Przekaż `--force`, aby zażądać wymuszonego zatrzymania. |
| `omnitron restart [app]` | Zatrzymanie i ponowne uruchomienie |
| `omnitron reload [app]` | Przeładowuje nadzorowane procesy potomne sekwencyjnie dla wskazanej aplikacji typu bootstrap, przerywając przy pierwszym błędzie procesu potomnego, zmianie tożsamości lub 30-sekundowym przekroczeniu czasu oczekiwania na zdrowie. Aplikacje klasyczne są restartowane. Obecne polecenie zbiorcze wywołuje pełny restart. |

Użyj pełnej nazwy aplikacji, np. `omnitron start project/test/api` lub `omnitron stop project/test/api`, aby ograniczyć żądanie do jednej grupy procesów. Istniejąca aplikacja korzysta ze swojej definicji uruchomienia zapisanej w rejestrze, również po przeładowaniu projektu. Krótka nazwa współdzielona przez dwa stosy wymaga od operatora wskazania pełnej nazwy. Gdy brakuje uchwytu w rejestrze, `start` i `restart` akceptują deklarację z pasującego projektu oraz stosu. Jeśli uruchomienie wskazanej aplikacji nie może połączyć się z demonem, kończy się błędem. Uruchomienie demona za pomocą `omnitron up` może również uruchomić skonfigurowane stosy. Użyj `omnitron stop all`, aby objąć wszystkie zarządzane aplikacje. Operacje te wymagają responsywnego demona. Po komunikacie o niedostępności demona lub zerwaniu połączenia zawsze potwierdź obserwowany stan aplikacji za pomocą `omnitron list --json` zamiast ponawiać próbę w ciemno. Do jawnego zatrzymania demona służy `omnitron down`.

Polecenie `stop` ze wskazaną nazwą steruje bieżącą grupą procesów; **nie** zapisuje trwałego wykluczenia aplikacji we włączonym stosie. Późniejsze uruchomienie stosu lub odtwarzanie po restarcie systemu może uruchomić tę aplikację ponownie. Nie traktuj potwierdzenia pomyślnego zatrzymania jako gwarancji, że port lub tożsamość obciążenia pozostaną wolne dla zamiennika. `stack stop` zapisuje trwałą intencję dla **całego stosu**; nie zastępuje wykluczenia pojedynczej aplikacji przy pozostawieniu pozostałych aplikacji ze stosu aktywnych. [Kontrakt właściciela o ograniczonym zakresie](./backend-handoff.md#owner-compatibility) zapewnia barierę niższego poziomu, jednak publiczny cykl życia pojedynczej aplikacji nie udostępnia jeszcze tej gwarancji.

## Informacje {#information}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Jeden wiersz na aplikację, a następnie po jednym na proces topologii |
| `omnitron status` | Przegląd całego demona (aplikacje, czas działania, lider, infrastruktura) |
| `omnitron config [--json]` | Wypisuje rozwiązaną konfigurację ekosystemu |
| `omnitron init [--force]` | Zapisuje projekt startowy w bieżącym katalogu. Nadpisanie istniejącej konfiguracji wymaga potwierdzenia lub jawnej flagi `--force`. |
| `omnitron init --existing --check` | Wyświetla podgląd deklaracji frameworków i konfiguracji dla istniejącego pakietu lub przestrzeni roboczej. |
| `omnitron init --existing` | Zapisuje pustą konfigurację aplikacji oraz stosu do rejestracji. |

Anulowanie monitu o nadpisanie klawiszami Ctrl+C zachowuje istniejącą konfigurację i kończy działanie kodem `130`. Nieinteraktywne zastąpienie wymaga flagi `--force`. Od wersji Omnitron 0.4.15 flagi `--automation`, `--database` i `--service` wybierają niezależne możliwości dla nowego [szablonu projektu](./projects.md#choose-a-project). W przypadku istniejących przestrzeni roboczych postępuj zgodnie z [przewodnikiem rejestracji](./projects.md#bring-an-existing-project).

**Odczytywanie wierszy podrzędnych `omnitron list`.** Każdy wcięty wiersz stanowi jedną pozycję w topologii procesów aplikacji, a dwie z jego kolumn przekazują informację, której nie da się wyrazić pojedynczą liczbą.

Pozycja puli — taka, która deklaruje `instances > 1` — uruchamia kilka procesów, a wiersz wypisuje jeden z ich identyfikatorów PID, więc wyświetla też bieżącą liczbę działających workerów: `transform (worker) ×2`. Gdy ta liczba odbiega od wartości zadeklarowanej w topologii, jest wyświetlana na żółto jako `×1/2`; `doctor` zgłasza to samo odchylenie jako wykrycie.

Kolumna `RST` pokazuje `-`, a nie `0`, gdy nic nie zlicza restartów danego wiersza. Nadzorca prowadzi licznik restartów dla każdego procesu potomnego, a pula nie jest procesem potomnym nadzorcy, więc w przypadku wiersza puli rzetelną informacją jest to, że restarty nie są śledzone. Wartość `0` sprawiłaby, że stany „nigdy nie restartowany” oraz „niezliczany” wyglądałyby identycznie.

Kolumna `UPTIME` oznacza czas działania procesu, którego PID jest wyświetlany w wierszu — a nie całej aplikacji. Proces potomny, który zrestartował się godzinę temu w aplikacji działającej od tygodnia, wskaże jedną godzinę.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Polecenie korzysta z tych samych ograniczonych kolektorów co widok **System** w Konsoli. Wskazany węzeł jest odpytywany przez uwierzytelnioną sieć mesh. Dane JSON zawierają cel, czasy zbierania, kompletność oraz pełną migawkę. Sprawdź `snapshot.unanswered`, aby zobaczyć błędy poszczególnych kolektorów. Kod wyjścia 1 oznacza odczyt niedostępny, nieaktualny lub częściowy albo zegar hosta wysunięty zbyt daleko naprzód. Wyjście JSON nadal zawiera każdy pomyślnie zebrany pomiar.

Uruchomienie stosu również udostępnia swój wynik w formacie JSON. Wartość `outcome: "confirmed"` wymaga działającego stosu, wszystkich zgłoszonych aplikacji w trybie online oraz braku brakującej infrastruktury lub węzłów. Odpowiedź częściowa zawiera zasoby, których dotyczy problem, i ustawia kod wyjścia 1. Przekroczenie limitu czasu transportu pozostawia wynik niepotwierdzony. Przed ponowieniem żądania sprawdź stos oraz historię wdrożeń.

## Monitorowanie {#monitoring}

Tryb rezydentny wykorzystuje niezależne usługi właściciela oraz strażnika backendu. Zobacz [podmianę backendu](./backend-handoff.md#independent-os-supervision), aby poznać szczegóły przygotowania, odtwarzania po awarii, zakresu systemowego oraz granic awarii właściciela.

### `omnitron logs [app]` {#omnitron-logs-app}

Śledzenie logów. Pomiń `[app]`, aby odczytać własny log demona.

| Opcja | Działanie |
| ------ | ------ |
| `-f, --follow` | Przesyła strumieniowo nowe wpisy |
| `-n, --lines <N>` | Wyświetla ostatnie N wpisów (domyślnie `50`) |
| `-l, --level <lvl>` | Minimalny poziom ważności dla `trace`, `debug`, `info`, `warn`, `error` lub `fatal`. Użyj `unknown` albo poziomu zdefiniowanego przez aplikację, aby dopasować dokładnie. |
| `-g, --grep <pattern>` | Filtruje komunikaty wyrażeniem regularnym |
| `--file` | Czyta z plików logów (automatyczny tryb awaryjny, gdy demon jest offline) |
| `--status` | Pokazuje status lokalnego przechwytywania, trwałej kolejki i zapisu w bazie danych |
| `--node <name-or-id>` | Czyta zreplikowane rekordy z pojedynczego zdalnego węzła figurującego w rejestrze; nigdy nie przełącza się awaryjnie na pliki lokalne |

Do diagnostyki produkcyjnej używaj pełnego uchwytu aplikacji:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` rozwiązuje nazwę węzła lub unikalny prefiks ID poprzez rejestr i korzysta z tego samego kontraktu `OmnitronLogs.streamLogs` co Konsola. `--node` i `--file` wzajemnie się wykluczają. Pomiń `--node` dla maszyny lokalnej. Wyjście JSON zapisuje źródło i węzeł; pusty wynik nie przesądza, że żadne żądanie nie wystąpiło.

### `omnitron monit` {#omnitron-monit}

Interaktywny panel terminalowy pokazujący na żywo stan poszczególnych procesów, zużycie CPU, pamięć RSS oraz liczbę restartów. Naciśnij `q`, aby wyjść; odrzuca `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Złożony raport stanu zdrowia demona i aplikacji na podstawie wskaźników `titan-health`. Pomiń `[app]`, aby uzyskać pełne podsumowanie demona; obsługuje `--json` i kończy działanie kodem niezerowym, gdy ogólny stan jest obniżony lub niezdrowy.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Migawka bieżącego użycia CPU, pamięci, opóźnień, liczników RPC oraz potwierdzenia zapisu metryk (`storage.status`). Obsługuje `--json`.

| Opcja | Działanie |
| --- | --- |
| `--local-postgres-waits` | Sprawdza zagregowane oczekiwania, liczniki tabel, rozmiar całej bazy `databaseBytes`, rozmiary relacji (`metrics_samples`, `logs`, `sync_ingested`) oraz rozmiary i skanowania indeksów `metrics_samples` przy użyciu profilu PostgreSQL lokalnej płaszczyzny sterowania |

### `omnitron telemetry reset` {#telemetry-reset}

Administratorzy mogą resetować metryki oraz logi operacyjne oddzielnie z poziomu CLI lub Konsoli.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administratorzy mogą podejrzeć rozmiar wybranej historii za pomocą `--dry-run` (zachowanie domyślne). `--scope` przyjmuje `metrics`, `logs` lub `both`. Flagi `--review` i `--receipt` wymagają identyfikatora UUID v4 pisanego małymi literami i nie mogą być łączone ze sobą ani z `--dry-run`; zduplikowane flagi `--scope`, `--review` lub `--receipt` oraz nadmiarowe argumenty pozycyjne są odrzucane. Reset trwale usuwa tę historię dla wszystkich aplikacji w bazie PostgreSQL kontrolera (`public.metrics_samples` i/lub `public.logs`), w tym zsynchronizowane kopie. Zapisy audytu, potwierdzenia synchronizacji, pliki logów, kopie zapasowe oraz zdalne bazy danych pozostają nienaruszone. Po resecie mogą pojawić się wpisy z kolejki lub nowe zdarzenia.

Potwierdź jednorazowo za pomocą `--review <uuid>` w tej samej sesji i dla tego samego zakresu w ciągu dwóch minut. Błędy walidacji przed uruchomieniem zgłaszają `outcome: "not-started"`. Jeśli odpowiedź potwierdzająca zostanie utracona, CLI kończy pracę kodem `1` i zwraca `{ scope, outcome: "unknown", receiptCommand }`; sprawdź wynik przez `--receipt <uuid>` z tym samym zakresem zamiast powtarzać reset.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Sprawdza stan zdrowia zgłaszany przez aplikację, zadeklarowaną gotowość oraz dostępność HTTP/TCP. Działający proces ani odpowiedź HTTP 200 nie mogą unieważnić nieudanego testu aplikacji. Bez podania nazwy aplikacji obejmuje każdą lokalną aplikację oraz zadeklarowaną infrastrukturę stosu.

Użyj `omnitron --json health-check [app]`, aby uzyskać ten sam ustrukturyzowany raport. Zarówno tryb czytelny dla człowieka, jak i tryb JSON kończą pracę kodem 1, gdy dowolne sprawdzenie ma status obniżony lub niezdrowy; wyjście JSON zachowuje poszczególne testy wraz z ich przyczynami.

### `omnitron discover` {#omnitron-discover}

Skanuje lokalne kontenery Docker oraz hosty SSH zapisane w rejestrze za pomocą `OmnitronDiscovery.scanAll`, aby wykryć procesy i kontenery zarządzane przez Omnitron, które nie są jeszcze śledzone w rejestrze. Przydatne przy przejmowaniu istniejącej floty.

## Skalowanie {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Zmienia rozmiar jednej zadeklarowanej puli procesów w działającej aplikacji typu bootstrap. Nazwa procesu jest wymagana; rozmiar aplikacji klasycznych oraz procesów typu singleton nie może być zmieniany. Liczba musi być dodatnią bezpieczną liczbą całkowitą. Stała pula przyjmuje wartości od 1 do wartości `maxInstances` z konfiguracji (lub rozmiaru z deklaracji, gdy maksimum nie skonfigurowano). Pula automatyczna zachowuje swój zadeklarowany rozmiar początkowy jako minimum i korzysta z maksimum podanego w konfiguracji albo z czterokrotności rozmiaru początkowego, jeśli maksimum pominięto.

Zmienia to skład puli w czasie działania aż do restartu. Nie przepisuje konfiguracji aplikacji; restart przywraca zadeklarowany rozmiar, a automatyczne skalowanie pozostaje aktywne. Wynik raportuje zaobserwowaną liczebność wybranej puli. Dla agentów polecenie `omnitron --json scale <app> <count> --process <name>` zwraca żądanie, obserwację oraz `lifetime: "until-restart"`. Jeśli wysłane żądanie przekroczy limit czasu lub jego wynik jest nieznany, sprawdź tę pulę przed ponowieniem próby.

Właściciel musi ogłaszać `processPoolResize@1`. Starszy właściciel odrzuci żądanie bez wprowadzania zmian w aplikacji. Zaktualizowanie samego backendu nie dodaje tej możliwości działającemu właścicielowi.

## Diagnostyka {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Jedno przejście przez całą instalację, raportujące problemy wraz z
dowodami pozwalającymi je zidentyfikować oraz poleceniem, które je naprawia.

Narzędzie odczytuje bazę danych bezpośrednio, a nie przez demona,
ponieważ demon, któremu brakuje schematu, nadal bez problemu odpowiada
na wywołania RPC.

**Co jest sprawdzane.** Identyfikator `id` każdego wyniku zaczyna się od obszaru, z którego
pochodzi, więc poniższa tabela odpowiada dokładnie liście używanej w danych wyjściowych:

| Obszar | Co jest sprawdzane |
| ---- | ---------------- |
| `daemon` | Czy odpowiada, jak szybko, czy niedawno został zrestartowany, czy agreguje metryki |
| `app` | Zarządzane aplikacje i ich podprocesy oraz deklarowane porty względem portów, na których faktycznie odpowiadają |
| `disk` | Wolne miejsce w systemie plików instancji oraz kondycja Linux RAID lub NVMe. [Sprawdź alert pamięci masowej](./diagnostics.md#host-storage-health). |
| `infra` | Kontenery infrastruktury, aktualność ich natywnych sond (`infra.health-probe`), zapasy pojemności pamięci masowej/MinIO i pokrycie politykami zadań (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), ich opublikowane porty oraz kontenery odłączone od stosu |
| `db` | Dostępność, tabele wymagane przez demona, oczekujące migracje oraz rozmiar/rozdęcie tabel `public.logs` i `public.metrics_samples` (w tym wiek najstarszego wiersza i wskazówka użycia podglądu `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Źródła nowsze niż wynik ich kompilacji, źródła nigdy niekompilowane oraz demon starszy niż uruchomiona przez niego kompilacja |
| `webapp` | Czy konsola jest serwowana oraz czy jej serwer proxy dociera do demona |
| `logs` | Jeden komunikat dominujący wśród błędów z danego dnia; dominujące powtórzenia mimo braku jednego wiodącego komunikatu; wiersze zapisywane dwukrotnie; operacja ponawiana bez limitu |
| `alerts` | Włączone reguły alertów, których wyrażenie nigdy nie może się uruchomić |
| `metrics` | Czy w ogóle napływają jakiekolwiek odczyty CPU lub pamięci |
| `project` | Konfiguracja każdego zgłoszonego projektu, odczytywana z pliku zamiast z demona |
| `auth` | Które metody RPC odpowiadają bez poświadczeń oraz czy demon jest osiągalny spoza tego hosta |
| `doctor` | Test kontrolny, który zawiódł z własnej przyczyny, dzięki czemu luka nigdy nie pozostaje niezauważona |

| Opcja | Efekt |
| ------ | ------ |
| `--json` | Dane wyjściowe czytelne dla maszyn (zobacz poniżej) |
| `--volumes-only` | Inspekcja zamontowanych wolumenów na żądanie (grupowana po odcisku gniazda, urządzeniu i ID systemu plików, z wykrywaniem `capacityVaries`) |
| `--compare-volumes <file>` | Porównuje bieżące obserwacje zamontowanych wolumenów z zapisaną migawką JSON z `--volumes-only` |
| `--storage-job <file>` | Sprawdza lokalny plik JSON `StorageJobPolicy` (`<= 128 KiB`, należący do wywołującego, bez dowiązań ani uprawnień zapisu dla grupy/wszystkich; wzajemnie wykluczający się z `--compare-volumes`) względem `OmnitronInfra.observeStorage()` bez rezerwowania miejsca ani weryfikacji zapisu (`data.jobCoverage`, `writeVerified: false`, wynik `infra.storage-job` przy niepełnym pokryciu) |

Kod wyjścia wynosi `1`, gdy dowolny wynik ma poziom ważności `error`, dzięki czemu
narzędzie sprawdza się jako bramka CI.

**Co oznacza „brak wykrytych problemów”.** Sprawdzenie, którego nie można uruchomić, jest
raportowane oddzielnie od takiego, które się wykonało i niczego nie znalazło:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Nieosiągalna baza danych unieruchamia pięć sprawdzeń, a nieodpowiadający
demon — siedem. Bez tej sekcji cicha luka i czysty wynik wyglądałyby
identycznie na wyjściu, mimo że prowadzą operatora w przeciwnych kierunkach.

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

`ok` oznacza „niczego nie znaleziono”; `complete` oznacza „sprawdzono
wszystko”. Bramka odczytująca wyłącznie `ok` nie odróżni zdrowej
instalacji od takiej, której nie zbadano.

Wyniki mają stabilne `id` — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` itd. Wpis w `skipped` podaje
identyfikator, pod którym raportowałoby dane sprawdzenie, lub `prefix.*`, jeśli sprawdzenie
raportuje kilka wyników.

`project.config-unloadable` warto znać zawczasu:
demon odmawia uruchomienia z konfiguracją, której nie potrafi wczytać,
zamiast startować bez aplikacji, więc ten wynik odpowiada temu, co zakomunikowałoby nieudane
`omnitron up` w katalogu tego projektu. Sprawdzenie
odczytuje pliki zamiast odpytywać demona, ponieważ demon
utrzymujący konfigurację wczytaną wiele godzin wcześniej nie poinformuje, że
plik został od tamtej pory zmodyfikowany.

### `omnitron storage roots` {#omnitron-storage-roots}

Wyświetl podgląd lub zapisz lokalne dla instancji identyfikatory systemu plików (`device` + `inode`) na potrzeby
opcjonalnych rezerwacji wsadowych pamięci masowej kontrolera (z możliwością inicjowania przez
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` oraz
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Dodaj `--native`, aby wskazać bezpośrednio natywny host lokalny. W zarządzanym głównym
demonie ze skonfigurowanymi katalogami głównymi wirtualizacji te katalogi aktywują także
[ochronę rezerwy metryk kontrolera](./observability.md#virtual-host-reserve-protection).
Zobacz [Katalogi główne pamięci masowej i rezerwacje wsadowe](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Dogłębna diagnostyka aplikacji — udostępniane usługi, podział zużycia
pamięci, oczekujące żądania.

| Opcja | Efekt |
| ------ | ------ |
| `--graph` | Renderuje aktywny graf zależności DI zamiast pamięci/usług |
| `--format <mermaid|dot|json>` | Format grafu (domyślnie `mermaid`) |
| `--focus <token>` | Ogranicza graf do jednego tokenu i jego domknięcia |
| `--direction <ancestors|descendants|both>` | Kierunek domknięcia (domyślnie `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Wywołuje metodę RPC na zarządzanej aplikacji:

```bash
omnitron exec api users findById u_42
```

Argumenty są parsowane jako JSON, jeśli przypominają JSON, w przeciwnym razie
jako ciągi znaków.

### `omnitron env <app>` {#omnitron-env-app}

Wyświetla rozwiązane zmienne środowiskowe aplikacji (po scaleniu nadpisań projektu,
stosu i samej aplikacji) z domyślnie zamaskowanymi wartościami sekretów. Obsługuje
`--json`.

| Opcja | Efekt |
| --- | --- |
| `--reveal` | Wyświetla wartości sekretów jawnym tekstem (tylko `admin`; wywołuje `OmnitronDaemon.revealEnv` i zapisuje wpis w dzienniku audytu) |

## Zdalne demony {#remote-daemons}

Używaj tych samych [sprawdzeń ról i procesów](#check-a-running-node) dla węzłów lokalnych i zdalnych.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Dodaje zdalny węzeł (domyślny port `9700`) |
| `omnitron remote remove <alias>` | Wyrejestrowuje zdalny węzeł |
| `omnitron remote list` | Wypisuje zapisane zdalne węzły |
| `omnitron remote status <alias\|uuid> [--health]` | Sprawdza uruchomione role, obserwacje właściciela i procesy aplikacji po aliasie lub dokładnym przypisanym UUID węzła (przekaż `--health`, aby uwzględnić bieżącą kondycję demona/aplikacji z ograniczonymi kodami błędów) |

## Operacje na flocie {#fleet-operations}

Agregacja obejmująca wszystkie zdalne węzły (oraz lokalnego demona).

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron fleet status` | Status w całej flocie |
| `omnitron fleet health` | Kondycja w całej flocie |
| `omnitron fleet metrics` | Zagregowane metryki w całej flocie |
| `omnitron fleet list` | Wypisuje członków floty wraz ze świeżością sygnału heartbeat i aktywnymi rewizjami wstrzymania rozmieszczania |
| `omnitron fleet drain <member-id> [--apply]` | Wyświetla podgląd (domyślnie) lub nakłada wstrzymanie rozmieszczania dla dokładnego punktu końcowego; uruchomione procesy pozostają aktywne |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Wyświetla podgląd lub zdejmuje wstrzymanie rozmieszczania, gdy członek ma świeży sygnał heartbeat (`<= 30s`) i pasującą rewizję |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Wyświetla podgląd lub zdejmuje wstrzymanie rozmieszczania dla członka offline i oznacza go jako offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Weryfikuje wcześniej opublikowaną lokalną pulę zasobów statycznych względem przypiętych bajtów żądania i potwierdzenia |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Obserwuje bezpośrednie przejście systemu Linux oraz zapisany podgląd rozruchu wycofania bez zatrzymywania obciążeń |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Steruje przejściem systemu Linux lub je sprawdza (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` wymaga `--review <sha256>` z zaakceptowanego na hoście skrótu potwierdzenia `runtime update status --journal`, aby uzgodnić niezależnie ukończoną instalację bezpośrednią w niepodjętym planie schematu 5 |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Pieczętuje niepotwierdzone bezpośrednie przygotowanie systemu Linux przez niezależnego zweryfikowanego operatora bez uruchamiania zamiennika |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Dopełnia lub sprawdza nierozstrzygniętą instalację pasywnego odbiornika przy użyciu niezależnie zainstalowanego inspektora |
| `omnitron fleet rollout user-enrollment <file>` | Sprawdza w trybie tylko do odczytu zapisanego menedżera użytkowników Linux przed utworzeniem `userDeploymentPolicy` |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Umieszcza lub sprawdza przejrzane archiwum operatora menedżera użytkowników Linux bez aktywacji |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Obserwuje dodanego menedżera użytkowników Linux i zwraca plan do osobnego zatwierdzenia |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Dostarcza przejrzany plan menedżera użytkowników do wskazanego odbiorcy bez jego zastosowania |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Wykonuje jednokrotnie (`execute`) lub obserwuje (`observe`) dokładnie zatwierdzone polecenie menedżera użytkowników |

Dla przypisanego systemu Linux postępuj zgodnie z [dostarczaniem i przejściem](./cluster.md#linux-system-delivery).
Dla zasobów aplikacji zobacz [przygotowanie i publikację bramki](./releases.md#prepare-gateway).

## Klaster (wybór lidera) {#cluster-leader-election}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron cluster status` | Potwierdzony organ nadrzędny, przyczyna, świeżość dzierżawy, epoka oraz operacje odgrodzone per odbiorca. Obsługuje `--json` |
| `omnitron cluster step-down` | Zwalnia bieżącą dzierżawę jako administrator |

Operacje klastrowe wymagają ustawienia `cluster.enabled: true` w
konfiguracji demona.

## Sekrety (szyfrowane w spoczynku) {#secrets-encrypted-at-rest}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron secret set <key>` | Zapisz sekret przy użyciu ukrytego wejścia w terminalu lub stdin |
| `omnitron secret set <key> --stdin` | Jawne wejście stdin na potrzeby automatyzacji |
| `omnitron secret get <key>` | Odczytaj odszyfrowany sekret |
| `omnitron secret list` | Wyświetl listę wszystkich kluczy (wartości ukryte) |
| `omnitron secret delete <key>` | Usuń sekret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Atomowo zmaterializuj lub zrotuj `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` wewnątrz `0700`) na podstawie pojedynczego sekretu JSON ze skarbca `{ "user", "password" }` na potrzeby [ograniczonych kontroli kondycji JSON-RPC](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` łączy się z wybranym aktywnym lokalnym kontrolerem,
wykonuje jeden odczyt ze skarbca, waliduje `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`)
oraz drukowalne tokeny ASCII danych uwierzytelniających (odrzucając `"`, `#`, `\` i `:`
w `user`), serializuje współbieżnych piszących przez katalog roboczy
`.{name}.pending` o uprawnieniach `0700`, wywołuje `fsync` na pliku i katalogu
nadrzędnym, a następnie atomowo przenosi `health.netrc` na docelowe miejsce.
Odrzuca dowiązania symboliczne, dowiązania twarde, niezarządzane pliki, nieprawidłowe
uprawnienia/UID lub rozmiar > 4096 bajtów; przerwany zapis pozostawia katalog
`.{name}.pending`, blokując nowe synchronizacje do czasu, aż operator zweryfikuje
zakończenie procesu i wyczyści katalog roboczy. Zamontuj katalog nadrzędny w
kontenerze w trybie tylko do odczytu zamiast dowiązywać sam plik bezpośrednio.

Demon przechowuje zaszyfrowaną kopertę w swoim magazynie stanu SQLite; dawny
plik `~/.omnitron/secrets.enc` pełni rolę starszego źródła migracji. Działający
demon jest właścicielem zapisów do skarbca. Odrzucony zapis RPC nigdy nie
przechodzi awaryjnie do modyfikowania jego plików.

Pomiń wartość, aby wprowadzić ją w terminalu bez wyświetlania znaków, albo podaj
ją z bezpiecznego źródła na stdin. Wejście jest ograniczone do 64 KiB; jeden
końcowy znak LF lub CRLF jest usuwany. Puste wejście oraz sprzeczne źródła
pozycyjne/`--stdin` są odrzucane. Wartości pozycyjne pozostają obsługiwane, ale
emitują ostrzeżenie, ponieważ historia powłoki i argumenty procesu mogą je
ujawnić. `secret get` celowo wypisuje wartość; używaj go wyłącznie wtedy, gdy
takie wyjście jest zamierzone.

Przechowuj referencje w konfiguracji projektu, na przykład
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referencje
ograniczają to, która aplikacja otrzymuje daną wartość. Nie umieszczaj danych
uwierzytelniających w plikach źródłowych, pakietach frontendowych ani argumentach
poleceń. Szyfrowanie w spoczynku nie znosi konieczności ochrony hasła skarbca,
kopii zapasowych stanu oraz konta hosta.

Zdalne wdrożenie przesyła rozwiązaną konfigurację oraz środowisko migracji przez
kanał SSH stdin narzędzia Xec zamiast osadzania danych uwierzytelniających w
argumentach poleceń. Istniejąca dzierżawa wdrożeniowa nadal odgradza te
operacje. Konfiguracja węzła jest materializowana w prywatnych plikach (0600),
dzięki czemu aplikacje mogą uruchamiać się ponownie niezależnie od kontrolera;
administrator tego hosta może ją odczytać. Wyjście migracji korzysta ze wspólnego
redaktora diagnostycznego, jednak aplikacje nadal muszą unikać samodzielnego
wypisywania wartości sekretów. Nieudane lub przerwane migracje nie są
ponawiane automatycznie: sprawdź ich rejestr przed podjęciem decyzji o ich
ponownym uruchomieniu.

## Wdrażanie {#deployment}

### Wdrożenie projektu — `omnitron deploy [project]` {#stack-deployment-and-rollback}

Polecenie `omnitron deploy [project]` uruchamia albo zapisany w rejestrze
jednoetapowy potok wdrożeniowy (sprawdzany względem `OMNITRON_DEPLOYMENT_TARGET`
— zobacz [Weryfikacja potwierdzenia wdrożenia](./releases.md#deployment-target)),
albo natywną, zweryfikowaną podmianę niezmiennego wydania:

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

Zbudowane wydanie można także wdrożyć lub wycofać bezpośrednio za pomocą
`omnitron stack start <project> <stack> --release <id>`. Powrót do poprzedniego
wydania wykorzystuje ten sam zweryfikowany przepływ pracy z poprzednim
identyfikatorem. W przypadku stosu lokalnego zobacz
[Przypinanie stosu lokalnego](./releases.md#pin-a-local-stack).

Polecenia `omnitron deploy app` oraz `omnitron rollback` pozostają
odrzucanymi wywołaniami: kończą się niezerowym kodem wyjścia bez wprowadzania
zmian w aplikacjach, ponieważ ich dawna ścieżka dla pojedynczej aplikacji nie
potrafiła ani zainstalować żądanej wersji, ani przywrócić wcześniejszego
artefaktu. Odpowiadające im mutacje RPC również odmawiają wykonania jeszcze
przed zmianami w bazie danych lub procesach.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Zbuduj artefakt aplikacji bez jego wysyłania ani uruchamiania. Aby zbudować
wydanie z commitami źródłowymi, manifestami i bramkami jakości, użyj
`omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Wyświetl adresy onion usług ukrytych Tor dla każdego kontenera Tor na tej
maszynie albo zawęź wynik do jednego `[project]` i `[stack]`. Obsługuje globalną
flagę `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktura {#infrastructure}

Zarządzaj kontenerami infrastruktury (Postgres / Redis / MinIO /
niestandardowymi) udostępnianymi zgodnie z `omnitronConfig.infrastructure`
każdej aplikacji.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron infra up` | Udostępnij i uruchom wszystkie usługi infrastruktury |
| `omnitron infra down` | Usuń kontenery należące do bieżącej konfiguracji autonomicznej i zachowaj ich wolumeny. Starsza opcja `--volumes` jest odrzucana. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Zbadaj ten host albo rozwiąż stos z rejestru i wyświetl jego lokalne kontenery lub zdalne obserwacje dla poszczególnych węzłów. [Odczytywanie inwentarza](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Wyświetl logi dla jednej lub wszystkich usług infrastruktury |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwórz powłokę PostgreSQL lokalnego stosu lub uruchom pojedyncze zapytanie SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwórz powłokę Redis lokalnego stosu lub wykonaj polecenie Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Z flagą `--stack` przeglądaj (`--dry-run`), wykonuj (`--review` + `--request-id` po zatrzymaniu aplikacji z opcją `--keep-infrastructure`) lub sprawdzaj (`--status`) migracje za pośrednictwem właściciela stosu z rejestru (`OmnitronProject`); dodaj `--release <id> --ledger <file>` dla przygotowanych lokalnych migracji wydania z rejestrami dla poszczególnych programów. Bez `--stack` w autonomicznym ekosystemie uruchom skrypty `pnpm run migrate` przestrzeni roboczej w kolejności zależności. Zobacz [Migracje baz danych](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Odtwórz własne kontenery przy użyciu ich istniejących wolumenów. |

Bezpośrednie mutacje infrastruktury wymagają instalacji autonomicznej. W
przypadku projektów deklarujących nazwane stosy użyj cyklu życia projektu i
stosu do udostępniania lub usuwania kontenerów. Przyłączony węzeł wymaga
dopuszczenia za pomocą protokołu cyklu życia klastra. Bezpośrednie operacje na
kontenerach weryfikują własność i przed usunięciem używają zaobserwowanego
identyfikatora Docker.

## Potoki (automatyzacja Xec) {#pipelines-xec-automation}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron pipeline check <file>` | Zweryfikuj definicję JSON i jej graf zależności w trybie offline |
| `omnitron pipeline list` | Wyświetl listę wszystkich potoków |
| `omnitron pipeline show <id>` | Sprawdź jedną definicję i jej bieżącą rewizję |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Utwórz definicję JSON lub zastąp jej zweryfikowaną rewizję bez nadpisywania współbieżnych zmian |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Utrwal stabilne zweryfikowane żądanie bez jego wykonywania |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Przejmij i uruchom przygotowane żądanie jednokrotnie |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Kontynuuj od zweryfikowanego punktu kontrolnego bez ponownego wykonywania ukończonej pracy |
| `omnitron pipeline reconcile <runId>` | Sprawdź zdalne potwierdzenia uruchomienia bez zlecania nowej pracy |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Odczytaj bieżącą rewizję i prześlij ją do wykonania |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Sprawdź kroki, próby, status, zachowane wyjście oraz opcjonalną weryfikację potwierdzenia powłoki |
| `omnitron pipeline cancel <runId>` | Zażądaj anulowania i zaczekaj na zakończenie posiadanego wykonania |

Wszystkie metody RPC potoków wymagają uprawnień `admin`. Parametry są danymi, a nie podstawieniami w kodzie źródłowym. Nieudane, anulowane i przerwane przebiegi powodują niezerowy kod wyjścia polecenia statusu. Zobacz [Automatyzacja Xec](./automation.md), aby zapoznać się z definicjami, limitami i zachowaniem podczas odzyskiwania.

## Kopie zapasowe {#backups}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron backup create [database]` | Tworzy kopię zapasową jednej bazy danych lub — bez argumentu — wszystkich lokalnie udostępnionych baz danych stosów |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Zapisuje bieżącą zawartość obiektów jednego zasobnika |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Zapisuje tożsamość onion jednego stosu |
| `omnitron backup full` | Obejmuje bazy danych stosów, zadeklarowane zasobniki MinIO, klucze Tor oraz stan demona na tym hoście |
| `omnitron backup list` | Wyświetla listę kopii zapasowych wraz z ich identyfikatorem, stosem, celem i zasobnikiem |
| `omnitron backup restore <id>` | Przywraca dane do zapisanego źródła pochodzenia |
| `omnitron backup schedule <target> <cron>` | Planuje harmonogram dla jednej bazy danych, wszystkich (`all`) baz danych lub pełnego przebiegu (`full`) |
| `omnitron backup schedules` | Wyświetla skonfigurowane harmonogramy, ich ostatni wynik oraz następne uruchomienie |
| `omnitron backup unschedule <target>` | Usuwa harmonogram |

Aby pominąć jedną lokalną bazę danych w cyklicznym przebiegu `all` lub `full`, skonfiguruj
[wykluczenie bazy danych z harmonogramu](./configuration.md#scheduled-database-exclusions)
na demonie, który jest właścicielem jej harmonogramu. Polecenie `omnitron backup schedules` wskazuje
bazy danych dostępne wyłącznie do ręcznego tworzenia kopii zapasowych. Jego wyjście JSON zawiera załadowane
`scheduledDatabaseExclusions` oraz listę `excludedDatabases` dla każdego przebiegu. Ręczne wywołanie
`omnitron backup create catalog/dev/cache` nadal tworzy kopię zapasową wybranej bazy danych.

W przypadku kopii zapasowych zasobów należy jawnie podać projekt i stos. Infrastruktura zachowana
podczas zatrzymania procesów zapisu aplikacji pozostaje adresowalna. Demon weryfikuje
własność kontenera i używa jego niezmiennego identyfikatora. Indeks archiwów zapisuje
projekt, stos oraz zasobnik; operacja przywracania odrzuca niedostępne źródło zamiast
wybierać inny stos. Starsze archiwa bez metadanych pochodzenia wymagają dokładnie
jednego kwalifikującego się lokalnego celu. Starsze archiwa obiektów odnoszą się do zasobnika `storage`.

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

Przebieg `full` raportuje każdy cel niezależnie, w tym inwentarze niezadeklarowanych zasobników
oraz błędy. Obejmuje udostępnione zasoby na odbierającym demonie;
nie kontaktuje się automatycznie ze zdalnymi demonami. Inwentarz zasobników MinIO pochodzi
z zadeklarowanej listy `buckets` danego stosu. Jawne przechwytywanie artefaktów może wskazać inny
zasobnik w tej samej udostępnionej usłudze.

Zawartość obiektów jest przesyłana strumieniowo przez współdzielony potok kopii zapasowych z ograniczoną współbieżnością.
Każda operacja posiada prywatny katalog poświadczeń; poświadczenia nie pojawiają się w
argumentach poleceń na hoście. Migawka jest publikowana dopiero po zakończeniu transferu i walidacji
archiwum. Zmiany inwentarza w trakcie kopiowania, nieobsługiwane nazwy obiektów oraz nazwy
kolidujące w przenośnym systemie plików powodują jawny błąd.

Te archiwa obiektów zachowują bieżącą zawartość bajtową, a nie historię wersji S3, polityki,
metadane obiektów czy tagi. Pełny przebieg nie jest atomową migawką obejmującą wszystkie usługi.
Gdy wymagana jest spójność na poziomie aplikacji, wstrzymaj procesy zapisu. Przywracanie nadpisuje
zarchiwizowane klucze, pozostawia inne klucze nienaruszone i wymaga istnienia zasobnika. Jeśli przywracanie
zostanie przerwane, uzgodnij stan miejsca docelowego przed wznowieniem zapisów.

Zrzuty baz danych korzystają z prywatnego pliku roboczego oraz jednego limitu czasu obejmującego proces lokalny,
kompresję, zapisy plików i publikację. Domyślny budżet czasu na transfer bazy danych wynosi
30 minut na jeden zrzut lub przywrócenie. Skonfiguruj go na każdym demonie zgodnie z opisem w sekcji
[polityka kopii zapasowych baz danych](./configuration.md#database-backup-policy). Miejsce docelowe
jest tworzone w trybie wyłączności; istniejący plik nigdy nie jest nadpisywany. Zawartość pliku oraz
katalog nadrzędny są synchronizowane przed potwierdzeniem pomyślnej publikacji. Jeśli nie można
potwierdzić publikacji ani indeksowania, kompletny plik docelowy zostaje zachowany, a błąd
wskazuje ten plik oraz rodzaj niepewności. Sprawdź tę ścieżkę oraz indeks kopii zapasowych przed
powtórzeniem operacji.

Historyczne rekordy `.meta.json` są usuwane dopiero po trwałym potwierdzeniu przez indeks SQLite
tej samej tożsamości i metadanych. Błąd bazy danych, konfliktujący rekord lub
nieudane usunięcie pliku zachowują plik źródłowy na potrzeby późniejszej ponownej próby. Chroni to indeks;
nie weryfikuje natomiast, czy archiwum pozwala przywrócić dane aplikacji.

Nieudane żądania, częściowe przechwycenie oraz pusty przebieg przechwytywania zwracają niezerowy kod
wyjścia CLI. Operacje przywracania i modyfikacji harmonogramów wymagają pozytywnego potwierdzenia.
Polecenia odczytu odróżniają brak danych diagnostycznych od pustego indeksu i nadal
pokazują nieobjęte stosy, gdy nie istnieją żadne kopie zapasowe ani harmonogramy. Wcześniejszy nieudany
zaplanowany przebieg pozostaje ostrzeżeniem w skądinąd pomyślnym zapytaniu o status.

Polecenie `omnitron backup schedules` raportuje efektywny budżet transferu baz danych oraz
pole `databaseFreshness` (`source: 'postgres-index'`, dzielące zinwentaryzowane lokalne
bazy PostgreSQL na `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, a także `unreachableStacks` i `inventoryIncomplete`,
uwzględniane również w `omnitron backup list`) obok
harmonogramów i ich ostatnich wyników; flaga `--json` zwraca te same dane diagnostyczne.
Przekroczenie budżetu czasu oznacza nieudaną operację, a nigdy udaną częściową kopię zapasową.
Operacje przywracania PostgreSQL ignorują osobiste pliki startowe `psql` i zatrzymują się na pierwszym błędzie
SQL. Ani błąd SQL, ani przekroczenie limitu czasu nie wycofuje instrukcji już zastosowanych w bazie docelowej:
przywracanie nie jest pojedynczą transakcją. Pozostaw procesy zapisu zatrzymane i
sprawdź bazę docelową przed podjęciem decyzji o ponownym przywracaniu lub odzyskaniu danych w inny sposób.

Zakończenie działania lokalnego klienta Docker nie dowodzi, że jego polecenie wewnątrz kontenera
zostało zatrzymane. Potok zgłasza nierozstrzygnięte czyszczenie zasobów zamiast deklarować zakończenie procesu.
Budżet czasu dla bazy danych ma zastosowanie do każdego zrzutu lub przywrócenia PostgreSQL na tym demonie;
transfery S3 i archiwa Tor mają osobne limity. Nadpisania dla poszczególnych baz danych oraz
zweryfikowane kończenie procesów exec wewnątrz kontenerów nie są zaimplementowane.

### Inspekcja i uzgadnianie pojedynczej operacji {#backup-operation-recovery}

**Dostępne od wersji Omnitron 0.4.13.** Te polecenia udostępniają istniejący
kontrakt operacji `OmnitronBackups`. Korzystają z tych samych potwierdzeń co kontroler;
nie istnieje osobny rejestr zadań CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` wyświetla listę nieukończonych prób utworzenia kopii zapasowej i przywrócenia. Z pełnym UUID
odczytuje tę konkretną próbę wraz z jej historią stanów końcowych. Inspekcja działa wyłącznie w trybie odczytu.
Anulowanie i uzgadnianie wymagają uprawnień administratora oraz dokładnej rewizji,
która została sprawdzona. Nieaktualna rewizja kończy się błędem bez pobierania nowszej wersji i
powtarzania akcji.

`reconcile` obserwuje to samo wykonanie; nigdy nie powtarza zrzutu ani przywracania.
`cancel` zwraca się do właściciela o zatrzymanie tej próby i oczekuje na ograniczone czasowo potwierdzenie.
Pomyślne uzgodnienie może zwrócić **nieudaną** kopię zapasową: oznacza to potwierdzenie zatrzymania jej
wykonania, a nie utworzenie archiwum. Nieukończony lub nieznany
wynik zwraca niezerowy kod wyjścia oraz `BACKUP_OUTCOME_UNCONFIRMED` wraz z pełnym
potwierdzeniem w błędzie JSON. Nieprzejrzana próba zachowuje swoją blokadę zasobu. Żadne z tych poleceń nie promuje
niekompletnego archiwum ani nie wymyśla identyfikatora kontenera, jeśli jego utworzenie nie zostało potwierdzone.

W backendzie zbudowanym z rewizją `982499fb` przeterminowany transfer bazy danych nosi
kod `BACKUP_DEADLINE_EXCEEDED`. Przed podjęciem działań odczytaj jego pole `state`. Potwierdzenie w stanie `failed`
potwierdza zakończenie wykonania. Potwierdzenie w stanie `unknown` oznacza, że upłynął termin
i wykonanie nadal wymaga uzgodnienia. UUID operacji łączy
potwierdzenie z diagnostyką demona zawierającą fazę transferu oraz rozmiar archiwum
w bajtach. We wcześniejszych kompilacjach sprawdź pasujący zaplanowany przebieg lub błąd demona,
gdy potwierdzenie zgłasza jedynie `BACKUP_FAILED`.

### Przegląd nieznanej kopii zapasowej {#backup-unknown-review}

**Dostępne od wersji Omnitron 0.4.13.** Gdy uzgadnianie po stronie wykonawcy nie może ustalić
wyniku kopii zapasowej bazy danych, administrator może użyć `omnitron backup acknowledge`,
aby zezwolić na nową kopię zapasową bez deklarowania, że poprzednia zakończyła się powodzeniem, niepowodzeniem lub zatrzymaniem:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Polecenie zapisuje uwierzytelnionego aktora, powód, znacznik czasu oraz przeglądaną
rewizję w pierwotnym potwierdzeniu. Jego stan pozostaje jako `unknown`; nie ma
dowodu ukończenia ani certyfikowanego archiwum. Istniejące archiwa oraz nierozstrzygnięte pliki
robocze pozostają nienaruszone. Stary identyfikator operacji nie może zostać uruchomiony ponownie. **Nowy** identyfikator kopii zapasowej może
zająć bazę danych, podczas gdy przywracanie i inne operacje na tym zasobie pozostają zablokowane
do czasu, aż natywne uzgodnienie potwierdzi zatrzymanie lub brak starego wykonania.
Kontroler odmawia przeglądu, dopóki nadal jest właścicielem próby lub przygotowuje
przekazanie środowiska wykonawczego. `backup operations` nadal wyświetla przejrzane próby o stanie `unknown`.

Zerowy kod wyjścia potwierdza jedynie zatwierzenie przeglądu. Po przerwanej
odpowiedzi sprawdź pierwotne potwierdzenie zamiast powtarzać decyzję z
nowszą rewizją. Anulowanie i uzgadnianie zachowują własne mechanizmy sprawdzania wyniku.

W przypadku kontrolera starszego niż to RPC, flaga `--offline` korzysta z tego samego dziennika operacji.
Wymaga zatrzymania wszystkich zarządzanych usług w ramach standardowego cyklu życia,
czystego zamknięcia zapisanego właściciela i dowodów z natywnych procesów oraz wybranego środowiska wykonawczego
obsługującego przegląd kopii zapasowych. Polecenie **nie** zatrzymuje usług samodzielnie. Przygotuj
okno serwisowe oraz plan wycofania przed użyciem tej ścieżki; standardowe polecenie online nie
wymaga zatrzymywania usług na kompatybilnym kontrolerze.

Po zapisaniu przeglądu wybór środowiska wykonawczego, podmiana backendu oraz odzyskiwanie
odrzucają kontroler, który nie potrafi zachować jego historii i ograniczeń przywracania.
Wycofanie zmian musi zachować kompatybilny backend, nawet jeśli wydania aplikacji lub
właściciel wykonania powrócą do poprzednich wersji. Jest to decyzja o dopuszczeniu,
a nie naprawa brakującego potwierdzenia wykonania.

Harmonogramy są utrwalane pomiędzy restartami demona; nie uruchamiają się, gdy demon jest wyłączony.
Aktywne przechwytywanie, przywracanie oraz zaplanowana retencja blokują przekazanie backendu. Przygotowanie
wstrzymuje przyjmowanie harmonogramów, a przerwane przekazanie ponownie uzbraja utrwalone harmonogramy.

Omnitron 0.4.9 wprowadza także izolację jawnych operacji `OmnitronBackups.deleteBackup`.
Usuwanie archiwów odbywa się asynchronicznie, dzięki czemu kasowanie dużych plików nie blokuje
RPC ani sygnałów heartbeat. Przywracanie i usuwanie jednego archiwum są serializowane; niezależne
archiwa pozostają niezależne. Usunięcie jest potwierdzane dopiero po usunięciu plików i
wpisu w indeksie. W razie błędu sprawdź zgłoszony identyfikator przed ponowną próbą:
pliki mogą już nie istnieć, podczas gdy indeks nadal zachowuje niedokończone czyszczenie.
Listowanie nigdy nie kończy takiego usuwania niejawnie.

## Kubernetes {#kubernetes}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron k8s pods [namespace]` | Wyświetla listę podów Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Skaluje deployment |

## Węzły (maszyny infrastruktury) {#nodes-infrastructure-machines}

Rejestruj maszyny fizyczne i wirtualne na potrzeby operacji na flocie oraz
zdalnych wdrożeń. W odróżnieniu od `remote daemons` węzły są celami SSH, na
których demon może być uruchomiony, ale nie musi.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Lista węzłów i ostatnio zaobserwowana łączność. `--json` zwraca pełne identyfikatory w `data.nodes`. |
| `omnitron node add ...` | Dodanie węzła (zobacz flagi poniżej) |
| `omnitron node update <id> ...` | Aktualizacja węzła |
| `omnitron node remove <id>` (alias `rm`) | Usunięcie węzła |
| `omnitron node check [id]` | Sprawdzenie łączności (dla wszystkich węzłów, jeśli pominięto) |
| `omnitron node ssh-keys` | Lista dostępnych kluczy SSH z `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspekcja historycznych niezweryfikowanych metryk; tylko dla administratora |
| `omnitron node alert-drill <node> [--reconnect]` | Kolejkowanie i weryfikacja [oznaczonego incydentu testowego](./observability.md#alert-drill) z jednego przyłączonego workera. Wymaga uprawnień administratora. |

Do automatyzacji floty używaj `omnitron --json node list`. Każdy węzeł zawiera swój pełny identyfikator, punkty końcowe, środowisko uruchomieniowe, tagi oraz najnowszy status. Wartość null statusu oznacza, że kontroler nie ma jeszcze żadnej obserwacji. To samo polecenie działa także ze starszymi kontrolerami.

Narzędzia przeglądarkowe i CLI interpretujące surowe wyniki sprawdzania węzłów mogą
importować `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` oraz typy
`OmnitronCheck` / `OmnitronFinding` z `@omnitron-dev/omnitron/node-check`.
Klasyfikuje to każdą obserwację jako `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
dzięki czemu przekroczenia czasu SSH lub zniekształcone dane wyjściowe nigdy nie są
błędnie interpretowane jako `not-installed` ani `not-running`.

W przypadku uwierzytelniania kluczem SSH rejestr węzłów przechowuje odwołanie do pliku lub zaszyfrowany klucz prywatny. Podczas odczytu lub edycji węzła dla klucza osadzonego wyświetlana jest opcja **Keep stored key**. Zmiana hosta, portu lub konta SSH węzła wymaga jawnego wyboru poświadczeń. Istniejące klucze osadzone są przenoszone do sejfu podczas uruchamiania. Jeśli sejf jest niedostępny, oryginalne poświadczenie zostaje zachowane w celu odzyskania, a kontroler raportuje oczekującą migrację.

`node reconcile` działa w trybie tylko do odczytu, chyba że podano `--restore`.
Porównuje zachowane próbki źródłowe z bazą PostgreSQL, używając oryginalnego
znacznika czasu, wartości i znormalizowanych etykiet. Pasujące próbki są ponownie
wykorzystywane; brakujące próbki są przywracane za pomocą trwałej transakcji
pamięci masowej Titan. Źródło akceptuje potwierdzenie dopiero po zatwierdzeniu
tej transakcji.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` domyślnie przyjmuje wartość `1` i akceptuje zakres `1..2000`; strona
zawiera co najwyżej 256 wpisów i 2 MiB. Wyjście JSON zawiera liczniki,
nierozstrzygnięte wiersze źródłowe oraz obiekt `continuation`. Wznawiaj jego pola
`after`, `through` i `epoch` za pomocą `--after`, `--through` oraz `--epoch`.
Po nieudanym potwierdzeniu ponów próbę z tym samym kursorem. Powtórzenie
zakończonej naprawy nie tworzy nowych próbek.

Źródło musi obsługiwać protokół uzgadniania. Starszy węzeł bez niezweryfikowanych
wpisów odpowiada jako operacja pusta (no-op). W przypadku starszego węzła z lukami
przygotuj zgodną aktualizację lub zweryfikowanego workera utrzymaniowego; polecenie
nie wykonuje po cichu kodu przez SSH. Zobacz [uzgadnianie danych historycznych](./cluster.md#reconcile-historical-metric-receipts).

### Flagi polecenia `omnitron node add` {#omnitron-node-add-flags}

| Flaga | Wymagana | Wartość domyślna |
| ---- | -------- | ------- |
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

Z flagą `--ssh-secret-stdin` interaktywny terminal wyświetla zamaskowany monit:
klawisz **Enter** zatwierdza hasło lub frazę dostępową klucza, a **Ctrl+C** anuluje
bez modyfikacji węzła. Potok jest odczytywany do EOF; jeden końcowy znak LF/CRLF
jest usuwany, natomiast spacje są zachowywane. Dane wejściowe są ograniczone do
64 KiB. Sekrety nigdy nie są przekazywane jako argumenty wiersza poleceń.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

W `node update` sekret należy do skonfigurowanej metody uwierzytelniania węzła,
chyba że `--ssh-auth` jawnie ją zmienia. Dzięki temu istniejący węzeł
uwierzytelniany kluczem otrzymuje frazę dostępową klucza bez konieczności
powtarzania `--ssh-auth key`.

## Aplikacja webowa (interfejs Console) {#webapp-console-ui}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron webapp build` | Zbudowanie pakietu React + Vite |
| `omnitron webapp start [-f]` | Uruchomienie Console i włączenie autostartu; `-f, --force` jawnie zastępuje kontener należący do tej instancji |
| `omnitron webapp stop` | Zatrzymanie Console tej instancji i wyłączenie autostartu |
| `omnitron webapp status` | Odczyt stanu kontenera i opublikowanego adresu |
| `omnitron webapp open` | Otwarcie Console z tymczasowym uruchomieniem w razie potrzeby, bez zmiany autostartu |

Omnitron 0.4.13 zapewnia jeden cykl życia Console dla CLI i demona. Uruchamianie
korzysta z lokalnego gniazda administratora obsługującego demona oraz jego
skonfigurowanych portów i polityki publikacji. Polecenia status i stop sprawdzają
Dockera niezależnie, więc awaria backendu nie uniemożliwia zatrzymania jego Console.
Aktywna recenzowana aktualizacja środowiska uruchomieniowego rezerwuje zmiany w
Console do czasu osiągnięcia przez jej potwierdzenie stanu końcowego. Te lokalne
operacje cyklu życia wykorzystują natywne blokady systemów macOS/Linux.

Wszystkie pięć poleceń obsługuje globalną flagę `--json`. Wyjście polecenia build
zawiera `distPath` oraz `durationMs`; wyjście podprocesu narzędzia budującego jest
przechwytywane. Polecenie start raportuje zaobserwowane `running`, `healthy`,
`port`, `url` i `autoStart`; stop raportuje `stopped` i `autoStart`. Wartość null
dla `autoStart` oznacza, że nie istniała żadna zapisana konfiguracja demona do
zaktualizowania. Polecenie open czeka na systemowe narzędzie uruchamiające
przeglądarkę i raportuje `browserOpened` oraz to, czy najpierw uruchomiło Console.

Błędy cyklu życia rozróżniają `outcome: "not-started"` (na przykład gdy demon jest
nieobecny), `"unknown"` (operacja kontenera nie powiodła się i mogła wprowadzić
częściowe zmiany) oraz `"applied"` (akcja Console zakończyła się powodzeniem, ale
kolejny krok, taki jak otwarcie przeglądarki systemowej, nie powiódł się). Wynik
applied nie oznacza wycofania zmian. Przed ponowną próbą sprawdź
`omnitron --json webapp status`.


## Baza wiedzy (MCP) {#knowledge-base-mcp}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron kb mcp` | Uruchomienie serwera stdio MCP dla asystentów AI |
| `omnitron kb index [--full] [--watch]` | Ponowne zaindeksowanie bazy wiedzy |
| `omnitron kb status` | Stan zdrowia i statystyki indeksu bazy wiedzy |
| `omnitron kb query <question>` | Przetestowanie zapytania względem bazy wiedzy |

## Kody wyjścia {#exit-codes}

| Kod | Znaczenie |
| ---- | ------- |
| `0`  | Sukces |
| `1`  | Ogólny błąd (demon nieosiągalny, błąd autoryzacji/RPC, błąd konfiguracji, niezaliczona bramka lub blokada) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, niezgodność sumy kontrolnej `migrate verify`, niedostępny `OmnitronCluster` w `cluster status` lub niekompletne dane z `stack diagnose` / `release status` |
| `130` | Przerwano kombinacją `Ctrl+C` (`SIGINT`) |

W połączeniu z wyjściem `--json` wystarcza to do sterowania dowolnym potokiem CI
lub potokiem agenta.

## Wskazówki {#tips}

- **`omnitron --json status | jq ...`** — przekieruj do jq na potrzeby
  dowolnego sprawdzenia w skryptach.
- **`omnitron logs my-app -f --grep error`** — zawęź śledzenie logów do
  kluczowego wzorca.
- **`omnitron exec my-app users findById '"u_42"'`** — zwróć uwagę na ujęty
  w cudzysłów łańcuch JSON dla argumentu.
- **`omnitron status` przed `up`** — sprawdzenie, co już działa, zapobiega
  przypadkowemu podwójnemu uruchomieniu.
- **`omnitron --json`** w przepływach pracy agentów — nigdy nie parsuj
  stylizowanego wyjścia; nie jest ono stabilne.

## Wydania {#releases}

`omnitron release` buduje i weryfikuje artefakty z commitów projektu oraz
środowiska uruchomieniowego. Zobacz [Wydania i weryfikacja](./releases.md), aby
poznać polecenia budowania, atestacji, transferu do magazynu artefaktów oraz retencji.

Użyj `omnitron release status <project>`, aby zobaczyć bieżące stany stosów,
osiągalność węzłów i liczby aplikacji obok ich ostatnich zapisanych wdrożeń.
`--json` przenosi te same dane dowodowe. Kod wyjścia `2` sygnalizuje niekompletną
odpowiedź, w tym niezaraportowaną tożsamość bieżącego wydania; nie należy tego
traktować jako „nic nie wdrożono”. `release list` i `show` opisują artefakty
kontrolera oraz historię audytu, a nie twierdzenie, że te artefakty są obecnie
uruchomione.

`omnitron release status <project> --inspect-installed` dodaje jawną inspekcję
tylko do odczytu dla zachowanych archiwów, bootstrapu i raportowanej kompilacji
frameworka każdego stosu. Nie restartuje aplikacji ani nie zmienia ich dowodów
uruchomienia. Suma SHA-256 archiwum i liczba bajtów identyfikują każde pasujące
wydanie z katalogu; modyfikacje, niejednoznaczne dopasowania oraz niedostępne
backendy węzłów pozostają widoczne. JSON przechowuje te wyniki w `installed`,
oddzielnie od zweryfikowanych potwierdzeń uruchomienia i historii audytu.
Pasujący bootstrap jest sprawdzeniem częściowym, a nie dowodem całego
zainstalowanego lub załadowanego kodu. Operacja jest dostępna dla obserwatorów
(viewers) i podlega limitom węzłów, archiwów oraz czasu.

## Dodatkowe polecenia operacyjne {#additional-operational-commands}

| Polecenie | Zachowanie i ważne opcje |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uruchamia narzędzie kont projektu na zdalnym stosie. Flaga `--username` tworzy konto i zapisuje wygenerowane hasło w sejfie; `--show` oraz `--census` służą do jego inspekcji. `--remove` wymaga podania identyfikatora konta. Projekt dostarcza własny model ról oraz implementację narzędzia. |
| `omnitron stack maintenance <project> <stack> [action]` | Domyślnie bezpośrednio odpytuje blokadę konserwacji bramy (rozróżniając błędy transportu, kanału danych, polecenia i JSON bez odczytu zmiennych środowiskowych kontenera). `on --minutes 15` ustawia blokadę ograniczoną czasowo, a `off` ją zwalnia (oddzielając zatrzymane bramy od nieudanych inspekcji kontenerów). Przekazanie `--user-hold <hex>` razem z `--json` (z zakazem użycia `--minutes`, ściśle przypięte do wybranego zdalnego wydania stosu oraz zapisanego odbiorcy) umożliwia zatwierdzone akcje konserwacyjne dla pary użytkowników: `review`, `hold`, `verify` i `release`. |
| `omnitron remote restart <alias> <app>` | Restartuje wskazaną aplikację na zarejestrowanym zdalnym demonie. |
| `omnitron fleet rollout import <runtimes...>` | Przyjmuje zapieczętowane kompilacje dla systemu Linux na koncie kontrolera. Identyczne importy ponownie wykorzystują niezmienny wpis w katalogu. |
| `omnitron fleet rollout builds` | Wyświetla commity z katalogu, architektury, wersje Node oraz skróty (digesty). Obsługuje `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Zapisuje partię i rozpoczyna kwalifikację. `--stage` dystrybuuje pasujące kompilacje z katalogu. `--apply` przesyła plan po zakwalifikowaniu każdego węzła. `--wait` śledzi kwalifikację lub aktywację. Użyj `--request-id <uuid>` do idempotentnego przesłania żądania. |
| `omnitron fleet rollout apply <id>` | Uruchamia zatwierdzoną aktualizację zarządzanego backendu w zaplanowanej kolejności. |
| `omnitron fleet rollout status [id]` | Odczytuje zapisany plan (w tym `Selection revision at preflight <N>` / `preflightSelectionRevision`) oraz wynik każdego serwera. Użyj `--wait`, aby śledzić postęp. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Weryfikuje niepewny wynik na podstawie bieżących dowodów z węzła (użyj `--superseded-by` podczas uzgadniania względem nowszego zapieczętowanego commita). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | Polecenia dostarczania systemowego Linux dla zapisanych odbiorców, przyjmowania/finalizacji po stronie odbiorcy, pieczętowania przygotowania oraz pasywnego odzyskiwania bariery etapu. Zobacz [Dostarczanie systemowe Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Polecenia menedżera użytkownika Linux do rejestracji tylko do odczytu, dostarczania par, wiązania z planem oraz jednorazowego przekazania rezydentnego. Zobacz [Dostarczanie systemowe Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Zachowuje niezmienne pule zasobów statycznych między wydaniami na zdalnym węźle lub lokalnie (`--local`). Zobacz [Niezmienne pule zasobów statycznych](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokalny przepływ pracy opiekuna przez gniazdo Unix do dwustronnego zatwierdzania starszych powiązań infrastruktury za pomocą Ed25519 + X25519. Zobacz [Zachowane powiązania infrastruktury](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Sprawdza lokalnie zainstalowane narzędzia CLI dostawców Agent Studio oraz gotowość adapterów. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Łączy lokalny adapter subskrypcji z przestrzenią roboczą projektu lub pokojem planowania. Zobacz [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Buduje i instaluje Omnitron na zarejestrowanych węzłach. Rozpocznij od `--dry-run`; opcja `--keep` kontroluje liczbę zachowywanych wersji. Nieczyste drzewo robocze wymaga flagi `--allow-dirty`. |
| `omnitron secret generate <key>` | Generuje sekret w sejfie bez wypisywania jego wartości. `--bytes` akceptuje wartości 16–1024, domyślnie 32; `--encoding` akceptuje base64, base64url lub hex. |
| `omnitron secret copy <from> <to>` | Kopiuje wartość między kluczami w sejfie bez jej wypisywania. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generuje sparowane hasło RPC oraz wartość uwierzytelniania bitcoind. Wymaga `--user-key` i `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Bada usługi zdalnego hosta bez ich modyfikowania. Opcjonalne powtarzalne selektory: `--unit`, `--path`, `--snap`, `--config`. Klucze konfiguracyjne zawierające poświadczenia są odrzucane. |
| `omnitron audit` | Wyświetla zmiany w płaszczyźnie sterowania, od najnowszych. Filtruj za pomocą `--action`, `--resource`, `--actor` oraz `--before`. Przejdź do kolejnej strony za pomocą `--before-id <entry-id>`; nie łącz obu opcji kursora. `--limit` akceptuje wartości 1–500, domyślnie 50. |

Tryby czyszczenia kont należą do narzędzia projektu: `--leftovers` wykonuje
spis, `--leftovers rehearse` podgląda usuwanie w wycofywanych transakcjach,
a `--leftovers apply` zleca zatwierdzone usunięcie. Przed zastosowaniem
czyszczenia sprawdź spis oraz politykę projektu.

Potwierdzenia planów floty udostępniają pole `backupOperations` dla każdego celu.
CLI i Console pokazują ich identyfikatory, rewizje oraz zasoby przed zastosowaniem
planu. Ukończone archiwa pozostają dostępne. Zakończona próba nie wymaga anulowania;
zmienione lub nowe aktywne próby wymagają ponownego przeglądu. Automatyczne wycofanie
nie ma uprawnień do anulowania kopii zapasowych uruchomionych po utworzeniu planu.

## Odzyskiwanie floty i ingress hosta {#fleet-recovery-and-host-ingress}

Polecenie `omnitron fleet recover <node> <receipt>` nakazuje wybranemu węzłowi
odtworzenie aktywacji pakietu na podstawie jego potwierdzenia. Użyj potwierdzenia
wygenerowanego przez odpowiednią operację; odzyskiwanie nie jest nowym wydaniem
ani poleceniem do wdrażania dowolnych plików.

Polecenie `omnitron infra ingress` zarządza ingresem należącym do hosta niezależnie
od stosów aplikacji. Operacje sterowane manifestem używają `expectedGeneration` do
sprawdzania typu compare-and-swap, dzięki czemu nieaktualny plan nie może nadpisać
nowszego stanu właściciela:

- `omnitron --json infra ingress configure <host.json>` — jednorazowa niezmienna konfiguracja proxy hosta
- `omnitron --json infra ingress status` — odczyt skonfigurowanych i zaobserwowanych generacji, `ownerRevisions` oraz `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — kontrola dopuszczenia tylko do odczytu (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — niezmienne przygotowanie + rzeczywiste `nginx -t` (`nativeConfigValidated: true`, zwraca `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — atomowa publikacja dowiązania symbolicznego + potwierdzenie loopback (obsługuje `preparedOwnerRevision` oraz początkowe przejęcie starszej wersji `takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — usunięcie jednego właściciela `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — wycofanie jednego właściciela przy użyciu `fromGeneration`, `expectedGeneration` i `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — wycofanie początkowego przekazania starszego źródła o sekwencji 1, zanim dołączy kolejny dzierżawca
- `omnitron --json infra ingress recover` — uzgodnienie przerwanego dziennika publikacji lub przejęcia

Zobacz [Publiczny ingress należący do hosta](./infrastructure.md#host-owned-public-ingress), aby zapoznać się ze schematami manifestów oraz wymaganiami wstępnymi przejęcia.

W przypadku kontrolowanego okna konserwacyjnego zachowaj domeny, TLS oraz
zarezerwowane porty właściciela i użyj `[{ "path": "/", "deny": 503 }]` dla
lokalizacji każdej trasy. Przeprowadź walidację i zastosowanie przed zmianą
jego usług lub statycznych punktów montowania. HTTPS zwraca `503`,
`Retry-After: 60` oraz `Cache-Control: no-store`; pozostali właściciele zachowują
swoje trasy. Zachowaj poprzednią generację oraz rewizję konserwacyjną właściciela
na potrzeby `infra ingress restore`. Otwórz ruch dopiero po przejściu prywatnych
kontroli gotowości. Przywrócenie ingressu zmienia routing, a nie procesy aplikacji
czy dane. Tryb konserwacji utrzymuje się mimo restartów demona aż do jawnej
publikacji lub przywrócenia.

## Dostęp do Console i interaktywny SSH {#console-access-and-interactive-ssh}

Polecenia `omnitron access` i `omnitron terminal` korzystają z tych samych usług oraz polityk co Console.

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

Zobacz [Dostęp do Console](./access.md), aby poznać szczegóły wprowadzania haseł, stronicowania kont i atomowych zmian ról. Zobacz [Przestrzeń robocza SSH](./terminal.md), aby dowiedzieć się o niezależnie weryfikowanych przypięciach hostów, własności sesji i rozłączaniu przez `Ctrl+]`.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Podpisuje zweryfikowaną rejestrację na hoście uruchomieniowym offline. Podaj `--key-file` i `--output`, aby zapisać publicznie podpisaną rejestrację. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Efektywne uprawnienia RPC z uruchomionego demona |
| `omnitron access users` | Bezpieczny katalog kont z kursorem kontynuacji |
| `omnitron access create` | Tworzy konto z hasłem odczytywanym z ukrytego monitu lub stdin |
| `omnitron access role` | Zmiana roli metodą compare-and-swap oraz unieważnienie sesji |
| `omnitron access revoke` | Unieważnia sesje konta |
| `omnitron node ssh-key` | Sprawdza lub jawnie ufa odciskowi klucza hosta |
| `omnitron node ssh` | Interaktywna powłoka przez Xec |
| `omnitron terminal list` | Wyświetla sesje należące do tego wywołującego |
| `omnitron terminal close` | Zamyka własny terminal |

## Przestrzeń robocza plików {#file-workspace}

Polecenie `omnitron files` współdzieli audytowaną usługę plików Console. Dostępne podpolecenia obejmują `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` oraz `upload-abort`. Wszystkie obsługują `--json`; sprawdzane mutacje wykorzystują zaobserwowaną wartość `--version`. W przypadku pojedynczego katalogu `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` jawnie wybiera plik archiwum lub odtworzony folder; `archive-formats --node <source> --to-node <destination>` sonduje parę węzłów. Zobacz [Przestrzeń robocza plików](./files.md), aby poznać flagi, przykłady, własność, limity i odzyskiwanie.

JSON zatrzymania/statusu stosu zawiera trwałe pole `stopOperation` z potwierdzeniem dla każdego węzła.
Utracona odpowiedź jest niepotwierdzona, a CLI kończy działanie błędem, dopóki każdy wymagany węzeł
nie potwierdzi zatrzymania. Zobacz [potwierdzone zatrzymania stosu](./projects.md#confirmed-stack-stops),
aby poznać szczegóły ponowień, istniejących powiązań alokacji oraz wymagań wstępnych aktualizacji.

## Zobacz także {#see-also}

- [Architektura](./architecture.md) — za co odpowiada każdy komponent
- [Demon](./daemon.md) — co faktycznie robią `up` / `down`
- [Dokumentacja usług](./services-reference.md) — powierzchnia RPC, do której
  kieruje każde polecenie CLI
- [Console](./console.md) — odpowiednik w interfejsie graficznym (GUI)
