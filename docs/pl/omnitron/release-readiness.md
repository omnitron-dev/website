---
id: "pl/omnitron/release-readiness"
slug: "/pl/docs/omnitron/release-readiness"
title: "Gotowość do wydania"
description: "Uporządkowany plan wdrożenia i akceptacji dla płaszczyzny sterowania, wykonywania, bezpieczeństwa, Console oraz integracji pakietów."
locale: "pl"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "22e9a2bc4f33007d"
---

# Gotowość do wydania {#release-readiness}

Ta strona definiuje bramki wdrożeniowe i akceptacyjne. Nie jest to bieżący raport statusu wydania. Każda bramka wymaga kodu, testów odpornościowych, dokumentacji oraz weryfikacji w formie spakietowanej. Aktywacja instalacji wymaga własnego, zweryfikowanego zapisu. Statusy **zaimplementowano**, **zweryfikowano** i **aktywowano** należy śledzić osobno: pomyślny test ze źródeł nie oznacza, że działająca flota otrzymała poprawkę. Przy podejmowaniu tych decyzji należy korzystać z potwierdzenia kwalifikacji kandydata oraz statusu każdej instalacji.

Zakres obejmuje znane blokery wydania oraz wcześniej zidentyfikowane ograniczenia produktu. Nie należy po cichu odkładać żadnego elementu, przemianowując go na funkcję z planu rozwoju (roadmapy). Jeśli zależność zewnętrzna uniemożliwia ukończenie prac, należy odnotować dokładną zależność i utrzymać daną możliwość jako niedostępną lub jawnie ograniczoną do czasu spełnienia kryteriów akceptacji.

## Końcowa kwalifikacja npm {#final-npm-qualification}

