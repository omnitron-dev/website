---
sidebar_position: 11
id: "pl/omnitron/console"
slug: "/pl/docs/omnitron/console"
title: "Konsola webowa"
description: "Znajdź właściwą aplikację, odczytuj razem gotowość i metryki oraz porównuj widok Console z kontrolą CLI tylko do odczytu."
locale: "pl"
canonicalId: "omnitron/console"
canonicalSha256: "a61177c13680448f"
---

# Konsola webowa {#web-console}

Console pomaga odpowiedzieć na dwa różne pytania. **Czy proces działa online?**
Sprawdź jego instancję oraz generację. **Czy może obsługiwać ruch?** Zweryfikuj
testy gotowości aplikacji oraz ich ostatnią obserwację.

W obsługiwanej przez siebie instalacji uruchom najpierw `omnitron webapp status`. Gdy
Console działa, otwórz adres URL podany w tym raporcie i się zaloguj. Skrót
`omnitron webapp open` potrafi również uruchomić tymczasową instancję Console, jeśli jest zatrzymana.
Do sprawdzenia w trybie tylko do odczytu użyj polecenia status.

Ten przewodnik bazuje na [Console 0.4.39](https://github.com/omnitron-dev/omni/tree/v0.4.39/apps/omnitron/webapp).
Korzysta z tych samych usług Netron RPC co CLI. Wybrana przestrzeń robocza
oraz Twoje uprawnienia określają, jakie dane i akcje są dostępne.

## Odczytywanie ostrzeżenia {#read-a-warning}

Zrzuty ekranu używają przykładowych danych z kompilacji podglądowej Console.
Porównaj stos, gotowość oraz metryki. Wybierz obraz, aby otworzyć go w pełnym rozmiarze.

<ConsoleGuide hydrate="visible" locale="pl" />

1. W **Sample → staging → Overview** porównaj **Process** i **Health**
   dla `search`. Wszystkie siedem aplikacji jest online. Jedna zgłasza ostrzeżenie.
2. Otwórz **search → Overview**. Cztery z pięciu testów przechodzą pomyślnie. Kolejka
   indeksu raportuje 42 oczekujące dokumenty, z czego najstarszy czeka w kolejce od 35 sekund.
3. Otwórz **Metrics**. Od uruchomienia procesu trzy żądania zwróciły kod 5xx.
   Kafelek opóźnienia obejmuje 60 sekund, a wykresy pokazują pięć
   minut. Na podstawie samej tej sumy nie da się ustalić czasu wystąpienia błędów.
4. Użyj **View logs** w przeglądzie aplikacji, aby zbadać przedział czasu
   wokół ostrzeżenia. Sprawdź, czy kolejka się opróżnia, zanim rozważysz restart.
   Sama liczba nie mówi, czy indeksowanie utknęło.

Aby uzyskać drugi widok tego samego stosu, użyj
[kreatora poleceń tylko do odczytu](./cli.md#inspect-one-stack) z projektem
`sample` i stosem `staging`. Jeśli którakolwiek z tych nazw różni się od bieżącego
celu, najpierw przełącz przestrzeń roboczą.

### Które uruchomienie odczytuję? {#which-launch}

Na karcie lokalnej aplikacji odczytaj **Runtime → Generation** wraz z
uchwytem kontrolera i identyfikatorem procesu. Aplikacja może zachować swoją nazwę po
restarcie. Sprawdź te trzy panele przed wyciągnięciem wniosków.

| Panel | Co obejmuje odczyt | Co zrobić dalej |
| --- | --- | --- |
| **Overview** | Stan procesu i gotowość są oddzielne. Raport z innej generacji nie może zweryfikować tego uruchomienia. | Najpierw przeczytaj ostrzeżenia i błędy. Jeśli raport wygasł lub odświeżenie się nie powiodło, sprawdź znacznik czasu, zanim oprzesz się na wcześniejszych wynikach. |
| **Logs** | Końcówka logów śledzi uchwyt lokalnej aplikacji. Może obejmować wiele uruchomień. | Porównaj czasy z czasem uruchomienia. Użyj **Pause**, aby odczytać stabilne okno, oraz **Refresh logs**, aby pobrać logi jednorazowo. |
| **Metrics** | Agregacja dotyczy uchwytu lokalnego. Historia CPU i pamięci wymaga osobnego uprawnienia. | Wybierz **History**, a następnie **Data**, aby zobaczyć najnowsze, średnie i szczytowe wartości. Kreska oznacza brak bieżącej próbki. Zero oznacza zmierzone zero. |

**View logs** przenosi fokus na kartę Logs. Dodaj zakładkę do adresu URL aplikacji
z parametrem `?tab=logs` lub `?tab=metrics`. Tekst wyszukiwania nie trafia do adresu URL.
Zmiana panelu zatrzymuje odczyty w tle poprzedniego panelu.

## Zakres przestrzeni roboczej i stosu {#workspace-and-stack-scope}

**Omnitron** pokazuje kontroler oraz jego lokalne procesy. **Projects** otwiera rejestr. Wybierz projekt, aby pracować z jego stosami, aplikacjami i wdrożeniami. Strony takie jak **Logs** i **Topology** są dostępne w obu przestrzeniach roboczych i wyświetlają odpowiednie zasoby.

Załóżmy na przykład, że projekty `reports` i `billing` uruchamiają aplikację o nazwie `api` w stosie `dev`. Z systemowego widoku **Overview** otwórz wiersz `reports/dev/api`. Docelowa ścieżka to `/projects/reports/apps/dev/api`. Nagłówek identyfikuje projekt, a na pasku bocznym aktywna jest pozycja **Applications**. Przy dostępie do inwentarza nadrzędny element ścieżki nawigacyjnej otwiera listę aplikacji. Udostępniony link, nowa karta i przeładowanie wskazują tę samą aplikację. Przycisk Wstecz w przeglądarce wraca do przestrzeni roboczej, z której przyszedłeś.

Wybierz **All stacks**, aby zobaczyć pełny inwentarz projektu. Wybierz stos, aby zawęzić listy, na przykład `/projects/reports/apps?stack=dev`. Szczegóły stosu mają własny adres, taki jak `/projects/reports/stacks/dev`. Wydanie należy do swojego projektu budowania i może mieć obserwacje z kilku stosów. Wybór stosu zawęża te obserwacje i ustawia początkowy cel wdrożenia.

Odznaka przestrzeni roboczej zlicza stosy projektu. Stopka podsumowuje bieżący zakres. Na wąskich ekranach nagłówek pokazuje wyłącznie nazwę stosu. Otwórz selektor, aby przeczytać długą nazwę w całości.

## Spójne rozmieszczenie akcji {#consistent-action-placement}

Poziome kontrolki kart i wierszy umieszczają usuwanie na krawędzi początkowej, z dodatkowym
odstępem przed zwykłymi poleceniami. Stopki kart utrzymują zwykłe polecenia
razem na krawędzi końcowej, a grupy zawijają się na wąskich ekranach. Kontrolki złożone z samej ikony
identyfikują swoją akcję oraz zasób dla technologii wspomagających.

Menu przepełnienia używają współdzielonego komponentu `RowActions`: najpierw zwykłe polecenia,
a polecenia destrukcyjne na końcu za separatorem. Nawigacja klawiaturą podąża za tą
kolejnością, a klawisz Escape wraca do elementu wyzwalającego. Okna potwierdzenia zachowują przycisk Anuluj
przed jawnym potwierdzeniem operacji destrukcyjnej. Zmiana kolejności kontrolek nigdy nie usuwa
weryfikacji ról, ograniczeń własności, stanów wyłączenia ani kroków potwierdzenia.

## Jeden model klawiatury {#one-keyboard-model}

Console używa trzech poziomów fokusu: **Console → region przestrzeni roboczej → kontrolka**.
Widoczny pierścień fokusu oznacza aktywną kontrolkę; zaznaczenie plików jest niezależne od
kursora. Paleta poleceń używa tej samej autoryzowanej nawigacji co pasek boczny.
Polecenia klawiaturowe wywołują istniejące akcje i zachowują sprawdzenia uprawnień,
okna potwierdzenia oraz stany wyłączenia.

| Zakres | Klawisze | Akcja |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Znajdź dostępną stronę lub polecenie |
| Console | Ctrl/Cmd+/ | Otwórz przewodnik po skrótach klawiszowych |
| Regiony | F6 / Shift+F6 | Przejdź do przodu / do tyłu między nawigacją, narzędziami, tabelami i przestrzeniami roboczymi |
| Bieżący widok | `/`, R | Skup dostępną wyszukiwarkę; odśwież bieżący widok |
| Kontrolki | Tab / Shift+Tab | Przechodź między kontrolkami; strzałki obsługują karty i menu |
| Tabele | Up/Down, Home/End, Page Up/Down | Przeglądaj wiersze; Enter otwiera, Space zaznacza, Escape wraca do obszaru widoku |
| Lista plików | Tab / Shift+Tab | Wejdź do panelu na jego liście plików; przełączaj A/B, także na wąskich ekranach |
| Pliki | Escape | Przełączaj między listą plików a jej kontrolkami |
| Lista plików | Shift+Up/Down, Space, Ctrl/Cmd+A | Rozszerz zaznaczenie, przełącz plik, zaznacz załadowane wpisy |
| Pliki | Enter, Left/Right, Alt+Left/Right | Otwórz, katalog nadrzędny/wybrany, historia katalogów |
| Pliki | Ctrl/Cmd+L | Edytuj bieżącą ścieżkę |
| Pliki | F2, F4, F5, Delete | Zmień nazwę, otwórz/edytuj, skopiuj do drugiego panelu, przenieś do kosza |
| Logi | Home | Przejdź do najnowszych wyświetlanych logów |
| Topologia | 0, 1 | Dopasuj graf, przywróć czytelną skalę |

Wejście do panelu plików za pomocą Tab z paska bocznego, klawisza F6 lub fokusu programowego ustawia
fokus na liście plików, tak samo jak kliknięcie wiersza wskaźnikiem. Następnie Tab przełącza A/B.
Escape wchodzi do narzędzi panelu, gdzie działa zwykła nawigacja Tab; Escape
wraca do listy. Kliknięcie pola tekstowego lub selektora celowo zachowuje jego
natywne zachowanie. F6 przechodzi między regionami przestrzeni roboczej, z pominięciem zagnieżdżonych ścieżek nawigacyjnych.
Wychodzi również z pola wprowadzania SSH; w oknie dialogowym edytora przełącza karty, narzędzia
i dokument tego okna, nigdy kontrolki w tle. Pozostałe skróty oraz wprowadzanie tekstu pozostają przy tej powierzchni;
Console nie przechwytuje wpisywanych poleceń, komponowanego tekstu ani obsłużonych zdarzeń klawiatury.
Okna dialogowe wstrzymują polecenia w tle. Zachowana, ukryta przestrzeń robocza Files lub SSH
nie może wykonywać skrótów dla innej strony.

Paleta poleceń używa `CommandPalette` z Prism; współdzielone zachowanie tabel i wyszukiwania
pochodzi z `TableViewport` i `SearchInput` w Prism. Nowe sekcje Console powinny używać
tych prymitywów oraz `data-keyboard-region` dla istotnych regionów. Istniejące
przyciski wyszukiwania/odświeżania mogą wystawiać `data-console-command`; wyspecjalizowane przestrzenie robocze
zgłaszają akcje kontekstowe przez `useConsoleActions`, aktywne tylko wtedy, gdy są widoczne.
Unikaj instalowania kolejnego globalnego nasłuchiwacza `keydown`. Utrzymuj wywołanie zwrotne każdego polecenia
współdzielone z jego kontrolką wskaźnika i ponownie sprawdzaj uprawnienia na granicy RPC.

## Dowody zależności w topologii {#dependency-evidence-in-topology}

Topologia łączy zmierzony stan procesów/kontenerów ze skonfigurowanymi relacjami.
`OmnitronProject.getTopology` używa tych samych definicji aplikacji, mechanizmu rozwiązywania
infrastruktury, kolejności pierwszeństwa środowiska oraz referencji skarbca stosu co kreator uruchomienia.
Diagnostyka tylko do odczytu korzysta z przechwyconych metadanych rozruchu oraz plików konfiguracyjnych;
nigdy nie importuje modułów rozruchowych aplikacji ani nie kompiluje kodu źródłowego aplikacji. Metadane
są zachowywane między przekazaniami po stronie backendu. Gdy nie jest dostępna żadna przechwycona deklaracja,
zależności plikowe/środowiskowe nadal są wyświetlane, a pokrycie oznaczane jest jako niekompletne.
Wyodrębnia bazy danych, Redis, S3 i zadeklarowane punkty końcowe usług oraz `dependsOn`.
Nie wymaga osobnej konfiguracji grafu. Współdzielone usługi otrzymują połączenia od
każdego konsumenta; zewnętrzne punkty końcowe są osobnymi węzłami ze statusem **configured / unknown**
do czasu pojawienia się niezależnych dowodów z czasu wykonania.
Lokalny punkt końcowy loopback może dopasować współdzielony kontener w innym projekcie na
tym samym demonie, gdy jego usługa i opublikowany port jednoznacznie wskazują dokładnie jednego dostawcę.
Zdalne adresy loopback pozostają na swoim fizycznym węźle; niejednoznaczne dopasowania pozostają
skonfigurowanymi punktami końcowymi. Widok systemowy ogranicza ostrzeżenia o pokryciu specyficzne dla aplikacji do
wyświetlanych przez siebie aplikacji, podczas gdy widoki projektów zachowują swoje pokrycie stosu.

Wybierz węzeł i otwórz **Connections**, aby zbadać dostawców, konsumentów oraz
klucze konfiguracji ustanawiające każdą relację. Strzałki wskazują od konsumenta do
dostawcy; połączenia własnościowe noszą opis **Provisioned for**. Przerywane linie zależności opisują
konfigurację, a nie zmierzony ruch. Dane użytkownika, ścieżki URL, parametry zapytania, hashe
i poświadczenia nigdy nie trafiają do tej odpowiedzi topologii. Brakujące definicje lub
niedostępne wsparcie backendu generują komunikat o niekompletnych danych zamiast
pozornie kompletnego pustego grafu.

Systemowa przestrzeń robocza łączy aplikacje i kontenery tego demona ze zdalnymi
obserwacjami stosów między projektami; przestrzeń robocza projektu zawęża ten inwentarz. To nie jest ślad pakietów: arbitralne
połączenia utworzone wyłącznie wewnątrz kodu aplikacji nie są wywnioskowywane, a bieżąca
konfiguracja może różnić się od procesu, który jeszcze nie został zrestartowany. Zielony
kontener potwierdza zgłoszony własny stan zdrowia, a nie połączenie każdego konsumenta z nim.

CLI zwraca te same dowody:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Tory konsumentów/dostawców zostawiają miejsce na połączenia i na wąskich ekranach zwijają się do jednej kolumny.
Wybór węzła podświetla jego połączenia; inspektor udostępnia również
reprezentację tekstową. Płaszczyzna sterowania pojawia się raz jako systemowa przestrzeń robocza,
a nie jako pusty projekt aplikacji. Tożsamość pakietu odróżnia ją od aplikacji użytkownika,
która akurat nazywa się `omnitron`.

## Stos technologiczny {#tech-stack}

| Warstwa | Wybór |
| --- | --- |
| Framework | React 19 |
| Budowanie | Vite 8 z `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| Komponenty UI | `@mui/material` (Emotion), z wybranymi komponentami z `@omnitron-dev/prism` |
| Klient RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) przez HTTP + WebSocket |
| Wykresy | `Chart` / `useChart` z Prism (leniwie ładowany ApexCharts) |
| Grafy | `@xyflow/react` (topologia, grafy zależności) |
| Stan | magazyny `zustand` w `src/stores/` |
| Podział kodu | `React.lazy()` na stronę; xterm ładuje się z SSH; komponenty Prism używają jawnych podścieżek |

## Struktura systemu plików {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — statyczne zasoby dostarczane bez zmian
- `src/`
  - `main.tsx` — punkt wejścia
  - `app.tsx` — główny komponent <App/>
  - `routes/` — definicja routera
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — leniwie ładowane sekcje Console
  - `components/` — współdzielone bloki budulcowe UI
  - `hooks/` — własne hooki Reacta
  - `netron/` — klient Netron i typowane powiązania usług demona
  - `auth/` — sesja, efektywne uprawnienia i dostęp do stron
  - `stores/` — magazyny stanu zustand
  - `assets/` — ikony
  - `utils/`
  - `stubs/` — zaślepki fs/path dla wbudowanych modułów Node wciąganych przez Prism
:::

## Mapa tras {#route-map}

Pasek boczny i paleta poleceń korzystają z tych samych celów nawigacji oraz uprawnień. Demon sprawdza każdy odczyt i każdą akcję w momencie wywołania przez Console. Po zalogowaniu otwórz zasób według jego przestrzeni roboczej i nazwy publicznej.

| Gdzie | Sekcje | Przykładowe adresy URL |
| --- | --- | --- |
| System | Projekty, Węzły, Przestrzeń SSH, Pliki, Ślady, Alerty, Dostęp, Audyt, System i Ustawienia | `/projects`, `/nodes`, `/audit` |
| Projekt | Aplikacje i Stosy | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Oba | Przegląd, Agent Studio, Wydania, Wdrożenia, Potoki, Logi, Metryki, Topologia, Kontenery i Kreator dashboardów | `/` oraz `/projects/reports`, `/metrics` oraz `/projects/reports/metrics?stack=dev` |

Lokalna aplikacja projektowa otwiera się w sekcji **Aplikacje** swojego projektu. Zdalne wdrożenie otwiera stos, który je raportuje. Samodzielny proces należy do kontrolera i można go sprawdzić z poziomu systemowego widoku **Przegląd**. Uprawnienie konta do inspekcji procesu oraz uprawnienie do jego uruchamiania lub zatrzymywania są sprawdzane oddzielnie.

## Strona po stronie {#page-by-page}

### Przegląd {#dashboard}

Wybierz projekt i stos, aby zobaczyć jego aplikacje, w tym te obserwowane na węźle zdalnym. W systemowej przestrzeni roboczej inwentarz obejmuje procesy tego demona. Podsumowanie zlicza działające aplikacje online oraz uruchomione stosy, a także sumuje zużycie CPU i pamięci rezydentnej raportowane dla wybranego zakresu.

Czytaj kolumny **Proces** oraz **Stan zdrowia** łącznie. Aplikacja może być online, nawet gdy jej sonda kondycji zawodzi. **Nieznany stan zdrowia** oznacza, że kontroler nie ma żadnych obserwacji. Potwierdzone awarie i zdegradowane aplikacje pojawiają się jako pierwsze. **Wymaga uwagi** filtruje tabelę do tych wierszy. Pełna tabela zawiera również czas działania oraz liczbę restartów. Przy odpowiednich uprawnieniach lokalna nazwa otwiera daną aplikację, a zdalna nazwa otwiera stos, który ją zaraportował.

Rozwiń **Rozkład zasobów**, aby porównać sześć największych odczytów CPU lub pamięci w wybranym zakresie. Od wersji Console 0.4.13 tytuł i strzałka dzielą jeden przełącznik. Użytkownicy klawiatury mogą ustawić na nim fokus klawiszem Tab i przełączać go za pomocą Enter lub Spacji. Skala dopasowuje się do największego odczytu. Zużycie CPU może przekraczać 100%, gdy używanych jest kilka rdzeni. Nieudane odświeżenie wskazuje źródło błędu i zachowuje ostatnie dostępne odczyty. Przed pierwszym udanym odczytem inwentarza Console wyświetla błąd i udostępnia przycisk **Ponów**. Okresowe odpytywanie wstrzymuje się na ukrytej karcie przeglądarki.

### Lista i szczegóły aplikacji {#apps-list--detail}

Otwórz sekcję **Aplikacje** w projekcie. Każdy wiersz identyfikuje jedno wdrożenie oraz jego stos, stan procesu, obserwowany stan zdrowia, instancje, PID, czas działania, zużycie CPU i pamięć. Wyszukuj po nazwie aplikacji lub stosu albo filtruj według stanu procesu. Wyczyszczenie tych filtrów przywraca pełny inwentarz w ramach wybranego stosu.

W przypadku aplikacji lokalnej zakładka **Przegląd** pokazuje pomiary procesu oraz kontrole kondycji. **Logi** prezentują wpisy logów i filtry poziomów. **Metryki** ładują historię po otwarciu. Operatorzy z odpowiednimi uprawnieniami mogą uruchomić zatrzymaną aplikację, zrestartować lub zatrzymać działającą albo odświeżyć obserwacje. Zdalne akcje cyklu życia należą do stosu docelowego.

### Stosy {#stacks}

Sekcja **Stosy** wyświetla karty dla bieżącego zakresu, w tym status środowiska uruchomieniowego, liczbę aplikacji online i skonfigurowanych oraz liczbę węzłów.

Otwórz stos, aby zbadać jego środowisko uruchomieniowe. Podsumowanie pokazuje gotowość, pokrycie oraz wszelkie zaobserwowane przyczyny awarii. **Środowisko uruchomieniowe** wyświetla razem aplikacje i infrastrukturę. **Wydania i historia** ładuje po otwarciu dowody uruchomienia oraz zapisane wyniki. **Konfiguracja** pokazuje deklarację oraz politykę infrastruktury. Dla operatora z uprawnieniem do wprowadzania zmian ta zakładka nosi nazwę **Konfiguracja i akcje**. Uruchamianie, wdrażanie i zatrzymywanie korzystają ze standardowych ścieżek przeglądu i autoryzacji.

Stos z potwierdzonym, podpisanym zatrzymaniem udostępnia operatorom akcję **Wznów zainstalowane aplikacje**. Strona szczegółów prezentuje potwierdzenie dla każdego celu, zatwierdzone aplikacje oraz przyczynę awarii. Po częściowym odzyskaniu lub przy starszym potwierdzeniu opcja **Przejrzyj nowe zatrzymanie…** otwiera inwentarz do ponownego przeglądu. Zobacz [Wznawianie zainstalowanych aplikacji](./projects.md#resume-installed-applications).

Przycisk **Diagnozuj** na karcie stosu lub jego stronie szczegółów otwiera raport gotowości na żądanie. Jest on niezależny od uruchamiania: nigdy nie aprowizuje usług, nie startuje aplikacji, nie wykonuje poleceń kontroli kondycji kontenerów ani nie nakłada migracji. Wskaźnik postępu pojawia się natychmiast; wyniki zawierają czas obserwacji, poszczególne uzasadnienia oraz kolejne zalecane działania. Opcja **Wymaga uwagi** ukrywa zweryfikowane kontrole. Nieudane odświeżenie zachowuje poprzedni raport i oznacza go jako nieaktualny.

Raport rozróżnia statusy **Zweryfikowano**, **Planowana zmiana**, **Zablokowano** oraz **Niezweryfikowano**. Brakujący kontener PostgreSQL może być planowanym utworzeniem; nazwa zajęta przez inny stos lub zajęty port stanowią blokadę. Brakujące obrazy wymagają pobrania; brakujące wolumeny nazwane wystartują jako puste. Brakujące montowania typu bind blokują uruchomienie zamiast być traktowane jako zdatny do użycia pusty katalog konfiguracyjny.

Diagnoza tylko do odczytu korzysta z zapisanych deklaracji bootstrapu oraz bieżącej statycznej konfiguracji aplikacji. Brakujące lub zmienione deklaracje pozostają niezweryfikowane. Administratorzy mogą użyć akcji **Odśwież deklaracje…**, która jawnie importuje zaufany kod projektu w izolowanych procesach, a następnie powtórzyć diagnozę. Jest to uprawnienie niezależne od uprawnienia do przeglądania raportu.

Pierwsza implementacja sprawdza lokalne wymagania wstępne Dockera. W przypadku stosów zdalnych waliduje konfigurację i rozmieszczenie, ale jawnie pozostawia wymagania wstępne hosta docelowego jako niezweryfikowane; nigdy nie używa Dockera z tej stacji roboczej jako dowodu dla węzła zdalnego. Aby uzyskać uzupełniające dane o RPC i usługach hosta, użyj diagnostyki w sekcji Węzły oraz polecenia `omnitron infra inspect project/stack`. Poświadczenia bazy danych, schemat, migracje i pomyślne uruchomienie aplikacji pozostają poza zakresem tego sprawdzenia.

Wskaźniki stosów i aplikacji oznaczają odpowiednio **uruchomione / skonfigurowane** oraz **wdrożenia online / skonfigurowane**. Projekt z jednym uruchomionym stosem zdalnym i jednym zatrzymanym stosem lokalnym wyświetla `1/2 stacks`, a sześć aplikacji zadeklarowanych w obu stosach daje `6/12 apps`. Wybranie wyłącznie stosu lokalnego daje `0/1` i `0/6`. Stopka oraz dashboard odczytują stosy i aplikacje z tej samej odpowiedzi inwentarza; spóźnione odpowiedzi nie mogą nadpisać liczników innej przestrzeni roboczej. Nieudane obserwacje zachowują swoje wartości ze znacznikiem nieaktualności. Menu przestrzeni roboczej pokazuje całkowitą liczbę skonfigurowanych stosów dla nieaktywnych projektów, zamiast prezentować niezaobserwowany status jako bieżący.

Karta wydania lokalnego stosu oznacza swój trwały wybór etykietą **Wybrane**. Otwórz **Wdróż wydanie…**, aby sprawdzić wydanie. **Przygotuj wydanie** weryfikuje jego pliki przed oknem serwisowym. Jeśli deklaracje kandydata są nieobecne lub nieaktualne, administrator może wybrać **Zaktualizuj deklaracje…** dla tego wydania i stosu. Okno dialogowe ponownie sprawdza dopuszczenie po przechwyceniu. **Sprawdź stos** otwiera cel, gdy jego bieżące procesy muszą zostać zatrzymane.
Po potwierdzonym zatrzymaniu przycisk **Wdróż** uruchamia wybrany kod. Opcja **Użyj drzewa roboczego…** pojawia się na zatrzymanych stosach lokalnych, które dopuszczają uruchamianie ze źródeł. Uruchamia ona stos z przypisanego mu katalogu i zmienia wybór dla kolejnych restartów.

W oknie **Przejrzyj zatrzymanie…** włącz opcję **Zachowaj infrastrukturę**, aby zatrzymać tylko aplikacje. Przycisk potwierdzenia zmienia się na **Zatrzymaj aplikacje**, a inwentarz oznacza zachowane zasoby etykietą **Zachowane kontenery**. Gdy ta opcja jest wyłączona, **Zatrzymaj stos** usuwa wymienione **Kontenery do usunięcia** po zakończeniu pracy aplikacji. Przełączenie trybu odrzuca poprzedni przegląd i pobiera nowy skrót; potwierdzenie pozostaje nieaktywne, dopóki zastępczy przegląd się ładuje, jest niekompletny lub nie jest obsługiwany przez kontroler. Użytkownik z rolą przeglądającego może obejrzeć ten sam inwentarz, ale nie może wykonać żadnego z zatrzymań. Zachowane kontenery pozostają widoczne w diagnostyce środowiska uruchomieniowego nawet wtedy, gdy status aplikacji to **Zatrzymana**. Żaden z trybów nie czyści wybranego wydania, a oba wyłączają automatyczne wznawianie aplikacji do czasu jawnego uruchomienia.

Wybrany identyfikator oznacza intencję uruchomienia. Bieżący stan zdrowia aplikacji oraz wszelkie dowody wydania od właściciela opisują faktyczne wykonanie. Sam zapis transferu ani sam wybrany identyfikator nie dowodzą, że każdy działający proces załadował to wydanie. Zobacz [Przypinanie lokalnego stosu](./releases.md#pin-a-local-stack), aby poznać polecenia CLI oraz granice odzyskiwania danych.

### Logi {#logs}

Globalna przeglądarka obejmuje lokalne i replikowane logi aplikacji. Wybierz jeden dokładny uchwyt aplikacji oraz opcjonalnie węzeł zdalny z wykazu. Domyślnym widokiem pozostaje log demona; wybranie **Wszystkie aplikacje** usuwa ten filtr aplikacji.

Ścieżka **Węzły → Diagnostyka → Działające na tym węźle → Logi** przenosi zarówno aplikację, jak i węzeł z wykazu do adresu `/logs?app=…&node=…`. Działa to również dla aplikacji, których projekt produkcyjny nie jest zapisany na maszynie lokalnej. Ta sama diagnostyka pokazuje werdykt kondycji każdej aplikacji oraz poszczególne kontrole niezależnie od statusu procesu: działający proces online nadal może mieć niezdrową kolejkę poczty.

Diagnostyka raportuje transport RPC, uwierzytelnianie, świeżość sygnału heartbeat oraz czasy ponowień oddzielnie od zaległości replikacji i potwierdzeń. Błędy odczytu zachowują swoją przyczynę, zamiast wyglądać jak pusta kolejka lub niesprawdzony węzeł. Historyczne naprawy wyświetlają osobne liczniki zweryfikowanych i przywróconych wpisów; nieczytelny dziennik uzgadniania pozostaje ostrzeżeniem. Ta sama interpretacja jest dostępna przez `omnitron node check <id>`; zobacz [diagnostyka operacyjna](./diagnostics.md#rpc-connection-and-replication).

Diagnostyka oddziela kanał replikacji od opcjonalnego przekaźnika telemetrii. Każdy zaktualizowany węzeł udostępnia swoją obserwację przekaźnika: kontroler może raportować lokalny agregator bazy danych; worker jawnie raportuje **nie dotyczy** i wskazuje na trwałą replikację. Brakujący punkt końcowy na starszym backendzie pozostaje oznaczony jako **niedostępny**, podobnie jak błędy uwierzytelniania i łączności. CLI oraz Console interpretują ten sam kontrakt; brak danych nigdy nie staje się zmyślonym odczytem poprawnego stanu ani zerowych strat.

Tryb na żywo odpytuje `OmnitronLogs.streamLogs`; zakresy czasu i starsze strony korzystają z `queryLogs`. Oba tryby stosują te same filtry węzła, aplikacji, poziomu oraz etykiet. Wyszukiwanie aplikacji, węzła i treści komunikatu pozostaje widoczne. **Filtry** rozwijają etykiety, poziomy, zakresy czasu oraz polecenie CLI do skopiowania; licznik pokazuje aktywne zaawansowane grupy filtrów nawet po zwinięciu panelu. Zwinięcie tego panelu nie resetuje zapytania. Na wąskich ekranach komunikaty zajmują osobną linię i rozwijają się za pomocą Enter, Spacji lub kursora, dotyczy to również wpisów bez ustrukturyzowanych metadanych. Kolory tekstu i poziomów ważności podążają za aktywnym motywem jasnym lub ciemnym.
Wyszukiwanie dopasowuje dosłowny tekst komunikatu w zapisanych rekordach. Filtr poziomu dopasowuje dokładnie każdy wybrany poziom w widokach na żywo i historycznych. Wybierz `unknown`, aby znaleźć komunikaty, których źródło nie podało rozpoznawalnej ważności. Dla tego samego wyboru na węźle zdalnym użyj `omnitron logs <app> --node <node> --level unknown`. Rangowany filtr CLI, taki jak `--level warn`, uwzględnia również wyższe poziomy ważności. Rozwiń wiersz, aby sprawdzić jego węzeł źródłowy i ustrukturyzowane metadane.

Przycisk kopiowania udostępnia polecenie `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` dla wybranego zakresu aplikacji/węzła. Filtry wyszukiwania, poziomu i czasu nie są uwzględniane w tym bazowym poleceniu; flaga CLI `--grep` jest wyrażeniem regularnym.

### Metryki {#metrics}

Widok **Metryki** wykorzystuje wykresy Prism dla CPU oraz pamięci rezydentnej w oknach 5-minutowym,
15-minutowym i 1-godzinnym. Przedziały to odpowiednio średnie 10-sekundowe, 30-sekundowe
i 1-minutowe. Etykiety czasu używają lokalnej strefy czasowej przeglądarki; wartości w bajtach
korzystają z jednostek binarnych (KiB, MiB, GiB). Zużycie CPU nie jest ograniczone do 100%.

W przestrzeni roboczej systemu karty podsumowują procesy kontrolera. W projekcie zliczają aplikacje w wybranych stosach, korzystając z tego samego wykazu co widok **Aplikacje**. Historia zachowuje tożsamość metryki, aplikacji oraz
węzła raportującego. Aliasy zdalnych stosów są rozwiązywane na podstawie wdrożeń stosów
oraz spisu węzłów; pasująca nazwa aplikacji na innej maszynie nie jest
uwzględniana. Domyślnie wyświetlane są sumy dla aplikacji; linie procesów potomnych są opcjonalne i
nie należy ich sumować z wartościami nadrzędnymi.

- Wybierz element serii wskaźnikiem lub klawiaturą, aby go ukryć lub pokazać.
- **Dane** otwiera przewijaną z klawiatury tabelę z najnowszą wartością, średnią, wartością szczytową, liczbą
  próbek oraz czasem ostatniej próbki. Średnia i wartość szczytowa dotyczą zwróconych przedziałów, a nie surowych
  ekstremów na poziomie zdarzeń.
- Brakujące przedziały przerywają linię wykresu. Puste okno i nieudane zapytanie mają różne
  stany; nieudane odświeżenia zachowują poprzedni wykres z widocznym ostrzeżeniem.
- **Na żywo** steruje odpytywaniem co 10 sekund. Ręczne odświeżanie pozostaje dostępne. Zmiana
  zakresu lub okna jednorazowo wczytuje wybrany widok, nawet gdy tryb Na żywo jest wstrzymany.
- Przetwarzanie logów obejmuje jawnie całego demona. Opcjonalny panel **Magazyn logów** pokazuje
  skumulowane liczniki dla wszystkich projektów, niezależnie od wybranego okna czasowego.
  Skanowanie magazynu uruchamia się automatycznie wyłącznie wtedy, gdy panel jest rozwinięty, najwyżej raz na minutę.

Użyj [Kreatora dashboardów](#dashboard-builder) w dowolnej przestrzeni roboczej, aby komponować panele.
Jego wykresy CPU i pamięci korzystają z tych samych przechowywanych obserwacji co strona **Metryki** projektu.

### Topologia {#topology}

Akcja **Przestrzeń robocza** otwiera [edytor docelowej konfiguracji](./topology.md): wersjonowane szkice,
walidację rozmieszczenia, dowody połączeń oraz zweryfikowaną akceptację. Zaakceptowane konfiguracje docelowe
są oddzielone od konfiguracji wdrożeń i restartów; edytor nie wykonuje migracji
w środowisku uruchomieniowym.

`/topology` to diagram wdrożenia zbudowany na podstawie `OmnitronProject.listStacks`,
`OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`,
`OmnitronDaemon.list` / `status` oraz `OmnitronInfra.listContainers`. Pokazuje on
maszyny, aplikacje, udostępnione usługi i bramkę wybranego stosu.
Krawędzie reprezentują zadeklarowaną własność lub zależności usług, a nie zaobserwowany ruch
sieciowy. Niekompletny odczyt jest oznaczany jawnie.

Graf otwiera się w czytelnej skali (100%, gdy mieści się jedna karta), zamiast
zmniejszać wszystkie wdrożenia do rozmiaru okna. Kompaktowe karty Prism pokazują nazwę,
stan i kluczowe odczyty; listy procesów, identyfikatory obrazów oraz pełna konfiguracja
pozostają w inspektorze. Grafy zależności wykorzystują pasy konsument/dostawca z wyraźnym korytarzem trasowania;
na wąskich ekranach układają się w jedną kolumnę. Grafy bez dowodów zależności
korzystają z kompaktowej siatki. Inspektor Połączenia wyjaśnia dowody stojące za każdym powiązaniem.

Pasek narzędzi zapewnia wyszukiwanie węzłów, widoki grafu i listy, powiększenie, blokadę rozmieszczenia,
tryb pełnoekranowy oraz odświeżanie. **Dopasuj graf** pokazuje wszystkie węzły. Kliknij wartość procentową, aby
wrócić do czytelnej skali. Przeciągnij płótno, aby przesuwać widok, uszczypnij, aby powiększyć lub pomniejszyć, albo przytrzymaj
Ctrl/Command podczas przewijania, aby zmienić skalę. Gdy płótno ma fokus, klawisze strzałek przesuwają widok,
`+` i `-` zmieniają powiększenie, `0` dopasowuje graf, a `1` przywraca czytelny widok.
Minimapa ma margines wokół obszaru widoku i pojawia się, gdy na płótnie jest
wystarczająco dużo miejsca, w tym również przy otwartym inspektorze.

Przeciągnij kartę, aby zmienić jej położenie. Karta z fokusem porusza się za pomocą klawiszy strzałek. Przytrzymaj
Shift, aby przesunąć ją dalej. **Zablokuj pozycje węzłów** zapobiega przypadkowemu przesunięciu.
Rozmieszczenie utrzymuje się między odpytywaniami i przeładowaniami w tej przeglądarce dla wybranego
projektu i stosu. **Rozmieść węzły** czyści zapisane pozycje i przywraca
responsywny układ. Wyszukanie lub wybranie węzła przenosi go w obszar widoku w
czytelnej skali. Przesunięcie karty zmienia wyłącznie jej pozycję na mapie.

Zadeklarowane powiązania używają osobnych portów i omijają karty znajdujące się na ich drodze. Współdzielone
zależności korzystają z oddzielnych ścieżek. Połączenia między kartami w tej samej kolumnie
wykorzystują wolną przestrzeń obok nich. Szerokie płótna umieszczają grupy wdrożeń obok
siebie. Wąskie ekrany prezentują jedną kolumnę. Wybierz węzeł, aby podświetlić jego bezpośrednie powiązania, lub wybierz **Skup na powiązaniach**,
aby je wyizolować. Otwórz **Połączenia**, aby zobaczyć zapisane dowody. Jeśli karta
zasłania trasę, jej relacja pozostaje dostępna na tej liście.

Wybranie węzła otwiera inspektor obok grafu w szerokich oknach oraz modalny
arkusz na wąskich ekranach. Karty Prism udostępniają dostępne widoki przeglądu, połączeń, konfiguracji, metryk
oraz logów. Historia CPU/pamięci dla lokalnych aplikacji pochodzi z usługi metryk, a nie
z próbek wygenerowanych w chwili otwarcia panelu. Odczyty aktualizują się wraz z odpytywaniem; zmiana
zakresu czyści poprzedni wybór. Nieznana pojemność hosta nie jest renderowana jako wskaźnik.
Lokalne elementy sterowania cyklem życia podlegają uprawnieniom konsoli; zdalne aplikacje pozostają
zarządzane przez stos, do którego należą.

### Kontenery {#containers}

`/containers` w przestrzeni roboczej Omnitron pokazuje wykaz Dockera tego
kontrolera, w tym kontenery warstwy sterowania oraz nieprzypisane. W projekcie
widok **Wszystkie stosy** pokazuje lokalne kontenery należące do tego projektu oraz odnośniki do jego
zdalnych stosów. Wybór lokalnego stosu ogranicza tabelę do przypisanych mu
etykiet własności. **Suma lokalna** zlicza wiersze w tym zakresie.

Wybranie stosu zdalnego lub klastrowego pokazuje infrastrukturę tylko do odczytu pogrupowaną według
węzła, z tymi samymi obserwacjami co na stronie szczegółów stosu. Każdy dostępny wiersz
pokazuje usługę oraz kontener wraz ze zgłoszonymi portami, cyklem życia, stanem zdrowia i
konfiguracją. Węzeł może zgłosić pusty wykaz. Niedostępny wykaz pokazuje swój
zakres pokrycia oraz ewentualny zgłoszony powód. Rozwiń **Skonfigurowane usługi**, aby sprawdzić
deklaracje, których stan działania nie został jeszcze zaobserwowany.

Bezpośrednie wejście wczytuje brakujące lokalizacje stosów za pośrednictwem współdzielonego magazynu projektu.
Nieznane lokalizacje pokazują stan ładowania; nieudane odczyty wyjaśniają przyczynę błędu i oferują
ponowienie próby. Strona nigdy nie traktuje niedostępnych metadanych stosu jako dowodu na to, że nie istnieją żadne zdalne
stosy. Pasek stanu odpowiada za ciągłe odświeżanie, a współbieżni odbiorcy współdzielą
jedno żądanie.

Wykaz prezentuje zaobserwowany status, obraz, kondycję, opublikowane porty oraz zakres.
Wartość **Brak raportu** nie potwierdza prawidłowej kondycji. Logi można przeglądać bezpośrednio z poziomu wiersza. Uruchamianie, zatrzymywanie,
usuwanie oraz wczytywanie logów pokazują postęp na danym kontenerze i zapobiegają
równoległym zduplikowanym akcjom. Po żądaniu zmiany cyklu życia konsola odświeża
zaobserwowany wykaz przed odblokowaniem kolejnej akcji. Przekroczenie limitu czasu lub rozłączenie RPC
oznacza brak potwierdzenia: operacja mogła już zostać zakończona.
Konsola sygnalizuje tę niepewność i nigdy nie ponawia mutacji automatycznie. Jeśli
odświeżenie również się nie powiedzie, tabela zachowuje ostatni wykaz wraz z osobnym błędem
odczytu; sprawdź bieżący stan przed ponowieniem próby. Inne błędy zachowują swój
zgłoszony powód. Akcje cyklu życia nadal podlegają rolom i własności. Wskaźnik **Tylko do odczytu**
wyjaśnia ograniczenia klastra lub platformy; ustaw na nim fokus, aby poznać przyczynę.

### Wdrożenia {#deployments}

Otwórz **Wdrożenia** w przestrzeni roboczej systemu, aby zobaczyć transfery i zapisane uruchomienia we wszystkich projektach. Wybierz projekt lub stos, aby zawęzić tabelę. Zapisany stos ze znanym właścicielem prowadzi do stosu tego projektu. Otwórz **Stosy**, aby sprawdzić jego bieżący stan, **Wydania**, aby wybrać kompilację, lub **Audyt**, aby zobaczyć pełną historię zdarzeń.

Domyślna tabela pokazuje ostatnie zapisane uruchomienie dla każdego stosu, w tym jego
źródło, aktora oraz wydanie, jeśli zostało odnotowane. Nie potwierdza to, co działa obecnie.
Osobna tabela starszych aplikacji zachowuje wcześniejsze wpisy, których żądane etykiety
wersji i statusy powodzenia nie stanowiły potwierdzenia wdrożenia artefaktu. Jej dawna
ścieżka mutacji jest wyłączona zarówno w RPC, jak i w konsoli; użyj przepływu
wydań/stosów do wdrażania lub powrotu do poprzedniego wydania.

Obserwacje transferów podążają za wybranym projektem i stosem, w tym za importowanymi
konfiguracjami. Każdy wiersz pokazuje węzeł, aplikację, ostatnią fazę oraz komunikat diagnostyczny.
**Szczegóły transferu** udostępniają identyfikator operacji, czas obserwacji oraz ewentualny identyfikator
wydania. Nieaktualna lub przerwana obserwacja sygnalizuje, że status ukończenia jest nieznany.
Starsze kontrolery mogą zwracać nieprzypisane obserwacje, które mają osobną
rozwijaną listę. Strona pobiera wyłącznie widoki dozwolone dla bieżącego użytkownika.
CLI udostępnia te same obserwacje za pomocą `omnitron stack progress`.

### Alerty {#alerts}

Otwórz **Alerty** w nawigacji globalnej, aby przeglądać alerty we wszystkich przestrzeniach roboczych.
Gdy pasek stanu pokazuje liczbę aktywnych wyzwoleń, kliknij ją, aby przejść bezpośrednio do **Aktywne
alerty** pod adresem `/alerts#firing`. Działa to również z poziomu przestrzeni roboczej projektu. Odnośnik
na pasku stanu wymaga uprawnień do odczytu podsumowania alertów, aktywnych alertów
oraz reguł.

Powiadomienia systemowe i dźwiękowe korzystają z uprawnienia do odczytu aktywnych alertów. Pierwszy
udany odczyt zapisuje alerty, które są już aktywne. Kolejne alerty o ważności co najmniej równej
poziomowi wybranemu w **Ustawieniach** mogą wysyłać powiadomienia z dowolnej strony, w tym z
karty działającej w tle. Odebranie dostępu lub wylogowanie odrzuca oczekujące odczyty. Nowo
autoryzowana sesja rozpoczyna się z własną listą aktywnych alertów.

Lista aktywnych alertów pokazuje do 100 najnowszych aktywnych alertów wraz z ich
ważnością, komunikatem oraz czasem wyzwolenia. Potwierdzony alert pozostaje na liście
do momentu ustąpienia. Jeśli alerty wygasną przed otwarciem odnośnika, sekcja
wskaże brak aktywnych alertów. Potwierdzenie alertu oraz edycja jego
reguły wymagają odpowiednich uprawnień.

### Potoki {#pipelines}

Otwórz **Potoki**, aby edytować definicje, oraz **Uruchomienia**, aby sprawdzić kroki zapisanego uruchomienia. Od wersji 0.4.13 wybrana przestrzeń robocza filtruje definicje według ich bieżących celów, a uruchomienia według celów zapisanych przy przyjęciu. Definicja z celami w kilku stosach pojawia się w każdej pasującej przestrzeni roboczej. Starsze potwierdzenie zawierające jedynie projekt pojawia się w sekcji **Wszystkie stosy** dla tego projektu. W przerwanym uruchomieniu użyj **Sprawdź zdalne potwierdzenia**, aby zweryfikować cel, lub **Kontynuuj pozostałe kroki**, aby wznowić zweryfikowane prace.

### Ślady {#traces}

`/traces` — przeglądarka rozproszonych śladów. Lista śladów z filtrami,
wykres kaskadowy pojedynczego śladu, widok mapy usług. Obsługiwana przez
`OmnitronTraces`.

### Węzły {#nodes}

`/nodes` — wykaz węzłów floty. Dla każdego węzła:
- Status, nazwa hosta, znacznik czasu ostatniej aktywności.
- Pasek czasu działania (90 dni z zielonymi/żółtymi/czerwonymi segmentami — obsługiwany przez
  `getUptimeBar`).
- Czas ostatniego zapisanego testu kondycji odświeża się wraz ze statusem węzła, niezależnie od wolniejszej agregacji historycznej. Niedostępny odczyt historii zachowuje ostatnie dane i wyświetla ostrzeżenie.
- Test łączności SSH.
- Akcje dla węzła: opróżnianie, usuwanie, edycja.
- **Diagnostyka** raportuje uczestnictwo w klastrze oraz operacje odbiorcy ogłaszane przez dany backend. Brakujące dane o uczestnictwie ze starszego demona są pokazywane jako nieznane.

W sekcji **Węzły → Zarządzane aktualizacje backendu** administrator wybiera kompilację oraz
kolejność serwerów. **Przygotuj z katalogu kontrolera** dystrybuuje pasujące zapieczętowane środowisko uruchomieniowe
na każdy serwer. Przygotowanie natychmiast zwraca odnośnik i pokazuje postęp
kwalifikacji. Sprawdź kandydata, właściciela oraz cel wycofania dla każdego serwera przed wybraniem
**Zastosuj zweryfikowany plan**. Przeglądający mogą ponownie otworzyć potwierdzenie, aby zobaczyć, co zostało ukończone i
gdzie wykonanie się zatrzymało. Zobacz [przekazanie floty](./backend-handoff.md#upgrade-a-fleet-of-managed-backends),
aby poznać szczegóły przygotowania artefaktów, poleceń CLI oraz odzyskiwania.

### Projekty {#projects}

`/projects` — lista projektów w rejestrze. Dodawanie, skanowanie i usuwanie
projektów. Przełącznik w nagłówku wyświetla te projekty.

### System {#system}

Otwórz `/system`, aby sprawdzić hosta, na którym działa demon. **Host** wybiera połączonego demona lub węzeł sieci mesh z rejestru, jeśli Twoja rola zezwala na zdalne odczyty. Wybrany węzeł oraz karta szczegółów znajdują się w adresie URL. Każdy odczyt identyfikuje raportującego hosta, czas zebrania danych oraz czas trwania. Tryb **Live** odpytuje co pięć sekund, gdy karta jest widoczna. Wstrzymaj go, aby porównać wartości, lub użyj **Refresh system snapshot**, aby wykonać pojedynczy odczyt.

W Omnitron 0.4.15 **Inspect storage** otwiera odczyty sprzętowe, gdy wybrany host zgłasza usterkę. Na karcie **Storage** stan sprzętu oraz pojemność systemu plików pozostają widoczne niezależnie od siebie. Możesz zobaczyć, ilu członków lustra (mirror) jest zsynchronizowanych, nawet gdy system plików ma dużo wolnego miejsca. Zobacz [Diagnozowanie zdegradowanego lustra](diagnostics.md#host-storage-health).

Kontroler prosi wybrany węzeł o jego własną migawkę za pośrednictwem uwierzytelnionej sieci mesh. Obie strony muszą obsługiwać ten odczyt. Jeśli starszy węzeł odrzuci poświadczenie sieci mesh, strona wskaże nazwę węzła oraz uprawnienie do sprawdzenia. Rola `viewer` może wybrać węzeł. Poświadczenie węzła może odpowiadać wyłącznie za własnego hosta.

Obciążenie CPU, zadeklarowana pamięć, najbardziej zapełniony punkt montowania oraz przepustowość sieci tworzą zwięzłe podsumowanie. **Overview** zawiera czas działania hosta i demona, pamięć procesu, zgłoszoną wersję kompilacji oraz rozwijane obciążenie poszczególnych rdzeni. **Storage** wypisuje wszystkie zgłoszone punkty montowania według stopnia wykorzystania wraz z dostępnymi bajtami. **Network** wypisuje zgłoszone interfejsy zewnętrzne z obiema rodzinami adresów IP oraz prędkością łącza. Na zaktualizowanych węzłach (peers) przepływność agreguje aktywne interfejsy zewnętrzne po uzyskaniu próbek. Starsze węzły raportują swój pierwotny zakres próbkowania sieci.

Częściowa migawka wymienia każdy brakujący kolektor oraz jego przyczynę. Niedostępny węzeł zachowuje własną ostatnią obserwację wraz z ostrzeżeniem. Przełączenie hosta czyści poprzedni odczyt. Migawka starsza niż 15 sekund jest oznaczana jako nieaktualna (stale). Zdalny zegar wyprzedzający czas lokalny o więcej niż 15 sekund jest raportowany osobno. CLI oraz agenci mogą uzyskać tę samą migawkę za pomocą `omnitron --json system --node <id>`.

### Kreator dashboardów {#dashboard-builder}

Otwórz `/dashboard-builder`, wybierz dashboard, a następnie kliknij **Edit layout**. **Add panel** pozwala wybrać liczbę aplikacji i sumy zasobów, zachowaną historię CPU lub pamięci, awarie i restarty, środowisko uruchomieniowe kontrolera lub aktywne alerty. Ustaw tytuł, szerokość oraz opcjonalną dokładną nazwę aplikacji. Panel aplikacji podąża za wybranym projektem i stosem. Panele kontrolera jawnie określają swój zakres.

Użyj opcji panelu, aby go edytować, przesunąć wcześniej lub później albo usunąć. Akcje te działają z klawiatury. Karty układają się w jedną kolumnę na wąskich ekranach. Akcja **Data** na wykresie otwiera dokładne obserwacje stojące za wykresem. Wykresy historyczne wykorzystują zachowane próbki z ich oryginalnymi znacznikami czasu. Brakujące próbki pozostawiają luki. Niedostępne źródło lub brakujące uprawnienie pojawia się na danym panelu. Nieudane żądanie alertów nie może zostać zamienione na zerową liczbę.

Gdy tryb **Live** jest wstrzymany, wybranie innego źródła danych lub okna historii powoduje jednorazowy odczyt. **Refresh** żąda kolejnej obserwacji.

**Dashboard options → Settings** zmienia nazwę, interwał odświeżania oraz okno historii. **New dashboard** tworzy pustą tablicę. **Duplicate** tworzy niezależny układ. **Export layout** i **Import layout** przenoszą wersjonowany plik JSON między przeglądarkami. Import weryfikuje układ i tworzy osobny dashboard. Zmiany układu są zapisywane w tej przeglądarce. Jeśli pamięć przeglądarki odmówi zapisu, wyeksportuj układ sesji przed zamknięciem. Dokument zawiera definicje paneli i filtry. Pomiary i uprawnienia pochodzą z docelowej instancji Console.

### Ustawienia {#settings}

`/settings` — bieżące konto, zmiana hasła, preferencje
systemowe.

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
`omnitron_token` (za pośrednictwem `SessionTokenStorage` z Prism). Wylogowanie
go czyści i wywołuje `OmnitronAuth.signOut({ sessionId })`. Metody
`signIn`, `validateToken`, `validateSession`, `refreshSession` i `signOut` deklarują anonimowy dostęp transportowy. Identyfikatory sesji pozostają poświadczeniami na okaziciela (bearer credentials); uwierzytelnione wylogowanie dodatkowo sprawdza własność.

## RBAC w interfejsie użytkownika {#rbac-in-the-ui}

Aplikacja webowa korzysta z trzech ról ludzkich demona (`viewer`, `operator`, `admin`) poprzez `OmnitronAccess.describe()`. Odpowiedź jest budowana na podstawie aktywnych dekoratorów RPC i reguł autoryzacji. W przeglądarce nie utrzymuje się żadnej niezależnej macierzy ról.

| Obszar | Zachowanie |
| --- | --- |
| Nawigacja i chronione strony | Wyświetlane tylko wtedy, gdy przyznano powiązaną metodę odczytu |
| Kontrolki mutacji i okna dialogowe | Ukrywane, gdy brakuje odpowiedniego uprawnienia RPC |
| Access | Wyświetla uprawnienia metod bieżącego konta; kontrolki kont administratora wymagają własnych uprawnień |
| Przestrzeń robocza SSH | Tylko dla administratora, z weryfikacją aktywnej sesji i własności przy każdej operacji |
| Settings | Preferencje bieżącego konta/sesji oraz zmiana hasła |

`useAccess()` i `Can` wykorzystują typowane uprawnienia `service.method`; `AccessBoundary` używa punktu wejścia uwierzytelniania guard-only z Prism. Brak weryfikacji lub nieudana weryfikacja nie przyznaje żadnych uprawnień. Demon niezależnie egzekwuje każde żądanie. Zobacz [Dostęp do Console](./access.md), aby poznać ograniczenia i punkty rozszerzeń.

## Przepływ zdarzeń w czasie rzeczywistym {#real-time-event-flow}

Aplikacja webowa używa `OmnitronEvents` do aktualizacji na żywo:

```mermaid
sequenceDiagram
  participant W as Webapp
  participant E as OmnitronEvents
  participant D as Daemon internals

  W->>E: subscribe({ channels: ['app.status', 'metric.tick', 'alert.fired'] })
  E-->>W: subscriberId
  loop while connected
    D->>E: pushEvent('app.status', { name: 'api', status: 'online' })
    E-->>W: push to socket
    W->>W: update the zustand realtime store
  end
  Note over W: last consumer unmounts or sign-out
  W->>E: unsubscribe(subscriberId)
```

Console używa dwóch transportów dla jednego API Netron. Typowane wywołania, takie jak `OmnitronLogs.queryLogs` i `OmnitronNodes.getKernelRollout`, korzystają z transportu HTTP pod `/netron/`. Zdarzenia push korzystają z transportu WebSocket pod `/ws`. Przeglądarka uwierzytelnia swojego peera Netron i subskrybuje zdarzenia poprzez `OmnitronEvents`.

Aplikacja webowa subskrybuje za pośrednictwem pojedynczego klienta `DaemonWsClient`
(`src/netron/ws-client.ts`), który zasila współdzielony magazyn danych w czasie rzeczywistym.
Pasek stanu utrzymuje subskrypcję w całej uwierzytelnionej sesji Console,
w tym przy bezpośrednim wejściu do Access, Files lub Terminal. Subskrypcje stron dzielą
to samo połączenie; opuszczenie strony nie rozłącza paska stanu.

**Live** oznacza, że zarówno uwierzytelnienie, jak i subskrypcja zdarzeń zakończyły się powodzeniem.
**Polling** oznacza, że push jest niedostępny, a aktualizacje zapewnia ograniczone odpytywanie (polling).
Zwolnienie ostatniego konsumenta natychmiast resetuje stan połączenia; poprzednio
połączona strona nie może pozostawić po sobie nieaktualnego wskaźnika Live. Wylogowanie i unieważnione
sesje zamykają swoje subskrypcje. Zasady te dotyczą każdej autoryzowanej roli.

## Tryby budowania / uruchamiania {#build--run-modes}

### Tryb deweloperski {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klient RPC używa względnego `baseUrl`, więc serwer deweloperski Vite
pośredniczy dla niego w ruchu do demona (zobacz `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP demona) oraz `/ws` → transport WebSocket
Netron demona na `:9802`. Demon musi już działać (`omnitron up`).

Serwer deweloperski celowo działa na porcie `9810`, poza zakresem `9800`–`9803`.
Wcześniej żądał portu `9802` — portu WebSocket demona — przez co nie mógł
się uruchomić, gdy działał demon, z którym ma się komunikować,
a jego własne proxy `/ws` wskazywało z powrotem na siebie samego. Zaloguj się tym samym kontem, którego używasz w
kompilacji produkcyjnej — migracja `001_initial_schema` przy pierwszym uruchomieniu demona tworzy jednego
użytkownika `admin` z hasłem `admin`, a hasło to
musi zostać zmienione w Settings → Security przed wystawieniem na zewnątrz. Uruchomienie Console cofa się do interfejsu loopback, dopóki to domyślne hasło jest używane. Węzeł główny (master) odmawia publikacji w publicznym rejestrze TCP/HTTP/WebSocket, dopóki weryfikacja poświadczeń nie potwierdzi, że domyślne poświadczenie nie jest już akceptowane; niedostępna weryfikacja również blokuje publikację.

### Kompilacja produkcyjna {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Skompilowany pakiet trafia do `webapp/dist/`. **Nie** jest on serwowany
bezpośrednio przez demona — polecenie `omnitron webapp start` uruchamia
kontener `omnitron-nginx`, który montuje `dist/`, serwuje go na porcie
`:9800` i przekierowuje odwrotnym proxy `/netron/*` do nasłuchiwacza HTTP demona
(`:9801`) oraz `/ws` do jego transportu WebSocket (`:9802`).

Działający kontener nginx może odczytywać ten katalog bezpośrednio. Do walidacji,
gdy Console obsługuje ruch, użyj [izolowanej kompilacji](#publishing-console-updates)
z głównego katalogu repozytorium Omni. Katalog wyjściowy musi być nowy.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktywuj backend i frontend razem, gdy zmiana dodaje usługi RPC.
`OmnitronAccess` i `OmnitronTerminal` są aktywowane podczas uruchamiania węzła głównego (master);
samo kopiowanie zasobów przeglądarki nie może ich włączyć. Zaplanuj restart demona wokół
nadzorowanych obciążeń, zweryfikuj nowe usługi przez CLI, a następnie przełącz
serwowane zasoby. Zachowaj poprzedni frontend na potrzeby wycofania zmian (rollback).

Przed restartem zapisz status każdej aplikacji oraz stan procesów potomnych,
a nie tylko zagregowaną liczbę procesów online. Sprawdź, czy natywne pliki wykonywalne nadal istnieją,
czy zainstalowany graf zależności wskazuje właściwą instancję Titan oraz
czy niezmienne testy środowiska uruchomieniowego przechodzą pomyślnie. Długo działające procesy mogą pozostać zdrowe
nawet po tym, jak ich zależności na dysku staną się niekompatybilne ze świeżym uruchomieniem.

Zachowaj poprzedni backend, frontend, konfigurację, spójną migawkę
bazy danych, pliki blokad (lockfiles) oraz rzeczywiste artefakty zależności. Sama rewizja kodu źródłowego ani
manifest skrótów nie odtworzą niezarchiwizowanego środowiska uruchomieniowego powiązanego dewelopersko.
Nie podmieniaj starego skrótu integralności eksperymentu, aby dopuścić nowe zależności;
utwórz odrębną kontynuację i zachowaj jej poprzednie wyniki.

Po aktywacji zweryfikuj efektywne uprawnienia za pomocą `omnitron access show`,
porównaj każdy uprzednio działający proces ze stanem bazowym i sprawdź kondycję aplikacji
oprócz samego statusu procesu. Przetestuj widoki `admin`, `operator` i `viewer`,
unieważnianie sesji oraz niezależnie zweryfikowane połączenie SSH. Sprawdź, czy
zmiany zaufania i zdarzenia cyklu życia terminala pojawiają się w Audit. Usuń tymczasowe
konta testowe i zamknij testowe powłoki po zakończeniu weryfikacji.

### Otwieranie aplikacji webowej {#open-the-webapp}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron webapp build` | Kompiluje pakiet (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Uruchamia kontener `omnitron-nginx` serwujący pliki statyczne + bramę (`-f`/`--force` odtwarza go) |
| `omnitron webapp stop` | Zatrzymuje i usuwa kontener nginx |
| `omnitron webapp status` | Informuje, czy kontener konsoli działa / jest zdrowy |
| `omnitron webapp open` | Otwiera działającą aplikację webową w przeglądarce systemowej (najpierw ją uruchamia, jeśli jest zatrzymana) |

Wszystkie polecenia cyklu życia Console obsługują `--json`, zwracając jeden ustrukturyzowany wynik
bez opisowych komunikatów postępu. Nieudana akcja następcza po udanym uruchomieniu jest raportowana jako
`outcome: "applied"`, zamiast sugerować, że Console została ponownie zatrzymana.
Użyj `omnitron --json webapp status`, aby sprawdzić obserwowany stan kontenera;
zobacz [Wyjście CLI i wyniki cyklu życia](./cli.md#webapp-console-ui).

## Przełącznik projektów {#project-switcher}

Nagłówek pokazuje przestrzeń roboczą określoną przez bieżący adres URL. Użyj menu przestrzeni roboczej, aby powrócić do projektu. Otwarcie odnośnika do innego projektu przenosi Cię do właściciela zasobu, nawet w nowej karcie. Przycisk Wstecz w przeglądarce wraca do poprzedniego adresu i jego filtra stosu.

## Puste i niedostępne dane {#empty--error-states}

Zakończona inwentaryzacja z zerową liczbą wpisów wyświetla stan pusty. Błąd początkowego odczytu
wyświetla swój komunikat błędu oraz akcję ponownej próby. Gdy odświeżenie nie powiedzie się po
wcześniejszym sukcesie, strony zachowujące ostatnią obserwację oznaczają ją jako nieaktualną.
Odmowa dostępu czyści chronione odczyty w danym widoku. Spóźniona odpowiedź
z poprzedniego widoku nie może go ponownie wypełnić. Sprawdź bieżącą przestrzeń roboczą
i uprawnienia przed ponowną próbą.

## Charakterystyka wydajności {#performance-characteristics}

- **Dzielenie kodu (code-splitting)** — każda strona jest ładowana z `React.lazy`.
- **HMR** — Vite + SWC; natychmiastowe w trybie deweloperskim.
- **Odpytywanie + push** — strony cyklicznie odpytują demona, a
  współdzielony magazyn `zustand` czasu rzeczywistego aplikuje zdarzenia push; brak
  warstwy pamięci podręcznej TanStack/React Query.
- **WebSocket** dla subskrybentów `OmnitronEvents` — jedno
  gniazdo `DaemonWsClient` na kartę.

## Dodawanie nowej strony {#adding-a-new-page}

1. Umieść stronę w katalogu `src/pages/` i dodaj jej leniwie ładowaną trasę w pliku `src/routes/index.tsx`.
2. Zadeklaruj zakres systemowy lub projektowy strony, wymagane uprawnienia RPC oraz obsługę filtrowania stosów w pliku `src/routes/navigation.tsx`. Pasek boczny, paleta poleceń i strażnik tras odczytują tę samą definicję. Do budowania odnośników do zasobów używaj współdzielonego kreatora adresów URL przestrzeni roboczej.
3. Odczytuj dane za pośrednictwem typowanej usługi Netron w `src/netron/client.ts`. Korzystaj ze współdzielonego inwentarza dla danych projektu oraz z `usePolledResource` dla odczytów odświeżanych niezależnie.
4. Przetestuj bezpośrednie wejście na stronę, przełączanie przestrzeni roboczych oraz działanie dla roli o najmniejszych uprawnieniach, która może z niej korzystać.

## Antywzorce {#anti-patterns}

- **Przechowywanie sekretów w `localStorage`.** Używaj tam wyłącznie tokenu uwierzytelniającego;
  właściwym miejscem na faktyczne sekrety jest `OmnitronSecrets` po stronie demona.
- **Odpytywanie zamiast subskrybowania.** Jeśli `OmnitronEvents`
  już emituje daną zmianę, skorzystaj z niego — oszczędza to demonowi wielu
  wywołań RPC.
- **Omijanie `AuthGuard`.** Każda chroniona trasa powinna znajdować się
  wewnątrz komponentu opakowującego `<AuthGuard>`; doraźne sprawdzenia uwierzytelniania na poszczególnych stronach
  z czasem się rozjeżdżają.
- **Bezpośrednie wywoływanie demona przez `fetch`.** Używaj typowanych
  obiektów proxy usług z pliku `src/netron/client.ts` — przekazują one
  token typu bearer i zapewniają pełne typowanie end-to-end na podstawie DTO demona.

## Administracja SSH i rolami {#ssh-and-role-administration}

[Przestrzeń robocza SSH](./terminal.md) zapewnia niezależne karty terminala, widok podzielony, wyszukiwanie, podgląd wklejanej zawartości oraz współdzielony cykl życia CLI i backendu za pośrednictwem Xec. Ładuje się leniwie i po pierwszym użyciu pozostaje zamontowana podczas nawigacji.

[Dostęp](./access.md) prezentuje politykę uruchomionego demona każdej roli przypisanej człowiekowi. Administratorzy mogą tworzyć konta, zmieniać role i unieważniać sesje. Zmiany kont oraz odpowiadające im wpisy audytu są zatwierdzane atomowo razem; zapytania o katalog kont nigdy nie zwracają skrótów haseł ani sekretów drugiego składnika.

## Kompaktowa nawigacja i przewijanie {#compact-navigation-and-scrolling}

Strony konsoli używają pojedynczej ścieżki okruszków do wskazywania lokalizacji i nawigacji. Ukryty nagłówek pierwszego poziomu oraz tytuł karty przeglądarki zachowują nazwę strony na potrzeby dostępności. Okruszki nadrzędne korzystają z routingu po stronie klienta, dzięki czemu przechodzenie między sekcjami zachowuje zamontowane przestrzenie robocze i ich sesje SSH. Akcje strony pozostają obok ścieżki okruszków, natomiast nagłówki w treści nadal identyfikują karty i podsekcje.

Aktywny element paska bocznego wskazuje sekcję, do której należy otwarty zasób. Okruszki nadrzędne prowadzą do wykazów zasobów, które operator może odczytać. Przycisk Wstecz w przeglądarce przywraca poprzednią stronę wraz z jej pierwotną przestrzenią roboczą i filtrem.

Powłoka aplikacji wypełnia dostępny obszar roboczy okna przeglądarki. Jej nagłówek, nawigacja oraz pasek stanu pozostają w granicach okna, podczas gdy zwykłe strony przewijają się w głównym obszarze treści. Panele SSH oraz płótno topologii zarządzają własnym przewijaniem wewnętrznym. Na węższych ekranach pasek stanu stopniowo ukrywa drugorzędne szczegóły, zachowując informacje o połączeniu i kondycji aplikacji. Tokeny motywu Prism dostarczają kolory tła terminala, tekstu, kursora oraz zaznaczenia.


### Informacje zwrotne dla operacji {#feedback-for-operations}

Zadania wyzwalane przez użytkownika reagują natychmiast w miejscu wykonania akcji.
Współdzielony w konsoli komponent `OperationStatus` wyświetla nazwę operacji,
istotny kontekst oraz upływający czas oczekiwania; przyciski ładowania MUI zapobiegają
wielokrotnemu wysłaniu żądania. Po dziesięciu sekundach stan wyraźnie informuje,
że nadal trwa oczekiwanie na potwierdzenie. Są to wskaźniki oczekiwania, a nie
szacunki postępu. Czytniki ekranu otrzymują status operacji bez odczytywania
aktualizacji co sekundę; preferencje ograniczenia ruchu są respektowane.

Z tego mechanizmu informacji zwrotnej korzystają: nawiązywanie i zamykanie połączeń SSH,
otwieranie i zapisywanie plików, sterowanie transferami, zmiany kont i ról,
importowanie stosów, odczyty, planowanie i zmiany topologii, zapisywanie definicji
automatyzacji, czyszczenie wydań oraz ręczne odświeżanie węzłów. Błędy pozostają w oknie
dialogowym lub przestrzeni roboczej, w której zlecono operację. Mutacje nie są
automatycznie ponawiane. Przekroczenia czasu żądania nie wolno opisywać jako dowodu
na to, że zdalna operacja nie powiodła się lub została anulowana.

Podczas odświeżania w tle bieżący autoryzowany widok może zachować ostatni udany
odczyt. Jawne odświeżenie prezentuje własny stan oczekiwania. Transfery zachowują
raportowany przez demona postęp w bajtach i plikach; przesyłanie oczekujące na
publikację nie oznacza jeszcze zakończenia operacji wyłącznie dlatego, że wszystkie
bajty zostały już przesłane.

Kontrakt projektowy dla każdej nowej akcji jest taki sam: natychmiastowe
potwierdzenie przyjęcia, rzetelny stan oczekiwania, potwierdzony wynik lub błąd
umożliwiający podjęcie działania oraz szczegóły na żądanie. Główną informację zwrotną
umieszczaj obok kontrolki inicjującej akcję; unikaj powielonych banerów i okien
dialogowych. Nieznany status zakończenia jest osobnym stanem — nigdy sukcesem ani
zmyśloną wartością procentową. Fokus klawiatury i dostępne komunikaty o stanie są
integralną częścią akcji, a nie dodatkowym trybem interakcji.

CLI oraz agenci muszą otrzymywać te same kategorie wyników i identyfikatory
diagnostyczne co konsola. W protokole HTTP RPC stabilne kody numeryczne błędów
rozróżniają odmowę dostępu (403), utratę tożsamości (401), konflikty (409) oraz
niedostępność organu autoryzującego (503). Ani wskaźnik ładowania, ani angielski
komunikat błędu nie stanowią kontraktu dla automatyzacji.

### Odczytywanie rozwiniętego zdarzenia dziennika {#reading-an-expanded-log-event}

Rozwinięte zdarzenie stanowi wizualną kontynuację wybranego wiersza na wspólnej
powierzchni, z wąskim akcentem poziomu logu i wyrównanym kontekstem oddzielonym
cienkimi liniami podziału. Komunikaty wielowierszowe zachowują podziały wierszy,
a długie tokeny zawijają się wewnątrz obszaru wyświetlania. W wąskich oknach treść
komunikatu przenosi się poniżej znacznika czasu, aplikacji i poziomu, a pola
metadanych układają się w stos.

Naciśnięcie klawisza **Enter** lub **Spacja** na wierszu rozwija go. **Escape**
zwija zdarzenie i przywraca fokus do elementu przełączającego. Pola aplikacji,
czasy zdarzenia i przechwycenia, strumień źródłowy, ślad oraz etykiety pozostają
czytelne bez otwierania karty JSON. Opcja **Raw event** udostępnia kompletny
oryginalny rekord, w tym sekwencję przechwycenia i metadane odbioru. **Copy JSON**
kopiuje ten rekord, a w razie błędu schowka udostępnia tekst możliwy do
zaznaczenia jako rozwiązanie zastępcze.

### Tabele, filtry i nakładki {#tables-filters-and-overlays}

Współdzielone komponenty Prism `Table` i `AdminDataTable` zamykają przewijanie
poziome wewnątrz `TableViewport`. Ustaw fokus na nazwanym obszarze tabeli, aby
przewijać ją z klawiatury; wiersze z `onRowClick` obsługują także klawisze Enter
i Spacja bez przechwytywania zagnieżdżonych odnośników ani przycisków. Paginacja
pozostaje poza przewijanymi wierszami i dostosowuje swój układ, gdy kontener jest
wąski. Właściwość `maxHeight` ogranicza wysokość wierszy, a nie paginacji. Konsola
nadaje szerokim tabelom operacyjnym minimalną czytelną szerokość zamiast ściskać
ich kolumny w granicach okna.

Audyt to dostępna wyłącznie dla administratorów historia akcji płaszczyzny
sterowania obejmująca wszystkie projekty; selektor przestrzeni roboczej jej nie
zawęża. Filtry zasobu, akcji i aktora są jawne. Każdy wiersz prezentuje skrócony
znacznik czasu, akcję, wynik oraz aktora. Rozwiń go kliknięciem, klawiszem Enter
lub Spacja, aby odczytać dokładny czas, zasób, źródło i szczegóły strukturalne
za pomocą tego samego mechanizmu renderowania pól co w dziennikach aplikacji.
Klawisz Escape zwija szczegóły. Długie identyfikatory zawijają się wewnątrz wiersza.

Odznaki aktorów zachowują rozróżnienie na **Local client** (`omnitron-local`,
CLI lub MCP dopuszczone przez prywatne gniazdo Unix), **System** (własna akcja
demona), **Service** (inny podmiot płaszczyzny sterowania) oraz **User** (konto
konsoli). Pełna zapisana tożsamość pozostaje dostępna w szczegółach; odznaka nie
wymyśla nazwy użytkownika ani nie łączy odrębnych podmiotów.

Przycisk **Load older** zamraża widoczną stronę i kontynuuje od identyfikatora
ostatniego wpisu. Serwer porządkuje remisy znaczników czasu według identyfikatora
i porównuje znaczniki czasu wewnątrz PostgreSQL, dzięki czemu niższa precyzja
znaczników czasu w JavaScript nie może doprowadzić do pominięcia rekordów.
**Resume** lub **Refresh** przywraca najnowszą stronę. Usunięty kursor wymaga
odświeżenia; niedostępna historia nie jest prezentowana jako pusta, poprawna
ścieżka audytu. Szczegóły strukturalne mają ograniczony rozmiar, a poświadczenia
są redagowane zarówno przy zapisie, jak i przy odczycie — włącznie z
zagnieżdżonymi tablicami ze starszych rekordów. Historyczne symbole zastępcze
`[object]` nie pozwalają odzyskać informacji, które nigdy nie zostały zapisane.

Widok dostępu wykorzystuje kompaktowe menu akcji konta, zwijany wykaz ról oraz
wyszukiwarkę uprawnień z możliwością wyczyszczenia i jawnym stanem braku
dopasowań. Uprawnienia nadal pochodzą z demona; zmiana układu wizualnego nie
modyfikuje polityki.

Formularze i menu dziedziczą nadpisania MUI z pakietu Prism. Okna dialogowe
wypełniają małe obszary robocze za pomocą `100dvh`; ich zawartość przewija się,
podczas gdy przyciski akcji pozostają dostępne. Długie etykiety menu zawijają
się, pary pól formularza układają się pionowo w małych oknach, a drugorzędne
akcje konta po zamknięciu zwracają fokus klawiatury do elementu wyzwalającego.
Aby przejrzeć operację przed wykonaniem, należy otworzyć okno potwierdzenia;
samo otwarcie menu lub formularza nie uruchamia operacji.

Wybór przestrzeni roboczej korzysta z tego samego menu MUI i odstępów Prism co
akcje wiersza, kontrolki Select oraz menu kontekstowe. Grupy w menu mają
symetryczne odstępy wokół separatorów, a samo menu przewija się w granicach okna
jako pojedynczy obszar nawigacji klawiaturą. Klawisze strzałek przechodzą między
elementami, a Home i End przenoszą na początek i koniec listy. **Add project**
otwiera istniejący formularz rejestracji i jest dostępny wyłącznie przy uprawnieniu
`OmnitronProject.addProject`; samo otwarcie formularza nie zapisuje żadnego
projektu.

Uruchom wszystkie testy konsoli poleceniem `pnpm --dir apps/omnitron/webapp test`.
Polecenie to obejmuje zarówno testy w `test/webapp`, jak i testy umieszczone obok
kodu źródłowego w `webapp/src`, używając tych samych aliasów co zestaw testów
pakietu, w tym rzeczywistych punktów połączeń węzłów topologii.

Konsola przekazuje współdzielony motyw `omnitronTheme` z pakietu Prism do `PrismProvider`. Motyw dostarcza jasne i ciemne powierzchnie, geometrię komponentów oraz stany interakcji.

## Przestrzeń automatyzacji {#automation-workspace}

Administratorzy używają sekcji **Pipelines** do edycji zależności między zadaniami, wyboru celów wykonania oraz weryfikacji dokładnej definicji przed uruchomieniem przebiegu. Otwórz zapisany przebieg, aby sprawdzić jego kroki i wyjście. [Wykonywanie potoków i odzyskiwanie](./automation.md)

Sekcja **Flows** łączy źródła, decyzje i wyjścia. Administrator może przetestować przykładowe zdarzenie i sprawdzić proponowany efekt przed aktywacją grafu w wybranej przestrzeni roboczej. [Budowanie przepływu zdarzeń](./flows.md)

**Agent Studio** łączy operatora z zespołem za pośrednictwem lokalnych konektorów subskrypcyjnych. W systemowej przestrzeni roboczej wywiad może zarekomendować szablon startowy projektu. W projektowej przestrzeni roboczej konwersacja należy do danego projektu i może zostać zawężona do jednego stosu. Operator weryfikuje propozycję. Tworzenie plików i wdrażanie korzystają z uprawnień oraz procesu przeglądu odpowiednich usług. [Wypróbuj Agent Studio](./studio.md#try-agent-studio)

## Konfiguracja obserwowania zmian {#watch-configuration}

Ponowne włączenie trybu obserwowania korzysta z ostatniej zaakceptowanej przez demona konfiguracji uruchomienia lub przeładowania, w tym z konfiguracji wybranej z projektu ujętego w rejestrze. Nie wyszukuje ono ponownie niepowiązanej konfiguracji z katalogu roboczego wywołującego. Obserwatory budowania dla aplikacji ujętych w rejestrze pojawiają się w tym samym statusie obserwowania co klasyczne obserwatory plików.

Odczyty definicji, początkowe kompilacje oraz przebudowy w trybie obserwowania
rozwiązują etykiety źródeł kompilatora i diagnostykę względem punktu wejścia
źródła. Nie zależą one od katalogu roboczego procesu kontrolera. Kod źródłowy
pakietów przestrzeni roboczej jest kompilowany według tej samej polityki
rozwiązywania ścieżek; zainstalowane pakiety zachowują swoją tożsamość
zależności uruchomieniowych.


## Przestrzeń plików {#file-workspace}

[Pliki](./files.md) zapewniają dwie niezależne lokalizacje węzłów z kartami, edycję tekstu z kontrolą wersji oraz trwałe kopiowanie między węzłami. Karty Prism i widoki tabel współdzielą powłokę konsoli; CodeMirror ładuje się dopiero po otwarciu dokumentu. W wąskich oknach oba panele pozostają dostępne pod przełącznikiem A/B. Domyślnym eksportem jest `/`, ograniczony autoryzacją administratora oraz kontem systemowym demona; konfiguracja węzła może zawężać katalogi główne, ustawiać je wyłącznie do odczytu lub wyłączać dostęp. Zaznaczenie pojedynczego katalogu udostępnia jawne tryby pliku archiwum oraz pakowania i odtwarzania, z wykrywaniem obsługiwanych formatów na wybranych węzłach. Postęp transferu rozróżnia migawki, kodowanie, bajty sieciowe, odtwarzanie oraz niepełną publikację; błędy czyszczenia zachowują dedykowaną akcję ponowienia.


## Współdzielone kontrakty API {#shared-api-contracts}

Konsola i CLI współdzielą kontrakty komunikacyjne eksportowane przez `@omnitron-dev/omnitron/dto/services`. Zakres kopii zapasowych, zapytania audytu, kondycja węzłów, postęp wdrożeń oraz postęp budowania wydań są zadeklarowane we wspólnej warstwie DTO; implementacje demona korzystają z tych samych definicji. Dotychczasowe eksporty typów usług pozostają dostępne w celu zachowania kompatybilności. Sprawdzanie typów w konsoli nie ładuje implementacji demona, bazy danych ani usług, a test regresyjny grafu kompilatora egzekwuje tę granicę.

## Publikowanie aktualizacji Console {#publishing-console-updates}

W kopii roboczej źródeł polecenie `pnpm --filter @omnitron/console build` sprawdza typy i
buduje pakiet w katalogu tymczasowym przed publikacją. Polecenie `omnitron webapp build`
korzysta z tej samej ścieżki. Nigdy nie pozwala ono narzędziu Vite opróżnić katalogu serwowanego przez nginx.

Zasoby z haszami są umieszczane przed atomowym zastąpieniem nowego kodu HTML, podczas gdy
zamontowany katalog pozostaje na swoim miejscu. Istniejące adresy URL nie mogą zmienić swojej zawartości bajtowej.
Publikator zachowuje co najmniej trzy generacje oraz siedmiodniowy okres karencji;
czyszczenie usuwa wyłącznie pliki ujęte w jego dzienniku publikacji, których bajty
nie uległy zmianie. Nigdy nie usuwa niepowiązanych plików. Dziennik oraz wyłączna blokada
zapisu znajdują się obok katalogu `dist`, poza katalogiem głównym serwera WWW. Zatrzymany awaryjnie publikator pozostawia blokadę
ze swoim identyfikatorem PID do inspekcji; przed jej usunięciem upewnij się, że proces przestał działać.

Mechanizm zamrażania środowiska uruchomieniowego odrzuca pakiet zawierający katalog `webapp` bez
pliku `webapp/dist/index.html`. Przed zamrożeniem dołącz kompletną, wstępnie zbudowaną aplikację Console;
pakiet celowo pozbawiony interfejsu webowego całkowicie pomija katalog `webapp`. Nigdy nie modyfikuj zapieczętowanego
środowiska uruchomieniowego w celu dodania brakujących zasobów: przygotuj kompletny artefakt, zweryfikuj go, a następnie
aktywuj poprzez przepływ pracy [przekazania backendu](./backend-handoff.md) i
uzgodnij stan kontenera Console za pomocą `omnitron webapp start`.

Buforowane są wyłącznie pomyślne odpowiedzi dla zasobów: adresy URL z haszem treści są niezmienne;
zasoby bez hasza wymagają ponownej walidacji po godzinie. Odpowiedzi z błędem, w tym
brakujące chunki (404), używają nagłówka `Cache-Control: no-store`. Zapobiega to sytuacji, w której tymczasowo
brakujący plik utrzymuje przeglądarkę na niedziałającej trasie po przywróceniu usługi. Przeglądarki,
które zapisały takie błędy w pamięci podręcznej ze starszych wersji, mogą wymagać twardego odświeżenia.

Otwarta karta zachowuje załadowaną kompilację. Console porównuje swój identyfikator kompilacji z
wersją w pliku `/console-version.json` za pomocą
[monitora aktualizacji Prism](../frontend/prism/components.md#update-notices).
Dwa komunikaty oferują przycisk **Reload** z różnych powodów.

- **Console update available.** Serwer zgłosił inny identyfikator kompilacji.
- **This page could not load.** Nie udało się załadować zasobu. Sprawdź
  połączenie, zanim założysz, że dostępna jest nowa kompilacja.

Błędnie załadowana trasa pozostawia otwarte edytory i terminale zamontowane. Zapisz wersję roboczą
i sprawdź wszystkie oczekujące operacje przed wybraniem **Reload**. Zabezpieczenie
edytora plików przed utratą niezapisanych zmian działa również przy jawnym przeładowaniu strony. Console
nie odświeża strony ani nie powtarza polecenia automatycznie.

Z katalogu głównego źródeł Omni użyj polecenia `pnpm exec xec build-console --out-dir`
z nową ścieżką docelową, aby sprawdzić, spakować i oznaczyć wersją kandydata do wydania. Aby opublikować
z przejrzanej kopii roboczej, uruchom poniższe polecenie. Wykonuje ono ponowną kompilację
i aktualizuje `webapp/dist` w tej kopii roboczej.

```bash
pnpm exec xec build-console
```

Zachowaj poprzednią przejrzaną kopię roboczą, plik blokady oraz zasoby na potrzeby przywracania. Aktualizacja samej aplikacji Console nie restartuje
demona, aplikacji ani workerów eksperymentów. Aktualizacja kodu backendu pozostaje
odrębną [operacją konserwacji demona](./daemon.md#updating-a-source-runtime).

Console konfiguruje silnik wykresów używany przez Prism, włączając renderery liniowe/warstwowe i słupkowe,
legendy, obsługę klawiatury, pasek narzędzi, eksporty oraz adnotacje.
Pozostali odbiorcy pakietu Prism zachowują domyślny silnik. Podczas wprowadzania kolejnego typu wykresu dodaj odpowiednie
importy w pliku `src/charts.ts` aplikacji Console. Chunki MUI/Emotion
zachowują źródłową kolejność inicjalizacji; po zmianie reguł dzielenia na chunki przetestuj
zbudowaną aplikację w przeglądarce, a nie poprzestawaj na samym kodzie wyjścia bundlera.

Zestaw testów regresji publikatora obejmuje przerwane zastępowanie pliku HTML, zasoby
w już otwartych kartach, konflikty niezmiennych adresów URL oraz ograniczoną retencję. Uruchom go poleceniem
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Pokrycie historyczne w diagnostyce węzłów {#historical-coverage-in-node-diagnostics}

Odczyt replikacji oddziela zdrową bieżącą kolejkę od pokrycia z okresu przed
wprowadzeniem trwałych potwierdzeń. Rozwiń sekcję **History before receipts · coverage and gaps**,
aby zobaczyć każdy zaudytowany zakres źródłowy, liczbę sprawdzonych i oczekiwanych wierszy, istniejące i odtworzone
rekordy, czas weryfikacji, zachowaną precyzję oraz niedostępną wcześniejszą historię.
Widok ten korzysta z tych samych dowodów co `omnitron node check`; zobacz
[procedurę odzyskiwania](./cluster.md#history-before-delivery-receipts).

Gdy zweryfikowane odzyskiwanie zamyka znaną lukę, rozwijany panel pokazuje jego wyjaśnienie,
czas weryfikacji oraz osobne źródło dowodu. Oryginalny audyt pozostaje dostępny;
żadne nierozwiązane ostrzeżenie nie zostaje wyczyszczone przez poprawny odczyt bieżącej kolejki.


### Strumień logów na żywo i pełna historia {#live-log-tail-and-complete-history}

Karta aplikacji startuje z maksymalnie 200 wpisami logów. Przy użyciu kursora
podgląd na żywo odpytuje serwer co dwie sekundy z ograniczonym oknem do 50
pasujących zdarzeń na zapytanie i przechowuje w przeglądarce do 2000 wierszy. Zapełnione
okno jest oznaczane wprost: nagły skok liczby zdarzeń może przekroczyć zakres wyświetlany w podglądzie na żywo. Aby uzyskać dostęp do pełnych zachowanych zapisów w bazie danych —
w tym późno docierających zdarzeń z wcześniejszymi znacznikami czasu źródła — użyj
historycznego zakresu czasu oraz stronicowania. Wskaźniki przechwytywania/dziennika
oraz potwierdzenia zapisu w bazie danych opisują trwałe składowanie niezależnie od
tego ograniczonego widoku. Prawidłowy wskaźnik pozyskiwania danych nie oznacza, że każdy
zapisany wiersz znajduje się obecnie na ekranie.


### Wydania i bieżące wdrożenia {#releases-and-current-deployments}

Widok **Deployment state** na stronie Releases oraz w szczegółach stosu łączy istniejącą
inwentaryzację projektu z historią wdrożeń. Pokazuje faktyczną liczbę uruchomionych względem
skonfigurowanych aplikacji dla każdego stosu oraz osiągalność węzłów. Ostatnie odnotowane
wdrożenie ma osobno podaną datę i link. Liczba przechowywanych artefaktów kontrolera
uwzględnia wybrany filtr projektu. Zbudowanie artefaktu nie uruchamia stosu.

**History: test** to neutralna etykieta historyczna. **Git: no remote branch** opisuje
obserwację systemu kontroli wersji z czasu budowania, a nie lokalne wdrożenie. Procesy, które
nie poświadczają swojego bieżącego wydania, wyświetlają komunikat **Current release not reported**. Nieudane
odczyty i nieosiągalne węzły pozostają w stanie nieznanym. Odświeżenia inwentaryzacji ponownie wykorzystują współdzielony
magazyn przestrzeni roboczej; zmiana projektu odrzuca spóźnione odpowiedzi z poprzedniej przestrzeni roboczej.

Zweryfikowane potwierdzenia uruchomienia pojawiają się niezależnie od historii wdrożeń, wraz z pokryciem
dla poszczególnych węzłów i konkretnymi przyczynami brakujących lub sprzecznych dowodów. Akcja **Inspect
installed files** rozpoczyna jawne porównanie w trybie tylko do odczytu z zachowanymi archiwami.
Akcja ta wyświetla postęp i oddziela swój wynik opatrzony znacznikiem czasu od tożsamości
uruchomienia: zmodyfikowane zainstalowane pliki, niejednoznaczne wydania bazowe oraz nieobsługiwane backendy
węzłów nie stają się zweryfikowanym uruchomionym wydaniem. Zgodne punkty wejścia są
oznaczane jako kontrole częściowe, a nie pełna weryfikacja integralności instalacji.

Polecenie `omnitron release status <project>` korzysta z tego samego modelu odczytu; dodaj
flagę `--inspect-installed`, aby wykonać to samo porównanie plików na dysku na żądanie. Zobacz
[Wydania i weryfikacja](./releases.md#understand-what-is-built-and-what-is-running),
aby poznać granice dowodowe, format JSON oraz kody wyjścia.

## Zobacz także {#see-also}

- [CLI](./cli.md) — ten sam interfejs operatora z poziomu terminala
- [Dokumentacja usług](./services-reference.md) — każde wywołanie RPC używane
  przez aplikację webową
- [Architektura](./architecture.md) — miejsce aplikacji webowej w systemie
- [Prism](../frontend/prism/index.md) — dostarcza klienta RPC
  `@omnitron-dev/prism/netron` używanego przez aplikację webową oraz
  wybrane komponenty UI (większość interfejsu jest zbudowana w MUI)
- [netron-browser](../frontend/netron/browser.md) — bazowy transport
  RPC w przeglądarce, na którym opiera się klient netron w Prism
