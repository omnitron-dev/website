---
id: "pl/omnitron/release-readiness"
slug: "/pl/docs/omnitron/release-readiness"
title: "Gotowość do wydania"
description: "Uporządkowany plan wdrożenia i akceptacji dla płaszczyzny sterowania, wykonywania, bezpieczeństwa, Console oraz integracji pakietów."
locale: "pl"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "0842e5c70084eb66"
---

# Gotowość do wydania {#release-readiness}

Ta strona definiuje bramki wdrożenia i akceptacji. Nie jest to bieżący raport ze statusu wydania. Każda bramka wymaga kodu, testów kontradyktoryjnych, dokumentacji oraz weryfikacji w formie spakietowanej. Aktywacja instalacji wymaga własnego, zrecenzowanego zapisu. Śledź osobno stany **zaimplementowane**, **zweryfikowane** oraz **aktywowane**: pozytywny wynik testu źródeł nie oznacza, że działająca flota otrzymała poprawkę. Do podejmowania tych decyzji używaj potwierdzenia kwalifikacji kandydata oraz statusu każdej instalacji.

Zakres obejmuje znane blokery wydania oraz wcześniej zidentyfikowane ograniczenia produktu. Nie odkładaj po cichu żadnego elementu, przemianowując go na funkcję z planu rozwoju (roadmap). Jeśli zewnętrzna zależność uniemożliwia ukończenie, odnotuj dokładnie tę zależność i utrzymuj daną funkcję jako niedostępną lub jawnie ograniczoną do czasu spełnienia jej kryteriów akceptacji.

## Końcowa kwalifikacja npm {#final-npm-qualification}

