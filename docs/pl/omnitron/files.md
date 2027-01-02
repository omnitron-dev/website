---
id: "pl/omnitron/files"
slug: "/pl/docs/omnitron/files"
title: "Obszar roboczy plików"
description: "Przeglądaj, edytuj i przesyłaj pliki między węzłami Omnitron za pomocą tego samego audytowanego kontraktu Console i CLI."
locale: "pl"
canonicalId: "omnitron/files"
canonicalSha256: "6e49e64f20ff2a74"
---

# Obszar roboczy plików {#file-workspace}

Otwórz sekcję **Pliki** w Console. Oba panele, **A** i **B**, otwierają się na lokalnym demonie. Każdy panel może zawierać karty dla lokalnych i zdalnych lokalizacji. Otwarcie sekcji Pliki nie nawiązuje połączenia ze zdalnym systemem plików. Węzeł musi mieć uruchomionego zgodnego demona Omnitron. Po aktualizacji węzła lub zmianie polityki użyj przycisku **Odśwież** w panelu, aby ponownie wczytać dostępne katalogi główne i zawartość katalogu. Błędy połączenia i uprawnień pozostają widoczne do czasu pomyślnej ponownej próby; niedostępny węzeł nie jest traktowany jako pusty system plików. Operacje na plikach korzystają z uwierzytelnionej sieci Netron; nie wymagają serwera SFTP ani poświadczeń SSH przechowywanych w przeglądarce.

**Lokalny oznacza host demona.** Wysyłanie i pobieranie odnoszą się do komputera, na którym działa przeglądarka. Wybór projektu nie ogranicza uprawnień do systemu plików: jest to obszar roboczy administratora.

## Zacznij od lokalizacji {#start-with-a-location}

1. Aby pracować lokalnie, przejdź do wybranej ścieżki bezpośrednio w dowolnym panelu. Aby otworzyć inną lokalizację, kliknij **+** w tym panelu i wybierz węzeł. Aby porównać dwa katalogi na tym samym węźle, wybierz ten węzeł ponownie. Klawisz Escape anuluje operację bez otwierania karty i bez odczytu zdalnego systemu plików.
2. Węzeł eksportujący jeden obszar plików otwiera go bezpośrednio. Domyślny **System plików** to `/` na hoście demona, w granicach jego uprawnień w systemie operacyjnym. Jeżeli węzeł eksportuje kilka obszarów, wybierz jeden z nich; obszary tylko do odczytu są odpowiednio oznaczone. Karta przechowuje swój węzeł, obszar oraz historię katalogów. Aby zmienić węzeł lub obszar, otwórz kolejną kartę. Jeśli dostęp do obszaru zostanie cofnięty, karta zgłosi ten fakt i nie przełączy się na inny obszar.
3. Otwórz katalog, klikając jego nazwę albo naciskając Enter lub Right. Każda lista katalogu innego niż katalog główny zawiera wpis **..**; naciśnięcie na nim Enter lub Left powoduje powrót do katalogu nadrzędnego. Wiersz katalogu nadrzędnego pozostaje dostępny w pustych i odfiltrowanych katalogach i nigdy nie jest celem zaznaczenia ani operacji modyfikacji. Do nawigacji używaj ścieżki okruszkowej, przycisków Wstecz/Dalej, Nadrzędny albo edytora ścieżki. Każdy panel obsługuje osiem niezależnie nawigowalnych kart.
4. Zaznaczaj wpisy za pomocą pól wyboru lub klawisza Space; Shift+kliknięcie zaznacza zakres. Kompaktowy pasek narzędzi nawigacji stale pokazuje kierunek kopiowania jako **A → B** lub **B → A** i udostępnia akcje ikonowe z etykietami: Nowy folder, Wyślij oraz fokus panelu. Kopiowanie najpierw wyświetla podgląd dokładnego źródła i miejsca docelowego, zanim uruchomi zadanie demona.
5. Otwórz **Transfery**, aby sprawdzić fazę, postęp plików/bajtów, bieżącą ścieżkę, błędy oraz akcje Wstrzymaj/Wznów/Anuluj. Dla zaznaczonego katalogu okno dialogowe kopiowania oferuje również opcje Archiwum oraz Spakuj i przywróć. Kolejka rozróżnia migawkę źródła, kodowanie, transfer zakodowanych bajtów, odtwarzanie i publikację; samo przesłanie bajtów nie oznacza, że miejsce docelowe jest gotowe.

