---
id: "pl/omnitron/release-readiness"
slug: "/pl/docs/omnitron/release-readiness"
title: "Gotowość do wydania"
description: "Uporządkowany plan wdrożenia i akceptacji dla płaszczyzny sterowania, wykonywania, bezpieczeństwa, Console oraz integracji pakietów."
locale: "pl"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "cf9ba43e530767b6"
---

# Gotowość do wydania {#release-readiness}

Ta strona definiuje bramki implementacyjne i akceptacyjne. Nie jest to raport statusu bieżącego wydania. Każda bramka wymaga kodu, testów kontradyktoryjnych, dokumentacji oraz weryfikacji spakietowanej. Aktywacja instalacji wymaga własnego, zweryfikowanego rekordu. Śledź osobno stany **zaimplementowano**, **zweryfikowano** i **aktywowano**: zaliczony test kodu źródłowego nie dowodzi, że działająca flota otrzymała poprawkę. Do podejmowania tych decyzji używaj potwierdzenia kwalifikacji kandydata oraz statusu każdej instalacji.

Zakres obejmuje znane blokery wydania oraz zidentyfikowane wcześniej ograniczenia produktu. Nie odkładaj po cichu żadnego elementu, przemianowując go na funkcję z mapy drogowej. Jeśli zależność zewnętrzna uniemożliwia ukończenie prac, odnotuj dokładną zależność i pozostaw funkcję niedostępną lub jawnie ograniczoną do czasu spełnienia jej kryteriów akceptacji.

## Końcowa kwalifikacja npm {#final-npm-qualification}

