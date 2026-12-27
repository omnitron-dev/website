---
sidebar_position: 11
id: "pl/omnitron/console"
slug: "/pl/docs/omnitron/console"
title: "Konsola webowa"
description: "Znajdź właściwą aplikację, analizuj łącznie stan gotowości i metryki oraz porównaj widok Konsoli ze sprawdzeniem tylko do odczytu w CLI."
locale: "pl"
canonicalId: "omnitron/console"
canonicalSha256: "72416ecc39e01b49"
---

# Konsola webowa {#web-console}

Konsola pomaga odpowiedzieć na dwa różne pytania. **Czy proces działa?**
Sprawdź jego instancję i generację. **Czy może obsługiwać ruch?** Zweryfikuj
testy gotowości aplikacji oraz ich ostatnią obserwację.

W obsługiwanej przez siebie instalacji uruchom najpierw `omnitron webapp status`. Gdy
Konsola jest uruchomiona, otwórz adres URL podany w tym raporcie i zaloguj się. Polecenie skrótu
`omnitron webapp open` może również uruchomić tymczasową Konsolę, jeśli jest zatrzymana.
Do sprawdzenia w trybie tylko do odczytu użyj polecenia statusu.

Ten przewodnik jest zgodny z [Konsolą 0.4.41](https://github.com/omnitron-dev/omni/tree/v0.4.41/apps/omnitron/webapp).
Korzysta ona z tych samych usług RPC Netron co CLI. Wybrana przestrzeń robocza
oraz Twoje uprawnienia określają, jakie dane i akcje są dostępne.

## Odczytywanie ostrzeżenia {#read-a-warning}

Zrzuty ekranu wykorzystują przykładowe dane z kompilacji podglądowej Konsoli.
Porównaj stos, gotowość oraz metryki. Wybierz obraz, aby otworzyć go w pełnym rozmiarze.

<ConsoleGuide hydrate="visible" locale="pl" />

1. W widoku **Sample → staging → Overview** porównaj **Process** oraz **Health**
   dla `search`. Wszystkie siedem aplikacji działa. Jedna zgłasza ostrzeżenie.
2. Otwórz **search → Overview**. Cztery z pięciu testów kończą się powodzeniem. Kolejka indeksowania
   raportuje 42 oczekujące dokumenty, z których najstarszy trafił do kolejki 35 sekund temu.
3. Otwórz **Metrics**. Trzy żądania zwróciły kod 5xx od momentu uruchomienia
   procesu. Kafelek opóźnienia obejmuje 60 sekund, a wykresy pokazują pięć
   minut. Na podstawie samej tej sumy nie da się określić dokładnego czasu wystąpienia błędów.
4. Użyj **View logs** w przeglądzie aplikacji, aby zbadać przedział czasu
   wokół ostrzeżenia. Sprawdź, czy kolejka się
   opróżnia, zanim rozważysz restart. Sama liczba elementów nie mówi,
   czy indeksowanie się zatrzymało.

Aby uzyskać drugi widok tego samego stosu, użyj
[kreatora poleceń tylko do odczytu](./cli.md#inspect-one-stack) z projektem
`sample` i stosem `staging`. Jeśli którakolwiek z nazw różni się od bieżącego
celu, najpierw przełącz przestrzeń roboczą.

### Które uruchomienie odczytuję? {#which-launch}

Na karcie lokalnej aplikacji odczytaj **Runtime → Generation** wraz z
uchwytem kontrolera i identyfikatorem procesu. Aplikacja może zachować swoją nazwę po
restarcie. Sprawdź te trzy panele przed wyciągnięciem wniosków.

| Panel | Czego dotyczy odczyt | Co zrobić dalej |
| --- | --- | --- |
| **Overview** | Stan procesu i gotowość są rozdzielone. Raport z innej generacji nie może zweryfikować tego uruchomienia. | Najpierw przeczytaj ostrzeżenia i błędy. Jeśli raport wygasł lub odświeżenie nie powiodło się, sprawdź znacznik czasu, zanim oprzesz się na wcześniejszych wynikach. |
| **Logs** | Końcówka logów podąża za uchwytem lokalnej aplikacji. Może obejmować wiele uruchomień. | Porównaj czasy z uruchomieniem. Użyj **Pause**, aby odczytać stabilne okno, oraz **Refresh logs**, aby pobrać dane jednorazowo. |
| **Metrics** | Agregat dotyczy lokalnego uchwytu. Historia CPU i pamięci wymaga osobnego uprawnienia. | Wybierz **History**, a następnie **Data**, aby zobaczyć ostatnią, średnią i szczytową wartość. Kreska oznacza brak bieżącej próbki. Zero oznacza zmierzone zero. |

**View logs** przenosi fokus na kartę Logs. Dodaj zakładkę do adresu URL aplikacji
z parametrem `?tab=logs` lub `?tab=metrics`. Tekst wyszukiwania nie trafia do adresu URL.
Zmiana panelu zatrzymuje odczyty w tle z poprzedniego panelu.

## Zakres przestrzeni roboczej i stosu {#workspace-and-stack-scope}

**Omnitron** pokazuje kontroler oraz jego lokalne procesy. **Projects** otwiera rejestr. Wybierz projekt, aby pracować z jego stosami, aplikacjami i wdrożeniami. Strony takie jak **Logs** i **Topology** są dostępne w obu przestrzeniach roboczych i wyświetlają odpowiednie zasoby.

Załóżmy na przykład, że projekty `reports` i `billing` oba uruchamiają aplikację o nazwie `api` w stosie `dev`. Z systemowego widoku **Overview** otwórz wiersz `reports/dev/api`. Docelowy adres to `/projects/reports/apps/dev/api`. Nagłówek identyfikuje projekt, a pozycja **Applications** jest aktywna na pasku bocznym. Przy dostępie do inwentarza nadrzędny element ścieżki nawigacyjnej otwiera listę aplikacji. Udostępniony link, nowa karta i przeładowanie strony wskazują tę samą aplikację. Przycisk Wstecz w przeglądarce wraca do przestrzeni roboczej, z której przyszedłeś.

Wybierz **All stacks**, aby zobaczyć pełny inwentarz projektu. Wybierz konkretny stos, aby zawęzić listy, na przykład `/projects/reports/apps?stack=dev`. Szczegóły stosu mają własny adres, taki jak `/projects/reports/stacks/dev`. Wydanie należy do swojego projektu budowania i może mieć obserwacje z kilku stosów. Wybór stosu zawęża te obserwacje i ustawia początkowy cel wdrożenia.

Plakietka przestrzeni roboczej zlicza stosy projektu. Stopka podsumowuje bieżący zakres. Na wąskich ekranach nagłówek pokazuje samą nazwę stosu. Otwórz selektor, aby przeczytać długą nazwę w całości.

## Spójne rozmieszczenie akcji {#consistent-action-placement}

Poziome kontrolki kart i wierszy umieszczają usuwanie na krawędzi początkowej, z dodatkowym
odstępem przed zwykłymi poleceniami. Stopki kart skupiają zwykłe polecenia
razem na krawędzi końcowej, a grupy zawijają się na wąskich ekranach. Kontrolki zawierające same ikony
opisują swoją akcję i zasób dla technologii wspomagających.

Menu przepełnienia używają współdzielonego komponentu `RowActions`: najpierw zwykłe polecenia,
a polecenia destrukcyjne na końcu za separatorem. Nawigacja klawiaturą podąża za tą
kolejnością, a klawisz Escape wraca do elementu wywołującego. Okna dialogowe potwierdzenia umieszczają Anuluj
przed jawnym potwierdzeniem operacji destrukcyjnej. Zmiana kolejności kontrolek nigdy nie usuwa
sprawdzania ról, ograniczeń własności, stanów wyłączenia ani kroków potwierdzenia.

## Jeden model obsługi klawiaturą {#one-keyboard-model}

Konsola stosuje trzy poziomy fokusu: **Konsola → region przestrzeni roboczej → kontrolka**.
Widoczny pierścień fokusu oznacza aktywną kontrolkę; zaznaczenie pliku jest niezależne od
kursora. Paleta poleceń używa tej samej autoryzowanej nawigacji co pasek boczny.
Polecenia klawiaturowe wywołują istniejące akcje i zachowują sprawdzanie uprawnień,
okna dialogowe potwierdzenia oraz stany wyłączenia.

| Zakres | Klawisze | Akcja |
| --- | --- | --- |
| Konsola | Ctrl/Cmd+K | Znajdź dostępną stronę lub polecenie |
| Konsola | Ctrl/Cmd+/ | Otwórz przewodnik po skrótach klawiaturowych |
| Regiony | F6 / Shift+F6 | Przejdź do przodu / do tyłu między nawigacją, narzędziami, tabelami i przestrzeniami roboczymi |
| Bieżący widok | `/`, R | Skup fokus na dostępnym wyszukiwaniu; odśwież bieżący widok |
| Kontrolki | Tab / Shift+Tab | Przechodź między kontrolkami; strzałki obsługują karty i menu |
| Tabele | Up/Down, Home/End, Page Up/Down | Przeglądaj wiersze; Enter otwiera, Space zaznacza, Escape wraca do obszaru widoku |
| Lista plików | Tab / Shift+Tab | Wejdź do panelu na jego liście plików; przełączaj A/B, także na wąskich ekranach |
| Pliki | Escape | Przełączaj między listą plików a jej kontrolkami |
| Lista plików | Shift+Up/Down, Space, Ctrl/Cmd+A | Rozszerz zaznaczenie, przełącz zaznaczenie pliku, zaznacz załadowane wpisy |
| Pliki | Enter, Left/Right, Alt+Left/Right | Otwórz, katalog nadrzędny/wybrany, historia katalogów |
| Pliki | Ctrl/Cmd+L | Edytuj bieżącą ścieżkę |
| Pliki | F2, F4, F5, Delete | Zmień nazwę, otwórz/edytuj, kopiuj do drugiego panelu, przenieś do kosza |
| Logi | Home | Przeskocz do najnowszych wyświetlanych logów |
| Topologia | 0, 1 | Dopasuj graf do ekranu, przywróć czytelną skalę |

Wejście do panelu plików za pomocą Tab z paska bocznego, klawisza F6 lub programowego ustawienia fokusu przenosi go na
listę plików, tak samo jak wybranie wiersza wskaźnikiem. Tab następnie przełącza A/B.
Escape wchodzi do narzędzi panelu, gdzie dostępna jest zwykła nawigacja klawiszem Tab; Escape
wraca do listy. Kliknięcie pola tekstowego lub selektora celowo zachowuje jego
natywne zachowanie. F6 przenosi fokus między regionami przestrzeni roboczej, z pominięciem zagnieżdżonych ścieżek nawigacyjnych.
Wychodzi także z pola wejściowego SSH; w oknie dialogowym edytora przełącza karty, narzędzia
i dokument tego okna dialogowego, nigdy kontrolki w tle. Inne skróty i wprowadzanie tekstu pozostają w obrębie tej powierzchni;
Konsola nie przechwytuje wpisywanych poleceń, komponowanego tekstu ani obsłużonych zdarzeń klawiatury.
Okna dialogowe zawieszają polecenia w tle. Zachowana, ukryta przestrzeń robocza Plików lub SSH
nie może wykonywać skrótów dla innej strony.

Paleta poleceń używa komponentu `CommandPalette` z Prism; współdzielone zachowanie tabel i wyszukiwania
pochodzi z `TableViewport` oraz `SearchInput` z Prism. Nowe sekcje Konsoli powinny używać
tych prymitywów oraz `data-keyboard-region` dla istotnych regionów. Istniejące
przyciski wyszukiwania/odświeżania mogą udostępniać `data-console-command`; wyspecjalizowane przestrzenie robocze
rejestrują akcje kontekstowe za pomocą `useConsoleActions`, włączane tylko wtedy, gdy są widoczne.
Unikaj instalowania kolejnego globalnego nasłuchiwacza zdarzeń keydown. Wywołanie zwrotne każdego polecenia powinno pozostać
współdzielone z jego kontrolką wskaźnikową, a uprawnienia należy ponownie sprawdzać na granicy RPC.

## Dane o zależnościach w topologii {#dependency-evidence-in-topology}

Topologia łączy zmierzony stan procesów/kontenerów ze skonfigurowanymi relacjami.
`OmnitronProject.getTopology` używa tych samych definicji aplikacji, mechanizmu rozwiązywania infrastruktury,
pierwszeństwa zmiennych środowiskowych oraz odwołań do skarbca stosu co kreator uruchomienia.
Diagnostyka tylko do odczytu wykorzystuje przechwycone metadane rozruchowe oraz pliki konfiguracji;
nigdy nie importuje skryptów rozruchowych aplikacji ani nie kompiluje kodu źródłowego aplikacji. Metadane
są zachowywane podczas przekazywania między backendami. Gdy nie jest dostępna żadna przechwycona deklaracja,
zależności plikowe/środowiskowe nadal są wyświetlane, a pokrycie jest oznaczane jako niepełne.
Wyodrębnia ona bazę danych, Redis, S3 oraz zadeklarowane punkty końcowe usług, a także `dependsOn`.
Osobna konfiguracja grafu nie jest wymagana. Usługi współdzielone otrzymują połączenia od
każdego konsumenta; zewnętrzne punkty końcowe są osobnymi węzłami ze statusem **configured / unknown**
do czasu pojawienia się niezależnych dowodów z czasu wykonania.
Lokalny punkt końcowy pętli zwrotnej może dopasować współdzielony kontener w innym projekcie na
tym samym demonie, gdy jego usługa i opublikowany port jednoznacznie wskazują dokładnie jednego dostawcę.
Zdalne adresy pętli zwrotnej pozostają na swoim fizycznym węźle; niejednoznaczne dopasowania pozostają
skonfigurowanymi punktami końcowymi. Widok systemowy ogranicza ostrzeżenia o pokryciu specyficzne dla aplikacji do
wyświetlanych aplikacji, podczas gdy widoki projektów zachowują pokrycie swoich stosów.

Wybierz węzeł i otwórz **Connections**, aby zbadać dostawców, konsumentów oraz
klucze konfiguracji ustanawiające każdą relację. Strzałki wskazują od konsumenta do
dostawcy; łącza własności mają etykietę **Provisioned for**. Przerywane łącza zależności opisują
konfigurację, a nie zmierzony ruch. Dane uwierzytelniające użytkownika, ścieżki URL, parametry zapytania, skróty
oraz poświadczenia nigdy nie trafiają do tej odpowiedzi topologii. Brakujące definicje lub
niedostępne wsparcie backendu powodują wyświetlenie komunikatu o niepełnych danych zamiast
pozornie kompletnego pustego grafu.

Systemowa przestrzeń robocza łączy aplikacje i kontenery tego demona ze zdalnymi
obserwacjami stosów między projektami; przestrzeń robocza projektu zawęża ten inwentarz. To nie jest ślad pakietów: dowolne
połączenia tworzone wyłącznie wewnątrz kodu aplikacji nie są wnioskowane, a bieżąca
konfiguracja może różnić się od procesu, który nie został jeszcze zrestartowany. Zielony
kontener potwierdza zgłoszoną przez siebie kondycję, a nie połączenie każdego konsumenta z nim.

CLI zwraca te same dane:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Ścieżki konsumentów/dostawców zostawiają miejsce na połączenia i na wąskich ekranach układają się w jedną kolumnę.
Wybór węzła wyróżnia jego połączenia; inspektor udostępnia również
reprezentację tekstową. Płaszczyzna sterowania pojawia się raz jako systemowa przestrzeń robocza,
a nie jako pusty projekt aplikacji. Tożsamość pakietu odróżnia ją od aplikacji użytkownika,
która przypadkiem nazywa się `omnitron`.

## Stos technologiczny {#tech-stack}

| Warstwa | Wybór |
| ----- | ------ |
| Framework | React 19 |
| Budowanie | Vite 8 z `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| Komponenty UI | `@mui/material` (Emotion), z wybranymi komponentami z `@omnitron-dev/prism` |
| Klient RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) przez HTTP + WebSocket |
| Wykresy | `Chart` / `useChart` z Prism (leniwie ładowany ApexCharts) |
| Grafy | `@xyflow/react` (topologia, grafy zależności) |
| Stan | magazyny `zustand` w `src/stores/` |
| Podział kodu | `React.lazy()` na poziomie stron; xterm ładuje się z SSH; komponenty Prism używają jawnych podścieżek |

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

Pasek boczny i paleta poleceń korzystają z tych samych celów nawigacji, uprawnień oraz pięciu grup zadań (**Przestrzeń robocza**, **Dostarczanie**, **Obserwowalność**, **Infrastruktura** i **Administracja**). Nagłówek zawiera oznaczony przycisk wyzwalacza **Polecenia** (`Ctrl/Cmd+K`) oraz menu **Konto**, które wyświetla nazwę użytkownika i rolę, jawny wybór motywu (**Jasny**, **Ciemny**, **Użyj motywu systemu**), **Skróty klawiszowe** oraz **Wyloguj się**. Demon weryfikuje każdy odczyt lub akcję w momencie wywołania przez Console. Po zalogowaniu zasób można otworzyć po jego przestrzeni roboczej i nazwie publicznej. Nieprawidłowe lub nieautoryzowane adresy wyświetlają komunikat o niedostępności z bezpośrednim łączem do pierwszej dostępnej strony startowej, bez ponawiania odrzuconych zapytań; zapisane zakładki sprawdzają uprawnienia i istnienie stosów przed przejściem.

| Gdzie | Sekcje | Przykładowe adresy URL |
| --- | --- | --- |
| System | Projekty, Węzły, Kopie zapasowe, Przestrzeń robocza SSH, Pliki, Ślady, Alerty, Dostęp, Audyt, System i Ustawienia | `/projects`, `/nodes`, `/backups`, `/audit` |
| Projekt | Aplikacje i Stosy | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Oba | Przegląd, Agent Studio, Wydania, Wdrożenia, Potoki, Logi, Metryki, Topologia, Kontenery i Kreator paneli | `/` oraz `/projects/reports`, `/metrics` oraz `/projects/reports/metrics?stack=dev` |

Lokalna aplikacja projektu otwiera się w sekcji **Aplikacje** swojego projektu. Zdalne wdrożenie otwiera stos, który je zgłasza. Samodzielny proces należy do kontrolera i można go przeglądać z poziomu systemowego widoku **Przegląd**. Uprawnienie konta do inspekcji procesu oraz uprawnienie do jego uruchamiania lub zatrzymywania są sprawdzane niezależnie.

## Strona po stronie {#page-by-page}

### Przegląd {#dashboard}

Wybierz projekt i stos, aby zobaczyć jego aplikacje, w tym te obserwowane na węźle zdalnym. W przestrzeni systemowej inwentarz obejmuje procesy tego demona. Podsumowanie zlicza działające aplikacje oraz uruchomione stosy i sumuje użycie CPU oraz pamięci rezydentnej zgłoszone dla wybranego zakresu.

Odczytuj **Proces** i **Kondycję** łącznie. Aplikacja może być aktywna, podczas gdy jej sonda kondycji zwraca błąd. **Nieznana kondycja** oznacza, że kontroler nie ma żadnych obserwacji. Potwierdzone awarie i aplikacje w stanie zdegradowanym pojawiają się jako pierwsze. Użyj pola wyszukiwania aplikacji (**Filtruj aplikacje**; klawisz Escape czyści wpis, zachowując fokus) razem z opcją **Wymaga uwagi**, aby zawęzić tabelę. Zatrzymane aplikacje ukrywają zastępcze zerowe wartości CPU, pamięci, czasu pracy i liczby restartów; **Rozkład zasobów** obejmuje wyłącznie aplikacje online. Jeśli adres URL wskazuje stos, który nie istnieje już w projekcie, Przegląd wyświetla ostrzeżenie z przyciskiem **Zobacz wszystkie stosy**. Do **Metryk** prowadzi także bezpośrednie łącze z przestrzeni systemowej. Przy odpowiednich uprawnieniach nazwa lokalna otwiera daną aplikację, a nazwa zdalna otwiera stos, który ją zgłosił.

Rozwiń **Rozkład zasobów**, aby porównać sześć największych odczytów CPU lub pamięci w bieżącym wyborze. Od wersji Console 0.4.13 tytuł i strzałka współdzielą jeden przełącznik. Użytkownicy klawiatury mogą przenieść na niego fokus klawiszem Tab i przełączać go za pomocą Enter lub spacji. Skala dostosowuje się do największego odczytu. Zużycie CPU może przekraczać 100%, gdy wykorzystywanych jest wiele rdzeni. Nieudane odświeżenie wskazuje źródło błędu i zachowuje ostatnie dostępne odczyty. Przed pierwszym pomyślnym odczytem inwentarza Console wyświetla błąd i oferuje przycisk **Ponów**. Okresowe odpytywanie jest wstrzymywane, gdy karta przeglądarki jest ukryta.

### Lista aplikacji i szczegóły {#apps-list--detail}

Otwórz **Aplikacje** w wybranym projekcie. Każdy wiersz identyfikuje jedno wdrożenie oraz jego stos, stan procesu, obserwowaną kondycję, instancje, PID, czas pracy, CPU i pamięć. Możesz wyszukiwać po nazwie aplikacji lub stosu albo filtrować według stanu procesu. Wyczyszczenie tych filtrów przywraca pełny inwentarz w ramach wybranego stosu.

W przypadku aplikacji lokalnej zakładka **Przegląd** pokazuje pomiary procesu, zadeklarowane pule procesów i testy kondycji. **Logi** wyświetlają wpisy dziennika oraz filtry poziomów, otwierając się bezpośrednio dla wybranego środowiska uruchomieniowego i zachowując wcześniejsze filtry listy po powrocie. **Metryki** wczytują historię w momencie otwarcia. Operatorzy z odpowiednimi uprawnieniami mogą uruchomić zatrzymaną aplikację, zrestartować lub zatrzymać działającą bądź odświeżyć obserwacje. Każdy wiersz weryfikuje swój kwalifikowany uchwyt aplikacji i utrzymuje synchroniczną blokadę operacji w toku dla danego uchwytu, dzięki czemu równoczesne kliknięcia jednego procesu nie mogą zduplikować poleceń, podczas gdy pozostałe wiersze pozostają responsywne; błędy pozostają ograniczone do tego konkretnego projektu, stosu i uchwytu. Jeśli polecenie przekroczy limit czasu lub utraci potwierdzenie RPC, Console zaleca sprawdzenie procesu przed ponowieniem próby i odświeża inwentarz zamiast raportować niepowodzenie jako pewnik. Zdalne akcje cyklu życia należą do stosu docelowego.

### Stosy {#stacks}

**Stosy** wyświetlają karty dla bieżącego zakresu, w tym status środowiska uruchomieniowego, liczbę aplikacji aktywnych i skonfigurowanych oraz liczbę węzłów.

Otwórz stos, aby zbadać jego środowisko uruchomieniowe. Podsumowanie przedstawia gotowość, pokrycie (w tym `X/Y nodes observed`, gdy inwentarz aplikacji jest częściowy), kondycję replikacji (oznaczając `Check replication on N node(s)`, gdy węzeł zgłasza poziom ważności lub ostatni błąd nawet przy aktualnej kolejce) oraz wszelkie zaobserwowane awarie lub problemy z zachowaniem stanu (`Not ready`). **Środowisko uruchomieniowe** wyświetla aplikacje i infrastrukturę wraz z przełącznikiem **Szczegóły procesu**, który utrzymuje kolumny PID, czasu pracy i pojedynczej instancji zwinięte do momentu żądania. **Wydania i historia** wczytują dowody uruchomienia oraz zapisane wyniki z opóźnieniem przy otwarciu i odpytują stan wydania wyłącznie wtedy, gdy jest ono aktywne. **Konfiguracja** prezentuje deklarację oraz politykę infrastruktury. Dla operatora uprawnionego do wprowadzania zmian zakładka ta nosi nazwę **Konfiguracja i akcje**. Uruchamianie, wdrażanie i zatrzymywanie korzystają ze standardowych ścieżek przeglądu i autoryzacji.

Stos z potwierdzonym podpisanym zatrzymaniem oferuje operatorom opcję **Wznów zainstalowane aplikacje**. Strona szczegółów prezentuje potwierdzenie każdego celu, zatwierdzone aplikacje oraz przyczynę niepowodzenia. Po częściowym odzyskaniu lub przy starszym potwierdzeniu opcja **Przejrzyj nowe zatrzymanie…** otwiera inwentarz do ponownego przeglądu. Zobacz [Wznawianie zainstalowanych aplikacji](./projects.md#resume-installed-applications).

**Diagnozuj** na karcie stosu lub stronie jego szczegółów otwiera raport gotowości na żądanie. Działa on niezależnie od operacji uruchomienia: nigdy nie aprowizuje usług, nie startuje aplikacji, nie wykonuje poleceń kondycji kontenerów ani nie aplikuje migracji. Wskaźnik postępu pojawia się natychmiast; wyniki zawierają czas obserwacji, poszczególne przyczyny oraz kolejne kroki. Opcja **Wymaga uwagi** ukrywa zweryfikowane sprawdzenia. Nieudane odświeżenie zachowuje poprzedni raport i oznacza go jako nieaktualny.

Raport rozróżnia stany **Zweryfikowano**, **Planowana zmiana**, **Zablokowano** oraz **Niezweryfikowano**. Brakujący kontener PostgreSQL może oznaczać planowane utworzenie; nazwa należąca do innego stosu lub zajęty port stanowi blokadę. Brakujące obrazy wymagają pobrania; brakujące nazwane wolumeny zostaną uruchomione jako puste. Brakujące dowiązania montowania (bind mounts) blokują uruchomienie, zamiast być traktowane jako użyteczny pusty katalog konfiguracyjny.

Diagnostyka w trybie tylko do odczytu korzysta z zapisanych deklaracji startowych i bieżącej statycznej konfiguracji aplikacji. Brakujące lub zmienione deklaracje pozostają niezweryfikowane. Administratorzy mogą użyć opcji **Odśwież deklaracje…**, która jawnie importuje zaufany kod projektu w odizolowanych procesach, a następnie powtórzyć diagnostykę. Jest to uprawnienie niezależne od samego wyświetlania raportu.

Pierwsza implementacja sprawdza lokalne wymagania wstępne Dockera. W przypadku stosów zdalnych waliduje konfigurację i rozmieszczenie, ale jawnie pozostawia wymagania wstępne hosta docelowego niezweryfikowane; nigdy nie wykorzystuje Dockera z tej stacji roboczej jako dowodu dla węzła zdalnego. Aby uzyskać uzupełniające dowody RPC i usług hosta, użyj diagnostyki węzłów oraz polecenia `omnitron infra inspect project/stack`. Poświadczenia baz danych, schematy, migracje oraz poprawne uruchomienie aplikacji pozostają poza zakresem tego sprawdzenia.

Proporcje stosów i aplikacji oznaczają odpowiednio **uruchomione / skonfigurowane** oraz **wdrożenia online / skonfigurowane**. Projekt z jednym działającym stosem zdalnym i jednym zatrzymanym stosem lokalnym wyświetla `1/2 stacks`, a sześć aplikacji zadeklarowanych w obu stosach wyświetla `6/12 apps`. Wybranie wyłącznie stosu lokalnego daje `0/1` i `0/6`. Stopka i panel odczytują stosy oraz aplikacje z tej samej odpowiedzi inwentarza; opóźnione odpowiedzi nie mogą nadpisać liczników innej przestrzeni roboczej. Nieudane obserwacje zachowują swoje wartości liczbowe ze znacznikiem nieaktualności. Menu przestrzeni roboczej pokazuje łączną liczbę skonfigurowanych stosów dla nieaktywnych projektów, zamiast prezentować nieobserwowany stan jako aktywny.

Karta wydania lokalnego stosu oznacza jego trwały wybór jako **Wydanie do następnego uruchomienia**. Otwórz **Wdróż wydanie…**, aby sprawdzić wydanie. **Przygotuj wydanie** weryfikuje jego pliki przed oknem serwisowym. Jeśli deklaracje kandydata są niekompletne lub nieaktualne, administrator może wybrać **Aktualizuj deklaracje…** dla danego wydania i stosu. Okno dialogowe ponownie sprawdza dopuszczenie po przechwyceniu. **Zbadaj stos** otwiera cel w sytuacji, gdy jego bieżące procesy muszą zostać zatrzymane. Po potwierdzonym zatrzymaniu przycisk **Wdróż** uruchamia wybrany kod. Opcja **Użyj drzewa roboczego…** pojawia się na zatrzymanych stosach lokalnych, które zezwalają na uruchamianie ze źródeł. Uruchamia ona stos z przypisanego mu katalogu i zmienia wybór dla przyszłych restartów.

W oknie **Przejrzyj zatrzymanie…** włącz opcję **Zachowaj infrastrukturę**, aby zatrzymać wyłącznie aplikacje. Przycisk potwierdzenia zmienia się na **Zatrzymaj aplikacje**, a inwentarz oznacza zachowane zasoby jako **Zachowane kontenery**. Gdy opcja jest wyłączona, **Zatrzymaj stos** usuwa wymienione pozycje z listy **Kontenery do usunięcia** po zakończeniu pracy aplikacji. Zmiana trybu odrzuca poprzedni przegląd i pobiera nowy skrót; potwierdzenie pozostaje wyłączone, dopóki zastępczy przegląd się ładuje, jest niekompletny lub nie jest obsługiwany przez kontroler. Użytkownik z rolą przeglądającego może obejrzeć ten sam inwentarz, ale nie może wykonać żadnego z zatrzymań. Zachowane kontenery pozostają widoczne w diagnostyce środowiska uruchomieniowego nawet wtedy, gdy status aplikacji to **Zatrzymana**. Żaden z trybów nie czyści wybranego wydania, a oba wyłączają automatyczne wznawianie aplikacji do czasu jawnego uruchomienia.

Wybrany identyfikator stanowi intencję uruchomienia. Bieżąca kondycja aplikacji oraz wszelkie dowody wydania od właściciela opisują faktyczne wykonanie. Sam zapis transferu ani wybrany identyfikator nie dowodzą, że każdy działający proces wczytał to wydanie. Zobacz [Przypinanie lokalnego stosu](./releases.md#pin-a-local-stack), aby poznać granice działania CLI oraz odzyskiwania danych.

### Logi {#logs}

Globalna przeglądarka obejmuje lokalne i replikowane logi aplikacji. Wybierz konkretny uchwyt aplikacji oraz — opcjonalnie — zdalny węzeł z rejestru. Domyślnym wyborem pozostaje log demona; wybranie **All Apps** usuwa ten filtr aplikacji.

Ścieżka **Nodes → Diagnostics → Running on this node → Logs** przenosi zarówno identyfikator aplikacji, jak i węzeł z rejestru do `/logs?app=…&node=…`. Działa to także w przypadku aplikacji, których projekt produkcyjny nie widnieje w rejestrze na maszynie lokalnej. Ta sama diagnostyka pokazuje ocenę kondycji (health verdict) każdej aplikacji oraz poszczególne sprawdzenia, niezależnie od statusu procesu: działający proces nadal może mieć niesprawną kolejkę pocztową.

Diagnostyka raportuje transport RPC, uwierzytelnianie, aktualność sygnałów heartbeat oraz czasy ponowień oddzielnie od zaległości replikacji i potwierdzeń. Błędy odczytu zachowują swoją przyczynę, zamiast wyglądać jak pusta kolejka lub niesprawdzony węzeł. Naprawy historyczne pokazują oddzielne liczniki zweryfikowanych i przywróconych wpisów; nieczytelny dziennik uzgadniania pozostaje ostrzeżeniem. Tę samą interpretację można uzyskać przez `omnitron node check <id>`; zob. [diagnostyka operacyjna](./diagnostics.md#rpc-connection-and-replication).

Diagnostyka oddziela kanał replikacji od opcjonalnego przekaźnika telemetrii. Każdy zaktualizowany węzeł udostępnia swoją obserwację przekaźnika: kontroler może raportować lokalny agregator bazy danych, natomiast worker jawnie zgłasza **not applicable** (nie dotyczy) i wskazuje na trwałą replikację. Brakujący punkt końcowy na starszym backendzie pozostaje w stanie **unavailable** (niedostępny), podobnie jak błędy uwierzytelniania i łączności. CLI i Console interpretują ten sam kontrakt; brak danych nigdy nie jest przekształcany w zmyślony odczyt o pełnej sprawności lub zerowej utracie.

Tryb na żywo odpytuje `OmnitronLogs.streamLogs`; zakresy czasu i starsze strony korzystają z `queryLogs`. Oba tryby stosują te same filtry węzła, aplikacji, poziomu i etykiet. Stronicowanie historii zamraża obie granice (`from` oraz `to`) i ponownie odczytuje wiersz graniczny na każdej stronie; jeśli historia przesunie się pod kursorem, Console wyświetli monit o odświeżenie zamiast pomijać lub duplikować wpisy. Wyczyszczenie filtrów zachowuje wybrane parametry URL projektu i stosu. Pola wyszukiwania aplikacji, węzła i treści komunikatu pozostają widoczne. Przycisk **Filters** rozwija etykiety, poziomy, zakresy czasu oraz polecenie CLI do skopiowania; licznik pokazuje aktywne grupy filtrów zaawansowanych nawet po zwinięciu panelu. Zwinięcie tego panelu nie resetuje zapytania. Na wąskich ekranach komunikaty zajmują osobną linię i rozwijają się po naciśnięciu klawisza Enter, spacji lub kliknięciu, również w przypadku wpisów bez ustrukturyzowanych metadanych. Kolory tekstu i poziomów ważności dopasowują się do aktywnego jasnego lub ciemnego motywu.
Wyszukiwanie dopasowuje dosłowny tekst komunikatu w zapisanych rekordach. Filtr poziomu dopasowuje każdy wybrany poziom dokładnie — zarówno w widoku na żywo, jak i historycznym. Wybierz `unknown`, aby znaleźć komunikaty, których źródło nie dostarczyło rozpoznawalnego poziomu ważności. Aby uzyskać ten sam wybór na zdalnym węźle, użyj `omnitron logs <app> --node <node> --level unknown`. Hierarchiczny filtr CLI, taki jak `--level warn`, obejmuje również wyższe poziomy ważności. Rozwiń wiersz, aby sprawdzić jego węzeł źródłowy, ustrukturyzowane metadane oraz — gdy obecny jest `traceId` — przejść bezpośrednio do tego rozproszonego śladu w **Traces** bez utraty filtrów logów.

Przycisk kopiowania udostępnia polecenie `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` dla wybranego zakresu aplikacji i węzła. Filtry wyszukiwania, poziomu oraz czasu nie są uwzględniane w tym bazowym poleceniu; opcja CLI `--grep` przyjmuje wyrażenie regularne.

### Metryki {#metrics}

Widok **Metrics** wykorzystuje wykresy Prism dla CPU oraz pamięci rezydentnej, z oknami 5-minutowym, 15-minutowym i 1-godzinnym. Przedziały czasowe to odpowiednio średnie 10-sekundowe, 30-sekundowe i 1-minutowe. Etykiety czasu używają lokalnej strefy czasowej przeglądarki, a wartości w bajtach korzystają z jednostek binarnych (KiB, MiB, GiB). Wykorzystanie CPU nie jest ograniczane do 100%.

W systemowym obszarze roboczym karty podsumowują procesy kontrolera. W projekcie zliczają aplikacje w wybranych stosach, korzystając z tego samego inwentarza co widok **Applications**. Historia zachowuje tożsamość metryki, aplikacji oraz węzła raportującego. Zdalne aliasy stosów są rozwiązywane na podstawie wdrożeń stosów oraz rejestru węzłów; pasująca nazwa aplikacji na innej maszynie nie jest uwzględniana. Domyślnie prezentowane są sumy dla aplikacji; linie procesów potomnych można włączyć opcjonalnie i nie wolno ich dodawać do sum procesu nadrzędnego.

- Wybierz znacznik serii kursorem lub klawiaturą, aby go ukryć albo pokazać, i porównuj bezpośrednio opisane źródła CPU oraz pamięci (w tym przystępne, kompaktowe odczyty na ekranach mobilnych).
- Przycisk **Data** otwiera przewijaną klawiaturą tabelę z najnowszą wartością, średnią, wartością szczytową, liczbą próbek oraz czasem ostatniej próbki. Średnia i wartość szczytowa dotyczą zwróconych przedziałów, a nie surowych ekstremów na poziomie pojedynczych zdarzeń.
- Brakujące przedziały przerywają linię wykresu. Puste okno i nieudane zapytanie mają różne stany; nieudane odświeżenia zachowują poprzedni wykres wraz z widocznym ostrzeżeniem.
- Przełącznik **Live** steruje 10-sekundowym odpytywaniem. Ręczne odświeżanie pozostaje dostępne. Zmiana zakresu lub okna wczytuje dany wybór jednorazowo nawet wtedy, gdy tryb Live jest wstrzymany.
- Zbieranie logów obejmuje jawnie całego demona. Opcjonalny panel **Log store** pokazuje skumulowane liczniki dla wszystkich projektów, niezależnie od wybranego okna czasowego. Skanowanie magazynu uruchamia się tylko wtedy, gdy panel jest rozwinięty, automatycznie co najwyżej raz na minutę.

Użyj [Kreatora dashboardów](#dashboard-builder) w dowolnym obszarze roboczym, aby komponować panele. Jego wykresy CPU i pamięci korzystają z tych samych przechowywanych obserwacji co strona **Metrics** projektu.

### Topologia {#topology}

Akcja **Workspace** otwiera [edytor celów](./topology.md): wersjonowane szkice, walidację rozmieszczenia, dowody połączeń oraz akceptację po przeglądzie. Zaakceptowane cele są oddzielone od konfiguracji wdrożeń i restartów; edytor nie wykonuje migracji w czasie rzeczywistym.

`/topology` to diagram wdrożenia budowany na podstawie `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` oraz `OmnitronInfra.listContainers`. Pokazuje on maszyny, aplikacje, udostępnione usługi oraz bramę wybranego stosu. Krawędzie reprezentują zadeklarowaną własność lub zależności usług, a nie zaobserwowany ruch sieciowy. Niekompletny odczyt jest jawnie oznaczany.

Graf otwiera się w czytelnej skali (100%, gdy mieści się jedna karta), zamiast zmniejszać całe wdrożenie, aby zmieścić je w oknie. Kompaktowe karty Prism pokazują nazwę, stan i kluczowe odczyty; listy procesów, identyfikatory obrazów oraz pełna konfiguracja pozostają w inspektorze. Grafy zależności wykorzystują tory konsument/dostawca z wyraźnym korytarzem trasowania; na wąskich ekranach układają się w jedną kolumnę. Grafy bez dowodów zależności używają kompaktowej siatki. Inspektor Connections wyjaśnia dowody dla każdego połączenia.

Pasek narzędzi zapewnia wyszukiwanie węzłów, widoki grafu i listy, powiększenie, blokadę rozmieszczenia, tryb pełnoekranowy oraz odświeżanie. Przycisk **Fit graph** pokazuje wszystkie węzły. Kliknij wartość procentową, aby wrócić do czytelnej skali. Przeciągaj płótno, aby przesuwać widok, uszczypnij, aby powiększyć, lub przytrzymaj Ctrl/Command podczas przewijania, aby zmienić skalę. Gdy płótno ma fokus, klawisze strzałek przesuwają widok, `+` i `-` zmieniają powiększenie, `0` dopasowuje graf do okna, a `1` przywraca czytelny widok. Minimapa ma margines wokół widocznego obszaru i pojawia się wtedy, gdy płótno ma wystarczająco dużo miejsca — również przy otwartym inspektorze.

Przeciągnij kartę, aby zmienić jej położenie. Karta z fokusem porusza się za pomocą klawiszy strzałek. Przytrzymaj Shift, aby przesunąć ją dalej. Opcja **Lock node positions** zapobiega przypadkowemu przesunięciu. Rozmieszczenie zachowuje się między odpytywaniami i przeładowaniami w tej przeglądarce dla wybranego projektu i stosu. Przycisk **Arrange nodes** czyści te pozycje i przywraca układ responsywny. Wyszukanie lub wybranie węzła sprowadza go w obszar widoku w czytelnej skali. Przesunięcie karty zmienia wyłącznie jej pozycję na mapie.

Zadeklarowane powiązania korzystają z osobnych portów i omijają pośrednie karty. Współdzielone zależności używają oddzielnych torów. Połączenia między kartami w tej samej kolumnie wykorzystują wolną przestrzeń obok nich. Szerokie płótna układają grupy wdrożeniowe obok siebie. Wąskie ekrany prezentują jedną kolumnę. Wybierz węzeł, aby podświetlić jego bezpośrednie powiązania, lub wybierz **Focus links**, aby je wyizolować. Otwórz **Connections**, aby zobaczyć zapisane dowody. Jeśli karta zasłania trasę, jej relacja nadal pozostaje dostępna na tej liście.

Wybranie węzła otwiera inspektor obok grafu na szerokich oknach oraz okno modalne na wąskich ekranach. Zakładki Prism udostępniają dostępne widoki przeglądu, połączeń, konfiguracji, metryk i logów. Historia CPU i pamięci dla aplikacji lokalnych pochodzi z usługi metryk, a nie z próbek generowanych w momencie otwarcia szuflady. Odczyty aktualizują się wraz z odpytywaniem; zmiana zakresu czyści poprzedni wybór. Nieznana pojemność hosta nie jest renderowana jako wskaźnik zegarowy. Lokalne kontrolki cyklu życia podlegają uprawnieniom Console; aplikacjami zdalnymi nadal zarządza się przez ich macierzysty stos.

### Kontenery {#containers}

Widok `/containers` w obszarze roboczym Omnitron pokazuje inwentarz Dockera tego kontrolera, w tym kontenery płaszczyzny sterowania oraz nieprzypisane. W projekcie opcja **All stacks** pokazuje lokalne kontenery należące do tego projektu oraz linki do jego zdalnych stosów. Wybór lokalnego stosu zawęża tabelę do przypisanych do niego etykiet własności. **Local total** zlicza wiersze w tym zakresie.

Wybranie stosu zdalnego lub klastrowego pokazuje infrastrukturę tylko do odczytu pogrupowaną według węzłów, z takimi samymi obserwacjami jak na stronie szczegółów stosu. Każdy dostępny wiersz pokazuje usługę i kontener wraz ze zgłoszonymi portami, cyklem życia, kondycją i konfiguracją. Węzeł może zgłosić pusty inwentarz. Niedostępny inwentarz pokazuje swoje pokrycie oraz ewentualny zgłoszony powód. Rozwiń **Configured services**, aby sprawdzić deklaracje, których stan uruchomieniowy nie został jeszcze zaobserwowany.

Bezpośrednie wejście wczytuje brakujące lokalizacje stosów przez współdzielony magazyn projektu. Nieznane lokalizacje pokazują stan ładowania; nieudane odczyty wyjaśniają przyczynę błędu i udostępniają akcję Retry. Strona nigdy nie traktuje niedostępnych metadanych stosu jako dowodu, że nie istnieją żadne stosy zdalne. Pasek statusu odpowiada za ciągłe odświeżanie, a równolegli odbiorcy współdzielą jedno żądanie.

Inwentarz pokazuje zaobserwowany status, obraz, kondycję, opublikowane porty oraz zakres. Status **Not reported** nie potwierdza sprawności. Logi można przeglądać bezpośrednio z wiersza. Uruchamianie, zatrzymywanie, usuwanie oraz wczytywanie logów wiążą każdą mutację z dokładnym identyfikatorem Dockera przeglądanego kontenera (`expectedContainerId`), pokazują postęp na docelowym kontenerze i blokują równoległe duplikaty działań, dzięki czemu nieaktualne kliknięcie nie może zadziałać na odtworzonym kontenerze. Po żądaniu cyklu życia Console odświeża zaobserwowany inwentarz przed odblokowaniem kolejnej akcji. Przekroczenie limitu czasu lub rozłączenie RPC oznacza, że potwierdzenie jest niedostępne: operacja mogła się już zakończyć. Console sygnalizuje tę niepewność i nigdy nie ponawia mutacji automatycznie. Jeśli odświeżenie również się nie powiedzie, tabela zachowuje ostatni inwentarz wraz z osobnym błędem odczytu; sprawdź bieżący stan przed ponowieniem próby. Inne błędy zachowują zgłoszoną przyczynę. Akcje cyklu życia nadal podlegają rolom oraz własności. Wskaźnik **Read only** wyjaśnia ograniczenia klastra lub platformy; ustaw na nim fokus, aby poznać powód.

### Wdrożenia {#deployments}

Otwórz **Deployments** w systemowym obszarze roboczym, aby zobaczyć transfery i odnotowane uruchomienia w obrębie projektów. Wybierz projekt lub stos, aby zawęzić tabelę. Odnotowany stos ze znanym właścicielem zawiera odnośnik do stosu w tym projekcie. Otwórz **Stacks**, aby sprawdzić jego bieżący stan, **Releases**, aby wybrać kompilację, lub **Audit**, aby przejrzeć pełną historię zdarzeń.

Domyślna tabela pokazuje ostatnie odnotowane uruchomienie dla każdego stosu, w tym jego źródło, aktora oraz wydanie, jeśli zostały zapisane. Nie stanowi to dowodu na to, co działa obecnie. Oddzielna tabela starszych aplikacji zachowuje wcześniejsze rekordy, których żądane etykiety wersji i statusy powodzenia nie potwierdzały wdrożenia artefaktu. Jej dawna ścieżka mutacji jest wyłączona zarówno w RPC, jak i w Console; do wdrażania lub powrotu do poprzedniego wydania używaj przepływu wydań i stosów.

Obserwacje transferów podążają za wybranym projektem i stosem, w tym za zaimportowanymi konfiguracjami. Każdy wiersz pokazuje węzeł, aplikację, ostatnią fazę oraz komunikat diagnostyczny. **Transfer details** udostępnia identyfikator operacji, czas obserwacji oraz ewentualny identyfikator wydania. Nieaktualna lub przerwana obserwacja sygnalizuje, że status ukończenia jest nieznany. Starsze kontrolery mogą zwracać nieprzypisane obserwacje, które mają osobną rozwijaną listę. Strona żąda tylko widoków dozwolonych dla bieżącego użytkownika. CLI udostępnia te same obserwacje za pomocą `omnitron stack progress`.

### Alerty {#alerts}

Otwórz sekcję **Alerts** w nawigacji globalnej, aby przeglądać alerty ze wszystkich przestrzeni roboczych. Gdy pasek stanu wyświetla liczbę uruchomionych alertów, wybierz ją, aby przejść bezpośrednio do **Active Alerts** pod adresem `/alerts#firing`. Działa to również z poziomu przestrzeni roboczej projektu. Odnośnik na pasku stanu wymaga uprawnień do odczytu podsumowania alertów, aktywnych alertów oraz reguł.

Powiadomienia systemowe i dźwiękowe korzystają z uprawnienia do odczytu aktywnych alertów. Pierwszy udany odczyt zapisuje alerty, które są już uruchomione. Kolejne alerty o poziomie ważności równym lub wyższym od wybranego w **Settings** mogą powiadamiać Cię z dowolnej strony, w tym z karty działającej w tle. Cofnięcie dostępu lub wylogowanie powoduje odrzucenie oczekujących odczytów. Nowo autoryzowana sesja rozpoczyna się z własną listą aktywnych alertów.

Lista aktywnych alertów prezentuje maksymalnie 100 najnowszych uruchomionych alertów wraz z ich poziomem ważności, treścią komunikatu i czasem wystąpienia. Potwierdzony alert pozostaje na liście do momentu jego rozwiązania. Jeśli alerty ustąpią przed otwarciem odnośnika, sekcja informuje o braku aktywnych alertów. Potwierdzenie alertu oraz edycja jego reguły wymagają odpowiednich uprawnień; aktualizacje i usunięcia reguł przekazują optymistyczne pole `expectedRevision`, dzięki czemu współbieżne modyfikacje kończą się czystym błędem zamiast cichego nadpisywania zmian.

Ujednolicony panel boczny **Notifications** (zbudowany z użyciem komponentu `NotificationCenter` z biblioteki Prism) łączy powiadomienia o alertach i przepływach w jednym kanale oraz synchronizuje prywatne potwierdzenia odczytu dla danego konta między kartami za pośrednictwem `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` i zdarzenia push `daemon.inbox_changed`. Okna przeglądu korzystają z komponentu `ReviewDialog` z biblioteki Prism, dzięki czemu nagłówki i przyciski potwierdzenia pozostają widoczne podczas przewijania długich zestawień.

### Potoki {#pipelines}

Otwórz **Pipelines**, aby edytować definicje, oraz **Runs**, aby przejrzeć kroki zapisanego uruchomienia. Wybrana przestrzeń robocza filtruje definicje według ich bieżących celów, a uruchomienia według celów zapisanych w momencie dopuszczenia; możesz wyszukiwać uruchomienia bezpośrednio i sprawdzać oryginalną nazwę automatyzacji każdego z nich wraz z jego zakresem docelowym. Definicja z celami w kilku stosach pojawia się w każdej pasującej przestrzeni roboczej. Starsze potwierdzenie zawierające wyłącznie projekt widnieje w widoku **All stacks** dla tego projektu. W przypadku przerwanego uruchomienia użyj opcji **Inspect remote receipts**, aby sprawdzić cel, lub **Continue remaining steps**, aby wznowić przejrzaną pracę.

### Ślady {#traces}

`/traces` to przeglądarka rozproszonego śledzenia o zasięgu systemowym, oparta na metodach `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` oraz `OmnitronTraces.getServiceMap`. Przejście z poziomu pola `traceId` we wpisie dziennika otwiera i ładuje pasujące ślady bezpośrednio w jednym zapytaniu, zachowując kontekst nawigacji. Wywołania RPC dla listy oraz mapy usług wykonują się równolegle przez `Promise.allSettled` w 15-sekundowym cyklu odpytywania (z możliwością ręcznego odświeżenia przyciskiem na pasku narzędzi lub klawiszem `R`), dzięki czemu błąd jednego punktu końcowego wyświetla ostrzeżenie bez czyszczenia drugiego widoku.

Listę ostatnich śladów (do 50 pasujących śladów stronicowanych za pomocą `AdminDataTable`) możesz filtrować według pól **Service**, **Operation** i **Min duration (ms)** albo wyczyścić wszystkie filtry jednym kliknięciem. Rozwinięcie wiersza śladu otwiera hierarchię **SpanWaterfall** pokazującą usługę, operację, względny pasek osi czasu, czas trwania oraz etykietę stanu `ok` / `error` dla każdego spana. Obok listy widok **Service Map** zestawia w tabeli liczbę wywołań między źródłem a celem, średnie opóźnienie oraz odsetek błędów (wyróżniany po przekroczeniu progu 5%).

### Węzły {#nodes}

`/nodes` — inwentarz węzłów floty. Dla każdego węzła:
- Stan, nazwa hosta, znacznik czasu ostatniej aktywności.
- Pasek dostępności (90 dni zielonych/żółtych/czerwonych segmentów — zasilany przez `getUptimeBar`).
- Czas ostatniego odnotowanego sprawdzenia kondycji odświeża się wraz ze stanem węzła, niezależnie od wolniejszej agregacji historycznej. Niedostępny odczyt historii zachowuje ostatni dowód i wyświetla ostrzeżenie.
- Test łączności SSH.
- Akcje dla węzła: opróżnienie (drain), usunięcie, edycja.
- Edycja hosta, portu SSH, użytkownika lub metody uwierzytelniania węzła czyści wszystkie wprowadzone robocze poświadczenia SSH i blokuje przycisk **Save** do czasu jawnego wybrania klucza z listy lub hasła dla nowego miejsca docelowego; wykryte klucze nigdy nie są wybierane automatycznie. Zmiana nazwy węzła zachowuje zapisane poświadczenia. Zastąpienie zaszyfrowanego klucza wymaga podania nowego hasła klucza (passphrase) albo jawnego zaznaczenia opcji usunięcia zapisanego hasła. Utrata dostępu do wykrywania kluczy czyści wyłącznie pola klucza i hasła klucza.
- **Diagnose** raportuje uczestnictwo w klastrze, niezdrowe aplikacje na węźle (wygaszając nieaktualne testy gotowości zamiast prezentować dawne pozytywne wyniki jako bieżące) oraz operacje odbiorcy ogłaszane przez ten backend; filtry niezdrowych węzłów zachowują fokus podczas badania diagnostyki w wybranym zakresie. Brakujące potwierdzenie uczestnictwa ze starszego demona jest prezentowane jako nieznane.

W sekcji **Nodes → Managed backend updates** administrator wybiera kompilację oraz kolejność serwerów. Opcja **Stage from controller catalog** dystrybuuje dopasowane, zapieczętowane środowisko uruchomieniowe na każdy serwer. Przygotowanie natychmiast zwraca odnośnik i pokazuje postęp kwalifikacji. Przed wybraniem **Apply reviewed plan** zweryfikuj kandydata, właściciela oraz cel wycofania zmian dla każdego serwera. Osoby z uprawnieniami do podglądu mogą ponownie otworzyć potwierdzenie, aby sprawdzić, co zostało ukończone i na którym etapie wykonanie zostało zatrzymane. Zobacz [przekazanie floty](./backend-handoff.md#upgrade-a-fleet-of-managed-backends), aby zapoznać się z przygotowaniem artefaktów, poleceniami CLI i odzyskiwaniem po awarii.

### Kopie zapasowe {#backups}

Otwórz **Infrastructure → Backups** (`/backups`, zasięg systemowy), aby przeglądać pokrycie kopiami zapasowymi, wpisy archiwów oraz potwierdzenia operacji bez wykonywania mutacji. Strona wymaga co najmniej jednej z metod: `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` lub `OmnitronBackups.listOperations`. Każda karta ładuje się niezależnie po otwarciu, posiada przycisk ręcznego odświeżania **Refresh** i ukrywa poprzednie wiersze w razie niepowodzenia odczytu:

- **Coverage** (`getBackupStatus`): ostrzeżenia o wstrzymaniu dopuszczania lub niepotwierdzonych operacjach, skonfigurowane harmonogramy (kolejne uruchomienie, wynik ostatniego przebiegu, liczba błędów, pominiętych oraz wykluczonych elementów), zaplanowane wykluczenia oraz pokrycie w podziale na stosy.
- **Archives** (`listBackups`): tabela z wyszukiwaniem po źródle pochodzenia, bazie danych, zasobniku (bucket) lub identyfikatorze archiwum wraz z datą UTC i rozmiarem, wyraźnie oznaczająca starsze nieodnotowane źródła pochodzenia oraz zakres treści obiektów.
- **Operations** (`listOperations`): oczekujące oraz przejrzane potwierdzenia kopii zapasowych i przywracania, zawierające identyfikatory operacji oraz stany `Reviewed · outcome still unknown`.

Wyświetlane wpisy archiwów i nazwy harmonogramów pochodzą z indeksu kontrolera; nie weryfikują one osiągalności miejsca docelowego ani nie dowodzą gotowości do przywrócenia. Do wykonywania mutacji i operacyjnego odzyskiwania użyj [`omnitron backup`](./cli.md#backups).

### Projekty {#projects}

`/projects` to wykaz projektów o zasięgu systemowym, odświeżany co 15 sekund, gdy karta jest widoczna, i odzwierciedlany przez przełącznik przestrzeni roboczych w nagłówku. Wyszukuj dodane projekty według nazwy lub ścieżki; każda karta wyświetla nazwę wyświetlaną i identyfikator projektu w wykazie, liczbę aktywnych stosów w stosunku do łącznej liczby zapisanych stosów (z rozróżnieniem na podstawowe i zaimportowane źródła konfiguracji), bezwzględną ścieżkę katalogu, włączone stosy oraz czas od dodania; kliknięcie karty otwiera przestrzeń roboczą danego projektu. Edycje wpisu chronią przed nieaktualnymi przeglądami w przypadku współbieżnej zmiany metadanych projektu.

Dostępne akcje wynikają z uprawnień `OmnitronProject`:

- **Create project** (`reviewProjectCreation` i `createProject`) — tworzy szkielet przejrzanego projektu startowego.
- **Add existing project** (`addProject`) — dopisuje do wykazu istniejący katalog repozytorium zawierający konfigurację Omnitron (po uprzednim podglądzie za pomocą `omnitron init --existing --check`).
- **Import stacks** (`importConfiguration`) — dołącza konfiguracje stosów z podkatalogów do wybranego projektu.
- **Project settings** (`updateProject`) — aktualizuje zapisaną ścieżkę repozytorium i wyświetla listę dołączonych konfiguracji stosów.
- **Remove project** (`removeProject`) — usuwa projekt z wykazu bez usuwania jakichkolwiek plików z dysku. Usunięcie pozostaje wyłączone, gdy `runningStacks > 0`, aż do zatrzymania wszystkich uruchomionych stosów w tym projekcie.

### System {#system}

Otwórz `/system`, aby sprawdzić hosta, na którym działa demon. Pole **Host** pozwala wybrać połączonego demona lub dodany do wykazu węzeł sieci mesh, jeśli Twoja rola zezwala na odczyty zdalne. Wybrany węzeł oraz karta szczegółów są zapisywane w adresie URL. Każdy odczyt identyfikuje raportującego hosta, czas pobrania oraz czas trwania pomiaru. Tryb **Live** odpytuje dane co pięć sekund, gdy karta jest widoczna. Wstrzymaj go, aby porównać wartości, lub użyj **Refresh system snapshot**, aby wykonać pojedynczy odczyt.

W wersji Omnitron 0.4.15 przycisk **Inspect storage** otwiera odczyty sprzętowe, gdy wybrany host zgłasza usterkę. Na karcie **Storage** stan sprzętu oraz pojemność systemu plików pozostają widoczne niezależnie. Możesz sprawdzić, ilu członków lustra (mirror) jest zsynchronizowanych, nawet gdy system plików ma dużo wolnego miejsca. Zobacz [Diagnozowanie zdegradowanego lustra](diagnostics.md#host-storage-health).

Kontroler odpytuje wybrany węzeł o jego własną migawkę poprzez uwierzytelnioną sieć mesh. Obie strony muszą obsługiwać ten odczyt. Jeśli starszy węzeł odrzuci poświadczenia sieci mesh, strona wskazuje nazwę węzła i uprawnienie wymagające weryfikacji. Użytkownik z rolą do podglądu może wybrać węzeł. Poświadczenie węzła może odpowiadać wyłącznie w imieniu własnego hosta.

Obciążenie CPU, przydzielona pamięć, najbardziej zapełniony punkt montowania oraz przepustowość sieci są prezentowane we wspólnym, zwięzłym podsumowaniu. Karta **Overview** zawiera czas pracy hosta i demona, pamięć procesu, raportowaną kompilację oraz rozwijane obciążenie poszczególnych rdzeni. Karta **Storage** wymienia wszystkie zgłoszone punkty montowania według stopnia wykorzystania wraz z liczbą dostępnych bajtów. Karta **Network** wymienia zgłoszone interfejsy zewnętrzne z obiema rodzinami adresów IP oraz prędkością łącza. Na zaktualizowanych węzłach równorzędnych (peers) przepustowość agreguje aktywne interfejsy zewnętrzne, gdy tylko próbki są dostępne. Starsze węzły raportują swój pierwotny zakres próbkowania sieci.

Częściowa migawka wymienia każdy brakujący kolektor wraz z przyczyną. Niedostępny węzeł równorzędny zachowuje własny ostatni odczyt z ostrzeżeniem. Przełączenie hosta czyści poprzedni odczyt. Migawka starsza niż 15 sekund jest oznaczana jako nieaktualna. Zegar zdalny wyprzedzający czas lokalny o ponad 15 sekund jest raportowany osobno. Narzędzie CLI i agenci mogą pobrać tę samą migawkę poleceniem `omnitron --json system --node <id>`.

### Kreator dashboardów {#dashboard-builder}

Otwórz `/dashboard-builder`, wybierz dashboard, a następnie opcję **Edit layout**. Przycisk **Add panel** pozwala wybrać liczbę aplikacji i sumaryczne zużycie zasobów, zachowaną historię CPU lub pamięci, awarie i restarty, środowisko uruchomieniowe kontrolera bądź aktywne alerty. Ustaw tytuł, szerokość oraz opcjonalną dokładną nazwę aplikacji. Panel aplikacji podąża za wybranym projektem i stosem. Panele kontrolera jawnie wskazują swój zakres.

Użyj opcji panelu, aby go edytować, przesunąć wcześniej lub później (w tym bezpośrednie przesuwanie z klawiatury z ochroną przed konfliktami przy jednoczesnych zmianach układu) albo usunąć. Akcje te działają z poziomu klawiatury. Na wąskich ekranach karty układają się w jedną kolumnę. Akcja **Data** na wykresie otwiera dokładne obserwacje, na których bazuje. Wykresy historyczne korzystają z zachowanych próbek z ich oryginalnymi znacznikami czasu. Brakujące próbki pozostawiają luki. Niedostępne źródło lub brak uprawnień są sygnalizowane na panelu, którego dotyczą. Nieudane zapytanie o alerty nie może zostać zamienione na zerową liczbę.

Gdy tryb **Live** jest wstrzymany, wybranie innego źródła danych lub okna historii powoduje jednorazowy odczyt. Przycisk **Refresh** żąda kolejnej obserwacji.

Menu **Dashboard options → Settings** zmienia nazwę, interwał odświeżania i okno historii. **New dashboard** otwiera pustą tablicę. **Duplicate** tworzy niezależny układ. **Export layout** i **Import layout** służą do przenoszenia wersjonowanego pliku JSON między przeglądarkami. Import weryfikuje układ i tworzy osobny dashboard. Zmiany układu są zapisywane w bieżącej przeglądarce. Jeśli pamięć przeglądarki odmówi zapisu, wyeksportuj układ z sesji przed zamknięciem okna. Dokument zawiera definicje paneli oraz filtry. Pomiary i uprawnienia pochodzą z docelowej instancji Console.

### Ustawienia {#settings}

Strona `/settings` udostępnia cztery zakładki Prism dla zalogowanego konta
oraz lokalnych preferencji alertów w przeglądarce:

- **General** — wyświetla bieżący profil konta (nazwę użytkownika, nazwę
  wyświetlaną, rolę, identyfikator użytkownika) obok karty **Backend runtime**
  (`BackendRuntimeCard`).
- **Security** — samoobsługowa zmiana hasła walidowana po stronie klienta za
  pomocą `consolePasswordError` przed wywołaniem `OmnitronAuth.changePassword`.
- **Sessions** — wyświetla listę aktywnych sesji z `OmnitronAuth.getActiveSessions`,
  oznacza bieżącą sesję (`current`), unieważnia pojedyncze pozostałe sesje
  poprzez `OmnitronAuth.signOut` oraz udostępnia przycisk **Revoke All Others**,
  gdy aktywna jest więcej niż jedna inna sesja.
- **Notifications** — lokalne dla przeglądarki (`localStorage`) przełączniki
  powiadomień na pulpicie (żądające uprawnienia przeglądarki `Notification`
  przy włączeniu), alertów dźwiękowych oraz minimalnego progu ważności
  (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Wybór motywu (**Light**, **Dark**, **Use system theme**) znajduje się w menu
**Account** w nagłówku, a nie w osobnej zakładce w Settings.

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
`omnitron_token` (za pośrednictwem `SessionTokenStorage` z pakietu Prism).
Wylogowanie czyści ten klucz i wywołuje `OmnitronAuth.signOut({ sessionId })`.
Metody `signIn`, `validateToken`, `validateSession`, `refreshSession` oraz
`signOut` deklarują anonimowy dostęp na poziomie transportu. Identyfikatory
sesji pozostają poświadczeniami na okaziciela (bearer credentials);
uwierzytelnione wylogowanie dodatkowo sprawdza własność sesji.

## RBAC w interfejsie użytkownika {#rbac-in-the-ui}

Aplikacja webowa korzysta z trzech ról ludzkich daemona (`viewer`, `operator`, `admin`) za pośrednictwem `OmnitronAccess.describe()`. Odpowiedź jest budowana na podstawie aktywnych dekoratorów RPC i reguł autoryzacji. W przeglądarce nie jest utrzymywana żadna niezależna macierz ról.

| Obszar | Zachowanie |
| --- | --- |
| Nawigacja i chronione strony | Wyświetlane tylko wtedy, gdy przyznano powiązaną metodę odczytu (`/audit` wymaga zarówno `OmnitronAudit.available`, jak i `OmnitronAudit.list`; projektowe `/pipelines` wymaga `OmnitronPipelines.listWorkspace`; `/backups` wymaga dowolnego uprawnienia odczytu `OmnitronBackups`) |
| Kontrolki mutacji i okna dialogowe | Ukrywane, gdy brakuje odpowiadającej im zdolności RPC |
| Access | Wyświetla uprawnienia do metod dla bieżącego konta; kontrolki kont administratora wymagają własnych uprawnień |
| Przestrzeń robocza SSH | Tylko dla administratora, ze sprawdzaniem aktywnej sesji i własności przy każdej operacji |
| Settings | Preferencje bieżącego konta/sesji oraz zmiana hasła |

`useAccess()` oraz `Can` korzystają z typowanych uprawnień `service.method`; `AccessBoundary` używa mechanizmu wejścia opartego wyłącznie na strażniku (guard-only auth entry) z pakietu Prism. Brak weryfikacji lub jej niepowodzenie nie przyznaje żadnych uprawnień. Daemon niezależnie egzekwuje każde żądanie. Zobacz [Dostęp do Console](./access.md), aby poznać ograniczenia i punkty rozszerzeń.

## Przepływ zdarzeń w czasie rzeczywistym {#real-time-event-flow}

Aplikacja webowa wykorzystuje `OmnitronEvents` do aktualizacji na żywo:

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

Console wykorzystuje dwa transporty dla jednego API Netron. Typowane wywołania, takie jak `OmnitronLogs.queryLogs` i `OmnitronNodes.getKernelRollout`, korzystają z transportu HTTP pod ścieżką `/netron/`. Zdarzenia wypychane (push) korzystają z transportu WebSocket pod ścieżką `/ws`. Przeglądarka uwierzytelnia swojego peer-a Netron i subskrybuje zdarzenia przez `OmnitronEvents`.

Aplikacja webowa subskrybuje zdarzenia przez pojedynczego klienta `DaemonWsClient`
(`src/netron/ws-client.ts`), który zasila współdzielony magazyn czasu
rzeczywistego. Pasek stanu utrzymuje subskrypcję przez cały czas trwania
uwierzytelnionej sesji w Console, w tym przy bezpośrednim wejściu na strony
Access, Files lub Terminal. Subskrypcje poszczególnych stron współdzielą to
samo połączenie; opuszczenie strony nie rozłącza paska stanu.

**Live** oznacza, że zarówno uwierzytelnienie, jak i subskrypcja zdarzeń
zakończyły się powodzeniem. **Polling** oznacza, że mechanizm push jest
niedostępny, a aktualizacje dostarcza odpytywanie z określonym limitem.
Zwolnienie ostatniego konsumenta natychmiast resetuje stan połączenia;
wcześniej połączona strona nie może pozostawić nieaktualnego wskaźnika Live.
Wylogowanie oraz unieważnienie sesji zamykają przypisane do nich subskrypcje.
Zasady te obowiązują każdą uprawnioną rolę.

## Tryby budowania i uruchamiania {#build--run-modes}

### Tryb deweloperski {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klient RPC używa względnego `baseUrl`, więc serwer deweloperski Vite
przekierowuje dla niego ruch do daemona (zobacz `vite.config.ts`):
`/netron/*` → `http://localhost:9801` (HTTP daemona) oraz `/ws` → transport
WebSocket Netron daemona na porcie `:9802`. Daemon musi być już uruchomiony
(`omnitron up`).

Serwer deweloperski działa celowo na porcie `9810`, poza zakresem `9800`–`9803`.
Wcześniej próbował zająć port `9802` — port WebSocket daemona — przez co
nie mógł wystartować, gdy działał daemon, z którym miał się komunikować,
a jego własne proxy `/ws` wskazywało na niego samego. Zaloguj się tym samym
kontem, którego używasz w wersji produkcyjnej — migracja `001_initial_schema`
tworzy przy pierwszym uruchomieniu daemona pojedynczego użytkownika `admin`
z hasłem `admin`, które należy zmienić w Settings → Security przed wystawieniem
usługi na zewnątrz. Uruchomienie Console cofa się do interfejsu loopback, dopóki
te domyślne dane są w użyciu. Proces główny (master) odmawia publicznego
ogłoszenia usług TCP/HTTP/WebSocket, dopóki weryfikacja poświadczeń nie
potwierdzi, że domyślne dane nie są już akceptowane; niedostępność weryfikacji
również blokuje publikację.

### Budowanie produkcyjne {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Skompilowana paczka trafia do katalogu `webapp/dist/`. **Nie** jest ona
serwowana bezpośrednio przez daemona — polecenie `omnitron webapp start`
uruchamia kontener `omnitron-nginx`, który montuje katalog `dist/`, udostępnia
go na porcie `:9800` i działa jako reverse proxy dla ścieżki `/netron/*`
kierowanej do nasłuchu HTTP daemona (`:9801`) oraz `/ws` kierowanej do jego
transportu WebSocket (`:9802`).

Działający kontener nginx może odczytywać ten katalog bezpośrednio. W celu
walidacji podczas gdy Console obsługuje ruch, użyj
[izolowanego budowania](#publishing-console-updates) z katalogu głównego
repozytorium Omni. Katalog wyjściowy musi być nowy.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktywuj backend i frontend razem, gdy zmiana dodaje nowe usługi RPC. Usługi
`OmnitronAccess` oraz `OmnitronTerminal` są podpinane podczas uruchamiania
procesu głównego (master); samo skopiowanie zasobów przeglądarkowych nie może
ich aktywować. Zaplanuj restart daemona z uwzględnieniem nadzorowanych obciążeń,
zweryfikuj nowe usługi za pomocą CLI, a następnie przełącz serwowane zasoby.
Zachowaj poprzednią wersję frontendu na wypadek wycofania zmian (rollback).

Przed restartem zanotuj status każdej aplikacji i stan jej procesów potomnych,
a nie tylko zbiorczą liczbę uruchomionych instancji. Sprawdź, czy natywne
pliki wykonywalne nadal istnieją, czy zainstalowany graf zależności rozwiązuje
właściwą instancję Titan oraz czy przechodzą niemutowalne kontrole środowiska
uruchomieniowego. Długo działające procesy mogą pozostawać w dobrym stanie nawet
po tym, jak ich zależności na dysku staną się niezgodne z czystym uruchomieniem.

Zachowaj poprzedni backend, frontend, konfigurację, spójną migawkę bazy danych,
pliki blokad (lockfiles) oraz rzeczywiste artefakty zależności. Sama rewizja
źródeł ani manifest skrótów nie odtworzą niezarchiwizowanego środowiska
powiązanego dewelopersko. Nie zastępuj starego skrótu integralności eksperymentu,
aby dopuścić nowe zależności; utwórz odrębną kontynuację i zachowaj jej
wcześniejsze wyniki.

Po aktywacji zweryfikuj efektywne uprawnienia poleceniem `omnitron access show`,
porównaj każdy wcześniej działający proces ze stanem bazowym oraz sprawdź
kondycję aplikacji oprócz samego statusu procesu. Przetestuj widoki ról admin,
operator i viewer, unieważnianie sesji oraz niezależnie zweryfikowane połączenie
SSH. Sprawdź, czy zmiany zaufania i zdarzenia cyklu życia terminala pojawiają
się w dzienniku Audit. Po weryfikacji usuń tymczasowe konta testowe i zamknij
testowe powłoki.

### Otwieranie aplikacji webowej {#open-the-webapp}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron webapp build` | Kompiluje paczkę (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Uruchamia kontener `omnitron-nginx` serwujący pliki statyczne + bramkę (`-f`/`--force` tworzy go na nowo) |
| `omnitron webapp stop` | Zatrzymuje i usuwa kontener nginx |
| `omnitron webapp status` | Raportuje, czy kontener konsoli działa / jest w dobrej kondycji |
| `omnitron webapp open` | Otwiera działającą aplikację webową w przeglądarce systemowej (najpierw ją uruchamia, jeśli jest zatrzymana) |

Wszystkie polecenia cyklu życia Console obsługują flagę `--json`, zwracając
jeden ustrukturyzowany wynik bez opisów postępu. Niepowodzenie kroku następczego
po udanym uruchomieniu jest raportowane jako `outcome: "applied"`, zamiast
sugerować, że Console została ponownie zatrzymana. Użyj
`omnitron --json webapp status`, aby sprawdzić zaobserwowany stan kontenera;
zobacz [Wyjście CLI i wyniki cyklu życia](./cli.md#webapp-console-ui).


## Przełącznik projektów {#project-switcher}

Nagłówek pokazuje przestrzeń roboczą wskazywaną przez bieżący adres URL. Użyj menu przestrzeni roboczej, aby wrócić do projektu. Otwarcie odnośnika do innego projektu przenosi Cię do właściciela zasobu, nawet w nowej karcie. Przycisk Wstecz w przeglądarce wraca do poprzedniego adresu i jego filtra stosu.

## Puste i niedostępne dane {#empty--error-states}

Zakończona inwentaryzacja z zerową liczbą wpisów wyświetla stan pusty. Błąd
początkowego odczytu wyświetla komunikat błędu oraz akcję ponowienia próby.
Gdy odświeżenie zakończy się niepowodzeniem po wcześniejszym sukcesie, strony
zachowujące ostatnią obserwację oznaczają ją jako nieaktualną. Odmowa dostępu
czyści chronione odczyty w widoku, którego dotyczy. Opóźniona odpowiedź z
poprzedniego widoku nie może ponownie go wypełnić. Przed ponowieniem próby
sprawdź bieżącą przestrzeń roboczą oraz uprawnienia.

## Charakterystyka wydajnościowa {#performance-characteristics}

- **Code-splitting** — każda strona jest ładowana przez `React.lazy`.
- **HMR** — Vite + SWC; natychmiastowe w trybie deweloperskim.
- **Polling + push** — strony odpytują daemona w zadanych odstępach czasu,
  a współdzielony magazyn czasu rzeczywistego `zustand` aplikuje zdarzenia
  wypychane (push); brak warstwy cache TanStack/React Query.
- **WebSocket** dla subskrybentów `OmnitronEvents` — jedno gniazdo
  `DaemonWsClient` na kartę przeglądarki.

## Dodawanie nowej strony {#adding-a-new-page}

1. Umieść stronę w katalogu `src/pages/` i dodaj jej leniwą trasę w pliku `src/routes/index.tsx`.
2. Zadeklaruj zakres systemowy lub projektowy strony, wymagane uprawnienia RPC oraz obsługę filtra stosu w `src/routes/navigation.tsx`. Pasek boczny, paleta poleceń oraz strażnik tras odczytują tę samą definicję. Do linków prowadzących do zasobów używaj współdzielonego kreatora adresów URL przestrzeni roboczej.
3. Odczytuj dane za pośrednictwem typowanej usługi Netron w `src/netron/client.ts`. Wykorzystuj ponownie współdzieloną inwentaryzację dla danych projektu oraz `usePolledResource` dla odczytów odświeżanych niezależnie.
4. Przetestuj bezpośrednie wejście na stronę, przełączanie przestrzeni roboczych oraz rolę o najmniejszych uprawnieniach mogącą korzystać ze strony.

## Antywzorce {#anti-patterns}

- **Przechowywanie sekretów w `localStorage`.** Przechowuj tam wyłącznie token
  uwierzytelniania; właściwym miejscem na faktyczne sekrety jest
  `OmnitronSecrets` daemona.
- **Odpytywanie (polling) zamiast subskrybowania.** Gdy `OmnitronEvents` już
  emituje daną zmianę, użyj go — oszczędza to daemonowi wielu zbędnych
  zapytań RPC.
- **Omijanie `AuthGuard`.** Każda chroniona trasa powinna znajdować się pod
  opakowaniem `<AuthGuard>`; doraźne sprawdzanie uwierzytelniania na
  poszczególnych stronach prowadzi do rozbieżności.
- **Bezpośrednie wywoływanie daemona za pomocą `fetch`.** Korzystaj z
  typowanych proxy usług z `src/netron/client.ts` — przenoszą one token na
  okaziciela (bearer token) i zapewniają typowanie end-to-end na podstawie
  DTO daemona.

## Administracja SSH i rolami {#ssh-and-role-administration}

[Obszar roboczy SSH](./terminal.md) zapewnia niezależne karty terminala, widok dzielony, wyszukiwanie, przegląd wklejanej treści oraz wspólny cykl życia CLI i backendu przez Xec. Jest ładowany leniwie i pozostaje zamontowany podczas nawigacji po pierwszym użyciu.

[Dostęp](./access.md) prezentuje politykę działającego demona każdej roli ludzkiej. Administratorzy mogą tworzyć konta, zmieniać role i unieważniać sesje. Zmiany kont oraz odpowiadające im wpisy audytu są zatwierdzane wspólnie; zapytania o katalog kont nigdy nie zwracają skrótów haseł ani sekretów drugiego składnika.

## Kompaktowa nawigacja i przewijanie {#compact-navigation-and-scrolling}

Strony Konsoli wykorzystują pojedynczą ścieżkę okruszków do określania lokalizacji i nawigacji. Ukryty nagłówek pierwszego poziomu oraz tytuł karty przeglądarki zachowują nazwę strony na potrzeby dostępności. Nadrzędne elementy okruszków korzystają z routingu po stronie klienta, dzięki czemu przechodzenie między sekcjami zachowuje zamontowane obszary robocze wraz z ich sesjami SSH. Akcje strony pozostają obok ścieżki okruszków; nagłówki treści nadal identyfikują karty i podsekcje.

Aktywny element paska bocznego wskazuje sekcję będącą właścicielem otwartego zasobu. Nadrzędne okruszki prowadzą do wykazów, które operator może odczytać. Przycisk Wstecz w przeglądarce przywraca stronę odsyłającą z jej pierwotnym obszarem roboczym i filtrem.

Powłoka aplikacji zajmuje cały dostępny obszar widoku. Jej nagłówek, nawigacja oraz pasek stanu pozostają w obrębie okna, podczas gdy zwykłe strony przewijają się w głównym obszarze. Panele SSH oraz płótno topologii zarządzają własnym wewnętrznym przewijaniem. Pasek stanu stopniowo ukrywa drugorzędne szczegóły na wąskich ekranach, zachowując informacje o połączeniu i kondycji aplikacji. Tokeny motywu Prism dostarczają kolory tła terminala, tekstu, kursora i zaznaczenia.


### Informacje zwrotne dla operacji {#feedback-for-operations}

Zadania wywołane przez użytkownika reagują natychmiast w miejscu wykonania akcji. Współdzielony komponent `OperationStatus` Konsoli wyświetla nazwę operacji, odpowiedni kontekst oraz czas oczekiwania; przyciski ładowania MUI zapobiegają wielokrotnym wysłaniom. Po dziesięciu sekundach status wyraźnie informuje, że nadal oczekuje na potwierdzenie. Są to wskaźniki oczekiwania, a nie szacunki postępu. Czytniki ekranu otrzymują status operacji bez odczytywania aktualizacji co sekundę; preferencje ograniczonego ruchu są respektowane.

Łączenie i zamykanie SSH, otwieranie i zapisywanie plików, sterowanie transferem, zmiany kont i ról, importowanie stosów, odczyty/plany/zmiany topologii, zapisywanie definicji automatyzacji, czyszczenie wydań oraz ręczne odświeżanie węzłów korzystają z tej informacji zwrotnej. Błędy pozostają w oknie dialogowym lub obszarze roboczym, w którym operacja została zlecona. Mutacje nie są automatycznie ponawiane. Przekroczenie limitu czasu żądania nie może być przedstawiane jako dowód na to, że zdalna operacja nie powiodła się lub została anulowana.

Podczas odświeżania w tle bieżący autoryzowany widok może zachować ostatni pomyślny odczyt. Jawne odświeżenie pokazuje własny stan oczekiwania. Transfery zachowują postęp bajtów i plików z demona; wysyłanie oczekujące na publikację nie oznacza zakończenia wyłącznie dlatego, że wszystkie bajty zostały przesłane.

Kontrakt projektowy dla każdej nowej akcji jest taki sam: natychmiastowe potwierdzenie przyjęcia, rzetelny stan oczekiwania, potwierdzony wynik albo błąd pozwalający na podjęcie działania oraz szczegóły na żądanie. Podstawową informację zwrotną należy utrzymywać obok kontrolki inicjującej; należy unikać zduplikowanych banerów i okien dialogowych. Nieznany stan ukończenia jest osobnym stanem, nigdy sukcesem ani zmyślonym procentem postępu. Fokus klawiatury oraz dostępne komunikaty o stanie są częścią akcji, a nie dodatkowym trybem interakcji.

CLI oraz agenci muszą otrzymywać te same kategorie wyników i identyfikatory diagnostyczne co Konsola. W HTTP RPC stabilne numeryczne kody błędów rozróżniają odmowę dostępu (403), utratę tożsamości (401), konflikty (409) oraz niedostępność organu autoryzującego (503). Ani wskaźnik ładowania, ani angielski komunikat błędu nie stanowią kontraktu automatyzacji.

### Odczytywanie rozwiniętego zdarzenia logu {#reading-an-expanded-log-event}

Rozwinięte zdarzenie kontynuuje wybrany wiersz na jednej powierzchni, z wąskim akcentem poziomu i wyrównanym kontekstem oddzielonym cienkimi separatorami. Komunikaty wielowierszowe zachowują podziały wierszy, a długie tokeny zawijają się w obrębie obszaru widoku. W wąskich oknach komunikat przenosi się poniżej czasu, aplikacji i poziomu, a pola metadanych układają się pionowo.

Naciśnięcie klawisza **Enter** lub **Space** na wierszu rozwija go. Klawisz **Escape** zwija zdarzenie i przywraca fokus na kontrolkę rozwijania. Pola aplikacji, czasy zdarzenia i przechwycenia, strumień źródłowy, ślad i etykiety pozostają czytelne bez otwierania karty JSON. Opcja **Raw event** udostępnia pełny oryginalny rekord, w tym sekwencję przechwycenia i metadane odbioru. Przycisk **Copy JSON** kopiuje ten rekord, a w razie błędu schowka udostępnia tekst możliwy do zaznaczenia.

### Tabele, filtry i nakładki {#tables-filters-and-overlays}

Współdzielone komponenty `Table` i `AdminDataTable` z Prism ograniczają przewijanie poziome do wnętrza `TableViewport`. Ustawienie fokusa na nazwanym obszarze tabeli umożliwia przewijanie klawiaturą; wiersze z `onRowClick` akceptują również klawisze Enter i Space bez przechwytywania zagnieżdżonych odnośników lub przycisków. Paginacja pozostaje poza przewijanymi wierszami i dostosowuje układ, gdy jej kontener jest wąski. `maxHeight` ogranicza wiersze, a nie paginację. Konsola nadaje szerokim tabelom operacyjnym minimalną czytelną szerokość zamiast ściskać ich kolumny w oknie.

Audyt to dostępna wyłącznie dla administratorów historia działań płaszczyzny sterowania w obrębie wszystkich projektów; selektor obszaru roboczego nie zawęża jej zakresu. Filtry zasobu, akcji i aktora są jawne. Każdy wiersz pokazuje zwięzły znacznik czasu, akcję, wynik i aktora. Rozwinięcie go kliknięciem, klawiszem Enter lub Space pozwala odczytać dokładny czas, zasób, pochodzenie oraz ustrukturyzowane szczegóły za pomocą tego samego mechanizmu renderowania pól co logi aplikacji. Escape zwija szczegóły. Długie identyfikatory zawijają się wewnątrz wiersza.

Plakietki aktorów zachowują rozróżnienie między **Local client** (`omnitron-local`, CLI lub MCP dopuszczonym przez prywatne gniazdo Unix), **System** (własnym działaniem demona), **Service** (innym podmiotem płaszczyzny sterowania) oraz **User** (kontem w Konsoli). Pełna zapisana tożsamość pozostaje dostępna w szczegółach; plakietka nie wymyśla nazwy użytkownika ani nie łączy odrębnych podmiotów.

Przycisk **Load older** zamraża widoczną stronę i podąża za identyfikatorem ostatniego wpisu. Serwer porządkuje remisy znaczników czasu według ID oraz porównuje znaczniki czasu wewnątrz PostgreSQL, dzięki czemu niższa precyzja znaczników czasu w JavaScript nie może pominąć rekordów. **Resume** lub **Refresh** przywraca najnowszą stronę. Usunięty kursor wymaga odświeżenia; niedostępna historia nie jest przedstawiana jako pusta, poprawna ścieżka audytu. Ustrukturyzowane szczegóły są ograniczone rozmiarem, a poświadczenia są redagowane zarówno przy zapisie, jak i odczycie, włącznie z zagnieżdżonymi tablicami ze starszych rekordów. Historyczne symbole zastępcze `[object]` nie mogą odzyskać informacji, które nigdy nie zostały zapisane.

Sekcja Dostęp korzysta ze zwięzłego menu akcji konta, zwijanego wykazu ról oraz wyszukiwania uprawnień z możliwością wyczyszczenia i jawnym stanem braku dopasowań. Uprawnienia nadal pochodzą z demona; zmiana układu wizualnego nie zmienia polityki.

Formularze i menu dziedziczą nadpisania MUI z Prism. Okna dialogowe wypełniają małe obszary widoku przy użyciu `100dvh`; ich zawartość przewija się, podczas gdy przyciski akcji pozostają osiągalne. Długie etykiety menu zawijają się, pary pól formularzy układają się pionowo w małych oknach, a drugorzędne akcje konta po zamknięciu przywracają fokus klawiatury na element wywołujący. Otwórz okno dialogowe potwierdzenia, aby przejrzeć operację; samo otwarcie menu lub formularza jej nie wykonuje.

Wybór obszaru roboczego korzysta z tego samego menu MUI oraz odstępów Prism co akcje wierszy, kontrolki Select i menu kontekstowe. Grupy menu mają symetryczne odstępy wokół separatorów, a samo menu przewija się w obszarze widoku jako pojedynczy region obsługiwany klawiaturą. Klawisze strzałek przenoszą między elementami; klawisze Home/End przechodzą na jego krańce. **Add project** otwiera istniejący formularz dodawania i jest dostępne wyłącznie przy uprawnieniu `OmnitronProject.addProject`; samo otwarcie formularza niczego jeszcze nie zapisuje.

Wszystkie testy Konsoli można uruchomić poleceniem `pnpm --dir apps/omnitron/webapp test`. Polecenie to obejmuje zarówno testy w `test/webapp`, jak i współlokowane testy w `webapp/src` z użyciem tych samych aliasów co zestaw pakietu, w tym rzeczywistych punktów połączeń węzłów topologii.

Konsola przekazuje współdzielony motyw `omnitronTheme` z Prism do `PrismProvider`. Motyw dostarcza powierzchnie jasne i ciemne, geometrię komponentów oraz stany interakcji.

## Obszar roboczy automatyzacji {#automation-workspace}

Administratorzy używają **Pipelines** do edycji zależności zadań, wybierania celów wykonania oraz przeglądu dokładnej definicji przed rozpoczęciem uruchomienia. Otwórz zapisane uruchomienie, aby zbadać jego kroki i wynik. [Wykonywanie i odzyskiwanie potoków](./automation.md)

**Flows** łączy źródła, decyzje i wyjścia. Administrator może przetestować przykładowe zdarzenie i sprawdzić proponowany efekt przed aktywacją grafu w wybranym obszarze roboczym. [Budowanie przepływu zdarzeń](./flows.md)

**Agent Studio** łączy operatora z zespołem za pośrednictwem lokalnych konektorów subskrypcyjnych. W systemowym obszarze roboczym wywiad może zarekomendować szablon startowy projektu. W projektowym obszarze roboczym rozmowa należy do danego projektu i może zostać ograniczona do jednego stosu. Operator przegląda propozycję. Tworzenie plików i wdrażanie korzystają z uprawnień oraz procesu przeglądu odpowiednich usług. [Wypróbuj Agent Studio](./studio.md#try-agent-studio)

## Konfiguracja obserwacji {#watch-configuration}

Ponowne włączenie obserwacji korzysta z ostatniej zaakceptowanej przez demona konfiguracji uruchomienia lub przeładowania, w tym konfiguracji wybranej z dodanego projektu. Nie wyszukuje ono ponownie niepowiązanej konfiguracji z katalogu roboczego wywołującego. Obserwatory budowania dla dodanych aplikacji pojawiają się w tym samym stanie obserwacji co klasyczne obserwatory plików.

Odczyty definicji, początkowe kompilacje oraz przebudowy w trybie obserwacji rozwiązują etykiety źródeł kompilatora i diagnostykę względem punktu wejściowego źródła. Nie zależą one od katalogu roboczego procesu kontrolera. Kod źródłowy pakietów obszaru roboczego jest kompilowany według tej samej polityki rozwiązywania ścieżek; zainstalowane pakiety zachowują swoją tożsamość zależności uruchomieniowych.


## Obszar roboczy plików {#file-workspace}

[Pliki](./files.md) zapewniają dwie niezależne lokalizacje węzłów w kartach, edycję tekstu z kontrolą wersji oraz trwałe kopie między węzłami. Karty Prism i widoki tabel współdzielą powłokę Konsoli; CodeMirror ładuje się dopiero po otwarciu dokumentu. Wąskie okna zachowują oba panele za przełącznikiem A/B. Domyślnym eksportem jest `/`, ograniczony autoryzacją administratora oraz kontem systemowym demona; konfiguracja węzła może ograniczyć katalogi główne, ustawić je tylko do odczytu lub wyłączyć dostęp. Wybranie jednego katalogu udostępnia jawne tryby archiwizacji plików oraz pakowania i przywracania, z formatami sprawdzanymi na wybranych węzłach. Postęp transferu rozróżnia migawki, kodowanie, bajty sieciowe, przywracanie i niepełną publikację; błędy czyszczenia zachowują dedykowaną akcję ponowienia.


## Współdzielone kontrakty API {#shared-api-contracts}

Konsola i CLI współdzielą kontrakty przesyłowe eksportowane przez `@omnitron-dev/omnitron/dto/services`. Pokrycie kopii zapasowych, zapytania audytu, kondycja węzłów, postęp wdrożeń oraz postęp budowania wydań są zadeklarowane we wspólnej warstwie DTO; implementacje demona korzystają z tych samych definicji. Istniejące eksporty typów usług pozostają dostępne dla zachowania zgodności. Sprawdzanie typów Konsoli nie ładuje implementacji demona, bazy danych ani usług, a test regresyjny grafu kompilatora egzekwuje tę granicę.

## Publikowanie aktualizacji Console {#publishing-console-updates}

W kopii roboczej źródeł polecenie `pnpm --filter @omnitron/console build` sprawdza typy i
buduje aplikację w katalogu tymczasowym przed publikacją. `omnitron webapp build`
korzysta z tej samej ścieżki. Nigdy nie pozwala Vite opróżnić katalogu obsługiwanego przez nginx.

Zasoby z haszami są umieszczane przed atomową podmianą nowego pliku HTML, podczas gdy
zamontowany katalog pozostaje na miejscu. Istniejące adresy URL nie mogą zmienić swojej zawartości bajtowej.
Publikator zachowuje co najmniej trzy generacje oraz siedmiodniowy okres karencji;
czyszczenie usuwa wyłącznie pliki odnotowane w wykazie publikacji, których bajty nie uległy
zmianie. Nigdy nie usuwa niepowiązanych plików. Wykaz oraz wyłączna blokada zapisu
znajdują się obok katalogu `dist`, poza katalogiem głównym serwera WWW. Awaryjnie zakończony publikator pozostawia blokadę
ze swoim PID do inspekcji; przed jej usunięciem upewnij się, że proces został zatrzymany.

Mechanizm zamrażania środowiska uruchomieniowego odrzuca pakiet zawierający katalog `webapp` bez
pliku `webapp/dist/index.html`. Przed zamrożeniem dołącz kompletną, wcześniej zbudowaną aplikację Console;
pakiet celowo pozbawiony interfejsu webowego całkowicie pomija katalog `webapp`. Nigdy nie modyfikuj zapieczętowanego
środowiska uruchomieniowego w celu dodania brakujących zasobów: przygotuj kompletny artefakt, zweryfikuj go, następnie
aktywuj poprzez przepływ pracy [przekazania backendu](./backend-handoff.md) i
uzgodnij stan kontenera Console poleceniem `omnitron webapp start`.

Buforowane są wyłącznie pomyślne odpowiedzi z zasobami: adresy URL z haszem treści są niezmienne;
zasoby bez hasza wymagają ponownej walidacji po godzinie. Odpowiedzi błędne, w tym
brakujące fragmenty (404), używają nagłówka `Cache-Control: no-store`. Zapobiega to sytuacji, w której tymczasowy
brak pliku utrzymuje przeglądarkę na niedziałającej trasie po przywróceniu działania. Przeglądarki,
które zapisały w pamięci podręcznej takie błędy ze starszych wersji, mogą wymagać twardego przeładowania.

Otwarta karta zachowuje załadowaną kompilację. Console porównuje swój identyfikator kompilacji z
wersją w `/console-version.json`, korzystając z
[monitora aktualizacji Prism](../frontend/prism/components.md#update-notices).
Dwa powiadomienia oferują akcję **Reload** z różnych powodów:

- **Console update available.** Serwer zwrócił inny identyfikator kompilacji.
- **This page could not load.** Nie udało się załadować zasobu. Sprawdź
  połączenie, zanim założysz, że dostępna jest nowa kompilacja.

Błąd trasy pozostawia otwarte edytory i terminale zamontowane w DOM. Zapisz wersję roboczą
i sprawdź wszystkie oczekujące operacje przed wybraniem **Reload**. Zabezpieczenie przed utratą niezapisanych zmian
w edytorze plików działa również przy jawnym przeładowaniu. Console
nie odświeża strony automatycznie ani nie ponawia polecenia.

Z katalogu głównego źródeł Omni użyj `pnpm exec xec build-console --out-dir`
z nowym katalogiem docelowym, aby sprawdzić, spakować i oznaczyć wersję kandydującą. Aby opublikować
ze zweryfikowanej kopii roboczej, uruchom poniższe polecenie. Buduje ono aplikację ponownie
i aktualizuje katalog `webapp/dist` tej kopii roboczej.

```bash
pnpm exec xec build-console
```

Zachowaj poprzednią zweryfikowaną kopię roboczą, blokadę i zasoby na potrzeby przywracania. Aktualizacja samego Console nie restartuje
demona, aplikacji ani procesów roboczych eksperymentów. Aktualizacja kodu backendu pozostaje
odrębną [operacją konserwacji demona](./daemon.md#updating-a-source-runtime).

Console konfiguruje silnik wykresów używany przez Prism wraz z rendererami wykresów liniowych/warstwowych oraz słupkowych,
legendami, obsługą klawiatury, paskiem narzędzi, eksportem i adnotacjami.
Pozostali konsumenci Prism zachowują swój domyślny silnik. Dodaj kolejne importy wykresów w
pliku `src/charts.ts` aplikacji Console podczas wprowadzania nowego typu wykresu. Fragmenty MUI/Emotion
zachowują źródłową kolejność inicjalizacji; po zmianie reguł podziału na fragmenty przetestuj zbudowaną aplikację w przeglądarce, nie polegając wyłącznie na zerowym kodzie wyjścia bundlera.

Zestaw testów regresyjnych publikatora obejmuje przerwanie podmiany pliku HTML, istniejące
zasoby otwartych kart, konflikty niezmiennych adresów URL oraz ograniczoną retencję. Uruchom go poleceniem
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Pokrycie historyczne w diagnostyce węzłów {#historical-coverage-in-node-diagnostics}

Odczyt replikacji oddziela zdrową bieżącą kolejkę od pokrycia z okresu przed wprowadzeniem
trwałych potwierdzeń. Rozwiń sekcję **History before receipts · coverage and gaps**,
aby zobaczyć każdy audytowany zakres źródłowy, sprawdzone i oczekiwane wiersze, istniejące oraz odtworzone
rekordy, czas weryfikacji, zachowaną precyzję oraz niedostępną wcześniejszą historię.
Wykorzystuje to ten sam materiał dowodowy co `omnitron node check`; zobacz
[procedurę odzyskiwania](./cluster.md#history-before-delivery-receipts).

Gdy zweryfikowane odzyskiwanie zamyka znaną lukę, rozwijany panel pokazuje jego wyjaśnienie,
czas weryfikacji oraz osobne źródło dowodu. Pierwotny audyt pozostaje dostępny;
żadne nierozwiązane ostrzeżenie nie jest czyszczone przez pomyślny odczyt bieżącej kolejki.


### Bieżący podgląd logów i pełna historia {#live-log-tail-and-complete-history}

Karta aplikacji rozpoczyna z maksymalnie 200 wpisami logów. Przy użyciu kursora
bieżący strumień (live tail) odpytuje serwer co dwie sekundy w ograniczonym oknie do 50
pasujących zdarzeń na odpytanie i przechowuje w przeglądarce do 2000 wierszy. Zapełnione
okno jest wyraźnie oznaczone: gwałtowny napływ zdarzeń może przekroczyć to, co wyświetla bieżący podgląd. Skorzystaj z
historycznego zakresu czasu i stronicowania, aby uzyskać kompletny zapis zachowany w bazie danych,
w tym zdarzenia docierające z opóźnieniem o wcześniejszych źródłowych znacznikach czasu. Wskaźniki przechwytywania/dziennika
oraz potwierdzenia bazy danych opisują trwałe składowanie niezależnie od
tego ograniczonego widoku. Zdrowy wskaźnik pozyskiwania danych nie oznacza, że każdy
zapisany wiersz jest obecnie widoczny na ekranie.


### Wydania i bieżące wdrożenia {#releases-and-current-deployments}

Widok **Deployment state** na stronie Releases oraz w szczegółach stosu łączy istniejącą
inwentaryzację projektu z historią wdrożeń. Pokazuje rzeczywistą
liczbę uruchomionych/skonfigurowanych aplikacji dla każdego stosu oraz osiągalność węzłów. Ostatnie odnotowane
wdrożenie ma osobno podaną datę i odnośnik. Liczba przechowywanych artefaktów kontrolera
korzysta z wybranego filtra projektu. Zbudowanie artefaktu nie uruchamia stosu.

**History: test** to neutralna etykieta historyczna. **Git: no remote branch** opisuje
obserwację systemu kontroli wersji z czasu budowania, a nie lokalne wdrożenie. Procesy, które
nie poświadczają swojego bieżącego wydania, wyświetlają **Current release not reported**. Nieudane
odczyty oraz nieosiągalne węzły pozostają nieznane. Odświeżanie inwentaryzacji ponownie wykorzystuje współdzielony
magazyn przestrzeni roboczej; zmiana projektu odrzuca spóźnione odpowiedzi ze starej przestrzeni roboczej.

Zweryfikowane potwierdzenia uruchomienia pojawiają się niezależnie od historii wdrożeń, wraz z pokryciem
na poziomie węzłów oraz konkretnymi przyczynami brakujących lub sprzecznych dowodów. **Inspect
installed files** uruchamia jawne porównanie tylko do odczytu z zachowanymi archiwami.
Akcja prezentuje postęp i utrzymuje wynik ze znacznikiem czasu oddzielnie od tożsamości
uruchomienia: zmodyfikowane zainstalowane pliki, niejednoznaczne wydania bazowe i nieobsługiwane backendy
węzłów nie stają się zweryfikowanym działającym wydaniem. Pasujące punkty wejścia są
oznaczane jako częściowe sprawdzenia, a nie pełna integralność instalacji.

Polecenie `omnitron release status <project>` korzysta z tego samego modelu odczytu; dodaj
`--inspect-installed`, aby wykonać to samo porównanie plików na dysku na żądanie. Zobacz
[Wydania i weryfikacja](./releases.md#understand-what-is-built-and-what-is-running),
aby poznać granice materiału dowodowego, format JSON oraz kody wyjścia.

## Zobacz także {#see-also}

- [CLI](./cli.md) — ten sam interfejs operatora dostępny z terminala
- [Dokumentacja referencyjna usług](./services-reference.md) — wszystkie wywołania RPC, z których
  korzysta aplikacja webowa
- [Architektura](./architecture.md) — miejsce aplikacji webowej w systemie
- [Prism](../frontend/prism/index.md) — dostarcza klienta RPC
  `@omnitron-dev/prism/netron` używanego przez aplikację webową oraz
  wybrane komponenty UI (większość interfejsu opiera się na MUI)
- [netron-browser](../frontend/netron/browser.md) — bazowy
  przeglądarkowy transport RPC, na którym opiera się klient netron z Prism