W wąskich oknach przełącznik A/B wyświetla po jednym panelu naraz bez usuwania drugiego panelu. W szerszych oknach przeciągnij separator albo ustaw na nim fokus i naciskaj Left/Right, aby dopasować szerokości. Listy przewijają się wewnątrz panelu. Strony katalogu zawierają do 200 wpisów; przycisk **Załaduj kolejne 200 wpisów** rozszerza bieżącą listę. Filtrowanie i sortowanie dotyczą załadowanych wpisów; katalogi są sortowane jako pierwsze. Ukryte wpisy są dostępne w menu panelu.

| Skrót, gdy fokus znajduje się wewnątrz panelu | Akcja |
| --- | --- |
| Tab / Shift+Tab | Przełączenie paneli plików po wejściu za pomocą klawiatury lub wskaźnika |
| Escape | Przełączenie między listą a narzędziami panelu; Tab w narzędziach działa jak w zwykłych kontrolkach |
| F6 / Shift+F6 | Opuszczenie panelu i przejście do następnego/poprzedniego regionu Console |
| Enter / Space | Otwarcie / zaznaczenie wpisu z fokusem |
| Left / Right | Katalog nadrzędny / otwarcie katalogu z fokusem |
| Up / Down | Przesunięcie fokusu wiersza |
| Alt+Left / Alt+Right / Alt+Up | Wstecz / dalej / katalog nadrzędny |
| Ctrl/Command+L | Edycja ścieżki względem katalogu głównego |
| F2 / F4 / F5 | Zmiana nazwy / edycja / podgląd kopiowania do drugiego panelu |
| Delete | Podgląd przenoszenia zaznaczonych wpisów do kosza |

Wejście z paska bocznego za pomocą klawiatury przenosi fokus na ten sam element listy co wejście wskaźnikiem. Kliknięcie pola lub selektora zachowuje natywne zachowanie wprowadzania; okna dialogowe i edytor przejmują własne klawisze. Aktywny kursor jest wyświetlany wyłącznie w swoim panelu, niezależnie od zaznaczonych plików. Przytrzymanie klawiszy nawigacji powtarza przesuwanie między wierszami.

Menu paneli udostępniają również opcje Nowy plik, Nowy folder, Wyślij, Pobierz oraz Przywróć z kosza. Dowiązania symboliczne są wyświetlane, ale system za nimi nie podąża; przejdź bezpośrednio do rzeczywistej ścieżki docelowej. Pliki specjalne, gniazda i urządzenia nie są otwierane jako zwykła zawartość.

## Edycja bez utraty zmian innego autora {#edit-without-losing-another-writers-change}

Edytor ładuje się na żądanie i obsługuje pliki UTF-8 o rozmiarze do 1 MiB, osiem buforów, wyszukiwanie/zamianę, cofanie zmian, numerację wierszy oraz podświetlanie składni JSON/JavaScript/TypeScript. Skrót Ctrl/Command+S zapisuje zmodyfikowany bufor z prawem zapisu. Zmiana motywu, zawijania wierszy, etykiety języka i trybu tylko do odczytu zachowuje instancję CodeMirror, pozycję kursora oraz historię cofania. Edytor ustawia fokus na aktywnym dokumencie, wyświetla wiersz/kolumnę oraz długość zaznaczenia i oferuje kontrolkę zawijania długich wierszy. F6 przełącza cyklicznie między kartami, narzędziami i dokumentem wewnątrz okna dialogowego; Escape może zminimalizować edytor bez usuwania buforów. Bufory pozostają w pamięci, gdy edytor jest zminimalizowany lub przejdziesz do innej sekcji Console; zamknięcie lub przeładowanie strony wyświetla ostrzeżenie o niezapisanych buforach. Są one czyszczone przy wylogowaniu i nie są przechowywane w pamięci przeglądarki.

Zapis wymaga wersji zwróconej podczas odczytu. Nieaktualna wersja jest odrzucana, a bufor pozostaje nienaruszony. Opcja **Zapisz kopię** tworzy plik pod inną nazwą bez nadpisywania istniejącego. **Przeładuj** wymaga potwierdzenia przed zastąpieniem bieżącego bufora. Zamknięcie zmodyfikowanego bufora wymaga potwierdzenia. Zmiana nazwy pliku lub jego katalogu nadrzędnego w obrębie obszaru roboczego aktualizuje lokalizacje otwartych buforów bez utraty niezapisanego tekstu; wersja już nieaktualna pozostaje nieaktualna. Znacznik UTF-8 BOM oraz jednolite zakończenia wierszy LF/CRLF/CR są zachowywane. Pliki o mieszanych zakończeniach wierszy są wyświetlane w trybie podglądu tylko do odczytu. W przypadku danych binarnych i większych plików należy używać transferów lub pobierania.

