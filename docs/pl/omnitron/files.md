---
id: "pl/omnitron/files"
slug: "/pl/docs/omnitron/files"
title: "Przestrzeń robocza plików"
description: "Przeglądaj, edytuj i przesyłaj pliki między węzłami Omnitron za pomocą tego samego audytowanego kontraktu Console i CLI."
locale: "pl"
canonicalId: "omnitron/files"
canonicalSha256: "360aee628c3d4629"
---

# Przestrzeń robocza plików {#file-workspace}

Otwórz **Pliki** w Console. Zarówno panel **A**, jak i **B** otwierają się na lokalnym demonie. Każdy panel może zawierać karty dla lokalizacji lokalnych i zdalnych. Otwarcie widoku Pliki nie nawiązuje połączenia ze zdalnym systemem plików. Na węźle musi działać kompatybilny demon Omnitron. Po aktualizacji węzła lub zmianie polityki użyj przycisku **Odśwież** w panelu, aby ponownie załadować dostępne katalogi główne i listę zawartości katalogu. Błędy połączenia i uprawnień pozostają widoczne aż do pomyślnej ponownej próby; niedostępny węzeł nie jest traktowany jak pusty system plików. Operacje na plikach korzystają z uwierzytelnionej sieci mesh Netron; serwer SFTP ani poświadczenia SSH przechowywane w przeglądarce nie są wymagane.

**Lokalny oznacza hosta demona.** Przesyłanie i pobieranie odnoszą się do komputera, na którym działa przeglądarka. Wybór projektu nie ogranicza uprawnień do systemu plików: to jest przestrzeń robocza administratora.

## Zacznij od lokalizacji {#start-with-a-location}

1. Aby pracować lokalnie, od razu przejdź do nawigacji w dowolnym panelu. Aby otworzyć inną lokalizację, naciśnij **+** w tym panelu i wybierz węzeł. Aby porównać dwa katalogi na tym samym węźle, wybierz ten węzeł ponownie. Escape anuluje operację bez otwierania karty i bez odczytu zdalnego systemu plików.
2. Jeśli węzeł eksportuje jeden obszar plików, jest on otwierany bezpośrednio. Domyślny **System plików** to `/` na hoście demona, w granicach jego uprawnień w systemie operacyjnym. Jeśli węzeł eksportuje kilka obszarów, wybierz jeden z nich; obszary tylko do odczytu są oznaczone. Karta zachowuje swój węzeł, obszar i historię katalogów. Aby zmienić węzeł lub obszar, otwórz inną kartę. Jeśli dostęp do obszaru zostanie cofnięty, karta zgłosi ten fakt i nie przełączy się na inny obszar.
3. Otwórz katalog, klikając jego nazwę lub naciskając Enter albo Right. Każda lista poza katalogiem głównym zawiera pozycję **..**; naciśnięcie na niej klawisza Enter lub naciśnięcie Left powoduje powrót do katalogu nadrzędnego. Wiersz katalogu nadrzędnego pozostaje dostępny w pustych i przefiltrowanych katalogach i nigdy nie jest celem zaznaczenia ani modyfikacji. Do nawigacji używaj ścieżki okruszkowej (breadcrumbs), przycisków Wstecz/Dalej, Nadrzędny lub edytora ścieżki. Każdy panel obsługuje osiem kart z niezależną nawigacją.
4. Zaznaczaj pozycje za pomocą pól wyboru lub klawisza Space; Shift+kliknięcie zaznacza zakres. Kompaktowy pasek nawigacji utrzymuje widoczny kierunek kopiowania jako **A → B** lub **B → A** oraz zawiera nazwane ikony dla akcji Nowy folder, Prześlij i przeniesienia fokusu na panel. Kopiowanie wyświetla do weryfikacji dokładne źródło i miejsce docelowe przed uruchomieniem zadania demona.
5. Otwórz **Transfery**, aby sprawdzić fazę, postęp plików i bajtów, bieżącą ścieżkę, błędy oraz akcje Wstrzymaj/Wznów/Anuluj. Dla zaznaczonego katalogu okno dialogowe kopiowania oferuje także opcje Archiwum oraz Spakuj i przywróć. Kolejka rozróżnia migawkę źródła, kodowanie, transfer zakodowanych bajtów, przywracanie i publikację; sama liczba przesłanych bajtów nie oznacza jeszcze, że miejsce docelowe jest gotowe.

