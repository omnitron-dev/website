---
id: "pl/omnitron/backend-handoff"
slug: "/pl/docs/omnitron/backend-handoff"
title: "Wymiana backendu"
description: "Wymiana płaszczyzny sterowania przy jednoczesnym zachowaniu procesów aplikacji przez rezydentnego właściciela."
locale: "pl"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "f0c68dd51b8c6066"
---

# Wymiana backendu {#backend-replacement}

Wykonywanie rezydentne oddziela backend od procesu będącego właścicielem aplikacji. Polecenie `omnitron backend upgrade` wymienia backend, podczas gdy rezydentny właściciel zachowuje identyfikatory PID aplikacji, pule, lokalne trasy topologii, obserwatory oraz zapis logów na dysk. Żądania z CLI i Console są wstrzymywane podczas wymiany, a następnie nawiązują połączenie ponownie; nie oznacza to nieprzerwanej dostępności płaszczyzny sterowania.

Wykonywanie rezydentne jest opcjonalne (opt-in) w systemach POSIX. Obsługuje działanie bez zewnętrznego nadzoru oraz oddzielne usługi systemu operacyjnego dla właściciela wykonania i strażnika backendu. Starszy układ z pojedynczą usługą jest odrzucany: odłączenie procesu potomnego nie ustanawia niezależnej własności usługi. Wymiana właściciela lub jego środowiska uruchomieniowego Node nadal wymaga okna serwisowego dla aplikacji.

Aby uzyskać wizualne wprowadzenie do terminologii związanej z właścicielem, strażnikiem, topologią węzłów i Console, zacznij od [przewodnika po architekturze](./architecture.md).

## Wybór mechanizmu aktualizacji {#choose-the-update-mechanism}