Przygotowany zwykły plik jest synchronizowany przed atomową publikacją. Istniejące pliki tekstowe zachowują właściciela, grupę oraz podstawowe bity uprawnień. Listy ACL, rozszerzone atrybuty, układ plików rzadkich (sparse) oraz relacje dowiązań twardych nie są zachowywane podczas zastępowania tekstu ani kopiowania. Sprawdzanie wersji serializuje zapisy wykonywane przez Omnitron, ale nie stanowi systemowej operacji compare-and-swap względem niezależnych procesów. Unikaj jednoczesnej edycji tego samego pliku za pomocą innego uprzywilejowanego programu.

## Konfiguracja dostępu dla każdego węzła {#configure-access-per-node}

Domyślny eksport `/` nie podnosi uprawnień demona do użytkownika root. Katalogi i pliki bez prawa odczytu zwracają błędy uprawnień. Skonfiguruj każdy węzeł niezależnie w pliku `~/.omnitron/config.json`, zrestartuj go w ramach standardowego kontrolowanego wdrożenia i sprawdź widok **Pliki → Węzeł → Katalog główny**. Połącz pole `files` z istniejącym obiektem JSON; zachowaj ustawienia roli, uwierzytelniania i transportu. Jest to konfiguracja demona, a nie blok `daemon` w pliku `omnitron.config.ts` projektu.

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
| Brak pola `files` lub `files: { enabled: true }` | Dostęp administratora do katalogu głównego systemu plików `/` |
| `files.roots: [...]` | Zastąpienie domyślnego ustawienia jawnymi eksportami, maksymalnie 32 katalogi główne |
| `readOnly: true` dla katalogu głównego | Zablokowanie edycji, wysyłania, użycia jako celu kopiowania, zmiany nazwy, przenoszenia do kosza i przywracania |
| `files.roots: []` lub `files.enabled: false` | Brak eksportowanych katalogów |

Identyfikatory katalogów głównych są stabilnymi identyfikatorami API; etykiety służą wyłącznie do prezentacji. Ścieżki muszą być bezwzględne. Ścieżki żądań podawane względem katalogu głównego odrzucają przechodzenie w górę drzewa (traversal), zarezerwowane nazwy tymczasowe, znaki sterujące oraz komponenty będące dowiązaniami symbolicznymi. Katalogi główne są przypięte do swojej ścieżki kanonicznej i tożsamości systemu plików na cały czas działania demona. Zmiana przypiętego katalogu wymaga przeglądu konfiguracji i restartu. Kontrole te ograniczają klientów API; nie stanowią piaskownicy systemu operacyjnego chroniącej przed lokalnym uprzywilejowanym procesem wykonującym wyścig przy podmianie katalogu. W przypadku niezaufanych lokalnych obciążeń stosuj izolację tożsamości lub punktów montowania w systemie operacyjnym.

Bezpieczeństwo strukturalne jest egzekwowane na każdym węźle, niezależnie od Console.
Wyeksportowany katalog główny oraz stałe krytyczne katalogi hosta (w tym `/etc`,
`/usr`, `/var`, katalogi `/System` i `/Users` w systemie macOS oraz ich strukturalne
aliasy/podkatalogi) nie mogą zostać przemianowane ani przeniesione do kosza. Dodaj
`protectedPaths` do katalogu głównego dla wpisów specyficznych dla aplikacji, używając
ścieżek względem katalogu głównego. Chronionego wpisu ani jego katalogów nadrzędnych
nie można przenosić; zwykłe elementy podrzędne pozostają dostępne do przeglądania,
edycji i zmiany nazwy zgodnie z obowiązującymi uprawnieniami katalogu głównego.
Jest to ochrona strukturalna, a nie ogólna blokada zapisu w systemie plików ani
piaskownica systemu operacyjnego. Niestandardowe ścieżki uzupełniają stałe zabezpieczenia.

