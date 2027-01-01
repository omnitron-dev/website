---
sidebar_position: 11
id: "pl/omnitron/console"
slug: "/pl/docs/omnitron/console"
title: "Konsola webowa"
description: "Znajdź właściwą aplikację, analizuj razem stan gotowości i metryki oraz porównuj widok w Console ze sprawdzeniem tylko do odczytu w CLI."
locale: "pl"
canonicalId: "omnitron/console"
canonicalSha256: "cac1d7ae68945a92"
---

# Konsola webowa {#web-console}

Console pomaga odpowiedzieć na dwa różne pytania. **Czy proces działa?** Sprawdź
jego instancję i generację. **Czy może obsługiwać ruch?** Zweryfikuj testy
gotowości aplikacji oraz ich ostatnią obserwację.

Na zarządzanej instalacji uruchom najpierw `omnitron webapp status`. Gdy
Console jest uruchomione, otwórz adres URL z tego raportu i zaloguj się. Skrót
`omnitron webapp open` może również uruchomić tymczasową instancję Console, jeśli
jest zatrzymana. Do sprawdzenia w trybie tylko do odczytu użyj polecenia status.

Ten przewodnik opisuje [Console w wersji 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45/apps/omnitron/webapp).
Korzysta ono z tych samych usług RPC Netron co CLI. Wybrana przestrzeń robocza
oraz Twoje uprawnienia decydują o tym, które dane i akcje są dostępne.

## Odczytywanie ostrzeżenia {#read-a-warning}

Zrzuty ekranu wykorzystują przykładowe dane z wersji poglądowej Console.
Porównaj stos, gotowość i metryki. Kliknij obraz, aby otworzyć go w pełnym rozmiarze.

<ConsoleGuide hydrate="visible" locale="pl" />

1. W widoku **Sample → staging → Overview** porównaj **Process** i **Health**
   dla `search`. Wszystkie siedem aplikacji działa. Jedna zgłasza ostrzeżenie.
2. Otwórz **search → Overview**. Cztery z pięciu testów kończą się sukcesem. Kolejka
   indeksowania zgłasza 42 oczekujące dokumenty, a najstarszy z nich trafił do kolejki 35 sekund temu.
3. Otwórz **Metrics**. Od uruchomienia procesu trzy żądania zwróciły status 5xx.
   Kafelek opóźnień obejmuje 60 sekund, a wykresy pokazują pięć minut. Na podstawie
   samej sumy nie da się ustalić czasu wystąpienia błędów.
4. Użyj **View logs** w przeglądzie aplikacji, aby zbadać przedział czasu
   wokół ostrzeżenia. Zanim rozważysz restart, sprawdź, czy kolejka się opróżnia.
   Sama liczba nie mówi, czy indeksowanie utknęło.

