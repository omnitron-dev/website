---
id: "pl/omnitron/files"
slug: "/pl/docs/omnitron/files"
title: "Obszar roboczy plików"
description: "Przeglądaj, edytuj i przesyłaj pliki między węzłami Omnitron w oparciu o ten sam audytowany kontrakt Console i CLI."
locale: "pl"
canonicalId: "omnitron/files"
canonicalSha256: "22694c56932a3b14"
---

# Obszar roboczy plików {#file-workspace}

Otwórz **Files** w Console. Panele **A** i **B** otwierają się na lokalnym demonie. Każdy panel może zawierać karty dla lokalnych i zdalnych lokalizacji. Samo otwarcie sekcji Files nie nawiązuje połączenia ze zdalnym systemem plików. Węzeł musi mieć uruchomionego kompatybilnego demona Omnitron. Po aktualizacji węzła lub zmianie polityki użyj przycisku **Refresh** w panelu, aby przeładować dostępne katalogi główne i listę katalogu. Błędy połączenia i uprawnień pozostają widoczne do czasu pomyślnego ponowienia próby; niedostępny węzeł nie jest traktowany jako pusty system plików. Operacje na plikach korzystają z uwierzytelnionej sieci mesh Netron; serwer SFTP ani poświadczenia SSH przechowywane w przeglądarce nie są wymagane.

**Lokalny oznacza hosta demona.** Wysyłanie (Upload) i pobieranie (Download) odnoszą się do komputera, na którym działa przeglądarka. Wybór projektu nie ogranicza uprawnień do systemu plików: jest to obszar roboczy administratora.

## Zacznij od lokalizacji {#start-with-a-location}

1. Aby pracować lokalnie, od razu przejdź do nawigacji w dowolnym panelu. Aby otworzyć inną lokalizację, naciśnij **+** w tym panelu i wybierz węzeł. Aby porównać dwa katalogi na tym samym węźle, wybierz ten węzeł ponownie. Klawisz Escape anuluje wybór bez otwierania karty ani odczytu zdalnego systemu plików.
2. Węzeł udostępniający jeden obszar plików otwiera go bezpośrednio. Domyślny **Filesystem** to `/` na hoście demona, w granicach jego uprawnień w systemie operacyjnym. Jeśli węzeł udostępnia kilka obszarów, wybierz jeden z nich; obszary tylko do odczytu są oznaczone. Karta zachowuje swój węzeł, obszar i historię katalogów. Aby zmienić węzeł lub obszar, otwórz kolejną kartę. Jeśli dostęp do obszaru zostanie cofnięty, karta zgłasza ten fakt i nie przełącza się na inny obszar.
3. Katalog otworzysz przez jego nazwę, klawisz Enter lub strzałkę w prawo. Każda lista poza katalogiem głównym zawiera wpis **..**; naciśnięcie Enter na nim lub strzałki w lewo wraca do katalogu nadrzędnego. Wiersz katalogu nadrzędnego pozostaje dostępny w pustych i odfiltrowanych katalogach i nigdy nie jest celem zaznaczenia ani modyfikacji. Do nawigacji używaj ścieżki nawigacyjnej (breadcrumbs), przycisków Wstecz/Dalej, W górę lub edytora ścieżki. Każdy panel obsługuje osiem niezależnie nawigowalnych kart.
4. Zaznaczaj wpisy za pomocą pól wyboru lub spacji; kliknięcie z klawiszem Shift zaznacza zakres. Kompaktowy pasek nawigacji stale wyświetla kierunek kopiowania jako **A → B** lub **B → A**, wraz z nazwanymi akcjami ikon dla utworzenia nowego folderu, wysłania plików i przełączenia fokusu panelu. Kopiowanie przedstawia dokładne źródło i miejsce docelowe do weryfikacji przed uruchomieniem zadania demona.
5. Otwórz **Transfers**, aby sprawdzić fazę, postęp plików i bajtów, bieżącą ścieżkę, błędy oraz akcje Wstrzymaj/Wznów/Anuluj. Dla zaznaczonego katalogu okno kopiowania oferuje również opcje Archive oraz Pack & restore. Kolejka rozróżnia migawkę źródła, kodowanie, transfer zakodowanych bajtów, odtwarzanie oraz publikację; same przesłane bajty nie oznaczają jeszcze, że miejsce docelowe jest gotowe.

