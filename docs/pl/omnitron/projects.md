---
id: "pl/omnitron/projects"
slug: "/pl/docs/omnitron/projects"
title: "Projekty i stosy"
description: "Twórz lub rejestruj projekty Xec i Kysera, uruchamiaj polecenia jednorazowe i nadzoruj aplikacje w nazwanych środowiskach."
locale: "pl"
canonicalId: "omnitron/projects"
canonicalSha256: "771661463b5c590e"
---

# Projekty i stosy {#projects-and-stacks}

Zarejestruj repozytorium raz. Projekt jest właścicielem swoich aplikacji i bibliotek wewnętrznych;
stos wybiera aplikacje, infrastrukturę oraz rozmieszczenie dla jednego nazwanego środowiska.
`local`, `test`, `stage` i `prod` to zwykłe nazwy stosów, a nie osobne projekty.
Stos może działać na jednej maszynie lub obejmować kilka węzłów, łącząc procesy, kontenery
oraz jawnie skonfigurowane usługi zewnętrzne.

| Granica | Obejmuje | Nie oznacza |
| --- | --- | --- |
| Projekt | Repozytorium, definicje aplikacji, biblioteki wewnętrzne, konfiguracje stosów | Jednego serwera ani jednego środowiska |
| Stos | Wybór aplikacji, nadpisania usług, węzły, politykę wdrożeń | Nowego projektu ani kopii kodu źródłowego |
| Rozmieszczenie | Konkretną aplikację/usługę na fizycznym węźle | Własności całego stosu |
| Połączenie z usługą | Jawny cel i dane uwierzytelniające konsumenta | Uprawnienia do wdrażania lub zatrzymywania dostawcy |

Współdzielony kod wewnętrzny utrzymuj w pakietach przestrzeni roboczej (workspace). Niezależnie wersjonowane biblioteki
pobieraj z [rejestru pakietów Omnitron](../getting-started/package-registry.md) i blokuj ich wersje. Robocza kopia deweloperska jest jawnym
lokalnym nadpisaniem, a nie zależnością produkcyjną od systemu plików innego repozytorium.

## Wybór projektu na podstawie obciążenia {#choose-a-project}

Omnitron 0.4.15 zapewnia niezależny wybór automatyzacji, pamięci masowej i nadzoru w sekcji **Projects → Create project**. Wybierz zadanie poniżej, aby zobaczyć odpowiadające mu polecenie CLI. Każdy przykład uruchom w osobnym, pustym katalogu.