W wąskich oknach przełącznik A/B pokazuje jeden panel naraz bez utraty drugiego panelu. W szerszych oknach przeciągnij separator albo przenieś na niego fokus i naciśnij Left/Right, aby dostosować szerokości. Listy przewijają się wewnątrz panelu. Strony katalogu zawierają do 200 pozycji; przycisk **Załaduj kolejne 200 pozycji** rozszerza bieżącą listę. Filtrowanie i sortowanie dotyczą załadowanych pozycji; katalogi są sortowane jako pierwsze. Ukryte pozycje są dostępne z menu panelu.

| Skrót, gdy fokus znajduje się wewnątrz panelu | Akcja |
| --- | --- |
| Tab / Shift+Tab | Przełącz panel plików po wejściu za pomocą klawiatury lub wskaźnika |
| Escape | Przełącz między listą a narzędziami panelu; Tab w narzędziach przechodzi po standardowych kontrolkach |
| F6 / Shift+F6 | Opuść panel i przejdź do następnego/poprzedniego regionu Console |
| Enter / Space | Otwórz / zaznacz pozycję z fokusem |
| Left / Right | Katalog nadrzędny / otwórz katalog z fokusem |
| Up / Down | Przenieś fokus między wierszami |
| Alt+Left / Alt+Right / Alt+Up | Wstecz / dalej / katalog nadrzędny |
| Ctrl/Command+L | Edytuj ścieżkę względną względem katalogu głównego |
| F2 / F4 / F5 | Zmień nazwę / edytuj / przejrzyj kopiowanie do drugiego panelu |
| Delete | Przejrzyj przeniesienie zaznaczonych pozycji do kosza |

Wejście klawiaturą z paska bocznego trafia na ten sam element listy z fokusem co wejście wskaźnikiem. Kliknięcie pola lub selektora zachowuje natywne zachowanie elementu wejściowego; okna dialogowe i edytor przejmują obsługę własnych klawiszy. Aktywny kursor jest wyświetlany tylko w swoim panelu, niezależnie od zaznaczonych plików. Przytrzymanie klawiszy nawigacji powtarza ruch po wierszach.

Menu paneli oferują także akcje Nowy plik, Nowy folder, Prześlij, Pobierz i Przywróć z kosza. Dowiązania symboliczne są wyświetlane, lecz nie są śledzone; przejdź do rzeczywistej ścieżki docelowej. Pliki specjalne, gniazda i urządzenia nie są otwierane jako zwykła zawartość.

## Edytuj bez utraty zmian innego autora {#edit-without-losing-another-writers-change}

Edytor ładuje się na żądanie i obsługuje pliki UTF-8 o rozmiarze do 1 MiB, osiem buforów, wyszukiwanie i zamianę, cofanie zmian, numerację wierszy oraz podświetlanie składni JSON/JavaScript/TypeScript. Skrót Ctrl/Command+S zapisuje zmieniony bufor z prawem zapisu. Zmiany motywu, zawijania, etykiety języka i trybu tylko do odczytu zachowują instancję CodeMirror, kursor oraz historię cofania. Edytor ustawia fokus na aktywnym dokumencie, pokazuje numer wiersza/kolumny i długość zaznaczenia oraz oferuje kontrolkę Zawijaj dla długich wierszy. Klawisz F6 przełącza fokus cyklicznie między kartami, narzędziami i dokumentem wewnątrz okna dialogowego; Escape może zminimalizować edytor bez odrzucania buforów. Bufory pozostają w pamięci po zminimalizowaniu edytora lub przejściu do innej sekcji Console; przed opuszczeniem lub przeładowaniem strony wyświetlane jest ostrzeżenie o niezapisanych buforach. Bufory są czyszczone przy wylogowaniu i nie są zapisywane w pamięci przeglądarki.