W wąskich oknach przełącznik A/B wyświetla jeden panel naraz bez zamykania drugiego. W szerszych oknach przeciągnij separator albo ustaw na nim fokus i użyj strzałek w lewo/w prawo, aby dostosować szerokości. Listy przewijają się wewnątrz panelu. Strony katalogu zawierają do 200 wpisów; przycisk **Load next 200 entries** rozszerza bieżącą listę. Filtrowanie i sortowanie dotyczą załadowanych wpisów; katalogi sortowane są jako pierwsze. Ukryte wpisy są dostępne z menu panelu.

| Skrót, gdy fokus znajduje się wewnątrz panelu | Akcja |
| --- | --- |
| Tab / Shift+Tab | Przełączenie między panelami plików po wejściu z klawiatury lub wskaźnika |
| Escape | Przełączenie między listą a narzędziami panelu; Tab w narzędziach przechodzi po zwykłych kontrolkach |
| F6 / Shift+F6 | Opuszczenie panelu do następnego/poprzedniego regionu Console |
| Enter / Space | Otwarcie / zaznaczenie aktywnego wpisu |
| Left / Right | Katalog nadrzędny / otwarcie aktywnego katalogu |
| Up / Down | Przesunięcie fokusu wiersza |
| Alt+Left / Alt+Right / Alt+Up | Wstecz / dalej / katalog nadrzędny |
| Ctrl/Command+L | Edycja ścieżki względnej względem katalogu głównego |
| F2 / F4 / F5 | Zmiana nazwy / edycja / podgląd kopiowania do drugiego panelu |
| Delete | Podgląd przeniesienia zaznaczonych wpisów do kosza |

Wejście klawiaturą z paska bocznego ustawia fokus na tym samym elemencie listy co kliknięcie wskaźnikiem. Kliknięcie pola lub selektora zachowuje natywne zachowanie wprowadzania danych; okna dialogowe i edytor przejmują własne skróty klawiszowe. Aktywny kursor jest wyświetlany wyłącznie w panelu, do którego należy, niezależnie od zaznaczonych plików. Przytrzymanie klawiszy nawigacji powtarza ruch po wierszach.

Menu paneli udostępniają także akcje New file, New folder, Upload, Download oraz Restore from trash. Dowiązania symboliczne są wyświetlane, ale nie są podążane; aby do nich dotrzeć, przejdź do rzeczywistej ścieżki docelowej. Pliki specjalne, gniazda i urządzenia nie są otwierane jako zwykła zawartość.

## Edycja bez utraty zmian innego autora {#edit-without-losing-another-writers-change}

Edytor ładuje się na żądanie i obsługuje pliki UTF-8 o rozmiarze do 1 MiB, osiem buforów, wyszukiwanie i zamianę, cofanie zmian, numery wierszy oraz podświetlanie składni JSON/JavaScript/TypeScript. Skrót Ctrl/Command+S zapisuje zmodyfikowany bufor z prawem zapisu. Zmiany motywu, zawijania wierszy, etykiety języka i trybu tylko do odczytu zachowują instancję CodeMirror, pozycję kursora oraz historię cofania. Edytor ustawia fokus na aktywnym dokumencie, pokazuje numer wiersza/kolumny oraz długość zaznaczenia i udostępnia przełącznik Wrap dla długich wierszy. Klawisz F6 przełącza cyklicznie między kartami, narzędziami i dokumentem wewnątrz okna; Escape pozwala zminimalizować edytor bez odrzucania buforów. Bufory pozostają w pamięci, gdy edytor jest zminimalizowany lub gdy przejdziesz do innej sekcji Console; opuszczenie strony wyświetla ostrzeżenie o niezapisanych buforach. Są one czyszczone przy wylogowaniu i nie są zapisywane w pamięci przeglądarki.

