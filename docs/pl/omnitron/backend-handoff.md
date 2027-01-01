---
id: "pl/omnitron/backend-handoff"
slug: "/pl/docs/omnitron/backend-handoff"
title: "Wymiana backendu"
description: "Wymiana płaszczyzny sterowania przy zachowaniu procesów aplikacji przez rezydującego właściciela."
locale: "pl"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "d50761b98fb312c1"
---

# Wymiana backendu {#backend-replacement}

Wykonanie rezydujące oddziela backend od procesu będącego właścicielem aplikacji. `omnitron backend upgrade` wymienia backend, podczas gdy rezydujący właściciel zachowuje identyfikatory PID aplikacji, pule, lokalne trasy topologii, obserwatory oraz zapis logów na dysku. Żądania CLI i Console są wstrzymywane podczas wymiany i ponownie nawiązują połączenie po jej zakończeniu; nie oznacza to nieprzerwanej dostępności płaszczyzny sterowania.

Wykonanie rezydujące jest w systemach POSIX funkcją opcjonalną (opt-in). Obsługuje działanie nieadministrowane oraz oddzielne usługi systemu operacyjnego dla właściciela wykonania i strażnika backendu. Starszy układ oparty na pojedynczej usłudze jest odrzucany: odłączenie procesu potomnego nie ustanawia niezależnej własności usługi. Wymiana właściciela lub jego środowiska uruchomieniowego Node nadal wymaga okna serwisowego dla aplikacji.

Aby zapoznać się z wizualnym wprowadzeniem do pojęć dotyczących właściciela, strażnika, topologii węzłów oraz terminologii Console, zacznij od [przewodnika po architekturze](./architecture.md).

## Wybór mechanizmu aktualizacji {#choose-the-update-mechanism}