Operacja zmiany nazwy modyfikuje jedną nazwę w tym samym folderze macierzystym.
UI oraz węzeł odrzucają puste i zarezerwowane nazwy, ukośniki, znaki sterujące
oraz ciągi przekraczające 255 bajtów UTF-8. Formularz przeprowadza walidację przed
wysłaniem; bezpośrednie żądania API/CLI podlegają tym samym sprawdzeniom po stronie
węzła. Pole `protectedPaths` zwracane wraz z katalogami głównymi jest pomocniczą
projekcją dla UI, a nie mechanizmem autoryzacji. Starsze węzły wymagają aktualizacji
backendu, aby egzekwować nową politykę.

Zapisy tymczasowe oraz odzyskiwalny kosz znajdują się w prywatnym katalogu `.omnitron-files` wewnątrz katalogu nadrzędnego danego elementu, w docelowym systemie plików. Katalog ten musi należeć do użytkownika demona i mieć uprawnienia 0700. Jest on ukryty na listach i nie można się do niego odwoływać przez API. Pozwala to na eksport `/` bez wymagania prawa zapisu w `/`, a także eliminuje problemy z atomową zmianą nazwy między różnymi systemami plików.

## Protokół transferu i odzyskiwanie {#transfer-protocol-and-recovery}

`OmnitronFiles` to usługa przeznaczona dla użytkowników, współdzielona przez Console i CLI. Każda metoda publiczna wymaga uprawnienia `admin`; wrażliwe wywołania ponownie weryfikują bieżącą sesję użytkownika niezależnie od buforowanej autoryzacji warstwy transportowej. Odczyty zawartości oraz intencje zapisu podlegają audytowi. Wymagane trwałe zapisywanie intencji działa w trybie fail-closed. Zawartość plików i ładunki porcji danych (chunk) nie są zapisywane w szczegółach zdarzeń audytu.

`OmnitronFileNode` to uwierzytelniony punkt końcowy sieci mesh. Wymaga on podpisanej tożsamości `service_role` z podmiotem `mesh:` i udostępnia operacje `invoke` (typowaną unię żądań plikowych v1, nigdy dowolnych nazw RPC ani poleceń powłoki) oraz `confirmArchiveRetirement` (powiadomienie po stronie odbiorcy przeznaczone wyłącznie dla węzłów podrzędnych (slave), weryfikujące wycofane archiwa transferowe po potwierdzonej promocji wydania na kontrolerze). Węzeł płaszczyzny sterowania wydziela przestrzeń nazw dla tożsamości aktora; pokwitowania przesyłania oraz kosz należą do tego aktora. Węzeł główny (master) rozwiązuje zarejestrowane identyfikatory węzłów za pośrednictwem istniejącego `SlaveConnector`. Poświadczenia użytkownika z przeglądarki nie mogą wywoływać tego punktu końcowego sieci mesh. Transport TCP floty przekazuje zweryfikowaną tożsamość partnera do tego samego kontekstu wywołania, który jest używany przez strażników usług i audyt; brak tożsamości kończy się odrzuceniem operacji w trybie fail-closed.

Przyjęcie przesyłania (upload) posiada klucz idempotentności wygenerowany przez wywołującego, utrwalany przed zdalnym żądaniem rozpoczęcia, tak aby utracona odpowiedź nie przydzielała kolejnej sesji. Kopiowanie najpierw tworzy ograniczony manifest, a następnie przesyła po jednym zweryfikowanym bloku naraz. Węzeł odbierający synchronizuje bajty przed przesunięciem swojego trwałego potwierdzenia. Zduplikowane ramki są akceptowane tylko wtedy, gdy ich wcześniej potwierdzona zawartość jest zgodna. Każdy blok jest chroniony przez SHA-256; zatwierdzenie (commit) zapisuje pełny skrót pliku docelowego. Publikacja zwykłych plików używa dowiązania bez nadpisywania z prywatnego obszaru tymczasowego (staging), dzięki czemu częściowe pliki nie są widoczne pod swoją ostateczną nazwą. Utracona odpowiedź zatwierdzenia jest uzgadniana względem zapisanego inode i pokwitowania docelowego, a nie bezkrytycznie powtarzana jako nowa kopia.