Zapis wymaga podania wersji zwróconej podczas odczytu. Nieaktualna wersja jest odrzucana, pozostawiając bufor nienaruszony. Opcja **Save copy** tworzy plik pod inną nazwą bez nadpisywania oryginału. **Reload** wymaga potwierdzenia przed zastąpieniem bieżącego bufora. Zamknięcie zmodyfikowanego bufora wymaga potwierdzenia. Zmiana nazwy pliku lub jego katalogu nadrzędnego w obrębie obszaru roboczego aktualizuje lokalizacje otwartych buforów bez utraty niezapisanego tekstu; wersja, która była już nieaktualna, pozostaje nieaktualna. Znacznik UTF-8 BOM oraz jednolite końce linii LF/CRLF/CR są zachowywane. Pliki z mieszanymi końcami linii są podglądane w trybie tylko do odczytu. Dane binarne oraz większe pliki korzystają zamiast tego z transferów i pobierania.

Przygotowany plik zwykły jest synchronizowany przed atomową publikacją. Istniejące pliki tekstowe zachowują właściciela/grupę oraz podstawowe bity uprawnień. Listy ACL, atrybuty rozszerzone, struktura plików rzadkich (sparse) oraz powiązania dowiązań twardych nie są zachowywane przy zastępowaniu tekstu ani kopiowaniu. Sprawdzanie wersji serializuje zapisy wykonywane przez Omnitron; nie stanowi ono mechanizmu compare-and-swap systemu operacyjnego względem niepowiązanych procesów. Unikaj jednoczesnej edycji pliku za pomocą innego uprzywilejowanego programu.

## Konfiguracja dostępu dla każdego węzła {#configure-access-per-node}

Domyślny eksport `/` nie podnosi uprawnień demona do poziomu root. Katalogi i pliki bez prawa odczytu zwracają błędy uprawnień. Skonfiguruj każdy węzeł niezależnie w pliku `~/.omnitron/config.json`, uruchom go ponownie w ramach standardowego kontrolowanego wdrożenia, a następnie sprawdź widok **Files → Node → Root**. Scal pole `files` z istniejącym obiektem JSON; zachowaj jego ustawienia roli, uwierzytelniania i transportu. Jest to konfiguracja demona, a nie blok `daemon` w pliku `omnitron.config.ts` projektu.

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
| Brak `files` lub `files: { enabled: true }` | Dostęp administratora do katalogu głównego `/` systemu plików |
| `files.roots: [...]` | Zastąpienie domyślnego ustawienia jawnymi eksportami, maksymalnie 32 katalogi główne |
| `readOnly: true` dla katalogu głównego | Zablokowanie edycji, wysyłania, celu kopiowania, zmiany nazwy, kosza i przywracania |
| `files.roots: []` lub `files.enabled: false` | Brak eksportowanych katalogów |

Identyfikatory katalogów głównych to stabilne identyfikatory API; etykiety służą wyłącznie prezentacji. Ścieżki muszą być bezwzględne. Ścieżki żądań względne wobec katalogu głównego odrzucają próby przejścia w górę drzewa (traversal), zastrzeżone nazwy robocze (staging), znaki sterujące oraz komponenty będące dowiązaniami symbolicznymi. Katalogi główne są przypięte do swojej kanonicznej ścieżki oraz tożsamości systemu plików przez cały czas życia demona. Zmiana przypiętego katalogu wymaga przeglądu konfiguracji i ponownego uruchomienia. Sprawdzenia te ograniczają klientów API; nie stanowią one piaskownicy systemu operacyjnego chroniącej przed uprzywilejowanym procesem lokalnym biorącym udział w wyścigu przy podmianie katalogu. W przypadku niezaufanych obciążeń lokalnych stosuj tożsamości systemu operacyjnego i izolację montowań.

Bezpieczeństwo strukturalne jest egzekwowane na każdym węźle, niezależnie od Console. Eksportowany katalog główny oraz ustalone krytyczne katalogi hosta (w tym `/etc`, `/usr`, `/var`, w systemie macOS `/System` i `/Users`, a także ich aliasy strukturalne i podkatalogi) nie mogą zostać przemianowane ani przeniesione do kosza. Aby zabezpieczyć wpisy specyficzne dla aplikacji, dodaj do katalogu głównego pole `protectedPaths`, podając ścieżki względne względem niego. Chronionego wpisu ani jego katalogów nadrzędnych nie można przenieść ani zmienić im nazwy; zwykłe elementy podrzędne nadal można przeglądać, edytować i zmieniać ich nazwy zgodnie z obowiązującymi uprawnieniami katalogu głównego. Jest to ochrona strukturalna, a nie globalna blokada zapisu w systemie plików czy piaskownica systemu operacyjnego. Ścieżki niestandardowe uzupełniają stałe zabezpieczenia.