Zapis wymaga podania wersji zwróconej podczas odczytu. Nieaktualna wersja jest odrzucana, a bufor pozostaje nienaruszony. **Zapisz kopię** tworzy plik o innej nazwie bez nadpisywania. **Przeładuj** wymaga potwierdzenia przed zastąpieniem bieżącego bufora. Zamknięcie bufora z niezapisanymi zmianami wymaga potwierdzenia. Zmiana nazwy pliku lub jego katalogu nadrzędnego w obrębie przestrzeni roboczej aktualizuje lokalizacje otwartych buforów bez utraty niezapisanego tekstu; wersja, która była już nieaktualna, pozostaje nieaktualna. Znacznik UTF-8 BOM oraz jednolite zakończenia wierszy LF/CRLF/CR są zachowywane. Pliki o mieszanych zakończeniach wierszy są wyświetlane w trybie podglądu tylko do odczytu. Do danych binarnych i większych plików służą transfery i pobieranie.

Przygotowany zwykły plik jest synchronizowany przed atomową publikacją. Istniejące pliki tekstowe zachowują właściciela/grupę oraz podstawowe bity uprawnień. Listy ACL, atrybuty rozszerzone, układ plików rzadkich (sparse) oraz relacje dowiązań twardych nie są zachowywane przy zastępowaniu tekstu ani kopiowaniu. Kontrola wersji serializuje zapisy wykonywane przez Omnitron; nie stanowi jednak operacji compare-and-swap na poziomie systemu operacyjnego względem niepowiązanych procesów. Unikaj jednoczesnej edycji pliku za pomocą innego uprzywilejowanego programu.

## Konfiguruj dostęp dla każdego węzła {#configure-access-per-node}

Domyślny eksport `/` nie podnosi uprawnień demona do użytkownika root. Katalogi i pliki bez prawa odczytu zwracają błędy uprawnień. Konfiguruj każdy węzeł niezależnie w pliku `~/.omnitron/config.json`, uruchom go ponownie w ramach standardowego kontrolowanego wdrożenia i sprawdź **Pliki → Węzeł → Katalog główny**. Scal pole `files` z istniejącym obiektem JSON; zachowaj ustawienia roli, uwierzytelniania i transportu. Jest to konfiguracja demona, a nie blok `daemon` w pliku `omnitron.config.ts` projektu.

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
| Brak pola `files` lub `files: { enabled: true }` | Dostęp administratora do katalogu głównego `/` systemu plików |
| `files.roots: [...]` | Zastąpienie ustawienia domyślnego jawnymi eksportami (do 32 katalogów głównych) |
| `readOnly: true` dla katalogu głównego | Zablokowanie edycji, przesyłania, użycia jako celu kopiowania, zmiany nazwy, przenoszenia do kosza i przywracania |
| `files.roots: []` lub `files.enabled: false` | Brak eksportowanych katalogów |

Identyfikatory katalogów głównych to stabilne identyfikatory API; etykiety służą wyłącznie do prezentacji. Ścieżki muszą być bezwzględne. Ścieżki żądań względne względem katalogu głównego odrzucają próby wyjścia poza katalog (traversal), zarezerwowane nazwy tymczasowe (staging), znaki sterujące oraz komponenty będące dowiązaniami symbolicznymi. Katalogi główne są przypięte do swojej ścieżki kanonicznej oraz tożsamości systemu plików na cały czas działania demona. Zmiana przypiętego katalogu wymaga przeglądu konfiguracji i restartu. Kontrole te ograniczają klientów API; nie tworzą jednak piaskownicy systemu operacyjnego chroniącej przed wyścigiem polegającym na podmianie katalogu przez uprzywilejowany proces lokalny. W przypadku wrogich lokalnych obciążeń użyj tożsamości systemowych i izolacji montowań.

Bezpieczeństwo strukturalne jest egzekwowane na każdym węźle, niezależnie od Console. Eksportowany katalog główny oraz stałe krytyczne katalogi hosta (w tym `/etc`, `/usr`, `/var`, katalogi `/System` i `/Users` w systemie macOS oraz ich strukturalne aliasy i podkatalogi) nie mogą mieć zmienianej nazwy ani być przenoszone do kosza. Dodaj pole `protectedPaths` do katalogu głównego, aby zabezpieczyć pozycje specyficzne dla aplikacji, podając ścieżki względne względem tego katalogu. Chroniona pozycja oraz jej katalogi nadrzędne nie mogą zostać przeniesione; zwykłe elementy podrzędne pozostają dostępne do przeglądania, edycji i zmiany nazwy zgodnie z obowiązującymi uprawnieniami katalogu głównego. Jest to ochrona strukturalna, a nie ogólna blokada zapisu w systemie plików ani piaskownica systemu operacyjnego. Niestandardowe ścieżki uzupełniają stałe zabezpieczenia.

