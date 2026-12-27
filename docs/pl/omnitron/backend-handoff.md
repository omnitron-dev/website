---
id: "pl/omnitron/backend-handoff"
slug: "/pl/docs/omnitron/backend-handoff"
title: "Wymiana backendu"
description: "Wymiana płaszczyzny sterowania przy zachowaniu procesów aplikacji przez rezydującego właściciela."
locale: "pl"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "d0d6e784b5537060"
---

# Wymiana backendu {#backend-replacement}

Wykonanie rezydujące oddziela backend od procesu będącego właścicielem aplikacji. Polecenie `omnitron backend upgrade` wymienia backend, podczas gdy rezydujący właściciel zachowuje identyfikatory PID aplikacji, pule, lokalne trasy topologii, obserwatory (watchers) oraz przechwytywanie logów na dysk. Żądania z CLI oraz Console są wstrzymywane na czas wymiany i łączą się ponownie po jej zakończeniu — nie jest to nieprzerwana dostępność płaszczyzny sterowania.

Wykonanie rezydujące w systemach POSIX wymaga jawnego włączenia (opt-in). Obsługuje ono pracę niezarządzaną oraz osobne usługi systemu operacyjnego dla właściciela wykonania i strażnika backendu (guardian). Starszy układ oparty na pojedynczej usłudze jest odrzucany: odłączenie procesu potomnego nie ustanawia niezależnego prawa własności usługi. Wymiana właściciela lub jego środowiska uruchomieniowego Node nadal wymaga okna serwisowego dla aplikacji.

Wizualne wprowadzenie do pojęć właściciela, strażnika, topologii węzłów oraz Console znajduje się w [przewodniku po architekturze](./architecture.md).

## Wybór mechanizmu aktualizacji {#choose-the-update-mechanism}