Zmiana nazwy modyfikuje pojedynczą nazwę w tym samym katalogu macierzystym. Aplikacja kliencka oraz węzeł odrzucają puste lub zastrzeżone nazwy, ukośniki, znaki sterujące oraz nazwy przekraczające 255 bajtów UTF-8. Formularz waliduje dane przed wysłaniem; bezpośrednie żądania API/CLI podlegają tym samym sprawdzeniom po stronie węzła. Pole `protectedPaths` zwracane wraz z katalogami głównymi jest informacyjną projekcją dla interfejsu, a nie mechanizmem autoryzacji. Starsze węzły wymagają aktualizacji backendu, aby egzekwować nową politykę.

Zapisy tymczasowe oraz możliwy do odzyskania kosz znajdują się w prywatnym katalogu `.omnitron-files` w katalogu nadrzędnym danego elementu, w docelowym systemie plików. Katalog ten musi należeć do użytkownika demona i mieć tryb 0700. Jest on ukryty na listach i nie można się do niego odwoływać przez API. Pozwala to na eksport `/` bez wymagania uprawnień zapisu w `/` i eliminuje problemy z atomową zmianą nazw między różnymi systemami plików.

## Protokół transferu i odzyskiwanie {#transfer-protocol-and-recovery}

`OmnitronFiles` to usługa przeznaczona dla użytkowników, współdzielona przez Console i CLI. Każda metoda publiczna wymaga roli `admin`; wywołania wrażliwe ponownie weryfikują bieżącą sesję użytkownika niezależnie od buforowanej autoryzacji transportu. Odczyty zawartości oraz intencje zapisu podlegają audytowi. Wymagane utrwalenie intencji działa w trybie fail-closed. Zawartość plików oraz ładunki fragmentów (chunków) nie są zapisywane w szczegółach audytu.

`OmnitronFileNode` to uwierzytelniany punkt końcowy sieci mesh. Wymaga podpisanej tożsamości `service_role` z podmiotem `mesh:` i akceptuje wyłącznie typowaną unię żądań plikowych v1, nigdy dowolnych nazw RPC ani poleceń powłoki. Węzeł równorzędny płaszczyzny sterowania wydziela przestrzeń nazw dla tożsamości aktora; potwierdzenia wysyłki oraz kosz należą do tego aktora. Węzeł główny (master) rozwiązuje zarejestrowane identyfikatory węzłów za pośrednictwem istniejącego komponentu `SlaveConnector`. Poświadczenia przeglądarkowe użytkownika nie mogą wywoływać tego wewnętrznego punktu końcowego. Transport TCP floty przekazuje zweryfikowaną tożsamość węzła równorzędnego do tego samego kontekstu wywołania, z którego korzystają strażnicy usług i audyt; brak tożsamości skutkuje odrzuceniem (fail-closed).

Przyjęcie wysyłki wykorzystuje klucz idempotentności generowany przez wywołującego, utrwalany przed zdalnym żądaniem rozpoczęcia, dzięki czemu utrata odpowiedzi nie powoduje przydzielenia kolejnej sesji. Kopiowanie najpierw tworzy ograniczony manifest, a następnie przesyła pojedynczo weryfikowane bloki. Węzeł odbierający synchronizuje bajty przed przesunięciem trwałego potwierdzenia. Zduplikowane ramki są akceptowane wyłącznie wtedy, gdy ich zawartość jest zgodna z już potwierdzonymi danymi. Każdy blok jest chroniony sumą SHA-256; zatwierdzenie (commit) zapisuje pełny skrót pliku docelowego. Publikacja zwykłych plików wykorzystuje dowiązanie bez nadpisywania z prywatnego obszaru przejściowego, więc niekompletne pliki nie są widoczne pod docelową nazwą. Utracona odpowiedź zatwierdzenia jest uzgadniana na podstawie zapisanego i-węzła (inode) docelowego i potwierdzenia, a nie powtarzana na ślepo jako nowa kopia.

