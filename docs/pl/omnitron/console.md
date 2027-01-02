---
sidebar_position: 11
id: "pl/omnitron/console"
slug: "/pl/docs/omnitron/console"
title: "Konsola webowa"
description: "Znajdź właściwą aplikację, analizuj gotowość i metryki razem oraz porównuj widok w Console ze sprawdzeniem w CLI w trybie tylko do odczytu."
locale: "pl"
canonicalId: "omnitron/console"
canonicalSha256: "2c4ba039f41c1cdb"
---

# Konsola webowa {#web-console}

Console pomaga odpowiedzieć na dwa różne pytania. **Czy proces działa?** Sprawdź
jego instancję oraz generację. **Czy może obsługiwać ruch?** Przejrzyj testy
gotowości aplikacji i ich najnowszą obserwację.

W zarządzanej przez siebie instalacji uruchom najpierw polecenie `omnitron webapp status`.
Gdy Console jest uruchomiona, otwórz adres URL podany w raporcie i zaloguj się.
Skrót `omnitron webapp open` może również uruchomić tymczasową instancję Console,
jeśli jest zatrzymana. Użyj polecenia status do sprawdzenia w trybie tylko do odczytu.

Ten przewodnik opisuje [Console w wersji 0.4.51](https://github.com/omnitron-dev/omni/tree/v0.4.51/apps/omnitron/webapp).
Korzysta ona z tych samych usług RPC Netron co CLI. Wybrany obszar roboczy
oraz Twoje uprawnienia decydują o tym, jakie dane i akcje są dostępne.

## Odczytywanie ostrzeżenia {#read-a-warning}

Zrzuty ekranu wykorzystują przykładowe dane z kompilacji podglądowej Console.
Porównaj stos, gotowość oraz metryki. Wybierz obraz, aby otworzyć go w pełnym rozmiarze.

<ConsoleGuide hydrate="visible" locale="pl" />

1. W widoku **Sample → staging → Overview** porównaj sekcje **Process** i **Health**
   dla aplikacji `search`. Wszystkie siedem aplikacji działa. Jedna zgłasza ostrzeżenie.
2. Otwórz **search → Overview**. Cztery z pięciu testów kończą się powodzeniem.
   Kolejka indeksowania zgłasza 42 oczekujące dokumenty, z czego najstarszy trafił do kolejki 35 sekund temu.
3. Otwórz **Metrics**. Od uruchomienia procesu trzy żądania zwróciły kod 5xx.
   Kafelek opóźnień obejmuje 60 sekund, a wykresy pokazują pięć minut.
   Na podstawie samej sumy nie da się określić czasu wystąpienia błędów.
4. Użyj przycisku **View logs** w przeglądzie aplikacji, aby zbadać przedział czasu
   wokół ostrzeżenia. Sprawdź, czy kolejka maleje, zanim rozważysz restart.
   Sama liczba oczekujących elementów nie mówi, czy indeksowanie utknęło.

Aby uzyskać drugi widok tego samego stosu, użyj
[kreatora poleceń tylko do odczytu](./cli.md#inspect-one-stack) dla projektu
`sample` i stosu `staging`. Jeśli którakolwiek z tych nazw różni się od bieżącego
celu, przełącz najpierw obszar roboczy.

### Które uruchomienie analizuję? {#which-launch}

Na karcie lokalnej aplikacji odczytaj wartość **Runtime → Generation** razem z
uchwytem kontrolera i identyfikatorem procesu. Aplikacja może zachować swoją nazwę
po restarcie. Przed wyciągnięciem wniosków sprawdź te trzy panele.

| Panel | Zakres odczytu | Kolejny krok |
| --- | --- | --- |
| **Overview** | Stan procesu i gotowość są rozdzielone. Raport z innej generacji nie potwierdza bieżącego uruchomienia. | Najpierw przeczytaj ostrzeżenia i błędy. Jeśli raport wygasł lub odświeżanie się nie powiodło, sprawdź znacznik czasu, zanim oprzesz się na wcześniejszych wynikach. |
| **Logs** | Końcówka logów śledzi lokalny uchwyt aplikacji. Może obejmować kolejne uruchomienia. | Porównaj znaczniki czasu z czasem uruchomienia. Użyj **Pause**, aby czytać stabilne okno, oraz **Refresh logs**, aby pobrać dane jednorazowo. |
| **Metrics** | Agregacja dotyczy lokalnego uchwytu. Historia użycia CPU i pamięci wymaga osobnego uprawnienia. | Wybierz **History**, a następnie **Data**, aby zobaczyć wartości najnowszą, średnią oraz szczytową. Kreska oznacza brak bieżącej próbki. Zero oznacza zmierzoną wartość zero. |

Przycisk **View logs** przenosi fokus na kartę Logs. Dodaj do zakładek adres URL
aplikacji z parametrem `?tab=logs` lub `?tab=metrics`. Wpisany tekst wyszukiwania nie trafia do adresu URL.
Zmiana panelu zatrzymuje odczyty w tle dla poprzedniego panelu.

## Zakres obszaru roboczego i stosu {#workspace-and-stack-scope}

Sekcja **Omnitron** wyświetla kontroler i jego lokalne procesy. **Projects** otwiera wykaz projektów. Wybierz projekt, aby pracować z jego stosami, aplikacjami i wdrożeniami. Strony takie jak **Logs** i **Topology** są dostępne w obu obszarach roboczych i prezentują odpowiednie zasoby.

Załóżmy na przykład, że zarówno projekt `reports`, jak i `billing` uruchamiają aplikację o nazwie `api` w stosie `dev`. Z widoku systemowego **Overview** otwórz wiersz `reports/dev/api`. Docelowy adres to `/projects/reports/apps/dev/api`. Nagłówek wskazuje projekt, a w pasku bocznym aktywna jest pozycja **Applications**. Przy dostępie do zasobów nadrzędny element ścieżki nawigacyjnej otwiera listę aplikacji. Udostępniony link, nowa karta i przeładowanie strony wskazują tę samą aplikację. Przycisk Wstecz w przeglądarce wraca do obszaru roboczego, z którego przyszedłeś.

Wybierz **All stacks**, aby zobaczyć pełny zestaw zasobów projektu. Wybierz konkretny stos, aby zawęzić listy — na przykład `/projects/reports/apps?stack=dev`. Szczegóły stosu mają własny adres, taki jak `/projects/reports/stacks/dev`. Wydanie należy do projektu, w którym zostało zbudowane, i może mieć obserwacje z kilku stosów. Wybór stosu zawęża te obserwacje i ustawia początkowy cel wdrożenia.

Znacznik obszaru roboczego zlicza stosy projektu. Stopka podsumowuje bieżący zakres. Na wąskich ekranach nagłówek wyświetla wyłącznie nazwę stosu. Otwórz selektor, aby przeczytać długą nazwę w całości.

## Spójne rozmieszczenie akcji {#consistent-action-placement}

Poziome kontrolki na kartach i w wierszach umieszczają usuwanie na początku, z dodatkowym
odstępem przed zwykłymi poleceniami. Stopki kart grupują te zwykłe polecenia
razem na końcu, a na wąskich ekranach grupy zawijają się do kolejnych wierszy. Kontrolki zawierające
wyłącznie ikonę przekazują informację o swojej akcji i zasobie technologiom asystującym.

Menu przepełnienia korzystają ze współdzielonego komponentu `RowActions`: najpierw zwykłe polecenia,
a na końcu, za separatorem, polecenia destrukcyjne. Nawigacja klawiaturą podąża za tą
kolejnością, a klawisz Escape wraca do elementu wyzwalającego. Okna potwierdzenia umieszczają przycisk Anuluj
przed wyraźnym potwierdzeniem operacji destrukcyjnej. Zmiana kolejności kontrolek nigdy nie usuwa
sprawdzania ról, ograniczeń własności, stanów wyłączenia ani kroków potwierdzania.

## Jednolity model obsługi klawiaturą {#one-keyboard-model}

Console wykorzystuje trzy poziomy fokusu: **Console → region obszaru roboczego → kontrolka**.
Widoczna obwódka fokusu oznacza aktywną kontrolkę; zaznaczenie plików jest niezależne od
kursora. Paleta poleceń używa tej samej autoryzowanej nawigacji co pasek boczny.
Polecenia klawiaturowe wywołują istniejące akcje i zachowują sprawdzanie uprawnień,
okna potwierdzenia oraz stany wyłączenia.

| Zakres | Klawisze | Akcja |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Wyszukaj dostępną stronę lub polecenie |
| Console | Ctrl/Cmd+/ | Otwórz przewodnik po skrótach klawiaturowych |
| Regiony | F6 / Shift+F6 | Przejdź do przodu / do tyłu między nawigacją, narzędziami, tabelami i obszarami roboczymi |
| Bieżący widok | `/`, R | Przenieś fokus na dostępne wyszukiwanie; odśwież bieżący widok |
| Kontrolki | Tab / Shift+Tab | Przechodź między kontrolkami; strzałki obsługują karty i menu |
| Tabele | Up/Down, Home/End, Page Up/Down | Przeglądaj wiersze; Enter otwiera, Spacja zaznacza, Escape wraca do widoku |
| Lista plików | Tab / Shift+Tab | Wejdź do panelu na jego liście plików; przełączaj A/B, także na wąskich ekranach |
| Pliki | Escape | Przełączaj się między listą plików a jej kontrolkami |
| Lista plików | Shift+Up/Down, Space, Ctrl/Cmd+A | Rozszerz zaznaczenie, przełącz plik, zaznacz załadowane wpisy |
| Pliki | Enter, Left/Right, Alt+Left/Right | Otwórz, katalog nadrzędny/wybrany, historia katalogów |
| Pliki | Ctrl/Cmd+L | Edytuj bieżącą ścieżkę |
| Pliki | F2, F4, F5, Delete | Zmień nazwę, otwórz/edytuj, skopiuj do drugiego panelu, przenieś do kosza |
| Logi | Home | Przejdź do najnowszych wyświetlonych logów |
| Topologia | 0, 1 | Dopasuj graf do ekranu, przywróć czytelną skalę |

Wejście do panelu plików za pomocą klawisza Tab z paska bocznego, klawisza F6 lub fokusu programowego ustawia fokus na
jego liście plików — tak samo jak wybranie wiersza wskaźnikiem. Kolejne naciśnięcie Tab przełącza między panelem A i B.
Klawisz Escape przenosi do narzędzi panelu, gdzie działa zwykła nawigacja za pomocą Tab; ponowne Escape
wraca na listę. Kliknięcie pola tekstowego lub selektora celowo zachowuje ich
natywne działanie. F6 przełącza między regionami obszaru roboczego z pominięciem zagnieżdżonych ścieżek nawigacyjnych.
Pozwala też opuścić pole wprowadzania SSH; w oknie dialogowym edytora przełącza cyklicznie karty, narzędzia
i dokument tego okna, nigdy kontrolki w tle. Pozostałe skróty i wprowadzanie tekstu pozostają przypisane do danej powierzchni;
Console nie przechwytuje wpisywanych poleceń, tekstu w trakcie komponowania ani obsłużonych zdarzeń klawiatury.
Okna dialogowe zawieszają polecenia w tle. Zachowany w pamięci, ukryty obszar roboczy Files lub SSH
nie może wykonywać skrótów dla innej strony.

Paleta poleceń korzysta z komponentu `CommandPalette` z pakietu Prism; wspólne zachowanie tabel i wyszukiwania
zapewniają komponenty Prism `TableViewport` oraz `SearchInput`. Nowe sekcje Console powinny używać
tych prymitywów oraz atrybutu `data-keyboard-region` dla istotnych regionów. Istniejące przyciski
wyszukiwania i odświeżania mogą udostępniać `data-console-command`; wyspecjalizowane obszary robocze
przypisują akcje kontekstowe za pomocą `useConsoleActions`, włączane wyłącznie wtedy, gdy są widoczne.
Unikaj dodawania kolejnego globalnego nasłuchu zdarzeń `keydown`. Współdziel funkcję zwrotną każdego polecenia
z odpowiadającą mu kontrolką wskaźnikową i ponownie weryfikuj uprawnienia na granicy RPC.

## Dowody zależności w topologii {#dependency-evidence-in-topology}

Topologia łączy zmierzony stan procesów i kontenerów ze skonfigurowanymi relacjami.
Metoda `OmnitronProject.getTopology` używa tych samych definicji aplikacji, mechanizmu
rozwiązywania infrastruktury, kolejności pierwszeństwa zmiennych środowiskowych oraz odwołań do magazynu sekretów stosu co kreator uruchomień.
Diagnostyka tylko do odczytu korzysta z przechwyconych metadanych rozruchowych i plików konfiguracyjnych;
nigdy nie importuje kodu rozruchowego aplikacji ani nie kompiluje ich źródeł. Metadane
są zachowywane podczas przekazywania między backendami. Gdy nie ma dostępnej przechwyconej deklaracji,
zależności plikowe i środowiskowe nadal są wyświetlane, a pokrycie oznaczane jest jako niekompletne.
Mechanizm wyodrębnia punkty końcowe baz danych, Redis, S3 i zadeklarowanych usług oraz relacje `dependsOn`.
Nie wymaga to osobnej konfiguracji grafu. Usługi współdzielone otrzymują połączenia od
każdego konsumenta; zewnętrzne punkty końcowe stanowią osobne węzły ze statusem **configured / unknown**,
dopóki nie pojawią się niezależne dowody z czasu wykonania.
Lokalny punkt końcowy loopback może zostać dopasowany do współdzielonego kontenera w innym projekcie na
tym samym demonie, gdy jego usługa i opublikowany port jednoznacznie wskazują jednego dostawcę.
Zdalne adresy loopback pozostają przypisane do swojego fizycznego węzła; niejednoznaczne dopasowania pozostają
skonfigurowanymi punktami końcowymi. Widok systemowy ogranicza ostrzeżenia o pokryciu specyficzne dla aplikacji do
aplikacji, które wyświetla, podczas gdy widoki projektów zachowują pełne pokrycie swoich stosów.

Wybierz węzeł i otwórz **Connections**, aby przejrzeć dostawców, konsumentów oraz
klucze konfiguracji ustanawiające każdą relację. Strzałki wskazują od konsumenta do
dostawcy; połączenia własnościowe mają etykietę **Provisioned for**. Przerywane linie zależności opisują
konfigurację, a nie zmierzony ruch sieciowy. Dane uwierzytelniające użytkownika, ścieżki URL, parametry zapytania, fragmenty po znaku hash
oraz poświadczenia nigdy nie trafiają do tej odpowiedzi topologii. Brakujące definicje lub
brak wsparcia po stronie backendu skutkują komunikatem o niekompletnych danych zamiast
pozornie kompletnego, pustego grafu.

Systemowy obszar roboczy łączy aplikacje i kontenery tego demona ze zdalnymi
obserwacjami stosów w obrębie różnych projektów; obszar roboczy projektu zawęża ten wykaz zasobów. Nie jest to śledzenie pakietów: arbitralne
połączenia tworzone wyłącznie wewnątrz kodu aplikacji nie są wywodzone, a bieżąca
konfiguracja może odbiegać od stanu procesu, który nie został jeszcze uruchomiony ponownie. Zielony
status kontenera potwierdza jego raportowaną kondycję, a nie połączenie każdego konsumenta z tym kontenerem.

CLI zwraca te same dowody:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Pasy konsumentów i dostawców zostawiają miejsce na połączenia, a na wąskich ekranach układają się w jedną kolumnę.
Wybranie węzła wyróżnia jego połączenia; inspektor udostępnia również
reprezentację tekstową. Płaszczyzna sterowania pojawia się raz jako systemowy obszar roboczy,
a nie jako pusty projekt aplikacji. Tożsamość pakietu odróżnia ją od aplikacji
użytkownika, która przypadkowo nosi nazwę `omnitron`.

## Stos technologiczny {#tech-stack}

| Warstwa | Wybór |
| ----- | ------ |
| Framework | React 19 |
| Budowanie | Vite 8 z `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| Komponenty UI | `@mui/material` (Emotion) oraz wybrane komponenty z `@omnitron-dev/prism` |
| Klient RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) przez HTTP + WebSocket |
| Wykresy | Prism `Chart` / `useChart` (leniwie ładowany ApexCharts) |
| Grafy | `@xyflow/react` v13 (topologia, grafy zależności) |
| Stan | Magazyny `zustand` w `src/stores/` |
| Dzielenie kodu | `React.lazy()` dla każdej strony; xterm ładowany z SSH; komponenty Prism używają jawnych podścieżek |

## Struktura plików {#filesystem-layout}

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
  - `components/` — współdzielone bloki interfejsu użytkownika
  - `hooks/` — własne hooki Reacta
  - `netron/` — klient Netron i typowane powiązania usług demona
  - `auth/` — sesja, efektywne uprawnienia i dostęp do stron
  - `stores/` — magazyny stanu zustand
  - `assets/` — ikony
  - `utils/`
  - `stubs/` — zaślepki fs/path dla wbudowanych modułów Node wciąganych przez Prism
:::

## Mapa tras {#route-map}

Pasek boczny i paleta poleceń wykorzystują te same miejsca docelowe, uprawnienia oraz pięć grup zadań (**Workspace**, **Delivery**, **Observability**, **Infrastructure** i **Administration**). Nagłówek udostępnia opisany przycisk wywołania **Commands** (`Ctrl/Cmd+K`) oraz menu **Account** wyświetlające nazwę użytkownika i rolę, jawny wybór motywu (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts** oraz **Sign out**. Demon weryfikuje każdy odczyt i każdą akcję w momencie wywołania przez Console. Po zalogowaniu zasób można otworzyć po jego przestrzeni roboczej i nazwie publicznej. Nieprawidłowe lub nieautoryzowane adresy wyświetlają komunikat o niedostępności z bezpośrednim linkiem do pierwszej dostępnej strony startowej, bez ponawiania odrzuconych zapytań; zapisane zakładki przed przejściem sprawdzają uprawnienia oraz istnienie stosów.

| Miejsce | Sekcje | Przykładowe adresy URL |
| --- | --- | --- |
| System | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, Settings i Owner recovery | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projekt | Applications i Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Oba | Overview, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers i Dashboard Builder | `/` i `/projects/reports`, `/flows` i `/projects/reports/flows`, `/metrics` i `/projects/reports/metrics?stack=dev` |

Lokalna aplikacja projektu otwiera się w sekcji **Applications** swojego projektu. Zdalne wdrożenie otwiera stos, który je raportuje. Samodzielny proces należy do kontrolera i można go sprawdzić z poziomu systemowego widoku **Overview**. Uprawnienie konta do inspekcji procesu oraz uprawnienie do jego uruchamiania lub zatrzymywania są sprawdzane oddzielnie.

## Strona po stronie {#page-by-page}

### Przegląd {#dashboard}

Wybierz projekt i stos, aby zobaczyć jego aplikacje, w tym te obserwowane na węźle zdalnym. W systemowej przestrzeni roboczej inwentarz obejmuje procesy tego demona, pogrupowane według przypisanych projektów w zwijanych wierszach **By project** (pokazujących liczbę problemów i sumę działających instancji w każdym projekcie, z osobną grupą **Unassigned processes**) oraz przełącznik **List** do bezpośredniego porównywania wszystkich aplikacji pod kątem zużycia zasobów. Powrót ze strony szczegółów aplikacji przywraca przestrzeń roboczą, wiersz, wyszukiwanie/filtry, tryb widoku oraz zwinięte grupy.
Podsumowanie zlicza działające aplikacje i uruchomione stosy oraz sumuje użycie CPU i pamięci rezydentnej raportowane dla wybranego zakresu.

Kolumny **Process** i **Health** należy analizować razem. Aplikacja może być aktywna, mimo że jej sonda kondycji zwraca błąd. Stan **Health unknown** oznacza, że kontroler nie ma obserwacji. Potwierdzone awarie i aplikacje w stanie degradacji pojawiają się jako pierwsze. Użyj pola wyszukiwania aplikacji (**Filter applications**, klawisz Escape czyści je przy zachowaniu fokusu) razem z filtrem **Needs attention**, aby zawęzić tabelę. Zatrzymane aplikacje ukrywają zastępcze zerowe wartości CPU, pamięci, czasu działania i liczby restartów; sekcja **Resource distribution** obejmuje wyłącznie działające aplikacje. Jeśli adres URL wskazuje stos, który nie istnieje już w projekcie, widok Overview wyświetla ostrzeżenie z przyciskiem **View all stacks**. Sekcja **Metrics** jest również podlinkowana bezpośrednio z systemowej przestrzeni roboczej. Przy odpowiednich uprawnieniach kliknięcie nazwy lokalnej otwiera tę aplikację, a nazwy zdalnej — stos, który ją zaraportował.

Rozwiń sekcję **Resource distribution**, aby porównać sześć najwyższych odczytów CPU lub pamięci w wybranym zakresie. Od wersji Console 0.4.13 tytuł i strzałka współdzielą jeden przełącznik. Użytkownicy klawiatury mogą przejść do niego klawiszem Tab i przełączać za pomocą Enter lub spacji. Skala dopasowuje się do najwyższego odczytu. Zużycie CPU może przekraczać 100%, gdy wykorzystywanych jest kilka rdzeni. Nieudane odświeżenie wskazuje źródło błędu i zachowuje ostatnie dostępne odczyty. Przed pierwszym pomyślnym odczytem inwentarza Console wyświetla błąd i udostępnia przycisk **Retry**. Okresowe odpytywanie wstrzymuje się w ukrytej karcie przeglądarki.

### Lista i szczegóły aplikacji {#apps-list--detail}

Otwórz sekcję **Applications** w projekcie. Każdy wiersz identyfikuje jedno wdrożenie oraz jego stos, stan procesu, obserwowaną kondycję, liczbę instancji, PID, czas działania, zużycie CPU i pamięć. Możesz wyszukiwać po nazwie aplikacji lub stosu albo filtrować po stanie procesu. Wyczyszczenie tych filtrów przywraca pełny inwentarz w ramach wybranego stosu.

Dla aplikacji lokalnej zakładka **Overview** wyświetla pomiary procesu, zadeklarowane pule procesów, stan budowania w trybie watch (**Watch off**, **Watch unconfirmed**, próbę budowania względem zaakceptowanej generacji oraz komunikat **Last failed update seen here** po przywróceniu działania) i testy kondycji. Zakładka **Logs** prezentuje wpisy logów wraz z filtrami poziomów, otwierając się bezpośrednio dla wybranego środowiska uruchomieniowego i zachowując poprzednie filtry listy po powrocie. Zakładka **Metrics** wczytuje historię po otwarciu. Operatorzy z odpowiednimi uprawnieniami mogą uruchomić zatrzymaną aplikację, zrestartować lub zatrzymać działającą albo odświeżyć obserwacje. Wspólne zabezpieczenie przed oczekującymi poleceniami w obrębie karty obejmuje widoki **Applications**, szczegóły aplikacji i **Topology** (utrzymując blokadę operacji w toku dla danego uchwytu, aby równoczesne kliknięcia na jednym procesie nie duplikowały poleceń, oraz wymagając nowej generacji uruchomienia — a nie samej zmiany PID — do potwierdzenia akcji **Restart**); błędy pozostają przypisane do danego projektu, stosu i uchwytu. Jeśli polecenie przekroczy limit czasu lub utraci potwierdzenie RPC, Console zaleca sprawdzenie procesu przed ponowieniem próby i odświeża inwentarz zamiast zgłaszać niepowodzenie jako pewnik. Zdalne akcje cyklu życia należą do stosu docelowego.

### Stosy {#stacks}

Widok **Stacks** wyświetla karty dla bieżącego zakresu, obejmujące stan środowiska uruchomieniowego, liczbę działających i skonfigurowanych aplikacji oraz liczbę węzłów.

Otwórz stos, aby zbadać jego środowisko uruchomieniowe. Podsumowanie pokazuje gotowość, pokrycie (w tym `X/Y nodes observed`, gdy inwentarz aplikacji jest częściowy), stan replikacji (oznaczając `Check replication on N node(s)`, gdy węzeł zgłasza problem o podwyższonej istotności lub ostatni błąd nawet przy aktualnej kolejce) oraz wszelkie zaobserwowane awarie lub problemy z zachowaniem stanu (`Not ready`). Zakładka **Runtime** zawiera listę aplikacji i infrastruktury wraz z przełącznikiem **Process details**, który utrzymuje kolumny PID, czasu działania i pojedynczych instancji zwinięte do momentu żądania. Zakładka **Releases & history** ładuje dowody uruchomienia i zapisane wyniki leniwie po otwarciu oraz odpytuje stan wydania tylko wtedy, gdy jest ono aktywne. Zakładka **Configuration** pokazuje deklarację oraz politykę infrastruktury. Dla operatora z uprawnieniami do zmian zakładka ta nosi nazwę **Configuration & actions**. Uruchamianie, wdrażanie i zatrzymywanie korzystają ze standardowych ścieżek przeglądu i autoryzacji.

Stos z potwierdzonym, podpisanym zatrzymaniem udostępnia operatorom akcję **Resume installed apps**. Strona szczegółów prezentuje pokwitowanie każdego celu, potwierdzone aplikacje oraz przyczynę niepowodzenia. Po częściowym odzyskaniu lub w przypadku starszego pokwitowania przycisk **Review new stop…** otwiera inwentarz w celu wykonania nowego przeglądu. Zobacz [Wznawianie zainstalowanych aplikacji](./projects.md#resume-installed-applications).

Akcja **Diagnose**, dostępna na karcie stosu lub jego stronie szczegółów, otwiera raport gotowości na żądanie. Jest ona niezależna od akcji Start: nigdy nie aprowizuje usług, nie uruchamia aplikacji, nie wykonuje poleceń kontroli kondycji kontenerów ani nie aplikuje migracji. Wskaźnik postępu pojawia się natychmiast; wyniki zawierają czas obserwacji, szczegółowe przyczyny oraz kolejne kroki. Filtr **Needs attention** ukrywa zweryfikowane kontrole. Nieudane odświeżenie zachowuje poprzedni raport i oznacza go jako nieaktualny.

Raport rozróżnia stany **Verified**, **Planned change**, **Blocked** i **Not verified**. Brakujący kontener PostgreSQL może oznaczać planowane utworzenie; nazwa należąca do innego stosu lub zajęty port stanowi blokadę. Brakujące obrazy wymagają pobrania; brakujące nazwane wolumeny zostaną uruchomione jako puste. Brakujące montowania typu bind blokują uruchomienie zamiast być traktowane jako nadający się do użycia pusty katalog konfiguracyjny.

Diagnostyka tylko do odczytu wykorzystuje zapisane deklaracje rozruchowe oraz bieżącą statyczną konfigurację aplikacji. Brakujące lub zmienione deklaracje pozostają niezweryfikowane. Administratorzy mogą użyć opcji **Refresh declarations…**, która jawnie importuje zaufany kod projektu w izolowanych procesach, a następnie powtórzyć diagnostykę. Jest to uprawnienie niezależne od samego podglądu raportu.

Pierwsza implementacja weryfikuje lokalne wymagania wstępne Dockera. W przypadku stosów zdalnych sprawdza konfigurację i rozmieszczenie, ale jawnie pozostawia wymagania na hoście docelowym jako niezweryfikowane; nigdy nie traktuje lokalnego Dockera stacji roboczej jako dowodu dla węzła zdalnego. Aby uzyskać uzupełniające dowody RPC i usług hosta, użyj diagnostyki węzłów oraz polecenia `omnitron infra inspect project/stack`. Poświadczenia bazy danych, schemat, migracje oraz pomyślne uruchomienie aplikacji pozostają poza zakresem tego sprawdzenia.

Proporcje stosów i aplikacji oznaczają odpowiednio **uruchomione / skonfigurowane** oraz **aktywne / skonfigurowane wdrożenia**. Projekt z jednym działającym stosem zdalnym i jednym zatrzymanym stosem lokalnym wyświetla `1/2 stacks`, a sześć aplikacji zadeklarowanych w obu stosach wyświetla `6/12 apps`. Wybranie wyłącznie stosu lokalnego daje `0/1` oraz `0/6`. Stopka i panel główny odczytują stosy oraz aplikacje z tej samej odpowiedzi inwentarza; opóźnione odpowiedzi nie mogą nadpisać liczników innej przestrzeni roboczej. Nieudane obserwacje zachowują swoje wartości ze znacznikiem nieaktualności. Menu przestrzeni roboczej pokazuje łączną liczbę skonfigurowanych stosów dla nieaktywnych projektów zamiast prezentować niezaobserwowany stan jako bieżący.

Karta wydania lokalnego stosu oznacza swój trwały wybór jako **Release for next start**. Otwórz **Deploy release…**, aby sprawdzić wydanie. **Prepare release** weryfikuje jego pliki przed oknem serwisowym. Jeśli deklaracje kandydata są niekompletne lub nieaktualne, administrator może wybrać **Update declarations…** dla danego wydania i stosu. Okno dialogowe ponownie sprawdza dopuszczenie po przechwyceniu deklaracji. **Inspect stack** otwiera obiekt docelowy, gdy jego bieżące procesy muszą zostać zatrzymane.
Po potwierdzonym zatrzymaniu przycisk **Deploy** uruchamia wybrany kod. Aby zapobiec zduplikowanym uruchomieniom lub przypadkowym ponowieniom podczas trwania startu, okno dialogowe wdrażania wydania łączy synchroniczną referencję wysłania ze znacznikiem `sessionStorage` na kartę i operatora (`omnitron.submitted.*`) oraz wyświetla na żywo stoper czasu trwania (`role="timer"` z `aria-live="off"`, ogłaszający niepewne etapy przez `aria-valuetext`). Gdy uruchomienie zwróci `outcome.state === 'unconfirmed'`, okno dialogowe zapisuje obiekt `DeploymentObservation` powiązany z 64-znakowym szesnastkowym `review.digest`, `nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId` oraz `manifestSha256`, odpytuje stan stosu co 5 sekund i udostępnia akcję **Check launch status** do weryfikacji działającego stosu bez ponownego wysyłania żądania startu. Commity sondy odzyskiwania po zapisie akceptują pełne identyfikatory Git OID zapisane małymi literami (40-znakowy SHA-1 lub 64-znakowy SHA-256), a zarówno nagłówkowy **Stack filter**, jak i pola odzyskiwania używają wysokości i odstępów skalowanych w jednostkach `rem`, dzięki czemu etykiety nie ulegają przycięciu przy powiększeniu tekstu w przeglądarce do 200%. Opcja **Use working tree…** pojawia się w zatrzymanych stosach lokalnych, które dopuszczają uruchamianie ze źródeł. Pozwala uruchomić stos ze wskazanego dla niego katalogu i zmienia ten wybór dla kolejnych restartów.

W widoku **Review stop…** włącz opcję **Keep infrastructure**, aby zatrzymać wyłącznie aplikacje. Przycisk potwierdzenia zmienia się na **Stop applications**, a inwentarz oznacza zachowane zasoby etykietą **Containers kept**. Gdy opcja jest wyłączona, **Stop stack** usuwa wymienione pozycje **Containers to remove** po zakończeniu pracy aplikacji. Przełączenie trybu odrzuca poprzedni przegląd i pobiera nowy skrót; potwierdzenie pozostaje wyłączone, dopóki zastępczy przegląd się ładuje, jest niekompletny lub nie jest obsługiwany przez kontroler. Użytkownik z rolą obserwatora może podejrzeć ten sam inwentarz, ale nie może wykonać żadnego z zatrzymań. Zachowane kontenery pozostają widoczne w diagnostyce środowiska uruchomieniowego nawet wtedy, gdy stan aplikacji to **Stopped**. Żaden z trybów nie czyści wybranego wydania i oba wyłączają automatyczne wznawianie aplikacji do czasu jawnego uruchomienia.

Wybrany identyfikator oznacza intencję uruchomienia. Bieżąca kondycja aplikacji oraz wszelkie dowody wydania od właściciela opisują faktyczne wykonanie. Sam rekord transferu ani sam wybrany identyfikator nie przesądzają o tym, że każdy uruchomiony proces załadował dane wydanie. Zobacz [Przypinanie lokalnego stosu](./releases.md#pin-a-local-stack), aby poznać granice działania CLI i odzyskiwania danych.

### Logi {#logs}

Globalna przeglądarka obejmuje lokalne i replikowane logi aplikacji. Wybierz jeden
konkretny uchwyt aplikacji oraz — opcjonalnie — zarejestrowany węzeł zdalny.
Domyślnie wyświetlane są logi demona; wybranie opcji **Wszystkie aplikacje**
usuwa ten filtr aplikacji.

Ścieżka **Węzły → Diagnostyka → Działające na tym węźle → Logi** przekazuje
zarówno aplikację, jak i węzeł z rejestru do adresu `/logs?app=…&node=…`. Działa
to również w przypadku aplikacji, których projekt produkcyjny nie jest
zarejestrowany na maszynie lokalnej. Ta sama diagnostyka pokazuje werdykt
dotyczący kondycji każdej aplikacji oraz poszczególne testy kontrolne
niezależnie od statusu procesu: proces działający w trybie online nadal może
mieć nieprawidłowo działającą kolejkę poczty.

Diagnostyka raportuje warstwę transportową RPC, uwierzytelnianie, aktualność sygnału heartbeat oraz czasy ponawiania oddzielnie od zaległości replikacji i potwierdzeń. Błędy odczytu zachowują swoją przyczynę, zamiast wyglądać jak pusta kolejka lub niesprawdzony węzeł. Naprawy historyczne prezentują osobne liczniki wpisów zweryfikowanych i przywróconych; nieczytelny dziennik uzgadniania pozostaje oznaczony jako ostrzeżenie. Tę samą interpretację zapewnia polecenie `omnitron node check <id>`; zobacz [diagnostykę operacyjną](./diagnostics.md#rpc-connection-and-replication).

Diagnostyka oddziela kanał replikacji od opcjonalnego przekaźnika telemetrii.
Każdy zaktualizowany węzeł udostępnia swoją obserwację przekaźnika: kontroler
może raportować lokalny agregator bazy danych; węzeł roboczy jawnie raportuje
stan **nie dotyczy** i wskazuje na trwałą replikację. Brakujący punkt końcowy
na starszym backendzie pozostaje oznaczony jako **niedostępny**, podobnie jak
błędy uwierzytelniania i łączności. CLI oraz Console interpretują ten sam
kontrakt; brak danych nigdy nie jest przekształcany w zmyślony odczyt o pełnej
sprawności lub zerowych stratach.

Tryb na żywo odpytuje `OmnitronLogs.streamLogs`; zakresy czasu oraz starsze
strony korzystają z `queryLogs`. Oba mechanizmy stosują te same filtry węzła,
aplikacji, poziomu i etykiet. Stronicowanie historii zamraża obie granice
`from` i `to` oraz ponownie odczytuje wiersz graniczny na każdej stronie; jeśli
historia przesunie się pod kursorem, Console wyświetla monit o odświeżenie
zamiast pomijać lub duplikować wpisy. Wyczyszczenie filtrów zachowuje wybrane
parametry URL projektu i stosu. Pola wyszukiwania aplikacji, węzła i treści
komunikatu pozostają widoczne. Sekcja **Filtry** rozwija etykiety, poziomy,
zakresy czasu oraz polecenie CLI gotowe do skopiowania; jej licznik pokazuje
aktywne grupy filtrów zaawansowanych nawet po zwinięciu panelu. Zwinięcie tego
panelu nie resetuje zapytania. Na wąskich ekranach komunikaty zajmują osobną
linię i rozwijają się po naciśnięciu klawisza Enter, spacji lub kliknięciu,
włącznie z wpisami pozbawionymi ustrukturyzowanych metadanych. Kolory tekstu
i poziomów ważności dopasowują się do aktywnego motywu jasnego lub ciemnego.
Wyszukiwanie dopasowuje dosłowny tekst komunikatu w zapisanych rekordach. Filtr poziomu dopasowuje każdy wybrany poziom dokładnie — zarówno w widoku na żywo, jak i historycznym. Wybierz `unknown`, aby znaleźć komunikaty, których źródło nie dostarczyło rozpoznawalnego poziomu ważności. Aby uzyskać ten sam wybór na zdalnym węźle, użyj `omnitron logs <app> --node <node> --level unknown`. Filtr CLI oparty na rankingu, taki jak `--level warn`, obejmuje również wyższe poziomy ważności. Rozwiń wiersz, aby sprawdzić jego węzeł źródłowy, ustrukturyzowane metadane oraz — gdy obecny jest identyfikator `traceId` — przejść bezpośrednio do odpowiedniego śladu rozproszonego w sekcji **Ślady** bez utraty filtrów logów.

Przycisk kopiowania udostępnia polecenie `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
dla wybranego zakresu aplikacji i węzła. Filtry wyszukiwania, poziomu i czasu
nie są uwzględniane w tym bazowym poleceniu; flaga `--grep` w CLI przyjmuje
wyrażenie regularne. Użyj opcji **Wyczyść filtry**, aby usunąć aktywne filtry
logów bez utraty wybranego obszaru roboczego.

Administratorzy, których rola obejmuje uprawnienia `OmnitronTelemetry.previewReset`
i `OmnitronTelemetry.resetHistory`, widzą w sekcji **Logi** także przycisk
**Resetuj historię**. Potwierdzenie wykorzystuje komponent `ReviewDialog`
biblioteki Prism z wpisywaną ręcznie frazą potwierdzającą (`RESET LOGS` lub
`RESET BOTH`) i udostępnia opcję **Sprawdź wpis audytu** na wypadek utraty
odpowiedzi potwierdzającej, co odpowiada działaniu [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metryki {#metrics}

Sekcja **Metryki** wykorzystuje wykresy Prism dla zużycia CPU oraz pamięci
rezydentnej w oknach 5-minutowym, 15-minutowym i 1-godzinnym. Przedziały
agregacji to odpowiednio średnie 10-sekundowe, 30-sekundowe oraz 1-minutowe.
Etykiety czasu używają lokalnej strefy czasowej przeglądarki, a wartości
w bajtach wyrażane są w jednostkach binarnych (KiB, MiB, GiB). Zużycie CPU nie
jest ograniczane do 100%.

W systemowym obszarze roboczym karty podsumowują procesy kontrolera. W projekcie zliczają aplikacje z jego wybranych stosów, korzystając z tego samego wykazu co sekcja **Aplikacje**. Dane historyczne zachowują tożsamość metryki, aplikacji oraz węzła raportującego. Aliasy zdalnych stosów są rozwiązywane na podstawie wdrożeń stosów i rejestru węzłów; zbieżna nazwa aplikacji na innej maszynie nie jest uwzględniana. Domyślnie prezentowane są sumy dla całych aplikacji; linie procesów potomnych włącza się opcjonalnie i nie wolno ich doliczać do sum procesu nadrzędnego.

- Wybierz etykietę serii wskaźnikiem lub klawiaturą, aby ją ukryć albo pokazać i bezpośrednio porównywać oznaczone źródła CPU oraz pamięci (w tym dostępne, kompaktowe odczyty na ekranach mobilnych).
- Przycisk **Dane** otwiera przewijaną z klawiatury tabelę z najnowszą wartością,
  średnią, wartością szczytową, liczbą próbek oraz czasem ostatniej próbki.
  Średnia i wartość szczytowa dotyczą zwróconych przedziałów agregacji, a nie
  surowych ekstremów na poziomie pojedynczych zdarzeń.
- Brakujące przedziały przerywają linię wykresu. Puste okno czasowe i nieudane
  zapytanie mają różne stany; nieudane odświeżenia zachowują poprzedni wykres
  wraz z widocznym ostrzeżeniem. Diagnostyka magazynu oddziela również celowe
  dławienie archiwum pod presją miejsca na dysku (`sampledOut`, wyświetlane
  w szczegółach statusu bez ostrzeżenia) od utraty danych z powodu przepełnienia
  bufora (`droppedSamples`).
- Przełącznik **Na żywo** steruje odpytywaniem co 10 sekund. Ręczne odświeżenie
  pozostaje dostępne. Zmiana zakresu lub okna czasowego jednorazowo wczytuje
  nowy wybór nawet wtedy, gdy tryb Na żywo jest wstrzymany.
- Przyjmowanie logów obejmuje jawnie całego demona. Opcjonalny panel
  **Magazyn logów** pokazuje skumulowane liczniki dla wszystkich projektów,
  niezależnie od wybranego okna czasowego. Skanowanie magazynu uruchamia się
  automatycznie wyłącznie wtedy, gdy panel jest rozwinięty, nie częściej niż
  raz na minutę.
- Administratorzy posiadający uprawnienia `OmnitronTelemetry.previewReset`
  i `OmnitronTelemetry.resetHistory` mogą otworzyć okno **Resetuj historię**
  z poziomu sekcji **Metryki**, aby podejrzeć i obciąć historię metryk
  kontrolera (`RESET METRICS` lub `RESET BOTH` w `ReviewDialog`), z opcją
  **Sprawdź wpis audytu** dostępną w przypadku nieznanej odpowiedzi.

Użyj [Kreatora dashboardów](#dashboard-builder) w dowolnym obszarze roboczym,
aby komponować panele. Sekcje **Metryki** i **Kreator dashboardów** współdzielą
jeden mechanizm odczytu historii, dzięki czemu zmiana zakresu czasu nie powoduje
ponownego pobierania wykazu procesów, liczników logów ani statusu magazynu.

### Topologia {#topology}

Akcja **Obszar roboczy** otwiera [edytor docelowej topologii](./topology.md):
wersjonowane szkice, walidację rozmieszczenia, panel **Pojemność replik**
(z przyciskiem **Dodaj repliki do szkicu**, gdy zadeklarowano `capacity` stosu),
dowody połączeń oraz recenzowaną akceptację. Zaakceptowane konfiguracje docelowe
są oddzielone od konfiguracji wdrożenia i restartu; edytor nie wykonuje migracji
w środowisku uruchomieniowym.

Widok `/topology` to diagram wdrożenia zbudowany na podstawie `OmnitronProject.listStacks`,
`OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`,
`OmnitronDaemon.list` / `status` oraz `OmnitronInfra.listContainers`. Pokazuje on
maszyny, aplikacje, udostępnione usługi oraz bramę wybranego stosu. Krawędzie
reprezentują zadeklarowaną własność lub zależności usług, a nie zaobserwowany
ruch sieciowy. Niepełny odczyt jest jawnie oznaczany.

Graf otwiera się w czytelnej skali (100%, jeśli mieści się jedna karta), zamiast
zmniejszać wszystkie wdrożenia do rozmiaru okna. Kompaktowe karty Prism
prezentują nazwę, stan i kluczowe odczyty; listy procesów, identyfikatory obrazów
oraz pełna konfiguracja pozostają w inspektorze. Grafy zależności wykorzystują
tory konsumentów i dostawców z wyraźnym korytarzem trasowania; na wąskich
ekranach układają się w jedną kolumnę. Grafy pozbawione dowodów zależności
używają zwartej siatki. Inspektor połączeń wyjaśnia podstawę każdego powiązania.

Pasek narzędzi zapewnia wyszukiwanie węzłów, widoki grafu i listy, powiększenie,
blokadę rozmieszczenia, tryb pełnoekranowy oraz odświeżanie. Przycisk
**Dopasuj graf** pokazuje wszystkie węzły. Kliknij wartość procentową, aby wrócić
do czytelnej skali. Przeciągaj płótno, aby przesuwać widok, uszczypnij ekran lub
przytrzymaj Ctrl/Command podczas przewijania, aby zmienić powiększenie. Gdy
płótno ma fokus, klawisze strzałek przesuwają widok, `+` i `-` zmieniają
powiększenie, `0` dopasowuje graf, a `1` przywraca czytelną skalę. Minimapa ma
margines wokół okna widoku i pojawia się wtedy, gdy płótno ma wystarczająco
miejsca — również przy otwartym inspektorze.

Przeciągnij kartę, aby zmienić jej położenie. Karta z fokusem przesuwa się za
pomocą klawiszy strzałek. Przytrzymaj Shift, aby przesunąć ją dalej. Opcja
**Zablokuj pozycje węzłów** zapobiega przypadkowemu przesunięciu. Rozmieszczenie
jest zapamiętywane między odpytaniami i przeładowaniami strony w tej przeglądarce
dla wybranego projektu i stosu. Przycisk **Rozmieść węzły** usuwa te zapisane
pozycje i przywraca responsywny układ. Wyszukanie lub wybranie węzła sprowadza go
do widoku w czytelnej skali. Przesunięcie karty zmienia wyłącznie jej położenie
na mapie.

Zadeklarowane powiązania korzystają z odrębnych portów i omijają karty znajdujące
się po drodze. Współdzielone zależności biegną osobnymi torami. Połączenia
między kartami w tej samej kolumnie wykorzystują wolną przestrzeń obok nich. Na
szerokich płótnach grupy wdrożeń są umieszczane obok siebie. Wąskie ekrany
prezentują jedną kolumnę. Wybierz węzeł, aby podświetlić jego bezpośrednie
powiązania, lub wybierz **Wyróżnij połączenia**, aby je odizolować. Otwórz
zakładkę **Połączenia**, aby sprawdzić zarejestrowane dowody. Jeśli jakaś karta
zasłania trasę, jej relacja nadal pozostaje dostępna na tej liście.

Wybranie węzła otwiera inspektor obok grafu w szerokich oknach oraz panel
modalny na wąskich ekranach. Zakładki Prism udostępniają dostępne widoki:
podsumowanie, połączenia, konfigurację, metryki i logi. Historia CPU i pamięci
dla lokalnych aplikacji pochodzi z usługi metryk, a nie z próbek generowanych
w momencie otwarcia panelu. Odczyty aktualizują się wraz z odpytywaniem; zmiana
zakresu czyści poprzedni wybór. Nieznana pojemność hosta nie jest renderowana
jako wskaźnik. Lokalne kontrolki cyklu życia podlegają uprawnieniom w Console;
aplikacjami zdalnymi nadal zarządza się za pośrednictwem stosu będącego ich
właścicielem.

### Kontenery {#containers}

Widok `/containers` w obszarze roboczym Omnitron pokazuje zasoby Docker tego
kontrolera, w tym kontenery płaszczyzny sterowania oraz kontenery nieprzypisane.
W widoku projektu opcja **Wszystkie stosy** prezentuje lokalne kontenery należące
do tego projektu oraz odnośniki do jego zdalnych stosów. Wybranie lokalnego stosu
ogranicza tabelę do przypisanych mu, zarejestrowanych etykiet własności. Licznik
**Łącznie lokalnie** zlicza wiersze w tym zakresie.

Wybranie stosu zdalnego lub klastrowego pokazuje infrastrukturę w trybie tylko do
odczytu pogrupowaną według węzłów, z takimi samymi obserwacjami jak na stronie
szczegółów stosu. Każdy dostępny wiersz prezentuje usługę i kontener wraz ze
zgłoszonymi portami, cyklem życia, kondycją i konfiguracją. Węzeł może zgłosić
pusty wykaz zasobów. Niedostępny wykaz pokazuje zakres pokrycia oraz wszelkie
zgłoszone przyczyny. Rozwiń sekcję **Skonfigurowane usługi**, aby sprawdzić
deklaracje, których stan uruchomieniowy nie został jeszcze zaobserwowany.

Bezpośrednie wejście ładuje brakujące lokalizacje stosów za pośrednictwem
współdzielonego magazynu projektów. Nieznane lokalizacje pokazują stan
ładowania; nieudane odczyty wyjaśniają przyczynę błędu i oferują przycisk
ponowienia próby. Strona nigdy nie traktuje niedostępnych metadanych stosu jako
dowodu na brak zdalnych stosów. Pasek statusu odpowiada za ciągłe odświeżanie,
a współbieżni odbiorcy współdzielą jedno żądanie.

Wykaz prezentuje zaobserwowany status, obraz, kondycję, opublikowane porty oraz
zakres. Stan **Brak danych** nie potwierdza prawidłowej kondycji, a stan
**Niegotowy** analizuje najnowszą natywną sondę kontenera (`probeIssue`)
niezależnie od zagregowanej kondycji Dockera. Otwórz opcję **Sprawdź miejsce**,
aby przejrzeć zapasy miejsca na wolumenach hosta, limity zapisu MinIO
(z zabezpieczeniami przed wygasłymi migawkami, aby nie dało się ponownie użyć
nieaktualnych szacunków) oraz aktywne lub wstrzymane rezerwacje wsadowe
magazynu. Logi można podejrzeć bezpośrednio z poziomu wiersza. Uruchamianie,
zatrzymywanie, usuwanie oraz wczytywanie logów wiążą każdą mutację z dokładnym
identyfikatorem Docker ID sprawdzanego kontenera (`expectedContainerId`),
pokazują postęp na danym kontenerze, uzgadniają niepotwierdzone odpowiedzi
między odświeżeniami i blokują równoczesne duplikaty akcji, dzięki czemu
opóźnione kliknięcie nie może zadziałać na odtworzonym na nowo kontenerze. Po
żądaniu zmiany cyklu życia Console odświeża zaobserwowany wykaz przed włączeniem
kolejnej akcji. Przekroczenie limitu czasu lub rozłączenie RPC oznacza, że
potwierdzenie jest niedostępne: operacja mogła już się zakończyć. Console
sygnalizuje tę niepewność i nigdy nie ponawia mutacji automatycznie. Jeśli
odświeżenie również się nie powiedzie, tabela zachowuje ostatni wykaz wraz
z osobnym błędem odczytu; przed ponowieniem próby należy sprawdzić bieżący stan.
Pozostałe błędy zachowują zgłoszoną przyczynę. Akcje cyklu życia nadal podlegają
rolom i własności. Wskaźnik **Tylko do odczytu** wyjaśnia ograniczenia klastra
lub platformy; ustaw na nim fokus, aby poznać przyczynę.

### Wdrożenia {#deployments}

Otwórz sekcję **Wdrożenia** w przestrzeni roboczej systemu, aby zobaczyć transfery i zapisane uruchomienia we wszystkich projektach. Wybierz projekt lub stos, aby ograniczyć widok tabeli. Zapisany stos o znanym właścicielu odsyła bezpośrednio do stosu danego projektu. Otwórz **Stosy**, aby sprawdzić jego bieżący stan, **Wydania**, aby wybrać kompilację, lub **Audyt**, aby przejrzeć pełną historię zdarzeń.

Domyślna tabela prezentuje ostatnie odnotowane uruchomienie każdego stosu wraz z jego źródłem, aktorem oraz wydaniem, jeśli zostały zapisane. Nie stanowi to dowodu na to, co działa w tej chwili. Osobna tabela starszych aplikacji zachowuje wcześniejsze wpisy, w których żądane etykiety wersji i statusy powodzenia nie potwierdzały wdrożenia artefaktu. Dawna ścieżka modyfikacji jest wyłączona zarówno w RPC, jak i w Console; do wdrażania oraz powrotu do poprzedniego wydania służy przepływ pracy oparty na wydaniach i stosach.

Obserwacje transferów podążają za wybranym projektem i stosem, uwzględniając zaimportowane konfiguracje. Każdy wiersz przedstawia węzeł, aplikację, ostatnią fazę oraz komunikat diagnostyczny. Widok **Szczegóły transferu** udostępnia identyfikator operacji, czas obserwacji oraz ewentualny identyfikator wydania. Nieaktualna lub przerwana obserwacja wskazuje, że status ukończenia jest nieznany. Starsze kontrolery mogą zwracać obserwacje nieprzypisane, które mają osobną rozwijaną listę. Strona pobiera wyłącznie widoki, do których bieżący użytkownik ma uprawnienia. CLI udostępnia te same obserwacje za pomocą polecenia `omnitron stack progress`.

### Alerty {#alerts}

Otwórz **Alerty** w nawigacji globalnej, aby przeglądać alerty ze wszystkich przestrzeni roboczych. Gdy pasek stanu wyświetla liczbę aktywnych alertów, kliknij ją, aby przejść bezpośrednio do sekcji **Aktywne alerty** pod adresem `/alerts#firing`. Działa to również z poziomu przestrzeni roboczej projektu. Odnośnik na pasku stanu wymaga uprawnień do odczytu podsumowania alertów, aktywnych alertów oraz reguł.

Powiadomienia systemowe i dźwiękowe korzystają z uprawnienia do odczytu aktywnych alertów. Pierwszy pomyślny odczyt zapisuje listę alertów już aktywnych w danym momencie. Kolejne alerty o poziomie ważności równym lub wyższym od wybranego w **Ustawieniach** mogą powiadamiać Cię na dowolnej stronie, w tym w karcie działającej w tle. Cofnięcie dostępu lub wylogowanie powoduje odrzucenie oczekujących odczytów. Nowo autoryzowana sesja rozpoczyna pracę z własną listą aktywnych alertów.

Lista aktywnych alertów zawiera maksymalnie 100 najnowszych aktywnych alertów wraz z ich ważnością, komunikatem oraz czasem uruchomienia. Potwierdzony alert pozostaje na liście aż do momentu ustąpienia. Jeśli alerty wygasną, zanim otworzysz odnośnik, sekcja poinformuje o braku aktywnych alertów. Potwierdzenie alertu oraz edycja jego reguły wymagają odpowiednich uprawnień; aktualizacje i usuwanie reguł przekazują optymistyczne pole `expectedRevision`, dzięki czemu równoległe zmiany kończą się czystym błędem zamiast po cichu się nadpisywać.

Ujednolicony panel **Powiadomienia** (zbudowany z użyciem komponentu `NotificationCenter` z biblioteki Prism) łączy powiadomienia o alertach i przepływach w jednym kanale oraz synchronizuje prywatne potwierdzenia odczytu dla danego konta między kartami za pośrednictwem `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` oraz zdarzenia push `daemon.inbox_changed`. Okna przeglądu korzystają z komponentu `ReviewDialog` z biblioteki Prism, dzięki czemu nagłówki i przyciski potwierdzenia pozostają widoczne podczas przewijania długich zestawień.

### Potoki {#pipelines}

Otwórz **Potoki**, aby edytować definicje, oraz **Uruchomienia**, aby sprawdzić kroki zapisanego wykonania. Wybrana przestrzeń robocza filtruje definicje według ich bieżących celów, a uruchomienia według celów zapisanych w chwili przyjęcia; możesz wyszukiwać uruchomienia bezpośrednio oraz sprawdzać pierwotną nazwę automatyzacji każdego uruchomienia obok jego zakresu docelowego. Definicja wskazująca cele w kilku stosach pojawia się w każdej pasującej przestrzeni roboczej. Starsze potwierdzenie zawierające jedynie projekt pojawia się w sekcji **Wszystkie stosy** tego projektu. Nieudane odczyty na kolejnych stronach zachowują bieżącą wartość `page` w `AdminDataTable`, dzięki czemu przycisk **Poprzednia strona** pozostaje dostępny.

Akcja **Anuluj uruchomienie** wyświetla ostrzeżenie przed anulowaniem, przypominając operatorom, że zdalny proces może nadal działać po anulowaniu i że anulowanie nie cofa zdalnych zmian. Jeśli odpowiedź RPC dotycząca anulowania zaginie lub zakończy się błędem, Console odświeża pierwotny identyfikator uruchomienia oraz potok (nigdy nie ponawiając anulowania automatycznie) i wyświetla zaobserwowany status lub informację o niedostępności wraz z ostrzeżeniem, aby sprawdzić zdalne zadania na węźle. Zarówno wiersze historii uruchomień (nawet bez dostępu do szczegółów), jak i szczegóły uruchomienia wyświetlają ostrzeżenie o konieczności sprawdzenia zdalnych zadań dla uruchomień w stanie `cancelling`, `cancelled` oraz `interrupted`. Uruchomienia, w których którykolwiek krok zgłasza `remoteOutcome === 'unconfirmed'`, przechodzą w stan ostrzeżenia, wstrzymują potwierdzenia kompilacji i wdrożenia (wyświetlając **Niepotwierdzone** w aktywności wdrożeń), wykluczają niepotwierdzone kroki kompilacji z ostatniego ukończonego kroku kompilacji oraz oznaczają wyniki kroków etykietami (`· Script exited`, `· Remote command exited` lub `· Remote command unconfirmed`). W przerwanym uruchomieniu użyj **Sprawdź zdalne potwierdzenia**, aby zweryfikować cel, lub **Kontynuuj pozostałe kroki**, aby wznowić przejrzane zadania. Zamknięcie panelu szczegółów uruchomienia przywraca fokus klawiatury na obszar tabeli historii uruchomień (lub pole wyszukiwania), gdy odpytywanie w tle usunie uruchomienie z aktywnego filtra, oraz pomija animację wysuwania przy ustawieniu `prefers-reduced-motion: reduce`.

### Ślady {#traces}

`/traces` to przeglądarka śladów rozproszonych o zasięgu systemowym, obsługiwana przez `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` oraz `OmnitronTraces.getServiceMap`. Przejście z poziomu `traceId` we wpisie dziennika otwiera i ładuje pasujące ślady bezpośrednio w jednym zapytaniu, zachowując kontekst nawigacji. Lista śladów odpytuje `queryTraces` co 15 sekund (z wstrzymaniem na czas otwarcia okna szczegółów śladu oraz możliwością ręcznego odświeżenia przyciskiem na pasku narzędzi lub klawiszem `R`).

Filtruj listę ostatnich śladów (do 50 pasujących śladów, stronicowanych po 10 wierszy na stronę za pomocą `AdminDataTable`) według pól **Usługa**, **Operacja** i **Min. czas trwania (ms)** lub zresetuj wszystkie filtry jednym kliknięciem. Wybranie wiersza śladu otwiera modalne okno **Szczegóły śladu** renderujące komponent **`TraceTimeline`**, który prezentuje usługę, operację, względny pasek osi czasu, czas trwania oraz znacznik statusu `ok` / `error` dla każdego odcinka (spanu). Nad listą sekcja **Mapa usług** jest domyślnie zwinięta pod przełącznikiem; po rozwinięciu uruchamia własne odpytywanie `getServiceMap` co 15 sekund i przedstawia w tabeli liczbę wywołań między źródłem a celem, średnie opóźnienie oraz odsetek błędów (wyróżniony zawsze, gdy `row.errorRate > 0`).

### Węzły {#nodes}

`/nodes` — inwentarz węzłów floty. Dla każdego węzła:
- Status, nazwa hosta, znacznik czasu ostatniej aktywności.
- Pasek dostępności (90 dni z zielonymi/żółtymi/czerwonymi segmentami — obsługiwany przez `getUptimeBar`).
- Czas ostatniego odnotowanego testu kondycji odświeża się wraz ze statusem węzła, niezależnie od wolniejszej agregacji danych historycznych. Niedostępny odczyt historii zachowuje ostatni dowód i wyświetla ostrzeżenie.
- Test łączności SSH.
- Akcje dla węzła: opróżnienie (drain), usunięcie, edycja.
- Edycja hosta, portu SSH, użytkownika lub metody uwierzytelniania węzła czyści wszystkie wprowadzone szkice poświadczeń SSH i blokuje przycisk **Zapisz** do czasu jawnego wskazania klucza z listy lub hasła dla nowego celu; wykryte klucze nigdy nie są wybierane automatycznie. Zmiana nazwy węzła zachowuje zapisane poświadczenia. Zastąpienie zaszyfrowanego klucza wymaga podania nowego hasła (passphrase) albo jawnego zaznaczenia opcji usunięcia zapisanego hasła. Utrata dostępu do wykrywania kluczy czyści wyłącznie pola klucza i hasła.
- **Diagnozuj** raportuje udział w klastrze, wadliwie działające aplikacje na węźle (wygaszając nieaktualne testy gotowości zamiast prezentować dawne pomyślne wyniki jako bieżące) oraz operacje odbiorców ogłaszane przez dany backend; filtry wadliwych węzłów zachowują fokus podczas badania diagnostyki w wybranym zakresie. Brak dowodu udziału w klastrze ze starszego demona jest oznaczany jako nieznany.

- **Zainstaluj Omnitron** (`InitialInstallDialog`, `OmnitronNodes.installInitialNode` / `getInitialNodeInstall`): przycisk widoczny dla użytkowników `admin` na zdalnych, odłączonych węzłach Linux x86-64 bez aktywnego środowiska Omnitron (przełączający się na **Status instalacji**, gdy żądanie jest w toku). Otwarcie okna dialogowego odczytuje pasywnie istniejący rekord `InitialNodeInstall` kontrolera bez wprowadzania jakichkolwiek zmian; potwierdzenie przyciskiem **Zainstaluj** wysyła jedynie zapisany `nodeId` oraz wygenerowany po stronie klienta identyfikator żądania UUIDv4 (nigdy ścieżek, poleceń, kont ani adresów URL) i nie instaluje żadnych aplikacji. Kontroler wybiera opublikowaną dystrybucję Linux x64 `v24.10.0` z własnego czystego commita (`xec publish-initial-runtime`), sprawdza pakiety/konto/dysk/systemd, instaluje i weryfikuje `Owner PID`, `Guardian PID` oraz `Backend PID` wraz z zarządzanymi aktualizacjami, a także włącza uruchamianie przy starcie systemu. Okno śledzi aktywne żądanie w `sessionStorage` danej karty (wymagając bezpiecznego kontekstu), odpytuje stan co 2 sekundy w kolejnych fazach (`inspecting` → `preparing` → `transferring` → `installing` → `registering` → `starting` → `verifying` → `ready` / `blocked`), udostępnia przycisk **Ponów** wyłącznie w przypadku odmowy przed fazą przygotowania z flagą `retryable: true`, zawiera zwijaną sekcję **Szczegóły instalacji** (`Node`, `Request`, `Commit`, `Artifact SHA-256`, `Updated`), zachowuje aktywną instalację po zamknięciu okna (ponowne otwarcie odczytuje pierwotny rekord kontrolera), udostępnia przycisk **Sprawdź status** przy ostrzeżeniach lub blokadach oraz automatycznie odświeża katalog węzłów po zakończeniu.

W sekcji **Węzły → Zarządzane aktualizacje backendu** administrator wybiera kompilację oraz kolejność serwerów. Akcja **Przygotuj z katalogu kontrolera** dystrybuuje dopasowane, zapieczętowane środowisko uruchomieniowe na każdy serwer. Przygotowanie natychmiast zwraca odnośnik i wyświetla postęp kwalifikacji, licznik upływającego czasu na żywo, znaczniki **Bieżący przed wdrożeniem** oraz `preflightSelectionRevision` w sekcji **Szczegóły właściciela i wycofania**. Przejrzyj kandydata, właściciela oraz docelową wersję wycofania dla każdego serwera przed wybraniem opcji **Zastosuj przejrzany plan**. Wąskie układy zawijają długie znaczniki stanu wdrożenia i celu (`multilineChipSx`), umieszczają przycisk **Sprawdź status** przed sekcją **Ostatnie wdrożenie** oraz przenoszą fokus klawiatury na nagłówek **Zarządzane aktualizacje backendu**, zanim przycisk **Zastosuj przejrzany plan** lub **Uzgodnij status węzła** zostanie wyłączony albo zniknie po wysłaniu (zapobiegając aktywowaniu sąsiedniej kontrolki przez przytrzymany klawisz Enter). Powtórzone lub puste parametry URL `?rollout=` są odrzucane wraz z resetem sekcji **Ostatnie wdrożenie**; zabezpieczenie oparte na `sessionStorage` dla danej karty oraz blokadzie żądania w toku blokuje zduplikowane kliknięcia planowania lub stosowania podczas uzgadniania, odrzuca nieaktualne lub wsteczne potwierdzenia (`discardSuperseded`), udostępnia przyciski **Sprawdź status** i **Śledź żądanie** oraz automatycznie odświeża tabelę węzłów, gdy wdrożenie osiągnie stan końcowy. Użytkownicy z uprawnieniami podglądu mogą ponownie otworzyć potwierdzenie, aby zobaczyć, co zostało ukończone i w którym miejscu wykonanie się zatrzymało. Zobacz [procedurę przekazywania floty](./backend-handoff.md#upgrade-a-fleet-of-managed-backends), aby uzyskać informacje o przygotowaniu artefaktów, poleceniach CLI i odzyskiwaniu.

### Kopie zapasowe {#backups}

Otwórz **Infrastructure → Backups** (`/backups`, zakres systemowy), aby sprawdzić pokrycie kopiami zapasowymi, rekordy archiwów i potwierdzenia operacji bez wykonywania mutacji. Strona wymaga co najmniej jednego z uprawnień: `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` lub `OmnitronBackups.listOperations`. Zarówno **Backups** (`/backups?tab=archives|operations`), jak i **Settings** (`/settings?tab=sessions|security|notifications`) obsługują adresy URL z parametrem `?tab=` nadające się do zapisania w zakładkach, historię przycisków Wstecz/Dalej w przeglądarce oraz przejście awaryjne uwzględniające uprawnienia; **Settings** wczytuje aktywne sesje na żądanie. Każda karta ładuje się niezależnie po otwarciu, udostępnia przycisk ręcznego odświeżania **Refresh** i ukrywa poprzednie wiersze w przypadku błędu odczytu:

- **Coverage** (`getBackupStatus`): ostrzeżenia o wstrzymaniu przyjmowania lub o niepotwierdzonych operacjach, skonfigurowane harmonogramy (następne uruchomienie, wynik ostatniego przebiegu, liczba błędów, pominiętych i wykluczonych pozycji), zaplanowane wykluczenia oraz pokrycie w podziale na stosy.
- **Archives** (`listBackups`): tabela z możliwością wyszukiwania według pochodzenia, bazy danych, bucketa lub identyfikatora archiwum wraz z datą UTC i rozmiarem, wyraźnie wskazująca starsze niezarejestrowane źródła pochodzenia oraz zakres treści obiektów.
- **Operations** (`listOperations`): oczekujące i zweryfikowane potwierdzenia kopii zapasowych oraz przywracania, w tym identyfikatory operacji i stany `Reviewed · outcome still unknown`.

Wyświetlane rekordy archiwów i nazwy harmonogramów pochodzą z indeksu kontrolera; nie weryfikują one osiągalności miejsca docelowego ani nie potwierdzają gotowości do przywrócenia. Do wykonywania mutacji i odzyskiwania operacyjnego użyj polecenia [`omnitron backup`](./cli.md#backups).

### Projekty {#projects}

`/projects` to rejestr projektów o zakresie systemowym, odświeżany co 15 sekund, gdy karta jest widoczna, i odzwierciedlany przez przełącznik przestrzeni roboczej w nagłówku. Wyszukuj zarejestrowane projekty według nazwy lub ścieżki; każda karta wyświetla nazwę wyświetlaną projektu i identyfikator w rejestrze, liczbę aktywnych stosów względem łącznej liczby zarejestrowanych stosów (z rozdzieleniem na główne i zaimportowane źródła konfiguracji), bezwzględną ścieżkę katalogu, włączone stosy oraz wiek rejestracji; wybranie karty otwiera przestrzeń roboczą danego projektu. Edycje rejestracji zabezpieczają przed nieaktualnymi przeglądami w przypadku współbieżnych zmian metadanych projektu.

Dostępne akcje wynikają z uprawnień `OmnitronProject`:

- **Create project** (`reviewProjectCreation` i `createProject`) — tworzy szkielet zweryfikowanego projektu startowego.
- **Add existing project** (`addProject`) — rejestruje istniejący katalog repozytorium zawierający konfigurację Omnitron (po uprzednim podglądzie za pomocą `omnitron init --existing --check`).
- **Import stacks** (`importConfiguration`) — dołącza konfiguracje stosów z podkatalogów do wybranego projektu.
- **Project settings** (`updateProject`) — aktualizuje zarejestrowaną ścieżkę repozytorium i wyświetla listę dołączonych konfiguracji stosów.
- **Remove registration** (`removeProject`) — wyrejestrowuje projekt bez usuwania jakichkolwiek plików ani zachowanych zasobów z dysku, pokazując przyczyny blokady (w tym `runningStacks > 0`), gdy usunięcie jest zablokowane.

### System {#system}

Otwórz `/system`, aby zbadać hosta, na którym działa demon. Pole **Host** wybiera połączonego demona lub zarejestrowany węzeł sieci mesh, jeśli Twoja rola zezwala na odczyty zdalne. Wybrany węzeł i karta szczegółów znajdują się w adresie URL. Każdy odczyt identyfikuje hosta raportującego, czas zebrania oraz czas trwania. Tryb **Live** odpytuje co pięć sekund, gdy karta jest widoczna. Wstrzymaj go, aby porównać wartości liczbowe, lub użyj **Refresh system snapshot**, aby wykonać pojedynczą obserwację.

W wersji Omnitron 0.4.15 przycisk **Inspect storage** otwiera odczyty sprzętowe, gdy wybrany host zgłasza usterkę. Na karcie **Storage** stan sprzętu oraz pojemność systemu plików pozostają widoczne niezależnie od siebie. Możesz zobaczyć, ile elementów mirrora jest zsynchronizowanych, nawet gdy system plików ma dużo wolnego miejsca. Zobacz [Diagnozowanie zdegradowanego mirrora](diagnostics.md#host-storage-health).

Kontroler prosi wybrany węzeł o jego własną migawkę za pośrednictwem uwierzytelnionej sieci mesh. Obie strony muszą obsługiwać ten odczyt. Jeśli starszy węzeł odrzuci poświadczenie sieci mesh, strona wskazuje nazwę węzła oraz uprawnienie do sprawdzenia. Użytkownik z rolą `viewer` może wybrać węzeł. Poświadczenie węzła może odpowiadać wyłącznie w imieniu własnego hosta.

Obciążenie CPU, przydzielona pamięć, najbardziej zapełniony punkt montowania oraz przepustowość sieci są zebrane w zwięzłym podsumowaniu. Karta **Overview** zawiera czas działania hosta i demona, pamięć procesu, raportowaną kompilację oraz rozwijane obciążenie poszczególnych rdzeni. Karta **Storage** wyświetla wszystkie zgłoszone punkty montowania według stopnia wykorzystania wraz z liczbą dostępnych bajtów. Karta **Network** zawiera listę zgłoszonych interfejsów zewnętrznych z obiema rodzinami IP i prędkością łącza. Na zaktualizowanych węzłach równorzędnych przepływność sumuje aktywne interfejsy zewnętrzne, gdy tylko próbki są dostępne. Starsze węzły raportują swój pierwotny zakres próbkowania sieci.

Częściowa migawka wymienia z nazwy każdy brakujący kolektor oraz przyczynę braku danych. Niedostępny węzeł równorzędny zachowuje własną ostatnią obserwację wraz z ostrzeżeniem. Przełączenie hostów czyści poprzedni odczyt. Migawka starsza niż 15 sekund jest oznaczana jako nieaktualna. Zdalny zegar wyprzedzający czas o ponad 15 sekund jest raportowany osobno. CLI oraz agenci mogą pobrać tę samą migawkę za pomocą polecenia `omnitron --json system --node <id>`.

### Kreator pulpitów {#dashboard-builder}

Otwórz `/dashboard-builder`, wybierz pulpit, a następnie kliknij **Edit layout**. Przycisk **Add panel** pozwala wybrać liczby aplikacji i sumy zasobów, zachowaną historię CPU lub pamięci, awarie i restarty, środowisko uruchomieniowe kontrolera lub aktywne alerty. Ustaw tytuł, szerokość i opcjonalną dokładną nazwę aplikacji. Panel aplikacji podąża za wybranym projektem i stosem. Panele kontrolera jawnie określają swój zakres.

Użyj opcji panelu, aby go edytować, przesunąć wcześniej lub później (w tym poprzez bezpośrednie przenoszenie z klawiatury z ochroną przed konfliktami przy współbieżnej edycji układu) albo go usunąć. Wszystkie te akcje działają z poziomu klawiatury. Na wąskich ekranach karty układają się w jedną kolumnę. Akcja **Data** na wykresie otwiera dokładne obserwacje stanowiące jego podstawę. Wykresy historyczne wykorzystują zachowane próbki z ich oryginalnymi znacznikami czasu. Brakujące próbki pozostawiają luki. Niedostępne źródło lub brakujące uprawnienie jest sygnalizowane na odpowiednim panelu. Nieudane żądanie pobrania alertów nie może zostać zamienione na zerową liczbę.

Gdy tryb **Live** jest wstrzymany, wybranie innego źródła danych lub okna historii powoduje jednorazowy odczyt. **Refresh** żąda kolejnej obserwacji.

**Dashboard options → Settings** zmienia nazwę, interwał odświeżania oraz okno historii. **New dashboard** tworzy pusty pulpit. **Duplicate** tworzy niezależny układ. **Export layout** i **Import layout** przenoszą wersjonowany JSON między przeglądarkami. Importy walidują układ i tworzą osobny pulpit. Zmiany układu są zapisywane w tej przeglądarce. Jeśli pamięć przeglądarki odrzuci zapis, wyeksportuj układ sesji przed zamknięciem. Dokument zawiera definicje paneli i filtry. Pomiary i uprawnienia pochodzą z docelowej instancji Console.

### Ustawienia {#settings}

`/settings` wykorzystuje cztery karty Prism dla zalogowanego konta oraz lokalnych preferencji alertów w przeglądarce:

- **General** — wyświetla profil bieżącego konta (nazwę użytkownika, nazwę wyświetlaną, rolę, identyfikator użytkownika) wraz z kartą **Backend runtime** (`BackendRuntimeCard`).
- **Security** — samoobsługowa zmiana hasła walidowana po stronie klienta za pomocą `consolePasswordError` przed wywołaniem `OmnitronAuth.changePassword`.
- **Sessions** — wyświetla aktywne sesje z `OmnitronAuth.getActiveSessions`, oznacza bieżącą sesję (`current`), unieważnia pojedyncze sesje inne niż bieżąca przez `OmnitronAuth.signOut` oraz udostępnia przycisk **Revoke All Others**, gdy aktywna jest więcej niż jedna inna sesja.
- **Notifications** — lokalne przełączniki przeglądarki (`localStorage`) dla powiadomień na pulpicie (żądające uprawnienia `Notification` w przeglądarce przy włączeniu), alertów dźwiękowych oraz minimalnego progu ważności (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Wybór motywu (**Light**, **Dark**, **Use system theme**) znajduje się w menu **Account** w nagłówku, a nie w osobnej karcie Ustawień.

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

Token dostępu jest przechowywany w `sessionStorage` pod kluczem `omnitron_token` (poprzez `SessionTokenStorage` z pakietu Prism). Wylogowanie usuwa go i wywołuje `OmnitronAuth.signOut({ sessionId })`. Metody `signIn`, `validateToken`, `validateSession`, `refreshSession` oraz `signOut` deklarują anonimowy dostęp transportowy. Identyfikatory sesji pozostają poświadczeniami typu bearer; uwierzytelnione wylogowanie dodatkowo sprawdza własność.

## RBAC w interfejsie użytkownika {#rbac-in-the-ui}

Aplikacja webowa korzysta z trzech ról ludzkich demona (`viewer`, `operator`, `admin`) poprzez `OmnitronAccess.describe()`. Odpowiedź jest budowana na podstawie aktywnych dekoratorów RPC oraz reguł autoryzacji. W przeglądarce nie utrzymuje się żadnej niezależnej macierzy ról.

| Obszar | Zachowanie |
| --- | --- |
| Nawigacja i chronione strony | Wyświetlają się tylko wtedy, gdy przyznano powiązaną metodę odczytu (`/audit` wymaga zarówno `OmnitronAudit.available`, jak i `OmnitronAudit.list`; projektowe `/pipelines` wymaga `OmnitronPipelines.listWorkspace`; `/backups` wymaga dowolnego uprawnienia odczytu `OmnitronBackups`) |
| Kontrolki mutacji i okna dialogowe | Ukrywają się, gdy brak odpowiedniej możliwości RPC |
| Dostęp | Wyświetla uprawnienia metod bieżącego konta; kontrolki kont administratorów wymagają własnych uprawnień |
| Przestrzeń robocza SSH | Wyłącznie dla administratora, z kontrolą aktywnej sesji i własności przy każdej operacji |
| Ustawienia | Preferencje bieżącego konta i sesji oraz zmiany hasła |

`useAccess()` i `Can` wykorzystują typowane możliwości `service.method`; `AccessBoundary` używa punktu wejścia uwierzytelniania Prism opartego wyłącznie na strażniku. Brakująca lub nieudana weryfikacja nie przyznaje żadnych uprawnień. Demon niezależnie egzekwuje każde żądanie. Zobacz [Dostęp do Console](./access.md), aby poznać ograniczenia i punkty rozszerzeń.

## Przepływ zdarzeń w czasie rzeczywistym {#real-time-event-flow}

Aplikacja webowa wykorzystuje `OmnitronEvents` do aktualizacji na żywo:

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

Kanały są walidowane względem `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'` itd. — nieznane nazwy zwracają `400 Bad Request`), a `unsubscribe()` nie przyjmuje argumentów, ponieważ zwalnia subskrypcję wywołującego peera. Console wykorzystuje dwa transporty dla jednego API Netron. Typowane wywołania, takie jak `OmnitronLogs.queryLogs` i `OmnitronNodes.getKernelRollout`, używają transportu HTTP pod `/netron/` (odróżniając niejednoznaczne przerwania transportu od potwierdzonych błędów za pomocą `isLostRpcAcknowledgement` z `@omnitron-dev/omnitron/dto/services`). Zdarzenia push używają transportu WebSocket pod `/ws`. Przeglądarka uwierzytelnia swojego peera Netron i subskrybuje poprzez `OmnitronEvents`.

Aplikacja webowa subskrybuje za pośrednictwem pojedynczego klienta `DaemonWsClient` (`src/netron/ws-client.ts`), który zasila współdzielony magazyn czasu rzeczywistego. Pasek stanu utrzymuje subskrypcję przez cały czas trwania uwierzytelnionej sesji Console, w tym przy bezpośrednim wejściu do Access, Files lub Terminal. Subskrypcje stron współdzielą to samo połączenie; opuszczenie strony nie rozłącza paska stanu.

**Live** oznacza, że zarówno uwierzytelnienie, jak i subskrypcja zdarzeń zakończyły się powodzeniem. **Polling** oznacza, że tryb push jest niedostępny, a aktualizacje dostarcza ograniczone odpytywanie. Zwolnienie ostatniego konsumenta natychmiast resetuje stan połączenia; poprzednio połączona strona nie może pozostawić po sobie nieaktualnego wskaźnika Live. Wylogowanie oraz unieważnione sesje zamykają swoje subskrypcje. Zasady te dotyczą każdej autoryzowanej roli.

## Tryby budowania i uruchamiania {#build--run-modes}

### Tryb deweloperski {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klient RPC używa względnego `baseUrl`, więc serwer deweloperski Vite
pośredniczy w komunikacji z demonem (zobacz `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP demona) oraz `/ws` → transport WebSocket Netron
demona na porcie `:9802`. Demon musi być już uruchomiony (`omnitron up`).

Serwer deweloperski celowo działa na porcie `9810`, poza zakresem `9800`–`9803`.
Dawniej próbował zająć port `9802` — port WebSocket demona — przez co nie
mógł wystartować, gdy działał demon, z którym miał się komunikować,
a jego własne proxy `/ws` kierowało ruch z powrotem do niego samego. Zaloguj się na to samo konto, którego używasz w
kompilacji produkcyjnej — migracja `001_initial_schema` przy pierwszym uruchomieniu demona tworzy pojedynczego
użytkownika `admin` z hasłem `admin`, które należy zmienić w Settings → Security przed wystawieniem usługi na zewnątrz. Uruchomienie Console cofa się do interfejsu loopback, dopóki to domyślne hasło pozostaje aktywne. Proces nadrzędny (master) odmawia publicznej rejestracji TCP/HTTP/WebSocket, dopóki weryfikacja poświadczeń nie potwierdzi, że początkowe hasło nie jest już akceptowane; niedostępność tej weryfikacji również blokuje publikację.

### Kompilacja produkcyjna {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Skompilowany pakiet trafia do katalogu `webapp/dist/`. **Nie** jest on
serwowany bezpośrednio przez demona — `omnitron webapp start` uruchamia
kontener `omnitron-nginx`, który montuje `dist/`, udostępnia go na porcie
`:9800` i działa jako odwrotne proxy kierujące `/netron/*` do nasłuchu HTTP
demona (`:9801`), a `/ws` do jego transportu WebSocket (`:9802`).

Działający kontener nginx może odczytywać ten katalog bezpośrednio. Do walidacji
podczas gdy Console obsługuje ruch użyj [kompilacji izolowanej](#publishing-console-updates)
z katalogu głównego repozytorium Omni. Katalog wyjściowy musi być nowy.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktywuj backend i frontend razem, gdy zmiana dodaje usługi RPC.
`OmnitronAccess` i `OmnitronTerminal` są rejestrowane podczas uruchamiania procesu nadrzędnego;
samo skopiowanie zasobów przeglądarkowych nie może ich aktywować. Zaplanuj restart demona z uwzględnieniem
nadzorowanych obciążeń, zweryfikuj nowe usługi przez CLI, a następnie przełącz
serwowane zasoby. Zachowaj poprzedni frontend na wypadek wycofania zmiany (rollback).

Przed restartem zanotuj status każdej aplikacji oraz stan procesów potomnych,
a nie tylko łączną liczbę instancji online. Sprawdź, czy natywne pliki wykonywalne nadal istnieją,
czy zainstalowany graf zależności wskazuje właściwą instancję Titan oraz
czy niezmienne testy środowiska uruchomieniowego przechodzą pomyślnie. Długo działające procesy mogą pozostawać sprawne
nawet wtedy, gdy ich zależności na dysku stały się niekompatybilne z nowym uruchomieniem.

Zachowaj poprzedni backend, frontend, konfigurację, spójną migawkę bazy danych,
pliki lockfile oraz faktyczne artefakty zależności. Sama rewizja źródeł lub
manifest skrótów nie pozwoli odtworzyć niezarchiwizowanego środowiska powiązanego z wersją deweloperską.
Nie zastępuj starego skrótu integralności eksperymentu, aby dopuścić nowe zależności;
zarejestruj odrębną kontynuację i zachowaj jej wcześniejsze wyniki.

Po aktywacji zweryfikuj efektywne uprawnienia za pomocą `omnitron access show`,
porównaj każdy wcześniej działający proces ze stanem bazowym i oprócz statusu procesu
sprawdź stan zdrowia aplikacji. Przetestuj widoki administratora, operatora i obserwatora,
unieważnianie sesji oraz niezależnie zweryfikowane połączenie SSH. Upewnij się, że
zmiany zaufania i zdarzenia cyklu życia terminala pojawiają się w dzienniku Audit. Po weryfikacji
usuń tymczasowe konta testowe i zamknij testowe powłoki.

### Otwieranie aplikacji webowej {#open-the-webapp}

| Polecenie | Efekt |
| --------- | ----- |
| `omnitron webapp build` | Kompiluje pakiet (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Uruchamia kontener `omnitron-nginx` serwujący pliki statyczne i bramkę (`-f`/`--force` odtwarza kontener na nowo) |
| `omnitron webapp stop` | Zatrzymuje i usuwa kontener nginx |
| `omnitron webapp status` | Raportuje, czy kontener konsoli działa / jest zdrowy |
| `omnitron webapp open` | Otwiera działającą aplikację webową w przeglądarce systemowej (najpierw ją uruchamia, jeśli jest zatrzymana) |

Wszystkie polecenia cyklu życia Console obsługują flagę `--json`, zwracając jeden ustrukturyzowany wynik
bez opisów postępu. Nieudana czynność następcza po udanym uruchomieniu jest raportowana jako
`outcome: "applied"`, zamiast sugerować, że Console została ponownie zatrzymana.
Użyj `omnitron --json webapp status`, aby sprawdzić zaobserwowany stan kontenera;
zobacz [Wyjście CLI i rezultaty cyklu życia](./cli.md#webapp-console-ui).


## Przełącznik projektów {#project-switcher}

Nagłówek wyświetla przestrzeń roboczą wskazaną przez bieżący adres URL. Użyj menu przestrzeni roboczej, aby wrócić do projektu. Otwarcie odnośnika do innego projektu przenosi Cię do właściciela zasobu, nawet w nowej karcie. Przycisk Wstecz w przeglądarce przywraca poprzedni adres wraz z jego filtrem stosu.

## Puste i niedostępne dane {#empty--error-states}

Ukończona inwentaryzacja z zerową liczbą wpisów wyświetla stan pusty. Błąd pierwszego
odczytu pokazuje komunikat błędu oraz akcję ponowienia próby. Gdy odświeżenie zakończy się niepowodzeniem po
wcześniejszym sukcesie, strony zachowujące ostatnią obserwację oznaczają ją jako nieaktualną.
Odmowa dostępu czyści chronione odczyty w danym widoku. Spóźniona odpowiedź
z poprzedniego widoku nie może go ponownie wypełnić. Przed ponowieniem próby sprawdź bieżącą przestrzeń roboczą
i uprawnienia.

## Charakterystyka wydajności {#performance-characteristics}

- **Podział kodu (code-splitting)** — każda strona jest ładowana przez `React.lazy`.
- **HMR** — Vite + SWC; natychmiastowy w trybie deweloperskim.
- **Odpytywanie (polling) + push** — strony cyklicznie odpytują demona, a
  współdzielony magazyn czasu rzeczywistego `zustand` aplikuje wypychane zdarzenia; bez
  warstwy pamięci podręcznej TanStack/React Query. `usePolledResource` i
  `usePollingEffect` podpinają odpytywanie w `useLayoutEffect` (aktualizując referencje wywołań zwrotnych
  dopiero po zatwierdzonych renderach), dzięki czemu React `<Suspense>` rozłącza timery i
  wstrzymuje odczyty w tle, gdy widok jest zawieszony lub ukryty, a zamontowane
  czytniki inwentarza pozostają dostępne podczas odpytań w fazie layoutu.
- **WebSocket** dla subskrybentów `OmnitronEvents` — jedno
  gniazdo `DaemonWsClient` na kartę.

## Dodawanie nowej strony {#adding-a-new-page}

1. Umieść stronę w katalogu `src/pages/` i zarejestruj jej leniwie ładowaną trasę w `src/routes/index.tsx`.
2. Zadeklaruj zakres systemowy lub projektowy strony, wymagane uprawnienia RPC oraz obsługę filtra stosu w `src/routes/navigation.tsx`. Pasek boczny, paleta poleceń i strażnik tras odczytują tę samą definicję. Do tworzenia odnośników do zasobów użyj współdzielonego konstruktora adresów URL przestrzeni roboczej.
3. Wykonuj odczyty przez typowaną usługę Netron w `src/netron/client.ts`. Wykorzystuj ponownie współdzielony inwentarz dla danych projektu oraz `usePolledResource` dla niezależnie odświeżanych odczytów.
4. Przetestuj bezpośrednie wejście na adres, zmianę przestrzeni roboczej oraz rolę o najmniejszych uprawnieniach, która może korzystać ze strony.

## Antywzorce {#anti-patterns}

- **Przechowywanie sekretów w `localStorage`.** Przechowuj tam wyłącznie token uwierzytelniający;
  właściwym miejscem na faktyczne sekrety jest usługa `OmnitronSecrets` po stronie
  demona.
- **Odpytywanie zamiast subskrybowania.** Gdy `OmnitronEvents`
  już emituje daną zmianę, skorzystaj z niego — oszczędza to demonowi wielu
  zapytań RPC tam i z powrotem.
- **Omijanie `AuthGuard`.** Każda chroniona trasa powinna znajdować się
  wewnątrz wrappera `<AuthGuard>`; doraźne sprawdzanie uwierzytelniania na poszczególnych stronach
  prowadzi do rozbieżności.
- **Bezpośrednie wywoływanie demona przez `fetch`.** Używaj typowanych
  proxy usług z `src/netron/client.ts` — przenoszą one
  token Bearer i zapewniają pełne typowanie end-to-end na podstawie DTO demona.

## SSH i administracja rolami {#ssh-and-role-administration}

[Przestrzeń robocza SSH](./terminal.md) udostępnia niezależne karty terminala, widok podzielony, wyszukiwanie, przegląd wklejanego tekstu oraz wspólny cykl życia CLI i backendu poprzez Xec. Jest ładowana leniwie i po pierwszym użyciu pozostaje zamontowana podczas nawigacji.

[Dostęp](./access.md) prezentuje politykę działającego demona każdej roli ludzkiej. Administratorzy mogą tworzyć konta, zmieniać role i unieważniać sesje. Zmiany kont oraz odpowiadające im wpisy audytowe są zatwierdzane wspólnie; zapytania o katalog kont nigdy nie zwracają skrótów haseł ani sekretów uwierzytelniania dwuskładnikowego.

## Kompaktowa nawigacja i przewijanie {#compact-navigation-and-scrolling}

Strony Console używają pojedynczego paska okruszków (breadcrumb) do wskazywania lokalizacji i nawigacji. Ukryty nagłówek pierwszego poziomu oraz tytuł karty przeglądarki zachowują nazwę strony na potrzeby ułatwień dostępu. Elementy nadrzędne paska okruszków korzystają z routingu po stronie klienta, dzięki czemu przechodzenie między sekcjami zachowuje zamontowane przestrzenie robocze oraz ich sesje SSH. Akcje strony pozostają obok ścieżki okruszków, a nagłówki w treści nadal identyfikują karty i podsekcje.

Aktywny element paska bocznego wskazuje sekcję, do której należy otwarty zasób. Nadrzędne elementy ścieżki okruszków prowadzą do zestawień, które operator ma prawo odczytywać. Przycisk Wstecz w przeglądarce przywraca stronę odsyłającą wraz z jej pierwotną przestrzenią roboczą i filtrem.

Powłoka aplikacji wypełnia dostępną przestrzeń widoku (viewport). Jej nagłówek, nawigacja i pasek stanu pozostają w obrębie okna, podczas gdy zwykłe strony przewijają się w głównym obszarze treści. Panele SSH oraz płótno topologii mają własne, wewnętrzne przewijanie. Pasek stanu stopniowo ukrywa drugorzędne szczegóły na wąskich ekranach, zachowując informacje o połączeniu i stanie aplikacji. Tokeny motywu Prism dostarczają kolory tła, tekstu, kursora oraz zaznaczenia w terminalu.


### Informacje zwrotne dla operacji {#feedback-for-operations}

Operacje wyzwalane przez użytkownika reagują natychmiast w miejscu wywołania.
Współdzielony w Console komponent `OperationStatus` wyświetla nazwę operacji,
odpowiedni kontekst oraz czas oczekiwania, a przyciski ładowania MUI zapobiegają
wielokrotnemu wysyłaniu żądań. Po upływie dziesięciu sekund status wyraźnie
informuje, że nadal oczekuje na potwierdzenie. Są to wskaźniki oczekiwania, a nie
szacunki postępu. Czytniki ekranu otrzymują status operacji bez odczytywania
aktualizacji co sekundę, a preferencje ograniczonego ruchu są respektowane.

Ten mechanizm informacji zwrotnej jest używany przy nawiązywaniu i zamykaniu
połączeń SSH, otwieraniu i zapisywaniu plików, obsłudze transferów, zmianach kont
i ról, imporcie stosów, odczytach/planach/zmianach topologii, zapisywaniu
definicji automatyzacji, czyszczeniu wydań oraz ręcznym odświeżaniu węzłów.
Błędy pozostają w oknie dialogowym lub przestrzeni roboczej, w której zlecono
operację. Mutacje nie są automatycznie ponawiane. Przekroczenie limitu czasu
żądania nie może być przedstawiane jako dowód, że zdalna operacja nie powiodła
się lub została anulowana.

Podczas odświeżania w tle bieżący autoryzowany widok może zachować ostatni
pomyślny odczyt. Jawne odświeżenie pokazuje własny stan oczekiwania. Transfery
utrzymują postęp bajtów i plików przekazywany przez demona; wysyłanie oczekujące
na publikację nie oznacza zakończenia tylko dlatego, że wszystkie bajty zostały
przesłane.

Kontrakt projektowy dla każdej nowej akcji jest taki sam: natychmiastowe
potwierdzenie przyjęcia, rzetelny stan oczekiwania, potwierdzony wynik albo
błąd umożliwiający podjęcie działania oraz szczegóły na żądanie. Główną informację
zwrotną należy umieszczać obok kontrolki inicjującej; należy unikać zduplikowanych
banerów i okien dialogowych. Nieznany stan ukończenia jest osobnym stanem — nigdy
nie oznacza sukcesu ani zmyślonej wartości procentowej. Fokus klawiatury i dostępne
komunikaty o stanie stanowią integralną część akcji, a nie dodatkowy tryb interakcji.

CLI i agenci muszą otrzymywać te same kategorie wyników oraz identyfikatory
diagnostyczne co Console. W HTTP RPC stabilne numeryczne kody błędów rozróżniają
odmowę dostępu (403), utratę tożsamości (401), konflikty (409) oraz
niedostępność organu autoryzacji (503). Ani wskaźnik ładowania, ani angielski
komunikat błędu nie stanowią kontraktu dla automatyzacji.

### Odczytywanie rozwiniętego zdarzenia dziennika {#reading-an-expanded-log-event}

Rozwinięte zdarzenie kontynuuje wybrany wiersz na jednej powierzchni, z wąskim
akcentem poziomu ważności oraz wyrównanym kontekstem oddzielonym cienkimi
separatorami. Komunikaty wielowierszowe zachowują podziały wierszy, a długie
tokeny zawijają się w obrębie widoku. W wąskich oknach komunikat przenosi się
poniżej czasu, aplikacji i poziomu, a pola metadanych układają się jedno pod
drugim.

Naciśnięcie **Enter** lub **Space** na wierszu rozwija go. **Escape** zwija
zdarzenie i przywraca fokus na element rozwijający. Pola aplikacji, czasy
zdarzenia i przechwycenia, strumień źródłowy, ślad (trace) oraz etykiety pozostają
czytelne bez otwierania karty JSON. **Raw event** udostępnia kompletny
oryginalny rekord wraz z sekwencją przechwycenia i metadanymi odbioru. **Copy JSON**
kopiuje ten rekord, a w razie błędu schowka udostępnia tekst możliwy do zaznaczenia.

### Tabele, filtry i nakładki {#tables-filters-and-overlays}

Współdzielone komponenty Prism `Table` i `AdminDataTable` zamykają przewijanie
poziome wewnątrz `TableViewport`. Ustawienie fokusa na nazwanym obszarze tabeli
pozwala przewijać ją za pomocą klawiatury; wiersze z `onRowClick` obsługują
również klawisze Enter i Spacja bez przechwytywania zagnieżdżonych linków ani
przycisków. Paginacja pozostaje poza przewijanymi wierszami i zmienia swój układ,
gdy kontener jest wąski. Właściwość `maxHeight` ogranicza wysokość wierszy, a nie
paginacji. Console nadaje szerokim tabelom operacyjnym minimalną czytelną
szerokość, zamiast ściskać ich kolumny w oknie.

Audyt to dostępna wyłącznie dla administratorów historia działań płaszczyzny
sterowania we wszystkich projektach; selektor przestrzeni roboczej nie
ogranicza jej widoku. Filtry zasobu, akcji i aktora są jawne. Każdy wiersz
prezentuje zwarty znacznik czasu, akcję, wynik oraz aktora. Kliknięcie lub
naciśnięcie Enter albo Spacji rozwija go, umożliwiając odczytanie dokładnego
czasu, zasobu, źródła oraz ustrukturyzowanych szczegółów za pomocą tego samego
mechanizmu renderowania pól co w dziennikach aplikacji. Escape zwija szczegóły.
Długie identyfikatory zawijają się wewnątrz wiersza.

Plakietki aktorów zachowują rozróżnienie między **Local client** (`omnitron-local`,
CLI lub MCP dopuszczone przez prywatne gniazdo Unix), **System** (własne działanie
demona), **Service** (inny podmiot płaszczyzny sterowania) oraz **User** (konto
Console). Pełna zapisana tożsamość pozostaje dostępna w szczegółach; plakietka nie
tworzy sztucznej nazwy użytkownika ani nie łączy odrębnych podmiotów.

Przycisk **Load older** zamraża widoczną stronę i podąża za identyfikatorem
ostatniego wpisu. Serwer rozstrzyga remisy znaczników czasu według ID i porównuje
znaczniki czasu wewnątrz PostgreSQL, dzięki czemu niższa precyzja czasu w
JavaScripcie nie może powodować pomijania rekordów. **Resume** lub **Refresh**
powraca do najnowszej strony. Usunięty kursor wymaga odświeżenia; niedostępna
historia nie jest przedstawiana jako pusta, poprawna ścieżka audytu.
Ustrukturyzowane szczegóły mają ograniczony rozmiar, a poświadczenia są
redagowane zarówno przy zapisie, jak i przy odczycie, włącznie z zagnieżdżonymi
tablicami ze starszych rekordów. Historyczne zastępniki `[object]` nie pozwalają
odzyskać informacji, które nigdy nie zostały zapisane.

Widok dostępu korzysta ze zwartego menu akcji konta, zwijanego zestawienia ról
oraz wyszukiwarki uprawnień z możliwością wyczyszczenia i wyraźnym stanem braku
dopasowań. Uprawnienia nadal pochodzą od demona; zmiana układu wizualnego nie
modyfikuje polityki.

Formularze i menu dziedziczą nadpisania MUI z pakietu Prism. Okna dialogowe
wypełniają małe obszary widoku z użyciem `100dvh`; ich zawartość przewija się,
podczas gdy przyciski akcji pozostają dostępne. Długie etykiety menu zawijają
się, pary pól formularzy układają się pionowo w małych oknach, a drugorzędne
akcje konta przywracają fokus klawiatury do elementu wyzwalającego po zamknięciu.
Aby przejrzeć operację przed jej wykonaniem, należy otworzyć okno potwierdzenia;
samo otwarcie menu lub formularza nie uruchamia operacji.

Wybór przestrzeni roboczej korzysta z tego samego menu MUI oraz odstępów Prism
co akcje wierszy, kontrolki Select i menu kontekstowe. Grupy w menu mają
symetryczne odstępy przy separatorach, a samo menu przewija się w obrębie
widoku jako pojedynczy obszar nawigacji klawiaturą. Klawisze strzałek
przenoszą między pozycjami, a Home/End pozwalają przejść na jego początek lub
koniec. Opcja **Add project** otwiera istniejący formularz rejestracji i jest
dostępna wyłącznie przy uprawnieniu `OmnitronProject.addProject`; samo otwarcie
formularza niczego nie rejestruje.

Wszystkie testy Console uruchomisz poleceniem `pnpm --dir apps/omnitron/webapp test`.
Polecenie to obejmuje zarówno testy z `test/webapp`, jak i testy umieszczone
bezpośrednio w `webapp/src`, korzystając z tych samych aliasów co zestaw testów
pakietu, w tym z rzeczywistych punktów połączeń węzłów topologii.

Console przekazuje współdzielony obiekt `omnitronTheme` z Prism do `PrismProvider`.
Motyw ten dostarcza jasne i ciemne powierzchnie, geometrię komponentów oraz stany
interakcji.

## Przestrzeń robocza automatyzacji {#automation-workspace}

Administratorzy używają sekcji **Pipelines** do edycji zależności między zadaniami,
wyboru celów wykonania oraz weryfikacji dokładnej definicji przed uruchomieniem
przebiegu. Otwórz zapisany przebieg, aby sprawdzić jego kroki i wyjście.
[Wykonywanie i odzyskiwanie potoków](./automation.md)

Sekcja **Flows** łączy źródła, decyzje oraz wyjścia. Administrator może przetestować
przykładowe zdarzenie i sprawdzić proponowany efekt przed aktywacją grafu w wybranej
przestrzeni roboczej. [Budowanie przepływu zdarzeń](./flows.md)

**Agent Studio** łączy operatora z zespołem za pośrednictwem lokalnych konektorów
subskrypcyjnych. W systemowej przestrzeni roboczej wywiad może zarekomendować
szablon startowy projektu. W przestrzeni roboczej projektu konwersacja należy do
danego projektu i może zostać ograniczona do pojedynczego stosu. Wersje robocze,
załączniki oraz oczekujące wysyłki pozostają odizolowane w obrębie swojej
pierwotnej konwersacji, a zduplikowane identyfikatory celów zapytań są odrzucane.
Operator weryfikuje propozycję. Tworzenie plików i wdrażanie korzystają z uprawnień
oraz procesu przeglądu odpowiednich usług. [Wypróbuj Agent Studio](./studio.md#try-agent-studio)

## Konfiguracja trybu watch {#watch-configuration}

Ponowne włączenie trybu watch korzysta z ostatniej zaakceptowanej przez demona
konfiguracji startowej lub przeładowania, w tym konfiguracji wybranej z
zarejestrowanego projektu. Nie wyszukuje ono ponownie niepowiązanej konfiguracji
z katalogu roboczego wywołującego. Obserwatory budowania dla zarejestrowanych
aplikacji pojawiają się w tym samym statusie trybu watch co klasyczne obserwatory
plików.

Odczyty definicji, początkowe kompilacje oraz ponowne kompilacje w trybie watch
rozwiązują etykiety źródeł kompilatora i diagnostykę względem punktu wejściowego
źródeł. Nie zależą one od katalogu roboczego procesu kontrolera. Kod źródłowy
pakietów przestrzeni roboczej jest kompilowany według tej samej polityki
rozwiązywania ścieżek; zainstalowane pakiety zachowują swoją tożsamość zależności
uruchomieniowych.


## Przestrzeń robocza plików {#file-workspace}

[Pliki](./files.md) udostępniają dwie niezależne lokalizacje węzłów w kartach,
edycję tekstu z kontrolą wersji oraz trwałe kopiowanie między węzłami. Karty Prism
i obszary widoku tabel współdzielą powłokę Console; edytor CodeMirror ładuje się
dopiero po otwarciu dokumentu. Wąskie okna zachowują oba panele za przełącznikiem
A/B. Domyślnym eksportem jest `/`, ograniczony uprawnieniami administratora oraz
kontem systemowym demona; konfiguracja węzła może ograniczyć katalogi główne,
ustawić je w tryb tylko do odczytu lub wyłączyć dostęp. Wybranie jednego
katalogu udostępnia jawne tryby pliku archiwum oraz pakowania i przywracania
(pack-and-restore), z formatami wykrywanymi na wybranych węzłach. Postęp
transferu rozróżnia migawki, kodowanie, bajty sieciowe, przywracanie oraz
niepełną publikację; błędy czyszczenia zachowują dedykowaną akcję ponowienia.


## Współdzielone kontrakty API {#shared-api-contracts}

Console i CLI współdzielą kontrakty komunikacyjne eksportowane przez
`@omnitron-dev/omnitron/dto/services`, obok odizolowanych wewnętrznych kontraktów
uruchamiania usług (`InternalServicePlan`, `InternalGroupPin`,
`InternalProcessPin` w `shared/dto/internal-service.ts`). Pokrycie kopiami
zapasowymi, zapytania audytowe, stan węzłów, postęp wdrażania (rollout) oraz
postęp budowania wydań są zadeklarowane we wspólnej warstwie DTO; implementacje
demona korzystają z tych samych definicji. Istniejące eksporty typów usług
pozostają dostępne ze względu na kompatybilność. Sprawdzanie typów w Console
nie ładuje modułów demona, bazy danych, poleceń, usług ani implementacji
środowiska uruchomieniowego, a test regresyjny grafu kompilatora weryfikuje
pełny rozwiązany graf plików Console za pomocą tego samego kompilatora
`@typescript/native`, który jest wywoływany przez `build-console`.

## Publikowanie aktualizacji Console {#publishing-console-updates}

Z poziomu kopii roboczej źródeł polecenie `pnpm --filter @omnitron/console build` wykonuje sprawdzanie typów i buduje aplikację do katalogu tymczasowego przed publikacją. Polecenie `omnitron webapp build` korzysta z tej samej ścieżki. Nigdy nie pozwala Vite opróżnić katalogu obsługiwanego przez serwer nginx.

Zasoby z haszem w nazwie są dopuszczane, zanim nowy plik HTML zostanie atomowo podmieniony, podczas gdy zamontowany katalog pozostaje na miejscu. Istniejące adresy URL nie mogą zmienić swoich bajtów. Mechanizm publikacji zachowuje co najmniej trzy generacje oraz siedmiodniowy okres karencji; czyszczenie usuwa wyłącznie pliki zapisane w rejestrze publikacji, których bajty nie uległy zmianie. Nigdy nie usuwa niepowiązanych plików. Rejestr oraz wyłączna blokada zapisu znajdują się obok katalogu `dist`, poza katalogiem głównym serwera WWW. Przerwany proces publikacji pozostawia blokadę ze swoim PID do inspekcji; przed jej usunięciem sprawdź, czy proces rzeczywiście się zakończył.

Mechanizm zamrażania środowiska uruchomieniowego odrzuca pakiet zawierający katalog `webapp` bez pliku `webapp/dist/index.html`. Przed zamrożeniem dołącz kompletną, wstępnie zbudowaną aplikację Console; pakiet celowo pozbawiony interfejsu webowego całkowicie pomija katalog `webapp`. Nigdy nie modyfikuj zapieczętowanego środowiska uruchomieniowego w celu dodania brakujących zasobów: przygotuj kompletny artefakt, zweryfikuj go, a następnie aktywuj go poprzez przepływ pracy [przekazania backendu](./backend-handoff.md) i uzgodnij stan kontenera Console za pomocą `omnitron webapp start`.

Buforowane są wyłącznie poprawne odpowiedzi dla zasobów: adresy URL zawierające hasz zawartości są niezmienne (immutable); zasoby bez hasza wymagają ponownej walidacji po godzinie. Nieudane odpowiedzi, w tym brakujące chunki (404), używają nagłówka `Cache-Control: no-store`. Zapobiega to sytuacji, w której chwilowy brak pliku utrzymuje przeglądarkę na uszkodzonej trasie już po przywróceniu działania. Przeglądarki, które zapisały takie błędy w pamięci podręcznej ze starszych wersji, mogą wymagać twardego przeładowania.

Otwarta karta zachowuje załadowaną kompilację. Console porównuje swój identyfikator kompilacji z wersją w pliku `/console-version.json` za pomocą [monitora aktualizacji Prism](../frontend/prism/components.md#update-notices). Dwa powiadomienia oferują przycisk **Reload** z różnych powodów.

- **Console update available.** Serwer zgłosił inny identyfikator kompilacji.
- **This page could not load.** Nie udało się załadować zasobu. Sprawdź połączenie, zanim założysz, że dostępna jest nowa kompilacja.

Uszkodzona trasa pozostawia otwarte edytory i terminale zamontowane w widoku. Zapisz wersję roboczą i sprawdź wszystkie oczekujące operacje przed wybraniem **Reload**. Ochrona przed utratą niezapisanych zmian w edytorze plików dotyczy również jawnego przeładowania. Console nie odświeża strony automatycznie ani nie powtarza poleceń.

Z katalogu głównego źródeł Omni użyj `pnpm exec xec build-console --out-dir` z nową ścieżką docelową, aby sprawdzić, spakować i oznaczyć kandydata. Aby opublikować ze sprawdzonej kopii roboczej, uruchom poniższe polecenie. Ponownie zbuduje ono aplikację i zaktualizuje katalog `webapp/dist` tej kopii roboczej.

```bash
pnpm exec xec build-console
```

Zachowaj poprzednią sprawdzoną kopię roboczą, blokadę oraz zasoby na potrzeby odzyskiwania. Aktualizacja wyłącznie Console nie powoduje restartu demona, aplikacji ani workerów eksperymentów. Aktualizacja kodu backendu pozostaje odrębną [operacją konserwacyjną demona](./daemon.md#updating-a-source-runtime).

Console konfiguruje silnik wykresów używany przez Prism, rejestrując renderery liniowe/warstwowe i słupkowe, legendy, obsługę klawiatury, pasek narzędzi, eksport oraz adnotacje. Pozostali odbiorcy Prism zachowują domyślny silnik. Wprowadzając kolejny typ wykresu, dodaj odpowiednie importy w pliku `src/charts.ts` aplikacji Console. Chunki MUI/Emotion zachowują źródłową kolejność inicjalizacji; po zmianie reguł dzielenia na chunki przetestuj zbudowaną aplikację w przeglądarce, nie poprzestając na samym kodzie wyjścia bundlera.

Zestaw testów regresyjnych mechanizmu publikacji obejmuje przerwanie podmiany pliku HTML, zasoby dla otwartych kart, konflikty niezmiennych adresów URL oraz ograniczoną retencję. Uruchom go poleceniem `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Pokrycie historyczne w diagnostyce węzłów {#historical-coverage-in-node-diagnostics}

Odczyt replikacji oddziela zdrową bieżącą kolejkę od pokrycia z okresu przed wprowadzeniem trwałych potwierdzeń odbioru. Rozwiń **History before receipts · coverage and gaps**, aby zobaczyć każdy zaudytowany zakres źródłowy, liczbę sprawdzonych/oczekiwanych wierszy, istniejące i odtworzone rekordy, czas weryfikacji, zachowaną precyzję oraz niedostępną wcześniejszą historię. Widok ten korzysta z tych samych dowodów co polecenie `omnitron node check`; zobacz [procedurę odzyskiwania](./cluster.md#history-before-delivery-receipts).

Gdy zweryfikowane odzyskiwanie zamyka znaną lukę, sekcja szczegółów wyświetla jej wyjaśnienie, czas weryfikacji oraz osobne źródło dowodu. Oryginalny audyt pozostaje dostępny; żadne nierozwiązane ostrzeżenie nie zostaje usunięte przez poprawny odczyt bieżącej kolejki.


### Bieżący podgląd logów i pełna historia {#live-log-tail-and-complete-history}

Karta aplikacji uruchamia się z maksymalnie 200 wpisami logów. Przy użyciu kursora podgląd na żywo odpytuje serwer w dwusekundowych odstępach w ograniczonym oknie do 50 pasujących zdarzeń na zapytanie i przechowuje w przeglądarce do 2000 wierszy. Zapełnione okno jest wyraźnie oznaczone: nagły skok liczby zdarzeń może przekroczyć zakres wyświetlany przez podgląd na żywo. Aby przejrzeć kompletne dane zachowane w bazie, w tym zdarzenia docierające z opóźnieniem i wcześniejszymi znacznikami czasu źródła, użyj historycznego zakresu czasu oraz paginacji. Wskaźniki przechwytywania/dziennika oraz potwierdzenia zapisu w bazie danych opisują trwałe składowanie niezależnie od tego ograniczonego widoku. Prawidłowy wskaźnik pozyskiwania danych nie oznacza, że każdy zapisany wiersz jest obecnie widoczny na ekranie.


### Wydania i bieżące wdrożenia {#releases-and-current-deployments}

Widok **Deployment state** w sekcji Releases oraz w szczegółach stosu łączy bieżący inwentarz projektu z historią wdrożeń. Pokazuje rzeczywistą liczbę uruchomionych i skonfigurowanych aplikacji dla każdego stosu oraz osiągalność węzłów. Ostatnie zarejestrowane wdrożenie jest osobno datowane i podlinkowane. Liczba artefaktów przechowywanych przez kontroler uwzględnia wybrany filtr projektu. Zbudowanie artefaktu nie uruchamia stosu. Administratorzy mogą otworzyć **Releases → Prune**, aby podejrzeć czyszczenie w zakresie projektu lub całego systemu (z ochroną wyborów aktywnych stosów) i potwierdzić usunięcie za pomocą zweryfikowanego skrótu SHA-256 `review` z podglądu. **Releases → Build** (`Project commit` i `Compare with`) oraz przygotowanie wydania po stronie wystawcy walidują pełne identyfikatory Git OID pisane małymi literami (40-znakowy SHA-1 lub 64-znakowy SHA-256), wymagają zgodnych formatów obiektów Git między commitem projektu a bazą porównania i wstrzymują potwierdzenia budowania lub wdrożenia, których kroki zgłaszają `remoteOutcome === 'unconfirmed'`.

**History: test** jest neutralną etykietą historyczną. **Git: no remote branch** opisuje obserwację stanu systemu kontroli wersji z czasu budowania, a nie lokalne wdrożenie. Procesy, które nie poświadczają swojego bieżącego wydania, wyświetlają **Current release not reported**. Nieudane odczyty i nieosiągalne węzły pozostają nieznane. Odświeżenia inwentarza ponownie wykorzystują współdzielony magazyn przestrzeni roboczej; zmiana projektu odrzuca spóźnione odpowiedzi ze starej przestrzeni roboczej.

Zweryfikowane potwierdzenia uruchomienia pojawiają się niezależnie od historii wdrożeń, wraz z pokryciem w podziale na węzły oraz konkretnymi przyczynami brakujących lub sprzecznych dowodów. **Inspect installed files** uruchamia jawne porównanie w trybie tylko do odczytu z zachowanymi archiwami. Akcja wyświetla postęp i utrzymuje swój opatrzony znacznikiem czasu wynik oddzielnie od tożsamości uruchomienia: zmodyfikowane zainstalowane pliki, niejednoznaczne wydania bazowe oraz nieobsługiwane backendy węzłów nie stają się zweryfikowanym działającym wydaniem. Zgodne punkty wejścia są oznaczane jako kontrole częściowe, a nie pełna weryfikacja integralności instalacji.

`omnitron release status <project>` korzysta z tego samego modelu odczytu; dodaj `--inspect-installed`, aby wykonać to samo porównanie plików na dysku na żądanie. Zobacz [Wydania i weryfikacja](./releases.md#understand-what-is-built-and-what-is-running), aby poznać granice dowodowe, format JSON oraz kody wyjścia.

## Zobacz także {#see-also}

- [CLI](./cli.md) — ten sam interfejs operatora z poziomu terminala
- [Dokumentacja usług](./services-reference.md) — wszystkie wywołania RPC używane przez aplikację webową
- [Architektura](./architecture.md) — miejsce aplikacji webowej w systemie
- [Prism](../frontend/prism/index.md) — dostarcza klienta RPC `@omnitron-dev/prism/netron` używanego przez aplikację webową oraz wybrane komponenty interfejsu (większość UI opiera się na MUI)
- [netron-browser](../frontend/netron/browser.md) — bazowy transport RPC w przeglądarce, na którym opiera się klient netron w Prism
