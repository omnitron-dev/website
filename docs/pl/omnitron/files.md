---
id: "pl/omnitron/files"
slug: "/pl/docs/omnitron/files"
title: "Przestrzeń robocza plików"
description: "Przeglądaj, edytuj i przesyłaj pliki między węzłami Omnitron za pomocą tego samego audytowanego kontraktu Console i CLI."
locale: "pl"
canonicalId: "omnitron/files"
canonicalSha256: "6c07a0cf0c1b5f45"
---

# Przestrzeń robocza plików {#file-workspace}

Otwórz **Files** w Console. Oba panele **A** i **B** otwierają się na lokalnym demonie. Każdy panel może zawierać karty dla lokalnych i zdalnych lokalizacji. Otwarcie Files nie nawiązuje połączenia ze zdalnym systemem plików. Węzeł musi uruchamiać kompatybilnego demona Omnitron. Po aktualizacji węzła lub zmianie polityki użyj przycisku **Refresh** w panelu, aby przeładować dostępne katalogi główne i listę katalogów. Błędy połączenia i uprawnień pozostają widoczne do czasu pomyślnej ponownej próby; niedostępny węzeł nie jest traktowany jako pusty system plików. Operacje na plikach korzystają z uwierzytelnionej sieci mesh Netron; nie jest wymagany serwer SFTP ani poświadczenia SSH przechowywane w przeglądarce.

**Lokalny oznacza hosta demona.** Upload i Download odnoszą się do komputera, na którym uruchomiona jest przeglądarka. Wybór projektu nie ogranicza uprawnień do systemu plików: jest to przestrzeń robocza administratora.

## Rozpocznij od lokalizacji {#start-with-a-location}

1. Aby pracować lokalnie, przejdź od razu do nawigacji w dowolnym panelu. Aby otworzyć inną lokalizację, naciśnij **+** w tym panelu i wybierz węzeł. Aby porównać dwa katalogi na tym samym węźle, wybierz ten węzeł ponownie. Klawisz Escape anuluje operację bez otwierania karty i odczytu zdalnego systemu plików.
2. Węzeł udostępniający jeden obszar plików otwiera go bezpośrednio. Domyślny **Filesystem** to `/` na hoście demona, w ramach jego uprawnień systemu operacyjnego. Jeśli węzeł udostępnia kilka obszarów, wybierz jeden z nich; obszary tylko do odczytu są oznaczone. Karta zachowuje swój węzeł, obszar i historię katalogów. Aby zmienić węzeł lub obszar, otwórz kolejną kartę. Jeśli dostęp do obszaru zostanie cofnięty, karta zgłosi ten fakt i nie przełączy się na inny obszar.
3. Otwórz katalog, klikając jego nazwę lub naciskając Enter albo Strzałkę w prawo. Każda lista poza katalogiem głównym zawiera pozycję **..**; naciśnięcie Enter na niej lub Strzałki w lewo powoduje powrót do katalogu nadrzędnego. Wiersz katalogu nadrzędnego pozostaje dostępny w pustych i przefiltrowanych katalogach i nigdy nie jest celem zaznaczenia ani modyfikacji. Do nawigacji używaj ścieżki nawigacyjnej (breadcrumbs), przycisków Back/Forward, Parent lub edytora ścieżki. Każdy panel obsługuje osiem niezależnie nawigowanych kart.
4. Zaznaczaj wpisy za pomocą pól wyboru lub klawisza Spacja; Shift+kliknięcie zaznacza zakres. Kompaktowy pasek nawigacji utrzymuje widoczny kierunek kopiowania jako **A → B** lub **B → A**, z nazwanymi akcjami ikon dla opcji New folder, Upload oraz fokusu panelu. Kopiowanie weryfikuje dokładne źródło i miejsce docelowe przed uruchomieniem zadania demona.
5. Otwórz **Transfers**, aby zobaczyć fazę, postęp plików/bajtów, bieżącą ścieżkę, błędy oraz akcje Pause/Resume/Cancel. Dla zaznaczonego katalogu okno dialogowe kopiowania oferuje także opcje Archive oraz Pack & restore. Kolejka rozróżnia migawkę źródła, kodowanie, transfer zakodowanych bajtów, odtwarzanie oraz publikację; same przesłane bajty nie oznaczają jeszcze, że miejsce docelowe jest gotowe.

