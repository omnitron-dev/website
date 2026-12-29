---
id: "pl/omnitron/projects"
slug: "/pl/docs/omnitron/projects"
title: "Projekty i stosy"
description: "Twórz lub rejestruj projekty Xec i Kysera, uruchamiaj polecenia jednorazowe i nadzoruj aplikacje w nazwanych środowiskach."
locale: "pl"
canonicalId: "omnitron/projects"
canonicalSha256: "c4dade65c1ca4ebd"
---

# Projekty i stosy {#projects-and-stacks}

Zarejestruj repozytorium raz. Projekt jest właścicielem swoich aplikacji oraz bibliotek wewnętrznych; stos wybiera aplikacje, infrastrukturę i rozmieszczenie dla jednego nazwanego środowiska. `local`, `test`, `stage` oraz `prod` to zwykłe nazwy stosów, a nie osobne projekty. Stos może działać na jednej maszynie lub obejmować kilka węzłów, łącząc procesy, kontenery i jawnie skonfigurowane usługi zewnętrzne.

| Granica | Posiada | Nie oznacza |
| --- | --- | --- |
| Projekt | Repozytorium, definicje aplikacji, biblioteki wewnętrzne, konfiguracje stosów | Jednego serwera ani jednego środowiska |
| Stos | Wybór aplikacji, nadpisania usług, węzły, politykę wdrożeń | Nowego projektu ani kopii kodu źródłowego |
| Rozmieszczenie | Konkretną aplikację lub usługę na fizycznym węźle | Własności całego stosu |
| Połączenie z usługą | Jawny punkt docelowy i poświadczenia po stronie konsumenta | Uprawnień do wdrażania ani zatrzymywania dostawcy |

Współdzielony kod wewnętrzny przechowuj w pakietach przestrzeni roboczej. Biblioteki wersjonowane niezależnie pobieraj z [rejestru pakietów Omnitron](../getting-started/package-registry.md) i blokuj ich wersje. Robocza kopia deweloperska jest jawnym lokalnym nadpisaniem, a nie produkcyjną zależnością od systemu plików innego repozytorium.

## Wybierz projekt na podstawie obciążenia {#choose-a-project}

Omnitron 0.4.15 oferuje niezależny wybór mechanizmów automatyzacji, pamięci masowej i nadzoru w sekcji **Projects → Create project**. Wybierz zadanie poniżej, aby zobaczyć odpowiadające mu polecenie CLI. Każdy przykład uruchom w osobnym, pustym katalogu.