Zamróź jeden commit źródłowy i przygotuj jego dokładną partię archiwów. Sprawdź potwierdzenia za pomocą `--status`. Zarezerwuj `--finish` dla [autoryzowanego wydawcy](../community/contributing.md#release-process) w rejestrze Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

Przygotowanie buduje i pakuje jednokrotnie, a następnie zachowuje archiwa przed sprawdzeniem trzech niezależnych konsumentów npm: minimalnego środowiska uruchomieniowego, wszystkich pakietów publicznych razem oraz samego Lumen. Każdy z nich weryfikuje tożsamość zainstalowanych archiwów i uruchamia audyt; konsument Lumen sprawdza dodatkowo zachowanie SSR, MCP oraz przeglądarki. Plik `release.json` jest zapisywany dopiero po pomyślnej akceptacji i oczyszczeniu. Odrzucony konsument może ponowić akceptację wobec tego samego producenta i tych samych bajtów archiwum; zmienione dane wejściowe lub uszkodzone archiwa blokują ponowne użycie.

`--status` i publikacja weryfikują zaakceptowany inwentarz archiwów, kanoniczne potwierdzenia producenta i akceptacji, commit źródłowy, recepturę, politykę oraz plik blokady zależności. Publikacja nie powtarza budowania, sprawdzania konsumentów ani hashowania drzewa środowiska uruchomieniowego. Proces publikacji może używać innej wersji Node lub innego środowiska niż zarejestrowany producent. Brakująca akceptacja, niepełne oczyszczenie lub zmienione dowody blokują publikację.

Kwalifikacja środowiska uruchomieniowego jest osobną operacją:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Weryfikuje ona zaakceptowane przygotowanie jako pierwsze czyste budowanie, wykonuje drugie niezależne budowanie i wymaga przejścia CI oraz natywnego przejścia/wycofania na skonfigurowanych wersjach Node. Porównanie, CI oraz kwalifikacja natywna działają współbieżnie i zachowują własne dowody etapów. Etap zakończony niepowodzeniem lub niedostępny pozostaje niezaliczony lub niedostępny; akceptacja npm go nie zastępuje. Zarządzane aktualizacje środowiska uruchomieniowego wymagają tej kwalifikacji. Pełna kwalifikacja środowiska uruchomieniowego nie jest warunkiem wstępnym publikacji w npm.

Akceptacja środowiska uruchomieniowego obejmuje również kontrakt dopuszczenia instalacji docelowej:

1. Zdalne dopuszczenie wydania korzysta ze zweryfikowanego protokołu właściciela rezydującego oraz dokładnego celu Node, którego użyje dana instalacja. Zamrożona aplikacja jest właścicielem swojego SDK; zgodność z commitem Git właściciela nie stanowi kontraktu kompatybilności. Brakująca tożsamość, nieobsługiwany protokół właściciela, niekompletne domknięcie lub inny cel muszą skutkować odmową dostarczenia. Zobacz [dopuszczenie wydania](./releases.md).
2. Kontrole kompilatora i lintera obejmują kod produkcyjny oraz wszystkie fikstury testowe. Testy serwerowe Omnitron dziedziczą jego ścisłe opcje backendowe; testy Console korzystają z jego konfiguracji przeglądarkowej. Oba należą do standardowego sprawdzania typów w przestrzeni roboczej.
3. Kwalifikacja natywna dostarcza aplikację zbudowaną przy użyciu kandydata SDK za pośrednictwem poprzedniego właściciela wykonania, weryfikuje jej prywatny graf zależności, ponownie wykorzystuje zweryfikowaną instalację i przywraca zachowaną aplikację. Sama zgodna wersja kontrolera nie jest dowodem kompatybilności aplikacji. Rejestruj akceptację CLI i Console oddzielnie od izolowanych fikstur.

Nie używaj ponownie zaliczonego wyniku z wcześniejszego commita jako dowodu dla wybranego commita. Przygotowanie i publikacja nie aktywują floty. Każda wymagana przerwa na działającym środowisku wymaga najpierw jawnego planu przejścia, weryfikacji i wycofania.

Aby wykonać eksport SDK przez opiekuna, uruchom bramkę odtwarzalności z repozytorium źródłowego:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

To samodzielne polecenie uruchamia standardową zamrożoną instalację i pełne budowanie w dwóch niezależnych kopiach roboczych, a następnie porównuje zarówno zapieczętowane środowisko uruchomieniowe, jak i każde znormalizowane archiwum pakietu. Pomyślny wynik zawiera `runtime/`, `sdk/framework-manifest.json`, archiwa SDK oraz `QUALIFICATION.json`. Traktuj potwierdzenie kwalifikacji jako znacznik ukończenia; niepełny katalog nie jest zaakceptowanym eksportem. Bez `--revision` wybranym commitem jest `HEAD`.

[Przepływ wydania opiekuna](../community/contributing.md#release-process) ponownie wykorzystuje zaakceptowane przygotowanie jako pierwsze budowanie odtwarzalności, podczas gdy samodzielne polecenie wykonuje oba od zera. Eksportuj ze zweryfikowanych archiwów. Czysty status Git nie czyni istniejącego katalogu budowania kanonicznym: publikacja Console zachowuje starsze zasoby z hashami, aby otwarte karty mogły nadal ładować swoje fragmenty. Te serwowane generacje nie należą do nowego archiwum SDK. Nie zastępuj zapieczętowanych archiwów przygotowania późniejszym spakowaniem działającej kopii roboczej.

## Niezmienniki {#invariants}

- Jeden projekt jest właścicielem wielu środowisk/stosów; alokacja identyfikuje swój projekt, stos, obciążenie, rewizję i inkarnację węzła. Nazwy wyświetlane i adresy sieciowe nie ustanawiają własności.
- Kysera odpowiada za prymitywy bazodanowe i mechanizm migracji; Titan dostarcza wielokrotnego użytku cykl życia, polityki, kontrakty i integrację; Omnitron odpowiada za intencje infrastrukturalne i operacje. Xec odpowiada za wykonywanie i SSH; Prism dostarcza wielokrotnego użytku interakcje.
- CLI, Console oraz agenty korzystają z tych samych kontraktów serwerowych, uprawnień, dziennika operacji i przyczyn diagnostycznych. Klienci nigdy nie decydują o tym, czy operacja jest bezpieczna.
- Każda mutacja jest dopuszczana względem aktualnego uprawnienia i dokładnych zasobów. Przekroczenie limitu czasu oznacza nieznany wynik do momentu uzgodnienia, a nie sukces ani zgodę na ponowne wykonanie.
- Działające aplikacje, przypięte eksperymenty, dane oraz dowody historyczne przetrwają aktualizacje deweloperskie i backendowe. Wymiana właściciela procesu wymaga zweryfikowanego planu wstrzymania i wycofania. Budowania ze źródeł korzystają z izolowanych wyjść.
- Funkcje opcjonalne pozostają niezależnie importowalne. Podstawowy demon nie wymaga SDK agenta, edytora przeglądarkowego, konta w chmurze ani usługi konsensusu.

## Uporządkowane bramki dostarczania {#ordered-delivery-gates}

| Bramka | Zakres wdrożeniowy i granice architektoniczne | Dowody akceptacyjne | Zależy od |
| --- | --- | --- | --- |
| G00 — Punkt bazowy | Inwentaryzacja rewizji źródeł, aktywnych artefaktów, właścicieli, identyfikatorów PID i czasów uruchomienia aplikacji, schematu bazy danych, potwierdzeń replikacji oraz przypiętego środowiska eksperymentalnego. Utworzenie powtarzalnego, odizolowanego środowiska testowego oraz zestawów testowych symulujących awarie. | Inwentaryzacja przed/po, niezmienne artefakty wycofania (rollback), brak podmiany zależności na żywo podczas prac rozwojowych. | — |
| G01 — Autorytet klastra | Usunięcie anonimowego autorytetu elekcji; powiązanie tożsamości maszyny z dozwolonymi operacjami. Zastąpienie ulotnych założeń dotyczących przywództwa trwałą koordynacją, jawną semantyką awarii oraz mechanizmami fencing. Odrzucanie niebezpiecznej publikacji w sieci z domyślnymi poświadczeniami administratora. Dokładne określenie wymaganego przez klaster poziomu dostępności bazy danych i koordynacji. | Testy sfałszowanej tożsamości, powtórzenia (replay), przestarzałej epoki, restartu, współbieżnych kontrolerów, podziału sieci (partition), utraty bazy danych oraz opóźnionej odpowiedzi. Żadne przywództwo ani efekt nie zostają dopuszczone przy niepewnym autorytecie. | G00 |
| G02 — Cykl życia stosu | Zatrzymanie potwierdzone przez węzeł z dokładnym przypisaniem własności projektu/stosu/alokacji, serializacją oraz trwałą tożsamością operacji. Zachowanie zdalnej obserwacji i infrastruktury przy częściowej awarii. Obsługa ponowień, utraconych odpowiedzi, nieosiągalnych węzłów oraz starszych identyfikatorów wdrożeń bez zatrzymywania innego stosu. | Testy wielowęzłowe z jednym nieosiągalnym węzłem, błędem zatrzymania, przestarzałą inkarnacją, restartem kontrolera i powtórzonym żądaniem. CLI i Konsola są zgodne co do wyników zatrzymanych, częściowych i nieznanych. | G01 |
| G03 — Xec SSH | Pakiet `@xec-sh/ssh` utrzymuje zweryfikowaną implementację protokołu wywodzącą się z `ssh2`, jego atrybucję MIT, kontrakty klienta, SFTP oraz dzierżawy połączeń. Xec Core adaptuje ten pakiet do wykonywania poleceń; aplikacje nie dodają własnych klientów SSH ani polityk protokołu. Przeprowadzenie audytu błędów z repozytorium źródłowego (upstream) i własnego forka; weryfikacja zaufania, strumieniowania, PTY/zmiany rozmiaru, przekierowywania (forwarding), anulowania oraz limitów czasu (deadlines). Publiczne typy i protokół muszą instalować się oraz działać z tych samych archiwów. | Niezależne zestawy testowe interoperacyjności z OpenSSH; uwierzytelnianie hasłem/kluczem/agentem; niezgodność klucza hosta; transfer danych Unicode/binarnych; równoległe kanały; regulacja przepływu (backpressure); przerwany transfer; zwalnianie tuneli; brak wycieków procesów, deskryptorów i sekretów. Kontrole granic zależności odróżniają importy bezpośrednie od wpisów przechodnich w pliku blokady (lockfile). Odtworzenie istotnych zgłoszeń upstream oraz udokumentowanie środków zaradczych. | G00; G02 przed aktywacją floty |
| G04 — Wspólna polityka dostępu | Uzupełnienie wspólnej warstwy polityki o uprawnienia o zakresie zasobów, role niestandardowe, jawną odmowę (explicit deny), limity delegacji, unieważnianie sesji oraz zawieszanie kont. Rozdzielenie tożsamości ludzkich, usługowych i agentowych; uprzywilejowane poświadczenia maszynowe nie mogą przekształcić się w delegację użytkownika. Zaprojektowanie MFA/SSO jako opcjonalnych adapterów tożsamości z przetestowaną rejestracją i odzyskiwaniem dostępu. | Spójna macierz zezwoleń/odmów przez HTTP, Netron, CLI i Konsolę; izolacja między projektami; unieważnianie na żywo; testy eskalacji uprawnień i przestarzałych sesji; testy integracyjne aplikacji. | G01 |
| G05 — Transakcja wydania | Wykrywanie wszystkich obszarów roboczych przeznaczonych do publikacji; walidacja eksportów i kolejności zależności. Zapewnienie trybu dry-run wyłącznie do odczytu, poprawnych tagów wydań wstępnych (prerelease), precyzyjnego zakresu zmian w Git, dokładnego wypychania tagów oraz wznawiania częściowej publikacji bez nadpisywania opublikowanych wersji. Naprawa brakujących punktów wejścia publikacji. | Testowy rejestr (sandbox) i zdalne repozytoria Git obejmujące przerwaną publikację, istniejącą wersję, rozbieżny tag, nieczyste drzewo robocze (dirty tree), ponowne uruchomienie i wydanie wstępne; inwentarz pakietów bez pominięć. Publikacja pozostaje odrębną czynnością operatora. | G00 |
| G06 — Integracja z rejestrem | Wydanie zweryfikowanych artefaktów Xec/Kysera, pobieranie wersji z rejestru w manifestach Omnitron i aplikacji oraz usunięcie ścieżek do sąsiednich katalogów i nadpisań vendorowych z czasu wydania. Zachowanie zamierzonych obszarów roboczych deweloperskich jako jawnego trybu. Utrzymanie dostępności migracji przez fasadę Omnitron. | Czysta instalacja/budowanie/testowanie z paczek tarball przy niedostępnych sąsiednich repozytoriach; zgodność manifestów i plików blokady; weryfikacja domknięcia środowiska uruchomieniowego (runtime closure) oraz migracji dla każdej aplikacji. | G03, G04, G05 |
| G07 — Wymagane bramki jakości | Naprawa błędów lintera/typów, przestarzałych zestawów testowych oraz poleceń testowych maskujących niepowodzenia. Wymaganie w CI lintera, kompilatora, wartościowych testów jednostkowych/integracyjnych/bezpieczeństwa, kontroli eksportów pakietów, dokumentacji oraz czystej instalacji. Izolacja zestawów testowych usług oraz zachowanie pierwotnego błędu podczas czyszczenia. | Niespełnione testy przerywają pipeline CI; brakujące wymagane zestawy testowe zgłaszają wyraźny błąd; macierz obsługiwanych wersji Node i platform przechodzi pomyślnie; witryna buduje się z weryfikacją odnośników i treści. | G01–G06; rozszerzane dla każdej kolejnej bramki |
| G08 — Trwała diagnostyka | Uzupełnienie potwierdzeń logów, metryk i audytu, ograniczonych kolejek, sygnalizacji błędów oraz budżetów zapytań. Zachowanie dokładnych znaczników czasu i granic wpisów wielowierszowych, identyfikatorów deduplikacji oraz jawnych luk historycznych. Dodanie wznawialnych kursorów i adaptera powiadomień Titan z trwałym dostarczaniem, ponowieniami oraz widocznością kolejki martwych wiadomości (dead-letter). | Testy awarii, przekroczenia czasu, odtwarzania (replay) i obciążenia; uzgadnianie źródło-baza danych; ograniczone zużycie pamięci i przestrzeni dyskowej; identyczne kody diagnostyczne w CLI i Konsoli. Operacje wrażliwe posiadają trwały dowód audytowy albo są odrzucane. | G01, G02, G04 |
| G09 — Kanoniczna topologia | Uzupełnienie modeli środowisk, alokacji, powiązań zasobów i tras, w tym kontraktów dla Docker/bare-metal/wielu węzłów oraz odizolowanych usług międzyprojektowych. Rozszerzenie istniejącego edytora topologii i modelu odczytu; brak wprowadzania równoległego rejestru projektów. | Przenośna konfiguracja zachowująca spójność w obie strony (round-trip); jednoznaczna własność; krawędzie zależności wyprowadzane z danych deklarowanych i obserwowanych; rozróżnienie nieaktualnych i brakujących danych; edytor dostępny na wąskich i szerokich ekranach. | G02, G04, G08 |
| G10 — Trwałe operacje i odzyskiwanie | Ponowne wykorzystanie jednego utrwalonego cyklu życia (planowanie/dopuszczenie/wykonanie/weryfikacja) dla wdrożeń, migracji, podmian i skalowania. Dodanie mechanizmu fencing dla inkarnacji węzłów, rezerwacji pojemności, domen awarii, pul rezerwowych, budżetów gotowości oraz kompensacji. Odzyskiwanie stanowe wymaga specyficznego dla dostawcy kontraktu danych i mechanizmu fencing. | Awaria kontrolera na każdym przejściu stanu; zduplikowane dostarczenie; utrata węzła; wyczerpana pojemność; nieaktualny właściciel; bezpieczna podmiana bezstanowa; ćwiczenia odzyskiwania stanowego i wycofania specyficzne dla dostawcy. Brak ślepego powtarzania (blind replay) i automatycznego przełączania danych (data failover). | G01, G02, G08, G09 |
| G11 — Automatyzacja Xec | Przechowywanie niezmiennych rewizji wykonywalnych i danych wejściowych, prezentacja walidacji/postępu/wyjścia oraz dodanie trwałego harmonogramowania i przyjmowania webhooków. Oddzielenie prac nadających się do restartu od efektów wymagających uzgadniania (reconciliation). Wykonywanie niezaufanego kodu korzysta z rzeczywistej granicy izolacji z budżetami zasobów i sekretów. | Parytet CLI i Konsoli; odrzucanie naruszonych artefaktów; zachowanie przy anulowaniu i restarcie; deduplikacja wyzwalaczy; granice ucieczki z piaskownicy (sandbox); ograniczone wyjście i zużycie zasobów. | G03, G04, G08, G10 |
| G12 — Adaptery agentowe | Opcjonalne adaptery SDK dostawców korzystają z tych samych delegowanych tożsamości i zweryfikowanych kontraktów operacji. Wsparcie analizy logów, metryk, topologii i alertów przed uprzywilejowanym wykonaniem. Rozwiązywanie uwierzytelniania subskrypcji/API z obsługiwanych kontraktów dostawców, bez dziedziczenia tokenów administratora. | Egzekwowanie limitów na poziomie narzędzia, zasobu, czasu i budżetu po stronie serwera; cofnięte uprawnienia zatrzymują kolejne efekty; zatwierdzanie dokładnego planu; odtwarzalny audyt; brak obejścia przez dowolny dostęp terminalowy. | G04, G08, G10, G11 |
| G13 — Pliki i terminal | Zachowanie modelu dwu-/wielopanelowego przy jednoczesnym dodaniu wydajnych strumieni transferu Netron, wznawialnego kopiowania między węzłami, kontroli konfliktów i wersji, ograniczonych podglądów oraz bezpiecznej edycji. Pełna informacja zwrotna o cyklu życia SSH oraz jawnie autoryzowane odzyskiwanie i ponowne podłączanie sesji. | Kopiowanie i edycja na rzeczywistych węzłach ze zmianami uprawnień, anulowaniem, ponownym połączeniem, częściowym transferem i równoczesną edycją; testy ucieczki ścieżek i dowiązań symbolicznych (symlink); własność i wygasanie sesji; weryfikacja obsługi klawiaturą i na ekranach mobilnych. | G03, G04, G08 |
| G14 — Spójność produktu w Konsoli | Zastosowanie jednego modelu interakcji Prism dla nawigacji, tabel, filtrów, menu, okien dialogowych, logów, topologii, metryk, plików i SSH. Natychmiastowe potwierdzenie, postęp operacji, ponowienie/anulowanie oraz komunikaty błędów umożliwiające podjęcie działania współdzielą stan backendu. Zakresowe polecenia klawiaturowe bez więzienia fokusu; udostępnienie łatwych do odkrycia skrótów. Zmniejszenie początkowych paczek (bundles) według granic funkcjonalnych. | Przepływy w przeglądarce dla ról administrator/operator/obserwator/zakres niestandardowy, obsługa wyłącznie klawiaturą, przywracanie fokusu, etykiety czytników ekranu, wąskie i szerokie okna przeglądarki, ponowne łączenie oraz powolne lub zawodzące operacje; zmierzone budżety paczek (bundles) i renderowania. | G02, G04, G08–G13 |
| G15 — Skoordynowana akceptacja | Zbudowanie zapieczętowanych kandydatów, weryfikacja ekspansji migracji i wycofania, aktywacja backendu bez zmiany właścicieli aplikacji tam, gdzie to możliwe, a następnie walidacja aplikacji i publicznych interfejsów. Opublikowanie kompletnej dokumentacji pakietów/API/operacji oraz informacji o wydaniu z dokładnym wskazaniem pozostałych ograniczeń. | Pełny zestaw testów czystej instalacji, budowanie witryny, testy ról/SSH/plików/wdrożeń przez rzeczywiste CLI i Konsolę, stabilne tożsamości aplikacji, uzgadnianie replikacji i potwierdzeń, nienaruszone chronione artefakty eksperymentalne. | G00–G14 |

Bramkę G05 można przygotować, gdy nie oczekują żadne aktywne zmiany w środowisku
uruchomieniowym. G07 rozrasta się wraz z każdą wdrożoną bramką i nie jest
odkładana na koniec. Postęp odbywa się poprzez małe, łatwe do przeglądu commity.
Wersje pakietów stają się kandydatami do wydania dopiero wtedy, gdy ich kod
uruchomieniowy, typy publiczne oraz spakowane artefakty przejdą te same kontrakty.
Zgodność SDK wymaga również aktualizacji i wycofania aplikacji przez tego samego
rezydującego właściciela, w tym instalacji deweloperskiej, której ścieżka rozruchowa
(bootstrap) pozostaje niezmieniona. Zdolność właściciela `applicationRuntimeResolution: 1`
należy rejestrować oddzielnie od wersji backendu. Uruchomienie z nowym właścicielem
ani importy w nowej powłoce nie kwalifikują tego przejścia.

## Kontrakt aktywacji i wycofania {#activation-and-rollback-contract}

Każdy wpis aktywacji określa bieżący i kandydujący skrót (digest), procesy objęte
zmianą, zmiany konfiguracji i schematu, dokładne polecenia, termin gotowości,
sondy akceptacyjne, warunek wyzwalający wycofanie oraz polecenia wycofania. Przed
przełączeniem należy wykonać kopie zapasowe i zweryfikować artefakt wycofania
przed poproszeniem o przerwę serwisową. Przekazania samego backendu nie wolno
traktować jako zgody na zastąpienie właściciela wykonania ani restart aplikacji.

Zgodne, addytywne zmiany schematu pozostają na miejscu podczas wycofywania plików
binarnych; destrukcyjne wycofanie schematu wymaga odrębnej decyzji o odzyskaniu
danych. Obsługiwane stare i nowe pliki binarne należy zweryfikować względem
rozszerzonego schematu. W przypadku zdalnych zmian cyklu życia obserwacja i
odzyskiwanie muszą pozostać dostępne nawet wtedy, gdy węzeł nie może potwierdzić
efektu.

Zapis wydania musi rozróżniać awarie, oczekiwanie na gotowość domeny oraz
niedostępne dowody. Nie wolno ogłaszać sukcesu na podstawie zielonego wskaźnika
procesu, ukrywać ostrzeżenia poprzez osłabianie jego progu ani zakładać, że
nieosiągalny proces został zatrzymany. Istniejące tożsamości eksperymentów oraz
luki historyczne pozostają nienaruszone.

### Wdrażanie grupy zmian {#roll-out-a-group-of-changes}

Należy wybrać jeden czysty commit źródłowy dla danej partii zmian i poczekać na
zakończenie jego przebiegu CI. Zbudować paczki dla każdego docelowego systemu
operacyjnego, architektury oraz środowiska uruchomieniowego Node. Zapisać oddzielnie
bieżącą rewizję backendu, właściciela procesu i Konsoli, wraz z tożsamością i
stanem zdrowia aplikacji. Przekazanie backendu może zaktualizować kontroler,
podczas gdy dotychczasowy właściciel nadal utrzymuje działanie aplikacji.

W pierwszej kolejności należy zaktualizować jeden węzeł testowy. Przed przejściem
do kolejnego węzła należy sprawdzić uwierzytelnione wywołania RPC, postępujące
potwierdzenia replikacji, dostarczenie świeżego rekordu logu oraz stan zdrowia
aplikacji względem punktu bazowego. Na kontrolerze serwującym Konsolę należy
również zweryfikować opublikowaną wersję zasobów oraz przetestować zmienione
elementy interfejsu użytkownika. Jeśli nowa funkcja wymaga innego właściciela lub
restartu Konsoli, przed otwarciem takiego okna należy udokumentować objęte
procesy, kryteria zatrzymania, artefakt wycofania oraz budżet odzyskiwania. Dla
każdego komponentu i węzła należy zapisać ostatnią zaakceptowaną rewizję.

## Kontrakt dokumentacji {#documentation-contract}

Aktualizuj dokumentację warstwy będącej właścicielem razem z kodem: Xec dla wykonywania,
Kysera dla prymitywów bazodanowych, Titan dla integracji wielokrotnego użytku, Omnitron dla
operacji i Console, a repozytoria aplikacji dla zachowań specyficznych dla domeny.
Najpierw podaj krótką działającą ścieżkę, następnie konfigurację, semantykę awarii i odzyskiwania,
uprawnienia oraz przykłady. Publiczna dokumentacja frameworka używa ogólnych projektów
przykładowych; szczegóły prywatnych wdrożeń należą do materiałów dowodowych operatora poza pakietem.

Szczegółowa architektura pozostaje opisana w dokumencie [Odporna płaszczyzna sterowania](./resilient-control-plane.md).
Niniejszy plan określa kolejność dostarczania i bramki akceptacji, a nie konkurencyjną architekturę.


## Aktualne dowody implementacji {#current-implementation-evidence}

CI porównuje artefakty wydania z dwóch niezależnych pobrań repozytorium. Omnitron 0.4.13
korzysta z opublikowanych kontraktów Xec 0.13.2 do trwałej inspekcji i kończenia zasobów
wykonawczych, wytwarzania zachowanych wydań oraz z osobnego API `@xec-sh/ssh`.
Zatwierdzony plik lockfile rejestruje rozwiązane wersje i sumy integralności. Przygotowanie
wydania sprawdza zarówno deklaracje, jak i zainstalowane wersje przed zmianą
wersji lub budowaniem. Kwalifikacja sprawdza rzeczywiste archiwa oraz zainstalowany
graf zależności; potwierdzenie z wcześniejszego wydania nie kwalifikuje zmienionego
kandydata. Ścieżka dostarczania do npm przebiega następująco:

1. Opublikuj i zweryfikuj pakiety Xec dostarczające te kontrakty.
2. Wygeneruj rzeczywisty plik lockfile rejestru i zweryfikuj zamrożoną instalację Omnitron.
   Aliasy źródłowe używane w izolowanych testach nie spełniają tej bramki.
3. Przygotuj zapieczętowaną partię archiwów Omnitron i zweryfikuj jej dokładnych konsumentów npm.
   Publikuj dopiero po potwierdzeniu akceptacji, oczyszczenia oraz kanonicznych potwierdzeń.
4. Zakwalifikuj konsumentów dokumentacji względem opublikowanych wersji Lumen i Prism.

Przed aktualizacją zarządzanego środowiska uruchomieniowego wykonaj oddzielnie niezależne
porównanie buildów, CI oraz natywne przejście i wycofanie (rollback) na wybranych wersjach Node.
Ponownie wykorzystuj dowody wyłącznie poprzez zweryfikowany kontrakt tożsamości wejścia przepisu,
a następnie zastosuj przejrzany plan przejścia i wycofania dla danej instalacji. Kwalifikacja
może przebiegać równolegle z dostarczaniem do npm; sama publikacja nie poświadcza jej zaliczenia.

Są to wymagania dotyczące zależności i akceptacji, a nie deklaracja stanu bieżącego, że wybrany
kandydat jest opublikowany, zakwalifikowany do zmian środowiska uruchomieniowego lub aktywny.

Uruchom `pnpm audit --audit-level low`, aby sprawdzić zależności uruchomieniowe i deweloperskie,
oraz `pnpm check:packages`, aby zweryfikować każdy publiczny eksport wewnątrz spakowanych archiwów.
CI i przygotowanie wydania dodatkowo instalują rzeczywiste archiwa w niezależnym konsumencie
npm i audytują jego zależności produkcyjne: nadpisania przestrzeni roboczej (workspace overrides) nie chronią
opublikowanego konsumenta. KB publikuje swoje przetestowane drzewo zależności ekstrakcji za pomocą standardowych
pakowanych zależności npm (bundled dependencies). Dopuszczanie w ramach frameworka sprawdza tożsamość,
pliki oraz zadeklarowane krawędzie zależności każdego dołączonego pakietu, zarówno w instalacji npm, jak i po zmaterializowaniu
przenośnego grafu aplikacji. Niezadeklarowane paczki bundled, zmodyfikowane pliki, brakujące zależności
i dowiązania do archiwów pozostają odrzucane.
Każdy cel nadal wymaga własnej tożsamości środowiska uruchomieniowego, dowodów uruchomienia oraz rekordu wdrożenia.

G09 i G14 obejmują sprawdzenie w przeglądarce Chromium produkcyjnego komponentu topologii oraz jego
workera routingu. Uruchom `pnpm --filter @omnitron/console test:browser` po zainstalowaniu
Playwright Chromium. Zestaw testowy sprawdza współdzielone usługi przy szerokościach 320, 768 i 1440
pikseli CSS. Wszystkie zadeklarowane połączenia muszą się wyrenderować, granice panelu i inspektora muszą się mieścić w widoku,
a pozycje zmienione wskaźnikiem lub klawiaturą muszą przetrwać przeładowanie. Na działającej
instalacji porównaj również liczbę wyrenderowanych połączeń z inwentarzem i otwórz
połączenie, aby sprawdzić jego dowody. Zobacz [kontrolki topologii](./console.md#topology).

W przypadku [widoku System](./console.md#system) odczytaj świeżą migawkę na każdym raportującym
węźle, a następnie porównaj jego nazwę hosta i PID demona z tym samym celem wybranym przez
kontroler w CLI i Console. CI sprawdza, czy tożsamość maszynowa może raportować własnego
hosta i nie może użyć metody przeznaczonej dla użytkownika do przekazania żądania do trzeciego węzła.

Testy akceptacyjne HTTP demona sprawdzają publiczne sondy żywotności i gotowości, błędy uwierzytelniania dla pięciu szczegółowych wywołań Health RPC oraz dostęp do odczytu dla użytkowników i maszyn. Testy replikacji używają rzeczywistego węzła równorzędnego TCP udostępniającego niezabezpieczoną skrzynkę nadawczą (outbox) i weryfikują, że kontroler ją odrzuca. Potwierdzenia wyłącznie dla maszyn oraz uzgadnianie administracyjne mają osobne testy. Testy odzyskiwania WAL obejmują utracone potwierdzenia, częściowe odpowiedzi, błędy dysku oraz usuwanie z powodu przepełnienia pojemności.

G05 wykorzystuje operacje wydawnicze Xec do wykrywania przestrzeni roboczych, przygotowywania niezmiennych
archiwów, weryfikacji tagów oraz uzgadniania z rejestrem. CI przećwicza
przerwanie publikacji, jej wznowienie, konfliktujący skrót (digest), kanał RC oraz
niepowiązany tag wobec izolowanych punktów końcowych Git i npm. Zobacz
[procedurę wydania dla opiekunów](../community/contributing.md#release-process).

G01 i G02 implementują podpisane dopuszczanie odbiorców przy zatrzymywaniu zarządzanych stosów oraz odzyskiwanie zachowanych wydań aplikacji. PostgreSQL
identyfikuje bieżącego lidera, a SQLite przechowuje najwyższą epokę każdego odbiorcy.
Test przejęcia przekazuje przywództwo po kroku aplikacyjnym i weryfikuje, że
poprzedni kontroler nie może wycofać infrastruktury, nawet po ponownym utworzeniu
odbiorcy. Metody protokołu węzła wymagają tożsamości maszynowej. Przekazanie przywództwa
wymaga administratora. CLI i Console wyświetlają węzeł, epokę oraz wynik potwierdzenia.
Akceptacja odzyskiwania przenosi rzeczywistą dzierżawę PostgreSQL między kolejnymi uruchomieniami aplikacji i sprawdza, czy stary kontroler nie może wysłać kolejnego. Testy właściciela sprawdzają rzeczywiste procesy i dowody wydań. Aktywacja floty i akceptacja end-to-end na żywo to osobne bramki. Wcześniejsze alokacje
wymagają jawnych dowodów własności. Prowizjonowanie, routing i stanowe odzyskiwanie
nadal wymagają mechanizmów odgradzania (fencing) specyficznych dla danej operacji.

Kandydat Xec 0.13 dla G03 przenosi implementację protokołu do `@xec-sh/ssh`.
Jest to własnościowy fork wywodzący się z `ssh2`, z zachowaniem oryginalnej atrybucji MIT;
nie jest to nowo wymyślony protokół SSH. Pakiet odpowiada za uwierzytelnianie,
weryfikację hosta, kanały, SFTP, przekierowywanie portów oraz dzierżawy połączeń. Core odpowiada za
adaptację wykonywania i mapuje zdalne awarie na wspólny kontrakt wyników.
Bezpośrednie aplikacje SSH importują ten współdzielony pakiet; automatyzacja Omnitron używa
adaptera Core, a jej sterownik terminala korzysta z `SSHClient`.

Polityka zaufania i uwierzytelniania stanowi część tożsamości połączenia. Połączenie
z puli ponownie weryfikuje zaufanie przed nowym wypożyczeniem; odmowa zaufania blokuje nową
pracę bez cichego zrywania innej aktywnej dzierżawy. Domyślnym trybem jest ścisłe sprawdzanie hosta.
Polecenia, przekierowane nasłuchiwacze i transfery zachowują własne
limity żądań oraz anulowanie. Po wysłaniu polecenia utrata warstwy transportowej
może pozostawić jego wynik nieznanym; anulowanie nie stanowi dowodu na to, że zdalny proces
się zatrzymał, i nigdy nie upoważnia do automatycznego ponowienia. Aktywne tunele utrzymują swoje dzierżawy
mimo upływu limitów bezczynności i czasu życia. Normalne czyszczenie wznawia się po zwolnieniu, a
błędy czyszczenia pozostają widoczne dla właściciela.

Testy pakietu z niezależnym węzłem równorzędnym oraz na zainstalowanych artefaktach obejmują zniekształcone
pakiety, przepełnienie okna odbiorczego, buforowane zapisy podczas zamykania kanału, zagnieżdżone
zapisy ChaCha, obsługę odpowiedzi i zamykania SFTP, uwierzytelnianie, zaufanie do klucza hosta
oraz ograniczone czasowo czyszczenie. Powodzenie testów na kodzie źródłowym stanowi dowód dla tych wejść źródłowych;
nie przesądza o akceptacji przyszłych archiwów npm. G03 i G06 wymagają
tych samych testów oraz importów publicznego konsumenta wobec wybranego domknięcia pakietów Core/SSH,
bez żadnego siostrzanego aliasu źródłowego dostarczającego brakujący kontrakt. Po
aktywacji zapisz uruchomioną wersję i powtórz sprawdzenia roli, klucza hosta oraz sesji
przez CLI i Console na docelowych węzłach.
