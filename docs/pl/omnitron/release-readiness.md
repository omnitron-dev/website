---
id: "pl/omnitron/release-readiness"
slug: "/pl/docs/omnitron/release-readiness"
title: "Gotowość do wydania"
description: "Uporządkowany plan wdrożenia i akceptacji dla płaszczyzny sterowania, warstwy wykonawczej, bezpieczeństwa, Console oraz integracji pakietów."
locale: "pl"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "05c065ab86797f86"
---

# Gotowość do wydania {#release-readiness}

Ta strona definiuje bramki wdrożeniowe i akceptacyjne. Nie jest to raport
bieżącego statusu wydania. Każda bramka wymaga kodu, testów kontradyktoryjnych,
dokumentacji oraz weryfikacji pakietowej. Aktywacja instalacji wymaga własnego,
przejrzanego rekordu. Śledź etapy **zaimplementowane**, **zweryfikowane**
i **aktywowane** osobno: pomyślny test ze źródeł nie dowodzi, że działająca
flota otrzymała poprawkę. Przy podejmowaniu tych decyzji korzystaj
z poświadczenia kwalifikacji kandydata oraz statusu każdej instalacji.

Zakres obejmuje znane blokery wydania oraz wcześniej zidentyfikowane
ograniczenia produktu. Nie odkładaj po cichu żadnego elementu, przemianowując
go na funkcję z mapy drogowej. Jeśli zależność zewnętrzna uniemożliwia
ukończenie prac, zapisz dokładnie tę zależność i utrzymuj daną możliwość jako
niedostępną lub jawnie ograniczoną, dopóki nie przejdzie kryteriów akceptacji.

## Końcowa kwalifikacja npm {#final-npm-qualification}