W wąskich oknach przełącznik A/B wyświetla jeden panel naraz bez odrzucania drugiego panelu. W szerszych oknach przeciągnij separator lub ustaw na nim fokus i naciśnij Strzałkę w lewo/prawo, aby dostosować szerokości. Listy przewijają się wewnątrz panelu. Strony katalogów zawierają do 200 wpisów; **Load next 200 entries** rozszerza bieżącą listę. Filtrowanie i sortowanie dotyczą załadowanych wpisów; katalogi są sortowane jako pierwsze. Ukryte wpisy są dostępne z menu panelu.

| Skrót, gdy fokus znajduje się wewnątrz panelu | Akcja |
| --- | --- |
| Tab / Shift+Tab | Przełączenie paneli plików po wejściu z klawiatury lub za pomocą wskaźnika |
| Escape | Przełączenie między listą a narzędziami panelu; Tab w narzędziach przechodzi po standardowych kontrolkach |
| F6 / Shift+F6 | Opuszczenie panelu do następnego/poprzedniego obszaru Console |
| Enter / Space | Otwarcie / zaznaczenie aktywnego wpisu |
| Left / Right | Katalog nadrzędny / otwarcie aktywnego katalogu |
| Up / Down | Przesunięcie fokusu wiersza |
| Alt+Left / Alt+Right / Alt+Up | Wstecz / dalej / katalog nadrzędny |
| Ctrl/Command+L | Edycja ścieżki względnej wobec katalogu głównego |
| F2 / F4 / F5 | Zmiana nazwy / edycja / przegląd kopiowania do drugiego panelu |
| Delete | Przegląd przeniesienia zaznaczonych wpisów do kosza |

Wejście z paska bocznego za pomocą klawiatury ustawia fokus na tym samym elemencie listy co wejście wskaźnikiem. Kliknięcie pola lub selektora zachowuje natywne działanie wprowadzania tekstu; okna dialogowe i edytor obsługują własne skróty klawiszowe. Aktywny kursor jest wyświetlany wyłącznie w panelu, do którego należy, niezależnie od zaznaczonych plików. Przytrzymanie klawiszy nawigacyjnych powtarza ruch między wierszami.

Menu panelu udostępniają również opcje New file, New folder, Upload, Download oraz Restore from trash. Dowiązania symboliczne są wyświetlane, ale nie są śledzone; przejdź do rzeczywistej ścieżki docelowej. Pliki specjalne, gniazda i urządzenia nie są otwierane jako zwykła zawartość.

## Edytuj bez utraty zmian innego autora {#edit-without-losing-another-writers-change}

Edytor ładuje się na żądanie i obsługuje pliki UTF-8 o rozmiarze do 1 MiB, osiem buforów, wyszukiwanie/zamianę, cofanie zmian, numery linii oraz podświetlanie składni JSON/JavaScript/TypeScript. Skrót Ctrl/Command+S zapisuje zmodyfikowany bufor z prawem zapisu. Zmiany motywu, zawijania wierszy, etykiety języka i trybu tylko do odczytu zachowują instancję CodeMirror, pozycję kursora i historię cofania. Edytor ustawia fokus na aktywnym dokumencie, pokazuje numer linii/kolumny oraz długość zaznaczenia, a także oferuje kontrolkę Wrap dla długich linii. Klawisz F6 przełącza cyklicznie między kartami, narzędziami i dokumentem wewnątrz okna dialogowego; Escape może zminimalizować edytor bez odrzucania buforów. Bufory pozostają w pamięci, gdy edytor jest zminimalizowany lub gdy przejdziesz do innej sekcji Console; opuszczenie strony wyświetla ostrzeżenie o niezapisanych buforach. Są one czyszczone przy wylogowaniu i nie są zapisywane w pamięci przeglądarki.

Zapis wymaga wersji zwróconej podczas odczytu. Nieaktualna wersja zostaje odrzucona, pozostawiając bufor nienaruszony. **Save copy** tworzy plik pod inną nazwą bez nadpisywania. **Reload** wymaga potwierdzenia przed zastąpieniem bieżącego bufora. Zamknięcie zmodyfikowanego bufora wymaga potwierdzenia. Zmiana nazwy pliku lub jego katalogu nadrzędnego w przestrzeni roboczej aktualizuje lokalizacje otwartych buforów bez utraty niezapisanego tekstu; wersja, która była już nieaktualna, pozostaje nieaktualna. Znacznik UTF-8 BOM oraz jednolite zakończenia linii LF/CRLF/CR są zachowywane. Pliki z mieszanymi zakończeniami linii są wyświetlane w trybie podglądu tylko do odczytu. Dane binarne i większe pliki korzystają zamiast tego z transferów/pobierania.

