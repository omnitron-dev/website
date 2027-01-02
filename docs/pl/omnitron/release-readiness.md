---
id: "pl/omnitron/release-readiness"
slug: "/pl/docs/omnitron/release-readiness"
title: "Gotowość do wydania"
description: "Uporządkowany plan implementacji i akceptacji dla płaszczyzny sterowania, wykonywania, bezpieczeństwa, Console oraz integracji pakietów."
locale: "pl"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "27e53cd9bdc8cea6"
---

# Gotowość do wydania {#release-readiness}

Ta strona definiuje bramki implementacyjne i akceptacyjne. Nie jest to bieżący raport
o statusie wydania. Każda bramka wymaga kodu, testów kontradyktoryjnych, dokumentacji
oraz weryfikacji w spakowanej postaci. Aktywacja instalacji wymaga własnego, sprawdzonego
zapisu. Śledź osobno etapy **zaimplementowano**, **zweryfikowano** oraz **aktywowano**:
pomyślny test źródeł nie oznacza, że działająca flota otrzymała poprawkę. Do podejmowania
tych decyzji wykorzystuj poświadczenie kwalifikacji kandydata oraz status każdej instalacji.

Zakres obejmuje znane blokery wydania oraz wcześniej zidentyfikowane ograniczenia
produktu. Nie odkładaj po cichu żadnego elementu, przemianowując go na funkcję z mapy
drogowej. Jeśli ukończenie zadania uniemożliwia zależność zewnętrzna, zapisz dokładną
zależność i pozostaw daną funkcję niedostępną lub wyraźnie ograniczoną do czasu
spełnienia jej kryteriów akceptacji.

## Końcowa kwalifikacja npm {#final-npm-qualification}