| Cel | Punkt wejścia | Zakres i ograniczenia |
| --- | --- | --- |
| Aktualizacja lokalnego nadzoru, Console i zarejestrowanych stosów | `runtime update prepare` / `apply` | Przegląda pełny plan lokalny i może ponownie uruchomić wymienione w nim aplikacje; zobacz [lokalne aktualizacje środowiska uruchomieniowego](./cli.md#local-runtime-updates). |
| Wymiana lokalnego rezydującego backendu | `backend upgrade <sealed-dist>` przez jego lokalnego nadzorcę | Zachowuje właściciela i procesy aplikacji. Flota nie może aktualizować kontrolera inicjującego operację. |
| Wymiana zdalnych administrowanych backendów | `fleet rollout` lub Console **Węzły → Aktualizacje administrowanego backendu** | Wykorzystuje zapieczętowane kompilacje oraz jedno wspólne, trwałe potwierdzenie w CLI i Console. |
| Inicjalizacja starszego niezależnego strażnika | Natywne `backend guardian prepare` oraz przejrzane `apply` | Oddzielne, zakwalifikowane okno przed użyciem `kernelHandoff@1`. Zachowuje wybrany backend i właściciela. |
| Wymiana pakietu źródeł obszaru roboczego sprzężonego hosta | `fleet upgrade` lub Console **Zaawansowane · aktualizacje pakietu źródeł obszaru roboczego** | Korzysta ze starszego kontraktu host/aplikacja i może ponownie uruchamiać aplikacje. Niezależnie nadzorowane hosty wymagają ścieżki administrowanego backendu. |

Pierwsze przejście ze sprzężonego demona na niezależnego właściciela nadal wymaga okna serwisowego dla aplikacji. Ani plan floty, ani aktualizacja strażnika nie przenoszą własności aplikacji na nowy proces właściciela.

W przypadku lokalnej aktualizacji środowiska uruchomieniowego stan zdrowia każdej aplikacji zarejestrowany przez `prepare` pozostaje minimalnym progiem akceptacji podczas `apply` i końcowej akceptacji. Ponowne sprawdzenie wykazujące gorszy stan zdrowia odrzuca aktualizację przed dopuszczeniem lub zmianami w procesach i pozostawia przejrzany plan nienaruszony. Sama poprawa stanu zdrowia nie zmienia skrótu przeglądu. Kontrole generacji, konfiguracji, ról środowiska uruchomieniowego oraz infrastruktury nadal obowiązują; rotacja workera nadal może unieważnić przejrzaną generację lub inwentarz.

Końcowa akceptacja obejmuje wszystkie role, gotowość aplikacji, obserwacje źródeł, zachowane uruchomienia, Console oraz natywną infrastrukturę w ramach jednego limitu czasu obserwacji. Przejściowa gotowość startowa różni się od konfliktu własności oraz nieznanego wyniku. Przekroczenie limitu czasu lub utrata obserwacji zachowuje niezweryfikowane potwierdzenie; użyj `runtime update reconcile <digest>`, aby zaakceptować w pełni zaobserwowanego obsługującego kandydata bez kolejnego restartu. Informacje o decyzji dotyczącej odzyskiwania i poleceniach znajdziesz w sekcji [lokalne aktualizacje środowiska uruchomieniowego](./cli.md#local-runtime-updates).

Instalacja natywnej usługi kończy się, zanim RPC backendu będzie gotowe. Podczas objętej przeglądem obserwacji uruchamiania polecenie `status` w formacie JSON zgłasza `DAEMON_UNAVAILABLE` oraz ustrukturyzowany stan nieobecności (`stopped`, `stale`, `silent` lub `unknown`). Pierwsze trzy stany pozostają oczekujące w ramach wspólnego limitu czasu; nieznane błędy transportu oraz sprzeczne tożsamości zatrzymują akceptację. Brak RPC nigdy nie jest traktowany jako sukces ani jako pozwolenie na uruchomienie kolejnego właściciela.

Na bieżącej gałęzi `main` zimny start odpowiada za tworzenie Console za pośrednictwem tej samej usługi cyklu życia co jawne polecenia CLI. Przejrzany plan wybiera docelową instancję Console dla aktualizacji oraz dokładnie poprzednią instancję Console dla przywrócenia, również wtedy, gdy tymczasowy backend odzyskiwania ma inną wersję. Wcześniej wyłączona instancja Console pozostaje wyłączona. Aktualizacja środowiska uruchomieniowego obserwuje ten wynik zamiast uruchamiać konkurencyjne polecenie `webapp start`. Ciepłe przekazania backendu zachowują działającą instancję Console. Gdy odzyskiwanie wymaga zasobów Console z innego wydania, procedura zimnego startu musi ogłaszać `coldConsoleProtocol: 1`. Odzyskiwanie weryfikuje tę możliwość oraz zachowany artefakt Console przed zatrzymaniem kandydata; starsza, nieobsługiwana procedura startowa pozostawia potwierdzenie i procesy dostępne do inspekcji.

Odzyskiwanie musi działać również wtedy, gdy backend nigdy nie osiągnął gotowości. `xec update local-stage` buduje i instaluje zapieczętowane CLI naprawcze bez jego wybierania i bez wymagania działającego backendu. To CLI może odtworzyć stan ze starszego, dokładnego potwierdzenia bez aktywowania własnego środowiska uruchomieniowego. W systemie macOS wąska ścieżka odzyskiwania niezależnie weryfikuje pustego, bezczynnego, nieprzypisanego właściciela kandydującego, jego strażnika, wybrany artefakt oraz natywne dowody procesów. Rejestruje tego wycofywanego właściciela przed zatrzymaniem jego usług, a następnie korzysta z przywrócenia przewidzianego w pierwotnym planie. Aktywny backend, aplikacja, worker, oczekująca operacja lub nieznana tożsamość procesu powodują odrzucenie tej ścieżki. Potwierdzenie nigdy nie jest edytowane ręcznie, a standardowe kontrole odzyskiwania dla działającego backendu pozostają w mocy.

Dopuszczenie kopii zapasowych podczas lokalnej aktualizacji podąża za trwałym natywnym potwierdzeniem przez cały proces wymiany backendu i jego przywrócenia. Harmonogramy są wznawiane po utrwaleniu końcowego potwierdzenia, bez osobnego powiadomienia o zwolnieniu. Operacje kopii zapasowych o nieznanym wyniku zachowują swoje rezerwacje zasobów; zakończona aktualizacja środowiska uruchomieniowego ich nie rozstrzyga.

Sprawdź, czy wykonywane narzędzie aktualizacji implementuje ten kontrakt, oraz zweryfikuj niezależnie obserwowane role środowiska uruchomieniowego; samo przygotowanie lub zainstalowanie artefaktu go nie aktywuje.

## Zgodność właściciela {#owner-compatibility}

Zgodna koperta RPC nie oznacza zgodnego zachowania cyklu życia. Zapieczętowany backend deklaruje wymagane kontrakty właściciela; właściciel ogłasza kontrakty, które implementuje. Bieżący kontrakt `stackControl@1` obejmuje trwałą intencję stosu, bariery dopuszczenia oraz potwierdzone zakończenie procesów. Zatrzymywanie stosu i dopuszczanie uruchomień obejmują ten sam pełny prefiks stosu, w tym zachowane aplikacje ze starszymi zagnieżdżonymi nazwami. Obserwacja i odzyskiwanie nie mogą ponownie uruchomić takiej aplikacji, dopóki jej stos nadrzędny jest objęty barierą.

Opcjonalny kontrakt właściciela `executionScopes@1` ponownie wykorzystuje ten trwały mechanizm dla `{ project, stack, application? }`. Prywatne operacje Netron `inspectExecution`, `stopExecution` oraz `enableExecution` wiążą zatrzymanie aplikacji z jej generacją uruchomienia i rewizją stosu nadrzędnego. Bariera potomna przetrwa restart właściciela; włączenie elementu nadrzędnego nie może jej wyczyścić. Wznowienie elementu potomnego wymaga jego zaobserwowanej rewizji intencji. Odzyskiwanie zainstalowanego stosu odrzuca oddzielnie objęty barierą element potomny przed uruchomieniem jakiegokolwiek procesu. Starsi właściciele są odrzucani przed wprowadzeniem zmian w RPC lub stanie odzyskiwania.

Ten kontrakt jest prymitywem właściciela. Publiczna nazwana operacja `stop` nadal steruje bieżącym wykonaniem bez zatwierdzania tej trwałej bariery potomnej; nie wolno jej używać jako gwarancji wykluczenia po odzyskiwaniu przy starcie systemu. Nie ma też w Console ani w CLI selektora do przełączania pojedynczej aplikacji między jej drzewem roboczym a wydaniem. Aktywacja kontraktu wymaga przejścia właściciela, niezależnie od aktualizacji backendu. Przed obniżeniem wersji właściciela jawnie uzgodnij bariery potomne: starszy właściciel ich nie rozumie.

Opcjonalny kontrakt `stoppedStackReconciliation@1` pozwala jawnemu lokalnemu uruchomieniu stosu uzgodnić pełny graf aplikacji zatrzymanego stosu, niezależnie od tego, czy jego źródłem jest wybrane wydanie, czy zarejestrowana konfiguracja deweloperska. Właściciel weryfikuje bieżącą rewizję nadrzędną, każdą zachowaną generację oraz brak aktywnych uchwytów procesów. Unieważnia nieaktualne obserwacje źródeł i wycofuje wyłącznie rejestracje nieobecne w wybranym grafie. Logi, archiwa wydań, infrastruktura i inne stosy pozostają nienaruszone. Zatrzymanie i uzgodnienie współdzielą jedną granicę wykonania w toku; równoległe uruchomienie nie może ponownie otworzyć stosu.

Kontroler zatwierdza swój istniejący wybór wydania w SQLite za trwałą barierą zatrzymania. Nieudany zapis, utracona odpowiedź lub błąd obserwatora pozostawiają stos objęty barierą do inspekcji oraz jawnego ponowienia lub wycofania. Automatyczny start/wznawianie nigdy nie wycofują zachowanych rejestracji. Ten kontrakt jest opcjonalny dla przekazania backendu; starsi właściciele nadal obsługują niezmieniony skład stosu i odrzucają zmianę grafu przed zmianą wyboru przez kontroler. Aktualizacja samego właściciela nadal wymaga okna serwisowego dla aplikacji. Zobacz sekcję o [zmianie aplikacji w lokalnym stosie](./releases.md#changing-a-local-stacks-applications).

Przed zaplanowaniem aktywacji uruchom **CLI kandydata** z poleceniem `backend upgrade <sealed-dist> --check`. Weryfikuje ono tożsamość i kontrakty właściciela wybranej instancji przed delegowaniem zadania do strażnika lub wyciszeniem backendu. Sprawdzenie jest uruchamiane ponownie przed przygotowaniem przekazania, a kandydat niezależnie weryfikuje swojego właściciela przed przejęciem kontroli. Starszy właściciel bez deklaracji możliwości nie może spełnić nowego wymagania. Niezgodność wersji również jest odrzucana; nie zakłada się, że wyższy numer wersji jest wstecznie zgodny.

Polecenie `backend status --json` udostępnia pole `execution.ownerCapabilities`. Brak tego pola oznacza, że backend nie raportuje tych kontraktów; pusty obiekt oznacza, że jego właściciel nie ogłosił żadnego. `handoffSupported: true` opisuje mechanizm transferu, a nie zgodność z każdym przyszłym backendem. Jeśli brakuje wymaganego kontraktu, utrzymaj bieżący backend w działaniu i przygotuj kontrolowane przejście właściciela z inwentarzem aplikacji, budżetami gotowości i planem wycofania. Nigdy nie obchodź odrzucenia przez zastępowanie aktywnych plików ani zmianę ogłaszanej możliwości.

Weryfikacja wstępna kandydata ma 30-sekundowy limit czasu. Błędy zachowują ustrukturyzowany kod `BACKEND_PREFLIGHT_*` wraz ze skrótem środowiska uruchomieniowego, PID procesu potomnego, czasem trwania, ostatnio zgłoszoną fazą ładowania, kodem wyjścia oraz ograniczonym wyjściem stderr. Dane wyjściowe JSON z CLI zachowują te same szczegóły błędów przesyłane przez Netron. Komunikat o postępie ładowania ma charakter wyłącznie diagnostyczny: dopuszczenie nadal wymaga pomyślnej odpowiedzi protokołu. Przekroczenie limitu czasu z fazą `not-reported` oznacza, że nie odebrano żadnego prawidłowego komunikatu o postępie; nie wskazuje to konkretnej przyczyny ani nie uzasadnia aktywacji kandydata.

Aktualizacja na ciepło wymaga `backendHandoffReviewProtocol: 1` po stronie działającego backendu i jego strażnika. `--check --json` zwraca dopuszczenie tylko do odczytu zawierające tożsamość kontrolera, skrót efektywnej konfiguracji oraz dokładne próby kopii zapasowych. Może ono sprawdzić znaną własną kopię zapasową, gdy odzyskiwanie ma stan `pending`; nie publikuje certyfikatu gotowości, nie anuluje prac ani nie autoryzuje wycofania. Nieznane wyniki, operacje przywracania oraz obce operacje nadal blokują przegląd.

Samodzielne polecenie `backend upgrade` jest operacją natychmiastową: uzyskuje świeże dopuszczenie w ramach tego samego wywołania. Oddzielne `--check` służy do inspekcji i nie stanowi zapisanego zatwierdzenia. Plany floty i local-sync zachowują swoje przejrzane dopuszczenie pomiędzy wywołaniami.

Stosowanie dopuszczenia wykorzystuje sprawdzanie rewizji metodą compare-and-set w dzienniku operacji kopii zapasowych. Zakończona, objęta przeglądem próba jest obserwowana bez ponownego odtwarzania. Nowa próba lub zmieniona aktywna rewizja wymagają świeżego planu. Po wyciszeniu kontroler zamraża swój punkt kontrolny i porównuje z przeglądem rejestr, efektywne definicje, rozstrzygnięte deklaracje infrastruktury i natywne identyfikatory, środowisko wykonania, uprawnienie właściciela oraz inwentarz aplikacji. Kandydat sprawdza natywną infrastrukturę względem dokładnie tego zamrożonego punktu kontrolnego przed wycofaniem. Utracone potwierdzenie przygotowania nie jest ponawiane: przed kontynuacją sprawdź pierwotne zgłoszenie i punkt kontrolny.

## Pierwsze przejście {#first-transition}

Przed zaplanowaniem aktualizacji uruchom `omnitron backend status --json`. Wartość `mode: coupled` oznacza, że backend jest bezpośrednim właścicielem swoich workerów. Tych aktywnych procesów potomnych i wątków nie można przenieść do innego procesu nadrzędnego bez zmiany ich cyklu życia. **Pierwsze przejście wymaga jednego kontrolowanego restartu aplikacji.** Polecenie aktualizacji odrzuca starszego daemona przed opróżnieniem bieżących żądań lub zatrzymaniem czegokolwiek.

Podczas zatwierdzonego okna serwisowego zachowaj bieżącą konfigurację, rejestracje projektów, działający inwentarz oraz poprzednią kompilację. Połącz poniższy fragment z istniejącą konfiguracją daemona; nie zastępuj jego ustawień uwierzytelniania ani dostępu:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Katalog musi należeć do użytkownika daemona, mieć uprawnienia `0700` oraz ścieżkę wystarczająco krótką dla gniazd Unix (najdłuższe wygenerowane gniazdo musi zmieścić się w 100 bajtach). Punkty kontrolne i gniazda używają uprawnień `0600`. Konfiguracja musi być serializowalna; wykonywalne hooki powinny znajdować się w modułach rozruchowych aplikacji.

Uruchom system z zapieczętowanego artefaktu backendu i zweryfikuj stan zdrowia aplikacji, gotowość, identyfikatory PID procesów potomnych, przynależność do pul oraz integralność zarejestrowanego środowiska uruchomieniowego. Workery rozruchowe aplikacji korzystają z zainstalowanego w aplikacji adaptera Omnitron i instancji Titan, zachowując tożsamość DI niezależnie od drzewa zależności backendu. Niekompatybilny lub brakujący adapter jest odrzucany z jawnym komunikatem błędu.

## Budowanie i pieczętowanie {#build-and-seal}

Buduj i testuj w osobnej kopii roboczej (checkout) lub katalogu przejściowym (staging). Nigdy nie przebudowuj zależności pod działającą aplikacją. Drzewo źródeł musi być czyste, a backend musi zawierać poprawny plik `BUILD.json`.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Narzędzie zamrażające kopiuje zainstalowane domknięcie zależności uruchomieniowych oraz bieżący plik wykonywalny Node do nowego drzewa należącego do konta instancji, przepisuje dowiązania pakietów wewnątrz artefaktu i zapisuje skróty plików w `RUNTIME.json`. Nie uruchamia żadnych skryptów instalacyjnych, nie aktualizuje pakietów ani nie wykonuje operacji sieciowych. Opcjonalne argumenty `package=compiled-package-directory` wskazują jawnie zbudowane pakiety workspace; ich wersje muszą być zgodne z zainstalowanym grafem zależności. Zachowaj bieżący zapieczętowany artefakt na potrzeby rollbacku. Jeśli pakiet zawiera Console, jego kompletny wynik budowania musi znajdować się w `webapp/dist/index.html`; niekompletny katalog `webapp` jest odrzucany. Pakiety bez interfejsu graficznego (headless) pomijają ten katalog. Dołącz frontend przed pieczętowaniem, zamiast modyfikować już zainstalowany artefakt.

Podczas uruchamiania tego wydania użyj pliku wykonywalnego Node oraz CLI z danego artefaktu:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Trwała instalacja i zimny start {#permanent-installation-and-cold-start}

`backend upgrade` instaluje zarówno kandydata, jak i wersję rollbacku w trwałym magazynie instancji przed opróżnieniem backendu. Każdy katalog jest adresowany swoim pełnym skrótem SHA-256 w `$OMNITRON_HOME/runtime/releases/`. Kopiowanie nigdy nie przenosi ani nie nadpisuje działającego wydania. Skopiowany plik wykonywalny Node, backend oraz domknięcie zależności są ponownie walidowane przed publikacją i uruchomieniem; istniejący katalog o innej zawartości jest odrzucany.

Selektor uruchamiania jest zapisywany transakcyjnie w `runtime/state.db` z użyciem istniejącego magazynu stanu daemona oraz pełnej trwałości SQLite. Przechowuje on bieżące wydanie, poprzednie wydanie, rewizję selektora oraz oddzielnie przypięte wydanie launchera. Wyłączna dzierżawa instalacji zapobiega równoczesnemu działaniu wielu procesów aktualizujących lub selektorów; dzierżawę po martwym instalatorze można odzyskać. Zimny start współdzieli tę dzierżawę do momentu zakończenia inicjalizacji daemona, zamykając warunek wyścigu między wyborem wersji a plikiem PID.

Po pierwszej pomyślnej aktualizacji używaj stabilnego punktu wejścia:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Dla innego `OMNITRON_HOME` launcher znajduje się w katalogu `runtime/bin` tej instancji i zachowuje jej ścieżkę. Podąża za wybranym wydaniem i korzysta z własnego pliku Node tego wydania. Standardowe ścieżki uruchamiania w tle (detached) i na pierwszym planie (foreground) również respektują selektor. Brakujący, zmodyfikowany lub niekompatybilny wybrany artefakt powoduje błąd — nigdy nie następuje niejawny powrót do kopii roboczej źródeł.

Uruchomienie na pierwszym planie zwalnia dzierżawę instalacji po inicjalizacji, utrzymując działający proces daemona. Launcher przekierowujący do wybranego środowiska uruchomieniowego czeka na zakończenie tego procesu i zachowuje jego kod wyjścia. Natywna kwalifikacja CLI obejmuje uruchamianie w tle, zainstalowane uruchamianie na pierwszym planie oraz przekierowanie z innego środowiska uruchomieniowego, w tym zamykanie przez RPC i ponowne wywołanie wobec już działającego daemona.

Aby przygotować instalację, gdy backend i właściciel wykonania są zatrzymani:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` wyłącznie kopiuje i weryfikuje. `select` odrzuca działający backend lub właściciela, niedokończoną aktywację oraz niekompatybilne przejście migracyjne. Dla działającej stałej instalacji używaj `upgrade`. Wybór wydania nie odtwarza starego punktu kontrolnego przekazania: zwykły zimny start odczytuje bieżący rejestr projektów i konfigurację. Aktywny właściciel z istniejącymi aplikacjami nadal wymaga zwalidowanego odzyskiwania zamiast uzgadniania przy starcie.

Intencja aktywacji jest trwale zapisywana przed wycofaniem starego backendu; selektor zatwierdza zmianę dopiero po sprawdzeniu publicznej gotowości oraz tożsamości aplikacji. Jeśli koordynator ulegnie awarii lub publikacja się nie powiedzie, niedokończona aktywacja blokuje zimny start. `backend recover` może zweryfikować i potwierdzić już gotowego następcę bez uruchamiania drugiego kontrolera; w przeciwnym razie przywraca zweryfikowany rollback po potwierdzeniu, że backend jest nieobecny, a inwentarz właściciela nie uległ zmianie. Diagnostyka administracyjna i odzyskiwanie pozostają w tym stanie dostępne poprzez stabilny launcher. Po pomyślnej aktywacji sprawdzone wydanie administracyjne staje się punktem startowym odzyskiwania; nieudany kandydat nie może go zastąpić. Późniejszy rollback do starszej wersji zachowuje to wydanie administracyjne o wymaganych możliwościach.

`execution/active-backend.json` pozostaje potwierdzeniem diagnostycznym. Selektorem uruchamiania jest baza danych instalacji. Nie ma automatycznego usuwania wydań: zachowuj wybrane wydanie, wydanie rollbacku oraz wydanie launchera, a także każdy artefakt nadal używany przez właściciela lub aplikację. W szczególności instalacja trwałego backendu nie przenosi już działającego właściciela z jego oryginalnego artefaktu.

## Wymiana backendu {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

Flaga `--check` waliduje artefakty kandydata i rollbacku bez opróżniania bieżących żądań.
Zawsze gdy istnieje zachowana infrastruktura (w tym zachowane generacje bramy z kopii roboczej projektu),
wymiana weryfikuje możliwość przejęcia **zarówno** przez kandydata, **jak i** przez wersję rollbacku
przed przekazaniem sterowania do istniejącego guardiana, a następnie ponownie względem zamrożonego
punktu kontrolnego przed wycofaniem starego backendu, rozróżniając odmowy kontenera od odmów węzła partnerskiego (peer) za pomocą
typowanych kodów problemów (`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `peer-unverified`, `peer-unhealthy`). Polecenie `omnitron backend select <sha256> --check`
dodatkowo zgłasza `directPairRestartProtocol: 1`, gdy obsługiwana jest bezpośrednia zimna wymiana A→C,
oraz `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) dla
aplikacji obsługiwanych przez kontroler usług użytkownika, które wymagają świeżego dostarczenia lub inspekcji potwierdzenia
przed przełączeniem właściciela. Aktywacja powtarza walidację przed wycofaniem starego backendu. Zmienione pliki migracji bazy danych są domyślnie odrzucane. Kompatybilne rozszerzenie głównego schematu wymaga osobnego, dokładnego planu opisanego poniżej. Wymiana sprawdza również istniejący dziennik migracji za pomocą współdzielonego runnera Kysera platformy Omnitron przed otwarciem publicznego punktu wejścia. Oczekujące, zmienione lub niezatwierdzone nieznane migracje blokują gotowość; to sprawdzenie nigdy nie tworzy historii ani nie wykonuje migracji. Starsze rekordy bez sum kontrolnych pozostają jawnie niezweryfikowane przez `omnitron migrate verify --daemon`. Oddzielne zastosowanie migracji nie omija sprawdzenia kompatybilności artefaktu.

Wymiana przebiega przez następujące granice:

1. Odrzuć aktywne sesje SSH, transfery plików, potoki (pipelines) i budowania wydań. Opróżnij przyjęte wywołania RPC, operacje na właściwościach, zadania Netron oraz uzgadnianie infrastruktury, czekając na ich odpowiedzi.
2. Zweryfikuj i zainstaluj artefakty kandydata oraz rollbacku; zwaliduj natywną tożsamość i specyfikacje kontenerów. Zapisz własność projektów, opóźnienia ponownych prób (backoff), konfigurację monitoringu oraz tożsamości aplikacji w prywatnym punkcie kontrolnym.
3. Wstrzymaj odpytywanie metryk i ocenę alertów. Dokończ zbieranie wszystkich zleconych próbek z procesów potomnych i trwale zapisz przyjętą paczkę. Poczekaj na zakończenie trwających już operacji alertowych. Gdy te kroki zakończą się powodzeniem, zapisz nowe uprawnienie kontrolera przed zezwoleniem na jego pierwszą mutację. Właściciel sprawdza epokę przy zapisach i potwierdzeniach.
4. Wycofaj wyłącznie usługi backendu. Właściciel nadal utrzymuje działające aplikacje i przechwytuje logi.
5. Uruchom kandydata i przejmij istniejącą infrastrukturę. Otwórz publiczne RPC i wznów odpytywanie metryk, gdy kandydat będzie gotowy.
6. Zweryfikuj publiczną gotowość, tożsamość właściciela, epokę, identyfikatory PID aplikacji, czasy uruchomienia i liczniki restartów. Dopiero wtedy zakończ wycofywanie.

**Jeśli przekazanie przekroczy limit czasu przed wycofaniem.** Obsługujący dotąd backend wznawia odpytywanie.
Sprawdź `omnitron --json backend installation` pod kątem niedokończonej aktywacji oraz
`omnitron --json status` pod kątem generacji właściciela i aplikacji.
`omnitron --json metrics` pokazuje ostatni zatwierdzony zapis, kolejkowane próbki oraz
liczbę odrzuconych próbek w tym procesie.

Backend zbudowany z commitu `0f4b697b` lub jego potomka zgłasza, na co czekał
w momencie upływu 30-sekundowego limitu. Na przykład `child metric sampling` wskazuje
oczekujące pobranie, `metric storage flush` oznacza trwały zapis, a
`writing the firing delivery receipt` wskazuje zapis do bazy danych po wysłaniu
alertu. Pola `pendingSamples` i `writing` pokazują stan kolejki metryk w tej chwili.
Zapis metryk może się zakończyć, gdy powiadomienie jest jeszcze dostarczane.
Starsze kompilacje zgłaszały pojedynczy timeout metryk dla wszystkich tych oczekiwań.

Pula może zastąpić workera po przekazaniu zgodnie ze swoją zwykłą polityką recyklingu. Najpierw porównaj inwentarz uchwycony w momencie transferu. W przypadku późniejszej zmiany PID dopasuj identyfikator workera w logu właściciela do przyczyny jego recyklingu (na przykład `max_lifetime`) oraz jego kodu wyjścia.

Nieudany kandydat jest zatrzymywany, a poprzedni artefakt zostaje uruchomiony w ramach nowej epoki. Rollback nie używa ponownie starego uprawnienia. Brak możliwości udowodnienia tożsamości lub zachowania inwentarza zatrzymuje automatyczne odzyskiwanie zamiast zgadywania, które procesy zakończyć lub uruchomić ponownie.

Usługa, która zawiodła przed utworzeniem kontenera, może przekazać swój stan błędu, gdy natywna inspekcja Docker potwierdzi brak kontenera. Punkt kontrolny wiąże tę nieobecność oddzielnie od docelowej usługi i jej błędu; kandydat weryfikuje ją ponownie i zachowuje błąd. Niedostępny daemon Docker nie jest dowodem nieobecności. Brakujący wcześniej zaobserwowany kontener, zmieniona tożsamość lub specyfikacja kontenera albo starszy punkt kontrolny bez tego dowodu nadal blokują transfer. Przekazanie nie naprawia infrastruktury ani nie zmienia stanu uszkodzonej usługi na zdrową.

### Weryfikacja wcześniejszego potwierdzenia montowania {#historical-mounts}

Niektóre starsze backendy zapisywały punkty montowania w kolejności zwracanej przez Docker.
Podczas przekazania kandydat sprawdza każdy zachowany kontener raz. Jeśli
porównanie kanoniczne wykaże różnicę, kandydat może porównać kompletne
wcześniejsze potwierdzenie z tymi samymi obserwacjami w ich oryginalnej kolejności.
Nie może mieszać formatów porównań między usługami ani próbować innych kolejności.

Po uzyskaniu zgodności monitor używa porównań kanonicznych. Zachowuje pierwotne
zatwierdzenie na potrzeby odzyskiwania i ponownie sprawdza zasoby po powrocie. Jeśli brakuje
wymaganych dowodów, przekazanie zostaje zatrzymane. Zmieniony plik bramy wymaga osobnej
[przejrzanej aktualizacji konfiguracji](./releases.md#prepare-gateway). Sam działający
kontener nie jest w stanie udowodnić, jaką konfigurację wczytały jego workery.

## Odzyskiwanie po awarii backendu {#recovery-after-a-backend-crash}

Zapieczętowany backend rezydujący prowadzi prywatny dziennik odzyskiwania obok gniazda właściciela, w pliku `execution/recovery.db`. Ponownie wykorzystuje magazyn SQLite demona z ustawieniem `synchronous=FULL`. Przed zmianą ewidencji własności trwale unieważnia poprzedni certyfikat; nieudany zapis odrzuca mutację. Ostatnia migawka pozostaje prywatnie dostępna do celów diagnostycznych, ale nigdy nie jest akceptowana jako bieżący certyfikat odzyskiwania.

Co pięć sekund backend w stanie spoczynku odczytuje ewidencję właściciela, rejestru projektów i infrastruktury bez opróżniania ruchu wejściowego, udostępniania kontenerów ani wstrzymywania aplikacji. Publikuje wyłącznie stabilną generację bez niedokończonej mutacji wykonania ani operacji cyklu życia. Aktywne sesje SSH, transfery, potoki i kompilacje uniemożliwiają certyfikację. Niezmienione migawki nie są ponownie zapisywane. `execution.recovery` zgłasza stan `pending`, `ready` lub `unavailable` wraz z przyczyną; oczekująca operacja nie oznacza awarii kondycji aplikacji.

Uruchom `omnitron backend recover` bez punktu kontrolnego, aby przywrócić backend po awarii na podstawie bieżącego certyfikatu. Polecenie odrzuca operację, gdy wykryje działający kontroler, niedokończoną aktywację, niezweryfikowany lub inny wybrany artefakt, zmieniony z zewnątrz rejestr projektów, zmienione uprawnienie właściciela/kontrolera lub jakąkolwiek różnicę w zapisanym inwentarzu aplikacji. Przejęcie infrastruktury sprawdza rzeczywiste specyfikacje kontenerów przed zgłoszeniem publicznej gotowości. Odzyskiwanie uzyskuje świeże uprawnienie z mechanizmem fencing (fenced grant) i korzysta z tej samej zwalidowanej ścieżki zastępowania co planowana aktualizacja; nigdy nie ponawia uruchamiania aplikacji ani migracji.

Awaria podczas mutacji może pozostawić odzyskiwanie bez certyfikatu. Zmieniony inwentarz procesów, w tym ponowne uruchomienie aplikacji po wystawieniu certyfikatu, również wymaga uzgodnienia zamiast automatycznego przejęcia. Wykorzystaj zgłoszoną przyczynę oraz prywatny dziennik do analizy problemu; nie zatrzymuj działającego właściciela tylko po to, aby sprawdzenie zakończyło się pomyślnie. Jeśli samo odzyskiwanie zostanie przerwane po przygotowaniu uprawnienia, instalacja środowiska uruchomieniowego zapisuje jawny punkt kontrolny przekazania dla polecenia `omnitron backend recover /absolute/private/handoff-ID.json`.

Dodatkowe ukierunkowane mechanizmy odzyskiwania i aktualizacji:

- **Wycofanie certyfikowanego kandydata:** jeśli kandydujący backend zdążył już opublikować własny certyfikat odzyskiwania przed niepowodzeniem końcowego sprawdzenia inwentarza, podejrzyj i zastosuj wycofanie za pomocą `omnitron backend recover <checkpoint> --certified-candidate --check` oraz `--review <sha256>`.
- **Zimne odzyskiwanie z bieżącego stanu:** po zakończeniu działania zweryfikowanego procesu zapisującego w stanie wstrzymania `unconfirmed`, sprawdź `omnitron backend installation --recovery` (`userServiceBinding`), a następnie zweryfikuj odzyskiwanie poleceniem `omnitron backend recover --current-state --check` i potwierdź przez `--review <digest>`.
- **Punkt kontrolny guardiana i wstępnie sprawdzona aktualizacja:** przygotuj zastąpienie komponentu guardian na podstawie istniejącego punktu kontrolnego odzyskiwania za pomocą `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>` albo wykonaj aktualizację powiązaną z zapisanym plikiem sprawdzenia za pomocą `omnitron backend upgrade <dist> --from-check <file>`.
- **Raportowanie postępu, ponowna walidacja i zautomatyzowana synchronizacja lokalna:** ustaw `OMNITRON_UPDATE_PROGRESS=1`, aby strumieniować zdarzenia postępu oddzielane znakami nowej linii na wyjście stderr podczas wykonywania `omnitron --json runtime update`. Dla niezmienionego lokalnego zakresu deweloperskiego użyj `pnpm exec xec update local-auto --status` oraz `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (czeka do 60 s po każdej stronie na przejściowe certyfikaty odzyskiwania w stanie `pending` z `code: 'execution-busy'` podczas zamykania i uruchamiania), `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>` (`stack revalidate --checkout-restart`) podczas łączenia pomostowego ze starszym lokalnym backendem sprzed wprowadzenia odzyskiwania po restarcie bramy checkout albo `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` do aktualizacji hosta.
- **Zgodność wycofywania dla Studio i Flows:** przed wycofaniem kontrolera do starszego zapieczętowanego wydania sprawdź plik `shared/controller-journal-formats.json` (`studioProviders: 1`) oraz wygaś lub odizoluj (fence) aktywne tury zespołowe w Studio, współbieżne sesje adapterów i równorzędne transfery przepływów; starszy kontroler sprzed danej wersji formatu dziennika nie może bezpiecznie ponownie otworzyć nowszych rekordów pokoi ani transferów przepływów.

Sam dziennik nie instaluje nadzorcy systemu operacyjnego ani nie gwarantuje odzyskiwania po awarii właściciela lub hosta. Tryb nienadzorowany nadal wymaga, aby operator lub zewnętrzny kontroler wywołał odzyskiwanie po wykazaniu, że backend przestał działać.

## Niezależny nadzór systemu operacyjnego {#independent-os-supervision}

Przy włączonym `executionHost.enabled` polecenie `omnitron service install --prepare` zapisuje plan do weryfikacji w katalogu `runtime/supervision-plan` bez zatrzymywania procesów ani ładowania usług systemu operacyjnego. Plan zawiera prywatną konfigurację środowiska uruchomieniowego oraz obie definicje usług. Dla działającego backendu przygotowanie wymaga jego aktualnego certyfikatu odzyskiwania i pobiera środowisko z tego procesu. Czeka do 15 sekund na oczekujący certyfikat, zwalniając dzierżawę instalacji między próbami, aby proces publikujący mógł poczynić postępy. Każda próba powtarza kontrole dopuszczenia; certyfikat musi odpowiadać zarówno bieżącemu identyfikatorowi PID backendu, jak i wybranemu środowisku uruchomieniowemu. Po upływie czasu oczekiwania zgłaszana jest konkretna odmowa i nie jest publikowany żaden częściowy plan. To oczekiwanie nigdy nie zatrzymuje procesów ani nie omija walidacji odzyskiwania. Instalacja zachowuje przygotowane środowisko przez cały czas przerwy zamiast zastępować je wartościami z powłoki wykonującej instalację. Aktywny nienadzorowany właściciel nie może w miejscu zmienić przypisania do usługi systemu operacyjnego: przed wykonaniem `omnitron service install` przeprowadź kontrolowane początkowe zatrzymanie. Instalacja odrzuca działający backend lub właściciela zamiast zatrzymywać je niejawnie.

Domyślny plan przypina obie role do wybranego środowiska uruchomieniowego. Aby przygotować innego zainstalowanego właściciela, użyj `omnitron service install --prepare --owner-runtime <sha256>`. Zwykły weryfikator artefaktów sprawdza jego zapieczętowane bajty, zgodność natywną oraz możliwości wykonawcze względem wybranego backendu. Plan zapisuje oba skróty i generuje definicję każdej roli na podstawie jej własnego pliku wykonywalnego; instalacja wymaga tych samych skrótów właściciela i wybranego backendu oraz tego samego zakresu usług. Pozwala to na użycie jawnie zakwalifikowanej kombinacji odzyskiwania bez edytowania wygenerowanych plików usług. Nie potwierdza to jednak zgodności aplikacji ani schematu danych: te należy zakwalifikować osobno, uwzględniając wszelkie ograniczenia obserwacji źródeł.

Po zatrzymaniu instancji powtórz `omnitron service install --prepare`, aby przejrzeć innego zainstalowanego właściciela lub nowo wybrany backend. Przygotowanie waliduje strukturę zapisanego planu, instancję, katalog wykonawczy, zakres usług oraz natywne tożsamości ról. Kopiuje dokładnie zapisane prywatne środowisko, włącznie z jego sekretami, nawet gdy powłoka przygotowująca nie ma odpowiadających zmiennych. Nieprawidłowy zapisany rekord zostaje odrzucony; przygotowanie nie zastępuje go wartościami domyślnymi powłoki. Przejrzyj nowy plan przed instalacją. Instalacja nadal odrzuca zmieniony wybór właściciela lub backendu, dopóki jawne przygotowanie nie zapisze tych powiązań.

Przygotowanie i instalacja współdzielą blokadę operacji środowiska uruchomieniowego. Instalacja wymaga również, aby zadania launchd były wyładowane albo jednostki systemd były nieaktywne i nie miały żadnych zadań w kolejce, oraz ponownie sprawdza dowody dotyczące procesów przed zapisaniem aktywnych plików. Nieznany wynik zapytania do systemu operacyjnego powoduje odrzucenie instalacji. W przypadku planowanego okna konserwacyjnego właściciela najpierw wymagaj gotowego certyfikatu odzyskiwania, gotowego procesu guardian bez oczekującej operacji oraz ustabilizowanego wyboru środowiska uruchomieniowego; certyfikat może stać się gotowy przed zakończeniem przekazania.

W oknie konserwacyjnym właściciela przejrzyj i zatrzymaj każdy stos aplikacji za pomocą `stack stop <project> <stack> --keep-infrastructure --dry-run`, a następnie wykonaj ten sam tryb z jego skrótem weryfikacyjnym (review digest). Zachowuje to bazy danych, pamięci podręczne, kontenery innych stosów, własność oraz wybrane wydania, jednocześnie trwale wyłączając wznawianie aplikacji oraz blokując uruchamianie obserwatora i odzyskiwania. Przed wyłączeniem natywnych usług właściciela potwierdź zakończenie procesów oraz każde potwierdzenie dla węzła. Nie zastępuj tej operacji pełnym zatrzymaniem stosu, gdy plan wymaga utrzymania dostępności infrastruktury. Same zachowane kontenery nie dowodzą bezpieczeństwa odzyskiwania aplikacji ani schematu danych; dokładne wydania i odzyskiwanie domenowe należy zakwalifikować osobno. Po zweryfikowaniu nowego właściciela jawnie uruchom zweryfikowane wydania i sprawdź ich stan. Restart backendu lub właściciela nie może po cichu cofnąć zatrzymania konserwacyjnego.

Właściciel działa w usłudze `dev.omnitron.owner` w systemie macOS lub `omnitron-owner.service` w systemie Linux. Istniejąca usługa demona uruchamia proces guardian, który jest właścicielem wszystkich generacji backendu. Korzysta on z tych samych funkcji zastępowania i certyfikowanego odzyskiwania co CLI. Aktualizacje i odzyskiwanie wywoływane z CLI są delegowane przez jego prywatne gniazdo Unix, dzięki czemu następca uruchomiony z powłoki nie może wymknąć się spod nadzoru systemu operacyjnego. Prywatna tożsamość sterująca wybranego backendu określa katalog główny jego instancji przed wyszukaniem nadzorcy; niestandardowe gniazdo publiczne nigdy nie jest przekierowywane do domyślnej instancji powłoki wywołującej. Odzyskiwanie pobiera instancję ze zwalidowanego punktu kontrolnego lub certyfikowanego dziennika i sprawdza jej katalog wykonawczy. Guardian odrzuca aktualizację lub odzyskiwanie innej instancji. Żaden publiczny punkt końcowy HTTP nie udostępnia tego gniazda.

Okresowa kontrola stanu guardiana nie stanowi operacji operatora. Jedno polecenie może zarezerwować dopuszczenie na czas zakończenia tej kontroli tylko do odczytu, maksymalnie przez dziesięć sekund. Drugie polecenie, aktywne odzyskiwanie lub wyłączenie zostaje odrzucone. Dopuszczenie powtarza kontrole izolacji przed rozpoczęciem pracy. Polecenie, którego limit czasu upłynął, nigdy nie jest wykonywane później, a pole `operationPending` obejmuje zarezerwowane polecenie. Poprawka znajduje się w guardianie: zastąpienie samego backendu nie może zaktualizować zasad dopuszczania w starszym guardianie.

Przed zaakceptowaniem nadzorowanego właściciela backend weryfikuje natywne główne identyfikatory PID w launchd/systemd, swój proces nadrzędny guardian oraz — w systemie Linux — oddzielne grupy cgroup właściciela i backendu. Sama konfiguracja lub flagi środowiskowe nie mogą ustanowić izolacji. Punkty wejścia usług weryfikują swój przypięty artefakt przed zaimportowaniem środowiska uruchomieniowego. Kandydaci na backend pozostają w grupie procesów guardiana; właściciel i procesy aplikacji pozostają w swojej oddzielnej usłudze.

Jeśli backend przestanie działać, guardian przywraca go wyłącznie z certyfikowanego punktu kontrolnego lub zarejestrowanej przerwanej aktywacji. Jeśli przestanie działać guardian, system operacyjny uruchamia go ponownie i obowiązują te same kontrole własności. Ponowne próby odzyskiwania wykorzystują ograniczone opóźnienie ponawiania (bounded backoff) i zachowują przyczynę, gdy nie można udowodnić stanu. Polecenie `omnitron service status` odczytuje diagnostykę guardiana nawet wtedy, gdy backend jest niedostępny; źródłowych dowodów dostarczają prywatne pliki `execution/supervisor.log`, `supervisor-state.json` oraz `backend-startup.log`. Działający, niezweryfikowany backend nigdy nie jest duplikowany ani automatycznie kończony.

Usługa właściciela celowo nie uruchamia się ponownie po awarii w ramach tego samego rozruchu hosta. Niektóre klasyczne aplikacje korzystają z oddzielnych grup procesów, więc nowy właściciel nie może zakładać, że wszystkie procesy jego poprzednika zniknęły. Trwałe potwierdzenie rozróżnia czyste wyłączenie, nowy rozruch hosta oraz niepewną własność. Przed odzyskiwaniem właściciela uzgodnij wciąż działające procesy; sama zmiana potwierdzenia nie stanowi uzgodnienia. Zwykłe `omnitron down` zatrzymuje obie usługi i aplikacje, a `omnitron up` uruchamia je ponownie. Restarty samego backendu inicjowane przez system operacyjny zachowują aplikacje, gdy dostępny jest certyfikowany punkt kontrolny.

W przypadku zakresu systemowego wykonaj przygotowanie jako właściciel instancji niebędący użytkownikiem root za pomocą `omnitron service install --scope system --prepare`, a następnie zleć administratorowi zainstalowanie zweryfikowanych plików jednostek pod wskazanymi ścieżkami. Jednostki systemowe jawnie wskazują to konto. Nie przygotowuj środowiska uruchomieniowego aplikacji jako root ani nie kopiuj sekretów do dyrektyw środowiskowych jednostek. Prywatny rekord nadzoru przechowuje wymagane wartości środowiska uruchomieniowego; definicje jednostek zawierają wyłącznie ścieżkę instancji.

### Migracja istniejącego węzła Linux {#migrating-an-existing-linux-node}

Sprzężony demon jest właścicielem swoich procesów aplikacji. Jego pierwsze przejście na niezależne usługi systemowe wymaga kontrolowanego restartu aplikacji. Kolejne zastąpienia **backendu** zachowują właściciela, identyfikatory PID aplikacji oraz powiązania zależności środowiska uruchomieniowego. Zastąpienie samego właściciela nadal wymaga okna konserwacyjnego.

Przygotuj zapieczętowaną kopię przy użyciu pliku wykonywalnego Node oraz zainstalowanych zależności tego węzła. Przed zatrzymaniem czegokolwiek zweryfikuj czytniki startowe aplikacji, stan operacyjny, uprawnienia prywatnych gniazd, natywną tożsamość nadzorcy oraz zapisane środowisko. Zapisz starą konfigurację, definicje jednostek, rejestracje projektów oraz kopie zapasowe SQLite wykonane w trybie online; przygotuj nowe jednostki właściciela i backendu oraz konkretną procedurę wycofania zmian obok działającej instalacji.

Zastąpienie właściciela wymaga również testów zimnego odzyskiwania aplikacji w obu kierunkach. Uruchom zwykłe dopuszczenie wydania względem rzeczywistych rejestracji projektów, danych wejściowych konfiguracji oraz wybranych archiwów dla kandydata i wersji wycofania. Zachowany uchwyt uruchomieniowy działającej aplikacji nie dowodzi, że nowy właściciel będzie w stanie załadować jej wydanie po zmianie tych danych wejściowych. Same udane testy przekazania backendu nie kwalifikują tego odzyskiwania. Przed rozpoczęciem okna usuń rozbieżności deklaracji; nie omijaj weryfikacji skrótów podczas odzyskiwania.

Procesy potomne i pule rozruchowe korzystają z zadeklarowanego w aplikacji `cwd`, a w razie jego braku — z katalogu projektu. Pliki trwałe powinny trafiać tam lub do jawnie skonfigurowanego katalogu danych, nigdy do zapieczętowanego środowiska uruchomieniowego właściciela. Zweryfikuj tę granicę przy użyciu rzeczywistych procesów potomnych; niezmieniony skrót pakietu nie usprawiedliwia nieoczekiwanych zapisów w zainstalowanym drzewie środowiska uruchomieniowego.

Zachowaj istniejące konto instancji, katalog domowy oraz powiązania zależności aplikacji. Przeniesienie starszej instalacji należącej do użytkownika root na inne konto stanowi osobną migrację: może wpłynąć na pliki aplikacji, dane uwierzytelniające oraz dostęp do kontenerów. Automatyczny przepływ `service install --prepare` nadal wymaga konta niebędącego kontem root dla nowych instalacji systemowych. Zweryfikowana przez administratora migracja istniejącej instancji należącej do użytkownika root musi jawnie zachować tę tożsamość oraz prywatne ścieżki sterujące; nie uprawnia ona do uruchomienia drugiego demona ani współdzielenia gniazd.

W trakcie zatwierdzonego okna wyłącz obserwowanie zmian w plikach, zatrzymaj aplikacje w sposób kontrolowany, sprawdź, czy ich procesy się zakończyły, a następnie wycofaj starego demona. Włącz wykonanie rezydentne, wybierz zapieczętowane środowisko uruchomieniowe i zainstaluj dwie niezależnie nadzorowane usługi. Uruchom właściciela przed backendem. Przed przejściem do kolejnego węzła potwierdź pierwotny wykaz aplikacji, stan operacyjny, gotowy certyfikat odzyskiwania, oddzielne natywne grupy cgroup oraz trwałe dostarczanie logów.

Planuj uruchamianie procesów oraz gotowość domenową osobno. Procesor strumieni może już działać online podczas odbudowywania pełnego okna obserwacji; sprawne połączenie lub działający PID nie stanowi dowodu, że jego wyniki są użyteczne. Ustal budżet akceptacji na podstawie rzeczywistych wymagań danych obciążenia, opóźnienia rozruchu oraz częstotliwości próbkowania. Na przykład pięciominutowe okno wejściowe może wymagać dodatkowej pełnej minuty na granicy okna. Ogólny czterominutowy limit czasu kontroli stanu wymusiłby zbędne wycofanie zmian i utworzył drugą lukę w tych danych wejściowych.

Rejestruj ostatnią oczekującą kontrolę, jej przyczynę oraz dotychczasowy czas oczekiwania. Późniejsze udane połączenie zastępuje w diagnozie wcześniejszy błąd gniazda; nie zgłaszaj tego nieaktualnego błędu, gdy rzeczywistą blokadą jest stan domenowy. Zachowaj pierwotny wynik kontroli stanu i wstrzymaj zależne wyniki do czasu jej pomyślnego zakończenia. Nigdy nie fabrykuj kompletności danych, nie odtwarzaj pominiętej prognozy ani nie restartuj wielokrotnie sprawnego kolektora w celu usunięcia ostrzeżenia dotyczącego okna danych. Uwzględnij te same wymagania gotowości w weryfikacji wycofania zmian. Jeśli przywrócenie środowiska uruchomieniowego powiodło się, ale gotowość danych nadal oczekuje, zgłoś te stany osobno i zweryfikuj odzyskiwanie przed zamknięciem wpisu konserwacyjnego.

Wycofanie zmian przywraca własność usług, konfigurację oraz zachowane środowisko uruchomieniowe. Najpierw musi udowodnić, że nowy właściciel i jego procesy aplikacji zostały zatrzymane. Zachowaj nowo zapisane logi, potwierdzenia replikacji oraz dane aplikacji: nie przywracaj na nie migawki SQLite sprzed przejścia. Zachowaj środowisko uruchomieniowe i dzienniki wykonawcze nieudanego przejścia do celów diagnostycznych.

Zdalne wdrażanie aplikacji rozpoznaje ustabilizowany, zapieczętowany, nadzorowany backend na podstawie wybranego środowiska uruchomieniowego, natywnego procesu nadrzędnego guardian oraz oddzielnych grup cgroup właściciela i backendu. Nieaktualny wybór lub niedopasowany proces zostaje odrzucony. Sprzężony przepływ `fleet upgrade` odrzuca niezależnie nadzorowany węzeł przed zatrzymaniem lub ponownym powiązaniem jakiejkolwiek aplikacji. Dla zarejestrowanych zdalnych nadzorowanych backendów używaj `fleet rollout`, a dla lokalnego nadzorcy — `backend upgrade <sealed-runtime>/packages/0/dist`. Zachowaj pakiety frameworka, do których wciąż odwołują się aplikacje.

## Metadane sum kontrolnych w istniejących migracjach {#checksum-metadata-on-existing-migrations}

Dodanie deklarowanej sumy kontrolnej do istniejącej migracji proceduralnej nie
zmienia jej operacji na schemacie. Wspólna kontrola zgodności używana przez
wybór na zimno i wymianę backendu dopuszcza tę zmianę tylko wtedy, gdy
wszystkie pliki i katalogi migracji pozostają niezmienione, a wykonywalna
składnia rejestru jest identyczna po usunięciu tych literałowych właściwości
sumy kontrolnej. Nazwy, kolejność, zaimportowane powiązania `up`/`down` oraz
odwołania do migracji SQL muszą pozostać niezmienione. Dynamiczne wpisy,
zmienione ciała funkcji, hooki, dodatkowe instrukcje oraz podmiana już
zadeklarowanej sumy kontrolnej są odrzucane. Inspekcja parsuje rejestry bez ich
importowania i bez wykonywania kodu migracji.

Starszy strażnik nadal porównuje cały rejestr bajt po bajcie. Interfejs CLI
kandydata wyjaśnia to ograniczenie, zanim rozpocznie jakiekolwiek opróżnianie
(draining). Skorzystaj z
[istniejącej procedury przejścia strażnika](#updating-the-guardian), aby
zainstalować strażnika z obsługą `migrationChecksumMetadata: 1`, zachowując
wybrany backend, właściciela wykonania i procesy aplikacji. Następnie powtórz
polecenie `backend upgrade --check` oraz zweryfikowane przejście backendu. Nie
wymaga to wymiany właściciela; inne zmiany możliwości właściciela pozostają
osobną operacją konserwacyjną.

Ta kontrola zgodności nie przepisuje ani nie przejmuje żadnych wierszy historii
migracji. Historyczne sumy kontrolne o wartości null pozostają nieznane, łącznie
z ich pierwotnymi czasami wykonania. Wycofanie do starszego rejestru może
usunąć deklaracje sum kontrolnych, ale nigdy nie usuwa zapisanych sum z bazy
danych. To starsze środowisko uruchomieniowe może nie być w stanie zweryfikować
tych deklaracji; nie wolno go raportować jako nowego dowodu integralności.
Zmieniony kod SQL lub schemat nadal wymagają osobnego planu schematu opisanego
poniżej.

## Zgodne rozszerzanie schematu {#compatible-schema-expansion}

Zmiany schematu i wymiana backendu to osobne operacje. Polecenie `omnitron backend schema prepare` odczytuje bazę danych działającego węzła master i zapisuje prywatny plan; polecenie `omnitron backend schema apply` stosuje ten plan lub wznawia jego wykonywanie pod tą samą blokadą doradczą Kysera co zwykłe migracje Omnitron.

Jeśli aktywny program uruchamiający pochodzi sprzed wprowadzenia tych poleceń, wywołaj bezpośrednio zweryfikowanego kandydata: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Samo zainstalowanie artefaktu nie wybiera go ani nie aktualizuje działającego programu uruchamiającego. Po pomyślnej aktywacji backendu stabilny program uruchamiający używa wybranego wydania.

Przed przygotowaniem planu aktywuj most zgodności obsługujący protokół rozszerzania schematu w wersji 1, zachowując dotychczasowy rejestr migracji. W przypadku niezależnych usług zaktualizuj strażnika do wydania obsługującego plany schematu. Oba kroki zachowują właściciela wykonania i procesy aplikacji. Starszy backend bez protokołu zgodności zostaje odrzucony.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Przygotowanie instaluje zapieczętowanego kandydata bez wybierania go i bez uruchamiania jako backend. Od wersji Omnitron 0.4.13 stosuje ono ten sam bieżący przegląd własności co przekazanie backendu: znana kopia zapasowa z lokalnym właścicielem może być kontynuowana podczas inspekcji bazy danych. Ten przegląd ani nie przerywa kopii zapasowej, ani nie poświadcza możliwości odzyskiwania. Zastosowanie schematu nadal wymaga bieżącego certyfikatu odzyskiwania w stanie bezczynności; samo przygotowanie nie uprawnia do wykonywania żadnych operacji DDL. Plan identyfikuje oba pełne skróty środowisk uruchomieniowych, instancję, rzeczywistą tożsamość bazy danych i schematu PostgreSQL, niezmienione ciała migracji, rejestr w ustalonej kolejności, dokładne nowe sumy kontrolne, bieżącą historię oraz zachowanego właściciela. Nie zawiera hasła do bazy danych. Kwalifikują się wyłącznie migracje jawnie zadeklarowane jako rozszerzenia wstecznie zgodne w zweryfikowanej polityce kandydata. Sama nowa nazwa pliku nie wystarcza. Opublikowana polityka wersji 0.4.13 obejmuje wyniki potwierdzeń replikacji, historię metryk, dzierżawy klastra oraz rekordy przyjmowania potoków dopuszczające wartość null. Każdy kandydat deklaruje obsługiwane rozszerzenia w pliku `schema-expansion-policy.ts`. Wycofanie środowiska uruchomieniowego zachowuje kolumny addytywne i ich dane. Nie wolno uruchamiać destrukcyjnej migracji wycofującej (down), aby usunąć zweryfikowane żądania lub historię odzyskiwania. Zakwalifikuj zachowane środowisko uruchomieniowe do wycofania pod kątem rozszerzonego schematu i jego publicznej projekcji DTO.

Zastosowanie planu ponownie weryfikuje działającą instancję i wybór. Trwale publikuje dokładne potwierdzenie zgodności **przed** wykonaniem DDL, a następnie ponownie sprawdza historię na zablokowanym połączeniu Kysera. Czas oczekiwania na uzyskanie blokady bazy danych jest ograniczony do pięciu sekund na blokadę, a dla pojedynczych instrukcji do sześćdziesięciu sekund; zablokowana baza danych zwraca błąd zamiast nieograniczonego oczekiwania na schemat. Przerwanie działania koordynatora może pozostawić zatwierdzony plan: uruchom ponownie to samo polecenie `apply`. Zatwierdzone rozszerzenia są rozpoznawane po zapisanych sumach kontrolnych i nie są wykonywane ponownie. Niepowiązane zmiany historii, rozbieżności (dryf), brakujące definicje lub inna baza danych przerywają operację.

Dziennik demona zapisuje teraz nowe sumy kontrolne zawartości w kolumnie sumy kontrolnej Kysera dopuszczającej wartość null. Istniejące nazwy, znaczniki czasu oraz nieznane historyczne sumy kontrolne pozostają niezmienione; nie poświadcza to wstecznie starego kodu źródłowego. Inspekcja w trybie tylko do odczytu nigdy nie tworzy tej kolumny. Podczas konfiguracji migracji Kysera dodaje ją, utrzymując swoją dotychczasową blokadę. Wdrożony dziennik oraz tożsamość blokady zostają zachowane.

Środowisko uruchomieniowe zgodności akceptuje przyszłą historię migracji tylko wtedy, gdy prywatne potwierdzenie pasuje do jego własnego niezmiennego artefaktu, pierwotnych ciał migracji, tożsamości bazy danych oraz każdej zaobserwowanej przyszłej sumy kontrolnej. Obsługuje to również restart na zimno w sytuacji, gdy migracja zostanie zatwierdzona, ale koordynator zakończy działanie przed oznaczeniem planu jako ukończonego. Nieznane przyszłe wiersze lub wiersze bez sumy kontrolnej są odrzucane. Środowisko uruchomieniowe zgodności nie może wycofywać migracji, których nie jest właścicielem.

W kompilacjach zawierających `d52ccdde` alert **Linux storage degraded** dodaje
migrację PostgreSQL `018_host_storage_alert` na węźle master oraz migrację
`002_host_storage_alert` na węzłach SQLite. Przed rozszerzeniem uruchom zgodny
backend, który potrafi odróżniać alerty wygenerowane lokalnie od zdarzeń
otrzymanych z uwierzytelnionego węzła. Omnitron weryfikuje zachowany moduł
zapisujący oraz dokładne ciało migracji. Wcześniejsze zdarzenie, którego
pochodzenia nie da się ustalić, pozostaje w historii jako niezweryfikowane.
Węzeł master wiąże nowy schemat z obydwoma zapieczętowanymi środowiskami
uruchomieniowymi w swoim lokalnym potwierdzeniu. Węzeł SQLite stosuje swoją
migrację podczas uruchamiania i może wrócić do tego zgodnego backendu,
zachowując nienaruszoną lokalną historię.
[Diagnostyka pamięci masowej hosta](./diagnostics.md#host-storage-health)

Aby wrócić do zachowanego mostu, użyj polecenia `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Schemat pozostaje rozszerzony. Zarówno aktualizacja, jak i wycofanie ponownie weryfikują zastosowany plan oraz bazę danych; opcja `--schema-plan` nie jest ogólnym obejściem kontroli zgodności. Zachowaj plan, potwierdzenie, indeks potwierdzeń oraz oba zapieczętowane wydania tak długo, jak długo może być potrzebne wycofanie.

Od wersji Omnitron 0.4.13 zatrzymana instancja nadzorowana może wybrać zainstalowane środowisko uruchomieniowe na podstawie tych samych dowodów zastosowania planu:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Baza danych jest sprawdzana za pośrednictwem prywatnego środowiska nadzorowanego. Pierwotny plik binarny do wycofania pozostaje przypięty; poprawiony kandydat musi zachować pełne drzewo migracji master i węzłów wersji docelowej. Opublikowane zatwierdzenie, tożsamość bazy danych, kolejność rejestru, sumy kontrolne i historia są ponownie weryfikowane. Inspekcja korzysta z sesji PostgreSQL w trybie tylko do odczytu. Nie wiąże się to z żadnym DDL ani nowym zatwierdzeniem. Nadal obowiązują zwykły wymóg zatrzymanej usługi oraz przegląd infrastruktury. Inne utrwalone formaty, takie jak zweryfikowana nieznana kopia zapasowa, mogą niezależnie zablokować użycie starszego backendu, nawet gdy jego schemat SQL jest zgodny.

Po wycofaniu na poziomie aplikacji addytywny schemat może być już zatwierdzony.
Dla poprawionego kandydata z **identycznymi definicjami migracji** przygotuj nowe
powiązanie na podstawie zachowanego, zastosowanego planu:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Przygotowanie weryfikuje pierwotne zapieczętowane środowiska uruchomieniowe,
tożsamość bazy danych, kolejność rejestru, ciała migracji, sumy kontrolne oraz
pełną historię wykonań. Zachowuje ono pierwotny punkt odniesienia; historyczne
nieznane sumy kontrolne pozostają nieznane. Zastosowanie nowego powiązania
pobiera tę samą blokadę migracji i nie wykonuje żadnych operacji DDL, jeśli
zweryfikowane rozszerzenie jest już ukończone. Niedokończony plan należy
najpierw wznowić; nowa migracja, zmieniona historia lub obce środowisko
uruchomieniowe do wycofania są odrzucane. Pierwotny plan i potwierdzenie
pozostają dostępne na potrzeby audytu oraz wycofania.

Ten przepływ pracy obejmuje obecnie rozszerzenia bazy PostgreSQL na węźle master. Lokalne przejścia SQLite na węzłach, destrukcyjne zmiany schematu, zmiany kolejności oraz edycje wdrożonych ciał migracji wymagają osobnego wdrożenia. Żaden publiczny punkt końcowy Console nie może wykonywać planów schematu ani lokalnych artefaktów.

## Aktualizacja guardiana {#updating-the-guardian}

Polecenie `omnitron backend guardian` administruje guardianem niezależnie od wyboru backendu i właściciela wykonania. W przypadku obsługiwanych usług użytkownika oraz zakwalifikowanych usług systemowych Linux należących do użytkownika root polecenie `omnitron backend guardian prepare` zapisuje plan, a `omnitron backend guardian apply` stosuje go lub wznawia:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Do `guardian prepare` przekaż katalog główny zapieczętowanego środowiska uruchomieniowego, a nie jego podkatalog `packages/0/dist`. Ten skompilowany katalog stanowi dane wejściowe dla `backend upgrade`; instalator guardiana ustala ścieżki do własnych plików na podstawie manifestu środowiska uruchomieniowego. Gdy te wydania różnią się od siebie, zweryfikowane wycofanie wykorzystuje artefakt zapisany dla każdej z ról.

Użyj administracyjnego środowiska uruchomieniowego, które udostępnia flagę `--check`. Odczytuje ono przygotowany plan i ponownie sprawdza wybrany backend, właściciela, inwentarz, oczekujące operacje, natywną jednostkę oraz granicę zatrzymania systemu Linux bez rozpoczynania przejścia. Przed zatwierdzeniem sprawdź wartości `phase: prepared` oraz `checked: true`. Ukończony plan zwraca swoje wcześniejsze pokwitowanie z wartością `checked: false`, co nie stanowi świeżej weryfikacji gotowości. Polecenie apply wykonuje te sprawdzenia ponownie w ramach dzierżawy instalacji.

Po przejrzeniu bieżących dowodów zastosuj ten sam plan w osobnym kroku.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Jeśli zainstalowany program uruchamiający pochodzi sprzed wprowadzenia tych poleceń, wywołaj bezpośrednio plik wykonywalny `node` kandydata oraz `packages/0/dist/cli/omnitron.js`. Przygotowanie weryfikuje i instaluje zapieczętowane administracyjne środowisko uruchomieniowe, zapisuje załadowany plik jednostki oraz bieżące tożsamości właściciela i aplikacji, a także utrwala prywatny plan. Nie zatrzymuje ono usług. Zapis zawiera pierwotną konfigurację nadzoru i jednostkę na potrzeby odzyskiwania; nie publikuj jego zawartości.

Obsługujący backend udostępnia ścieżkę swojego publicznego gniazda za pośrednictwem uwierzytelnionej prywatnej usługi sterowania. Odczyt tej konfiguracji nie wymaga certyfikatu odzyskiwania. Przy `backupHandoffProtocol: 1` plan zapisuje również dokładne próby kopii zapasowych o lokalnej własności, które przejście może anulować. Przygotowanie i `--check` wyłącznie sprawdzają te operacje. Przywracania, operacje o nieznanym wyniku oraz operacje bez potwierdzonej lokalnej własności pozostają blokerami.

Polecenie apply przekazuje zweryfikowane referencje do zwykłego przekazania backendu. Przed przygotowaniem, a następnie ponownie względem zamrożonego punktu kontrolnego przed wycofaniem starego guardiana, przejście ponownie waliduje wybrany artefakt backendu oraz kontrakt przejęcia. Próba, która już się zakończyła, jest obserwowana bez powtarzania; nowa lub zmieniona aktywna próba wymaga nowego planu. Po wygaszeniu zatwierdzonych kopii zapasowych backend uzyskuje swój ścisły punkt kontrolny i zapisuje zamiar aktywacji. Dopiero wtedy Omnitron zatrzymuje natywne zadanie guardiana w systemie operacyjnym, wymienia jego jednostkę i prywatną konfigurację, a następnie uruchamia nowego guardiana. Istniejące wydanie backendu zostaje przywrócone ze świeżą epoką kontrolera. Procesy właściciela i aplikacji pozostają w swoim osobnym zadaniu. Żądania z CLI i Console zostają wstrzymane na czas przywracania sterowania backendem.

Jeśli odpowiedź na przygotowanie zostanie utracona, plan pozostaje w stanie `preparing` z utrwaloną wartością SHA-256 `prepareBinding` wiążącą identyfikator planu, skrót środowiska uruchomieniowego, PID, rewizję wyboru, uprawnienie kontrolera oraz skróty konfiguracji (czyszczoną przy przerwaniu). Kontynuacja tego samego planu musi zaobserwować jego pierwotny bilet kontrolera oraz pasujące powiązanie; nigdy nie powtarza niepotwierdzonego przygotowania ani nie wnioskuje o powodzeniu na podstawie brakującej odpowiedzi.

Pula może poddać proces roboczy recyklingowi, gdy plan oczekuje na przegląd. Jeśli kontrola tylko do odczytu odrzuci zmieniony inwentarz przed wycofaniem, przygotuj nowy plan i przejrzyj nowe dowody dotyczące PID oraz inwentarza. Zachowaj stare pokwitowanie. Zmiana po rozpoczęciu przejścia wymaga sprawdzenia jego pierwotnej fazy i punktu kontrolnego.

Plan można wznowić: po przerwaniu pracy koordynatora uruchom to samo polecenie `apply`. Odrzuca ono zmienione jednostki, innego właściciela, zmieniony inwentarz aplikacji lub kolidującą aktywację. Ukończony plan zwraca swoje pierwotne pokwitowanie bez uruchamiania kolejnego procesu; aby sprawdzić bieżący stan, użyj `omnitron backend status`. Aby wrócić do poprzedniego guardiana, przygotuj nowy plan dla jego zachowanego zapieczętowanego środowiska uruchomieniowego. Nie jest wykonywana żadna migracja bazy danych, a sprawdzenia kompatybilności kandydata backendu pozostają w mocy.

Wymiana guardiana obsługuje usługi użytkownika launchd/systemd oraz usługi systemowe Linux należące do użytkownika root z załadowaną, niezależnie zatrzymywalną jednostką. W zakresie systemowym przygotowanie sprawdza zainstalowaną jednostkę, jej plik wykonywalny, propagację zatrzymania, hooki oraz pliki drop-in. Polecenie apply ponownie sprawdza te właściwości i zachowuje konto, środowisko oraz katalog roboczy jednostki. Dla instalacji pochodzących sprzed wprowadzenia przekazywania floty z barierami (fencing) przygotuj i przejrzyj osobny plan guardiana. Aktualizacja środowiska uruchomieniowego właściciela wykonania nadal wymaga okna serwisowego aplikacji.

W systemie Linux cała grupa cgroup guardiana musi zawierać wyłącznie zapisanego guardiana i backend, bez zajętych grup potomnych. Odmowa zgłasza względną grupę oraz oczekiwane i zaobserwowane PID-y oddzielnie od zamrożonego lub niejednoznacznego stanu grupy. Inspekcja kondycji może na chwilę uruchomić inny proces w grupie głównej. Podczas przygotowania Omnitron może odczekać do 1,5 sekundy między pełnymi inspekcjami, gdy oba pierwotne procesy są obecne. Weryfikuje te same czasy życia procesów i akceptuje plan dopiero po opuszczeniu grupy przez dodatkowy proces. Jeśli odmowa się utrzymuje, sprawdź zgłoszone PID-y. Brakujący proces, zajęta grupa potomna lub niejednoznaczny stan grupy powodują niepowodzenie inspekcji. Przegląd i polecenie apply sprawdzają bieżący zakres natychmiast, włącznie ze sprawdzeniem przed zatrzymaniem jednostki.

Jądro definiuje `cgroup.procs` jako zbiór procesów bez ustalonej kolejności i może powtórzyć PID podczas odczytu. Czytnik normalizuje kolejność oraz powtórzone wpisy, zachowując przy tym ścisłe odrzucanie dodatkowych lub brakujących procesów. Czasy życia procesów, tożsamości plików wykonywalnych oraz przynależność do grupy cgroup są niezależnie sprawdzane dwukrotnie; normalizacja nie znosi tych sprawdzeń. Zobacz [interfejs Linux cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Monitor punktu kontrolnego odzyskiwania ponawia próbę odczytu zajętej migawki jednokrotnie po 250 ms. Zapobiega to wielokrotnemu próbkowaniu krótkiego opróżniania metryk w tej samej fazie wspólnego pięciosekundowego okresu. Zajęty właściciel nigdy nie otrzymuje certyfikacji: generacja kontrolera, operacje w toku oraz rewizja własności nadal muszą się zgadzać. Utrzymujący się stan zajętości pozostaje w stanie `pending`, a zatrzymanie monitora anuluje zaplanowaną ponowną próbę.

## Granice zamykania właściciela {#owner-shutdown-boundaries}

Aktualizacja właściciela jest operacją konserwacyjną odrębną od przekazania backendu. Wygaś aplikacje za pośrednictwem prywatnej usługi sterowania właściciela, zweryfikuj, że ich PID-y zostały zakończone, zażądaj kontrolowanego zamknięcia właściciela i poczekaj na jego trwałe pokwitowanie czystego zamknięcia przed wyładowaniem lub wymianą natywnej usługi. Przekroczenie limitu czasu oznacza nieudane przejście; nie uruchamiaj drugiego właściciela ani nie przechodź do kolejnego hosta.

Nowe jednostki systemd właściciela używają ustawienia `SendSIGKILL=no`, zachowując swoją grupę cgroup oraz `Restart=no`. Przekroczenie limitu czasu zatrzymywania pozostawia nierozwiązane procesy do jawnego odzyskania; nie upoważnia ono do wymuszonego zabicia procesów. Już zainstalowane jednostki zachowują swoje stare ustawienia do czasu przeanalizowanej aktualizacji jednostki. Usługa launchd zachowuje swój skończony systemowy limit czasu: ukończ prywatne kontrolowane zamknięcie przed wyładowaniem jej zadania, zamiast ustawiać nieskończony systemowy limit czasu zamykania.

Właściciel rejestruje etapy zamykania (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Błędy zatrzymywania aplikacji nie pomijają końcowej próby zakończenia działania menedżera procesów. Jakikolwiek błąd na etapie zatrzymywania aplikacji, opróżniania menedżera, zakończenia działania lub utrwalania uniemożliwia wystawienie czystego pokwitowania; ponowne wywołania zamykania zachowują ten nieudany wynik. Czasy życia natywnych PID-ów oraz puste grupy procesów nadal muszą być weryfikowane niezależnie. Publiczna metoda `stopAll` dla aplikacji pozostawia menedżer w stanie gotowym do użycia; wyłącznie właściciel/cykl życia wykonuje jego końcowe zamknięcie. Zachowaj nieczyste pokwitowanie oraz natywny dziennik. Odzyskiwanie wymaga dowodu dotyczącego zapisanego czasu życia właściciela, zatrzymanego inwentarza aplikacji oraz pustych grup procesów systemu operacyjnego; sama zmiana pokwitowania nigdy nie stanowi dowodu. Zachowaj te dowody oraz pierwotne pokwitowanie podczas rejestrowania jawnego uzgodnienia.

Jawne uzgodnienie po awarii obsługuje launchd w systemie macOS oraz usługi systemowe systemd w systemie Linux. CLI pieczętuje natywną obserwację przed osobno zatwierdzonym wygaszaniem, a następnie weryfikuje ją ponownie przed wydaniem jednorazowego potwierdzenia. Przygotowanie wymaga udowodnienia, że wszystkie zapisane poprzednie tożsamości właściciela już nie istnieją oraz że nie ma aktywnego gniazda właściciela. Działający nadal backend/guardian oraz jego gniazdo pozostają w zapieczętowanym inwentarzu; nie uniemożliwiają one przygotowania planu do przeglądu. Muszą zostać zatrzymane, wraz ze wszystkimi zapisanymi procesami aplikacji i gniazdami, przed wydaniem potwierdzenia. Przygotowanie nigdy nie autoryzuje wygaszania ani nie uruchamia nowego właściciela. Właściciel zastępczy sprawdza te same dowody pod blokadą jądra na odziedziczonym deskryptorze (`lockf` w systemie macOS, `flock` w systemie Linux). Zakończenie procesu pomocniczego pozostawia blokadę utrzymywaną przez Node; śmierć procesu zwalnia ją bez usuwania nieaktualnego pliku blokady. Pierwotne nieczyste pokwitowanie pozostaje nienaruszone, a trwały zapis zużycia zapobiega ponownemu użyciu w przypadku przerwanej publikacji potwierdzenia.

Dowody w systemie macOS wiążą domenę launchd oraz UUID sesji rozruchowej, tożsamości utworzenia PID-ów, zaobserwowane procesy potomne, zachowane grupy procesów oraz gniazda Unix w katalogu wykonania. Obejmują one również procesy robocze spoza Node. Bariery hosta i czasu życia procesów współdzielą stabilną wartość `kern.bootsessionuuid`; zmiana starszego tekstu `kern.boottime` nigdy nie stanowi dowodu ponownego uruchomienia. Nieczyste starsze pokwitowanie jest zachowywane i może zostać powiązane z bieżącym UUID wyłącznie poprzez jawne uzgodnienie z pieczęcią. Czyste starsze pokwitowania zamknięcia pozostają ważne dla zwykłego uruchamiania; składanie dzienników zachowuje nieporównywalne, działające starsze procesy zapisujące. Czasy utworzenia procesów są zbierane w UTC za pośrednictwem jednego wspólnego kontraktu tożsamości dla odzyskiwania dzienników, natywnych dowodów właściciela oraz koordynacji wdrożeń. Starsza tożsamość w czasie lokalnym pozostaje niejednoznaczna, dopóki jej PID działa; zmiana strefy czasowej obserwatora nie może udowodnić zakończenia procesu ani zwolnić bariery aktualizacji. Nowe plany odzyskiwania w systemie macOS używają protokołu w wersji 2, dlatego wcześniejsze narzędzia odzyskiwania odrzucają je zamiast błędnie interpretować tożsamość UTC. Dla takiego planu użyj bieżącego narzędzia odzyskiwania oraz właściciela; starszy właściciel wymaga osobno zweryfikowanej, kompatybilnej procedury odzyskiwania. Dzienniki wdrożeń pozostawiają starsze pole czasu utworzenia o wartości null obok kanonicznego czasu życia, aby starsze backendy konserwatywnie zachowały działający proces zapisujący podczas wycofania. W przeciwieństwie do grup cgroup systemu Linux, grupy procesów nie są w stanie ujawnić niezapisanego procesu, który odłączył się i został przejęty przez inny proces nadrzędny (reparenting) przed obserwacją. Dostarcz pełną zapisaną kohortę i przeprowadź niezależny audyt wygaszania; niekompletne natywne obserwacje powodują odrzucenie odzyskiwania. Odzyskiwanie nigdy nie wysyła sygnałów do procesów ani nie przejmuje ich uchwytów. Zobacz [procedurę odzyskiwania CLI](./cli.md#recover-after-an-execution-owner-crash).

## Zmiana kierowania dzienników właściciela {#changing-owner-log-routing}

Jednostka launchd wygenerowana przez bieżący Omnitron zachowuje ustrukturyzowany strumień stdout wraz ze stderr; systemd używa natywnego dziennika. Ścieżki i granice retencji opisują [dzienniki właściciela i nadzorcy](./observability.md#owner-and-supervisor-journals). Wcześniej wygenerowane jednostki launchd mogą nadal zawierać `StandardOutPath=/dev/null`.

W przypadku poprawki dotyczącej wyłącznie logowania zachowaj dokładne środowisko uruchomieniowe właściciela, plik wykonywalny Node, argumenty, środowisko oraz politykę ponownego uruchamiania. Utwórz kopię zapasową zainstalowanej jednostki i zmień wyłącznie miejsce docelowe strumienia stdout. Przygotuj plan wycofania przed wyładowaniem zadania: sama zmiana pliku plist na dysku nie naprawia strumienia stdout działającego właściciela. Zatrzymaj backend i właściciela w sposób kontrolowany, zweryfikuj pokwitowanie czystego zamknięcia właściciela, przeładuj poprawione zadanie, a następnie przywróć backend oraz dokładny inwentarz aplikacji. Potwierdź, że nowe rekordy JSON i strumień stderr docierają do miejsca docelowego. Jeśli uruchamianie lub kondycja aplikacji nie powiodą się, zatrzymaj zadania kandydata w sposób kontrolowany i przeładuj zapisaną jednostkę z tym samym przypiętym środowiskiem uruchomieniowym. Zachowaj bazy danych i dane eksperymentów; nie przywracaj nieaktualnej migawki bazy danych, nadpisując nowe zapisy. Niepewne zamknięcie właściciela wymaga uzgodnienia, a nie automatycznego uruchamiania drugiego właściciela.

## Długotrwałe klienty RPC {#long-lived-rpc-clients}

Backend ponownie łączy się również z rezydującym właścicielem wykonania po zerwaniu prywatnego gniazda. Każde połączenie ponownie sprawdza właściciela i uprawnienia gniazda, a następnie weryfikuje tożsamość właściciela przed wysłaniem zachowanych kursorów zdarzeń, potwierdzeń lub mutacji. Inny właściciel nigdy nie jest przejmowany automatycznie. Odpytywanie obserwacji korzysta z własnego transportu z czterosekundowym limitem czasu żądania; powolne żądanie monitorowania nie może kumulować porzuconych odpytań ani przerywać długotrwałej operacji aplikacji. Błąd potwierdzenia zgłasza osobną diagnostykę, niezależną od błędu obserwacji. Oba problemy ustępują po pomyślnym zakończeniu odpowiadającej im operacji.

Równoczesne żądania obserwacji współdzielą tę samą oczekującą operację. Aktywacja odtwarzania czeka na zakończenie tej operacji, wraz z utrwaleniem i potwierdzeniem, zamiast kończyć się przedwcześnie tylko dlatego, że okresowe odpytywanie już trwa. Nieudany zapis lub potwierdzenie nadal pozostawia rekordy w dzienniku właściciela i zgłasza diagnostykę dostarczania; samo zakończenie obserwacji nie stanowi dowodu trwałego dostarczenia.

Klienty zwracane przez `createDaemonClient()` oraz klient TCP floty ponownie nawiązują połączenie przy następnym wywołaniu po rozłączeniu backendu. Uchwyty usług uzyskane za pomocą `client.service(name)` pozostają użyteczne: każde wywołanie rozwiązuje usługę względem bieżącego połączenia. Netron nadal odpowiada za wykrywanie usług, serializację, zdalne właściwości i transport strumieni.

Wielokrotne lub równoczesne wywołania `Netron.connect(address)` współdzielą jednego trwałego partnera (peer) w tej instancji. Jawne zastąpienie anuluje nieaktualną zaplanowaną próbę ponownego połączenia. Oddzielne podmioty lub niezależnie utrzymywane połączenia wymagają osobnych instancji Netron z unikalnymi identyfikatorami.

Uzgodnienia połączenia (handshake) w transporcie binarnym mają ograniczony czas życia. Rozłączenie natychmiast odrzuca nieukończone połączenie; zatrzymanie Netron anuluje oczekujące uzgodnienia i timery ponownego łączenia. Opóźnione rozłączenie z poprzedniego połączenia nie może usunąć partnera zastępczego o tej samej tożsamości.

Wywołanie już wysłane w momencie awarii połączenia jest natychmiast odrzucane błędem `TransportLostError`, wraz z jego `pendingPacketId`. Oznacza to nieznany wynik, a nie przekroczenie limitu czasu żądania. **Nigdy nie jest ono automatycznie ponawiane:** brak odpowiedzi nie dowodzi, że mutacja nie została zatwierdzona. Przed podjęciem decyzji o ponownym wysłaniu należy sprawdzić identyfikator operacji lub bieżący stan. Aktywne strumienie i referencje powiązane ze starym połączeniem muszą zostać ponownie otwarte przez konsumenta.

Podczas planowego przekazania nowe żądania i zadania otrzymują jawną odmowę `SHUTTING_DOWN`, podczas gdy przyjęte prace dobiegają końca. Wymuszone rozłączenie może nadal spowodować niedostępność odpowiedzi. Dostarczanie utrwalonych logów i metryk to osobny protokół: dzienniki i kolejki wychodzące (outbox) zachowują oryginalne identyfikatory do momentu potwierdzenia zatwierdzenia w bazie danych, dzięki czemu utracone potwierdzenia mogą być bezpiecznie ponawiane. Zobacz [przechwytywanie, utrwalanie i odtwarzanie](./observability.md#capture-persistence-and-replay). Ogólne wywołania RPC, aktywne strumienie oraz dowolne procedury obsługi zdarzeń nie zyskują trwałego dostarczania wyłącznie dzięki ponownemu połączeniu transportu.

Zaktualizuj długotrwałych konsumentów do tego klienta, zanim zaczniesz polegać na podmianie backendu. Aktualizacja backendu nie może zastąpić kodu klienta już załadowanego w innym procesie; starsi konsumenci utrzymujący surowe proxy usługi wymagają osobnego, kontrolowanego restartu ze zaktualizowaną zależnością. Przypinaj wersję tej zależności niezależnie od backendu, szczególnie w przypadku aplikacji z zarejestrowanymi kontrolami integralności środowiska uruchomieniowego.

## Krótkotrwałe sondy gniazd {#short-lived-socket-probes}

Titan PM sprawdza stare pliki gniazd Unix przed rozważeniem ich usunięcia. Aktywne połączenie pozostaje otwarte do pierwszego powitania serwera, osiągnięcia EOF lub upływu ograniczonego limitu 250 ms; jedynie jawny błąd `ECONNREFUSED` na starej ścieżce bez właściciela zezwala na usunięcie. Zapobiega to natychmiastowemu zamknięciu połączenia tuż przed tym, jak zachowana aplikacja wyśle swoje powitanie podczas uruchamiania backendu.

Netron anuluje również niewysłane powitanie przy zamknięciu połączenia i obserwuje wynik zapisu. Oczekiwane zamknięcie przed uzgodnieniem (handshake) jest zdarzeniem debugowym; błąd zapisu na otwartym połączeniu jest błędem zawierającym `connectionId`, nazwę transportu oraz `phase: handshake`. Nie należy tłumić wszystkich błędów zapisu w transporcie: nieudane wywołanie RPC aplikacji wymaga własnej oceny dostarczenia.

## Przerwana operacja {#interrupted-operation}

Przed podjęciem działań sprawdź błąd pierwotnego polecenia oraz prywatny katalog wykonania. Nigdy nie wypisuj ani nie publikuj zawartości punktów kontrolnych: obejmują one rozwiązaną konfigurację oraz zmienne środowiskowe.

| Stan | Działanie |
| --- | --- |
| Wymagany jest status tylko do odczytu, gdy publiczne RPC nie działa | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` raportuje fazę, `previousAdoptionChecked` oraz `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` lub `unconfirmed`) bez modyfikowania stanu |
| Stan przygotowany, pierwotny backend nie zakończył jeszcze działania | `omnitron backend abort /absolute/private/handoff-ID.json` wznawia jego działanie |
| Backend zakończył działanie lub kandydat zawiódł; żaden backend nie działa | `omnitron backend recover /absolute/private/handoff-ID.json` przywraca poprzedni artefakt z nową epoką |
| Następca jest gotowy, ale publikacja wyboru została przerwana | `backend recover` waliduje jego artefakt, właściciela, epokę i inwentarz, a następnie potwierdza ten istniejący proces |
| Wstrzymanie `prepared` w administrowanej instalacji użytkownika macOS po tym, jak przywrócone źródło opublikowało `ready` i zakończyło działanie | `omnitron --json backend recover --certified-source --check`, a następnie `--review <sha256>`, aby zarchiwizować niepotwierdzone wstrzymanie i autoryzować kontynuację w ramach tego samego wydania |
| Znacznik backendu należy do niepowiązanego aktywnego procesu lub pierwotnego aktywnego backendu | Odzyskiwanie odmawia przejęcia; sprawdź ten proces albo przerwij przygotowanie, które nie zostało jeszcze wycofane |
| Właściciel przestał działać, inwentarz uległ zmianie lub punkt kontrolny jest nieaktualny | Automatyczne odzyskiwanie jest odrzucane; przed zaplanowaniem prac konserwacyjnych uzgodnij rzeczywisty stan aplikacji |
| Zatwierdzenie w dzienniku jest niepewne | Odzyskiwanie odczytuje trwałe przyznanie przed przygotowaniem kolejnej epoki |

Punkty kontrolne odzyskiwania opisują konkretną podmianę, a nie na bieżąco aktualizowaną kopię zapasową stanu projektu. Nie wolno ich odtwarzać po niepowiązanych zmianach konfiguracji lub aplikacji.

W przypadku administrowanych instalacji użytkownika macOS, w których poprzedni backend zakończył działanie, gdy właściciel pozostał w stanie `prepared`, odzyskiwanie z przygotowanego źródła wymaga zastępczego strażnika (guardian) deklarującego `preparedSourceRecoveryProtocol: 1`. Podmiana strażnika weryfikuje zarówno zakończony PID, jak i wyładowany nadzór launchd między poleceniami `bootout` i `bootstrap`, oraz zapisuje `started` przed `bootstrap`, dzięki czemu wznowienie przerwanego kroku nigdy nie wysyła zduplikowanych wywołań `bootout` ani `bootstrap`. W trakcie trwałego wstrzymania strażnik anuluje wyłącznie dokładny pierwotny niezatwierdzony bilet (ticket) i występuje o jeden bilet zastępczy ze swoim utrwalonym `controllerId`, zamiast ponawiać utracone potwierdzenie.

Podczas weryfikowania odzyskanej infrastruktury przy przekazaniu `preparedSource` zawieszona sonda stanu Docker z przekroczonym limitem czasu (`exitCode: -1`) może zostać zastąpiona późniejszą pomyślną sondą (`exitCode: 0`) wyłącznie dla identycznego identyfikatora kontenera, wartości `startedAt`, stanu uruchomienia i zdrowia (running/healthy) oraz ściśle rosnących znaczników czasu. Polecenie `omnitron backend
installation --recovery` oddziela sprawdzenia środowiska od sprawdzeń procesu zapisującego i raportuje dokładne kategorie `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` lub `missing`). Podczas kontynuacji `--certified-source` rotacja puli workerów jest dozwolona wyłącznie wtedy, gdy przynależność aplikacji, generacje, obserwatory (watches) i liczby workerów są zgodne, a przejęcie natywnej infrastruktury przechodzi ponowną weryfikację.

## Diagnostyka i dostęp {#diagnostics-and-access}

`omnitron status --json` zawiera pole `execution`; `omnitron backend status --json` raportuje PID i tożsamość właściciela, epokę kontrolera, fazę, wiek obserwacji oraz blokady. Brak połączenia z właścicielem oznacza, że stan aplikacji jest nieznany. Backend nie wnioskuje o zatrzymaniu aplikacji na podstawie awarii kanału sterującego. Pole `execution.connection` raportuje status `connected`, `unavailable` lub `owner-changed`, znacznik czasu ostatniej pomyślnej obserwacji oraz konkretny błąd. Obserwacja starsza niż pięć sekund jest niedostępna jeszcze zanim wróci nieudane żądanie. Polecenie `omnitron backend status` korzysta z niezależnego punktu końcowego statusu sterowania, jeśli nie można odczytać inwentarza aplikacji. Sekcja Settings → General w Console wyświetla te same informacje o połączeniu oraz PID strażnika niezależnego nadzoru; jej pasek stanu oznacza zachowane liczby aplikacji jako nieaktualne i niezależnie sprawdza osiągalność backendu.

Gdy zarówno właściciel, jak i backend zawierają `df0cf685`, rutynowe odpytania statusu i sprawdzenia przekazania wymieniają tożsamości procesów, stan zdrowia oraz kursory zdarzeń. Żądanie ostatnich danych wyjściowych aplikacji odczytuje ich końcówkę na żądanie. Podczas aktualizacji kroczącej starszy partner nadal korzysta z pełnego inwentarza. Zwykłe polecenie `omnitron logs` nadal odczytuje przechwycone rekordy, wraz z zachowaną historią.

Ograniczony bufor bieżących obserwacji właściciela przechowuje 10 000 zdarzeń. Nie jest to trwałe archiwum logów. Zaktualizowane pary właściciel/backend przechwytują pełne rekordy aplikacji w prywatnym dzienniku SQLite, a następnie potwierdzają dokładne identyfikatory i treść dopiero po zatwierdzeniu w bazie danych oraz projekcji do plików. Wartość `capture: legacy-owner` identyfikuje starszą, ulotną ścieżkę, w której bieżące komunikaty logów mogą być obcinane do 4096 znaków; sama aktualizacja backendu nie może tego naprawić. Niepotwierdzone bieżące obserwacje mogą zostać odtworzone po podmianie, a przepełnienie bufora pozostaje widoczną diagnostyką. Aby ocenić trwałe dostarczanie niezależnie od bieżącego bufora, sprawdź [status pozyskiwania danych](./observability.md#interpreting-diagnostics) oraz potwierdzenia replikacji.

Ludzkie role przeglądającego (viewer), operatora i administratora, a także jawna tożsamość obserwatora mesh (mesh observer), mogą odczytywać status backendu. Aktywacja artefaktu wymaga lokalnego gniazda Unix administratora. Administratorzy HTTP nie mogą uzyskać tego prywatnego adresu sterującego. Netron egzekwuje politykę metod dla tożsamości wywołującego. Lokalne CLI używa tożsamości administratora autoryzowanej przez system operacyjny w gnieździe Unix. Console korzysta z zalogowanego konta przez HTTP i WebSocket. Ścieżki wykonywalnych artefaktów są akceptowane wyłącznie za pośrednictwem lokalnego interfejsu administracyjnego.

Lokalna topologia aplikacji pozostaje u właściciela. Publiczne transporty backendu ponownie nawiązują połączenie po aktualizacji. Bezpośredni zewnętrzni konsumenci usług aplikacji udostępnianych na dawnym transporcie Netron demona nie są automatycznie przekierowywani do właściciela; przed włączeniem rezydującego wykonania należy zweryfikować te integracje.

Zmienna `OMNITRON_HOME=/absolute/instance` wybiera odizolowany katalog stanu demona na potrzeby testów lub osobno skonfigurowanej instancji. Kontenery Console mają nazwę oraz etykietę własności właściwe dla danej instancji; domyślna instancja zachowuje `omnitron-nginx`. Starszy kontener musi udowodnić przynależność poprzez punkt montowania konfiguracji, zanim będzie mógł zostać zastąpiony lub zatrzymany. Zatrzymanie instancji bez włączonego Console nigdy nie usuwa kontenera Console. Ścieżki aplikacji oraz infrastruktura stosu nie są przemapowywane; nadal wymagane są osobne punkty nasłuchiwania (listeners) oraz konfiguracja infrastruktury. Nie zmieniaj zmiennej `HOME` powłoki w celu odizolowania demona.

## Aktualizacja floty administrowanych backendów {#upgrade-a-fleet-of-managed-backends}

Samodzielny kontroler może dystrybuować i aktywować backend Omnitron na
maksymalnie 128 zarejestrowanych zdalnych serwerach Linux z niezależnym nadzorem
systemd. Wszystkie cele muszą mieć przypięty klucz hosta SSH, sprawnego
właściciela wykonania oraz strażnika ogłaszającego `kernelHandoff@1`. Kontroler
aktualizuje serwery w żądanej kolejności i weryfikuje każde przekazanie, zanim
połączy się z kolejnym serwerem w celu aktywacji. Procesy aplikacji pozostają
przy swoim dotychczasowym właścicielu.

Planowanie dla floty uruchamia na każdym węźle standardowe polecenie
`backend upgrade --check` kandydata. Dzięki temu CLI, Console i lokalna
aktualizacja korzystają z tych samych kontraktów właściciela, poświadczonego
zakresu bazy danych i reguł zgodności migracji. Samodzielny worker sprawdza swój
rejestr SQLite; kontroler lub przyłączony worker sprawdza również rejestr
PostgreSQL. Zgodne metadane sum kontrolnych wymagają strażnika, który potrafi
je zweryfikować. Faktyczne zmiany schematu nadal wymagają osobnej operacji
aktualizacji bazy danych; aktualizacja floty nie aplikuje migracji ani nie omija
odmowy strażnika. Nadzorca ponownie weryfikuje kandydata i aktywne tożsamości
podczas stosowania przejrzanego planu.

W przypadku starszego strażnika zweryfikuj jego przejście na natywnym systemie
Linux przed oknem serwisowym. Uruchom fixture repozytorium na odizolowanym
hoście natywnym albo użyj przepływu pracy **Kwalifikacja przekazania
administrowanego backendu**, podając pełne commity wersji działającej i
kandydującej oraz dokładną docelową wersję Node. Publikacja w GitHub i npm nie
jest wymagana do kwalifikacji ze zweryfikowanych źródeł lokalnych. Wynik musi
identyfikować dokładne testowane artefakty i role uruchomieniowe; test wyłącznie
w kontenerze nie kwalifikuje natywnego nadzoru usług. Test uruchamia aplikację,
zastępuje strażnika, weryfikuje tożsamość właściciela oraz sprawdza aktualizację
i wycofanie backendu przy jednoczesnej kontroli żądań i logów aplikacji.
Pełny scenariusz natywny najpierw aktualizuje strażnika, następnie weryfikuje
wymianę i wycofanie backendu pod tym strażnikiem, odzyskiwanie po awarii oraz
wycofanie strażnika przy przerwanym działaniu koordynatora. Osobny scenariusz
`--backend-only` celowo zachowuje oryginalnego strażnika i kwalifikuje wyłącznie
tę węższą operację.

Ten sam natywny fixture kwalifikuje również wymianę właściciela wykonania przy
użyciu flagi `--owner-roundtrip`. Weryfikuje, że przejrzany zakres zawiera
dokładnie jego prywatną aplikację licznikową i żadnych własnych kontenerów, a
następnie wykonuje zwykłe zatrzymanie stosu powiązane ze skrótem (digest). Ta
sama operacja działa z zachowanym starym backendem oraz z kandydatem; ten
fixture nie kwalifikuje osobnego rozszerzenia zachowywania infrastruktury.
Potwierdza czyste zamknięcie starego właściciela, wybiera kandydata przez
publiczne CLI i ponownie uruchamia unikalne testowe usługi systemu operacyjnego.
Stos musi pozostać zatrzymany do momentu jawnego uruchomienia. Fixture powtarza
tę sekwencję dla wycofania, dokładnie porównuje istniejący dziennik migracji i
sprawdza, czy każdy zarejestrowany proces testowy zakończył działanie. Dziennik
producenta jest porównywany z trwałymi wierszami logów w SQLite podczas obu
zmian właściciela: znaczniki czasu i wielowierszowy tekst muszą się zgadzać,
bez utrat i duplikatów. Każda prywatna usługa właściciela/strażnika na systemie
Linux jest ograniczona do 2 GiB pamięci, jednego CPU i 128 zadań, włącznie z
procesami potomnymi.
Ten scenariusz wymaga wstrzymania aplikacji w rzeczywistej instalacji; udane
przekazanie backendu nie kwalifikuje wymiany właściciela.

Właściciel wykonania, strażnik i działający backend mogą korzystać z trzech
różnych środowisk uruchomieniowych. Obserwuj każdą rolę niezależnie i
kwalifikuj dokładną kombinację za pomocą flag `--initial-guardian` i
`--initial-backend`; w przypadku ich pominięcia obie domyślnie przyjmują
artefakt właściciela. Wycofanie przywraca każdą z oryginalnych ról. Na przykład
z katalogu głównego repozytorium:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Aby przetestować stos deweloperski i przypięte wydanie aplikacji podczas tej
samej wymiany właściciela, dodaj do polecenia flagi
`--application-sdk <installed-package>` oraz
`--application-sdk-commit <full-sha>`. Pobierz wartość SHA z przejrzanego
wydania aplikacji. Przed utworzeniem usług fixture weryfikuje nazwę
zainstalowanego pakietu, czysty znacznik kompilacji oraz commit. Wynik zapisuje
commit frameworka aplikacji obok commitu właściciela wykonania i skrótu
artefaktu. Pozwala to obsługiwać SDK aplikacji wydawane niezależnie od
kontrolera.

Używaj zapieczętowanych jednorazowych artefaktów zbudowanych dla hosta i jego
dokładnej wersji Node. Fixture korzysta z prywatnych danych aplikacji i
unikalnych zadań launchd/systemd. Linux wymaga uprawnień do tworzenia
odizolowanych usług systemowych. Natywna kwalifikacja na GitHub obejmuje wymianę
i wycofanie właściciela dla wybranych wersji poprzedniej i kandydującej;
oddzielnie wersjonowany działający właściciel nadal wymaga sprawdzenia dokładnej
kombinacji ról przed aktywacją.

W przypadku projektu wymagającego kontrolera MASTER użyj tego samego fixture z
opcjami `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root
--master-config /absolute/private-config.json`. Jest to tryb odrębny od
`--owner-roundtrip` i `--backend-only`. Plik JSON musi należeć do bieżącego
użytkownika, być zwykłym plikiem o uprawnieniach 0600 i zawierać jawne wartości
`port` oraz `httpPort`. Przygotuj osobną bazę danych PostgreSQL na interfejsie
loopback i przekaż jej adres URL jako `OMNITRON_DATABASE_URL`. Scenariusz
eksportuje funkcję `managedMasterScenario(context)`, używa
`context.createClient()` dla usług publicznych, rejestruje identyfikatory PID
swoich procesów potomnych przez `context.track(...)` i zwraca
`{ success: true }` dopiero po przejściu wszystkich asercji. Wspólny fixture
odpowiada za natywny cykl życia właściciela/strażnika oraz sprzątanie;
scenariusz nie może uruchamiać kolejnego anonimowego demona ani powielać
migracji. Zewnętrzne fixture baz danych/magazynów pozostają po stronie
wywołującego. Jawnie ustawiona zmienna Unix `DOCKER_HOST` jest przekazywana do
natywnego środowiska uruchomieniowego po wyczyszczeniu konkurencyjnych
selektorów kontekstu Docker/TLS.

Pliki jednostek systemu operacyjnego tworzone przez fixture są zakładane na
wyłączność i śledzone według tożsamości, zawartości oraz uprawnień. Sprawdzony
plan strażnika autoryzuje wyłącznie jego dokładną wymianę; proces sprzątania
odrzuca podmieniony plik. Chroni to niepowiązane usługi nawet w przypadku
przerwania konfiguracji lub przejścia. Są to odizolowane narzędzia
kwalifikacyjne, a nie alternatywna ścieżka aktywacji produkcyjnej.

Nieudana sonda dostępności zapisuje fazę przejścia, osobne wyniki i czasy trwania zapytań HTTP oraz owner-RPC, zwrócone tożsamości procesów oraz opóźnienie pętli zdarzeń obserwatora. Sprawdź wpis `availability-probe-failed` w wyjściu uruchomienia oraz plik `probe-failures.jsonl` w zachowanym katalogu fixture. Aplikacja raportuje również powolne zapisy dowodów oczekiwanych logów fixture. Wpis `availability-final` oraz zachowany plik `availability-summary.json` przechowują liczniki sond nawet wtedy, gdy późniejsza faza zakończy się błędem. Przerwany koordynator zapisuje swoje wyjścia stdout, stderr oraz błąd końcowy w pliku `coordinator-result.json`; jego 180-sekundowy budżet punktu kontrolnego obejmuje pełną weryfikację artefaktu. Błąd procesu potomnego jest zgłaszany natychmiast, zamiast być ponawiany jako sprawdzanie gotowości. Limity czasowe sond HTTP i RPC pozostają bez zmian. Błąd dostępności nadal odrzuca kwalifikację, nawet jeśli przejścia cyklu życia zakończą się pomyślnie; pełne zachowanie logów jest osobnym sprawdzeniem.
Do jednorazowej instalacji użyj [procedury przejścia strażnika](#updating-the-guardian).
Przekazywanie we flocie rozpoczyna się dopiero wtedy, gdy strażnik obsługuje ten
protokół. Pierwsze środowisko administracyjne musi zostać zainstalowane przez
oddzielnie zweryfikowaną natywną ścieżkę, zamiast zlecać starszemu strażnikowi
wykonanie nieobsługiwanego przekazania we flocie.

### Publikowanie paczki na kontrolerze {#publish-the-batch-to-the-controller}

Zbuduj i zakwalifikuj ten sam czysty commit Git dla każdej odrębnej architektury
Linux i dokładnej wersji Node we flocie. Zaimportuj zapieczętowane katalogi na
koncie demona kontrolera. Potok wydawniczy może wykonać ten krok raz dla
każdego wariantu. Jedną kompilację można wykorzystać ponownie na wielu
serwerach.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Prywatny katalog zapisuje commit źródłowy, docelową platformę i wersję Node,
skrót SHA-256 środowiska uruchomieniowego, skrót SHA-256 skompresowanego
archiwum oraz liczbę bajtów. Ponowny import tej samej kompilacji jest bezpieczny.
Inne środowisko uruchomieniowe dla tego samego commitu i celu wymaga
wyjaśnienia rozbieżności kompilacji. Publikator może przyjmować obce architektury
bez uruchamiania zawartego pliku binarnego Node. Tylko lokalny publikator może
podawać ścieżki systemu plików.

Węzeł odbierający weryfikuje wpisy archiwum przed rozpakowaniem i przywraca uprawnienia każdego zweryfikowanego zwykłego pliku przed sprawdzeniem zapieczętowanego skrótu środowiska uruchomieniowego. Bity wykonywalności pozostają identyczne nawet wtedy, gdy usługa używa `umask 077`; odbiorca nie zmienia maski na poziomie całego procesu. Specjalne bity uprawnień, wpisy z prawem zapisu dla grupy lub innych użytkowników, dowiązania wychodzące poza zweryfikowaną strukturę archiwum oraz zmiany właściciela są odrzucane. Dystrybucja nie zmienia wybranego środowiska uruchomieniowego ani nie uruchamia backendu.

### Dystrybucja, przegląd i aktywacja {#distribute-review-and-activate}

Dla wdrożenia canary, a następnie produkcyjnego, podstaw rzeczywisty 40-znakowy
commit i nazwy zarejestrowanych węzłów. Bez podania argumentów węzłów kontroler
wybiera wszystkie zarejestrowane zdalne węzły w kolejności nazw. Lokalny
kontroler ma własną procedurę przekazania.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

W przypadku zakwalifikowanej paczki w zaplanowanym oknie dystrybucję,
kwalifikację i aktywację można zlecić jednym poleceniem.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Z flagą `--stage` kontroler dopasowuje każde działające środowisko
uruchomieniowe do dokładnego wariantu w katalogu, przesyła go przez
zarejestrowane połączenie SSH i prosi instalację docelową o jego zweryfikowanie
i zapisanie. Przesyłanie wstępne zachowuje aktywny wybór. Pomiń `--stage`, aby
sprawdzić kompilacje już zainstalowane za pomocą
`omnitron backend install <runtime>`. Pojedynczy zablokowany cel uniemożliwia
aktywację całego planu. Poprawny plan zapisuje dokładny artefakt wycofania,
kandydata, bieżącą rewizję wyboru, PID backendu, właściciela oraz inwentarz
aplikacji. Wiąże także skrót efektywnej konfiguracji oraz dokładne identyfikatory
i rewizje operacji kopii zapasowych. CLI i Console pokazują te uprawnienia do
anulowania przed zastosowaniem; ukończone archiwa kopii zapasowych są
zachowywane.

W Console otwórz **Węzły → Aktualizacje administrowanych backendów → Zaplanuj
aktualizację**. Wybierz commit z katalogu i zaznacz serwery w kolejności canary
albo jawnie wybierz **Wszystkie zarejestrowane zdalne węzły**. Puste
zaznaczenie nie autoryzuje całej floty. Włącz opcję **Prześlij wstępnie z
katalogu kontrolera**, jeśli wymagana jest dystrybucja. Przejrzyj wyniki dla
poszczególnych serwerów i wybierz **Zastosuj przejrzany plan**. Parametr
`?rollout=<plan-id>` w adresie URL widoku Węzły oraz polecenie `fleet rollout status
<plan-id>` odnoszą się do tej samej utrwalonej operacji. CLI i Console pokazują
ogólny stan paczki oraz wynik każdego celu. Jeśli przygotowanie zostanie
zablokowane, sprawdź dotknięty cel w Console lub jego pole
`data.targets[].reason` w wyniku `omnitron --json fleet rollout status <plan-id>`.
Powód opisuje test, który zakończył się niepowodzeniem. Jeśli na przykład
strażnik zgłasza operację w toku, sprawdź tę operację przed przygotowaniem nowego
planu. Pierwotne potwierdzenie pozostaje dostępne pod swoim identyfikatorem.

Zaawansowany panel pakietu źródłowego przestrzeni roboczej raportuje osobną
starszą operację.
Po każdym udanym przekazaniu kontroler sprawdza gotowość aplikacji oraz
tożsamość właściciela i przechodzi do kolejnego serwera. Jeśli procedura
akceptacyjna wymaga również przesunięcia znacznika postępu replikacji,
pomyślnego zakończenia publicznej transakcji lub sprawdzenia wyniku przez
operatora, użyj jednego planu dla wdrożenia canary. Zakończ tę kontrolę przed
przesłaniem drugiego planu dla pozostałych serwerów. Sesje administracyjne mogą
przygotowywać, uruchamiać i uzgadniać wdrożenie. Dostęp do odczytu pozwala
operatorom i obserwatorom śledzić postęp. Każda operacja na serwerze ponownie
sprawdza uprawnienia administratora, który ją zainicjował.

Prawidłowa rotacja puli może zmienić PID lub skrót inwentarza po kwalifikacji.
Jeśli wysyłka się jeszcze nie rozpoczęła, utwórz nowy plan i sprawdź jego
aktualne tożsamości. Zachowaj pierwotne potwierdzenie do celów audytu.
Odrzucenie z powodu nieaktualności nie jest dowodem na to, że doszło do
aktywacji ani że uruchomiono wycofanie. Po rozpoczęciu wysyłki sprawdź pierwotny
identyfikator. Monitoruj operację, która nadal trwa, i uzgodnij niepewny wynik
przed utworzeniem kolejnego planu.

Automatyczne odzyskiwanie opiera się na potwierdzonym uprawnieniu kontrolera dla
następcy i zachowuje przejrzaną konfigurację. Jego lista anulowania jest pusta:
wycofanie nie może anulować kopii zapasowych rozpoczętych po pierwotnym
przeglądzie. Nowa aktywna próba musi się zakończyć, zanim wycofanie będzie mogło
przejść do opróżniania. Historyczne plany bez przejrzanej akceptacji kopii
zapasowych pozostają czytelne, ale nie można ich aktywować; przygotuj nowy plan
dla bieżącego protokołu.

### Cofnięcie zaakceptowanego węzła {#reverse-an-accepted-node}

Cofnij pomyślnie zaakceptowany, sprawny cel, używając nowego identyfikatora
planu. Wskaż dokładnie jeden węzeł i użyj jego poprzedniego pełnego commita
źródłowego. Jego zachowane środowisko uruchomieniowe jest już zainstalowane, więc
pomiń `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Sprawdź dane JSON przed zastosowaniem zmian. Potwierdź, że istnieje dokładnie
jeden gotowy cel oraz że tożsamość właściciela i PID pozostały niezmienione. Pole
`previous` musi odpowiadać zaakceptowanemu środowisku uruchomieniowemu. Pole
`candidate` musi być zgodne z pełnym skrótem SHA-256 zapisanym dla tego węzła w
potwierdzeniu operacji do przodu. Format JSON udostępnia pełne skróty.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Jeśli gotowość uległa pogorszeniu, zatrzymaj dalsze aktualizacje i sprawdź
wybór, właściciela oraz inwentarz. Najpierw uzgodnij niepewne potwierdzenie.
Uzgadnianie obserwuje wynik bez jego cofania. Odrzucony plan cofnięcia wymaga
osobno zweryfikowanej procedury odzyskiwania z izolacją (fencing).

### Śledzenie partii lub odzyskiwanie po przerwanym przekazaniu {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Planowanie zwraca identyfikator, podczas gdy kwalifikacja nadal trwa. Z flagą
`--apply` CLI czeka na zakończenie kwalifikacji przed przesłaniem
zweryfikowanej tożsamości. Użyj `--json` na potrzeby automatyzacji oraz
`--request-id <uuid>`, gdy wywołujący wymaga idempotentnego planowania. Ten sam
identyfikator wiąże żądany commit, wybór węzłów i decyzję dotyczącą wstępnego
przygotowania (staging). Zamknięcie klienta po przesłaniu żądania pozostawia
zaakceptowane zadanie po stronie kontrolera.

W przypadku niepowodzenia aktywacji kontroler przestaje wysyłać zadania do
kolejnych węzłów i zapisuje zaobserwowany wynik. Przed wysyłką odrzucenie
pozostawia dotychczas działającą instancję na miejscu. Cel ze statusem `failed`
może oznaczać niezmienione pierwotne środowisko uruchomieniowe, PID i rewizję
wyboru. Cel ze statusem `rolled-back` wymaga dowodu aktywacji, a następnie
powrotu do przypiętego poprzedniego środowiska uruchomieniowego. Sama obecność
poprzedniego artefaktu nie dowodzi wycofania (rollbacku).

Potwierdzony kandydat z nieudanym sprawdzeniem gotowości może zostać przekazany
z powrotem, jeśli strażnik (guardian) nadal weryfikuje własność. Wcześniej
pomyślnie zaktualizowane węzły zachowują zaakceptowane wersje. Partia może zatem
mieć status `failed`, podczas gdy wcześniejszy cel ma status `succeeded`, a
kolejne cele nigdy nie zostały wysłane. CLI i Console zachowują te wyniki dla
poszczególnych celów, w tym autorytatywny wynik uzgadniania, gdy kolejny odczyt
jest niedostępny.

Potwierdzenie ze statusem `uncertain` po wysyłce blokuje nowe wdrożenie, dopóki
uzgadnianie nie sprawdzi bieżących dowodów w działającym środowisku. Uzgadnianie
obserwuje węzeł bez ponownego wykonywania przekazania ani naprawiania
niesprawnej aplikacji. Jeśli nie można udowodnić tożsamości, operacja pozostaje
niepewna. Po przejrzeniu końcowego wyniku utwórz nowy plan dla ewentualnych
pozostałych węzłów.

Klastry wielokontrolerowe z wyborem lidera wymagają izolacji (fencing) po
stronie odbiorcy między liderami; ten przepływ pracy odmawia wysyłki w takiej
konfiguracji. Aktualizacja właściciela wykonania, zmiana wersji środowiska Node
oraz wprowadzanie zmian schematu — każda z tych operacji wymaga osobno
zakwalifikowanego przejścia. Lokalny kontener Console podlega procedurze
publikacji swojego kontrolera.

### Zachowywanie pliku jednostki usługi {#service-unit-file-preservation}

Odzyskiwanie systemd zachowuje właściciela i bity uprawnień zweryfikowanego
pliku usługi, również przy restrykcyjnej masce umask procesu. Mechanizm zapisuje
zwykły plik tymczasowy tworzony na wyłączność, opróżnia jego bufory, ponownie
sprawdza pierwotną tożsamość i zawartość, a następnie atomowo zastępuje plik i
opróżnia bufory jego katalogu. Dowiązanie symboliczne w którejkolwiek ze ścieżek
lub równoległa zmiana powoduje odrzucenie zastąpienia zamiast podążania za
dowiązaniem.
