---
sidebar_position: 3
id: "pl/omnitron/cli"
slug: "/pl/docs/omnitron/cli"
title: "Dokumentacja CLI"
description: "Wyszukuj polecenia według zadania, sprawdzaj zakres autoryzacji przeglądu i znajdź odpowiedni przewodnik operatora."
locale: "pl"
canonicalId: "omnitron/cli"
canonicalSha256: "3c996c27c565c637"
---

# Dokumentacja CLI {#cli-reference}

`omnitron <command>` to pojedynczy plik binarny. Polecenia zarządzające używają Netron RPC
przez `~/.omnitron/daemon.sock`. Lokalne polecenia budowania, konfiguracji oraz migracji
wykonują się w procesie CLI; migracje aplikacji mogą działać bez
uruchomionego demona.

Użyj `omnitron <group> <command> --help`, aby sprawdzić opcje w swojej instalacji. Ta strona odpowiada [rewizji źródłowej w indeksie API](../reference/api-index.mdx). Niektóre polecenia wymagają nowszego kontrolera niż ten dostępny w opublikowanym pakiecie.

## Sprawdzanie działającego węzła {#check-a-running-node}

Zacznij od sprawdzeń tylko do odczytu. Zastąp `edge` nazwą z listy.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Czego chcesz się dowiedzieć | Gdzie szukać |
| --- | --- |
| Który kod wysłał żądanie? | Wersja CLI należy do maszyny uruchamiającej polecenie, nawet w przypadku żądania zdalnego. |
| Czy zaktualizował się cały węzeł? | Porównaj pakiet i commit Git w każdym wierszu backendu, właściciela i strażnika. Przekazanie backendu może pozostawić pozostałe role na wcześniejszej kompilacji. |
| Czy obserwacja jest świeża? | Przed interpretacją stanu procesu sprawdź **Owner RPC**, wiek obserwacji oraz epokę właściciela. |
| Dlaczego działająca aplikacja nie ma PID? | Grupa może zawierać kilka procesów. Rozszerz okno terminala i odczytaj wcięte wiersze procesów, aby sprawdzić ich nazwy, stany i numery PID. Myślnik oznacza, że dla danego wiersza nie podano PID. |
| Czy aplikacja jest gotowa do obsługi żądań? | Użyj `omnitron stack status <project> <stack>`, aby potwierdzić kondycję i wydanie. Proces działający online może wciąż oczekiwać na zależność. |

Starsze węzły równorzędne mogą pomijać wersję lub procesy potomne. Traktuj `not reported` jako brak dowodu. Na potrzeby automatyzacji wywołaj `omnitron --json remote status edge` i sprawdź zwrócone role oraz generacje aplikacji.

## Inspekcja pojedynczego stosu {#inspect-one-stack}

Wybierz pytanie i wpisz nazwy z `omnitron stack list`. Ten
kreator formatuje wyłącznie polecenia tylko do odczytu. Nazwy pozostają w Twojej przeglądarce.
Uruchom wynikowe polecenie samodzielnie wobec docelowego kontrolera.

<StackInspection hydrate="visible" locale="pl" />

Na przykład zacznij od migawki, a następnie poczekaj na dwie zdrowe obserwacje
tych samych procesów. Zmień `reports` i `dev` na swój projekt i stos.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Dlaczego czekać dwa razy?** Pomiędzy obserwacjami może uruchomić się proces zastępczy.
CLI sprawdza generację, PID i liczbę restartów każdego procesu wraz z
dowodami wydania, uruchomienia i infrastruktury. Zmiana tożsamości
rozpoczyna nową parę obserwacji. Przekroczenie limitu czasu pozostawia stos nienaruszony.

