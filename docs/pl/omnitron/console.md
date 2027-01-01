---
sidebar_position: 11
id: "pl/omnitron/console"
slug: "/pl/docs/omnitron/console"
title: "Konsola webowa"
description: "Znajdź właściwą aplikację, odczytaj łącznie gotowość i metryki oraz porównaj widok Konsoli ze sprawdzeniem tylko do odczytu w CLI."
locale: "pl"
canonicalId: "omnitron/console"
canonicalSha256: "8f85991071dfe884"
---

# Konsola webowa {#web-console}

Konsola pomaga odpowiedzieć na dwa różne pytania. **Czy proces jest online?**
Sprawdź jego instancję i generację. **Czy może obsługiwać ruch?** Przejrzyj
kontrole gotowości aplikacji oraz ich najnowszą obserwację.

W zarządzanej przez siebie instalacji uruchom najpierw `omnitron webapp status`. Gdy
Konsola jest uruchomiona, otwórz adres URL z raportu i zaloguj się. Skrót
`omnitron webapp open` może również uruchomić tymczasową Konsolę, jeśli jest zatrzymana.
Do sprawdzenia wyłącznie do odczytu użyj polecenia status.

Ten przewodnik opisuje [Konsolę 0.4.46](https://github.com/omnitron-dev/omni/tree/v0.4.46/apps/omnitron/webapp).
Korzysta ona z tych samych usług Netron RPC co CLI. Wybrany obszar roboczy
oraz Twoje uprawnienia określają, które dane i akcje są dostępne.

## Odczyt ostrzeżenia {#read-a-warning}

Zrzuty ekranu wykorzystują przykładowe dane z kompilacji podglądowej Konsoli.
Porównaj stos, gotowość i metryki. Wybierz obraz, aby otworzyć go w pełnym rozmiarze.

<ConsoleGuide hydrate="visible" locale="pl" />

1. W widoku **Sample → staging → Overview** porównaj **Process** i **Health**
   dla `search`. Wszystkie siedem aplikacji jest online. Jedna zgłasza ostrzeżenie.
2. Otwórz **search → Overview**. Cztery z pięciu kontroli kończą się sukcesem. Kolejka
   indeksowania zgłasza 42 oczekujące dokumenty, z których najstarszy trafił do kolejki 35 sekund temu.
3. Otwórz **Metrics**. Od uruchomienia procesu trzy żądania zwróciły kod 5xx.
   Kafelek opóźnień obejmuje 60 sekund, a wykresy pokazują pięć
   minut. Z samej tej sumy nie da się ustalić czasu wystąpienia błędów.
4. Użyj **View logs** w przeglądzie aplikacji, aby zbadać przedział czasu
   wokół ostrzeżenia. Zanim rozważysz restart, sprawdź, czy kolejka
   się opróżnia. Sama liczba nie mówi, czy indeksowanie utknęło.

Aby uzyskać drugi widok tego samego stosu, użyj
[kreatora poleceń tylko do odczytu](./cli.md#inspect-one-stack) z projektem
`sample` i stosem `staging`. Jeśli którakolwiek z tych nazw różni się od Twojego bieżącego
celu, najpierw przełącz obszar roboczy.

### Które uruchomienie odczytuję? {#which-launch}

Na karcie lokalnej aplikacji odczytaj **Runtime → Generation** obok
uchwytu kontrolera i identyfikatora procesu. Aplikacja może zachować swoją nazwę po
restarcie. Przed wyciągnięciem wniosków sprawdź te trzy panele.

| Panel | Co obejmuje odczyt | Co zrobić dalej |
| --- | --- | --- |
| **Overview** | Stan procesu i gotowość są rozdzielne. Raport z innej generacji nie potwierdza tego uruchomienia. | Najpierw przeczytaj ostrzeżenia i błędy. Jeśli raport wygasł lub odświeżenie się nie powiodło, sprawdź znacznik czasu, zanim oprzesz się na wcześniejszych wynikach. |
| **Logs** | Podgląd na żywo śledzi lokalny uchwyt aplikacji. Może obejmować wiele uruchomień. | Porównaj znaczniki czasu z momentem uruchomienia. Użyj **Pause**, aby odczytać stabilne okno, oraz **Refresh logs**, aby pobrać dane jednorazowo. |
| **Metrics** | Agregacja dotyczy lokalnego uchwytu. Historia CPU i pamięci wymaga osobnego uprawnienia. | Wybierz **History**, a następnie **Data**, aby zobaczyć wartości najnowszą, średnią i szczytową. Kreska oznacza brak bieżącej próbki. Zero oznacza zmierzone zero. |

**View logs** przenosi fokus na kartę Logs. Dodaj do zakładek adres URL aplikacji
z parametrem `?tab=logs` lub `?tab=metrics`. Wyszukiwany tekst nie jest zapisywany w adresie URL.
Zmiana panelu zatrzymuje odczyty w tle poprzedniego panelu.

## Zakres obszaru roboczego i stosu {#workspace-and-stack-scope}

**Omnitron** pokazuje kontroler i jego lokalne procesy. **Projects** otwiera rejestr. Wybierz projekt, aby pracować z jego stosami, aplikacjami i wdrożeniami. Strony takie jak **Logs** i **Topology** są dostępne w obu obszarach roboczych i wyświetlają odpowiedni inwentarz.

Załóżmy na przykład, że projekty `reports` i `billing` uruchamiają aplikację o nazwie `api` w stosie `dev`. Z systemowego widoku **Overview** otwórz wiersz `reports/dev/api`. Adres docelowy to `/projects/reports/apps/dev/api`. Nagłówek wskazuje projekt, a w panelu bocznym aktywna jest pozycja **Applications**. Przy dostępie do inwentarza nadrzędny element ścieżki nawigacyjnej otwiera listę aplikacji. Udostępniony link, nowa karta i przeładowanie wskazują tę samą aplikację. Przycisk Wstecz w przeglądarce wraca do obszaru roboczego, z którego przyszedłeś.

Wybierz **All stacks**, aby zobaczyć pełny inwentarz projektu. Wybierz konkretny stos, aby zawęzić listy, na przykład `/projects/reports/apps?stack=dev`. Szczegóły stosu mają własny adres, na przykład `/projects/reports/stacks/dev`. Wydanie należy do swojego projektu budowania i może zawierać obserwacje z kilku stosów. Wybór stosu zawęża te obserwacje i ustawia początkowy cel wdrożenia.

Odznaka obszaru roboczego zlicza stosy projektu. Stopka podsumowuje bieżący zakres. Na wąskich ekranach nagłówek pokazuje samą nazwę stosu. Otwórz selektor, aby odczytać długą nazwę w całości.

## Spójne rozmieszczenie akcji {#consistent-action-placement}

Poziome kontrolki kart i wierszy umieszczają usuwanie na początku, z dodatkowym
odstępem przed zwykłymi poleceniami. Stopki kart skupiają zwykłe polecenia
razem na końcu, a grupy zawijają się na wąskich ekranach. Kontrolki złożone z samej
ikony określają swoją akcję i zasób dla technologii wspomagających.

Menu przepełnienia korzystają ze współdzielonego komponentu `RowActions`: najpierw zwykłe polecenia,
a polecenia destrukcyjne na końcu, za separatorem. Nawigacja klawiaturą zachowuje tę
kolejność, a Escape wraca do elementu wyzwalającego. Okna potwierdzenia umieszczają przycisk Anuluj
przed jawnym potwierdzeniem operacji destrukcyjnej. Zmiana kolejności kontrolek nigdy nie usuwa
sprawdzania ról, ograniczeń własności, stanów nieaktywnych ani kroków potwierdzenia.

## Jednolity model obsługi klawiatury {#one-keyboard-model}

Konsola stosuje trzy poziomy fokusu: **Konsola → region obszaru roboczego → kontrolka**.
Widoczny pierścień fokusu oznacza aktywną kontrolkę; zaznaczenie plików jest niezależne od
kursora. Paleta poleceń używa tej samej autoryzowanej nawigacji co panel boczny.
Polecenia klawiaturowe wywołują istniejące akcje i zachowują sprawdzanie uprawnień,
okna potwierdzenia oraz stany nieaktywne.

| Zakres | Klawisze | Akcja |
| --- | --- | --- |
| Konsola | Ctrl/Cmd+K | Znajdź dostępną stronę lub polecenie |
| Konsola | Ctrl/Cmd+/ | Otwórz przewodnik po skrótach klawiaturowych |
| Regiony | F6 / Shift+F6 | Przechodź do przodu / do tyłu między nawigacją, narzędziami, tabelami i obszarami roboczymi |
| Bieżący widok | `/`, R | Ustaw fokus na dostępnym wyszukiwaniu; odśwież bieżący widok |
| Kontrolki | Tab / Shift+Tab | Przechodź między kontrolkami; strzałki obsługują karty i menu |
| Tabele | Up/Down, Home/End, Page Up/Down | Przeglądaj wiersze; Enter otwiera, Space zaznacza, Escape wraca do widoku tabeli |
| Lista plików | Tab / Shift+Tab | Wejdź do panelu na jego listę plików; przełącz A/B, również na wąskich ekranach |
| Pliki | Escape | Przełącz między listą plików a jej kontrolkami |
| Lista plików | Shift+Up/Down, Space, Ctrl/Cmd+A | Rozszerz zaznaczenie, przełącz plik, zaznacz załadowane wpisy |
| Pliki | Enter, Left/Right, Alt+Left/Right | Otwórz, katalog nadrzędny/wybrany, historia katalogów |
| Pliki | Ctrl/Cmd+L | Edytuj bieżącą ścieżkę |
| Pliki | F2, F4, F5, Delete | Zmień nazwę, otwórz/edytuj, skopiuj do drugiego panelu, przenieś do kosza |
| Logi | Home | Przejdź do najnowszych wyświetlanych logów |
| Topologia | 0, 1 | Dopasuj graf, przywróć czytelną skalę |

Wejście do panelu plików za pomocą klawisza Tab z panelu bocznego, F6 lub fokusu programowego ustawia fokus na
jego liście plików, tak samo jak wybranie wiersza kursorem. Następnie Tab przełącza A/B.
Escape przechodzi do narzędzi panelu, gdzie działa zwykła nawigacja Tabem; Escape
wraca do listy. Kliknięcie pola tekstowego lub selektora celowo zachowuje jego
natywne zachowanie. F6 przełącza między regionami obszaru roboczego, z pominięciem zagnieżdżonych ścieżek nawigacyjnych.
Pozwala też wyjść z pola wejściowego SSH; w oknie dialogowym edytora przełącza karty, narzędzia
i dokument tego okna, nigdy kontrolki w tle. Ich pozostałe skróty oraz wprowadzanie tekstu pozostają w obrębie tej powierzchni;
Konsola nie przechwytuje wpisywanych poleceń, składania znaków ani obsłużonych zdarzeń klawiatury.
Okna dialogowe zawieszają polecenia w tle. Zachowany, ukryty obszar roboczy Files lub SSH
nie może wykonywać skrótów dla innej strony.

Paleta poleceń używa `CommandPalette` z Prism; współdzielone zachowanie tabel i wyszukiwania
pochodzi z `TableViewport` i `SearchInput` z Prism. Nowe sekcje Konsoli powinny wykorzystywać
te prymitywy oraz `data-keyboard-region` dla istotnych regionów. Istniejące
przyciski wyszukiwania i odświeżania mogą udostępniać `data-console-command`; wyspecjalizowane obszary robocze
rejestrują akcje kontekstowe przez `useConsoleActions`, włączone tylko wtedy, gdy są widoczne.
Unikaj rejestrowania kolejnego globalnego nasłuchu zdarzeń `keydown`. Współdziel wywołanie zwrotne każdego polecenia
z jego kontrolką wskaźnikową i ponownie weryfikuj uprawnienia na granicy RPC.

## Dowody zależności w topologii {#dependency-evidence-in-topology}

Topologia łączy zmierzony stan procesów i kontenerów ze skonfigurowanymi relacjami.
`OmnitronProject.getTopology` używa tych samych definicji aplikacji, modułu rozwiązywania infrastruktury,
kolejności pierwszeństwa zmiennych środowiskowych oraz odniesień do sejfu stosu co kreator uruchomień.
Diagnostyka tylko do odczytu wykorzystuje przechwycone metadane rozruchowe i pliki konfiguracyjne;
nigdy nie importuje skryptów rozruchowych aplikacji ani nie kompiluje jej kodu źródłowego. Metadane
są zachowywane podczas przekazywania między backendami. Gdy nie ma dostępnej przechwyconej deklaracji,
zależności plikowe i środowiskowe nadal są wyświetlane, a pokrycie jest oznaczane jako niekompletne.
Mechanizm wyodrębnia bazy danych, Redis, S3 i zadeklarowane punkty końcowe usług oraz `dependsOn`.
Nie jest wymagana osobna konfiguracja grafu. Usługi współdzielone otrzymują połączenia od
każdego konsumenta; zewnętrzne punkty końcowe to osobne węzły ze statusem **configured / unknown**
do czasu uzyskania niezależnych dowodów z czasu wykonania.
Lokalny punkt końcowy loopback może zostać dopasowany do współdzielonego kontenera w innym projekcie na tym
samym demonie, gdy jego usługa i opublikowany port jednoznacznie wskazują dokładnie jednego dostawcę.
Zdalne adresy loopback pozostają na swoim fizycznym węźle; niejednoznaczne dopasowania pozostają
skonfigurowanymi punktami końcowymi. Widok systemowy ogranicza ostrzeżenia o pokryciu specyficzne dla aplikacji do
wyświetlanych aplikacji, podczas gdy widoki projektów zachowują pokrycie swoich stosów.

Wybierz węzeł i otwórz **Connections**, aby przejrzeć dostawców, konsumentów oraz
klucze konfiguracji ustanawiające każdą relację. Strzałki wskazują od konsumenta do
dostawcy; połączenia własności mają etykietę **Provisioned for**. Przerywane połączenia zależności opisują
konfigurację, a nie zmierzony ruch. Dane uwierzytelniające użytkownika w URL, ścieżki URL, parametry zapytania, hasze
oraz poświadczenia nigdy nie trafiają do odpowiedzi topologii. Brakujące definicje lub
niedostępne wsparcie backendu powodują wyświetlenie komunikatu o niekompletnych danych zamiast
pozornie kompletnego pustego grafu.

Systemowy obszar roboczy łączy aplikacje i kontenery tego demona ze zdalnymi
obserwacjami stosów w ramach projektów; obszar roboczy projektu zawęża ten inwentarz. To nie jest ślad pakietów: arbitralne
połączenia tworzone wyłącznie w kodzie aplikacji nie są wywnioskowane, a bieżąca
konfiguracja może różnić się od procesu, który nie został jeszcze zrestartowany. Zielony
kontener potwierdza swój zgłoszony stan zdrowia, a nie połączenie każdego konsumenta z nim.

CLI zwraca te same dowody:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Pasy konsumentów i dostawców pozostawiają miejsce na połączenia, a na wąskich ekranach układają się w jedną kolumnę.
Wybranie węzła wyróżnia jego połączenia; inspektor udostępnia również
reprezentację tekstową. Płaszczyzna sterowania pojawia się raz jako systemowy obszar roboczy,
a nie jako pusty projekt aplikacji. Tożsamość pakietu odróżnia ją od aplikacji użytkownika,
która przypadkowo nosi nazwę `omnitron`.

## Stos technologiczny {#tech-stack}

| Warstwa | Wybór |
| ----- | ------ |
| Framework | React 19 |
| Budowanie | Vite 8 z `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| Komponenty UI | `@mui/material` (Emotion), z wybranymi komponentami z `@omnitron-dev/prism` |
| Klient RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) przez HTTP + WebSocket |
| Wykresy | Prism `Chart` / `useChart` (leniwie ładowane ApexCharts) |
| Grafy | `@xyflow/react` v13 (topologia, grafy zależności) |
| Stan | Magazyny `zustand` w `src/stores/` |
| Podział kodu | `React.lazy()` dla każdej strony; xterm ładowany z SSH; komponenty Prism używają jawnych podścieżek |

## Układ systemu plików {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — statyczne zasoby dostarczane bez zmian
- `src/`
  - `main.tsx` — punkt wejścia
  - `app.tsx` — element główny <App/>
  - `routes/` — definicja routera
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — leniwie ładowane sekcje Konsoli
  - `components/` — współdzielone bloki budulcowe UI
  - `hooks/` — niestandardowe hooki Reacta
  - `netron/` — klient Netron i typowane powiązania usług demona
  - `auth/` — sesja, efektywne uprawnienia i dostęp do stron
  - `stores/` — magazyny stanu zustand
  - `assets/` — ikony
  - `utils/`
  - `stubs/` — zaślepki fs/path dla wbudowanych modułów Node wciąganych przez Prism
:::

## Mapa tras {#route-map}

Pasek boczny i paleta poleceń korzystają z tych samych celów nawigacji, uprawnień oraz pięciu
grup zadań (**Przestrzeń robocza**, **Dostarczanie**, **Obserwowalność**, **Infrastruktura**
i **Administracja**). Nagłówek udostępnia oznaczony przycisk **Polecenia**
(`Ctrl/Cmd+K`) oraz menu **Konto** wyświetlające nazwę użytkownika i rolę, jawny
wybór motywu (**Jasny**, **Ciemny**, **Użyj motywu systemowego**), **Skróty klawiszowe**
i **Wyloguj**. Demon weryfikuje każdy odczyt lub akcję w momencie wywołania przez Console.
Po zalogowaniu otwórz zasób według jego przestrzeni roboczej i nazwy publicznej. Nieprawidłowe lub
nieautoryzowane adresy wyświetlają komunikat o niedostępności z bezpośrednim linkiem do pierwszej
dostępnej strony docelowej bez ponownego wykonywania odrzuconych zapytań; zapisane zakładki sprawdzają
uprawnienia i istniejące stosy przed przejściem.

| Zakres | Sekcje | Przykładowe adresy URL |
| --- | --- | --- |
| System | Projekty, Węzły, Kopie zapasowe, Przestrzeń robocza SSH, Pliki, Ślady, Alerty, Dostęp, Audyt, System, Ustawienia oraz Odzyskiwanie właściciela | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projekt | Aplikacje oraz Stosy | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Oba | Przegląd, Agent Studio, Przepływy, Wydania, Wdrożenia, Potoki, Logi, Metryki, Topologia, Kontenery oraz Kreator dashboardów | `/` oraz `/projects/reports`, `/flows` oraz `/projects/reports/flows`, `/metrics` oraz `/projects/reports/metrics?stack=dev` |

Lokalna aplikacja projektowa otwiera się w sekcji **Aplikacje** swojego projektu. Zdalne wdrożenie otwiera stos, który je raportuje. Samodzielny proces należy do kontrolera i można go podejrzeć z poziomu systemowego widoku **Przegląd**. Uprawnienie konta do wglądu w proces oraz uprawnienie do jego uruchamiania lub zatrzymywania są sprawdzane oddzielnie.

## Strona po stronie {#page-by-page}

### Przegląd {#dashboard}

Wybierz projekt i stos, aby zobaczyć jego aplikacje, w tym te zaobserwowane na
zdalnym węźle. W przestrzeni systemowej inwentarz obejmuje procesy tego demona,
pogrupowane według zapisanych projektów w zwijanych wierszach **Według projektu** (pokazujących liczbę
problemów na projekt oraz łączną liczbę procesów online, z osobną grupą **Nieprzypisane procesy**), a także
przełącznik **Lista** umożliwiający porównanie każdej aplikacji obok siebie pod kątem zużycia zasobów. Powrót
ze strony szczegółów aplikacji przywraca przestrzeń roboczą, wiersz, wyszukiwanie i filtry, tryb widoku
oraz zwinięte grupy.
Podsumowanie zlicza aplikacje online i uruchomione stosy oraz sumuje użycie CPU i
pamięć rezydentną raportowaną dla wybranego zakresu.

Analizuj kolumny **Proces** i **Stan zdrowia** łącznie. Aplikacja może być online, podczas gdy jej
sonda zdrowia zawodzi. **Nieznany stan zdrowia** oznacza, że kontroler nie ma żadnych obserwacji.
Potwierdzone awarie i aplikacje o obniżonej sprawności wyświetlają się jako pierwsze. Użyj pola
wyszukiwania aplikacji (**Filtruj aplikacje**, klawisz Escape czyści je bez utraty fokusu)
razem z opcją **Wymaga uwagi**, aby zawęzić tabelę. Zatrzymane aplikacje ukrywają
zastępcze zerowe wartości CPU, pamięci, czasu działania i liczby restartów; **Rozkład zasobów**
obejmuje wyłącznie aplikacje online. Jeśli adres URL wskazuje stos, który już nie istnieje
w projekcie, Przegląd wyświetla ostrzeżenie z przyciskiem **Zobacz wszystkie stosy**. Widok **Metryki**
jest również podlinkowany bezpośrednio z przestrzeni systemowej. Przy odpowiednich uprawnieniach
lokalna nazwa otwiera daną aplikację, a zdalna nazwa otwiera stos, który ją zaraportował.

Rozwiń sekcję **Rozkład zasobów**, aby porównać sześć najwyższych odczytów CPU lub pamięci
w bieżącym wyborze. Od wersji Console 0.4.13 tytuł i strzałka współdzielą jeden przełącznik. Użytkownicy klawiatury mogą przenieść na niego fokus klawiszem Tab i przełączać go za pomocą Enter lub Spacji. Skala dopasowuje się do największego odczytu. Zużycie CPU może przekroczyć 100%, gdy
wykorzystywanych jest kilka rdzeni. Nieudane odświeżenie wskazuje źródło i zachowuje
ostatnie dostępne odczyty. Przed pierwszym udanym odczytem inwentarza Console wyświetla
błąd i oferuje przycisk **Ponów**. Okresowe odpytywanie jest wstrzymywane w ukrytej karcie przeglądarki.

### Lista i szczegóły aplikacji {#apps-list--detail}

Otwórz sekcję **Aplikacje** w projekcie. Każdy wiersz identyfikuje jedno wdrożenie oraz jego stos, stan procesu, zaobserwowany stan zdrowia, instancje, PID, czas działania, CPU i pamięć. Wyszukuj po nazwie aplikacji lub stosu albo filtruj według stanu procesu. Wyczyszczenie tych filtrów przywraca listę zasobów w ramach wybranego stosu.

W przypadku lokalnej aplikacji zakładka **Przegląd** pokazuje pomiary procesu, zadeklarowane pule procesów, stan budowania w trybie watch (**Watch wyłączony**, **Watch niepotwierdzony**, próba kompilacji względem zaakceptowanej generacji oraz **Ostatnia nieudana aktualizacja zaobserwowana tutaj** po przywróceniu działania) i testy kondycji. Zakładka **Logi** wyświetla wpisy logów oraz filtry poziomów, otwierając się bezpośrednio dla wybranego środowiska uruchomieniowego i zachowując poprzednie filtry listy po powrocie. Zakładka **Metryki** wczytuje swoją historię po otwarciu. Operatorzy z odpowiednimi uprawnieniami mogą uruchomić zatrzymaną aplikację, zrestartować lub zatrzymać działającą albo odświeżyć obserwacje. Wspólna blokada oczekujących poleceń w obrębie karty przeglądarki obejmuje **Aplikacje**, szczegóły aplikacji oraz **Topologię** (utrzymując blokadę operacji w toku dla każdego uchwytu, aby jednoczesne kliknięcia jednego procesu nie duplikowały poleceń, oraz wymagając nowej generacji uruchomienia — a nie samej zmiany PID — do potwierdzenia akcji **Restartuj**); błędy pozostają przypisane do danego projektu, stosu i uchwytu. Jeśli upłynie limit czasu polecenia lub zaginie potwierdzenie RPC, Console zaleca sprawdzenie procesu przed ponowieniem próby i odświeża inwentarz, zamiast raportować niepowodzenie jako pewnik. Zdalne akcje cyklu życia należą do stosu docelowego.

### Stosy {#stacks}

Widok **Stosy** wyświetla karty dla bieżącego zakresu, w tym status środowiska uruchomieniowego, liczbę aplikacji
online oraz skonfigurowanych, a także liczbę węzłów.

Otwórz stos, aby zbadać jego środowisko uruchomieniowe. Podsumowanie pokazuje gotowość, pokrycie
(w tym `X/Y nodes observed`, gdy inwentarz aplikacji jest częściowy),
stan replikacji (oznaczając `Check replication on N node(s)`, gdy węzeł
zgłasza poziom istotności lub ostatni błąd nawet przy bieżącej kolejce) oraz wszelkie zaobserwowane
awarie lub problemy z zachowaniem danych (`Not ready`). Zakładka **Środowisko uruchomieniowe** zawiera listę aplikacji i
infrastruktury wraz z przełącznikiem **Szczegóły procesu**, który utrzymuje kolumny PID, czasu działania
oraz pojedynczej instancji zwinięte aż do żądania ich pokazania. Zakładka **Wydania i historia**
wczytuje dowody uruchomienia i zapisane wyniki leniwie po otwarciu oraz odpytuje stan wydania
tylko wtedy, gdy jest aktywna. Zakładka **Konfiguracja** pokazuje deklarację i politykę
infrastruktury. Dla operatora z uprawnieniem do dozwolonych zmian ta zakładka nosi nazwę **Konfiguracja i akcje**.
Uruchamianie, wdrażanie i zatrzymywanie korzystają ze standardowych ścieżek przeglądu i autoryzacji.

Stos z potwierdzonym podpisanym zatrzymaniem oferuje operatorom opcję **Wznów zainstalowane aplikacje**. Strona szczegółów wyświetla pokwitowanie każdego celu, potwierdzone aplikacje i przyczynę niepowodzenia. Po częściowym odzyskaniu lub w przypadku starszego pokwitowania opcja **Przejrzyj nowe zatrzymanie…** otwiera inwentarz do ponownego przeglądu. Zobacz [Wznawianie zainstalowanych aplikacji](./projects.md#resume-installed-applications).

Przycisk **Diagnozuj** na karcie stosu lub na jego stronie szczegółów otwiera raport gotowości
na żądanie. Jest on oddzielony od akcji Uruchom: nigdy nie aprowizuje usług, nie uruchamia aplikacji,
nie wykonuje poleceń kontroli kondycji kontenerów ani nie nakłada migracji. Wskaźnik postępu
pojawia się natychmiast; wyniki zawierają czas obserwacji, indywidualne przyczyny oraz
kolejne kroki. Filtr **Wymaga uwagi** ukrywa zweryfikowane sprawdzenia. Nieudane odświeżenie zachowuje
poprzedni raport i oznacza go jako nieaktualny.

Raport rozróżnia stany **Zweryfikowane**, **Planowana zmiana**, **Zablokowane** oraz
**Niezweryfikowane**. Brakujący kontener PostgreSQL może być planowanym utworzeniem;
nazwa należąca do innego stosu lub zajęty port stanowią blokadę. Brakujące obrazy
wymagają pobrania; brakujące nazwane wolumeny zostaną uruchomione jako puste. Brakujące montowania powiązane (bind mounts) blokują
uruchomienie, zamiast być traktowane jako zdatny do użytku pusty katalog konfiguracyjny.

Diagnostyka tylko do odczytu korzysta z zapisanych deklaracji startowych i bieżącej statycznej
konfiguracji aplikacji. Brakujące lub zmienione deklaracje pozostają niezweryfikowane. Administratorzy
mogą użyć akcji **Odśwież deklaracje…**, która jawnie importuje zaufany kod projektu
w odizolowanych procesach, a następnie powtórzyć diagnozę. Jest to uprawnienie niezależne
od przeglądania raportu.

Pierwsza implementacja sprawdza lokalne wymagania wstępne Dockera. W przypadku zdalnych stosów
waliduje konfigurację i rozmieszczenie, ale wyraźnie pozostawia wymagania wstępne hosta docelowego
niezweryfikowane; nigdy nie używa Dockera z tej stacji roboczej jako dowodu dla
zdalnego węzła. Użyj diagnostyki Węzłów oraz polecenia `omnitron infra inspect project/stack`,
aby uzyskać uzupełniające dowody RPC i usług hosta. Poświadczenia bazy danych,
schemat, migracje oraz pomyślne uruchomienie aplikacji pozostają poza zakresem tego sprawdzenia.

Proporcje stosów i aplikacji oznaczają odpowiednio **uruchomione / skonfigurowane** oraz **wdrożenia online /
skonfigurowane**. Projekt z jednym działającym stosem zdalnym
i jednym zatrzymanym stosem lokalnym pokazuje `1/2 stacks`, a sześć aplikacji zadeklarowanych w obu
stosach pokazuje `6/12 apps`. Wybranie wyłącznie stosu lokalnego daje `0/1` oraz `0/6`.
Stopka i dashboard odczytują stosy oraz aplikacje z tej samej odpowiedzi inwentarza;
spóźnione odpowiedzi nie mogą nadpisać liczników innej przestrzeni roboczej. Nieudane obserwacje
zachowują swoje liczniki ze znacznikiem nieaktualności. Menu przestrzeni roboczej pokazuje skonfigurowane
łączne liczby stosów dla nieaktywnych projektów, zamiast prezentować niezaobserwowany status jako stan na żywo.

Karta wydania lokalnego stosu oznacza swój trwały wybór jako **Wydanie dla następnego uruchomienia**. Otwórz **Wdróż
wydanie…**, aby sprawdzić wydanie. Opcja **Przygotuj wydanie** weryfikuje jego pliki przed
oknem serwisowym. Jeśli deklaracje kandydata są nieobecne lub nieaktualne,
administrator może wybrać **Zaktualizuj deklaracje…** dla tego wydania i stosu.
Okno dialogowe ponownie sprawdza dopuszczenie po przechwyceniu. Przycisk **Zbadaj stos** otwiera
cel, gdy jego bieżące procesy muszą zostać zatrzymane.
Po potwierdzonym zatrzymaniu opcja **Wdróż** uruchamia wybrany kod. Przycisk **Użyj drzewa roboczego…**
pojawia się przy zatrzymanych stosach lokalnych, które zezwalają na uruchamianie ze źródeł. Uruchamia on stos
z zapisanego katalogu i zmienia wybór dla przyszłych restartów.

W oknie **Przejrzyj zatrzymanie…** włącz opcję **Zachowaj infrastrukturę**, aby zatrzymać wyłącznie
aplikacje. Potwierdzenie zmienia się na **Zatrzymaj aplikacje**, a inwentarz
oznacza zachowane zasoby jako **Zachowane kontenery**. Gdy ta opcja jest wyłączona,
**Zatrzymaj stos** usuwa wymienione **Kontenery do usunięcia** po zakończeniu działania aplikacji.
Przełączenie trybu odrzuca poprzedni przegląd i pobiera nowy skrót; przycisk potwierdzenia
pozostaje wyłączony, dopóki zastępczy przegląd się wczytuje, jest niekompletny lub nie jest obsługiwany
przez kontroler. Użytkownik z rolą przeglądającego może podejrzeć ten sam inwentarz, ale nie może wykonać żadnego
zatrzymania. Zachowane kontenery pozostają widoczne w diagnostyce środowiska uruchomieniowego nawet wtedy, gdy status
aplikacji to **Zatrzymano**. Żaden z trybów nie czyści wybranego wydania i oba wyłączają
automatyczne wznawianie aplikacji aż do jawnego uruchomienia.

Wybrany identyfikator stanowi intencję uruchomienia. Bieżący stan zdrowia aplikacji oraz wszelkie dowody
wydania od właściciela opisują faktyczne wykonanie. Sam zapis transferu ani sam
wybrany identyfikator nie gwarantują, że każdy działający proces załadował to wydanie.
Zobacz [Przypinanie lokalnego stosu](./releases.md#pin-a-local-stack), aby poznać granice CLI i
odzyskiwania danych.

### Logi {#logs}

Globalna przeglądarka obejmuje lokalne oraz replikowane logi aplikacji. Wybierz jeden dokładny uchwyt aplikacji oraz opcjonalnie zdalny węzeł widniejący w rejestrze. Domyślnie wyświetlany jest log demona; wybranie opcji **Wszystkie aplikacje** usuwa ten filtr aplikacji.

Ścieżka **Węzły → Diagnostyka → Działające na tym węźle → Logi** przenosi zarówno aplikację, jak i węzeł z rejestru do widoku `/logs?app=…&node=…`. Działa to także dla aplikacji, których projekt produkcyjny nie jest zapisany w rejestrze na maszynie lokalnej. Ta sama diagnostyka pokazuje ocenę kondycji każdej aplikacji oraz poszczególne testy kontrolne, niezależnie od statusu jej procesu: działający proces nadal może mieć nieprawidłowo działającą kolejkę poczty.

Diagnostyka raportuje transport RPC, uwierzytelnianie, aktualność sygnału heartbeat oraz czasy ponowień oddzielnie od zaległości replikacji i potwierdzeń. Błędy odczytu zachowują swoją przyczynę, zamiast wyświetlać się jako pusta kolejka lub niesprawdzony węzeł. Naprawy historyczne pokazują osobne liczniki zweryfikowanych i przywróconych wpisów; nieczytelny dziennik uzgadniania pozostaje ostrzeżeniem. Ta sama interpretacja jest dostępna przez `omnitron node check <id>`; zobacz [diagnostykę operacyjną](./diagnostics.md#rpc-connection-and-replication).

Diagnostyka oddziela kanał replikacji od opcjonalnego przekaźnika telemetrii. Każdy zaktualizowany węzeł udostępnia swoją obserwację przekaźnika: kontroler może zgłaszać lokalny agregator bazy danych, natomiast worker jawnie raportuje stan **nie dotyczy** i wskazuje na trwałą replikację. Brakujący punkt końcowy na starszym backendzie pozostaje **niedostępny**, podobnie jak błędy uwierzytelniania i łączności. CLI i Console interpretują ten sam kontrakt; brak danych nigdy nie zamienia się w zmyślony odczyt o prawidłowym stanie ani zerowej utracie danych.

Tryb na żywo odpytuje `OmnitronLogs.streamLogs`; zakresy czasu i starsze strony korzystają z `queryLogs`. Oba tryby stosują te same filtry węzła, aplikacji, poziomu i etykiet. Stronicowanie historii zamraża obie granice `from` i `to` oraz ponownie odczytuje wiersz graniczny na każdej stronie; jeśli historia przesunie się pod kursorem, Console wyświetla monit o odświeżenie zamiast pomijać lub duplikować wpisy. Wyczyszczenie filtrów zachowuje parametry URL wybranego projektu i stosu. Pola wyszukiwania aplikacji, węzła i treści komunikatu pozostają widoczne. Przycisk **Filtry** rozwija etykiety, poziomy, zakresy czasu oraz polecenie CLI do skopiowania; jego licznik pokazuje aktywne grupy filtrów zaawansowanych nawet po zwinięciu panelu. Zwinięcie tego panelu nie resetuje zapytania. Na wąskich ekranach komunikaty zajmują osobną linię i rozwijają się klawiszem Enter, spacją lub kliknięciem wskaźnikiem, w tym także wpisy bez ustrukturyzowanych metadanych. Kolory tekstu i poziomów ważności podążają za aktywnym motywem jasnym lub ciemnym.
Wyszukiwanie dopasowuje dosłowny tekst komunikatu w zapisanych rekordach. Filtr poziomu dopasowuje dokładnie każdy wybrany poziom w widokach na żywo i historycznych. Wybierz `unknown`, aby znaleźć komunikaty, których źródło nie dostarczyło rozpoznawalnego poziomu ważności. Aby uzyskać ten sam wybór na zdalnym węźle, użyj `omnitron logs <app> --node <node> --level unknown`. Hierarchiczny filtr CLI, taki jak `--level warn`, obejmuje również wyższe poziomy ważności. Rozwiń wiersz, aby sprawdzić węzeł źródłowy, ustrukturyzowane metadane oraz — gdy obecny jest `traceId` — przejść bezpośrednio do tego rozproszonego śladu w sekcji **Ślady** bez utraty filtrów logów.

Przycisk kopiowania udostępnia polecenie `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` dla wybranego zakresu aplikacji i węzła. Filtry wyszukiwania, poziomu i czasu nie są uwzględniane w tym bazowym poleceniu; opcja `--grep` w CLI jest wyrażeniem regularnym. Użyj **Wyczyść filtry**, aby wyczyścić aktywne filtry logów bez utraty wybranego obszaru roboczego.

Administratorzy, których rola obejmuje uprawnienia `OmnitronTelemetry.previewReset` oraz `OmnitronTelemetry.resetHistory`, widzą także przycisk **Resetuj historię** w widoku **Logi**. Potwierdzenie wykorzystuje komponent `ReviewDialog` z Prism z wpisywaną frazą potwierdzającą (`RESET LOGS` lub `RESET BOTH`) i oferuje opcję **Sprawdź wpis audytu**, jeśli odpowiedź z potwierdzeniem zostanie utracona, co odpowiada poleceniu [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metryki {#metrics}

Widok **Metryki** wykorzystuje wykresy Prism dla użycia CPU oraz pamięci rezydentnej w oknach 5-minutowym, 15-minutowym i 1-godzinnym. Przedziały to odpowiednio średnie z 10 sekund, 30 sekund i 1 minuty. Etykiety czasu używają lokalnej strefy czasowej przeglądarki, a wartości bajtowe stosują jednostki binarne (KiB, MiB, GiB). Użycie CPU nie jest ograniczone do 100%.

W systemowym obszarze roboczym karty podsumowują procesy kontrolera. W projekcie zliczają aplikacje z jego wybranych stosów, korzystając z tego samego wykazu co widok **Aplikacje**. Dane historyczne zachowują tożsamość metryki, aplikacji oraz węzła raportującego. Zdalne aliasy stosów są rozwiązywane na podstawie wdrożeń stosów i rejestru węzłów; pasująca nazwa aplikacji na innej maszynie nie jest uwzględniana. Domyślnie wyświetlane są sumy aplikacji; serie procesów potomnych wymagają jawnego włączenia i nie wolno ich dodawać do sum nadrzędnych.

- Wybierz plakietkę serii wskaźnikiem lub klawiaturą, aby ją ukryć albo pokazać, i bezpośrednio porównuj opisane źródła CPU oraz pamięci (w tym przystępne, kompaktowe odczyty na ekranach mobilnych).
- **Dane** otwierają przewijaną klawiaturą tabelę z najnowszą wartością, średnią, wartością szczytową, liczbą próbek oraz czasem ostatniej próbki. Średnia i wartość szczytowa opisują zwrócone przedziały, a nie surowe ekstrema na poziomie pojedynczych zdarzeń.
- Brakujące przedziały przerywają linię wykresu. Puste okno i nieudane zapytanie mają odrębne stany; nieudane odświeżenia zachowują poprzedni wykres wraz z widocznym ostrzeżeniem. Diagnostyka pamięci masowej oddziela także celowe ograniczanie archiwizacji pod presją dysku (`sampledOut`, widoczne w szczegółach statusu bez ostrzeżenia) od strat wynikających z przepełnienia bufora (`droppedSamples`).
- **Na żywo** steruje 10-sekundowym odpytywaniem. Ręczne odświeżenie pozostaje dostępne. Zmiana zakresu lub okna ładuje ten wybór jednorazowo, nawet gdy tryb **Na żywo** jest wstrzymany.
- Pozyskiwanie logów ma jawnie zakres całego demona. Opcjonalny panel **Magazyn logów** pokazuje skumulowane liczby dla wszystkich projektów, niezależnie od wybranego okna czasowego. Skanowanie magazynu uruchamia się tylko wtedy, gdy panel jest rozwinięty, automatycznie co najwyżej raz na minutę.
- Administratorzy posiadający uprawnienia `OmnitronTelemetry.previewReset` oraz `OmnitronTelemetry.resetHistory` mogą otworzyć **Resetuj historię** z widoku **Metryki**, aby podejrzeć i przyciąć historię metryk kontrolera (`RESET METRICS` lub `RESET BOTH` w `ReviewDialog`), z dostępną opcją **Sprawdź wpis audytu**, jeśli odpowiedź jest nieznana.

Użyj [Kreatora dashboardów](#dashboard-builder) w dowolnym obszarze roboczym, aby komponować panele. **Metryki** i **Kreator dashboardów** współdzielą jeden czytnik historii, więc zmiana zakresu czasu nie powoduje ponownego pobierania wykazu procesów, liczby logów ani statusu pamięci masowej.

### Topologia {#topology}

Akcja **Obszar roboczy** otwiera [edytor konfiguracji docelowej](./topology.md): wersjonowane szkice, walidację rozmieszczenia, panel **Pojemność replik** (z akcją **Dodaj repliki do szkicu**, gdy zadeklarowano `capacity` stosu), dowody połączeń oraz zatwierdzanie po przeglądzie. Zaakceptowane konfiguracje docelowe są oddzielone od konfiguracji wdrożeń i restartów; edytor nie wykonuje migracji w czasie wykonywania.

Widok `/topology` to diagram wdrożenia budowany na podstawie `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` oraz `OmnitronInfra.listContainers`. Pokazuje on maszyny, aplikacje, udostępnione usługi i bramkę wybranego stosu. Krawędzie reprezentują zadeklarowaną własność lub zależności usług, a nie zaobserwowany ruch sieciowy. Niepełny odczyt jest oznaczany jawnie.

Graf otwiera się w czytelnej skali (100%, gdy mieści się jedna karta), zamiast zmniejszać wszystkie wdrożenia, by zmieściły się w oknie. Kompaktowe karty Prism pokazują nazwę, stan i kluczowe odczyty; listy procesów, identyfikatory obrazów oraz pełna konfiguracja pozostają w inspektorze. Grafy zależności wykorzystują pasma konsument/dostawca z wyraźnym korytarzem trasowania; na wąskich ekranach układają się w jedną kolumnę. Grafy bez dowodów zależności używają kompaktowej siatki. Inspektor **Połączenia** wyjaśnia dowody dla każdego powiązania.

Pasek narzędzi udostępnia wyszukiwanie węzłów, widok grafu i listy, powiększenie, blokadę rozmieszczenia, tryb pełnoekranowy oraz odświeżanie. **Dopasuj graf** pokazuje wszystkie węzły. Kliknij wartość procentową, aby wrócić do czytelnej skali. Przeciągaj płótno, aby przesuwać widok, wykonaj gest uszczypnięcia, aby przybliżyć lub oddalić, albo przytrzymaj Ctrl/Command podczas przewijania, aby zmienić powiększenie. Gdy płótno ma fokus, klawisze strzałek przesuwają widok, `+` i `-` zmieniają powiększenie, `0` dopasowuje graf, a `1` przywraca czytelną skalę. Minimapa ma margines wokół swojego obszaru podglądu i pojawia się, gdy płótno ma wystarczająco dużo miejsca, w tym także przy otwartym inspektorze.

Przeciągnij kartę, aby zmienić jej położenie. Karta z fokusem przesuwa się za pomocą klawiszy strzałek. Przytrzymaj Shift, aby przesunąć ją dalej. **Zablokuj pozycje węzłów** zapobiega przypadkowemu przesunięciu. Rozmieszczenie jest zachowywane między odpytywaniami i przeładowaniami strony w tej przeglądarce dla wybranego projektu i stosu. **Rozmieść węzły** czyści te pozycje i przywraca układ responsywny. Wyszukanie lub wybranie węzła przenosi go do widoku w czytelnej skali. Przesunięcie karty zmienia wyłącznie jej położenie na mapie.

Zadeklarowane powiązania korzystają z odrębnych portów i omijają karty znajdujące się na ich drodze. Współdzielone zależności używają osobnych torów. Połączenia między kartami w tej samej kolumnie wykorzystują wolną przestrzeń obok nich. Szerokie płótna umieszczają grupy wdrożeń obok siebie. Wąskie ekrany prezentują jedną kolumnę. Wybierz węzeł, aby wyróżnić jego bezpośrednie powiązania, lub wybierz **Skup na powiązaniach**, aby je odizolować. Otwórz **Połączenia**, aby zobaczyć odnotowane dowody. Jeśli karta blokuje trasę, jej relacja pozostaje dostępna na tej liście.

Wybranie węzła otwiera inspektor obok grafu w szerokich oknach oraz panel modalny w wąskich oknach. Zakładki Prism udostępniają dostępne widoki przeglądu, połączeń, konfiguracji, metryk i logów. Historia CPU i pamięci dla lokalnych aplikacji pochodzi z usługi metryk, a nie z próbek wymyślanych w chwili otwarcia panelu. Odczyty aktualizują się wraz z odpytywaniem; zmiana zakresu czyści poprzedni wybór. Nieznana pojemność hosta nie jest renderowana jako wskaźnik. Lokalne elementy sterowania cyklem życia podlegają uprawnieniom Console; zdalnymi aplikacjami nadal zarządza się przez ich nadrzędny stos.

### Kontenery {#containers}

Widok `/containers` w obszarze roboczym Omnitron pokazuje wykaz zasobów Docker tego kontrolera, w tym kontenery płaszczyzny sterowania oraz nieprzypisane kontenery. W projekcie opcja **Wszystkie stosy** pokazuje lokalne kontenery należące do tego projektu oraz łącza do jego zdalnych stosów. Wybór lokalnego stosu ogranicza tabelę do przypisanych mu w rejestrze etykiet własności. **Suma lokalna** zlicza wiersze w tym zakresie.

Wybranie stosu zdalnego lub klastrowego pokazuje infrastrukturę tylko do odczytu pogrupowaną według węzłów, z tymi samymi obserwacjami co na stronie szczegółów stosu. Każdy dostępny wiersz przedstawia usługę i kontener wraz ze zgłoszonymi portami, cyklem życia, kondycją i konfiguracją. Węzeł może zgłosić pusty wykaz. Niedostępny wykaz pokazuje swoje pokrycie oraz ewentualną zgłoszoną przyczynę. Rozwiń **Skonfigurowane usługi**, aby sprawdzić deklaracje, których stan działania nie został jeszcze zaobserwowany.

Bezpośrednie wejście ładuje brakujące lokalizacje stosów przez współdzielony magazyn projektu. Nieznane lokalizacje pokazują stan ładowania; nieudane odczyty wyjaśniają przyczynę błędu i oferują ponowną próbę. Strona nigdy nie traktuje niedostępnych metadanych stosu jako dowodu na brak zdalnych stosów. Pasek statusu odpowiada za ciągłe odświeżanie, a równolegli czytelnicy współdzielą jedno żądanie.

Wykaz pokazuje zaobserwowany status, obraz, kondycję, opublikowane porty oraz zakres. Stan **Brak raportu** nie potwierdza prawidłowej kondycji, a **Niegotowy** bada najnowszą natywną sondę kontenera (`probeIssue`) niezależnie od zbiorczego stanu kondycji Docker. Otwórz **Sprawdź miejsce**, aby sprawdzić marginesy woluminów hosta, limity zapisu MinIO (z zabezpieczeniami przed wygasłymi migawkami, aby nie dało się ponownie użyć nieaktualnych szacunków) oraz aktywne lub wstrzymane rezerwacje wsadowe pamięci masowej. Podglądaj logi bezpośrednio z wiersza. Uruchamianie, zatrzymywanie, usuwanie oraz ładowanie logów wiążą każdą mutację z dokładnym identyfikatorem Docker sprawdzanego kontenera (`expectedContainerId`), pokazują postęp na właściwym kontenerze, uzgadniają niepotwierdzone odpowiedzi między odświeżeniami i zapobiegają równoległym zduplikowanym akcjom, dzięki czemu nieaktualne kliknięcie nie zadziała na odtworzonym kontenerze. Po żądaniu cyklu życia Console odświeża zaobserwowany wykaz przed włączeniem kolejnej akcji. Przekroczenie limitu czasu lub rozłączenie RPC oznacza, że potwierdzenie jest niedostępne: operacja mogła już zostać zakończona. Console pokazuje tę niepewność i nigdy nie ponawia mutacji automatycznie. Jeśli odświeżenie również się nie powiedzie, tabela zachowuje ostatni wykaz z osobnym błędem odczytu; sprawdź bieżący stan przed ponowną próbą. Pozostałe błędy zachowują zgłoszoną przyczynę. Akcje cyklu życia nadal podlegają rolom i własności. Wskaźnik **Tylko do odczytu** wyjaśnia ograniczenia klastra lub platformy; ustaw na nim fokus, aby poznać przyczynę.

### Wdrożenia {#deployments}

Otwórz **Wdrożenia** w przestrzeni systemowej, aby wyświetlić transfery oraz odnotowane uruchomienia w poszczególnych projektach. Wybierz projekt lub stos, aby zawęzić tabelę. Zapisany stos o znanym właścicielu zawiera odnośnik do odpowiedniego stosu w tym projekcie. Otwórz **Stosy**, aby sprawdzić jego bieżący stan, **Wydania**, aby wybrać kompilację, lub **Audyt**, aby przejrzeć pełną historię zdarzeń.

Domyślna tabela przedstawia ostatnie odnotowane uruchomienie dla każdego stosu,
wraz z jego źródłem, aktorem oraz wydaniem, jeśli zostały zapisane. Nie stanowi
to dowodu na to, co aktualnie działa. Osobna tabela starszych aplikacji zachowuje
wcześniejsze wpisy, których żądane etykiety wersji i statusy powodzenia nie
tworzyły wdrożenia artefaktu. Dawna ścieżka mutacji jest wyłączona zarówno w RPC,
jak i w Console; do wdrażania oraz powrotu do poprzedniego wydania służy
przepływ wydań i stosów.

Obserwacje transferów podążają za wybranym projektem i stosem, w tym za
importowanymi konfiguracjami. Każdy wiersz pokazuje węzeł, aplikację, ostatnią
fazę oraz komunikat diagnostyczny. Sekcja **Szczegóły transferu** udostępnia
identyfikator operacji, czas obserwacji oraz ewentualny identyfikator wydania.
Nieaktualna lub przerwana obserwacja wskazuje, że status ukończenia jest
nieznany. Wcześniejsze kontrolery mogą zwracać nieprzypisane obserwacje, które
znajdują się na osobnej, rozwijanej liście. Strona żąda wyłącznie widoków, do
których bieżący użytkownik ma uprawnienia. CLI udostępnia te same obserwacje za
pomocą polecenia `omnitron stack progress`.

### Alerty {#alerts}

Otwórz **Alerty** w nawigacji globalnej, aby przeglądać alerty ze wszystkich
przestrzeni roboczych. Gdy pasek stanu wyświetla liczbę aktywnych alertów, kliknij
ją, aby przejść bezpośrednio do sekcji **Aktywne alerty** pod adresem
`/alerts#firing`. Działa to również z poziomu przestrzeni projektu. Odnośnik na
pasku stanu wymaga uprawnień do odczytu podsumowania alertów, aktywnych alertów
oraz reguł.

Powiadomienia systemowe i dźwiękowe korzystają z uprawnienia do odczytu aktywnych
alertów. Pierwszy pomyślny odczyt zapisuje alerty, które są już aktywne. Kolejne
alerty o ważności równej lub wyższej od wybranej w **Ustawieniach** mogą wysyłać
powiadomienia z dowolnej strony, w tym z karty działającej w tle. Odebranie
dostępu lub wylogowanie powoduje odrzucenie oczekujących odczytów. Nowo
autoryzowana sesja rozpoczyna się z własną listą aktywnych alertów.

Lista aktywnych alertów wyświetla do 100 najnowszych aktywnych alertów wraz z
ich ważnością, komunikatem oraz czasem wyzwolenia. Potwierdzony alert pozostaje
na liście do momentu jego rozwiązania. Jeśli alerty ustąpią przed otwarciem
odnośnika, sekcja wyświetla informację o braku aktywnych alertów. Potwierdzenie
alertu oraz edycja jego reguły wymagają odpowiednich uprawnień; aktualizacje i
usunięcia reguł przekazują optymistyczne pole `expectedRevision`, dzięki czemu
równoczesne edycje kończą się czytelnym błędem zamiast cichego nadpisywania
zmian.

Zunifikowana szuflada **Powiadomienia** (zbudowana za pomocą komponentu
`NotificationCenter` z Prism) łączy powiadomienia o alertach i przepływach w
jednym kanale oraz synchronizuje prywatne potwierdzenia odczytu dla danego konta
między kartami za pośrednictwem `OmnitronAlerts.markNotificationsRead`,
`OmnitronFlows.markNotificationsRead` oraz zdarzenia push `daemon.inbox_changed`.
Okna przeglądu korzystają z komponentu `ReviewDialog` z Prism, dzięki czemu
nagłówki i akcje potwierdzenia pozostają widoczne podczas przewijania długich
wykazów.

### Potoki {#pipelines}

Otwórz **Potoki**, aby edytować definicje, oraz **Uruchomienia**, aby sprawdzić kroki zapisanego wykonania. Wybrana przestrzeń robocza filtruje definicje według ich bieżących celów, a uruchomienia według celów zapisanych w chwili przyjęcia; możesz wyszukiwać uruchomienia bezpośrednio oraz sprawdzać pierwotną nazwę automatyzacji każdego uruchomienia obok jego zakresu docelowego. Definicja z celami w kilku stosach pojawia się w każdej pasującej przestrzeni roboczej. Starsze potwierdzenie zawierające wyłącznie projekt pojawia się w widoku **Wszystkie stosy** dla tego projektu. W przypadku przerwanego uruchomienia użyj opcji **Sprawdź zdalne potwierdzenia**, aby zweryfikować cel, lub **Kontynuuj pozostałe kroki**, aby wznowić przejrzane prace.

### Ślady {#traces}

`/traces` to systemowa przeglądarka śladów rozproszonych oparta na
`OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` oraz
`OmnitronTraces.getServiceMap`. Przejście z pola `traceId` we wpisie logu
otwiera i ładuje pasujące ślady bezpośrednio w jednym zapytaniu, z zachowaniem
kontekstu nawigacji. Zarówno wywołania RPC listy, jak i mapy usług uruchamiają
się równolegle przez `Promise.allSettled` w 15-sekundowym cyklu odpytywania (z
możliwością ręcznego odświeżenia przyciskiem na pasku narzędzi lub klawiszem
`R`), dzięki czemu błąd jednego punktu końcowego wyświetla ostrzeżenie bez
czyszczenia drugiego widoku.

Filtruj listę ostatnich śladów (do 50 pasujących śladów stronicowanych przez
`AdminDataTable`) według pól **Usługa**, **Operacja** oraz **Min. czas trwania
(ms)** lub zresetuj wszystkie filtry jednym kliknięciem. Rozwinięcie wiersza
śladu otwiera jego hierarchię **SpanWaterfall**, pokazującą usługę, operację,
względny pasek osi czasu, czas trwania oraz etykietę statusu `ok` / `error` dla
każdego odcinka. Obok listy **Mapa usług** zestawia w tabeli liczbę wywołań ze
źródła do celu, średnie opóźnienie oraz odsetek błędów (wyróżniony, gdy wskaźnik
błędów przekracza 5%).

### Węzły {#nodes}

`/nodes` — wykaz węzłów floty. Dla każdego węzła:
- Status, nazwa hosta, znacznik czasu ostatniej aktywności.
- Pasek dostępności (90 dni segmentów w kolorze zielonym, żółtym i czerwonym —
  zasilany przez `getUptimeBar`).
- Czas ostatniej odnotowanej kontroli kondycji odświeża się wraz ze statusem węzła, niezależnie od wolniejszej agregacji historycznej. Niedostępny odczyt historii zachowuje ostatnie dane i wyświetla ostrzeżenie.
- Test łączności SSH.
- Akcje dla węzła: opróżnienie, usunięcie, edycja.
- Edycja hosta, portu SSH, użytkownika lub metody uwierzytelniania węzła czyści wpisany szkic poświadczeń SSH i blokuje przycisk **Zapisz** do czasu jawnego wybrania klucza z listy lub hasła dla nowego miejsca docelowego; wykryte klucze nigdy nie są wybierane automatycznie. Zmiana nazwy węzła zachowuje zapisane poświadczenia. Zastąpienie zaszyfrowanego klucza wymaga podania nowego hasła klucza albo jawnego zaznaczenia opcji usunięcia zapisanego hasła klucza. Utrata dostępu do wykrywania kluczy czyści wyłącznie pola klucza i hasła klucza.
- **Diagnostyka** raportuje uczestnictwo w klastrze, niezdrowe aplikacje węzła (wygaszając nieaktualne sprawdzenia gotowości zamiast przedstawiać dawne pozytywne wyniki jako bieżące) oraz operacje odbiorcy ogłaszane przez ten backend; filtry niezdrowych węzłów zachowują fokus podczas analizy zawężonej diagnostyki. Brak danych o uczestnictwie ze starszego demona jest wyświetlany jako stan nieznany.

W sekcji **Węzły → Zarządzane aktualizacje backendu** administrator wybiera
kompilację oraz kolejność serwerów. **Przygotuj z katalogu kontrolera**
dystrybuuje pasujące zapieczętowane środowisko uruchomieniowe na każdy serwer.
Przygotowanie natychmiast zwraca odnośnik i pokazuje postęp kwalifikacji. Przed
wybraniem opcji **Zastosuj przejrzany plan** zweryfikuj kandydata, właściciela
oraz cel wycofania dla każdego serwera. Osoby z dostępem do odczytu mogą ponownie
otworzyć potwierdzenie, aby zobaczyć, co zostało ukończone i w którym miejscu
wykonanie zostało zatrzymane. Zobacz [przekazanie floty](./backend-handoff.md#upgrade-a-fleet-of-managed-backends),
aby poznać szczegóły przygotowania artefaktów, poleceń CLI oraz odzyskiwania.

### Kopie zapasowe {#backups}

Otwórz **Infrastruktura → Kopie zapasowe** (`/backups`, zakres systemowy), aby
sprawdzić pokrycie kopiami zapasowymi, rekordy archiwów i potwierdzenia operacji
bez uruchamiania mutacji. Strona wymaga co najmniej jednej z metod:
`OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` lub
`OmnitronBackups.listOperations`. Zarówno **Kopie zapasowe**
(`/backups?tab=archives|operations`), jak i **Ustawienia**
(`/settings?tab=sessions|security|notifications`) obsługują adresy URL z
parametrem `?tab=` nadające się do zapisania w zakładkach, historię Wstecz/Dalej
przeglądarki oraz mechanizm zapasowy uwzględniający uprawnienia; **Ustawienia**
ładują aktywne sesje na żądanie. Każda karta ładuje się niezależnie po otwarciu,
udostępnia przycisk ręcznego **Odświeżania** i ukrywa poprzednie wiersze w razie
niepowodzenia odczytu:

- **Pokrycie** (`getBackupStatus`): ostrzeżenia o wstrzymaniu przyjmowania lub
  niepotwierdzonych operacjach, skonfigurowane harmonogramy (następne
  uruchomienie, wynik ostatniego przebiegu, liczba niepowodzeń, pominięć i
  wykluczeń), zaplanowane wykluczenia oraz pokrycie dla poszczególnych stosów.
- **Archiwa** (`listBackups`): tabela przeszukiwana według pochodzenia, bazy
  danych, zasobnika lub identyfikatora archiwum wraz z datą UTC i rozmiarem,
  wyraźnie oznaczająca starsze nieodnotowane pochodzenia oraz zakres treści
  obiektów.
- **Operacje** (`listOperations`): oczekujące i przejrzane potwierdzenia kopii
  zapasowych oraz przywracania, w tym identyfikatory operacji i stany
  `Reviewed · outcome still unknown`.

Wyświetlane rekordy archiwów i nazwy harmonogramów pochodzą z indeksu
kontrolera; nie weryfikują one osiągalności miejsca docelowego ani nie dowodzą
gotowości do przywrócenia. Do mutacji i odzyskiwania operacyjnego użyj
[`omnitron backup`](./cli.md#backups).

### Projekty {#projects}

`/projects` to systemowy rejestr projektów, odświeżany co 15 sekund, gdy karta
jest widoczna, i odzwierciedlany przez przełącznik przestrzeni roboczej w
nagłówku. Wyszukuj wpisane do rejestru projekty według nazwy lub ścieżki; każda
karta wyświetla nazwę wyświetlaną projektu i identyfikator rejestru, liczbę
aktywnych stosów względem łącznej liczby stosów w rejestrze (z rozróżnieniem
głównych i importowanych źródeł konfiguracji), bezwzględną ścieżkę katalogu,
włączone stosy oraz wiek wpisu w rejestrze; wybranie karty otwiera przestrzeń
roboczą tego projektu. Edycje wpisu w rejestrze chronią przed nieaktualnymi
przeglądami w przypadku równoczesnej zmiany metadanych projektu.

Dostępne akcje wynikają z uprawnień `OmnitronProject`:

- **Utwórz projekt** (`reviewProjectCreation` i `createProject`) — generuje
  szkielet przejrzanego projektu startowego.
- **Dodaj istniejący projekt** (`addProject`) — dodaje do rejestru istniejący
  katalog repozytorium zawierający konfigurację Omnitron (po uprzednim podglądzie
  za pomocą `omnitron init --existing --check`).
- **Importuj stosy** (`importConfiguration`) — dołącza konfiguracje stosów z
  podkatalogów do wybranego projektu.
- **Ustawienia projektu** (`updateProject`) — aktualizuje zapisaną ścieżkę
  repozytorium i wyświetla listę dołączonych konfiguracji stosów.
- **Usuń wpis z rejestru** (`removeProject`) — wyrejestrowuje projekt bez
  usuwania jakichkolwiek plików ani zachowanych zasobów na dysku, wyświetlając
  przyczyny blokady (w tym `runningStacks > 0`), gdy usunięcie jest zablokowane.

### System {#system}

Otwórz `/system`, aby zbadać hosta, na którym działa daemon. Pole **Host** wybiera połączonego daemona lub zgłoszony węzeł sieci mesh, jeśli Twoja rola zezwala na zdalne odczyty. Wybrany węzeł oraz karta szczegółów znajdują się w adresie URL. Każdy odczyt identyfikuje raportującego hosta, czas zebrania danych oraz czas trwania pomiaru. Tryb **Live** odpytuje co pięć sekund, dopóki karta pozostaje widoczna. Wstrzymaj go, aby porównać wartości liczbowe, lub użyj przycisku **Refresh system snapshot**, aby wykonać pojedynczy odczyt.

W Omnitron 0.4.15 przycisk **Inspect storage** otwiera odczyty sprzętowe, gdy wybrany host zgłasza usterkę. Na karcie **Storage** stan sprzętu oraz pojemność systemu plików są widoczne niezależnie od siebie. Możesz sprawdzić, ilu członków lustra jest zsynchronizowanych, nawet jeśli system plików ma dużo wolnego miejsca. Zobacz [Diagnozowanie zdegradowanego lustra](diagnostics.md#host-storage-health).

Kontroler odpytuje wybrany węzeł o jego własną migawkę poprzez uwierzytelnioną sieć mesh. Obie strony muszą obsługiwać ten odczyt. Jeśli starszy węzeł odrzuci poświadczenie sieci mesh, strona wskazuje nazwę węzła oraz uprawnienie wymagające sprawdzenia. Użytkownik z rolą viewer może wybrać węzeł. Poświadczenie węzła może odpowiadać wyłącznie za własnego hosta.

Obciążenie CPU, zadeklarowana pamięć, najbardziej zapełniony punkt montowania oraz przepustowość sieci tworzą zwięzłe podsumowanie. Karta **Overview** zawiera czas pracy (uptime) hosta i daemona, pamięć procesów, zgłoszoną kompilację oraz rozwijalne obciążenie poszczególnych rdzeni. Karta **Storage** wymienia wszystkie zgłoszone punkty montowania według stopnia wykorzystania wraz z liczbą dostępnych bajtów. Karta **Network** zawiera listę zgłoszonych interfejsów zewnętrznych wraz z obiema rodzinami adresów IP oraz prędkością łącza. W zaktualizowanych peerach szybkość agreguje aktywne interfejsy zewnętrzne, gdy tylko pojawią się próbki. Starsze peery raportują swój pierwotny zakres próbkowania sieci.

Częściowa migawka wymienia każdy brakujący kolektor oraz przyczynę braku danych. Niedostępny peer zachowuje swój ostatni odczyt wraz z ostrzeżeniem. Przełączenie hostów czyści poprzedni odczyt. Migawka starsza niż 15 sekund jest oznaczana jako nieaktualna. Zdalny zegar wyprzedzający czas lokalny o ponad 15 sekund jest raportowany osobno. CLI oraz agenci mogą uzyskać tę samą migawkę za pomocą polecenia `omnitron --json system --node <id>`.

### Kreator dashboardów {#dashboard-builder}

Otwórz `/dashboard-builder`, wybierz dashboard, a następnie kliknij **Edit layout**. Przycisk **Add panel** pozwala wybrać liczbę aplikacji i sumy zasobów, zachowaną historię CPU lub pamięci, awarie i restarty, środowisko uruchomieniowe kontrolera lub aktywne alerty. Ustaw tytuł, szerokość oraz opcjonalną dokładną nazwę aplikacji. Panel aplikacji podąża za wybranym projektem i stosem. Panele kontrolera jawnie określają swój zakres.

Użyj opcji panelu, aby go edytować, przesunąć wcześniej lub później (w tym za pomocą bezpośredniego przesuwania z klawiatury z ochroną przed konfliktami przy równoczesnej edycji układu) albo usunąć. Akcje te działają z poziomu klawiatury. Na wąskich ekranach karty układają się w pojedynczą kolumnę. Akcja **Data** na wykresie otwiera dokładne obserwacje stojące za danym wykresem. Wykresy historyczne korzystają z zachowanych próbek z ich oryginalnymi znacznikami czasu. Brakujące próbki pozostawiają luki. Niedostępne źródło lub brak uprawnień są sygnalizowane na panelu, którego problem dotyczy. Nieudane zapytanie o alerty nie może zostać zamienione na wartość równą zero.

Gdy tryb **Live** jest wstrzymany, wybranie innego źródła danych lub okna historii powoduje jednorazowy odczyt. Przycisk **Refresh** żąda kolejnej obserwacji.

Opcja **Dashboard options → Settings** zmienia nazwę, interwał odświeżania oraz okno historii. **New dashboard** tworzy pustą tablicę. **Duplicate** tworzy niezależny układ. **Export layout** i **Import layout** umożliwiają przenoszenie wersjonowanego formatu JSON między przeglądarkami. Import weryfikuje układ i tworzy osobny dashboard. Zmiany układu są zapisywane w bieżącej przeglądarce. Jeśli pamięć przeglądarki odmówi zapisu, wyeksportuj układ sesji przed jej zamknięciem. Dokument zawiera definicje paneli oraz filtry. Pomiary i uprawnienia pochodzą z docelowej instancji Console.

### Ustawienia {#settings}

Strona `/settings` wykorzystuje cztery karty Prism dla zalogowanego konta oraz lokalnych preferencji alertów w przeglądarce:

- **General** — wyświetla profil bieżącego konta (nazwę użytkownika, nazwę wyświetlaną, rolę, identyfikator użytkownika) wraz z kartą **Backend runtime** (`BackendRuntimeCard`).
- **Security** — samoobsługowa zmiana hasła walidowana po stronie klienta za pomocą `consolePasswordError` przed wywołaniem `OmnitronAuth.changePassword`.
- **Sessions** — wyświetla listę aktywnych sesji z `OmnitronAuth.getActiveSessions`, oznacza sesję `current`, unieważnia pojedyncze pozostałe sesje poprzez `OmnitronAuth.signOut` oraz udostępnia przycisk **Revoke All Others**, gdy aktywna jest więcej niż jedna inna sesja.
- **Notifications** — lokalne dla przeglądarki (`localStorage`) przełączniki powiadomień pulpitowych (proszące przy włączeniu o uprawnienie `Notification` w przeglądarce), alertów dźwiękowych oraz minimalnego progu ważności (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Wybór motywu (**Light**, **Dark**, **Use system theme**) znajduje się w menu **Account** w nagłówku, a nie na osobnej karcie w Ustawieniach.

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

Token dostępu jest przechowywany w `sessionStorage` pod kluczem `omnitron_token` (za pośrednictwem `SessionTokenStorage` z pakietu Prism). Wylogowanie czyści ten wpis i wywołuje `OmnitronAuth.signOut({ sessionId })`. Metody `signIn`, `validateToken`, `validateSession`, `refreshSession` oraz `signOut` deklarują anonimowy dostęp na warstwie transportu. Identyfikatory sesji pozostają poświadczeniami na okaziciela (bearer credentials); uwierzytelnione wylogowanie dodatkowo weryfikuje własność sesji.

## RBAC w interfejsie użytkownika {#rbac-in-the-ui}

Aplikacja webowa korzysta z trzech ról ludzkich daemona (`viewer`, `operator`, `admin`) za pośrednictwem `OmnitronAccess.describe()`. Odpowiedź jest budowana na podstawie aktywnych dekoratorów RPC oraz reguł autoryzacji. W przeglądarce nie jest utrzymywana żadna niezależna macierz ról.

| Obszar | Zachowanie |
| --- | --- |
| Nawigacja i chronione strony | Wyświetlane wyłącznie wtedy, gdy przyznano uprawnienie do wspierającej je metody odczytu (`/audit` wymaga zarówno `OmnitronAudit.available`, jak i `OmnitronAudit.list`; widok projektu `/pipelines` wymaga `OmnitronPipelines.listWorkspace`; `/backups` wymaga dowolnego uprawnienia odczytu `OmnitronBackups`) |
| Kontrolki mutacji i okna dialogowe | Ukrywane w przypadku braku odpowiedniej zdolności (capability) RPC |
| Access | Wyświetla uprawnienia do metod dla bieżącego konta; kontrolki kont administratorów wymagają własnych uprawnień |
| Przestrzeń robocza SSH | Wyłącznie dla administratora, z weryfikacją aktywnej sesji oraz własności przy każdej operacji |
| Settings | Preferencje bieżącego konta/sesji oraz zmiana hasła |

`useAccess()` i `Can` wykorzystują typowane zdolności `service.method`; `AccessBoundary` korzysta z wejścia uwierzytelniania Prism działającego wyłącznie w trybie strażnika (guard-only). Brak weryfikacji lub jej niepowodzenie nie przyznaje żadnych uprawnień. Daemon niezależnie egzekwuje uprawnienia dla każdego żądania. Zobacz [Dostęp do konsoli](./access.md), aby poznać ograniczenia i punkty rozszerzeń.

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

Kanały są walidowane względem `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'` itd. — nieznane nazwy zwracają `400 Bad Request`), a metoda `unsubscribe()` nie przyjmuje argumentów, ponieważ zwalnia subskrypcję wywołującego peera. Console wykorzystuje dwa transporty dla jednego API Netron. Typowane wywołania, takie jak `OmnitronLogs.queryLogs` czy `OmnitronNodes.getKernelRollout`, używają transportu HTTP pod ścieżką `/netron/` (odróżniając niejednoznaczne zerwania transportu od potwierdzonych błędów za pomocą funkcji `isLostRpcAcknowledgement` z `@omnitron-dev/omnitron/dto/services`). Zdarzenia push korzystają z transportu WebSocket pod ścieżką `/ws`. Przeglądarka uwierzytelnia swojego peera Netron i subskrybuje zdarzenia poprzez `OmnitronEvents`.

Aplikacja webowa subskrybuje zdarzenia przez pojedynczego klienta `DaemonWsClient` (`src/netron/ws-client.ts`), który zasila współdzielony magazyn czasu rzeczywistego. Pasek stanu utrzymuje subskrypcję przez cały czas działania uwierzytelnionej sesji Console, w tym przy bezpośrednim wejściu do widoków Access, Files lub Terminal. Subskrypcje poszczególnych stron współdzielą to samo połączenie; opuszczenie strony nie rozłącza paska stanu.

Status **Live** oznacza, że zarówno uwierzytelnienie, jak i subskrypcja zdarzeń zakończyły się powodzeniem. Status **Polling** oznacza, że tryb push jest niedostępny, a aktualizacje są dostarczane przez ograniczone odpytywanie (polling). Zwolnienie ostatniego konsumenta natychmiast resetuje stan połączenia; uprzednio połączona strona nie może pozostawić nieaktualnego wskaźnika Live. Wylogowanie oraz unieważnienie sesji zamykają powiązane subskrypcje. Zasady te dotyczą każdej uprawnionej roli.

## Tryby budowania i uruchamiania {#build--run-modes}

### Tryb deweloperski {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klient RPC używa względnego `baseUrl`, dzięki czemu serwer deweloperski Vite przekierowuje ruch do daemona (zobacz `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP daemona) oraz `/ws` → transport WebSocket Netron daemona na porcie `:9802`. Daemon musi być już uruchomiony (`omnitron up`).

Serwer deweloperski celowo działa na porcie `9810`, poza zakresem `9800`–`9803`. Dawniej próbował zająć port `9802` — port WebSocket daemona — przez co nie mógł wystartować, gdy działał daemon, z którym miał się komunikować, a jego własne proxy `/ws` wskazywało na niego samego. Zaloguj się przy użyciu tego samego konta, z którego korzystasz w kompilacji produkcyjnej — migracja `001_initial_schema` przy pierwszym uruchomieniu daemona tworzy pojedynczego użytkownika `admin` z hasłem `admin`, które należy zmienić w Settings → Security przed wystawieniem usługi na zewnątrz. Uruchomienie Console ogranicza nasłuch do interfejsu loopback, dopóki to domyślne hasło pozostaje aktywne. Proces master odmawia publicznego udostępnienia TCP/HTTP/WebSocket, dopóki weryfikacja poświadczeń nie potwierdzi, że początkowe poświadczenia nie są już akceptowane; niedostępność tej weryfikacji również blokuje publikację.

### Kompilacja produkcyjna {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Skompilowana paczka trafia do katalogu `webapp/dist/`. **Nie** jest ona serwowana bezpośrednio przez daemona — polecenie `omnitron webapp start` uruchamia kontener `omnitron-nginx`, który montuje `dist/`, serwuje go na porcie `:9800` i pełni rolę odwrotnego proxy kierującego `/netron/*` do nasłuchu HTTP daemona (`:9801`), a `/ws` do jego transportu WebSocket (`:9802`).

Działający kontener nginx może odczytywać ten katalog bezpośrednio. Do weryfikacji w czasie, gdy Console obsługuje ruch, użyj [izolowanej kompilacji](#publishing-console-updates) z katalogu głównego repozytorium Omni. Katalog wyjściowy musi być nowy.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktywuj backend i frontend razem, gdy zmiana dodaje usługi RPC. `OmnitronAccess` i `OmnitronTerminal` są dodawane podczas uruchamiania procesu master; samo skopiowanie zasobów przeglądarkowych nie jest w stanie ich aktywować. Zaplanuj restart daemona z uwzględnieniem nadzorowanych obciążeń, zweryfikuj nowe usługi przez CLI, a następnie przełącz serwowane zasoby. Zachowaj poprzednią wersję frontendu na wypadek wycofania zmian (rollback).

Przed restartem zapisz status każdej aplikacji oraz stan procesów potomnych, a nie tylko łączną liczbę instancji online. Sprawdź, czy natywne pliki wykonywalne nadal istnieją, czy zainstalowany graf zależności wskazuje właściwą instancję Titan oraz czy przechodzą testy niezmienności środowiska uruchomieniowego. Długo działające procesy mogą pozostawać w dobrym stanie nawet wtedy, gdy ich zależności na dysku stały się niekompatybilne z nowym uruchomieniem.

Zachowaj poprzedni backend, frontend, konfigurację, spójną migawkę bazy danych, pliki lockfile oraz rzeczywiste artefakty zależności. Sama rewizja źródeł ani manifest skrótów nie pozwalają odtworzyć niezarchiwizowanego środowiska uruchomieniowego połączonego w trybie deweloperskim. Nie zastępuj starego skrótu integralności eksperymentu, aby dopuścić nowe zależności; utwórz odrębną kontynuację i zachowaj jej dotychczasowe wyniki.

Po aktywacji zweryfikuj efektywne uprawnienia za pomocą `omnitron access show`, porównaj każdy wcześniej działający proces ze stanem bazowym oraz sprawdź kondycję aplikacji oprócz samego statusu procesów. Przetestuj widoki ról admin, operator i viewer, unieważnianie sesji oraz niezależnie zweryfikowane połączenie SSH. Upewnij się, że zmiany zaufania i zdarzenia cyklu życia terminala pojawiają się w widoku Audit. Po zakończeniu weryfikacji usuń tymczasowe konta testowe i zamknij testowe powłoki.

### Otwieranie aplikacji webowej {#open-the-webapp}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron webapp build` | Kompiluje paczkę (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Uruchamia kontener `omnitron-nginx` serwujący pliki statyczne i bramkę (`-f`/`--force` odtwarza kontener) |
| `omnitron webapp stop` | Zatrzymuje i usuwa kontener nginx |
| `omnitron webapp status` | Raportuje, czy kontener konsoli działa / jest zdrowy |
| `omnitron webapp open` | Otwiera działającą aplikację webową w przeglądarce systemowej (najpierw ją uruchamia, jeśli jest zatrzymana) |

Wszystkie polecenia cyklu życia Console obsługują flagę `--json`, zwracając pojedynczy ustrukturyzowany wynik bez opisowych komunikatów o postępie. Niepowodzenie kroku następczego po udanym uruchomieniu jest raportowane jako `outcome: "applied"`, zamiast sugerować, że Console została ponownie zatrzymana. Użyj `omnitron --json webapp status`, aby sprawdzić zaobserwowany stan kontenera; zobacz [Wyniki CLI i rezultaty cyklu życia](./cli.md#webapp-console-ui).

## Przełącznik projektów {#project-switcher}

Nagłówek wyświetla przestrzeń roboczą wskazywaną przez bieżący adres URL. Aby wrócić do wybranego projektu, użyj menu przestrzeni roboczej. Otwarcie linku do innego projektu przenosi do właściciela zasobu, również w nowej karcie. Przycisk Wstecz w przeglądarce przywraca poprzedni adres wraz z jego filtrem stosu.

## Puste i niedostępne dane {#empty--error-states}

Zakończona inwentaryzacja bez żadnych wpisów wyświetla stan pusty. Błąd początkowego
odczytu pokazuje komunikat o błędzie oraz akcję ponowienia próby. Gdy odświeżenie
zakończy się niepowodzeniem po wcześniejszym udanym odczycie, strony zachowujące
ostatnią obserwację oznaczają ją jako nieaktualną. Odmowa dostępu czyści chronione
odczyty w danym widoku. Opóźniona odpowiedź z poprzedniego widoku nie może go
ponownie wypełnić. Przed ponowieniem próby sprawdź bieżącą przestrzeń roboczą
oraz uprawnienia.

## Charakterystyka wydajności {#performance-characteristics}

- **Dzielenie kodu (code-splitting)** — każda strona jest ładowana z użyciem `React.lazy`.
- **HMR** — Vite + SWC; natychmiastowe w trybie deweloperskim.
- **Odpytywanie (polling) + push** — strony odpytują demona w określonych
  odstępach czasu, a współdzielony magazyn czasu rzeczywistego `zustand` aplikuje
  wypchnięte zdarzenia; brak warstwy cache TanStack/React Query. `usePolledResource`
  oraz `usePollingEffect` wiążą odpytywanie w `useLayoutEffect` (aktualizując
  referencje wywołań zwrotnych dopiero po zatwierdzonych renderach), dzięki czemu
  `<Suspense>` z biblioteki React rozłącza timery i wstrzymuje odczyty w tle,
  gdy widok jest zawieszony lub ukryty, a zamontowane czytniki inwentaryzacji
  pozostają dostępne podczas odpytywania w fazie layoutu.
- **WebSocket** dla subskrybentów `OmnitronEvents` — jedno gniazdo
  `DaemonWsClient` na kartę.

## Dodawanie nowej strony {#adding-a-new-page}

1. Umieść stronę w katalogu `src/pages/` i zarejestruj jej leniwą trasę w `src/routes/index.tsx`.
2. Zadeklaruj zakres systemowy lub projektowy strony, wymagane uprawnienia RPC oraz obsługę filtra stosu w `src/routes/navigation.tsx`. Pasek boczny, paleta poleceń i strażnik tras odczytują tę samą definicję. Do tworzenia linków do zasobów używaj współdzielonego konstruktora adresów URL przestrzeni roboczej.
3. Odczytuj dane za pośrednictwem typowanego serwisu Netron w `src/netron/client.ts`. Wykorzystuj ponownie współdzieloną inwentaryzację dla danych projektu oraz `usePolledResource` dla niezależnie odświeżanych odczytów.
4. Przetestuj bezpośrednie wejście na stronę, przełączanie przestrzeni roboczych oraz rolę o najmniejszych uprawnieniach mogącą z niej korzystać.

## Antywzorce {#anti-patterns}

- **Przechowywanie sekretów w `localStorage`.** Przechowuj tam wyłącznie token
  uwierzytelniający; właściwym miejscem na rzeczywiste sekrety jest
  `OmnitronSecrets` po stronie demona.
- **Odpytywanie zamiast subskrypcji.** Jeśli `OmnitronEvents` już emituje
  daną zmianę, użyj go — oszczędza to demonowi wielu zbędnych zapytań RPC.
- **Omijanie `AuthGuard`.** Każda chroniona trasa powinna znajdować się
  wewnątrz wrappera `<AuthGuard>`; doraźne sprawdzanie uprawnień na
  poszczególnych stronach prowadzi do niespójności.
- **Bezpośrednie wywoływanie demona przez `fetch`.** Korzystaj z typowanych
  proxy serwisów z `src/netron/client.ts` — przekazują one token typu bearer
  i zapewniają pełne typowanie end-to-end na podstawie DTO demona.

## Administracja SSH i rolami {#ssh-and-role-administration}

[Przestrzeń robocza SSH](./terminal.md) zapewnia niezależne karty terminala, widok podzielony, wyszukiwanie, przegląd wklejanej zawartości oraz współdzielony cykl życia CLI/backendu przez Xec. Jest ładowana leniwie i po pierwszym użyciu pozostaje zamontowana podczas nawigacji.

[Dostęp](./access.md) prezentuje politykę uruchomionego demona w odniesieniu do każdej roli użytkownika. Administratorzy mogą tworzyć konta, zmieniać role oraz unieważniać sesje. Zmiany kont i powiązane z nimi wpisy audytu są zatwierdzane wspólnie; zapytania o katalog kont nigdy nie zwracają skrótów haseł ani sekretów uwierzytelniania dwuskładnikowego.

## Kompaktowa nawigacja i przewijanie {#compact-navigation-and-scrolling}

Strony Console używają pojedynczej ścieżki okruszków (breadcrumb) do wskazywania lokalizacji i nawigacji. Ukryty nagłówek pierwszego poziomu oraz tytuł karty przeglądarki zachowują nazwę strony na potrzeby dostępności. Nadrzędne elementy ścieżki korzystają z routingu po stronie klienta, dzięki czemu przechodzenie między sekcjami zachowuje zamontowane przestrzenie robocze oraz ich sesje SSH. Akcje strony pozostają obok ścieżki okruszków; nagłówki treści nadal identyfikują karty i podsekcje.

Aktywny element paska bocznego wskazuje sekcję będącą właścicielem otwartego zasobu. Nadrzędne okruszki prowadzą do inwentaryzacji, które operator może odczytywać. Przycisk Wstecz w przeglądarce przywraca stronę odsyłającą z jej pierwotną przestrzenią roboczą i filtrem.

Powłoka aplikacji zajmuje całą dostępną powierzchnię widoku (viewport). Jej nagłówek, nawigacja i pasek stanu pozostają w obrębie okna, podczas gdy zwykłe strony przewijają się w głównym obszarze. Panele SSH oraz płótno topologii zarządzają własnym przewijaniem wewnętrznym. Pasek stanu stopniowo ukrywa drugorzędne szczegóły na wąskich ekranach, zachowując informacje o połączeniu i kondycji aplikacji. Tokeny motywu Prism dostarczają kolory tła terminala, tekstu, kursora i zaznaczenia.


### Informacje zwrotne dla operacji {#feedback-for-operations}

Zadania wyzwalane przez użytkownika reagują natychmiast w miejscu wywołania akcji.
Współdzielony komponent `OperationStatus` w Console pokazuje nazwę operacji,
istotny kontekst oraz czas oczekiwania; przyciski ładowania MUI zapobiegają
wielokrotnemu wysłaniu żądania. Po upływie dziesięciu sekund status wyraźnie
informuje, że operacja nadal oczekuje na potwierdzenie. Są to wskaźniki
oczekiwania, a nie szacunki postępu. Czytniki ekranu otrzymują status operacji
bez odczytywania aktualizacji co sekundę; preferencje ograniczonego ruchu
(reduced motion) są respektowane.

Z tego mechanizmu informacji zwrotnej korzystają: nawiązywanie i zamykanie
połączeń SSH, otwieranie i zapisywanie plików, kontrolki transferu, zmiany kont
i ról, importy stosów, odczyty/plany/zmiany topologii, zapisy definicji
automatyzacji, czyszczenie wydań oraz ręczne odświeżanie węzłów. Błędy pozostają
w oknie dialogowym lub przestrzeni roboczej, w której zażądano operacji. Mutacje
nie są automatycznie ponawiane. Przekroczenie limitu czasu żądania nie może być
przedstawiane jako dowód, że zdalna operacja zakończyła się niepowodzeniem lub
została anulowana.

Podczas odświeżania w tle bieżący autoryzowany widok może zachować ostatni udany
odczyt. Jawne odświeżenie pokazuje własny stan oczekiwania. Transfery zachowują
postęp bajtów/plików przekazywany przez demona; przesyłanie oczekujące na
publikację nie oznacza zakończenia tylko dlatego, że wszystkie bajty zostały już
wysłane.

Kontrakt projektowy dla każdej nowej akcji jest taki sam: natychmiastowe
potwierdzenie przyjęcia, rzetelny stan oczekiwania, potwierdzony wynik albo
błąd umożliwiający podjęcie działania oraz szczegóły na żądanie. Główną
informację zwrotną należy umieszczać obok kontrolki inicjującej; należy unikać
zduplikowanych banerów i okien dialogowych. Nieznany stan zakończenia jest
odrębnym stanem, nigdy sukcesem ani zmyśloną wartością procentową. Fokus
klawiatury i dostępne komunikaty o stanie są integralną częścią akcji, a nie
dodatkowym trybem interakcji.

Interfejs CLI i agenci muszą otrzymywać te same kategorie wyników oraz
identyfikatory diagnostyczne co Console. W HTTP RPC stabilne kody liczbowe
błędów rozróżniają odmowę dostępu (403), utraconą tożsamość (401), konflikty
(409) oraz niedostępność organu autoryzującego (503). Ani wskaźnik ładowania
(spinner), ani angielski komunikat błędu nie stanowią kontraktu automatyzacji.

### Odczytywanie rozwiniętego zdarzenia dziennika {#reading-an-expanded-log-event}

Rozwinięte zdarzenie kontynuuje wybrany wiersz na jednej powierzchni, z wąskim
akcentem poziomu i wyrównanym kontekstem oddzielonym cienkimi separatorami.
Wiadomości wielowierszowe zachowują podziały wierszy, a długie tokeny zawijają
się w obrębie widoku. W wąskich oknach wiadomość przesuwa się poniżej czasu,
aplikacji i poziomu, a pola metadanych układają się jedno pod drugim.

Naciśnięcie **Enter** lub **Spacji** na wierszu rozwija go. **Escape** zwija
zdarzenie i przywraca fokus do elementu rozwijającego. Pola aplikacji, czasy
zdarzenia i przechwycenia, strumień źródłowy, ślad (trace) oraz etykiety
pozostają czytelne bez otwierania karty JSON. **Raw event** udostępnia pełny
oryginalny rekord wraz z sekwencją przechwycenia i metadanymi odbioru.
**Copy JSON** kopiuje ten rekord, a w razie błędu dostępu do schowka udostępnia
tekst do ręcznego zaznaczenia.

### Tabele, filtry i nakładki {#tables-filters-and-overlays}

Współdzielone komponenty `Table` oraz `AdminDataTable` z Prism zamykają
przewijanie poziome wewnątrz `TableViewport`. Ustaw fokus na nazwanym obszarze
tabeli, aby przewijać ją za pomocą klawiatury; wiersze z `onRowClick` obsługują
również klawisze Enter i Spacja bez przechwytywania zagnieżdżonych linków ani
przycisków. Paginacja pozostaje poza przewijanymi wierszami i dostosowuje układ,
gdy jej kontener jest wąski. `maxHeight` ogranicza wysokość wierszy, a nie
paginacji. Console nadaje szerokim tabelom operacyjnym minimalną czytelną
szerokość, zamiast ściskać ich kolumny w obrębie okna.

Audyt to dostępna wyłącznie dla administratorów historia działań płaszczyzny
sterowania we wszystkich projektach; selektor przestrzeni roboczej nie zawęża
jej zakresu. Filtry zasobu, akcji i aktora są jawne. Każdy wiersz pokazuje
kompaktowy znacznik czasu, akcję, wynik i aktora. Rozwiń go kliknięciem,
klawiszem Enter lub Spacją, aby odczytać dokładny czas, zasób, pochodzenie oraz
ustrukturyzowane szczegóły za pomocą tego samego mechanizmu renderowania pól co
w dziennikach aplikacji. Escape zwija szczegóły. Długie identyfikatory zawijają
się wewnątrz wiersza.

Odznaki aktorów zachowują rozróżnienie między **Local client** (`omnitron-local`,
CLI lub MCP dopuszczone przez prywatne gniazdo Unix), **System** (własne
działanie demona), **Service** (inny podmiot płaszczyzny sterowania) oraz
**User** (konto Console). Pełna zapisana tożsamość pozostaje dostępna w
szczegółach; odznaka nie wymyśla nazwy użytkownika ani nie łączy odrębnych
podmiotów.

**Load older** zamraża widoczną stronę i podąża za identyfikatorem ostatniego
wpisu. Serwer porządkuje wpisy o tym samym znaczniku czasu według ID oraz
porównuje znaczniki czasu wewnątrz PostgreSQL, dzięki czemu niższa precyzja
znaczników czasu w JavaScript nie powoduje pomijania rekordów. **Resume** lub
**Refresh** przywraca najnowszą stronę. Usunięty kursor wymaga odświeżenia;
niedostępna historia nie jest przedstawiana jako pusty, prawidłowy ślad audytu.
Ustrukturyzowane szczegóły mają ograniczony rozmiar, a dane uwierzytelniające są
redagowane zarówno przy zapisie, jak i przy odczycie, włącznie z zagnieżdżonymi
tablicami ze starszych rekordów. Historyczne symbole zastępcze `[object]` nie
pozwalają odzyskać informacji, które nigdy nie zostały zapisane.

Widok Dostęp używa kompaktowego menu akcji konta, zwijanej dokumentacji ról
oraz możliwej do wyczyszczenia wyszukiwarki uprawnień z jawnym stanem braku
dopasowań. Uprawnienia nadal pochodzą z demona; zmiana układu wizualnego nie
modyfikuje polityki.

Formularze i menu dziedziczą nadpisania MUI z Prism. Okna dialogowe wypełniają
małe widoki z użyciem `100dvh`; ich treść przewija się, podczas gdy przyciski
akcji pozostają dostępne. Długie etykiety menu zawijają się, pary pól formularza
układają się pionowo w małych oknach, a drugorzędne akcje konta zwracają fokus
klawiatury do elementu wyzwalającego po ich zamknięciu. Otwórz okno dialogowe
potwierdzenia, aby przejrzeć operację; samo otwarcie menu lub formularza niczego
nie wykonuje.

Wybór przestrzeni roboczej korzysta z tego samego menu MUI oraz odstępów Prism
co akcje wierszy, kontrolki Select i menu kontekstowe. Grupy menu mają
symetryczne odstępy separatorów, a menu przewija się w obrębie widoku jako
pojedynczy obszar nawigacji klawiaturą. Klawisze strzałek przemieszczają fokus
między elementami; Home/End przenoszą na jego krańce. **Add project** otwiera
istniejący formularz rejestracji i jest oferowane wyłącznie z uprawnieniem
`OmnitronProject.addProject`; otwarcie formularza niczego nie rejestruje.

Wszystkie testy Console można uruchomić poleceniem `pnpm --dir apps/omnitron/webapp test`.
Polecenie to obejmuje zarówno testy `test/webapp`, jak i testy kolokowane w
`webapp/src`, korzystając z tych samych aliasów co zestaw pakietu, w tym z
rzeczywistych punktów połączeń węzłów topologii.

Console przekazuje współdzielony obiekt `omnitronTheme` z Prism do `PrismProvider`.
Motyw dostarcza jasne i ciemne powierzchnie, geometrię komponentów oraz stany
interakcji.

## Przestrzeń robocza automatyzacji {#automation-workspace}

Administratorzy używają **Pipelines** do edytowania zależności zadań, wybierania celów wykonania oraz przeglądania dokładnej definicji przed rozpoczęciem uruchomienia. Otwórz zapisane uruchomienie, aby zbadać jego kroki i wyjście. [Wykonywanie i odzyskiwanie potoków](./automation.md)

**Flows** łączy źródła, decyzje i wyjścia. Administrator może przetestować przykładowe zdarzenie i sprawdzić proponowany efekt przed aktywowaniem grafu w wybranej przestrzeni roboczej. [Tworzenie przepływu zdarzeń](./flows.md)

**Agent Studio** łączy operatora z zespołem za pośrednictwem lokalnych konektorów subskrypcyjnych. W systemowej przestrzeni roboczej wywiad może zarekomendować szablon startowy projektu. W przestrzeni roboczej projektu konwersacja należy do tego projektu i może zostać ograniczona do jednego stosu. Szkice, załączniki oraz oczekujące wysyłki pozostają odizolowane w ramach pierwotnej konwersacji, a zduplikowane identyfikatory celów zapytań są odrzucane. Operator weryfikuje propozycję. Tworzenie plików oraz wdrażanie korzystają z uprawnień i procesu przeglądu właściwych dla swoich usług. [Wypróbuj Agent Studio](./studio.md#try-agent-studio)

## Konfiguracja trybu obserwacji {#watch-configuration}

Ponowne włączenie obserwacji korzysta z ostatniej zaakceptowanej przez demona konfiguracji rozruchu lub przeładowania, w tym konfiguracji wybranej dla zarejestrowanego projektu. Nie wykrywa ono na nowo niepowiązanej konfiguracji z katalogu roboczego procesu wywołującego. Obserwatory budowania dla zarejestrowanych aplikacji pojawiają się w tym samym stanie obserwacji co klasyczne obserwatory plików.

Odczyty definicji, wstępne kompilacje oraz przebudowania w trybie obserwacji
rozwiązują etykiety źródeł kompilatora i komunikaty diagnostyczne względem
punktu wejściowego źródeł. Nie zależą one od katalogu roboczego procesu
kontrolera. Źródła pakietów przestrzeni roboczej są kompilowane według tej
samej polityki rozwiązywania; zainstalowane pakiety zachowują swoją
tożsamość zależności uruchomieniowych.


## Przestrzeń robocza plików {#file-workspace}

Widok [Pliki](./files.md) udostępnia dwie niezależne lokalizacje węzłów w kartach, edycję tekstu z kontrolą wersji oraz trwałe kopiowanie między węzłami. Karty Prism i widoki tabel współdzielą powłokę Console; CodeMirror jest ładowany dopiero po otwarciu dokumentu. Wąskie okna zachowują oba panele za przełącznikiem A/B. Domyślnym katalogiem eksportowanym jest `/`, ograniczony uprawnieniami administratora oraz kontem systemowym demona; konfiguracja węzła może ograniczać katalogi główne, ustawiać je jako tylko do odczytu lub wyłączać dostęp. Wybranie jednego katalogu udostępnia jawne tryby pliku archiwum oraz pakowania i odtwarzania, z formatami rozpoznawanymi na wybranych węzłach. Postęp transferu rozróżnia migawki, kodowanie, bajty przesłane przez sieć, odtwarzanie oraz niepełną publikację; błędy czyszczenia zachowują dedykowaną akcję ponowienia.


## Wspólne kontrakty API {#shared-api-contracts}

Console oraz CLI współdzielą kontrakty przesyłowe eksportowane przez `@omnitron-dev/omnitron/dto/services`. Zakres kopii zapasowych, zapytania audytowe, stan zdrowia węzłów, postęp wdrażania oraz postęp budowania wydań są deklarowane we wspólnej warstwie DTO; implementacje demona korzystają z tych samych definicji. Dotychczasowe eksporty typów usług pozostają dostępne dla zachowania zgodności. Sprawdzanie typów w Console nie ładuje implementacji demona, bazy danych ani usług, a tę granicę egzekwuje test regresyjny grafu kompilatora.

## Publikowanie aktualizacji Console {#publishing-console-updates}

Z poziomu kopii roboczej źródeł polecenie `pnpm --filter @omnitron/console build`
sprawdza typy i buduje aplikację do katalogu tymczasowego przed publikacją.
`omnitron webapp build` korzysta z tej samej ścieżki. Nigdy nie pozwala
narzędziu Vite opróżnić katalogu serwowanego przez nginx.

Zasoby z haszami są przyjmowane przed atomową podmianą nowego kodu HTML, podczas
gdy zamontowany katalog pozostaje na miejscu. Istniejące adresy URL nie mogą
zmieniać swojej zawartości bajtowej. Publikator zachowuje co najmniej trzy
generacje oraz siedmiodniowy okres karencji; czyszczenie usuwa wyłącznie pliki
odnotowane w jego rejestrze publikacji, których bajty nie uległy zmianie. Nigdy
nie usuwa niepowiązanych plików. Rejestr oraz wyłączna blokada zapisu znajdują
się obok `dist`, poza katalogiem głównym serwera WWW. Zabity proces publikatora
pozostawia blokadę ze swoim PID do inspekcji; przed jej usunięciem należy
upewnić się, że proces został zatrzymany.

Mechanizm zamrażania środowiska uruchomieniowego odrzuca pakiet zawierający
katalog `webapp` bez pliku `webapp/dist/index.html`. Przed zamrożeniem dołącz
kompletną, wstępnie zbudowaną aplikację Console; pakiet celowo pozbawiony
interfejsu całkowicie pomija katalog `webapp`. Nigdy nie modyfikuj zapieczętowanego
środowiska uruchomieniowego w celu dodania brakujących zasobów: przygotuj
kompletny artefakt, zweryfikuj go, a następnie aktywuj za pomocą przepływu pracy
[przekazania backendu](./backend-handoff.md) i uzgodnij stan kontenera Console
poleceniem `omnitron webapp start`.

Buforowane są wyłącznie pomyślne odpowiedzi dla zasobów: adresy URL z haszem
zawartości są niezmienne; zasoby bez hasza wymagają ponownej walidacji po
godzinie. Nieudane odpowiedzi, w tym brakujące chunki (404), używają nagłówka
`Cache-Control: no-store`. Zapobiega to utrzymywaniu przeglądarki na uszkodzonej
trasie po przywróceniu działania z powodu chwilowego braku pliku. Przeglądarki,
które zapisały w pamięci podręcznej takie błędy ze starszych wersji, mogą wymagać
twardego odświeżenia.

Otwarta karta zachowuje swoją załadowaną kompilację. Console porównuje swój
identyfikator kompilacji z wersją w pliku `/console-version.json` za pomocą
[monitora aktualizacji Prism](../frontend/prism/components.md#update-notices).
Dwa komunikaty proponują przycisk **Reload** z różnych powodów.

- **Console update available.** Serwer zgłosił inny identyfikator kompilacji.
- **This page could not load.** Nie udało się załadować zasobu. Sprawdź
  połączenie, zanim założysz, że dostępna jest nowa kompilacja.

Nieudana trasa pozostawia otwarte edytory i terminale zamontowane. Zapisz
wersję roboczą i sprawdź wszystkie oczekujące operacje przed wybraniem opcji
**Reload**. Zabezpieczenie przed niezapisanymi zmianami w edytorze plików
dotyczy również jawnego przeładowania. Console nie odświeża strony
automatycznie ani nie powtarza poleceń.

Z katalogu głównego źródeł Omni użyj `pnpm exec xec build-console --out-dir`
z nową lokalizacją docelową, aby sprawdzić, spakować i oznaczyć kandydata.
Aby opublikować z przejrzanej kopii roboczej, uruchom poniższe polecenie.
Buduje ono aplikację ponownie i aktualizuje `webapp/dist` w tej kopii roboczej.

```bash
pnpm exec xec build-console
```

Zachowaj poprzednią przejrzaną kopię roboczą, blokadę oraz zasoby na potrzeby
odzyskiwania. Aktualizacja samej aplikacji Console nie restartuje demona,
aplikacji ani workerów eksperymentów. Aktualizacja kodu backendu pozostaje
osobną [operacją konserwacji demona](./daemon.md#updating-a-source-runtime).

Console konfiguruje silnik wykresów używany przez Prism wraz z rendererami
wykresów liniowych/warstwowych i słupkowych, legendami, obsługą klawiatury,
paskiem narzędzi, eksportem oraz adnotacjami. Pozostali konsumenci Prism
zachowują swój domyślny silnik. Wprowadzając kolejny typ wykresu, dodaj
odpowiednie importy w pliku `src/charts.ts` w Console. Chunki MUI/Emotion
zachowują kolejność inicjalizacji ze źródeł; po zmianie reguł podziału na
chunki przetestuj zbudowaną aplikację w przeglądarce, nie polegając wyłącznie
na pomyślnym kodzie wyjścia bundlera.

Zestaw testów regresyjnych publikatora obejmuje przerwaną podmianę kodu HTML,
zasoby istniejących otwartych kart, konflikty niezmiennych adresów URL oraz
ograniczoną retencję. Uruchom go poleceniem
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Pokrycie historyczne w diagnostyce węzłów {#historical-coverage-in-node-diagnostics}

Odczyt replikacji oddziela zdrową bieżącą kolejkę od pokrycia z okresu przed
wprowadzeniem trwałych potwierdzeń. Rozwiń sekcję **History before receipts · coverage and gaps**,
aby zobaczyć każdy zaudytowany zakres źródłowy, liczbę sprawdzonych i oczekiwanych
wierszy, istniejące i odtworzone rekordy, czas weryfikacji, zachowaną precyzję
oraz niedostępną wcześniejszą historię. Korzysta to z tych samych dowodów co
`omnitron node check`; zobacz [procedurę odzyskiwania](./cluster.md#history-before-delivery-receipts).

Gdy zweryfikowane odzyskiwanie zamyka znaną lukę, rozwinięta sekcja pokazuje
jego wyjaśnienie, czas weryfikacji oraz osobne źródło dowodu. Oryginalny audyt
pozostaje dostępny; żadne nierozwiązane ostrzeżenie nie zostaje wyczyszczone
przez prawidłowy odczyt bieżącej kolejki.


### Bieżący strumień logów i pełna historia {#live-log-tail-and-complete-history}

Karta aplikacji startuje z maksymalnie 200 wpisami logów. Przy użyciu kursora
bieżący podgląd (live tail) odpytuje serwer co dwie sekundy w ograniczonym
oknie do 50 pasujących zdarzeń na odpytanie i przechowuje w przeglądarce do
2000 wierszy. Zapełnione okno jest wyraźnie oznaczane: nagły skok liczby zdarzeń
może przekroczyć to, co wyświetla bieżący podgląd. Aby uzyskać pełny zapis
przechowywany w bazie danych — w tym zdarzenia docierające z opóźnieniem,
posiadające wcześniejsze znaczniki czasu źródła — użyj historycznego zakresu
czasu oraz stronicowania. Wskaźniki przechwytywania/dziennika oraz potwierdzenia
zapisu w bazie danych opisują trwałe składowanie niezależnie od tego
ograniczonego widoku. Prawidłowy wskaźnik pozyskiwania danych nie oznacza, że
każdy zapisany wiersz znajduje się obecnie na ekranie.


### Wydania i bieżące wdrożenia {#releases-and-current-deployments}

Widok **Deployment state** na ekranie wydań oraz w szczegółach stosu łączy
istniejącą inwentaryzację projektu z historią wdrożeń. Pokazuje faktyczną
liczbę uruchomionych/skonfigurowanych aplikacji każdego stosu oraz osiągalność
węzłów. Ostatnie odnotowane wdrożenie ma własną datę i osobny odnośnik. Liczba
przechowywanych artefaktów kontrolera uwzględnia wybrany filtr projektu.
Zbudowanie artefaktu nie uruchamia stosu. Administratorzy mogą otworzyć
**Releases → Prune**, aby podejrzeć czyszczenie w zakresie projektu lub całego
systemu (z ochroną aktywnych wyborów stosów) i potwierdzić usunięcie za pomocą
zweryfikowanego skrótu SHA-256 `review` z podglądu.

**History: test** to neutralna etykieta historyczna. **Git: no remote branch**
opisuje obserwację kontroli wersji z czasu budowania, a nie wdrożenie lokalne.
Procesy, które nie poświadczają swojego bieżącego wydania, wyświetlają
komunikat **Current release not reported**. Nieudane odczyty i nieosiągalne
węzły pozostają ze statusem nieznanym. Odświeżenia inwentaryzacji ponownie
wykorzystują współdzielony magazyn przestrzeni roboczej; zmiana projektu
odrzuca spóźnione odpowiedzi z poprzedniej przestrzeni roboczej.

Zweryfikowane potwierdzenia uruchomienia pojawiają się niezależnie od historii
wdrożeń, wraz z pokryciem na poszczególne węzły oraz konkretnymi przyczynami
brakujących lub sprzecznych dowodów. Akcja **Inspect installed files** rozpoczyna
jawne porównanie tylko do odczytu z zachowanymi archiwami. Akcja wyświetla
postęp i oddziela swój wynik opatrzony znacznikiem czasu od tożsamości
uruchomienia: zmodyfikowane zainstalowane pliki, niejednoznaczne wydania bazowe
oraz nieobsługiwane backendy węzłów nie stają się zweryfikowanym działającym
wydaniem. Pasujące punkty wejścia są oznaczane jako sprawdzenia częściowe, a nie
pełna weryfikacja integralności instalacji.

Polecenie `omnitron release status <project>` korzysta z tego samego modelu
odczytu; dodaj flagę `--inspect-installed`, aby uzyskać to samo porównanie na
dysku na żądanie. Zobacz
[Wydania i weryfikacja](./releases.md#understand-what-is-built-and-what-is-running),
aby poznać granice dowodów, format JSON oraz kody wyjścia.

## Zobacz też {#see-also}

- [CLI](./cli.md) — ta sama powierzchnia operatorska z poziomu terminala
- [Dokumentacja usług](./services-reference.md) — każde wywołanie RPC, z którego
  korzysta aplikacja webowa
- [Architektura](./architecture.md) — miejsce aplikacji webowej w systemie
- [Prism](../frontend/prism/index.md) — dostarcza klienta RPC
  `@omnitron-dev/prism/netron` używanego przez aplikację webową oraz wybrane
  komponenty interfejsu użytkownika (większość UI stanowi MUI)
- [netron-browser](../frontend/netron/browser.md) — bazowy przeglądarkowy
  transport RPC, na którym opiera się klient netron z Prism
