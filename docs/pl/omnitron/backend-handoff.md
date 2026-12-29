---
id: "pl/omnitron/backend-handoff"
slug: "/pl/docs/omnitron/backend-handoff"
title: "Wymiana backendu"
description: "Wymiana płaszczyzny sterowania przy zachowaniu procesów aplikacji przez rezydującego właściciela."
locale: "pl"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "5c76075783cc6398"
---

# Wymiana backendu {#backend-replacement}

Wykonanie rezydujące oddziela backend od procesu, który jest właścicielem aplikacji. Polecenie `omnitron backend upgrade` wymienia backend, podczas gdy rezydujący właściciel zachowuje identyfikatory PID aplikacji, pule, lokalne trasy topologii, obserwatory oraz przechwytywanie logów na dysk. W trakcie wymiany żądania z CLI i Konsoli zostają wstrzymane, a następnie ponownie połączone; nie jest to nieprzerwana dostępność płaszczyzny sterowania.

Wykonanie rezydujące jest w systemach POSIX włączane jawnie (opt-in). Obsługuje działanie bez nadzoru usługowego oraz osobne usługi systemu operacyjnego dla właściciela wykonania i strażnika backendu. Starszy układ z jedną usługą jest odrzucany: odłączenie procesu potomnego nie ustanawia niezależnej własności usługi. Wymiana właściciela lub jego środowiska uruchomieniowego Node nadal wymaga okna serwisowego aplikacji.

Aby uzyskać wizualne wprowadzenie do pojęć właściciela, strażnika, topologii węzłów oraz Konsoli, zacznij od [przewodnika po architekturze](./architecture.md).

## Wybór mechanizmu aktualizacji {#choose-the-update-mechanism}