Zmiana nazwy modyfikuje jedną nazwę w obrębie tego samego katalogu nadrzędnego; zarówno interfejs użytkownika (UI), jak i węzeł odrzucają puste lub zarezerwowane nazwy, ukośniki, znaki sterujące oraz nazwy przekraczające 255 bajtów w kodowaniu UTF-8. Formularz wykonuje walidację przed wysłaniem; bezpośrednie żądania API/CLI podlegają tym samym kontrolom na węźle. Pole `protectedPaths` zwracane wraz z katalogami głównymi jest wyłącznie informacyjną projekcją dla interfejsu użytkownika, a nie mechanizmem autoryzacji. Starsze węzły wymagają aktualizacji backendu, aby egzekwować nową politykę.

Tymczasowe zapisy i odzyskiwalny kosz znajdują się w prywatnym katalogu `.omnitron-files` w katalogu nadrzędnym danego elementu, na docelowym systemie plików. Katalog musi należeć do użytkownika demona i mieć uprawnienia 0700. Jest on ukryty na listach katalogów i nie można się do niego odwoływać przez API. Pozwala to na eksport `/` bez wymagania prawa zapisu w samym `/` oraz eliminuje problemy z atomową zmianą nazwy między różnymi systemami plików.

## Protokół transferu i odzyskiwanie {#transfer-protocol-and-recovery}

`OmnitronFiles` to usługa przeznaczona dla użytkowników, współdzielona przez Console i CLI. Każda metoda publiczna wymaga uprawnienia `admin`; wywołania wrażliwe ponownie weryfikują bieżącą sesję użytkownika niezależnie od buforowanej autoryzacji transportu. Odczyty zawartości oraz intencje zapisu podlegają audytowi. Wymagane utrwalenie intencji działa w trybie fail-closed. Zawartość plików i ładunki bloków nie są zapisywane w szczegółach audytu.

`OmnitronFileNode` to uwierzytelniany punkt końcowy sieci mesh. Wymaga podpisanej tożsamości `service_role` z podmiotem o prefiksie `mesh:` i akceptuje wyłącznie typowaną unię żądań plikowych w wersji v1 — nigdy dowolnych nazw RPC ani poleceń powłoki. Węzeł płaszczyzny sterowania umieszcza tożsamość aktora w odpowiedniej przestrzeni nazw; potwierdzenia wysyłania oraz elementy w koszu należą do tego aktora. Węzeł nadrzędny rozwiązuje zarejestrowane identyfikatory węzłów za pośrednictwem istniejącego komponentu `SlaveConnector`. Poświadczenia przeglądarkowe użytkownika nie mogą wywoływać tego wewnętrznego punktu końcowego. Transport TCP floty przekazuje zweryfikowaną tożsamość partnera do tego samego kontekstu wywołania, z którego korzystają strażnicy usług i audyt; brak tożsamości kończy się bezpieczną odmową (fail-closed).

Przyjęcie wysyłania używa generowanego przez wywołującego klucza idempotentności, utrwalanego przed wysłaniem zdalnego żądania rozpoczęcia, aby utracona odpowiedź nie spowodowała przydzielenia kolejnej sesji. Kopiowanie najpierw tworzy ograniczony manifest, a następnie przesyła po jednym zweryfikowanym bloku. Węzeł odbierający synchronizuje bajty przed przesunięciem trwałego potwierdzenia. Zduplikowane ramki są akceptowane wyłącznie wtedy, gdy ich wcześniej potwierdzona zawartość jest zgodna. Każdy blok jest chroniony sumą kontrolną SHA-256; zatwierdzenie zapisuje pełny skrót pliku docelowego. Publikacja zwykłych plików wykorzystuje dowiązanie bez nadpisywania z prywatnego obszaru tymczasowego, dzięki czemu niepełne pliki nie są widoczne pod docelową nazwą. Utracona odpowiedź na zatwierdzenie jest uzgadniana względem zapisanego i-węzła docelowego i potwierdzenia, a nie w ciemno powtarzana jako nowa kopia.