Przygotowany plik zwykły jest synchronizowany przed atomową publikacją. Istniejące pliki tekstowe zachowują właściciela/grupę oraz podstawowe bity uprawnień. Listy ACL, atrybuty rozszerzone, układ plików rzadkich (sparse) oraz powiązania dowiązań twardych nie są zachowywane przy zastępowaniu tekstu ani kopiowaniu. Kontrola wersji serializuje zapisy Omnitron; nie stanowi ona operacji compare-and-swap na poziomie systemu operacyjnego względem niepowiązanych procesów. Unikaj jednoczesnej edycji pliku za pomocą innego uprzywilejowanego programu.

## Konfiguracja dostępu dla każdego węzła {#configure-access-per-node}

Domyślny eksport `/` nie podnosi uprawnień demona do roota. Katalogi i pliki bez prawa odczytu zwracają błędy uprawnień. Skonfiguruj każdy węzeł niezależnie w pliku `~/.omnitron/config.json`, uruchom go ponownie w ramach standardowego kontrolowanego wdrożenia i sprawdź **Files → Node → Root**. Scal pole `files` z istniejącym obiektem JSON; zachowaj jego rolę, ustawienia uwierzytelniania i transportu. Jest to konfiguracja demona, a nie blok `daemon` w pliku `omnitron.config.ts` projektu.

```json
{
  "files": {
    "enabled": true,
    "roots": [
      { "id": "projects", "label": "Projects", "path": "/srv/projects", "protectedPaths": ["production/shared-data"] },
      { "id": "logs", "label": "Logs", "path": "/var/log", "readOnly": true }
    ]
  }
}
```

| Konfiguracja | Efekt |
| --- | --- |
| Pominięte `files` lub `files: { enabled: true }` | Dostęp administratora do katalogu głównego `/` systemu plików |
| `files.roots: [...]` | Zastąpienie ustawienia domyślnego jawnymi eksportami, maksymalnie do 32 katalogów głównych |
| `readOnly: true` dla katalogu głównego | Odmowa edycji, przesyłania, użycia jako cel kopiowania, zmiany nazwy, przenoszenia do kosza i przywracania |
| `files.roots: []` lub `files.enabled: false` | Brak eksportowanych katalogów |

Identyfikatory katalogów głównych (Root IDs) są stabilnymi identyfikatorami API; etykiety służą do prezentacji. Ścieżki muszą być bezwzględne. Ścieżki żądań względne wobec katalogu głównego odrzucają trawersowanie ścieżek (traversal), zastrzeżone nazwy tymczasowe (staging), znaki kontrolne oraz składowe będące dowiązaniami symbolicznymi. Katalogi główne są przypięte do swojej ścieżki kanonicznej oraz tożsamości systemu plików na czas życia demona. Zmiana przypiętego katalogu wymaga przeglądu konfiguracji i ponownego uruchomienia. Te mechanizmy kontrolne ograniczają klientów API; nie tworzą one piaskownicy systemu operacyjnego chroniącej przed uprzywilejowanym procesem lokalnym biorącym udział w wyścigu przy podmianie katalogu. W przypadku wrogich lokalnych obciążeń używaj tożsamości systemu operacyjnego i izolacji montowań.

Bezpieczeństwo strukturalne jest egzekwowane na każdym węźle, niezależnie od Console. Eksportowany katalog główny oraz ustalone krytyczne katalogi hosta (w tym `/etc`, `/usr`, `/var`, w systemie macOS `/System` i `/Users` oraz ich strukturalne aliasy/podkatalogi) nie mogą mieć zmienianej nazwy ani być przenoszone do kosza. Dodaj `protectedPaths` do katalogu głównego dla wpisów specyficznych dla aplikacji, używając ścieżek względnych wobec tego katalogu głównego. Chroniony wpis i jego katalogi nadrzędne nie mogą zostać przeniesione; zwykłe elementy podrzędne pozostają dostępne do przeglądania, edycji i zmiany nazwy zgodnie z istniejącymi uprawnieniami katalogu głównego. Jest to ochrona strukturalna, a nie całkowita blokada zapisu w systemie plików ani piaskownica systemu operacyjnego. Niestandardowe ścieżki uzupełniają stałe zabezpieczenia.