Zwykłe transfery plików wykorzystują szeregowe ramki base64 o rozmiarze 256 KiB w istniejącym RPC Netron (`capacity = 1`), zapewniając ograniczoną pamięć i jawny mechanizm backpressure przy około jednej trzeciej narzutu związanego z kodowaniem. Zatwierdzone lokalne transfery niezmiennych archiwów negocjują ramki base64 o rozmiarze do 2 MiB (przetwarzane potokowo do `min(6, floor(4 MiB / limit))` aktywnych wywołań RPC z uporządkowanym, trwałym wycofywaniem) oraz ponowne użycie składowych archiwum TAR (do 8 MiB) po stronie odbiorcy wyłącznie na podstawie skrótu (`reuseArchiveChunk`). Bajty przesyłane między węzłami przechodzą obecnie przez demon koordynujący, a nie przez przeglądarkę. Bezpośrednie binarne strumienie między węzłami pozostają przyszłymi optymalizacjami protokołu, a nie obecnymi gwarancjami.

Koordynator utrwala manifesty i postęp w istniejącym magazynie stanu demona. Zrestartowane zadania przechodzą w stan **przerwane** i wymagają jawnego użycia opcji Wznów. Nowe zadania zapisują swoje oryginalne żądanie, dzięki czemu jawne wznowienie może ponowić przerwane planowanie. Starsze zadania bez tego żądania wymagają utworzenia nowej kopii. Już zapisany plan archiwum zawsze ponownie wykorzystuje swoją przyjętą niezmienną migawkę (snapshot), zamiast po cichu ponownie przechwytywać zmienione pliki źródłowe. Wstrzymanie jest stosowane w następnym punkcie kontrolnym; aktualnie przesyłany blok może się zakończyć. Bieżące uprawnienia są ponownie sprawdzane podczas planowania oraz między blokami transferu. Anulowanie usuwa niedokończony obszar tymczasowy (staging), gdy jego stan jest znany; nigdy nie wycofuje już opublikowanych plików. Niejednoznaczne zatwierdzenie musi zostać uzgodnione przed anulowaniem.

W zwykłym trybie **Pliki** istniejące pliki docelowe nigdy nie są nadpisywane, a istniejące katalogi mogą przyjmować dodatkowe kopiowane wpisy. Kopiowanie jest operacją wykonywaną osobno dla każdego pliku, a nie transakcyjną migawką całego drzewa: zmiany źródła powodują niepowodzenie kontroli wersji danego pliku, natomiast wcześniej ukończone pliki pozostają. Zmiana zawartości katalogu źródłowego po utworzeniu manifestu nie zamienia manifestu w lustro aktualizowane na żywo.

| Limit | Bieżąca wartość |
| --- | --- |
| Edytor tekstu | 1 MiB UTF-8, 8 buforów przeglądarki |
| Katalog | 10 000 wpisów; 200 na stronę |
| Manifest kopiowania | 200 wybranych źródeł, 10 000 wpisów, 32 segmenty ścieżki |
| Rozmiar pliku / ładunku kopiowania | 100 GiB |
| Współbieżne zadania koordynatora | 4 |
| Przygotowanie / przywracanie archiwum na węzeł | 2 / 2 |
| Współbieżne żądania węzła / niedokończone zapisy | 32 / 32 |
| Przechowywane zadania | 100; zakończone/anulowane zadania z potwierdzonym czyszczeniem zwalniają miejsce (oczekujące pokwitowania transferu katalogów są zachowywane podczas usuwania starszych wpisów) |
| Pokwitowania przesyłania / kosza na węzeł | po 1000; niedokończone zapisy i nieprzywrócony kosz nigdy nie wygasają automatycznie |
| Przenośne pobieranie w przeglądarce | 32 MiB; dla większych plików użyj CLI |

Koordynator potwierdza końcowe pokwitowania dopiero po zapisaniu swojego następnego kursora; zwalnia to pojemność pokwitowań bez usuwania opublikowanych plików. Przesyłanie z przeglądarki i CLI wysyła potwierdzenie po otrzymaniu pomyślnego zatwierdzenia. Niepotwierdzone pokwitowania dla zakończonych lub przerwanych operacji można odzyskać po 30 dniach, gdy dziennik jest pełny. Pokwitowania przywróconego kosza można odzyskać po zapełnieniu limitu. Osiągnięcie limitu bez rekordów możliwych do odzyskania kończy się jawnym błędem; pliki nie są po cichu usuwane. Przywracanie uzgadnia przeniesienie, które powiodło się przed niepowodzeniem potwierdzenia w dzienniku, wykorzystując oryginalną tożsamość systemu plików; niepowiązany obiekt w miejscu docelowym pozostaje konfliktem. Kosz zajmuje miejsce na dysku do momentu przywrócenia lub ręcznej obsługi przez administratora poza przestrzenią roboczą. Trwałe usuwanie oraz konfigurowalne limity dyskowe nie są jeszcze zaimplementowane. Nie używaj przestrzeni roboczej jako systemu kopii zapasowych.