| Cel | Punkt wejścia | Zakres i ograniczenia |
| --- | --- | --- |
| Aktualizacja lokalnego nadzoru, Console i zapisanych stosów | `runtime update prepare` / `apply` | Przeprowadza przegląd pełnego planu lokalnego i może zrestartować wymienione w nim aplikacje; zobacz [lokalne aktualizacje środowiska uruchomieniowego](./cli.md#local-runtime-updates). |
| Wymiana lokalnego backendu rezydentnego | `backend upgrade <sealed-dist>` przez lokalnego nadzorcę | Zachowuje właściciela i procesy aplikacji. Flota nie może zaktualizować kontrolera inicjującego operację. |
| Wymiana zdalnych zarządzanych backendów | `fleet rollout` lub w Console **Węzły → Aktualizacje zarządzanych backendów** | Wykorzystuje zapieczętowane kompilacje oraz jedno wspólne, trwałe potwierdzenie w CLI i Console. |
| Inicjalizacja starszego niezależnego strażnika | Natywne `backend guardian prepare` i zweryfikowane `apply` | Oddzielne, zakwalifikowane okno przed użyciem `kernelHandoff@1`. Zachowuje wybrany backend i właściciela. |
| Wymiana pakietu źródeł obszaru roboczego na sprzężonym hoście | `fleet upgrade` lub w Console **Zaawansowane · aktualizacje pakietów źródeł obszaru roboczego** | Wykorzystuje starszy kontrakt host/aplikacja i może restartować aplikacje. Niezależnie nadzorowane hosty wymagają ścieżki aktualizacji zarządzanego backendu. |

Pierwsze przejście ze sprzężonego demona na niezależnego właściciela nadal wymaga okna serwisowego dla aplikacji. Ani plan floty, ani aktualizacja strażnika nie przenoszą własności aplikacji do nowego procesu właściciela.

W przypadku lokalnej aktualizacji środowiska uruchomieniowego stan zdrowia każdej aplikacji zapisany przez `prepare` pozostaje progiem akceptacji w trakcie `apply` oraz końcowej akceptacji; weryfikacja artefaktu środowiska uruchomieniowego do wycofania zmian (rollback) przebiega równolegle z przeglądami SDK konsumentów oraz obserwatorów źródeł, dzięki czemu zachowane artefakty pozostają zweryfikowane bez szeregowania inspekcji. Ponowne sprawdzenie wykazujące gorszy stan zdrowia odrzuca aktualizację przed dopuszczeniem lub zmianami procesów i pozostawia zweryfikowany plan bez zmian. Sam lepszy stan zdrowia nie zmienia skrótu przeglądu. Kontrole generacji, konfiguracji, ról środowiska uruchomieniowego i infrastruktury nadal obowiązują; rotacja workera nadal może unieważnić zweryfikowaną generację lub inwentarz.

Końcowa akceptacja obejmuje wszystkie role, gotowość aplikacji, obserwatory źródeł, zachowane uruchomienia, Console oraz natywną infrastrukturę w ramach jednego limitu czasu obserwacji. Przejściowa gotowość podczas uruchamiania różni się od konfliktu własności oraz nieznanego wyniku. Przekroczenie limitu czasu lub utrata obserwacji zachowuje potwierdzenie w stanie niepotwierdzonym; użyj `runtime update reconcile <digest>`, aby zaakceptować w pełni zaobserwowanego, obsługującego kandydata bez kolejnego restartu. Decyzje i polecenia dotyczące odzyskiwania opisano w sekcji [lokalne aktualizacje środowiska uruchomieniowego](./cli.md#local-runtime-updates).

Natywna instalacja usługi kończy się, zanim RPC backendu osiągnie gotowość. Podczas zweryfikowanej obserwacji uruchamiania polecenie `status` w formacie JSON zgłasza `DAEMON_UNAVAILABLE` oraz ustrukturyzowaną przyczynę niedostępności (`stopped`, `stale`, `silent` lub `unknown`). Pierwsze trzy pozostają w stanie oczekiwania w ramach wspólnego limitu czasu; nieznane błędy transportu i sprzeczne tożsamości zatrzymują akceptację. Brak RPC nigdy nie jest traktowany jako sukces ani jako pozwolenie na uruchomienie kolejnego właściciela.

W bieżącej gałęzi `main` zimny start odpowiada za utworzenie Console za pośrednictwem tej samej usługi cyklu życia co jawne polecenia CLI. Zweryfikowany plan wskazuje docelową Console dla aktualizacji oraz dokładnie poprzednią Console dla przywrócenia, również wtedy, gdy tymczasowy backend odzyskiwania ma inną wersję. Wcześniej wyłączona Console pozostaje wyłączona. Aktualizacja środowiska uruchomieniowego obserwuje ten wynik zamiast uruchamiać konkurencyjne polecenie `webapp start`. Ciepłe przekazania backendu zachowują działającą Console. Gdy odzyskiwanie wymaga zasobów Console z innego wydania, procedura zimnego startu musi ogłaszać `coldConsoleProtocol: 1`. Odzyskiwanie weryfikuje tę możliwość oraz zachowany artefakt Console przed zatrzymaniem kandydata; starsza, nieobsługiwana procedura startowa pozostawia potwierdzenie i procesy dostępne do inspekcji.

Odzyskiwanie musi działać również wtedy, gdy backend nigdy nie osiągnął gotowości. `xec update local-stage` buduje i instaluje zapieczętowane naprawcze CLI bez jego wybierania i bez wymagania działającego backendu. To CLI może odzyskać starsze, dokładnie wskazane potwierdzenie bez aktywowania własnego środowiska uruchomieniowego. W systemie macOS wąska ścieżka odzyskiwania niezależnie weryfikuje pustego, bezczynnego, nieprzypisanego właściciela kandydata, jego strażnika, wybrany artefakt oraz natywne dowody procesów. Przed zatrzymaniem usług zapisuje tego wycofywanego właściciela, a następnie wykonuje przywrócenie zgodnie z oryginalnym planem. Działający backend, aplikacja, worker, oczekująca operacja lub nieznana tożsamość procesu uniemożliwiają użycie tej ścieżki. Potwierdzenie nigdy nie jest edytowane ręcznie, a standardowe kontrole odzyskiwania dla działającego backendu pozostają w mocy.

Dopuszczenie kopii zapasowych podczas lokalnej aktualizacji podąża za trwałym natywnym potwierdzeniem na przestrzeni wymiany i przywracania backendu. Harmonogramy są wznawiane po utrwaleniu końcowego potwierdzenia, bez osobnego powiadomienia o zwolnieniu. Nieznane operacje kopii zapasowych zachowują swoje rezerwacje zasobów; zakończona aktualizacja środowiska uruchomieniowego ich nie rozstrzyga.

Należy zweryfikować, czy wykonujące narzędzie aktualizacji implementuje ten kontrakt, oraz sprawdzić niezależnie obserwowane role środowiska uruchomieniowego; samo przygotowanie lub zainstalowanie artefaktu nie powoduje jego aktywacji.

## Kompatybilność właściciela {#owner-compatibility}

Zgodna koperta RPC nie oznacza zgodnego zachowania cyklu życia. Zapieczętowany backend deklaruje kontrakty właściciela, których wymaga; właściciel ogłasza kontrakty, które implementuje. Obecny kontrakt `stackControl@1` obejmuje trwałą intencję stosu, bariery dopuszczenia oraz potwierdzone zakończenie procesów. Dopuszczenie zatrzymania i uruchomienia stosu obejmuje ten sam pełny prefiks stosu, w tym zachowane aplikacje ze starszymi zagnieżdżonymi nazwami. Mechanizmy obserwacji i odzyskiwania nie mogą zrestartować takiej aplikacji, dopóki jej stos nadrzędny jest zablokowany barierą.

Opcjonalny kontrakt właściciela `executionScopes@1` ponownie wykorzystuje ten trwały mechanizm dla `{ project, stack, application? }`. Prywatne operacje Netron `inspectExecution`, `stopExecution` oraz `enableExecution` wiążą zatrzymanie aplikacji z jej generacją uruchomienia i rewizją stosu nadrzędnego. Bariera aplikacji podrzędnej przetrwa restart właściciela; włączenie stosu nadrzędnego nie może jej wyczyścić. Wznowienie aplikacji podrzędnej wymaga podania jej zaobserwowanej rewizji intencji. Odzyskiwanie zainstalowanego stosu odrzuca oddzielnie zablokowaną barierą aplikację podrzędną przed uruchomieniem jakiegokolwiek procesu. Starsi właściciele są odrzucani przed zmianami RPC lub stanu odzyskiwania.

Ten kontrakt jest prymitywem właściciela. Publiczna nazwana operacja `stop` nadal steruje bieżącym wykonaniem bez utrwalania tej trwałej bariery aplikacji podrzędnej; nie wolno jej używać do obiecywania wykluczenia po odzyskiwaniu podczas rozruchu. Nie ma też w Console ani w CLI selektora pozwalającego przełączyć jedną aplikację między jej drzewem roboczym a wydaniem. Aktywacja tego kontraktu wymaga przejścia na nowego właściciela, niezależnie od aktualizacji backendu. Przed obniżeniem wersji właściciela należy jawnie uzgodnić bariery aplikacji podrzędnych: starszy właściciel ich nie rozumie.

Opcjonalny kontrakt `stoppedStackReconciliation@1` pozwala jawnemu lokalnemu uruchomieniu stosu uzgodnić pełny graf aplikacji zatrzymanego stosu, niezależnie od tego, czy jego źródłem jest wybrane wydanie, czy zarejestrowana konfiguracja deweloperska. Właściciel waliduje bieżącą rewizję nadrzędną, każdą zachowaną generację oraz brak aktywnych uchwytów procesów. Odwołuje przestarzałe obserwatory źródeł i wycofuje wyłącznie rejestracje nieobecne w wybranym grafie. Logi, archiwa wydań, infrastruktura oraz inne stosy pozostają nienaruszone. Zatrzymanie i uzgodnienie współdzielą jedną granicę dla operacji w toku; równoległe uruchomienie nie może ponownie otworzyć stosu.

Kontroler zatwierdza istniejący wybór wydania w SQLite za trwałą barierą zatrzymania. Nieudany zapis, utracona odpowiedź lub awaria obserwatora pozostawiają stos zablokowany barierą do inspekcji oraz jawnej ponownej próby lub cofnięcia (rollback). Automatyczny rozruch lub wznowienie nigdy nie wycofują zachowanych rejestracji. Ten kontrakt jest opcjonalny przy przekazywaniu backendu; starsi właściciele nadal obsługują niezmieniony skład stosu i odrzucają zmianę grafu przed zmianą wyboru przez kontroler. Aktualizacja samego właściciela nadal wymaga okna serwisowego dla aplikacji. Zobacz [zmiana aplikacji w lokalnym stosie](./releases.md#changing-a-local-stacks-applications).

Przed zaplanowaniem aktywacji uruchom **CLI kandydata** z poleceniem `backend upgrade <sealed-dist> --check`. Sprawdza ono tożsamość i kontrakty właściciela wybranej instancji przed delegowaniem zadania do strażnika lub wygaszeniem backendu. Weryfikacja uruchamia się ponownie przed przygotowaniem przekazania, a kandydat niezależnie sprawdza swojego właściciela przed przejęciem kontroli. Starszy właściciel bez deklaracji możliwości nie może spełnić nowego wymagania. Niezgodność wersji również jest odrzucana; wyższy numer wersji nie jest domyślnie uznawany za wstecznie kompatybilny.

Polecenie `backend status --json` udostępnia pole `execution.ownerCapabilities`. Brak tego pola oznacza, że backend nie raportuje tych kontraktów; pusty obiekt oznacza, że jego właściciel nie ogłosił żadnego. `handoffSupported: true` opisuje mechanizm transferu, a nie kompatybilność z każdym przyszłym backendem. Jeśli brakuje wymaganego kontraktu, utrzymaj działanie bieżącego backendu i przygotuj kontrolowane przejście na nowego właściciela wraz z inwentarzem aplikacji, budżetami gotowości i planem cofnięcia (rollback). Nigdy nie omijaj odmowy przez podmianę aktywnych plików ani zmianę ogłaszanej możliwości.

Weryfikacja wstępna kandydata ma 30-sekundowy limit czasu. Błędy zachowują ustrukturyzowany kod `BACKEND_PREFLIGHT_*` zawierający skrót środowiska uruchomieniowego, PID procesu potomnego, czas trwania, ostatnią zgłoszoną fazę ładowania, kod wyjścia oraz ograniczony fragment stderr. Dane wyjściowe JSON z CLI zachowują te same szczegóły błędów przekazane przez Netron. Komunikat o postępie ładowania ma charakter wyłącznie diagnostyczny: dopuszczenie nadal wymaga pomyślnej odpowiedzi protokołu. Przekroczenie limitu czasu z fazą `not-reported` oznacza, że nie otrzymano żadnego prawidłowego raportu o postępie; nie wskazuje to konkretnej przyczyny ani nie uzasadnia aktywacji kandydata.

Ciepła aktualizacja wymaga `backendHandoffReviewProtocol: 1` na obsługującym backendzie oraz jego strażniku. `--check --json` zwraca dopuszczenie tylko do odczytu zawierające tożsamość kontrolera, skrót efektywnej konfiguracji oraz dokładne próby kopii zapasowych. Może przeprowadzić inspekcję znanej własnej kopii zapasowej, gdy odzyskiwanie ma status `pending`; nie publikuje certyfikatu gotowości, nie anuluje zadań ani nie autoryzuje wycofania. Nieznane wyniki, operacje przywracania oraz obce operacje nadal blokują przegląd.

Samodzielne polecenie `backend upgrade` jest operacją natychmiastową: uzyskuje świeże dopuszczenie w ramach tego samego wywołania. Osobne `--check` służy do inspekcji i nie stanowi zapisanej zgody. Plany floty oraz local-sync zachowują zweryfikowane dopuszczenie między wywołaniami.

Zastosowanie dopuszczenia wykorzystuje sprawdzanie rewizji typu compare-and-set w dzienniku operacji kopii zapasowych. Zakończona, zweryfikowana próba jest obserwowana bez ponownego wykonania. Nowa próba lub zmieniona aktywna rewizja wymaga nowego planu. Po wygaszeniu kontroler zamraża swój punkt kontrolny i porównuje z przeglądem rejestr, efektywne definicje, rozwiązane deklaracje infrastruktury i natywne identyfikatory, środowisko wykonawcze, nadanie uprawnień właściciela oraz inwentarz aplikacji. Kandydat sprawdza natywną infrastrukturę względem dokładnie tego zamrożonego punktu kontrolnego przed wycofaniem. Utracone potwierdzenie przygotowania nie jest ponawiane: przed kontynuowaniem sprawdź oryginalny bilet i punkt kontrolny.

## Pierwsze przejście {#first-transition}

Przed zaplanowaniem aktualizacji uruchom `omnitron backend status --json`. Wartość `mode: coupled` oznacza, że backend jest bezpośrednim właścicielem swoich workerów. Tych działających procesów potomnych (fork) i wątków nie można przenieść do innego procesu nadrzędnego bez zmiany ich cyklu życia. **Pierwsze przejście wymaga jednego kontrolowanego restartu aplikacji.** Polecenie aktualizacji odrzuca starszego demona, zanim zacznie wygaszać ruch lub cokolwiek zatrzymywać.

Podczas zatwierdzonego okna serwisowego zachowaj bieżącą konfigurację, rejestracje projektów, stan uruchomionych instancji oraz poprzednią kompilację. Scal poniższy fragment z istniejącą konfiguracją demona; nie zastępuj jego ustawień uwierzytelniania ani dostępu:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Katalog musi należeć do użytkownika demona, mieć uprawnienia `0700` i odpowiednio krótką ścieżkę dla gniazd uniksowych (najdłuższe wygenerowane gniazdo musi zmieścić się w 100 bajtach). Punkty kontrolne i gniazda używają uprawnień `0600`. Konfiguracja musi być serializowalna; wykonywalne hooki powinny znajdować się w modułach startowych (bootstrap) aplikacji.

Rozpocznij od zapieczętowanego artefaktu backendu i zweryfikuj stan zdrowia aplikacji, gotowość, identyfikatory PID procesów potomnych, przynależność do puli oraz integralność zarejestrowanego środowiska uruchomieniowego. Workery startowe aplikacji korzystają z zainstalowanego w niej adaptera Omnitron oraz instancji Titan, zachowując tożsamość DI niezależnie od drzewa zależności backendu (wpisy modułów klasowych otrzymują również dokładnie załadowany konstruktor `RootModule` w `afterCreate(app, RootModule)`, a zaufani właściciele dołączają dedykowane egzekutory storage o pojedynczym przejęciu poprzez `@omnitron-dev/omnitron/storage-bootstrap`). Niekompatybilny lub brakujący adapter zostaje odrzucony z jawnym błędem.

## Budowanie i pieczętowanie {#build-and-seal}

Buduj i testuj w osobnej kopii roboczej źródeł lub katalogu przygotowawczym (staging). Nigdy nie przebudowuj zależności pod działającą aplikacją. Drzewo źródeł musi być czyste, a backend musi zawierać poprawny plik `BUILD.json`.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Narzędzie zamrażające kopiuje zainstalowane domknięcie zależności uruchomieniowych oraz bieżący plik wykonywalny Node do nowego drzewa należącego do konta instancji (kopiując ponumerowane pakiety przy równoległości 4, zachowując plik binarny Node 22 i odmawiając scalenia z istniejącym katalogiem głównym), przepisuje dowiązania pakietów wewnątrz artefaktu oraz zapisuje skróty plików w `RUNTIME.json`. Nie wykonuje żadnych skryptów instalacyjnych, aktualizacji pakietów ani operacji sieciowych. Opcjonalne argumenty `package=compiled-package-directory` wskazują jawnie zbudowane pakiety obszaru roboczego; ich wersje muszą być zgodne z zainstalowanym grafem zależności. Zachowaj bieżący zapieczętowany artefakt na potrzeby wycofania (rollback). Jeśli pakiet zawiera Console, jego kompletny wynik budowania musi znajdować się w `webapp/dist/index.html`; częściowy katalog `webapp` zostanie odrzucony. Pakiety bezinterfejsowe (headless) pomijają ten katalog. Dołącz frontend przed pieczętowaniem, zamiast modyfikować zainstalowany artefakt.

Podczas uruchamiania danego wydania korzystaj z pliku wykonywalnego Node i CLI pochodzących z tego artefaktu:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Stała instalacja i zimny start {#permanent-installation-and-cold-start}

Polecenie `backend upgrade` instaluje zarówno kandydata, jak i wydanie do wycofania (rollback) w stałym magazynie instancji przed wygaszeniem backendu. Każdy katalog jest adresowany pełnym skrótem SHA-256 w `$OMNITRON_HOME/runtime/releases/`. Kopiowanie nigdy nie przenosi ani nie przepisuje działającego wydania. Skopiowany plik wykonywalny Node, backend oraz domknięcie zależności są ponownie walidowane przed publikacją i uruchomieniem; istniejący katalog o innej zawartości zostaje odrzucony.

Selektor startowy jest przechowywany transakcyjnie w `runtime/state.db`, z wykorzystaniem istniejącego magazynu stanu demona i pełną trwałością SQLite. Zapisuje bieżące wydanie, poprzednie wydanie, rewizję selektora oraz oddzielnie przypięte wydanie programu uruchamiającego (launcher). Wyłączna dzierżawa instalacyjna zapobiega równoczesnemu działaniu wielu procesów aktualizujących lub selektorów; dzierżawę po martwym instalatorze można odzyskać. Zimny start współdzieli tę dzierżawę aż do ukończenia inicjalizacji demona, co eliminuje wyścig między wyborem wersji a plikiem PID.

Po pierwszej udanej aktualizacji używaj stabilnego punktu wejścia:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Dla innego `OMNITRON_HOME` program uruchamiający znajduje się w katalogu `runtime/bin` tej instancji i zachowuje jej ścieżkę. Podąża za wybranym wydaniem i korzysta z dołączonego do niego środowiska Node. Standardowe ścieżki uruchamiania w tle (detached) i na pierwszym planie (foreground) również respektują selektor. Brakujący, zmodyfikowany lub niekompatybilny wybrany artefakt powoduje błąd — nigdy nie dochodzi do niejawnego przejścia awaryjnego na kopię roboczą źródeł.

Uruchomienie na pierwszym planie zwalnia dzierżawę instalacyjną po inicjalizacji, pozostawiając działający proces demona. Program uruchamiający przekazujący wywołanie do wybranego środowiska uruchomieniowego czeka na ten proces i zachowuje jego kod wyjścia. Kwalifikacja natywnego CLI obejmuje uruchamianie w tle, uruchamianie zainstalowanego wydania na pierwszym planie oraz przekazywanie wywołań z innego środowiska uruchomieniowego, w tym zamykanie przez RPC i ponowne wywołanie wobec już działającego demona.

Aby przygotować instalację, gdy backend i właściciel wykonania są zatrzymani:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

Polecenie `install` wykonuje wyłącznie kopiowanie i weryfikację. Polecenie `select` odmawia działania, gdy działa backend lub właściciel, gdy trwa niedokończona aktywacja albo gdy wymagane jest niekompatybilne przejście migracyjne. Dla działającej instalacji rezydentnej użyj `upgrade`. Wybór wydania nie odtwarza starego punktu kontrolnego przekazania (handoff): normalny zimny start odczytuje bieżący rejestr projektów i konfigurację. Aktywny właściciel z istniejącymi aplikacjami nadal wymaga zwalidowanego odzyskiwania zamiast uzgadniania przy starcie.

Zamiar aktywacji jest trwale zapisywany przed wycofaniem poprzedniego backendu; selektor zatwierdza zmianę dopiero po sprawdzeniu publicznej gotowości i tożsamości aplikacji. Jeśli koordynator ulegnie awarii lub publikacja się nie powiedzie, niedokończona aktywacja blokuje zimny start. Polecenie `backend recover` może zweryfikować i potwierdzić już gotowego następcę bez uruchamiania drugiego kontrolera; w przeciwnym razie przywraca zweryfikowane wydanie do wycofania (rollback) po wykazaniu, że backend nie działa, a inwentarz właściciela pozostał niezmieniony. Diagnostyka administracyjna i odzyskiwanie pozostają w tym stanie dostępne przez stabilny program uruchamiający. Po udanej aktywacji sprawdzone wydanie zarządzające staje się bazą startową odzyskiwania (recovery bootstrap); nieudany kandydat nie może go zastąpić. Późniejsze wycofanie do starszej wersji zachowuje to sprawne wydanie zarządzające.

Plik `execution/active-backend.json` pozostaje potwierdzeniem diagnostycznym. Rolę selektora startowego pełni baza danych instalacji. Nie ma automatycznego usuwania wydań: zachowaj wybrane wydanie, wydanie do wycofania (rollback), wydanie programu uruchamiającego oraz każdy artefakt wciąż używany przez właściciela lub aplikację. W szczególności instalacja stałego backendu nie przenosi już działającego właściciela z jego oryginalnego artefaktu.

## Zastąpienie backendu {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

Flaga `--check` weryfikuje zarówno artefakt kandydujący, jak i artefakt powrotu bez wstrzymywania obsługi żądań.
Ilekroć obecna jest zachowana infrastruktura (w tym pozostawione generacje bramki w katalogu projektu), zastąpienie weryfikuje przejęcie **zarówno** przez kandydata, jak i przez artefakt powrotu jeszcze przed przekazaniem obsługi do istniejącego procesu guardian, a następnie ponownie względem zamrożonego punktu kontrolnego przed wyłączeniem starego backendu, rozróżniając odmowy dotyczące kontenerów i węzłów partnerskich za pomocą typowanych kodów problemów (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`). Podczas akceptacji po uruchomieniu dla niezmienionej, w pełni dopasowanej działającej alokacji kod `probe-pending` (nieaktualna lub nieudana natywna sonda na wciąż zdrowej generacji) odracza akceptację w ramach limitu czasu obserwacji zamiast natychmiast kończyć operację błędem. Polecenie `omnitron backend select <sha256> --check` obsługuje dodatkowo flagę `--check-return <selected-sha256>` (niekompatybilną z `--schema-plan`), umożliwiając weryfikację środowisk uruchomieniowych wdrożenia i powrotu, dwukierunkowych migracji oraz podglądu infrastruktury na żywo dla zimnego startu w ramach jednej inspekcji tylko do odczytu (`returnCheck`), a także zgłasza `directPairRestartProtocol: 1`, gdy obsługiwane jest bezpośrednie zimne zastąpienie A→C, oraz `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) dla aplikacji będących usługami użytkownika i zarządzanych przez kontroler, które wymagają ponownego dostarczenia lub inspekcji potwierdzenia przed zmianą procesu właściciela. Polecenie `omnitron --json backend install` zgłasza `receiverRetentionProtocol: 1` w przypadku administracyjnych instalacji odbiornika i emituje `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`), gdy kontrola rezerwy miejsca przed kopiowaniem odrzuci operację jeszcze przed rozpoczęciem kopiowania. Aktywacja powtarza walidację przed wyłączeniem starego backendu. Zmienione pliki migracji bazy danych są domyślnie odrzucane. Zgodne rozszerzenie schematu głównego wymaga osobnego, dokładnego planu opisanego poniżej. Zastąpienie sprawdza również istniejący dziennik migracji za pośrednictwem współdzielonego runnera Kysera z Omnitron przed otwarciem publicznego ruchu przychodzącego (ingress). Oczekujące, zmienione lub niezatwierdzone nieznane migracje blokują gotowość; ta kontrola nigdy nie tworzy historii ani nie stosuje migracji. Starsze rekordy bez sum kontrolnych pozostają jawnie niezweryfikowane przez `omnitron migrate verify --daemon`. Osobne zastosowanie migracji nie omija kontroli zgodności artefaktów.

Zastąpienie przebiega według następujących etapów:

1. Odrzuć aktywne sesje SSH, transfery plików, potoki i budowania wydań. Zakończ obsługę przyjętych wywołań RPC, operacji na właściwościach, zadań Netron oraz uzgadniania infrastruktury, czekając na ich odpowiedzi.
2. Zweryfikuj i zainstaluj artefakty kandydata oraz powrotu; sprawdź natywną tożsamość i specyfikacje kontenerów. Zapisz w prywatnym punkcie kontrolnym przynależność projektów, opóźnienia ponowień (retry backoff), konfigurację monitorowania oraz tożsamości aplikacji.
3. Wstrzymaj odpytywanie metryk i ewaluację alertów. Dokończ zbieranie wszelkich zleconych próbek procesów potomnych i utrwal zaakceptowaną partię. Poczekaj na zakończenie prac nad alertami będących już w toku. Po pomyślnym ukończeniu tych kroków zapisz nowe uprawnienie kontrolera, zanim pozwolisz na pierwszą mutację. Proces właściciela sprawdza epokę przy zapisach i potwierdzeniach.
4. Wyłącz wyłącznie usługi backendu. Proces właściciela nadal utrzymuje działanie aplikacji i przechwytuje logi.
5. Uruchom kandydata i przejmij istniejącą infrastrukturę. Otwórz publiczne RPC i wznów odpytywanie metryk, gdy kandydat będzie gotowy.
6. Zweryfikuj publiczną gotowość, tożsamość procesu właściciela, epokę, identyfikatory PID aplikacji, czasy uruchomienia oraz liczby restartów. Dopiero wtedy zakończ wyłączanie starego backendu.

**Jeśli przekazanie przekroczy limit czasu przed wyłączeniem.** Obsługujący backend wznawia odpytywanie metryk.
Sprawdź `omnitron --json backend installation`, aby wykryć niedokończoną aktywację, oraz `omnitron --json status`, aby zweryfikować proces właściciela i generacje aplikacji.
Polecenie `omnitron --json metrics` pokazuje ostatni zatwierdzony zapis, zakolejkowane próbki oraz liczbę próbek odrzuconych w tym procesie.

Obsługujący backend zbudowany z commitu `0f4b697b` lub nowszego raportuje, na co czekał po upływie 30-sekundowego limitu czasu. Na przykład `child metric sampling` wskazuje na trwające pobieranie metryk potomnych, `metric storage flush` oznacza utrwalanie danych, a `writing the firing delivery receipt` identyfikuje zapis do bazy danych po wysłaniu alertu. Pola `pendingSamples` i `writing` pokazują stan kolejki metryk w tym momencie. Utrwalanie metryk może zakończyć się w czasie, gdy powiadomienie jest nadal dostarczane. Starsze kompilacje zgłaszały pojedynczy błąd przekroczenia limitu czasu metryk dla wszystkich tych oczekiwań.

Pula może zastąpić worker po przekazaniu zgodnie ze swoją zwykłą polityką odnawiania. Najpierw porównaj zestawienie procesów zapisane w momencie transferu. W przypadku późniejszej zmiany PID dopasuj identyfikator workera w logu procesu właściciela do przyczyny odnowienia (na przykład `max_lifetime`) oraz kodu wyjścia.

Nieudany kandydat zostaje zatrzymany, a poprzedni artefakt jest uruchamiany w nowej epoce. Procedura powrotu nie używa ponownie starego uprawnienia. Brak możliwości udowodnienia tożsamości lub zachowania stanu procesów zatrzymuje automatyczne odzyskiwanie zamiast zgadywania, które procesy zakończyć lub uruchomić ponownie.

Usługa, która zawiodła przed utworzeniem kontenera, może przenieść swój stan awarii, gdy natywna inspekcja Docker potwierdzi brak kontenera. Punkt kontrolny wiąże ten brak oddzielnie od pożądanej usługi i jej błędu; kandydat ponownie go weryfikuje i zachowuje stan awarii. Niedostępny demon Docker nie stanowi dowodu nieobecności kontenera. Brak wcześniej obserwowanego kontenera, zmieniona tożsamość lub specyfikacja kontenera albo starszy punkt kontrolny pozbawiony takiego dowodu nadal uniemożliwiają transfer. Przekazanie nie naprawia infrastruktury ani nie zamienia niesprawnej usługi w zdrową.

### Weryfikacja wcześniejszego potwierdzenia montowań {#historical-mounts}

Niektóre starsze backendy zapisywały montowania w kolejności zwróconej przez Docker.
Podczas przekazania kandydat sprawdza każdy zachowany kontener raz. Jeśli porównanie kanoniczne się różni, kandydat może porównać kompletne wcześniejsze potwierdzenie z tymi samymi obserwacjami w ich oryginalnej kolejności. Nie wolno mu mieszać formatów porównań między usługami ani próbować innych kolejności.

Po dopasowaniu monitor używa porównań kanonicznych. Zachowuje pierwotne zatwierdzenie na potrzeby odzyskiwania i ponownie sprawdza zasoby przy powrocie. Jeśli brakuje wymaganych dowodów, przekazanie zostaje zatrzymane. Zmieniony plik bramki wymaga osobnej [przejrzanej aktualizacji konfiguracji](./releases.md#prepare-gateway). Sam działający kontener nie dowodzi, jaką konfigurację załadowały jego workery.

## Odzyskiwanie po awarii backendu {#recovery-after-a-backend-crash}

Zapieczętowany rezydujący backend utrzymuje prywatny dziennik odzyskiwania obok gniazda procesu właściciela, w pliku `execution/recovery.db`. Ponownie wykorzystuje magazyn SQLite demona z ustawieniem `synchronous=FULL`. Przed zmianą ewidencji własności trwale unieważnia poprzedni certyfikat; nieudany zapis blokuje mutację. Ostatnia migawka pozostaje prywatnie dostępna do diagnostyki, ale nigdy nie jest akceptowana jako bieżący certyfikat odzyskiwania.

Co pięć sekund backend w stanie spoczynku odczytuje stan swojego procesu właściciela, rejestr projektów oraz ewidencję infrastruktury bez zatrzymywania ruchu przychodzącego, tworzenia kontenerów ani wstrzymywania aplikacji. Publikuje wyłącznie stabilną generację bez niedokończonych mutacji wykonania ani operacji cyklu życia. Aktywne sesje SSH, transfery, potoki i budowania uniemożliwiają certyfikację. Niezmienione migawki nie są zapisywane ponownie. Pole `execution.recovery` raportuje `pending`, `ready` lub `unavailable` wraz z przyczyną; oczekująca operacja nie jest awarią zdrowia aplikacji.

Uruchom `omnitron backend recover` bez punktu kontrolnego, aby odtworzyć backend po awarii z jego bieżącego certyfikatu. Polecenie odrzuca działający kontroler, niedokończoną aktywację, niezweryfikowany lub inny wybrany artefakt, zewnętrznie zmodyfikowany rejestr projektów, zmienione uprawnienie procesu właściciela/kontrolera oraz każdą różnicę w zapisanym zestawieniu aplikacji. Przejęcie infrastruktury sprawdza rzeczywiste specyfikacje kontenerów przed udostępnieniem publicznej gotowości. Odzyskiwanie uzyskuje nowe uprawnienie chronione epoką i wykorzystuje tę samą zweryfikowaną ścieżkę zastąpienia co planowana aktualizacja; nigdy nie powtarza uruchamiania aplikacji ani migracji.

Awaria w trakcie mutacji może pozostawić odzyskiwanie bez certyfikatu. Zmieniony stan procesów, w tym restart aplikacji po wystawieniu certyfikatu, również wymaga uzgodnienia zamiast automatycznego przejęcia. Użyj zgłoszonej przyczyny i prywatnego dziennika do przeprowadzenia diagnostyki; nie zatrzymuj działającego procesu właściciela, aby wymusić przejście kontroli. Jeśli samo odzyskiwanie zostanie przerwane po przygotowaniu uprawnienia, instalacja środowiska uruchomieniowego zapisuje jawny punkt kontrolny przekazania dla polecenia `omnitron backend recover /absolute/private/handoff-ID.json`.

Dodatkowe ukierunkowane mechanizmy odzyskiwania i aktualizacji:

- **Powrót certyfikowanego kandydata (rollback):** jeśli kandydujący backend opublikował już własny certyfikat odzyskiwania, zanim końcowa kontrola stanu procesów się nie powiodła, wyświetl podgląd i wykonaj powrót za pomocą poleceń `omnitron backend recover <checkpoint> --certified-candidate --check` oraz `--review <sha256>`.
- **Odtworzenie na zimno z bieżącego stanu:** po zakończeniu działania przejrzanego procesu zapisującego w stanie wstrzymania `unconfirmed` sprawdź `omnitron backend installation --recovery` (`userServiceBinding`), a następnie przejrzyj odtworzenie za pomocą `omnitron backend recover --current-state --check` oraz `--review <digest>`.
- **Punkt kontrolny procesu guardian i wstępnie zweryfikowana aktualizacja:** przygotuj zastąpienie procesu guardian z istniejącego punktu kontrolnego odzyskiwania poleceniem `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>` albo wykonaj aktualizację powiązaną z zapisanym plikiem weryfikacji przy użyciu `omnitron backend upgrade <dist> --from-check <file>`.
- **Raportowanie postępu, ponowna walidacja i zautomatyzowana synchronizacja lokalna:** ustaw `OMNITRON_UPDATE_PROGRESS=1`, aby strumieniować rozdzielane znakiem nowej linii zdarzenia postępu na stderr podczas `omnitron --json runtime update`. Dla niezmienionego zakresu lokalnego środowiska deweloperskiego użyj `pnpm exec xec update local-auto --status` oraz `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (czeka do 60 s z każdej strony na przejściowe certyfikaty odzyskiwania w stanie `pending` z kodem `code: 'execution-busy'` podczas zatrzymywania i uruchamiania; ponownie wykorzystuje zweryfikowane zainstalowane środowisko uruchomieniowe i pasujący przygotowany plan z poprzedniego wywołania `--dry-run`; weryfikuje każde osobno zaakceptowane przekazanie `stack-reattest` (`scopedReview`) dla zmienionego czystego commitu konsumenta za pomocą `omnitron --json sdk status --project-dir <root> --stack <stack>` przed przygotowaniem i ponownie przed aktywacją; buduje kontroler przyrostowo przez Turbo, rozwiązując jednocześnie weryfikator kontrolera z jego własnego pakietu; respektuje `OMNITRON_DEV_BUILD_ENV` dla jawnie dopuszczonych zmiennych środowiskowych kompilatora; a po akceptacji przekazuje sprzątanie do odłączonego workera w tle zapisanego w `runtime/accepted-cleanup.json`, zwalniając przestarzałe referencje ról w `runtime/local-updates/` wyłącznie w ramach nieprzerwanego łańcucha zaakceptowanych przekazań procesu właściciela, raportując strukturalne przyczyny retencji w polach `policy` / `reasons` i wycofując zastąpione referencje Console po weryfikacji), `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>` (`stack revalidate --checkout-restart`) podczas łączenia ze starszym lokalnym backendem sprzed obsługi odzyskiwania restartu bramki z katalogu projektu, albo `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` na potrzeby aktualizacji hostów (w tym rezydujących przekazań w zakresie menedżera użytkownika Linux `kind: 'user'` przygotowanych przez `xec host-operator --user-pair`, gdzie `verifyManagedBoot` ponownie dowodzi poprawności potwierdzeń instalacji, plików wykonywalnych, infrastruktury i drzew wydań między restartami procesu rezydującego; po potwierdzonych zimnych aktualizacjach w zakresie systemowym lub użytkownika w systemie Linux kontroler automatycznie zleca osobną dzierżawę retencyjną, aby wycofać zastąpione środowiska uruchomieniowe po zweryfikowaniu wszystkich czterech lokalnych magazynów SQLite i zaewidencjonowaniu zdarzenia `node.runtime.retention`).
- **Zgodność powrotu (rollback) dla Studio i Flows:** przed cofnięciem kontrolera do starszego zapieczętowanego wydania sprawdź `shared/controller-journal-formats.json` (`studioProviders: 1`) oraz zakończ lub odseparuj aktywne tury zespołu Studio, równoczesne sesje adapterów i transfery przepływów między węzłami; starszy kontroler sprzed danego formatu dziennika nie może bezpiecznie ponownie otworzyć nowszych rekordów pokojów ani transferów przepływów.

Sam dziennik nie instaluje systemowego nadzorcy (supervisor) ani nie gwarantuje odzyskiwania po awarii procesu właściciela lub hosta. Tryb niezarządzany nadal wymaga od operatora lub zewnętrznego kontrolera wywołania odzyskiwania po udowodnieniu, że backend nie działa.

## Niezależny nadzór systemu operacyjnego {#independent-os-supervision}

Przy włączonej opcji `executionHost.enabled` polecenie `omnitron service install --prepare` zapisuje plan do przeglądu w katalogu `runtime/supervision-plan` bez zatrzymywania procesów i bez ładowania usług systemu operacyjnego. Plan zawiera prywatną konfigurację środowiska wykonawczego oraz obie definicje usług. Jeśli backend działa, przygotowanie wymaga jego aktualnego certyfikatu odzyskiwania i pobiera środowisko z tego procesu. Czeka do 15 sekund na oczekujący certyfikat, zwalniając dzierżawę instalacji między próbami, aby proces publikujący mógł kontynuować pracę. Każda próba powtarza kontrole dopuszczenia; certyfikat musi odpowiadać zarówno bieżącemu PID backendu, jak i wybranemu środowisku wykonawczemu. Po upływie czasu oczekiwania zgłaszana jest konkretna odmowa i nie powstaje żaden częściowy plan. Oczekiwanie nigdy nie zatrzymuje procesów ani nie omija walidacji odzyskiwania. Podczas wstrzymania instalacja zachowuje przygotowane środowisko, zamiast zastępować je wartościami z powłoki instalacyjnej. Aktywny, niezarządzany właściciel nie może zmienić przynależności do usług systemu operacyjnego w miejscu: przed uruchomieniem `omnitron service install` należy wykonać kontrolowane wstępne zatrzymanie. Instalacja odmawia działania wobec uruchomionego backendu lub właściciela, zamiast zatrzymywać je niejawnie.

Domyślny plan przypina obie role do wybranego środowiska wykonawczego. Aby przygotować innego zainstalowanego właściciela, użyj `omnitron service install --prepare --owner-runtime <sha256>`. Zwykły weryfikator artefaktów sprawdza jego zapieczętowane bajty, zgodność natywną oraz możliwości wykonawcze względem wybranego backendu. Plan zapisuje oba skróty i generuje każdą rolę z jej własnego pliku wykonywalnego; instalacja wymaga tych samych skrótów właściciela i wybranego backendu oraz tego samego zakresu usługi. Pozwala to użyć jawnie zakwalifikowanej kombinacji odzyskiwania bez edycji wygenerowanych plików usług. Nie gwarantuje to zgodności aplikacji ani schematów danych: należy je zakwalifikować osobno, uwzględniając ewentualne ograniczenia monitorowania zmian w źródłach.

Gdy instancja zostanie zatrzymana, powtórz `omnitron service install --prepare`, aby przejrzeć innego zainstalowanego właściciela lub nowo wybrany backend. Przygotowanie weryfikuje strukturę zapisanego planu, instancję, katalog wykonawczy, zakres usługi oraz natywne tożsamości ról. Kopiuje dokładnie zapisane prywatne środowisko wraz z jego sekretami, nawet gdy powłoka przygotowująca nie ma odpowiednich zmiennych. Nieprawidłowy zapisany rekord zostaje odrzucony; przygotowanie nie zastępuje go domyślnymi wartościami z powłoki. Przejrzyj nowy plan przed instalacją. Instalacja nadal odrzuca zmieniony wybór właściciela lub backendu, dopóki jawne przygotowanie nie zapisze tych powiązań.

Przygotowanie i instalacja współdzielą blokadę operacji środowiska wykonawczego. Instalacja wymaga również, aby zadania launchd były wyładowane albo jednostki systemd były nieaktywne bez żadnego zadania w kolejce, oraz ponownie sprawdza dowody dotyczące procesów przed zapisaniem aktywnych plików. Nieznany wynik zapytania do systemu operacyjnego powoduje odmowę instalacji. Przed planowanym oknem właściciela najpierw wymagaj gotowego certyfikatu odzyskiwania, gotowego strażnika bez oczekującej operacji oraz ustalonego wyboru środowiska wykonawczego; certyfikat może osiągnąć gotowość jeszcze przed zakończeniem przekazania.

Na czas okna serwisowego właściciela przejrzyj i zatrzymaj każdy stos aplikacji poleceniem `stack stop <project> <stack> --keep-infrastructure --dry-run`, a następnie wykonaj ten sam tryb z jego skrótem przeglądu. Zachowuje to bazy danych, pamięci podręczne, pozostałe kontenery stosu, własność oraz wybrane wydania, jednocześnie trwale wyłączając wznawianie aplikacji i blokując uruchamianie obserwatora oraz procedur odzyskiwania. Przed wyłączeniem natywnych usług właściciela potwierdź zakończenie procesów oraz każde potwierdzenie dla poszczególnych węzłów. Nie zastępuj tej operacji pełnym zatrzymaniem stosu, gdy plan wymaga utrzymania dostępności infrastruktury. Same zachowane kontenery nie dowodzą bezpieczeństwa odzyskiwania aplikacji ani schematów danych; zakwalifikuj osobno dokładne wydania i odzyskiwanie domenowe. Po zweryfikowaniu nowego właściciela jawnie uruchom przejrzane wydania i sprawdź ich kondycję. Restart backendu lub właściciela nie może po cichu cofać zatrzymania serwisowego.

Właściciel działa w usłudze `dev.omnitron.owner` w systemie macOS lub `omnitron-owner.service` w systemie Linux. Istniejąca usługa demona uruchamia strażnika (guardian), do którego należą wszystkie generacje backendu. Wykorzystuje on te same funkcje podmiany i certyfikowanego odzyskiwania co CLI. Aktualizacje i odzyskiwanie z poziomu CLI delegują wykonanie przez jego prywatne gniazdo Unix, dzięki czemu następca uruchomiony z powłoki nie może wymknąć się spod nadzoru systemu operacyjnego. Prywatna tożsamość sterująca wybranego backendu wyznacza katalog domowy instancji przed wyszukaniem nadzorcy; niestandardowe publiczne gniazdo nigdy nie jest przekierowywane do domyślnej instancji powłoki wywołującej. Odzyskiwanie pobiera instancję ze zweryfikowanego punktu kontrolnego lub certyfikowanego dziennika i sprawdza jej katalog wykonawczy. Strażnik odmawia aktualizacji lub odzyskiwania innej instancji. Żaden publiczny punkt końcowy HTTP nie udostępnia tego gniazda.

Okresowa kontrola kondycji wykonywana przez strażnika nie stanowi operacji operatora. Jedno polecenie może zarezerwować dopuszczenie na czas zakończenia tej kontroli tylko do odczytu, maksymalnie na dziesięć sekund. Drugie polecenie, aktywne odzyskiwanie lub zamykanie zostają odrzucone. Dopuszczenie powtarza kontrole izolacji przed rozpoczęciem pracy. Polecenie, które przekroczyło limit czasu, nigdy nie zostanie wykonane później, a pole `operationPending` uwzględnia również zarezerwowane polecenie. Poprawka znajduje się w strażniku: podmiana samego backendu nie zaktualizuje zachowania starszego strażnika w zakresie dopuszczania operacji.

Przed zaakceptowaniem zarządzanego właściciela backend weryfikuje natywne główne identyfikatory PID w launchd/systemd, swojego rodzica będącego strażnikiem oraz — w systemie Linux — oddzielne grupy cgroup właściciela i backendu. Same flagi konfiguracji lub środowiska nie mogą ustanowić izolacji. Punkty wejścia usług weryfikują swój przypięty artefakt przed zaimportowaniem środowiska wykonawczego. Kandydaci backendu pozostają w grupie procesów strażnika; właściciel oraz procesy aplikacji pozostają w swojej osobnej usłudze.

Jeśli backend przestanie działać, strażnik przywraca go wyłącznie z certyfikowanego punktu kontrolnego lub z zarejestrowanej przerwanej aktywacji. Jeśli przestanie działać strażnik, system operacyjny uruchamia go ponownie i obowiązują te same kontrole własności. Ponowne próby odzyskiwania stosują ograniczone wydłużanie przerw (backoff) i zachowują przyczynę, gdy stanu nie można udowodnić. Polecenie `omnitron service status` odczytuje diagnostykę strażnika nawet wtedy, gdy backend jest niedostępny; prywatne pliki `execution/supervisor.log`, `supervisor-state.json` oraz `backend-startup.log` dostarczają źródłowych dowodów. Działający, niezweryfikowany backend nigdy nie jest automatycznie duplikowany ani zabijany.

Usługa właściciela celowo nie uruchamia się ponownie po awarii w trakcie tego samego rozruchu hosta. Niektóre klasyczne aplikacje korzystają z osobnych grup procesów, więc nowy właściciel nie może założyć, że wszystkie procesy jego poprzednika zakończyły działanie. Trwałe potwierdzenie rozróżnia czyste zatrzymanie, nowy rozruch hosta oraz niepewną własność. Przed odzyskaniem właściciela należy uzgodnić pozostałe procesy; sama zmiana potwierdzenia nie stanowi uzgodnienia. Zwykłe `omnitron down` zatrzymuje obie usługi wraz z aplikacjami, a `omnitron up` uruchamia je ponownie. Restarty samego backendu przez system operacyjny zachowują aplikacje, gdy dostępny jest certyfikowany punkt kontrolny.

W przypadku zakresu systemowego wykonaj przygotowanie jako właściciel instancji (niebędący użytkownikiem root) za pomocą `omnitron service install --scope system --prepare`, a następnie zleć administratorowi zainstalowanie przejrzanych plików jednostek w zgłoszonych ścieżkach. Jednostki systemowe jawnie wskazują to konto. Nie przygotowuj środowiska wykonawczego aplikacji jako root ani nie kopiuj sekretów do dyrektyw środowiskowych jednostek. Prywatny rekord nadzoru przechowuje wymagane wartości środowiska wykonawczego; definicje jednostek zawierają wyłącznie ścieżkę instancji.

### Migracja istniejącego węzła Linux {#migrating-an-existing-linux-node}

Sprzężony demon jest właścicielem swoich procesów aplikacji. Pierwsze przejście na niezależne usługi systemowe wymaga kontrolowanego restartu aplikacji. Kolejne podmiany **backendu** zachowują właściciela, identyfikatory PID aplikacji oraz powiązania zależności środowiska wykonawczego. Podmiana samego właściciela nadal wymaga okna serwisowego.

Przygotuj zapieczętowaną kopię, korzystając z pliku wykonywalnego Node oraz zainstalowanych zależności danego węzła. Przed zatrzymaniem czegokolwiek zweryfikuj czytniki rozruchowe aplikacji, kondycję operacyjną, uprawnienia prywatnego gniazda, natywną tożsamość nadzorcy oraz zapisane środowisko. Zachowaj starą konfigurację, definicje jednostek, rejestracje projektów oraz kopie zapasowe SQLite wykonane w trybie online; obok działającej instalacji przygotuj nowe jednostki właściciela i backendu oraz konkretną procedurę wycofania.

Podmiana właściciela wymaga również sprawdzenia odzyskiwania aplikacji na zimno w obu kierunkach. Uruchom zwykłe dopuszczenie wydania względem rzeczywistych rejestracji projektów, danych wejściowych konfiguracji oraz wybranych archiwów — zarówno dla kandydata, jak i wersji wycofania. Zachowany uchwyt uruchomieniowy działającej aplikacji nie dowodzi, że nowy właściciel zdoła załadować jej wydanie po zmianie tych danych wejściowych. Same pomyślne testy przekazania backendu nie kwalifikują takiego odzyskiwania. Usuń rozbieżności deklaracji przed rozpoczęciem okna; nie omijaj weryfikacji skrótów podczas odzyskiwania.

Procesy potomne i pule rozruchowe używają zadeklarowanego przez aplikację katalogu `cwd`, a w przypadku jego braku — katalogu projektu. Trwałe pliki powinny znajdować się tam lub w jawnie skonfigurowanym katalogu danych, nigdy w zapieczętowanym środowisku wykonawczym właściciela. Zweryfikuj tę granicę z użyciem rzeczywistych procesów potomnych; niezmieniony skrót pakietu nie usprawiedliwia nieoczekiwanych zapisów w drzewie zainstalowanego środowiska wykonawczego.

Zachowaj istniejące konto instancji, jej katalog domowy oraz powiązania zależności aplikacji. Przeniesienie starszej instalacji należącej do użytkownika root na inne konto stanowi osobną migrację: może ono wpłynąć na pliki aplikacji, poświadczenia oraz dostęp do kontenerów. Automatyczny przepływ `service install --prepare` nadal wymaga konta niebędącego kontem root dla nowych instalacji systemowych. Migracja istniejącej instancji należącej do użytkownika root, przejrzana przez administratora, musi jawnie zachować tę tożsamość oraz prywatne ścieżki sterowania; nie uprawnia ona do uruchamiania drugiego demona ani współdzielenia gniazd.

Podczas zatwierdzonego okna wyłącz obserwowanie plików, zatrzymaj aplikacje w kontrolowany sposób, zweryfikuj zakończenie ich procesów, a następnie wycofaj z użycia starego demona. Włącz wykonywanie rezydentne, wybierz zapieczętowane środowisko wykonawcze i zainstaluj dwie niezależnie nadzorowane usługi. Uruchom właściciela przed backendem. Przed przejściem do kolejnego węzła potwierdź pierwotny wykaz aplikacji, kondycję operacyjną, gotowy certyfikat odzyskiwania, oddzielne natywne grupy cgroup oraz trwałe dostarczanie logów.

Planuj uruchamianie procesów i gotowość domenową osobno. Procesor strumieniowy może być już online podczas odbudowywania pełnego okna obserwacji; sprawne połączenie lub działający PID nie dowodzą, że jego wyniki są użyteczne. Ustal budżet akceptacji na podstawie rzeczywistych wymagań obciążenia dotyczących danych, opóźnienia rozruchu oraz częstotliwości próbkowania. Na przykład pięciominutowe okno wejściowe może wymagać jeszcze pełnej dodatkowej minuty na granicy przedziału. Ogólny czterominutowy limit czasu sprawdzania kondycji wymusiłby zbędne wycofanie i utworzył drugą lukę w tych danych wejściowych.

Zapisuj ostatnią oczekującą kontrolę, jej przyczynę oraz dotychczasowy czas oczekiwania. Późniejsze pomyślne połączenie zastępuje w diagnozie wcześniejszy błąd gniazda; nie zgłaszaj tego nieaktualnego błędu, gdy rzeczywistą blokadą jest kondycja domenowa. Zachowaj pierwotny wynik sprawdzenia kondycji i wstrzymuj zależne wyniki, dopóki nie zakończy się ono pomyślnie. Nigdy nie fałszuj kompletności, nie odtwarzaj pominiętej prognozy ani nie restartuj wielokrotnie sprawnego kolektora, aby usunąć ostrzeżenie o oknie danych. Uwzględnij te same wymagania gotowości w weryfikacji wycofania. Jeśli przywrócenie środowiska wykonawczego powiodło się, ale gotowość danych nadal oczekuje, zgłaszaj te stany osobno i zweryfikuj odzyskanie przed zamknięciem rekordu serwisowego.

Wycofanie przywraca własność usług, konfigurację oraz zachowane środowisko wykonawcze. Najpierw musi udowodnić, że nowy właściciel i jego procesy aplikacji zostały zatrzymane. Zachowaj nowo zapisane logi, potwierdzenia replikacji oraz dane aplikacji: nie nadpisuj ich migawką SQLite sprzed przejścia. Zachowaj środowisko wykonawcze oraz dzienniki wykonawcze nieudanego przejścia do celów diagnostycznych.

Zdalne wdrażanie aplikacji rozpoznaje ustalony, zapieczętowany zarządzany backend na podstawie wybranego środowiska wykonawczego, natywnego rodzica będącego strażnikiem oraz oddzielnych grup cgroup właściciela i backendu. Nieaktualny wybór lub niezgodny proces zostają odrzucone. Sprzężony przepływ pracy `fleet upgrade` odrzuca niezależnie nadzorowany węzeł przed zatrzymaniem lub ponownym powiązaniem jakiejkolwiek aplikacji. Dla zarejestrowanych zdalnych zarządzanych backendów używaj `fleet rollout`, a dla lokalnego nadzorcy — `backend upgrade <sealed-runtime>/packages/0/dist`. Zachowaj wiązki frameworka, do których aplikacje nadal się odwołują.

## Metadane sum kontrolnych w istniejących migracjach {#checksum-metadata-on-existing-migrations}

Dodanie deklarowanej sumy kontrolnej do istniejącej migracji proceduralnej nie
zmienia operacji, jaką wykonuje ona na schemacie. Wspólna kontrola kompatybilności
stosowana przy wyborze na zimno oraz przy wymianie backendu dopuszcza tę zmianę
wyłącznie wtedy, gdy wszystkie pliki i katalogi migracji pozostają niezmienione,
a wykonywalna składnia rejestru jest identyczna po usunięciu tych literałowych
właściwości sumy kontrolnej. Nazwy, kolejność, zaimportowane powiązania `up`/`down`
oraz odwołania do migracji SQL muszą pozostać niezmienione. Wpisy dynamiczne,
zmienione ciała, hooki, dodatkowe instrukcje oraz zastępowanie już
zadeklarowanej sumy kontrolnej są odrzucane. Inspekcja parsuje rejestry bez ich
importowania i bez wykonywania kodu migracji.

Starszy guardian nadal porównuje cały rejestr bajt po bajcie. CLI kandydata
wyjaśnia to ograniczenie, zanim rozpocznie jakiekolwiek wygaszanie. Skorzystaj z
[dotychczasowego przejścia guardiana](#updating-the-guardian), aby zainstalować
guardiana z obsługą `migrationChecksumMetadata: 1`, zachowując wybrany backend,
właściciela wykonania oraz procesy aplikacji. Następnie powtórz
`backend upgrade --check` oraz poddane przeglądowi przejście backendu. Nie wymaga
to wymiany właściciela; inne zmiany możliwości właściciela pozostają osobną
operacją serwisową.

Ta kontrola kompatybilności nie przepisuje ani nie przejmuje żadnych wierszy
historii migracji. Historyczne sumy kontrolne o wartości null pozostają nieznane,
włącznie z ich pierwotnymi czasami wykonania. Wycofanie do starszego rejestru
może usunąć deklaracje sum kontrolnych, ale nigdy nie usuwa zapisanych sum
kontrolnych z bazy danych. To starsze środowisko uruchomieniowe może nie być w
stanie zweryfikować tych deklaracji; nie wolno go raportować jako nowego dowodu
integralności. Zmieniony kod SQL lub schemat nadal wymaga osobnego planu schematu
opisanego poniżej.

## Kompatybilne rozszerzanie schematu {#compatible-schema-expansion}

Zmiany schematu i wymiana backendu to osobne operacje. Polecenie `omnitron backend schema prepare` odczytuje bazę danych działającego węzła master i zapisuje prywatny plan; polecenie `omnitron backend schema apply` stosuje lub wznawia ten plan pod tą samą blokadą doradczą Kysera co zwykłe migracje Omnitron.

Jeśli aktywny program uruchamiający pochodzi sprzed dodania tych poleceń, wywołaj zweryfikowanego kandydata bezpośrednio: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Samo zainstalowanie artefaktu nie wybiera go ani nie aktualizuje działającego programu uruchamiającego. Po pomyślnej aktywacji backendu stabilny program uruchamiający korzysta z wybranego wydania.

Przed przygotowaniem aktywuj mostek kompatybilności obsługujący protokół rozszerzania schematu w wersji 1, zachowując istniejący rejestr migracji. W przypadku niezależnych usług zaktualizuj guardiana do wydania obsługującego plany schematu. Oba kroki zachowują właściciela wykonania oraz procesy aplikacji. Starszy backend bez protokołu kompatybilności jest odrzucany.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Przygotowanie instaluje zapieczętowanego kandydata bez wybierania go ani uruchamiania jako backendu. Od wersji Omnitron 0.4.13 stosuje ono ten sam świeży przegląd własności co przekazanie backendu: znana kopia zapasowa z lokalnym właścicielem może być kontynuowana podczas inspekcji bazy danych. Ten przegląd nie anuluje kopii zapasowej ani nie poświadcza możliwości odzyskiwania. Zastosowanie schematu nadal wymaga aktualnego certyfikatu odzyskiwania w stanie bezczynności; samo przygotowanie nie autoryzuje żadnych operacji DDL. Plan identyfikuje oba pełne skróty środowisk uruchomieniowych, instancję, rzeczywistą tożsamość bazy danych i schematu PostgreSQL, niezmienione ciała migracji, uporządkowany rejestr, dokładne nowe sumy kontrolne, bieżącą historię oraz zachowanego właściciela. Nie zawiera hasła do bazy danych. Kwalifikują się wyłącznie migracje jawnie zadeklarowane jako wstecznie kompatybilne rozszerzenia w poddanej przeglądowi polityce kandydata. Sama nowa nazwa pliku nie wystarcza. Opublikowana polityka wersji 0.4.13 obejmuje wyniki potwierdzeń replikacji, historię metryk, dzierżawy klastra oraz rekordy przyjmowania do potoku z dopuszczalną wartością null. Każdy kandydat deklaruje obsługiwane rozszerzenia w pliku `schema-expansion-policy.ts`. Wycofanie środowiska uruchomieniowego zachowuje dodane kolumny i ich dane. Nie może ono uruchamiać destrukcyjnej migracji wstecznej w celu usunięcia poddanych przeglądowi żądań ani historii odzyskiwania. Przeprowadź kwalifikację zachowanego środowiska uruchomieniowego wycofania pod kątem rozszerzonego schematu oraz jego publicznej projekcji DTO.

Polecenie apply ponownie weryfikuje działającą instancję i bieżący wybór. Trwale publikuje dokładne potwierdzenie kompatybilności **przed** wykonaniem operacji DDL, a następnie ponownie sprawdza historię na zablokowanym połączeniu Kysera. Czas oczekiwania na blokadę bazy danych jest ograniczony do pięciu sekund na blokadę, a pojedynczych instrukcji do sześćdziesięciu sekund; zablokowana baza danych powoduje błąd, a nie nieograniczone oczekiwanie na schemat. Przerwanie pracy koordynatora może pozostawić zatwierdzony plan: uruchom ponownie to samo polecenie `apply`. Zatwierdzone rozszerzenia są rozpoznawane po zapisanych sumach kontrolnych i nie są wykonywane ponownie. Niepowiązane zmiany w historii, rozbieżności, brakujące definicje lub inna baza danych przerywają operację.

Dziennik demona zapisuje teraz nowe sumy kontrolne treści w dopuszczającej wartość null kolumnie sum kontrolnych Kysera. Istniejące nazwy, znaczniki czasu i nieznane starsze sumy kontrolne pozostają niezmienione; nie poświadcza to wstecznie starego kodu źródłowego. Inspekcja tylko do odczytu nigdy nie tworzy tej kolumny. Podczas konfiguracji migracji Kysera dodaje ją, utrzymując swoją dotychczasową blokadę. Wdrożony dziennik i tożsamość blokady zostają zachowane.

Środowisko uruchomieniowe kompatybilności akceptuje przyszłą historię migracji wyłącznie wtedy, gdy prywatne potwierdzenie zgadza się z jego własnym niezmiennym artefaktem, pierwotnymi ciałami migracji, tożsamością bazy danych oraz każdą zaobserwowaną przyszłą sumą kontrolną. Obsługuje to również restart na zimno po zatwierdzeniu migracji, jeśli koordynator zakończy działanie przed oznaczeniem planu jako ukończonego. Nieznane przyszłe wiersze lub wiersze bez sumy kontrolnej są odrzucane. Środowisko uruchomieniowe kompatybilności nie może wycofywać migracji, których nie jest właścicielem.

W kompilacjach zawierających `d52ccdde` alert **Linux storage degraded** dodaje
migrację PostgreSQL `018_host_storage_alert` na węźle master oraz migrację
`002_host_storage_alert` na węzłach SQLite. Przed rozszerzeniem uruchom
kompatybilny backend, który potrafi odróżniać alerty generowane lokalnie od
zdarzeń otrzymanych z uwierzytelnionego węzła. Omnitron weryfikuje zachowany
komponent zapisujący oraz dokładne ciało migracji. Wcześniejsze zdarzenie,
którego pochodzenia nie można ustalić, pozostaje w historii jako
niezweryfikowane. Węzeł master wiąże nowy schemat z oboma zapieczętowanymi
środowiskami uruchomieniowymi w swoim lokalnym potwierdzeniu. Węzeł SQLite
stosuje swoją migrację podczas uruchamiania i może powrócić do tego
kompatybilnego backendu z nienaruszoną historią lokalną.
[Diagnostyka pamięci masowej hosta](./diagnostics.md#host-storage-health)

Aby powrócić do zachowanego mostka, użyj polecenia `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Schemat pozostaje rozszerzony. Zarówno aktualizacja, jak i wycofanie ponownie walidują zastosowany plan i bazę danych; `--schema-plan` nie jest ogólnym obejściem kontroli kompatybilności. Zachowaj jego plan, potwierdzenie, indeks potwierdzeń oraz oba zapieczętowane wydania tak długo, jak możliwość wycofania pozostaje wymagana.

Od wersji Omnitron 0.4.13 zatrzymana zarządzana instancja może wybrać zainstalowane środowisko uruchomieniowe na podstawie tego samego dowodu zastosowania:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Baza danych jest sprawdzana przez prywatne zarządzane środowisko. Oryginalny plik binarny wycofania pozostaje przypięty; poprawiony kandydat musi zachować pełne drzewo migracji węzła master i węzłów z wersji docelowej. Opublikowane zatwierdzenie, tożsamość bazy danych, kolejność rejestru, sumy kontrolne oraz historia są ponownie walidowane. Inspekcja wykorzystuje sesje PostgreSQL tylko do odczytu. Nie oznacza to wykonania operacji DDL ani udzielenia nowego zatwierdzenia. Nadal obowiązują standardowy wymóg zatrzymanej usługi oraz przegląd infrastruktury. Inne utrwalone formaty, takie jak poddana przeglądowi nieznana kopia zapasowa, mogą niezależnie zablokować starszy backend, nawet jeśli jego schemat SQL jest kompatybilny.

Po wycofaniu na poziomie aplikacji addytywnie rozszerzony schemat może już być
zatwierdzony. Dla poprawionego kandydata o **identycznych definicjach migracji**
przygotuj nowe powiązanie na podstawie zachowanego, zastosowanego planu:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Przygotowanie weryfikuje oryginalne zapieczętowane środowiska uruchomieniowe,
tożsamość bazy danych, kolejność rejestru, ciała migracji, sumy kontrolne oraz
pełną historię wykonania. Zachowuje pierwotny stan bazowy; starsze nieznane
sumy kontrolne pozostają nieznane. Zastosowanie nowego powiązania przejmuje tę
samą blokadę migracji i nie wykonuje żadnych operacji DDL, gdy poddane przeglądowi
rozszerzenie jest już ukończone. Nieukończony plan trzeba najpierw wznowić; nowa
migracja, zmieniona historia lub obce środowisko uruchomieniowe wycofania są
odrzucane. Oryginalny plan i potwierdzenie pozostają dostępne na potrzeby audytu
i wycofania.

Ten przepływ pracy obejmuje obecnie rozszerzenia bazy PostgreSQL na węźle master.
Lokalne przejścia SQLite na węzłach, destrukcyjne zmiany schematu, zmiany
kolejności oraz edycje wdrożonych ciał migracji wymagają osobnego wdrożenia.
Żaden publiczny punkt końcowy Console nie może wykonywać planów schematu ani
lokalnych artefaktów.

## Aktualizacja guardiana {#updating-the-guardian}

`omnitron backend guardian` administruje guardianem niezależnie od wyboru backendu i właściciela wykonania. W przypadku obsługiwanych usług użytkownika oraz kwalifikowanych usług systemowych Linux należących do użytkownika root polecenie `omnitron backend guardian prepare` zapisuje plan, a `omnitron backend guardian apply` stosuje go lub wznawia:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Przekaż do `guardian prepare` katalog główny zapieczętowanego środowiska uruchomieniowego, a nie jego podkatalog `packages/0/dist`. Ten skompilowany katalog stanowi dane wejściowe dla `backend upgrade`; instalator guardiana rozwiązuje ścieżki własnych plików z manifestu środowiska uruchomieniowego. Zatwierdzone po przeglądzie wycofanie (rollback) używa zapisanego artefaktu każdej roli, gdy wydania te się różnią.

Użyj administracyjnego środowiska uruchomieniowego udostępniającego flagę `--check`. Odczytuje ono przygotowany plan i ponownie sprawdza wybrany backend, właściciela, inwentarz, oczekujące operacje, natywną jednostkę oraz granicę zatrzymania w systemie Linux bez rozpoczynania przejścia. Przed zatwierdzeniem sprawdź wartości `phase: prepared` oraz `checked: true`. Ukończony plan zwraca swoje wcześniejsze potwierdzenie z wartością `checked: false`, co nie stanowi świeżej kontroli gotowości. Polecenie apply wykonuje te sprawdzenia ponownie pod dzierżawą instalacji.

Po przejrzeniu bieżących dowodów zastosuj ten sam plan osobno.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Jeśli zainstalowany program uruchamiający pochodzi sprzed tych poleceń, wywołaj bezpośrednio plik wykonywalny `node` kandydata oraz `packages/0/dist/cli/omnitron.js`. Przygotowanie weryfikuje i instaluje zapieczętowane administracyjne środowisko uruchomieniowe, zapisuje załadowany plik jednostki oraz bieżące tożsamości właściciela i aplikacji, a także utrwala prywatny plan. Nie zatrzymuje ono usług. Zapis ten zawiera oryginalną konfigurację nadzoru i jednostkę na potrzeby odzyskiwania; nie publikuj jego zawartości.

Obsługujący backend udostępnia ścieżkę swojego publicznego gniazda poprzez uwierzytelnioną prywatną usługę kontrolną. Odczyt tej konfiguracji nie wymaga certyfikatu odzyskiwania. Przy ustawieniu `backupHandoffProtocol: 1` plan zapisuje również dokładne próby utworzenia kopii zapasowej mające lokalnego właściciela, które przejście może anulować. Przygotowanie oraz flaga `--check` jedynie sprawdzają te operacje. Odtworzenia, nieznane wyniki oraz operacje bez potwierdzonej lokalnej własności pozostają czynnikami blokującymi.

Polecenie apply przekazuje zweryfikowane odniesienia do zwykłego przekazania backendu. Przed rozpoczęciem przygotowania, a następnie ponownie względem zamrożonego punktu kontrolnego przed wycofaniem starego guardiana, przejście ponownie waliduje wybrany artefakt backendu oraz kontrakt przejęcia. Próba, która już się zakończyła, jest obserwowana bez ponawiania; nowa lub zmieniona aktywna próba wymaga nowego planu. Po wygaszeniu zatwierdzonych kopii zapasowych backend uzyskuje ścisły punkt kontrolny i zapisuje intencję aktywacji. Dopiero wtedy Omnitron zatrzymuje natywne zadanie systemowe guardiana, zastępuje jego jednostkę i prywatną konfigurację oraz uruchamia nowego guardiana. Istniejące wydanie backendu zostaje przywrócone z nową epoką kontrolera. Procesy właściciela i aplikacji pozostają w swoim osobnym zadaniu. Żądania z CLI i Console są wstrzymywane na czas przywracania kontroli nad backendem.

Jeśli odpowiedź z etapu przygotowania zostanie utracona, plan pozostaje w stanie `preparing` z utrwalonym polem `prepareBinding` (SHA-256) przypinającym identyfikator planu, skrót środowiska uruchomieniowego, PID, rewizję wyboru, uprawnienie kontrolera oraz skróty konfiguracji (czyszczonym przy przerwaniu). Kontynuacja tego samego planu musi zaobserwować jego oryginalny bilet kontrolera i zgodne powiązanie; nigdy nie powtarza niepotwierdzonego przygotowania ani nie wnioskuje o powodzeniu z braku odpowiedzi.

Pula może poddać proces roboczy (worker) recyklingowi, gdy plan czeka na przegląd. Jeśli sprawdzenie tylko do odczytu odrzuci zmieniony inwentarz przed wycofaniem, przygotuj nowy plan i przejrzyj jego nowy PID oraz dowody dotyczące inwentarza. Zachowaj stare potwierdzenie. Zmiana po rozpoczęciu przejścia wymaga sprawdzenia pierwotnej fazy i punktu kontrolnego.

Plan można wznawiać: po przerwaniu pracy koordynatora uruchom to samo polecenie `apply`. Odrzuca ono zmienione jednostki, innego właściciela, zmieniony inwentarz aplikacji lub kolidującą aktywację. Ukończony plan zwraca pierwotne potwierdzenie bez uruchamiania kolejnego procesu; aby sprawdzić bieżący stan, użyj `omnitron backend status`. Aby powrócić do poprzedniego guardiana, przygotuj nowy plan dla jego zachowanego zapieczętowanego środowiska uruchomieniowego. Nie jest wykonywana żadna migracja bazy danych, a kontrole zgodności kandydata backendu pozostają w mocy.

Wymiana guardiana obsługuje usługi użytkownika launchd/systemd oraz usługi systemowe Linux należące do użytkownika root z załadowaną, niezależnie zatrzymywalną jednostką. W zakresie systemowym przygotowanie sprawdza zainstalowaną jednostkę, jej plik wykonywalny, propagację zatrzymania, hooki oraz pliki drop-in. Polecenie apply ponownie sprawdza te właściwości i zachowuje konto, środowisko oraz katalog roboczy jednostki. Dla instalacji sprzed wprowadzenia przekazania floty z mechanizmem fencing przygotuj i przejrzyj osobny plan guardiana. Aktualizacja środowiska uruchomieniowego właściciela wykonania nadal wymaga okna serwisowego aplikacji.

W systemie Linux cała grupa cgroup guardiana musi zawierać wyłącznie zapisanego guardiana i backend, bez niepustych grup potomnych. Odmowa zgłasza grupę względną oraz oczekiwane i zaobserwowane PID-y oddzielnie od zamrożonego lub niejednoznacznego stanu grupy. Kontrola kondycji może na krótko uruchomić inny proces w grupie głównej. Podczas przygotowania oraz podczas sprawdzenia granicy zatrzymania po wygaszeniu w `applySupervisorTransition` Omnitron może odczekać do 1,5 sekundy między pełnymi inspekcjami, gdy oba oryginalne procesy są obecne (`observeServiceFence` z wywołaniem zwrotnym `revalidate`). Przed zatrzymaniem jednostki guardiana sprawdza on te same czasy życia procesów oraz po zakończeniu tymczasowego procesu potomnego ponownie waliduje inwentarz właściciela, zapis rozruchu, plan przejścia, wybór i aktywację (nigdy nie powtarzając przygotowania, aktywacji ani wycofania). Jeśli odmowa się utrzymuje, sprawdź zgłoszone PID-y. Brakujący proces, niepusta grupa potomna lub niejednoznaczny stan grupy powodują niepowodzenie inspekcji. Przegląd i polecenie apply sprawdzają bieżący zakres natychmiast, w tym również podczas sprawdzenia przed zatrzymaniem jednostki.

Jądro definiuje `cgroup.procs` jako nieuporządkowany zbiór procesów i może powtórzyć PID podczas odczytu. Czytnik normalizuje kolejność oraz powtórzone wpisy, zachowując ścisłe odrzucanie dodatkowych lub brakujących procesów. Czasy życia procesów, tożsamości plików wykonywalnych oraz przynależność do grupy cgroup są niezależnie sprawdzane dwukrotnie; normalizacja nie zwalnia z tych kontroli. Zobacz [interfejs Linux cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Monitor punktu kontrolnego odzyskiwania ponawia próbę dla zajętej migawki raz po 250 ms. Pozwala to uniknąć wielokrotnego próbkowania krótkiego opróżniania metryk w tej samej fazie wspólnego pięciosekundowego okresu. Zajęty właściciel nigdy nie otrzymuje certyfikacji: generacja kontrolera, operacje w toku oraz rewizja własności muszą nadal być zgodne. Utrzymujący się stan zajętości pozostaje oznaczony jako `pending`, a zatrzymanie monitora anuluje zaplanowaną ponowną próbę.

## Granice zamykania właściciela {#owner-shutdown-boundaries}

Aktualizacja właściciela jest operacją serwisową odrębną od przekazania backendu. Wygaś aplikacje za pośrednictwem prywatnej usługi kontrolnej właściciela, zweryfikuj, że ich PID-y zakończyły działanie, zażądaj łagodnego zamknięcia właściciela i poczekaj na jego trwałe czyste potwierdzenie przed wyładowaniem lub wymianą natywnej usługi. Przekroczenie limitu czasu oznacza nieudane przejście; nie uruchamiaj drugiego właściciela ani nie przechodź do kolejnego hosta.

Nowe jednostki systemd właściciela używają `SendSIGKILL=no`, zachowując swoją grupę cgroup oraz `Restart=no`. Przekroczenie limitu czasu zatrzymania pozostawia nierozwiązane procesy do jawnego odzyskiwania; nie upoważnia ono do wymuszonego zabicia procesu. Istniejące zainstalowane jednostki zachowują swoje stare ustawienia do czasu zatwierdzonej po przeglądzie aktualizacji jednostki. Usługa launchd zachowuje swój skończony limit czasu systemu operacyjnego: zakończ prywatne łagodne zamknięcie przed wyładowaniem jej zadania zamiast ustawiać nieskończony systemowy limit czasu zamykania.

Właściciel zapisuje w logach etapy zamykania (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Błędy zatrzymywania aplikacji nie pomijają końcowej próby zakończenia menedżera procesów. Dowolny nieudany krok zatrzymywania aplikacji, wygaszania menedżera, zakończenia lub utrwalania uniemożliwia wydanie czystego potwierdzenia; kolejne wywołania zamknięcia zachowują ten nieudany wynik. Natywne czasy życia PID-ów oraz puste grupy procesów muszą być nadal weryfikowane niezależnie. Publiczna metoda `stopAll` aplikacji pozostawia menedżer gotowy do użycia; wyłącznie właściciel/cykl życia wykonuje jego końcowe zamknięcie. Zachowaj nieczyste potwierdzenie oraz natywny dziennik. Odzyskiwanie wymaga dowodu dotyczącego zapisanego czasu życia właściciela, zatrzymanego inwentarza aplikacji oraz pustych systemowych grup procesów; sama zmiana potwierdzenia nigdy nie stanowi dowodu. Zachowaj te dowody oraz oryginalne potwierdzenie podczas zapisywania jawnego uzgodnienia.

Jawne uzgodnienie po awarii obsługuje launchd w systemie macOS oraz usługi systemowe systemd w systemie Linux. CLI pieczętuje natywną obserwację przed osobno zatwierdzonym wygaszeniem, a następnie weryfikuje ją ponownie przed wydaniem jednorazowego potwierdzenia przyjęcia. Przygotowanie wymaga udowodnienia, że wszystkie zapisane poprzednie tożsamości właściciela już nie istnieją oraz że nie działa żadne żywe gniazdo właściciela. Działający nadal backend/guardian i jego gniazdo pozostają w zapieczętowanym inwentarzu; nie uniemożliwiają one przygotowania planu nadającego się do przeglądu. Muszą zostać zatrzymane — wraz ze wszystkimi zapisanymi procesami aplikacji i gniazdami — przed wydaniem potwierdzenia przyjęcia. Przygotowanie nigdy nie autoryzuje wygaszenia ani nie uruchamia nowego właściciela. Zastępujący właściciel sprawdza te same dowody pod blokadą jądra z dziedziczonym deskryptorem (`lockf` w systemie macOS, `flock` w systemie Linux). Zakończenie procesu pomocniczego pozostawia blokadę utrzymywaną przez Node; śmierć procesu zwalnia ją bez usuwania nieaktualnego pliku blokady. Oryginalne nieczyste potwierdzenie pozostaje nienaruszone, a trwały zapis wykorzystania zapobiega ponowieniu w przypadku przerwanej publikacji potwierdzenia przyjęcia.

Dowody dla systemu macOS wiążą domenę launchd oraz UUID sesji rozruchowej, tożsamości czasu uruchomienia PID-ów, zaobserwowane procesy potomne, zachowane grupy procesów oraz gniazda uniksowe w katalogu wykonania. Obejmują one także procesy robocze spoza Node. Bariery hosta i czasu życia procesu współdzielą stabilną wartość `kern.bootsessionuuid`; zmiana starszego tekstu `kern.boottime` nigdy nie stanowi dowodu ponownego uruchomienia. Nieczyste starsze potwierdzenie jest zachowywane i może zostać powiązane z bieżącym UUID wyłącznie poprzez jawne zapieczętowane uzgodnienie. Czyste starsze potwierdzenia zamknięcia pozostają ważne podczas zwykłego uruchamiania; składanie logów zachowuje nieporównywalne działające starsze procesy zapisujące. Czasy uruchomienia procesów są zbierane w UTC za pośrednictwem jednego wspólnego kontraktu tożsamości na potrzeby odzyskiwania logów, natywnych dowodów właściciela i koordynacji wdrożenia (rollout). Starsza tożsamość oparta na czasie lokalnym pozostaje niejednoznaczna, dopóki jej PID działa; zmiana strefy czasowej obserwatora nie może udowodnić zakończenia procesu ani zwolnić bariery aktualizacji. Nowe plany odzyskiwania dla macOS używają protokołu 2, dzięki czemu wcześniejsze narzędzia do odzyskiwania odrzucają je zamiast błędnie interpretować tożsamość UTC. Dla takiego planu użyj aktualnego narzędzia do odzyskiwania i właściciela; starszy właściciel wymaga osobno przejrzanej, zgodnej procedury odzyskiwania. Dzienniki wdrożenia zachowują puste (null) starsze pole czasu uruchomienia obok kanonicznego czasu życia, aby starsze backendy ostrożnościowo zachowywały działający proces zapisujący podczas wycofywania (rollback). W przeciwieństwie do grup cgroup w systemie Linux grupy procesów nie potrafią ujawnić niezapisanego procesu, który odłączył się i został przepięty do innego rodzica przed obserwacją. Dostarcz pełną zapisaną grupę procesów i niezależnie skontroluj wygaszenie; niekompletne obserwacje natywne prowadzą do odmowy odzyskiwania. Odzyskiwanie nigdy nie wysyła sygnałów do procesów ani nie przejmuje ich uchwytów. Zobacz [procedurę odzyskiwania w CLI](./cli.md#recover-after-an-execution-owner-crash).

## Zmiana routingu logów właściciela {#changing-owner-log-routing}

Jednostka launchd wygenerowana przez bieżącą wersję Omnitron zachowuje strukturalne wyjście stdout wraz z stderr; systemd korzysta z natywnego dziennika. Zobacz [dzienniki właściciela i nadzorcy](./observability.md#owner-and-supervisor-journals), aby sprawdzić ścieżki i granice retencji. Wcześniej wygenerowane jednostki launchd mogą nadal zawierać wpis `StandardOutPath=/dev/null`.

W przypadku poprawki dotyczącej wyłącznie logowania zachowaj dokładnie to samo środowisko uruchomieniowe właściciela, plik wykonywalny Node, argumenty, środowisko oraz politykę restartu. Wykonaj kopię zapasową zainstalowanej jednostki i zmień wyłącznie miejsce docelowe dla stdout. Przygotuj wycofanie przed wyładowaniem zadania: sama zmiana pliku plist na dysku nie naprawia wyjścia stdout działającego właściciela. Zatrzymaj backend i właściciela w sposób łagodny, zweryfikuj czyste potwierdzenie zamknięcia właściciela, przeładuj poprawione zadanie, a następnie przywróć backend i dokładnie ten sam inwentarz aplikacji. Potwierdź, że nowe rekordy JSON oraz stderr docierają do miejsca docelowego. Jeśli uruchomienie lub kondycja aplikacji zakończą się niepowodzeniem, zatrzymaj łagodnie kandydujące zadania i przeładuj zapisaną jednostkę z tym samym przypiętym środowiskiem uruchomieniowym. Zachowaj bazy danych oraz dane eksperymentów; nie odtwarzaj nieaktualnej migawki bazy danych kosztem nowych zapisów. Niepewne zamknięcie właściciela wymaga uzgodnienia, a nie automatycznego uruchamiania drugiego właściciela.

## Długo działające klienty RPC {#long-lived-rpc-clients}

Backend ponownie łączy się również z rezydującym właścicielem wykonania po zerwaniu prywatnego gniazda. Każde połączenie ponownie sprawdza własność i uprawnienia gniazda, a następnie weryfikuje tożsamość właściciela przed wysłaniem zachowanych kursorów zdarzeń, potwierdzeń lub mutacji. Inny właściciel nigdy nie jest przejmowany automatycznie. Odpytywanie obserwacji korzysta z własnego transportu z czterosekundowym limitem czasu żądania; powolne żądanie monitorujące nie może gromadzić porzuconych odpytań ani przerywać długo działającej operacji aplikacji. Błąd potwierdzenia powoduje zgłoszenie odrębnej diagnostyki niż błąd obserwacji. Obie diagnostyki ustępują po pomyślnym zakończeniu odpowiadającej im operacji.

Równoległe żądania obserwacji współdzielą tę samą oczekującą operację. Aktywacja ponownego odtwarzania czeka na zakończenie tej operacji — włącznie z utrwaleniem i potwierdzeniem — zamiast wracać przedwcześnie tylko dlatego, że okresowe odpytywanie już trwa. Nieudany zapis lub brak potwierdzenia nadal pozostawia wpisy w dzienniku właściciela i powoduje zgłoszenie diagnostyki dostarczania; samo zakończenie obserwacji nie jest dowodem trwałego dostarczenia.

Klienty zwracane przez `createDaemonClient()` oraz klient TCP floty ponownie nawiązują połączenie przy następnym wywołaniu po rozłączeniu backendu. Uchwyty usług uzyskane przez `client.service(name)` pozostają użyteczne: każde wywołanie rozwiązuje usługę względem bieżącego połączenia. Netron nadal odpowiada za wykrywanie, serializację, właściwości zdalne i transport strumieni.

Powtórzone lub równoległe wywołania `Netron.connect(address)` współdzielą jednego trwałego partnera (peer) w obrębie danej instancji. Jawna podmiana anuluje nieaktualne, zaplanowane ponowne połączenie. Oddzielne podmioty (principals) lub połączenia o niezależnej własności wymagają osobnych instancji Netron z unikalnymi identyfikatorami.

Uzgodnienia połączenia (handshake) w transporcie binarnym mają ograniczony czas życia. Rozłączenie natychmiast odrzuca niedokończone połączenie; zatrzymanie instancji Netron anuluje oczekujące uzgodnienia i timery ponownego łączenia. Spóźnione rozłączenie z poprzedniego połączenia nie może usunąć zastępczego partnera o tej samej tożsamości.

Wywołanie już wysłane w momencie awarii połączenia jest natychmiast odrzucane błędem `TransportLostError` wraz z jego identyfikatorem `pendingPacketId`. Jest to wynik nieznany, a nie przekroczenie limitu czasu żądania. **Nigdy nie jest ono ponawiane automatycznie:** brak odpowiedzi nie dowodzi, że mutacja nie została zatwierdzona. Przed podjęciem decyzji o ponownym wysłaniu sprawdź identyfikator operacji lub bieżący stan. Strumienie na żywo i referencje należące do starego połączenia muszą zostać ponownie otwarte przez ich konsumenta.

Podczas kontrolowanego przekazania nowe żądania i zadania otrzymują jawną odmowę `SHUTTING_DOWN`, podczas gdy przyjęte zadania są kończone. Wymuszone rozłączenie może nadal sprawić, że odpowiedź będzie niedostępna. Dostarczanie utrwalonych logów i metryk to odrębny protokół: dzienniki i kolejki wychodzące (outbox) zachowują oryginalne identyfikatory do chwili potwierdzenia transakcji (commit) w bazie danych, dzięki czemu utracone potwierdzenia mogą być bezpiecznie ponawiane. Zobacz [przechwytywanie, utrwalanie i ponowne odtwarzanie](./observability.md#capture-persistence-and-replay). Ogólne wywołania RPC, strumienie na żywo i dowolne procedury obsługi zdarzeń nie uzyskują trwałego dostarczania dzięki ponownemu połączeniu transportu.

Przed poleganiem na podmianie backendu zaktualizuj długo działających konsumentów do tej wersji klienta. Aktualizacja backendu nie może podmienić kodu klienta załadowanego już w innym procesie; starsi konsumenci utrzymujący surowe proxy usługi wymagają oddzielnego, kontrolowanego restartu ze zaktualizowaną zależnością. Przypnij tę zależność niezależnie od backendu, zwłaszcza w przypadku aplikacji z zapisanymi kontrolami integralności środowiska uruchomieniowego.

## Krótkotrwałe sondy gniazd {#short-lived-socket-probes}

Titan PM sprawdza stare pliki gniazd Unix przed rozważeniem ich usunięcia. Aktywne połączenie pozostaje otwarte do pierwszego powitania serwera, EOF lub ograniczonego limitu czasu 250 ms; jedynie jawny błąd `ECONNREFUSED` dla starej ścieżki bez właściciela zezwala na jej usunięcie. Pozwala to uniknąć natychmiastowego zamknięcia połączenia tuż przed tym, jak zachowana aplikacja wyśle swoje powitanie podczas uruchamiania backendu.

Netron anuluje również niewysłane powitanie przy zamknięciu połączenia i obserwuje wynik zapisu. Oczekiwane zamknięcie przed uzgodnieniem połączenia (handshake) jest zdarzeniem poziomu debug; błąd zapisu na otwartym połączeniu jest błędem zawierającym `connectionId`, transport oraz `phase: handshake`. Nie tłum wszystkich błędów zapisu w transporcie: nieudane wywołanie RPC aplikacji wymaga własnej oceny dostarczenia.

## Przerwana operacja {#interrupted-operation}

Przed podjęciem działań sprawdź błąd pierwotnego polecenia oraz prywatny katalog wykonania. Nigdy nie wypisuj ani nie publikuj zawartości punktów kontrolnych: zawierają one rozwiązaną konfigurację i zmienne środowiskowe.

| Stan | Działanie |
| --- | --- |
| Potrzebny jest status tylko do odczytu, gdy publiczne RPC nie działa | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` zgłasza fazę, `previousAdoptionChecked` i `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` lub `unconfirmed`) bez modyfikowania stanu |
| Przygotowano, pierwotny backend się nie wycofał | `omnitron backend abort /absolute/private/handoff-ID.json` wznawia go |
| Backend się wycofał lub kandydat zawiódł; żaden backend nie działa | `omnitron backend recover /absolute/private/handoff-ID.json` przywraca poprzedni artefakt z nową epoką |
| Następca jest gotowy, ale publikacja wyboru została przerwana | `backend recover` weryfikuje jego artefakt, właściciela, epokę i inwentarz, a następnie potwierdza ten istniejący proces |
| Wstrzymanie w stanie `prepared` dla nadzorowanej instalacji użytkownika macOS po opublikowaniu `ready` i zakończeniu pracy przez przywrócone źródło | `omnitron --json backend recover --certified-source --check`, a następnie `--review <sha256>`, aby przenieść niepotwierdzone wstrzymanie do archiwum i autoryzować kontynuację w ramach tego samego wydania |
| Znacznik backendu należy do niepowiązanego aktywnego procesu lub pierwotnego działającego backendu | Odzyskiwanie odmawia przejęcia; sprawdź ten proces lub przerwij przygotowanie, które jeszcze się nie wycofało |
| Właściciel zakończył działanie, inwentarz się zmienił lub punkt kontrolny jest nieaktualny | Automatyczne odzyskiwanie zostaje odrzucone; przed planowaniem prac serwisowych uzgodnij rzeczywisty stan aplikacji |
| Zatwierdzenie w dzienniku jest niepewne | Odzyskiwanie odczytuje trwałe zezwolenie (grant) przed przygotowaniem kolejnej epoki |

Punkty kontrolne odzyskiwania opisują konkretną podmianę, a nie stale aktualizowaną kopię zapasową stanu projektu. Nie wolno ich odtwarzać ponownie po niepowiązanych zmianach konfiguracji lub aplikacji.

W przypadku nadzorowanych instalacji użytkownika w systemie macOS, w których poprzedni backend zakończył działanie, podczas gdy właściciel pozostał w stanie `prepared`, odzyskiwanie przygotowanego źródła wymaga zastępczego strażnika ogłaszającego `preparedSourceRecoveryProtocol: 1`. Podmiana strażnika weryfikuje zakończony PID oraz wyładowany nadzór launchd między operacjami `bootout` i `bootstrap`, a także zapisuje stan `started` przed `bootstrap`, dzięki czemu wznowienie przerwanego kroku nigdy nie wysyła zduplikowanych wywołań `bootout` ani `bootstrap`. W ramach trwałego wstrzymania strażnik anuluje wyłącznie dokładny pierwotny niezatwierdzony bilet i żąda jednego biletu zastępczego z utrwalonym `controllerId`, zamiast ponawiać utracone potwierdzenie.

Podczas weryfikacji odzyskanej infrastruktury przy przekazaniu `preparedSource` zawieszona sonda kondycji Docker z przekroczonym limitem czasu (`exitCode: -1`) może zostać zastąpiona późniejszą pozytywną sondą (`exitCode: 0`) wyłącznie dla identycznego identyfikatora kontenera, wartości `startedAt`, stanu działania i zdrowia (running/healthy) oraz ściśle rosnących znaczników czasu. Polecenie `omnitron backend installation --recovery` oddziela kontrole środowiska od kontroli procesów zapisujących i zgłasza dokładne kategorie `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` lub `missing`). Podczas kontynuacji `--certified-source` rotacja puli workerów jest dozwolona wyłącznie wtedy, gdy przynależność aplikacji, generacje, obserwatory (watches) i liczby workerów są zgodne, a przejęcie natywnej infrastruktury przechodzi ponowną weryfikację.

## Diagnostyka i dostęp {#diagnostics-and-access}

Polecenie `omnitron status --json` zawiera pole `execution`; `omnitron backend status --json` zgłasza PID/tożsamość właściciela, epokę kontrolera, fazę, wiek obserwacji i blokery. Brak połączenia z właścicielem sprawia, że stan aplikacji jest nieznany. Na podstawie awarii kanału sterującego backend nie wnioskuje, że aplikacje zostały zatrzymane. Pole `execution.connection` zgłasza stan `connected`, `unavailable` lub `owner-changed`, znacznik czasu ostatniej udanej obserwacji oraz konkretny błąd. Obserwacja starsza niż pięć sekund jest uznawana za niedostępną jeszcze przed zwróceniem błędu przez nieudane żądanie. Polecenie `omnitron backend status` korzysta z niezależnego punktu końcowego statusu sterowania, jeśli nie można odczytać inwentarza aplikacji. Ekran Ustawienia Console → Ogólne wyświetla te same informacje o połączeniu oraz PID strażnika niezależnego nadzoru; jego pasek stanu oznacza zachowane liczby aplikacji jako nieaktualne i niezależnie sprawdza osiągalność backendu.

Gdy właściciel i backend zawierają `df0cf685`, rutynowe odpytania statusu i kontrole przekazania wymieniają tożsamości procesów, stan kondycji oraz kursory zdarzeń. Żądanie dotyczące ostatnich danych wyjściowych aplikacji odczytuje końcówkę strumienia (tail) na żądanie. Podczas stopniowej aktualizacji starszy partner nadal korzysta z pełnego inwentarza. Zwykłe polecenie `omnitron logs` nadal odczytuje przechwycone wpisy, w tym zachowaną historię.

Ograniczony bufor obserwacji na żywo właściciela przechowuje 10 000 zdarzeń. Nie jest on trwałym archiwum logów. Zaktualizowane pary właściciel/backend przechwytują pełne wpisy aplikacji w prywatnym dzienniku SQLite, a następnie potwierdzają dokładne identyfikatory i treść dopiero po zatwierdzeniu transakcji w bazie danych i projekcji do plików. Znacznik `capture: legacy-owner` identyfikuje starszą, nietrwałą ścieżkę, w której komunikaty logów na żywo mogą być przycinane do 4 096 znaków; aktualizacja samego backendu nie może tego naprawić. Niepotwierdzone obserwacje na żywo mogą zostać odtworzone ponownie po podmianie, a przepełnienie bufora pozostaje widoczną diagnostyką. Aby ocenić trwałe dostarczanie niezależnie od bufora na żywo, użyj [statusu przyjmowania danych](./observability.md#interpreting-diagnostics) oraz potwierdzeń replikacji.

Role człowieka — obserwatora, operatora i administratora — a także jawna tożsamość obserwatora sieci mesh mogą odczytywać status backendu. Aktywacja artefaktu wymaga lokalnego administracyjnego gniazda Unix. Administratorzy HTTP nie mogą uzyskać tego prywatnego adresu sterowania. Netron egzekwuje politykę metod dla tożsamości wywołującego. Lokalne CLI używa autoryzowanej przez system operacyjny tożsamości administratora na gnieździe Unix. Console korzysta z zalogowanego konta przez HTTP i WebSocket. Ścieżki wykonywalnych artefaktów są akceptowane wyłącznie za pośrednictwem lokalnego interfejsu administracyjnego.

Lokalna topologia aplikacji pozostaje u właściciela. Publiczne transporty backendu ponownie łączą się po aktualizacji. Bezpośredni zewnętrzni konsumenci usług aplikacji udostępnianych w dawnym transporcie Netron demona nie są automatycznie przekierowywani do właściciela; zweryfikuj te integracje przed włączeniem rezydującego wykonania.

Zmienna `OMNITRON_HOME=/absolute/instance` wybiera odizolowany katalog stanu demona na potrzeby testów lub osobno skonfigurowanej instancji. Kontenery Console mają nazwę i etykietę własności specyficzną dla instancji; domyślna instancja zachowuje `omnitron-nginx`. Starszy kontener musi udowodnić własność za pośrednictwem punktu montowania swojej konfiguracji, zanim będzie można go podmienić lub zatrzymać. Zamknięcie instancji bez włączonego Console nigdy nie usuwa kontenera Console. Ścieżki aplikacji oraz infrastruktura stosu nie są przemapowywane; nadal wymagane są odrębne nasłuchiwacze (listeners) oraz osobna konfiguracja infrastruktury. Nie zmieniaj zmiennej `HOME` powłoki, aby odizolować demona.

## Aktualizacja floty zarządzanych backendów {#upgrade-a-fleet-of-managed-backends}

Samodzielny kontroler może dystrybuować i aktywować backend Omnitron na maksymalnie
128 zarejestrowanych zdalnych serwerach Linux z niezależnym nadzorem systemd. Wszystkie
hosty docelowe muszą mieć przypięty klucz hosta SSH, sprawnie działającego właściciela
wykonania oraz guardiana ogłaszającego `kernelHandoff@1`. Kontroler aktualizuje serwery
w żądanej kolejności i weryfikuje każde przełączenie przed skontaktowaniem się z kolejnym
serwerem w celu aktywacji. Procesy aplikacji pozostają przy swoim dotychczasowym właścicielu.

Planowanie aktualizacji floty uruchamia na każdym węźle standardowe polecenie kandydata
`backend upgrade --check`. Dzięki temu CLI, Console i lokalna aktualizacja stosują te same
kontrakty właściciela, poświadczony zakres bazy danych oraz reguły zgodności migracji.
Samodzielny worker sprawdza swój rejestr SQLite; kontroler lub dołączony worker sprawdza
również rejestr PostgreSQL. Zgodne metadane sum kontrolnych wymagają guardiana zdolnego
do ich weryfikacji. Rzeczywiste zmiany schematu nadal wymagają osobnego przejścia bazy
danych — flota nie wykonuje migracji ani nie omija odmowy guardiana. Nadzorca ponownie
weryfikuje tożsamości kandydata oraz działającej instancji podczas stosowania przejrzanego
planu.

W przypadku starszego guardiana należy przeprowadzić kwalifikację jego przełączenia
na natywnym systemie Linux przed oknem serwisowym. Uruchom zestaw testowy (fixture)
repozytorium na odizolowanym natywnym hoście albo skorzystaj z przepływu pracy
**Kwalifikacja przekazania zarządzanego backendu** (Qualify a managed backend handoff),
podając pełne identyfikatory commitów działającej wersji i kandydata oraz dokładną
docelową wersję Node. Publikacja w serwisie GitHub ani w npm nie jest wymagana do
kwalifikacji ze zweryfikowanych źródeł lokalnych. Wynik musi wskazywać dokładne
testowane artefakty i role uruchomieniowe; test przeprowadzony wyłącznie w kontenerze
nie kwalifikuje natywnego nadzoru usług. Test uruchamia aplikację, podmienia guardiana,
weryfikuje tożsamość właściciela oraz sprawdza aktualizację i wycofanie backendu,
monitorując przy tym żądania i logi aplikacji.
Pełny scenariusz natywny najpierw aktualizuje guardiana, następnie weryfikuje podmianę i wycofanie backendu pod jego kontrolą, odzyskiwanie po awarii oraz wycofanie guardiana przy przerwanym działaniu koordynatora. Osobny scenariusz `--backend-only` celowo pozostawia pierwotnego guardiana i kwalifikuje wyłącznie tę węższą operację.

Ten sam natywny zestaw testowy kwalifikuje również podmianę właściciela wykonania
za pomocą flagi `--owner-roundtrip`. Weryfikuje on, że przejrzany zakres zasobów obejmuje
dokładnie jego prywatną aplikację licznika i żadnych należących do niego kontenerów,
po czym wykonuje standardowe zatrzymanie stosu powiązane z digestem. Ta sama operacja
działa zarówno z zachowanym starym backendem, jak i z kandydatem; ten zestaw testowy nie
kwalifikuje osobnego rozszerzenia zachowywania infrastruktury. Potwierdza on czyste
zamknięcie starego właściciela, wybiera kandydata przez publiczne CLI i ponownie uruchamia
unikalne testowe usługi systemowe. Stos musi pozostać zatrzymany aż do jawnego
uruchomienia. Zestaw testowy powtarza tę sekwencję dla wycofania, dokładnie porównuje
istniejący dziennik migracji i sprawdza, czy każdy odnotowany proces testowy zakończył
działanie. Dziennik producenta jest porównywany z trwałymi wierszami logów SQLite
na przestrzeni obu zmian właściciela: znaczniki czasu i tekst wielowierszowy muszą się
zgadzać, bez utraty wpisów ani duplikatów. Każda prywatna usługa Linux właściciela/guardiana
ma limity wynoszące 2 GiB pamięci, 1 CPU i 128 zadań, łącznie z procesami potomnymi.
Ten scenariusz wymaga wstrzymania aplikacji w rzeczywistej instalacji; udane przełączenie
backendu nie kwalifikuje podmiany właściciela.

Właściciel wykonania, guardian oraz działający backend mogą korzystać z trzech różnych
środowisk uruchomieniowych. Monitoruj każdą rolę niezależnie i przeprowadź kwalifikację
dokładnej kombinacji przy użyciu opcji `--initial-guardian` i `--initial-backend`;
w przypadku ich pominięcia obie domyślnie używają artefaktu właściciela. Wycofanie
przywraca każdą z pierwotnych ról. Na przykład z katalogu głównego repozytorium:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Aby przetestować stos deweloperski i przypięte wydanie aplikacji w ramach tej samej
podmiany właściciela, dodaj do polecenia flagi `--application-sdk <installed-package>`
oraz `--application-sdk-commit <full-sha>`. Pobierz wartość SHA z przejrzanego wydania
aplikacji. Przed utworzeniem usług zestaw testowy weryfikuje nazwę zainstalowanego
pakietu, czysty znacznik kompilacji oraz commit. Wynik zapisuje commit frameworka
aplikacji obok commita właściciela wykonania i skrótu artefaktu. Pozwala to obsługiwać
SDK aplikacji wydawane niezależnie od kontrolera.

Używaj zapieczętowanych, jednorazowych artefaktów zbudowanych dla danego hosta i jego
dokładnej wersji Node. Zestaw testowy korzysta z prywatnych danych aplikacji oraz
unikalnych zadań launchd/systemd. System Linux wymaga uprawnień do tworzenia własnych
odizolowanych usług systemowych. Natywna kwalifikacja w GitHub obejmuje podmianę
i wycofanie właściciela z wybraną wersją poprzednią oraz kandydatem; działający
właściciel o osobnej wersji nadal wymaga sprawdzenia dokładnej kombinacji ról przed
aktywacją.

W przypadku projektu wymagającego kontrolera MASTER użyj tego samego zestawu testowego
z opcjami `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root
--master-config /absolute/private-config.json`. Jest to tryb odrębny od
`--owner-roundtrip` i `--backend-only`. Plik JSON musi być zwykłym plikiem należącym
do bieżącego użytkownika, mieć uprawnienia 0600 i zawierać jawne wartości `port` oraz
`httpPort`. Przygotuj osobną bazę danych PostgreSQL na interfejsie loopback i przekaż
jej adres URL w zmiennej `OMNITRON_DATABASE_URL`. Scenariusz eksportuje funkcję
`managedMasterScenario(context)`, używa `context.createClient()` do wywoływania
usług publicznych, rejestruje identyfikatory PID swoich procesów potomnych za pomocą
`context.track(...)` i zwraca `{ success: true }` dopiero po przejściu wszystkich
asercji. Wspólny zestaw testowy odpowiada za cykl życia i sprzątanie natywnego
właściciela oraz guardiana; scenariusz nie może uruchamiać kolejnego anonimowego
demona ani powielać migracji. Zewnętrzne zasoby testowe baz danych/magazynów pozostają
w gestii wywołującego. Jawnie ustawione gniazdo Unix w zmiennej `DOCKER_HOST` jest
przekazywane do natywnego środowiska uruchomieniowego po wyczyszczeniu konkurencyjnych
selektorów kontekstu i TLS dla Dockera.

Pliki jednostek systemowych zestawu testowego są tworzone na wyłączność oraz śledzone
na podstawie tożsamości, zawartości i uprawnień. Zweryfikowany plan guardiana autoryzuje
wyłącznie jego dokładną podmianę; sprzątanie odrzuca podmieniony plik. Chroni to
niepowiązane usługi nawet w przypadku przerwania konfiguracji lub przełączenia. Są to
odizolowane narzędzia kwalifikacyjne, a nie alternatywna ścieżka aktywacji produkcyjnej.

Nieudana sonda dostępności zapisuje fazę przełączenia, osobne wyniki i czasy trwania wywołań HTTP oraz RPC właściciela, zwrócone tożsamości procesów, a także opóźnienie pętli zdarzeń obserwatora. Sprawdź wpisy `availability-probe-failed` w wyjściu uruchomienia oraz plik `probe-failures.jsonl` w zachowanym katalogu zestawu testowego. Aplikacja raportuje również powolne zapisy dowodu oczekiwanych logów z zestawu testowego. Zdarzenie `availability-final` oraz zachowany plik `availability-summary.json` przechowują liczniki sond nawet wtedy, gdy późniejsza faza zakończy się niepowodzeniem. Przerwany koordynator zapisuje swoje strumienie stdout i stderr oraz błąd końcowy w pliku `coordinator-result.json`; jego 180-sekundowy budżet punktu kontrolnego obejmuje pełną weryfikację artefaktów. Awaria procesu potomnego jest zgłaszana natychmiast zamiast być ponawiana w ramach sprawdzania gotowości. Limity czasowe sond HTTP i RPC pozostają bez zmian. Błąd dostępności nadal odrzuca kwalifikację, nawet gdy przejścia cyklu życia zakończą się pomyślnie; pełne zachowanie logów jest osobnym sprawdzeniem.
Do jednorazowej instalacji użyj [procedury przełączenia guardiana](#updating-the-guardian).
Przełączenie floty rozpoczyna się dopiero wtedy, gdy guardian obsługuje ten protokół.
Pierwsze środowisko uruchomieniowe do administrowania musi zostać zainstalowane za pomocą
osobno skwalifikowanej ścieżki natywnej, zamiast wymagać od starszego guardiana wykonania
nieobsługiwanego przełączenia floty.

### Opublikuj partię na kontrolerze {#publish-the-batch-to-the-controller}

Zbuduj i zakwalifikuj ten sam czysty commit Git dla każdej odrębnej architektury
Linux oraz dokładnej wersji Node we flocie. Zaimportuj zapieczętowane katalogi na
koncie demona kontrolera. Potok wydaniowy może wykonać ten krok raz dla każdego
wariantu. Ten sam build może zostać ponownie wykorzystany na kilku serwerach.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Prywatny katalog rejestruje commit źródłowy, platformę docelową i wersję Node,
sumę SHA-256 środowiska uruchomieniowego, sumę SHA-256 skompresowanego archiwum
oraz liczbę bajtów. Ponowny import tego samego buildu jest bezpieczny. Inne
środowisko uruchomieniowe dla tego samego commita i celu wymaga wyjaśnienia
rozbieżności w buildzie. Publikator może dopuszczać obce architektury bez
uruchamiania zawartego w nich pliku binarnego Node. Ścieżki systemu plików może
przekazywać wyłącznie lokalny publikator.

Węzeł odbierający waliduje wpisy archiwum przed rozpakowaniem i przywraca
uprawnienia każdego zwalidowanego pliku zwykłego przed weryfikacją
zapieczętowanej sumy hash środowiska uruchomieniowego. Bity wykonywalności
pozostają identyczne, nawet gdy usługa używa `umask 077`; odbiorca nie zmienia
maski dla całego procesu. Specjalne bity trybu, wpisy z prawem zapisu dla grupy
lub pozostałych użytkowników, dowiązania wychodzące na zewnątrz zwalidowanej
struktury archiwum oraz zmiany właściciela są odrzucane. Dystrybucja nie zmienia
wybranego środowiska uruchomieniowego ani nie uruchamia backendu.

### Dystrybuuj, przejrzyj i aktywuj {#distribute-review-and-activate}

Dla wdrożenia canary, a następnie produkcyjnego, podstaw rzeczywisty
40-znakowy commit i zarejestrowane nazwy węzłów. Bez argumentów węzłów kontroler
wybiera wszystkie zarejestrowane węzły zdalne w kolejności nazw. Lokalny
kontroler ma własną procedurę przekazania.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Dla zakwalifikowanej partii w zaplanowanym oknie dystrybucję, kwalifikację i
aktywację można zlecić jednym poleceniem.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Z flagą `--stage` kontroler dopasowuje każde aktualnie działające środowisko
uruchomieniowe do dokładnego wariantu z katalogu, przesyła je przez
zarejestrowane połączenie SSH i zleca instalacji odbierającej jego weryfikację i
zapisanie. Etapowanie (staging) zachowuje aktywny wybór. Pomiń `--stage`, aby
sprawdzić buildy zainstalowane wcześniej za pomocą
`omnitron backend install <runtime>`. Pojedynczy zablokowany cel uniemożliwia
aktywację całego planu. Udany plan zapisuje dokładny artefakt wycofania,
kandydata, bieżącą rewizję wyboru (`preflightSelectionRevision`, wypisywaną
przez `fleet rollout status` i wyświetlaną w Konsoli w sekcji **Szczegóły
właściciela i wycofania**), PID backendu, właściciela oraz inwentarz aplikacji.
Wiąże również skrót (digest) efektywnej konfiguracji oraz dokładne identyfikatory
i rewizje operacji kopii zapasowych. CLI i Konsola pokazują te uprawnienia do
anulowania przed zastosowaniem; ukończone archiwa kopii zapasowych są
zachowywane. Jeśli niepodjęte przejście systemowe Linux schematu 5 zostało
ukończone niezależnie poprzez bezpośrednią instalację, uzgodnij je za pomocą
`fleet rollout system-transition observe-external <inboxId> --review <sha256>`
i wycofaj nieaktualny wpis dziennika `pending: 'prepare'` za pomocą
`pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

W Konsoli otwórz **Węzły → Zarządzane aktualizacje backendu → Zaplanuj aktualizację**.
Wybierz commit z katalogu i zaznacz serwery w kolejności canary albo jawnie
wybierz **Wszystkie zarejestrowane węzły zdalne**. Puste zaznaczenie nie
autoryzuje całej floty. Włącz opcję **Etapuj z katalogu kontrolera**, jeśli
wymagana jest dystrybucja. Przejrzyj wyniki dla poszczególnych serwerów i
wybierz **Zastosuj przejrzany plan**. Parametr `?rollout=<plan-id>` w adresie
URL sekcji Węzły oraz polecenie `fleet rollout status <plan-id>` odnoszą się do
tej samej utrwalonej operacji. CLI i Konsola pokazują ogólny stan partii oraz
wynik dla każdego celu. Jeśli przygotowanie jest zablokowane, sprawdź dany cel w
Konsoli lub jego pole `data.targets[].reason` w wyniku polecenia
`omnitron --json fleet rollout status <plan-id>`. Przyczyna opisuje niespełnioną
kontrolę. Na przykład jeśli guardian zgłasza operację w toku, sprawdź tę
operację przed przygotowaniem nowego planu. Oryginalne potwierdzenie pozostaje
dostępne pod swoim identyfikatorem.

Zaawansowany panel pakietu źródłowego przestrzeni roboczej raportuje osobną
operację starszego typu. Po każdym udanym przekazaniu kontroler sprawdza
gotowość aplikacji oraz tożsamość właściciela i przechodzi do następnego
serwera. Jeśli Twoja procedura akceptacji wymaga również przesunięcia znacznika
replikacji (watermark), powodzenia publicznej transakcji lub sprawdzenia wyniku
przez operatora, użyj jednego planu dla etapu canary. Zakończ tę kontrolę
przed przesłaniem drugiego planu dla pozostałych serwerów. Sesje administracyjne
mogą przygotowywać, uruchamiać i uzgadniać wdrożenie (rollout). Dostęp do
odczytu pozwala operatorom i obserwatorom śledzić postęp. Każda operacja na
serwerze ponownie sprawdza uprawnienia administratora inicjującego.

Prawidłowa rotacja puli może zmienić PID lub skrót inwentarza po kwalifikacji.
Jeśli wysyłka nie została jeszcze rozpoczęta, utwórz nowy plan i przejrzyj jego
aktualne tożsamości. Zachowaj oryginalne potwierdzenie do celów audytu.
Odrzucenie z powodu nieaktualnych danych nie stanowi dowodu na to, że doszło do
aktywacji ani że uruchomiono wycofanie. Po wysłaniu sprawdź oryginalny
identyfikator. Śledź operację, która nadal trwa, i uzgodnij niepewny wynik
przed utworzeniem kolejnego planu.

Automatyczne odzyskiwanie respektuje udowodnione uprawnienie przyznane następcy
przez kontroler i zachowuje przejrzaną konfigurację. Jego lista anulowań jest
pusta: wycofanie nie może anulować kopii zapasowych rozpoczętych po pierwotnym
przeglądzie. Nowa aktywna próba musi się zakończyć, zanim wycofanie będzie mogło
przeprowadzić wygaszanie (drain). Historyczne plany bez przejrzanego
dopuszczenia kopii zapasowych pozostają możliwe do odczytu, ale nie można ich
aktywować; przygotuj nowy plan dla bieżącego protokołu.

### Wycofaj zaakceptowany węzeł {#reverse-an-accepted-node}

Wycofaj pomyślnie zaakceptowany, zdrowy cel za pomocą nowego identyfikatora
planu. Wskaż dokładnie jeden węzeł i użyj jego poprzedniego pełnego commita
źródłowego. Zachowane środowisko uruchomieniowe jest już zainstalowane, dlatego
pomiń `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Sprawdź JSON przed zastosowaniem. Potwierdź obecność dokładnie jednego gotowego
celu oraz niezmienionej tożsamości właściciela i PID. Pole `previous` musi
odpowiadać zaakceptowanemu środowisku uruchomieniowemu. Pole `candidate` musi
odpowiadać pełnej sumie SHA-256 zapisanej dla tego węzła w potwierdzeniu
operacji w przód (forward). JSON udostępnia pełne sumy hash.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Jeśli gotowość uległa pogorszeniu, wstrzymaj dalsze aktualizacje i sprawdź
wybór, właściciela oraz inwentarz. Najpierw uzgodnij niepewne potwierdzenie.
Uzgodnienie jedynie obserwuje wynik, nie cofając go. Odrzucony plan wycofania
wymaga osobno przejrzanej procedury odzyskiwania z izolacją (fencing).

### Śledź partię lub odzyskaj przerwane przekazanie {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Planowanie zwraca identyfikator, podczas gdy kwalifikacja trwa dalej. Z flagą
`--apply` CLI czeka na zakończenie kwalifikacji przed przesłaniem przejrzanej
tożsamości. Użyj `--json` do automatyzacji oraz `--request-id <uuid>`, gdy
wywołujący wymaga idempotentnego planowania. Ten sam identyfikator wiąże żądany
commit, wybór węzłów oraz ustawienie etapowania. Zamknięcie klienta po
przesłaniu pozostawia zaakceptowaną pracę na kontrolerze.

W przypadku niepowodzenia aktywacji kontroler przerywa wysyłanie do kolejnych
węzłów i zapisuje zaobserwowany wynik. Przed wysłaniem odmowa pozostawia
dotychczasowe środowisko na miejscu. Cel w stanie `failed` może opisywać
niezmienione oryginalne środowisko uruchomieniowe, PID i rewizję wyboru. Cel w
stanie `rolled-back` wymaga dowodu aktywacji, po której nastąpił powrót do
przypiętego poprzedniego środowiska uruchomieniowego. Sama obecność poprzedniego
artefaktu nie dowodzi wycofania.

Potwierdzony kandydat z nieudaną kontrolą gotowości może zostać przekazany z
powrotem, gdy guardian nadal weryfikuje własność. Wcześniej pomyślnie
zaktualizowane węzły zachowują zaakceptowane wersje. Partia może zatem mieć
stan `failed`, podczas gdy wcześniejszy cel ma stan `succeeded`, a do
późniejszych celów operacja nigdy nie została wysłana. CLI i Konsola zachowują
te wyniki dla poszczególnych celów, w tym autorytatywny wynik uzgodnienia, gdy
kolejny odczyt jest niedostępny.

Potwierdzenie `uncertain` powstałe po wysłaniu blokuje nowe wdrożenie, dopóki
uzgodnienie nie sprawdzi bieżących dowodów. Uzgodnienie obserwuje węzeł bez
ponawiania przekazania ani naprawiania niesprawnej aplikacji. Jeśli nie można
udowodnić tożsamości, operacja pozostaje w stanie niepewnym. Po przejrzeniu
wyniku końcowego utwórz nowy plan dla ewentualnych pozostałych węzłów.

Klastry z wieloma kontrolerami i wyborem lidera wymagają izolacji (fencing) po
stronie odbiorcy między liderami; ten przepływ pracy odmawia wysyłki w takiej
konfiguracji. Aktualizacja właściciela wykonania, zmiana wersji Node lub
zastosowanie zmian schematu wymagają oddzielnie zakwalifikowanego przejścia.
Lokalny kontener Konsoli stosuje procedurę publikacji swojego kontrolera.

### Zachowanie pliku jednostki usługi {#service-unit-file-preservation}

Odzyskiwanie systemd zachowuje właściciela i bity uprawnień przejrzanego pliku
usługi, także przy restrykcyjnej masce umask procesu. Zapisuje wyłączny
tymczasowy plik zwykły, opróżnia jego bufory (flush), ponownie sprawdza
oryginalną tożsamość i zawartość, a następnie atomowo podmienia plik i opróżnia
bufory jego katalogu. Dowiązanie symboliczne pod którąkolwiek ze ścieżek lub
równoczesna zmiana powoduje odrzucenie podmiany zamiast podążania za
dowiązaniem.