Zmiana nazwy zmienia jedną nazwę w tym samym katalogu nadrzędnym. Zarówno interfejs użytkownika, jak i węzeł odrzucają nazwy puste/zastrzeżone, ukośniki, znaki kontrolne oraz nazwy przekraczające 255 bajtów UTF-8. Formularz przeprowadza walidację przed wysłaniem; bezpośrednie żądania API/CLI podlegają tym samym kontrolom na węźle. Pole `protectedPaths` zwracane wraz z katalogami głównymi jest informacyjną projekcją dla interfejsu użytkownika, a nie mechanizmem autoryzacji. Starsze węzły wymagają aktualizacji backendu, aby egzekwować nową politykę.

Zapisy tymczasowe i kosz z możliwością przywracania znajdują się w prywatnym katalogu `.omnitron-files` w katalogu nadrzędnym elementu, w docelowym systemie plików. Katalog musi należeć do użytkownika demona i mieć uprawnienia 0700. Jest on ukryty na listach plików i nie można się do niego odwołać przez API. Pozwala to na eksport `/` bez wymagania uprawnień zapisu w `/` i zapobiega problemom z atomową zmianą nazwy między różnymi systemami plików.

## Protokół transferu i odzyskiwanie {#transfer-protocol-and-recovery}

`OmnitronFiles` to usługa przeznaczona dla użytkowników, współdzielona przez Console i CLI. Każda metoda publiczna wymaga uprawnień `admin`; wywołania wrażliwe ponownie weryfikują bieżącą sesję użytkownika niezależnie od buforowanej autoryzacji warstwy transportowej. Odczyty zawartości oraz intencje zapisu podlegają audytowi. Wymagane utrwalenie intencji działa w trybie fail-closed. Zawartość plików i ładunki fragmentów nie są zapisywane w szczegółach audytu.

`OmnitronFileNode` to uwierzytelniony punkt końcowy sieci mesh. Wymaga podpisanej tożsamości `service_role` z podmiotem `mesh:` i akceptuje wyłącznie typowaną unię żądań plikowych v1, nigdy dowolnych nazw RPC ani poleceń powłoki. Węzeł płaszczyzny sterowania wydziela przestrzeń nazw dla tożsamości aktora; potwierdzenia wysyłania i kosz są przypisane do tego aktora. Węzeł główny rozwiązuje zarejestrowane identyfikatory węzłów za pośrednictwem istniejącego komponentu `SlaveConnector`. Poświadczenia przeglądarkowe użytkownika nie mogą wywoływać tego wewnętrznego punktu końcowego. Transport TCP floty przekazuje zweryfikowaną tożsamość partnera do tego samego kontekstu wywołania, z którego korzystają strażnicy usług i audyt; brak tożsamości powoduje odrzucenie w trybie fail-closed.

Przyjęcie wysyłania ma klucz idempotentności generowany przez wywołującego, utrwalany przed zdalnym żądaniem rozpoczęcia, aby utrata odpowiedzi nie przydzieliła kolejnej sesji. Kopiowanie najpierw tworzy ograniczony manifest, a następnie przesyła po jednym zweryfikowanym bloku naraz. Węzeł odbierający synchronizuje bajty przed przesunięciem swojego trwałego potwierdzenia. Duplikaty ramek są akceptowane tylko wtedy, gdy ich wcześniej potwierdzona zawartość jest identyczna. Każdy blok jest chroniony sumą SHA-256; zatwierdzenie zapisuje kompletny skrót docelowy. Publikacja zwykłych plików wykorzystuje dowiązanie bez nadpisywania z prywatnego obszaru przejściowego, dzięki czemu częściowe pliki nie są widoczne pod swoją ostateczną nazwą. Utracona odpowiedź zatwierdzenia jest uzgadniana na podstawie zapisanego i-węzła docelowego oraz potwierdzenia, a nie powtarzana na ślepo jako nowa kopia.

Zwykłe transfery plików wykorzystują szeregowe ramki base64 o rozmiarze 256 KiB przez istniejące Netron RPC (`capacity = 1`), co zapewnia ograniczone zużycie pamięci i jawne przeciwciśnienie przy narzucie kodowania wynoszącym około jednej trzeciej. Dopuszczone transfery lokalnych niezmiennych archiwów negocjują ramki base64 o rozmiarze do 2 MiB (przetwarzane potokowo do `min(6, floor(4 MiB / limit))` równoległych wywołań RPC w locie z uporządkowanym trwałym zamykaniem) oraz ponowne użycie elementów TAR po stronie odbiorcy na podstawie samego skrótu do 8 MiB (`reuseArchiveChunk`). Bajty przesyłane między węzłami przechodzą obecnie przez demona koordynującego, a nie przez przeglądarkę. Bezpośrednie binarne strumienie peer-to-peer pozostają przyszłą optymalizacją protokołu, a nie obecną gwarancją.

