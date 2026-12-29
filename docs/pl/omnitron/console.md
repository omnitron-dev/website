---
sidebar_position: 11
id: "pl/omnitron/console"
slug: "/pl/docs/omnitron/console"
title: "Konsola webowa"
description: "Znajdź właściwą aplikację, odczytuj razem gotowość i metryki oraz porównaj widok Console ze sprawdzeniem CLI tylko do odczytu."
locale: "pl"
canonicalId: "omnitron/console"
canonicalSha256: "30df480cb253939a"
---

# Konsola webowa {#web-console}

Console pomaga odpowiedzieć na dwa różne pytania. **Czy proces działa?**
Sprawdź jego instancję i generację. **Czy może obsługiwać ruch?** Zweryfikuj
testy gotowości aplikacji oraz ich ostatni odczyt.

Na obsługiwanej instalacji uruchom najpierw `omnitron webapp status`. Gdy
Console działa, otwórz adres URL z tego raportu i zaloguj się. Skrót
`omnitron webapp open` może również uruchomić tymczasową instancję Console, jeśli jest zatrzymana.
Do sprawdzenia tylko do odczytu użyj polecenia status.

Ten przewodnik dotyczy [Console 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43/apps/omnitron/webapp).
Korzysta z tych samych usług RPC Netron co CLI. Wybrana przestrzeń robocza
oraz Twoje uprawnienia decydują o tym, jakie dane i akcje są dostępne.

## Odczytywanie ostrzeżenia {#read-a-warning}

Zrzuty ekranu wykorzystują przykładowe dane z wersji zapoznawczej Console.
Porównaj stos, gotowość i metryki. Wybierz obraz, aby otworzyć go w pełnym rozmiarze.

<ConsoleGuide hydrate="visible" locale="pl" />

1. W **Sample → staging → Overview** porównaj **Process** i **Health**
   dla `search`. Wszystkie siedem aplikacji działa. Jedna zgłasza ostrzeżenie.
2. Otwórz **search → Overview**. Cztery z pięciu testów kończą się powodzeniem. Kolejka indeksowania
   raportuje 42 oczekujące dokumenty, z których najstarszy trafił do kolejki 35 sekund temu.
3. Otwórz **Metrics**. Od uruchomienia procesu trzy żądania zwróciły kod 5xx.
   Kafelek opóźnień obejmuje 60 sekund, a wykresy pokazują pięć
   minut. Na podstawie samej tej sumy nie da się określić dokładnego czasu błędów.
4. Użyj **View logs** w przeglądzie aplikacji, aby zbadać przedział czasu
   wokół ostrzeżenia. Sprawdź, czy kolejka
   się opróżnia, zanim rozważysz restart. Sama liczba nie mówi,
   czy indeksowanie utknęło.