Zamroź jeden commit źródłowy i przygotuj jego dokładną partię archiwów. Sprawdź potwierdzenia za pomocą `--status`. Opcję `--finish` zarezerwuj dla [upoważnionego wydawcy](../community/contributing.md#release-process) w rejestrze Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Publiczne transfery GitHub Actions wymuszają jednolity limit `160 MiB` dla natywnego archiwum zarówno na etapie kontroli wstępnej (preflight), jak i wyboru pobierania. Na potrzeby kwalifikacji wydania polecenia `xec update qualify`, `xec update fetch` oraz `xec host-operator` pobierają archiwa `>= 8 MiB` równolegle w zakresach bajtów po `1 MiB` z wykorzystaniem maksymalnie `6` równoczesnych workerów (limit czasu `300 s` na żądanie). W pierwszym przebiegu, gdy `5` (`width - 1`) zakresów ulegnie zawieszeniu i zostanie odroczonych, dyspozytor ponawia te zawieszone zakresy, zanim transfer zdegraduje się do pojedynczego workera serializującego końcówkę; zweryfikowane zakresy pozostają w pamięci, współbieżność zmniejsza się o połowę do minimum `2` przy ponowieniach dla przejściowych błędów `GET failed`, a pojedynczy osamotniony zakres jest dzielony na dwa podzakresy bez ponownego pobierania zweryfikowanych danych. Małe archiwa (`< 8 MiB`) oraz przywracania CI używają jednego ograniczonego żądania GET natywnego pliku ZIP objętego ogólnym limitem czasu transferu oraz 5-minutowym (`300 s`) mechanizmem watchdog wykrywającym brak aktywności (raportując postęp co `16 MiB`, odrzucając niepełne odpowiedzi i ponawiając przez zakresy w ramach tego samego limitu czasu wyłącznie wtedy, gdy błąd wystąpi przed odebraniem jakichkolwiek bajtów po ponownej weryfikacji wyboru artefaktu). Polecenie `xec host-operator` zapisuje postęp transferu na `stderr`, a potwierdzenie JSON pozostawia na `stdout`. Przekaż `--native-archive <file>` do `xec update fetch` lub `xec host-operator`, aby po nieudanym transferze ponownie użyć prywatnego, zweryfikowanego archiwum ZIP (z niezależnym ponownym sprawdzeniem identyfikatora uruchomienia oraz sumy SHA-256). Nieudane zadania CI są zgłaszane jawnie podczas przygotowywania archiwów, a odbiorca weryfikuje pełną sumę SHA-256 pliku ZIP oraz dokładną listę dozwolonych plików przed zapisaniem plików o uprawnieniach `0600` w katalogu przejściowym `0700`.

Etap przygotowania buduje i pakuje jednokrotnie, a następnie zachowuje archiwa przed sprawdzeniem trzech niezależnych konsumentów npm: minimalnego środowiska uruchomieniowego, wszystkich pakietów publicznych razem oraz samego pakietu Lumen. Każdy z nich weryfikuje tożsamość zainstalowanych archiwów i uruchamia audyt; konsument Lumen sprawdza ponadto działanie SSR, MCP i zachowanie w przeglądarce. Plik `release.json` jest zapisywany dopiero po pomyślnym zakończeniu akceptacji i czyszczenia. Odrzucony konsument może ponowić akceptację względem tego samego producenta i tych samych bajtów archiwum; zmienione dane wejściowe lub uszkodzone archiwa uniemożliwiają ponowne użycie.

Flaga `--status` oraz publikacja weryfikują zaakceptowany wykaz archiwów, kanoniczne potwierdzenia producenta i akceptacji, commit źródłowy, recepturę, politykę oraz plik blokady zależności (lockfile). Publikacja nie powtarza budowania, testów konsumentów ani obliczania skrótów drzewa środowiska uruchomieniowego. Proces publikacji może używać innej wersji Node lub innego środowiska niż zarejestrowany producent. Brak akceptacji, niepełne czyszczenie lub zmienione dowody blokują publikację.

Kwalifikacja środowiska uruchomieniowego jest osobną operacją:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Weryfikuje ona zaakceptowane przygotowanie jako pierwszą czystą kompilację, wykonuje drugą niezależną kompilację oraz wymaga przejścia CI i natywnego przełączenia/wycofania (transition/rollback) na skonfigurowanych wersjach Node. Porównanie, CI oraz kwalifikacja natywna działają współbieżnie i zachowują własne dowody etapów. Etap zakończony niepowodzeniem lub niedostępny pozostaje niezaliczony lub niedostępny; akceptacja npm go nie zastępuje. Zarządzane aktualizacje środowiska uruchomieniowego wymagają tej kwalifikacji. Pełna kwalifikacja środowiska uruchomieniowego nie jest warunkiem wstępnym publikacji w npm.

Akceptacja środowiska uruchomieniowego obejmuje również kontrakt dopuszczenia docelowej instalacji:

1. Zdalne dopuszczenie wydania korzysta ze zweryfikowanego protokołu rezydującego
   właściciela oraz dokładnej wersji docelowej Node, której będzie używać dana
   instalacja. Zamrożona aplikacja jest właścicielem swojego SDK; zgodność
   z commitem Git właściciela nie stanowi kontraktu kompatybilności. Brak
   tożsamości, nieobsługiwany protokół właściciela, niekompletne domknięcie lub
   inny cel muszą skutkować odrzuceniem dostarczenia. Zobacz
   [dopuszczenie wydania](./releases.md).
2. Kontrole kompilatora i lintera obejmują kod produkcyjny oraz wszystkie
   testowe dane wzorcowe (fixtures). Testy serwerowe Omnitron dziedziczą jego
   rygorystyczne opcje backendowe; testy Console korzystają z własnej
   konfiguracji przeglądarkowej. Oba zestawy należą do standardowego
   sprawdzania typów w przestrzeni roboczej.
3. Kwalifikacja natywna dostarcza aplikację zbudowaną z użyciem kandydującego
   SDK za pośrednictwem poprzedniego właściciela wykonywania, weryfikuje jej
   prywatny graf zależności, ponownie wykorzystuje zweryfikowaną instalację
   i przywraca zachowaną aplikację. Sama zgodność wersji kontrolera nie jest
   dowodem kompatybilności aplikacji. Akceptację CLI i Console należy
   rejestrować niezależnie od odizolowanych testowych danych wzorcowych.

Nie należy ponownie wykorzystywać pozytywnego wyniku z wcześniejszego commita jako dowodu dla wybranego commita. Przygotowanie i publikacja nie aktywują floty. Każda wymagana przerwa na działającym środowisku wymaga najpierw jawnego planu przejścia, weryfikacji i wycofania.

Aby wykonać eksport SDK przez opiekuna, uruchom bramkę powtarzalności (reproducibility gate) z repozytorium źródeł:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

To samodzielne polecenie wykonuje standardową zamrożoną instalację i pełną kompilację w dwóch niezależnych kopiach roboczych, a następnie porównuje zarówno zapieczętowane środowisko uruchomieniowe, jak i każde znormalizowane archiwum pakietu. Pomyślny wynik zawiera `runtime/`, `sdk/framework-manifest.json`, archiwa SDK oraz `QUALIFICATION.json`. Potwierdzenie kwalifikacji należy traktować jako znacznik ukończenia; niekompletny katalog nie jest zaakceptowanym eksportem. Bez flagi `--revision` wybranym commitem jest `HEAD`.

[Procedura wydawnicza opiekunów](../community/contributing.md#release-process) wykorzystuje zaakceptowane przygotowanie jako pierwszą kompilację powtarzalności, podczas gdy polecenie samodzielne wykonuje obie kompilacje od zera. Eksportuj ze zweryfikowanych archiwów. Czysty status Git nie czyni istniejącego katalogu kompilacji kanonicznym: publikacja Console zachowuje starsze zasoby z hashami w nazwach, aby otwarte karty mogły dalej ładować swoje chunki. Te serwowane generacje nie należą do nowego archiwum SDK. Nie zastępuj zapieczętowanych archiwów przygotowawczych późniejszym spakowaniem kopii roboczej.

## Niezmienniki {#invariants}

- Jeden projekt jest właścicielem wielu środowisk/stosów; alokacja identyfikuje
  swój projekt, stos, obciążenie (workload), rewizję oraz wcielenie węzła
  (node incarnation). Nazwy wyświetlane i adresy sieciowe nie ustanawiają
  własności.
- Kysera odpowiada za prymitywy bazodanowe i mechanizm migracji; Titan dostarcza
  wielokrotnego użytku cykl życia, polityki, kontrakty oraz integrację; Omnitron
  odpowiada za intencje infrastrukturalne i operacje. Xec odpowiada za
  wykonywanie i SSH; Prism dostarcza wielokrotnego użytku warstwę interakcji.
- CLI, Console oraz agenci używają tych samych kontraktów serwerowych,
  uprawnień, dziennika operacji i przyczyn diagnostycznych. Klienci nigdy nie
  decydują o tym, czy operacja jest bezpieczna.
- Każda mutacja jest dopuszczana względem bieżących uprawnień (authority)
  i dokładnych zasobów. Przekroczenie limitu czasu (timeout) oznacza nieznany
  wynik do czasu uzgodnienia stanu (reconciliation), a nie sukces ani zgodę na
  powtórzenie operacji.
- Działające aplikacje, przypięte eksperymenty, dane oraz dowody historyczne
  przetrwają aktualizacje deweloperskie i aktualizacje backendu. Wymiana
  właściciela procesu wymaga zweryfikowanego planu wstrzymania i wycofania.
  Kompilacje ze źródeł korzystają z odizolowanych katalogów wyjściowych.
- Funkcje opcjonalne pozostają niezależnie importowalne. Podstawowy demon nie
  wymaga SDK agenta, edytora przeglądarkowego, konta w chmurze ani usługi
  konsensusu.

## Uporządkowane bramki dostarczania {#ordered-delivery-gates}

| Bramka | Granica implementacyjna i architektoniczna | Dowód akceptacji | Zależy od |
| --- | --- | --- | --- |
| G00 — Linia bazowa | Zinwentaryzuj rewizje źródłowe, aktywne artefakty, właścicieli, PID-y i czasy uruchomienia aplikacji, schemat bazy danych, potwierdzenia replikacji oraz przypięte środowisko eksperymentalne. Ustanów powtarzalne, odizolowane środowisko testowe oraz zestawy testowe dla awarii. | Inwentaryzacja przed i po, niezmienne artefakty wycofania, brak podmiany działających zależności w trakcie prac rozwojowych. | — |
| G01 — Autorytet klastra | Usuń anonimowy autorytet wyboru lidera; powiąż tożsamość maszyny z dozwolonymi operacjami. Zastąp ulotne założenia dotyczące przywództwa trwałą koordynacją, jawną semantyką błędów i mechanizmem fencing. Odrzucaj niebezpieczne publikowanie w sieci z predefiniowanymi poświadczeniami administratora. Określ dokładnie, jakiej dostępności bazy danych i warstwy koordynacji wymaga klaster. | Testy sfałszowanej tożsamości, powtórzeń (replay), przestarzałej epoki, restartu, współbieżnych kontrolerów, podziału sieci, utraty bazy danych oraz opóźnionych odpowiedzi. Przy niepewnym autorytecie nie dopuszcza się przywództwa ani żadnych efektów. | G00 |
| G02 — Cykl życia stosu | Zatrzymanie potwierdzane przez węzeł z dokładną własnością projektu, stosu i alokacji, serializacją oraz trwałą tożsamością operacji. Zachowuj zdalną obserwację i infrastrukturę przy częściowych awariach. Obsługuj ponawiania, utracone odpowiedzi, nieosiągalne węzły i starsze tożsamości wdrożeń bez zatrzymywania innego stosu. | Testy wielowęzłowe z jednym nieosiągalnym węzłem, błędem zatrzymania, przestarzałą inkarnacją, restartem kontrolera oraz powtórzonym żądaniem. CLI i Console są zgodne co do wyników: zatrzymany, częściowy i nieznany. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` jest właścicielem zweryfikowanej implementacji protokołu wywodzącej się z `ssh2`, jego atrybucji MIT, kontraktów klienta, SFTP oraz dzierżaw połączeń. Xec Core adaptuje ten pakiet do wykonywania poleceń; aplikacje nie dodają kolejnego klienta SSH ani własnej polityki protokołu. Przeprowadź audyt błędów upstream i własnego forka; zweryfikuj zaufanie, strumieniowanie, PTY i zmianę rozmiaru, przekierowywanie, anulowanie oraz terminy wykonania (deadlines). Publiczne typy i protokół muszą instalować się i działać z tych samych archiwów. | Niezależne zestawy testowe interoperacyjności z OpenSSH; uwierzytelnianie hasłem, kluczem i agentem; niezgodność klucza hosta; transfer Unicode i binarny; kanały równoległe; regulacja przepływu (backpressure); przerwany transfer; zwalnianie tuneli; brak wycieków procesów, deskryptorów i sekretów. Kontrole granic zależności odróżniają importy bezpośrednie od wpisów przechodnich w pliku lock. Odtwórz istotne zgłoszenia upstream i udokumentuj środki zaradcze. | G00; G02 przed aktywacją floty |
| G04 — Współdzielona polityka dostępu | Uzupełnij uprawnienia w zakresie zasobów, role niestandardowe, jawne odmowy, limity delegacji, unieważnianie sesji oraz zawieszanie kont we współdzielonej warstwie polityk. Rozdziel tożsamości ludzkie, usługowe i agentowe; uprzywilejowane poświadczenia maszyny nie mogą stać się delegacją użytkownika. Zaprojektuj MFA/SSO jako opcjonalne adaptery tożsamości z przetestowaną rejestracją i odzyskiwaniem dostępu. | Ta sama macierz zezwoleń i odmów przez HTTP, Netron, CLI i Console; izolacja między projektami; unieważnianie na żywo; testy eskalacji uprawnień i przestarzałych sesji; testy integracyjne aplikacji. | G01 |
| G05 — Transakcja wydania | Wykrywaj wszystkie publikowalne przestrzenie robocze; waliduj eksporty i kolejność zależności. Uczyń tryb dry-run operacją wyłącznie do odczytu, zadbaj o poprawne tagi wydań wstępnych (prerelease), ograniczony zakres zmian git, dokładne wypychanie tagów oraz możliwość wznowienia częściowej publikacji bez nadpisywania opublikowanych wersji. Napraw brakujące punkty wejścia publikacji. | Piaskownicowy rejestr i zdalne repozytoria git obejmujące przerwaną publikację, istniejącą wersję, rozbieżny tag, brudne drzewo robocze, ponowne uruchomienie oraz prerelease; inwentaryzacja pakietów nie ma żadnych pominięć. Publikacja pozostaje osobnym działaniem operatora. | G00 |
| G06 — Integracja z rejestrem | Wydaj zweryfikowane artefakty Xec/Kysera, używaj wersji z rejestru w manifestach Omnitron i aplikacji oraz usuń ścieżki sąsiednich repozytoriów i nadpisania vendor z czasu wydania. Zachowaj celowe przestrzenie robocze do pracy rozwojowej jako jawny tryb. Utrzymuj dostępność migracji przez fasadę Omnitron. | Czysta instalacja, budowanie i testy z archiwów tarball przy niedostępnych repozytoriach sąsiednich; spójność manifestów i plików lock; kontrole domknięcia runtime i migracji dla każdej aplikacji. | G03, G04, G05 |
| G07 — Wymagane bramki jakości | Napraw błędy lintera i typów, przestarzałe zestawy testowe oraz polecenia testowe, które maskują awarie. Wymagaj w CI lintera, kompilatora, miarodajnych testów jednostkowych, integracyjnych i bezpieczeństwa, eksportów pakietów, dokumentacji oraz kontroli czystej instalacji. Izoluj zestawy testowe usług i zachowuj pierwotny błąd podczas czyszczenia środowiska. | Czerwone testy przerywają CI; niedostępność wymaganych zestawów testowych skutkuje czytelnym błędem; macierz wspieranych wersji Node i platform przechodzi pomyślnie; witryna buduje się wraz z kontrolą linków i treści. | G01–G06; rozszerzaj dla każdej kolejnej bramki |
| G08 — Trwała diagnostyka | Uzupełnij potwierdzenia logów, metryk i audytu, ograniczone kolejki, sygnalizację błędów oraz budżety zapytań. Zachowuj dokładne znaczniki czasu i granice wpisów wieloliniowych, tożsamości deduplikacji oraz jawne luki historyczne. Dodaj wznawialne kursory i adapter powiadomień Titan z trwałą dostawą, ponawianiem i widocznością kolejki martwych listów (dead-letter). | Testy awarii, przekroczenia limitu czasu, powtórzeń i obciążenia, uzgodnienie danych ze źródła do bazy danych, ograniczone zużycie pamięci i przestrzeni dyskowej, identyczne kody diagnostyczne w CLI i Console. Wrażliwe operacje mają trwały dowód audytowy albo są odrzucane. | G01, G02, G04 |
| G09 — Kanoniczna topologia | Uzupełnij modele środowisk, alokacji, powiązań zasobów i tras, w tym kontrakty dla Docker, bare-metal, wielu węzłów oraz odizolowanych usług między projektami. Rozszerz istniejący edytor topologii i model odczytu; nie wprowadzaj równoległego rejestru projektów. | Dwukierunkowa konwersja (round-trip) przenośnej konfiguracji; jednoznaczna własność; krawędzie zależności wynikające z deklarowanych i zaobserwowanych dowodów; rozróżnienie między danymi przestarzałymi a brakującymi; dostępny edytor na wąskich i szerokich ekranach. | G02, G04, G08 |
| G10 — Trwałe operacje i odzyskiwanie | Wykorzystaj jeden utrwalony cykl życia (planowanie, dopuszczenie, wykonanie, weryfikacja) dla wdrożeń, migracji, wymiany i skalowania. Dodaj fencing inkarnacji węzłów, rezerwacje pojemności, domeny awarii, pule rezerwowe, budżety gotowości oraz kompensację. Odzyskiwanie stanowe wymaga kontraktu danych i mechanizmu fencing specyficznego dla dostawcy. | Awaria kontrolera na każdym przejściu stanu; zduplikowane dostarczenie; utrata węzła; wyczerpanie pojemności; przestarzały właściciel; bezpieczna bezstanowa wymiana; ćwiczenia stanowego odzyskiwania i wycofywania specyficzne dla dostawcy. Brak ślepego powtarzania operacji i automatycznego przełączania awaryjnego danych. | G01, G02, G08, G09 |
| G11 — Automatyzacja Xec | Przechowuj niezmienne rewizje wykonywalne i dane wejściowe, udostępniaj walidację, postęp i wyjście oraz dodaj trwałe dopuszczanie harmonogramów i webhooków. Oddziel zadania podatne na restart od efektów wymagających uzgodnienia. Wykonywanie niezaufanego kodu korzysta z rzeczywistej granicy izolacji wraz z budżetami zasobów i sekretów. | Parytet między CLI i Console; odrzucanie manipulacji artefaktami; zachowanie przy anulowaniu i restarcie; deduplikacja wyzwalaczy; granice ucieczki z piaskownicy; ograniczone wyjście i zużycie zasobów. | G03, G04, G08, G10 |
| G12 — Adaptery agentów | Opcjonalne adaptery SDK dostawców korzystają z tych samych delegowanych tożsamości i zweryfikowanych kontraktów operacji. Wspieraj analizę logów, metryk, topologii i alertów przed uprzywilejowanym wykonaniem. Rozwiązuj uwierzytelnianie subskrypcji i API na podstawie wspieranych kontraktów dostawców, bez dziedziczenia tokenów administratora. | Egzekwowanie limitów na poziomie narzędzia, zasobu, czasu i budżetu po stronie serwera; unieważnione uprawnienia zatrzymują kolejne efekty; zatwierdzanie dokładnego planu; powtarzalny audyt; brak dowolnego obejścia przez terminal. | G04, G08, G10, G11 |
| G13 — Pliki i terminal | Zachowaj model dwu- i wielopanelowy, dodając jednocześnie wydajne strumienie transferu Netron, wznawialne kopie między węzłami, kontrolę konfliktów i wersji, ograniczone podglądy oraz bezpieczną edycję. Uzupełnij informację zwrotną o cyklu życia SSH oraz jawnie autoryzowane odzyskiwanie i ponowne podłączanie sesji. | Kopiowanie i edycja na rzeczywistym węźle ze zmianami uprawnień, anulowaniem, ponownym połączeniem, częściowym transferem i współbieżną edycją; testy ucieczki ścieżki lub dowiązań symbolicznych; własność i wygasanie sesji; weryfikacja obsługi klawiaturą oraz na ekranach mobilnych. | G03, G04, G08 |
| G14 — Spójność produktu Console | Zastosuj jeden model interakcji Prism w nawigacji, tabelach, filtrach, menu, oknach dialogowych, logach, topologii, metrykach, plikach i SSH. Natychmiastowe potwierdzenie, postęp operacji, ponowienie lub anulowanie oraz konkretne komunikaty błędów współdzielą stan backendu. Ogranicz zakres poleceń klawiaturowych bez zamykania fokusu w pułapce; ujawnij łatwe do odkrycia skróty. Zmniejsz początkowe paczki (bundles) zgodnie z granicami możliwości. | Przepływy przeglądarkowe dla ról administratora, operatora, obserwatora oraz zakresu niestandardowego, obsługa wyłącznie klawiaturą, przywracanie fokusu, etykiety czytników ekranu, wąskie i szerokie okna przeglądarki, ponowne łączenie oraz wolne lub kończące się błędem operacje; zmierzone budżety paczek i renderowania. | G02, G04, G08–G13 |
| G15 — Skoordynowana akceptacja | Zbuduj zamknięte wydania kandydujące, zweryfikuj rozszerzenie i wycofanie migracji, aktywuj backend bez zmiany właścicieli aplikacji tam, gdzie to możliwe, a następnie zwaliduj aplikacje i publiczne interfejsy. Opublikuj kompletną dokumentację pakietów, API i operacji oraz informacje o wydaniu z precyzyjnie określonymi pozostałymi ograniczeniami. | Pełny zestaw testów czystej instalacji, budowanie witryny, kontrole ról, SSH, plików i wdrożeń przez rzeczywiste CLI i Console, stabilne tożsamości aplikacji, uzgodnienie replikacji i potwierdzeń, nienaruszone chronione artefakty eksperymentów. | G00–G14 |

G05 można przygotować, gdy nie oczekują żadne aktywne zmiany w środowisku uruchomieniowym. G07 rośnie wraz z każdą wdrożoną bramką i nie jest odkładane na koniec. Postęp odbywa się poprzez małe, łatwe do przeglądu commity. Wersje pakietów stają się wydaniami kandydującymi dopiero wtedy, gdy ich środowisko uruchomieniowe, publiczne typy oraz spakowane artefakty przejdą te same kontrakty. Zgodność SDK wymaga również aktualizacji aplikacji i wycofania przez tego samego rezydującego właściciela, w tym w instalacji deweloperskiej, której ścieżka rozruchowa pozostaje niezmieniona. Zarejestruj możliwość właściciela `applicationRuntimeResolution: 1` oddzielnie od wersji backendu. Uruchomienie nowego właściciela oraz importy w nowej powłoce nie kwalifikują tego przejścia.

## Kontrakt aktywacji i wycofywania {#activation-and-rollback-contract}

Każdy rekord aktywacji wskazuje bieżący i kandydujący skrót (digest), procesy objęte zmianą, zmiany konfiguracji i schematu, dokładne polecenia, termin gotowości, sondy akceptacyjne, warunek wycofania oraz polecenia wycofania. Wykonaj kopie zapasowe przed przełączeniem i zweryfikuj artefakt wycofania przed poproszeniem o wstrzymanie. Nie traktuj przekazania samego backendu jako zgody na podmianę właściciela wykonania ani restart aplikacji.

Zgodne addytywne zmiany schematu pozostają na miejscu podczas wycofywania plików binarnych; destrukcyjne wycofanie schematu wymaga osobnej decyzji o odzyskiwaniu danych. Zweryfikuj wspierane stare i nowe pliki binarne względem rozszerzonego schematu. W przypadku zdalnych zmian cyklu życia utrzymuj dostępność obserwacji i odzyskiwania nawet wtedy, gdy węzeł nie może potwierdzić efektu.

Rekord wydania musi rozróżniać awarie, oczekiwanie na gotowość domeny oraz niedostępne dowody. Nie wolno mu ogłaszać sukcesu na podstawie zielonego wskaźnika procesu, ukrywać ostrzeżenia poprzez złagodzenie progu ani zakładać, że nieosiągalny proces się zatrzymał. Istniejące tożsamości eksperymentów oraz luki historyczne pozostają nienaruszone.

### Wdrażanie grupy zmian {#roll-out-a-group-of-changes}

Wybierz jeden czysty commit źródłowy dla całej partii i poczekaj na wykonanie jego przebiegu CI. Zbuduj artefakty dla każdego docelowego systemu operacyjnego, architektury i środowiska uruchomieniowego Node. Zapisz oddzielnie bieżącą rewizję backendu, właściciela procesu oraz Console wraz z tożsamością i kondycją aplikacji. Przekazanie backendu może posunąć kontroler do przodu, podczas gdy dotychczasowy właściciel nadal utrzymuje działanie aplikacji.

Najpierw zaktualizuj jeden węzeł testowy. Przed przejściem do kolejnego węzła sprawdź uwierzytelnione RPC, postępujące potwierdzenia replikacji, dostarczenie świeżego rekordu logu oraz kondycję aplikacji względem linii bazowej. Na kontrolerze serwującym Console zweryfikuj również opublikowaną wersję zasobów oraz przetestuj w praktyce zmienione elementy interfejsu użytkownika. Jeśli nowa funkcja wymaga innego właściciela lub restartu Console, przed otwarciem tego okna serwisowego udokumentuj procesy objęte zmianą, kryteria zatrzymania, artefakt wycofania oraz budżet odzyskiwania. Zapisz ostatnią zaakceptowaną rewizję dla każdego komponentu i węzła.

## Kontrakt dokumentacji {#documentation-contract}

Aktualizuj dokumentację warstwy będącej właścicielem wraz z kodem: Xec dla wykonywania operacji,
Kysera dla prymitywów bazodanowych, Titan dla integracji wielokrotnego użytku, Omnitron dla
operacji i Console, a repozytoria aplikacji dla zachowań specyficznych dla domeny.
Najpierw przedstaw krótką działającą ścieżkę, a następnie konfigurację, semantykę awarii i odzyskiwania,
uprawnienia oraz przykłady. Publiczna dokumentacja frameworka korzysta z ogólnych projektów
przykładowych; prywatne szczegóły wdrożenia należą do dokumentacji dowodowej operatora poza pakietem.

Szczegółowa architektura pozostaje w [Odporna płaszczyzna sterowania](./resilient-control-plane.md).
Niniejszy plan określa kolejność dostarczania oraz bramki akceptacyjne, a nie konkurencyjną architekturę.


## Aktualne dowody implementacyjne {#current-implementation-evidence}

CI porównuje artefakty wydania z dwóch niezależnych pobrań (checkouts). Omnitron 0.4.51
korzysta z opublikowanych kontraktów Xec `^0.13.11` do inspekcji i kończenia trwałych zasobów
wykonawczych, tworzenia zachowywanych wydań oraz osobnego API `@xec-sh/ssh`
(przy czym `scripts/ci/workspace-build.mjs` weryfikuje grafy zadań Turbo i skróty wejść,
`Workspace tests (application-1..3)` dzieli zestaw testów Omnitron na trzy shardy CI
ze 100% weryfikacją pokrycia listy plików Vitest oraz próbą `application-closure.mjs`
na `application-2`, Xec waliduje samodzielne mapy źródeł wewnątrz
spakowanych archiwów wydania, testy CI zamkniętej instalacji pokrywają
`@omnitron-dev/omnitron/storage-bootstrap` i wyłączne odzyskiwanie trwałego dziennika
na Node 24 przez `node test/runtime/storage-bootstrap.js dist "$GITHUB_SHA" --require-journal`,
a testy stronicowania S3 w `titan-storage` odrzucają częściowe odpowiedzi inne niż 200 lub listy z dolnym ograniczeniem
`StartAfter`/`Delimiter` przed rozliczeniem limitu).
Zatwierdzony w repozytorium plik lockfile rejestruje rozwiązane wersje i ich integralność. Przygotowanie
wydania sprawdza zarówno deklaracje, jak i zainstalowane wersje przed zmianą
wersji lub budowaniem. Kwalifikacja weryfikuje rzeczywiste archiwa oraz zainstalowany
graf zależności; potwierdzenie wcześniejszego wydania nie kwalifikuje zmienionego
kandydata. Ścieżka dostarczania przez npm wygląda następująco:

1. Opublikuj i zweryfikuj pakiety Xec dostarczające te kontrakty.
2. Wygeneruj rzeczywisty plik lockfile z rejestru i zweryfikuj zamrożoną instalację Omnitron.
   Aliasy źródłowe używane w izolowanych testach nie spełniają tej bramki.
3. Przygotuj zamkniętą partię archiwów Omnitron i zweryfikuj jej dokładnych konsumentów npm.
   Publikuj dopiero po potwierdzeniu akceptacji, czyszczenia oraz kanonicznych potwierdzeń odbioru.
4. Zakwalifikuj konsumentów dokumentacji względem opublikowanych wersji Lumen i Prism.

Przed aktualizacją zarządzanego środowiska uruchomieniowego należy osobno ukończyć niezależne
porównanie budowania, CI oraz natywne przejście i wycofanie (rollback) na wybranych wersjach Node.
Dowody należy wykorzystywać ponownie wyłącznie poprzez zweryfikowany kontrakt tożsamości wejść przepisu, a następnie
zastosować przejrzany plan przejścia i wycofania danej instalacji. Kwalifikacja
może przebiegać równolegle z dostarczaniem przez npm; sama publikacja nie poświadcza, że zakończyła się pomyślnie.

Są to wymagania dotyczące zależności i akceptacji, a nie twierdzenie o bieżącym stanie, że wybrany
kandydat jest już opublikowany, zakwalifikowany do zmian środowiska uruchomieniowego lub aktywny.

Uruchom `pnpm audit --audit-level low`, aby sprawdzić zależności uruchomieniowe i deweloperskie,
oraz `pnpm check:packages`, aby zweryfikować każdy publiczny eksport wewnątrz spakowanych archiwów.
CI oraz przygotowanie wydania dodatkowo instalują rzeczywiste archiwa w niezależnym
konsumencie npm i przeprowadzają audyt jego zależności produkcyjnych: nadpisania przestrzeni roboczej nie chronią
opublikowanego konsumenta. KB publikuje swoje przetestowane drzewo zależności ekstrakcji za pomocą standardowych
bundled dependencies npm. Dopuszczenie (admission) frameworka sprawdza tożsamość każdego dołączonego pakietu,
pliki oraz zadeklarowane krawędzie zależności, zarówno w instalacji npm, jak i po zmaterializowaniu przenośnego
grafu aplikacji. Niezadeklarowane paczki (bundles), zmienione pliki, brakujące zależności
oraz dowiązania do archiwów pozostają powodem odrzucenia.
Każdy cel nadal wymaga własnej tożsamości środowiska uruchomieniowego, dowodów uruchomienia oraz zapisu wdrożenia.

G09 i G14 obejmują weryfikację w przeglądarce Chromium produkcyjnego komponentu topologii oraz jego
workera trasowania. Uruchom `pnpm --filter @omnitron/console test:browser` po zainstalowaniu
Playwright Chromium. Zestaw testowy sprawdza usługi współdzielone przy szerokościach 320, 768 i 1440 pikseli
CSS. Wszystkie zadeklarowane połączenia muszą się wyrenderować, granice panelu i inspektora muszą się mieścić w widoku, a
pozycje zmienione wskaźnikiem lub klawiaturą muszą przetrwać przeładowanie strony. Na działającej
instalacji porównaj także liczbę wyrenderowanych połączeń z inwentarzem i otwórz
połączenie, aby zbadać jego dowody. Zobacz [sterowanie topologią](./console.md#topology).

W przypadku [widoku System](./console.md#system) odczytaj świeżą migawkę na każdym węźle
raportującym, a następnie porównaj jego nazwę hosta oraz PID demona z tym samym celem wybranym przez
kontroler w CLI i Console. CI sprawdza, czy tożsamość maszyny może raportować własnego
hosta i nie może użyć metody przeznaczonej dla użytkownika do przekazania żądania do trzeciego węzła.

Testy akceptacyjne HTTP demona sprawdzają publiczne punkty liveness i readiness, błędy uwierzytelniania dla pięciu szczegółowych wywołań RPC usługi Health oraz dostęp do odczytu dla użytkowników i maszyn. Testy replikacji wykorzystują rzeczywistego partnera TCP wystawiającego niezabezpieczony outbox i weryfikują, że kontroler go odrzuca. Potwierdzenia wyłącznie maszynowe oraz uzgadnianie administracyjne mają osobne testy. Testy odzyskiwania WAL obejmują utracone potwierdzenia, częściowe odpowiedzi, błędy dysku oraz usuwanie przy przekroczeniu pojemności.

G05 wykorzystuje operacje wydawnicze Xec do wykrywania przestrzeni roboczej, przygotowywania niezmiennych
archiwów, weryfikacji tagów oraz uzgadniania z rejestrem. CI przeprowadza próby
przerwanej publikacji, wznowienia, konfliktu skrótu (digest), kanału RC oraz
niepowiązanego tagu na odizolowanych punktach końcowych Git i npm. Zobacz
[procedurę wydawania dla opiekunów](../community/contributing.md#release-process).

G01 i G02 implementują podpisane dopuszczanie odbiorców (signed recipient admission) dla zarządzanych zatrzymań stosu oraz odzyskiwania zachowywanych wydań aplikacji. PostgreSQL
wskazuje bieżącego lidera, a SQLite przechowuje najwyższą epokę każdego odbiorcy.
Test przejęcia przekazuje przywództwo po kroku aplikacji i weryfikuje, że
poprzedni kontroler nie może wycofać infrastruktury, nawet po ponownym utworzeniu
odbiorcy. Metody protokołu węzła wymagają tożsamości maszyny. Przekazanie przywództwa
wymaga administratora. CLI i Console pokazują węzeł, epokę oraz wynik potwierdzenia odbioru.
Akceptacja odzyskiwania przenosi rzeczywistą dzierżawę PostgreSQL między kolejnymi uruchomieniami aplikacji i sprawdza, czy stary kontroler nie może zlecić kolejnego uruchomienia. Testy właściciela sprawdzają rzeczywiste procesy i dowody wydania. Aktywacja floty oraz akceptacja end-to-end na żywo stanowią osobne bramki. Wcześniejsze alokacje
wymagają jawnego dowodu własności. Prowizjonowanie, trasowanie i stanowe odzyskiwanie
nadal wymagają odgrodzenia (fencing) specyficznego dla danej operacji.

Kandydat Xec 0.13 dla G03 przenosi implementację protokołu do `@xec-sh/ssh`.
Jest to własny fork wywodzący się z `ssh2`, z zachowaniem oryginalnej atrybucji MIT;
nie jest to nowo wymyślony protokół SSH. Pakiet odpowiada za uwierzytelnianie,
weryfikację hosta, kanały, SFTP, przekierowywanie portów oraz dzierżawy połączeń. Core odpowiada
za adaptację wykonywania i mapuje zdalne błędy na swój wspólny kontrakt wyników.
Aplikacje korzystające bezpośrednio z SSH importują pakiet współdzielony; automatyzacja Omnitron używa
adaptera Core, a jej sterownik terminala korzysta z `SSHClient`.

Polityka zaufania i uwierzytelniania stanowi część tożsamości połączenia. Połączenie z puli
ponownie weryfikuje zaufanie przed nowym wypożyczeniem; odmowa zaufania blokuje nowe
zadania bez cichego zrywania innej aktywnej dzierżawy. Domyślnie obowiązuje ścisła weryfikacja hosta.
Polecenia, przekierowane nasłuchy i transfery zachowują własne
limity żądań oraz obsługę anulowania. Po wysłaniu polecenia utrata transportu
może pozostawić jego wynik nieznanym; anulowanie nie jest dowodem na to, że zdalny proces
się zatrzymał, i nigdy nie upoważnia do automatycznego powtórzenia. Aktywne tunele zachowują swoje dzierżawy
mimo upływu limitów bezczynności i czasu życia. Zwykłe sprzątanie zostaje wznowione po zwolnieniu dzierżawy, a
błędy sprzątania pozostają widoczne dla właściciela.

Testy z niezależnym partnerem oraz testy zainstalowanych archiwów tego pakietu obejmują zniekształcone
pakiety, przepełnienie okna odbioru, buforowane zapisy podczas zamykania kanału, zagnieżdżone
zapisy ChaCha, obsługę odpowiedzi i zamykania SFTP, uwierzytelnianie, zaufanie do kluczy hosta
oraz ograniczone czasowo sprzątanie. Sukces testów na kodzie źródłowym stanowi dowód dla tych źródeł wejściowych;
nie ustanawia akceptacji przyszłych archiwów npm. G03 i G06 wymagają
uruchomienia tych samych testów i publicznych importów konsumenckich względem wybranego domknięcia pakietów Core/SSH,
bez sąsiedniego aliasu źródłowego uzupełniającego brakujący kontrakt. Po
aktywacji należy zapisać działającą wersję oraz powtórzyć kontrole ról, kluczy hosta i sesji
przez CLI oraz Console na węzłach docelowych.