Koordynator utrwala manifesty i postęp w istniejącym magazynie stanu demona. Zrestartowane zadania przechodzą w stan **przerwane** i wymagają jawnego wznowienia. Nowe zadania utrwalają swoje pierwotne żądanie, dzięki czemu jawne wznowienie może ponowić przerwane planowanie. Starsze zadania pozbawione tego żądania wymagają nowego kopiowania. Zapisany już plan archiwum zawsze ponownie wykorzystuje swoją dopuszczoną, niezmienną migawkę, zamiast po cichu ponownie przechwytywać zmienione pliki źródłowe. Wstrzymanie wchodzi w życie w następnym punkcie kontrolnym; blok będący w trakcie przesyłania może zostać ukończony. Bieżące uprawnienia są ponownie sprawdzane podczas planowania oraz między blokami transferu. Anulowanie usuwa niedokończony obszar przejściowy, gdy jego wynik jest znany; nigdy nie wycofuje już opublikowanych plików. Niejednoznaczne zatwierdzenie musi zostać uzgodnione przed anulowaniem.

W zwykłym trybie **Pliki** istniejące pliki docelowe nigdy nie są nadpisywane, a istniejące katalogi mogą otrzymywać dodatkowe skopiowane wpisy. Kopiowanie jest operacją wykonywaną dla każdego pliku z osobna, a nie transakcyjną migawką drzewa: zmiany w źródle powodują błąd sprawdzania wersji danego pliku, natomiast wcześniej ukończone pliki pozostają na miejscu. Zmiana katalogu źródłowego po utworzeniu manifestu nie zamienia manifestu w lustro działające na żywo.

| Ograniczenie | Bieżąca wartość |
| --- | --- |
| Edytor tekstu | 1 MiB UTF-8, 8 buforów przeglądarki |
| Katalog | 10 000 wpisów; 200 na stronę |
| Manifest kopiowania | 200 wybranych źródeł, 10 000 wpisów, 32 składowe ścieżki |
| Ładunek pliku / kopiowania | 100 GiB |
| Równoległe zadania koordynatora | 4 |
| Przygotowanie / przywracanie archiwum na węzeł | 2 / 2 |
| Równoległe żądania węzła / niedokończone zapisy | 32 / 32 |
| Przechowywane zadania | 100; ukończone/anulowane zadania z potwierdzonym czyszczeniem zwalniają miejsce |
| Potwierdzenia wysyłania / kosza na węźle | Po 1 000; niedokończone zapisy i nieprzywrócone elementy kosza nigdy nie wygasają automatycznie |
| Przenośne pobieranie w przeglądarce | 32 MiB; dla większych plików użyj CLI |

Koordynator potwierdza końcowe potwierdzenia dopiero po utrwaleniu swojego następnego kursora; zwalnia to pojemność potwierdzeń bez usuwania opublikowanych plików. Wysyłanie z przeglądarki i CLI wysyła potwierdzenie po otrzymaniu udanego zatwierdzenia. Niepotwierdzone rekordy ukończone lub przerwane mogą zostać odzyskane po 30 dniach, gdy dziennik jest pełny. Potwierdzenia przywróconego kosza mogą zostać odzyskane po zapełnieniu. Osiągnięcie limitu bez rekordów możliwych do odzyskania kończy się jawnym błędem; pliki nie są po cichu usuwane. Przywracanie uzgadnia przeniesienie, które powiodło się przed awarią potwierdzenia w dzienniku, wykorzystując pierwotną tożsamość systemu plików; niepowiązany obiekt docelowy pozostaje konfliktem. Kosz zajmuje miejsce na dysku do momentu przywrócenia lub obsłużenia przez administratora poza przestrzenią roboczą. Trwałe czyszczenie i konfigurowalne limity dyskowe nie są jeszcze zaimplementowane. Nie używaj przestrzeni roboczej jako systemu kopii zapasowych.