Postęp przesyłania i pobierania w przeglądarce należy do danej strony; jej opuszczenie lub zamknięcie może przerwać te operacje, a odmontowanie przestrzeni roboczej (w tym po odebraniu dostępu) synchronicznie zamyka przyjmowanie transferów, aby oczekujące obietnice (promises) nie wykonywały kolejnych wywołań. Przenoszenie wielu elementów do kosza raportuje dokładny częściowy postęp (`Moved to trash: X of Y confirmed... Z not attempted`), jeśli wpis nie powiedzie się w trakcie partii. Pobieranie w przeglądarce odczytuje i weryfikuje początkową porcję nawet dla pustych (0-bajtowych) plików przy zachowaniu ścisłych limitów EOF i rozmiaru. Transfery między węzłami są zarządzane przez demona. Gdy przesyłanie w przeglądarce utraci odpowiedź publikacji, sprawdź wyświetlone pokwitowanie przed ponowną próbą. Nie zakładaj, że błąd sieci oznacza, że plik nie został opublikowany.

## Kopiowanie katalogu za pośrednictwem archiwum {#copy-a-directory-through-an-archive}

Zaznacz dokładnie jeden katalog, wybierz miejsce docelowe w drugim panelu i otwórz okno Kopiuj.
Tryb wyjściowy jest jawny:

| Tryb | Wynik |
| --- | --- |
| **Pliki** | Zwykłe kopiowanie rekurencyjne; każdy plik jest publikowany osobno |
| **Archiwum** | Nowy plik archiwum w miejscu docelowym, bez rozpakowywania |
| **Spakuj i przywróć** | Archiwum źródłowe przesłane i zweryfikowane, a następnie przywrócone do nowego folderu docelowego |

Selektor formatu pojawia się po zakończeniu testu możliwości na wybranych węzłach. Obsługiwane
adaptery obejmują TAR, TAR kompresowany gzip/bzip2/xz/Zstandard, ZIP oraz 7-Zip, gdy wymagane
kodeki pomyślnie przejdą test. Dostępność archiwizacji jest sprawdzana na źródle;
przywracanie wymaga również dekodera na węźle docelowym. Obecny test węzła docelowego wymaga działającej lokalnej pary koder/dekoder; instalacje zawierające wyłącznie dekoder nie są ogłaszane. 7-Zip obecnie tworzy wyłącznie pliki archiwów. Formaty nigdy nie są wnioskowane na podstawie
rozszerzeń plików ani wyświetlane jako dostępne tylko dlatego, że plik wykonywalny istnieje.
Wybrana nazwa pliku archiwum musi kończyć się rozszerzeniem danego formatu; przywrócony folder
używa zwykłej, zweryfikowanej nazwy. Możliwości pokazują czas swojej obserwacji i można je
ponownie sprawdzić po niedostępności węzła; zwykłe kopiowanie pozostaje dostępne.

Źródło tworzy prywatną migawkę z ograniczonym manifestem, weryfikuje każdy plik
i ponownie sprawdza drzewo przed kodowaniem. Akceptowane są wyłącznie zwykłe pliki i katalogi: bez dowiązań symbolicznych, urządzeń, eksportowanych katalogów głównych ani chronionych drzew strukturalnych. Limity
wynoszą 10 000 wpisów, 32 segmenty ścieżki oraz po 100 GiB dla danych źródłowych i zakodowanych.
Magazyn migawki źródłowej oraz zakodowane dane zajmują miejsce na dysku do momentu ukończenia lub
anulowania. Wstrzymanie zatrzymuje pracę koordynatora w punktach kontrolnych; już przyjęte zadania
tworzenia migawki lub przywracania na węźle mogą się zakończyć. Aktywne natywne zadania archiwizacji blokują również przekazanie backendu; zamknięcie anuluje je i czeka na ich zakończenie (drain) przed zwolnieniem ich dziennika. Anulowanie żąda czyszczenia i zachowuje
nierozwiązaną publikację do jawnego odzyskania.

