---
id: "pl/omnitron/projects"
slug: "/pl/docs/omnitron/projects"
title: "Projekty i stosy"
description: "Twórz lub rejestruj projekty Xec i Kysera, uruchamiaj polecenia jednorazowe i nadzoruj aplikacje w nazwanych środowiskach."
locale: "pl"
canonicalId: "omnitron/projects"
canonicalSha256: "e3f00ddaa7514bb3"
---

# Projekty i stosy {#projects-and-stacks}

Zarejestruj repozytorium raz. Projekt jest właścicielem swoich aplikacji i wewnętrznych bibliotek;
stos wybiera aplikacje, infrastrukturę i rozmieszczenie dla jednego nazwanego środowiska.
`local`, `test`, `stage` oraz `prod` to zwykłe nazwy stosów, a nie osobne projekty.
Stos może działać na jednej maszynie albo obejmować wiele węzłów, łącząc procesy, kontenery
i jawnie skonfigurowane usługi zewnętrzne.

| Granica | Posiada | Nie oznacza |
| --- | --- | --- |
| Projekt | Repozytorium, definicje aplikacji, wewnętrzne biblioteki, konfiguracje stosów | Jednego serwera ani jednego środowiska |
| Stos | Wybór aplikacji, nadpisania usług, węzły, politykę wdrożeń | Nowego projektu ani kopii kodu źródłowego |
| Rozmieszczenie | Konkretną aplikację lub usługę na węźle fizycznym | Własności całego stosu |
| Połączenie z usługą | Jawny cel i dane uwierzytelniające konsumenta | Uprawnienia do wdrażania lub zatrzymywania dostawcy |

Współdzielony kod wewnętrzny przechowuj w pakietach przestrzeni roboczej (workspace). Niezależnie wersjonowane biblioteki pobieraj
z [rejestru pakietów Omnitron](../getting-started/package-registry.md) i blokuj ich wersje. Robocza kopia deweloperska jest jawnym
lokalnym nadpisaniem, a nie produkcyjną zależnością od systemu plików innego repozytorium.

## Wybierz projekt na podstawie obciążenia {#choose-a-project}

Omnitron 0.4.15 oferuje niezależne opcje automatyzacji, pamięci masowej i nadzoru w sekcji **Projects → Create project**. Wybierz zadanie poniżej, aby zobaczyć odpowiadające mu polecenie CLI. Uruchom każdy przykład w osobnym pustym katalogu.