Obecny transport wykorzystuje ramki base64 o rozmiarze 256 KiB przesyłane przez istniejące połączenie Netron RPC. Zapewnia ograniczone zużycie pamięci i jawny mechanizm backpressure przy narzucie kodowania wynoszącym mniej więcej jedną trzecią. Bajty przesyłane między węzłami przechodzą obecnie przez demona koordynującego, a nie przez przeglądarkę. Bezpośrednie strumienie binarne między węzłami oraz równoległe adaptacyjne kanały transferu to przyszłe optymalizacje protokołu, a nie obecne gwarancje.

Koordynator utrwala manifesty i postęp w istniejącym magazynie stanu demona. Zadania po restarcie przechodzą w stan **przerwane** i wymagają jawnego wznowienia. Nowe zadania utrwalają swoje pierwotne żądanie, dzięki czemu jawne wznowienie może ponowić przerwane planowanie. Starsze zadania bez zapisanego żądania wymagają ponownego uruchomienia kopiowania. Raz zapisany plan archiwum zawsze ponownie wykorzystuje przyjętą niezmienną migawkę, zamiast po cichu pobierać zmienione pliki źródłowe. Wstrzymanie zaczyna działać w następnym punkcie kontrolnym; przesyłany właśnie blok może zostać dokończony. Bieżące uprawnienia są ponownie sprawdzane podczas planowania oraz między blokami transferu. Anulowanie usuwa niedokończone dane z obszaru tymczasowego, gdy jego wynik jest znany; nigdy nie cofa już opublikowanych plików. Niejednoznaczne zatwierdzenie musi zostać uzgodnione przed anulowaniem.

W zwykłym trybie **Pliki** istniejące pliki docelowe nigdy nie są nadpisywane, a do istniejących katalogów można kopiować dodatkowe elementy. Kopiowanie działa na poziomie pojedynczego pliku i nie stanowi transakcyjnej migawki drzewa: zmiany po stronie źródła powodują błąd sprawdzania wersji danego pliku, natomiast wcześniej ukończone pliki pozostają na miejscu. Zmiana katalogu źródłowego po utworzeniu manifestu nie zamienia manifestu w lustrzaną kopię na żywo.

| Limit | Obecna wartość |
| --- | --- |
| Edytor tekstu | 1 MiB UTF-8, 8 buforów przeglądarki |
| Katalog | 10 000 elementów; 200 na stronę |
| Manifest kopiowania | 200 wybranych źródeł, 10 000 elementów, 32 składowe ścieżki |
| Plik / ładunek kopiowania | 100 GiB |
| Równoległe zadania koordynatora | 4 |
| Przygotowanie / odtwarzanie archiwum na węzeł | 2 / 2 |
| Równoległe żądania do węzła / niedokończone zapisy | 32 / 32 |
| Zachowywane zadania | 100; ukończone lub anulowane zadania z potwierdzonym sprzątaniem zwalniają miejsce |
| Potwierdzenia wysyłania/kosza na węźle | po 1000; niedokończone zapisy i nieprzywrócone elementy z kosza nigdy nie wygasają automatycznie |
| Przenośne pobieranie w przeglądarce | 32 MiB; dla większych plików użyj CLI |

Koordynator kwituje końcowe potwierdzenia dopiero po utrwaleniu kolejnego kursora; zwalnia to miejsce na potwierdzenia bez usuwania opublikowanych plików. Wysyłanie z przeglądarki i CLI kwituje odbiór po pomyślnym zatwierdzeniu. Niepokwitowane potwierdzenia operacji zakończonych lub anulowanych mogą zostać odzyskane po 30 dniach, gdy dziennik się zapełni. Potwierdzenia przywróconych elementów z kosza mogą zostać odzyskane po zapełnieniu dziennika. Osiągnięcie limitu bez rekordów możliwych do odzyskania kończy się jawnym błędem; pliki nie są po cichu usuwane. Przywracanie uzgadnia przeniesienie, które powiodło się przed niepowodzeniem jego pokwitowania w dzienniku, wykorzystując pierwotną tożsamość w systemie plików; niepowiązana zawartość w miejscu docelowym pozostaje konfliktem. Kosz zajmuje miejsce na dysku do momentu przywrócenia plików lub ich obsługi przez administratora poza przestrzenią roboczą. Trwałe usuwanie oraz konfigurowalne limity dyskowe nie są jeszcze zaimplementowane. Nie używaj przestrzeni roboczej jako systemu kopii zapasowych.

