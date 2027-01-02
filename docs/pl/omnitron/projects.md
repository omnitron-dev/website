---
id: "pl/omnitron/projects"
slug: "/pl/docs/omnitron/projects"
title: "Projekty i stosy"
description: "Twórz lub rejestruj projekty Xec i Kysera, uruchamiaj jednorazowe polecenia oraz nadzoruj aplikacje w nazwanych środowiskach."
locale: "pl"
canonicalId: "omnitron/projects"
canonicalSha256: "437292505b634d78"
---

# Projekty i stosy {#projects-and-stacks}

Zarejestruj repozytorium raz. Projekt jest właścicielem swoich aplikacji oraz wewnętrznych bibliotek, natomiast stos określa wybór aplikacji, infrastrukturę i rozmieszczenie dla jednego nazwanego środowiska.
`local`, `test`, `stage` i `prod` to zwykłe nazwy stosów, a nie osobne projekty.
Stos może działać na jednej maszynie lub obejmować kilka węzłów, łącząc procesy, kontenery
oraz jawnie skonfigurowane usługi zewnętrzne.

| Granica | Obejmuje | Nie oznacza |
| --- | --- | --- |
| Projekt | Repozytorium, definicje aplikacji, biblioteki wewnętrzne, konfiguracje stosów | Jednego serwera ani jednego środowiska |
| Stos | Wybór aplikacji, nadpisania usług, węzły, politykę wdrożeń | Nowego projektu ani kopii kodu źródłowego |
| Rozmieszczenie | Konkretną aplikację lub usługę na węźle fizycznym | Własności całego stosu |
| Połączenie z usługą | Jawny adres docelowy i poświadczenia konsumenta | Uprawnień do wdrażania ani zatrzymywania dostawcy |

Współdzielony kod wewnętrzny przechowuj w pakietach przestrzeni roboczej. Niezależnie wersjonowane biblioteki pobieraj
z [rejestru pakietów Omnitron](../getting-started/package-registry.md) i blokuj ich wersje. Kopia robocza używana podczas programowania jest jawnym
lokalnym nadpisaniem, a nie zależnością produkcyjną od systemu plików innego repozytorium.

## Wybierz projekt na podstawie obciążenia {#choose-a-project}

Omnitron 0.4.15 oferuje niezależne opcje automatyzacji, przechowywania danych i nadzoru w sekcji **Projekty → Utwórz projekt**. Wybierz zadanie poniżej, aby zobaczyć odpowiadające mu polecenie CLI. Każdy przykład uruchom w osobnym, pustym katalogu.

