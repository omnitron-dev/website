---
sidebar_position: 3
id: "pl/omnitron/cli"
slug: "/pl/docs/omnitron/cli"
title: "Dokumentacja CLI"
description: "Wyszukuj polecenia według zadania, sprawdzaj, co autoryzuje przegląd, i znajduj odpowiedni przewodnik operatora."
locale: "pl"
canonicalId: "omnitron/cli"
canonicalSha256: "34a13716b7d844b9"
---

# Dokumentacja CLI {#cli-reference}

`omnitron <command>` to pojedynczy plik binarny. Polecenia zarządzające korzystają
z Netron RPC za pośrednictwem `~/.omnitron/daemon.sock`. Lokalne polecenia
budowania, konfiguracji i migracji wykonywane są w procesie CLI; migracje
aplikacji mogą być uruchamiane bez działającego demona.

Użyj `omnitron <group> <command> --help`, aby sprawdzić opcje dostępne w Twojej instalacji. Ta strona odpowiada [rewizji źródłowej w indeksie API](../reference/api-index.mdx). Niektóre polecenia wymagają nowszego kontrolera niż ten dostępny w opublikowanym pakiecie.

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
| Czy cały węzeł został zaktualizowany? | Porównaj pakiet i commit Git w każdym wierszu backendu, właściciela (owner) i strażnika (guardian). Przekazanie backendu (handoff) może pozostawić pozostałe role na starszej kompilacji. |
| Czy obserwacja jest aktualna? | Sprawdź **Owner RPC**, wiek obserwacji oraz epokę właściciela, zanim zinterpretujesz stan procesu. |
| Dlaczego działająca aplikacja nie ma PID? | Grupa może zawierać kilka procesów. Rozszerz terminal i odczytaj wcięte wiersze procesów, aby zobaczyć ich nazwy, stany i identyfikatory PID. Kreska oznacza, że dla tego wiersza nie podano PID. |
| Czy aplikacja jest gotowa do obsługi żądań? | Użyj `omnitron stack status <project> <stack>`, aby sprawdzić kondycję (health) i potwierdzenie wydania. Proces w stanie online może nadal oczekiwać na zależność. |

Starsze węzły partnerskie mogą pomijać wersję lub procesy potomne. Traktuj wartość `not reported` jako brak danych potwierdzających. Na potrzeby automatyzacji wywołaj `omnitron --json remote status edge` i sprawdź zwrócone role oraz generacje aplikacji.

## Inspekcja pojedynczego stosu {#inspect-one-stack}

Wybierz pytanie i wpisz nazwy z polecenia `omnitron stack list`. Ten
generator formatuje wyłącznie polecenia tylko do odczytu. Nazwy pozostają w Twojej przeglądarce.
Uruchom wygenerowane polecenie samodzielnie na docelowym kontrolerze.

<StackInspection hydrate="visible" locale="pl" />

Na przykład zacznij od migawki (snapshotu), a następnie poczekaj na dwie obserwacje
potwierdzające poprawny stan tych samych procesów. Zastąp `reports` i `dev` nazwami swojego projektu i stosu.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Dlaczego czekamy dwukrotnie?** Między obserwacjami może uruchomić się proces
zastępczy. CLI sprawdza generację, PID i licznik restartów każdego procesu wraz
z danymi potwierdzającymi wydanie, uruchomienie i infrastrukturę. Zmiana tożsamości
rozpoczyna nową parę obserwacji. Przekroczenie limitu czasu pozostawia stos nienaruszony.