Pliki archiwów używają zwykłego atomowego pokwitowania publikacji pliku. Przywracane katalogi
korzystają z wyłącznej rezerwacji miejsca docelowego oraz zapisanych tożsamości systemu plików:
istniejące wpisy nigdy nie są zastępowane, a folder może stać się widoczny w trakcie publikowania jego
zweryfikowanej zawartości. **Nie** jest to atomowa zmiana nazwy drzewa. Potwierdzone
przesyłanie katalogów przez sieć mesh do `~/.omnitron/releases/<release>` (gdy zmienna
`OMNITRON_RELEASES_DIR` nie jest ustawiona) zapisuje również prywatne pokwitowania fizycznej publikacji
(`files:release-ack:<uploadId>`), dzięki czemu kontroler może później powiadomić bezczynne węzły podrzędne (slave) za pomocą
`OmnitronFileNode.confirmArchiveRetirement`, aby bezpiecznie odzyskać miejsce zajmowane przez zastąpione archiwa
wydań po potwierdzonej promocji. Kolejka
oznacza niekompletną publikację; Wznów uzgadnia to samo pokwitowanie zamiast
rozpoczynać kolejną kopię. Konsumenci muszą poczekać na stan **zakończone**, zanim użyją tego
folderu. Narzędzia archiwizacji emitują wyłącznie bajty; nie wybierają ścieżek w systemie plików ani nie
rozpakowują wpisów archiwum do publicznych katalogów. Przyjęty manifest określa
ścieżki, długości oraz skróty. Przywrócone pliki zachowują podstawowe bity uprawnień z manifestu. Przenośne kodowanie archiwum zachowuje bity wykonywalności, grupy i pozostałych użytkowników, zapewniając jednocześnie odczyt dla właściciela w przypadku plików oraz odczyt, zapis i przeszukiwanie dla właściciela w przypadku katalogów; własność, listy ACL i atrybuty rozszerzone nie są przesyłane.

Jeśli kopiowanie lub anulowanie zostało zakończone, ale nie można potwierdzić usunięcia migawki źródłowej lub
czyszczenia pokwitowania docelowego, wynik pozostaje zakończony/anulowany ze statusem
**oczekujące na czyszczenie**. **Ponów czyszczenie** (w CLI `files resume`) ponawia wyłącznie to czyszczenie. Nie powtarza
transferu ani nie nadpisuje miejsca docelowego. Takie zadania są zachowywane do momentu potwierdzenia
czyszczenia.

## Interfejs CLI {#cli}

`omnitron files` korzysta z tej samej usługi. Wszystkie polecenia obsługują globalny tryb `--json`. Lokalne CLI posiada zaufaną tożsamość lokalnego gniazda; nie dziedziczy konta z przeglądarki, dlatego jego własność transferów i kosza jest odrębna.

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

`files list --after <name> --revision <version>` żąda następnej strony katalogu. `files save <path> --from <local-file> --version <version>` wykonuje zapis z weryfikacją wersji; `--version new` tworzy plik bez zastępowania. Pomyślne `omnitron --json files save` zwraca metadane pliku wraz z jego nową rewizją. Użyj tej rewizji przy kolejnej edycji z weryfikacją. `files rename <path> --to <root-relative-path> --version <version>` oraz `files trash <path> --version <version>` wymagają jawnej zaobserwowanej wersji; docelowa ścieżka zmiany nazwy musi pozostać w tym samym folderze macierzystym. Do odzyskiwania użyj `files trash-list --root <id>` i `files restore <trash-id> --node <id>`. `files mkdir <path> --root <id>` tworzy katalog.

`files upload <path> --from <local-file> --root <id>` przesyła strumieniowo zweryfikowane porcje danych (chunk). `files download <path> --to <new-local-file> --root <id>` zapisuje dane lokalnie w obszarze tymczasowym i odmawia nadpisywania. Po niejednoznacznym przesyłaniu polecenia `files upload-status <id>`, `files upload-finish <id>` oraz `files upload-abort <id>` sprawdzają lub uzgadniają jego pokwitowanie na wybranym `--node`. Zakończenie (finish) nie może opublikować niekompletnych danych; przerwanie (abort) nie może odrzucić nierozwiązanego pokwitowania w trakcie zatwierdzania.

## Typowane klienty API {#typed-api-clients}

Ta sama uwierzytelniona usługa jest dostępna przez `IOmnitronFilesService` z
`@omnitron-dev/omnitron/dto/services`. Uzyskaj jej proxy `OmnitronFiles` za pośrednictwem
istniejącego uwierzytelnionego połączenia Netron; wywołania wykonywane przez użytkownika
wymagają tej samej aktywnej sesji administratora co Console. Nie wywołuj bezpośrednio
wewnętrznego punktu końcowego mesh.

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