Postęp wysyłania i pobierania w przeglądarce jest powiązany z daną stroną; jej opuszczenie lub zamknięcie może przerwać te operacje, a odmontowanie przestrzeni roboczej (w tym po odebraniu dostępu) synchronicznie zamyka przyjmowanie transferów, dzięki czemu oczekujące obietnice nie wykonują kolejnych wywołań. Przenoszenie wielu elementów do kosza raportuje dokładny postęp częściowy (`Moved to trash: X of Y confirmed... Z not attempted`), jeśli któryś z wpisów zawiedzie w trakcie partii. Pobieranie w przeglądarce odczytuje i weryfikuje początkowy fragment nawet dla pustych (0-bajtowych) plików przy ścisłych ograniczeniach EOF i rozmiaru. Transfery między węzłami należą do demona. Jeśli wysyłanie z przeglądarki utraci odpowiedź publikacji, sprawdź wyświetlone potwierdzenie przed ponowieniem próby. Nie zakładaj, że błąd sieciowy oznacza, iż żaden plik nie został opublikowany.

## Kopiowanie katalogu przez archiwum {#copy-a-directory-through-an-archive}

Wybierz dokładnie jeden katalog, wskaż lokalizację docelową w drugim panelu i otwórz Kopiowanie.
Tryb wyjściowy jest określany jawnie:

| Tryb | Wynik |
| --- | --- |
| **Pliki** | Zwykłe kopiowanie rekurencyjne; każdy plik jest publikowany osobno |
| **Archiwum** | Nowy plik archiwum w lokalizacji docelowej, bez rozpakowywania |
| **Spakuj i przywróć** | Przesłanie i weryfikacja archiwum źródłowego, a następnie przywrócenie go do nowego folderu docelowego |

Selektor formatu pojawia się po sprawdzeniu możliwości na wybranych węzłach. Obsługiwane
adaptery obejmują TAR, TAR z kompresją gzip/bzip2/xz/Zstandard, ZIP oraz 7-Zip, gdy wymagane
kodeki przejdą test. Dostępność tworzenia archiwów jest sprawdzana w źródle;
przywracanie wymaga również dekodera po stronie docelowej. Bieżący test po stronie docelowej wymaga działającej lokalnej pary enkoder/dekoder; instalacje zawierające wyłącznie dekoder nie są ogłaszane. 7-Zip tworzy obecnie wyłącznie pliki archiwów. Formaty nigdy nie są wywnioskowywane z
rozszerzeń plików ani wyświetlane jako dostępne tylko dlatego, że istnieje plik wykonywalny.
Wybrana nazwa pliku archiwum musi kończyć się rozszerzeniem danego formatu; przywracany folder
używa zwykłej zwalidowanej nazwy. Możliwości pokazują czas swojej obserwacji i można je
ponownie sprawdzić po niedostępności węzła; zwykłe kopiowanie pozostaje dostępne.

Źródło tworzy prywatną migawkę z ograniczonym manifestem, weryfikuje każdy plik
i ponownie sprawdza drzewo przed kodowaniem. Akceptowane są wyłącznie zwykłe pliki i katalogi:
żadnych dowiązań symbolicznych, urządzeń, eksportowanych katalogów głównych ani chronionych drzew strukturalnych. Limity
wynoszą 10 000 wpisów, 32 składowe ścieżki oraz po 100 GiB dla bajtów źródłowych i zakodowanych.
Pamięć migawki źródłowej oraz zakodowane dane zajmują miejsce na dysku do momentu ukończenia lub
anulowania. Wstrzymanie zatrzymuje pracę koordynatora w punktach kontrolnych; dopuszczone już na węźle
zadania migawki/przywracania mogą zostać ukończone. Aktywne natywne zadania archiwizacji blokują także przekazanie backendu; zamknięcie anuluje je i opróżnia przed zwolnieniem ich dziennika. Anulowanie żąda czyszczenia i zachowuje
nierozstrzygniętą publikację do jawnego odzyskania.

Pliki archiwów korzystają ze zwykłego potwierdzenia atomowej publikacji pliku. Przywracane katalogi
wykorzystują wyłączną rezerwację lokalizacji docelowej oraz zapisane tożsamości systemu plików:
istniejące wpisy nigdy nie są zastępowane, a folder może stać się widoczny w trakcie publikowania jego
zweryfikowanej zawartości. **Nie** jest to atomowa zmiana nazwy drzewa. Kolejka
oznacza niepełną publikację; wznowienie uzgadnia to samo potwierdzenie zamiast
rozpoczynania kolejnego kopiowania. Odbiorcy muszą poczekać na stan **zakończone**, zanim użyją tego
folderu. Narzędzia archiwizujące generują wyłącznie bajty; nie wybierają ścieżek w systemie plików ani nie
rozpakowują wpisów archiwum bezpośrednio do katalogów publicznych. Dopuszczony manifest określa
ścieżki, długości oraz skróty. Przywrócone pliki zachowują podstawowe bity uprawnień z manifestu. Przenośne kodowanie archiwum zachowuje bity wykonywalności oraz uprawnień grupy/innych, zapewniając jednocześnie odczyt dla właściciela w przypadku plików oraz odczyt/zapis/przeszukiwanie dla właściciela w przypadku katalogów; własność, listy ACL i rozszerzone atrybuty nie są przesyłane.