:::tabs{label="Wybierz samodzielny projekt"}
:::tab{label="Xec" value="xec"}
Użyj Xec do doraźnego sprawdzania repozytorium. Szablon startowy ma jedną zależność uruchomieniową: `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Polecenie sprawdza wygenerowane programy za pomocą Node, wypisuje nazwy plików i kończy działanie. Rozszerz `starter-task.js` o logikę, którą ma wykonywać Twoja weryfikacja.
:::
:::tab{label="Kysera" value="kysera"}
Użyj Kysera, gdy skrypt musi zapisywać i odczytywać dane. SQLite pozwala przetestować całą ścieżkę na Twojej maszynie.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Polecenie tworzy tabelę `starter_events` w pliku `starter.sqlite`, wstawia jedno zdarzenie przez wykonawcę Kysera i odczytuje je z powrotem po jego identyfikatorze. W przypadku istniejącej bazy danych PostgreSQL lub MySQL wybierz `--database postgresql` albo `--database mysql` podczas tworzenia i podaj zmienną `PROJECT_OBSERVATIONS_DATABASE_URL` przy uruchamianiu polecenia. Użyj bazy danych, w której przykład może utworzyć tabelę i zapisać wiersz.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Połącz oba narzędzia w przypadku zadania, które musi pozostawić trwały rezultat, takiego jak zapisanie wyniku lokalnej weryfikacji.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec sprawdza programy i wywołuje polecenie danych. Dane wyjściowe zawierają identyfikator zapisanego zdarzenia. Każde kolejne wywołanie zapisuje jeden wiersz. Manifest zawiera Xec, wykonawcę Kysera, Kysely oraz sterownik SQLite. Dodaj zapytania raportujące i harmonogram, gdy będzie tego wymagać obciążenie.
:::
:::

Każdy przykład działa do zakończenia i nie deklaruje żadnych stosów. Jeśli proces musi pozostać aktywny w trybie ciągłym, wybierz `--service node` dla zwykłego procesu roboczego (worker) lub `--service titan` dla cyklu życia aplikacji Titan. Omnitron deklaruje wtedy stos `dev` i monitoruje gotowość procesu roboczego. Każdą z tych opcji usługi można łączyć z tymi samymi wyborami automatyzacji i pamięci masowej.

Aby obsługiwać zadanie przez kontroler, wygeneruj jego definicję w katalogu projektu za pomocą `npm run --silent pipeline`. Wygenerowany plik README przeprowadzi Cię przez sprawdzanie, zapisywanie, przeglądanie i uruchamianie tej definicji. Jej wykonanie oraz wyniki pojawiają się w sekcji **Pipelines** w systemowej przestrzeni roboczej. Przegląd przypina graf oraz katalog roboczy. Wykonanie korzysta ze źródeł i zależności obecnych w tym miejscu w momencie rozpoczęcia uruchomienia.

[Wywiad w Studio](./studio.md#try-agent-studio) oferuje prowadzony krok po kroku sposób wyboru tych samych możliwości i sprawdzenia ich efektów przed utworzeniem plików.

## Przeniesienie istniejącego projektu Xec lub Kysera {#bring-an-existing-project}

W repozytorium lub elemencie przestrzeni roboczej, którym chcesz zarządzać, sprawdź wykryte deklaracje pakietów, wygeneruj konfigurację, a następnie zarejestruj katalog.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

Podgląd odczytuje manifesty pakietów oraz zadeklarowane elementy przestrzeni roboczej npm, Yarn lub pnpm. Zapis dodaje wyłącznie plik `omnitron.config.ts` z pustymi polami `apps` i `stacks`. Twoje dotychczasowe skrypty, zależności, plik blokady (lockfile) oraz baza danych zachowują swój obecny cykl życia. Jeśli repozytorium ma już konfigurację, przejrzyj ją i przejdź bezpośrednio do rejestracji.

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

## Łączenie konfiguracji w dużym repozytorium {#compose-configurations-in-a-large-repository}

Niezależnie utrzymywany katalog konfiguracji w tym samym repozytorium może
dostarczać stosy do swojego projektu nadrzędnego. Pozostaje on źródłem konfiguracji, a nie kolejną
przestrzenią roboczą w menu projektów. Każdy stos źródłowy otrzymuje jawną, unikalną nazwę w
projekcie będącym właścicielem:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console udostępnia tę samą operację poprzez **Projects → Import stacks**. Katalog
musi wskazywać miejsce wewnątrz zarejestrowanego repozytorium; dowiązania symboliczne nie mogą wykraczać poza tę granicę.
Zmapuj wszystkie skonfigurowane oraz utworzone przez użytkownika stosy źródłowe. Kolizja nazw zostaje odrzucona.
Konfiguracja jest wykonywalnym kodem projektu: jej importowanie jest operacją administratora.

Ponowne użycie `project add` wobec katalogu objętego już przez inny projekt zostaje odrzucone
z zaleceniem zaimportowania jego stosów. Ustawienia projektu wyświetlają źródła konfiguracji;
nawigacja pozostaje w układzie **projekt → stos**.

## Konsolidacja starszej rejestracji bez przerywania działania aplikacji {#consolidate-an-older-registration-without-interrupting-applications}

Jeśli podkatalog repozytorium był wcześniej zarejestrowany jako `sample-research`, dołącz
jego istniejącą tożsamość uruchomieniową jawnie:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Operacja ta atomowo usuwa osobny projekt z katalogu projektów i przypisuje jego konfigurację
do `sample`. Nie zatrzymuje, nie restartuje ani nie zmienia nazw procesów. Ustawienia automatycznego uruchamiania, sekrety,
punkty kontrolne, tożsamości logów i metryk oraz istniejące rejestracje eksperymentów zachowują swoje
pierwotne przestrzenie nazw. Operacje CLI na stosach rozwiązują nazwy publiczne do tych przestrzeni nazw.
`omnitron logs sample/research/api` wskazuje na tę samą aplikację, co jej poprzednia nazwa.
Niskopoziomowa diagnostyka procesów może nadal wyświetlać zachowaną nazwę uruchomieniową.

Logi i metryki w skali projektu obejmują posiadane źródła konfiguracji; wybranie jednego
stosu zawęża je do tego źródła. Console przywraca zapisany wybór poprzedniej
rejestracji wewnątrz projektu nadrzędnego. Mapa infrastruktury korzysta z tej samej struktury własności.

Wywołanie RPC wymaga pola `expectedRevision`; CLI i Console przekazują odczytaną wersję
katalogu projektów. Współbieżna zmiana powoduje odrzucenie operacji zamiast jej nadpisania. Własność konfiguracji
oraz usunięcie poprzedniego wiersza projektu są zatwierdzane wspólnie w SQLite z pełną
trwałością synchroniczną FULL. Odzyskiwanie oraz wyliczanie kopii zapasowych bazy danych uwzględniają każde źródło.

Aby cofnąć samą zmianę własności bez wycofywania nowszej historii:

```bash
omnitron project configuration detach sample research
```

Przywraca to dawną samodzielną rejestrację i zachowuje jej stan uruchomieniowy.
Nie przywracaj starej, pełnej bazy danych demona na nowszą telemetrię w celu cofnięcia importu.
Projekt nadrzędny z zaimportowanymi konfiguracjami nie może zostać usunięty, dopóki nie zostaną one odłączone.

## Ponowne użycie usługi ponad granicami projektów {#reuse-a-service-across-project-boundaries}

Projekt korzystający nie importuje konfiguracji dostawcy ani nie dzieli z nim cyklu życia.
Zadeklaruj zewnętrzne miejsce docelowe za pomocą `serviceOverrides.external` w stosie; powiąż
dane uwierzytelniające konsumenta poprzez mechanizmy sekretów projektu. Dostawca pozostaje
odpowiedzialny za własne wdrożenie, dane i dostępność. Zatrzymanie konsumenta nie może
zatrzymać dostawcy ani usunąć jego danych. Używaj osobnych danych uwierzytelniających o najmniejszych uprawnieniach dla
każdego stosu konsumenta, wraz z jawną wersją API/protokołu i polityką zgodności.

Obecnie połączenia te są jawnymi punktami końcowymi. Zewnętrzne nadpisanie wyłącza lokalne
udostępnianie tej usługi; topologia raportuje ślad konfiguracji, a nie dowód
bieżącego ruchu ani kondycji. Wykrywanie kontraktów między projektami, automatyczny wybór
dostawcy i wdrażanie uwzględniające konsumentów to przyszłe możliwości płaszczyzny sterowania, a nie
uprawnienia wynikające z punktu końcowego czy wspólnej nazwy wyświetlanej.

Zobacz [przestrzeń roboczą topologii](./topology.md) oraz
[kontrakt odpornej płaszczyzny sterowania](./resilient-control-plane.md), aby poznać rozróżnienie
między pożądanym rozmieszczeniem, obserwowanym stanem i dopuszczonym wykonaniem.


## Weryfikacja uruchomienia samodzielnego stosu {#verify-a-standalone-stack-start}

Aby utrzymać lokalny stos na zweryfikowanym kodzie podczas zmian w roboczej kopii deweloperskiej,
[przygotuj i wybierz wydanie lokalne](./releases.md#pin-a-local-stack). Zapisz ten
wybór dla każdego stosu. Jego katalogi robocze i trwałe dane pozostają
powiązane z projektem w rejestrze.
Ścieżka kopii roboczej nie jest dowodem trybu deweloperskiego: sprawdź tożsamość wydania
działającej aplikacji. Zobacz [tryb deweloperski a wybrane wydanie](./releases.md#development-mode-and-a-selected-release),
aby poznać obecne granice wyboru na poziomie stosu oraz zachowanie HMR.

Przed uruchomieniem lokalnego stosu otwórz **Stacks → Diagnose** lub uruchom
`omnitron stack diagnose sample local`. To sprawdzenie w trybie tylko do odczytu informuje, kto odpowiada
za każdą usługę oraz które wymagania wstępne można zweryfikować, gdy aplikacje są zatrzymane.

Gdy zamierzasz uruchomić stos, wykonaj `omnitron --json stack start sample local`.
Sprawdź kod wyjścia, pole `data.outcome` oraz liczniki `data.online` i `data.total`.
Częściowe uruchomienie zwraca kod wyjścia 1. Jeśli połączenie zostanie przerwane, sprawdź bieżący
stan przed wysłaniem kolejnego żądania uruchomienia.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Otwórz sekcję **Applications** stosu w Console lub sprawdź wiersze **Apps**
w statusie CLI. **Process** i **Health** to osobne kolumny: działające procesy
mogą mieć nieudane kontrole domenowe. Podsumowanie kondycji stosu wskazuje ostrzeżenia,
awarie i brakujące obserwacje; szczegóły zachowują informację o aplikacji i węźle.
**Start prerequisites** weryfikuje konfigurację oraz udostępnianie zasobów bez uruchamiania
czegokolwiek. Zobacz [odczyty procesów i kondycji](./diagnostics.md#process-health-and-start-prerequisites).

Samodzielne wdrożenia korzystają ze zwykłego przepływu uruchamiania. W dołączonym klastrze HA
operator odzyskujący wcześniej zatrzymaną instalację może
[wznowić jej zweryfikowane wydanie](#resume-installed-applications).

## Potwierdzone zatrzymania stosów {#confirmed-stack-stops}

W Console wybierz **Review stop…** na karcie stosu lub na stronie jego szczegółów. Ten sam
wykaz zasobów tylko do odczytu jest dostępny dla użytkowników z rolą przeglądającego za pomocą polecenia
`omnitron --json stack stop <project> <stack> --dry-run`. Każdy wiersz identyfikuje węzeł, rejestrację środowiska uruchomieniowego,
aplikacje oraz kontenery. Niedostępny właściciel lub brakujące powiązanie źródłowe
pojawia się wraz z podaniem przyczyny i uniemożliwia potwierdzenie. Otwarcie lub zamknięcie przeglądu
nie zmienia ustawień automatycznego wznawiania ani nie tworzy operacji zatrzymania.

Wybierz, czy chcesz zatrzymać **aplikacje i infrastrukturę** (domyślnie), czy
**tylko aplikacje**, zachowując kontenery stosu. W drugim przypadku użyj flagi
`--keep-infrastructure` zarówno podczas przeglądu, jak i wykonania:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Operatorzy mogą potwierdzić przejrzany wykaz zasobów w Console. Na potrzeby automatyzacji przekaż
zwróconą wartość `data.digest` do tego samego polecenia z flagą `--review <digest>`.
Skrót wiąże wybrany tryb oraz wykaz aplikacji i zasobów.
Zmiana trybu, generacji procesu, alokacji lub listy zasobów wymaga przeprowadzenia nowego przeglądu.
Niezerowy kod wyjścia oraz wartość null dla skrótu oznaczają, że nie udało się zweryfikować pełnego wpływu operacji.

Polecenie `omnitron stack stop <project> <stack>` przygotowuje plan ze zweryfikowaną własnością na
**każdym uczestniczącym węźle przed wysłaniem jakiegokolwiek żądania zatrzymania**. Każdy węzeł zapisuje identyfikator operacji
w swoim prywatnym dzienniku SQLite, bieżące generacje aplikacji oraz
niezmienne identyfikatory kontenerów Docker. Plany wygasają po dziesięciu minutach, jeśli nie zostaną wykonane.
Przygotowanie planu nie zatrzymuje aplikacji ani nie usuwa kontenerów.

Po dopuszczeniu operacji kontroler trwale wyłącza automatyczne wznawianie stosu. Właściciel procesów
utrwala osobną barierę wykonania przed zakończeniem któregokolwiek procesu. Bariera ta
odrzuca również restarty wywołane przez watchery, skalowanie oraz automatyczne uruchomienia naprawcze. Jawne
nowe uruchomienie stosu może ją usunąć dopiero po potwierdzeniu poprzedniego zatrzymania.

W trybie domyślnym aplikacje są kończone przed swoją infrastrukturą.
Uzgadnianie infrastruktury oraz już dopuszczone procesy aprowizacji są wygaszane przed
łagodnym usunięciem kontenerów. Wolumeny Docker są zachowywane. Niepowodzenie zakończenia procesu
blokuje usunięcie infrastruktury na danym węźle.

Z flagą `--keep-infrastructure` proces kończenia aplikacji oraz bariera wykonania
działają tak samo, ale istniejące kontenery, własność infrastruktury i zdalny wykaz celów
pozostają nienaruszone. Wybrane wydanie nie ulega zmianie. Automatyczne wznawianie aplikacji
jest wyłączone w obu trybach: zachowanie kontenerów nie powoduje ponownego włączenia aplikacji
po restarcie backendu lub właściciela procesów. Po zakończeniu prac konserwacyjnych użyj jawnego uruchomienia stosu.
Zatrzymany stos aplikacji może więc mieć uruchomioną infrastrukturę;
stan `stack runtime` i diagnostykę infrastruktury sprawdzaj oddzielnie. Pozostałe stosy
oraz połączenia RPC węzłów pozostają dostępne.

Węzeł zwraca trwałe potwierdzenie dopiero po zweryfikowaniu zakończenia procesów, wycofania usług
RPC oraz oczekiwanego stanu infrastruktury: braku kontenerów
w przypadku pełnego zatrzymania albo tych samych zachowanych identyfikatorów kontenerów w przypadku zatrzymania samych aplikacji.
Zmiana wykazu zachowanych kontenerów pozostawia operację niepotwierdzoną. Ponowienie operacji o tym samym identyfikatorze
uzgadnia jej potwierdzenie; stare potwierdzenie nie może poświadczyć późniejszej generacji
aplikacji. Przekroczenie limitu czasu lub utrata połączenia pozostawia operację **niepotwierdzoną**. Nie oznacza to,
że aplikacje zostały zatrzymane, i nie uruchamia mechanizmu awaryjnego zabijającego procesy
wyłącznie po samej nazwie aplikacji, porcie lub katalogu.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

Odpowiedź zawiera obiekt `stopOperation`: jego identyfikator, fazę, zatwierdzoną intencję,
wyniki dla poszczególnych węzłów oraz przyczyny diagnostyczne. Console korzysta z tego samego utrwalonego stanu,
również po przeładowaniu strony lub restarcie backendu. Nieudane zatrzymanie zachowuje zasoby niezbędne
do uzgodnienia stanu; dokończ je przed rozpoczęciem nowego wdrożenia. Każde zatrzymanie zainicjowane przez użytkownika
zapisuje informację o powodzeniu lub niepowodzeniu w dzienniku audytu.

### Wznawianie zainstalowanych aplikacji {#resume-installed-applications}

Gdy operator potwierdzi podpisane zatrzymanie, wybrany kontroler może wznowić te same zainstalowane aplikacje na ich pierwotnych węzłach. Użyj opcji **Resume installed apps** w Console lub uruchom:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Każdy węzeł musi być nadal powiązany ze stosem źródłowym oraz zachowywać zatrzymane generacje procesów i zweryfikowane artefakty wydania. Operacja zatrzymania musi wskazywać dokładny identyfikator operacji każdego węzła i nie mogła usunąć żadnych kontenerów. Zmiana rozmieszczenia, brak odpowiedniej funkcji po stronie właściciela procesów, starsze potwierdzenie bez identyfikatora operacji węzła lub brakująca instalacja uniemożliwiają wznowienie. Przeprowadź przegląd nowego zatrzymania, aby zastąpić starsze potwierdzenie. Gdy aplikacja wymaga innego wydania lub konfiguracji, użyj wdrożenia.

Podczas zweryfikowanego uruchomienia właściciel procesów wiąże ze sobą generację aplikacji, konfigurację startową, manifest, archiwum oraz drzewo zainstalowanych plików. Sama aktualizacja backendu nie pozwala odtworzyć tych dowodów dla starszego właściciela procesów. Klasyczne aplikacje Node muszą potwierdzić gotowość przez IPC w ciągu 30 sekund (na przykład wywołując `process.send?.("ready")`).

Etap przygotowania sprawdza każdy węzeł przed pierwszym uruchomieniem. Każdy właściciel procesów wznawia swoje aplikacje w kolejności wynikającej z zależności. Węzeł potwierdza powodzenie dopiero po zaobserwowaniu, że wszystkie z nich działają. Wynik określa operację, poszczególne węzły, zaobserwowane aplikacje, czas oraz przyczynę błędu. Utrata potwierdzenia powoduje pobranie trwałego dowodu wykonania z węzła. Kontroler przerywa wysyłanie kolejnych poleceń przy pierwszym niepewnym celu. CLI zwraca niezerowy kod wyjścia w przypadku częściowego lub niepotwierdzonego wyniku.

Po rozłączeniu użyj sprawdzenia statusu stosu, aby zbadać utrwalony obiekt `resumeOperation`. Obserwacja opisuje stan aplikacji w tamtym momencie. Aby sprawdzić bieżącą kondycję, przejrzyj aktywne rozmieszczenia stosu oraz diagnostykę aplikacji. Po częściowym uruchomieniu sprawdź problematyczne węzły, a następnie przeprowadź przegląd i wykonaj nowe zatrzymanie przed kolejną próbą wznowienia. Wznowienie pozostawia w mocy uprzednio wyłączoną politykę automatycznego uruchamiania.

### Istniejące alokacje i wdrażanie zmian {#existing-allocations-and-rollout}

Wygenerowane konfiguracje węzłów zawierają pola `managedOrigin: { project, stack }` oraz
`infrastructureOwnership: 'controller'`. Stos źródłowy odpowiada za aprowizację i
migracje; wygenerowana alokacja lokalna korzysta z jawnie rozwiązanych połączeń i
uruchamia aplikacje bez tworzenia kolejnego stosu infrastruktury. Zobacz sekcję
[własność infrastruktury](./infrastructure.md#infrastructure-ownership). Zarówno
zdalne zatrzymanie przez kontroler, jak i bezpośrednie zatrzymanie takiego wygenerowanego stosu lokalnego korzystają z
tego samego protokołu powiązanego ze źródłem, włącznie z jego infrastrukturą. Publikacja zachowuje
to powiązanie i odmawia nadpisania alokacji przypisanej do innego stosu.
Istniejąca niepowiązana alokacja wymaga jawnej migracji popartej weryfikacją dowodów;
nowy kontroler nigdy nie odgaduje własności na podstawie nazwy projektu. Starsi właściciele procesów oraz
węzły nieobsługujące tego protokołu muszą zostać zaktualizowane, zanim potwierdzone zdalne zatrzymanie będzie
dostępne. Odbiorca musi jawnie potwierdzić `keepInfrastructure: true` w swoim
wykazie/planie oraz potwierdzeniu w przypadku zatrzymania samych aplikacji. Starszy odbiorca
ignorujący to pole zostaje odrzucony na etapie przygotowania, zanim jakikolwiek węzeł zostanie zatrzymany;
kontroler nigdy nie zastępuje tego po cichu pełnym zatrzymaniem. Jest to warunek wstępny aktywacji,
a nie automatyczny tryb zgodności.

Starsza przestrzeń nazw `project/deployed/app` nadal obsługuje jeden stos źródłowy na
projekt w obrębie węzła. Współbieżne stosy źródłowe na tym samym węźle wymagają kanonicznego
modelu alokacji opisanego w [G09](./release-readiness.md); do tego czasu kolizje są odrzucane.
Cele wdrożenia są trwale zapisywane przed rozpoczęciem prac zdalnych. Operacja zatrzymania łączy
ten dziennik z bieżącą deklaracją i zachowuje usunięte cele pomiędzy
restartami kontrolera; zobowiązania są czyszczone dopiero po otrzymaniu wszystkich potwierdzeń i zgodnej
rewizji dziennika. Nawet zmiana deklaracji ze zdalnej na lokalną nie usuwa
zobowiązań zdalnych. Wdrożenia wykonane przed powstaniem tego dziennika wymagają zaudytowanego
wykazu początkowego; niedostępne źródła historyczne pozostają jawnymi lukami.
Wykaz Docker musi być możliwy do odczytania na każdym uczestniczącym węźle; niedostępny
demon Docker nie jest interpretowany jako pusty wykaz. Te granice utrzymują
otwartą bramkę pełnego cyklu życia do czasu przejścia migracji alokacji oraz akceptacji floty.