Postęp wysyłania i pobierania w przeglądarce należy do danej strony; jej opuszczenie lub zamknięcie może przerwać te operacje, a odmontowanie przestrzeni roboczej (również po cofnięciu dostępu) synchronicznie zamyka przyjmowanie transferów, aby oczekujące obietnice nie wysyłały kolejnych żądań. Przenoszenie wielu elementów do kosza zgłasza dokładny częściowy postęp (`Moved to trash: X of Y confirmed... Z not attempted`), jeśli któryś element zakończy się błędem w trakcie partii. Pobieranie w przeglądarce odczytuje i weryfikuje początkowy blok nawet dla pustych plików (0 bajtów), zachowując ścisłe granice EOF i rozmiaru. Transfery między węzłami należą do demona. Jeśli wysyłanie z przeglądarki utraci odpowiedź publikacji, sprawdź wyświetlone potwierdzenie przed ponowieniem próby. Nie zakładaj, że błąd sieci oznacza, iż plik nie został opublikowany.

## Kopiowanie katalogu przez archiwum {#copy-a-directory-through-an-archive}

Zaznacz dokładnie jeden katalog, wskaż lokalizację docelową w drugim panelu i otwórz Kopiuj.
Tryb wyjściowy jest jawny:

| Tryb | Wynik |
| --- | --- |
| **Pliki** | Zwykłe kopiowanie rekurencyjne; każdy plik jest publikowany osobno |
| **Archiwum** | Nowy plik archiwum w lokalizacji docelowej, bez rozpakowywania |
| **Spakuj i odtwórz** | Archiwum ze źródła jest przesyłane i weryfikowane, a następnie odtwarzane do nowego katalogu docelowego |

Selektor formatu pojawia się po teście możliwości na wybranych węzłach. Obsługiwane
adaptery obejmują TAR, TAR z kompresją gzip/bzip2/xz/Zstandard, ZIP oraz 7-Zip, o ile wymagane
kodeki przejdą test. Dostępność archiwizacji sprawdzana jest na węźle źródłowym;
odtwarzanie wymaga również dekodera na węźle docelowym. Obecny test na węźle docelowym wymaga działającej lokalnej pary koder/dekoder; instalacje zawierające sam dekoder nie są wykazywane jako dostępne. Format 7-Zip obecnie tworzy wyłącznie pliki archiwów. Formaty nigdy nie są wnioskowane na podstawie
rozszerzeń plików ani oznaczane jako dostępne wyłącznie z powodu istnienia pliku wykonywalnego.
Wybrana nazwa pliku archiwum musi kończyć się rozszerzeniem danego formatu; odtwarzany folder
używa zwykłej, zwalidowanej nazwy. Wykryte możliwości pokazują czas obserwacji i można je
ponownie sprawdzić po niedostępności węzła; zwykłe kopiowanie pozostaje dostępne.

Węzeł źródłowy tworzy prywatną migawkę z ograniczonym manifestem, weryfikuje każdy plik
i ponownie sprawdza drzewo katalogów przed kodowaniem. Akceptowane są wyłącznie zwykłe pliki i katalogi: bez dowiązań symbolicznych, plików urządzeń, udostępnionych katalogów głównych ani chronionych drzew strukturalnych. Limity
wynoszą 10 000 elementów, 32 składowe ścieżki oraz po 100 GiB dla danych źródłowych i zakodowanych.
Magazyn migawki źródłowej oraz zakodowane dane zajmują dysk do momentu ukończenia lub
anulowania. Wstrzymanie zatrzymuje pracę koordynatora w punktach kontrolnych; już przyjęte
prace tworzenia migawki lub odtwarzania na węźle mogą zostać dokończone. Aktywne natywne zadania archiwizacji blokują także przekazanie backendu; zamknięcie anuluje je i opróżnia ich kolejkę przed zwolnieniem dziennika. Anulowanie zleca sprzątanie i zachowuje
nierozstrzygniętą publikację do jawnego odzyskania.

