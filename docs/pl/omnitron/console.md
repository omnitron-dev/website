---
sidebar_position: 11
id: "pl/omnitron/console"
slug: "/pl/docs/omnitron/console"
title: "Konsola webowa"
description: "Znajdź właściwą aplikację, analizuj razem gotowość i metryki oraz porównaj widok w Konsoli ze sprawdzeniem tylko do odczytu w CLI."
locale: "pl"
canonicalId: "omnitron/console"
canonicalSha256: "b5590473f3db9f96"
---

# Konsola webowa {#web-console}

Konsola pomaga odpowiedzieć na dwa różne pytania. **Czy proces działa?**
Sprawdź jego instancję i generację. **Czy może obsługiwać ruch?** Zweryfikuj
testy gotowości aplikacji oraz ich ostatnią obserwację.

W zarządzanej przez siebie instalacji najpierw uruchom `omnitron webapp status`. Gdy
Konsola działa, otwórz adres URL podany w tym raporcie i zaloguj się. Skrót
`omnitron webapp open` może również uruchomić tymczasową Konsolę, jeśli jest zatrzymana.
Do sprawdzenia wyłącznie w trybie do odczytu użyj polecenia status.

Ten przewodnik opisuje [Konsolę 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43/apps/omnitron/webapp).
Korzysta ona z tych samych usług Netron RPC co CLI. Wybrany obszar roboczy
oraz Twoje uprawnienia decydują o tym, jakie dane i akcje są dostępne.

## Odczytywanie ostrzeżenia {#read-a-warning}

Zrzuty ekranu wykorzystują przykładowe dane z kompilacji podglądowej Konsoli.
Porównaj stos, gotowość i metryki. Wybierz obraz, aby otworzyć go w pełnym rozmiarze.

<ConsoleGuide hydrate="visible" locale="pl" />

1. W widoku **Sample → staging → Overview** porównaj **Process** i **Health**
   dla `search`. Wszystkie siedem aplikacji działa. Jedna zgłasza ostrzeżenie.
2. Otwórz **search → Overview**. Cztery z pięciu testów kończą się sukcesem. Kolejka indeksowania
   zgłasza 42 oczekujące dokumenty, przy czym najstarszy trafił do niej 35 sekund temu.
3. Otwórz **Metrics**. Od uruchomienia procesu trzy żądania zwróciły kod 5xx.
   Kafelek opóźnień obejmuje 60 sekund, a wykresy pokazują pięć
   minut. Na podstawie samej sumy nie da się określić czasu wystąpienia błędów.
4. Użyj **View logs** w przeglądzie aplikacji, aby zbadać przedział czasu
   wokół ostrzeżenia. Zanim rozważysz restart, sprawdź, czy kolejka
   się opróżnia. Sama liczba nie powie Ci, czy indeksowanie utknęło.

