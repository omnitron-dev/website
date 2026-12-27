---
sidebar_position: 11
id: "pl/omnitron/console"
slug: "/pl/docs/omnitron/console"
title: "Konsola webowa"
description: "Znajdź właściwą aplikację, analizuj gotowość i metryki razem oraz porównaj widok Console z kontrolą CLI tylko do odczytu."
locale: "pl"
canonicalId: "omnitron/console"
canonicalSha256: "4e9cc27616ecb443"
---

# Konsola webowa {#web-console}

Console pomaga odpowiedzieć na dwa różne pytania. **Czy proces działa?**
Sprawdź jego instancję i generację. **Czy może obsługiwać ruch?** Zweryfikuj
testy gotowości aplikacji oraz ich najnowszą obserwację.

W obsługiwanej przez siebie instalacji uruchom najpierw `omnitron webapp status`. Gdy
Console działa, otwórz adres URL z tego raportu i zaloguj się. Skrót
`omnitron webapp open` może również uruchomić tymczasową instancję Console, jeśli jest zatrzymana.
Do kontroli tylko do odczytu użyj polecenia status.

Niniejszy przewodnik opisuje wersję [Console 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40/apps/omnitron/webapp).
Korzysta ona z tych samych usług Netron RPC co CLI. Wybrana przestrzeń robocza
oraz Twoje uprawnienia decydują o tym, jakie dane i akcje są dostępne.

## Odczyt ostrzeżenia {#read-a-warning}

Zrzuty ekranu używają przykładowych danych z kompilacji podglądowej Console.
Porównaj stos, gotowość i metryki. Wybierz obraz, aby otworzyć go w pełnym rozmiarze.

<ConsoleGuide hydrate="visible" locale="pl" />

1. W widoku **Sample → staging → Overview** porównaj **Process** i **Health**
   dla `search`. Wszystkie siedem aplikacji jest online. Jedna zgłasza ostrzeżenie.
2. Otwórz **search → Overview**. Cztery z pięciu testów kończą się sukcesem. Kolejka indeksowania
   zgłasza 42 oczekujące dokumenty, z czego najstarszy trafił do kolejki 35 sekund temu.
3. Otwórz **Metrics**. Trzy żądania zwróciły kod 5xx od momentu uruchomienia procesu.
   Kafelek opóźnienia obejmuje 60 sekund, a wykresy pokazują pięć minut.
   Na podstawie samej tej sumy nie można określić dokładnego czasu błędów.
4. Użyj **View logs** w przeglądzie aplikacji, aby zbadać przedział czasu
   wokół ostrzeżenia. Przed rozważeniem restartu sprawdź, czy kolejka się
   opróżnia. Sama liczba nie mówi, czy indeksowanie utknęło.