Zamroź jeden commit źródłowy i przygotuj jego dokładną paczkę archiwów. Sprawdź poświadczenia za pomocą `--status`. Zarezerwuj `--finish` dla [upoważnionego wydawcy](../community/contributing.md#release-process) w rejestrze Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Duże artefakty wydania GitHub Actions (`8–160 MiB` w serwisie `github.com`) są przesyłane
strumieniowo podczas kwalifikacji na systemie Linux za pomocą pojedynczego, ograniczonego
natywnego żądania GET archiwum ZIP, z przełączeniem na zakresy bajtowe `1 MiB` obsługiwane
przez maksymalnie `6` współbieżnych workerów (limit czasu `300 s` na żądanie) wyłącznie
wtedy, gdy GET zawiedzie przed nadejściem pierwszych bajtów. Zweryfikowane zakresy
pozostają w pamięci, współbieżność zmniejsza się o połowę aż do `2` przy ponownych
próbach po przejściowych błędach `GET failed`, a pojedynczy osierocony zakres kończy się
w dwóch podzakresach bez ponownego pobierania zweryfikowanych fragmentów. Przekaż
`--native-archive <file>` do `xec update fetch` lub `xec host-operator`, aby ponownie
użyć prywatnego, zweryfikowanego archiwum ZIP po nieudanym transferze (niezależnie
weryfikując ponownie identyfikator uruchomienia oraz sumę SHA-256). Nieudane zadania CI
są jawnie raportowane podczas przygotowywania archiwów, a odbiorca weryfikuje pełną
sumę SHA-256 archiwum ZIP oraz dokładną planowaną listę dozwolonych plików przed
zapisaniem plików z uprawnieniami `0600` w katalogu przejściowym `0700`.

Przygotowanie buduje i pakuje artefakty jednokrotnie, a następnie zachowuje archiwa przed
sprawdzeniem trzech niezależnych konsumentów npm: minimalnego środowiska uruchomieniowego,
wszystkich pakietów publicznych razem oraz samego pakietu Lumen. Każdy z nich weryfikuje
tożsamość zainstalowanych archiwów i uruchamia audyt; konsument Lumen sprawdza dodatkowo
zachowanie SSR, MCP oraz w przeglądarce. Plik `release.json` jest zapisywany dopiero po
pomyślnej akceptacji i czyszczeniu. Odrzucony konsument może ponowić akceptację wobec tego
samego producenta i tych samych bajtów archiwum; zmienione dane wejściowe lub uszkodzone
archiwa blokują ponowne użycie.

`--status` i publikacja weryfikują zaakceptowany inwentarz archiwów, kanoniczne
poświadczenia producenta i akceptacji, commit źródłowy, recepturę, politykę oraz plik
blokady zależności. Publikacja nie powtarza budowania, testów konsumenckich ani obliczania
skrótów drzewa środowiska uruchomieniowego. Proces publikacji może używać innej wersji
Node lub innego środowiska niż zarejestrowany producent. Brak akceptacji, niepełne
czyszczenie lub zmienione dowody blokują publikację.

Kwalifikacja środowiska uruchomieniowego jest odrębną operacją:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Weryfikuje ona zaakceptowane przygotowanie jako pierwsze czyste budowanie, wykonuje
drugie niezależne budowanie oraz wymaga testów CI i natywnego przejścia/wycofania na
skonfigurowanych wersjach Node. Porównanie, CI oraz kwalifikacja natywna działają
współbieżnie i zachowują własne dowody poszczególnych etapów. Etap zakończony
niepowodzeniem lub niedostępny pozostaje w tym stanie; akceptacja npm go nie zastępuje.
Zarządzane aktualizacje środowiska uruchomieniowego wymagają tej kwalifikacji. Pełna
kwalifikacja środowiska uruchomieniowego nie jest warunkiem wstępnym publikacji w npm.

Akceptacja środowiska uruchomieniowego obejmuje również kontrakt dopuszczenia instalacji docelowej:

1. Zdalne dopuszczenie wydania korzysta ze zweryfikowanego protokołu rezydującego
   właściciela oraz dokładnie tego docelowego środowiska Node, którego będzie używać dana
   instalacja. Zamrożona aplikacja jest właścicielem swojego SDK; zgodność z commitem Git
   właściciela nie stanowi kontraktu kompatybilności. Brak tożsamości, nieobsługiwany
   protokół właściciela, niekompletne domknięcie zależności lub inny cel muszą skutkować
   odrzuceniem dostarczenia. Zobacz [dopuszczenie wydań](./releases.md).
2. Kontrole kompilatora i lintera obejmują kod produkcyjny oraz wszystkie testowe dane
   referencyjne (fixtures). Testy serwerowe Omnitron dziedziczą jego restrykcyjne opcje
   backendu; testy Console korzystają z jego konfiguracji przeglądarkowej. Oba należą do
   standardowego sprawdzania typów w przestrzeni roboczej.
3. Kwalifikacja natywna dostarcza aplikację zbudowaną z kandydującym SDK za pośrednictwem
   poprzedniego właściciela wykonania, weryfikuje jej prywatny graf zależności, ponownie
   wykorzystuje zweryfikowaną instalację i przywraca zachowaną aplikację. Sama zgodność
   wersji kontrolera nie dowodzi kompatybilności aplikacji. Akceptację CLI oraz Console
   należy rejestrować oddzielnie od izolowanych zestawów testowych.

Nie używaj ponownie pozytywnego wyniku z wcześniejszego commita jako dowodu dla
wybranego commita. Przygotowanie i publikacja nie aktywują floty. Każda wymagana przerwa
w działaniu na produkcji musi być poprzedzona jawnym planem przejścia, weryfikacji i
wycofania.

Aby wykonać eksport SDK przez opiekuna projektu, uruchom bramkę odtwarzalności z poziomu repozytorium źródłowego:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

To samodzielne polecenie wykonuje standardową zamrożoną instalację oraz pełne budowanie w
dwóch niezależnych kopiach roboczych, a następnie porównuje zarówno zapieczętowane
środowisko uruchomieniowe, jak i każde znormalizowane archiwum pakietu. Poprawny wynik
zawiera `runtime/`, `sdk/framework-manifest.json`, archiwa SDK oraz `QUALIFICATION.json`.
Traktuj poświadczenie kwalifikacji jako znacznik ukończenia; niekompletny katalog nie
stanowi zaakceptowanego eksportu. Bez opcji `--revision` wybranym commitem jest `HEAD`.

[Przepływ wydania opiekuna](../community/contributing.md#release-process) ponownie
wykorzystuje zaakceptowane przygotowanie jako pierwsze budowanie odtwarzalności, podczas
gdy samodzielne polecenie wykonuje oba od zera. Eksportuj ze zweryfikowanych archiwów.
Czysty status Git nie czyni istniejącego katalogu budowania kanonicznym: publikacja Console
zachowuje starsze zasoby z hashami, aby otwarte karty mogły nadal wczytywać swoje
fragmenty kodu. Te serwowane generacje nie należą do nowego archiwum SDK. Nie zastępuj
zapieczętowanych archiwów przygotowawczych późniejszym spakowaniem kopii roboczej.

## Niezmienniki {#invariants}

- Jeden projekt jest właścicielem wielu środowisk/stosów; alokacja identyfikuje swój
  projekt, stos, obciążenie, rewizję oraz inkarnację węzła. Nazwy wyświetlane i adresy
  sieciowe nie ustanawiają własności.
- Kysera odpowiada za prymitywy bazodanowe i mechanizmy migracji; Titan dostarcza
  reużywalny cykl życia, polityki, kontrakty i integrację; Omnitron odpowiada za intencję
  infrastrukturalną i operacje. Xec odpowiada za wykonywanie i SSH; Prism odpowiada za
  reużywalną interakcję.
- CLI, Console i agenci korzystają z tych samych kontraktów serwerowych, uprawnień,
  dziennika operacji oraz powodów diagnostycznych. Klienci nigdy nie decydują o tym, czy
  operacja jest bezpieczna.
- Każda mutacja jest dopuszczana względem bieżących uprawnień i dokładnych zasobów.
  Przekroczenie limitu czasu oznacza nieznany wynik do momentu uzgodnienia stanu, a nie
  sukces ani zgodę na ponowienie.
- Działające aplikacje, przypięte eksperymenty, dane oraz dowody historyczne przetrwają
  aktualizacje deweloperskie i aktualizacje backendu. Zastąpienie właściciela procesu
  wymaga sprawdzonego planu wstrzymania i wycofania. Budowania ze źródeł korzystają z
  izolowanych katalogów wyjściowych.
- Funkcje opcjonalne pozostają niezależnie importowalne. Podstawowy demon nie wymaga SDK
  agenta, edytora przeglądarkowego, konta w chmurze ani usługi konsensusu.

## Uporządkowane bramki dostarczania {#ordered-delivery-gates}

| Bramka | Granica implementacyjna i architektoniczna | Dowód akceptacji | Zależy od |
| --- | --- | --- | --- |
| G00 — Punkt bazowy | Inwentaryzacja rewizji źródeł, aktywnych artefaktów, właścicieli, identyfikatorów PID / czasów uruchomienia aplikacji, schematu bazy danych, potwierdzeń replikacji oraz przypiętego środowiska eksperymentalnego. Ustanowienie powtarzalnego, odizolowanego środowiska testowego oraz zestawów testowych symulujących awarie. | Inwentaryzacja przed i po, niezmienne artefakty wycofania (rollback), brak podmiany zależności na żywo podczas prac rozwojowych. | — |
| G01 — Autorytet klastra | Usunięcie anonimowego autorytetu elekcji; powiązanie tożsamości maszyny z dozwolonymi operacjami. Zastąpienie ulotnych założeń dotyczących przywództwa trwałą koordynacją, jawną semantyką błędów i mechanizmem fencing. Odrzucanie niebezpiecznej publikacji w sieci przy użyciu wstępnie zaszytych poświadczeń administratora. Dokładne określenie, jakiej dostępności bazy danych i koordynacji wymaga klaster. | Testy sfałszowanej tożsamości, powtórzenia (replay), nieaktualnej epoki, restartu, współbieżnych kontrolerów, podziału sieci, utraty bazy danych oraz opóźnionych odpowiedzi. Przy niepewnym autorytecie nie dopuszcza się przywództwa ani wykonania efektów. | G00 |
| G02 — Cykl życia stosu | Zatrzymanie potwierdzone przez węzeł z dokładnym przypisaniem własności projektu, stosu i alokacji, serializacją oraz trwałą tożsamością operacji. Zachowanie zdalnej obserwacji i infrastruktury przy częściowej awarii. Obsługa ponowień, utraconych odpowiedzi, nieosiągalnych węzłów oraz starszych tożsamości wdrożeń bez zatrzymywania innego stosu. | Testy wielowęzłowe z jednym nieosiągalnym węzłem, błędem zatrzymania, nieaktualną inkarnacją, restartem kontrolera i powtórzonym żądaniem. CLI i Console są zgodne co do wyników: zatrzymany, częściowy i nieznany. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` jest właścicielem zweryfikowanej implementacji protokołu wywodzącej się z `ssh2`, jej atrybucji MIT, kontraktów klienta, SFTP oraz dzierżaw połączeń. Xec Core adaptuje ten pakiet do wykonywania poleceń; aplikacje nie dodają kolejnego klienta SSH ani własnej polityki protokołu. Przeprowadzenie audytu błędów upstream oraz utrzymywanego forka; weryfikacja zaufania, strumieniowania, PTY/zmiany rozmiaru, przekierowań, anulowania i terminów (deadlines). Typy publiczne oraz protokół muszą instalować się i działać z tych samych archiwów. | Niezależne zestawy testowe interoperacyjności z OpenSSH; uwierzytelnianie hasłem, kluczem i agentem; niezgodność klucza hosta; transfer Unicode/binarny; równoległe kanały; przeciwciśnienie (backpressure); przerwany transfer; zwalnianie tuneli; brak wycieków procesów, deskryptorów i sekretów. Kontrole granic zależności odróżniają importy bezpośrednie od wpisów przechodnich w pliku lock. Reprodukcja istotnych zgłoszeń upstream i udokumentowanie środków zaradczych. | G00; G02 przed aktywacją floty |
| G04 — Współdzielona polityka dostępu | Dopełnienie uprawnień w zakresie zasobów, niestandardowych ról, jawnego zakazu (explicit deny), pułapów delegacji, unieważniania sesji oraz zawieszania kont we współdzielonej warstwie polityk. Rozdzielenie tożsamości ludzkich, usługowych i agentowych; uprzywilejowane poświadczenia maszynowe nie mogą stać się delegacją użytkownika. Zaprojektowanie MFA/SSO jako opcjonalnych adapterów tożsamości z przetestowaną rejestracją i odzyskiwaniem dostępu. | Jednakowa macierz zezwoleń i zakazów przez HTTP, Netron, CLI i Console; izolacja między projektami; unieważnianie na żywo; testy eskalacji uprawnień i nieaktualnych sesji; testy integracyjne aplikacji. | G01 |
| G05 — Transakcja wydania | Wykrywanie wszystkich obszarów roboczych (workspaces) przeznaczonych do publikacji; walidacja eksportów i kolejności zależności. Zapewnienie, aby dry-run działał w trybie tylko do odczytu, tagi prerelease były poprawne, zmiany git odpowiednio ograniczone, wypychanie tagów dokładne, a częściowa publikacja możliwa do wznowienia bez nadpisywania opublikowanych wersji. Naprawa brakujących punktów wejścia publikacji. | Testowe repozytorium rejestru (sandbox) i zdalne repozytoria git obejmujące przerwaną publikację, istniejącą wersję, rozbieżny tag, nieczyste drzewo robocze (dirty tree), ponowne uruchomienie i prerelease; inwentarz pakietów bez pominięć. Publikacja pozostaje odrębną czynnością operatora. | G00 |
| G06 — Integracja z rejestrem | Wydanie zweryfikowanych artefaktów Xec/Kysera, użycie wersji z rejestru w manifestach Omnitron oraz aplikacji, a także usunięcie ścieżek sąsiednich (sibling paths) i nadpisań vendorowych z czasu wydania. Zachowanie celowych obszarów roboczych deweloperskich jako jawnego trybu. Utrzymanie dostępności migracji poprzez fasadę Omnitron. | Czysta instalacja, budowanie i testy z archiwów tarball przy niedostępnych repozytoriach sąsiednich; zgodność manifestów i plików lock; weryfikacja domknięcia środowiska uruchomieniowego oraz migracji dla każdej aplikacji. | G03, G04, G05 |
| G07 — Wymagane bramki jakości | Naprawa błędów lintera i typów, przestarzałych zestawów testowych (fixtures) oraz poleceń testowych maskujących awarie. Wymaganie w CI lintera, kompilatora, wartościowych testów jednostkowych/integracyjnych/bezpieczeństwa, weryfikacji eksportów pakietów, dokumentacji oraz czystej instalacji. Izolacja zestawów testowych usług i zachowanie pierwotnego błędu podczas sprzątania po teście. | Czerwone testy powodują błąd CI; brakujące wymagane zestawy testowe kończą się czytelnym błędem; wspierana macierz wersji Node i platform przechodzi testy; strona WWW buduje się wraz z weryfikacją linków i treści. | G01–G06; rozszerzane dla każdej kolejnej bramki |
| G08 — Trwała diagnostyka | Dopełnienie potwierdzeń logów, metryk i audytu, ograniczonych kolejek, sygnalizacji błędów oraz budżetów zapytań. Zachowanie dokładnych znaczników czasu i granic wpisów wielowierszowych, tożsamości deduplikacji oraz jawnych luk historycznych. Dodanie wznawialnych kursorów i adaptera powiadomień Titan z trwałą dostawą, ponowieniami oraz widocznością dead-letter. | Testy awarii, przekroczeń limitu czasu, powtórzeń i obciążenia, uzgadnianie źródła z bazą danych, ograniczone zużycie pamięci i przestrzeni dyskowej, identyczne kody diagnostyczne w CLI i Console. Wrażliwe operacje mają trwały dowód audytowy albo są odrzucane. | G01, G02, G04 |
| G09 — Kanoniczna topologia | Dopełnienie modeli środowisk, alokacji, powiązań zasobów i tras, w tym dla środowisk Docker, bare-metal, wielowęzłowych oraz izolowanych kontraktów usług między projektami. Rozszerzenie istniejącego edytora topologii i modelu odczytu; bez wprowadzania równoległego rejestru projektów. | Przenośna konfiguracja zachowująca spójność w obie strony (round-trip); jednoznaczna własność; krawędzie zależności wynikające z zadeklarowanych i zaobserwowanych dowodów; rozróżnienie nieaktualnych i brakujących dowodów; dostępny edytor zarówno na wąskich, jak i szerokich ekranach. | G02, G04, G08 |
| G10 — Trwałe operacje i odzyskiwanie | Ponowne użycie jednego utrwalonego cyklu życia (plan/dopuszczenie/wykonanie/weryfikacja) dla wdrażania, migracji, podmiany i skalowania. Dodanie mechanizmu fencing opartego na inkarnacji węzła, rezerwacji zasobów, domen awarii, pul rezerwowych, budżetów gotowości oraz kompensacji. Odzyskiwanie stanowe wymaga specyficznego dla dostawcy kontraktu danych oraz mechanizmu fencing. | Awaria kontrolera na każdym przejściu stanu; zduplikowane dostarczenie; utrata węzła; wyczerpana pojemność; nieaktualny właściciel; bezpieczna bezstanowa podmiana; ćwiczenia ze stanowego odzyskiwania i wycofywania specyficznego dla dostawcy. Brak ślepego powtarzania operacji (replay) oraz automatycznego przełączania danych (failover). | G01, G02, G08, G09 |
| G11 — Automatyzacja Xec | Przechowywanie niezmiennych rewizji wykonywalnych i danych wejściowych, uwidacznianie walidacji/postępu/wyjścia oraz dodanie trwałego harmonogramowania i dopuszczania webhooków. Oddzielenie prac nadających się do restartu od efektów wymagających uzgodnienia (reconciliation). Wykonywanie niezaufanego kodu wykorzystuje rzeczywistą granicę izolacji z budżetami zasobów i sekretów. | Zgodność możliwości CLI i Console; odrzucanie naruszeń integralności artefaktów; zachowanie przy anulowaniu i restarcie; deduplikacja wyzwalaczy; granice ucieczki z piaskownicy (sandbox); ograniczone wyjście i zużycie zasobów. | G03, G04, G08, G10 |
| G12 — Adaptery agentów | Opcjonalne adaptery SDK dostawców korzystają z tych samych delegowanych tożsamości i zweryfikowanych kontraktów operacji. Obsługa analizy logów, metryk, topologii i alertów przed uprzywilejowanym wykonaniem. Rozwiązywanie uwierzytelniania subskrypcji i API na podstawie wspieranych kontraktów dostawców, bez dziedziczenia tokenów administratora. | Egzekwowanie limitów na narzędzie, zasób, czas i budżet po stronie serwera; unieważnione uprawnienia zatrzymują kolejne efekty; zatwierdzanie dokładnego planu; odtwarzalny audyt; brak możliwości obejścia przez dowolny dostęp do terminala. | G04, G08, G10, G11 |
| G13 — Pliki i terminal | Zachowanie modelu dwu- i wielopanelowego przy jednoczesnym dodaniu wydajnych strumieni transferu Netron, wznawialnego kopiowania między węzłami, sprawdzania konfliktów/wersji, ograniczonych podglądów oraz bezpiecznej edycji. Pełna informacja zwrotna o cyklu życia SSH oraz jawnie autoryzowane odzyskiwanie i ponowne podłączanie sesji. | Kopiowanie i edycja na rzeczywistym węźle ze zmianami uprawnień, anulowaniem, ponownym łączeniem, częściowym transferem i równoległą edycją; testy ucieczki przez ścieżki i dowiązania symboliczne; własność i wygasanie sesji; weryfikacja obsługi klawiaturą oraz na ekranach mobilnych. | G03, G04, G08 |
| G14 — Spójność produktu Console | Zastosowanie jednego modelu interakcji Prism w nawigacji, tabelach, filtrach, menu, oknach dialogowych, logach, topologii, metrykach, plikach i SSH. Natychmiastowe potwierdzenie, postęp operacji, ponawianie/anulowanie oraz komunikaty błędów umożliwiające podjęcie działania współdzielą stan backendu. Ograniczenie zakresu poleceń klawiaturowych bez zamykania fokusu (focus trapping); udostępnienie łatwych do odkrycia skrótów. Zmniejszenie początkowych pakietów (bundles) wzdłuż granic możliwości. | Przepływy w przeglądarce dla ról administratora, operatora, obserwatora oraz zakresu niestandardowego, obsługa wyłącznie klawiaturą, przywracanie fokusu, etykiety czytników ekranu, wąskie i szerokie widoki, ponowne łączenie oraz powolne/kończące się błędem operacje; zmierzone budżety paczek i renderowania. | G02, G04, G08–G13 |
| G15 — Skoordynowana akceptacja | Zbudowanie zamkniętych kandydatów (sealed candidates), weryfikacja rozszerzania i wycofywania migracji, aktywacja backendu bez zmiany właścicieli aplikacji tam, gdzie to możliwe, a następnie walidacja aplikacji i publicznych interfejsów. Publikacja kompletnej dokumentacji pakietów, API i operacji oraz informacji o wydaniu z dokładnym określeniem pozostałych granic. | Pełny zestaw testów czystej instalacji, budowanie strony WWW, weryfikacja ról/SSH/plików/wdrożeń przez rzeczywiste CLI i Console, stabilne tożsamości aplikacji, uzgadnianie replikacji i potwierdzeń oraz nienaruszone chronione artefakty eksperymentów. | G00–G14 |

G05 można przygotować, gdy nie oczekują żadne aktywne zmiany w środowisku uruchomieniowym. G07 rośnie wraz z każdą wdrożoną bramką; nie jest odkładana na koniec. Postęp następuje poprzez małe, możliwe do przeglądu commity. Wersje pakietów stają się kandydatami do wydania dopiero wtedy, gdy ich środowisko uruchomieniowe, typy publiczne oraz spakowane artefakty przejdą te same kontrakty. Zgodność SDK wymaga również aktualizacji i wycofania aplikacji przez tego samego rezydującego właściciela, w tym w instalacji deweloperskiej, której ścieżka startowa pozostaje niezmieniona. Możliwość właściciela `applicationRuntimeResolution: 1` należy rejestrować oddzielnie od wersji backendu. Uruchomienie nowego właściciela oraz importy w nowej powłoce nie kwalifikują tego przejścia.

## Kontrakt aktywacji i wycofania {#activation-and-rollback-contract}

Każdy wpis aktywacji wskazuje bieżący i kandydacki skrót (digest), procesy objęte zmianą, zmiany konfiguracji i schematu, dokładne polecenia, termin gotowości, sondy akceptacyjne, warunek wycofania oraz polecenia wycofania. Przed przełączeniem należy wykonać kopie zapasowe i zweryfikować artefakt wycofania przed poproszeniem o przerwę w pracy. Przekazania samego backendu nie wolno traktować jako zgody na podmianę właściciela wykonania ani na restart aplikacji.

Zgodne, addytywne zmiany schematu pozostają na miejscu podczas wycofywania plików binarnych; destrukcyjne wycofanie schematu wymaga odrębnej decyzji o odzyskiwaniu danych. Wspierane stare i nowe pliki binarne należy zweryfikować względem rozszerzonego schematu. W przypadku zdalnych zmian cyklu życia obserwacja i odzyskiwanie muszą pozostać dostępne nawet wtedy, gdy węzeł nie może potwierdzić efektu.

Rekord wydania musi rozróżniać awarie, oczekiwanie na gotowość domeny oraz niedostępność dowodów. Nie może ogłaszać sukcesu na podstawie zielonego wskaźnika procesu, ukrywać ostrzeżenia poprzez osłabienie jego progu ani zakładać, że nieosiągalny proces został zatrzymany. Istniejące tożsamości eksperymentów oraz luki historyczne pozostają nienaruszone.

### Wdrażanie grupy zmian {#roll-out-a-group-of-changes}

Wybierz jeden czysty commit źródłowy dla paczki zmian i poczekaj na zakończenie jego przebiegu CI. Zbuduj artefakty dla każdego docelowego systemu operacyjnego, architektury i środowiska uruchomieniowego Node. Zapisz oddzielnie bieżącą rewizję backendu, właściciela procesu oraz Console wraz z tożsamością i stanem zdrowia aplikacji. Przekazanie backendu może posunąć kontroler naprzód, podczas gdy dotychczasowy właściciel nadal utrzymuje działające aplikacje.

Najpierw zaktualizuj jeden węzeł testowy. Przed przejściem do kolejnego węzła sprawdź uwierzytelnione wywołania RPC, postępujące potwierdzenia replikacji, dostarczenie świeżego rekordu logu oraz stan zdrowia aplikacji względem punktu bazowego. Na kontrolerze serwującym Console zweryfikuj również wersję opublikowanych zasobów i przetestuj zmieniony interfejs użytkownika. Jeśli nowa funkcja wymaga innego właściciela lub restartu Console, przed otwarciem tego okna udokumentuj objęte procesy, kryteria zatrzymania, artefakt wycofania oraz budżet odzyskiwania. Zapisz ostatnią zaakceptowaną rewizję dla każdego komponentu i węzła.

## Kontrakt dokumentacji {#documentation-contract}

Aktualizuj dokumentację warstwy będącej właścicielem razem z kodem: Xec dla wykonywania,
Kysera dla prymitywów bazodanowych, Titan dla integracji wielokrotnego użytku, Omnitron dla
operacji i Console, a repozytoria aplikacji dla zachowania specyficznego dla domeny.
Najpierw podaj krótką działającą ścieżkę, a następnie konfigurację, semantykę błędów i odzyskiwania,
uprawnienia oraz przykłady. Publiczna dokumentacja frameworka korzysta z ogólnych projektów
przykładowych; szczegóły prywatnych wdrożeń należą do dowodów operatorskich poza pakietem.

Szczegółowa architektura pozostaje w dokumencie [Odporna płaszczyzna sterowania](./resilient-control-plane.md).
Ten plan dostarcza kolejność dostarczania i bramki akceptacyjne, a nie konkurencyjną architekturę.


## Dowody z bieżącej implementacji {#current-implementation-evidence}

CI porównuje artefakty wydania z dwóch niezależnych pobrań (checkoutów). Omnitron 0.4.49
korzysta z opublikowanych kontraktów Xec `^0.13.11` do trwałej inspekcji zasobów wykonawczych
i ich kończenia, produkcji zachowanych wydań oraz osobnego API `@xec-sh/ssh`
(przy czym `scripts/ci/workspace-build.mjs` weryfikuje grafy zadań Turbo i hasze wejść,
Xec waliduje samowystarczalne mapy źródeł wewnątrz spakowanych archiwów wydań,
pokrycie CI dla izolowanych instalacji weryfikuje `@omnitron-dev/omnitron/storage-bootstrap`
oraz podłączanie po utracie dzierżawy za pomocą `node test/runtime/storage-bootstrap.js dist`, a
testy paginacji S3 w `titan-storage` odrzucają częściowe odpowiedzi inne niż 200 lub listy z dolnym ograniczeniem
`StartAfter`/`Delimiter` przed rozliczeniem limitów).
Zatwierdzony plik blokady (lockfile) rejestruje rozwiązane wersje i sumy integralności. Przygotowanie
wydania sprawdza zarówno deklaracje, jak i zainstalowane wersje przed zmianą wersji lub
budowaniem. Kwalifikacja sprawdza rzeczywiste archiwa oraz zainstalowany graf
zależności; potwierdzenie wcześniejszego wydania nie kwalifikuje zmienionego kandydata.
Ścieżka dostarczania przez npm wygląda następująco:

1. Opublikuj i zweryfikuj pakiety Xec, które dostarczają te kontrakty.
2. Wygeneruj rzeczywisty plik blokady rejestru i zweryfikuj zamrożoną instalację Omnitron.
   Aliasy źródeł używane w izolowanych testach nie spełniają tej bramki.
3. Przygotuj zapieczętowaną partię archiwów Omnitron i zweryfikuj jej dokładnych konsumentów npm.
   Publikuj dopiero po potwierdzeniu akceptacji, czyszczenia oraz kanonicznych potwierdzeń.
4. Przeprowadź kwalifikację konsumentów dokumentacji względem opublikowanych wersji Lumen i Prism.

Przed aktualizacją zarządzanego środowiska uruchomieniowego należy osobno ukończyć niezależne
porównanie budowania, CI oraz natywne przejście/wycofanie na wybranych wersjach Node.
Wykorzystuj dowody ponownie wyłącznie poprzez zweryfikowany kontrakt tożsamości wejść przepisu,
a następnie zastosuj przejrzany plan przejścia i wycofania instalacji. Kwalifikacja może
działać równolegle z dostarczaniem przez npm; sama publikacja nie poświadcza, że zakończyła się sukcesem.

Są to wymagania dotyczące zależności i akceptacji, a nie twierdzenie na temat stanu bieżącego,
że wybrany kandydat jest opublikowany, zakwalifikowany do zmian środowiska uruchomieniowego lub aktywny.

Uruchom `pnpm audit --audit-level low`, aby sprawdzić zależności uruchomieniowe i deweloperskie,
oraz `pnpm check:packages`, aby zweryfikować każdy publiczny eksport wewnątrz spakowanych archiwów.
CI oraz przygotowanie wydania dodatkowo instalują rzeczywiste archiwa u niezależnego konsumenta
npm i przeprowadzają audyt jego zależności produkcyjnych: nadpisania w przestrzeni roboczej (workspace overrides)
nie chronią opublikowanego konsumenta. KB publikuje swoje przetestowane drzewo zależności ekstrakcji
przy użyciu standardowych zależności powiązanych (bundled dependencies) npm. Dopuszczenie w frameworku
sprawdza tożsamość każdego dołączonego pakietu, pliki oraz zadeklarowane krawędzie zależności —
zarówno w instalacji npm, jak i po zmaterializowaniu przenośnego grafu aplikacji. Niezadeklarowane paczki,
zmodyfikowane pliki, brakujące zależności i dowiązania w archiwach pozostają podstawą do odrzucenia.
Każdy cel nadal wymaga własnej tożsamości środowiska uruchomieniowego, dowodów uruchomienia i rekordu wdrożenia.

G09 i G14 obejmują sprawdzenie w przeglądarce Chromium produkcyjnego komponentu topologii oraz jego
workera routingu. Uruchom `pnpm --filter @omnitron/console test:browser` po zainstalowaniu
Playwright Chromium. Zestaw testowy sprawdza usługi współdzielone przy szerokościach 320, 768 i 1440
pikseli CSS. Wszystkie zadeklarowane połączenia muszą się wyrenderować, granice panelu i inspektora muszą
się mieścić, a pozycje zmienione wskaźnikiem lub klawiaturą muszą przetrwać przeładowanie. Na działającej
instalacji porównaj także liczbę wyrenderowanych połączeń z inwentarzem oraz otwórz połączenie,
aby sprawdzić jego dowody. Zobacz [elementy sterujące topologii](./console.md#topology).

Dla [widoku System](./console.md#system) odczytaj świeżą migawkę na każdym raportującym węźle,
a następnie porównaj jego nazwę hosta i PID demona z tym samym celem wybranym przez
kontroler w CLI i Console. CI sprawdza, czy tożsamość maszynowa może raportować własnego hosta
oraz czy nie może użyć metody przeznaczonej dla użytkownika do przekazania żądania do trzeciego węzła.

Testy akceptacyjne HTTP demona sprawdzają publiczne punkty żywotności (liveness) i gotowości (readiness), błędy uwierzytelniania dla pięciu szczegółowych wywołań RPC Health oraz dostęp do odczytu dla ludzi i maszyn. Testy replikacji używają rzeczywistego peera TCP wystawiającego niezabezpieczoną skrzynkę nadawczą (outbox) i weryfikują, że kontroler ją odrzuca. Potwierdzenia tylko dla maszyn oraz uzgadnianie administracyjne mają osobne testy. Testy odzyskiwania WAL obejmują utracone potwierdzenia, częściowe odpowiedzi, błędy dysku oraz usuwanie po przekroczeniu pojemności.

G05 wykorzystuje operacje wydania Xec do odkrywania przestrzeni roboczej, przygotowania niezmiennych archiwów,
weryfikacji tagów oraz uzgadniania rejestru. CI przećwicza przerwane publikowanie,
wznowienie, kolidujący skrót (digest), kanał RC oraz niepowiązany tag względem izolowanych
punktów końcowych Git i npm. Zobacz [procedurę wydania dla opiekunów](../community/contributing.md#release-process).

G01 i G02 implementują podpisane dopuszczanie odbiorców dla zatrzymywania zarządzanych stosów oraz odzyskiwania zachowanych wydań aplikacji. PostgreSQL
identyfikuje bieżącego lidera, a SQLite przechowuje najwyższą epokę każdego odbiorcy.
Test przejęcia przenosi przywództwo po kroku aplikacji i weryfikuje, że
poprzedni kontroler nie może wycofać infrastruktury, nawet po ponownym utworzeniu
odbiorcy. Metody protokołu węzła wymagają tożsamości maszynowej. Przekazanie przywództwa
wymaga administratora. CLI i Console pokazują węzeł, epokę oraz wynik potwierdzenia.
Akceptacja odzyskiwania przenosi rzeczywistą dzierżawę PostgreSQL pomiędzy kolejnymi uruchomieniami aplikacji i sprawdza, czy stary kontroler nie może wysłać następnego uruchomienia. Testy właściciela wykorzystują rzeczywiste procesy oraz dowody wydań. Aktywacja floty i akceptacja end-to-end na żywo są osobnymi bramkami. Wcześniejsze alokacje
wymagają jawnego dowodu własności. Prowizjonowanie, routing oraz odzyskiwanie stanowe
nadal wymagają mechanizmów odgradzania (fencing) specyficznych dla danej operacji.

Kandydat Xec 0.13 w G03 przenosi implementację protokołu do `@xec-sh/ssh`.
Jest to utrzymywany przez nas fork wywodzący się z `ssh2`, z zachowaniem oryginalnego przypisania MIT;
nie jest to nowo wymyślony protokół SSH. Pakiet odpowiada za uwierzytelnianie,
weryfikację hosta, kanały, SFTP, przekierowanie portów (forwarding) oraz dzierżawy połączeń. Core odpowiada za
adaptację wykonywania i mapuje zdalne błędy na wspólny kontrakt wyników.
Aplikacje bezpośrednio używające SSH importują wspólny pakiet; automatyzacja Omnitron używa
adaptera Core, a jej sterownik terminala używa `SSHClient`.

Polityka zaufania i uwierzytelniania stanowi część tożsamości połączenia. Połączenie z puli
ponownie waliduje zaufanie przed nowym wypożyczeniem; odmowa zaufania zapobiega nowej
pracy bez cichego zrywania innej aktywnej dzierżawy. Ścisłe sprawdzanie hosta
jest ustawieniem domyślnym. Polecenia, przekierowane nasłuchiwacze i transfery zachowują własne
limity żądań oraz anulowanie. Po wysłaniu polecenia utrata transportu
może pozostawić jego wynik nieznanym; anulowanie nie jest dowodem na to, że zdalny proces
został zatrzymany i nigdy nie upoważnia do automatycznego ponowienia. Aktywne tunele zachowują swoje dzierżawy
przez czas bezczynności i limity czasu życia. Normalne czyszczenie wznawia działanie po zwolnieniu, a
błędy czyszczenia pozostają widoczne dla właściciela.

Testy niezależnego peera oraz zainstalowanych artefaktów w tym pakiecie obejmują uszkodzone
pakiety, przepełnienie okna odbioru, buforowane zapisy podczas zamykania kanału, zagnieżdżone
zapisy ChaCha, obsługę odpowiedzi i zamykania SFTP, uwierzytelnianie, zaufanie klucza hosta
oraz ograniczone czyszczenie. Sukces testów na źródłach jest dowodem dla tych wejść źródłowych;
nie ustanawia akceptacji przyszłych archiwów npm. G03 i G06 wymagają
tych samych testów oraz importów publicznego konsumenta względem wybranego domknięcia pakietów Core/SSH,
bez żadnego sąsiedniego aliasu źródłowego dostarczającego brakujący kontrakt. Po
aktywacji należy zapisać działającą wersję oraz powtórzyć sprawdzenia roli, klucza hosta i sesji
poprzez CLI i Console na docelowych węzłach.