Zamroź jeden commit źródłowy i przygotuj jego dokładną partię archiwów.
Sprawdź poświadczenia za pomocą `--status`. Zarezerwuj `--finish` dla
[uprawnionego wydawcy](../community/contributing.md#release-process) w rejestrze
Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

Przygotowanie buduje i pakuje raz, a następnie zachowuje archiwa przed
sprawdzeniem trzech niezależnych konsumentów npm: minimalnego środowiska
uruchomieniowego, wszystkich pakietów publicznych razem oraz samego Lumen.
Każdy z nich weryfikuje tożsamość zainstalowanych archiwów i uruchamia audyt;
konsument Lumen sprawdza również zachowanie SSR, MCP i w przeglądarce.
Plik `release.json` jest zapisywany dopiero po pomyślnym zakończeniu
akceptacji i czyszczenia. Odrzucony konsument może ponowić akceptację wobec
tego samego producenta i tych samych bajtów archiwów; zmienione dane wejściowe
lub uszkodzone archiwa uniemożliwiają ponowne użycie.

`--status` oraz publikacja weryfikują zaakceptowany inwentarz archiwów,
kanoniczne poświadczenia producenta i akceptacji, commit źródłowy, recepturę,
politykę oraz plik blokady zależności. Publikacja nie powtarza budowania,
sprawdzeń konsumentów ani obliczania skrótów drzewa uruchomieniowego. Proces
publikacji może używać innej wersji Node lub innego środowiska niż zapisany
producent. Brakująca akceptacja, niepełne czyszczenie lub zmienione dowody
blokują publikację.

Kwalifikacja środowiska uruchomieniowego to osobna operacja:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Weryfikuje ona zaakceptowane przygotowanie jako pierwszą czystą kompilację,
wykonuje drugą niezależną kompilację i wymaga przejścia CI oraz natywnego
przejścia/wycofania na skonfigurowanych wersjach Node. Porównanie, CI i
kwalifikacja natywna działają równolegle i zachowują własne dowody etapów.
Etap zakończony niepowodzeniem lub niedostępny pozostaje nieudany bądź
niedostępny; akceptacja npm go nie zastępuje. Zarządzane aktualizacje
środowiska uruchomieniowego wymagają tej kwalifikacji. Pełna kwalifikacja
środowiska uruchomieniowego nie jest warunkiem wstępnym publikacji w npm.

Akceptacja środowiska uruchomieniowego obejmuje również kontrakt dopuszczenia
docelowej instalacji:

1. Zdalne dopuszczenie wydania używa zweryfikowanego protokołu rezydującego
   właściciela oraz dokładnego celu Node, którego użyje ta instalacja.
   Zamrożona aplikacja jest właścicielem swojego SDK; zgodność z commitem Git
   właściciela nie stanowi kontraktu kompatybilności. Brakująca tożsamość,
   nieobsługiwany protokół właściciela, niekompletne domknięcie lub inny cel
   muszą odrzucić dostarczenie. Zobacz [dopuszczenie wydania](./releases.md).
2. Sprawdzenia kompilatora i lintera obejmują kod produkcyjny oraz wszystkie
   elementy testowe. Testy serwera Omnitron dziedziczą jego restrykcyjne opcje
   backendowe; testy Console korzystają z własnej konfiguracji przeglądarkowej.
   Oba należą do zwykłego sprawdzenia typów w przestrzeni roboczej.
3. Kwalifikacja natywna dostarcza aplikację zbudowaną z kandydującym SDK
   poprzez poprzedniego właściciela wykonania, weryfikuje jej prywatny graf
   zależności, ponownie wykorzystuje zweryfikowaną instalację i przywraca
   zachowaną aplikację. Sama zgodna wersja kontrolera nie jest dowodem
   kompatybilności aplikacji. Zapisuj akceptację CLI i Console osobno od
   odizolowanych elementów testowych.

Nie używaj ponownie pomyślnego wyniku z wcześniejszego commita jako dowodu dla
wybranego commita. Przygotowanie i publikacja nie aktywują floty. Każda
wymagana przerwa w działaniu na żywo wymaga najpierw jawnego planu przejścia,
weryfikacji i wycofania.

Aby wykonać eksport SDK przez opiekuna, uruchom bramkę powtarzalności
z repozytorium źródłowego:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

To samodzielne polecenie wykonuje zwykłą zamrożoną instalację i pełną
kompilację w dwóch niezależnych kopiach roboczych, a następnie porównuje
zarówno zapieczętowane środowisko uruchomieniowe, jak i każde znormalizowane
archiwum pakietu. Pomyślny wynik zawiera katalog `runtime/`,
`sdk/framework-manifest.json`, archiwa SDK oraz `QUALIFICATION.json`. Traktuj
poświadczenie kwalifikacji jako znacznik ukończenia; niepełny katalog nie jest
zaakceptowanym eksportem. Bez flagi `--revision` wybranym commitem jest `HEAD`.

[Przepływ wydań opiekuna](../community/contributing.md#release-process)
ponownie wykorzystuje zaakceptowane przygotowanie jako pierwszą kompilację
powtarzalności, podczas gdy samodzielne polecenie wykonuje obie od zera.
Eksportuj ze zweryfikowanych archiwów. Czysty status Git nie czyni istniejącego
katalogu kompilacji kanonicznym: publikacja Console zachowuje starsze zasoby
z haszami, aby otwarte karty mogły dalej wczytywać swoje fragmenty.
Te serwowane generacje nie należą do nowego archiwum SDK. Nie zastępuj
zapieczętowanych archiwów przygotowania późniejszym spakowaniem działającej
kopii roboczej.

## Niezmienniki {#invariants}

- Jeden projekt jest właścicielem wielu środowisk/stosów; alokacja identyfikuje
  swój projekt, stos, obciążenie, rewizję oraz inkarnację węzła. Nazwy
  wyświetlane i adresy sieciowe nie ustanawiają własności.
- Kysera odpowiada za prymitywy bazodanowe i mechanizm migracji; Titan
  dostarcza wielokrotnego użytku cykl życia, polityki, kontrakty oraz
  integrację; Omnitron odpowiada za intencje i operacje infrastrukturalne.
  Xec odpowiada za wykonywanie i SSH; Prism dostarcza wielokrotnego użytku
  warstwę interakcji.
- CLI, Console oraz agenty używają tych samych kontraktów serwerowych,
  uprawnień, dziennika operacji i przyczyn diagnostycznych. Klienci nigdy nie
  decydują, czy operacja jest bezpieczna.
- Każda mutacja jest dopuszczana względem bieżących uprawnień i dokładnych
  zasobów. Przekroczenie czasu oznacza nieznany wynik do momentu uzgodnienia,
  a nie sukces ani przyzwolenie na ponowienie.
- Działające aplikacje, przypięte eksperymenty, dane i dowody historyczne
  przetrwają aktualizacje deweloperskie i backendowe. Wymiana właściciela
  procesu wymaga przejrzanego planu przerwy i wycofania. Kompilacje ze źródeł
  używają odizolowanych wyjść.
- Funkcje opcjonalne pozostają niezależnie importowalne. Podstawowy demon nie
  wymaga SDK agenta, edytora przeglądarkowego, konta chmurowego ani usługi
  konsensusu.

## Uporządkowane bramki dostarczania {#ordered-delivery-gates}

| Bramka | Granica implementacyjna i architektoniczna | Dowody akceptacji | Zależy od |
| --- | --- | --- | --- |
| G00 — Stan bazowy | Inwentaryzacja rewizji źródeł, aktywnych artefaktów, właścicieli, identyfikatorów PID i czasów uruchomienia aplikacji, schematu bazy danych, potwierdzeń replikacji oraz przypiętego środowiska eksperymentalnego. Ustanowienie powtarzalnego, odizolowanego środowiska testowego oraz zestawów testowych symulujących awarie. | Inwentaryzacja przed i po, niezmienne artefakty wycofania (rollback), brak podmiany zależności na żywo podczas prac rozwojowych. | — |
| G01 — Władza w klastrze | Usunięcie anonimowych uprawnień do wyboru lidera; powiązanie tożsamości maszyny z dozwolonymi operacjami. Zastąpienie ulotnych założeń dotyczących przywództwa trwałą koordynacją, jawną semantyką błędów i mechanizmami odcinania (fencing). Odrzucanie niebezpiecznej publikacji w sieci z domyślnie zainicjalizowanymi poświadczeniami administratora. Dokładne określenie wymaganej przez klaster dostępności bazy danych i warstwy koordynacji. | Testy sfałszowanej tożsamości, powtórzenia żądania (replay), nieaktualnej epoki, restartu, współbieżnych kontrolerów, podziału sieci (partition), utraty bazy danych oraz opóźnionych odpowiedzi. Przy niepewnym uprawnieniu nie dopuszcza się ani objęcia przywództwa, ani wykonania efektu. | G00 |
| G02 — Cykl życia stosu | Zatrzymanie potwierdzane przez węzeł z dokładnym przypisaniem własności projektu, stosu i alokacji, serializacją oraz trwałą tożsamością operacji. Zachowanie zdalnej obserwacji i infrastruktury przy częściowej awarii. Obsługa ponowień, utraconych odpowiedzi, nieosiągalnych węzłów oraz starszych identyfikatorów wdrożeń bez zatrzymywania innego stosu. | Testy wielowęzłowe z jednym nieosiągalnym węzłem, błędem zatrzymania, nieaktualną inkarnacją, restartem kontrolera i powtórzonym żądaniem. CLI i Console są zgodne co do wyników zatrzymanych, częściowych oraz nieznanych. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` jest właścicielem zweryfikowanej implementacji protokołu wywodzącej się z `ssh2`, jego atrybucji MIT, kontraktów klienta, SFTP oraz dzierżaw połączeń. Xec Core adaptuje ten pakiet do wykonywania poleceń; aplikacje nie dodają kolejnego klienta SSH ani własnej polityki protokołu. Przeprowadzenie audytu defektów z projektu źródłowego (upstream) i własnego forka; weryfikacja zaufania, strumieniowania, PTY i zmiany rozmiaru, przekierowań, anulowania oraz terminów wykonania. Publiczne typy oraz protokół muszą instalować się i działać z tych samych archiwów. | Niezależne zestawy testowe interoperacyjności z OpenSSH; uwierzytelnianie hasłem, kluczem i przez agenta; niezgodność klucza hosta; transfer danych Unicode i binarnych; kanały równoległe; mechanizm przeciwciśnienia (backpressure); przerwany transfer; zwalnianie tuneli; brak wycieków procesów, deskryptorów oraz sekretów. Kontrole granic zależności rozróżniające importy bezpośrednie od wpisów przechodnich w pliku blokady (lockfile). Odtworzenie istotnych zgłoszeń z projektu źródłowego i udokumentowanie środków zaradczych. | G00; G02 przed aktywacją floty |
| G04 — Wspólna polityka dostępu | Kompletne nadania uprawnień w zakresie zasobów, role niestandardowe, jawna odmowa, limity delegowania, unieważnianie sesji i zawieszanie kont we wspólnej warstwie polityki. Rozdzielenie tożsamości ludzkich, usługowych oraz agentowych; uprzywilejowane poświadczenia maszyn nie mogą stać się delegacją użytkownika. Zaprojektowanie MFA i SSO jako opcjonalnych adapterów tożsamości z przetestowaną rejestracją i odzyskiwaniem dostępu. | Jednakowa macierz zezwoleń i odmów przez HTTP, Netron, CLI i Console; izolacja między projektami; unieważnianie w czasie rzeczywistym; testy eskalacji uprawnień i nieaktualnych sesji; testy integracyjne aplikacji. | G01 |
| G05 — Transakcja wydania | Wykrywanie wszystkich obszarów roboczych przeznaczonych do publikacji; walidacja eksportów i kolejności zależności. Zapewnienie, by uruchomienie próbne (dry-run) było wyłącznie do odczytu, tagi wersji wstępnych poprawne, zmiany w gicie odpowiednio ograniczone zakresem, wypychanie tagów precyzyjne, a częściowa publikacja możliwa do wznowienia bez nadpisywania opublikowanych wersji. Naprawa brakujących punktów wejścia publikacji. | Środowisko testowe rejestru oraz zdalne repozytoria git obejmujące przerwaną publikację, istniejącą wersję, rozbieżny tag, nieczyste drzewo robocze, ponowne uruchomienie i wersję wstępną; inwentarz pakietów bez pominięć. Publikacja pozostaje odrębną czynnością operatora. | G00 |
| G06 — Integracja z rejestrem | Wydanie zweryfikowanych artefaktów Xec/Kysera, użycie wersji z rejestru w manifestach Omnitron oraz aplikacji, a także usunięcie ścieżek sąsiednich i nadpisań vendor w czasie wydania. Zachowanie celowych obszarów roboczych dla trybu deweloperskiego jako jawnego trybu pracy. Utrzymanie dostępności migracji poprzez fasadę Omnitron. | Czysta instalacja, budowanie i testy z archiwów tarball przy niedostępnych repozytoriach sąsiednich; zgodność manifestów i plików blokad (lock); weryfikacja domknięcia zależności uruchomieniowych oraz migracji dla każdej aplikacji. | G03, G04, G05 |
| G07 — Wymagane bramki jakości | Naprawa błędów lintera i typów, przestarzałych zestawów testowych oraz poleceń testowych maskujących niepowodzenia. Wymaganie w CI lintera, kompilatora, wartościowych testów jednostkowych, integracyjnych i bezpieczeństwa, weryfikacji eksportów pakietów, dokumentacji oraz czystej instalacji. Izolacja zestawów testowych usług oraz zachowanie pierwotnego błędu podczas sprzątania po teście. | Testy na czerwono powodują niepowodzenie CI; niedostępne wymagane zestawy testowe kończą się czytelnym błędem; wspierana macierz wersji Node i platform przechodzi testy; strona internetowa buduje się z kontrolą odnośników i treści. | G01–G06; rozszerzane o każdą kolejną bramkę |
| G08 — Trwała diagnostyka | Dokończenie potwierdzeń dla logów, metryk i audytu, ograniczonych kolejek, sygnalizacji błędów oraz budżetów zapytań. Zachowanie dokładnych znaczników czasu i granic wpisów wielowierszowych, identyfikatorów deduplikacji oraz jawnych luk historycznych. Dodanie wznawialnych kursorów i adaptera powiadomień Titan z trwałym dostarczaniem, ponowieniami oraz widocznością kolejki niedostarczonych wiadomości (dead-letter). | Testy awarii, przekroczenia limitu czasu, powtórzeń (replay) i obciążenia, uzgadnianie źródeł z bazą danych, ograniczone zużycie pamięci i przestrzeni dyskowej, identyczne kody diagnostyczne w CLI i Console. Wrażliwe operacje mają trwałe dowody audytowe albo są odrzucane. | G01, G02, G04 |
| G09 — Kanoniczna topologia | Uzupełnienie modeli środowisk, alokacji, powiązań zasobów i tras, w tym dla środowisk Docker, bare-metal, wielowęzłowych oraz izolowanych kontraktów usług między projektami. Rozszerzenie istniejącego edytora topologii i modelu odczytu; bez wprowadzania równoległego rejestru projektów. | Przenośna konfiguracja zachowująca spójność przy zapisie i odczycie (round-trip); jednoznaczna własność; krawędzie zależności wynikające z dowodów deklarowanych i obserwowanych; rozróżnianie dowodów nieaktualnych i brakujących; edytor dostępny na wąskich i szerokich ekranach. | G02, G04, G08 |
| G10 — Trwałe operacje i odzyskiwanie | Ponowne wykorzystanie jednego utrwalonego cyklu życia (planowanie, dopuszczenie, wykonanie, weryfikacja) dla wdrożeń, migracji, wymiany oraz skalowania. Dodanie odcinania według inkarnacji węzła (node-incarnation fencing), rezerwacji pojemności, domen awarii, pul rezerwowych, budżetów gotowości oraz kompensacji. Odzyskiwanie stanowe wymaga kontraktu danych i odcinania specyficznego dla danego dostawcy. | Awaria kontrolera na każdym przejściu stanu; zduplikowane dostarczenie; utrata węzła; wyczerpana pojemność; nieaktualny właściciel; bezpieczna bezstanowa wymiana; ćwiczenia odzyskiwania stanowego i wycofywania (rollback) specyficzne dla dostawcy. Brak ślepego powtarzania operacji i automatycznego przełączania danych (failover). | G01, G02, G08, G09 |
| G11 — Automatyzacja Xec | Przechowywanie niezmiennych rewizji wykonywalnych oraz danych wejściowych, eksponowanie walidacji, postępu i wyjścia, a także dodanie trwałego harmonogramowania i dopuszczania webhooków. Rozdzielenie zadań możliwych do ponownego uruchomienia od efektów wymagających uzgadniania (reconciliation). Wykonywanie niezaufanego kodu wykorzystuje rzeczywistą granicę izolacji z budżetami zasobów i sekretów. | Parytet między CLI i Console; odrzucanie naruszeń integralności artefaktów; zachowanie przy anulowaniu i restarcie; deduplikacja wyzwalaczy; granice przed ucieczką z piaskownicy (sandbox); ograniczone wyjście i zużycie zasobów. | G03, G04, G08, G10 |
| G12 — Adaptery agentów | Opcjonalne adaptery SDK dostawców korzystające z tych samych delegowanych tożsamości i zweryfikowanych kontraktów operacji. Obsługa analizy logów, metryk, topologii i alertów przed uprzywilejowanym wykonaniem. Rozwiązywanie uwierzytelniania subskrypcji i API ze wspieranych kontraktów dostawców, bez dziedziczenia tokenów administratora. | Egzekwowanie limitów na poziomie narzędzia, zasobu, czasu i budżetu po stronie serwera; cofnięte uprawnienia zatrzymują kolejne efekty; zatwierdzanie dokładnego planu; odtwarzalny audyt; brak możliwości dowolnego obejścia przez terminal. | G04, G08, G10, G11 |
| G13 — Pliki i terminal | Zachowanie modelu dwu- i wielopanelowego przy jednoczesnym dodaniu wydajnych strumieni transferu Netron, wznawialnego kopiowania między węzłami, kontroli konfliktów i wersji, ograniczonych podglądów oraz bezpiecznej edycji. Pełna informacja zwrotna o cyklu życia SSH oraz jawnie autoryzowane odzyskiwanie i ponowne podłączanie do sesji. | Kopiowanie i edycja na rzeczywistych węzłach ze zmianą uprawnień, anulowaniem, ponownym połączeniem, częściowym transferem i jednoczesną edycją; testy ucieczki ścieżką lub dowiązaniem symbolicznym (symlink); własność i wygasanie sesji; weryfikacja obsługi klawiaturą oraz na ekranach mobilnych. | G03, G04, G08 |
| G14 — Spójność produktu Console | Zastosowanie jednego modelu interakcji Prism w nawigacji, tabelach, filtrach, menu, oknach dialogowych, logach, topologii, metrykach, plikach i SSH. Natychmiastowe potwierdzenie, postęp operacji, ponowienie lub anulowanie oraz błędy z konkretnymi wskazówkami działania współdzielą stan backendu. Ograniczenie zakresu poleceń klawiaturowych bez blokowania fokusu; wyeksponowanie łatwych do odkrycia skrótów. Redukcja początkowych paczek (bundles) według granic możliwości systemu. | Przepływy przeglądarkowe dla ról administratora, operatora, obserwatora i zakresów niestandardowych, obsługa wyłącznie klawiaturą, przywracanie fokusu, etykiety czytników ekranu, wąskie i szerokie widoki, ponowne połączenie oraz powolne lub kończące się błędem operacje; zmierzone budżety rozmiaru paczek oraz renderowania. | G02, G04, G08–G13 |
| G15 — Skoordynowana akceptacja | Zbudowanie zaplombowanych kandydatów wydania, weryfikacja rozszerzenia i wycofania migracji, aktywacja backendu bez zmiany właścicieli aplikacji tam, gdzie to możliwe, a następnie walidacja aplikacji i publicznych interfejsów. Publikacja pełnej dokumentacji pakietów, API i operacji oraz informacji o wydaniu z dokładnym wskazaniem pozostałych ograniczeń. | Pełny zestaw testów czystej instalacji, budowanie strony internetowej, weryfikacja ról, SSH, plików i wdrożeń przez rzeczywiste CLI i Console, stabilne tożsamości aplikacji, uzgadnianie replikacji i potwierdzeń, nienaruszone chronione artefakty eksperymentów. | G00–G14 |

Bramkę G05 można przygotować w czasie, gdy żadne aktywne zmiany uruchomieniowe nie oczekują na realizację. Bramka G07 rośnie wraz z każdą wdrożoną bramką; nie jest odkładana na koniec. Prace postępują poprzez małe, łatwe do przeglądu commity. Wersje pakietów stają się kandydatami do wydania dopiero wtedy, gdy ich kod uruchomieniowy, publiczne typy oraz spakowane artefakty przejdą te same kontrakty. Zgodność SDK wymaga także aktualizacji i wycofania aplikacji za pośrednictwem tego samego rezydującego właściciela, w tym instalacji deweloperskiej, której ścieżka rozruchowa (bootstrap) pozostaje niezmieniona. Możliwość właściciela `applicationRuntimeResolution: 1` należy rejestrować oddzielnie od wersji backendu. Uruchomienie z nowym właścicielem ani importy w świeżej powłoce nie kwalifikują tego przejścia.

## Kontrakt aktywacji i wycofania {#activation-and-rollback-contract}

Każdy rekord aktywacji wskazuje bieżący i kandydujący skrót (digest), procesy objęte zmianą, zmiany konfiguracji i schematu, dokładne polecenia, termin osiągnięcia gotowości, sondy akceptacyjne, warunek wyzwolenia wycofania (rollback) oraz polecenia wycofania. Przed przełączeniem należy wykonać kopie zapasowe i zweryfikować artefakt wycofania przed poproszeniem o wstrzymanie prac. Przekazania wyłącznie warstwy backendu nie należy traktować jako zgody na podmianę właściciela wykonania ani restart aplikacji.

Zgodne, addytywne zmiany schematu pozostają na miejscu podczas wycofywania plików binarnych; destrukcyjne wycofanie schematu wymaga odrębnej decyzji o odzyskiwaniu danych. Zarówno starsze, jak i nowe wspierane pliki binarne należy zweryfikować względem rozszerzonego schematu. W przypadku zdalnych zmian cyklu życia mechanizmy obserwacji i odzyskiwania muszą pozostać dostępne nawet wtedy, gdy węzeł nie może potwierdzić wykonania efektu.

Rekord wydania musi rozróżniać awarie, oczekiwanie na gotowość domeny oraz niedostępność dowodów. Nie wolno mu ogłaszać sukcesu wyłącznie na podstawie zielonego wskaźnika procesu, ukrywać ostrzeżenia poprzez złagodzenie progu ani wnioskować, że nieosiągalny proces się zatrzymał. Istniejące tożsamości eksperymentów oraz luki historyczne pozostają nienaruszone.

### Wdrażanie grupy zmian {#roll-out-a-group-of-changes}

Należy wybrać jeden czysty commit źródłowy dla całej partii zmian i poczekać na zakończenie jego przebiegu w CI. Następnie trzeba zbudować artefakty dla każdego docelowego systemu operacyjnego, architektury oraz środowiska uruchomieniowego Node. Bieżącą rewizję backendu, właściciela procesu oraz Console należy zapisać oddzielnie, wraz z tożsamością i stanem zdrowia aplikacji. Przekazanie backendu może zaktualizować kontroler, podczas gdy istniejący właściciel nadal utrzymuje działanie aplikacji.

W pierwszej kolejności należy zaktualizować jeden węzeł testowy. Przed przejściem do kolejnego węzła trzeba sprawdzić uwierzytelnione RPC, postępujące potwierdzenia replikacji, dostarczenie świeżego rekordu logów oraz stan zdrowia aplikacji względem stanu bazowego. Na kontrolerze serwującym Console należy również zweryfikować wersję opublikowanych zasobów statycznych oraz przetestować zmienione elementy interfejsu użytkownika. Jeśli nowa funkcja wymaga innego właściciela lub restartu Console, przed otwarciem okna zmian trzeba udokumentować objęte procesy, kryteria zatrzymania, artefakt wycofania oraz budżet odzyskiwania. Dla każdego komponentu i węzła należy zapisać ostatnią zaakceptowaną rewizję.

## Kontrakt dokumentacji {#documentation-contract}

Aktualizuj dokumentację warstwy będącej właścicielem rozwiązania wraz z kodem: Xec dla wykonywania,
Kysera dla prymitywów bazodanowych, Titan dla reużywalnej integracji, Omnitron dla
operacji oraz Console, a repozytoria aplikacji dla zachowań specyficznych dla domeny.
Najpierw podaj krótką działającą ścieżkę, a następnie konfigurację, semantykę awarii i odzyskiwania,
uprawnienia oraz przykłady. Publiczna dokumentacja frameworka używa ogólnych projektów
przykładowych; prywatne szczegóły wdrożenia należą do dowodów operatora poza pakietem.

Szczegółowa architektura pozostaje opisana w dokumencie [Odporna płaszczyzna sterowania](./resilient-control-plane.md).
Ten plan określa kolejność dostarczania oraz bramki akceptacyjne, a nie konkurencyjną architekturę.


## Aktualne dowody implementacji {#current-implementation-evidence}

CI porównuje artefakty wydania z dwóch niezależnych pobrań repozytorium (checkoutów). Omnitron 0.4.47
korzysta z opublikowanych kontraktów Xec `^0.13.11` do trwałej inspekcji i kończenia
zasobów wykonawczych, wytwarzania zachowywanych wydań oraz osobnego API `@xec-sh/ssh`
(przy czym `scripts/ci/workspace-build.mjs` weryfikuje grafy zadań Turbo oraz skróty wejściowe,
a Xec waliduje samowystarczalne mapy źródeł wewnątrz spakowanych archiwów wydania).
Zatwierdzony w repozytorium plik blokady (lockfile) zapisuje rozwiązane wersje i sumy integralności.
Przygotowanie wydania sprawdza zarówno deklaracje, jak i zainstalowane wersje przed zmianą
wersji lub budowaniem. Kwalifikacja weryfikuje rzeczywiste archiwa oraz zainstalowany
graf zależności; poświadczenie wcześniejszego wydania nie kwalifikuje zmienionego
kandydata. Ścieżka dostarczania przez npm wygląda następująco:

1. Opublikuj i zweryfikuj pakiety Xec dostarczające te kontrakty.
2. Wygeneruj rzeczywisty plik blokady rejestru i zweryfikuj zamrożoną instalację Omnitron.
   Aliasy źródłowe używane w izolowanych testach nie spełniają wymagań tej bramki.
3. Przygotuj zapieczętowaną partię archiwów Omnitron i zweryfikuj jej dokładnych konsumentów npm.
   Publikuj dopiero po akceptacji, oczyszczeniu środowiska i potwierdzeniu kanonicznych poświadczeń.
4. Zakwalifikuj konsumentów dokumentacji względem opublikowanych wersji Lumen i Prism.

Przed aktualizacją zarządzanego środowiska uruchomieniowego wykonaj osobno niezależne
porównanie budowania, CI oraz natywne przejście i wycofanie (rollback) na wybranych wersjach Node.
Wykorzystuj ponownie dowody wyłącznie przez zweryfikowany kontrakt tożsamości wejść przepisu, a następnie
zastosuj sprawdzony plan przejścia i wycofania instalacji. Kwalifikacja
może przebiegać równolegle z dostarczaniem npm; publikacja nie poświadcza, że zakończyła się pomyślnie.

Są to wymagania dotyczące zależności i akceptacji, a nie stwierdzenie stanu bieżącego, że wybrany
kandydat jest opublikowany, zakwalifikowany do zmian środowiska uruchomieniowego lub aktywny.

Uruchom `pnpm audit --audit-level low`, aby sprawdzić zależności uruchomieniowe i deweloperskie,
oraz `pnpm check:packages`, aby zweryfikować każdy publiczny eksport wewnątrz spakowanych archiwów.
CI oraz przygotowanie wydania dodatkowo instalują rzeczywiste archiwa w niezależnym
konsumencie npm i audytują jego zależności produkcyjne: nadpisania przestrzeni roboczej nie chronią
opublikowanego konsumenta. KB publikuje swoje przetestowane drzewo zależności ekstrakcji za pomocą standardowych
zależności dołączonych (bundled dependencies) npm. Dopuszczanie (admission) na poziomie frameworka sprawdza tożsamość każdego dołączonego pakietu,
pliki oraz zadeklarowane krawędzie zależności, zarówno w instalacji npm, jak i po zmaterializowaniu
przenośnego grafu aplikacji. Niezadeklarowane pakiety dołączone, zmienione pliki, brakujące zależności
oraz dowiązania w archiwach nadal skutkują odmową.
Każde środowisko docelowe nadal wymaga własnej tożsamości uruchomieniowej, dowodów uruchomienia oraz zapisu wdrożenia.

G09 i G14 obejmują sprawdzenie w przeglądarce Chromium produkcyjnego komponentu topologii oraz jego
workera routingu. Uruchom `pnpm --filter @omnitron/console test:browser` po zainstalowaniu
Playwright Chromium. Środowisko testowe sprawdza współdzielone usługi przy szerokościach 320, 768 i 1440 pikseli
CSS. Wszystkie zadeklarowane połączenia muszą się wyrenderować, granice panelu i inspektora muszą się mieścić w widoku, a
pozycje zmienione wskaźnikiem lub klawiaturą muszą przetrwać przeładowanie. Na działającej
instalacji porównaj również liczbę wyrenderowanych połączeń z inwentarzem oraz otwórz
połączenie, aby sprawdzić jego dowody. Zobacz [kontrolki topologii](./console.md#topology).

W przypadku [widoku System](./console.md#system) odczytaj świeżą migawkę na każdym raportującym
węźle, a następnie porównaj jego nazwę hosta i PID demona z tym samym celem wybranym przez
kontroler w CLI i Console. CI sprawdza, czy tożsamość maszyny może raportować swój
własny host i nie może użyć metody przeznaczonej dla użytkownika do przekazania żądania do trzeciego węzła.

Testy akceptacyjne HTTP demona sprawdzają publiczne sondy żywotności (liveness) i gotowości (readiness), błędy uwierzytelniania dla pięciu szczegółowych wywołań Health RPC oraz dostęp do odczytu dla ludzi i maszyn. Testy replikacji używają rzeczywistego węzła równorzędnego TCP wystawiającego niezabezpieczoną skrzynkę nadawczą (outbox) i weryfikują, że kontroler go odrzuca. Potwierdzanie wyłącznie przez maszyny oraz uzgadnianie administracyjne mają osobne testy. Testy odzyskiwania WAL obejmują utracone potwierdzenia, częściowe odpowiedzi, błędy dysku oraz usuwanie elementów po przekroczeniu pojemności.

G05 wykorzystuje operacje wydawnicze Xec do wykrywania przestrzeni roboczych, przygotowywania
niezmiennych archiwów, weryfikacji tagów oraz uzgadniania z rejestrem. CI przećwicza
przerwaną publikację, wznowienie, konfliktujący skrót (digest), kanał RC oraz
niepowiązany tag wobec odizolowanych punktów końcowych Git i npm. Zobacz
[procedurę wydawniczą opiekuna](../community/contributing.md#release-process).

G01 i G02 implementują podpisywane dopuszczanie odbiorców (signed recipient admission) dla zatrzymań zarządzanych stosów oraz odzyskiwania zachowanych wydań aplikacji. PostgreSQL
identyfikuje bieżącego lidera, a SQLite przechowuje najwyższą epokę każdego odbiorcy.
Test przejęcia przekazuje przywództwo po kroku aplikacji i weryfikuje, że
poprzedni kontroler nie może wycofać infrastruktury, nawet po ponownym utworzeniu
odbiorcy. Metody protokołu węzła wymagają tożsamości maszyny. Przekazanie przywództwa
wymaga uprawnień administratora. CLI i Console wyświetlają węzeł, epokę oraz wynik poświadczenia.
Akceptacja odzyskiwania przenosi rzeczywistą dzierżawę PostgreSQL między kolejnymi uruchomieniami aplikacji i sprawdza, czy stary kontroler nie może zlecić kolejnego uruchomienia. Testy właściciela sprawdzają rzeczywiste procesy i dowody wydań. Aktywacja floty oraz akceptacja end-to-end na żywo stanowią osobne bramki. Wcześniejsze alokacje
wymagają jawnych dowodów własności. Prowizjonowanie, routing oraz stanowe odzyskiwanie
nadal wymagają odgrodzenia (fencing) specyficznego dla operacji.

Kandydat Xec 0.13 z bramki G03 przenosi implementację protokołu do `@xec-sh/ssh`.
Jest to utrzymywany przez nas fork wywodzący się z `ssh2`, z zachowaniem oryginalnego przypisania autorstwa MIT;
nie jest to nowo wymyślony protokół SSH. Pakiet odpowiada za uwierzytelnianie,
weryfikację hosta, kanały, SFTP, przekierowanie (forwarding) oraz dzierżawy połączeń. Core odpowiada za
adaptację wykonywania i mapuje zdalne awarie na swój wspólny kontrakt wyników.
Aplikacje korzystające bezpośrednio z SSH importują ten współdzielony pakiet; automatyzacja Omnitron używa
adaptera Core, a jego sterownik terminala korzysta z `SSHClient`.

Polityka zaufania i uwierzytelniania stanowi część tożsamości połączenia. Połączenie z puli
ponownie waliduje zaufanie przed nowym wypożyczeniem; odmowa zaufania blokuje nową
pracę bez cichego zrywania innej aktywnej dzierżawy. Ścisłe sprawdzanie hosta
jest ustawieniem domyślnym. Polecenia, przekierowane nasłuchiwacze oraz transfery zachowują własne
limity żądań i anulowanie. Po wysłaniu polecenia utrata warstwy transportowej
może pozostawić jego wynik nieznany; anulowanie nie jest dowodem na to, że zdalny proces
się zatrzymał i nigdy nie upoważnia do automatycznego ponowienia. Aktywne tunele zachowują swoje dzierżawy
pomimo przekroczenia limitów bezczynności i czasu życia. Standardowe czyszczenie zostaje wznowione po zwolnieniu, a
błędy czyszczenia pozostają widoczne dla właściciela.

Testy z niezależnym węzłem równorzędnym oraz testy zainstalowanych artefaktów tego pakietu obejmują zniekształcone
pakiety, przepełnienie okna odbiorczego, buforowane zapisy podczas zamykania kanału, zagnieżdżone
zapisy ChaCha, obsługę odpowiedzi i zamykania SFTP, uwierzytelnianie, zaufanie klucza hosta
oraz ograniczone czasowo czyszczenie. Powodzenie testów na źródłach stanowi dowód dla tych wejść źródłowych;
nie ustanawia ono akceptacji przyszłych archiwów npm. G03 i G06 wymagają
tych samych testów oraz importów przez publicznych konsumentów wobec wybranego domknięcia pakietów Core/SSH,
bez żadnego siostrzanego aliasu źródłowego dostarczającego brakujący kontrakt. Po
aktywacji zapisz uruchomioną wersję i powtórz sprawdzenia ról, kluczy hosta oraz sesji
za pomocą CLI i Console na węzłach docelowych.