:::tabs{label="Wybierz samodzielny projekt"}
:::tab{label="Xec" value="xec"}
Użyj Xec do doraźnego sprawdzania repozytorium. Szablon startowy ma jedną zależność uruchomieniową: `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Polecenie sprawdza wygenerowane programy za pomocą Node, wypisuje nazwy plików i kończy działanie. Rozszerz `starter-task.js` o logikę, którą ma wykonać Twoje sprawdzenie.
:::
:::tab{label="Kysera" value="kysera"}
Użyj Kysera, gdy skrypt musi zapisywać i odczytywać dane. SQLite pozwala przetestować całą ścieżkę lokalnie na Twojej maszynie.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Polecenie tworzy `starter_events` w bazie `starter.sqlite`, wstawia jedno zdarzenie przez wykonawcę Kysera i odczytuje je z powrotem po jego identyfikatorze. W przypadku istniejącej bazy PostgreSQL lub MySQL wybierz `--database postgresql` lub `--database mysql` podczas tworzenia i podaj `PROJECT_OBSERVATIONS_DATABASE_URL` przy uruchamianiu polecenia. Użyj bazy danych, w której przykład może utworzyć tabelę i zapisać wiersz.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Połącz je w przypadku zadania, które musi pozostawić trwały wynik, na przykład zapisania rezultatu lokalnego sprawdzenia.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec sprawdza programy i wywołuje polecenie obsługujące dane. Dane wyjściowe zawierają identyfikator zapisanego zdarzenia. Każde kolejne wywołanie dopisuje jeden wiersz. Manifest zawiera Xec, wykonawcę Kysera, Kysely oraz sterownik SQLite. Dodaj własne zapytania raportujące i harmonogram, gdy będzie tego wymagać obciążenie.
:::
:::

Każdy z przykładów wykonuje się do końca i deklaruje zero stosów. Jeśli proces musi pozostać uruchomiony w tle, wybierz `--service node` dla zwykłego procesu roboczego (worker) lub `--service titan` dla cyklu życia aplikacji w Titan. Omnitron zadeklaruje wtedy stos `dev` i będzie obserwować gotowość procesu roboczego. Każdy z tych typów usługi można łączyć z tymi samymi opcjami automatyzacji i przechowywania danych.

Aby obsługiwać zadanie przez kontroler, wygeneruj jego definicję w katalogu projektu za pomocą `npm run --silent pipeline`. Wygenerowany plik README przeprowadzi Cię przez sprawdzenie, zapisanie, przegląd i uruchomienie tej konkretnej definicji. Jej wykonanie oraz wyniki pojawią się w sekcji **Pipelines** w systemowej przestrzeni roboczej. Przegląd blokuje graf oraz katalog roboczy. Wykonanie korzysta ze źródeł i zależności obecnych w tym miejscu w momencie startu zadania.

[Wywiad Studio](./studio.md#try-agent-studio) zapewnia prowadzony krok po kroku sposób wyboru tych samych możliwości i podglądu ich skutków przed utworzeniem plików.

## Dodaj istniejący projekt Xec lub Kysera {#bring-an-existing-project}

Z poziomu repozytorium lub elementu przestrzeni roboczej, którym chcesz zarządzać, sprawdź wykryte deklaracje pakietów, wygeneruj konfigurację, a następnie zarejestruj katalog.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

Podgląd odczytuje manifesty pakietów oraz zadeklarowane elementy przestrzeni roboczej npm, Yarn lub pnpm. Zapis dodaje wyłącznie plik `omnitron.config.ts` z pustymi sekcjami `apps` oraz `stacks`. Twoje istniejące skrypty, zależności, plik blokady wersji i baza danych zachowują swój dotychczasowy cykl życia. Jeśli repozytorium ma już konfigurację, przejrzyj ją i przejdź od razu do rejestracji.

## Zacznij od jednej konfiguracji {#start-with-one-configuration}

Zdefiniuj aplikacje raz w głównym pliku `omnitron.config.ts`, a środowiska opisz
w jego mapie `stacks`. Zarejestruj katalog główny, a następnie używaj wszędzie tej samej tożsamości projektu:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Zobacz [konfigurację](./configuration.md), [nadpisania infrastruktury](./infrastructure.md#stack-level-overrides)
oraz [dopuszczanie wydań](./releases.md). Promowanie wydania nie tworzy kolejnego projektu.

## Łącz konfiguracje w dużym repozytorium {#compose-configurations-in-a-large-repository}

Niezależnie utrzymywany katalog konfiguracji wewnątrz tego samego repozytorium może
dostarczać stosy do swojego projektu nadrzędnego. Pozostaje on źródłem konfiguracji, a nie kolejną
przestrzenią roboczą w menu projektów. Każdy stos źródłowy otrzymuje jawną, unikalną nazwę w
projekcie nadrzędnym:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console udostępnia tę samą operację przez **Projekty → Importuj stosy**. Katalog
musi wskazywać lokalizację wewnątrz zarejestrowanego repozytorium; dowiązania symboliczne nie mogą wykraczać poza tę granicę.
Zmapuj wszystkie skonfigurowane i utworzone przez użytkownika stosy źródłowe. Kolizja nazw jest odrzucana.
Konfiguracja jest wykonywalnym kodem projektu: jej import to operacja administracyjna.

Nowe wywołanie `project add` dla katalogu, którego właścicielem jest już projekt zapisany w rejestrze, zostaje odrzucone
ze wskazówką, aby zaimportować jego stosy. Ustawienia projektu pokazują źródła konfiguracji;
nawigacja pozostaje w układzie **projekt → stos**.

## Skonsoliduj starszą rejestrację bez przerywania działania aplikacji {#consolidate-an-older-registration-without-interrupting-applications}

Jeśli podkatalog repozytorium był wcześniej zarejestrowany jako `sample-research`, podłącz
jawnie jego istniejącą tożsamość uruchomieniową:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Operacja ta atomowo usuwa osobny projekt z katalogu i przypisuje jego konfigurację
do `sample`. Nie zatrzymuje, nie restartuje ani nie zmienia nazw procesów. Ustawienia automatycznego uruchamiania, sekrety,
punkty kontrolne, tożsamości logów i metryk oraz istniejące rejestracje eksperymentów zachowują swoje
pierwotne przestrzenie nazw. Operacje CLI na stosach rozwiązują publiczne nazwy na te przestrzenie nazw.
`omnitron logs sample/research/api` wskazuje tę samą aplikację, co jej dawna nazwa.
Niskopoziomowa diagnostyka procesów może nadal wyświetlać zachowaną nazwę uruchomieniową.

Logi i metryki na poziomie całego projektu obejmują posiadane źródła konfiguracji; wybranie jednego
stosu zawęża je do tego źródła. Console przywraca zapisany wybór dawnej
rejestracji wewnątrz projektu nadrzędnego. Mapa infrastruktury korzysta z tej samej własności.

Wywołanie RPC wymaga `expectedRevision`; CLI oraz Console przekazują odczytaną rewizję
katalogu. Równoległa zmiana powoduje odrzucenie operacji zamiast jej nadpisania. Własność konfiguracji
oraz usunięcie dawnego wiersza projektu są zatwierdzane wspólnie w SQLite z pełną synchroniczną
trwałością (`FULL`). Odzyskiwanie i wyliczanie kopii zapasowych bazy danych obejmują każde źródło.

Aby cofnąć wyłącznie zmianę własności, bez wycofywania nowszej historii:

```bash
omnitron project configuration detach sample research
```

Przywraca to dawną samodzielną rejestrację i zachowuje jej stan uruchomieniowy.
Nie przywracaj starej, pełnej bazy danych demona na nowszą telemetrię, aby cofnąć import.
Projekt nadrzędny z zaimportowanymi konfiguracjami nie może zostać usunięty, dopóki nie zostaną one odłączone.

## Ponownie wykorzystuj usługę ponad granicami projektów {#reuse-a-service-across-project-boundaries}

Projekt konsumujący nie importuje konfiguracji dostawcy ani nie współdzieli jego cyklu życia.
Zadeklaruj zewnętrzne miejsce docelowe za pomocą `serviceOverrides.external` w stosie; powiąż
poświadczenia konsumenta poprzez mechanizmy sekretów projektu. Dostawca pozostaje
odpowiedzialny za swoje wdrożenie, dane oraz dostępność. Zatrzymanie konsumenta nie może
zatrzymywać tego dostawcy ani usuwać jego danych. Używaj osobnych poświadczeń o najmniejszych wymaganych uprawnieniach dla
każdego stosu konsumującego, wraz z jawną wersją API/protokołu oraz polityką zgodności.

Obecnie połączenia te są jawnymi punktami końcowymi. Zewnętrzne nadpisanie wyłącza lokalne
aprowizowanie tej usługi; topologia raportuje dowód konfiguracji, a nie potwierdzenie
bieżącego ruchu ani stanu zdrowia. Międzyprojektowe wykrywanie kontraktów, automatyczny wybór
dostawcy oraz wdrażanie świadome konsumentów to przyszłe możliwości płaszczyzny sterowania, a nie
uprawnienia wynikające z punktu końcowego czy wspólnej nazwy wyświetlanej.

Zobacz [obszar roboczy topologii](./topology.md) oraz
[kontrakt odpornej płaszczyzny sterowania](./resilient-control-plane.md), aby poznać rozróżnienie
między pożądanym rozmieszczeniem, obserwowanym stanem oraz dopuszczonym wykonaniem.


## Zweryfikuj uruchomienie samodzielnego stosu {#verify-a-standalone-stack-start}

Aby utrzymać lokalny stos na zweryfikowanym kodzie podczas zmian w kopii roboczej programisty,
[przygotuj i wybierz lokalne wydanie](./releases.md#pin-a-local-stack). Zapisz ten
wybór dla każdego stosu. Jego katalogi robocze oraz trwałe dane pozostają
powiązane z projektem zapisanym w rejestrze.
Ścieżka kopii roboczej nie jest dowodem trybu deweloperskiego: sprawdź tożsamość wydania
uruchomionej aplikacji. Zobacz [tryb deweloperski i wybrane wydanie](./releases.md#development-mode-and-a-selected-release),
aby poznać bieżącą granicę wyboru na poziomie całego stosu oraz zachowanie HMR.

Przed uruchomieniem lokalnego stosu otwórz **Stosy → Diagnostyka** lub uruchom
`omnitron stack diagnose sample local`. Ta inspekcja bez modyfikacji stanu wskazuje, który komponent obsługuje
każdą usługę oraz jakie wymagania wstępne można zweryfikować, gdy aplikacje są zatrzymane.

Gdy zamierzasz uruchomić stos, uruchom `omnitron --json stack start sample local`.
Sprawdź kod wyjścia, `data.outcome` oraz liczniki `data.online` i `data.total`.
Częściowe uruchomienie zwraca kod wyjścia 1. Jeśli połączenie zostanie zerwane, odczytaj bieżący
stan przed wysłaniem kolejnego żądania uruchomienia.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Otwórz sekcję **Aplikacje** stosu w Console lub sprawdź wiersze **Apps**
w statusie CLI. **Process** i **Health** to osobne kolumny: uruchomione procesy
mogą mieć nieudane sprawdzenia domenowe. Podsumowanie stanu zdrowia stosu wskazuje ostrzeżenia,
awarie oraz brakujące obserwacje; szczegóły zachowują informację o aplikacji i węźle.
**Wymagania wstępne uruchomienia** sprawdzają konfigurację i aprowizowanie bez uruchamiania
czegokolwiek. Zobacz [odczyty procesów i stanu zdrowia](./diagnostics.md#process-health-and-start-prerequisites).

Samodzielne wdrożenia korzystają ze zwykłego przepływu uruchamiania. W dołączonym klastrze HA
operator odzyskujący wcześniej zatrzymaną instalację może
[wznowić jej zweryfikowane wydanie](#resume-installed-applications).

## Potwierdzone zatrzymania stosów {#confirmed-stack-stops}

W Console wybierz **Review stop…** na karcie stosu lub na stronie jego szczegółów. Ten sam inwentarz tylko do odczytu jest dostępny dla użytkowników z rolą podglądu za pomocą polecenia `omnitron --json stack stop <project> <stack> --dry-run`. Każdy wiersz identyfikuje węzeł, rejestrację środowiska uruchomieniowego, aplikacje oraz kontenery. Niedostępny właściciel lub brakujące powiązanie źródłowe pojawia się wraz z przyczyną i uniemożliwia potwierdzenie. Otwarcie ani zamknięcie przeglądu nie zmienia automatycznego wznawiania i nie tworzy operacji zatrzymania.

Wybierz, czy zatrzymać **aplikacje i infrastrukturę** (opcja domyślna), czy **tylko aplikacje**, zachowując kontenery stosu. W tym drugim przypadku użyj flagi `--keep-infrastructure` zarówno podczas przeglądu, jak i wykonania:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Operatorzy mogą potwierdzić przejrzany inwentarz w Console. Na potrzeby automatyzacji przekaż zwrócony `data.digest` do tego samego polecenia z flagą `--review <digest>`. Lokalni administratorzy przygotowujący przejście na zimne środowisko uruchomieniowe mogą również przekazać `--for-runtime <artifact>` (zachowując zimną infrastrukturę i utrzymując kopie zapasowe) oraz `--backup-window-minutes <1-60>` (domyślnie `15`). Skrót digest wiąże wybrany tryb oraz inwentarz aplikacji i zasobów. Zmiana trybu, generacji procesu, alokacji lub listy zasobów wymaga ponownego przeglądu. Niezerowy kod wyjścia i pusty skrót (`null`) oznaczają, że nie udało się zweryfikować pełnego wpływu operacji. Po niepewnym zerwaniu połączenia sieciowego sprawdź stan zatrzymania ogólnego, lokalnego lub z `--keep-infrastructure` za pomocą `omnitron stack status <project> <stack>` (sprawdzając `stopOperation`). W przypadku zdalnych **pełnych** zatrzymań (bez `--keep-infrastructure`) potwierdź stan poleceniem `omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>`; dla wybranych niezmiennych wydań na zapisanych odbiorcach potwierdź uruchomienia za pomocą `omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>` (zob. [CLI](./cli.md#recover-a-lost-reply)).

Polecenie `omnitron stack stop <project> <stack>` przygotowuje plan ze sprawdzeniem własności na **każdym uczestniczącym węźle przed wysłaniem jakiegokolwiek żądania zatrzymania**. Każdy węzeł zapisuje identyfikator operacji w swoim prywatnym dzienniku SQLite, bieżące generacje aplikacji oraz niezmienne identyfikatory kontenerów Docker. Plany wygasają po dziesięciu minutach przed wykonaniem. Samo przygotowanie nie zatrzymuje aplikacji ani nie usuwa kontenerów.

Po przyjęciu operacji kontroler trwale wyłącza automatyczne wznawianie stosu. Właściciel procesu zapisuje trwale osobną barierę wykonania przed zakończeniem czegokolwiek. Bariera ta odrzuca również restarty watchera, skalowanie oraz automatyczne uruchomienia odzyskiwania. Dopiero wyraźne nowe uruchomienie stosu może ją usunąć, i to wyłącznie po potwierdzeniu poprzedniego zatrzymania.

W trybie domyślnym aplikacje kończą działanie przed swoją infrastrukturą. Uzgadnianie infrastruktury i już przyjęte zadania udostępniania są wygaszane przed kontrolowanym usunięciem kontenerów. Wolumeny Docker są zachowywane. Błąd zakończenia procesu blokuje usunięcie infrastruktury na tym węźle.

Z flagą `--keep-infrastructure` zakończenie aplikacji i jego bariera wykonania działają tak samo, ale istniejące kontenery, własność infrastruktury i zdalny inwentarz docelowy pozostają nienaruszone. Wybrane wydanie nie ulega zmianie. Automatyczne wznawianie aplikacji jest wyłączone w obu trybach: zachowanie kontenerów nie uruchamia ponownie aplikacji po restarcie backendu ani właściciela. Po zakończeniu prac konserwacyjnych użyj wyraźnego uruchomienia stosu. Zatrzymany stos aplikacji może więc mieć działającą infrastrukturę; diagnozuj `stack runtime` i infrastrukturę osobno. Pozostałe stosy i połączenia RPC węzłów pozostają dostępne.

Węzeł zwraca trwałe potwierdzenie dopiero po potwierdzeniu zakończenia procesów, wycofaniu usług RPC oraz uzyskaniu żądanego stanu infrastruktury: braku kontenerów przy pełnym zatrzymaniu lub tych samych zachowanych identyfikatorów kontenerów przy zatrzymaniu samych aplikacji. Zmieniony inwentarz zachowanych kontenerów pozostawia operację niepotwierdzoną. Ponowienie tego samego identyfikatora operacji uzgadnia jej potwierdzenie; stare potwierdzenie nie może zatwierdzić późniejszej generacji aplikacji. Przekroczenie limitu czasu lub utrata połączenia pozostawia operację **niepotwierdzoną**. Nie oznacza to, że aplikacje zostały zatrzymane, ani nie uruchamia mechanizmu awaryjnego kończącego procesy na podstawie samej nazwy aplikacji, portu lub katalogu.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

Odpowiedź zawiera `stopOperation`: jego identyfikator, fazę, zatwierdzoną intencję, wyniki dla poszczególnych węzłów oraz przyczyny diagnostyczne. Console korzysta z tego samego utrwalonego stanu, również po przeładowaniu strony lub backendu. Nieudane zatrzymanie zachowuje zasoby potrzebne do uzgodnienia; dokończ je przed rozpoczęciem nowego wdrożenia. Każde zatrzymanie zainicjowane przez użytkownika zapisuje sukces lub porażkę w dzienniku audytu.

### Wznawianie zainstalowanych aplikacji {#resume-installed-applications}

Po potwierdzeniu przez operatora podpisanego zatrzymania wybrany kontroler może wznowić te same zainstalowane aplikacje na ich oryginalnych węzłach. Użyj opcji **Resume installed apps** w Console lub uruchom:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Każdy węzeł musi być nadal powiązany ze stosem źródłowym oraz zachowywać zatrzymane generacje procesów i zweryfikowane artefakty wydań. Zatrzymanie musi identyfikować dokładną operację każdego węzła i nie mogło usunąć żadnych kontenerów. Zmienione rozmieszczenie, brakująca zdolność właściciela, starsze potwierdzenie bez identyfikatora operacji węzła lub brak instalacji uniemożliwiają odzyskanie. Przejrzyj nowe zatrzymanie, aby zastąpić starsze potwierdzenie. Użyj wdrożenia, gdy aplikacja wymaga innego wydania lub konfiguracji.

Właściciel procesu wiąże generację aplikacji, konfigurację uruchomienia, manifest, archiwum i zainstalowane drzewo plików podczas zweryfikowanego startu. Sama aktualizacja backendu nie może odtworzyć tego dowodu dla starego właściciela. Klasyczne aplikacje Node muszą potwierdzić gotowość przez IPC w ciągu 30 sekund (na przykład za pomocą `process.send?.("ready")`).

Etap przygotowania sprawdza każdy węzeł przed pierwszym uruchomieniem. Każdy właściciel wznawia swoje aplikacje w kolejności zależności. Węzeł potwierdza sukces dopiero po zaobserwowaniu ich wszystkich w stanie online. Wynik identyfikuje operację, poszczególne węzły, zaobserwowane aplikacje, czas oraz przyczynę błędu. Utrata potwierdzenia powoduje pobranie trwałego dowodu z węzła. Kontroler przerywa wysyłanie poleceń przy pierwszym niepewnym celu. CLI zwraca niezerowy kod wyjścia w przypadku wyniku częściowego lub niepotwierdzonego.

Użyj statusu stosu, aby sprawdzić utrwalony obiekt `resumeOperation` po rozłączeniu. Obserwacja opisuje aplikacje w tamtej chwili. Aby sprawdzić bieżący stan zdrowia, przejrzyj aktywne rozmieszczenia stosu i diagnostykę aplikacji. Po częściowym uruchomieniu sprawdź dotknięte węzły, a następnie przejrzyj i dokończ nowe zatrzymanie przed kolejną próbą odzyskania. Odzyskiwanie pozostawia w mocy uprzednio wyłączoną politykę automatycznego uruchamiania.

### Istniejące alokacje i wdrażanie zmian {#existing-allocations-and-rollout}

Wygenerowane konfiguracje węzłów zawierają `managedOrigin: { project, stack }` oraz `infrastructureOwnership: 'controller'`. Stos źródłowy jest właścicielem udostępniania i migracji; wygenerowana alokacja lokalna korzysta z jawnie rozwiązanych połączeń i uruchamia aplikacje bez tworzenia kolejnego stosu infrastruktury. Zob. [własność infrastruktury](./infrastructure.md#infrastructure-ownership). Zarówno zdalne zatrzymanie przez kontroler, jak i bezpośrednie zatrzymanie tego wygenerowanego stosu lokalnego używają tego samego protokołu powiązanego ze źródłem, w tym jego infrastruktury. Publikacja zachowuje to powiązanie i odmawia nadpisania alokacji należącej do innego stosu. Istniejąca niepowiązana alokacja wymaga jawnej migracji opartej na zweryfikowanych dowodach; nowy kontroler nigdy nie zgaduje własności na podstawie nazwy projektu. Starych właścicieli i węzły pozbawione tego protokołu należy zaktualizować, zanim potwierdzone zdalne zatrzymanie stanie się dostępne. Odbiorca musi jawnie potwierdzić `keepInfrastructure: true` w swoim inwentarzu/planie i potwierdzeniu dla zatrzymania samych aplikacji. Starszy odbiorca ignorujący to pole jest odrzucany podczas przygotowania, zanim jakikolwiek węzeł zostanie zatrzymany; kontroler nigdy nie podstawia po cichu pełnego zatrzymania. Jest to warunek wstępny aktywacji, a nie automatyczny tryb zgodności.

Starsza przestrzeń nazw `project/deployed/app` nadal obsługuje jeden stos źródłowy na projekt w obrębie węzła. Współbieżne stosy źródłowe na tym samym węźle wymagają kanonicznego modelu alokacji opisanego w [G09](./release-readiness.md); w międzyczasie kolizje są odrzucane. Cele wdrożeń są trwale zapisywane przed rozpoczęciem pracy zdalnej. Zatrzymanie łączy ten dziennik z bieżącą deklaracją i zachowuje usunięte cele pomiędzy restartami kontrolera; zobowiązania są czyszczone dopiero po otrzymaniu każdego potwierdzenia i zgodnej wersji dziennika. Nawet zmiana z deklaracji zdalnej na lokalną nie usuwa zobowiązań zdalnych. Wdrożenia wykonane przed powstaniem tego dziennika wymagają zaudytowanego inwentarza początkowego; niedostępne źródła historyczne pozostają jawnymi lukami. Inwentarz Docker musi być możliwy do odczytania na każdym uczestniczącym węźle; niedostępny demon Docker nie jest interpretowany jako pusty inwentarz. Granice te utrzymują bramkę pełnego cyklu życia otwartą do czasu przejścia migracji alokacji oraz akceptacji floty.