:::tabs{label="Wybierz samodzielny projekt"}
:::tab{label="Xec" value="xec"}
Użyj Xec do doraźnej kontroli repozytorium. Szablon startowy ma jedną zależność uruchomieniową: `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Polecenie sprawdza wygenerowane programy za pomocą Node, wypisuje nazwy plików i kończy działanie. Rozszerz plik `starter-task.js` o logikę, którą ma wykonywać Twoja kontrola.
:::
:::tab{label="Kysera" value="kysera"}
Użyj Kysera, gdy skrypt musi zapisywać i odczytywać dane. SQLite pozwala przetestować całą ścieżkę lokalnie na Twojej maszynie.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Polecenie tworzy tabelę `starter_events` w bazie `starter.sqlite`, wstawia jedno zdarzenie przez egzekutor Kysera i odczytuje je ponownie po identyfikatorze. W przypadku istniejącej bazy PostgreSQL lub MySQL wybierz `--database postgresql` lub `--database mysql` podczas tworzenia i podaj zmienną `PROJECT_OBSERVATIONS_DATABASE_URL` przy uruchamianiu polecenia. Użyj bazy danych, w której przykład może utworzyć tabelę i zapisać wiersz.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Połącz oba narzędzia w przypadku zadania, które musi pozostawić trwały ślad, takiego jak zapisanie wyniku lokalnej kontroli.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec sprawdza programy i wywołuje polecenie obsługujące dane. Dane wyjściowe zawierają identyfikator zapisanego zdarzenia. Każde kolejne wywołanie dopisuje jeden wiersz. Manifest obejmuje Xec, egzekutor Kysera, Kysely oraz sterownik SQLite. Dodaj własne zapytania raportujące i harmonogram, gdy wymaga tego obciążenie.
:::
:::

Każdy przykład wykonuje się do końca i deklaruje zero stosów. Jeśli proces musi pozostać aktywny w tle, wybierz `--service node` dla zwykłego procesu roboczego (workera) lub `--service titan` dla cyklu życia aplikacji Titan. Omnitron deklaruje wtedy stos `dev` i monitoruje gotowość procesu roboczego. Każdą z tych usług można łączyć z tymi samymi opcjami automatyzacji i pamięci masowej.

Aby obsługiwać zadanie za pośrednictwem kontrolera, wygeneruj jego definicję w katalogu projektu poleceniem `npm run --silent pipeline`. Wygenerowany plik README prowadzi przez sprawdzanie, zapisywanie, przegląd i uruchamianie dokładnie tej definicji. Jej wykonanie oraz wynik pojawiają się w sekcji **Pipelines** w przestrzeni roboczej systemu. Przegląd przypina graf i katalog roboczy. Wykonanie korzysta z kodu źródłowego oraz zależności obecnych w tym miejscu w momencie startu.

[Wywiad w Studio](./studio.md#try-agent-studio) oferuje prowadzony krok po kroku sposób wyboru tych samych możliwości oraz sprawdzenia ich skutków przed utworzeniem plików.

## Dodawanie istniejącego projektu Xec lub Kysera {#bring-an-existing-project}

Z poziomu repozytorium lub elementu przestrzeni roboczej, którym chcesz zarządzać, sprawdź wykryte deklaracje pakietów, wygeneruj konfigurację, a następnie zarejestruj katalog.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

Podgląd odczytuje manifesty pakietów oraz zadeklarowane elementy przestrzeni roboczych npm, Yarn lub pnpm. Zapis dodaje wyłącznie plik `omnitron.config.ts` z pustymi polami `apps` i `stacks`. Istniejące skrypty, zależności, plik blokady (lockfile) i baza danych zachowują swój dotychczasowy cykl życia. Jeśli repozytorium ma już konfigurację, przejrzyj ją i przejdź bezpośrednio do rejestracji.

## Rozpocznij od jednej konfiguracji {#start-with-one-configuration}

Zdefiniuj aplikacje raz w głównym pliku `omnitron.config.ts`, a środowiska opisz
w jego mapie `stacks`. Zarejestruj katalog główny, a następnie wszędzie używaj tej samej tożsamości projektu:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Zobacz [konfigurację](./configuration.md), [nadpisania infrastruktury](./infrastructure.md#stack-level-overrides)
oraz [dopuszczanie wydań](./releases.md). Promowanie wydania nie tworzy kolejnego projektu.

## Łączenie konfiguracji w dużym repozytorium {#compose-configurations-in-a-large-repository}

Niezależnie utrzymywany katalog konfiguracyjny wewnątrz tego samego repozytorium może
dostarczać stosy do swojego właściciela. Pozostaje on źródłem konfiguracji, a nie kolejną
przestrzenią roboczą w menu projektów. Każdy stos źródłowy otrzymuje jawną, unikalną nazwę w
projekcie nadrzędnym:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console udostępnia tę samą operację w sekcji **Projects → Import stacks**. Katalog
musi wskazywać miejsce wewnątrz zarejestrowanego repozytorium; dowiązania symboliczne nie mogą wykraczać poza tę granicę.
Zmapuj wszystkie skonfigurowane oraz utworzone przez użytkowników stosy źródłowe. Kolizja nazw zostaje odrzucona.
Konfiguracja stanowi wykonywalny kod projektu, dlatego jej importowanie jest operacją administracyjną.

Ponowne wywołanie `project add` dla katalogu przypisanego już do projektu w rejestrze zostaje odrzucone
wraz ze wskazówką, aby zaimportować jego stosy. Ustawienia projektu wyświetlają źródła konfiguracji;
nawigacja pozostaje w układzie **project → stack**.

## Konsolidacja starszej rejestracji bez przerywania działania aplikacji {#consolidate-an-older-registration-without-interrupting-applications}

Jeśli podkatalog repozytorium był wcześniej zarejestrowany jako `sample-research`, dołącz
jego istniejącą tożsamość uruchomieniową jawnie:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Powoduje to atomowe usunięcie osobnego projektu z katalogu i przypisanie jego konfiguracji
do `sample`. Nie zatrzymuje, nie restartuje ani nie zmienia nazw procesów. Ustawienia autostartu, sekrety,
punkty kontrolne, tożsamości logów/metryk oraz istniejące rejestracje eksperymentów zachowują swoje
pierwotne przestrzenie nazw. Operacje CLI na stosach rozwiązują nazwy publiczne na te przestrzenie nazw.
`omnitron logs sample/research/api` wskazuje na tę samą aplikację co jej dawna nazwa.
Niskopoziomowa diagnostyka procesów może nadal wyświetlać zachowaną nazwę uruchomieniową.

Logi i metryki w skali całego projektu uwzględniają podległe źródła konfiguracji; wybranie jednego
stosu zawęża je do tego źródła. Console przywraca zapisany wybór dawnej
rejestracji wewnątrz projektu nadrzędnego. Mapa infrastruktury korzysta z tej samej własności.

Wywołanie RPC wymaga pola `expectedRevision`; CLI i Console przekazują odczytaną przez siebie
wersję katalogu. Równoległa zmiana powoduje odrzucenie operacji zamiast jej nadpisania. Własność
konfiguracji i usunięcie dawnego wiersza projektu są zatwierdzane wspólnie w SQLite z pełną
synchroniczną trwałością (FULL). Odzyskiwanie oraz wyliczanie kopii zapasowych bazy danych obejmują każde źródło.

Aby cofnąć samą zmianę własności bez przywracania nowszej historii:

```bash
omnitron project configuration detach sample research
```

Przywraca to dawną samodzielną rejestrację z zachowaniem jej stanu uruchomieniowego.
Nie przywracaj starej, pełnej bazy danych demona na nowszą telemetrię w celu cofnięcia importu.
Właściciela z zaimportowanymi konfiguracjami nie można usunąć, dopóki nie zostaną odłączone.

## Ponowne użycie usługi ponad granicami projektów {#reuse-a-service-across-project-boundaries}

Projekt konsumujący nie importuje konfiguracji dostawcy ani nie współdzieli jego cyklu życia.
Zadeklaruj zewnętrzny cel za pomocą `serviceOverrides.external` stosu; powiąż
dane uwierzytelniające konsumenta poprzez mechanizmy sekretów projektu. Dostawca pozostaje
odpowiedzialny za swoje wdrożenie, dane i dostępność. Zatrzymanie konsumenta nie może
zatrzymać tego dostawcy ani usunąć jego danych. Używaj osobnych danych uwierzytelniających o najmniejszych
uprawnieniach dla każdego stosu konsumującego, z jawną wersją API/protokołu oraz polityką zgodności.

Obecnie te połączenia są jawnymi punktami końcowymi. Nadpisanie zewnętrzne wyłącza lokalną
aprowizację danej usługi; topologia raportuje dowody konfiguracyjne, a nie potwierdzenie
żywego ruchu czy kondycji. Odkrywanie kontraktów między projektami, automatyczny wybór
dostawcy i wdrożenia świadome konsumentów to przyszłe możliwości płaszczyzny sterowania, a nie
uprawnienia wynikające z samego punktu końcowego lub wspólnej nazwy wyświetlanej.

Zobacz [przestrzeń roboczą topologii](./topology.md) oraz
[kontrakt odpornej płaszczyzny sterowania](./resilient-control-plane.md), aby poznać różnicę
między pożądanym rozmieszczeniem, stanem obserwowanym a dopuszczonym wykonaniem.


## Weryfikacja uruchomienia samodzielnego stosu {#verify-a-standalone-stack-start}

Aby utrzymać lokalny stos na sprawdzonym kodzie podczas zmian w roboczej kopii deweloperskiej,
[przygotuj i wybierz wydanie lokalne](./releases.md#pin-a-local-stack). Zapisz
wybór dla każdego stosu. Jego katalogi robocze i trwałe dane pozostają
powiązane z zarejestrowanym projektem.
Ścieżka kopii roboczej nie stanowi dowodu pracy w trybie deweloperskim: sprawdź tożsamość
wydania działającej aplikacji. Zobacz [tryb deweloperski a wybrane wydanie](./releases.md#development-mode-and-a-selected-release),
aby poznać bieżącą granicę wyboru na poziomie stosu oraz zachowanie HMR.

Przed uruchomieniem lokalnego stosu otwórz **Stacks → Diagnose** lub wykonaj
`omnitron stack diagnose sample local`. Ta bezinwazyjna inspekcja wskazuje podmiot zarządzający
każdą usługą oraz wymagania wstępne, które można zweryfikować, gdy aplikacje są zatrzymane.

Gdy zamierzasz uruchomić stos, wykonaj `omnitron --json stack start sample local`.
Sprawdź kod wyjścia, pole `data.outcome` oraz liczniki `data.online` i `data.total`.
Częściowe uruchomienie zwraca kod wyjścia 1. Jeśli połączenie zostanie zerwane, odczytaj bieżący
stan przed zleceniem kolejnego startu.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Otwórz sekcję **Applications** stosu w Console lub odczytaj wiersze **Apps**
w statusie CLI. **Process** i **Health** to osobne kolumny: działające procesy
mogą mieć niezaliczoną weryfikację domenową. Podsumowanie kondycji stosu wskazuje ostrzeżenia,
awarie oraz brakujące obserwacje; szczegóły zachowują informację o aplikacji i węźle.
**Start prerequisites** sprawdza konfigurację i aprowizację bez uruchamiania
czegokolwiek. Zobacz [odczyty procesów i kondycji](./diagnostics.md#process-health-and-start-prerequisites).

Samodzielne wdrożenia korzystają ze standardowego przepływu uruchamiania. W zarejestrowanym klastrze HA
operator odzyskujący wcześniej zatrzymaną instalację może
[wznowić jego zweryfikowane wydanie](#resume-installed-applications).

## Potwierdzone zatrzymania stosów {#confirmed-stack-stops}

W Console wybierz **Review stop…** na karcie stosu lub na stronie jego szczegółów. Ten sam wykaz tylko do odczytu jest dostępny dla użytkowników z rolą przeglądającego za pomocą polecenia `omnitron --json stack stop <project> <stack> --dry-run`. Każdy wiersz identyfikuje węzeł, rejestrację środowiska uruchomieniowego, aplikacje oraz kontenery. Niedostępny właściciel lub brakujące powiązanie źródłowe wyświetlają się wraz z przyczyną i uniemożliwiają zatwierdzenie. Otwarcie ani zamknięcie przeglądu nie wpływa na automatyczne wznawianie i nie tworzy operacji zatrzymania.

Wybierz, czy zatrzymać **aplikacje oraz infrastrukturę** (opcja domyślna), czy **wyłącznie aplikacje**, pozostawiając kontenery stosu. W tym drugim przypadku użyj flagi `--keep-infrastructure` zarówno podczas przeglądu, jak i wykonania:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Operatorzy mogą zatwierdzić zweryfikowany wykaz w Console. W celach automatyzacji przekaż zwrócony skrót `data.digest` do tego samego polecenia z flagą `--review <digest>`. Lokalni administratorzy przygotowujący przejście do zimnego środowiska uruchomieniowego mogą dodatkowo podać `--for-runtime <artifact>` (zachowując zimną infrastrukturę i wstrzymując kopie zapasowe) oraz `--backup-window-minutes <1-60>` (domyślnie `15`). Skrót wiąże zarówno wybrany tryb, jak i listę aplikacji oraz zasobów. Zmiana trybu, generacji procesów, alokacji albo listy zasobów wymaga ponownego przeglądu. Niezerowy kod wyjścia i pusty skrót (`null`) oznaczają, że nie udało się zweryfikować pełnego zakresu skutków. Po niepewnym zerwaniu połączenia sieciowego sprawdź stan zatrzymania ogólnego, lokalnego lub z flagą `--keep-infrastructure` za pomocą `omnitron stack status <project> <stack>` (kontrolując pole `stopOperation`). W przypadku zdalnych **pełnych** zatrzymań (bez `--keep-infrastructure`) potwierdź stan poleceniem `omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>`; dla wybranych niemutowalnych wydań na zarejestrowanych odbiorcach potwierdź uruchomienia poleceniem `omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>` (zobacz [CLI](./cli.md#recover-a-lost-reply)).

Polecenie `omnitron stack stop <project> <stack>` przygotowuje plan z weryfikacją własności na **każdym uczestniczącym węźle przed wysłaniem jakiegokolwiek żądania zatrzymania**. Każdy węzeł zapisuje w swoim prywatnym dzienniku SQLite identyfikator operacji, bieżące generacje aplikacji oraz niemutowalne identyfikatory kontenerów Docker. Plany wygasają po dziesięciu minutach przed wykonaniem. Etap przygotowania nie zatrzymuje aplikacji ani nie usuwa kontenerów.

Po przyjęciu operacji kontroler trwale wyłącza automatyczne wznawianie stosu. Właściciel procesów utrwala osobną barierę wykonania (execution fence) przed zakończeniem czegokolwiek. Bariera ta odrzuca również restarty watchera, skalowanie oraz automatyczne uruchomienia naprawcze. Wyraźne nowe uruchomienie stosu może ją usunąć dopiero po potwierdzeniu poprzedniego zatrzymania.

W trybie domyślnym aplikacje są zamykane przed swoją infrastrukturą. Uzgadnianie infrastruktury oraz już przyjęte procesy aprowizacji są wygaszane przed kontrolowanym usunięciem kontenerów. Wolumeny Docker zostają zachowane. Błąd zakończenia procesu blokuje usunięcie infrastruktury na danym węźle.

Z flagą `--keep-infrastructure` zamykanie aplikacji i powiązana bariera wykonania działają tak samo, ale istniejące kontenery, własność infrastruktury oraz inwentarz celów zdalnych pozostają nietknięte. Wybrane wydanie nie ulega zmianie. Automatyczne wznawianie aplikacji jest wyłączone w obu trybach: zachowanie kontenerów nie uruchamia aplikacji ponownie po restarcie backendu lub właściciela procesów. Po zakończeniu prac konserwacyjnych użyj jawnego uruchomienia stosu. Zatrzymany stos aplikacyjny może więc mieć działającą infrastrukturę; badaj `stack runtime` oraz diagnostykę infrastruktury oddzielnie. Pozostałe stosy i połączenia RPC z węzłami pozostają dostępne.

Węzeł zwraca trwałe potwierdzenie dopiero po zweryfikowaniu zakończenia procesów, wycofania usług RPC oraz oczekiwanego stanu infrastruktury: braku kontenerów przy pełnym zatrzymaniu lub tych samych zachowanych identyfikatorów kontenerów przy zatrzymaniu wyłącznie aplikacji. Zmiana w inwentarzu zachowanych kontenerów pozostawia operację niepotwierdzoną. Ponowienie próby dla tego samego identyfikatora operacji uzgadnia jej potwierdzenie; stare potwierdzenie nie może poświadczyć późniejszej generacji aplikacji. Przekroczenie limitu czasu lub utrata połączenia pozostawia operację **niepotwierdzoną**. Nie oznacza to, że aplikacje zostały zatrzymane, i nie uruchamia mechanizmu awaryjnego kończącego procesy po samej nazwie aplikacji, porcie czy katalogu.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

Odpowiedź zawiera obiekt `stopOperation`: jego identyfikator, fazę, zatwierdzoną intencję, wyniki dla poszczególnych węzłów oraz przyczyny diagnostyczne. Console korzysta z tego samego utrwalonego stanu, również po przeładowaniu strony lub backendu. Nieudane zatrzymanie zachowuje zasoby potrzebne do uzgodnienia; dokończ je przed rozpoczęciem nowego wdrożenia. Każde zatrzymanie zainicjowane przez użytkownika zapisuje swój sukces lub porażkę w dzienniku audytu.

### Wznawianie zainstalowanych aplikacji {#resume-installed-applications}

Gdy operator potwierdzi podpisane zatrzymanie, wybrany kontroler może wznowić te same zainstalowane aplikacje na ich pierwotnych węzłach. Użyj opcji **Resume installed apps** w Console lub uruchom:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Każdy węzeł musi być nadal powiązany ze stosem źródłowym oraz zachowywać zatrzymane generacje procesów i zweryfikowane artefakty wydania. Zatrzymanie musi dokładnie identyfikować operację każdego węzła i nie mogło usunąć żadnych kontenerów. Zmiana rozmieszczenia, brakująca zdolność właściciela procesów, starsze potwierdzenie pozbawione identyfikatora operacji węzła lub brak instalacji uniemożliwiają odzyskanie. Wykonaj przegląd nowego zatrzymania, aby zastąpić starsze potwierdzenie. Gdy aplikacja wymaga innego wydania lub konfiguracji, użyj standardowego wdrożenia.

Właściciel procesów wiąże generację aplikacji, konfigurację uruchomienia, manifest, archiwum oraz zainstalowane drzewo plików podczas zweryfikowanego startu. Sama aktualizacja backendu nie jest w stanie odtworzyć tych dowodów dla starszego właściciela. Klasyczne aplikacje Node muszą potwierdzić gotowość przez IPC w ciągu 30 sekund (na przykład wywołaniem `process.send?.("ready")`).

Etap przygotowania sprawdza każdy węzeł przed pierwszym uruchomieniem. Każdy właściciel wznawia swoje aplikacje w kolejności wynikającej z zależności. Węzeł potwierdza powodzenie dopiero po zaobserwowaniu wszystkich aplikacji w stanie online. Wynik identyfikuje operację, poszczególne węzły, zaobserwowane aplikacje, czas oraz przyczynę niepowodzenia. Utrata potwierdzenia wywołuje odczyt trwałego poświadczenia z węzła. Kontroler wstrzymuje dalsze wysyłanie poleceń przy pierwszym niepewnym celu. CLI zwraca niezerowy kod wyjścia w przypadku wyniku częściowego lub niepotwierdzonego.

Po rozłączeniu użyj polecenia statusu stosu, aby sprawdzić utrwalony obiekt `resumeOperation`. Zaobserwowany stan opisuje aplikacje w tamtej chwili. Aby poznać bieżącą kondycję, sprawdź aktywne rozmieszczenia stosu oraz diagnostykę aplikacji. Po częściowym starcie sprawdź węzły objęte problemem, a następnie wykonaj przegląd i przeprowadź nowe zatrzymanie przed kolejną próbą wznowienia. Odzyskanie pozostawia w mocy wcześniej wyłączoną politykę automatycznego uruchamiania.

### Istniejące alokacje i wdrażanie {#existing-allocations-and-rollout}

Wygenerowane konfiguracje węzłów zawierają pola `managedOrigin: { project, stack }` oraz `infrastructureOwnership: 'controller'`. Stos źródłowy zarządza aprowizacją i migracjami; wygenerowana lokalna alokacja korzysta z jawnie rozwiązanych połączeń i uruchamia aplikacje bez tworzenia osobnego stosu infrastruktury. Zobacz [własność infrastruktury](./infrastructure.md#infrastructure-ownership). Zarówno zdalne zatrzymanie z poziomu kontrolera, jak i bezpośrednie zatrzymanie tego wygenerowanego lokalnego stosu używają tego samego protokołu powiązanego ze źródłem, łącznie z jego infrastrukturą. Publikacja zachowuje to powiązanie i odmawia nadpisania alokacji należącej do innego stosu. Istniejąca niepowiązana alokacja wymaga jawnej, popartej dowodami migracji; nowy kontroler nigdy nie odgaduje własności na podstawie nazwy projektu. Starsi właściciele oraz węzły nieobsługujące tego protokołu muszą zostać zaktualizowani, zanim potwierdzone zdalne zatrzymanie będzie dostępne. W przypadku zatrzymania wyłącznie aplikacji odbiorca musi jawnie potwierdzić `keepInfrastructure: true` w swoim wykazie/planie oraz w poświadczeniu. Starszy odbiorca ignorujący to pole zostaje odrzucony na etapie przygotowania, zanim jakikolwiek węzeł zostanie zatrzymany; kontroler nigdy nie podstawia po cichu pełnego zatrzymania. Jest to warunek aktywacji, a nie automatyczny tryb zgodności.

Starsza przestrzeń nazw `project/deployed/app` nadal obsługuje jeden stos źródłowy na projekt w obrębie węzła. Współbieżne stosy źródłowe na tym samym węźle wymagają kanonicznego modelu alokacji opisanego w [G09](./release-readiness.md); do tego czasu kolizje są odrzucane. Docelowe lokalizacje wdrożeń są trwale zapisywane przed rozpoczęciem prac zdalnych. Operacja zatrzymania łączy ten dziennik z bieżącą deklaracją i zachowuje usunięte lokalizacje docelowe pomiędzy restartami kontrolera; zobowiązania są czyszczone dopiero po uzyskaniu wszystkich poświadczeń oraz zgodnej rewizji dziennika. Nawet zmiana deklaracji ze zdalnej na lokalną nie kasuje zobowiązań zdalnych. Wdrożenia wykonane przed powstaniem tego dziennika wymagają zaudytowanego wykazu początkowego; niedostępne źródła historyczne pozostają jawnymi lukami. Wykaz Docker musi być możliwy do odczytania na każdym uczestniczącym węźle; niedostępny demon Docker nie jest traktowany jako pusty wykaz. W przypadku stosów zdalnych na hostach z menedżerem użytkownika systemu Linux polecenie `omnitron stack maintenance --user-hold` przypina wyłącznie do wybranego zdalnego wydania stosu oraz zarejestrowanego odbiorcy (zobacz [dostarczanie w systemie Linux](./cluster.md#linux-system-delivery)), a potwierdzone zdalne wdrożenia w domyślnym prywatnym magazynie kontrolera automatycznie wycofują nieużywane przestarzałe archiwa aplikacji po potwierdzeniu dwóch kolejnych zamienników, przy jednoczesnym zachowaniu możliwości wycofania zmian (zobacz [wycofywanie archiwów po potwierdzeniu](./releases.md#post-confirmation-archive-retirement)). Granice te utrzymują bramkę pełnego cyklu życia otwartą do czasu zakończenia migracji alokacji i przejścia testów akceptacyjnych floty.
