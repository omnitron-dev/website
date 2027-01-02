---
sidebar_position: 11
id: "pl/omnitron/console"
slug: "/pl/docs/omnitron/console"
title: "Konsola webowa"
description: "Znajdź właściwą aplikację, analizuj gotowość razem z metrykami i porównuj widok Konsoli z diagnostyką CLI tylko do odczytu."
locale: "pl"
canonicalId: "omnitron/console"
canonicalSha256: "8047ff9893b906ea"
---

# Konsola webowa {#web-console}

Konsola pomaga odpowiedzieć na dwa różne pytania. **Czy proces działa?**
Sprawdź jego instancję i generację. **Czy może obsługiwać ruch?** Zweryfikuj
testy gotowości aplikacji oraz ich najnowszą obserwację.

Na zarządzanej instalacji uruchom najpierw `omnitron webapp status`. Gdy
Konsola jest uruchomiona, otwórz adres URL z raportu i zaloguj się. Skrót
`omnitron webapp open` może również uruchomić tymczasową Konsolę, jeśli jest
zatrzymana. Do sprawdzenia w trybie tylko do odczytu użyj polecenia status.

Ten przewodnik opisuje [Konsolę w wersji 0.4.48](https://github.com/omnitron-dev/omni/tree/v0.4.48/apps/omnitron/webapp).
Korzysta ona z tych samych usług RPC Netron co CLI. Wybrana przestrzeń robocza
oraz Twoje uprawnienia decydują o tym, które dane i akcje są dostępne.

## Analiza ostrzeżenia {#read-a-warning}

Zrzuty ekranu prezentują przykładowe dane z wersji poglądowej Konsoli.
Porównaj stos, gotowość oraz metryki. Kliknij obraz, aby otworzyć go w pełnym rozmiarze.

<ConsoleGuide hydrate="visible" locale="pl" />

1. W widoku **Sample → staging → Overview** porównaj **Process** i **Health**
   dla aplikacji `search`. Wszystkie siedem aplikacji działa. Jedna zgłasza ostrzeżenie.
2. Otwórz **search → Overview**. Cztery z pięciu kontroli przechodzą pomyślnie. Kolejka
   indeksowania zgłasza 42 oczekujące dokumenty, a najstarszy z nich trafił do kolejki 35 sekund temu.
3. Otwórz **Metrics**. Od uruchomienia procesu trzy żądania zwróciły błąd 5xx.
   Kafelek opóźnień obejmuje ostatnie 60 sekund, a wykresy pokazują pięć
   minut. Na podstawie samej sumy nie da się określić czasu wystąpienia błędów.
4. Użyj **View logs** w przeglądzie aplikacji, aby zbadać przedział czasu
   wokół ostrzeżenia. Przed rozważeniem restartu sprawdź, czy kolejka się
   opróżnia. Sama liczba elementów nie mówi, czy indeksowanie się zatrzymało.

Aby zobaczyć drugi widok tego samego stosu, skorzystaj z
[generatora poleceń tylko do odczytu](./cli.md#inspect-one-stack) dla projektu
`sample` i stosu `staging`. Jeśli którakolwiek z tych nazw różni się od bieżącego
celu, najpierw przełącz przestrzeń roboczą.

### Które uruchomienie przeglądam? {#which-launch}

Na karcie lokalnej aplikacji odczytaj wartość **Runtime → Generation** obok
uchwytu kontrolera oraz identyfikatora procesu. Aplikacja może zachować swoją nazwę po
restarcie. Sprawdź poniższe trzy panele, zanim wyciągniesz wnioski.

| Panel | Co obejmuje odczyt | Co zrobić dalej |
| --- | --- | --- |
| **Overview** | Stan procesu i gotowość są rozdzielone. Raport z innej generacji nie potwierdza bieżącego uruchomienia. | Zacznij od ostrzeżeń i błędów. Jeśli raport wygasł lub odświeżanie się nie powiodło, sprawdź znacznik czasu, zanim oprzesz się na wcześniejszych wynikach. |
| **Logs** | Podgląd końcówki logów śledzi lokalny uchwyt aplikacji i może obejmować wiele uruchomień. | Porównaj znaczniki czasu z momentem uruchomienia. Użyj **Pause**, aby odczytać stabilny wycinek, oraz **Refresh logs**, aby pobrać dane jednorazowo. |
| **Metrics** | Agregacja dotyczy lokalnego uchwytu. Historia użycia CPU i pamięci wymaga osobnego uprawnienia. | Wybierz **History**, a następnie **Data**, aby zobaczyć wartości najnowszą, średnią i szczytową. Myślnik oznacza brak bieżącej próbki. Zero oznacza zmierzone zero. |

**View logs** przenosi fokus na kartę Logs. Dodaj do zakładek adres URL aplikacji
z parametrem `?tab=logs` lub `?tab=metrics`. Tekst wyszukiwania nie jest zapisywany w adresie URL.
Zmiana panelu zatrzymuje odczyty w tle wykonywane przez poprzedni panel.

## Zakres przestrzeni roboczej i stosu {#workspace-and-stack-scope}

**Omnitron** wyświetla kontroler oraz jego lokalne procesy. **Projects** otwiera rejestr. Wybierz projekt, aby pracować z jego stosami, aplikacjami i wdrożeniami. Strony takie jak **Logs** i **Topology** są dostępne w obu przestrzeniach roboczych i prezentują odpowiednie zasoby.

Załóżmy na przykład, że projekty `reports` i `billing` uruchamiają aplikację o nazwie `api` w stosie `dev`. Z systemowego widoku **Overview** otwórz wiersz `reports/dev/api`. Adres docelowy to `/projects/reports/apps/dev/api`. Nagłówek wskazuje projekt, a pozycja **Applications** jest aktywna na pasku bocznym. Przy dostępie do listy zasobów nadrzędny element ścieżki nawigacyjnej (breadcrumb) otwiera listę aplikacji. Udostępniony link, nowa karta oraz przeładowanie strony wskazują tę samą aplikację. Przycisk wstecz w przeglądarce wraca do poprzedniej przestrzeni roboczej.

Wybierz **All stacks**, aby wyświetlić pełną listę zasobów projektu. Wybierz konkretny stos, aby zawęzić listy, na przykład `/projects/reports/apps?stack=dev`. Szczegóły stosu mają własny adres, taki jak `/projects/reports/stacks/dev`. Wydanie należy do projektu, w którym zostało zbudowane, i może zawierać obserwacje z kilku stosów. Wybór stosu zawęża te obserwacje i ustawia początkowy cel wdrożenia.

Znacznik przestrzeni roboczej wskazuje liczbę stosów w projekcie. Stopka podsumowuje bieżący zakres. Na wąskich ekranach nagłówek wyświetla wyłącznie nazwę stosu. Otwórz selektor, aby przeczytać długą nazwę w całości.

## Spójne rozmieszczenie akcji {#consistent-action-placement}

W poziomych paskach kontrolek na kartach i w wierszach akcja usuwania znajduje się
przy krawędzi początkowej, oddzielona większym odstępem od zwykłych poleceń. Stopki
kart grupują zwykłe polecenia przy krawędzi końcowej, a na wąskich ekranach grupy
zawijają się. Przyciski zawierające wyłącznie ikonę udostępniają opis akcji i zasobu
dla technologii asystujących.

Menu rozwijane korzystają ze współdzielonego komponentu `RowActions`: najpierw zwykłe
polecenia, a na końcu operacje destrukcyjne oddzielone separatorem. Nawigacja klawiaturą
podąża za tą kolejnością, a klawisz Escape zwraca fokus do elementu wyzwalającego. Okna
potwierdzenia umieszczają przycisk anulowania przed jawnym potwierdzeniem operacji
destrukcyjnej. Zmiana kolejności kontrolek nigdy nie usuwa sprawdzania ról, ograniczeń
własności, stanów wyłączenia ani kroków potwierdzenia.

## Jednolity model obsługi klawiatury {#one-keyboard-model}

Konsola stosuje trzy poziomy fokusu: **Konsola → region przestrzeni roboczej → kontrolka**.
Widoczna obwódka fokusu oznacza aktywną kontrolkę; zaznaczenie pliku jest niezależne od
kursora. Paleta poleceń wykorzystuje tę samą autoryzowaną nawigację co pasek boczny.
Skróty klawiaturowe wywołują istniejące akcje i zachowują weryfikację uprawnień,
okna potwierdzenia oraz stany wyłączenia.

| Zakres | Klawisze | Akcja |
| --- | --- | --- |
| Konsola | Ctrl/Cmd+K | Znajdź dostępną stronę lub polecenie |
| Konsola | Ctrl/Cmd+/ | Otwórz przewodnik po skrótach klawiaturowych |
| Regiony | F6 / Shift+F6 | Przejdź do przodu / do tyłu między nawigacją, narzędziami, tabelami i przestrzeniami roboczymi |
| Bieżący widok | `/`, R | Ustaw fokus na dostępnej wyszukiwarce; odśwież bieżący widok |
| Kontrolki | Tab / Shift+Tab | Przechodź między kontrolkami; strzałki obsługują karty i menu |
| Tabele | Strzałki góra/dół, Home/End, Page Up/Down | Przeglądaj wiersze; Enter otwiera, Spacja zaznacza, Escape wraca do widoku tabeli |
| Lista plików | Tab / Shift+Tab | Wejdź do panelu na liście plików; przełącz A/B, także na wąskich ekranach |
| Pliki | Escape | Przełączaj się między listą plików a jej kontrolkami |
| Lista plików | Shift+góra/dół, Spacja, Ctrl/Cmd+A | Rozszerz zaznaczenie, przełącz zaznaczenie pliku, zaznacz załadowane wpisy |
| Pliki | Enter, Strzałki lewo/prawo, Alt+lewo/prawo | Otwórz, katalog nadrzędny/wybrany, historia katalogów |
| Pliki | Ctrl/Cmd+L | Edytuj bieżącą ścieżkę |
| Pliki | F2, F4, F5, Delete | Zmień nazwę, otwórz/edytuj, skopiuj do drugiego panelu, przenieś do kosza |
| Logi | Home | Przeskocz do najnowszych wyświetlanych logów |
| Topologia | 0, 1 | Dopasuj wykres do widoku, przywróć czytelną skalę |

Wejście do panelu plików za pomocą klawisza Tab z paska bocznego, klawisza F6 lub
programowego ustawienia fokusu przenosi go na listę plików, tak samo jak kliknięcie
wiersza wskaźnikiem. Kolejne naciśnięcie Tab przełącza między panelami A i B.
Escape przenosi fokus do narzędzi panelu, gdzie działa standardowa nawigacja Tab;
ponowne Escape wraca na listę. Kliknięcie pola tekstowego lub selektora celowo zachowuje
ich natywne działanie. F6 przełącza między regionami przestrzeni roboczej z pominięciem
zagnieżdżonych ścieżek nawigacyjnych (breadcrumbs). Opuszcza również pole wprowadzania SSH;
w oknie dialogowym edytora krąży między jego kartami, narzędziami i dokumentem, nigdy nie
przechodząc do kontrolek w tle. Pozostałe skróty oraz wprowadzanie tekstu pozostają w obrębie
danego obszaru; Konsola nie przechwytuje wpisywanych poleceń, składanego tekstu (IME) ani
obsłużonych już zdarzeń klawiatury. Okna dialogowe zawieszają polecenia działające w tle.
Zachowana w pamięci, ukryta przestrzeń Files lub SSH nie może wykonywać skrótów dla innej strony.

Paleta poleceń wykorzystuje komponent `CommandPalette` z Prism; współdzielone zachowanie
tabel i wyszukiwania zapewniają komponenty `TableViewport` oraz `SearchInput` z Prism.
Nowe sekcje Konsoli powinny używać tych prymitywów oraz atrybutu `data-keyboard-region`
dla istotnych regionów. Istniejące przyciski wyszukiwania i odświeżania mogą udostępniać
atrybut `data-console-command`; wyspecjalizowane przestrzenie robocze rejestrują akcje
kontekstowe za pomocą `useConsoleActions`, włączane wyłącznie wtedy, gdy są widoczne.
Unikaj instalowania kolejnego globalnego nasłuchiwacza zdarzeń keydown. Wykorzystuj ten
sam callback dla skrótu polecenia i jego kontrolki wskaźnikowej oraz ponownie weryfikuj
uprawnienia na granicy RPC.

## Dowody zależności w topologii {#dependency-evidence-in-topology}

Topologia łączy zmierzony stan procesów i kontenerów ze skonfigurowanymi relacjami.
`OmnitronProject.getTopology` wykorzystuje te same definicje aplikacji, mechanizm
rozwiązywania infrastruktury, priorytety zmiennych środowiskowych oraz referencje
do sejfu stosu (stack vault), co kreator uruchomienia. Diagnostyka tylko do odczytu
korzysta z przechwyconych metadanych bootstrapa oraz plików konfiguracyjnych; nigdy
nie importuje plików bootstrap aplikacji ani nie kompiluje ich kodu źródłowego.
Metadane są zachowywane podczas przekazywania między backendami. Gdy nie jest dostępna
żadna przechwycona deklaracja, zależności plikowe i środowiskowe nadal są wyświetlane,
a pokrycie danych jest oznaczane jako niepełne. Mechanizm wyodrębnia punkty końcowe baz
danych, Redis, S3 oraz zadeklarowanych usług, a także wpisy `dependsOn`. Nie wymaga to
osobnej konfiguracji grafu. Współdzielone usługi otrzymują połączenia od każdego
konsumenta; zewnętrzne punkty końcowe stanowią osobne węzły ze statusem
**configured / unknown** do momentu pojawienia się niezależnych dowodów ze środowiska
uruchomieniowego. Lokalny adres pętli zwrotnej (loopback) może zostać dopasowany do
współdzielonego kontenera w innym projekcie na tym samym demonie, jeśli jego usługa i
opublikowany port jednoznacznie wskazują jednego dostawcę. Zdalne adresy loopback
pozostają przypisane do swojego węzła fizycznego; niejednoznaczne dopasowania pozostają
skonfigurowanymi punktami końcowymi. Widok systemowy ogranicza ostrzeżenia o pokryciu
konkretnych aplikacji do tych, które wyświetla, natomiast widoki projektów zachowują
informacje o pokryciu swoich stosów.

Wybierz węzeł i otwórz **Connections**, aby sprawdzić dostawców, konsumentów oraz
klucze konfiguracyjne definiujące każdą relację. Strzałki wskazują kierunek od
konsumenta do dostawcy; powiązania własnościowe są oznaczone jako **Provisioned for**.
Przerywane linie zależności opisują konfigurację, a nie zmierzony ruch sieciowy.
Dane użytkownika w URL (userinfo), ścieżki URL, parametry zapytania, fragmenty (hash)
oraz poświadczenia nigdy nie trafiają do odpowiedzi topologii. Brakujące definicje lub
niedostępne wsparcie ze strony backendu skutkują komunikatem o niepełnych danych, a nie
pozornie kompletnym pustym grafem.

Przestrzeń systemowa łączy aplikacje i kontenery tego demona ze zdalnymi obserwacjami
stosów z różnych projektów; przestrzeń projektu zawęża ten wykaz. Nie jest to śledzenie
pakietów: dowolne połączenia tworzone wyłącznie w kodzie aplikacji nie są wykrywane,
a bieżąca konfiguracja może różnić się od stanu procesu, który nie został jeszcze
zrestartowany. Zielony status kontenera potwierdza jego raportowaną sprawność, ale nie
poprawność połączenia każdego konsumenta z nim.

CLI zwraca te same dowody:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Pasy konsumentów i dostawców pozostawiają miejsce na połączenia i na wąskich ekranach
przechodzą do jednej kolumny. Wybranie węzła podkreśla jego połączenia; inspektor
zapewnia także reprezentację tekstową. Płaszczyzna sterowania (control plane) pojawia
się raz jako przestrzeń systemowa, a nie jako pusty projekt aplikacyjny. Tożsamość
pakietu odróżnia ją od aplikacji użytkownika, która przypadkiem nazywa się `omnitron`.

## Stos technologiczny {#tech-stack}

| Warstwa | Wybór |
| ----- | ------ |
| Framework | React 19 |
| Budowanie | Vite 8 z `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| Komponenty UI | `@mui/material` (Emotion), z wybranymi komponentami z `@omnitron-dev/prism` |
| Klient RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) przez HTTP + WebSocket |
| Wykresy | `Chart` / `useChart` z Prism (leniwie ładowany ApexCharts) |
| Grafy | `@xyflow/react` v13 (topologia, grafy zależności) |
| Stan | Magazyny `zustand` w `src/stores/` |
| Dzielenie kodu | `React.lazy()` dla poszczególnych stron; xterm ładuje się wraz z SSH; komponenty Prism używają jawnych podścieżek |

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
  - `components/` — współdzielone elementy UI
  - `hooks/` — własne hooki React
  - `netron/` — klient Netron i typowane powiązania usług demona
  - `auth/` — sesja, efektywne uprawnienia i dostęp do stron
  - `stores/` — magazyny stanu zustand
  - `assets/` — ikony
  - `utils/`
  - `stubs/` — zaślepki fs/path dla wbudowanych modułów Node dołączanych przez Prism
:::

## Mapa tras {#route-map}

Pasek boczny i paleta poleceń korzystają z tych samych celów nawigacji, uprawnień oraz pięciu grup zadań (**Obszar roboczy**, **Dostarczanie**, **Obserwowalność**, **Infrastruktura** i **Administracja**). Nagłówek udostępnia podpisany przycisk **Polecenia** (`Ctrl/Cmd+K`) oraz menu **Konto** wyświetlające nazwę użytkownika i rolę, jawny wybór motywu (**Jasny**, **Ciemny**, **Użyj motywu systemowego**), **Skróty klawiaturowe** i **Wyloguj się**. Demon weryfikuje każdy odczyt i każdą akcję w momencie wywołania przez Console. Po zalogowaniu otwórz zasób według jego obszaru roboczego i nazwy publicznej. Nieprawidłowe lub nieautoryzowane adresy wyświetlają komunikat o niedostępności z bezpośrednim linkiem do pierwszej dostępnej strony docelowej bez ponawiania odrzuconych zapytań; zapisane zakładki przed nawigacją weryfikują uprawnienia oraz istnienie stosów.

| Gdzie | Sekcje | Przykładowe adresy URL |
| --- | --- | --- |
| System | Projekty, Węzły, Kopie zapasowe, Obszar roboczy SSH, Pliki, Ślady, Alerty, Dostęp, Audyt, System, Ustawienia i Odzyskiwanie właściciela | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projekt | Aplikacje i Stosy | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Oba | Przegląd, Agent Studio, Przepływy, Wydania, Wdrożenia, Potoki, Logi, Metryki, Topologia, Kontenery i Kreator pulpitów | `/` i `/projects/reports`, `/flows` i `/projects/reports/flows`, `/metrics` i `/projects/reports/metrics?stack=dev` |

Lokalna aplikacja projektowa otwiera się w sekcji **Aplikacje** swojego projektu. Zdalne wdrożenie otwiera stos, który je zgłasza. Samodzielny proces należy do kontrolera i można go sprawdzić z poziomu systemowego widoku **Przegląd**. Uprawnienie konta do inspekcji procesu oraz uprawnienie do jego uruchamiania lub zatrzymywania są sprawdzane oddzielnie.

## Opis poszczególnych stron {#page-by-page}

### Przegląd {#dashboard}

Wybierz projekt i stos, aby zobaczyć jego aplikacje, w tym aplikacje obserwowane na zdalnym węźle. W systemowym obszarze roboczym inwentarz obejmuje procesy tego demona, pogrupowane według zarejestrowanych projektów w zwijanych wierszach **Według projektu** (wyświetlających liczbę problemów i sumę aplikacji online dla każdego projektu, z osobną grupą **Nieprzypisane procesy**) oraz przełącznik **Lista** umożliwiający porównywanie wszystkich aplikacji obok siebie pod kątem zużycia zasobów. Powrót ze strony szczegółów aplikacji przywraca obszar roboczy, wiersz, wyszukiwanie i filtry, tryb widoku oraz zwinięte grupy. Podsumowanie zlicza aplikacje online oraz działające stosy i sumuje użycie CPU oraz pamięć rezydentną zgłoszone dla wybranego zakresu.

Analizuj kolumny **Proces** i **Kondycja** łącznie. Aplikacja może być online, podczas gdy jej sonda kondycji zgłasza błąd. Status **Kondycja nieznana** oznacza, że kontroler nie ma żadnej obserwacji. Potwierdzone awarie i aplikacje w stanie obniżonej sprawności pojawiają się jako pierwsze. Użyj pola wyszukiwania aplikacji (**Filtruj aplikacje**; klawisz Escape czyści je bez utraty fokusu) razem z filtrem **Wymaga uwagi**, aby zawęzić tabelę. Zatrzymane aplikacje ukrywają zastępcze zerowe wartości CPU, pamięci, czasu pracy i liczby restartów; sekcja **Rozkład zasobów** obejmuje wyłącznie aplikacje online. Jeśli adres URL wskazuje stos, który nie istnieje już w projekcie, Przegląd wyświetla ostrzeżenie z przyciskiem **Wyświetl wszystkie stosy**. **Metryki** są również dostępne bezpośrednio z systemowego obszaru roboczego. Przy odpowiednich uprawnieniach nazwa lokalna otwiera daną aplikację, a nazwa zdalna — stos, który ją zgłosił.

Rozwiń sekcję **Rozkład zasobów**, aby porównać sześć najwyższych odczytów CPU lub pamięci w wybranym zakresie. Od wersji Console 0.4.13 tytuł i strzałka rozwijania współdzielą jeden przełącznik. Użytkownicy korzystający z klawiatury mogą przenieść na niego fokus klawiszem Tab i przełączać go klawiszem Enter lub Spacja. Skala dostosowuje się do najwyższego odczytu. Użycie CPU może przekroczyć 100%, gdy wykorzystywanych jest kilka rdzeni. Nieudane odświeżenie wskazuje źródło błędu i zachowuje ostatnie dostępne odczyty. Przed pierwszym udanym odczytem inwentarza Console wyświetla błąd i udostępnia przycisk **Ponów**. Okresowe odpytywanie jest wstrzymywane w ukrytej karcie.

### Lista aplikacji i szczegóły {#apps-list--detail}

Otwórz sekcję **Aplikacje** w projekcie. Każdy wiersz identyfikuje jedno wdrożenie oraz jego stos, stan procesu, obserwowaną kondycję, liczbę instancji, PID, czas pracy, użycie CPU i pamięć. Wyszukuj według nazwy aplikacji lub stosu albo filtruj według stanu procesu. Wyczyszczenie tych filtrów przywraca pełny inwentarz w obrębie wybranego stosu.

Dla aplikacji lokalnej zakładka **Przegląd** wyświetla pomiary procesu, zadeklarowane pule procesów, stan kompilacji w trybie obserwowania (**Obserwowanie wyłączone**, **Obserwowanie niepotwierdzone**, próbę kompilacji względem zaakceptowanej generacji oraz **Ostatnia nieudana aktualizacja widziana tutaj** po przywróceniu) i testy kondycji. Zakładka **Logi** wyświetla wpisy logów oraz filtry poziomów; otwiera się bezpośrednio dla wybranego środowiska uruchomieniowego i zachowuje poprzednie filtry listy po powrocie. Zakładka **Metryki** ładuje historię po otwarciu. Operatorzy z odpowiednimi uprawnieniami mogą uruchomić zatrzymaną aplikację, zrestartować lub zatrzymać działającą albo odświeżyć obserwacje. Wspólna blokada oczekujących poleceń w obrębie karty obejmuje widoki **Aplikacje**, szczegóły aplikacji i **Topologia** (utrzymuje blokadę wywołania w toku dla każdego uchwytu, aby równoległe kliknięcia tego samego procesu nie duplikowały poleceń, oraz wymaga nowej generacji uruchomienia — a nie samej zmiany PID — do potwierdzenia akcji **Restart**); błędy pozostają przypisane do danego projektu, stosu i uchwytu. Jeśli polecenie przekroczy limit czasu lub utraci potwierdzenie RPC, Console zaleca sprawdzenie procesu przed ponowieniem próby i odświeża inwentarz zamiast raportować błąd jako pewny. Zdalne akcje cyklu życia należą do stosu docelowego.

### Stosy {#stacks}

Sekcja **Stosy** wyświetla karty dla bieżącego zakresu, w tym status środowiska uruchomieniowego, liczbę aplikacji online i skonfigurowanych oraz liczbę węzłów.

Otwórz stos, aby sprawdzić jego środowisko uruchomieniowe. Podsumowanie pokazuje gotowość, pokrycie (w tym `X/Y nodes observed`, gdy inwentarz aplikacji jest częściowy), kondycję replikacji (sygnalizując `Check replication on N node(s)`, gdy węzeł zgłasza poziom istotności problemu lub ostatni błąd nawet przy aktualnej kolejce) oraz wszelkie zaobserwowane awarie lub problemy z zachowaniem stanu (`Not ready`). Zakładka **Środowisko uruchomieniowe** wyświetla łącznie aplikacje i infrastrukturę wraz z przełącznikiem **Szczegóły procesu**, który utrzymuje kolumny PID, czasu pracy i pojedynczej instancji zwinięte do momentu ich zażądania. Zakładka **Wydania i historia** ładuje dowody uruchomienia oraz zapisane wyniki leniwie po otwarciu i odpytuje stan wydania tylko wtedy, gdy jest aktywna. Zakładka **Konfiguracja** wyświetla deklarację oraz politykę infrastruktury. Dla operatora z uprawnieniami do wprowadzania zmian zakładka ta nazywa się **Konfiguracja i akcje**. Uruchamianie, wdrażanie i zatrzymywanie korzystają ze standardowych ścieżek przeglądu oraz autoryzacji.

Stos z potwierdzonym podpisanym zatrzymaniem udostępnia operatorom akcję **Wznów zainstalowane aplikacje**. Strona szczegółów wyświetla potwierdzenie dla każdego celu, potwierdzone aplikacje oraz przyczynę błędu. Po częściowym odzyskaniu lub w przypadku starszego potwierdzenia przycisk **Przejrzyj nowe zatrzymanie…** otwiera inwentarz do ponownego przeglądu. Zobacz [Wznawianie zainstalowanych aplikacji](./projects.md#resume-installed-applications).

Przycisk **Diagnozuj** na karcie stosu lub na stronie jego szczegółów otwiera raport gotowości na żądanie. Jest on oddzielony od akcji Uruchom: nigdy nie aprowizuje usług, nie uruchamia aplikacji, nie wykonuje poleceń sprawdzających kondycję kontenerów ani nie stosuje migracji. Wskaźnik postępu pojawia się natychmiast; wyniki zawierają czas obserwacji, indywidualne przyczyny oraz kolejne kroki. Filtr **Wymaga uwagi** ukrywa zweryfikowane kontrole. Nieudane odświeżenie zachowuje poprzedni raport i oznacza go jako nieaktualny.

Raport rozróżnia statusy **Zweryfikowano**, **Planowana zmiana**, **Zablokowano** oraz **Nie zweryfikowano**. Brakujący kontener PostgreSQL może być planowanym utworzeniem; nazwa należąca do innego stosu lub zajęty port stanowi blokadę. Brakujące obrazy wymagają pobrania; brakujące nazwane wolumeny uruchomią się jako puste. Brakujące montowania powiązane (bind mount) blokują uruchomienie zamiast być traktowane jako użyteczny pusty katalog konfiguracji.

Diagnoza tylko do odczytu korzysta z zapisanych deklaracji rozruchowych oraz bieżącej statycznej konfiguracji aplikacji. Brakujące lub zmienione deklaracje pozostają niezweryfikowane. Administratorzy mogą użyć opcji **Odśwież deklaracje…**, która jawnie importuje zaufany kod projektu w izolowanych procesach, a następnie powtórzyć diagnozę. Jest to uprawnienie niezależne od przeglądania raportu.

Pierwsza implementacja sprawdza lokalne wymagania wstępne Dockera. W przypadku stosów zdalnych waliduje konfigurację i rozmieszczenie, ale jawnie pozostawia wymagania wstępne hosta docelowego niezweryfikowane; nigdy nie używa Dockera z tej stacji roboczej jako dowodu dla zdalnego węzła. Użyj diagnostyki w sekcji Węzły oraz polecenia `omnitron infra inspect project/stack`, aby uzyskać uzupełniające dowody dotyczące RPC i usług hosta. Poświadczenia bazy danych, schemat, migracje oraz pomyślne uruchomienie aplikacji pozostają poza zakresem tej kontroli.

Stosunki liczbowe dla stosów i aplikacji oznaczają odpowiednio **działające / skonfigurowane** oraz **online / skonfigurowane wdrożenia**. Projekt z jednym działającym stosem zdalnym i jednym zatrzymanym stosem lokalnym wyświetla `1/2 stacks`, a sześć aplikacji zadeklarowanych w obu stosach wyświetla `6/12 apps`. Wybranie wyłącznie stosu lokalnego daje `0/1` oraz `0/6`. Stopka i pulpit odczytują stosy oraz aplikacje z tej samej odpowiedzi inwentarza; opóźnione odpowiedzi nie mogą nadpisać liczników innego obszaru roboczego. Nieudane obserwacje zachowują swoje liczby wraz ze znacznikiem nieaktualności. Menu obszaru roboczego pokazuje łączną liczbę skonfigurowanych stosów dla nieaktywnych projektów zamiast prezentować nieobserwowany stan jako aktywny.

Karta wydania stosu lokalnego oznacza jego trwały wybór jako **Wydanie dla następnego uruchomienia**. Otwórz **Wdróż wydanie…**, aby sprawdzić wydanie. **Przygotuj wydanie** weryfikuje jego pliki przed oknem serwisowym. Jeśli deklaracje kandydata są brakujące lub nieaktualne, administrator może wybrać **Zaktualizuj deklaracje…** dla tego wydania i stosu. Okno dialogowe ponownie sprawdza dopuszczenie po przechwyceniu deklaracji. **Sprawdź stos** otwiera cel, gdy jego bieżące procesy muszą zostać zatrzymane. Po potwierdzonym zatrzymaniu przycisk **Wdróż** uruchamia wybrany kod. Aby zapobiec zduplikowanym uruchomieniom lub przypadkowym ponowieniom w trakcie uruchamiania, okno wdrażania wydania łączy synchroniczną referencję wysyłki (dispatch ref) ze znacznikiem `sessionStorage` (`omnitron.submitted.*`) przypisanym do karty i operatora oraz wyświetla bieżący licznik upływającego czasu (`role="timer"` z `aria-live="off"`, ogłaszający niepewne etapy przez `aria-valuetext`). Gdy uruchomienie zwróci `outcome.state === 'unconfirmed'`, okno dialogowe zapisuje obiekt `DeploymentObservation` powiązany z 64-znakowym heksadecymalnym `review.digest`, `nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId` i `manifestSha256`, odpytuje stan stosu co 5 sekund i udostępnia przycisk **Sprawdź status uruchomienia**, aby zweryfikować działający stos bez ponownego wysyłania żądania startu. Opcja **Użyj drzewa roboczego…** pojawia się na zatrzymanych stosach lokalnych, które zezwalają na uruchamianie ze źródeł. Uruchamia ona stos z jego zapisanego katalogu i zmienia wybór dla przyszłych restartów.

W oknie **Przejrzyj zatrzymanie…** włącz opcję **Zachowaj infrastrukturę**, aby zatrzymać wyłącznie aplikacje. Przycisk potwierdzenia zmienia się na **Zatrzymaj aplikacje**, a inwentarz oznacza zachowane zasoby etykietą **Zachowane kontenery**. Gdy opcja jest wyłączona, **Zatrzymaj stos** usuwa wymienione **Kontenery do usunięcia** po zakończeniu działania aplikacji. Przełączenie trybu odrzuca poprzedni przegląd i pobiera nowy skrót (digest); potwierdzenie pozostaje wyłączone, dopóki nowy przegląd się ładuje, jest niekompletny lub nie jest obsługiwany przez kontroler. Przeglądający może sprawdzić ten sam inwentarz, ale nie może wykonać żadnego z tych zatrzymań. Zachowane kontenery pozostają widoczne w diagnostyce środowiska uruchomieniowego nawet wtedy, gdy status aplikacji to **Zatrzymany**. Żaden z trybów nie czyści wybranego wydania i oba wyłączają automatyczne wznawianie aplikacji do czasu jawnego uruchomienia.

Wybrany identyfikator oznacza intencję uruchomienia. Rzeczywiste wykonanie opisują bieżąca kondycja aplikacji oraz wszelkie dowody wydania pochodzące od właściciela. Sam zapis transferu ani sam wybrany identyfikator nie wystarczą do stwierdzenia, że każdy działający proces załadował to wydanie. Zobacz [Przypinanie lokalnego stosu](./releases.md#pin-a-local-stack), aby poznać granice działania CLI i odzyskiwania danych.

### Logi {#logs}

Globalna przeglądarka obejmuje lokalne i replikowane logi aplikacji. Wybierz jeden dokładny
identyfikator aplikacji oraz, opcjonalnie, zarejestrowany węzeł zdalny. Domyślnie wyświetlany jest
log demona; wybranie opcji **Wszystkie aplikacje** usuwa ten filtr aplikacji.

Ścieżka **Węzły → Diagnostyka → Działające na tym węźle → Logi** przenosi zarówno aplikację,
jak i węzeł z rejestru do adresu `/logs?app=…&node=…`. Działa to także dla aplikacji, których
projekt produkcyjny nie jest zarejestrowany na maszynie lokalnej. Ta sama diagnostyka
pokazuje ocenę kondycji każdej aplikacji oraz poszczególne kontrole, oddzielnie od statusu
procesu: działający proces może nadal mieć niesprawną kolejkę pocztową.

Diagnostyka raportuje transport RPC, uwierzytelnianie, aktualność sygnału heartbeat oraz czasy ponowień oddzielnie od zaległości replikacji i potwierdzeń. Błędy odczytu zachowują swoją przyczynę, zamiast wyglądać jak pusta kolejka lub niesprawdzony węzeł. Naprawy historyczne pokazują oddzielne liczniki zweryfikowanych i przywróconych wpisów; nieczytelny dziennik uzgadniania pozostaje ostrzeżeniem. Ta sama interpretacja jest dostępna przez polecenie `omnitron node check <id>`; zobacz [diagnostykę operacyjną](./diagnostics.md#rpc-connection-and-replication).

Diagnostyka oddziela kanał replikacji od opcjonalnego przekaźnika telemetrii.
Każdy zaktualizowany węzeł udostępnia swoją obserwację przekaźnika: kontroler może raportować
lokalny agregator bazy danych; worker jawnie raportuje **nie dotyczy** i wskazuje na trwałą
replikację. Brakujący punkt końcowy w starszym backendzie pozostaje **niedostępny**,
podobnie jak błędy uwierzytelniania i łączności. CLI i Console interpretują ten sam
kontrakt; brak odczytu nigdy nie zamienia się w zmyślony wynik oznaczający sprawność lub zerowe straty.

Tryb na żywo odpytuje `OmnitronLogs.streamLogs`; zakresy czasu i starsze strony korzystają
z `queryLogs`. Obie metody stosują te same filtry węzła, aplikacji, poziomu i etykiet.
Paginacja historii zamraża obie granice (`from` i `to`) i ponownie odczytuje wiersz
graniczny na każdej stronie; jeśli historia przesunie się pod kursorem, Console poprosi
o odświeżenie zamiast pomijać lub duplikować wpisy. Czyszczenie filtrów
zachowuje parametry URL wybranego projektu i stosu. Filtry aplikacji, węzła i wyszukiwanie wiadomości pozostają widoczne. Sekcja **Filtry** rozwija etykiety,
poziomy, zakresy czasu oraz polecenie CLI do skopiowania; jej licznik pokazuje aktywne grupy
filtrów zaawansowanych nawet po zwinięciu. Zwinięcie tego panelu nie resetuje zapytania.
Wiadomości zajmują osobną linię na wąskich ekranach i rozwijają się klawiszem Enter, spacją lub
wskaźnikiem, w tym wpisy bez ustrukturyzowanych metadanych. Kolory tekstu i poziomów ważności
dostosowują się do aktywnego jasnego lub ciemnego motywu.
Wyszukiwanie dopasowuje dosłowny tekst wiadomości w zapisanych rekordach. Filtr poziomu dopasowuje dokładnie każdy wybrany poziom w widokach na żywo i historycznych. Wybierz `unknown`, aby znaleźć wiadomości, których źródło nie przekazało rozpoznawalnego poziomu ważności. Aby uzyskać ten sam wybór na zdalnym węźle, użyj `omnitron logs <app> --node <node> --level unknown`. Hierarchiczny filtr CLI, taki jak `--level warn`, uwzględnia również wyższe poziomy ważności. Rozwiń wiersz, aby sprawdzić węzeł źródłowy, ustrukturyzowane metadane oraz — gdy obecne jest pole `traceId` — przejść bezpośrednio do tego rozproszonego śladu w sekcji **Ślady** bez utraty filtrów logów.

Przycisk kopiowania dostarcza polecenie `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
dla wybranego zakresu aplikacji i węzła. Filtry wyszukiwania, poziomu i czasu nie są
uwzględniane w tym podstawowym poleceniu; opcja CLI `--grep` jest wyrażeniem regularnym. Użyj
przycisku **Wyczyść filtry**, aby wyczyścić aktywne filtry logów bez utraty wybranego
obszaru roboczego.

Administratorzy, których rola obejmuje `OmnitronTelemetry.previewReset` oraz
`OmnitronTelemetry.resetHistory`, widzą również przycisk **Zresetuj historię** w widoku **Logi**.
Potwierdzenie korzysta z komponentu `ReviewDialog` biblioteki Prism, wymagając wpisania frazy potwierdzającej
(`RESET LOGS` lub `RESET BOTH`), i oferuje opcję **Sprawdź rekord audytu** w razie utraty
odpowiedzi potwierdzającej, zgodnie z działaniem [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metryki {#metrics}

Widok **Metryki** wykorzystuje wykresy Prism dla użycia CPU i pamięci rezydentnej, z oknami
5-minutowym, 15-minutowym i 1-godzinnym. Przedziały to odpowiednio średnie 10-sekundowe,
30-sekundowe i 1-minutowe. Etykiety czasu używają lokalnej strefy czasowej przeglądarki; wartości
bajtowe używają jednostek binarnych (KiB, MiB, GiB). Zużycie CPU nie jest ograniczone do 100%.

W systemowym obszarze roboczym karty podsumowują procesy kontrolera. W projekcie zliczają aplikacje w wybranych stosach, korzystając z tej samej inwentaryzacji co widok **Aplikacje**. Historia zachowuje tożsamość metryki, aplikacji oraz
węzła raportującego. Aliasy zdalnych stosów są rozwiązywane na podstawie wdrożeń stosów
i rejestru węzłów; pasująca nazwa aplikacji na innej maszynie nie jest
uwzględniana. Domyślnie wyświetlane są sumy dla aplikacji; serie procesów potomnych są opcjonalne i
nie wolno ich dodawać do sum nadrzędnych.

- Wybierz etykietę serii wskaźnikiem lub klawiaturą, aby ją ukryć albo pokazać, i porównuj bezpośrednio opisane źródła CPU oraz pamięci (w tym przystępne, zwarte odczyty na ekranach mobilnych).
- Przycisk **Dane** otwiera przewijaną klawiaturą tabelę z najnowszą wartością, średnią, wartością szczytową, liczbą
  próbek i czasem ostatniej próbki. Średnia oraz wartość szczytowa opisują zwrócone przedziały, a nie surowe
  ekstrema na poziomie zdarzeń.
- Brakujące przedziały przerywają linię wykresu. Puste okno czasowe i nieudane zapytanie mają różne
  stany; nieudane odświeżenia zachowują poprzedni wykres z widocznym ostrzeżeniem.
  Diagnostyka magazynu oddziela także celowe ograniczanie archiwizacji pod presją miejsca na dysku
  (`sampledOut`, widoczne w szczegółach statusu bez ostrzeżenia) od utraty danych z powodu przepełnienia
  bufora (`droppedSamples`).
- Przełącznik **Na żywo** steruje odpytywaniem co 10 sekund. Ręczne odświeżanie pozostaje dostępne. Zmiana
  zakresu lub okna czasowego wczytuje dany wybór jednorazowo nawet wtedy, gdy tryb Na żywo jest wstrzymany.
- Zbieranie logów obejmuje jawnie całego demona. Opcjonalny panel **Magazyn logów** pokazuje
  skumulowane liczniki dla wszystkich projektów, niezależnie od wybranego okna czasowego.
  Skanowanie magazynu uruchamia się wyłącznie wtedy, gdy panel jest rozwinięty, automatycznie najwyżej raz na minutę.
- Administratorzy z uprawnieniami `OmnitronTelemetry.previewReset` oraz
  `OmnitronTelemetry.resetHistory` mogą otworzyć **Zresetuj historię** z poziomu widoku **Metryki**,
  aby wyświetlić podgląd i przyciąć historię metryk kontrolera (`RESET METRICS` lub
  `RESET BOTH` w `ReviewDialog`), z dostępną opcją **Sprawdź rekord audytu**, jeśli
  odpowiedź nie jest znana.

Skorzystaj z [Kreatora paneli](#dashboard-builder) w dowolnym obszarze roboczym, aby komponować panele.
Widoki **Metryki** i **Kreator paneli** współdzielą jeden czytnik historii, więc zmiana
zakresu czasu nie pobiera ponownie listy procesów, liczników logów ani stanu magazynu.

### Topologia {#topology}

Akcja **Obszar roboczy** otwiera [edytor stanu docelowego](./topology.md): wersjonowane szkice,
walidację rozmieszczenia, panel **Pojemność replik** (z przyciskiem **Dodaj repliki do szkicu**,
gdy zadeklarowano pole `capacity` stosu), dowody połączeń oraz akceptację po przeglądzie. Zaakceptowane stany docelowe
są oddzielone od konfiguracji wdrażania i restartu; edytor nie wykonuje
migracji w środowisku uruchomieniowym.

`/topology` to diagram wdrożenia budowany na podstawie `OmnitronProject.listStacks`,
`OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`,
`OmnitronDaemon.list` / `status` oraz `OmnitronInfra.listContainers`. Pokazuje on
maszyny, aplikacje, udostępnione usługi i bramę wybranego stosu.
Krawędzie reprezentują zadeklarowaną własność usług lub zależności między nimi, a nie zaobserwowany ruch
sieciowy. Niekompletny odczyt jest jawnie oznaczony.

Graf otwiera się w czytelnej skali (100%, gdy mieści się jedna karta), zamiast
zmniejszać całe wdrożenie, aby zmieściło się w oknie. Zwarte karty Prism pokazują nazwę,
stan i kluczowe odczyty; listy procesów, identyfikatory obrazów oraz pełna konfiguracja
pozostają w inspektorze. Grafy zależności wykorzystują pasy konsument/dostawca z wyraźnym kanałem trasowania;
na wąskich ekranach układają się w jedną kolumnę. Grafy bez dowodów zależności
korzystają ze zwartej siatki. Inspektor Połączenia wyjaśnia dowody dla każdego powiązania.

Pasek narzędzi udostępnia wyszukiwanie węzłów, widok grafu i listy, powiększenie, blokadę rozmieszczenia,
tryb pełnoekranowy oraz odświeżanie. Przycisk **Dopasuj graf** pokazuje wszystkie węzły. Kliknij wartość procentową, aby
wrócić do czytelnej skali. Przeciągnij płótno, aby je przesuwać, wykonaj gest zbliżania/oddalania palcami albo przytrzymaj
Ctrl/Command podczas przewijania, aby zmienić powiększenie. Gdy płótno ma fokus, klawisze strzałek przesuwają widok,
`+` i `-` zmieniają powiększenie, `0` dopasowuje graf, a `1` przywraca czytelny widok.
Minimapa ma margines wokół swojego obszaru widoku i pojawia się, gdy na płótnie jest
wystarczająco dużo miejsca — również wtedy, gdy otwarty jest inspektor.

Przeciągnij kartę, aby zmienić jej położenie. Karta mająca fokus przesuwa się za pomocą klawiszy strzałek. Przytrzymaj
Shift, aby przesunąć ją dalej. Opcja **Zablokuj pozycje węzłów** zapobiega przypadkowemu przesunięciu.
Rozmieszczenie jest zachowywane podczas odpytywania i przeładowań strony w tej przeglądarce dla wybranego
projektu i stosu. Opcja **Rozmieść węzły** usuwa te pozycje i przywraca
układ responsywny. Wyszukanie lub wybranie węzła przenosi go w obszar widoku w
czytelnej skali. Przesunięcie karty zmienia wyłącznie jej pozycję na mapie.

Zadeklarowane połączenia używają odrębnych portów i omijają pośrednie karty. Współdzielone
zależności korzystają z osobnych ścieżek. Połączenia między kartami w tej samej kolumnie
wykorzystują wolną przestrzeń obok nich. Szerokie płótna układają grupy wdrożeń obok
siebie. Wąskie ekrany prezentują jedną kolumnę. Wybierz węzeł, aby podświetlić jego bezpośrednie połączenia, lub wybierz **Wyróżnij połączenia**,
aby je wyizolować. Otwórz sekcję **Połączenia**, aby zobaczyć zapisane dowody. Jeśli karta
blokuje trasę, jej relacja nadal pozostaje dostępna na tej liście.

Wybranie węzła otwiera inspektor obok grafu w szerokich oknach oraz panel modalny
w wąskich oknach. Zakładki Prism oferują dostępne widoki: przegląd, połączenia, konfigurację, metryki
i logi. Historia CPU i pamięci dla aplikacji lokalnych pochodzi z usługi metryk, a nie
z próbek sztucznie generowanych przy otwarciu panelu bocznego. Odczyty aktualizują się wraz z odpytywaniem; zmiana
zakresu czyści poprzedni wybór. Nieznana pojemność hosta nie jest renderowana jako wskaźnik.
Lokalne elementy sterowania cyklem życia podlegają uprawnieniom Console; aplikacjami zdalnymi nadal
zarządza się przez stos będący ich właścicielem.

### Kontenery {#containers}

Widok `/containers` w obszarze roboczym Omnitron pokazuje inwentaryzację kontenerów Docker
tego kontrolera, w tym kontenery płaszczyzny sterowania oraz nieprzypisane. W projekcie
opcja **Wszystkie stosy** wyświetla lokalne kontenery należące do tego projektu i prowadzi do jego
zdalnych stosów. Wybór stosu lokalnego zawęża tabelę do jego zapisanych
etykiet własności. **Suma lokalna** zlicza wiersze w tym zakresie.

Wybranie stosu zdalnego lub klastrowego pokazuje infrastrukturę tylko do odczytu pogrupowaną według
węzła, z tymi samymi obserwacjami co na stronie szczegółów stosu. Każdy dostępny wiersz
prezentuje usługę i kontener wraz ze zgłoszonymi portami, cyklem życia, stanem kondycji i
konfiguracją. Węzeł może raportować pustą inwentaryzację. Niedostępna inwentaryzacja pokazuje swój
zakres pokrycia oraz ewentualny zgłoszony powód. Rozwiń sekcję **Skonfigurowane usługi**, aby przejrzeć
deklaracje, których stan uruchomieniowy nie został jeszcze zaobserwowany.

Bezpośrednie przejście ładuje brakujące lokalizacje stosów za pośrednictwem współdzielonego magazynu projektu.
Nieznane lokalizacje pokazują stan ładowania; nieudane odczyty wyjaśniają przyczynę błędu i oferują
opcję Ponów. Strona nigdy nie traktuje niedostępnych metadanych stosu jako dowodu na to, że nie istnieją żadne zdalne
stosy. Pasek stanu zarządza dalszym odświeżaniem, a równoczesne odczyty współdzielą
jedno żądanie.

Inwentaryzacja pokazuje zaobserwowany status, obraz, stan kondycji, opublikowane porty i zakres.
Stan **Nie zgłoszono** nie potwierdza sprawności, a stan **Niegotowy** sprawdza najnowszą
natywną sondę kontenera (`probeIssue`) niezależnie od zbiorczego stanu kondycji Docker.
Otwórz **Sprawdź miejsce**, aby sprawdzić zapas miejsca na wolumenach hosta, limity zapisu MinIO (z
zabezpieczeniami przed wygasłymi migawkami, aby nieaktualne szacunki nie mogły zostać ponownie użyte) oraz aktywne lub wstrzymane
rezerwacje wsadowe magazynu. Logi można przeglądać bezpośrednio z poziomu wiersza. Uruchamianie, zatrzymywanie,
usuwanie i ładowanie logów wiążą każdą mutację z dokładnym identyfikatorem
Docker przeglądanego kontenera (`expectedContainerId`), wyświetlają postęp dla objętego operacją kontenera,
uzgadniają niepotwierdzone odpowiedzi w kolejnych odświeżeniach oraz
zapobiegają równoczesnym zduplikowanym akcjom, dzięki czemu nieaktualne kliknięcie nie może zadziałać na odtworzonym
kontenerze. Po żądaniu cyklu życia Console odświeża
zaobserwowaną inwentaryzację przed włączeniem kolejnej akcji. Przekroczenie limitu czasu lub rozłączenie RPC
oznacza brak potwierdzenia: operacja mogła się już zakończyć.
Console pokazuje tę niepewność i nigdy nie ponawia mutacji automatycznie. Jeśli
odświeżenie również się nie powiedzie, tabela zachowuje ostatnią inwentaryzację z osobnym błędem
odczytu; przed ponowieniem sprawdź bieżący stan. Pozostałe błędy zachowują zgłoszony
powód. Akcje cyklu życia nadal podlegają rolom i prawu własności. Wskaźnik **Tylko do odczytu**
wyjaśnia ograniczenia klastra lub platformy; ustaw na nim fokus, aby poznać powód.

### Wdrożenia {#deployments}

Otwórz **Wdrożenia** w przestrzeni roboczej systemu, aby zobaczyć transfery i zarejestrowane uruchomienia we wszystkich projektach. Wybierz projekt lub stos, aby zawęzić tabelę. Zarejestrowany stos o znanym właścicielu zawiera odnośnik do stosu w tym projekcie. Otwórz **Stosy**, aby sprawdzić jego bieżący stan, **Wydania**, aby wybrać kompilację, lub **Audyt**, aby przejrzeć pełną historię zdarzeń.

Domyślna tabela pokazuje ostatnie zarejestrowane uruchomienie dla każdego stosu,
w tym źródło, aktora i wydanie, jeśli zostały zapisane. Nie potwierdza to, co
działa obecnie. Oddzielna tabela starszych aplikacji zachowuje dawniejsze wpisy,
których żądane etykiety wersji i statusy powodzenia nie stanowiły dowodu
wdrożenia artefaktu. Jej dawna ścieżka mutacji jest wyłączona zarówno w RPC, jak
i w konsoli; do wdrażania lub powrotu do poprzedniego wydania użyj przepływu
pracy opartego na wydaniach i stosach.

Obserwacje transferów podążają za wybranym projektem i stosem, łącznie z
zaimportowanymi konfiguracjami. Każdy wiersz pokazuje węzeł, aplikację, ostatnią
fazę oraz komunikat diagnostyczny. Sekcja **Szczegóły transferu** udostępnia
identyfikator operacji, czas obserwacji oraz ewentualny identyfikator wydania.
Nieaktualna lub przerwana obserwacja oznacza, że ukończenie operacji jest
nieznane. Starsze kontrolery mogą zwracać nieprzypisane obserwacje, które mają
oddzielną rozwijaną listę. Strona pobiera wyłącznie widoki, do których bieżący
użytkownik ma uprawnienia. CLI udostępnia te same obserwacje za pomocą polecenia
`omnitron stack progress`.

### Alerty {#alerts}

Otwórz **Alerty** w globalnej nawigacji, aby przeglądać alerty we wszystkich
przestrzeniach roboczych. Gdy pasek stanu wyświetla liczbę aktywnych alertów,
kliknij ją, aby przejść bezpośrednio do sekcji **Aktywne alerty** pod adresem
`/alerts#firing`. Działa to również z poziomu przestrzeni roboczej projektu.
Odnośnik na pasku stanu wymaga uprawnień do odczytu podsumowania alertów,
aktywnych alertów oraz reguł.

Powiadomienia systemowe i dźwiękowe korzystają z uprawnienia do odczytu
aktywnych alertów. Pierwszy pomyślny odczyt zapisuje alerty, które są już
aktywne. Kolejne alerty o poziomie istotności równym lub wyższym od wybranego w
**Ustawieniach** mogą wysyłać powiadomienia z dowolnej strony, w tym z karty
działającej w tle. Odebranie dostępu lub wylogowanie odrzuca oczekujące
odczyty. Nowo autoryzowana sesja zaczyna z własną listą aktywnych alertów.

Lista aktywnych alertów wyświetla do 100 najnowszych aktywnych alertów wraz z
ich poziomem istotności, komunikatem i czasem uruchomienia. Potwierdzony alert
pozostaje na liście do momentu jego rozwiązania. Jeśli alerty ustąpią przed
otwarciem odnośnika, sekcja poinformuje o braku aktywnych alertów. Potwierdzenie
alertu i edycja jego reguły wymagają odpowiednich uprawnień; aktualizacje oraz
usunięcia reguł przekazują optymistyczny parametr `expectedRevision`, dzięki
czemu równoczesne zmiany kończą się czystym błędem zamiast po cichu się
nadpisywać.

Ujednolicony panel **Powiadomienia** (zbudowany na komponencie
`NotificationCenter` z Prism) łączy powiadomienia o alertach i przepływach w
jednym kanale oraz synchronizuje prywatne potwierdzenia odczytu dla każdego
konta między kartami za pomocą `OmnitronAlerts.markNotificationsRead`,
`OmnitronFlows.markNotificationsRead` oraz zdarzenia push
`daemon.inbox_changed`. Okna dialogowe przeglądu korzystają z komponentu
`ReviewDialog` z Prism, dzięki czemu nagłówki i przyciski potwierdzenia
pozostają widoczne podczas przewijania długich list.

### Potoki {#pipelines}

Otwórz **Potoki**, aby edytować definicje, oraz **Uruchomienia**, aby sprawdzić kroki zarejestrowanego uruchomienia. Wybrana przestrzeń robocza filtruje definicje według ich bieżących celów, a uruchomienia według celów zapisanych w momencie przyjęcia; możesz wyszukiwać uruchomienia bezpośrednio i sprawdzać oryginalną nazwę automatyzacji każdego uruchomienia obok jego zakresu docelowego. Definicja z celami w kilku stosach pojawia się w każdej pasującej przestrzeni roboczej. Starsze potwierdzenie zawierające wyłącznie projekt pojawia się w widoku **Wszystkie stosy** dla tego projektu. Nieudane odczyty na dalszych stronach zachowują bieżącą wartość `page` w `AdminDataTable`, dzięki czemu przycisk **Poprzednia strona** pozostaje dostępny. W przypadku przerwanego uruchomienia użyj opcji **Sprawdź zdalne potwierdzenia**, aby zweryfikować cel, lub **Kontynuuj pozostałe kroki**, aby wznowić przejrzaną pracę.

### Ślady {#traces}

`/traces` to przeglądarka rozproszonych śladów o zasięgu systemowym, oparta na
`OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` oraz
`OmnitronTraces.getServiceMap`. Przejście z identyfikatora `traceId` we wpisie
dziennika otwiera i ładuje pasujące ślady bezpośrednio w jednym zapytaniu,
zachowując kontekst nawigacji. Lista śladów odpytuje `queryTraces` co 15 sekund
(zatrzymując odpytywanie, gdy otwarte jest okno szczegółów śladu; ręczne
odświeżanie jest dostępne przyciskiem na pasku narzędzi lub klawiszem `R`).

Filtruj listę ostatnich śladów (do 50 pasujących śladów, stronicowanych po 10
wierszy na stronę przez `AdminDataTable`) według pól **Usługa**, **Operacja** i
**Min. czas trwania (ms)** albo zresetuj wszystkie filtry jednym kliknięciem.
Wybranie wiersza śladu otwiera modalne okno **Szczegóły śladu** renderujące
**`TraceTimeline`**, które wyświetla dla każdego spanu usługę, operację,
względny pasek osi czasu, czas trwania oraz znacznik statusu `ok` / `error`.
Nad listą sekcja **Mapa usług** jest domyślnie zwinięta pod przełącznikiem; po
rozwinięciu uruchamia własne odpytywanie `getServiceMap` co 15 sekund i zestawia
w tabeli liczbę wywołań ze źródła do celu, średnie opóźnienie oraz odsetek
błędów (wyróżniany zawsze, gdy `row.errorRate > 0`).

### Węzły {#nodes}

`/nodes` — inwentarz węzłów floty. Dla każdego węzła:
- Status, nazwa hosta, znacznik czasu ostatniej widoczności.
- Pasek dostępności (90 dni zielonych, żółtych i czerwonych segmentów — oparty
  na `getUptimeBar`).
- Czas ostatniego zapisanego testu kondycji odświeża się razem ze statusem węzła, niezależnie od wolniejszej agregacji danych historycznych. Niedostępny odczyt historii zachowuje ostatnie dane i wyświetla ostrzeżenie.
- Test łączności SSH.
- Akcje dla węzła: opróżnienie (drain), usunięcie, edycja.
- Zmiana hosta, portu SSH, użytkownika lub metody uwierzytelniania węzła czyści wszelkie wprowadzone wersje robocze poświadczeń SSH i blokuje przycisk **Zapisz** do czasu jawnego wybrania klucza z listy lub hasła dla nowego celu; wykryte klucze nigdy nie są zaznaczane automatycznie. Zmiana nazwy węzła zachowuje zapisane poświadczenia. Zastąpienie zaszyfrowanego klucza wymaga podania nowego hasła klucza albo jawnego zaznaczenia opcji usunięcia zapisanego hasła klucza. Utrata dostępu do wykrywania kluczy czyści wyłącznie pola klucza i hasła klucza.
- **Diagnozuj** raportuje uczestnictwo w klastrze, niezdrowe aplikacje węzła (wygaszając nieaktualne testy gotowości zamiast przedstawiać dawne pozytywne wyniki jako bieżące) oraz operacje odbiorcy ogłaszane przez ten backend; filtry niezdrowych węzłów zachowują fokus podczas sprawdzania diagnostyki w wybranym zakresie. Brak dowodów uczestnictwa ze starszego demona jest wyświetlany jako stan nieznany.

W sekcji **Węzły → Zarządzane aktualizacje backendów** administrator wybiera
kompilację oraz kolejność serwerów. **Przygotuj z katalogu kontrolera**
rozprowadza pasujące zapieczętowane środowisko uruchomieniowe na każdy serwer.
Przygotowanie od razu zwraca odnośnik i pokazuje postęp kwalifikacji, bieżący
licznik czasu, znaczniki **Aktualne podczas weryfikacji wstępnej** oraz
`preflightSelectionRevision` w sekcji **Szczegóły właściciela i wycofywania**.
Przed wybraniem **Zastosuj przejrzany plan** przejrzyj kandydata, właściciela
oraz cel wycofania dla każdego serwera. Powtórzone lub puste parametry URL
`?rollout=` są odrzucane z opcją resetu **Najnowsze wdrożenie**; zabezpieczenie
oparte na `sessionStorage` dla danej karty oraz blokadzie żądań w toku
uniemożliwia zduplikowane kliknięcia planowania/zastosowania podczas
uzgadniania stanu, odrzuca nieaktualne lub wsteczne potwierdzenia
(`discardSuperseded`), udostępnia kontrolki **Sprawdź status** i **Śledź
żądanie** oraz automatycznie odświeża tabelę węzłów, gdy wdrożenie osiągnie
stan końcowy. Przeglądający mogą ponownie otworzyć potwierdzenie, aby sprawdzić,
co zostało ukończone i gdzie wykonanie się zatrzymało. Informacje o
przygotowywaniu artefaktów, poleceniach CLI i odzyskiwaniu znajdziesz w
[przekazywaniu floty](./backend-handoff.md#upgrade-a-fleet-of-managed-backends).

### Kopie zapasowe {#backups}

Otwórz **Infrastruktura → Kopie zapasowe** (`/backups`, zasięg systemowy), aby
sprawdzać pokrycie kopiami zapasowymi, wpisy archiwów i potwierdzenia operacji
bez wykonywania mutacji. Strona wymaga co najmniej jednego z uprawnień:
`OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` lub
`OmnitronBackups.listOperations`. Zarówno **Kopie zapasowe**
(`/backups?tab=archives|operations`), jak i **Ustawienia**
(`/settings?tab=sessions|security|notifications`) obsługują adresy URL z
parametrem `?tab=` możliwe do zapisania w zakładkach, historię przeglądarki
Wstecz/Dalej oraz przełączenie uwzględniające uprawnienia; **Ustawienia** ładują
aktywne sesje na żądanie. Każda karta ładuje się niezależnie po otwarciu, ma
przycisk ręcznego odświeżania (**Odśwież**) i ukrywa poprzednie wiersze w razie
niepowodzenia odczytu:

- **Pokrycie** (`getBackupStatus`): ostrzeżenia o wstrzymaniu przyjmowania lub
  niepotwierdzonych operacjach, skonfigurowane harmonogramy (następne
  uruchomienie, wynik ostatniego przebiegu, liczba błędów, pominięć i
  wykluczeń), zaplanowane wykluczenia oraz pokrycie dla poszczególnych stosów.
- **Archiwa** (`listBackups`): tabela z możliwością wyszukiwania według źródła,
  bazy danych, zasobnika lub identyfikatora archiwum wraz z datą UTC i
  rozmiarem, wyraźnie oznaczająca starsze niezapisane źródła oraz zakres treści
  obiektów.
- **Operacje** (`listOperations`): oczekujące i przejrzane potwierdzenia kopii
  zapasowych oraz przywracania, w tym identyfikatory operacji oraz stany
  `Reviewed · outcome still unknown`.

Wyświetlane wpisy archiwów i nazwy harmonogramów pochodzą z indeksu kontrolera;
nie potwierdzają one osiągalności miejsca docelowego ani gotowości do
przywrócenia danych. Do wykonywania mutacji i odzyskiwania operacyjnego użyj
polecenia [`omnitron backup`](./cli.md#backups).

### Projekty {#projects}

`/projects` to rejestr projektów o zasięgu systemowym, odświeżany co 15 sekund,
gdy karta jest widoczna, i odzwierciedlany w przełączniku przestrzeni roboczej w
nagłówku. Wyszukuj zarejestrowane projekty po nazwie lub ścieżce; każda karta
wyświetla nazwę wyświetlaną projektu i jego identyfikator w rejestrze, liczbę
aktywnych stosów w porównaniu z łączną liczbą zarejestrowanych (z podziałem na
główne i zaimportowane źródła konfiguracji), bezwzględną ścieżkę katalogu,
włączone stosy oraz czas od rejestracji; wybranie karty otwiera przestrzeń
roboczą tego projektu. Edycje rejestracji chronią przed nieaktualnymi przeglądami
w przypadku równoczesnych zmian metadanych projektu.

Dostępne akcje zależą od uprawnień `OmnitronProject`:

- **Utwórz projekt** (`reviewProjectCreation` i `createProject`) — generuje
  szkielet przejrzanego projektu startowego.
- **Dodaj istniejący projekt** (`addProject`) — rejestruje istniejący katalog
  repozytorium zawierający konfigurację Omnitron (po podglądzie za pomocą
  `omnitron init --existing --check`).
- **Importuj stosy** (`importConfiguration`) — dołącza konfiguracje stosów z
  podkatalogów do wybranego projektu.
- **Ustawienia projektu** (`updateProject`) — aktualizuje zarejestrowaną ścieżkę
  repozytorium i wyświetla listę dołączonych konfiguracji stosów.
- **Usuń rejestrację** (`removeProject`) — wyrejestrowuje projekt bez usuwania
  jakichkolwiek plików ani zachowanych zasobów na dysku, pokazując przyczyny
  blokady (w tym `runningStacks > 0`), gdy usunięcie jest zablokowane.

### System {#system}

Otwórz `/system`, aby sprawdzić hosta, na którym działa daemon. Pole **Host** wybiera połączonego daemona lub zarejestrowany węzeł sieci mesh, gdy Twoja rola zezwala na zdalne odczyty. Wybrany węzeł i karta szczegółów są zapisywane w adresie URL. Każdy odczyt identyfikuje raportującego hosta, czas zebrania danych oraz czas trwania. Tryb **Na żywo** odpytuje co pięć sekund, gdy karta jest widoczna. Wstrzymaj go, aby porównać wartości, lub użyj przycisku **Odśwież migawkę systemu**, aby wykonać pojedynczy odczyt.

W Omnitron 0.4.15 przycisk **Sprawdź pamięć masową** otwiera odczyty sprzętowe, gdy wybrany host zgłasza usterkę. Na karcie **Pamięć masowa** stan sprzętu oraz pojemność systemu plików pozostają widoczne niezależnie od siebie. Możesz sprawdzić, ile składowych lustra jest zsynchronizowanych, nawet gdy system plików ma dużo wolnego miejsca. Zobacz [Diagnozowanie zdegradowanego lustra](diagnostics.md#host-storage-health).

Kontroler prosi wybrany węzeł o jego własną migawkę za pośrednictwem uwierzytelnionej sieci mesh. Obie strony muszą obsługiwać ten odczyt. Jeśli starszy węzeł odrzuci poświadczenie sieci mesh, strona wskazuje nazwę węzła oraz uprawnienie wymagające sprawdzenia. Użytkownik z rolą viewer może wybrać węzeł. Poświadczenie węzła może odpowiadać wyłącznie za własnego hosta.

Obciążenie CPU, pamięć zadeklarowana (committed), najbardziej zapełniony punkt montowania oraz przepustowość sieci są prezentowane we wspólnym, zwięzłym podsumowaniu. Karta **Przegląd** zawiera czas działania (uptime) hosta i daemona, zużycie pamięci procesu, raportowaną kompilację oraz rozwijane obciążenie poszczególnych rdzeni. Karta **Pamięć masowa** wyświetla wszystkie raportowane punkty montowania według stopnia wykorzystania wraz z liczbą dostępnych bajtów. Karta **Sieć** wymienia raportowane interfejsy zewnętrzne wraz z obiema rodzinami adresów IP i szybkością łącza. Na zaktualizowanych peerach szybkość transferu agreguje ruch z aktywnych interfejsów zewnętrznych, gdy tylko dostępne są próbki. Starsze peery raportują swój pierwotny zakres próbkowania sieci.

Częściowa migawka wymienia każdy brakujący kolektor oraz powód jego braku. Niedostępny peer zachowuje swój ostatni odczyt wraz z ostrzeżeniem. Przełączenie hosta czyści poprzedni odczyt. Migawka starsza niż 15 sekund jest oznaczana jako nieaktualna. Zdalny zegar wyprzedzający lokalny o ponad 15 sekund jest raportowany osobno. CLI i agenci mogą uzyskać tę samą migawkę za pomocą polecenia `omnitron --json system --node <id>`.

### Kreator dashboardów {#dashboard-builder}

Otwórz `/dashboard-builder`, wybierz dashboard, a następnie kliknij **Edytuj układ**. Przycisk **Dodaj panel** pozwala wybrać liczbę aplikacji i sumaryczne zużycie zasobów, zachowaną historię obciążenia CPU lub pamięci, awarie i restarty, środowisko uruchomieniowe kontrolera lub aktywne alerty. Ustaw tytuł, szerokość oraz opcjonalną dokładną nazwę aplikacji. Panel aplikacji podąża za wybranym projektem i stosem. Panele kontrolera jawnie określają swój zakres.

Użyj opcji panelu, aby go edytować, przesunąć wcześniej lub później (w tym za pomocą
bezpośredniego przenoszenia z klawiatury z ochroną przed konfliktami przy równoczesnej edycji układu) albo
go usunąć. Wszystkie te akcje są dostępne z poziomu klawiatury. Na wąskich ekranach karty układają się w pojedynczą kolumnę. Akcja **Dane** na wykresie otwiera dokładne obserwacje stojące za wykresem. Wykresy historyczne korzystają z zachowanych próbek z ich oryginalnymi znacznikami czasu. Brakujące próbki pozostawiają luki. Niedostępne źródło lub brak uprawnień są sygnalizowane na odpowiednim panelu. Nieudane żądanie pobrania alertów nie może zamienić się w zerową liczbę.

Gdy tryb **Na żywo** jest wstrzymany, wybór innego źródła danych lub okna historycznego wykonuje pojedynczy odczyt. Przycisk **Odśwież** żąda kolejnej obserwacji.

**Opcje dashboardu → Ustawienia** zmienia nazwę, interwał odświeżania i okno historyczne. **Nowy dashboard** tworzy pustą tablicę. **Duplikuj** tworzy niezależny układ. **Eksportuj układ** i **Importuj układ** przenoszą wersjonowany plik JSON między przeglądarkami. Import weryfikuje układ i tworzy osobny dashboard. Zmiany układu są zapisywane w tej przeglądarce. Jeśli magazyn przeglądarki odrzuci zapis, wyeksportuj układ sesji przed zamknięciem. Dokument zawiera definicje paneli i filtry. Pomiary oraz uprawnienia pochodzą z odbierającej konsoli.

### Ustawienia {#settings}

Strona `/settings` udostępnia cztery karty Prism do obsługi zalogowanego konta oraz lokalnych w przeglądarce
preferencji alertów:

- **Ogólne** — wyświetla profil bieżącego konta (nazwę użytkownika, wyświetlaną nazwę,
  rolę, identyfikator użytkownika) wraz z kartą **Środowisko uruchomieniowe backendu** (`BackendRuntimeCard`).
- **Bezpieczeństwo** — samodzielna zmiana hasła walidowana po stronie klienta za pomocą
  `consolePasswordError` przed wywołaniem `OmnitronAuth.changePassword`.
- **Sesje** — wyświetla listę aktywnych sesji z `OmnitronAuth.getActiveSessions`,
  oznacza sesję `current`, unieważnia pojedyncze sesje inne niż bieżąca przez
  `OmnitronAuth.signOut` oraz udostępnia przycisk **Unieważnij wszystkie pozostałe**, gdy aktywna jest więcej niż jedna
  inna sesja.
- **Powiadomienia** — lokalne w przeglądarce (`localStorage`) przełączniki powiadomień
  pulpitowych (proszące przy włączeniu o uprawnienie `Notification` przeglądarki), alertów
  dźwiękowych oraz minimalnego progu ważności (`ALERT_SEVERITIES`: `info`,
  `warning`, `critical`).

Wybór motywu (**Jasny**, **Ciemny**, **Użyj motywu systemowego**) znajduje się w menu
**Konto** w nagłówku, a nie na osobnej karcie ustawień.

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
usuwa go i wywołuje `OmnitronAuth.signOut({ sessionId })`. Metody
`signIn`, `validateToken`, `validateSession`, `refreshSession` oraz `signOut` deklarują anonimowy dostęp na poziomie transportu. Identyfikatory sesji pozostają poświadczeniami na okaziciela (bearer credentials); uwierzytelnione wylogowanie dodatkowo sprawdza właściciela sesji.

## RBAC w interfejsie użytkownika {#rbac-in-the-ui}

Aplikacja webowa korzysta z trzech ról ludzkich daemona (`viewer`, `operator`, `admin`) za pośrednictwem `OmnitronAccess.describe()`. Odpowiedź jest budowana na podstawie aktywnych dekoratorów RPC i reguł autoryzacji. W przeglądarce nie ma niezależnie utrzymywanej macierzy ról.

| Obszar | Zachowanie |
| --- | --- |
| Nawigacja i chronione strony | Wyświetlane tylko wtedy, gdy przyznano odpowiadającą im metodę odczytu (`/audit` wymaga zarówno `OmnitronAudit.available`, jak i `OmnitronAudit.list`; projektowa strona `/pipelines` wymaga `OmnitronPipelines.listWorkspace`; `/backups` wymaga dowolnego uprawnienia odczytu `OmnitronBackups`) |
| Kontrolki mutacji i okna dialogowe | Ukrywane, gdy brakuje odpowiadającego im uprawnienia RPC |
| Dostęp | Wyświetla uprawnienia do metod przyznane bieżącemu kontu; kontrolki kont administratora wymagają własnych uprawnień |
| Przestrzeń robocza SSH | Wyłącznie dla administratora, z bieżącą weryfikacją sesji i własności przy każdej operacji |
| Ustawienia | Preferencje bieżącego konta/sesji oraz zmiany hasła |

`useAccess()` i `Can` wykorzystują typowane uprawnienia `service.method`; `AccessBoundary` używa punktu wejścia uwierzytelniania Prism wyłącznie w trybie strażnika (guard-only). Brak weryfikacji lub jej niepowodzenie nie przyznaje żadnych uprawnień. Daemon niezależnie egzekwuje uprawnienia dla każdego żądania. Ograniczenia i punkty rozszerzeń opisano w dokumencie [Dostęp do konsoli](./access.md).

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

Kanały są walidowane względem `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'` itd. — nieznane nazwy zwracają `400 Bad Request`), a `unsubscribe()` nie przyjmuje argumentów, ponieważ zwalnia subskrypcję wywołującego peera. Konsola używa dwóch transportów dla jednego API Netron. Typowane wywołania, takie jak `OmnitronLogs.queryLogs` i `OmnitronNodes.getKernelRollout`, korzystają z transportu HTTP pod ścieżką `/netron/` (odróżniając niejednoznaczne zerwania transportu od potwierdzonych niepowodzeń za pomocą `isLostRpcAcknowledgement` z `@omnitron-dev/omnitron/dto/services`). Zdarzenia push korzystają z transportu WebSocket pod adresem `/ws`. Przeglądarka uwierzytelnia swojego peera Netron i subskrybuje zdarzenia przez `OmnitronEvents`.

Aplikacja webowa subskrybuje zdarzenia za pośrednictwem pojedynczego klienta `DaemonWsClient`
(`src/netron/ws-client.ts`), który zasila współdzielony magazyn zdarzeń czasu rzeczywistego.
Pasek stanu utrzymuje subskrypcję przez cały czas działania uwierzytelnionej konsoli,
w tym przy bezpośrednim wejściu na strony Dostęp, Pliki lub Terminal. Subskrypcje stron współdzielą
to samo połączenie; opuszczenie strony nie rozłącza paska stanu.

**Na żywo** oznacza, że zarówno uwierzytelnienie, jak i subskrypcja zdarzeń zakończyły się powodzeniem.
**Odpytywanie** oznacza, że mechanizm push jest niedostępny, a aktualizacje są dostarczane za pomocą ograniczonego odpytywania.
Zwolnienie ostatniego konsumenta natychmiast resetuje stan połączenia; wcześniej
połączona strona nie może pozostawić po sobie nieaktualnego wskaźnika Na żywo. Wylogowanie i unieważnione
sesje zamykają swoje subskrypcje. Zasady te obowiązują każdą uprawnioną rolę.

## Tryby budowania i uruchamiania {#build--run-modes}

### Tryb deweloperski {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Klient RPC używa względnego `baseUrl`, więc serwer deweloperski Vite
pośredniczy w połączeniach do daemona (zobacz `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP daemona) oraz `/ws` → transport WebSocket Netron
daemona na porcie `:9802`. Daemon musi być już
uruchomiony (`omnitron up`).

Serwer deweloperski celowo działa na porcie `9810`, poza zakresem `9800`–`9803`.
Wcześniej próbował zająć port `9802` — port WebSocket daemona — przez co
nie mógł uruchomić się, gdy działał daemon, z którym miał się komunikować,
a jego własne proxy `/ws` wskazywało na samego siebie. Zaloguj się za pomocą tego samego konta, którego używasz w
kompilacji produkcyjnej — migracja `001_initial_schema` przy pierwszym uruchomieniu daemona tworzy pojedynczego
użytkownika `admin` z hasłem `admin`, a hasło
musi zostać zmienione w sekcji Ustawienia → Bezpieczeństwo przed udostępnieniem usługi na zewnątrz. Podczas uruchamiania konsola przełącza się na interfejs loopback, dopóki te domyślne poświadczenia pozostają w użyciu. Węzeł master odrzuca publiczną rejestrację TCP/HTTP/WebSocket do czasu, aż weryfikacja poświadczeń potwierdzi, że domyślne poświadczenia nie są już akceptowane; niedostępność weryfikacji również blokuje publikację.

### Budowanie produkcyjne {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Skompilowany pakiet trafia do katalogu `webapp/dist/`. **Nie** jest on serwowany
bezpośrednio przez daemona — `omnitron webapp start` uruchamia kontener
`omnitron-nginx`, który montuje `dist/`, serwuje go na porcie
`:9800` i przekazuje przez reverse proxy `/netron/*` do nasłuchującego portu HTTP daemona
(`:9801`) oraz `/ws` do jego transportu WebSocket (`:9802`).

Działający kontener nginx może odczytywać ten katalog bezpośrednio. Aby przeprowadzić walidację
w trakcie obsługi ruchu przez konsolę, użyj [izolowanego budowania](#publishing-console-updates)
z katalogu głównego repozytorium Omni. Katalog wyjściowy musi być nowy.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktywuj backend i frontend razem, gdy zmiana dodaje usługi RPC.
Usługi `OmnitronAccess` i `OmnitronTerminal` są rejestrowane podczas uruchamiania węzła master;
samo skopiowanie zasobów przeglądarki nie może ich aktywować. Zaplanuj restart daemona z uwzględnieniem
nadzorowanych obciążeń, zweryfikuj nowe usługi przez CLI, a następnie przełącz
serwowane zasoby. Zachowaj poprzedni frontend, aby umożliwić wycofanie zmian (rollback).

Przed restartem zapisz status każdej aplikacji oraz stan jej procesów potomnych,
a nie tylko łączną liczbę aplikacji w stanie online. Sprawdź, czy pliki wykonywalne kodu natywnego nadal istnieją,
czy zainstalowany graf zależności rozwiązuje zamierzoną instancję Titan oraz
czy kontrole niezmiennego środowiska uruchomieniowego kończą się powodzeniem. Długo działające procesy mogą pozostawać sprawne
nawet po tym, jak ich zależności na dysku stały się niekompatybilne ze świeżym uruchomieniem.

Zachowaj poprzedni backend, frontend, konfigurację, spójną migawkę bazy
danych, pliki blokady (lockfile) oraz rzeczywiste artefakty zależności. Sama rewizja źródeł ani
manifest skrótów nie wystarczą do odtworzenia niezarchiwizowanego środowiska uruchomieniowego z powiązaniami deweloperskimi.
Nie zastępuj starego skrótu integralności eksperymentu, aby dopuścić nowe zależności;
zarejestruj odrębną kontynuację i zachowaj jej poprzednie wyniki.

Po aktywacji zweryfikuj efektywne uprawnienia za pomocą `omnitron access show`,
porównaj każdy wcześniej działający proces ze stanem wyjściowym i sprawdź kondycję
aplikacji oprócz samego statusu procesu. Przetestuj widoki ról admin, operator i viewer,
unieważnianie sesji oraz niezależnie zweryfikowane połączenie SSH. Upewnij się, że
zmiany zaufania i zdarzenia cyklu życia terminala pojawiają się w sekcji Audyt. Po weryfikacji usuń tymczasowe
konta testowe i zamknij testowe powłoki.

### Otwieranie aplikacji webowej {#open-the-webapp}

| Polecenie | Efekt |
| ------- | ------ |
| `omnitron webapp build` | Kompiluje pakiet (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Uruchamia kontener `omnitron-nginx` serwujący pliki statyczne i bramę (`-f`/`--force` tworzy go od nowa) |
| `omnitron webapp stop` | Zatrzymuje i usuwa kontener nginx |
| `omnitron webapp status` | Raportuje, czy kontener konsoli działa / jest sprawny |
| `omnitron webapp open` | Otwiera działającą aplikację webową w przeglądarce systemowej (najpierw ją uruchamia, jeśli jest zatrzymana) |

Wszystkie polecenia cyklu życia konsoli obsługują flagę `--json` zwracającą jeden ustrukturyzowany wynik
bez tekstowych komunikatów o postępie. Nieudana operacja następcza po udanym uruchomieniu jest raportowana jako
`outcome: "applied"`, zamiast sugerować, że konsola została ponownie zatrzymana.
Użyj polecenia `omnitron --json webapp status`, aby sprawdzić zaobserwowany stan kontenera;
zobacz [Wyjście CLI i wyniki cyklu życia](./cli.md#webapp-console-ui).

## Przełącznik projektów {#project-switcher}

Nagłówek wyświetla obszar roboczy wskazany w bieżącym adresie URL. Aby wrócić do wcześniejszego projektu, użyj menu obszaru roboczego. Otwarcie linku do innego projektu przenosi do właściciela zasobu — także w nowej karcie. Przycisk Wstecz w przeglądarce przywraca poprzedni adres wraz z jego filtrem stosu.

## Puste i niedostępne dane {#empty--error-states}

Zakończona inwentaryzacja bez żadnych wpisów wyświetla stan pusty. Niepowodzenie
początkowego odczytu wyświetla odpowiedni błąd i akcję ponowienia próby. Gdy
odświeżenie nie powiedzie się po wcześniejszym udanym odczycie, strony zachowujące
ostatnią obserwację oznaczają ją jako nieaktualną. Odmowa dostępu czyści
chronione odczyty w danym widoku. Spóźniona odpowiedź z poprzedniego widoku nie
może ponownie go zapełnić. Przed ponowieniem próby sprawdź bieżący obszar roboczy
oraz uprawnienia.

## Charakterystyka wydajności {#performance-characteristics}

- **Podział kodu** — każda strona jest ładowana przez `React.lazy`.
- **HMR** — Vite + SWC; natychmiastowe przeładowania w trybie deweloperskim.
- **Odpytywanie + push** — strony cyklicznie odpytują demona, a współdzielony
  magazyn czasu rzeczywistego `zustand` nakłada zdarzenia wysyłane w trybie push;
  brak warstwy pamięci podręcznej TanStack/React Query. Hooki `usePolledResource`
  i `usePollingEffect` podpinają odpytywanie w `useLayoutEffect` (aktualizując
  referencje do wywołań zwrotnych dopiero po zatwierdzonych renderach), dzięki
  czemu React `<Suspense>` odłącza timery i wstrzymuje odczyty w tle, gdy widok
  jest zawieszony lub ukryty, a zamontowane czytniki inwentaryzacji pozostają
  dostępne podczas odpytań w fazie layout.
- **WebSocket** dla subskrybentów `OmnitronEvents` — jedno gniazdo
  `DaemonWsClient` na kartę.

## Dodawanie nowej strony {#adding-a-new-page}

1. Umieść stronę w `src/pages/` i zarejestruj jej leniwie ładowaną trasę w `src/routes/index.tsx`.
2. Zadeklaruj zakres systemowy lub projektowy strony, wymagane uprawnienia RPC oraz obsługę filtra stosu w `src/routes/navigation.tsx`. Pasek boczny, paleta poleceń i strażnik tras odczytują tę samą definicję. Do linków prowadzących do zasobów używaj współdzielonego kreatora adresów URL obszaru roboczego.
3. Wykonuj odczyty przez typowaną usługę Netron w `src/netron/client.ts`. Dla danych projektu ponownie wykorzystuj współdzieloną inwentaryzację, a dla niezależnie odświeżanych odczytów — hook `usePolledResource`.
4. Przetestuj bezpośrednie wejście na stronę, przełączanie obszaru roboczego oraz rolę o najmniejszych uprawnieniach, która może z niej korzystać.

## Antywzorce {#anti-patterns}

- **Przechowywanie sekretów w `localStorage`.** Trzymaj tam wyłącznie token
  uwierzytelniający; właściwym miejscem na prawdziwe sekrety jest
  `OmnitronSecrets` po stronie demona.
- **Odpytywanie zamiast subskrypcji.** Jeśli `OmnitronEvents` już emituje
  daną zmianę, skorzystaj z niego — oszczędza to demonowi wielu
  wywołań RPC.
- **Omijanie `AuthGuard`.** Każda chroniona trasa powinna znajdować się
  wewnątrz wrappera `<AuthGuard>`; doraźne sprawdzanie uprawnień na
  poszczególnych stronach prowadzi do rozbieżności.
- **Bezpośrednie wywoływanie demona przez `fetch`.** Korzystaj z typowanych
  obiektów proxy usług z `src/netron/client.ts` — przekazują one token
  bearer i zapewniają pełne typowanie end-to-end na podstawie DTO demona.

## Administracja SSH i rolami {#ssh-and-role-administration}

[Obszar roboczy SSH](./terminal.md) udostępnia niezależne karty terminala, widok podzielony, wyszukiwanie, podgląd wklejanej zawartości oraz współdzielony cykl życia CLI/backendu przez Xec. Jest ładowany leniwie i po pierwszym użyciu pozostaje zamontowany podczas nawigacji.

[Dostęp](./access.md) prezentuje każdej ludzkiej roli politykę działającego demona. Administratorzy mogą tworzyć konta, zmieniać role oraz unieważniać sesje. Zmiany kont i odpowiadające im wpisy audytu są zatwierdzane razem; zapytania do katalogu kont nigdy nie zwracają skrótów haseł ani sekretów drugiego składnika.

## Kompaktowa nawigacja i przewijanie {#compact-navigation-and-scrolling}

Strony Console korzystają z pojedynczej ścieżki nawigacyjnej (breadcrumbs) do określania lokalizacji i przechodzenia między widokami. Ukryty nagłówek pierwszego poziomu oraz tytuł karty przeglądarki zachowują nazwę strony na potrzeby dostępności. Elementy nadrzędne ścieżki używają routingu po stronie klienta, dzięki czemu przechodzenie między sekcjami zachowuje zamontowane obszary robocze i ich sesje SSH. Akcje strony pozostają obok ścieżki, a nagłówki w treści nadal identyfikują karty i podsekcje.

Aktywny element paska bocznego wskazuje sekcję, do której należy otwarty zasób. Nadrzędne elementy ścieżki prowadzą do inwentaryzacji, które operator może odczytać. Przycisk Wstecz w przeglądarce przywraca stronę odsyłającą z jej oryginalnym obszarem roboczym i filtrem.

Powłoka aplikacji zajmuje całe dostępne okno przeglądarki. Jej nagłówek, nawigacja i pasek stanu pozostają w obrębie okna, podczas gdy zwykłe strony przewijają się w obszarze głównym. Panele SSH i płótno topologii mają własne wewnętrzne przewijanie. Na wąskich ekranach pasek stanu stopniowo ukrywa drugorzędne szczegóły, zachowując informacje o stanie połączenia i aplikacji. Tokeny motywu Prism dostarczają kolory tła, tekstu, kursora i zaznaczenia terminala.


### Informacja zwrotna dla operacji {#feedback-for-operations}

Działania uruchamiane przez użytkownika reagują natychmiast w miejscu wywołania.
Współdzielony komponent `OperationStatus` w Console wyświetla nazwę operacji,
odpowiedni kontekst oraz czas oczekiwania, a przyciski ładowania MUI zapobiegają
wielokrotnym wysłaniom. Po dziesięciu sekundach status wyraźnie informuje, że
operacja nadal czeka na potwierdzenie. Są to wskaźniki oczekiwania, a nie
szacunki postępu. Czytniki ekranu otrzymują status operacji bez odczytywania
aktualizacji co sekundę; preferencje ograniczonego ruchu są respektowane.

Z tego mechanizmu korzystają: łączenie i zamykanie SSH, otwieranie i zapisywanie
plików, sterowanie transferami, zmiany kont i ról, importowanie stosów,
odczyty/plany/zmiany topologii, zapisywanie definicji automatyzacji, czyszczenie
wydań oraz ręczne odświeżanie węzłów. Błędy pozostają w oknie dialogowym lub
obszarze roboczym, z którego wywołano operację. Mutacje nie są ponawiane
automatycznie. Przekroczenie limitu czasu żądania nie może być przedstawiane jako
dowód, że zdalna operacja nie powiodła się lub została anulowana.

Podczas odświeżania w tle bieżący autoryzowany widok może zachować ostatni udany
odczyt. Jawne odświeżenie pokazuje własny stan oczekiwania. Transfery zachowują
postęp bajtów/plików przekazywany przez demona; wysyłanie oczekujące na
publikację nie oznacza zakończenia tylko dlatego, że przesłano już wszystkie bajty.

Kontrakt projektowy każdej nowej akcji jest taki sam: natychmiastowe
potwierdzenie przyjęcia, rzetelny stan oczekiwania, potwierdzony wynik albo błąd
wskazujący dalsze kroki oraz szczegóły na żądanie. Główną informację zwrotną
umieszczaj przy kontrolce inicjującej akcję; unikaj powielonych banerów i okien
dialogowych. Nieznany stan zakończenia jest osobnym stanem — nigdy sukcesem ani
sztucznie wyliczonym procentem. Fokus klawiatury i dostępne komunikaty o statusie
stanowią część samej akcji, a nie dodatkowy tryb interakcji.

CLI i agenci muszą otrzymywać te same kategorie wyników oraz identyfikatory
diagnostyczne co Console. W HTTP RPC stabilne numeryczne kody błędów rozróżniają
odmowę dostępu (403), utratę tożsamości (401), konflikty (409) oraz niedostępność
autorytetu (503). Ani spinner, ani angielski komunikat błędu nie stanowią
kontraktu automatyzacji.

### Odczytywanie rozwiniętego zdarzenia dziennika {#reading-an-expanded-log-event}

Rozwinięte zdarzenie kontynuuje zaznaczony wiersz na jednej powierzchni, z wąskim
akcentem poziomu oraz wyrównanym kontekstem oddzielonym cienkimi liniami.
Wielowierszowe komunikaty zachowują podziały wierszy, a długie tokeny zawijają
się w obrębie okna widoku. W wąskich oknach komunikat przenosi się pod znacznik
czasu, nazwę aplikacji i poziom, a pola metadanych układają się jedno pod drugim.

Naciśnięcie **Enter** lub **Spacji** na wierszu rozwija zdarzenie. **Escape**
zwija je i przywraca fokus do kontrolki rozwijania. Pola aplikacji, czasy
zdarzenia i przechwycenia, strumień źródłowy, ślad (trace) i etykiety pozostają
czytelne bez otwierania karty JSON. **Surowe zdarzenie** pokazuje pełny oryginalny
rekord, w tym sekwencję przechwycenia i metadane odbioru. **Kopiuj JSON** kopiuje
ten rekord, a w razie błędu schowka udostępnia tekst możliwy do zaznaczenia.

### Tabele, filtry i nakładki {#tables-filters-and-overlays}

Współdzielone komponenty Prism `Table` i `AdminDataTable` zamykają poziome
przewijanie wewnątrz `TableViewport`. Ustaw fokus na nazwanym regionie tabeli, aby
przewijać ją klawiaturą; wiersze z `onRowClick` obsługują również klawisze Enter
i Spacja bez przechwytywania zagnieżdżonych linków ani przycisków. Paginacja
pozostaje poza przewijanymi wierszami i dostosowuje układ, gdy jej kontener jest
wąski. `maxHeight` ogranicza wysokość wierszy, a nie paginacji. Console nadaje
szerokim tabelom operacyjnym minimalną czytelną szerokość zamiast ściskać ich
kolumny w oknie.

Audyt to dostępna wyłącznie dla administratorów historia działań płaszczyzny
sterowania ze wszystkich projektów; przełącznik obszaru roboczego jej nie zawęża.
Filtry zasobu, akcji i aktora są jawne. Każdy wiersz pokazuje zwięzły znacznik
czasu, akcję, wynik i aktora. Rozwiń wiersz kliknięciem, klawiszem Enter lub
Spacją, aby odczytać dokładny czas, zasób, pochodzenie oraz ustrukturyzowane
szczegóły za pomocą tego samego komponentu renderującego pola co w dziennikach
aplikacji. Escape zwija szczegóły. Długie identyfikatory zawijają się wewnątrz
wiersza.

Odznaki aktorów zachowują rozróżnienie między **Klientem lokalnym**
(`omnitron-local`, CLI lub MCP dopuszczone przez prywatne gniazdo Unix),
**Systemem** (własne działanie demona), **Usługą** (inny podmiot płaszczyzny
sterowania) oraz **Użytkownikiem** (konto Console). Pełna zapisana tożsamość
pozostaje dostępna w szczegółach; odznaka nie wymyśla nazwy użytkownika ani nie
łączy odrębnych podmiotów.

**Załaduj starsze** zamraża widoczną stronę i podąża za identyfikatorem ostatniego
wpisu. Serwer rozstrzyga równe znaczniki czasu według ID i porównuje je wewnątrz
PostgreSQL, dzięki czemu mniejsza precyzja znaczników czasu w JavaScript nie może
pominąć rekordów. **Wznów** lub **Odśwież** przywraca najnowszą stronę. Usunięty
kursor wymaga odświeżenia; niedostępna historia nie jest przedstawiana jako pusty,
poprawny dziennik. Ustrukturyzowane szczegóły mają ograniczenie rozmiaru, a dane
uwierzytelniające są maskowane zarówno przy zapisie, jak i przy odczycie — w tym
zagnieżdżone tablice ze starszych rekordów. Historyczne symbole zastępcze
`[object]` nie pozwalają odzyskać informacji, które nigdy nie zostały zapisane.

Widok Dostęp używa kompaktowego menu akcji konta, zwijanego zestawienia ról
oraz wyszukiwarki uprawnień z możliwością wyczyszczenia i jawnym stanem braku
wyników. Uprawnienia nadal pochodzą z demona; zmiana układu wizualnego nie
modyfikuje polityki.

Formularze i menu dziedziczą nadpisania MUI z Prism. Okna dialogowe wypełniają
małe okna widoku z użyciem `100dvh`; ich zawartość się przewija, a przyciski
akcji pozostają dostępne. Długie etykiety menu się zawijają, pary pól formularzy
układają się jedno pod drugim w wąskich oknach, a drugorzędne akcje konta po
zamknięciu przywracają fokus klawiatury do elementu wyzwalającego. Aby
zweryfikować operację, otwórz okno potwierdzenia; samo otwarcie menu lub
formularza nie wykonuje jej.

Wybór obszaru roboczego korzysta z tego samego menu MUI i odstępów Prism co akcje
wierszy, kontrolki Select i menu kontekstowe. Grupy w menu mają symetryczne
odstępy wokół separatorów, a menu przewija się w obrębie okna widoku jako
pojedynczy region klawiatury. Klawisze strzałek przenoszą fokus między pozycjami;
Home i End przechodzą do jego krańców. **Dodaj projekt** otwiera istniejący
formularz rejestracji i jest dostępne wyłącznie z uprawnieniem
`OmnitronProject.addProject`; otwarcie formularza niczego nie rejestruje.

Wszystkie testy Console uruchamia polecenie `pnpm --dir apps/omnitron/webapp test`.
W jego zakres wchodzą katalog `test/webapp` oraz testy umieszczone obok kodu w
`webapp/src` — z użyciem tych samych aliasów co zestaw pakietu, łącznie z
rzeczywistymi punktami połączeń węzłów topologii.

Console przekazuje współdzielony obiekt `omnitronTheme` z Prism do `PrismProvider`.
Motyw dostarcza jasne i ciemne powierzchnie, geometrię komponentów oraz stany
interakcji.

## Obszar roboczy automatyzacji {#automation-workspace}

Administratorzy korzystają z **Pipelines**, aby edytować zależności zadań, wybierać cele wykonania i sprawdzać dokładną definicję przed uruchomieniem przebiegu. Otwórz zapisany przebieg, aby obejrzeć jego kroki i wynik. [Wykonywanie i odzyskiwanie pipeline'ów](./automation.md)

**Flows** łączy źródła, decyzje i wyjścia. Administrator może przetestować przykładowe zdarzenie i sprawdzić proponowany efekt przed aktywacją grafu w wybranym obszarze roboczym. [Tworzenie przepływu zdarzeń](./flows.md)

**Agent Studio** łączy operatora z zespołem poprzez lokalne konektory subskrypcji. W obszarze systemowym wywiad może zarekomendować szablon startowy projektu. W obszarze projektu rozmowa należy do tego projektu i może być ograniczona do jednego stosu. Szkice, załączniki oraz oczekujące wysyłki pozostają odizolowane w ramach pierwotnej rozmowy, a zduplikowane identyfikatory celów zapytań są odrzucane. Operator weryfikuje propozycję. Tworzenie plików i wdrażanie korzystają z uprawnień oraz procesu przeglądu odpowiednich usług. [Wypróbuj Agent Studio](./studio.md#try-agent-studio)

## Konfiguracja trybu watch {#watch-configuration}

Ponowne włączenie trybu watch używa ostatniej zaakceptowanej konfiguracji uruchomienia lub przeładowania demona, w tym konfiguracji wybranej z zarejestrowanego projektu. Nie wyszukuje ono na nowo niepowiązanej konfiguracji z katalogu roboczego procesu wywołującego. Obserwatory kompilacji dla zarejestrowanych aplikacji pojawiają się w tym samym statusie trybu watch co klasyczne obserwatory plików.

Odczyty definicji, początkowe kompilacje oraz ponowne kompilacje w trybie watch
rozwiązują etykiety źródłowe kompilatora i komunikaty diagnostyczne względem
punktu wejściowego źródeł. Nie zależą one od katalogu roboczego procesu
kontrolera. Kod źródłowy pakietów przestrzeni roboczej jest kompilowany zgodnie
z tą samą polityką rozwiązywania; zainstalowane pakiety zachowują swoją
tożsamość zależności uruchomieniowych.


## Przestrzeń robocza plików {#file-workspace}

Moduł [Pliki](./files.md) udostępnia dwie niezależne lokalizacje węzłów z kartami, edycję tekstu z kontrolą wersji oraz trwałe kopiowanie między węzłami. Karty Prism i okna widokowe tabel współdzielą powłokę Console; edytor CodeMirror jest ładowany dopiero po otwarciu dokumentu. W wąskich oknach oba panele pozostają dostępne za przełącznikiem A/B. Domyślnie eksportowany jest katalog `/`, ograniczony uprawnieniami administratora oraz kontem systemowym demona; konfiguracja węzła może zawężać katalogi główne, ustawiać je w tryb tylko do odczytu lub wyłączać dostęp. Zaznaczenie jednego katalogu udostępnia jawne tryby pliku archiwum oraz pakowania i odtwarzania, z formatami wykrywanymi na wybranych węzłach. Postęp transferu rozróżnia migawki, kodowanie, bajty sieciowe, odtwarzanie oraz niepełną publikację; błędy czyszczenia zachowują dedykowaną akcję ponowienia próby.


## Wspólne kontrakty API {#shared-api-contracts}

Console i CLI współdzielą kontrakty komunikacyjne eksportowane przez `@omnitron-dev/omnitron/dto/services`. Pokrycie kopii zapasowych, zapytania audytowe, stan zdrowia węzła, postęp wdrażania oraz postęp kompilacji wydania są deklarowane we wspólnej warstwie DTO; implementacje demona korzystają z tych samych definicji. Istniejące eksporty typów usług pozostają dostępne dla zachowania kompatybilności. Sprawdzanie typów Console nie ładuje implementacji demona, bazy danych ani usług, a test regresyjny grafu kompilatora wymusza tę granicę.

## Publikowanie aktualizacji Console {#publishing-console-updates}

W kopii roboczej źródeł polecenie `pnpm --filter @omnitron/console build` sprawdza
typy i buduje aplikację do katalogu tymczasowego przed publikacją. Polecenie
`omnitron webapp build` korzysta z tej samej ścieżki. Nigdy nie pozwala ono
narzędziu Vite opróżnić katalogu serwowanego przez nginx.

Zasoby z hashem w nazwie są przyjmowane przed atomową podmianą nowego pliku HTML,
podczas gdy zamontowany katalog pozostaje na miejscu. Istniejące adresy URL nie
mogą zmieniać swojej zawartości bajtowej. Publikator zachowuje co najmniej trzy
generacje oraz siedmiodniowy okres karencji; czyszczenie usuwa wyłącznie pliki
zapisane w jego rejestrze publikacji, których bajty nie uległy zmianie. Nigdy
nie usuwa ono niepowiązanych plików. Rejestr oraz wyłączna blokada zapisu
znajdują się obok katalogu `dist`, poza katalogiem głównym serwera WWW.
Przerwany proces publikatora pozostawia blokadę z identyfikatorem PID do
inspekcji; przed jej usunięciem upewnij się, że proces został zatrzymany.

Mechanizm zamrażania środowiska uruchomieniowego odrzuca pakiet zawierający
katalog `webapp` bez pliku `webapp/dist/index.html`. Przed zamrożeniem dołącz
kompletną, wstępnie zbudowaną aplikację Console; pakiet celowo pozbawiony
interfejsu graficznego całkowicie pomija katalog `webapp`. Nigdy nie modyfikuj
opieczętowanego środowiska uruchomieniowego, aby dodać brakujące zasoby:
przygotuj kompletny artefakt, zweryfikuj go, następnie aktywuj w ramach
procedury [przekazania backendu](./backend-handoff.md) i uzgodnij stan
kontenera Console poleceniem `omnitron webapp start`.

Buforowane są wyłącznie poprawne odpowiedzi zasobów: adresy URL z hashem treści
są niezmienne (immutable); zasoby bez hasha wymagają ponownej walidacji po
godzinie. Nieudane odpowiedzi, w tym brakujące fragmenty kodu (404), używają
nagłówka `Cache-Control: no-store`. Zapobiega to zatrzymaniu przeglądarki na
uszkodzonej trasie po odzyskaniu sprawności z powodu chwilowo brakującego pliku.
Przeglądarki, które zapisały takie błędy w pamięci podręcznej ze starszych
wersji, mogą wymagać twardego odświeżenia.

Otwarta karta zachowuje swoją załadowaną kompilację. Console porównuje swój
identyfikator kompilacji z wersją w pliku `/console-version.json` przy użyciu
[monitora aktualizacji Prism](../frontend/prism/components.md#update-notices).
Dwa komunikaty oferują przycisk **Odśwież** z różnych powodów.

- **Dostępna jest aktualizacja Console.** Serwer zgłosił inny identyfikator
  kompilacji.
- **Nie udało się wczytać tej strony.** Nie udało się załadować zasobu. Sprawdź
  połączenie, zanim założysz, że dostępna jest nowa kompilacja.

Awaria trasy pozostawia otwarte edytory i terminale zamontowane. Zapisz wersję
roboczą i sprawdź wszystkie oczekujące operacje przed wybraniem opcji
**Odśwież**. Ochrona przed utratą niezapisanych zmian w edytorze plików dotyczy
również jawnego odświeżenia. Console nie odświeża strony automatycznie ani nie
powtarza polecenia.

Z katalogu głównego źródeł Omni użyj polecenia
`pnpm exec xec build-console --out-dir` z nową ścieżką docelową, aby sprawdzić,
spakować i oznaczyć kompilację kandydującą. Aby opublikować z przejrzanej kopii
roboczej, uruchom poniższe polecenie. Buduje ono aplikację ponownie i
aktualizuje katalog `webapp/dist` tej kopii roboczej.

```bash
pnpm exec xec build-console
```

Zachowaj poprzednią przejrzaną kopię roboczą, blokadę oraz zasoby na potrzeby
odzyskiwania. Aktualizacja samej aplikacji Console nie restartuje demona,
aplikacji ani procesów roboczych eksperymentów. Aktualizacja kodu backendu
pozostaje osobną [operacją konserwacji demona](./daemon.md#updating-a-source-runtime).

Console konfiguruje silnik wykresów używany przez Prism z rendererami wykresów
liniowych/warstwowych oraz słupkowych, legendami, obsługą klawiatury, paskiem
narzędzi, eksportem i adnotacjami. Pozostali odbiorcy Prism zachowują swój
domyślny silnik. Wprowadzając kolejny typ wykresu, dodaj odpowiednie importy w
pliku `src/charts.ts` w aplikacji Console. Pakiety MUI/Emotion zachowują
źródłową kolejność inicjalizacji; po zmianie reguł podziału na fragmenty (chunking)
przetestuj zbudowaną aplikację w przeglądarce, nie polegając wyłącznie na
pomyślnym kodzie wyjścia bundlera.

Zestaw testów regresyjnych publikatora obejmuje przerwanie podmiany pliku HTML,
zasoby istniejących otwartych kart, konflikty niezmiennych adresów URL oraz
ograniczoną retencję. Uruchom go poleceniem
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Pokrycie historyczne w diagnostyce węzła {#historical-coverage-in-node-diagnostics}

Odczyt replikacji oddziela sprawną bieżącą kolejkę od pokrycia z okresu przed
wprowadzeniem trwałych potwierdzeń. Rozwiń sekcję
**Historia przed potwierdzeniami · pokrycie i luki**, aby sprawdzić każdy
audytowany zakres źródłowy, liczbę sprawdzonych i oczekiwanych wierszy,
istniejące oraz odtworzone rekordy, czas weryfikacji, zachowaną precyzję oraz
niedostępną wcześniejszą historię. Korzysta ona z tych samych dowodów co
polecenie `omnitron node check`; zobacz
[procedurę odzyskiwania](./cluster.md#history-before-delivery-receipts).

Gdy przejrzane odzyskiwanie zamyka znaną lukę, rozwijany panel pokazuje jego
wyjaśnienie, czas weryfikacji oraz osobne źródło dowodu. Pierwotny audyt
pozostaje dostępny; żadne nierozwiązane ostrzeżenie nie jest czyszczone przez
poprawny odczyt bieżącej kolejki.


### Podgląd logów na żywo i pełna historia {#live-log-tail-and-complete-history}

Karta aplikacji uruchamia się z maksymalnie 200 wpisami logów. Przy użyciu
kursora podgląd na żywo odpytuje serwer co dwie sekundy z ograniczonym oknem
do 50 pasujących zdarzeń na odpytanie i przechowuje w przeglądarce do 2000
wierszy. Zapełnione okno jest jawnie oznaczone: gwałtowny napływ zdarzeń może
przekroczyć zakres wyświetlany w podglądzie na żywo. Aby przejrzeć pełny
zachowany zapis w bazie danych — w tym późno docierające zdarzenia z
wcześniejszymi źródłowymi znacznikami czasu — użyj historycznego zakresu czasu
oraz stronicowania. Wskaźniki przechwytywania/dziennika oraz potwierdzeń bazy
danych opisują trwałe składowanie niezależnie od tego ograniczonego widoku.
Prawidłowy wskaźnik przyjmowania danych nie oznacza, że każdy zapisany wiersz
jest obecnie widoczny na ekranie.


### Wydania i bieżące wdrożenia {#releases-and-current-deployments}

Widok **Stan wdrożenia** na stronie Wydania oraz w szczegółach stosu łączy
istniejącą inwentaryzację projektu z historią wdrożeń. Pokazuje on rzeczywistą
liczbę działających i skonfigurowanych aplikacji każdego stosu oraz osiągalność
węzłów. Ostatnie zapisane wdrożenie jest opatrzone datą i linkiem osobno.
Liczba przechowywanych artefaktów kontrolera uwzględnia wybrany filtr projektu.
Zbudowanie artefaktu nie uruchamia stosu. Administratorzy mogą otworzyć
**Wydania → Wyczyść**, aby wyświetlić podgląd czyszczenia w zakresie projektu
lub całego systemu (z ochroną aktywnych wyborów stosów) i potwierdzić usunięcie
za pomocą przejrzanego skrótu SHA-256 `review` z podglądu.

**Historia: test** jest neutralną etykietą historyczną. **Git: brak zdalnej
gałęzi** opisuje obserwację z systemu kontroli wersji w chwili kompilacji, a
nie lokalne wdrożenie. Procesy, które nie poświadczają swojego bieżącego wydania,
wyświetlają komunikat **Nie zgłoszono bieżącego wydania**. Nieudane odczyty i
nieosiągalne węzły pozostają nieznane. Odświeżanie inwentaryzacji ponownie
wykorzystuje współdzielony magazyn przestrzeni roboczej; zmiana projektu odrzuca
spóźnione odpowiedzi z poprzedniej przestrzeni roboczej.

Zweryfikowane potwierdzenia uruchomienia pojawiają się osobno względem historii
wdrożeń, wraz z pokryciem dla poszczególnych węzłów oraz konkretnymi przyczynami
braku lub sprzeczności dowodów. Opcja **Sprawdź zainstalowane pliki** uruchamia
jawne porównanie tylko do odczytu z zachowanymi archiwami. Akcja wyświetla
postęp i zachowuje swój opatrzony znacznikiem czasu wynik oddzielnie od
tożsamości uruchomienia: zmodyfikowane zainstalowane pliki, niejednoznaczne
wydania bazowe oraz nieobsługiwane backendy węzłów nie stają się zweryfikowanym
działającym wydaniem. Pasujące punkty wejściowe są oznaczane jako sprawdzenia
częściowe, a nie potwierdzenie pełnej integralności instalacji.

Polecenie `omnitron release status <project>` używa tego samego modelu odczytu;
dodaj flagę `--inspect-installed`, aby wykonać to samo porównanie plików na
dysku na żądanie. Zobacz
[Wydania i weryfikacja](./releases.md#understand-what-is-built-and-what-is-running),
aby poznać granice dowodowe, format JSON oraz kody wyjścia.

## Zobacz też {#see-also}

- [CLI](./cli.md) — ten sam interfejs operatorski w terminalu
- [Dokumentacja usług](./services-reference.md) — wszystkie wywołania RPC
  wykorzystywane przez aplikację webową
- [Architektura](./architecture.md) — miejsce aplikacji webowej w systemie
- [Prism](../frontend/prism/index.md) — dostarcza klienta RPC
  `@omnitron-dev/prism/netron` używanego przez aplikację webową oraz wybrane
  komponenty UI (większość interfejsu opiera się na MUI)
- [netron-browser](../frontend/netron/browser.md) — bazowy transport RPC dla
  przeglądarki, na którym opiera się klient netron z Prism