Zamroź jeden commit źródłowy i przygotuj dokładną partię jego archiwów. Sprawdź potwierdzenia za pomocą `--status`. Zarezerwuj `--finish` dla [autoryzowanego publikującego](../community/contributing.md#release-process) w rejestrze Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

Przygotowanie buduje i pakuje jednokrotnie, a następnie zachowuje archiwa przed sprawdzeniem trzech niezależnych konsumentów npm: minimalnego środowiska uruchomieniowego, wszystkich pakietów publicznych razem oraz samego Lumen. Każdy z nich weryfikuje tożsamość zainstalowanych archiwów i uruchamia audyt; konsument Lumen sprawdza ponadto zachowanie SSR, MCP i przeglądarki. Plik `release.json` jest zapisywany dopiero po pomyślnym zakończeniu akceptacji i czyszczenia. Odrzucony konsument może ponowić akceptację wobec tego samego producenta i tych samych bajtów archiwum; zmienione dane wejściowe lub uszkodzone archiwa uniemożliwiają ponowne użycie.

`--status` i publikacja weryfikują zaakceptowany wykaz archiwów, kanoniczne potwierdzenia producenta i akceptacji, commit źródłowy, przepis, politykę oraz plik blokady zależności. Publikacja nie powtarza budowania, kontroli konsumentów ani haszowania drzewa środowiska uruchomieniowego. Proces publikujący może używać innej wersji Node lub innego środowiska niż zarejestrowany producent. Brak akceptacji, niekompletne czyszczenie lub zmienione dowody blokują publikację.

Kwalifikacja środowiska uruchomieniowego to osobna operacja:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Weryfikuje ona zaakceptowane przygotowanie jako pierwsze czyste budowanie, wykonuje drugie niezależne budowanie i wymaga CI oraz natywnego przejścia/wycofania (rollback) na skonfigurowanych wersjach Node. Porównanie, CI i kwalifikacja natywna działają współbieżnie i zachowują własne dowody etapów. Etap zakończony niepowodzeniem lub niedostępny pozostaje niezaliczony lub niedostępny; akceptacja npm go nie zastępuje. Zarządzane aktualizacje środowiska uruchomieniowego wymagają tej kwalifikacji. Pełna kwalifikacja środowiska uruchomieniowego nie jest warunkiem wstępnym publikacji npm.

Akceptacja środowiska uruchomieniowego obejmuje również kontrakt dopuszczenia instalacji docelowej:

1. Zdalne dopuszczenie wydania używa zweryfikowanego protokołu rezydującego właściciela oraz dokładnie tego celu Node, z którego będzie korzystać instalacja. Zamrożona aplikacja jest właścicielem swojego SDK; zgodność z commitem Git właściciela nie stanowi kontraktu kompatybilności. Brakująca tożsamość, nieobsługiwany protokół właściciela, niekompletne domknięcie lub inny cel muszą skutkować odmową dostarczenia. Zobacz [dopuszczenie wydań](./releases.md).
2. Kontrole kompilatora i lintera obejmują kod produkcyjny oraz wszystkie testowe dane przykładowe (fixtures). Testy serwerowe Omnitron dziedziczą jego ścisłe opcje backendu; testy Console używają jego konfiguracji przeglądarkowej. Oba zestawy należą do standardowego sprawdzania typów w przestrzeni roboczej.
3. Kwalifikacja natywna dostarcza aplikację zbudowaną z kandydującym SDK przez poprzedniego właściciela wykonania, weryfikuje jej prywatny graf zależności, ponownie wykorzystuje zweryfikowaną instalację i przywraca zachowaną aplikację. Sama zgodność wersji kontrolera nie jest dowodem kompatybilności aplikacji. Rejestruj akceptację CLI i Console oddzielnie od odizolowanych danych testowych.

Nie używaj ponownie pozytywnego wyniku z wcześniejszego commita jako dowodu dla wybranego commita. Przygotowanie i publikacja nie aktywują floty. Każda wymagana przerwa w działaniu na żywo wymaga najpierw jawnego planu przejścia, weryfikacji i wycofania.

Aby wykonać eksport SDK dla opiekunów (maintainer SDK export), uruchom bramkę powtarzalności z repozytorium źródłowego:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

To samodzielne polecenie wykonuje zwykłą zamrożoną instalację oraz pełne budowanie w dwóch niezależnych kopiach roboczych, a następnie porównuje zarówno zapieczętowane środowisko uruchomieniowe, jak i każde znormalizowane archiwum pakietu. Pomyślny wynik zawiera `runtime/`, `sdk/framework-manifest.json`, archiwa SDK oraz `QUALIFICATION.json`. Traktuj potwierdzenie kwalifikacji jako znacznik ukończenia; niepełny katalog nie jest zaakceptowanym eksportem. Bez `--revision` wybranym commitem jest `HEAD`.

[Przepływ pracy wydania dla opiekunów](../community/contributing.md#release-process) ponownie wykorzystuje zaakceptowane przygotowanie jako pierwsze budowanie powtarzalności, podczas gdy samodzielne polecenie tworzy oba od zera. Eksportuj ze zweryfikowanych archiwów. Czysty status Git nie czyni istniejącego katalogu budowania kanonicznym: publikacja Console zachowuje starsze zasoby z haszem, aby otwarte karty mogły nadal ładować swoje fragmenty (chunks). Te serwowane generacje nie należą do nowego archiwum SDK. Nie zastępuj zapieczętowanych archiwów przygotowania późniejszym spakowaniem kopii roboczej.

## Niezmienniki {#invariants}

- Jeden projekt jest właścicielem wielu środowisk/stosów; alokacja identyfikuje swój projekt, stos, obciążenie (workload), rewizję oraz inkarnację węzła. Nazwy wyświetlane i adresy sieciowe nie ustanawiają własności.
- Kysera jest właścicielem prymitywów bazodanowych i mechanizmów migracji; Titan dostarcza wielokrotnego użytku cykl życia, polityki, kontrakty oraz integrację; Omnitron jest właścicielem intencji i operacji infrastrukturalnych. Xec odpowiada za wykonywanie i SSH; Prism dostarcza wielokrotnego użytku komponenty interakcji.
- CLI, Console i agenci używają tych samych kontraktów serwerowych, uprawnień, dziennika operacji oraz powodów diagnostycznych. Klienci nigdy nie decydują o tym, czy operacja jest bezpieczna.
- Każda mutacja jest dopuszczana względem aktualnych uprawnień i dokładnych zasobów. Przekroczenie limitu czasu (timeout) oznacza nieznany wynik aż do uzgodnienia (reconciliation), a nie sukces ani pozwolenie na ponowienie.
- Działające aplikacje, przypięte eksperymenty, dane oraz dowody historyczne przetrwają aktualizacje deweloperskie i aktualizacje backendu. Zastąpienie właściciela procesu wymaga zrecenzowanego planu wstrzymania i wycofania. Budowania ze źródeł używają odizolowanych katalogów wyjściowych.
- Funkcje opcjonalne pozostają niezależnie importowalne. Podstawowy demon nie wymaga SDK agenta, edytora przeglądarkowego, konta chmurowego ani usługi konsensusu.

## Uporządkowane bramki dostarczania {#ordered-delivery-gates}

| Bramka | Granica implementacji i architektury | Dowód akceptacji | Zależy od |
| --- | --- | --- | --- |
| G00 — Linia bazowa | Zinwentaryzuj rewizje źródeł, aktywne artefakty, właścicieli, identyfikatory PID i czasy uruchomienia aplikacji, schemat bazy danych, potwierdzenia replikacji oraz przypięte środowisko eksperymentu. Ustanów powtarzalne, odizolowane środowisko testowe i fixture'y awarii. | Inwentaryzacja przed i po, niezmienne artefakty wycofania, brak podmiany aktywnych zależności podczas prac rozwojowych. | — |
| G01 — Autorytet klastra | Usuń anonimowy autorytet elekcji; powiąż tożsamość maszyny z dozwolonymi operacjami. Zastąp ulotne założenia dotyczące przywództwa trwałą koordynacją, jawną semantyką błędów i mechanizmem fencingu. Odrzucaj niebezpieczną publikację sieciową z domyślnie zainicjowanymi poświadczeniami administratora. Określ dokładnie, jakiej dostępności bazy danych i koordynacji wymaga klaster. | Testy sfałszowanej tożsamości, powtórzeń (replay), nieaktualnej epoki, restartu, współbieżnych kontrolerów, podziału sieci, utraty bazy danych oraz opóźnionych odpowiedzi. Przy niepewnym autorytecie nie dopuszcza się przywództwa ani żadnych efektów. | G00 |
| G02 — Cykl życia stosu | Zatrzymanie potwierdzone przez węzeł z dokładną własnością projektu/stosu/alokacji, serializacją oraz trwałą tożsamością operacji. Zachowuj zdalną obserwację i infrastrukturę w przypadku częściowej awarii. Obsługuj ponowienia, utracone odpowiedzi, nieosiągalne węzły oraz starsze tożsamości wdrożeń bez zatrzymywania innego stosu. | Testy wielowęzłowe z jednym nieosiągalnym węzłem, błędem zatrzymania, nieaktualną inkarnacją, restartem kontrolera oraz powtórzonym żądaniem. CLI i Console są zgodne co do wyników zatrzymanych, częściowych i nieznanych. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` jest właścicielem zweryfikowanej implementacji protokołu wywodzącej się z `ssh2`, jej atrybucji MIT, kontraktów klienta, SFTP oraz dzierżaw połączeń. Xec Core adaptuje ten pakiet do wykonywania poleceń; aplikacje nie dodają kolejnego klienta SSH ani polityki protokołu. Przeprowadź audyt błędów upstreamowych oraz utrzymywanego forka; zweryfikuj zaufanie, strumieniowanie, PTY/zmianę rozmiaru, przekierowywanie portów, anulowanie oraz limity czasu. Publiczne typy oraz protokół muszą instalować się i działać z tych samych archiwów. | Niezależne fixture'y interoperacyjności OpenSSH; uwierzytelnianie hasłem/kluczem/agentem; niezgodność klucza hosta; transfer Unicode/binarny; kanały równoległe; kontrola przepływu (backpressure); przerwany transfer; zwalnianie tuneli; brak wycieków procesów, deskryptorów i sekretów. Kontrole granic zależności rozróżniają importy bezpośrednie od przechodnich wpisów w pliku lock. Odtwórz istotne zgłoszenia upstreamowe i udokumentuj mitygacje. | G00; G02 przed aktywacją floty |
| G04 — Wspólna polityka dostępu | Uzupełnij we wspólnej warstwie polityk uprawnienia w zakresie zasobów, role niestandardowe, jawną odmowę, limity delegacji, unieważnianie sesji oraz zawieszanie kont. Rozdziel tożsamości ludzkie, usługowe i agentowe; uprzywilejowane poświadczenia maszynowe nie mogą stać się delegacją użytkownika. Zaprojektuj MFA/SSO jako opcjonalne adaptery tożsamości z przetestowaną rejestracją i odzyskiwaniem dostępu. | Ta sama macierz zezwoleń i odmów przez HTTP, Netron, CLI i Console; izolacja między projektami; natychmiastowe unieważnianie na żywo; testy eskalacji uprawnień i nieaktualnych sesji; testy integracyjne aplikacji. | G01 |
| G05 — Transakcja wydania | Wykrywaj wszystkie przestrzenie robocze nadające się do publikacji; waliduj eksporty i kolejność zależności. Zapewnij, aby dry-run działał w trybie tylko do odczytu, tagi wydań wstępnych były poprawne, zmiany w Gicie były ograniczone zakresem, wypychanie tagów dokładne, a częściową publikację można było wznowić bez nadpisywania opublikowanych wersji. Napraw brakujące punkty wejścia publikacji. | Piaskownicowy rejestr i zdalne repozytoria Git obejmujące przerwaną publikację, istniejącą wersję, rozbieżny tag, brudne drzewo robocze, ponowne uruchomienie oraz wydanie wstępne; inwentarz pakietów nie ma żadnych pominięć. Publikacja pozostaje odrębną czynnością operatora. | G00 |
| G06 — Integracja z rejestrem | Wydaj zweryfikowane artefakty Xec/Kysera, korzystaj z wersji z rejestru w manifestach Omnitron oraz aplikacji i usuń ścieżki do repozytoriów sąsiednich oraz nadpisania vendorowe z czasu wydania. Zachowaj celowe przestrzenie robocze deweloperskie jako jawny tryb pracy. Utrzymuj dostępność migracji poprzez fasadę Omnitron. | Czysta instalacja, budowanie i testy z archiwów tarball przy niedostępnych repozytoriach sąsiednich; zgodność manifestów i plików lock; kontrole domknięcia uruchomieniowego oraz migracji dla każdej aplikacji. | G03, G04, G05 |
| G07 — Wymagane bramki jakości | Napraw błędy lintera i typów, przestarzałe fixture'y oraz polecenia testowe maskujące awarie. Wymagaj w CI lintera, kompilatora, wartościowych testów jednostkowych/integracyjnych/bezpieczeństwa, kontroli eksportów pakietów, dokumentacji oraz czystej instalacji. Odizoluj fixture'y usług i zachowuj pierwotny błąd podczas czyszczenia. | Czerwone testy powodują błąd CI; niedostępne wymagane fixture'y zgłaszają błąd w czytelny sposób; obsługiwana macierz wersji Node i platform przechodzi pomyślnie; witryna buduje się z kontrolą linków i treści. | G01–G06; rozszerzane dla każdej kolejnej bramki |
| G08 — Trwała diagnostyka | Uzupełnij potwierdzenia logów/metryk/audytu, ograniczone kolejki, sygnalizację błędów oraz budżety zapytań. Zachowaj dokładne znaczniki czasu oraz granice wieloliniowe, tożsamości deduplikacji i jawne luki historyczne. Dodaj wznawialne kursory oraz adapter powiadomień Titan z trwałym dostarczaniem, ponowieniami i widocznością kolejki dead-letter. | Testy awarii, przekroczenia limitu czasu, powtórzeń i obciążenia, uzgadnianie od źródła do bazy danych, ograniczone zużycie pamięci i przestrzeni dyskowej, identyczne kody diagnostyczne w CLI i Console. Wrażliwe efekty mają trwały dowód audytowy albo są odrzucane. | G01, G02, G04 |
| G09 — Kanoniczna topologia | Uzupełnij modele środowiska, alokacji, powiązań zasobów i tras, w tym dla środowisk Docker/bare-metal/wielowęzłowych oraz izolowanych kontraktów usług między projektami. Rozszerz istniejący edytor topologii i model odczytu; nie wprowadzaj równoległego rejestru projektów. | Dwukierunkowa przenośna konfiguracja; jednoznaczna własność; krawędzie zależności z deklarowanych i obserwowanych dowodów; rozróżnienie między nieaktualnymi a brakującymi dowodami; dostępny edytor na wąskich i szerokich ekranach. | G02, G04, G08 |
| G10 — Trwałe operacje i odzyskiwanie | Wykorzystaj ponownie jeden utrwalony cykl życia planowania/dopuszczenia/wykonania/weryfikacji do wdrożeń, migracji, wymiany oraz skalowania. Dodaj fencing inkarnacji węzłów, rezerwacje pojemności, domeny awarii, pule rezerwowe, budżety gotowości oraz kompensację. Odzyskiwanie stanowe wymaga specyficznego dla dostawcy kontraktu danych i fencingu. | Awaria kontrolera na każdym przejściu stanu; zduplikowane dostarczenie; utrata węzła; wyczerpana pojemność; nieaktualny właściciel; bezpieczna wymiana bezstanowa; specyficzne dla dostawcy ćwiczenia odzyskiwania stanowego i wycofania. Brak ślepego powtarzania (replay) oraz automatycznego przełączania danych (failover). | G01, G02, G08, G09 |
| G11 — Automatyzacja Xec | Przechowuj niezmienne rewizje wykonywalne i dane wejściowe, udostępniaj walidację/postęp/wyjście oraz dodaj trwałe planowanie harmonogramów i dopuszczanie webhooków. Oddziel zadania możliwe do ponownego uruchomienia od efektów wymagających uzgodnienia (reconciliation). Niezaufane wykonywanie wykorzystuje rzeczywistą granicę izolacji z budżetami zasobów i sekretów. | Parytet CLI i Console; odrzucanie naruszonych artefaktów; zachowanie przy anulowaniu i restarcie; deduplikacja wyzwalaczy; granice ucieczki z piaskownicy; ograniczone wyjście i zużycie zasobów. | G03, G04, G08, G10 |
| G12 — Adaptery agentów | Opcjonalne adaptery SDK dostawców korzystają z tych samych delegowanych tożsamości i zweryfikowanych kontraktów operacji. Wspierają analizę logów, metryk, topologii i alertów przed uprzywilejowanym wykonaniem. Rozwiązują uwierzytelnianie subskrypcji i API na podstawie obsługiwanych kontraktów dostawcy, bez dziedziczenia tokenów administratora. | Egzekwowanie limitów na poziomie narzędzia, zasobu, czasu i budżetu po stronie serwera; unieważnione uprawnienia zatrzymują kolejne efekty; zatwierdzanie dokładnego planu; odtwarzalny audyt; brak obejścia przez dowolny terminal. | G04, G08, G10, G11 |
| G13 — Pliki i terminal | Zachowaj model dwu- i wielopanelowy, dodając jednocześnie wydajne strumienie transferu Netron, wznawialne kopie między węzłami, sprawdzanie konfliktów i wersji, ograniczone podglądy oraz bezpieczną edycję. Uzupełnij informacje zwrotne o cyklu życia SSH oraz jawnie autoryzowane odzyskiwanie i ponowne podłączanie sesji. | Kopiowanie i edycja na rzeczywistym węźle ze zmianami uprawnień, anulowaniem, ponownym połączeniem, transferem częściowym oraz równoczesną edycją; testy ucieczki ścieżek i dowiązań symbolicznych; własność i wygasanie sesji; weryfikacja obsługi klawiaturą i na ekranach mobilnych. | G03, G04, G08 |
| G14 — Spójność produktu Console | Zastosuj jeden model interakcji Prism w nawigacji, tabelach, filtrach, menu, oknach dialogowych, logach, topologii, metrykach, plikach i SSH. Natychmiastowe potwierdzenie, postęp operacji, ponowienie/anulowanie oraz komunikaty błędów umożliwiające podjęcie działania współdzielą stan po stronie backendu. Ograniczaj zakres skrótów klawiaturowych bez blokowania fokusu; eksponuj łatwo odkrywalne skróty. Redukuj początkowe paczki (bundle) zgodnie z granicami możliwości. | Przepływy przeglądarkowe dla ról administrator/operator/viewer oraz zakresu niestandardowego, obsługa wyłącznie z klawiatury, przywracanie fokusu, etykiety czytników ekranu, wąskie i szerokie viewporty, ponowne połączenie oraz wolne lub zawodzące operacje; zmierzone budżety paczek (bundle) i renderowania. | G02, G04, G08–G13 |
| G15 — Skoordynowana akceptacja | Zbuduj zamknięte kandydaty wydań, zweryfikuj rozszerzanie migracji i wycofanie, aktywuj backend bez zmiany właścicieli aplikacji tam, gdzie to możliwe, a następnie zwaliduj aplikacje oraz interfejsy publiczne. Opublikuj kompletną dokumentację pakietów, API i operacji oraz informacje o wydaniu z dokładnie określonymi pozostałymi granicami. | Pełny zestaw testów czystej instalacji, budowanie witryny, kontrole ról, SSH, plików i wdrożeń przez rzeczywiste CLI i Console, stabilne tożsamości aplikacji, uzgadnianie replikacji i potwierdzeń, nienaruszone chronione artefakty eksperymentów. | G00–G14 |

Bramkę G05 można przygotować, gdy nie oczekują żadne aktywne zmiany w środowisku uruchomieniowym. Bramka G07 rośnie wraz z każdą
wdrażaną bramką; nie jest odkładana na koniec. Postęp odbywa się poprzez małe,
możliwe do przeglądu commity. Wersje pakietów stają się kandydatami do wydania dopiero wtedy, gdy ich
środowisko uruchomieniowe, publiczne typy oraz spakowane artefakty przejdą te same kontrakty. Zgodność SDK
wymaga również aktualizacji i wycofania aplikacji przez tego samego rezydującego właściciela,
w tym w instalacji deweloperskiej, której ścieżka rozruchowa pozostaje niezmieniona. Zapisz
możliwość właściciela `applicationRuntimeResolution: 1` oddzielnie od wersji
backendu. Uruchomienie nowego właściciela ani importy w nowej powłoce nie kwalifikują tego przejścia.

## Kontrakt aktywacji i wycofania {#activation-and-rollback-contract}

Każdy rekord aktywacji wskazuje bieżący i kandydacki skrót (digest), procesy objęte zmianą,
zmiany konfiguracji i schematu, dokładne polecenia, termin osiągnięcia gotowości, sondy akceptacyjne,
warunek wycofania oraz polecenia wycofania. Wykonaj kopie zapasowe przed przełączeniem i zweryfikuj
artefakt wycofania przed zgłoszeniem prośby o wstrzymanie. Nie traktuj przekazania samego backendu jako
zgody na zastąpienie właściciela wykonania ani na restart aplikacji.

Zgodne addytywne zmiany schematu pozostają na miejscu podczas wycofania plików binarnych; destrukcyjne
wycofanie schematu wymaga osobnej decyzji o odzyskiwaniu danych. Zweryfikuj obsługiwane stare
i nowe binaria względem rozszerzonego schematu. W przypadku zdalnych zmian cyklu życia zachowaj
dostępność obserwacji i odzyskiwania nawet wtedy, gdy węzeł nie może potwierdzić efektu.

Rekord wydania musi rozróżniać awarie, oczekiwanie na gotowość domeny oraz
brak dostępnych dowodów. Nie może ogłaszać sukcesu na podstawie zielonego wskaźnika procesu,
ukrywać ostrzeżenia poprzez osłabienie jego progu ani wnioskować, że nieosiągalny proces został
zatrzymany. Istniejące tożsamości eksperymentów oraz luki historyczne pozostają nienaruszone.

### Wdrażanie grupy zmian {#roll-out-a-group-of-changes}

Wybierz jeden czysty commit źródłowy dla paczki zmian i poczekaj na jego uruchomienie CI. Zbuduj artefakty dla
każdego docelowego systemu operacyjnego, architektury oraz środowiska uruchomieniowego Node. Zapisz osobno bieżącą rewizję backendu,
właściciela procesu oraz Console, wraz z tożsamością i stanem zdrowia
aplikacji. Przekazanie backendu może posunąć naprzód kontroler, podczas gdy dotychczasowy
właściciel nadal utrzymuje działanie aplikacji.

Najpierw zaktualizuj jeden węzeł testowy. Przed przejściem do kolejnego węzła sprawdź uwierzytelnione
RPC, postępujące potwierdzenia replikacji, dostarczenie świeżego rekordu logu oraz
stan zdrowia aplikacji względem linii bazowej. Na kontrolerze serwującym Console
zweryfikuj także opublikowaną wersję zasobów oraz przetestuj zmieniony interfejs UI. Jeśli nowa
funkcja wymaga innego właściciela lub restartu Console, udokumentuj objęte tym
procesy, kryteria zatrzymania, artefakt wycofania oraz budżet odzyskiwania przed otwarciem
takiego okna. Zapisz ostatnią zaakceptowaną rewizję dla każdego komponentu i węzła.

## Kontrakt dokumentacji {#documentation-contract}

Aktualizuj dokumentację warstwy będącej właścicielem razem z kodem: Xec dla wykonywania zadań,
Kysera dla prymitywów bazodanowych, Titan dla reużywalnej integracji, Omnitron dla
operacji i Console oraz repozytoria aplikacji dla zachowań specyficznych dla domeny.
Najpierw przedstaw krótką działającą ścieżkę, a następnie konfigurację, semantykę awarii
i odzyskiwania, uprawnienia oraz przykłady. Publiczna dokumentacja frameworka używa ogólnych
projektów przykładowych; prywatne szczegóły wdrożeniowe należą do dokumentacji dowodowej operatora poza pakietem.

Szczegółowa architektura pozostaje w dokumencie [Odporna płaszczyzna sterowania](./resilient-control-plane.md).
Niniejszy plan określa kolejność dostarczania i bramki akceptacyjne, a nie konkurencyjną architekturę.


## Dowody z bieżącej implementacji {#current-implementation-evidence}

CI porównuje artefakty wydania z dwóch niezależnych kopii roboczych. Omnitron 0.4.43
używa opublikowanych kontraktów Xec `^0.13.10` do trwałej inspekcji i kończenia
zasobów wykonawczych, wytwarzania zachowanych wydań oraz osobnego API `@xec-sh/ssh`.
Zatwierdzony plik lockfile rejestruje rozwiązane wersje i ich integralność. Przygotowanie
wydania sprawdza zarówno deklaracje, jak i zainstalowane wersje przed zmianą
wersji lub budowaniem. Kwalifikacja weryfikuje rzeczywiste archiwa oraz zainstalowany
graf zależności; potwierdzenie wcześniejszego wydania nie kwalifikuje zmienionego
kandydata. Ścieżka dostarczania npm przebiega następująco:

1. Opublikuj i zweryfikuj pakiety Xec dostarczające te kontrakty.
2. Wygeneruj rzeczywisty plik lockfile z rejestru i zweryfikuj zamrożoną instalację Omnitron.
   Aliasy źródłowe używane w izolowanych testach nie spełniają wymagań tej bramki.
3. Przygotuj zapieczętowaną partię archiwów Omnitron i zweryfikuj jej dokładnych konsumentów npm.
   Publikuj dopiero po potwierdzeniu akceptacji, oczyszczenia środowiska oraz kanonicznych poświadczeń.
4. Zakwalifikuj konsumentów dokumentacji względem opublikowanych wersji Lumen i Prism.

Przed aktualizacją zarządzanego środowiska uruchomieniowego przeprowadź osobno niezależne
porównanie budowań, CI oraz natywne przejście i wycofanie (rollback) na wybranych wersjach Node.
Wykorzystuj istniejące dowody wyłącznie za pośrednictwem zweryfikowanego kontraktu tożsamości
wejść receptury, a następnie zastosuj zrecenzowany plan przejścia i wycofania dla danej instalacji.
Kwalifikacja może przebiegać równolegle z dostarczaniem do npm; sama publikacja nie poświadcza jej pomyślnego wyniku.

Są to wymagania dotyczące zależności i akceptacji, a nie bieżące potwierdzenie, że wybrany
kandydat został opublikowany, zakwalifikowany do zmian środowiska uruchomieniowego lub aktywowany.

Uruchom `pnpm audit --audit-level low`, aby sprawdzić zależności uruchomieniowe i deweloperskie,
oraz `pnpm check:packages`, aby zweryfikować każdy publiczny eksport wewnątrz spakowanych archiwów.
CI i proces przygotowania wydania dodatkowo instalują rzeczywiste archiwa w niezależnym
konsumencie npm i przeprowadzają audyt jego zależności produkcyjnych: nadpisania przestrzeni roboczej
nie chronią opublikowanego konsumenta. KB publikuje swoje przetestowane drzewo zależności ekstrakcji
za pomocą standardowych zależności pakietowych npm. Dopuszczenie na poziomie frameworka sprawdza tożsamość
każdego dołączonego pakietu, jego pliki oraz zadeklarowane krawędzie zależności — zarówno w instalacji npm,
jak i po zmaterializowaniu przenośnego grafu aplikacji. Niezadeklarowane pakiety wbudowane, zmodyfikowane pliki,
brakujące zależności i dowiązania w archiwach nadal skutkują odrzuceniem.
Każdy cel nadal wymaga własnej tożsamości środowiska uruchomieniowego, dowodów uruchomienia oraz zapisu wdrożenia.

G09 i G14 obejmują weryfikację w Chromium produkcyjnego komponentu topologii oraz jego
workera trasującego. Uruchom `pnpm --filter @omnitron/console test:browser` po zainstalowaniu
Playwright Chromium. Zestaw testowy sprawdza współdzielone usługi przy szerokościach 320, 768 i 1440
pikseli CSS. Wszystkie zadeklarowane połączenia muszą się wyrenderować, granice panelu i inspektora
muszą mieścić się w widoku, a pozycje zmienione wskaźnikiem lub klawiaturą muszą przetrwać przeładowanie strony.
Na działającej instalacji porównaj również liczbę wyrenderowanych połączeń z inwentarzem i otwórz
połączenie, aby sprawdzić jego dowody. Zobacz [kontrolki topologii](./console.md#topology).

Dla [widoku System](./console.md#system) odczytaj świeżą migawkę na każdym raportującym
węźle, a następnie porównaj jego nazwę hosta i PID demona z tym samym celem wybranym przez
kontroler w CLI i Console. CI sprawdza, czy tożsamość maszynowa może raportować własnego
hosta i nie może użyć metody przeznaczonej dla użytkownika do przekazywania żądania do trzeciego węzła.

Testy akceptacyjne HTTP demona sprawdzają publiczne sondy żywotności i gotowości, błędy uwierzytelniania dla pięciu szczegółowych metod Health RPC oraz dostęp do odczytu dla użytkowników i maszyn. Testy replikacji wykorzystują rzeczywistego partnera TCP wystawiającego niezabezpieczoną skrzynkę nadawczą i weryfikują, że kontroler go odrzuca. Potwierdzanie przeznaczone wyłącznie dla maszyn oraz uzgadnianie administracyjne mają osobne testy. Testy odzyskiwania WAL obejmują utracone potwierdzenia, częściowe odpowiedzi, błędy dysku i usuwanie danych po przekroczeniu pojemności.

G05 wykorzystuje operacje wydawnicze Xec do wykrywania przestrzeni roboczych, przygotowywania
niezmiennych archiwów, weryfikacji tagów i uzgadniania z rejestrem. CI przećwicza przerwaną
publikację, wznowienie, konfliktujący skrót, kanał RC oraz niepowiązany tag wobec izolowanych
punktów końcowych Git i npm. Zobacz [procedurę wydawania przez opiekunów](../community/contributing.md#release-process).

G01 i G02 implementują podpisane dopuszczanie odbiorców przy zatrzymywaniu zarządzanych stosów oraz odzyskiwanie zachowanych wydań aplikacji. PostgreSQL
identyfikuje bieżącego lidera, a SQLite przechowuje najwyższą epokę każdego odbiorcy.
Test przejęcia przekazuje przywództwo po kroku aplikacyjnym i weryfikuje, że
poprzedni kontroler nie może wycofać infrastruktury, nawet po ponownym utworzeniu
odbiorcy. Metody protokołu węzła wymagają tożsamości maszynowej. Przekazanie przywództwa
wymaga administratora. CLI i Console wyświetlają węzeł, epokę oraz wynik poświadczenia.
Akceptacja odzyskiwania przenosi rzeczywistą dzierżawę PostgreSQL między kolejnymi uruchomieniami aplikacji i sprawdza, że stary kontroler nie może zlecić następnego uruchomienia. Testy właściciela sprawdzają rzeczywiste procesy i dowody wydań. Aktywacja floty i akceptacja end-to-end na żywo to osobne bramki. Wcześniejsze alokacje
wymagają jawnych dowodów własności. Prowizjonowanie, trasowanie i stanowe odzyskiwanie
nadal wymagają izolacji specyficznej dla danej operacji.

Kandydat Xec 0.13 dla G03 przenosi implementację protokołu do `@xec-sh/ssh`.
Jest to utrzymywany fork wywodzący się z `ssh2`, z zachowaniem oryginalnego przypisania licencji MIT;
nie jest to nowo wymyślony protokół SSH. Pakiet odpowiada za uwierzytelnianie,
weryfikację hosta, kanały, SFTP, przekazywanie ruchu oraz dzierżawy połączeń. Core odpowiada
za adaptację wykonywania i mapuje zdalne błędy na swój wspólny kontrakt wyników.
Bezpośrednie aplikacje SSH importują ten współdzielony pakiet; automatyzacja Omnitron używa
adaptera z Core, a jej sterownik terminala wykorzystuje `SSHClient`.

Polityka zaufania i uwierzytelniania stanowi część tożsamości połączenia. Połączenie
z puli ponownie weryfikuje zaufanie przed nowym wypożyczeniem; odrzucenie zaufania blokuje nową
pracę bez cichego przerywania innej aktywnej dzierżawy. Domyślnym trybem jest ścisła weryfikacja
hosta. Polecenia, przekazywane nasłuchy i transfery zachowują własne
limity żądań oraz mechanizm anulowania. Po wysłaniu polecenia utrata warstwy transportowej
może pozostawić jego wynik nieznanym; anulowanie nie stanowi dowodu zatrzymania
zdalnego procesu i nigdy nie uprawnia do automatycznego ponownego wykonania. Aktywne tunele zachowują swoje dzierżawy
mimo upływu limitów bezczynności i czasu życia. Zwykłe czyszczenie wznawia się po zwolnieniu dzierżawy, a
błędy czyszczenia pozostają widoczne dla właściciela.

Testy pakietu z niezależnym partnerem oraz na zainstalowanych artefaktach obejmują zniekształcone
pakiety, przepełnienie okna odbiorczego, buforowane zapisy podczas zamykania kanału, zagnieżdżone
zapisy ChaCha, obsługę odpowiedzi i zamykania SFTP, uwierzytelnianie, zaufanie do kluczy hosta
oraz ograniczone czasowo czyszczenie. Powodzenie testów na źródłach jest dowodem dla tych konkretnych danych wejściowych;
nie stanowi akceptacji przyszłych archiwów npm. G03 i G06 wymagają przeprowadzenia
tych samych testów oraz publicznych importów konsumenckich wobec wybranego domknięcia pakietów Core/SSH,
bez żadnego równorzędnego aliasu źródłowego dostarczającego brakujący kontrakt. Po
aktywacji zapisz działającą wersję i powtórz sprawdzenia ról, kluczy hosta oraz sesji
za pomocą CLI i Console na węzłach docelowych.