Jeśli kopiowanie lub anulowanie zostało ukończone, ale nie można potwierdzić usunięcia migawki źródłowej albo
wyczyszczenia potwierdzenia docelowego, wynik pozostaje w stanie ukończone/anulowane z oznaczeniem
**oczekujące na czyszczenie**. **Ponów czyszczenie** (w CLI `files resume`) ponawia wyłącznie to czyszczenie. Nie powtarza
transferu ani nie nadpisuje lokalizacji docelowej. Takie zadania są przechowywane do momentu potwierdzenia
czyszczenia.

## CLI {#cli}

`omnitron files` korzysta z tej samej usługi. Wszystkie polecenia obsługują globalny tryb `--json`. Lokalne CLI posiada zaufaną tożsamość lokalnego gniazda; nie dziedziczy konta przeglądarkowego, więc jego własność transferów i kosza jest odrębna.

```bash
omnitron --json files roots --node local
omnitron --json files list srv --node local --root system
omnitron --json files stat srv/project/config.json --root system
omnitron --json files read srv/project/config.json --root system
omnitron --json files copy srv/project --root system \
  --to-node <registered-node-id> --to-root system --to-path srv/staging
omnitron --json files archive-formats --node <source-node> --to-node <destination-node>
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output archive --archive-name project.tar.gz
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output directory --archive-name restored-project
omnitron --json files transfers
omnitron --json files pause <transfer-id>
omnitron --json files resume <transfer-id>
omnitron --json files cancel <transfer-id>
```

`files list --after <name> --revision <version>` pobiera kolejną stronę katalogu. `files save <path> --from <local-file> --version <version>` wykonuje weryfikowany zapis; `--version new` tworzy plik bez zastępowania. Udane wykonanie `omnitron --json files save` zwraca metadane pliku wraz z jego nową rewizją. Użyj tej rewizji przy następnej weryfikowanej edycji. `files rename <path> --to <root-relative-path> --version <version>` oraz `files trash <path> --version <version>` wymagają podania jawnej zaobserwowanej wersji; lokalizacja docelowa przy zmianie nazwy musi zachować ten sam katalog nadrzędny. Do odzyskiwania użyj `files trash-list --root <id>` i `files restore <trash-id> --node <id>`. `files mkdir <path> --root <id>` tworzy katalog.

`files upload <path> --from <local-file> --root <id>` przesyła strumieniowo zweryfikowane fragmenty. `files download <path> --to <new-local-file> --root <id>` zapisuje dane w lokalnym obszarze przejściowym i odmawia nadpisania istniejącego pliku. Po niejednoznacznym wysyłaniu polecenia `files upload-status <id>`, `files upload-finish <id>` oraz `files upload-abort <id>` sprawdzają i uzgadniają jego potwierdzenie na wybranym `--node`. Zakończenie nie może opublikować niekompletnych danych; przerwanie nie może odrzucić nierozstrzygniętego potwierdzenia w trakcie zatwierdzania.

## Typowani klienci API {#typed-api-clients}

Ta sama uwierzytelniona usługa jest dostępna poprzez `IOmnitronFilesService` z
`@omnitron-dev/omnitron/dto/services`. Uzyskaj jej proxy `OmnitronFiles` za pośrednictwem
istniejącego uwierzytelnionego połączenia Netron; wywołania użytkowników wymagają tej samej aktywnej sesji administratora
co Console. Nie wywołuj wewnętrznego punktu końcowego mesh bezpośrednio.

```typescript
import type {
  IOmnitronFilesService,
  FileLocation,
  FileArchiveFormat,
  FileArchiveOptions,
  FileTransfer,
} from '@omnitron-dev/omnitron/dto/services';

async function copyFolder(
  files: IOmnitronFilesService,
  source: FileLocation,
  destination: FileLocation,
  format: FileArchiveFormat,
  name: string,
  output: FileArchiveOptions['output'],
): Promise<FileTransfer> {
  const entry = await files.stat(source);
  if (entry.kind !== 'directory') throw new Error('Select one directory');
  const capabilities = await files.archiveFormats({
    nodeId: source.nodeId, destinationNodeId: destination.nodeId,
  });
  if (!capabilities.formats.some(item => item.format === format && item.outputs.includes(output))) {
    throw new Error('The selected node pair does not support this format and output');
  }
  return files.copy({
    sources: [{ ...source, version: entry.version }],
    destination,
    archive: { format, name, output },
  });
}
```