| Cel | Punkt wejścia | Granica odpowiedzialności |
| --- | --- | --- |
| Aktualizacja lokalnego nadzoru, Konsoli i zapisanych stosów | `runtime update prepare` / `apply` | Poddaje przeglądowi pełny plan lokalny i może zrestartować wymienione w nim aplikacje; zob. [lokalne aktualizacje środowiska uruchomieniowego](./cli.md#local-runtime-updates). |
| Wymiana lokalnego rezydującego backendu | `backend upgrade <sealed-dist>` za pośrednictwem lokalnego nadzorcy | Zachowuje właściciela i procesy aplikacji. Flota nie może zaktualizować własnego kontrolera inicjującego. |
| Wymiana zdalnych zarządzanych backendów | `fleet rollout` lub w Konsoli **Węzły → Aktualizacje zarządzanego backendu** | Wykorzystuje zapieczętowane kompilacje oraz jedno wspólne, trwałe pokwitowanie dla CLI i Konsoli. |
| Rozruch starszego niezależnego strażnika | Natywne `backend guardian prepare` i przejrzane `apply` | Osobne, zakwalifikowane okno przed użyciem `kernelHandoff@1`. Zachowuje wybrany backend i właściciela. |
| Wymiana pakietu źródeł przestrzeni roboczej sprzężonego hosta | `fleet upgrade` lub w Konsoli **Zaawansowane · aktualizacje pakietów źródeł przestrzeni roboczej** | Wykorzystuje starszy kontrakt host/aplikacja i może zrestartować aplikacje. Niezależnie nadzorowane hosty wymagają ścieżki zarządzanego backendu. |

Pierwsze przejście ze sprzężonego demona na niezależnego właściciela nadal wymaga okna serwisowego aplikacji. Ani plan floty, ani aktualizacja strażnika nie przenoszą własności aplikacji do nowego procesu właściciela.

W przypadku lokalnej aktualizacji środowiska uruchomieniowego stan zdrowia każdej aplikacji zarejestrowany przez `prepare` pozostaje minimalnym progiem akceptacji podczas `apply` i akceptacji końcowej. Ponowne sprawdzenie wykazujące gorszy stan zdrowia odrzuca aktualizację przed dopuszczeniem lub zmianami procesów i pozostawia przejrzany plan nienaruszony. Sam lepszy stan zdrowia nie zmienia skrótu przeglądu. Weryfikacje generacji, konfiguracji, ról uruchomieniowych i infrastruktury nadal obowiązują; rotacja workera może nadal unieważnić przejrzaną generację lub inwentarz.

Akceptacja końcowa obejmuje wszystkie role, gotowość aplikacji, obserwatory źródeł, zachowane uruchomienia, Konsolę oraz infrastrukturę natywną w ramach jednego terminu obserwacji. Przejściowy stan gotowości podczas rozruchu różni się od konfliktu własności i nieznanego wyniku. Przekroczenie limitu czasu lub utrata obserwacji zachowuje niepotwierdzone pokwitowanie; użyj `runtime update reconcile <digest>`, aby zaakceptować w pełni zaobserwowanego działającego kandydata bez kolejnego restartu. Więcej informacji o decyzji dotyczącej odzyskiwania i poleceniach znajdziesz w sekcji [lokalne aktualizacje środowiska uruchomieniowego](./cli.md#local-runtime-updates).

Instalacja natywnej usługi kończy działanie przed osiągnięciem gotowości przez RPC backendu. Podczas przeglądanej obserwacji rozruchu wyjście JSON polecenia `status` zgłasza `DAEMON_UNAVAILABLE` oraz ustrukturyzowaną przyczynę niedostępności (`stopped`, `stale`, `silent` lub `unknown`). Pierwsze trzy stany pozostają oczekujące w ramach wspólnego terminu; nieznane błędy transportu i konflikty tożsamości zatrzymują akceptację. Brak RPC nigdy nie jest traktowany jako sukces ani jako pozwolenie na uruchomienie kolejnego właściciela.

Na bieżącej gałęzi `main` zimny rozruch odpowiada za utworzenie Konsoli za pośrednictwem tej samej usługi cyklu życia co jawne polecenia CLI. Przejrzany plan wybiera docelową Konsolę dla aktualizacji oraz dokładną poprzednią Konsolę na potrzeby przywracania, także wtedy, gdy tymczasowy backend odzyskiwania ma inną wersję. Konsola wyłączona wcześniej pozostaje wyłączona. Aktualizacja środowiska uruchomieniowego obserwuje ten wynik zamiast uruchamiać konkurencyjne polecenie `webapp start`. Przekazania backendu na gorąco zachowują aktualnie działającą Konsolę. Gdy odzyskiwanie wymaga zasobów Konsoli z innego wydania, mechanizm zimnego rozruchu musi deklarować `coldConsoleProtocol: 1`. Odzyskiwanie weryfikuje tę możliwość oraz zachowany artefakt Konsoli przed zatrzymaniem kandydata; starszy, nieobsługiwany mechanizm rozruchowy pozostawia pokwitowanie i procesy dostępne do inspekcji.

Odzyskiwanie musi działać również wtedy, gdy backend nigdy nie osiągnął gotowości. Polecenie `xec update local-stage` buduje i instaluje zapieczętowane naprawcze CLI bez wybierania go jako aktywnego i bez wymagania działającego backendu. To CLI może odzyskać starsze, dokładnie wskazane pokwitowanie bez aktywowania własnego środowiska uruchomieniowego. W systemie macOS wąska ścieżka odzyskiwania niezależnie weryfikuje pustego, bezczynnego i nieprzejętego właściciela kandydata, jego strażnika, wybrany artefakt oraz natywne dowody procesów. Rejestruje tego wycofywanego właściciela przed zatrzymaniem jego usług, a następnie korzysta z przywracania określonego w pierwotnym planie. Działający backend, aplikacja, worker, oczekująca operacja lub nieznana tożsamość procesu uniemożliwiają użycie tej ścieżki. Pokwitowanie nigdy nie jest edytowane ręcznie, a standardowe kontrole odzyskiwania działającego backendu pozostają w mocy.

Dopuszczenie kopii zapasowych podczas lokalnej aktualizacji podąża za trwałym natywnym pokwitowaniem przez wymianę i przywracanie backendu. Harmonogramy są wznawiane po utrwaleniu końcowego pokwitowania, bez osobnego powiadomienia o zwolnieniu. Operacje kopii zapasowej o nieznanym wyniku zachowują swoje rezerwacje zasobów; zakończona aktualizacja środowiska uruchomieniowego ich nie rozstrzyga.

Zweryfikuj, czy uruchomione narzędzie aktualizacyjne implementuje ten kontrakt, oraz sprawdź niezależnie zaobserwowane role uruchomieniowe; samo przygotowanie lub zainstalowanie artefaktu nie aktywuje go.

## Kompatybilność właściciela {#owner-compatibility}

Zgodna koperta RPC nie oznacza zgodnego zachowania cyklu życia. Zapieczętowany backend deklaruje wymagane kontrakty właściciela; właściciel ogłasza kontrakty, które implementuje. Bieżący kontrakt `stackControl@1` obejmuje trwałą intencję stosu, blokady dopuszczenia oraz potwierdzone zakończenie procesów. Zatrzymywanie stosu i dopuszczanie uruchomień obejmują ten sam pełny prefiks stosu, w tym zachowane aplikacje ze starszymi zagnieżdżonymi nazwami. Obserwator i odzyskiwanie nie mogą zrestartować takiej aplikacji, dopóki jej stos nadrzędny pozostaje zablokowany.

Opcjonalny kontrakt właściciela `executionScopes@1` ponownie wykorzystuje ten trwały mechanizm dla zakresu `{ project, stack, application? }`. Prywatne operacje Netron `inspectExecution`, `stopExecution` oraz `enableExecution` wiążą zatrzymanie aplikacji z jej generacją uruchomienia i rewizją stosu nadrzędnego. Blokada dziecka przetrwa restart właściciela; włączenie rodzica nie może jej wyczyścić. Wznowienie dziecka wymaga jego zaobserwowanej rewizji intencji. Odzyskiwanie zainstalowanego stosu odmawia uruchomienia osobno zablokowanego dziecka przed wystartowaniem jakiegokolwiek procesu. Starsi właściciele są odrzucani przed wykonaniem zmian RPC lub stanu odzyskiwania.

Ten kontrakt jest prymitywem właściciela. Publiczna nazwana operacja `stop` nadal steruje bieżącym wykonaniem bez utrwalania tej trwałej blokady dziecka; nie wolno jej używać jako gwarancji wykluczenia po odzyskiwaniu podczas rozruchu. Nie istnieje też selektor w Konsoli ani CLI do przełączania pojedynczej aplikacji między jej drzewem roboczym a wydaniem. Aktywacja tego kontraktu wymaga przejścia na nowego właściciela, niezależnie od aktualizacji backendu. Przed obniżeniem wersji właściciela jawnie uzgodnij blokady dzieci: starszy właściciel ich nie rozumie.

Opcjonalny kontrakt `stoppedStackReconciliation@1` pozwala jawnemu lokalnemu uruchomieniu stosu uzgodnić pełny graf aplikacji zatrzymanego stosu, niezależnie od tego, czy jego źródłem jest wybrane wydanie, czy zarejestrowana konfiguracja deweloperska. Właściciel weryfikuje bieżącą rewizję rodzica, każdą zachowaną generację oraz brak aktywnych uchwytów procesów. Unieważnia nieaktualne obserwatory źródeł i wycofuje wyłącznie rejestracje nieobecne w wybranym grafie. Logi, archiwa wydań, infrastruktura i pozostałe stosy pozostają nienaruszone. Zatrzymanie i uzgodnienie współdzielą jedną granicę wykonywania w locie; równoległe uruchomienie nie może ponownie otworzyć stosu.

Kontroler zatwierdza istniejący wybór wydania w SQLite pod osłoną trwałej blokady zatrzymania. Nieudany zapis, utracona odpowiedź lub błąd obserwatora pozostawiają stos zablokowany na potrzeby inspekcji oraz jawnej ponownej próby lub wycofania. Automatyczny rozruch lub wznowienie nigdy nie wycofuje zachowanych rejestracji. Ten kontrakt jest opcjonalny podczas przekazania backendu; starsi właściciele nadal obsługują niezmieniony skład stosu i odrzucają zmianę grafu przed zmianą wyboru przez kontroler. Aktualizacja samego właściciela nadal wymaga okna serwisowego aplikacji. Zob. [zmiana aplikacji lokalnego stosu](./releases.md#changing-a-local-stacks-applications).

Przed zaplanowaniem aktywacji uruchom **CLI kandydata** z poleceniem `backend upgrade <sealed-dist> --check`. Sprawdza ono tożsamość i kontrakty właściciela wybranej instancji przed przekazaniem zadania strażnikowi lub wygaszeniem backendu. Kontrola jest uruchamiana ponownie przed przygotowaniem przekazania, a kandydat niezależnie weryfikuje swojego właściciela przed przejęciem sterowania. Starszy właściciel bez deklaracji możliwości nie może spełnić nowego wymagania. Niezgodność wersji również skutkuje odmową; nie zakłada się, że wyższy numer wersji zapewnia kompatybilność wsteczną.

Polecenie `backend status --json` udostępnia pole `execution.ownerCapabilities`. Jego brak oznacza, że backend nie raportuje tych kontraktów; pusty obiekt oznacza, że jego właściciel nie ogłosił żadnego. Wartość `handoffSupported: true` opisuje mechanizm transferu, a nie kompatybilność z każdym przyszłym backendem. Jeśli brakuje wymaganego kontraktu, utrzymaj działanie bieżącego backendu i przygotuj kontrolowane przejście na nowego właściciela wraz z inwentarzem aplikacji, budżetami gotowości i planem wycofania. Nigdy nie omijaj odmowy przez podmianę aktywnych plików ani zmianę ogłaszanej możliwości.

Wstępna weryfikacja kandydata ma 30-sekundowy limit czasu. Błędy zachowują ustrukturyzowany kod `BACKEND_PREFLIGHT_*` wraz ze skrótem środowiska uruchomieniowego, identyfikatorem PID procesu potomnego, czasem trwania, ostatnią zaraportowaną fazą ładowania, statusem wyjścia oraz ograniczonym wyjściem stderr. Wyjście JSON z CLI zachowuje te same szczegóły błędów przesyłane przez Netron. Komunikat o postępie ładowania ma wyłącznie charakter diagnostyczny: dopuszczenie nadal wymaga pomyślnej odpowiedzi protokołu. Przekroczenie limitu czasu z fazą `not-reported` oznacza, że nie otrzymano żadnej poprawnej informacji o postępie; nie wskazuje to konkretnej przyczyny ani nie uzasadnia aktywacji kandydata.

Aktualizacja na gorąco wymaga `backendHandoffReviewProtocol: 1` na działającym backendzie i u jego strażnika. Polecenie `--check --json` zwraca dopuszczenie wyłącznie do odczytu zawierające tożsamość kontrolera, skrót efektywnej konfiguracji oraz dokładne próby kopii zapasowych. Może ono sprawdzić znaną własną kopię zapasową, gdy odzyskiwanie ma stan `pending`; nie publikuje certyfikatu gotowości, nie anuluje zadań ani nie autoryzuje wycofania. Nieznane wyniki, operacje przywracania i obce operacje nadal blokują przegląd.

Samodzielne polecenie `backend upgrade` jest operacją natychmiastową: uzyskuje świeże dopuszczenie w ramach tego samego wywołania. Osobne `--check` służy wyłącznie do inspekcji, a nie do zapisania zatwierdzenia. Plany floty i local-sync zachowują swoje przejrzane dopuszczenie pomiędzy wywołaniami.

Zastosowanie dopuszczenia wykorzystuje weryfikację rewizji metodą compare-and-set w dzienniku operacji kopii zapasowych. Zakończona przejrzana próba jest obserwowana bez ponownego odtwarzania. Nowa próba lub zmieniona aktywna rewizja wymaga nowego planu. Po wygaszeniu kontroler zamraża swój punkt kontrolny i porównuje z przeglądem rejestr, efektywne definicje, rozwiązane deklaracje infrastruktury i natywne identyfikatory, środowisko wykonawcze, uprawnienie właściciela oraz inwentarz aplikacji. Przed wycofaniem kandydat sprawdza infrastrukturę natywną względem dokładnie tego zamrożonego punktu kontrolnego. Utracone potwierdzenie przygotowania nie jest ponawiane: przed kontynuacją sprawdź pierwotny bilet i punkt kontrolny.

## Pierwsze przejście {#first-transition}

Przed zaplanowaniem aktualizacji uruchom `omnitron backend status --json`. Wartość `mode: coupled` oznacza, że backend bezpośrednio posiada swoje workery. Tych działających procesów potomnych (fork) i wątków nie da się przekazać innemu procesowi nadrzędnemu bez zmiany ich cyklu życia. **Pierwsze przejście wymaga jednego kontrolowanego restartu aplikacji.** Polecenie aktualizacji odrzuca starszego demona, zanim zacznie wygaszać żądania lub cokolwiek zatrzymywać.

Podczas zatwierdzonego okna serwisowego zachowaj bieżącą konfigurację, rejestracje projektów, wykaz działających procesów oraz poprzednią kompilację. Scal poniższe ustawienia z istniejącą konfiguracją demona — nie zastępuj jej ustawień uwierzytelniania ani dostępu:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Katalog musi należeć do użytkownika demona, mieć uprawnienia `0700` oraz ścieżkę wystarczająco krótką dla gniazd Unix (najdłuższe wygenerowane gniazdo musi zmieścić się w 100 bajtach). Punkty kontrolne i gniazda używają uprawnień `0600`. Konfiguracja musi nadawać się do serializacji; wykonywalne hooki powinny znajdować się w modułach inicjalizacji aplikacji.

Uruchom system z zapieczętowanego artefaktu backendu i zweryfikuj stan zdrowia aplikacji, gotowość, identyfikatory PID procesów potomnych, przynależność do puli oraz integralność zarejestrowanego środowiska uruchomieniowego. Workery inicjalizacji aplikacji korzystają z adaptera Omnitron i instancji Titan zainstalowanych w danej aplikacji, zachowując tożsamość DI niezależnie od drzewa zależności backendu. Niezgodny lub brakujący adapter jest odrzucany z wyraźnym komunikatem błędu.

## Budowanie i pieczętowanie {#build-and-seal}

Buduj i testuj w osobnym sklonowanym repozytorium lub katalogu przejściowym (staging). Nigdy nie przebudowuj zależności pod działającą aplikacją. Drzewo źródeł musi być czyste, a backend musi zawierać poprawny plik `BUILD.json`.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Narzędzie zamrażające kopiuje zainstalowane domknięcie zależności uruchomieniowych oraz bieżący plik wykonywalny Node do nowego drzewa należącego do konta instancji, przepisuje dowiązania pakietów wewnątrz artefaktu i zapisuje skróty plików w `RUNTIME.json`. Nie uruchamia żadnych skryptów instalacyjnych, aktualizacji pakietów ani operacji sieciowych. Opcjonalne argumenty `package=compiled-package-directory` wybierają jawnie zbudowane pakiety z przestrzeni roboczej; ich wersje muszą zgadzać się z zainstalowanym grafem zależności. Zachowaj bieżący zapieczętowany artefakt na potrzeby wycofania. Jeśli pakiet zawiera interfejs Console, jego kompletny wynik budowania musi znajdować się w `webapp/dist/index.html`; niekompletny katalog `webapp` jest odrzucany. Pakiety bez interfejsu (headless) pomijają ten katalog. Dołącz frontend przed zapieczętowaniem, zamiast modyfikować zainstalowany artefakt.

Podczas uruchamiania tego wydania korzystaj z pliku wykonywalnego Node i CLI z danego artefaktu:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Trwała instalacja i zimny start {#permanent-installation-and-cold-start}

Polecenie `backend upgrade` instaluje zarówno wydanie kandydujące, jak i wydanie do wycofania w trwałym magazynie instancji, zanim rozpocznie wygaszanie backendu. Każdy katalog jest adresowany pełnym skrótem SHA-256 w `$OMNITRON_HOME/runtime/releases/`. Kopiowanie nigdy nie przenosi ani nie nadpisuje działającego wydania. Skopiowany plik wykonywalny Node, backend i domknięcie zależności są ponownie walidowane przed publikacją i uruchomieniem; istniejący katalog o innej zawartości jest odrzucany.

Selektor uruchamiania jest zapisywany transakcyjnie w `runtime/state.db`, z wykorzystaniem istniejącego magazynu stanu demona i pełnej trwałości SQLite. Przechowuje bieżące wydanie, poprzednie wydanie, rewizję selektora oraz osobno przypięte wydanie programu uruchamiającego. Wyłączna dzierżawa instalacyjna zapobiega równoległej pracy wielu procesów aktualizujących lub selektorów; dzierżawę po martwym instalatorze można odzyskać. Zimny start współdzieli tę dzierżawę do zakończenia inicjalizacji demona, eliminując wyścig między wyborem wersji a plikiem PID.

Po pierwszej udanej aktualizacji używaj stabilnego punktu wejścia:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Dla innej wartości `OMNITRON_HOME` program uruchamiający znajduje się w katalogu `runtime/bin` tej instancji i zachowuje ścieżkę instancji. Kieruje on do wybranego wydania i korzysta z dołączonego do niego środowiska Node. Standardowe ścieżki uruchamiania w tle i na pierwszym planie również respektują selektor. Brakujący, zmodyfikowany lub niezgodny wybrany artefakt powoduje błąd — nigdy niejawny powrót do kopii źródeł.

Uruchamianie na pierwszym planie zwalnia dzierżawę instalacyjną po inicjalizacji, nie przerywając działania procesu demona. Program uruchamiający przekazujący sterowanie do wybranego środowiska uruchomieniowego czeka na ten proces i zachowuje jego kod wyjścia. Kwalifikacja natywnego CLI obejmuje uruchamianie w tle, uruchomienie zainstalowanej wersji na pierwszym planie oraz przekierowanie z innego środowiska uruchomieniowego, w tym zamykanie przez RPC i ponowne wywołanie wobec już działającego demona.

Aby przygotować instalację, gdy backend i właściciel wykonania są zatrzymani:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` wyłącznie kopiuje i weryfikuje. `select` odrzuca działający backend lub właściciela, niedokończoną aktywację oraz niezgodne przejście migracji. Dla działającej instalacji rezydującej użyj `upgrade`. Wybór wydania nie odtwarza starego punktu kontrolnego przekazania: zwykły zimny start odczytuje bieżący rejestr projektów i konfigurację. Działający właściciel z istniejącymi aplikacjami nadal wymaga zweryfikowanego odzyskiwania zamiast uzgadniania przy starcie.

Intencja aktywacji jest trwale zapisywana przed wycofaniem poprzedniego backendu; selektor zatwierdza zmianę dopiero po sprawdzeniu gotowości publicznej i tożsamości aplikacji. Jeśli koordynator ulegnie awarii lub publikacja się nie powiedzie, niedokończona aktywacja blokuje zimny start. Polecenie `backend recover` może zweryfikować i potwierdzić już gotowego następcę bez uruchamiania drugiego kontrolera; w przeciwnym razie przywraca zweryfikowane wydanie do wycofania po udowodnieniu, że backend nie działa, a wykaz właściciela pozostał niezmieniony. W tym stanie diagnostyka administracyjna i odzyskiwanie pozostają dostępne przez stabilny program uruchamiający. Po pomyślnej aktywacji sprawdzone wydanie administracyjne staje się punktem startowym odzyskiwania; nieudany kandydat nie może go zastąpić. Późniejsze wycofanie do starszej wersji zachowuje to sprawne wydanie administracyjne.

Plik `execution/active-backend.json` pozostaje potwierdzeniem diagnostycznym. Selektorem uruchamiania jest baza danych instalacji. Nie ma automatycznego usuwania wydań: zachowaj wydanie wybrane, wydanie do wycofania, wydanie programu uruchamiającego oraz każdy artefakt wciąż używany przez właściciela lub aplikację. W szczególności instalacja trwałego backendu nie przenosi już działającego właściciela z jego oryginalnego artefaktu.

## Wymiana backendu {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

Flaga `--check` waliduje zarówno artefakt kandydujący, jak i artefakt do wycofania bez wygaszania żądań. Gdy istnieje zachowana infrastruktura (w tym pozostawione generacje bramek z kopii roboczych projektów), wymiana weryfikuje przejęcie przez **oba** artefakty — kandydujący i do wycofania — przed przekazaniem działania istniejącemu guardianowi oraz ponownie względem zamrożonego punktu kontrolnego przed wycofaniem poprzedniego backendu, rozróżniając odmowy dotyczące kontenerów oraz partnerów (peer) za pomocą typowanych kodów problemów (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `peer-unverified`, `peer-unhealthy`). Aktywacja powtarza walidację przed wycofaniem poprzedniego backendu. Zmienione pliki migracji bazy danych są domyślnie odrzucane. Zgodne rozszerzenie głównego schematu wymaga osobnego, dokładnego planu opisanego poniżej. Wymiana sprawdza także istniejący dziennik migracji za pośrednictwem współdzielonego runnera Kysera w Omnitron przed otwarciem publicznego punktu wejścia (ingress). Oczekujące, zmienione lub niezatwierdzone nieznane migracje blokują gotowość; to sprawdzenie nigdy nie tworzy historii ani nie uruchamia migracji. Starsze wpisy bez sum kontrolnych pozostają jawnie oznaczone jako niezweryfikowane przez `omnitron migrate verify --daemon`. Osobne wykonanie migracji nie omija kontroli zgodności artefaktów.

Wymiana przebiega przez następujące etapy:

1. Odrzucenie aktywnych sesji SSH, transferów plików, potoków i budowania wydań. Wygaszenie przyjętych wywołań RPC, operacji na właściwościach, zadań Netron oraz uzgadniania infrastruktury aż do wysłania ich odpowiedzi.
2. Weryfikacja i instalacja artefaktów kandydującego i do wycofania; walidacja natywnej tożsamości i specyfikacji kontenerów. Zapisanie przypisania projektów, opóźnień ponawiania (backoff), konfiguracji monitorowania oraz tożsamości aplikacji w prywatnym punkcie kontrolnym.
3. Wstrzymanie odpytywania metryk i ewaluacji alertów. Dokończenie zbierania wszystkich zażądanych próbek z procesów potomnych i trwały zapis zaakceptowanej paczki. Oczekiwanie na zakończenie już rozpoczętych operacji alertowych. Po powodzeniu tych kroków zapisanie nowego uprawnienia kontrolera przed dopuszczeniem jego pierwszej mutacji. Właściciel sprawdza epokę przy zapisach i potwierdzeniach.
4. Wycofanie wyłącznie usług backendu. Właściciel nieprzerwanie utrzymuje działające aplikacje i przechwytuje logi.
5. Uruchomienie kandydata i przejęcie istniejącej infrastruktury. Otwarcie publicznego RPC i wznowienie odpytywania metryk, gdy kandydat osiągnie gotowość.
6. Weryfikacja gotowości publicznej, tożsamości właściciela, epoki, identyfikatorów PID aplikacji, czasów startu i liczników restartów. Dopiero wtedy zakończenie wycofywania.

**Jeśli przekazanie przekroczy limit czasu przed wycofaniem.** Obsługujący backend wznawia odpytywanie. Sprawdź `omnitron --json backend installation` pod kątem niedokończonej aktywacji oraz `omnitron --json status` dla generacji właściciela i aplikacji. Polecenie `omnitron --json metrics` pokazuje ostatni zatwierdzony zapis, zakolejkowane próbki oraz liczbę próbek odrzuconych w tym procesie.

Obsługujący backend zbudowany z commita `0f4b697b` lub jego potomka raportuje, na co czekał w momencie upłynięcia 30-sekundowego terminu. Na przykład `child metric sampling` oznacza niezakończone pobieranie próbek, `metric storage flush` oznacza trwały zapis, a `writing the firing delivery receipt` oznacza zapis do bazy danych po wysłaniu alertu. Pola `pendingSamples` i `writing` pokazują stan kolejki metryk w tej chwili. Zapis metryk może się zakończyć, podczas gdy powiadomienie jest jeszcze dostarczane. Starsze kompilacje zgłaszały dla wszystkich tych oczekiwań jeden wspólny limit czasu metryk.

Pula może wymienić workera po przekazaniu zgodnie ze swoją standardową polityką recyklingu. Najpierw porównaj wykaz zapisany w momencie transferu. W przypadku późniejszej zmiany PID dopasuj identyfikator workera w logu właściciela do powodu recyklingu (na przykład `max_lifetime`) oraz kodu wyjścia.

Nieudany kandydat jest zatrzymywany, a poprzedni artefakt zostaje uruchomiony w nowej epoce. Wycofanie nie używa ponownie starego uprawnienia. Brak możliwości udowodnienia tożsamości lub zachowania wykazu procesów zatrzymuje automatyczne odzyskiwanie zamiast zgadywania, które procesy zakończyć lub uruchomić ponownie.

Usługa, która zawiodła przed utworzeniem kontenera, może przekazać swój stan błędu, gdy natywna inspekcja Docker potwierdzi brak kontenera. Punkt kontrolny wiąże ten brak oddzielnie od docelowej usługi i jej błędu; kandydat ponownie go weryfikuje i zachowuje błąd. Niedostępny demon Docker nie stanowi dowodu braku kontenera. Zniknięcie wcześniej zaobserwowanego kontenera, zmieniona tożsamość lub specyfikacja kontenera albo starszy punkt kontrolny bez tego dowodu nadal blokują transfer. Przekazanie nie naprawia infrastruktury ani nie zmienia stanu błędnej usługi na zdrowy.

### Weryfikacja wcześniejszego potwierdzenia montowań {#historical-mounts}

Niektóre starsze backendy zapisywały montowania w kolejności zwracanej przez Docker. Podczas przekazania kandydat sprawdza każdy zachowany kontener dokładnie raz. Jeśli porównanie kanoniczne wykaże różnicę, kandydat może porównać kompletne wcześniejsze potwierdzenie z tymi samymi obserwacjami w ich oryginalnej kolejności. Nie wolno mu mieszać formatów porównania między usługami ani próbować alternatywnych kolejności.

Po uzyskaniu dopasowania monitor przechodzi na porównania kanoniczne. Zachowuje oryginalne zatwierdzenie na potrzeby odzyskiwania i ponownie sprawdza zasoby przy powrocie. Jeśli brakuje wymaganego dowodu, przekazanie zostaje zatrzymane. Zmieniony plik bramki wymaga osobnej [zweryfikowanej aktualizacji konfiguracji](./releases.md#prepare-gateway). Sam działający kontener nie dowodzi, jaką konfigurację załadowały jego workery.

## Odzyskiwanie po awarii backendu {#recovery-after-a-backend-crash}

Zapieczętowany rezydujący backend utrzymuje prywatny dziennik odzyskiwania obok gniazda właściciela, w pliku `execution/recovery.db`. Wykorzystuje ponownie magazyn SQLite demona z ustawieniem `synchronous=FULL`. Przed zmianą ewidencji własności trwale unieważnia poprzedni certyfikat; nieudany zapis powoduje odrzucenie mutacji. Ostatnia migawka pozostaje prywatnie dostępna na potrzeby diagnostyki, ale nigdy nie jest akceptowana jako bieżący certyfikat odzyskiwania.

Co pięć sekund backend w stanie spoczynku odczytuje ewidencję właściciela, rejestru projektów oraz infrastruktury bez opróżniania ruchu wejściowego (ingress), aprowizacji kontenerów ani wstrzymywania aplikacji. Publikuje wyłącznie stabilną generację bez niedokończonej mutacji wykonania ani operacji cyklu życia. Aktywne sesje SSH, transfery, potoki (pipelines) i kompilacje uniemożliwiają certyfikację. Niezmienione migawki nie są ponownie zapisywane. `execution.recovery` raportuje `pending`, `ready` lub `unavailable` wraz z przyczyną; oczekująca operacja nie jest awarią kondycji aplikacji.

Uruchom `omnitron backend recover` bez punktu kontrolnego, aby przywrócić backend po awarii na podstawie jego bieżącego certyfikatu. Polecenie odrzuca działający kontroler, niedokończoną aktywację, niezweryfikowany lub inny wybrany artefakt, zmieniony z zewnątrz rejestr projektów, zmienione uprawnienie właściciela/kontrolera lub dowolną różnicę w zarejestrowanym spisie aplikacji. Przejęcie infrastruktury sprawdza rzeczywiste specyfikacje kontenerów przed osiągnięciem publicznej gotowości. Odzyskiwanie uzyskuje nowe uprawnienie z barierą (fenced) i korzysta z tej samej zweryfikowanej ścieżki podmiany co planowana aktualizacja; nigdy nie powtarza uruchamiania aplikacji ani migracji.

Awaria w trakcie mutacji może pozostawić odzyskiwanie bez certyfikacji. Zmieniony spis procesów, w tym restart aplikacji po wystawieniu certyfikatu, również wymaga uzgodnienia (reconciliation) zamiast automatycznego przejęcia. Użyj zgłoszonej przyczyny oraz prywatnego dziennika do przeprowadzenia diagnozy; nie zatrzymuj działającego właściciela, aby sprawdzenie zakończyło się pomyślnie. Jeśli samo odzyskiwanie zostanie przerwane po przygotowaniu swojego uprawnienia, instalacja środowiska uruchomieniowego zapisuje jawny punkt kontrolny przekazania dla polecenia `omnitron backend recover /absolute/private/handoff-ID.json`.

Dodatkowe ukierunkowane mechanizmy odzyskiwania i aktualizacji:

- **Wycofanie certyfikowanego kandydata:** jeśli backend kandydujący opublikował już
  własny certyfikat odzyskiwania, zanim końcowe sprawdzenie spisu zakończyło się
  niepowodzeniem, wyświetl podgląd i zastosuj wycofanie za pomocą
  `omnitron backend recover <checkpoint> --certified-candidate --check` oraz
  `--review <sha256>`.
- **Zimne odzyskiwanie z bieżącego stanu:** po zakończeniu działania
  zweryfikowanego procesu zapisującego objętego wstrzymaniem `unconfirmed`
  sprawdź `omnitron backend installation --recovery` (`userServiceBinding`) i
  przejrzyj plan odzyskiwania za pomocą
  `omnitron backend recover --current-state --check`, a następnie
  `--review <digest>`.
- **Punkt kontrolny procesu guardian i wstępnie zweryfikowana aktualizacja:**
  przygotuj podmianę procesu guardian na podstawie istniejącego punktu
  kontrolnego odzyskiwania za pomocą
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`
  albo wykonaj aktualizację powiązaną z zapisanym plikiem sprawdzenia za pomocą
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Raportowanie postępu i zautomatyzowana synchronizacja lokalna:** ustaw
  `OMNITRON_UPDATE_PROGRESS=1`, aby strumieniować zdarzenia postępu rozdzielane
  znakami nowego wiersza na stderr podczas `omnitron --json runtime update`.
  Dla niezmienionego lokalnego zakresu deweloperskiego użyj
  `pnpm exec xec update local-auto --status` oraz
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (lub
  `pnpm exec xec host-update` w przypadku aktualizacji hosta).
- **Zgodność wycofywania dla Studio i Flows:** przed wycofaniem kontrolera do
  starszego zapieczętowanego wydania sprawdź plik
  `shared/controller-journal-formats.json` (`studioProviders: 1`) oraz wygaś
  (drain) lub odgrodź (fence) aktywne tury zespołowe Studio, współbieżne sesje
  adapterów i równorzędne transfery przepływów; starszy kontroler sprzed
  wprowadzenia danego formatu dziennika nie może bezpiecznie otworzyć ponownie
  nowszych rekordów pokoi ani transferów przepływów.

Sam dziennik nie instaluje nadzorcy systemu operacyjnego ani nie gwarantuje odzyskiwania po awarii właściciela lub hosta. Tryb bez nadzoru (unmanaged) nadal wymaga od operatora lub zewnętrznego kontrolera wywołania odzyskiwania po potwierdzeniu, że backend nie działa.

## Niezależny nadzór OS {#independent-os-supervision}

Przy włączonym `executionHost.enabled` polecenie `omnitron service install --prepare` zapisuje plan do przeglądu w katalogu `runtime/supervision-plan`, bez zatrzymywania procesów i ładowania usług OS. Plan zawiera prywatną konfigurację środowiska uruchomieniowego oraz obie definicje usług. W przypadku działającego backendu przygotowanie wymaga jego bieżącego certyfikatu odzyskiwania i pobiera zmienne środowiskowe z tego procesu. Proces czeka maksymalnie 15 sekund na oczekujący certyfikat, zwalniając dzierżawę instalacji między kolejnymi próbami, aby publikator mógł kontynuować pracę. Każda próba powtarza kontrole dopuszczenia; certyfikat musi odpowiadać zarówno bieżącemu PID backendu, jak i wybranemu środowisku uruchomieniowemu. Przekroczenie czasu oczekiwania skutkuje zgłoszeniem konkretnej przyczyny odmowy i nie publikuje częściowego planu. To oczekiwanie nigdy nie zatrzymuje procesów ani nie pomija walidacji odzyskiwania. Instalacja zachowuje przygotowane zmienne środowiskowe przez cały okres wstrzymania, zamiast zastępować je wartościami z powłoki wykonującej instalację. Aktywny nienadzorowany właściciel nie może zmienić własności usług OS w miejscu: przed uruchomieniem `omnitron service install` wykonaj kontrolowane wstępne zamknięcie. Instalacja odmawia działania, jeśli backend lub właściciel są uruchomione, zamiast niejawnie je zatrzymywać.

Domyślny plan przypina obie role do wybranego środowiska uruchomieniowego. Aby przygotować innego zainstalowanego właściciela, użyj `omnitron service install --prepare --owner-runtime <sha256>`. Standardowy weryfikator artefaktów sprawdza jego zapieczętowane bajty, zgodność natywną oraz możliwości wykonawcze względem wybranego backendu. Plan zapisuje oba skróty i generuje każdą rolę na podstawie jej własnego pliku wykonywalnego; instalacja wymaga tych samych skrótów właściciela i wybranego backendu oraz tego samego zakresu usług. Pozwala to na jawnie zakwalifikowaną kombinację odzyskiwania bez edycji wygenerowanych plików usług. Nie potwierdza to jednak zgodności aplikacji ani schematu danych: te należy zakwalifikować osobno, z uwzględnieniem ewentualnych ograniczeń obserwowania źródeł.

Po zatrzymaniu instancji powtórz `omnitron service install --prepare`, aby przejrzeć innego zainstalowanego właściciela lub nowo wybrany backend. Przygotowanie waliduje strukturę zapisanego planu, instancję, katalog wykonawczy, zakres usług oraz natywne tożsamości ról. Dokładnie kopiuje zapisane prywatne zmienne środowiskowe wraz z ich sekretami, nawet jeśli powłoka przygotowująca nie ma odpowiadających im zmiennych. Nieprawidłowy zapisany rekord jest odrzucany; przygotowanie nie zastępuje go domyślnymi wartościami powłoki. Przed instalacją przejrzyj nowy plan. Instalacja nadal odrzuca zmieniony wybór właściciela lub backendu, dopóki jawne przygotowanie nie zapisze tych powiązań.

Przygotowanie i instalacja współdzielą blokadę operacji środowiska uruchomieniowego. Instalacja wymaga ponadto, aby zadania launchd były wyładowane albo jednostki systemd były nieaktywne bez żadnego zadania w kolejce, a przed zapisaniem aktywnych plików ponownie sprawdza dowody dotyczące procesów. Nieznane wyniki zapytań do OS skutkują odmową instalacji. Przed planowanym oknem serwisowym właściciela należy najpierw wymagać gotowego certyfikatu odzyskiwania, gotowego guardiana bez oczekującej operacji oraz ustabilizowanego wyboru środowiska uruchomieniowego; certyfikat może osiągnąć gotowość przed zakończeniem przekazania.

W przypadku okna serwisowego właściciela przejrzyj i zatrzymaj każdy stos aplikacji poleceniem `stack stop <project> <stack> --keep-infrastructure --dry-run`, a następnie uruchom ten sam tryb z jego skrótem przeglądu. Pozwala to zachować bazy danych, pamięci podręczne, pozostałe kontenery stosu, własność i wybrane wydania, przy jednoczesnym trwałym wyłączeniu wznawiania aplikacji oraz zablokowaniu uruchamiania watcherów i procesów odzyskiwania. Przed wyłączeniem natywnych usług właściciela potwierdź zakończenie procesów oraz potwierdzenie z każdego węzła. Nie zastępuj tego pełnym zatrzymaniem stosu, gdy plan wymaga utrzymania dostępności infrastruktury. Same zachowane kontenery nie dowodzą bezpieczeństwa odzyskiwania aplikacji ani schematu danych; dokładne wydania i odzyskiwanie domenowe zakwalifikuj osobno. Po zweryfikowaniu nowego właściciela jawnie uruchom przejrzane wydania i sprawdź ich stan. Restart backendu lub właściciela nie może po cichu cofnąć zatrzymania serwisowego.

Właściciel działa w usłudze `dev.omnitron.owner` w systemie macOS lub `omnitron-owner.service` w systemie Linux. Istniejąca usługa demona uruchamia guardiana, który jest właścicielem wszystkich generacji backendu. Korzysta on z tych samych funkcji podmiany i certyfikowanego odzyskiwania co CLI. Aktualizacje i odzyskiwanie z poziomu CLI delegują operacje przez jego prywatne gniazdo Unix, dzięki czemu następca uruchomiony z powłoki nie może wymknąć się spod nadzoru OS. Prywatna tożsamość sterująca wybranego backendu wyznacza katalog domowy jego instancji przed wyszukaniem nadzorcy; niestandardowe publiczne gniazdo nigdy nie jest przekierowywane do domyślnej instancji powłoki wywołującej. Odzyskiwanie pobiera instancję ze zwalidowanego punktu kontrolnego lub certyfikowanego dziennika i sprawdza jej katalog wykonawczy. Guardian odrzuca aktualizację lub odzyskiwanie innej instancji. Żaden publiczny punkt końcowy HTTP nie udostępnia tego gniazda.

Okresowa inspekcja stanu guardiana nie stanowi operacji operatora. Jedno polecenie może zarezerwować dopuszczenie na czas zakończenia tej inspekcji tylko do odczytu, maksymalnie na dziesięć sekund. Drugie polecenie, aktywne odzyskiwanie lub zamykanie są odrzucane. Przed rozpoczęciem pracy dopuszczenie powtarza kontrole izolacji. Polecenie, którego limit czasu upłynął, nigdy nie jest wykonywane później, a pole `operationPending` obejmuje również zarezerwowane polecenie. Poprawka znajduje się w guardianie: wymiana samego backendu nie zaktualizuje zachowania dopuszczania starszego guardiana.

Przed zaakceptowaniem nadzorowanego właściciela backend weryfikuje natywne główne PID w launchd/systemd, swój proces nadrzędny guardiana oraz — w systemie Linux — oddzielne cgroups właściciela i backendu. Same flagi konfiguracyjne ani środowiskowe nie mogą ustanowić izolacji. Punkty wejścia usług weryfikują przypięty artefakt przed zaimportowaniem środowiska uruchomieniowego. Kandydaci backendu pozostają w grupie procesów guardiana; właściciel i procesy aplikacji pozostają w swojej oddzielnej usłudze.

Jeśli backend ulegnie awarii, guardian przywraca go wyłącznie na podstawie certyfikowanego punktu kontrolnego lub zapisanej przerwanej aktywacji. Jeśli ulegnie awarii guardian, system operacyjny uruchamia go ponownie i stosuje te same kontrole własności. Ponawianie odzyskiwania wykorzystuje ograniczony backoff i zachowuje przyczynę, gdy stanu nie można udowodnić. Polecenie `omnitron service status` odczytuje diagnostykę guardiana nawet wtedy, gdy backend jest niedostępny; prywatne pliki `execution/supervisor.log`, `supervisor-state.json` i `backend-startup.log` dostarczają dowodów źródłowych. Działający niezweryfikowany backend nigdy nie jest duplikowany ani automatycznie kończony.

Usługa właściciela celowo nie uruchamia się ponownie po awarii w trakcie tego samego uruchomienia hosta. Niektóre klasyczne aplikacje używają oddzielnych grup procesów, dlatego nowy właściciel nie może założyć, że wszystkie procesy poprzednika zniknęły. Trwałe potwierdzenie rozróżnia czyste zamknięcie, nowe uruchomienie hosta oraz niepewną własność. Przed odzyskaniem właściciela uzgodnij pozostałe przy życiu procesy; sama zmiana potwierdzenia nie stanowi uzgodnienia. Standardowe `omnitron down` zatrzymuje obie usługi oraz aplikacje, a `omnitron up` uruchamia je ponownie. Restarty samego backendu wykonywane przez OS zachowują aplikacje, gdy dostępny jest certyfikowany punkt kontrolny.

W przypadku zakresu systemowego wykonaj przygotowanie jako właściciel instancji bez uprawnień root poleceniem `omnitron service install --scope system --prepare`, a następnie zleć administratorowi zainstalowanie przejrzanych plików jednostek w zgłoszonych ścieżkach. Jednostki systemowe jawnie wskazują to konto. Nie przygotowuj środowiska uruchomieniowego aplikacji jako root i nie kopiuj sekretów do dyrektyw środowiskowych jednostki. Prywatny rekord nadzoru przechowuje wymagane wartości zmiennych środowiska uruchomieniowego; definicje jednostek zawierają wyłącznie ścieżkę instancji.

### Migracja istniejącego węzła Linux {#migrating-an-existing-linux-node}

Sprzężony demon jest właścicielem swoich procesów aplikacji. Pierwsze przejście na niezależne usługi systemowe wymaga kontrolowanego restartu aplikacji. Kolejne podmiany **backendu** zachowują właściciela, PID aplikacji oraz powiązania zależności w środowisku uruchomieniowym. Wymiana samego właściciela nadal wymaga okna serwisowego.

Przygotuj zapieczętowaną kopię, korzystając z pliku wykonywalnego Node oraz zainstalowanych zależności tego węzła. Przed zatrzymaniem czegokolwiek zweryfikuj czytniki rozruchowe aplikacji, sprawność operacyjną, uprawnienia prywatnego gniazda, tożsamość natywnego nadzorcy oraz zapisane zmienne środowiskowe. Zapisz starą konfigurację, definicje jednostek, rejestracje projektów oraz kopie zapasowe SQLite wykonywane w trybie online; obok działającej instalacji przygotuj nowe jednostki właściciela i backendu oraz konkretną procedurę wycofania.

Wymiana właściciela wymaga również sprawdzenia odzyskiwania aplikacji na zimno w obu kierunkach. Przeprowadź standardowe dopuszczenie wydania względem rzeczywistych rejestracji projektów, danych wejściowych konfiguracji oraz wybranych archiwów zarówno dla wersji kandydującej, jak i wersji do wycofania. Zachowany uchwyt uruchomieniowy działającej aplikacji nie dowodzi, że nowy właściciel zdoła załadować jej wydanie po zmianie tych danych wejściowych. Same pomyślne testy przekazania backendu nie kwalifikują tego odzyskiwania. Przed oknem serwisowym usuń rozbieżności deklaracji; podczas odzyskiwania nie pomijaj weryfikacji skrótów.

Procesy potomne i pule rozruchowe używają zadeklarowanego `cwd` aplikacji, a w razie jego braku — katalogu projektu. Pliki trwałe należą do tego katalogu lub jawnie skonfigurowanego katalogu danych, nigdy do zapieczętowanego środowiska uruchomieniowego właściciela. Zweryfikuj tę granicę na rzeczywistych procesach potomnych; niezmieniony skrót pakietu nie usprawiedliwia nieoczekiwanych zapisów do drzewa zainstalowanego środowiska uruchomieniowego.

Zachowaj dotychczasowe konto instancji, jej katalog domowy oraz powiązania zależności aplikacji. Przeniesienie starszej instalacji należącej do konta root na inne konto stanowi osobną migrację: może wpłynąć na pliki aplikacji, poświadczenia oraz dostęp do kontenerów. Automatyczny przepływ `service install --prepare` nadal wymaga konta bez uprawnień root w przypadku nowych instalacji systemowych. Przejrzana przez administratora migracja istniejącej instancji należącej do konta root musi jawnie zachować tę tożsamość oraz prywatne ścieżki sterujące; nie zezwala ona na drugiego demona ani współdzielone gniazda.

W zatwierdzonym oknie serwisowym wyłącz obserwowanie plików, zatrzymaj aplikacje w sposób kontrolowany, zweryfikuj zakończenie ich procesów, a następnie wycofaj starego demona. Włącz wykonanie rezydentne, wybierz zapieczętowane środowisko uruchomieniowe i zainstaluj dwie niezależnie nadzorowane usługi. Uruchom właściciela przed backendem. Przed przejściem do kolejnego węzła potwierdź pierwotny wykaz aplikacji, sprawność operacyjną, gotowy certyfikat odzyskiwania, oddzielne natywne cgroups oraz trwałe dostarczanie logów.

Zaplanuj uruchomienie procesu oraz gotowość domenową oddzielnie. Procesor strumieniowy może być aktywny podczas odtwarzania pełnego okna obserwacji; sprawne połączenie lub działający PID nie dowodzi, że jego wyniki nadają się do użycia. Ustal budżet czasowy akceptacji na podstawie rzeczywistych wymagań danych danego obciążenia, opóźnienia rozruchu oraz częstotliwości próbkowania. Na przykład pięciominutowe okno danych wejściowych może wymagać dodatkowej pełnej minuty na granicy okna. Ogólny czterominutowy limit czasu kontroli stanu wymusiłby zbędne wycofanie i utworzyłby drugą lukę w tych danych wejściowych.

Zapisuj ostatnią oczekującą kontrolę, jej przyczynę oraz czas, jaki upłynął podczas oczekiwania. Późniejsze udane połączenie zastępuje wcześniejszy błąd gniazda w diagnozie; nie zgłaszaj tego nieaktualnego błędu, gdy faktyczną blokadą jest stan domenowy. Zachowaj pierwotny wynik kontroli stanu i wstrzymaj zależne wyniki do jej pomyślnego zakończenia. Nigdy nie fabrykuj kompletności, nie odtwarzaj pominiętej prognozy ani nie restartuj wielokrotnie sprawnego kolektora, aby usunąć ostrzeżenie dotyczące okna danych. Uwzględnij te same wymagania gotowości w weryfikacji wycofania. Jeśli przywrócenie środowiska uruchomieniowego powiodło się, ale gotowość danych nadal oczekuje, zgłoś te stany oddzielnie i zweryfikuj odzyskiwanie przed zamknięciem wpisu serwisowego.

Wycofanie przywraca własność usług, konfigurację oraz zachowane środowisko uruchomieniowe. Musi najpierw dowieść, że nowy właściciel i jego procesy aplikacji zostały zatrzymane. Zachowaj nowo zapisane logi, potwierdzenia replikacji oraz dane aplikacji: nie nadpisuj ich migawką SQLite sprzed przejścia. Na potrzeby diagnozy zachowaj środowisko uruchomieniowe i dzienniki wykonania nieudanego przejścia.

Zdalne wdrażanie aplikacji rozpoznaje ustabilizowany, zapieczętowany, nadzorowany backend na podstawie wybranego środowiska uruchomieniowego, natywnego procesu nadrzędnego guardiana oraz oddzielnych cgroups właściciela i backendu. Nieaktualny wybór lub niedopasowany proces zostaje odrzucony. Sprzężony przepływ pracy `fleet upgrade` odrzuca niezależnie nadzorowany węzeł przed zatrzymaniem lub ponownym powiązaniem jakiejkolwiek aplikacji. Dla zarejestrowanych zdalnych nadzorowanych backendów używaj `fleet rollout`, a dla lokalnego nadzorcy — `backend upgrade <sealed-runtime>/packages/0/dist`. Zachowaj pakiety frameworków, do których aplikacje nadal się odwołują.

## Metadane sum kontrolnych dla istniejących migracji {#checksum-metadata-on-existing-migrations}

Dodanie zadeklarowanej sumy kontrolnej do istniejącej migracji proceduralnej nie
zmienia wykonywanej przez nią operacji na schemacie. Wspólna kontrola zgodności
używana przy wyborze na zimno i wymianie backendu dopuszcza taką zmianę
wyłącznie wtedy, gdy wszystkie pliki i katalogi migracji pozostają niezmienione,
a składnia wykonywalna rejestru jest identyczna po usunięciu tych literałowych
właściwości sumy kontrolnej. Nazwy, kolejność, zaimportowane powiązania
`up`/`down` oraz odwołania do migracji SQL muszą pozostać bez zmian. Dynamiczne
wpisy, zmieniona treść migracji, hooki, dodatkowe instrukcje oraz zastąpienie
już zadeklarowanej sumy kontrolnej są odrzucane. Inspekcja parsuje rejestry bez
ich importowania i bez wykonywania kodu migracji.

Starszy proces guardian nadal porównuje cały rejestr bajt po bajcie.
Kandydackie CLI wyjaśnia to ograniczenie, zanim rozpocznie wygaszanie połączeń
i zadań. Użyj [istniejącej procedury aktualizacji procesu guardian](#updating-the-guardian),
aby zainstalować wersję guardian z obsługą `migrationChecksumMetadata: 1`,
zachowując wybrany backend, właściciela wykonania oraz procesy aplikacji.
Następnie powtórz `backend upgrade --check` i zweryfikowaną wymianę backendu.
Nie wymaga to wymiany właściciela wykonania; inne zmiany możliwości właściciela
pozostają osobną operacją serwisową.

Ta kontrola zgodności nie przepisuje ani nie przejmuje żadnych wierszy historii
migracji. Historyczne sumy kontrolne o wartości null pozostają nieznane, wraz z
ich oryginalnymi czasami wykonania. Wycofanie do starszego rejestru może usunąć
deklaracje sum kontrolnych, ale nigdy nie usuwa zapisanych sum kontrolnych z
bazy danych. Starsze środowisko uruchomieniowe może nie być w stanie
zweryfikować tych deklaracji; nie wolno tego raportować jako świeżego dowodu
integralności. Zmieniony kod SQL lub schemat nadal wymaga osobnego planu zmian
schematu opisanego poniżej.

## Zgodne rozszerzanie schematu {#compatible-schema-expansion}

Zmiany schematu i wymiana backendu to osobne operacje. Polecenie `omnitron backend schema prepare` odczytuje bazę danych działającego węzła master i zapisuje prywatny plan; `omnitron backend schema apply` stosuje lub wznawia ten plan pod tą samą blokadą doradczą Kysera, co zwykłe migracje Omnitron.

Jeśli aktywny program uruchamiający pochodzi z wersji starszej niż te polecenia, wywołaj zweryfikowanego kandydata bezpośrednio: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Samo zainstalowanie artefaktu nie wybiera go ani nie aktualizuje działającego programu uruchamiającego. Po pomyślnej aktywacji backendu stabilny program uruchamiający używa wybranego wydania.

Przed przygotowaniem aktywuj mostek zgodności obsługujący protokół rozszerzania schematu w wersji 1, zachowując jednocześnie istniejący rejestr migracji. W przypadku niezależnych usług zaktualizuj proces guardian do wydania obsługującego plany zmian schematu. Oba kroki zachowują właściciela wykonania oraz procesy aplikacji. Starszy backend bez protokołu zgodności jest odrzucany.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Przygotowanie instaluje zapieczętowanego kandydata bez wybierania go ani uruchamiania jako backendu. Od wersji Omnitron 0.4.13 wykorzystuje ono tę samą świeżą weryfikację własności co przekazanie backendu: znana kopia zapasowa mająca lokalnego właściciela może być kontynuowana w trakcie inspekcji bazy danych. Taka weryfikacja ani nie anuluje kopii zapasowej, ani nie poświadcza możliwości odzyskania. Zastosowanie schematu nadal wymaga aktualnego certyfikatu gotowości odzyskiwania w stanie bezczynności; samo przygotowanie nie upoważnia do wykonywania DDL. Plan identyfikuje pełne skróty obu środowisk uruchomieniowych, instancję, rzeczywistą tożsamość bazy danych i schematu PostgreSQL, niezmienione treści migracji, uporządkowany rejestr, dokładne nowe sumy kontrolne, bieżącą historię oraz zachowanego właściciela wykonania. Nie zawiera on hasła do bazy danych. Kwalifikują się wyłącznie migracje jawnie zadeklarowane jako wstecznie zgodne rozszerzenia w zweryfikowanej polityce kandydata. Sama nowa nazwa pliku nie wystarcza. Opublikowana polityka wersji 0.4.13 obejmuje wyniki potwierdzeń replikacji, historię metryk, dzierżawy klastra oraz dopuszczające wartość null rekordy przyjmowania do potoków. Każdy kandydat deklaruje obsługiwane rozszerzenia w pliku `schema-expansion-policy.ts`. Wycofanie środowiska uruchomieniowego zachowuje dodane kolumny wraz z ich danymi. Nie wolno uruchamiać destrukcyjnej migracji wycofującej (down), aby usunąć zweryfikowane żądania lub historię odzyskiwania. Zakwalifikuj zachowane środowisko uruchomieniowe przeznaczone do wycofania pod kątem rozszerzonego schematu oraz jego publicznej projekcji DTO.

Operacja apply ponownie weryfikuje działającą instancję oraz bieżący wybór. Trwale publikuje dokładne potwierdzenie zgodności **przed** wykonaniem DDL, a następnie ponownie sprawdza historię na zablokowanym połączeniu Kysera. Czas oczekiwania na uzyskanie blokady bazy danych jest ograniczony do pięciu sekund na blokadę, a dla pojedynczych instrukcji do sześćdziesięciu sekund; zablokowana baza danych zwraca błąd zamiast powodować nieograniczone oczekiwanie na zmianę schematu. Przerwanie pracy koordynatora może pozostawić zatwierdzony plan: uruchom ponownie to samo polecenie `apply`. Zatwierdzone rozszerzenia są rozpoznawane na podstawie zapisanych sum kontrolnych i nie są ponownie wykonywane. Niepowiązane zmiany w historii, rozbieżności (drift), brakujące definicje lub inna baza danych przerywają operację.

Dziennik demona zapisuje teraz nowe sumy kontrolne zawartości w dopuszczającej wartość null kolumnie sum kontrolnych Kysera. Istniejące nazwy, znaczniki czasu i nieznane starsze sumy kontrolne pozostają niezmienione; nie poświadcza to wstecznie starego kodu źródłowego. Inspekcja wyłącznie do odczytu nigdy nie tworzy tej kolumny. Podczas konfiguracji migracji Kysera dodaje ją, utrzymując swoją dotychczasową blokadę. Wdrożony dziennik oraz tożsamość blokady zostają zachowane.

Środowisko uruchomieniowe zapewniające zgodność akceptuje przyszłą historię migracji wyłącznie wtedy, gdy prywatne potwierdzenie odpowiada jego własnemu niezmiennemu artefaktowi, oryginalnym treściom migracji, tożsamości bazy danych oraz każdej zaobserwowanej przyszłej sumie kontrolnej. Obsługuje to również restart na zimno w sytuacji, gdy migracja zostanie już zatwierdzona, lecz koordynator zakończy działanie przed oznaczeniem planu jako ukończonego. Nieznane lub pozbawione sumy kontrolnej przyszłe wiersze są odrzucane. Środowisko uruchomieniowe zapewniające zgodność nie może wycofywać migracji, których nie jest właścicielem.

W kompilacjach zawierających `d52ccdde` alert degradacji pamięci masowej
systemu Linux (**Linux storage degraded**) dodaje migrację PostgreSQL
`018_host_storage_alert` na węźle master oraz migrację `002_host_storage_alert`
na węzłach SQLite. Przed rozszerzeniem uruchom zgodny backend, który potrafi
odróżniać alerty generowane lokalnie od zdarzeń otrzymanych z
uwierzytelnionego węzła. Omnitron weryfikuje zachowany komponent zapisujący
oraz dokładną treść migracji. Wcześniejsze zdarzenie, którego pochodzenia nie
można ustalić, pozostaje w historii jako niezweryfikowane. Węzeł master wiąże
nowy schemat z oboma zapieczętowanymi środowiskami uruchomieniowymi w swoim
lokalnym potwierdzeniu. Węzeł SQLite stosuje swoją migrację podczas
uruchamiania i może powrócić do tego zgodnego backendu z nienaruszoną lokalną
historią.
[Diagnostyka pamięci masowej hosta](./diagnostics.md#host-storage-health)

Aby powrócić do zachowanego mostka, użyj polecenia `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Schemat pozostaje rozszerzony. Zarówno aktualizacja, jak i wycofanie ponownie weryfikują zastosowany plan i bazę danych; opcja `--schema-plan` nie jest ogólnym sposobem na obejście kontroli zgodności. Zachowaj plan, potwierdzenie, indeks potwierdzeń oraz oba zapieczętowane wydania tak długo, jak długo może być wymagane wycofanie.

Od wersji Omnitron 0.4.13 zatrzymana instancja zarządzana może wybrać zainstalowane środowisko uruchomieniowe na podstawie tych samych zastosowanych dowodów:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Baza danych jest sprawdzana za pośrednictwem prywatnego, nadzorowanego kontekstu uruchomieniowego. Pierwotny plik binarny wycofania pozostaje przypięty; poprawiony kandydat musi zachować pełne drzewo migracji dla węzła master oraz węzłów odpowiadające wersji docelowej. Opublikowane zatwierdzenie, tożsamość bazy danych, kolejność w rejestrze, sumy kontrolne i historia są ponownie weryfikowane. Inspekcja wykorzystuje sesje PostgreSQL wyłącznie do odczytu. Nie oznacza to wykonania żadnego DDL ani udzielenia nowego zatwierdzenia. Nadal obowiązują standardowe wymaganie dotyczące zatrzymania usługi oraz przegląd infrastruktury. Inne utrwalone formaty, takie jak zweryfikowana nieznana kopia zapasowa, mogą niezależnie uniemożliwić użycie starszego backendu, nawet gdy jego schemat SQL jest zgodny.

Po wycofaniu na poziomie aplikacji addytywny schemat może być już zatwierdzony.
Dla poprawionego kandydata o **identycznych definicjach migracji** przygotuj
nowe powiązanie na podstawie zachowanego, zastosowanego planu:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Przygotowanie weryfikuje pierwotne zapieczętowane środowiska uruchomieniowe,
tożsamość bazy danych, kolejność w rejestrze, treści migracji, sumy kontrolne
oraz pełną historię wykonania. Zachowuje pierwotny punkt odniesienia; starsze
nieznane sumy kontrolne pozostają nieznane. Zastosowanie nowego powiązania
zakłada tę samą blokadę migracji i nie wykonuje żadnego DDL, jeśli zweryfikowane
rozszerzenie jest już kompletne. Nieukończony plan należy najpierw wznowić; nowa
migracja, zmieniona historia lub obce środowisko uruchomieniowe do wycofania są
odrzucane. Oryginalny plan i potwierdzenie pozostają dostępne na potrzeby audytu
i wycofania.

Ten przepływ pracy obejmuje obecnie rozszerzenia bazy PostgreSQL na węźle master. Przejścia lokalnych baz SQLite na węzłach, destrukcyjne zmiany schematu, zmiany kolejności oraz modyfikacje wdrożonych treści migracji wymagają osobnego wdrożenia. Żaden publiczny punkt końcowy Console nie może wykonywać planów schematu ani lokalnych artefaktów.

## Aktualizacja guardiana {#updating-the-guardian}

Polecenie `omnitron backend guardian` administruje guardianem niezależnie od wybranego backendu i właściciela wykonania. W przypadku obsługiwanych usług użytkownika oraz kwalifikujących się usług systemowych Linux należących do użytkownika root polecenie `omnitron backend guardian prepare` zapisuje plan, a `omnitron backend guardian apply` go stosuje lub wznawia:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Do polecenia `guardian prepare` przekaż katalog główny zapieczętowanego środowiska uruchomieniowego, a nie jego podkatalog `packages/0/dist`. Ten skompilowany katalog służy jako wejście dla `backend upgrade`; instalator guardiana sam odnajduje potrzebne pliki na podstawie manifestu środowiska uruchomieniowego. Sprawdzona procedura wycofania zmian korzysta z zapisanego artefaktu każdej roli, gdy wydania te różnią się między sobą.

Użyj administracyjnego środowiska uruchomieniowego udostępniającego opcję `--check`. Odczytuje ono przygotowany plan i ponownie weryfikuje wybrany backend, właściciela, inwentarz, oczekujące operacje, natywną jednostkę oraz granicę zatrzymania w systemie Linux bez rozpoczynania przejścia. Przed zatwierdzeniem sprawdź obecność pól `phase: prepared` i `checked: true`. Zakończony plan zwraca wcześniejsze potwierdzenie z `checked: false`, co nie stanowi świeżej kontroli gotowości. Etap apply wykonuje te sprawdzenia ponownie w ramach dzierżawy instalacji.

Po przejrzeniu bieżących dowodów zastosuj ten sam plan osobnym poleceniem.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Jeśli zainstalowany program uruchamiający pochodzi sprzed wprowadzenia tych poleceń, wywołaj bezpośrednio plik wykonywalny `node` z kandydującego pakietu oraz `packages/0/dist/cli/omnitron.js`. Przygotowanie weryfikuje i instaluje zapieczętowane administracyjne środowisko uruchomieniowe, zapisuje załadowany plik jednostki oraz bieżące tożsamości właściciela i aplikacji, a także tworzy prywatny plan. Nie zatrzymuje ono żadnych usług. Zapis zawiera oryginalną konfigurację nadzoru i jednostkę na potrzeby odzyskiwania; nie publikuj jego treści.

Działający backend udostępnia swoją publiczną ścieżkę gniazda poprzez uwierzytelnioną prywatną usługę sterującą. Odczyt tej konfiguracji nie wymaga certyfikatu odzyskiwania. Przy `backupHandoffProtocol: 1` plan zapisuje również dokładny wykaz lokalnie posiadanych prób utworzenia kopii zapasowej, które przejście może anulować. Etap przygotowania oraz `--check` wyłącznie sprawdzają te operacje. Operacje przywracania, nieznane wyniki oraz operacje bez potwierdzonej lokalnej własności pozostają czynnikami blokującymi.

Zastosowanie planu przekazuje przejrzane odniesienia do zwykłej procedury przekazania backendu. Przed przygotowaniem oraz ponownie względem zamrożonego punktu kontrolnego przed wycofaniem starego guardiana przejście ponownie waliduje wybrany artefakt backendu i kontrakt przejęcia. Próba, która została już zakończona, zostaje odnotowana bez ponownego wykonania; nowa lub zmieniona aktywna próba wymaga nowego planu. Po wygaszeniu zatwierdzonych kopii zapasowych backend uzyskuje swój ścisły punkt kontrolny i zapisuje intencję aktywacji. Dopiero wtedy Omnitron zatrzymuje natywne zadanie systemowe guardiana, podmienia jego jednostkę i prywatną konfigurację, po czym uruchamia nowego guardiana. Istniejące wydanie backendu zostaje przywrócone z nową epoką kontrolera. Procesy właściciela i aplikacji pozostają w swoim osobnym zadaniu. Żądania z CLI i Console są wstrzymywane na czas przywracania kontroli nad backendem.

W razie utraty odpowiedzi z etapu przygotowania plan pozostaje w stanie `preparing` z utrwalonym polem SHA-256 `prepareBinding` przypinającym identyfikator planu, skrót środowiska uruchomieniowego, PID, rewizję wyboru, uprawnienie kontrolera oraz skróty konfiguracji (czyszczonym przy przerwaniu). Kontynuacja tego samego planu musi zaobserwować oryginalny bilet kontrolera i zgodne powiązanie; nigdy nie powtarza niepotwierdzonego przygotowania ani nie zakłada powodzenia na podstawie braku odpowiedzi.

Pula może poddać proces roboczy recyklingowi, podczas gdy plan czeka na przegląd. Jeśli sprawdzenie tylko do odczytu odrzuci zmieniony inwentarz przed wycofaniem starego guardiana, przygotuj świeży plan i przejrzyj nowe dowody dotyczące PID i inwentarza. Zachowaj stare potwierdzenie. Zmiana po rozpoczęciu przejścia wymaga inspekcji oryginalnej fazy i punktu kontrolnego.

Plan można wznowić: uruchom to samo polecenie `apply` po przerwaniu pracy koordynatora. Odrzuca ono zmienione jednostki, innego właściciela, zmieniony inwentarz aplikacji oraz sprzeczną aktywację. Zakończony plan zwraca oryginalne potwierdzenie bez uruchamiania kolejnego procesu; bieżący stan sprawdzisz poleceniem `omnitron backend status`. Aby wrócić do poprzedniego guardiana, przygotuj nowy plan dla jego zachowanego i zapieczętowanego środowiska uruchomieniowego. Nie jest wykonywana żadna migracja bazy danych, a kontrole zgodności kandydującego backendu pozostają w mocy.

Wymiana guardiana obsługuje usługi użytkownika launchd/systemd oraz usługi systemowe Linux należące do użytkownika root z załadowaną jednostką, którą można niezależnie zatrzymać. W zakresie systemowym przygotowanie sprawdza zainstalowaną jednostkę, jej plik wykonywalny, propagację zatrzymania, hooki oraz pliki drop-in. Etap zastosowania ponownie weryfikuje te właściwości i zachowuje konto, środowisko oraz katalog roboczy jednostki. Dla instalacji sprzed wprowadzenia zabezpieczonego barierą przekazania floty przygotuj i przejrzyj osobny plan dla guardiana. Aktualizacja środowiska uruchomieniowego właściciela wykonania nadal wymaga okna serwisowego aplikacji.

W systemie Linux cała grupa cgroup guardiana musi zawierać wyłącznie zapisanego guardiana i backend, bez zajętych grup podrzędnych. Odmowa raportuje względną nazwę grupy oraz oczekiwane i zaobserwowane PID-y niezależnie od stanu zamrożenia lub niejednoznaczności grupy. Kontrola stanu może na chwilę uruchomić inny proces w grupie głównej. Podczas przygotowania Omnitron może odczekać do 1,5 sekundy między pełnymi inspekcjami, gdy oba oryginalne procesy są obecne. Weryfikuje wtedy te same czasy życia procesów i akceptuje plan dopiero po opuszczeniu grupy przez dodatkowy proces. Jeśli odmowa się utrzymuje, sprawdź zgłoszone PID-y. Brakujący proces, zajęta grupa podrzędna lub niejednoznaczny stan grupy powodują błąd inspekcji. Przegląd i zastosowanie sprawdzają bieżący zakres natychmiast, włącznie z kontrolą przed zatrzymaniem jednostki.

Jądro definiuje `cgroup.procs` jako nieuporządkowany zbiór procesów i może powtórzyć PID podczas odczytu. Mechanizm odczytu normalizuje kolejność i powtarzające się wpisy, zachowując przy tym ścisłe odrzucanie dodatkowych lub brakujących procesów. Czasy życia procesów, tożsamości plików wykonywalnych oraz przynależność do cgroup są sprawdzane niezależnie dwukrotnie; normalizacja nie znosi tych kontroli. Zobacz [interfejs Linux cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Monitor punktu kontrolnego odzyskiwania ponawia próbę pobrania zajętej migawki jeden raz po 250 ms. Pozwala to uniknąć wielokrotnego próbkowania krótkiego zrzutu metryk w tej samej fazie wspólnego pięciosekundowego okresu. Zajęty właściciel nigdy nie zostaje certyfikowany: generacja kontrolera, operacje w toku i rewizja własności muszą nadal być zgodne. Utrzymujący się stan zajętości pozostaje w stanie `pending`, a zatrzymanie monitora anuluje zaplanowane ponowienie.

## Granice zamykania właściciela wykonania {#owner-shutdown-boundaries}

Aktualizacja właściciela wykonania jest operacją serwisową odrębną od przekazania backendu. Wygaś aplikacje za pośrednictwem prywatnej usługi sterującej właściciela, sprawdź, czy ich PID-y się zakończyły, zażądaj łagodnego zamknięcia właściciela i zaczekaj na jego trwałe czyste potwierdzenie przed wyładowaniem lub wymianą natywnej usługi. Przekroczenie limitu czasu oznacza nieudane przejście; nie uruchamiaj drugiego właściciela ani nie przechodź do kolejnego hosta.

Nowe jednostki systemd dla właściciela używają `SendSIGKILL=no`, zachowując jednocześnie swoją grupę cgroup oraz `Restart=no`. Przekroczenie limitu czasu zatrzymania pozostawia nierozstrzygnięte procesy do jawnego odzyskania; nie upoważnia do wymuszonego zabicia procesów. Już zainstalowane jednostki zachowują dotychczasowe ustawienia do czasu sprawdzonej aktualizacji jednostki. Usługa launchd zachowuje swój skończony systemowy limit czasu: dokończ prywatne łagodne zamknięcie przed wyładowaniem jej zadania zamiast ustawiać nieskończony systemowy limit czasu zamykania.

Właściciel loguje etapy zamykania (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Błędy zatrzymywania aplikacji nie pomijają końcowej próby zakończenia menedżera procesów. Każde niepowodzenie zatrzymania aplikacji, wygaszania menedżera, jego zakończenia lub utrwalania stanu uniemożliwia wydanie czystego potwierdzenia; kolejne wywołania zamknięcia zachowują ten nieudany wynik. Czasy życia natywnych PID-ów oraz puste grupy procesów nadal muszą być weryfikowane niezależnie. Publiczna metoda `stopAll` aplikacji pozostawia menedżer gotowym do użycia; wyłącznie właściciel/cykl życia wykonuje jego końcowe zamknięcie. Zachowaj nieczyste potwierdzenie oraz natywny dziennik. Odzyskiwanie wymaga dowodu na zapisany czas życia właściciela, zatrzymany inwentarz aplikacji oraz puste systemowe grupy procesów; sama zmiana potwierdzenia nigdy nie jest dowodem. Zachowaj te dowody oraz oryginalne potwierdzenie podczas zapisywania jawnego uzgodnienia.

Jawne uzgodnienie po awarii obsługuje usługę launchd w systemie macOS oraz usługi systemowe systemd w systemie Linux. CLI pieczętuje natywną obserwację przed oddzielnie zatwierdzonym wygaszeniem, a następnie weryfikuje ją ponownie przed wydaniem jednorazowego potwierdzenia. Przygotowanie wymaga udowodnienia, że wszystkie zapisane poprzednie tożsamości właściciela już nie istnieją i nie ma aktywnego gniazda właściciela. Nadal działający backend/guardian i jego gniazdo pozostają w zapieczętowanym inwentarzu; nie uniemożliwiają one przygotowania planu do przeglądu. Muszą zostać zatrzymane — wraz ze wszystkimi zapisanymi procesami aplikacji i gniazdami — przed wydaniem potwierdzenia. Przygotowanie nigdy nie autoryzuje wygaszenia ani nie uruchamia nowego właściciela. Zastępczy właściciel sprawdza te same dowody w ramach blokady jądra z dziedziczonym deskryptorem (`lockf` w macOS, `flock` w systemie Linux). Zakończenie procesu pomocniczego pozostawia blokadę utrzymywaną przez Node; śmierć procesu zwalnia ją bez usuwania nieaktualnego pliku blokady. Oryginalne nieczyste potwierdzenie pozostaje nienaruszone, a trwały zapis wykorzystania zapobiega ponownemu użyciu przy przerwanej publikacji potwierdzenia.

Dowody w systemie macOS wiążą domenę launchd i UUID sesji rozruchu, tożsamości startowe PID, zaobserwowane procesy potomne, zachowane grupy procesów oraz gniazda Unix w katalogu wykonania. Obejmują one także procesy robocze spoza Node. Bariery czasu życia hosta i procesu współdzielą stabilne pole `kern.bootsessionuuid`; zmiana starszego tekstu `kern.boottime` nigdy nie stanowi dowodu ponownego uruchomienia. Nieczyste starsze potwierdzenie zostaje zachowane i można je powiązać z bieżącym UUID wyłącznie w ramach jawnego, zapieczętowanego uzgodnienia. Czyste starsze potwierdzenia zamknięcia pozostają ważne przy zwykłym uruchamianiu; składanie logów zachowuje nieporównywalne aktywne procesy zapisujące ze starszej wersji. Czasy uruchomienia procesów są zbierane w UTC według jednego wspólnego kontraktu tożsamości na potrzeby odzyskiwania logów, natywnych dowodów właściciela oraz koordynacji wdrożeń. Starsza tożsamość w czasie lokalnym pozostaje niejednoznaczna, dopóki jej PID żyje; zmiana strefy czasowej obserwatora nie może udowodnić śmierci procesu ani zwolnić bariery aktualizacji. Nowe plany odzyskiwania dla macOS używają protokołu 2, dzięki czemu wcześniejsze narzędzia odzyskiwania odrzucają je zamiast błędnie interpretować tożsamość UTC. Dla takiego planu użyj aktualnego narzędzia odzyskiwania i właściciela; starszy właściciel wymaga osobno przejrzanej, zgodnej procedury odzyskiwania. Dzienniki wdrożeń zachowują wartość null w starszym polu czasu startu obok kanonicznego czasu życia, dzięki czemu starsze backendy zachowawczo utrzymują aktywny proces zapisujący podczas wycofywania zmian. W przeciwieństwie do grup cgroup w systemie Linux grupy procesów nie są w stanie ujawnić niezapisanego procesu, który odłączył się i został przepięty do innego procesu nadrzędnego przed obserwacją. Przekaż kompletną zapisaną kohortę i niezależnie skontroluj wygaszenie; niekompletne natywne obserwacje blokują odzyskiwanie. Odzyskiwanie nigdy nie wysyła sygnałów do procesów ani nie przejmuje ich uchwytów. Zobacz [procedurę odzyskiwania w CLI](./cli.md#recover-after-an-execution-owner-crash).

## Zmiana trasowania logów właściciela wykonania {#changing-owner-log-routing}

Jednostka launchd generowana przez bieżącą wersję Omnitron zachowuje ustrukturyzowany strumień stdout wraz ze stderr; systemd korzysta z natywnego dziennika. Ścieżki i granice retencji znajdziesz w sekcji [dzienniki właściciela wykonania i nadzorcy](./observability.md#owner-and-supervisor-journals). Wcześniej wygenerowane jednostki launchd mogą nadal zawierać `StandardOutPath=/dev/null`.

W przypadku korekty obejmującej wyłącznie logowanie zachowaj dokładnie to samo środowisko uruchomieniowe właściciela, plik wykonywalny Node, argumenty, zmienne środowiskowe oraz politykę restartu. Wykonaj kopię zapasową zainstalowanej jednostki i zmień wyłącznie jej miejsce docelowe dla stdout. Przygotuj wycofanie zmian przed wyładowaniem zadania: sama zmiana pliku plist na dysku nie naprawi stdout działającego właściciela. Zatrzymaj łagodnie backend i właściciela, zweryfikuj czyste potwierdzenie zamknięcia właściciela, przeładuj poprawione zadanie, a następnie przywróć backend oraz dokładny inwentarz aplikacji. Potwierdź, że nowe rekordy JSON i stderr trafiają do miejsca docelowego. Jeśli uruchomienie lub kontrola stanu aplikacji nie powiodą się, zatrzymaj łagodnie kandydujące zadania i przeładuj zapisaną jednostkę z tym samym przypiętym środowiskiem uruchomieniowym. Zachowaj bazy danych i dane eksperymentów; nie przywracaj nieaktualnej migawki bazy danych, nadpisując nowe zapisy. Niepewne zamknięcie właściciela wymaga uzgodnienia, a nie automatycznego uruchomienia drugiego właściciela.

## Długotrwałe klienty RPC {#long-lived-rpc-clients}

Backend nawiązuje również ponowne połączenie z rezydującym właścicielem wykonania po zerwaniu prywatnego gniazda. Każde połączenie ponownie sprawdza właściciela i uprawnienia gniazda, a następnie weryfikuje tożsamość właściciela przed wysłaniem zachowanych kursorów zdarzeń, potwierdzeń lub mutacji. Inny właściciel nigdy nie jest przejmowany automatycznie. Odpytywanie obserwacji korzysta z własnego transportu z czterosekundowym limitem czasu żądania; powolne żądanie monitorowania nie może gromadzić porzuconych cykli odpytywania ani przerywać długotrwałej operacji aplikacji. Błąd potwierdzenia generuje odrębną diagnostykę niż błąd obserwacji. Oba stany ustępują po pomyślnym zakończeniu odpowiedniej operacji.

Równoległe żądania obserwacji współdzielą tę samą oczekującą operację. Aktywacja odtwarzania czeka na zakończenie tej operacji, w tym na utrwalenie i potwierdzenie, zamiast kończyć się przedwcześnie tylko dlatego, że okresowe odpytywanie jest już w toku. Nieudany zapis lub nieudane potwierdzenie nadal pozostawiają rekordy w dzienniku właściciela i zgłaszają diagnostykę dostarczania; samo zakończenie obserwacji nie jest dowodem trwałego dostarczenia.

Klienty zwracane przez `createDaemonClient()` oraz klient TCP floty ponownie łączą się przy następnym wywołaniu po rozłączeniu backendu. Uchwyty usług uzyskane za pomocą `client.service(name)` pozostają użyteczne: każde wywołanie rozwiązuje usługę względem bieżącego połączenia. Netron nadal odpowiada za wykrywanie, serializację, zdalne właściwości i transport strumieni.

Powtarzane lub równoległe wywołania `Netron.connect(address)` współdzielą jeden trwały węzeł równorzędny w ramach danej instancji. Jawne zastąpienie anuluje nieaktualne zaplanowane ponowne połączenie. Odrębne podmioty lub połączenia z niezależnymi właścicielami wymagają osobnych instancji Netron z unikalnymi identyfikatorami.

Uzgodnienia połączenia w transporcie binarnym mają ograniczony czas trwania. Rozłączenie natychmiast odrzuca nieukończone połączenie; zatrzymanie Netron anuluje oczekujące uzgodnienia i timery ponownego łączenia. Opóźnione rozłączenie z poprzedniego połączenia nie może usunąć zastępczego węzła równorzędnego o tej samej tożsamości.

Wywołanie, które zostało już wysłane w chwili awarii połączenia, jest natychmiast odrzucane błędem `TransportLostError` wraz z jego `pendingPacketId`. Oznacza to nieznany wynik, a nie przekroczenie limitu czasu żądania. **Nigdy nie jest ono automatycznie ponawiane:** brak odpowiedzi nie dowodzi, że mutacja nie została zatwierdzona. Przed podjęciem decyzji o ponownym wysłaniu sprawdź identyfikator operacji lub bieżący stan. Aktywne strumienie i referencje należące do starego połączenia muszą zostać ponownie otwarte przez swojego konsumenta.

Podczas uporządkowanego przekazania nowe żądania i zadania otrzymują jawną odmowę `SHUTTING_DOWN`, podczas gdy przyjęta praca jest doprowadzana do końca. Wymuszone rozłączenie nadal może sprawić, że odpowiedź będzie niedostępna. Dostarczanie utrwalonych logów i metryk to odrębny protokół: dzienniki i kolejki wychodzące (outbox) zachowują pierwotne identyfikatory do chwili potwierdzenia trwałego zapisu (commit) w bazie danych, dzięki czemu utracone potwierdzenia można bezpiecznie odtworzyć. Zobacz [przechwytywanie, utrwalanie i odtwarzanie](./observability.md#capture-persistence-and-replay). Ogólne wywołania RPC, aktywne strumienie i dowolne procedury obsługi zdarzeń nie zyskują trwałego dostarczania wskutek ponownego połączenia transportu.

Przed poleganiem na podmianie backendu zaktualizuj długo działających konsumentów do tego klienta. Aktualizacja backendu nie może zastąpić kodu klienta już załadowanego w innym procesie; starsi konsumenci, którzy przechowują surowy obiekt proxy usługi, wymagają osobnego, kontrolowanego restartu ze zaktualizowaną zależnością. Przypnij wersję tej zależności niezależnie od backendu, zwłaszcza w przypadku aplikacji z zarejestrowanymi kontrolami integralności środowiska uruchomieniowego.

## Krótkotrwałe sondy gniazd {#short-lived-socket-probes}

Titan PM sprawdza stare pliki gniazd Unix przed rozważeniem ich usunięcia. Aktywne połączenie pozostaje otwarte do pierwszego powitania serwera, osiągnięcia EOF lub upływu ograniczonego limitu czasu 250 ms; jedynie jawny błąd `ECONNREFUSED` na starej ścieżce bez właściciela zezwala na usunięcie. Zapobiega to natychmiastowemu zamknięciu tuż przed wysłaniem powitania przez zachowaną aplikację podczas uruchamiania backendu.

Netron anuluje również niewysłane powitanie po zamknięciu połączenia i obserwuje wynik zapisu. Oczekiwane zamknięcie przed uzgodnieniem połączenia jest zdarzeniem debugowania; błąd zapisu na otwartym połączeniu jest błędem zawierającym `connectionId`, transport oraz `phase: handshake`. Nie tłum wszystkich błędów zapisu w transporcie: nieudane wywołanie RPC aplikacji wymaga własnej oceny dostarczenia.

## Przerwana operacja {#interrupted-operation}

Przed podjęciem działań sprawdź błąd pierwotnego polecenia oraz prywatny katalog wykonania. Nigdy nie wypisuj ani nie publikuj zawartości punktów kontrolnych: zawierają one rozwiązaną konfigurację i zmienne środowiskowe.

| Stan | Działanie |
| --- | --- |
| Wymagany jest stan tylko do odczytu, gdy publiczne RPC jest niedostępne | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` raportuje fazę, `previousAdoptionChecked` oraz `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` lub `unconfirmed`) bez modyfikowania stanu |
| Przygotowano, pierwotny backend nie zakończył jeszcze działania | `omnitron backend abort /absolute/private/handoff-ID.json` wznawia jego działanie |
| Backend zakończył działanie lub kandydat zawiódł; żaden backend nie działa | `omnitron backend recover /absolute/private/handoff-ID.json` przywraca poprzedni artefakt z nową epoką |
| Następca jest gotowy, ale publikacja wyboru została przerwana | `backend recover` weryfikuje jego artefakt, właściciela, epokę i inwentarz, a następnie potwierdza ten istniejący proces |
| Wstrzymanie `prepared` w nadzorowanej instalacji użytkownika macOS po tym, jak przywrócone źródło opublikowało `ready` i zakończyło działanie | `omnitron --json backend recover --certified-source --check`, a następnie `--review <sha256>`, aby zarchiwizować niepotwierdzone wstrzymanie i autoryzować kontynuację tego samego wydania |
| Znacznik backendu należy do niepowiązanego działającego procesu lub pierwotnego aktywnego backendu | Odzyskiwanie odmawia przejęcia; sprawdź go lub przerwij przygotowanie, w którym pierwotny backend nie został jeszcze wycofany |
| Właściciel przestał działać, inwentarz uległ zmianie lub punkt kontrolny jest nieaktualny | Automatyczne odzyskiwanie jest odrzucane; przed zaplanowaniem prac konserwacyjnych uzgodnij rzeczywisty stan aplikacji |
| Zatwierdzenie w dzienniku jest niepewne | Odzyskiwanie odczytuje trwałe zezwolenie przed przygotowaniem kolejnej epoki |

Punkty kontrolne odzyskiwania opisują konkretną podmianę, a nie stale aktualizowaną kopię zapasową stanu projektu. Nie wolno ich odtwarzać po niepowiązanych zmianach konfiguracji lub aplikacji.

W przypadku nadzorowanych instalacji użytkownika macOS, w których poprzedni backend zakończył działanie, podczas gdy właściciel pozostał w stanie `prepared`, odzyskiwanie ze stanu przygotowanego źródła wymaga zastępczego procesu guardian ogłaszającego `preparedSourceRecoveryProtocol: 1`. Podmiana procesu guardian weryfikuje między wywołaniami `bootout` i `bootstrap` zarówno zakończony PID, jak i wyładowany nadzór launchd oraz zapisuje `started` przed `bootstrap`, dzięki czemu wznowienie przerwanego kroku nigdy nie wysyła zduplikowanych wywołań `bootout` ani `bootstrap`. Podczas trwałego wstrzymania proces guardian anuluje wyłącznie dokładnie ten pierwotny niezatwierdzony bilet i wysyła żądanie jednego biletu zastępczego ze swoim utrwalonym `controllerId`, zamiast ponawiać utracone potwierdzenie.

Podczas weryfikacji odzyskanej infrastruktury przy przekazaniu typu `preparedSource` zamrożona sonda kondycji Docker, która przekroczyła limit czasu (`exitCode: -1`), może zostać zastąpiona późniejszą pozytywną sondą (`exitCode: 0`) wyłącznie dla tego samego identyfikatora kontenera, wartości `startedAt`, stanu działania/kondycji (running/healthy) oraz ściśle rosnących znaczników czasu. Polecenie `omnitron backend installation --recovery` oddziela kontrole środowiska od kontroli mechanizmu zapisu i raportuje dokładne kategorie `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` lub `missing`). Podczas kontynuacji `--certified-source` rotacja puli workerów jest dozwolona wyłącznie wtedy, gdy przynależność aplikacji, generacje, obserwacje i liczby workerów są zgodne, a przejęcie natywnej infrastruktury przechodzi ponowną weryfikację.

## Diagnostyka i dostęp {#diagnostics-and-access}

Polecenie `omnitron status --json` zawiera sekcję `execution`; polecenie `omnitron backend status --json` raportuje PID i tożsamość właściciela, epokę kontrolera, fazę, wiek obserwacji oraz blokery. Brak połączenia z właścicielem oznacza, że stan aplikacji jest nieznany. Backend nie wnioskuje o zatrzymaniu aplikacji na podstawie awarii kanału sterowania. Pole `execution.connection` raportuje `connected`, `unavailable` lub `owner-changed`, znacznik czasu ostatniej udanej obserwacji oraz konkretny błąd. Obserwacja starsza niż pięć sekund jest uznawana za niedostępną jeszcze przed zwróceniem błędu przez żądanie. Polecenie `omnitron backend status` korzysta z niezależnego punktu końcowego stanu sterowania, jeśli nie można odczytać inwentarza aplikacji. Widok Settings → General w Console wyświetla te same informacje o połączeniu oraz PID procesu guardian zapewniającego niezależny nadzór; jego pasek stanu oznacza zachowane liczby aplikacji jako nieaktualne i niezależnie sprawdza osiągalność backendu.

Gdy zarówno właściciel, jak i backend zawierają zmianę `df0cf685`, rutynowe odpytywanie stanu i kontrole przekazania wymieniają tożsamości procesów, stan kondycji oraz kursory zdarzeń. Żądanie ostatnich danych wyjściowych aplikacji odczytuje końcówkę jej wyjścia na żądanie. Podczas aktualizacji kroczącej starszy węzeł równorzędny nadal korzysta z pełnego inwentarza. Zwykłe polecenie `omnitron logs` nadal odczytuje przechwycone rekordy, w tym zachowaną historię.

Ograniczony bufor bieżących obserwacji właściciela przechowuje 10 000 zdarzeń. Nie jest to trwałe archiwum logów. Zaktualizowane pary właściciel/backend przechwytują pełne rekordy aplikacji w prywatnym dzienniku SQLite, a następnie potwierdzają dokładne identyfikatory i zawartość dopiero po zatwierdzeniu transakcji w bazie danych oraz projekcji do plików. Wartość `capture: legacy-owner` identyfikuje starszą, ulotną ścieżkę, której bieżące komunikaty logów mogą być obcinane do 4096 znaków; aktualizacja samego backendu nie może tego naprawić. Niepotwierdzone bieżące obserwacje mogą zostać odtworzone po podmianie, a przepełnienie bufora pozostaje widocznym sygnałem diagnostycznym. Aby ocenić trwałe dostarczanie niezależnie od bufora bieżącego, użyj [stanu przyjmowania danych](./observability.md#interpreting-diagnostics) oraz potwierdzeń replikacji.

Role użytkowników (przeglądającego, operatora i administratora) oraz jawna tożsamość obserwatora sieci mesh mogą odczytywać stan backendu. Aktywacja artefaktu wymaga lokalnego gniazda Unix administratora. Administratorzy HTTP nie mogą uzyskać dostępu do tego prywatnego adresu sterowania. Netron egzekwuje politykę metod dla tożsamości wywołującego. Lokalne CLI używa tożsamości administratora autoryzowanej przez system operacyjny na gnieździe Unix. Console korzysta z zalogowanego konta przez HTTP i WebSocket. Ścieżki wykonywalnych artefaktów są akceptowane wyłącznie za pośrednictwem lokalnego interfejsu administracyjnego.

Lokalna topologia aplikacji pozostaje u właściciela. Publiczne transporty backendu nawiązują ponowne połączenie podczas aktualizacji. Bezpośredni zewnętrzni konsumenci usług aplikacji udostępnianych wcześniej przez transport Netron demona nie są automatycznie przekierowywani do właściciela; zweryfikuj te integracje przed włączeniem rezydującego wykonania.

Zmienna `OMNITRON_HOME=/absolute/instance` wybiera odizolowany katalog stanu demona na potrzeby testów lub oddzielnie skonfigurowanej instancji. Kontenery Console mają nazwę oraz etykietę własności specyficzne dla danej instancji; domyślna instancja zachowuje nazwę `omnitron-nginx`. Starszy kontener musi potwierdzić własność poprzez swoje podmontowanie konfiguracji, zanim będzie mógł zostać zastąpiony lub zatrzymany. Zatrzymanie instancji bez włączonego Console nigdy nie usuwa kontenera Console. Ścieżki aplikacji i infrastruktura stosu nie są przemapowywane; nadal wymagane są odrębne punkty nasłuchu oraz konfiguracja infrastruktury. Nie zmieniaj zmiennej `HOME` powłoki w celu odizolowania demona.

## Aktualizacja floty zarządzanych backendów {#upgrade-a-fleet-of-managed-backends}

Samodzielny kontroler może dystrybuować i aktywować backend Omnitron na maksymalnie 128 zarejestrowanych zdalnych serwerach Linux z niezależnym nadzorem systemd. Wszystkie maszyny docelowe muszą mieć przypięty klucz hosta SSH, sprawnie działającego właściciela wykonania oraz guardiana ogłaszającego obsługę `kernelHandoff@1`. Kontroler aktualizuje serwery we wskazanej kolejności i weryfikuje każde przekazanie przed skontaktowaniem się z kolejnym serwerem w celu aktywacji. Procesy aplikacji pozostają przy swoim dotychczasowym właścicielu.

Planowanie aktualizacji floty uruchamia na każdym węźle standardowe polecenie kandydata `backend upgrade --check`. Dzięki temu CLI, Console oraz aktualizacja lokalna korzystają z tych samych kontraktów właściciela, poświadczonego zakresu bazy danych i reguł zgodności migracji. Samodzielny worker sprawdza swój rejestr SQLite; kontroler lub dołączony worker sprawdza również rejestr PostgreSQL. Zgodne metadane sum kontrolnych wymagają guardiana potrafiącego je zweryfikować. Faktyczne zmiany schematu nadal wymagają odrębnego przejścia bazy danych — aktualizacja floty nie stosuje migracji ani nie omija odmowy guardiana. Nadzorca ponownie weryfikuje tożsamość kandydata oraz działających procesów podczas stosowania przejrzanego planu.

W przypadku starszego guardiana zakwalifikuj jego przejście na natywnym systemie Linux przed oknem serwisowym. Uruchom zestaw testowy z repozytorium na odizolowanym hoście natywnym albo skorzystaj z przepływu pracy **Kwalifikacja przekazania zarządzanego backendu**, podając pełne commity wersji obsługującej oraz kandydującej, a także dokładną docelową wersję Node. Publikacja w GitHub ani npm nie jest wymagana do kwalifikacji ze zweryfikowanych źródeł lokalnych. Wynik musi identyfikować dokładne testowane artefakty i role uruchomieniowe; test wyłącznie w kontenerze nie kwalifikuje natywnego nadzoru nad usługami. Test uruchamia aplikację, podmienia guardiana, weryfikuje tożsamość właściciela oraz przeprowadza aktualizację i wycofanie backendu, sprawdzając równocześnie żądania i logi aplikacji.
Pełny scenariusz natywny najpierw aktualizuje guardiana, a następnie pod jego nadzorem weryfikuje podmianę i wycofanie backendu, odzyskiwanie po awarii oraz wycofanie guardiana przy przerwanym działaniu koordynatora. Odrębny scenariusz `--backend-only` celowo zachowuje pierwotnego guardiana i kwalifikuje wyłącznie tę węższą operację.

Ten sam natywny zestaw testowy kwalifikuje również podmianę właściciela wykonania przy użyciu flagi `--owner-roundtrip`. Weryfikuje, czy przejrzany zakres zasobów zawiera dokładnie prywatną aplikację licznika i żadnych przypisanych kontenerów, a następnie wykonuje standardowe zatrzymanie stosu powiązane ze skrótem (digest). Ta sama operacja działa z zachowanym starym backendem oraz z kandydatem; ten zestaw testowy nie kwalifikuje odrębnego rozszerzenia zachowania infrastruktury. Potwierdza czyste zakończenie pracy starego właściciela, wybiera kandydata przez publiczne CLI i ponownie uruchamia unikalne testowe usługi systemowe. Stos musi pozostać zatrzymany aż do jawnego uruchomienia. Zestaw testowy powtarza tę sekwencję podczas wycofania, dokładnie porównuje istniejący dziennik migracji i sprawdza, czy każdy zarejestrowany proces testowy został zakończony. Dziennik producenta jest porównywany z trwałymi wierszami logów SQLite podczas obu zmian właściciela: znaczniki czasu i tekst wielowierszowy muszą się zgadzać, bez braków ani duplikatów. Każda prywatna usługa właściciela/guardiana w systemie Linux ma limit 2 GiB pamięci, jednego CPU i 128 zadań, włącznie z procesami potomnymi.
Ten scenariusz wymaga wstrzymania aplikacji w rzeczywistej instalacji; pomyślne przekazanie backendu nie kwalifikuje podmiany właściciela.

Właściciel wykonania, guardian oraz obsługujący backend mogą korzystać z trzech różnych środowisk uruchomieniowych. Obserwuj każdą rolę niezależnie i zakwalifikuj dokładną kombinację za pomocą flag `--initial-guardian` oraz `--initial-backend`; po ich pominięciu obie domyślnie przyjmują artefakt właściciela. Wycofanie przywraca pierwotną rolę każdego komponentu. Na przykład z katalogu głównego repozytorium:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Aby przetestować stos deweloperski oraz przypięte wydanie aplikacji w ramach tej samej podmiany właściciela, dodaj do polecenia flagi `--application-sdk <installed-package>` i `--application-sdk-commit <full-sha>`. Wartość SHA pobierz z przejrzanego wydania aplikacji. Przed utworzeniem usług zestaw testowy weryfikuje nazwę zainstalowanego pakietu, czysty znacznik kompilacji oraz commit. Wynik zapisuje commit frameworka aplikacji obok commitu i skrótu artefaktu właściciela wykonania. Umożliwia to korzystanie z SDK aplikacji wydawanego niezależnie od kontrolera.

Używaj zapieczętowanych, jednorazowych artefaktów zbudowanych dla danego hosta i jego dokładnej wersji Node. Zestaw testowy wykorzystuje prywatne dane aplikacji oraz unikalne zadania launchd/systemd. System Linux wymaga uprawnień do tworzenia odizolowanych usług systemowych. Natywna kwalifikacja w GitHub obejmuje podmianę i wycofanie właściciela z użyciem wybranych wersji poprzedniej i kandydującej; osobno wersjonowany właściciel obsługujący nadal wymaga sprawdzenia dokładnej kombinacji ról przed aktywacją.

W przypadku projektu wymagającego kontrolera MASTER użyj tego samego zestawu testowego z flagami `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root
--master-config /absolute/private-config.json`. Jest to tryb odrębny od `--owner-roundtrip` i `--backend-only`. Plik JSON musi być zwykłym plikiem należącym do bieżącego użytkownika, mieć uprawnienia 0600 i zawierać jawne wartości `port` oraz `httpPort`. Przygotuj osobną bazę danych PostgreSQL na interfejsie loopback i przekaż jej adres URL jako `OMNITRON_DATABASE_URL`. Scenariusz eksportuje funkcję `managedMasterScenario(context)`, korzysta z `context.createClient()` dla usług publicznych, rejestruje identyfikatory PID swoich procesów potomnych przez `context.track(...)` i zwraca `{ success: true }` dopiero po przejściu wszystkich asercji. Wspólny zestaw testowy odpowiada za cykl życia i sprzątanie natywnego właściciela oraz guardiana; scenariusz nie może uruchamiać kolejnego anonimowego demona ani powielać migracji. Zewnętrzne zasoby testowe baz danych i magazynów pozostają po stronie wywołującego. Jawna zmienna Unix `DOCKER_HOST` jest przekazywana do natywnego środowiska uruchomieniowego po wyczyszczeniu konkurencyjnych selektorów kontekstu Docker i TLS.

Pliki jednostek systemowych zestawu testowego są tworzone na wyłączność i śledzone według tożsamości, zawartości oraz uprawnień. Sprawdzony plan guardiana autoryzuje wyłącznie jego dokładną podmianę; sprzątanie odrzuca podmieniony plik. Chroni to niepowiązane usługi nawet wtedy, gdy konfiguracja lub przejście zostaną przerwane. Są to odizolowane narzędzia kwalifikacyjne, a nie alternatywna ścieżka aktywacji produkcyjnej.

Nieudana sonda dostępności zapisuje fazę przejścia, osobne wyniki i czasy trwania wywołań HTTP oraz RPC właściciela, zwrócone tożsamości procesów, a także opóźnienie pętli zdarzeń obserwatora. Sprawdź zdarzenie `availability-probe-failed` w wyjściu uruchomienia oraz plik `probe-failures.jsonl` w zachowanym katalogu zestawu testowego. Aplikacja zgłasza również powolne zapisy danych potwierdzających oczekiwane logi zestawu testowego. Zdarzenie `availability-final` oraz zachowany plik `availability-summary.json` przechowują liczbę wykonanych sond nawet wtedy, gdy nie powiedzie się późniejsza faza. Przerwany koordynator zapisuje swoje strumienie stdout, stderr i błąd końcowy w pliku `coordinator-result.json`; jego 180-sekundowy budżet punktu kontrolnego obejmuje pełną weryfikację artefaktów. Awaria procesu potomnego jest zgłaszana natychmiast zamiast ponawiania jej jako sprawdzenia gotowości. Limity czasu sond HTTP i RPC pozostają bez zmian. Błąd dostępności nadal odrzuca kwalifikację, nawet jeśli przejścia cyklu życia zakończą się powodzeniem; pełne zachowanie logów jest osobnym sprawdzeniem.
Skorzystaj z [procedury przejścia guardiana](#updating-the-guardian) na potrzeby jednorazowej instalacji. Przekazanie we flocie rozpoczyna się dopiero wtedy, gdy guardian obsługuje ten protokół. Pierwszy moduł uruchomieniowy warstwy kontrolnej należy zainstalować przy użyciu odrębnie zakwalifikowanej ścieżki natywnej, zamiast wymagać od starszego guardiana wykonania nieobsługiwanego przekazania we flocie.

### Publikacja partii w kontrolerze {#publish-the-batch-to-the-controller}

Zbuduj i zakwalifikuj ten sam czysty commit Git dla każdej odrębnej architektury Linux i dokładnej wersji Node występujących we flocie. Zaimportuj zapieczętowane katalogi z poziomu konta demona kontrolera. Potok wydaniowy może wykonać ten krok raz dla każdego wariantu. Kilka serwerów może ponownie wykorzystać tę samą kompilację.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Prywatny katalog zapisuje commit źródłowy, platformę docelową i wersję Node, skrót SHA-256 środowiska uruchomieniowego, skrót SHA-256 skompresowanego archiwum oraz rozmiar w bajtach. Ponowny import tej samej kompilacji jest bezpieczny. Inny pakiet uruchomieniowy dla tego samego commitu i celu wymaga wyjaśnienia rozbieżności w kompilacji. Publikator może przyjmować obce architektury bez uruchamiania zawartego w nich pliku binarnego Node. Wyłącznie lokalny publikator może podawać ścieżki systemu plików.

Węzeł odbierający waliduje wpisy archiwum przed rozpakowaniem i przywraca uprawnienia każdego zwalidowanego zwykłego pliku przed zweryfikowaniem skrótu zapieczętowanego środowiska uruchomieniowego. Bity wykonywalności pozostają identyczne nawet wtedy, gdy usługa używa `umask 077`; odbiorca nie zmienia maski dla całego procesu. Specjalne bity trybu, wpisy z prawem zapisu dla grupy lub innych użytkowników, dowiązania wykraczające poza zwalidowaną strukturę archiwum oraz zmiany właściciela są odrzucane. Dystrybucja nie zmienia wybranego środowiska uruchomieniowego ani nie uruchamia backendu.

### Dystrybucja, przegląd i aktywacja {#distribute-review-and-activate}

Dla wdrożenia kanarkowego, a następnie produkcyjnego podstaw rzeczywisty 40-znakowy commit i nazwy zarejestrowanych węzłów. Bez podanych argumentów węzłów kontroler wybiera wszystkie zarejestrowane węzły zdalne w kolejności nazw. Lokalny kontroler ma własną procedurę przekazania.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Dla zakwalifikowanej partii w zaplanowanym oknie serwisowym dystrybucję, kwalifikację i aktywację można zlecić jednym poleceniem.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Z flagą `--stage` kontroler dopasowuje każde obsługujące środowisko uruchomieniowe do dokładnego wariantu z katalogu, przesyła je przez zarejestrowane połączenie SSH i zleca odbierającej instalacji jego weryfikację oraz zapis. Dystrybucja wstępna zachowuje aktywny wybór. Pomiń `--stage`, aby sprawdzić kompilacje już zainstalowane za pomocą `omnitron backend install <runtime>`. Nawet jeden zablokowany cel uniemożliwia aktywację całego planu. Poprawny plan zapisuje dokładny artefakt wycofania, kandydata, bieżącą rewizję wyboru, PID backendu, właściciela oraz inwentarz aplikacji. Wiąże także skrót efektywnej konfiguracji oraz dokładne identyfikatory i rewizje operacji kopii zapasowych. CLI i Console pokazują te uprawnienia do anulowania przed zastosowaniem; ukończone archiwa kopii zapasowych są zachowywane.

W Console otwórz **Węzły → Aktualizacje zarządzanych backendów → Zaplanuj aktualizację**. Wybierz commit z katalogu i zaznacz serwery w kolejności wdrażania kanarkowego albo jawnie wybierz **Wszystkie zarejestrowane węzły zdalne**. Puste zaznaczenie nie autoryzuje całej floty. Włącz opcję **Przygotuj z katalogu kontrolera**, jeśli wymagana jest dystrybucja. Przejrzyj wyniki dla poszczególnych serwerów i wybierz **Zastosuj przejrzany plan**. Parametr `?rollout=<plan-id>` w adresie URL sekcji Węzły oraz polecenie `fleet rollout status
<plan-id>` odnoszą się do tej samej utrwalonej operacji. CLI i Console pokazują ogólny stan partii oraz wynik dla każdego celu. Jeśli przygotowanie jest zablokowane, sprawdź dany cel w Console albo jego pole `data.targets[].reason` w wyjściu `omnitron --json fleet rollout status <plan-id>`. Pole to opisuje nieudane sprawdzenie. Jeśli na przykład guardian zgłasza operację w toku, sprawdź tę operację przed przygotowaniem nowego planu. Pierwotne potwierdzenie pozostaje dostępne pod swoim identyfikatorem.

Zaawansowany panel pakietu źródłowego przestrzeni roboczej raportuje osobną operację starszego typu.
Po każdym pomyślnym przekazaniu kontroler sprawdza gotowość aplikacji oraz tożsamość właściciela i przechodzi do kolejnego serwera. Jeśli Twoja procedura akceptacji wymaga również przesunięcia znacznika replikacji, powodzenia transakcji publicznej lub inspekcji wyniku przez operatora, użyj jednego planu dla wdrożenia kanarkowego. Zakończ tę weryfikację przed wysłaniem drugiego planu dla pozostałych serwerów. Sesje administracyjne mogą przygotowywać, uruchamiać i uzgadniać wdrożenie. Dostęp do odczytu pozwala operatorom i obserwatorom śledzić postęp. Każda operacja na serwerze ponownie weryfikuje uprawnienia inicjującego administratora.

Prawidłowa rotacja puli może zmienić PID lub skrót inwentarza po kwalifikacji. Jeśli wysyłka nie została jeszcze rozpoczęta, utwórz nowy plan i przejrzyj jego aktualne tożsamości. Zachowaj pierwotne potwierdzenie do celów audytu. Odrzucenie z powodu nieaktualności nie jest dowodem, że aktywacja nastąpiła lub że wykonano wycofanie. Po rozpoczęciu wysyłki sprawdź pierwotny identyfikator. Monitoruj operację, która wciąż trwa, i uzgodnij niepewny wynik przed utworzeniem kolejnego planu.

Automatyczne odzyskiwanie korzysta z potwierdzonego uprawnienia kontrolera następcy i zachowuje przejrzaną konfigurację. Jego lista anulowania jest pusta: wycofanie nie może anulować kopii zapasowych rozpoczętych po pierwotnym przeglądzie. Nowa aktywna próba musi się zakończyć, zanim wycofanie będzie mogło wygasić bieżące zadania. Historyczne plany bez przejrzanego dopuszczenia kopii zapasowych pozostają czytelne, ale nie można ich aktywować; przygotuj nowy plan zgodny z bieżącym protokołem.

### Odwrócenie zmiany na zaakceptowanym węźle {#reverse-an-accepted-node}

Odwróć pomyślnie zaakceptowany, sprawny cel, używając nowego identyfikatora planu. Wskaż dokładnie jeden węzeł i podaj jego poprzedni pełny commit źródłowy. Jego zachowane środowisko uruchomieniowe jest już zainstalowane, więc pomiń `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Sprawdź dane JSON przed zastosowaniem planu. Potwierdź obecność dokładnie jednego gotowego celu oraz niezmienioną tożsamość i PID właściciela. Pole `previous` musi odpowiadać zaakceptowanemu środowisku uruchomieniowemu. Pole `candidate` musi odpowiadać pełnemu skrótowi SHA-256 zapisanemu dla tego węzła w potwierdzeniu operacji w przód. Format JSON udostępnia pełne skróty.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Jeśli gotowość uległa pogorszeniu, wstrzymaj dalsze aktualizacje i sprawdź wybór, właściciela oraz inwentarz. Najpierw uzgodnij niepewne potwierdzenie. Uzgodnienie obserwuje wynik bez jego odwracania. Odrzucony plan odwrócenia wymaga osobno poddanej przeglądowi procedury odzyskiwania z izolacją (fencing).

### Śledzenie partii lub odzyskiwanie po przerwanym przekazaniu {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Planowanie zwraca identyfikator, podczas gdy kwalifikacja trwa nadal. Z opcją `--apply` CLI czeka na zakończenie kwalifikacji przed przesłaniem poddanej przeglądowi tożsamości. Użyj `--json` na potrzeby automatyzacji oraz `--request-id <uuid>`, gdy wywołujący potrzebuje idempotentnego planowania. Ten sam identyfikator wiąże żądany commit, wybór węzłów oraz wybór dotyczący etapu przygotowania (staging). Zamknięcie klienta po przesłaniu żądania pozostawia zaakceptowaną pracę na kontrolerze.

W przypadku błędu aktywacji kontroler przestaje wysyłać zadania do kolejnych węzłów i zapisuje zaobserwowany wynik. Przed wysyłką odmowa pozostawia dotychczasową instancję na miejscu. Cel ze statusem `failed` może opisywać niezmienione pierwotne środowisko uruchomieniowe, PID oraz rewizję wyboru. Cel ze statusem `rolled-back` wymaga dowodu aktywacji, po której nastąpił powrót do przypiętego poprzedniego środowiska uruchomieniowego. Sama obecność poprzedniego artefaktu nie dowodzi wycofania zmian.

Potwierdzony kandydat z nieudaną gotowością może zostać przekazany z powrotem, jeśli guardian nadal weryfikuje własność. Węzły, na których operacja wcześniej zakończyła się powodzeniem, zachowują swoje zaakceptowane wersje. Partia może zatem mieć status `failed`, podczas gdy wcześniejszy cel ma status `succeeded`, a kolejne cele nigdy nie zostały wysłane. CLI oraz Console zachowują te wyniki dla poszczególnych celów, w tym autorytatywny wynik uzgodnienia, podczas gdy kolejny odczyt jest niedostępny.

Potwierdzenie ze statusem `uncertain` po wysyłce blokuje nowe wdrożenie do czasu, aż uzgodnienie sprawdzi aktualne dowody z działającego systemu. Uzgodnienie obserwuje węzeł bez ponawiania przekazania ani naprawiania niesprawnej aplikacji. Jeśli nie można udowodnić tożsamości, operacja pozostaje niepewna. Po przejrzeniu wyniku końcowego utwórz nowy plan dla ewentualnych pozostałych węzłów.

Klastry wielokontrolerowe z elekcją lidera wymagają izolacji (fencing) po stronie odbiorcy między liderami; ten przepływ pracy odmawia wysyłki w takiej konfiguracji. Aktualizacja właściciela wykonania, zmiana wersji Node oraz wprowadzanie zmian schematu — każda z tych operacji wymaga osobno zakwalifikowanego przejścia. Lokalny kontener Console postępuje zgodnie z procedurą publikacji swojego kontrolera.

### Zachowanie pliku jednostki usługi {#service-unit-file-preservation}

Odzyskiwanie systemd zachowuje właściciela i bity uprawnień poddanego przeglądowi pliku usługi, również przy restrykcyjnej masce umask procesu. Tworzy na wyłączność tymczasowy zwykły plik, zapisuje w nim dane i wymusza opróżnienie buforów na dysk, ponownie sprawdza pierwotną tożsamość i zawartość, a następnie atomowo zastępuje plik oraz synchronizuje jego katalog. Dowiązanie symboliczne pod którąkolwiek z tych ścieżek lub równoczesna zmiana powoduje odmowę zastąpienia zamiast podążania za dowiązaniem.