Pliki archiwów korzystają ze standardowego atomowego potwierdzenia publikacji pliku. Odtwarzane katalogi
używają wyłącznej rezerwacji miejsca docelowego oraz zapisanych tożsamości systemu plików:
istniejące elementy nigdy nie są zastępowane, a sam folder może stać się widoczny już podczas publikowania jego
zweryfikowanej zawartości. To **nie jest** atomowa zmiana nazwy drzewa. Kolejka
oznacza niekompletną publikację; Wznowienie uzgadnia to samo potwierdzenie zamiast
rozpoczynać kolejne kopiowanie. Odbiorcy muszą poczekać na stan **zakończone**, zanim zaczną korzystać z tego
folderu. Narzędzia archiwizacji generują wyłącznie bajty; nie wybierają ścieżek w systemie plików ani nie
rozpakowują elementów archiwum do katalogów publicznych. Przyjęty manifest określa
ścieżki, długości oraz skróty. Odtworzone pliki zachowują podstawowe bity uprawnień z manifestu. Przenośne kodowanie archiwum zachowuje bity wykonywalności, grupy i pozostałych użytkowników, jednocześnie zapewniając właścicielowi prawo odczytu dla plików oraz odczytu, zapisu i przeszukiwania dla katalogów; własność, listy ACL ani atrybuty rozszerzone nie są przenoszone.

Jeśli kopiowanie lub anulowanie zostało ukończone, lecz nie można potwierdzić usunięcia migawki źródłowej albo
sprzątania potwierdzenia na węźle docelowym, wynik pozostaje oznaczony jako zakończony/anulowany ze statusem
**oczekujące na sprzątanie**. Akcja **Ponów sprzątanie** (w CLI `files resume`) ponawia wyłącznie to sprzątanie. Nie powtarza
transferu ani nie nadpisuje lokalizacji docelowej. Takie zadania są zachowywane do momentu potwierdzenia
sprzątania.

## CLI {#cli}

`omnitron files` korzysta z tej samej usługi. Wszystkie polecenia obsługują globalny tryb `--json`. Lokalne CLI dysponuje zaufaną tożsamością lokalnego gniazda; nie dziedziczy konta przeglądarkowego, więc własność jego transferów i elementów w koszu jest oddzielna.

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

`files list --after <name> --revision <version>` pobiera kolejną stronę katalogu. `files save <path> --from <local-file> --version <version>` wykonuje zapis ze sprawdzeniem wersji; `--version new` tworzy plik bez nadpisywania. Udane wywołanie `omnitron --json files save` zwraca metadane pliku wraz z nową rewizją. Użyj tej rewizji przy kolejnej weryfikowanej edycji. Polecenia `files rename <path> --to <root-relative-path> --version <version>` oraz `files trash <path> --version <version>` wymagają jawnie odczytanej wersji; nowa ścieżka przy zmianie nazwy musi zachować ten sam katalog nadrzędny. Do odzyskiwania służą polecenia `files trash-list --root <id>` oraz `files restore <trash-id> --node <id>`. Polecenie `files mkdir <path> --root <id>` tworzy katalog.

`files upload <path> --from <local-file> --root <id>` strumieniowo przesyła zweryfikowane bloki. `files download <path> --to <new-local-file> --root <id>` najpierw zapisuje dane w lokalnym obszarze tymczasowym i odmawia nadpisania istniejącego pliku. Po niejednoznacznym wysłaniu polecenia `files upload-status <id>`, `files upload-finish <id>` oraz `files upload-abort <id>` sprawdzają i uzgadniają jego potwierdzenie na wybranym węźle `--node`. Operacja finish nie może opublikować niekompletnych danych; operacja abort nie może odrzucić nierozstrzygniętego potwierdzenia w trakcie zatwierdzania.

## Typowani klienci API {#typed-api-clients}

Ta sama uwierzytelniana usługa jest dostępna poprzez interfejs `IOmnitronFilesService` z pakietu
`@omnitron-dev/omnitron/dto/services`. Uzyskaj jej proxy `OmnitronFiles` przez istniejące
uwierzytelnione połączenie Netron; wywołania użytkownika wymagają tej samej aktywnej sesji
administratora co Console. Nie wywołuj bezpośrednio wewnętrznego punktu końcowego sieci mesh.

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