Zwrócone zadanie stanowi wynik przyjęcia do realizacji, a nie potwierdzenie ukończenia.
Odczytuj `transfers` i używaj `controlTransfer` do wstrzymywania, wznawiania lub
anulowania. Poczekaj na stan **completed** i oddzielnie sprawdź `cleanupPending`;
równość `bytes === totalBytes` nie potwierdza przywrócenia ani publikacji. Możliwości
węzła mogą ulec zmianie po ich odczycie, dlatego etapy przyjęcia oraz wykonania ponownie
weryfikują wybrany format.

| Kontrakt | Znaczenie |
| --- | --- |
| `FileLocation` | Zarejestrowany węzeł, wyeksportowany katalog główny oraz ścieżka względna względem tego katalogu |
| `FileRoot`, `FileEntry` | Polityka katalogu głównego oraz zaobserwowane metadane i wersja; metadane nie nadają uprawnień |
| `FileDocument` | Ograniczona zawartość UTF-8, znacznik BOM i wersja używane do weryfikowanych zapisów |
| `FileArchiveCapabilities` | Zaobserwowane formaty węzła, obsługiwane tryby wyjściowe i ograniczenia |
| `FileTransfer` | Trwała faza, postęp, dowód publikacji, błędy i stan czyszczenia |

`FILE_ARCHIVE_FORMATS` wymienia formaty protokołu, ale nie oznacza, że są one
zainstalowane na węźle. `fileNameError` i `fileStructureError` wspierają pomocniczą
walidację w UI; węzeł niezależnie egzekwuje sprawdzanie nazw, struktury i uprawnień.

## Odniesienia projektowe i punkty rozszerzeń {#design-references-and-extension-points}

Model interakcji zestawia reprezentatywne menedżery ze środowisk desktopowych, terminalowych i przeglądarkowych; nie stanowi pełnego spisu wszystkich menedżerów plików.

| Odniesienie | Zastosowana zasada |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) i [kolejka transferów](https://winscp.net/eng/docs/ui_queue) | Niezależne panele, jawne źródło i miejsce docelowe, postęp w tle |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Operacje dwupanelowe i praca między serwerami |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Wydajna nawigacja klawiaturowa i zintegrowana edycja |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Karty, szybka nawigacja i stopniowe ujawnianie szczegółów |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Czytelny podział na źródło i cel oraz niezależne widoki |
| [File Browser](https://github.com/filebrowser/filebrowser) i [Filestash](https://www.filestash.app/sftp-client.html) | Przeglądarkowa przestrzeń robocza łącząca nawigację, transfer i edycję |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Widoczna tożsamość zdalnego środowiska podczas edycji |

Prism dostarcza karty z indywidualnymi przyciskami zamykania, obszary wyświetlania tabel, okna dialogowe potwierdzenia, motyw oraz układ aplikacji. MUI zapewnia tabele, menu, ścieżkę nawigacji (breadcrumbs), responsywne okna dialogowe i kontrolki zgodne z wymaganiami dostępności. CodeMirror dostarcza leniwie ładowany silnik edycji kodu zamiast drugiego edytora tekstu sformatowanego. Dodanie przestrzeni roboczej nie wymaga przebudowy żadnego współdzielonego pakietu Titan/Prism.

Przyszłe prace są celowo oddzielone od kontraktu v1: bezpośredni uwierzytelniony transfer binarny, trwałe uzgadnianie plików przesyłanych z przeglądarki, porównywanie i synchronizacja katalogów, rekurencyjne wyszukiwanie indeksowane, konfigurowalna retencja i limity miejsca w koszu, bogatszy zestaw kodeków podglądu oraz opcjonalne delegowane uprawnienia agentów na poziomie katalogu głównego. Dostęp agenta musi stanowić jawne zawężenie uprawnień użytkownika, a nie token administratora przekazany do SDK dostawcy. Zobacz [architekturę agentów](./agents.md) oraz [dostęp](./access.md).

Aktywne migawki archiwów oraz zadania przywracania blokują przekazanie obsługi backendu do czasu ich zakończenia. Zamykanie demona anuluje ich podprocesy i oczekuje na ich zakończenie przed zamknięciem prywatnego magazynu tymczasowego.