Zwrócone zadanie jest wynikiem przyjęcia do realizacji, a nie potwierdzeniem ukończenia. Odczytuj `transfers`
i używaj `controlTransfer` do wstrzymywania, wznawiania lub anulowania. Zaczekaj na stan **zakończone** i
sprawdź `cleanupPending` osobno; `bytes === totalBytes` nie potwierdza
przywrócenia ani publikacji. Możliwości mogą zmienić się po zaobserwowaniu, dlatego przyjęcie
i wykonanie ponownie walidują wybrany format.

| Kontrakt | Znaczenie |
| --- | --- |
| `FileLocation` | Zarejestrowany węzeł, eksportowany katalog główny i ścieżka względem katalogu głównego |
| `FileRoot`, `FileEntry` | Polityka katalogu głównego oraz zaobserwowane metadane/wersja; metadane nie nadają uprawnień |
| `FileDocument` | Ograniczona zawartość UTF-8, BOM oraz wersja używana przy weryfikowanych zapisach |
| `FileArchiveCapabilities` | Zaobserwowane formaty węzła, obsługiwane tryby wyjściowe i ograniczenia |
| `FileTransfer` | Trwała faza, postęp, dowód publikacji, błędy i stan czyszczenia |

`FILE_ARCHIVE_FORMATS` wymienia formaty protokołu; nie oznacza, że są one zainstalowane
na węźle. `fileNameError` i `fileStructureError` wspierają pomocniczą walidację w UI;
węzeł niezależnie egzekwuje weryfikację nazw, struktury oraz uprawnień.

## Wzorce projektowe i punkty rozszerzeń {#design-references-and-extension-points}

Model interakcji zestawia reprezentatywne menedżery ze środowisk desktopowych, terminalowych i przeglądarkowych; nie jest to próba skatalogowania każdego menedżera plików.

| Źródło odniesienia | Zastosowana zasada |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) i [kolejka transferów](https://winscp.net/eng/docs/ui_queue) | Niezależne panele, jawne źródło/miejsce docelowe, postęp w tle |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Operacje dwupanelowe i praca serwer-serwer |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Wydajna nawigacja klawiaturą i zintegrowana edycja |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Karty, szybka nawigacja i stopniowe prezentowanie szczegółów |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Przejrzystość źródła/miejsca docelowego oraz niezależne widoki |
| [File Browser](https://github.com/filebrowser/filebrowser) i [Filestash](https://www.filestash.app/sftp-client.html) | Przeglądarkowa przestrzeń robocza łącząca nawigację, transfer i edycję |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Widoczna tożsamość zdalnego hosta podczas edycji |

Prism dostarcza karty z indywidualnymi przyciskami zamykania, widoki tabelaryczne (viewports), okna dialogowe potwierdzenia, motyw oraz układ aplikacji. MUI dostarcza tabele, menu, ścieżki nawigacyjne (breadcrumbs), responsywne okna dialogowe i dostępne kontrolki. CodeMirror dostarcza ładowany leniwie silnik edycji kodu zamiast drugiego edytora typu rich-text. Dodanie tej przestrzeni roboczej nie wymaga przebudowy żadnego współdzielonego pakietu Titan/Prism.

Dalsze prace są celowo oddzielone od kontraktu v1: bezpośredni uwierzytelniony transfer binarny, trwałe uzgadnianie przesyłania z przeglądarki, porównywanie/synchronizacja katalogów, rekurencyjne wyszukiwanie indeksowane, konfigurowalna retencja/limity kosza, bogatsze kodeki podglądu oraz opcjonalne delegowane uprawnienia agentów dla poszczególnych katalogów głównych. Dostęp agenta musi stanowić jawne ograniczenie uprawnień człowieka, a nie token administratora przekazany do SDK dostawcy. Zobacz [architekturę agentów](./agents.md) oraz [dostęp](./access.md).

Aktywne migawki archiwów i zadania przywracania blokują przekazanie kontroli backendu do momentu ich zakończenia. Zamykanie demona anuluje i opróżnia ich podprocesy przed zamknięciem prywatnego magazynu tymczasowego.
