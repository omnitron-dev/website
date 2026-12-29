---
sidebar_position: 3
id: "pl/omnitron/cli"
slug: "/pl/docs/omnitron/cli"
title: "Dokumentacja CLI"
description: "Wyszukaj polecenia według zadania, sprawdź, na co zezwala przegląd, i znajdź odpowiedni przewodnik operatora."
locale: "pl"
canonicalId: "omnitron/cli"
canonicalSha256: "39aace3766add286"
---

# Dokumentacja CLI {#cli-reference}

`omnitron <command>` to pojedynczy plik wykonywalny. Polecenia zarządzania
korzystają z Netron RPC przez `~/.omnitron/daemon.sock`. Lokalne polecenia
budowania, konfiguracji i migracji działają w procesie CLI; migracje aplikacji
można uruchomić bez działającego demona.

Użyj `omnitron <group> <command> --help`, aby sprawdzić opcje dostępne w swojej instalacji. Ta strona odpowiada [rewizji źródłowej w indeksie API](../reference/api-index.mdx). Niektóre polecenia wymagają nowszego kontrolera niż ten z opublikowanego pakietu.

## Sprawdzanie działającego węzła {#check-a-running-node}

Zacznij od sprawdzeń tylko do odczytu. Zastąp `edge` nazwą z listy.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Co chcesz sprawdzić | Gdzie szukać |
| --- | --- |
| Który kod wysłał żądanie? | Wersja CLI pochodzi z maszyny uruchamiającej polecenie, nawet w przypadku żądania zdalnego. |
| Czy zaktualizował się cały węzeł? | Porównaj pakiet i commit Git w każdym wierszu backendu, właściciela i guardiana. Przekazanie backendu może pozostawić pozostałe role na wcześniejszej kompilacji. |
| Czy obserwacja jest aktualna? | Przed interpretacją stanu procesu sprawdź **Owner RPC**, wiek obserwacji oraz epokę właściciela. |
| Dlaczego działająca aplikacja nie ma PID? | Grupa może obejmować kilka procesów. Poszerz okno terminala i odczytaj wcięte wiersze procesów, aby zobaczyć ich nazwy, stany i wartości PID. Myślnik oznacza, że dla danego wiersza nie podano PID. |
| Czy aplikacja jest gotowa do obsługi żądań? | Użyj `omnitron stack status <project> <stack>`, aby sprawdzić stan zdrowia i potwierdzenie wydania. Proces w stanie online nadal może czekać na zależność. |

Starsze węzły równorzędne mogą pomijać wersję lub procesy potomne. Traktuj `not reported` jako brak danych potwierdzających. W automatyzacji uruchom `omnitron --json remote status edge` i przeanalizuj zwrócone role oraz generacje aplikacji.

## Inspekcja jednego stosu {#inspect-one-stack}

Wybierz pytanie i wpisz nazwy z `omnitron stack list`. Ten kreator
jedynie formatuje polecenia tylko do odczytu. Nazwy pozostają w przeglądarce.
Uruchom wygenerowane polecenie samodzielnie wobec wybranego kontrolera.

<StackInspection hydrate="visible" locale="pl" />

Na przykład zacznij od migawki, a następnie poczekaj na dwie poprawne obserwacje
tych samych procesów. Zmień `reports` i `dev` na nazwę swojego projektu i stosu.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Dlaczego czekać dwa razy?** Między obserwacjami nowy proces zastępczy może przejść w stan online.
CLI sprawdza generację, PID i licznik restartów każdego procesu, a także
potwierdzenia wydania, uruchomienia i infrastruktury. Zmiana tożsamości
rozpoczyna nową parę obserwacji. Przekroczenie limitu czasu pozostawia stos bez zmian.