Obecny transport wykorzystuje ramki base64 o rozmiarze 256 KiB przesyłane przez istniejące Netron RPC. Zapewnia to ograniczone zużycie pamięci oraz jawne sterowanie przepływem zwrotnym (backpressure) przy narzucie kodowania wynoszącym około jednej trzeciej. Bajty przesyłane między węzłami przechodzą obecnie przez demona koordynującego, a nie przez przeglądarkę. Bezpośrednie binarne strumienie peer-to-peer oraz równoległe, adaptacyjne ścieżki transferu to przyszłe optymalizacje protokołu, a nie obecne gwarancje.

Koordynator utrwala manifesty i postęp w istniejącym magazynie stanu demona. Zadania po restarcie otrzymują status **interrupted** (przerwane) i wymagają jawnego wznowienia (Resume). Nowe zadania utrwalają swoje pierwotne żądanie, dzięki czemu jawne wznowienie może ponowić przerwane planowanie. Starsze zadania pozbawione tego żądania wymagają utworzenia nowej kopii. Zapisany już plan archiwum zawsze ponownie wykorzystuje zatwierdzoną, niezmienną migawkę, zamiast po cichu pobierać zmodyfikowane pliki źródłowe. Wstrzymanie (Pause) wchodzi w życie w kolejnym punkcie kontrolnym; blok będący w trakcie przesyłania może zostać dokończony. Bieżące uprawnienia są ponownie sprawdzane podczas planowania oraz pomiędzy blokami transferu. Anulowanie (Cancel) usuwa niedokończone dane przejściowe, gdy ich wynik jest znany; nigdy nie wycofuje już opublikowanych plików. Niejednoznaczne zatwierdzenie musi zostać uzgodnione przed anulowaniem.

W zwykłym trybie **Files** istniejące pliki docelowe nigdy nie są nadpisywane, a do istniejących katalogów mogą trafiać kolejne kopiowane wpisy. Kopiowanie jest operacją na pojedynczych plikach, a nie transakcyjną migawką całego drzewa: zmiany w pliku źródłowym powodują błąd weryfikacji wersji tego pliku, natomiast wcześniej ukończone pliki pozostają na miejscu. Zmiana katalogu źródłowego po utworzeniu manifestu nie zamienia manifestu w lustrzaną kopię na żywo.

| Limit | Bieżąca wartość |
| --- | --- |
| Edytor tekstu | 1 MiB UTF-8, 8 buforów przeglądarki |
| Katalog | 10 000 wpisów; 200 na stronę |
| Manifest kopiowania | 200 wybranych źródeł, 10 000 wpisów, 32 składowe ścieżki |
| Ładunek pliku / kopii | 100 GiB |
| Współbieżne zadania koordynatora | 4 |
| Przygotowanie / odtwarzanie archiwum na węzeł | 2 / 2 |
| Współbieżne żądania węzła / niedokończone zapisy | 32 / 32 |
| Przechowywane zadania | 100; zadania ukończone lub anulowane z potwierdzonym oczyszczeniem zwalniają miejsce |
| Potwierdzenia wysyłki / kosza na węźle | Po 1000 każdego rodzaju; niedokończone zapisy i nieodtworzone elementy w koszu nigdy nie wygasają automatycznie |
| Przenośne pobieranie w przeglądarce | 32 MiB; dla większych plików użyj CLI |

Koordynator potwierdza końcowe potwierdzenia dopiero po utrwaleniu kolejnego kursora; zwalnia to miejsce w limicie potwierdzeń bez usuwania opublikowanych plików. Wysyłki z przeglądarki i CLI wysyłają potwierdzenie po otrzymaniu pomyślnego zatwierdzenia. Niepotwierdzone potwierdzenia ukończone lub przerwane mogą zostać odzyskane po 30 dniach, gdy dziennik jest pełny. Potwierdzenia odtworzonych elementów z kosza mogą zostać odzyskane po zapełnieniu limitu. Osiągnięcie limitu bez rekordów możliwych do odzyskania kończy się jawnym błędem; pliki nie są po cichu usuwane. Odtwarzanie (Restore) uzgadnia przeniesienie, które powiodło się przed niepowodzeniem potwierdzenia w dzienniku, wykorzystując oryginalną tożsamość systemu plików; niepowiązany obiekt docelowy pozostaje konfliktem. Kosz zajmuje miejsce na dysku aż do odtworzenia lub obsłużenia przez administratora poza przestrzenią roboczą. Trwałe czyszczenie oraz konfigurowalne limity dyskowe nie zostały jeszcze zaimplementowane. Nie należy używać przestrzeni roboczej jako systemu kopii zapasowych.

