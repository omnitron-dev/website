---
id: "pl/omnitron/backend-handoff"
slug: "/pl/docs/omnitron/backend-handoff"
title: "Zastępowanie backendu"
description: "Zastępowanie płaszczyzny sterowania przy jednoczesnym zachowaniu procesów aplikacji przez rezydującego właściciela."
locale: "pl"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "1c62a1ab46b304ea"
---

# Zastępowanie backendu {#backend-replacement}

Wykonanie rezydujące oddziela backend od procesu będącego właścicielem aplikacji. Polecenie `omnitron backend upgrade` zastępuje backend, podczas gdy rezydujący właściciel zachowuje identyfikatory PID aplikacji, pule, lokalne trasy topologii, mechanizmy obserwujące oraz przechwytywanie logów na dysk. Żądania z CLI i Console zostają wstrzymane na czas zastępowania i ponownie nawiązują połączenie po jego zakończeniu; nie jest to nieprzerwana dostępność płaszczyzny sterowania.

Wykonanie rezydujące jest opcjonalne w systemach POSIX (wymaga jawnego włączenia). Obsługuje tryb nienadzorowany przez system oraz osobne usługi systemu operacyjnego dla właściciela wykonania i nadzorcy backendu. Starszy układ jednousługowy jest odrzucany: odłączenie procesu potomnego nie ustanawia niezależnej własności usługi. Zastąpienie właściciela lub jego środowiska uruchomieniowego Node nadal wymaga okna serwisowego aplikacji.

Wizualne wprowadzenie do pojęć dotyczących właściciela, nadzorcy, topologii węzłów oraz Console znajduje się w [przewodniku po architekturze](./architecture.md).

## Wybór mechanizmu aktualizacji {#choose-the-update-mechanism}

