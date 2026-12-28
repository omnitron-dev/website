---
sidebar_position: 11
id: "pl/omnitron/console"
slug: "/pl/docs/omnitron/console"
title: "Konsola webowa"
description: "Znajdź odpowiednią aplikację, odczytuj gotowość i metryki łącznie oraz porównaj widok w Console z kontrolą w CLI w trybie tylko do odczytu."
locale: "pl"
canonicalId: "omnitron/console"
canonicalSha256: "9387b667b80ddd36"
---

# Konsola webowa {#web-console}

Console pomaga odpowiedzieć na dwa różne pytania. **Czy proces działa?**
Sprawdź jego instancję i generację. **Czy może obsługiwać ruch?** Zbadaj
testy gotowości aplikacji oraz ich najnowszy odczyt.

Na obsługiwanej instalacji najpierw uruchom `omnitron webapp status`. Gdy
Console działa, otwórz adres URL z tego raportu i się zaloguj. Skrót
`omnitron webapp open` może również uruchomić tymczasową instancję Console, jeśli jest zatrzymana.
Do sprawdzenia stanu w trybie tylko do odczytu użyj polecenia status.

Ten przewodnik opisuje wersję [Console 0.4.41](https://github.com/omnitron-dev/omni/tree/v0.4.41/apps/omnitron/webapp).
Korzysta ona z tych samych usług Netron RPC co CLI. Wybrany obszar roboczy
oraz Twoje uprawnienia określają, jakie dane i akcje są dostępne.

## Odczytywanie ostrzeżenia {#read-a-warning}

Zrzuty ekranu przedstawiają przykładowe dane z wersji zapoznawczej Console.
Porównaj stos, gotowość oraz metryki. Wybierz obraz, aby otworzyć go w pełnym rozmiarze.

<ConsoleGuide hydrate="visible" locale="pl" />

1. W widoku **Sample → staging → Overview** porównaj **Process** oraz **Health**
   dla aplikacji `search`. Wszystkie siedem aplikacji jest online. Jedna zgłasza ostrzeżenie.
2. Otwórz **search → Overview**. Cztery z pięciu testów kończą się powodzeniem. Kolejka indeksowania
   raportuje 42 oczekujące dokumenty, przy czym najstarszy trafił do kolejki 35 sekund temu.
3. Otwórz **Metrics**. Trzy żądania zwróciły kod 5xx od momentu uruchomienia
   procesu. Kafelek opóźnień obejmuje 60 sekund, a wykresy pokazują pięć
   minut. Na podstawie samej tej sumy nie da się określić czasu wystąpienia błędów.
4. Użyj **View logs** w przeglądzie aplikacji, aby zbadać przedział czasowy
   wokół ostrzeżenia. Sprawdź, czy kolejka
   się opróżnia, zanim rozważysz restart. Sama liczba nie mówi,
   czy indeksowanie utknęło.

Aby uzyskać drugi widok tego samego stosu, użyj
[kreatora poleceń tylko do odczytu](./cli.md#inspect-one-stack) z projektem
`sample` i stosem `staging`. Jeśli którakolwiek z tych nazw różni się od bieżącego
celu, najpierw przełącz obszar roboczy.

### Które uruchomienie odczytuję? {#which-launch}

Na karcie lokalnej aplikacji odczytaj **Runtime → Generation** obok
uchwytu kontrolera i identyfikatora procesu. Aplikacja może zachować swoją nazwę po
restarcie. Przed wyciągnięciem wniosków sprawdź te trzy panele.

| Panel | Zakres odczytu | Co zrobić dalej |
| --- | --- | --- |
| **Overview** | Stan procesu i gotowość są rozdzielone. Raport z innej generacji nie może zweryfikować tego uruchomienia. | Najpierw przeczytaj ostrzeżenia i błędy. Jeśli raport wygasł lub odświeżenie się nie powiodło, sprawdź znacznik czasu, zanim oprzesz się na wcześniejszych wynikach. |
| **Logs** | Końcówka strumienia podąża za lokalnym uchwytem aplikacji. Może obejmować wiele uruchomień. | Porównaj znaczniki czasu z momentem uruchomienia. Użyj **Pause**, aby czytać stabilne okno, oraz **Refresh logs**, aby pobrać dane jednorazowo. |
| **Metrics** | Agregacja dotyczy lokalnego uchwytu. Historia CPU i pamięci wymaga osobnego uprawnienia. | Wybierz **History**, a następnie **Data**, aby zobaczyć wartości najnowszą, średnią i szczytową. Kreska oznacza brak bieżącej próbki. Zero oznacza zmierzone zero. |

**View logs** przenosi fokus na kartę Logs. Dodaj do zakładek adres URL aplikacji
z parametrem `?tab=logs` lub `?tab=metrics`. Tekst wyszukiwania nie trafia do adresu URL.
Zmiana panelu zatrzymuje odczyty w tle poprzedniego panelu.

## Zakres obszaru roboczego i stosu {#workspace-and-stack-scope}

**Omnitron** wyświetla kontroler i jego lokalne procesy. **Projects** otwiera rejestr. Wybierz projekt, aby pracować z jego stosami, aplikacjami i wdrożeniami. Strony takie jak **Logs** i **Topology** są dostępne w obu obszarach roboczych i pokazują odpowiadające im zasoby.

Załóżmy na przykład, że projekty `reports` i `billing` uruchamiają aplikację o nazwie `api` w stosie `dev`. W widoku systemowym **Overview** otwórz wiersz `reports/dev/api`. Docelowa ścieżka to `/projects/reports/apps/dev/api`. Nagłówek identyfikuje projekt, a pozycja **Applications** jest aktywna na pasku bocznym. Przy dostępie do listy zasobów nadrzędny element ścieżki nawigacyjnej otwiera listę aplikacji. Udostępniony link, nowa karta oraz przeładowanie strony wskazują na tę samą aplikację. Przycisk Wstecz w przeglądarce wraca do obszaru roboczego, z którego przyszedłeś.

Wybierz **All stacks**, aby zobaczyć pełną listę zasobów projektu. Wybierz stos, aby zawęzić listy, na przykład `/projects/reports/apps?stack=dev`. Szczegóły stosu mają własny adres, taki jak `/projects/reports/stacks/dev`. Wydanie należy do swojego projektu budowania i może mieć obserwacje z kilku stosów. Wybranie stosu zawęża te obserwacje i ustawia początkowy cel wdrożenia.

Plakietka obszaru roboczego zlicza stosy projektu. Stopka podsumowuje bieżący zakres. Na wąskich ekranach nagłówek pokazuje samą nazwę stosu. Otwórz selektor, aby przeczytać długą nazwę w całości.

## Spójne rozmieszczenie akcji {#consistent-action-placement}

Poziome kontrolki na kartach i w wierszach umieszczają akcję usuwania na początku, z dodatkowym
odstępem przed zwykłymi poleceniami. Stopki kart skupiają zwykłe polecenia
na końcu, a na wąskich ekranach grupy zawijają się do kolejnych wierszy. Kontrolki z samymi ikonami
identyfikują swoją akcję i zasób na potrzeby technologii wspomagających.

Menu przepełnienia korzystają ze wspólnego komponentu `RowActions`: najpierw zwykłe polecenia,
a na końcu polecenia destrukcyjne za separatorem. Nawigacja klawiaturą podąża za tą
kolejnością, a klawisz Escape wraca do elementu wywołującego. Okna dialogowe potwierdzenia umieszczają Anuluj
przed jawnym potwierdzeniem operacji destrukcyjnej. Zmiana kolejności kontrolek nigdy nie usuwa
sprawdzania ról, ograniczeń własności, stanów wyłączenia ani kroków potwierdzenia.

## Jeden model obsługi klawiaturą {#one-keyboard-model}

Console używa trzech poziomów fokusa: **Console → region obszaru roboczego → kontrolka**.
Widoczny pierścień fokusa oznacza aktywną kontrolkę; zaznaczenie plików jest niezależne od
kursora. Paleta poleceń korzysta z tej samej autoryzowanej nawigacji co pasek boczny.
Polecenia klawiaturowe wywołują istniejące akcje i zachowują sprawdzanie uprawnień,
okna potwierdzenia oraz stany wyłączenia.

| Zakres | Klawisze | Akcja |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Znajdź dostępną stronę lub polecenie |
| Console | Ctrl/Cmd+/ | Otwórz przewodnik po skrótach klawiszowych |
| Regiony | F6 / Shift+F6 | Przechodź do przodu / do tyłu między nawigacją, narzędziami, tabelami i obszarami roboczymi |
| Bieżący widok | `/`, R | Ustaw fokus na dostępnej wyszukiwarce; odśwież bieżący widok |
| Kontrolki | Tab / Shift+Tab | Przechodź między kontrolkami; strzałki obsługują karty i menu |
| Tabele | Up/Down, Home/End, Page Up/Down | Przeglądaj wiersze; Enter otwiera, Space zaznacza, Escape wraca do obszaru widoku |
| Lista plików | Tab / Shift+Tab | Wejdź do panelu na liście plików; przełączaj A/B, również na wąskich ekranach |
| Pliki | Escape | Przełączaj między listą plików a jej kontrolkami |
| Lista plików | Shift+Up/Down, Space, Ctrl/Cmd+A | Rozszerz zaznaczenie, przełącz plik, zaznacz załadowane wpisy |
| Pliki | Enter, Left/Right, Alt+Left/Right | Otwórz, katalog nadrzędny/wybrany, historia katalogów |
| Pliki | Ctrl/Cmd+L | Edytuj bieżącą ścieżkę |
| Pliki | F2, F4, F5, Delete | Zmień nazwę, otwórz/edytuj, skopiuj do drugiego panelu, przenieś do kosza |
| Logi | Home | Przejdź do najnowszych wyświetlanych logów |
| Topologia | 0, 1 | Dopasuj graf, przywróć czytelną skalę |

Wejście do panelu plików za pomocą Tab z paska bocznego, klawisza F6 lub fokusa programowego ustawia
kursor na liście plików, tak samo jak wybranie wiersza wskaźnikiem. Tab następnie przełącza A/B.
Escape wchodzi do narzędzi panelu, gdzie działa zwykła nawigacja Tab; Escape
wraca do listy. Kliknięcie pola tekstowego lub selektora celowo zachowuje ich
natywne zachowanie. F6 przenosi między regionami obszaru roboczego, z wyłączeniem zagnieżdżonych ścieżek nawigacyjnych.
Wychodzi również z pola wejściowego SSH; w oknie dialogowym edytora przełącza kolejno jego karty, narzędzia
i dokument, nigdy kontrolki w tle. Pozostałe skróty oraz wprowadzanie tekstu pozostają w obrębie tej powierzchni;
Console nie przechwytuje wpisywanych poleceń, tekstu w trakcie kompozycji ani obsłużonych zdarzeń klawiatury.
Okna dialogowe wstrzymują polecenia w tle. Zachowany, ukryty obszar roboczy Files lub SSH
nie może wykonywać skrótów dla innej strony.

Paleta poleceń używa komponentu Prism `CommandPalette`; wspólne zachowanie tabel i wyszukiwania
pochodzi z komponentów Prism `TableViewport` i `SearchInput`. Nowe sekcje Console powinny używać
tych prymitywów oraz `data-keyboard-region` dla istotnych regionów. Istniejące
przyciski wyszukiwania/odświeżania mogą udostępniać `data-console-command`; wyspecjalizowane obszary robocze
rejestrują akcje kontekstowe za pomocą `useConsoleActions`, włączane tylko wtedy, gdy są widoczne.
Unikaj instalowania kolejnego globalnego nasłuchiwacza zdarzeń keydown. Wywołanie zwrotne każdego polecenia
współdziel z odpowiadającą mu kontrolką wskaźnikową i ponownie sprawdzaj uprawnienia na granicy RPC.

## Ślady zależności w topologii {#dependency-evidence-in-topology}

Topologia łączy zmierzony stan procesów/kontenerów ze skonfigurowanymi relacjami.
`OmnitronProject.getTopology` używa tych samych definicji aplikacji, mechanizmu rozwiązywania
infrastruktury, kolejności pierwszeństwa zmiennych środowiskowych i referencji do sejfu stosu co kreator uruchomienia.
Diagnostyka tylko do odczytu korzysta z przechwyconych metadanych rozruchowych i plików konfiguracyjnych;
nigdy nie importuje punktów startowych aplikacji ani nie kompiluje ich kodu źródłowego. Metadane
są zachowywane podczas przekazywania między backendami. Gdy przechwycona deklaracja nie jest dostępna,
zależności plikowe/środowiskowe nadal są pokazywane, a pokrycie jest oznaczane jako niekompletne.
Mechanizm wyodrębnia bazy danych, Redis, S3 i zadeklarowane punkty końcowe usług oraz `dependsOn`.
Nie jest wymagana osobna konfiguracja grafu. Usługi współdzielone otrzymują połączenia od
każdego konsumenta; zewnętrzne punkty końcowe są osobnymi węzłami ze statusem **configured / unknown**,
dopóki nie pojawią się niezależne dowody z czasu wykonania.
Lokalny punkt końcowy loopback może zostać dopasowany do współdzielonego kontenera w innym projekcie na
tym samym demonie, jeśli jego usługa i opublikowany port jednoznacznie wskazują dokładnie jednego dostawcę.
Zdalne adresy loopback pozostają na swoim fizycznym węźle; niejednoznaczne dopasowania pozostają
skonfigurowanymi punktami końcowymi. Widok systemowy ogranicza ostrzeżenia o pokryciu specyficzne dla aplikacji do
wyświetlanych aplikacji, podczas gdy widoki projektowe zachowują pokrycie swojego stosu.

Wybierz węzeł i otwórz **Connections**, aby zbadać dostawców, konsumentów oraz
klucze konfiguracji ustanawiające każdą relację. Strzałki wskazują od konsumenta do
dostawcy; połączenia własnościowe mają etykietę **Provisioned for**. Przerywane linie zależności opisują
konfigurację, a nie zmierzony ruch. Informacje o użytkowniku, ścieżki URL, parametry zapytania, hasze
oraz dane uwierzytelniające nigdy nie trafiają do odpowiedzi topologii. Brakujące definicje lub
niedostępne wsparcie backendu skutkują komunikatem o niekompletnych danych zamiast
pozornie kompletnego pustego grafu.

Systemowy obszar roboczy łączy aplikacje i kontenery tego demona ze zdalnymi
obserwacjami stosów w ramach projektów; obszar roboczy projektu zawęża tę listę zasobów. Nie jest to ślad pakietów: arbitralne
połączenia tworzone wyłącznie w kodzie aplikacji nie są wnioskowane, a bieżąca
konfiguracja może różnić się od procesu, który nie został jeszcze zrestartowany. Zielony
kontener potwierdza zgłoszony przez siebie stan zdrowia, a nie połączenie każdego konsumenta z nim.

CLI zwraca te same dowody:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Pasy konsumentów/dostawców zostawiają miejsce na połączenia i na wąskich ekranach układają się w jedną kolumnę.
Wybranie węzła wyróżnia jego połączenia; inspektor udostępnia również
reprezentację tekstową. Płaszczyzna sterowania pojawia się raz jako systemowy obszar roboczy,
a nie jako pusty projekt aplikacji. Tożsamość pakietu odróżnia ją od aplikacji
użytkownika, która przypadkiem nazywa się `omnitron`.

## Stos technologiczny {#tech-stack}

| Warstwa | Wybór |
| ----- | ------ |
| Framework | React 19 |
| Budowanie | Vite 8 z `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| Komponenty UI | `@mui/material` (Emotion), z wybranymi komponentami z `@omnitron-dev/prism` |
| Klient RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) po HTTP + WebSocket |
| Wykresy | Prism `Chart` / `useChart` (leniwie ładowane ApexCharts) |
| Grafy | `@xyflow/react` (topologia, grafy zależności) |
| Stan | Magazyny `zustand` w `src/stores/` |
| Podział kodu | `React.lazy()` na stronę; xterm ładuje się z SSH; komponenty Prism używają jawnych podścieżek |

## Układ systemu plików {#filesystem-layout}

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
  - `components/` — wspólne elementy budulcowe UI
  - `hooks/` — niestandardowe hooki React
  - `netron/` — klient Netron i typowane powiązania usług demona
  - `auth/` — sesja, efektywne uprawnienia i dostęp do stron
  - `stores/` — magazyny stanu zustand
  - `assets/` — ikony
  - `utils/`
  - `stubs/` — zaślepki fs/path dla wbudowanych modułów Node wciąganych przez Prism
:::

## Mapa tras {#route-map}

Pasek boczny i paleta poleceń korzystają z tych samych miejsc docelowych, uprawnień oraz pięciu grup zadań (**Obszar roboczy**, **Dostarczanie**, **Obserwowalność**, **Infrastruktura** i **Administracja**). Nagłówek udostępnia opisany przycisk **Polecenia** (`Ctrl/Cmd+K`) oraz menu **Konto** wyświetlające nazwę użytkownika i rolę, jawne opcje motywu (**Jasny**, **Ciemny**, **Użyj motywu systemowego**), **Skróty klawiszowe** i **Wyloguj się**. Demon sprawdza każdy odczyt lub akcję w momencie wywołania przez Console. Po zalogowaniu otwórz zasób według jego obszaru roboczego i nazwy publicznej. Nieprawidłowe lub nieautoryzowane adresy wyświetlają komunikat o niedostępności wraz z bezpośrednim łączem do pierwszej dostępnej strony docelowej bez ponawiania odrzuconych zapytań; zapisane zakładki przed przejściem weryfikują uprawnienia oraz istnienie stosów.

| Gdzie | Sekcje | Przykładowe adresy URL |
| --- | --- | --- |
| System | Projekty, Węzły, Kopie zapasowe, Obszar roboczy SSH, Pliki, Ślady, Alerty, Dostęp, Audyt, System, Ustawienia i Odzyskiwanie właściciela | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projekt | Aplikacje i Stosy | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Oba | Przegląd, Agent Studio, Przepływy, Wydania, Wdrożenia, Potoki, Logi, Metryki, Topologia, Kontenery i Kreator paneli | `/` i `/projects/reports`, `/flows` i `/projects/reports/flows`, `/metrics` i `/projects/reports/metrics?stack=dev` |

Lokalna aplikacja projektu otwiera się w sekcji **Aplikacje** swojego projektu. Zdalne wdrożenie otwiera stos, który je raportuje. Samodzielny proces należy do kontrolera i można go badać z poziomu systemowego widoku **Przegląd**. Uprawnienie konta do wglądu w proces oraz uprawnienie do jego uruchamiania lub zatrzymywania są sprawdzane oddzielnie.

## Strona po stronie {#page-by-page}

### Przegląd {#dashboard}

Wybierz projekt i stos, aby zobaczyć jego aplikacje, w tym te obserwowane na zdalnym węźle. W systemowym obszarze roboczym inwentarz obejmuje procesy tego demona. Podsumowanie zlicza działające aplikacje oraz uruchomione stosy, a także sumuje użycie CPU i pamięci rezydentnej raportowane dla wybranego zakresu.

Czytaj pola **Proces** i **Kondycja** łącznie. Aplikacja może działać online, podczas gdy jej sonda kondycji zwraca błąd. **Kondycja nieznana** oznacza brak obserwacji ze strony kontrolera. Potwierdzone awarie oraz aplikacje o obniżonej sprawności wyświetlają się jako pierwsze. Użyj pola wyszukiwania aplikacji (**Filtruj aplikacje**, klawisz Escape czyści je przy zachowaniu fokusu) razem z opcją **Wymaga uwagi**, aby zawęzić tabelę. Zatrzymane aplikacje ukrywają zastępcze zerowe wartości CPU, pamięci, czasu pracy i restartów; **Rozkład zasobów** obejmuje wyłącznie aplikacje działające online. Jeśli adres URL wskazuje stos, który nie istnieje już w projekcie, Przegląd wyświetla ostrzeżenie z przyciskiem **Wyświetl wszystkie stosy**. Widok **Metryki** jest także podlinkowany bezpośrednio z systemowego obszaru roboczego. Przy odpowiednich uprawnieniach nazwa lokalna otwiera daną aplikację, a nazwa zdalna otwiera stos, który ją zaraportował.

Rozwiń **Rozkład zasobów**, aby porównać sześć największych odczytów CPU lub pamięci w wybranym zakresie. Od wersji Console 0.4.13 tytuł i strzałka współdzielą jeden przełącznik. Użytkownicy klawiatury mogą przenieść na niego fokus klawiszem Tab i przełączać go za pomocą Enter lub Spacji. Skala dopasowuje się do największego odczytu. Zużycie CPU może przekroczyć 100%, gdy używanych jest kilka rdzeni. Nieudane odświeżenie wskazuje źródło błędu i zachowuje ostatnie dostępne odczyty. Przed pierwszym udanym odczytem inwentarza Console pokazuje błąd i oferuje przycisk **Ponów**. Okresowe odpytywanie wstrzymuje się na ukrytej karcie przeglądarki.

### Lista aplikacji i szczegóły {#apps-list--detail}

Otwórz **Aplikacje** w projekcie. Każdy wiersz identyfikuje jedno wdrożenie oraz jego stos, stan procesu, obserwowaną kondycję, instancje, PID, czas pracy, CPU i pamięć. Wyszukuj według nazwy aplikacji lub stosu albo filtruj według stanu procesu. Wyczyszczenie tych filtrów przywraca inwentarz w obrębie wybranego stosu.

Dla lokalnej aplikacji **Przegląd** pokazuje pomiary jej procesu, zadeklarowane pule procesów i testy kondycji. **Logi** wyświetlają jej wpisy dziennika oraz filtry poziomów, otwierając się bezpośrednio dla wybranego środowiska uruchomieniowego i zachowując poprzednie filtry listy po powrocie. **Metryki** wczytują historię po otwarciu. Operatorzy z odpowiednimi uprawnieniami mogą uruchomić zatrzymaną aplikację, zrestartować lub zatrzymać działającą albo odświeżyć obserwacje. Każdy wiersz waliduje swój kwalifikowany uchwyt aplikacji i utrzymuje synchroniczną blokadę operacji w toku dla danego uchwytu, dzięki czemu jednoczesne kliknięcia na jednym procesie nie duplikują poleceń, podczas gdy inne wiersze pozostają responsywne; błędy pozostają ograniczone do danego projektu, stosu i uchwytu. Jeśli upłynie limit czasu polecenia lub zaginie jego potwierdzenie RPC, Console zaleca sprawdzenie procesu przed ponowieniem próby i odświeża inwentarz zamiast raportować awarię jako pewnik. Zdalne akcje cyklu życia należą do stosu docelowego.

### Stosy {#stacks}

**Stosy** wyświetlają karty dla bieżącego zakresu, w tym status środowiska uruchomieniowego, liczbę aplikacji działających online i skonfigurowanych oraz liczbę węzłów.

Otwórz stos, aby zbadać jego środowisko uruchomieniowe. Podsumowanie pokazuje gotowość, pokrycie (w tym `X/Y nodes observed`, gdy inwentarz aplikacji jest częściowy), kondycję replikacji (oznaczając `Check replication on N node(s)`, gdy węzeł zgłasza istotny komunikat lub ostatni błąd nawet przy bieżącej kolejce) oraz wszelkie zaobserwowane awarie lub problemy z zachowaniem stanu (`Niegotowy`). **Środowisko uruchomieniowe** wymienia aplikacje i infrastrukturę wraz z przełącznikiem **Szczegóły procesu**, który utrzymuje kolumny PID, czasu pracy i pojedynczej instancji zwinięte do momentu żądania. **Wydania i historia** wczytuje dowody uruchomienia i zapisane wyniki leniwie po otwarciu oraz odpytuje stan wydania tylko wtedy, gdy jest aktywne. **Konfiguracja** przedstawia deklarację i politykę infrastruktury. Dla operatora z uprawnieniem do zmian ta karta nosi nazwę **Konfiguracja i akcje**. Uruchamianie, wdrażanie i zatrzymywanie korzystają ze standardowych ścieżek przeglądu i autoryzacji.

Stos z potwierdzonym podpisanym zatrzymaniem oferuje operatorom akcję **Wznów zainstalowane aplikacje**. Strona szczegółów wyświetla pokwitowanie każdego celu, potwierdzone aplikacje i przyczynę awarii. Po częściowym odzyskaniu lub w przypadku starszego pokwitowania przycisk **Przejrzyj nowe zatrzymanie…** otwiera inwentarz do ponownego przeglądu. Zobacz [Wznawianie zainstalowanych aplikacji](./projects.md#resume-installed-applications).

**Diagnozuj**, na karcie stosu lub na jego stronie szczegółów, otwiera raport gotowości na żądanie. Jest to akcja odrębna od uruchamiania: nigdy nie aprowizuje usług, nie uruchamia aplikacji, nie wykonuje poleceń kondycji kontenerów ani nie aplikuje migracji. Wskaźnik postępu pojawia się natychmiast; wyniki zawierają czas obserwacji, poszczególne przyczyny oraz kolejne działania. **Wymaga uwagi** ukrywa zweryfikowane sprawdzenia. Nieudane odświeżenie zachowuje poprzedni raport i oznacza go jako nieaktualny.

Raport rozróżnia stany **Zweryfikowano**, **Planowana zmiana**, **Zablokowano** i **Niezweryfikowano**. Brakujący kontener PostgreSQL może być planowanym utworzeniem; nazwa należąca do innego stosu lub zajęty port stanowi blokadę. Brakujące obrazy wymagają pobrania; brakujące nazwane woluminy uruchomią się jako puste. Brakujące montowania typu bind blokują uruchomienie, zamiast być traktowane jako użyteczny pusty katalog konfiguracyjny.

Diagnostyka tylko do odczytu korzysta z zapisanych deklaracji rozruchowych oraz bieżącej statycznej konfiguracji aplikacji. Brakujące lub zmienione deklaracje pozostają niezweryfikowane. Administratorzy mogą użyć akcji **Odśwież deklaracje…**, która jawnie importuje zaufany kod projektu w izolowanych procesach, a następnie powtórzyć diagnostykę. Jest to uprawnienie niezależne od uprawnienia do przeglądania raportu.

Pierwsza implementacja sprawdza lokalne wymagania wstępne Dockera. W przypadku stosów zdalnych waliduje konfigurację i rozmieszczenie, ale jawnie pozostawia wymagania wstępne hosta docelowego niezweryfikowane; nigdy nie używa Dockera z tej stacji roboczej jako dowodu dla zdalnego węzła. Użyj diagnostyki węzłów oraz polecenia `omnitron infra inspect project/stack`, aby uzyskać uzupełniające dowody RPC i usług hosta. Poświadczenia baz danych, schemat, migracje oraz pomyślny start aplikacji pozostają poza zakresem tego sprawdzenia.

Proporcje stosów i aplikacji oznaczają odpowiednio **uruchomione / skonfigurowane** oraz **online / skonfigurowane wdrożenia**. Projekt z jednym uruchomionym stosem zdalnym i jednym zatrzymanym stosem lokalnym wyświetla `1/2 stacks`, a sześć aplikacji zadeklarowanych w obu stosach wyświetla `6/12 apps`. Wybranie samego stosu lokalnego daje `0/1` i `0/6`. Stopka i panel główny odczytują stosy oraz aplikacje z tej samej odpowiedzi inwentarza; spóźnione odpowiedzi nie mogą nadpisać liczników innego obszaru roboczego. Nieudane obserwacje zachowują swoje liczniki ze znacznikiem nieaktualności. Menu obszaru roboczego pokazuje łączną liczbę skonfigurowanych stosów dla nieaktywnych projektów, zamiast prezentować nieobserwowany stan jako bieżący.

Karta wydania lokalnego stosu oznacza swój trwały wybór jako **Wydanie dla następnego uruchomienia**. Otwórz **Wdróż wydanie…**, aby sprawdzić wydanie. **Przygotuj wydanie** weryfikuje jego pliki przed oknem serwisowym. Jeśli deklaracje kandydata są nieobecne lub nieaktualne, administrator może wybrać **Zaktualizuj deklaracje…** dla tego wydania i stosu. Okno dialogowe ponownie sprawdza dopuszczenie po przechwyceniu. **Zbadaj stos** otwiera cel, gdy jego bieżące procesy muszą zostać zatrzymane.
Po potwierdzonym zatrzymaniu przycisk **Wdróż** uruchamia wybrany kod. **Użyj drzewa roboczego…** pojawia się na zatrzymanych stosach lokalnych, które dopuszczają uruchomienia ze źródeł. Uruchamia stos z przypisanego katalogu i zmienia wybór dla przyszłych restartów.

W widoku **Przejrzyj zatrzymanie…** włącz **Zachowaj infrastrukturę**, aby zatrzymać wyłącznie aplikacje. Potwierdzenie zmienia się na **Zatrzymaj aplikacje**, a inwentarz oznacza zachowane zasoby jako **Zachowane kontenery**. Gdy opcja jest wyłączona, **Zatrzymaj stos** usuwa wymienione **Kontenery do usunięcia** po zakończeniu pracy aplikacji. Zmiana trybu odrzuca poprzedni przegląd i pobiera nowy skrót; przycisk potwierdzenia pozostaje wyłączony, dopóki zamienny przegląd się ładuje, jest niekompletny lub nie jest obsługiwany przez kontroler. Przeglądający może badać ten sam inwentarz, ale nie może wykonać żadnego z zatrzymań. Zachowane kontenery pozostają widoczne w diagnostyce środowiska uruchomieniowego nawet wtedy, gdy status aplikacji to **Zatrzymany**. Żaden z trybów nie czyści wybranego wydania i oba wyłączają automatyczne wznawianie aplikacji do czasu jawnego uruchomienia.

Wybrany identyfikator oznacza intencję uruchomienia. Bieżąca kondycja aplikacji oraz wszelkie dowody wydania od właściciela opisują faktyczne wykonanie. Sam zapis transferu ani sam wybrany identyfikator nie przesądzają o tym, że każdy działający proces załadował to wydanie. Granice CLI i odzyskiwania danych opisano w sekcji [Przypinanie lokalnego stosu](./releases.md#pin-a-local-stack).

### Logi {#logs}

Globalna przeglądarka obejmuje lokalne oraz replikowane logi aplikacji. Wybierz jeden dokładny uchwyt aplikacji i opcjonalnie węzeł zdalny z rejestru. Domyślnie wyświetlany jest log demona; wybranie **All Apps** usuwa ten filtr aplikacji.

Ścieżka **Nodes → Diagnostics → Running on this node → Logs** przenosi zarówno aplikację, jak i węzeł z rejestru do `/logs?app=…&node=…`. Działa to również dla aplikacji, których projekt produkcyjny nie widnieje w rejestrze na maszynie lokalnej. Ta sama diagnostyka prezentuje werdykt dotyczący kondycji każdej aplikacji oraz wyniki poszczególnych sprawdzeń niezależnie od statusu jej procesu: proces działający online nadal może mieć nieprawidłowo działającą kolejkę pocztową.

Diagnostyka raportuje transport RPC, uwierzytelnianie, aktualność sygnału heartbeat oraz czasy ponownych prób oddzielnie od zaległości replikacji i potwierdzeń. Błędy odczytu zachowują swoją przyczynę zamiast wyglądać jak pusta kolejka lub niesprawdzony węzeł. Naprawy historyczne pokazują oddzielne liczniki zweryfikowanych i przywróconych wpisów; nieczytelny dziennik uzgadniania pozostaje ostrzeżeniem. Ta sama interpretacja jest dostępna przez polecenie `omnitron node check <id>`; zobacz [diagnostykę operacyjną](./diagnostics.md#rpc-connection-and-replication).

Diagnostyka oddziela kanał replikacji od opcjonalnego przekaźnika telemetrii. Każdy zaktualizowany węzeł udostępnia swoją obserwację przekaźnika: kontroler może raportować lokalny agregator bazy danych, natomiast worker jawnie raportuje **not applicable** i wskazuje trwałą replikację. Brakujący punkt końcowy na starszym backendzie pozostaje oznaczony jako **unavailable**, podobnie jak błędy uwierzytelniania i łączności. CLI i Console interpretują ten sam kontrakt; brak danych nigdy nie zamienia się w zmyślony odczyt oznaczający dobrą kondycję lub zerową utratę danych.

Tryb na żywo odpytuje `OmnitronLogs.streamLogs`; zakresy czasu i starsze strony korzystają z `queryLogs`. Oba stosują te same filtry węzła, aplikacji, poziomu i etykiet. Paginacja historii zamraża obie granice `from` oraz `to` i ponownie odczytuje wiersz graniczny na każdej stronie; jeśli historia przesunie się pod kursorem, Console wyświetla monit o odświeżenie zamiast pomijania lub duplikowania wpisów. Wyczyszczenie filtrów zachowuje wybrane parametry URL projektu i stosu. Wyszukiwanie według aplikacji, węzła i treści komunikatu pozostaje widoczne. Sekcja **Filters** rozwija etykiety, poziomy, zakresy czasu oraz polecenie CLI do skopiowania; jej licznik pokazuje aktywne grupy zaawansowanych filtrów nawet wtedy, gdy panel jest zwinięty. Zwinięcie tego panelu nie resetuje zapytania. Na wąskich ekranach komunikaty zajmują osobną linię i rozwijają się po naciśnięciu Enter, Spacji lub kliknięciu, włącznie z wpisami bez ustrukturyzowanych metadanych. Kolory tekstu i poziomów ważności podążają za aktywnym jasnym lub ciemnym motywem.
Wyszukiwanie dopasowuje dosłowny tekst komunikatu w zapisanych rekordach. Filtr poziomu dopasowuje każdy wybrany poziom dokładnie zarówno w widoku na żywo, jak i w historii. Wybierz `unknown`, aby znaleźć komunikaty, których źródło nie dostarczyło rozpoznawalnego poziomu ważności. Aby uzyskać ten sam wybór na węźle zdalnym, użyj `omnitron logs <app> --node <node> --level unknown`. Hierarchiczny filtr CLI, taki jak `--level warn`, obejmuje również wyższe poziomy ważności. Rozwiń wiersz, aby podejrzeć węzeł źródłowy, ustrukturyzowane metadane oraz — gdy obecne jest `traceId` — przejść bezpośrednio do tego rozproszonego śladu w **Traces** bez utraty swoich filtrów logów.

Przycisk kopiowania udostępnia polecenie `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` dla wybranego zakresu aplikacji i węzła. Filtry wyszukiwania, poziomu i czasu nie są uwzględniane w tym bazowym poleceniu; opcja CLI `--grep` przyjmuje wyrażenie regularne.

### Metryki {#metrics}

**Metrics** wykorzystuje wykresy Prism dla CPU oraz pamięci rezydentnej w oknach 5-minutowym, 15-minutowym i 1-godzinnym. Przedziały to odpowiednio średnie 10-sekundowe, 30-sekundowe i 1-minutowe. Etykiety czasu używają lokalnej strefy czasowej przeglądarki; wartości w bajtach wykorzystują jednostki binarne (KiB, MiB, GiB). Zużycie CPU nie jest ograniczane do 100%.

W przestrzeni systemowej karty podsumowują procesy kontrolera. W projekcie zliczają aplikacje w jego wybranych stosach, korzystając z tego samego inwentarza co **Applications**. Dane historyczne zachowują tożsamość metryki, aplikacji oraz węzła raportującego. Aliasy zdalnych stosów są rozwiązywane na podstawie wdrożeń stosów oraz rejestru węzłów; pasująca nazwa aplikacji na innej maszynie nie jest wliczana. Domyślnie pokazywane są sumy dla aplikacji; linie procesów potomnych są opcjonalne i nie mogą być dodawane do sum procesu nadrzędnego.

- Wybierz znacznik serii kursorem lub klawiaturą, aby go ukryć lub pokazać, i porównuj bezpośrednio oznaczone źródła CPU oraz pamięci (w tym przystępne, kompaktowe odczyty na ekranach mobilnych).
- **Data** otwiera przewijaną klawiaturą tabelę z najnowszą wartością, średnią, wartością szczytową, liczbą próbek i czasem ostatniej próbki. Średnia oraz wartość szczytowa opisują zwrócone przedziały, a nie surowe ekstrema z poziomu pojedynczych zdarzeń.
- Brakujące przedziały przerywają linię wykresu. Puste okno czasowe i nieudane zapytanie mają różne stany; nieudane odświeżenia zachowują poprzedni wykres wraz z widocznym ostrzeżeniem.
- **Live** steruje 10-sekundowym odpytywaniem. Ręczne odświeżanie pozostaje dostępne. Zmiana zakresu lub okna ładuje ten wybór jednorazowo, nawet gdy tryb Live jest wstrzymany.
- Pozyskiwanie logów działa jawnie w skali całego demona. Opcjonalny panel **Log store** pokazuje skumulowane liczby dla wszystkich projektów, niezależnie od wybranego okna czasowego. Skanowanie magazynu uruchamia się wyłącznie wtedy, gdy panel jest rozwinięty, automatycznie co najwyżej raz na minutę.

Użyj [Kreatora dashboardów](#dashboard-builder) w dowolnej przestrzeni roboczej, aby komponować panele. Jego wykresy CPU i pamięci korzystają z tych samych przechowywanych obserwacji co strona **Metrics** projektu.

### Topologia {#topology}

Akcja **Workspace** otwiera [edytor celów](./topology.md): wersjonowane szkice, walidację rozmieszczenia, dowody połączeń oraz zatwierdzanie po przeglądzie. Zaakceptowane cele są oddzielone od konfiguracji wdrożeń i restartów; edytor nie wykonuje migracji w czasie wykonywania.

`/topology` to diagram wdrożenia zbudowany na podstawie `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` oraz `OmnitronInfra.listContainers`. Pokazuje on maszyny, aplikacje, udostępnione usługi oraz bramę wybranego stosu. Krawędzie reprezentują zadeklarowaną własność lub zależności usług, a nie zaobserwowany ruch sieciowy. Niekompletny odczyt jest oznaczany jawnie.

Graf otwiera się w czytelnej skali (100%, gdy mieści się jedna karta), zamiast zmniejszać całe wdrożenie, by zmieścić je w oknie. Kompaktowe karty Prism pokazują nazwę, stan i kluczowe odczyty; listy procesów, identyfikatory obrazów i pełna konfiguracja pozostają w inspektorze. Grafy zależności wykorzystują tory konsumenta i dostawcy z wyraźnym korytarzem prowadzenia linii; na wąskich ekranach układają się w jedną kolumnę. Grafy bez dowodów zależności używają zwartej siatki. Inspektor Connections wyjaśnia dowody stojące za każdym połączeniem.

Pasek narzędzi zapewnia wyszukiwanie węzłów, widoki grafu i listy, powiększenie, blokadę rozmieszczenia, tryb pełnoekranowy oraz odświeżanie. **Fit graph** pokazuje wszystkie węzły. Kliknij wartość procentową, aby wrócić do czytelnej skali. Przeciągnij płótno, aby je przesuwać, wykonaj gest uszczypnięcia, aby przybliżyć lub oddalić, albo przewijaj z wciśniętym klawiszem Ctrl/Command. Gdy płótno ma fokus, klawisze strzałek przesuwają widok, `+` i `-` zmieniają powiększenie, `0` dopasowuje cały graf, a `1` przywraca czytelny widok. Minimapa ma wcięcie wokół obszaru widoku i pojawia się, gdy płótno ma wystarczająco dużo miejsca, w tym także przy otwartym inspektorze.

Przeciągnij kartę, aby zmienić jej położenie. Karta posiadająca fokus przesuwa się za pomocą klawiszy strzałek. Przytrzymaj Shift, aby przesunąć ją dalej. **Lock node positions** zapobiega przypadkowemu przesunięciu. Rozmieszczenie jest zachowywane między odpytywaniami i przeładowaniami w tej przeglądarce dla wybranego projektu i stosu. **Arrange nodes** czyści zapisane położenia i przywraca responsywny układ. Wyszukanie lub wybranie węzła sprowadza go w pole widzenia w czytelnej skali. Przesunięcie karty zmienia wyłącznie jej pozycję na mapie.

Zadeklarowane połączenia używają odrębnych portów i omijają znajdujące się na drodze karty. Współdzielone zależności korzystają z osobnych ścieżek. Połączenia między kartami w tej samej kolumnie wykorzystują wolną przestrzeń obok nich. Szerokie płótna ustawiają grupy wdrożeniowe obok siebie. Wąskie ekrany prezentują jedną kolumnę. Wybierz węzeł, aby wyróżnić jego bezpośrednie połączenia, lub wybierz **Focus links**, aby je odizolować. Otwórz **Connections**, aby zobaczyć odnotowane dowody. Jeśli karta zasłania trasę połączenia, jej relacja nadal pozostaje dostępna na tej liście.

Wybranie węzła otwiera inspektor obok grafu w szerokich oknach oraz arkusz modalny na wąskich ekranach. Karty Prism udostępniają dostępne widoki: przegląd, połączenia, konfigurację, metryki i logi. Historia CPU/pamięci dla lokalnych aplikacji pochodzi z usługi metryk, a nie z próbek wymyślanych w chwili otwarcia panelu. Odczyty aktualizują się wraz z odpytywaniem; zmiana zakresu czyści poprzedni wybór. Nieznana pojemność hosta nie jest renderowana jako wskaźnik zegarowy. Lokalne elementy sterowania cyklem życia podlegają uprawnieniom Console; zdalnymi aplikacjami nadal zarządza się przez będący ich właścicielem stos.

### Kontenery {#containers}

`/containers` w przestrzeni roboczej Omnitron pokazuje inwentarz Dockera tego kontrolera, w tym kontenery płaszczyzny sterowania oraz nieprzypisane. W projekcie opcja **All stacks** wyświetla lokalne kontenery należące do tego projektu oraz linki do jego zdalnych stosów. Wybór lokalnego stosu zawęża tabelę do przypisanych do niego etykiet własności. **Local total** zlicza wiersze w tym zakresie.

Wybranie stosu zdalnego lub klastrowego pokazuje infrastrukturę tylko do odczytu pogrupowaną według węzłów, z tymi samymi obserwacjami co na stronie szczegółów stosu. Każdy dostępny wiersz prezentuje usługę i kontener wraz ze zgłoszonymi portami, cyklem życia, kondycją i konfiguracją. Węzeł może zaraportować pusty inwentarz. Niedostępny inwentarz pokazuje swoje pokrycie oraz zgłoszony powód. Rozwiń **Configured services**, aby sprawdzić deklaracje, których stan uruchomieniowy nie został jeszcze zaobserwowany.

Bezpośrednie wejście ładuje brakujące lokalizacje stosów za pośrednictwem współdzielonego magazynu projektu. Nieznane lokalizacje pokazują stan ładowania; nieudane odczyty wyjaśniają przyczynę błędu i udostępniają opcję ponowienia próby. Strona nigdy nie traktuje niedostępnych metadanych stosu jako dowodu na brak zdalnych stosów. Pasek stanu odpowiada za ciągłe odświeżanie, a równolegli odbiorcy współdzielą jedno żądanie.

Inwentarz pokazuje zaobserwowany status, obraz, kondycję, opublikowane porty i zakres. Wartość **Not reported** nie potwierdza prawidłowej kondycji. Logi można podejrzeć bezpośrednio z wiersza tabeli. Uruchamianie, zatrzymywanie, usuwanie oraz ładowanie logów wiążą każdą mutację z dokładnym identyfikatorem Dockera przeglądanego kontenera (`expectedContainerId`), pokazują postęp na danym kontenerze i zapobiegają równoległym duplikatom akcji, aby nieaktualne kliknięcie nie zadziałało na odtworzonym kontenerze. Po żądaniu dotyczącym cyklu życia Console odświeża zaobserwowany inwentarz przed odblokowaniem kolejnej akcji. Przekroczenie limitu czasu lub rozłączenie RPC oznacza, że potwierdzenie jest niedostępne: operacja mogła się już zakończyć. Console sygnalizuje tę niepewność i nigdy nie powtarza mutacji automatycznie. Jeśli odświeżenie również się nie powiedzie, tabela zachowuje ostatni inwentarz wraz z osobnym błędem odczytu; przed ponowną próbą sprawdź bieżący stan. Pozostałe niepowodzenia zachowują zgłoszony powód. Akcje cyklu życia nadal podlegają rolom i własności. Wskaźnik **Read only** wyjaśnia ograniczenia klastra lub platformy; przenieś na niego fokus, aby sprawdzić powód.

### Wdrożenia {#deployments}

Otwórz **Deployments** w przestrzeni systemowej, aby zobaczyć transfery i odnotowane uruchomienia we wszystkich projektach. Wybierz projekt lub stos, aby zawęzić tabelę. Odnotowany stos ze znanym właścicielem zawiera odnośnik do stosu tego projektu. Otwórz **Stacks**, aby sprawdzić jego bieżący stan, **Releases**, aby wybrać kompilację, lub **Audit**, aby przejrzeć pełną historię zdarzeń.

Domyślna tabela pokazuje ostatnie odnotowane uruchomienie dla każdego stosu, w tym jego źródło, aktora oraz wydanie, jeśli zostały odnotowane. Nie dowodzi to jednak, co działa obecnie. Oddzielna tabela starszych aplikacji zachowuje wcześniejsze rekordy, których żądane etykiety wersji i statusy powodzenia nie potwierdzały wdrożenia artefaktu. Jej dawna ścieżka mutacji jest wyłączona zarówno w RPC, jak i w Console; do wdrażania lub powrotu do poprzedniego wydania używaj przepływu pracy wydań i stosów.

Obserwacje transferów podążają za wybranym projektem i stosem, uwzględniając zaimportowane konfiguracje. Każdy wiersz pokazuje węzeł, aplikację, ostatnią fazę oraz komunikat diagnostyczny. **Transfer details** ujawnia identyfikator operacji, czas obserwacji oraz ewentualny identyfikator wydania. Nieaktualna lub przerwana obserwacja wskazuje, że status zakończenia jest nieznany. Starsze kontrolery mogą zwracać nieprzypisane obserwacje, które mają osobną rozwijaną listę. Strona żąda wyłącznie widoków dozwolonych dla bieżącego użytkownika. CLI udostępnia te same obserwacje za pomocą `omnitron stack progress`.

### Alerty {#alerts}

Otwórz **Alerts** w nawigacji globalnej, aby wyświetlić alerty ze wszystkich przestrzeni roboczych. Gdy pasek stanu pokazuje liczbę aktywnych alertów, kliknij ją, aby przejść bezpośrednio do sekcji **Active Alerts** pod adresem `/alerts#firing`. Działa to również z poziomu przestrzeni roboczej projektu. Link na pasku stanu wymaga uprawnień do odczytu podsumowania alertów, aktywnych alertów oraz reguł.

Powiadomienia na pulpicie oraz dźwiękowe korzystają z uprawnienia do odczytu aktywnych alertów. Pierwszy udany odczyt zapisuje listę alertów, które są już aktywne. Kolejne alerty o poziomie ważności równym lub wyższym niż wybrany w sekcji **Settings** mogą powiadamiać Cię z dowolnej strony, w tym z karty działającej w tle. Cofnięcie dostępu lub wylogowanie powoduje odrzucenie oczekujących odczytów. Nowo autoryzowana sesja rozpoczyna działanie z własną listą aktywnych alertów.

Lista aktywnych alertów wyświetla maksymalnie 100 najnowszych aktywnych alertów wraz z ich ważnością, komunikatem oraz czasem wyzwolenia. Potwierdzony alert pozostaje na liście do momentu jego rozwiązania. Jeśli alerty ustąpią przed otwarciem linku, sekcja informuje o braku aktywnych alertów. Potwierdzenie alertu oraz edycja jego reguły wymagają odpowiednich uprawnień; aktualizacje i usunięcia reguł przekazują optymistyczną wartość `expectedRevision`, dzięki czemu równoległe edycje kończą się czytelnym błędem zamiast cichego wzajemnego nadpisywania zmian.

Zunifikowany panel **Notifications** (zbudowany na bazie komponentu `NotificationCenter` z biblioteki Prism) łączy powiadomienia o alertach i przepływach w jednym kanale oraz synchronizuje prywatne potwierdzenia odczytu dla danego konta między kartami za pośrednictwem `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` oraz zdarzenia push `daemon.inbox_changed`. Okna dialogowe przeglądu korzystają z komponentu `ReviewDialog` z biblioteki Prism, dzięki czemu nagłówki i akcje potwierdzenia pozostają widoczne podczas przewijania długich wykazów.

### Potoki {#pipelines}

Otwórz **Pipelines**, aby edytować definicje, oraz **Runs**, aby sprawdzić kroki zapisanego przebiegu. Wybrana przestrzeń robocza filtruje definicje według ich bieżących celów, a przebiegi według celów zapisanych w momencie przyjęcia; możesz wyszukiwać przebiegi bezpośrednio oraz przeglądać oryginalną nazwę automatyzacji każdego przebiegu wraz z jego zakresem docelowym. Definicja posiadająca cele w kilku stosach pojawia się w każdej pasującej przestrzeni roboczej. Starsze potwierdzenie zawierające wyłącznie projekt jest widoczne w widoku **All stacks** dla tego projektu. W przerwanym przebiegu użyj **Inspect remote receipts**, aby sprawdzić cel, lub **Continue remaining steps**, aby wznowić zweryfikowane prace.

### Ślady {#traces}

`/traces` to przeglądarka śladów rozproszonych o zasięgu systemowym, oparta na metodach `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` oraz `OmnitronTraces.getServiceMap`. Przejście z poziomu `traceId` we wpisie dziennika otwiera i ładuje pasujące ślady bezpośrednio w jednym zapytaniu, zachowując kontekst nawigacji. Wywołania RPC zarówno listy, jak i mapy usług działają równolegle za pośrednictwem `Promise.allSettled` z odpytywaniem co 15 sekund (z możliwością ręcznego odświeżenia przyciskiem na pasku narzędzi lub klawiszem `R`), dzięki czemu awaria jednego punktu końcowego wyświetla ostrzeżenie bez wyczyszczenia drugiego widoku.

Listę ostatnich śladów (do 50 pasujących śladów, stronicowanych przez `AdminDataTable`) można filtrować według pól **Service**, **Operation** i **Min duration (ms)** lub zresetować wszystkie filtry jednym kliknięciem. Rozwinięcie wiersza śladu otwiera jego hierarchię **SpanWaterfall**, pokazującą dla każdego spana usługę, operację, względny pasek osi czasu, czas trwania oraz znacznik statusu `ok` / `error`. Obok listy zakładka **Service Map** zestawia w tabeli liczbę wywołań między źródłem a celem, średnie opóźnienie oraz odsetek błędów (wyróżniony, gdy wskaźnik błędów przekracza 5%).

### Węzły {#nodes}

`/nodes` — inwentarz węzłów floty. Dla każdego węzła:
- Status, nazwa hosta, znacznik czasu ostatniej aktywności.
- Pasek czasu działania (90 dni zielonych, żółtych i czerwonych segmentów — obsługiwany przez `getUptimeBar`).
- Czas ostatniego odnotowanego testu kondycji odświeża się wraz ze statusem węzła, niezależnie od wolniejszej agregacji historycznej. Niedostępność odczytu historii zachowuje ostatnie dane i wyświetla ostrzeżenie.
- Test łączności SSH.
- Akcje dla węzła: opróżnienie (drain), usunięcie, edycja.
- Edycja hosta węzła, portu SSH, użytkownika lub metody uwierzytelniania czyści wszelkie wprowadzone wersje robocze poświadczeń SSH i blokuje przycisk **Save** do momentu jawnego wybrania klucza z listy lub hasła dla nowego miejsca docelowego; wykryte klucze nigdy nie są wybierane automatycznie. Zmiana nazwy węzła zachowuje jego zapisane poświadczenia. Zastąpienie zaszyfrowanego klucza wymaga podania nowego hasła (passphrase) lub jawnego zaznaczenia opcji usunięcia zapisanego hasła. Utrata dostępu do wykrywania kluczy czyści wyłącznie pola klucza i hasła.
- **Diagnose** raportuje uczestnictwo w klastrze, niesprawne aplikacje węzła (wygaszając nieaktualne wyniki kontroli gotowości zamiast prezentować stare pozytywne wyniki jako bieżące) oraz operacje odbiorców ogłaszane przez ten backend; filtry niesprawnych węzłów utrzymują fokus podczas analizy diagnostyki w wybranym zakresie. Brak informacji o uczestnictwie ze starszego demona jest oznaczany jako nieznany.

W sekcji **Nodes → Managed backend updates** administrator wybiera kompilację oraz kolejność serwerów. Opcja **Stage from controller catalog** dystrybuuje pasujące zapieczętowane środowisko uruchomieniowe na każdy serwer. Przygotowanie natychmiast zwraca link i prezentuje postęp kwalifikacji. Przed wybraniem **Apply reviewed plan** przejrzyj kandydata, właściciela oraz cel wycofania zmian (rollback) dla każdego serwera. Użytkownicy z uprawnieniami do podglądu mogą ponownie otworzyć potwierdzenie, aby sprawdzić, co zostało ukończone i gdzie wykonanie zostało zatrzymane. Zobacz [przekazanie floty](./backend-handoff.md#upgrade-a-fleet-of-managed-backends), aby uzyskać informacje o przygotowaniu artefaktów, poleceniach CLI i odzyskiwaniu.

### Kopie zapasowe {#backups}

Otwórz **Infrastructure → Backups** (`/backups`, zakres systemowy), aby sprawdzić pokrycie kopiami zapasowymi, wpisy archiwów oraz potwierdzenia operacji bez wykonywania mutacji. Strona wymaga co najmniej jednego z uprawnień: `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` lub `OmnitronBackups.listOperations`. Każda zakładka ładuje się niezależnie po otwarciu, posiada przycisk ręcznego odświeżania **Refresh** i ukrywa poprzednie wiersze w przypadku niepowodzenia odczytu:

- **Coverage** (`getBackupStatus`): ostrzeżenia o wstrzymaniu przyjęć lub niepotwierdzonych operacjach, skonfigurowane harmonogramy (następne uruchomienie, wynik ostatniego przebiegu, błędy, liczba pominiętych i wykluczonych pozycji), zaplanowane wykluczenia oraz pokrycie dla poszczególnych stosów.
- **Archives** (`listBackups`): tabela z możliwością wyszukiwania według źródła, bazy danych, zasobnika (bucket) lub identyfikatora archiwum wraz z datą UTC i rozmiarem, wyraźnie oznaczająca starsze nieodnotowane źródła oraz zakres treści obiektów.
- **Operations** (`listOperations`): oczekujące i zweryfikowane potwierdzenia kopii zapasowych/przywracania, w tym identyfikatory operacji oraz stany `Reviewed · outcome still unknown`.

Wyświetlane wpisy archiwów i nazwy harmonogramów pochodzą z indeksu kontrolera; nie weryfikują one osiągalności miejsca docelowego ani nie potwierdzają gotowości do przywrócenia. Do wykonywania mutacji i odzyskiwania operacyjnego użyj [`omnitron backup`](./cli.md#backups).

### Projekty {#projects}

`/projects` to wykaz projektów o zasięgu systemowym, odświeżany co 15 sekund, gdy karta jest widoczna, i odzwierciedlany w przełączniku przestrzeni roboczych w nagłówku. Wyszukuj dodane projekty według nazwy lub ścieżki; każda karta wyświetla nazwę wyświetlaną projektu i jego identyfikator w wykazie, liczbę aktywnych stosów w stosunku do wszystkich ujętych stosów (z rozróżnieniem głównych i zaimportowanych źródeł konfiguracji), bezwzględną ścieżkę katalogu, włączone stosy oraz czas od dodania; kliknięcie karty otwiera przestrzeń roboczą tego projektu. Edycje wpisów w wykazie chronią przed nieaktualnymi przeglądami w przypadku równoległych zmian metadanych projektu.

Dostępne akcje wynikają z uprawnień `OmnitronProject`:

- **Create project** (`reviewProjectCreation` i `createProject`) — tworzy strukturę zweryfikowanego projektu startowego.
- **Add existing project** (`addProject`) — dodaje do wykazu istniejący katalog repozytorium zawierający konfigurację Omnitron (po uprzednim podglądzie za pomocą `omnitron init --existing --check`).
- **Import stacks** (`importConfiguration`) — dołącza konfiguracje stosów z podkatalogów do wybranego projektu.
- **Project settings** (`updateProject`) — aktualizuje zapisaną w wykazie ścieżkę repozytorium i wyświetla dołączone konfiguracje stosów.
- **Remove project** (`removeProject`) — usuwa projekt z wykazu bez kasowania jakichkolwiek plików na dysku. Usunięcie pozostaje wyłączone zawsze, gdy `runningStacks > 0`, aż do zatrzymania wszystkich działających stosów w tym projekcie.

### System {#system}

Otwórz `/system`, aby zbadać hosta, na którym działa demon. Pole **Host** wybiera połączonego demona lub dodany węzeł sieci mesh, gdy Twoja rola zezwala na zdalne odczyty. Wybrany węzeł i zakładka szczegółów są zapisywane w adresie URL. Każdy odczyt identyfikuje raportującego hosta, czas zebrania danych oraz czas trwania pomiaru. Tryb **Live** odpytuje co pięć sekund, gdy karta jest widoczna. Wstrzymaj go, aby porównać wartości, lub użyj **Refresh system snapshot** dla pojedynczego pomiaru.

W wersji Omnitron 0.4.15 opcja **Inspect storage** otwiera odczyty sprzętowe, gdy wybrany host zgłasza usterkę. Na zakładce **Storage** stan sprzętu oraz pojemność systemu plików pozostają widoczne niezależnie. Możesz sprawdzić, ile elementów lustrzanych (mirror members) jest zsynchronizowanych, nawet jeśli system plików ma dużo wolnego miejsca. Zobacz [Diagnozowanie zdegradowanego lustra](diagnostics.md#host-storage-health).

Kontroler odpytuje wybrany węzeł o jego własną migawkę za pośrednictwem uwierzytelnionej sieci mesh. Obie strony muszą obsługiwać ten odczyt. Jeśli starszy węzeł odrzuci poświadczenie sieci mesh, strona wskaże nazwę węzła oraz uprawnienie wymagające sprawdzenia. Użytkownik z uprawnieniami do podglądu może wybrać węzeł. Poświadczenie węzła może odpowiadać wyłącznie za własnego hosta.

Obciążenie procesora (CPU), zadeklarowana pamięć, najbardziej zapełniony punkt montowania oraz przepustowość sieci są prezentowane we wspólnym zwięzłym podsumowaniu. Zakładka **Overview** zawiera czas działania hosta i demona, pamięć procesu, zgłoszoną kompilację oraz rozwijane obciążenie poszczególnych rdzeni. Zakładka **Storage** wymienia wszystkie zgłoszone punkty montowania według stopnia wykorzystania wraz z dostępnymi bajtami. Zakładka **Network** wyświetla zgłoszone interfejsy zewnętrzne z obiema rodzinami adresów IP oraz prędkością łącza. Na zaktualizowanych węzłach równorzędnych (peerach) szybkość transferu agreguje aktywne interfejsy zewnętrzne po uzyskaniu próbek. Starsze peery raportują swój pierwotny zakres próbkowania sieci.

Częściowa migawka wymienia każdy brakujący kolektor oraz przyczynę jego braku. Niedostępny peer zachowuje własny ostatni pomiar wraz z ostrzeżeniem. Przełączenie hosta czyści poprzedni odczyt. Migawka starsza niż 15 sekund jest oznaczana jako nieaktualna. Zdalny zegar wyprzedzający czas lokalny o ponad 15 sekund jest raportowany osobno. Narzędzie CLI i agenci mogą uzyskać tę samą migawkę za pomocą polecenia `omnitron --json system --node <id>`.

### Kreator pulpitów {#dashboard-builder}

Otwórz `/dashboard-builder`, wybierz pulpit, a następnie kliknij **Edit layout**. Opcja **Add panel** pozwala wybrać liczbę aplikacji i sumaryczne zasoby, zachowaną historię CPU lub pamięci, awarie i restarty, środowisko uruchomieniowe kontrolera albo aktywne alerty. Ustaw tytuł, szerokość oraz opcjonalną dokładną nazwę aplikacji. Panel aplikacji podąża za wybranym projektem i stosem. Panele kontrolera jawnie wskazują swój zakres.

Skorzystaj z opcji panelu, aby go edytować, przesunąć wcześniej lub później (w tym
poprzez bezpośrednie przesuwanie z klawiatury z ochroną przed konfliktami przy
równoczesnych zmianach układu) albo go usunąć. Wszystkie te akcje działają z
klawiatury. Na wąskich ekranach karty układają się w jedną kolumnę. Akcja
**Data** na wykresie otwiera dokładne obserwacje stojące za danymi. Wykresy
historyczne korzystają z zachowanych próbek z ich oryginalnymi znacznikami czasu.
Brakujące próbki pozostawiają luki. Niedostępne źródło lub brak uprawnień
pojawia się bezpośrednio na danym panelu. Nieudane żądanie alertów nie może
zostać zamienione na zerową liczbę.

Gdy tryb **Live** jest wstrzymany, wybór innego źródła danych lub okna historii odczytuje dane jednorazowo. Przycisk **Refresh** żąda kolejnej obserwacji.

Sekcja **Dashboard options → Settings** zmienia nazwę, interwał odświeżania i okno historii. **New dashboard** tworzy pustą tablicę. **Duplicate** tworzy niezależny układ. **Export layout** oraz **Import layout** przenoszą wersjonowany plik JSON między przeglądarkami. Import waliduje układ i tworzy osobny pulpit. Zmiany układu są zapisywane w tej przeglądarce. Jeśli pamięć przeglądarki odmówi zapisu, wyeksportuj układ sesji przed jej zamknięciem. Dokument zawiera definicje paneli i filtry. Pomiary oraz uprawnienia pochodzą z docelowej Konsoli.

### Ustawienia {#settings}

Widok `/settings` udostępnia cztery karty Prism dla zalogowanego konta oraz
lokalnych dla przeglądarki preferencji alertów:

- **General** — wyświetla bieżący profil konta (nazwę użytkownika, nazwę
  wyświetlaną, rolę, ID użytkownika) obok karty **Backend runtime**
  (`BackendRuntimeCard`).
- **Security** — samodzielna zmiana hasła walidowana po stronie klienta za
  pomocą `consolePasswordError` przed wywołaniem `OmnitronAuth.changePassword`.
- **Sessions** — wyświetla listę aktywnych sesji z `OmnitronAuth.getActiveSessions`,
  oznacza sesję `current`, unieważnia pojedyncze sesje inne niż bieżąca przez
  `OmnitronAuth.signOut` i udostępnia przycisk **Revoke All Others**, gdy
  aktywna jest więcej niż jedna inna sesja.
- **Notifications** — lokalne dla przeglądarki (`localStorage`) przełączniki
  powiadomień na pulpicie (żądające uprawnienia `Notification` w przeglądarce
  przy włączeniu), alertów dźwiękowych oraz minimalnego progu ważności
  (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Wybór motywu (**Light**, **Dark**, **Use system theme**) znajduje się w menu
**Account** w nagłówku, a nie w osobnej karcie ustawień.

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
czyści ten klucz i wywołuje `OmnitronAuth.signOut({ sessionId })`. Metody
`signIn`, `validateToken`, `validateSession`, `refreshSession` i `signOut` deklarują anonimowy dostęp transportowy. Identyfikatory sesji pozostają poświadczeniami na okaziciela (bearer); uwierzytelnione wylogowanie dodatkowo sprawdza własność sesji.

## RBAC w interfejsie użytkownika {#rbac-in-the-ui}

Aplikacja webowa korzysta z trzech ról ludzkich demona (`viewer`, `operator`, `admin`) za pośrednictwem `OmnitronAccess.describe()`. Odpowiedź jest budowana na podstawie aktywnych dekoratorów RPC oraz reguł autoryzacji. W przeglądarce nie utrzymuje się żadnej niezależnej macierzy ról.

| Obszar | Zachowanie |
| --- | --- |
| Nawigacja i chronione strony | Wyświetlają się wyłącznie wtedy, gdy przyznano odpowiadającą im metodę odczytu (`/audit` wymaga zarówno `OmnitronAudit.available`, jak i `OmnitronAudit.list`; projektowe `/pipelines` wymaga `OmnitronPipelines.listWorkspace`; `/backups` wymaga dowolnego uprawnienia odczytu `OmnitronBackups`) |
| Kontrolki mutacji i okna dialogowe | Ukrywają się, gdy brakuje odpowiedniej możliwości RPC |
| Access | Pokazuje uprawnienia do metod dla bieżącego konta; kontrolki administracyjne kont wymagają własnych uprawnień |
| Przestrzeń robocza SSH | Wyłącznie dla administratora, ze sprawdzaniem aktywnej sesji i własności przy każdej operacji |
| Settings | Preferencje bieżącego konta/sesji oraz zmiana hasła |

`useAccess()` oraz `Can` wykorzystują typowane uprawnienia `service.method`; `AccessBoundary` używa wejścia uwierzytelniania opartego wyłącznie na strażnikach z Prism. Brakująca lub nieudana weryfikacja nie przyznaje żadnych uprawnień. Demon niezależnie egzekwuje każde żądanie. Zobacz [Dostęp do Konsoli](./access.md), aby poznać ograniczenia i punkty rozszerzeń.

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

Konsola korzysta z dwóch transportów dla jednego API Netron. Typowane wywołania, takie jak `OmnitronLogs.queryLogs` i `OmnitronNodes.getKernelRollout`, używają transportu HTTP pod ścieżką `/netron/`. Zdarzenia push korzystają z transportu WebSocket pod `/ws`. Przeglądarka uwierzytelnia swojego partnera Netron i subskrybuje zdarzenia przez `OmnitronEvents`.

Aplikacja webowa subskrybuje za pośrednictwem pojedynczego klienta `DaemonWsClient`
(`src/netron/ws-client.ts`), który zasila współdzielony magazyn czasu rzeczywistego.
Pasek stanu utrzymuje subskrypcję przez cały czas pracy w uwierzytelnionej Konsoli,
w tym przy bezpośrednim wejściu do Access, Files lub Terminal. Subskrypcje stron
współdzielą to samo połączenie; opuszczenie strony nie rozłącza paska stanu.

**Live** oznacza, że zarówno uwierzytelnienie, jak i subskrypcja zdarzeń zakończyły się powodzeniem.
**Polling** oznacza, że kanał push jest niedostępny, a aktualizacje dostarcza ograniczone odpytywanie (polling).
Zwolnienie ostatniego konsumenta natychmiast resetuje stan połączenia; wcześniej
połączona strona nie może pozostawić nieaktualnego wskaźnika Live. Wylogowanie oraz
unieważnione sesje zamykają swoje subskrypcje. Zasady te obowiązują każdą uprawnioną rolę.

## Tryby budowania i uruchamiania {#build--run-modes}

### Tryb deweloperski {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klient RPC używa względnego `baseUrl`, dlatego serwer deweloperski Vite
pośredniczy w ruchu do demona (zobacz `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP demona) oraz `/ws` → transport WebSocket Netron
demona na porcie `:9802`. Demon musi już działać (`omnitron up`).

Serwer deweloperski celowo działa na porcie `9810`, poza zakresem `9800`–`9803`.
Dawniej próbował zająć port `9802` — port WebSocket demona — przez co nie mógł
się uruchomić, gdy działał demon, z którym miał się komunikować, a jego własne
proxy `/ws` kierowało z powrotem na niego samego. Zaloguj się tym samym kontem,
którego używasz w kompilacji produkcyjnej — migracja `001_initial_schema` przy
pierwszym uruchomieniu demona tworzy pojedynczego użytkownika `admin` z hasłem
`admin`, które należy zmienić w Settings → Security przed wystawieniem usługi
na zewnątrz. Dopóki te domyślne poświadczenia są w użyciu, uruchamianie Konsoli
cofa się do interfejsu loopback. Master odmawia publicznego zgłoszenia
TCP/HTTP/WebSocket, dopóki sprawdzenie poświadczeń nie potwierdzi, że domyślne
dane logowania nie są już akceptowane; niedostępność takiego sprawdzenia również
blokuje publikację.

### Kompilacja produkcyjna {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Skompilowana paczka trafia do `webapp/dist/`. **Nie** jest ona serwowana
bezpośrednio przez demona — `omnitron webapp start` uruchamia kontener
`omnitron-nginx`, który montuje `dist/`, serwuje go na porcie `:9800`
i działa jako reverse proxy z `/netron/*` na nasłuch HTTP demona (`:9801`)
oraz z `/ws` na jego transport WebSocket (`:9802`).

Działający kontener nginx może odczytywać ten katalog bezpośrednio. Do walidacji
podczas gdy Konsola obsługuje ruch, użyj [izolowanej kompilacji](#publishing-console-updates)
z katalogu głównego repozytorium Omni. Katalog wyjściowy musi być nowy.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktywuj backend i frontend razem, gdy zmiana dodaje usługi RPC.
`OmnitronAccess` i `OmnitronTerminal` są inicjalizowane podczas uruchamiania
procesu master; samo skopiowanie zasobów przeglądarkowych nie może ich aktywować.
Zaplanuj restart demona z uwzględnieniem nadzorowanych obciążeń, zweryfikuj nowe
usługi przez CLI, a następnie przełącz serwowane zasoby. Zachowaj poprzedni
frontend na potrzeby wycofania zmian (rollback).

Przed restartem zapisz status każdej aplikacji oraz stan procesów potomnych,
a nie tylko łączną liczbę uruchomionych instancji. Sprawdź, czy natywne pliki
wykonywalne nadal istnieją, czy zainstalowany graf zależności rozwiązuje
właściwą instancję Titan oraz czy przechodzą testy niezmienności środowiska
uruchomieniowego. Długo działające procesy mogą pozostawać zdrowe nawet wtedy,
gdy ich zależności na dysku stały się niekompatybilne ze świeżym uruchomieniem.

Zachowaj poprzedni backend, frontend, konfigurację, spójną migawkę bazy
danych, pliki lockfile oraz faktyczne artefakty zależności. Sama rewizja źródeł
ani manifest skrótów nie odtworzą niezarchiwizowanego środowiska uruchomieniowego
powiązanego z wersją deweloperską. Nie zastępuj starego skrótu integralności
eksperymentu, aby dopuścić nowe zależności; utwórz osobną kontynuację i zachowaj
jej wcześniejsze wyniki.

Po aktywacji zweryfikuj efektywne uprawnienia za pomocą `omnitron access show`,
porównaj każdy wcześniej działający proces ze stanem bazowym oraz sprawdź stan
zdrowia aplikacji oprócz samego statusu procesów. Przetestuj widoki ról admin,
operator i viewer, unieważnianie sesji oraz niezależnie zweryfikowane połączenie
SSH. Upewnij się, że zmiany zaufania i zdarzenia cyklu życia terminala pojawiają
się w Audit. Po zakończeniu weryfikacji usuń tymczasowe konta testowe i zamknij
testowe powłoki.

### Otwieranie aplikacji webowej {#open-the-webapp}

| Polecenie | Działanie |
| ------- | ------ |
| `omnitron webapp build` | Kompiluje paczkę (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Uruchamia kontener `omnitron-nginx` serwujący pliki statyczne + bramę (`-f`/`--force` odtwarza go na nowo) |
| `omnitron webapp stop` | Zatrzymuje i usuwa kontener nginx |
| `omnitron webapp status` | Raportuje, czy kontener konsoli działa / jest zdrowy |
| `omnitron webapp open` | Otwiera działającą aplikację webową w przeglądarce systemowej (najpierw ją uruchamia, jeśli jest zatrzymana) |

Wszystkie polecenia cyklu życia Konsoli obsługują flagę `--json`, zwracając
jeden ustrukturyzowany wynik bez opisów postępu. Niepowodzenie kroku
następczego po udanym uruchomieniu jest zgłaszane jako `outcome: "applied"`,
zamiast sugerować, że Konsola została ponownie zatrzymana. Użyj
`omnitron --json webapp status`, aby sprawdzić zaobserwowany stan kontenera;
zobacz [Wyjście CLI i wyniki cyklu życia](./cli.md#webapp-console-ui).


## Przełącznik projektów {#project-switcher}

Nagłówek pokazuje przestrzeń roboczą wskazaną przez bieżący adres URL. Skorzystaj z menu przestrzeni roboczej, aby wrócić do projektu. Otwarcie odnośnika do innego projektu przenosi do właściciela danego zasobu, nawet w nowej karcie. Przycisk Wstecz w przeglądarce przywraca poprzedni adres wraz z jego filtrem stosu.

## Puste i niedostępne dane {#empty--error-states}

Zakończona inwentaryzacja z zerową liczbą wpisów wyświetla stan pusty. Błąd
początkowego odczytu wyświetla komunikat błędu oraz akcję ponowienia. Gdy
odświeżenie nie powiedzie się po wcześniejszym sukcesie, strony zachowujące
ostatnią obserwację oznaczają ją jako nieaktualną. Odmowa dostępu czyści
chronione odczyty w danym widoku. Spóźniona odpowiedź z poprzedniego widoku
nie może go ponownie wypełnić. Przed ponowną próbą sprawdź bieżącą przestrzeń
roboczą i uprawnienia.

## Charakterystyka wydajności {#performance-characteristics}

- **Dzielenie kodu (code-splitting)** — każda strona jest ładowana leniwie przez `React.lazy`.
- **HMR** — Vite + SWC; natychmiastowe w trybie deweloperskim.
- **Odpytywanie + push** — strony cyklicznie odpytują demona w zadanym interwale, a
  współdzielony magazyn czasu rzeczywistego `zustand` nakłada zdarzenia push; brak
  warstwy pamięci podręcznej TanStack/React Query.
- **WebSocket** dla subskrybentów `OmnitronEvents` — jedno gniazdo
  `DaemonWsClient` na kartę przeglądarki.

## Dodawanie nowej strony {#adding-a-new-page}

1. Umieść stronę w `src/pages/` i zdefiniuj jej leniwą trasę w `src/routes/index.tsx`.
2. Zadeklaruj systemowy lub projektowy zakres strony, wymagane uprawnienia RPC oraz obsługę filtra stosu w `src/routes/navigation.tsx`. Pasek boczny, paleta poleceń i strażnik tras odczytują tę samą definicję. Do odnośników do zasobów używaj współdzielonego konstruktora adresów URL przestrzeni roboczej.
3. Odczytuj dane przez typowaną usługę Netron w `src/netron/client.ts`. Wykorzystuj ponownie współdzieloną inwentaryzację dla danych projektu oraz `usePolledResource` dla odczytów odświeżanych niezależnie.
4. Przetestuj bezpośrednie wejście na stronę, przełączanie przestrzeni roboczych oraz najmniej uprzywilejowaną rolę mogącą korzystać ze strony.

## Antywzorce {#anti-patterns}

- **Przechowywanie sekretów w `localStorage`.** Zapisuj tam wyłącznie token
  uwierzytelniania; właściwym miejscem dla rzeczywistych sekretów jest usługa
  `OmnitronSecrets` po stronie demona.
- **Odpytywanie zamiast subskrypcji.** Gdy `OmnitronEvents` już emituje daną
  zmianę, korzystaj z niej — oszczędza to demonowi wielu wywołań RPC w obie strony.
- **Omijanie `AuthGuard`.** Każda chroniona trasa powinna znajdować się wewnątrz
  opakowania `<AuthGuard>`; doraźne sprawdzenia uwierzytelniania na poszczególnych
  stronach z czasem się rozjeżdżają.
- **Bezpośrednie wywoływanie demona przez `fetch`.** Używaj typowanych proxy
  usług z `src/netron/client.ts` — przenoszą one token na okaziciela (bearer)
  i zapewniają pełne typowanie end-to-end z obiektów DTO demona.

## Administracja SSH i rolami {#ssh-and-role-administration}

[Obszar roboczy SSH](./terminal.md) udostępnia niezależne karty terminala, widok podzielony, wyszukiwanie, podgląd wklejanej zawartości oraz wspólny cykl życia CLI i backendu przez Xec. Jest ładowany z opóźnieniem i po pierwszym użyciu pozostaje zamontowany podczas nawigacji.

[Dostęp](./access.md) prezentuje politykę uruchomionego demona każdej roli ludzkiej. Administratorzy mogą tworzyć konta, zmieniać role oraz unieważniać sesje. Zmiany kont i powiązane z nimi wpisy audytu są zatwierdzane wspólnie; zapytania do katalogu kont nigdy nie zwracają skrótów haseł ani sekretów uwierzytelniania dwuskładnikowego.

## Kompaktowa nawigacja i przewijanie {#compact-navigation-and-scrolling}

Strony Console wykorzystują pojedynczą ścieżkę nawigacyjną (breadcrumbs) do określania położenia i przechodzenia między widokami. Ukryty nagłówek pierwszego poziomu oraz tytuł karty przeglądarki zachowują nazwę strony na potrzeby ułatwień dostępu. Elementy nadrzędne w ścieżce korzystają z routingu po stronie klienta, dzięki czemu przechodzenie między sekcjami zachowuje zamontowane obszary robocze i ich sesje SSH. Akcje strony pozostają obok ścieżki, a nagłówki w treści nadal identyfikują karty oraz podsekcje.

Aktywny element paska bocznego wskazuje sekcję będącą właścicielem otwartego zasobu. Elementy nadrzędne ścieżki nawigacyjnej prowadzą do wykazów, które operator ma prawo odczytać. Przycisk wstecz przeglądarki przywraca poprzednią stronę wraz z jej pierwotnym obszarem roboczym i filtrem.

Powłoka aplikacji wypełnia dostępne okno przeglądarki. Jej nagłówek, nawigacja i pasek stanu pozostają w obrębie okna, podczas gdy zwykłe strony przewijają się w głównym obszarze. Panele SSH oraz płótno topologii zarządzają własnym przewijaniem wewnętrznym. Na wąskich ekranach pasek stanu stopniowo ukrywa drugorzędne szczegóły, zachowując informacje o połączeniu i kondycji aplikacji. Tokeny motywu Prism dostarczają kolory tła terminala, tekstu, kursora i zaznaczenia.


### Informacja zwrotna dla operacji {#feedback-for-operations}

Działania wywołane przez użytkownika reagują natychmiast w miejscu uruchomienia akcji. Współdzielony komponent `OperationStatus` w Console wyświetla nazwę operacji, istotny kontekst oraz czas oczekiwania; przyciski ładowania MUI zapobiegają wielokrotnemu wysłaniu żądania. Po dziesięciu sekundach status wyraźnie informuje, że nadal trwa oczekiwanie na potwierdzenie. Są to wskaźniki oczekiwania, a nie szacunki postępu. Czytniki ekranu otrzymują status operacji bez odczytywania aktualizacji co sekundę; preferencje ograniczonego ruchu są respektowane.

Z tego mechanizmu informacji zwrotnej korzystają: nawiązywanie i zamykanie połączeń SSH, otwieranie i zapisywanie plików, kontrolki transferu, zmiany kont i ról, importowanie stosów, odczyty, plany i zmiany topologii, zapisywanie definicji automatyzacji, czyszczenie wydań oraz ręczne odświeżanie węzłów. Błędy pozostają w oknie dialogowym lub obszarze roboczym, w którym zlecono operację. Mutacje nie są automatycznie ponawiane. Przekroczenie limitu czasu żądania nie może być przedstawiane jako dowód, że zdalna operacja nie powiodła się lub została anulowana.

Podczas odświeżania w tle bieżący autoryzowany widok może zachować ostatni pomyślny odczyt. Jawne odświeżenie prezentuje własny stan oczekiwania. Transfery zachowują postęp bajtów i plików przekazywany przez demona; przesyłanie oczekujące na publikację nie oznacza zakończenia operacji wyłącznie dlatego, że wszystkie bajty zostały już przesłane.

Kontrakt projektowy dla każdej nowej akcji jest taki sam: natychmiastowe potwierdzenie przyjęcia, rzetelny stan oczekiwania, potwierdzony wynik lub błąd umożliwiający podjęcie działania oraz szczegóły na żądanie. Podstawową informację zwrotną należy umieszczać przy kontrolce inicjującej; należy unikać duplikowania banerów i okien dialogowych. Nieznany stan ukończenia jest odrębnym stanem — nigdy sukcesem ani zmyśloną wartością procentową. Fokus klawiatury i dostępne komunikaty o stanie stanowią integralną część akcji, a nie dodatkowy tryb interakcji.

CLI oraz agenci muszą otrzymywać te same kategorie wyników i identyfikatory diagnostyczne co Console. W HTTP RPC stabilne numeryczne kody błędów rozróżniają odmowę dostępu (403), utratę tożsamości (401), konflikty (409) oraz niedostępność organu autoryzującego (503). Ani wskaźnik ładowania, ani komunikat błędu w języku angielskim nie stanowi kontraktu automatyzacji.

### Odczyt rozwiniętego zdarzenia dziennika {#reading-an-expanded-log-event}

Rozwinięte zdarzenie kontynuuje wybrany wiersz na jednej powierzchni, z wąskim akcentem poziomu ważności i wyrównanym kontekstem oddzielonym cienkimi separatorami. Komunikaty wielowierszowe zachowują podziały wierszy, a długie tokeny zawijają się w obrębie okna. W wąskich oknach komunikat przenosi się poniżej znacznika czasu, aplikacji i poziomu, a pola metadanych układają się pionowo.

Naciśnięcie **Enter** lub **Space** na wierszu rozwija go. **Escape** zwija zdarzenie i przywraca fokus na element rozwijający. Pola aplikacji, czasy zdarzenia i przechwycenia, strumień źródłowy, ślad oraz etykiety pozostają czytelne bez otwierania karty JSON. Opcja **Raw event** udostępnia pełny oryginalny rekord, w tym sekwencję przechwycenia i metadane odbioru. **Copy JSON** kopiuje ten rekord, a w razie błędu schowka udostępnia tekst do ręcznego zaznaczenia.

### Tabele, filtry i nakładki {#tables-filters-and-overlays}

Współdzielone komponenty Prism `Table` i `AdminDataTable` zamykają przewijanie poziome wewnątrz `TableViewport`. Ustawienie fokusa na nazwanym obszarze tabeli umożliwia przewijanie klawiaturą; wiersze z `onRowClick` akceptują również klawisze Enter i Space bez przechwytywania zagnieżdżonych odnośników lub przycisków. Paginacja pozostaje poza przewijanymi wierszami i dostosowuje swój układ, gdy kontener jest wąski. `maxHeight` ogranicza wiersze, a nie paginację. Console zapewnia szerokim tabelom operacyjnym minimalną czytelną szerokość zamiast ściskania ich kolumn w oknie.

Audyt to dostępna wyłącznie dla administratorów historia działań płaszczyzny sterowania obejmująca wszystkie projekty; selektor obszaru roboczego nie zawęża jej zakresu. Filtry zasobu, akcji i aktora są jawne. Każdy wiersz wyświetla zwięzły znacznik czasu, akcję, wynik i aktora. Rozwinięcie kliknięciem albo klawiszem Enter lub Space pozwala odczytać dokładny czas, zasób, pochodzenie oraz ustrukturyzowane szczegóły za pomocą tego samego mechanizmu renderowania pól co w dziennikach aplikacji. Klawisz Escape zwija szczegóły. Długie identyfikatory zawijają się w obrębie wiersza.

Odznaki aktorów zachowują rozróżnienie między **Local client** (`omnitron-local`, CLI lub MCP dopuszczone przez prywatne gniazdo Unix), **System** (własna akcja demona), **Service** (inny podmiot płaszczyzny sterowania) oraz **User** (konto w Console). Pełna zapisana tożsamość pozostaje dostępna w szczegółach; odznaka nie wymyśla nazwy użytkownika ani nie łączy odrębnych podmiotów.

**Load older** zamraża widoczną stronę i podąża za identyfikatorem ostatniego wpisu. Serwer porządkuje remisy znaczników czasu według ID i porównuje znaczniki czasu bezpośrednio w PostgreSQL, dzięki czemu mniejsza precyzja znaczników czasu w JavaScript nie powoduje pomijania rekordów. **Resume** lub **Refresh** przywraca najnowszą stronę. Usunięty kursor wymaga odświeżenia; niedostępna historia nie jest prezentowana jako pusta, poprawna ścieżka audytu. Ustrukturyzowane szczegóły mają ograniczony rozmiar, a poświadczenia są redagowane zarówno przy zapisie, jak i przy odczycie, włącznie z zagnieżdżonymi tablicami ze starszych rekordów. Historyczne symbole zastępcze `[object]` nie pozwalają odzyskać informacji, które nigdy nie zostały zapisane.

Widok Dostęp wykorzystuje kompaktowe menu akcji konta, zwijany wykaz ról oraz wyszukiwarkę uprawnień z możliwością czyszczenia i jawnym stanem braku dopasowań. Uprawnienia nadal pochodzą z demona; zmiana układu wizualnego nie modyfikuje polityki.

Formularze i menu dziedziczą nadpisania MUI z biblioteki Prism. Okna dialogowe wypełniają małe widoki za pomocą `100dvh`; ich treść przewija się, podczas gdy przyciski akcji pozostają dostępne. Długie etykiety menu zawijają się, pary pól formularzy układają się pionowo w małych oknach, a drugorzędne akcje konta po zamknięciu zwracają fokus klawiatury do elementu wyzwalającego. Aby przejrzeć operację przed wykonaniem, otwórz okno potwierdzenia; samo otwarcie menu lub formularza nie uruchamia operacji.

Wybór obszaru roboczego korzysta z tego samego menu MUI i odstępów Prism co akcje wiersza, kontrolki Select oraz menu kontekstowe. Grupy w menu mają symetryczne odstępy przy separatorach, a samo menu przewija się w obrębie okna jako jeden obszar nawigacji klawiaturą. Klawisze strzałek przełączają między pozycjami, a Home/End przenoszą na początek i koniec listy. **Add project** otwiera istniejący formularz dodawania i jest dostępne wyłącznie z uprawnieniem `OmnitronProject.addProject`; samo otwarcie formularza nie zapisuje żadnego projektu.

Wszystkie testy Console uruchomisz poleceniem `pnpm --dir apps/omnitron/webapp test`. Polecenie to obejmuje zarówno testy w `test/webapp`, jak i testy kolokowane w `webapp/src`, korzystając z tych samych aliasów co zestaw pakietu, w tym z rzeczywistych punktów połączeń węzłów topologii.

Console przekazuje współdzielony motyw `omnitronTheme` z biblioteki Prism do `PrismProvider`. Motyw dostarcza powierzchnie jasnego i ciemnego trybu, geometrię komponentów oraz stany interakcji.

## Obszar roboczy automatyzacji {#automation-workspace}

Administratorzy używają sekcji **Pipelines** do edycji zależności zadań, wyboru celów wykonania oraz przeglądu dokładnej definicji przed rozpoczęciem uruchomienia. Otwórz zapisane uruchomienie, aby zbadać jego kroki i wynik. [Wykonywanie i odzyskiwanie potoków](./automation.md)

Sekcja **Flows** łączy źródła, decyzje i wyjścia. Administrator może przetestować przykładowe zdarzenie i sprawdzić proponowany efekt przed aktywacją grafu w wybranym obszarze roboczym. [Budowanie przepływu zdarzeń](./flows.md)

**Agent Studio** łączy operatora z zespołem za pośrednictwem lokalnych łączników subskrypcyjnych. W obszarze roboczym systemu wywiad może zarekomendować szablon startowy projektu. W obszarze roboczym projektu rozmowa należy do tego projektu i może zostać ograniczona do jednego stosu. Operator przegląda propozycję. Tworzenie plików i wdrażanie podlegają uprawnieniom oraz procesowi przeglądu właściwych usług. [Wypróbuj Agent Studio](./studio.md#try-agent-studio)

## Konfiguracja obserwowania {#watch-configuration}

Ponowne włączenie obserwowania korzysta z ostatniej zaakceptowanej konfiguracji rozruchowej lub przeładowania demona, w tym z konfiguracji wybranej z dodanego projektu. Nie wyszukuje ono na nowo niepowiązanej konfiguracji z katalogu roboczego wywołującego. Obserwatory budowania dla dodanych aplikacji pojawiają się w tym samym statusie obserwowania co klasyczne obserwatory plików.

Odczyty definicji, początkowe budowania i przebudowy w trybie obserwowania rozwiązują etykiety źródeł kompilatora oraz komunikaty diagnostyczne względem punktu wejścia źródeł. Nie zależą one od katalogu roboczego procesu kontrolera. Kod źródłowy pakietów obszaru roboczego jest kompilowany zgodnie z tą samą polityką rozwiązywania ścieżek; zainstalowane pakiety zachowują swoją tożsamość zależności uruchomieniowych.


## Obszar roboczy plików {#file-workspace}

[Pliki](./files.md) udostępniają dwie niezależne lokalizacje węzłów w kartach, edycję tekstu z kontrolą wersji oraz niezawodne kopiowanie między węzłami. Karty Prism i widoki tabel współdzielą powłokę Console; CodeMirror ładuje się dopiero po otwarciu dokumentu. Wąskie okna zachowują oba panele za przełącznikiem A/B. Domyślnym eksportem jest `/`, ograniczonym przez autoryzację administratora oraz konto systemowe demona; konfiguracja węzła może ograniczać katalogi główne, ustawiać je w tryb tylko do odczytu lub wyłączać dostęp. Zaznaczenie jednego katalogu udostępnia jawne tryby pliku archiwum oraz pakowania i odtwarzania, z formatami rozpoznawanymi na wybranych węzłach. Postęp transferu rozróżnia migawki, kodowanie, bajty przesyłane przez sieć, odtwarzanie oraz niepełną publikację; błędy czyszczenia zachowują dedykowaną akcję ponowienia.


## Współdzielone kontrakty API {#shared-api-contracts}

Console i CLI współdzielą kontrakty przesyłowe eksportowane przez `@omnitron-dev/omnitron/dto/services`. Pokrycie kopii zapasowych, zapytania audytu, kondycja węzłów, postęp wdrożenia oraz postęp budowania wydania są deklarowane we wspólnej warstwie DTO; implementacje demona korzystają z tych samych definicji. Istniejące eksporty typów usług pozostają dostępne dla zachowania zgodności. Sprawdzanie typów w Console nie ładuje implementacji demona, bazy danych ani usług, a test regresyjny grafu kompilatora egzekwuje tę granicę.

## Publikowanie aktualizacji Console {#publishing-console-updates}

Z poziomu pobranego kodu źródłowego polecenie `pnpm --filter @omnitron/console build` sprawdza typy i buduje aplikację do katalogu tymczasowego przed publikacją. `omnitron webapp build` korzysta z tej samej ścieżki. Nigdy nie pozwala narzędziu Vite opróżnić katalogu serwowanego przez serwer nginx.

Zasoby z haszem w nazwie są umieszczane przed atomową podmianą nowego pliku HTML, podczas gdy zamontowany katalog pozostaje na swoim miejscu. Istniejące adresy URL nie mogą zmienić swoich bajtów. Mechanizm publikujący zachowuje co najmniej trzy generacje oraz siedmiodniowy okres karencji; czyszczenie usuwa wyłącznie pliki odnotowane w dzienniku publikacji, których bajty pozostały niezmienione. Nigdy nie usuwa niepowiązanych plików. Dziennik oraz wyłączna blokada zapisu znajdują się obok katalogu `dist`, poza katalogiem głównym serwera WWW. Awaryjnie zakończony proces publikacji pozostawia blokadę ze swoim identyfikatorem PID do wglądu; przed jej usunięciem upewnij się, że proces został zatrzymany.

Mechanizm zamrażania środowiska uruchomieniowego odrzuca pakiet zawierający katalog `webapp` bez pliku `webapp/dist/index.html`. Dołącz kompletną, wstępnie zbudowaną aplikację Console przed zamrożeniem; pakiet celowo pozbawiony interfejsu webowego (headless) pomija katalog `webapp` w całości. Nigdy nie modyfikuj zapieczętowanego środowiska uruchomieniowego w celu dodania brakujących zasobów: przygotuj kompletny artefakt, zweryfikuj go, a następnie aktywuj go poprzez przepływ pracy [przekazania backendu](./backend-handoff.md) i uzgodnij stan kontenera Console za pomocą `omnitron webapp start`.

Buforowane są wyłącznie pomyślne odpowiedzi dotyczące zasobów: adresy URL z haszem zawartości są niezmienne, natomiast zasoby bez hasza wymagają ponownej walidacji po godzinie. Odpowiedzi zakończone błędem, w tym brakujące fragmenty kodu (404), używają nagłówka `Cache-Control: no-store`. Zapobiega to sytuacji, w której tymczasowo brakujący plik utrzymuje przeglądarkę na błędnej trasie po przywróceniu działania. Przeglądarki, które zapisały w pamięci podręcznej takie błędy ze starszych wersji, mogą wymagać twardego przeładowania.

Otwarta karta zachowuje załadowaną kompilację. Console porównuje swój identyfikator kompilacji z wersją w pliku `/console-version.json`, korzystając z [monitora aktualizacji Prism](../frontend/prism/components.md#update-notices). Dwa powiadomienia oferują przycisk **Reload** (Odśwież) z różnych powodów.

- **Console update available.** Serwer zgłosił inny identyfikator kompilacji.
- **This page could not load.** Nie udało się pobrać zasobu. Sprawdź połączenie, zanim założysz, że dostępna jest nowa kompilacja.

Błędna trasa pozostawia otwarte edytory i terminale zamontowane. Zapisz wersję roboczą i sprawdź wszystkie oczekujące operacje przed wybraniem **Reload**. Zabezpieczenie przed utratą niezapisanych zmian w edytorze plików działa również przy jawnym przeładowaniu. Console nie odświeża strony automatycznie ani nie powtarza polecenia.

Z katalogu głównego źródeł Omni użyj `pnpm exec xec build-console --out-dir` z nową ścieżką docelową, aby sprawdzić, spakować i oznaczyć wersję kandydującą. Aby opublikować z przejrzanej kopii roboczej, uruchom poniższe polecenie. Buduje ono aplikację ponownie i aktualizuje katalog `webapp/dist` tej kopii roboczej.

```bash
pnpm exec xec build-console
```

Zachowaj poprzednią przejrzaną kopię roboczą, blokadę i zasoby na potrzeby przywracania. Aktualizacja samego Console nie restartuje demona, aplikacji ani workerów eksperymentów. Aktualizacja kodu backendu pozostaje odrębną [operacją utrzymaniową demona](./daemon.md#updating-a-source-runtime).

Console konfiguruje silnik wykresów używany przez Prism za pomocą rendererów wykresów liniowych/warstwowych i słupkowych, legend, obsługi klawiatury, paska narzędzi, eksportu oraz adnotacji. Pozostali konsumenci Prism zachowują swój domyślny silnik. Podczas wprowadzania kolejnego typu wykresu dodaj odpowiednie importy w pliku `src/charts.ts` w Console. Fragmenty MUI/Emotion zachowują źródłową kolejność inicjalizacji; po zmianie reguł podziału na fragmenty przetestuj zbudowaną aplikację w przeglądarce, nie polegając wyłącznie na pomyślnym kodzie wyjścia bundlera.

Zestaw testów regresyjnych mechanizmu publikacji obejmuje przerwanie podmiany pliku HTML, zasoby w otwartych kartach, konflikty niezmiennych adresów URL oraz ograniczoną retencję. Uruchom go poleceniem `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Pokrycie historyczne w diagnostyce węzłów {#historical-coverage-in-node-diagnostics}

Odczyt replikacji oddziela sprawną bieżącą kolejkę od pokrycia z okresu przed wprowadzeniem trwałych potwierdzeń odbioru. Rozwiń sekcję **History before receipts · coverage and gaps** (Historia przed potwierdzeniami · pokrycie i luki), aby zobaczyć każdy zweryfikowany zakres źródłowy, liczbę sprawdzonych i oczekiwanych wierszy, istniejące oraz odtworzone rekordy, czas weryfikacji, zachowaną precyzję i niedostępną wcześniejszą historię. Korzysta to z tego samego materiału dowodowego co `omnitron node check`; zobacz [procedurę odzyskiwania](./cluster.md#history-before-delivery-receipts).

Gdy zweryfikowane odzyskiwanie zamyka znaną lukę, rozwijany panel pokazuje jego wyjaśnienie, czas weryfikacji oraz osobne źródło dowodu. Pierwotny audyt pozostaje dostępny; żadne nierozwiązane ostrzeżenie nie zostaje wyczyszczone przez pomyślny odczyt bieżącej kolejki.

### Strumień logów na żywo i pełna historia {#live-log-tail-and-complete-history}

Karta aplikacji uruchamia się z maksymalnie 200 wpisami logów. Przy użyciu kursora podgląd na żywo odpytuje serwer co dwie sekundy w ograniczonym oknie do 50 pasujących zdarzeń na zapytanie i przechowuje w przeglądarce do 2000 wierszy. Zapełnione okno jest wyraźnie oznaczone: nagły skok liczby zdarzeń może przekroczyć zakres wyświetlany w podglądzie na żywo. Aby uzyskać pełne dane zachowane w bazie danych, w tym zdarzenia docierające z opóźnieniem i wcześniejszymi znacznikami czasu źródła, użyj historycznego zakresu czasu oraz paginacji. Wskaźniki przechwytywania/dziennika oraz potwierdzeń zapisu w bazie danych opisują trwałe składowanie niezależnie od tego ograniczonego widoku. Prawidłowy wskaźnik przyjmowania danych nie oznacza, że każdy zapisany wiersz jest obecnie widoczny na ekranie.

### Wydania i bieżące wdrożenia {#releases-and-current-deployments}

Widok **Deployment state** (Stan wdrożenia) na ekranie Releases oraz w szczegółach stosu łączy istniejącą inwentaryzację projektu z historią wdrożeń. Pokazuje rzeczywistą liczbę uruchomionych i skonfigurowanych aplikacji każdego stosu oraz osiągalność węzłów. Ostatnie odnotowane wdrożenie jest opatrzone datą i osobnym odnośnikiem. Liczba przechowywanych artefaktów kontrolera uwzględnia wybrany filtr projektu. Zbudowanie artefaktu nie uruchamia stosu.

**History: test** jest neutralną etykietą historyczną. **Git: no remote branch** opisuje obserwację z systemu kontroli wersji z czasu budowania, a nie lokalne wdrożenie. Procesy, które nie poświadczają swojego bieżącego wydania, wyświetlają **Current release not reported**. Nieudane odczyty i nieosiągalne węzły pozostają nieznane. Odświeżenia inwentaryzacji ponownie wykorzystują wspólny magazyn przestrzeni roboczej; zmiana projektu odrzuca spóźnione odpowiedzi z poprzedniej przestrzeni roboczej.

Zweryfikowane potwierdzenia uruchomienia są wyświetlane oddzielnie od historii wdrożeń, z pokryciem dla poszczególnych węzłów oraz konkretnymi przyczynami brakującego lub sprzecznego materiału dowodowego. **Inspect installed files** (Sprawdź zainstalowane pliki) rozpoczyna jawne porównanie wyłącznie do odczytu z zachowanymi archiwami. Akcja pokazuje postęp i przechowuje wynik ze znacznikiem czasu oddzielnie od tożsamości uruchomienia: zmodyfikowane zainstalowane pliki, niejednoznaczne wydania bazowe oraz nieobsługiwane backendy węzłów nie stają się zweryfikowanym działającym wydaniem. Pasujące punkty wejścia są oznaczane jako kontrole częściowe, a nie pełna weryfikacja integralności instalacji.

Polecenie `omnitron release status <project>` korzysta z tego samego modelu odczytu; dodaj flagę `--inspect-installed`, aby wykonać to samo porównanie na dysku na żądanie. Zobacz [Wydania i weryfikacja](./releases.md#understand-what-is-built-and-what-is-running), aby poznać granice materiału dowodowego, format JSON oraz kody wyjścia.

## Zobacz też {#see-also}

- [CLI](./cli.md) — ta sama powierzchnia operatorska dostępna z terminala
- [Dokumentacja usług](./services-reference.md) — wszystkie wywołania RPC używane przez aplikację webową
- [Architektura](./architecture.md) — miejsce aplikacji webowej w systemie
- [Prism](../frontend/prism/index.md) — dostarcza klienta RPC `@omnitron-dev/prism/netron` używanego przez aplikację webową oraz wybrane komponenty UI (większość interfejsu opiera się na MUI)
- [netron-browser](../frontend/netron/browser.md) — bazowy transport RPC dla przeglądarki, na którym opiera się klient netron z Prism