Postęp wysyłania i pobierania w przeglądarce jest powiązany z otwartą stroną; jej opuszczenie lub zamknięcie może przerwać te operacje. Transfery między węzłami są zarządzane przez demona. Gdy wysyłka z przeglądarki utraci odpowiedź publikacji, sprawdź wyświetlone potwierdzenie przed ponowieniem próby. Nie zakładaj, że błąd sieci oznacza brak publikacji pliku.

## Kopiowanie katalogu przez archiwum {#copy-a-directory-through-an-archive}

Wybierz dokładnie jeden katalog, wskaż miejsce docelowe w drugim panelu i otwórz okno Copy.
Tryb wyjściowy jest jawny:

| Tryb | Wynik |
| --- | --- |
| **Files** | Zwykłe kopiowanie rekurencyjne; każdy plik jest publikowany osobno |
| **Archive** | Nowy plik archiwum w lokalizacji docelowej, bez rozpakowywania |
| **Pack & restore** | Archiwum źródłowe przesłane i zweryfikowane, a następnie odtworzone do nowego katalogu docelowego |

Selektor formatu pojawia się po przeprowadzeniu testu możliwości (capability probe) na wybranych węzłach. Obsługiwane
adaptery obejmują formaty TAR, TAR z kompresją gzip/bzip2/xz/Zstandard, ZIP oraz 7-Zip, gdy wymagane
kodeki przejdą test. Dostępność archiwizacji jest sprawdzana na węźle źródłowym;
odtwarzanie wymaga także dekodera na węźle docelowym. Obecny test węzła docelowego wymaga działającej lokalnej pary koder/dekoder; instalacje zawierające wyłącznie dekoder nie są ogłaszane. Format 7-Zip tworzy obecnie wyłącznie pliki archiwum. Formaty nigdy nie są wywnioskowywane z
rozszerzeń plików ani oznaczane jako dostępne tylko dlatego, że istnieje plik wykonywalny.
Wybrana nazwa pliku archiwum musi kończyć się rozszerzeniem danego formatu; odtwarzany folder
używa zwykłej, zweryfikowanej nazwy. Możliwości wyświetlają czas ich odczytu i mogą zostać
ponownie sprawdzone po przywróceniu niedostępnego węzła; zwykłe kopiowanie pozostaje dostępne.

Węzeł źródłowy tworzy prywatną migawkę z ograniczonym manifestem, weryfikuje każdy plik
i ponownie sprawdza strukturę drzewa przed kodowaniem. Akceptowane są wyłącznie zwykłe pliki i katalogi:
bez dowiązań symbolicznych, urządzeń, eksportowanych katalogów głównych ani chronionych drzew strukturalnych. Limity
wynoszą 10 000 wpisów, 32 składowe ścieżki oraz po 100 GiB dla danych źródłowych i zakodowanych
bajtów. Pamięć migawki źródłowej oraz zakodowane dane zajmują miejsce na dysku aż do ukończenia lub
anulowania. Wstrzymanie zatrzymuje pracę koordynatora w punktach kontrolnych; przyjęte już na węźle
zadania tworzenia migawki lub odtwarzania mogą zostać dokończone. Aktywne natywne zadania archiwizacji blokują również przekazanie backendu; zamknięcie anuluje je i opróżnia przed zwolnieniem ich dziennika. Anulowanie zleca czyszczenie i zachowuje
nierozstrzygniętą publikację do jawnego odzyskania.