Aby uzyskać drugi widok tego samego stosu, użyj
[kreatora poleceń tylko do odczytu](./cli.md#inspect-one-stack) z projektem
`sample` i stosem `staging`. Jeśli którakolwiek z nazw różni się od Twojego bieżącego
celu, najpierw przełącz przestrzeń roboczą.

### Które uruchomienie przeglądam? {#which-launch}

Na karcie lokalnej aplikacji odczytaj **Runtime → Generation** obok
uchwytu kontrolera i identyfikatora procesu. Aplikacja może zachować swoją nazwę po
restarcie. Przed wyciągnięciem wniosków sprawdź te trzy panele.

| Panel | Co obejmuje odczyt | Co zrobić dalej |
| --- | --- | --- |
| **Overview** | Stan procesu i gotowość są oddzielne. Raport z innej generacji nie może zweryfikować tego uruchomienia. | Najpierw przeczytaj ostrzeżenia i błędy. Jeśli raport wygasł lub odświeżenie nie powiodło się, sprawdź znacznik czasu, zanim oprzesz się na wcześniejszych wynikach. |
| **Logs** | Końcówka logów podąża za lokalnym uchwytem aplikacji. Może obejmować wiele uruchomień. | Porównaj znaczniki czasu z uruchomieniem. Użyj **Pause**, aby odczytać stabilne okno, oraz **Refresh logs**, aby pobrać dane jednorazowo. |
| **Metrics** | Agregacja dotyczy lokalnego uchwytu. Historia CPU i pamięci wymaga osobnego uprawnienia. | Wybierz **History**, a następnie **Data**, aby zobaczyć najnowsze, średnie i szczytowe wartości. Kreska oznacza brak bieżącej próbki. Zero oznacza zmierzone zero. |

**View logs** przenosi fokus na kartę Logs. Dodaj do zakładek adres URL aplikacji
z parametrem `?tab=logs` lub `?tab=metrics`. Tekst wyszukiwania nie trafia do adresu URL.
Zmiana panelu zatrzymuje odczyty w tle dla poprzedniego panelu.

## Zakres przestrzeni roboczej i stosu {#workspace-and-stack-scope}

**Omnitron** pokazuje kontroler oraz jego lokalne procesy. **Projects** otwiera rejestr. Wybierz projekt, aby pracować z jego stosami, aplikacjami i wdrożeniami. Strony takie jak **Logs** i **Topology** są dostępne w obu przestrzeniach roboczych i prezentują odpowiadające im zasoby.

Załóżmy na przykład, że projekty `reports` i `billing` uruchamiają aplikację o nazwie `api` w stosie `dev`. Z systemowego widoku **Overview** otwórz wiersz `reports/dev/api`. Docelowy adres to `/projects/reports/apps/dev/api`. Nagłówek wskazuje projekt, a w panelu bocznym aktywna jest pozycja **Applications**. Mając dostęp do zasobów, nadrzędny element nawigacji okruszkowej otwiera listę aplikacji. Udostępniony link, nowa karta i przeładowanie wskazują tę samą aplikację. Przycisk Wstecz w przeglądarce wraca do przestrzeni roboczej, z której przyszedłeś.

Wybierz **All stacks**, aby zobaczyć pełną listę zasobów projektu. Wybierz konkretny stos, aby zawęzić listy, na przykład `/projects/reports/apps?stack=dev`. Szczegóły stosu mają własny adres, taki jak `/projects/reports/stacks/dev`. Wydanie należy do swojego projektu budowania i może zawierać obserwacje z kilku stosów. Wybranie stosu zawęża te obserwacje i ustawia początkowy cel wdrożenia.

Plakietka przestrzeni roboczej zlicza stosy projektu. Stopka podsumowuje bieżący zakres. Na węższych ekranach nagłówek wyświetla wyłącznie nazwę stosu. Otwórz selektor, aby przeczytać długą nazwę w całości.

## Spójne rozmieszczenie akcji {#consistent-action-placement}

Poziome kontrolki kart i wierszy umieszczają usuwanie na krawędzi początkowej, z dodatkowym
odstępem przed zwykłymi poleceniami. Stopki kart skupiają zwykłe polecenia
przy krawędzi końcowej, a grupy zawijają się na wąskich ekranach. Kontrolki zawierające same ikony
opisują swoją akcję i zasób dla technologii wspomagających.

Menu przepełnienia używają współdzielonego komponentu `RowActions`: najpierw zwykłe polecenia,
a polecenia destrukcyjne na końcu za separatorem. Nawigacja klawiaturą podąża za tą
kolejnością, a klawisz Escape wraca do elementu wyzwalającego. Okna potwierdzenia zachowują przycisk Anuluj
przed jawnym potwierdzeniem operacji destrukcyjnej. Zmiana kolejności kontrolek nigdy nie usuwa
sprawdzania ról, ograniczeń własności, stanów wyłączenia ani kroków potwierdzenia.

## Jeden model klawiatury {#one-keyboard-model}

Console używa trzech poziomów fokusa: **Console → region przestrzeni roboczej → kontrolka**.
Widoczna obwódka fokusa oznacza aktywną kontrolkę; zaznaczenie pliku jest niezależne od
kursora. Paleta poleceń używa tej samej autoryzowanej nawigacji co panel boczny.
Polecenia klawiaturowe wywołują istniejące akcje i zachowują sprawdzanie uprawnień,
okna potwierdzenia oraz stany wyłączenia.

| Zakres | Klawisze | Akcja |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Znajdź dostępną stronę lub polecenie |
| Console | Ctrl/Cmd+/ | Otwórz przewodnik po skrótach klawiaturowych |
| Regiony | F6 / Shift+F6 | Przechodź do przodu / do tyłu między nawigacją, narzędziami, tabelami i przestrzeniami roboczymi |
| Bieżący widok | `/`, R | Ustaw fokus na dostępnym wyszukiwaniu; odśwież bieżący widok |
| Kontrolki | Tab / Shift+Tab | Przechodź między kontrolkami; strzałki obsługują karty i menu |
| Tabele | Up/Down, Home/End, Page Up/Down | Przeglądaj wiersze; Enter otwiera, Space zaznacza, Escape wraca do okna widoku |
| Lista plików | Tab / Shift+Tab | Wejdź do panelu na jego liście plików; przełączaj A/B, również na wąskich ekranach |
| Pliki | Escape | Przełączaj między listą plików a jej kontrolkami |
| Lista plików | Shift+Up/Down, Space, Ctrl/Cmd+A | Rozszerz zaznaczenie, przełącz zaznaczenie pliku, zaznacz załadowane wpisy |
| Pliki | Enter, Left/Right, Alt+Left/Right | Otwórz, katalog nadrzędny/wybrany, historia katalogów |
| Pliki | Ctrl/Cmd+L | Edytuj bieżącą ścieżkę |
| Pliki | F2, F4, F5, Delete | Zmień nazwę, otwórz/edytuj, skopiuj do drugiego panelu, przenieś do kosza |
| Logi | Home | Przeskocz do najnowszych wyświetlanych logów |
| Topologia | 0, 1 | Dopasuj graf do widoku, przywróć czytelną skalę |

Wejście do panelu plików za pomocą klawisza Tab z panelu bocznego, klawisza F6 lub fokusa programowego ustawia fokus na
jego liście plików, dokładnie tak jak wybranie wiersza wskaźnikiem. Tab następnie przełącza A/B.
Escape przenosi do narzędzi panelu, gdzie dostępna jest zwykła nawigacja za pomocą Tab; Escape
wraca na listę. Kliknięcie pola tekstowego lub selektora celowo zachowuje jego
natywne zachowanie. F6 przenosi między regionami przestrzeni roboczej, z pominięciem zagnieżdżonych ścieżek nawigacji okruszkowej.
Wychodzi również z pola wprowadzania SSH; w oknie dialogowym edytora przełącza kolejno karty, narzędzia
i dokument tego okna dialogowego, nigdy kontrolki w tle. Pozostałe skróty i wprowadzanie tekstu pozostają przy danej powierzchni;
Console nie przechwytuje wpisywanych poleceń, komponowanego tekstu ani obsłużonych zdarzeń klawiatury.
Okna dialogowe zawieszają polecenia w tle. Zachowana, ukryta przestrzeń robocza Pliki lub SSH
nie może wykonywać skrótów dla innej strony.

Paleta poleceń używa komponentu `CommandPalette` z Prism; współdzielone zachowanie tabel i wyszukiwania
pochodzi z `TableViewport` i `SearchInput` z Prism. Nowe sekcje Console powinny korzystać z
tych prymitywów oraz `data-keyboard-region` dla znaczących regionów. Istniejące
przyciski wyszukiwania/odświeżania mogą udostępniać `data-console-command`; wyspecjalizowane przestrzenie robocze
rejestrują akcje kontekstowe za pomocą `useConsoleActions`, aktywne tylko wtedy, gdy są widoczne.
Unikaj dodawania kolejnego globalnego nasłuchiwacza `keydown`. Utrzymuj wywołanie zwrotne każdego polecenia
współdzielone z jego kontrolką wskaźnikową i ponownie sprawdzaj uprawnienia na granicy RPC.

## Dowody zależności w topologii {#dependency-evidence-in-topology}

Topologia łączy zmierzony stan procesów/kontenerów ze skonfigurowanymi relacjami.
`OmnitronProject.getTopology` korzysta z tych samych definicji aplikacji, mechanizmu rozwiązywania
infrastruktury, kolejności pierwszeństwa zmiennych środowiskowych i referencji do sejfu stosu co kreator uruchamiania.
Diagnostyka tylko do odczytu używa przechwyconych metadanych rozruchowych oraz plików konfiguracyjnych;
nigdy nie importuje modułów rozruchowych aplikacji ani nie kompiluje kodu źródłowego aplikacji. Metadane
są zachowywane podczas przekazywania między backendami. Gdy nie jest dostępna żadna przechwycona deklaracja,
zależności plikowe i środowiskowe nadal są wyświetlane, a pokrycie jest oznaczane jako niekompletne.
Wyodrębnia ona punkty końcowe baz danych, Redis, S3 i zadeklarowanych usług oraz `dependsOn`.
Nie jest wymagana oddzielna konfiguracja grafu. Współdzielone usługi otrzymują połączenia od
każdego konsumenta; zewnętrzne punkty końcowe stanowią osobne węzły ze statusem **configured / unknown**
do czasu uzyskania niezależnych dowodów w czasie wykonania.
Lokalny punkt końcowy loopback może zostać dopasowany do współdzielonego kontenera w innym projekcie na tym
samym demonie, gdy jego usługa i opublikowany port jednoznacznie wskazują dokładnie jednego dostawcę.
Zdalne adresy loopback pozostają na swoim fizycznym węźle; niejednoznaczne dopasowania pozostają
skonfigurowanymi punktami końcowymi. Widok systemowy ogranicza ostrzeżenia o pokryciu specyficzne dla aplikacji do
wyświetlanych aplikacji, podczas gdy widoki projektów zachowują pokrycie swojego stosu.

Wybierz węzeł i otwórz **Connections**, aby zbadać dostawców, konsumentów oraz
klucze konfiguracji ustanawiające każdą relację. Strzałki wskazują od konsumenta do
dostawcy; połączenia własnościowe mają etykietę **Provisioned for**. Przerywane połączenia zależności opisują
konfigurację, a nie zmierzony ruch. Informacje użytkownika, ścieżki URL, parametry zapytania, skróty
i poświadczenia nigdy nie trafiają do tej odpowiedzi topologii. Brakujące definicje lub
niedostępne wsparcie backendu powodują wyświetlenie komunikatu o niekompletnych danych zamiast
pozornie kompletnego pustego grafu.

Systemowa przestrzeń robocza łączy aplikacje i kontenery tego demona ze zdalnymi
obserwacjami stosów w projektach; przestrzeń robocza projektu zawęża ten spis zasobów. Nie jest to ślad pakietów: arbitralne
połączenia utworzone wyłącznie wewnątrz kodu aplikacji nie są wnioskowane, a bieżąca
konfiguracja może różnić się od procesu, który nie został jeszcze zrestartowany. Zielony
kontener potwierdza zgłoszoną przez siebie kondycję, a nie połączenie każdego konsumenta z nim.

CLI zwraca te same dowody:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Pasy konsumentów/dostawców zostawiają miejsce na połączenia i przechodzą do jednej kolumny na wąskich
ekranach. Wybranie węzła wyróżnia jego połączenia; inspektor udostępnia również
reprezentację tekstową. Płaszczyzna sterowania pojawia się raz jako systemowa przestrzeń robocza,
a nie jako pusty projekt aplikacji. Tożsamość pakietu odróżnia ją od aplikacji użytkownika,
która przypadkowo nazywa się `omnitron`.

## Stos technologiczny {#tech-stack}

| Warstwa | Wybór |
| ----- | ------ |
| Framework | React 19 |
| Budowanie | Vite 8 z `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| Komponenty UI | `@mui/material` (Emotion) oraz wybrane komponenty z `@omnitron-dev/prism` |
| Klient RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) po HTTP + WebSocket |
| Wykresy | `Chart` / `useChart` z Prism (leniwie ładowany ApexCharts) |
| Grafy | `@xyflow/react` (topologia, grafy zależności) |
| Stan | Magazyny `zustand` w `src/stores/` |
| Dzielenie kodu | `React.lazy()` na poziomie stron; xterm ładuje się z SSH; komponenty Prism używają jawnych podścieżek |

## Struktura systemu plików {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — zasoby statyczne dostarczane bez zmian
- `src/`
  - `main.tsx` — punkt wejścia
  - `app.tsx` — korzeń <App/>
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

Pasek boczny i paleta poleceń korzystają z tych samych celów nawigacji, uprawnień oraz pięciu grup zadań (**Obszar roboczy**, **Dostarczanie**, **Obserwowalność**, **Infrastruktura** i **Administracja**). Nagłówek zawiera opisany przycisk **Polecenia** (`Ctrl/Cmd+K`) oraz menu **Konto**, które wyświetla nazwę użytkownika i rolę, jawny wybór motywu (**Jasny**, **Ciemny**, **Użyj motywu systemowego**), **Skróty klawiszowe** oraz **Wyloguj się**. Demon weryfikuje każdy odczyt i każdą akcję w momencie ich wywołania przez Console. Po zalogowaniu zasób można otworzyć, wskazując jego obszar roboczy oraz nazwę publiczną. Nieprawidłowe lub nieautoryzowane adresy wyświetlają komunikat o niedostępności z bezpośrednim linkiem do pierwszej dostępnej strony startowej, bez ponawiania odrzuconych zapytań; zapisane zakładki przed przejściem sprawdzają uprawnienia oraz istnienie wskazanych stosów.

| Zakres | Sekcje | Przykładowe adresy URL |
| --- | --- | --- |
| System | Projekty, Węzły, Kopie zapasowe, Przestrzeń SSH, Pliki, Ślady, Alerty, Dostęp, Audyt, System i Ustawienia | `/projects`, `/nodes`, `/backups`, `/audit` |
| Projekt | Aplikacje i Stosy | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Oba | Przegląd, Agent Studio, Wydania, Wdrożenia, Potoki, Logi, Metryki, Topologia, Kontenery i Kreator dashboardów | `/` i `/projects/reports`, `/metrics` i `/projects/reports/metrics?stack=dev` |

Lokalna aplikacja projektowa otwiera się w sekcji **Aplikacje** danego projektu. Zdalne wdrożenie otwiera stos, który je raportuje. Samodzielny proces należy do kontrolera i można go podejrzeć z poziomu systemowego widoku **Przegląd**. Uprawnienie konta do podglądu procesu oraz uprawnienie do jego uruchamiania lub zatrzymywania są sprawdzane oddzielnie.

## Strona po stronie {#page-by-page}

### Przegląd {#dashboard}

Wybierz projekt i stos, aby zobaczyć jego aplikacje, w tym te obserwowane na zdalnym węźle. W systemowym obszarze roboczym inwentarz obejmuje procesy bieżącego demona. Podsumowanie zlicza działające aplikacje (online) oraz uruchomione stosy, a także sumuje użycie CPU i pamięci rezydentnej zaraportowane dla wybranego zakresu.

Interpretuj kolumny **Proces** oraz **Kondycja** łącznie. Aplikacja może działać (być online), nawet jeśli jej sonda kondycji zwraca błąd. Stan **Nieznana kondycja** oznacza, że kontroler nie ma żadnych obserwacji. Potwierdzone awarie oraz aplikacje w stanie degradacji wyświetlane są na początku listy. Aby zawęzić tabelę, użyj pola wyszukiwania aplikacji (**Filtruj aplikacje** — klawisz Escape czyści pole, zachowując fokus) razem z filtrem **Wymaga uwagi**. Zatrzymane aplikacje ukrywają zastępcze zera dla CPU, pamięci, czasu pracy i liczby restartów; sekcja **Rozkład zasobów** obejmuje wyłącznie aplikacje online. Jeśli adres URL wskazuje stos, który nie istnieje już w projekcie, widok Przegląd wyświetla ostrzeżenie z przyciskiem **Zobacz wszystkie stosy**. Widok **Metryki** jest również podlinkowany bezpośrednio z systemowego obszaru roboczego. Przy odpowiednich uprawnieniach kliknięcie lokalnej nazwy otwiera daną aplikację, a zdalnej — stos, który ją zaraportował.

Rozwiń sekcję **Rozkład zasobów**, aby porównać sześć największych odczytów CPU lub pamięci w bieżącym wyborze. Od wersji Console 0.4.13 tytuł i strzałka dzielą jeden wspólny przełącznik. Użytkownicy klawiatury mogą przejść do niego klawiszem Tab i przełączać go klawiszami Enter lub Spacja. Skala dopasowuje się do największego odczytu. Zużycie CPU może przekraczać 100%, gdy wykorzystywanych jest kilka rdzeni. Nieudane odświeżenie wskazuje źródło błędu i zachowuje ostatnie dostępne odczyty. Przed pierwszym pomyślnym odczytem inwentarza Console wyświetla błąd i proponuje **Ponów**. Okresowe odpytywanie jest wstrzymywane, gdy karta przeglądarki jest ukryta.

### Lista i szczegóły aplikacji {#apps-list--detail}

Otwórz sekcję **Aplikacje** w wybranym projekcie. Każdy wiersz identyfikuje pojedyncze wdrożenie oraz jego stos, stan procesu, zaobserwowaną kondycję, liczbę instancji, PID, czas pracy, zużycie CPU i pamięć. Możesz wyszukiwać według nazwy aplikacji lub stosu albo filtrować według stanu procesu. Wyczyszczenie tych filtrów przywraca pełny inwentarz w ramach wybranego stosu.

W przypadku aplikacji lokalnej zakładka **Przegląd** prezentuje pomiary procesu oraz wyniki testów kondycji. Zakładka **Logi** wyświetla wpisy dziennika oraz filtry poziomów logowania. Zakładka **Metryki** ładuje dane historyczne w momencie jej otwarcia. Operatorzy z odpowiednimi uprawnieniami mogą uruchomić zatrzymaną aplikację, zrestartować lub zatrzymać działającą bądź odświeżyć obserwacje. Każdy wiersz waliduje swój kwalifikowany uchwyt aplikacji i utrzymuje synchroniczną blokadę operacji w toku na poziomie uchwytu, dzięki czemu wielokrotne kliknięcia tego samego procesu nie duplikują poleceń, podczas gdy pozostałe wiersze pozostają responsywne; błędy są przypisane wyłącznie do danego projektu, stosu i uchwytu. Jeśli upłynie limit czasu polecenia lub zaginie potwierdzenie RPC, Console zaleca sprawdzenie stanu procesu przed ponowną próbą i odświeża inwentarz zamiast zgłaszać niepowodzenie jako pewnik. Zdalne akcje cyklu życia należą do stosu docelowego.

### Stosy {#stacks}

Widok **Stosy** prezentuje karty dla bieżącego zakresu, w tym status środowiska uruchomieniowego, liczbę aplikacji działających i skonfigurowanych oraz liczbę węzłów.

Otwórz stos, aby zbadać jego środowisko uruchomieniowe. Podsumowanie pokazuje gotowość, pokrycie (w tym `X/Y nodes observed`, gdy inwentarz aplikacji jest częściowy), stan replikacji (oznaczając `Check replication on N node(s)`, gdy węzeł zgłasza poziom istotności lub ostatni błąd mimo aktualnej kolejki) oraz wszelkie zaobserwowane awarie lub problemy z zachowaniem stanu (`Not ready`). Zakładka **Środowisko uruchomieniowe** wyświetla listę aplikacji i infrastruktury wraz z przełącznikiem **Szczegóły procesu**, który utrzymuje kolumny PID, czasu pracy i pojedynczej instancji zwinięte do momentu ich rozwinięcia na żądanie. Zakładka **Wydania i historia** ładuje dowody uruchomienia oraz zapisane wyniki leniwie po otwarciu i odpytuje stan wydania wyłącznie wtedy, gdy jest aktywna. Zakładka **Konfiguracja** pokazuje deklarację oraz politykę infrastruktury. Dla operatora uprawnionego do wprowadzania zmian zakładka ta nosi nazwę **Konfiguracja i akcje**. Uruchamianie, wdrażanie i zatrzymywanie korzystają ze standardowych ścieżek przeglądu i autoryzacji.

Stos z potwierdzonym, podpisanym zatrzymaniem udostępnia operatorom opcję **Wznów zainstalowane aplikacje**. Strona szczegółów wyświetla pokwitowanie każdego celu, potwierdzone aplikacje oraz powód niepowodzenia. Po częściowym odzyskaniu lub w przypadku starszego pokwitowania przycisk **Przejrzyj nowe zatrzymanie…** otwiera inwentarz w celu ponownego przeglądu. Zobacz [Wznów zainstalowane aplikacje](./projects.md#resume-installed-applications).

Przycisk **Diagnozuj**, dostępny na karcie stosu lub na stronie jego szczegółów, otwiera raport gotowości generowany na żądanie. Jest on oddzielony od akcji uruchomienia: nigdy nie aprowizuje usług, nie uruchamia aplikacji, nie wykonuje poleceń kondycji kontenerów ani nie aplikuje migracji. Wskaźnik postępu pojawia się natychmiast; wyniki zawierają czas obserwacji, indywidualne przyczyny oraz kolejne zalecane działania. Filtr **Wymaga uwagi** ukrywa zweryfikowane sprawdzenia. Nieudane odświeżenie zachowuje poprzedni raport i oznacza go jako nieaktualny.

Raport rozróżnia stany **Zweryfikowano**, **Planowana zmiana**, **Zablokowano** oraz **Niezweryfikowano**. Brakujący kontener PostgreSQL może oznaczać planowane utworzenie; nazwa należąca do innego stosu lub zajęty port stanowią blokadę. Brakujące obrazy wymagają pobrania (pull), a brakujące nazwane wolumeny uruchomią się jako puste. Brakujące dowiązania typu bind mount blokują uruchomienie zamiast być traktowane jako użyteczny pusty katalog konfiguracyjny.

Diagnostyka tylko do odczytu wykorzystuje zapisane deklaracje rozruchowe (bootstrap) oraz bieżącą statyczną konfigurację aplikacji. Brakujące lub zmienione deklaracje pozostają niezweryfikowane. Administratorzy mogą użyć opcji **Odśwież deklaracje…**, która jawnie importuje zaufany kod projektu w odizolowanych procesach, a następnie powtórzyć diagnostykę. Jest to uprawnienie niezależne od uprawnienia do przeglądania raportu.

Pierwsza implementacja sprawdza lokalne wymagania wstępne Dockera. W przypadku stosów zdalnych waliduje konfigurację oraz rozmieszczenie, ale jawnie pozostawia wymagania wstępne na hoście docelowym jako niezweryfikowane; nigdy nie wykorzystuje lokalnego Dockera tej stacji roboczej jako dowodu dla zdalnego węzła. Aby uzyskać uzupełniające dowody RPC oraz usług hosta, użyj diagnostyki w widoku Węzły oraz polecenia `omnitron infra inspect project/stack`. Poświadczenia bazy danych, schemat, migracje oraz pomyślne uruchomienie aplikacji pozostają poza zakresem tego sprawdzenia.

Proporcje dla stosów i aplikacji oznaczają odpowiednio **uruchomione / skonfigurowane** oraz **wdrożenia online / skonfigurowane**. Projekt z jednym uruchomionym stosem zdalnym i jednym zatrzymanym stosem lokalnym wyświetla `1/2 stacks`, a sześć aplikacji zadeklarowanych w obu stosach wyświetla `6/12 apps`. Wybranie wyłącznie stosu lokalnego daje `0/1` i `0/6`. Stopka oraz dashboard odczytują dane o stosach i aplikacjach z tej samej odpowiedzi inwentarza; opóźnione odpowiedzi nie mogą nadpisać liczników innego obszaru roboczego. Nieudane obserwacje zachowują swoje wartości ze znacznikiem nieaktualności. Menu obszaru roboczego wyświetla łączną liczbę skonfigurowanych stosów dla nieaktywnych projektów, zamiast prezentować niezaobserwowany stan jako bieżący.

Karta wydania lokalnego stosu oznacza swój trwały wybór jako **Wydanie dla następnego uruchomienia**. Otwórz **Wdróż wydanie…**, aby sprawdzić wydanie. Opcja **Przygotuj wydanie** weryfikuje jego pliki przed oknem serwisowym. Jeśli deklaracje kandydata są niekompletne lub nieaktualne, administrator może wybrać **Zaktualizuj deklaracje…** dla tego wydania i stosu. Okno dialogowe ponownie sprawdza warunki dopuszczenia po przechwyceniu danych. **Zbadaj stos** otwiera cel w sytuacji, gdy jego bieżące procesy muszą zostać zatrzymane. Po potwierdzonym zatrzymaniu przycisk **Wdróż** uruchamia wybrany kod. Opcja **Użyj drzewa roboczego…** pojawia się na zatrzymanych lokalnych stosach, które dopuszczają uruchamianie ze źródeł. Uruchamia ona stos z przypisanego mu katalogu i zmienia wybór dla przyszłych restartów.

W oknie **Przejrzyj zatrzymanie…** włącz opcję **Zachowaj infrastrukturę**, aby zatrzymać wyłącznie aplikacje. Przycisk potwierdzenia zmienia się na **Zatrzymaj aplikacje**, a inwentarz oznacza zachowane zasoby jako **Zachowane kontenery**. Gdy opcja jest wyłączona, **Zatrzymaj stos** usuwa wymienione **Kontenery do usunięcia** po zakończeniu działania aplikacji. Przełączenie trybu odrzuca poprzedni przegląd i pobiera nowy skrót (digest); potwierdzenie pozostaje nieaktywne, dopóki zastępczy przegląd się ładuje, jest niekompletny lub nie jest obsługiwany przez kontroler. Użytkownik z rolą przeglądającego może podejrzeć ten sam inwentarz, ale nie może wykonać żadnego z tych zatrzymań. Zachowane kontenery pozostają widoczne w diagnostyce środowiska uruchomieniowego nawet wtedy, gdy status aplikacji to **Zatrzymana**. Żaden z trybów nie czyści wybranego wydania i oba wyłączają automatyczne wznawianie aplikacji do czasu jawnego uruchomienia.

Wybrany identyfikator oznacza intencję uruchomienia. Bieżąca kondycja aplikacji oraz wszelkie dowody wydania pochodzące od właściciela wykonania opisują faktyczne wykonanie. Sam zapis transferu ani sam wybrany identyfikator nie przesądzają, że każdy działający proces załadował to wydanie. Zobacz [Przypnij lokalny stos](./releases.md#pin-a-local-stack), aby poznać granice działania CLI oraz odzyskiwania danych.

### Logi {#logs}

Globalna przeglądarka obejmuje lokalne i replikowane logi aplikacji. Wybierz konkretny
identyfikator aplikacji oraz, opcjonalnie, zdalny węzeł z rejestru. Domyślnie wyświetlany pozostaje
log demona; wybranie **All Apps** usuwa ten filtr aplikacji.

**Nodes → Diagnostics → Running on this node → Logs** przekazuje zarówno aplikację,
jak i węzeł z rejestru do `/logs?app=…&node=…`. Działa to także w przypadku aplikacji, których
projekt produkcyjny nie widnieje w rejestrze na maszynie lokalnej. Ta sama diagnostyka
pokazuje ocenę kondycji każdej aplikacji oraz poszczególne testy kontrolne, niezależnie od
statusu procesu: działający proces wciąż może mieć nieprawidłowo funkcjonującą kolejkę poczty.

Diagnostyka raportuje transport RPC, uwierzytelnianie, aktualność sygnału heartbeat oraz czasy ponawiania niezależnie od zaległości replikacji i potwierdzeń. Błędy odczytu zachowują swoją przyczynę, zamiast wyglądać jak pusta kolejka lub niesprawdzony węzeł. Naprawy historyczne pokazują oddzielne liczby zweryfikowanych i przywróconych wpisów; nieczytelny dziennik uzgadniania pozostaje ostrzeżeniem. Ta sama interpretacja jest dostępna przez polecenie `omnitron node check <id>`; zobacz [diagnostykę operacyjną](./diagnostics.md#rpc-connection-and-replication).

Diagnostyka oddziela kanał replikacji od opcjonalnego przekaźnika telemetrii.
Każdy zaktualizowany węzeł udostępnia swoją obserwację przekaźnika: kontroler może raportować lokalny
agregator bazy danych, natomiast worker jawnie raportuje **not applicable** i wskazuje na
trwałą replikację. Brakujący punkt końcowy na starszym backendzie pozostaje w stanie **unavailable**,
podobnie jak błędy uwierzytelniania i łączności. CLI i Console interpretują ten sam
kontrakt; brak danych nigdy nie staje się zmyślonym odczytem wskazującym na dobrą kondycję lub zerowe straty.

Tryb na żywo odpytuje `OmnitronLogs.streamLogs`; zakresy czasu i starsze strony korzystają
z `queryLogs`. Oba tryby stosują te same filtry węzła, aplikacji, poziomu i etykiet.
Paginacja historii zamraża obie granice (`from` i `to`) i ponownie odczytuje wiersz
graniczny na każdej stronie; jeśli historia przesunie się pod kursorem, Console wyświetla
monit o odświeżenie zamiast pomijać lub duplikować wpisy. Czyszczenie filtrów
zachowuje wybrane parametry URL projektu i stosu. Pola wyszukiwania aplikacji, węzła i treści komunikatu pozostają widoczne. Przycisk **Filters** rozwija etykiety,
poziomy, zakresy czasu oraz polecenie CLI gotowe do skopiowania; licznik przy nim pokazuje aktywne grupy zaawansowanych
filtrów nawet wtedy, gdy panel jest zwinięty. Zwinięcie tego panelu nie resetuje zapytania.
Na wąskich ekranach komunikaty zajmują osobny wiersz i rozwijają się klawiszem Enter, spacją lub
wskaźnikiem, w tym także wpisy bez ustrukturyzowanych metadanych. Kolory tekstu i poziomów ważności
dostosowują się do aktywnego motywu jasnego lub ciemnego.
Wyszukiwanie dopasowuje dosłowny tekst komunikatu w zapisanych rekordach. Filtr poziomu dopasowuje każdy wybrany poziom dokładnie — zarówno w widoku na żywo, jak i historycznym. Wybierz `unknown`, aby znaleźć komunikaty, których źródło nie dostarczyło rozpoznawalnego poziomu ważności. Aby uzyskać to samo filtrowanie na zdalnym węźle, użyj `omnitron logs <app> --node <node> --level unknown`. Hierarchiczny filtr CLI, taki jak `--level warn`, uwzględnia również wyższe poziomy ważności. Rozwiń wiersz, aby sprawdzić węzeł źródłowy i ustrukturyzowane metadane.

Przycisk kopiowania udostępnia polecenie `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
dla wybranego zakresu aplikacji i węzła. Filtry wyszukiwania, poziomu oraz czasu nie są
uwzględnione w tym bazowym poleceniu; flaga CLI `--grep` przyjmuje wyrażenie regularne.

### Metryki {#metrics}

Widok **Metrics** wykorzystuje wykresy Prism dla użycia CPU i pamięci rezydentnej, z oknami
5-minutowym, 15-minutowym i 1-godzinnym. Przedziały agregacji to odpowiednio średnie
10-sekundowe, 30-sekundowe i 1-minutowe. Etykiety czasu używają lokalnej strefy czasowej przeglądarki; wartości w bajtach
korzystają z jednostek binarnych (KiB, MiB, GiB). Zużycie CPU nie jest ograniczane do 100%.

W przestrzeni systemowej karty podsumowują procesy kontrolera. W projekcie zliczają aplikacje w wybranych stosach, korzystając z tego samego inwentarza co **Applications**. Dane historyczne zachowują tożsamość metryki, aplikacji oraz
węzła raportującego. Aliasy zdalnych stosów są rozwiązywane na podstawie wdrożeń stosów
i rejestru węzłów; pasująca nazwa aplikacji na innej maszynie nie jest
uwzględniana. Domyślnie wyświetlane są sumy dla aplikacji; serie dla procesów potomnych są opcjonalne i
nie mogą być doliczane do sum procesu nadrzędnego.

- Wybierz etykietę serii wskaźnikiem lub klawiaturą, aby ją ukryć albo pokazać.
- **Data** otwiera przewijaną klawiaturą tabelę z najnowszą wartością, średnią, wartością szczytową, liczbą
  próbek oraz czasem ostatniej próbki. Średnia i wartość szczytowa opisują zwrócone przedziały agregacji, a nie surowe
  ekstrema na poziomie pojedynczych zdarzeń.
- Brakujące przedziały przerywają linię wykresu. Puste okno i nieudane zapytanie mają różne
  stany; nieudane odświeżenie zachowuje poprzedni wykres wraz z widocznym ostrzeżeniem.
- Przełącznik **Live** steruje odpytywaniem co 10 sekund. Ręczne odświeżenie pozostaje dostępne. Zmiana
  zakresu lub okna jednorazowo wczytuje wybrane dane nawet wtedy, gdy tryb Live jest wstrzymany.
- Przyjmowanie logów odbywa się jawnie w skali całego demona. Opcjonalny panel **Log store** pokazuje
  skumulowane liczniki dla wszystkich projektów, niezależnie od wybranego okna czasowego.
  Skanowanie magazynu uruchamia się wyłącznie wtedy, gdy panel jest rozwinięty — automatycznie najwyżej raz na minutę.

Użyj [kreatora pulpitów](#dashboard-builder) w dowolnej przestrzeni roboczej, aby komponować panele.
Jego wykresy CPU i pamięci korzystają z tych samych zapisanych obserwacji co strona **Metrics** projektu.

### Topologia {#topology}

Akcja **Workspace** otwiera [edytor docelowej topologii](./topology.md): wersjonowane szkice,
walidację rozmieszczenia, dowody połączeń oraz zatwierdzanie po przeglądzie. Zaakceptowane konfiguracje docelowe
są oddzielone od konfiguracji wdrożeń i restartów; edytor nie wykonuje
migracji w środowisku uruchomieniowym.

`/topology` to diagram wdrożenia zbudowany na podstawie `OmnitronProject.listStacks`,
`OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`,
`OmnitronDaemon.list` / `status` oraz `OmnitronInfra.listContainers`. Pokazuje on
maszyny, aplikacje, udostępnione usługi oraz bramę wybranego stosu.
Krawędzie reprezentują zadeklarowaną własność usług lub zależności, a nie zaobserwowany ruch
sieciowy. Niekompletny odczyt jest jawnie oznaczony.

Graf otwiera się w czytelnej skali (100%, gdy mieści się jedna karta), zamiast
zmniejszać całe wdrożenie tak, aby zmieściło się w oknie. Kompaktowe karty Prism pokazują nazwę,
stan i kluczowe odczyty; listy procesów, identyfikatory obrazów oraz pełna konfiguracja
pozostają w inspektorze. Grafy zależności używają pasów konsumentów i dostawców z wyraźnym korytarzem trasowania;
na wąskich ekranach przechodzą w układ jednokolumnowy. Grafy bez dowodów zależności
korzystają ze zwartej siatki. Inspektor Connections wyjaśnia podstawę każdego powiązania.

Pasek narzędzi zapewnia wyszukiwanie węzłów, widoki grafu i listy, powiększenie, blokadę położenia,
tryb pełnoekranowy oraz odświeżanie. **Fit graph** pokazuje wszystkie węzły. Kliknij wartość procentową, aby
wrócić do czytelnej skali. Przeciągaj płótno, aby przesuwać widok, wykonuj gest szczypania lub przytrzymaj
Ctrl/Command podczas przewijania, aby zmienić powiększenie. Gdy płótno ma fokus, klawisze strzałek przesuwają widok,
`+` i `-` zmieniają powiększenie, `0` dopasowuje cały graf, a `1` przywraca czytelny widok.
Minimapa ma margines wokół obszaru roboczego i pojawia się, gdy płótno ma
wystarczająco dużo miejsca, w tym również przy otwartym inspektorze.

Przeciągnij kartę, aby zmienić jej położenie. Karta posiadająca fokus porusza się za pomocą klawiszy strzałek. Przytrzymaj
Shift, aby przesuwać ją o większy krok. **Lock node positions** zapobiega przypadkowemu przesunięciu.
Ułożenie zachowuje się między cyklami odpytywania i przeładowaniami w tej przeglądarce dla wybranego
projektu i stosu. **Arrange nodes** czyści zapisane położenia i przywraca
układ responsywny. Wyszukanie lub wybranie węzła przenosi go w obszar widoku w
czytelnej skali. Przesunięcie karty zmienia wyłącznie jej pozycję na mapie.

Zadeklarowane powiązania korzystają z osobnych portów i omijają karty znajdujące się na drodze. Współdzielone
zależności biegną oddzielnymi torami. Połączenia między kartami w tej samej kolumnie
wykorzystują wolną przestrzeń obok nich. Na szerokich płótnach grupy wdrożeniowe są układane obok
siebie. Wąskie ekrany prezentują jedną kolumnę. Wybierz węzeł, aby podświetlić jego bezpośrednie powiązania, lub wybierz **Focus links**,
aby je wyizolować. Otwórz **Connections**, aby zobaczyć zapisane dowody powiązań. Jeśli jakaś karta
zasłania trasę połączenia, jej relacja pozostaje dostępna na tej liście.

Wybranie węzła otwiera inspektor obok grafu w szerokich oknach oraz panel modalny
w wąskich oknach. Zakładki Prism udostępniają dostępne sekcje przeglądu, połączeń, konfiguracji, metryk
oraz logów. Historia użycia CPU i pamięci dla aplikacji lokalnych pochodzi z usługi metryk, a nie
z próbek wygenerowanych w chwili otwarcia panelu. Odczyty aktualizują się wraz z odpytywaniem; zmiana
zakresu czyści poprzedni wybór. Nieznana pojemność hosta nie jest renderowana jako wskaźnik.
Lokalne elementy sterujące cyklem życia podlegają uprawnieniom Console; zdalnymi aplikacjami nadal
zarządza się przez posiadający je stos.

### Kontenery {#containers}

`/containers` w przestrzeni roboczej Omnitron pokazuje inwentarz Docker tego kontrolera,
w tym kontenery płaszczyzny sterowania i nieprzypisane kontenery. W projekcie widok
**All stacks** pokazuje lokalne kontenery należące do tego projektu oraz łącza do jego
zdalnych stosów. Wybór lokalnego stosu zawęża tabelę do przypisanych mu w rejestrze
etykiet własności. **Local total** zlicza wiersze w tym zakresie.

Wybranie stosu zdalnego lub klastrowego pokazuje infrastrukturę tylko do odczytu pogrupowaną według
węzła, z tymi samymi obserwacjami co na stronie szczegółów stosu. Każdy dostępny wiersz
pokazuje usługę i kontener wraz z zaraportowanymi portami, cyklem życia, kondycją i
konfiguracją. Węzeł może zaraportować pusty inwentarz. Niedostępny inwentarz pokazuje swój
zakres pokrycia oraz ewentualny zgłoszony powód. Rozwiń **Configured services**, aby sprawdzić
deklaracje, których stan uruchomieniowy nie został jeszcze zaobserwowany.

Bezpośrednie wejście wczytuje brakujące lokalizacje stosów za pośrednictwem współdzielonego magazynu projektu.
Nieznane lokalizacje pokazują stan ładowania; nieudane odczyty wyjaśniają przyczynę błędu i oferują
opcję Retry. Strona nigdy nie traktuje niedostępnych metadanych stosu jako dowodu na to, że nie istnieją żadne zdalne
stosy. Pasek stanu odpowiada za dalsze odświeżanie, a równolegli odbiorcy współdzielą
jedno żądanie.

Inwentarz pokazuje zaobserwowany status, obraz, kondycję, opublikowane porty oraz zakres.
Wartość **Not reported** nie potwierdza prawidłowej kondycji. Logi można przeglądać bezpośrednio z wiersza. Uruchamianie, zatrzymywanie,
usuwanie oraz ładowanie logów pokazują postęp na danym kontenerze i zapobiegają
równoległym duplikatom akcji. Po żądaniu dotyczącym cyklu życia Console odświeża
zaobserwowany inwentarz, zanim odblokuje kolejną akcję. Przekroczenie limitu czasu lub rozłączone RPC
oznacza, że potwierdzenie jest niedostępne: operacja mogła się już zakończyć.
Console sygnalizuje tę niepewność i nigdy nie ponawia mutacji automatycznie. Jeśli
odświeżenie również się nie powiedzie, tabela zachowuje ostatni inwentarz wraz z osobnym błędem
odczytu; przed ponowieniem należy sprawdzić bieżący stan. Pozostałe błędy zachowują
zgłoszony powód. Akcje cyklu życia nadal podlegają rolom i własności. Wskaźnik **Read only**
wyjaśnia ograniczenia klastra lub platformy; ustaw na nim fokus, aby poznać powód.

### Wdrożenia {#deployments}

Otwórz **Deployments** w przestrzeni systemowej, aby zobaczyć transfery i odnotowane uruchomienia we wszystkich projektach. Wybierz projekt lub stos, aby zawęzić tabelę. Zapisany stos o znanym właścicielu prowadzi łączem do tego stosu w projekcie. Otwórz **Stacks**, aby sprawdzić jego bieżący stan, **Releases**, aby wybrać kompilację, lub **Audit**, aby przejrzeć pełną historię zdarzeń.

Domyślna tabela pokazuje najnowsze odnotowane uruchomienie dla każdego stosu, wraz ze
źródłem, aktorem oraz wydaniem, jeśli zostały zapisane. Nie dowodzi to jednak, co działa obecnie.
Osobna tabela starszych aplikacji zachowuje wcześniejsze rekordy, których żądane etykiety
wersji i statusy powodzenia nie potwierdzały wdrożenia artefaktu. Dawna ścieżka
mutacji jest wyłączona zarówno w RPC, jak i w Console; do wdrażania lub powrotu do poprzedniego wydania
używaj przepływu wydań i stosów.

Obserwacje transferów podążają za wybranym projektem i stosem, wliczając zaimportowane
konfiguracje. Każdy wiersz pokazuje węzeł, aplikację, ostatnią fazę oraz komunikat diagnostyczny.
**Transfer details** ujawnia identyfikator operacji, czas obserwacji oraz ewentualny identyfikator
wydania. Nieaktualna lub przerwana obserwacja wskazuje, że status zakończenia jest nieznany.
Wcześniejsze kontrolery mogą zwracać nieprzypisane obserwacje, które mają osobną
rozwijaną listę. Strona pobiera wyłącznie widoki dozwolone dla bieżącego użytkownika.
CLI udostępnia te same obserwacje za pomocą polecenia `omnitron stack progress`.

### Alerty {#alerts}

Otwórz **Alerty** w nawigacji globalnej, aby wyświetlić alerty ze wszystkich przestrzeni roboczych.
Gdy pasek stanu pokazuje liczbę wyzwolonych alertów, wybierz ją, aby przejść bezpośrednio do sekcji **Aktywne alerty** pod adresem `/alerts#firing`. Działa to również z poziomu przestrzeni roboczej projektu. Link na pasku stanu wymaga uprawnień do odczytu podsumowania alertów, aktywnych alertów oraz reguł.

Powiadomienia na pulpicie i dźwiękowe korzystają z uprawnienia do odczytu aktywnych alertów. Pierwszy pomyślny odczyt zapisuje listę alertów, które są już wyzwolone. Kolejne alerty o poziomie ważności równym lub wyższym od wybranego w **Ustawieniach** mogą wysyłać powiadomienia z dowolnej strony, w tym z karty działającej w tle. Cofnięcie dostępu lub wylogowanie odrzuca oczekujące odczyty. Nowo autoryzowana sesja rozpoczyna się z własną listą aktywnych alertów.

Lista aktywnych alertów wyświetla maksymalnie 100 najnowszych wyzwolonych alertów wraz z ich poziomem ważności, komunikatem i czasem wyzwolenia. Potwierdzony alert pozostaje na liście do momentu jego rozwiązania. Jeśli alerty wygasną przed otwarciem linku, sekcja informuje o braku aktywnych alertów. Potwierdzenie alertu oraz edycja jego reguły wymagają odpowiednich uprawnień.

### Potoki {#pipelines}

Otwórz **Potoki**, aby edytować definicje, oraz **Uruchomienia**, aby sprawdzić kroki zapisanego uruchomienia. Od wersji 0.4.13 wybrana przestrzeń robocza filtruje definicje według ich bieżących celów, a uruchomienia według celów zapisanych w momencie przyjęcia. Definicja z celami w kilku stosach pojawia się w każdej pasującej przestrzeni roboczej. Starsze potwierdzenie zawierające wyłącznie projekt pojawia się w widoku **Wszystkie stosy** dla tego projektu. W przerwanym uruchomieniu użyj **Sprawdź zdalne potwierdzenia**, aby zweryfikować cel, lub **Kontynuuj pozostałe kroki**, aby wznowić zweryfikowane prace.

### Ślady {#traces}

`/traces` — przeglądarka śladów rozproszonych. Lista śladów z filtrami,
wykres kaskadowy pojedynczego śladu, widok mapy usług. Obsługiwane przez
`OmnitronTraces`.

### Węzły {#nodes}

`/nodes` — inwentarz węzłów floty. Dla każdego węzła:
- Stan, nazwa hosta, znacznik czasu ostatniej aktywności.
- Pasek czasu pracy (90 dni z zielonymi/żółtymi/czerwonymi segmentami — obsługiwany przez
  `getUptimeBar`).
- Czas ostatniego odnotowanego sprawdzenia kondycji odświeża się wraz ze stanem węzła, niezależnie od wolniejszej agregacji historycznej. Niedostępny odczyt historii zachowuje ostatnie dane i wyświetla ostrzeżenie.
- Test łączności SSH.
- Akcje dla węzła: opróżnij (drain), usuń, edytuj.
- Edycja hosta, portu SSH, użytkownika lub metody uwierzytelniania węzła czyści wszystkie wpisane szkice poświadczeń SSH i blokuje przycisk **Zapisz** do momentu jawnego wybrania klucza z listy lub hasła dla nowego miejsca docelowego; wykryte klucze nigdy nie są wybierane automatycznie. Zmiana nazwy węzła zachowuje jego zapisane poświadczenia. Zastąpienie zaszyfrowanego klucza wymaga podania nowego hasła (passphrase) lub jawnego zaznaczenia opcji usunięcia zapisanego hasła. Utrata dostępu do wykrywania kluczy czyści wyłącznie pola klucza i hasła.
- **Diagnozuj** raportuje uczestnictwo w klastrze oraz operacje odbiorcy ogłaszane przez ten backend. Brak informacji o uczestnictwie ze starszego demona jest wyświetlany jako stan nieznany.

W sekcji **Węzły → Zarządzane aktualizacje backendu** administrator wybiera kompilację oraz
kolejność serwerów. **Przygotuj z katalogu kontrolera** dystrybuuje pasujące zapieczętowane środowisko wykonawcze
na każdy serwer. Przygotowanie natychmiast zwraca link i pokazuje postęp
kwalifikacji. Sprawdź kandydata, właściciela oraz cel wycofania (rollback) dla każdego serwera przed wybraniem
**Zastosuj zweryfikowany plan**. Obserwatorzy mogą ponownie otworzyć potwierdzenie, aby zobaczyć, co zostało ukończone i
w którym miejscu wykonanie zostało zatrzymane. Zobacz [przekazanie floty](./backend-handoff.md#upgrade-a-fleet-of-managed-backends),
aby poznać szczegóły przygotowywania artefaktów, polecenia CLI oraz procedury odzyskiwania.

### Kopie zapasowe {#backups}

Otwórz **Infrastruktura → Kopie zapasowe** (`/backups`, zakres systemowy), aby sprawdzić pokrycie
kopiami zapasowymi, wpisy archiwów i potwierdzenia operacji bez wykonywania mutacji. Strona
wymaga co najmniej jednego z uprawnień: `OmnitronBackups.getBackupStatus`,
`OmnitronBackups.listBackups` lub `OmnitronBackups.listOperations`. Każda karta ładuje się
niezależnie po otwarciu, posiada ręczny przycisk **Odśwież** i ukrywa poprzednie wiersze
w przypadku niepowodzenia odczytu:

- **Pokrycie** (`getBackupStatus`): ostrzeżenia o wstrzymaniu przyjmowania lub niepotwierdzonych operacjach,
  skonfigurowane harmonogramy (następne uruchomienie, wynik ostatniego przebiegu, liczba błędów,
  pominięć i wykluczeń), zaplanowane wykluczenia oraz pokrycie dla poszczególnych stosów.
- **Archiwa** (`listBackups`): tabela z możliwością wyszukiwania według pochodzenia, bazy danych, zasobnika (bucket) lub
  identyfikatora archiwum z datą UTC i rozmiarem, wyraźnie oznaczająca starsze nieodnotowane pochodzenia
  oraz zakres zawartości obiektów.
- **Operacje** (`listOperations`): oczekujące i zweryfikowane potwierdzenia kopii zapasowych/przywracania,
  w tym identyfikatory operacji oraz stany `Reviewed · outcome still unknown`.

Wyświetlane wpisy archiwów i nazwy harmonogramów pochodzą z indeksu kontrolera; nie
weryfikują one osiągalności miejsca docelowego ani nie potwierdzają gotowości do przywrócenia. Użyj
[`omnitron backup`](./cli.md#backups) do wykonywania mutacji i odzyskiwania operacyjnego.

### Projekty {#projects}

`/projects` — lista zapisanych projektów. Dodawanie / skanowanie / usuwanie
projektów. Przełącznik w nagłówku wyświetla te projekty.

### System {#system}

Otwórz `/system`, aby sprawdzić hosta, na którym działa demon. Pole **Host** wybiera podłączonego demona lub zapisany węzeł sieci mesh, gdy Twoja rola zezwala na zdalne odczyty. Wybrany węzeł oraz karta szczegółów znajdują się w adresie URL. Każdy odczyt identyfikuje raportującego hosta, czas zebrania oraz czas trwania. Tryb **Na żywo** odpytuje co pięć sekund, gdy karta jest widoczna. Wstrzymaj go, aby porównać wartości, lub użyj **Odśwież migawkę systemu**, aby wykonać pojedynczą obserwację.

W wersji Omnitron 0.4.15 przycisk **Sprawdź pamięć masową** otwiera odczyty sprzętowe, gdy wybrany host zgłasza usterkę. Na karcie **Pamięć masowa** stan sprzętu i pojemność systemu plików pozostają widoczne niezależnie. Możesz sprawdzić, ilu członków lustra (mirror) jest zsynchronizowanych, nawet gdy system plików ma dużo wolnego miejsca. Zobacz [Diagnozowanie zdegradowanego lustra](diagnostics.md#host-storage-health).

Kontroler prosi wybrany węzeł o własną migawkę za pośrednictwem uwierzytelnionej sieci mesh. Obie strony muszą obsługiwać ten odczyt. Jeśli starszy węzeł odrzuci poświadczenia mesh, strona wskazuje nazwę węzła oraz uprawnienie do sprawdzenia. Obserwator (`viewer`) może wybrać węzeł. Poświadczenie węzła może odpowiadać wyłącznie za własnego hosta.

Obciążenie CPU, przydzielona pamięć, najbardziej zapełniony punkt montowania oraz przepustowość sieci tworzą zwięzłe podsumowanie. Karta **Przegląd** zawiera czas pracy hosta i demona, pamięć procesu, raportowaną kompilację oraz rozwijane obciążenie poszczególnych rdzeni. Karta **Pamięć masowa** wymienia wszystkie raportowane punkty montowania według wykorzystania wraz z dostępnymi bajtami. Karta **Sieć** wymienia raportowane interfejsy zewnętrzne z obiema rodzinami IP oraz prędkością łącza. Na zaktualizowanych węzłach równorzędnych (peerach) przepływność sumuje aktywne interfejsy zewnętrzne po uzyskaniu próbek. Starsze węzły równorzędne raportują swój pierwotny zakres próbkowania sieci.

Częściowa migawka wymienia każdy brakujący kolektor oraz przyczynę jego braku. Niedostępny węzeł równorzędny zachowuje swoją ostatnią obserwację wraz z ostrzeżeniem. Przełączenie hosta czyści poprzedni odczyt. Migawka starsza niż 15 sekund jest oznaczana jako nieaktualna. Zdalny zegar wyprzedzający o ponad 15 sekund jest raportowany osobno. CLI i agenci mogą uzyskać tę samą migawkę za pomocą polecenia `omnitron --json system --node <id>`.

### Kreator pulpitów {#dashboard-builder}

Otwórz `/dashboard-builder`, wybierz pulpit, a następnie kliknij **Edytuj układ**. **Dodaj panel** pozwala wybrać liczbę aplikacji i sumy zasobów, zachowaną historię CPU lub pamięci, awarie i restarty, środowisko wykonawcze kontrolera albo wyzwolone alerty. Ustaw tytuł, szerokość i opcjonalną dokładną nazwę aplikacji. Panel aplikacji podąża za wybranym projektem i stosem. Panele kontrolera jawnie określają swój zakres.

Użyj opcji panelu, aby go edytować, przesunąć wcześniej lub później albo usunąć. Akcje te działają z poziomu klawiatury. Karty układają się w pojedynczą kolumnę na wąskich ekranach. Akcja **Dane** na wykresie otwiera stojące za nim dokładne obserwacje. Wykresy historyczne wykorzystują zachowane próbki z ich oryginalnymi znacznikami czasu. Brakujące próbki pozostawiają luki. Niedostępne źródło lub brak uprawnień pojawia się na panelu, którego dotyczy problem. Nieudane żądanie alertów nie może zostać zamienione na zerową liczbę.

Gdy tryb **Na żywo** jest wstrzymany, wybranie innego źródła danych lub okna historii odczytuje je jednokrotnie. **Odśwież** wysyła żądanie kolejnej obserwacji.

**Opcje pulpitu → Ustawienia** zmienia nazwę, interwał odświeżania oraz okno historii. **Nowy pulpit** tworzy pustą tablicę. **Duplikuj** tworzy niezależny układ. **Eksportuj układ** i **Importuj układ** przesyłają wersjonowany plik JSON między przeglądarkami. Import weryfikuje układ i tworzy oddzielny pulpit. Zmiany układu są zapisywane w tej przeglądarce. Jeśli pamięć masowa przeglądarki odmówi zapisu, wyeksportuj układ sesji przed zamknięciem. Dokument zawiera definicje paneli i filtry. Pomiary i uprawnienia pochodzą z odbierającej Konsoli.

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
`omnitron_token` (za pośrednictwem `SessionTokenStorage` z pakietu Prism). Wylogowanie
czyści go i wywołuje `OmnitronAuth.signOut({ sessionId })`. Metody
`signIn`, `validateToken`, `validateSession`, `refreshSession` oraz `signOut` deklarują anonimowy dostęp transportowy. Identyfikatory sesji pozostają poświadczeniami na okaziciela (bearer); uwierzytelnione wylogowanie dodatkowo sprawdza własność.

## RBAC w interfejsie użytkownika {#rbac-in-the-ui}

Aplikacja internetowa korzysta z trzech ról ludzkich demona (`viewer`, `operator`, `admin`) poprzez `OmnitronAccess.describe()`. Odpowiedź jest budowana na podstawie aktywnych dekoratorów RPC oraz reguł autoryzacji. W przeglądarce nie ma niezależnie utrzymywanej macierzy ról.

| Obszar | Zachowanie |
| --- | --- |
| Nawigacja i chronione strony | Wyświetlane tylko wtedy, gdy przyznano powiązaną metodę odczytu (`/audit` wymaga zarówno `OmnitronAudit.available`, jak i `OmnitronAudit.list`; projektowy widok `/pipelines` wymaga `OmnitronPipelines.listWorkspace`; `/backups` wymaga dowolnego uprawnienia odczytu `OmnitronBackups`) |
| Kontrolki i okna dialogowe mutacji | Ukrywane w przypadku braku odpowiednich uprawnień RPC |
| Dostęp (Access) | Pokazuje uprawnienia metod bieżącego konta; kontrolki kont administratorów wymagają własnych uprawnień |
| Przestrzeń robocza SSH | Wyłącznie dla administratora, z weryfikacją aktywnej sesji i własności przy każdej operacji |
| Ustawienia | Preferencje bieżącego konta/sesji oraz zmiana hasła |

`useAccess()` oraz `Can` korzystają z typowanych uprawnień `service.method`; `AccessBoundary` używa punktu wejścia uwierzytelniania Prism opartego wyłącznie na strażnikach (guard-only). Brakująca lub nieudana weryfikacja nie przyznaje żadnych uprawnień. Demon niezależnie egzekwuje każde żądanie. Zobacz [Dostęp do Konsoli](./access.md), aby poznać ograniczenia i punkty rozszerzeń.

## Przepływ zdarzeń w czasie rzeczywistym {#real-time-event-flow}

Aplikacja internetowa wykorzystuje `OmnitronEvents` do aktualizacji na żywo:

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

Konsola używa dwóch warstw transportowych dla jednego API Netron. Typowane wywołania, takie jak `OmnitronLogs.queryLogs` i `OmnitronNodes.getKernelRollout`, korzystają z transportu HTTP pod adresem `/netron/`. Zdarzenia push wykorzystują transport WebSocket pod adresem `/ws`. Przeglądarka uwierzytelnia swój punkt równorzędny (peer) Netron i subskrybuje zdarzenia za pośrednictwem `OmnitronEvents`.

Aplikacja internetowa subskrybuje przez pojedynczego klienta `DaemonWsClient`
(`src/netron/ws-client.ts`), który zasila współdzielony magazyn czasu rzeczywistego.
Pasek stanu utrzymuje subskrypcję przez cały czas działania uwierzytelnionej Konsoli,
w tym przy bezpośrednim przejściu do sekcji Dostęp, Pliki lub Terminal. Subskrypcje stron współdzielą
to samo połączenie; opuszczenie strony nie rozłącza paska stanu.

**Na żywo** oznacza, że zarówno uwierzytelnianie, jak i subskrypcja zdarzeń zakończyły się powodzeniem.
**Odpytywanie** oznacza, że mechanizm push jest niedostępny, a aktualizacje dostarcza ograniczone odpytywanie.
Zwolnienie ostatniego konsumenta natychmiast resetuje stan połączenia; wcześniej
połączona strona nie może pozostawić po sobie nieaktualnego wskaźnika Live. Wylogowanie i unieważnione
sesje zamykają swoje subskrypcje. Zasady te dotyczą każdej autoryzowanej roli.

## Tryby budowania i uruchamiania {#build--run-modes}

### Tryb deweloperski {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klient RPC używa względnego `baseUrl`, dlatego serwer deweloperski Vite
przekierowuje dla niego ruch do demona (zobacz `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP demona) oraz `/ws` → transport
WebSocket Netron demona na porcie `:9802`. Demon musi być już
uruchomiony (`omnitron up`).

Serwer deweloperski celowo działa na porcie `9810`, poza zakresem `9800`–`9803`.
Wcześniej próbował zająć port `9802` — port WebSocket demona — przez co nie mógł
się uruchomić, gdy działał demon, z którym ma się komunikować,
a jego własne proxy `/ws` wskazywało na niego samego. Zaloguj się tym samym kontem, którego używasz w
kompilacji produkcyjnej — migracja `001_initial_schema` przy pierwszym uruchomieniu demona tworzy pojedynczego
użytkownika `admin` z hasłem `admin`, a hasło to
musi zostać zmienione w Ustawienia → Bezpieczeństwo przed udostępnieniem na zewnątrz. Uruchomienie Console wraca do interfejsu loopback, dopóki to domyślne hasło startowe jest w użyciu. Węzeł nadrzędny odmawia publicznej rejestracji TCP/HTTP/WebSocket, dopóki weryfikacja poświadczeń nie potwierdzi, że domyślne dane startowe nie są już akceptowane; niedostępność tej weryfikacji również blokuje publikację.

### Kompilacja produkcyjna {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Skompilowana paczka trafia do `webapp/dist/`. **Nie** jest ona serwowana
bezpośrednio przez demona — `omnitron webapp start` uruchamia kontener
`omnitron-nginx`, który montuje `dist/`, serwuje go na porcie
`:9800` i działa jako odwrotne proxy z `/netron/*` na nasłuch HTTP demona
(`:9801`) oraz z `/ws` na jego transport WebSocket (`:9802`).

Działający kontener nginx może bezpośrednio odczytywać ten katalog. Aby przeprowadzić walidację
w czasie, gdy Console obsługuje ruch, użyj [izolowanej kompilacji](#publishing-console-updates)
z katalogu głównego repozytorium Omni. Katalog wyjściowy musi być nowy.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktywuj backend i frontend razem, gdy zmiana dodaje usługi RPC.
`OmnitronAccess` oraz `OmnitronTerminal` są rejestrowane podczas uruchamiania węzła nadrzędnego;
samo skopiowanie zasobów przeglądarkowych nie może ich aktywować. Zaplanuj restart demona z uwzględnieniem
nadzorowanych obciążeń, zweryfikuj nowe usługi przez CLI, a następnie przełącz
serwowane zasoby. Zachowaj poprzedni frontend na potrzeby wycofania zmian.

Przed restartem zapisz status każdej aplikacji oraz stan procesów potomnych,
a nie tylko zagregowaną liczbę procesów online. Sprawdź, czy natywne pliki wykonywalne nadal istnieją,
czy zainstalowany graf zależności rozwiązuje docelową instancję Titan oraz
czy niezmienne sprawdzenia środowiska uruchomieniowego kończą się powodzeniem. Długo działające procesy mogą pozostawać zdrowe
nawet wtedy, gdy ich zależności na dysku stały się niekompatybilne z nowym uruchomieniem.

Zachowaj poprzedni backend, frontend, konfigurację, spójną migawkę bazy danych,
pliki blokad oraz faktyczne artefakty zależności. Sama rewizja źródeł lub
manifest skrótów nie odtworzą niezarchiwizowanego środowiska uruchomieniowego powiązanego dewelopersko.
Nie zastępuj starego skrótu integralności eksperymentu, aby dopuścić nowe zależności;
zarejestruj odrębną kontynuację i zachowaj jej poprzednie wyniki.

Po aktywacji zweryfikuj efektywne uprawnienia za pomocą `omnitron access show`,
porównaj każdy wcześniej działający proces ze stanem bazowym i oprócz statusu procesu
sprawdź kondycję aplikacji. Przetestuj widoki administratora, operatora i obserwatora,
unieważnianie sesji oraz niezależnie zweryfikowane połączenie SSH. Upewnij się, że
zmiany zaufania i zdarzenia cyklu życia terminala pojawiają się w dzienniku Audit. Po weryfikacji usuń tymczasowe
konta testowe i zamknij testowe powłoki.

### Otwieranie aplikacji webowej {#open-the-webapp}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron webapp build` | Kompiluje paczkę (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Uruchamia kontener `omnitron-nginx` serwujący pliki statyczne i bramkę (`-f`/`--force` tworzy go ponownie) |
| `omnitron webapp stop` | Zatrzymuje i usuwa kontener nginx |
| `omnitron webapp status` | Raportuje, czy kontener konsoli działa i jest zdrowy |
| `omnitron webapp open` | Otwiera działającą aplikację webową w przeglądarce systemowej (najpierw ją uruchamia, jeśli jest zatrzymana) |

Wszystkie polecenia cyklu życia Console obsługują `--json`, zwracając jeden ustrukturyzowany wynik bez
opisowego tekstu postępu. Niepowodzenie kolejnego kroku po udanym uruchomieniu jest raportowane jako
`outcome: "applied"`, zamiast sugerować, że Console została ponownie zatrzymana.
Użyj `omnitron --json webapp status`, aby sprawdzić obserwowany stan kontenera;
zobacz [Wyjście CLI i wyniki cyklu życia](./cli.md#webapp-console-ui).


## Przełącznik projektów {#project-switcher}

Nagłówek wyświetla przestrzeń roboczą wskazywaną przez bieżący adres URL. Użyj menu przestrzeni roboczej, aby wrócić do projektu. Otwarcie odnośnika do innego projektu przenosi do właściciela zasobu, nawet w nowej karcie. Przycisk Wstecz w przeglądarce wraca do poprzedniego adresu oraz jego filtra stosu.

## Puste i niedostępne dane {#empty--error-states}

Zakończona inwentaryzacja z zerową liczbą wpisów wyświetla stan pusty. Błąd początkowego odczytu
wyświetla komunikat błędu oraz akcję ponowienia próby. Gdy odświeżenie zawiedzie po
wcześniejszym sukcesie, strony zachowujące ostatnią obserwację oznaczają ją jako nieaktualną.
Odmowa dostępu czyści chronione odczyty w danym widoku. Spóźniona odpowiedź
z poprzedniego widoku nie może go ponownie wypełnić. Przed ponowieniem próby sprawdź bieżącą przestrzeń roboczą
oraz uprawnienia.

## Charakterystyka wydajnościowa {#performance-characteristics}

- **Dzielenie kodu (code-splitting)** — każda strona używa `React.lazy`.
- **HMR** — Vite + SWC; natychmiastowe w trybie dev.
- **Odpytywanie + push** — strony cyklicznie odpytują demona, a
  współdzielony magazyn czasu rzeczywistego `zustand` aplikuje wypychane zdarzenia; bez
  warstwy pamięci podręcznej TanStack/React Query.
- **WebSocket** dla subskrybentów `OmnitronEvents` — jedno
  gniazdo `DaemonWsClient` na kartę.

## Dodawanie nowej strony {#adding-a-new-page}

1. Umieść stronę w `src/pages/` i zarejestruj jej leniwie ładowaną trasę w `src/routes/index.tsx`.
2. Zadeklaruj zakres systemowy lub projektowy strony, wymagane uprawnienia RPC oraz obsługę filtra stosu w `src/routes/navigation.tsx`. Pasek boczny, paleta poleceń i strażnik tras odczytują tę samą definicję. Do odnośników prowadzących do zasobów używaj współdzielonego kreatora adresów URL przestrzeni roboczej.
3. Odczytuj dane przez typowaną usługę Netron w `src/netron/client.ts`. Wykorzystuj ponownie współdzieloną inwentaryzację dla danych projektu oraz `usePolledResource` dla odczytów odświeżanych niezależnie.
4. Przetestuj bezpośrednie wejście na trasę, przełączanie przestrzeni roboczych oraz rolę o najmniejszych uprawnieniach, która może korzystać ze strony.

## Antywzorce {#anti-patterns}

- **Przechowywanie sekretów w `localStorage`.** Przechowuj tam wyłącznie token uwierzytelniający;
  właściwym miejscem na faktyczne sekrety jest usługa `OmnitronSecrets` demona.
- **Odpytywanie zamiast subskrybowania.** Gdy `OmnitronEvents`
  już emituje daną zmianę, użyj jej — oszczędza to demonowi wielu
  zapytań RPC w obie strony.
- **Omijanie `AuthGuard`.** Każda chroniona trasa powinna znajdować się
  wewnątrz wrappera `<AuthGuard>`; doraźne sprawdzenia uwierzytelniania na poziomie pojedynczych stron
  z czasem się rozjeżdżają.
- **Bezpośrednie wywoływanie demona za pomocą `fetch`.** Korzystaj z typowanych
  proxy usług z `src/netron/client.ts` — przekazują one
  token bearer i zapewniają pełne typowanie end-to-end na podstawie obiektów DTO demona.

## Administracja SSH i rolami {#ssh-and-role-administration}

[Przestrzeń robocza SSH](./terminal.md) zapewnia niezależne karty terminala, widok podzielony, wyszukiwanie, podgląd wklejanej zawartości oraz współdzielony cykl życia CLI/backendu przez Xec. Ładuje się leniwie i po pierwszym użyciu pozostaje zamontowana podczas nawigacji.

[Dostęp](./access.md) prezentuje politykę działającego demona każdej roli ludzkiej. Administratorzy mogą tworzyć konta, zmieniać role i unieważniać sesje. Zmiany kont oraz ich wiersze audytu są zatwierdzane wspólnie; zapytania do katalogu kont nigdy nie zwracają skrótów haseł ani sekretów uwierzytelniania dwuskładnikowego.

## Kompaktowa nawigacja i przewijanie {#compact-navigation-and-scrolling}

Strony konsoli wykorzystują pojedynczą ścieżkę okruszków do określania bieżącej lokalizacji i nawigacji. Ukryty nagłówek pierwszego poziomu oraz tytuł karty przeglądarki zachowują nazwę strony na potrzeby dostępności. Nadrzędne elementy okruszków korzystają z routingu po stronie klienta, dzięki czemu przechodzenie między sekcjami zachowuje zamontowane przestrzenie robocze i ich sesje SSH. Akcje strony pozostają obok ścieżki okruszków, a nagłówki treści nadal identyfikują karty i podsekcje.

Aktywny element paska bocznego wskazuje sekcję, do której należy otwarty zasób. Nadrzędne okruszki prowadzą do wykazów, które operator może odczytywać. Przycisk Wstecz przeglądarki przywraca stronę odsyłającą wraz z jej pierwotną przestrzenią roboczą i filtrem.

Powłoka aplikacji zajmuje całą dostępną przestrzeń widoku. Jej nagłówek, nawigacja i pasek stanu pozostają w granicach okna, podczas gdy zwykłe strony przewijają się w głównym obszarze roboczym. Panele SSH oraz płótno topologii zarządzają własnym przewijaniem wewnętrznym. Na wąskich ekranach pasek stanu stopniowo ukrywa drugorzędne szczegóły, zachowując informacje o połączeniu i kondycji aplikacji. Tokeny motywu Prism dostarczają kolory tła terminala, tekstu, kursora oraz zaznaczenia.


### Informacje zwrotne dla operacji {#feedback-for-operations}

Działania wywołane przez użytkownika reagują natychmiast w miejscu wywołania akcji. Współdzielony komponent konsoli `OperationStatus` wyświetla nazwę operacji, odpowiedni kontekst oraz czas oczekiwania, a przyciski ładowania MUI zapobiegają wielokrotnemu wysłaniu żądania. Po dziesięciu sekundach status wprost informuje, że nadal trwa oczekiwanie na potwierdzenie. Są to wskaźniki oczekiwania, a nie szacunki postępu. Czytniki ekranu otrzymują status operacji bez odczytywania aktualizacji co sekundę, a preferencje ograniczonego ruchu są respektowane.

Z tego mechanizmu informacji zwrotnych korzystają: nawiązywanie i zamykanie połączeń SSH, otwieranie i zapisywanie plików, sterowanie transferami, zmiany kont i ról, importy stosów, odczyty, plany i zmiany topologii, zapisy definicji automatyzacji, czyszczenie wydań oraz ręczne odświeżanie węzłów. Błędy pozostają w oknie dialogowym lub przestrzeni roboczej, w której zlecono operację. Mutacje nie są automatycznie ponawiane. Przekroczenia limitu czasu żądania nie wolno opisywać jako dowodu, że operacja zdalna zakończyła się niepowodzeniem lub została anulowana.

Podczas odświeżania w tle bieżący autoryzowany widok może zachować ostatni pomyślny odczyt. Jawne odświeżenie pokazuje własny stan oczekiwania. Transfery zachowują postęp bajtów i plików przekazywany przez demona; wysyłanie oczekujące na publikację nie oznacza zakończenia operacji wyłącznie dlatego, że wszystkie bajty zostały przesłane.

Kontrakt projektowy dla każdej nowej akcji jest taki sam: natychmiastowe potwierdzenie przyjęcia, rzetelny stan oczekiwania, potwierdzony wynik albo błąd z możliwością podjęcia działania oraz szczegóły na żądanie. Podstawową informację zwrotną należy utrzymywać obok kontrolki inicjującej i unikać duplikowania banerów oraz okien dialogowych. Nieznany stan zakończenia jest odrębnym stanem — nigdy sukcesem ani zmyśloną wartością procentową. Fokus klawiatury i dostępne komunikaty statusu stanowią integralną część akcji, a nie dodatkowy tryb interakcji.

CLI oraz agenci muszą otrzymywać te same kategorie wyników i identyfikatory diagnostyczne co konsola. W protokole HTTP RPC stabilne kody liczbowe błędów rozróżniają odmowę dostępu (403), utratę tożsamości (401), konflikty (409) oraz niedostępność organu autoryzującego (503). Ani wskaźnik ładowania, ani angielski komunikat błędu nie stanowią kontraktu automatyzacji.

### Odczytywanie rozwiniętego zdarzenia dziennika {#reading-an-expanded-log-event}

Rozwinięte zdarzenie kontynuuje wybrany wiersz na jednej powierzchni, z wąskim akcentem poziomu i wyrównanym kontekstem oddzielonym cienkimi separatorami. Komunikaty wielowierszowe zachowują podziały wierszy, a długie tokeny zawijają się w obrębie widoku. W wąskich oknach komunikat przenosi się poniżej znacznika czasu, aplikacji i poziomu, a pola metadanych układają się pionowo.

Naciśnięcie klawisza **Enter** lub **Space** na wierszu rozwija go. **Escape** zwija zdarzenie i przywraca fokus do elementu rozwijającego. Pola aplikacji, czasy zdarzenia i przechwycenia, strumień źródłowy, ślad oraz etykiety pozostają czytelne bez otwierania karty JSON. Opcja **Raw event** udostępnia kompletny oryginalny rekord wraz z sekwencją przechwycenia i metadanymi odbioru. **Copy JSON** kopiuje ten rekord i zgłasza błąd schowka, oferując w zamian zaznaczalny tekst.

### Tabele, filtry i nakładki {#tables-filters-and-overlays}

Współdzielone komponenty `Table` i `AdminDataTable` z pakietu Prism zamykają przewijanie poziome wewnątrz `TableViewport`. Przeniesienie fokusu na nazwany obszar tabeli umożliwia przewijanie klawiaturą; wiersze z właściwością `onRowClick` obsługują także klawisze Enter i Space bez przechwytywania zagnieżdżonych linków ani przycisków. Paginacja pozostaje poza przewijanymi wierszami i dostosowuje swój układ, gdy kontener jest wąski. Właściwość `maxHeight` ogranicza wysokość wierszy, a nie paginacji. Konsola nadaje szerokim tabelom operacyjnym minimalną czytelną szerokość zamiast ściskać ich kolumny w obrębie okna.

Audyt to dostępna wyłącznie dla administratorów historia akcji płaszczyzny sterowania w obrębie wszystkich projektów; selektor przestrzeni roboczej nie zawęża jej zakresu. Filtry zasobu, akcji i aktora są jawne. Każdy wiersz wyświetla zwięzły znacznik czasu, akcję, wynik i aktora. Rozwinięcie wiersza kliknięciem albo klawiszem Enter lub Space pozwala odczytać dokładny czas, zasób, źródło oraz ustrukturyzowane szczegóły za pomocą tego samego mechanizmu renderowania pól co w dziennikach aplikacji. Klawisz Escape zwija szczegóły. Długie identyfikatory zawijają się wewnątrz wiersza.

Odznaki aktorów zachowują rozróżnienie między **Local client** (`omnitron-local`, CLI lub MCP dopuszczony przez prywatne gniazdo Unix), **System** (własna akcja demona), **Service** (inny podmiot płaszczyzny sterowania) oraz **User** (konto konsoli). Pełna zapisana tożsamość pozostaje dostępna w szczegółach; odznaka nie wymyśla nazwy użytkownika ani nie łączy odrębnych podmiotów.

**Load older** zamraża widoczną stronę i podąża za identyfikatorem ostatniego wpisu. Serwer rozstrzyga remisy znaczników czasu według ID i porównuje znaczniki czasu wewnątrz bazy PostgreSQL, dzięki czemu niższa precyzja znaczników czasu w języku JavaScript nie może prowadzić do pomijania rekordów. **Resume** lub **Refresh** wraca do najnowszej strony. Usunięty kursor wymaga odświeżenia; niedostępna historia nie jest przedstawiana jako pusta, poprawna ścieżka audytu. Ustrukturyzowane szczegóły mają ograniczony rozmiar, a dane uwierzytelniające są redagowane zarówno podczas zapisu, jak i odczytu, włącznie z zagnieżdżonymi tablicami ze starszych rekordów. Historyczne symbole zastępcze `[object]` nie pozwalają odzyskać informacji, które nigdy nie zostały zapisane.

Sekcja dostępu wykorzystuje zwarte menu akcji konta, zwijany wykaz ról oraz wyszukiwarkę uprawnień z możliwością wyczyszczenia i jawnym stanem braku dopasowań. Uprawnienia nadal pochodzą z demona; zmiana układu wizualnego nie zmienia zasad.

Formularze i menu dziedziczą nadpisania MUI z pakietu Prism. Okna dialogowe wypełniają małe widoki za pomocą `100dvh`; ich treść przewija się, podczas gdy przyciski akcji pozostają osiągalne. Długie etykiety menu zawijają się, pary pól formularzy układają się pionowo w małych oknach, a drugorzędne akcje konta po zamknięciu zwracają fokus klawiatury do elementu wyzwalającego. Otwórz okno dialogowe potwierdzenia, aby przejrzeć operację; samo otwarcie menu lub formularza nie powoduje jej wykonania.

Wybór przestrzeni roboczej korzysta z tego samego menu MUI i odstępów Prism co akcje wierszy, kontrolki Select oraz menu kontekstowe. Grupy w menu mają symetryczne odstępy wokół separatorów, a menu przewija się w obrębie widoku jako pojedynczy obszar nawigacji klawiaturą. Klawisze strzałek przenoszą fokus między pozycjami, a klawisze Home i End przechodzą do skrajnych elementów. **Add project** otwiera istniejący formularz rejestracji i jest dostępny wyłącznie przy uprawnieniu `OmnitronProject.addProject`; samo otwarcie formularza niczego nie rejestruje.

Wszystkie testy konsoli można uruchomić poleceniem `pnpm --dir apps/omnitron/webapp test`. Polecenie to obejmuje zarówno testy w `test/webapp`, jak i testy kolokowane w `webapp/src` z użyciem tych samych aliasów co zestaw testów pakietu, w tym rzeczywiste punkty połączeń węzłów topologii.

Konsola przekazuje współdzielony motyw `omnitronTheme` z pakietu Prism do `PrismProvider`. Motyw dostarcza jasne i ciemne powierzchnie, geometrię komponentów oraz stany interakcji.

## Przestrzeń robocza automatyzacji {#automation-workspace}

Administratorzy używają sekcji **Pipelines** do edycji zależności zadań, wyboru celów wykonania oraz przeglądu dokładnej definicji przed uruchomieniem przebiegu. Otwórz zapisany przebieg, aby sprawdzić jego kroki i wynik. [Wykonywanie i odzyskiwanie potoków](./automation.md)

**Flows** łączy źródła, decyzje i wyjścia. Administrator może przetestować przykładowe zdarzenie i sprawdzić proponowany efekt przed aktywacją grafu w wybranej przestrzeni roboczej. [Tworzenie przepływu zdarzeń](./flows.md)

**Agent Studio** łączy operatora z zespołem za pośrednictwem lokalnych konektorów subskrypcyjnych. W systemowej przestrzeni roboczej wywiad może zarekomendować szablon startowy projektu. W projektowej przestrzeni roboczej rozmowa należy do danego projektu i może zostać ograniczona do jednego stosu. Operator przegląda propozycję. Tworzenie plików oraz wdrażanie korzystają z uprawnień i procesu przeglądu odpowiednich usług. [Wypróbuj Agent Studio](./studio.md#try-agent-studio)

## Konfiguracja obserwowania {#watch-configuration}

Ponowne włączenie obserwowania korzysta z ostatniej zaakceptowanej przez demona konfiguracji rozruchu lub przeładowania, w tym konfiguracji wybranej z projektu ujętego w rejestrze. Nie wyszukuje ono ponownie niepowiązanej konfiguracji z katalogu roboczego wywołującego. Obserwatory kompilacji dla aplikacji ujętych w rejestrze pojawiają się w tym samym statusie obserwowania co klasyczne obserwatory plików.

Odczyty definicji, kompilacje początkowe oraz przebudowy w trybie obserwowania rozwiązują etykiety źródeł kompilatora i komunikaty diagnostyczne względem punktu wejścia źródeł. Nie zależą one od katalogu roboczego procesu kontrolera. Kod źródłowy pakietów przestrzeni roboczej jest kompilowany według tej samej polityki rozwiązywania ścieżek; zainstalowane pakiety zachowują swoją tożsamość zależności uruchomieniowej.


## Przestrzeń robocza plików {#file-workspace}

[Pliki](./files.md) udostępniają dwie niezależne lokalizacje węzłów w kartach, edycję tekstu z kontrolą wersji oraz niezawodne kopiowanie między węzłami. Karty i obszary widoku tabel Prism współdzielą powłokę konsoli; CodeMirror ładuje się dopiero po otwarciu dokumentu. Wąskie okna zachowują oba panele za przełącznikiem A/B. Domyślnym eksportem jest `/`, ograniczony autoryzacją administratora oraz kontem systemowym demona; konfiguracja węzła może zawężać katalogi główne, ustawiać je wyłącznie do odczytu albo wyłączać dostęp. Wybór pojedynczego katalogu udostępnia jawne tryby pliku archiwum oraz pakowania i przywracania, z wykrywaniem obsługiwanych formatów na wybranych węzłach. Postęp transferu rozróżnia migawki, kodowanie, bajty sieciowe, przywracanie oraz niepełną publikację; błędy czyszczenia zachowują dedykowaną akcję ponowienia.


## Współdzielone kontrakty API {#shared-api-contracts}

Konsola i CLI współdzielą kontrakty przesyłowe eksportowane przez `@omnitron-dev/omnitron/dto/services`. Pokrycie kopiami zapasowymi, zapytania audytu, kondycja węzłów, postęp wdrażania oraz postęp budowania wydań są deklarowane we wspólnej warstwie DTO, a implementacje demona korzystają z tych samych definicji. Istniejące eksporty typów usług pozostają dostępne dla zachowania zgodności. Sprawdzanie typów konsoli nie ładuje implementacji demona, bazy danych ani usług, a test regresyjny grafu kompilatora egzekwuje tę granicę.

## Publikowanie aktualizacji Console {#publishing-console-updates}

W lokalnej kopii źródeł polecenie `pnpm --filter @omnitron/console build` sprawdza typy i
buduje aplikację w katalogu tymczasowym przed publikacją. Polecenie `omnitron webapp build`
korzysta z tej samej ścieżki. Nigdy nie pozwala narzędziu Vite opróżnić katalogu obsługiwanego przez serwer nginx.

Zasoby z haszem w nazwie są umieszczane przed atomową podmianą nowego pliku HTML, podczas gdy
zamontowany katalog pozostaje na swoim miejscu. Istniejące adresy URL nie mogą zmienić swoich bajtów.
Publikator zachowuje co najmniej trzy generacje oraz siedmiodniowy okres karencji;
czyszczenie usuwa wyłącznie pliki zapisane w rejestrze publikacji, których bajty nie uległy zmianie.
Nigdy nie usuwa niepowiązanych plików. Rejestr oraz blokada wyłącznego zapisu
znajdują się obok `dist`, poza katalogiem głównym serwera WWW. Awaryjnie przerwany publikator pozostawia blokadę
ze swoim numerem PID do inspekcji; przed jej usunięciem należy upewnić się, że proces został zatrzymany.

Mechanizm zamrażania środowiska uruchomieniowego odrzuca pakiet zawierający katalog `webapp` bez
pliku `webapp/dist/index.html`. Przed zamrożeniem dołącz kompletną, wstępnie zbudowaną aplikację Console;
pakiet celowo pozbawiony interfejsu webowego całkowicie pomija katalog `webapp`. Nigdy nie modyfikuj zapieczętowanego
środowiska uruchomieniowego w celu dodania brakujących zasobów: przygotuj kompletny artefakt, zweryfikuj go, a następnie
aktywuj za pomocą przepływu pracy [przekazywania backendu](./backend-handoff.md) i
uzgodnij stan kontenera Console poleceniem `omnitron webapp start`.

Buforowane są wyłącznie pomyślne odpowiedzi dla zasobów: adresy URL z haszem zawartości są niezmienne (immutable),
natomiast zasoby bez hasza wymagają ponownej walidacji po godzinie. Błędne odpowiedzi, w tym
brakujące fragmenty (404), używają nagłówka `Cache-Control: no-store`. Zapobiega to sytuacji, w której chwilowy
brak pliku utrzymuje przeglądarkę na uszkodzonej trasie nawet po przywróceniu działania. Przeglądarki,
które zapisały w pamięci podręcznej takie błędy ze starszych wersji, mogą wymagać twardego przeładowania.

Otwarta karta zachowuje swoją załadowaną kompilację. Console porównuje swój identyfikator kompilacji z
wersją w `/console-version.json`, używając
[monitora aktualizacji Prism](../frontend/prism/components.md#update-notices).
Dwa powiadomienia oferują przycisk **Reload** z różnych powodów:

- **Console update available.** Serwer zgłosił inny identyfikator kompilacji.
- **This page could not load.** Nie udało się załadować zasobu. Sprawdź
  połączenie, zanim założysz, że dostępna jest nowa kompilacja.

Uszkodzona trasa pozostawia otwarte edytory i terminale zamontowane. Zapisz wersję roboczą
i sprawdź wszystkie oczekujące operacje przed wybraniem **Reload**. Ochrona przed niezapisanymi zmianami
w edytorze plików ma również zastosowanie do jawnego przeładowania. Console
nie odświeża strony automatycznie ani nie ponawia polecenia.

Z katalogu głównego źródeł Omni użyj `pnpm exec xec build-console --out-dir`
z nową lokalizacją docelową, aby sprawdzić, spakować i ostemplować kandydata. Aby opublikować
ze zweryfikowanej kopii źródeł, uruchom poniższe polecenie. Ponownie buduje ono aplikację
i aktualizuje katalog `webapp/dist` w tej kopii.

```bash
pnpm exec xec build-console
```

Zachowaj poprzednią zweryfikowaną kopię źródeł, blokadę oraz zasoby na potrzeby przywracania. Aktualizacja samego Console nie restartuje
demona, aplikacji ani workerów eksperymentów. Aktualizacja kodu backendu pozostaje
odrębną [operacją konserwacji demona](./daemon.md#updating-a-source-runtime).

Console konfiguruje silnik wykresów używany przez Prism z rendererami liniowymi/warstwowymi i słupkowymi,
legendami, obsługą klawiatury, paskiem narzędzi, eksportem oraz adnotacjami.
Pozostali konsumenci Prism zachowują swój domyślny silnik. Podczas dodawania kolejnego typu wykresu dodaj kolejne importy w
pliku `src/charts.ts` w Console. Fragmenty MUI/Emotion
zachowują kolejność inicjalizacji źródeł; po zmianie reguł podziału na fragmenty (chunking) przetestuj zbudowaną aplikację w przeglądarce, a nie tylko za pomocą pomyślnego kodu wyjścia bundlera.

Zestaw testów regresyjnych publikatora obejmuje przerwaną podmianę pliku HTML, zasoby istniejących
otwartych kart, konflikty niezmiennych adresów URL oraz ograniczoną retencję. Uruchom go za pomocą
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Pokrycie historyczne w diagnostyce węzła {#historical-coverage-in-node-diagnostics}

Odczyt replikacji oddziela zdrową bieżącą kolejkę od pokrycia z okresu przed
powstaniem trwałych potwierdzeń (receipts). Rozwiń sekcję **History before receipts · coverage and gaps**,
aby zobaczyć każdy zaudytowany zakres źródłowy, sprawdzone/oczekiwane wiersze, istniejące i przywrócone
rekordy, czas weryfikacji, zachowaną precyzję oraz niedostępną wcześniejszą historię.
Korzysta to z tych samych dowodów co `omnitron node check`; zobacz
[procedurę odzyskiwania](./cluster.md#history-before-delivery-receipts).

Gdy zweryfikowane odzyskiwanie zamyka znaną lukę, rozwijany panel wyświetla jej wyjaśnienie,
czas weryfikacji oraz osobne źródło dowodu. Oryginalny audyt pozostaje dostępny;
żadne nierozwiązane ostrzeżenie nie zostaje wyczyszczone przez prawidłowy odczyt bieżącej kolejki.


### Podgląd logów na żywo i pełna historia {#live-log-tail-and-complete-history}

Karta aplikacji startuje z maksymalnie 200 wpisami logów. Przy użyciu kursora
podgląd na żywo odpytuje serwer co dwie sekundy w ograniczonym oknie do 50
pasujących zdarzeń na odpytanie i przechowuje do 2 000 wierszy w przeglądarce. Zapełnione
okno jest wyraźnie oznaczone: nagły skok liczby zdarzeń może przekroczyć to, co wyświetla podgląd na żywo. Aby uzyskać pełny zachowany zapis z bazy danych —
w tym zdarzenia docierające z opóźnieniem z wcześniejszymi znacznikami czasu źródła — użyj historycznego zakresu czasu i stronicowania. Wskaźniki przechwytywania/dziennika (capture/journal)
oraz potwierdzenia bazy danych opisują trwałe składowanie niezależnie od
tego ograniczonego widoku. Zdrowy wskaźnik przyjmowania danych nie oznacza, że każdy
zapisany wiersz jest obecnie widoczny na ekranie.


### Wydania i bieżące wdrożenia {#releases-and-current-deployments}

Widok **Deployment state** w zakładce Releases oraz w szczegółach stosu łączy istniejący
inwentarz projektu z historią wdrożeń. Pokazuje rzeczywistą liczbę działających/skonfigurowanych
aplikacji każdego stosu oraz osiągalność węzłów. Ostatnie odnotowane
wdrożenie jest osobno datowane i podlinkowane. Liczba przechowywanych artefaktów kontrolera
korzysta z wybranego filtra projektu. Zbudowanie artefaktu nie uruchamia stosu.

**History: test** jest neutralną etykietą historyczną. **Git: no remote branch** opisuje
obserwację systemu kontroli wersji z czasu budowania, a nie lokalne wdrożenie. Procesy, które
nie poświadczają swojego bieżącego wydania, wyświetlają **Current release not reported**. Nieudane
odczyty i nieosiągalne węzły pozostają nieznane. Odświeżanie inwentarza ponownie wykorzystuje współdzielony
magazyn przestrzeni roboczej; zmiana projektu odrzuca spóźnione odpowiedzi ze starej przestrzeni roboczej.

Zweryfikowane potwierdzenia uruchomienia (launch receipts) pojawiają się osobno od historii wdrożeń, z pokryciem
dla poszczególnych węzłów i konkretnymi przyczynami brakujących lub sprzecznych dowodów. **Inspect
installed files** uruchamia jawne porównanie tylko do odczytu z zachowanymi archiwami.
Akcja pokazuje postęp i przechowuje wynik ze znacznikiem czasu oddzielnie od tożsamości uruchomienia:
zmodyfikowane zainstalowane pliki, niejednoznaczne wydania bazowe oraz nieobsługiwane backendy
węzłów nie stają się zweryfikowanym działającym wydaniem. Pasujące punkty wejścia są
oznaczane jako sprawdzenia częściowe, a nie pełna integralność instalacji.

Polecenie `omnitron release status <project>` używa tego samego modelu odczytu; dodaj
`--inspect-installed`, aby uzyskać to samo porównanie plików na dysku na żądanie. Zobacz
[Wydania i weryfikacja](./releases.md#understand-what-is-built-and-what-is-running),
aby poznać granice dowodów, format JSON oraz kody wyjścia.

## Zobacz także {#see-also}

- [CLI](./cli.md) — ta sama powierzchnia operatorska z poziomu terminala
- [Referencja usług](./services-reference.md) — każde wywołanie RPC używane
  przez aplikację webową
- [Architektura](./architecture.md) — miejsce aplikacji webowej w architekturze
- [Prism](../frontend/prism/index.md) — dostarcza klienta RPC
  `@omnitron-dev/prism/netron` używanego przez aplikację webową oraz
  wybrane komponenty UI (większość interfejsu opiera się na MUI)
- [netron-browser](../frontend/netron/browser.md) — bazowy
  przeglądarkowy transport RPC, na którym opiera się klient netron z Prism