Aby uzyskać drugi widok tego samego stosu, użyj
[kreatora poleceń tylko do odczytu](./cli.md#inspect-one-stack) z projektem
`sample` i stosem `staging`. Jeśli którakolwiek nazwa różni się od bieżącego
celu, najpierw przełącz obszar roboczy.

### Które uruchomienie odczytuję? {#which-launch}

Na karcie lokalnej aplikacji odczytaj **Runtime → Generation** wraz z
uchwytem kontrolera i identyfikatorem procesu. Aplikacja może zachować swoją nazwę po
restarcie. Zanim wyciągniesz wnioski, sprawdź te trzy panele.

| Panel | Co obejmuje odczyt | Co zrobić dalej |
| --- | --- | --- |
| **Overview** | Stan procesu i gotowość są rozdzielne. Raport z innej generacji nie potwierdza tego uruchomienia. | Najpierw przeczytaj ostrzeżenia i błędy. Jeśli raport wygasł lub odświeżenie się nie powiodło, sprawdź znacznik czasu, zanim oprzesz się na wcześniejszych wynikach. |
| **Logs** | Końcówka logów śledzi uchwyt lokalnej aplikacji. Może obejmować wiele uruchomień. | Porównaj czasy z momentem uruchomienia. Użyj **Pause**, aby odczytać stabilne okno, oraz **Refresh logs**, aby pobrać logi jednorazowo. |
| **Metrics** | Agregacja dotyczy lokalnego uchwytu. Historia CPU i pamięci wymaga osobnego uprawnienia. | Wybierz **History**, a następnie **Data**, aby zobaczyć ostatnią, średnią i szczytową wartość. Kreska oznacza brak bieżącej próbki. Zero oznacza zmierzoną wartość zero. |

**View logs** przenosi fokus na kartę Logs. Możesz dodać do zakładek adres URL aplikacji
z parametrem `?tab=logs` lub `?tab=metrics`. Wyszukiwany tekst nie trafia do adresu URL.
Zmiana panelu zatrzymuje odczyty w tle poprzedniego panelu.

## Zakres obszaru roboczego i stosu {#workspace-and-stack-scope}

**Omnitron** pokazuje kontroler i jego lokalne procesy. **Projects** otwiera rejestr. Wybierz projekt, aby pracować z jego stosami, aplikacjami i wdrożeniami. Strony takie jak **Logs** i **Topology** są dostępne w obu obszarach roboczych i wyświetlają odpowiadające im zasoby.

Załóżmy na przykład, że projekty `reports` i `billing` oba uruchamiają aplikację o nazwie `api` w stosie `dev`. Z poziomu systemowego **Overview** otwórz wiersz `reports/dev/api`. Docelowy adres to `/projects/reports/apps/dev/api`. Nagłówek wskazuje projekt, a pozycja **Applications** jest aktywna na pasku bocznym. Przy dostępie do inwentarza nadrzędny element ścieżki nawigacyjnej otwiera listę aplikacji. Udostępniony link, nowa karta i przeładowanie strony wskazują tę samą aplikację. Przycisk Wstecz w przeglądarce wraca do obszaru roboczego, z którego przyszedłeś.

Wybierz **All stacks**, aby zobaczyć pełny inwentarz projektu. Wybierz konkretny stos, aby zawęzić listy, na przykład `/projects/reports/apps?stack=dev`. Szczegóły stosu mają własny adres, taki jak `/projects/reports/stacks/dev`. Wydanie należy do swojego projektu budowania i może mieć obserwacje z kilku stosów. Wybór stosu zawęża te obserwacje i ustawia początkowy cel wdrożenia.

Plakietka obszaru roboczego zlicza stosy projektu. Stopka podsumowuje bieżący zakres. Na wąskich ekranach nagłówek pokazuje samą nazwę stosu. Otwórz selektor, aby przeczytać długą nazwę w całości.

## Spójne rozmieszczenie akcji {#consistent-action-placement}

Poziome elementy sterujące na kartach i w wierszach umieszczają usuwanie na początku, z dodatkowym
odstępem przed zwykłymi poleceniami. Stopki kart skupiają zwykłe polecenia
razem na końcu, a grupy zawijają się na wąskich ekranach. Kontrolki zawierające wyłącznie ikonę
określają swoją akcję i zasób dla technologii wspomagających.

Menu przepełnienia korzystają ze współdzielonego komponentu `RowActions`: najpierw zwykłe polecenia,
a na końcu — za separatorem — polecenia destrukcyjne. Nawigacja klawiaturą zachowuje tę
kolejność, a Escape wraca do elementu wyzwalającego. Okna potwierdzenia umieszczają Anuluj
przed jawnym potwierdzeniem akcji destrukcyjnej. Zmiana kolejności kontrolek nigdy nie usuwa
sprawdzania ról, ograniczeń własności, stanów wyłączenia ani kroków potwierdzenia.

## Jeden model obsługi klawiatury {#one-keyboard-model}

Konsola używa trzech poziomów fokusu: **Konsola → region obszaru roboczego → kontrolka**.
Widoczny pierścień fokusu oznacza aktywną kontrolkę; zaznaczenie plików jest niezależne od
kursora. Paleta poleceń używa tej samej autoryzowanej nawigacji co pasek boczny.
Polecenia klawiaturowe wywołują istniejące akcje i zachowują sprawdzanie uprawnień,
okna potwierdzenia oraz stany wyłączenia.

| Zakres | Klawisze | Akcja |
| --- | --- | --- |
| Konsola | Ctrl/Cmd+K | Znajdź dostępną stronę lub polecenie |
| Konsola | Ctrl/Cmd+/ | Otwórz przewodnik po skrótach klawiaturowych |
| Regiony | F6 / Shift+F6 | Przechodź do przodu / do tyłu między nawigacją, narzędziami, tabelami i obszarami roboczymi |
| Bieżący widok | `/`, R | Ustaw fokus na dostępnym wyszukiwaniu; odśwież bieżący widok |
| Kontrolki | Tab / Shift+Tab | Przechodź między kontrolkami; strzałki obsługują karty i menu |
| Tabele | Up/Down, Home/End, Page Up/Down | Przeglądaj wiersze; Enter otwiera, Space zaznacza, Escape wraca do widoku tabeli |
| Lista plików | Tab / Shift+Tab | Wejdź do panelu na jego liście plików; przełączaj A/B, także na wąskich ekranach |
| Pliki | Escape | Przełączaj między listą plików a jej kontrolkami |
| Lista plików | Shift+Up/Down, Space, Ctrl/Cmd+A | Rozszerz zaznaczenie, przełącz plik, zaznacz załadowane wpisy |
| Pliki | Enter, Left/Right, Alt+Left/Right | Otwórz, katalog nadrzędny/wybrany, historia katalogów |
| Pliki | Ctrl/Cmd+L | Edytuj bieżącą ścieżkę |
| Pliki | F2, F4, F5, Delete | Zmień nazwę, otwórz/edytuj, skopiuj do drugiego panelu, przenieś do kosza |
| Logi | Home | Przejdź do najnowszych wyświetlanych logów |
| Topologia | 0, 1 | Dopasuj graf, przywróć czytelną skalę |

Wejście do panelu plików za pomocą Tab z paska bocznego, klawisza F6 lub fokusu programowego ustawia fokus na
liście plików, tak samo jak wybranie wiersza wskaźnikiem. Tab przełącza wtedy między A i B.
Escape przechodzi do narzędzi panelu, gdzie działa zwykła nawigacja Tab; ponowne Escape
wraca do listy. Kliknięcie pola tekstowego lub selektora celowo zachowuje jego
natywne działanie. F6 przełącza między regionami obszaru roboczego, z pominięciem zagnieżdżonych ścieżek nawigacyjnych.
Opuszcza też wprowadzanie SSH; w oknie dialogowym edytora przełącza karty, narzędzia
i dokument tego okna, nigdy kontrolki w tle. Pozostałe skróty i wpisywanie tekstu pozostają w obrębie tej powierzchni;
Konsola nie przechwytuje wpisywanych poleceń, składania tekstu ani obsłużonych zdarzeń klawiatury.
Okna dialogowe zawieszają polecenia w tle. Zachowany, ukryty obszar roboczy Files lub SSH
nie może wykonywać skrótów dla innej strony.

Paleta poleceń używa komponentu Prism `CommandPalette`; wspólne zachowanie tabel i wyszukiwania
zapewniają komponenty Prism `TableViewport` i `SearchInput`. Nowe sekcje Konsoli powinny korzystać z
tych prymitywów oraz atrybutu `data-keyboard-region` dla istotnych regionów. Istniejące
przyciski wyszukiwania i odświeżania mogą udostępniać `data-console-command`; wyspecjalizowane obszary robocze
rejestrują akcje kontekstowe za pomocą `useConsoleActions`, włączone tylko wtedy, gdy są widoczne.
Unikaj dodawania kolejnego globalnego nasłuchiwania zdarzeń keydown. Wywołanie zwrotne każdego polecenia powinno być
współdzielone z jego kontrolką wskaźnikową, a uprawnienia ponownie sprawdzane na granicy RPC.

## Dowody zależności w topologii {#dependency-evidence-in-topology}

Topologia łączy zmierzony stan procesów i kontenerów ze skonfigurowanymi relacjami.
`OmnitronProject.getTopology` używa tych samych definicji aplikacji, mechanizmu rozwiązywania
infrastruktury, kolejności pierwszeństwa zmiennych środowiskowych i referencji do sejfu stosu co kreator uruchomień.
Diagnostyka tylko do odczytu korzysta z przechwyconych metadanych rozruchowych i plików konfiguracyjnych;
nigdy nie importuje modułów rozruchowych aplikacji ani nie kompiluje kodu źródłowego aplikacji. Metadane
są zachowywane podczas przekazywania między backendami. Gdy przechwycona deklaracja nie jest dostępna,
zależności plikowe i środowiskowe nadal są wyświetlane, a pokrycie oznaczane jest jako niepełne.
Mechanizm wyodrębnia punkty końcowe baz danych, Redis, S3 i zadeklarowanych usług oraz pole `dependsOn`.
Nie jest wymagana osobna konfiguracja grafu. Współdzielone usługi otrzymują połączenia od
każdego konsumenta; zewnętrzne punkty końcowe są osobnymi węzłami o statusie **configured / unknown**
do czasu uzyskania niezależnych dowodów w czasie wykonania.
Lokalny punkt końcowy loopback może zostać dopasowany do współdzielonego kontenera w innym projekcie na
tym samym demonie, gdy jego usługa i opublikowany port jednoznacznie wskazują jednego dostawcę.
Zdalne adresy loopback pozostają na swoim fizycznym węźle; niejednoznaczne dopasowania pozostają
skonfigurowanymi punktami końcowymi. Widok systemowy ogranicza ostrzeżenia o pokryciu dla konkretnych aplikacji do
wyświetlanych aplikacji, podczas gdy widoki projektowe zachowują pokrycie stosu.

Wybierz węzeł i otwórz **Connections**, aby sprawdzić dostawców, konsumentów oraz
klucze konfiguracji ustanawiające każdą relację. Strzałki wskazują od konsumenta do
dostawcy; powiązania własności mają etykietę **Provisioned for**. Przerywane linie zależności opisują
konfigurację, a nie zmierzony ruch sieciowy. Dane uwierzytelniające użytkownika, ścieżki URL, parametry zapytania, fragmenty hash
i poświadczenia nigdy nie trafiają do tej odpowiedzi topologii. Brakujące definicje lub
niedostępne wsparcie backendu powodują wyświetlenie komunikatu o niepełnych danych zamiast
pozornie kompletnego pustego grafu.

Systemowy obszar roboczy łączy aplikacje i kontenery tego demona ze zdalnymi
obserwacjami stosów w obrębie projektów; obszar roboczy projektu zawęża ten inwentarz. To nie jest śledzenie pakietów: arbitralne
połączenia tworzone wyłącznie w kodzie aplikacji nie są wywnioskowane, a bieżąca
konfiguracja może różnić się od stanu procesu, który nie został jeszcze zrestartowany. Zielony
kontener potwierdza zgłoszoną przez niego kondycję, a nie połączenie każdego konsumenta z nim.

CLI zwraca te same dowody:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Pasma konsumentów i dostawców pozostawiają miejsce na połączenia i na wąskich ekranach układają się w jedną
kolumnę. Wybranie węzła wyróżnia jego połączenia; inspektor udostępnia również
reprezentację tekstową. Płaszczyzna sterowania pojawia się raz jako systemowy obszar roboczy,
a nie jako pusty projekt aplikacji. Tożsamość pakietu odróżnia ją od aplikacji użytkownika,
która przypadkiem nosi nazwę `omnitron`.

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
| Dzielenie kodu | `React.lazy()` na stronę; xterm ładuje się z SSH; komponenty Prism używają jawnych podścieżek |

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
  - `pages/` — leniwie ładowane sekcje Konsoli
  - `components/` — współdzielone bloki interfejsu użytkownika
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
grup zadań (**Workspace**, **Delivery**, **Observability**, **Infrastructure**
i **Administration**). Nagłówek udostępnia oznaczony przycisk **Commands**
(`Ctrl/Cmd+K`) oraz menu **Account** wyświetlające nazwę użytkownika i jego rolę, jawny
wybór motywu (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts**
oraz **Sign out**. Demon weryfikuje każdy odczyt lub akcję w momencie wywołania przez Console.
Po zalogowaniu otwórz zasób, używając jego przestrzeni roboczej i nazwy publicznej. Nieprawidłowe lub
nieautoryzowane adresy wyświetlają komunikat o niedostępności z bezpośrednim linkiem do pierwszej
dostępnej strony docelowej bez ponawiania odrzuconych zapytań; zapisane zakładki sprawdzają
uprawnienia oraz istnienie stosów przed przejściem pod dany adres.

| Gdzie | Sekcje | Przykładowe adresy URL |
| --- | --- | --- |
| System | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, Settings oraz Owner recovery | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projekt | Applications oraz Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Oba | Overview, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers oraz Dashboard Builder | `/` oraz `/projects/reports`, `/flows` oraz `/projects/reports/flows`, `/metrics` oraz `/projects/reports/metrics?stack=dev` |

Lokalna aplikacja projektu otwiera się w sekcji **Applications** tego projektu. Zdalne wdrożenie otwiera stos, który je raportuje. Samodzielny proces należy do kontrolera i można go sprawdzić z poziomu systemowego widoku **Overview**. Uprawnienie konta do podglądu procesu oraz uprawnienie do jego uruchamiania lub zatrzymywania są weryfikowane oddzielnie.

## Strona po stronie {#page-by-page}

### Przegląd {#dashboard}

Wybierz projekt i stos, aby zobaczyć jego aplikacje, w tym te obserwowane na
zdalnym węźle. W systemowej przestrzeni roboczej inwentarz obejmuje procesy tego demona.
Podsumowanie zlicza aktywne aplikacje i działające stosy oraz sumuje użycie CPU
i pamięci rezydentnej raportowane dla wybranego zakresu.

Analizuj kolumny **Process** i **Health** łącznie. Aplikacja może być uruchomiona, podczas gdy jej
sonda kondycji zwraca błąd. Stan **Health unknown** oznacza, że kontroler nie ma obserwacji.
Potwierdzone awarie i aplikacje w stanie zdegradowanym pojawiają się jako pierwsze. Użyj pola wyszukiwania
aplikacji (**Filter applications**, klawisz Escape czyści je z zachowaniem fokusu)
wraz z filtrem **Needs attention**, aby zawęzić tabelę. Zatrzymane aplikacje ukrywają
zastępcze wartości zerowe dla CPU, pamięci, czasu działania i liczby restartów; sekcja **Resource distribution**
obejmuje wyłącznie uruchomione aplikacje. Jeśli adres URL wskazuje stos, który już nie istnieje
w projekcie, widok Overview wyświetla ostrzeżenie z przyciskiem **View all stacks**. Sekcja **Metrics**
jest również dostępna bezpośrednio z systemowej przestrzeni roboczej. Przy odpowiednich uprawnieniach
lokalna nazwa otwiera daną aplikację, a nazwa zdalna otwiera stos, który ją zaraportował.

Rozwiń sekcję **Resource distribution**, aby porównać sześć najwyższych odczytów CPU lub pamięci
w bieżącym wyborze. Od wersji Console 0.4.13 tytuł i strzałka współdzielą jeden przełącznik. Użytkownicy klawiatury mogą przenieść na niego fokus klawiszem Tab i przełączać go za pomocą Enter lub spacji. Skala dopasowuje się do największego odczytu. Użycie CPU może przekraczać 100%, gdy
wykorzystywanych jest wiele rdzeni. Nieudane odświeżenie wskazuje źródło błędu i zachowuje
ostatnie dostępne odczyty. Przed pierwszym udanym odczytem inwentarza Console wyświetla
błąd i udostępnia przycisk **Retry**. Okresowe odpytywanie wstrzymuje się, gdy karta przeglądarki jest ukryta.

### Lista i szczegóły aplikacji {#apps-list--detail}

Otwórz sekcję **Applications** w projekcie. Każdy wiersz identyfikuje jedno wdrożenie oraz jego stos, stan procesu, obserwowaną kondycję, instancje, PID, czas działania, użycie CPU i pamięć. Wyszukuj według nazwy aplikacji lub stosu albo filtruj według stanu procesu. Wyczyszczenie tych filtrów przywraca pełny inwentarz w obrębie wybranego stosu.

W przypadku lokalnej aplikacji zakładka **Overview** pokazuje pomiary procesu, zadeklarowane pule procesów oraz testy kondycji. Zakładka **Logs** wyświetla wpisy logów i filtry poziomów, otwierając się bezpośrednio dla wybranego środowiska uruchomieniowego i zachowując poprzednie filtry listy po powrocie. Zakładka **Metrics** wczytuje historię w momencie otwarcia. Operatorzy z odpowiednimi uprawnieniami mogą uruchomić zatrzymaną aplikację, zrestartować lub zatrzymać działającą aplikację albo odświeżyć obserwacje. Każdy wiersz waliduje kwalifikowany uchwyt aplikacji i utrzymuje synchroniczną blokadę wykonywanej operacji na poziomie uchwytu, dzięki czemu wielokrotne kliknięcia na ten sam proces nie duplikują poleceń, a pozostałe wiersze pozostają responsywne; błędy są ograniczane do zakresu tego projektu, stosu i uchwytu. Jeśli polecenie przekroczy limit czasu lub utraci potwierdzenie RPC, Console zaleca sprawdzenie procesu przed ponowieniem próby i odświeża inwentarz zamiast zgłaszać porażkę jako pewnik. Zdalne akcje cyklu życia należą do docelowego stosu.

### Stosy {#stacks}

Widok **Stacks** wyświetla karty dla bieżącego zakresu, w tym status środowiska uruchomieniowego, liczbę działających
i skonfigurowanych aplikacji oraz liczbę węzłów.

Otwórz stos, aby zbadać jego środowisko uruchomieniowe. Podsumowanie pokazuje gotowość, pokrycie
(w tym `X/Y nodes observed`, gdy inwentarz aplikacji jest częściowy),
stan replikacji (oznaczając `Check replication on N node(s)`, gdy węzeł
zgłasza poziom istotności lub ostatni błąd nawet przy aktualnej kolejce) oraz wszelkie zaobserwowane
awarie lub problemy z zachowaniem stanu (`Not ready`). Zakładka **Runtime** wymienia aplikacje i
infrastrukturę wraz z przełącznikiem **Process details**, który utrzymuje kolumny PID, czasu działania
oraz pojedynczej instancji zwinięte do momentu żądania. Zakładka **Releases & history**
leniwie wczytuje dowody uruchomienia i zapisane wyniki po otwarciu oraz odpytuje stan wydania
tylko wtedy, gdy jest aktywne. Zakładka **Configuration** pokazuje deklarację oraz politykę infrastruktury.
Dla operatora z uprawnieniem do zmian ta zakładka nosi nazwę **Configuration & actions**.
Uruchamianie, wdrażanie i zatrzymywanie korzystają ze standardowych ścieżek przeglądu i autoryzacji.

Stos z potwierdzonym, podpisanym zatrzymaniem udostępnia operatorom opcję **Resume installed apps**. Strona szczegółów prezentuje potwierdzenie odbioru każdego celu, potwierdzone aplikacje oraz przyczynę ewentualnego błędu. Po częściowym odzyskaniu lub w przypadku starszego formatu potwierdzenia przycisk **Review new stop…** otwiera inwentarz do ponownego przeglądu. Zobacz [Wznawianie zainstalowanych aplikacji](./projects.md#resume-installed-applications).

Przycisk **Diagnose** na karcie stosu lub na jego stronie szczegółów otwiera raport gotowości
na żądanie. Jest to akcja niezależna od uruchamiania: nigdy nie aprowizuje usług, nie startuje aplikacji,
nie wykonuje poleceń sprawdzania kondycji kontenerów ani nie aplikuje migracji. Wskaźnik postępu
pojawia się natychmiast; wyniki zawierają czas obserwacji, szczegółowe przyczyny oraz
sugerowane dalsze działania. Filtr **Needs attention** ukrywa pozytywnie zweryfikowane testy. Nieudane odświeżenie zachowuje
poprzedni raport i oznacza go jako nieaktualny.

Raport rozróżnia stany **Verified**, **Planned change**, **Blocked** oraz
**Not verified**. Brakujący kontener PostgreSQL może być zaplanowanym utworzeniem;
nazwa należąca do innego stosu lub zajęty port stanowi blokadę. Brakujące obrazy
wymagają pobrania; brakujące nazwane wolumeny zostaną uruchomione jako puste. Brakujące montowania powiązane (bind mounts) blokują
uruchomienie zamiast być traktowane jako gotowy do użycia pusty katalog konfiguracyjny.

Diagnostyka tylko do odczytu korzysta z zapisanych deklaracji startowych i bieżącej statycznej
konfiguracji aplikacji. Brakujące lub zmienione deklaracje pozostają niezweryfikowane. Administratorzy
mogą użyć opcji **Refresh declarations…**, która jawnie importuje zaufany kod projektu
w izolowanych procesach, a następnie powtórzyć diagnostykę. Jest to uprawnienie niezależne
od samego przeglądania raportu.

Pierwsza implementacja sprawdza lokalne wymagania wstępne środowiska Docker. W przypadku stosów zdalnych
waliduje konfigurację i rozmieszczenie, ale jawnie pozostawia wymagania wstępne na hoście docelowym
niezweryfikowane; nigdy nie używa środowiska Docker tej stacji roboczej jako dowodu dla
zdalnego węzła. Użyj diagnostyki w sekcji Nodes oraz polecenia `omnitron infra inspect project/stack`,
aby uzyskać uzupełniające dowody RPC i usług hosta. Poświadczenia bazy danych,
schemat, migracje oraz pomyślne uruchomienie aplikacji pozostają poza zakresem tego sprawdzenia.

Proporcje stosów i aplikacji oznaczają odpowiednio **uruchomione / skonfigurowane** oraz **aktywne /
skonfigurowane wdrożenia**. Projekt z jednym działającym stosem zdalnym
i jednym zatrzymanym stosem lokalnym wyświetla `1/2 stacks`, a sześć aplikacji zadeklarowanych w obu
stosach daje `6/12 apps`. Wybranie wyłącznie stosu lokalnego daje `0/1` i `0/6`.
Stopka i panel główny odczytują stosy oraz aplikacje z tej samej odpowiedzi inwentarza;
opóźnione odpowiedzi nie mogą nadpisać liczników innej przestrzeni roboczej. Nieudane obserwacje
zachowują swoje liczniki wraz ze znacznikiem nieaktualności. Menu przestrzeni roboczej pokazuje łączną liczbę
skonfigurowanych stosów dla nieaktywnych projektów zamiast prezentować nieobserwowany stan jako aktywny.

Karta wydania lokalnego stosu oznacza swój trwały wybór jako **Release for next start**. Otwórz **Deploy
release…**, aby sprawdzić wydanie. Opcja **Prepare release** weryfikuje jego pliki przed oknem
serwisowym. Jeśli deklaracje kandydata są nieobecne lub nieaktualne, administrator
może wybrać **Update declarations…** dla tego wydania i stosu.
Okno dialogowe ponownie sprawdza warunki dopuszczenia po przechwyceniu deklaracji. **Inspect stack** otwiera
docelowy stos, gdy jego bieżące procesy muszą zostać zatrzymane.
Po potwierdzonym zatrzymaniu przycisk **Deploy** uruchamia wybrany kod. Opcja **Use working tree…**
pojawia się dla zatrzymanych stosów lokalnych, które zezwalają na uruchamianie ze źródeł. Uruchamia ona stos
z przypisanego mu katalogu i zmienia wybór dla przyszłych restartów.

W oknie **Review stop…** włącz opcję **Keep infrastructure**, aby zatrzymać wyłącznie
aplikacje. Przycisk potwierdzenia zmienia się na **Stop applications**, a inwentarz
oznacza zachowane zasoby jako **Containers kept**. Gdy ta opcja jest wyłączona,
**Stop stack** usuwa wskazane zasoby **Containers to remove** po zakończeniu działania aplikacji.
Przełączenie trybu odrzuca poprzedni przegląd i pobiera nowy skrót (digest); potwierdzenie
pozostaje wyłączone, dopóki zastępczy przegląd się ładuje, jest niekompletny lub nie jest obsługiwany
przez kontroler. Użytkownik z rolą viewer może przeglądać ten sam inwentarz, ale nie może wykonać żadnego
z tych zatrzymań. Zachowane kontenery pozostają widoczne w diagnostyce środowiska uruchomieniowego nawet wtedy, gdy status
aplikacji to **Stopped**. Żaden z trybów nie czyści wybranego wydania i oba wyłączają
automatyczne wznawianie aplikacji aż do jawnego uruchomienia.

Wybrany identyfikator stanowi intencję uruchomienia. Bieżąca kondycja aplikacji oraz wszelkie dowody
wydania pochodzące od właściciela opisują faktyczne wykonanie. Sam zapis transferu ani sam
wybrany identyfikator nie przesądzają o tym, że każdy działający proces załadował to wydanie.
Zobacz [Przypinanie lokalnego stosu](./releases.md#pin-a-local-stack), aby poznać granice CLI
i odzyskiwania danych.

### Logi {#logs}

Globalna przeglądarka obejmuje lokalne i replikowane logi aplikacji. Wybierz jeden dokładny
uchwyt aplikacji oraz opcjonalnie zdalny węzeł z rejestru. Domyślnie wyświetlany pozostaje
log demona; wybór **All Apps** usuwa ten filtr aplikacji.

Ścieżka **Nodes → Diagnostics → Running on this node → Logs** przekazuje zarówno aplikację,
jak i węzeł z rejestru do widoku `/logs?app=…&node=…`. Działa to także w przypadku aplikacji,
których projekt produkcyjny nie widnieje w rejestrze na maszynie lokalnej. Ta sama diagnostyka
pokazuje werdykt kondycji każdej aplikacji oraz poszczególne testy niezależnie od
statusu procesu: proces działający w trybie online nadal może mieć niesprawną kolejkę pocztową.

Diagnostyka raportuje transport RPC, uwierzytelnianie, aktualność sygnałów heartbeat oraz czasy ponawiania oddzielnie od zaległości replikacji i potwierdzeń. Błędy odczytu zachowują swoją przyczynę, zamiast wyglądać jak pusta kolejka lub niesprawdzony węzeł. Naprawy historyczne prezentują oddzielne liczniki zweryfikowanych i przywróconych wpisów; nieczytelny dziennik uzgadniania pozostaje ostrzeżeniem. Ta sama interpretacja jest dostępna za pomocą polecenia `omnitron node check <id>`; zobacz [diagnostykę operacyjną](./diagnostics.md#rpc-connection-and-replication).

Diagnostyka oddziela kanał replikacji od opcjonalnego przekaźnika telemetrii.
Każdy zaktualizowany węzeł udostępnia swoją obserwację przekaźnika: kontroler może zgłaszać lokalny
agregator bazy danych, natomiast worker jawnie raportuje stan **not applicable** i wskazuje na
trwałą replikację. Brakujący punkt końcowy w starszym backendzie zachowuje status **unavailable**,
podobnie jak błędy uwierzytelniania i łączności. CLI i Console interpretują ten sam
kontrakt; brak danych nigdy nie zamienia się w zmyślony odczyt o pełnej sprawności lub zerowych stratach.

Tryb na żywo odpytuje `OmnitronLogs.streamLogs`, natomiast zakresy czasu i starsze strony korzystają
z `queryLogs`. Oba tryby stosują te same filtry węzła, aplikacji, poziomu i etykiet.
Paginacja historii zamraża obie granice (`from` i `to`) i na każdej stronie ponownie odczytuje wiersz
graniczny; jeśli historia przesunie się pod kursorem, Console wyświetla monit
o odświeżenie zamiast pomijać lub duplikować wpisy. Wyczyszczenie filtrów
zachowuje wybrane parametry URL projektu i stosu. Pola wyszukiwania aplikacji, węzła i treści komunikatu pozostają widoczne. Przycisk **Filters** rozwija etykiety,
poziomy, zakresy czasu oraz polecenie CLI do skopiowania; jego licznik pokazuje aktywne grupy zaawansowanych
filtrów nawet wtedy, gdy panel jest zwinięty. Zwinięcie tego panelu nie resetuje zapytania.
Na wąskich ekranach komunikaty zajmują osobną linię i rozwijają się za pomocą klawisza Enter, spacji lub
wskaźnika, również w przypadku wpisów bez ustrukturyzowanych metadanych. Kolory tekstu i poziomów ważności
dopasowują się do aktywnego motywu jasnego lub ciemnego.
Wyszukiwanie dopasowuje dosłowny tekst komunikatu w zapisanych rekordach. Filtr poziomu dopasowuje każdy wybrany poziom dokładnie — zarówno w widoku na żywo, jak i historycznym. Wybierz `unknown`, aby znaleźć komunikaty, których źródło nie podało rozpoznawalnego poziomu ważności. Aby uzyskać ten sam wybór na zdalnym węźle, użyj `omnitron logs <app> --node <node> --level unknown`. Hierarchiczny filtr CLI, taki jak `--level warn`, uwzględnia również wyższe poziomy ważności. Rozwiń wiersz, aby sprawdzić węzeł źródłowy, ustrukturyzowane metadane oraz — gdy obecny jest `traceId` — przejść bezpośrednio do tego rozproszonego śladu w **Traces** bez utraty bieżących filtrów logów.

Przycisk kopiowania udostępnia polecenie `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
dla wybranego zakresu aplikacji i węzła. Filtry wyszukiwania, poziomu oraz czasu nie są
uwzględniane w tym bazowym poleceniu; flaga CLI `--grep` przyjmuje wyrażenie regularne. Użyj
**Clear filters**, aby wyczyścić aktywne filtry logów bez utraty wybranej
przestrzeni roboczej.

Administratorzy, których rola obejmuje uprawnienia `OmnitronTelemetry.previewReset` oraz
`OmnitronTelemetry.resetHistory`, widzą również przycisk **Reset history** w sekcji **Logs**.
Potwierdzenie wykorzystuje komponent `ReviewDialog` biblioteki Prism z wpisywaną frazą potwierdzającą
(`RESET LOGS` lub `RESET BOTH`) oraz udostępnia opcję **Check audit record** na wypadek
utraty odpowiedzi potwierdzającej, co odpowiada poleceniu [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metryki {#metrics}

Widok **Metrics** wykorzystuje wykresy Prism dla użycia CPU oraz pamięci rezydentnej w oknach 5-minutowym,
15-minutowym i 1-godzinnym. Przedziały agregacji to odpowiednio średnie 10-sekundowe, 30-sekundowe i
1-minutowe. Etykiety czasu używają lokalnej strefy czasowej przeglądarki, a wartości bajtowe
są podawane w jednostkach binarnych (KiB, MiB, GiB). Zużycie CPU nie jest ograniczone do 100%.

W systemowej przestrzeni roboczej karty podsumowują procesy kontrolera. W projekcie zliczają aplikacje w wybranych stosach na podstawie tego samego wykazu co widok **Applications**. Historia zachowuje tożsamość metryki, aplikacji oraz
węzła raportującego. Zdalne aliasy stosów są rozwiązywane na podstawie wdrożeń stosów
oraz rejestru węzłów; pasująca nazwa aplikacji na innej maszynie nie jest
doliczana. Domyślnie wyświetlane są sumy aplikacji; serie procesów potomnych są włączane opcjonalnie i
nie wolno ich dodawać do sum procesu nadrzędnego.

- Wybierz element serii wskaźnikiem lub z klawiatury, aby ją ukryć albo pokazać i bezpośrednio porównać oznaczone źródła CPU oraz pamięci (w tym dostępne kompaktowe odczyty na ekranach urządzeń mobilnych).
- **Data** otwiera przewijaną klawiaturą tabelę z najnowszą wartością, średnią, wartością szczytową, liczbą
  próbek i czasem ostatniej próbki. Średnia oraz wartość szczytowa opisują zwrócone przedziały agregacji, a nie surowe
  ekstrema na poziomie pojedynczych zdarzeń.
- Brakujące przedziały przerywają linię wykresu. Puste okno czasowe i nieudane zapytanie mają odmienne
  stany; nieudane odświeżenia zachowują poprzedni wykres wraz z widocznym ostrzeżeniem.
- **Live** steruje odpytywaniem co 10 sekund. Ręczne odświeżanie pozostaje dostępne. Zmiana
  zakresu lub okna czasowego jednorazowo wczytuje wybrany zestaw danych nawet wtedy, gdy tryb Live jest wstrzymany.
- Pobieranie logów ma jawnie zakres całego demona. Opcjonalny panel **Log store** pokazuje
  skumulowane liczniki dla wszystkich projektów, niezależnie od wybranego okna czasowego.
  Skanowanie magazynu uruchamia się automatycznie tylko wtedy, gdy panel jest rozwinięty, nie częściej niż raz na minutę.
- Administratorzy posiadający uprawnienia `OmnitronTelemetry.previewReset` oraz
  `OmnitronTelemetry.resetHistory` mogą otworzyć **Reset history** z poziomu **Metrics**,
  aby podejrzeć i wyczyścić historię metryk kontrolera (`RESET METRICS` lub
  `RESET BOTH` w `ReviewDialog`), z opcją **Check audit record** dostępną w razie
  nieznanej odpowiedzi.

Użyj widoku [Kreator pulpitów](#dashboard-builder) w dowolnej przestrzeni roboczej, aby tworzyć panele.
Jego wykresy CPU i pamięci korzystają z tych samych przechowywanych obserwacji co strona **Metrics** projektu.

### Topologia {#topology}

Akcja **Workspace** otwiera [edytor docelowej topologii](./topology.md): wersjonowane wersje robocze,
walidację rozmieszczenia, dowody połączeń oraz zatwierdzanie po przeglądzie. Zaakceptowane cele
są oddzielone od konfiguracji wdrożenia i restartów; edytor nie wykonuje migracji
w czasie wykonywania.

`/topology` to diagram wdrożenia budowany na podstawie `OmnitronProject.listStacks`,
`OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`,
`OmnitronDaemon.list` / `status` oraz `OmnitronInfra.listContainers`. Przedstawia on
maszyny, aplikacje, udostępnione usługi oraz bramę wybranego stosu.
Krawędzie oznaczają zadeklarowaną własność lub zależności usług, a nie zaobserwowany ruch
sieciowy. Niepełny odczyt jest wyraźnie oznaczony.

Graf otwiera się w czytelnej skali (100%, gdy mieści się jedna karta), zamiast
zmniejszać całe wdrożenie tak, aby zmieściło się w oknie. Kompaktowe karty Prism pokazują nazwę,
stan oraz kluczowe odczyty; listy procesów, identyfikatory obrazów i pełna konfiguracja
pozostają w inspektorze. Grafy zależności wykorzystują pasy konsumenta i dostawcy z wyraźnym korytarzem trasowania;
na wąskich ekranach przechodzą w układ jednokolumnowy. Grafy bez dowodów zależności
używają zwartej siatki. Inspektor Connections wyjaśnia podstawę każdego powiązania.

Pasek narzędzi zapewnia wyszukiwanie węzłów, widoki grafu i listy, powiększenie, blokadę rozmieszczenia,
tryb pełnoekranowy oraz odświeżanie. Przycisk **Fit graph** pokazuje wszystkie węzły. Kliknij wartość procentową, aby
wrócić do czytelnej skali. Przeciągnij płótno, aby je przesuwać, wykonaj gest uszczypnięcia, aby przybliżyć lub oddalić, albo przytrzymaj
klawisz Ctrl/Command podczas przewijania. Gdy płótno ma fokus, klawisze strzałek przesuwają widok,
`+` i `-` zmieniają powiększenie, `0` dopasowuje cały graf, a `1` przywraca czytelną skalę.
Minimapa ma margines wokół widocznego obszaru i pojawia się wtedy, gdy płótno ma
wystarczająco miejsca — także przy otwartym inspektorze.

Przeciągnij kartę, aby zmienić jej położenie. Karta z fokusem przesuwa się za pomocą klawiszy strzałek. Przytrzymaj
Shift, aby przesunąć ją dalej. Opcja **Lock node positions** zapobiega przypadkowemu przesunięciu.
Położenia utrzymują się między kolejnymi odpytaniami i przeładowaniami strony w tej przeglądarce dla wybranego
projektu i stosu. Przycisk **Arrange nodes** czyści zapisane położenia i przywraca
układ responsywny. Wyszukanie lub wybranie węzła sprowadza go w pole widzenia w
czytelnej skali. Przesunięcie karty zmienia wyłącznie jej pozycję na mapie.

Zadeklarowane połączenia używają odrębnych portów i omijają karty znajdujące się po drodze. Współdzielone
zależności prowadzone są osobnymi ścieżkami. Połączenia między kartami w tej samej kolumnie
wykorzystują wolną przestrzeń obok nich. Szerokie płótna układają grupy wdrożeniowe obok
siebie, natomiast wąskie ekrany prezentują jedną kolumnę. Wybierz węzeł, aby wyróżnić jego bezpośrednie połączenia, lub wybierz **Focus links**,
aby je wyizolować. Otwórz zakładkę **Connections**, aby zobaczyć zapisane dowody. Jeśli karta
zasłania trasę połączenia, jej relacja pozostaje dostępna na tej liście.

Wybranie węzła otwiera inspektor obok grafu w szerokich oknach oraz panel modalny
w wąskich oknach. Zakładki Prism udostępniają dostępne widoki przeglądu, połączeń, konfiguracji, metryk
i logów. Historia użycia CPU i pamięci dla aplikacji lokalnych pochodzi z usługi metryk, a nie
z próbek wymyślanych w chwili otwarcia panelu. Odczyty aktualizują się wraz z odpytywaniem, a zmiana
zakresu czyści poprzedni wybór. Nieznana pojemność hosta nie jest renderowana jako wskaźnik.
Lokalne operacje cyklu życia podlegają uprawnieniom Console; aplikacje zdalne pozostają
zarządzane za pośrednictwem swojego macierzystego stosu.

### Kontenery {#containers}

Widok `/containers` w przestrzeni roboczej Omnitron pokazuje inwentarz Docker
tego kontrolera, w tym kontenery płaszczyzny sterowania oraz kontenery
nieprzypisane. W projekcie widok **All stacks** pokazuje lokalne kontenery
należące do tego projektu oraz odnośniki do jego zdalnych stosów. Wybór
lokalnego stosu zawęża tabelę do przypisanych mu etykiet własności. **Local total**
zlicza wiersze w tym zakresie.

Wybór stosu zdalnego lub klastrowego wyświetla infrastrukturę tylko do odczytu
pogrupowaną według węzłów, z takimi samymi obserwacjami jak na stronie
szczegółów stosu. Każdy dostępny wiersz pokazuje usługę i kontener wraz ze
zgłoszonymi portami, cyklem życia, stanem zdrowia i konfiguracją. Węzeł może
zgłosić pusty inwentarz. Niedostępny inwentarz pokazuje swoje pokrycie oraz
ewentualną zgłoszoną przyczynę. Rozwiń **Configured services**, aby sprawdzić
deklaracje, których stan środowiska uruchomieniowego nie został jeszcze
zaobserwowany.

Bezpośrednie wejście ładuje brakujące lokalizacje stosów za pośrednictwem
współdzielonego magazynu projektu. Nieznane lokalizacje pokazują stan ładowania;
nieudane odczyty wyjaśniają przyczynę błędu i udostępniają ponowną próbę
(Retry). Strona nigdy nie traktuje niedostępnych metadanych stosu jako dowodu na
brak zdalnych stosów. Za ciągłe odświeżanie odpowiada pasek stanu, a
równoległe odczyty współdzielą jedno żądanie.

Inwentarz pokazuje zaobserwowany status, obraz, stan zdrowia, opublikowane porty
oraz zakres. Status **Not reported** nie potwierdza prawidłowego działania.
Logi można sprawdzać bezpośrednio z poziomu wiersza. Uruchamianie,
zatrzymywanie, usuwanie oraz ładowanie logów wiążą każdą mutację z dokładnym
identyfikatorem Docker przeglądanego kontenera (`expectedContainerId`), pokazują
postęp na docelowym kontenerze i zapobiegają jednoczesnym zduplikowanym akcjom,
dzięki czemu nieaktualne kliknięcie nie zadziała na odtworzonym kontenerze. Po
żądaniu zmiany cyklu życia konsola odświeża zaobserwowany inwentarz przed
odblokowaniem kolejnej akcji. Przekroczenie limitu czasu lub rozłączenie RPC
oznacza brak potwierdzenia: operacja mogła się już zakończyć. Konsola
sygnalizuje tę niepewność i nigdy nie ponawia mutacji automatycznie. Jeśli
odświeżenie również się nie powiedzie, tabela zachowuje ostatni inwentarz wraz z
oddzielnym błędem odczytu; sprawdź bieżący stan przed ponowną próbą. Pozostałe
błędy zachowują swoją zgłoszoną przyczynę. Akcje cyklu życia nadal podlegają
rolom i własności. Wskaźnik **Read only** wyjaśnia ograniczenia klastra lub
platformy; najedź na niego lub ustaw na nim fokus, aby poznać przyczynę.

### Wdrożenia {#deployments}

Otwórz **Deployments** w systemowej przestrzeni roboczej, aby zobaczyć transfery i odnotowane uruchomienia we wszystkich projektach. Wybierz projekt lub stos, aby zawęzić tabelę. Odnotowany stos ze znanym właścicielem zawiera odnośnik do stosu tego projektu. Otwórz **Stacks**, aby sprawdzić jego bieżący stan, **Releases**, aby wybrać kompilację, lub **Audit**, aby zobaczyć pełną historię zdarzeń.

Domyślna tabela pokazuje ostatnie odnotowane uruchomienie dla każdego stosu, w
tym jego źródło, aktora i wydanie, jeśli zostały zapisane. Nie stanowi to
dowodu na to, co działa obecnie. Oddzielna tabela starszych aplikacji zachowuje
dawne wpisy, których żądane etykiety wersji i statusy powodzenia nie
potwierdzały wdrożenia artefaktu. Jej dawna ścieżka mutacji jest wyłączona
zarówno w RPC, jak i w konsoli; do wdrażania lub powrotu do poprzedniego wydania
używaj przepływu wydań i stosów.

Obserwacje transferów podążają za wybranym projektem i stosem, w tym za
zaimportowanymi konfiguracjami. Każdy wiersz pokazuje węzeł, aplikację, ostatnią
fazę oraz komunikat diagnostyczny. **Transfer details** ujawnia identyfikator
operacji, czas obserwacji oraz ewentualny identyfikator wydania. Nieaktualna lub
przerwana obserwacja sygnalizuje, że status ukończenia jest nieznany. Starsze
kontrolery mogą zwracać nieprzypisane obserwacje, które mają osobną rozwijaną
listę. Strona żąda wyłącznie widoków dozwolonych dla bieżącego użytkownika. CLI
udostępnia te same obserwacje poprzez `omnitron stack progress`.

### Alerty {#alerts}

Otwórz **Alerts** w nawigacji globalnej, aby przeglądać alerty ze wszystkich
przestrzeni roboczych. Gdy pasek stanu pokazuje liczbę aktywnych alertów, kliknij
ją, aby przejść bezpośrednio do **Active Alerts** pod adresem `/alerts#firing`.
Działa to również z poziomu przestrzeni roboczej projektu. Odnośnik na pasku
stanu wymaga uprawnień do odczytu podsumowania alertów, aktywnych alertów oraz
reguł.

Powiadomienia pulpitowe i dźwiękowe korzystają z uprawnienia do odczytu aktywnych
alertów. Pierwszy pomyślny odczyt zapisuje alerty, które są już aktywne. Kolejne
alerty o ważności równej lub wyższej od wybranej w **Settings** mogą wysyłać
powiadomienia z dowolnej strony, w tym z karty działającej w tle. Odebranie
dostępu lub wylogowanie odrzuca oczekujące odczyty. Nowo autoryzowana sesja
rozpoczyna pracę z własną listą aktywnych alertów.

Lista aktywnych alertów wyświetla maksymalnie 100 najnowszych uruchomionych
alertów wraz z ich ważnością, komunikatem i czasem wystąpienia. Potwierdzony
alert pozostaje na liście do momentu rozwiązania. Jeśli alerty ustąpią przed
otwarciem odnośnika, sekcja poinformuje o braku aktywnych alertów. Potwierdzanie
alertu oraz edycja jego reguły wymagają odpowiednich uprawnień; aktualizacje i
usuwanie reguł przekazują optymistyczne pole `expectedRevision`, dzięki czemu
równoległe edycje kończą się czystym błędem zamiast cichego nadpisania.

Ujednolicona szuflada **Notifications** (zbudowana w oparciu o komponent
`NotificationCenter` z biblioteki Prism) łączy powiadomienia o alertach i
przepływach w jednym kanale oraz synchronizuje prywatne potwierdzenia odczytu
przypisane do konta między kartami za pomocą
`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`
oraz zdarzenia wypychanego `daemon.inbox_changed`. Okna przeglądu korzystają z
komponentu `ReviewDialog` z Prism, dzięki czemu nagłówki i akcje potwierdzenia
pozostają widoczne podczas przewijania długich inwentarzy.

### Potoki {#pipelines}

Otwórz **Pipelines**, aby edytować definicje, oraz **Runs**, aby sprawdzać kroki odnotowanego uruchomienia. Wybrana przestrzeń robocza filtruje definicje według ich bieżących celów, a uruchomienia według celów zapisanych w momencie przyjęcia; możesz wyszukiwać uruchomienia bezpośrednio i sprawdzać oryginalną nazwę automatyzacji każdego uruchomienia obok jego zakresu docelowego. Definicja mająca cele w kilku stosach pojawia się w każdej pasującej przestrzeni roboczej. Starsze potwierdzenie zawierające wyłącznie projekt pojawia się w widoku **All stacks** dla tego projektu. W przerwanym uruchomieniu użyj **Inspect remote receipts**, aby sprawdzić cel, lub **Continue remaining steps**, aby wznowić przejrzaną pracę.

### Ślady {#traces}

`/traces` to przeglądarka śladów rozproszonych o zakresie systemowym, oparta na
`OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` oraz
`OmnitronTraces.getServiceMap`. Przejście z poziomu pola `traceId` wpisu logu
otwiera i ładuje pasujące ślady bezpośrednio jednym zapytaniem, zachowując
kontekst nawigacji. Wywołania RPC listy i mapy usług działają równolegle przez
`Promise.allSettled` w 15-sekundowym cyklu odpytywania (z możliwością ręcznego
odświeżenia przyciskiem na pasku narzędzi lub klawiszem `R`), więc awaria
jednego punktu końcowego wyświetla ostrzeżenie bez czyszczenia drugiego widoku.

Listę ostatnich śladów (do 50 pasujących śladów, stronicowanych przez
`AdminDataTable`) można filtrować według **Service**, **Operation** i **Min
duration (ms)** albo zresetować wszystkie filtry jednym kliknięciem. Rozwinięcie
wiersza śladu otwiera jego hierarchię **SpanWaterfall** pokazującą usługę
każdego odcinka, operację, względny pasek osi czasu, czas trwania oraz znacznik
statusu `ok` / `error`. Obok listy widok **Service Map** zestawia w tabeli
liczbę wywołań ze źródła do celu, średnie opóźnienie oraz odsetek błędów
(podświetlany, gdy wskaźnik błędów przekracza 5%).

### Węzły {#nodes}

`/nodes` — inwentarz węzłów floty. Dla każdego węzła:
- Status, nazwa hosta, znacznik czasu ostatniej aktywności.
- Pasek dostępności (90 dni zielonych/żółtych/czerwonych segmentów — zasilany
  przez `getUptimeBar`).
- Czas ostatniego odnotowanego sprawdzenia kondycji odświeża się wraz ze statusem węzła, niezależnie od wolniejszej agregacji historycznej. Niedostępny odczyt historii zachowuje ostatnie dane dowodowe i wyświetla ostrzeżenie.
- Test łączności SSH.
- Akcje dla węzła: opróżnienie (drain), usunięcie, edycja.
- Edycja hosta, portu SSH, użytkownika lub metody uwierzytelniania węzła czyści każdy wprowadzony szkic poświadczeń SSH i blokuje przycisk **Save** do czasu jawnego wybrania klucza z listy lub hasła dla nowego miejsca docelowego; wykryte klucze nigdy nie są wybierane automatycznie. Zmiana nazwy węzła zachowuje zapisane poświadczenia. Zastąpienie zaszyfrowanego klucza wymaga podania nowego hasła kluczowego lub jawnego zaznaczenia opcji usunięcia zapisanego hasła kluczowego. Utrata dostępu do wykrywania kluczy czyści wyłącznie pola klucza i hasła kluczowego.
- **Diagnose** raportuje uczestnictwo w klastrze, nieprawidłowo działające aplikacje węzła (wygaszając nieaktualne sprawdzenia gotowości zamiast prezentowania starych pozytywnych wyników jako bieżących) oraz operacje odbiorcy ogłaszane przez ten backend; filtry nieprawidłowo działających węzłów zachowują fokus podczas badania diagnostyki w określonym zakresie. Brak danych o uczestnictwie ze starszego demona jest pokazywany jako stan nieznany.

W widoku **Nodes → Managed backend updates** administrator wybiera kompilację i
kolejność serwerów. **Stage from controller catalog** dystrybuuje pasujące
zapieczętowane środowisko uruchomieniowe na każdy serwer. Przygotowanie
natychmiast zwraca odnośnik i pokazuje postęp kwalifikacji. Przed wybraniem
**Apply reviewed plan** przejrzyj kandydata, właściciela oraz cel wycofania dla
każdego serwera. Użytkownicy z uprawnieniami do podglądu mogą ponownie otworzyć
potwierdzenie, aby sprawdzić, co zostało ukończone i gdzie wykonanie zostało
zatrzymane. Zobacz [przekazanie floty](./backend-handoff.md#upgrade-a-fleet-of-managed-backends),
aby poznać szczegóły przygotowywania artefaktów, polecenia CLI oraz odzyskiwanie.

### Kopie zapasowe {#backups}

Otwórz **Infrastructure → Backups** (`/backups`, zakres systemowy), aby sprawdzić
pokrycie kopiami zapasowymi, zapisy archiwów i potwierdzenia operacji bez
uruchamiania mutacji. Strona wymaga co najmniej jednej z operacji:
`OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` lub
`OmnitronBackups.listOperations`. Każda karta ładuje się niezależnie po
otwarciu, zawiera ręczny przycisk **Refresh** i ukrywa poprzednie wiersze w razie
niepowodzenia odczytu:

- **Coverage** (`getBackupStatus`): ostrzeżenia o wstrzymaniu przyjmowania lub
  niepotwierdzonych operacjach, skonfigurowane harmonogramy (następne
  uruchomienie, wynik ostatniego przebiegu, liczba błędów, pominiętych i
  wykluczonych elementów), zaplanowane wykluczenia oraz pokrycie w podziale na
  stosy.
- **Archives** (`listBackups`): tabela z możliwością wyszukiwania według
  pochodzenia, bazy danych, zasobnika lub identyfikatora archiwum wraz z datą
  UTC i rozmiarem, wyraźnie oznaczająca starsze nieodnotowane pochodzenia oraz
  zakres treści obiektów.
- **Operations** (`listOperations`): oczekujące i przejrzane potwierdzenia
  tworzenia/przywracania kopii zapasowych, w tym identyfikatory operacji oraz
  stany `Reviewed · outcome still unknown`.

Wyświetlane zapisy archiwów i nazwy harmonogramów pochodzą z indeksu kontrolera;
nie weryfikują one osiągalności miejsca docelowego ani nie dowodzą gotowości do
przywrócenia. Do mutacji i odzyskiwania operacyjnego używaj
[`omnitron backup`](./cli.md#backups).

### Projekty {#projects}

`/projects` to rejestr projektów o zasięgu systemowym, odświeżany co 15 sekund,
gdy karta jest widoczna, i odzwierciedlany przez przełącznik przestrzeni roboczej
w nagłówku. Wyszukuj zarejestrowane projekty po nazwie lub ścieżce; każda karta
wyświetla nazwę wyświetlaną projektu i identyfikator w rejestrze, liczbę aktywnych
stosów względem łącznej liczby stosów w rejestrze (z rozdzieleniem na główne
i zaimportowane źródła konfiguracji), bezwzględną ścieżkę katalogu, włączone
stosy oraz czas od rejestracji; wybranie karty otwiera przestrzeń roboczą tego
projektu. Edycja wpisów w rejestrze chroni przed nieaktualnym przeglądem zmian,
gdy metadane projektu zmieniają się współbieżnie.

Dostępne akcje zależą od uprawnień `OmnitronProject`:

- **Utwórz projekt** (`reviewProjectCreation` i `createProject`) — generuje
  szkielet zweryfikowanego projektu startowego.
- **Dodaj istniejący projekt** (`addProject`) — rejestruje istniejący katalog
  repozytorium zawierający konfigurację Omnitron (po uprzednim podglądzie za
  pomocą `omnitron init --existing --check`).
- **Importuj stosy** (`importConfiguration`) — dołącza konfiguracje stosów
  z podkatalogów do wybranego projektu.
- **Ustawienia projektu** (`updateProject`) — aktualizuje zarejestrowaną ścieżkę
  repozytorium i wyświetla listę dołączonych konfiguracji stosów.
- **Usuń projekt** (`removeProject`) — wyrejestrowuje projekt bez usuwania
  jakichkolwiek plików z dysku. Usunięcie pozostaje wyłączone zawsze, gdy
  `runningStacks > 0`, dopóki wszystkie uruchomione stosy w tym projekcie nie
  zostaną zatrzymane.

### System {#system}

Otwórz `/system`, aby sprawdzić hosta uruchamiającego demona. **Host** wybiera połączonego demona lub węzeł dodany do sieci mesh, jeśli Twoja rola zezwala na zdalne odczyty. Wybrany węzeł i karta szczegółów znajdują się w adresie URL. Każdy odczyt identyfikuje raportującego hosta, czas pobrania oraz czas trwania. Tryb **Live** odpytuje co pięć sekund, gdy karta jest widoczna. Wstrzymaj go, aby porównać wartości, lub użyj **Odśwież migawkę systemu**, aby wykonać jedną obserwację.

W wersji Omnitron 0.4.15 **Sprawdź pamięć masową** otwiera odczyty sprzętowe, gdy wybrany host zgłasza usterkę. Na karcie **Pamięć masowa** stan sprzętu oraz pojemność systemu plików pozostają widoczne niezależnie. Możesz sprawdzić, ile elementów kopii lustrzanej jest zsynchronizowanych, nawet gdy system plików ma dużo wolnego miejsca. Zobacz [Diagnozowanie zdegradowanej kopii lustrzanej](diagnostics.md#host-storage-health).

Kontroler wysyła do wybranego węzła żądanie o jego własną migawkę przez uwierzytelnioną sieć mesh. Obie strony muszą obsługiwać ten odczyt. Jeśli starszy węzeł odrzuci poświadczenie sieci mesh, strona wskazuje nazwę węzła oraz uprawnienie do sprawdzenia. Użytkownik z rolą `viewer` może wybrać węzeł. Poświadczenie węzła może odpowiadać wyłącznie za własnego hosta.

Obciążenie CPU, zadeklarowana pamięć, najbardziej zapełniony punkt montowania oraz przepustowość sieci dzielą zwięzłe podsumowanie. **Przegląd** obejmuje czas działania hosta i demona, pamięć procesu, zgłoszoną wersję kompilacji oraz rozwijane obciążenie poszczególnych rdzeni. **Pamięć masowa** zawiera listę wszystkich zgłoszonych punktów montowania według stopnia wykorzystania wraz z dostępnymi bajtami. **Sieć** zawiera listę zgłoszonych interfejsów zewnętrznych z obiema rodzinami adresów IP oraz prędkością łącza. Na zaktualizowanych węzłach równorzędnych szybkość agreguje aktywne interfejsy zewnętrzne, gdy tylko próbki są dostępne. Starsze węzły raportują swój pierwotny zakres próbkowania sieci.

Częściowa migawka wymienia każdy brakujący kolektor oraz przyczynę jego braku. Niedostępny węzeł równorzędny zachowuje własną ostatnią obserwację wraz z ostrzeżeniem. Przełączenie hosta czyści poprzedni odczyt. Migawka starsza niż 15 sekund jest oznaczana jako nieaktualna. Zegar zdalny wyprzedzający czas lokalny o ponad 15 sekund jest raportowany osobno. CLI oraz agenci mogą uzyskać tę samą migawkę za pomocą `omnitron --json system --node <id>`.

### Kreator pulpitu {#dashboard-builder}

Otwórz `/dashboard-builder`, wybierz pulpit, a następnie kliknij **Edytuj układ**. Opcja **Dodaj panel** pozwala wybrać liczbę aplikacji i sumy zasobów, zachowaną historię CPU lub pamięci, awarie i restarty, środowisko uruchomieniowe kontrolera albo wyzwolone alerty. Ustaw tytuł, szerokość oraz opcjonalną dokładną nazwę aplikacji. Panel aplikacji podąża za wybranym projektem i stosem. Panele kontrolera jawnie określają swój zakres.

Użyj opcji panelu, aby go edytować, przesunąć wcześniej lub później (w tym
bezpośrednich przesunięć z klawiatury z ochroną przed konfliktami przy
współbieżnych edycjach układu) albo go usunąć. Akcje te działają z poziomu
klawiatury. Na wąskich ekranach karty układają się w jedną kolumnę. Akcja
**Dane** na wykresie otwiera dokładne obserwacje stojące za nim. Wykresy
historyczne korzystają z zachowanych próbek z ich oryginalnymi znacznikami czasu.
Brakujące próbki pozostawiają luki. Niedostępne źródło lub brakujące uprawnienie
pojawia się na panelu, którego dotyczy problem. Nieudane żądanie alertów nie może
zamienić się w zerową liczbę.

Gdy tryb **Live** jest wstrzymany, wybranie innego źródła danych lub okna historii odczytuje je jednorazowo. **Odśwież** żąda kolejnej obserwacji.

**Opcje pulpitu → Ustawienia** zmienia nazwę, interwał odświeżania oraz okno historii. **Nowy pulpit** tworzy pustą tablicę. **Duplikuj** tworzy niezależny układ. **Eksportuj układ** i **Importuj układ** przenoszą wersjonowany plik JSON między przeglądarkami. Importy walidują układ i tworzą osobny pulpit. Edycje układu są zapisywane w tej przeglądarce. Jeśli magazyn przeglądarki odmówi zapisu, wyeksportuj układ sesji przed zamknięciem. Dokument zawiera definicje paneli i filtry. Pomiary oraz uprawnienia pochodzą z docelowej konsoli Console.

### Ustawienia {#settings}

`/settings` wykorzystuje cztery karty Prism dla zalogowanego konta oraz
lokalnych dla przeglądarki preferencji alertów:

- **Ogólne** — wyświetla bieżący profil konta (nazwa użytkownika, nazwa
  wyświetlana, rola, identyfikator użytkownika) wraz z kartą **Środowisko
  uruchomieniowe backendu** (`BackendRuntimeCard`).
- **Bezpieczeństwo** — samoobsługowa zmiana hasła walidowana po stronie klienta
  za pomocą `consolePasswordError` przed wywołaniem `OmnitronAuth.changePassword`.
- **Sesje** — wyświetla aktywne sesje z `OmnitronAuth.getActiveSessions`,
  oznacza sesję `current`, unieważnia pojedyncze sesje inne niż bieżąca przez
  `OmnitronAuth.signOut` i udostępnia akcję **Unieważnij wszystkie pozostałe**,
  gdy aktywna jest więcej niż jedna inna sesja.
- **Powiadomienia** — lokalne dla przeglądarki (`localStorage`) przełączniki
  powiadomień na pulpicie (żądające uprawnienia `Notification` w przeglądarce po
  włączeniu), alertów dźwiękowych oraz minimalnego progu ważności
  (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Wybór motywu (**Jasny**, **Ciemny**, **Użyj motywu systemowego**) znajduje się
w menu **Konto** w nagłówku, a nie na osobnej karcie Ustawień.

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
czyści go i wywołuje `OmnitronAuth.signOut({ sessionId })`. Metody `signIn`,
`validateToken`, `validateSession`, `refreshSession` oraz `signOut` deklarują
anonimowy dostęp transportowy. Identyfikatory sesji pozostają poświadczeniami
typu bearer; uwierzytelnione wylogowanie dodatkowo sprawdza własność.

## RBAC w interfejsie użytkownika {#rbac-in-the-ui}

Aplikacja webowa wykorzystuje trzy role ludzkie demona (`viewer`, `operator`, `admin`) poprzez `OmnitronAccess.describe()`. Odpowiedź jest budowana na podstawie aktywnych dekoratorów RPC i reguł autoryzacji. W przeglądarce nie ma niezależnie utrzymywanej macierzy ról.

| Obszar | Zachowanie |
| --- | --- |
| Nawigacja i chronione strony | Wyświetlane tylko wtedy, gdy przyznano uprawnienie do wspierającej metody odczytu (`/audit` wymaga zarówno `OmnitronAudit.available`, jak i `OmnitronAudit.list`; projektowy widok `/pipelines` wymaga `OmnitronPipelines.listWorkspace`; `/backups` wymaga dowolnego uprawnienia odczytu `OmnitronBackups`) |
| Kontrolki mutacji i okna dialogowe | Ukrywane, gdy brakuje odpowiedniej możliwości RPC |
| Dostęp | Pokazuje przyznane metody bieżącego konta; kontrolki kont administratora wymagają własnych uprawnień |
| Przestrzeń robocza SSH | Tylko dla administratora, z weryfikacją aktywnej sesji i własności przy każdej operacji |
| Ustawienia | Preferencje bieżącego konta/sesji oraz zmiana hasła |

`useAccess()` i `Can` korzystają z typowanych możliwości `service.method`; `AccessBoundary` używa punktu wejścia uwierzytelniania Prism działającego wyłącznie jako strażnik. Brakująca lub nieudana weryfikacja nie przyznaje żadnych uprawnień. Demon niezależnie egzekwuje każde żądanie. Zobacz [Dostęp do Console](./access.md), aby poznać ograniczenia i punkty rozszerzeń.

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

Kanały są walidowane względem `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'` itd. — nieznane nazwy zwracają `400 Bad Request`), a `unsubscribe()` nie przyjmuje argumentów, ponieważ zwalnia subskrypcję wywołującego węzła równorzędnego. Konsola używa dwóch transportów dla jednego interfejsu Netron API. Typowane wywołania, takie jak `OmnitronLogs.queryLogs` i `OmnitronNodes.getKernelRollout`, korzystają z transportu HTTP pod `/netron/` (rozróżniając niejednoznaczne przerwania transportu od potwierdzonych błędów za pomocą `isLostRpcAcknowledgement` z `@omnitron-dev/omnitron/dto/services`). Zdarzenia wypychane (push) wykorzystują transport WebSocket pod `/ws`. Przeglądarka uwierzytelnia swojego równorzędnego klienta Netron i subskrybuje poprzez `OmnitronEvents`.

Aplikacja webowa subskrybuje za pośrednictwem pojedynczego klienta
`DaemonWsClient` (`src/netron/ws-client.ts`), który zasila współdzielony magazyn
czasu rzeczywistego. Pasek stanu utrzymuje subskrypcję przez cały czas pracy
uwierzytelnionej konsoli Console, w tym przy bezpośrednim wejściu do sekcji
Dostęp, Pliki lub Terminal. Subskrypcje stron współdzielą to samo połączenie;
opuszczenie strony nie rozłącza paska stanu.

**Live** oznacza, że zarówno uwierzytelnienie, jak i subskrypcja zdarzeń
zakończyły się powodzeniem. **Polling** oznacza, że mechanizm push jest
niedostępny, a aktualizacje dostarcza ograniczone odpytywanie. Zwolnienie
ostatniego konsumenta natychmiast resetuje stan połączenia; poprzednio
połączona strona nie może pozostawić po sobie nieaktualnego wskaźnika Live.
Wylogowanie oraz unieważnione sesje zamykają swoje subskrypcje. Zasady te
mają zastosowanie do każdej autoryzowanej roli.

## Tryby budowania i uruchamiania {#build--run-modes}

### Tryb deweloperski {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klient RPC używa względnego `baseUrl`, więc serwer deweloperski Vite pełni dla niego rolę proxy do daemona (zobacz `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP daemona) oraz `/ws` → transport WebSocket Netron daemona na porcie `:9802`. Daemon musi być już uruchomiony (`omnitron up`).

Serwer deweloperski celowo działa na porcie `9810`, poza zakresem `9800`–`9803`. Dawniej próbował zająć port `9802` — port WebSocket daemona — przez co nie mógł się uruchomić, gdy działał daemon, z którym miał się komunikować, a jego własne proxy `/ws` wskazywało na niego samego. Zaloguj się tym samym kontem, którego używasz w wersji produkcyjnej — migracja `001_initial_schema` przy pierwszym uruchomieniu daemona tworzy pojedynczego użytkownika `admin` z hasłem `admin`, które przed wystawieniem usługi na zewnątrz trzeba zmienić w Settings → Security. Dopóki te domyślne dane logowania pozostają w użyciu, Console przy uruchomieniu ogranicza nasłuch do interfejsu loopback. Węzeł master odmawia publicznej rejestracji TCP/HTTP/WebSocket, dopóki weryfikacja poświadczeń nie potwierdzi, że domyślne dane nie są już akceptowane; niedostępność tej weryfikacji również blokuje publikację.

### Wersja produkcyjna {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Skompilowany pakiet trafia do katalogu `webapp/dist/`. **Nie** jest on serwowany bezpośrednio przez daemona — polecenie `omnitron webapp start` uruchamia kontener `omnitron-nginx`, który montuje `dist/`, serwuje go na porcie `:9800` i działa jako reverse proxy dla `/netron/*` do nasłuchiwacza HTTP daemona (`:9801`) oraz dla `/ws` do jego transportu WebSocket (`:9802`).

Działający kontener nginx może odczytywać ten katalog bezpośrednio. Do walidacji w czasie, gdy Console obsługuje ruch, użyj [izolowanego budowania](#publishing-console-updates) z katalogu głównego repozytorium Omni. Katalog wyjściowy musi być nowy.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Gdy zmiana dodaje usługi RPC, aktywuj backend i frontend razem. `OmnitronAccess` i `OmnitronTerminal` są rejestrowane podczas uruchamiania węzła master; samo skopiowanie zasobów przeglądarkowych ich nie aktywuje. Zaplanuj restart daemona z uwzględnieniem nadzorowanych obciążeń, zweryfikuj nowe usługi przez CLI, a następnie przełącz serwowane zasoby. Zachowaj poprzedni frontend na potrzeby ewentualnego wycofania zmian.

Przed restartem zapisz status każdej aplikacji oraz stan procesów potomnych, a nie tylko łączną liczbę aktywnych instancji. Sprawdź, czy natywne pliki wykonywalne nadal istnieją, czy zainstalowany graf zależności rozwiązuje właściwą instancję Titan oraz czy niezmienne testy środowiska uruchomieniowego kończą się pomyślnie. Długo działające procesy mogą pozostawać zdrowe nawet wtedy, gdy ich zależności na dysku staną się niekompatybilne z ponownym uruchomieniem.

Zachowaj poprzedni backend, frontend, konfigurację, spójną migawkę bazy danych, pliki blokady oraz rzeczywiste artefakty zależności. Sama rewizja źródeł ani manifest skrótów nie wystarczą do odtworzenia niezarchiwizowanego środowiska uruchomieniowego powiązanego z katalogiem roboczym. Nie podmieniaj starego skrótu integralności eksperymentu, aby dopuścić nowe zależności; zarejestruj osobną kontynuację i zachowaj jej wcześniejsze wyniki.

Po aktywacji zweryfikuj efektywne uprawnienia poleceniem `omnitron access show`, porównaj każdy wcześniej działający proces ze stanem bazowym i sprawdź kondycję aplikacji oprócz samego statusu procesów. Przetestuj widoki administratora, operatora i obserwatora, unieważnianie sesji oraz niezależnie zweryfikowane połączenie SSH. Upewnij się, że zmiany zaufania i zdarzenia cyklu życia terminala pojawiają się w dzienniku Audit. Po weryfikacji usuń tymczasowe konta testowe i zamknij powłoki testowe.

### Otwieranie aplikacji webowej {#open-the-webapp}

| Polecenie | Działanie |
| --------- | --------- |
| `omnitron webapp build` | Kompiluje pakiet (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Uruchamia kontener `omnitron-nginx` serwujący pliki statyczne i bramę (`-f`/`--force` odtwarza kontener) |
| `omnitron webapp stop` | Zatrzymuje i usuwa kontener nginx |
| `omnitron webapp status` | Informuje, czy kontener konsoli działa i jest zdrowy |
| `omnitron webapp open` | Otwiera działającą aplikację webową w przeglądarce systemowej (najpierw ją uruchamia, jeśli jest zatrzymana) |

Wszystkie polecenia cyklu życia Console obsługują flagę `--json`, zwracając jeden ustrukturyzowany wynik bez opisów postępu. Niepowodzenie kolejnego kroku po udanym uruchomieniu jest raportowane jako `outcome: "applied"`, zamiast sugerować, że Console została ponownie zatrzymana. Użyj `omnitron --json webapp status`, aby sprawdzić zaobserwowany stan kontenera; zobacz [Wyjście CLI i wyniki cyklu życia](./cli.md#webapp-console-ui).


## Przełącznik projektów {#project-switcher}

Nagłówek wyświetla przestrzeń roboczą wskazywaną przez bieżący adres URL. Użyj menu przestrzeni roboczej, aby wrócić do projektu. Otwarcie odnośnika do innego projektu przenosi Cię do właściciela zasobu, nawet w nowej karcie. Przycisk Wstecz w przeglądarce przywraca poprzedni adres wraz z jego filtrem stosów.

## Puste i niedostępne dane {#empty--error-states}

Zakończona inwentaryzacja bez żadnych wpisów wyświetla stan pusty. Błąd początkowego odczytu wyświetla komunikat błędu oraz akcję ponowienia. Gdy odświeżenie zakończy się niepowodzeniem po wcześniejszym sukcesie, strony zachowujące ostatnią obserwację oznaczają ją jako nieaktualną. Odmowa dostępu czyści chronione odczyty w danym widoku. Opóźniona odpowiedź z poprzedniego widoku nie może ponownie go wypełnić. Przed ponowieniem sprawdź bieżącą przestrzeń roboczą i uprawnienia.

## Charakterystyka wydajności {#performance-characteristics}

- **Dzielenie kodu (Code-splitting)** — każda strona jest ładowana leniwie przez `React.lazy`.
- **HMR** — Vite + SWC; natychmiastowe przeładowanie w trybie deweloperskim.
- **Odpytywanie + push** — strony odpytują daemona cyklicznie, a współdzielony magazyn czasu rzeczywistego `zustand` nakłada wypychane zdarzenia; brak warstwy pamięci podręcznej TanStack/React Query. Hooki `usePolledResource` i `usePollingEffect` wiążą odpytywanie w `useLayoutEffect` (aktualizując referencje wywołań zwrotnych dopiero po zatwierdzonych renderowaniach), dzięki czemu React `<Suspense>` odłącza timery i wstrzymuje odczyty w tle, gdy widok jest zawieszony lub ukryty, a zamontowane czytniki inwentarza pozostają dostępne podczas odpytywania w fazie układu.
- **WebSocket** dla subskrybentów `OmnitronEvents` — jedno gniazdo `DaemonWsClient` na kartę.

## Dodawanie nowej strony {#adding-a-new-page}

1. Umieść stronę w katalogu `src/pages/` i zarejestruj jej leniwą trasę w `src/routes/index.tsx`.
2. Zadeklaruj zakres systemowy lub projektowy strony, wymagane uprawnienia RPC oraz obsługę filtra stosów w `src/routes/navigation.tsx`. Pasek boczny, paleta poleceń i strażnik tras odczytują tę samą definicję. Do linków prowadzących do zasobów używaj współdzielonego kreatora adresów URL przestrzeni roboczej.
3. Odczytuj dane przez typowaną usługę Netron w `src/netron/client.ts`. Wykorzystuj współdzielony inwentarz dla danych projektu oraz `usePolledResource` dla niezależnie odświeżanych odczytów.
4. Przetestuj bezpośrednie wejście na adres, przełączanie przestrzeni roboczej oraz rolę o najniższych uprawnieniach, która może korzystać ze strony.

## Antywzorce {#anti-patterns}

- **Przechowywanie sekretów w `localStorage`.** Przechowuj tam wyłącznie token uwierzytelniający; właściwym miejscem dla rzeczywistych sekretów jest usługa `OmnitronSecrets` daemona.
- **Odpytywanie zamiast subskrypcji.** Jeśli `OmnitronEvents` już emituje zmianę, użyj tego mechanizmu — oszczędza to daemonowi wielu zapytań RPC.
- **Omijanie `AuthGuard`.** Każda chroniona trasa powinna znajdować się wewnątrz komponentu `<AuthGuard>`; doraźne sprawdzanie uwierzytelniania na poszczególnych stronach z czasem się rozjeżdża.
- **Bezpośrednie wywoływanie daemona przez `fetch`.** Korzystaj z typowanych proxy usług z `src/netron/client.ts` — przekazują one token bearer i zapewniają pełne typowanie end-to-end na podstawie DTO daemona.

## SSH i administracja rolami {#ssh-and-role-administration}

[Przestrzeń robocza SSH](./terminal.md) zapewnia niezależne karty terminala, widok podzielony, wyszukiwanie, podgląd wklejanego tekstu oraz wspólny cykl życia CLI/backendu przez Xec. Jest ładowana leniwie i po pierwszym użyciu pozostaje zamontowana podczas nawigacji.

[Dostęp](./access.md) prezentuje politykę działającego daemona każdej roli ludzkiej. Administratorzy mogą tworzyć konta, zmieniać role i unieważniać sesje. Zmiany kont i odpowiadające im wiersze audytu są zatwierdzane razem; zapytania o katalog kont nigdy nie zwracają skrótów haseł ani sekretów uwierzytelniania dwuskładnikowego.

## Kompaktowa nawigacja i przewijanie {#compact-navigation-and-scrolling}

Strony konsoli korzystają z pojedynczej ścieżki okruszków (breadcrumb) do wskazywania lokalizacji i nawigacji. Ukryty nagłówek pierwszego poziomu oraz tytuł karty przeglądarki zachowują nazwę strony na potrzeby ułatwień dostępu. Nadrzędne elementy ścieżki używają routingu po stronie klienta, dzięki czemu przechodzenie między sekcjami zachowuje zamontowane przestrzenie robocze i ich sesje SSH. Akcje strony pozostają obok ścieżki, a nagłówki treści nadal identyfikują karty i podsekcje.

Aktywny element paska bocznego wskazuje sekcję będącą właścicielem otwartego zasobu. Nadrzędne okruszki prowadzą do wykazów, które operator może odczytać. Przycisk Wstecz w przeglądarce przywraca stronę odsyłającą wraz z jej pierwotną przestrzenią roboczą i filtrem.

Powłoka aplikacji zajmuje cały dostępny obszar widoku. Jej nagłówek, nawigacja i pasek stanu pozostają w obrębie okna, podczas gdy zwykłe strony przewijają się w obszarze głównym. Panele SSH i płótno topologii mają własne wewnętrzne przewijanie. Pasek stanu stopniowo ukrywa drugorzędne szczegóły na wąskich ekranach, zachowując informacje o połączeniu i kondycji aplikacji. Tokeny motywu Prism dostarczają kolory tła, tekstu, kursora i zaznaczenia terminala.


### Informacje zwrotne dla operacji {#feedback-for-operations}

Zadania uruchamiane przez użytkownika reagują natychmiast w miejscu wywołania akcji. Współdzielony w konsoli komponent `OperationStatus` wyświetla nazwę operacji, istotny kontekst oraz czas oczekiwania; przyciski ładowania MUI zapobiegają wielokrotnym wysłaniom. Po dziesięciu sekundach status wyraźnie informuje, że nadal oczekuje na potwierdzenie. Są to wskaźniki oczekiwania, a nie szacunki postępu. Czytniki ekranu otrzymują status operacji bez odczytywania aktualizacji co sekundę; preferencje ograniczonego ruchu są respektowane.

Z tego mechanizmu informacji zwrotnej korzystają: nawiązywanie i zamykanie połączeń SSH, otwieranie i zapisywanie plików, sterowanie transferami, zmiany kont i ról, importy stosów, odczyty/plany/zmiany topologii, zapisywanie definicji automatyzacji, czyszczenie wydań oraz ręczne odświeżanie węzłów. Błędy pozostają w oknie dialogowym lub przestrzeni roboczej, w której zlecono operację. Mutacje nie są automatycznie ponawiane. Przekroczenie limitu czasu żądania nie może być przedstawiane jako dowód, że zdalna operacja zakończyła się niepowodzeniem lub została anulowana.

Podczas odświeżania w tle bieżący autoryzowany widok może zachować ostatni pomyślny odczyt. Jawne odświeżenie pokazuje własny stan oczekiwania. Transfery zachowują postęp w bajtach i plikach pochodzący z demona; wysyłanie oczekujące na publikację nie oznacza zakończenia operacji wyłącznie dlatego, że wszystkie bajty zostały już przesłane.

Kontrakt projektowy dla każdej nowej akcji jest taki sam: natychmiastowe potwierdzenie przyjęcia, zgodny z prawdą stan oczekiwania, potwierdzony wynik albo błąd umożliwiający podjęcie działania oraz szczegóły na żądanie. Główną informację zwrotną należy umieszczać obok kontrolki inicjującej; należy unikać zduplikowanych banerów i okien dialogowych. Nieznany stan zakończenia jest odrębnym stanem, nigdy sukcesem ani zmyśloną wartością procentową. Fokus klawiatury i dostępne komunikaty o stanie są integralną częścią akcji, a nie dodatkowym trybem interakcji.

CLI i agenci muszą otrzymywać te same kategorie wyników oraz identyfikatory diagnostyczne co konsola. W protokole HTTP RPC stabilne kody numeryczne błędów rozróżniają odmowę dostępu (403), utratę tożsamości (401), konflikty (409) oraz niedostępność organu autoryzującego (503). Ani wskaźnik ładowania, ani angielski komunikat błędu nie stanowią kontraktu automatyzacji.

### Odczytywanie rozwiniętego zdarzenia dziennika {#reading-an-expanded-log-event}

Rozwinięte zdarzenie stanowi kontynuację wybranego wiersza na jednej powierzchni, z wąskim akcentem poziomu ważności i wyrównanym kontekstem oddzielonym cienkimi separatorami. Komunikaty wielowierszowe zachowują podziały wierszy, a długie tokeny zawijają się w obrębie obszaru widoku. W wąskich oknach komunikat przenosi się poniżej czasu, nazwy aplikacji i poziomu, a pola metadanych układają się pionowo.

Naciśnięcie klawisza **Enter** lub **Spacja** na wierszu rozwija go. **Escape** zwija zdarzenie i przywraca fokus na element sterujący rozwijaniem. Pola aplikacji, czasy zdarzenia i przechwycenia, strumień źródłowy, ślad (trace) i etykiety pozostają czytelne bez otwierania karty JSON. Opcja **Surowe zdarzenie** udostępnia kompletny oryginalny rekord, w tym sekwencję przechwycenia i metadane odbioru. **Kopiuj JSON** kopiuje ten rekord, a w razie błędu schowka udostępnia tekst możliwy do zaznaczenia.

### Tabele, filtry i nakładki {#tables-filters-and-overlays}

Współdzielone komponenty `Table` i `AdminDataTable` z biblioteki Prism zamykają przewijanie poziome wewnątrz `TableViewport`. Przeniesienie fokusu na nazwany obszar tabeli umożliwia przewijanie za pomocą klawiatury; wiersze z `onRowClick` obsługują również klawisze Enter i Spacja bez przechwytywania zagnieżdżonych odnośników czy przycisków. Paginacja pozostaje poza przewijanymi wierszami i zmienia swój układ, gdy jej kontener jest wąski. Właściwość `maxHeight` ogranicza wysokość wierszy, a nie paginacji. Konsola nadaje szerokim tabelom operacyjnym minimalną czytelną szerokość zamiast ściskać ich kolumny w oknie.

Audyt to dostępna wyłącznie dla administratorów historia akcji płaszczyzny sterowania obejmująca wszystkie projekty; selektor przestrzeni roboczej jej nie zawęża. Filtry zasobu, akcji i aktora są jawne. Każdy wiersz pokazuje zwięzły znacznik czasu, akcję, wynik oraz aktora. Rozwiń go kliknięciem albo klawiszem Enter lub Spacja, aby odczytać dokładny czas, zasób, pochodzenie oraz ustrukturyzowane szczegóły za pomocą tego samego mechanizmu renderowania pól co w dziennikach aplikacji. Klawisz Escape zwija szczegóły. Długie identyfikatory zawijają się w obrębie wiersza.

Odznaki aktorów zachowują rozróżnienie między **Klient lokalny** (`omnitron-local`, CLI lub MCP dopuszczone przez prywatne gniazdo Unix), **System** (własna akcja demona), **Usługa** (inny podmiot płaszczyzny sterowania) oraz **Użytkownik** (konto w konsoli). Pełna zapisana tożsamość pozostaje dostępna w szczegółach; odznaka nie wymyśla nazwy użytkownika ani nie łączy odrębnych podmiotów.

Opcja **Wczytaj starsze** zamraża widoczną stronę i podąża za identyfikatorem ostatniego wpisu. Serwer porządkuje wpisy o tym samym znaczniku czasu według identyfikatora i porównuje znaczniki czasu wewnątrz bazy PostgreSQL, dzięki czemu niższa precyzja znaczników czasu w JavaScript nie może pominąć rekordów. **Wznów** lub **Odśwież** przywraca najnowszą stronę. Usunięty kursor wymaga odświeżenia; niedostępna historia nie jest przedstawiana jako pusta, poprawna ścieżka audytu. Ustrukturyzowane szczegóły mają ograniczony rozmiar, a dane uwierzytelniające są maskowane zarówno podczas zapisu, jak i odczytu, w tym w zagnieżdżonych tablicach ze starszych rekordów. Historyczne symbole zastępcze `[object]` nie pozwalają odzyskać informacji, które nigdy nie zostały zapisane.

Sekcja dostępu wykorzystuje kompaktowe menu akcji konta, zwijany wykaz ról oraz wyszukiwarkę uprawnień z możliwością wyczyszczenia i jawnym stanem braku dopasowań. Uprawnienia nadal pochodzą z demona; zmiana układu wizualnego nie zmienia polityki bezpieczeństwa.

Formularze i menu dziedziczą nadpisania MUI z biblioteki Prism. Okna dialogowe wypełniają małe obszary widoku przy użyciu `100dvh`; ich zawartość przewija się, podczas gdy przyciski akcji pozostają dostępne. Długie etykiety menu zawijają się, pary pól formularza układają się pionowo w małych oknach, a drugorzędne akcje konta po zamknięciu zwracają fokus klawiatury do elementu wyzwalającego. Otwórz okno dialogowe potwierdzenia, aby przejrzeć operację; samo otwarcie menu lub formularza jej nie wykonuje.

Wybór przestrzeni roboczej używa tego samego menu MUI i odstępów Prism co akcje wiersza, kontrolki Select i menu kontekstowe. Grupy w menu mają symetryczne odstępy wokół separatorów, a menu przewija się w obrębie obszaru widoku jako pojedynczy region obsługi klawiatury. Klawisze strzałek przenoszą fokus między elementami; klawisze Home/End przechodzą na początek i koniec listy. Przycisk **Dodaj projekt** otwiera istniejący formularz dodawania projektu i jest wyświetlany wyłącznie z uprawnieniem `OmnitronProject.addProject`; samo otwarcie formularza nie tworzy żadnego wpisu.

Wszystkie testy konsoli można uruchomić poleceniem `pnpm --dir apps/omnitron/webapp test`. Polecenie to obejmuje zarówno testy w katalogu `test/webapp`, jak i kolokowane testy w `webapp/src`, korzystając z tych samych aliasów co zestaw testów pakietu, w tym z rzeczywistych punktów połączeń węzłów topologii.

Konsola przekazuje współdzielony motyw `omnitronTheme` z biblioteki Prism do komponentu `PrismProvider`. Motyw dostarcza jasne i ciemne powierzchnie, geometrię komponentów oraz stany interakcji.

## Przestrzeń robocza automatyzacji {#automation-workspace}

Administratorzy korzystają z **Pipelines**, aby edytować zależności zadań, wybierać cele wykonania i sprawdzać dokładną definicję przed uruchomieniem przebiegu. Otwórz zapisany przebieg, aby zbadać jego kroki i wyniki. [Wykonywanie i odzyskiwanie potoków](./automation.md)

**Flows** łączy źródła, decyzje i wyjścia. Administrator może przetestować przykładowe zdarzenie i sprawdzić proponowany efekt przed aktywowaniem grafu w wybranej przestrzeni roboczej. [Tworzenie przepływu zdarzeń](./flows.md)

**Agent Studio** łączy operatora z zespołem za pośrednictwem lokalnych konektorów subskrypcyjnych. W systemowej przestrzeni roboczej wywiad może zarekomendować szablon startowy projektu. W projektowej przestrzeni roboczej konwersacja należy do tego projektu i może zostać ograniczona do jednego stosu. Operator przegląda propozycję. Tworzenie plików i wdrażanie korzystają z uprawnień oraz procesu przeglądu właściwych dla odpowiednich usług. [Wypróbuj Agent Studio](./studio.md#try-agent-studio)

## Konfiguracja obserwacji {#watch-configuration}

Ponowne włączenie obserwacji korzysta z ostatniej zaakceptowanej przez demona konfiguracji rozruchu lub przeładowania, w tym konfiguracji wybranej z zapisanego projektu. Nie wyszukuje ono na nowo niepowiązanej konfiguracji z katalogu roboczego wywołującego. Obserwatory budowania dla dodanych aplikacji pojawiają się w tym samym stanie obserwacji co klasyczne obserwatory plików.

Odczyty definicji, początkowe budowania i przebudowy w trybie obserwacji rozwiązują etykiety źródeł kompilatora oraz diagnostykę względem punktu wejściowego źródła. Nie zależą one od katalogu roboczego procesu kontrolera. Kod źródłowy pakietów przestrzeni roboczej jest kompilowany według tej samej polityki rozwiązywania ścieżek; zainstalowane pakiety zachowują swoją tożsamość zależności uruchomieniowych.


## Przestrzeń robocza plików {#file-workspace}

[Pliki](./files.md) udostępniają dwie niezależne lokalizacje węzłów w kartach, edycję tekstu ze sprawdzaniem wersji oraz trwałe kopiowanie między węzłami. Karty Prism i obszary widoku tabel współdzielą powłokę konsoli; CodeMirror ładuje się dopiero po otwarciu dokumentu. Wąskie okna zachowują oba panele za przełącznikiem A/B. Domyślnym eksportem jest `/`, ograniczony autoryzacją administratora oraz kontem systemowym OS demona; konfiguracja węzła może ograniczać katalogi główne, ustawiać je w tryb tylko do odczytu lub wyłączać dostęp. Wybranie jednego katalogu udostępnia jawne tryby archiwizacji plików oraz pakowania i przywracania, z wykrywaniem obsługiwanych formatów na wybranych węzłach. Postęp transferu rozróżnia migawki, kodowanie, bajty sieciowe, przywracanie oraz niepełną publikację; błędy czyszczenia zachowują dedykowaną akcję ponowienia.


## Współdzielone kontrakty API {#shared-api-contracts}

Konsola i CLI współdzielą kontrakty przesyłowe eksportowane przez `@omnitron-dev/omnitron/dto/services`. Zakres kopii zapasowych, zapytania audytu, kondycja węzłów, postęp wdrażania oraz postęp budowania wydań są deklarowane we wspólnej warstwie DTO; implementacje demona korzystają z tych samych definicji. Istniejące eksporty typów usług pozostają dostępne dla zachowania zgodności. Sprawdzanie typów konsoli nie ładuje implementacji demona, bazy danych ani usług, a test regresyjny grafu kompilatora egzekwuje tę granicę.

## Publikowanie aktualizacji Console {#publishing-console-updates}

Z poziomu roboczej kopii źródeł polecenie `pnpm --filter @omnitron/console build` sprawdza typy i buduje aplikację do katalogu tymczasowego przed publikacją. Polecenie `omnitron webapp build` korzysta z tej samej ścieżki. Nigdy nie pozwala ono narzędziu Vite opróżnić katalogu obsługiwanego przez serwer nginx.

Zasoby z haszem w nazwie są wprowadzane przed atomową podmianą nowego pliku HTML, podczas gdy zamontowany katalog pozostaje na swoim miejscu. Istniejące adresy URL nie mogą zmienić swojej zawartości bajtowej. Publikator zachowuje co najmniej trzy generacje oraz siedmiodniowy okres karencji; czyszczenie usuwa wyłącznie pliki zapisane w dzienniku publikacji, których bajty nie uległy zmianie. Nigdy nie usuwa niepowiązanych plików. Dziennik oraz wyłączna blokada zapisu znajdują się obok katalogu `dist`, poza katalogiem głównym serwera WWW. Awaryjnie przerwany proces publikacji pozostawia blokadę ze swoim identyfikatorem PID do wglądu; przed jej usunięciem upewnij się, że proces został zatrzymany.

Mechanizm zamrażania środowiska uruchomieniowego odrzuca pakiet, który zawiera katalog `webapp` bez pliku `webapp/dist/index.html`. Przed zamrożeniem dołącz kompletną, wcześniej zbudowaną aplikację Console; pakiet celowo pozbawiony interfejsu webowego całkowicie pomija katalog `webapp`. Nigdy nie modyfikuj zamkniętego środowiska uruchomieniowego, aby dodać brakujące zasoby: przygotuj kompletny artefakt, zweryfikuj go, a następnie aktywuj go za pomocą przepływu pracy [przekazania backendu](./backend-handoff.md) i uzgodnij stan kontenera Console poleceniem `omnitron webapp start`.

Buforowane są wyłącznie poprawne odpowiedzi dla zasobów: adresy URL z haszem treści są niezmienne, a zasoby bez hasza wymagają ponownej walidacji po godzinie. Odpowiedzi z błędem, w tym brakujące fragmenty kodu (404), używają nagłówka `Cache-Control: no-store`. Zapobiega to sytuacji, w której chwilowy brak pliku utrzymuje przeglądarkę na uszkodzonej trasie po odzyskaniu sprawności. Przeglądarki, które zapisały takie błędy w pamięci podręcznej ze starszych wersji, mogą wymagać twardego przeładowania.

Otwarta karta zachowuje załadowaną kompilację. Console porównuje swój identyfikator kompilacji z wersją w pliku `/console-version.json` za pomocą [monitora aktualizacji Prism](../frontend/prism/components.md#update-notices). Dwa powiadomienia oferują przycisk **Odśwież** z różnych powodów.

- **Dostępna aktualizacja Console.** Serwer zwrócił inny identyfikator kompilacji.
- **Nie udało się załadować strony.** Nie udało się załadować zasobu. Sprawdź połączenie, zanim założysz, że dostępna jest nowa kompilacja.

Uszkodzona trasa pozostawia otwarte edytory i terminale zamontowane w drzewie aplikacji. Przed wybraniem opcji **Odśwież** zapisz wersję roboczą i sprawdź wszystkie oczekujące operacje. Zabezpieczenie przed utratą niezapisanych zmian w edytorze plików dotyczy również ręcznego przeładowania. Console nie odświeża strony automatycznie i nie ponawia poleceń.

Z katalogu głównego źródeł Omni użyj polecenia `pnpm exec xec build-console --out-dir` z nową ścieżką docelową, aby sprawdzić, spakować i opatrzyć znacznikiem wersję kandydującą. Aby opublikować aplikację ze sprawdzonej kopii roboczej, uruchom poniższe polecenie. Buduje ono aplikację ponownie i aktualizuje katalog `webapp/dist` w tej kopii roboczej.

```bash
pnpm exec xec build-console
```

Zachowaj poprzednią sprawdzoną kopię roboczą, plik blokady oraz zasoby na potrzeby przywracania. Aktualizacja samego Console nie powoduje restartu demona, aplikacji ani workerów eksperymentów. Aktualizacja kodu backendu pozostaje odrębną [operacją konserwacji demona](./daemon.md#updating-a-source-runtime).

Console konfiguruje silnik wykresów używany przez bibliotekę Prism, dodając mechanizmy renderowania wykresów liniowych/warstwowych i słupkowych, legendy, obsługę klawiatury, pasek narzędzi, eksport oraz adnotacje. Inni konsumenci Prism zachowują swój domyślny silnik. Podczas wprowadzania kolejnego typu wykresu dodaj odpowiednie importy w pliku `src/charts.ts` aplikacji Console. Fragmenty MUI/Emotion zachowują kolejność inicjalizacji ze źródeł; po zmianie reguł dzielenia kodu na fragmenty przetestuj zbudowaną aplikację w przeglądarce, a nie poprzestawaj wyłącznie na pomyślnym kodzie wyjścia bundlera.

Zestaw testów regresyjnych publikatora obejmuje przerwanie podmiany pliku HTML, zasoby w istniejących otwartych kartach, konflikty niezmiennych adresów URL oraz ograniczony czas przechowywania. Uruchom go poleceniem `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Zakres historyczny w diagnostyce węzłów {#historical-coverage-in-node-diagnostics}

Odczyt replikacji oddziela sprawną bieżącą kolejkę od pokrycia z okresu sprzed wprowadzenia trwałych potwierdzeń. Rozwiń sekcję **Historia przed potwierdzeniami · pokrycie i luki**, aby zobaczyć każdy zbadany zakres źródłowy, liczbę sprawdzonych i oczekiwanych wierszy, istniejące oraz odtworzone rekordy, czas weryfikacji, zachowaną precyzję oraz niedostępną wcześniejszą historię. Wykorzystuje to ten sam materiał dowodowy co polecenie `omnitron node check`; zobacz [procedurę odzyskiwania](./cluster.md#history-before-delivery-receipts).

Gdy zweryfikowane odzyskiwanie zamyka znaną lukę, rozwijany panel wyświetla jego wyjaśnienie, czas weryfikacji oraz osobne źródło dowodu. Oryginalny audyt pozostaje dostępny; żadne nierozwiązane ostrzeżenie nie zostaje usunięte przez poprawny odczyt bieżącej kolejki.

### Podgląd logów na żywo i pełna historia {#live-log-tail-and-complete-history}

Karta aplikacji ładuje na początku maksymalnie 200 wpisów logów. Gdy ustawiony jest kursor, podgląd na żywo odpytuje serwer co dwie sekundy w ograniczonym oknie do 50 pasujących zdarzeń na zapytanie i przechowuje w przeglądarce maksymalnie 2 000 wierszy. Zapełnienie okna jest wyraźnie oznaczane: nagły skok liczby zdarzeń może przekroczyć zakres wyświetlany w strumieniu na żywo. Aby uzyskać pełny zapis przechowywany w bazie danych — w tym zdarzenia docierające z opóźnieniem, które mają wcześniejsze znaczniki czasu źródła — użyj historycznego zakresu czasu i stronicowania. Wskaźniki przechwytywania/dziennika oraz potwierdzenia bazy danych opisują trwały zapis niezależnie od tego ograniczonego widoku. Poprawny stan wskaźnika pozyskiwania danych nie oznacza, że każdy zapisany wiersz jest obecnie widoczny na ekranie.

### Wydania i bieżące wdrożenia {#releases-and-current-deployments}

Widok **Stan wdrożenia** na stronach Wydania oraz szczegółów stosu łączy istniejącą inwentaryzację projektu z historią wdrożeń. Pokazuje rzeczywistą liczbę uruchomionych i skonfigurowanych aplikacji w każdym stosie oraz osiągalność węzłów. Ostatnie odnotowane wdrożenie jest opatrzone datą i osobnym odnośnikiem. Liczba przechowywanych artefaktów kontrolera uwzględnia wybrany filtr projektu. Zbudowanie artefaktu nie uruchamia stosu.

**Historia: test** jest neutralną etykietą historyczną. **Git: brak zdalnej gałęzi** opisuje obserwację systemu kontroli wersji z czasu budowania, a nie lokalne wdrożenie. Procesy, które nie poświadczają swojego bieżącego wydania, wyświetlają komunikat **Bieżące wydanie nie zostało zgłoszone**. Nieudane odczyty i nieosiągalne węzły pozostają nieznane. Odświeżenia inwentarza ponownie wykorzystują współdzielony magazyn przestrzeni roboczej; zmiana projektu odrzuca spóźnione odpowiedzi z poprzedniej przestrzeni roboczej.

Zweryfikowane potwierdzenia uruchomienia pojawiają się osobno od historii wdrożeń, z pokryciem w podziale na węzły oraz konkretnymi przyczynami brakujących lub sprzecznych dowodów. Opcja **Sprawdź zainstalowane pliki** rozpoczyna jawne porównanie w trybie tylko do odczytu z zachowanymi archiwami. Akcja wyświetla postęp i przechowuje wynik ze znacznikiem czasu oddzielnie od tożsamości uruchomienia: zmodyfikowane zainstalowane pliki, niejednoznaczne wydania bazowe oraz nieobsługiwane backendy węzłów nie stają się zweryfikowanym działającym wydaniem. Zgodne punkty wejścia są oznaczane jako kontrole częściowe, a nie weryfikacja pełnej integralności instalacji.

Polecenie `omnitron release status <project>` korzysta z tego samego modelu odczytu; dodaj flagę `--inspect-installed`, aby wykonać to samo porównanie plików na dysku na żądanie. Zobacz [Wydania i weryfikacja](./releases.md#understand-what-is-built-and-what-is-running), aby poznać granice materiału dowodowego, strukturę JSON oraz kody wyjścia.

## Zobacz też {#see-also}

- [CLI](./cli.md) — ten sam interfejs operatorski dostępny z terminala
- [Dokumentacja usług](./services-reference.md) — wszystkie wywołania RPC wykorzystywane przez aplikację webową
- [Architektura](./architecture.md) — miejsce aplikacji webowej w systemie
- [Prism](../frontend/prism/index.md) — dostarcza klienta RPC `@omnitron-dev/prism/netron` używanego przez aplikację webową oraz wybrane komponenty UI (większość interfejsu opiera się na MUI)
- [netron-browser](../frontend/netron/browser.md) — bazowy przeglądarkowy transport RPC, na którym opiera się klient netron z biblioteki Prism