Pliki archiwum korzystają ze standardowego potwierdzenia atomowej publikacji pliku. Odtwarzane katalogi
używają wyłącznej rezerwacji w lokalizacji docelowej oraz zapisanych tożsamości systemu plików:
istniejące wpisy nigdy nie są zastępowane, a katalog może stać się widoczny w trakcie publikacji jego
zweryfikowanej zawartości. To **nie** jest atomowa zmiana nazwy drzewa. Kolejka
oznacza niepełną publikację; wznowienie (Resume) uzgadnia to samo potwierdzenie zamiast
rozpoczynać kolejne kopiowanie. Odbiorcy muszą poczekać na status **completed** przed użyciem takiego
katalogu. Narzędzia archiwizujące generują wyłącznie strumień bajtów; nie wybierają ścieżek systemu plików ani
nie wypakowują wpisów archiwum bezpośrednio do katalogów publicznych. O ścieżkach, długościach i skrótach decyduje przyjęty
manifest. Odtworzone pliki zachowują podstawowe bity uprawnień z manifestu. Przenośne kodowanie archiwum zachowuje bity wykonywalności oraz uprawnienia grupy i pozostałych użytkowników, zapewniając jednocześnie prawo odczytu dla właściciela w przypadku plików oraz odczytu/zapisu/przeszukiwania dla właściciela w przypadku katalogów; własność, listy ACL i atrybuty rozszerzone nie są przesyłane.

Jeśli kopiowanie lub anulowanie zostało ukończone, ale nie można potwierdzić usunięcia migawki źródłowej lub oczyszczenia potwierdzenia docelowego, wynik pozostaje oznaczony jako ukończony/anulowany ze statusem **cleanup pending** (oczekuje na oczyszczenie). Akcja **Retry cleanup** (w CLI `files resume`) ponawia wyłącznie samo oczyszczanie. Nie powtarza
ona transferu ani nie nadpisuje danych docelowych. Takie zadania są przechowywane do momentu potwierdzenia oczyszczenia.

## CLI {#cli}

Polecenie `omnitron files` korzysta z tej samej usługi. Wszystkie podpolecenia obsługują globalny tryb `--json`. Lokalne CLI posiada zaufaną tożsamość lokalnego gniazda; nie dziedziczy konta przeglądarkowego, dlatego jego własność transferów i kosza jest odrębna.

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

`files list --after <name> --revision <version>` pobiera kolejną stronę katalogu. `files save <path> --from <local-file> --version <version>` wykonuje zapis ze sprawdzeniem wersji; `--version new` tworzy plik bez zastępowania. Pomyślne wywołanie `omnitron --json files save` zwraca metadane pliku wraz z jego nową rewizją. Użyj tej rewizji przy kolejnej edycji ze sprawdzeniem wersji. `files rename <path> --to <root-relative-path> --version <version>` oraz `files trash <path> --version <version>` wymagają podania jawnej zaobserwowanej wersji; ścieżka docelowa zmiany nazwy musi znajdować się w tym samym katalogu macierzystym. Do odzyskiwania użyj `files trash-list --root <id>` oraz `files restore <trash-id> --node <id>`. Polecenie `files mkdir <path> --root <id>` tworzy katalog.

`files upload <path> --from <local-file> --root <id>` przesyła strumieniowo zweryfikowane fragmenty. `files download <path> --to <new-local-file> --root <id>` buforuje dane lokalnie i odmawia nadpisania istniejącego pliku. Po niejednoznacznej wysyłce polecenia `files upload-status <id>`, `files upload-finish <id>` oraz `files upload-abort <id>` pozwalają sprawdzić lub uzgodnić jej potwierdzenie na wybranym `--node`. Polecenie finish nie może opublikować niekompletnych danych; abort nie może odrzucić nierozstrzygniętego potwierdzenia w trakcie zatwierdzania.

## Typowani klienci API {#typed-api-clients}

Ta sama uwierzytelniana usługa jest dostępna poprzez `IOmnitronFilesService` z pakietu
`@omnitron-dev/omnitron/dto/services`. Uzyskaj jej proxy `OmnitronFiles` przez
istniejące uwierzytelnione połączenie Netron; wywołania inicjowane przez użytkownika wymagają tej samej aktywnej sesji
administratora co Console. Nie wywołuj wewnętrznego punktu końcowego sieci mesh bezpośrednio.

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