Aby uzyskać drugi widok tego samego stosu, użyj
[kreatora poleceń tylko do odczytu](./cli.md#inspect-one-stack) dla projektu
`sample` i stosu `staging`. Jeśli którakolwiek nazwa różni się od bieżącego
celu, najpierw przełącz przestrzeń roboczą.

### Które uruchomienie przeglądam? {#which-launch}

Na karcie lokalnej aplikacji odczytaj **Runtime → Generation** wraz z
uchwytem kontrolera i identyfikatorem procesu. Aplikacja może zachować swoją nazwę
po restarcie. Sprawdź te trzy panele przed wyciągnięciem wniosków.

| Panel | Co obejmuje odczyt | Co zrobić dalej |
| --- | --- | --- |
| **Overview** | Stan procesu i gotowość są rozdzielne. Raport z innej generacji nie potwierdza tego uruchomienia. | Najpierw przeczytaj ostrzeżenia i błędy. Jeśli raport wygasł lub odświeżenie się nie powiodło, sprawdź znacznik czasu przed oparciem się na wcześniejszych wynikach. |
| **Logs** | Strumień końcowy śledzi lokalny uchwyt aplikacji. Może obejmować wiele uruchomień. | Porównaj znaczniki czasu z uruchomieniem. Użyj **Pause**, aby odczytać stabilne okno, oraz **Refresh logs**, aby pobrać jednorazowo. |
| **Metrics** | Agregat dotyczy lokalnego uchwytu. Historia CPU i pamięci wymaga osobnego uprawnienia. | Wybierz **History**, a następnie **Data**, aby zobaczyć ostatnie, średnie i szczytowe wartości. Kreska oznacza brak bieżącej próbki. Zero oznacza zmierzone zero. |

**View logs** przenosi fokus na kartę Logs. Możesz zapisać adres URL aplikacji
z `?tab=logs` lub `?tab=metrics` w zakładkach. Tekst wyszukiwania nie jest zapisywany w URL.
Zmiana panelu zatrzymuje odczyty w tle poprzedniego panelu.

## Zakres przestrzeni roboczej i stosu {#workspace-and-stack-scope}

**Omnitron** pokazuje kontroler i jego lokalne procesy. **Projects** otwiera rejestr. Wybierz projekt, aby pracować z jego stosami, aplikacjami i wdrożeniami. Strony takie jak **Logs** i **Topology** są dostępne w obu przestrzeniach roboczych i prezentują odpowiadający im inwentarz.

Załóżmy na przykład, że projekty `reports` i `billing` uruchamiają aplikację o nazwie `api` w stosie `dev`. Z systemowego widoku **Overview** otwórz wiersz `reports/dev/api`. Adres docelowy to `/projects/reports/apps/dev/api`. Nagłówek identyfikuje projekt, a na pasku bocznym aktywna jest pozycja **Applications**. Przy dostępie do inwentarza nadrzędny element ścieżki nawigacyjnej otwiera listę aplikacji. Udostępniony link, nowa karta i przeładowanie wskazują tę samą aplikację. Przycisk Wstecz w przeglądarce wraca do przestrzeni roboczej, z której przeszedłeś.

Wybierz **All stacks**, aby zobaczyć pełny inwentarz projektu. Wybierz konkretny stos, aby zawęzić listy, na przykład `/projects/reports/apps?stack=dev`. Szczegóły stosu mają własny adres, taki jak `/projects/reports/stacks/dev`. Wydanie należy do swojego projektu budowania i może zawierać obserwacje z kilku stosów. Wybór stosu zawęża te obserwacje i ustawia początkowy cel wdrożenia.

Plakietka przestrzeni roboczej zlicza stosy projektu. Stopka podsumowuje bieżący zakres. Na wąskich ekranach nagłówek wyświetla wyłącznie nazwę stosu. Otwórz selektor, aby przeczytać długą nazwę w całości.

## Spójne rozmieszczenie akcji {#consistent-action-placement}

Poziome elementy sterujące na kartach i w wierszach umieszczają akcję usuwania na początku, z dodatkowym
odstępem przed zwykłymi poleceniami. Stopki kart skupiają zwykłe polecenia
na końcu, a grupy zawijają się na wąskich ekranach. Kontrolki zawierające wyłącznie
ikony opisują swoją akcję i zasób na potrzeby technologii wspomagających.

Menu przepełnienia korzystają ze współdzielonego komponentu `RowActions`: najpierw zwykłe polecenia,
a na końcu, za separatorem, polecenia destrukcyjne. Nawigacja klawiaturą zachowuje tę
kolejność, a Escape wraca do elementu wyzwalającego. Okna potwierdzenia utrzymują przycisk Anuluj
przed jawnym potwierdzeniem operacji destrukcyjnej. Zmiana kolejności kontrolek nigdy nie znosi
weryfikacji ról, ograniczeń własności, stanów nieaktywnych ani kroków potwierdzenia.

## Jeden model obsługi klawiatury {#one-keyboard-model}

Console wykorzystuje trzy poziomy fokusu: **Console → obszar przestrzeni roboczej → kontrolka**.
Widoczna obwódka fokusu oznacza aktywną kontrolkę; zaznaczenie pliku jest niezależne od
kursora. Paleta poleceń używa tej samej autoryzowanej nawigacji co pasek boczny.
Polecenia klawiaturowe wywołują istniejące akcje i zachowują weryfikację uprawnień,
okna potwierdzenia oraz stany nieaktywne.

| Zakres | Klawisze | Akcja |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Znajdź dostępną stronę lub polecenie |
| Console | Ctrl/Cmd+/ | Otwórz przewodnik po skrótach klawiaturowych |
| Obszary | F6 / Shift+F6 | Przechodź w przód / wstecz między nawigacją, narzędziami, tabelami i przestrzeniami roboczymi |
| Bieżący widok | `/`, R | Ustaw fokus na dostępnym polu wyszukiwania; odśwież bieżący widok |
| Kontrolki | Tab / Shift+Tab | Przechodź między kontrolkami; strzałki obsługują karty i menu |
| Tabele | Up/Down, Home/End, Page Up/Down | Przeglądaj wiersze; Enter otwiera, Spacja zaznacza, Escape wraca do widoku tabeli |
| Lista plików | Tab / Shift+Tab | Wejdź do panelu na jego liście plików; przełączaj A/B, także na wąskich ekranach |
| Pliki | Escape | Przełączaj się między listą plików a jej kontrolkami |
| Lista plików | Shift+Up/Down, Space, Ctrl/Cmd+A | Rozszerz zaznaczenie, przełącz wybór pliku, zaznacz załadowane wpisy |
| Pliki | Enter, Left/Right, Alt+Left/Right | Otwórz, katalog nadrzędny/wybrany, historia katalogów |
| Pliki | Ctrl/Cmd+L | Edytuj bieżącą ścieżkę |
| Pliki | F2, F4, F5, Delete | Zmień nazwę, otwórz/edytuj, skopiuj do drugiego panelu, przenieś do kosza |
| Logi | Home | Przejdź do najnowszych wyświetlanych logów |
| Topologia | 0, 1 | Dopasuj graf, przywróć czytelną skalę |

Wejście do panelu plików za pomocą Tab z paska bocznego, klawisza F6 lub programowego fokusu ustawia
fokus na liście plików, tak samo jak wskazanie wiersza kursorem. Następnie Tab przełącza między panelem A i B.
Escape przechodzi do narzędzi panelu, gdzie działa zwykła nawigacja Tab; ponowny Escape
wraca do listy. Kliknięcie pola tekstowego lub selektora celowo zachowuje jego
natywne działanie. F6 przenosi fokus między obszarami przestrzeni roboczej, z pominięciem zagnieżdżonych ścieżek nawigacyjnych.
Pozwala też opuścić pole wprowadzania SSH; w oknie edytora przełącza kolejno karty, narzędzia
i dokument tego okna, nigdy kontrolki w tle. Pozostałe skróty oraz wprowadzanie tekstu pozostają w obrębie danego komponentu;
Console nie przechwytuje wpisywanych poleceń, składania tekstu ani obsłużonych zdarzeń klawiatury.
Okna dialogowe zawieszają polecenia działające w tle. Zachowana, ukryta przestrzeń robocza Pliki lub SSH
nie może wykonywać skrótów należących do innej strony.

Paleta poleceń korzysta z komponentu Prism `CommandPalette`; wspólne zachowanie tabel i wyszukiwania
pochodzi z komponentów Prism `TableViewport` oraz `SearchInput`. Nowe sekcje Console powinny używać
tych prymitywów oraz atrybutu `data-keyboard-region` dla istotnych obszarów. Istniejące
przyciski wyszukiwania i odświeżania mogą udostępniać `data-console-command`; wyspecjalizowane przestrzenie robocze
przypisują akcje kontekstowe za pomocą `useConsoleActions`, aktywne tylko wtedy, gdy są widoczne.
Unikaj dodawania kolejnego globalnego nasłuchiwacza `keydown`. Utrzymuj wspólne wywołanie zwrotne dla każdego polecenia
i odpowiadającej mu kontrolki myszy oraz ponownie weryfikuj uprawnienia na granicy RPC.

## Dowody zależności w topologii {#dependency-evidence-in-topology}

Topologia łączy zmierzony stan procesów i kontenerów ze skonfigurowanymi relacjami.
`OmnitronProject.getTopology` korzysta z tych samych definicji aplikacji, mechanizmu rozwiązywania
infrastruktury, kolejności pierwszeństwa zmiennych środowiskowych oraz odniesień do sejfu stosu co kreator uruchomień.
Diagnostyka tylko do odczytu używa przechwyconych metadanych rozruchowych i plików konfiguracyjnych;
nigdy nie importuje kodu rozruchowego aplikacji ani nie kompiluje ich źródeł. Metadane
są zachowywane podczas przekazywania między backendami. Gdy nie jest dostępna żadna przechwycona deklaracja,
zależności plikowe i środowiskowe nadal są wyświetlane, a pokrycie jest oznaczane jako niepełne.
Mechanizm wyodrębnia punkty końcowe baz danych, Redis, S3 oraz zadeklarowanych usług, a także `dependsOn`.
Nie wymaga to osobnej konfiguracji grafu. Współdzielone usługi otrzymują połączenia od
każdego konsumenta; zewnętrzne punkty końcowe są osobnymi węzłami o statusie **configured / unknown**
do czasu pojawienia się niezależnego dowodu z czasu wykonania.
Lokalny punkt końcowy loopback może zostać dopasowany do współdzielonego kontenera w innym projekcie na
tym samym demonie, jeśli jego usługa i opublikowany port jednoznacznie wskazują dokładnie jednego dostawcę.
Zdalne adresy loopback pozostają na swoim fizycznym węźle; niejednoznaczne dopasowania pozostają
skonfigurowanymi punktami końcowymi. Widok systemowy ogranicza ostrzeżenia o pokryciu dla konkretnych aplikacji do
aplikacji, które wyświetla, podczas gdy widoki projektów zachowują pokrycie swojego stosu.

Wybierz węzeł i otwórz **Connections**, aby przejrzeć dostawców, konsumentów oraz
klucze konfiguracyjne ustanawiające każdą relację. Strzałki wskazują kierunek od konsumenta do
dostawcy; powiązania własności mają etykietę **Provisioned for**. Przerywane linie zależności opisują
konfigurację, a nie zmierzony ruch sieciowy. Dane uwierzytelniające użytkownika, ścieżki URL, parametry zapytania, skróty
ani poświadczenia nigdy nie trafiają do odpowiedzi topologii. Brakujące definicje lub
niedostępne wsparcie backendu skutkują komunikatem o niepełnych danych zamiast
pozornie kompletnego, pustego grafu.

Systemowa przestrzeń robocza łączy aplikacje i kontenery tego demona ze zdalnymi
obserwacjami stosów w ramach projektów; przestrzeń robocza projektu zawęża ten inwentarz. Nie jest to śledzenie pakietów: dowolne
połączenia tworzone wyłącznie wewnątrz kodu aplikacji nie są wywodzone, a bieżąca
konfiguracja może różnić się od działającego procesu, który nie został jeszcze zrestartowany. Zielony
kontener potwierdza wyłącznie zgłoszony przez niego stan zdrowia, a nie połączenie każdego konsumenta z nim.

CLI zwraca te same dowody:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Tory konsumentów i dostawców pozostawiają miejsce na połączenia i na wąskich ekranach układają się w jedną
kolumnę. Wybór węzła wyróżnia jego połączenia; inspektor udostępnia również
reprezentację tekstową. Płaszczyzna sterowania pojawia się raz jako systemowa przestrzeń robocza,
a nie jako pusty projekt aplikacji. Tożsamość pakietu odróżnia ją od aplikacji
użytkownika, która przypadkiem nosi nazwę `omnitron`.

## Stos technologiczny {#tech-stack}

| Warstwa | Wybór |
| ----- | ------ |
| Framework | React 19 |
| Budowanie | Vite 8 z `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| Komponenty UI | `@mui/material` (Emotion) oraz wybrane komponenty z `@omnitron-dev/prism` |
| Klient RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) przez HTTP + WebSocket |
| Wykresy | Prism `Chart` / `useChart` (leniwie ładowane ApexCharts) |
| Grafy | `@xyflow/react` v13 (topologia, grafy zależności) |
| Stan | Magazyny `zustand` w `src/stores/` |
| Podział kodu | `React.lazy()` na poziomie strony; xterm ładuje się z SSH; komponenty Prism używają jawnych podścieżek |

## Struktura systemu plików {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — zasoby statyczne dostarczane bez zmian
- `src/`
  - `main.tsx` — punkt wejścia
  - `app.tsx` — główny komponent <App/>
  - `routes/` — definicja routera
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — leniwie ładowane sekcje Console
  - `components/` — współdzielone bloki interfejsu UI
  - `hooks/` — własne hooki Reacta
  - `netron/` — klient Netron i typowane powiązania usług demona
  - `auth/` — sesja, efektywne uprawnienia i dostęp do stron
  - `stores/` — magazyny stanu zustand
  - `assets/` — ikony
  - `utils/`
  - `stubs/` — zaślepki fs/path dla wbudowanych modułów Node wciąganych przez Prism
:::

## Mapa tras {#route-map}

Pasek boczny i paleta poleceń korzystają z tych samych celów nawigacji, uprawnień oraz pięciu grup zadań (**Obszar roboczy**, **Dostarczanie**, **Obserwowalność**, **Infrastruktura** i **Administracja**). Nagłówek udostępnia podpisany przycisk **Polecenia** (`Ctrl/Cmd+K`) oraz menu **Konto** wyświetlające nazwę użytkownika i rolę, jawny wybór motywu (**Jasny**, **Ciemny**, **Użyj motywu systemowego**), **Skróty klawiszowe** i **Wyloguj**. Demon weryfikuje każdy odczyt oraz akcję w momencie wywołania przez Console. Po zalogowaniu zasób można otworzyć, podając jego obszar roboczy i nazwę publiczną. Nieprawidłowe lub nieautoryzowane adresy wyświetlają komunikat o niedostępności z bezpośrednim linkiem do pierwszej dostępnej strony startowej, bez ponawiania odrzuconych zapytań; zapisane zakładki przed przejściem sprawdzają uprawnienia oraz istnienie stosów.

| Zakres | Sekcje | Przykładowe adresy URL |
| --- | --- | --- |
| System | Projekty, Węzły, Kopie zapasowe, Obszar roboczy SSH, Pliki, Ślady, Alerty, Dostęp, Audyt, System, Ustawienia oraz Odzyskiwanie właściciela | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projekt | Aplikacje i Stosy | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Oba | Przegląd, Agent Studio, Przepływy, Wydania, Wdrożenia, Potoki, Logi, Metryki, Topologia, Kontenery oraz Kreator paneli | `/` i `/projects/reports`, `/flows` i `/projects/reports/flows`, `/metrics` i `/projects/reports/metrics?stack=dev` |

Lokalna aplikacja projektu otwiera się w sekcji **Aplikacje** tego projektu. Zdalne wdrożenie otwiera stos, który je raportuje. Samodzielny proces należy do kontrolera i można go badać z poziomu systemowego widoku **Przegląd**. Uprawnienia konta do inspekcji procesu oraz do jego uruchamiania lub zatrzymywania są sprawdzane oddzielnie.

## Strona po stronie {#page-by-page}

### Przegląd {#dashboard}

Wybierz projekt i stos, aby zobaczyć jego aplikacje, w tym te obserwowane na węźle zdalnym. W systemowym obszarze roboczym inwentarz obejmuje procesy tego demona, pogrupowane według projektów z rejestru w zwijanych wierszach **Według projektu** (wyświetlających liczbę problemów oraz sumę aplikacji online dla projektu, wraz z osobną grupą **Nieprzypisane procesy**) oraz przełącznik **Lista** umożliwiający zestawienie wszystkich aplikacji obok siebie pod kątem zużycia zasobów. Powrót ze strony szczegółów aplikacji przywraca obszar roboczy, wiersz, wyszukiwanie/filtry, tryb widoku oraz zwinięte grupy.
Podsumowanie zlicza aplikacje online i działające stosy oraz sumuje zużycie CPU i pamięci rezydentnej zgłoszone dla bieżącego wyboru.

Analizuj **Proces** i **Kondycję** łącznie. Aplikacja może być online, podczas gdy jej sonda kondycji zwraca błąd. **Kondycja nieznana** oznacza, że kontroler nie ma żadnych obserwacji. Potwierdzone awarie i aplikacje w stanie obniżonej sprawności pojawiają się jako pierwsze. Użyj pola wyszukiwania aplikacji (**Filtruj aplikacje**, klawisz Escape czyści pole, zachowując fokus) wraz z opcją **Wymaga uwagi**, aby zawęzić tabelę. Zatrzymane aplikacje ukrywają zastępcze zerowe wartości CPU, pamięci, czasu działania i liczby restartów; sekcja **Rozkład zasobów** obejmuje wyłącznie aplikacje online. Jeśli adres URL wskazuje stos, który już nie istnieje w projekcie, Przegląd wyświetla ostrzeżenie z przyciskiem **Zobacz wszystkie stosy**. Z systemowego obszaru roboczego dostępny jest też bezpośredni odnośnik do sekcji **Metryki**. Przy odpowiednich uprawnieniach nazwa lokalna otwiera daną aplikację, a nazwa zdalna otwiera stos, który ją zgłosił.

Rozwiń sekcję **Rozkład zasobów**, aby porównać sześć największych odczytów CPU lub pamięci w ramach bieżącego wyboru. Od wersji Console 0.4.13 tytuł i ikona strzałki współdzielą jeden przełącznik. Użytkownicy klawiatury mogą przenieść na niego fokus klawiszem Tab i przełączać go za pomocą Enter lub Spacji. Skala dopasowuje się do najwyższego odczytu. Zużycie CPU może przekroczyć 100%, gdy wykorzystywanych jest kilka rdzeni. Nieudane odświeżenie wskazuje źródło błędu i zachowuje ostatnie dostępne odczyty. Przed pierwszym udanym odczytem inwentarza Console wyświetla błąd i proponuje **Ponów**. Okresowe odpytywanie jest wstrzymywane, gdy karta przeglądarki jest ukryta.

### Lista i szczegóły aplikacji {#apps-list--detail}

Otwórz sekcję **Aplikacje** w projekcie. Każdy wiersz identyfikuje jedno wdrożenie oraz jego stos, stan procesu, zaobserwowaną kondycję, liczbę instancji, PID, czas działania, CPU i pamięć. Wyszukuj po nazwie aplikacji lub stosu albo filtruj według stanu procesu. Wyczyszczenie tych filtrów przywraca inwentarz w obrębie wybranego stosu.

W przypadku aplikacji lokalnej zakładka **Przegląd** pokazuje pomiary procesu, zadeklarowane pule procesów, stan budowania w trybie obserwacji (**Obserwacja wyłączona**, **Obserwacja niepotwierdzona**, próba budowania względem zaakceptowanej generacji oraz **Ostatnia nieudana aktualizacja widziana tutaj** po odzyskaniu) i kontrole kondycji. Zakładka **Logi** wyświetla wpisy logów oraz filtry poziomów, otwierając się bezpośrednio dla wybranego środowiska uruchomieniowego i zachowując poprzednie filtry listy po powrocie. Zakładka **Metryki** wczytuje swoją historię po otwarciu. Operatorzy z odpowiednimi uprawnieniami mogą uruchomić zatrzymaną aplikację, zrestartować lub zatrzymać działającą albo odświeżyć obserwacje. Wspólna blokada oczekujących poleceń w obrębie karty obejmuje **Aplikacje**, szczegóły aplikacji oraz **Topologię** (utrzymując blokadę operacji w toku dla uchwytu procesu, dzięki czemu równoczesne kliknięcia na jednym procesie nie zduplikują poleceń, a do potwierdzenia **Restartu** wymagana jest nowa generacja uruchomienia — nie sama zmiana PID); błędy pozostają przypisane do danego projektu, stosu i uchwytu. Jeśli polecenie przekroczy limit czasu lub utraci potwierdzenie RPC, Console zaleca sprawdzenie procesu przed ponowieniem próby i odświeża inwentarz zamiast raportować niepowodzenie jako pewne. Zdalne akcje cyklu życia należą do docelowego stosu.

### Stosy {#stacks}

Sekcja **Stosy** wyświetla karty dla bieżącego zakresu, w tym status środowiska uruchomieniowego, liczbę aplikacji online i skonfigurowanych oraz liczbę węzłów.

Otwórz stos, aby zbadać jego środowisko uruchomieniowe. Podsumowanie przedstawia gotowość, pokrycie (w tym `X/Y nodes observed`, gdy inwentarz aplikacji jest częściowy), kondycję replikacji (oznaczając `Check replication on N node(s)`, gdy węzeł zgłasza problem o podwyższonym priorytecie lub ostatni błąd nawet przy aktualnej kolejce) oraz wszelkie zaobserwowane awarie lub problemy z zachowaniem stanu (`Not ready`). Zakładka **Środowisko uruchomieniowe** wyświetla listę aplikacji i infrastruktury wraz z przełącznikiem **Szczegóły procesu**, który utrzymuje kolumny PID, czasu działania i pojedynczej instancji zwinięte do czasu ich rozwinięcia. Zakładka **Wydania i historia** wczytuje dowody uruchomienia oraz odnotowane wyniki z opóźnieniem dopiero po otwarciu i odpytuje stan wydania wyłącznie wtedy, gdy jest aktywna. Zakładka **Konfiguracja** pokazuje deklarację i politykę infrastruktury. Dla operatora uprawnionego do wprowadzania zmian ta zakładka nosi nazwę **Konfiguracja i akcje**. Uruchamianie, wdrażanie i zatrzymywanie korzystają ze standardowych ścieżek przeglądu i autoryzacji.

Stos z potwierdzonym podpisanym zatrzymaniem udostępnia operatorom akcję **Wznów zainstalowane aplikacje**. Strona szczegółów prezentuje potwierdzenie odbioru dla każdego celu, zatwierdzone aplikacje oraz przyczynę błędu. Po częściowym odzyskaniu lub w przypadku starszego potwierdzenia opcja **Przejrzyj nowe zatrzymanie…** otwiera inwentarz do ponownego przeglądu. Zobacz [Wznawianie zainstalowanych aplikacji](./projects.md#resume-installed-applications).

Przycisk **Diagnozuj** na karcie stosu lub na stronie jego szczegółów otwiera raport gotowości na żądanie. Jest on niezależny od uruchomienia: nigdy nie aprowizuje usług, nie startuje aplikacji, nie wykonuje poleceń kontroli kondycji kontenerów ani nie aplikuje migracji. Wskaźnik postępu pojawia się natychmiast; wyniki zawierają czas obserwacji, indywidualne przyczyny oraz kolejne kroki. Filtr **Wymaga uwagi** ukrywa zweryfikowane kontrole. Nieudane odświeżenie zachowuje poprzedni raport i oznacza go jako nieaktualny.

Raport rozróżnia stany **Zweryfikowano**, **Planowana zmiana**, **Zablokowano** oraz **Niezweryfikowano**. Brakujący kontener PostgreSQL może być planowanym utworzeniem; nazwa należąca do innego stosu lub zajęty port stanowią blokadę. Brakujące obrazy wymagają pobrania; brakujące nazwane wolumeny zostaną uruchomione jako puste. Brakujące montowania powiązań (bind mounts) blokują uruchomienie zamiast być traktowane jako nadający się do użytku pusty katalog konfiguracyjny.

Diagnostyka tylko do odczytu korzysta z zapisanych deklaracji rozruchowych oraz bieżącej statycznej konfiguracji aplikacji. Brakujące lub zmienione deklaracje pozostają niezweryfikowane. Administratorzy mogą użyć opcji **Odśwież deklaracje…**, która jawnie importuje zaufany kod projektu w odizolowanych procesach, a następnie powtórzyć diagnostykę. Jest to uprawnienie niezależne od samego podglądu raportu.

Pierwsza implementacja weryfikuje lokalne wymagania wstępne Dockera. W przypadku stosów zdalnych waliduje konfigurację i rozmieszczenie, ale jawnie pozostawia wymagania wstępne hosta docelowego jako niezweryfikowane; nigdy nie używa Dockera z tej stacji roboczej jako dowodu dla węzła zdalnego. Aby uzyskać uzupełniające dowody RPC i usług hosta, użyj diagnostyki w sekcji Węzły oraz polecenia `omnitron infra inspect project/stack`. Poświadczenia bazy danych, schemat, migracje i pomyślne uruchomienie aplikacji pozostają poza zakresem tego sprawdzenia.

Proporcje stosów i aplikacji oznaczają odpowiednio **uruchomione / skonfigurowane** oraz **wdrożenia online / skonfigurowane**. Projekt z jednym działającym stosem zdalnym i jednym zatrzymanym stosem lokalnym wyświetla `1/2 stacks`, a sześć aplikacji zadeklarowanych w obu stosach wyświetla `6/12 apps`. Wybranie wyłącznie stosu lokalnego daje `0/1` oraz `0/6`. Stopka i panel główny odczytują stosy oraz aplikacje z tej samej odpowiedzi inwentarza; spóźnione odpowiedzi nie mogą nadpisać liczników innego obszaru roboczego. Nieudane obserwacje zachowują swoje liczniki ze znacznikiem nieaktualności. Menu obszaru roboczego pokazuje łączną liczbę skonfigurowanych stosów dla nieaktywnych projektów, zamiast prezentować nieobserwowany stan jako aktywny na żywo.

Karta wydania lokalnego stosu oznacza swój trwały wybór jako **Wydanie dla kolejnego uruchomienia**. Otwórz **Wdróż wydanie…**, aby sprawdzić wydanie. **Przygotuj wydanie** weryfikuje jego pliki przed oknem serwisowym. Jeśli deklaracje kandydata są brakujące lub nieaktualne, administrator może wybrać **Aktualizuj deklaracje…** dla tego wydania i stosu. Okno dialogowe ponownie sprawdza dopuszczenie po przechwyceniu deklaracji. **Zbadaj stos** otwiera cel, gdy jego bieżące procesy muszą zostać zatrzymane. Po potwierdzonym zatrzymaniu przycisk **Wdróż** uruchamia wybrany kod. Opcja **Użyj drzewa roboczego…** pojawia się dla zatrzymanych stosów lokalnych, które zezwalają na uruchamianie ze źródeł. Uruchamia stos z katalogu zapisanego w rejestrze i zmienia wybór dla przyszłych restartów.

W oknie **Przejrzyj zatrzymanie…** włącz **Zachowaj infrastrukturę**, aby zatrzymać wyłącznie aplikacje. Przycisk potwierdzenia zmienia się na **Zatrzymaj aplikacje**, a inwentarz oznacza zachowane zasoby jako **Zachowane kontenery**. Gdy ta opcja jest wyłączona, **Zatrzymaj stos** usuwa wymienione **Kontenery do usunięcia** po zakończeniu działania aplikacji. Przełączenie trybu odrzuca poprzedni przegląd i pobiera nowy skrót (digest); potwierdzenie pozostaje wyłączone, dopóki zamienny przegląd się ładuje, jest niekompletny lub nie jest obsługiwany przez kontroler. Użytkownik z rolą podglądu może przeglądać ten sam inwentarz, ale nie może wykonać żadnego z tych zatrzymań. Zachowane kontenery pozostają widoczne w diagnostyce środowiska uruchomieniowego nawet wtedy, gdy status aplikacji to **Zatrzymano**. Żaden z trybów nie czyści wybranego wydania, a oba wyłączają automatyczne wznawianie aplikacji aż do jawnego uruchomienia.

Wybrany identyfikator oznacza intencję uruchomienia. Bieżąca kondycja aplikacji oraz wszelkie dowody wydania pochodzące od właściciela opisują faktyczne wykonanie. Sam zapis transferu ani sam wybrany identyfikator nie wystarczają do stwierdzenia, że każdy działający proces załadował to wydanie. Zobacz [Przypinanie lokalnego stosu](./releases.md#pin-a-local-stack), aby poznać granice CLI oraz odzyskiwania danych.

### Logi {#logs}

Globalna przeglądarka obejmuje lokalne i replikowane logi aplikacji. Wybierz konkretny uchwyt aplikacji oraz opcjonalnie zarejestrowany węzeł zdalny. Domyślnie wyświetlane są logi demona; wybranie **Wszystkie aplikacje** usuwa filtr aplikacji.

Ścieżka **Węzły → Diagnostyka → Uruchomione na tym węźle → Logi** przenosi zarówno aplikację, jak i węzeł z rejestru do `/logs?app=…&node=…`. Działa to również dla aplikacji, których projekt produkcyjny nie jest zarejestrowany na lokalnej maszynie. Ta sama diagnostyka pokazuje werdykt dotyczący kondycji każdej aplikacji oraz poszczególne testy, niezależnie od statusu procesu: proces działający online może nadal mieć nieprawidłowo działającą kolejkę poczty.

Diagnostyka raportuje transport RPC, uwierzytelnianie, aktualność sygnałów heartbeat oraz czasy ponowień oddzielnie od zaległości replikacji i potwierdzeń. Błędy odczytu zachowują swoją przyczynę zamiast wyglądać jak pusta kolejka lub niesprawdzony węzeł. Naprawy historyczne pokazują osobne liczniki zweryfikowanych i przywróconych wpisów; nieczytelny dziennik uzgadniania pozostaje ostrzeżeniem. Ta sama interpretacja jest dostępna przez `omnitron node check <id>`; zobacz [diagnostyka operacyjna](./diagnostics.md#rpc-connection-and-replication).

Diagnostyka oddziela kanał replikacji od opcjonalnego przekaźnika telemetrii. Każdy zaktualizowany węzeł udostępnia swoją obserwację przekaźnika: kontroler może zgłaszać lokalny agregator bazy danych; worker jawnie zgłasza **nie dotyczy** i wskazuje na trwałą replikację. Brakujący punkt końcowy na starszym backendzie pozostaje oznaczony jako **niedostępny**, podobnie jak błędy uwierzytelniania i łączności. CLI i Konsola interpretują ten sam kontrakt; brak danych nigdy nie staje się zmyślonym odczytem wskazującym na prawidłowy stan lub brak strat.

Tryb na żywo odpytuje `OmnitronLogs.streamLogs`; zakresy czasu i starsze strony korzystają z `queryLogs`. Oba tryby stosują te same filtry węzła, aplikacji, poziomu i etykiet. Paginacja historii zamraża obie granice `from` i `to` oraz ponownie odczytuje wiersz graniczny na każdej stronie; jeśli historia przesunie się pod kursorem, Konsola poprosi o odświeżenie zamiast pomijać lub duplikować wpisy. Wyczyszczenie filtrów zachowuje wybrane parametry URL projektu i stosu. Pola wyszukiwania aplikacji, węzła i treści wiadomości pozostają widoczne. Przycisk **Filtry** rozwija etykiety, poziomy, zakresy czasu oraz polecenie CLI do skopiowania; licznik przy nim pokazuje aktywne grupy filtrów zaawansowanych nawet po zwinięciu panelu. Zwinięcie tego panelu nie resetuje zapytania. Na wąskich ekranach wiadomości zajmują osobną linię i rozwijają się po naciśnięciu klawisza Enter, Spacji lub kliknięciu, włącznie z wpisami bez ustrukturyzowanych metadanych. Kolory tekstu i poziomów ważności dopasowują się do aktywnego jasnego lub ciemnego motywu.
Wyszukiwanie dopasowuje dosłowny tekst wiadomości w zapisanych rekordach. Filtr poziomu dopasowuje każdy wybrany poziom dokładnie w widokach na żywo i historycznych. Wybierz `unknown`, aby znaleźć wiadomości, których źródło nie dostarczyło rozpoznawalnego poziomu ważności. Aby uzyskać ten sam wybór na węźle zdalnym, użyj `omnitron logs <app> --node <node> --level unknown`. Filtr CLI oparty na rankingu, taki jak `--level warn`, obejmuje również wyższe poziomy ważności. Rozwiń wiersz, aby sprawdzić jego węzeł źródłowy, ustrukturyzowane metadane oraz — gdy obecne jest `traceId` — przejść bezpośrednio do tego rozproszonego śladu w sekcji **Ślady** bez utraty filtrów logów.

Przycisk kopiowania udostępnia polecenie `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` dla wybranego zakresu aplikacji i węzła. Filtry wyszukiwania, poziomu oraz czasu nie są uwzględniane w tym bazowym poleceniu; flaga CLI `--grep` przyjmuje wyrażenie regularne. Użyj **Wyczyść filtry**, aby wyczyścić aktywne filtry logów bez utraty wybranej przestrzeni roboczej.

Administratorzy, których rola obejmuje uprawnienia `OmnitronTelemetry.previewReset` oraz `OmnitronTelemetry.resetHistory`, widzą w sekcji **Logi** również przycisk **Resetuj historię**. Potwierdzenie korzysta z komponentu `ReviewDialog` z biblioteki Prism z wymaganą do wpisania frazą potwierdzającą (`RESET LOGS` lub `RESET BOTH`) oraz oferuje opcję **Sprawdź wpis audytu** w razie utraty odpowiedzi potwierdzającej, co odpowiada działaniu [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metryki {#metrics}

Widok **Metryki** wykorzystuje wykresy Prism dla CPU i pamięci rezydentnej w oknach 5-minutowych, 15-minutowych i 1-godzinnych. Przedziały to odpowiednio średnie 10-sekundowe, 30-sekundowe i 1-minutowe. Etykiety czasu używają lokalnej strefy czasowej przeglądarki; wartości w bajtach wykorzystują jednostki binarne (KiB, MiB, GiB). Wykorzystanie CPU nie jest ograniczone do 100%.

W systemowej przestrzeni roboczej karty podsumowują procesy kontrolera. W projekcie zliczają aplikacje w wybranych stosach, korzystając z tego samego inwentarza co **Aplikacje**. Historie zachowują tożsamość metryki, aplikacji i węzła raportującego. Zdalne aliasy stosów są rozwiązywane na podstawie wdrożeń stosów oraz rejestru węzłów; pasująca nazwa aplikacji na innej maszynie nie jest uwzględniana. Domyślnie wyświetlane są sumy dla aplikacji; linie procesów potomnych są opcjonalne i nie wolno ich dodawać do sum procesu nadrzędnego.

- Wybierz znacznik serii wskaźnikiem lub klawiaturą, aby ją ukryć albo pokazać, i bezpośrednio porównuj oznaczone źródła CPU oraz pamięci (w tym dostępne kompaktowe odczyty na ekranach mobilnych).
- **Dane** otwierają przewijaną klawiaturą tabelę z najnowszą wartością, średnią, wartością szczytową, liczbą próbek oraz czasem ostatniej próbki. Średnia i wartość szczytowa dotyczą zwróconych przedziałów, a nie surowych ekstremów na poziomie pojedynczych zdarzeń.
- Brakujące przedziały przerywają linię wykresu. Puste okno i nieudane zapytanie mają różne stany; nieudane odświeżenia zachowują poprzedni wykres wraz z widocznym ostrzeżeniem.
- Przełącznik **Na żywo** steruje odpytywaniem co 10 sekund. Ręczne odświeżanie pozostaje dostępne. Zmiana zakresu lub okna wczytuje wybrany zestaw jednorazowo nawet wtedy, gdy tryb Na żywo jest wstrzymany.
- Zbieranie logów obejmuje jawnie cały zakres demona. Opcjonalny panel **Magazyn logów** pokazuje skumulowane liczniki dla wszystkich projektów, niezależnie od wybranego okna czasowego. Skanowanie magazynu uruchamia się wyłącznie wtedy, gdy panel jest rozwinięty, automatycznie najwyżej raz na minutę.
- Administratorzy z uprawnieniami `OmnitronTelemetry.previewReset` i `OmnitronTelemetry.resetHistory` mogą otworzyć **Resetuj historię** z poziomu **Metryki**, aby wyświetlić podgląd i przyciąć historię metryk kontrolera (`RESET METRICS` lub `RESET BOTH` w `ReviewDialog`), z dostępną opcją **Sprawdź wpis audytu**, jeśli odpowiedź jest nieznana.

Użyj narzędzia [Kreator pulpitów](#dashboard-builder) w dowolnej przestrzeni roboczej, aby komponować panele. **Metryki** i **Kreator pulpitów** współdzielą jeden czytnik historii, dzięki czemu zmiana zakresu czasu nie powoduje ponownego pobierania inwentarza procesów, liczników logów ani statusu pamięci masowej.

### Topologia {#topology}

Akcja **Przestrzeń robocza** otwiera [edytor celów](./topology.md): wersjonowane szkice, walidację rozmieszczenia, panel **Pojemność replik** (z przyciskiem **Dodaj repliki do szkicu**, gdy w stosie zadeklarowano `capacity`), dowody połączeń oraz recenzowaną akceptację. Zaakceptowane cele są oddzielone od konfiguracji wdrażania i restartów; edytor nie wykonuje migracji w czasie rzeczywistym.

Widok `/topology` to diagram wdrożenia zbudowany na podstawie `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` oraz `OmnitronInfra.listContainers`. Przedstawia maszyny, aplikacje, udostępnione usługi oraz bramę wybranego stosu. Krawędzie reprezentują zadeklarowaną własność lub zależności usług, a nie zaobserwowany ruch sieciowy. Niekompletny odczyt jest jawnie oznaczany.

Graf otwiera się w czytelnej skali (100%, gdy mieści się jedna karta), zamiast zmniejszać całe wdrożenie do rozmiaru okna. Kompaktowe karty Prism pokazują nazwę, stan i kluczowe odczyty; listy procesów, identyfikatory obrazów oraz pełna konfiguracja pozostają w inspektorze. Grafy zależności wykorzystują tory konsumenta i dostawcy z wyraźnym korytarzem trasowania; na wąskich ekranach układają się w jedną kolumnę. Grafy bez dowodów zależności używają zwartej siatki. Inspektor **Połączenia** wyjaśnia dowód stojący za każdym powiązaniem.

Pasek narzędzi zapewnia wyszukiwanie węzłów, widoki grafu i listy, powiększenie, blokadę rozmieszczenia, tryb pełnoekranowy oraz odświeżanie. **Dopasuj graf** wyświetla wszystkie węzły. Kliknij wartość procentową, aby wrócić do czytelnej skali. Przeciągaj płótno, aby przesuwać widok, użyj gestu uszczypnięcia, aby przybliżać lub oddalać, albo przytrzymaj klawisz Ctrl/Command podczas przewijania, aby zmienić powiększenie. Gdy płótno ma fokus, klawisze strzałek przesuwają widok, `+` i `-` zmieniają powiększenie, `0` dopasowuje graf, a `1` przywraca czytelny widok. Minimapa ma margines wokół swojego obszaru widoku i pojawia się, gdy na płótnie jest wystarczająco dużo miejsca, w tym również wtedy, gdy otwarty jest inspektor.

Przeciągnij kartę, aby zmienić jej położenie. Karta posiadająca fokus przesuwa się za pomocą klawiszy strzałek. Przytrzymaj klawisz Shift, aby przesunąć ją dalej. Opcja **Zablokuj pozycje węzłów** zapobiega przypadkowemu przesunięciu. Rozmieszczenia zachowują się między kolejnymi odpytaniami i przeładowaniami strony w tej przeglądarce dla wybranego projektu i stosu. **Rozmieść węzły** czyści te pozycje i przywraca układ responsywny. Wyszukanie lub wybranie węzła sprowadza go w obszar widoku w czytelnej skali. Przesunięcie karty zmienia wyłącznie jej pozycję na mapie.

Zadeklarowane powiązania korzystają z odrębnych portów i omijają karty znajdujące się na ich drodze. Współdzielone zależności biegną osobnymi torami. Połączenia między kartami w tej samej kolumnie wykorzystują wolną przestrzeń obok nich. Szerokie płótna układają grupy wdrożeniowe obok siebie. Wąskie ekrany prezentują jedną kolumnę. Wybierz węzeł, aby podświetlić jego bezpośrednie powiązania, lub wybierz **Wyróżnij powiązania**, aby je odizolować. Otwórz **Połączenia**, aby zobaczyć zapisane dowody. Jeśli karta zasłania trasę połączenia, jej relacja nadal pozostaje dostępna na tej liście.

Wybranie węzła otwiera inspektor obok grafu w szerokich oknach oraz arkusz modalny na wąskich ekranach. Zakładki Prism udostępniają dostępne widoki: przegląd, połączenia, konfigurację, metryki i logi. Historia CPU i pamięci dla aplikacji lokalnych pochodzi z usługi metryk, a nie z próbek wymyślonych w chwili otwarcia szuflady. Odczyty aktualizują się wraz z odpytywaniem; zmiana zakresu czyści poprzedni wybór. Nieznana pojemność hosta nie jest renderowana jako wskaźnik. Lokalne kontrolki cyklu życia podlegają uprawnieniom Konsoli; aplikacje zdalne pozostają zarządzane przez swój nadrzędny stos.

### Kontenery {#containers}

Widok `/containers` w przestrzeni roboczej Omnitron pokazuje inwentarz Docker tego kontrolera, w tym kontenery płaszczyzny sterowania oraz nieprzypisane. W projekcie opcja **Wszystkie stosy** wyświetla lokalne kontenery należące do tego projektu oraz łącza do jego stosów zdalnych. Wybranie lokalnego stosu zawęża listę w tabeli według przypisanych mu etykiet własności. Licznik **Łącznie lokalnie** zlicza wiersze w tym zakresie.

Wybranie stosu zdalnego lub klastrowego pokazuje infrastrukturę tylko do odczytu pogrupowaną według węzłów, z tymi samymi obserwacjami co strona szczegółów stosu. Każdy dostępny wiersz prezentuje usługę i kontener wraz ze zgłoszonymi portami, cyklem życia, kondycją i konfiguracją. Węzeł może zgłosić pusty inwentarz. Niedostępny inwentarz pokazuje swoje pokrycie oraz każdy zgłoszony powód. Rozwiń **Skonfigurowane usługi**, aby sprawdzić deklaracje, których stan działania nie został jeszcze zaobserwowany.

Bezpośrednie wejście wczytuje brakujące lokalizacje stosów za pośrednictwem współdzielonego magazynu projektu. Nieznane lokalizacje wyświetlają stan ładowania; nieudane odczyty wyjaśniają przyczynę błędu i oferują ponowienie próby. Strona nigdy nie traktuje niedostępnych metadanych stosu jako dowodu na to, że nie istnieją żadne stosy zdalne. Pasek stanu odpowiada za ciągłe odświeżanie, a współbieżni odbiorcy współdzielą jedno żądanie.

Inwentarz pokazuje zaobserwowany status, obraz, kondycję, opublikowane porty oraz zakres. Status **Nie zgłoszono** nie potwierdza prawidłowej kondycji, a **Niegotowy** sprawdza najnowszą natywną sondę kontenera (`probeIssue`) niezależnie od zagregowanej kondycji Docker. Otwórz **Sprawdź miejsce**, aby skontrolować marginesy wolumenów hosta, limity zapisu MinIO (z zabezpieczeniami przed wygasłymi migawkami, dzięki którym nieaktualne szacunki nie mogą zostać ponownie użyte) oraz aktywne lub wstrzymane rezerwacje wsadowe pamięci masowej. Podgląd logów można otworzyć bezpośrednio z wiersza. Uruchamianie, zatrzymywanie, usuwanie i wczytywanie logów wiążą każdą mutację z dokładnym identyfikatorem Docker sprawdzanego kontenera (`expectedContainerId`), pokazują postęp na docelowym kontenerze, uzgadniają niepotwierdzone odpowiedzi między odświeżeniami i zapobiegają współbieżnym duplikatom akcji, aby nieaktualne kliknięcie nie mogło zadziałać na odtworzonym kontenerze. Po żądaniu zmiany cyklu życia Konsola odświeża zaobserwowany inwentarz przed odblokowaniem kolejnej akcji. Przekroczenie limitu czasu lub rozłączenie RPC oznacza, że potwierdzenie jest niedostępne: operacja mogła się już zakończyć. Konsola sygnalizuje tę niepewność i nigdy nie odtwarza mutacji automatycznie. Jeśli odświeżenie również się nie powiedzie, tabela zachowuje ostatni inwentarz wraz z osobnym błędem odczytu; sprawdź bieżący stan przed ponowieniem próby. Inne błędy zachowują zgłoszony powód. Akcje cyklu życia nadal podlegają rolom i własności. Wskaźnik **Tylko do odczytu** wyjaśnia ograniczenia klastra lub platformy; ustaw na nim fokus, aby poznać przyczynę.

### Wdrożenia {#deployments}

Otwórz **Wdrożenia** w systemowej przestrzeni roboczej, aby zobaczyć transfery i odnotowane uruchomienia we wszystkich projektach. Wybierz projekt lub stos, aby zawęzić tabelę. Odnotowany stos ze znanym właścicielem prowadzi do stosu tego projektu. Otwórz **Stosy**, aby sprawdzić jego bieżący stan, **Wydania**, aby wybrać kompilację, lub **Audyt**, aby przejrzeć pełną historię zdarzeń.

Domyślna tabela pokazuje ostatnie odnotowane uruchomienie dla każdego stosu, w tym
jego źródło, aktora oraz wydanie, o ile zostały odnotowane. Nie stanowi to
dowodu na to, co działa obecnie. Osobna starsza tabela aplikacji przechowuje
starsze rekordy, których żądane etykiety wersji oraz statusy powodzenia nie
potwierdzały wdrożenia artefaktu. Jej dawna ścieżka mutacji jest wyłączona
zarówno w RPC, jak i w Console; do wdrażania lub powrotu do poprzedniego wydania
używaj przepływu wydań i stosów.

Obserwacje transferów podążają za wybranym projektem i stosem, łącznie z
zaimportowanymi konfiguracjami. Każdy wiersz pokazuje węzeł, aplikację,
ostatnią fazę oraz komunikat diagnostyczny. Widok **Szczegóły transferu**
udostępnia identyfikator operacji, czas obserwacji oraz ewentualny identyfikator
wydania. Nieaktualna lub przerwana obserwacja sygnalizuje, że status ukończenia
jest nieznany. Wcześniejsze kontrolery mogą zwracać nieprzypisane obserwacje,
które mają osobną rozwijaną listę. Strona żąda wyłącznie widoków dozwolonych dla
bieżącego użytkownika. CLI udostępnia te same obserwacje za pomocą polecenia
`omnitron stack progress`.

### Alerty {#alerts}

Otwórz **Alerty** w nawigacji globalnej, aby przeglądać alerty ze wszystkich
przestrzeni roboczych. Gdy pasek stanu pokazuje liczbę aktywnych alertów, kliknij
ją, aby przejść bezpośrednio do sekcji **Aktywne alerty** pod adresem
`/alerts#firing`. Działa to również z poziomu przestrzeni roboczej projektu.
Odnośnik na pasku stanu wymaga uprawnień do odczytu podsumowania alertów,
aktywnych alertów oraz reguł.

Powiadomienia na pulpicie i dźwiękowe korzystają z uprawnienia do odczytu
aktywnych alertów. Pierwszy udany odczyt zapamiętuje alerty, które są już
aktywne. Kolejne alerty o ważności równej lub wyższej od wybranej w sekcji
**Ustawienia** mogą powiadamiać Cię z dowolnej strony, w tym z karty działającej
w tle. Cofnięcie dostępu lub wylogowanie odrzuca oczekujące odczyty. Nowo
autoryzowana sesja rozpoczyna się z własną listą aktywnych alertów.

Lista aktywnych alertów wyświetla maksymalnie 100 najnowszych aktywnych alertów
wraz z ich ważnością, treścią komunikatu oraz czasem wyzwolenia. Potwierdzony
alert pozostaje na liście do momentu jego rozwiązania. Jeśli alerty ustąpią
zanim otworzysz odnośnik, sekcja poinformuje o braku aktywnych alertów.
Potwierdzenie alertu oraz edycja jego reguły wymagają odpowiednich uprawnień;
aktualizacje i usunięcia reguł przekazują optymistyczne pole `expectedRevision`,
dzięki czemu równoczesne modyfikacje kończą się czystym błędem zamiast po cichu
się nadpisywać.

Zunifikowana szuflada **Powiadomienia** (zbudowana w oparciu o komponent
`NotificationCenter` z Prism) łączy powiadomienia o alertach i przepływach w
jednym strumieniu oraz synchronizuje prywatne potwierdzenia odczytu dla danego
konta między kartami za pośrednictwem `OmnitronAlerts.markNotificationsRead`,
`OmnitronFlows.markNotificationsRead` oraz zdarzenia wypychanego
`daemon.inbox_changed`. Okna dialogowe przeglądu korzystają z komponentu
`ReviewDialog` z Prism, dzięki czemu nagłówki i przyciski potwierdzenia
pozostają widoczne podczas przewijania długich wykazów.

### Potoki {#pipelines}

Otwórz **Potoki**, aby edytować definicje, oraz **Przebiegi**, aby sprawdzić kroki odnotowanego przebiegu. Wybrana przestrzeń robocza filtruje definicje według ich bieżących celów, a przebiegi według celów zapisanych w momencie przyjęcia; możesz bezpośrednio wyszukiwać przebiegi i sprawdzać oryginalną nazwę automatyzacji każdego przebiegu wraz z jego zakresem docelowym. Definicja z celami w kilku stosach pojawia się w każdej pasującej przestrzeni roboczej. Starsze potwierdzenie zawierające wyłącznie projekt pojawia się w sekcji **Wszystkie stosy** dla tego projektu. W przerwanym przebiegu użyj opcji **Sprawdź zdalne potwierdzenia**, aby zweryfikować cel, lub **Kontynuuj pozostałe kroki**, aby wznowić przejrzaną pracę.

### Ślady {#traces}

`/traces` to przeglądarka śladów rozproszonych o zasięgu systemowym, obsługiwana
przez `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` oraz
`OmnitronTraces.getServiceMap`. Przejście z pola `traceId` wpisu logu od razu
otwiera i ładuje pasujące ślady w jednym zapytaniu, zachowując kontekst
nawigacji. Wywołania RPC dla listy oraz mapy usług działają równolegle za
pomocą `Promise.allSettled` w 15-sekundowym cyklu odpytywania (z możliwością
ręcznego odświeżenia przyciskiem na pasku narzędzi lub klawiszem `R`), dzięki
czemu awaria jednego punktu końcowego wyświetla ostrzeżenie bez wygaszania
drugiego widoku.

Listę ostatnich śladów (do 50 pasujących śladów, stronicowaną przez
`AdminDataTable`) możesz filtrować według pól **Usługa**, **Operacja** oraz
**Min. czas trwania (ms)** albo zresetować wszystkie filtry jednym kliknięciem.
Rozwinięcie wiersza śladu otwiera hierarchię **SpanWaterfall** prezentującą dla
każdego odcinka (spana) jego usługę, operację, względny pasek na osi czasu, czas
trwania oraz znacznik statusu `ok` / `error`. Obok listy widok **Mapa usług**
zestawia w tabeli liczbę wywołań źródło-cel, średnie opóźnienie oraz odsetek
błędów (wyróżniany, gdy współczynnik błędów przekracza 5%).

### Węzły {#nodes}

`/nodes` — wykaz węzłów floty. Dla każdego węzła:
- Status, nazwa hosta, znacznik czasu ostatniej aktywności.
- Pasek dostępności (90 dni segmentów w kolorach zielonym, żółtym i czerwonym —
  obsługiwany przez `getUptimeBar`).
- Czas ostatniego odnotowanego testu kondycji odświeża się wraz ze statusem węzła, niezależnie od wolniejszej agregacji historycznej. Niedostępny odczyt historii zachowuje ostatni dowód i wyświetla ostrzeżenie.
- Test łączności SSH.
- Akcje dla węzła: opróżnienie (drain), usunięcie, edycja.
- Edycja hosta węzła, portu SSH, użytkownika lub metody uwierzytelniania czyści wszelkie wprowadzone robocze dane logowania SSH i blokuje przycisk **Zapisz** do czasu jawnego wybrania klucza z listy lub hasła dla nowego miejsca docelowego; wykryte klucze nigdy nie są wybierane automatycznie. Zmiana nazwy węzła zachowuje zapisane dane uwierzytelniające. Zastąpienie zaszyfrowanego klucza wymaga podania nowego hasła (passphrase) albo jawnego zaznaczenia opcji usunięcia zapisanego hasła. Utrata dostępu do wykrywania kluczy czyści wyłącznie pola klucza i hasła.
- **Diagnostyka** raportuje uczestnictwo w klastrze, niesprawne aplikacje węzła (wygaszając nieaktualne sprawdzenia gotowości zamiast przedstawiać dawne pozytywne wyniki jako bieżące) oraz operacje odbiorcy rozgłaszane przez dany backend; filtry niesprawnych węzłów zachowują fokus podczas badania diagnostyki w zawężonym zakresie. Brakujące potwierdzenie uczestnictwa ze starszego demona wyświetlane jest jako nieznane.

W sekcji **Węzły → Zarządzane aktualizacje backendu** administrator wybiera
kompilację oraz kolejność serwerów. Opcja **Przygotuj z katalogu kontrolera**
dystrybuuje pasujące zapieczętowane środowisko uruchomieniowe na każdy serwer.
Przygotowanie od razu zwraca odnośnik i prezentuje postęp kwalifikacji. Przed
wybraniem **Zastosuj przejrzany plan** przejrzyj kandydata, właściciela oraz
cel wycofania zmian dla każdego serwera. Osoby z uprawnieniami do podglądu mogą
ponownie otworzyć potwierdzenie, aby sprawdzić, co zostało ukończone i gdzie
wykonanie się zatrzymało. Zobacz dokumentację o [przekazaniu kontroli nad flotą](./backend-handoff.md#upgrade-a-fleet-of-managed-backends),
aby poznać szczegóły przygotowywania artefaktów, polecenia CLI oraz procedury
odzyskiwania.

### Kopie zapasowe {#backups}

Otwórz **Infrastruktura → Kopie zapasowe** (`/backups`, zasięg systemowy), aby
sprawdzić pokrycie kopiami zapasowymi, wpisy archiwów oraz potwierdzenia
operacji bez wykonywania mutacji. Strona wymaga co najmniej jednego z uprawnień:
`OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` lub
`OmnitronBackups.listOperations`. Zarówno **Kopie zapasowe**
(`/backups?tab=archives|operations`), jak i **Ustawienia**
(`/settings?tab=sessions|security|notifications`) obsługują adresy URL z
parametrem `?tab=` możliwe do zapisania w zakładkach, historię Wstecz/Dalej
przeglądarki oraz awaryjne przełączanie uwzględniające uprawnienia; **Ustawienia**
ładują aktywne sesje na żądanie. Każda karta ładuje się niezależnie przy
otwarciu, posiada przycisk ręcznego **Odśwież** i ukrywa poprzednie wiersze w
razie niepowodzenia odczytu:

- **Pokrycie** (`getBackupStatus`): ostrzeżenia o wstrzymaniu przyjmowania lub
  niepotwierdzonych operacjach, skonfigurowane harmonogramy (następne
  uruchomienie, wynik ostatniego przebiegu, liczba błędów, pominiętych oraz
  wykluczonych elementów), zaplanowane wykluczenia oraz pokrycie dla
  poszczególnych stosów.
- **Archiwa** (`listBackups`): tabela z możliwością wyszukiwania według źródła,
  bazy danych, zasobnika (bucket) lub identyfikatora archiwum wraz z datą UTC i
  rozmiarem, wyraźnie oznaczająca starsze nieodnotowane źródła pochodzenia oraz
  zakres treści obiektów.
- **Operacje** (`listOperations`): oczekujące i przejrzane potwierdzenia kopii
  zapasowych/odtwarzania, w tym identyfikatory operacji oraz stany
  `Reviewed · outcome still unknown`.

Wyświetlane wpisy archiwów i nazwy harmonogramów pochodzą z indeksu kontrolera;
nie weryfikują one osiągalności miejsca docelowego ani nie dowodzą gotowości do
odtworzenia. Do mutacji i odzyskiwania operacyjnego używaj
[`omnitron backup`](./cli.md#backups).

### Projekty {#projects}

`/projects` to rejestr projektów o zasięgu systemowym, odświeżany co 15 sekund,
gdy karta jest widoczna, i odzwierciedlany w przełączniku przestrzeni roboczych
w nagłówku. Wyszukuj projekty ujęte w rejestrze według nazwy lub ścieżki; każda
karta wyświetla nazwę wyświetlaną projektu oraz identyfikator w rejestrze,
liczbę aktywnych stosów względem łącznej liczby stosów w rejestrze (z
rozdzieleniem na główne i zaimportowane źródła konfiguracji), bezwzględną
ścieżkę katalogu, włączone stosy oraz czas od dodania do rejestru; wybranie
karty otwiera przestrzeń roboczą tego projektu. Edycje wpisów w rejestrze
chronią przed nieaktualnymi przeglądami, gdy metadane projektu zmieniają się
równocześnie.

Dostępne akcje zależą od uprawnień `OmnitronProject`:

- **Utwórz projekt** (`reviewProjectCreation` oraz `createProject`) — generuje
  szkielet przejrzanego projektu startowego.
- **Dodaj istniejący projekt** (`addProject`) — dodaje do rejestru istniejący
  katalog repozytorium zawierający konfigurację Omnitron (po uprzednim
  podglądzie za pomocą `omnitron init --existing --check`).
- **Importuj stosy** (`importConfiguration`) — dołącza konfiguracje stosów z
  podkatalogów do wybranego projektu.
- **Ustawienia projektu** (`updateProject`) — aktualizuje zapisaną w rejestrze
  ścieżkę repozytorium oraz wyświetla listę dołączonych konfiguracji stosów.
- **Usuń z rejestru** (`removeProject`) — wyrejestrowuje projekt bez usuwania
  jakichkolwiek plików czy zachowanych zasobów na dysku, pokazując przyczyny
  blokady (w tym `runningStacks > 0`), gdy usunięcie jest zablokowane.

### System {#system}

Otwórz `/system`, aby sprawdzić hosta, na którym działa demon. Pole **Host** pozwala wybrać połączonego demona lub węzeł dodany do sieci mesh, jeśli Twoja rola zezwala na zdalne odczyty. Wybrany węzeł oraz karta szczegółów są zapisywane w adresie URL. Każdy odczyt identyfikuje hosta raportującego, czas zebrania danych i czas trwania operacji. Tryb **Live** odpytuje dane co pięć sekund, dopóki karta jest widoczna. Wstrzymaj go, aby porównać wartości, lub użyj **Refresh system snapshot**, aby wykonać pojedynczy odczyt.

Od wersji Omnitron 0.4.15 przycisk **Inspect storage** otwiera odczyty sprzętowe, gdy wybrany host zgłosi awarię. Na karcie **Storage** stan sprzętu oraz pojemność systemu plików pozostają widoczne niezależnie od siebie. Możesz zobaczyć, ilu członków lustrzanej macierzy (mirror) jest zsynchronizowanych, nawet jeśli system plików ma dużo wolnego miejsca. Zobacz [Diagnozowanie zdegradowanego mirrora](diagnostics.md#host-storage-health).

Kontroler prosi wybrany węzeł o jego własną migawkę za pośrednictwem uwierzytelnionej sieci mesh. Obie strony muszą obsługiwać ten odczyt. Jeśli starszy węzeł odrzuci poświadczenie sieci mesh, strona wskaże nazwę węzła oraz uprawnienie, które należy sprawdzić. Użytkownik z rolą viewer może wybrać węzeł. Poświadczenie węzła może odpowiadać wyłącznie w imieniu własnego hosta.

Obciążenie CPU, przydzielona pamięć, najbardziej zapełniony punkt montowania oraz przepustowość sieci są prezentowane we wspólnym, zwięzłym podsumowaniu. Karta **Overview** zawiera czas pracy hosta i demona, pamięć procesów, zgłoszoną wersję kompilacji oraz rozwijane obciążenie poszczególnych rdzeni. Karta **Storage** wyświetla wszystkie zgłoszone punkty montowania według stopnia wykorzystania wraz z dostępną liczbą bajtów. Karta **Network** prezentuje zgłoszone interfejsy zewnętrzne z obiema rodzinami adresów IP oraz prędkością łącza. Na zaktualizowanych węzłach równorzędnych (peerach) szybkość transmisji agreguje aktywne interfejsy zewnętrzne, gdy tylko próbki są dostępne. Starsze węzły raportują swój pierwotny zakres próbkowania sieci.

Częściowa migawka wymienia każdy brakujący kolektor oraz przyczynę jego braku. Niedostępny węzeł równorzędny zachowuje własny ostatni odczyt wraz z ostrzeżeniem. Przełączenie hosta czyści poprzedni odczyt. Migawka starsza niż 15 sekund jest oznaczana jako nieaktualna. Zdalny zegar wyprzedzający czas lokalny o więcej niż 15 sekund jest raportowany osobno. Interfejs CLI oraz agenci mogą pobrać tę samą migawkę za pomocą polecenia `omnitron --json system --node <id>`.

### Kreator pulpitów {#dashboard-builder}

Otwórz `/dashboard-builder`, wybierz pulpit (dashboard), a następnie kliknij **Edit layout**. Opcja **Add panel** pozwala wybrać liczbę aplikacji i sumy zasobów, zachowaną historię CPU lub pamięci, awarie i restarty, środowisko uruchomieniowe kontrolera bądź aktywne alerty. Ustaw tytuł, szerokość oraz opcjonalną dokładną nazwę aplikacji. Panel aplikacji podąża za wybranym projektem i stosem. Panele kontrolera jawnie wskazują swój zakres.

Użyj opcji panelu, aby go edytować, przesunąć wcześniej lub później (w tym za pomocą
bezpośrednich skrótów klawiaturowych z ochroną przed konfliktami przy równoczesnych
edycjach układu) albo go usunąć. Wszystkie te akcje działają z poziomu klawiatury. Na wąskich ekranach karty układają się w jedną kolumnę. Akcja **Data** na wykresie otwiera dokładne obserwacje stojące za danymi. Wykresy historyczne korzystają z zachowanych próbek z ich oryginalnymi znacznikami czasu. Brakujące próbki pozostawiają luki. Niedostępne źródło lub brakujące uprawnienie jest sygnalizowane na danym panelu. Nieudane żądanie pobrania alertów nie może zostać zamienione na wartość zero.

Gdy tryb **Live** jest wstrzymany, wybranie innego źródła danych lub okna historii powoduje jednorazowy odczyt. Przycisk **Refresh** zleca wykonanie kolejnej obserwacji.

Opcja **Dashboard options → Settings** zmienia nazwę, interwał odświeżania i okno historii. **New dashboard** tworzy pustą tablicę. **Duplicate** tworzy niezależny układ. **Export layout** i **Import layout** umożliwiają przenoszenie wersjonowanego formatu JSON między przeglądarkami. Import waliduje układ i tworzy osobny pulpit. Zmiany układu są zapisywane w bieżącej przeglądarce. Jeśli magazyn przeglądarki odmówi zapisu, wyeksportuj układ sesji przed jej zamknięciem. Dokument zawiera definicje paneli oraz filtry. Pomiary i uprawnienia pochodzą z docelowej instancji Console.

### Ustawienia {#settings}

Widok `/settings` wykorzystuje cztery karty Prism dla zalogowanego konta oraz
lokalnych w przeglądarce preferencji alertów:

- **General** — wyświetla profil bieżącego konta (nazwę użytkownika, nazwę wyświetlaną,
  rolę, identyfikator użytkownika) obok karty **Backend runtime** (`BackendRuntimeCard`).
- **Security** — samoobsługowa zmiana hasła walidowana po stronie klienta za pomocą
  `consolePasswordError` przed wywołaniem `OmnitronAuth.changePassword`.
- **Sessions** — wyświetla listę aktywnych sesji z `OmnitronAuth.getActiveSessions`,
  oznacza sesję `current`, unieważnia pojedyncze sesje inne niż bieżąca za pomocą
  `OmnitronAuth.signOut` oraz udostępnia przycisk **Revoke All Others**, gdy aktywna
  jest więcej niż jedna inna sesja.
- **Notifications** — lokalne dla przeglądarki (`localStorage`) przełączniki powiadomień
  pulpitowych (proszące o uprawnienie `Notification` w przeglądarce przy włączeniu), alertów
  dźwiękowych oraz minimalnego progu ważności (`ALERT_SEVERITIES`: `info`,
  `warning`, `critical`).

Wybór motywu (**Light**, **Dark**, **Use system theme**) znajduje się w menu
**Account** w nagłówku, a nie na osobnej karcie ustawień.

## Przepływ uwierzytelniania {#auth-flow}

```mermaid
sequenceDiagram
  participant U as User
  participant W as Webapp
  participant D as Daemon
  participant A as OmnitronAuth

  U->>W: visit /
  W->>W: AuthGuard checks token
  alt no token
    W->>U: redirect to /auth/sign-in
    U->>W: enter credentials
    W->>D: HTTP POST /netron/...
    D->>A: signIn(credentials)
    A-->>D: { token, sessionId, roles }
    D-->>W: response
    W->>W: store token<br/>redirect to /
  end
  W->>D: every subsequent call carries Authorization: Bearer ...
  D->>A: validateToken(token)
  A-->>D: claims | reject
```

Token dostępu jest przechowywany w `sessionStorage` pod kluczem
`omnitron_token` (za pośrednictwem `SessionTokenStorage` z pakietu Prism). Wylogowanie
czyści go i wywołuje `OmnitronAuth.signOut({ sessionId })`. Metody
`signIn`, `validateToken`, `validateSession`, `refreshSession` oraz `signOut` deklarują anonimowy dostęp transportowy. Identyfikatory sesji pozostają poświadczeniami na okaziciela (bearer); uwierzytelnione wylogowanie dodatkowo sprawdza własność sesji.

## Kontrola dostępu RBAC w interfejsie użytkownika {#rbac-in-the-ui}

Aplikacja webowa korzysta z trzech ról ludzkich demona (`viewer`, `operator`, `admin`) za pośrednictwem `OmnitronAccess.describe()`. Odpowiedź jest budowana na podstawie aktywnych dekoratorów RPC oraz reguł autoryzacji. W przeglądarce nie jest utrzymywana żadna niezależna macierz ról.

| Obszar | Zachowanie |
| --- | --- |
| Nawigacja i chronione strony | Wyświetlają się tylko wtedy, gdy przyznano uprawnienie do odpowiadającej metody odczytu (`/audit` wymaga zarówno `OmnitronAudit.available`, jak i `OmnitronAudit.list`; widok `/pipelines` projektu wymaga `OmnitronPipelines.listWorkspace`; `/backups` wymaga dowolnego uprawnienia odczytu `OmnitronBackups`) |
| Kontrolki mutacji i okna dialogowe | Ukrywają się, gdy brakuje odpowiedniej funkcji RPC |
| Access | Pokazuje uprawnienia metod bieżącego konta; kontrolki kont administratora wymagają własnych uprawnień |
| Przestrzeń robocza SSH | Tylko dla administratora, z weryfikacją aktywnej sesji i własności przy każdej operacji |
| Settings | Preferencje bieżącego konta/sesji oraz zmiana hasła |

`useAccess()` oraz `Can` korzystają z typowanych uprawnień `service.method`; `AccessBoundary` używa punktu wejścia uwierzytelniania opartego wyłącznie na strażniku (guard-only) z pakietu Prism. Brakująca lub nieudana weryfikacja nie przyznaje żadnych uprawnień. Demon niezależnie egzekwuje uprawnienia dla każdego żądania. Zobacz [Dostęp do Console](./access.md), aby poznać ograniczenia i punkty rozszerzeń.

## Przepływ zdarzeń w czasie rzeczywistym {#real-time-event-flow}

Aplikacja webowa używa `OmnitronEvents` do aktualizacji na żywo:

```mermaid
sequenceDiagram
  participant W as Webapp
  participant E as OmnitronEvents
  participant D as Daemon internals

  W->>E: subscribe({ channels: ['app.started', 'app.health_changed', 'metrics.collected', 'alert.fired'] })
  E-->>W: subscriberId
  loop while connected
    D->>E: pushEvent('app.health_changed', { name: 'api', status: 'online' })
    E-->>W: push to socket
    W->>W: update the zustand realtime store
  end
  Note over W: last consumer unmounts or sign-out
  W->>E: unsubscribe()
```

Kanały są walidowane względem `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'` itd. — nieznane nazwy zwracają `400 Bad Request`), a metoda `unsubscribe()` nie przyjmuje żadnych argumentów, ponieważ zwalnia subskrypcję wywołującego węzła równorzędnego (peera). Console wykorzystuje dwa transporty dla jednego API Netron. Wywołania typowane, takie jak `OmnitronLogs.queryLogs` i `OmnitronNodes.getKernelRollout`, korzystają z transportu HTTP pod ścieżką `/netron/` (odróżniając niejednoznaczne zerwania transportu od potwierdzonych błędów za pomocą `isLostRpcAcknowledgement` z `@omnitron-dev/omnitron/dto/services`). Zdarzenia push używają transportu WebSocket pod adresem `/ws`. Przeglądarka uwierzytelnia swojego peera Netron i subskrybuje zdarzenia przez `OmnitronEvents`.

Aplikacja webowa subskrybuje zdarzenia przez pojedynczą instancję `DaemonWsClient`
(`src/netron/ws-client.ts`), która zasila współdzielony magazyn czasu rzeczywistego.
Pasek stanu utrzymuje subskrypcję przez cały czas trwania uwierzytelnionej sesji Console,
w tym przy bezpośrednim wejściu do Access, Files lub Terminal. Subskrypcje stron
współdzielą to samo połączenie; opuszczenie strony nie rozłącza paska stanu.

Status **Live** oznacza, że zarówno uwierzytelnienie, jak i subskrypcja zdarzeń zakończyły się powodzeniem.
Status **Polling** oznacza, że powiadomienia push są niedostępne i aktualizacje dostarcza ograniczone odpytywanie.
Zwolnienie ostatniego konsumenta natychmiast resetuje stan połączenia; wcześniej
połączona strona nie może pozostawić po sobie nieaktualnego wskaźnika Live. Wylogowanie oraz unieważnione
sesje zamykają swoje subskrypcje. Zasady te dotyczą każdej autoryzowanej roli.

## Tryby budowania i uruchamiania {#build--run-modes}

### Tryb deweloperski {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klient RPC używa względnego `baseUrl`, więc serwer deweloperski Vite
pośredniczy w komunikacji z demonem (zob. `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP demona) oraz `/ws` → transport WebSocket
Netron demona na porcie `:9802`. Demon musi być już uruchomiony (`omnitron up`).

Serwer deweloperski działa celowo na porcie `9810`, poza zakresem `9800`–`9803`.
Wcześniej próbował zająć port `9802` — port WebSocket demona — przez co nie mógł
się uruchomić, gdy działał demon, z którym miał się komunikować, a jego własne
proxy `/ws` wskazywało na samego siebie. Zaloguj się tym samym kontem, którego używasz w
kompilacji produkcyjnej — migracja `001_initial_schema` przy pierwszym uruchomieniu demona tworzy
pojedynczego użytkownika `admin` z hasłem `admin`, a hasło to musi zostać zmienione w
Settings → Security przed wystawieniem usługi na zewnątrz. Uruchomienie Console cofa się do
interfejsu loopback, dopóki to domyślne hasło pozostaje w użyciu. Węzeł główny (master) odmawia
publicznej rejestracji TCP/HTTP/WebSocket, dopóki weryfikacja poświadczeń nie potwierdzi, że domyślne
dane logowania nie są już akceptowane; niedostępna weryfikacja również blokuje publikację.

### Kompilacja produkcyjna {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Skompilowana paczka trafia do katalogu `webapp/dist/`. **Nie** jest ona serwowana
bezpośrednio przez demona — polecenie `omnitron webapp start` uruchamia kontener
`omnitron-nginx`, który montuje `dist/`, udostępnia go na porcie `:9800` oraz
działa jako odwrotne proxy dla `/netron/*` do nasłuchiwacza HTTP demona (`:9801`)
i `/ws` do jego transportu WebSocket (`:9802`).

Działający kontener nginx może odczytywać ten katalog bezpośrednio. Do walidacji
podczas gdy Console obsługuje ruch, użyj [izolowanej kompilacji](#publishing-console-updates)
z katalogu głównego repozytorium Omni. Katalog wyjściowy musi być nowy.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Gdy zmiana dodaje usługi RPC, aktywuj backend i frontend razem.
`OmnitronAccess` oraz `OmnitronTerminal` są rejestrowane podczas uruchamiania węzła głównego (master);
samo skopiowanie zasobów przeglądarkowych nie może ich aktywować. Zaplanuj restart demona wokół
nadzorowanych obciążeń, zweryfikuj nowe usługi przez CLI, a następnie przełącz
serwowane zasoby. Zachowaj poprzedni frontend na wypadek wycofania zmian (rollback).

Przed restartem zapisz status każdej aplikacji oraz stan procesów potomnych,
a nie tylko zagregowaną liczbę procesów online. Sprawdź, czy natywne pliki wykonywalne nadal istnieją,
czy zainstalowany graf zależności wskazuje właściwą instancję Titan oraz
czy przechodzą testy niezmienności środowiska uruchomieniowego. Długo działające procesy mogą pozostawać zdrowe
nawet wtedy, gdy ich zależności na dysku stały się niekompatybilne z nowym uruchomieniem.

Zachowaj poprzedni backend, frontend, konfigurację, spójną migawkę bazy danych,
pliki blokad (lockfiles) oraz rzeczywiste artefakty zależności. Sama rewizja kodu źródłowego ani
manifest sum kontrolnych nie odtworzą niezarchiwizowanego środowiska połączonego lokalnie na potrzeby rozwoju.
Nie zastępuj starej sumy integralności eksperymentu, aby dopuścić nowe zależności;
utwórz osobną kontynuację i zachowaj jej poprzednie wyniki.

Po aktywacji zweryfikuj efektywne uprawnienia za pomocą `omnitron access show`,
porównaj każdy wcześniej działający proces ze stanem bazowym oraz sprawdź kondycję aplikacji
oprócz samego statusu procesu. Przetestuj widoki ról admin, operator i viewer,
unieważnianie sesji oraz niezależnie zweryfikowane połączenie SSH. Upewnij się, że
zmiany zaufania i zdarzenia cyklu życia terminala pojawiają się w dzienniku Audit. Po weryfikacji
usuń tymczasowe konta testowe i zamknij testowe powłoki.

### Otwieranie aplikacji webowej {#open-the-webapp}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron webapp build` | Kompiluje paczkę (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Uruchamia kontener `omnitron-nginx` serwujący pliki statyczne i bramkę (`-f`/`--force` odtwarza kontener) |
| `omnitron webapp stop` | Zatrzymuje i usuwa kontener nginx |
| `omnitron webapp status` | Raportuje, czy kontener konsoli działa / jest zdrowy |
| `omnitron webapp open` | Otwiera działającą aplikację webową w przeglądarce systemowej (najpierw ją uruchamia, jeśli jest zatrzymana) |

Wszystkie polecenia cyklu życia Console obsługują flagę `--json`, zwracając jeden ustrukturyzowany wynik
bez opisów postępu. Nieudany krok następczy po udanym uruchomieniu jest raportowany jako
`outcome: "applied"`, zamiast sugerować, że Console została ponownie zatrzymana.
Użyj `omnitron --json webapp status`, aby sprawdzić zaobserwowany stan kontenera;
zobacz [Dane wyjściowe CLI i wyniki cyklu życia](./cli.md#webapp-console-ui).

## Przełącznik projektów {#project-switcher}

Nagłówek wyświetla przestrzeń roboczą wskazaną przez bieżący adres URL. Użyj menu przestrzeni roboczej, aby wrócić do wybranego projektu. Otwarcie łącza prowadzącego do innego projektu przenosi do właściciela zasobu, nawet w nowej karcie. Przycisk Wstecz w przeglądarce przywraca poprzedni adres wraz z jego filtrem stosu.

## Puste i niedostępne dane {#empty--error-states}

Zakończona inwentaryzacja bez żadnych wpisów wyświetla stan pusty. Błąd początkowego odczytu wyświetla komunikat błędu oraz akcję ponowienia próby. Gdy odświeżenie zakończy się niepowodzeniem po wcześniejszym sukcesie, strony zachowujące ostatnią obserwację oznaczają ją jako nieaktualną. Odmowa dostępu czyści chronione odczyty w danym widoku. Opóźniona odpowiedź z poprzedniego widoku nie może go ponownie wypełnić. Przed ponowieniem próby sprawdź bieżącą przestrzeń roboczą oraz uprawnienia.

## Charakterystyka wydajności {#performance-characteristics}

- **Podział kodu** — każda strona jest ładowana przez `React.lazy`.
- **HMR** — Vite + SWC; natychmiastowe odświeżanie w trybie deweloperskim.
- **Odpytywanie + push** — strony odpytują demona w określonych odstępach czasu, a współdzielony magazyn czasu rzeczywistego `zustand` aplikuje wypychane zdarzenia; brak warstwy pamięci podręcznej TanStack/React Query. Hooki `usePolledResource` i `usePollingEffect` wiążą odpytywanie w `useLayoutEffect` (aktualizując referencje wywołań zwrotnych dopiero po zatwierdzonych renderowaniach), dzięki czemu `<Suspense>` w Reactcie odłącza timery i wstrzymuje odczyty w tle, gdy widok jest zawieszony lub ukryty, a zamontowane czytniki inwentaryzacji pozostają dostępne podczas odpytywań w fazie układu.
- **WebSocket** dla subskrybentów `OmnitronEvents` — jedno gniazdo `DaemonWsClient` na kartę.

## Dodawanie nowej strony {#adding-a-new-page}

1. Umieść stronę w katalogu `src/pages/` i zarejestruj jej leniwie ładowaną trasę w `src/routes/index.tsx`.
2. Zadeklaruj zakres systemowy lub projektowy strony, wymagane uprawnienia RPC oraz obsługę filtra stosu w `src/routes/navigation.tsx`. Pasek boczny, paleta poleceń i strażnik tras odczytują tę samą definicję. Do tworzenia łączy do zasobów używaj współdzielonego kreatora adresów URL przestrzeni roboczej.
3. Odczytuj dane przez typowaną usługę Netron w `src/netron/client.ts`. Wykorzystuj współdzieloną inwentaryzację dla danych projektu oraz `usePolledResource` dla odczytów odświeżanych niezależnie.
4. Przetestuj bezpośrednie wejście na stronę, przełączanie przestrzeni roboczych oraz najmniej uprzywilejowaną rolę mogącą korzystać z tej strony.

## Antywzorce {#anti-patterns}

- **Przechowywanie sekretów w `localStorage`.** Używaj tam wyłącznie tokenu uwierzytelniającego; właściwym miejscem dla rzeczywistych sekretów jest usługa `OmnitronSecrets` demona.
- **Odpytywanie zamiast subskrybowania.** Gdy `OmnitronEvents` już emituje zmianę, korzystaj z niej — oszczędza to demonowi wielu wywołań RPC.
- **Omijanie `AuthGuard`.** Każda chroniona trasa powinna znajdować się wewnątrz komponentu opakowującego `<AuthGuard>`; doraźne sprawdzenia uwierzytelnienia na poszczególnych stronach z czasem się rozjeżdżają.
- **Bezpośrednie wywoływanie demona przez `fetch`.** Używaj typowanych proxy usług z `src/netron/client.ts` — przekazują one token bearer i zapewniają pełne typowanie end-to-end na podstawie obiektów DTO demona.

## Administracja SSH i rolami {#ssh-and-role-administration}

[Przestrzeń robocza SSH](./terminal.md) zapewnia niezależne karty terminala, widok podzielony, wyszukiwanie, podgląd wklejanego tekstu oraz współdzielony cykl życia CLI/backendu przez Xec. Jest ładowana leniwie i pozostaje zamontowana między przejściami nawigacji po pierwszym użyciu.

[Dostęp](./access.md) prezentuje politykę działającego demona każdej roli ludzkiej. Administratorzy mogą tworzyć konta, zmieniać role i unieważniać sesje. Zmiany na kontach i powiązane z nimi wpisy audytu są zatwierdzane wspólnie; zapytania o katalog kont nigdy nie zwracają skrótów haseł ani sekretów uwierzytelniania dwuskładnikowego.

## Kompaktowa nawigacja i przewijanie {#compact-navigation-and-scrolling}

Strony Konsoli wykorzystują pojedynczą ścieżkę okruszków do określania lokalizacji i nawigacji. Ukryty nagłówek pierwszego poziomu oraz tytuł karty przeglądarki zachowują nazwę strony na potrzeby dostępności. Nadrzędne okruszki korzystają z routingu po stronie klienta, dzięki czemu przechodzenie między sekcjami zachowuje zamontowane przestrzenie robocze i ich sesje SSH. Akcje strony pozostają obok ścieżki okruszków; nagłówki treści nadal identyfikują karty i podsekcje.

Aktywny element paska bocznego wskazuje sekcję będącą właścicielem otwartego zasobu. Nadrzędne okruszki prowadzą do inwentaryzacji, które operator może odczytać. Przycisk Wstecz w przeglądarce przywraca stronę odsyłającą z jej pierwotną przestrzenią roboczą i filtrem.

Powłoka aplikacji zajmuje dostępny obszar roboczy okna przeglądarki. Jej nagłówek, nawigacja i pasek stanu pozostają w granicach okna, podczas gdy zwykłe strony przewijają się w obszarze głównym. Panele SSH oraz płótno topologii zarządzają własnym przewijaniem wewnętrznym. Pasek stanu stopniowo ukrywa drugorzędne szczegóły na wąskich ekranach, zachowując informacje o połączeniu i kondycji aplikacji. Tokeny motywu Prism dostarczają kolory tła, tekstu, kursora i zaznaczenia terminala.


### Informacja zwrotna dla operacji {#feedback-for-operations}

Zadania wywołane przez użytkownika reagują natychmiast w miejscu wywołania akcji. Współdzielony komponent `OperationStatus` w Konsoli wyświetla nazwę operacji, odpowiedni kontekst i czas oczekiwania; przyciski ładowania MUI zapobiegają wielokrotnemu przesłaniu żądania. Po upływie dziesięciu sekund status jawnie informuje, że nadal oczekuje na potwierdzenie. Są to wskaźniki oczekiwania, a nie szacunki postępu. Czytniki ekranu otrzymują status operacji bez odczytywania aktualizacji co sekundę; preferencje ograniczonego ruchu są respektowane.

Z tej informacji zwrotnej korzystają: nawiązywanie i zamykanie połączeń SSH, otwieranie i zapisywanie plików, kontrolki transferu, zmiany kont i ról, importy stosów, odczyty/plany/zmiany topologii, zapisywanie definicji automatyzacji, czyszczenie wydań oraz ręczne odświeżanie węzłów. Błędy pozostają w oknie dialogowym lub przestrzeni roboczej, w której zlecono operację. Mutacje nie są automatycznie ponawiane. Przekroczenie limitu czasu żądania nie może być przedstawiane jako dowód, że zdalna operacja nie powiodła się lub została anulowana.

Podczas odświeżania w tle bieżący autoryzowany widok może zachować ostatni udany odczyt. Jawne odświeżenie prezentuje własny stan oczekiwania. Transfery zachowują postęp bajtów i plików przekazywany przez demona; wysyłanie oczekujące na publikację nie oznacza zakończenia operacji wyłącznie dlatego, że przesłano już wszystkie bajty.

Kontrakt projektowy dla każdej nowej akcji jest taki sam: natychmiastowe potwierdzenie przyjęcia, rzetelny stan oczekiwania, potwierdzony wynik lub możliwy do obsłużenia błąd oraz szczegóły na żądanie. Umieszczaj główną informację zwrotną obok elementu inicjującego; unikaj zduplikowanych banerów i okien dialogowych. Nieznany stan zakończenia jest osobnym stanem — nigdy sukcesem ani zmyśloną wartością procentową. Fokus klawiatury i dostępne komunikaty o stanie są integralną częścią akcji, a nie dodatkowym trybem interakcji.

CLI oraz agenci muszą otrzymywać te same kategorie wyników i identyfikatory diagnostyczne co Konsola. W HTTP RPC stabilne numeryczne kody błędów rozróżniają odmowę dostępu (403), utratę tożsamości (401), konflikty (409) oraz niedostępność organu autoryzującego (503). Ani wskaźnik ładowania, ani angielski komunikat błędu nie stanowią kontraktu automatyzacji.

### Odczytywanie rozwiniętego zdarzenia dziennika {#reading-an-expanded-log-event}

Rozwinięte zdarzenie stanowi kontynuację zaznaczonego wiersza na jednej powierzchni, z wąskim akcentem poziomu oraz wyrównanym kontekstem oddzielonym cienkimi liniami podziału. Komunikaty wielowierszowe zachowują podziały wierszy, a długie tokeny zawijają się w obrębie obszaru roboczego. W wąskich oknach komunikat przenosi się poniżej czasu, aplikacji i poziomu, a pola metadanych układają się w stos.

Naciśnięcie **Enter** lub **Spacji** na wierszu rozwija go. **Escape** zwija zdarzenie i przywraca fokus na przycisk rozwijania. Pola aplikacji, czasy zdarzenia i przechwycenia, strumień źródłowy, ślad oraz etykiety pozostają czytelne bez otwierania karty JSON. **Raw event** udostępnia kompletny oryginalny rekord, w tym sekwencję przechwycenia i metadane odbioru. **Copy JSON** kopiuje ten rekord, a w razie błędu schowka udostępnia tekst możliwy do zaznaczenia.

### Tabele, filtry i nakładki {#tables-filters-and-overlays}

Współdzielone komponenty `Table` i `AdminDataTable` z Prism zawierają przewijanie poziome wewnątrz `TableViewport`. Ustaw fokus na nazwanym regionie tabeli, aby przewijać ją klawiaturą; wiersze z `onRowClick` obsługują również klawisze Enter i Spacja bez przechwytywania zagnieżdżonych łączy ani przycisków. Paginacja pozostaje poza przewijanymi wierszami i dostosowuje swój układ, gdy kontener jest wąski. `maxHeight` ogranicza wysokość wierszy, a nie paginacji. Konsola nadaje szerokim tabelom operacyjnym minimalną czytelną szerokość zamiast ściskać ich kolumny w obrębie okna.

Audyt to dostępna wyłącznie dla administratorów historia akcji płaszczyzny sterowania w obrębie wszystkich projektów; selektor przestrzeni roboczej jej nie zawęża. Filtry zasobu, akcji i aktora są jawne. Każdy wiersz prezentuje zwięzły znacznik czasu, akcję, wynik i aktora. Rozwiń go kliknięciem, klawiszem Enter lub Spacją, aby odczytać dokładny czas, zasób, pochodzenie oraz ustrukturyzowane szczegóły za pomocą tego samego mechanizmu renderowania pól co dzienniki aplikacji. Klawisz Escape zwija szczegóły. Długie identyfikatory zawijają się w obrębie wiersza.

Odznaki aktorów zachowują rozróżnienie między **Local client** (`omnitron-local`, CLI lub MCP dopuszczone przez prywatne gniazdo Unix), **System** (własna akcja demona), **Service** (inny podmiot płaszczyzny sterowania) oraz **User** (konto Konsoli). Pełna zapisana tożsamość pozostaje dostępna w szczegółach; odznaka nie tworzy fikcyjnej nazwy użytkownika ani nie łączy odrębnych podmiotów.

**Load older** zamraża widoczną stronę i podąża za identyfikatorem ostatniego wpisu. Serwer sortuje remisy znaczników czasu według ID i porównuje znaczniki czasu wewnątrz PostgreSQL, dzięki czemu niższa precyzja znaczników czasu w JavaScripcie nie może pominąć rekordów. **Resume** lub **Refresh** wraca do najnowszej strony. Usunięty kursor wymaga odświeżenia; niedostępna historia nie jest przedstawiana jako pusta, poprawna ścieżka audytu. Ustrukturyzowane szczegóły są ograniczone pod względem rozmiaru, a poświadczenia są redagowane zarówno przy zapisie, jak i przy odczycie, w tym w zagnieżdżonych tablicach ze starszych rekordów. Historyczne symbole zastępcze `[object]` nie pozwalają odzyskać informacji, które nigdy nie zostały zapisane.

Widok Dostępu korzysta ze zwięzłego menu akcji konta, zwijanego zestawienia ról oraz wyszukiwarki uprawnień z możliwością czyszczenia i jawnym stanem braku dopasowań. Uprawnienia nadal pochodzą z demona; zmiana układu wizualnego nie zmienia polityki.

Formularze i menu dziedziczą nadpisania MUI z Prism. Okna dialogowe wypełniają małe ekrany za pomocą `100dvh`; ich zawartość przewija się, podczas gdy przyciski akcji pozostają dostępne. Długie etykiety menu zawijają się, pary pól formularza układają się w stos w małych oknach, a drugorzędne akcje konta po zamknięciu zwracają fokus klawiatury do elementu wywołującego. Otwórz okno dialogowe potwierdzenia, aby przejrzeć operację; samo otwarcie menu lub formularza jej nie wykonuje.

Wybór przestrzeni roboczej używa tego samego menu MUI i odstępów Prism co akcje wiersza, kontrolki Select oraz menu kontekstowe. Grupy menu mają symetryczne odstępy wokół separatorów, a menu przewija się w obrębie obszaru roboczego jako pojedynczy region klawiatury. Klawisze strzałek przenoszą między elementami; Home/End przechodzą na jego końce. **Add project** otwiera istniejący formularz rejestracji i jest dostępne tylko przy uprawnieniu `OmnitronProject.addProject`; samo otwarcie formularza niczego nie zapisuje.

Wszystkie testy Konsoli uruchomisz poleceniem `pnpm --dir apps/omnitron/webapp test`. Polecenie to obejmuje zarówno testy z `test/webapp`, jak i kolokowane testy z `webapp/src`, używając tych samych aliasów co zestaw pakietu, w tym rzeczywistych punktów połączeń węzłów topologii.

Konsola przekazuje współdzielony motyw `omnitronTheme` z Prism do `PrismProvider`. Motyw dostarcza jasne i ciemne powierzchnie, geometrię komponentów oraz stany interakcji.

## Przestrzeń robocza automatyzacji {#automation-workspace}

Administratorzy używają sekcji **Pipelines** do edycji zależności zadań, wyboru celów wykonania oraz przejrzenia dokładnej definicji przed uruchomieniem przebiegu. Otwórz zapisany przebieg, aby sprawdzić jego kroki i wynik. [Wykonywanie i odzyskiwanie potoków](./automation.md)

**Flows** łączy źródła, decyzje i wyjścia. Administrator może przetestować przykładowe zdarzenie i sprawdzić proponowany efekt przed aktywacją grafu w wybranej przestrzeni roboczej. [Tworzenie przepływu zdarzeń](./flows.md)

**Agent Studio** łączy operatora z zespołem za pośrednictwem lokalnych konektorów subskrypcyjnych. W systemowej przestrzeni roboczej wywiad może zarekomendować szablon startowy projektu. W projektowej przestrzeni roboczej rozmowa należy do tego projektu i może zostać ograniczona do jednego stosu. Szkice, załączniki i oczekujące wysyłki pozostają odizolowane w ramach swojej pierwotnej rozmowy, a zduplikowane identyfikatory docelowe zapytań są odrzucane. Operator przegląda propozycję. Tworzenie plików i wdrażanie korzystają z uprawnień i procesu przeglądu odpowiednich usług. [Wypróbuj Agent Studio](./studio.md#try-agent-studio)

## Konfiguracja trybu watch {#watch-configuration}

Ponowne włączenie trybu watch korzysta z ostatniej zaakceptowanej przez demona konfiguracji uruchomienia lub przeładowania, w tym z konfiguracji wybranej ze zgłoszonego projektu. Nie wyszukuje ono ponownie niepowiązanej konfiguracji z katalogu roboczego procesu wywołującego. Obserwatory budowania dla zgłoszonych aplikacji pojawiają się w tym samym statusie trybu watch co klasyczne obserwatory plików.

Odczyty definicji, początkowe kompilacje oraz przebudowania w trybie watch rozwiązują etykiety źródeł kompilatora i komunikaty diagnostyczne względem punktu wejścia źródła. Nie zależą one od katalogu roboczego procesu kontrolera. Kod źródłowy pakietów w przestrzeni roboczej (workspace) jest kompilowany zgodnie z tą samą polityką rozwiązywania ścieżek; zainstalowane pakiety zachowują swoją tożsamość zależności uruchomieniowych.


## Przestrzeń robocza plików {#file-workspace}

Moduł [Pliki](./files.md) zapewnia dwie niezależne lokalizacje węzłów w kartach, edycję tekstu z kontrolą wersji oraz trwałe kopiowanie między węzłami. Karty Prism i widoki tabel dzielą powłokę Console; CodeMirror ładuje się dopiero po otwarciu dokumentu. Wąskie okna zachowują oba panele za przełącznikiem A/B. Domyślnie eksportowany jest katalog `/`, ograniczony uprawnieniami administratora oraz kontem systemowym demona; konfiguracja węzła może ograniczyć katalogi główne, ustawić je jako tylko do odczytu lub wyłączyć dostęp. Zaznaczenie jednego katalogu udostępnia jawne tryby pliku archiwum oraz pakowania i odtwarzania, z wykrywaniem formatów na wybranych węzłach. Postęp transferu rozróżnia migawki, kodowanie, bajty sieciowe, odtwarzanie i niekompletną publikację; błędy czyszczenia zachowują dedykowaną akcję ponowienia.


## Współdzielone kontrakty API {#shared-api-contracts}

Console i CLI współdzielą kontrakty komunikacyjne eksportowane przez `@omnitron-dev/omnitron/dto/services`. Zakres kopii zapasowych, zapytania audytowe, stan węzłów, postęp wdrażania zmian (rollout) oraz postęp budowania wydań są zadeklarowane we wspólnej warstwie DTO; implementacje demona korzystają z tych samych definicji. Istniejące eksporty typów usług pozostają dostępne dla zachowania zgodności. Sprawdzanie typów w Console nie ładuje implementacji demona, bazy danych ani usług, a test regresyjny grafu kompilatora wymusza tę granicę.

## Publikowanie aktualizacji Console {#publishing-console-updates}

W kopii roboczej źródeł polecenie `pnpm --filter @omnitron/console build` sprawdza typy i buduje aplikację do katalogu tymczasowego przed publikacją. `omnitron webapp build` korzysta z tej samej ścieżki. Nigdy nie pozwala narzędziu Vite opróżnić katalogu serwowanego przez nginx.

Zasoby z hashami w nazwach są umieszczane przed atomowym zastąpieniem nowego pliku HTML, podczas gdy zamontowany katalog pozostaje na miejscu. Istniejące adresy URL nie mogą zmienić swoich bajtów. Publikator zachowuje co najmniej trzy generacje oraz siedmiodniowy okres karencji; czyszczenie usuwa wyłącznie pliki zapisane w jego wykazie publikacji, których bajty pozostały niezmienione. Nigdy nie usuwa niepowiązanych plików. Wykaz oraz wyłączna blokada zapisu znajdują się obok katalogu `dist`, poza katalogiem głównym serwera WWW. Zabity proces publikatora pozostawia blokadę ze swoim PID do inspekcji; przed jej usunięciem należy upewnić się, że proces został zatrzymany.

Narzędzie zamrażające środowisko uruchomieniowe (runtime freezer) odrzuca pakiet zawierający katalog `webapp` bez pliku `webapp/dist/index.html`. Przed zamrożeniem dołącz kompletną, wstępnie zbudowaną aplikację Console; pakiet celowo pozbawiony interfejsu webowego (headless) całkowicie pomija katalog `webapp`. Nigdy nie modyfikuj zapieczętowanego środowiska uruchomieniowego w celu dodania brakujących zasobów: przygotuj kompletny artefakt, zweryfikuj go, a następnie aktywuj poprzez przepływ [przekazania backendu](./backend-handoff.md) i uzgodnij kontener Console poleceniem `omnitron webapp start`.

Buforowane są wyłącznie pomyślne odpowiedzi dla zasobów: adresy URL z hashem zawartości są niezmienne; zasoby bez hasha wymagają ponownej walidacji po upływie godziny. Błędne odpowiedzi, w tym brakujące fragmenty (404), używają nagłówka `Cache-Control: no-store`. Zapobiega to sytuacji, w której chwilowy brak pliku utrzymuje przeglądarkę na uszkodzonej trasie po odzyskaniu sprawności. Przeglądarki, które zapisały takie błędy w pamięci podręcznej ze starszych wersji, mogą wymagać twardego przeładowania.

Otwarta karta zachowuje załadowaną kompilację. Console porównuje swój identyfikator kompilacji z wersją w pliku `/console-version.json` za pomocą [monitora aktualizacji Prism](../frontend/prism/components.md#update-notices). Dwa powiadomienia oferują akcję **Przeładuj** z różnych powodów.

- **Dostępna aktualizacja Console.** Serwer zgłosił inny identyfikator kompilacji.
- **Nie udało się załadować tej strony.** Nie powiodło się ładowanie zasobu. Sprawdź połączenie, zanim założysz, że dostępna jest nowa kompilacja.

Błędna trasa pozostawia otwarte edytory i terminale zamontowane w widoku. Zapisz wersję roboczą i sprawdź wszystkie oczekujące operacje przed wybraniem opcji **Przeładuj**. Ochrona przed niezapisanymi zmianami w edytorze plików dotyczy również jawnego przeładowania. Console nie odświeża automatycznie strony ani nie powtarza polecenia.

Z katalogu głównego źródeł Omni użyj `pnpm exec xec build-console --out-dir` z nową ścieżką docelową, aby sprawdzić, spakować (bundle) i oznaczyć wersją kandydata do wydania. Aby opublikować z przejrzanej kopii roboczej, uruchom poniższe polecenie. Buduje ono aplikację ponownie i aktualizuje katalog `webapp/dist` w tej kopii.

```bash
pnpm exec xec build-console
```

Zachowaj poprzednią przejrzaną kopię roboczą, blokadę oraz zasoby na potrzeby przywracania. Aktualizacja samego Console nie restartuje demona, aplikacji ani workerów eksperymentów. Aktualizacja kodu backendu pozostaje odrębną [operacją konserwacji demona](./daemon.md#updating-a-source-runtime).

Console konfiguruje silnik wykresów używany przez Prism za pomocą rendererów liniowych/warstwowych i słupkowych, legend, obsługi klawiatury, paska narzędzi, eksportów oraz adnotacji. Pozostali odbiorcy Prism zachowują swój domyślny silnik. Dodaj kolejne importy wykresów w pliku `src/charts.ts` w Console przy wprowadzaniu nowego typu wykresu. Fragmenty (chunks) MUI/Emotion zachowują źródłową kolejność inicjalizacji; po zmianie reguł dzielenia na fragmenty przetestuj zbudowaną aplikację w przeglądarce, nie polegając wyłącznie na pomyślnym kodzie wyjścia bundlera.

Zestaw testów regresyjnych publikatora obejmuje przerwane zastąpienie pliku HTML, zasoby istniejących otwartych kart, konflikty niezmiennych adresów URL oraz ograniczoną retencję. Uruchom go za pomocą `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Pokrycie historyczne w diagnostyce węzła {#historical-coverage-in-node-diagnostics}

Odczyt replikacji oddziela zdrową bieżącą kolejkę od pokrycia z okresu sprzed wprowadzenia trwałych potwierdzeń. Rozwiń sekcję **Historia przed potwierdzeniami · pokrycie i luki**, aby zobaczyć każdy zaudytowany zakres źródłowy, sprawdzone/oczekiwane wiersze, istniejące i odtworzone rekordy, czas weryfikacji, zachowaną precyzję oraz niedostępną wcześniejszą historię. Korzysta to z tych samych dowodów co `omnitron node check`; zobacz [procedurę odzyskiwania](./cluster.md#history-before-delivery-receipts).

Gdy przejrzane odzyskiwanie zamyka znaną lukę, rozwijany panel pokazuje jej wyjaśnienie, czas weryfikacji oraz osobne źródło dowodu. Pierwotny audyt pozostaje dostępny; żadne nierozwiązane ostrzeżenie nie zostaje wyczyszczone przez pomyślny odczyt bieżącej kolejki.


### Podgląd logów na żywo i pełna historia {#live-log-tail-and-complete-history}

Karta aplikacji uruchamia się z maksymalnie 200 wpisami logów. Przy użyciu kursora podgląd na żywo odpytuje serwer co dwie sekundy z ograniczonym oknem do 50 pasujących zdarzeń na odpytanie i przechowuje w przeglądarce do 2000 wierszy. Zapełnione okno jest jawnie oznaczone: nagły skok liczby zdarzeń może przekroczyć zakres wyświetlany przez podgląd na żywo. Aby uzyskać pełny zapis przechowywany w bazie danych — w tym zdarzenia docierające z opóźnieniem, opatrzone wcześniejszymi znacznikami czasu źródła — użyj historycznego zakresu czasu i stronicowania. Wskaźniki przechwytywania/dziennika oraz potwierdzenia zapisu w bazie danych opisują trwałe składowanie niezależnie od tego ograniczonego widoku. Prawidłowy wskaźnik przyjmowania danych nie oznacza, że każdy zapisany wiersz znajduje się obecnie na ekranie.


### Wydania i bieżące wdrożenia {#releases-and-current-deployments}

Widok **Stan wdrożenia** w sekcji Wydania oraz w szczegółach stosu łączy istniejącą inwentaryzację projektu z historią wdrożeń. Pokazuje rzeczywistą liczbę uruchomionych/skonfigurowanych aplikacji dla każdego stosu oraz osiągalność węzłów. Ostatnie odnotowane wdrożenie jest opatrzone datą i podlinkowane osobno. Liczba artefaktów przechowywanych przez kontroler uwzględnia wybrany filtr projektu. Zbudowanie artefaktu nie uruchamia stosu. Administratorzy mogą otworzyć **Wydania → Wyczyść**, aby wyświetlić podgląd czyszczenia w zakresie projektu lub całego systemu (z ochroną aktywnych wyborów stosów) i potwierdzić usunięcie za pomocą przejrzanego skrótu SHA-256 `review` z podglądu.

**Historia: test** to neutralna etykieta historyczna. **Git: brak zdalnej gałęzi** opisuje obserwację systemu kontroli wersji z czasu budowania, a nie lokalne wdrożenie. Procesy, które nie poświadczają swojego bieżącego wydania, wyświetlają komunikat **Bieżące wydanie niezgłoszone**. Nieudane odczyty oraz nieosiągalne węzły pozostają nieznane. Odświeżanie inwentaryzacji ponownie wykorzystuje współdzielony magazyn przestrzeni roboczej; zmiana projektu odrzuca spóźnione odpowiedzi ze starej przestrzeni roboczej.

Zweryfikowane potwierdzenia uruchomienia pojawiają się niezależnie od historii wdrożeń, wraz z pokryciem dla poszczególnych węzłów i konkretnymi przyczynami brakujących lub sprzecznych dowodów. Opcja **Sprawdź zainstalowane pliki** uruchamia jawne porównanie tylko do odczytu z zachowanymi archiwami. Akcja wyświetla postęp i utrzymuje swój wynik opatrzony znacznikiem czasu oddzielnie od tożsamości uruchomienia: zmodyfikowane zainstalowane pliki, niejednoznaczne wydania bazowe oraz nieobsługiwane backendy węzłów nie stają się zweryfikowanym działającym wydaniem. Zgodne punkty wejścia są oznaczane jako kontrole częściowe, a nie pełna spójność instalacji.

Polecenie `omnitron release status <project>` korzysta z tego samego modelu odczytu; dodaj flagę `--inspect-installed`, aby wykonać to samo porównanie plików na dysku na żądanie. Zobacz [Wydania i weryfikacja](./releases.md#understand-what-is-built-and-what-is-running), aby poznać granice dowodowe, format JSON oraz kody wyjścia.

## Zobacz także {#see-also}

- [CLI](./cli.md) — ten sam interfejs operatorska z poziomu terminala
- [Dokumentacja usług](./services-reference.md) — wszystkie wywołania RPC używane przez aplikację webową
- [Architektura](./architecture.md) — miejsce aplikacji webowej w systemie
- [Prism](../frontend/prism/index.md) — dostarcza klienta RPC `@omnitron-dev/prism/netron` używanego przez aplikację webową oraz wybrane komponenty interfejsu (większość UI opiera się na MUI)
- [netron-browser](../frontend/netron/browser.md) — bazowy przeglądarkowy transport RPC, na którym opiera się klient netron w Prism