Jeśli brakuje wymagania wstępnego, [sprawdź planowane zmiany](#stack-management),
zanim zdecydujesz się na uruchomienie. W przypadku zdalnego transferu porównaj operację
z [rejestrem wdrożenia](#trace-a-deployment). Możesz także
[sprawdzić ten sam zakres w Console](./console.md#workspace-and-stack-scope).

## Opcje globalne {#global-options}

| Opcja / zmienna środowiskowa              | Działanie                                                                        |
| ----------------------------------------- | -------------------------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | Czytelny maszynowo format JSON; wyłącza wskaźniki postępu (spinnery) i stylowanie |
| `--version`                               | Wyświetla wersję CLI                                                             |
| `--help`                                  | Pomoc dla pojedynczego polecenia                                                 |

Polecenia obsługujące `--json` zwracają jeden wynik `{ "ok": true, "data": ... }`
na stdout; błędy używają `{ "ok": false, "error": ... }` na stderr. Wyjście maszynowe
jest jawnym kontraktem akcji. Nieobsługiwane polecenia odrzucają flagę **przed
załadowaniem lub wykonaniem swojej akcji**, z kodem wyjścia `2`, kodem błędu
`JSON_OUTPUT_UNSUPPORTED` oraz `outcome: "not-started"`; nie wykonują one
operacji, aby dopiero później zgłosić błąd formatu wyjścia. Dotyczy to również
`OMNITRON_OUTPUT=json`, poleceń zagnieżdżonych i aliasów.

Polecenie zadeklarowane jako obsługujące JSON, które zakończy się bez zwrócenia wyniku,
zgłasza `JSON_OUTPUT_CONTRACT_VIOLATION` i `outcome: "unknown"`. Jego operacja mogła
zostać ukończona: sprawdź stan przed ponowną próbą. Polecenia o skończonym czasie działania
walidują swoje wyjście i opróżniają bufory stdout oraz stderr przed zakończeniem, dzięki czemu
duże eksporty logów pozostają kompletne po przekierowaniu potokiem (pipe) do innego procesu.
Sprawdzaj zarówno wynik JSON, jak i kod wyjścia.

## Indeks poleceń {#command-index}

| Grupa | Polecenia |
| ----- | --------- |
| **Cykl życia demona** | `up`, `down`, `ping`, `kill` |
| **Instalacja i wymiana backendu** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Lokalne aktualizacje środowiska uruchomieniowego** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Nadzór systemu operacyjnego** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **Kompilacje i wydania kontrolera** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Dopuszczenie wydania** | `stack check-release <project> <stack> <id>` |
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
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [dostarczanie systemu Linux](./cluster.md#linux-system-delivery), [przygotowanie bramki (gateway staging)](./releases.md#prepare-gateway) |
| **Klaster** | `cluster status`, `cluster step-down` |
| **Sekrety** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth` |
| **Wdrożenia** | `deploy [project]`, `deploy build` |
| **Infrastruktura i ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Potoki (pipelines)** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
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
startowych (bootstrap) w prywatnej bazie SQLite bez uruchamiania aplikacji. Wymaga uprawnień
administratora, korzysta z ograniczonych, oddzielnych procesów odczytujących i zwraca błędy
dla poszczególnych aplikacji, zachowując ostatnie poprawnie pobrane metadane. Odczyt grafu
pozostaje dostępny dla przeglądających (viewer). Wykonuj odświeżanie po przebudowie aplikacji
lub zależności; sprawdzaj czasy źródła i przechwycenia oraz ostrzeżenia o pokryciu za pomocą
`project topology` lub `topology show`.

Użyj `omnitron topology refresh <project> <stack> --release <id>`, aby odczytać
deklaracje przygotowanego kandydata dla stosu lokalnego o niezależnym właścicielu.
Administrator może je przechwycić w trakcie działania poprzedniego wydania. Zobacz
[przygotowanie lokalnego wydania](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` odczytuje skonfigurowane, docelowe oraz
zaobserwowane rozmieszczenie. `export` zapisuje przenośny format JSON; `draft <project> <stack> <file>`
zapisuje szkic chroniony rewizją; `plan` go waliduje; `apply <project> <stack> <plan-id>`
akceptuje ten cel. Akceptacja nie zmienia konfiguracji wykonywalnej ani nie uruchamia
migracji. Zobacz [przegląd topologii, uprawnienia i ograniczenia](./topology.md).

## Migracje bazy danych {#database-migrations}

`omnitron migrate [status|verify|up|down]` domyślnie korzysta z pliku `omnitron.migrations.ts`.
`--config` wybiera plik konfiguracji; `--daemon` jawnie wskazuje bazę danych demona.
`up --dry-run` wyświetla podgląd, `up --to NAME` wybiera prefiks, a `down --steps N`
cofa sufiks. `verify` kończy działanie z kodem 2, gdy integralność jest nieznana lub
niezgodna. Bezpośrednie `up` i `down` wymagają instalacji samodzielnej (standalone).
W przypadku zmian schematu w klastrowym kontrolerze użyj poddanego przeglądowi przepływu
pracy dla schematu backendu. Zobacz [konfiguracja migracji i odzyskiwanie](./migrations.md).

## Zastępowanie backendu {#backend-replacement}

`backend status --json` informuje, czy działający demon obsługuje wykonanie rezydujące. `backend upgrade <sealed-dist> --check` weryfikuje wydanie kandydujące oraz artefakt wycofania. Bez flagi `--check` zastępuje wyłącznie backend działający w trybie rezydującym. `backend abort <checkpoint>` anuluje przygotowanie przed wygaszeniem starego procesu; `backend recover <checkpoint>` odmawia przejęcia niepowiązanego, działającego backendu — może jednak uzgodnić zweryfikowanego następcę, gdy publikacja wyboru wydania startowego została przerwana. Przekaż `--check` (`omnitron --json backend recover <checkpoint> --check`), aby przeprowadzić inspekcję tylko do odczytu przerwanej aktywacji, gdy publiczne API backendu jest niedostępne; flaga `--check` nigdy nie przyznaje kontroli, nie zapisuje pokwitowań ani nie uruchamia backendu. W przypadku zarządzanej instalacji użytkownika w systemie macOS, której przywrócone, przygotowane źródło opublikowało certyfikat gotowości, a następnie zakończyło pracę w stanie wstrzymania `unconfirmed`, uruchom `omnitron --json backend recover --certified-source --check`, aby sprawdzić certyfikowany rekord, oraz `omnitron --json backend recover --certified-source --review <sha256>`, aby autoryzować kontynuację tego samego wydania bez łączenia tej opcji z argumentem punktu kontrolnego ani innymi flagami odzyskiwania. Przekazanie `--review` z pozycyjnym punktem kontrolnym zostaje odrzucone, aby inspekcja nie mogła przypadkowo uruchomić odzyskiwania.

`omnitron backend install <sealed-runtime>` kopiuje zweryfikowane wydanie do trwałego magazynu bez jego aktywacji. `omnitron backend installation --json` zgłasza jego wybór startowy oraz niedokończoną aktywację. `omnitron backend select <sha256>` wybiera zainstalowane wydanie wyłącznie wtedy, gdy backend oraz właściciel wykonania są zatrzymani. Działające instalacje używają polecenia `backend upgrade`, które zatwierdza wybór po osiągnięciu gotowości i zachowuje artefakt wycofania. Stabilny program uruchamiający (launcher) znajduje się w `$OMNITRON_HOME/runtime/bin/omnitron`.

Program uruchamiający podąża za wybranym CLI, zachowując przy tym osobny bootstrap zarządzający na potrzeby odzyskiwania. Jeśli poprzednia aktualizacja pozostawiła launcher na starszym wydaniu, uruchom `omnitron backend launcher --json` przy użyciu bieżącego CLI. Polecenie to weryfikuje wybrane zainstalowane środowisko uruchomieniowe i atomowo odświeża launcher pod blokadą instalacji. Nie wybiera innego backendu ani nie restartuje usług czy aplikacji, a także odmawia wykonania w przypadku niedokończonej aktywacji. Rutynowe wywołania pomocy i wersji odczytują prywatny wybór bez powtarzania pełnego dopuszczenia artefaktu backendu; uruchomienia backendu i przejścia między wydaniami nadal weryfikują kompletne zapieczętowane środowisko uruchomieniowe.

Przed zaplanowaniem restartu właściciela zainstaluj wydanie kandydujące, a następnie uruchom jego CLI względem danej instancji.

```sh
omnitron --json backend select <installed-sha256> --check
```

Wynik wskazuje bieżące i proponowane wydanie oraz zakres migracji. Możesz uruchomić to sprawdzenie, gdy aplikacje działają w trybie online. Sam wybór powtarza sprawdzenia pod blokadą instalacji po zatrzymaniu backendu i właściciela. Niezależnie nadzorowany worker z wyłączoną koordynacją klastra porównuje swój kompletny rejestr migracji SQLite w obu wydaniach. Kontrolery, zarejestrowane workery oraz instalacje bez potwierdzonej zarządzanej roli porównują oba rejestry. Zmienione migracje workera wymagają osobnego przejścia danych. Pomyślne sprawdzenie wyboru na zimno nie dowodzi zgodności z działającym właścicielem. Do podjęcia tej decyzji użyj `backend upgrade --check`.

Przegląd ciepłego przełączenia backendu wymaga `backendHandoffReviewProtocol: 1` na kontrolerze oraz guardianie. `backend upgrade <sealed-dist> --check --json` zgłasza objęty przeglądem kontroler, skrót konfiguracji oraz dokładne próby kopii zapasowych. Zastosowanie może anulować wyłącznie te własne próby poprzez ich rewizje w dzienniku. Wydanie kandydujące nadal weryfikuje zamrożony punkt kontrolny przed wygaszeniem; przegląd nie publikuje certyfikatu odzyskiwania. Nieznane wyniki i nowe próby kopii zapasowych blokują przejście. Samodzielna aktualizacja uzyskuje świeże dopuszczenie w ramach tego polecenia; osobne `--check` jest inspekcją, a nie trwałym zatwierdzeniem. Plany flotowe i local-sync zachowują swoje zweryfikowane uprawnienia między wywołaniami.

W przypadku obsługiwanych niezależnych usług polecenie `omnitron backend guardian prepare <sealed-runtime>` zapisuje prywatny plan przejścia. `omnitron backend guardian apply <plan>` stosuje go lub wznawia, zachowując procesy właściciela wykonania oraz aplikacji. Dotychczasowe wydanie backendu zostaje przywrócone pod zaktualizowanym guardianem.

`omnitron backend schema prepare <sealed-runtime>` odczytuje główną bazę danych i zapisuje plan dla jawnie przejrzanych, zgodnych dodatków. `omnitron backend schema apply <plan>` stosuje go lub wznawia pod wspólną blokadą migracji. Po wycofaniu polecenie `prepare <sealed-runtime> --from-plan <applied-plan>` wiąże to samo, już zastosowane rozszerzenie z poprawionym kandydatem, sprawdzając oryginalne środowiska uruchomieniowe i dokładną historię bazy danych. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` wymaga dokładnie tego zastosowanego planu do aktualizacji lub wycofania między dwoma zapieczętowanymi wydaniami. Starsze pomosty (legacy bridges), zmienione definicje, obce bazy danych oraz lokalne przejścia schematu węzła są odrzucane.

**Od Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` dopuszcza wybór na zimno po już zastosowanym rozszerzeniu głównej bazy danych. Sprawdza prywatne opublikowane pokwitowanie, oryginalne zapieczętowane wydania, rzeczywistą bazę danych oraz kompletną historię migracji. Późniejsze wydanie kandydujące musi mieć dokładnie takie samo drzewo migracji bazy głównej i węzła jak cel planu. Polecenie wyłącznie bada bazę danych; ani nie stosuje migracji, ani nie zatwierdza nowego rozszerzenia. Rzeczywisty wybór nadal wymaga zatrzymanego backendu i właściciela. `--check` wykonuje również zwykły przegląd infrastruktury i może odmówić, dopóki inna operacja pozostaje nierozwiązana.

Do `backend upgrade --check` używaj CLI wydania kandydującego. Sprawdza ono zadeklarowane kontrakty cyklu życia właściciela przed wygaszeniem ruchu lub delegowaniem; niezgodny właściciel wymaga zaplanowanego przejścia właściciela. `backend status --json` zawiera `execution.ownerCapabilities`, gdy backend je raportuje.

### Odzyskiwanie po awarii właściciela wykonania {#recover-after-an-execution-owner-crash}

Nieczyste zakończenie pracy właściciela może pozostawić działające procesy aplikacji. Nowy właściciel nie może przejąć ich natywnych uchwytów procesów, a zwykłe uruchomienie odrzuca pokwitowanie nieczystego zakończenia z tego samego rozruchu systemu. Zachowaj dowody awarii i przygotuj specyficzne dla węzła wygaszenie oraz wycofanie przed zatrzymaniem ocalałych aplikacji.

W systemie macOS z launchd lub Linux z usługami systemowymi systemd polecenie `omnitron backend owner-reconcile prepare <worker-pids>` pieczętuje prywatny plan odzyskiwania. Podaj każdy zarejestrowany przed awarią PID aplikacji, workera oraz procesu potomnego jako listę rozdzieloną przecinkami, w tym procesy inne niż Node. Plan wiąże okresy życia procesów, rozruch hosta, skonfigurowane usługi, dziennik kontrolera oraz pokwitowanie nieczystego zakończenia pracy właściciela. System Linux rejestruje również skonfigurowane grupy cgroup; macOS rejestruje domenę launchd, natywną sesję rozruchową, zaobserwowane procesy potomne oraz ich zachowane grupy procesów. Polecenie zapisuje wyłącznie prywatne rekordy planu i pieczęci; nie otwiera SQLite, nie zatrzymuje usług ani nie wysyła sygnałów do aplikacji. Zmienione lub starsze niezapieczętowane plany wymagają ponownego przygotowania.

Po osobno zatwierdzonym wygaszeniu polecenie `omnitron backend owner-reconcile acknowledge <absolute-plan>` wymaga, aby stare tożsamości właściciela były zakończone, obie skonfigurowane usługi zatrzymane, zaobserwowane grupy własności puste, każdy zarejestrowany okres życia zakończony, a gniazda wykonania nieobecne w jądrze systemu. Nieznane lub niekompletne obserwacje, zmieniona konfiguracja, dziennik, sesja rozruchowa lub plan blokują odzyskiwanie. Usunąć można wyłącznie potwierdzone, nieaktualne gniazdo właściciela. Pierwotne pokwitowanie nieczystego zakończenia jest archiwizowane; nigdy nie jest modyfikowane tak, aby twierdzić, że doszło do czystego zamknięcia.

W systemie macOS ten dowód obejmuje podane tożsamości, zaobserwowane procesy potomne oraz zachowane grupy procesów. Zwykli użytkownicy launchd nie mają izolacji równoważnej cgroup: już odłączony i przepięty (reparented) proces, który nigdy nie został zarejestrowany w tej kohorcie, nie może zostać wiarygodnie wykryty. Uwzględnij niezależnie zarejestrowane procesy potomne i przeprowadź audyt wygaszenia; nie traktuj pustego wyniku wyszukiwania po nazwie procesu jako dowodu. Natywne obserwacje `ps`, `launchctl`, `sysctl` oraz `lsof` muszą wszystkie zakończyć się powodzeniem.

Bariera rozruchowa systemu macOS korzysta z `kern.bootsessionuuid`, współdzielonego z inspekcją okresów życia procesów. Historyczny tekst `kern.boottime` może dryfować, podczas gdy to samo jądro nadal działa; zmieniony znacznik czasu nigdy nie dowodzi ponownego uruchomienia. Nieczyste starsze pokwitowanie wymaga jawnego uzgodnienia nawet wtedy, gdy jego tekst się różni. Świeży plan wiąże bieżący identyfikator UUID, zachowując jednocześnie kompletne pierwotne pokwitowanie i jego skrót. Stare plany oparte na tekście czasu rozruchu muszą zostać przygotowane ponownie. Faktycznie czyste starsze pokwitowania pozostają uprawnione do zwykłego uruchomienia. Starsze lub zniekształcone tożsamości procesów zapisujących logi pozostają niepotwierdzone, dopóki ich PID działa; diagnostyka wyjaśnia tę niepewność, a odzyskiwanie postępuje dopiero po ustaleniu natywnego zakończenia procesu.

Zgodny właściciel zastępczy konsumuje potwierdzenie jednokrotnie pod blokadą jądra systemu przed uruchomieniem aplikacji. System Linux używa `flock`; macOS korzysta z natywnego `lockf`. Node zachowuje zablokowany deskryptor pliku po zakończeniu procesu pomocniczego; zakończenie procesu zwalnia blokadę bez usuwania pliku blokady ani ufania nieaktualnemu PID. Trwały rekord konsumpcji zapobiega również ponownemu odtworzeniu (replay), gdy końcowa publikacja potwierdzenia zawiedzie. Te prywatne rekordy chronią przed przypadkowymi wyścigami i przerwanym odzyskiwaniem; nie stanowią poświadczeń chroniących przed innym procesem działającym z tym samym UID systemu plików.

Nieudane uruchomienie wymaga świeżego planu i świeżych natywnych dowodów. Starsze środowisko uruchomieniowe bez tego kontraktu odzyskiwania może zostać przywrócone wyłącznie po tym, jak następca zakończy naprawdę czyste zamknięcie. Nie obiecuj bezwarunkowego wycofania do starszego pliku binarnego po kolejnej awarii właściciela. Automatyczne przejęcie osieroconych procesów nie jest zaimplementowane.

Zobacz [wymagania, pierwsze przejście i odzyskiwanie](./backend-handoff.md).

## Lokalne aktualizacje środowiska uruchomieniowego {#local-runtime-updates}

`omnitron runtime` odpowiada za natywną weryfikację artefaktów. `omnitron runtime update`
odpowiada za poddane przeglądowi przejście lokalnego nadzoru, Console oraz zarejestrowanych stosów.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron runtime verify <directory>` | Weryfikuje zapieczętowane pliki, dowiązania, bity wykonywalności i zgodność z hostem bez uruchamiania kandydata |
| `omnitron runtime update prepare <runtime>` | Instaluje zweryfikowanego kandydata i zapisuje bieżącą instalację, wybrane stosy, infrastrukturę oraz plan odzyskiwania |
| `omnitron runtime update apply <digest>` | Ponownie sprawdza i jednokrotnie stosuje ten dokładny plan SHA-256 |
| `omnitron runtime update status [digest]` | Odczytuje trwałe potwierdzenie w trybie offline. Podanie skrótu sprawdza również zainstalowanego kandydata. |
| `omnitron runtime update reconcile <digest>` | Akceptuje w pełni zaobserwowanego kandydata obsługującego ruch bez zatrzymywania, uruchamiania ani ponawiania operacji |
| `omnitron runtime update recover <digest>` | Zwalnia przerwane dopuszczenie przed zamknięciem albo przywraca i sprawdza poprzednią instalację po przejściu procesów |
| `omnitron runtime update reserve <directory>` | Rejestruje tymczasowy obszar roboczy kompilacji pod lokalną blokadą czyszczenia przed rozpoczęciem budowania |
| `omnitron runtime update discard <directory>` | Zwalnia i usuwa zarejestrowany tymczasowy obszar roboczy kompilacji, gdy nie jest już potrzebny |

Ustaw `OMNITRON_UPDATE_PROGRESS=1`, aby emitować rozdzielane znakami nowej linii zdarzenia postępu na
stderr podczas wykonywania `omnitron --json runtime update`. Dla niezmienionego zakresu
deweloperskiego w czystej kopii roboczej Omnitron polecenie `pnpm exec xec update local-auto --status`
sprawdza bieżące potwierdzenie, a `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
pokazuje podgląd lub stosuje kolejny zakwalifikowany commit za pośrednictwem `local-sync`.

Aby sprawdzić postęp podczas lokalnej aktualizacji, uruchom `omnitron runtime update status`.
Agenci mogą użyć `omnitron --json runtime update status --journal`,
aby odczytać potwierdzenie nawet wtedy, gdy demon nie działa lub kandydat jest niedostępny.
Pole `receipt.phaseEnteredAt` zapisuje moment pierwszego wejścia aktualizatora w każdą fazę.
Aby uzyskać zweryfikowaną ścieżkę pliku wykonywalnego, wywołaj `omnitron --json runtime update status <digest>`.

Uruchom Xec z czystej kopii roboczej Omnitron, aby przygotować aktualizację.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Przejrzyj zwrócony zakres, warunki gotowości oraz ograniczenia odzyskiwania przed
zastosowaniem aktualizacji. Polecenie `pnpm exec xec update local-sync --review <digest>` wykonuje
przejście i może zrestartować wymienione aplikacje. Po przerwanej odpowiedzi sprawdź
`pnpm exec xec update local-sync --status`; nie
powtarzaj niepewnej operacji. Jeśli kandydat obsługuje już stan poddany przeglądowi,
użyj `pnpm exec xec update local-sync --review <digest> --reconcile`.
Do przywrócenia służy `pnpm exec xec update local-sync --review <digest> --rollback`.
Katalog pamięci podręcznej musi być prywatny dla bieżącego użytkownika. Xec ponownie wykorzystuje zweryfikowane
środowisko uruchomieniowe dla tego samego commita i natywnego producenta Node; zmieniona kopia robocza wymaga
nowego przygotowania. W deweloperskiej kopii roboczej wykrywa również ukończoną
lokalną kompilację wydania dla dokładnie tego commita, platformy, architektury i wersji Node.
Bajty są weryfikowane lokalnie przed użyciem, bez ponownego budowania, kopiowania archiwum ani
żądania CI. Nieprawidłowy wybrany artefakt kończy weryfikację błędem, zamiast po cichu
przełączać się na inną kompilację. Przygotowanie nie aktywuje środowiska uruchomieniowego.

**Od wersji Omnitron 0.4.13:** przygotowanie hosta zachowuje lokalny dla procesu
dowód systemu plików dla zweryfikowanego celu. Ponowne użycie sprawdza tożsamość, uprawnienia,
własność oraz czas zmiany każdego wpisu bez ponownego odczytywania tej samej zawartości. Zmieniony plik,
dowiązanie lub manifest unieważnia ten dowód; przywrócenie starych bajtów nie może go ponownie uaktywnić.
Nowy proces lub odrębna kopia weryfikują się niezależnie. Zserializowana ścieżka i
skrót SHA-256 nigdy nie uprawniają do pominięcia weryfikacji.

Pakowanie kopiuje jednocześnie do czterech niezależnych pakietów. Instalacja opróżnia bufory
jednocześnie dla maksymalnie 16 zwykłych plików, a następnie dla katalogów po ich elementach podrzędnych. Każda
faza czeka na zakończenie dopuszczonych operacji I/O przed zwróceniem błędu, a instalacja
publikuje wyniki dopiero po pomyślnym zakończeniu weryfikacji i utrwalenia zapisu. Limity te ograniczają
pracę sekwencyjną bez zmiany reguł dopuszczania dla kopii zapasowych, działającego stanu ani wycofywania zmian.

W kompilacjach repozytorium Omnitron zawierających `1ffcb13c` polecenie `local-stage` zwraca
potwierdzenie instalacji, gdy tylko zapieczętowane środowisko uruchomieniowe zostanie zainstalowane. `local-sync`
zwraca przygotowany plan do przeglądu. Oddzielny proces odzyskuje tymczasowy
katalog kompilacji. Podczas sprawdzania czyszczenia zachowaj tę samą wartość `OMNITRON_DEV_CACHE`.

Uruchom `pnpm exec xec update local-cleanup --status`, aby zobaczyć każdy zarejestrowany
obszar roboczy, ostatnią próbę jego usunięcia oraz ewentualne błędy. Po przerwaniu uruchom
`pnpm exec xec update local-cleanup`, aby wznowić pracę. Proces roboczy sprawdza tożsamość
katalogu i blokadę kompilacji przed usunięciem. Zainstalowane środowisko uruchomieniowe i potwierdzenie
aktualizacji pozostają dostępne przez cały czas trwania czyszczenia.

Przygotowanie działa wyłącznie w trybie do odczytu względem działających zadań. Jego plan wymienia dokładne
próby utworzenia kopii zapasowej będące własnością lokalną, które zastosowanie aktualizacji może anulować. Operacje przywracania,
nieznane wyniki oraz operacje bez potwierdzonej własności lokalnej nadal blokują
dopuszczenie; nigdy nie są traktowane jako pomyślne anulowanie.

Stan zdrowia przygotowanej aplikacji pozostaje minimalnym progiem akceptacji aż do końcowej
weryfikacji. Podczas `apply` gorszy stan zdrowia jest odrzucany przed dopuszczeniem lub zmianami
procesów; plan poddany przeglądowi nie jest zastępowany słabszym punktem odniesienia. Sama poprawa
zachowuje skrót. Pozostałe zmiany, w tym generacja aplikacji,
konfiguracja, role i infrastruktura, nadal wymagają dotychczasowych sprawdzeń.
Nie sprawia to, że rotacja procesu roboczego staje się zgodna z wcześniejszym planem. Zobacz
[granice implementacji i aktywacji](./backend-handoff.md#choose-the-update-mechanism).

Prywatna migawka restartu zachowuje pełny skrót integralności. Porównywanie jej
intencji restartu wyklucza wyłącznie znaczniki czasu `loadedAt` projektów, dzięki czemu ponowne załadowanie identycznych
definicji nie unieważnia planu. Konfiguracja, kolejność uruchamiania, środowisko,
wybrane wydania oraz tożsamości właściciela i inwentarza pozostają powiązane.

Końcowa akceptacja obserwuje role, aplikacje, stan zdrowia, obserwatory źródeł, zachowane
definicje uruchamiania, Console oraz natywne kontenery w ramach jednego 15-minutowego limitu czasu.
Jawnie oczekująca obserwacja uruchomienia lub gotowości może się ustabilizować w tym
limicie. Zmieniona intencja lub obca własność powodują natychmiastową odmowę. Utracony odczyt lub
wygasła obserwacja zapisują `recovery-required` bez automatycznego wycofywania
potencjalnie sprawnego kandydata. Sprawdź potwierdzenie i uzgodnij pełny
stan obsługujący ruch albo zażądaj odzyskiwania; żadna z tych operacji nie powtarza niepewnego uruchomienia.

CLI zbudowane z `af43c7e3` zgłasza przekroczony limit czasu w polu `details.timeoutMs`.
Gdy podsystem dostarczył oczekującą obserwację, pole `details.lastObservation`
wskazuje jej etap, powód oraz ewentualny zgłoszony identyfikator PID. Ten sam powód pojawia się w
`receipt.error` podczas sprawdzania aktualizacji w trybie offline. Obserwacja `console`
może wskazywać oczekującą publikację Console. Obserwacja `applications` może
wskazywać aplikację oczekującą na nową generację procesu.

Zastosowanie skrótu po przeglądzie najpierw zapisuje stan `draining`. W kompilacjach zawierających
`d52ccdde` plan z polem `consolePublication` alokuje nowy kontener nginx
w czasie, gdy bieżące Console i aplikacje nadal obsługują ruch. Jego natywny identyfikator, port,
konfiguracja oraz zamontowana kompilacja muszą być zgodne z planem. Potwierdzenie zapisuje czas
rozpoczęcia i zakończenia alokacji w `consoleAllocation.target`. Gdy stare
Console zwolni swój adres, kontroler uruchamia ten sam kontener i odczytuje
jego znacznik kompilacji przez HTTP. Utracona odpowiedź Dockera jest uzgadniana względem zapisanego identyfikatora.

Na instancji macOS z kompilacją `d52ccdde` usługa launchd może zakończyć zatrzymywanie usługi,
podczas gdy jej oryginalny kontener nginx nadal posiada nazwę i port Console. W
takim przypadku aktualizacja zgłasza błąd `The canonical Console belongs to another
allocation` i wstrzymuje uruchamianie aplikacji. Ten sam błąd może zablokować odzyskiwanie
w tej kompilacji. Przed zaplanowaniem odzyskiwania z udziałem operatora sprawdź oryginalny identyfikator w
`plan.consolePublication.containerId`, potwierdzenie alokacji oraz kompilację obsługiwaną przez HTTP.
Zachowaj istniejący kontener i jego konfigurację
do czasu ustalenia tożsamości instancji obsługującej ruch.

Koordynator zbudowany z `d1068168` sprawdza, który kontener zajmuje
publiczną nazwę po nadzorowanym zatrzymaniu. Przed uruchomieniem wybranego kontrolera zwalnia on
poprzednika objętego przeglądem za pomocą jego pełnego identyfikatora Docker. Jeśli Docker zgubi
odpowiedź, odzyskiwanie obserwuje ten identyfikator przy użyciu tego samego potwierdzenia wycofania.
Inny kontener pod publiczną nazwą blokuje operację. Ponowne sprawdzenie gotowej
alokacji zachowuje czas, w którym po raz pierwszy osiągnęła gotowość.

Podczas dopuszczenia kontroler wstrzymuje nowe kopie zapasowe i może anulować nieukończone
próby wymienione w planie. Próba, która została już zakończona, jest obserwowana bez jej
ponawiania. Następnie kontroler
wymaga świeżego certyfikatu odzyskiwania oraz niezmienionej intencji restartu
przed zatrzymaniem jakiegokolwiek procesu. Nowa próba utworzenia kopii zapasowej lub zmieniona aktywna rewizja
wymagają nowego przeglądu. Kontroler obsługujący ruch rozgłasza
`runtimeRestartAdmissionProtocol: 1` dla tego kontraktu dopuszczania.

Wstrzymanie utrzymuje się po wymianie backendu: nowy kontroler odczytuje to samo natywne
potwierdzenie aktualizacji przed przywróceniem harmonogramów i dopuszczeniem efektów kopii zapasowych. Zapisane
harmonogramy zostają wznowione po utrwaleniu stanu `accepted`, `rolled-back` lub `aborted`, nawet
jeśli odpowiedź CLI została utracona. W czasie wstrzymania pojedynczy obserwator o ograniczonym zakresie ponownie sprawdza
potwierdzenie po jednej sekundzie. Nigdy nie czyści on nieznanych roszczeń kopii zapasowych ani nie nadpisuje
harmonogramów operatora. Polecenie `omnitron backup schedules` zgłasza wstrzymanie; jego pole JSON
`admission` zawiera skrót i fazę aktualizacji albo powód `unconfirmed`, jeśli
brakuje dowodu lub jest on nieprawidłowy.

Jeśli dopuszczenie nie powiedzie się przed zamknięciem, aktualizacja zwalnia własne wstrzymanie i zapisuje
`aborted`; aplikacje działają dalej bez restartu wycofującego. Utracone potwierdzenie
zwolnienia pozostawia `draining` w potwierdzeniu aktualizacji. Odzyskiwanie tej fazy wyłącznie
zwalnia dopuszczenie tego samego planu, bez zatrzymywania ani przywracania aplikacji.
`omnitron backend status` nadal zgłasza wszelką aktywność oraz blokady odzyskiwania.

Backend do wycofania zmian musi również obsługiwać uruchamianie stosów objęte przeglądem, chyba że każdy stos
ma już dokładnie ten sam zapisany przegląd zachowania infrastruktury. Instalacja nowego
kandydata nie dodaje tej możliwości do poprzedniego środowiska uruchomieniowego. W przypadku starszej
instalacji najpierw sprawdź przejście samego backendu za pomocą
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Po przeglądzie i aktywacji tego przejścia przygotuj ponownie `local-sync`.
Krok dotyczący samego backendu zachowuje właściciela i aplikacje; kolejny lokalny
plan obejmuje ich restart oraz zachowuje zaktualizowany backend na potrzeby wycofania właściciela.
Zobacz [przekazanie backendu](./backend-handoff.md), aby poznać jego zakres i kontrakt odzyskiwania.

Programowe weryfikatory importują `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` lub
`runtimeDigestRecord` z `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` zwraca sprawdzenie `assertUnchanged()` dla zweryfikowanej
migawki systemu plików (`RuntimeArtifact`). Zmieniona migawka unieważnia
dowód; nie stanowi on trwałego upoważnienia do wykonania ani aktywacji.

## Śledzenie wdrożenia {#trace-a-deployment}

Otwórz **Projects → Deployments** i wybierz docelowy stos. Dopasuj identyfikator wydania i odbiorcę do śledzonej operacji. Zakończony transfer potwierdza jedynie dostarczenie. Przed zamknięciem okna sprawdź uruchomienie oraz kondycję każdej generacji.

| Etap | Polecenie i dowody |
| --- | --- |
| Budowanie | `omnitron release plan-build <project> <stack>` tworzy definicję Pipeline dla wybranego wystawcy oraz przypiętych commitów projektu i frameworka. Przejrzyj wyjściowy plik przed zapisaniem. |
| Inspekcja | `omnitron pipeline show <id>` odczytuje zapisaną definicję wraz z wartościami zmiennych środowiskowych. Zachowaj wynik w poufności. Dla wykonania użyj `omnitron pipeline status <runId>`. |
| Weryfikacja kopii odzyskiwania | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` weryfikuje zatrzymaną kopię PostgreSQL i MinIO na zarejestrowanych węzłach. |
| Próba migracji | `omnitron stack prepare-rehearsal <project> <stack> <release>` wykorzystuje przebieg weryfikacji fizycznej. Następnie `omnitron stack rehearse-migrations <project> <stack> <release>` uruchamia przejrzany rejestr aplikacji na tej prywatnej kopii. |
| Test powrotu po zapisach | `omnitron stack plan-recovery <project> <stack> <release>` generuje definicję powiązaną z wydaniem powrotnym, commitem sondy i węzłem QA. Jej krok QA uruchamia `omnitron pipeline qualify-recovery` z przypiętym weryfikatorem i danymi wejściowymi. |
| Sprawdzenie dopuszczenia | `omnitron stack check-release <project> <stack> <release>` zgłasza, czy cel akceptuje to wydanie. Przed zatrzymaniem czegokolwiek przejrzyj zgłoszone blokady. |

### Odzyskiwanie utraconej odpowiedzi {#recover-a-lost-reply}

Najpierw sprawdź pierwotny przebieg poleceniem `omnitron pipeline reconcile <runId>`. Uzgadnianie odczytuje potwierdzenia. Sama brakująca odpowiedź nie pozwala stwierdzić, czy odbiorca zdążył już podjąć działanie.

- Dla wybranego wydania **potwierdź działające generacje** poleceniem `omnitron stack confirm-start <project> <stack>`. Podaj pierwotne `--release`, skrót `--manifest` oraz `--node-id`. Sprawdza to działające aplikacje bez uruchamiania kolejnej kopii.
- Dla pełnego zatrzymania **potwierdź pierwotną operację** poleceniem `omnitron stack confirm-stop <project> <stack>`. Dopasuj `--operation`, `--source-node` oraz `--source-host` do przejrzanego zatrzymania.
- W przypadku przerwanej lokalnej aktualizacji polecenie `omnitron runtime update resume-apps <digest> <project> <stack>` wyświetla podgląd aplikacji pominiętych po niepowodzeniu warunku wstępnego. Zweryfikuj zaproponowaną listę przed podaniem `--review`.

### Inspekcja przerwanej instalacji {#inspect-an-interrupted-installation}

W przypadku przerwanego etapu pasywnego użyj `omnitron fleet rollout inspect-stage-fence <node>` z wykwalifikowanym inspektorem. Odpowiadającym poleceniem administratora systemu Linux jest `omnitron service inspect-stage-fence`. Zachowaj wynik obserwacji oraz zweryfikuj dowody dotyczące hosta i ponownego uruchomienia przed użyciem `omnitron fleet rollout recover-stage-fence` lub jego lokalnego odpowiednika `omnitron service recover-stage-fence`.

Polecenie `omnitron service recover-installation` sprawdza martwy instalator oraz jego dzierżawę. Wycofaj wyłącznie przejrzaną dzierżawę na zarejestrowanej instancji. Wewnętrzny krok `omnitron fleet retain-bundles` należy do nadzorowanego przepływu pracy. Zachowaj jego potwierdzenie razem z przebiegiem.

## Cykl życia demona {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Uruchamia demona w tle. Automatycznie wykrywa
`omnitron.config.ts` w bieżącym katalogu roboczym lub dowolnym
katalogu nadrzędnym.

| Opcja                        | Działanie                                                                 |
| ---------------------------- | ------------------------------------------------------------------------- |
| `-c, --config <path>`        | Jawna ścieżka do `omnitron.config.ts`                                     |
| `-p, --project <name>`       | Początkowa nazwa projektu (domyślnie: automatyczne wykrywanie z CWD)      |
| `-f, --foreground`           | Uruchomienie demona podłączonego do terminala lub nadzorcy                |
| `--no-infra`                 | Pominięcie przygotowania infrastruktury Docker                            |
| `--no-watch`                 | Wyłączenie obserwowania plików w całym demonie                            |
| `--master`                   | Pierwsze uruchomienie: konfiguracja jako master w klastrze                |
| `--slave [host:port]`        | Pierwsze uruchomienie: konfiguracja jako slave; opcjonalny adres master   |
| `--webapp` / `--no-webapp`   | Przełączanie automatycznego uruchamiania interfejsu konsoli               |

Uruchomienie na pierwszym planie przekazuje sterowanie do cyklu życia demona, a nie do procedury zakończenia CLI. Po inicjalizacji proces nadal obsługuje RPC; za jego zamknięcie odpowiada Titan. Jeśli demon już działa, kolejne wywołanie `up --foreground` zgłasza ten stan i kończy działanie bez uruchamiania drugiego kontrolera.

### `omnitron down` {#omnitron-down}

Zatrzymuje demona — łagodnie zatrzymuje każdy zarządzany projekt, stos oraz
kontener infrastruktury należący do tej samodzielnej instalacji. Obsługuje globalną
flagę `--json` i zwraca niezerowy kod wyjścia, jeśli zatrzymanie nie powiedzie się lub nie można połączyć się z demonem.

### `omnitron release preflight` {#omnitron-release-preflight}

Sprawdza dostępność narzędzi do budowania, skonfigurowaną pojemność buildera, aktywne i kolejkowane
zadania oraz obsługę publikacji we współdzielonym magazynie. Obsługuje `--json` dla bramek CI lub
potoków.

### `omnitron release builds [project]` {#omnitron-release-builds}

Wyświetla listę zadań budowania kontrolera, opcjonalnie ograniczoną do jednego wpisanego `[project]`.
Obsługuje `--json` dla agentów i klientów CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Odczytuje pojedyncze zadanie budowania po identyfikatorze, w tym jego bramki, postęp oraz ostatni błąd.
Przekaż `--follow`, aby obserwować przejścia między fazami, aż zadanie osiągnie stan końcowy; obsługuje
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Anuluje jedno kolejkowane lub wykonywane zadanie budowania po identyfikatorze bez naruszania slotów zajmowanych przez
inne projekty. Obsługuje `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Odczytuje decyzję o dopuszczeniu wdrożenia dla lokalnego lub zdalnego stosu za pomocą tej
samej metody tylko do odczytu co okno dialogowe wdrożenia w Console. Obsługuje `--json` i
zwraca niezerowy kod wyjścia w przypadku odmowy.

| Opcja | Działanie |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: sprawdza restart aplikacji na tym samym właścicielu (owner) i zachowanych kontenerach |
| `--prepared <digest>` | Ponownie sprawdza dokładne przygotowane źródło zastępcze |
| `--recovery-release <id>` | Sprawdza wydanie powrotne zakwalifikowane do zapisów na zmigrowanym schemacie |
| `--recovery-run <uuid>` | Natywny identyfikator przebiegu kwalifikacji dla wydania powrotnego |
| `--recovery-probe <commit>` | Pełny commit Git zakwalifikowanej sondy odzyskiwania aplikacji |
| `--first-write` | Sprawdza nadzorowane aplikacje i dopuszczenie pierwszego zapisu dla migracji addytywnej |
| `--verify-run <uuid>` | Ponownie odczytuje natywną zamkniętą kopię fizyczną podczas inspekcji pierwszego zapisu |

### `omnitron ping` {#omnitron-ping}

Sprawdza, czy demon odpowiada na swoim gnieździe. Kod wyjścia `0` oznacza, że jest osiągalny;
niezerowy oznacza, że demon jest zatrzymany lub nieosiągalny. Obsługuje `--json`.

### `omnitron kill` {#omnitron-kill}

Wymusza zakończenie lokalnego procesu demona, gdy `omnitron down` nie odpowiada. Nie
przeprowadza łagodnego wygaszania aplikacji; sprawdź następnie działające procesy oraz potwierdzenia
właściciela.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Rejestruje procesy platformy w systemie operacyjnym. W trybie rezydentnym
właściciel (owner) utrzymuje działanie aplikacji, podczas gdy niezależny nadzorca (guardian) nadzoruje
backend. W trybie sprzężonym demon jest także właścicielem procesów aplikacji, więc jego
awaria może przerwać ich działanie. Nadzór systemu operacyjnego i nadzór nad aplikacjami mają
oddzielne zakresy odpowiedzialności.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron service install` | Rejestruje nadzór systemu operacyjnego; tryb rezydentny wymaga zatrzymanego backendu i właściciela |
| `omnitron service install --prepare` | Przygotowuje niezależne definicje usług właściciela i backendu bez zatrzymywania procesów |
| `omnitron service install --prepare --owner-runtime <sha256>` | Przygotowuje zainstalowaną wersję właściciela oddzielnie od wybranego nadzorcy i backendu |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Dedykowane konto usługi Linux publikuje swój sprawdzony rekord nadzoru i zachowuje poprzednika. |
| `omnitron service system-pair <action>` | Administrator hosta przegląda, instaluje lub uruchamia dedykowaną parę usług systemd. Instalacja i uruchomienie wymagają dokładnego przeglądu. |
| `omnitron service uninstall` | Zatrzymuje nadzorowanego demona i usuwa usługę |
| `omnitron service status` | Informuje, czy system operacyjny prowadzi nadzór i jaki stan zgłasza |

Przygotowanie domyślnie przypisuje obie role do wybranego zapieczętowanego środowiska uruchomieniowego. Flaga `--owner-runtime`
wybiera innego już zainstalowanego i zweryfikowanego właściciela po jego pełnym skrócie SHA-256. Jego natywny
plik wykonywalny i zadeklarowane możliwości muszą spełniać wymagania wybranego backendu. Zainstaluj
z tym samym skrótem właściciela, skrótem wybranego backendu oraz zakresem usługi po przejrzanym
zamknięciu. Powtórz `service install --prepare`, gdy procesy są zatrzymane, aby przejrzeć inne
zainstalowane role. Zapisany plan musi nadal należeć do tej samej instancji, katalogu
wykonawczego, zakresu oraz usług natywnych; jego zweryfikowane prywatne środowisko jest zachowywane
dokładnie, łącznie z sekretami nieobecnymi w bieżącej powłoce. Nieprawidłowe zapisane rekordy
powodują odrzucenie przygotowania. Instalacja zachowuje ścisłe dopasowanie ról pod blokadą
operacji środowiska uruchomieniowego oraz wymaga zatrzymanych procesów i wygaszonych usług natywnych; sam
brak PID nie wystarcza. Nie zatrzymuje usług, nie wybiera rozwiązania zastępczego ani nie
aktualizuje automatycznie możliwości starego właściciela. Aktualizacje samego backendu korzystają z `backend upgrade` i zachowują
bieżącego właściciela.

| Platforma | Zakres (`--scope user\|system`) | Co jest zapisywane |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (domyślny dla master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` w trybie rezydentnym) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` w trybie rezydentnym) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` w trybie rezydentnym) |
| Linux | `system` (domyślny dla slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` w trybie rezydentnym) |

**Restartowanie następuje wyłącznie po awarii**, więc `up` i `down` zachowują swoje
dotychczasowe znaczenie. Łagodne `omnitron down` kończy się kodem 0 i pozostaje zatrzymane;
awaria lub `SIGKILL` kończą się nieprawidłowo i powodują ponowne uruchomienie
(`KeepAlive={SuccessfulExit:false}` w launchd, `Restart=on-failure`
w systemd). Zainstalowanie usługi nie odbiera możliwości użycia `down`.

W trybie sprzężonym nadzorca uruchamia ten sam plik `daemon-entry.js`, dla którego `omnitron up`
wykonuje fork — jedna ścieżka kodu demona z dwoma programami uruchamiającymi — a ten punkt
wejścia utrzymuje zabezpieczenie pojedynczej instancji oparte na PID, więc oba nie mogą nigdy jednocześnie
związać tego samego gniazda.

## SDK deweloperskie {#development-sdk}

Od wersji Omnitron 0.4.9 uruchomienie lub restart aplikacji źródłowej odświeża
jej istniejące konteksty esbuild przed startem. Naprawiona instalacja pakietów
jest rozwiązywana ponownie nawet wtedy, gdy pliki źródłowe aplikacji nie uległy
zmianie. CLI oraz RPC zgłaszają powodzenie wyłącznie dla aplikacji z potwierdzonym
statusem online; przed ponowieniem próby sprawdź nieudane lub trwające
uruchomienie.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron sdk init` | Przygotowuje hook pnpm w przestrzeni roboczej konsumenta oraz plik blokady dystrybucji |
| `omnitron sdk dev [checkout]` | Wybiera lokalne SDK i obserwuje jego zmiany; `--stack <name>` włącza odświeżanie obserwowanych aplikacji lokalnych; `--reuse-only <digest>` ponownie wykorzystuje zweryfikowaną kompilację bez ponownego budowania |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Buduje SDK, uruchamia zatrzymane lokalne drzewo robocze na przejrzanej infrastrukturze i kontynuuje obserwowanie zmian. Dodaj `--no-watch`, aby wykonać pojedynczy przebieg. |
| `omnitron sdk status [--stack <name>]` | Weryfikuje importy i pokazuje aktywne źródło. W przypadku stosu porównuje jego pliki wyjściowe SDK oraz bieżące generacje właściciela z zapisanymi potwierdzeniami odświeżenia. Obsługuje globalną flagę `--json`. |
| `omnitron sdk prepare [checkout] --check` | Sprawdza, czy kolejny wybór deweloperski wymaga migawki odzyskiwania. Pomiń `--check`, aby ją zachować, gdy konsumenci obsługują ruch. |
| `omnitron sdk reconcile --stack <name> --check` | Sprawdza zapisane uruchomienie SDK względem właściciela. Pomiń `--check`, aby potwierdzić przyjęte uruchomienie. |
| `omnitron sdk adopt --stack <name> --check` | Przy zatrzymanych konsumentach umożliwia przegląd bieżących plików. `--review <digest>` akceptuje przejrzany stan i zachowuje wcześniejszą niepewną próbę w historii. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Przywraca lub przygotowuje przejrzane przejście na zamrożone SDK z rejestru z jawnymi artefaktami wycofania |
| `omnitron sdk vendored` | Przywraca zatwierdzone w repozytorium archiwa SDK i weryfikuje integralność ich pliku blokady, zainstalowane pliki oraz pakiety przechodnie |
| `omnitron sdk recover [--stack <name>]` | Przywraca zachowane bajty SDK oraz powiązania zależności bez ponownego budowania ani instalacji |

Każde polecenie akceptuje opcję `--project-dir <path>`. Wybór deweloperski
obowiązuje lokalnie na danej maszynie. Obserwator działa na pierwszym planie
polecenia `sdk dev`; samo zapisanie wyboru nie uruchamia obserwatora w tle.
Pozostaw to polecenie uruchomione lub wznów je po zakończeniu pracy.

Polecenie `recover` wymaga zachowanego przejścia ze zweryfikowaną własnością
plików oraz zatrzymanych aplikacji źródłowych. Z opcją `--stack` sprawdza
również wskazany lokalny stos. Odmawia nadpisania niepowiązanych zmian ani
plików wyjściowych, których własność nie została zapisana przed przerwanym
budowaniem lub instalacją. Odzyskiwanie przywraca bajty i powiązania; nie
restartuje aplikacji ani nie poświadcza ich gotowości. Przed wznowieniem pracy
sprawdź wynik `sdk status` oraz przejrzany stan stosu.

Od wersji Omnitron 0.4.9 polecenie `sdk status` weryfikuje także bieżące dane
wejściowe budowania Turbo, natywnego producenta Node oraz skróty plików
wyjściowych. Zgłasza aktualną kompilację wyłącznie wtedy, gdy pokrywają się one
z zapisanym punktem kontrolnym budowania. Zmienione źródła lub zależności,
niekompletna kompilacja albo starszy punkt kontrolny wymagają ponownego
budowania za pomocą `sdk dev`; inspekcja nigdy nie instaluje, nie buduje ani
nie restartuje aplikacji.

Obserwowanie zmian SDK wykorzystuje Xec Loader do monitorowania systemu plików. Od wersji Omnitron 0.4.9 obserwowane katalogi i współdzielone pliki wynikają z grafu zadań Turbo; to dane wejściowe Turbo decydują, czy dana zmiana wymaga budowania. Deklaruj dane wejściowe budowania w Turbo, w tym generatory i współdzieloną konfigurację. Nieobsługiwane lub nieograniczone katalogi główne obserwowania powodują jawny błąd. Zapisy atomowe są wykrywane, zmiany są łączone, a edycje wykonane w trakcie budowania są przetwarzane po jego zakończeniu. Wygenerowane pliki wyjściowe i zainstalowane zależności nie wywołują pętli przebudowywania. Anulowanie zamyka obserwatory i czeka na zakończenie aktywnego budowania.
Zobacz [lokalny rozwój SDK i instalacje z rejestru](./releases.md#local-sdk-development-and-registry-deployments).

## Zarządzanie projektami {#project-management}

*Projekt* to jedno repozytorium zawierające wiele nazwanych stosów. Rejestrację
repozytorium wykonuje się raz; konfiguracje z podkatalogów dodają stosy do tego
właściciela. Zobacz [projekty i stosy](./projects.md), aby poznać zasady
kompozycji oraz bezpiecznej konsolidacji.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron project add <name> <path>` | Jednokrotna rejestracja repozytorium |
| `omnitron project configuration list <project>` | Wyświetla listę źródeł konfiguracji należących do projektu |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importuje wszystkie stosy źródłowe; opcjonalna flaga `--registration` zachowuje starszą przestrzeń nazw |
| `omnitron project configuration detach <project> <name>` | Przywraca zaimportowane źródło jako samodzielny wpis w rejestrze bez restartowania aplikacji |
| `omnitron project topology` (opcjonalnie projekt, `--stack <name>`) | Skonfigurowane zależności i ostrzeżenia dotyczące pokrycia; obsługuje globalną flagę `--json` |
| `omnitron project list` (alias `proj list`) | Wyświetla listę projektów w rejestrze |
| `omnitron project remove <name>` | Usuwa projekt z rejestru (nie usuwa plików) |
| `omnitron project scan` | Skanuje kod startowy aplikacji i zgłasza ich wymagania dotyczące infrastruktury |

Aliasy: `omnitron proj` działa tak samo jak `omnitron project`.

## Zarządzanie stosami {#stack-management}

*Stos* to nazwane środowisko w ramach projektu (typowe
wartości: `dev`, `staging`, `prod`). Stosy ograniczają zakres wdrożeń oraz
infrastruktury do podzbioru aplikacji projektu.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Lista wszystkich stosów ze wszystkich projektów (filtrowanie za pomocą `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Utworzenie nowego stosu (`-t, --type local\|remote\|cluster`, domyślnie `local`; `-a, --apps` nazwy rozdzielone przecinkami lub `all`, domyślnie `all`) |
| `omnitron stack delete <project> <stack>` | Usunięcie stosu |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status poszczególnych aplikacji w ramach stosu (oraz opcjonalne oczekiwanie na potwierdzenie zdalnego wdrożenia) |
| `omnitron stack progress <project> [stack]` | Najnowsza obserwacja zdalnego transferu dla stosu, węzła i aplikacji, wraz z identyfikatorem operacji oraz ewentualnym identyfikatorem wydania |
| `omnitron stack diagnose <project> <stack>` | Kontrole wymagań wstępnych tylko do odczytu oraz planowane zmiany przed uruchomieniem |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Podgląd lub potwierdzenie przez administratora [zachowanych obserwacji kontenerów](#revalidate-local). Pozostawia aplikacje zatrzymane lub uruchomione w zastanym stanie. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Podgląd lub potwierdzenie przez administratora [lokalnego przeładowania modułu Lua bramy](#reload-local-gateway) na działającym lokalnym stosie z drzewa roboczego z zachowanymi kontenerami (flaga `--revalidate` wykonuje sprawdzenie po restarcie Dockera). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Sprawdź zmiany lokalnej bramy po zimnym starcie bez uruchamiania aplikacji.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Pobranie brakującego wydania ze skonfigurowanego magazynu, sprawdzenie dopuszczenia na celu i przygotowanie archiwów na lokalnym lub zdalnym stosie |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Uruchomienie stosu. Jawnie wskazane wydanie staje się trwałym wyborem lokalnym. Kolejne uruchomienia używają go ponownie. |
| `omnitron stack start <project> <stack> --working-tree` | Uruchomienie zatrzymanego lokalnego stosu z jego wpisanego źródła i wyczyszczenie wyboru wydania. Stosy oparte wyłącznie na wydaniach odrzucają tę opcję. |
| `omnitron stack resume <project> <stack>` | Wznowienie zachowanego wydania na węzłach objętych potwierdzonym zatrzymaniem klastra. Częściowe i niepotwierdzone wyniki zwracają niezerowy kod wyjścia. Sprawdź każdy węzeł w danych wyjściowych `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Sprawdź każdy cel przy użyciu `--dry-run`. Domyślne działanie zatrzymuje aplikacje i kontenery, zachowując wolumeny. Dodaj `--keep-infrastructure`, aby zatrzymać aplikacje z zachowaniem kontenerów i ich własności. Do wykonania użyj tego samego trybu i skrótu. |
| `omnitron stack runtime <project> <stack>` | Wyświetlenie szczegółów środowiska uruchomieniowego (kontenery, porty) |

Zatrzymanie serwisowe obejmujące wyłącznie aplikacje wyłącza także automatyczne
wznawianie aplikacji i zachowuje wybrane wydanie. Restart backendu lub właściciela
nie uruchamia aplikacji ponownie; użyj jawnego polecenia `stack start`. Oba tryby
zatrzymania współdzielą te same uprawnienia, przegląd, barierę wykonania oraz
potwierdzenia dla poszczególnych węzłów. Starszy zdalny węzeł, który nie potrafi
potwierdzić zachowania stanu, blokuje przygotowanie zamiast otrzymać destrukcyjne
rozwiązanie zastępcze. Zobacz [potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops).

### Po lokalnym restarcie Dockera {#revalidate-local}

Jeśli te same kontenery znów są sprawne, ale zmieniła się ich obserwowana
generacja, administrator może zweryfikować zebrane dowody na działającym
backendzie. Wymaga to wpisanego lokalnego stosu będącego właścicielem
swojej infrastruktury, zachowanej alokacji oraz istniejącego zatwierdzenia
uruchomienia z zachowaniem infrastruktury.

```bash
omnitron --json stack revalidate sample dev
```

Porównaj projekt, stos, identyfikatory kontenerów i zmiany w podglądzie.
Przed podjęciem decyzji o potwierdzeniu sprawdź wartość `data.launch`.

| Co się zmieniło? | `data.launch` | Efekt potwierdzenia |
| --- | --- | --- |
| Zatwierdzenie nadal pasuje | `unchanged` | Zapisane zatwierdzenie uruchomienia pozostaje aktualne. |
| Różni się tylko natywna obserwacja | `renew` | Omnitron odnawia zatwierdzenie na podstawie tej obserwacji. |
| Poprzedniego uruchomienia nie da się odtworzyć na podstawie nowych dowodów | `separate-review-required` | Monitorowanie otrzymuje nową obserwację. Zapisane uruchomienie pozostaje bez zmian. |

Jeśli uruchomienie wymaga osobnego przeglądu, sprawdź je za pomocą
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Aby potwierdzić, przekaż dokładną wartość `data.digest` do polecenia
`omnitron stack revalidate sample dev --review <digest>`. Sprawdza ono
kontenery ponownie. Podmieniony kontener albo zmiana właściciela, konfiguracji
lub powiązania ingress blokują potwierdzenie. Żaden z tych kroków nie uruchamia
aplikacji, nie aprowizuje kontenerów, nie wybiera wydania ani nie wykonuje migracji.

### Przeładowanie lokalnego modułu Lua bramy {#reload-local-gateway}

Na działającym, niezależnie zarządzanym lokalnym stosie z drzewa roboczego z
zachowanym kontenerem bramy administrator może przejrzeć i przeładować
pojedynczy istniejący plik `lua/*.lua` (uprawnienia `0644`) zmieniony między
dwoma różnymi 40-znakowymi commitami Git, bez zatrzymywania aplikacji ani
wymiany kontenera.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Podgląd odczytuje oba commity z lokalnych obiektów Git, weryfikuje, czy HEAD,
indeks Git oraz aktywnie zamontowane pliki odpowiadają `--to`, sprawdza cztery
montowania bramy tylko do odczytu (`nginx.conf`, `docker-entrypoint.sh`,
`maintenance.html`, `lua`) i zwraca `operation: "reload"` (lub `"adopt"`, gdy
wcześniej potwierdzone przeładowanie oczekuje już tylko na uzgodnienie przez
monitorowanie) wraz z 64-znakowym skrótem SHA-256 w polu `digest`. Potwierdź
operację za pomocą `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Przeładowanie testuje konfigurację OpenResty, zapisuje prywatne potwierdzenie
intencji w `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, wysyła
jeden sygnał `HUP`, czeka na uruchomienie nowych procesów roboczych pod tym
samym procesem głównym (master) i odnawia zapisane zatwierdzenie uruchomienia
tylko wtedy, gdy `launch` ma wartość `renew`. Jeśli podczas potwierdzania
zostanie utracone potwierdzenie RPC, CLI kończy działanie niezerowym kodem
wyjścia z wynikiem `outcome: "unknown"` i nie ponawia próby automatycznie;
przed podjęciem kolejnego działania sprawdź stan stosu i ponownie wykonaj
podgląd.

Dla wyłączonego stosu lokalnego podaj w `--retained-stop <uuid>` identyfikator UUID nadal ważnego, zakończonego zatrzymania z `--keep-infrastructure`. Pomiń `--revalidate`. Sprawdź identyfikatory i czasy uruchomienia wszystkich zachowanych kontenerów oraz skróty Lua. Aby potwierdzić, dodaj `--review <digest>` z tymi samymi commitami i UUID zatrzymania. Aplikacje pozostają zatrzymane. Potwierdzenie bramy nie uprawnia do migracji SDK ani bazy danych.

### Ponowne uruchomienie z zachowaną infrastrukturą {#restart-with-preserved-infrastructure}

W przypadku zachowanego wydania przed wykonaniem sprawdź uruchomienie w trybie
zachowania infrastruktury:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Po zweryfikowanym zatrzymaniu użyj zwróconego skrótu dla dokładnie tego
uruchomienia:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Uruchomienie w trybie zachowania infrastruktury ponownie sprawdza dopuszczenie
wydania oraz natywne dowody dotyczące infrastruktury. Pomija aprowizację,
konfigurację wstępną, migracje, przesyłanie plików statycznych oraz aprowizację
środowiska; niezgodność powoduje odmowę uruchomienia. Zmiana środowiska
uruchomieniowego lub zainstalowanej ścieżki może unieważnić wcześniejszy skrót
i wymagać ponownego przeglądu.

Polecenie `stack stop --keep-infrastructure` trwale wybiera politykę zachowania
infrastruktury. Zwykłe uruchomienie lub autostart nie mogą po cichu zastąpić jej
uzgodnieniem (rekoncyliacją). Jawna opcja `--infrastructure reconcile` jest
osobno zatwierdzaną operacją aprowizacji, konfiguracji wstępnej i migracji.
Granice odpowiedzialności opisano w sekcji [własność infrastruktury](./infrastructure.md#infrastructure-ownership).

Przed pierwszym uruchomieniem lub po zmianie środowiska:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Ten sam raport pojawia się w sekcji **Stacks → Diagnose** w Console. Dane JSON
zawierają pola `checkedAt`, `durationMs`, `status`, ustrukturyzowane `checks`
oraz jawny zakres `deferred`. Kod wyjścia `0` oznacza, że kontrole wymagań
wstępnych zakończyły się pomyślnie (ewentualnie z planowanym tworzeniem zasobów
lub pobieraniem); `1` oznacza wykrycie blokad; `2` oznacza niekompletne dowody
lub niepowodzenie żądania. Pomyślny wynik kontroli wymagań wstępnych nie
potwierdza poprawności migracji bazy danych ani uruchomienia aplikacji. Nie są
wykonywane żadne operacje aprowizacji ani migracji.

Lokalne kontrole Dockera obejmują deklarowaną własność kontenerów, zmiany
specyfikacji, stan zdrowia, dostępność obrazów i nazwanych wolumenów,
montowania typu bind oraz konflikty portów na hoście. Kontrole zdalnego hosta
docelowego pozostają jawnie oznaczone jako niekompletne; polecenia
`infra inspect` oraz `node check` dostarczają uzupełniających dowodów.
Konfiguracją projektu jest konfiguracja wczytana przez demona; po edycji
plików konfiguracyjnych projektu należy ją przeładować.

### Przenoszenie zatrzymanego stosu na zweryfikowany węzeł {#move-a-stopped-stack}

| Polecenie | Co ustala |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Zapisanie przenośnych deklaracji wdrożenia na zakwalifikowanej maszynie budującej. |
| `omnitron stack review-host-bindings <project> <stack>` | Odczyt publicznej konfiguracji hosta i skrótów jednostek dla wydania oraz węzła docelowego. |
| `omnitron host-config attest <profile>` i `omnitron host-config receive <ticket>` | Poświadczenie zainstalowanej prywatnej konfiguracji i autoryzacja krótkotrwałej pasywnej instalacji na docelowym węźle z systemem Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instalacja zweryfikowanych konfiguracji hosta przy użyciu biletu węzła docelowego. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Sprawdzenie wystawionych subadresów sieci głównej Monero względem portfela przy użyciu odcisków z solą odczytanych ze standardowego wejścia. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Przegląd wydania i węzła docelowego zatrzymanego stosu. Przekazanie zwróconego skrótu do `--review` zapisuje to rozmieszczenie (uruchomienia potwierdzaj poleceniem `stack confirm-start --journal-run <ids...>`). |

Decyzja o rozmieszczeniu wskazuje lokalizację docelową. Po uruchomieniu zweryfikuj stan środowiska uruchomieniowego oraz dane aplikacji. [Cykl życia wydania](./releases.md)

## Cykl życia aplikacji {#app-lifecycle}

Polecenie `omnitron watch` steruje obserwacją kodu źródłowego dla jednej aplikacji. Użyj `omnitron watch status <app>`, aby sprawdzić jej rejestrację, `omnitron watch suspend <app>`, aby wstrzymać obserwację w trakcie działania procesu, oraz `omnitron watch resume <app> <receipt>`, aby przywrócić tę rejestrację na potrzeby przyszłych zmian.

Te polecenia przyjmują argument `[app]`. Bez podania aplikacji działają na
**wszystkich** zarządzanych aplikacjach.

Polecenia `start`, `stop` i `restart` wypisują wyłącznie wyjście tekstowe i
odrzucają `--json` oraz `OMNITRON_OUTPUT=json` przed rozpoczęciem działania.
Aby uzyskać ustrukturyzowaną obserwację wynikowego stanu aplikacji, użyj
`omnitron list --json`.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron start [app]` | Uruchomienie wskazanej aplikacji przez działającego demona. Uruchomienie dla całej floty może także uruchomić zatrzymanego demona. |
| `omnitron stop [app] [-f]` | Zatrzymanie wybranych aplikacji. Przekaż `--force`, aby wymusić zatrzymanie. |
| `omnitron restart [app]` | Zatrzymanie i uruchomienie |
| `omnitron reload [app]` | Przeładowanie wskazanej aplikacji nadzorowanej po jednym procesie potomnym naraz. Klasyczne aplikacje ulegają restartowi. Obecne polecenie zbiorcze wywołuje pełny restart. |

Użyj pełnej nazwy aplikacji, takiej jak `omnitron start project/test/api` lub `omnitron stop project/test/api`, aby ograniczyć żądanie do jednej grupy procesów. Istniejąca aplikacja korzysta ze swojej zarejestrowanej definicji uruchomienia, także po przeładowaniu projektu. Krótka nazwa współdzielona przez dwa stosy wymaga wskazania pełnej nazwy przez operatora. Gdy brakuje zarejestrowanego uchwytu, operacje start i restart przyjmują deklarację z pasującego projektu i stosu. Jeśli uruchomienie wskazanej z nazwy aplikacji nie może połączyć się z demonem, kończy się błędem. Uruchomienie demona za pomocą `omnitron up` może również uruchomić jego skonfigurowane stosy. Użyj `omnitron stop all`, aby objąć każdą zarządzaną aplikację. Operacje te wymagają responsywnego demona. Po komunikacie o niedostępności demona lub zerwaniu połączenia zawsze potwierdzaj obserwowany stan aplikacji poleceniem `omnitron list --json` zamiast ponawiać próbę w ciemno. Do jawnego wyłączenia demona użyj `omnitron down`.

Polecenie `stop` dla wskazanej aplikacji kontroluje bieżącą grupę procesów; **nie**
zapisuje trwałego wykluczenia aplikacji we włączonym stosie. Późniejsze
uruchomienie stosu lub odtwarzanie przy starcie systemu może uruchomić tę
aplikację ponownie. Nie traktuj pomyślnego potwierdzenia zatrzymania jako
gwarancji, że port lub tożsamość obciążenia pozostaną dostępne dla procesu
zastępczego. Polecenie `stack stop` zapisuje trwałą intencję dla **całego stosu**;
nie zastępuje ono wykluczenia jednej aplikacji przy aktywnych sąsiednich
aplikacjach. [Kontrakt ograniczonego właściciela](./backend-handoff.md#owner-compatibility)
zapewnia niskopoziomową barierę, ale publiczny cykl życia pojedynczej aplikacji
nie udostępnia jeszcze tej gwarancji.

## Informacje {#information}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Jeden wiersz na aplikację, a następnie po jednym na każdy proces topologii |
| `omnitron status` | Przegląd całego demona (aplikacje, czas działania, lider, infrastruktura) |
| `omnitron config [--json]` | Wyświetla wynikową konfigurację ekosystemu |
| `omnitron init [--force]` | Tworzy szablon startowy w bieżącym katalogu. Nadpisanie istniejącej konfiguracji wymaga potwierdzenia lub jawnego użycia `--force`. |
| `omnitron init --existing --check` | Wyświetla podgląd deklaracji frameworków i konfiguracji dla istniejącego pakietu lub przestrzeni roboczej. |
| `omnitron init --existing` | Tworzy pustą konfigurację aplikacji i stosu na potrzeby rejestracji. |

Anulowanie monitu o nadpisanie klawiszem Ctrl+C zachowuje istniejącą konfigurację i kończy działanie z kodem wyjścia `130`. Nieinteraktywne zastąpienie wymaga flagi `--force`. Od wersji Omnitron 0.4.15 flagi `--automation`, `--database` i `--service` wybierają niezależne możliwości dla nowego [szablonu startowego projektu](./projects.md#choose-a-project). W przypadku istniejących przestrzeni roboczych postępuj zgodnie z [przewodnikiem rejestracji](./projects.md#bring-an-existing-project).

**Odczytywanie wierszy podrzędnych `omnitron list`.** Każdy wcięty wiersz to
jeden wpis topologii procesów aplikacji, a dwie z jego kolumn przekazują
informację, której nie odda pojedyncza liczba.

Wpis puli — taki, który deklaruje `instances > 1` — uruchamia kilka
procesów, a wiersz wypisuje identyfikator PID jednego z nich, dlatego wyświetla też
liczbę aktywnych workerów: `transform (worker) ×2`. Gdy ta liczba
rozjechała się z deklaracją w topologii, jest wyświetlana na żółto jako `×1/2`;
polecenie `doctor` zgłasza ten sam rozjazd jako wykryty problem.

Kolumna `RST` pokazuje `-`, a nie `0`, gdy nic nie zlicza restartów tego wiersza.
Nadzorca utrzymuje licznik restartów dla każdego procesu potomnego, a pula nie jest
procesem potomnym nadzorcy, więc dla wiersza puli uczciwą odpowiedzią jest to, że
restarty nie są zliczane. Wartość `0` sprawiłaby, że „nigdy nie restartowany” i „niezliczany”
wyglądałyby identycznie.

Kolumna `UPTIME` to czas działania procesu, którego PID wypisuje dany wiersz —
a nie całej aplikacji. Proces potomny zrestartowany godzinę temu w aplikacji działającej
od tygodnia wskaże jedną godzinę.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Polecenie korzysta z tych samych ograniczonych kolektorów co widok **System** w Console. Nazwany węzeł jest odpytywany przez uwierzytelnioną sieć mesh. Wyjście JSON zawiera cel, czas zbierania danych, kompletność oraz pełną migawkę. Sprawdź `snapshot.unanswered` pod kątem błędów poszczególnych kolektorów. Kod wyjścia 1 oznacza niedostępny, nieaktualny lub częściowy odczyt albo zegar hosta ustawiony zbyt daleko w przód. Wyjście JSON nadal zawiera każdy pomyślny pomiar.

Uruchomienie stosu również zwraca swój wynik w JSON. Wartość `outcome: "confirmed"` wymaga działającego stosu, stanu online wszystkich zgłoszonych aplikacji oraz tego, by nie brakowało żadnej infrastruktury ani węzłów. Częściowa odpowiedź zawiera zasoby, których dotyczy problem, i ustawia kod wyjścia 1. Przekroczenie limitu czasu transportu pozostawia wynik niepotwierdzony. Przed ponowieniem żądania sprawdź stos oraz historię wdrożeń.

## Monitorowanie {#monitoring}

Tryb rezydentny korzysta z niezależnych usług właściciela i strażnika backendu. Informacje o przygotowaniu, odzyskiwaniu po awarii, zakresie systemowym oraz granicach awarii właściciela znajdziesz w opisie [zastępowania backendu](./backend-handoff.md#independent-os-supervision).

### `omnitron logs [app]` {#omnitron-logs-app}

Śledzi logi. Pomiń `[app]`, aby odczytać własny log demona.

| Opcja | Efekt |
| ------ | ------ |
| `-f, --follow` | Przesyła strumieniowo nowe wpisy |
| `-n, --lines <N>` | Pokazuje ostatnie N wpisów (domyślnie `50`) |
| `-l, --level <lvl>` | Minimalny poziom ważności dla `trace`, `debug`, `info`, `warn`, `error` lub `fatal`. Użyj `unknown` lub poziomu zdefiniowanego przez aplikację, aby uzyskać dokładne dopasowanie. |
| `-g, --grep <pattern>` | Filtruje według wyrażenia regularnego komunikatu |
| `--file` | Odczytuje z plików logów (automatyczny fallback, gdy demon jest offline) |
| `--node <name-or-id>` | Odczytuje zreplikowane rekordy z jednego wpisanego węzła zdalnego; nigdy nie przełącza się na pliki lokalne |

Do diagnostyki produkcyjnej używaj pełnego identyfikatora aplikacji:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

Opcja `--node` rozwiązuje nazwę węzła lub unikatowy prefiks ID przez rejestr i korzysta z
tego samego kontraktu `OmnitronLogs.streamLogs` co Console. Opcje `--node` i `--file`
wzajemnie się wykluczają. Pomiń `--node`, aby odpytać maszynę lokalną. Wyjście JSON zapisuje
źródło i węzeł; pusty wynik nie dowodzi, że żadne żądanie nie wystąpiło.

### `omnitron monit` {#omnitron-monit}

Interaktywny panel terminalowy pokazujący na żywo stan poszczególnych procesów, użycie CPU,
pamięć RSS oraz liczbę restartów. Naciśnij `q`, aby wyjść; odrzuca `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Złożony raport stanu demona i aplikacji na podstawie wskaźników `titan-health`.
Pomiń `[app]`, aby uzyskać pełne podsumowanie demona; obsługuje `--json` i kończy się
niezerowym kodem wyjścia, gdy ogólny stan jest zdegradowany lub niezdrowy.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Migawka bieżącego użycia CPU, pamięci, opóźnień, liczników RPC oraz potwierdzenia
zapisu metryk (`storage.status`). Obsługuje `--json`.

| Opcja | Efekt |
| --- | --- |
| `--local-postgres-waits` | Sprawdza zagregowane oczekiwania i liczniki tabel za pomocą lokalnego profilu PostgreSQL płaszczyzny sterowania |

### `omnitron telemetry reset` {#telemetry-reset}

Administratorzy mogą osobno usuwać metryki i dzienniki operacyjne w CLI lub Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Opcja `--dry-run` (domyślna) pozwala administratorowi sprawdzić rozmiar wybranej historii. `--scope` przyjmuje `metrics`, `logs` lub `both`. Czyszczenie trwale usuwa tę historię dla wszystkich aplikacji w bazie PostgreSQL kontrolera, w tym zsynchronizowane kopie. Wpisy audytu, pliki i zdalne bazy pozostają bez zmian. Później mogą pojawić się nowe i zakolejkowane wpisy.

Potwierdź tylko raz za pomocą `--review <uuid>` w ciągu dwóch minut w tej samej sesji i z tym samym zakresem. W razie utraty odpowiedzi odczytaj potwierdzenie za pomocą `--receipt <uuid>` z tym samym zakresem. Nie ponawiaj czyszczenia.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Sprawdza stan zgłaszany przez aplikację, zadeklarowaną gotowość oraz dostępność HTTP/TCP.
Działający proces ani odpowiedź HTTP 200 nie mogą nadpisać nieudanej kontroli po stronie aplikacji.
Bez nazwy aplikacji obejmuje każdą lokalną aplikację oraz zadeklarowaną infrastrukturę stosu.

Użyj `omnitron --json health-check [app]`, aby uzyskać ten sam ustrukturyzowany raport. Zarówno
tryb tekstowy, jak i JSON kończą się kodem wyjścia 1, gdy którakolwiek kontrola ma stan zdegradowany
lub niezdrowy; wyjście JSON zachowuje poszczególne kontrole i ich przyczyny.

### `omnitron discover` {#omnitron-discover}

Skanuje lokalne kontenery Docker oraz zarejestrowane hosty SSH za pośrednictwem
`OmnitronDiscovery.scanAll`, aby wykryć procesy i kontenery zarządzane przez Omnitron,
które nie są jeszcze śledzone w rejestrze. Przydatne podczas przejmowania istniejącej floty.

## Skalowanie {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Zmienia rozmiar jednej zadeklarowanej puli procesów w działającej aplikacji bootstrap. Nazwa procesu
jest wymagana; nie można zmieniać rozmiaru aplikacji klasycznych ani procesów singleton.
Liczba musi być dodatnią bezpieczną liczbą całkowitą. Stała pula przyjmuje wartości od 1 do
skonfigurowanego `maxInstances` (zadeklarowanego rozmiaru, gdy nie skonfigurowano maksimum).
Pula automatyczna zachowuje zadeklarowany rozmiar początkowy jako minimum i korzysta ze
skonfigurowanego maksimum albo czterokrotności rozmiaru początkowego, gdy nie zostało podane.

Zmienia to skład działających procesów do czasu restartu. Nie przepisuje konfiguracji
aplikacji; restart przywraca zadeklarowany rozmiar, a skalowanie automatyczne pozostaje
aktywne. Wynik podaje zaobserwowaną liczbę procesów w wybranej puli. Dla agentów polecenie
`omnitron --json scale <app> <count> --process <name>` zwraca żądanie,
obserwację oraz `lifetime: "until-restart"`. Jeśli wysłane żądanie przekroczy limit czasu lub
jego wynik jest nieznany, sprawdź tę pulę przed ponowieniem próby.

Właściciel musi ogłaszać `processPoolResize@1`. Starszy właściciel odrzuca żądanie
bez wprowadzania zmian w aplikacji. Zaktualizowanie samego backendu nie dodaje tej
możliwości do działającego właściciela.

## Diagnostyka {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Pojedynczy przebieg po całej instalacji, który zgłasza problemy wraz z
dowodami pozwalającymi je zidentyfikować oraz poleceniem, które je naprawia.

Odczytuje bazę danych bezpośrednio zamiast przez demona,
ponieważ demon, którego schemat zniknął, nadal bez problemu odpowiada na wywołania RPC.

**Co sprawdza.** Identyfikator `id` każdego zgłoszenia zaczyna się od nazwy obszaru, z którego
pochodzi, więc poniższa tabela pokrywa się z listą używaną w wyjściu:

| Obszar | Co sprawdza |
| ---- | ---------------- |
| `daemon` | Czy odpowiada, jak szybko, czy ostatnio się restartował, czy agreguje metryki |
| `app` | Zarządzane aplikacje i ich procesy podrzędne oraz porty, które deklarują, w porównaniu z portami, na których odpowiadają |
| `disk` | Wolne miejsce w systemie plików instancji oraz kondycję Linux RAID lub NVMe. [Sprawdź alert pamięci masowej](./diagnostics.md#host-storage-health). |
| `infra` | Kontenery infrastruktury, ich stan zdrowia, opublikowane porty oraz kontenery odłączone od stosu |
| `db` | Osiągalność, tabele wymagane przez demona, oczekujące migracje oraz tabelę, która jest nadmiernie rozrośnięta, a nie po prostu duża |
| `build` | Źródła nowsze niż ich wynik kompilacji, źródła nigdy niezbudowane oraz demona starszego niż uruchomiona przez niego kompilacja |
| `webapp` | Czy konsola jest udostępniana i czy jej proxy dociera do demona |
| `logs` | Jeden komunikat dominujący w błędach z danego dnia; dominacja powtórzeń bez jednego dominującego komunikatu; dwukrotnie zapisane wiersze; operacja ponawiana bez limitu |
| `alerts` | Włączone reguły alertów, których wyrażenie nigdy nie może zadziałać |
| `metrics` | Czy w ogóle docierają jakiekolwiek odczyty CPU lub pamięci |
| `project` | Konfigurację każdego wpisanego projektu odczytywaną z pliku zamiast z demona |
| `auth` | Które metody RPC odpowiadają bez poświadczeń i czy demon jest osiągalny spoza tego hosta |
| `doctor` | Kontrolę, która sama zakończyła się błędem, aby luka nigdy nie pozostała niezauważona |

| Opcja | Efekt |
| ------ | ------ |
| `--json` | Wyjście do odczytu maszynowego (patrz niżej) |

Kod wyjścia wynosi `1`, gdy dowolne zgłoszenie ma poziom ważności `error`, dzięki czemu
działa jako bramka CI.

**Co oznacza „nie znaleziono problemów”.** Kontrola, której nie da się uruchomić, jest
zgłaszana oddzielnie od takiej, która się uruchomiła i nic nie znalazła:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Nieosiągalna baza danych uniemożliwia wykonanie pięciu kontroli, a
nieodpowiadający demon siedmiu. Bez tej sekcji
cicha luka i czysty wynik wyglądają identycznie, mimo że kierują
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

`ok` oznacza „nic nie znaleziono”; `complete` oznacza „sprawdzono wszystko”.
Bramka odczytująca wyłącznie `ok` nie odróżni zdrowej
instalacji od nieprzebadanej.

Zgłoszenia niosą stabilny identyfikator `id` — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` i tak dalej. Wpis `skipped` podaje
identyfikator `id`, pod którym kontrola zgłosiłaby problem, lub `prefix.*`, gdy kontrola
zgłasza ich kilka.

Warto znać `project.config-unloadable`, zanim będzie ci potrzebny:
demon odmawia uruchomienia z konfiguracją, której nie może wczytać,
zamiast startować bez żadnych aplikacji, więc to zgłoszenie pokazuje to samo, co zgłosiłoby nieudane
`omnitron up` w katalogu tego projektu. Kontrola odczytuje pliki zamiast
odpytywać demona, ponieważ demon korzystający z konfiguracji wczytanej wiele godzin temu
nie powie ci, że plik został od tamtej pory zmodyfikowany.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Głęboka diagnostyka aplikacji — udostępniane usługi, podział
pamięci, oczekujące żądania.

| Opcja | Efekt |
| ------ | ------ |
| `--graph` | Renderuje graf zależności DI na żywo zamiast pamięci/usług |
| `--format <mermaid|dot|json>` | Format grafu (domyślnie `mermaid`) |
| `--focus <token>` | Ogranicza graf do jednego tokenu i jego domknięcia |
| `--direction <ancestors|descendants|both>` | Kierunek domknięcia (domyślnie `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Wywołuje metodę RPC w zarządzanej aplikacji:

```bash
omnitron exec api users findById u_42
```

Argumenty są parsowane jako JSON, gdy wyglądają jak JSON; w przeciwnym razie
jako ciągi znaków.

### `omnitron env <app>` {#omnitron-env-app}

Wyświetla wynikowe zmienne środowiskowe aplikacji (po połączeniu nadpisań z poziomu projektu,
stosu i pojedynczej aplikacji) z wartościami sekretów domyślnie zamaskowanymi. Obsługuje
`--json`.

| Opcja | Efekt |
| --- | --- |
| `--reveal` | Pokazuje wartości sekretów w postaci jawnej (tylko `admin`; wywołuje `OmnitronDaemon.revealEnv` i zapisuje wpis w dzienniku audytu) |

## Zdalne demony {#remote-daemons}

Dla węzłów lokalnych i zdalnych używaj tych samych [sprawdzeń ról i procesów](#check-a-running-node).

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Rejestruje zdalnego demona (domyślny port `9700`) |
| `omnitron remote remove <alias>` | Wyrejestrowuje |
| `omnitron remote list` | Wyświetla listę zarejestrowanych zdalnych demonów |
| `omnitron remote status <alias>` | Sprawdza działające role, obserwacje właściciela i procesy aplikacji |

## Operacje na flocie {#fleet-operations}

Agregacja danych ze wszystkich zdalnych hostów (oraz lokalnego demona).

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron fleet status` | Status całej floty |
| `omnitron fleet health` | Kondycja całej floty |
| `omnitron fleet metrics` | Zagregowane metryki całej floty |

W przypadku zarejestrowanego systemu Linux przejdź do sekcji [dostarczanie i przejście](./cluster.md#linux-system-delivery).
Informacje o zasobach aplikacji znajdziesz w sekcji [przygotowanie i publikacja bramy](./releases.md#prepare-gateway).

## Klaster (wybór lidera) {#cluster-leader-election}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron cluster status` | Potwierdzony autorytet, powód, aktualność dzierżawy, epoka i operacje z izolacją odbiorcy (fencing). Obsługuje `--json` |
| `omnitron cluster step-down` | Zwolnienie bieżącej dzierżawy z uprawnieniami administratora |

Operacje klastrowe wymagają ustawienia `cluster.enabled: true` w konfiguracji
demona.

## Sekrety (szyfrowane w spoczynku) {#secrets-encrypted-at-rest}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron secret set <key>` | Zapis sekretu z ukrytego wejścia w terminalu lub ze stdin |
| `omnitron secret set <key> --stdin` | Jawne wejście ze stdin na potrzeby automatyzacji |
| `omnitron secret get <key>` | Odczyt odszyfrowanego sekretu |
| `omnitron secret list` | Wyświetlenie listy wszystkich kluczy (wartości są ukryte) |
| `omnitron secret delete <key>` | Usunięcie sekretu |

Demon przechowuje zaszyfrowaną kopertę w swoim magazynie stanu SQLite; wcześniejszy
plik `~/.omnitron/secrets.enc` pełni rolę dawnego źródła migracji. Zapisami do sejfu
zarządza uruchomiony demon. Odrzucony zapis RPC nigdy nie przełącza się awaryjnie
na modyfikację jego plików.

Pomiń wartość, aby wprowadzić ją w terminalu bez wyświetlania znaków (echo), albo
przekaż ją z bezpiecznego źródła na standardowe wejście (stdin). Dane wejściowe są
ograniczone do 64 KiB; usuwany jest jeden końcowy znak LF lub CRLF. Puste wejście
oraz sprzeczne źródła (argument pozycyjny i `--stdin`) są odrzucane. Wartości
pozycyjne pozostają kompatybilne, ale generują ostrzeżenie, ponieważ historia powłoki
i argumenty procesów mogą je ujawnić. Polecenie `secret get` celowo wypisuje wartość;
używaj go wyłącznie wtedy, gdy takie wyjście jest zamierzone.

Przechowuj odwołania w konfiguracji projektu, na przykład
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Odwołania ograniczają,
która aplikacja otrzymuje daną wartość. Nie umieszczaj poświadczeń w plikach źródłowych,
pakietach frontendowych ani argumentach poleceń. Szyfrowanie w spoczynku nie zwalnia z
konieczności ochrony frazy hasłowej sejfu, kopii zapasowych stanu oraz konta hosta.

Zdalne wdrażanie przesyła rozwiązaną konfigurację oraz środowisko migracji przez kanał
SSH stdin narzędzia Xec, zamiast osadzać poświadczenia w argumentach poleceń.
Istniejąca dzierżawa wdrożeniowa nadal izoluje te operacje (fencing). Konfiguracja
węzła jest materializowana w prywatnych plikach (0600), dzięki czemu aplikacje mogą
uruchamiać się ponownie niezależnie od kontrolera; administrator danego hosta może ją
odczytać. Wyjście migracji przechodzi przez wspólny mechanizm maskowania diagnostycznego,
jednak aplikacje nadal muszą same unikać wypisywania wartości sekretów. Nieudane lub
przerwane migracje nie są automatycznie ponawiane: sprawdź ich rejestr (ledger), zanim
zdecydujesz o ponownym uruchomieniu.

## Wdrażanie {#deployment}

### Wdrażanie projektu — `omnitron deploy [project]` {#stack-deployment-and-rollback}

Polecenie `omnitron deploy [project]` wykonuje albo zapisany jednoetapowy potok
wdrożeniowy (sprawdzany względem `OMNITRON_DEPLOYMENT_TARGET` — zobacz
[Weryfikacja potwierdzenia wdrożenia](./releases.md#deployment-target)), albo natywne,
zweryfikowane zastąpienie niezmiennego wydania:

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

Możesz też wdrożyć lub cofnąć zbudowane wydanie bezpośrednio za pomocą
`omnitron stack start <project> <stack> --release <id>`. Powrót do wcześniejszego
wydania wykorzystuje ten sam zweryfikowany przepływ pracy z poprzednim identyfikatorem.
W przypadku lokalnego stosu zobacz [Przypinanie lokalnego stosu](./releases.md#pin-a-local-stack).

Polecenia `omnitron deploy app` i `omnitron rollback` pozostawiono jako celowo
odrzucane operacje: kończą się niezerowym kodem wyjścia bez modyfikowania aplikacji,
ponieważ ich dawna ścieżka dla pojedynczej aplikacji nie potrafiła ani zainstalować
żądanej wersji, ani przywrócić wcześniejszego artefaktu. Odpowiadające im mutacje RPC
również odrzucają żądanie przed wprowadzeniem jakichkolwiek zmian w bazie danych lub
procesach.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Buduje artefakt aplikacji bez jego wysyłania ani uruchamiania. Aby zbudować wydanie
wraz z commitami źródłowymi, manifestami i bramkami (gates), użyj `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Wyświetla adresy onion usług ukrytych Tor dla każdego kontenera Tor na tej
maszynie albo zawęża wynik do pojedynczego `[project]` i `[stack]`. Obsługuje
globalną flagę `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktura {#infrastructure}

Zarządzanie kontenerami infrastruktury (Postgres / Redis / MinIO /
niestandardowe) tworzonymi dla każdej aplikacji zgodnie z jej
`omnitronConfig.infrastructure`.

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron infra up` | Przygotowanie i uruchomienie wszystkich usług infrastruktury |
| `omnitron infra down` | Usunięcie kontenerów należących do bieżącej samodzielnej konfiguracji z zachowaniem ich wolumenów. Przestarzała opcja `--volumes` jest odrzucana. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspekcja tego hosta albo rozwiązanie zarejestrowanego stosu i wyświetlenie jego lokalnych kontenerów lub zdalnych obserwacji dla poszczególnych węzłów. [Odczyt inwentarza](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Podgląd logów jednej lub wszystkich usług infrastruktury |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwarcie powłoki PostgreSQL lokalnego stosu lub jednorazowe uruchomienie zapytania SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwarcie powłoki Redis lokalnego stosu lub wykonanie polecenia Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Z flagą `--stack`: przegląd (`--dry-run`), wykonanie (`--review` + `--request-id` po zatrzymaniu aplikacji z opcją `--keep-infrastructure`) lub inspekcja (`--status`) migracji za pośrednictwem zarejestrowanego właściciela stosu (`OmnitronProject`). Bez flagi `--stack` w samodzielnym ekosystemie: uruchomienie skryptów `pnpm run migrate` w przestrzeni roboczej w kolejności zależności. Zobacz [Migracje bazy danych](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Ponowne utworzenie własnych kontenerów z wykorzystaniem ich istniejących wolumenów. |

Bezpośrednie mutacje infrastruktury wymagają samodzielnej instalacji. W przypadku
projektów deklarujących nazwane stosy używaj cyklu życia projektu i stosu do
tworzenia lub usuwania kontenerów. Dołączony węzeł wymaga dopuszczenia (admission)
za pośrednictwem protokołu cyklu życia klastra. Bezpośrednie operacje na kontenerach
weryfikują własność i przed usunięciem używają zaobserwowanego Docker ID.

## Potoki (automatyzacja Xec) {#pipelines-xec-automation}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron pipeline check <file>` | Walidacja definicji JSON i jej grafu zależności w trybie offline |
| `omnitron pipeline list` | Wyświetlenie listy wszystkich potoków |
| `omnitron pipeline show <id>` | Inspekcja pojedynczej definicji i jej bieżącej rewizji |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Utworzenie definicji JSON albo zastąpienie jej zweryfikowanej rewizji bez nadpisywania współbieżnych zmian |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Trwały zapis stabilnego, zweryfikowanego żądania bez jego wykonywania |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Jednokrotne przejęcie i uruchomienie przygotowanego żądania |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Kontynuacja od zweryfikowanego punktu kontrolnego bez powtarzania ukończonych zadań |
| `omnitron pipeline reconcile <runId>` | Inspekcja zdalnych potwierdzeń uruchomienia bez zlecania nowych zadań |
| `omnitron pipeline run <id> [--params-file <file>]` | Odczyt bieżącej rewizji i przesłanie jej do wykonania |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Inspekcja kroków, prób, statusu, zachowanego wyjścia oraz opcjonalnej weryfikacji potwierdzenia powłoki (shell receipt) |
| `omnitron pipeline cancel <runId>` | Żądanie anulowania i oczekiwanie na zakończenie przypisanego wykonania |

Wszystkie metody RPC potoków wymagają uprawnienia `admin`. Parametry są danymi, a nie
podstawieniami w kodzie źródłowym. Nieudane, anulowane i przerwane uruchomienia
powodują niezerowy kod wyjścia polecenia statusu. Szczegóły dotyczące definicji,
limitów oraz zachowania podczas odzyskiwania znajdziesz w sekcji [Automatyzacja Xec](./automation.md).

## Kopie zapasowe {#backups}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron backup create [database]` | Tworzy kopię zapasową jednej bazy danych albo, bez podania argumentu, każdej lokalnie utworzonej bazy danych stosu |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Zapisuje bieżącą zawartość obiektową jednego zasobnika |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Zapisuje tożsamość onion jednego stosu |
| `omnitron backup full` | Przetwarza bazy danych stosu, zadeklarowane zasobniki MinIO, klucze Tor oraz stan demona na tym hoście |
| `omnitron backup list` | Wyświetla listę kopii zapasowych z ich identyfikatorem, stosem, celem i zasobnikiem |
| `omnitron backup restore <id>` | Przywraca dane do zapisanego źródła |
| `omnitron backup schedule <target> <cron>` | Planuje harmonogram dla jednej bazy danych, baz `all` lub przebiegu `full` |
| `omnitron backup schedules` | Pokazuje skonfigurowane harmonogramy, ich ostatni wynik i następne uruchomienie |
| `omnitron backup unschedule <target>` | Usuwa harmonogram |

Aby pominąć jedną lokalną bazę danych w cyklicznym przebiegu `all` lub `full`, skonfiguruj
[wykluczenie bazy danych z harmonogramu](./configuration.md#scheduled-database-exclusions)
u demona będącego właścicielem jej harmonogramu. Polecenie `omnitron backup schedules` wskazuje
bazy danych dostępne wyłącznie do ręcznego tworzenia kopii zapasowych. Jego wyjście JSON zawiera wczytane
`scheduledDatabaseExclusions` oraz `excludedDatabases` dla każdego przebiegu. Ręczne wywołanie
`omnitron backup create catalog/dev/cache` nadal tworzy kopię zapasową wybranej bazy danych.

W przypadku kopii zapasowych zasobów jawnie podawaj projekt i stos. Infrastruktura zachowana
na czas zatrzymania procesów zapisujących aplikacji pozostaje adresowalna. Demon weryfikuje
własność kontenera i korzysta z jego niezmiennego identyfikatora. Indeks archiwów zapisuje
projekt, stos oraz zasobnik; przywracanie odrzuca niedostępne źródło zamiast
wybierać inny stos. Starsze archiwa bez metadanych źródła wymagają dokładnie
jednego kwalifikującego się celu lokalnego. Starsze archiwa obiektowe odnoszą się do zasobnika `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Tworzenie i przywracanie wymaga uprawnień administratora. Klienci CLI oraz Console współdzielą
kontrakt Netron `OmnitronBackups`; metoda `createArtifactBackup` przyjmuje
`{ project, stack, kind: 'storage-objects', bucket }` lub
`{ project, stack, kind: 'tor-keys' }`.

Przebieg `full` raportuje każdy cel niezależnie, w tym niezadeklarowane spisy zasobników
oraz błędy. Obejmuje zasoby utworzone u odbierającego demona;
nie kontaktuje się automatycznie ze zdalnymi demonami. Spis zasobników MinIO pochodzi
z zadeklarowanego pola `buckets` stosu. Jawne tworzenie kopii artefaktu może wskazać inny
zasobnik w tej samej utworzonej usłudze.

Zawartość obiektów jest przesyłana strumieniowo przez współdzielony potok kopii zapasowych z ograniczoną współbieżnością.
Każda operacja posiada prywatny katalog poświadczeń; poświadczenia nie pojawiają się w
argumentach poleceń na hoście. Migawka jest publikowana dopiero po zakończeniu transferu i weryfikacji
archiwum. Zmiany na liście obiektów w trakcie kopiowania, nieobsługiwane nazwy obiektów oraz nazwy
kolidujące w przenośnym systemie plików powodują jawny błąd.

Takie archiwa obiektowe zachowują bieżące bajty, a nie historię wersji S3, polityki,
metadane obiektów czy tagi. Pełny przebieg nie jest atomową migawką obejmującą wiele usług.
Wstrzymaj procesy zapisujące, gdy wymagana jest spójność aplikacji. Przywracanie nadpisuje
zarchiwizowane klucze, pozostawia pozostałe klucze bez zmian i wymaga istniejącego zasobnika. Jeśli przywracanie
zostanie przerwane, uzgodnij stan miejsca docelowego przed wznowieniem procesów zapisujących.

Zrzuty baz danych korzystają z prywatnego pliku tymczasowego oraz jednego terminu granicznego dla lokalnego procesu,
kompresji, zapisu plików i publikacji. Domyślny limit czasu transferu bazy danych wynosi
30 minut na jeden zrzut lub przywrócenie. Skonfiguruj go na każdym demonie zgodnie z opisem w sekcji
[polityka kopii zapasowych baz danych](./configuration.md#database-backup-policy). Plik docelowy
jest tworzony na wyłączność; istniejący plik nigdy nie jest nadpisywany. Zawartość pliku oraz
katalog nadrzędny są synchronizowane przed potwierdzeniem pomyślnej publikacji. Jeśli publikacja
lub indeksowanie nie może zostać potwierdzone, kompletny plik docelowy zostaje zachowany, a błąd
wskazuje plik oraz niepewność stanu. Sprawdź tę ścieżkę i indeks kopii zapasowych przed
ponowieniem operacji.

Historyczne rekordy `.meta.json` są usuwane dopiero wtedy, gdy indeks SQLite trwale
potwierdzi tę samą tożsamość i metadane. Błąd bazy danych, sprzeczny rekord lub
niepowodzenie usunięcia pliku zachowują plik źródłowy do późniejszej ponownej próby. Chroni to indeks;
nie weryfikuje jednak, czy archiwum pozwala przywrócić dane aplikacji.

Nieudane żądania, częściowe zapisanie oraz pusty przebieg tworzenia kopii zwracają niezerowy kod
wyjścia CLI. Operacje przywracania i modyfikacji harmonogramów wymagają pozytywnego potwierdzenia.
Polecenia odczytu odróżniają brak danych diagnostycznych od pustego indeksu i nadal
pokazują nieobjęte stosy, gdy nie istnieją żadne kopie zapasowe ani harmonogramy. Wcześniejszy nieudany
zaplanowany przebieg pozostaje ostrzeżeniem w skądinąd pomyślnym zapytaniu o status.

Polecenie `omnitron backup schedules` wyświetla efektywny limit czasu transferu bazy danych wraz z
harmonogramami oraz ich ostatnimi wynikami; flaga `--json` zwraca te same dane diagnostyczne.
Przekroczenie limitu oznacza nieudaną operację, a nigdy udaną częściową kopię zapasową.
Przywracanie PostgreSQL ignoruje osobiste pliki startowe `psql` i zatrzymuje się na pierwszym błędzie
SQL. Ani błąd SQL, ani przekroczenie limitu czasu nie wycofuje instrukcji już zastosowanych w
bazie docelowej: przywracanie nie odbywa się w jednej transakcji. Pozostaw procesy zapisujące zatrzymane i
sprawdź cel, zanim zdecydujesz, czy powtórzyć przywracanie, czy odzyskać dane w inny sposób.

Zakończenie działania lokalnego klienta Docker nie dowodzi, że jego polecenie wewnątrz kontenera zostało
zatrzymane. Potok raportuje nierozstrzygnięte sprzątanie zamiast deklarować zakończenie.
Limit czasu bazy danych dotyczy każdego zrzutu lub przywrócenia PostgreSQL na tym demonie;
transfery S3 i archiwa Tor mają oddzielne limity. Nadpisania dla poszczególnych baz danych oraz
zweryfikowane kończenie procesów exec wewnątrz kontenera nie są zaimplementowane.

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

Polecenie `omnitron backup operations` wyświetla niezakończone próby tworzenia i przywracania kopii zapasowych. Z pełnym UUID
odczytuje tę próbę wraz z jej końcową historią. Inspekcja jest operacją tylko do odczytu.
Anulowanie i uzgadnianie wymagają uprawnień administratora oraz dokładnej rewizji,
która została sprawdzona. Nieaktualna rewizja kończy się błędem bez pobierania nowszej i
powtarzania akcji.

`reconcile` obserwuje to samo wykonanie; nigdy nie powtarza zrzutu ani przywracania.
`cancel` prosi właściciela o zatrzymanie tej próby i czeka na ograniczone czasowo potwierdzenie.
Pomyślne uzgodnienie może zwrócić **nieudaną** kopię zapasową: oznacza to potwierdzenie zatrzymania
jej wykonania, a nie utworzenie archiwum. Niezakończony lub nieznany
wynik zwraca niezerowy kod wyjścia i kod `BACKUP_OUTCOME_UNCONFIRMED` wraz z pełnym
potwierdzeniem w błędzie JSON. Nieprzejrzana próba zachowuje swoją rezerwację zasobu. Żadne z tych poleceń nie promuje
niekompletnego archiwum ani nie wymyśla identyfikatora kontenera, gdy jego utworzenie nie zostało potwierdzone.

W backendzie zbudowanym z rewizji `982499fb` przekroczony limit czasu transferu bazy danych ma
kod `BACKUP_DEADLINE_EXCEEDED`. Odczytaj pole `state` przed podjęciem działania. Potwierdzenie w stanie
`failed` dowodzi zakończenia wykonania. Potwierdzenie w stanie `unknown` oznacza, że limit czasu
upłynął, a wykonanie nadal wymaga uzgodnienia. UUID operacji łączy
potwierdzenie z diagnostyką demona zawierającą fazę transferu oraz rozmiar
archiwum w bajtach. W starszych kompilacjach sprawdź odpowiadający zaplanowany przebieg lub błąd demona,
gdy potwierdzenie zgłasza wyłącznie `BACKUP_FAILED`.

### Przegląd kopii zapasowej o nieznanym statusie {#backup-unknown-review}

**Dostępne od wersji Omnitron 0.4.13.** Gdy uzgadnianie wykonawcy nie pozwala ustalić
wyniku kopii zapasowej bazy danych, administrator może użyć polecenia `omnitron backup acknowledge`,
aby zezwolić na wykonanie nowej kopii bez twierdzenia, że poprzednia powiodła się, nie powiodła lub została zatrzymana:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Polecenie zapisuje uwierzytelnionego aktora, powód, znacznik czasu oraz przejrzaną
rewizję w oryginalnym potwierdzeniu. Jego stan pozostaje `unknown`; nie ma
dowodu ukończenia ani zweryfikowanego archiwum. Istniejące archiwa oraz nierozstrzygnięte pliki
tymczasowe pozostają nienaruszone. Stary identyfikator operacji nie może zostać uruchomiony ponownie. **Nowy** identyfikator kopii zapasowej może
zarezerwować bazę danych, podczas gdy przywracanie oraz inne operacje oddziałujące na ten zasób pozostają zablokowane,
dopóki natywne uzgodnienie nie potwierdzi, że stare wykonanie zostało zatrzymane lub nie istnieje.
Kontroler odrzuca przegląd, dopóki nadal jest właścicielem próby lub przygotowuje
przekazanie środowiska uruchomieniowego. Polecenie `backup operations` nadal wyświetla przejrzane próby o nieznanym statusie.

Zerowy kod wyjścia potwierdza wyłącznie, że przegląd został zatwierdzony. Po przerwanej
odpowiedzi sprawdź oryginalne potwierdzenie zamiast powtarzać decyzję z
nowszą rewizją. Anulowanie oraz uzgadnianie zachowują własne sprawdzenia wyników.

W przypadku kontrolera starszego niż ten interfejs RPC flaga `--offline` korzysta z tego samego dziennika operacji.
Wymaga ona zatrzymania wszystkich zarządzanych usług w ramach standardowego cyklu życia,
czystego zamknięcia zapisanego właściciela wraz z natywnym dowodem stanu procesu oraz wybranego środowiska uruchomieniowego
obsługującego przegląd kopii zapasowych. Polecenie **nie** zatrzymuje usług samodzielnie. Przygotuj
okno serwisowe oraz plan wycofania przed użyciem tej ścieżki; standardowe polecenie online
nie wymaga wyłączania usług na obsługującym je kontrolerze.

Po zapisaniu przeglądu wybór środowiska uruchomieniowego, wymiana backendu oraz odzyskiwanie
odrzucają kontroler, który nie potrafi zachować jego historii i ograniczenia przywracania.
Wycofanie zmian musi zachować kompatybilny backend, nawet jeśli wydania aplikacji lub
właściciel wykonania powrócą do poprzednich wersji. Jest to decyzja dotycząca dopuszczenia,
a nie naprawa brakującego potwierdzenia wykonania.

Harmonogramy utrzymują się po restarcie demona; nie uruchamiają się jednak, gdy demon jest wyłączony.
Aktywne tworzenie kopii, przywracanie oraz zaplanowana retencja blokują przekazanie backendu. Przygotowanie
wstrzymuje przyjmowanie zadań z harmonogramu, a przerwane przekazanie ponownie uzbraja zapisane harmonogramy.

Omnitron 0.4.9 obejmuje również ochroną (fencing) jawne operacje
`OmnitronBackups.deleteBackup`. Usuwanie archiwów jest asynchroniczne, więc kasowanie dużych plików nie zatrzymuje
wywołań RPC ani sygnałów żywotności (heartbeat). Przywracanie i usuwanie jednego archiwum są serializowane; niezależne
archiwa pozostają niezależne. Usunięcie jest potwierdzane dopiero po usunięciu jego plików oraz
wpisu w indeksie. W przypadku błędu sprawdź zgłoszony identyfikator przed ponowieniem próby:
pliki mogą już nie istnieć, podczas gdy indeks zachowuje stan niedokończonego sprzątania.
Wyświetlanie listy nigdy nie kończy takiego usuwania niejawnie.

## Kubernetes {#kubernetes}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Wyświetla listę podów Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Skaluje wdrożenie (deployment) |

## Węzły (maszyny infrastruktury) {#nodes-infrastructure-machines}

Rejestruj maszyny fizyczne / wirtualne na potrzeby operacji na flocie oraz
zdalnych wdrożeń. Różnią się od `remote daemons` — węzły to cele SSH,
na których daemon może działać, ale nie musi.

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron node list` (alias `ls`) | Zarejestrowane węzły i ostatnio zaobserwowana łączność. `--json` zwraca pełne identyfikatory w `data.nodes`. |
| `omnitron node add ...` | Zarejestruj węzeł (zobacz flagi poniżej) |
| `omnitron node update <id> ...` | Zaktualizuj węzeł |
| `omnitron node remove <id>` (alias `rm`) | Usuń węzeł |
| `omnitron node check [id]` | Sprawdzenie łączności (dla wszystkich węzłów, jeśli pominięto) |
| `omnitron node ssh-keys` | Wyświetl dostępne klucze SSH z `~/.ssh/` |
| `omnitron node reconcile <node>` | Sprawdź historyczne niezweryfikowane metryki; tylko dla administratora |
| `omnitron node alert-drill <node> [--reconnect]` | Zakolejkuj i zweryfikuj [oznaczony incydent testowy](./observability.md#alert-drill) z jednego przyłączonego workera. Wymaga uprawnień administratora. |

Do automatyzacji operacji na flocie użyj `omnitron --json node list`. Każdy węzeł zawiera pełny identyfikator, punkty końcowe, środowisko uruchomieniowe, tagi oraz najnowszy status. Status o wartości null oznacza, że kontroler nie ma jeszcze żadnej obserwacji. To samo polecenie działa również ze starszymi kontrolerami.

Narzędzia przeglądarkowe i CLI interpretujące surowe wyniki sprawdzania węzłów
mogą importować `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` oraz typy
`OmnitronCheck` / `OmnitronFinding` z `@omnitron-dev/omnitron/node-check`. Każda
obserwacja jest klasyfikowana jako `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
dzięki czemu przekroczenia limitu czasu SSH lub zniekształcone dane wyjściowe
nigdy nie są błędnie odczytywane jako `not-installed` ani `not-running`.

W przypadku uwierzytelniania kluczem SSH rejestr węzłów przechowuje odwołanie do pliku lub zaszyfrowany klucz prywatny. Podczas odczytu lub edycji węzła dla klucza osadzonego wyświetlana jest opcja **Zachowaj zapisany klucz**. Zmiana hosta, portu lub konta SSH węzła wymaga jawnego wyboru poświadczeń. Istniejące klucze osadzone są przenoszone do sejfu podczas uruchamiania. Jeśli sejf jest niedostępny, oryginalne poświadczenie zostaje zachowane na potrzeby odzyskiwania, a kontroler zgłasza oczekującą migrację.

Polecenie `node reconcile` działa w trybie tylko do odczytu, chyba że podano flagę
`--restore`. Porównuje zachowane próbki źródłowe z bazą PostgreSQL na podstawie
oryginalnego znacznika czasu, wartości i znormalizowanych etykiet. Pasujące próbki są
wykorzystywane ponownie; brakujące zostają odtworzone w ramach trwałej transakcji
magazynu danych Titan. Źródło akceptuje dowód dopiero po zatwierdzeniu tej transakcji.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

Flaga `--pages` przyjmuje domyślnie wartość `1` i dopuszcza zakres `1..2000`; strona
zawiera maksymalnie 256 wpisów i 2 MiB. Wyjście JSON zawiera liczniki, nierozwiązane
wiersze źródłowe oraz obiekt `continuation`. Wznów przetwarzanie od pól `after`,
`through` i `epoch` tego obiektu, używając flag `--after`, `--through` oraz
`--epoch`. Po nieudanym potwierdzeniu ponów operację z tym samym kursorem.
Powtórzenie ukończonej naprawy nie tworzy nowych próbek.

Źródło musi obsługiwać protokół uzgadniania. Starszy węzeł bez niezweryfikowanych
wpisów odpowiada jako operacja pusta (no-op). W przypadku starszego węzła z lukami
przygotuj zgodną aktualizację lub przejrzanego workera serwisowego; polecenie nie
wykonuje po cichu kodu przez SSH. Zobacz [uzgadnianie danych historycznych](./cluster.md#reconcile-historical-metric-receipts).

### Flagi polecenia `omnitron node add` {#omnitron-node-add-flags}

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

W przypadku `--ssh-secret-stdin` interaktywny terminal wyświetla zamaskowany monit:
klawisz **Enter** wysyła hasło lub frazę zabezpieczającą klucz, a **Ctrl+C** anuluje
operację bez zmiany węzła. Potok jest odczytywany do znaku EOF; pojedynczy końcowy
znak LF/CRLF jest usuwany, natomiast spacje pozostają zachowane. Rozmiar danych
wejściowych jest ograniczony do 64 KiB. Sekrety nigdy nie są przekazywane jako
argumenty wiersza poleceń.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

W poleceniu `node update` sekret dotyczy zarejestrowanej metody uwierzytelniania węzła,
chyba że flaga `--ssh-auth` jawnie ją zmienia. Dzięki temu istniejący węzeł uwierzytelniany
kluczem może otrzymać frazę zabezpieczającą klucz bez konieczności powtarzania `--ssh-auth key`.

## Aplikacja webowa (interfejs Console) {#webapp-console-ui}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron webapp build` | Zbuduj pakiet React + Vite |
| `omnitron webapp start [-f]` | Uruchom Console i włącz autostart; `-f, --force` jawnie zastępuje kontener należący do tej instancji |
| `omnitron webapp stop` | Zatrzymaj Console tej instancji i wyłącz autostart |
| `omnitron webapp status` | Odczytaj stan kontenera i opublikowany adres |
| `omnitron webapp open` | Otwórz Console, uruchamiając ją tymczasowo w razie potrzeby bez zmiany autostartu |

Omnitron 0.4.13 udostępnia jeden cykl życia Console dla CLI i daemona. Uruchamianie
korzysta z lokalnego gniazda administratora działającego daemona oraz z jego
skonfigurowanych portów i polityki publikacji. Polecenia status i stop sprawdzają
Dockera niezależnie, więc awaria backendu nie uniemożliwia zatrzymania jego Console.
Aktywna, przejrzana aktualizacja środowiska uruchomieniowego rezerwuje zmiany w Console
do momentu, aż jej potwierdzenie osiągnie stan końcowy. Te lokalne operacje cyklu
życia wykorzystują natywne blokowanie systemowe macOS/Linux.

Wszystkie pięć poleceń obsługuje globalną flagę `--json`. Wynik budowania zawiera
`distPath` oraz `durationMs`; wyjście podprocesu budowania jest przechwytywane.
Polecenie start zwraca zaobserwowane wartości `running`, `healthy`, `port`, `url`
i `autoStart`, a polecenie stop zwraca `stopped` i `autoStart`. Wartość null pola
`autoStart` oznacza, że nie istniała zapisana konfiguracja daemona do zaktualizowania.
Polecenie open czeka na systemowy mechanizm uruchamiania przeglądarki i zwraca
`browserOpened` oraz informację, czy najpierw uruchomiono Console.

Błędy cyklu życia rozróżniają `outcome: "not-started"` (na przykład gdy brakuje
daemona), `"unknown"` (operacja na kontenerze nie powiodła się i mogła
wprowadzić częściowe zmiany) oraz `"applied"` (akcja na Console zakończyła się,
ale kolejny krok, taki jak otwarcie przeglądarki systemowej, nie powiódł się).
Wynik oznaczony jako zastosowany nie oznacza wycofania zmian. Przed ponowieniem
próby sprawdź `omnitron --json webapp status`.


## Baza wiedzy (MCP) {#knowledge-base-mcp}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron kb mcp` | Uruchom serwer MCP stdio dla asystentów AI |
| `omnitron kb index [--full] [--watch]` | Ponownie zaindeksuj bazę wiedzy |
| `omnitron kb status` | Stan zdrowia i statystyki indeksu bazy wiedzy |
| `omnitron kb query <question>` | Przetestuj zapytanie do bazy wiedzy |

## Kody wyjścia {#exit-codes}

| Kod | Znaczenie |
| --- | --------- |
| `0` | Sukces |
| `1` | Błąd ogólny (błąd RPC, błąd konfiguracji, nieudana bramka lub blokada) |
| `2` | Daemon nieosiągalny, `JSON_OUTPUT_UNSUPPORTED`, niezgodność sumy kontrolnej `migrate verify` lub niekompletne dowody z `stack diagnose` / `release status` |
| `3` | Nieudana autoryzacja |
| `130` | Przerwano przez `Ctrl+C` (`SIGINT`) |

W połączeniu z wyjściem `--json` wystarcza to do sterowania dowolnym potokiem CI
lub potokiem agenta.

## Wskazówki {#tips}

- **`omnitron --json status | jq ...`** — przekaż wyjście do jq, aby wykonać
  dowolne sprawdzenie w skrypcie.
- **`omnitron logs my-app -f --grep error`** — zawęź śledzenie logów do
  kluczowego wzorca.
- **`omnitron exec my-app users findById '"u_42"'`** — zwróć uwagę na ciąg JSON
  ujęty w cudzysłów jako argument.
- **`omnitron status` przed `up`** — sprawdzenie, co już działa, zapobiega
  przypadkowemu podwójnemu uruchomieniu.
- **`omnitron --json`** w przepływach pracy agentów — nigdy nie parsuj
  sformatowanego wyjścia; nie jest ono stabilne.

## Wydania {#releases}

Polecenie `omnitron release` buduje i weryfikuje artefakty z commitów projektu oraz
środowiska uruchomieniowego. Zobacz [Wydania i weryfikacja](./releases.md), aby
poznać polecenia budowania, atestacji, transferu do repozytorium artefaktów oraz
retencji.

Użyj polecenia `omnitron release status <project>`, aby sprawdzić bieżące stany
stosów, osiągalność węzłów oraz liczbę aplikacji w zestawieniu z najnowszymi
zapisanymi wdrożeniami.
Flaga `--json` zawiera te same dane potwierdzające. Kod wyjścia `2` sygnalizuje
niekompletną odpowiedź, w tym niezgłoszoną tożsamość bieżącego wydania; nie należy
go traktować jako „nic nie zostało wdrożone”. Polecenia `release list` i `show`
opisują artefakty kontrolera oraz historię audytu, a nie potwierdzenie, że te
artefakty aktualnie działają.

Polecenie `omnitron release status <project> --inspect-installed` dodaje jawną
inspekcję tylko do odczytu zachowanych archiwów, programu startowego (bootstrap)
oraz zgłoszonej kompilacji frameworka dla każdego stosu. Nie restartuje aplikacji
ani nie zmienia dowodów ich uruchomienia. Suma SHA-256 i rozmiar archiwum
w bajtach identyfikują każde pasujące wydanie w katalogu; modyfikacje, niejednoznaczne
dopasowania i niedostępne backendy węzłów pozostają widoczne. Wyjście JSON umieszcza
te wyniki w polu `installed`, oddzielnie od zweryfikowanych potwierdzeń uruchomienia
i historii audytu. Pasujący bootstrap stanowi jedynie częściową weryfikację, a nie
dowód na poprawność całego zainstalowanego lub załadowanego kodu. Operacja jest
dostępna dla użytkowników z rolą przeglądającego i ograniczona limitami węzłów,
archiwów oraz czasu.

## Dodatkowe polecenia operacyjne {#additional-operational-commands}

| Polecenie | Zachowanie i ważne opcje |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uruchamia narzędzie kont projektu na zdalnym stosie. `--username` tworzy konto i zapisuje wygenerowane hasło w sejfie; `--show` i `--census` służą do jego inspekcji. `--remove` wymaga identyfikatora konta. Projekt dostarcza własny model ról i implementację narzędzia. |
| `omnitron stack maintenance <project> <stack> [action]` | Domyślnie odczytuje blokadę serwisową bramy. `on --minutes 15` ustawia blokadę ograniczoną czasowo; `off` ją zwalnia. |
| `omnitron remote restart <alias> <app>` | Restartuje wskazaną aplikację na zdalnym demonie dodanym do rejestru. |
| `omnitron fleet rollout import <runtimes...>` | Przyjmuje zapieczętowane kompilacje dla systemu Linux na koncie kontrolera. Identyczne importy ponownie wykorzystują niezmienny wpis w katalogu. |
| `omnitron fleet rollout builds` | Wyświetla listę commitów, architektur, wersji Node i skrótów w katalogu. Obsługuje `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Zapisuje partię i uruchamia kwalifikację. `--stage` dystrybuuje pasujące kompilacje z katalogu. `--apply` wysyła plan po zakwalifikowaniu każdego węzła. `--wait` śledzi przebieg kwalifikacji lub aktywacji. Użyj `--request-id <uuid>`, aby wysłać żądanie idempotentnie. |
| `omnitron fleet rollout apply <id>` | Uruchamia zweryfikowaną, zarządzaną aktualizację backendu w zaplanowanej kolejności. |
| `omnitron fleet rollout status [id]` | Odczytuje zapisany plan oraz wynik każdego serwera. Użyj `--wait`, aby śledzić postęp. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Weryfikuje niepewny wynik na podstawie aktualnych dowodów z węzła (użyj `--superseded-by` podczas uzgadniania względem nowszego zapieczętowanego commita). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Zachowuje niezmienne pule zasobów statycznych między kolejnymi wydaniami na zdalnym węźle lub lokalnie (`--local`). Zobacz [Niezmienne pule zasobów statycznych](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokalny przepływ pracy kustosza oparty na gnieździe Uniksa do dwustronnego zatwierdzania starszych powiązań infrastruktury za pomocą Ed25519 + X25519. Zobacz [Zachowane powiązania infrastruktury](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Sprawdza lokalnie zainstalowane narzędzia CLI dostawców Agent Studio oraz gotowość adapterów. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Łączy lokalny adapter subskrypcji z przestrzenią roboczą projektu lub pokojem planowania. Zobacz [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Buduje i instaluje Omnitron na węzłach dodanych do rejestru. Zacznij od `--dry-run`; `--keep` określa liczbę zachowywanych wersji. Nieczyste drzewo robocze wymaga opcji `--allow-dirty`. |
| `omnitron secret generate <key>` | Generuje sekret w sejfie bez wypisywania jego wartości. `--bytes` przyjmuje wartości 16–1024 (domyślnie 32); `--encoding` przyjmuje base64, base64url lub hex. |
| `omnitron secret copy <from> <to>` | Kopiuje wartość między kluczami w sejfie bez jej wypisywania. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generuje powiązaną parę: hasło RPC oraz wartość uwierzytelniania dla bitcoind. Wymaga `--user-key` i `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Sprawdza usługi zdalnego hosta bez ich modyfikowania. Opcjonalne powtarzalne selektory: `--unit`, `--path`, `--snap`, `--config`. Klucze konfiguracyjne poświadczeń są odrzucane. |
| `omnitron audit` | Wyświetla zmiany w płaszczyźnie sterowania od najnowszych. Filtruj za pomocą `--action`, `--resource`, `--actor` oraz `--before`. Kolejną stronę pobieraj za pomocą `--before-id <entry-id>`; nie łącz obu opcji kursora. `--limit` przyjmuje wartości 1–500 (domyślnie 50). |

Tryby czyszczenia kont należą do narzędzia projektu: `--leftovers` wykonuje
inwentaryzację, `--leftovers rehearse` podgląda usuwanie w wycofywanych transakcjach,
a `--leftovers apply` zleca zatwierdzone usunięcie. Przed zastosowaniem czyszczenia
sprawdź wynik inwentaryzacji i politykę projektu.

Potwierdzenia planów floty udostępniają pole `backupOperations` dla każdego celu.
CLI i Console pokazują identyfikatory, rewizje i zasoby tych operacji przed
zastosowaniem planu. Ukończone archiwa pozostają dostępne. Zakończona próba nie
wymaga anulowania; zmienione lub nowe aktywne próby wymagają ponownego przeglądu.
Automatyczne wycofywanie nie ma uprawnień do anulowania kopii zapasowych
rozpoczętych po utworzeniu planu.

## Odzyskiwanie floty i ingress hosta {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` zleca wybranemu węzłowi odzyskanie
aktywacji pakietu na podstawie jej potwierdzenia. Używaj potwierdzenia
wygenerowanego przez odpowiednią operację; odzyskiwanie nie jest nowym wydaniem
ani poleceniem do wdrażania dowolnych plików.

`omnitron infra ingress` zarządza ingressem należącym do hosta niezależnie od
stosów aplikacji. Operacje oparte na manifeście używają `expectedGeneration` do
sprawdzania compare-and-swap, dzięki czemu nieaktualny plan nie może nadpisać
nowszego stanu właściciela:

- `omnitron --json infra ingress configure <host.json>` — jednorazowa, niezmienna konfiguracja proxy hosta
- `omnitron --json infra ingress status` — odczyt skonfigurowanych i zaobserwowanych generacji, `ownerRevisions` oraz `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — kontrola dopuszczenia tylko do odczytu (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — niezmienny staging oraz rzeczywiste `nginx -t` (`nativeConfigValidated: true`, zwraca `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — atomowa publikacja dowiązania symbolicznego i potwierdzenie przez loopback (obsługuje `preparedOwnerRevision` oraz początkowe przejęcie starszej konfiguracji `takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — usunięcie jednego właściciela `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — wycofanie jednego właściciela przy użyciu `fromGeneration`, `expectedGeneration` oraz `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — wycofanie początkowego przekazania starszego originu o numerze sekwencji 1 przed dołączeniem kolejnego najemcy
- `omnitron --json infra ingress recover` — uzgodnienie przerwanej publikacji lub dziennika przejęcia

Zobacz [Publiczny ingress zarządzany przez host](./infrastructure.md#host-owned-public-ingress), aby zapoznać się ze schematami manifestów i wymaganiami wstępnymi przejęcia.

W przypadku kontrolowanego okna serwisowego zachowaj domeny właściciela, TLS
oraz zarezerwowane porty i użyj `[{ "path": "/", "deny": 503 }]` w lokalizacjach
każdej trasy. Zweryfikuj i zastosuj konfigurację przed zmianą usług lub
statycznych punktów montowania właściciela. HTTPS zwraca `503`, `Retry-After: 60`
oraz `Cache-Control: no-store`; pozostali właściciele zachowują swoje trasy.
Zachowaj poprzednią generację oraz rewizję właściciela z okna serwisowego na
potrzeby `infra ingress restore`. Przywróć ruch dopiero po przejściu prywatnych
testów gotowości. Przywrócenie ingressu zmienia routing, a nie procesy czy dane
aplikacji. Tryb serwisowy utrzymuje się mimo restartów demona aż do jawnej
publikacji lub przywrócenia.

## Dostęp do Console i interaktywny SSH {#console-access-and-interactive-ssh}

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

Zobacz [Dostęp do Console](./access.md), aby poznać sposób wprowadzania haseł, stronicowanie kont i atomowe zmiany ról. Zobacz [Przestrzeń robocza SSH](./terminal.md), aby dowiedzieć się więcej o niezależnie weryfikowanych przypięciach hosta (host pins), własności sesji i rozłączaniu przez `Ctrl+]`.

| Polecenie | Wynik |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Podpisuje zweryfikowaną rejestrację na hoście uruchomieniowym działającym offline. Podaj `--key-file` i `--output`, aby zapisać publiczną podpisaną rejestrację. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Efektywne uprawnienia RPC z działającego demona |
| `omnitron access users` | Bezpieczny katalog kont z kursorem kontynuacji |
| `omnitron access create` | Tworzy konto z hasłem odczytanym z ukrytego monitu lub ze standardowego wejścia (stdin) |
| `omnitron access role` | Zmiana roli w trybie compare-and-swap oraz unieważnienie sesji |
| `omnitron access revoke` | Unieważnia sesje konta |
| `omnitron node ssh-key` | Sprawdza lub jawnie dodaje odcisk klucza hosta do zaufanych |
| `omnitron node ssh` | Interaktywna powłoka przez Xec |
| `omnitron terminal list` | Wyświetla listę sesji należących do wywołującego |
| `omnitron terminal close` | Zamyka własną sesję terminala |

## Przestrzeń robocza plików {#file-workspace}

`omnitron files` współdzieli audytowaną usługę plików Console. Dostępne polecenia obejmują `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` oraz `upload-abort`. Wszystkie obsługują `--json`; sprawdzane mutacje wykorzystują zaobserwowaną wartość `--version`. Dla pojedynczego katalogu polecenie `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` jawnie wybiera plik archiwum albo odtworzony folder; `archive-formats --node <source> --to-node <destination>` sonduje parę węzłów. Zobacz [Przestrzeń robocza plików](./files.md), aby poznać flagi, przykłady, zasady własności, limity i odzyskiwanie.

Dane JSON poleceń zatrzymania i statusu stosu zawierają trwałe pole `stopOperation`
z potwierdzeniem dla każdego węzła. Utracona odpowiedź oznacza brak potwierdzenia,
a CLI kończy działanie błędem, dopóki każdy wymagany węzeł nie potwierdzi
zatrzymania. Zobacz dokumentację [potwierdzonych zatrzymań stosu](./projects.md#confirmed-stack-stops),
aby poznać szczegóły ponawiania prób, istniejących powiązań alokacji oraz wymagań
wstępnych aktualizacji.

## Zobacz także {#see-also}

- [Architektura](./architecture.md) — za co odpowiada każdy komponent
- [Demon](./daemon.md) — co faktycznie robią `up` / `down`
- [Dokumentacja usług](./services-reference.md) — warstwa RPC, do której kierowane jest
  każde polecenie CLI
- [Console](./console.md) — odpowiednik graficzny (GUI)