Jeśli brakuje wymagania wstępnego, [sprawdź planowane zmiany](#stack-management)
przed podjęciem decyzji o uruchomieniu. W przypadku transferu zdalnego porównaj operację
z [zapisem wdrożenia](#trace-a-deployment). Możesz także
[sprawdzić ten sam zakres w Console](./console.md#workspace-and-stack-scope).

## Opcje globalne {#global-options}

| Opcja / Zmienna środowiskowa              | Działanie                                              |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON do odczytu maszynowego; wyłącza animacje i stylowanie |
| `--version`                               | Wyświetla wersję CLI                                   |
| `--help`                                  | Pomoc dla konkretnego polecenia                        |

Polecenia obsługujące `--json` zwracają jeden wynik `{ "ok": true, "data": ... }`
na stdout; błędy używają `{ "ok": false, "error": ... }` na stderr. Wyjście maszynowe
stanowi jawny kontrakt akcji. Nieobsługiwane polecenia odrzucają tę flagę **przed
załadowaniem lub wykonaniem swojej akcji**, z kodem wyjścia `2`, kodem
`JSON_OUTPUT_UNSUPPORTED` i `outcome: "not-started"`; nie wykonują
operacji, aby dopiero potem zgłosić błąd wyjścia. Dotyczy to również
`OMNITRON_OUTPUT=json`, poleceń zagnieżdżonych oraz aliasów.

Zadeklarowane polecenie JSON, które kończy działanie bez wyniku, zgłasza
`JSON_OUTPUT_CONTRACT_VIOLATION` oraz `outcome: "unknown"`. Jego operacja mogła się
zakończyć: przed ponowną próbą sprawdź stan. Polecenia o skończonym czasie wykonania walidują swoje wyjście
i opróżniają stdout oraz stderr przed zakończeniem, dzięki czemu duże eksporty logów pozostają kompletne
po przekierowaniu potokiem do innego procesu. Sprawdzaj zarówno wynik JSON, jak i kod wyjścia.

## Indeks poleceń {#command-index}

| Grupa | Polecenia |
| ----- | -------- |
| **Cykl życia demona** | `up`, `down`, `ping`, `kill` |
| **Instalacja i wymiana backendu** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Kompilacje kontrolera** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Dopuszczenie wydania** | `stack check-release <project> <stack> <id>` |
| **SDK deweloperskie** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projekt** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topologia** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stos** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **Cykl życia aplikacji** | `start`, `stop`, `restart`, `reload` |
| **Informacje** | `list` (alias `ls`), `status`, `config`, `init` |
| **Monitorowanie** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Skalowanie** | `scale` |
| **Diagnostyka** | `doctor`, `inspect`, `exec`, `env` |
| **Schemat bazy danych** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Zdalne** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, [dostarczanie systemu Linux](./cluster.md#linux-system-delivery), [przygotowanie bramy](./releases.md#prepare-gateway) |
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
rozruchowych w prywatnej bazie SQLite bez uruchamiania aplikacji. Wymaga uprawnień administratora,
korzysta z ograniczonych oddzielnych procesów odczytujących i zwraca błędy dla poszczególnych aplikacji,
zachowując ostatnie poprawne metadane. Odczyty grafu pozostają dostępne dla przeglądających.
Odświeżaj po przebudowaniu aplikacji lub zależności; sprawdzaj czasy źródła i przechwycenia oraz
ostrzeżenia o pokryciu za pomocą `project topology` lub `topology show`.

Użyj `omnitron topology refresh <project> <stack> --release <id>`, aby odczytać
deklaracje przygotowanego kandydata dla lokalnego stosu o niezależnym właścicielu.
Administrator może je przechwycić, gdy poprzednie wydanie nadal działa. Zobacz
[przygotowanie wydania lokalnego](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` odczytuje skonfigurowane, docelowe oraz zaobserwowane
rozmieszczenie. `export` zapisuje przenośny JSON; `draft <project> <stack> <file>` zapisuje
szkic chroniony rewizją; `plan` go waliduje; `apply <project> <stack> <plan-id>`
akceptuje ten cel. Akceptacja nie zmienia konfiguracji wykonywalnej ani nie uruchamia
migracji. Zobacz [przegląd topologii, uprawnienia i limity](./topology.md).

## Migracje bazy danych {#database-migrations}

`omnitron migrate [status|verify|up|down]` domyślnie używa pliku `omnitron.migrations.ts`.
`--config` wybiera konfigurację; `--daemon` jawnie wybiera bazę danych
demona. `up --dry-run` wyświetla podgląd, `up --to NAME` wybiera prefiks, a
`down --steps N` wycofuje sufiks. `verify` kończy działanie z kodem 2, gdy integralność jest
nieznana lub niezgodna. Bezpośrednie użycie `up` i `down` wymaga instalacji autonomicznej. W przypadku zmiany schematu kontrolera klastrowego użyj zatwierdzonego przepływu pracy schematu backendu. Zobacz [konfiguracja i odzyskiwanie migracji](./migrations.md).

## Wymiana backendu {#backend-replacement}

`backend status --json` informuje, czy uruchomiony demon obsługuje wykonywanie rezydentne. `backend upgrade <sealed-dist> --check` waliduje kandydata oraz artefakt wycofania. Bez flagi `--check` wymienia wyłącznie backend działający w trybie rezydentnym. `backend abort <checkpoint>` anuluje przygotowanie przed wycofaniem poprzednika; `backend recover <checkpoint>` odmawia wywłaszczenia niepowiązanego działającego backendu, ale może uzgodnić zweryfikowanego następcę, gdy publikacja wyboru startowego została przerwana.

`omnitron backend install <sealed-runtime>` kopiuje zweryfikowane wydanie do pamięci trwałej bez aktywacji. `omnitron backend installation --json` raportuje wybrany wariant startowy oraz nieukończoną aktywację. `omnitron backend select <sha256>` wybiera zainstalowane wydanie wyłącznie wtedy, gdy backend oraz właściciel wykonania są zatrzymani. Działające instalacje korzystają z `backend upgrade`; polecenie to zatwierdza wybór po osiągnięciu gotowości i zachowuje możliwość wycofania. Stabilny program uruchamiający znajduje się w `$OMNITRON_HOME/runtime/bin/omnitron`.

Program uruchamiający podąża za wybranym CLI, zachowując jednocześnie osobny bootstrap zarządzający na potrzeby odzyskiwania. Jeśli poprzednia aktualizacja pozostawiła program uruchamiający na starszym wydaniu, uruchom `omnitron backend launcher --json` za pomocą bieżącego CLI. Polecenie to weryfikuje wybrane zainstalowane środowisko uruchomieniowe i atomowo odświeża program uruchamiający pod blokadą instalacji. Nie wybiera ono innego backendu ani nie restartuje usług czy aplikacji oraz odmawia wykonania przy nieukończonej aktywacji. Rutynowe wywołania pomocy i wersji odczytują prywatny wybór bez powtarzania pełnego dopuszczenia artefaktu backendu; uruchomienia backendu i przejścia nadal weryfikują kompletne zapieczętowane środowisko uruchomieniowe.

Przed zaplanowaniem restartu właściciela zainstaluj kandydata, a następnie uruchom jego CLI względem instancji.

```sh
omnitron --json backend select <installed-sha256> --check
```

Wynik identyfikuje bieżące i proponowane wydanie oraz zakres migracji. Sprawdzenie to można uruchomić, gdy aplikacje są aktywne. Wybór powtarza sprawdzenia pod blokadą instalacji po zatrzymaniu backendu i właściciela. Niezależnie nadzorowany worker z wyłączoną koordynacją klastra porównuje swój kompletny rejestr migracji SQLite w obu wydaniach. Kontrolery, zarejestrowane workery oraz instalacje bez potwierdzonej roli zarządzanej porównują oba rejestry. Zmienione migracje workera wymagają osobnego przejścia danych. Pomyślne sprawdzenie wyboru na zimno nie potwierdza zgodności z działającym właścicielem. Do tej decyzji użyj `backend upgrade --check`.

Przegląd backendu na ciepło wymaga `backendHandoffReviewProtocol: 1` na kontrolerze oraz guardianie. `backend upgrade <sealed-dist> --check --json` raportuje zweryfikowany kontroler, skrót konfiguracji oraz dokładne próby kopii zapasowych. Zastosowanie może anulować wyłącznie te posiadane próby poprzez ich rewizje w dzienniku. Kandydat nadal waliduje zamrożony punkt kontrolny przed wycofaniem poprzednika; przegląd nie publikuje certyfikatu odzyskiwania. Nieznane rezultaty oraz nowe próby kopii zapasowych blokują przejście. Samodzielna aktualizacja przeprowadza świeże dopuszczenie w ramach tego samego polecenia; osobne `--check` jest inspekcją, a nie trwałym zatwierdzeniem. Plany floty i local-sync zachowują swoje zweryfikowane upoważnienie pomiędzy wywołaniami.

Dla obsługiwanych niezależnych usług polecenie `omnitron backend guardian prepare <sealed-runtime>` zapisuje prywatny plan przejścia. `omnitron backend guardian apply <plan>` stosuje go lub wznawia, zachowując procesy właściciela wykonania oraz aplikacji. Istniejące wydanie backendu zostaje przywrócone pod zaktualizowanym guardianem.

`omnitron backend schema prepare <sealed-runtime>` odczytuje główną bazę danych i zapisuje plan dla jawnie zweryfikowanych, zgodnych rozszerzeń. `omnitron backend schema apply <plan>` stosuje go lub wznawia pod współdzieloną blokadą migracji. Po wycofaniu polecenie `prepare <sealed-runtime> --from-plan <applied-plan>` wiąże to samo, już zastosowane rozszerzenie z poprawionym kandydatem, sprawdzając oryginalne środowiska uruchomieniowe oraz dokładną historię bazy danych. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` wymaga dokładnie tego zastosowanego planu do aktualizacji lub wycofania pomiędzy jego dwoma zapieczętowanymi wydaniami. Starsze pomosty, zmienione definicje, obce bazy danych oraz lokalne przejścia schematu węzła są odrzucane.

**Od wersji Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` dopuszcza wybór na zimno po już zastosowanym rozszerzeniu bazy głównej. Sprawdza prywatne opublikowane potwierdzenie, oryginalne zapieczętowane wydania, rzeczywistą bazę danych oraz kompletną historię migracji. Późniejszy kandydat musi mieć dokładnie to samo drzewo migracji bazy głównej i węzła, co cel planu. Polecenie wyłącznie inspekcjonuje bazę danych; ani nie stosuje migracji, ani nie zatwierdza nowego rozszerzenia. Faktyczny wybór nadal wymaga zatrzymanego backendu i właściciela. `--check` wykonuje także standardowy przegląd infrastruktury i może odmówić, dopóki inna operacja pozostaje nierozstrzygnięta.

Użyj CLI kandydata dla `backend upgrade --check`. Sprawdza ono zadeklarowane kontrakty cyklu życia właściciela przed opróżnieniem lub delegowaniem; niezgodny właściciel wymaga zaplanowanego przejścia właściciela. `backend status --json` zawiera pole `execution.ownerCapabilities`, gdy backend je raportuje.

### Odzyskiwanie po awarii właściciela wykonania {#recover-after-an-execution-owner-crash}

Nieczyste zakończenie właściciela może pozostawić działające procesy aplikacji. Nowy właściciel nie może przejąć ich natywnych uchwytów procesów, a zwykłe uruchomienie odrzuca nieczyste potwierdzenie z tego samego rozruchu. Zachowaj dowody awarii i przygotuj specyficzne dla węzła opróżnianie oraz wycofanie przed zatrzymaniem ocalałych aplikacji.

W systemie macOS z launchd lub w systemie Linux z usługami systemowymi systemd polecenie `omnitron backend owner-reconcile prepare <worker-pids>` pieczętuje prywatny plan odzyskiwania. Podaj każdy zarejestrowany sprzed awarii identyfikator PID aplikacji, workera oraz procesu potomnego jako listę rozdzieloną przecinkami, wliczając procesy niebędące procesami Node. Plan wiąże czasy życia procesów, rozruch hosta, skonfigurowane usługi, dziennik kontrolera oraz nieczyste potwierdzenie właściciela. System Linux zapisuje również skonfigurowane grupy cgroup; macOS zapisuje domenę launchd, natywną sesję rozruchu, zaobserwowane procesy potomne oraz ich zachowane grupy procesów. Polecenie zapisuje wyłącznie prywatne rekordy planu i pieczęci; nie otwiera bazy SQLite, nie zatrzymuje usług ani nie wysyła sygnałów do aplikacji. Zmienione lub starsze niezapieczętowane plany wymagają ponownego przygotowania.

Po osobno zatwierdzonym opróżnieniu polecenie `omnitron backend owner-reconcile acknowledge <absolute-plan>` wymaga, aby stare tożsamości właściciela były martwe, obie skonfigurowane usługi zatrzymane, zaobserwowane grupy własności puste, każdy zarejestrowany czas życia zakończony, a gniazda wykonania nieobecne w jądrze systemu. Nieznane lub niekompletne obserwacje, zmieniona konfiguracja, dziennik, sesja rozruchu lub plan powodują odrzucenie odzyskiwania. Usunięte może zostać wyłącznie gniazdo udowodnione jako nieaktualne gniazdo właściciela. Oryginalne nieczyste potwierdzenie jest archiwizowane; nigdy nie jest modyfikowane tak, by twierdzić, że nastąpiło czyste zamknięcie.

W systemie macOS dowód ten obejmuje dostarczone tożsamości, zaobserwowane procesy potomne oraz zachowane grupy procesów. Zwykli użytkownicy launchd nie dysponują izolacją równoważną grupom cgroup: już odłączony i przejęty przez inny proces nadrzędny proces, który nigdy nie został zarejestrowany w tej kohorcie, nie może zostać niezawodnie wykryty. Uwzględnij niezależnie zarejestrowane procesy potomne i przeprowadź audyt opróżniania; nie traktuj pustego wyniku wyszukiwania po nazwie procesu jako dowodu. Wszystkie natywne obserwacje za pomocą `ps`, `launchctl`, `sysctl` oraz `lsof` muszą zakończyć się powodzeniem.

Bariera rozruchu w systemie macOS wykorzystuje `kern.bootsessionuuid`, współdzielony z inspekcją czasu życia procesów. Historyczny tekst `kern.boottime` może dryfować podczas ciągłego działania tego samego jądra; zmieniony znacznik czasu nigdy nie dowodzi ponownego uruchomienia. Nieczyste starsze potwierdzenie wymaga jawnego uzgodnienia nawet wtedy, gdy jego tekst się różni. Świeży plan wiąże bieżący UUID, zachowując jednocześnie kompletne oryginalne potwierdzenie oraz jego skrót. Stare plany oparte na tekście czasu rozruchu muszą zostać przygotowane ponownie. Prawdziwie czyste starsze potwierdzenia pozostają uprawnione do normalnego uruchomienia. Starsze lub zniekształcone tożsamości modułu zapisującego logi pozostają niepotwierdzone, dopóki ich PID żyje; diagnostyka wyjaśnia tę niepewność, a odzyskiwanie postępuje dopiero po stwierdzeniu natywnego zakończenia procesu.

Zgodny zastępczy właściciel konsumuje potwierdzenie jednorazowo pod blokadą jądra przed uruchomieniem aplikacji. System Linux używa `flock`, a macOS natywnego `lockf`. Node zachowuje zablokowany deskryptor pliku po zakończeniu procesu pomocniczego; śmierć procesu zwalnia go bez usuwania pliku blokady ani ufania nieaktualnemu PID. Trwały rekord konsumpcji zapobiega także ponownemu odtworzeniu, gdy zawiedzie końcowa publikacja potwierdzenia. Te prywatne rekordy chronią przed przypadkowymi wyścigami oraz przerwanym odzyskiwaniem; nie stanowią poświadczeń przed innym procesem o tym samym UID systemu plików.

Nieudane uruchomienie wymaga świeżego planu oraz świeżych dowodów natywnych. Starsze środowisko uruchomieniowe bez tego kontraktu odzyskiwania może zostać przywrócone dopiero po tym, jak zastępstwo zakończy prawdziwie czyste zamknięcie. Nie należy obiecywać bezwarunkowego wycofania do starej binarki po kolejnej awarii właściciela. Automatyczne przejmowanie osieroconych procesów nie jest zaimplementowane.

Zobacz [wymagania, pierwsze przejście i odzyskiwanie](./backend-handoff.md).

## Lokalne aktualizacje środowiska uruchomieniowego {#local-runtime-updates}

`omnitron runtime` odpowiada za weryfikację natywnych artefaktów. `omnitron runtime update`
odpowiada za nadzorowane przejście lokalnego nadzoru, Console oraz zapisanych stosów.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron runtime verify <directory>` | Weryfikuje zapieczętowane pliki, dowiązania, bity wykonywalności oraz zgodność z hostem bez uruchamiania kandydata |
| `omnitron runtime update prepare <runtime>` | Instaluje zweryfikowanego kandydata i zapisuje bieżącą instalację, wybrane stosy, infrastrukturę oraz plan odzyskiwania |
| `omnitron runtime update apply <digest>` | Ponownie sprawdza i jednokrotnie stosuje dokładnie ten plan SHA-256 |
| `omnitron runtime update status [digest]` | Odczytuje trwałe potwierdzenie w trybie offline. Podanie skrótu sprawdza również zainstalowanego kandydata. |
| `omnitron runtime update reconcile <digest>` | Akceptuje w pełni zaobserwowanego kandydata obsługującego ruch bez zatrzymywania, uruchamiania ani ponawiania operacji |
| `omnitron runtime update recover <digest>` | Zwalnia przerwane dopuszczenie przed zamknięciem lub przywraca i sprawdza poprzednią instalację po przejściu procesów |

Aby śledzić postęp podczas lokalnej aktualizacji, uruchom `omnitron runtime update status`.
Agenty mogą użyć `omnitron --json runtime update status --journal`,
aby odczytać potwierdzenie nawet wtedy, gdy demon nie działa lub kandydat jest niedostępny.
`receipt.phaseEnteredAt` zapisuje czas pierwszego wejścia mechanizmu aktualizującego w każdą fazę.
Aby uzyskać zweryfikowaną ścieżkę wykonywalną, wywołaj `omnitron --json runtime update status <digest>`.

Uruchom Xec z czystej kopii roboczej Omnitron, aby przygotować aktualizację.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Przejrzyj zwrócony zakres, warunki gotowości i ograniczenia odzyskiwania przed
zastosowaniem planu. `pnpm exec xec update local-sync --review <digest>` wykonuje
przejście i może zrestartować wymienione aplikacje. Sprawdź
`pnpm exec xec update local-sync --status` po przerwanej odpowiedzi; nie
powtarzaj niepewnej operacji. Jeśli kandydat obsługuje już przejrzany
stan, użyj `pnpm exec xec update local-sync --review <digest> --reconcile`.
Przywracanie wykorzystuje `pnpm exec xec update local-sync --review <digest> --rollback`.
Katalog pamięci podręcznej musi być prywatny dla bieżącego użytkownika. Xec ponownie wykorzystuje zweryfikowane
środowisko uruchomieniowe dla tego samego commita i natywnego producenta Node; zmieniona kopia robocza wymaga
nowego przygotowania. W deweloperskiej kopii roboczej wykrywa również ukończoną
lokalną kompilację wydania dokładnie dla tego commita, platformy, architektury i wersji Node.
Bajty są weryfikowane lokalnie przed użyciem, bez kolejnej kompilacji, kopiowania archiwum ani
żądania CI. Nieprawidłowy wybrany artefakt nie przechodzi weryfikacji zamiast po cichu
przełączać się na inną kompilację. Przygotowanie nie aktywuje środowiska uruchomieniowego.

**Od wersji Omnitron 0.4.13:** przygotowanie hosta zachowuje lokalny dla procesu
dowód systemu plików dla zweryfikowanego celu. Ponowne użycie sprawdza tożsamość każdego wpisu, uprawnienia,
własność i czas zmiany bez ponownego odczytywania tej samej zawartości. Zmieniony plik,
dowiązanie lub manifest unieważnia ten dowód; przywrócenie starych bajtów nie może go przywrócić do ważności.
Nowy proces lub odrębna kopia przechodzą niezależną weryfikację. Zserializowana ścieżka i
SHA-256 nigdy nie uprawniają do pominięcia weryfikacji.

Pakowanie kopiuje jednocześnie do czterech niezależnych pakietów. Instalacja opróżnia bufory
do 16 zwykłych plików naraz, a następnie katalogi po ich elementach potomnych. Każda
faza czeka na dopuszczone operacje I/O przed zwróceniem błędu, a instalacja
publikuje wynik dopiero po pomyślnej weryfikacji i zapewnieniu trwałości. Te limity ograniczają
pracę sekwencyjną bez zmiany dopuszczenia dla kopii zapasowych, stanu bieżącego lub wycofania.

W kompilacjach repozytorium Omnitron zawierających `1ffcb13c`, `local-stage` zwraca
potwierdzenie instalacji, gdy tylko zapieczętowane środowisko uruchomieniowe zostanie zainstalowane. `local-sync`
zwraca przygotowany plan do przeglądu. Osobny proces odzyskuje tymczasowy
katalog kompilacji. Podczas sprawdzania czyszczenia zachowaj tę samą zmienną `OMNITRON_DEV_CACHE`.

Uruchom `pnpm exec xec update local-cleanup --status`, aby zobaczyć każdy zapisany
obszar roboczy, jego ostatnią próbę usunięcia oraz ewentualny błąd. Po przerwaniu uruchom
`pnpm exec xec update local-cleanup`, aby wznowić pracę. Worker sprawdza tożsamość
katalogu oraz blokadę kompilacji przed usunięciem. Zainstalowane środowisko uruchomieniowe i potwierdzenie
aktualizacji pozostają dostępne przez cały czas trwania czyszczenia.

Przygotowanie jest operacją tylko do odczytu względem działających zadań. Jego plan wskazuje dokładne
próby kopii zapasowych będące własnością lokalną, które zastosowanie aktualizacji może anulować. Odtwarzania,
nieznane wyniki oraz operacje bez potwierdzonej własności lokalnej nadal blokują
dopuszczenie; nigdy nie są traktowane jako pomyślne anulowanie.

Stan zdrowia przygotowanej aplikacji pozostaje minimalnym progiem akceptacji aż do końcowej
weryfikacji. Podczas `apply` gorszy stan zdrowia jest odrzucany przed dopuszczeniem lub zmianami
procesów; przejrzany plan nie jest zastępowany słabszym punktem odniesienia. Sama poprawa
zachowuje skrót. Pozostałe zmiany, w tym generacja aplikacji,
konfiguracja, role i infrastruktura, nadal wymagają dotychczasowych sprawdzeń.
Nie czyni to rotacji workerów zgodną z wcześniejszym planem. Zobacz
[granice implementacji i aktywacji](./backend-handoff.md#choose-the-update-mechanism).

Prywatna migawka restartu zachowuje swój pełny skrót integralności. Porównanie jej
intencji restartu wyklucza jedynie znaczniki czasu `loadedAt` projektu, dzięki czemu ponowne wczytanie identycznych
definicji nie unieważnia planu. Konfiguracja, kolejność uruchamiania, środowisko,
wybrane wydania oraz tożsamości właściciela i inwentarza pozostają powiązane.

Końcowa akceptacja obserwuje role, aplikacje, stan zdrowia, obserwatory źródeł, zachowane
definicje uruchamiania, Console oraz natywne kontenery w ramach jednego 15-minutowego limitu czasu.
Jawnie oczekująca obserwacja uruchomienia lub gotowości może rozstrzygnąć się w tym
budżecie czasu. Zmieniona intencja lub obca własność powodują natychmiastową odmowę. Utracony odczyt lub
wygasła obserwacja zapisują `recovery-required` bez automatycznego wycofywania
potencjalnie zdrowego kandydata. Sprawdź potwierdzenie i uzgodnij kompletny
stan obsługi ruchu albo zażądaj odzyskiwania; żadna z tych operacji nie powtarza niepewnego uruchomienia.

CLI zbudowane z `af43c7e3` raportuje wygasły budżet czasu w `details.timeoutMs`.
Gdy podsystem dostarczył oczekującą obserwację, `details.lastObservation`
identyfikuje jej etap, przyczynę oraz ewentualnie zgłoszony PID. Ten sam powód pojawia się w
`receipt.error` podczas sprawdzania aktualizacji w trybie offline. Obserwacja `console`
może wskazywać oczekującą publikację Console. Obserwacja `applications` może
wymieniać aplikację oczekującą na nową generację procesu.

Zastosowanie przejrzanego skrótu najpierw zapisuje `draining`. W kompilacjach zawierających
`d52ccdde` plan z `consolePublication` alokuje nowy kontener nginx,
podczas gdy bieżące Console i aplikacje obsługują ruch. Jego natywny identyfikator, port,
konfiguracja i zamontowana kompilacja muszą być zgodne z planem. Potwierdzenie zapisuje moment
rozpoczęcia i zakończenia alokacji w `consoleAllocation.target`. Gdy stare
Console zwolni swój adres, kontroler uruchamia ten sam kontener i odczytuje
jego znacznik kompilacji przez HTTP. Utracona odpowiedź Dockera jest uzgadniana z zapisanym identyfikatorem.

Na instancji macOS z `d52ccdde` launchd może zakończyć zatrzymywanie usługi,
podczas gdy oryginalny kontener nginx nadal zajmuje nazwę i port Console. W
takim przypadku aktualizacja zgłasza `The canonical Console belongs to another
allocation` i wstrzymuje uruchomienie aplikacji. Ten sam błąd może zablokować odzyskiwanie
w tej kompilacji. Sprawdź oryginalny identyfikator w `plan.consolePublication.containerId`,
potwierdzenie alokacji oraz kompilację serwowaną przez HTTP przed zaplanowaniem
odzyskiwania wspomaganego przez operatora. Zachowaj istniejący kontener oraz jego konfigurację
do czasu ustalenia tożsamości obsługującej ruch.

Koordynator zbudowany z `d1068168` weryfikuje, który kontener zajmuje
nazwę publiczną po nadzorowanym zamknięciu. Zwalnia przejrzanego poprzednika
po jego pełnym identyfikatorze Dockera przed uruchomieniem wybranego kontrolera. Jeśli Docker utraci
odpowiedź, odzyskiwanie obserwuje ten identyfikator przy użyciu tego samego potwierdzenia wycofania. Inny
kontener pod nazwą publiczną blokuje operację. Ponowne sprawdzenie gotowej
alokacji zachowuje czas, w którym po raz pierwszy stała się gotowa.

Przy dopuszczeniu kontroler wstrzymuje nowe kopie zapasowe i może anulować niedokończone
próby wymienione w planie. Próba, która już się zakończyła, jest obserwowana bez
jej ponownego odtwarzania. Kontroler
wymaga następnie świeżego certyfikatu odzyskiwania oraz niezmienionej intencji restartu
przed zatrzymaniem jakiegokolwiek procesu. Nowa próba kopii zapasowej lub zmieniona aktywna rewizja
wymagają nowego przeglądu. Obsługujący ruch kontroler ogłasza
`runtimeRestartAdmissionProtocol: 1` dla tego kontraktu dopuszczenia.

Wstrzymanie przetrwa wymianę backendu: nowy kontroler odczytuje to samo natywne
potwierdzenie aktualizacji przed przywróceniem harmonogramów i dopuszczeniem efektów kopii zapasowych. Zapisane
harmonogramy wznawiają działanie po trwałym zapisaniu `accepted`, `rolled-back` lub `aborted`, nawet
jeśli odpowiedź CLI została utracona. W czasie wstrzymania pojedynczy obserwator o ograniczonym zakresie ponownie sprawdza
potwierdzenie po jednej sekundzie. Nigdy nie czyści nieznanych roszczeń kopii zapasowych ani nie nadpisuje
harmonogramów operatora. `omnitron backup schedules` raportuje wstrzymanie; jego pole JSON
`admission` zawiera skrót/fazę aktualizacji lub powód `unconfirmed`, jeśli
dowód jest brakujący lub nieprawidłowy.

Jeśli dopuszczenie nie powiedzie się przed zamknięciem, aktualizacja zwalnia własne wstrzymanie i zapisuje
`aborted`; aplikacje działają dalej bez restartu wycofującego. Utracone potwierdzenie
zwolnienia pozostawia `draining` w potwierdzeniu. Odzyskiwanie tej fazy zwalnia wyłącznie
dopuszczenie dla tego samego planu, bez zatrzymywania ani przywracania aplikacji.
`omnitron backend status` nadal raportuje całą aktywność oraz blokady odzyskiwania.

Backend wycofania musi również obsługiwać przeglądane uruchamianie stosów, chyba że każdy stos
ma już dokładnie ten sam zapisany przegląd zachowania infrastruktury. Instalacja nowego
kandydata nie dodaje tej możliwości do poprzedniego środowiska uruchomieniowego. W przypadku starszej
instalacji najpierw sprawdź przejście wyłącznie backendu za pomocą
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Po przejrzeniu i aktywowaniu tego przejścia przygotuj `local-sync` ponownie.
Krok wyłącznie backendowy zachowuje właściciela i aplikacje; kolejny lokalny
plan obejmuje ich restart oraz zachowuje zaktualizowany backend na potrzeby wycofania właściciela.
Zobacz [przekazanie backendu](./backend-handoff.md), aby poznać jego zakres i kontrakt odzyskiwania.

Weryfikatory programowe importują `verifyRuntimeArtifact` lub `inspectRuntimeArtifact`
z `@omnitron-dev/omnitron/runtime-artifact`. Ta druga funkcja zwraca
sprawdzenie `assertUnchanged()` dla zweryfikowanej migawki systemu plików. Zmieniona migawka
unieważnia dowód; nie stanowi ona trwałego upoważnienia do wykonania ani aktywacji.

## Śledzenie wdrożenia {#trace-a-deployment}

Otwórz **Projects → Deployments** i wybierz docelowy stos. Dopasuj identyfikator wydania oraz odbiorcę do śledzonej operacji. Zakończony transfer potwierdza wyłącznie dostarczenie. Przed zamknięciem okna sprawdź uruchomienie oraz stan zdrowia każdej generacji.

| Etap | Polecenie i dowód wykonania |
| --- | --- |
| Budowanie | `omnitron release plan-build <project> <stack>` zapisuje definicję Pipeline dla wybranego wystawcy oraz przypiętych commitów projektu i frameworka. Przejrzyj wygenerowany plik przed zapisaniem. |
| Inspekcja | `omnitron pipeline show <id>` odczytuje zapisaną definicję wraz z wartościami zmiennych środowiskowych. Zachowaj wynik w poufności. Aby sprawdzić uruchomienie, użyj `omnitron pipeline status <runId>`. |
| Weryfikacja kopii odtworzeniowej | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` weryfikuje zatrzymaną kopię PostgreSQL i MinIO na zgłoszonych węzłach. |
| Próba migracji | `omnitron stack prepare-rehearsal <project> <stack> <release>` korzysta z uruchomienia weryfikacji fizycznej. Następnie `omnitron stack rehearse-migrations <project> <stack> <release>` uruchamia przejrzany rejestr aplikacji na tej prywatnej kopii. |
| Test powrotu po zapisach | `omnitron stack plan-recovery <project> <stack> <release>` tworzy definicję powiązaną z wydaniem powrotnym, commitem sondy i węzłem QA. Jego krok QA uruchamia `omnitron pipeline qualify-recovery` z przypiętym weryfikatorem i danymi wejściowymi. |
| Sprawdzenie dopuszczenia | `omnitron stack check-release <project> <stack> <release>` informuje, czy cel akceptuje to wydanie. Przejrzyj blokery przed zatrzymaniem czegokolwiek. |

### Odzyskiwanie utraconej odpowiedzi {#recover-a-lost-reply}

Najpierw sprawdź pierwotne uruchomienie za pomocą `omnitron pipeline reconcile <runId>`. Uzgadnianie odczytuje potwierdzenia odbioru. Sam brak odpowiedzi nie pozwala stwierdzić, czy odbiorca zdążył już podjąć działanie.

- Dla wybranego wydania **potwierdź działające generacje** za pomocą `omnitron stack confirm-start <project> <stack>`. Podaj pierwotne `--release`, skrót `--manifest` oraz `--node-id`. Sprawdza to działające aplikacje bez uruchamiania kolejnej kopii.
- Dla pełnego zatrzymania **potwierdź pierwotną operację** za pomocą `omnitron stack confirm-stop <project> <stack>`. Dopasuj `--operation`, `--source-node` oraz `--source-host` do przejrzanego zatrzymania.
- Dla przerwanej aktualizacji lokalnej polecenie `omnitron runtime update resume-apps <digest> <project> <stack>` wyświetla podgląd aplikacji pominiętych po niepowodzeniu warunku wstępnego. Zweryfikuj proponowaną listę przed podaniem `--review`.

### Inspekcja przerwanej instalacji {#inspect-an-interrupted-installation}

W przypadku przerwanego etapu pasywnego użyj `omnitron fleet rollout inspect-stage-fence <node>` z wykwalifikowanym inspektorem. Odpowiadające temu polecenie administratora systemu Linux to `omnitron service inspect-stage-fence`. Zachowaj wynik obserwacji oraz zweryfikuj dowody dotyczące hosta i ponownego uruchomienia przed użyciem `omnitron fleet rollout recover-stage-fence` lub jego lokalnego odpowiednika `omnitron service recover-stage-fence`.

Polecenie `omnitron service recover-installation` analizuje martwy instalator oraz jego dzierżawę. Wycofaj wyłącznie przejrzaną dzierżawę na zgłoszonej instancji. Wewnętrzny krok `omnitron fleet retain-bundles` stanowi część nadzorowanego przepływu pracy. Zachowaj jego potwierdzenie razem z uruchomieniem.

## Cykl życia demona {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Uruchamia demona w tle. Automatycznie wykrywa plik
`omnitron.config.ts` w bieżącym katalogu roboczym lub dowolnym
katalogu nadrzędnym.

| Opcja | Efekt |
| --- | --- |
| `-c, --config <path>` | Jawna ścieżka do `omnitron.config.ts` |
| `-p, --project <name>` | Początkowa nazwa projektu (domyślnie: wykrywana automatycznie z CWD) |
| `-f, --foreground` | Uruchamia demona podpiętego do terminala lub nadzorcy |
| `--no-infra` | Pomija udostępnianie infrastruktury Docker |
| `--no-watch` | Wyłącza obserwowanie plików w całym demonie |
| `--master` | Pierwsze uruchomienie: konfiguruje jako master w klastrze |
| `--slave [host:port]` | Pierwsze uruchomienie: konfiguruje jako slave; opcjonalny adres mastera |
| `--webapp` / `--no-webapp` | Przełącza automatyczne uruchamianie interfejsu Console |

Uruchomienie na pierwszym planie przekazuje sterowanie cyklowi życia demona, a nie procedurze zakończenia CLI. Po inicjalizacji proces nadal obsługuje żądania RPC; za jego zamknięcie odpowiada Titan. Jeśli demon już działa, kolejne wywołanie `up --foreground` zgłasza ten stan i kończy działanie bez uruchamiania drugiego kontrolera.

### `omnitron down` {#omnitron-down}

Zatrzymuje demona — łagodnie zatrzymuje każdy projekt, stos oraz
kontener infrastruktury.

### `omnitron release preflight` {#omnitron-release-preflight}

Sprawdza dostępność narzędzi, skonfigurowaną pojemność buildera, aktywne i zakolejkowane zadania oraz obsługę publikacji w magazynie współdzielonym. W pipeline użyj `--json`.

### `omnitron release builds` {#omnitron-release-builds}

Wyświetla listę zadań kontrolera, opcjonalnie zawężoną do jednego projektu. W agencie lub kliencie CI użyj `--json`.

### `omnitron release job` {#omnitron-release-job}

Odczytuje pojedyncze zadanie po identyfikatorze. Użyj `--follow`, aby obserwować fazy aż do ustabilizowania.

### `omnitron release stop-build` {#omnitron-release-stop-build}

Anuluje wskazane zadanie oczekujące w kolejce lub wykonywane. Pozostałe projekty zachowują swoje sloty.

### `omnitron stack check-release` {#omnitron-stack-check-release}

Sprawdza dopuszczenie dla wskazanego projektu, stosu i identyfikatora wydania. Korzysta z tej samej metody tylko do odczytu co okno dialogowe wdrożenia w Console. W razie odmowy kod wyjścia jest różny od zera.

### `omnitron ping` {#omnitron-ping}

Sprawdza, czy demon działa. Kod wyjścia `0` = działa, niezerowy =
nie działa.

### `omnitron kill` {#omnitron-kill}

Wymusza zabicie procesu demona. Używaj wyłącznie wtedy, gdy `down` nie
reaguje.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Zgłasza procesy platformy do nadzoru przez system operacyjny. W trybie rezydentnym
proces owner utrzymuje działanie aplikacji, podczas gdy niezależny guardian nadzoruje
backend. W trybie sprzężonym demon jest także właścicielem procesów aplikacji, więc jego
awaria może je przerwać. Nadzór systemu operacyjnego i nadzór aplikacji mają
oddzielne zakresy odpowiedzialności.

| Polecenie | Efekt |
| --- | --- |
| `omnitron service install` | Konfiguruje nadzór systemu operacyjnego; tryb rezydentny wymaga zatrzymanego backendu i procesu owner |
| `omnitron service install --prepare` | Przygotowuje niezależne definicje usług owner/backend bez zatrzymywania procesów |
| `omnitron service install --prepare --owner-runtime <sha256>` | Przygotowuje zainstalowaną wersję procesu owner oddzielnie od wybranego duetu guardian/backend |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Dedykowane konto usługi Linux publikuje swój sprawdzony rekord nadzoru i zachowuje poprzednika. |
| `omnitron service system-pair <action>` | Administrator hosta przegląda, instaluje lub uruchamia dedykowaną parę systemd. Instalacja i uruchomienie wymagają dokładnego przeglądu. |
| `omnitron service uninstall` | Zatrzymuje nadzorowanego demona i usuwa usługę |
| `omnitron service status` | Informuje, czy system operacyjny sprawuje nadzór i jaki stan raportuje |

Przygotowanie domyślnie przypisuje obu rolom wybrany zapieczętowany runtime. `--owner-runtime`
wybiera innego, już zainstalowanego i zweryfikowanego ownera po jego pełnym skrócie SHA-256. Jego natywny
plik wykonywalny oraz zadeklarowane możliwości muszą spełniać wymagania wybranego backendu. Instalację
przeprowadź z tym samym skrótem ownera, skrótem wybranego backendu oraz zakresem usługi po przejrzanym
zatrzymaniu. Powtórz `service install --prepare` w stanie zatrzymanym, aby przejrzeć różne
zainstalowane role. Zapisany plan musi nadal należeć do tej samej instancji, katalogu
wykonawczego, zakresu oraz usług natywnych; jego zwalidowane środowisko prywatne jest zachowywane
dokładnie, włącznie z sekretami nieobecnymi w bieżącej powłoce. Nieprawidłowe zapisane rekordy
uniemożliwiają przygotowanie. Instalacja zachowuje ścisłe dopasowanie ról pod blokadą operacji
runtime i wymaga zatrzymanych procesów oraz wyciszonych usług natywnych; sam
brak PID jest niewystarczający. Nie zatrzymuje ona usług, nie wybiera rozwiązania awaryjnego ani
nie aktualizuje automatycznie możliwości starego ownera. Aktualizacje samego backendu używają `backend upgrade` i zachowują
obecnego ownera.

| Platforma | Co jest zapisywane |
| --- | --- |
| macOS | LaunchAgent w `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | Jednostka użytkownika systemd w `~/.config/systemd/user/omnitron-daemon.service` |

**Restartowanie dotyczy wyłącznie awarii**, więc `up` i `down` zachowują swoje dotychczasowe
znaczenie. Łagodne `omnitron down` kończy działanie z kodem 0 i pozostaje wyłączone;
awaria lub `SIGKILL` kończy się nieprawidłowo i powoduje ponowne uruchomienie
(`KeepAlive={SuccessfulExit:false}` w launchd, `Restart=on-failure`
w systemd). Zainstalowanie usługi nie odbiera możliwości użycia `down`.

W trybie sprzężonym nadzorca uruchamia ten sam plik `daemon-entry.js`, który rozwidla `omnitron up`
— jedna ścieżka kodu demona z dwoma programami uruchamiającymi — a ten punkt
wejścia utrzymuje strażnika PID pojedynczej instancji, więc oba procesy nigdy nie mogą
powiązać się jednocześnie.

## SDK deweloperskie {#development-sdk}

Od wersji Omnitron 0.4.9 uruchomienie lub ponowne uruchomienie aplikacji źródłowej odświeża
jej istniejące konteksty esbuild przed startem. Naprawiona instalacja pakietu jest
rozwiązywana ponownie nawet wtedy, gdy pliki źródłowe aplikacji nie uległy zmianie. Interfejsy CLI i RPC
zgłaszają powodzenie wyłącznie dla aplikacji potwierdzonych jako działające; przed ponowieniem
próby sprawdź nieudane lub trwające uruchomienie.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron sdk init` | Przygotuj hook pnpm w przestrzeni roboczej konsumenta oraz plik blokady dystrybucji |
| `omnitron sdk dev [checkout]` | Wybierz lokalne SDK i obserwuj je; `--stack <name>` włącza odświeżanie obserwowanych aplikacji lokalnych |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Zbuduj SDK, uruchom zatrzymane lokalne drzewo robocze na zweryfikowanej infrastrukturze i kontynuuj obserwację. Dodaj `--no-watch`, aby wykonać pojedyncze uruchomienie. |
| `omnitron sdk status [--stack <name>]` | Zweryfikuj importy i pokaż aktywne źródło. Dla stosu porównaj jego wyniki kompilacji SDK oraz bieżące generacje właściciela z zapisanymi potwierdzeniami odświeżenia. Obsługuje globalną flagę `--json`. |
| `omnitron sdk prepare [checkout] --check` | Sprawdź, czy kolejny wybór deweloperski wymaga migawki odzyskiwania. Pomiń `--check`, aby ją zachować, gdy konsumenci obsługują ruch. |
| `omnitron sdk reconcile --stack <name> --check` | Zweryfikuj zapisane uruchomienie SDK względem właściciela. Pomiń `--check`, aby potwierdzić przyjęte uruchomienie. |
| `omnitron sdk adopt --stack <name> --check` | Przy zatrzymanych konsumentach przejrzyj bieżące pliki. Flaga `--review <digest>` akceptuje zweryfikowany stan i zachowuje wcześniejszą niepewną próbę w historii. |
| `omnitron sdk registry` | Przywróć zamrożoną instalację z rejestru |
| `omnitron sdk vendored` | Przywróć zatwierdzone archiwa SDK i zweryfikuj integralność ich pliku blokady, zainstalowanych plików oraz pakietów przechodnich |
| `omnitron sdk recover [--stack <name>]` | Przywróć zachowane bajty SDK i powiązania zależności bez ponownego budowania ani instalowania |

Każde polecenie akceptuje flagę `--project-dir <path>`. Wybór deweloperski ma charakter lokalny dla maszyny.
Obserwator działa na pierwszym planie polecenia `sdk dev`; samo zapisanie wyboru nie tworzy
obserwatora w tle. Pozostaw to polecenie uruchomione lub wznów je po zakończeniu.

Polecenie `recover` wymaga zachowanego przejścia ze zweryfikowaną własnością plików oraz zatrzymanych
aplikacji źródłowych. Z flagą `--stack` sprawdza ono również wskazany stos lokalny. Odmawia
nadpisania niepowiązanych zmian ani wyników budowania, których własność nie została zapisana
przed przerwaną kompilacją lub instalacją. Odzyskiwanie przywraca bajty i powiązania; nie
uruchamia ponownie aplikacji ani nie potwierdza ich gotowości. Przed wznowieniem pracy sprawdź
`sdk status` oraz zweryfikowany stan stosu.

Od wersji Omnitron 0.4.9 polecenie `sdk status` weryfikuje również bieżące dane wejściowe
budowania Turbo, natywnego producenta Node oraz skróty wyników. Zgłasza aktualną kompilację tylko
wtedy, gdy zgadzają się one z zapisanym punktem kontrolnym budowania. Zmienione źródła lub zależności,
niekompletna kompilacja albo starszy punkt kontrolny wymagają ponownego zbudowania za pomocą `sdk dev`; inspekcja
nigdy nie instaluje, nie buduje ani nie uruchamia ponownie aplikacji.

Obserwowanie SDK wykorzystuje Xec Loader do monitorowania systemu plików. Od wersji Omnitron 0.4.9 obserwowane katalogi i współdzielone pliki podążają za grafem zadań Turbo; dane wejściowe Turbo decydują o tym, czy zmiana wymaga kompilacji. Deklaruj dane wejściowe budowania w Turbo, w tym generatory i współdzieloną konfigurację. Nieobsługiwane lub nieograniczone katalogi główne obserwacji powodują jawny błąd. Zapisy atomowe są wykrywane, zmiany są scalane, a edycje dokonane w trakcie budowania są przetwarzane po jego zakończeniu. Wygenerowane artefakty wyjściowe i zainstalowane zależności nie wywołują pętli ponownego budowania. Anulowanie zamyka obserwatory i oczekuje na zakończenie aktywnej kompilacji.
Zobacz [lokalne tworzenie SDK i wdrożenia z rejestru](./releases.md#local-sdk-development-and-registry-deployments).

## Zarządzanie projektami {#project-management}

*Projekt* to jedno repozytorium z wieloma nazwanymi stosami. Dodaj repozytorium do rejestru
jednorazowo; konfiguracje w podkatalogach dostarczają stosy do tego właściciela. Zobacz
[projekty i stosy](./projects.md), aby poznać zasady komponowania i bezpiecznej konsolidacji.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron project add <name> <path>` | Jednorazowo dodaj repozytorium do rejestru |
| `omnitron project configuration list <project>` | Wyświetl posiadane źródła konfiguracji |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Zaimportuj każdy stos źródłowy; opcjonalna flaga `--registration` zachowuje starszą przestrzeń nazw |
| `omnitron project configuration detach <project> <name>` | Przywróć zaimportowane źródło jako samodzielny wpis w rejestrze bez ponownego uruchamiania aplikacji |
| `omnitron project topology` (opcjonalnie projekt, `--stack <name>`) | Skonfigurowane zależności i ostrzeżenia dotyczące pokrycia; obsługuje globalną flagę `--json` |
| `omnitron project list` (alias `proj list`) | Wyświetl projekty znajdujące się w rejestrze |
| `omnitron project remove <name>` | Usuń z rejestru (nie usuwa plików) |
| `omnitron project scan` | Przeskanuj procedury startowe aplikacji i zaraportuj ich wymagania infrastrukturalne |

Aliasy: `omnitron proj` działa tak samo jak `omnitron project`.

## Zarządzanie stosami {#stack-management}

*Stos* to nazwane środowisko w obrębie projektu (typowe
wartości: `dev`, `staging`, `prod`). Stosy zawężają wdrożenia i
infrastrukturę do podzbioru aplikacji projektu.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Wszystkie stosy we wszystkich projektach (filtruj za pomocą `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Utwórz nowy stos (`-t, --type local\|remote\|cluster`, domyślnie `local`; `-a, --apps` nazwy rozdzielone przecinkami lub `all`, domyślnie `all`) |
| `omnitron stack delete <project> <stack>` | Usuń stos |
| `omnitron stack status <project> <stack>` | Status poszczególnych aplikacji w ramach stosu |
| `omnitron stack progress <project> [stack]` | Najnowsza obserwacja zdalnego transferu dla każdego stosu, węzła i aplikacji, wraz z identyfikatorem operacji i ewentualnym identyfikatorem wydania |
| `omnitron stack diagnose <project> <stack>` | Kontrola wymagań wstępnych w trybie tylko do odczytu oraz planowane zmiany przed uruchomieniem |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Podgląd administratora lub potwierdzenie [obserwacji zachowanych kontenerów](#revalidate-local). Pozostawia aplikacje zatrzymane lub uruchomione w zastanym stanie. |
| `omnitron stack prepare-release <project> <stack> <release>` | Pobierz brakujące wydanie ze skonfigurowanego magazynu, sprawdź dopuszczenie celu i przygotuj archiwa na stosie lokalnym |
| `omnitron stack start <project> <stack> [--release <id>]` | Uruchom stos. Jawnie wskazane wydanie staje się trwałym wyborem lokalnym. Kolejne uruchomienia używają go ponownie. |
| `omnitron stack start <project> <stack> --working-tree` | Uruchom zatrzymany stos lokalny z przypisanego mu źródła i wyczyść wybór wydania. Stosy obsługujące wyłącznie wydania odrzucają tę opcję. |
| `omnitron stack resume <project> <stack>` | Wznów zachowane wydanie na węzłach po potwierdzonym zatrzymaniu klastra. Częściowe i niepotwierdzone wyniki kończą się kodem wyjścia różnym od zera. Sprawdź każdy węzeł w danych wyjściowych `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Sprawdź każdy cel za pomocą `--dry-run`. Domyślnie zatrzymuje aplikacje i kontenery, zachowując wolumeny. Dodaj `--keep-infrastructure`, aby zatrzymać aplikacje przy zachowaniu kontenerów i ich własności. Do wykonania użyj tego samego trybu i skrótu. |
| `omnitron stack runtime <project> <stack>` | Pokaż szczegóły środowiska uruchomieniowego (kontenery, porty) |

Zatrzymanie serwisowe samych aplikacji wyłącza również automatyczne wznawianie
aplikacji i zachowuje wybrane wydanie. Ponowne uruchomienie backendu lub właściciela nie uruchamia go
ponownie; użyj jawnego polecenia `stack start`. Oba tryby zatrzymania współdzielą te same uprawnienia,
przegląd, barierę wykonania oraz potwierdzenia dla poszczególnych węzłów. Starszy węzeł zdalny, który nie potrafi
potwierdzić zachowania stanu, blokuje etap przygotowania zamiast otrzymywać destrukcyjny tryb awaryjny.
Zobacz [potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops).

### Po lokalnym restarcie Dockera {#revalidate-local}

Jeśli te same kontenery są ponownie w dobrym stanie, ale zmieniła się ich obserwowana
generacja, administrator może zweryfikować zebrane dowody na działającym backendzie.
Wymaga to obecnego w rejestrze stosu lokalnego będącego właścicielem własnej infrastruktury,
zachowanej alokacji oraz istniejącego zatwierdzenia uruchomienia z zachowaniem infrastruktury.

```bash
omnitron --json stack revalidate sample dev
```

Porównaj projekt, stos, identyfikatory kontenerów oraz zmiany w podglądzie.
Przed podjęciem decyzji o potwierdzeniu sprawdź pole `data.launch`.

| Co się zmieniło? | `data.launch` | Skutek potwierdzenia |
| --- | --- | --- |
| Zatwierdzenie nadal pasuje | `unchanged` | Zapisane zatwierdzenie uruchomienia pozostaje aktualne. |
| Różni się wyłącznie obserwacja natywna | `renew` | Omnitron odnawia zatwierdzenie na podstawie tej obserwacji. |
| Poprzedniego uruchomienia nie można odtworzyć z nowych dowodów | `separate-review-required` | Monitorowanie otrzymuje nową obserwację. Zapisane uruchomienie pozostaje bez zmian. |

Jeśli samo uruchomienie wymaga odrębnego przeglądu, sprawdź je poleceniem
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Aby potwierdzić, przekaż dokładną wartość `data.digest` do
`omnitron stack revalidate sample dev --review <digest>`. Powoduje to ponowną inspekcję
kontenerów. Zastąpienie kontenera albo zmiana właściciela, konfiguracji
lub powiązania ruchu przychodzącego blokuje potwierdzenie. Żaden z tych kroków nie uruchamia aplikacji,
nie udostępnia kontenerów, nie wybiera wydania ani nie wykonuje migracji.

### Ponowne uruchomienie z zachowaną infrastrukturą {#restart-with-preserved-infrastructure}

Dla zachowanego wydania sprawdź uruchomienie w trybie zachowania infrastruktury przed jego wykonaniem:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Po zweryfikowanym zatrzymaniu użyj zwróconego skrótu dla tego konkretnego uruchomienia:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Uruchomienie z zachowaniem infrastruktury ponownie weryfikuje dopuszczenie wydania oraz natywne dowody infrastruktury.
Pomija udostępnianie zasobów, konfigurację wstępną, migracje, przesyłanie plików statycznych oraz przygotowanie
środowiska; niezgodność powoduje odmowę uruchomienia. Zmiana środowiska uruchomieniowego lub ścieżki instalacji
może unieważnić wcześniejszy skrót, wymagając nowego przeglądu.

Polecenie `stack stop --keep-infrastructure` trwale ustawia politykę zachowania infrastruktury. Zwykłe
uruchomienie lub autostart nie mogą jej po cichu zastąpić uzgadnianiem stanu. Jawna flaga
`--infrastructure reconcile` stanowi osobno weryfikowaną operację udostępniania zasobów, konfiguracji i
migracji. Zobacz [własność infrastruktury](./infrastructure.md#infrastructure-ownership),
aby zapoznać się z granicą odpowiedzialności.

Przed pierwszym uruchomieniem lub po zmianie środowiska:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Ten sam raport pojawia się w Console w sekcji **Stacks → Diagnose**. Wyjście JSON zawiera
pola `checkedAt`, `durationMs`, `status`, ustrukturyzowaną listę `checks` oraz jawne pokrycie `deferred`.
Kod wyjścia `0` oznacza, że kontrola wymagań wstępnych zakończyła się powodzeniem, potencjalnie z planowanym
utworzeniem lub pobraniem zasobów; `1` oznacza wykrycie blokad; `2` oznacza niekompletne dowody
lub niepowodzenie żądania. Pomyślna weryfikacja wymagań wstępnych nie potwierdza poprawności migracji baz danych
ani uruchomienia aplikacji. Nie jest wykonywane żadne udostępnianie zasobów ani migracja.

Lokalne kontrole Dockera obejmują zadeklarowaną własność kontenerów, zmiany specyfikacji,
stan zdrowia, dostępność obrazów i nazwanych wolumenów, montowania powiązane oraz konflikty portów hosta.
Kontrole zdalnych hostów docelowych pozostają jawnie niekompletne; polecenia `infra inspect` oraz
`node check` dostarczają uzupełniających dowodów. Konfiguracja projektu to konfiguracja załadowana
przez demona; przeładuj ją po edycji plików konfiguracyjnych projektu.

### Przenoszenie zatrzymanego stosu na zweryfikowany węzeł {#move-a-stopped-stack}

| Polecenie | Co ustala |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Przechwytuje przenośne deklaracje wdrożenia na zakwalifikowanej maszynie budującej. |
| `omnitron stack review-host-bindings <project> <stack>` | Odczytuje publiczną konfigurację hosta oraz skróty jednostek dla wydania i odbiorcy. |
| `omnitron host-config attest <profile>` oraz `omnitron host-config receive <ticket>` | Poświadcza zainstalowaną konfigurację prywatną i autoryzuje krótkotrwałą pasywną instalację na linuksowym odbiorcy. |
| `omnitron stack install-host-configs <project> <stack>` | Instaluje zweryfikowane konfiguracje hosta przy użyciu biletu odbiorcy. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Sprawdza wydane subadresy sieci głównej Monero względem portfela przy użyciu solonych odcisków odczytywanych ze standardowego wejścia. |
| `omnitron stack select-placement <project> <stack>` | Weryfikuje wydanie i odbiorcę zatrzymanego stosu. Przekazanie zwróconego skrótu do flagi `--review` zapisuje to rozmieszczenie. |

Decyzja o rozmieszczeniu określa miejsce docelowe. Po uruchomieniu zweryfikuj stan środowiska uruchomieniowego oraz dane aplikacji. [Cykl życia wydania](./releases.md)

## Cykl życia aplikacji {#app-lifecycle}

`omnitron watch` steruje obserwacją źródeł dla jednej aplikacji. Użyj `omnitron watch status <app>`, aby sprawdzić jej rejestrację, `omnitron watch suspend <app>`, aby wstrzymać ją na czas działania procesu, oraz `omnitron watch resume <app> <receipt>`, aby przywrócić tę rejestrację dla przyszłych zmian.

Te polecenia przyjmują argument `[app]`. Bez podania aplikacji działają na **wszystkich** zarządzanych aplikacjach.

Polecenia `start`, `stop` oraz `restart` używają w wersji 0.4.9 wyjścia tekstowego. Odrzucają flagę `--json` oraz `OMNITRON_OUTPUT=json` jeszcze przed rozpoczęciem działania. Aby uzyskać ustrukturyzowany odczyt wynikowego stanu aplikacji, użyj `omnitron list --json`.

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron start [app]` | Uruchamia wskazaną aplikację przez działającego demona. Uruchomienie dla całej floty może także uruchomić zatrzymanego demona. |
| `omnitron stop [app] [-f]` | Zatrzymuje wybrane aplikacje. Przekaż `--force`, aby wymusić zatrzymanie. |
| `omnitron restart [app]` | Zatrzymanie + uruchomienie |
| `omnitron reload [app]` | Przeładowuje wskazaną aplikację nadzorowaną po jednym procesie potomnym naraz. Aplikacje klasyczne są restartowane. Obecne polecenie zbiorcze wywołuje pełny restart. |

Użyj pełnej nazwy aplikacji, takiej jak `omnitron start project/test/api` lub `omnitron stop project/test/api`, aby ograniczyć żądanie do jednej grupy procesów. Istniejąca aplikacja korzysta ze swojej definicji uruchomienia zapisanej w rejestrze, również po przeładowaniu projektu. Krótka nazwa współdzielona przez dwa stosy wymaga od operatora wskazania pełnej nazwy. Gdy brakuje uchwytu w rejestrze, `start` i `restart` akceptują deklarację z pasującego projektu i stosu. Jeśli uruchomienie wskazanej aplikacji nie może połączyć się z demonem, kończy działanie z błędem. Uruchomienie demona za pomocą `omnitron up` może również uruchomić jego skonfigurowane stosy. Użyj `omnitron stop all`, aby objąć operacją każdą zarządzaną aplikację. Operacje te wymagają responsywnego demona. Polecenia `start` i `stop` zgłaszają błąd połączenia niezerowym kodem wyjścia. W wersji 0.4.9 `restart` może zwrócić kod wyjścia 0 po zgłoszeniu niedostępności demona; zamiast polegać wyłącznie na tym kodzie wyjścia, potwierdź zaobserwowany stan aplikacji. Jeśli połączenie zostanie zerwane po wysłaniu żądania, sprawdź wynik `omnitron list` przed ponowieniem próby. Aby jawnie zamknąć demona, użyj `omnitron down`.

Polecenie `stop` ze wskazaniem nazwy steruje bieżącą grupą procesów; **nie** utrwala ono wykluczenia aplikacji we włączonym stosie. Późniejsze uruchomienie stosu lub odzyskiwanie podczas rozruchu może ponownie uruchomić tę aplikację. Nie traktuj potwierdzenia udanego zatrzymania jako gwarancji, że port lub tożsamość obciążenia pozostaną wolne dla procesu zastępczego. Polecenie `stack stop` zapisuje trwałą intencję dla **całego stosu**; nie zastępuje ono wykluczenia jednej aplikacji przy jednoczesnym pozostawieniu aktywnych aplikacji sąsiednich. Niższopoziomowe zabezpieczenie zapewnia [zakresowy kontrakt właściciela](./backend-handoff.md#owner-compatibility), jednak publiczny cykl życia poszczególnych aplikacji nie udostępnia jeszcze tej gwarancji.

## Informacje {#information}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron list` (alias `ls`) | Jeden wiersz na aplikację, a następnie po jednym na każdy proces topologii |
| `omnitron status` | Przegląd całego demona (aplikacje, czas działania, lider, infrastruktura) |
| `omnitron config [--json]` | Wyświetla rozwiązaną konfigurację ekosystemu |
| `omnitron init [--force]` | Zapisuje projekt startowy w bieżącym katalogu. Nadpisanie istniejącej konfiguracji wymaga potwierdzenia lub jawnego użycia `--force`. |
| `omnitron init --existing --check` | Wyświetla podgląd deklaracji frameworka i konfiguracji dla istniejącego pakietu lub przestrzeni roboczej. |
| `omnitron init --existing` | Zapisuje pustą konfigurację aplikacji i stosu na potrzeby rejestracji. |

Anulowanie monitu o nadpisanie skrótem Ctrl+C zachowuje istniejącą konfigurację i kończy działanie ze statusem `130`. Zastąpienie w trybie nieinteraktywnym wymaga flagi `--force`. Od wersji Omnitron 0.4.15 flagi `--automation`, `--database` oraz `--service` wybierają niezależne możliwości dla nowego [szablonu startowego projektu](./projects.md#choose-a-project). W przypadku istniejących przestrzeni roboczych postępuj zgodnie z [przewodnikiem po rejestracji](./projects.md#bring-an-existing-project).

**Odczytywanie wierszy podrzędnych w `omnitron list`.** Każdy wcięty wiersz odpowiada jednemu wpisowi w topologii procesów aplikacji, a dwie jego kolumny przekazują informacje, których nie odda pojedyncza liczba.

Wpis puli — deklarujący `instances > 1` — uruchamia kilka procesów, a wiersz wypisuje PID jednego z nich, dlatego wyświetla też bieżącą liczbę działających workerów: `transform (worker) ×2`. Gdy liczba ta odbiega od zadeklarowanej w topologii, jest wyświetlana na żółto jako `×1/2`; polecenie `doctor` zgłasza to samo odchylenie jako wykryty problem.

Kolumna `RST` pokazuje `-`, a nie `0`, gdy restarty dla danego wiersza nie są zliczane. Nadzorca prowadzi licznik restartów dla każdego procesu potomnego, a pula nie jest pojedynczym procesem potomnym nadzorcy, więc w przypadku wiersza puli rzetelną informacją jest brak śledzenia. Wartość `0` sprawiłaby, że „nigdy nie restartowano” oraz „nie zliczano” wyglądałyby identycznie.

Kolumna `UPTIME` oznacza czas działania procesu, którego PID jest wyświetlany w tym wierszu — nie całej aplikacji. Proces potomny zrestartowany godzinę temu w ramach aplikacji działającej od tygodnia wskaże jedną godzinę.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Polecenie korzysta z tych samych ograniczonych kolektorów co widok **System** w Console. Wskazany węzeł jest odpytywany przez uwierzytelnioną sieć mesh. Dane JSON zawierają cel, czasy zbierania, kompletność oraz pełną migawkę. Aby sprawdzić błędy poszczególnych kolektorów, przejrzyj `snapshot.unanswered`. Kod wyjścia 1 oznacza odczyt niedostępny, nieaktualny lub częściowy albo zegar hosta wysunięty zbyt daleko w przód. Dane JSON nadal zawierają każdy udany pomiar.

Uruchomienie stosu również udostępnia swój wynik w formacie JSON. Wartość `outcome: "confirmed"` wymaga działającego stosu, obecności online każdej zgłoszonej aplikacji oraz braku brakującej infrastruktury lub węzłów. Częściowa odpowiedź zawiera zasoby, których dotyczy problem, i ustawia kod wyjścia 1. Przekroczenie limitu czasu transportu pozostawia wynik niepotwierdzony. Przed ponowieniem żądania sprawdź stan stosu i historię wdrożeń.

## Monitorowanie {#monitoring}

Tryb rezydentny wykorzystuje niezależne usługi właściciela i strażnika backendu. Zobacz [wymianę backendu](./backend-handoff.md#independent-os-supervision), aby poznać zasady przygotowania, odzyskiwania po awarii, zakresu systemowego oraz granic awarii właściciela.

### `omnitron logs [app]` {#omnitron-logs-app}

Śledzi logi na bieżąco. Pomiń `[app]`, aby odczytać własny log demona.

| Opcja | Działanie |
| ----- | --------- |
| `-f, --follow` | Przesyła strumieniowo nowe wpisy |
| `-n, --lines <N>` | Wyświetla ostatnie N wpisów (domyślnie `50`) |
| `-l, --level <lvl>` | Minimalny poziom ważności dla `trace`, `debug`, `info`, `warn`, `error` lub `fatal`. Użyj `unknown` albo poziomu zdefiniowanego przez aplikację, aby uzyskać dokładne dopasowanie. |
| `-g, --grep <pattern>` | Filtruje według wyrażenia regularnego treści komunikatu |
| `--file` | Czyta z plików logów (automatyczne przełączenie awaryjne, gdy demon jest offline) |
| `--node <name-or-id>` | Odczytuje replikowane wpisy ze wskazanego zdalnego węzła figurującego w rejestrze; nigdy nie przełącza się na pliki lokalne |

Do diagnostyki produkcyjnej użyj pełnego uchwytu aplikacji:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

Flaga `--node` rozwiązuje nazwę węzła lub unikatowy prefiks identyfikatora w rejestrze i korzysta z tego samego kontraktu `OmnitronLogs.streamLogs` co Console. Opcje `--node` i `--file` wzajemnie się wykluczają. Pomiń `--node`, aby odczytać dane z maszyny lokalnej. Wyjście JSON rejestruje źródło oraz węzeł; pusty wynik nie dowodzi, że żądanie nie wystąpiło.

### `omnitron monit` {#omnitron-monit}

Interaktywny panel TUI na żywo — aplikacja terminalowa wyświetlająca w czasie rzeczywistym zużycie CPU, RSS oraz liczbę restartów dla każdego procesu. Wyjście za pomocą `q`.

### `omnitron health [app]` {#omnitron-health-app}

Zbiorczy raport kondycji na podstawie wskaźników `titan-health`.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Migawka bieżących liczników CPU, pamięci, opóźnień oraz RPC.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Sprawdza stan kondycji zgłaszany przez aplikację, zadeklarowaną gotowość oraz dostępność HTTP/TCP. Działający proces ani odpowiedź HTTP 200 nie mogą unieważnić nieudanego sprawdzenia po stronie aplikacji. Bez podania nazwy aplikacji obejmuje każdą lokalną aplikację oraz zadeklarowaną infrastrukturę stosu.

Użyj `omnitron --json health-check [app]`, aby uzyskać ten sam raport w formie ustrukturyzowanej. Zarówno tryb tekstowy, jak i tryb JSON kończą działanie ze statusem 1, gdy dowolne sprawdzenie ma status obniżonej sprawności lub nieprawidłowej kondycji; wyjście JSON zachowuje poszczególne sprawdzenia wraz z ich przyczynami.

### `omnitron discover` {#omnitron-discover}

Skanuje Docker i SSH na znanych hostach w poszukiwaniu procesów zarządzanych przez Omnitron, których nie ma jeszcze w rejestrze. Przydatne podczas migracji istniejącej floty.

## Skalowanie {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Zmienia rozmiar jednej zadeklarowanej puli procesów w działającej aplikacji typu bootstrap. Nazwa procesu jest wymagana; aplikacji klasycznych oraz procesów pojedynczych (singleton) nie można skalować. Liczba musi być dodatnią bezpieczną liczbą całkowitą. Stała pula akceptuje wartości od 1 do skonfigurowanego `maxInstances` (lub do zadeklarowanego rozmiaru, gdy maksimum nie jest skonfigurowane). Pula automatyczna zachowuje swój zadeklarowany rozmiar początkowy jako minimum i korzysta ze skonfigurowanego maksimum albo czterokrotności rozmiaru początkowego, jeśli go nie podano.

Operacja ta zmienia skład procesów w czasie działania do momentu restartu. Nie nadpisuje konfiguracji aplikacji; restart przywraca zadeklarowany rozmiar, a automatyczne skalowanie pozostaje aktywne. Wynik raportuje zaobserwowaną liczebność wybranej puli. Dla agentów polecenie `omnitron --json scale <app> <count> --process <name>` zwraca żądanie, obserwację oraz `lifetime: "until-restart"`. Jeśli wysłane żądanie przekroczy limit czasu lub jego wynik jest nieznany, przed ponowieniem próby sprawdź stan tej puli.

Właściciel musi ogłaszać możliwość `processPoolResize@1`. Starszy właściciel odrzuci żądanie bez wprowadzania zmian w aplikacji. Zaktualizowanie samego backendu nie dodaje tej możliwości do już działającego właściciela.

## Diagnostyka {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Jednorazowe sprawdzenie całej instalacji, zgłaszające problemy wraz z dowodami pozwalającymi je zidentyfikować oraz poleceniem, które je naprawia.

Polecenie odczytuje bazę danych bezpośrednio, a nie przez demona, ponieważ demon, którego schemat bazy zaginął, nadal bez problemu odpowiada na wywołania RPC.

**Co jest badane.** Identyfikator (`id`) każdego wykrytego problemu zaczyna się od nazwy obszaru, z którego pochodzi, więc poniższa tabela odpowiada liście używanej w danych wyjściowych:

| Obszar | Co jest sprawdzane |
| ------ | ------------------ |
| `daemon` | Czy odpowiada, jak szybko, czy został niedawno zrestartowany i czy agreguje metryki |
| `app` | Zarządzane aplikacje i ich podprocesy oraz porty, które deklarują, w porównaniu z portami, na których faktycznie odpowiadają |
| `disk` | Wolne miejsce w systemie plików instancji oraz kondycja macierzy Linux RAID lub dysków NVMe. [Sprawdź alert dotyczący pamięci masowej](./diagnostics.md#host-storage-health). |
| `infra` | Kontenery infrastruktury, ich kondycja, opublikowane porty oraz kontenery odłączone od stosu |
| `db` | Osiągalność, tabele wymagane przez demona, oczekujące migracje oraz tabele rozdęte (bloated), a nie jedynie duże |
| `build` | Źródła nowsze niż wynik ich budowania, źródła nigdy niezbudowane oraz demon starszy niż uruchomiona przez niego kompilacja |
| `webapp` | Czy konsola jest serwowana oraz czy jej proxy dociera do demona |
| `logs` | Jeden komunikat dominujący wśród błędów w danym dniu; dominujące powtórzenia, gdy żaden pojedynczy komunikat nie przeważa; wiersze zapisane dwukrotnie; operacja ponawiana bez limitu |
| `alerts` | Włączone reguły alertów, których wyrażenie nigdy nie może się uruchomić |
| `metrics` | Czy jakiekolwiek odczyty CPU lub pamięci w ogóle napływają |
| `project` | Konfiguracja każdego projektu wpisanego do rejestru, odczytana z pliku zamiast z demona |
| `auth` | Które metody RPC odpowiadają bez poświadczeń oraz czy demon jest osiągalny spoza tego hosta |
| `doctor` | Sprawdzenie, które zakończyło się niepowodzeniem z własnej przyczyny, dzięki czemu żadna luka nie pozostaje niezauważona |

| Opcja | Działanie |
| ----- | --------- |
| `--json` | Dane wyjściowe w formacie czytelnym dla maszyn (zobacz poniżej) |

Kod wyjścia wynosi `1`, jeśli dowolny wykryty problem ma ważność `error`, dzięki czemu polecenie sprawdza się jako bramka CI.

**Co oznacza „brak wykrytych problemów”.** Sprawdzenie, którego nie można uruchomić, jest raportowane oddzielnie od sprawdzenia, które zostało wykonane i niczego nie wykazało:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Nieosiągalna baza danych blokuje pięć sprawdzeń, a nieodpowiadający demon — siedem. Bez tej sekcji cicha luka w weryfikacji i czysty wynik wyglądałyby identycznie, mimo że kierują operatora w przeciwne strony.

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

`ok` oznacza „nic nie znaleziono”; `complete` oznacza „sprawdzono wszystko”. Bramka odczytująca wyłącznie `ok` nie jest w stanie odróżnić zdrowej instalacji od instalacji niezbadanej.

Wykryte problemy mają stabilne `id` — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` itd. Wpis w `skipped` podaje identyfikator, pod jakim dane sprawdzenie zgłosiłoby problem, albo `prefix.*`, jeśli sprawdzenie raportuje kilka identyfikatorów.

Warto znać identyfikator `project.config-unloadable`, zanim będzie potrzebny: demon odmawia uruchomienia z konfiguracją, której nie może załadować, zamiast uruchamiać się bez aplikacji, więc ten wynik przekazuje dokładnie to, o czym poinformowałoby nieudane `omnitron up` w katalogu tego projektu. Sprawdzenie odczytuje pliki zamiast odpytywać demona, ponieważ demon przechowujący konfigurację załadowaną przed kilkoma godzinami nie wie, czy plik był od tamtej pory edytowany.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Szczegółowa diagnostyka aplikacji — udostępniane usługi, podział zużycia pamięci, oczekujące żądania.

| Opcja | Działanie |
| ----- | --------- |
| `--graph` | Wyrenderuj graf zależności DI na żywo zamiast zestawienia pamięci i usług |
| `--format <mermaid|dot|json>` | Format grafu (domyślnie `mermaid`) |
| `--focus <token>` | Ogranicz graf do jednego tokenu i jego domknięcia |
| `--direction <ancestors|descendants|both>` | Kierunek domknięcia (domyślnie `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Wywołaj metodę RPC w zarządzanej aplikacji:

```bash
omnitron exec api users findById u_42
```

Argumenty są parsowane jako JSON, jeśli przypominają JSON; w przeciwnym razie są traktowane jako łańcuchy znaków.

### `omnitron env <app>` {#omnitron-env-app}

Pokaż rozwiązane zmienne środowiskowe aplikacji (po scaleniu nadpisań na poziomie projektu, stosu i samej aplikacji).

## Zdalne demony {#remote-daemons}

Stosuj te same procedury [sprawdzania ról i procesów](#check-a-running-node) zarówno dla węzłów lokalnych, jak i zdalnych.

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Dodaj węzeł zdalny do rejestru (domyślny port `9700`) |
| `omnitron remote remove <alias>` | Usuń z rejestru |
| `omnitron remote list` | Wyświetl listę węzłów zdalnych z rejestru |
| `omnitron remote status <alias>` | Sprawdź uruchomione role, obserwacje właściciela i procesy aplikacji |

## Operacje na flocie {#fleet-operations}

Agregacja danych ze wszystkich węzłów zdalnych (oraz lokalnego demona).

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron fleet status` | Status w całej flocie |
| `omnitron fleet health` | Kondycja w całej flocie |
| `omnitron fleet metrics` | Zagregowane metryki z całej floty |

Dla systemu Linux dodanego do rejestru postępuj zgodnie z opisem [dostarczania i przełączania](./cluster.md#linux-system-delivery).
W przypadku zasobów aplikacji zobacz [przygotowywanie i publikację bramy](./releases.md#prepare-gateway).

## Klaster (wybór lidera) {#cluster-leader-election}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron cluster status` | Potwierdzona rola nadrzędna (authority), powód, świeżość dzierżawy, epoka oraz operacje odgrodzone (fenced) dla odbiorcy. Obsługuje `--json` |
| `omnitron cluster step-down` | Zwolnij bieżącą dzierżawę jako administrator |

Operacje klastrowe wymagają ustawienia `cluster.enabled: true` w konfiguracji demona.

## Sekrety (szyfrowane w spoczynku) {#secrets-encrypted-at-rest}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron secret set <key>` | Zapisz sekret przy użyciu ukrytego wprowadzania w terminalu lub przez stdin |
| `omnitron secret set <key> --stdin` | Jawne wejście stdin na potrzeby automatyzacji |
| `omnitron secret get <key>` | Odczytaj odszyfrowany sekret |
| `omnitron secret list` | Wyświetl wszystkie klucze (wartości ukryte) |
| `omnitron secret delete <key>` | Usuń sekret |

Demon przechowuje zaszyfrowaną kopertę (encrypted envelope) w swoim magazynie stanu SQLite; wcześniejszy plik `~/.omnitron/secrets.enc` stanowi starsze źródło migracji. Wyłączność na zapisy do sejfu ma działający demon. Odrzucony zapis RPC nigdy nie przechodzi na bezpośrednią modyfikację jego plików.

Pomiń wartość, aby wprowadzić ją w terminalu bez wyświetlania znaków (echo), lub przekaż ją z bezpiecznego źródła na stdin. Dane wejściowe są ograniczone do 64 KiB; jeden końcowy znak LF lub CRLF jest usuwany. Puste wejście oraz sprzeczne źródła w postaci argumentu pozycyjnego i `--stdin` są odrzucane. Wartości pozycyjne pozostają kompatybilne, ale powodują wyświetlenie ostrzeżenia, ponieważ historia powłoki i argumenty procesu mogą je ujawnić. `secret get` celowo wypisuje wartość; używaj go tylko wtedy, gdy takie wyjście jest zamierzone.

Referencje przechowuj w konfiguracji projektu, na przykład `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referencje ograniczają zakres tego, która aplikacja otrzymuje daną wartość. Nie umieszczaj poświadczeń w plikach źródłowych, pakietach frontendowych ani argumentach poleceń. Szyfrowanie w spoczynku nie znosi potrzeby ochrony hasła sejfu, kopii zapasowych stanu ani konta na hoście.

Zdalne wdrożenie przesyła rozwiązaną konfigurację oraz środowisko migracji przez kanał stdin połączenia SSH narzędzia Xec, zamiast osadzać poświadczenia w argumentach poleceń. Istniejąca dzierżawa wdrożeniowa nadal odgradza (fence) te operacje. Konfiguracja węzła jest materializowana w prywatnych plikach (0600), dzięki czemu aplikacje mogą uruchamiać się ponownie niezależnie od kontrolera; administrator tego hosta może ją odczytać. Wyjście migracji korzysta ze wspólnego redaktora diagnostycznego, jednak aplikacje nadal muszą same unikać wypisywania wartości sekretów. Nieudane lub przerwane migracje nie są automatycznie ponawiane: przed podjęciem decyzji o ich ponownym uruchomieniu sprawdź ich rejestr operacji (ledger).

## Wdrażanie {#deployment}

### Wdrażanie i wycofywanie stosu {#stack-deployment-and-rollback}

Wdróż zbudowane wydanie za pomocą `omnitron stack start <project> <stack> --release <id>`. Powrót do poprzedniego wydania korzysta z tego samego przepływu pracy ze zweryfikowanym poprzednim identyfikatorem. Nadal obowiązują dopuszczenie (admission), odpowiednie sprawdzenia transferu oraz gotowość. W przypadku stosu lokalnego zobacz [Przypnij stos lokalny](./releases.md#pin-a-local-stack), aby zapoznać się z przygotowaniem, kontrolowanym przełączaniem i wycofaniem.

`omnitron deploy app` oraz `omnitron rollback` są zachowanymi odmowami: kończą działanie niezerowym kodem wyjścia bez wprowadzania zmian w aplikacjach. Ich dawna ścieżka dla pojedynczej aplikacji potrafiła zrestartować bieżący kod, ale nie mogła zainstalować żądanej wersji ani przywrócić wcześniejszego artefaktu. Odpowiadające im mutacje RPC również odmawiają wykonania, zanim zajdą zmiany w bazie danych lub procesach. Zaakceptowanie etykiety strategii w rekordzie historycznym nie oznacza wdrożenia typu rolling, blue-green ani canary.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Zbuduj artefakt aplikacji bez jego wysyłania ani uruchamiania. Aby zbudować wydanie wraz z commitami źródłowymi, manifestami i bramkami, użyj `omnitron release build`.

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

Pokaż adresy onion usług ukrytych sieci Tor dla działającego stosu. Polecenie najwyższego poziomu; bez flag.

## Infrastruktura {#infrastructure}

Zarządzaj kontenerami infrastruktury (Postgres / Redis / MinIO / niestandardowe) udostępnianymi zgodnie z `omnitronConfig.infrastructure` każdej aplikacji.

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron infra up` | Uruchom i zainicjuj wszystkie usługi infrastrukturalne |
| `omnitron infra down` | Usuń kontenery należące do bieżącej konfiguracji autonomicznej (standalone) i zachowaj ich woluminy. Starsza opcja `--volumes` jest odrzucana. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Zbadaj ten host albo rozwiąż stos z rejestru i pokaż jego lokalne kontenery lub zdalne obserwacje dla poszczególnych węzłów. [Odczytywanie inwentarza](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Wyświetl logi jednej lub wszystkich usług infrastrukturalnych |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwórz powłokę PostgreSQL lokalnego stosu lub wykonaj jednorazowo zapytanie SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwórz powłokę Redis lokalnego stosu lub wykonaj polecenie Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--dry-run]` | W autonomicznym ekosystemie rozwiąż wybrane aplikacje do skryptów migracji pakietów i uruchom każdy pakiet raz w kolejności zależności. Podejrzyj pakiety za pomocą `--dry-run`. Błąd skryptu przerywa sekwencję i wskazuje aplikację. |
| `omnitron infra reset --yes` | Odtwórz posiadane kontenery przy użyciu ich istniejących woluminów. |

Bezpośrednie mutacje infrastruktury wymagają instalacji autonomicznej (standalone). W przypadku projektów deklarujących nazwane stosy używaj cyklu życia projektu i stosu do udostępniania lub usuwania kontenerów. Węzeł włączony do klastra wymaga dopuszczenia (admission) za pośrednictwem protokołu cyklu życia klastra. Bezpośrednie operacje na kontenerach weryfikują własność i przed usunięciem używają identyfikatora Docker ID ustalonego w obserwacji.

## Potoki (automatyzacja Xec) {#pipelines-xec-automation}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron pipeline check <file>` | Zweryfikuj definicję JSON oraz jej graf zależności w trybie offline. |
| `omnitron pipeline list` | Wyświetl listę wszystkich potoków |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Utwórz definicję JSON lub zastąp jej zweryfikowaną rewizję bez nadpisywania współbieżnych zmian |
| `omnitron pipeline run <id> [--params-file <file>]` | Odczytaj bieżącą rewizję i przekaż ją do wykonania |
| `omnitron pipeline status <runId> [--json] [--output]` | Sprawdź kroki, próby, status oraz opcjonalnie zachowane dane wyjściowe |
| `omnitron pipeline cancel <runId>` | Zgłoś żądanie anulowania i poczekaj na zakończenie prowadzonego wykonania |

Wszystkie metody RPC potoków wymagają uprawnień `admin`. Parametry są danymi, a nie podstawieniami w kodzie źródłowym. Nieudane, anulowane i przerwane uruchomienia powodują niezerowy kod wyjścia polecenia statusu. Zobacz [Automatyzacja Xec](./automation.md), aby poznać definicje, limity i sposób odzyskiwania.

## Kopie zapasowe {#backups}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron backup create [database]` | Tworzy kopię zapasową jednej bazy danych lub, bez podania argumentu, każdej lokalnie aprowizowanej bazy danych stosu |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Zapisuje bieżącą zawartość obiektów jednego bucketu |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Zapisuje tożsamość onion jednego stosu |
| `omnitron backup full` | Przechodzi przez bazy danych stosów, zadeklarowane buckety MinIO, klucze Tor oraz stan demona na tym hoście |
| `omnitron backup list` | Wyświetla kopie zapasowe wraz z ich identyfikatorem, stosem, celem i bucketem |
| `omnitron backup restore <id>` | Przywraca do zapisanej lokalizacji źródłowej |
| `omnitron backup schedule <target> <cron>` | Planuje jedną bazę danych, wszystkie bazy (`all`) lub pełny przebieg (`full`) |
| `omnitron backup schedules` | Pokazuje skonfigurowane harmonogramy, ich ostatni wynik i następne uruchomienie |
| `omnitron backup unschedule <target>` | Usuwa harmonogram |

Aby pominąć jedną lokalną bazę danych w cyklicznym przebiegu `all` lub `full`, skonfiguruj
[wykluczenie bazy danych z harmonogramu](./configuration.md#scheduled-database-exclusions)
w demonie będącym właścicielem jej harmonogramu. Polecenie `omnitron backup schedules` wskazuje
bazy danych dostępne wyłącznie do ręcznego tworzenia kopii zapasowych. Jego wyjście JSON zawiera wczytane pole
`scheduledDatabaseExclusions` oraz `excludedDatabases` dla każdego przebiegu. Ręczne wywołanie
`omnitron backup create catalog/dev/cache` nadal wykonuje zrzut wybranej bazy danych.

W przypadku kopii zapasowych zasobów podawaj jawnie projekt i stos. Infrastruktura zachowana
w czasie, gdy procesy zapisujące aplikacji są zatrzymane, pozostaje adresowalna. Demon weryfikuje
własność kontenera i używa jego niezmiennego identyfikatora. Indeks archiwów zapisuje
projekt, stos i bucket; przywracanie odmawia użycia niedostępnej lokalizacji źródłowej zamiast
wybierać inny stos. Starsze archiwa bez metadanych pochodzenia wymagają dokładnie
jednego kwalifikującego się celu lokalnego. Starsze archiwa obiektów odnoszą się do bucketu `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Tworzenie kopii oraz przywracanie wymagają uprawnień administratora. Klienci CLI i Console współdzielą
kontrakt Netron `OmnitronBackups`; metoda `createArtifactBackup` przyjmuje
`{ project, stack, kind: 'storage-objects', bucket }` lub
`{ project, stack, kind: 'tor-keys' }`.

Przebieg `full` raportuje każdy cel niezależnie, włącznie z niezadeklarowanymi listami
bucketów i błędami. Obejmuje zasoby aprowizowane w odbierającym demonie;
nie kontaktuje się automatycznie ze zdalnymi demonami. Lista bucketów MinIO pochodzi
z zadeklarowanych w stosie `buckets`. Jawne przechwytywanie artefaktów może wskazać inny
bucket w tej samej aprowizowanej usłudze.

Zawartość obiektów jest przesyłana strumieniowo przez współdzielony potok kopii zapasowych z ograniczoną współbieżnością.
Każda operacja ma własny prywatny katalog poświadczeń; poświadczenia nie pojawiają się w
argumentach poleceń na hoście. Migawka jest publikowana dopiero po transferze i walidacji
archiwum. Zmiany na liście obiektów w trakcie kopiowania, nieobsługiwane nazwy obiektów oraz nazwy
kolidujące na przenośnym systemie plików powodują jawny błąd.

Te archiwa obiektów zachowują bieżące bajty, bez historii wersji S3, polityk,
metadanych obiektów ani tagów. Pełny przebieg nie jest atomową migawką obejmującą wiele usług.
Gdy wymagana jest spójność na poziomie aplikacji, wstrzymaj procesy zapisujące. Przywracanie nadpisuje
zarchiwizowane klucze, pozostawia pozostałe klucze nienaruszone i wymaga istniejącego bucketu. Jeśli przywracanie
zostanie przerwane, uzgodnij stan miejsca docelowego przed wznowieniem procesów zapisujących.

Zrzuty baz danych korzystają z prywatnego pliku przejściowego i jednego limitu czasu dla procesu lokalnego,
kompresji, zapisu plików oraz publikacji. Domyślny budżet czasowy transferu bazy danych wynosi
30 minut na zrzut lub przywracanie. Konfiguruje się go osobno dla każdego demona, zgodnie z opisem w sekcji
[polityka kopii zapasowych baz danych](./configuration.md#database-backup-policy). Plik docelowy
jest tworzony na wyłączność; istniejący plik nigdy nie zostaje nadpisany. Zawartość pliku oraz
katalog nadrzędny są synchronizowane przed potwierdzeniem pomyślnej publikacji. Jeśli publikacji
lub indeksowania nie można potwierdzić, kompletny plik docelowy jest zachowywany, a błąd
wskazuje plik i niepewność co do stanu. Sprawdź tę ścieżkę oraz indeks kopii zapasowych przed
powtórzeniem operacji.

Historyczne rekordy `.meta.json` są usuwane dopiero wtedy, gdy indeks SQLite trwale
potwierdzi tę samą tożsamość i metadane. Błąd bazy danych, konfliktujący rekord lub
niepowodzenie usunięcia pliku zachowują źródło do późniejszego ponowienia. Chroni to indeks;
nie weryfikuje jednak, czy archiwum pozwala przywrócić dane aplikacji.

Nieudane żądania, częściowe przechwycenie oraz pusty przebieg przechwytywania zwracają niezerowy kod
wyjścia CLI. Mutacje przywracania i harmonogramów wymagają pozytywnego potwierdzenia.
Polecenia odczytu odróżniają brak danych diagnostycznych od pustego indeksu i nadal
pokazują nieobjęte ochroną stosy, gdy nie ma kopii zapasowych ani harmonogramów. Wcześniejszy nieudany
przebieg z harmonogramu pozostaje ostrzeżeniem w skądinąd pomyślnym zapytaniu o status.

`omnitron backup schedules` raportuje efektywny budżet czasowy transferu bazy danych obok
harmonogramów i ich ostatnich wyników; `--json` zwraca te same dane diagnostyczne.
Wyczerpany budżet oznacza nieudaną operację, nigdy częściową udaną kopię zapasową.
Przywracania PostgreSQL ignorują osobiste pliki startowe `psql` i zatrzymują się na pierwszym błędzie
SQL. Ani błąd SQL, ani przekroczenie limitu czasu nie wycofują instrukcji już zastosowanych w
bazie docelowej: przywracanie nie stanowi pojedynczej transakcji. Utrzymuj procesy zapisujące zatrzymane i
sprawdź miejsce docelowe przed podjęciem decyzji o ponownym przywracaniu lub odzyskiwaniu
w inny sposób.

Zakończenie działania lokalnego klienta Docker nie dowodzi, że jego polecenie wewnątrz kontenera
zostało zatrzymane. Potok raportuje nierozstrzygnięte czyszczenie zamiast twierdzić, że proces się zakończył.
Budżet bazy danych dotyczy każdego zrzutu lub przywracania PostgreSQL na tym demonie;
transfery S3 i archiwa Tor mają osobne limity. Nadpisania dla poszczególnych baz danych oraz
zweryfikowane zakończenie wykonywania polecenia wewnątrz kontenera nie są zaimplementowane.

### Sprawdzanie i uzgadnianie pojedynczej operacji {#backup-operation-recovery}

**Dostępne od Omnitron 0.4.13.** Te polecenia udostępniają istniejący
kontrakt operacji `OmnitronBackups`. Korzystają z tych samych potwierdzeń co kontroler;
nie ma osobnego rejestru zadań CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` wyświetla listę niezakończonych prób utworzenia kopii zapasowej i przywrócenia. Z pełnym UUID
odczytuje daną próbę wraz z jej historią stanów końcowych. Inspekcja jest operacją wyłącznie do odczytu.
Anulowanie i uzgodnienie wymagają uprawnień administratora oraz dokładnej rewizji,
która została odczytana podczas inspekcji. Nieaktualna rewizja kończy się błędem bez pobierania nowszej wersji i
powtarzania akcji.

`reconcile` obserwuje to samo wykonanie; nigdy nie powtarza zrzutu ani przywracania.
`cancel` prosi właściciela o zatrzymanie tej próby i oczekuje na potwierdzenie w ograniczonym czasie.
Pomyślne uzgodnienie może zwrócić kopię zapasową o statusie **failed**: oznacza to, że potwierdzono zatrzymanie
jej wykonania, a nie że utworzono archiwum. Niezakończony lub nieznany
wynik zwraca niezerowy kod wyjścia oraz `BACKUP_OUTCOME_UNCONFIRMED`, z pełnym
potwierdzeniem w błędzie JSON. Nieprzejrzana próba zachowuje swoją blokadę zasobu. Żadne z tych poleceń nie promuje
niekompletnego archiwum ani nie wymyśla identyfikatora kontenera, gdy jego utworzenie nie zostało potwierdzone.

W backendzie zbudowanym z kompilacji `982499fb` transfer bazy danych, którego czas upłynął, otrzymuje
kod `BACKUP_DEADLINE_EXCEEDED`. Przed podjęciem działań odczytaj pole `state`. Potwierdzenie `failed`
oznacza, że wykonanie dobiegło końca. Potwierdzenie `unknown` oznacza, że limit czasu
upłynął, a wykonanie nadal wymaga uzgodnienia. UUID operacji łączy
potwierdzenie z informacjami diagnostycznymi demona zawierającymi fazę transferu oraz rozmiar
archiwum w bajtach. We wcześniejszych kompilacjach sprawdź pasujący przebieg z harmonogramu lub błąd demona,
gdy potwierdzenie zgłasza jedynie `BACKUP_FAILED`.

### Przegląd nieznanej kopii zapasowej {#backup-unknown-review}

**Dostępne od Omnitron 0.4.13.** Gdy uzgodnienie przez executor nie pozwala ustalić
wyniku kopii zapasowej bazy danych, administrator może użyć `omnitron backup acknowledge`,
aby zezwolić na nową kopię zapasową bez twierdzenia, że poprzednia powiodła się, nie powiodła się lub została zatrzymana:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Polecenie zapisuje uwierzytelnionego aktora, powód, znacznik czasu oraz przejrzaną
rewizję w oryginalnym potwierdzeniu. Jego stan pozostaje `unknown`; nie ma
dowodu ukończenia ani poświadczonego archiwum. Istniejące archiwa i nierozwiązane pliki
przejściowe pozostają nienaruszone. Stary identyfikator operacji nie może zostać ponownie uruchomiony. **Nowy** identyfikator kopii zapasowej może
przejąć bazę danych, podczas gdy przywracanie i inne operacje zmieniające ten zasób pozostają zablokowane,
dopóki natywne uzgodnienie nie potwierdzi, że stare wykonanie zostało zatrzymane lub nie istnieje.
Kontroler odmawia przeglądu, gdy nadal jest właścicielem próby lub przygotowuje
przekazanie środowiska uruchomieniowego. `backup operations` nadal wyświetla przejrzane nieznane próby.

Zerowy kod wyjścia potwierdza wyłącznie, że przegląd został zatwierdzony. Po przerwanej
odpowiedzi sprawdź oryginalne potwierdzenie zamiast powtarzać decyzję z
nowszą rewizją. Anulowanie i uzgadnianie zachowują własne sprawdzenia wyników.

W przypadku kontrolera starszego niż to RPC flaga `--offline` korzysta z tego samego dziennika operacji.
Wymaga zatrzymania wszystkich zarządzanych usług w ramach zwykłego cyklu życia,
czystego zamknięcia widniejącego w zapisie właściciela wraz z dowodami natywnych procesów oraz wybranego środowiska uruchomieniowego,
które obsługuje przegląd kopii zapasowych. Polecenie samo **nie** zatrzymuje usług. Przygotuj
okno serwisowe i plan wycofania przed użyciem tej ścieżki; standardowe polecenie online
nie wymaga zatrzymywania na kontrolerze obsługującym tę funkcję.

Po zapisaniu przeglądu wybór środowiska uruchomieniowego, wymiana backendu oraz odzyskiwanie
odrzucają kontroler, który nie potrafi zachować jego historii ani ograniczenia przywracania.
Wycofanie musi zachować kompatybilny backend, nawet jeśli wydania aplikacji lub
właściciel wykonania powrócą do poprzednich wersji. Jest to decyzja dopuszczenia,
a nie naprawa brakującego potwierdzenia wykonania.

Harmonogramy utrzymują się między restartami demona; nie uruchamiają się, gdy demon nie działa.
Aktywne przechwytywanie, przywracanie oraz zaplanowana retencja blokują przekazanie backendu. Przygotowanie
wstrzymuje przyjmowanie zadań z harmonogramu, a przerwane przekazanie ponownie uzbraja utrwalone harmonogramy.

Omnitron 0.4.9 izoluje również jawne operacje `OmnitronBackups.deleteBackup`.
Usuwanie archiwów jest asynchroniczne, więc kasowanie dużych plików nie zatrzymuje
RPC ani sygnałów heartbeat. Przywracanie i usuwanie jednego archiwum są szeregowane; niezależne
archiwa pozostają niezależne. Usunięcie jest potwierdzane dopiero po usunięciu plików oraz
wpisu w indeksie. W razie błędu sprawdź zgłoszony identyfikator przed ponowieniem:
pliki mogą już nie istnieć, podczas gdy indeks zachowuje informację o niedokończonym czyszczeniu.
Wyświetlanie listy nigdy nie kończy takiego usunięcia w sposób niejawny.

## Kubernetes {#kubernetes}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Wyświetla listę podów Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Skaluje wdrożenie (Deployment) |

## Węzły (maszyny infrastrukturalne) {#nodes-infrastructure-machines}

Rejestruje maszyny fizyczne lub wirtualne na potrzeby operacji na flocie i
zdalnych wdrożeń. W przeciwieństwie do `remote daemons`, węzły to cele SSH,
na których demon może działać, ale nie musi.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Lista węzłów w rejestrze i ostatnio zaobserwowana łączność. `--json` zwraca pełne identyfikatory w `data.nodes`. |
| `omnitron node add ...` | Dodaje węzeł do rejestru (zobacz flagi poniżej) |
| `omnitron node update <id> ...` | Aktualizuje węzeł |
| `omnitron node remove <id>` (alias `rm`) | Usuwa węzeł |
| `omnitron node check [id]` | Sprawdzenie łączności (wszystkie węzły, jeśli pominięto identyfikator) |
| `omnitron node ssh-keys` | Wyświetla dostępne klucze SSH z `~/.ssh/` |
| `omnitron node reconcile <node>` | Sprawdza historyczne niezweryfikowane metryki; tylko dla administratora |
| `omnitron node alert-drill <node> [--reconnect]` | Kolejkuje i weryfikuje [oznaczony incydent testowy](./observability.md#alert-drill) z jednego przyłączonego procesu roboczego. Wymaga uprawnień administratora. |

Do automatyzacji floty używaj `omnitron --json node list`. Każdy węzeł zawiera pełny identyfikator, punkty końcowe, środowisko uruchomieniowe, tagi oraz najnowszy status. Status `null` oznacza, że kontroler nie ma jeszcze żadnej obserwacji. To samo polecenie działa również ze starszymi kontrolerami.

Na potrzeby uwierzytelniania kluczem SSH rejestr węzłów przechowuje odwołanie do pliku albo zaszyfrowany klucz prywatny. Podczas odczytu lub edycji węzła dla klucza osadzonego wyświetlana jest opcja **Keep stored key**. Zmiana hosta, portu lub konta SSH węzła wymaga jawnego wskazania poświadczeń. Istniejące klucze osadzone są przenoszone do sejfu podczas uruchamiania. Jeśli sejf jest niedostępny, oryginalne poświadczenie zostaje zachowane do celów odzyskiwania, a kontroler zgłasza oczekującą migrację.

Polecenie `node reconcile` działa w trybie tylko do odczytu, chyba że podano flagę
`--restore`. Porównuje ono zachowane próbki źródłowe z bazą PostgreSQL przy użyciu
oryginalnego znacznika czasu, wartości i znormalizowanych etykiet. Pasujące próbki
są wykorzystywane ponownie; brakujące próbki są odtwarzane w ramach trwałej
transakcji zapisu w Titan. Źródło akceptuje dowód dopiero po zatwierdzeniu tej transakcji.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

Flaga `--pages` przyjmuje domyślnie `1` i akceptuje zakres `1..2000`; strona zawiera
maksymalnie 256 wpisów oraz 2 MiB. Wyjście JSON zawiera liczniki, nierozstrzygnięte
wiersze źródłowe oraz obiekt `continuation`. Wznawiaj pola `after`, `through` i `epoch`
za pomocą flag `--after`, `--through` i `--epoch`. Po nieudanym potwierdzeniu ponów
próbę z tym samym kursorem. Powtórzenie zakończonej naprawy nie tworzy nowych próbek.

Źródło musi obsługiwać protokół uzgadniania. Starszy węzeł bez niezweryfikowanych
wpisów odpowiada operacją pustą (no-op). W przypadku starszego węzła z lukami w danych
przygotuj zgodną aktualizację lub zweryfikowany proces konserwacyjny; polecenie nie
wykonuje po cichu kodu przez SSH. Zobacz [uzgadnianie historycznych potwierdzeń metryk](./cluster.md#reconcile-historical-metric-receipts).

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

Z flagą `--ssh-secret-stdin` interaktywny terminal wyświetla zamaskowany monit: **Enter**
zatwierdza hasło lub hasło klucza, a **Ctrl+C** anuluje operację bez wprowadzania zmian w węźle.
Potok jest odczytywany aż do EOF; jeden końcowy znak LF/CRLF jest usuwany, natomiast spacje są zachowywane.
Rozmiar wejścia jest ograniczony do 64 KiB. Sekrety nigdy nie są przekazywane jako argumenty wiersza poleceń.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

W przypadku `node update` sekret dotyczy metody uwierzytelniania zapisanej dla tego węzła,
chyba że `--ssh-auth` jawnie ją zmienia. Dzięki temu istniejący węzeł uwierzytelniany kluczem
przyjmuje hasło do klucza bez konieczności powtarzania `--ssh-auth key`.

## Webapp (interfejs Console) {#webapp-console-ui}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron webapp build` | Buduje pakiet React + Vite |
| `omnitron webapp start [-f]` | Uruchamia Console i włącza autostart; `-f, --force` jawnie zastępuje kontener należący do tej instancji |
| `omnitron webapp stop` | Zatrzymuje Console tej instancji i wyłącza autostart |
| `omnitron webapp status` | Odczytuje stan kontenera i opublikowany adres |
| `omnitron webapp open` | Otwiera Console, uruchamiając go tymczasowo w razie potrzeby bez zmiany autostartu |

Omnitron 0.4.13 zapewnia jeden wspólny cykl życia Console dla CLI oraz demona.
Uruchamianie korzysta z lokalnego gniazda administratora obsługującego demona oraz
jego skonfigurowanych portów i polityki publikacji. Polecenia status i stop sprawdzają
Dockera niezależnie, więc awaria backendu nie uniemożliwia zatrzymania jego Console.
Aktywna, zweryfikowana aktualizacja środowiska uruchomieniowego rezerwuje zmiany w Console
do czasu, aż jej potwierdzenie osiągnie stan końcowy.
Te lokalne operacje cyklu życia wykorzystują natywne blokady systemowe macOS/Linux.

Wszystkie pięć poleceń obsługuje globalną flagę `--json`. Wyjście polecenia build
zawiera pola `distPath` oraz `durationMs`; wyjście podprocesu budującego jest przechwytywane.
Polecenie start raportuje zaobserwowane `running`, `healthy`, `port`, `url` oraz `autoStart`;
stop raportuje `stopped` i `autoStart`. Wartość `null` dla `autoStart` oznacza, że nie istniała
zapisana konfiguracja demona do zaktualizowania. Polecenie open czeka na program uruchamiający
przeglądarkę systemową i raportuje `browserOpened` oraz informację, czy najpierw uruchomiło Console.

Błędy cyklu życia rozróżniają `outcome: "not-started"` (na przykład brak demona),
`"unknown"` (operacja na kontenerze nie powiodła się i mogła wprowadzić częściowe zmiany)
oraz `"applied"` (akcja Console zakończyła się powodzeniem, ale kolejny krok, taki jak
otwarcie przeglądarki systemowej, nie powiódł się). Wynik `applied` nie oznacza wycofania
zmian. Przed ponowną próbą sprawdź stan za pomocą `omnitron --json webapp status`.


## Baza wiedzy (MCP) {#knowledge-base-mcp}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron kb mcp` | Uruchamia serwer MCP stdio dla asystentów AI |
| `omnitron kb index [--full] [--watch]` | Ponownie indeksuje bazę wiedzy |
| `omnitron kb status` | Kondycja i statystyki indeksu bazy wiedzy |
| `omnitron kb query <question>` | Testuje zapytanie w bazie wiedzy |

## Kody wyjścia {#exit-codes}

| Kod | Znaczenie |
| ---- | ------- |
| `0`  | Sukces |
| `1`  | Ogólny błąd (błąd RPC, błąd konfiguracji itp.) |
| `2`  | Demon nieosiągalny |
| `3`  | Autoryzacja nie powiodła się |

W połączeniu z wyjściem `--json` w zupełności wystarcza to do sterowania dowolnym
potokiem CI lub potokiem agentowym.

## Wskazówki {#tips}

- **`omnitron --json status | jq ...`** — przekieruj wyjście do `jq` na potrzeby
  dowolnego skryptowego sprawdzenia.
- **`omnitron logs my-app -f --grep error`** — zawęź śledzenie logów do
  często występującego wzorca.
- **`omnitron exec my-app users findById '"u_42"'`** — zwróć uwagę na ciąg
  JSON w cudzysłowie użyty jako argument.
- **`omnitron status` przed `up`** — sprawdzenie, co już działa,
  zapobiega przypadkowemu podwójnemu uruchomieniu.
- **`omnitron --json`** w przepływach agentowych — nigdy nie parsuj
  stylowanego wyjścia; nie jest ono stabilne.

## Wydania {#releases}

`omnitron release` buduje i weryfikuje artefakty z commitów projektu oraz
środowiska uruchomieniowego. Zobacz [Wydania i weryfikacja](./releases.md), aby poznać
polecenia budowania, atestacji, przesyłania do magazynu artefaktów oraz retencji.

Użyj `omnitron release status <project>`, aby zobaczyć bieżące stany stosów,
osiągalność węzłów oraz liczbę aplikacji obok ich ostatnio zapisanych wdrożeń.
Flaga `--json` zwraca ten sam zestaw dowodów. Kod wyjścia `2` sygnalizuje niepełną
odpowiedź, w tym niezgłoszoną bieżącą tożsamość wydania; nie należy tego traktować
jako „nic nie wdrożono”. Polecenia `release list` i `show` opisują artefakty kontrolera
oraz historię audytu, a nie potwierdzenie, że te artefakty są obecnie uruchomione.

Polecenie `omnitron release status <project> --inspect-installed` dodaje jawną inspekcję
tylko do odczytu zachowanych archiwów każdego stosu, modułu rozruchowego oraz zgłoszonej
kompilacji frameworka. Nie restartuje ono aplikacji ani nie zmienia ich dowodów uruchomienia.
Suma SHA-256 archiwum oraz liczba bajtów identyfikują każde pasujące wydanie z katalogu;
modyfikacje, niejednoznaczne dopasowania i niedostępne backendy węzłów pozostają widoczne.
Wyjście JSON umieszcza te wyniki w polu `installed`, oddzielnie od zweryfikowanych potwierdzeń
uruchomienia i historii audytu. Zgodny moduł rozruchowy stanowi sprawdzenie częściowe, a nie
dowód na całość zainstalowanego lub załadowanego kodu. Operacja jest dostępna dla użytkowników
z rolą obserwatora i jest ograniczona limitami węzłów, archiwów oraz czasu.

## Dodatkowe polecenia operacyjne {#additional-operational-commands}

| Polecenie | Zachowanie i ważne opcje |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uruchamia narzędzie kont projektu na zdalnym stosie. `--username` tworzy konto i zapisuje wygenerowane hasło w sejfie; `--show` i `--census` służą do jego inspekcji. `--remove` wymaga podania identyfikatora konta. Model ról oraz implementację narzędzia dostarcza projekt. |
| `omnitron stack maintenance <project> <stack> [action]` | Domyślnie odczytuje blokadę konserwacyjną bramki. `on --minutes 15` ustawia ograniczoną czasowo blokadę; `off` ją zwalnia. |
| `omnitron remote restart <alias> <app>` | Restartuje wskazaną aplikację na zdalnym demonie z rejestru. |
| `omnitron fleet rollout import <runtimes...>` | Przyjmuje zapieczętowane kompilacje Linux na koncie kontrolera. Identyczne importy ponownie wykorzystują niezmienny wpis w katalogu. |
| `omnitron fleet rollout builds` | Wyświetla commity z katalogu, architektury, wersje Node i skróty. Obsługuje `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Zapisuje partię i rozpoczyna kwalifikację. `--stage` dystrybuuje pasujące kompilacje z katalogu. `--apply` przesyła plan po zakwalifikowaniu każdego węzła. `--wait` śledzi kwalifikację lub aktywację. Użyj `--request-id <uuid>` do idempotentnego przesyłania. |
| `omnitron fleet rollout apply <id>` | Rozpoczyna zweryfikowaną, zarządzaną aktualizację backendu w zaplanowanej kolejności. |
| `omnitron fleet rollout status [id]` | Odczytuje zapisany plan oraz wynik dla każdego serwera. Użyj `--wait`, aby śledzić postęp. |
| `omnitron fleet rollout reconcile <id>` | Weryfikuje niepewny wynik w oparciu o bieżące dowody z węzła. |
| `omnitron fleet upgrade [nodes...]` | Buduje i instaluje Omnitron na węzłach zapisanych w rejestrze. Zacznij od `--dry-run`; `--keep` steruje liczbą zachowywanych wersji. Brudne drzewo robocze wymaga `--allow-dirty`. |
| `omnitron secret generate <key>` | Generuje sekret w sejfie bez wypisywania jego wartości. `--bytes` przyjmuje 16–1024, domyślnie 32; `--encoding` przyjmuje `base64`, `base64url` lub `hex`. |
| `omnitron secret copy <from> <to>` | Kopiuje wartość między kluczami w sejfie bez jej wypisywania. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generuje sparowane hasło RPC oraz wartość uwierzytelniania `bitcoind`. Wymaga `--user-key` oraz `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Sprawdza usługi zdalnego hosta bez ich modyfikowania. Opcjonalne powtarzalne selektory: `--unit`, `--path`, `--snap`, `--config`. Klucze konfiguracyjne poświadczeń są odrzucane. |
| `omnitron audit` | Wyświetla zmiany płaszczyzny sterowania od najnowszych. Filtruj za pomocą `--action`, `--resource`, `--actor` i `--before`. Kontynuuj stronę za pomocą `--before-id <entry-id>`; nie łącz obu opcji kursora. `--limit` przyjmuje 1–500, domyślnie 50. |

Tryby czyszczenia kont należą do narzędzia projektu: `--leftovers` wykonuje
inwentaryzację, `--leftovers rehearse` prezentuje podgląd usunięcia w wycofywanych transakcjach,
a `--leftovers apply` zleca zatwierdzone usunięcie. Przed zastosowaniem czyszczenia
sprawdź wyniki inwentaryzacji oraz politykę projektu.

Potwierdzenia planu floty udostępniają pole `backupOperations` dla każdego celu.
Przed zastosowaniem planu CLI i Console wyświetlają ich identyfikatory, rewizje oraz
zasoby. Ukończone archiwa pozostają dostępne. Zakończona próba nie wymaga anulowania;
zmienione lub nowe aktywne próby wymagają ponownego przeglądu. Automatyczne wycofanie
nie ma uprawnień do anulowania kopii zapasowych rozpoczętych po zaplanowaniu.

## Odzyskiwanie floty i ingress hosta {#fleet-recovery-and-host-ingress}

Polecenie `omnitron fleet recover <node> <receipt>` zleca wybranemu węzłowi odzyskanie
aktywacji pakietu na podstawie potwierdzenia. Użyj potwierdzenia wygenerowanego przez odpowiednią
operację; odzyskiwanie nie jest nowym wydaniem ani poleceniem do wdrażania dowolnych plików.

`omnitron infra ingress` zarządza ingresem należącym do hosta niezależnie od stosów
aplikacji. `status` odczytuje skonfigurowaną i obserwowaną generację; `recover` odzyskuje
przerwaną publikację. Operacje sterowane manifestem wykorzystują oczekiwaną generację
do weryfikacji compare-and-swap, dzięki czemu nieaktualny plan nie może nadpisać nowszego stanu właściciela.
Sprawdź `omnitron infra ingress --help`, aby poznać dostępne operacje, i dostarcz
manifest JSON należący do docelowego hosta oraz właściciela.

Aby przeprowadzić kontrolowane okno serwisowe, zachowaj domeny właściciela, TLS oraz
zarezerwowane porty i użyj `[{ "path": "/", "deny": 503 }]` dla lokalizacji każdej trasy.
Zweryfikuj i zastosuj zmianę przed modyfikacją jego usług lub montowań statycznych. HTTPS zwraca
`503`, `Retry-After: 60` oraz `Cache-Control: no-store`; pozostali właściciele zachowują swoje
trasy. Zachowaj poprzednią generację oraz rewizję właściciela dla trybu serwisowego na potrzeby
`infra ingress restore`. Otwórz ruch dopiero po przejściu prywatnych testów gotowości.
Przywrócenie konfiguracji ingress zmienia routing, a nie procesy czy dane aplikacji. Tryb serwisowy
utrzymuje się między restartami demona aż do jawnej publikacji lub przywrócenia.

## Dostęp do Console i interaktywne SSH {#console-access-and-interactive-ssh}

Polecenia `omnitron access` i `omnitron terminal` korzystają z tych samych usług i polityk co Console.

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

Zobacz [Dostęp do Console](./access.md), aby dowiedzieć się więcej o wprowadzaniu haseł, stronicowaniu kont i atomowych zmianach ról. Zobacz [Przestrzeń robocza SSH](./terminal.md), aby zapoznać się z niezależnie weryfikowanymi przypięciami hostów (host pins), własnością sesji oraz rozłączaniem za pomocą `Ctrl+]`.

| Polecenie | Wynik |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Podpisz zweryfikowaną rejestrację na hoście uruchomieniowym offline. Podaj `--key-file` i `--output`, aby zapisać publiczną podpisaną rejestrację. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Efektywne uprawnienia RPC z działającego demona |
| `omnitron access users` | Bezpieczny katalog kont z kursorem kontynuacji |
| `omnitron access create` | Utwórz konto z hasłem wczytanym z ukrytego monitu lub ze standardowego wejścia (stdin) |
| `omnitron access role` | Zmiana roli typu compare-and-swap i unieważnienie sesji |
| `omnitron access revoke` | Unieważnij sesje konta |
| `omnitron node ssh-key` | Sprawdź lub jawnie zaufaj odciskowi klucza hosta |
| `omnitron node ssh` | Interaktywna powłoka przez Xec |
| `omnitron terminal list` | Wyświetl sesje należące do bieżącego wywołującego |
| `omnitron terminal close` | Zamknij własny terminal |

## Przestrzeń robocza plików {#file-workspace}

Polecenie `omnitron files` współdzieli audytowaną usługę plików Console. Dostępne podpolecenia to `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` oraz `upload-abort`. Wszystkie obsługują `--json`; kontrolowane mutacje używają obserwowanej wartości `--version`. Dla pojedynczego katalogu `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` jawnie wybiera plik archiwum lub odtworzony folder; `archive-formats --node <source> --to-node <destination>` sonduje parę węzłów. Zobacz [Przestrzeń robocza plików](./files.md), aby poznać flagi, przykłady, własność, limity i odzyskiwanie.

Wyjście JSON poleceń zatrzymania i statusu stosu zawiera trwałe pole `stopOperation` z potwierdzeniem dla każdego węzła.
Utracona odpowiedź pozostaje niepotwierdzona, a CLI kończy działanie z błędem, dopóki każdy wymagany węzeł
nie potwierdzi zatrzymania. Zobacz [potwierdzone zatrzymania stosu](./projects.md#confirmed-stack-stops),
aby poznać zasady ponawiania prób, istniejące powiązania alokacji oraz wymagania wstępne aktualizacji.

## Zobacz także {#see-also}

- [Architektura](./architecture.md) — za co odpowiada każdy komponent
- [Demon](./daemon.md) — co w rzeczywistości robią polecenia `up` / `down`
- [Dokumentacja usług](./services-reference.md) — warstwa RPC, do której odwołuje się każde
  polecenie CLI
- [Console](./console.md) — odpowiednik graficzny (GUI)
