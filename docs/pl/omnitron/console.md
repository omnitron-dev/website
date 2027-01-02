---
sidebar_position: 11
id: "pl/omnitron/console"
slug: "/pl/docs/omnitron/console"
title: "Konsola webowa"
description: "Znajdź właściwą aplikację, odczytaj łącznie gotowość i metryki oraz porównaj widok Console ze sprawdzeniem tylko do odczytu w CLI."
locale: "pl"
canonicalId: "omnitron/console"
canonicalSha256: "a8c1f10d2ba67e43"
---

# Konsola webowa {#web-console}

Console pomaga odpowiedzieć na dwa różne pytania. **Czy proces jest online?**
Sprawdź jego instancję i generację. **Czy może obsługiwać ruch?** Zbadaj
testy gotowości aplikacji oraz ich ostatnią obserwację.

W obsługiwanej instalacji uruchom najpierw `omnitron webapp status`. Gdy
Console działa, otwórz adres URL z tego raportu i zaloguj się. Skrót
`omnitron webapp open` może również uruchomić tymczasową instancję Console,
jeśli jest zatrzymana. Polecenia statusu używaj do sprawdzenia tylko do odczytu.

Ten przewodnik opisuje [Console 0.4.49](https://github.com/omnitron-dev/omni/tree/v0.4.49/apps/omnitron/webapp).
Korzysta z tych samych usług Netron RPC co CLI. Wybrana przestrzeń
robocza i Twoje uprawnienia określają, które dane i akcje są dostępne.

## Odczytywanie ostrzeżenia {#read-a-warning}

Zrzuty ekranu wykorzystują przykładowe dane z wersji zapoznawczej Console.
Porównaj stos, gotowość i metryki. Wybierz obraz, aby otworzyć go w pełnym rozmiarze.

<ConsoleGuide hydrate="visible" locale="pl" />

1. W widoku **Sample → staging → Overview** porównaj sekcje **Process** i **Health**
   dla `search`. Wszystkie siedem aplikacji jest online. Jedna zgłasza ostrzeżenie.
2. Otwórz **search → Overview**. Cztery z pięciu testów przechodzą pomyślnie. Kolejka
   indeksowania zgłasza 42 oczekujące dokumenty, przy czym najstarszy trafił do niej 35 sekund temu.
3. Otwórz **Metrics**. Od uruchomienia procesu trzy żądania zwróciły kod 5xx.
   Kafelek opóźnień obejmuje 60 sekund, a wykresy pokazują pięć minut.
   Na podstawie samej łącznej liczby nie da się określić czasu wystąpienia błędów.
4. Użyj **View logs** w przeglądzie aplikacji, aby sprawdzić przedział czasowy
   wokół ostrzeżenia. Zanim rozważysz restart, sprawdź, czy kolejka
   się opróżnia. Sama liczba nie powie Ci, czy indeksowanie utknęło.

Aby uzyskać drugi widok tego samego stosu, użyj
[kreatora poleceń tylko do odczytu](./cli.md#inspect-one-stack) z projektem
`sample` i stosem `staging`. Jeśli którakolwiek z nazw różni się od bieżącego
celu, najpierw przełącz przestrzeń roboczą.

### Które uruchomienie odczytuję? {#which-launch}

Na karcie lokalnej aplikacji odczytaj **Runtime → Generation** obok uchwytu
kontrolera i identyfikatora procesu. Aplikacja może zachować swoją nazwę po
restarcie. Sprawdź te trzy panele przed wyciągnięciem wniosków.

| Panel | Co obejmuje odczyt | Co zrobić dalej |
| --- | --- | --- |
| **Overview** | Stan procesu i gotowość są rozdzielne. Raport z innej generacji nie może zweryfikować tego uruchomienia. | Najpierw przeczytaj ostrzeżenia i błędy. Jeśli raport wygasł lub odświeżenie się nie powiodło, sprawdź znacznik czasu, zanim oprzesz się na wcześniejszych wynikach. |
| **Logs** | Końcówka logów śledzi uchwyt lokalnej aplikacji. Może obejmować wiele uruchomień. | Porównaj czasy z uruchomieniem. Użyj **Pause**, aby odczytać stabilne okno, oraz **Refresh logs**, aby pobrać dane jednorazowo. |
| **Metrics** | Agregat dotyczy uchwytu lokalnego. Historia CPU i pamięci wymaga osobnego uprawnienia. | Wybierz **History**, a następnie **Data**, aby zobaczyć ostatnią, średnią i szczytową wartość. Kreska oznacza brak bieżącej próbki. Zero oznacza zmierzoną wartość zero. |

**View logs** przenosi fokus na kartę Logs. Dodaj do zakładek adres URL aplikacji
z parametrem `?tab=logs` lub `?tab=metrics`. Wyszukiwany tekst nie trafia do adresu URL.
Zmiana panelu zatrzymuje odczyty w tle z poprzedniego panelu.

## Zakres przestrzeni roboczej i stosu {#workspace-and-stack-scope}

**Omnitron** wyświetla kontroler i jego procesy lokalne. **Projects** otwiera rejestr. Wybierz projekt, aby pracować z jego stosami, aplikacjami i wdrożeniami. Strony takie jak **Logs** i **Topology** są dostępne w obu przestrzeniach roboczych i pokazują odpowiednie zasoby.

Załóżmy na przykład, że projekty `reports` i `billing` oba uruchamiają aplikację o nazwie `api` w stosie `dev`. Z systemowego widoku **Overview** otwórz wiersz `reports/dev/api`. Docelowa ścieżka to `/projects/reports/apps/dev/api`. Nagłówek identyfikuje projekt, a pozycja **Applications** jest aktywna na pasku bocznym. Przy dostępie do zasobów nadrzędny element ścieżki nawigacyjnej otwiera listę aplikacji. Udostępniony link, nowa karta oraz przeładowanie wskazują tę samą aplikację. Przycisk Wstecz w przeglądarce wraca do przestrzeni roboczej, z której nastąpiło przejście.

Wybierz **All stacks**, aby zobaczyć pełne zasoby projektu. Wybierz stos, aby zawęzić listy, na przykład `/projects/reports/apps?stack=dev`. Szczegóły stosu mają własny adres, taki jak `/projects/reports/stacks/dev`. Wydanie należy do swojego projektu budowania i może mieć obserwacje z kilku stosów. Wybranie stosu zawęża te obserwacje i ustawia początkowy cel wdrożenia.

Odznaka przestrzeni roboczej zlicza stosy projektu. Stopka podsumowuje bieżący zakres. Na wąskich ekranach nagłówek wyświetla samą nazwę stosu. Otwórz selektor, aby przeczytać długą nazwę w całości.

## Spójne rozmieszczenie akcji {#consistent-action-placement}

Poziome elementy sterujące na kartach i w wierszach umieszczają usuwanie na początku, z dodatkowym
odstępem przed zwykłymi poleceniami. Stopki kart skupiają zwykłe polecenia
na końcu, a grupy zawijają się na wąskich ekranach. Przyciski zawierające wyłącznie ikony
identyfikują swoją akcję i zasób dla technologii wspomagających.

Menu przepełnienia korzystają ze współdzielonego komponentu `RowActions`: najpierw zwykłe polecenia,
a na końcu, za separatorem, polecenia destrukcyjne. Nawigacja klawiaturą zachowuje tę
kolejność, a klawisz Escape wraca do elementu wyzwalającego. Okna potwierdzenia umieszczają przycisk Anuluj
przed jawnym potwierdzeniem operacji destrukcyjnej. Zmiana kolejności kontrolek nigdy nie usuwa
sprawdzeń ról, ograniczeń własności, stanów wyłączenia ani kroków potwierdzenia.

## Jeden model obsługi klawiatury {#one-keyboard-model}

Console stosuje trzy poziomy fokusu: **Console → region przestrzeni roboczej → kontrolka**.
Widoczny pierścień fokusu oznacza aktywną kontrolkę; zaznaczenie plików jest niezależne od
kursora. Paleta poleceń używa tej samej autoryzowanej nawigacji co pasek boczny.
Polecenia klawiaturowe wywołują istniejące akcje i zachowują sprawdzanie uprawnień,
okna potwierdzenia oraz stany wyłączenia.

| Zakres | Klawisze | Akcja |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Znajdź dostępną stronę lub polecenie |
| Console | Ctrl/Cmd+/ | Otwórz przewodnik po skrótach klawiaturowych |
| Regiony | F6 / Shift+F6 | Przejdź do przodu / wstecz między nawigacją, narzędziami, tabelami i przestrzeniami roboczymi |
| Bieżący widok | `/`, R | Ustaw fokus na dostępnym wyszukiwaniu; odśwież bieżący widok |
| Kontrolki | Tab / Shift+Tab | Przechodź między kontrolkami; strzałki obsługują karty i menu |
| Tabele | Up/Down, Home/End, Page Up/Down | Przeglądaj wiersze; Enter otwiera, Spacja zaznacza, Escape wraca do widoku tabeli |
| Lista plików | Tab / Shift+Tab | Wejdź do panelu na jego liście plików; przełączaj A/B, również na wąskich ekranach |
| Pliki | Escape | Przełączaj między listą plików a jej kontrolkami |
| Lista plików | Shift+Up/Down, Space, Ctrl/Cmd+A | Rozszerz zaznaczenie, przełącz plik, zaznacz załadowane wpisy |
| Pliki | Enter, Left/Right, Alt+Left/Right | Otwórz, katalog nadrzędny/wybrany, historia katalogów |
| Pliki | Ctrl/Cmd+L | Edytuj bieżącą ścieżkę |
| Pliki | F2, F4, F5, Delete | Zmień nazwę, otwórz/edytuj, skopiuj do drugiego panelu, przenieś do kosza |
| Logi | Home | Przejdź do najnowszych wyświetlanych logów |
| Topologia | 0, 1 | Dopasuj graf, przywróć czytelną skalę |

Wejście do panelu plików za pomocą klawisza Tab z paska bocznego, klawisza F6 lub fokusu programowego kieruje
na jego listę plików, tak samo jak wybranie wiersza wskaźnikiem. Kolejne naciśnięcie Tab przełącza między panelami A i B.
Escape przechodzi do narzędzi panelu, gdzie działa zwykła nawigacja klawiszem Tab; ponowny Escape
wraca na listę. Kliknięcie pola tekstowego lub selektora celowo zachowuje jego
natywne zachowanie. Klawisz F6 przełącza między regionami przestrzeni roboczej z pominięciem zagnieżdżonych ścieżek nawigacyjnych.
Wychodzi również z pola wprowadzania SSH; w oknie dialogowym edytora przełącza między kartami, narzędziami
i dokumentem tego okna, nigdy między kontrolkami w tle. Pozostałe skróty oraz wprowadzanie tekstu pozostają w obrębie tej powierzchni;
Console nie przechwytuje wpisywanych poleceń, tekstu w trakcie kompozycji ani obsłużonych zdarzeń klawiatury.
Okna dialogowe wstrzymują polecenia w tle. Zachowana, ukryta przestrzeń robocza Pliki lub SSH
nie może wykonywać skrótów przypisanych do innej strony.

Paleta poleceń używa komponentu Prism `CommandPalette`; wspólne zachowanie tabel i wyszukiwania
pochodzi z komponentów Prism `TableViewport` oraz `SearchInput`. Nowe sekcje Console powinny korzystać z
tych prymitywów oraz atrybutu `data-keyboard-region` dla istotnych regionów. Istniejące
przyciski wyszukiwania/odświeżania mogą udostępniać `data-console-command`; wyspecjalizowane przestrzenie robocze
zgłaszają akcje kontekstowe za pomocą `useConsoleActions`, aktywne tylko wtedy, gdy są widoczne.
Unikaj dodawania kolejnego globalnego nasłuchiwania zdarzeń keydown. Współdziel funkcję zwrotną każdego polecenia
z jego kontrolką obsługiwaną wskaźnikiem i ponownie weryfikuj uprawnienia na granicy RPC.

## Dowody zależności w topologii {#dependency-evidence-in-topology}

Topologia łączy zmierzony stan procesów i kontenerów ze skonfigurowanymi relacjami.
`OmnitronProject.getTopology` wykorzystuje te same definicje aplikacji, mechanizm rozwiązywania
infrastruktury, kolejność pierwszeństwa zmiennych środowiskowych oraz odwołania do sejfu stosu co kreator uruchomienia.
Diagnostyka tylko do odczytu korzysta z przechwyconych metadanych rozruchowych i plików konfiguracyjnych;
nigdy nie importuje skryptów rozruchowych aplikacji ani nie kompiluje ich kodu źródłowego. Metadane
są zachowywane podczas przekazywania między backendami. Gdy brak przechwyconej deklaracji,
zależności plikowe i środowiskowe są nadal wyświetlane, a pokrycie jest oznaczane jako niepełne.
Mechanizm wyodrębnia punkty końcowe baz danych, Redis, S3 i zadeklarowanych usług oraz `dependsOn`.
Nie jest wymagana osobna konfiguracja grafu. Usługi współdzielone otrzymują połączenia od
każdego konsumenta; zewnętrzne punkty końcowe są osobnymi węzłami o statusie **configured / unknown**
do czasu uzyskania niezależnych dowodów z czasu wykonania.
Lokalny punkt końcowy loopback może zostać dopasowany do współdzielonego kontenera w innym projekcie na tym
samym demonie, gdy jego usługa i opublikowany port jednoznacznie wskazują dokładnie jednego dostawcę.
Zdalne adresy loopback pozostają na swoim fizycznym węźle; niejednoznaczne dopasowania pozostają
skonfigurowanymi punktami końcowymi. Widok systemowy ogranicza ostrzeżenia o pokryciu specyficzne dla aplikacji do
wyświetlanych aplikacji, podczas gdy widoki projektów zachowują pokrycie swoich stosów.

Wybierz węzeł i otwórz **Connections**, aby przejrzeć dostawców, konsumentów oraz
klucze konfiguracji ustanawiające każdą relację. Strzałki wskazują od konsumenta do
dostawcy; powiązania własnościowe są oznaczone jako **Provisioned for**. Przerywane połączenia zależności opisują
konfigurację, a nie zmierzony ruch. Dane uwierzytelniające w adresie, ścieżki URL, parametry zapytania, skróty
oraz poświadczenia nigdy nie trafiają do tej odpowiedzi topologii. Brakujące definicje lub
niedostępne wsparcie backendu powodują wyświetlenie komunikatu o niepełnych danych zamiast
pozornie kompletnego pustego grafu.

Systemowa przestrzeń robocza łączy aplikacje i kontenery tego demona ze zdalnymi
obserwacjami stosów w obrębie projektów; przestrzeń robocza projektu zawęża ten wykaz zasobów. To nie jest śledzenie pakietów: arbitralne
połączenia tworzone wyłącznie w kodzie aplikacji nie są wywnioskowywane, a bieżąca
konfiguracja może różnić się od tej w procesie, który nie został jeszcze zrestartowany. Zielony
kontener potwierdza zgłoszony stan zdrowia, a nie połączenie każdego konsumenta z nim.

CLI zwraca te same dowody:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Pasma konsumentów i dostawców zostawiają miejsce na połączenia i na wąskich ekranach układają się w jedną kolumnę.
Wybranie węzła wyróżnia jego połączenia; inspektor udostępnia również
reprezentację tekstową. Płaszczyzna sterowania pojawia się raz jako systemowa przestrzeń robocza,
a nie jako pusty projekt aplikacyjny. Tożsamość pakietu odróżnia ją od aplikacji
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
  - `pages/` — leniwie ładowane sekcje Console
  - `components/` — współdzielone bloki UI
  - `hooks/` — własne hooki Reacta
  - `netron/` — klient Netron oraz typowane powiązania usług demona
  - `auth/` — sesja, efektywne uprawnienia i dostęp do stron
  - `stores/` — magazyny stanu zustand
  - `assets/` — ikony
  - `utils/`
  - `stubs/` — zaślepki fs/path dla wbudowanych modułów Node wciąganych przez Prism
:::

## Mapa tras {#route-map}

Pasek boczny i paleta poleceń korzystają z tych samych miejsc docelowych, uprawnień oraz pięciu grup zadań (**Obszar roboczy**, **Wdrażanie**, **Obserwowalność**, **Infrastruktura** i **Administracja**). Nagłówek udostępnia podpisany przycisk **Polecenia** (`Ctrl/Cmd+K`) oraz menu **Konto** wyświetlające nazwę użytkownika i rolę, jawny wybór motywu (**Jasny**, **Ciemny**, **Użyj motywu systemowego**), **Skróty klawiszowe** i **Wyloguj**. Demon sprawdza każdy odczyt lub akcję w momencie wywołania przez Console. Po zalogowaniu otwórz zasób według jego obszaru roboczego i nazwy publicznej. Nieprawidłowe lub nieautoryzowane adresy wyświetlają komunikat o niedostępności z bezpośrednim linkiem do pierwszej dostępnej strony startowej bez ponawiania odrzuconych zapytań; zapisane zakładki przed nawigacją weryfikują uprawnienia oraz istnienie stosów.

| Lokalizacja | Sekcje | Przykładowe adresy URL |
| --- | --- | --- |
| System | Projekty, Węzły, Kopie zapasowe, Przestrzeń SSH, Pliki, Ślady, Alerty, Dostęp, Audyt, System, Ustawienia i Odzyskiwanie właściciela | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projekt | Aplikacje i Stosy | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Oba | Przegląd, Agent Studio, Przepływy, Wydania, Wdrożenia, Potoki, Logi, Metryki, Topologia, Kontenery i Kreator paneli | `/` i `/projects/reports`, `/flows` i `/projects/reports/flows`, `/metrics` i `/projects/reports/metrics?stack=dev` |

Lokalna aplikacja projektu otwiera się w sekcji **Aplikacje** tego projektu. Zdalne wdrożenie otwiera stos, który je zgłasza. Samodzielny proces należy do kontrolera i można go zbadać z poziomu systemowego widoku **Przegląd**. Uprawnienia konta do inspekcji procesu oraz do jego uruchamiania lub zatrzymywania są sprawdzane osobno.

## Strona po stronie {#page-by-page}

### Przegląd {#dashboard}

Wybierz projekt i stos, aby zobaczyć jego aplikacje, w tym te zaobserwowane na zdalnym węźle. W systemowym obszarze roboczym inwentarz obejmuje procesy tego demona, pogrupowane według przypisanych projektów w zwijanych wierszach **Według projektu** (pokazujących liczbę problemów i łączną liczbę działających aplikacji w projekcie, z osobną grupą **Nieprzypisane procesy**) oraz przełącznik **Lista** umożliwiający porównanie każdej aplikacji obok siebie pod kątem zużycia zasobów. Powrót ze strony szczegółów aplikacji przywraca obszar roboczy, wiersz, wyszukiwanie/filtry, tryb widoku oraz zwinięte grupy.
Podsumowanie zlicza działające aplikacje i uruchomione stosy oraz sumuje zgłoszone zużycie CPU i pamięci rezydentnej dla bieżącego wyboru.

Czytaj pola **Proces** i **Kondycja** łącznie. Aplikacja może działać, podczas gdy jej sonda kondycji zawodzi. **Kondycja nieznana** oznacza, że kontroler nie ma żadnych obserwacji. Potwierdzone awarie oraz aplikacje o obniżonej sprawności pojawiają się jako pierwsze. Użyj pola wyszukiwania aplikacji (**Filtruj aplikacje**, klawisz Escape czyści zawartość przy zachowaniu fokusu) razem z opcją **Wymaga uwagi**, aby zawęzić tabelę. Zatrzymane aplikacje ukrywają zastępcze zerowe wartości CPU, pamięci, czasu działania i liczby restartów; sekcja **Rozkład zasobów** obejmuje wyłącznie działające aplikacje. Jeśli adres URL wskazuje stos, który już nie istnieje w projekcie, widok Przegląd wyświetla ostrzeżenie z przyciskiem **Wyświetl wszystkie stosy**. Z systemowego obszaru roboczego dostępny jest również bezpośredni link do widoku **Metryki**. Przy odpowiednich uprawnieniach nazwa lokalna otwiera daną aplikację, a nazwa zdalna otwiera stos, który ją zgłosił.

Rozwiń sekcję **Rozkład zasobów**, aby porównać sześć największych odczytów CPU lub pamięci w bieżącym wyborze. Od wersji Console 0.4.13 tytuł i strzałka współdzielą jeden przełącznik. Użytkownicy klawiatury mogą przenieść na niego fokus klawiszem Tab i przełączać go klawiszem Enter lub Spacja. Skala dopasowuje się do największego odczytu. Zużycie CPU może przekraczać 100%, gdy używanych jest wiele rdzeni. Nieudane odświeżenie wskazuje źródło i zachowuje ostatnie dostępne odczyty. Przed pierwszym udanym odczytem inwentarza Console wyświetla błąd i udostępnia przycisk **Ponów**. Okresowe odpytywanie wstrzymuje się, gdy karta jest ukryta.

### Lista i szczegóły aplikacji {#apps-list--detail}

Otwórz sekcję **Aplikacje** w projekcie. Każdy wiersz identyfikuje jedno wdrożenie oraz jego stos, stan procesu, zaobserwowaną kondycję, instancje, PID, czas działania, CPU i pamięć. Wyszukuj według nazwy aplikacji lub stosu albo filtruj według stanu procesu. Wyczyszczenie tych filtrów przywraca inwentarz w ramach wybranego stosu.

Dla lokalnej aplikacji zakładka **Przegląd** pokazuje pomiary jej procesu, zadeklarowane pule procesów, stan budowania w trybie watch (**Watch wyłączony**, **Watch niepotwierdzony**, próbę budowania względem zaakceptowanej generacji oraz **Ostatnia nieudana aktualizacja widziana tutaj** po odzyskaniu) i testy kondycji. Zakładka **Logi** wyświetla wpisy logów i filtry poziomów, otwierając się bezpośrednio dla wybranego środowiska uruchomieniowego i zachowując poprzednie filtry listy po powrocie. Zakładka **Metryki** ładuje swoją historię po otwarciu. Operatorzy z odpowiednimi uprawnieniami mogą uruchomić zatrzymaną aplikację, zrestartować lub zatrzymać działającą albo odświeżyć obserwacje. Wspólna w obrębie karty blokada oczekujących poleceń obejmuje widoki **Aplikacje**, szczegóły aplikacji oraz **Topologia** (utrzymując blokadę operacji w toku dla danego uchwytu, aby jednoczesne kliknięcia na jeden proces nie duplikowały poleceń, oraz wymagając nowej generacji uruchomienia — nie samej zmiany PID — do potwierdzenia akcji **Restart**); błędy pozostają przypisane do danego projektu, stosu i uchwytu. Jeśli upłynie limit czasu polecenia lub zostanie utracone potwierdzenie RPC, Console zaleca sprawdzenie procesu przed ponowną próbą i odświeża inwentarz zamiast zgłaszać awarię jako pewnik. Zdalne akcje cyklu życia należą do docelowego stosu.

### Stosy {#stacks}

Widok **Stosy** wyświetla karty dla bieżącego zakresu, w tym status środowiska uruchomieniowego, liczbę działających i skonfigurowanych aplikacji oraz liczbę węzłów.

Otwórz stos, aby zbadać jego środowisko uruchomieniowe. Podsumowanie pokazuje gotowość, pokrycie (w tym `X/Y nodes observed`, gdy inwentarz aplikacji jest częściowy), kondycję replikacji (sygnalizując `Check replication on N node(s)`, gdy węzeł zgłasza poziom ważności lub ostatni błąd nawet przy bieżącej kolejce) oraz wszelkie zaobserwowane awarie lub problemy z zachowaniem stanu (`Not ready`). Zakładka **Środowisko uruchomieniowe** zawiera listę aplikacji i infrastruktury wraz z przełącznikiem **Szczegóły procesu**, który utrzymuje kolumny PID, czasu działania i pojedynczej instancji zwinięte do czasu ich zażądania. Zakładka **Wydania i historia** leniwie ładuje dowody uruchomienia i odnotowane wyniki po otwarciu oraz odpytuje stan wydania tylko wtedy, gdy jest aktywna. Zakładka **Konfiguracja** pokazuje deklarację i politykę infrastruktury. Dla operatora z uprawnieniami do dozwolonych zmian ta zakładka nosi nazwę **Konfiguracja i akcje**. Uruchamianie, wdrażanie i zatrzymywanie korzystają ze standardowych ścieżek przeglądu i autoryzacji.

Stos z potwierdzonym podpisanym zatrzymaniem udostępnia operatorom opcję **Wznów zainstalowane aplikacje**. Strona szczegółów pokazuje potwierdzenie każdego celu, potwierdzone aplikacje oraz przyczynę niepowodzenia. Po częściowym odzyskaniu lub przy starszym potwierdzeniu opcja **Przejrzyj nowe zatrzymanie…** otwiera inwentarz w celu wykonania nowego przeglądu. Zobacz [Wznów zainstalowane aplikacje](./projects.md#resume-installed-applications).

Akcja **Diagnozuj**, dostępna na karcie stosu lub na jego stronie szczegółów, otwiera raport gotowości generowany na żądanie. Jest ona niezależna od uruchomienia: nigdy nie aprowizuje usług, nie uruchamia aplikacji, nie wykonuje poleceń kondycji kontenerów ani nie stosuje migracji. Wskaźnik postępu pojawia się natychmiast; wyniki zawierają czas obserwacji, indywidualne przyczyny oraz kolejne kroki. Opcja **Wymaga uwagi** ukrywa zweryfikowane testy. Nieudane odświeżenie zachowuje poprzedni raport i oznacza go jako nieaktualny.

Raport rozróżnia stany **Zweryfikowano**, **Planowana zmiana**, **Zablokowano** oraz **Niezweryfikowano**. Brakujący kontener PostgreSQL może oznaczać planowane utworzenie; nazwa należąca do innego stosu lub zajęty port jest czynnikiem blokującym. Brakujące obrazy wymagają pobrania; brakujące nazwane wolumeny uruchomią się jako puste. Brakujące montowania typu bind blokują uruchomienie zamiast być traktowane jako użyteczny pusty katalog konfiguracyjny.

Diagnostyka tylko do odczytu korzysta z zapisanych deklaracji startowych (bootstrap) i bieżącej statycznej konfiguracji aplikacji. Brakujące lub zmienione deklaracje pozostają niezweryfikowane. Administratorzy mogą użyć opcji **Odśwież deklaracje…**, która jawnie importuje zaufany kod projektu w izolowanych procesach, a następnie powtórzyć diagnozę. Jest to uprawnienie niezależne od przeglądania raportu.

Pierwsza implementacja sprawdza lokalne wymagania wstępne Dockera. W przypadku stosów zdalnych waliduje konfigurację i rozmieszczenie, ale celowo pozostawia wymagania wstępne hosta docelowego jako niezweryfikowane; nigdy nie używa lokalnego Dockera tej stacji roboczej jako dowodu dla zdalnego węzła. Użyj diagnostyki Węzłów oraz polecenia `omnitron infra inspect project/stack`, aby uzyskać uzupełniające dowody RPC i usług hosta. Poświadczenia baz danych, schemat, migracje oraz pomyślne uruchomienie aplikacji pozostają poza zakresem tego sprawdzenia.

Współczynniki stosów i aplikacji oznaczają odpowiednio **uruchomione / skonfigurowane** oraz **działające / skonfigurowane wdrożenia**. Projekt z jednym uruchomionym stosem zdalnym i jednym zatrzymanym stosem lokalnym wyświetla `1/2 stacks`, a sześć aplikacji zadeklarowanych w obu stosach wyświetla `6/12 apps`. Wybranie wyłącznie stosu lokalnego daje `0/1` i `0/6`. Stopka i panel główny odczytują stosy i aplikacje z tej samej odpowiedzi inwentarza; opóźnione odpowiedzi nie mogą nadpisać liczników innego obszaru roboczego. Nieudane obserwacje zachowują swoje liczniki ze znacznikiem nieaktualności. Menu obszaru roboczego pokazuje łączną liczbę skonfigurowanych stosów dla nieaktywnych projektów zamiast prezentować niezaobserwowany status jako aktualny.

Karta wydania lokalnego stosu oznacza jego trwały wybór jako **Wydanie do następnego uruchomienia**. Otwórz **Wdróż wydanie…**, aby sprawdzić wydanie. **Przygotuj wydanie** weryfikuje jego pliki przed oknem serwisowym. Jeśli deklaracje kandydata są brakujące lub nieaktualne, administrator może wybrać **Zaktualizuj deklaracje…** dla tego wydania i stosu. Okno dialogowe ponownie sprawdza dopuszczenie po przechwyceniu. **Zbadaj stos** otwiera cel, gdy jego bieżące procesy muszą zostać zatrzymane.
Po potwierdzonym zatrzymaniu przycisk **Wdróż** uruchamia wybrany kod. Aby zapobiec duplikowaniu uruchomień lub przypadkowym ponownym próbom w trakcie trwającego startu, okno dialogowe wdrażania wydania łączy synchroniczną referencję wywołania ze znacznikiem `sessionStorage` przypisanym do karty i operatora (`omnitron.submitted.*`) oraz wyświetla licznik czasu na żywo (`role="timer"` z `aria-live="off"`, ogłaszający niepewne etapy poprzez `aria-valuetext`). Gdy uruchomienie zwróci `outcome.state === 'unconfirmed'`, okno dialogowe zapisuje obiekt `DeploymentObservation` powiązany z 64-znakowym szesnastkowym `review.digest`, `nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId` oraz `manifestSha256`, odpytuje status stosu co 5 sekund i oferuje przycisk **Sprawdź status uruchomienia** w celu weryfikacji działającego stosu bez ponownego wysyłania żądania startu. Commity sondy odzyskiwania po zapisie akceptują pełne identyfikatory Git OID zapisane małymi literami (40-znakowe SHA-1 lub 64-znakowe SHA-256), a zarówno **Filtr stosu** w nagłówku, jak i pola odzyskiwania używają wysokości i odstępów skalowanych w jednostkach `rem`, dzięki czemu etykiety nie są ucinane przy rozmiarze tekstu w przeglądarce ustawionym na 200%. Opcja **Użyj drzewa roboczego…** pojawia się na zatrzymanych stosach lokalnych, które dopuszczają uruchamianie ze źródeł. Uruchamia ona stos z przypisanego mu katalogu i zmienia wybór dla przyszłych restartów.

W oknie **Przejrzyj zatrzymanie…** włącz opcję **Zachowaj infrastrukturę**, aby zatrzymać wyłącznie aplikacje. Potwierdzenie zmienia się na **Zatrzymaj aplikacje**, a inwentarz oznacza zachowane zasoby jako **Zachowane kontenery**. Gdy opcja jest wyłączona, **Zatrzymaj stos** usuwa wymienione **Kontenery do usunięcia** po zakończeniu działania aplikacji. Przełączenie trybu odrzuca poprzedni przegląd i pobiera nowy skrót (digest); potwierdzenie pozostaje wyłączone, dopóki zastępczy przegląd się ładuje, jest niekompletny lub nie jest obsługiwany przez kontroler. Użytkownik z rolą przeglądającego może zbadać ten sam inwentarz, ale nie może wykonać żadnego z tych zatrzymań. Zachowane kontenery pozostają widoczne w diagnostyce środowiska uruchomieniowego nawet wtedy, gdy status aplikacji to **Zatrzymany**. Żaden z trybów nie czyści wybranego wydania i oba wyłączają automatyczne wznawianie aplikacji aż do jawnego uruchomienia.

Wybrany identyfikator oznacza intencję uruchomienia. Bieżąca kondycja aplikacji oraz wszelkie dowody wydania pochodzące od właściciela opisują rzeczywiste wykonanie. Sam zapis transferu ani sam wybrany identyfikator nie dowodzą, że każdy działający proces załadował dane wydanie. Zobacz [Przypinanie lokalnego stosu](./releases.md#pin-a-local-stack), aby poznać granice CLI i odzyskiwania danych.

### Logi {#logs}

Globalna przeglądarka obejmuje lokalne i replikowane logi aplikacji. Wybierz konkretny uchwyt aplikacji oraz — opcjonalnie — zdalny węzeł widniejący w rejestrze. Domyślnie wyświetlane są logi demona; wybranie **All Apps** usuwa ten filtr aplikacji.

Ścieżka **Nodes → Diagnostics → Running on this node → Logs** przenosi zarówno aplikację, jak i węzeł z rejestru do widoku `/logs?app=…&node=…`. Działa to także w przypadku aplikacji, których projekt produkcyjny nie jest dodany do rejestru na maszynie lokalnej. Ta sama diagnostyka pokazuje ocenę kondycji każdej aplikacji oraz wyniki poszczególnych kontroli oddzielnie od statusu procesu: działający proces może wciąż mieć nieprawidłowo funkcjonującą kolejkę pocztową.

Diagnostyka raportuje transport RPC, uwierzytelnianie, aktualność sygnałów heartbeat oraz harmonogram ponowień oddzielnie od zaległości replikacji i potwierdzeń. Błędy odczytu zachowują swoją przyczynę, zamiast wyglądać jak pusta kolejka lub niesprawdzony węzeł. Naprawy historyczne pokazują osobne liczniki zweryfikowanych i przywróconych wpisów; nieczytelny dziennik uzgadniania pozostaje ostrzeżeniem. Ta sama interpretacja jest dostępna przez `omnitron node check <id>`; zobacz [diagnostykę operacyjną](./diagnostics.md#rpc-connection-and-replication).

Diagnostyka oddziela kanał replikacji od opcjonalnego przekaźnika telemetrii. Każdy zaktualizowany węzeł udostępnia obserwację tego przekaźnika: kontroler może zgłaszać lokalny agregator bazy danych, natomiast worker jawnie raportuje status **not applicable** i wskazuje na trwałą replikację. Brakujący punkt końcowy w starszym backendzie pozostaje oznaczony jako **unavailable**, podobnie jak błędy uwierzytelniania i łączności. CLI oraz Console interpretują ten sam kontrakt; brak danych nigdy nie zamienia się w zmyślony odczyt o dobrej kondycji lub zerowej utracie zdarzeń.

Tryb na żywo odpytuje `OmnitronLogs.streamLogs`; zakresy czasowe oraz starsze strony korzystają z `queryLogs`. Oba tryby stosują te same filtry węzła, aplikacji, poziomu i etykiet. Stronicowanie historii zamraża obie granice (`from` oraz `to`) i ponownie odczytuje wiersz graniczny na każdej stronie; jeśli historia przesunie się pod kursorem, Console wyświetla monit o odświeżenie zamiast pomijać lub duplikować wpisy. Czyszczenie filtrów zachowuje wybrane parametry URL projektu i stosu. Pola wyszukiwania aplikacji, węzła i treści komunikatu pozostają widoczne. Przycisk **Filters** rozwija etykiety, poziomy, zakresy czasu oraz polecenie CLI do skopiowania; licznik przy nim pokazuje aktywne grupy zaawansowanych filtrów nawet wtedy, gdy panel jest zwinięty. Zwinięcie tego panelu nie resetuje zapytania. Na wąskich ekranach komunikaty zajmują osobną linię i można je rozwinąć klawiszem Enter, spacją lub wskaźnikiem, również w przypadku wpisów bez ustrukturyzowanych metadanych. Kolory tekstu i poziomów ważności podążają za aktywnym jasnym lub ciemnym motywem.
Wyszukiwanie dopasowuje dosłowny tekst komunikatu w zapisanych rekordach. Filtr poziomu dopasowuje dokładnie każdy wybrany poziom zarówno w widoku na żywo, jak i historycznym. Wybierz `unknown`, aby znaleźć komunikaty, których źródło nie podało rozpoznawalnego poziomu ważności. Aby uzyskać ten sam wybór na zdalnym węźle, użyj `omnitron logs <app> --node <node> --level unknown`. Hierarchiczny filtr CLI, taki jak `--level warn`, obejmuje również wyższe poziomy ważności. Rozwiń wiersz, aby sprawdzić węzeł źródłowy, ustrukturyzowane metadane oraz — gdy obecny jest identyfikator `traceId` — przejść bezpośrednio do tego rozproszonego śladu w sekcji **Traces** bez utraty filtrów logów.

Przycisk kopiowania udostępnia polecenie `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` dla wybranego zakresu aplikacji i węzła. Filtry wyszukiwania, poziomu i czasu nie są uwzględniane w tym bazowym poleceniu; opcja `--grep` w CLI przyjmuje wyrażenie regularne. Użyj **Clear filters**, aby wyczyścić aktywne filtry logów bez utraty wybranego obszaru roboczego.

Administratorzy, których rola obejmuje uprawnienia `OmnitronTelemetry.previewReset` oraz `OmnitronTelemetry.resetHistory`, widzą w sekcji **Logs** również przycisk **Reset history**. Potwierdzenie wykorzystuje komponent `ReviewDialog` z biblioteki Prism z ręcznie wpisywaną frazą potwierdzającą (`RESET LOGS` lub `RESET BOTH`) i udostępnia przycisk **Check audit record**, jeśli odpowiedź z potwierdzeniem zostanie utracona, zgodnie z działaniem [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metryki {#metrics}

Widok **Metrics** wykorzystuje wykresy Prism do prezentacji użycia CPU i pamięci rezydentnej w oknach 5-minutowym, 15-minutowym oraz 1-godzinnym. Przedziały agregacji to odpowiednio średnie 10-sekundowe, 30-sekundowe i 1-minutowe. Etykiety czasu używają lokalnej strefy czasowej przeglądarki, a wartości w bajtach korzystają z jednostek binarnych (KiB, MiB, GiB). Wykorzystanie CPU nie jest ograniczane do 100%.

W systemowym obszarze roboczym karty podsumowują procesy kontrolera. W projekcie zliczają aplikacje w wybranych stosach, korzystając z tej samej listy zasobów co widok **Applications**. Dane historyczne zachowują tożsamość metryki, aplikacji oraz węzła raportującego. Aliasy zdalnych stosów są rozwiązywane na podstawie wdrożeń stosów oraz rejestru węzłów; pasująca nazwa aplikacji na innej maszynie nie jest uwzględniana. Domyślnie wyświetlane są sumy dla aplikacji; serie dla procesów potomnych trzeba włączyć ręcznie i nie wolno ich dodawać do sum procesu nadrzędnego.

- Wybierz plakietkę serii wskaźnikiem lub klawiaturą, aby ją ukryć albo pokazać, oraz bezpośrednio porównuj opisane źródła CPU i pamięci (w tym przystępne, kompaktowe odczyty na ekranach mobilnych).
- **Data** otwiera przewijaną z klawiatury tabelę z najnowszą wartością, średnią, wartością szczytową, liczbą próbek i czasem ostatniej próbki. Średnia oraz wartość szczytowa dotyczą zwróconych przedziałów agregacji, a nie surowych ekstremów na poziomie pojedynczych zdarzeń.
- Brakujące przedziały przerywają linię wykresu. Puste okno czasowe i nieudane zapytanie mają odrębne stany; nieudane odświeżenia zachowują poprzedni wykres wraz z widocznym ostrzeżeniem. Diagnostyka pamięci masowej oddziela również celowe ograniczanie archiwizacji przy wysokim zapełnieniu dysku (`sampledOut`, pokazywane w szczegółach statusu bez ostrzeżenia) od strat wynikających z przepełnienia bufora (`droppedSamples`).
- **Live** steruje odpytywaniem co 10 sekund. Ręczne odświeżanie pozostaje dostępne. Zmiana zakresu lub okna czasowego jednorazowo wczytuje wybrany widok, nawet gdy tryb Live jest wstrzymany.
- Zbieranie logów obejmuje jawnie całego demona. Opcjonalny panel **Log store** pokazuje skumulowane liczniki dla wszystkich projektów, niezależnie od wybranego okna czasowego. Skanowanie magazynu uruchamia się wyłącznie wtedy, gdy panel jest rozwinięty — automatycznie co najwyżej raz na minutę.
- Administratorzy z uprawnieniami `OmnitronTelemetry.previewReset` i `OmnitronTelemetry.resetHistory` mogą otworzyć **Reset history** w widoku **Metrics**, aby podejrzeć i przyciąć historię metryk kontrolera (`RESET METRICS` lub `RESET BOTH` w oknie `ReviewDialog`), z opcją **Check audit record** dostępną w przypadku nieznanej odpowiedzi.

Użyj narzędzia [Dashboard Builder](#dashboard-builder) w dowolnym z obu obszarów roboczych, aby komponować panele. **Metrics** i **Dashboard Builder** współdzielą jeden czytnik historii, więc zmiana zakresu czasu nie powoduje ponownego pobierania listy procesów, liczników logów ani stanu magazynu.

### Topologia {#topology}

Akcja **Workspace** otwiera [edytor celów](./topology.md): wersjonowane szkice, walidację rozmieszczenia, panel **Replica capacity** (z przyciskiem **Add replicas to draft**, gdy zadeklarowano `capacity` stosu), dowody połączeń oraz zatwierdzanie po przeglądzie. Zaakceptowane cele są oddzielone od konfiguracji wdrożeń i restartów; edytor nie wykonuje migracji w czasie wykonywania.

Widok `/topology` to diagram wdrożenia zbudowany na podstawie `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` oraz `OmnitronInfra.listContainers`. Przedstawia on maszyny, aplikacje, aprowizowane usługi i bramę wybranego stosu. Krawędzie reprezentują zadeklarowaną własność lub zależności usług, a nie zaobserwowany ruch sieciowy. Niekompletny odczyt jest wyraźnie oznaczony.

Graf otwiera się w czytelnej skali (100%, jeśli mieści się jedna karta), zamiast zmniejszać wszystkie wdrożenia tak, by zmieściły się w oknie. Kompaktowe karty Prism prezentują nazwę, stan i kluczowe odczyty; listy procesów, identyfikatory obrazów oraz pełna konfiguracja pozostają w inspektorze. Grafy zależności wykorzystują pasy konsumenta i dostawcy z wyraźnym korytarzem trasowania; na wąskich ekranach układają się w jedną kolumnę. Grafy pozbawione dowodów zależności używają zwartej siatki. Inspektor **Connections** wyjaśnia dowody stojące za każdym połączeniem.

Pasek narzędzi zapewnia wyszukiwanie węzłów, widoki grafu i listy, powiększenie, blokadę rozmieszczenia, tryb pełnoekranowy oraz odświeżanie. Przycisk **Fit graph** pokazuje wszystkie węzły. Kliknij wartość procentową, aby wrócić do czytelnej skali. Przeciągaj płótno, aby je przesuwać, wykonaj gest uszczypnięcia, aby przybliżyć lub oddalić, albo przytrzymaj Ctrl/Command podczas przewijania. Gdy płótno ma fokus, strzałki przesuwają widok, `+` i `-` zmieniają powiększenie, `0` dopasowuje cały graf, a `1` przywraca czytelną skalę. Minimapa ma margines wokół swojego obszaru widoku i pojawia się wtedy, gdy płótno ma wystarczająco dużo miejsca — również przy otwartym inspektorze.

Przeciągnij kartę, aby zmienić jej położenie. Karta posiadająca fokus przesuwa się za pomocą klawiszy strzałek; przytrzymaj Shift, aby przesunąć ją dalej. Opcja **Lock node positions** zapobiega przypadkowemu przesunięciu. Rozmieszczenie jest zapamiętywane między cyklami odpytywania i przeładowaniami strony w tej przeglądarce dla wybranego projektu i stosu. **Arrange nodes** czyści zapisane pozycje i przywraca układ responsywny. Wyszukanie lub wybranie węzła sprowadza go w obszar widoku w czytelnej skali. Przesunięcie karty zmienia wyłącznie jej pozycję na mapie.

Zadeklarowane powiązania korzystają z odrębnych portów i omijają karty znajdujące się na ich drodze. Współdzielone zależności biegną osobnymi torami. Połączenia między kartami w tej samej kolumnie wykorzystują wolną przestrzeń obok nich. Szerokie płótna ustawiają grupy wdrożeniowe obok siebie, a wąskie ekrany prezentują jedną kolumnę. Wybierz węzeł, aby podświetlić jego bezpośrednie powiązania, lub użyj **Focus links**, aby je wyizolować. Otwórz zakładkę **Connections**, aby przejrzeć zapisane dowody. Jeśli jakaś karta przesłania trasę połączenia, jej relacja nadal pozostaje dostępna na tej liście.

Wybranie węzła otwiera inspektor obok grafu w szerokich oknach oraz panel modalny na wąskich ekranach. Zakładki Prism udostępniają dostępne sekcje: przegląd, połączenia, konfigurację, metryki i logi. Historia użycia CPU i pamięci dla aplikacji lokalnych pochodzi z usługi metryk, a nie z próbek generowanych w momencie otwarcia szuflady. Odczyty aktualizują się wraz z odpytywaniem, a zmiana zakresu czyści poprzedni wybór. Nieznana pojemność hosta nie jest renderowana jako wskaźnik. Lokalne elementy sterujące cyklem życia respektują uprawnienia w Console; zdalnymi aplikacjami nadal zarządza się przez ich stos macierzysty.

### Kontenery {#containers}

Widok `/containers` w obszarze roboczym Omnitron prezentuje zasoby Docker tego kontrolera, włącznie z kontenerami płaszczyzny sterowania oraz kontenerami nieprzypisanymi. W projekcie widok **All stacks** pokazuje lokalne kontenery należące do tego projektu oraz odnośniki do jego zdalnych stosów. Wybór lokalnego stosu ogranicza tabelę do przypisanych mu etykiet własności. Licznik **Local total** zlicza wiersze w tym zakresie.

Wybranie zdalnego lub klastrowego stosu wyświetla infrastrukturę w trybie tylko do odczytu zgrupowaną według węzłów, z tymi samymi obserwacjami co strona szczegółów stosu. Każdy dostępny wiersz pokazuje usługę i kontener wraz ze zgłoszonymi portami, cyklem życia, stanem kondycji oraz konfiguracją. Węzeł może zgłosić pustą listę zasobów. Niedostępny wykaz zasobów pokazuje zakres pokrycia oraz ewentualny zgłoszony powód. Rozwiń **Configured services**, aby przejrzeć deklaracje, których stan działania nie został jeszcze zaobserwowany.

Bezpośrednie wejście wczytuje brakujące lokalizacje stosów za pośrednictwem współdzielonego magazynu projektu. Nieznane lokalizacje pokazują stan ładowania; nieudane odczyty wyjaśniają przyczynę błędu i udostępniają opcję **Retry**. Strona nigdy nie traktuje niedostępnych metadanych stosu jako dowodu, że nie istnieją żadne zdalne stosy. Pasek stanu odpowiada za ciągłe odświeżanie, a współbieżni odbiorcy współdzielą jedno żądanie.

Wykaz prezentuje zaobserwowany status, obraz, kondycję, opublikowane porty i zakres. Status **Not reported** nie potwierdza prawidłowej kondycji, a **Not ready** sprawdza najnowszą natywną sondę kontenera (`probeIssue`) niezależnie od zagregowanego stanu kondycji Dockera. Otwórz **Check space**, aby sprawdzić zapas miejsca wolumenów hosta, limity zapisu MinIO (z zabezpieczeniami przed wygasłymi migawkami, aby nie dało się ponownie użyć nieaktualnych szacunków) oraz aktywne lub wstrzymane rezerwacje wsadowe pamięci masowej. Logi można podejrzeć bezpośrednio z poziomu wiersza. Uruchamianie, zatrzymywanie, usuwanie oraz wczytywanie logów wiążą każdą mutację z dokładnym identyfikatorem Docker sprawdzanego kontenera (`expectedContainerId`), pokazują postęp na właściwym kontenerze, uzgadniają niepotwierdzone odpowiedzi między odświeżeniami i zapobiegają współbieżnym powtórzeniom akcji, dzięki czemu przestarzałe kliknięcie nie zadziała na odtworzonym kontenerze. Po żądaniu zmiany cyklu życia Console odświeża zaobserwowany wykaz przed odblokowaniem kolejnej akcji. Przekroczenie czasu lub rozłączone RPC oznaczają, że potwierdzenie jest niedostępne: operacja mogła się już zakończyć. Console sygnalizuje tę niepewność i nigdy nie ponawia mutacji automatycznie. Jeśli odświeżenie również się nie powiedzie, tabela zachowuje ostatni wykaz wraz z osobnym błędem odczytu; przed ponowieniem sprawdź bieżący stan. Pozostałe niepowodzenia zachowują zgłoszony powód. Akcje cyklu życia nadal podlegają rolom oraz własności. Wskaźnik **Read only** wyjaśnia ograniczenia klastra lub platformy; ustaw na nim fokus, aby poznać przyczynę.

### Wdrożenia {#deployments}

Otwórz **Wdrożenia** w systemowej przestrzeni roboczej, aby zobaczyć transfery oraz odnotowane uruchomienia w ramach projektów. Wybierz projekt lub stos, aby zawęzić tabelę. Odnotowany stos ze znanym właścicielem prowadzi bezpośrednio do stosu tego projektu. Otwórz **Stosy**, aby sprawdzić jego bieżący stan, **Wydania**, aby wybrać kompilację, lub **Audyt**, aby przejrzeć pełną historię zdarzeń.

Domyślna tabela przedstawia najnowsze odnotowane uruchomienie dla każdego stosu, w tym jego źródło, aktora i wydanie, jeśli zostały zapisane. Nie stanowi to dowodu na to, co aktualnie działa. Osobna tabela starszych aplikacji zachowuje wcześniejsze zapisy, w przypadku których żądane etykiety wersji oraz statusy powodzenia nie ustanawiały wdrożenia artefaktu. Jej dawna ścieżka mutacji jest wyłączona zarówno w RPC, jak i w Console; do wdrażania lub powrotu do poprzedniego wydania używaj przepływu opartego na wydaniach i stosach.

Obserwacje transferów podążają za wybranym projektem i stosem, w tym za zaimportowanymi konfiguracjami. Każdy wiersz pokazuje węzeł, aplikację, ostatnią fazę oraz komunikat diagnostyczny. Widok **Szczegóły transferu** udostępnia identyfikator operacji, czas obserwacji oraz ewentualny identyfikator wydania. Nieaktualna lub przerwana obserwacja wskazuje, że ukończenie jest nieznane. Wcześniejsze kontrolery mogą zwracać nieprzypisane obserwacje, które mają osobną rozwijaną listę. Strona pobiera wyłącznie widoki dozwolone dla bieżącego użytkownika. CLI udostępnia te same obserwacje za pomocą polecenia `omnitron stack progress`.

### Alerty {#alerts}

Otwórz **Alerty** w nawigacji globalnej, aby przeglądać alerty ze wszystkich przestrzeni roboczych. Gdy pasek stanu wyświetla liczbę aktywnych alertów, kliknij ją, aby przejść bezpośrednio do sekcji **Aktywne alerty** pod adresem `/alerts#firing`. Działa to również z poziomu przestrzeni roboczej projektu. Odnośnik na pasku stanu wymaga uprawnień do odczytu podsumowania alertów, aktywnych alertów oraz reguł.

Powiadomienia systemowe i dźwiękowe korzystają z uprawnienia do odczytu aktywnych alertów. Pierwszy udany odczyt zapisuje listę alertów, które już są aktywne. Kolejne alerty o poziomie ważności równym lub wyższym od wybranego w **Ustawieniach** mogą powiadamiać Cię z dowolnej strony, w tym z karty w tle. Cofnięcie dostępu lub wylogowanie odrzuca oczekujące odczyty. Nowo autoryzowana sesja rozpoczyna działanie z własną listą aktywnych alertów.

Lista aktywnych alertów wyświetla do 100 najnowszych wywołanych alertów wraz z ich ważnością, komunikatem oraz czasem wyzwolenia. Potwierdzony alert pozostaje na liście do momentu ustąpienia przyczyny. Jeśli alerty wygasną, zanim otworzysz odnośnik, sekcja poinformuje o braku aktywnych alertów. Potwierdzenie alertu oraz edycja jego reguły wymagają odpowiednich uprawnień; aktualizacje i usunięcia reguł przekazują optymistyczny parametr `expectedRevision`, dzięki czemu współbieżne modyfikacje kończą się czystym błędem zamiast cichego nadpisania.

Ujednolicona szuflada **Powiadomienia** (zbudowana w oparciu o komponent `NotificationCenter` z biblioteki Prism) łączy powiadomienia o alertach i przepływach w jednym kanale oraz synchronizuje prywatne potwierdzenia odczytu dla każdego konta między kartami za pośrednictwem `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` i zdarzenia push `daemon.inbox_changed`. Okna dialogowe przeglądu korzystają z komponentu `ReviewDialog` z Prism, dzięki czemu nagłówki i akcje potwierdzające pozostają widoczne podczas przewijania długich zestawień.

### Potoki {#pipelines}

Otwórz **Potoki**, aby edytować definicje, oraz **Uruchomienia**, aby przeanalizować kroki odnotowanego uruchomienia. Wybrana przestrzeń robocza filtruje definicje według ich bieżących celów, a uruchomienia według celów zapisanych w momencie przyjęcia; możesz bezpośrednio przeszukiwać uruchomienia i sprawdzać pierwotną nazwę automatyzacji każdego uruchomienia obok jego zakresu docelowego. Definicja z celami w kilku stosach pojawia się w każdej pasującej przestrzeni roboczej. Starsze potwierdzenie zawierające jedynie projekt widnieje w widoku **Wszystkie stosy** dla tego projektu. Nieudane odczyty na dalszych stronach zachowują bieżącą wartość `page` w `AdminDataTable`, dzięki czemu przycisk **Poprzednia strona** pozostaje dostępny.

Akcja **Anuluj uruchomienie** wyświetla wcześniejsze ostrzeżenie przypominające operatorom, że zdalny proces może nadal działać po anulowaniu i że anulowanie nie cofa zdalnych zmian. Jeśli odpowiedź RPC dotycząca anulowania zaginie lub zakończy się błędem, Console odświeża pierwotny identyfikator uruchomienia oraz potok (nigdy nie ponawiając anulowania automatycznie) i wyświetla zaobserwowany status lub informację o niedostępności wraz z ostrzeżeniem o konieczności sprawdzenia zdalnych zadań na węźle. Zarówno wiersze historii uruchomień (nawet bez dostępu do szczegółów), jak i szczegóły uruchomienia prezentują ostrzeżenie o sprawdzeniu zdalnych zadań dla uruchomień w stanie `cancelling`, `cancelled` oraz `interrupted`. Uruchomienia, w których którykolwiek krok zgłasza `remoteOutcome === 'unconfirmed'`, przechodzą w stan ostrzeżenia, wstrzymują potwierdzenia kompilacji i wdrożenia (wyświetlając **Niepotwierdzone** w aktywności wdrożeń), wykluczają niepotwierdzone kroki kompilacji z ostatniego ukończonego kroku kompilacji oraz oznaczają wyniki kroków (`· Script exited`, `· Remote command exited` lub `· Remote command unconfirmed`). W przypadku przerwanego uruchomienia użyj **Sprawdź zdalne potwierdzenia**, aby zweryfikować cel, lub **Kontynuuj pozostałe kroki**, aby wznowić zweryfikowane prace. Zamknięcie szuflady szczegółów uruchomienia przywraca fokus klawiatury do widoku tabeli historii uruchomień (lub pola wyszukiwania), gdy odpytywanie w tle usunie uruchomienie z aktywnego filtra, a przy włączonym `prefers-reduced-motion: reduce` pomija animację wysuwania.

### Ślady {#traces}

`/traces` to przeglądarka rozproszonych śladów o zakresie systemowym, oparta na metodach `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` i `OmnitronTraces.getServiceMap`. Przejście z identyfikatora `traceId` we wpisie dziennika otwiera i ładuje pasujące ślady bezpośrednio w jednym zapytaniu, zachowując kontekst nawigacji. Lista śladów odpytuje `queryTraces` co 15 sekund (wstrzymując odświeżanie na czas otwarcia okna szczegółów śladu, z możliwością ręcznego odświeżenia przyciskiem na pasku narzędzi lub klawiszem `R`).

Listę ostatnich śladów (do 50 pasujących śladów, stronicowanych po 10 wierszy na stronę przez `AdminDataTable`) można filtrować według pól **Usługa**, **Operacja** i **Min. czas trwania (ms)** lub zresetować wszystkie filtry jednym kliknięciem. Wybranie wiersza śladu otwiera modalne okno **Szczegóły śladu** renderujące **`TraceTimeline`**, które pokazuje usługę, operację, względny pasek osi czasu, czas trwania oraz etykietę statusu `ok` / `error` każdego spana. Powyżej listy sekcja **Mapa usług** jest domyślnie zwinięta pod przełącznikiem; po rozwinięciu uruchamia własne odpytywanie `getServiceMap` co 15 sekund i zestawia w tabeli liczby wywołań ze źródła do celu, średnie opóźnienie oraz odsetek błędów (wyróżniany zawsze, gdy `row.errorRate > 0`).

### Węzły {#nodes}

`/nodes` — wykaz węzłów floty. Dla każdego węzła:
- Status, nazwa hosta, znacznik czasu ostatniej aktywności.
- Pasek dostępności (90 dni segmentów zielonych, żółtych i czerwonych — zasilany przez `getUptimeBar`).
- Czas ostatniego odnotowanego testu kondycji odświeża się wraz ze statusem węzła, niezależnie od wolniejszej agregacji historycznej. Niedostępny odczyt historii zachowuje ostatnie dane i wyświetla ostrzeżenie.
- Test łączności SSH.
- Akcje dla węzła: opróżnij (drain), usuń, edytuj.
- Edycja hosta, portu SSH, użytkownika lub metody uwierzytelniania węzła czyści każdy wprowadzony szkic poświadczeń SSH i blokuje przycisk **Zapisz** do momentu jawnego wybrania klucza z listy lub podania hasła dla nowego miejsca docelowego; wykryte klucze nigdy nie są zaznaczane automatycznie. Zmiana nazwy węzła zachowuje jego zapisane poświadczenia. Zastąpienie zaszyfrowanego klucza wymaga podania nowego hasła (passphrase) albo jawnego zaznaczenia opcji usunięcia zapisanego hasła. Utrata dostępu do wykrywania kluczy czyści wyłącznie pola klucza i hasła.
- Akcja **Diagnozuj** raportuje uczestnictwo w klastrze, niesprawne aplikacje węzła (wygaszając nieaktualne testy gotowości zamiast prezentować dawne pozytywne wyniki jako bieżące) oraz operacje odbiorcy ogłaszane przez ten backend; filtry niesprawnych węzłów zachowują fokus podczas analizy diagnostyki w zawężonym zakresie. Brakujące dane o uczestnictwie ze starszego demona są pokazywane jako nieznane.

W sekcji **Węzły → Zarządzane aktualizacje backendów** administrator wybiera kompilację oraz kolejność serwerów. Akcja **Przygotuj z katalogu kontrolera** dystrybuuje dopasowane zapieczętowane środowisko uruchomieniowe na każdy serwer. Przygotowanie natychmiast zwraca odnośnik i wyświetla postęp kwalifikacji, działający na żywo licznik czasu, etykiety **Bieżące na etapie preflight** oraz `preflightSelectionRevision` w sekcji **Szczegóły właściciela i wycofania**. Przed wybraniem opcji **Zastosuj zweryfikowany plan** sprawdź kandydata, właściciela i cel wycofania dla każdego serwera. Powtórzone lub puste parametry URL `?rollout=` są odrzucane z resetem **Najnowsze wdrożenie**; zabezpieczenie oparte na `sessionStorage` dla danej karty oraz stanie w toku blokuje zduplikowane kliknięcia planowania i zastosowania podczas uzgadniania, odrzuca nieaktualne lub regresywne potwierdzenia (`discardSuperseded`), udostępnia kontrolki **Sprawdź status** i **Śledź żądanie** oraz automatycznie odświeża tabelę węzłów, gdy wdrożenie osiągnie stan końcowy. Obserwatorzy mogą ponownie otworzyć potwierdzenie, aby zobaczyć, co zostało ukończone i w którym miejscu wykonanie się zatrzymało. Zobacz [przekazanie floty](./backend-handoff.md#upgrade-a-fleet-of-managed-backends), aby zapoznać się z przygotowaniem artefaktów, poleceniami CLI oraz odzyskiwaniem.

### Kopie zapasowe {#backups}

Otwórz **Infrastruktura → Kopie zapasowe** (`/backups`, zakres systemowy), aby sprawdzić pokrycie kopiami zapasowymi, zapisy archiwów oraz potwierdzenia operacji bez wykonywania mutacji. Strona wymaga co najmniej jednego z uprawnień: `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` lub `OmnitronBackups.listOperations`. Zarówno **Kopie zapasowe** (`/backups?tab=archives|operations`), jak i **Ustawienia** (`/settings?tab=sessions|security|notifications`) obsługują adresy URL `?tab=` możliwe do zapisania w zakładkach, historię przycisków Wstecz/Dalej w przeglądarce oraz mechanizm zastępczy uwzględniający uprawnienia; **Ustawienia** ładują aktywne sesje na żądanie. Każda karta ładuje się niezależnie po otwarciu, posiada ręczny przycisk **Odśwież** i ukrywa poprzednie wiersze w razie niepowodzenia odczytu:

- **Pokrycie** (`getBackupStatus`): ostrzeżenia o wstrzymaniu przyjmowania lub niepotwierdzonych operacjach, skonfigurowane harmonogramy (następne uruchomienie, wynik ostatniego przebiegu, liczby niepowodzeń, pominięć i wykluczeń), zaplanowane wykluczenia oraz pokrycie dla poszczególnych stosów.
- **Archiwa** (`listBackups`): tabela z możliwością wyszukiwania po źródle pochodzenia, bazie danych, zasobniku (bucket) lub identyfikatorze archiwum wraz z datą UTC i rozmiarem, wyraźnie oznaczająca starsze nieodnotowane źródła pochodzenia oraz zakres treści obiektów.
- **Operacje** (`listOperations`): oczekujące i zweryfikowane potwierdzenia kopii zapasowych/odtwarzania, w tym identyfikatory operacji oraz stany `Reviewed · outcome still unknown`.

Wyświetlane zapisy archiwów i nazwy harmonogramów pochodzą z indeksu kontrolera; nie weryfikują one osiągalności miejsca docelowego ani nie dowodzą gotowości do odtworzenia. Do wykonywania mutacji i odzyskiwania operacyjnego użyj [`omnitron backup`](./cli.md#backups).

### Projekty {#projects}

`/projects` to obejmujący cały system rejestr projektów, odświeżany co 15 sekund, gdy karta jest widoczna, i odzwierciedlany przez przełącznik przestrzeni roboczej w nagłówku. Przeszukuj projekty w rejestrze po nazwie lub ścieżce; każda karta wyświetla nazwę wyświetlaną projektu i identyfikator w rejestrze, liczbę aktywnych stosów względem łącznej liczby stosów w rejestrze (z rozróżnieniem na główne i zaimportowane źródła konfiguracji), bezwzględną ścieżkę katalogu, włączone stosy oraz czas od dodania do rejestru; wybranie karty otwiera przestrzeń roboczą danego projektu. Edycje wpisu w rejestrze chronią przed nieaktualnymi przeglądami w przypadku współbieżnych zmian metadanych projektu.

Dostępne akcje wynikają z uprawnień `OmnitronProject`:

- **Utwórz projekt** (`reviewProjectCreation` i `createProject`) — generuje szkielet zweryfikowanego projektu startowego.
- **Dodaj istniejący projekt** (`addProject`) — dodaje do rejestru istniejący katalog repozytorium zawierający konfigurację Omnitron (po uprzednim podglądzie za pomocą `omnitron init --existing --check`).
- **Importuj stosy** (`importConfiguration`) — dołącza konfiguracje stosów z podkatalogów do wybranego projektu.
- **Ustawienia projektu** (`updateProject`) — aktualizuje ścieżkę repozytorium w rejestrze i wyświetla listę dołączonych konfiguracji stosów.
- **Usuń wpis z rejestru** (`removeProject`) — usuwa projekt z rejestru bez kasowania jakichkolwiek plików ani zachowanych zasobów na dysku, wyświetlając przyczyny blokady (w tym `runningStacks > 0`), gdy usunięcie jest zablokowane.

### System {#system}

Otwórz `/system`, aby zbadać host, na którym działa demon. Pole **Host** wybiera połączonego demona lub węzeł mesh wpisany do rejestru, jeśli Twoja rola zezwala na zdalne odczyty. Wybrany węzeł i karta szczegółów znajdują się w adresie URL. Każdy odczyt wskazuje raportujący host, czas zebrania danych oraz czas trwania. Tryb **Live** odpytuje co pięć sekund, gdy karta jest widoczna. Wstrzymaj go, aby porównać wartości liczbowe, lub użyj **Refresh system snapshot**, aby wykonać pojedynczą obserwację.

W wersji Omnitron 0.4.15 opcja **Inspect storage** otwiera odczyty sprzętowe, gdy wybrany host zgłasza usterkę. Na karcie **Storage** stan sprzętu oraz pojemność systemu plików pozostają widoczne niezależnie od siebie. Możesz sprawdzić, ilu członków lustra jest zsynchronizowanych, nawet jeśli system plików ma dużo wolnego miejsca. Zobacz [Diagnozowanie zdegradowanego lustra](diagnostics.md#host-storage-health).

Kontroler odpytuje wybrany węzeł o jego własną migawkę za pośrednictwem uwierzytelnionej sieci mesh. Obie strony muszą obsługiwać ten odczyt. Jeśli starszy węzeł odrzuci poświadczenie sieci mesh, strona wskazuje nazwę węzła oraz uprawnienie do sprawdzenia. Użytkownik z rolą viewer może wybrać węzeł. Poświadczenie węzła może odpowiadać wyłącznie w imieniu własnego hosta.

Obciążenie CPU, przydzielona pamięć, najbardziej zapełniony punkt montowania oraz przepustowość sieci są prezentowane we wspólnym, zwięzłym podsumowaniu. Karta **Overview** zawiera czas działania hosta i demona, pamięć procesu, raportowaną kompilację oraz rozwijane obciążenie poszczególnych rdzeni. Karta **Storage** szereguje wszystkie zgłoszone punkty montowania według stopnia wykorzystania wraz z liczbą dostępnych bajtów. Karta **Network** wymienia zgłoszone interfejsy zewnętrzne z obiema rodzinami adresów IP oraz prędkością łącza. Na zaktualizowanych węzłach równorzędnych przepływność agreguje aktywne interfejsy zewnętrzne, gdy tylko dostępne są próbki. Starsze węzły raportują swój pierwotny zakres próbkowania sieci.

Częściowa migawka wymienia z nazwy każdy brakujący kolektor oraz przyczynę braku danych. Niedostępny węzeł równorzędny zachowuje swoją ostatnią obserwację wraz z ostrzeżeniem. Przełączenie hosta czyści poprzedni odczyt. Migawka starsza niż 15 sekund jest oznaczana jako nieaktualna. Zdalny zegar wyprzedzający czas lokalny o więcej niż 15 sekund jest raportowany osobno. CLI i agenci mogą pobrać tę samą migawkę poleceniem `omnitron --json system --node <id>`.

### Kreator pulpitów {#dashboard-builder}

Otwórz `/dashboard-builder`, wybierz pulpit, a następnie kliknij **Edit layout**. Opcja **Add panel** pozwala wybrać liczbę aplikacji i sumy zasobów, zachowaną historię zużycia CPU lub pamięci, awarie i restarty, środowisko uruchomieniowe kontrolera albo aktywne alerty. Ustaw tytuł, szerokość oraz opcjonalną dokładną nazwę aplikacji. Panel aplikacji podąża za wybranym projektem i stosem. Panele kontrolera jawnie określają swój zakres.

Użyj opcji panelu, aby go edytować, przesunąć wcześniej lub później (w tym za pomocą bezpośrednich ruchów z klawiatury z ochroną przed konfliktami przy współbieżnej edycji układu) albo go usunąć. Akcje te działają z poziomu klawiatury. Na wąskich ekranach karty układają się w jedną kolumnę. Akcja **Data** na wykresie otwiera dokładne obserwacje stojące za wykresem. Wykresy historyczne korzystają z zachowanych próbek z ich oryginalnymi znacznikami czasu. Brakujące próbki pozostawiają luki. Niedostępne źródło lub brakujące uprawnienie jest sygnalizowane na panelu, którego dotyczy problem. Nieudane żądanie pobrania alertów nie może zostać przedstawione jako liczba zero.

Gdy tryb **Live** jest wstrzymany, wybranie innego źródła danych lub okna historii odczytuje je jednorazowo. Przycisk **Refresh** żąda kolejnej obserwacji.

Menu **Dashboard options → Settings** zmienia nazwę, interwał odświeżania oraz okno historii. **New dashboard** tworzy pustą tablicę. **Duplicate** tworzy niezależny układ. **Export layout** i **Import layout** przenoszą wersjonowany plik JSON między przeglądarkami. Import weryfikuje układ i tworzy osobny pulpit. Zmiany układu są zapisywane w bieżącej przeglądarce. Jeśli pamięć przeglądarki odmówi zapisu, wyeksportuj układ sesji przed jej zamknięciem. Dokument zawiera definicje paneli i filtry. Pomiary oraz uprawnienia pochodzą z docelowej Konsoli.

### Ustawienia {#settings}

`/settings` wykorzystuje cztery karty Prism dla zalogowanego konta oraz lokalnych preferencji alertów w przeglądarce:

- **General** — wyświetla profil bieżącego konta (nazwę użytkownika, nazwę wyświetlaną, rolę, identyfikator użytkownika) obok karty **Backend runtime** (`BackendRuntimeCard`).
- **Security** — samoobsługowa zmiana hasła walidowana po stronie klienta za pomocą `consolePasswordError` przed wywołaniem `OmnitronAuth.changePassword`.
- **Sessions** — wyświetla aktywne sesje z `OmnitronAuth.getActiveSessions`, oznacza bieżącą sesję (`current`), unieważnia pojedyncze sesje inne niż bieżąca przez `OmnitronAuth.signOut` oraz udostępnia przycisk **Revoke All Others**, gdy aktywna jest więcej niż jedna inna sesja.
- **Notifications** — lokalne w przeglądarce (`localStorage`) przełączniki powiadomień na pulpicie (z żądaniem uprawnienia przeglądarki `Notification` przy włączeniu), alertów dźwiękowych oraz minimalnego progu ważności (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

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

Token dostępu jest przechowywany w `sessionStorage` pod kluczem `omnitron_token` (za pośrednictwem `SessionTokenStorage` z pakietu Prism). Wylogowanie czyści go i wywołuje `OmnitronAuth.signOut({ sessionId })`. Metody `signIn`, `validateToken`, `validateSession`, `refreshSession` oraz `signOut` deklarują anonimowy dostęp na warstwie transportowej. Identyfikatory sesji pozostają poświadczeniami na okaziciela (bearer credentials); uwierzytelnione wylogowanie dodatkowo weryfikuje własność sesji.

## RBAC w interfejsie użytkownika {#rbac-in-the-ui}

Aplikacja webowa korzysta z trzech ról ludzkich demona (`viewer`, `operator`, `admin`) za pośrednictwem `OmnitronAccess.describe()`. Odpowiedź jest budowana na podstawie aktywnych dekoratorów RPC oraz reguł autoryzacji. W przeglądarce nie utrzymuje się żadnej niezależnej macierzy ról.

| Obszar | Zachowanie |
| --- | --- |
| Nawigacja i chronione strony | Wyświetlane tylko wtedy, gdy przyznano odpowiadającą metodę odczytu (`/audit` wymaga zarówno `OmnitronAudit.available`, jak i `OmnitronAudit.list`; projektowy widok `/pipelines` wymaga `OmnitronPipelines.listWorkspace`; `/backups` wymaga dowolnego uprawnienia odczytu `OmnitronBackups`) |
| Kontrolki mutacji i okna dialogowe | Ukrywane, gdy brak odpowiadającej zdolności RPC |
| Dostęp | Wyświetla uprawnienia metod bieżącego konta; kontrolki kont administratora wymagają własnych uprawnień |
| Przestrzeń robocza SSH | Tylko dla administratora, ze sprawdzaniem aktywnej sesji i własności przy każdej operacji |
| Ustawienia | Preferencje bieżącego konta/sesji oraz zmiana hasła |

`useAccess()` oraz `Can` korzystają z typowanych uprawnień `service.method`; `AccessBoundary` używa punktu wejścia uwierzytelniania opartego wyłącznie na strażnikach z pakietu Prism. Brak weryfikacji lub jej niepowodzenie nie przyznaje żadnych uprawnień. Demon niezależnie egzekwuje każde żądanie. Zobacz [Dostęp do Konsoli](./access.md), aby poznać ograniczenia i punkty rozszerzeń.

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

Kanały są walidowane względem `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'` itd. — nieznane nazwy zwracają `400 Bad Request`), a `unsubscribe()` nie przyjmuje argumentów, ponieważ zwalnia subskrypcję wywołującego węzła równorzędnego. Konsola używa dwóch warstw transportu dla jednego API Netron. Typowane wywołania, takie jak `OmnitronLogs.queryLogs` i `OmnitronNodes.getKernelRollout`, korzystają z transportu HTTP pod ścieżką `/netron/` (odróżniając niejednoznaczne zerwania transportu od potwierdzonych błędów za pomocą `isLostRpcAcknowledgement` z `@omnitron-dev/omnitron/dto/services`). Zdarzenia wypychane (push) korzystają z transportu WebSocket pod ścieżką `/ws`. Przeglądarka uwierzytelnia swój węzeł równorzędny Netron i subskrybuje zdarzenia przez `OmnitronEvents`.

Aplikacja webowa subskrybuje przez pojedynczego klienta `DaemonWsClient` (`src/netron/ws-client.ts`), który zasila współdzielony magazyn danych w czasie rzeczywistym. Pasek stanu utrzymuje subskrypcję przez cały czas działania uwierzytelnionej Konsoli, w tym przy bezpośrednim wejściu w Dostęp, Pliki lub Terminal. Subskrypcje stron współdzielą to samo połączenie; opuszczenie strony nie rozłącza paska stanu.

**Live** oznacza, że zarówno uwierzytelnienie, jak i subskrypcja zdarzeń zakończyły się powodzeniem. **Polling** oznacza, że mechanizm push jest niedostępny, a aktualizacje dostarcza ograniczone odpytywanie. Zwolnienie ostatniego konsumenta natychmiast resetuje stan połączenia; uprzednio połączona strona nie może pozostawić po sobie nieaktualnego wskaźnika Live. Wylogowanie oraz unieważnione sesje zamykają swoje subskrypcje. Zasady te obowiązują każdą autoryzowaną rolę.

## Tryby budowania i uruchamiania {#build--run-modes}

### Tryb deweloperski {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klient RPC używa względnego `baseUrl`, więc serwer deweloperski Vite
przekierowuje dla niego ruch do demona (zob. `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP demona) oraz `/ws` → transport WebSocket
Netron demona na `:9802`. Demon musi być już uruchomiony (`omnitron up`).

Serwer deweloperski celowo działa na porcie `9810`, poza zakresem `9800`–`9803`.
Wcześniej próbował zająć port `9802` — port WebSocket demona — przez co
nie mógł się uruchomić, gdy działał demon, z którym ma się komunikować,
a jego własne proxy `/ws` wskazywało na samego siebie. Zaloguj się tym samym kontem, którego używasz w
kompilacji produkcyjnej — migracja `001_initial_schema` przy pierwszym starcie demona tworzy pojedynczego
użytkownika `admin` z hasłem `admin`, a hasło to należy zmienić w Settings → Security przed wystawieniem usługi na zewnątrz. Dopóki te domyślne dane są używane, Console uruchamia się w trybie awaryjnym wyłącznie na interfejsie loopback. Proces główny odmawia publicznej rejestracji TCP/HTTP/WebSocket, dopóki weryfikacja poświadczeń nie potwierdzi, że domyślne hasło nie jest już akceptowane; niedostępność tej weryfikacji również blokuje publikację.

### Kompilacja produkcyjna {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Skompilowana paczka trafia do katalogu `webapp/dist/`. **Nie** jest ona serwowana
bezpośrednio przez demona — `omnitron webapp start` uruchamia kontener
`omnitron-nginx`, który montuje `dist/`, serwuje go na porcie
`:9800` i działa jako reverse proxy dla `/netron/*` do nasłuchu HTTP
demona (`:9801`) oraz dla `/ws` do jego transportu WebSocket (`:9802`).

Działający kontener nginx może odczytywać ten katalog bezpośrednio. Aby przeprowadzić walidację,
gdy Console obsługuje ruch, użyj [izolowanej kompilacji](#publishing-console-updates)
z katalogu głównego repozytorium Omni. Katalog wyjściowy musi być nowy.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Gdy zmiana dodaje usługi RPC, aktywuj backend i frontend razem.
Usługi `OmnitronAccess` i `OmnitronTerminal` są rejestrowane podczas uruchamiania instancji głównej;
samo skopiowanie zasobów przeglądarkowych ich nie aktywuje. Zaplanuj restart demona z uwzględnieniem
nadzorowanych obciążeń, zweryfikuj nowe usługi przez CLI, a następnie przełącz
serwowane zasoby. Zachowaj poprzedni frontend na potrzeby wycofania zmian.

Przed restartem zanotuj status każdej aplikacji oraz stan jej procesów potomnych,
a nie tylko łączną liczbę instancji online. Sprawdź, czy natywne pliki wykonywalne nadal istnieją,
czy zainstalowany graf zależności wskazuje docelową instancję Titan oraz
czy niezmienne testy środowiska uruchomieniowego przechodzą pomyślnie. Długo działające procesy mogą pozostawać zdrowe
nawet wtedy, gdy ich zależności na dysku staną się niekompatybilne z nowym uruchomieniem.

Zachowaj poprzedni backend, frontend, konfigurację, spójną migawkę bazy danych,
pliki lockfile oraz rzeczywiste artefakty zależności. Sama rewizja źródeł lub
manifest sum kontrolnych nie wystarczą do odtworzenia niezarchiwizowanego środowiska uruchomieniowego powiązanego dewelopersko.
Nie zastępuj starego hasza integralności eksperymentu, aby dopuścić nowe zależności;
utwórz odrębną kontynuację i zachowaj jej wcześniejsze wyniki.

Po aktywacji zweryfikuj efektywne uprawnienia za pomocą `omnitron access show`,
porównaj każdy działający wcześniej proces ze stanem bazowym i sprawdź kondycję aplikacji
oprócz samego statusu procesu. Przetestuj widoki administratora, operatora i obserwatora,
unieważnianie sesji oraz niezależnie zweryfikowane połączenie SSH. Upewnij się, że
zmiany zaufania oraz zdarzenia cyklu życia terminala pojawiają się w dzienniku Audit. Po weryfikacji usuń tymczasowe
konta testowe i zamknij testowe powłoki.

### Otwieranie aplikacji webowej {#open-the-webapp}

| Polecenie | Efekt |
| --------- | ----- |
| `omnitron webapp build` | Kompiluje paczkę (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Uruchamia kontener `omnitron-nginx` serwujący pliki statyczne i bramkę (`-f`/`--force` tworzy go na nowo) |
| `omnitron webapp stop` | Zatrzymuje i usuwa kontener nginx |
| `omnitron webapp status` | Informuje, czy kontener konsoli działa / jest zdrowy |
| `omnitron webapp open` | Otwiera działającą aplikację webową w przeglądarce systemowej (najpierw ją uruchamia, jeśli jest zatrzymana) |

Wszystkie polecenia cyklu życia Console obsługują flagę `--json`, zwracając jeden ustrukturyzowany wynik
bez opisowych komunikatów postępu. Niepowodzenie kolejnego kroku po udanym uruchomieniu jest raportowane jako
`outcome: "applied"`, zamiast sugerować, że Console została ponownie zatrzymana.
Użyj `omnitron --json webapp status`, aby sprawdzić zaobserwowany stan kontenera;
zobacz [Wyjście CLI i wyniki cyklu życia](./cli.md#webapp-console-ui).


## Przełącznik projektów {#project-switcher}

Nagłówek wyświetla obszar roboczy wskazany przez bieżący adres URL. Użyj menu obszaru roboczego, aby wrócić do wybranego projektu. Otwarcie odnośnika do innego projektu przenosi Cię do właściciela zasobu, nawet w nowej karcie. Przycisk Wstecz w przeglądarce przywraca poprzedni adres wraz z jego filtrem stosu.

## Puste i niedostępne dane {#empty--error-states}

Zakończona inwentaryzacja z zerową liczbą wpisów wyświetla stan pusty. Błąd początkowego odczytu
wyświetla komunikat błędu oraz akcję ponowienia próby. Gdy odświeżenie zakończy się niepowodzeniem po
wcześniejszym sukcesie, strony zachowujące ostatnią obserwację oznaczają ją jako nieaktualną.
Odmowa dostępu czyści chronione odczyty w danym widoku. Spóźniona odpowiedź
z poprzedniego widoku nie może go ponownie wypełnić. Przed ponowieniem próby sprawdź bieżący obszar roboczy
oraz uprawnienia.

## Charakterystyka wydajnościowa {#performance-characteristics}

- **Dzielenie kodu (code-splitting)** — każda strona jest ładowana z użyciem `React.lazy`.
- **HMR** — Vite + SWC; natychmiastowe w trybie deweloperskim.
- **Odpytywanie + push** — strony odpytują demona w określonych odstępach czasu, a
  współdzielony magazyn czasu rzeczywistego `zustand` nakłada wypychane zdarzenia; brak
  warstwy pamięci podręcznej TanStack/React Query. Hooki `usePolledResource` i
  `usePollingEffect` podpinają odpytywanie w `useLayoutEffect` (aktualizując referencje wywołań zwrotnych
  dopiero po zatwierdzonych renderowaniach), dzięki czemu React `<Suspense>` odłącza timery i
  wstrzymuje odczyty w tle, gdy widok jest zawieszony lub ukryty, a zamontowane
  czytniki inwentaryzacji pozostają dostępne podczas odpytywania w fazie układu.
- **WebSocket** dla subskrybentów `OmnitronEvents` — jedno
  gniazdo `DaemonWsClient` na kartę.

## Dodawanie nowej strony {#adding-a-new-page}

1. Umieść stronę w `src/pages/` i zarejestruj jej leniwą trasę w `src/routes/index.tsx`.
2. Zadeklaruj zakres systemowy lub projektowy strony, wymagane uprawnienia RPC oraz obsługę filtra stosu w `src/routes/navigation.tsx`. Pasek boczny, paleta poleceń i strażnik tras odczytują tę samą definicję. Do tworzenia odnośników do zasobów używaj współdzielonego kreatora adresów URL obszaru roboczego.
3. Odczytuj dane przez typowaną usługę Netron w `src/netron/client.ts`. Wykorzystuj ponownie współdzieloną inwentaryzację dla danych projektu oraz `usePolledResource` dla odczytów odświeżanych niezależnie.
4. Przetestuj bezpośrednie wejście na stronę, przełączanie obszarów roboczych oraz rolę o najmniejszych uprawnieniach, która może z niej korzystać.

## Antywzorce {#anti-patterns}

- **Przechowywanie sekretów w `localStorage`.** Przechowuj tam wyłącznie token uwierzytelniający;
  właściwym miejscem na rzeczywiste sekrety jest usługa `OmnitronSecrets` demona.
- **Odpytywanie zamiast subskrybowania.** Gdy `OmnitronEvents`
  już emituje daną zmianę, korzystaj z subskrypcji — oszczędza to demonowi wielu
  zapytań RPC tam i z powrotem.
- **Omijanie `AuthGuard`.** Każda chroniona trasa powinna znajdować się
  wewnątrz wrappera `<AuthGuard>`; doraźne sprawdzenia uwierzytelniania na poziomie poszczególnych stron
  z czasem się rozjeżdżają.
- **Bezpośrednie wywoływanie demona przez `fetch`.** Używaj typowanych
  proxy usług z `src/netron/client.ts` — przekazują one
  token Bearer i zapewniają pełne typowanie end-to-end na podstawie DTO demona.

## Administracja SSH i rolami {#ssh-and-role-administration}

[Obszar roboczy SSH](./terminal.md) zapewnia niezależne karty terminala, widok podzielony, wyszukiwanie, podgląd wklejanego tekstu oraz współdzielony cykl życia CLI i backendu za pośrednictwem Xec. Jest ładowany leniwie i po pierwszym użyciu pozostaje zamontowany podczas nawigacji.

[Dostęp](./access.md) pokazuje politykę działającego demona każdej roli ludzkiej. Administratorzy mogą tworzyć konta, zmieniać role i unieważniać sesje. Zmiany kont oraz odpowiadające im wpisy audytu są zatwierdzane wspólnie; zapytania o katalog kont nigdy nie zwracają haszy haseł ani sekretów uwierzytelniania dwuskładnikowego.

## Kompaktowa nawigacja i przewijanie {#compact-navigation-and-scrolling}

Strony Console używają pojedynczej ścieżki okruszków do wskazywania lokalizacji i nawigacji. Ukryty nagłówek pierwszego poziomu oraz tytuł karty przeglądarki zachowują nazwę strony na potrzeby ułatwień dostępu. Elementy nadrzędne okruszków korzystają z routingu po stronie klienta, dzięki czemu przechodzenie między sekcjami zachowuje zamontowane przestrzenie robocze i ich sesje SSH. Akcje strony pozostają obok ścieżki, a nagłówki treści nadal oznaczają karty i podsekcje.

Aktywna pozycja paska bocznego wskazuje sekcję będącą właścicielem otwartego zasobu. Nadrzędne okruszki prowadzą do wykazów, które operator może odczytać. Przycisk Wstecz przeglądarki przywraca stronę odsyłającą wraz z jej pierwotną przestrzenią roboczą i filtrem.

Powłoka aplikacji zajmuje cały dostępny obszar widoku. Jej nagłówek, nawigacja i pasek stanu pozostają w obrębie okna, podczas gdy zwykłe strony przewijają się w regionie głównym. Panele SSH i płótno topologii mają własne wewnętrzne przewijanie. Pasek stanu na węższych ekranach stopniowo ukrywa drugorzędne szczegóły, zachowując informacje o stanie połączenia i kondycji aplikacji. Tokeny motywu Prism dostarczają kolory tła, tekstu, kursora i zaznaczenia terminala.


### Informacje zwrotne dla operacji {#feedback-for-operations}

Zadania wywołane przez użytkownika dają natychmiastową odpowiedź w miejscu wywołania akcji. Współdzielony komponent `OperationStatus` w Console wyświetla nazwę operacji, odpowiedni kontekst oraz czas oczekiwania; przyciski ładowania MUI zapobiegają wielokrotnemu wysyłaniu żądań. Po dziesięciu sekundach status wyraźnie informuje, że nadal oczekuje na potwierdzenie. Są to wskaźniki oczekiwania, a nie szacunki postępu. Czytniki ekranu otrzymują status operacji bez odczytywania aktualizacji co sekundę; preferencje ograniczenia ruchu są respektowane.

Ten mechanizm informacji zwrotnej obsługuje nawiązywanie i zamykanie połączeń SSH, otwieranie i zapisywanie plików, kontrolki transferów, zmiany kont i ról, importy stosów, odczyty/plany/zmiany topologii, zapisywanie definicji automatyzacji, czyszczenie wydań oraz ręczne odświeżanie węzłów. Błędy pozostają w oknie dialogowym lub przestrzeni roboczej, w której zażądano operacji. Mutacje nie są automatycznie ponawiane. Przekroczenie limitu czasu żądania nie może być przedstawiane jako dowód na to, że zdalna operacja nie powiodła się lub została anulowana.

Podczas odświeżania w tle bieżący autoryzowany widok może zachować ostatni udany odczyt. Jawne odświeżenie wyświetla własny stan oczekiwania. Transfery zachowują postęp bajtów i plików przekazywany przez demona; wysyłanie oczekujące na publikację nie oznacza zakończenia operacji tylko dlatego, że wszystkie bajty zostały przesłane.

Kontrakt projektowy dla każdej nowej akcji jest taki sam: natychmiastowe potwierdzenie przyjęcia, rzetelny stan oczekiwania, potwierdzony wynik lub błąd umożliwiający podjęcie działania oraz szczegóły na żądanie. Główna informacja zwrotna powinna znajdować się obok kontrolki inicjującej; należy unikać duplikowania banerów i okien dialogowych. Nieznany stan zakończenia to odrębny stan — nigdy sukces ani zmyślona wartość procentowa. Fokus klawiatury i dostępne komunikaty o statusie są integralną częścią akcji, a nie dodatkowym trybem interakcji.

CLI i agenci muszą otrzymywać te same kategorie wyników oraz identyfikatory diagnostyczne co Console. W HTTP RPC stabilne kody liczbowe błędów rozróżniają odmowę dostępu (403), utraconą tożsamość (401), konflikty (409) oraz niedostępność organu autoryzującego (503). Ani wskaźnik ładowania, ani angielski komunikat błędu nie stanowią kontraktu automatyzacji.

### Odczytywanie rozwiniętego zdarzenia dziennika {#reading-an-expanded-log-event}

Rozwinięte zdarzenie stanowi kontynuację wybranego wiersza na jednej powierzchni, z wąskim akcentem poziomu i wyrównanym kontekstem oddzielonym cienkimi separatorami. Komunikaty wielowierszowe zachowują podziały wierszy, a długie tokeny zawijają się w obrębie widoku. W wąskich oknach komunikat przenosi się poniżej czasu, aplikacji i poziomu, a pola metadanych układają się pionowo.

Naciśnięcie **Enter** lub **Spacja** na wierszu rozwija go. **Escape** zwija zdarzenie i przywraca fokus do elementu rozwijającego. Pola aplikacji, czasy zdarzenia i przechwycenia, strumień źródłowy, ślad (trace) oraz etykiety pozostają czytelne bez otwierania karty JSON. **Surowe zdarzenie** udostępnia kompletny oryginalny rekord, w tym sekwencję przechwycenia i metadane odbioru. **Kopiuj JSON** kopiuje ten rekord i w razie błędu schowka zgłasza go, udostępniając tekst do ręcznego zaznaczenia.

### Tabele, filtry i nakładki {#tables-filters-and-overlays}

Współdzielone komponenty `Table` i `AdminDataTable` z Prism zamykają przewijanie poziome wewnątrz `TableViewport`. Ustawienie fokusu na nazwanym regionie tabeli umożliwia przewijanie klawiaturą; wiersze z `onRowClick` akceptują również klawisze Enter i Spacja bez przechwytywania zagnieżdżonych linków lub przycisków. Paginacja pozostaje poza przewijanymi wierszami i dostosowuje swój układ, gdy kontener jest wąski. Właściwość `maxHeight` ogranicza wysokość wierszy, a nie paginacji. Console nadaje szerokim tabelom operacyjnym minimalną czytelną szerokość zamiast ściskać ich kolumny, aby zmieściły się w oknie.

Audyt to dostępna wyłącznie dla administratorów historia działań płaszczyzny sterowania obejmująca wszystkie projekty; selektor przestrzeni roboczej jej nie zawęża. Filtry zasobu, akcji oraz aktora są jawne. Każdy wiersz pokazuje zwięzły znacznik czasu, akcję, wynik i aktora. Rozwinięcie wiersza kliknięciem albo klawiszem Enter lub Spacja pozwala odczytać dokładny czas, zasób, pochodzenie oraz ustrukturyzowane szczegóły za pomocą tego samego mechanizmu renderowania pól co w dziennikach aplikacji. Klawisz Escape zwija szczegóły. Długie identyfikatory zawijają się w obrębie wiersza.

Odznaki aktorów zachowują rozróżnienie między **Klientem lokalnym** (`omnitron-local`, CLI lub MCP dopuszczonym przez prywatne gniazdo Unix), **Systemem** (własnym działaniem demona), **Usługą** (innym podmiotem płaszczyzny sterowania) oraz **Użytkownikiem** (kontem Console). Pełna zapisana tożsamość pozostaje dostępna w szczegółach; odznaka nie wymyśla nazwy użytkownika ani nie łączy odrębnych podmiotów.

**Wczytaj starsze** zamraża widoczną stronę i podąża za identyfikatorem ostatniego wpisu. Serwer porządkuje remisy znaczników czasu według ID i porównuje znaczniki czasu wewnątrz PostgreSQL, dzięki czemu niższa precyzja znaczników czasu w JavaScript nie powoduje pomijania rekordów. **Wznów** lub **Odśwież** przywraca najnowszą stronę. Usunięty kursor wymaga odświeżenia; niedostępna historia nie jest przedstawiana jako pusty, prawidłowy ślad audytu. Ustrukturyzowane szczegóły są ograniczone rozmiarowo, a dane uwierzytelniające są redagowane zarówno przy zapisie, jak i przy odczycie, włącznie z zagnieżdżonymi tablicami ze starszych rekordów. Historyczne symbole zastępcze `[object]` nie pozwalają odzyskać informacji, które nigdy nie zostały zapisane.

Sekcja dostępu korzysta z kompaktowego menu akcji konta, zwijanego wykazu ról oraz wyszukiwarki uprawnień z możliwością wyczyszczenia i jawnym stanem braku dopasowań. Uprawnienia nadal pochodzą z demona; zmiana układu wizualnego nie zmienia polityki bezpieczeństwa.

Formularze i menu dziedziczą nadpisania MUI z Prism. Okna dialogowe wypełniają małe obszary widoku przy użyciu `100dvh`; ich zawartość przewija się, podczas gdy przyciski akcji pozostają dostępne. Długie etykiety menu zawijają się, pary pól formularza układają się pionowo w małych oknach, a drugorzędne akcje konta zwracają fokus klawiatury do elementu wyzwalającego po ich zamknięciu. Aby przejrzeć operację przed jej wykonaniem, należy otworzyć okno potwierdzenia; samo otwarcie menu lub formularza nie uruchamia operacji.

Wybór przestrzeni roboczej korzysta z tego samego menu MUI i tych samych odstępów Prism co akcje wiersza, kontrolki Select i menu kontekstowe. Grupy menu mają symetryczne odstępy wokół separatorów, a menu przewija się w obrębie widoku jako pojedynczy region obsługiwany klawiaturą. Klawisze strzałek przenoszą fokus między pozycjami, a Home/End prowadzą na początek i koniec listy. **Dodaj projekt** otwiera istniejący formularz rejestracji i jest dostępne wyłącznie z uprawnieniem `OmnitronProject.addProject`; samo otwarcie formularza niczego nie rejestruje.

Wszystkie testy Console można uruchomić poleceniem `pnpm --dir apps/omnitron/webapp test`. Polecenie to obejmuje zarówno testy w `test/webapp`, jak i testy kolokowane w `webapp/src`, używając tych samych aliasów co zestaw pakietu, włącznie z rzeczywistymi punktami połączeń węzłów topologii.

Console przekazuje współdzielony motyw `omnitronTheme` z Prism do `PrismProvider`. Motyw ten dostarcza jasne i ciemne powierzchnie, geometrię komponentów oraz stany interakcji.

## Przestrzeń robocza automatyzacji {#automation-workspace}

Administratorzy używają **Pipelines** do edycji zależności zadań, wyboru celów wykonania oraz weryfikacji dokładnej definicji przed rozpoczęciem przebiegu. Otwórz zapisany przebieg, aby sprawdzić jego kroki i wyjście. [Wykonywanie i odzyskiwanie potoków](./automation.md)

**Flows** łączy źródła, decyzje i wyjścia. Administrator może przetestować przykładowe zdarzenie i sprawdzić proponowany efekt przed aktywacją grafu w wybranej przestrzeni roboczej. [Tworzenie przepływu zdarzeń](./flows.md)

**Agent Studio** łączy operatora z zespołem za pośrednictwem lokalnych konektorów subskrypcji. W systemowej przestrzeni roboczej wywiad może zarekomendować szablon startowy projektu. W projektowej przestrzeni roboczej konwersacja należy do danego projektu i może zostać ograniczona do jednego stosu. Szkice, załączniki i oczekujące wiadomości pozostają odizolowane w obrębie oryginalnej konwersacji, a zduplikowane identyfikatory celów zapytań są odrzucane. Operator weryfikuje propozycję. Tworzenie plików i wdrażanie korzystają z uprawnień oraz procesu przeglądu właściwych im usług. [Wypróbuj Agent Studio](./studio.md#try-agent-studio)

## Konfiguracja obserwowania {#watch-configuration}

Ponowne włączenie obserwowania wykorzystuje ostatnią zaakceptowaną przez demona konfigurację rozruchu lub przeładowania, w tym konfigurację wybraną z dodanego projektu. Nie wyszukuje ono ponownie niepowiązanej konfiguracji z katalogu roboczego wywołującego. Obserwatory budowania dla dodanych aplikacji pojawiają się w tym samym statusie obserwowania co klasyczne obserwatory plików.

Odczyty definicji, początkowe budowania oraz przebudowania w trybie obserwowania rozwiązują etykiety źródłowe kompilatora i diagnostykę względem punktu wejścia źródła. Nie zależą one od katalogu roboczego procesu kontrolera. Kod źródłowy pakietów przestrzeni roboczej jest kompilowany zgodnie z tą samą polityką rozwiązywania; zainstalowane pakiety zachowują swoją tożsamość zależności uruchomieniowych.


## Przestrzeń robocza plików {#file-workspace}

[Pliki](./files.md) udostępniają dwie niezależne lokalizacje węzłów w kartach, edycję tekstu z kontrolą wersji oraz trwałe kopiowanie między węzłami. Karty Prism i widoki tabel współdzielą powłokę Console; CodeMirror ładuje się dopiero po otwarciu dokumentu. Wąskie okna zachowują oba panele za przełącznikiem A/B. Domyślnym eksportem jest `/`, ograniczony przez autoryzację administratora oraz konto systemowe demona; konfiguracja węzła może zawężać katalogi główne, ustawiać je jako tylko do odczytu lub wyłączać dostęp. Zaznaczenie jednego katalogu udostępnia jawne tryby pliku archiwum oraz pakowania i odtwarzania, z wykrywaniem obsługiwanych formatów na wybranych węzłach. Postęp transferu rozróżnia migawki, kodowanie, bajty sieciowe, odtwarzanie oraz niekompletną publikację; błędy czyszczenia zachowują dedykowaną akcję ponowienia.


## Współdzielone kontrakty API {#shared-api-contracts}

Console i CLI współdzielą kontrakty komunikacyjne eksportowane przez `@omnitron-dev/omnitron/dto/services`, obok odizolowanych wewnętrznych kontraktów uruchamiania usług (`InternalServicePlan`, `InternalGroupPin`, `InternalProcessPin` w `shared/dto/internal-service.ts`). Pokrycie kopiami zapasowymi, zapytania audytu, kondycja węzłów, postęp wdrożenia oraz postęp budowania wydań są zadeklarowane we wspólnej warstwie DTO; implementacje demona korzystają z tych samych definicji. Istniejące eksporty typów usług pozostają dostępne dla zachowania zgodności. Sprawdzanie typów w Console nie ładuje modułów demona, bazy danych, poleceń, usług ani implementacji uruchomieniowych, a test regresji grafu kompilatora weryfikuje pełny rozwiązany graf plików Console przy użyciu tego samego kompilatora `@typescript/native`, który jest wywoływany przez `build-console`.

## Publikowanie aktualizacji Console {#publishing-console-updates}

W kopii roboczej źródeł polecenie `pnpm --filter @omnitron/console build` sprawdza typy i buduje zasoby do katalogu tymczasowego przed ich opublikowaniem. Polecenie `omnitron webapp build` korzysta z tej samej ścieżki. Nigdy nie pozwala narzędziu Vite opróżnić katalogu serwowanego przez nginx.

Zasoby z hashami są dodawane przed atomową podmianą nowego pliku HTML, podczas gdy zamontowany katalog pozostaje na swoim miejscu. Istniejące adresy URL nie mogą zmienić swoich bajtów. Publikator zachowuje co najmniej trzy generacje oraz siedmiodniowy okres karencji; czyszczenie usuwa wyłącznie pliki odnotowane w dzienniku publikacji, których bajty pozostały niezmienione. Nigdy nie usuwa niepowiązanych plików. Dziennik oraz blokada wyłącznego zapisu znajdują się obok `dist`, poza katalogiem głównym serwera WWW. Przerwany proces publikatora pozostawia blokadę z własnym PID do inspekcji; przed jej usunięciem upewnij się, że proces został zatrzymany.

Zamrażarka środowiska uruchomieniowego odrzuca pakiet zawierający katalog `webapp` bez pliku `webapp/dist/index.html`. Dołącz kompletne, wstępnie zbudowane zasoby Console przed zamrożeniem; pakiet celowo pozbawiony interfejsu webowego całkowicie pomija katalog `webapp`. Nigdy nie modyfikuj zapieczętowanego środowiska uruchomieniowego w celu dodania brakujących zasobów: przygotuj kompletny artefakt, zweryfikuj go, a następnie aktywuj w ramach procedury [przekazania backendu](./backend-handoff.md) i uzgodnij stan kontenera Console za pomocą `omnitron webapp start`.

Buforowane są wyłącznie poprawne odpowiedzi zasobów: adresy URL z hashem treści są niezmienne, a zasoby bez hasha wymagają ponownej walidacji po godzinie. Nieudane odpowiedzi, w tym brakujące fragmenty (404), używają nagłówka `Cache-Control: no-store`. Zapobiega to sytuacji, w której chwilowy brak pliku utrzymuje przeglądarkę na uszkodzonej trasie po odzyskaniu sprawności. Przeglądarki, które zapisały takie błędy w pamięci podręcznej ze starszych wersji, mogą wymagać twardego przeładowania.

Otwarta karta zachowuje załadowaną kompilację. Console porównuje swój identyfikator kompilacji z wersją w pliku `/console-version.json` za pomocą [monitora aktualizacji Prism](../frontend/prism/components.md#update-notices). Dwa powiadomienia oferują przycisk **Przeładuj** z różnych powodów.

- **Dostępna aktualizacja Console.** Serwer zgłosił inny identyfikator kompilacji.
- **Nie udało się załadować tej strony.** Nie udało się załadować zasobu. Sprawdź połączenie, zanim założysz, że dostępna jest nowa kompilacja.

Uszkodzona trasa pozostawia otwarte edytory i terminale zamontowane w widoku. Zapisz wersję roboczą i sprawdź wszystkie oczekujące operacje przed wybraniem **Przeładuj**. Zabezpieczenie edytora plików przed utratą niezapisanych zmian dotyczy również jawnego przeładowania. Console nie odświeża strony automatycznie ani nie ponawia polecenia.

Z katalogu głównego źródeł Omni użyj polecenia `pnpm exec xec build-console --out-dir` z nową ścieżką docelową, aby sprawdzić, spakować i ostemplować kandydata. Aby opublikować ze sprawdzonej kopii roboczej, uruchom następujące polecenie. Ponownie buduje ono aplikację i aktualizuje katalog `webapp/dist` w tej kopii roboczej.

```bash
pnpm exec xec build-console
```

Zachowaj poprzednią sprawdzoną kopię roboczą, blokadę i zasoby na potrzeby odzyskiwania. Aktualizacja obejmująca wyłącznie Console nie restartuje demona, aplikacji ani workerów eksperymentów. Aktualizacja kodu backendu pozostaje odrębną [operacją konserwacji demona](./daemon.md#updating-a-source-runtime).

Console konfiguruje silnik wykresów używany przez Prism, włączając renderery wykresów liniowych/warstwowych i słupkowych, legendy, obsługę klawiatury, pasek narzędzi, eksport oraz adnotacje. Pozostali odbiorcy pakietu Prism zachowują domyślny silnik. Podczas wprowadzania kolejnego typu wykresu dodaj odpowiednie importy w pliku `src/charts.ts` w Console. Fragmenty MUI/Emotion zachowują kolejność inicjalizacji ze źródeł; po zmianie reguł dzielenia na fragmenty przetestuj zbudowaną aplikację w przeglądarce, zamiast polegać wyłącznie na pomyślnym kodzie wyjścia bundlera.

Zestaw testów regresyjnych publikatora obejmuje przerwanie podmiany pliku HTML, zasoby istniejących otwartych kart, konflikty niezmiennych adresów URL oraz ograniczoną retencję. Uruchom go za pomocą polecenia `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Zakres historyczny w diagnostyce węzła {#historical-coverage-in-node-diagnostics}

Odczyt replikacji oddziela zdrową bieżącą kolejkę od pokrycia sprzed wprowadzenia trwałych potwierdzeń. Rozwiń sekcję **Historia sprzed potwierdzeń · pokrycie i luki**, aby zobaczyć każdy zaudytowany zakres źródłowy, liczbę sprawdzonych i oczekiwanych wierszy, istniejące i przywrócone rekordy, czas weryfikacji, zachowaną precyzję oraz niedostępną wcześniejszą historię. Widok korzysta z tych samych dowodów co `omnitron node check`; zobacz [procedurę odzyskiwania](./cluster.md#history-before-delivery-receipts).

Gdy zweryfikowane odzyskiwanie zamyka znaną lukę, rozwinięta sekcja pokazuje jego uzasadnienie, czas weryfikacji oraz osobne źródło dowodu. Pierwotny audyt pozostaje dostępny; żadne nierozwiązane ostrzeżenie nie zostaje wyczyszczone przez poprawny odczyt bieżącej kolejki.


### Podgląd logów na żywo i pełna historia {#live-log-tail-and-complete-history}

Karta aplikacji startuje z maksymalnie 200 wpisami logów. Z użyciem kursora podgląd na żywo odpytuje serwer co dwie sekundy w ograniczonym oknie do 50 pasujących zdarzeń na zapytanie i przechowuje w przeglądarce do 2000 wierszy. Zapełnione okno jest wyraźnie oznaczone: nagły skok liczby zdarzeń może przekroczyć zakres wyświetlany w podglądzie na żywo. Aby uzyskać pełny zapis przechowywany w bazie danych — w tym późno docierające zdarzenia z wcześniejszymi znacznikami czasu źródła — użyj historycznego zakresu czasu i stronicowania. Wskaźniki przechwytywania/dziennika oraz potwierdzenia zapisu w bazie danych opisują trwałe składowanie niezależnie od tego ograniczonego widoku. Prawidłowy wskaźnik przyjmowania danych nie oznacza, że każdy zapisany wiersz jest aktualnie widoczny na ekranie.


### Wydania i bieżące wdrożenia {#releases-and-current-deployments}

Widok **Stan wdrożenia** na ekranie Wydania oraz w szczegółach stosu łączy bieżący inwentarz projektu z historią wdrożeń. Pokazuje faktyczną liczbę uruchomionych i skonfigurowanych aplikacji dla każdego stosu oraz osiągalność węzłów. Ostatnie odnotowane wdrożenie ma oddzielną datę i odnośnik. Liczba przechowywanych artefaktów kontrolera uwzględnia wybrany filtr projektu. Zbudowanie artefaktu nie uruchamia stosu. Administratorzy mogą otworzyć **Wydania → Oczyść**, aby podejrzeć czyszczenie w zakresie projektu lub całego systemu (z ochroną aktywnie wybranych wydań stosów) i potwierdzić usunięcie za pomocą sprawdzonego skrótu SHA-256 `review` z podglądu. Widok **Wydania → Zbuduj** (`Project commit` i `Compare with`) oraz przygotowanie wydania po stronie wystawcy walidują pełne identyfikatory Git OID zapisane małymi literami (40-znakowy SHA-1 lub 64-znakowy SHA-256), wymagają zgodnego formatu obiektów Git między commitem projektu a bazą porównania i wstrzymują potwierdzenia budowania lub wdrożenia, których kroki zgłaszają `remoteOutcome === 'unconfirmed'`.

**Historia: test** jest neutralną etykietą historyczną. **Git: brak gałęzi zdalnej** opisuje obserwację z systemu kontroli wersji z czasu budowania, a nie lokalne wdrożenie. Procesy, które nie poświadczają swojego bieżącego wydania, wyświetlają komunikat **Bieżące wydanie niezgłoszone**. Nieudane odczyty i nieosiągalne węzły pozostają nieznane. Odświeżenia inwentarza ponownie wykorzystują współdzielony magazyn przestrzeni roboczej; zmiana projektu odrzuca spóźnione odpowiedzi ze starej przestrzeni roboczej.

Zweryfikowane potwierdzenia uruchomienia pojawiają się oddzielnie od historii wdrożeń, wraz z pokryciem dla poszczególnych węzłów oraz konkretnymi przyczynami brakujących lub sprzecznych dowodów. Akcja **Sprawdź zainstalowane pliki** uruchamia jawne porównanie wyłącznie do odczytu z zachowanymi archiwami. Akcja wyświetla postęp i przechowuje wynik ze znacznikiem czasu oddzielnie od tożsamości uruchomienia: zmodyfikowane zainstalowane pliki, niejednoznaczne wydania bazowe oraz nieobsługiwane backendy węzłów nie stają się zweryfikowanym działającym wydaniem. Zgodne punkty wejścia są oznaczane jako kontrole częściowe, a nie pełna weryfikacja integralności instalacji.

Polecenie `omnitron release status <project>` korzysta z tego samego modelu odczytu; dodaj flagę `--inspect-installed`, aby wykonać to samo porównanie na dysku na żądanie. Zobacz [Wydania i weryfikacja](./releases.md#understand-what-is-built-and-what-is-running), aby poznać granice dowodowe, strukturę JSON i kody wyjścia.

## Zobacz też {#see-also}

- [CLI](./cli.md) — ten sam interfejs operatorski z poziomu terminala
- [Dokumentacja usług](./services-reference.md) — wszystkie wywołania RPC wykorzystywane przez aplikację webową
- [Architektura](./architecture.md) — miejsce aplikacji webowej w systemie
- [Prism](../frontend/prism/index.md) — dostarcza klienta RPC `@omnitron-dev/prism/netron` używanego przez aplikację webową oraz wybrane komponenty UI (większość interfejsu opiera się na MUI)
- [netron-browser](../frontend/netron/browser.md) — bazowy transport RPC w przeglądarce, na którym opiera się klient netron z pakietu Prism