Aby uzyskać drugi widok tego samego stosu, użyj
[kreatora poleceń tylko do odczytu](./cli.md#inspect-one-stack) z projektem
`sample` i stosem `staging`. Jeśli którakolwiek z tych nazw różni się od Twojego bieżącego
celu, najpierw przełącz przestrzeń roboczą.

### Które uruchomienie odczytuję? {#which-launch}

Na karcie lokalnej aplikacji odczytaj **Runtime → Generation** obok
uchwytu kontrolera i identyfikatora procesu. Aplikacja może zachować swoją nazwę po
restarcie. Sprawdź te trzy panele przed wyciągnięciem wniosku.

| Panel | Czego dotyczy odczyt | Co zrobić dalej |
| --- | --- | --- |
| **Overview** | Stan procesu i gotowość są rozdzielone. Raport z innej generacji nie potwierdza tego uruchomienia. | Najpierw przeczytaj ostrzeżenia i błędy. Jeśli raport wygasł lub odświeżenie się nie powiodło, sprawdź znacznik czasu przed poleganiem na wcześniejszych wynikach. |
| **Logs** | Końcówka logów śledzi lokalny uchwyt aplikacji. Może obejmować wiele uruchomień. | Porównaj znaczniki czasu z uruchomieniem. Użyj **Pause**, aby odczytać stabilne okno, oraz **Refresh logs**, aby pobrać dane jednorazowo. |
| **Metrics** | Agregacja dotyczy lokalnego uchwytu. Historia CPU i pamięci wymaga osobnego uprawnienia. | Wybierz **History**, a następnie **Data**, aby zobaczyć wartości najnowsze, średnie i szczytowe. Kreska oznacza brak bieżącej próbki. Zero oznacza zmierzone zero. |

**View logs** przenosi fokus na kartę Logs. Dodaj do zakładek adres URL aplikacji
z parametrem `?tab=logs` lub `?tab=metrics`. Wyszukiwany tekst nie trafia do adresu URL.
Zmiana panelu zatrzymuje odczyty w tle poprzedniego panelu.

## Zakres przestrzeni roboczej i stosu {#workspace-and-stack-scope}

**Omnitron** wyświetla kontroler oraz jego lokalne procesy. **Projects** otwiera rejestr. Wybierz projekt, aby pracować z jego stosami, aplikacjami i wdrożeniami. Strony takie jak **Logs** i **Topology** są dostępne w obu przestrzeniach roboczych i pokazują odpowiedni zasób.

Załóżmy na przykład, że projekty `reports` i `billing` uruchamiają aplikację o nazwie `api` w stosie `dev`. Z systemowego widoku **Overview** otwórz wiersz `reports/dev/api`. Docelowy adres to `/projects/reports/apps/dev/api`. Nagłówek wskazuje projekt, a na pasku bocznym aktywna jest pozycja **Applications**. Przy dostępie do inwentarza nadrzędny element ścieżki nawigacji otwiera listę aplikacji. Udostępniony link, nowa karta i przeładowanie wskazują tę samą aplikację. Przycisk Wstecz przeglądarki wraca do przestrzeni roboczej, z której przyszedłeś.

Wybierz **All stacks**, aby zobaczyć pełny inwentarz projektu. Wybierz konkretny stos, aby zawęzić listy, na przykład `/projects/reports/apps?stack=dev`. Szczegóły stosu mają własny adres, taki jak `/projects/reports/stacks/dev`. Wydanie należy do projektu, w którym zostało zbudowane, i może zawierać obserwacje z kilku stosów. Wybór stosu zawęża te obserwacje i ustawia początkowy cel wdrożenia.

Plakietka przestrzeni roboczej zlicza stosy projektu. Stopka podsumowuje bieżący zakres. Na wąskich ekranach nagłówek wyświetla samą nazwę stosu. Otwórz selektor, aby przeczytać długą nazwę w całości.

## Spójne rozmieszczenie akcji {#consistent-action-placement}

Poziome kontrolki na kartach i w wierszach umieszczają akcję usuwania na początku, z dodatkowym
odstępem przed zwykłymi poleceniami. Stopki kart utrzymują te zwykłe polecenia
razem na końcu, a grupy zawijają się na wąskich ekranach. Kontrolki zawierające wyłącznie ikonę
identyfikują swoją akcję i zasób na potrzeby technologii wspomagających.

Menu przepełnienia używają współdzielonego komponentu `RowActions`: najpierw zwykłe polecenia,
a na końcu polecenia destrukcyjne za separatorem. Nawigacja klawiaturą podąża za tą
kolejnością, a Escape wraca do elementu wywołującego. Okna dialogowe potwierdzenia umieszczają Anuluj
przed jawnym potwierdzeniem akcji destrukcyjnej. Zmiana kolejności kontrolek nigdy nie znosi
sprawdzania ról, ograniczeń własności, stanów wyłączenia ani kroków potwierdzenia.

## Jeden model obsługi klawiaturą {#one-keyboard-model}

Console używa trzech poziomów fokusu: **Console → obszar przestrzeni roboczej → kontrolka**.
Widoczna obwódka fokusu oznacza aktywną kontrolkę; zaznaczenie pliku jest niezależne od
kursora. Paleta poleceń używa tej samej autoryzowanej nawigacji co pasek boczny.
Polecenia klawiaturowe wywołują istniejące akcje i zachowują sprawdzanie uprawnień,
okna potwierdzenia oraz stany wyłączenia.

| Zakres | Klawisze | Akcja |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Znajdź dostępną stronę lub polecenie |
| Console | Ctrl/Cmd+/ | Otwórz przewodnik skrótów klawiaturowych |
| Obszary | F6 / Shift+F6 | Przejdź dalej / wstecz między nawigacją, narzędziami, tabelami i przestrzeniami roboczymi |
| Bieżący widok | `/`, R | Ustaw fokus na dostępnym wyszukiwaniu; odśwież bieżący widok |
| Kontrolki | Tab / Shift+Tab | Przechodź między kontrolkami; strzałki obsługują karty i menu |
| Tabele | Góra/Dół, Home/End, Page Up/Down | Przeglądaj wiersze; Enter otwiera, Spacja zaznacza, Escape wraca do widoku tabeli |
| Lista plików | Tab / Shift+Tab | Wejdź do panelu na listę plików; przełączaj A/B, również na wąskich ekranach |
| Pliki | Escape | Przełączaj między listą plików a jej kontrolkami |
| Lista plików | Shift+Góra/Dół, Spacja, Ctrl/Cmd+A | Rozszerz zaznaczenie, przełącz zaznaczenie pliku, zaznacz załadowane wpisy |
| Pliki | Enter, Lewo/Prawo, Alt+Lewo/Prawo | Otwórz, katalog nadrzędny/wybrany, historia katalogów |
| Pliki | Ctrl/Cmd+L | Edytuj bieżącą ścieżkę |
| Pliki | F2, F4, F5, Delete | Zmień nazwę, otwórz/edytuj, skopiuj do drugiego panelu, przenieś do kosza |
| Logi | Home | Przejdź do najnowszych wyświetlanych logów |
| Topologia | 0, 1 | Dopasuj graf, przywróć czytelną skalę |

Wejście do panelu plików za pomocą Tab z paska bocznego, klawisza F6 lub programowego fokusu ustawia go na
liście plików, tak samo jak wskazanie wiersza kursorem. Kolejne Tab przełącza A/B.
Escape przenosi do narzędzi panelu, gdzie działa zwykła nawigacja klawiszem Tab; Escape
wraca do listy. Kliknięcie pola tekstowego lub selektora celowo zachowuje jego
natywne zachowanie. F6 przenosi między obszarami przestrzeni roboczej, z pominięciem zagnieżdżonych ścieżek nawigacji.
Wychodzi również z pola wprowadzania SSH; w oknie edytora przełącza kolejno karty, narzędzia
i dokument tego okna, nigdy kontrolki w tle. Pozostałe skróty oraz wprowadzanie tekstu pozostają w obrębie tego obszaru;
Console nie przechwytuje wpisywanych poleceń, składania tekstu ani obsłużonych zdarzeń klawiszy.
Okna dialogowe zawieszają polecenia w tle. Zachowana, ukryta przestrzeń robocza Files lub SSH
nie może wykonywać skrótów dla innej strony.

Paleta poleceń wykorzystuje komponent `CommandPalette` z Prism; współdzielone zachowanie tabel i wyszukiwania
pochodzi z komponentów `TableViewport` i `SearchInput` z Prism. Nowe sekcje Console powinny używać
tych prymitywów oraz `data-keyboard-region` dla istotnych obszarów. Istniejące
przyciski wyszukiwania/odświeżania mogą udostępniać `data-console-command`; wyspecjalizowane przestrzenie robocze
rejestrują akcje kontekstowe przez `useConsoleActions`, aktywne wyłącznie gdy są widoczne.
Unikaj instalowania kolejnego globalnego nasłuchiwacza `keydown`. Utrzymuj wywołanie zwrotne każdego polecenia
współdzielone z jego kontrolką wskaźnika i ponownie sprawdzaj uprawnienia na granicy RPC.

## Dane o zależnościach w topologii {#dependency-evidence-in-topology}

Topologia łączy zmierzony stan procesów/kontenerów ze skonfigurowanymi relacjami.
`OmnitronProject.getTopology` używa tych samych definicji aplikacji, mechanizmu rozwiązywania
infrastruktury, kolejności zmiennych środowiskowych oraz referencji do sejfu stosu co kreator uruchomień.
Diagnostyka tylko do odczytu wykorzystuje przechwycone metadane startowe oraz pliki konfiguracyjne;
nigdy nie importuje skryptów startowych aplikacji ani nie kompiluje kodu źródłowego aplikacji. Metadane
są zachowywane podczas przekazywania między backendami. Gdy nie jest dostępna żadna przechwycona deklaracja,
zależności plikowe/środowiskowe nadal są wyświetlane, a pokrycie oznaczane jest jako niekompletne.
Wyodrębnia ona bazę danych, Redis, S3 oraz zadeklarowane punkty końcowe usług, a także `dependsOn`.
Nie jest wymagana osobna konfiguracja grafu. Usługi współdzielone otrzymują połączenia od
każdego konsumenta; zewnętrzne punkty końcowe są osobnymi węzłami ze stanem **configured / unknown**,
dopóki nie pojawią się niezależne dane z czasu wykonania.
Lokalny adres pętli zwrotnej (loopback) może zostać dopasowany do współdzielonego kontenera w innym projekcie na tym
samym demonie, gdy jego usługa i opublikowany port jednoznacznie identyfikują dokładnie jednego dostawcę.
Zdalne adresy loopback pozostają na swoim fizycznym węźle; niejednoznaczne dopasowania pozostają
skonfigurowanymi punktami końcowymi. Widok systemowy ogranicza ostrzeżenia o pokryciu specyficzne dla aplikacji do
wyświetlanych aplikacji, podczas gdy widoki projektów zachowują pokrycie swoich stosów.

Wybierz węzeł i otwórz **Connections**, aby zbadać dostawców, konsumentów oraz
klucze konfiguracji ustanawiające każdą relację. Strzałki wskazują od konsumenta do
dostawcy; połączenia własnościowe mają opis **Provisioned for**. Przerywane linie zależności opisują
konfigurację, a nie zmierzony ruch. Dane uwierzytelniające (userinfo), ścieżki URL, parametry zapytania, hasze
i poświadczenia nigdy nie trafiają do tej odpowiedzi topologii. Brakujące definicje lub
niedostępne wsparcie backendu powodują wyświetlenie komunikatu o niekompletnych danych zamiast
pozornie kompletnego, pustego grafu.

Systemowa przestrzeń robocza łączy aplikacje i kontenery tego demona ze zdalnymi
obserwacjami stosów z różnych projektów; przestrzeń robocza projektu zawęża ten inwentarz. To nie jest ślad pakietów: arbitralne
połączenia tworzone wyłącznie w kodzie aplikacji nie są wnioskowane, a bieżąca
konfiguracja może różnić się od procesu, który nie został jeszcze zrestartowany. Zielony
kontener potwierdza zgłoszony stan swojego zdrowia, a nie połączenie każdego konsumenta z nim.

CLI zwraca te same dane:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Pasy konsumentów/dostawców zostawiają miejsce na połączenia i na wąskich ekranach przechodzą do jednej kolumny.
Zaznaczenie węzła wyróżnia jego połączenia; inspektor zapewnia również
reprezentację tekstową. Płaszczyzna sterowania pojawia się raz jako systemowa przestrzeń robocza,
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
| Wykresy | Prism `Chart` / `useChart` (leniwie ładowane ApexCharts) |
| Grafy | `@xyflow/react` (topologia, grafy zależności) |
| Stan | magazyny `zustand` w `src/stores/` |
| Dzielenie kodu | `React.lazy()` na stronę; xterm ładowany z SSH; komponenty Prism używają jawnych podścieżek |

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

Pasek boczny i paleta poleceń korzystają z tych samych celów nawigacji, uprawnień oraz pięciu grup zadań (**Workspace**, **Delivery**, **Observability**, **Infrastructure** i **Administration**). Nagłówek udostępnia oznaczony przycisk **Commands** (`Ctrl/Cmd+K`) oraz menu **Account**, które wyświetla nazwę użytkownika i rolę, jawny wybór motywu (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts** oraz **Sign out**. Demon weryfikuje każdy odczyt lub akcję w momencie wywołania ich przez Console. Po zalogowaniu zasób można otworzyć, podając jego przestrzeń roboczą i nazwę publiczną. Nieprawidłowe lub nieautoryzowane adresy wyświetlają komunikat o niedostępności z bezpośrednim łączem do pierwszej dostępnej strony startowej, bez ponawiania odrzuconych zapytań; zapisane zakładki przed przejściem sprawdzają uprawnienia oraz istnienie stosów.

| Zakres | Sekcje | Przykładowe adresy URL |
| --- | --- | --- |
| Systemowy | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, Settings i Owner recovery | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projektowy | Applications i Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Oba | Overview, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers i Dashboard Builder | `/` oraz `/projects/reports`, `/flows` oraz `/projects/reports/flows`, `/metrics` oraz `/projects/reports/metrics?stack=dev` |

Lokalna aplikacja projektowa otwiera się w sekcji **Applications** swojego projektu. Zdalne wdrożenie otwiera stos, który je raportuje. Samodzielny proces należy do kontrolera i można go badać z poziomu systemowego widoku **Overview**. Uprawnienie konta do podglądu procesu oraz uprawnienie do jego uruchamiania lub zatrzymywania są sprawdzane oddzielnie.

## Przegląd stron {#page-by-page}

### Przegląd {#dashboard}

Wybierz projekt i stos, aby zobaczyć jego aplikacje, w tym te obserwowane na węźle zdalnym. W systemowej przestrzeni roboczej inwentarz obejmuje procesy tego demona. Podsumowanie zlicza działające aplikacje oraz uruchomione stosy, a także sumuje użycie CPU i pamięci rezydentnej raportowane dla wybranego zakresu.

Kolumny **Process** i **Health** należy analizować łącznie. Aplikacja może być uruchomiona, mimo że jej sonda kondycji zgłasza błędy. Stan **Health unknown** oznacza brak obserwacji po stronie kontrolera. Potwierdzone awarie oraz aplikacje w stanie zdegradowanym wyświetlane są jako pierwsze. Użyj pola wyszukiwania aplikacji (**Filter applications** — klawisz Escape czyści filtr z zachowaniem fokusu) razem z filtrem **Needs attention**, aby zawęzić tabelę. Zatrzymane aplikacje ukrywają zastępcze wartości zerowe dla CPU, pamięci, czasu działania i liczby restartów; sekcja **Resource distribution** obejmuje wyłącznie działające aplikacje. Jeśli adres URL wskazuje stos, który już nie istnieje w projekcie, widok Overview wyświetla ostrzeżenie z przyciskiem **View all stacks**. Do widoku **Metrics** prowadzi również bezpośrednie łącze z systemowej przestrzeni roboczej. Przy odpowiednich uprawnieniach kliknięcie nazwy lokalnej otwiera daną aplikację, a nazwy zdalnej — stos, który ją zaraportował.

Rozwiń sekcję **Resource distribution**, aby porównać sześć najwyższych odczytów CPU lub pamięci w wybranym zakresie. Od wersji Console 0.4.13 tytuł i strzałka dzielą jeden wspólny przełącznik. Użytkownicy klawiatury mogą przenieść na niego fokus klawiszem Tab i przełączać go za pomocą Enter lub Spacji. Skala dopasowuje się do najwyższego odczytu. Zużycie CPU może przekraczać 100%, gdy wykorzystywanych jest wiele rdzeni. Nieudane odświeżenie wskazuje źródło błędu i zachowuje ostatnie dostępne odczyty. Przed pierwszym udanym odczytem inwentarza Console wyświetla błąd i udostępnia przycisk **Retry**. Okresowe odpytywanie jest wstrzymywane, gdy karta przeglądarki jest ukryta.

### Lista i szczegóły aplikacji {#apps-list--detail}

Otwórz sekcję **Applications** w projekcie. Każdy wiersz identyfikuje jedno wdrożenie wraz z jego stosem, stanem procesu, obserwowaną kondycją, liczbą instancji, numerem PID, czasem działania oraz użyciem CPU i pamięci. Możesz wyszukiwać według nazwy aplikacji lub stosu albo filtrować po stanie procesu. Wyczyszczenie tych filtrów przywraca pełny inwentarz w obrębie wybranego stosu.

Dla aplikacji lokalnej zakładka **Overview** prezentuje pomiary procesu, zadeklarowane pule procesów oraz testy kondycji. Zakładka **Logs** pokazuje wpisy dziennika oraz filtry poziomów logowania, otwierając się bezpośrednio dla wybranego środowiska uruchomieniowego i zachowując poprzednie filtry listy po powrocie. Zakładka **Metrics** wczytuje historię w momencie otwarcia. Operatorzy posiadający odpowiednie uprawnienia mogą uruchomić zatrzymaną aplikację, zrestartować lub zatrzymać działającą albo odświeżyć obserwacje. Każdy wiersz weryfikuje swój kwalifikowany uchwyt aplikacji i utrzymuje synchroniczną blokadę operacji w toku na poziomie pojedynczego uchwytu, dzięki czemu wielokrotne kliknięcia tego samego procesu nie duplikują poleceń, a pozostałe wiersze pozostają responsywne; błędy są ograniczane do danego projektu, stosu i uchwytu. Jeśli polecenie przekroczy limit czasu lub utraci potwierdzenie RPC, Console zaleca sprawdzenie stanu procesu przed ponowieniem próby i odświeża inwentarz zamiast zgłaszać porażkę jako pewnik. Zdalne akcje cyklu życia należą do stosu docelowego.

### Stosy {#stacks}

Widok **Stacks** prezentuje karty dla bieżącego zakresu, obejmujące status środowiska uruchomieniowego, liczbę działających i skonfigurowanych aplikacji oraz liczbę węzłów.

Otwórz stos, aby zbadać jego środowisko uruchomieniowe. Podsumowanie pokazuje gotowość, pokrycie (w tym `X/Y nodes observed`, gdy inwentarz aplikacji jest częściowy), kondycję replikacji (oznaczaną przez `Check replication on N node(s)`, gdy węzeł zgłasza błąd lub ostatni problem mimo bieżącej kolejki) oraz wszelkie zaobserwowane awarie lub problemy z zachowaniem stanu (`Not ready`). Zakładka **Runtime** zawiera listę aplikacji i infrastruktury wraz z przełącznikiem **Process details**, który domyślnie ukrywa kolumny PID, czasu działania i pojedynczej instancji do czasu ich rozwinięcia. Zakładka **Releases & history** leniwie wczytuje dowody uruchomienia oraz zapisane wyniki w momencie otwarcia i odpytuje stan wydania wyłącznie wtedy, gdy jest aktywna. Zakładka **Configuration** wyświetla deklarację oraz politykę infrastruktury. Dla operatora uprawnionego do wprowadzania zmian zakładka ta nosi nazwę **Configuration & actions**. Uruchamianie, wdrażanie i zatrzymywanie korzystają ze standardowych ścieżek przeglądu i autoryzacji.

Stos z potwierdzonym, podpisanym zatrzymaniem udostępnia operatorom opcję **Resume installed apps**. Strona szczegółów prezentuje poświadczenie każdego celu, potwierdzone aplikacje oraz przyczynę ewentualnego błędu. Po częściowym odzyskaniu lub w przypadku starszego poświadczenia przycisk **Review new stop…** otwiera inwentarz w celu przeprowadzenia nowego przeglądu. Zobacz [Wznawianie zainstalowanych aplikacji](./projects.md#resume-installed-applications).

Przycisk **Diagnose**, dostępny na karcie stosu lub na jego stronie szczegółów, otwiera raport gotowości na żądanie. Jest on niezależny od operacji uruchamiania (Start): nigdy nie udostępnia usług, nie uruchamia aplikacji, nie wykonuje poleceń kondycji kontenerów ani nie aplikuje migracji. Wskaźnik postępu pojawia się natychmiast; wyniki zawierają czas obserwacji, szczegółowe przyczyny oraz kolejne zalecane kroki. Filtr **Needs attention** ukrywa zweryfikowane kontrole. Nieudane odświeżenie zachowuje poprzedni raport i oznacza go jako nieaktualny.

Raport rozróżnia stany **Verified**, **Planned change**, **Blocked** oraz **Not verified**. Brakujący kontener PostgreSQL może oznaczać planowane utworzenie; nazwa należąca do innego stosu lub zajęty port stanowi blokadę. Brakujące obrazy wymagają pobrania (pull); brakujące wolumeny nazwane zostaną utworzone jako puste. Brakujące montowania powiązane (bind mounts) blokują uruchomienie zamiast być traktowane jako użyteczny pusty katalog konfiguracyjny.

Diagnostyka w trybie tylko do odczytu korzysta z zapisanych deklaracji startowych (bootstrap) oraz bieżącej statycznej konfiguracji aplikacji. Brakujące lub zmienione deklaracje pozostają niezweryfikowane. Administratorzy mogą użyć opcji **Refresh declarations…**, która jawnie importuje zaufany kod projektu w izolowanych procesach, a następnie powtórzyć diagnostykę. Uprawnienie to jest niezależne od uprawnienia do przeglądania raportu.

Pierwsza implementacja sprawdza lokalne wymagania wstępne Dockera. W przypadku stosów zdalnych weryfikuje konfigurację i rozmieszczenie, ale celowo pozostawia wymagania wstępne hosta docelowego jako niezweryfikowane; nigdy nie używa Dockera z lokalnej stacji roboczej jako dowodu dla węzła zdalnego. Aby uzyskać uzupełniające dane z RPC i usług hosta, skorzystaj z diagnostyki węzłów (Nodes) oraz polecenia `omnitron infra inspect project/stack`. Poświadczenia bazy danych, schemat, migracje oraz pomyślne uruchomienie samej aplikacji pozostają poza zakresem tej kontroli.

Wskaźniki stosów i aplikacji oznaczają odpowiednio stosunek **uruchomionych / skonfigurowanych** stosów oraz **działających / skonfigurowanych wdrożeń**. Projekt z jednym uruchomionym stosem zdalnym i jednym zatrzymanym stosem lokalnym wyświetla `1/2 stacks`, a po sześć aplikacji zadeklarowanych w obu stosach daje `6/12 apps`. Wybranie wyłącznie stosu lokalnego zwraca `0/1` oraz `0/6`. Stopka i pulpit odczytują stosy oraz aplikacje z tej samej odpowiedzi inwentarza; opóźnione odpowiedzi nie mogą nadpisać liczników innej przestrzeni roboczej. Nieudane obserwacje zachowują swoje liczniki ze znacznikiem nieaktualności. Menu przestrzeni roboczej wyświetla łączną liczbę skonfigurowanych stosów dla nieaktywnych projektów, zamiast prezentować nieobserwowany stan jako bieżący.

Karta wydania lokalnego stosu oznacza jego trwały wybór etykietą **Release for next start**. Otwórz **Deploy release…**, aby sprawdzić wydanie. Opcja **Prepare release** weryfikuje jego pliki przed oknem serwisowym. Jeśli deklaracje kandydata są nieobecne lub nieaktualne, administrator może wybrać **Update declarations…** dla tego wydania i stosu. Okno dialogowe ponownie sprawdza dopuszczenie po przechwyceniu danych. Przycisk **Inspect stack** otwiera cel w sytuacji, gdy obecne procesy muszą zostać zatrzymane. Po potwierdzonym zatrzymaniu przycisk **Deploy** uruchamia wybrany kod. Opcja **Use working tree…** pojawia się na zatrzymanych stosach lokalnych, które zezwalają na uruchamianie ze źródeł. Uruchamia ona stos z przypisanego mu katalogu i zmienia wybór dla kolejnych restartów.

W oknie **Review stop…** włącz opcję **Keep infrastructure**, aby zatrzymać wyłącznie aplikacje. Przycisk potwierdzenia zmienia się na **Stop applications**, a inwentarz oznacza zachowane zasoby etykietą **Containers kept**. Gdy ta opcja jest wyłączona, przycisk **Stop stack** usuwa wskazane pozycje **Containers to remove** po zakończeniu działania aplikacji. Przełączenie trybu odrzuca poprzedni przegląd i pobiera nowy skrót (digest); potwierdzenie pozostaje wyłączone podczas ładowania nowego przeglądu, gdy jest on niekompletny lub nie jest obsługiwany przez kontroler. Użytkownik z rolą obserwatora może przejrzeć ten sam inwentarz, ale nie może wykonać żadnego z zatrzymań. Zachowane kontenery pozostają widoczne w diagnostyce środowiska uruchomieniowego nawet wtedy, gdy status aplikacji to **Stopped**. Żaden z trybów nie czyści wybranego wydania i oba wyłączają automatyczne wznawianie aplikacji do czasu jawnego uruchomienia.

Wybrany identyfikator określa intencję uruchomienia. Bieżąca kondycja aplikacji oraz dowody wydania od właściciela opisują rzeczywiste wykonanie. Sam zapis transferu lub sam wybrany identyfikator nie przesądzają o tym, że każdy działający proces wczytał dane wydanie. Zobacz [Przypinanie lokalnego stosu](./releases.md#pin-a-local-stack), aby poznać granice działania CLI i odzyskiwania danych.

### Logi {#logs}

Globalna przeglądarka obejmuje lokalne i replikowane logi aplikacji. Wybierz jeden dokładny uchwyt aplikacji oraz, opcjonalnie, zdalny węzeł z rejestru. Domyślnym widokiem pozostaje log demona; wybranie **All Apps** usuwa ten filtr aplikacji.

Ścieżka **Nodes → Diagnostics → Running on this node → Logs** przekazuje zarówno aplikację, jak i węzeł z rejestru do adresu `/logs?app=…&node=…`. Działa to także w przypadku aplikacji, których projekt produkcyjny nie jest dodany do rejestru na maszynie lokalnej. Ta sama diagnostyka pokazuje werdykt dotyczący kondycji każdej aplikacji oraz wyniki poszczególnych kontroli, niezależnie od statusu jej procesu: proces działający online nadal może mieć niesprawną kolejkę pocztową.

Diagnostyka raportuje transport RPC, uwierzytelnianie, aktualność sygnału heartbeat oraz czasy ponawiania oddzielnie od zaległości replikacji i potwierdzeń. Błędy odczytu zachowują swoją przyczynę, zamiast sprawiać wrażenie pustej kolejki lub niesprawdzonego węzła. Naprawy historyczne pokazują osobne liczniki elementów zweryfikowanych i przywróconych; nieczytelny dziennik uzgadniania pozostaje ostrzeżeniem. Ta sama interpretacja jest dostępna za pomocą polecenia `omnitron node check <id>`; zobacz [diagnostykę operacyjną](./diagnostics.md#rpc-connection-and-replication).

Diagnostyka oddziela kanał replikacji od opcjonalnego przekaźnika telemetrii. Każdy zaktualizowany węzeł udostępnia swoją obserwację przekaźnika: kontroler może zgłaszać lokalny agregator bazy danych, natomiast worker jawnie raportuje **not applicable** i wskazuje na trwałą replikację. Brakujący punkt końcowy w starszym backendzie pozostaje w stanie **unavailable**, podobnie jak błędy uwierzytelniania i łączności. CLI oraz Console interpretują ten sam kontrakt; brak danych nigdy nie jest zastępowany wymyślonym odczytem wskazującym na prawidłowy stan lub zerową utratę.

Tryb na żywo odpytuje `OmnitronLogs.streamLogs`; zakresy czasu i starsze strony korzystają z `queryLogs`. Oba tryby stosują te same filtry węzła, aplikacji, poziomu i etykiet. Paginacja historii zamraża obie granice (`from` i `to`) oraz ponownie odczytuje wiersz graniczny na każdej stronie; jeśli historia przesunie się pod kursorem, Console wyświetla monit o odświeżenie zamiast pomijać lub duplikować wpisy. Wyczyszczenie filtrów zachowuje wybrane parametry URL projektu i stosu. Pola wyszukiwania aplikacji, węzła i treści komunikatu pozostają widoczne. Sekcja **Filters** rozwija etykiety, poziomy, zakresy czasu oraz polecenie CLI do skopiowania; jej licznik pokazuje liczbę aktywnych zaawansowanych grup filtrów nawet wtedy, gdy panel jest zwinięty. Zwinięcie tego panelu nie resetuje zapytania. Komunikaty zajmują osobną linię na wąskich ekranach i można je rozwijać klawiszem Enter, spacją lub urządzeniem wskazującym — dotyczy to także wpisów bez ustrukturyzowanych metadanych. Kolory tekstu i poziomów ważności dostosowują się do aktywnego jasnego lub ciemnego motywu.
Wyszukiwanie dopasowuje dosłowny tekst komunikatu w zapisanych rekordach. Filtr poziomu dopasowuje dokładnie każdy wybrany poziom zarówno w widoku na żywo, jak i historycznym. Wybierz `unknown`, aby znaleźć komunikaty, których źródło nie podało rozpoznawalnego poziomu ważności. Aby uzyskać to samo filtrowanie na zdalnym węźle, użyj `omnitron logs <app> --node <node> --level unknown`. Hierarchiczny filtr CLI, taki jak `--level warn`, uwzględnia również wyższe poziomy ważności. Rozwiń wiersz, aby sprawdzić jego węzeł źródłowy, ustrukturyzowane metadane oraz — gdy obecny jest `traceId` — przejść bezpośrednio do tego rozproszonego śladu w **Traces** bez utraty filtrów logów.

Przycisk kopiowania udostępnia polecenie `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` dla wybranego zakresu aplikacji i węzła. Filtry wyszukiwania, poziomu oraz czasu nie są uwzględniane w tym bazowym poleceniu; flaga `--grep` w CLI przyjmuje wyrażenie regularne. Użyj **Clear filters**, aby wyczyścić aktywne filtry logów bez utraty wybranej przestrzeni roboczej.

Administratorzy, których rola obejmuje uprawnienia `OmnitronTelemetry.previewReset` oraz `OmnitronTelemetry.resetHistory`, widzą również przycisk **Reset history** w sekcji **Logs**. Potwierdzenie wykorzystuje komponent `ReviewDialog` z biblioteki Prism z wpisywaną frazą potwierdzającą (`RESET LOGS` lub `RESET BOTH`) i udostępnia opcję **Check audit record** na wypadek utraty odpowiedzi potwierdzającej, co odpowiada poleceniu [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metryki {#metrics}

Widok **Metrics** wykorzystuje wykresy Prism dla użycia CPU oraz pamięci rezydentnej w oknach 5-minutowym, 15-minutowym i 1-godzinnym. Przedziały agregacji to odpowiednio średnie 10-sekundowe, 30-sekundowe i 1-minutowe. Etykiety czasu używają lokalnej strefy czasowej przeglądarki, a wartości w bajtach korzystają z jednostek binarnych (KiB, MiB, GiB). Wykorzystanie CPU nie jest ograniczane do 100%.

W systemowej przestrzeni roboczej karty podsumowują procesy kontrolera. W projekcie zliczają aplikacje w wybranych stosach, korzystając z tego samego inwentarza co **Applications**. Dane historyczne zachowują tożsamość metryki, aplikacji oraz węzła raportującego. Aliasy zdalnych stosów są rozwiązywane na podstawie wdrożeń stosów oraz rejestru węzłów; pasująca nazwa aplikacji na innej maszynie nie jest uwzględniana. Domyślnie prezentowane są sumy dla aplikacji; serie procesów potomnych wymagają jawnego włączenia i nie mogą być dodawane do sum procesu nadrzędnego.

- Wybierz etykietę serii urządzeniem wskazującym lub klawiaturą, aby ją ukryć albo pokazać, i porównuj bezpośrednio opisane źródła CPU oraz pamięci (włącznie z dostępnymi, kompaktowymi odczytami na ekranach mobilnych).
- **Data** otwiera tabelę przewijaną z klawiatury, zawierającą najnowszą wartość, średnią, wartość szczytową, liczbę próbek oraz czas ostatniej próbki. Średnia i wartość szczytowa opisują zwrócone przedziały agregacji, a nie surowe ekstrema na poziomie pojedynczych zdarzeń.
- Brakujące przedziały przerywają linię wykresu. Puste okno czasowe i nieudane zapytanie mają różne stany; nieudane odświeżenia zachowują poprzedni wykres wraz z widocznym ostrzeżeniem.
- Przełącznik **Live** steruje 10-sekundowym odpytywaniem. Ręczne odświeżanie pozostaje dostępne. Zmiana zakresu lub okna czasowego jednokrotnie wczytuje wybrany zestaw danych, nawet gdy tryb Live jest wstrzymany.
- Pobieranie logów ma jawnie zasięg całego demona. Opcjonalny panel **Log store** pokazuje skumulowane liczniki dla wszystkich projektów, niezależnie od wybranego okna czasowego. Skanowanie magazynu uruchamia się wyłącznie wtedy, gdy panel jest rozwinięty — automatycznie co najwyżej raz na minutę.
- Administratorzy z uprawnieniami `OmnitronTelemetry.previewReset` oraz `OmnitronTelemetry.resetHistory` mogą otworzyć **Reset history** z poziomu **Metrics**, aby wyświetlić podgląd i wyczyścić historię metryk kontrolera (`RESET METRICS` lub `RESET BOTH` w `ReviewDialog`), z dostępną opcją **Check audit record** w razie nieznanej odpowiedzi.

Użyj [Kreatora pulpitów](#dashboard-builder) w dowolnej przestrzeni roboczej, aby komponować panele. Jego wykresy CPU i pamięci korzystają z tych samych utrwalonych obserwacji co strona **Metrics** projektu.

### Topologia {#topology}

Akcja **Workspace** otwiera [edytor celów](./topology.md): wersjonowane szkice, walidację rozmieszczenia, dowody połączeń oraz akceptację po przeglądzie. Zaakceptowane cele są oddzielone od konfiguracji wdrożeń i restartów; edytor nie wykonuje migracji w czasie wykonywania.

Widok `/topology` jest diagramem wdrożenia zbudowanym na podstawie `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` oraz `OmnitronInfra.listContainers`. Pokazuje maszyny, aplikacje, udostępnione usługi oraz bramę wybranego stosu. Krawędzie reprezentują zadeklarowaną własność lub zależności usług, a nie zaobserwowany ruch sieciowy. Niekompletny odczyt jest jawnie oznaczany.

Graf otwiera się w czytelnej skali (100%, gdy mieści się jedna karta), zamiast zmniejszać wszystkie wdrożenia tak, aby zmieściły się w oknie. Kompaktowe karty Prism pokazują nazwę, stan oraz kluczowe odczyty; listy procesów, identyfikatory obrazów i pełna konfiguracja pozostają w inspektorze. Grafy zależności wykorzystują pasy konsumentów i dostawców z wyraźnym korytarzem trasowania; na wąskich ekranach układają się w jedną kolumnę. Grafy bez dowodów zależności używają kompaktowej siatki. Inspektor Connections wyjaśnia dowody stojące za każdym połączeniem.

Pasek narzędzi zapewnia wyszukiwanie węzłów, widoki grafu i listy, powiększenie, blokadę rozmieszczenia, tryb pełnoekranowy oraz odświeżanie. **Fit graph** wyświetla wszystkie węzły. Kliknij wartość procentową, aby wrócić do czytelnej skali. Przeciągnij płótno, aby je przesuwać, wykonaj gest uszczypnięcia, aby przybliżyć lub oddalić, albo przytrzymaj klawisz Ctrl/Command podczas przewijania, aby zmienić powiększenie. Gdy płótno ma fokus, klawisze strzałek przesuwają widok, `+` i `-` zmieniają powiększenie, `0` dopasowuje graf do okna, a `1` przywraca czytelny widok. Minimapa ma wewnętrzny margines wokół widocznego obszaru i pojawia się, gdy na płótnie jest wystarczająco dużo miejsca — również wtedy, gdy otwarty jest inspektor.

Przeciągnij kartę, aby zmienić jej położenie. Karta posiadająca fokus porusza się za pomocą klawiszy strzałek. Przytrzymaj klawisz Shift, aby przesuwać ją o większy krok. Opcja **Lock node positions** zapobiega przypadkowemu przesunięciu. Rozmieszczenie jest zachowywane między cyklami odpytywania i przeładowaniami w tej przeglądarce dla wybranego projektu oraz stosu. **Arrange nodes** usuwa te pozycje i przywraca układ responsywny. Wyszukanie lub wybranie węzła przenosi go w obszar widoku w czytelnej skali. Przesunięcie karty zmienia wyłącznie jej pozycję na mapie.

Zadeklarowane połączenia korzystają z osobnych portów i omijają karty znajdujące się na ich drodze. Współdzielone zależności używają oddzielnych ścieżek. Połączenia między kartami w tej samej kolumnie wykorzystują wolną przestrzeń obok nich. Szerokie płótna układają grupy wdrożeń obok siebie. Wąskie ekrany prezentują jedną kolumnę. Wybierz węzeł, aby wyróżnić jego bezpośrednie połączenia, lub wybierz **Focus links**, aby je wyizolować. Otwórz **Connections**, aby zobaczyć odnotowane dowody. Jeśli karta zasłania trasę połączenia, jej relacja nadal pozostaje dostępna na tej liście.

Wybranie węzła otwiera inspektor obok grafu w szerokich oknach oraz arkusz modalny w wąskich oknach. Zakładki Prism udostępniają dostępne sekcje przeglądu, połączeń, konfiguracji, metryk i logów. Historia użycia CPU i pamięci dla aplikacji lokalnych pochodzi z usługi metryk, a nie z próbek wygenerowanych w chwili otwarcia panelu. Odczyty aktualizują się wraz z odpytywaniem; zmiana zakresu czyści poprzedni wybór. Nieznana pojemność hosta nie jest renderowana jako wskaźnik. Lokalne kontrolki cyklu życia podlegają uprawnieniom Console; aplikacje zdalne pozostają zarządzane przez swój stos macierzysty.

### Kontenery {#containers}

Widok `/containers` w przestrzeni roboczej Omnitron pokazuje inwentarz Dockera
tego kontrolera, w tym kontenery płaszczyzny sterowania oraz nieprzypisane.
W projekcie sekcja **Wszystkie stosy** wyświetla lokalne kontenery należące do
tego projektu oraz odnośniki do jego zdalnych stosów. Wybór lokalnego stosu
zawęża tabelę do przypisanych mu etykiet własności. Wartość **Suma lokalna**
zlicza wiersze w tym zakresie.

Wybranie zdalnego stosu lub stosu klastra wyświetla infrastrukturę tylko do
odczytu pogrupowaną według węzłów, z tymi samymi obserwacjami co na stronie
szczegółów stosu. Każdy dostępny wiersz pokazuje usługę i kontener wraz ze
zgłoszonymi portami, cyklem życia, kondycją oraz konfiguracją. Węzeł może zgłosić
pusty inwentarz. Niedostępny inwentarz pokazuje swoje pokrycie oraz ewentualny
zgłoszony powód. Rozwiń sekcję **Skonfigurowane usługi**, aby sprawdzić
deklaracje, których stan uruchomieniowy nie został jeszcze zaobserwowany.

Bezpośrednie wejście ładuje brakujące lokalizacje stosów za pośrednictwem
współdzielonego magazynu projektu. Nieznane lokalizacje wyświetlają stan
ładowania; nieudane odczyty wyjaśniają przyczynę błędu i oferują opcję Ponów.
Strona nigdy nie traktuje niedostępnych metadanych stosu jako dowodu na to, że
zdalne stosy nie istnieją. Pasek stanu odpowiada za ciągłe odświeżanie, a
równoległe odczyty współdzielą jedno żądanie.

Inwentarz pokazuje zaobserwowany status, obraz, kondycję, opublikowane porty
oraz zakres. Status **Nie zgłoszono** nie potwierdza kondycji. Logi można
przeglądać bezpośrednio z poziomu wiersza. Uruchamianie, zatrzymywanie, usuwanie
oraz ładowanie logów wiążą każdą mutację z dokładnym identyfikatorem Dockera
przeglądanego kontenera (`expectedContainerId`), pokazują postęp na docelowym
kontenerze i zapobiegają równoległym zduplikowanym akcjom, dzięki czemu
nieaktualne kliknięcie nie może zadziałać na odtworzonym kontenerze. Po żądaniu
zmiany cyklu życia Console odświeża zaobserwowany inwentarz przed odblokowaniem
kolejnej akcji. Przekroczenie limitu czasu lub rozłączenie RPC oznacza brak
potwierdzenia: operacja mogła już zostać zakończona. Console sygnalizuje tę
niepewność i nigdy nie ponawia mutacji automatycznie. Jeśli odświeżenie również
się nie powiedzie, tabela zachowuje ostatni inwentarz wraz z osobnym błędem
odczytu; sprawdź bieżący stan przed ponowieniem próby. Inne błędy zachowują swój
zgłoszony powód. Akcje cyklu życia nadal podlegają rolom i własności. Wskaźnik
**Tylko do odczytu** wyjaśnia ograniczenia klastra lub platformy; przenieś na
niego fokus, aby poznać przyczynę.

### Wdrożenia {#deployments}

Otwórz **Wdrożenia** w przestrzeni roboczej systemu, aby zobaczyć transfery i odnotowane uruchomienia we wszystkich projektach. Wybierz projekt lub stos, aby zawęzić tabelę. Odnotowany stos ze znanym właścicielem prowadzi do stosu tego projektu. Otwórz **Stosy**, aby sprawdzić jego bieżący stan, **Wydania**, aby wybrać kompilację, lub **Audyt**, aby przejrzeć pełną historię zdarzeń.

Domyślna tabela pokazuje ostatnie odnotowane uruchomienie dla każdego stosu,
w tym jego źródło, aktora oraz wydanie, jeśli zostało ono zapisane. Nie dowodzi
to, co działa obecnie. Osobna tabela starszych aplikacji zachowuje wcześniejsze
wpisy, których żądane etykiety wersji i statusy powodzenia nie potwierdzały
wdrożenia artefaktu. Jej dawna ścieżka mutacji jest wyłączona zarówno w RPC,
jak i w Console; do wdrażania lub powrotu do poprzedniego wydania użyj
przepływu pracy wydań i stosów.

Obserwacje transferów podążają za wybranym projektem i stosem, w tym za
zaimportowanymi konfiguracjami. Każdy wiersz pokazuje węzeł, aplikację, ostatnią
fazę oraz komunikat diagnostyczny. Sekcja **Szczegóły transferu** udostępnia
identyfikator operacji, czas obserwacji oraz ewentualny identyfikator wydania.
Nieaktualna lub przerwana obserwacja sygnalizuje, że ukończenie jest nieznane.
Starsze kontrolery mogą zwracać nieprzypisane obserwacje, które mają osobną
rozwijaną listę. Strona wysyła żądania tylko o widoki dozwolone dla bieżącego
użytkownika. CLI udostępnia te same obserwacje za pomocą `omnitron stack progress`.

### Alerty {#alerts}

Otwórz **Alerty** w nawigacji globalnej, aby przeglądać alerty we wszystkich
przestrzeniach roboczych. Gdy pasek stanu pokazuje liczbę aktywnych wyzwoleń,
wybierz ją, aby przejść bezpośrednio do **Aktywne alerty** pod adresem
`/alerts#firing`. Działa to również z poziomu przestrzeni roboczej projektu.
Odnośnik na pasku stanu wymaga uprawnień do odczytu podsumowania alertów,
aktywnych alertów oraz reguł.

Powiadomienia na pulpicie i dźwiękowe korzystają z uprawnienia do odczytu
aktywnych alertów. Pierwszy pomyślny odczyt zapisuje to, co już jest aktywne.
Kolejne alerty o ważności równej lub wyższej niż wybrana w **Ustawienia** mogą
powiadamiać Cię z dowolnej strony, w tym z karty w tle. Cofnięcie dostępu lub
wylogowanie odrzuca oczekujące odczyty. Nowo autoryzowana sesja rozpoczyna się
z własną listą aktywnych alertów.

Lista aktywnych pokazuje maksymalnie 100 najnowszych wyzwalanych alertów wraz
z ich ważnością, komunikatem oraz czasem wyzwolenia. Potwierdzony alert
pozostaje na liście do czasu jego rozwiązania. Jeśli alerty wygasną przed
otwarciem odnośnika, sekcja informuje o braku aktywnych alertów. Potwierdzanie
alertu oraz edycja jego reguły wymagają odpowiednich uprawnień; aktualizacje
i usunięcia reguł przekazują optymistyczne pole `expectedRevision`, dzięki czemu
równoległe edycje kończą się czystym błędem zamiast cichego nadpisywania się
nawzajem.

Ujednolicona szuflada **Powiadomienia** (zbudowana z użyciem `NotificationCenter`
z Prism) łączy powiadomienia o alertach i przepływach w jednym kanale oraz
synchronizuje prywatne potwierdzenia odczytu dla każdego konta między kartami za
pomocą `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`
i zdarzenia wypychanego `daemon.inbox_changed`. Okna dialogowe przeglądu używają
komponentu `ReviewDialog` z Prism, dzięki czemu nagłówki i akcje potwierdzające
pozostają widoczne podczas przewijania długich inwentarzy.

### Potoki {#pipelines}

Otwórz **Potoki**, aby edytować definicje, oraz **Uruchomienia**, aby sprawdzić kroki zapisanego uruchomienia. Wybrana przestrzeń robocza filtruje definicje według ich bieżących celów, a uruchomienia według celów zapisanych podczas przyjęcia; możesz wyszukiwać uruchomienia bezpośrednio oraz sprawdzać oryginalną nazwę automatyzacji każdego uruchomienia obok jego zakresu docelowego. Definicja z celami w kilku stosach pojawia się w każdej pasującej przestrzeni roboczej. Starsze potwierdzenie zawierające wyłącznie projekt pojawia się w sekcji **Wszystkie stosy** dla tego projektu. Z poziomu przerwanego uruchomienia użyj **Sprawdź zdalne potwierdzenia**, aby zweryfikować cel, lub **Kontynuuj pozostałe kroki**, aby wznowić przejrzane prace.

### Ślady {#traces}

`/traces` to przeglądarka śladów rozproszonych o zakresie systemowym oparta na
`OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` oraz
`OmnitronTraces.getServiceMap`. Przejście z `traceId` wpisu logu bezpośrednio
otwiera i ładuje pasujące ślady w jednym zapytaniu, zachowując kontekst
nawigacji. Wywołania RPC listy oraz mapy usług działają równolegle przez
`Promise.allSettled` w 15-sekundowym cyklu odpytywania (z ręcznym odświeżaniem
za pomocą przycisku na pasku narzędzi lub klawisza `R`), dzięki czemu błąd
jednego punktu końcowego wyświetla ostrzeżenie bez czyszczenia drugiego widoku.

Filtruj listę ostatnich śladów (do 50 pasujących śladów, stronicowanych przez
`AdminDataTable`) według pól **Usługa**, **Operacja** oraz **Minimalny czas trwania (ms)**
lub wyzeruj wszystkie filtry jednym kliknięciem. Rozwinięcie wiersza śladu
otwiera jego hierarchię **SpanWaterfall** pokazującą dla każdego spana usługę,
operację, względny pasek osi czasu, czas trwania oraz etykietę statusu `ok` /
`error`. Obok listy zakładka **Mapa usług** zestawia w tabeli liczbę wywołań
ze źródła do celu, średnie opóźnienie oraz odsetek błędów (wyróżniany, gdy
wskaźnik błędów przekracza 5%).

### Węzły {#nodes}

`/nodes` — inwentarz węzłów floty. Dla każdego węzła:
- Status, nazwa hosta, znacznik czasu ostatniej aktywności.
- Pasek dostępności (90 dni zielonych/żółtych/czerwonych segmentów — oparty na
  `getUptimeBar`).
- Czas ostatniego odnotowanego testu kondycji odświeża się wraz ze statusem węzła, niezależnie od wolniejszej agregacji historycznej. Niedostępny odczyt historii zachowuje ostatni dowód i wyświetla ostrzeżenie.
- Test łączności SSH.
- Akcje dla węzła: opróżnij, usuń, edytuj.
- Edycja hosta węzła, portu SSH, użytkownika lub metody uwierzytelniania czyści wszelkie wprowadzone wersje robocze poświadczeń SSH i blokuje przycisk **Zapisz** do czasu jawnego wybrania klucza z listy lub hasła dla nowego miejsca docelowego; wykryte klucze nigdy nie są wybierane automatycznie. Zmiana nazwy węzła zachowuje jego zapisane poświadczenia. Zastąpienie zaszyfrowanego klucza wymaga podania nowego hasła klucza albo jawnego zaznaczenia opcji usunięcia zapisanego hasła klucza. Utrata dostępu do wykrywania kluczy czyści wyłącznie pola klucza i hasła klucza.
- **Diagnozuj** raportuje udział w klastrze, niesprawne aplikacje węzła (wygaszając nieaktualne testy gotowości zamiast przedstawiania dawnych pozytywnych wyników jako bieżących) oraz operacje odbiorcy ogłaszane przez ten backend; filtry niesprawnych węzłów zachowują fokus podczas badania zawężonej diagnostyki. Brakujący dowód udziału ze starszego demona jest pokazywany jako nieznany.

W sekcji **Węzły → Zarządzane aktualizacje backendu** administrator wybiera
kompilację oraz kolejność serwerów. **Przygotuj z katalogu kontrolera**
dystrybuuje pasujące zapieczętowane środowisko uruchomieniowe na każdy serwer.
Przygotowanie natychmiast zwraca odnośnik i wyświetla postęp kwalifikacji.
Przejrzyj kandydata, właściciela oraz cel wycofania dla każdego serwera przed
wybraniem **Zastosuj przejrzany plan**. Osoby z dostępem do podglądu mogą
ponownie otworzyć potwierdzenie, aby sprawdzić, co zostało ukończone i gdzie
wykonanie się zatrzymało. Zobacz [przekazanie floty](./backend-handoff.md#upgrade-a-fleet-of-managed-backends),
aby zapoznać się z przygotowywaniem artefaktów, poleceniami CLI oraz
odzyskiwaniem.

### Kopie zapasowe {#backups}

Otwórz **Infrastruktura → Kopie zapasowe** (`/backups`, zakres systemowy), aby
sprawdzić pokrycie kopiami zapasowymi, wpisy archiwów oraz potwierdzenia
operacji bez wykonywania mutacji. Strona wymaga co najmniej jednej z metod:
`OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` lub
`OmnitronBackups.listOperations`. Każda zakładka ładuje się niezależnie po
otwarciu, posiada ręczny przycisk **Odśwież** i ukrywa poprzednie wiersze w razie
niepowodzenia odczytu:

- **Pokrycie** (`getBackupStatus`): ostrzeżenia o wstrzymaniu przyjęć lub
  niepotwierdzonych operacjach, skonfigurowane harmonogramy (następne
  uruchomienie, wynik ostatniego przebiegu, liczba błędów, pominiętych oraz
  wykluczonych), zaplanowane wykluczenia oraz pokrycie dla poszczególnych
  stosów.
- **Archiwa** (`listBackups`): tabela z wyszukiwaniem według źródła pochodzenia,
  bazy danych, zasobnika lub identyfikatora archiwum z datą UTC i rozmiarem,
  wyraźnie oznaczająca starsze, nieodnotowane źródła pochodzenia oraz zakres
  treści obiektów.
- **Operacje** (`listOperations`): oczekujące oraz przejrzane potwierdzenia
  kopii zapasowych i przywracania, w tym identyfikatory operacji oraz stany
  `Reviewed · outcome still unknown`.

Wyświetlane wpisy archiwów i nazwy harmonogramów pochodzą z indeksu kontrolera;
nie weryfikują one osiągalności miejsca docelowego ani nie potwierdzają
gotowości do przywrócenia. Do mutacji i odzyskiwania operacyjnego użyj
[`omnitron backup`](./cli.md#backups).

### Projekty {#projects}

`/projects` to ogólnosystemowy rejestr projektów, odświeżany co 15 sekund, gdy
karta jest widoczna, i odzwierciedlany w przełączniku przestrzeni roboczych
w nagłówku. Projekty z rejestru można wyszukiwać po nazwie lub ścieżce; każda
karta wyświetla nazwę wyświetlaną projektu i identyfikator w rejestrze, liczbę
aktywnych stosów względem łącznej liczby stosów w rejestrze (z rozdzieleniem
źródeł konfiguracji głównych i zaimportowanych), bezwzględną ścieżkę katalogu,
włączone stosy oraz czas od dodania do rejestru; wybranie karty otwiera
przestrzeń roboczą danego projektu. Edycja wpisu w rejestrze chroni przed
nieaktualnym przeglądem zmian, gdy metadane projektu zostaną zmodyfikowane
współbieżnie.

Dostępne akcje zależą od uprawnień `OmnitronProject`:

- **Utwórz projekt** (`reviewProjectCreation` i `createProject`) — tworzy
  szkielet zweryfikowanego projektu startowego.
- **Dodaj istniejący projekt** (`addProject`) — dodaje do rejestru istniejący
  katalog repozytorium zawierający konfigurację Omnitron (po uprzednim
  podglądzie za pomocą `omnitron init --existing --check`).
- **Importuj stosy** (`importConfiguration`) — dołącza konfiguracje stosów
  z podkatalogów do wybranego projektu.
- **Ustawienia projektu** (`updateProject`) — aktualizuje zapisaną w rejestrze
  ścieżkę repozytorium i wyświetla listę dołączonych konfiguracji stosów.
- **Usuń projekt** (`removeProject`) — usuwa projekt z rejestru bez kasowania
  jakichkolwiek plików z dysku. Usuwanie pozostaje wyłączone zawsze, gdy
  `runningStacks > 0`, dopóki wszystkie działające stosy w tym projekcie nie
  zostaną zatrzymane.

### System {#system}

Otwórz `/system`, aby zbadać hosta uruchamiającego demona. Pole **Host** wybiera połączonego demona lub węzeł sieci mesh z rejestru, jeśli Twoja rola zezwala na zdalne odczyty. Wybrany węzeł i karta szczegółów są zapisywane w adresie URL. Każdy odczyt identyfikuje hosta raportującego, czas zebrania danych oraz czas trwania pomiaru. Tryb **Na żywo** odpytuje co pięć sekund, gdy karta jest widoczna. Wstrzymaj go, aby porównać wartości, lub użyj **Odśwież migawkę systemu**, aby wykonać pojedynczy odczyt.

W Omnitron 0.4.15 przycisk **Sprawdź pamięć masową** otwiera odczyty sprzętowe, gdy wybrany host zgłasza usterkę. Na karcie **Pamięć masowa** stan sprzętu i pojemność systemu plików pozostają widoczne niezależnie od siebie. Możesz zobaczyć, ile elementów lustra jest zsynchronizowanych, nawet gdy system plików ma dużo wolnego miejsca. Zobacz [Diagnozowanie zdegradowanego lustra](diagnostics.md#host-storage-health).

Kontroler prosi wybrany węzeł o jego własną migawkę za pośrednictwem uwierzytelnionej sieci mesh. Obie strony muszą obsługiwać ten odczyt. Jeśli starszy węzeł odrzuci poświadczenie sieci mesh, strona wskaże nazwę węzła oraz uprawnienie do sprawdzenia. Rola `viewer` może wybrać węzeł. Poświadczenie węzła może odpowiadać wyłącznie za własnego hosta.

Obciążenie CPU, przydzielona pamięć, najbardziej zapełniony punkt montowania i przepustowość sieci tworzą zwięzłe podsumowanie. Karta **Przegląd** zawiera czas działania hosta i demona, pamięć procesu, zgłoszoną wersję kompilacji oraz rozwijane obciążenie dla poszczególnych rdzeni. Karta **Pamięć masowa** wymienia wszystkie zgłoszone punkty montowania według stopnia wykorzystania wraz z dostępnymi bajtami. Karta **Sieć** wymienia zgłoszone interfejsy zewnętrzne z obiema rodzinami adresów IP oraz prędkością łącza. Na zaktualizowanych węzłach równorzędnych przepustowość agreguje aktywne interfejsy zewnętrzne, gdy tylko próbki są dostępne. Starsze węzły raportują swój pierwotny zakres próbkowania sieci.

Częściowa migawka wymienia każdy brakujący kolektor oraz jego przyczynę. Niedostępny węzeł równorzędny zachowuje swój ostatni odczyt wraz z ostrzeżeniem. Przełączenie hostów czyści poprzedni odczyt. Migawka starsza niż 15 sekund jest oznaczana jako nieaktualna. Zdalny zegar wyprzedzający o ponad 15 sekund jest raportowany osobno. CLI i agenci mogą uzyskać tę samą migawkę za pomocą `omnitron --json system --node <id>`.

### Kreator dashboardów {#dashboard-builder}

Otwórz `/dashboard-builder`, wybierz dashboard, a następnie kliknij **Edytuj układ**. Opcja **Dodaj panel** pozwala wybrać liczbę aplikacji i sumy zasobów, zachowaną historię CPU lub pamięci, awarie i restarty, środowisko uruchomieniowe kontrolera lub aktywne alerty. Ustaw tytuł, szerokość oraz opcjonalną dokładną nazwę aplikacji. Panel aplikacji podąża za wybranym projektem i stosem. Panele kontrolera jawnie określają swój zakres.

Użyj opcji panelu, aby go edytować, przesunąć wcześniej lub później (w tym za
pomocą bezpośrednich przeniesień z klawiatury z ochroną przed konfliktami przy
współbieżnej edycji układu) albo go usunąć. Akcje te działają z poziomu
klawiatury. Na wąskich ekranach karty układają się w jedną kolumnę. Akcja
**Dane** wykresu otwiera dokładne obserwacje stojące za nim. Wykresy
historyczne korzystają z zachowanych próbek z ich oryginalnymi znacznikami
czasu. Brakujące próbki pozostawiają luki. Niedostępne źródło lub brakujące
uprawnienie jest sygnalizowane na panelu, którego dotyczy. Nieudane żądanie
pobrania alertów nie może zostać zamienione na zerową liczbę.

Gdy tryb **Na żywo** jest wstrzymany, wybranie innego źródła danych lub okna historii powoduje jednorazowy odczyt. **Odśwież** żąda kolejnej obserwacji.

**Opcje dashboardu → Ustawienia** zmienia nazwę, interwał odświeżania i okno historii. **Nowy dashboard** tworzy pustą tablicę. **Duplikuj** tworzy niezależny układ. **Eksportuj układ** i **Importuj układ** przenoszą wersjonowany JSON między przeglądarkami. Import weryfikuje układ i tworzy osobny dashboard. Zmiany układu są zapisywane w tej przeglądarce. Jeśli magazyn przeglądarki odrzuci zapis, wyeksportuj układ sesji przed zamknięciem. Dokument zawiera definicje paneli i filtry. Pomiary oraz uprawnienia pochodzą z odbierającej Konsoli.

### Ustawienia {#settings}

`/settings` wykorzystuje cztery karty Prism dla zalogowanego konta i lokalnych
dla przeglądarki preferencji alertów:

- **Ogólne** — wyświetla profil bieżącego konta (nazwę użytkownika, nazwę
  wyświetlaną, rolę, identyfikator użytkownika) wraz z kartą **Środowisko
  uruchomieniowe backendu** (`BackendRuntimeCard`).
- **Bezpieczeństwo** — samoobsługowa zmiana hasła walidowana po stronie
  klienta za pomocą `consolePasswordError` przed wywołaniem
  `OmnitronAuth.changePassword`.
- **Sesje** — wyświetla listę aktywnych sesji z
  `OmnitronAuth.getActiveSessions`, oznacza bieżącą sesję (`current`),
  unieważnia pojedyncze sesje inne niż bieżąca przez `OmnitronAuth.signOut`
  oraz udostępnia przycisk **Unieważnij wszystkie pozostałe**, gdy aktywna
  jest więcej niż jedna inna sesja.
- **Powiadomienia** — lokalne dla przeglądarki (`localStorage`) przełączniki
  powiadomień na pulpicie (żądające uprawnienia `Notification` przeglądarki
  przy włączaniu), alertów dźwiękowych oraz minimalnego progu ważności
  (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Wybór motywu (**Jasny**, **Ciemny**, **Użyj motywu systemowego**) znajduje się
w menu **Konto** w nagłówku, a nie w osobnej karcie w Ustawieniach.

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
anonimowy dostęp na poziomie transportu. Identyfikatory sesji pozostają
poświadczeniami na okaziciela; uwierzytelnione wylogowanie dodatkowo weryfikuje
własność.

## RBAC w interfejsie użytkownika {#rbac-in-the-ui}

Aplikacja internetowa korzysta z trzech ról ludzkich demona (`viewer`, `operator`, `admin`) za pośrednictwem `OmnitronAccess.describe()`. Odpowiedź jest budowana na podstawie aktywnych dekoratorów RPC i reguł autoryzacji. W przeglądarce nie utrzymuje się żadnej niezależnej macierzy ról.

| Obszar | Zachowanie |
| --- | --- |
| Nawigacja i strony chronione | Wyświetlane tylko wtedy, gdy przyznana jest powiązana metoda odczytu (`/audit` wymaga zarówno `OmnitronAudit.available`, jak i `OmnitronAudit.list`; projektowy `/pipelines` wymaga `OmnitronPipelines.listWorkspace`; `/backups` wymaga dowolnego uprawnienia odczytu `OmnitronBackups`) |
| Kontrolki mutacji i okna dialogowe | Ukrywane, gdy brakuje odpowiedniej zdolności RPC |
| Dostęp | Wyświetla uprawnienia do metod dla bieżącego konta; kontrolki kont administratora wymagają własnych uprawnień |
| Przestrzeń robocza SSH | Tylko dla administratora, z weryfikacją aktywnej sesji i własności przy każdej operacji |
| Ustawienia | Preferencje bieżącego konta/sesji oraz zmiana hasła |

`useAccess()` oraz `Can` korzystają z typowanych uprawnień `service.method`; `AccessBoundary` używa punktu wejścia uwierzytelniania opartego wyłącznie na strażniku z Prism. Brakująca lub nieudana weryfikacja nie przyznaje żadnych uprawnień. Demon niezależnie egzekwuje każde żądanie. Zobacz [Dostęp do Konsoli](./access.md), aby poznać ograniczenia i punkty rozszerzeń.

## Przepływ zdarzeń w czasie rzeczywistym {#real-time-event-flow}

Aplikacja internetowa korzysta z `OmnitronEvents` do aktualizacji na żywo:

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

Konsola korzysta z dwóch warstw transportu dla jednego API Netron. Typowane wywołania, takie jak `OmnitronLogs.queryLogs` i `OmnitronNodes.getKernelRollout`, używają transportu HTTP pod `/netron/`. Zdarzenia wypychane używają transportu WebSocket pod `/ws`. Przeglądarka uwierzytelnia swojego równorzędnego węzła Netron i subskrybuje przez `OmnitronEvents`.

Aplikacja internetowa subskrybuje za pośrednictwem pojedynczego klienta
`DaemonWsClient` (`src/netron/ws-client.ts`), który zasila współdzielony
magazyn czasu rzeczywistego. Pasek stanu utrzymuje subskrypcję w całej
uwierzytelnionej Konsoli, w tym przy bezpośrednim wejściu do sekcji Dostęp,
Pliki lub Terminal. Subskrypcje stron współdzielą to samo połączenie;
opuszczenie strony nie rozłącza paska stanu.

**Na żywo** oznacza, że zarówno uwierzytelnienie, jak i subskrypcja zdarzeń
zakończyły się powodzeniem. **Odpytywanie** oznacza, że mechanizm push jest
niedostępny i aktualizacje dostarcza ograniczone odpytywanie. Zwolnienie
ostatniego konsumenta natychmiast resetuje stan połączenia; wcześniej
podłączona strona nie może pozostawić po sobie nieaktualnego wskaźnika trybu
Na żywo. Wylogowanie i unieważnione sesje zamykają swoje subskrypcje. Zasady
te dotyczą każdej autoryzowanej roli.

## Tryby budowania i uruchamiania {#build--run-modes}

### Tryb deweloperski {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klient RPC używa względnego `baseUrl`, więc serwer deweloperski Vite
przekierowuje dla niego ruch do demona (zobacz `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP demona) oraz `/ws` → transport WebSocket
Netron demona na `:9802`. Demon musi już być
uruchomiony (`omnitron up`).

Serwer deweloperski celowo działa na porcie `9810`, poza zakresem `9800`–`9803`.
Dawniej żądał portu `9802` — portu WebSocket demona — więc
nie mógł wystartować, gdy działał demon, z którym ma się komunikować,
a jego własne proxy `/ws` wskazywało na samego siebie. Zaloguj się na to samo konto, którego używasz w
wersji produkcyjnej — migracja `001_initial_schema` tworzy przy pierwszym uruchomieniu demona pojedynczego
użytkownika `admin` z hasłem `admin`, a hasło
musi zostać zmienione w Ustawienia → Bezpieczeństwo przed udostępnieniem na zewnątrz. Uruchamianie Console wraca do interfejsu loopback, dopóki to domyślne hasło pozostaje w użyciu. Proces główny odmawia publicznej rejestracji TCP/HTTP/WebSocket, dopóki weryfikacja poświadczeń nie potwierdzi, że domyślne dane nie są już akceptowane; niedostępna weryfikacja również blokuje publikację.

### Wersja produkcyjna {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Skompilowana paczka trafia do `webapp/dist/`. **Nie** jest ona serwowana
bezpośrednio przez demona — `omnitron webapp start` uruchamia
kontener `omnitron-nginx`, który montuje `dist/`, serwuje go na
`:9800` oraz działa jako reverse proxy dla `/netron/*` do nasłuchu HTTP demona
(`:9801`) i dla `/ws` do jego transportu WebSocket (`:9802`).

Działający kontener nginx może odczytywać ten katalog bezpośrednio. Do walidacji
w czasie, gdy Console obsługuje ruch, użyj [izolowanego budowania](#publishing-console-updates)
z katalogu głównego repozytorium Omni. Katalog wyjściowy musi być nowy.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Gdy zmiana dodaje usługi RPC, aktywuj backend i frontend razem.
`OmnitronAccess` i `OmnitronTerminal` są dodawane podczas uruchamiania procesu głównego;
samo skopiowanie zasobów przeglądarkowych nie może ich aktywować. Zaplanuj restart demona z uwzględnieniem
nadzorowanych obciążeń, zweryfikuj nowe usługi przez CLI, a następnie przełącz
serwowane zasoby. Zachowaj poprzedni frontend na potrzeby wycofania zmian.

Przed restartem zapisz status każdej aplikacji i stan procesów potomnych,
a nie tylko łączną liczbę aktywnych instancji. Sprawdź, czy natywne pliki wykonywalne nadal istnieją,
czy zainstalowany graf zależności rozwiązuje zamierzoną instancję Titan oraz
czy przechodzą niezmienne kontrole środowiska uruchomieniowego. Długo działające procesy mogą pozostawać zdrowe,
nawet gdy ich zależności na dysku stały się niekompatybilne ze świeżym uruchomieniem.

Zachowaj poprzedni backend, frontend, konfigurację, spójną migawkę bazy
danych, pliki blokady (lockfiles) oraz faktyczne artefakty zależności. Sama rewizja źródłowa lub
manifest skrótów nie odtworzą niezarchiwizowanego środowiska połączonego z trybem deweloperskim.
Nie podmieniaj starego skrótu integralności eksperymentu, aby dopuścić nowe zależności;
utwórz odrębną kontynuację i zachowaj jej poprzednie wyniki.

Po aktywacji zweryfikuj efektywne uprawnienia za pomocą `omnitron access show`,
porównaj każdy wcześniej działający proces ze stanem bazowym oraz sprawdź kondycję
aplikacji oprócz samego statusu procesu. Przetestuj widoki administratora, operatora i obserwatora,
unieważnianie sesji oraz niezależnie zweryfikowane połączenie SSH. Sprawdź, czy
zmiany zaufania i zdarzenia cyklu życia terminala pojawiają się w Audit. Po weryfikacji usuń tymczasowe
konta testowe i zamknij testowe powłoki.

### Otwieranie aplikacji webowej {#open-the-webapp}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron webapp build` | Kompiluje paczkę (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Uruchamia kontener `omnitron-nginx` serwujący pliki statyczne + bramkę (`-f`/`--force` odtwarza go) |
| `omnitron webapp stop` | Zatrzymuje i usuwa kontener nginx |
| `omnitron webapp status` | Raportuje, czy kontener konsoli działa / jest zdrowy |
| `omnitron webapp open` | Otwiera działającą aplikację webową w przeglądarce systemowej (najpierw ją uruchamia, jeśli jest zatrzymana) |

Wszystkie polecenia cyklu życia Console obsługują `--json`, zwracając jeden ustrukturyzowany wynik bez
opisowych komunikatów postępu. Niepowodzenie kolejnego kroku po udanym uruchomieniu jest raportowane jako
`outcome: "applied"`, zamiast sugerować, że Console zostało ponownie zatrzymane.
Użyj `omnitron --json webapp status`, aby sprawdzić zaobserwowany stan kontenera;
zobacz [wyjście CLI i wyniki cyklu życia](./cli.md#webapp-console-ui).


## Przełącznik projektów {#project-switcher}

Nagłówek wyświetla przestrzeń roboczą wskazaną przez bieżący adres URL. Użyj menu przestrzeni roboczej, aby wrócić do projektu. Otwarcie odnośnika do innego projektu przenosi Cię do właściciela zasobu, nawet w nowej karcie. Przycisk Wstecz w przeglądarce przywraca poprzedni adres i jego filtr stosu.

## Puste i niedostępne dane {#empty--error-states}

Ukończona inwentaryzacja z zerową liczbą wpisów wyświetla stan pusty. Błąd początkowego
odczytu wyświetla komunikat błędu oraz akcję ponowienia próby. Gdy odświeżenie zawiedzie po
wcześniejszym sukcesie, strony zachowujące ostatnią obserwację oznaczają ją jako nieaktualną.
Odmowa dostępu czyści chronione odczyty w danym widoku. Opóźniona odpowiedź
z poprzedniego widoku nie może go ponownie wypełnić. Przed ponowną próbą sprawdź bieżącą przestrzeń roboczą
i uprawnienia.

## Charakterystyka wydajności {#performance-characteristics}

- **Podział kodu (code-splitting)** — każda strona jest ładowana przez `React.lazy`.
- **HMR** — Vite + SWC; natychmiastowy w trybie deweloperskim.
- **Odpytywanie + push** — strony odpytują demona w określonych odstępach czasu, a
  współdzielony magazyn czasu rzeczywistego `zustand` nakłada wypychane zdarzenia; bez
  warstwy pamięci podręcznej TanStack/React Query. `usePolledResource` oraz
  `usePollingEffect` wiążą odpytywanie w `useLayoutEffect` (aktualizując referencje funkcji zwrotnych
  dopiero po zatwierdzonych renderach), dzięki czemu React `<Suspense>` rozłącza timery i
  wstrzymuje odczyty w tle, gdy widok jest zawieszony lub ukryty, a zamontowane
  czytniki inwentaryzacji pozostają dostępne podczas odpytywania w fazie układu.
- **WebSocket** dla subskrybentów `OmnitronEvents` — jedno
  gniazdo `DaemonWsClient` na kartę.

## Dodawanie nowej strony {#adding-a-new-page}

1. Umieść stronę w `src/pages/` i dodaj jej leniwie ładowaną trasę w `src/routes/index.tsx`.
2. Zadeklaruj zakres systemowy lub projektowy strony, wymagane uprawnienia RPC oraz obsługę filtra stosu w `src/routes/navigation.tsx`. Pasek boczny, paleta poleceń i strażnik trasy korzystają z tej samej definicji. Do odnośników prowadzących do zasobów używaj współdzielonego kreatora adresów URL przestrzeni roboczej.
3. Odczytuj dane przez typowaną usługę Netron w `src/netron/client.ts`. Wykorzystuj współdzieloną inwentaryzację dla danych projektu oraz `usePolledResource` dla niezależnie odświeżanych odczytów.
4. Przetestuj bezpośrednie wejście na stronę, przełączanie przestrzeni roboczych oraz rolę o najmniejszych uprawnieniach, która może korzystać ze strony.

## Antywzorce {#anti-patterns}

- **Przechowywanie sekretów w `localStorage`.** Przechowuj tam wyłącznie token uwierzytelniający;
  właściwym miejscem na faktyczne sekrety jest `OmnitronSecrets` po stronie demona.
- **Odpytywanie zamiast subskrybowania.** Gdy `OmnitronEvents`
  emituje już daną zmianę, użyj go — oszczędza to demonowi wielu
  zapytań RPC.
- **Pomijanie `AuthGuard`.** Każda chroniona trasa powinna znajdować się
  pod wrapperem `<AuthGuard>`; doraźne kontrole uwierzytelniania na poszczególnych stronach
  łatwo się rozjeżdżają.
- **Bezpośrednie wywoływanie demona przez `fetch`.** Używaj typowanych
  proxy usług z `src/netron/client.ts` — przenoszą one
  token na okaziciela (bearer token) i zapewniają pełne typowanie end-to-end z DTO demona.

## SSH i administrowanie rolami {#ssh-and-role-administration}

[Przestrzeń robocza SSH](./terminal.md) zapewnia niezależne karty terminala, widok podzielony, wyszukiwanie, przegląd wklejanego tekstu oraz współdzielony cykl życia CLI/backendu przez Xec. Jest ładowana leniwie i pozostaje zamontowana podczas nawigacji po pierwszym użyciu.

[Dostęp](./access.md) prezentuje politykę działającego demona każdej roli użytkownika. Administratorzy mogą tworzyć konta, zmieniać role i unieważniać sesje. Zmiany kont i ich wiersze audytu są zatwierdzane razem; zapytania o katalog kont nigdy nie zwracają skrótów haseł ani sekretów uwierzytelniania dwuskładnikowego.

## Kompaktowa nawigacja i przewijanie {#compact-navigation-and-scrolling}

Strony Console wykorzystują pojedynczą ścieżkę nawigacyjną (breadcrumbs) do wskazywania bieżącej lokalizacji i nawigacji. Ukryty nagłówek pierwszego poziomu oraz tytuł karty przeglądarki zachowują nazwę strony na potrzeby dostępności. Nadrzędne elementy ścieżki korzystają z routingu po stronie klienta, dzięki czemu przechodzenie między sekcjami zachowuje zamontowane przestrzenie robocze i ich sesje SSH. Akcje strony pozostają obok ścieżki nawigacyjnej, a nagłówki w treści nadal identyfikują karty i podsekcje.

Aktywna pozycja paska bocznego wskazuje sekcję będącą właścicielem otwartego zasobu. Nadrzędne elementy ścieżki prowadzą do wykazów, do których operator ma uprawnienia odczytu. Przycisk Wstecz w przeglądarce przywraca poprzednią stronę wraz z jej pierwotną przestrzenią roboczą i filtrem.

Powłoka aplikacji zajmuje cały dostępny obszar widoczny okna (viewport). Jej nagłówek, nawigacja i pasek stanu pozostają w granicach okna, podczas gdy zwykłe strony przewijają się w obszarze głównym. Panele SSH oraz płótno topologii zarządzają własnym przewijaniem wewnętrznym. Pasek stanu na wąskich ekranach stopniowo ukrywa drugorzędne szczegóły, zachowując informacje o połączeniu oraz kondycji aplikacji. Tokeny motywu Prism dostarczają kolory tła, tekstu, kursora i zaznaczenia dla terminala.


### Informacja zwrotna dla operacji {#feedback-for-operations}

Zadania wywołane przez użytkownika reagują natychmiast w miejscu wywołania akcji. Współdzielony komponent Console `OperationStatus` wyświetla nazwę operacji, odpowiedni kontekst oraz czas oczekiwania; przyciski ładowania MUI zapobiegają wielokrotnemu wysyłaniu żądania. Po dziesięciu sekundach status wyraźnie informuje, że nadal oczekuje na potwierdzenie. Są to wskaźniki oczekiwania, a nie szacunki postępu. Czytniki ekranu otrzymują status operacji bez odczytywania aktualizacji co sekundę; preferencje ograniczonego ruchu (reduced-motion) są respektowane.

Łączenie i zamykanie sesji SSH, otwieranie i zapisywanie plików, kontrolki transferu, zmiany kont i ról, importowanie stosów, odczyty, planowanie i zmiany topologii, zapisywanie definicji automatyzacji, czyszczenie wydań oraz ręczne odświeżanie węzłów korzystają z tego mechanizmu informacji zwrotnej. Błędy pozostają w oknie dialogowym lub przestrzeni roboczej, w której zlecono operację. Mutacje nie są automatycznie ponawiane. Przekroczenie limitu czasu żądania nie może być przedstawiane jako dowód, że zdalna operacja nie powiodła się lub została anulowana.

Podczas odświeżania w tle bieżący autoryzowany widok może zachować ostatni poprawny odczyt. Jawne odświeżenie pokazuje własny stan oczekiwania. Transfery zachowują postęp bajtów i plików przekazywany przez demona; wysyłanie oczekujące na publikację nie oznacza zakończenia operacji wyłącznie dlatego, że wszystkie bajty zostały już przesłane.

Kontrakt projektowy dla każdej nowej akcji jest taki sam: natychmiastowe potwierdzenie przyjęcia, zgodny z prawdą stan oczekiwania, potwierdzony wynik albo błąd pozwalający podjąć działanie naprawcze oraz szczegóły na żądanie. Podstawową informację zwrotną należy umieszczać obok kontrolki inicjującej; należy unikać duplikowania banerów i okien dialogowych. Nieznany stan zakończenia jest osobnym stanem — nigdy sukcesem ani zmyśloną wartością procentową. Fokus klawiatury i dostępne komunikaty statusu są częścią samej akcji, a nie dodatkowym trybem interakcji.

CLI i agenci muszą otrzymywać te same kategorie wyników oraz identyfikatory diagnostyczne co Console. W HTTP RPC stabilne numeryczne kody błędów rozróżniają odmowę dostępu (403), utratę tożsamości (401), konflikty (409) oraz niedostępność organu autoryzującego (503). Ani wskaźnik ładowania, ani angielski komunikat błędu nie stanowią kontraktu dla automatyzacji.

### Odczytywanie rozwiniętego zdarzenia dziennika {#reading-an-expanded-log-event}

Rozwinięte zdarzenie kontynuuje wybrany wiersz na jednej powierzchni, z wąskim akcentem oznaczającym poziom logu oraz wyrównanym kontekstem oddzielonym cienkimi separatorami. Komunikaty wielowierszowe zachowują podziały wierszy, a długie tokeny zawijają się w obrębie widocznego obszaru. W wąskich oknach komunikat przenosi się poniżej czasu, nazwy aplikacji i poziomu, a pola metadanych układają się jedno pod drugim.

Naciśnięcie **Enter** lub **Spacji** na wierszu rozwija go. **Escape** zwija zdarzenie i przywraca fokus na element sterujący rozwijaniem. Pola aplikacji, czasy zdarzenia i przechwycenia, strumień źródłowy, ślad (trace) oraz etykiety pozostają czytelne bez otwierania karty JSON. Opcja **Surowe zdarzenie** udostępnia pełny oryginalny rekord, w tym numer sekwencyjny przechwycenia oraz metadane odbioru. **Kopiuj JSON** kopiuje ten rekord, a w razie błędu schowka udostępnia tekst możliwy do ręcznego zaznaczenia.

### Tabele, filtry i nakładki {#tables-filters-and-overlays}

Współdzielone komponenty Prism `Table` i `AdminDataTable` zamykają przewijanie poziome wewnątrz `TableViewport`. Ustawienie fokusu na nazwanym obszarze tabeli umożliwia przewijanie klawiaturą; wiersze z obsługą `onRowClick` akceptują także klawisze Enter i Spacja bez przechwytywania zagnieżdżonych linków ani przycisków. Paginacja pozostaje poza przewijanymi wierszami i zmienia swój układ, gdy jej kontener jest wąski. Właściwość `maxHeight` ogranicza wysokość samych wierszy, a nie paginacji. Console nadaje szerokim tabelom operacyjnym minimalną czytelną szerokość zamiast ściskać ich kolumny w oknie.

Audyt to dostępna wyłącznie dla administratorów historia działań płaszczyzny sterowania obejmująca wszystkie projekty; selektor przestrzeni roboczej nie zawęża jej widoku. Filtry zasobu, akcji i aktora są jawne. Każdy wiersz pokazuje zwięzły znacznik czasu, akcję, wynik oraz aktora. Rozwiń wiersz kliknięciem, klawiszem Enter lub Spacją, aby odczytać dokładny czas, zasób, pochodzenie oraz ustrukturyzowane szczegóły za pomocą tego samego mechanizmu renderowania pól co w dziennikach aplikacji. Klawisz Escape zwija szczegóły. Długie identyfikatory zawijają się wewnątrz wiersza.

Odznaki aktorów zachowują rozróżnienie między rolami **Klient lokalny** (`omnitron-local`, CLI lub MCP dopuszczone przez prywatne gniazdo Unix), **System** (własna akcja demona), **Usługa** (inny podmiot płaszczyzny sterowania) oraz **Użytkownik** (konto Console). Pełna zapisana tożsamość pozostaje dostępna w szczegółach; odznaka nie wymyśla nazwy użytkownika ani nie łączy odrębnych podmiotów.

Przycisk **Załaduj starsze** zamraża widoczną stronę i podąża za identyfikatorem ostatniego wpisu. Serwer porządkuje remisy znaczników czasu według ID i porównuje znaczniki czasu wewnątrz PostgreSQL, dzięki czemu mniejsza precyzja znaczników czasu w JavaScripcie nie powoduje pomijania rekordów. **Wznów** lub **Odśwież** przywraca najnowszą stronę. Usunięty kursor wymaga odświeżenia; niedostępna historia nie jest prezentowana jako pusta, poprawna ścieżka audytu. Ustrukturyzowane szczegóły mają ograniczony rozmiar, a dane uwierzytelniające są maskowane zarówno podczas zapisu, jak i odczytu, włączając zagnieżdżone tablice ze starszych rekordów. Historyczne symbole zastępcze `[object]` nie pozwalają odzyskać informacji, które nigdy nie zostały zapisane.

Widok dostępu korzysta ze zwartego menu akcji konta, zwijanego wykazu ról oraz wyszukiwarki uprawnień z możliwością wyczyszczenia i wyraźnym stanem braku dopasowań. Uprawnienia nadal pochodzą z demona; zmiana układu wizualnego nie zmienia polityki.

Formularze i menu dziedziczą nadpisania MUI z pakietu Prism. Okna dialogowe wypełniają małe obszary widoczne przy użyciu `100dvh`; ich zawartość przewija się, podczas gdy przyciski akcji pozostają dostępne. Długie etykiety menu zawijają się, pary pól formularzy układają się pionowo w małych oknach, a drugorzędne akcje konta zwracają fokus klawiatury do elementu wyzwalającego po zamknięciu. Otwórz okno potwierdzenia, aby przejrzeć operację; samo otwarcie menu lub formularza jej nie wykonuje.

Wybór przestrzeni roboczej używa tego samego menu MUI i odstępów Prism co akcje wiersza, kontrolki Select oraz menu kontekstowe. Grupy w menu mają symetryczne odstępy wokół separatorów, a samo menu przewija się w granicach widocznego obszaru jako pojedynczy region klawiatury. Klawisze strzałek przemieszczają fokus między pozycjami, a Home/End przenoszą go na początek i koniec listy. Przycisk **Dodaj projekt** otwiera istniejący formularz dodawania projektu i jest udostępniany wyłącznie z uprawnieniem `OmnitronProject.addProject`; samo otwarcie formularza nie zapisuje niczego w systemie.

Wszystkie testy Console uruchomisz poleceniem `pnpm --dir apps/omnitron/webapp test`. Polecenie to obejmuje zarówno testy w katalogu `test/webapp`, jak i kolokowane testy w `webapp/src`, z wykorzystaniem tych samych aliasów co zestaw pakietu, w tym rzeczywistych punktów połączeń węzłów topologii.

Console przekazuje współdzielony motyw `omnitronTheme` z pakietu Prism do `PrismProvider`. Motyw ten dostarcza jasne i ciemne powierzchnie, geometrię komponentów oraz stany interakcji.

## Przestrzeń robocza automatyzacji {#automation-workspace}

Administratorzy używają sekcji **Potoki** do edycji zależności zadań, wyboru celów wykonania oraz przeglądu dokładnej definicji przed uruchomieniem wykonania. Otwórz zapisane wykonanie, aby sprawdzić jego kroki i wyjście. [Wykonywanie potoków i odzyskiwanie](./automation.md)

Sekcja **Przepływy** łączy źródła, decyzje i wyjścia. Administrator może przetestować przykładowe zdarzenie i sprawdzić proponowany efekt przed aktywacją grafu w wybranej przestrzeni roboczej. [Tworzenie przepływu zdarzeń](./flows.md)

**Agent Studio** łączy operatora z zespołem za pośrednictwem lokalnych konektorów subskrypcyjnych. W systemowej przestrzeni roboczej wywiad może zarekomendować szablon startowy projektu. W projektowej przestrzeni roboczej konwersacja należy do danego projektu i może zostać ograniczona do jednego stosu. Operator przegląda propozycję. Tworzenie plików i wdrażanie korzystają z uprawnień oraz procesu przeglądu właściwych dla swoich usług. [Wypróbuj Agent Studio](./studio.md#try-agent-studio)

## Konfiguracja obserwacji {#watch-configuration}

Ponowne włączenie obserwacji wykorzystuje ostatnią zaakceptowaną przez demona konfigurację uruchomienia lub przeładowania, w tym konfigurację wybraną z projektu dodanego do systemu. Nie wyszukuje ono ponownie niepowiązanej konfiguracji z katalogu roboczego wywołującego. Obserwatory budowania dla aplikacji dodanych do systemu pojawiają się w tym samym widoku stanu obserwacji co klasyczne obserwatory plików.

Odczyty definicji, początkowe budowania oraz ponowne budowania w trybie obserwacji rozwiązują etykiety źródeł kompilatora i diagnostykę względem punktu wejściowego źródła. Nie zależą one od katalogu roboczego procesu kontrolera. Kod źródłowy pakietów przestrzeni roboczej jest kompilowany według tej samej polityki rozwiązywania ścieżek; zainstalowane pakiety zachowują swoją tożsamość zależności uruchomieniowych.


## Przestrzeń robocza plików {#file-workspace}

[Pliki](./files.md) zapewniają dwie niezależne lokalizacje węzłów w kartach, edycję tekstu z kontrolą wersji oraz trwałe kopiowanie między węzłami. Karty Prism i widoki tabel dzielą powłokę Console; CodeMirror ładuje się dopiero po otwarciu dokumentu. Wąskie okna zachowują oba panele za przełącznikiem A/B. Domyślnym eksportem jest `/`, ograniczony przez autoryzację administratora oraz konto systemowe demona; konfiguracja węzła może ograniczyć katalogi główne, ustawić je tylko do odczytu lub wyłączyć dostęp. Wybranie jednego katalogu udostępnia jawne tryby archiwizacji pliku oraz pakowania i odtwarzania, z wykrywaniem obsługiwanych formatów na wybranych węzłach. Postęp transferu rozróżnia migawki, kodowanie, bajty sieciowe, odtwarzanie oraz niepełną publikację; błędy czyszczenia zachowują dedykowaną akcję ponowienia.


## Współdzielone kontrakty API {#shared-api-contracts}

Console i CLI współdzielą kontrakty komunikacyjne eksportowane przez `@omnitron-dev/omnitron/dto/services`. Pokrycie kopii zapasowych, zapytania audytu, kondycja węzłów, postęp wdrażania oraz postęp budowania wydań są zadeklarowane we wspólnej warstwie DTO; implementacje demona korzystają z tych samych definicji. Istniejące eksporty typów usług pozostają dostępne dla zachowania kompatybilności. Sprawdzanie typów w Console nie ładuje implementacji demona, bazy danych ani usług, a test regresyjny grafu kompilatora egzekwuje tę granicę.

## Publikowanie aktualizacji Console {#publishing-console-updates}

W lokalnej kopii kodu źródłowego polecenie `pnpm --filter @omnitron/console build` sprawdza typy i
buduje aplikację w katalogu tymczasowym przed publikacją. Polecenie `omnitron webapp build`
korzysta z tej samej ścieżki. Nigdy nie pozwala narzędziu Vite opróżnić katalogu obsługiwanego przez serwer nginx.

Zasoby z haszami są przyjmowane przed atomową podmianą nowego pliku HTML, podczas gdy
zamontowany katalog pozostaje na swoim miejscu. Istniejące adresy URL nie mogą zmienić swojej zawartości bajtowej.
Publikator zachowuje co najmniej trzy generacje oraz siedmiodniowy okres karencji;
czyszczenie usuwa wyłącznie pliki ujęte w dzienniku publikacji, których bajty nie uległy
zmianie. Nigdy nie usuwa niepowiązanych plików. Dziennik oraz wyłączna blokada zapisu
znajdują się obok katalogu `dist`, poza katalogiem głównym serwera WWW. Przerwany proces publikatora pozostawia blokadę
ze swoim identyfikatorem PID do wglądu; przed jej usunięciem upewnij się, że proces został zatrzymany.

Mechanizm zamrażania środowiska uruchomieniowego odrzuca pakiet zawierający katalog `webapp` bez pliku
`webapp/dist/index.html`. Dołącz kompletny, wstępnie zbudowany interfejs Console przed zamrożeniem;
pakiet celowo pozbawiony interfejsu webowego całkowicie pomija katalog `webapp`. Nigdy nie modyfikuj zapieczętowanego
środowiska uruchomieniowego w celu dodania brakujących zasobów: przygotuj kompletny artefakt, zweryfikuj go, a następnie
aktywuj go poprzez procedurę [przekazania backendu](./backend-handoff.md) i
uzgodnij stan kontenera Console za pomocą polecenia `omnitron webapp start`.

Buforowane są wyłącznie poprawne odpowiedzi z zasobami: adresy URL z haszem treści są niezmienne,
natomiast zasoby bez hasza wymagają ponownej walidacji po godzinie. Nieudane odpowiedzi, w tym
brakujące fragmenty kodu (404), używają nagłówka `Cache-Control: no-store`. Zapobiega to sytuacji, w której chwilowy
brak pliku utrzymuje przeglądarkę na uszkodzonej trasie po przywróceniu działania. Przeglądarki,
które zapisały takie błędy w pamięci podręcznej ze starszych wersji, mogą wymagać twardego przeładowania.

Otwarta karta zachowuje załadowaną kompilację. Console porównuje swój identyfikator kompilacji z
wersją w pliku `/console-version.json` za pomocą
[monitora aktualizacji Prism](../frontend/prism/components.md#update-notices).
Dwa powiadomienia wyświetlają przycisk **Reload** z różnych powodów:

- **Console update available.** Serwer zgłosił inny identyfikator kompilacji.
- **This page could not load.** Nie udało się załadować zasobu. Sprawdź
  połączenie, zanim założysz, że dostępna jest nowa kompilacja.

Błąd ładowania trasy pozostawia otwarte edytory i terminale zamontowane w widoku. Zapisz wersję roboczą
i sprawdź wszystkie oczekujące operacje przed wybraniem **Reload**. Zabezpieczenie przed utratą niezapisanych zmian
w edytorze plików działa również przy jawnym przeładowaniu strony. Console
nie odświeża strony automatycznie ani nie ponawia polecenia.

Z katalogu głównego źródeł Omni użyj polecenia `pnpm exec xec build-console --out-dir`
z nową ścieżką docelową, aby sprawdzić, spakować i oznaczyć wersją kandydata do wydania. Aby opublikować
ze zweryfikowanej kopii roboczej, uruchom poniższe polecenie. Buduje ono projekt ponownie
i aktualizuje katalog `webapp/dist` tej kopii.

```bash
pnpm exec xec build-console
```

Zachowaj poprzednią zweryfikowaną kopię roboczą, plik blokady oraz zasoby na potrzeby przywracania. Aktualizacja samego interfejsu Console nie restartuje
demona, aplikacji ani procesów roboczych eksperymentów. Aktualizacja kodu backendu pozostaje
osobną [operacją konserwacji demona](./daemon.md#updating-a-source-runtime).

Console konfiguruje silnik wykresów używany przez bibliotekę Prism, udostępniając renderery wykresów liniowych/warstwowych i słupkowych,
legendy, obsługę z klawiatury, pasek narzędzi, eksporty oraz adnotacje.
Pozostali odbiorcy Prism zachowują swój domyślny silnik. Dodaj kolejne importy wykresów w pliku
`src/charts.ts` aplikacji Console podczas wprowadzania nowego typu wykresu. Fragmenty (chunki) MUI/Emotion
zachowują źródłową kolejność inicjalizacji; po zmianie reguł podziału na fragmenty przetestuj zbudowaną aplikację w przeglądarce, a nie polegaj wyłącznie na pomyślnym kodzie wyjścia bundlera.

Zestaw testów regresyjnych publikatora obejmuje przerwanie podmiany pliku HTML, zasoby w już
otwartych kartach, konflikty niezmiennych adresów URL oraz ograniczoną retencję. Uruchom go za pomocą
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Zakres historyczny w diagnostyce węzła {#historical-coverage-in-node-diagnostics}

Odczyt replikacji oddziela sprawną bieżącą kolejkę od pokrycia z okresu sprzed wprowadzenia
trwałych potwierdzeń dostarczenia. Rozwiń sekcję **History before receipts · coverage and gaps**,
aby zobaczyć każdy poddany audytowi zakres źródłowy, liczbę sprawdzonych i oczekiwanych wierszy, istniejące oraz odtworzone
rekordy, czas weryfikacji, zachowaną precyzję oraz niedostępną wcześniejszą historię.
Wykorzystuje to te same dowody co polecenie `omnitron node check`; zobacz
[procedurę odzyskiwania](./cluster.md#history-before-delivery-receipts).

Gdy zweryfikowane odzyskiwanie zamyka znaną lukę, rozwijany panel wyświetla wyjaśnienie,
czas weryfikacji oraz osobne źródło dowodu. Pierwotny audyt pozostaje dostępny;
żaden nierozwiązany komunikat ostrzegawczy nie zostaje wyczyszczony przez poprawny odczyt bieżącej kolejki.


### Strumień logów na żywo i pełna historia {#live-log-tail-and-complete-history}

Karta aplikacji uruchamia się z maksymalnie 200 wpisami logów. Przy użyciu kursora
podgląd na żywo odpytuje serwer co dwie sekundy z ograniczonym oknem do 50
pasujących zdarzeń na zapytanie i przechowuje w przeglądarce do 2 000 wierszy. Zapełnione
okno jest wyraźnie oznaczane: nagły skok liczby zdarzeń może przekroczyć zakres wyświetlany w strumieniu na żywo. Użyj
historycznego zakresu czasu i stronicowania, aby przejrzeć pełny zapis zachowany w bazie danych,
w tym zdarzenia docierające z opóźnieniem, które mają wcześniejsze źródłowe znaczniki czasu. Wskaźniki przechwytywania/dziennika
oraz potwierdzenia zapisu w bazie danych opisują trwałe składowanie niezależnie od
tego ograniczonego widoku. Prawidłowy wskaźnik przyjmowania danych nie oznacza, że każdy
zapisany wiersz jest obecnie widoczny na ekranie.


### Wydania i bieżące wdrożenia {#releases-and-current-deployments}

Widok **Deployment state** w zakładce Wydania oraz w szczegółach stosu łączy istniejącą
inwentaryzację projektu z historią wdrożeń. Pokazuje rzeczywistą liczbę uruchomionych i skonfigurowanych
aplikacji każdego stosu oraz osiągalność węzłów. Ostatnie odnotowane
wdrożenie jest opatrzone datą i podlinkowane osobno. Liczba artefaktów przechowywanych przez kontroler
uwzględnia wybrany filtr projektu. Zbudowanie artefaktu nie uruchamia stosu.

**History: test** to neutralna etykieta historyczna. **Git: no remote branch** opisuje
obserwację systemu kontroli wersji z czasu budowania, a nie lokalne wdrożenie. Procesy, które
nie potwierdzają swojego bieżącego wydania, wyświetlają **Current release not reported**. Nieudane
odczyty i nieosiągalne węzły pozostają nieznane. Odświeżenia inwentaryzacji ponownie wykorzystują współdzielony
magazyn przestrzeni roboczej; zmiana projektu odrzuca spóźnione odpowiedzi ze starej przestrzeni roboczej.

Zweryfikowane potwierdzenia uruchomienia pojawiają się oddzielnie od historii wdrożeń, z pokryciem dla każdego
węzła oraz konkretnymi przyczynami brakujących lub sprzecznych dowodów. **Inspect
installed files** uruchamia jawne porównanie tylko do odczytu z zachowanymi archiwami.
Akcja pokazuje postęp i utrzymuje swój opatrzony znacznikiem czasu wynik oddzielnie od tożsamości
uruchomienia: zmodyfikowane zainstalowane pliki, niejednoznaczne wydania bazowe oraz nieobsługiwane backendy
węzłów nie stają się zweryfikowanym działającym wydaniem. Zgodne punkty wejścia są
oznaczane jako częściowe sprawdzenia, a nie pełna integralność instalacji.

Polecenie `omnitron release status <project>` korzysta z tego samego modelu odczytu; dodaj
`--inspect-installed`, aby wykonać to samo porównanie plików na dysku na żądanie. Zobacz
[Wydania i weryfikacja](./releases.md#understand-what-is-built-and-what-is-running),
aby poznać granice dowodowe, format JSON oraz kody wyjścia.

## Zobacz też {#see-also}

- [CLI](./cli.md) — ten sam interfejs operatorski z poziomu terminala
- [Dokumentacja usług](./services-reference.md) — każde wywołanie RPC, z którego
  korzysta aplikacja webowa
- [Architektura](./architecture.md) — miejsce aplikacji webowej w systemie
- [Prism](../frontend/prism/index.md) — dostarcza klienta RPC
  `@omnitron-dev/prism/netron` używanego przez aplikację webową oraz
  wybrane komponenty UI (większość interfejsu opiera się na MUI)
- [netron-browser](../frontend/netron/browser.md) — bazowy
  transport RPC w przeglądarce, na którym opiera się klient netron w Prism
