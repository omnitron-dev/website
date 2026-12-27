---
sidebar_position: 11
id: "pl/omnitron/console"
slug: "/pl/docs/omnitron/console"
title: "Konsola webowa"
description: "Znajdź odpowiednią aplikację, analizuj razem stan gotowości i metryki oraz porównaj widok Konsoli z weryfikacją w CLI tylko do odczytu."
locale: "pl"
canonicalId: "omnitron/console"
canonicalSha256: "8266a06527f4155c"
---

# Konsola webowa {#web-console}

Konsola pomaga odpowiedzieć na dwa różne pytania. **Czy proces działa?** Sprawdź
jego instancję oraz generację. **Czy może obsługiwać ruch?** Zbadaj testy
gotowości aplikacji i ich najnowsze obserwacje.

Na obsługiwanej przez Ciebie instalacji uruchom najpierw `omnitron webapp status`.
Gdy Konsola działa, otwórz adres URL podany w tym raporcie i zaloguj się. Skrót
`omnitron webapp open` może również uruchomić tymczasową Konsolę, jeśli jest
zatrzymana. Do sprawdzenia w trybie tylko do odczytu użyj polecenia status.

Ten przewodnik opisuje [Konsolę 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40/apps/omnitron/webapp).
Korzysta ona z tych samych usług Netron RPC co CLI. Wybrana przestrzeń robocza
oraz Twoje uprawnienia decydują o tym, jakie dane i akcje są dostępne.

## Odczytywanie ostrzeżenia {#read-a-warning}

Zrzuty ekranu używają przykładowych danych z wersji podglądowej Konsoli.
Porównaj stos, gotowość i metryki. Wybierz obraz, aby otworzyć go w pełnym rozmiarze.

<ConsoleGuide hydrate="visible" locale="pl" />

1. W **Sample → staging → Overview** porównaj **Process** i **Health**
   dla `search`. Wszystkie siedem aplikacji jest online. Jedna zgłasza ostrzeżenie.
2. Otwórz **search → Overview**. Cztery z pięciu testów przechodzą pomyślnie.
   Kolejka indeksowania zgłasza 42 oczekujące dokumenty, z czego najstarszy
   trafił do kolejki 35 sekund temu.
3. Otwórz **Metrics**. Od uruchomienia procesu trzy żądania zwróciły kod 5xx.
   Kafelek opóźnień obejmuje 60 sekund, a wykresy pokazują pięć minut. Na
   podstawie samej tej sumy nie można ustalić czasu wystąpienia błędów.
4. Użyj **View logs** w przeglądzie aplikacji, aby zbadać przedział czasowy
   wokół ostrzeżenia. Przed rozważeniem restartu sprawdź, czy kolejka się
   opróżnia. Sama liczba nie mówi, czy indeksowanie utknęło w miejscu.