| Cel | Punkt wejścia | Zakres i ograniczenia |
| --- | --- | --- |
| Aktualizacja lokalnego nadzoru, Console oraz zarejestrowanych stosów | `runtime update prepare` / `apply` | Weryfikuje kompletny plan lokalny i może zrestartować wymienione w nim aplikacje; zobacz [lokalne aktualizacje środowiska uruchomieniowego](./cli.md#local-runtime-updates). |
| Zastąpienie lokalnego rezydującego backendu | `backend upgrade <sealed-dist>` przez jego lokalny proces nadzorczy | Zachowuje właściciela oraz procesy aplikacji. Flota nie może zaktualizować kontrolera, który ją inicjuje. |
| Zastąpienie zdalnych nadzorowanych backendów | `fleet rollout` lub w Console **Węzły → Aktualizacje nadzorowanego backendu** | Wykorzystuje zapieczętowane kompilacje oraz jedno współdzielone, trwałe potwierdzenie w CLI i Console. |
| Inicjalizacja starszego niezależnego nadzorcy | Natywne `backend guardian prepare` oraz zweryfikowane `apply` | Osobne, kwalifikowane okno przed użyciem `kernelHandoff@1`. Zachowuje wybrany backend i właściciela. |
| Zastąpienie pakietu przestrzeni roboczej sprzężonego hosta | `fleet upgrade` lub w Console **Zaawansowane · aktualizacje pakietów źródłowych przestrzeni roboczej** | Wykorzystuje starszy kontrakt host/aplikacja i może restartować aplikacje. Hosty nadzorowane niezależnie wymagają ścieżki nadzorowanego backendu. |

Pierwsze przejście ze sprzężonego demona na niezależnego właściciela nadal wymaga okna serwisowego aplikacji. Ani plan floty, ani aktualizacja nadzorcy nie przenoszą własności aplikacji na nowy proces właściciela.

W przypadku lokalnej aktualizacji środowiska uruchomieniowego stan kondycji każdej aplikacji zarejestrowany przez `prepare` pozostaje progiem akceptacji na etapach `apply` oraz finalnej akceptacji. Ponowne sprawdzenie wykazujące gorszą kondycję odrzuca aktualizację przed dopuszczeniem do wykonania lub zmianą procesów i pozostawia zweryfikowany plan nienaruszony. Sama lepsza kondycja nie zmienia skrótu weryfikacji. Kontrole generacji, konfiguracji, ról środowiska uruchomieniowego oraz infrastruktury nadal obowiązują; rotacja workera nadal może unieważnić zweryfikowaną generację lub inwentarz.

Finalna akceptacja obejmuje wszystkie role, gotowość aplikacji, obserwacje źródeł, zachowane uruchomienia, Console oraz infrastrukturę natywną w ramach jednego terminu obserwacji. Przejściowy stan gotowości podczas uruchamiania różni się od konfliktu własności oraz nieznanego wyniku. Przekroczenie limitu czasu lub utrata obserwacji zachowuje niepotwierdzony dowód odbioru; użyj `runtime update reconcile <digest>`, aby zaakceptować w pełni zaobserwowanego kandydata obsługującego ruch bez kolejnego restartu. Zobacz [lokalne aktualizacje środowiska uruchomieniowego](./cli.md#local-runtime-updates), aby poznać zasady decyzji o przywracaniu i odpowiednie polecenia.

Instalacja natywnej usługi kończy się przed osiągnięciem gotowości przez RPC backendu. Podczas zweryfikowanej obserwacji uruchamiania wynik JSON `status` zgłasza `DAEMON_UNAVAILABLE` oraz ustrukturyzowany powód braku (`stopped`, `stale`, `silent` lub `unknown`). Pierwsze trzy pozostają w stanie oczekiwania w ramach wspólnego terminu; nieznane błędy transportu oraz sprzeczne tożsamości przerywają akceptację. Brak RPC nigdy nie jest traktowany jako sukces ani jako pozwolenie na uruchomienie kolejnego właściciela.

Na obecnej gałęzi `main` zimny start odpowiada za utworzenie Console za pośrednictwem tej samej usługi cyklu życia co jawne polecenia CLI. Zweryfikowany plan wybiera docelową instancję Console dla aktualizacji oraz dokładnie poprzednią instancję Console do przywrócenia, również wtedy, gdy tymczasowy backend przywracania ma inną wersję. Poprzednio wyłączona usługa Console pozostaje wyłączona. Aktualizacja środowiska uruchomieniowego obserwuje ten rezultat zamiast uruchamiać konkurencyjne `webapp start`. Ciepłe przekazania backendu zachowują działającą instancję Console. Gdy przywracanie wymaga zasobów Console z innego wydania, mechanizm zimnego startu musi deklarować `coldConsoleProtocol: 1`. Procedura przywracania weryfikuje tę możliwość oraz zachowany artefakt Console przed zatrzymaniem kandydata; starszy, nieobsługiwany mechanizm startowy pozostawia potwierdzenie i procesy dostępne do inspekcji.

Przywracanie musi działać także wtedy, gdy backend nigdy nie osiągnął gotowości. Polecenie `xec update local-stage` buduje i instaluje zapieczętowane CLI naprawcze bez jego aktywacji ani wymogu działającego backendu. Takie CLI może przywrócić starsze, dokładne potwierdzenie bez uruchamiania własnego środowiska wykonawczego. W systemie macOS wąska ścieżka przywracania niezależnie weryfikuje pustego, bezczynnego, nieprzypisanego kandydata właściciela, jego nadzorcę, wybrany artefakt oraz dowody na poziomie natywnych procesów. Rejestruje wycofywanego właściciela przed zatrzymaniem jego usług, a następnie korzysta z przywrócenia według pierwotnego planu. Działający backend, aplikacja, worker, operacja w toku lub nieznana tożsamość procesu powodują odrzucenie tej ścieżki. Potwierdzenie nigdy nie jest edytowane ręcznie, a standardowe kontrole przywracania dla działającego backendu pozostają w mocy.

Dopuszczenie kopii zapasowych podczas lokalnej aktualizacji podąża za trwałym natywnym potwierdzeniem przez cały proces zastępowania backendu i przywracania. Harmonogramy wznawiają działanie po trwałym zapisaniu końcowego potwierdzenia, bez osobnego powiadomienia o wydaniu. Nieznane operacje kopii zapasowych zachowują swoje rezerwacje zasobów; zakończona aktualizacja środowiska uruchomieniowego ich nie rozstrzyga.

Należy zweryfikować, czy wykonujące narzędzie aktualizacyjne implementuje ten kontrakt, oraz sprawdzić niezależnie zaobserwowane role środowiska uruchomieniowego; samo przygotowanie lub zainstalowanie artefaktu nie powoduje jego aktywacji.

## Zgodność właściciela {#owner-compatibility}

Zgodna koperta RPC nie oznacza zgodnego zachowania cyklu życia. Zapieczętowany backend deklaruje wymagane kontrakty właściciela; właściciel ogłasza kontrakty, które implementuje. Bieżący kontrakt `stackControl@1` obejmuje trwałą intencję stosu, bariery dopuszczenia oraz potwierdzone zakończenie procesów. Zatrzymanie stosu oraz dopuszczenie uruchomienia obejmują ten sam pełny prefiks stosu, w tym zachowane aplikacje ze starszymi nazwami zagnieżdżonymi. Mechanizm obserwacji oraz przywracanie nie mogą zrestartować takiej aplikacji, dopóki jej stos nadrzędny jest odgrodzony barierą.

Opcjonalny kontrakt właściciela `executionScopes@1` ponownie wykorzystuje ten trwały mechanizm dla `{ project, stack, application? }`. Prywatne operacje Netron `inspectExecution`, `stopExecution` oraz `enableExecution` wiążą zatrzymanie aplikacji z jej generacją uruchomienia oraz rewizją stosu nadrzędnego. Bariera podrzędna przetrwa restart właściciela; włączenie elementu nadrzędnego nie może jej wyczyścić. Wznowienie elementu podrzędnego wymaga zaobserwowanej rewizji jego intencji. Przywracanie zainstalowanego stosu odrzuca osobno odgrodzony element podrzędny przed uruchomieniem jakiegokolwiek procesu. Starsi właściciele są odrzucani przed wykonaniem RPC lub zmianami stanu przywracania.

Ten kontrakt jest prymitywem właściciela. Publiczna operacja nazwana `stop` nadal steruje bieżącym wykonaniem bez zapisywania tej trwałej bariery podrzędnej; nie wolno jej używać do gwarantowania wykluczenia po przywróceniu przy rozruchu. W Console ani w CLI nie ma także selektora przełączającego pojedynczą aplikację między jej drzewem roboczym a wydaniem. Aktywacja tego kontraktu wymaga przejścia właściciela, niezależnie od aktualizacji backendu. Przed obniżeniem wersji właściciela należy jawnie uzgodnić bariery podrzędne: starszy właściciel ich nie rozumie.

Opcjonalny kontrakt `stoppedStackReconciliation@1` umożliwia jawnemu lokalnemu uruchomieniu stosu uzgodnienie pełnego grafu aplikacji zatrzymanego stosu, niezależnie od tego, czy jego źródłem jest wybrane wydanie, czy zarejestrowana konfiguracja deweloperska. Właściciel weryfikuje bieżącą rewizję nadrzędną, każdą zachowaną generację oraz brak aktywnych uchwytów procesów. Wycofuje nieaktualne obserwacje źródeł i wygasza wyłącznie rejestracje nieobecne w wybranym grafie. Logi, archiwa wydań, infrastruktura oraz inne stosy pozostają nienaruszone. Zatrzymanie i uzgadnianie współdzielą jedną granicę wykonania operacji w toku; równoległe uruchomienie nie może ponownie otworzyć stosu.

Kontroler zatwierdza swój istniejący wybór wydania w SQLite za trwałą barierą zatrzymania. Nieudany zapis, utracona odpowiedź lub awaria obserwatora pozostawiają stos odgrodzony barierą do inspekcji oraz jawnego ponowienia próby lub wycofania zmian. Automatyczny rozruch/wznowienie nigdy nie wygasza zachowanych rejestracji. Ten kontrakt jest opcjonalny przy przekazaniu backendu; starsi właściciele nadal obsługują niezmieniony skład stosu i odrzucają zmianę grafu, zanim kontroler zmieni wybór. Aktualizacja samego właściciela nadal wymaga okna serwisowego aplikacji. Zobacz [zmiana aplikacji lokalnego stosu](./releases.md#changing-a-local-stacks-applications).

Uruchom **CLI kandydata** z poleceniem `backend upgrade <sealed-dist> --check` przed zaplanowaniem aktywacji. Weryfikuje ono tożsamość i kontrakty właściciela wybranej instancji przed przekazaniem sterowania do nadzorcy lub opróżnieniem backendu. Sprawdzenie jest uruchamiane ponownie przed przygotowaniem przekazania, a kandydat niezależnie weryfikuje swojego właściciela przed przejęciem kontroli. Starszy właściciel bez deklaracji możliwości nie może spełnić nowego wymagania. Niezgodność wersji również jest odrzucana; wyższy numer wersji nie jest domyślnie uznawany za wstecznie kompatybilny.

Polecenie `backend status --json` udostępnia `execution.ownerCapabilities`. Brakujące pole oznacza, że backend nie raportuje tych kontraktów; pusty obiekt oznacza, że jego właściciel nie zadeklarował żadnego. Wartość `handoffSupported: true` opisuje sam mechanizm transferu, a nie zgodność z każdym przyszłym backendem. Jeśli brakuje wymaganego kontraktu, utrzymaj bieżący backend w działaniu i przygotuj kontrolowane przejście właściciela wraz z inwentarzem aplikacji, budżetami gotowości i planem wycofania. Nigdy nie obchodź odrzucenia przez podmienianie aktywnych plików ani zmianę deklarowanej możliwości.

Wstępna kontrola kandydata ma 30-sekundowy limit czasu. Niepowodzenia zachowują ustrukturyzowany kod `BACKEND_PREFLIGHT_*` wraz ze skrótem środowiska uruchomieniowego, PID procesu potomnego, czasem trwania, ostatnią zgłoszoną fazą ładowania, kodem wyjścia oraz ograniczonym wyjściem stderr. Wynik JSON z CLI zachowuje te same szczegóły błędu przesyłane przez Netron. Komunikat o postępie ładowania ma charakter wyłącznie diagnostyczny: dopuszczenie nadal wymaga pomyślnej odpowiedzi protokołu. Przekroczenie limitu czasu z fazą `not-reported` oznacza, że nie otrzymano żadnego prawidłowego postępu; nie wskazuje ono konkretnej przyczyny ani nie uzasadnia aktywacji kandydata.

Ciepła aktualizacja wymaga `backendHandoffReviewProtocol: 1` po stronie obsługującego backendu oraz jego nadzorcy. Flagi `--check --json` zwracają dopuszczenie tylko do odczytu zawierające tożsamość kontrolera, skrót efektywnej konfiguracji oraz dokładne próby kopii zapasowych. Może ono skontrolować znaną kopię zapasową należącą do kontrolera, gdy przywracanie ma status `pending`; nie publikuje certyfikatu gotowości, nie anuluje zadań ani nie autoryzuje wycofania. Nieznane rezultaty, operacje odtwarzania oraz obce operacje nadal blokują weryfikację.

Samodzielne `backend upgrade` jest operacją natychmiastową: uzyskuje świeże dopuszczenie w ramach tego samego wywołania. Osobne `--check` służy wyłącznie inspekcji, a nie zapisaniu zatwierdzenia. Plany floty oraz local-sync zachowują swoje zweryfikowane dopuszczenie pomiędzy wywołaniami.

Zastosowanie dopuszczenia wykorzystuje kontrole rewizji typu compare-and-set z dziennika operacji kopii zapasowych. Zakończona, zweryfikowana próba jest obserwowana bez ponownego odtwarzania. Nowa próba lub zmieniona aktywna rewizja wymagają nowego planu. Po opróżnieniu ruchu kontroler zamraża swój punkt kontrolny i porównuje z weryfikacją rejestr, efektywne definicje, rozwiązane deklaracje infrastruktury i natywne identyfikatory, środowisko wykonania, uprawnienie właściciela oraz inwentarz aplikacji. Kandydat sprawdza infrastrukturę natywną względem dokładnie tego zamrożonego punktu kontrolnego przed wycofaniem poprzedniej instancji. Utracone potwierdzenie etapu prepare nie jest ponawiane: przed kontynuowaniem należy sprawdzić pierwotny bilet oraz punkt kontrolny.

## Pierwsze przejście {#first-transition}

Przed zaplanowaniem aktualizacji uruchom `omnitron backend status --json`. Wartość `mode: coupled` oznacza, że workery są bezpośrednio powiązane z backendem jako procesem nadrzędnym. Takich działających rozwidleń (forks) i wątków nie można przenieść do innego procesu nadrzędnego bez zmiany ich cyklu życia. **Pierwsze przejście wymaga jednego kontrolowanego restartu aplikacji.** Polecenie aktualizacji odrzuci starszego demona jeszcze przed opróżnieniem kolejki lub zatrzymaniem czegokolwiek.

W trakcie zatwierdzonego okna serwisowego zachowaj bieżącą konfigurację, rejestracje projektów, wykaz działających zasobów oraz poprzednią kompilację. Scal poniższe ustawienia z istniejącą konfiguracją demona; nie zastępuj jego ustawień uwierzytelniania ani dostępu:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Katalog musi należeć do użytkownika demona, mieć uprawnienia `0700` oraz ścieżkę wystarczająco krótką dla gniazd Uniksa (najdłuższa wygenerowana ścieżka gniazda musi zmieścić się w 100 bajtach). Punkty kontrolne i gniazda używają uprawnień `0600`. Konfiguracja musi być serializowalna; wykonywalne hooki powinny znajdować się w modułach startowych (bootstrap) aplikacji.

Zacznij od zapieczętowanego artefaktu backendu i zweryfikuj stan zdrowia aplikacji, gotowość, identyfikatory PID procesów potomnych, przynależność do puli oraz integralność zarejestrowanego środowiska uruchomieniowego. Workery uruchamiane przez moduł startowy aplikacji korzystają z zainstalowanego w tej aplikacji adaptera Omnitron oraz instancji Titan, zachowując tożsamość DI niezależnie od drzewa zależności backendu. Niezgodny lub brakujący adapter zostanie odrzucony jawnym błędem.

## Budowanie i pieczętowanie {#build-and-seal}

Buduj i testuj w osobnym klonie roboczym lub katalogu przejściowym. Nigdy nie przebudowuj zależności pod działającą aplikacją. Drzewo źródeł musi być czyste, a backend musi zawierać poprawny plik `BUILD.json`.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Narzędzie pieczętujące kopiuje zainstalowane domknięcie zależności uruchomieniowych oraz bieżący plik wykonywalny Node do nowego drzewa należącego do konta instancji, przepisuje dowiązania pakietów wewnątrz artefaktu i zapisuje skróty plików w `RUNTIME.json`. Nie wykonuje żadnych skryptów instalacyjnych, aktualizacji pakietów ani operacji sieciowych. Opcjonalne argumenty `package=compiled-package-directory` wskazują jawnie zbudowane pakiety obszaru roboczego; ich wersje muszą być zgodne z zainstalowanym grafem zależności. Zachowaj bieżący zapieczętowany artefakt na potrzeby wycofania zmian (rollback). Jeśli pakiet zawiera Console, jego kompletny wynik budowania musi znajdować się w `webapp/dist/index.html`; niekompletny katalog `webapp` jest odrzucany. Pakiety bez interfejsu (headless) pomijają ten katalog. Dołącz frontend przed zapieczętowaniem zamiast modyfikować już zainstalowany artefakt.

Podczas uruchamiania tego wydania używaj pliku wykonywalnego Node oraz CLI z tego artefaktu:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Stała instalacja i zimny start {#permanent-installation-and-cold-start}

Polecenie `backend upgrade` instaluje zarówno wydanie kandydujące, jak i wydanie zapasowe (rollback) w trwałym magazynie instancji przed opróżnieniem backendu. Każdy katalog jest adresowany pełnym skrótem SHA-256 w `$OMNITRON_HOME/runtime/releases/`. Kopiowanie nigdy nie przenosi ani nie nadpisuje działającego wydania. Skopiowany plik wykonywalny Node, backend oraz domknięcie zależności są ponownie weryfikowane przed publikacją i uruchomieniem; istniejący katalog o innej zawartości zostaje odrzucony.

Selektor startowy jest przechowywany transakcyjnie w `runtime/state.db` z wykorzystaniem istniejącego magazynu stanu demona i pełną trwałością SQLite. Zapisuje on bieżące wydanie, poprzednie wydanie, rewizję selektora oraz osobno przypięte wydanie programu uruchamiającego (launcher). Wyłączna dzierżawa instalacyjna zapobiega równoczesnemu działaniu procesów aktualizujących lub selektorów; dzierżawę po nieżyjącym instalatorze można odzyskać. Zimny start współdzieli tę dzierżawę do momentu zainicjowania demona, co eliminuje wyścig między wyborem wersji a plikiem PID.

Po pierwszej udanej aktualizacji używaj stabilnego punktu wejścia:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Dla innej wartości `OMNITRON_HOME` program uruchamiający znajduje się w katalogu `runtime/bin` tej instancji i zachowuje jej ścieżkę. Podąża on za wybranym wydaniem i korzysta z właściwego dla niego pliku Node. Standardowe ścieżki uruchamiania w tle (detached) i na pierwszym planie (foreground) również respektują selektor. Brakujący, zmodyfikowany lub niezgodny wybrany artefakt powoduje błąd, nigdy niejawny powrót do katalogu źródłowego.

Uruchomienie na pierwszym planie zwalnia dzierżawę instalacyjną po inicjalizacji, utrzymując proces demona przy życiu. Program uruchamiający przekazujący sterowanie do wybranego środowiska uruchomieniowego czeka na ten proces i zachowuje jego kod wyjścia. Kwalifikacja natywnego CLI obejmuje uruchomienie w tle, zainstalowane uruchomienie na pierwszym planie oraz przekazanie z innego środowiska uruchomieniowego, w tym zamykanie przez RPC i ponowne wywołanie wobec już działającego demona.

Aby przygotować instalację, gdy backend i właściciel wykonania (execution owner) są zatrzymani:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

Polecenie `install` wykonuje wyłącznie kopiowanie i weryfikację. Polecenie `select` odrzuca działający backend lub właściciela wykonania, niedokończoną aktywację oraz niezgodne przejście migracji. Dla działającej instalacji rezydentnej użyj `upgrade`. Wybór wydania nie odtwarza starego punktu kontrolnego przekazania (handoff checkpoint): zwykły zimny start odczytuje bieżący rejestr projektów oraz konfigurację. Żywy właściciel wykonania z istniejącymi aplikacjami nadal wymaga zweryfikowanego odzyskiwania zamiast uzgadniania przy starcie.

Intencja aktywacji jest trwale zapisywana przed wycofaniem starego procesu; selektor zatwierdza zmianę dopiero po sprawdzeniu publicznej gotowości i tożsamości aplikacji. Jeśli koordynator ulegnie awarii lub publikacja się nie powiedzie, niedokończona aktywacja blokuje zimny start. Polecenie `backend recover` potrafi zweryfikować i potwierdzić gotowego już następcę bez uruchamiania drugiego kontrolera; w przeciwnym razie przywraca zweryfikowane wydanie zapasowe po udowodnieniu, że backend nie działa, a wykaz zasobów właściciela wykonania pozostaje niezmieniony. Diagnostyka administracyjna i odzyskiwanie pozostają w tym stanie dostępne poprzez stabilny program uruchamiający. Po udanej aktywacji sprawdzone wydanie administracyjne staje się bazą startową odzyskiwania; nieudany kandydat nie może go zastąpić. Późniejsze wycofanie do starszego wydania zachowuje to sprawne wydanie administracyjne.

Plik `execution/active-backend.json` pozostaje potwierdzeniem diagnostycznym. Selektorem startowym jest baza danych instalacji. Nie ma automatycznego usuwania wydań: należy zachować wydanie wybrane, zapasowe i programu uruchamiającego oraz każdy artefakt wciąż używany przez właściciela wykonania lub aplikację. W szczególności instalacja stałego backendu nie przenosi już działającego właściciela wykonania z jego pierwotnego artefaktu.

## Zastępowanie backendu {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

Flaga `--check` weryfikuje zarówno artefakt kandydujący, jak i zapasowy bez opróżniania kolejki żądań. Aktywacja powtarza weryfikację przed wycofaniem starego procesu. Zmienione pliki migracji bazy danych są domyślnie odrzucane. Zgodne rozszerzenie głównego schematu wymaga osobnego, dokładnego planu opisanego poniżej. Podczas zastępowania następuje również inspekcja istniejącego dziennika migracji za pośrednictwem współdzielonego mechanizmu Kysera z Omnitron przed otwarciem ruchu publicznego. Oczekujące, zmienione lub niezatwierdzone nieznane migracje blokują gotowość; ta kontrola nigdy nie tworzy historii ani nie aplikuje migracji. Starsze rekordy bez sum kontrolnych pozostają jawnie niezweryfikowane przez `omnitron migrate verify --daemon`. Osobne zaaplikowanie migracji nie omija kontroli zgodności artefaktu.

Zastąpienie przebiega według następujących etapów:

1. Odrzuć aktywne sesje SSH, transfery plików, potoki i budowanie wydań. Opróżnij przyjęte wywołania RPC, operacje na właściwościach, zadania Netron oraz uzgadnianie infrastruktury aż do wysłania ich odpowiedzi.
2. Zweryfikuj i zainstaluj artefakty kandydujący oraz zapasowy; sprawdź tożsamość natywnych kontenerów i ich specyfikacje. Zapisz własność projektów, czasy opóźnień ponowień (retry backoff), konfigurację monitorowania oraz tożsamości aplikacji w prywatnym punkcie kontrolnym.
3. Wstrzymaj odpytywanie metryk oraz ocenę alertów. Dokończ zbieranie zleconych próbek z procesów potomnych i zapisz zaakceptowaną partię. Zaczekaj na zakończenie prac alertowych będących już w toku. Po powodzeniu tych kroków zapisz nowe nadanie (grant) kontrolera przed dopuszczeniem jego pierwszej mutacji. Właściciel wykonania sprawdza epokę przy zapisach i potwierdzeniach.
4. Wycofaj wyłącznie usługi backendu. Właściciel wykonania nadal utrzymuje działanie aplikacji i przechwytuje logi.
5. Uruchom kandydata i przejmij istniejącą infrastrukturę. Otwórz publiczne RPC i wznów odpytywanie metryk, gdy kandydat osiągnie gotowość.
6. Zweryfikuj publiczną gotowość, tożsamość właściciela wykonania, epokę, identyfikatory PID aplikacji, czasy uruchomienia oraz liczniki restartów. Dopiero wtedy zakończ wycofywanie.

**Jeśli limit czasu przekazania upłynie przed wycofaniem.** Obsługujący backend wznawia odpytywanie.
Sprawdź `omnitron --json backend installation` pod kątem niedokończonej aktywacji oraz
`omnitron --json status` pod kątem generacji właściciela wykonania i aplikacji.
Polecenie `omnitron --json metrics` pokazuje ostatni zatwierdzony zapis, próbki w kolejce oraz
liczbę próbek odrzuconych w tym procesie.

Obsługujący backend zbudowany z rewizji `0f4b697b` lub nowszej raportuje, na co dokładnie
oczekiwał po upływie 30-sekundowego limitu czasu. Na przykład `child metric sampling` oznacza
oczekujące pobranie próbek, `metric storage flush` oznacza zapis trwały, a
`writing the firing delivery receipt` oznacza zapis do bazy danych po wysłaniu alertu.
Pola `pendingSamples` i `writing` pokazują stan kolejki metryk w danej chwili.
Zapis metryk może zakończyć się w czasie, gdy powiadomienie jest jeszcze dostarczane.
Starsze kompilacje zgłaszały dla wszystkich tych oczekiwań jeden wspólny timeout metryk.

Pula może zastąpić worker po przekazaniu zgodnie ze swoją standardową polityką recyklingu. Najpierw porównaj wykaz zasobów przechwycony w momencie transferu. W przypadku późniejszej zmiany PID dopasuj identyfikator workera w logu właściciela wykonania do powodu recyklingu (na przykład `max_lifetime`) oraz kodu wyjścia.

Nieudany kandydat jest zatrzymywany, a poprzedni artefakt uruchamiany w nowej epoce. Wycofanie nie używa ponownie starego nadania (grant). Niepowodzenie dowiedzenia tożsamości lub zachowania wykazu zasobów zatrzymuje automatyczne odzyskiwanie zamiast zgadywania, które procesy zakończyć lub uruchomić ponownie.

Usługa, która uległa awarii przed utworzeniem kontenera, może przenieść swój stan błędu, gdy natywna inspekcja Docker potwierdzi brak kontenera. Punkt kontrolny wiąże ten brak niezależnie od docelowej usługi i jej błędu; kandydat weryfikuje to ponownie i zachowuje stan błędu. Niedostępny demon Docker nie stanowi dowodu nieobecności. Brak wcześniej obserwowanego kontenera, zmieniona tożsamość lub specyfikacja kontenera albo starszy punkt kontrolny bez takiego dowodu nadal uniemożliwiają transfer. Przekazanie nie naprawia infrastruktury ani nie zmienia stanu uszkodzonej usługi na zdrowy.

### Weryfikacja wcześniejszego potwierdzenia montowań {#historical-mounts}

Niektóre starsze backendy zapisywały montowania w kolejności zwracanej przez Docker.
Podczas przekazania kandydat sprawdza każdy zachowany kontener jednokrotnie. Jeśli
porównanie kanoniczne wykaże różnicę, kandydat może porównać kompletne
wcześniejsze potwierdzenie z tymi samymi obserwacjami w ich pierwotnej kolejności.
Nie może przy tym mieszać formatów porównania między usługami ani próbować alternatywnych kolejności.

Po dopasowaniu monitor korzysta z porównań kanonicznych. Zachowuje pierwotne
zatwierdzenie na potrzeby odzyskiwania i ponownie sprawdza zasoby po powrocie. Jeśli brakuje
wymaganych dowodów, przekazanie zostaje zatrzymane. Zmieniony plik bramy wymaga osobnej
[zatwierdzonej aktualizacji konfiguracji](./releases.md#prepare-gateway). Sam działający
kontener nie jest w stanie udowodnić, jaką konfigurację załadowały jego workery.

## Odzyskiwanie po awarii backendu {#recovery-after-a-backend-crash}

Zapieczętowany rezydujący backend utrzymuje prywatny dziennik odzyskiwania obok gniazda właściciela, w pliku `execution/recovery.db`. Wykorzystuje on ponownie magazyn SQLite demona z ustawieniem `synchronous=FULL`. Przed zmianą ewidencji własności trwale unieważnia poprzedni certyfikat; nieudany zapis powoduje odrzucenie mutacji. Ostatnia migawka pozostaje dostępna prywatnie do celów diagnostycznych, ale nigdy nie jest akceptowana jako bieżący certyfikat odzyskiwania.

Co pięć sekund spokojny backend odczytuje ewidencję właściciela, rejestru projektów i infrastruktury bez drenażu ruchu przychodzącego (ingress), tworzenia kontenerów ani wstrzymywania aplikacji. Publikuje wyłącznie stabilną generację bez niedokończonej mutacji wykonania ani operacji cyklu życia. Aktywne sesje SSH, transfery, potoki i kompilacje uniemożliwiają certyfikację. Niezmienione migawki nie są nadpisywane. `execution.recovery` raportuje `pending`, `ready` lub `unavailable` wraz z przyczyną; oczekująca operacja nie jest awarią kondycji aplikacji.

Uruchom `omnitron backend recover` bez punktu kontrolnego, aby przywrócić backend po awarii na podstawie jego bieżącego certyfikatu. Polecenie odrzuca działający kontroler, niedokończoną aktywację, niezweryfikowany lub inny wybrany artefakt, zewnętrznie zmodyfikowany rejestr projektów, zmienione nadanie właściciela/kontrolera oraz dowolną rozbieżność w zarejestrowanym inwentarzu aplikacji. Przejęcie infrastruktury weryfikuje rzeczywiste specyfikacje kontenerów przed ogłoszeniem gotowości publicznej. Odzyskiwanie uzyskuje świeże nadanie z fencingiem i korzysta z tej samej zwalidowanej ścieżki podmiany co planowana aktualizacja; nigdy nie odtwarza ponownie uruchomienia aplikacji ani migracji.

Awaria podczas mutacji może pozostawić odzyskiwanie bez certyfikacji. Zmieniony inwentarz procesów, w tym restart aplikacji po wystawieniu certyfikatu, również wymaga uzgodnienia (reconciliation) zamiast automatycznego przejęcia. Użyj zaraportowanej przyczyny oraz prywatnego dziennika do zbadania sytuacji; nie zatrzymuj żywego właściciela, aby test przeszedł pomyślnie. Jeśli samo odzyskiwanie zostanie przerwane po przygotowaniu nadania, instalacja środowiska uruchomieniowego zapisuje jawny punkt kontrolny przekazania dla polecenia `omnitron backend recover /absolute/private/handoff-ID.json`.

Dodatkowe ukierunkowane mechanizmy odzyskiwania i aktualizacji:

- **Wycofanie certyfikowanego kandydata:** jeśli kandydat backendu zdążył
  opublikować własny certyfikat odzyskiwania przed niepowodzeniem końcowej
  weryfikacji inwentarza, wykonaj podgląd i zastosuj wycofanie za pomocą
  `omnitron backend recover <checkpoint> --certified-candidate --check` oraz
  `--review <sha256>`.
- **Zimne odzyskiwanie z bieżącego stanu:** po zakończeniu pracy przez
  zrecenzowanego zapisującego w stanie wstrzymania `unconfirmed`, sprawdź
  `omnitron backend installation --recovery` (`userServiceBinding`), a
  następnie przejrzyj odzyskiwanie za pomocą
  `omnitron backend recover --current-state --check` i zastosuj je przez
  `--review <digest>`.
- **Punkt kontrolny guardiana i aktualizacja ze wstępną weryfikacją:**
  przygotuj podmianę guardiana z istniejącego punktu kontrolnego odzyskiwania
  za pomocą
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`
  albo wykonaj aktualizację powiązaną z zapisanym plikiem weryfikacji przez
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Raportowanie postępu i zautomatyzowana lokalna synchronizacja:** ustaw
  `OMNITRON_UPDATE_PROGRESS=1`, aby strumieniować zdarzenia postępu
  rozdzielane znakiem nowej linii na wyjście stderr podczas
  `omnitron --json runtime update`. Przy niezmienionym lokalnym zakresie prac
  rozwojowych użyj `pnpm exec xec update local-auto --status` oraz
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (lub
  `pnpm exec xec host-update` do aktualizacji hosta).
- **Zgodność wycofania dla Studio i Flows:** przed wycofaniem kontrolera do
  starszego zapieczętowanego wydania sprawdź
  `shared/controller-journal-formats.json` (`studioProviders: 1`) oraz opróżnij
  lub odseparuj aktywne tury zespołów Studio, współbieżne sesje adapterów i
  równorzędne transfery przepływów; starszy kontroler sprzed wprowadzenia
  danego formatu dziennika nie może bezpiecznie ponownie otwierać nowszych
  rekordów pokoi ani transferów przepływów.

Sam dziennik nie instaluje nadzorcy systemu operacyjnego ani nie gwarantuje odzyskania po awarii właściciela lub hosta. Tryb nienadzorowany nadal wymaga operatora lub zewnętrznego kontrolera, który wywoła odzyskiwanie po potwierdzeniu, że backend przestał działać.

## Niezależny nadzór systemu operacyjnego {#independent-os-supervision}

Gdy opcja `executionHost.enabled` jest włączona, polecenie `omnitron service install --prepare` zapisuje plan możliwy do przeglądu w katalogu `runtime/supervision-plan` bez zatrzymywania procesów ani ładowania usług systemu operacyjnego. Plan zawiera prywatną konfigurację środowiska uruchomieniowego oraz definicje obu usług. W przypadku działającego backendu przygotowanie wymaga jego bieżącego certyfikatu odzyskiwania i pobiera zmienne środowiskowe z tego procesu. Oczekuje ono do 15 sekund na oczekujący certyfikat, zwalniając pomiędzy próbami dzierżawę instalacji, aby publikujący certyfikat mógł kontynuować pracę. Każda próba powtarza weryfikację dopuszczenia; certyfikat musi odpowiadać zarówno bieżącemu PID backendu, jak i wybranemu środowisku uruchomieniowemu. Przekroczenie limitu czasu oczekiwania zgłasza konkretną odmowę i nie publikuje częściowego planu. To oczekiwanie nigdy nie zatrzymuje procesów ani nie omija walidacji odzyskiwania. Instalacja zachowuje przygotowane środowisko przez czas przerwy, zamiast zastępować je wartościami z powłoki wykonującej instalację. Aktywny, nienadzorowany właściciel nie może zmienić własności usług systemu operacyjnego w miejscu: przed uruchomieniem `omnitron service install` przeprowadź kontrolowane zamknięcie wstępne. Instalacja odmawia wykonania, gdy backend lub właściciel nadal działa, zamiast zatrzymywać je niejawnie.

Domyślny plan przypina obie role do wybranego środowiska uruchomieniowego. Aby przygotować innego zainstalowanego właściciela, użyj polecenia `omnitron service install --prepare --owner-runtime <sha256>`. Standardowy weryfikator artefaktów sprawdza jego opieczętowane bajty, kompatybilność natywną oraz możliwości wykonawcze względem wybranego backendu. Plan zapisuje oba skróty i generuje każdą rolę z jej własnego pliku wykonywalnego; instalacja wymaga zgodności skrótów właściciela i wybranego backendu oraz zakresu usług. Pozwala to na jawnie zakwalifikowaną kombinację odzyskiwania bez edytowania wygenerowanych plików usług. Nie potwierdza to jednak zgodności aplikacji ani schematu danych — należy je zakwalifikować osobno, uwzględniając wszelkie ograniczenia obserwowania źródeł.

Po zatrzymaniu instancji powtórz `omnitron service install --prepare`, aby przejrzeć innego zainstalowanego właściciela lub nowo wybrany backend. Przygotowanie weryfikuje strukturę zapisanego planu, instancję, katalog wykonawczy, zakres usług oraz natywne tożsamości ról. Kopiuje zapisane prywatne środowisko dokładnie tak, jak zostało utrwalone — łącznie z jego sekretami — nawet jeśli powłoka przygotowująca nie ma odpowiednich zmiennych. Nieprawidłowy zapisany rekord jest odrzucany; przygotowanie nie zastępuje go wartościami domyślnymi powłoki. Przejrzyj nowy plan przed instalacją. Instalacja nadal odmawia użycia zmienionego wyboru właściciela lub backendu, dopóki jawne przygotowanie nie zapisze tych powiązań.

Przygotowanie i instalacja współdzielą blokadę operacji środowiska uruchomieniowego. Instalacja wymaga również, aby zadania launchd były wyładowane albo jednostki systemd były nieaktywne i nie miały żadnych zadań w kolejce, a przed zapisaniem aktywnych plików ponownie sprawdza dowody dotyczące procesów. Nieznane wyniki zapytań do systemu operacyjnego powodują odmowę instalacji. W przypadku planowanego okna serwisowego właściciela wymagaj najpierw gotowego certyfikatu odzyskiwania, gotowego guardiana bez oczekujących operacji oraz ustalonego wyboru środowiska uruchomieniowego; certyfikat może stać się gotowy jeszcze przed zakończeniem przekazania.

Na potrzeby okna konserwacyjnego właściciela przejrzyj i zatrzymaj każdy stos aplikacji poleceniem `stack stop <project> <stack> --keep-infrastructure --dry-run`, a następnie wykonaj ten sam tryb z jego skrótem przeglądu. Zachowuje to bazy danych, pamięci podręczne, pozostałe kontenery stosu, własność i wybrane wydania, trwale wyłączając wznawianie aplikacji oraz blokując uruchomienia obserwatorów i procedur odzyskiwania. Przed wyłączeniem natywnych usług właściciela potwierdź zakończenie procesów oraz każde potwierdzenie z poziomu węzła. Nie zastępuj tej operacji pełnym zatrzymaniem stosu, gdy plan wymaga, aby infrastruktura pozostała dostępna. Same zachowane kontenery nie dowodzą bezpieczeństwa odzyskiwania aplikacji ani schematu danych; dokładne wydania i odzyskiwanie domenowe należy zakwalifikować osobno. Po zweryfikowaniu nowego właściciela jawnie uruchom przejrzane wydania i sprawdź ich kondycję. Restart backendu lub właściciela nie może po cichu cofnąć zatrzymania konserwacyjnego.

Właściciel działa w usłudze `dev.omnitron.owner` w systemie macOS lub `omnitron-owner.service` w systemie Linux. Dotychczasowa usługa demona uruchamia guardiana, który jest właścicielem wszystkich generacji backendu. Korzysta on z tych samych funkcji podmiany i certyfikowanego odzyskiwania co interfejs CLI. Aktualizacje i odzyskiwanie z poziomu CLI są delegowane przez jego prywatne gniazdo Unix, dzięki czemu następca uruchomiony z powłoki nie może wymknąć się spod nadzoru systemu operacyjnego. Prywatna tożsamość sterująca wybranego backendu określa katalog główny jego instancji jeszcze przed wyszukaniem nadzorcy; niestandardowe gniazdo publiczne nigdy nie jest przekierowywane do domyślnej instancji powłoki wywołującej. Odzyskiwanie pobiera instancję ze zwalidowanego punktu kontrolnego lub certyfikowanego dziennika i sprawdza jej katalog wykonawczy. Guardian odmawia aktualizacji lub odzyskiwania innej instancji. Żaden publiczny punkt końcowy HTTP nie udostępnia tego gniazda.

Okresowa inspekcja kondycji guardiana nie stanowi operacji operatora. Jedno polecenie może zarezerwować dopuszczenie na czas zakończenia tej inspekcji tylko do odczytu, maksymalnie na dziesięć sekund. Drugie polecenie, aktywne odzyskiwanie lub zamknięcie zostaje odrzucone. Dopuszczenie powtarza testy izolacji przed rozpoczęciem pracy. Polecenie, które przekroczyło limit czasu, nigdy nie jest wykonywane później, a pole `operationPending` uwzględnia zarezerwowane polecenie. Poprawka znajduje się w guardianie: wymiana samego backendu nie zaktualizuje zachowania dopuszczania w starszym guardianie.

Przed zaakceptowaniem nadzorowanego właściciela backend weryfikuje natywne główne numery PID w launchd/systemd, swojego rodzica guardiana oraz — w systemie Linux — oddzielne cgroups właściciela i backendu. Sama konfiguracja ani flagi środowiskowe nie mogą ustanowić izolacji. Punkty wejścia usług weryfikują swój przypięty artefakt przed zaimportowaniem środowiska uruchomieniowego. Kandydaci na backend pozostają w grupie procesów guardiana; właściciel oraz procesy aplikacji pozostają w swojej osobnej usłudze.

Jeśli backend zakończy działanie, guardian przywraca go wyłącznie z certyfikowanego punktu kontrolnego lub zarejestrowanej przerwanej aktywacji. Jeśli guardian zakończy działanie, system operacyjny uruchamia go ponownie i obowiązują te same testy własności. Ponowienia odzyskiwania stosują ograniczone wycofywanie czasowe (backoff) i zachowują przyczynę, gdy stanu nie można udowodnić. Polecenie `omnitron service status` odczytuje diagnostykę guardiana nawet wtedy, gdy backend jest niedostępny; prywatne pliki `execution/supervisor.log`, `supervisor-state.json` oraz `backend-startup.log` dostarczają bazowych dowodów. Działający, niezweryfikowany backend nigdy nie jest automatycznie duplikowany ani zabijany.

Usługa właściciela celowo nie uruchamia się ponownie po awarii w trakcie tego samego rozruchu hosta. Niektóre klasyczne aplikacje używają osobnych grup procesów, więc nowy właściciel nie może zakładać, że wszystkie procesy jego poprzednika zniknęły. Trwałe potwierdzenie rozróżnia czyste zamknięcie, nowy rozruch hosta oraz niepewną własność. Uzgadniaj ocalałe procesy przed odzyskiwaniem właściciela; sama zmiana potwierdzenia nie stanowi uzgodnienia. Standardowe `omnitron down` zatrzymuje zarówno usługi, jak i aplikacje, a `omnitron up` uruchamia je ponownie. Restartowanie przez system operacyjny wyłącznie samego backendu zachowuje aplikacje, gdy dostępny jest certyfikowany punkt kontrolny.

W przypadku zakresu systemowego przygotuj instalację jako właściciel instancji bez uprawnień root za pomocą `omnitron service install --scope system --prepare`, a następnie zleć administratorowi zainstalowanie przejrzanych plików jednostek pod wskazanymi ścieżkami. Jednostki systemowe wskazują to konto jawnie. Nie przygotowuj środowiska uruchomieniowego aplikacji jako root ani nie kopiuj sekretów do dyrektyw środowiskowych jednostek. Prywatny rekord nadzoru zachowuje wymagane wartości zmiennych środowiskowych środowiska uruchomieniowego; definicje jednostek zawierają wyłącznie ścieżkę instancji.

### Migracja istniejącego węzła Linux {#migrating-an-existing-linux-node}

Sprzężony demon jest właścicielem procesów swoich aplikacji. Jego pierwsze przejście na niezależne usługi systemowe wymaga kontrolowanego restartu aplikacji. Kolejne wymiany **backendu** zachowują właściciela, numery PID aplikacji oraz powiązania zależności środowiska uruchomieniowego. Wymiana samego właściciela nadal wymaga okna konserwacyjnego.

Przygotuj opieczętowaną kopię przy użyciu pliku wykonywalnego Node oraz zainstalowanych zależności tego węzła. Przed zatrzymaniem czegokolwiek zweryfikuj jego czytniki rozruchu aplikacji, kondycję operacyjną, uprawnienia prywatnych gniazd, natywną tożsamość nadzorcy oraz zapisane środowisko. Zapisz starą konfigurację, definicje jednostek, rejestracje projektów oraz kopie zapasowe SQLite wykonywane na bieżąco; przygotuj nowe jednostki właściciela/backendu oraz konkretną procedurę wycofania zmian równolegle do działającej instalacji.

Wymiana właściciela wymaga również weryfikacji odzyskiwania aplikacji na zimno w obu kierunkach. Uruchom standardowe dopuszczenie wydania względem rzeczywistych rejestracji projektów, danych wejściowych konfiguracji i wybranych archiwów dla kandydata oraz wersji wycofania. Zachowany uchwyt uruchomienia działającej aplikacji nie dowodzi, że nowy właściciel będzie w stanie załadować jej wydanie po zmianie tych danych wejściowych. Same pomyślne testy przekazania backendu nie kwalifikują takiego odzyskiwania. Rozwiąż rozbieżności deklaracji przed oknem serwisowym; nie pomijaj weryfikacji skrótów podczas odzyskiwania.

Procesy potomne rozruchu oraz pule używają zadeklarowanego dla aplikacji katalogu `cwd`, a w razie jego braku — katalogu projektu. Pliki trwałe powinny trafiać tam lub do jawnie skonfigurowanego katalogu danych, nigdy zaś do opieczętowanego środowiska uruchomieniowego właściciela. Zweryfikuj tę granicę za pomocą rzeczywistych procesów potomnych; niezmieniony skrót pakietu nie usprawiedliwia nieoczekiwanych zapisów w drzewie zainstalowanego środowiska uruchomieniowego.

Zachowaj istniejące konto instancji, katalog domowy oraz powiązania zależności aplikacji. Przeniesienie starszej instalacji należącej do użytkownika root na inne konto stanowi osobną migrację: może wpłynąć na pliki aplikacji, poświadczenia oraz dostęp do kontenerów. Automatyczny przepływ `service install --prepare` w przypadku nowych instalacji systemowych nadal wymaga konta bez uprawnień root. Przejrzana przez administratora migracja istniejącej instancji należącej do użytkownika root musi jawnie zachować tę tożsamość oraz prywatne ścieżki sterujące; nie upoważnia ona do uruchomienia drugiego demona ani współdzielenia gniazd.

W zatwierdzonym oknie serwisowym wyłącz obserwowanie plików, zatrzymaj aplikacje w sposób kontrolowany, potwierdź zakończenie ich procesów, a następnie wycofaj stary demon. Włącz wykonanie rezydentne, wybierz opieczętowane środowisko uruchomieniowe i zainstaluj dwie niezależnie nadzorowane usługi. Uruchom właściciela przed backendem. Przed przejściem do kolejnego węzła potwierdź pierwotny spis aplikacji, kondycję operacyjną, gotowy certyfikat odzyskiwania, oddzielne natywne cgroups oraz trwałe dostarczanie logów.

Zaplanuj osobno uruchomienie procesów oraz gotowość domenową. Procesor strumieniowy może być dostępny online, podczas gdy dopiero odtwarza pełne okno obserwacji; zdrowe połączenie lub działający PID nie świadczą o tym, że jego dane wyjściowe nadają się do użycia. Ustal budżet akceptacji na podstawie rzeczywistych wymagań dotyczących danych obciążenia, opóźnienia rozruchu oraz rytmu próbkowania. Na przykład pięciominutowe okno wejściowe może wymagać kolejnej pełnej minuty na granicy przedziału. Ogólny czterominutowy limit czasu kontroli kondycji wymusiłby zbędne wycofanie zmian i stworzyłby drugą lukę w tym strumieniu wejściowym.

Rejestruj ostatnie oczekujące sprawdzenie, jego przyczynę oraz czas oczekiwania, jaki upłynął. Późniejsze udane połączenie zastępuje w diagnozie wcześniejszy błąd gniazda; nie zgłaszaj tego nieaktualnego błędu, gdy faktyczną blokadą jest kondycja domenowa. Zachowaj pierwotny wynik kontroli kondycji i wstrzymaj zależne dane wyjściowe do czasu jej zaliczenia. Nigdy nie fabrykuj kompletności, nie odtwarzaj pominiętej prognozy ani nie restartuj wielokrotnie zdrowego kolektora, aby usunąć ostrzeżenie o oknie danych. Uwzględnij te same wymagania gotowości podczas weryfikacji wycofania zmian. Jeśli przywrócenie środowiska uruchomieniowego powiodło się, ale gotowość danych jest w toku, zaraportuj te stany osobno i zweryfikuj odzyskiwanie przed zamknięciem wpisu konserwacyjnego.

Wycofanie zmian przywraca własność usług, konfigurację oraz zachowane środowisko uruchomieniowe. Musi ono najpierw dowieść, że nowy właściciel oraz procesy jego aplikacji zostały zatrzymane. Zachowaj nowo zapisane logi, potwierdzenia replikacji oraz dane aplikacji: nie nadpisuj ich migawką SQLite sprzed przejścia. Zachowaj dzienniki środowiska uruchomieniowego oraz wykonania z nieudanego przejścia do celów diagnostycznych.

Zdalne wdrażanie aplikacji rozpoznaje ustabilizowany, opieczętowany, nadzorowany backend po wybranym środowisku uruchomieniowym, natywnym rodzicu guardianie oraz oddzielnych cgroups właściciela i backendu. Nieaktualny wybór lub niedopasowany proces zostaje odrzucony. Sprzężony przepływ pracy `fleet upgrade` odrzuca niezależnie nadzorowany węzeł przed zatrzymaniem lub ponownym powiązaniem jakiejkolwiek aplikacji. Użyj `fleet rollout` dla zarejestrowanych zdalnych nadzorowanych backendów oraz `backend upgrade <sealed-runtime>/packages/0/dist` dla lokalnego nadzorcy. Zachowaj paczki frameworka, do których nadal odwołują się aplikacje.

## Metadane sum kontrolnych dla istniejących migracji {#checksum-metadata-on-existing-migrations}

Dodanie zadeklarowanej sumy kontrolnej do istniejącej migracji proceduralnej nie zmienia
wykonywanej przez nią operacji na schemacie. Wspólne sprawdzenie zgodności, używane
podczas wyboru na zimno oraz wymiany backendu, dopuszcza taką zmianę tylko wtedy, gdy
wszystkie pliki i katalogi migracji pozostają niezmienione, a składnia wykonywalna
rejestru jest identyczna po usunięciu tych literałowych właściwości sum kontrolnych.
Nazwy, kolejność, zaimportowane powiązania `up`/`down` oraz odwołania do migracji SQL
muszą pozostać bez zmian. Wpisy dynamiczne, zmodyfikowane ciała funkcji, hooki,
dodatkowe instrukcje oraz zastąpienie już zadeklarowanej sumy kontrolnej są odrzucane.
Inspekcja parsuje rejestry bez ich importowania i bez wykonywania kodu migracji.

Starszy guardian nadal porównuje cały rejestr bajt po bajcie. CLI kandydata wyjaśnia
to ograniczenie przed rozpoczęciem opróżniania (drainingu). Użyj
[istniejącej procedury aktualizacji guardiana](#updating-the-guardian), aby zainstalować
guardiana z opcją `migrationChecksumMetadata: 1`, zachowując wybrany backend, właściciela
wykonania (execution owner) oraz procesy aplikacji. Następnie powtórz
`backend upgrade --check` oraz zweryfikowane przejście backendu. Nie wymaga to wymiany
właściciela wykonania; inne zmiany możliwości właściciela pozostają osobną operacją
konserwacyjną.

To sprawdzenie zgodności nie przepisuje ani nie przejmuje żadnych wierszy historii
migracji. Historyczne sumy kontrolne o wartości null pozostają nieznane, łącznie z
pierwotnymi czasami ich wykonania. Wycofanie (rollback) do starszego rejestru może
usunąć deklaracje sum kontrolnych, ale nigdy nie usuwa zapisanych sum kontrolnych z bazy
danych. Starsze środowisko uruchomieniowe może nie być w stanie zweryfikować tych
deklaracji; nie wolno tego raportować jako nowego dowodu integralności. Zmiana kodu
SQL lub schematu nadal wymaga osobnego planu schematu opisanego poniżej.

## Zgodne rozszerzanie schematu {#compatible-schema-expansion}

Zmiany schematu i wymiana backendu to dwie osobne operacje. Polecenie `omnitron backend schema prepare` odczytuje bazę danych działającego węzła głównego (master) i zapisuje prywatny plan; polecenie `omnitron backend schema apply` stosuje lub wznawia ten plan pod tą samą blokadą doradczą (advisory lock) Kysera, co zwykłe migracje Omnitron.

Jeśli aktywny launcher jest starszy niż te polecenia, wywołaj zweryfikowanego kandydata bezpośrednio: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Sama instalacja artefaktu nie powoduje jego wyboru ani aktualizacji działającego launchera. Po pomyślnej aktywacji backendu stabilny launcher zaczyna używać wybranego wydania.

Przed przygotowaniem aktywuj pomost zgodności obsługujący protokół rozszerzania schematu w wersji 1, zachowując istniejący rejestr migracji. W przypadku niezależnych usług zaktualizuj guardiana do wydania, które obsługuje plany schematu. Oba kroki zachowują właściciela wykonania oraz procesy aplikacji. Starszy backend bez protokołu zgodności zostaje odrzucony.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Przygotowanie instaluje zapieczętowanego kandydata bez wybierania go ani uruchamiania jako backendu. Od wersji Omnitron 0.4.13 wykorzystuje ten sam świeży przegląd własności co przekazanie backendu: znana, lokalnie posiadana kopia zapasowa może być kontynuowana podczas inspekcji bazy danych. Ten przegląd ani nie przerywa kopii zapasowej, ani nie certyfikuje odzyskiwania. Zastosowanie schematu nadal wymaga aktualnego certyfikatu bezczynności odzyskiwania (idle recovery certificate); samo przygotowanie nie autoryzuje żadnych operacji DDL. Plan identyfikuje pełne skróty obu środowisk uruchomieniowych, instancję, rzeczywistą tożsamość bazy danych i schematu PostgreSQL, niezmienione ciała migracji, uporządkowany rejestr, dokładne nowe sumy kontrolne, bieżącą historię oraz zachowanego właściciela. Nie zawiera hasła do bazy danych. Kwalifikują się wyłącznie migracje jawnie zadeklarowane jako wstecznie zgodne rozszerzenia w zweryfikowanej polityce kandydata. Sama nowa nazwa pliku nie wystarczy. Opublikowana polityka wersji 0.4.13 obejmuje wyniki potwierdzeń replikacji, historię metryk, dzierżawy klastra oraz dopuszczające wartość null rekordy przyjęcia potoku (pipeline admission records). Każdy kandydat deklaruje obsługiwane rozszerzenia w pliku `schema-expansion-policy.ts`. Wycofanie środowiska uruchomieniowego zachowuje dodane kolumny oraz ich dane. Nie może ono uruchamiać destrukcyjnej migracji `down` w celu usunięcia zweryfikowanych żądań ani historii odzyskiwania. Zachowane środowisko uruchomieniowe do wycofania należy zakwalifikować pod kątem rozszerzonego schematu i jego publicznej projekcji DTO.

Zastosowanie ponownie weryfikuje działającą instancję i aktywny wybór. Trwale publikuje dokładne potwierdzenie zgodności **przed** wykonaniem operacji DDL, a następnie ponownie sprawdza historię na zablokowanym połączeniu Kysera. Pozyskanie blokady bazy danych jest ograniczone do pięciu sekund na blokadę, a wykonanie pojedynczych instrukcji do sześćdziesięciu sekund; zablokowana baza danych powoduje błąd, a nie nieograniczone oczekiwanie na schemat. Przerwanie pracy koordynatora może pozostawić zatwierdzony plan: w takim przypadku należy ponownie uruchomić to samo polecenie `apply`. Zatwierdzone rozszerzenia są rozpoznawane po zapisanych sumach kontrolnych i nie są wykonywane ponownie. Niepowiązane zmiany historii, rozbieżności (drift), brakujące definicje lub inna baza danych zatrzymują operację.

Dziennik demona zapisuje teraz nowe sumy kontrolne zawartości w dopuszczającej wartość null kolumnie sumy kontrolnej Kysera. Istniejące nazwy, znaczniki czasu oraz nieznane starsze sumy kontrolne pozostają bez zmian; nie poświadcza to wstecznie starego kodu źródłowego. Inspekcja w trybie tylko do odczytu nigdy nie tworzy tej kolumny. Podczas konfiguracji migracji Kysera dodaje ją, utrzymując swoją istniejącą blokadę. Wdrożony dziennik oraz tożsamość blokady zostają zachowane.

Środowisko zgodności akceptuje przyszłą historię migracji tylko wtedy, gdy prywatne potwierdzenie odpowiada jego własnemu niezmiennemu artefaktowi, pierwotnym ciałom migracji, tożsamości bazy danych oraz każdej zaobserwowanej przyszłej sumie kontrolnej. Obsługuje to również restart na zimno po zatwierdzeniu migracji, jeśli koordynator zakończy działanie przed oznaczeniem planu jako ukończony. Nieznane lub pozbawione sumy kontrolnej przyszłe wiersze są odrzucane. Środowisko zgodności nie może wycofać migracji, których nie jest właścicielem.

W kompilacjach zawierających `d52ccdde` alert **Linux storage degraded** dodaje
migrację PostgreSQL `018_host_storage_alert` na węźle głównym (master) oraz migrację
`002_host_storage_alert` na węzłach SQLite. Przed rozszerzeniem uruchom zgodny
backend, który potrafi odróżnić alerty wygenerowane lokalnie od zdarzeń otrzymanych
z uwierzytelnionego węzła. Omnitron weryfikuje zachowany proces zapisujący oraz dokładne
ciało migracji. Wcześniejsze zdarzenie, którego pochodzenia nie można ustalić, pozostaje
w historii jako niezweryfikowane. Węzeł główny wiąże nowy schemat z obydwoma
zapieczętowanymi środowiskami uruchomieniowymi w swoim lokalnym potwierdzeniu. Węzeł
SQLite stosuje swoją migrację podczas uruchamiania i może powrócić do tego zgodnego
backendu z zachowaniem lokalnej historii.
[Diagnostyka pamięci masowej hosta](./diagnostics.md#host-storage-health)

Aby powrócić do zachowanego pomostu, użyj `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Schemat pozostaje rozszerzony. Zarówno aktualizacja, jak i wycofanie ponownie walidują zastosowany plan oraz bazę danych; `--schema-plan` nie jest ogólnym obejściem sprawdzania zgodności. Zachowaj jego plan, potwierdzenie, indeks potwierdzeń oraz oba zapieczętowane wydania tak długo, jak długo wymagana jest możliwość wycofania.

Od wersji Omnitron 0.4.13 zatrzymana instancja nadzorowana może wybrać zainstalowane środowisko uruchomieniowe na podstawie tych samych zastosowanych dowodów:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Inspekcja bazy danych odbywa się poprzez prywatne środowisko nadzorowane. Pierwotny plik binarny wycofania pozostaje przypięty; poprawiony kandydat musi zachować pełne drzewo migracji węzła głównego oraz węzłów podrzędnych wersji docelowej. Opublikowane zatwierdzenie, tożsamość bazy danych, kolejność w rejestrze, sumy kontrolne i historia są ponownie walidowane. Inspekcja korzysta z sesji PostgreSQL w trybie tylko do odczytu. Nie wiąże się to z żadnym DDL ani nowym zatwierdzeniem. Nadal obowiązują standardowe wymaganie zatrzymanej usługi oraz przegląd infrastruktury. Inne utrwalone formaty, takie jak zweryfikowana nieznana kopia zapasowa, mogą niezależnie zablokować starszy backend, nawet jeśli jego schemat SQL jest zgodny.

Po wycofaniu na poziomie aplikacji rozszerzony schemat addytywny może być już
zatwierdzony. Dla poprawionego kandydata z **identycznymi definicjami migracji**
przygotuj nowe powiązanie na podstawie zachowanego, zastosowanego planu:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Przygotowanie weryfikuje pierwotne zapieczętowane środowiska uruchomieniowe, tożsamość
bazy danych, kolejność w rejestrze, ciała migracji, sumy kontrolne oraz pełną historię
wykonania. Zachowuje ono pierwotną linię bazową; starsze nieznane sumy kontrolne
pozostają nieznane. Zastosowanie nowego powiązania przejmuje tę samą blokadę migracji
i nie wykonuje żadnych operacji DDL, gdy zweryfikowane rozszerzenie jest już kompletne.
Nieukończony plan należy najpierw wznowić; nowa migracja, zmieniona historia lub obce
środowisko uruchomieniowe do wycofania są odrzucane. Pierwotny plan i potwierdzenie
pozostają dostępne na potrzeby audytu i wycofania.

Ten przepływ pracy obejmuje obecnie rozszerzenia bazy PostgreSQL na węźle głównym. Lokalne przejścia SQLite na węzłach, destrukcyjne zmiany schematu, zmiany kolejności oraz modyfikacje wdrożonych ciał migracji wymagają osobnego wdrożenia. Żaden publiczny punkt końcowy Console nie może wykonywać planów schematu ani lokalnych artefaktów.

## Aktualizacja guardiana {#updating-the-guardian}

Polecenie `omnitron backend guardian` obsługuje guardiana niezależnie od wyboru backendu i właściciela wykonania. W przypadku obsługiwanych usług użytkownika oraz kwalifikowanych usług systemowych Linux należących do użytkownika `root` polecenie `omnitron backend guardian prepare` zapisuje plan, a `omnitron backend guardian apply` go stosuje lub wznawia:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Do polecenia `guardian prepare` należy przekazać katalog główny opieczętowanego środowiska uruchomieniowego, a nie jego podkatalog `packages/0/dist`. Ten skompilowany katalog stanowi dane wejściowe dla `backend upgrade`; instalator guardiana odnajduje własne pliki na podstawie manifestu środowiska uruchomieniowego. Zatwierdzone wycofanie (rollback) korzysta z artefaktu zapisanego dla każdej roli osobno, gdy te wydania się różnią.

Należy użyć środowiska uruchomieniowego do celów administracyjnych zapewniającego flagę `--check`. Odczytuje ono przygotowany plan i ponownie weryfikuje wybrany backend, właściciela, inwentarz, oczekujące operacje, natywną jednostkę oraz granicę zatrzymania w systemie Linux bez rozpoczynania przejścia. Przed zatwierdzeniem należy sprawdzić obecność pól `phase: prepared` oraz `checked: true`. Ukończony plan zwraca wcześniejsze potwierdzenie z wartością `checked: false`, co nie stanowi świeżej weryfikacji gotowości. Etap zastosowania przeprowadza te sprawdzenia ponownie w ramach dzierżawy instalacyjnej.

Po przejrzeniu bieżących dowodów zastosuj ten sam plan oddzielnie.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Jeśli zainstalowany program uruchamiający pochodzi sprzed wprowadzenia tych poleceń, wywołaj bezpośrednio plik wykonywalny `node` kandydata oraz `packages/0/dist/cli/omnitron.js`. Przygotowanie weryfikuje i instaluje opieczętowane środowisko wykonawcze do celów administracyjnych, zapisuje załadowany plik jednostki oraz bieżące tożsamości właściciela i aplikacji, a także zapisuje prywatny plan. Nie zatrzymuje ono usług. Zapis ten zawiera pierwotną konfigurację nadzoru oraz jednostkę na potrzeby odzyskiwania; nie należy publikować jego zawartości.

Obsługujący backend dostarcza ścieżkę swojego publicznego gniazda za pośrednictwem uwierzytelnionej prywatnej usługi sterującej. Odczyt tej konfiguracji nie wymaga certyfikatu odzyskiwania. Przy `backupHandoffProtocol: 1` plan zapisuje również dokładne próby kopii zapasowych o lokalnej własności, które przejście może anulować. Przygotowanie oraz `--check` wyłącznie kontrolują te operacje. Operacje odtwarzania, nieznane wyniki oraz operacje bez potwierdzonej lokalnej własności pozostają blokerami.

Etap zastosowania przekazuje zweryfikowane referencje do zwykłego przekazania backendu. Próba, która już się zakończyła, jest obserwowana bez ponownego odtwarzania; nowa lub zmieniona aktywna próba wymaga nowego planu. Po opróżnieniu zatwierdzonych kopii zapasowych backend uzyskuje swój ścisły punkt kontrolny i zapisuje intencję aktywacji. Dopiero wtedy Omnitron zatrzymuje natywne zadanie guardiana w systemie operacyjnym, zastępuje jego jednostkę oraz prywatną konfigurację i uruchamia nowego guardiana. Istniejące wydanie backendu zostaje przywrócone z nową epoką kontrolera. Procesy właściciela i aplikacji pozostają w swoim osobnym zadaniu. Żądania z CLI oraz Console są wstrzymywane na czas przywracania sterowania backendem.

Jeśli odpowiedź z etapu przygotowania zostanie utracona, plan pozostaje w stanie `preparing`. Kontynuacja tego samego planu musi zaobserwować jego pierwotny bilet kontrolera; nigdy nie powtarza niepotwierdzonego przygotowania ani nie wnioskuje o powodzeniu na podstawie braku odpowiedzi.

Pula może zrecyklować workera, gdy plan oczekuje na przegląd. Jeśli sprawdzenie tylko do odczytu odrzuci zmieniony inwentarz przed wycofaniem, przygotuj nowy plan i zweryfikuj jego nowy PID oraz dowody dotyczące inwentarza. Zachowaj stare potwierdzenie. Zmiana po rozpoczęciu przejścia wymaga inspekcji pierwotnej fazy oraz punktu kontrolnego.

Plan jest wznawialny: po przerwaniu pracy koordynatora uruchom to samo polecenie `apply`. Odrzuca ono zmienione jednostki, innego właściciela, zmieniony inwentarz aplikacji lub kolidującą aktywację. Ukończony plan zwraca swoje pierwotne potwierdzenie bez uruchamiania kolejnego procesu; aby sprawdzić bieżący stan, użyj `omnitron backend status`. Aby powrócić do poprzedniego guardiana, przygotuj nowy plan dla jego zachowanego opieczętowanego środowiska uruchomieniowego. Nie jest wykonywana żadna migracja bazy danych, a sprawdzenia zgodności kandydata backendu pozostają w mocy.

Podmiana guardiana obsługuje usługi użytkownika launchd/systemd oraz usługi systemowe Linux należące do użytkownika `root` z załadowaną, niezależnie zatrzymywaną jednostką. W zakresie systemowym przygotowanie sprawdza zainstalowaną jednostkę, jej plik wykonywalny, propagację zatrzymania, hooki oraz pliki drop-in. Etap zastosowania ponownie weryfikuje te właściwości i zachowuje konto jednostki, środowisko oraz katalog roboczy. Przygotuj i przejrzyj osobny plan guardiana dla instalacji pochodzących sprzed wprowadzenia odgrodzonego przekazania floty. Aktualizacja środowiska uruchomieniowego właściciela wykonania nadal wymaga okna serwisowego aplikacji.

W systemie Linux cała grupa cgroup guardiana może zawierać wyłącznie zapisanego guardiana oraz backend, bez zajętych grup potomnych. Odmowa raportuje względną grupę oraz oczekiwane i zaobserwowane identyfikatory PID oddzielnie od zamrożonego lub niejednoznacznego stanu grupy. Kontrola kondycji może na krótko uruchomić inny proces w grupie głównej. Podczas przygotowania Omnitron może odczekać do 1,5 sekundy między pełnymi inspekcjami, gdy oba pierwotne procesy są obecne. Weryfikuje te same czasy życia procesów i akceptuje plan dopiero po opuszczeniu grupy przez dodatkowy proces. Jeśli odmowa się utrzymuje, sprawdź zgłoszone identyfikatory PID. Brakujący proces, zajęta grupa potomna lub niejednoznaczny stan grupy powodują niepowodzenie inspekcji. Przegląd i zastosowanie sprawdzają bieżący zakres natychmiast, w tym przed zatrzymaniem jednostki.

Jądro definiuje `cgroup.procs` jako nieuporządkowany zbiór procesów i podczas odczytu może powtórzyć PID. Czytnik normalizuje kolejność oraz powtórzone wpisy, zachowując rygorystyczne odrzucanie dodatkowych lub brakujących procesów. Czasy życia procesów, tożsamości plików wykonywalnych oraz przynależność do cgroup są niezależnie sprawdzane dwukrotnie; normalizacja nie zwalnia z tych sprawdzeń. Zobacz [interfejs Linux cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Monitor punktu kontrolnego odzyskiwania ponawia próbę zajętej migawki jednokrotnie po 250 ms. Pozwala to uniknąć wielokrotnego próbkowania krótkiego opróżniania metryk w tej samej fazie wspólnego pięciosekundowego okresu. Zajęty właściciel nigdy nie otrzymuje certyfikacji: generacja kontrolera, operacje w toku oraz rewizja własności nadal muszą się zgadzać. Utrzymujący się stan zajętości pozostaje w statusie `pending`, a zatrzymanie monitora anuluje zaplanowaną ponowną próbę.

## Granice zamykania właściciela {#owner-shutdown-boundaries}

Aktualizacja właściciela to operacja serwisowa odrębna od przekazania backendu. Opróżnij aplikacje przez prywatną usługę sterującą właściciela, zweryfikuj zakończenie ich identyfikatorów PID, zażądaj łagodnego zamknięcia właściciela i zaczekaj na jego trwałe czyste potwierdzenie przed wyładowaniem lub podmianą natywnej usługi. Przekroczenie limitu czasu oznacza nieudane przejście; nie uruchamiaj drugiego właściciela ani nie przechodź do kolejnego hosta.

Nowe jednostki właściciela w systemd używają `SendSIGKILL=no` przy zachowaniu własnej cgroup oraz `Restart=no`. Przekroczenie limitu czasu zatrzymania pozostawia nierozwiązane procesy do jawnego odzyskania; nie upoważnia do wymuszonego zabicia. Istniejące zainstalowane jednostki zachowują swoje stare ustawienia do czasu zatwierdzonej aktualizacji jednostki. launchd zachowuje swój skończony limit czasu systemu operacyjnego: zakończ prywatne łagodne zamknięcie przed wyładowaniem jego zadania zamiast ustawiania nieskończonego limitu czasu zamykania systemu.

Właściciel loguje etapy zamykania (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Błędy zatrzymywania aplikacji nie pomijają końcowej próby zakończenia pracy menedżera procesów. Jakiekolwiek niepowodzenie zatrzymania aplikacji, opróżnienia menedżera, zakończenia procesów lub utrwalenia stanu uniemożliwia uzyskanie czystego potwierdzenia; ponowne wywołania zamknięcia zachowują ten nieudany wynik. Natywne czasy życia PID oraz puste grupy procesów nadal muszą zostać zweryfikowane niezależnie. Publiczne wywołanie `stopAll` aplikacji pozostawia menedżera zdatnym do użycia; wyłącznie cykl życia właściciela wykonuje jego końcowe zamknięcie. Zachowaj nieczyste potwierdzenie oraz natywny dziennik. Odzyskiwanie wymaga dowodu dotyczącego zapisanego czasu życia właściciela, zatrzymanego inwentarza aplikacji oraz pustych grup procesów systemu operacyjnego; sama zmiana potwierdzenia nigdy nie jest dowodem. Zachowaj te dowody oraz pierwotne potwierdzenie podczas zapisywania jawnego uzgodnienia.

Jawne uzgadnianie po awarii obsługuje launchd w systemie macOS oraz usługi systemowe systemd w systemie Linux. CLI opieczętowuje natywną obserwację przed oddzielnie zatwierdzonym opróżnieniem, a następnie ponownie ją weryfikuje przed wystawieniem jednorazowego potwierdzenia odbioru. Przygotowanie wymaga udowodnienia, że wszystkie zapisane poprzednie tożsamości właściciela już nie istnieją, oraz braku aktywnego gniazda właściciela. Przetrwały backend/guardian i jego gniazdo pozostają w opieczętowanym inwentarzu; nie uniemożliwiają one przygotowania planu do przeglądu. Muszą one zostać zatrzymane wraz ze wszystkimi zapisanymi procesami i gniazdami aplikacji przed wystawieniem potwierdzenia odbioru. Przygotowanie nigdy nie autoryzuje opróżnienia ani nie uruchamia nowego właściciela. Zastępczy właściciel sprawdza te same dowody pod blokadą jądra o dziedziczonym deskryptorze (`lockf` w systemie macOS, `flock` w systemie Linux). Zakończenie procesu pomocniczego pozostawia blokadę utrzymywaną przez Node; śmierć procesu zwalnia ją bez usuwania nieaktualnych plików blokady. Pierwotne nieczyste potwierdzenie pozostaje nienaruszone, a trwały zapis zużycia zapobiega ponownemu odtworzeniu w przypadku przerwanej publikacji potwierdzenia odbioru.

Dowody w systemie macOS wiążą domenę launchd oraz UUID sesji rozruchowej, tożsamości narodzin PID, zaobserwowanych potomków, zachowane grupy procesów oraz gniazda Unix w katalogu wykonania. Obejmują one także workery inne niż Node. Ogrodzenia hosta i czasu życia procesu współdzielą stabilny identyfikator `kern.bootsessionuuid`; zmiana starszego tekstu `kern.boottime` nigdy nie stanowi dowodu ponownego uruchomienia. Brudne starsze potwierdzenie jest zachowywane i może zostać powiązane z bieżącym UUID wyłącznie przez jawne opieczętowane uzgodnienie. Czyste starsze potwierdzenia zamknięcia zachowują ważność przy zwykłym uruchomieniu; składanie logów zachowuje nieporównywalnych aktywnych starszych pisarzy. Czasy narodzin procesów są zbierane w UTC poprzez jeden wspólny kontrakt tożsamości na potrzeby odzyskiwania logów, natywnych dowodów właściciela oraz koordynacji wdrożeń. Starsza tożsamość oparta na czasie lokalnym pozostaje niejednoznaczna, dopóki jej PID żyje; zmiana strefy czasowej obserwatora nie może dowieść śmierci procesu ani zwolnić ogrodzenia aktualizacji. Nowe plany odzyskiwania w systemie macOS używają protokołu 2, więc wcześniejsze narzędzia odzyskiwania odrzucają je zamiast błędnie interpretować tożsamość UTC. Dla takiego planu użyj bieżącego narzędzia odzyskiwania i właściciela; starszy właściciel wymaga oddzielnie zatwierdzonej zgodnej procedury odzyskiwania. Dzienniki wdrożeń zachowują puste starsze pole narodzin obok kanonicznego czasu życia, dzięki czemu starsze backendy zachowawczo utrzymują aktywnego pisarza podczas wycofania. W przeciwieństwie do linuksowych grup cgroup, grupy procesów nie potrafią ujawnić niezapisanego procesu, który odłączył się i zmienił rodzica przed obserwacją. Dostarcz pełną zapisaną kohortę i przeprowadź niezależny audyt opróżnienia; niepełne natywne obserwacje odrzucają odzyskiwanie. Odzyskiwanie nigdy nie wysyła sygnałów do procesów ani nie przejmuje ich uchwytów. Zobacz [procedurę odzyskiwania w CLI](./cli.md#recover-after-an-execution-owner-crash).

## Zmiana routingu logów właściciela {#changing-owner-log-routing}

Jednostka launchd wygenerowana przez obecnego Omnitrona zachowuje ustrukturyzowane stdout wraz ze stderr; systemd używa natywnego dziennika. Zobacz [dzienniki właściciela i nadzorcy](./observability.md#owner-and-supervisor-journals), aby poznać ścieżki oraz granice retencji. Wcześniej wygenerowane jednostki launchd mogą nadal zawierać `StandardOutPath=/dev/null`.

W przypadku poprawki dotyczącej wyłącznie logowania zachowaj dokładne środowisko uruchomieniowe właściciela, plik wykonywalny Node, argumenty, środowisko oraz politykę restartu. Wykonaj kopię zapasową zainstalowanej jednostki i zmień wyłącznie jej docelowe miejsce stdout. Przygotuj wycofanie przed wyładowaniem zadania: sama zmiana pliku plist na dysku nie naprawia stdout działającego właściciela. Zatrzymaj łagodnie backend i właściciela, zweryfikuj czyste potwierdzenie zamknięcia właściciela, przeładuj poprawione zadanie, a następnie przywróć backend oraz dokładny inwentarz aplikacji. Potwierdź, że nowe rekordy JSON oraz stderr trafiają do miejsca docelowego. Jeśli uruchomienie lub kondycja aplikacji zawiedzie, zatrzymaj łagodnie zadania kandydujące i przeładuj zapisaną jednostkę z tym samym przypiętym środowiskiem uruchomieniowym. Zachowaj bazy danych i dane eksperymentów; nie nadpisuj nowych zapisów nieaktualną migawką bazy danych. Niepewne zamknięcie właściciela wymaga uzgodnienia, a nie automatycznego uruchomienia drugiego właściciela.

## Długo działające klienty RPC {#long-lived-rpc-clients}

Backend ponownie łączy się również z rezydującym właścicielem wykonania po zerwaniu prywatnego gniazda. Każde połączenie ponownie sprawdza własność i uprawnienia gniazda, a następnie weryfikuje tożsamość właściciela przed wysłaniem zachowanych kursorów zdarzeń, potwierdzeń lub mutacji. Inny właściciel nigdy nie jest przejmowany automatycznie. Odpytywanie obserwacji korzysta z własnego transportu z czterosekundowym limitem czasu żądania; powolne żądanie monitorowania nie może gromadzić porzuconych zapytań ani przerywać długo działającej operacji aplikacji. Błąd potwierdzenia zgłasza odrębną diagnostykę niż błąd obserwacji. Oba stany ustępują po pomyślnym zakończeniu odpowiedniej operacji.

Współbieżne żądania obserwacji współdzielą tę samą oczekującą operację. Aktywacja odtwarzania czeka na jej zakończenie, włącznie z utrwaleniem i potwierdzeniem, zamiast kończyć się przedwcześnie tylko dlatego, że trwa już okresowe odpytywanie. Nieudany zapis lub potwierdzenie nadal pozostawia rekordy w dzienniku właściciela i zgłasza diagnostykę dostarczania; samo zakończenie obserwacji nie stanowi dowodu trwałego dostarczenia.

Klienty zwracane przez `createDaemonClient()` oraz klient TCP floty nawiązują ponowne połączenie przy kolejnym wywołaniu po rozłączeniu backendu. Uchwyty usług uzyskane za pomocą `client.service(name)` pozostają użyteczne: każde wywołanie rozwiązuje usługę względem bieżącego połączenia. Netron nadal odpowiada za wykrywanie usług, serializację, zdalne właściwości i transport strumieni.

Wielokrotne lub współbieżne wywołania `Netron.connect(address)` współdzielą jednego trwałego partnera w ramach tej instancji. Jawna podmiana anuluje nieaktualne zaplanowane ponowne połączenie. Oddzielne podmioty lub niezależnie utrzymywane połączenia wymagają osobnych instancji Netron o unikalnych identyfikatorach.

Uzgadnianie połączenia w transporcie binarnym ma ograniczony czas życia. Rozłączenie natychmiast odrzuca niedokończone połączenie; zatrzymanie Netron anuluje oczekujące uzgadniania i liczniki ponownych połączeń. Opóźnione rozłączenie z poprzedniego połączenia nie może usunąć zastępczego partnera o tej samej tożsamości.

Wywołanie, które zostało już wysłane w momencie awarii połączenia, jest natychmiast odrzucane z błędem `TransportLostError` zawierającym jego `pendingPacketId`. Oznacza to nieznany wynik, a nie przekroczenie limitu czasu żądania. **Nigdy nie jest ono odtwarzane automatycznie:** brak odpowiedzi nie dowodzi, że mutacja nie została zatwierdzona. Przed podjęciem decyzji o ponownym wysłaniu należy sprawdzić identyfikator operacji lub bieżący stan. Strumienie na żywo i referencje należące do starego połączenia muszą zostać ponownie otwarte przez ich konsumenta.

Podczas uporządkowanego przekazania nowe żądania i zadania otrzymują jawną odmowę `SHUTTING_DOWN`, podczas gdy przyjęta praca jest dokańczana. Wymuszone rozłączenie nadal może spowodować niedostępność odpowiedzi. Dostarczanie utrwalonych logów i metryk to osobny protokół: dzienniki i kolejki wychodzące zachowują oryginalne identyfikatory do momentu potwierdzenia zatwierdzenia w bazie danych, dzięki czemu utracone potwierdzenia można bezpiecznie odtworzyć. Zobacz [przechwytywanie, utrwalanie i odtwarzanie](./observability.md#capture-persistence-and-replay). Ogólne wywołania RPC, strumienie na żywo oraz dowolne procedury obsługi zdarzeń nie zyskują trwałego dostarczania wskutek ponownego połączenia transportu.

Przed poleganiem na podmianie backendu należy zaktualizować długo działających konsumentów do tego klienta. Aktualizacja backendu nie może zastąpić kodu klienta załadowanego już w innym procesie; starsi konsumenci utrzymujący surowe proxy usługi wymagają osobnego, kontrolowanego restartu ze zaktualizowaną zależnością. Zależność tę należy przypiąć niezależnie od backendu, zwłaszcza w przypadku aplikacji z zarejestrowanymi kontrolami integralności środowiska uruchomieniowego.

## Krótkotrwałe sondy gniazd {#short-lived-socket-probes}

Titan PM sprawdza stare pliki gniazd Unix przed rozważeniem ich usunięcia. Aktywne połączenie pozostaje otwarte do pierwszego powitania serwera, EOF lub ograniczonego limitu czasu 250 ms; jedynie jawny błąd `ECONNREFUSED` na starej, nienależącej do nikogo ścieżce zezwala na usunięcie. Pozwala to uniknąć natychmiastowego zamknięcia tuż przed tym, jak zachowana aplikacja wyśle powitanie podczas uruchamiania backendu.

Netron anuluje również niewysłane powitanie w momencie zamknięcia połączenia i obserwuje wynik zapisu. Oczekiwane zamknięcie przed uzgodnieniem jest zdarzeniem debugowania; błąd zapisu na otwartym połączeniu stanowi błąd z polami `connectionId`, transportem i `phase: handshake`. Nie należy tłumić wszystkich błędów zapisu transportu: nieudane wywołanie RPC aplikacji wymaga własnej oceny dostarczenia.

## Przerwana operacja {#interrupted-operation}

Przed podjęciem działań należy sprawdzić błąd pierwotnego polecenia oraz prywatny katalog wykonania. Nigdy nie należy wypisywać ani publikować zawartości punktów kontrolnych: zawierają one rozwiązaną konfigurację oraz zmienne środowiskowe.

| Stan | Działanie |
| --- | --- |
| Potrzeba odczytu stanu, gdy publiczne RPC nie działa | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` raportuje fazę, `previousAdoptionChecked` oraz `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` lub `unconfirmed`) bez modyfikacji stanu |
| Przygotowano, pierwotny backend jeszcze nie zakończył pracy | `omnitron backend abort /absolute/private/handoff-ID.json` przywraca jego działanie |
| Backend zakończył pracę lub kandydat uległ awarii; żaden backend nie działa | `omnitron backend recover /absolute/private/handoff-ID.json` przywraca poprzedni artefakt ze świeżą epoką |
| Następca jest gotowy, lecz publikacja wyboru została przerwana | `backend recover` weryfikuje jego artefakt, właściciela, epokę i inwentarz, a następnie potwierdza ten istniejący proces |
| Wstrzymanie `prepared` nadzorowanego użytkownika macOS po opublikowaniu `ready` i zakończeniu przez przywrócone źródło | `omnitron --json backend recover --certified-source --check`, a następnie `--review <sha256>`, aby zarchiwizować niepotwierdzone wstrzymanie i autoryzować kontynuację tego samego wydania |
| Znacznik backendu należy do niepowiązanego aktywnego procesu lub pierwotnego aktywnego backendu | Odzyskiwanie odmawia przejęcia; sprawdź proces lub przerwij przygotowanie, które jeszcze się nie wycofało |
| Właściciel uległ awarii, inwentarz uległ zmianie lub punkt kontrolny jest nieaktualny | Automatyczne odzyskiwanie zostaje odrzucone; przed zaplanowaniem prac konserwacyjnych uzgodnij rzeczywisty stan aplikacji |
| Zatwierdzenie dziennika jest niepewne | Odzyskiwanie odczytuje trwałe przyznanie przed przygotowaniem kolejnej epoki |

Punkty kontrolne odzyskiwania opisują konkretną podmianę, a nie stale aktualizowaną kopię zapasową stanu projektu. Nie wolno ich odtwarzać po niepowiązanych zmianach konfiguracji ani aplikacji.

W przypadku nadzorowanych instalacji użytkownika macOS, w których poprzedni backend zakończył działanie, gdy właściciel pozostawał w stanie `prepared`, odzyskiwanie przygotowanego źródła wymaga zastępczego guardiana ogłaszającego `preparedSourceRecoveryProtocol: 1`. Podmiana guardiana weryfikuje zarówno zakończony PID, jak i wyładowany nadzór launchd pomiędzy `bootout` a `bootstrap`, oraz zapisuje `started` przed `bootstrap`, dzięki czemu wznowienie przerwanego kroku nigdy nie wysyła zduplikowanych wywołań `bootout` ani `bootstrap`. W trakcie trwałego wstrzymania guardian anuluje wyłącznie dokładny pierwotny niezatwierdzony bilet i żąda jednego biletu zastępczego z utrwalonym `controllerId`, zamiast ponawiać utracone potwierdzenie.

Podczas weryfikacji odzyskanej infrastruktury przy przekazaniu `preparedSource` zawieszona sonda kondycji Docker z przekroczonym limitem czasu (`exitCode: -1`) może zostać zastąpiona późniejszą pozytywną sondą (`exitCode: 0`) wyłącznie dla identycznego identyfikatora kontenera, `startedAt`, stanu działania/kondycji oraz ściśle rosnących znaczników czasu. Polecenie `omnitron backend installation --recovery` oddziela kontrole środowiska od kontroli zapisującego i raportuje dokładne kategorie `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` lub `missing`). Podczas kontynuacji `--certified-source` rotacja puli workerów jest dozwolona wyłącznie wtedy, gdy przynależność aplikacji, generacje, obserwacje i liczby workerów są zgodne, a przejęcie natywnej infrastruktury przejdzie ponowną weryfikację.

## Diagnostyka i dostęp {#diagnostics-and-access}

`omnitron status --json` zawiera pole `execution`; `omnitron backend status --json` raportuje PID/tożsamość właściciela, epokę kontrolera, fazę, wiek obserwacji oraz blokery. Brak połączenia z właścicielem sprawia, że stan aplikacji jest nieznany. Backend nie wnioskuje o zatrzymaniu aplikacji na podstawie awarii kanału sterowania. `execution.connection` raportuje `connected`, `unavailable` lub `owner-changed`, znacznik czasu ostatniej pomyślnej obserwacji oraz konkretny błąd. Obserwacja starsza niż pięć sekund jest niedostępna jeszcze zanim powróci nieudane żądanie. `omnitron backend status` korzysta z niezależnego punktu końcowego stanu sterowania, jeśli nie można odczytać inwentarza aplikacji. Widok Ustawienia Console → Ogólne wyświetla te same informacje o połączeniu oraz PID guardiana niezależnego nadzoru; jego pasek stanu oznacza zachowane liczby aplikacji jako nieaktualne i niezależnie sprawdza osiągalność backendu.

Gdy zarówno właściciel, jak i backend zawierają `df0cf685`, rutynowe odpytywania stanu oraz kontrole przekazania wymieniają tożsamości procesów, kondycję i kursory zdarzeń. Żądanie ostatnich danych wyjściowych aplikacji odczytuje końcówkę jej wyjścia na żądanie. Podczas aktualizacji kroczącej starszy partner nadal korzysta z pełnego inwentarza. Zwykłe polecenie `omnitron logs` wciąż odczytuje przechwycone rekordy, łącznie z zachowaną historią.

Ograniczony bufor obserwacji na żywo właściciela przechowuje 10 000 zdarzeń. Nie jest to trwałe archiwum logów. Zaktualizowane pary właściciel/backend przechwytują pełne rekordy aplikacji w prywatnym dzienniku SQLite, a następnie potwierdzają dokładne identyfikatory i treść dopiero po zatwierdzeniu w bazie danych i projekcji do pliku. `capture: legacy-owner` identyfikuje starszą nietrwałą ścieżkę, w której komunikaty logów na żywo mogą zostać obcięte do 4096 znaków; sama aktualizacja backendu nie może tego naprawić. Niepotwierdzone obserwacje na żywo mogą zostać odtworzone po podmianie, a przepełnienie bufora pozostaje widoczną diagnostyką. Aby ocenić trwałe dostarczanie niezależnie od bufora na żywo, użyj [statusu pozyskiwania danych](./observability.md#interpreting-diagnostics) oraz potwierdzeń replikacji.

Stan backendu mogą odczytywać role obserwatora, operatora i administratora będące użytkownikami, a także jawna tożsamość obserwatora sieci mesh. Aktywacja artefaktu wymaga lokalnego gniazda Unix administratora. Administratorzy HTTP nie mogą uzyskać tego prywatnego adresu sterowania. Netron egzekwuje politykę metod dla tożsamości wywołującego. Lokalne CLI używa autoryzowanej przez system operacyjny tożsamości administratora w gnieździe Unix. Console korzysta z zalogowanego konta przez HTTP i WebSocket. Ścieżki wykonywalnych artefaktów są akceptowane wyłącznie przez lokalny interfejs administracyjny.

Lokalna topologia aplikacji pozostaje u właściciela. Publiczne transporty backendu nawiązują ponowne połączenie w trakcie aktualizacji. Bezpośredni zewnętrzni konsumenci usług aplikacji udostępnianych w dawnym transporcie Netron demona nie są automatycznie przekierowywani do właściciela; należy zweryfikować te integracje przed włączeniem rezydującego wykonania.

`OMNITRON_HOME=/absolute/instance` wybiera odizolowany katalog stanu demona na potrzeby testów lub oddzielnie skonfigurowanej instancji. Kontenery Console mają nazwę oraz etykietę własności specyficzną dla instancji; domyślna instancja zachowuje nazwę `omnitron-nginx`. Starszy kontener musi wykazać własność poprzez zamontowaną konfigurację, zanim będzie można go zastąpić lub zatrzymać. Zamknięcie instancji bez włączonej usługi Console nigdy nie usuwa kontenera Console. Ścieżki aplikacji i infrastruktura stosu nie są przemapowywane; nadal wymagane są odrębne nasłuchy i konfiguracja infrastruktury. Nie należy zmieniać zmiennej `HOME` powłoki w celu odizolowania demona.

## Aktualizacja floty zarządzanych backendów {#upgrade-a-fleet-of-managed-backends}

Samodzielny kontroler może dystrybuować i aktywować backend Omnitron na maksymalnie
128 zarejestrowanych zdalnych serwerach Linux z niezależnym nadzorem systemd. Wszystkie
serwery docelowe muszą mieć przypięty klucz hosta SSH, zdrowego właściciela wykonania oraz guardiana
rozgłaszającego `kernelHandoff@1`. Kontroler aktualizuje serwery w żądanej
kolejności i weryfikuje każde przekazanie przed nawiązaniem połączenia z kolejnym serwerem w celu aktywacji.
Procesy aplikacji pozostają przy swoim dotychczasowym właścicielu.

Planowanie aktualizacji floty uruchamia na każdym węźle standardowe polecenie `backend upgrade --check`
kandydata. Dzięki temu CLI, Console oraz aktualizacja lokalna korzystają z tych samych kontraktów właściciela,
poświadczonego zakresu bazy danych oraz reguł zgodności migracji. Samodzielny worker
sprawdza swój rejestr SQLite; kontroler lub dołączony worker sprawdza również
rejestr PostgreSQL. Zgodne metadane sum kontrolnych wymagają guardiana zdolnego do
ich weryfikacji. Rzeczywiste zmiany schematu nadal wymagają osobnego przejścia bazy danych;
mechanizm floty nie aplikuje migracji ani nie omija odmowy guardiana. Nadzorca
ponownie weryfikuje tożsamości kandydata i działającej instancji podczas stosowania przejrzanego planu.

W przypadku starszego guardiana należy przed oknem serwisowym zakwalifikować jego przejście na natywnym systemie Linux.
Uruchom zestaw testowy z repozytorium na odizolowanym hoście natywnym albo użyj przepływu pracy
**Qualify a managed backend handoff**, podając pełne commity wersji obsługującej i kandydującej
oraz dokładną docelową wersję Node. Publikacja w serwisach GitHub i npm nie jest wymagana
do kwalifikacji ze zweryfikowanych źródeł lokalnych. Wynik musi identyfikować dokładne
testowane artefakty oraz role uruchomieniowe; test wyłącznie w kontenerze nie kwalifikuje
natywnego nadzoru usług. Test uruchamia aplikację, zastępuje guardiana,
weryfikuje tożsamość właściciela oraz przeprowadza aktualizację i wycofanie backendu, kontrolując
jednocześnie żądania i logi aplikacji.
Pełny scenariusz natywny najpierw aktualizuje guardiana, a następnie weryfikuje pod tym guardianem wymianę i wycofanie backendu, odzyskiwanie po awarii oraz wycofanie guardiana przy przerwanym działaniu koordynatora. Osobny scenariusz `--backend-only` celowo zachowuje dotychczasowego guardiana i kwalifikuje wyłącznie tę węższą operację.

Ten sam natywny zestaw testowy kwalifikuje również wymianę właściciela wykonania za pomocą
`--owner-roundtrip`. Weryfikuje on, czy przeglądany zakres zawiera dokładnie jego
własną aplikację licznika i żadnych posiadanych kontenerów, a następnie używa zwykłego
zatrzymania stosu powiązanego z sumą kontrolną. Ta sama operacja działa z zachowanym starym backendem
oraz kandydatem; ten zestaw testowy nie kwalifikuje osobnego rozszerzenia zachowania
infrastruktury. Potwierdza czyste zamknięcie starego właściciela, wybiera kandydata
przez publiczne CLI i ponownie uruchamia unikalne testowe usługi systemowe. Stos musi pozostać
zatrzymany aż do jawnego uruchomienia. Zestaw testowy powtarza tę sekwencję dla wycofania,
dokładnie porównuje istniejący dziennik migracji i sprawdza, czy każdy zarejestrowany
proces testowy został zakończony. Dziennik producenta jest porównywany z trwałymi wierszami
logów w SQLite podczas obu zmian właściciela: znaczniki czasu i wielowierszowy tekst muszą się zgadzać,
bez strat ani duplikatów. Każda prywatna usługa właściciela/guardiana w systemie Linux jest ograniczona
do 2 GiB pamięci, jednego CPU i 128 zadań, wliczając jej procesy potomne.
Scenariusz ten wymaga zatrzymania aplikacji w rzeczywistej
instalacji; udane przekazanie backendu nie kwalifikuje wymiany właściciela.

Właściciel wykonania, guardian oraz obsługujący backend mogą korzystać z trzech różnych
środowisk uruchomieniowych. Obserwuj każdą rolę niezależnie i zakwalifikuj dokładną kombinację za pomocą
`--initial-guardian` oraz `--initial-backend`; w przypadku pominięcia oba parametry przyjmują domyślnie artefakt właściciela.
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

Aby przetestować stos deweloperski oraz przypięte wydanie aplikacji w ramach
tej samej wymiany właściciela, dodaj do polecenia flagi `--application-sdk <installed-package>` oraz
`--application-sdk-commit <full-sha>`. Pobierz SHA z
przejrzanego wydania aplikacji. Przed utworzeniem usług zestaw testowy weryfikuje
nazwę zainstalowanego pakietu, znacznik czystej kompilacji oraz commit. Wynik zapisuje
commit frameworka aplikacji obok commitu właściciela wykonania i skrótu artefaktu.
Wspiera to SDK aplikacji wydawane niezależnie od kontrolera.

Używaj zapieczętowanych, jednorazowych artefaktów zbudowanych dla danego hosta i jego dokładnej wersji Node.
Zestaw testowy wykorzystuje odizolowane dane aplikacji oraz unikalne zadania launchd/systemd. System Linux
wymaga uprawnień do tworzenia własnych odizolowanych usług systemowych. Natywna kwalifikacja na GitHubie
obejmuje wymianę i wycofanie właściciela z wybraną wersją poprzednią
oraz kandydującą; osobno wersjonowany obsługujący właściciel nadal wymaga sprawdzenia
dokładnej kombinacji ról przed aktywacją.

W przypadku projektu wymagającego kontrolera MASTER użyj tego samego zestawu testowego z opcjami
`--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root
--master-config /absolute/private-config.json`. Jest to tryb odrębny od
`--owner-roundtrip` i `--backend-only`. Plik JSON musi należeć do użytkownika, być zwykłym plikiem
o uprawnieniach 0600 i zawierać jawne wartości `port` oraz `httpPort`. Przygotuj osobną
bazę danych PostgreSQL na interfejsie loopback i przekaż jej URL w zmiennej `OMNITRON_DATABASE_URL`.
Scenariusz eksportuje funkcję `managedMasterScenario(context)`, używa `context.createClient()`
dla usług publicznych, rejestruje swoje potomne identyfikatory PID za pomocą `context.track(...)` i zwraca
`{ success: true }` dopiero po przejściu wszystkich asercji. Wspólny zestaw testowy zarządza
natywnym cyklem życia właściciela i guardiana oraz sprzątaniem; scenariusz nie może uruchamiać kolejnego
anonimowego demona ani duplikować migracji. Zewnętrzne instancje testowe baz danych i magazynów pozostają
po stronie wywołującego. Jawnie ustawiony uniksowy `DOCKER_HOST` jest przekazywany do
natywnego środowiska uruchomieniowego po wyczyszczeniu konkurencyjnych selektorów kontekstu i TLS Dockera.

Pliki jednostek systemowych zestawu testowego są tworzone na wyłączność i śledzone według tożsamości, zawartości
oraz uprawnień. Sprawdzony plan guardiana autoryzuje wyłącznie jego dokładną wymianę;
proces czyszczenia odrzuca podmieniony plik. Chroni to niepowiązane usługi nawet wtedy, gdy
konfiguracja lub przejście zostaną przerwane. Są to odizolowane narzędzia kwalifikacyjne,
a nie alternatywna ścieżka aktywacji produkcyjnej.

Nieudana sonda dostępności zapisuje swoją fazę przejścia, osobne wyniki oraz czasy trwania dla HTTP i owner-RPC, zwrócone tożsamości procesów oraz opóźnienie pętli zdarzeń obserwatora. Sprawdź zdarzenie `availability-probe-failed` w danych wyjściowych uruchomienia oraz plik `probe-failures.jsonl` w zachowanym katalogu zestawu testowego. Aplikacja zgłasza również powolne zapisy oczekiwanego dowodu w logach zestawu testowego. Zdarzenie `availability-final` oraz zachowany plik `availability-summary.json` przechowują liczniki sond nawet wtedy, gdy późniejsza faza zakończy się niepowodzeniem. Przerwany koordynator zapisuje swoje strumienie stdout, stderr oraz błąd końcowy w pliku `coordinator-result.json`; jego 180-sekundowy budżet punktu kontrolnego obejmuje pełną weryfikację artefaktu. Błąd procesu potomnego jest zgłaszany natychmiast, a nie ponawiany jako oczekiwanie na gotowość. Limity czasu sond HTTP i RPC pozostają niezmienione. Awaria dostępności nadal odrzuca kwalifikację, nawet jeśli przejścia cyklu życia zakończą się powodzeniem; pełne zachowanie logów podlega osobnemu sprawdzeniu.
Do jednorazowej instalacji użyj [procedury przejścia guardiana](#updating-the-guardian).
Przekazanie we flocie rozpoczyna się dopiero wtedy, gdy guardian obsługuje ten
protokół. Pierwszy runtime zarządzający musi zostać zainstalowany przez osobno
zakwalifikowaną ścieżkę natywną, zamiast zlecać starszemu guardianowi wykonanie
nieobsługiwanego przekazania floty.

### Publikacja partii w kontrolerze {#publish-the-batch-to-the-controller}

Zbuduj i zakwalifikuj ten sam czysty commit Gita dla każdej odrębnej architektury Linux
i dokładnej wersji Node występującej we flocie. Zaimportuj zapieczętowane katalogi na
koncie demona kontrolera. Potok wydawniczy może wykonać ten krok raz na
wariant. Kilka serwerów może ponownie wykorzystać jedną kompilację.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Wewnętrzny katalog zapisuje commit źródłowy, platformę docelową i wersję Node,
sumę SHA-256 środowiska uruchomieniowego, sumę SHA-256 skompresowanego archiwum oraz liczbę bajtów. Ponowny import
tej samej kompilacji jest bezpieczny. Inne środowisko uruchomieniowe dla tego samego commitu i celu
wymaga wyjaśnienia rozbieżności kompilacji. Publikator może przyjmować obce
architektury bez uruchamiania zawartego w nich pliku binarnego Node. Tylko lokalny
publikator może podawać ścieżki w systemie plików.

Węzeł odbierający waliduje wpisy archiwum przed rozpakowaniem i przywraca uprawnienia każdego zwalidowanego zwykłego pliku przed weryfikacją skrótu zapieczętowanego środowiska uruchomieniowego. Bity wykonywalności pozostają identyczne nawet wtedy, gdy usługa używa `umask 077`; odbiorca nie zmienia maski dla całego procesu. Specjalne bity trybu, wpisy z prawem zapisu dla grupy lub innych użytkowników, dowiązania wykraczające poza zwalidowaną strukturę archiwum oraz zmiany własności są odrzucane. Dystrybucja nie zmienia wybranego środowiska uruchomieniowego ani nie uruchamia backendu.

### Dystrybucja, przegląd i aktywacja {#distribute-review-and-activate}

W przypadku wdrożenia canary, a następnie produkcyjnego, podstaw rzeczywisty 40-znakowy commit
oraz nazwy zarejestrowanych węzłów. Bez podania argumentów węzłów kontroler wybiera wszystkie
zarejestrowane węzły zdalne w kolejności nazw. Lokalny kontroler ma własną procedurę
przekazania.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

W przypadku zakwalifikowanej partii w zaplanowanym oknie dystrybucję, kwalifikację i
aktywację można zlecić jednym poleceniem.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Z flagą `--stage` kontroler dopasowuje każde obsługujące środowisko uruchomieniowe do dokładnego wariantu
z katalogu, przesyła je przez zarejestrowane połączenie SSH i prosi instalację
docelową o jego weryfikację oraz zapisanie. Etap ten zachowuje aktywny wybór.
Pomiń `--stage`, aby sprawdzić kompilacje już zainstalowane za pomocą
`omnitron backend install <runtime>`. Pojedynczy zablokowany cel uniemożliwia aktywację
całego planu. Pomyślny plan rejestruje dokładny artefakt wycofania,
kandydata, bieżącą rewizję wyboru, PID backendu, właściciela oraz inwentarz aplikacji.
Wiąże również efektywną sumę kontrolną konfiguracji oraz dokładne identyfikatory i rewizje operacji kopii zapasowych.
CLI i Console wyświetlają te uprawnienia do anulowania przed zastosowaniem;
ukończone archiwa kopii zapasowych są zachowywane.

W Console otwórz **Nodes → Managed backend updates → Plan update**. Wybierz commit z katalogu
i wskaż serwery w kolejności canary albo jawnie wybierz **All
registered remote nodes**. Puste zaznaczenie nie autoryzuje całej floty.
Włącz opcję **Stage from controller catalog**, jeśli wymagana jest dystrybucja. Przejrzyj
wyniki dla poszczególnych serwerów i wybierz **Apply reviewed plan**. Parametr `?rollout=<plan-id>` w adresie URL widoku Nodes oraz polecenie `fleet rollout status
<plan-id>` odnoszą się do tej samej utrwalonej operacji. CLI i Console pokazują ogólny
stan partii oraz rezultat dla każdego celu. Jeśli przygotowanie jest zablokowane, sprawdź dany cel w Console lub jego pole `data.targets[].reason` w wyniku polecenia `omnitron --json fleet rollout status <plan-id>`. Pole powodu opisuje test, który zakończył się niepowodzeniem. Przykładowo, jeśli guardian zgłasza operację w toku, sprawdź tę operację przed przygotowaniem nowego planu. Pierwotne potwierdzenie pozostaje dostępne pod swoim identyfikatorem.

Zaawansowany panel pakietu źródłowego przestrzeni roboczej
zgłasza osobną starszą operację.
Po każdym udanym przekazaniu kontroler sprawdza gotowość aplikacji oraz
tożsamość właściciela i przechodzi do kolejnego serwera. Jeśli procedura akceptacyjna
wymaga również przesunięcia znacznika replikacji, pomyślnej transakcji publicznej
lub weryfikacji wyniku przez operatora, użyj jednego planu dla wdrożenia canary.
Zakończ tę kontrolę przed przesłaniem drugiego planu dla pozostałych serwerów.
Sesje administracyjne mogą przygotowywać, uruchamiać i uzgadniać wdrożenie. Dostęp do odczytu
pozwala operatorom i obserwatorom śledzić postępy. Każda operacja na serwerze ponownie weryfikuje
uprawnienia administratora inicjującego działanie.

Prawidłowa rotacja puli może zmienić PID lub sumę kontrolną inwentarza po kwalifikacji.
Jeśli wysyłka się jeszcze nie rozpoczęła, utwórz nowy plan i przejrzyj jego aktualne tożsamości.
Zachowaj pierwotne potwierdzenie do celów audytu. Odmowa z powodu nieaktualnych danych nie jest dowodem na to, że
doszło do aktywacji ani że uruchomiono wycofanie. Po rozpoczęciu wysyłki sprawdź pierwotny
identyfikator. Śledź operację, która nadal trwa, i uzgodnij niepewny wynik
przed utworzeniem kolejnego planu.

Automatyczne odzyskiwanie podąża za potwierdzonym nadaniem kontrolera dla następcy i zachowuje
przejrzaną konfigurację. Jego lista anulowań jest pusta: wycofanie nie może anulować
kopii zapasowych rozpoczętych po pierwotnym przeglądzie. Nowa aktywna próba musi się zakończyć, zanim
wycofanie będzie mogło opróżnić kolejkę. Historyczne plany bez przejrzanego dopuszczenia kopii zapasowych pozostają
czytelne, ale nie można ich aktywować; przygotuj nowy plan zgodny z bieżącym protokołem.

### Wycofanie zaakceptowanego węzła {#reverse-an-accepted-node}

Wycofaj pomyślnie zaakceptowany, sprawnie działający cel przy użyciu nowego identyfikatora planu. Wskaż dokładnie jeden węzeł i użyj jego poprzedniego pełnego commita źródłowego. Zachowane środowisko uruchomieniowe jest już zainstalowane, więc pomiń `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Sprawdź dane JSON przed zastosowaniem zmian. Potwierdź obecność dokładnie jednego gotowego celu oraz niezmienionej tożsamości właściciela i identyfikatora PID. Pole `previous` musi odpowiadać zaakceptowanemu środowisku uruchomieniowemu. Pole `candidate` musi być zgodne z pełnym skrótem SHA-256 zapisanym dla tego węzła w potwierdzeniu wdrożenia w przód. Format JSON udostępnia pełne skróty.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Jeśli gotowość uległa pogorszeniu, zatrzymaj dalsze aktualizacje i sprawdź wybór, właściciela oraz inwentarz. W pierwszej kolejności uzgodnij niepewne potwierdzenie. Uzgadnianie obserwuje wynik bez jego cofania. Odrzucony plan wycofania wymaga osobno zweryfikowanej procedury odzyskiwania z izolacją (fencing).

### Śledzenie partii lub odzyskiwanie przerwanego przekazania {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Planowanie zwraca identyfikator, podczas gdy kwalifikacja trwa dalej. Z flagą `--apply` narzędzie CLI czeka na zakończenie kwalifikacji przed przesłaniem zweryfikowanej tożsamości. Użyj `--json` do automatyzacji oraz `--request-id <uuid>`, gdy wywołujący potrzebuje idempotentnego planowania. Ten sam identyfikator wiąże żądany commit, wybór węzłów oraz opcję stagingu. Zamknięcie klienta po przesłaniu żądania pozostawia zaakceptowane zadania po stronie kontrolera.

W przypadku błędu aktywacji kontroler zatrzymuje wysyłanie zadań do kolejnych węzłów i zapisuje zaobserwowany wynik. Odrzucenie przed wysłaniem pozostawia dotychczasową instancję na miejscu. Cel ze statusem `failed` może opisywać niezmienione pierwotne środowisko uruchomieniowe, identyfikator PID oraz rewizję wyboru. Cel ze statusem `rolled-back` wymaga dowodu aktywacji, po której nastąpił powrót do przypiętego poprzedniego środowiska uruchomieniowego. Sama obecność poprzedniego artefaktu nie dowodzi wycofania zmian.

Potwierdzony kandydat, który nie przeszedł testu gotowości, może zostać przekazany z powrotem, jeśli guardian nadal weryfikuje prawo własności. Węzły, na których operacja wcześniej się powiodła, zachowują swoje zaakceptowane wersje. Partia może więc mieć status `failed`, podczas gdy wcześniejszy cel ma status `succeeded`, a późniejsze cele nigdy nie otrzymały zadania. CLI oraz Console przechowują te wyniki dla poszczególnych celów, w tym autorytatywny wynik uzgadniania, gdy kolejny odczyt jest niedostępny.

Potwierdzenie o statusie `uncertain` po wysłaniu blokuje nowe wdrożenie do czasu, aż uzgadnianie sprawdzi bieżące dowody w działającym systemie. Uzgadnianie obserwuje węzeł bez ponownego odtwarzania przekazania ani naprawiania niesprawnej aplikacji. Jeśli tożsamości nie da się udowodnić, operacja pozostaje niepewna. Po przejrzeniu wyniku końcowego utwórz nowy plan dla wszystkich pozostałych węzłów.

Klastry z wieloma kontrolerami wybieranymi w drodze elekcji wymagają izolacji (fencing) po stronie odbiorcy między liderami; ten przepływ pracy odmawia wysyłki zadań w takiej konfiguracji. Aktualizacja właściciela wykonania, zmiana wersji Node lub zastosowanie zmian schematu wymagają osobno kwalifikowanego przejścia. Lokalny kontener Console podlega procedurze publikacji swojego kontrolera.

### Zachowanie pliku jednostki usługi {#service-unit-file-preservation}

Odzyskiwanie systemd zachowuje właściciela oraz bity uprawnień zweryfikowanego pliku usługi, nawet przy restrykcyjnej masce umask procesu. Zapisuje na wyłączność tymczasowy zwykły plik, opróżnia bufory na dysk, ponownie sprawdza pierwotną tożsamość i zawartość, a następnie atomowo podmienia plik i synchronizuje jego katalog. Dowiązanie symboliczne w którejkolwiek ze ścieżek lub współbieżna modyfikacja powoduje odrzucenie podmiany zamiast podążania za dowiązaniem.