Zwrócone zadanie stanowi wynik przyjęcia operacji, a nie potwierdzenie jej ukończenia. Odczytuj `transfers`
i używaj `controlTransfer` do wstrzymywania, wznawiania lub anulowania. Poczekaj na stan **zakończone** i
osobno sprawdzaj `cleanupPending`; warunek `bytes === totalBytes` nie potwierdza
odtworzenia ani publikacji. Wykryte możliwości mogą ulec zmianie po ich sprawdzeniu, więc wybrany format podlega ponownej weryfikacji podczas zgłaszania transferu i w trakcie jego realizacji.

| Kontrakt | Znaczenie |
| --- | --- |
| `FileLocation` | Zarejestrowany węzeł, udostępniony katalog główny i ścieżka względna względem tego katalogu |
| `FileRoot`, `FileEntry` | Polityka katalogu głównego oraz odczytane metadane i wersja; metadane nie nadają uprawnień |
| `FileDocument` | Ograniczona zawartość UTF-8, znacznik BOM i wersja używane przy zapisach ze sprawdzeniem wersji |
| `FileArchiveCapabilities` | Wykryte formaty na węźle, obsługiwane tryby wyjściowe oraz ograniczenia |
| `FileTransfer` | Trwała faza, postęp, dowód publikacji, błędy i stan sprzątania |

`FILE_ARCHIVE_FORMATS` zawiera listę formatów protokołu; nie gwarantuje, że są one zainstalowane
na węźle. Funkcje `fileNameError` oraz `fileStructureError` wspierają pomocniczą walidację w interfejsie użytkownika;
węzeł niezależnie egzekwuje sprawdzanie nazw, struktury oraz uprawnień.

## Odwołania projektowe i punkty rozszerzeń {#design-references-and-extension-points}

Model interakcji porównuje reprezentatywne menedżery ze środowisk desktopowych, terminalowych i przeglądarkowych; nie jest to próba skatalogowania wszystkich menedżerów plików.

| Odwołanie | Zastosowana zasada |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) i [kolejka transferu](https://winscp.net/eng/docs/ui_queue) | Niezależne panele, jawne źródło i miejsce docelowe, postęp w tle |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Operacje dwupanelowe i praca między serwerami |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Wydajna nawigacja z klawiatury i zintegrowana edycja |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Karty, szybka nawigacja i stopniowe wyświetlanie szczegółów |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Przejrzystość źródła i miejsca docelowego oraz niezależne widoki |
| [File Browser](https://github.com/filebrowser/filebrowser) i [Filestash](https://www.filestash.app/sftp-client.html) | Przeglądarkowa przestrzeń robocza łącząca nawigację, transfer i edycję |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Widoczna tożsamość zdalna podczas edycji |

Prism dostarcza karty z indywidualnymi przyciskami zamykania, okna widoku tabel, okna dialogowe potwierdzeń, motyw i układ aplikacji. MUI dostarcza tabele, menu, ścieżki nawigacyjne, responsywne okna dialogowe i dostępne kontrolki. CodeMirror dostarcza ładowany leniwie silnik edycji kodu zamiast drugiego edytora tekstu sformatowanego. Dodanie przestrzeni roboczej nie wymaga przebudowy żadnego współdzielonego pakietu Titan/Prism.

Przyszłe prace są celowo oddzielone od kontraktu v1: bezpośredni uwierzytelniony transfer binarny, trwałe uzgadnianie przesyłania plików z przeglądarki, porównywanie/synchronizacja katalogów, rekurencyjne wyszukiwanie indeksowane, konfigurowalna retencja/limity kosza, bogatsze kodeki podglądu oraz opcjonalne delegowane uprawnienia agentów dla poszczególnych katalogów głównych. Dostęp agenta musi stanowić jawne zawężenie uprawnień człowieka, a nie token administratora przekazany do SDK dostawcy. Zobacz [architekturę agentów](./agents.md) i [dostęp](./access.md).

Aktywne migawki archiwów i zadania przywracania blokują przekazanie backendu do czasu ich zakończenia. Podczas zamykania demon anuluje ich procesy potomne i czeka na ich zakończenie, zanim zamknie prywatny magazyn przejściowy.