| Cel | Punkt wejścia | Zakres i granice |
| --- | --- | --- |
| Aktualizacja lokalnego nadzoru, Console i zarejestrowanych stosów | `runtime update prepare` / `apply` | Weryfikuje kompletny plan lokalny i może ponownie uruchomić wymienione w nim aplikacje; zob. [lokalne aktualizacje środowiska uruchomieniowego](./cli.md#local-runtime-updates). |
| Wymiana lokalnego rezydującego backendu | `backend upgrade <sealed-dist>` za pośrednictwem lokalnego nadzorcy | Zachowuje właściciela oraz procesy aplikacji. Flota nie może zaktualizować kontrolera inicjującego operację. |
| Wymiana zdalnych zarządzanych backendów | `fleet rollout` lub Console **Węzły → Zarządzane aktualizacje backendu** | Wykorzystuje zapieczętowane kompilacje (sealed builds) oraz jedno wspólne, trwałe potwierdzenie między CLI i Console. |
| Inicjacja starszego niezależnego strażnika | Natywne `backend guardian prepare` i zweryfikowane `apply` | Osobne, zakwalifikowane okno przed użyciem `kernelHandoff@1`. Zachowuje wybrany backend oraz właściciela. |
| Wymiana pakietu przestrzeni roboczej sprzężonego hosta | `fleet upgrade` lub Console **Zaawansowane · aktualizacje pakietów źródłowych przestrzeni roboczej** | Korzysta ze starszego kontraktu host/aplikacja i może ponownie uruchomić aplikacje. Hosty nadzorowane niezależnie wymagają ścieżki zarządzanego backendu. |

Pierwsze przejście ze sprzężonego demona na niezależnego właściciela nadal wymaga okna serwisowego dla aplikacji. Ani plan floty, ani aktualizacja strażnika nie przenosi własności aplikacji do nowego procesu właściciela.

W przypadku lokalnej aktualizacji środowiska uruchomieniowego stan zdrowia każdej aplikacji zarejestrowany przez `prepare` pozostaje progiem akceptacji na etapach `apply` oraz finalnej akceptacji. Ponowna kontrola wykazująca gorszy stan zdrowia odrzuca aktualizację przed dopuszczeniem do wykonania lub zmianą procesów i pozostawia zweryfikowany plan nienaruszony. Sama poprawa stanu zdrowia nie zmienia skrótu przeglądu (review digest). Nadal obowiązują kontrole generacji, konfiguracji, ról uruchomieniowych oraz infrastruktury; rotacja workera nadal może unieważnić zweryfikowaną generację lub inwentarz.

Finalna akceptacja obejmuje wszystkie role, gotowość aplikacji, obserwacje źródeł, zachowane uruchomienia, Console oraz natywną infrastrukturę w ramach jednego wspólnego limitu czasu obserwacji. Przejściowy brak gotowości startowej różni się od konfliktu własności oraz nieznanego wyniku. Przekroczenie limitu czasu lub utrata obserwacji zachowuje niepotwierdzone pokwitowanie; użyj `runtime update reconcile <digest>`, aby zaakceptować w pełni zaobserwowanego kandydata obsługującego ruch bez kolejnego restartu. Zob. [lokalne aktualizacje środowiska uruchomieniowego](./cli.md#local-runtime-updates), aby poznać zasady decyzji o przywracaniu oraz odpowiednie polecenia.

Instalacja usługi natywnej kończy działanie, zanim interfejs RPC backendu osiągnie gotowość. Podczas objętej przeglądem obserwacji rozruchu wyjście JSON polecenia `status` zwraca kod `DAEMON_UNAVAILABLE` oraz ustrukturyzowaną przyczynę niedostępności (`stopped`, `stale`, `silent` lub `unknown`). Pierwsze trzy stany pozostają oczekujące w ramach wspólnego limitu czasu; nieznane błędy transportu oraz sprzeczne tożsamości zatrzymują akceptację. Brak RPC nigdy nie jest traktowany jako sukces ani jako pozwolenie na uruchomienie kolejnego właściciela.

Na obecnej gałęzi `main` zimny start (cold startup) odpowiada za utworzenie Console za pośrednictwem tej samej usługi cyklu życia co jawne polecenia CLI. Zweryfikowany plan wybiera docelową instancję Console dla aktualizacji oraz dokładną poprzednią instancję Console dla przywrócenia, również wtedy, gdy tymczasowy backend przywracania ma inną wersję. Uprzednio wyłączona usługa Console pozostaje wyłączona. Aktualizacja środowiska uruchomieniowego obserwuje ten wynik zamiast uruchamiać konkurencyjne `webapp start`. Ciepłe przekazania backendu (warm handoffs) zachowują działającą instancję Console. Gdy przywracanie wymaga zasobów Console z innego wydania, mechanizm zimnego startu musi ogłaszać `coldConsoleProtocol: 1`. Procedura przywracania weryfikuje tę zdolność oraz zachowany artefakt Console przed zatrzymaniem kandydata; starszy, nieobsługiwany mechanizm startowy pozostawia pokwitowanie i procesy dostępne do inspekcji.

Przywracanie musi działać także wtedy, gdy backend nigdy nie osiągnął gotowości. Polecenie `xec update local-stage` buduje i instaluje zapieczętowane naprawcze CLI bez jego aktywacji ani wymogu działającego backendu. Takie CLI potrafi przywrócić starsze, dokładne pokwitowanie bez aktywowania własnego środowiska uruchomieniowego. W systemie macOS wąska ścieżka przywracania niezależnie weryfikuje pustego, bezczynnego, nieprzypisanego kandydata na właściciela, jego strażnika, wybrany artefakt oraz dowody dotyczące natywnych procesów. Zapisuje ona takiego ustępującego właściciela przed zatrzymaniem jego usług, a następnie wykorzystuje przywracanie z pierwotnego planu. Działający backend, aplikacja, worker, oczekująca operacja lub nieznana tożsamość procesu skutkują odrzuceniem tej ścieżki. Pokwitowanie nigdy nie jest edytowane ręcznie, a standardowe kontrole przywracania dla działającego backendu pozostają w mocy.

Dopuszczenie operacji kopii zapasowych podczas lokalnej aktualizacji podąża za trwałym natywnym pokwitowaniem poprzez wymianę i przywracanie backendu. Harmonogramy wznawiają działanie po utrwaleniu końcowego pokwitowania, bez osobnego powiadomienia o zwolnieniu blokady. Nieznane operacje kopii zapasowych zachowują swoje rezerwacje zasobów; zakończona aktualizacja środowiska uruchomieniowego ich nie rozstrzyga.

Zweryfikuj, czy wykonywane narzędzie aktualizujące implementuje ten kontrakt, oraz sprawdź niezależnie zaobserwowane role uruchomieniowe; samo przygotowanie lub zainstalowanie artefaktu nie powoduje jego aktywacji.

## Zgodność właściciela {#owner-compatibility}

Zgodna koperta RPC nie oznacza zgodnego zachowania cyklu życia. Zapieczętowany backend deklaruje kontrakty właściciela, których wymaga; właściciel ogłasza kontrakty, które implementuje. Bieżący kontrakt `stackControl@1` obejmuje trwałą intencję stosu, bariery dopuszczenia (admission fences) oraz potwierdzone zakończenie procesów. Zatrzymanie stosu oraz dopuszczenie uruchomienia obejmują ten sam pełny prefiks stosu, w tym zachowane aplikacje ze starszymi zagnieżdżonymi nazwami. Mechanizmy obserwacji i przywracania nie mogą ponownie uruchomić takiej aplikacji, dopóki jej stos nadrzędny jest odgrodzony barierą.

Opcjonalny kontrakt właściciela `executionScopes@1` ponownie wykorzystuje ten trwały mechanizm dla zakresu `{ project, stack, application? }`. Prywatne operacje Netron `inspectExecution`, `stopExecution` oraz `enableExecution` wiążą zatrzymanie aplikacji z jej generacją uruchomienia oraz rewizją stosu nadrzędnego. Bariera procesu potomnego przetrwa restart właściciela; włączenie stosu nadrzędnego nie może jej wyczyścić. Wznowienie procesu potomnego wymaga jego zaobserwowanej rewizji intencji. Przywracanie zainstalowanego stosu odrzuca osobno odgrodzony proces potomny przed uruchomieniem jakiegokolwiek procesu. Starsi właściciele są odrzucani przed zmianą RPC lub stanu przywracania.

Ten kontrakt jest prymitywem właściciela. Publiczna nazwana operacja `stop` nadal steruje bieżącym wykonaniem bez zatwierdzania tej trwałej bariery procesu potomnego; nie wolno jej używać do gwarantowania wykluczenia po przywracaniu przy rozruchu. Nie istnieje też w Console ani CLI selektor przełączający jedną aplikację między jej drzewem roboczym a wydaniem. Aktywacja tego kontraktu wymaga zmiany właściciela, niezależnie od aktualizacji backendu. Przed obniżeniem wersji właściciela należy jawnie uzgodnić bariery procesów potomnych: starszy właściciel ich nie rozumie.

Opcjonalny kontrakt `stoppedStackReconciliation@1` pozwala jawnemu lokalnemu uruchomieniu stosu uzgodnić kompletny graf aplikacji zatrzymanego stosu, niezależnie od tego, czy jego źródłem jest wybrane wydanie, czy zarejestrowana konfiguracja deweloperska. Właściciel weryfikuje bieżącą rewizję nadrzędną, każdą zachowaną generację oraz brak aktywnych uchwytów procesów. Wycofuje on nieaktualne obserwacje źródeł i wygasza wyłącznie rejestracje nieobecne w wybranym grafie. Logi, archiwa wydań, infrastruktura oraz pozostałe stosy pozostają nienaruszone. Zatrzymanie i uzgadnianie współdzielą jedną granicę wykonania w trakcie realizacji (in-flight); równoległe uruchomienie nie może ponownie otworzyć stosu.

Kontroler zatwierdza swój istniejący wybór wydania w SQLite za trwałą barierą zatrzymania. Nieudany zapis, utracona odpowiedź lub błąd obserwatora pozostawia stos odgrodzony barierą do inspekcji oraz jawnego ponowienia próby lub wycofania zmian. Automatyczny rozruch lub wznowienie nigdy nie wygasza zachowanych rejestracji. Ten kontrakt jest opcjonalny przy przekazaniu backendu; starsi właściciele nadal obsługują niezmieniony skład stosu i odrzucają zmianę grafu, zanim kontroler zmieni wybór. Aktualizacja samego właściciela nadal wymaga okna serwisowego dla aplikacji. Zob. [zmiana aplikacji lokalnego stosu](./releases.md#changing-a-local-stacks-applications).

Uruchom **CLI kandydata** z poleceniem `backend upgrade <sealed-dist> --check` przed zaplanowaniem aktywacji. Waliduje ono tożsamość i kontrakty właściciela wybranej instancji przed delegowaniem zadania do strażnika lub opróżnieniem backendu (drain). Sprawdzenie to jest wykonywane ponownie przed przygotowaniem przekazania, a kandydat niezależnie weryfikuje swojego właściciela przed przejęciem sterowania. Starszy właściciel bez deklaracji możliwości nie może spełnić nowego wymagania. Niezgodność wersji również skutkuje odrzuceniem; nie zakłada się, że wyższy numer wersji jest wstecznie zgodny.

Polecenie `backend status --json` udostępnia pole `execution.ownerCapabilities`. Brak tego pola oznacza, że backend nie raportuje tych kontraktów; pusty obiekt oznacza, że jego właściciel nie ogłosił żadnego z nich. Flaga `handoffSupported: true` opisuje mechanizm transferu, a nie zgodność z każdym przyszłym backendem. Jeśli brakuje wymaganego kontraktu, utrzymaj działanie bieżącego backendu i przygotuj kontrolowane przejście właściciela wraz z inwentarzem aplikacji, budżetami gotowości oraz planem wycofania. Nigdy nie omijaj odmowy poprzez podmianę aktywnych plików ani zmianę ogłaszanej możliwości.

Wstępna weryfikacja kandydata (preflight) ma 30-sekundowy limit czasu. Błędy zachowują ustrukturyzowany kod `BACKEND_PREFLIGHT_*` wraz ze skrótem środowiska uruchomieniowego, PID procesu potomnego, czasem trwania, ostatnią zaraportowaną fazą ładowania, statusem wyjścia oraz ograniczonym wyjściem stderr. Wyjście JSON w CLI zachowuje te same szczegóły błędu przesyłane przez Netron. Komunikat o postępie ładowania ma charakter wyłącznie diagnostyczny: dopuszczenie nadal wymaga pomyślnej odpowiedzi protokołu. Przekroczenie limitu czasu z fazą `not-reported` oznacza, że nie odebrano żadnych prawidłowych informacji o postępie; nie wskazuje to konkretnej przyczyny ani nie uzasadnia aktywacji kandydata.

Ciepła aktualizacja wymaga obsługi `backendHandoffReviewProtocol: 1` po stronie działającego backendu oraz jego strażnika. Flagi `--check --json` zwracają dopuszczenie tylko do odczytu zawierające tożsamość kontrolera, skrót efektywnej konfiguracji oraz dokładne próby kopii zapasowych. Może ono sprawdzić znaną, posiadaną kopię zapasową, gdy przywracanie ma status `pending`; nie publikuje ono certyfikatu gotowości, nie anuluje prac ani nie autoryzuje wycofania instancji. Nieznane wyniki, operacje odtwarzania oraz obce operacje nadal blokują przegląd.

Samodzielne polecenie `backend upgrade` jest operacją natychmiastową: uzyskuje ono świeże dopuszczenie w ramach tego samego wywołania. Osobne `--check` służy wyłącznie do inspekcji, a nie stanowi zapisanego zatwierdzenia. Plany floty oraz local-sync zachowują swoje zweryfikowane dopuszczenie pomiędzy wywołaniami.

Zastosowanie dopuszczenia wykorzystuje kontrole rewizji compare-and-set w dzienniku operacji kopii zapasowych. Ukończona zweryfikowana próba jest obserwowana bez ponownego odtwarzania. Nowa próba lub zmieniona aktywna rewizja wymaga świeżego planu. Po opróżnieniu (drain) kontroler zamraża swój punkt kontrolny (checkpoint) i porównuje rejestr, efektywne definicje, rozwiązane deklaracje infrastruktury oraz natywne identyfikatory, środowisko wykonania, uprawnienie właściciela (owner grant) i inwentarz aplikacji ze zweryfikowanym przeglądem. Kandydat sprawdza natywną infrastrukturę względem tego dokładnego zamrożonego punktu kontrolnego przed wycofaniem poprzedniej instancji. Utracone potwierdzenie etapu prepare nie jest ponawiane: przed kontynuacją należy sprawdzić oryginalny bilet (ticket) oraz punkt kontrolny.

## Pierwsze przejście {#first-transition}

Przed zaplanowaniem aktualizacji uruchom `omnitron backend status --json`. Wartość `mode: coupled` oznacza, że backend jest bezpośrednim właścicielem swoich procesów roboczych. Takich działających rozwidleń (fork) i wątków nie da się przekazać innemu procesowi nadrzędnemu bez zmiany ich cyklu życia. **Pierwsze przejście wymaga jednego kontrolowanego restartu aplikacji.** Polecenie aktualizacji odrzuca starszego demona, zanim zacznie opróżniać kolejkę żądań lub cokolwiek zatrzymywać.

Podczas zatwierdzonego okna serwisowego zachowaj bieżącą konfigurację, rejestracje projektów, wykaz działających komponentów oraz poprzednią kompilację. Scal poniższe ustawienia z istniejącą konfiguracją demona; nie zastępuj jego ustawień uwierzytelniania ani dostępu:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Katalog musi należeć do użytkownika demona, mieć uprawnienia `0700` oraz być wystarczająco krótki dla ścieżek gniazd uniksowych (najdłuższa wygenerowana ścieżka gniazda musi mieścić się w 100 bajtach). Punkty kontrolne i gniazda używają uprawnień `0600`. Konfiguracja musi nadawać się do serializacji; wykonywalne hooki powinny znajdować się w modułach rozruchowych aplikacji.

Rozpocznij od zamkniętego artefaktu backendu i zweryfikuj kondycję aplikacji, gotowość, identyfikatory PID procesów potomnych, przynależność do puli oraz integralność zarejestrowanego środowiska uruchomieniowego. Procesy rozruchowe aplikacji korzystają z zainstalowanego w danej aplikacji adaptera Omnitron oraz instancji Titan, zachowując tożsamość DI niezależnie od drzewa zależności backendu. Niekompatybilny lub brakujący adapter jest odrzucany z wyraźnym komunikatem błędu.

## Budowanie i zamykanie artefaktu {#build-and-seal}

Budowanie i testy wykonuj w osobnym sklonowanym repozytorium lub katalogu przejściowym. Nigdy nie przebudowuj zależności pod działającą aplikacją. Drzewo źródeł musi być czyste, a backend musi zawierać poprawny plik `BUILD.json`.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Narzędzie zamrażające kopiuje zainstalowane domknięcie zależności uruchomieniowych oraz bieżący plik wykonywalny Node do nowego drzewa należącego do konta instancji, przepisuje dowiązania pakietów wewnątrz artefaktu i zapisuje skróty plików w `RUNTIME.json`. Nie uruchamia żadnych skryptów instalacyjnych, nie aktualizuje pakietów ani nie wykonuje operacji sieciowych. Opcjonalne argumenty `package=compiled-package-directory` wskazują jawnie zbudowane pakiety przestrzeni roboczej; ich wersje muszą zgadzać się z zainstalowanym grafem zależności. Zachowaj bieżący zamknięty artefakt na potrzeby wycofania zmian. Jeśli pakiet zawiera Console, jego kompletny wynik budowania musi znajdować się pod ścieżką `webapp/dist/index.html`; niepełny katalog `webapp` jest odrzucany. Pakiety bez interfejsu pomijają ten katalog. Dołącz frontend przed zamknięciem artefaktu zamiast modyfikować już zainstalowany artefakt.

Podczas uruchamiania tego wydania korzystaj z pliku wykonywalnego Node oraz CLI z danego artefaktu:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Instalacja stała i zimny start {#permanent-installation-and-cold-start}

Polecenie `backend upgrade` instaluje zarówno wersję kandydującą, jak i wersję do wycofania w trwałym magazynie instancji, zanim rozpocznie opróżnianie kolejek backendu. Każdy katalog jest adresowany pełnym skrótem SHA-256 w `$OMNITRON_HOME/runtime/releases/`. Kopiowanie nigdy nie przenosi ani nie nadpisuje działającego wydania. Skopiowany plik wykonywalny Node, backend oraz domknięcie zależności są ponownie weryfikowane przed publikacją i uruchomieniem; istniejący katalog o innej zawartości jest odrzucany.

Selektor startowy jest przechowywany transakcyjnie w `runtime/state.db` przy użyciu istniejącego magazynu stanu demona z pełną trwałością SQLite. Zapisuje on bieżące wydanie, poprzednie wydanie, wersję selektora oraz osobno przypięte wydanie programu uruchamiającego. Wyłączna dzierżawa instalacyjna zapobiega jednoczesnemu działaniu wielu procesów aktualizujących lub selektorów; dzierżawę po nieaktywnym instalatorze można odzyskać. Zimny start współdzieli tę dzierżawę do czasu zainicjowania demona, eliminując wyścig między wyborem wersji a plikiem PID.

Po pierwszej udanej aktualizacji używaj stabilnego punktu wejścia:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Dla innego katalogu `OMNITRON_HOME` program uruchamiający znajduje się w katalogu `runtime/bin` tej instancji i zachowuje ścieżkę instancji. Podąża on za wybranym wydaniem i korzysta z własnego środowiska Node tego wydania. Zwykłe ścieżki uruchamiania w tle oraz na pierwszym planie również respektują selektor. Brakujący, zmodyfikowany lub niekompatybilny wybrany artefakt powoduje błąd, nigdy niejawny powrót do katalogu ze źródłami.

Uruchomienie na pierwszym planie zwalnia dzierżawę instalacyjną po zakończeniu inicjalizacji, utrzymując proces demona przy życiu. Program uruchamiający, który przekazuje wykonanie do wybranego środowiska uruchomieniowego, oczekuje na zakończenie tego procesu i zachowuje jego kod wyjścia. Kwalifikacja natywnego CLI obejmuje uruchomienie w tle, uruchomienie zainstalowanego wydania na pierwszym planie oraz przekierowanie z innego środowiska uruchomieniowego, w tym zamykanie przez RPC oraz ponowne wywołanie przy już działającym demonie.

Aby przygotować instalację, gdy backend oraz właściciel wykonania są zatrzymani:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` wykonuje wyłącznie kopiowanie i weryfikację. `select` odrzuca działanie przy uruchomionym backendzie lub właścicielu wykonania, niedokończonej aktywacji oraz niekompatybilnym przejściu migracji. Dla działającej instalacji rezydentnej użyj `upgrade`. Wybór wydania nie odtwarza starego punktu kontrolnego przekazania: zwykły zimny start odczytuje bieżący rejestr projektów oraz konfigurację. Działający właściciel wykonania z istniejącymi aplikacjami nadal wymaga zweryfikowanego odzyskiwania zamiast uzgadniania przy starcie.

Zamiar aktywacji jest trwale zapisywany przed wycofaniem poprzednika; selektor zatwierdza zmianę dopiero po sprawdzeniu publicznej gotowości i tożsamości aplikacji. Jeśli koordynator ulegnie awarii lub publikacja się nie powiedzie, niedokończona aktywacja blokuje zimny start. Polecenie `backend recover` potrafi zweryfikować i potwierdzić gotowego już następcę bez uruchamiania drugiego kontrolera; w przeciwnym razie przywraca zweryfikowaną wersję zapasową po potwierdzeniu nieobecności backendu oraz niezmienności wykazu właściciela wykonania. W tym stanie diagnostyka administracyjna i odzyskiwanie pozostają dostępne przez stabilny program uruchamiający. Po udanej aktywacji sprawdzone wydanie administracyjne staje się bazą rozruchową odzyskiwania; nieudany kandydat nie może go zastąpić. Późniejsze wycofanie do starszej wersji zachowuje to sprawne wydanie administracyjne.

Plik `execution/active-backend.json` pozostaje potwierdzeniem diagnostycznym. Baza instalacji pełni rolę selektora startowego. Nie ma automatycznego usuwania wydań: zachowaj wydanie wybrane, wydanie do wycofania, wydanie programu uruchamiającego oraz każdy artefakt wciąż używany przez właściciela wykonania lub aplikację. W szczególności instalacja stałego backendu nie przenosi już działającego właściciela wykonania z jego pierwotnego artefaktu.

## Zastąpienie backendu {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

Flaga `--check` weryfikuje zarówno artefakt kandydujący, jak i artefakt do wycofania bez opróżniania kolejki żądań. Aktywacja powtarza walidację przed wycofaniem poprzednika. Zmienione pliki migracji bazy danych są domyślnie odrzucane. Zgodne rozszerzenie głównego schematu wymaga osobnego, dokładnego planu opisanego poniżej. Podczas zastępowania sprawdzany jest również istniejący dziennik migracji za pomocą współdzielonego mechanizmu Kysera w Omnitron przed otwarciem publicznego ruchu przychodzącego. Oczekujące, zmodyfikowane lub niezatwierdzone nieznane migracje blokują zgłoszenie gotowości; ta kontrola nigdy nie tworzy historii ani nie wykonuje migracji. Starsze wpisy bez sum kontrolnych pozostają jawnie niezweryfikowane przez `omnitron migrate verify --daemon`. Osobne uruchomienie migracji nie omija kontroli zgodności artefaktów.

Zastąpienie przebiega przez następujące etapy:

1. Odrzuć aktywne sesje SSH, transfery plików, potoki oraz budowanie wydań. Opróżnij przyjęte wywołania RPC, operacje na właściwościach, zadania Netron oraz uzgadnianie infrastruktury, czekając na ich odpowiedzi.
2. Zweryfikuj i zainstaluj artefakty kandydujące oraz zapasowe; sprawdź natywną tożsamość i specyfikacje kontenerów. Zapisz własność projektów, parametry opóźnień ponownych prób (backoff), konfigurację monitorowania oraz tożsamości aplikacji w prywatnym punkcie kontrolnym.
3. Wstrzymaj odpytywanie metryk oraz ewaluację alertów. Dokończ zbieranie zleconych już próbek z procesów potomnych i zapisz przyjętą partię. Poczekaj na zakończenie pracy alertowej będącej już w toku. Po pomyślnym wykonaniu tych kroków zapisz nowe uprawnienie kontrolera przed dopuszczeniem jego pierwszej mutacji. Właściciel wykonania sprawdza epokę przy zapisach i potwierdzeniach.
4. Wycofaj wyłącznie usługi backendu. Właściciel wykonania nadal utrzymuje działające aplikacje i przechwytuje logi.
5. Uruchom kandydata i przejmij istniejącą infrastrukturę. Otwórz publiczne RPC i wznów odpytywanie metryk, gdy kandydat osiągnie gotowość.
6. Zweryfikuj publiczną gotowość, tożsamość właściciela wykonania, epokę, identyfikatory PID aplikacji, czasy uruchomienia oraz liczniki restartów. Dopiero wtedy dokończ wycofywanie poprzednika.

**Jeśli przekazanie przekroczy limit czasu przed wycofaniem poprzednika.** Obsługujący backend wznawia odpytywanie.
Sprawdź `omnitron --json backend installation` pod kątem niedokończonej aktywacji oraz
`omnitron --json status`, aby zweryfikować generacje właściciela wykonania i aplikacji.
`omnitron --json metrics` pokazuje ostatni zatwierdzony zapis, próbki w kolejce oraz
liczbę próbek odrzuconych w tym procesie.

Obsługujący backend zbudowany z rewizji `0f4b697b` lub nowszej raportuje, na co
oczekiwał po przekroczeniu 30-sekundowego terminu. Na przykład `child metric sampling` oznacza
niezakończone pobieranie z procesu potomnego, `metric storage flush` wskazuje na zapis do magazynu, a
`writing the firing delivery receipt` oznacza zapis do bazy danych po wysłaniu alertu.
Pola `pendingSamples` oraz `writing` pokazują stan kolejki metryk w danej chwili.
Zapis metryk może się zakończyć, podczas gdy powiadomienie jest jeszcze dostarczane.
Starsze kompilacje zgłaszały dla wszystkich tych oczekiwań jeden wspólny timeout metryk.

Pula może wymienić proces roboczy po przekazaniu zgodnie ze swoją standardową polityką recyklingu. Najpierw porównaj wykaz uchwycony w momencie transferu. W przypadku późniejszej zmiany PID dopasuj identyfikator workera w logu właściciela wykonania do powodu jego recyklingu (na przykład `max_lifetime`) oraz kodu wyjścia.

Nieudany kandydat zostaje zatrzymany, a poprzedni artefakt jest uruchamiany w ramach nowej epoki. Wycofanie nie używa ponownie starego uprawnienia. Brak możliwości potwierdzenia tożsamości lub zachowania wykazu zatrzymuje automatyczne odzyskiwanie zamiast zgadywania, które procesy należy zakończyć lub uruchomić ponownie.

Usługa, która zakończyła się niepowodzeniem przed utworzeniem kontenera, może przenieść swój stan błędu, gdy natywna inspekcja Docker potwierdzi brak kontenera. Punkt kontrolny wiąże ten brak oddzielnie od docelowej usługi i jej błędu; kandydat weryfikuje go ponownie i zachowuje stan błędu. Niedostępny demon Docker nie stanowi potwierdzenia braku kontenera. Brak wcześniej obserwowanego kontenera, zmieniona tożsamość lub specyfikacja kontenera albo starszy punkt kontrolny bez takiego poświadczenia nadal blokują transfer. Przekazanie nie naprawia infrastruktury ani nie przywraca uszkodzonej usługi do stanu poprawnego działania.

### Weryfikacja wcześniejszego potwierdzenia montowań {#historical-mounts}

Niektóre starsze backendy zapisywały montowania w kolejności zwracanej przez Docker.
Podczas przekazania kandydat sprawdza każdy zachowany kontener jednokrotnie. Jeśli
porównanie kanoniczne wykazuje różnicę, kandydat może porównać pełne
wcześniejsze potwierdzenie z tymi samymi obserwacjami w ich oryginalnej kolejności.
Nie może przy tym mieszać formatów porównania między usługami ani testować alternatywnych kolejności.

Po dopasowaniu monitor przechodzi na porównania kanoniczne. Zachowuje oryginalne
zatwierdzenie na potrzeby odzyskiwania i sprawdza zasoby ponownie przy powrocie. W razie braku
wymaganego poświadczenia przekazanie zostaje przerwane. Zmieniony plik bramy wymaga osobnej
[zweryfikowanej aktualizacji konfiguracji](./releases.md#prepare-gateway). Sam działający
kontener nie dowodzi, jaką konfigurację wczytały jego procesy robocze.

## Odzyskiwanie po awarii backendu {#recovery-after-a-backend-crash}

Zapieczętowany rezydentny backend utrzymuje prywatny dziennik odzyskiwania obok gniazda właściciela, w pliku `execution/recovery.db`. Ponownie wykorzystuje magazyn SQLite demona z ustawieniem `synchronous=FULL`. Przed zmianą ewidencji własności trwale unieważnia poprzedni certyfikat; nieudany zapis odrzuca mutację. Ostatnia migawka pozostaje prywatnie dostępna do celów diagnostycznych, ale nigdy nie jest akceptowana jako bieżący certyfikat odzyskiwania.

Co pięć sekund backend w stanie spoczynku odczytuje swojego właściciela, rejestr projektów oraz ewidencję infrastruktury bez drenażu ruchu przychodzącego, aprowizacji kontenerów ani wstrzymywania aplikacji. Publikuje wyłącznie stabilną generację bez nieukończonych mutacji wykonania ani operacji cyklu życia. Aktywne sesje SSH, transfery, potoki oraz procesy budowania uniemożliwiają certyfikację. Niezmienione migawki nie są zapisywane ponownie. `execution.recovery` zgłasza `pending`, `ready` lub `unavailable` wraz z przyczyną; oczekująca operacja nie jest awarią kondycji aplikacji.

Uruchom polecenie `omnitron backend recover` bez punktu kontrolnego, aby przywrócić backend po awarii na podstawie jego bieżącego certyfikatu. Odrzuca ono działający kontroler, nieukończoną aktywację, niezweryfikowany lub inny wybrany artefakt, zmieniony z zewnątrz rejestr projektów, zmieniony przydział właściciela/kontrolera bądź jakąkolwiek różnicę w zarejestrowanym inwentarzu aplikacji. Przejęcie infrastruktury weryfikuje rzeczywiste specyfikacje kontenerów przed zgłoszeniem publicznej gotowości. Odzyskiwanie uzyskuje świeży, odgrodzony przydział i korzysta z tej samej zweryfikowanej ścieżki podmiany co planowana aktualizacja; nigdy nie odtwarza ponownie uruchamiania aplikacji ani migracji.

Awaria w trakcie mutacji może pozostawić odzyskiwanie bez certyfikacji. Zmieniony inwentarz procesów, w tym ponowne uruchomienie aplikacji po wystawieniu certyfikatu, również wymaga uzgodnienia zamiast automatycznego przejęcia. Wykorzystaj zgłoszoną przyczynę oraz prywatny dziennik do zbadania problemu; nie zatrzymuj działającego właściciela, aby wymusić przejście weryfikacji. Jeśli samo odzyskiwanie zostanie przerwane po przygotowaniu przydziału, instalacja środowiska uruchomieniowego zapisuje jawny punkt kontrolny przekazania dla `omnitron backend recover /absolute/private/handoff-ID.json`.

Sam dziennik nie instaluje nadzorcy systemu operacyjnego ani nie gwarantuje odzyskania po awarii właściciela lub hosta. Tryb niezarządzany nadal wymaga od operatora lub zewnętrznego kontrolera wywołania odzyskiwania po wykazaniu, że backend jest martwy.

## Niezależny nadzór systemu operacyjnego {#independent-os-supervision}

Przy włączonej opcji `executionHost.enabled` polecenie `omnitron service install --prepare` zapisuje plan możliwy do przejrzenia w katalogu `runtime/supervision-plan` bez zatrzymywania procesów ani ładowania usług systemu operacyjnego. Plan zawiera prywatną konfigurację środowiska uruchomieniowego oraz obie definicje usług. W przypadku działającego backendu przygotowanie wymaga jego bieżącego certyfikatu odzyskiwania i pobiera środowisko z tego procesu. Oczekuje ono do 15 sekund na oczekujący certyfikat, zwalniając dzierżawę instalacji między próbami, aby publikujący proces mógł posunąć się naprzód. Każda próba powtarza kontrole dopuszczenia; certyfikat musi odpowiadać zarówno bieżącemu PID backendu, jak i wybranemu środowisku uruchomieniowemu. Przekroczenie czasu oczekiwania zgłasza konkretną odmowę i nie publikuje żadnego częściowego planu. To oczekiwanie nigdy nie zatrzymuje procesów ani nie omija walidacji odzyskiwania. Instalacja zachowuje przygotowane środowisko przez czas pauzy zamiast zastępować je wartościami z powłoki wykonującej instalację. Aktywny niezarządzany właściciel nie może zmienić własności usługi systemowej w miejscu: przed uruchomieniem `omnitron service install` należy przeprowadzić kontrolowane wstępne zamknięcie. Instalacja odrzuca działający backend lub właściciela zamiast zatrzymywać je niejawnie.

Domyślny plan przypina obie role do wybranego środowiska uruchomieniowego. Aby przygotować innego
zainstalowanego właściciela, użyj `omnitron service install --prepare --owner-runtime <sha256>`.
Standardowy weryfikator artefaktów sprawdza jego zapieczętowane bajty, kompatybilność natywną oraz
możliwości wykonywania względem wybranego backendu. Plan zapisuje oba skróty
i generuje każdą rolę z jej własnego pliku wykonywalnego; instalacja wymaga tych samych skrótów właściciela
i wybranego backendu oraz tego samego zakresu usługi. Pozwala to na jawnie zakwalifikowaną
kombinację odzyskiwania bez edytowania wygenerowanych plików usług. Nie potwierdza to zgodności aplikacji ani schematu danych:
należy je zakwalifikować osobno, uwzględniając wszelkie ograniczenia obserwatora źródeł.

Po zatrzymaniu instancji powtórz `omnitron service install --prepare`, aby
przejrzeć innego zainstalowanego właściciela lub nowo wybrany backend. Przygotowanie weryfikuje
strukturę zapisanego planu, instancję, katalog wykonawczy, zakres usługi oraz natywne
tożsamości ról. Kopiuje dokładnie zapisane prywatne środowisko wraz z jego
sekretami, nawet jeśli powłoka wykonująca przygotowanie nie ma odpowiadających im zmiennych. Nieprawidłowy
zapisany rekord zostaje odrzucony; przygotowanie nie zastępuje go wartościami domyślnymi powłoki.
Przejrzyj nowy plan przed instalacją. Instalacja nadal odrzuca zmieniony wybór właściciela
lub backendu, dopóki jawne przygotowanie nie zapisze tych powiązań.

Przygotowanie i instalacja współdzielą blokadę operacji na środowisku uruchomieniowym. Instalacja wymaga również,
aby zadania launchd były wyładowane lub jednostki systemd były nieaktywne bez zadań w kolejce,
oraz ponownie sprawdza dowody dotyczące procesów przed zapisaniem aktywnych plików. Nieznane wyniki zapytań do systemu operacyjnego
powodują odrzucenie instalacji. W przypadku planowanego okna serwisowego właściciela wymagaj najpierw gotowego
certyfikatu odzyskiwania, gotowego strażnika bez oczekującej operacji oraz ustalonego
wyboru środowiska uruchomieniowego; certyfikat może stać się gotowy przed zakończeniem przekazania.

Na potrzeby okna serwisowego właściciela przejrzyj i zatrzymaj każdy stos aplikacji za pomocą
`stack stop <project> <stack> --keep-infrastructure --dry-run`, a następnie wykonaj ten
sam tryb z jego skrótem przeglądu. Pozwala to zachować bazy danych, pamięci podręczne, pozostałe kontenery
stosu, własność oraz wybrane wydania, przy jednoczesnym trwałym wyłączeniu wznawiania aplikacji
oraz odgrodzeniu uruchomień obserwatora i odzyskiwania. Potwierdź zakończenie procesów oraz każde
potwierdzenie na poziomie węzła przed wyłączeniem natywnych usług właściciela. Nie zastępuj tego
pełnym zatrzymaniem stosu, gdy plan wymaga utrzymania dostępności infrastruktury.
Same zachowane kontenery nie dowodzą bezpieczeństwa odzyskiwania aplikacji ani schematu danych;
zakwalifikuj dokładnie konkretne wydania i odzyskiwanie domenowe osobno. Po zweryfikowaniu nowego właściciela
jawnie uruchom przejrzane wydania i sprawdź ich kondycję. Restart backendu
lub właściciela nie może po cichu cofnąć zatrzymania serwisowego.

Właściciel działa jako `dev.omnitron.owner` w systemie macOS lub `omnitron-owner.service` w systemie Linux. Istniejąca usługa demona uruchamia strażnika, który jest właścicielem wszystkich generacji backendu. Korzysta on z tych samych funkcji zastępowania i certyfikowanego odzyskiwania co CLI. Aktualizacje i odzyskiwanie z poziomu CLI delegują zadania przez jego prywatne gniazdo Unix, dzięki czemu następca uruchomiony z powłoki nie może wymknąć się spod nadzoru systemu operacyjnego. Prywatna tożsamość sterująca wybranego backendu określa katalog główny jego instancji przed wyszukaniem nadzorcy; niestandardowe gniazdo publiczne nigdy nie jest przekierowywane do domyślnej instancji powłoki wywołującej. Odzyskiwanie uzyskuje instancję ze zweryfikowanego punktu kontrolnego lub certyfikowanego dziennika i sprawdza jej katalog wykonawczy. Strażnik odrzuca aktualizację lub odzyskiwanie należące do innej instancji. Żaden publiczny punkt końcowy HTTP nie udostępnia tego gniazda.

Okresowa inspekcja kondycji prowadzona przez strażnika nie stanowi operacji operatora. Jedno polecenie może zarezerwować dopuszczenie na czas zakończenia tej inspekcji tylko do odczytu, maksymalnie na dziesięć sekund. Drugie polecenie, aktywne odzyskiwanie lub zamknięcie zostają odrzucone. Dopuszczenie powtarza kontrole izolacji przed rozpoczęciem pracy. Polecenie, którego limit czasu wygasł, nigdy nie jest wykonywane później, a `operationPending` uwzględnia zarezerwowane polecenie. Poprawka znajduje się w strażniku: zastąpienie samego backendu nie może zaktualizować zachowania dopuszczania starszego strażnika.

Przed zaakceptowaniem zarządzanego właściciela backend weryfikuje natywne główne identyfikatory PID w launchd/systemd, swojego rodzica będącego strażnikiem oraz — w systemie Linux — oddzielne grupy cgroups właściciela i backendu. Sama konfiguracja lub flagi środowiskowe nie mogą ustanowić izolacji. Punkty wejścia usługi weryfikują przypięty artefakt przed zaimportowaniem środowiska uruchomieniowego. Kandydaci na backend pozostają w grupie procesów strażnika; procesy właściciela i aplikacji pozostają w swojej osobnej usłudze.

Jeśli backend zakończy działanie z powodu awarii, strażnik przywraca go wyłącznie z certyfikowanego punktu kontrolnego lub zarejestrowanej przerwanej aktywacji. Jeśli strażnik przestanie działać, system operacyjny uruchamia go ponownie i obowiązują te same kontrole własności. Ponowne próby odzyskiwania stosują ograniczone wycofywanie czasowe (backoff) i zachowują przyczynę, gdy stanu nie można udowodnić. Polecenie `omnitron service status` odczytuje diagnostykę strażnika nawet wtedy, gdy backend jest niedostępny; prywatne pliki `execution/supervisor.log`, `supervisor-state.json` oraz `backend-startup.log` dostarczają źródłowych dowodów. Działający niezweryfikowany backend nigdy nie jest duplikowany ani automatycznie zabijany.

Usługa właściciela celowo nie uruchamia się ponownie po awarii podczas tego samego rozruchu hosta. Niektóre klasyczne aplikacje używają oddzielnych grup procesów, więc nowy właściciel nie może założyć, że wszystkie procesy jego poprzednika zniknęły. Trwałe potwierdzenie rozróżnia czyste zamknięcie, nowy rozruch hosta oraz niepewną własność. Uzgodnij pozostałe procesy przed odzyskiwaniem właściciela; sama zmiana potwierdzenia nie stanowi uzgodnienia. Standardowe polecenie `omnitron down` zatrzymuje zarówno usługi, jak i aplikacje, a `omnitron up` uruchamia je ponownie. Restarty samego backendu przez system operacyjny zachowują aplikacje, gdy dostępny jest certyfikowany punkt kontrolny.

Dla zakresu systemowego wykonaj przygotowanie jako nieuprzywilejowany (non-root) właściciel instancji za pomocą `omnitron service install --scope system --prepare`, a następnie zleć administratorowi instalację przejrzanych plików jednostek w zgłoszonych ścieżkach. Jednostki systemowe wskazują to konto jawnie. Nie przygotowuj środowiska uruchomieniowego aplikacji jako root ani nie kopiuj sekretów do dyrektyw środowiskowych jednostki. Prywatny rekord nadzoru przechowuje wymagane wartości środowiska uruchomieniowego; definicje jednostek zawierają wyłącznie ścieżkę instancji.

### Migracja istniejącego węzła Linux {#migrating-an-existing-linux-node}

Sprzężony demon jest właścicielem swoich procesów aplikacji. Jego pierwsze przejście na niezależne usługi systemowe wymaga kontrolowanego restartu aplikacji. Kolejne zastąpienia **backendu** zachowują właściciela, identyfikatory PID aplikacji oraz powiązania zależności środowiska uruchomieniowego. Zastąpienie samego właściciela nadal wymaga okna serwisowego.

Przygotuj zapieczętowaną kopię, używając pliku wykonywalnego Node oraz zainstalowanych zależności tego węzła. Przed zatrzymaniem czegokolwiek zweryfikuj czytniki rozruchowe aplikacji, kondycję operacyjną, uprawnienia prywatnego gniazda, tożsamość natywnego nadzorcy oraz zapisane środowisko. Zapisz starą konfigurację, definicje jednostek, rejestracje projektów oraz kopie zapasowe SQLite wykonane w trybie online; przygotuj nowe jednostki właściciela i backendu oraz konkretną procedurę wycofania (rollback) obok działającej instalacji.

Zastąpienie właściciela wymaga również sprawdzenia odzyskiwania aplikacji na zimno w obu
kierunkach. Uruchom standardowe dopuszczenie wydania względem rzeczywistych rejestracji
projektów, danych wejściowych konfiguracji oraz wybranych archiwów dla kandydata i
wersji wycofania. Zachowany uchwyt uruchomieniowy działającej aplikacji nie dowodzi, że
świeży właściciel zdoła załadować jej wydanie po zmianie tych danych wejściowych. Same pomyślne
kontrole przekazania backendu nie kwalifikują tego odzyskiwania. Rozwiąż rozbieżności deklaracji
przed oknem serwisowym; nie omijaj weryfikacji skrótu podczas odzyskiwania.

Procesy potomne rozruchu i pule korzystają z zadeklarowanego `cwd` aplikacji, a w przypadku jego braku
z jej katalogu projektu. Pliki trwałe powinny trafiać tam lub do jawnie
skonfigurowanego katalogu danych, nigdy do zapieczętowanego środowiska uruchomieniowego właściciela. Zweryfikuj tę
granicę na rzeczywistych procesach potomnych; niezmieniony skrót pakietu nie usprawiedliwia
nieoczekiwanych zapisów do drzewa zainstalowanego środowiska uruchomieniowego.

Zachowaj istniejące konto instancji, katalog domowy oraz powiązania zależności aplikacji. Przeniesienie starszej instalacji należącej do użytkownika root na inne konto stanowi osobną migrację: może ono wpłynąć na pliki aplikacji, poświadczenia oraz dostęp do kontenerów. Automatyczny przepływ `service install --prepare` nadal wymaga konta nieuprzywilejowanego (non-root) dla nowych instalacji systemowych. Przejrzana przez administratora migracja istniejącej instancji należącej do użytkownika root musi jawnie zachować tę tożsamość i prywatne ścieżki sterujące; nie zezwala ona na drugiego demona ani współdzielone gniazda.

W zatwierdzonym oknie serwisowym wyłącz obserwowanie plików, zatrzymaj aplikacje w sposób kontrolowany, potwierdź zakończenie ich procesów, a następnie wycofaj starego demona. Włącz wykonywanie rezydentne, wybierz zapieczętowane środowisko uruchomieniowe i zainstaluj dwie niezależnie nadzorowane usługi. Uruchom właściciela przed backendem. Potwierdź pierwotny spis aplikacji, kondycję operacyjną, gotowy certyfikat odzyskiwania, oddzielne natywne grupy cgroups oraz trwałe dostarczanie logów przed przejściem do kolejnego węzła.

Planuj uruchomienie procesu oraz gotowość domenową osobno. Procesor strumieni może być
uruchomiony w trakcie odtwarzania pełnego okna obserwacji; prawidłowe połączenie
lub działający PID nie są dowodem na to, że jego wyniki nadają się do użycia. Ustal budżet
akceptacji na podstawie rzeczywistych wymagań dotyczących danych obciążenia, opóźnienia rozruchu oraz rytmu
próbkowania. Na przykład pięciominutowe okno wejściowe może wymagać kolejnej pełnej minuty
na granicy przedziału. Ogólny czterominutowy limit czasu sprawdzania kondycji wymusiłby zbędne
wycofanie (rollback) i utworzyłby drugą lukę w tych danych wejściowych.

Zapisz najnowsze oczekujące sprawdzenie, jego przyczynę oraz czas oczekiwania, który upłynął. Późniejsze
udane połączenie zastępuje w diagnozie wcześniejszy błąd gniazda; nie
raportuj tego nieaktualnego błędu, gdy rzeczywistą blokadą jest kondycja domenowa. Zachowaj
pierwotny wynik sprawdzenia kondycji i wstrzymaj zależne dane wyjściowe, dopóki nie zakończy się ono pomyślnie. Nigdy nie
fabrykuj kompletności, nie odtwarzaj pominiętej prognozy ani nie restartuj wielokrotnie zdrowego
kolektora, aby wyczyścić ostrzeżenie o oknie danych. Uwzględnij te same wymagania gotowości
w weryfikacji wycofania. Jeśli przywrócenie środowiska uruchomieniowego powiodło się, ale gotowość danych
nadal oczekuje, zgłoś te stany osobno i zweryfikuj odzyskiwanie przed zamknięciem
rekordu prac serwisowych.

Wycofanie przywraca własność usługi, konfigurację oraz zachowane środowisko uruchomieniowe. Musi ono najpierw wykazać, że nowy właściciel i jego procesy aplikacji zostały zatrzymane. Zachowaj nowo zapisane logi, potwierdzenia replikacji oraz dane aplikacji: nie nadpisuj ich migawką SQLite sprzed przejścia. Zachowaj dzienniki środowiska uruchomieniowego i wykonywania z nieudanego przejścia na potrzeby diagnostyki.

Zdalne wdrażanie aplikacji rozpoznaje ustalony, zapieczętowany zarządzany backend po wybranym środowisku uruchomieniowym, natywnym rodzicu będącym strażnikiem oraz oddzielnych grupach cgroups właściciela i backendu. Nieaktualny wybór lub niedopasowany proces zostaje odrzucony. Sprzężony przepływ pracy `fleet upgrade` odrzuca niezależnie nadzorowany węzeł przed zatrzymaniem lub ponownym powiązaniem jakiejkolwiek aplikacji. Użyj `fleet rollout` dla zarejestrowanych zdalnych zarządzanych backendów oraz `backend upgrade <sealed-runtime>/packages/0/dist` dla lokalnego nadzorcy. Zachowaj pakiety frameworka, do których aplikacje nadal się odwołują.

## Metadane sum kontrolnych dla istniejących migracji {#checksum-metadata-on-existing-migrations}

Dodanie zadeklarowanej sumy kontrolnej do istniejącej migracji proceduralnej nie zmienia
jej operacji na schemacie. Wspólne sprawdzenie zgodności używane przy wyborze na zimno oraz
podmianie backendu dopuszcza taką zmianę wyłącznie wtedy, gdy wszystkie pliki i katalogi
migracji są niezmienione, a wykonywalna składnia rejestru jest identyczna po usunięciu
tych literałowych właściwości sum kontrolnych. Nazwy, kolejność, zaimportowane powiązania
`up`/`down` oraz odniesienia do migracji SQL muszą pozostać niezmienione. Dynamiczne wpisy,
zmodyfikowane ciała, hooki, dodatkowe instrukcje oraz podmiana już zadeklarowanej sumy
kontrolnej są odrzucane. Inspekcja parsuje rejestry bez ich importowania ani wykonywania
kodu migracji.

Starszy guardian nadal porównuje cały rejestr bajt po bajcie. CLI
kandydata wyjaśnia to ograniczenie jeszcze przed rozpoczęciem opróżniania ruchu. Użyj
[istniejącej procedury przejścia guardiana](#updating-the-guardian), aby zainstalować guardiana z
`migrationChecksumMetadata: 1`, zachowując wybrany backend, właściciela wykonania
oraz procesy aplikacji. Następnie powtórz `backend upgrade --check` i
zweryfikowaną podmianę backendu. Nie wymaga to wymiany właściciela; inne zmiany
możliwości właściciela pozostają odrębną operacją serwisową.

To sprawdzenie zgodności nie przepisuje ani nie przejmuje żadnych wierszy historii migracji.
Historyczne sumy kontrolne o wartości null pozostają nieznane, podobnie jak ich pierwotne czasy wykonania.
Wycofanie do starszego rejestru może usunąć deklaracje sum kontrolnych, ale nigdy nie usuwa
zapisanych sum kontrolnych z bazy danych. Starsze środowisko uruchomieniowe może nie być w stanie zweryfikować
tych deklaracji; nie wolno tego raportować jako świeżego dowodu integralności. Zmiana
kodu SQL lub schematu nadal wymaga osobnego planu schematu opisanego poniżej.

## Zgodne rozszerzanie schematu {#compatible-schema-expansion}

Zmiany schematu i podmiana backendu to odrębne operacje. Polecenie `omnitron backend schema prepare` odczytuje bazę danych działającego mastera i zapisuje prywatny plan; `omnitron backend schema apply` stosuje lub wznawia ten plan pod tą samą blokadą doradczą Kysera co zwykłe migracje Omnitron.

Jeśli aktywny launcher jest starszy niż te polecenia, wywołaj zweryfikowanego kandydata bezpośrednio: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Sama instalacja artefaktu nie wybiera go ani nie aktualizuje działającego launchera. Po pomyślnej aktywacji backendu stabilny launcher korzysta z wybranego wydania.

Przed przygotowaniem aktywuj mostek zgodności obsługujący protokół rozszerzania schematu 1, zachowując dotychczasowy rejestr migracji. W przypadku niezależnych usług zaktualizuj guardiana do wydania rozumiejącego plany schematu. Oba kroki zachowują właściciela wykonania oraz procesy aplikacji. Starszy backend bez protokołu zgodności jest odrzucany.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Przygotowanie instaluje zapieczętowanego kandydata bez wybierania go ani uruchamiania jako backendu. Od wersji Omnitron 0.4.13 wykorzystuje ono ten sam świeży przegląd własności co przekazanie backendu: znana, lokalnie posiadana kopia zapasowa może być kontynuowana podczas inspekcji bazy danych. Ten przegląd ani nie przerywa kopii zapasowej, ani nie poświadcza odzyskiwania. Zastosowanie schematu nadal wymaga aktualnego certyfikatu bezczynności odzyskiwania; samo przygotowanie nie autoryzuje żadnych operacji DDL. Plan identyfikuje oba pełne skróty środowisk uruchomieniowych, instancję, rzeczywistą tożsamość bazy danych i schematu PostgreSQL, niezmienione ciała migracji, uporządkowany rejestr, dokładne nowe sumy kontrolne, bieżącą historię oraz zachowanego właściciela. Nie zawiera hasła do bazy danych. Kwalifikują się wyłącznie migracje jawnie zadeklarowane jako rozszerzenia wstecznie zgodne w zweryfikowanej polityce kandydata. Sama nowa nazwa pliku nie wystarcza. Opublikowana polityka 0.4.13 obejmuje wyniki potwierdzeń replikacji, historię metryk, dzierżawy klastra oraz dopuszczające wartość null rekordy przyjęcia potoku. Każdy kandydat deklaruje obsługiwane rozszerzenia w pliku `schema-expansion-policy.ts`. Wycofanie środowiska uruchomieniowego zachowuje kolumny addytywne wraz z ich danymi. Nie może ono uruchamiać destrukcyjnej migracji w dół w celu usunięcia zweryfikowanych żądań lub historii odzyskiwania. Zakwalifikuj zachowane środowisko wycofania względem rozszerzonego schematu i jego publicznej projekcji DTO.

Zastosowanie ponownie weryfikuje działającą instancję oraz wybór. Trwale publikuje dokładne potwierdzenie zgodności **przed** wykonaniem DDL, a następnie jeszcze raz sprawdza historię na zablokowanym połączeniu Kysera. Pozyskanie blokady bazy danych jest ograniczone do pięciu sekund na blokadę, a pojedynczych instrukcji do sześćdziesięciu sekund; zablokowana baza danych powoduje błąd zamiast nieograniczonego oczekiwania na zmianę schematu. Przerwanie pracy koordynatora może pozostawić zatwierdzony plan: uruchom ponownie to samo polecenie `apply`. Zatwierdzone rozszerzenia są rozpoznawane po zapisanych sumach kontrolnych i nie są wykonywane powtórnie. Niepowiązane zmiany w historii, rozbieżności, brakujące definicje lub inna baza danych przerywają operację.

Dziennik demona przechowuje teraz nowe sumy kontrolne zawartości w dopuszczającej wartość null kolumnie sum kontrolnych Kysera. Istniejące nazwy, znaczniki czasu oraz nieznane starsze sumy kontrolne pozostają bez zmian; nie poświadcza to wstecznie starego kodu źródłowego. Inspekcja tylko do odczytu nigdy nie tworzy tej kolumny. Podczas konfiguracji migracji Kysera dodaje ją, utrzymując dotychczasową blokadę. Tożsamość wdrożonego dziennika i blokady zostaje zachowana.

Środowisko zgodności akceptuje przyszłą historię migracji wyłącznie wtedy, gdy prywatne potwierdzenie odpowiada jego własnemu niezmiennemu artefaktowi, pierwotnym ciałom migracji, tożsamości bazy danych oraz każdej zaobserwowanej przyszłej sumie kontrolnej. Obsługuje to również restart na zimno po zatwierdzeniu migracji, jeśli koordynator zakończył działanie przed oznaczeniem planu jako ukończony. Nieznane lub pozbawione sumy kontrolnej przyszłe wiersze są odrzucane. Środowisko zgodności nie może wycofać migracji, których nie jest właścicielem.

W kompilacjach zawierających `d52ccdde` alert **Linux storage degraded** dodaje
migrację PostgreSQL `018_host_storage_alert` na masterze oraz migrację
`002_host_storage_alert` na węzłach SQLite. Przed rozszerzeniem uruchom zgodny
backend, który potrafi odróżnić alerty wygenerowane lokalnie od zdarzeń odebranych
z uwierzytelnionego węzła. Omnitron weryfikuje zachowanego zapisującego oraz dokładne
ciało migracji. Wcześniejsze zdarzenie, którego pochodzenia nie można ustalić, pozostaje
w historii jako niezweryfikowane. Master wiąże nowy schemat z obydwoma zapieczętowanymi
środowiskami uruchomieniowymi w swoim lokalnym potwierdzeniu. Węzeł SQLite stosuje swoją
migrację podczas uruchamiania i może wrócić do tego zgodnego backendu z nienaruszoną
historią lokalną.
[Diagnostyka pamięci masowej hosta](./diagnostics.md#host-storage-health)

Aby wrócić do zachowanego mostka, użyj `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Schemat pozostaje rozszerzony. Zarówno aktualizacja, jak i wycofanie ponownie walidują zastosowany plan i bazę danych; `--schema-plan` nie jest ogólnym obejściem zgodności. Zachowaj plan, potwierdzenie, indeks potwierdzeń oraz oba zapieczętowane wydania tak długo, jak długo wycofanie pozostaje wymagane.

Od wersji Omnitron 0.4.13 zatrzymana instancja zarządzana może wybrać zainstalowane środowisko uruchomieniowe na podstawie tych samych zastosowanych dowodów:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Inspekcja bazy danych odbywa się za pośrednictwem prywatnego, zarządzanego środowiska. Dotychczasowy plik binarny do wycofania pozostaje przypięty; poprawiony kandydat musi zachować pełne drzewo migracji mastera i węzłów wersji docelowej. Opublikowane zatwierdzenie, tożsamość bazy danych, kolejność w rejestrze, sumy kontrolne i historia są ponownie walidowane. Inspekcja korzysta z sesji PostgreSQL tylko do odczytu. Nie wiąże się z żadnym DDL ani nowym zatwierdzeniem. Nadal obowiązują standardowy wymóg zatrzymanej usługi oraz przegląd infrastruktury. Inne utrwalone formaty, takie jak zweryfikowana nieznana kopia zapasowa, mogą niezależnie blokować starszy backend, nawet jeśli jego schemat SQL jest zgodny.

Po wycofaniu na poziomie aplikacji rozszerzenie addytywne schematu może być już zatwierdzone.
Dla poprawionego kandydata o **identycznych definicjach migracji** przygotuj nowe
powiązanie na podstawie zachowanego, zastosowanego planu:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Przygotowanie weryfikuje pierwotne zapieczętowane środowiska uruchomieniowe, tożsamość bazy danych,
kolejność w rejestrze, ciała migracji, sumy kontrolne oraz pełną historię wykonania. Zachowuje ono
pierwotny punkt odniesienia; starsze nieznane sumy kontrolne pozostają nieznane. Zastosowanie nowego
powiązania przejmuje tę samą blokadę migracji i nie wykonuje żadnego DDL, gdy zweryfikowane
rozszerzenie jest już ukończone. Nieukończony plan należy najpierw wznowić; nowa migracja,
zmieniona historia lub obce środowisko wycofania są odrzucane. Pierwotny plan i potwierdzenie
pozostają dostępne do celów audytu i wycofania.

Ten przepływ pracy obejmuje obecnie rozszerzenia PostgreSQL na masterze. Lokalne przejścia SQLite na węzłach, destrukcyjne zmiany schematu, zmiany kolejności oraz edycje wdrożonych ciał migracji wymagają osobnego wdrożenia. Żaden publiczny punkt końcowy Console nie może wykonywać planów schematu ani lokalnych artefaktów.

## Aktualizacja guardiana {#updating-the-guardian}

Polecenie `omnitron backend guardian` zarządza procesem guardian niezależnie od wyboru backendu i właściciela wykonania. W przypadku obsługiwanych usług użytkownika oraz zakwalifikowanych usług systemowych Linux należących do użytkownika `root`, polecenie `omnitron backend guardian prepare` zapisuje plan, a `omnitron backend guardian apply` go stosuje lub wznawia:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Do `guardian prepare` należy przekazać katalog główny zapieczętowanego środowiska wykonawczego, a nie jego podkatalog `packages/0/dist`. Ten skompilowany katalog stanowi dane wejściowe dla `backend upgrade`; instalator guardiana pobiera własne pliki z manifestu środowiska wykonawczego. Zatwierdzone wycofanie zmian wykorzystuje zarejestrowany artefakt każdej z ról, gdy te wydania się różnią.

Należy użyć zarządzającego środowiska wykonawczego udostępniającego flagę `--check`. Odczytuje ono przygotowany plan i ponownie weryfikuje wybrany backend, właściciela, wykaz zasobów, oczekujące operacje, natywną jednostkę oraz granicę zatrzymania w systemie Linux bez rozpoczynania przejścia. Przed zatwierdzeniem należy sprawdzić pola `phase: prepared` oraz `checked: true`. Ukończony plan zwraca swoje wcześniejsze potwierdzenie z wartością `checked: false`, co nie stanowi aktualnej weryfikacji gotowości. Etap zastosowania wykonuje te sprawdzenia ponownie w ramach dzierżawy instalacyjnej.

Po zweryfikowaniu bieżących dowodów należy zastosować ten sam plan w osobnym kroku.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Jeśli zainstalowany program uruchamiający pochodzi sprzed wprowadzenia tych poleceń, należy wywołać bezpośrednio plik wykonywalny `node` kandydata oraz `packages/0/dist/cli/omnitron.js`. Przygotowanie weryfikuje i instaluje zapieczętowane zarządzające środowisko wykonawcze, zapisuje załadowany plik jednostki oraz bieżące tożsamości właściciela i aplikacji, a także zapisuje prywatny plan. Nie zatrzymuje ono usług. Zapis ten zawiera pierwotną konfigurację nadzoru oraz jednostkę na potrzeby odzyskiwania; nie należy publikować jego zawartości.

Obsługujący backend przekazuje ścieżkę swojego publicznego gniazda za pośrednictwem uwierzytelnionej prywatnej usługi sterowania. Odczytanie tej konfiguracji nie wymaga certyfikatu odzyskiwania. Gdy ustawiono `backupHandoffProtocol: 1`, plan rejestruje również dokładne, lokalnie posiadane próby kopii zapasowych, które przejście może anulować. Przygotowanie oraz `--check` jedynie kontrolują te operacje. Operacje przywracania, nieznane wyniki oraz operacje bez potwierdzonej lokalnej własności pozostają elementami blokującymi.

Etap zastosowania przekazuje zweryfikowane referencje do standardowego przekazania backendu. Próba, która już się zakończyła, jest odnotowywana bez ponownego wykonania; nowa lub zmieniona aktywna próba wymaga nowego planu. Po opróżnieniu zatwierdzonych kopii zapasowych backend uzyskuje swój ścisły punkt kontrolny i rejestruje intencję aktywacji. Dopiero wtedy Omnitron zatrzymuje natywne zadanie guardiana w systemie operacyjnym, zastępuje jego jednostkę oraz prywatną konfigurację i uruchamia nowego guardiana. Istniejące wydanie backendu zostaje przywrócone z nową epoką kontrolera. Procesy właściciela i aplikacji pozostają w swoim osobnym zadaniu. Żądania CLI oraz Console zostają wstrzymane na czas przywracania sterowania backendu.

Jeśli odpowiedź z etapu przygotowania zostanie utracona, plan pozostaje w stanie `preparing`. Kontynuowanie tego samego planu musi uwzględniać jego pierwotny bilet kontrolera; nigdy nie powtarza niepotwierdzonego przygotowania ani nie wnioskuje powodzenia na podstawie braku odpowiedzi.

Pula może zrecyklować proces roboczy, gdy plan oczekuje na weryfikację. Jeśli kontrola tylko do odczytu odrzuci zmieniony wykaz zasobów przed wycofaniem, należy przygotować nowy plan i zweryfikować jego nowe dowody dotyczące PID oraz wykazu zasobów. Stare potwierdzenie należy zachować. Zmiana po rozpoczęciu przejścia wymaga inspekcji jego pierwotnej fazy oraz punktu kontrolnego.

Plan obsługuje wznawianie: po przerwaniu pracy koordynatora należy uruchomić to samo polecenie `apply`. Odrzuca ono zmienione jednostki, innego właściciela, zmieniony wykaz aplikacji lub kolidującą aktywację. Ukończony plan zwraca pierwotne potwierdzenie bez uruchamiania kolejnego procesu; bieżący stan można sprawdzić za pomocą `omnitron backend status`. Aby powrócić do poprzedniego guardiana, należy przygotować nowy plan dla jego zachowanego, zapieczętowanego środowiska wykonawczego. Nie jest przeprowadzana żadna migracja bazy danych, a kontrole zgodności kandydata backendu pozostają w mocy.

Wymiana guardiana obsługuje usługi użytkownika launchd/systemd oraz usługi systemowe Linux należące do użytkownika `root` z załadowaną jednostką możliwą do niezależnego zatrzymania. W zakresie systemowym przygotowanie sprawdza zainstalowaną jednostkę, jej plik wykonywalny, propagację zatrzymywania, hooki oraz pliki drop-in. Etap zastosowania ponownie sprawdza te właściwości i zachowuje konto jednostki, środowisko oraz katalog roboczy. Dla instalacji starszych niż odizolowane przekazanie floty należy przygotować i zweryfikować osobny plan guardiana. Aktualizacja środowiska wykonawczego właściciela wykonania nadal wymaga okna serwisowego dla aplikacji.

W systemie Linux cała grupa cgroup guardiana musi zawierać wyłącznie zarejestrowanego guardiana i backend, bez żadnych zajętych grup potomnych. Odmowa zgłasza grupę względną oraz oczekiwane i zaobserwowane identyfikatory PID oddzielnie od zamrożonego lub niejednoznacznego stanu grupy. Kontrola kondycji może na krótko uruchomić inny proces w grupie głównej. Podczas przygotowania Omnitron może odczekać do 1,5 sekundy między pełnymi inspekcjami, gdy oba pierwotne procesy są obecne. Weryfikuje on te same czasy życia procesów i akceptuje plan dopiero po zakończeniu dodatkowego procesu. Jeśli odmowa się utrzymuje, należy zbadać zgłoszone identyfikatory PID. Brakujący proces, zajęta grupa potomna lub niejednoznaczny stan grupy powodują niepowodzenie inspekcji. Weryfikacja oraz zastosowanie sprawdzają bieżący zakres natychmiast, wliczając w to kontrolę przed zatrzymaniem jednostki.

Jądro definiuje `cgroup.procs` jako nieuporządkowany zbiór procesów i podczas odczytu może powtórzyć identyfikator PID. Mechanizm odczytujący normalizuje kolejność oraz powtórzone wpisy, zachowując przy tym ścisłe odrzucanie dodatkowych lub brakujących procesów. Czasy życia procesów, tożsamości plików wykonywalnych oraz przynależność do cgroup są niezależnie sprawdzane dwukrotnie; normalizacja nie zwalnia z tych kontroli. Zobacz [interfejs Linux cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Monitor punktu kontrolnego odzyskiwania ponawia próbę dla zajętej migawki jednokrotnie po 250 ms. Pozwala to uniknąć wielokrotnego próbkowania krótkiego opróżniania metryk w tej samej fazie wspólnego pięciosekundowego okresu. Zajęty właściciel nigdy nie otrzymuje certyfikacji: generacja kontrolera, operacje w toku oraz wersja własności muszą nadal być zgodne. Utrzymujący się stan zajętości pozostaje w statusie `pending`, a zatrzymanie monitora anuluje zaplanowaną ponowną próbę.

## Granice zamykania właściciela {#owner-shutdown-boundaries}

Aktualizacja właściciela jest operacją serwisową odrębną od przekazania backendu. Należy opróżnić aplikacje za pośrednictwem prywatnej usługi sterowania właściciela, zweryfikować zakończenie ich identyfikatorów PID, zażądać łagodnego zamknięcia właściciela i zaczekać na jego trwałe, czyste potwierdzenie przed wyładowaniem lub zastąpieniem natywnej usługi. Przekroczenie limitu czasu oznacza nieudane przejście; nie należy uruchamiać drugiego właściciela ani przechodzić do kolejnego hosta.

Nowe jednostki systemd właściciela wykorzystują ustawienie `SendSIGKILL=no`, zachowując swoją grupę cgroup oraz `Restart=no`. Przekroczenie limitu czasu zatrzymywania pozostawia nierozwiązane procesy do jawnego odzyskiwania; nie upoważnia ono do wymuszonego zabicia procesów. Istniejące zainstalowane jednostki zachowują swoje stare ustawienia do czasu zweryfikowanej aktualizacji jednostki. System launchd zachowuje swój skończony limit czasu systemu operacyjnego: przed wyładowaniem zadania należy dokończyć prywatne łagodne zamknięcie, zamiast ustawiać nieskończony systemowy limit czasu zamykania.

Właściciel rejestruje etapy zamykania (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Błędy zatrzymywania aplikacji nie pomijają końcowej próby zakończenia pracy menedżera procesów. Jakiekolwiek niepowodzenie zatrzymania aplikacji, opróżnienia menedżera, zakończenia procesów lub utrwalenia stanu uniemożliwia uzyskanie czystego potwierdzenia; ponowne wywołania zamknięcia zachowują ten nieudany wynik. Natywne czasy życia identyfikatorów PID oraz puste grupy procesów nadal muszą być weryfikowane niezależnie. Publiczne wywołanie `stopAll` dla aplikacji pozostawia menedżer gotowy do użycia; wyłącznie właściciel lub cykl życia wykonuje jego ostateczne zamknięcie. Należy zachować nieczyste potwierdzenie oraz natywny dziennik. Odzyskiwanie wymaga dowodu na zarejestrowany czas życia właściciela, zatrzymany wykaz aplikacji oraz puste grupy procesów systemu operacyjnego; sama zmiana potwierdzenia nigdy nie stanowi dowodu. Podczas rejestrowania jawnego uzgodnienia należy zachować te dowody oraz pierwotne potwierdzenie.

Jawne uzgadnianie po awarii obsługuje usługę launchd w systemie macOS oraz usługi systemowe systemd w systemie Linux. CLI pieczętuje natywną obserwację przed osobno zatwierdzonym opróżnianiem, a następnie weryfikuje ją ponownie przed wydaniem jednorazowego potwierdzenia. Przygotowanie wymaga udowodnienia, że wszystkie zarejestrowane poprzednie tożsamości właściciela już nie istnieją oraz że nie działa żadne gniazdo właściciela. Ocalały backend lub guardian oraz jego gniazdo pozostają w zapieczętowanym wykazie; nie uniemożliwiają one przygotowania planu podlegającego weryfikacji. Muszą one zostać zatrzymane, wraz ze wszystkimi zarejestrowanymi procesami aplikacji i gniazdami, przed wydaniem potwierdzenia. Przygotowanie nigdy nie autoryzuje opróżniania ani nie uruchamia nowego właściciela. Zastępczy właściciel sprawdza te same dowody pod blokadą jądra na dziedziczonym deskryptorze (`lockf` w systemie macOS, `flock` w systemie Linux). Zakończenie procesu pomocniczego pozostawia blokadę utrzymywaną przez proces Node; śmierć procesu zwalnia ją bez usuwania nieaktualnego pliku blokady. Pierwotne nieczyste potwierdzenie pozostaje nienaruszone, a trwały zapis zużycia zapobiega ponownemu użyciu w przypadku przerwania publikacji potwierdzenia.

Dowody z systemu macOS wiążą domenę launchd oraz UUID sesji rozruchowej, tożsamości czasu utworzenia PID, zaobserwowane procesy potomne, zachowane grupy procesów oraz gniazda Unix katalogu wykonania. Obejmują one także procesy robocze inne niż Node. Bariery hosta oraz czasu życia procesów współdzielą stabilną wartość `kern.bootsessionuuid`; zmiana starszego tekstu `kern.boottime` nigdy nie stanowi dowodu ponownego uruchomienia. Zanieczyszczone starsze potwierdzenie zostaje zachowane i może zostać powiązane z bieżącym identyfikatorem UUID wyłącznie poprzez jawne, zapieczętowane uzgodnienie. Czyste starsze potwierdzenia zamknięcia zachowują ważność przy zwykłym uruchamianiu; składanie logów zachowuje nieporównywalne działające starsze procesy zapisujące. Czasy utworzenia procesów są zbierane w strefie UTC zgodnie z jednym wspólnym kontraktem tożsamości na potrzeby odzyskiwania logów, natywnych dowodów właściciela oraz koordynacji wdrożeń. Starsza tożsamość z czasem lokalnym pozostaje niejednoznaczna, dopóki jej PID żyje; zmiana strefy czasowej obserwatora nie może dowieść śmierci procesu ani zwolnić bariery aktualizacji. Nowe plany odzyskiwania dla systemu macOS wykorzystują protokół 2, dlatego wcześniejsze narzędzia odzyskiwania odrzucają je zamiast błędnie interpretować tożsamość UTC. Dla takiego planu należy użyć bieżącego narzędzia odzyskiwania oraz właściciela; starszy właściciel wymaga osobno zweryfikowanej, zgodnej procedury odzyskiwania. Dzienniki wdrożeń zachowują wartość null w starszym polu czasu utworzenia obok kanonicznego czasu życia, dzięki czemu starsze backendy zachowawczo utrzymują działający proces zapisujący podczas wycofywania zmian. W przeciwieństwie do grup cgroup w systemie Linux, grupy procesów nie potrafią ujawnić niezarejestrowanego procesu, który odłączył się i zmienił rodzica przed obserwacją. Należy dostarczyć kompletną zarejestrowaną kohortę oraz niezależnie przeprowadzić audyt opróżniania; niekompletne obserwacje natywne odrzucają odzyskiwanie. Odzyskiwanie nigdy nie wysyła sygnałów do procesów ani nie przejmuje ich uchwytów. Zobacz [procedurę odzyskiwania CLI](./cli.md#recover-after-an-execution-owner-crash).

## Zmiana trasowania logów właściciela {#changing-owner-log-routing}

Jednostka launchd wygenerowana przez bieżącą wersję Omnitron zachowuje ustrukturyzowane wyjście stdout wraz z stderr; systemd korzysta z natywnego dziennika. Ścieżki oraz granice retencji opisano w sekcji [dzienniki właściciela i nadzorcy](./observability.md#owner-and-supervisor-journals). Wcześniej wygenerowane jednostki launchd mogą nadal zawierać wpis `StandardOutPath=/dev/null`.

W przypadku poprawki dotyczącej wyłącznie logowania należy zachować dokładnie to samo środowisko wykonawcze właściciela, plik wykonywalny Node, argumenty, środowisko oraz politykę ponownego uruchamiania. Należy wykonać kopię zapasową zainstalowanej jednostki i zmienić wyłącznie miejsce docelowe jej strumienia stdout. Przed wyładowaniem zadania należy przygotować wycofanie zmian: sama zmiana pliku plist na dysku nie naprawia strumienia stdout działającego właściciela. Należy łagodnie zatrzymać backend i właściciela, zweryfikować czyste potwierdzenie zamknięcia właściciela, przeładować poprawione zadanie, a następnie przywrócić backend oraz dokładny wykaz aplikacji. Należy potwierdzić, że nowe rekordy JSON oraz stderr docierają do miejsca docelowego. Jeśli uruchomienie lub kondycja aplikacji zawiodą, należy łagodnie zatrzymać zadania kandydata i ponownie załadować zapisaną jednostkę z tym samym przypiętym środowiskiem wykonawczym. Należy zachować bazy danych oraz dane eksperymentów; nie wolno nadpisywać nowych zapisów nieaktualną migawką bazy danych. Niepewne zamknięcie właściciela wymaga uzgodnienia, a nie automatycznego uruchomienia drugiego właściciela.

## Klienci RPC o długim czasie życia {#long-lived-rpc-clients}

Backend ponownie łączy się również z rezydującym właścicielem wykonania po zerwaniu prywatnego gniazda. Każde połączenie ponownie sprawdza własność i uprawnienia gniazda, a następnie weryfikuje tożsamość właściciela przed wysłaniem zachowanych kursorów zdarzeń, potwierdzeń lub mutacji. Inny właściciel nigdy nie jest przejmowany automatycznie. Odpytywanie obserwacji korzysta z własnego transportu z czterosekundowym limitem czasu żądania; powolne żądanie monitorowania nie może gromadzić porzuconych zapytań ani przerywać długotrwałej operacji aplikacji. Błąd potwierdzenia zgłasza odrębną diagnostykę niż błąd obserwacji. Obie są rozwiązywane po pomyślnym zakończeniu odpowiedniej operacji.

Współbieżne żądania obserwacji współdzielą tę samą oczekującą operację. Aktywacja odtwarzania czeka na tę operację, w tym na utrwalenie i potwierdzenie, zamiast kończyć się przedwcześnie tylko dlatego, że okresowe odpytywanie jest już w toku. Nieudany zapis lub brak potwierdzenia nadal pozostawia rekordy w dzienniku właściciela i zgłasza diagnostykę dostarczania; samo zakończenie obserwacji nie stanowi dowodu trwałego dostarczenia.

Klienty zwracane przez `createDaemonClient()` oraz klient TCP floty nawiązują ponowne połączenie przy kolejnym wywołaniu po rozłączeniu backendu. Uchwyty usług uzyskane za pomocą `client.service(name)` pozostają użyteczne: każde wywołanie rozwiązuje usługę względem bieżącego połączenia. Netron nadal odpowiada za wykrywanie, serializację, właściwości zdalne i transport strumieni.

Powtarzane lub współbieżne wywołania `Netron.connect(address)` współdzielą jednego trwałego partnera w ramach tej instancji. Jawne zastąpienie anuluje nieaktualne zaplanowane ponowne połączenie. Oddzielne podmioty lub połączenia o niezależnej własności wymagają osobnych instancji Netron z unikalnymi identyfikatorami.

Uzgadnianie transportu binarnego ma ograniczony czas życia. Rozłączenie natychmiast odrzuca nieukończone połączenie; zatrzymanie Netron anuluje oczekujące uzgadniania i liczniki czasu ponownego połączenia. Późne rozłączenie z poprzedniego połączenia nie może usunąć zastępczego partnera o tej samej tożsamości.

Wywołanie już wysłane w chwili awarii połączenia jest natychmiast odrzucane z błędem `TransportLostError` zawierającym `pendingPacketId`. Oznacza to nieznany wynik, a nie przekroczenie limitu czasu żądania. **Nigdy nie jest ono odtwarzane automatycznie:** brak odpowiedzi nie dowodzi, że mutacja nie została zatwierdzona. Przed podjęciem decyzji o ponownym wysłaniu należy sprawdzić identyfikator operacji lub bieżący stan. Strumienie na żywo i referencje należące do starego połączenia muszą zostać ponownie otwarte przez ich konsumenta.

Podczas uporządkowanego przekazania nowe żądania i zadania otrzymują jawną odmowę `SHUTTING_DOWN`, gdy przyjęte zadania są wygaszane. Wymuszone rozłączenie może mimo to sprawić, że odpowiedź będzie niedostępna. Dostarczanie utrwalonych logów i metryk to odrębny protokół: dzienniki i skrzynki nadawcze zachowują oryginalne identyfikatory do momentu potwierdzenia zatwierdzenia w bazie danych, dzięki czemu utracone potwierdzenia można bezpiecznie odtworzyć. Zobacz [przechwytywanie, utrwalanie i odtwarzanie](./observability.md#capture-persistence-and-replay). Zwykłe wywołania RPC, strumienie na żywo i dowolne procedury obsługi zdarzeń nie zyskują gwarancji trwałego dostarczania przez samo ponowne połączenie transportu.

Zaktualizuj długotrwale działających konsumentów do tego klienta, zanim zaczniesz polegać na wymianie backendu. Aktualizacja backendu nie może zastąpić kodu klienta załadowanego już w innym procesie; starsi konsumenci przechowujący surowe proxy usługi wymagają osobnego kontrolowanego restartu ze zaktualizowaną zależnością. Przypnij tę zależność niezależnie od backendu, szczególnie w przypadku aplikacji z zarejestrowaną kontrolą integralności środowiska uruchomieniowego.

## Krótkotrwałe sondy gniazd {#short-lived-socket-probes}

Titan PM sprawdza stare pliki gniazd Unix przed rozważeniem ich usunięcia. Aktywne połączenie pozostaje otwarte do pierwszego powitania serwera, znaku EOF lub upływu ograniczonego limitu 250 ms; jedynie jawny błąd `ECONNREFUSED` dla starej, niczyjej ścieżki zezwala na usunięcie. Pozwala to uniknąć natychmiastowego zamknięcia tuż przed tym, jak zachowana aplikacja wyśle swoje powitanie podczas uruchamiania backendu.

Netron anuluje również niewysłane powitanie przy zamknięciu połączenia i obserwuje wynik zapisu. Oczekiwane zamknięcie przed uzgodnieniem jest zdarzeniem debugowania; błąd zapisu na otwartym połączeniu jest błędem zawierającym `connectionId`, transport oraz `phase: handshake`. Nie tłum wszystkich błędów zapisu transportu: nieudane wywołanie RPC aplikacji wymaga własnej oceny dostarczenia.

## Przerwana operacja {#interrupted-operation}

Przed podjęciem działań sprawdź błąd pierwotnego polecenia oraz prywatny katalog wykonania. Nigdy nie wypisuj ani nie publikuj zawartości punktów kontrolnych: zawierają one rozwiązaną konfigurację oraz zmienne środowiskowe.

| Stan | Działanie |
| --- | --- |
| Przygotowane, pierwotny backend nie zakończył pracy | `omnitron backend abort /absolute/private/handoff-ID.json` wznawia go |
| Backend zakończył pracę lub kandydat zawiódł; żaden backend nie działa | `omnitron backend recover /absolute/private/handoff-ID.json` przywraca poprzedni artefakt z nową epoką |
| Następca jest gotowy, ale publikacja wyboru została przerwana | `backend recover` weryfikuje jego artefakt, właściciela, epokę i inwentarz, a następnie potwierdza ten istniejący proces |
| Znacznik backendu należy do niepowiązanego działającego procesu lub pierwotnego aktywnego backendu | Odzyskiwanie odmawia przejęcia; zbadaj go lub przerwij przygotowanie, które nie wycofało poprzednika |
| Właściciel uległ awarii, inwentarz się zmienił lub punkt kontrolny jest nieaktualny | Automatyczne odzyskiwanie jest odrzucane; uzgodnij rzeczywisty stan aplikacji przed planowaniem prac konserwacyjnych |
| Zatwierdzenie dziennika jest niepewne | Odzyskiwanie odczytuje trwałe nadanie przed przygotowaniem kolejnej epoki |

Punkty kontrolne odzyskiwania opisują konkretną wymianę, a nie stale aktualizowaną kopię zapasową stanu projektu. Nie wolno ich odtwarzać po niepowiązanych zmianach konfiguracji ani aplikacji.

## Diagnostyka i dostęp {#diagnostics-and-access}

Polecenie `omnitron status --json` zawiera sekcję `execution`; `omnitron backend status --json` raportuje PID i tożsamość właściciela, epokę kontrolera, fazę, wiek obserwacji oraz blokady. Brak połączenia z właścicielem sprawia, że stan aplikacji jest nieznany. Backend nie wnioskuje o zatrzymaniu aplikacji na podstawie awarii kanału sterującego. Pole `execution.connection` raportuje status `connected`, `unavailable` lub `owner-changed`, znacznik czasu ostatniej udanej obserwacji oraz konkretny błąd. Obserwacja starsza niż pięć sekund jest niedostępna jeszcze przed zwróceniem błędu przez nieudane żądanie. Polecenie `omnitron backend status` korzysta z niezależnego punktu końcowego stanu sterowania, jeśli nie można odczytać inwentarza aplikacji. Widok Ustawienia → Ogólne w Console wyświetla te same informacje o połączeniu oraz PID nadzorcy niezależnego nadzoru; jego pasek stanu oznacza zachowane liczby aplikacji jako nieaktualne i niezależnie sprawdza osiągalność backendu.

Gdy zarówno właściciel, jak i backend zawierają `df0cf685`, rutynowe odpytywanie stanu i sprawdzenia przekazania wymieniają tożsamości procesów, stan zdrowia oraz kursory zdarzeń. Żądanie dotyczące ostatnich danych wyjściowych aplikacji odczytuje ich końcówkę na żądanie. Podczas stopniowej aktualizacji starszy partner nadal korzysta z pełnego inwentarza. Zwykłe polecenie `omnitron logs` nadal odczytuje przechwycone rekordy, w tym zachowaną historię.

Ograniczony bufor obserwacji na żywo po stronie właściciela przechowuje 10 000 zdarzeń. Nie jest to trwałe archiwum logów. Zaktualizowane pary właściciel/backend przechwytują pełne rekordy aplikacji w prywatnym dzienniku SQLite, a następnie potwierdzają dokładne identyfikatory i treść dopiero po zatwierdzeniu w bazie danych i projekcji do pliku. `capture: legacy-owner` identyfikuje starszą, ulotną ścieżkę, w której komunikaty logów na żywo mogą być obcinane do 4096 znaków; aktualizacja samego backendu nie może tego naprawić. Niepotwierdzone obserwacje na żywo mogą zostać odtworzone po wymianie, a przepełnienie bufora pozostaje widoczną diagnostyką. Skorzystaj ze [stanu pozyskiwania](./observability.md#interpreting-diagnostics) oraz potwierdzeń replikacji, aby ocenić trwałe dostarczanie niezależnie od bufora na żywo.

Role przeglądającego, operatora i administratora będące użytkownikami, a także jawna tożsamość obserwatora siatki (mesh observer), mogą odczytywać stan backendu. Aktywacja artefaktu wymaga lokalnego gniazda Unix administratora. Administratorzy HTTP nie mogą uzyskać tego prywatnego adresu sterującego. Netron egzekwuje politykę metod dla tożsamości wywołującego. Lokalne CLI używa tożsamości administratora autoryzowanej przez system operacyjny w gnieździe Unix. Console korzysta z zalogowanego konta przez HTTP i WebSocket. Ścieżki wykonywalnych artefaktów są akceptowane wyłącznie przez lokalny interfejs administracyjny.

Lokalna topologia aplikacji pozostaje u właściciela. Publiczne transporty backendu łączą się ponownie po aktualizacji. Bezpośredni zewnętrzni konsumenci usług aplikacji udostępnianych w dawnym transporcie Netron demona nie są automatycznie przekierowywani do właściciela; zweryfikuj te integracje przed włączeniem rezydującego wykonania.

Zmienna `OMNITRON_HOME=/absolute/instance` wybiera odizolowany katalog stanu demona na potrzeby testów lub oddzielnie skonfigurowanej instancji. Kontenery Console mają nazwę i etykietę własności specyficzną dla instancji; domyślna instancja zachowuje nazwę `omnitron-nginx`. Starszy kontener musi potwierdzić własność poprzez swoje zamontowanie konfiguracji, zanim będzie mógł zostać zastąpiony lub zatrzymany. Wyłączenie instancji bez włączonej funkcji Console nigdy nie usuwa kontenera Console. Ścieżki aplikacji i infrastruktura stosu nie są remapowane; nadal wymagane są odrębne nasłuchiwacze i konfiguracja infrastruktury. Nie zmieniaj zmiennej `HOME` powłoki w celu odizolowania demona.

## Aktualizacja floty zarządzanych backendów {#upgrade-a-fleet-of-managed-backends}

Samodzielny kontroler może dystrybuować i aktywować backend Omnitron na maksymalnie
128 zarejestrowanych zdalnych serwerach Linux z niezależnym nadzorem systemd. Wszystkie
węzły docelowe muszą mieć przypięty klucz hosta SSH, sprawnie działającego właściciela wykonania
oraz strażnika ogłaszającego protokół `kernelHandoff@1`. Kontroler aktualizuje serwery w żądanej
kolejności i weryfikuje każde przekazanie przed nawiązaniem kontaktu z kolejnym serwerem w celu aktywacji.
Procesy aplikacji pozostają przy swoim dotychczasowym właścicielu.

Planowanie aktualizacji floty uruchamia standardowe polecenie kandydata `backend upgrade --check` na każdym
węźle. CLI, Console i lokalna aktualizacja korzystają dzięki temu z tych samych kontraktów właściciela,
poświadczonego zakresu bazy danych oraz reguł zgodności migracji. Samodzielny worker
sprawdza swój rejestr SQLite; kontroler lub dołączony worker sprawdza również
rejestr PostgreSQL. Zgodne metadane sum kontrolnych wymagają strażnika, który potrafi
je zweryfikować. Faktyczne zmiany schematu nadal wymagają osobnej migracji bazy danych;
aktualizacja floty nie stosuje migracji ani nie omija odmowy strażnika. Nadzorca
ponownie waliduje tożsamość kandydata i aktywnych procesów podczas stosowania zatwierdzonego planu.

W przypadku starszego strażnika należy zakwalifikować jego przejście w natywnym systemie Linux przed oknem
serwisowym. Uruchom zestaw testowy z repozytorium na odizolowanym hoście natywnym lub skorzystaj z
przepływu pracy **Qualify a managed backend handoff**, podając pełne commity wersji obsługującej i kandydującej
oraz dokładną docelową wersję Node. Publikacja w serwisach GitHub i npm nie jest wymagana
do kwalifikacji ze zweryfikowanych źródeł lokalnych. Wynik musi identyfikować dokładne
testowane artefakty i role uruchomieniowe; test wyłącznie kontenerowy nie kwalifikuje
natywnego nadzoru usług. Test uruchamia aplikację, zastępuje strażnika,
weryfikuje tożsamość właściciela oraz sprawdza aktualizację i wycofanie backendu, jednocześnie kontrolując
żądania i logi aplikacji.
Pełny scenariusz natywny najpierw aktualizuje strażnika, a następnie weryfikuje wymianę i wycofanie backendu pod tym strażnikiem, odzyskiwanie po awarii oraz wycofanie strażnika przy przerwanym działaniu koordynatora. Osobny scenariusz `--backend-only` celowo zachowuje pierwotnego strażnika i kwalifikuje wyłącznie tę węższą operację.

Ten sam natywny zestaw testowy kwalifikuje również wymianę właściciela wykonania za pomocą
opcji `--owner-roundtrip`. Weryfikuje on, czy przeglądany zakres zawiera wyłącznie jego
prywatną aplikację licznika i nie obejmuje żadnych posiadanych kontenerów, a następnie wykonuje zwykłe
zatrzymanie stosu powiązane ze skrótem konfiguracji. Ta sama operacja działa z zachowanym starym backendem
oraz kandydatem; ten zestaw testowy nie kwalifikuje osobnego rozszerzenia zachowywania
infrastruktury. Potwierdza on czyste zamknięcie starego właściciela, wybiera kandydata
za pośrednictwem publicznego CLI i ponownie uruchamia unikalne testowe usługi systemu operacyjnego. Stos musi pozostać
zatrzymany aż do jawnego uruchomienia. Zestaw testowy powtarza tę sekwencję dla wycofania,
dokładnie porównuje istniejący dziennik migracji i sprawdza, czy każdy zarejestrowany
proces testowy zakończył działanie. Dziennik producenta jest porównywany z trwałymi wierszami
logów SQLite w trakcie obu zmian właściciela: znaczniki czasu i tekst wielowierszowy muszą się zgadzać,
bez żadnych strat ani duplikatów. Każda prywatna usługa właściciela/strażnika w systemie Linux ma limit
2 GiB pamięci, jednego procesora CPU i 128 zadań, wliczając procesy potomne.
Ten scenariusz wymaga wstrzymania aplikacji w rzeczywistej
instalacji; pomyślne przekazanie backendu nie kwalifikuje wymiany właściciela.

Właściciel wykonania, strażnik i obsługujący backend mogą korzystać z trzech różnych
środowisk uruchomieniowych. Obserwuj każdą rolę niezależnie i kwalifikuj dokładną kombinację za pomocą
`--initial-guardian` oraz `--initial-backend`; w przypadku pominięcia obie opcje przyjmują domyślnie artefakt właściciela.
Wycofanie przywraca każdą pierwotną rolę. Na przykład z katalogu głównego
repozytorium:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Aby przetestować stos deweloperski i przypięte wydanie aplikacji w ramach tej samej
wymiany właściciela, dodaj do polecenia flagi `--application-sdk <installed-package>` oraz
`--application-sdk-commit <full-sha>`. Pobierz skrót SHA ze
sprawdzonego wydania aplikacji. Przed utworzeniem usług zestaw testowy weryfikuje
nazwę zainstalowanego pakietu, znacznik czystej kompilacji oraz commit. Wynik zapisuje
commit frameworka aplikacji obok commita właściciela wykonania i skrótu
artefaktu. Obsługuje to SDK aplikacji wydawane niezależnie od kontrolera.

Używaj zapieczętowanych jednorazowych artefaktów zbudowanych dla danego hosta i jego dokładnej wersji Node.
Zestaw testowy korzysta z prywatnych danych aplikacji oraz unikalnych zadań launchd/systemd. System Linux
wymaga uprawnień do tworzenia własnych odizolowanych usług systemowych. Natywna kwalifikacja na GitHub
obejmuje wymianę właściciela i wycofanie z wybraną wersją poprzednią
i kandydującą; osobno wersjonowany obsługujący właściciel nadal wymaga sprawdzenia
dokładnej kombinacji ról przed aktywacją.

W przypadku projektu wymagającego kontrolera MASTER użyj tego samego zestawu testowego z flagami
`--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root
--master-config /absolute/private-config.json`. Jest to tryb odrębny od
`--owner-roundtrip` i `--backend-only`. Plik JSON musi być zwykłym plikiem należącym do użytkownika,
mieć uprawnienia 0600 i zawierać jawne wartości `port` oraz `httpPort`. Przygotuj osobną
bazę danych PostgreSQL na interfejsie pętli zwrotnej i przekaż jej adres URL jako `OMNITRON_DATABASE_URL`.
Scenariusz eksportuje funkcję `managedMasterScenario(context)`, używa `context.createClient()`
do usług publicznych, rejestruje swoje potomne identyfikatory PID za pomocą `context.track(...)` i zwraca
`{ success: true }` dopiero po przejściu wszystkich asercji. Wspólny zestaw testowy odpowiada za
natywny cykl życia właściciela/strażnika oraz sprzątanie; scenariusz nie może uruchamiać kolejnego
anonimowego demona ani powielać migracji. Zewnętrzne zasoby baz danych/magazynów pozostają w
gestii wywołującego. Jawna zmienna Unix `DOCKER_HOST` jest przekazywana do
natywnego środowiska uruchomieniowego po wyczyszczeniu konkurencyjnych selektorów kontekstu/TLS Dockera.

Pliki jednostek systemu operacyjnego w zestawie testowym są tworzone na wyłączność i śledzone według tożsamości, zawartości
oraz uprawnień. Sprawdzony plan strażnika autoryzuje wyłącznie jego dokładną wymianę;
proces sprzątania odrzuca podmieniony plik. Chroni to niepowiązane usługi nawet wtedy, gdy
konfiguracja lub przejście zostaną przerwane. Są to odizolowane narzędzia kwalifikacyjne,
a nie alternatywna produkcyjna ścieżka aktywacji.

Nieudana sonda dostępności rejestruje fazę przejścia, oddzielne wyniki i czasy trwania zapytań HTTP oraz owner-RPC, zwrócone tożsamości procesów oraz opóźnienie pętli zdarzeń obserwatora. Sprawdź zdarzenie `availability-probe-failed` w danych wyjściowych uruchomienia oraz plik `probe-failures.jsonl` w zachowanym katalogu zestawu testowego. Aplikacja zgłasza również powolne zapisy oczekiwanych wpisów logów zestawu testowego. Zdarzenie `availability-final` oraz zachowany plik `availability-summary.json` przechowują liczby sond nawet wtedy, gdy późniejsza faza zakończy się niepowodzeniem. Przerwany koordynator zapisuje swoje wyjścia stdout, stderr oraz błąd końcowy w pliku `coordinator-result.json`; jego 180-sekundowy budżet punktu kontrolnego obejmuje pełną weryfikację artefaktów. Awaria procesu potomnego jest zgłaszana natychmiast, zamiast być ponawiana jako sprawdzanie gotowości. Limity czasu sond HTTP i RPC pozostają niezmienione. Błąd dostępności nadal odrzuca kwalifikację, nawet jeśli przejścia cyklu życia zakończą się sukcesem; kompletne zachowanie logów stanowi osobną kontrolę.
Użyj [procedury wymiany strażnika](#updating-the-guardian) do
jednorazowej instalacji. Przekazywanie we flocie rozpoczyna się dopiero wtedy, gdy strażnik obsługuje ten
protokół. Pierwsze środowisko uruchomieniowe zarządzania musi zostać zainstalowane osobną,
zakwalifikowaną ścieżką natywną, zamiast zlecać starszemu strażnikowi wykonanie
nieobsługiwanego przekazania we flocie.

### Publikacja partii w kontrolerze {#publish-the-batch-to-the-controller}

Zbuduj i zakwalifikuj ten sam czysty commit Git dla każdej odrębnej architektury Linux
i dokładnej wersji Node występującej we flocie. Zaimportuj zapieczętowane katalogi na
koncie demona kontrolera. Potok wydawniczy może wykonać ten krok raz dla każdego
wariantu. Wiele serwerów może ponownie wykorzystać jedną kompilację.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Prywatny katalog zapisuje commit źródłowy, docelową platformę i wersję Node,
skrót SHA-256 środowiska uruchomieniowego, skrót SHA-256 skompresowanego archiwum oraz liczbę bajtów. Ponowny import
tej samej kompilacji jest bezpieczny. Inne środowisko uruchomieniowe dla tego samego commita i platformy docelowej
wymaga wyjaśnienia rozbieżności kompilacji. Publikujący może przyjmować obce
architektury bez uruchamiania zawartego pliku binarnego Node. Jedynie lokalny
publikujący może podawać ścieżki systemu plików.

Węzeł odbierający waliduje wpisy archiwum przed rozpakowaniem i przywraca uprawnienia każdego zwalidowanego zwykłego pliku przed weryfikacją zapieczętowanego skrótu środowiska uruchomieniowego. Bity wykonywalności pozostają identyczne nawet wtedy, gdy usługa używa `umask 077`; odbiorca nie zmienia maski dla całego procesu. Specjalne bity trybu, wpisy z prawem zapisu dla grupy/innych użytkowników, dowiązania wykraczające poza zwalidowaną strukturę archiwum oraz zmiany właściciela są odrzucane. Dystrybucja nie zmienia wybranego środowiska uruchomieniowego ani nie uruchamia backendu.

### Dystrybucja, przegląd i aktywacja {#distribute-review-and-activate}

W przypadku wdrożenia kanarkowego przed wdrożeniem produkcyjnym podstaw faktyczny 40-znakowy commit
oraz zarejestrowane nazwy węzłów. Bez podania argumentów węzłów kontroler wybiera wszystkie
zarejestrowane zdalne węzły w kolejności alfabetycznej nazw. Lokalny kontroler ma własną procedurę
przekazania.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Dla zakwalifikowanej partii w zaplanowanym oknie serwisowym dystrybucję, kwalifikację i
aktywację można zlecić jednym poleceniem.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Z flagą `--stage` kontroler dopasowuje każde obsługujące środowisko uruchomieniowe do dokładnego wariantu
w katalogu, przesyła je przez dołączone połączenie SSH i prosi docelową
instalację o jego weryfikację oraz zapisanie. Etapowe przygotowanie zachowuje aktywny wybór.
Pomiń `--stage`, aby sprawdzić kompilacje już zainstalowane za pomocą
`omnitron backend install <runtime>`. Pojedynczy zablokowany węzeł docelowy uniemożliwia aktywację
całego planu. Pomyślny plan zapisuje dokładny artefakt wycofania,
kandydata, bieżącą rewizję wyboru, PID backendu, właściciela oraz inwentarz aplikacji.
Wiąże także skrót efektywnej konfiguracji oraz dokładne identyfikatory i rewizje operacji
kopii zapasowych. CLI i Console wyświetlają te uprawnienia do anulowania przed zastosowaniem;
ukończone archiwa kopii zapasowych są zachowywane.

W Console otwórz **Nodes → Managed backend updates → Plan update**. Wybierz
commit z katalogu i wskaż serwery w kolejności wdrożenia kanarkowego lub jawnie wybierz **All
registered remote nodes**. Puste zaznaczenie nie autoryzuje całej floty.
Włącz opcję **Stage from controller catalog**, jeśli wymagana jest dystrybucja. Przejrzyj
wyniki dla poszczególnych serwerów i wybierz **Apply reviewed plan**. Parametr `?rollout=<plan-id>` w adresie URL sekcji Nodes oraz polecenie `fleet rollout status
<plan-id>` odnoszą się do tej samej utrwalonej operacji. CLI i Console pokazują ogólny
stan partii oraz wynik każdego węzła docelowego. Jeśli przygotowanie jest zablokowane, sprawdź dany węzeł docelowy w Console lub pole `data.targets[].reason` w wyjściu polecenia `omnitron --json fleet rollout status <plan-id>`. Powód opisuje kontrolę, która zakończyła się niepowodzeniem. Na przykład jeśli strażnik zgłasza operację w toku, sprawdź tę operację przed przygotowaniem nowego planu. Pierwotne potwierdzenie pozostaje dostępne pod swoim identyfikatorem.

Zaawansowany panel paczki źródłowej obszaru roboczego
raportuje osobną starszą operację.
Po każdym pomyślnym przekazaniu kontroler sprawdza gotowość aplikacji oraz
tożsamość właściciela i przechodzi do kolejnego serwera. Jeśli procedura akceptacyjna
wymaga również przesunięcia znacznika replikacji, powodzenia publicznej transakcji
lub weryfikacji wyniku przez operatora, użyj jednego planu dla wdrożenia kanarkowego.
Zakończ tę kontrolę przed wysłaniem drugiego planu dla pozostałych serwerów.
Sesje administracyjne mogą przygotowywać, uruchamiać i uzgadniać wdrożenie. Dostęp do odczytu
pozwala operatorom i obserwatorom śledzić postęp. Każda operacja na serwerze ponownie sprawdza
uprawnienia inicjującego administratora.

Prawidłowa rotacja puli może zmienić identyfikator PID lub skrót inwentarza po kwalifikacji.
Jeśli wysyłka jeszcze się nie rozpoczęła, utwórz nowy plan i sprawdź jego aktualne tożsamości.
Zachowaj pierwotne potwierdzenie na potrzeby audytu. Odrzucenie z powodu nieaktualnych danych nie świadczy o tym, że
aktywacja nastąpiła ani że uruchomiono wycofanie. Po rozpoczęciu wysyłki sprawdzaj pierwotny
identyfikator. Śledź operację, która nadal trwa, i uzgodnij niepewny wynik
przed utworzeniem kolejnego planu.

Automatyczne odzyskiwanie podąża za potwierdzonym nadaniem kontrolera dla następcy i zachowuje
sprawdzoną konfigurację. Jego lista anulowania jest pusta: wycofanie nie może anulować
kopii zapasowych rozpoczętych po pierwotnym przeglądzie. Nowa aktywna próba musi się zakończyć, zanim
wycofanie będzie mogło przeprowadzić opróżnienie. Historyczne plany bez sprawdzonego dopuszczenia kopii zapasowej pozostają
czytelne, ale nie można ich aktywować; przygotuj nowy plan zgodny z bieżącym protokołem.

### Wycofanie zaakceptowanego węzła {#reverse-an-accepted-node}

Wycofaj pomyślnie zaakceptowany, sprawny cel za pomocą nowego identyfikatora planu. Wskaż dokładnie jeden węzeł i użyj jego poprzedniego pełnego commita źródłowego. Jego zachowane środowisko uruchomieniowe jest już zainstalowane, więc pomiń `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Sprawdź dane JSON przed zastosowaniem planu. Potwierdź obecność dokładnie jednego gotowego celu oraz niezmienionej tożsamości właściciela i identyfikatora PID. Pole `previous` musi zgadzać się z zaakceptowanym środowiskiem uruchomieniowym. Pole `candidate` musi zgadzać się z pełnym skrótem SHA-256 zapisanym dla tego węzła w potwierdzeniu przejścia w przód. Dane JSON udostępniają pełne skróty.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Jeśli gotowość uległa pogorszeniu, wstrzymaj dalsze aktualizacje i sprawdź wybór węzłów, właściciela oraz inwentarz. W pierwszej kolejności uzgodnij niepewne potwierdzenie. Uzgadnianie obserwuje wynik bez jego odwracania. Odrzucony plan wycofania wymaga osobno przejrzanej procedury odzyskiwania z mechanizmem fencing.

### Śledzenie partii lub odzyskiwanie przerwanego przekazania {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Planowanie zwraca identyfikator, podczas gdy kwalifikacja nadal trwa. Z flagą `--apply` interfejs CLI czeka na zakończenie kwalifikacji przed przesłaniem zweryfikowanej tożsamości. Użyj `--json` do automatyzacji oraz `--request-id <uuid>`, gdy wywołujący potrzebuje idempotentnego planowania. Ten sam identyfikator wiąże żądany commit, wybór węzłów oraz opcję przygotowania (staging). Zamknięcie klienta po przesłaniu żądania pozostawia zaakceptowane zadania na kontrolerze.

W przypadku błędu aktywacji kontroler zatrzymuje wysyłanie zadań do kolejnych węzłów i rejestruje zaobserwowany wynik. Odrzucenie przed wysłaniem pozostawia dotychczasową instancję na miejscu. Cel ze statusem `failed` może opisywać niezmienione pierwotne środowisko uruchomieniowe, PID oraz rewizję wyboru. Cel ze statusem `rolled-back` wymaga potwierdzenia aktywacji, po której nastąpił powrót do przypiętego poprzedniego środowiska uruchomieniowego. Samo zaobserwowanie poprzedniego artefaktu nie dowodzi wycofania zmian.

Potwierdzony kandydat, którego sprawdzenie gotowości zakończyło się niepowodzeniem, może zostać przekazany z powrotem, jeśli guardian nadal weryfikuje własność. Węzły, na których operacja wcześniej się powiodła, zachowują swoje zaakceptowane wersje. Partia może więc mieć status `failed`, podczas gdy wcześniejszy cel ma status `succeeded`, a do późniejszych celów nigdy nie wysłano zadania. CLI oraz Console przechowują te wyniki dla poszczególnych celów, w tym autorytatywny wynik uzgodnienia, gdy kolejny odczyt jest niedostępny.

Potwierdzenie ze statusem `uncertain` po wysłaniu blokuje nowe wdrożenie do czasu, aż uzgodnienie sprawdzi aktualne dowody w działającym systemie. Uzgodnienie obserwuje węzeł bez ponownego odtwarzania przekazania ani naprawiania niesprawnej aplikacji. Jeśli nie można udowodnić tożsamości, operacja pozostaje niepewna. Po przejrzeniu wyniku końcowego utwórz nowy plan dla pozostałych węzłów.

Klastry wielokontrolerowe z wyborem lidera wymagają mechanizmu fencing po stronie odbiorcy między liderami; ten przepływ pracy odmawia wysyłki zadań w takiej konfiguracji. Aktualizacja właściciela wykonania, zmiana wersji Node czy wprowadzanie zmian schematu — każda z tych operacji wymaga odrębnie zakwalifikowanego przejścia. Lokalny kontener Console podlega procedurze publikacji swojego kontrolera.

### Zachowanie pliku jednostki usługi {#service-unit-file-preservation}

Odzyskiwanie systemd zachowuje właściciela oraz bity uprawnień zweryfikowanego pliku usługi, również przy restrykcyjnej masce umask procesu. Zapisuje wyłączny tymczasowy zwykły plik, opróżnia jego bufory na dysk, ponownie sprawdza oryginalną tożsamość i zawartość, a następnie atomowo podmienia plik i synchronizuje jego katalog. Dowiązanie symboliczne pod którąkolwiek ze ścieżek lub równoległa modyfikacja powoduje odrzucenie podmiany zamiast podążania za dowiązaniem.