:::tabs{label="Wybierz samodzielny projekt"}
:::tab{label="Xec" value="xec"}
Użyj Xec do doraźnego sprawdzania repozytorium. Szablon startowy ma jedną zależność uruchomieniową: `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Polecenie sprawdza wygenerowane programy za pomocą Node, wypisuje nazwy plików i kończy działanie. Rozszerz `starter-task.js` o logikę, którą ma wykonywać Twoje zadanie sprawdzające.
:::
:::tab{label="Kysera" value="kysera"}
Użyj pakietu Kysera, gdy skrypt musi zapisywać i odczytywać dane. SQLite pozwala przetestować cały przepływ na lokalnej maszynie.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Polecenie tworzy tabelę `starter_events` w pliku `starter.sqlite`, wstawia jedno zdarzenie przez wykonawcę Kysera i odczytuje je z powrotem po jego identyfikatorze. W przypadku istniejącej bazy PostgreSQL lub MySQL wybierz `--database postgresql` albo `--database mysql` podczas tworzenia i przekaż zmienną `PROJECT_OBSERVATIONS_DATABASE_URL` przy uruchamianiu polecenia. Użyj bazy danych, w której przykład może utworzyć tabelę i zapisać wiersz.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Połącz oba narzędzia w przypadku zadania, które musi pozostawić trwały wynik, na przykład zapisać rezultat lokalnego sprawdzenia.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec sprawdza programy i wywołuje polecenie obsługujące dane. Wyjście zawiera identyfikator zapisanego zdarzenia. Każde kolejne wywołanie dopisuje jeden wiersz. Manifest obejmuje Xec, wykonawcę Kysera, Kysely oraz sterownik SQLite. Gdy obciążenie tego wymaga, dodaj własne zapytania raportujące i harmonogram.
:::
:::

Każdy z przykładów wykonuje się do końca i deklaruje zero stosów. Jeśli proces musi pozostać aktywny w tle, wybierz `--service node` dla zwykłego workera lub `--service titan` dla cyklu życia aplikacji zarządzanego przez Titan. Omnitron deklaruje wówczas stos `dev` i monitoruje gotowość workera. Każdą z tych opcji usługi możesz połączyć z tymi samymi wyborami dotyczącymi automatyzacji i pamięci masowej.

Aby obsługiwać zadanie za pośrednictwem kontrolera, wygeneruj jego definicję w katalogu projektu poleceniem `npm run --silent pipeline`. Wygenerowany plik README przeprowadzi Cię przez sprawdzanie, zapisywanie, przegląd i uruchamianie dokładnie tej definicji. Jej wykonanie i wynik pojawią się w sekcji **Pipelines** w systemowej przestrzeni roboczej. Przegląd przypina graf oraz katalog roboczy. Wykonanie korzysta z kodu źródłowego i zależności znajdujących się tam w momencie uruchomienia.

[Wywiad Studio](./studio.md#try-agent-studio) oferuje prowadzony krok po kroku sposób wyboru tych samych możliwości oraz podglądu ich efektów przed utworzeniem plików.

## Dodaj istniejący projekt Xec lub Kysera {#bring-an-existing-project}

Z poziomu repozytorium lub elementu przestrzeni roboczej, którym chcesz zarządzać, sprawdź wykryte deklaracje pakietów, wygeneruj konfigurację, a następnie zarejestruj katalog.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

Podgląd odczytuje manifesty pakietów oraz zadeklarowane elementy przestrzeni roboczej npm, Yarn lub pnpm. Zapis dodaje wyłącznie plik `omnitron.config.ts` z pustymi polami `apps` i `stacks`. Twoje istniejące skrypty, zależności, plik blokady i baza danych zachowują swój dotychczasowy cykl życia. Jeśli repozytorium ma już konfigurację, przejrzyj ją i przejdź bezpośrednio do rejestracji.

## Zacznij od jednej konfiguracji {#start-with-one-configuration}

Zdefiniuj aplikacje raz w głównym pliku `omnitron.config.ts`, a środowiska opisz w jego mapie `stacks`. Zarejestruj katalog główny, a następnie używaj wszędzie tej samej tożsamości projektu:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Zobacz [konfigurację](./configuration.md), [nadpisania infrastruktury](./infrastructure.md#stack-level-overrides) oraz [dopuszczanie wydań](./releases.md). Promowanie wydania nie tworzy kolejnego projektu.

## Łącz konfiguracje w dużym repozytorium {#compose-configurations-in-a-large-repository}

Niezależnie utrzymywany katalog konfiguracyjny wewnątrz tego samego repozytorium może dostarczać stosy do swojego projektu nadrzędnego. Pozostaje on źródłem konfiguracji, a nie kolejną przestrzenią roboczą w menu projektów. Każdy stos źródłowy otrzymuje jawną, unikalną nazwę w projekcie będącym właścicielem:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console udostępnia tę samą operację przez **Projects → Import stacks**. Katalog musi znajdować się wewnątrz zarejestrowanego repozytorium; dowiązania symboliczne nie mogą wykraczać poza tę granicę. Zamapuj wszystkie skonfigurowane oraz utworzone przez użytkowników stosy źródłowe. Kolizja nazw zostaje odrzucona. Konfiguracja stanowi wykonywalny kod projektu, dlatego jej import jest operacją administratora.

Próba użycia `project add` dla ścieżki przypisanej wcześniej do istniejącego projektu kończy się odrzuceniem wraz ze wskazówką, aby zaimportować jej stosy. Ustawienia projektu pokazują źródła konfiguracji; nawigacja pozostaje na poziomie **project → stack**.

## Skonsoliduj starszą rejestrację bez przerywania pracy aplikacji {#consolidate-an-older-registration-without-interrupting-applications}

Jeśli podkatalog repozytorium był wcześniej zarejestrowany jako `sample-research`, jawnie podłącz jego istniejącą tożsamość uruchomieniową:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Operacja ta atomowo usuwa osobny projekt z katalogu i przypisuje jego konfigurację do `sample`. Nie zatrzymuje, nie restartuje ani nie zmienia nazw procesów. Ustawienia automatycznego uruchamiania, sekrety, punkty kontrolne, tożsamości logów i metryk oraz istniejące rejestracje eksperymentów zachowują swoje oryginalne przestrzenie nazw. Operacje CLI na stosach rozwiązują nazwy publiczne do tych przestrzeni nazw. `omnitron logs sample/research/api` wskazuje tę samą aplikację co jej poprzednia nazwa. Niskopoziomowa diagnostyka procesów może nadal wyświetlać zachowaną nazwę uruchomieniową.

Logi i metryki na poziomie całego projektu obejmują posiadane źródła konfiguracji; wybranie jednego stosu zawęża je do tego źródła. Console przywraca zapisany wybór dawnej rejestracji wewnątrz projektu będącego właścicielem. Mapa infrastruktury korzysta z tej samej własności.

Wywołanie RPC wymaga pola `expectedRevision`; CLI i Console przekazują odczytaną przez siebie rewizję katalogu. Równoczesna zmiana powoduje odrzucenie operacji zamiast jej nadpisania. Własność konfiguracji oraz usunięcie dawnego wiersza projektu są zatwierdzane wspólnie w SQLite z synchroniczną trwałością na poziomie FULL. Odzyskiwanie oraz wyliczanie kopii zapasowych bazy danych obejmują każde źródło.

Aby cofnąć samą zmianę własności bez przywracania nowszej historii:

```bash
omnitron project configuration detach sample research
```

Przywraca to dawną samodzielną rejestrację i zachowuje jej stan uruchomieniowy. Nie nadpisuj nowszej telemetrii starą pełną bazą danych demona, aby cofnąć import. Projekt posiadający zaimportowane konfiguracje nie może zostać usunięty, dopóki nie zostaną one odłączone.

## Ponownie wykorzystuj usługę poza granicami projektu {#reuse-a-service-across-project-boundaries}

Projekt konsumujący nie importuje konfiguracji dostawcy ani nie współdzieli jego cyklu życia. Zadeklaruj zewnętrzny punkt docelowy za pomocą `serviceOverrides.external` w stosie; poświadczenia konsumenta powiąż poprzez mechanizmy sekretów projektu. Dostawca pozostaje odpowiedzialny za własne wdrożenie, dane i dostępność. Zatrzymanie konsumenta nie może zatrzymywać dostawcy ani usuwać jego danych. Dla każdego stosu konsumującego stosuj osobne poświadczenia o najmniejszych uprawnieniach wraz z jawną wersją API lub protokołu oraz polityką zgodności.

Obecnie takie połączenia mają postać jawnych punktów końcowych. Zewnętrzne nadpisanie wyłącza lokalne udostępnianie danej usługi; topologia raportuje stan wynikający z konfiguracji, a nie dowód na ruch na żywo czy dobry stan zdrowia. Międzyprojektowe wykrywanie kontraktów, automatyczny wybór dostawcy oraz wdrażanie uwzględniające konsumentów to przyszłe możliwości płaszczyzny sterowania, a nie uprawnienia wynikające z punktu końcowego czy wspólnej nazwy wyświetlanej.

Zobacz [przestrzeń roboczą topologii](./topology.md) oraz [kontrakt odpornej płaszczyzny sterowania](./resilient-control-plane.md), aby poznać różnicę między pożądanym rozmieszczeniem, stanem obserwowanym a dopuszczonym wykonaniem.

## Zweryfikuj uruchomienie samodzielnego stosu {#verify-a-standalone-stack-start}

Aby utrzymać lokalny stos na zweryfikowanym kodzie podczas zmian w roboczej kopii deweloperskiej, [przygotuj i wybierz wydanie lokalne](./releases.md#pin-a-local-stack). Zapisz ten wybór dla każdego stosu. Jego katalogi robocze i trwałe dane pozostają powiązane z projektem zapisanym w rejestrze. Ścieżka kopii roboczej nie stanowi dowodu działania w trybie deweloperskim: sprawdź tożsamość wydania działającej aplikacji. Zobacz [tryb deweloperski a wybrane wydanie](./releases.md#development-mode-and-a-selected-release), aby poznać obecne granice wyboru na poziomie stosu oraz zachowanie HMR.

Przed uruchomieniem lokalnego stosu otwórz **Stacks → Diagnose** lub uruchom `omnitron stack diagnose sample local`. Ta bezinwazyjna inspekcja wskazuje podmiot odpowiedzialny za każdą usługę oraz wymagania wstępne, które można zweryfikować przy zatrzymanych aplikacjach.

Gdy zamierzasz uruchomić stos, wykonaj `omnitron --json stack start sample local`. Sprawdź kod wyjścia, pole `data.outcome` oraz liczniki `data.online` i `data.total`. Częściowe uruchomienie zwraca kod wyjścia 1. Jeśli połączenie zostanie przerwane, sprawdź bieżący stan przed wysłaniem kolejnego żądania uruchomienia.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Otwórz sekcję **Applications** stosu w Console albo sprawdź wiersze **Apps** w statusie CLI. **Process** i **Health** to osobne kolumny: działające procesy mogą mieć nieudane kontrole domenowe. Podsumowanie stanu zdrowia stosu wskazuje ostrzeżenia, awarie oraz brakujące obserwacje; widok szczegółów zachowuje informację o aplikacji i węźle. **Start prerequisites** weryfikuje konfigurację oraz udostępnianie zasobów bez uruchamiania czegokolwiek. Zobacz [odczyty procesów i stanu zdrowia](./diagnostics.md#process-health-and-start-prerequisites).

Samodzielne wdrożenia korzystają ze zwykłego przepływu uruchamiania. W dołączonym klastrze HA operator przywracający wcześniej zatrzymaną instalację może [wznowić jej zweryfikowane wydanie](#resume-installed-applications).

## Potwierdzone zatrzymania stosu {#confirmed-stack-stops}

W Console wybierz **Review stop…** na karcie stosu lub na jego stronie szczegółów. Ten sam wykaz wyłącznie do odczytu jest dostępny dla użytkowników z rolą przeglądającego za pomocą polecenia `omnitron --json stack stop <project> <stack> --dry-run`. Każdy wiersz identyfikuje węzeł, rejestrację środowiska uruchomieniowego, aplikacje oraz kontenery. Niedostępny właściciel lub brakujące powiązanie źródłowe pojawia się wraz z przyczyną i uniemożliwia potwierdzenie. Otwarcie ani zamknięcie podglądu nie zmienia ustawień automatycznego wznawiania i nie tworzy operacji zatrzymania.

Wybierz, czy zatrzymać **aplikacje i infrastrukturę** (domyślnie), czy **tylko aplikacje**, zachowując kontenery stosu. W tym drugim przypadku użyj flagi `--keep-infrastructure` zarówno podczas przeglądu, jak i wykonania:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Operatorzy mogą potwierdzić przejrzany wykaz w Console. Na potrzeby automatyzacji przekaż zwrócony `data.digest` do tego samego polecenia z flagą `--review <digest>`. Lokalni administratorzy przygotowujący przejście na środowisko uruchomieniowe na zimno mogą również przekazać `--for-runtime <artifact>` (zachowując zimną infrastrukturę i utrzymując kopie zapasowe) oraz `--backup-window-minutes <1-60>` (domyślnie `15`). Skrót wiąże zarówno wybrany tryb, jak i wykaz aplikacji oraz zasobów. Zmiana trybu, generacji procesu, alokacji lub listy zasobów wymaga ponownego przeglądu. Niezerowy kod wyjścia i pusty skrót (null) oznaczają, że nie udało się zweryfikować pełnego wpływu operacji. Po niepewnym zerwaniu połączenia sieciowego sprawdź potwierdzony stan za pomocą poleceń `omnitron stack confirm-stop` / `stack confirm-start` (zobacz [CLI](./cli.md#recover-a-lost-reply)).

Polecenie `omnitron stack stop <project> <stack>` przygotowuje plan ze zweryfikowaną własnością na **każdym uczestniczącym węźle przed wysłaniem jakiegokolwiek żądania zatrzymania**. Każdy węzeł zapisuje w swoim prywatnym dzienniku SQLite identyfikator operacji, bieżące generacje aplikacji oraz niezmienne identyfikatory kontenerów Docker. Plany wygasają po dziesięciu minutach przed wykonaniem. Etap przygotowania nie zatrzymuje aplikacji ani nie usuwa kontenerów.

Po dopuszczeniu operacji kontroler trwale wyłącza automatyczne wznawianie stosu. Właściciel procesów zapisuje trwale osobną barierę wykonania (execution fence) przed zakończeniem czegokolwiek. Bariera ta odrzuca również restarty watchera, skalowanie oraz automatyczne uruchomienia naprawcze. Wyraźne nowe uruchomienie stosu może ją usunąć dopiero po potwierdzeniu poprzedniego zatrzymania.

W trybie domyślnym aplikacje są kończone przed swoją infrastrukturą. Uzgadnianie infrastruktury oraz już dopuszczony provisioning są wygaszane (drained) przed łagodnym usunięciem kontenerów. Wolumeny Docker są zachowywane. Niepowodzenie zakończenia procesu uniemożliwia usunięcie infrastruktury na tym węźle.

Z flagą `--keep-infrastructure` kończenie aplikacji i jej bariera wykonania działają tak samo, ale istniejące kontenery, własność infrastruktury oraz wykaz celów zdalnych pozostają nienaruszone. Wybrane wydanie pozostaje bez zmian. Automatyczne wznawianie aplikacji jest wyłączone w obu trybach: zachowanie kontenerów nie włącza ponownie aplikacji po restarcie backendu lub właściciela procesów. Po zakończeniu prac konserwacyjnych użyj jawnego uruchomienia stosu. Zatrzymany stos aplikacji może więc mieć działającą infrastrukturę; diagnozuj `stack runtime` oraz infrastrukturę osobno. Pozostałe stosy oraz połączenia RPC węzłów pozostają dostępne.

Węzeł zwraca trwałe potwierdzenie odbioru dopiero po potwierdzeniu zakończenia procesów, wycofania usług RPC oraz oczekiwanego stanu infrastruktury: braku kontenerów przy pełnym zatrzymaniu albo tych samych zachowanych identyfikatorów kontenerów przy zatrzymaniu samych aplikacji. Zmiana wykazu zachowanych kontenerów pozostawia operację niepotwierdzoną. Ponowienie tego samego identyfikatora operacji uzgadnia jej potwierdzenie; stare potwierdzenie nie może zatwierdzić późniejszej generacji aplikacji. Przekroczenie limitu czasu lub utrata połączenia pozostawia operację **niepotwierdzoną**. Nie oznacza to, że aplikacje zostały zatrzymane, ani nie uruchamia mechanizmu awaryjnego kończącego procesy po samej nazwie aplikacji, porcie czy katalogu.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

Odpowiedź zawiera obiekt `stopOperation`: jego identyfikator, fazę, zatwierdzoną intencję, wyniki dla poszczególnych węzłów oraz przyczyny diagnostyczne. Console korzysta z tego samego utrwalonego stanu, również po przeładowaniu strony lub backendu. Nieudane zatrzymanie zachowuje zasoby potrzebne do uzgodnienia; dokończ je przed rozpoczęciem nowego wdrożenia. Każde zatrzymanie zainicjowane przez użytkownika zapisuje swój sukces lub porażkę w dzienniku audytu.

### Wznawianie zainstalowanych aplikacji {#resume-installed-applications}

Gdy operator potwierdzi podpisane zatrzymanie, wybrany kontroler może wznowić te same zainstalowane aplikacje na ich pierwotnych węzłach. Użyj **Resume installed apps** w Console lub uruchom:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Każdy węzeł musi nadal być powiązany ze stosem źródłowym oraz zachowywać zatrzymane generacje procesów i zweryfikowane artefakty wydania. Zatrzymanie musi identyfikować dokładną operację każdego węzła i nie może usunąć żadnych kontenerów. Zmiana rozmieszczenia, brakująca funkcja właściciela procesów, starsze potwierdzenie bez identyfikatora operacji węzła lub brakująca instalacja uniemożliwia odzyskanie. Przejrzyj nowe zatrzymanie, aby zastąpić starsze potwierdzenie. Użyj wdrożenia, gdy aplikacja wymaga innego wydania lub konfiguracji.

Właściciel procesów wiąże generację aplikacji, konfigurację uruchomienia, manifest, archiwum oraz drzewo instalacji w momencie zweryfikowanego startu. Sama aktualizacja backendu nie może odtworzyć tego dowodu dla starego właściciela procesów. Klasyczne aplikacje Node muszą potwierdzić gotowość przez IPC w ciągu 30 sekund (na przykład `process.send?.("ready")`).

Przygotowanie sprawdza każdy węzeł przed pierwszym uruchomieniem. Każdy właściciel procesów wznawia swoje aplikacje w kolejności zależności. Węzeł potwierdza powodzenie dopiero po zaobserwowaniu wszystkich z nich w stanie online. Wynik identyfikuje operację, poszczególne węzły, zaobserwowane aplikacje, czas oraz przyczynę błędu. Utracone potwierdzenie wyzwala pobranie trwałego dowodu odbioru z węzła. Kontroler wstrzymuje wysyłanie żądań przy pierwszym niepewnym celu. CLI zwraca niezerowy kod wyjścia w przypadku częściowego lub niepotwierdzonego wyniku.

Użyj polecenia stack status, aby sprawdzić utrwalony obiekt `resumeOperation` po rozłączeniu. Obserwacja opisuje stan aplikacji w tamtej chwili. Aby sprawdzić bieżącą kondycję, zbadaj aktywne rozmieszczenia stosu oraz diagnostykę aplikacji. Po częściowym uruchomieniu sprawdź dotknięte węzły, a następnie przejrzyj i dokończ nowe zatrzymanie przed kolejną próbą odzyskania. Odzyskiwanie pozostawia wcześniej wyłączoną politykę automatycznego uruchamiania bez zmian.

### Istniejące alokacje i wdrażanie {#existing-allocations-and-rollout}

Wygenerowane konfiguracje węzłów zawierają pola `managedOrigin: { project, stack }` oraz `infrastructureOwnership: 'controller'`. Stos źródłowy odpowiada za provisioning i migracje; wygenerowana lokalna alokacja korzysta z jawnie rozwiązanych połączeń i uruchamia aplikacje bez tworzenia kolejnego stosu infrastruktury. Zobacz [własność infrastruktury](./infrastructure.md#infrastructure-ownership). Zarówno zdalne zatrzymanie przez kontroler, jak i bezpośrednie zatrzymanie tego wygenerowanego stosu lokalnego używają tego samego protokołu powiązanego ze źródłem, łącznie z jego infrastrukturą. Publikacja zachowuje to powiązanie i odmawia nadpisania alokacji przypisanej do innego stosu. Istniejąca niepowiązana alokacja wymaga jawnej migracji potwierdzonej dowodami; nowy kontroler nigdy nie zgaduje własności na podstawie nazwy projektu. Starsi właściciele procesów oraz węzły nieobsługujące tego protokołu muszą zostać zaktualizowane, zanim potwierdzone zdalne zatrzymanie będzie dostępne. Odbiorca musi jawnie potwierdzić `keepInfrastructure: true` w swoim wykazie/planie oraz potwierdzeniu odbioru dla zatrzymania samych aplikacji. Starszy odbiorca ignorujący to pole zostaje odrzucony już na etapie przygotowania, zanim jakikolwiek węzeł zostanie zatrzymany; kontroler nigdy nie podstawia po cichu pełnego zatrzymania. Jest to warunek wstępny aktywacji, a nie automatyczny tryb zgodności.

Starsza przestrzeń nazw `project/deployed/app` nadal obsługuje jeden stos źródłowy na projekt na pojedynczym węźle. Współbieżne stosy źródłowe na tym samym węźle wymagają kanonicznego modelu alokacji opisanego w [G09](./release-readiness.md); w międzyczasie kolizje są odrzucane. Docelowe lokalizacje wdrożeń są trwale zapisywane przed rozpoczęciem pracy zdalnej. Zatrzymanie łączy ten dziennik z bieżącą deklaracją i zachowuje usunięte lokalizacje docelowe pomiędzy restartami kontrolera; zobowiązania są czyszczone dopiero po otrzymaniu wszystkich potwierdzeń i zgodnej rewizji dziennika. Nawet zmiana deklaracji ze zdalnej na lokalną nie kasuje zobowiązań zdalnych. Wdrożenia wykonane przed powstaniem tego dziennika wymagają zaudytowanego wykazu początkowego; niedostępne źródła historyczne pozostają jawnymi lukami. Wykaz Docker musi być możliwy do odczytania na każdym uczestniczącym węźle; niedostępny demon Docker nie jest interpretowany jako pusty wykaz. Te granice utrzymują otwartą bramkę pełnego cyklu życia do czasu przejścia migracji alokacji oraz akceptacji floty.