Jeśli brakuje wymagania wstępnego, [sprawdź planowane zmiany](#stack-management)
przed podjęciem decyzji o uruchomieniu. W przypadku transferu zdalnego porównaj operację
z [zapisem wdrożenia](#trace-a-deployment). Możesz również
[sprawdzić ten sam zakres w Console](./console.md#workspace-and-stack-scope).

## Opcje globalne {#global-options}

| Opcja / zmienna środowiskowa              | Efekt                                                                |
| ----------------------------------------- | -------------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON do przetwarzania maszynowego; wyłącza wskaźniki postępu i style |
| `--version`                               | Wyświetla wersję CLI                                                 |
| `--help`                                  | Pomoc dla konkretnego polecenia                                      |

Polecenia obsługujące `--json` zwracają jeden wynik `{ "ok": true, "data": ... }`
na stdout; błędy mają postać `{ "ok": false, "error": ... }` na stderr. Wyjście
maszynowe jest jawnym kontraktem akcji. Nieobsługiwane polecenia odrzucają tę flagę
**przed załadowaniem lub wykonaniem swojej akcji**, z kodem wyjścia `2`, kodem
`JSON_OUTPUT_UNSUPPORTED` i `outcome: "not-started"`; nie wykonują operacji,
by dopiero później zgłosić problem z formatem wyjścia. Dotyczy to również
`OMNITRON_OUTPUT=json`, zagnieżdżonych poleceń i aliasów.

Polecenie zadeklarowane jako JSON, które zakończy się bez wyniku, zgłasza
`JSON_OUTPUT_CONTRACT_VIOLATION` i `outcome: "unknown"`. Jego operacja mogła
się zakończyć: sprawdź stan przed ponowieniem próby. Polecenia o skończonym czasie działania
walidują swoje wyjście i opróżniają bufory stdout oraz stderr przed zakończeniem, dzięki czemu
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
| **Zdalne instancje** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [dostarczanie systemu Linux](./cluster.md#linux-system-delivery), [przygotowanie gateway](./releases.md#prepare-gateway) |
| **Klaster** | `cluster status`, `cluster step-down` |
| **Sekrety** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Wdrożenia** | `deploy [project]`, `deploy build` |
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

## Przestrzeń robocza topologii {#topology-workspace}

`omnitron topology refresh <project> [stack]` jawnie zapisuje deklaracje
zależności startowych w prywatnej bazie SQLite bez uruchamiania aplikacji. Wymaga
uprawnień administratora, korzysta z oddzielnych, ograniczonych procesów odczytu
i zwraca błędy dla poszczególnych aplikacji, zachowując ostatnie poprawne metadane.
Odczyt grafu pozostaje dostępny dla przeglądających. Odśwież dane po przebudowie
aplikacji lub zależności; sprawdź czasy źródła i przechwycenia oraz ostrzeżenia
o pokryciu za pomocą `project topology` lub `topology show`.

Użyj `omnitron topology refresh <project> <stack> --release <id>`, aby odczytać
deklaracje przygotowanego kandydata dla niezależnie zarządzanego stosu lokalnego.
Administrator może je przechwycić w trakcie działania poprzedniego wydania. Zobacz
[przygotowywanie wydania lokalnego](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` odczytuje skonfigurowane, docelowe
i obserwowane rozmieszczenie. `export` zapisuje przenośny JSON;
`draft <project> <stack> <file>` zapisuje szkic chroniony rewizją;
`plan` go waliduje; `apply <project> <stack> <plan-id>` akceptuje ten cel. Akceptacja
nie zmienia konfiguracji wykonywalnej ani nie uruchamia migracji. Zobacz
[przegląd topologii, uprawnienia i ograniczenia](./topology.md).

## Migracje bazy danych {#database-migrations}

`omnitron migrate [status|verify|up|down]` domyślnie używa pliku `omnitron.migrations.ts`.
`--config` wybiera konfigurację; `--daemon` jawnie wybiera bazę danych demona.
`up --dry-run` wyświetla podgląd, `up --to NAME` wybiera prefiks, a `down --steps N`
cofa sufiks. `verify` kończy działanie kodem 2, gdy spójność jest nieznana lub niezgodna.
Bezpośrednie `up` i `down` wymagają samodzielnej instalacji. Do zmiany schematu
klastrowego kontrolera użyj objętego przeglądem przepływu pracy schematu backendu.
Zobacz [konfiguracja i odzyskiwanie migracji](./migrations.md).

## Wymiana backendu {#backend-replacement}

`backend status --json` informuje, czy działający demon obsługuje wykonanie rezydentne. `backend upgrade <sealed-dist> --check` weryfikuje kandydata i artefakt wycofania. Bez `--check` zastępuje wyłącznie backend w trybie rezydentnym. `backend abort <checkpoint>` anuluje przygotowanie przed wygaszeniem; `backend recover <checkpoint>` odmawia przerwania pracy niepowiązanego, działającego backendu, może natomiast uzgodnić zweryfikowanego następcę, gdy publikacja wyboru startowego została przerwana. Przekaż `--check` (`omnitron --json backend recover <checkpoint> --check`), aby wykonać inspekcję przerwanej aktywacji w trybie tylko do odczytu, gdy publiczne API backendu jest niedostępne; `--check` nigdy nie przyznaje kontroli, nie zapisuje potwierdzeń ani nie uruchamia backendu. W przypadku zarządzanej instalacji użytkownika w systemie macOS, której przywrócone, przygotowane źródło opublikowało certyfikat gotowości, a następnie zakończyło działanie w stanie wstrzymania `unconfirmed`, uruchom `omnitron --json backend recover --certified-source --check`, aby sprawdzić certyfikowany rekord, oraz `omnitron --json backend recover --certified-source --review <sha256>`, aby autoryzować kontynuację w ramach tego samego wydania, nie łącząc tej opcji z argumentem punktu kontrolnego ani innymi flagami odzyskiwania. Przekazanie `--review` wraz z pozycyjnym punktem kontrolnym jest odrzucane, dzięki czemu inspekcja nie może przypadkowo uruchomić odzyskiwania.

Polecenie `omnitron backend install <sealed-runtime>` kopiuje zweryfikowane wydanie do trwałej pamięci bez aktywacji. `omnitron backend installation --json` zgłasza jego wybór startowy i niedokończoną aktywację. `omnitron backend select <sha256>` wybiera zainstalowane wydanie wyłącznie wtedy, gdy backend oraz właściciel wykonania są zatrzymani. Działające instalacje korzystają z `backend upgrade`; polecenie to zatwierdza wybór po osiągnięciu gotowości i zachowuje możliwość wycofania. Stabilny program uruchamiający (launcher) to `$OMNITRON_HOME/runtime/bin/omnitron`.

Program uruchamiający podąża za wybranym CLI, zachowując jednocześnie osobny bootstrap zarządzający na potrzeby odzyskiwania. Jeśli poprzednia aktualizacja pozostawiła program uruchamiający na starszym wydaniu, uruchom `omnitron backend launcher --json` za pomocą bieżącego CLI. Weryfikuje to wybrane, zainstalowane środowisko uruchomieniowe i atomowo odświeża program uruchamiający pod blokadą instalacji. Polecenie nie wybiera innego backendu, nie restartuje usług ani aplikacji oraz odrzuca niedokończoną aktywację. Rutynowe wywołania pomocy i wersji odczytują prywatny wybór bez powtarzania pełnej procedury dopuszczenia artefaktu backendu; uruchomienia backendu oraz przejścia nadal weryfikują kompletne zapieczętowane środowisko uruchomieniowe.

Przed zaplanowaniem restartu właściciela zainstaluj kandydata, a następnie uruchom jego CLI względem tej instancji.

```sh
omnitron --json backend select <installed-sha256> --check
```

Wynik wskazuje bieżące i proponowane wydanie oraz zakres migracji. Sprawdzenie to można uruchomić, gdy aplikacje działają. Wybór powtarza kontrole pod blokadą instalacji po zatrzymaniu backendu i właściciela. Niezależnie nadzorowany worker z wyłączoną koordynacją klastra porównuje swój kompletny rejestr migracji SQLite w obu wydaniach. Kontrolery, przyłączone workery oraz instalacje bez potwierdzonej roli zarządzanej porównują oba rejestry. Zmienione migracje workera wymagają osobnego przejścia danych. Pomyślne sprawdzenie wyboru na zimno nie potwierdza zgodności z działającym właścicielem. Do podjęcia tej decyzji użyj `backend upgrade --check`.

Przegląd backendu na ciepło wymaga `backendHandoffReviewProtocol: 1` na kontrolerze i w usłudze guardian. `backend upgrade <sealed-dist> --check --json` zwraca informacje o objętym przeglądem kontrolerze, skrócie konfiguracji oraz dokładnych próbach kopii zapasowej. Zastosowanie aktualizacji może anulować wyłącznie te własne próby poprzez ich rewizje w dzienniku. Kandydat nadal weryfikuje zamrożony punkt kontrolny przed wygaszeniem; przegląd nie publikuje certyfikatu odzyskiwania. Nieznane wyniki oraz nowe próby kopii zapasowej blokują przejście. Samodzielna aktualizacja pobiera w ramach tego polecenia świeże dopuszczenie; osobne `--check` jest inspekcją, a nie trwałym zatwierdzeniem. Plany floty oraz local-sync zachowują swoje zweryfikowane w przeglądzie uprawnienia między wywołaniami.

W przypadku obsługiwanych usług niezależnych polecenie `omnitron backend guardian prepare <sealed-runtime>` zapisuje prywatny plan przejścia. `omnitron backend guardian apply <plan>` stosuje go lub wznawia, zachowując właściciela wykonania oraz procesy aplikacji. Istniejące wydanie backendu zostaje przywrócone pod zaktualizowaną usługą guardian.

`omnitron backend schema prepare <sealed-runtime>` odczytuje bazę danych master i zapisuje plan dla jawnie przejrzanych, zgodnych rozszerzeń. `omnitron backend schema apply <plan>` stosuje go lub wznawia pod współdzieloną blokadą migracji. Po wycofaniu polecenie `prepare <sealed-runtime> --from-plan <applied-plan>` wiąże to samo już zastosowane rozszerzenie z poprawionym kandydatem, sprawdzając oryginalne środowiska uruchomieniowe oraz dokładną historię bazy danych. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` wymaga dokładnie tego zastosowanego planu przy aktualizacji lub wycofaniu między jego dwoma zapieczętowanymi wydaniami. Starsze mostki, zmienione definicje, obce bazy danych oraz lokalne przejścia schematu węzła są odrzucane.

**Od wersji Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` dopuszcza wybór na zimno po już zastosowanym rozszerzeniu bazy master. Sprawdza prywatne, opublikowane potwierdzenie, oryginalne zapieczętowane wydania, rzeczywistą bazę danych oraz pełną historię migracji. Późniejszy kandydat musi mieć dokładnie takie samo drzewo migracji bazy master i węzła jak wydanie docelowe planu. Polecenie wyłącznie sprawdza bazę danych; nie stosuje migracji ani nie zatwierdza nowego rozszerzenia. Faktyczny wybór nadal wymaga zatrzymanego backendu i właściciela. `--check` wykonuje także zwykły przegląd infrastruktury i może odmówić, dopóki inna operacja pozostaje nierozstrzygnięta.

Do uruchomienia `backend upgrade --check` użyj CLI kandydata. Sprawdza ono zadeklarowane kontrakty cyklu życia właściciela przed drenowaniem lub delegowaniem; niezgodny właściciel wymaga zaplanowanego przejścia właściciela. `backend status --json` zawiera pole `execution.ownerCapabilities`, gdy backend je raportuje.

### Odzyskiwanie po awarii właściciela wykonania {#recover-after-an-execution-owner-crash}

Nieczyste zakończenie pracy właściciela może pozostawić działające procesy aplikacji. Nowy właściciel nie może przejąć ich natywnych uchwytów procesów, a zwykłe uruchomienie odrzuca potwierdzenie nieczystego zamknięcia z tego samego rozruchu systemu. Zachowaj dowody awarii i przygotuj specyficzne dla węzła drenowanie oraz wycofanie przed zatrzymaniem pozostałych aplikacji.

W systemie macOS z launchd lub w systemie Linux z usługami systemowymi systemd polecenie `omnitron backend owner-reconcile prepare <worker-pids>` pieczętuje prywatny plan odzyskiwania. Podaj każdy zapisany przed awarią identyfikator PID aplikacji, workera oraz procesu potomnego jako listę rozdzielaną przecinkami, włącznie z procesami spoza środowiska Node. Plan wiąże czasy życia procesów, rozruch hosta, skonfigurowane usługi, dziennik kontrolera oraz potwierdzenie nieczystego zamknięcia właściciela. Linux zapisuje również skonfigurowane grupy cgroup; macOS zapisuje domenę launchd, natywną sesję rozruchu, zaobserwowane procesy potomne oraz ich zachowane grupy procesów. Polecenie zapisuje wyłącznie prywatne rekordy planu i pieczęci; nie otwiera SQLite, nie zatrzymuje usług ani nie wysyła sygnałów do aplikacji. Zmienione lub starsze niezapieczętowane plany wymagają ponownego przygotowania.

Po osobno zatwierdzonym drenowaniu polecenie `omnitron backend owner-reconcile acknowledge <absolute-plan>` wymaga, aby stare tożsamości właściciela zakończyły działanie, obie skonfigurowane usługi były zatrzymane, zaobserwowane grupy własności były puste, każdy zapisany czas życia procesu wygasł, a gniazda wykonania były nieobecne w jądrze systemu. Nieznane lub niekompletne obserwacje, zmieniona konfiguracja, dziennik, sesja rozruchu lub plan uniemożliwiają odzyskiwanie. Usunąć można wyłącznie gniazdo właściciela, którego nieaktualność udowodniono. Oryginalne potwierdzenie nieczystego zamknięcia jest archiwizowane; nigdy nie jest modyfikowane tak, aby wskazywało na czyste zamknięcie.

W systemie macOS dowód ten obejmuje dostarczone tożsamości, zaobserwowane procesy potomne oraz zachowane grupy procesów. Zwykli użytkownicy launchd nie mają izolacji odpowiadającej grupom cgroup: proces już odłączony, przejęty przez innego rodzica (reparented) i niezapisany w tej kohorcie nie może zostać niezawodnie wykryty. Uwzględnij niezależnie zapisane procesy potomne i przeprowadź audyt drenowania; nie traktuj pustego wyniku wyszukiwania po nazwie procesu jako dowodu. Wszystkie natywne obserwacje za pomocą `ps`, `launchctl`, `sysctl` oraz `lsof` muszą zakończyć się powodzeniem.

Bariera rozruchowa w systemie macOS wykorzystuje `kern.bootsessionuuid`, współdzielony z inspekcją czasu życia procesów. Historyczny tekst `kern.boottime` może ulegać dryfowi podczas ciągłej pracy tego samego jądra; zmiana znacznika czasu nigdy nie dowodzi ponownego uruchomienia systemu. Starsze potwierdzenie nieczystego zamknięcia wymaga jawnego uzgodnienia nawet wtedy, gdy jego tekst się różni. Nowy plan wiąże bieżący UUID, zachowując jednocześnie kompletne oryginalne potwierdzenie i jego skrót (hash). Stare plany oparte na tekście czasu rozruchu muszą zostać przygotowane ponownie. Rzeczywiście czyste starsze potwierdzenia nadal kwalifikują się do normalnego uruchomienia. Starsze lub uszkodzone tożsamości procesu zapisującego logi pozostają niepotwierdzone, dopóki ich PID działa; diagnostyka wyjaśnia tę niepewność, a odzyskiwanie przebiega dalej dopiero po natywnym potwierdzeniu zakończenia procesu.

Zgodny właściciel zastępczy zużywa potwierdzenie uzgodnienia jednorazowo pod blokadą jądra przed uruchomieniem aplikacji. Linux używa `flock`; macOS używa natywnego `lockf`. Node zachowuje zablokowany deskryptor pliku po zakończeniu pracy procesu pomocniczego; zakończenie procesu zwalnia blokadę bez usuwania pliku blokady ani polegania na nieaktualnym identyfikatorze PID. Trwały zapis zużycia zapobiega również ponownemu użyciu (replay), gdy końcowa publikacja potwierdzenia uzgodnienia nie powiedzie się. Te prywatne rekordy chronią przed przypadkowymi wyścigami i przerwanym odzyskiwaniem; nie stanowią one poświadczeń przeciwko innemu procesowi działającemu z tym samym identyfikatorem UID w systemie plików.

Nieudane uruchomienie wymaga nowego planu oraz świeżych natywnych dowodów. Starsze środowisko uruchomieniowe bez tego kontraktu odzyskiwania może zostać przywrócone dopiero po tym, jak wersja zastępcza wykona rzeczywiście czyste zamknięcie. Nie należy obiecywać bezwarunkowego wycofania do starszego pliku binarnego po kolejnej awarii właściciela. Automatyczne przejmowanie osieroconych procesów nie jest zaimplementowane.

Zobacz [wymagania, pierwsze przejście i odzyskiwanie](./backend-handoff.md).

## Lokalne aktualizacje środowiska uruchomieniowego {#local-runtime-updates}

`omnitron runtime` odpowiada za weryfikację natywnych artefaktów. `omnitron runtime update`
odpowiada za poddane przeglądowi przejście lokalnego nadzoru, Console i zapisanych stosów.

| Polecenie | Rezultat |
| --- | --- |
| `omnitron runtime verify <directory>` | Weryfikuje zapieczętowane pliki, dowiązania, bity wykonywalności i zgodność z hostem bez uruchamiania kandydata |
| `omnitron runtime update prepare <runtime>` | Instaluje zweryfikowanego kandydata oraz zapisuje bieżącą instalację, wybory stosów, infrastrukturę i plan odzyskiwania |
| `omnitron runtime update apply <digest>` | Ponownie sprawdza i jednokrotnie stosuje dokładnie ten plan SHA-256 |
| `omnitron runtime update status [digest]` | Odczytuje trwałe potwierdzenie w trybie offline. Podanie skrótu sprawdza również zainstalowanego kandydata. |
| `omnitron runtime update reconcile <digest>` | Akceptuje w pełni zaobserwowanego obsługującego kandydata bez zatrzymywania, uruchamiania ani ponawiania operacji |
| `omnitron runtime update recover <digest>` | Zwalnia przerwane dopuszczenie przed wyłączeniem albo przywraca i sprawdza poprzednią instalację po przejściu procesów |
| `omnitron runtime update reserve <directory>` | Zgłasza tymczasowy obszar roboczy kompilacji pod lokalną blokadą czyszczenia przed rozpoczęciem kompilacji |
| `omnitron runtime update discard <directory>` | Zwalnia i usuwa zgłoszony tymczasowy obszar roboczy kompilacji, gdy nie jest już potrzebny |

Ustaw `OMNITRON_UPDATE_PROGRESS=1`, aby podczas działania `omnitron --json runtime update`
emitować na strumień stderr zdarzenia postępu rozdzielone znakami nowej linii.
W przypadku niezmienionego zakresu deweloperskiego w czystej kopii roboczej Omnitron
polecenie `pnpm exec xec update local-auto --status` sprawdza bieżące potwierdzenie,
a `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` pozwala podejrzeć lub
zastosować kolejny zakwalifikowany commit za pośrednictwem `local-sync`.

Aby sprawdzić postęp lokalnej aktualizacji, uruchom `omnitron runtime update status`.
Agenty mogą użyć `omnitron --json runtime update status --journal`,
aby odczytać potwierdzenie nawet wtedy, gdy demon nie działa lub kandydat jest niedostępny.
Pole `receipt.phaseEnteredAt` zapisuje moment pierwszego wejścia aktualizatora w każdą fazę.
Aby uzyskać zweryfikowaną ścieżkę pliku wykonywalnego, wywołaj `omnitron --json runtime update status <digest>`.

Uruchom Xec z czystej kopii roboczej Omnitron, aby przygotować aktualizację.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Przed zastosowaniem aktualizacji przejrzyj zwrócony zakres, warunki gotowości i
ograniczenia odzyskiwania. Polecenie `pnpm exec xec update local-sync --review <digest>`
przeprowadza przejście i może zrestartować wymienione aplikacje. Po przerwaniu
odpowiedzi sprawdź `pnpm exec xec update local-sync --status`; nie powtarzaj
niepewnej operacji. Jeśli kandydat obsługuje już stan objęty przeglądem,
użyj `pnpm exec xec update local-sync --review <digest> --reconcile`.
Przywracanie wykonuje `pnpm exec xec update local-sync --review <digest> --rollback`.
Katalog pamięci podręcznej musi być prywatny dla bieżącego użytkownika. Xec
ponownie wykorzystuje zweryfikowane środowisko uruchomieniowe dla tego samego
commita i natywnego producenta Node; zmieniona kopia robocza wymaga nowego
przygotowania. W kopii deweloperskiej wykrywa także ukończoną lokalną
kompilację wydania dla dokładnie tego samego commita, platformy, architektury
i wersji Node. Bajty są weryfikowane lokalnie przed użyciem, bez kolejnej
kompilacji, kopiowania archiwum ani żądania do CI. Nieprawidłowy wybrany
artefakt nie przechodzi weryfikacji zamiast po cichu przełączać się na inną
kompilację. Przygotowanie nie aktywuje środowiska uruchomieniowego.

**Od Omnitron 0.4.13:** przygotowanie hosta zachowuje lokalny dla procesu
dowód systemu plików dla zweryfikowanego celu. Ponowne użycie sprawdza
tożsamość, uprawnienia, właściciela i czas zmiany każdego wpisu bez ponownego
odczytywania tej samej zawartości. Zmieniony plik, dowiązanie lub manifest
unieważniają ten dowód; przywrócenie starych bajtów nie przywraca jego ważności.
Nowy proces lub osobna kopia przechodzą niezależną weryfikację. Zserializowana
ścieżka i skrót SHA-256 nigdy nie uprawniają do pominięcia weryfikacji.

Pakowanie kopiuje jednocześnie do czterech niezależnych pakietów. Instalacja
opróżnia bufory jednocześnie dla maksymalnie 16 zwykłych plików, a następnie
dla katalogów po ich elementach potomnych. Każda faza czeka na zakończenie
dopuszczonych operacji wejścia/wyjścia przed zwróceniem błędu, a instalacja
jest publikowana dopiero po pomyślnej weryfikacji i utrwaleniu danych. Te
ograniczenia zmniejszają ilość pracy szeregowej bez zmiany warunków
dopuszczenia dla kopii zapasowych, stanu bieżącego ani wycofywania zmian.

W kompilacjach repozytorium Omnitron zawierających `1ffcb13c` polecenie
`local-stage` zwraca potwierdzenie instalacji natychmiast po zainstalowaniu
zapieczętowanego środowiska uruchomieniowego. Polecenie `local-sync` zwraca
przygotowany plan do przeglądu. Oddzielny proces odzyskuje tymczasowy katalog
kompilacji. Podczas sprawdzania czyszczenia zachowaj tę samą wartość
`OMNITRON_DEV_CACHE`.

Uruchom `pnpm exec xec update local-cleanup --status`, aby sprawdzić każdy
zgłoszony obszar roboczy, jego ostatnią próbę usunięcia oraz ewentualne błędy.
Po przerwaniu uruchom `pnpm exec xec update local-cleanup`, aby wznowić proces.
Worker sprawdza tożsamość katalogu i blokadę kompilacji przed jego usunięciem.
Zainstalowane środowisko uruchomieniowe i potwierdzenie aktualizacji pozostają
dostępne przez cały czas trwania czyszczenia.

Przygotowanie ma charakter tylko do odczytu względem działających zadań.
Jego plan wskazuje dokładne próby wykonania kopii zapasowych będące lokalną
własnością, które zastosowanie aktualizacji może anulować. Operacje przywracania,
nieznane wyniki oraz operacje bez potwierdzonej lokalnej własności nadal blokują
dopuszczenie; nigdy nie są traktowane jako pomyślne anulowanie.

Stan zdrowia przygotowanej aplikacji pozostaje dolnym progiem akceptacji aż
do weryfikacji końcowej. Podczas `apply` gorszy stan zdrowia jest odrzucany
przed dopuszczeniem lub zmianami procesów; plan objęty przeglądem nie jest
zastępowany słabszym punktem odniesienia. Sama poprawa zachowuje skrót planu.
Inne zmiany — w tym generacja aplikacji, konfiguracja, role i infrastruktura —
nadal wymagają dotychczasowych kontroli. Podglądy infrastruktury dla zimnego
startu walidują zachowane generacje bram z kopii roboczej projektu i oznaczają
odmowy typowanymi kodami `issue` (`inspection-unavailable`, `ownership-unverified`,
`unhealthy`, `peer-unverified`, `peer-unhealthy`), dzięki czemu usługa równorzędna
w złym stanie zdrowia lub niezweryfikowana jest raportowana oddzielnie od samej bramy.
Nie sprawia to, że rotacja workerów staje się zgodna z wcześniejszym planem.
Zobacz [granice implementacji i aktywacji](./backend-handoff.md#choose-the-update-mechanism).

Prywatna migawka restartu zachowuje pełny skrót integralności. Porównywanie
intencji restartu wyklucza wyłącznie znaczniki czasu `loadedAt` projektu, dzięki
czemu ponowne wczytanie identycznych definicji nie unieważnia planu.
Konfiguracja, kolejność uruchamiania, środowisko, wybory wydań oraz tożsamości
właściciela i inwentarza pozostają powiązane z planem.

Akceptacja końcowa obserwuje role, aplikacje, stan zdrowia, obserwatory źródeł,
zachowane definicje uruchamiania, Console oraz natywne kontenery w ramach jednego
15-minutowego limitu czasu. Jawnie oczekująca obserwacja uruchomienia lub
gotowości może ustabilizować się w ramach tego budżetu czasu. Zmieniona intencja
lub obca własność skutkują natychmiastową odmową. Utracony odczyt lub wygasła
obserwacja zapisują stan `recovery-required` bez automatycznego wycofywania
potencjalnie zdrowego kandydata. Sprawdź potwierdzenie i uzgodnij pełny stan
obsługującej instalacji albo zażądaj odzyskiwania; żadna z tych operacji nie
powtarza niepewnego uruchomienia.

CLI zbudowane z commitem `af43c7e3` zgłasza przekroczony limit czasu w polu
`details.timeoutMs`. Gdy podsystem dostarczył oczekującą obserwację,
`details.lastObservation` wskazuje jej etap, przyczynę oraz ewentualny zgłoszony
PID. Ta sama przyczyna pojawia się w `receipt.error` podczas sprawdzania
aktualizacji w trybie offline. Obserwacja `console` może wskazać oczekującą
publikację Console. Obserwacja `applications` może podać nazwę aplikacji
oczekującej na nową generację procesu.

Zastosowanie skrótu objętego przeglądem najpierw zapisuje stan `draining`.
W kompilacjach zawierających `d52ccdde` plan z `consolePublication` alokuje
nowy kontener nginx w czasie, gdy bieżąca Console i aplikacje obsługują ruch.
Jego natywny identyfikator, port, konfiguracja i zamontowana kompilacja muszą
odpowiadać planowi. Potwierdzenie zapisuje moment rozpoczęcia i zakończenia
alokacji w `consoleAllocation.target`. Gdy stara Console zwolni swój adres,
kontroler uruchamia dokładnie ten sam kontener i odczytuje jego znacznik
kompilacji przez HTTP. Utracona odpowiedź Dockera jest uzgadniana względem
zapisanego identyfikatora.

Na instancji macOS z kompilacją `d52ccdde` proces launchd może zakończyć
zatrzymywanie usługi, podczas gdy jej pierwotny kontener nginx nadal zajmuje
nazwę i port Console. W takim przypadku aktualizacja zgłasza
`The canonical Console belongs to another allocation` i wstrzymuje uruchamianie
aplikacji. Ten sam błąd może zablokować odzyskiwanie w tej kompilacji. Przed
zaplanowaniem odzyskiwania wspomaganego przez operatora sprawdź pierwotny
identyfikator w `plan.consolePublication.containerId`, potwierdzenie alokacji
oraz kompilację serwowaną przez HTTP. Zachowaj istniejący kontener i jego
konfigurację do czasu ustalenia tożsamości obsługującej instancji.

Koordynator zbudowany z `d1068168` weryfikuje, który kontener zajmuje nazwę
publiczną po nadzorowanym wyłączeniu. Przed uruchomieniem wybranego kontrolera
zwalnia on poprzednika objętego przeglądem według jego pełnego identyfikatora
Dockera. Jeśli Docker utraci odpowiedź, odzyskiwanie obserwuje ten identyfikator
na podstawie tego samego potwierdzenia wycofania. Inny kontener pod nazwą
publiczną blokuje operację. Ponowne sprawdzenie gotowej alokacji zachowuje
moment, w którym po raz pierwszy osiągnęła gotowość.

Przy dopuszczeniu kontroler wstrzymuje nowe kopie zapasowe i może anulować
nieukończone próby wymienione w planie. Próba, która już się zakończyła, jest
obserwowana bez jej ponownego uruchamiania. Następnie kontroler wymaga świeżego
certyfikatu odzyskiwania oraz niezmienionej intencji restartu przed zatrzymaniem
jakiegokolwiek procesu. Nowa próba wykonania kopii zapasowej lub zmieniona
aktywna rewizja wymagają nowego przeglądu. Obsługujący kontroler rozgłasza
`runtimeRestartAdmissionProtocol: 1` dla tego kontraktu dopuszczenia.

Wstrzymanie pozostaje w mocy po wymianie backendu: nowy kontroler odczytuje
to samo natywne potwierdzenie aktualizacji przed przywróceniem harmonogramów
i dopuszczeniem efektów kopii zapasowych. Zapisane harmonogramy wznawiają
działanie po utrwaleniu stanu `accepted`, `rolled-back` lub `aborted`, nawet
jeśli odpowiedź CLI została utracona. W czasie wstrzymania pojedynczy obserwator
o ograniczonym zakresie ponownie sprawdza potwierdzenie po jednej sekundzie.
Nigdy nie czyści on nieznanych roszczeń dotyczących kopii zapasowych ani nie
nadpisuje harmonogramów operatora. Polecenie `omnitron backup schedules` zgłasza
wstrzymanie; jego pole JSON `admission` zawiera skrót i fazę aktualizacji albo
przyczynę `unconfirmed`, jeśli brakuje dowodów lub są one nieprawidłowe.

Jeśli dopuszczenie nie powiedzie się przed wyłączeniem, aktualizacja zwalnia
własne wstrzymanie i zapisuje stan `aborted`; aplikacje działają dalej bez
restartu wycofującego zmiany. Utracone potwierdzenie zwolnienia pozostawia w
potwierdzeniu stan `draining`. Odzyskiwanie tej fazy zwalnia wyłącznie
dopuszczenie tego samego planu, bez zatrzymywania ani przywracania aplikacji.
Polecenie `omnitron backend status` nadal raportuje całą aktywność i blokady
odzyskiwania.

Backend wycofywania zmian musi również obsługiwać uruchamianie stosu objęte
przeglądem, chyba że każdy stos ma już dokładnie ten zapisany przegląd
zachowania infrastruktury. Zainstalowanie nowego kandydata nie dodaje tej
możliwości do poprzedniego środowiska uruchomieniowego. W przypadku starszej
instalacji najpierw sprawdź przejście samego backendu poleceniem
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Po przejrzeniu i aktywacji tego przejścia ponownie przygotuj `local-sync`.
Krok dotyczący samego backendu zachowuje właściciela i aplikacje; kolejny
plan lokalny obejmuje ich restart i zachowuje zaktualizowany backend na potrzeby
wycofania zmian właściciela. Zobacz [przekazanie backendu](./backend-handoff.md),
aby poznać jego zakres i kontrakt odzyskiwania.

Weryfikatory programistyczne importują `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` lub
`runtimeDigestRecord` z `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` zwraca sprawdzenie `assertUnchanged()` dla zweryfikowanej
migawki systemu plików (`RuntimeArtifact`). Zmieniona migawka unieważnia dowód;
nie jest on trwałym upoważnieniem do wykonania ani aktywacji.

## Śledzenie wdrożenia {#trace-a-deployment}

Otwórz **Projects → Deployments** i wybierz docelowy stos. Dopasuj identyfikator wydania i odbiorcę do śledzonej operacji. Zakończony transfer potwierdza jedynie dostarczenie. Przed zamknięciem okna sprawdź uruchomienie oraz kondycję każdej generacji.

| Etap | Polecenie i dowody |
| --- | --- |
| Budowanie | `omnitron release plan-build <project> <stack>` zapisuje definicję Pipeline dla wybranego wydawcy oraz przypiętych commitów projektu i frameworka. Przejrzyj wygenerowany plik przed jego zapisaniem. |
| Inspekcja | `omnitron pipeline show <id>` odczytuje zapisaną definicję wraz z wartościami zmiennych środowiskowych. Zachowaj wynik w poufności. Dla konkretnego uruchomienia użyj `omnitron pipeline status <runId>`. |
| Weryfikacja kopii odzyskiwania | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` weryfikuje zatrzymaną kopię PostgreSQL i MinIO na przypisanych węzłach. |
| Próba migracji | `omnitron stack prepare-rehearsal <project> <stack> <release>` wykorzystuje uruchomienie weryfikacji fizycznej. Następnie `omnitron stack rehearse-migrations <project> <stack> <release>` uruchamia zweryfikowany spis aplikacji na tej prywatnej kopii. |
| Test powrotu po zapisach | `omnitron stack plan-recovery <project> <stack> <release>` tworzy definicję powiązaną z wydaniem powrotnym, commitem sondy i węzłem QA. Jej krok QA uruchamia `omnitron pipeline qualify-recovery` z przypiętym weryfikatorem i danymi wejściowymi. |
| Sprawdzenie dopuszczenia | `omnitron stack check-release <project> <stack> <release>` informuje, czy cel akceptuje to wydanie. Przejrzyj jego blokery, zanim cokolwiek zatrzymasz. |

### Odzyskiwanie utraconej odpowiedzi {#recover-a-lost-reply}

Najpierw sprawdź pierwotne uruchomienie poleceniem `omnitron pipeline reconcile <runId>`. Uzgadnianie odczytuje potwierdzenia odbioru. Sam brak odpowiedzi nie pozwala określić, czy odbiorca już podjął działanie.

- Dla wybranego wydania **potwierdź działające generacje** poleceniem `omnitron stack confirm-start <project> <stack>`. Podaj pierwotne `--release`, skrót `--manifest` oraz `--node-id`. Sprawdza to działające aplikacje bez uruchamiania kolejnej kopii.
- Dla pełnego zatrzymania **potwierdź pierwotną operację** poleceniem `omnitron stack confirm-stop <project> <stack>`. Dopasuj `--operation`, `--source-node` i `--source-host` do przejrzanego zatrzymania.
- W przypadku przerwanej lokalnej aktualizacji polecenie `omnitron runtime update resume-apps <digest> <project> <stack>` wyświetla podgląd aplikacji pominiętych po niepowodzeniu warunku wstępnego. Zweryfikuj proponowaną listę przed podaniem `--review`.

### Sprawdzanie przerwanej instalacji {#inspect-an-interrupted-installation}

W przypadku przerwanego etapu pasywnego użyj `omnitron fleet rollout inspect-stage-fence <node>` z wykwalifikowanym inspektorem. Odpowiadającym mu poleceniem administratora Linux jest `omnitron service inspect-stage-fence`. Zachowaj obserwację i zweryfikuj dowody dotyczące hosta oraz ponownego uruchomienia, zanim użyjesz `omnitron fleet rollout recover-stage-fence` lub jego lokalnego odpowiednika `omnitron service recover-stage-fence`.

Polecenie `omnitron service recover-installation` sprawdza niedziałający instalator i jego dzierżawę. Wycofuj wyłącznie zweryfikowaną dzierżawę na przyłączonej instancji. Wewnętrzny krok `omnitron fleet retain-bundles` należy do nadzorowanego przepływu pracy. Zachowaj jego potwierdzenie razem z uruchomieniem.

## Cykl życia demona {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Uruchamia demona w tle. Automatycznie wykrywa plik
`omnitron.config.ts` w bieżącym katalogu roboczym lub dowolnym
katalogu nadrzędnym.

| Opcja                        | Działanie                                                             |
| ---------------------------- | --------------------------------------------------------------------- |
| `-c, --config <path>`        | Jawna ścieżka do pliku `omnitron.config.ts`                           |
| `-p, --project <name>`       | Początkowa nazwa projektu (domyślnie: automatyczne wykrywanie z CWD)  |
| `-f, --foreground`           | Uruchom demona podłączonego do terminala lub nadzorcy                 |
| `--no-infra`                 | Pomiń udostępnianie infrastruktury Docker                             |
| `--no-watch`                 | Wyłącz obserwowanie plików w całym demonie                            |
| `--master`                   | Pierwsze uruchomienie: skonfiguruj jako master w klastrze             |
| `--slave [host:port]`        | Pierwsze uruchomienie: skonfiguruj jako slave; opcjonalny adres mastera |
| `--webapp` / `--no-webapp`   | Włącz lub wyłącz automatyczne uruchamianie interfejsu konsoli         |

Uruchomienie na pierwszym planie przekazuje sterowanie do cyklu życia demona, a nie do procedury zakończenia CLI. Proces kontynuuje obsługę RPC po zakończeniu inicjalizacji; jego zamykaniem zajmuje się Titan. Jeśli demon już działa, kolejne wywołanie `up --foreground` zgłasza ten stan i kończy działanie bez uruchamiania drugiego kontrolera.

### `omnitron down` {#omnitron-down}

Zatrzymuje demona — łagodnie zatrzymuje każdy nadzorowany projekt, stos
i kontener infrastruktury należący do tej samodzielnej instalacji. Obsługuje globalną
opcję `--json` i kończy działanie kodem niezerowym, jeśli zatrzymanie się nie powiedzie lub nie można połączyć się z demonem.

### `omnitron release preflight` {#omnitron-release-preflight}

Sprawdza dostępność narzędzi budowania, skonfigurowaną pojemność buildera, aktywne
i zakolejkowane zadania oraz obsługę publikacji we współdzielonym magazynie. Obsługuje `--json` dla bramek CI
lub potoków.

### `omnitron release builds [project]` {#omnitron-release-builds}

Wyświetla listę zadań budowania kontrolera, opcjonalnie ograniczoną do jednego przypisanego projektu `[project]`.
Obsługuje `--json` dla agentów lub klientów CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Odczytuje pojedyncze zadanie budowania według identyfikatora, w tym jego bramki, postęp oraz ostatni błąd.
Przekaż `--follow`, aby obserwować przejścia między fazami do czasu zakończenia zadania; obsługuje
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Anuluje jedno zakolejkowane lub wykonywane zadanie budowania według identyfikatora bez zakłócania slotów zajmowanych przez
inne projekty. Obsługuje `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Odczytuje decyzję o dopuszczeniu wdrożenia dla lokalnego lub zdalnego stosu za pomocą tej
samej metody tylko do odczytu co okno dialogowe wdrożenia w Console. Obsługuje `--json` i
kończy działanie kodem niezerowym w razie odmowy.

| Opcja | Działanie |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: przegląd ponownego uruchomienia aplikacji na tym samym procesie owner i zachowanych kontenerach |
| `--prepared <digest>` | Ponowne sprawdzenie dokładnego przygotowanego źródła zastępczego |
| `--recovery-release <id>` | Przegląd wydania powrotnego zakwalifikowanego do zapisów na zmigrowanym schemacie |
| `--recovery-run <uuid>` | Natywny identyfikator uruchomienia kwalifikacji dla wydania powrotnego |
| `--recovery-probe <commit>` | Pełny commit Git zakwalifikowanej sondy odzyskiwania aplikacji |
| `--first-write` | Inspekcja nadzorowanych aplikacji oraz dopuszczenia pierwszego zapisu dla migracji addytywnej |
| `--verify-run <uuid>` | Ponowny odczyt natywnej zamkniętej kopii fizycznej podczas inspekcji pierwszego zapisu |

### `omnitron ping` {#omnitron-ping}

Sprawdza, czy demon odpowiada na swoim gnieździe (socket). Kod wyjścia `0` oznacza osiągalność;
wartość niezerowa oznacza, że demon jest wyłączony lub nieosiągalny. Obsługuje `--json`.

### `omnitron kill` {#omnitron-kill}

Wymusza zabicie lokalnego procesu demona, gdy `omnitron down` nie odpowiada. Nie
wykonuje łagodnego wygaszania (draining) aplikacji; sprawdź następnie działające procesy i potwierdzenia
procesu owner.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Włącza nadzór systemu operacyjnego nad procesami platformy. W trybie rezydentnym
proces owner utrzymuje działające aplikacje, podczas gdy niezależny guardian nadzoruje
backend. W trybie sprzężonym demon również jest właścicielem procesów aplikacji, dlatego jego
awaria może je przerwać. Nadzór systemu operacyjnego i nadzór aplikacji pełnią
oddzielne role.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron service install` | Włącz nadzór systemu operacyjnego; tryb rezydentny wymaga zatrzymanego backendu i procesu owner |
| `omnitron service install --prepare` | Przygotuj niezależne definicje usług owner/backend bez zatrzymywania procesów |
| `omnitron service install --prepare --owner-runtime <sha256>` | Przygotuj zainstalowaną wersję procesu owner oddzielnie od wybranego guardiana/backendu |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Dedykowane konto usługi Linux publikuje sprawdzony rekord nadzoru i zachowuje poprzednika. |
| `omnitron service system-pair <action>` | Administrator hosta przegląda, instaluje lub uruchamia dedykowaną parę usług systemd. Instalacja i uruchomienie wymagają dokładnego przeglądu. |
| `omnitron service uninstall` | Zatrzymaj nadzorowanego demona i usuń usługę |
| `omnitron service status` | Informuje, czy system operacyjny sprawuje nadzór oraz jaki stan zgłasza |

Przygotowanie domyślnie przypisuje obie role do wybranego zapieczętowanego środowiska uruchomieniowego. Opcja `--owner-runtime`
wybiera inny już zainstalowany, zweryfikowany proces owner według jego pełnego skrótu SHA-256. Jego natywny
plik wykonywalny oraz deklarowane możliwości muszą spełniać wymagania wybranego backendu. Zainstaluj
z tym samym skrótem procesu owner, wybranym skrótem backendu oraz zakresem usługi po przejrzanym
zatrzymaniu. Powtórz `service install --prepare` przy zatrzymanych procesach, aby przejrzeć różne
zainstalowane role. Zapisany plan musi nadal należeć do tej samej instancji, katalogu
wykonania, zakresu i usług natywnych; jego zweryfikowane prywatne środowisko jest zachowywane
w dokładnej postaci, łącznie z sekretami nieobecnymi w bieżącej powłoce. Nieprawidłowe zapisane rekordy
blokują przygotowanie. Instalacja zachowuje ścisłe dopasowanie ról pod blokadą operacji środowiska
uruchomieniowego i wymaga zatrzymanych procesów oraz wyciszonych usług natywnych; sam brak
PID nie wystarczy. Nie zatrzymuje usług, nie wybiera rozwiązania awaryjnego ani
nie aktualizuje automatycznie możliwości starego procesu owner. Aktualizacje samego backendu korzystają z `backend upgrade` i zachowują
obecny proces owner.

| Platforma | Zakres (`--scope user\|system`) | Zapisywany plik |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (domyślnie dla master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` w trybie rezydentnym) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` w trybie rezydentnym) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` w trybie rezydentnym) |
| Linux | `system` (domyślnie dla slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` w trybie rezydentnym) |

**Restarty następują wyłącznie w razie awarii**, więc `up` i `down` zachowują swoje dotychczasowe
znaczenie. Łagodne `omnitron down` kończy się kodem 0 i pozostaje zatrzymane;
awaria lub `SIGKILL` kończą się nieprawidłowo i powodują ponowne uruchomienie
(`KeepAlive={SuccessfulExit:false}` w launchd, `Restart=on-failure`
w systemd). Instalacja usługi nie odbiera Ci możliwości użycia `down`.

W trybie sprzężonym nadzorca uruchamia ten sam plik `daemon-entry.js`, który `omnitron up`
rozwidla (fork) — jedna ścieżka kodu demona z dwoma programami uruchamiającymi — a ten punkt
wejścia utrzymuje blokadę PID pojedynczej instancji, więc oba nigdy nie mogą jednocześnie
powiązać się z gniazdem.

## SDK deweloperskie {#development-sdk}

Od wersji Omnitron 0.4.9 uruchomienie lub restart aplikacji źródłowej odświeża
jej istniejące konteksty esbuild przed startem. Naprawiona instalacja pakietu jest
rozwiązywana ponownie, nawet jeśli pliki źródłowe aplikacji nie uległy zmianie.
CLI i RPC zgłaszają sukces wyłącznie dla potwierdzonych aplikacji działających online;
przed ponowną próbą sprawdź nieudane lub trwające uruchamianie.

| Polecenie | Wynik |
| --- | --- |
| `omnitron sdk init` | Przygotuj hook pnpm obszaru roboczego konsumenta i plik lockfile dystrybucji |
| `omnitron sdk dev [checkout]` | Wybierz lokalne SDK i obserwuj je; `--stack <name>` włącza odświeżanie obserwowanych lokalnych aplikacji; `--reuse-only <digest>` ponownie używa zweryfikowanej kompilacji bez ponownego budowania |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Zbuduj SDK, uruchom zatrzymane lokalne drzewo robocze na przejrzanej infrastrukturze i kontynuuj obserwowanie. Dodaj `--no-watch`, aby wykonać pojedyncze uruchomienie. |
| `omnitron sdk status [--stack <name>]` | Zweryfikuj importy i pokaż aktywne źródło. W przypadku stosu porównaj jego pliki wyjściowe SDK i bieżące generacje właściciela z zapisanymi potwierdzeniami odświeżenia. Obsługuje globalną flagę `--json`. |
| `omnitron sdk prepare [checkout] --check` | Sprawdź, czy następny wybór deweloperski wymaga migawki odzyskiwania. Pomiń `--check`, aby zachować ją, gdy konsumenci obsługują ruch. |
| `omnitron sdk reconcile --stack <name> --check` | Sprawdź zapisane uruchomienie SDK względem właściciela. Pomiń `--check`, aby potwierdzić przyjęte uruchomienie. |
| `omnitron sdk adopt --stack <name> --check` | Gdy konsumenci są zatrzymani, przejrzyj bieżące pliki. `--review <digest>` akceptuje przejrzany stan i zachowuje wcześniejszą niepewną próbę w historii. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Przywróć lub przygotuj przejrzane, zamrożone przejście SDK z rejestru z jawnymi artefaktami wycofywania |
| `omnitron sdk vendored` | Przywróć zatwierdzone archiwa SDK i zweryfikuj integralność ich pliku lockfile, zainstalowane pliki oraz pakiety przechodnie |
| `omnitron sdk recover [--stack <name>]` | Przywróć zachowane bajty SDK i powiązania zależności bez ponownego budowania ani instalowania |

Każde polecenie akceptuje flagę `--project-dir <path>`. Wybór deweloperski jest lokalny dla maszyny.
Obserwator działa na pierwszym planie polecenia `sdk dev`; zapisanie wyboru nie
tworzy obserwatora działającego w tle. Pozostaw to polecenie uruchomione lub wznów je po zakończeniu.

Polecenie `recover` wymaga zachowanego przejścia ze zweryfikowaną własnością plików oraz zatrzymanych
aplikacji źródłowych. Z flagą `--stack` sprawdza także wskazany stos lokalny.
Odmawia nadpisania niepowiązanych zmian ani plików wyjściowych, których własność nie została zapisana
przed przerwaną kompilacją lub instalacją. Odzyskiwanie przywraca bajty i powiązania;
nie restartuje aplikacji ani nie potwierdza ich gotowości. Przed wznowieniem pracy sprawdź `sdk status`
oraz przejrzany stan stosu.

Od wersji Omnitron 0.4.9 polecenie `sdk status` weryfikuje również bieżące dane wejściowe
kompilacji Turbo, natywnego producenta Node oraz skróty plików wyjściowych. Zgłasza aktualną kompilację wyłącznie
wtedy, gdy pasują one do zapisanego punktu kontrolnego kompilacji. Zmienione źródła lub zależności,
niekompletna kompilacja albo starszy punkt kontrolny wymagają ponownego budowania za pomocą `sdk dev`;
inspekcja nigdy nie instaluje, nie buduje ani nie restartuje aplikacji.

W przypadku stosu działającego na potwierdzonej instalacji SDK z rejestru polecenie `sdk status --stack`
weryfikuje również nowe generacje aplikacji wytworzone przez łańcuch zaakceptowanych
aktualizacji środowiska uruchomieniowego `local-sync` (wykorzystując punkt odniesienia `registrySdk` tylko do odczytu,
dołączony przez `runtime update prepare`, gdy dowiązana ścieżka `registeredPath` rozwiązuje się do
swojego fizycznego katalogu `root`, a obsługujące ruch generacje, identyfikator właściciela, zachowany identyfikator zatrzymania oraz
inwentarz zgadzają się na etapach prepare, admit, restore i accept). `registrySdk` stanowi
wyłącznie dowód bazowy dla `sdk status --stack` — nigdy nie modyfikuje potwierdzeń instalacji
ani nie autoryzuje wyboru SDK, odzyskiwania, uzgadniania ani migracji, a także
nie może zostać wydany przez przerwany plan, wycofanie, zwykłe zatrzymanie/uruchomienie,
`preservationRenewal` ani zmieniony checkout. Podczas zachowywania SDK wiersze postępu
raportują ukończone zwykłe pliki, dowiązania symboliczne oraz logiczne MiB co najwyżej raz
na 2 sekundy (oraz raz na etapie `verify`).

Obserwowanie SDK wykorzystuje Xec Loader do monitorowania systemu plików. Od wersji Omnitron 0.4.9 obserwowane katalogi i współdzielone pliki wynikają z grafu zadań Turbo; dane wejściowe Turbo decydują, czy zmiana wymaga kompilacji. Deklaruj dane wejściowe kompilacji w Turbo, w tym generatory i współdzieloną konfigurację. Nieobsługiwane lub nieograniczone katalogi główne obserwowania powodują jawny błąd. Zapisy atomowe są wykrywane, zmiany są łączone, a edycje wykonane podczas kompilacji są przetwarzane po jej zakończeniu. Wygenerowane pliki wyjściowe i zainstalowane zależności nie wywołują pętli ponownego budowania. Anulowanie zamyka obserwatory i czeka na zakończenie aktywnej kompilacji.
Zobacz [lokalne tworzenie SDK i wdrożenia z rejestru](./releases.md#local-sdk-development-and-registry-deployments).

## Zarządzanie projektami {#project-management}

*Projekt* to jedno repozytorium z wieloma nazwanymi stosami. Dodaj repozytorium
do rejestru raz; konfiguracje w podkatalogach wnoszą stosy do tego właściciela. Zobacz
[projekty i stosy](./projects.md), aby poznać zasady kompozycji i bezpiecznej konsolidacji.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron project add <name> <path>` | Dodaj repozytorium do rejestru raz |
| `omnitron project configuration list <project>` | Wyświetl listę źródeł konfiguracji należących do projektu |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Zaimportuj każdy stos źródłowy; opcjonalna flaga `--registration` zachowuje starszą przestrzeń nazw |
| `omnitron project configuration detach <project> <name>` | Przywróć zaimportowane źródło jako samodzielny wpis bez restartowania aplikacji |
| `omnitron project topology` (opcjonalnie projekt, `--stack <name>`) | Skonfigurowane zależności i ostrzeżenia dotyczące pokrycia; obsługuje globalną flagę `--json` |
| `omnitron project list` (alias `proj list`) | Wyświetl listę projektów w rejestrze |
| `omnitron project remove <name>` | Usuń z rejestru (nie usuwa plików) |
| `omnitron project scan` | Przeskanuj punkty inicjalizacji (bootstrap) aplikacji i zgłoś ich wymagania infrastrukturalne |

Aliasy: `omnitron proj` działa tak samo jak `omnitron project`.

## Zarządzanie stosami {#stack-management}

*Stos* to nazwane środowisko w ramach projektu (typowe wartości:
`dev`, `staging`, `prod`). Stosy ograniczają zakres wdrożeń oraz
infrastruktury do wybranego podzbioru aplikacji projektu.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Wyświetla wszystkie stosy we wszystkich projektach (filtrowanie za pomocą `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tworzy nowy stos (`-t, --type local\|remote\|cluster`, domyślnie `local`; `-a, --apps` to nazwy oddzielone przecinkami lub `all`, domyślnie `all`) |
| `omnitron stack delete <project> <stack>` | Usuwa stos |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Stan poszczególnych aplikacji w stosie (oraz opcjonalne oczekiwanie na potwierdzenie zdalnego wdrożenia) |
| `omnitron stack progress <project> [stack]` | Najnowsza obserwacja zdalnego transferu dla każdego stosu, węzła i aplikacji wraz z identyfikatorem operacji oraz ewentualnym identyfikatorem wydania |
| `omnitron stack diagnose <project> <stack>` | Kontrole wymagań wstępnych tylko do odczytu oraz planowane zmiany przed uruchomieniem |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Podgląd lub potwierdzenie [obserwacji zachowanych kontenerów](#revalidate-local) przez administratora. Pozostawia aplikacje zatrzymane lub uruchomione w zastanym stanie. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Podgląd lub potwierdzenie przez administratora [przeładowania modułu Lua lokalnej bramy](#reload-local-gateway) na działającym lokalnym stosie z drzewa roboczego z zachowanymi kontenerami (`--revalidate` wykonuje sprawdzenie po restarcie Dockera). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Przegląd zmiany lokalnej bramy po zimnym starcie bez uruchamiania aplikacji.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Pobiera brakujące wydanie z zdefiniowanego magazynu, weryfikuje dopuszczenie na celu i przygotowuje archiwa na lokalnym lub zdalnym stosie |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Uruchamia stos. Jawnie wskazane wydanie staje się trwałym lokalnym wyborem. Kolejne uruchomienia używają go ponownie. |
| `omnitron stack start <project> <stack> --working-tree` | Uruchamia zatrzymany lokalny stos z przypisanego mu źródła i czyści wybór wydania. Stosy obsługujące wyłącznie wydania odrzucają tę opcję. |
| `omnitron stack resume <project> <stack>` | Wznawia zachowane wydanie na węzłach objętych potwierdzonym zatrzymaniem klastra. Częściowe i niepotwierdzone wyniki kończą się niezerowym kodem wyjścia. Wynik dla każdego węzła sprawdź w wyjściu `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Sprawdza każdy cel przy użyciu `--dry-run`. Domyślny tryb zatrzymuje aplikacje i kontenery, zachowując wolumeny. Dodaj `--keep-infrastructure`, aby zatrzymać aplikacje przy zachowaniu kontenerów i własności. Do wykonania użyj tego samego trybu i skrótu (digest). |
| `omnitron stack runtime <project> <stack>` | Wyświetla szczegóły środowiska uruchomieniowego (kontenery, porty) |

Zatrzymanie serwisowe obejmujące wyłącznie aplikacje wyłącza także automatyczne
wznawianie aplikacji i zachowuje wybrane wydanie. Restart backendu lub właściciela
nie uruchamia ich ponownie — należy jawnie wywołać `stack start`. Oba tryby
zatrzymania współdzielą te same uprawnienia, proces przeglądu, barierę wykonania
(execution fence) oraz potwierdzenia dla poszczególnych węzłów. Starszy węzeł
zdalny, który nie potrafi potwierdzić zachowania stanu, blokuje etap przygotowania
zamiast uruchamiać destrukcyjną ścieżkę awaryjną. Zobacz
[potwierdzone zatrzymania stosów](./projects.md#confirmed-stack-stops).

### Po restarcie lokalnego Dockera {#revalidate-local}

Jeśli te same kontenery znów są sprawne, ale zmieniła się ich obserwowana
generacja, administrator może przejrzeć dowody na działającym backendzie.
Wymaga to dodanego do systemu lokalnego stosu będącego właścicielem swojej
infrastruktury, zachowanej alokacji oraz istniejącego zatwierdzenia
uruchomienia w trybie zachowania (preserve).

```bash
omnitron --json stack revalidate sample dev
```

Porównaj projekt, stos, identyfikatory kontenerów oraz zmiany widoczne w podglądzie.
Przed podjęciem decyzji o potwierdzeniu sprawdź pole `data.launch`.

| Co się zmieniło? | `data.launch` | Skutek potwierdzenia |
| --- | --- | --- |
| Zatwierdzenie nadal pasuje | `unchanged` | Zapisane zatwierdzenie uruchomienia pozostaje aktualne. |
| Różni się wyłącznie natywna obserwacja | `renew` | Omnitron odnawia zatwierdzenie na podstawie tej obserwacji. |
| Poprzedniego uruchomienia nie da się odtworzyć z nowych dowodów | `separate-review-required` | Monitorowanie otrzymuje nową obserwację. Zapisane uruchomienie pozostaje bez zmian. |

Jeśli uruchomienie wymaga osobnego przeglądu, sprawdź je poleceniem
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Aby potwierdzić, przekaż dokładną wartość `data.digest` do polecenia
`omnitron stack revalidate sample dev --review <digest>`. Powoduje to ponowne
sprawdzenie kontenerów. Podmieniony kontener albo zmiana właściciela, konfiguracji
lub powiązania ruchu przychodzącego (ingress) blokuje potwierdzenie. Żaden z tych
kroków nie uruchamia aplikacji, nie tworzy kontenerów, nie wybiera wydania ani
nie wykonuje migracji.

### Przeładowanie modułu Lua lokalnej bramy {#reload-local-gateway}

Na działającym lokalnym stosie z drzewa roboczego, który ma niezależnego
właściciela i zachowany kontener bramy, administrator może przejrzeć i
przeładować pojedynczy istniejący plik `lua/*.lua` (z uprawnieniami `0644`)
zmieniony między dwoma różnymi 40-znakowymi commitami Git bez zatrzymywania
aplikacji ani podmiany kontenera.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Podgląd odczytuje oba commity z lokalnych obiektów Git, weryfikuje, czy HEAD,
indeks Git oraz zamontowane pliki na żywo odpowiadają wartości `--to`, sprawdza
cztery montowania bramy w trybie tylko do odczytu (`nginx.conf`,
`docker-entrypoint.sh`, `maintenance.html`, `lua`) i zwraca `operation: "reload"`
(lub `"adopt"`, gdy wcześniej potwierdzone przeładowanie oczekuje już tylko na
uzgodnienie stanu przez monitor) wraz z 64-znakowym skrótem SHA-256 `digest`.
Potwierdź operację za pomocą `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Przeładowanie testuje konfigurację OpenResty, zapisuje prywatne potwierdzenie
zamiaru (intent receipt) w pliku
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, wysyła pojedynczy
sygnał `HUP`, oczekuje na uruchomienie zastępczych procesów roboczych pod tym
samym procesem nadrzędnym (master) i odnawia zapisane zatwierdzenie startu tylko
wtedy, gdy `launch` ma wartość `renew`. Jeśli podczas potwierdzania utracone
zostanie potwierdzenie RPC, CLI kończy działanie niezerowym kodem wyjścia z
`outcome: "unknown"` i nie ponawia operacji automatycznie; przed podjęciem
kolejnego kroku sprawdź stan stosu i ponownie wykonaj podgląd.

W przypadku wyłączonego lokalnego stosu użyj flagi `--retained-stop <uuid>` z bieżącym, zakończonym zatrzymaniem w trybie `--keep-infrastructure` (zimne zatrzymanie bramy, przy którym nie działa żaden aktywny monitor infrastruktury, ustawia `coldGateway: true` w wyniku `stack stop --keep-infrastructure --dry-run` i wymaga niezależnego potwierdzenia inwentarza oraz jawnego `--review <digest>`, zapisując `retainedGatewaySha256`). Flagi `--revalidate` oraz `--retained-stop` wzajemnie się wykluczają, a `--retained-stop` musi być identyfikatorem UUID v4 zapisanym małymi literami. Sprawdź identyfikator, czas uruchomienia i skrót pliku Lua dla każdego zachowanego kontenera. Dodając `--review <digest>`, zachowaj te same commity i ten sam UUID zatrzymania. Podgląd i potwierdzenie zwracają `savedStart: null` oraz `launch: "separate-review-required"`. Aplikacje pozostają zatrzymane. Potwierdzenie bramy nie autoryzuje SDK, kopii zapasowej ani migracji bazy danych.

### Ponowne uruchomienie z zachowaną infrastrukturą {#restart-with-preserved-infrastructure}

W przypadku zachowanego wydania sprawdź uruchomienie w trybie zachowania przed jego wykonaniem:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Po zatwierdzonym zatrzymaniu użyj zwróconego skrótu dla tego konkretnego uruchomienia:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Uruchomienie w trybie zachowania ponownie weryfikuje dopuszczenie wydania oraz
natywne dowody infrastruktury. Pomija prowizjonowanie, konfigurację wstępną,
migracje, wysyłanie plików statycznych oraz przygotowanie środowiska; każda
niezgodność powoduje odmowę uruchomienia. Zmiana środowiska uruchomieniowego
lub ścieżki instalacji może unieważnić wcześniejszy skrót i wymagać nowego
przeglądu.

Polecenie `stack stop --keep-infrastructure` trwale ustawia politykę zachowania
infrastruktury. Zwykłe uruchomienie ani autostart nie mogą po cichu zastąpić jej
uzgadnianiem (reconciliation). Jawna opcja `--infrastructure reconcile` jest
osobno przeglądaną operacją prowizjonowania, konfiguracji wstępnej oraz migracji.
Granice odpowiedzialności opisano w sekcji
[własność infrastruktury](./infrastructure.md#infrastructure-ownership).

Przed pierwszym uruchomieniem lub po zmianie środowiska:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Ten sam raport pojawia się w Console w sekcji **Stacks → Diagnose**. Wyjście
JSON zawiera pola `checkedAt`, `durationMs`, `status`, ustrukturyzowaną listę
`checks` oraz jawnie określony zakres `deferred`. Kod wyjścia `0` oznacza, że
kontrole wymagań wstępnych zakończyły się pomyślnie (ewentualnie z planowanym
utworzeniem zasobów lub pobieraniem); `1` oznacza wykrycie blokad; `2` oznacza
niekompletne dowody lub błąd żądania. Pomyślna kontrola wymagań wstępnych nie
stanowi gwarancji powodzenia migracji bazy danych ani uruchomienia aplikacji.
Nie przeprowadza się prowizjonowania ani migracji.

Lokalne kontrole Dockera obejmują zadeklarowaną własność kontenerów, zmiany
specyfikacji, stan zdrowia, dostępność obrazów i nazwanych wolumenów, montowania
powiązań (bind mounts) oraz konflikty portów na hoście. Zdalne kontrole hosta
docelowego pozostają jawnie niekompletne; uzupełniających dowodów dostarczają
polecenia `infra inspect` oraz `node check`. Konfiguracja projektu odpowiada
konfiguracji załadowanej przez demona — po edycji plików konfiguracyjnych
projektu należy ją przeładować.

### Przeniesienie zatrzymanego stosu na zweryfikowany węzeł {#move-a-stopped-stack}

| Polecenie | Co ustala |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Przechwytuje przenośne deklaracje wdrożeniowe na zakwalifikowanej maszynie budującej. |
| `omnitron stack review-host-bindings <project> <stack>` | Odczytuje publiczną konfigurację hosta oraz skróty jednostek dla wydania i odbiorcy. |
| `omnitron host-config attest <profile>` oraz `omnitron host-config receive <ticket>` | Poświadcza zainstalowaną prywatną konfigurację i autoryzuje krótkotrwałą instalację pasywną na docelowym hoście Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instaluje zweryfikowane konfiguracje hosta przy użyciu biletu (ticket) odbiorcy. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Sprawdza wydane subadresy sieci głównej Monero (mainnet) względem portfela na podstawie solonych odcisków (fingerprints) odczytanych ze standardowego wejścia. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Przeprowadza przegląd wydania i odbiorcy dla zatrzymanego stosu. Przekazanie zwróconego skrótu do `--review` zapisuje to rozmieszczenie (uruchomienia potwierdza się poleceniem `stack confirm-start --journal-run <ids...>`). |

Decyzja o rozmieszczeniu wskazuje lokalizację docelową. Po uruchomieniu zweryfikuj stan środowiska uruchomieniowego oraz dane aplikacji. [Cykl życia wydań](./releases.md)

## Cykl życia aplikacji {#app-lifecycle}

Polecenie `omnitron watch` steruje obserwacją źródeł dla jednej aplikacji. Użyj `omnitron watch status <app>`, aby sprawdzić jej wpis obserwacji, `omnitron watch suspend <app>`, aby wstrzymać obserwację podczas działania procesu, oraz `omnitron watch resume <app> <receipt>`, aby przywrócić ten wpis na potrzeby przyszłych zmian.

Te polecenia przyjmują argument `[app]`. Bez podania aplikacji
działają na **wszystkich** zarządzanych aplikacjach.

Polecenia `start`, `stop` i `restart` wypisują wyłącznie tekst oraz odrzucają `--json` i
`OMNITRON_OUTPUT=json` przed rozpoczęciem działania. Użyj `omnitron list --json`,
aby uzyskać ustrukturyzowany odczyt wynikowego stanu aplikacji.

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron start [app]` | Uruchamia wskazaną aplikację za pośrednictwem działającego demona. Uruchomienie dla całej floty może też uruchomić zatrzymanego demona. |
| `omnitron stop [app] [-f]` | Zatrzymuje wybrane aplikacje. Przekaż `--force`, aby zażądać wymuszonego zatrzymania. |
| `omnitron restart [app]` | Zatrzymanie + uruchomienie |
| `omnitron reload [app]` | Przeładowuje wskazaną nadzorowaną aplikację po jednym procesie potomnym. Klasyczne aplikacje są restartowane. Obecne polecenie zbiorcze wywołuje pełny restart. |

Użyj pełnej nazwy aplikacji, takiej jak `omnitron start project/test/api` lub `omnitron stop project/test/api`, aby ograniczyć żądanie do jednej grupy procesów. Istniejąca aplikacja korzysta ze swojej zapisanej definicji uruchamiania, także po przeładowaniu projektu. Krótka nazwa współdzielona przez dwa stosy wymaga od operatora wskazania pełnej nazwy. Gdy brakuje zapisanego uchwytu, polecenia start i restart akceptują deklarację z odpowiadającego projektu i stosu. Jeśli uruchomienie wskazanej aplikacji nie może połączyć się z demonem, kończy się błędem. Uruchomienie demona poleceniem `omnitron up` może również uruchomić jego skonfigurowane stosy. Użyj `omnitron stop all`, aby objąć każdą zarządzaną aplikację. Operacje te wymagają odpowiadającego demona. Po komunikacie o niedostępności demona lub zerwaniu połączenia zawsze potwierdź obserwowany stan aplikacji za pomocą `omnitron list --json`, zamiast ponawiać próbę w ciemno. Do jawnego wyłączenia demona użyj `omnitron down`.

Wskazane polecenie `stop` steruje bieżącą grupą procesów; **nie** utrwala
wykluczenia aplikacji we włączonym stosie. Późniejsze uruchomienie stosu lub odzyskiwanie po starcie systemu
może ponownie uruchomić tę aplikację. Nie traktuj pomyślnego potwierdzenia zatrzymania jako
gwarancji, że port lub tożsamość obciążenia pozostaną wolne dla zamiennika.
`stack stop` zapisuje trwałą intencję dla **całego stosu**; nie zastępuje
wykluczenia jednej aplikacji przy aktywnych pozostałych aplikacjach stosu.
[Kontrakt właściciela o ograniczonym zakresie](./backend-handoff.md#owner-compatibility) zapewnia
barierę niższego poziomu, ale publiczny cykl życia pojedynczej aplikacji nie udostępnia jeszcze
tej gwarancji.

## Informacje {#information}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Jeden wiersz na aplikację, następnie po jednym na każdy proces topologii |
| `omnitron status` | Przegląd całego demona (aplikacje, czas działania, lider, infrastruktura) |
| `omnitron config [--json]` | Wypisuje rozwiązaną konfigurację ekosystemu |
| `omnitron init [--force]` | Zapisuje szablon startowy w bieżącym katalogu. Nadpisanie istniejącej konfiguracji wymaga potwierdzenia lub jawnego `--force`. |
| `omnitron init --existing --check` | Wyświetla podgląd deklaracji frameworków i konfiguracji dla istniejącego pakietu lub przestrzeni roboczej. |
| `omnitron init --existing` | Zapisuje pustą konfigurację aplikacji i stosu do rejestracji. |

Anulowanie monitu o nadpisanie klawiszami Ctrl+C zachowuje istniejącą konfigurację i kończy się kodem wyjścia `130`. Nieinteraktywne zastąpienie wymaga `--force`. Od wersji Omnitron 0.4.15 flagi `--automation`, `--database` i `--service` wybierają niezależne możliwości dla nowego [szablonu projektu](./projects.md#choose-a-project). W przypadku istniejących przestrzeni roboczych postępuj zgodnie z [przewodnikiem rejestracji](./projects.md#bring-an-existing-project).

**Odczytywanie wierszy potomnych `omnitron list`.** Każdy wcięty wiersz to
jeden wpis topologii procesów aplikacji, a dwie z jego kolumn przekazują
informację, której nie odda pojedyncza liczba.

Wpis puli — deklarujący `instances > 1` — uruchamia kilka
procesów, a wiersz wypisuje jeden z ich identyfikatorów PID, więc wyświetla też
aktualną liczbę działających workerów: `transform (worker) ×2`. Gdy liczba ta
odbiega od deklaracji w topologii, jest wyświetlana jako `×1/2` na
żółto; `doctor` zgłasza tę samą rozbieżność jako wynik kontroli.

`RST` wyświetla `-`, a nie `0`, gdy nic nie zlicza restartów danego wiersza.
Nadzorca prowadzi licznik restartów dla każdego procesu potomnego, a pula nie jest
procesem potomnym nadzorcy, więc dla wiersza puli rzetelną odpowiedzią jest to, że
restarty nie są śledzone. `0` sprawiłoby, że „nigdy nierestartowany” i „niezliczany”
wyglądałyby tak samo.

`UPTIME` to czas działania procesu, którego PID wyświetla dany wiersz —
a nie całej aplikacji. Proces potomny zrestartowany godzinę temu w ramach aplikacji
działającej od tygodnia pokaże jedną godzinę.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Polecenie korzysta z tych samych ograniczonych kolektorów co sekcja **System** w Console. Wskazany węzeł jest odpytywany przez uwierzytelnioną sieć mesh. Dane JSON zawierają cel, czas zbierania, kompletność oraz pełną migawkę. Sprawdź `snapshot.unanswered`, aby zobaczyć błędy poszczególnych kolektorów. Kod wyjścia 1 oznacza niedostępny, nieaktualny lub częściowy odczyt albo zegar hosta przesunięty za daleko do przodu. JSON nadal zawiera wszystkie udane pomiary.

Uruchomienie stosu również udostępnia swój wynik w formacie JSON. Wartość `outcome: "confirmed"` wymaga działającego stosu, wszystkich zgłoszonych aplikacji w stanie online oraz tego, że nie brakuje żadnej infrastruktury ani węzłów. Częściowa odpowiedź zawiera zasoby, których dotyczy problem, i ustawia kod wyjścia 1. Przekroczenie czasu oczekiwania transportu pozostawia wynik niepotwierdzony. Przed powtórzeniem żądania sprawdź stos i historię wdrożeń.

## Monitorowanie {#monitoring}

Tryb rezydentny korzysta z niezależnych usług właściciela i strażnika backendu. Zobacz [wymianę backendu](./backend-handoff.md#independent-os-supervision), aby poznać przygotowanie, odzyskiwanie po awarii, zakres systemowy i granice awarii właściciela.

### `omnitron logs [app]` {#omnitron-logs-app}

Śledzenie logów. Pomiń `[app]`, aby odczytać własny log demona.

| Opcja | Efekt |
| ------ | ------ |
| `-f, --follow` | Strumieniuje nowe wpisy |
| `-n, --lines <N>` | Wyświetla ostatnie N wpisów (domyślnie `50`) |
| `-l, --level <lvl>` | Minimalny poziom ważności dla `trace`, `debug`, `info`, `warn`, `error` lub `fatal`. Użyj `unknown` albo poziomu zdefiniowanego przez aplikację, aby dopasować dokładnie. |
| `-g, --grep <pattern>` | Filtruje po wyrażeniu regularnym treści komunikatu |
| `--file` | Odczytuje z plików logów (automatyczne przełączenie awaryjne, gdy demon jest offline) |
| `--node <name-or-id>` | Odczytuje zreplikowane rekordy z jednego zdalnego węzła w rejestrze; nigdy nie przełącza się na lokalne pliki |

W diagnostyce produkcyjnej używaj pełnego uchwytu aplikacji:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

Opcja `--node` rozwiązuje nazwę węzła lub unikalny prefiks identyfikatora w rejestrze i wykorzystuje
ten sam kontrakt `OmnitronLogs.streamLogs` co Console. Opcje `--node` i `--file`
wzajemnie się wykluczają. Pomiń `--node` dla maszyny lokalnej. Wyjście JSON zapisuje
źródło i węzeł; pusty wynik nie dowodzi, że żadne żądanie nie nastąpiło.

### `omnitron monit` {#omnitron-monit}

Interaktywny panel terminalowy pokazujący na żywo stan poszczególnych procesów, zużycie CPU, pamięć RSS
oraz liczbę restartów. Naciśnij `q`, aby wyjść; odrzuca `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Złożony raport kondycji demona i aplikacji ze wskaźników `titan-health`.
Pomiń `[app]`, aby uzyskać pełne podsumowanie demona; obsługuje `--json` i kończy się niezerowym kodem wyjścia,
gdy ogólny stan jest zdegradowany lub niezdrowy.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Migawka bieżącego użycia CPU, pamięci, opóźnień, liczników RPC oraz potwierdzenia zapisu metryk
(`storage.status`). Obsługuje `--json`.

| Opcja | Efekt |
| --- | --- |
| `--local-postgres-waits` | Sprawdza zagregowane oczekiwania i liczniki tabel przy użyciu lokalnego profilu PostgreSQL płaszczyzny sterowania |

### `omnitron telemetry reset` {#telemetry-reset}

Administratorzy mogą resetować metryki i logi operacyjne oddzielnie w CLI lub Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administratorzy mogą podejrzeć rozmiar wybranej historii za pomocą `--dry-run` (wartość domyślna). Flaga `--scope` przyjmuje wartości `metrics`, `logs` lub `both`. Flagi `--review` i `--receipt` wymagają identyfikatora UUID v4 zapisanego małymi literami i nie można ich łączyć ze sobą ani z `--dry-run`; zduplikowane flagi `--scope`, `--review` lub `--receipt` oraz nadmiarowe argumenty pozycyjne są odrzucane. Reset trwale usuwa tę historię dla wszystkich aplikacji w bazie danych PostgreSQL kontrolera (`public.metrics_samples` i/lub `public.logs`), łącznie z kopiami zsynchronizowanymi. Zapisy audytu, potwierdzenia synchronizacji, pliki logów, kopie zapasowe oraz zdalne bazy danych pozostają nienaruszone. Po resecie mogą pojawić się wpisy z kolejki lub nowe.

Potwierdź jednorazowo za pomocą `--review <uuid>` w tej samej sesji i zakresie w ciągu dwóch minut. Błędy walidacji przed uruchomieniem zgłaszają `outcome: "not-started"`. Jeśli odpowiedź na potwierdzenie zostanie utracona, CLI kończy się kodem wyjścia `1` i zwraca `{ scope, outcome: "unknown", receiptCommand }`; sprawdź `--receipt <uuid>` z tym samym zakresem, zamiast powtarzać reset.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Sprawdza stan kondycji zgłaszany przez aplikację, zadeklarowaną gotowość oraz dostępność HTTP/TCP.
Działający proces ani odpowiedź HTTP 200 nie mogą przesłonić nieudanego sprawdzenia aplikacji. Bez podania
nazwy aplikacji obejmuje każdą lokalną aplikację i zadeklarowaną infrastrukturę stosu.

Użyj `omnitron --json health-check [app]`, aby uzyskać ten sam ustrukturyzowany raport. Zarówno
tryb tekstowy, jak i JSON kończą się kodem wyjścia 1, gdy dowolne sprawdzenie ma stan zdegradowany lub niezdrowy;
wyjście JSON zachowuje poszczególne sprawdzenia i ich przyczyny.

### `omnitron discover` {#omnitron-discover}

Skanuje lokalne kontenery Docker oraz hosty SSH zapisane w rejestrze za pomocą
`OmnitronDiscovery.scanAll`, aby ujawnić procesy i kontenery zarządzane przez Omnitron,
które nie są jeszcze śledzone w rejestrze. Przydatne podczas przejmowania istniejącej floty.

## Skalowanie {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Zmienia rozmiar jednej zadeklarowanej puli procesów w działającej aplikacji bootstrapowej. Nazwa
procesu jest wymagana; klasyczne aplikacje i procesy pojedyncze (singletony) nie mogą być skalowane.
Liczba musi być dodatnią bezpieczną liczbą całkowitą. Stała pula przyjmuje wartości od 1 do
skonfigurowanego `maxInstances` (zadeklarowanego rozmiaru, gdy nie skonfigurowano maksimum).
Automatyczna pula zachowuje swój zadeklarowany rozmiar początkowy jako minimum i korzysta ze
skonfigurowanego maksimum albo czterokrotności rozmiaru początkowego, jeśli je pominięto.

Zmienia to skład puli w czasie działania do następnego restartu. Nie nadpisuje konfiguracji
aplikacji; restart przywraca zadeklarowany rozmiar, a automatyczne skalowanie pozostaje
aktywne. Wynik zwraca obserwowaną liczbę instancji wybranej puli. Dla agentów
`omnitron --json scale <app> <count> --process <name>` zwraca żądanie,
obserwację oraz `lifetime: "until-restart"`. Jeśli wysłane żądanie przekroczy limit czasu lub
jego wynik jest nieznany, sprawdź tę pulę przed ponowną próbą.

Właściciel musi ogłaszać `processPoolResize@1`. Starszy właściciel odrzuci żądanie
bez zmiany aplikacji. Aktualizacja samego backendu nie dodaje tej
możliwości do działającego właściciela.

## Diagnostyka {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Jeden przebieg po całej instalacji, raportujący problemy wraz z
dowodami, które je identyfikują, oraz poleceniem, które je naprawia.

Odczytuje bazę danych bezpośrednio zamiast przez demona,
ponieważ demon, któremu brakuje schematu, nadal bez problemu
odpowiada na wywołania RPC.

**Co sprawdza.** Pole `id` każdego wyniku zaczyna się od obszaru, z którego
pochodzi, więc ta tabela odpowiada dokładnie liście używanej w wyjściu:

| Obszar | Co sprawdza |
| ------ | ----------- |
| `daemon` | Czy odpowiada, jak szybko, czy ostatnio się zrestartował oraz czy agreguje metryki |
| `app` | Zarządzane aplikacje i ich podprocesy oraz porty, które deklarują, w porównaniu z portami, na których odpowiadają |
| `disk` | Wolne miejsce w systemie plików instancji oraz kondycja Linux RAID lub NVMe. [Sprawdź alert dotyczący pamięci masowej](./diagnostics.md#host-storage-health). |
| `infra` | Kontenery infrastruktury, ich kondycja, opublikowane porty oraz kontenery odłączone od stosu |
| `db` | Osiągalność, tabele wymagane przez demona, oczekujące migracje oraz rozmiar/rozdęcie tabel `public.logs` i `public.metrics_samples` (w tym wiek najstarszego wiersza i wskazówkę, by podejrzeć wynik `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Pliki źródłowe nowsze niż ich artefakty budowania, źródła nigdy niezbudowane oraz demon starszy niż build, który uruchamia |
| `webapp` | Czy konsola jest serwowana i czy jej proxy dociera do demona |
| `logs` | Jeden komunikat dominujący w błędach z danego dnia; powtarzanie się dominujące bez jednego głównego komunikatu; wiersze zapisane dwukrotnie; operacja ponawiana bez limitu |
| `alerts` | Włączone reguły alertów, których wyrażenie nigdy nie może się wyzwolić |
| `metrics` | Czy w ogóle napływają jakiekolwiek odczyty CPU lub pamięci |
| `project` | Konfiguracja każdego zapisanego projektu, odczytywana z pliku, a nie z demona |
| `auth` | Które metody RPC odpowiadają bez poświadczeń i czy demon jest osiągalny spoza tego hosta |
| `doctor` | Kontrola, która zawiodła z własnej przyczyny, aby luka nigdy nie pozostała niezauważona |

| Opcja | Działanie |
| ----- | --------- |
| `--json` | Wyjście czytelne maszynowo (patrz poniżej) |

Kod wyjścia wynosi `1`, gdy dowolny wynik ma ważność `error`, dzięki czemu
polecenie działa jako bramka CI.

**Co oznacza „nie znaleziono problemów”.** Kontrola, której nie można uruchomić, jest
raportowana oddzielnie od takiej, która się wykonała i nic nie znalazła:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Nieosiągalna baza danych wyłącza pięć kontroli, a nieodpowiadający
demon — siedem. Bez tej sekcji cicha luka i czysty wynik
wyglądałyby w wyjściu identycznie, choć wskazują operatorowi
przeciwne kierunki działania.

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

`ok` oznacza „niczego nie znaleziono”; `complete` oznacza „wszystko zostało
sprawdzone”. Bramka odczytująca wyłącznie `ok` nie odróżni zdrowej
instalacji od nieprzebadanej.

Wyniki mają stabilne `id` — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` i tak dalej. Wpis w `skipped` podaje
identyfikator, pod którym dana kontrola zgłosiłaby wynik, albo `prefix.*`,
jeśli kontrola zgłasza ich kilka.

Warto znać `project.config-unloadable`, zanim będzie potrzebny:
demon odmawia uruchomienia przy konfiguracji, której nie potrafi wczytać,
zamiast startować bez aplikacji, więc ten wynik odpowiada temu, co
zgłosiłoby nieudane `omnitron up` w katalogu danego projektu.
Kontrola odczytuje pliki zamiast pytać demona, ponieważ demon
trzymający konfigurację wczytaną wiele godzin temu nie może poinformować,
że plik został od tamtego czasu zmodyfikowany.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Szczegółowa diagnostyka aplikacji — udostępniane usługi, podział
pamięci, oczekujące żądania.

| Opcja | Działanie |
| ----- | --------- |
| `--graph` | Renderuje aktywny graf zależności DI zamiast pamięci/usług |
| `--format <mermaid|dot|json>` | Format grafu (domyślnie `mermaid`) |
| `--focus <token>` | Ogranicza graf do jednego tokenu i jego domknięcia |
| `--direction <ancestors|descendants|both>` | Kierunek domknięcia (domyślnie `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Wywołuje metodę RPC w zarządzanej aplikacji:

```bash
omnitron exec api users findById u_42
```

Argumenty są parsowane jako JSON, jeśli wyglądają jak JSON; w przeciwnym razie
jako ciągi znaków.

### `omnitron env <app>` {#omnitron-env-app}

Wyświetla wynikowe zmienne środowiskowe aplikacji (po połączeniu nadpisań
projektu, stosu i poszczególnych aplikacji), domyślnie z zamaskowanymi
wartościami sekretów. Obsługuje `--json`.

| Opcja | Działanie |
| --- | --- |
| `--reveal` | Pokazuje wartości sekretów jawnym tekstem (tylko `admin`; wywołuje `OmnitronDaemon.revealEnv` i zapisuje wpis w dzienniku audytu) |

## Zdalne demony {#remote-daemons}

Dla węzłów lokalnych i zdalnych używaj tych samych [sprawdzeń ról i procesów](#check-a-running-node).

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Dodaje zdalny węzeł (domyślny port `9700`) |
| `omnitron remote remove <alias>` | Usuwa wpis zdalnego węzła |
| `omnitron remote list` | Wyświetla listę dodanych zdalnych węzłów |
| `omnitron remote status <alias>` | Sprawdza działające role, obserwacje właściciela i procesy aplikacji |

## Operacje na flocie {#fleet-operations}

Agreguje dane ze wszystkich zdalnych węzłów (oraz lokalnego demona).

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron fleet status` | Stan w całej flocie |
| `omnitron fleet health` | Kondycja w całej flocie |
| `omnitron fleet metrics` | Zagregowane metryki w całej flocie |

W przypadku zapisanego systemu Linux postępuj zgodnie z opisem [dostarczania i przejścia](./cluster.md#linux-system-delivery).
W kwestii zasobów aplikacji zobacz [przygotowanie i publikację bramy](./releases.md#prepare-gateway).

## Klaster (wybór lidera) {#cluster-leader-election}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron cluster status` | Potwierdzony autorytet, przyczyna, świeżość dzierżawy, epoka i operacje zabezpieczone barierą odbiorcy. Obsługuje `--json` |
| `omnitron cluster step-down` | Zwalnia bieżącą dzierżawę jako administrator |

Operacje klastrowe wymagają ustawienia `cluster.enabled: true` w
konfiguracji demona.

## Sekrety (szyfrowane w spoczynku) {#secrets-encrypted-at-rest}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron secret set <key>` | Zapisuje sekret przy użyciu ukrytego wprowadzania w terminalu lub stdin |
| `omnitron secret set <key> --stdin` | Jawne wejście stdin na potrzeby automatyzacji |
| `omnitron secret get <key>` | Odczytuje odszyfrowany sekret |
| `omnitron secret list` | Wyświetla wszystkie klucze (wartości są ukryte) |
| `omnitron secret delete <key>` | Usuwa sekret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Atomowo materializuje lub rotuje `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` w katalogu `0700`) na podstawie jednego sekretu JSON `{ "user", "password" }` ze skarbca dla [ograniczonych kontroli kondycji JSON-RPC](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` łączy się z wybranym aktywnym lokalnym kontrolerem,
wykonuje pojedynczy odczyt ze skarbca, waliduje `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) oraz
drukowalne tokeny poświadczeń ASCII (odrzucając `"`, `#`, `\` i `:` w polu `user`),
serializuje współbieżne zapisy przez tymczasowy katalog `0700` o nazwie `.{name}.pending`,
wykonuje `fsync` na pliku i katalogu nadrzędnym, a następnie atomowo umieszcza `health.netrc`
w docelowym miejscu poprzez zmianę nazwy. Odrzuca dowiązania symboliczne, dowiązania twarde,
niezarządzane pliki, nieprawidłowe uprawnienia/UID oraz rozmiar > 4096 bajtów; przerwany
zapis pozostawia katalog `.{name}.pending`, blokując kolejne synchronizacje, dopóki
operator nie potwierdzi zakończenia procesu i nie wyczyści katalogu tymczasowego.
Zamontuj katalog nadrzędny w kontenerze w trybie tylko do odczytu zamiast
podpinać bezpośrednio sam plik.

Demon przechowuje zaszyfrowaną kopertę w swoim magazynie stanu SQLite; wcześniejszy
plik `~/.omnitron/secrets.enc` jest źródłem migracji ze starszych wersji. Działający demon
jest właścicielem zapisów do skarbca. Odrzucona operacja zapisu RPC nigdy nie przełącza się
na modyfikację jego plików.

Pomiń wartość, aby wprowadzić ją bez wyświetlania znaków w terminalu, albo przekaż ją
z bezpiecznego źródła przez stdin. Wejście jest ograniczone do 64 KiB; pojedynczy końcowy
znak LF lub CRLF jest usuwany. Puste wejście oraz sprzeczne źródła (argument pozycyjny
i `--stdin`) są odrzucane. Wartości pozycyjne pozostają kompatybilne, ale emitują
ostrzeżenie, ponieważ historia powłoki i argumenty procesu mogą je ujawnić.
`secret get` celowo wypisuje wartość; używaj tego polecenia tylko wtedy, gdy takie
wyjście jest zamierzone.

Przechowuj referencje w konfiguracji projektu, na przykład
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referencje ograniczają,
która aplikacja otrzymuje wartość. Nie umieszczaj poświadczeń w plikach źródłowych,
paczkach frontendowych ani argumentach poleceń. Szyfrowanie w spoczynku nie znosi
konieczności ochrony hasła skarbca, kopii zapasowych stanu oraz konta hosta.

Zdalne wdrożenie przesyła wynikową konfigurację i środowisko migracji przez
kanał stdin SSH w Xec zamiast osadzać poświadczenia w argumentach poleceń.
Istniejąca dzierżawa wdrożeniowa nadal zabezpiecza te operacje. Konfiguracja węzła
jest materializowana w prywatnych plikach (0600), aby aplikacje mogły restartować się
niezależnie od kontrolera; administrator tego hosta może ją odczytać. Wyjście migracji
korzysta ze wspólnego mechanizmu maskowania danych diagnostycznych, ale aplikacje nadal
muszą same unikać wypisywania wartości sekretów. Nieudane lub przerwane migracje nie są
automatycznie ponawiane: zanim zdecydujesz o ich ponownym uruchomieniu, sprawdź ich dziennik.

## Wdrażanie {#deployment}

### Wdrażanie projektu — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` wykonuje albo zdefiniowany jednoetapowy potok
wdrożeniowy (sprawdzany względem `OMNITRON_DEPLOYMENT_TARGET` — zob.
[Weryfikacja potwierdzenia wdrożenia](./releases.md#deployment-target)), albo natywną,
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

Możesz też wdrożyć lub wycofać zbudowane wydanie bezpośrednio za pomocą
`omnitron stack start <project> <stack> --release <id>`. Powrót do poprzedniego
wydania przebiega według tego samego zweryfikowanego przepływu pracy z poprzednim
identyfikatorem. Dla lokalnego stosu zobacz
[Przypinanie lokalnego stosu](./releases.md#pin-a-local-stack).

`omnitron deploy app` oraz `omnitron rollback` to zachowane odmowy wykonania: kończą
działanie kodem różnym od zera bez zmiany aplikacji, ponieważ ich dawna ścieżka dla
pojedynczych aplikacji nie potrafiła ani zainstalować żądanej wersji, ani przywrócić
wcześniejszego artefaktu. Odpowiednie mutacje RPC również odmawiają przed wprowadzeniem
zmian w bazie danych lub procesach.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Buduje artefakt aplikacji bez jego wysyłania ani uruchamiania. Aby zbudować wydanie
z commitami źródłowymi, manifestami i bramkami, użyj `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Wyświetla adresy onion usług ukrytych Tor dla każdego kontenera Tor na tej maszynie
lub zawęża wynik do pojedynczego `[project]` i `[stack]`. Obsługuje globalną opcję `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktura {#infrastructure}

Zarządzaj kontenerami infrastruktury (Postgres / Redis / MinIO /
niestandardowymi) udostępnianymi dla każdej aplikacji zgodnie z `omnitronConfig.infrastructure`.

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron infra up` | Przygotuj i uruchom wszystkie usługi infrastruktury |
| `omnitron infra down` | Usuń kontenery należące do bieżącej samodzielnej konfiguracji i zachowaj ich wolumeny. Przestarzała opcja `--volumes` jest odrzucana. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Sprawdź ten host albo odszukaj stos wpisany do ewidencji i pokaż jego lokalne kontenery lub zdalne obserwacje dla poszczególnych węzłów. [Odczyt inwentarza](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Wyświetl logi jednej lub wszystkich usług infrastruktury |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Otwórz powłokę PostgreSQL lokalnego stosu lub jednorazowo wykonaj kod SQL. Polecenie zwraca kod wyjścia klienta. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Otwórz powłokę Redis lokalnego stosu lub wykonaj polecenie Redis w wybranej bazie danych. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Z opcją `--stack` dokonaj przeglądu (`--dry-run`), wykonaj (`--review` + `--request-id` po zatrzymaniu aplikacji z opcją `--keep-infrastructure`) lub sprawdź (`--status`) migracje przez właściciela stosu wpisanego do ewidencji (`OmnitronProject`). Bez opcji `--stack` w samodzielnym ekosystemie uruchom skrypty `pnpm run migrate` w przestrzeni roboczej w kolejności zależności. Zobacz [Migracje baz danych](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Odtwórz kontenery należące do tej konfiguracji, wykorzystując ich istniejące wolumeny. |

Bezpośrednie modyfikacje infrastruktury wymagają samodzielnej instalacji. W przypadku projektów deklarujących nazwane stosy używaj cyklu życia projektu i stosu do przygotowywania lub usuwania kontenerów. Węzeł przyłączony do klastra wymaga dopuszczenia w ramach protokołu cyklu życia klastra. Bezpośrednie operacje na kontenerach weryfikują własność i przed usunięciem posługują się zaobserwowanym identyfikatorem Docker.

## Potoki (automatyzacja Xec) {#pipelines-xec-automation}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron pipeline check <file>` | Zweryfikuj definicję JSON i jej graf zależności w trybie offline |
| `omnitron pipeline list` | Wyświetl listę wszystkich potoków |
| `omnitron pipeline show <id>` | Sprawdź jedną definicję i jej bieżącą rewizję |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Utwórz definicję JSON lub zastąp jej przejrzaną rewizję bez nadpisywania równoległych zmian |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Zapisz trwale stabilne, przejrzane żądanie bez jego wykonywania |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Przejmij i jednorazowo uruchom przygotowane żądanie |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Kontynuuj od przejrzanego punktu kontrolnego bez ponownego wykonywania ukończonych prac |
| `omnitron pipeline reconcile <runId>` | Sprawdź zdalne potwierdzenia uruchomienia bez zlecania nowych zadań |
| `omnitron pipeline run <id> [--params-file <file>]` | Odczytaj bieżącą rewizję i przekaż ją do wykonania |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Sprawdź kroki, próby, status, zachowane dane wyjściowe i opcjonalną weryfikację potwierdzenia powłoki |
| `omnitron pipeline cancel <runId>` | Zażądaj anulowania i poczekaj na własne wykonanie |

Wszystkie metody RPC potoków wymagają uprawnień `admin`. Parametry są danymi, a nie podstawieniami w kodzie źródłowym. Nieudane, anulowane i przerwane uruchomienia powodują niezerowy kod wyjścia polecenia statusu. Zobacz [Automatyzacja Xec](./automation.md), aby zapoznać się z definicjami, limitami i zachowaniem podczas odzyskiwania.

## Kopie zapasowe {#backups}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron backup create [database]` | Tworzy kopię zapasową jednej bazy danych albo — bez argumentu — każdej lokalnie udostępnionej bazy danych stosu |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Zapisuje bieżącą zawartość obiektów jednego bucketu |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Zapisuje tożsamość onion jednego stosu |
| `omnitron backup full` | Przechodzi przez bazy danych stosów, zadeklarowane buckety MinIO, klucze Tor oraz stan demona na tym hoście |
| `omnitron backup list` | Wyświetla kopie zapasowe wraz z ich identyfikatorem, stosem, celem i bucketem |
| `omnitron backup restore <id>` | Przywraca kopię do zapisanego źródła |
| `omnitron backup schedule <target> <cron>` | Planuje harmonogram dla jednej bazy danych, wszystkich baz danych (`all`) lub pełnego przebiegu (`full`) |
| `omnitron backup schedules` | Wyświetla skonfigurowane harmonogramy, ich ostatni wynik i następne uruchomienie |
| `omnitron backup unschedule <target>` | Usuwa harmonogram |

Aby pominąć jedną lokalną bazę danych w cyklicznym przebiegu `all` lub `full`,
skonfiguruj [wykluczenie bazy danych z harmonogramu](./configuration.md#scheduled-database-exclusions)
na demonie zarządzającym jej harmonogramem. Polecenie `omnitron backup schedules` wskazuje
bazy danych dostępne wyłącznie do ręcznego tworzenia kopii zapasowych. Jego wyjście JSON zawiera wczytane
`scheduledDatabaseExclusions` oraz `excludedDatabases` dla każdego przebiegu. Ręczne
wywołanie `omnitron backup create catalog/dev/cache` nadal tworzy kopię wybranej bazy danych.

W przypadku kopii zapasowych zasobów jawnie podawaj projekt i stos. Infrastruktura utrzymywana
po zatrzymaniu procesów zapisujących aplikacji pozostaje osiągalna. Demon weryfikuje
własność kontenera i używa jego niezmiennego identyfikatora. Indeks archiwów zapisuje
projekt, stos i bucket; przywracanie odrzuca niedostępne źródło zamiast
wybierać inny stos. Starsze archiwa bez metadanych źródła wymagają dokładnie
jednego kwalifikującego się celu lokalnego. Starsze archiwa obiektów odwołują się do bucketu `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Tworzenie i przywracanie kopii wymagają uprawnień administratora. Klienci CLI i Console współdzielą
kontrakt Netron `OmnitronBackups`; metoda `createArtifactBackup` przyjmuje
`{ project, stack, kind: 'storage-objects', bucket }` albo
`{ project, stack, kind: 'tor-keys' }`.

Przebieg `full` raportuje każdy cel niezależnie, w tym niezadeklarowane listy
bucketów oraz błędy. Obejmuje on zasoby udostępnione na demonie odbierającym żądanie;
nie kontaktuje się automatycznie ze zdalnymi demonami. Spis bucketów MinIO pochodzi
z zadeklarowanego pola `buckets` stosu. Jawne zapisanie artefaktu może wskazać inny
bucket w tej samej udostępnionej usłudze.

Zawartość obiektów jest przesyłana strumieniowo przez współdzielony potok kopii zapasowych z ograniczoną współbieżnością.
Każda operacja posiada prywatny katalog poświadczeń; poświadczenia nie pojawiają się w
argumentach poleceń na hoście. Migawka jest publikowana dopiero po transferze i walidacji
archiwum. Zmiany spisu obiektów w trakcie kopiowania, nieobsługiwane nazwy obiektów oraz nazwy
kolidujące w przenośnym systemie plików powodują jawny błąd.

Te archiwa obiektów zachowują bieżącą zawartość bajtową, bez historii wersji S3, polityk,
metadanych obiektów ani tagów. Pełny przebieg nie stanowi atomowej migawki pomiędzy usługami.
Jeśli wymagana jest spójność aplikacji, wstrzymaj procesy zapisujące. Przywracanie nadpisuje
klucze z archiwum, pozostawia pozostałe klucze bez zmian i wymaga istniejącego bucketu. Jeśli przywracanie
zostanie przerwane, uzgodnij stan miejsca docelowego przed wznowieniem zapisu.

Zrzuty baz danych korzystają z prywatnego pliku tymczasowego oraz jednego terminu dla lokalnego procesu,
kompresji, zapisu plików i publikacji. Domyślny budżet czasowy transferu bazy danych wynosi
30 minut na zrzut lub przywrócenie. Skonfiguruj go na każdym demonie zgodnie z opisem w
[polityce kopii zapasowych baz danych](./configuration.md#database-backup-policy). Plik docelowy
jest tworzony na wyłączność; istniejący plik nigdy nie jest nadpisywany. Zawartość pliku oraz
katalog nadrzędny są synchronizowane przed potwierdzeniem pomyślnej publikacji. Jeśli publikacji
lub indeksowania nie można potwierdzić, kompletny plik docelowy zostaje zachowany, a błąd
wskazuje nazwę pliku i charakter niepewności. Sprawdź tę ścieżkę oraz indeks kopii zapasowych przed
ponowieniem operacji.

Historyczne wpisy `.meta.json` są usuwane dopiero wtedy, gdy indeks SQLite trwale
potwierdzi tę samą tożsamość i metadane. Błąd bazy danych, sprzeczny wpis lub
niepowodzenie usunięcia pliku powodują zachowanie pliku źródłowego do późniejszej ponownej próby. Chroni to indeks;
nie weryfikuje jednak, czy archiwum pozwala przywrócić dane aplikacji.

Nieudane żądania, częściowe zapisanie kopii oraz pusty przebieg zwracają niezerowy kod
wyjścia CLI. Operacje przywracania i zmiany harmonogramów wymagają pozytywnego potwierdzenia.
Polecenia odczytu odróżniają brak danych diagnostycznych od pustego indeksu i nadal
pokazują nieobjęte stosy, gdy nie istnieją żadne kopie zapasowe ani harmonogramy. W skądinąd
pomyślnym zapytaniu o status wcześniej nieudany zaplanowany przebieg nadal widnieje jako ostrzeżenie.

Polecenie `omnitron backup schedules` wyświetla obowiązujący budżet czasowy transferu bazy danych obok
harmonogramów i ich ostatnich wyników; opcja `--json` zwraca te same dane diagnostyczne.
Przekroczenie budżetu czasowego oznacza nieudaną operację, a nie udaną częściową kopię zapasową.
Przywracanie baz PostgreSQL ignoruje prywatne pliki startowe `psql` i zatrzymuje się na pierwszym błędzie
SQL. Ani błąd SQL, ani przekroczenie limitu czasu nie wycofuje instrukcji już zastosowanych w
celu: przywracanie nie odbywa się w pojedynczej transakcji. Pozostaw procesy zapisujące zatrzymane i
sprawdź bazę docelową przed podjęciem decyzji o ponownym przywróceniu lub innym sposobie odzyskiwania.

Zakończenie działania lokalnego klienta Docker nie dowodzi, że polecenie uruchomione wewnątrz kontenera zostało
zatrzymane. Potok zgłasza niedokończone czyszczenie zamiast deklarować zakończenie procesu.
Budżet bazy danych dotyczy każdego zrzutu i przywracania PostgreSQL na tym demonie;
transfery S3 oraz archiwa Tor mają oddzielne limity. Nadpisywanie ustawień dla poszczególnych baz danych oraz
weryfikowane zatrzymywanie poleceń exec wewnątrz kontenera nie są zaimplementowane.

### Inspekcja i uzgadnianie pojedynczej operacji {#backup-operation-recovery}

**Dostępne od Omnitron 0.4.13.** Polecenia te udostępniają istniejący
kontrakt operacji `OmnitronBackups`. Korzystają z tych samych potwierdzeń co kontroler;
nie istnieje osobny wykaz zadań CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

Polecenie `omnitron backup operations` wyświetla niezakończone próby utworzenia i przywrócenia kopii zapasowej. Z pełnym identyfikatorem UUID
odczytuje tę próbę wraz z historią stanów końcowych. Inspekcja ma charakter tylko do odczytu.
Anulowanie i uzgadnianie wymagają uprawnień administratora oraz dokładnego numeru rewizji,
który poddano inspekcji. Nieaktualna rewizja kończy się błędem bez pobierania nowszej i
ponawiania akcji.

`reconcile` obserwuje to samo wykonanie; nigdy nie powtarza zrzutu ani przywracania.
`cancel` zwraca się do właściciela o zatrzymanie danej próby i oczekuje na potwierdzenie w ograniczonym czasie.
Pomyślne uzgodnienie może zwrócić **nieudaną** kopię zapasową: oznacza to potwierdzenie zatrzymania
jej wykonania, a nie utworzenie archiwum. Niezakończony lub nieznany
wynik zwraca niezerowy kod wyjścia i `BACKUP_OUTCOME_UNCONFIRMED` wraz z pełnym
potwierdzeniem w błędzie JSON. Nieprzejrzana próba zachowuje rezerwację zasobu. Żadne z tych poleceń nie promuje
niekompletnego archiwum ani nie wymyśla identyfikatora kontenera, gdy jego utworzenie nie zostało potwierdzone.

W backendzie zbudowanym z użyciem `982499fb` przeterminowany transfer bazy danych otrzymuje
kod `BACKUP_DEADLINE_EXCEEDED`. Przed podjęciem działania sprawdź jego `state`. Potwierdzenie ze stanem `failed`
daje pewność, że wykonanie się zakończyło. Potwierdzenie ze stanem `unknown` oznacza, że termin
upłynął i wykonanie nadal wymaga uzgodnienia. Identyfikator UUID operacji wiąże
potwierdzenie z komunikatem diagnostycznym demona zawierającym fazę transferu i liczbę bajtów
archiwum. W starszych kompilacjach sprawdź odpowiadający zaplanowany przebieg lub błąd demona,
gdy potwierdzenie zgłasza jedynie `BACKUP_FAILED`.

### Przegląd nieznanej kopii zapasowej {#backup-unknown-review}

**Dostępne od Omnitron 0.4.13.** Gdy uzgadnianie wykonawcy nie pozwala ustalić
wyniku kopii zapasowej bazy danych, administrator może użyć `omnitron backup acknowledge`,
aby zezwolić na wykonanie nowej kopii bez twierdzenia, że poprzednia powiodła się, nie powiodła lub została zatrzymana:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Polecenie zapisuje uwierzytelnionego aktora, powód, znacznik czasu oraz przejrzaną
rewizję w oryginalnym potwierdzeniu. Jego stan pozostaje `unknown`; nie ma
dowodu ukończenia ani certyfikowanego archiwum. Istniejące archiwa oraz nierozwiązane pliki
tymczasowe pozostają nienaruszone. Stary identyfikator operacji nie może zostać uruchomiony ponownie. **Nowy** identyfikator kopii może
zarezerwować bazę danych, podczas gdy przywracanie i pozostałe operacje na tym zasobie pozostają zablokowane,
dopóki natywne uzgodnienie nie potwierdzi, że stare wykonanie zatrzymało się lub nie istnieje.
Kontroler odmawia przeglądu, dopóki nadal posiada tę próbę lub przygotowuje
przekazanie środowiska uruchomieniowego. Polecenie `backup operations` nadal wyświetla przejrzane próby o nieznanym stanie.

Zerowy kod wyjścia potwierdza wyłącznie zatwierdzenie przeglądu. Po przerwanej
odpowiedzi sprawdź oryginalne potwierdzenie zamiast powtarzać decyzję z
nowszą rewizją. Anulowanie i uzgadnianie zachowują własne kontrole wyniku.

W przypadku kontrolera sprzed wprowadzenia tego RPC opcja `--offline` korzysta z tego samego dziennika operacji.
Wymaga ona zatrzymania wszystkich zarządzanych usług w standardowym cyklu życia,
czystego zamknięcia zapisanego właściciela i natywnych dowodów stanu procesu oraz wybranego środowiska uruchomieniowego
obsługującego przegląd kopii zapasowych. Samo polecenie **nie** zatrzymuje usług. Przygotuj
okno serwisowe i plan wycofania przed użyciem tej ścieżki; standardowe polecenie online
nie wymaga zatrzymywania usług na kontrolerze obsługującym tę funkcję.

Po zapisaniu przeglądu wybór środowiska uruchomieniowego, podmiana backendu oraz odzyskiwanie
odrzucają kontroler, który nie potrafi zachować historii przeglądu i ograniczenia przywracania.
Wycofanie musi zachować kompatybilny backend, nawet jeśli wydania aplikacji lub
właściciel wykonania wrócą do poprzednich wersji. Jest to decyzja o dopuszczeniu,
a nie naprawa brakującego potwierdzenia wykonania.

Harmonogramy są zachowywane po restartach demona; nie są jednak uruchamiane w czasie jego przestoju.
Aktywne tworzenie kopii, przywracanie oraz zaplanowana retencja blokują przekazanie backendu. Przygotowanie
wstrzymuje przyjmowanie harmonogramów, a przerwane przekazanie ponownie aktywuje utrwalone harmonogramy.

Omnitron 0.4.9 izoluje również jawne operacje `OmnitronBackups.deleteBackup`.
Usuwanie archiwów odbywa się asynchronicznie, więc kasowanie dużych plików nie zatrzymuje
RPC ani sygnałów heartbeat. Przywracanie i usuwanie jednego archiwum są serializowane; niezależne
archiwa pozostają niezależne. Usunięcie jest potwierdzane dopiero po usunięciu plików oraz
wpisu w indeksie. W razie niepowodzenia sprawdź zgłoszony identyfikator przed ponowieniem próby:
pliki mogą już nie istnieć, podczas gdy indeks przechowuje stan niedokończonego czyszczenia.
Wyświetlanie listy nigdy nie kończy takiego usuwania niejawnie.

## Kubernetes {#kubernetes}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron k8s pods [namespace]` | Wyświetla pody Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Skaluje obiekt Deployment |

## Węzły (maszyny infrastruktury) {#nodes-infrastructure-machines}

Dodawaj maszyny fizyczne lub wirtualne na potrzeby operacji na flocie oraz
zdalnych wdrożeń. W przeciwieństwie do `remote daemons` węzły to cele SSH,
na których daemon może działać, ale nie musi.

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron node list` (alias `ls`) | Dodane węzły i ostatnio zaobserwowany stan łączności. Flaga `--json` zwraca pełne identyfikatory w `data.nodes`. |
| `omnitron node add ...` | Dodaj węzeł (zobacz flagi poniżej) |
| `omnitron node update <id> ...` | Zaktualizuj węzeł |
| `omnitron node remove <id>` (alias `rm`) | Usuń węzeł |
| `omnitron node check [id]` | Sprawdzenie łączności (dla wszystkich węzłów, jeśli pominięto) |
| `omnitron node ssh-keys` | Wyświetl dostępne klucze SSH z `~/.ssh/` |
| `omnitron node reconcile <node>` | Sprawdź historyczne niezweryfikowane metryki; tylko dla administratora |
| `omnitron node alert-drill <node> [--reconnect]` | Dodaj do kolejki i zweryfikuj [oznaczony incydent testowy](./observability.md#alert-drill) z jednego przyłączonego procesu roboczego. Wymaga uprawnień administratora. |

Do automatyzacji floty użyj `omnitron --json node list`. Każdy węzeł zawiera pełny identyfikator, punkty końcowe, środowisko uruchomieniowe, tagi i ostatni status. Status o wartości null oznacza, że kontroler nie ma jeszcze żadnej obserwacji. To samo polecenie działa również ze starszymi kontrolerami.

Narzędzia przeglądarkowe i CLI interpretujące surowe wyniki sprawdzania węzłów mogą
importować `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` oraz typy `OmnitronCheck` /
`OmnitronFinding` z pakietu `@omnitron-dev/omnitron/node-check`. Klasyfikuje on
każdą obserwację jako `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
dzięki czemu przekroczenia limitu czasu SSH lub zniekształcone dane wyjściowe nigdy nie są
błędnie interpretowane jako `not-installed` ani `not-running`.

W przypadku uwierzytelniania kluczem SSH ewidencja węzłów przechowuje odwołanie do pliku lub zaszyfrowany klucz prywatny. Podczas odczytu lub edycji węzła dla klucza osadzonego wyświetlana jest opcja **Zachowaj zapisany klucz** (Keep stored key). Zmiana hosta, portu lub konta SSH węzła wymaga jawnego wyboru poświadczenia. Istniejące klucze osadzone są przenoszone do sejfu (vault) podczas uruchamiania. Jeśli sejf jest niedostępny, oryginalne poświadczenie jest zachowywane na potrzeby odzyskiwania, a kontroler zgłasza oczekującą migrację.

Polecenie `node reconcile` działa w trybie tylko do odczytu, chyba że podano flagę
`--restore`. Porównuje zachowane próbki źródłowe z bazą PostgreSQL na podstawie
oryginalnego znacznika czasu, wartości i znormalizowanych etykiet. Pasujące próbki są
wykorzystywane ponownie, a brakujące próbki są przywracane w ramach trwałej transakcji
magazynu danych Titan. Źródło akceptuje dowód dopiero po zatwierdzeniu tej transakcji.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

Flaga `--pages` przyjmuje domyślnie wartość `1` i akceptuje zakres `1..2000`; jedna strona
zawiera maksymalnie 256 wpisów i 2 MiB. Wyjście JSON zawiera liczniki, nierozstrzygnięte
wiersze źródłowe oraz obiekt `continuation`. Przekaż wartości `after`, `through` i `epoch`
z tego obiektu za pomocą flag `--after`, `--through` i `--epoch`, aby wznowić przetwarzanie.
Po nieudanym potwierdzeniu ponów próbę z tym samym kursorem. Powtórzenie zakończonej
naprawy nie tworzy nowych próbek.

Źródło musi obsługiwać protokół uzgadniania. Starszy węzeł bez niezweryfikowanych
wpisów odpowiada operacją bez efektu (no-op). W przypadku starszego węzła z brakami
przygotuj zgodną aktualizację lub zweryfikowany proces konserwacyjny; polecenie nie
wykonuje po cichu żadnego kodu przez SSH. Zobacz [uzgadnianie historyczne](./cluster.md#reconcile-historical-metric-receipts).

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
zatwierdza hasło lub hasło zabezpieczające klucz (passphrase), a **Ctrl+C** anuluje operację
bez zmiany węzła. Potok jest odczytywany do znaku EOF; jedno końcowe zakończenie linii
LF/CRLF jest usuwane, natomiast spacje pozostają zachowane. Limit danych wejściowych wynosi
64 KiB. Sekrety nigdy nie są przekazywane jako argumenty wiersza poleceń.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

W poleceniu `node update` sekret dotyczy zapisanej dla węzła metody uwierzytelniania,
chyba że flaga `--ssh-auth` jawnie ją zmieni. Dzięki temu istniejący węzeł uwierzytelniany
kluczem otrzymuje hasło zabezpieczające klucz bez konieczności powtarzania `--ssh-auth key`.

## Webapp (interfejs Console) {#webapp-console-ui}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron webapp build` | Zbuduj pakiet React + Vite |
| `omnitron webapp start [-f]` | Uruchom Console i włącz autostart; `-f, --force` jawnie zastępuje kontener należący do tej instancji |
| `omnitron webapp stop` | Zatrzymaj Console tej instancji i wyłącz autostart |
| `omnitron webapp status` | Odczytaj stan kontenera i opublikowany adres |
| `omnitron webapp open` | Otwórz Console, uruchamiając ją w razie potrzeby tymczasowo bez zmiany ustawień autostartu |

Omnitron 0.4.13 zapewnia jeden cykl życia Console dla CLI i daemona. Uruchamianie
korzysta z lokalnego gniazda administratora obsługującego daemona oraz z jego
skonfigurowanych portów i polityki publikacji. Polecenia statusu i zatrzymywania
sprawdzają Dockera niezależnie, więc awaria backendu nie uniemożliwia zatrzymania
jego Console. Aktywna, zweryfikowana aktualizacja środowiska uruchomieniowego
blokuje zmiany w Console do czasu, aż jej potwierdzenie (receipt) osiągnie stan końcowy.
Te lokalne operacje cyklu życia wykorzystują natywne blokowanie macOS/Linux.

Wszystkie pięć poleceń obsługuje globalną flagę `--json`. Wyjście budowania zawiera
`distPath` i `durationMs`, a dane wyjściowe podprocesu budowania są przechwytywane.
Uruchamianie (start) raportuje zaobserwowane wartości `running`, `healthy`, `port`,
`url` oraz `autoStart`; zatrzymywanie (stop) raportuje `stopped` i `autoStart`.
Wartość null pola `autoStart` oznacza, że nie istniała zapisana konfiguracja daemona
do zaktualizowania. Otwieranie (open) czeka na systemowy program uruchamiający przeglądarkę
i raportuje `browserOpened` oraz informację, czy najpierw uruchomiono Console.

Błędy cyklu życia rozróżniają wartości `outcome: "not-started"` (na przykład gdy brakuje
daemona), `"unknown"` (operacja na kontenerze nie powiodła się i mogła wprowadzić
częściowe zmiany) oraz `"applied"` (akcja dotycząca Console zakończyła się powodzeniem,
ale kolejny krok, taki jak otwarcie przeglądarki systemowej, zakończył się niepowodzeniem).
Wynik „applied” nie jest wycofaniem zmian (rollback). Przed ponowieniem próby sprawdź
`omnitron --json webapp status`.


## Baza wiedzy (MCP) {#knowledge-base-mcp}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron kb mcp` | Uruchom serwer MCP stdio dla asystentów AI |
| `omnitron kb index [--full] [--watch]` | Ponownie zaindeksuj bazę wiedzy |
| `omnitron kb status` | Stan i statystyki indeksu bazy wiedzy |
| `omnitron kb query <question>` | Przetestuj zapytanie do bazy wiedzy |

## Kody wyjścia {#exit-codes}

| Kod | Znaczenie |
| --- | --------- |
| `0` | Sukces |
| `1` | Błąd ogólny (błąd RPC, błąd konfiguracji, niespełniona bramka lub blokada) |
| `2` | Daemon nieosiągalny, `JSON_OUTPUT_UNSUPPORTED`, niezgodność sumy kontrolnej `migrate verify` lub niekompletne dowody z `stack diagnose` / `release status` |
| `3` | Nieudana autoryzacja |
| `130` | Przerwanie przez `Ctrl+C` (`SIGINT`) |

W połączeniu z wyjściem `--json` wystarcza to do sterowania dowolnym potokiem CI lub
agentowym.

## Wskazówki {#tips}

- **`omnitron --json status | jq ...`** — przekieruj wyjście do jq, aby wykonać dowolne
  sprawdzenie w skrypcie.
- **`omnitron logs my-app -f --grep error`** — zawęź śledzenie logów do często
  występującego wzorca.
- **`omnitron exec my-app users findById '"u_42"'`** — zwróć uwagę na ciąg JSON
  ujęty w cudzysłów jako argument.
- **`omnitron status` przed `up`** — sprawdzenie, co już działa, zapobiega
  przypadkowemu podwójnemu uruchomieniu.
- **`omnitron --json`** w przepływach agentowych — nigdy nie parsuj stylizowanego
  wyjścia; nie ma ono stabilnego formatu.

## Wydania {#releases}

Polecenie `omnitron release` buduje i weryfikuje artefakty na podstawie commitów projektu
i środowiska uruchomieniowego. Zobacz [Wydania i weryfikacja](./releases.md), aby poznać
polecenia budowania, atestacji, transferu do magazynu artefaktów i retencji.

Użyj `omnitron release status <project>`, aby zobaczyć bieżące stany stosów, osiągalność
węzłów i liczbę aplikacji obok ich ostatnio zapisanych wdrożeń. Flaga `--json` zawiera
te same dane dowodowe. Kod wyjścia `2` sygnalizuje niekompletną odpowiedź, w tym brak
zgłoszonej bieżącej tożsamości wydania; nie należy tego traktować jako „nic nie wdrożono”.
Polecenia `release list` i `show` opisują artefakty kontrolera oraz historię audytu,
a nie oznaczają, że te artefakty aktualnie działają.

Polecenie `omnitron release status <project> --inspect-installed` dodaje jawną inspekcję
tylko do odczytu zachowanych archiwów każdego stosu, kodu rozruchowego (bootstrap) oraz
zgłoszonej kompilacji frameworka. Nie uruchamia ponownie aplikacji ani nie zmienia dowodów
ich uruchomienia. Suma SHA-256 archiwum i liczba bajtów identyfikują każde pasujące wydanie
w katalogu; modyfikacje, niejednoznaczne dopasowania i niedostępne backendy węzłów pozostają
widoczne. Wyjście JSON przechowuje te wyniki w polu `installed`, oddzielnie od
zweryfikowanych potwierdzeń uruchomienia (launch receipts) i historii audytu. Zgodny kod
rozruchowy (bootstrap) stanowi jedynie sprawdzenie częściowe, a nie dowód poprawności całego
zainstalowanego lub załadowanego kodu. Operacja jest dostępna dla obserwatorów (viewers)
i ograniczona limitami węzłów, archiwów oraz czasu.

## Dodatkowe polecenia operacyjne {#additional-operational-commands}

| Polecenie | Zachowanie i ważne opcje |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uruchamia narzędzie kont projektu na zdalnym stosie. `--username` tworzy konto i zapisuje wygenerowane hasło w skarbcu; `--show` oraz `--census` służą do jego inspekcji. `--remove` wymaga identyfikatora konta. Projekt dostarcza własny model ról i implementację narzędzia. |
| `omnitron stack maintenance <project> <stack> [action]` | Domyślnie odczytuje blokadę konserwacji bramy. `on --minutes 15` ustawia blokadę na ograniczony czas; `off` ją zwalnia. |
| `omnitron remote restart <alias> <app>` | Restartuje wskazaną aplikację na skonfigurowanym zdalnym demonie. |
| `omnitron fleet rollout import <runtimes...>` | Przyjmuje zapieczętowane kompilacje dla systemu Linux na koncie kontrolera. Identyczne importy ponownie wykorzystują niezmienny wpis w katalogu. |
| `omnitron fleet rollout builds` | Wyświetla listę commitów w katalogu, architektur, wersji Node i skrótów (digest). Obsługuje `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Zapisuje partię i uruchamia kwalifikację. `--stage` dystrybuuje pasujące kompilacje z katalogu. `--apply` przekazuje plan po zakwalifikowaniu każdego węzła. `--wait` śledzi kwalifikację lub aktywację. Użyj `--request-id <uuid>`, aby wysłać żądanie idempotentnie. |
| `omnitron fleet rollout apply <id>` | Uruchamia zweryfikowaną, zarządzaną aktualizację backendu w zaplanowanej kolejności. |
| `omnitron fleet rollout status [id]` | Odczytuje zapisany plan i wynik każdego serwera. Użyj `--wait`, aby śledzić postęp. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Weryfikuje niepewny wynik na podstawie bieżących dowodów z węzła (użyj `--superseded-by` podczas uzgadniania z nowszym zapieczętowanym commitem). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Zachowuje niezmienne pule zasobów statycznych między wydaniami na zdalnym węźle lub lokalnie (`--local`). Zobacz [Niezmienne pule zasobów statycznych](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokalny przepływ pracy powiernika oparty na gnieździe Unix do dwustronnego zatwierdzania starszych powiązań infrastruktury za pomocą Ed25519 + X25519. Zobacz [Zachowane powiązania infrastruktury](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Sprawdza lokalnie zainstalowane narzędzia CLI dostawców Agent Studio oraz gotowość adapterów. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Łączy lokalny adapter subskrypcji z przestrzenią roboczą projektu lub pokojem planowania. Zobacz [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Buduje i instaluje Omnitron na skonfigurowanych węzłach. Zacznij od `--dry-run`; `--keep` określa liczbę zachowywanych wersji. Drzewo robocze z niezatwierdzonymi zmianami wymaga `--allow-dirty`. |
| `omnitron secret generate <key>` | Generuje sekret w skarbcu bez wypisywania jego wartości. `--bytes` akceptuje wartości 16–1024, domyślnie 32; `--encoding` akceptuje base64, base64url lub hex. |
| `omnitron secret copy <from> <to>` | Kopiuje wartość między kluczami w skarbcu bez jej wypisywania. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generuje parę: hasło RPC oraz wartość uwierzytelniania dla bitcoind. Wymaga `--user-key` i `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Sprawdza usługi na zdalnym hoście bez ich modyfikowania. Opcjonalne, powtarzalne selektory: `--unit`, `--path`, `--snap`, `--config`. Klucze konfiguracyjne z poświadczeniami są odrzucane. |
| `omnitron audit` | Wyświetla listę zmian w płaszczyźnie sterowania, od najnowszych. Filtruj za pomocą `--action`, `--resource`, `--actor` oraz `--before`. Kolejną stronę pobierz przy użyciu `--before-id <entry-id>`; nie łącz obu opcji kursora. `--limit` akceptuje wartości 1–500, domyślnie 50. |

Tryby czyszczenia kont należą do narzędzia projektu: `--leftovers` wykonuje
spis, `--leftovers rehearse` prezentuje podgląd usuwania w wycofywanych
transakcjach, a `--leftovers apply` zleca zatwierdzone usunięcie. Sprawdź spis
oraz politykę projektu przed uruchomieniem czyszczenia.

Potwierdzenia planów floty udostępniają pole `backupOperations` dla każdego celu.
CLI i Console wyświetlają ich identyfikatory, rewizje oraz zasoby przed
zastosowaniem planu. Ukończone archiwa pozostają dostępne. Zakończona próba nie
wymaga anulowania; zmienione lub nowe aktywne próby wymagają ponownego przeglądu.
Automatyczne wycofanie nie ma uprawnień do anulowania kopii zapasowych rozpoczętych
po utworzeniu planu.

## Odzyskiwanie floty i ingress hosta {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` zleca wybranemu węzłowi odzyskanie
aktywacji pakietu na podstawie jego potwierdzenia. Użyj potwierdzenia wygenerowanego
przez odpowiednią operację; odzyskiwanie nie jest nowym wydaniem ani poleceniem
do wdrażania dowolnych plików.

`omnitron infra ingress` zarządza warstwą ingress należącą do hosta niezależnie
od stosów aplikacji. Operacje oparte na manifeście używają `expectedGeneration` do
kontroli typu compare-and-swap, dzięki czemu nieaktualny plan nie może nadpisać
nowszego stanu właściciela:

- `omnitron --json infra ingress configure <host.json>` — jednorazowa, niezmienna konfiguracja serwera proxy hosta
- `omnitron --json infra ingress status` — odczyt skonfigurowanych i zaobserwowanych generacji, `ownerRevisions` oraz `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — kontrola dopuszczenia w trybie tylko do odczytu (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — niezmienne przygotowanie (staging) + rzeczywiste `nginx -t` (`nativeConfigValidated: true`, zwraca `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — atomowa publikacja dowiązania symbolicznego + potwierdzenie przez loopback (obsługuje `preparedOwnerRevision` oraz początkowe przejęcie starszej konfiguracji w trybie `takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — usunięcie jednego właściciela `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — wycofanie jednego właściciela przy użyciu `fromGeneration`, `expectedGeneration` oraz `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — wycofanie początkowego przekazania starszego źródła (origin) o numerze sekwencji 1, zanim dołączy kolejny najemca
- `omnitron --json infra ingress recover` — uzgodnienie przerwanej publikacji lub dziennika przejęcia

Zobacz [Publiczny ingress należący do hosta](./infrastructure.md#host-owned-public-ingress), aby poznać schematy manifestów oraz wymagania wstępne przejęcia.

Na czas kontrolowanego okna konserwacji zachowaj domeny, TLS i zarezerwowane porty
właściciela oraz ustaw `[{ "path": "/", "deny": 503 }]` dla lokalizacji każdej trasy.
Przeprowadź walidację i zastosowanie przed zmianą usług lub montowań statycznych.
HTTPS zwraca `503`, `Retry-After: 60` oraz `Cache-Control: no-store`; inni właściciele
zachowują swoje trasy. Zachowaj poprzednią generację i rewizję właściciela z okna
konserwacji na potrzeby `infra ingress restore`. Otwórz ruch dopiero po pomyślnym
przejściu prywatnych testów gotowości. Przywrócenie warstwy ingress zmienia routing,
a nie procesy aplikacji ani dane. Tryb konserwacji utrzymuje się po restartach
demona aż do jawnej publikacji lub przywrócenia.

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

Zobacz [Dostęp do Console](./access.md), aby uzyskać informacje o wprowadzaniu haseł, stronicowaniu kont i atomowych zmianach ról. Zobacz [Przestrzeń robocza SSH](./terminal.md), aby poznać niezależnie weryfikowane przypięte klucze hostów (host pins), własność sesji i rozłączanie za pomocą `Ctrl+]`.

| Polecenie | Wynik |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Podpisz zweryfikowane zgłoszenie (enrollment) na odłączonym od sieci hoście inicjującym. Podaj `--key-file` i `--output`, aby zapisać publiczne podpisane zgłoszenie. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Efektywne uprawnienia RPC z działającego demona |
| `omnitron access users` | Bezpieczny katalog kont z kursorem kontynuacji |
| `omnitron access create` | Utwórz konto z hasłem odczytanym z ukrytego monitu lub ze strumienia stdin |
| `omnitron access role` | Zmiana roli typu compare-and-swap oraz unieważnienie sesji |
| `omnitron access revoke` | Unieważnij sesje konta |
| `omnitron node ssh-key` | Sprawdź odcisk palca hosta lub jawnie mu zaufaj |
| `omnitron node ssh` | Interaktywna powłoka przez Xec |
| `omnitron terminal list` | Wyświetl listę sesji należących do bieżącego wywołującego |
| `omnitron terminal close` | Zamknij własny terminal |

## Przestrzeń robocza plików {#file-workspace}

`omnitron files` współdzieli audytowaną usługę plików Console. Dostępne polecenia to `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` oraz `upload-abort`. Wszystkie obsługują `--json`; sprawdzane mutacje używają zaobserwowanego parametru `--version`. Dla pojedynczego katalogu `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` jawnie wybiera plik archiwum lub odtworzony folder; `archive-formats --node <source> --to-node <destination>` bada parę węzłów. Zobacz [Przestrzeń robocza plików](./files.md), aby poznać flagi, przykłady, zasady własności, limity i odzyskiwanie.

Dane JSON zatrzymywania i statusu stosu zawierają trwałe pole `stopOperation` z
potwierdzeniem dla każdego węzła. Utracona odpowiedź pozostaje niepotwierdzona, a CLI
kończy działanie błędem, dopóki każdy wymagany węzeł nie potwierdzi zatrzymania.
Zobacz [potwierdzone zatrzymywanie stosów](./projects.md#confirmed-stack-stops), aby
poznać zasady ponawiania, istniejące powiązania alokacji oraz wymagania wstępne
aktualizacji.

## Zobacz także {#see-also}

- [Architektura](./architecture.md) — co robi każdy komponent
- [Demon](./daemon.md) — co faktycznie robią `up` / `down`
- [Dokumentacja usług](./services-reference.md) — powierzchnia RPC, do której odwołuje się każde
  polecenie CLI
- [Console](./console.md) — odpowiednik w interfejsie graficznym (GUI)