Aby uzyskać drugi widok tego samego stosu, użyj
[kreatora poleceń tylko do odczytu](./cli.md#inspect-one-stack) z projektem
`sample` i stosem `staging`. Jeśli którakolwiek z nazw różni się od Twojego
bieżącego celu, najpierw przełącz przestrzeń roboczą.

### Które uruchomienie odczytuję? {#which-launch}

Na karcie lokalnej aplikacji odczytaj **Runtime → Generation** wraz z uchwytem
kontrolera i identyfikatorem procesu. Aplikacja może zachować swoją nazwę po
restarcie. Przed wyciągnięciem wniosków sprawdź te trzy panele.

| Panel | Co obejmuje odczyt | Co zrobić dalej |
| --- | --- | --- |
| **Overview** | Stan procesu i gotowość są rozdzielone. Raport z innej generacji nie może zweryfikować tego uruchomienia. | Najpierw przeczytaj ostrzeżenia i błędy. Jeśli raport wygasł lub odświeżenie się nie powiodło, sprawdź znacznik czasu, zanim oprzesz się na wcześniejszych wynikach. |
| **Logs** | Strumień końcowy śledzi lokalny uchwyt aplikacji. Może obejmować wiele uruchomień. | Porównaj czasy z momentem uruchomienia. Użyj **Pause**, aby odczytać stabilne okno, oraz **Refresh logs**, aby pobrać logi jednorazowo. |
| **Metrics** | Agregat dotyczy lokalnego uchwytu. Historia CPU i pamięci wymaga osobnego uprawnienia. | Wybierz **History**, a następnie **Data**, aby zobaczyć najnowsze, średnie i szczytowe wartości. Kreska oznacza brak bieżącej próbki. Zero oznacza zmierzoną wartość zero. |

**View logs** przenosi fokus na kartę Logs. Dodaj do zakładek adres URL aplikacji
z parametrem `?tab=logs` lub `?tab=metrics`. Tekst wyszukiwania nie trafia do
adresu URL. Zmiana panelu zatrzymuje odczyty w tle poprzedniego panelu.

## Zakres przestrzeni roboczej i stosu {#workspace-and-stack-scope}

**Omnitron** pokazuje kontroler i jego lokalne procesy. **Projects** otwiera rejestr. Wybierz projekt, aby pracować z jego stosami, aplikacjami i wdrożeniami. Strony takie jak **Logs** i **Topology** są dostępne w obu przestrzeniach roboczych i wyświetlają odpowiadające im zasoby.

Załóżmy na przykład, że projekty `reports` i `billing` uruchamiają aplikację o nazwie `api` w stosie `dev`. Z systemowego widoku **Overview** otwórz wiersz `reports/dev/api`. Docelowy adres to `/projects/reports/apps/dev/api`. Nagłówek identyfikuje projekt, a w panelu bocznym aktywna jest pozycja **Applications**. Przy dostępie do zasobów nadrzędny element ścieżki nawigacyjnej (breadcrumb) otwiera listę aplikacji. Udostępniony link, nowa karta i przeładowanie strony wskazują tę samą aplikację. Przycisk Wstecz w przeglądarce wraca do przestrzeni roboczej, z której przyszedłeś.

Wybierz **All stacks**, aby zobaczyć pełny wykaz zasobów projektu. Wybierz stos, aby zawęzić listy, na przykład `/projects/reports/apps?stack=dev`. Szczegóły stosu mają własny adres, taki jak `/projects/reports/stacks/dev`. Wydanie należy do swojego projektu budowania i może mieć obserwacje z kilku stosów. Wybranie stosu zawęża te obserwacje i ustawia początkowy cel wdrożenia.

Plakietka przestrzeni roboczej zlicza stosy projektu. Stopka podsumowuje bieżący zakres. Na węższych ekranach nagłówek pokazuje wyłącznie nazwę stosu. Otwórz selektor, aby odczytać długą nazwę w całości.

## Spójne rozmieszczenie akcji {#consistent-action-placement}

Poziome kontrolki kart i wierszy umieszczają akcje usuwania na krawędzi
początkowej, z dodatkowym odstępem przed zwykłymi poleceniami. Stopki kart
utrzymują te zwykłe polecenia razem przy krawędzi końcowej, a grupy zawijają się
na wąskich ekranach. Kontrolki zawierające wyłącznie ikony opisują swoją akcję
i zasób na potrzeby technologii wspomagających.

Menu przepełnienia używają współdzielonego komponentu `RowActions`: najpierw
zwykłe polecenia, a na końcu, za separatorem, polecenia destrukcyjne. Nawigacja
klawiaturą podąża za tą kolejnością, a Escape wraca do elementu wyzwalającego.
Okna potwierdzenia umieszczają przycisk Anuluj przed wyraźnym potwierdzeniem
operacji destrukcyjnej. Zmiana kolejności kontrolek nigdy nie usuwa sprawdzania
ról, ograniczeń własności, stanów wyłączenia ani kroków potwierdzenia.

## Jeden model obsługi klawiatury {#one-keyboard-model}

Konsola wykorzystuje trzy poziomy fokusu: **Konsola → obszar roboczy → kontrolka**.
Widoczny pierścień fokusu oznacza aktywną kontrolkę; zaznaczenie pliku jest
niezależne od kursora. Paleta poleceń używa tej samej autoryzowanej nawigacji
co panel boczny. Polecenia klawiaturowe wywołują istniejące akcje i zachowują
sprawdzanie uprawnień, okna potwierdzenia oraz stany wyłączenia.

| Zakres | Klawisze | Akcja |
| --- | --- | --- |
| Konsola | Ctrl/Cmd+K | Znajdź dostępną stronę lub polecenie |
| Konsola | Ctrl/Cmd+/ | Otwórz przewodnik po skrótach klawiaturowych |
| Obszary | F6 / Shift+F6 | Przechodź do przodu / do tyłu między nawigacją, narzędziami, tabelami i przestrzeniami roboczymi |
| Bieżący widok | `/`, R | Przenieś fokus na dostępne wyszukiwanie; odśwież bieżący widok |
| Kontrolki | Tab / Shift+Tab | Przechodź między kontrolkami; strzałki obsługują karty i menu |
| Tabele | Up/Down, Home/End, Page Up/Down | Przeglądaj wiersze; Enter otwiera, Space zaznacza, Escape wraca do widoku tabeli |
| Lista plików | Tab / Shift+Tab | Wejdź do panelu na jego liście plików; przełączaj A/B, również na wąskich ekranach |
| Pliki | Escape | Przełączaj między listą plików a jej kontrolkami |
| Lista plików | Shift+Up/Down, Space, Ctrl/Cmd+A | Rozszerz zaznaczenie, przełącz plik, zaznacz załadowane wpisy |
| Pliki | Enter, Left/Right, Alt+Left/Right | Otwórz, katalog nadrzędny/wybrany, historia katalogów |
| Pliki | Ctrl/Cmd+L | Edytuj bieżącą ścieżkę |
| Pliki | F2, F4, F5, Delete | Zmień nazwę, otwórz/edytuj, skopiuj do drugiego panelu, przenieś do kosza |
| Logi | Home | Przeskocz do najnowszych wyświetlanych logów |
| Topologia | 0, 1 | Dopasuj graf do ekranu, przywróć czytelną skalę |

Wejście do panelu plików za pomocą Tab z panelu bocznego, klawisza F6 lub
fokusu programowego ustawia fokus na liście plików, tak samo jak wybranie
wiersza wskaźnikiem. Tab przełącza następnie między A i B. Escape przechodzi do
narzędzi panelu, gdzie dostępna jest zwykła nawigacja za pomocą Tab; Escape
wraca do listy. Kliknięcie pola tekstowego lub selektora celowo zachowuje jego
natywne działanie. F6 przenosi między obszarami roboczymi, z wyłączeniem
zagnieżdżonych ścieżek nawigacyjnych (breadcrumbs). Wychodzi również z pola
wprowadzania SSH; w oknie edytora przełącza kolejno karty, narzędzia i dokument
tego okna, nigdy kontrolki w tle. Pozostałe skróty oraz wprowadzanie tekstu
pozostają na tej powierzchni; Konsola nie przechwytuje wpisywanych poleceń,
komponowanego tekstu ani obsłużonych zdarzeń klawiatury. Okna dialogowe
zawieszają polecenia w tle. Zachowana w pamięci, ukryta przestrzeń robocza
Files lub SSH nie może wykonywać skrótów dla innej strony.

Paleta poleceń korzysta z `CommandPalette` z Prism; współdzielone zachowanie
tabel i wyszukiwania pochodzi z `TableViewport` oraz `SearchInput` z Prism.
Nowe sekcje Konsoli powinny używać tych prymitywów oraz `data-keyboard-region`
dla istotnych obszarów. Istniejące przyciski wyszukiwania/odświeżania mogą
udostępniać `data-console-command`; wyspecjalizowane przestrzenie robocze
rejestrują akcje kontekstowe za pomocą `useConsoleActions`, włączane tylko
wtedy, gdy są widoczne. Unikaj instalowania kolejnego globalnego nasłuchiwacza
`keydown`. Utrzymuj wywołanie zwrotne każdego polecenia współdzielone z
odpowiadającą mu kontrolką wskaźnikową i ponownie weryfikuj uprawnienia na
granicy RPC.

## Dowody zależności w topologii {#dependency-evidence-in-topology}

Topologia łączy zmierzony stan procesów i kontenerów ze skonfigurowanymi
relacjami. `OmnitronProject.getTopology` korzysta z tych samych definicji
aplikacji, mechanizmu rozwiązywania infrastruktury, kolejności pierwszeństwa
zmiennych środowiskowych oraz referencji do sejfu stosu co kreator uruchamiania.
Diagnostyka tylko do odczytu wykorzystuje przechwycone metadane rozruchowe i
pliki konfiguracyjne; nigdy nie importuje kodu rozruchowego aplikacji ani nie
kompiluje źródeł aplikacji. Metadane są zachowywane podczas przekazań między
backendami. Gdy nie jest dostępna żadna przechwycona deklaracja, zależności
plikowe i środowiskowe nadal są wyświetlane, a pokrycie jest oznaczane jako
niepełne. Mechanizm wyodrębnia punkty końcowe baz danych, Redis, S3 i
zadeklarowanych usług oraz `dependsOn`. Nie jest wymagana żadna osobna
konfiguracja grafu. Usługi współdzielone otrzymują połączenia od każdego
konsumenta; zewnętrzne punkty końcowe są osobnymi węzłami ze statusem
**configured / unknown** do momentu pojawienia się niezależnych dowodów z
czasu wykonania. Lokalny punkt końcowy loopback może zostać dopasowany do
współdzielonego kontenera w innym projekcie na tym samym demonie, gdy jego
usługa i opublikowany port jednoznacznie identyfikują dokładnie jednego
dostawcę. Zdalne adresy loopback pozostają na swoim fizycznym węźle;
niejednoznaczne dopasowania pozostają skonfigurowanymi punktami końcowymi.
Widok systemowy ogranicza ostrzeżenia o pokryciu specyficzne dla aplikacji
wyłącznie do wyświetlanych przez siebie aplikacji, podczas gdy widoki projektów
zachowują pokrycie swoich stosów.

Wybierz węzeł i otwórz **Connections**, aby zbadać dostawców, konsumentów oraz
klucze konfiguracyjne ustanawiające każdą relację. Strzałki wskazują od
konsumenta do dostawcy; połączenia własnościowe mają etykietę
**Provisioned for**. Przerywane linie zależności opisują konfigurację, a nie
zmierzony ruch sieciowy. Informacje użytkownika (userinfo), ścieżki URL,
parametry zapytania, hashe i dane uwierzytelniające nigdy nie trafiają do tej
odpowiedzi topologii. Brakujące definicje lub niedostępne wsparcie backendu
skutkują komunikatem o niepełnych danych zamiast pozornie kompletnego, pustego
grafu.

Systemowa przestrzeń robocza łączy aplikacje i kontenery tego demona ze
zdalnymi obserwacjami stosów w obrębie projektów; projektowa przestrzeń robocza
zawęża ten wykaz. Nie jest to śledzenie pakietów: arbitralne połączenia
tworzone wyłącznie w kodzie aplikacji nie są wnioskowane, a bieżąca
konfiguracja może różnić się od działającego procesu, który nie został jeszcze
zrestartowany. Zielony kontener potwierdza zgłoszony stan zdrowia, a nie
połączenie każdego konsumenta z nim.

CLI zwraca te same dowody:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Pasy konsumentów i dostawców pozostawiają miejsce na połączenia i przechodzą w
jedną kolumnę na wąskich ekranach. Wybranie węzła wyróżnia jego połączenia;
inspektor udostępnia również reprezentację tekstową. Płaszczyzna sterowania
pojawia się raz jako systemowa przestrzeń robocza, a nie jako pusty projekt
aplikacji. Tożsamość pakietu odróżnia ją od aplikacji użytkownika, która
przypadkiem nazywa się `omnitron`.

## Stos technologiczny {#tech-stack}

| Warstwa | Wybór |
| ----- | ------ |
| Framework | React 19 |
| Budowanie | Vite 8 z `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| Komponenty UI | `@mui/material` (Emotion), z wybranymi komponentami z `@omnitron-dev/prism` |
| Klient RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) przez HTTP + WebSocket |
| Wykresy | Prism `Chart` / `useChart` (leniwie ładowany ApexCharts) |
| Grafy | `@xyflow/react` (topologia, grafy zależności) |
| Stan | Magazyny `zustand` w `src/stores/` |
| Podział kodu | `React.lazy()` dla każdej strony; xterm ładuje się z SSH; komponenty Prism używają jawnych podścieżek |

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
  - `pages/` — leniwie ładowane sekcje Konsoli
  - `components/` — współdzielone bloki konstrukcyjne UI
  - `hooks/` — niestandardowe hooki Reacta
  - `netron/` — klient Netron i typowane powiązania usług demona
  - `auth/` — sesja, efektywne uprawnienia i dostęp do stron
  - `stores/` — magazyny stanu zustand
  - `assets/` — ikony
  - `utils/`
  - `stubs/` — zaślepki fs/path dla wbudowanych modułów Node wciąganych przez Prism
:::

## Mapa tras {#route-map}

Pasek boczny i paleta poleceń korzystają z tych samych celów nawigacji, uprawnień oraz pięciu grup zadań (**Przestrzeń robocza**, **Dostarczanie**, **Obserwowalność**, **Infrastruktura** i **Administracja**). Nagłówek udostępnia opisany przycisk **Polecenia** (`Ctrl/Cmd+K`) oraz menu **Konto** wyświetlające nazwę użytkownika i rolę, jawny wybór motywu (**Jasny**, **Ciemny**, **Użyj motywu systemowego**), **Skróty klawiszowe** oraz **Wyloguj**. Demon sprawdza każdy odczyt lub akcję w momencie wywołania ich przez Console. Po zalogowaniu zasób można otworzyć za pomocą jego przestrzeni roboczej i nazwy publicznej. Nieprawidłowe lub nieautoryzowane adresy wyświetlają komunikat o niedostępności z bezpośrednim odnośnikiem do pierwszej dostępnej strony docelowej bez ponawiania odrzuconych zapytań; zapisane zakładki przed przejściem weryfikują uprawnienia oraz istnienie stosów.

| Gdzie | Sekcje | Przykładowe adresy URL |
| --- | --- | --- |
| System | Projekty, Węzły, Kopie zapasowe, Przestrzeń robocza SSH, Pliki, Ślady, Alerty, Dostęp, Audyt, System i Ustawienia | `/projects`, `/nodes`, `/backups`, `/audit` |
| Projekt | Aplikacje i Stosy | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Oba | Przegląd, Agent Studio, Wydania, Wdrożenia, Potoki, Logi, Metryki, Topologia, Kontenery i Kreator dashboardów | `/` i `/projects/reports`, `/metrics` i `/projects/reports/metrics?stack=dev` |

Lokalna aplikacja projektowa otwiera się w sekcji **Aplikacje** swojego projektu. Zdalne wdrożenie otwiera stos, który je raportuje. Samodzielny proces należy do kontrolera i można go inspekcjonować w systemowym widoku **Przegląd**. Uprawnienie konta do inspekcji procesu oraz uprawnienie do jego uruchamiania lub zatrzymywania są sprawdzane osobno.

## Strona po stronie {#page-by-page}

### Przegląd {#dashboard}

Wybierz projekt i stos, aby zobaczyć jego aplikacje, w tym aplikacje obserwowane na zdalnym węźle. W systemowej przestrzeni roboczej inwentarz obejmuje procesy tego demona. Podsumowanie zlicza działające aplikacje oraz uruchomione stosy i sumuje zużycie CPU oraz pamięci rezydentnej zgłoszone dla bieżącego wyboru.

Analizuj kolumny **Proces** i **Kondycja** łącznie. Aplikacja może być uruchomiona, podczas gdy jej sonda kondycji zgłasza błąd. **Nieznana kondycja** oznacza, że kontroler nie ma obserwacji. Potwierdzone awarie i aplikacje o obniżonej kondycji pojawiają się jako pierwsze. Użyj pola wyszukiwania aplikacji (**Filtruj aplikacje**, klawisz Escape czyści pole bez utraty fokusu) wraz z filtrem **Wymaga uwagi**, aby zawęzić tabelę. Zatrzymane aplikacje ukrywają zerowe wartości zastępcze dla CPU, pamięci, czasu pracy i liczby restartów; sekcja **Rozkład zasobów** obejmuje wyłącznie aplikacje online. Jeśli adres URL wskazuje stos, który już nie istnieje w projekcie, **Przegląd** wyświetla ostrzeżenie z przyciskiem **Zobacz wszystkie stosy**. Widok **Metryki** jest również podlinkowany bezpośrednio z systemowej przestrzeni roboczej. Przy odpowiednich uprawnieniach kliknięcie lokalnej nazwy otwiera daną aplikację, a zdalnej — stos, który ją zgłosił.

Rozwiń sekcję **Rozkład zasobów**, aby porównać sześć najwyższych odczytów CPU lub pamięci w ramach bieżącego wyboru. Od wersji Console 0.4.13 tytuł i ikona strzałki współdzielą jeden przełącznik. Użytkownicy korzystający z klawiatury mogą przejść do niego klawiszem Tab i przełączać go klawiszem Enter lub Spacja. Skala dopasowuje się do najwyższego odczytu. Wykorzystanie CPU może przekraczać 100%, gdy używanych jest kilka rdzeni. Nieudane odświeżenie wskazuje źródło błędu i zachowuje ostatnie dostępne odczyty. Przed pierwszym udanym odczytem inwentarza Console wyświetla błąd i udostępnia przycisk **Ponów**. Okresowe odpytywanie jest wstrzymywane, gdy karta przeglądarki jest ukryta.

### Lista i szczegóły aplikacji {#apps-list--detail}

Otwórz sekcję **Aplikacje** w wybranym projekcie. Każdy wiersz identyfikuje jedno wdrożenie oraz jego stos, stan procesu, zaobserwowaną kondycję, liczbę instancji, PID, czas działania, zużycie CPU i pamięć. Wyszukuj według nazwy aplikacji lub stosu albo filtruj według stanu procesu. Wyczyszczenie tych filtrów przywraca pełny inwentarz w obrębie wybranego stosu.

W przypadku lokalnej aplikacji zakładka **Przegląd** prezentuje pomiary procesu oraz kontrole kondycji. **Logi** pokazują wpisy dziennika wraz z filtrami poziomów. **Metryki** ładują historię po otwarciu zakładki. Operatorzy z odpowiednimi uprawnieniami mogą uruchomić zatrzymaną aplikację, zrestartować lub zatrzymać działającą albo odświeżyć obserwacje. Każdy wiersz waliduje swój kwalifikowany uchwyt aplikacji i utrzymuje synchroniczną blokadę operacji w toku dla danego uchwytu, dzięki czemu równoczesne kliknięcia jednego procesu nie mogą zduplikować poleceń, podczas gdy pozostałe wiersze pozostają responsywne; błędy pozostają przypisane do danego projektu, stosu i uchwytu. Jeśli polecenie przekroczy limit czasu lub utraci potwierdzenie RPC, Console zaleca sprawdzenie procesu przed ponowieniem próby i odświeża inwentarz zamiast raportować niepowodzenie jako pewne. Zdalne akcje cyklu życia należą do stosu docelowego.

### Stosy {#stacks}

**Stosy** wyświetlają karty dla bieżącego zakresu, obejmujące stan środowiska uruchomieniowego, liczbę aplikacji działających i skonfigurowanych oraz liczbę węzłów.

Otwórz stos, aby zbadać jego środowisko uruchomieniowe. Podsumowanie pokazuje gotowość, pokrycie (w tym `X/Y nodes observed`, gdy inwentarz aplikacji jest częściowy), kondycję replikacji (oznaczając `Check replication on N node(s)`, gdy węzeł zgłasza poziom ważności lub ostatni błąd nawet przy aktualnej kolejce) oraz wszelkie zaobserwowane awarie lub problemy z zachowaniem stanu (`Not ready`). Zakładka **Środowisko uruchomieniowe** wyświetla listę aplikacji i infrastruktury wraz z przełącznikiem **Szczegóły procesu**, który utrzymuje kolumny PID, czasu pracy i pojedynczej instancji zwinięte do momentu ich rozwinięcia. Zakładka **Wydania i historia** leniwie ładuje dowody uruchomienia oraz zapisane wyniki po otwarciu i odpytuje stan wydania wyłącznie wtedy, gdy jest aktywna. Zakładka **Konfiguracja** pokazuje deklarację oraz politykę infrastruktury. Dla operatora uprawnionego do wprowadzania zmian zakładka ta nosi nazwę **Konfiguracja i akcje**. Uruchamianie, wdrażanie i zatrzymywanie korzystają ze standardowych ścieżek przeglądu oraz autoryzacji.

Stos z potwierdzonym podpisanym zatrzymaniem udostępnia operatorom akcję **Wznów zainstalowane aplikacje**. Strona szczegółów wyświetla pokwitowanie każdego celu, potwierdzone aplikacje oraz przyczynę błędu. Po częściowym odzyskaniu lub w przypadku starszego pokwitowania przycisk **Przejrzyj nowe zatrzymanie…** otwiera inwentarz w celu ponownego przeglądu. Zobacz [Wznawianie zainstalowanych aplikacji](./projects.md#resume-installed-applications).

Akcja **Diagnozuj**, dostępna na karcie stosu lub na stronie jego szczegółów, otwiera raport gotowości na żądanie. Jest ona niezależna od uruchomienia: nigdy nie aprowizuje usług, nie startuje aplikacji, nie wykonuje poleceń kontroli kondycji kontenerów ani nie stosuje migracji. Wskaźnik postępu pojawia się natychmiast; wyniki zawierają czas obserwacji, poszczególne przyczyny oraz kolejne kroki. Filtr **Wymaga uwagi** ukrywa zweryfikowane kontrole. Nieudane odświeżenie zachowuje poprzedni raport i oznacza go jako nieaktualny.

Raport rozróżnia statusy **Zweryfikowano**, **Planowana zmiana**, **Zablokowano** oraz **Niezweryfikowano**. Brakujący kontener PostgreSQL może oznaczać planowane utworzenie; nazwa należąca do innego stosu lub zajęty port stanowią blokadę. Brakujące obrazy wymagają pobrania; brakujące wolumeny nazwane zostaną uruchomione jako puste. Brakujące montowania typu bind blokują uruchomienie zamiast być traktowane jako użyteczny pusty katalog konfiguracyjny.

Diagnostyka tylko do odczytu korzysta z zapisanych deklaracji startowych oraz bieżącej statycznej konfiguracji aplikacji. Brakujące lub zmienione deklaracje pozostają niezweryfikowane. Administratorzy mogą użyć akcji **Odśwież deklaracje…**, która jawnie importuje zaufany kod projektu w odizolowanych procesach, a następnie powtórzyć diagnostykę. Jest to uprawnienie niezależne od przeglądania raportu.

Pierwsza implementacja sprawdza lokalne wymagania wstępne dla Dockera. W przypadku zdalnych stosów weryfikuje konfigurację i rozmieszczenie, ale jawnie pozostawia wymagania wstępne hosta docelowego niezweryfikowane; nigdy nie wykorzystuje Dockera ze stacji roboczej jako dowodu dla zdalnego węzła. Aby uzyskać uzupełniające dowody dotyczące RPC i usług hosta, użyj diagnostyki węzłów oraz polecenia `omnitron infra inspect project/stack`. Poświadczenia bazy danych, schemat, migracje oraz poprawne uruchomienie aplikacji pozostają poza zakresem tego sprawdzenia.

Wskaźniki stosów i aplikacji oznaczają odpowiednio **uruchomione / skonfigurowane** oraz **wdrożenia online / skonfigurowane**. Projekt z jednym uruchomionym stosem zdalnym i jednym zatrzymanym stosem lokalnym wyświetla `1/2 stacks`, a sześć aplikacji zadeklarowanych w obu stosach wyświetla `6/12 apps`. Wybranie samego stosu lokalnego daje `0/1` i `0/6`. Stopka i pulpit odczytują stosy oraz aplikacje z tej samej odpowiedzi inwentarza; spóźnione odpowiedzi nie mogą nadpisać liczników innej przestrzeni roboczej. Nieudane obserwacje zachowują swoje wartości ze znacznikiem nieaktualności. Menu przestrzeni roboczej pokazuje łączną liczbę skonfigurowanych stosów dla nieaktywnych projektów zamiast prezentować nieobserwowany stan jako bieżący.

Karta wydania lokalnego stosu oznacza jego trwały wybór etykietą **Wydanie dla następnego uruchomienia**. Otwórz **Wdróż wydanie…**, aby sprawdzić wydanie. **Przygotuj wydanie** weryfikuje jego pliki przed oknem serwisowym. Jeśli deklaracje kandydata są nieobecne lub nieaktualne, administrator może wybrać **Aktualizuj deklaracje…** dla tego wydania i stosu. Okno dialogowe ponownie sprawdza dopuszczenie po przechwyceniu deklaracji. **Inspekcjonuj stos** otwiera cel, gdy jego bieżące procesy muszą zostać zatrzymane. Po potwierdzonym zatrzymaniu przycisk **Wdróż** uruchamia wybrany kod. Opcja **Użyj drzewa roboczego…** pojawia się na zatrzymanych stosach lokalnych dopuszczających uruchamianie ze źródeł. Uruchamia ona stos z katalogu przypisanego w rejestrze i zmienia wybór na potrzeby kolejnych restartów.

W widoku **Przejrzyj zatrzymanie…** włącz **Zachowaj infrastrukturę**, aby zatrzymać wyłącznie aplikacje. Potwierdzenie zmienia się wówczas na **Zatrzymaj aplikacje**, a inwentarz oznacza zachowane zasoby etykietą **Zachowane kontenery**. Gdy opcja jest wyłączona, **Zatrzymaj stos** usuwa wymienione **Kontenery do usunięcia** po zakończeniu pracy aplikacji. Zmiana trybu odrzuca poprzedni przegląd i pobiera nowy skrót; przycisk potwierdzenia pozostaje wyłączony, dopóki zastępczy przegląd się ładuje, jest niekompletny lub nie jest obsługiwany przez kontroler. Użytkownik z rolą przeglądającego może podejrzeć ten sam inwentarz, ale nie może wykonać żadnego z zatrzymań. Zachowane kontenery pozostają widoczne w diagnostyce środowiska uruchomieniowego nawet wtedy, gdy stan aplikacji to **Zatrzymana**. Żaden z trybów nie czyści wybranego wydania, a oba wyłączają automatyczne wznawianie aplikacji aż do jawnego uruchomienia.

Wybrany identyfikator oznacza intencję uruchomienia. Bieżąca kondycja aplikacji oraz dowody wydania pochodzące od właściciela opisują faktyczne wykonanie. Sam zapis transferu lub wybrany identyfikator nie przesądzają o tym, że każdy działający proces załadował to wydanie. Zobacz [Przypinanie lokalnego stosu](./releases.md#pin-a-local-stack), aby poznać granice możliwości CLI oraz odzyskiwania danych.

### Logi {#logs}

Globalna przeglądarka obejmuje lokalne i replikowane logi aplikacji. Wybierz konkretny uchwyt aplikacji oraz, opcjonalnie, zdalny węzeł z rejestru. Domyślnie wyświetlany jest log demona; wybranie **All Apps** usuwa ten filtr aplikacji.

Ścieżka **Nodes → Diagnostics → Running on this node → Logs** przenosi zarówno aplikację, jak i węzeł z rejestru do widoku `/logs?app=…&node=…`. Działa to także w przypadku aplikacji, których projekt produkcyjny nie widnieje w rejestrze na maszynie lokalnej. Ta sama diagnostyka pokazuje ocenę kondycji każdej aplikacji oraz poszczególne testy kontrolne, niezależnie od statusu procesu: proces działający online nadal może mieć wadliwą kolejkę poczty.

Diagnostyka raportuje transport RPC, uwierzytelnianie, aktualność sygnałów heartbeat oraz czasy ponowień oddzielnie od zaległości replikacji i potwierdzeń. Błędy odczytu zachowują swoją przyczynę, zamiast wyglądać jak pusta kolejka lub niesprawdzony węzeł. Naprawy historyczne pokazują osobne liczniki zweryfikowanych i przywróconych wpisów; nieczytelny dziennik uzgodnień pozostaje ostrzeżeniem. Ta sama interpretacja jest dostępna przez polecenie `omnitron node check <id>`; zobacz sekcję o [diagnostyce operacyjnej](./diagnostics.md#rpc-connection-and-replication).

Diagnostyka oddziela kanał replikacji od opcjonalnego przekaźnika telemetrii. Każdy zaktualizowany węzeł udostępnia obserwację swojego przekaźnika: kontroler może raportować lokalny agregator bazy danych, natomiast worker jawnie raportuje **not applicable** i wskazuje na trwałą replikację. Brakujący punkt końcowy na starszym backendzie pozostaje oznaczony jako **unavailable**, podobnie jak błędy uwierzytelniania i łączności. CLI i Console interpretują ten sam kontrakt; brak danych nigdy nie zamienia się w zmyślony odczyt o pełnej sprawności lub zerowej utracie danych.

Tryb na żywo odpytuje `OmnitronLogs.streamLogs`; zakresy czasu i starsze strony korzystają z `queryLogs`. Oba mechanizmy stosują te same filtry węzła, aplikacji, poziomu i etykiet. Paginacja historii zamraża obie granice `from` oraz `to` i na każdej stronie ponownie odczytuje wiersz graniczny; jeśli historia przesunie się pod kursorem, Console wyświetli monit o odświeżenie zamiast pomijać lub duplikować wpisy. Wyczyszczenie filtrów zachowuje wybrane parametry URL projektu i stosu. Pola wyszukiwania aplikacji, węzła i treści wiadomości pozostają widoczne. Przycisk **Filters** rozwija etykiety, poziomy, zakresy czasu oraz polecenie CLI do skopiowania; jego licznik pokazuje aktywne grupy filtrów zaawansowanych nawet po zwinięciu. Zwinięcie tego panelu nie resetuje zapytania. Na wąskich ekranach komunikaty zajmują osobny wiersz i rozwijają się za pomocą klawisza Enter, spacji lub wskaźnika, w tym wpisy bez ustrukturyzowanych metadanych. Kolory tekstu i poziomów ważności podążają za aktywnym motywem jasnym lub ciemnym.
Wyszukiwanie dopasowuje dosłowny tekst komunikatu w zapisanych rekordach. Filtr poziomu dopasowuje dokładnie każdy wybrany poziom w widokach na żywo i historycznych. Wybierz `unknown`, aby znaleźć komunikaty, których źródło nie podało rozpoznawalnego poziomu ważności. Aby uzyskać ten sam wybór na węźle zdalnym, użyj `omnitron logs <app> --node <node> --level unknown`. Hierarchiczny filtr CLI, taki jak `--level warn`, obejmuje również wyższe poziomy ważności. Rozwiń wiersz, aby zbadać jego węzeł źródłowy i ustrukturyzowane metadane.

Przycisk kopiowania udostępnia polecenie `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` dla wybranego zakresu aplikacji i węzła. Filtry wyszukiwania, poziomu i czasu nie są uwzględniane w tym bazowym poleceniu; opcja CLI `--grep` przyjmuje wyrażenie regularne.

### Metryki {#metrics}

Sekcja **Metrics** wykorzystuje wykresy Prism dla CPU i pamięci rezydentnej, z oknami 5-minutowym, 15-minutowym i 1-godzinnym. Przedziały agregacji to odpowiednio średnie 10-sekundowe, 30-sekundowe i 1-minutowe. Etykiety czasu używają lokalnej strefy czasowej przeglądarki, a wartości bajtowe korzystają z jednostek binarnych (KiB, MiB, GiB). Zużycie CPU nie jest ograniczane do 100%.

W przestrzeni roboczej systemu karty podsumowują procesy kontrolera. W projekcie zliczają aplikacje w wybranych stosach, korzystając z tego samego inwentarza co **Applications**. Historie zachowują tożsamość metryki, aplikacji oraz węzła raportującego. Aliasy zdalnych stosów są rozwiązywane na podstawie wdrożeń stosów i rejestru węzłów; pasująca nazwa aplikacji na innej maszynie nie jest uwzględniana. Sumy na poziomie aplikacji są ustawieniem domyślnym; serie procesów potomnych włącza się opcjonalnie i nie wolno ich doliczać do sum nadrzędnych.

- Wybierz etykietę serii wskaźnikiem lub klawiaturą, aby ją ukryć lub pokazać.
- **Data** otwiera przewijaną klawiaturą tabelę z najnowszą wartością, średnią, szczytem, liczbą próbek i czasem ostatniej próbki. Średnia i szczyt opisują zwrócone przedziały, a nie surowe ekstrema na poziomie pojedynczych zdarzeń.
- Brakujące przedziały przerywają linię. Puste okno i nieudane zapytanie mają różne stany; nieudane odświeżenia zachowują poprzedni wykres wraz z widocznym ostrzeżeniem.
- **Live** steruje odpytywaniem co 10 sekund. Ręczne odświeżenie pozostaje dostępne. Zmiana zakresu lub okna ładuje wybrany zestaw jednorazowo, nawet gdy tryb Live jest wstrzymany.
- Zbieranie logów obejmuje wyraźnie cały zakres demona. Opcjonalny panel **Log store** pokazuje skumulowane liczniki dla wszystkich projektów, niezależnie od wybranego okna czasowego. Skanowanie magazynu uruchamia się tylko wtedy, gdy panel jest rozwinięty, automatycznie najwyżej raz na minutę.

Użyj [Kreatora pulpitu](#dashboard-builder) w dowolnej przestrzeni roboczej, aby komponować panele. Jego wykresy CPU i pamięci korzystają z tych samych przechowywanych obserwacji co strona **Metrics** projektu.

### Topologia {#topology}

Akcja **Workspace** otwiera [edytor celów](./topology.md): wersjonowane szkice, walidację rozmieszczenia, dowody połączeń i recenzowaną akceptację. Zaakceptowane cele są oddzielone od konfiguracji wdrożeń i restartów; edytor nie wykonuje migracji w czasie rzeczywistym.

Widok `/topology` to diagram wdrożenia budowany na podstawie `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` oraz `OmnitronInfra.listContainers`. Pokazuje on maszyny, aplikacje, aprowizowane usługi i bramę wybranego stosu. Krawędzie reprezentują zadeklarowaną własność lub zależności usług, a nie zaobserwowany ruch sieciowy. Niepełny odczyt jest jawnie oznaczany.

Graf otwiera się w czytelnej skali (100%, gdy mieści się jedna karta), zamiast zmniejszać całe wdrożenie, aby zmieściło się w oknie. Kompaktowe karty Prism pokazują nazwę, stan i kluczowe odczyty; listy procesów, identyfikatory obrazów i pełna konfiguracja pozostają w inspektorze. Grafy zależności wykorzystują tory konsument/dostawca z wyraźnym korytarzem trasowania; na wąskich ekranach przechodzą w jedną kolumnę. Grafy bez dowodów zależności używają zwartej siatki. Inspektor Connections wyjaśnia dowody dla każdego powiązania.

Pasek narzędzi zapewnia wyszukiwanie węzłów, widoki grafu i listy, powiększenie, blokadę rozmieszczenia, tryb pełnoekranowy oraz odświeżanie. **Fit graph** pokazuje wszystkie węzły. Kliknij wartość procentową, aby wrócić do czytelnej skali. Przeciągnij płótno, aby je przesuwać, wykonaj gest uszczypnięcia, aby przybliżyć lub oddalić, albo przytrzymaj Ctrl/Command podczas przewijania, aby zmienić powiększenie. Gdy płótno ma fokus, klawisze strzałek przesuwają widok, `+` i `-` zmieniają powiększenie, `0` dopasowuje cały graf, a `1` przywraca czytelną skalę. Minimapa ma margines wokół swojego obszaru widoku i pojawia się, gdy na płótnie jest wystarczająco dużo miejsca, również przy otwartym inspektorze.

Przeciągnij kartę, aby zmienić jej położenie. Karta z fokusem porusza się za pomocą klawiszy strzałek. Przytrzymaj Shift, aby przesunąć ją dalej. Opcja **Lock node positions** zapobiega przypadkowemu przesunięciu. Rozmieszczenie utrzymuje się mimo odpytywania i przeładowań w tej przeglądarce dla wybranego projektu i stosu. **Arrange nodes** czyści zapisane pozycje i przywraca układ responsywny. Wyszukanie lub wybranie węzła przywołuje go w pole widzenia w czytelnej skali. Przesunięcie karty zmienia wyłącznie jej pozycję na mapie.

Zadeklarowane powiązania używają odrębnych portów i omijają karty znajdujące się po drodze. Współdzielone zależności korzystają z osobnych ścieżek. Połączenia między kartami w tej samej kolumnie wykorzystują wolną przestrzeń obok nich. Szerokie płótna układają grupy wdrożeń obok siebie. Wąskie ekrany prezentują jedną kolumnę. Wybierz węzeł, aby podświetlić jego bezpośrednie powiązania, lub wybierz **Focus links**, aby je odizolować. Otwórz **Connections**, aby zobaczyć zapisane dowody. Jeśli karta zasłania trasę, jej relacja nadal jest dostępna na tej liście.

Wybranie węzła otwiera inspektor obok grafu na szerokich oknach oraz arkusz modalny na wąskich oknach. Zakładki Prism udostępniają dostępne widoki: przegląd, połączenia, konfigurację, metryki i logi. Historia CPU i pamięci dla aplikacji lokalnych pochodzi z usługi metryk, a nie z próbek wymyślonych w chwili otwarcia panelu. Odczyty aktualizują się wraz z odpytywaniem; zmiana zakresu czyści poprzedni wybór. Nieznana pojemność hosta nie jest renderowana jako wskaźnik. Lokalne kontrolki cyklu życia podlegają uprawnieniom Console; aplikacjami zdalnymi nadal zarządza się poprzez przypisany im stos.

### Kontenery {#containers}

Widok `/containers` w przestrzeni roboczej Omnitron pokazuje inwentarz Dockera tego kontrolera, w tym kontenery płaszczyzny sterowania oraz nieprzypisane. W projekcie opcja **All stacks** pokazuje lokalne kontenery należące do tego projektu oraz linki do jego zdalnych stosów. Wybór lokalnego stosu zawęża tabelę do wpisanych w rejestrze etykiet własności tego stosu. **Local total** zlicza wiersze w tym zakresie.

Wybranie stosu zdalnego lub klastrowego wyświetla infrastrukturę tylko do odczytu pogrupowaną według węzłów, z takimi samymi obserwacjami jak na stronie szczegółów stosu. Każdy dostępny wiersz pokazuje usługę i kontener wraz ze zgłoszonymi portami, cyklem życia, kondycją i konfiguracją. Węzeł może zgłosić pusty inwentarz. Niedostępny inwentarz pokazuje swoje pokrycie oraz ewentualny zgłoszony powód. Rozwiń **Configured services**, aby zbadać deklaracje, których stan uruchomieniowy nie został jeszcze zaobserwowany.

Bezpośrednie wejście ładuje brakujące lokalizacje stosów za pośrednictwem współdzielonego magazynu projektu. Nieznane lokalizacje pokazują stan ładowania; nieudane odczyty wyjaśniają przyczynę błędu i oferują ponowienie próby. Strona nigdy nie traktuje niedostępnych metadanych stosu jako dowodu na brak zdalnych stosów. Pasek statusu odpowiada za ciągłe odświeżanie, a współbieżni odbiorcy współdzielą jedno żądanie.

Inwentarz pokazuje zaobserwowany status, obraz, kondycję, opublikowane porty i zakres. Status **Not reported** nie potwierdza prawidłowej kondycji. Logi można przeglądać bezpośrednio z poziomu wiersza. Uruchamianie, zatrzymywanie, usuwanie i ładowanie logów pokazują postęp na właściwym kontenerze oraz zapobiegają współbieżnym duplikatom akcji. Po żądaniu zmiany cyklu życia Console odświeża zaobserwowany inwentarz przed odblokowaniem kolejnej akcji. Przekroczenie limitu czasu lub rozłączenie RPC oznacza, że potwierdzenie jest niedostępne: operacja mogła już zostać zakończona. Console sygnalizuje tę niepewność i nigdy nie ponawia mutacji automatycznie. Jeśli odświeżenie również się nie powiedzie, tabela zachowuje ostatni inwentarz wraz z osobnym błędem odczytu; przed ponowieniem próby sprawdź bieżący stan. Pozostałe błędy zachowują zgłoszony powód. Akcje cyklu życia nadal podlegają rolom i własności. Wskaźnik **Read only** wyjaśnia ograniczenia klastra lub platformy; przenieś na niego fokus, aby sprawdzić przyczynę.

### Wdrożenia {#deployments}

Otwórz **Deployments** w przestrzeni roboczej systemu, aby zobaczyć transfery oraz odnotowane uruchomienia w poszczególnych projektach. Wybierz projekt lub stos, aby zawęzić tabelę. Odnotowany stos ze znanym właścicielem kieruje do stosu tego projektu. Otwórz **Stacks**, aby zbadać jego bieżący stan, **Releases**, aby wybrać kompilację, lub **Audit**, aby zobaczyć pełną historię zdarzeń.

Domyślna tabela pokazuje ostatnie odnotowane uruchomienie dla każdego stosu, w tym jego źródło, wykonawcę i wydanie, jeśli zostały zapisane. Nie stanowi to dowodu na to, co działa obecnie. Osobna starsza tabela aplikacji przechowuje wcześniejsze rekordy, w których żądane etykiety wersji i statusy powodzenia nie potwierdzały wdrożenia artefaktu. Jej stara ścieżka mutacji jest wyłączona zarówno w RPC, jak i w Console; do wdrażania lub powrotu do poprzedniego wydania używaj przepływu wydań i stosów.

Obserwacje transferów podążają za wybranym projektem i stosem, w tym za importowanymi konfiguracjami. Każdy wiersz pokazuje węzeł, aplikację, ostatnią fazę oraz komunikat diagnostyczny. Sekcja **Transfer details** udostępnia identyfikator operacji, czas obserwacji oraz ewentualny identyfikator wydania. Nieaktualna lub przerwana obserwacja wskazuje, że status ukończenia jest nieznany. Starsze kontrolery mogą zwracać nieprzypisane obserwacje, które mają osobną rozwijaną listę. Strona żąda wyłącznie widoków dozwolonych dla bieżącego użytkownika. CLI udostępnia te same obserwacje poprzez polecenie `omnitron stack progress`.

### Alerty {#alerts}

Otwórz **Alerty** w globalnej nawigacji, aby wyświetlić alerty ze wszystkich przestrzeni roboczych. Gdy pasek stanu pokazuje liczbę aktywnych alertów, kliknij ją, aby przejść bezpośrednio do sekcji **Aktywne alerty** pod adresem `/alerts#firing`. Działa to również z poziomu przestrzeni roboczej projektu. Link na pasku stanu wymaga uprawnień do odczytu podsumowania alertów, aktywnych alertów oraz reguł.

Powiadomienia na pulpicie i dźwiękowe korzystają z uprawnienia do odczytu aktywnych alertów. Pierwszy udany odczyt zapamiętuje alerty, które są już aktywne. Kolejne alerty o ważności równej lub wyższej od wybranej w **Ustawieniach** mogą powiadamiać Cię z dowolnej strony, w tym z karty działającej w tle. Odebranie dostępu lub wylogowanie odrzuca oczekujące odczyty. Nowo autoryzowana sesja zaczyna z własną listą aktywnych alertów.

Lista aktywnych alertów pokazuje do 100 najnowszych uruchomionych alertów wraz z ich ważnością, komunikatem i czasem uruchomienia. Potwierdzony alert pozostaje na liście do momentu rozwiązania. Jeśli alerty ustąpią przed otwarciem linku, sekcja wyświetli informację o braku aktywnych alertów. Zarówno potwierdzenie alertu, jak i edycja jego reguły wymagają odpowiedniego uprawnienia.

### Potoki {#pipelines}

Otwórz **Potoki**, aby edytować definicje, oraz **Uruchomienia**, aby przejrzeć kroki zapisanego uruchomienia. Od wersji 0.4.13 wybrana przestrzeń robocza filtruje definicje według ich bieżących celów, a uruchomienia według celów zapisanych w momencie przyjęcia zadania. Definicja mająca cele w kilku stosach pojawia się w każdej pasującej przestrzeni roboczej. Starsze potwierdzenie zawierające wyłącznie projekt jest widoczne w sekcji **Wszystkie stosy** dla tego projektu. W przerwanym uruchomieniu użyj **Sprawdź zdalne potwierdzenia**, aby zweryfikować cel, lub **Kontynuuj pozostałe kroki**, aby wznowić zweryfikowane prace.

### Ślady {#traces}

`/traces` to przeglądarka rozproszonych śladów o zasięgu systemowym, oparta na `OmnitronTraces.queryTraces` oraz `OmnitronTraces.getServiceMap`. Oba wywołania RPC działają równolegle przez `Promise.allSettled` w 15-sekundowym cyklu odpytywania (z ręcznym odświeżaniem przyciskiem na pasku narzędzi lub klawiszem `R`), dzięki czemu błąd jednego punktu końcowego wyświetla ostrzeżenie bez wygaszania drugiego widoku.

Listę ostatnich śladów (do 50 pasujących śladów, stronicowaną przez `AdminDataTable`) możesz filtrować według pól **Usługa**, **Operacja** i **Minimalny czas trwania (ms)** lub zresetować wszystkie filtry jednym kliknięciem. Rozwinięcie wiersza śladu otwiera hierarchię **SpanWaterfall**, prezentującą dla każdego spana usługę, operację, względny pasek na osi czasu, czas trwania oraz etykietę statusu `ok` / `error`. Obok listy widok **Mapa usług** zestawia w tabeli liczbę wywołań ze źródła do celu, średnie opóźnienie oraz odsetek błędów (wyróżniony, gdy wskaźnik błędów przekracza 5%).

### Węzły {#nodes}

`/nodes` — inwentarz węzłów floty. Dla każdego węzła:
- Status, nazwa hosta i znacznik czasu ostatniej aktywności.
- Pasek dostępności (90 dni z zielonymi, żółtymi i czerwonymi segmentami — obsługiwany przez `getUptimeBar`).
- Czas ostatniego odnotowanego testu kondycji odświeża się wraz ze statusem węzła, niezależnie od wolniejszej agregacji historycznej. Niedostępny odczyt historii zachowuje ostatnie dane i wyświetla ostrzeżenie.
- Test łączności SSH.
- Akcje dla węzła: opróżnienie, usunięcie, edycja.
- Edycja hosta, portu SSH, użytkownika lub metody uwierzytelniania węzła czyści wszystkie wprowadzone szkice poświadczeń SSH i blokuje przycisk **Zapisz** do momentu jawnego wybrania klucza z listy lub podania hasła dla nowego miejsca docelowego; wykryte klucze nigdy nie są wybierane automatycznie. Zmiana nazwy węzła zachowuje zapisane poświadczenia. Zastąpienie zaszyfrowanego klucza wymaga podania nowego hasła klucza albo jawnego zaznaczenia opcji usunięcia zapisanego hasła. Utrata dostępu do wykrywania kluczy czyści wyłącznie pola klucza i hasła klucza.
- **Diagnozuj** raportuje uczestnictwo w klastrze oraz operacje odbiorcy ogłaszane przez ten backend. Brak informacji o uczestnictwie ze starszego demona jest oznaczany jako nieznany.

W sekcji **Węzły → Zarządzane aktualizacje backendu** administrator wybiera kompilację oraz kolejność serwerów. **Przygotuj z katalogu kontrolera** dystrybuuje pasujące zapieczętowane środowisko uruchomieniowe na każdy serwer. Przygotowanie natychmiast zwraca link i pokazuje postęp kwalifikacji. Przed wybraniem **Zastosuj zweryfikowany plan** sprawdź kandydata, właściciela oraz cel wycofania dla każdego serwera. Użytkownicy z dostępem tylko do odczytu mogą ponownie otworzyć potwierdzenie, aby sprawdzić, co zostało ukończone i gdzie wykonanie się zatrzymało. Zobacz [przekazanie floty](./backend-handoff.md#upgrade-a-fleet-of-managed-backends), aby poznać szczegóły przygotowania artefaktów, polecenia CLI oraz procedury odzyskiwania.

### Kopie zapasowe {#backups}

Otwórz **Infrastruktura → Kopie zapasowe** (`/backups`, zasięg systemowy), aby przeglądać pokrycie kopiami zapasowymi, wpisy archiwów i potwierdzenia operacji bez wprowadzania zmian. Strona wymaga co najmniej jednego z uprawnień: `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` lub `OmnitronBackups.listOperations`. Każda karta ładuje się niezależnie po otwarciu, posiada przycisk ręcznego odświeżania **Odśwież** i ukrywa poprzednie wiersze w razie błędu odczytu:

- **Pokrycie** (`getBackupStatus`): ostrzeżenia o wstrzymaniu przyjmowania zadań lub niepotwierdzonych operacjach, skonfigurowane harmonogramy (następne uruchomienie, wynik ostatniego przebiegu, liczba błędów, pominięć i wykluczeń), zaplanowane wykluczenia oraz pokrycie poszczególnych stosów.
- **Archiwa** (`listBackups`): tabela z możliwością wyszukiwania według pochodzenia, bazy danych, bucketa lub identyfikatora archiwum wraz z datą UTC i rozmiarem, wyraźnie oznaczająca starsze nieodnotowane źródła pochodzenia oraz zakres treści obiektów.
- **Operacje** (`listOperations`): oczekujące i zweryfikowane potwierdzenia kopii zapasowych oraz przywracania, w tym identyfikatory operacji i stany `Reviewed · outcome still unknown`.

Wyświetlane rekordy archiwów i nazwy harmonogramów pochodzą z indeksu kontrolera; nie weryfikują one osiągalności miejsca docelowego ani nie potwierdzają gotowości do przywrócenia. Do wprowadzania zmian i odzyskiwania operacyjnego używaj [`omnitron backup`](./cli.md#backups).

### Projekty {#projects}

`/projects` to rejestr projektów o zasięgu systemowym, odświeżany co 15 sekund, gdy karta jest widoczna, i odzwierciedlany przez przełącznik przestrzeni roboczych w nagłówku. Każda karta wyświetla nazwę wyświetlaną projektu i identyfikator w rejestrze, liczbę aktywnych stosów względem łącznej liczby stosów w rejestrze (z rozróżnieniem na podstawowe i zaimportowane źródła konfiguracji), bezwzględną ścieżkę katalogu, włączone stosy oraz czas od dodania do rejestru; wybranie karty otwiera przestrzeń roboczą tego projektu.

Dostępne akcje zależą od uprawnień `OmnitronProject`:

- **Utwórz projekt** (`reviewProjectCreation` oraz `createProject`) — generuje szkielet zweryfikowanego projektu startowego.
- **Dodaj istniejący projekt** (`addProject`) — dodaje do rejestru istniejący katalog repozytorium zawierający konfigurację Omnitron (po wstępnym sprawdzeniu za pomocą `omnitron init --existing --check`).
- **Importuj stosy** (`importConfiguration`) — dołącza konfiguracje stosów z podkatalogów do wybranego projektu.
- **Ustawienia projektu** (`updateProject`) — aktualizuje zapisaną w rejestrze ścieżkę repozytorium i wyświetla listę dołączonych konfiguracji stosów.
- **Usuń projekt** (`removeProject`) — usuwa projekt z rejestru bez kasowania jakichkolwiek plików na dysku. Usuwanie pozostaje zablokowane, dopóki `runningStacks > 0`, aż wszystkie działające stosy w tym projekcie zostaną zatrzymane.

### System {#system}

Otwórz `/system`, aby sprawdzić hosta, na którym działa demon. Pole **Host** wybiera połączonego demona lub węzeł sieci mesh z rejestru, jeśli Twoja rola zezwala na odczyty zdalne. Wybrany węzeł i karta szczegółów są zapisywane w adresie URL. Każdy odczyt wskazuje raportującego hosta, czas zebrania danych oraz czas trwania. Tryb **Na żywo** odpytuje co pięć sekund, gdy karta jest widoczna. Wstrzymaj go, aby porównać wartości, lub użyj **Odśwież migawkę systemu**, aby wykonać pojedynczy odczyt.

W wersji Omnitron 0.4.15 przycisk **Sprawdź pamięć masową** otwiera odczyty sprzętowe, gdy wybrany host zgłasza usterkę. Na karcie **Pamięć masowa** stan sprzętu i pojemność systemu plików pozostają widoczne niezależnie od siebie. Możesz zobaczyć, ile składowych lustra jest zsynchronizowanych, nawet gdy system plików ma dużo wolnego miejsca. Zobacz [Diagnozowanie zdegradowanego lustra](diagnostics.md#host-storage-health).

Kontroler prosi wybrany węzeł o jego własną migawkę za pośrednictwem uwierzytelnionej sieci mesh. Obie strony muszą obsługiwać ten odczyt. Jeśli starszy węzeł odrzuci poświadczenie mesh, strona wskaże nazwę węzła oraz uprawnienie do sprawdzenia. Użytkownik z dostępem tylko do odczytu może wybrać węzeł. Poświadczenie węzła może odpowiadać wyłącznie w imieniu własnego hosta.

Obciążenie CPU, przydzielona pamięć, najbardziej zapełniony punkt montowania oraz przepustowość sieci tworzą zwięzłe podsumowanie. Karta **Przegląd** zawiera czas pracy hosta i demona, pamięć procesu, zgłoszoną kompilację oraz rozwijane obciążenie poszczególnych rdzeni. Karta **Pamięć masowa** wyświetla wszystkie zgłoszone punkty montowania według stopnia wykorzystania wraz z dostępnymi bajtami. Karta **Sieć** prezentuje zgłoszone interfejsy zewnętrzne z obiema rodzinami IP oraz prędkością łącza. Na zaktualizowanych węzłach równorzędnych przepływność sumuje aktywne interfejsy zewnętrzne po pojawieniu się próbek. Starsze węzły równorzędne raportują swój pierwotny zakres próbkowania sieci.

Częściowa migawka wymienia każdy brakujący kolektor oraz przyczynę braku danych. Niedostępny węzeł równorzędny zachowuje własny ostatni odczyt wraz z ostrzeżeniem. Przełączenie hosta czyści poprzedni odczyt. Migawka starsza niż 15 sekund jest oznaczana jako nieaktualna. Zdalny zegar wyprzedzający czas lokalny o ponad 15 sekund jest raportowany osobno. CLI oraz agenci mogą uzyskać tę samą migawkę poleceniem `omnitron --json system --node <id>`.

### Kreator dashboardów {#dashboard-builder}

Otwórz `/dashboard-builder`, wybierz dashboard, a następnie wybierz **Edytuj układ**. Przycisk **Dodaj panel** pozwala wybrać liczbę aplikacji i sumy zasobów, zachowaną historię CPU lub pamięci, awarie i restarty, środowisko uruchomieniowe kontrolera lub aktywne alerty. Ustaw tytuł, szerokość oraz opcjonalną dokładną nazwę aplikacji. Panel aplikacji podąża za wybranym projektem i stosem. Panele kontrolera jawnie określają swój zasięg.

Użyj opcji panelu, aby go edytować, przesunąć wcześniej lub później albo usunąć. Działania te obsługiwane są z klawiatury. Na wąskich ekranach karty układają się w jedną kolumnę. Akcja **Dane** na wykresie otwiera dokładne obserwacje stojące za nim. Wykresy historyczne korzystają z zachowanych próbek z ich oryginalnymi znacznikami czasu. Brakujące próbki pozostawiają luki. Niedostępne źródło lub brakujące uprawnienie jest sygnalizowane na właściwym panelu. Nieudane żądanie alertów nie może zmienić się w wynik zerowy.

Gdy tryb **Na żywo** jest wstrzymany, wybranie innego źródła danych lub okna historii powoduje jednorazowy odczyt. **Odśwież** żąda kolejnej obserwacji.

**Opcje dashboardu → Ustawienia** pozwala zmienić nazwę, interwał odświeżania i okno historii. **Nowy dashboard** tworzy pustą tablicę. **Duplikuj** tworzy niezależny układ. **Eksportuj układ** i **Importuj układ** przenoszą wersjonowany JSON między przeglądarkami. Import waliduje układ i tworzy osobny dashboard. Zmiany układu zapisywane są w tej przeglądarce. Jeśli pamięć przeglądarki odrzuci zapis, wyeksportuj układ sesji przed zamknięciem. Dokument zawiera definicje paneli oraz filtry. Pomiary i uprawnienia pochodzą z odbierającej konsoli.

### Ustawienia {#settings}

`/settings` korzysta z czterech kart Prism dla zalogowanego konta oraz lokalnych preferencji alertów w przeglądarce:

- **Ogólne** — wyświetla bieżący profil konta (nazwę użytkownika, nazwę wyświetlaną, rolę, identyfikator użytkownika) wraz z kartą **Środowisko uruchomieniowe backendu** (`BackendRuntimeCard`).
- **Bezpieczeństwo** — samodzielna zmiana hasła walidowana po stronie klienta za pomocą `consolePasswordError` przed wywołaniem `OmnitronAuth.changePassword`.
- **Sesje** — wyświetla aktywne sesje z `OmnitronAuth.getActiveSessions`, oznacza bieżącą sesję (`current`), unieważnia pojedyncze inne sesje przez `OmnitronAuth.signOut` i udostępnia przycisk **Unieważnij wszystkie pozostałe**, gdy aktywna jest więcej niż jedna inna sesja.
- **Powiadomienia** — lokalne w przeglądarce (`localStorage`) przełączniki powiadomień na pulpicie (żądające uprawnienia `Notification` w przeglądarce po włączeniu), alertów dźwiękowych oraz minimalnego progu ważności (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Wybór motywu (**Jasny**, **Ciemny**, **Użyj motywu systemowego**) znajduje się w menu **Konto** w nagłówku, a nie na osobnej karcie w Ustawieniach.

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

Token dostępu przechowywany jest w `sessionStorage` pod kluczem `omnitron_token` (za pośrednictwem `SessionTokenStorage` z biblioteki Prism). Wylogowanie czyści ten token i wywołuje `OmnitronAuth.signOut({ sessionId })`. Metody `signIn`, `validateToken`, `validateSession`, `refreshSession` oraz `signOut` deklarują anonimowy dostęp transportowy. Identyfikatory sesji pozostają poświadczeniami na okaziciela (bearer); uwierzytelnione wylogowanie dodatkowo sprawdza właściciela sesji.

## RBAC w interfejsie użytkownika {#rbac-in-the-ui}

Aplikacja webowa korzysta z trzech ról ludzkich demona (`viewer`, `operator`, `admin`) za pośrednictwem `OmnitronAccess.describe()`. Odpowiedź jest budowana na podstawie aktywnych dekoratorów RPC oraz reguł autoryzacji. W przeglądarce nie jest utrzymywana żadna niezależna macierz ról.

| Obszar | Zachowanie |
| --- | --- |
| Nawigacja i chronione strony | Wyświetlane tylko wtedy, gdy przyznano powiązaną metodę odczytu (`/audit` wymaga zarówno `OmnitronAudit.available`, jak i `OmnitronAudit.list`; projektowe `/pipelines` wymaga `OmnitronPipelines.listWorkspace`; `/backups` wymaga dowolnego uprawnienia odczytu `OmnitronBackups`) |
| Kontrolki mutacji i okna dialogowe | Ukrywane, gdy brakuje odpowiedniej zdolności RPC |
| Dostęp (Access) | Wyświetla uprawnienia metod bieżącego konta; kontrolki kont administratorów wymagają własnych uprawnień |
| Przestrzeń robocza SSH | Tylko dla administratora, z weryfikacją aktywnej sesji i własności przy każdej operacji |
| Ustawienia (Settings) | Preferencje bieżącego konta/sesji oraz zmiany hasła |

`useAccess()` oraz `Can` wykorzystują typowane zdolności `service.method`; `AccessBoundary` korzysta z wpisu uwierzytelniania opartego wyłącznie na strażniku z Prism. Brakująca lub nieudana weryfikacja nie przyznaje żadnych uprawnień. Demon niezależnie egzekwuje uprawnienia dla każdego żądania. Zobacz [Dostęp do konsoli](./access.md), aby poznać ograniczenia i punkty rozszerzeń.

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

Konsola używa dwóch transportów dla jednego interfejsu Netron API. Typowane wywołania, takie jak `OmnitronLogs.queryLogs` i `OmnitronNodes.getKernelRollout`, korzystają z transportu HTTP pod `/netron/`. Zdarzenia push korzystają z transportu WebSocket pod `/ws`. Przeglądarka uwierzytelnia swojego peera Netron i subskrybuje przez `OmnitronEvents`.

Aplikacja webowa subskrybuje przez pojedynczą instancję `DaemonWsClient`
(`src/netron/ws-client.ts`), która zasila współdzielony magazyn czasu rzeczywistego.
Pasek stanu utrzymuje subskrypcję przez cały czas trwania uwierzytelnionej sesji Konsoli,
w tym przy bezpośrednim wejściu do Access, Files lub Terminal. Subskrypcje stron współdzielą
to samo połączenie; opuszczenie strony nie rozłącza paska stanu.

**Live** oznacza, że zarówno uwierzytelnienie, jak i subskrypcja zdarzeń zakończyły się powodzeniem.
**Polling** oznacza, że push jest niedostępny, a aktualizacje dostarcza ograniczone odpytywanie (polling).
Zwolnienie ostatniego konsumenta natychmiast resetuje stan połączenia; poprzednio
połączona strona nie może pozostawić nieaktualnego wskaźnika Live. Wylogowanie i unieważnione
sesje zamykają swoje subskrypcje. Reguły te dotyczą każdej autoryzowanej roli.

## Tryby budowania i uruchamiania {#build--run-modes}

### Tryb deweloperski {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klient RPC używa względnego `baseUrl`, dzięki czemu serwer deweloperski Vite
przekierowuje dla niego ruch do demona (zobacz `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP demona) oraz `/ws` → transport WebSocket
Netron demona na porcie `:9802`. Demon musi być już
uruchomiony (`omnitron up`).

Serwer deweloperski celowo działa na porcie `9810`, poza zakresem `9800`–`9803`.
Dawniej żądał portu `9802` — portu WebSocket demona — przez co
nie mógł się uruchomić, gdy działał demon, z którym miał rozmawiać,
a jego własne proxy `/ws` wskazywało z powrotem na niego samego. Zaloguj się tym samym kontem, którego używasz w
kompilacji produkcyjnej — migracja `001_initial_schema` przy pierwszym uruchomieniu demona tworzy jednego
użytkownika `admin` z hasłem `admin`, które przed wystawieniem na zewnątrz należy zmienić w Settings → Security. Dopóki te domyślne dane są w użyciu, uruchamianie Konsoli przechodzi w tryb loopback. Master odmawia publicznej rejestracji TCP/HTTP/WebSocket, dopóki sprawdzenie poświadczeń nie potwierdzi, że domyślne dane nie są już akceptowane; niedostępne sprawdzenie również blokuje publikację.

### Kompilacja produkcyjna {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Skompilowana paczka trafia do `webapp/dist/`. **Nie** jest ona serwowana
bezpośrednio przez demona — `omnitron webapp start` uruchamia kontener
`omnitron-nginx`, który montuje `dist/`, serwuje go na porcie
`:9800` i działa jako reverse proxy dla `/netron/*` do nasłuchiwacza HTTP demona
(`:9801`) oraz `/ws` do jego transportu WebSocket (`:9802`).

Działający kontener nginx może odczytywać ten katalog bezpośrednio. Do walidacji
podczas gdy Konsola obsługuje ruch, użyj [izolowanej kompilacji](#publishing-console-updates)
z poziomu katalogu głównego repozytorium Omni. Katalog wyjściowy musi być nowy.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Gdy zmiana dodaje usługi RPC, aktywuj backend i frontend razem.
`OmnitronAccess` i `OmnitronTerminal` są dopisywane podczas uruchamiania procesu master;
samo skopiowanie zasobów przeglądarki nie może ich aktywować. Zaplanuj restart demona wokół
nadzorowanych obciążeń, zweryfikuj nowe usługi przez CLI, a następnie przełącz
serwowane zasoby. Zachowaj poprzedni frontend na potrzeby wycofania zmian (rollbacku).

Przed restartem zapisz status każdej aplikacji i stan procesów potomnych,
a nie tylko zagregowaną liczbę procesów online. Sprawdź, czy natywne pliki wykonywalne nadal istnieją,
czy zainstalowany graf zależności rozwiązuje docelową instancję Titan oraz czy
niezmienne testy środowiska uruchomieniowego przechodzą pomyślnie. Długo działające procesy mogą pozostawać zdrowe
nawet po tym, jak ich zależności na dysku staną się niekompatybilne z nowym uruchomieniem.

Zachowaj poprzedni backend, frontend, konfigurację, spójną migawkę bazy
danych, pliki blokady (lockfiles) oraz faktyczne artefakty zależności. Sama rewizja kodu źródłowego ani
manifest haszy nie wystarczą do odtworzenia niezarchiwizowanego środowiska powiązanego z developmentem.
Nie zastępuj starego hasha integralności eksperymentu, aby dopuścić nowe zależności;
zgłoś osobną kontynuację i zachowaj jej poprzednie wyniki.

Po aktywacji zweryfikuj efektywne uprawnienia za pomocą `omnitron access show`,
porównaj każdy wcześniej działający proces z punktem odniesienia i oprócz statusu procesu
sprawdź stan zdrowia aplikacji. Przetestuj widoki ról admin, operator i viewer,
unieważnianie sesji oraz niezależnie zweryfikowane połączenie SSH. Upewnij się, że
zmiany zaufania i zdarzenia cyklu życia terminala pojawiają się w dzienniku Audit. Po weryfikacji usuń tymczasowe
konta testowe i zamknij testowe powłoki.

### Otwieranie aplikacji webowej {#open-the-webapp}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron webapp build` | Kompiluje paczkę (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Uruchamia kontener `omnitron-nginx` serwujący pliki statyczne + bramkę (`-f`/`--force` tworzy go ponownie) |
| `omnitron webapp stop` | Zatrzymuje i usuwa kontener nginx |
| `omnitron webapp status` | Raportuje, czy kontener konsoli działa / jest zdrowy |
| `omnitron webapp open` | Otwiera działającą aplikację webową w przeglądarce systemowej (najpierw ją uruchamia, jeśli jest zatrzymana) |

Wszystkie polecenia cyklu życia Konsoli obsługują `--json`, zwracając jeden ustrukturyzowany wynik
bez opisowych komunikatów postępu. Niepowodzenie kroku następczego po udanym uruchomieniu jest raportowane jako
`outcome: "applied"`, zamiast sugerować, że Konsola została ponownie zatrzymana.
Użyj `omnitron --json webapp status`, aby sprawdzić zaobserwowany stan kontenera;
zobacz [Wyjście CLI i rezultaty cyklu życia](./cli.md#webapp-console-ui).


## Przełącznik projektów {#project-switcher}

Nagłówek wyświetla przestrzeń roboczą wskazaną przez bieżący adres URL. Użyj menu przestrzeni roboczej, aby wrócić do projektu. Otwarcie odnośnika do innego projektu przenosi Cię do właściciela zasobu, nawet w nowej karcie. Przycisk Wstecz w przeglądarce wraca do poprzedniego adresu oraz jego filtra stosu.

## Puste i niedostępne dane {#empty--error-states}

Ukończona inwentaryzacja z zerową liczbą wpisów wyświetla stan pusty. Błąd pierwszego
odczytu wyświetla komunikat błędu oraz akcję ponowienia. Gdy odświeżenie zawiedzie po
wcześniejszym sukcesie, strony zachowujące ostatnią obserwację oznaczają ją jako nieaktualną.
Odmowa dostępu czyści chronione odczyty w danym widoku. Opóźniona odpowiedź
z poprzedniego widoku nie może ponownie go wypełnić. Przed ponowieniem sprawdź bieżącą
przestrzeń roboczą i uprawnienia.

## Charakterystyka wydajności {#performance-characteristics}

- **Podział kodu (code-splitting)** — każda strona jest ładowana przez `React.lazy`.
- **HMR** — Vite + SWC; natychmiastowe w trybie deweloperskim.
- **Odpytywanie + push** — strony odpytują demona w określonym interwale, a
  współdzielony magazyn czasu rzeczywistego `zustand` nakłada wypchnięte zdarzenia; brak
  warstwy pamięci podręcznej TanStack/React Query.
- **WebSocket** dla subskrybentów `OmnitronEvents` — jedno gniazdo
  `DaemonWsClient` na kartę.

## Dodawanie nowej strony {#adding-a-new-page}

1. Umieść stronę w `src/pages/` i dodaj jej leniwą trasę w `src/routes/index.tsx`.
2. Zadeklaruj zakres systemowy lub projektowy strony, wymagane uprawnienia RPC oraz obsługę filtra stosu w `src/routes/navigation.tsx`. Pasek boczny, paleta poleceń i strażnik tras odczytują tę samą definicję. Do linków prowadzących do zasobów używaj współdzielonego kreatora adresów URL przestrzeni roboczej.
3. Odczytuj dane przez typowaną usługę Netron w `src/netron/client.ts`. Wykorzystuj współdzieloną inwentaryzację dla danych projektu oraz `usePolledResource` dla niezależnie odświeżanych odczytów.
4. Przetestuj bezpośrednie wejście, zmiany przestrzeni roboczej oraz najmniej uprzywilejowaną rolę, która może korzystać ze strony.

## Antywzorce {#anti-patterns}

- **Przechowywanie sekretów w `localStorage`.** Przechowuj tam wyłącznie token uwierzytelniania;
  właściwym miejscem dla faktycznych sekretów jest `OmnitronSecrets` demona.
- **Odpytywanie zamiast subskrypcji.** Gdy `OmnitronEvents`
  już emituje zmianę, użyj tego mechanizmu — oszczędza to demonowi wielu
  zapytań RPC.
- **Omijanie `AuthGuard`.** Każda chroniona trasa powinna znajdować się
  pod wrapperem `<AuthGuard>`; doraźne sprawdzanie uprawnień na poszczególnych stronach
  rozjeżdża się z resztą systemu.
- **Bezpośrednie wywoływanie demona przez `fetch`.** Używaj typowanych
  proxy usług z `src/netron/client.ts` — przenoszą one
  token bearer i zapewniają pełne typowanie end-to-end z DTO demona.

## Administracja SSH i rolami {#ssh-and-role-administration}

[Przestrzeń robocza SSH](./terminal.md) zapewnia niezależne karty terminala, widok podzielony, wyszukiwanie, podgląd wklejanego tekstu oraz współdzielony cykl życia CLI/backendu przez Xec. Jest ładowana leniwie i po pierwszym użyciu pozostaje zamontowana podczas nawigacji.

[Dostęp](./access.md) prezentuje politykę działającego demona każdej roli ludzkiej. Administratorzy mogą tworzyć konta, zmieniać role i unieważniać sesje. Zmiany kont oraz ich wiersze audytu są zatwierdzane wspólnie; zapytania o katalog kont nigdy nie zwracają haszy haseł ani sekretów drugiego składnika.

## Kompaktowa nawigacja i przewijanie {#compact-navigation-and-scrolling}

Strony Console korzystają z pojedynczej ścieżki nawigacyjnej (breadcrumb) do określania położenia i nawigacji. Ukryty nagłówek pierwszego poziomu oraz tytuł karty przeglądarki zachowują nazwę strony na potrzeby ułatwień dostępu. Elementy nadrzędne w ścieżce używają routingu po stronie klienta, dzięki czemu przełączanie się między sekcjami zachowuje zamontowane przestrzenie robocze wraz z ich sesjami SSH. Akcje strony pozostają obok ścieżki; nagłówki treści nadal identyfikują karty i podsekcje.

Aktywny element paska bocznego wskazuje sekcję będącą właścicielem otwartego zasobu. Elementy nadrzędne ścieżki prowadzą do wykazów, do których operator ma uprawnienia odczytu. Przycisk Wstecz w przeglądarce przywraca stronę odsyłającą wraz z jej pierwotną przestrzenią roboczą i filtrem.

Powłoka aplikacji zajmuje cały dostępny obszar roboczy okna. Jej nagłówek, nawigacja i pasek stanu pozostają przypięte w oknie, podczas gdy zwykłe strony przewijają się w głównym obszarze. Panele SSH oraz płótno topologii zarządzają własnym przewijaniem wewnętrznym. Na wąskich ekranach pasek stanu stopniowo ukrywa drugorzędne szczegóły, zachowując informacje o połączeniu i kondycji aplikacji. Tokeny motywu Prism dostarczają kolory tła terminala, tekstu, kursora i zaznaczenia.


### Informacje zwrotne dla operacji {#feedback-for-operations}

Działania wywołane przez użytkownika reagują natychmiast w miejscu ich uruchomienia.
Współdzielony komponent `OperationStatus` w Console wyświetla nazwę operacji,
odpowiedni kontekst oraz czas oczekiwania; przyciski ładowania MUI zapobiegają
wielokrotnemu wysłaniu żądania. Po dziesięciu sekundach status wyraźnie informuje,
że nadal trwa oczekiwanie na potwierdzenie. Są to wskaźniki oczekiwania, a nie
szacunki postępu. Czytniki ekranu otrzymują status operacji bez odczytywania
aktualizacji co sekundę; preferencje ograniczenia ruchu są respektowane.

Ten mechanizm informacji zwrotnej jest używany przy nawiązywaniu i zamykaniu
połączeń SSH, otwieraniu i zapisywaniu plików, sterowaniu transferami, zmianach
kont i ról, imporcie stosów, odczytach/planach/zmianach topologii, zapisywaniu
definicji automatyzacji, czyszczeniu wydań oraz ręcznym odświeżaniu węzłów.
Błędy pozostają w oknie dialogowym lub przestrzeni roboczej, w której zlecono
operację. Mutacje nie są automatycznie ponawiane. Przekroczenie limitu czasu
żądania nie może być przedstawiane jako dowód, że zdalna operacja zakończyła się
niepowodzeniem lub została anulowana.

Podczas odświeżania w tle bieżący autoryzowany widok może zachować ostatni
poprawny odczyt. Jawne odświeżenie pokazuje własny stan oczekiwania. Transfery
zachowują postęp bajtów i plików przekazywany przez demona; przesyłanie
oczekujące na publikację nie oznacza zakończenia operacji wyłącznie dlatego,
że wszystkie bajty zostały już przesłane.

Kontrakt projektowy dla każdej nowej akcji jest taki sam: natychmiastowe
potwierdzenie przyjęcia, rzetelny stan oczekiwania, potwierdzony wynik lub błąd
umożliwiający podjęcie działania oraz szczegóły na żądanie. Główną informację
zwrotną należy utrzymywać obok kontrolki inicjującej; należy unikać duplikowania
banerów i okien dialogowych. Nieznany stan zakończenia jest osobnym stanem —
nigdy sukcesem ani zmyśloną wartością procentową. Fokus klawiatury i komunikaty
statusu dla technologii wspomagających są integralną częścią akcji, a nie
dodatkowym trybem interakcji.

CLI oraz agenci muszą otrzymywać te same kategorie wyników i identyfikatory
diagnostyczne co Console. W HTTP RPC stabilne kody liczbowe błędów rozróżniają
odmowę dostępu (403), utratę tożsamości (401), konflikty (409) oraz
niedostępność organu autoryzującego (503). Ani wskaźnik ładowania, ani angielski
komunikat błędu nie stanowią kontraktu dla automatyzacji.

### Czytanie rozwiniętego zdarzenia dziennika {#reading-an-expanded-log-event}

Rozwinięte zdarzenie stanowi kontynuację wybranego wiersza na jednej
powierzchni, z wąskim akcentem poziomu oraz wyrównanym kontekstem oddzielonym
cienkim separatorem. Komunikaty wielowierszowe zachowują podziały wierszy, a
długie tokeny zawijają się wewnątrz obszaru widoku. W wąskich oknach komunikat
przenosi się poniżej czasu, aplikacji i poziomu, a pola metadanych układają się
jedno pod drugim.

Naciśnięcie klawisza **Enter** lub **Spacja** na wierszu rozwija go.
**Escape** zwija zdarzenie i przywraca fokus na element rozwijający. Pola
aplikacji, czasy zdarzenia i przechwycenia, strumień źródłowy, ślad oraz etykiety
pozostają czytelne bez otwierania karty JSON. Opcja **Raw event** udostępnia
kompletny oryginalny rekord wraz z sekwencją przechwycenia i metadanymi odbioru.
**Copy JSON** kopiuje ten rekord, a w razie błędu schowka wyświetla rezerwowy
widok z tekstem do zaznaczenia.

### Tabele, filtry i nakładki {#tables-filters-and-overlays}

Współdzielone komponenty Prism `Table` oraz `AdminDataTable` zamykają
przewijanie poziome wewnątrz `TableViewport`. Ustaw fokus na nazwanym regionie
tabeli, aby przewijać go z klawiatury; wiersze z `onRowClick` akceptują również
klawisze Enter i Spacja bez przechwytywania zagnieżdżonych linków czy przycisków.
Paginacja pozostaje poza przewijanymi wierszami i dostosowuje swój układ, gdy
kontener jest wąski. Właściwość `maxHeight` ogranicza wysokość wierszy, a nie
paginacji. Console nadaje szerokim tabelom operacyjnym minimalną czytelną
szerokość zamiast ściskać ich kolumny w oknie.

Audyt to dostępna wyłącznie dla administratorów historia działań płaszczyzny
sterowania we wszystkich projektach; selektor przestrzeni roboczej nie zawęża
jej zakresu. Filtry zasobu, akcji i aktora są jawne. Każdy wiersz prezentuje
zwarty znacznik czasu, akcję, wynik oraz aktora. Rozwiń go kliknięciem,
klawiszem Enter lub Spacją, aby odczytać dokładny czas, zasób, pochodzenie
i ustrukturyzowane szczegóły za pomocą tego samego mechanizmu renderowania pól
co w dziennikach aplikacji. Klawisz Escape zwija szczegóły. Długie
identyfikatory zawijają się w obrębie wiersza.

Znaczniki aktorów zachowują rozróżnienie między **Local client** (`omnitron-local`,
CLI lub MCP dopuszczonym przez prywatne gniazdo Unix), **System** (własnym
działaniem demona), **Service** (innym podmiotem płaszczyzny sterowania) oraz
**User** (kontem Console). Pełna zapisana tożsamość pozostaje dostępna w
szczegółach; znacznik nie wymyśla nazwy użytkownika ani nie łączy odrębnych
podmiotów.

Przycisk **Load older** zamraża widoczną stronę i podąża za identyfikatorem
ostatniego wpisu. Serwer porządkuje remisy znaczników czasu według ID i porównuje
znaczniki czasu bezpośrednio w PostgreSQL, dzięki czemu niższa precyzja
znaczników czasu w JavaScript nie może prowadzić do pominięcia rekordów.
**Resume** lub **Refresh** przywraca najnowszą stronę. Usunięty kursor wymaga
odświeżenia; niedostępna historia nie jest przedstawiana jako pusty, prawidłowy
dziennik. Ustrukturyzowane szczegóły mają ograniczony rozmiar, a dane
uwierzytelniające są maskowane zarówno przy zapisie, jak i przy odczycie,
włącznie z zagnieżdżonymi tablicami ze starszych rekordów. Historyczne symbole
zastępcze `[object]` nie pozwalają odzyskać informacji, które nigdy nie zostały
zapisane.

Sekcja dostępu korzysta ze zwartego menu akcji konta, zwijanego wykazu ról oraz
wyszukiwarki uprawnień z możliwością wyczyszczenia i jawnym stanem braku
dopasowań. Uprawnienia nadal pochodzą z demona; zmiana układu wizualnego nie
modyfikuje zasad polityki.

Formularze i menu dziedziczą nadpisania MUI z biblioteki Prism. Okna dialogowe
wypełniają małe obszary widoku przy użyciu `100dvh`; ich zawartość przewija się,
podczas gdy przyciski akcji pozostają osiągalne. Długie etykiety menu zawijają
się, pary pól formularza układają się pionowo w małych oknach, a drugorzędne
akcje konta po zamknięciu zwracają fokus klawiatury do elementu wywołującego.
Aby przejrzeć operację przed wykonaniem, należy otworzyć okno potwierdzenia;
samo otwarcie menu lub formularza niczego nie wykonuje.

Wybór przestrzeni roboczej korzysta z tego samego menu MUI oraz odstępów Prism
co akcje wiersza, kontrolki Select i menu kontekstowe. Grupy w menu mają
symetryczne odstępy przy separatorach, a samo menu przewija się w obszarze
widoku jako pojedynczy region obsługiwany klawiaturą. Klawisze strzałek
przechodzą między pozycjami, a Home/End przenoszą na jego krańce. **Add project**
otwiera istniejący formularz rejestracji i jest dostępne wyłącznie przy
uprawnieniu `OmnitronProject.addProject`; samo otwarcie formularza niczego nie
rejestruje.

Wszystkie testy Console można uruchomić poleceniem
`pnpm --dir apps/omnitron/webapp test`. Polecenie to obejmuje zarówno testy w
`test/webapp`, jak i testy umieszczone obok kodu w `webapp/src`, korzystając z
tych samych aliasów co zestaw pakietu, w tym z rzeczywistych punktów połączeń
węzłów topologii.

Console przekazuje współdzielony motyw `omnitronTheme` z biblioteki Prism do komponentu `PrismProvider`. Motyw dostarcza jasne i ciemne powierzchnie, geometrię komponentów oraz stany interakcji.

## Przestrzeń robocza automatyzacji {#automation-workspace}

Administratorzy używają sekcji **Pipelines** do edycji zależności zadań, wyboru celów wykonania oraz weryfikacji dokładnej definicji przed rozpoczęciem uruchomienia. Otwórz zapisane uruchomienie, aby przejrzeć jego kroki oraz dane wyjściowe. [Wykonywanie i odzyskiwanie potoków](./automation.md)

Sekcja **Flows** łączy źródła, decyzje i wyjścia. Administrator może przetestować przykładowe zdarzenie i sprawdzić proponowany efekt przed aktywacją grafu w wybranej przestrzeni roboczej. [Tworzenie przepływu zdarzeń](./flows.md)

**Agent Studio** łączy operatora z zespołem za pośrednictwem lokalnych konektorów subskrypcji. W systemowej przestrzeni roboczej wywiad może zarekomendować szablon startowy projektu. W projektowej przestrzeni roboczej rozmowa należy do tego projektu i może zostać ograniczona do jednego stosu. Operator weryfikuje propozycję. Tworzenie plików oraz wdrażanie korzystają z uprawnień i procesu przeglądu odpowiednich usług. [Wypróbuj Agent Studio](./studio.md#try-agent-studio)

## Konfiguracja obserwatora {#watch-configuration}

Ponowne włączenie obserwatora korzysta z ostatniej zaakceptowanej przez demona konfiguracji rozruchu lub przeładowania, w tym konfiguracji wybranej z projektu ujętego w rejestrze. Nie wyszukuje ona na nowo niepowiązanej konfiguracji z katalogu roboczego wywołującego. Obserwatory budowania dla aplikacji ujętych w rejestrze pojawiają się w tym samym statusie obserwatora co klasyczne obserwatory plików.

Odczyty definicji, początkowe budowania oraz przebudowania w trybie obserwacji
rozwiązują etykiety źródeł kompilatora i diagnostykę względem punktu wejściowego
źródeł. Nie zależą one od katalogu roboczego procesu kontrolera. Kod źródłowy
pakietów przestrzeni roboczej jest kompilowany zgodnie z tą samą polityką
rozwiązywania; zainstalowane pakiety zachowują swoją tożsamość zależności
uruchieniowych.


## Przestrzeń robocza plików {#file-workspace}

[Pliki](./files.md) zapewniają dwie niezależne lokalizacje węzłów w kartach, edycję tekstu z kontrolą wersji oraz trwałe kopiowanie między węzłami. Karty Prism i obszary widoku tabel współdzielą powłokę Console; edytor CodeMirror jest ładowany dopiero po otwarciu dokumentu. Wąskie okna zachowują oba panele za przełącznikiem A/B. Domyślnym eksportem jest `/`, ograniczony uprawnieniami administratora oraz kontem systemowym demona; konfiguracja węzła może ograniczać katalogi główne, ustawiać je wyłącznie do odczytu lub wyłączać dostęp. Wybór pojedynczego katalogu udostępnia jawne tryby pliku archiwum oraz pakowania i przywracania, z formatami wykrywanymi na wybranych węzłach. Postęp transferu rozróżnia migawki, kodowanie, bajty sieciowe, przywracanie oraz niepełną publikację; błędy czyszczenia zachowują dedykowaną akcję ponowienia.


## Współdzielone kontrakty API {#shared-api-contracts}

Console i CLI współdzielą kontrakty komunikacyjne eksportowane przez `@omnitron-dev/omnitron/dto/services`. Pokrycie kopii zapasowych, zapytania audytu, kondycja węzłów, postęp wdrożenia oraz postęp budowania wydania są zadeklarowane we wspólnej warstwie DTO; implementacje demona korzystają z tych samych definicji. Istniejące eksporty typów usług pozostają dostępne dla zachowania zgodności. Sprawdzanie typów Console nie ładuje implementacji demona, bazy danych ani usług, a test regresji grafu kompilatora egzekwuje tę granicę.

## Publikowanie aktualizacji Console {#publishing-console-updates}

Z poziomu kopii roboczej źródeł polecenie `pnpm --filter @omnitron/console build` wykonuje sprawdzanie typów i buduje pakiet do katalogu tymczasowego przed publikacją. Polecenie `omnitron webapp build` korzysta z tej samej ścieżki. Nigdy nie pozwala narzędziu Vite opróżnić katalogu serwowanego przez nginx.

Zasoby z haszami w nazwach są dodawane przed atomową podmianą nowego pliku HTML, podczas gdy zamontowany katalog pozostaje na miejscu. Istniejące adresy URL nie mogą zmienić swojej zawartości bajtowej. Publikator zachowuje co najmniej trzy generacje oraz siedmiodniowy okres karencji; czyszczenie usuwa wyłącznie pliki zapisane w dzienniku publikacji, których bajty nie uległy zmianie. Nigdy nie usuwa niepowiązanych plików. Dziennik oraz wyłączna blokada zapisu znajdują się obok katalogu `dist`, poza katalogiem głównym serwera WWW. Przerwany proces publikatora pozostawia blokadę ze swoim identyfikatorem PID do inspekcji; przed jej usunięciem sprawdź, czy proces przestał działać.

Mechanizm zamrażania środowiska uruchomieniowego odrzuca pakiet, który zawiera katalog `webapp` bez pliku `webapp/dist/index.html`. Przed zamrożeniem dołącz kompletną, wstępnie zbudowaną aplikację Console; pakiet celowo pozbawiony interfejsu webowego pomija katalog `webapp` w całości. Nigdy nie modyfikuj zapieczętowanego środowiska uruchomieniowego w celu dodania brakujących zasobów: przygotuj kompletny artefakt, zweryfikuj go, a następnie aktywuj go w ramach przepływu pracy [przekazania backendu](./backend-handoff.md) i uzgodnij stan kontenera Console za pomocą `omnitron webapp start`.

Buforowane są wyłącznie pomyślne odpowiedzi dla zasobów: adresy URL z haszem zawartości są niezmienne, natomiast zasoby bez hasza wymagają ponownej walidacji po godzinie. Odpowiedzi z błędem, w tym brakujące fragmenty (404), używają nagłówka `Cache-Control: no-store`. Zapobiega to sytuacji, w której tymczasowo brakujący plik utrzymuje przeglądarkę na uszkodzonej trasie po odzyskaniu sprawności. Przeglądarki, które zapisały takie błędy w pamięci podręcznej ze starszych wersji, mogą wymagać twardego przeładowania.

Otwarta karta zachowuje wczytaną kompilację. Console porównuje identyfikator swojej kompilacji z wersją w pliku `/console-version.json` za pomocą [monitora aktualizacji Prism](../frontend/prism/components.md#update-notices). Dwa powiadomienia oferują przycisk **Przeładuj** z różnych powodów:

- **Dostępna aktualizacja Console.** Serwer zgłosił inny identyfikator kompilacji.
- **Nie udało się wczytać tej strony.** Nie powiodło się wczytanie zasobu. Sprawdź połączenie, zanim założysz, że dostępna jest nowa kompilacja.

Uszkodzona trasa pozostawia otwarte edytory i terminale zamontowane w DOM. Zapisz wersję roboczą i sprawdź wszystkie oczekujące operacje przed wybraniem **Przeładuj**. Zabezpieczenie edytora plików przed utratą niezapisanych zmian obowiązuje również przy jawnym przeładowaniu. Console nie odświeża automatycznie strony ani nie powtarza polecenia.

Z katalogu głównego źródeł Omni użyj `pnpm exec xec build-console --out-dir` z nową ścieżką docelową, aby sprawdzić, spakować i oznaczyć wersję kandydującą. Aby opublikować ze sprawdzonej kopii roboczej, uruchom poniższe polecenie. Wykonuje ono ponowną kompilację i aktualizuje katalog `webapp/dist` tej kopii roboczej.

```bash
pnpm exec xec build-console
```

Zachowaj poprzednią sprawdzoną kopię roboczą, blokadę oraz zasoby na potrzeby odzyskiwania. Aktualizacja wyłącznie Console nie powoduje restartu demona, aplikacji ani workerów eksperymentów. Aktualizacja kodu backendu pozostaje odrębną [operacją konserwacji demona](./daemon.md#updating-a-source-runtime).

Console konfiguruje silnik wykresów używany przez Prism z rendererami wykresów liniowych/warstwowych i słupkowych, legendami, obsługą klawiatury, paskiem narzędzi, eksportem oraz adnotacjami. Pozostali konsumenci Prism zachowują domyślny silnik. Podczas wprowadzania kolejnego typu wykresu dodaj odpowiednie importy w pliku `src/charts.ts` w Console. Fragmenty MUI/Emotion zachowują źródłową kolejność inicjalizacji; po zmianie reguł dzielenia kodu przetestuj zbudowaną aplikację w przeglądarce, a nie poprzestawaj na zerowym kodzie wyjścia bundlera.

Zestaw testów regresji publikatora obejmuje przerwanie podmiany pliku HTML, zasoby w otwartych kartach, konflikty niezmiennych adresów URL oraz ograniczoną retencję. Uruchom go za pomocą `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Pokrycie historyczne w diagnostyce węzła {#historical-coverage-in-node-diagnostics}

Odczyt replikacji oddziela sprawną bieżącą kolejkę od pokrycia z okresu przed wprowadzeniem trwałych potwierdzeń. Rozwiń sekcję **Historia sprzed potwierdzeń · pokrycie i luki**, aby zobaczyć każdy skontrolowany zakres źródłowy, liczbę sprawdzonych i oczekiwanych wierszy, istniejące oraz odtworzone rekordy, czas weryfikacji, zachowaną precyzję oraz niedostępną wcześniejszą historię. Widok korzysta z tych samych danych dowodowych co `omnitron node check`; zobacz [procedurę odzyskiwania](./cluster.md#history-before-delivery-receipts).

Gdy zweryfikowane odzyskiwanie zamyka znaną lukę, rozwijany panel pokazuje jego wyjaśnienie, czas weryfikacji oraz osobne źródło dowodu. Pierwotny audyt pozostaje dostępny; żadne nierozwiązane ostrzeżenie nie zostaje wyczyszczone przez prawidłowy odczyt bieżącej kolejki.


### Podgląd logów na żywo i pełna historia {#live-log-tail-and-complete-history}

Karta aplikacji uruchamia się z maksymalnie 200 wpisami logów. Przy użyciu kursora podgląd na żywo odpytuje serwer co dwie sekundy w ograniczonym oknie do 50 pasujących zdarzeń na zapytanie i przechowuje w przeglądarce do 2000 wierszy. Zapełnienie okna jest wyraźnie oznaczane: nagły skok liczby zdarzeń może przekroczyć zakres wyświetlany przez podgląd na żywo. Aby uzyskać pełny zapis zachowany w bazie danych, w tym zdarzenia docierające z opóźnieniem i wcześniejszymi źródłowymi znacznikami czasu, użyj historycznego zakresu czasu oraz stronicowania. Wskaźniki przechwytywania/dziennika oraz potwierdzeń bazy danych opisują trwały zapis niezależnie od tego ograniczonego widoku. Prawidłowy stan wskaźnika pozyskiwania danych nie oznacza, że każdy zapisany wiersz jest obecnie widoczny na ekranie.


### Wydania i bieżące wdrożenia {#releases-and-current-deployments}

Widok **Stan wdrożenia** na stronie wydań i w szczegółach stosu łączy istniejącą inwentaryzację projektu z historią wdrożeń. Pokazuje faktyczną liczbę uruchomionych i skonfigurowanych aplikacji każdego stosu oraz osiągalność węzłów. Ostatnie odnotowane wdrożenie ma osobną datę i odnośnik. Liczba przechowywanych artefaktów kontrolera uwzględnia wybrany filtr projektu. Zbudowanie artefaktu nie uruchamia stosu.

**Historia: test** jest neutralną etykietą historyczną. **Git: brak gałęzi zdalnej** opisuje obserwację systemu kontroli wersji z czasu budowania, a nie lokalne wdrożenie. Procesy, które nie poświadczają swojego bieżącego wydania, wyświetlają **Bieżące wydanie nie zostało zgłoszone**. Nieudane odczyty i nieosiągalne węzły pozostają nieznane. Odświeżanie inwentaryzacji ponownie wykorzystuje współdzielony magazyn przestrzeni roboczej; zmiana projektu odrzuca spóźnione odpowiedzi ze starej przestrzeni roboczej.

Zweryfikowane potwierdzenia uruchomienia pojawiają się osobno względem historii wdrożeń, wraz z pokryciem w podziale na węzły i konkretnymi przyczynami brakujących lub sprzecznych dowodów. Przycisk **Sprawdź zainstalowane pliki** uruchamia jawne porównanie tylko do odczytu z zachowanymi archiwami. Akcja pokazuje postęp i przechowuje wynik ze znacznikiem czasu oddzielnie od tożsamości uruchomienia: zmodyfikowane zainstalowane pliki, niejednoznaczne wydania bazowe oraz nieobsługiwane backendy węzłów nie stają się zweryfikowanym działającym wydaniem. Zgodne punkty wejścia są oznaczane jako kontrole częściowe, a nie pełna integralność instalacji.

Polecenie `omnitron release status <project>` korzysta z tego samego modelu odczytu; dodaj flagę `--inspect-installed`, aby wykonać to samo porównanie plików na dysku na żądanie. Zobacz [Wydania i weryfikacja](./releases.md#understand-what-is-built-and-what-is-running), aby poznać granice dowodowe, format JSON oraz kody wyjścia.

## Zobacz także {#see-also}

- [CLI](./cli.md) — ten sam interfejs operatorski z poziomu terminala
- [Dokumentacja usług](./services-reference.md) — każde wywołanie RPC wykorzystywane przez aplikację webową
- [Architektura](./architecture.md) — miejsce aplikacji webowej w systemie
- [Prism](../frontend/prism/index.md) — dostarcza klienta RPC `@omnitron-dev/prism/netron` używanego przez aplikację webową oraz wybrane komponenty UI (większość interfejsu opiera się na MUI)
- [netron-browser](../frontend/netron/browser.md) — bazowy przeglądarkowy transport RPC, na którym opiera się klient netron w Prism