Zwrócone zadanie jest wynikiem przyjęcia do realizacji, a nie potwierdzeniem ukończenia. Odczytaj `transfers`
i użyj `controlTransfer`, aby wstrzymać, wznowić lub anulować transfer. Poczekaj na status **completed** i
osobno sprawdź `cleanupPending`; spełnienie warunku `bytes === totalBytes` nie potwierdza
odtworzenia ani publikacji. Możliwości mogą ulec zmianie po ich odczycie, wobec czego wybrany format jest ponownie walidowany na etapie przyjęcia zadania oraz podczas jego wykonywania.

| Kontrakt | Znaczenie |
| --- | --- |
| `FileLocation` | Zarejestrowany węzeł, eksportowany katalog główny oraz ścieżka względem niego |
| `FileRoot`, `FileEntry` | Polityka katalogu głównego oraz zaobserwowane metadane/wersja; metadane nie nadają uprawnień |
| `FileDocument` | Ograniczona zawartość UTF-8, znacznik BOM i wersja używana przy zapisach ze sprawdzeniem wersji |
| `FileArchiveCapabilities` | Zaobserwowane formaty węzła, obsługiwane tryby wyjściowe i ograniczenia |
| `FileTransfer` | Trwała faza, postęp, dowód publikacji, błędy i stan oczyszczania |

`FILE_ARCHIVE_FORMATS` zawiera listę formatów protokołu; nie oznacza to, że są one zainstalowane
na danym węźle. Funkcje `fileNameError` oraz `fileStructureError` wspierają pomocniczą walidację w interfejsie użytkownika;
węzeł niezależnie egzekwuje kontrolę nazw, struktury oraz uprawnień.

## Referencje projektowe i punkty rozszerzeń {#design-references-and-extension-points}

Model interakcji zestawia reprezentatywne menedżery ze środowisk desktopowych, terminalowych i przeglądarkowych; nie rości sobie prawa do objęcia każdego istniejącego menedżera plików.

| Referencja | Zastosowana zasada |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) i [kolejka transferów](https://winscp.net/eng/docs/ui_queue) | Niezależne panele, jawne źródło/cel, postęp w tle |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Operacje dwupanelowe i praca serwer-serwer |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Wydajna nawigacja klawiaturą i zintegrowana edycja |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Karty, szybka nawigacja i stopniowe prezentowanie szczegółów |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Czytelny podział na źródło i cel oraz niezależne widoki |
| [File Browser](https://github.com/filebrowser/filebrowser) i [Filestash](https://www.filestash.app/sftp-client.html) | Przeglądarkowa przestrzeń robocza łącząca nawigację, transfer i edycję |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Widoczna tożsamość zdalnego hosta podczas edycji |

Prism dostarcza karty z indywidualnymi przyciskami zamykania, widoki tabelaryczne, okna potwierdzeń, motyw oraz układ aplikacji. MUI zapewnia tabele, menu, ścieżki nawigacji (breadcrumbs), responsywne okna dialogowe i dostępne kontrolki. CodeMirror dostarcza ładowany leniwie silnik edycji kodu zamiast drugiego edytora tekstu sformatowanego. Dodanie przestrzeni roboczej nie wymaga przebudowy żadnego współdzielonego pakietu Titan/Prism.

Dalsze prace są celowo oddzielone od kontraktu v1: bezpośredni uwierzytelniony transfer binarny, trwałe uzgadnianie przesyłań z przeglądarki, porównywanie/synchronizacja folderów, rekurencyjne wyszukiwanie indeksowane, konfigurowalna retencja/limity kosza, bogatsze kodeki podglądu oraz opcjonalne delegowane uprawnienia agentów dla poszczególnych ścieżek głównych. Dostęp agenta musi stanowić jawne ograniczenie uprawnień człowieka, a nie token administratora przekazany do SDK dostawcy. Zobacz [architekturę agentów](./agents.md) oraz [dostęp](./access.md).

Aktywne migawki archiwów oraz zadania przywracania blokują przekazanie backendu do czasu ich zakończenia. Zamknięcie demona anuluje i opróżnia ich podprocesy przed zamknięciem prywatnego magazynu przejściowego.
